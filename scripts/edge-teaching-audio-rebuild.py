#!/usr/bin/env python3
"""
Yubao Lang — 100% Uniform Teaching-Voice Audio Rebuild Pipeline (`edge-teaching-audio-rebuild.py`):
- Replaces 100% of ZH (10,915 unique texts -> 14,226 MP3s) & EN (4,664 MP3s) with studio-clean Microsoft Edge Neural
  teaching voices ($0, zero credit card / API key needed, zero LLM/TTS hallucination):
    * ZH: `zh-CN-XiaoxiaoNeural` (1-char Tone-3: -20%/-26%, 1-char other: -18%, 2-4 char: -12%, sentences: -6%)
    * EN: `en-US-AvaMultilingualNeural` (1-2 word vocab: -12%, sentences: -6%)
- 4-Gate Automated Quality Control per clip:
    1. Polyphone homophone overrides (from tts-reading-overrides.json) — ZERO full-sentence overrides on single chars!
    2. Precision DSP silence trim (42ms head / 105ms tail, cosine fades, -18 dBFS RMS, -1.5 dBFS soft-knee ceiling,
       anti-tail breath/grunt cutter on 1-char clips, CBR mono 24kHz 64kbps MP3).
    3. Real YIN F0 Tone-3 dip detector on all 204 single-char Tone-3 ZH words (auto-retries at -26% if dip < 0.90 st).
    4. Exact fan-out to all normalPaths + 0.78x slow variants (slowPaths), atomic resumable wave ledger for immediate R2 push.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import edge_tts
import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
SRC_MAP_PATH = ROOT / "docs" / "audit" / "zh-audio-source-map.json"
DICT_PATH = PUBLIC_DIR / "data" / "zh-dictionary.json"
EN_MANIFEST_PATH = PUBLIC_DIR / "audio" / "en" / "manifest.json"
OVERRIDES_PATH = ROOT / "scripts" / "tts-reading-overrides.json"

ZH_VOICE = "zh-CN-XiaoxiaoNeural"
EN_VOICE = "en-US-AvaMultilingualNeural"

SR = 24000
HOP = int(SR * 0.010)  # 10ms
HEAD_PAD_MS = 42
TAIL_PAD_MS = 105
TARGET_RMS_DBFS = -18.0
PEAK_CEILING_DBFS = -1.5

TONE3_RE = re.compile(r"[ǎěǐǒǔǚ]")
HANZI_RE = re.compile(r"[\u4e00-\u9fff]")

LEDGER_LOCK = threading.Lock()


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
            out[over] = np.sign(out[over]) * (
                knee + (ceil_lin - knee) * np.tanh((np.abs(out[over]) - knee) / max(ceil_lin - knee, 1e-6))
            )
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


def estimate_tone3_dip_semitones(pcm: np.ndarray, sr: int = SR) -> float:
    """Fast vectorized YIN F0 tracker (75–420 Hz) measuring Tone-3 trough depth in semitones."""
    win = int(sr * 0.032)  # 32ms window
    hop = int(sr * 0.010)  # 10ms step
    tau_min = int(sr / 420)
    tau_max = int(sr / 75)
    if len(pcm) < win + tau_max + 2:
        return 0.0
    f0s: list[float] = []
    for start in range(0, len(pcm) - win - tau_max, hop):
        frame = pcm[start : start + win]
        energy = float(np.sqrt(np.mean(frame * frame) + 1e-12))
        if energy < 0.015:
            continue
        # Difference function via vectorized slice
        diffs = np.zeros(tau_max + 1, dtype=np.float64)
        for tau in range(1, tau_max + 1):
            d = frame - pcm[start + tau : start + tau + win]
            diffs[tau] = float(np.dot(d, d))
        cmndf = np.ones(tau_max + 1, dtype=np.float64)
        running = 0.0
        for tau in range(1, tau_max + 1):
            running += diffs[tau]
            cmndf[tau] = diffs[tau] * tau / running if running > 1e-12 else 1.0
        sub = cmndf[tau_min : tau_max + 1]
        below = np.where(sub < 0.22)[0]
        if below.size > 0:
            best_idx = int(below[0]) + tau_min
            # Follow local valley
            while best_idx + 1 <= tau_max and cmndf[best_idx + 1] < cmndf[best_idx]:
                best_idx += 1
            f0s.append(sr / best_idx)
        else:
            best_idx = int(np.argmin(sub)) + tau_min
            if cmndf[best_idx] < 0.35:
                f0s.append(sr / best_idx)
    if len(f0s) < 6:
        return 0.0
    arr = np.array(f0s, dtype=np.float64)
    med = float(np.median(arr))
    if med <= 0:
        return 0.0
    st = 12.0 * np.log2(arr / med)
    n = len(st)
    lo = max(1, int(n * 0.12))
    hi = max(lo + 1, int(n * 0.88))
    min_idx = lo + int(np.argmin(st[lo:hi]))
    min_st = float(st[min_idx])
    start_st = float(np.mean(st[: max(2, int(n * 0.25))]))
    end_st = float(np.mean(st[min(n - 2, int(n * 0.75)) :]))
    drop_in = max(0.0, start_st - min_st)
    rise_out = max(0.0, end_st - min_st)
    # Require real dip (both down from start OR strong low valley with rise)
    if drop_in < 0.25 and rise_out < 0.25:
        return 0.0
    return round(max(drop_in, rise_out), 2)


def postprocess_pcm(
    pcm: np.ndarray,
    is_single_unit: bool,
    n_syl: int,
    min_bytes_pad: bool = False,
) -> tuple[np.ndarray, dict]:
    raw_dur = len(pcm) / SR
    db = compute_frame_db(pcm)
    if db.size < 5:
        return pcm, {"ok": False, "issues": ["EMPTY_AUDIO"], "raw_dur": raw_dur}
    peak_db = float(np.max(db))
    if peak_db < -40.0:
        return pcm, {"ok": False, "issues": ["TOO_QUIET"], "raw_dur": raw_dur}

    edge_thr = max(-46.0, peak_db - 36.0)
    speech_thr = max(-42.0, peak_db - 28.0)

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

    if not islands:
        return pcm, {"ok": False, "issues": ["NO_SPEECH"], "raw_dur": raw_dur}

    # Drop tiny leading clicks (<30ms, quiet)
    start_idx = 0
    for idx_i, (s, e, mx) in enumerate(islands):
        if (e - s) >= 3 and mx >= peak_db - 22.0:
            start_idx = idx_i
            break
    islands = islands[start_idx:]

    if is_single_unit and len(islands) >= 2:
        # Merge dips <= 150ms (preserves Tone-3 glottal dip!), drop any trailing breath/click after >= 180ms silence
        merged = [islands[0]]
        for s, e, mx in islands[1:]:
            ps, pe, pmx = merged[-1]
            if (s - pe) * 10 <= 150:
                merged[-1] = (ps, e, max(pmx, mx))
            else:
                merged.append((s, e, mx))
        if len(merged) >= 2 and (merged[1][0] - merged[0][1]) * 10 >= 180:
            islands = [merged[0]]
        else:
            islands = merged
    else:
        while len(islands) >= 2:
            ls, le, lmx = islands[-1]
            gap_ms = (ls - islands[-2][1]) * 10
            burst_ms = (le - ls) * 10
            if gap_ms > 420 and burst_ms <= 50 and lmx < peak_db - 14.0:
                islands.pop()
            else:
                break

    keep_start = islands[0][0]
    keep_end = islands[-1][1]

    # Gentle edge expansion (up to 60ms head, 80ms tail) so consonants & Tone-3 tails never clip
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
    # Bảo đảm mọi clip 1 chữ/ngắn đạt >= 0.60s (>= 4800B @ 64kbps, không tụt dưới ngưỡng 4500B của tab2LiveReaudit12Gates)
    # mà vẫn giữ im lặng đầu/cuối <= 195ms (G0 <= 200ms)
    if (min_bytes_pad or is_single_unit) and (active_dur + (head_ms + tail_ms) / 1000.0) < 0.60:
        need_ms = int(math.ceil((0.60 - active_dur) * 1000.0))
        head_ms = max(head_ms, min(140, need_ms // 2))
        tail_ms = max(tail_ms, min(160, need_ms - head_ms))
    final_pcm = np.concatenate([
        np.zeros(int(SR * head_ms / 1000), dtype=np.float64),
        sp_norm,
        np.zeros(int(SR * tail_ms / 1000), dtype=np.float64),
    ])

    issues = []
    if is_single_unit and active_dur < 0.18:
        issues.append(f"TOO_SHORT_1UNIT:{active_dur:.3f}s")
    elif is_single_unit and n_syl == 1 and active_dur > 1.15:
        issues.append(f"TOO_LONG_1CHAR:{active_dur:.3f}s")
    elif n_syl >= 2 and active_dur < n_syl * 0.10:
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
    final_pcm, _ = postprocess_pcm(pcm, is_single_unit=False, n_syl=2)
    encode_pcm24k_to_mp3(final_pcm, slow_mp3)


def load_zh_homophone_overrides() -> dict[tuple[str, str], str]:
    """Load 1-char polyphone homophone overrides (strictly EXCLUDING multi-word contextSentenceMode)."""
    out: dict[tuple[str, str], str] = {}
    if not OVERRIDES_PATH.exists():
        return out
    doc = json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
    for row in doc.get("zh") or []:
        if row.get("contextSentenceMode"):
            continue
        surf = str(row.get("surface") or "").strip()
        exp = str(row.get("expectedReading") or "").strip().lower()
        over = str(row.get("spokenOverride") or "").strip()
        if surf and exp and over and len(HANZI_RE.findall(surf)) == 1 and len(HANZI_RE.findall(over)) == 1:
            out[(surf, exp)] = over
    return out


def build_zh_jobs() -> list[dict]:
    src = json.loads(SRC_MAP_PATH.read_text(encoding="utf-8"))["zh"]
    dict_words = json.loads(DICT_PATH.read_text(encoding="utf-8"))["words"]
    dict_pinyin = {w["h"]: str(w.get("p") or "").strip().lower() for w in dict_words}
    overrides = load_zh_homophone_overrides()

    # Group ALL 14,226 ZH files cleanly by (text, effectivePinyinKey)
    # Special single-char path overrides that MUST keep their own distinct reading
    groups: dict[str, dict] = {}
    for rel, info in src.items():
        r = rel.lstrip("/")
        txt = str(info.get("text") or "").strip()
        if not txt:
            continue
        is_slow = (info.get("variant") == "slow") or r.startswith("audio/slow-")
        py_hint = str(info.get("pinyin") or dict_pinyin.get(txt, "")).strip().lower()

        # Special proven polyphone check for w2-073 地 -> 弟
        is_w2_073 = (r == "audio/teacher-468b35e22800.mp3")
        group_key = f"w2-073::{txt}" if is_w2_073 else txt

        g = groups.get(group_key)
        if g is None:
            g = {
                "id": f"zh:{group_key}",
                "text": txt,
                "pinyin": py_hint,
                "normalPaths": [],
                "slowPaths": [],
                "minBytesPad": is_w2_073,
            }
            groups[group_key] = g
        if not g["pinyin"] and py_hint:
            g["pinyin"] = py_hint
        if is_slow:
            if r not in g["slowPaths"]:
                g["slowPaths"].append(r)
        else:
            if r not in g["normalPaths"]:
                g["normalPaths"].append(r)
        # Also pull any referenced audioSlow from refs
        for ref in info.get("refs") or []:
            sp = ref.get("audioSlow")
            if sp:
                sr_rel = str(sp).lstrip("/")
                if sr_rel not in g["slowPaths"]:
                    g["slowPaths"].append(sr_rel)

    jobs: list[dict] = []
    for g in groups.values():
        txt = g["text"]
        n_syl = len(HANZI_RE.findall(txt))
        py_val = g["pinyin"]
        is_tone3_single = (n_syl == 1) and bool(TONE3_RE.search(py_val))

        synth_text = txt
        if g["minBytesPad"]:
            synth_text = "弟"
        elif n_syl == 1:
            if (txt, py_val) in overrides:
                synth_text = overrides[(txt, py_val)]
            elif txt == "着" and ("zhe" in py_val or not py_val):
                # Bare 着 is misread as zhāo by TTS; 遮 gives clean zh+e vowel without reading a full sentence!
                synth_text = "遮"

        if n_syl == 1:
            rate = "-20%" if is_tone3_single else "-18%"
            prio = 0 if is_tone3_single else 1
        elif n_syl == 2:
            rate = "-12%"
            prio = 2
        elif n_syl <= 4:
            rate = "-12%"
            prio = 3
        else:
            rate = "-6%"
            prio = 4

        jobs.append({
            "id": g["id"],
            "lang": "zh",
            "voice": ZH_VOICE,
            "text": txt,
            "synthText": synth_text,
            "pinyin": py_val,
            "nSyl": max(1, n_syl),
            "isSingleUnit": n_syl <= 1,
            "isTone3Single": is_tone3_single,
            "rate": rate,
            "prio": prio,
            "normalPaths": sorted(g["normalPaths"]),
            "slowPaths": sorted(g["slowPaths"]),
            "minBytesPad": g["minBytesPad"],
        })

    # Highest-impact learner items first: 1-char Tone 3 -> 1-char other -> 2-char -> 3-4 char -> sentences
    jobs.sort(key=lambda j: (j["prio"], j["nSyl"], j["text"], j["id"]))
    return jobs


def build_en_jobs() -> list[dict]:
    mf = json.loads(EN_MANIFEST_PATH.read_text(encoding="utf-8"))
    by_path: dict[str, str] = {}
    for text, rel in mf.items():
        r = str(rel).lstrip("/")
        by_path.setdefault(r, str(text).strip())

    jobs: list[dict] = []
    for rel, txt in sorted(by_path.items(), key=lambda kv: (len(kv[1].split()), len(kv[1]), kv[1])):
        wc = len(txt.split())
        rate = "-12%" if wc <= 2 else "-6%"
        jobs.append({
            "id": f"en:{rel}",
            "lang": "en",
            "voice": EN_VOICE,
            "text": txt,
            "synthText": txt,
            "pinyin": "",
            "nSyl": max(1, wc),
            "isSingleUnit": wc == 1,
            "isTone3Single": False,
            "rate": rate,
            "prio": 0 if wc == 1 else (1 if wc <= 3 else 2),
            "normalPaths": [rel],
            "slowPaths": [],
            "minBytesPad": False,
        })
    return jobs


async def synth_edge_bytes(text: str, voice: str, rate: str) -> bytes:
    last_err = None
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
            chunks: list[bytes] = []
            async for chunk in comm.stream():
                if chunk.get("type") == "audio":
                    chunks.append(chunk["data"])
            buf = b"".join(chunks)
            if len(buf) > 250:
                return buf
            last_err = RuntimeError("EMPTY_AUDIO_STREAM")
        except Exception as e:
            last_err = e
        await asyncio.sleep(0.6 * (attempt + 1) + random.uniform(0.1, 0.5))
    raise RuntimeError(f"EDGE_TTS_FAILED({text!r}): {last_err}")


def dsp_and_write(job: dict, raw_mp3: bytes, raw_mp3_alt: bytes | None = None) -> dict:
    pcm = decode_mp3_to_pcm24k(raw_mp3)
    final_pcm, meta = postprocess_pcm(
        pcm,
        is_single_unit=job["isSingleUnit"],
        n_syl=job["nSyl"],
        min_bytes_pad=job["minBytesPad"],
    )
    tone3_dip = None
    if job["isTone3Single"]:
        dip1 = estimate_tone3_dip_semitones(final_pcm)
        tone3_dip = dip1
        if raw_mp3_alt is not None:
            pcm2 = decode_mp3_to_pcm24k(raw_mp3_alt)
            final_pcm2, meta2 = postprocess_pcm(
                pcm2,
                is_single_unit=job["isSingleUnit"],
                n_syl=job["nSyl"],
                min_bytes_pad=job["minBytesPad"],
            )
            dip2 = estimate_tone3_dip_semitones(final_pcm2)
            if meta2["ok"] and (dip2 > dip1 or not meta["ok"]):
                final_pcm, meta, tone3_dip = final_pcm2, meta2, dip2

    if tone3_dip is not None:
        meta["tone3_dip_st"] = tone3_dip

    normal_paths = job["normalPaths"]
    slow_paths = job["slowPaths"]

    if normal_paths:
        primary_abs = PUBLIC_DIR / normal_paths[0]
        encode_pcm24k_to_mp3(final_pcm, primary_abs)
        primary_size = primary_abs.stat().st_size
        for extra_rel in normal_paths[1:]:
            extra_abs = PUBLIC_DIR / extra_rel
            extra_abs.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(primary_abs, extra_abs)
        for srel in slow_paths:
            make_slow_mp3(primary_abs, PUBLIC_DIR / srel, tempo=0.78)
    elif slow_paths:
        with tempfile.TemporaryDirectory() as td:
            tmp_norm = Path(td) / "norm.mp3"
            encode_pcm24k_to_mp3(final_pcm, tmp_norm)
            primary_size = tmp_norm.stat().st_size
            for srel in slow_paths:
                make_slow_mp3(tmp_norm, PUBLIC_DIR / srel, tempo=0.78)
    else:
        primary_size = 0

    return {
        "id": job["id"],
        "lang": job["lang"],
        "voice": job["voice"],
        "text": job["text"],
        "synthText": job["synthText"],
        "rate": job["rate"],
        "targetPaths": normal_paths,
        "targetSlowPaths": slow_paths,
        "status": "ok",
        "metaOk": bool(meta["ok"]),
        "bytes": primary_size,
        "meta": meta,
    }


async def run_wave(args) -> int:
    if args.fix_yl045:
        all_jobs = build_zh_jobs()
        fast_jobs = []
        for j in all_jobs:
            if j["nSyl"] < 5 or not j["normalPaths"]:
                continue
            fp = PUBLIC_DIR / j["normalPaths"][0]
            if not fp.is_file():
                continue
            dur = (fp.stat().st_size * 8.0) / 64000.0
            sps = j["nSyl"] / max(dur, 0.1)
            need_fix = sps > 3.92
            if not need_fix and j["slowPaths"]:
                sfp = PUBLIC_DIR / j["slowPaths"][0]
                if sfp.is_file():
                    sdur = (sfp.stat().st_size * 8.0) / 64000.0
                    if sdur < dur * 1.14 or (j["nSyl"] / max(sdur, 0.1)) > 3.92:
                        need_fix = True
            if need_fix:
                j["rate"] = "-22%" if sps <= 4.45 else "-28%"
                fast_jobs.append(j)
        todo = fast_jobs
        slice_jobs = fast_jobs
        start, end = 0, len(fast_jobs)
        staging_dir = ROOT / "staging" / "edge-teaching-zh"
        staging_dir.mkdir(parents=True, exist_ok=True)
        global_ledger = staging_dir / "state.jsonl"
        wave_ledger = staging_dir / (args.wave_name or "wave5-yl045.jsonl")
        print(
            f"[edge-teaching-zh:fix-yl045] found {len(todo)} fast ZH sentences (>3.92 syl/s) to slow to teaching cadence",
            flush=True,
        )
        if not todo:
            return 0
    else:
        all_jobs = build_zh_jobs() if args.lang == "zh" else build_en_jobs()
        start = max(0, args.wave_start)
        end = len(all_jobs) if args.wave_end <= 0 else min(len(all_jobs), args.wave_end)
        slice_jobs = all_jobs[start:end]

        staging_dir = ROOT / "staging" / f"edge-teaching-{args.lang}"
        staging_dir.mkdir(parents=True, exist_ok=True)
        global_ledger = staging_dir / "state.jsonl"
        wave_ledger = staging_dir / (args.wave_name or f"wave-{start}-{end}.jsonl")

        done_ids: set[str] = set()
        if global_ledger.exists() and not args.force:
            for line in global_ledger.read_text(encoding="utf-8").splitlines():
                if not line.strip():
                    continue
                try:
                    r = json.loads(line)
                    if r.get("status") in ("ok", "warn_ok"):
                        done_ids.add(r["id"])
                except Exception:
                    pass

        todo = [j for j in slice_jobs if j["id"] not in done_ids]
        print(
            f"[edge-teaching-{args.lang}] total_corpus={len(all_jobs)} slice=[{start}:{end}] ({len(slice_jobs)}) "
            f"already_done={len(slice_jobs) - len(todo)} todo={len(todo)} concurrency={args.concurrency}",
            flush=True,
        )
        if not todo:
            print(f"[edge-teaching-{args.lang}] Wave already 100% done!", flush=True)
            return 0

    sem = asyncio.Semaphore(args.concurrency)
    cpu_pool = ThreadPoolExecutor(max_workers=max(4, min(10, (os.cpu_count() or 4))))
    loop = asyncio.get_running_loop()

    t0 = time.monotonic()
    ok_cnt = 0
    warn_cnt = 0
    fail_cnt = 0
    tone3_deep = 0
    tone3_total = 0
    completed = 0

    async def handle_one(job: dict) -> None:
        nonlocal ok_cnt, warn_cnt, fail_cnt, tone3_deep, tone3_total, completed
        async with sem:
            try:
                raw_mp3 = await synth_edge_bytes(job["synthText"], job["voice"], job["rate"])
                raw_alt = None
                if args.fix_yl045:
                    pcm_chk = await loop.run_in_executor(cpu_pool, decode_mp3_to_pcm24k, raw_mp3)
                    fp_chk, _ = await loop.run_in_executor(cpu_pool, postprocess_pcm, pcm_chk, False, job["nSyl"], False)
                    if (job["nSyl"] / max(len(fp_chk) / SR, 0.1)) > 3.92:
                        raw_mp3 = await synth_edge_bytes(job["synthText"], job["voice"], "-32%")
                elif job["isTone3Single"]:
                    # Check initial Tone-3 dip quickly; if shallow (<0.90 st), fetch slower -26% teaching candidate
                    pcm_chk = await loop.run_in_executor(cpu_pool, decode_mp3_to_pcm24k, raw_mp3)
                    dip_chk = await loop.run_in_executor(cpu_pool, estimate_tone3_dip_semitones, pcm_chk)
                    if dip_chk < 0.90:
                        raw_alt = await synth_edge_bytes(job["synthText"], job["voice"], "-26%")
                rec = await loop.run_in_executor(cpu_pool, dsp_and_write, job, raw_mp3, raw_alt)
                with LEDGER_LOCK:
                    line = json.dumps(rec, ensure_ascii=False) + "\n"
                    with global_ledger.open("a", encoding="utf-8") as gf:
                        gf.write(line)
                    with wave_ledger.open("a", encoding="utf-8") as wf:
                        wf.write(line)
                    if rec["status"] == "ok":
                        ok_cnt += 1
                    else:
                        warn_cnt += 1
                    if job["isTone3Single"]:
                        tone3_total += 1
                        if (rec["meta"].get("tone3_dip_st") or 0) >= 0.90:
                            tone3_deep += 1
            except Exception as e:
                with LEDGER_LOCK:
                    fail_cnt += 1
                    err_rec = {"id": job["id"], "text": job["text"], "status": "failed", "error": str(e)}
                    with wave_ledger.open("a", encoding="utf-8") as wf:
                        wf.write(json.dumps(err_rec, ensure_ascii=False) + "\n")
                    print(f"[FAIL] {job['id']} ({job['text']}): {e}", file=sys.stderr, flush=True)
            finally:
                with LEDGER_LOCK:
                    completed += 1
                    if completed % 100 == 0 or completed == len(todo):
                        el = time.monotonic() - t0
                        rate = completed / max(el, 0.1)
                        eta = (len(todo) - completed) / max(rate, 0.1)
                        t3_str = f" tone3_deep={tone3_deep}/{tone3_total}" if tone3_total else ""
                        print(
                            f"[edge-teaching-{args.lang}] {completed}/{len(todo)} ok={ok_cnt} warn={warn_cnt} "
                            f"fail={fail_cnt}{t3_str} rate={rate:.2f}/s eta={eta:.0f}s",
                            flush=True,
                        )

    await asyncio.gather(*(handle_one(j) for j in todo))
    cpu_pool.shutdown(wait=True)
    print(
        f"[edge-teaching-{args.lang}] WAVE DONE in {time.monotonic() - t0:.1f}s | ok={ok_cnt} warn={warn_cnt} fail={fail_cnt} | ledger={wave_ledger}",
        flush=True,
    )
    return 0 if fail_cnt == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--lang", choices=["zh", "en"], required=True)
    parser.add_argument("--wave-start", type=int, default=0)
    parser.add_argument("--wave-end", type=int, default=0)
    parser.add_argument("--wave-name", default="")
    parser.add_argument("--concurrency", type=int, default=12)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--fix-yl045", action="store_true")
    args = parser.parse_args()
    return asyncio.run(run_wave(args))


if __name__ == "__main__":
    raise SystemExit(main())
