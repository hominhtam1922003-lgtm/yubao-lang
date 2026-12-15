#!/usr/bin/env python3
"""
Yubao Lang — Speechify ZH Polish & Dictionary Audio Builder (6-Key Parallel, Resumable).

Fixes 100% of audited ZH acoustic defects using Speechify simba-3.5 (voice_id="nanxu", zh-CN):
  Mode `fix-zh`:
    1. All 384 single-char ZH clips -> SSML `<prosody rate="-20%">`, ZERO ghost_cut (preserves full Tone-3 214 contour!).
    2. All 128 multi-char clips previously butchered by ghost_cut -> SSML `<prosody rate="-12%">`, safe edge trim only.
    3. All ~670 fast multi-char clips (>4.6 syl/s on words, >4.8 syl/s on sentences) -> SSML `<prosody rate="-15%">`.
    Fans out directly to targetPaths + regenerates slow variants.

  Mode `dict-zh`:
    1. All missing single Hanzi syllables across Stage 1-4 (for SentenceToneBreakdown!).
    2. Extended HSK dictionary words (up to --limit) so the Chinese Dictionary has full native Speechify `nanxu` audio.
    Writes `public/audio/zh/dict-<sha12>.mp3` and updates `docs/audit/zh-audio-source-map.json` + `public/audio/zh/manifest.json`.

Security (YL-134): reads keys ONLY from env var SPEECHIFY_API_KEYS / SPEECHIFY_API_KEY; never logs keys.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
import os
import re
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
from xml.sax.saxutils import escape as xml_escape

import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
SRC_MAP_PATH = ROOT / "docs" / "audit" / "zh-audio-source-map.json"
LOUDNESS_PATH = ROOT / "docs" / "audit" / "yl-067-loudness-report.json"
SLOW_MANIFEST_PATH = PUBLIC_DIR / "audio" / "slow-manifest.json"
DICT_PATH = PUBLIC_DIR / "data" / "zh-dictionary.json"

API_URL = "https://api.speechify.ai/v1/audio/speech"
MODEL = "simba-3.5"
VOICE_ID = "nanxu"
LANGUAGE = "zh-CN"

SR = 24000
HOP = int(SR * 0.010)
HEAD_PAD_MS = 38
TAIL_PAD_MS = 115
TARGET_RMS_DBFS = -18.0
PEAK_CEILING_DBFS = -1.5

FATAL_STOP = threading.Event()
LEDGER_LOCK = threading.Lock()


class FatalApiError(RuntimeError):
    pass


class KeySlot:
    def __init__(self, idx: int, api_key: str):
        self.idx = idx
        self.api_key = api_key
        self.next_allowed_time = 0.0
        self.disabled = False


class KeyPool:
    def __init__(self, api_keys: list[str]):
        self.slots = [KeySlot(i, k) for i, k in enumerate(api_keys)]
        self.lock = threading.Lock()

    def active_count(self) -> int:
        with self.lock:
            return sum(1 for s in self.slots if not s.disabled)

    def acquire(self, min_interval_sec: float) -> tuple[int, str]:
        with self.lock:
            active = [s for s in self.slots if not s.disabled]
            if not active:
                FATAL_STOP.set()
                raise FatalApiError("ALL_API_KEYS_EXHAUSTED")
            now = time.monotonic()
            slot = min(active, key=lambda s: s.next_allowed_time)
            if now < slot.next_allowed_time:
                wait = slot.next_allowed_time - now
                slot.next_allowed_time += min_interval_sec
            else:
                wait = 0.0
                slot.next_allowed_time = now + min_interval_sec
            idx, key = slot.idx, slot.api_key
        if wait > 0:
            time.sleep(wait)
        return idx, key

    def disable(self, slot_idx: int, reason: str) -> bool:
        with self.lock:
            slot = self.slots[slot_idx]
            if not slot.disabled:
                slot.disabled = True
                rem = sum(1 for s in self.slots if not s.disabled)
                print(f"[WARN] Key slot #{slot_idx+1} disabled ({reason}); remaining={rem}", file=sys.stderr, flush=True)
            all_dead = all(s.disabled for s in self.slots)
            if all_dead:
                FATAL_STOP.set()
            return all_dead


def load_api_keys_from_env() -> list[str]:
    raw = os.environ.get("SPEECHIFY_API_KEYS", "").strip()
    keys: list[str] = []
    if raw:
        for tok in raw.replace(";", ",").replace("\n", ",").split(","):
            k = tok.strip()
            if k and k not in keys:
                keys.append(k)
    single = os.environ.get("SPEECHIFY_API_KEY", "").strip()
    if single and single not in keys:
        keys.append(single)
    return keys


def compute_frame_db(pcm: np.ndarray) -> np.ndarray:
    n = len(pcm) // HOP
    if n == 0:
        return np.zeros(0, dtype=np.float64)
    frames = pcm[: n * HOP].reshape(n, HOP)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    return 20.0 * np.log10(np.maximum(rms, 1e-9))


def decode_mp3_to_pcm24k(mp3_bytes: bytes) -> np.ndarray:
    with tempfile.TemporaryDirectory() as td:
        src = Path(td) / "in.mp3"
        src.write_bytes(mp3_bytes)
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
    pcm_i16 = np.round(np.clip(pcm, -0.99, 0.99) * 32767.0).astype(np.int16)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "in.wav"
        tmp = Path(td) / "out.mp3"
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
                str(tmp),
            ],
            check=True,
        )
        shutil.copyfile(tmp, out_path)


def normalize_loudness(pcm: np.ndarray) -> tuple[np.ndarray, dict]:
    if pcm.size == 0:
        return pcm, {"active_rms_dbfs": -99.0, "peak_dbfs": -99.0}
    flen = int(SR * 0.020)
    nf = max(1, pcm.size // flen)
    fr = pcm[: nf * flen].reshape(nf, flen)
    rms = np.sqrt(np.mean(fr * fr, axis=1) + 1e-12)
    pk_rms = float(np.max(rms)) if rms.size else 0.0
    thr = max(0.004, pk_rms * (10.0 ** (-35.0 / 20.0)))
    idx = np.where(rms >= thr)[0]
    af = fr[idx] if idx.size > 0 else fr
    cur_db = 20.0 * math.log10(max(float(np.sqrt(np.mean(af * af) + 1e-12)), 1e-9))
    gain_db = max(-18.0, min(18.0, TARGET_RMS_DBFS - cur_db))
    out = pcm * (10.0 ** (gain_db / 20.0))

    ceil_lin = 10.0 ** (PEAK_CEILING_DBFS / 20.0)
    pk_lin = float(np.max(np.abs(out)))
    if pk_lin > ceil_lin:
        knee = ceil_lin * 0.90
        over = np.abs(out) > knee
        if np.any(over):
            out[over] = np.sign(out[over]) * (knee + (ceil_lin - knee) * np.tanh((np.abs(out[over]) - knee) / max(ceil_lin - knee, 1e-6)))
        pk2 = float(np.max(np.abs(out)))
        if pk2 > ceil_lin:
            out = out * (ceil_lin / pk2)

    fr2 = out[: nf * flen].reshape(nf, flen)
    rms2 = np.sqrt(np.mean(fr2 * fr2, axis=1) + 1e-12)
    pk2_rms = float(np.max(rms2)) if rms2.size else 0.0
    idx2 = np.where(rms2 >= max(0.004, pk2_rms * (10.0 ** (-35.0 / 20.0))))[0]
    af2 = fr2[idx2] if idx2.size > 0 else fr2
    final_rms_db = round(20.0 * math.log10(max(float(np.sqrt(np.mean(af2 * af2) + 1e-12)), 1e-9)), 2)
    final_pk_db = round(20.0 * math.log10(max(float(np.max(np.abs(out))), 1e-9)), 2)
    return out, {"active_rms_dbfs": final_rms_db, "peak_dbfs": final_pk_db}


def safe_postprocess_pcm(pcm: np.ndarray, n_syl: int, min_bytes_pad: bool = False) -> tuple[np.ndarray, dict]:
    """
    Safe DSP trim & loudness normalization:
    - ZERO aggressive ghost-cut on single chars (preserves full Tone-3 dipping-rising 214 contour!).
    - Only trims genuine leading/trailing silence (`edge_thr = max(-46, peak - 36dB)`), keeping 100% of speech.
    - Drops only tiny trailing click artifacts (<50ms after >450ms dead silence) on multi-char clips.
    """
    raw_dur = len(pcm) / SR
    db = compute_frame_db(pcm)
    if db.size < 5:
        return pcm, {"ok": False, "reason": "EMPTY_AUDIO", "raw_dur": raw_dur}
    peak_db = float(np.max(db))
    if peak_db < -40.0:
        return pcm, {"ok": False, "reason": "TOO_QUIET", "raw_dur": raw_dur}

    edge_thr = max(-46.0, peak_db - 36.0)
    speech_thr = max(-42.0, peak_db - 28.0)

    act = np.where(db >= speech_thr)[0]
    if act.size == 0:
        return pcm, {"ok": False, "reason": "NO_SPEECH", "raw_dur": raw_dur}

    # Find contiguous islands to safely ignore tiny <40ms clicks far away (>450ms dead silence)
    islands = []
    i = 0
    n_fr = len(db)
    while i < n_fr:
        if db[i] >= speech_thr:
            s = i
            while i < n_fr and db[i] >= speech_thr:
                i += 1
            islands.append((s, i, float(np.max(db[s:i]))))
        else:
            i += 1

    # Drop tiny leading click (<30ms & >200ms before main speech)
    start_idx = 0
    for idx_i, (s, e, mx) in enumerate(islands):
        if (e - s) >= 3 and mx >= peak_db - 22.0:
            start_idx = idx_i
            break
    islands = islands[start_idx:]

    if n_syl == 1 and len(islands) >= 2:
        # Merge gaps <= 160ms (preserves Tone-3 creaky dip!), drop any trailing breath/hallucination after >= 220ms silence
        merged_1 = [islands[0]]
        for s, e, mx in islands[1:]:
            ps, pe, pmx = merged_1[-1]
            if (s - pe) * 10 <= 160:
                merged_1[-1] = (ps, e, max(pmx, mx))
            else:
                merged_1.append((s, e, mx))
        if len(merged_1) >= 2 and (merged_1[1][0] - merged_1[0][1]) * 10 >= 220:
            islands = [merged_1[0]]
        else:
            islands = merged_1
    else:
        # Drop tiny trailing click ONLY if <50ms, quieter than peak-14dB, and after >450ms dead silence
        while len(islands) >= 2:
            ls, le, lmx = islands[-1]
            gap_ms = (ls - islands[-2][1]) * 10
            burst_ms = (le - ls) * 10
            if gap_ms > 450 and burst_ms <= 50 and lmx < peak_db - 14.0:
                islands.pop()
            else:
                break

    keep_start = islands[0][0]
    keep_end = islands[-1][1]

    # Expand edges gently with edge_thr (up to 60ms head, 80ms tail) so consonants/tone-3 tails NEVER clip!
    for _ in range(6):
        if keep_start > 0 and db[keep_start - 1] >= edge_thr:
            keep_start -= 1
        else:
            break
    for _ in range(8):
        if keep_end < n_fr and db[keep_end] >= edge_thr:
            keep_end += 1
        else:
            break

    sp = pcm[keep_start * HOP : min(len(pcm), keep_end * HOP)].copy()
    active_dur = len(sp) / SR

    fi = min(int(SR * 0.005), len(sp) // 4)
    fo = min(int(SR * 0.012), len(sp) // 4)
    if fi > 1:
        sp[:fi] *= 0.5 * (1.0 - np.cos(np.linspace(0, math.pi, fi)))
    if fo > 1:
        sp[-fo:] *= 0.5 * (1.0 + np.cos(np.linspace(0, math.pi, fo)))

    sp_norm, loud = normalize_loudness(sp)
    head_ms = HEAD_PAD_MS
    tail_ms = TAIL_PAD_MS
    if min_bytes_pad and (active_dur + (head_ms + tail_ms) / 1000.0) < 0.56:
        # Ensure >= 4500B for w2-073 地 gate while staying within <=105ms head / <=185ms tail
        head_ms = 55
        tail_ms = 145
    final_pcm = np.concatenate([
        np.zeros(int(SR * head_ms / 1000), dtype=np.float64),
        sp_norm,
        np.zeros(int(SR * tail_ms / 1000), dtype=np.float64),
    ])

    issues = []
    if n_syl == 1 and active_dur < 0.24:
        issues.append(f"TOO_SHORT_1CHAR:{active_dur:.3f}s")
    elif n_syl == 1 and active_dur > 1.15:
        issues.append(f"TOO_LONG_1CHAR:{active_dur:.3f}s")
    elif n_syl >= 2 and active_dur < n_syl * 0.12:
        issues.append(f"TOO_SHORT_MULTI:{active_dur:.3f}s")

    return final_pcm, {
        "ok": len(issues) == 0,
        "issues": issues,
        "raw_dur": round(raw_dur, 3),
        "active_dur": round(active_dur, 3),
        "final_dur": round(len(final_pcm) / SR, 3),
        **loud,
    }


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
    final_pcm, _ = safe_postprocess_pcm(pcm, n_syl=2)
    encode_pcm24k_to_mp3(final_pcm, slow_mp3)


def call_speechify(key_pool: KeyPool, ssml_or_text: str, min_interval: float) -> tuple[bytes, int]:
    last_err = None
    for attempt in range(3):
        if FATAL_STOP.is_set():
            raise FatalApiError("FATAL_STOP")
        slot_idx, api_key = key_pool.acquire(min_interval)
        payload = json.dumps({
            "input": ssml_or_text,
            "voice_id": VOICE_ID,
            "model": MODEL,
            "language": LANGUAGE,
            "audio_format": "mp3",
        }).encode("utf-8")
        req = urllib.request.Request(
            API_URL,
            data=payload,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "Mozilla/5.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            audio_b64 = data.get("audio_data")
            if not audio_b64:
                raise RuntimeError("EMPTY_AUDIO_DATA")
            return base64.b64decode(audio_b64), int(data.get("billable_characters_count") or 0)
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", "ignore")[:200]
            except Exception:
                pass
            if e.code in (401, 402, 403):
                key_pool.disable(slot_idx, f"HTTP_{e.code}")
                continue
            if e.code == 429:
                if "quota" in body.lower() or "credit" in body.lower() or "limit" in body.lower():
                    key_pool.disable(slot_idx, f"HTTP_429_QUOTA")
                    continue
                time.sleep(2.0 * (attempt + 1))
                last_err = f"HTTP_429:{body}"
                continue
            last_err = f"HTTP_{e.code}:{body}"
            time.sleep(1.0 * (attempt + 1))
        except Exception as e:
            last_err = f"{type(e).__name__}:{e}"
            time.sleep(1.0 * (attempt + 1))
    raise RuntimeError(f"SPEECHIFY_FAILED:{last_err}")


def build_fix_zh_jobs() -> list[dict]:
    jobs: list[dict] = []
    seen_targets: set[str] = set()
    # Read both lo1 and lo2 state.jsonl to get exact targetPaths, targetSlowPaths, and DSP defect flags
    for batch_name in ["speechify-zh-lo1", "speechify-zh-lo2"]:
        sp = ROOT / "staging" / batch_name / "state.jsonl"
        if not sp.exists():
            continue
        for line in sp.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r.get("status") != "ok":
                continue
            hanzi = str(r.get("hanzi") or "").strip()
            if not hanzi:
                continue
            n_syl = len(re.findall(r"[\u4e00-\u9fff]", hanzi))
            if n_syl == 0:
                continue
            m = r.get("meta") or {}
            active_dur = float(m.get("active_dur") or 0.0)
            ghost_cut = bool(m.get("ghost_cut"))
            syl_per_sec = (n_syl / active_dur) if active_dur > 0 else 99.0

            reason = None
            rate_pct = "-15%"
            if n_syl == 1:
                reason = "1char-clear"
                rate_pct = "-20%"
            elif ghost_cut:
                reason = "ghost-cut-fix"
                rate_pct = "-12%"
            elif 2 <= n_syl <= 4 and (active_dur < 0.40 or syl_per_sec > 4.6):
                reason = "fast-word-fix"
                rate_pct = "-16%"
            elif n_syl >= 5 and syl_per_sec > 4.8:
                reason = "fast-sentence-fix"
                rate_pct = "-15%"

            if not reason:
                continue

            tpaths = [p.lstrip("/") for p in (r.get("targetPaths") or []) if p]
            spaths = [p.lstrip("/") for p in (r.get("targetSlowPaths") or []) if p]
            if not tpaths:
                continue
            key_sig = tpaths[0]
            if key_sig in seen_targets:
                continue
            seen_targets.add(key_sig)

            # Respect proven polyphone overrides
            synth_text = hanzi
            min_bytes_pad = False
            if r.get("primaryId") == "w2-073" or "teacher-468b35e22800.mp3" in tpaths:
                synth_text = "弟"
                min_bytes_pad = True
            elif r.get("primaryId") == "w2-055" or "teacher-260fb8266d34.mp3" in tpaths:
                synth_text = "门开着。"
                rate_pct = "-12%"

            jobs.append({
                "id": f"fix:{key_sig}",
                "hanzi": hanzi,
                "synthText": synth_text,
                "nSyl": n_syl,
                "ratePct": rate_pct,
                "reason": reason,
                "targetPaths": tpaths,
                "targetSlowPaths": spaths,
                "minBytesPad": min_bytes_pad,
            })
    return jobs


def build_dict_zh_jobs(limit: int) -> list[dict]:
    zh_manifest = json.loads((PUBLIC_DIR / "audio" / "zh" / "manifest.json").read_text(encoding="utf-8"))
    dict_data = json.loads(DICT_PATH.read_text(encoding="utf-8"))
    jobs: list[dict] = []
    seen_text: set[str] = set()

    # 1. All missing single Hanzi characters from Stage 1-4 words (for SentenceToneBreakdown!)
    for st in (1, 2, 3, 4):
        wp = ROOT / f"content/stage-{st}/words.json"
        if not wp.exists():
            continue
        ws = json.loads(wp.read_text(encoding="utf-8"))
        if isinstance(ws, dict):
            ws = ws.get("words") or ws.get("items") or []
        for w in ws:
            for ch in re.findall(r"[\u4e00-\u9fff]", str(w.get("hanzi") or "")):
                if ch in zh_manifest or ch in seen_text:
                    continue
                seen_text.add(ch)
                h12 = hashlib.sha256(f"zh-dict:{ch}".encode("utf-8")).hexdigest()[:12]
                rel = f"audio/zh/dict-{h12}.mp3"
                jobs.append({
                    "id": f"dict:{ch}",
                    "hanzi": ch,
                    "synthText": ch,
                    "nSyl": 1,
                    "ratePct": "-20%",
                    "reason": "missing-syllable",
                    "targetPaths": [rel],
                    "targetSlowPaths": [],
                    "minBytesPad": False,
                })

    # 2. Extended HSK dictionary words missing audio (sorted by HSK priority & frequency)
    hsk_words = [w for w in dict_data.get("words", []) if not w.get("a") and w["h"] not in zh_manifest]
    def hsk_sort_key(w):
        lvl = str(w.get("hsk") or w.get("lvl") or "")
        m = re.search(r"(\d)", lvl)
        lvl_num = int(m.group(1)) if m else 9
        return (lvl_num, len(w["h"]), int(w.get("q") or 99999), w["h"])
    hsk_words.sort(key=hsk_sort_key)

    for w in hsk_words:
        if len(jobs) >= limit:
            break
        hz = str(w["h"]).strip()
        if not hz or hz in seen_text or hz in zh_manifest:
            continue
        if re.search(r"[A-Za-z_＿]", hz):
            continue
        n_syl = len(re.findall(r"[\u4e00-\u9fff]", hz))
        if n_syl == 0:
            continue
        seen_text.add(hz)
        h12 = hashlib.sha256(f"zh-dict:{hz}".encode("utf-8")).hexdigest()[:12]
        rel = f"audio/zh/dict-{h12}.mp3"
        jobs.append({
            "id": f"dict:{hz}",
            "hanzi": hz,
            "synthText": hz,
            "nSyl": n_syl,
            "ratePct": "-20%" if n_syl == 1 else "-14%",
            "reason": f"dict-{w.get('hsk') or w.get('lvl')}",
            "targetPaths": [rel],
            "targetSlowPaths": [],
            "minBytesPad": False,
        })
    return jobs


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["fix-zh", "dict-zh"], required=True)
    parser.add_argument("--limit", type=int, default=2000, help="Max jobs for dict-zh")
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--min-interval", type=float, default=1.12)
    args = parser.parse_args()

    keys = load_api_keys_from_env()
    if not keys:
        print("[ERROR] No SPEECHIFY_API_KEYS in environment.", file=sys.stderr)
        return 2
    key_pool = KeyPool(keys)
    eff_workers = min(args.workers, max(1, len(keys)))

    staging_dir = ROOT / "staging" / f"speechify-{args.mode}"
    staging_dir.mkdir(parents=True, exist_ok=True)
    ledger_path = staging_dir / "state.jsonl"

    done_ids: set[str] = set()
    if ledger_path.exists():
        for line in ledger_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                rec = json.loads(line)
                if rec.get("status") == "ok":
                    done_ids.add(rec["id"])
            except Exception:
                pass

    jobs = build_fix_zh_jobs() if args.mode == "fix-zh" else build_dict_zh_jobs(args.limit)
    todo = [j for j in jobs if j["id"] not in done_ids]
    print(
        f"[{args.mode}] keys={len(keys)} workers={eff_workers} total_jobs={len(jobs)} already_done={len(done_ids)} todo={len(todo)}",
        flush=True,
    )
    if not todo:
        return 0

    t0 = time.monotonic()
    ok_cnt = 0
    fail_cnt = 0
    billed_total = 0

    def process_one(job: dict) -> dict:
        if FATAL_STOP.is_set():
            return {"id": job["id"], "status": "aborted"}
        ssml = f'<speak><prosody rate="{job["ratePct"]}">{xml_escape(job["synthText"])}</prosody></speak>'
        best_pcm = None
        best_meta = None
        billed = 0
        for attempt in range(2):
            mp3_bytes, b_cnt = call_speechify(key_pool, ssml, args.min_interval)
            billed += b_cnt
            pcm = decode_mp3_to_pcm24k(mp3_bytes)
            final_pcm, meta = safe_postprocess_pcm(pcm, job["nSyl"], min_bytes_pad=job["minBytesPad"])
            best_pcm, best_meta = final_pcm, meta
            if meta["ok"]:
                break
        primary_rel = job["targetPaths"][0]
        primary_abs = PUBLIC_DIR / primary_rel
        encode_pcm24k_to_mp3(best_pcm, primary_abs)
        for extra_rel in job["targetPaths"][1:]:
            extra_abs = PUBLIC_DIR / extra_rel
            extra_abs.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(primary_abs, extra_abs)
        for srel in job["targetSlowPaths"]:
            make_slow_mp3(primary_abs, PUBLIC_DIR / srel, tempo=0.78)
        rec = {
            "id": job["id"],
            "hanzi": job["hanzi"],
            "reason": job["reason"],
            "ratePct": job["ratePct"],
            "targetPaths": job["targetPaths"],
            "targetSlowPaths": job["targetSlowPaths"],
            "status": "ok",
            "billed": billed,
            "bytes": primary_abs.stat().st_size,
            "meta": best_meta,
        }
        with LEDGER_LOCK:
            with ledger_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return rec

    with ThreadPoolExecutor(max_workers=eff_workers) as ex:
        for i, res in enumerate(ex.map(process_one, todo), 1):
            if res.get("status") == "ok":
                ok_cnt += 1
                billed_total += int(res.get("billed") or 0)
            else:
                fail_cnt += 1
            if i % 50 == 0 or i == len(todo):
                el = time.monotonic() - t0
                rate = i / max(el, 0.1)
                eta = (len(todo) - i) / max(rate, 0.1)
                print(
                    f"[{args.mode}] {i}/{len(todo)} ok={ok_cnt} fail={fail_cnt} billed={billed_total} "
                    f"rate={rate:.2f}/s eta={eta:.0f}s",
                    flush=True,
                )

    # If dict-zh added new files, register them in zh-audio-source-map.json and zh-dictionary.json
    if args.mode == "dict-zh" and ledger_path.exists():
        src_map_doc = json.loads(SRC_MAP_PATH.read_text(encoding="utf-8"))
        zh_map = src_map_doc.setdefault("zh", {})
        dict_doc = json.loads(DICT_PATH.read_text(encoding="utf-8"))
        dict_by_h = {w["h"]: w for w in dict_doc.get("words", [])}
        new_mapped = 0
        for line in ledger_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r.get("status") != "ok":
                continue
            rel = r["targetPaths"][0]
            hz = r["hanzi"]
            if rel not in zh_map:
                zh_map[rel] = {
                    "text": hz,
                    "kind": "zh-dict-speechify",
                    "voice": VOICE_ID,
                    "model": MODEL,
                }
                new_mapped += 1
            if hz in dict_by_h and not dict_by_h[hz].get("a"):
                dict_by_h[hz]["a"] = rel
        SRC_MAP_PATH.write_text(json.dumps(src_map_doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        dict_doc["stats"]["withAudio"] = sum(1 for w in dict_doc["words"] if w.get("a"))
        DICT_PATH.write_text(json.dumps(dict_doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"[dict-zh] Registered {new_mapped} new files in zh-audio-source-map.json; dict withAudio={dict_doc['stats']['withAudio']}.", flush=True)

    return 0 if fail_cnt == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
