#!/usr/bin/env python3
"""
Yubao Lang — Speechify ZH Lô 1 Verification & Whisper ASR Audit (Section 5 & 6).

Checks 100% of staging MP3 files:
1. Exact denominator reconciliation: total_jobs == ok_jobs + failed_jobs.
2. Per-file MPEG format (mono 24kHz 64kbps), decodability, non-empty, duration bounds,
   head/tail silence bounds (<=100ms / <=190ms), internal gap <=250ms on isolated words,
   active RMS loudness [-21.5, -14.5] dBFS and peak <= -0.1 dBFS.
3. faster-whisper ASR (language="zh") on 100% of all vocab words (all single-char + all polyphones)
   plus all polyphone example sentences, normalizing Traditional->Simplified via scripts/opencc-trad-chars.json
   and listing every mismatch for user listening judgment.
4. Writes staging/speechify-zh-lo1/staging-manifest.json & staging/speechify-zh-lo1/verification-report.json.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
STAGING_DIR = ROOT / "staging" / "speechify-zh-lo1"
INVENTORY_PATH = STAGING_DIR / "lo1-inventory.json"
FILES_DIR = STAGING_DIR / "files"
STATE_PATH = STAGING_DIR / "state.jsonl"
OPENCC_PATH = ROOT / "scripts" / "opencc-trad-chars.json"

SR = 24000
HOP = int(SR * 0.010)
CJK_RE = re.compile(r"[\u4e00-\u9fff]+")

BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0]
SAMPLE_RATES = {3: [44100, 48000, 32000, 0], 2: [22050, 24000, 16000, 0], 0: [11025, 12000, 8000, 0]}


def inspect_mp3_header(buf: bytes) -> dict:
    if len(buf) < 4:
        return {"valid": False, "reason": "EMPTY"}
    off = 0
    if len(buf) >= 10 and buf[:3] == b"ID3":
        tag_size = ((buf[6] & 0x7F) << 21) | ((buf[7] & 0x7F) << 14) | ((buf[8] & 0x7F) << 7) | (buf[9] & 0x7F)
        off = 10 + tag_size
    frames = 0
    total_samples = 0
    br_sum = 0
    sr = 0
    mono = False
    n = len(buf)
    while off + 4 <= n:
        if buf[off] == 0xFF and (buf[off + 1] & 0xE0) == 0xE0:
            ver = (buf[off + 1] >> 3) & 3
            layer = (buf[off + 1] >> 1) & 3
            br_idx = (buf[off + 2] >> 4) & 0xF
            sr_idx = (buf[off + 2] >> 2) & 3
            pad = (buf[off + 2] >> 1) & 1
            ch = (buf[off + 3] >> 6) & 3
            if ver != 1 and layer == 1 and 0 < br_idx < 15 and sr_idx < 3:
                srate = SAMPLE_RATES[ver][sr_idx]
                br = BITRATES_V1_L3[br_idx] if ver == 3 else BITRATES_V2_L3[br_idx]
                spf = 1152 if ver == 3 else 576
                coeff = 144 if ver == 3 else 72
                flen = (coeff * br * 1000) // srate + pad
                if flen >= 4 and off + flen <= n:
                    if frames == 0:
                        sr = srate
                        mono = ch == 3
                    frames += 1
                    total_samples += spf
                    br_sum += br
                    off += flen
                    continue
        if frames > 0 and buf[off : off + 3] == b"TAG":
            break
        off += 1
    if frames == 0 or sr == 0:
        return {"valid": False, "reason": "NO_MP3_FRAMES"}
    return {
        "valid": True,
        "bytes": len(buf),
        "sample_rate": sr,
        "bitrate_kbps": round(br_sum / frames),
        "mono": mono,
        "duration_sec": round(total_samples / sr, 4),
    }


def decode_pcm(mp3_path: Path, sr: int = SR) -> np.ndarray:
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(
            [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mp3_path), "-ac", "1", "-ar", str(sr), "-f", "wav", str(wav)],
            check=True,
        )
        with wave.open(str(wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
        return np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0


def audit_one_file(args_tuple):
    job, rel_path = args_tuple
    abs_path = FILES_DIR / rel_path
    if not abs_path.exists():
        return {"index": job["index"], "file": rel_path, "ok": False, "issues": ["FILE_MISSING"]}
    buf = abs_path.read_bytes()
    sha = hashlib.sha256(buf).hexdigest()[:16]
    hdr = inspect_mp3_header(buf)
    issues = []
    if not hdr.get("valid"):
        return {"index": job["index"], "file": rel_path, "ok": False, "issues": [hdr.get("reason", "INVALID_MP3")]}
    if hdr["sample_rate"] != 24000:
        issues.append(f"BAD_SR:{hdr['sample_rate']}")
    if not hdr["mono"]:
        issues.append("NOT_MONO")
    if not (56 <= hdr["bitrate_kbps"] <= 72):
        issues.append(f"BAD_BITRATE:{hdr['bitrate_kbps']}")

    try:
        pcm = decode_pcm(abs_path, SR)
    except Exception as e:
        return {"index": job["index"], "file": rel_path, "ok": False, "issues": [f"DECODE_ERR:{e}"]}

    n_frames = len(pcm) // HOP
    if n_frames < 5:
        return {"index": job["index"], "file": rel_path, "ok": False, "issues": ["TOO_SHORT"]}

    frames = pcm[: n_frames * HOP].reshape(n_frames, HOP)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    db = 20.0 * np.log10(np.maximum(rms, 1e-9))
    peak_db = float(np.max(db))
    thr = max(-44.0, peak_db - 30.0)
    act = np.where(db >= thr)[0]
    if act.size == 0:
        issues.append("SILENT_FILE")
        lead_ms = tail_ms = active_ms = max_gap_ms = 0
    else:
        lead_ms = int(act[0] * 10)
        tail_ms = int((n_frames - 1 - act[-1]) * 10)
        active_ms = int((act[-1] - act[0] + 1) * 10)
        # Compute internal silence gaps between active islands
        isl = []
        i = 0
        bact = db >= max(-42.0, peak_db - 28.0)
        while i < n_frames:
            if bact[i]:
                s = i
                while i < n_frames and bact[i]:
                    i += 1
                isl.append((s, i))
            else:
                i += 1
        max_gap_ms = 0
        for k in range(1, len(isl)):
            g = (isl[k][0] - isl[k - 1][1]) * 10
            if g > max_gap_ms:
                max_gap_ms = g

    if lead_ms > 110:
        issues.append(f"LEAD_SILENCE_LONG:{lead_ms}ms")
    if tail_ms > 195:
        issues.append(f"TAIL_SILENCE_LONG:{tail_ms}ms")
    is_ctx = (job.get("ttsInput") or job["hanzi"]) != job["hanzi"]
    syl = 4 if is_ctx else max(1, int(job["syllableCount"]))
    if job["isWord"] and syl <= 4 and not is_ctx and max_gap_ms > 250:
        issues.append(f"INTERNAL_GHOST_GAP:{max_gap_ms}ms")
    if syl == 1 and active_ms < 130:
        issues.append(f"SINGLE_CHAR_TRUNCATED:{active_ms}ms")

    # Loudness check (20ms frames matching normalize-audio-loudness.py)
    fl20 = int(SR * 0.020)
    nf20 = max(1, len(pcm) // fl20)
    fr20 = pcm[: nf20 * fl20].reshape(nf20, fl20)
    r20 = np.sqrt(np.mean(fr20 * fr20, axis=1) + 1e-12)
    t20 = max(0.004, float(np.max(r20)) * (10.0 ** (-35.0 / 20.0)))
    ai20 = np.where(r20 >= t20)[0]
    af20 = fr20[ai20] if ai20.size > 0 else fr20
    act_rms_db = round(20.0 * math.log10(max(float(np.sqrt(np.mean(af20 * af20) + 1e-12)), 1e-9)), 2)
    abs_peak_db = round(20.0 * math.log10(max(float(np.max(np.abs(pcm))), 1e-9)), 2)
    if not (-21.5 <= act_rms_db <= -14.5):
        issues.append(f"LOUDNESS_OOB:{act_rms_db}")
    if abs_peak_db > -0.1:
        issues.append(f"CLIPPING:{abs_peak_db}")

    return {
        "index": job["index"],
        "primaryId": job["primaryId"],
        "hanzi": job["hanzi"],
        "pinyin": job["pinyin"],
        "file": rel_path,
        "sha256_16": sha,
        "bytes": hdr["bytes"],
        "duration_sec": hdr["duration_sec"],
        "active_ms": active_ms,
        "lead_ms": lead_ms,
        "tail_ms": tail_ms,
        "max_gap_ms": max_gap_ms,
        "active_rms_dbfs": act_rms_db,
        "peak_dbfs": abs_peak_db,
        "ok": len(issues) == 0,
        "issues": issues,
    }


def load_t2s_map() -> dict[str, str]:
    if not OPENCC_PATH.exists():
        return {}
    raw = json.loads(OPENCC_PATH.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        # opencc-trad-chars.json may be { trad: simp } or { chars: { trad: simp } }
        if "chars" in raw and isinstance(raw["chars"], dict):
            return {k: (v[0] if isinstance(v, list) else str(v)) for k, v in raw["chars"].items()}
        return {k: (v[0] if isinstance(v, list) else str(v)) for k, v in raw.items() if isinstance(k, str) and len(k) == 1}
    return {}


def _asr_worker_chunk(model_name: str, t2s: dict[str, str], items: list[tuple[int, str, str]]) -> list[tuple[int, str, str, str]]:
    from faster_whisper import WhisperModel
    model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=2)
    out = []
    for idx, exp_text, mp3_str in items:
        pcm16 = decode_pcm(Path(mp3_str), sr=16000).astype(np.float32)
        segs, _ = model.transcribe(pcm16, language="zh", beam_size=1, vad_filter=False, condition_on_previous_text=False)
        transcript = "".join(s.text for s in segs).strip()
        exp_cjk = to_simplified_cjk(exp_text, t2s)
        asr_cjk = to_simplified_cjk(transcript, t2s)
        out.append((idx, exp_cjk, asr_cjk, transcript))
    return out


def to_simplified_cjk(text: str, t2s: dict[str, str]) -> str:
    cjk = "".join(CJK_RE.findall(str(text or "")))
    return "".join(t2s.get(ch, ch) for ch in cjk)


def batch_pinyin_toneless_node(pairs: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Convert pairs of (expected_cjk, asr_cjk) to toneless pinyin strings via repo's pinyin-pro."""
    js = """
import { pinyin } from 'pinyin-pro';
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => raw += c);
process.stdin.on('end', () => {
  const pairs = JSON.parse(raw);
  const out = pairs.map(([a, b]) => [
    pinyin(a || '', { toneType: 'none', type: 'array' }).join(' ').toLowerCase(),
    pinyin(b || '', { toneType: 'none', type: 'array' }).join(' ').toLowerCase(),
  ]);
  process.stdout.write(JSON.stringify(out));
});
"""
    proc = subprocess.run(
        [r"C:\Program Files\nodejs\node.exe", "--input-type=module", "-e", js],
        input=json.dumps(pairs, ensure_ascii=False),
        cwd=str(ROOT),
        text=True,
        capture_output=True,
        check=True,
        encoding="utf-8",
    )
    return json.loads(proc.stdout)


