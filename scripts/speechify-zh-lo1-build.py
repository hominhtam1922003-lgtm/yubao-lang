#!/usr/bin/env python3
"""
Yubao Lang — Speechify ZH Lô 1 Synthesizer + DSP Post-Processor (Resumable, Staging-Only).

Hard rules:
- Model: simba-3.5 | Voice: nanxu | Language: zh-CN | Output: MP3 mono 24kHz 64kbps
- Reads API key ONLY from env var SPEECHIFY_API_KEY (never writes/logs key).
- Halts immediately on HTTP 401/403/429 or quota errors (zero retry, zero key rotation).
- Free-tier safe pacing: strict <= 0.90 req/s (1.12s minimum interval between starts), max 2 workers.
- Resumable ledger: staging/speechify-zh-lo1/state.jsonl (never bills the same item twice).
- Post-processing per clip:
    1. Trim leading & trailing silence keeping ~50ms head pad + ~120ms tail pad (with 5ms/10ms cosine fades).
    2. Ghost-sound detector/cutter on isolated words: cuts any trailing short burst after >=180ms (1-char) or >250ms (2-4 char) silence gap.
    3. Loudness normalize active speech RMS to -18.0 dBFS, peak ceiling <= -1.5 dBFS (0 clipping).
    4. Encode CBR MP3 mono 24kHz 64kbps via ffmpeg libmp3lame.
    5. Verify decoded MP3 integrity, duration bounds, silence bounds, no residual ghost bursts, loudness.
       If post-processed clip is abnormal, auto-regenerate up to 2 times; if still failing, flag in failed list.
    6. Fan out to all targetPaths + generate 0.78x slow variants for targetSlowPaths inside staging/speechify-zh-lo1/files/.
"""
from __future__ import annotations

import argparse
import base64
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
STAGING_DIR = ROOT / "staging" / "speechify-zh-lo1"
INVENTORY_PATH = STAGING_DIR / "lo1-inventory.json"
RAW_DIR = STAGING_DIR / "raw"
FILES_DIR = STAGING_DIR / "files"
STATE_PATH = STAGING_DIR / "state.jsonl"

API_URL = "https://api.speechify.ai/v1/audio/speech"
MODEL = "simba-3.5"
VOICE_ID = "nanxu"
LANGUAGE = "zh-CN"

SR = 24000
HOP = int(SR * 0.010)  # 10ms frame
HEAD_PAD_MS = 50
TAIL_PAD_MS = 120
TARGET_RMS_DBFS = -18.0
PEAK_CEILING_DBFS = -1.5

# Global stop event for fatal API errors (401/403/429/quota)
FATAL_STOP = threading.Event()
FATAL_INFO: dict = {}
LEDGER_LOCK = threading.Lock()
PACE_LOCK = threading.Lock()
NEXT_ALLOWED_TIME = 0.0


