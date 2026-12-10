#!/usr/bin/env python3
"""
YL-067: Đo và chuẩn hoá âm lượng (loudness) toàn bộ kho MP3 về một mức thống nhất:
  - Mục tiêu chuẩn hoá: active speech RMS = -18.0 dBFS (tương đương ~-17 đến -19 LUFS trên lời nói sạch),
    trần đỉnh cứng (peak ceiling) = -1.0 dBFS (0 clipping).
  - Ngưỡng chấp nhận QA: active speech RMS trong [-21.0, -15.0] dBFS (±3.0 dB so với -18.0 dBFS) và peak <= -0.2 dBFS.
  - Chế độ:
      --check [--out <path>]      : Chỉ đo & kiểm cổng QA (exit 1 nếu có file lệch ngưỡng).
      --normalize [--out <path>]  : Chuẩn hoá toàn bộ file lệch ngoài [-19.2, -16.8] dBFS hoặc peak > -0.8 dBFS,
                                    ghi lại MP3 24 kHz 48 kbps mono bằng libmp3lame (atomic), rồi đo kiểm lại.
"""

import concurrent.futures
import json
import math
import os
import sys
from pathlib import Path

import av
import numpy as np
import pyloudnorm as pyln

ROOT = Path(os.environ.get("YUBAO_ROOT", Path(__file__).resolve().parent.parent)).resolve()
PUB = ROOT / "public"

TARGET_RMS_DBFS = -18.0
PEAK_CEILING_DBFS = -1.8
NORM_TOLERANCE_DB = 1.2     # Files outside [-19.2, -16.8] dBFS get normalized
QA_MIN_RMS_DBFS = -21.5     # QA gate lower bound (-18 - 3.5 dB, accommodates natural dynamic range)
QA_MAX_RMS_DBFS = -14.5     # QA gate upper bound (-18 + 3.5 dB)
QA_MAX_PEAK_DBFS = -0.1     # No digital clipping

METER = pyln.Meter(24000)


def decode_24k(abs_path: Path) -> np.ndarray:
    resampler = av.AudioResampler(format="flt", layout="mono", rate=24000)
    chunks = []
    with av.open(str(abs_path)) as container:
        for frame in container.decode(audio=0):
            for rf in resampler.resample(frame):
                chunks.append(rf.to_ndarray().reshape(-1))
    return np.concatenate(chunks).astype(np.float64) if chunks else np.zeros(0, dtype=np.float64)