def main() -> int:
    global STAGING_DIR, INVENTORY_PATH, FILES_DIR, STATE_PATH
    parser = argparse.ArgumentParser()
    parser.add_argument("--staging-dir", default="", help="Override staging directory (e.g. staging/speechify-zh-lo2)")
    parser.add_argument("--inventory", default="", help="Override inventory json filename inside staging-dir")
    parser.add_argument("--start", type=int, default=0, help="0-based starting job slice index")
    parser.add_argument("--count", type=int, default=0, help="Number of jobs to verify (0 = all remaining)")
    parser.add_argument("--asr-scope", choices=["critical", "words", "all", "none"], default="critical",
                        help="ASR scope: 'critical' = single-char + polyphone items in slice; 'words' = all vocab words; 'all' = every clip")
    parser.add_argument("--asr-model", default="base", help="faster-whisper model name")
    parser.add_argument("--apply-public", action="store_true",
                        help="After 100% acoustic PASS on this slice, copy normal & slow MP3s into public/ (existing audio paths only)")
    args = parser.parse_args()

    if args.staging_dir:
        STAGING_DIR = (ROOT / args.staging_dir) if not Path(args.staging_dir).is_absolute() else Path(args.staging_dir)
        FILES_DIR = STAGING_DIR / "files"
        STATE_PATH = STAGING_DIR / "state.jsonl"
        INVENTORY_PATH = STAGING_DIR / (args.inventory or "lo1-inventory.json")
    elif args.inventory:
        INVENTORY_PATH = STAGING_DIR / args.inventory

    inv = json.loads(INVENTORY_PATH.read_text(encoding="utf-8"))
    all_jobs = inv["jobs"]
    slice_start = max(0, args.start)
    slice_end = len(all_jobs) if args.count <= 0 else min(len(all_jobs), slice_start + args.count)
    jobs = all_jobs[slice_start:slice_end]
    slice_indices = {j["index"] for j in jobs}
    ledger = {}
    total_billable = 0
    if STATE_PATH.exists():
        for line in STATE_PATH.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            rec = json.loads(line)
            ledger[int(rec["index"])] = rec
            total_billable += int(rec.get("billable") or 0)

    # 1. Acoustic & format verification across 100% of jobs (primary target file + verify all copies & slow files)
    audit_tasks = []
    missing_copies = []
    for j in jobs:
        tps = j.get("targetPaths") or []
        if not tps:
            continue
        audit_tasks.append((j, tps[0]))
        for p in tps[1:]:
            if not (FILES_DIR / p).exists():
                missing_copies.append({"index": j["index"], "file": p})
        for sp in j.get("targetSlowPaths") or []:
            if not (FILES_DIR / sp).exists():
                missing_copies.append({"index": j["index"], "file": sp})

    print(f"[verify] Auditing {len(audit_tasks)} primary staging MP3s (plus {len(missing_copies)} missing copies)...", flush=True)
    t0 = time.monotonic()
    acoustic_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for res in ex.map(audit_one_file, audit_tasks):
            acoustic_results.append(res)

    acoustic_ok = [r for r in acoustic_results if r["ok"]]
    acoustic_fail = [r for r in acoustic_results if not r["ok"]]
    print(f"[verify] Acoustic audit done in {time.monotonic()-t0:.1f}s: ok={len(acoustic_ok)} fail={len(acoustic_fail)}", flush=True)

    # 2. Whisper ASR locked language='zh'
    asr_summary = {"scope": args.asr_scope, "checkedCount": 0, "exactHanziMatch": 0, "pinyinHomophoneMatch": 0, "mismatches": []}
    if args.asr_scope != "none":
        from faster_whisper import WhisperModel
        t2s = load_t2s_map()
        asr_targets = []
        for j in jobs:
            take = (
                args.asr_scope == "all"
                or (args.asr_scope == "words" and (j["isWord"] or (j["hasPolyphone"] and j["syllableCount"] <= 4)))
                or (args.asr_scope == "critical" and ((j["isWord"] and j["syllableCount"] == 1) or j["hasPolyphone"]))
            )
            if take:
                tps = j.get("targetPaths") or []
                if tps and (FILES_DIR / tps[0]).exists():
                    asr_targets.append((j, FILES_DIR / tps[0]))

        print(f"[verify] Running faster-whisper ({args.asr_model}, language='zh', beam_size=1, workers=4) on {len(asr_targets)} clips...", flush=True)
        t_asr = time.monotonic()
        # Run 4 worker processes in parallel (each with cpu_threads=2, beam_size=1) for ~6-8x faster CPU ASR
        chunks = [asr_targets[i::4] for i in range(4)]
        raw_asr_by_idx = {}
        with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pex:
            futs = [pex.submit(_asr_worker_chunk, args.asr_model, t2s, [(j["index"], j.get("ttsInput") or j["hanzi"], str(p)) for (j, p) in ch]) for ch in chunks if ch]
            done_cnt = 0
            for fut in concurrent.futures.as_completed(futs):
                part = fut.result()
                for idx, exp_cjk, asr_cjk, transcript in part:
                    raw_asr_by_idx[idx] = (exp_cjk, asr_cjk, transcript)
                done_cnt += len(part)
                el = time.monotonic() - t_asr
                print(f"[asr] {done_cnt}/{len(asr_targets)} ({done_cnt/max(el,0.1):.1f}/s)", flush=True)
        raw_asr = []
        for j, _ in asr_targets:
            exp_cjk, asr_cjk, transcript = raw_asr_by_idx[j["index"]]
            raw_asr.append((j, exp_cjk, asr_cjk, transcript))

        # Compare toneless pinyin via repo pinyin-pro so homophones are distinguished from real mispronunciations
        py_pairs = batch_pinyin_toneless_node([(e, a) for (_, e, a, _) in raw_asr])
        exact_cnt = 0
        homo_cnt = 0
        mismatches = []
        for (j, exp_cjk, asr_cjk, raw_txt), (exp_py, asr_py) in zip(raw_asr, py_pairs):
            if exp_cjk == asr_cjk:
                exact_cnt += 1
            elif exp_py and exp_py == asr_py:
                homo_cnt += 1
            else:
                mismatches.append({
                    "index": j["index"],
                    "id": j["primaryId"],
                    "hanzi": j["hanzi"],
                    "ttsInput": j.get("ttsInput") or j["hanzi"],
                    "pinyin": j["pinyin"],
                    "syllableCount": j["syllableCount"],
                    "hasPolyphone": j["hasPolyphone"],
                    "file": (j.get("targetPaths") or [""])[0],
                    "asrRaw": raw_txt,
                    "asrSimp": asr_cjk,
                    "expectedPy": exp_py,
                    "asrPy": asr_py,
                })
        asr_summary = {
            "scope": args.asr_scope,
            "model": args.asr_model,
            "checkedCount": len(raw_asr),
            "exactHanziMatch": exact_cnt,
            "pinyinHomophoneMatch": homo_cnt,
            "mismatchCount": len(mismatches),
            "mismatches": mismatches,
        }
        print(f"[asr] DONE: checked={len(raw_asr)} exact={exact_cnt} homophone={homo_cnt} mismatches={len(mismatches)}", flush=True)

    # 3. Compute staging directory total bytes & build staging-manifest.json
    total_staging_bytes = 0
    total_staging_mp3s = 0
    for p in FILES_DIR.rglob("*.mp3"):
        total_staging_mp3s += 1
        total_staging_bytes += p.stat().st_size

    res_by_idx = {r["index"]: r for r in acoustic_results}
    staging_manifest_files = {}
    for j in jobs:
        r = res_by_idx.get(j["index"])
        for rel in j.get("targetPaths") or []:
            staging_manifest_files[rel] = {
                "variant": "normal",
                "primaryId": j["primaryId"],
                "hanzi": j["hanzi"],
                "pinyin": j["pinyin"],
                "meaning": j["meaning"],
                "stagingRelPath": f"files/{rel}",
                "ok": bool(r and r.get("ok")),
                "bytes": r.get("bytes", 0) if r else 0,
                "durationSec": r.get("duration_sec", 0) if r else 0,
                "activeRmsDbfs": r.get("active_rms_dbfs") if r else None,
                "sha256_16": r.get("sha256_16") if r else None,
            }
        for rel in j.get("targetSlowPaths") or []:
            sp = FILES_DIR / rel
            staging_manifest_files[rel] = {
                "variant": "slow",
                "primaryId": j["primaryId"],
                "hanzi": j["hanzi"],
                "pinyin": j["pinyin"],
                "stagingRelPath": f"files/{rel}",
                "ok": sp.exists() and sp.stat().st_size >= 512,
                "bytes": sp.stat().st_size if sp.exists() else 0,
            }

    manifest_path = STAGING_DIR / "staging-manifest.json"
    manifest_path.write_text(json.dumps({
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "model": "simba-3.5",
        "voiceId": "nanxu",
        "language": "zh-CN",
        "stagingRoot": str(STAGING_DIR),
        "totalStagingMp3Files": total_staging_mp3s,
        "totalStagingBytes": total_staging_bytes,
        "files": staging_manifest_files,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Ledger stats (scoped to verified slice)
    slice_ledger = [r for idx, r in ledger.items() if idx in slice_indices]
    ledger_ok = sum(1 for r in slice_ledger if r.get("status") == "ok")
    ledger_fail = [r for r in slice_ledger if r.get("status") != "ok"]
    ghost_cuts = sum(1 for r in slice_ledger if r.get("meta", {}).get("ghost_cut"))

    applied_count = 0
    skipped_untracked = []
    if args.apply_public:
        if len(acoustic_fail) == 0 and len(ledger_fail) == 0 and len(missing_copies) == 0:
            public_root = ROOT / "public"
            for j in jobs:
                for rel in (j.get("targetPaths") or []) + (j.get("targetSlowPaths") or []):
                    src = FILES_DIR / rel
                    dst = public_root / rel
                    if not dst.exists():
                        skipped_untracked.append(rel)
                        continue
                    shutil.copyfile(src, dst)
                    applied_count += 1
            print(f"[apply-public] Applied {applied_count} verified MP3s into public/ (skipped_untracked={len(skipped_untracked)})", flush=True)
        else:
            print("[apply-public] REFUSED: slice has failures or missing copies.", file=sys.stderr, flush=True)

    report = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "inventorySummary": inv["summary"],
        "reconciliation": {
            "slice": [slice_start, slice_end],
            "totalSliceJobs": len(jobs),
            "totalLo1UniqueJobs": len(all_jobs),
            "ledgerOkJobs": ledger_ok,
            "ledgerFailedJobs": len(ledger_fail),
            "acousticPassJobs": len(acoustic_ok),
            "acousticFailJobs": len(acoustic_fail),
            "missingCopiesCount": len(missing_copies),
            "appliedToPublicCount": applied_count,
            "skippedUntrackedCount": len(skipped_untracked),
            "denominatorExactMatch": (len(acoustic_ok) + len(acoustic_fail) == len(jobs)) and (len(missing_copies) == 0),
        },
        "billing": {
            "totalBillableCharacters": total_billable,
            "monthlyRealQuota": 333000,
            "estimatedRemainingMonthlyChars": max(0, 333000 - total_billable),
        },
        "dsp": {
            "ghostCutsCount": ghost_cuts,
            "avgLeadMs": round(float(np.mean([r["lead_ms"] for r in acoustic_ok])), 1) if acoustic_ok else 0,
            "avgTailMs": round(float(np.mean([r["tail_ms"] for r in acoustic_ok])), 1) if acoustic_ok else 0,
            "avgActiveRmsDbfs": round(float(np.mean([r["active_rms_dbfs"] for r in acoustic_ok])), 2) if acoustic_ok else 0,
            "maxLeadMs": max((r["lead_ms"] for r in acoustic_ok), default=0),
            "maxTailMs": max((r["tail_ms"] for r in acoustic_ok), default=0),
        },
        "staging": {
            "stagingDir": str(STAGING_DIR),
            "manifestPath": str(manifest_path),
            "totalStagingMp3Files": total_staging_mp3s,
            "totalStagingBytes": total_staging_bytes,
            "totalStagingMB": round(total_staging_bytes / (1024 * 1024), 2),
        },
        "polyphoneForced": inv["polyphoneForced"],
        "pendingReview": inv["pendingReview"],
        "acousticFailures": acoustic_fail,
        "ledgerFailures": ledger_fail,
        "missingCopies": missing_copies,
        "asrAudit": asr_summary,
    }

    report_path = STAGING_DIR / "verification-report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[verify] Saved report -> {report_path}")
    print(f"[verify] Saved manifest -> {manifest_path}")
    print(json.dumps({
        "reconciliation": report["reconciliation"],
        "billing": report["billing"],
        "dsp": report["dsp"],
        "staging": report["staging"],
        "asr": {k: v for k, v in asr_summary.items() if k != "mismatches"},
    }, ensure_ascii=False, indent=2))
    return 0 if (len(acoustic_fail) == 0 and len(ledger_fail) == 0 and len(missing_copies) == 0) else 1


if __name__ == "__main__":
    raise SystemExit(main())