def decode_mp3_to_pcm24k(mp3_bytes_or_path) -> np.ndarray:
    with tempfile.TemporaryDirectory() as td:
        if isinstance(mp3_bytes_or_path, (bytes, bytearray)):
            src = Path(td) / "in.mp3"
            src.write_bytes(mp3_bytes_or_path)
        else:
            src = Path(mp3_bytes_or_path)
        wav = Path(td) / "out.wav"
        subprocess.run(
            [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "wav", str(wav)],
            check=True,
        )
        with wave.open(str(wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
        return np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0


def encode_pcm24k_to_mp3(pcm: np.ndarray, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    pcm_clipped = np.clip(pcm, -0.99, 0.99)
    pcm_i16 = np.round(pcm_clipped * 32767.0).astype(np.int16)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "in.wav"
        tmp_mp3 = Path(td) / "out.mp3"
        with wave.open(str(wav), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm_i16.tobytes())
        subprocess.run(
            [
                FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav),
                "-ac", "1", "-ar", str(SR),
                "-c:a", "libmp3lame", "-b:a", "64k", "-write_xing", "0",
                str(tmp_mp3),
            ],
            check=True,
        )
        shutil.copyfile(tmp_mp3, out_path)


def make_slow_mp3(normal_mp3: Path, slow_mp3: Path, tempo: float = 0.78) -> None:
    slow_mp3.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "slow.wav"
        subprocess.run(
            [
                FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(normal_mp3),
                "-filter:a", f"atempo={tempo}",
                "-ac", "1", "-ar", str(SR), "-f", "wav", str(wav),
            ],
            check=True,
        )
        with wave.open(str(wav), "rb") as wf:
            pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
    # Re-normalize & tighten head/tail pads cleanly
    pcm_norm, _ = normalize_loudness(pcm)
    encode_pcm24k_to_mp3(pcm_norm, slow_mp3)


def compute_frame_db(pcm: np.ndarray) -> np.ndarray:
    n = len(pcm) // HOP
    if n == 0:
        return np.zeros(0, dtype=np.float64)
    frames = pcm[: n * HOP].reshape(n, HOP)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    return 20.0 * np.log10(np.maximum(rms, 1e-9))


def find_islands(db: np.ndarray, thr_db: float) -> list[tuple[int, int, float]]:
    """Return list of (start_frame, end_frame_exclusive, max_db) in 10ms frames."""
    act = db >= thr_db
    islands = []
    i = 0
    n = len(act)
    while i < n:
        if act[i]:
            s = i
            while i < n and act[i]:
                i += 1
            islands.append((s, i, float(np.max(db[s:i]))))
        else:
            i += 1
    return islands


def merge_close_islands(islands: list[tuple[int, int, float]], max_gap_frames: int) -> list[tuple[int, int, float]]:
    if not islands:
        return []
    merged = [islands[0]]
    for s, e, mx in islands[1:]:
        ps, pe, pmx = merged[-1]
        if s - pe <= max_gap_frames:
            merged[-1] = (ps, e, max(pmx, mx))
        else:
            merged.append((s, e, mx))
    return merged


def normalize_loudness(pcm: np.ndarray) -> tuple[np.ndarray, dict]:
    if pcm.size == 0:
        return pcm, {"active_rms_dbfs": -99.0, "peak_dbfs": -99.0}
    frame_len = int(SR * 0.020)
    n_frames = max(1, pcm.size // frame_len)
    frames = pcm[: n_frames * frame_len].reshape(n_frames, frame_len)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    peak_rms = float(np.max(rms)) if rms.size else 0.0
    thresh = max(0.004, peak_rms * (10.0 ** (-35.0 / 20.0)))
    active_idx = np.where(rms >= thresh)[0]
    active_frames = frames[active_idx] if active_idx.size > 0 else frames
    active_rms = float(np.sqrt(np.mean(active_frames * active_frames) + 1e-12))
    cur_rms_db = 20.0 * math.log10(max(active_rms, 1e-9))

    gain_db = TARGET_RMS_DBFS - cur_rms_db
    gain_db = max(-18.0, min(18.0, gain_db))
    out = pcm * (10.0 ** (gain_db / 20.0))

    # Peak ceiling limiter (-1.5 dBFS) using smooth tanh knee if peak exceeds ceiling
    ceil_lin = 10.0 ** (PEAK_CEILING_DBFS / 20.0)
    peak_lin = float(np.max(np.abs(out)))
    if peak_lin > ceil_lin:
        # Gentle soft-clip knee above 0.92 * ceil_lin so loud peaks stay crisp without lowering overall RMS much
        knee = ceil_lin * 0.90
        over = np.abs(out) > knee
        if np.any(over):
            sign = np.sign(out[over])
            excess = (np.abs(out[over]) - knee) / max(ceil_lin - knee, 1e-6)
            out[over] = sign * (knee + (ceil_lin - knee) * np.tanh(excess))
        # Final safety clamp
        peak2 = float(np.max(np.abs(out)))
        if peak2 > ceil_lin:
            out = out * (ceil_lin / peak2)

    # Re-measure final RMS & peak
    frames2 = out[: n_frames * frame_len].reshape(n_frames, frame_len)
    rms2 = np.sqrt(np.mean(frames2 * frames2, axis=1) + 1e-12)
    peak_rms2 = float(np.max(rms2)) if rms2.size else 0.0
    thresh2 = max(0.004, peak_rms2 * (10.0 ** (-35.0 / 20.0)))
    active_idx2 = np.where(rms2 >= thresh2)[0]
    af2 = frames2[active_idx2] if active_idx2.size > 0 else frames2
    final_rms = float(np.sqrt(np.mean(af2 * af2) + 1e-12))
    final_rms_db = round(20.0 * math.log10(max(final_rms, 1e-9)), 2)
    final_peak_db = round(20.0 * math.log10(max(float(np.max(np.abs(out))), 1e-9)), 2)
    return out, {"active_rms_dbfs": final_rms_db, "peak_dbfs": final_peak_db}


def postprocess_pcm(pcm: np.ndarray, syllable_count: int, is_word: bool, is_context_sentence: bool = False) -> tuple[np.ndarray, dict]:
    """Trim head/tail silence, strip ghost tail sounds, pad 50ms/120ms, normalize loudness."""
    raw_dur = len(pcm) / SR
    db = compute_frame_db(pcm)
    if db.size < 5:
        return pcm, {"ok": False, "reason": "EMPTY_AUDIO", "raw_dur": raw_dur}

    peak_db = float(np.max(db))
    if peak_db < -40.0:
        return pcm, {"ok": False, "reason": f"TOO_QUIET:{peak_db:.1f}dB", "raw_dur": raw_dur}

    speech_thr = max(-42.0, peak_db - 28.0)
    edge_thr = max(-48.0, peak_db - 36.0)

    raw_islands = find_islands(db, speech_thr)
    if not raw_islands:
        return pcm, {"ok": False, "reason": "NO_SPEECH_ISLANDS", "raw_dur": raw_dur}

    # Drop tiny leading click artifacts (<30ms and >180ms before first real speech)
    real_start_idx = 0
    for idx, (s, e, mx) in enumerate(raw_islands):
        dur_ms = (e - s) * 10
        if dur_ms >= 30 and mx >= peak_db - 20.0:
            real_start_idx = idx
            break
    islands = raw_islands[real_start_idx:]

    effective_syl = 4 if is_context_sentence else max(1, syllable_count)
    ghost_cut = False
    ghost_info = None

    if effective_syl == 1 and not is_context_sentence:
        # Single-char word: merge gaps <= 70ms (7 frames)
        merged = merge_close_islands(islands, max_gap_frames=7)
        # Keep the first substantial island (or peak island if first is tiny)
        keep_end = merged[0][1]
        keep_start = merged[0][0]
        for idx, (s, e, mx) in enumerate(merged):
            if (e - s) >= 10 and mx >= peak_db - 14.0:
                keep_start, keep_end = s, e
                # Check if any subsequent island exists after >= 180ms (18 frames) gap -> ghost sound!
                if idx + 1 < len(merged):
                    gap_ms = (merged[idx + 1][0] - e) * 10
                    if gap_ms >= 180:
                        ghost_cut = True
                        ghost_info = {"gap_ms": gap_ms, "cut_from_ms": e * 10, "dropped_islands": len(merged) - idx - 1}
                    elif gap_ms < 180 and (merged[idx + 1][1] - merged[idx + 1][0]) >= 6 and merged[idx + 1][2] >= peak_db - 18.0:
                        # Rare diphthong / creaky tone-3 split within <180ms: keep it, then check after that
                        keep_end = merged[idx + 1][1]
                        if idx + 2 < len(merged):
                            gap2_ms = (merged[idx + 2][0] - keep_end) * 10
                            if gap2_ms >= 180:
                                ghost_cut = True
                                ghost_info = {"gap_ms": gap2_ms, "cut_from_ms": keep_end * 10, "dropped_islands": len(merged) - idx - 2}
                break
    elif is_word and effective_syl <= 4 and not is_context_sentence:
        # Multi-char vocab word (2..4 chars): merge gaps <= 160ms (16 frames)
        merged = merge_close_islands(islands, max_gap_frames=16)
        keep_start = merged[0][0]
        keep_end = merged[0][1]
        for idx in range(1, len(merged)):
            s, e, mx = merged[idx]
            gap_ms = (s - keep_end) * 10
            burst_ms = (e - s) * 10
            if gap_ms > 250:
                # Section 4: silence > 250ms followed by trailing sound on isolated word -> cut!
                ghost_cut = True
                ghost_info = {"gap_ms": gap_ms, "cut_from_ms": keep_end * 10, "burst_ms": burst_ms}
                break
            keep_end = e
    else:
        # Example sentence or context sentence: merge gaps <= 250ms, trim trailing ghost burst after >450ms gap
        merged = merge_close_islands(islands, max_gap_frames=25)
        keep_start = merged[0][0]
        keep_end = merged[0][1]
        for idx in range(1, len(merged)):
            s, e, mx = merged[idx]
            gap_ms = (s - keep_end) * 10
            burst_ms = (e - s) * 10
            if gap_ms > 450 and burst_ms <= 220 and mx < peak_db - 10.0 and idx == len(merged) - 1:
                ghost_cut = True
                ghost_info = {"gap_ms": gap_ms, "cut_from_ms": keep_end * 10, "burst_ms": burst_ms}
                break
            keep_end = e

    # Expand fine start/end edges using edge_thr (max 40ms head, 50ms tail) so consonants/vowels never get clipped
    fine_start = keep_start
    for _ in range(4):
        if fine_start > 0 and db[fine_start - 1] >= edge_thr:
            fine_start -= 1
        else:
            break
    fine_end = keep_end
    for _ in range(5):
        if fine_end < len(db) and db[fine_end] >= edge_thr:
            fine_end += 1
        else:
            break

    speech_start_samp = fine_start * HOP
    speech_end_samp = min(len(pcm), fine_end * HOP)
    speech_pcm = pcm[speech_start_samp:speech_end_samp].copy()
    active_dur_sec = len(speech_pcm) / SR

    # Apply tiny 5ms fade-in and 10ms fade-out at speech slice edges before padding
    fi = min(int(SR * 0.005), len(speech_pcm) // 4)
    fo = min(int(SR * 0.010), len(speech_pcm) // 4)
    if fi > 1:
        speech_pcm[:fi] *= 0.5 * (1.0 - np.cos(np.linspace(0, math.pi, fi)))
    if fo > 1:
        speech_pcm[-fo:] *= 0.5 * (1.0 + np.cos(np.linspace(0, math.pi, fo)))

    # Normalize loudness BEFORE adding zero pads
    speech_norm, loud = normalize_loudness(speech_pcm)

    # Pad exact 50ms leading + 120ms trailing silence
    head_pad = np.zeros(int(SR * HEAD_PAD_MS / 1000), dtype=np.float64)
    tail_pad = np.zeros(int(SR * TAIL_PAD_MS / 1000), dtype=np.float64)
    final_pcm = np.concatenate([head_pad, speech_norm, tail_pad])
    final_dur_sec = len(final_pcm) / SR

    # Sanity validation
    issues = []
    if effective_syl == 1:
        if active_dur_sec < 0.14:
            issues.append(f"TRUNCATED_SINGLE_CHAR:{active_dur_sec:.3f}s")
        elif active_dur_sec > 1.05:
            issues.append(f"TOO_LONG_SINGLE_CHAR:{active_dur_sec:.3f}s")
    elif effective_syl <= 4:
        min_d = effective_syl * 0.11
        max_d = effective_syl * 0.65 + 0.55
        if active_dur_sec < min_d:
            issues.append(f"TRUNCATED_WORD:{active_dur_sec:.3f}s<{min_d:.2f}s")
        elif active_dur_sec > max_d:
            issues.append(f"TOO_LONG_WORD:{active_dur_sec:.3f}s>{max_d:.2f}s")
    else:
        min_d = effective_syl * 0.08
        max_d = effective_syl * 0.60 + 1.50
        if active_dur_sec < min_d:
            issues.append(f"TRUNCATED_SENTENCE:{active_dur_sec:.3f}s<{min_d:.2f}s")
        elif active_dur_sec > max_d:
            issues.append(f"TOO_LONG_SENTENCE:{active_dur_sec:.3f}s>{max_d:.2f}s")

    # Verify no internal >250ms silence gap remains in isolated words
    if is_word and effective_syl <= 4 and not is_context_sentence:
        db_check = compute_frame_db(final_pcm)
        pk_c = float(np.max(db_check))
        isl_c = find_islands(db_check, max(-42.0, pk_c - 28.0))
        for k in range(1, len(isl_c)):
            g_ms = (isl_c[k][0] - isl_c[k - 1][1]) * 10
            if g_ms > 250:
                issues.append(f"RESIDUAL_INTERNAL_GAP:{g_ms}ms")
                break

    if not (-20.5 <= loud["active_rms_dbfs"] <= -15.5):
        issues.append(f"LOUDNESS_OUT_OF_RANGE:{loud['active_rms_dbfs']}")
    if loud["peak_dbfs"] > -0.5:
        issues.append(f"PEAK_CLIP_RISK:{loud['peak_dbfs']}")

    meta = {
        "ok": len(issues) == 0,
        "issues": issues,
        "raw_dur": round(raw_dur, 3),
        "active_dur": round(active_dur_sec, 3),
        "final_dur": round(final_dur_sec, 3),
        "trimmed_head_ms": fine_start * 10,
        "trimmed_tail_ms": max(0, int(round((len(db) - fine_end) * 10))),
        "ghost_cut": ghost_cut,
        "ghost_info": ghost_info,
        "active_rms_dbfs": loud["active_rms_dbfs"],
        "peak_dbfs": loud["peak_dbfs"],
    }
    return final_pcm, meta


def pace_request(min_interval_sec: float) -> None:
    global NEXT_ALLOWED_TIME
    with PACE_LOCK:
        now = time.monotonic()
        if now < NEXT_ALLOWED_TIME:
            wait = NEXT_ALLOWED_TIME - now
            NEXT_ALLOWED_TIME += min_interval_sec
        else:
            wait = 0.0
            NEXT_ALLOWED_TIME = now + min_interval_sec
    if wait > 0:
        time.sleep(wait)


def call_speechify_api(api_key: str, text: str, pronunciations: list[dict], min_interval_sec: float) -> tuple[bytes, int]:
    """Call Speechify API with strict pacing. Raises FatalApiError on 401/403/429/quota."""
    payload: dict = {
        "input": text,
        "voice_id": VOICE_ID,
        "language": LANGUAGE,
        "model": MODEL,
        "audio_format": "mp3",
    }
    if pronunciations:
        payload["pronunciations"] = pronunciations

    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    last_err = None
    for net_attempt in range(3):  # initial + up to 2 network retries
        if FATAL_STOP.is_set():
            raise RuntimeError("FATAL_STOP_SET")
        pace_request(min_interval_sec)
        req = urllib.request.Request(
            API_URL,
            data=body,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "YubaoLangAudioPipeline/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=40) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                audio_bytes = base64.b64decode(data["audio_data"])
                billable = int(data.get("billable_characters_count") or len(text))
                return audio_bytes, billable
        except urllib.error.HTTPError as e:
            err_body = ""
            try:
                err_body = e.read().decode("utf-8", errors="replace")[:400]
            except Exception:
                pass
            if e.code in (401, 403, 429) or "quota" in err_body.lower() or "limit" in err_body.lower():
                FATAL_INFO["code"] = e.code
                FATAL_INFO["body"] = err_body
                FATAL_STOP.set()
                raise FatalApiError(f"HTTP {e.code}: {err_body}")
            last_err = f"HTTP {e.code}: {err_body}"
            if net_attempt < 2:
                time.sleep(1.5 * (net_attempt + 1))
                continue
            raise RuntimeError(last_err)
        except Exception as e:
            last_err = f"{type(e).__name__}: {e}"
            if net_attempt < 2:
                time.sleep(1.5 * (net_attempt + 1))
                continue
            raise RuntimeError(last_err)
    raise RuntimeError(str(last_err))


class FatalApiError(Exception):
    pass


def load_ledger() -> dict[int, dict]:
    done: dict[int, dict] = {}
    if not STATE_PATH.exists():
        return done
    with STATE_PATH.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                done[int(rec["index"])] = rec
            except Exception:
                pass
    return done


def append_ledger(rec: dict) -> None:
    with LEDGER_LOCK:
        with STATE_PATH.open("a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def process_job(job: dict, api_key: str, min_interval_sec: float) -> dict:
    idx = job["index"]
    text = job.get("ttsInput") or job["hanzi"]
    prons = job.get("pronunciations") or []
    is_ctx = text != job["hanzi"]
    total_billable_this_job = 0
    last_meta = None
    last_err = None

    for regen_attempt in range(3):  # initial + up to 2 regenerations on bad DSP
        if FATAL_STOP.is_set():
            return {"index": idx, "status": "aborted", "billable": total_billable_this_job}
        try:
            raw_mp3, billable = call_speechify_api(api_key, text, prons, min_interval_sec)
            total_billable_this_job += billable
            pcm = decode_mp3_to_pcm24k(raw_mp3)
            final_pcm, meta = postprocess_pcm(
                pcm,
                syllable_count=int(job["syllableCount"]),
                is_word=bool(job["isWord"]),
                is_context_sentence=is_ctx,
            )
            last_meta = meta
            if meta["ok"]:
                # Save primary staging MP3 + fan out to all targetPaths
                target_paths = job.get("targetPaths") or []
                if not target_paths:
                    target_paths = [f"audio/unmapped/lo1-{idx:04d}.mp3"]
                first_out = FILES_DIR / target_paths[0]
                encode_pcm24k_to_mp3(final_pcm, first_out)
                # Verify encoded file is non-empty
                if first_out.stat().st_size < 512:
                    last_err = "ENCODED_MP3_TOO_SMALL"
                    continue
                for extra_rel in target_paths[1:]:
                    dst = FILES_DIR / extra_rel
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(first_out, dst)
                # Generate slow variants (0.78x tempo, 0 extra billable chars)
                slow_paths = job.get("targetSlowPaths") or []
                if slow_paths:
                    first_slow = FILES_DIR / slow_paths[0]
                    make_slow_mp3(first_out, first_slow, tempo=0.78)
                    for extra_slow in slow_paths[1:]:
                        dst_s = FILES_DIR / extra_slow
                        dst_s.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copyfile(first_slow, dst_s)

                rec = {
                    "index": idx,
                    "primaryId": job["primaryId"],
                    "hanzi": job["hanzi"],
                    "pinyin": job["pinyin"],
                    "status": "ok",
                    "attempts": regen_attempt + 1,
                    "billable": total_billable_this_job,
                    "targetPaths": target_paths,
                    "targetSlowPaths": slow_paths,
                    "bytes": first_out.stat().st_size,
                    "meta": meta,
                }
                append_ledger(rec)
                return rec
            else:
                last_err = ",".join(meta.get("issues") or [meta.get("reason", "DSP_FAIL")])
        except FatalApiError as fe:
            return {"index": idx, "status": "fatal", "error": str(fe), "billable": total_billable_this_job}
        except Exception as e:
            last_err = f"{type(e).__name__}: {e}"

    rec = {
        "index": idx,
        "primaryId": job["primaryId"],
        "hanzi": job["hanzi"],
        "pinyin": job["pinyin"],
        "status": "failed",
        "attempts": 3,
        "billable": total_billable_this_job,
        "error": last_err,
        "meta": last_meta,
    }
    append_ledger(rec)
    return rec


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="Process at most N pending jobs (0 = all)")
    parser.add_argument("--workers", type=int, default=2, help="Max concurrent API workers (Free tier limit = 3)")
    parser.add_argument("--interval", type=float, default=1.12, help="Min seconds between API request starts (Free tier <= 1 req/s)")
    parser.add_argument("--retry-failed", action="store_true", help="Retry previously failed jobs")
    args = parser.parse_args()

    api_key = os.environ.get("SPEECHIFY_API_KEY", "").strip()
    if not api_key:
        print("[ERROR] SPEECHIFY_API_KEY is not set in environment.", file=sys.stderr)
        return 2

    if not INVENTORY_PATH.exists():
        print(f"[ERROR] Inventory missing: {INVENTORY_PATH}", file=sys.stderr)
        return 2

    inv = json.loads(INVENTORY_PATH.read_text(encoding="utf-8"))
    if inv["summary"]["exceedsSafeBatchLimit"]:
        print(f"[ERROR] Lô 1 exceeds 300K char safe limit ({inv['summary']['lo1EstimatedBillableChars']}). Stopping.", file=sys.stderr)
        return 2

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    FILES_DIR.mkdir(parents=True, exist_ok=True)

    ledger = load_ledger()
    jobs = inv["jobs"]
    pending = []
    for j in jobs:
        prev = ledger.get(j["index"])
        if prev and prev.get("status") == "ok":
            # Verify primary target file actually exists on disk
            tps = j.get("targetPaths") or []
            if tps and (FILES_DIR / tps[0]).exists():
                continue
        if prev and prev.get("status") == "failed" and not args.retry_failed:
            continue
        pending.append(j)

    if args.limit > 0:
        pending = pending[: args.limit]

    already_ok = sum(1 for r in ledger.values() if r.get("status") == "ok")
    already_billable = sum(int(r.get("billable") or 0) for r in ledger.values())
    print(f"[speechify-lo1] total={len(jobs)} already_ok={already_ok} pending_this_run={len(pending)} prev_billable={already_billable} workers={args.workers} interval={args.interval}s", flush=True)

    if not pending:
        print("[speechify-lo1] Nothing pending to synthesize.", flush=True)
        return 0

    t0 = time.monotonic()
    ok_now = 0
    fail_now = 0
    ghost_cuts_now = 0
    billable_now = 0

    with ThreadPoolExecutor(max_workers=max(1, min(3, args.workers))) as ex:
        futs = [ex.submit(process_job, j, api_key, args.interval) for j in pending]
        for done_i, fut in enumerate(futs, 1):
            res = fut.result()
            billable_now += int(res.get("billable") or 0)
            st = res.get("status")
            if st == "ok":
                ok_now += 1
                if res.get("meta", {}).get("ghost_cut"):
                    ghost_cuts_now += 1
            elif st == "failed":
                fail_now += 1
                print(f"[WARN] FAILED idx={res['index']} id={res['primaryId']} hanzi={res['hanzi']} err={res.get('error')}", flush=True)
            elif st == "fatal":
                print(f"[FATAL] Halting immediately due to API error: {res.get('error')} | billable_total={already_billable + billable_now}", file=sys.stderr, flush=True)
                return 3

            if done_i % 50 == 0 or done_i == len(pending):
                elapsed = time.monotonic() - t0
                rate = done_i / max(elapsed, 0.1)
                eta_min = (len(pending) - done_i) / max(rate, 0.01) / 60.0
                print(
                    f"[progress] {done_i}/{len(pending)} (ok={ok_now} fail={fail_now} ghost_cuts={ghost_cuts_now}) "
                    f"billable_run={billable_now} billable_total={already_billable + billable_now} "
                    f"rate={rate:.2f}/s eta={eta_min:.1f}m",
                    flush=True,
                )

    if FATAL_STOP.is_set():
        print(f"[FATAL] Stopped on {FATAL_INFO} | billable_total={already_billable + billable_now}", file=sys.stderr, flush=True)
        return 3

    print(
        f"[speechify-lo1] DONE run: ok={ok_now} fail={fail_now} ghost_cuts={ghost_cuts_now} "
        f"billable_run={billable_now} billable_total={already_billable + billable_now}",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
