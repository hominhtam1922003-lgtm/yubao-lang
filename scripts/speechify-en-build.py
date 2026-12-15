#!/usr/bin/env python3
"""
Yubao Lang — Speechify EN Full Corpus Synthesizer (6-Key Parallel, Resumable, Wave-Aware).

- Model: simba-3.5 | Voice: bwyneth (Erica, en-US, bright mid-pitch young-adult e-learning female)
- Safe DSP: crisp leading/trailing silence trim (38ms/115ms pad, zero aggressive mid-word cutting),
  -18.0 dBFS active RMS normalization, -1.5 dBFS soft peak limiter, 24kHz 64kbps mono MP3.
- Supports --wave-start / --wave-end so we synthesize, verify, commit, and upload to R2 in atomic waves!
- Security (YL-134): reads keys strictly from SPEECHIFY_API_KEYS env var; never logs keys.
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
from xml.sax.saxutils import escape as xml_escape

import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
EN_MANIFEST_PATH = PUBLIC_DIR / "audio" / "en" / "manifest.json"
STAGING_DIR = ROOT / "staging" / "speechify-en"
LEDGER_PATH = STAGING_DIR / "state.jsonl"

API_URL = "https://api.speechify.ai/v1/audio/speech"
MODEL = "simba-3.5"
VOICE_ID = "bwyneth"
LANGUAGE = "en-US"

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
                print(f"[WARN] EN Key slot #{slot_idx+1} disabled ({reason}); remaining={rem}", file=sys.stderr, flush=True)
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
    idx = np.where(rms >= max(0.004, pk_rms * (10.0 ** (-35.0 / 20.0))))[0]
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


def safe_postprocess_en(pcm: np.ndarray, word_count: int) -> tuple[np.ndarray, dict]:
    raw_dur = len(pcm) / SR
    db = compute_frame_db(pcm)
    if db.size < 5:
        return pcm, {"ok": False, "reason": "EMPTY_AUDIO", "raw_dur": raw_dur}
    peak_db = float(np.max(db))
    if peak_db < -40.0:
        return pcm, {"ok": False, "reason": "TOO_QUIET", "raw_dur": raw_dur}
    speech_thr = max(-42.0, peak_db - 28.0)
    edge_thr = max(-46.0, peak_db - 36.0)
    act = np.where(db >= speech_thr)[0]
    if act.size == 0:
        return pcm, {"ok": False, "reason": "NO_SPEECH", "raw_dur": raw_dur}

    keep_start = int(act[0])
    keep_end = int(act[-1]) + 1
    for _ in range(6):
        if keep_start > 0 and db[keep_start - 1] >= edge_thr:
            keep_start -= 1
        else:
            break
    for _ in range(8):
        if keep_end < len(db) and db[keep_end] >= edge_thr:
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
    final_pcm = np.concatenate([
        np.zeros(int(SR * HEAD_PAD_MS / 1000), dtype=np.float64),
        sp_norm,
        np.zeros(int(SR * TAIL_PAD_MS / 1000), dtype=np.float64),
    ])
    issues = []
    if word_count <= 1 and active_dur < 0.16:
        issues.append(f"TOO_SHORT_EN_WORD:{active_dur:.3f}s")
    return final_pcm, {
        "ok": len(issues) == 0,
        "issues": issues,
        "raw_dur": round(raw_dur, 3),
        "active_dur": round(active_dur, 3),
        "final_dur": round(len(final_pcm) / SR, 3),
        **loud,
    }


def call_speechify(key_pool: KeyPool, text: str, rate_pct: str, min_interval: float) -> tuple[bytes, int]:
    ssml = f'<speak><prosody rate="{rate_pct}">{xml_escape(text)}</prosody></speak>'
    last_err = None
    for attempt in range(3):
        if FATAL_STOP.is_set():
            raise FatalApiError("FATAL_STOP")
        slot_idx, api_key = key_pool.acquire(min_interval)
        payload = json.dumps({
            "input": ssml,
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
                    key_pool.disable(slot_idx, "HTTP_429_QUOTA")
                    continue
                time.sleep(2.0 * (attempt + 1))
                last_err = f"HTTP_429:{body}"
                continue
            last_err = f"HTTP_{e.code}:{body}"
            time.sleep(1.0 * (attempt + 1))
        except Exception as e:
            last_err = f"{type(e).__name__}:{e}"
            time.sleep(1.0 * (attempt + 1))
    raise RuntimeError(f"SPEECHIFY_EN_FAILED:{last_err}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--wave-start", type=int, default=0)
    parser.add_argument("--wave-end", type=int, default=999999)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--min-interval", type=float, default=1.12)
    args = parser.parse_args()

    keys = load_api_keys_from_env()
    if not keys:
        print("[ERROR] Missing SPEECHIFY_API_KEYS in env.", file=sys.stderr)
        return 2
    key_pool = KeyPool(keys)
    eff_workers = min(args.workers, max(1, len(keys)))

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    done_rels: set[str] = set()
    if LEDGER_PATH.exists():
        for line in LEDGER_PATH.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                r = json.loads(line)
                if r.get("status") == "ok":
                    done_rels.add(r["rel"])
            except Exception:
                pass

    manifest = json.loads(EN_MANIFEST_PATH.read_text(encoding="utf-8"))
    # Deterministic ordering: sort by rel path
    all_items = sorted(
        [(str(rel).lstrip("/"), str(text).strip()) for text, rel in manifest.items() if isinstance(rel, str) and str(text).strip()],
        key=lambda x: x[0],
    )
    wave_items = all_items[args.wave_start : min(args.wave_end, len(all_items))]
    todo = [(rel, text) for rel, text in wave_items if rel not in done_rels]
    print(
        f"[en] keys={len(keys)} workers={eff_workers} total={len(all_items)} "
        f"wave=[{args.wave_start}:{min(args.wave_end, len(all_items))}] done={len(wave_items)-len(todo)} todo={len(todo)}",
        flush=True,
    )
    if not todo:
        return 0

    t0 = time.monotonic()
    ok_cnt = 0
    fail_cnt = 0
    billed_total = 0

    def process_one(item: tuple[str, str]) -> dict:
        rel, text = item
        if FATAL_STOP.is_set():
            return {"rel": rel, "status": "aborted"}
        wc = len(text.split())
        rate_pct = "-12%" if wc <= 2 else "-8%"
        best_pcm = None
        best_meta = None
        billed = 0
        for _ in range(2):
            mp3_bytes, b_cnt = call_speechify(key_pool, text, rate_pct, args.min_interval)
            billed += b_cnt
            pcm = decode_mp3_to_pcm24k(mp3_bytes)
            final_pcm, meta = safe_postprocess_en(pcm, wc)
            best_pcm, best_meta = final_pcm, meta
            if meta["ok"]:
                break
        out_abs = PUBLIC_DIR / rel
        encode_pcm24k_to_mp3(best_pcm, out_abs)
        rec = {
            "rel": rel,
            "text": text,
            "voice": VOICE_ID,
            "model": MODEL,
            "ratePct": rate_pct,
            "status": "ok",
            "billed": billed,
            "bytes": out_abs.stat().st_size,
            "meta": best_meta,
        }
        with LEDGER_LOCK:
            with LEDGER_PATH.open("a", encoding="utf-8") as f:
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
                    f"[en] {i}/{len(todo)} ok={ok_cnt} fail={fail_cnt} billed={billed_total} "
                    f"rate={rate:.2f}/s eta={eta:.0f}s",
                    flush=True,
                )

    return 0 if fail_cnt == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