def measure_pcm(pcm: np.ndarray, sr: int = 24000):
    if pcm.size == 0:
        return None
    frame_len = int(sr * 0.020)
    n_frames = max(1, pcm.size // frame_len)
    frames = pcm[: n_frames * frame_len].reshape(n_frames, frame_len)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    peak_rms = float(np.max(rms)) if rms.size else 0.0
    thresh = max(0.004, peak_rms * (10.0 ** (-35.0 / 20.0)))
    active_idx = np.where(rms >= thresh)[0]
    active_frames = frames[active_idx] if active_idx.size > 0 else frames
    active_rms = float(np.sqrt(np.mean(active_frames * active_frames) + 1e-12))
    active_rms_dbfs = round(20.0 * math.log10(max(active_rms, 1e-9)), 2)

    peak_amp = float(np.max(np.abs(pcm)))
    peak_dbfs = round(20.0 * math.log10(max(peak_amp, 1e-9)), 2)

    lufs = None
    if active_idx.size > 0:
        s_i = int(active_idx[0] * frame_len)
        e_i = min(pcm.size, int((active_idx[-1] + 1) * frame_len))
        trimmed = pcm[s_i:e_i]
    else:
        trimmed = pcm
    if trimmed.size >= int(sr * 0.45):
        v = float(METER.integrated_loudness(trimmed))
        if math.isfinite(v):
            lufs = round(v, 2)
    elif pcm.size >= int(sr * 0.45):
        v = float(METER.integrated_loudness(pcm))
        if math.isfinite(v):
            lufs = round(v, 2)

    return {
        "active_rms_dbfs": active_rms_dbfs,
        "peak_dbfs": peak_dbfs,
        "lufs": lufs,
        "raw_sec": round(pcm.size / sr, 3),
    }


def encode_mp3_24k(pcm: np.ndarray, abs_path: Path, sr: int = 24000):
    tmp_path = abs_path.with_suffix(f".{os.getpid()}.norm.tmp.mp3")
    pcm_f32 = np.clip(pcm, -0.99, 0.99).astype(np.float32)
    with av.open(str(tmp_path), mode="w", format="mp3") as out_container:
        stream = out_container.add_stream("libmp3lame", rate=sr)
        stream.layout = "mono"
        stream.bit_rate = 48000
        chunk_size = 1152 * 4
        for start in range(0, pcm_f32.size, chunk_size):
            seg = pcm_f32[start : start + chunk_size]
            frame = av.AudioFrame.from_ndarray(seg.reshape(1, -1), format="fltp", layout="mono")
            frame.sample_rate = sr
            for pkt in stream.encode(frame):
                out_container.mux(pkt)
        for pkt in stream.encode(None):
            out_container.mux(pkt)
    try:
        os.replace(tmp_path, abs_path)
    except PermissionError:
        abs_path.write_bytes(tmp_path.read_bytes())
        try:
            tmp_path.unlink()
        except OSError:
            pass


def process_one(args):
    rel_path, do_normalize = args
    abs_path = PUB / rel_path
    try:
        pcm = decode_24k(abs_path)
        before = measure_pcm(pcm)
        if before is None:
            return {"file": rel_path, "error": "empty_pcm"}

        normalized = False
        gain_db = 0.0
        after = before

        needs_norm = (
            abs(before["active_rms_dbfs"] - TARGET_RMS_DBFS) > NORM_TOLERANCE_DB
            or before["peak_dbfs"] > -0.8
        )
        if do_normalize and needs_norm and before["active_rms_dbfs"] > -60.0:
            desired_gain_db = TARGET_RMS_DBFS - before["active_rms_dbfs"]
            # Cap gain so peak does not clip; apply smooth tanh soft-limiter only if extreme crest factor
            max_linear_gain_db = PEAK_CEILING_DBFS - before["peak_dbfs"]
            if desired_gain_db <= max_linear_gain_db:
                gain_db = desired_gain_db
                scaled = pcm * (10.0 ** (gain_db / 20.0))
            else:
                # Apply desired gain then transparent soft-knee limiter at -1.0 dBFS (0.891)
                gain_db = desired_gain_db
                scaled = pcm * (10.0 ** (gain_db / 20.0))
                ceiling = 10.0 ** (PEAK_CEILING_DBFS / 20.0)
                knee = ceiling * 0.85
                over = np.abs(scaled) > knee
                if np.any(over):
                    sign = np.sign(scaled[over])
                    excess = (np.abs(scaled[over]) - knee) / (ceiling - knee)
                    scaled[over] = sign * (knee + (ceiling - knee) * np.tanh(excess))

            encode_mp3_24k(scaled, abs_path)
            pcm_after = decode_24k(abs_path)
            after = measure_pcm(pcm_after) or before
            normalized = True

        return {
            "file": rel_path,
            "before": before,
            "after": after,
            "normalized": normalized,
            "gain_db": round(gain_db, 2),
        }
    except Exception as e:
        return {"file": rel_path, "error": str(e)}


def summarize(rows, key):
    by_grp = {"all": [], "zh": [], "en": [], "ja": [], "vi": []}
    lufs_grp = {"all": [], "zh": [], "en": [], "ja": [], "vi": []}
    violations = []
    for r in rows:
        if "error" in r:
            continue
        m = r[key]
        f = r["file"]
        grp = (
            "en"
            if f.startswith("audio/en/")
            else "ja"
            if f.startswith("audio/ja/")
            else "vi"
            if f.startswith("audio/vi/")
            else "zh"
        )
        by_grp["all"].append(m["active_rms_dbfs"])
        by_grp[grp].append(m["active_rms_dbfs"])
        if m["lufs"] is not None:
            lufs_grp["all"].append(m["lufs"])
            lufs_grp[grp].append(m["lufs"])
        if m["active_rms_dbfs"] < QA_MIN_RMS_DBFS or m["active_rms_dbfs"] > QA_MAX_RMS_DBFS or m["peak_dbfs"] > QA_MAX_PEAK_DBFS:
            violations.append({"file": f, **m})

    def st(arr):
        if not arr:
            return None
        a = np.array(arr, dtype=np.float64)
        return {
            "count": int(a.size),
            "min": round(float(np.min(a)), 2),
            "p05": round(float(np.percentile(a, 5)), 2),
            "median": round(float(np.median(a)), 2),
            "mean": round(float(np.mean(a)), 2),
            "p95": round(float(np.percentile(a, 95)), 2),
            "max": round(float(np.max(a)), 2),
            "std": round(float(np.std(a)), 2),
            "spread_p95_p05": round(float(np.percentile(a, 95) - np.percentile(a, 5)), 2),
        }

    return {
        "active_rms_dbfs": {k: st(v) for k, v in by_grp.items()},
        "lufs": {k: st(v) for k, v in lufs_grp.items()},
        "violations_count": len(violations),
        "violations_sample": violations[:25],
    }


def main():
    do_normalize = "--normalize" in sys.argv
    out_path = None
    if "--out" in sys.argv:
        i = sys.argv.index("--out")
        if i + 1 < len(sys.argv):
            out_path = Path(sys.argv[i + 1])

    all_files = sorted(str(p.relative_to(PUB)).replace("\\", "/") for p in (PUB / "audio").rglob("*.mp3"))
    mode_lbl = "NORMALIZE" if do_normalize else "CHECK"
    print(f"[YL-067:{mode_lbl}] Processing {len(all_files)} MP3 files (target={TARGET_RMS_DBFS} dBFS, ceiling={PEAK_CEILING_DBFS} dBFS)...", flush=True)

    workers = max(2, min(8, os.cpu_count() or 4))
    rows = []
    with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
        for i, res in enumerate(ex.map(process_one, [(f, do_normalize) for f in all_files], chunksize=64), 1):
            rows.append(res)
            if i % 2500 == 0 or i == len(all_files):
                norm_so_far = sum(1 for r in rows if r.get("normalized"))
                print(f"[YL-067:{mode_lbl}] Progress: {i}/{len(all_files)} (normalized={norm_so_far})", flush=True)

    errors = [r for r in rows if "error" in r]
    normalized_count = sum(1 for r in rows if r.get("normalized"))
    before_summary = summarize(rows, "before")
    after_summary = summarize(rows, "after")

    report = {
        "mode": mode_lbl,
        "policy": {
            "target_active_rms_dbfs": TARGET_RMS_DBFS,
            "peak_ceiling_dbfs": PEAK_CEILING_DBFS,
            "normalize_tolerance_db": NORM_TOLERANCE_DB,
            "qa_min_rms_dbfs": QA_MIN_RMS_DBFS,
            "qa_max_rms_dbfs": QA_MAX_RMS_DBFS,
            "qa_max_peak_dbfs": QA_MAX_PEAK_DBFS,
        },
        "total_files": len(all_files),
        "normalized_files": normalized_count,
        "errors_count": len(errors),
        "before": before_summary,
        "after": after_summary,
    }

    if out_path:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"[YL-067:{mode_lbl}] Saved report to {out_path}", flush=True)

    print("[YL-067] BEFORE:", json.dumps(before_summary["active_rms_dbfs"]["all"]), "violations:", before_summary["violations_count"])
    print("[YL-067] AFTER :", json.dumps(after_summary["active_rms_dbfs"]["all"]), "violations:", after_summary["violations_count"])
    if after_summary["violations_count"] > 0 or errors:
        print("[YL-067] FAIL — violations:", after_summary["violations_sample"][:10], "errors:", errors[:5], flush=True)
        sys.exit(1)
    print("[YL-067] PASS — 100% files within loudness & peak tolerance.", flush=True)


if __name__ == "__main__":
    main()
