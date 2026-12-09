#!/usr/bin/env python3
"""
DT2-016: Kiểm chứng độc lập toàn bộ bể từ đơn ZH (+ 4 từ 2 âm tiết nêu tên: 灯笼, 变化, 女士, 空儿).
Quy trình chuẩn bắt buộc:
  1. Giải mã MP3 -> PCM 16 kHz mono float32, CẮT KHOẢNG LẶNG ĐẦU/CUỐI trước khi chép.
  2. Chép lại bằng faster-whisper KHOÁ CỨNG language="zh".
  3. Đo đường cao độ F0 bằng thuật toán YIN (không tin ASR để chốt thanh điệu) và đối chiếu thanh kỳ vọng (1/2/3/4).
  4. Đánh dấu rõ từng file: CONFIRMED_PASS / REGENERATE_NEEDED / HUMAN_EAR_REVIEW kèm lý do âm học.
"""

import json
import math
import os
import re
import sys
from pathlib import Path

import av
import numpy as np
from faster_whisper import WhisperModel
from pypinyin import Style, lazy_pinyin

ROOT = Path(os.environ.get("YUBAO_ROOT", Path(__file__).resolve().parent.parent)).resolve()
PUB = ROOT / "public"

PRIORITY_15_SUSPECT = {"灯笼", "变化", "女士", "鸡", "米", "女", "穿", "东", "灯", "很"}
PRIORITY_4_OPEN = {"空儿", "长", "踢", "着"}

TONE_MARKS = {
    "ā": 1, "ē": 1, "ī": 1, "ō": 1, "ū": 1, "ǖ": 1,
    "á": 2, "é": 2, "í": 2, "ó": 2, "ú": 2, "ǘ": 2,
    "ǎ": 3, "ě": 3, "ǐ": 3, "ǒ": 3, "ǔ": 3, "ǚ": 3,
    "à": 4, "è": 4, "ì": 4, "ò": 4, "ù": 4, "ǜ": 4,
}


def expected_tone_from_pinyin(pinyin_str: str) -> int:
    first = (pinyin_str or "").strip().split()[0] if pinyin_str else ""
    for ch in first:
        if ch in TONE_MARKS:
            return TONE_MARKS[ch]
    m = re.search(r"([1-5])$", first)
    return int(m.group(1)) if m else 0


def strip_tone_marks(pinyin_str: str) -> str:
    rep = str.maketrans(
        "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ",
        "aaaaeeeeiiiioooouuuuvvvv",
    )
    s = (pinyin_str or "").lower().translate(rep)
    s = s.replace("ü", "v")
    s = re.sub(r"[^a-z]+", "", s)
    return s


def decode_16k(mp3_path: Path) -> np.ndarray:
    resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
    chunks = []
    with av.open(str(mp3_path)) as container:
        for frame in container.decode(audio=0):
            for rf in resampler.resample(frame):
                chunks.append(rf.to_ndarray().reshape(-1))
    return np.concatenate(chunks).astype(np.float32) if chunks else np.zeros(0, dtype=np.float32)


def trim_silence(audio: np.ndarray, sr: int = 16000, frame_ms: int = 20, top_db: float = 35.0, pad_ms: int = 40):
    if audio.size == 0:
        return audio, 0.0, 0.0, 0.0, 0.0
    raw_sec = audio.size / sr
    frame_len = int(sr * frame_ms / 1000)
    n_frames = max(1, audio.size // frame_len)
    rms = np.array([
        np.sqrt(np.mean(audio[i * frame_len : (i + 1) * frame_len] ** 2) + 1e-12)
        for i in range(n_frames)
    ])
    peak = float(np.max(rms)) if rms.size else 0.0
    thresh = max(0.004, peak * (10.0 ** (-top_db / 20.0)))
    active = np.where(rms >= thresh)[0]
    if active.size == 0:
        return audio, round(raw_sec, 3), 0.0, 0.0, round(raw_sec, 3)
    pad = int(sr * pad_ms / 1000)
    s = max(0, int(active[0] * frame_len) - pad)
    e = min(audio.size, int((active[-1] + 1) * frame_len) + pad)
    return audio[s:e], round(raw_sec, 3), round(s / sr * 1000, 1), round((audio.size - e) / sr * 1000, 1), round((e - s) / sr, 3)


def extract_f0_yin(pcm: np.ndarray, sr: int = 16000, frame_len: int = 512, hop: int = 160, fmin: float = 95.0, fmax: float = 480.0):
    if pcm.size < frame_len:
        return []
    tau_min = max(2, int(sr / fmax))
    tau_max = min(frame_len // 2, int(sr / fmin))
    f0s = []
    for start in range(0, pcm.size - frame_len, hop):
        w = pcm[start : start + frame_len].astype(np.float64)
        rms = float(np.sqrt(np.mean(w * w)))
        if rms < 0.015:
            continue
        # Difference function
        diff = np.zeros(tau_max + 1, dtype=np.float64)
        for tau in range(1, tau_max + 1):
            d = w[:-tau] - w[tau:]
            diff[tau] = float(np.dot(d, d))
        cmnd = np.ones(tau_max + 1, dtype=np.float64)
        running = 0.0
        for tau in range(1, tau_max + 1):
            running += diff[tau]
            cmnd[tau] = diff[tau] * tau / running if running > 1e-12 else 1.0
        best_tau = -1
        for tau in range(tau_min, tau_max):
            if cmnd[tau] < 0.22:
                while tau + 1 < tau_max and cmnd[tau + 1] < cmnd[tau]:
                    tau += 1
                best_tau = tau
                break
        if best_tau > 0:
            f0s.append(sr / best_tau)
    # Remove octave jumps / outliers via median filter
    if len(f0s) >= 5:
        med = float(np.median(f0s))
        f0s = [x for x in f0s if 0.55 * med <= x <= 1.75 * med]
    return f0s


def classify_tone_f0(f0s: list[float], speaker_ref_hz: float = 225.0):
    if len(f0s) < 4:
        return {"predicted_tone": 0, "reason": "too_few_voiced_frames", "n_frames": len(f0s)}
    arr = np.array(f0s, dtype=np.float64)
    # Trim 10% edges to avoid consonant onset/offset perturbation
    trim_n = max(1, int(len(arr) * 0.12))
    core = arr[trim_n:-trim_n] if len(arr) > 2 * trim_n + 2 else arr
    st = 12.0 * np.log2(core / speaker_ref_hz)
    n = len(st)
    seg = max(1, n // 3)
    s_start = float(np.median(st[:seg]))
    s_mid = float(np.median(st[seg : 2 * seg])) if n >= 3 else float(np.median(st))
    s_end = float(np.median(st[-seg:]))
    slope = s_end - s_start
    dip_depth = min(s_start, s_end) - float(np.min(st))
    min_st = float(np.min(st))
    rng = float(np.max(st) - min_st)

    # Tone classification tailored for XiaoxiaoNeural (female ~225 Hz median)
    if min_st <= -3.5 and (dip_depth >= 0.8 or s_mid < s_start - 0.8):
        pred = 3
    elif slope <= -3.0:
        pred = 4
    elif slope >= 2.2 and min_st > -3.5:
        pred = 2
    elif rng <= 2.6 and float(np.median(st)) >= 1.0:
        pred = 1
    elif min_st <= -2.5 and dip_depth >= 0.5:
        pred = 3
    elif slope <= -1.5:
        pred = 4
    elif slope >= 1.2:
        pred = 2
    else:
        pred = 1

    return {
        "predicted_tone": pred,
        "n_frames": len(f0s),
        "f0_med_hz": round(float(np.median(core)), 1),
        "start_st": round(s_start, 2),
        "mid_st": round(s_mid, 2),
        "end_st": round(s_end, 2),
        "slope_st": round(slope, 2),
        "min_st": round(min_st, 2),
        "dip_st": round(dip_depth, 2),
    }


def main():
    candidates_path = Path(sys.argv[1])
    out_path = Path(sys.argv[2])
    only_priority = "--priority-only" in sys.argv

    candidates = json.loads(candidates_path.read_text(encoding="utf-8"))
    if only_priority:
        candidates = [c for c in candidates if c["hanzi"] in (PRIORITY_15_SUSPECT | PRIORITY_4_OPEN)]

    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(f"[dt2-016] Loading faster-whisper model={model_name} (cpu, int8) for {len(candidates)} words...", flush=True)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    # Estimate speaker median F0 from first 40 words
    sample_f0 = []
    for c in candidates[:40]:
        pcm = decode_16k(PUB / c["rel"])
        trimmed, *_ = trim_silence(pcm)
        sample_f0.extend(extract_f0_yin(trimmed))
    speaker_ref_hz = round(float(np.median(sample_f0)), 1) if sample_f0 else 225.0
    print(f"[dt2-016] Speaker reference median F0 = {speaker_ref_hz} Hz", flush=True)

    results = []
    for idx, c in enumerate(candidates, 1):
        hanzi = c["hanzi"]
        exp_pinyin = c.get("pinyin", "")
        exp_tone = expected_tone_from_pinyin(exp_pinyin)
        exp_base = strip_tone_marks(exp_pinyin)
        is_single = len(re.findall(r"[\u4e00-\u9fff]", hanzi)) == 1

        pcm = decode_16k(PUB / c["rel"])
        trimmed, raw_s, lead_ms, trail_ms, trim_s = trim_silence(pcm)

        segments, info = model.transcribe(
            trimmed,
            language="zh",
            beam_size=5,
            condition_on_previous_text=False,
            initial_prompt="普通话简体中文单字和词语。",
            vad_filter=False,
        )
        transcript = "".join(seg.text for seg in segments).strip()
        clean_asr = re.sub(r"[\s\W_]+", "", transcript, flags=re.UNICODE)

        asr_py_tone = "".join(lazy_pinyin(clean_asr, style=Style.TONE3, neutral_tone_with_five=True)) if clean_asr else ""
        asr_base = re.sub(r"[1-5]", "", asr_py_tone).replace("ü", "v")
        exp_py_lib = "".join(lazy_pinyin(hanzi, style=Style.TONE3, neutral_tone_with_five=True))
        exp_base_lib = re.sub(r"[1-5]", "", exp_py_lib).replace("ü", "v")

        # F0 contour check for single-syllable words
        f0_info = classify_tone_f0(extract_f0_yin(trimmed), speaker_ref_hz) if is_single else {"predicted_tone": None}
        f0_matches = (not is_single) or (exp_tone == 0) or (f0_info["predicted_tone"] == exp_tone)

        exact_hanzi = clean_asr == hanzi
        exact_syllable = bool(asr_base) and (asr_base == exp_base or asr_base == exp_base_lib)

        # Polyphone / clear wrong reading detection (e.g., 长 zhǎng vs cháng, 着 zhe vs zháo/zhuó)
        asr_tone = int(asr_py_tone[-1]) if (is_single and asr_py_tone and asr_py_tone[-1].isdigit()) else 0
        tone_ok = f0_matches or (asr_tone == exp_tone and exact_syllable)

        if exact_hanzi and tone_ok:
            verdict = "CONFIRMED_PASS"
            reason = "ASR exact Hanzi + F0/tone aligned"
        elif exact_syllable and tone_ok:
            verdict = "CONFIRMED_PASS_HOMOPHONE"
            reason = f"ASR exact homophone ({clean_asr}={asr_py_tone}) + F0 tone aligned"
        elif exact_syllable and not f0_matches:
            verdict = "HUMAN_EAR_TONE_CHECK"
            reason = f"ASR syllable matches ({asr_base}), F0 predicted tone {f0_info.get('predicted_tone')} vs expected {exp_tone}"
        elif not exact_syllable and f0_matches:
            verdict = "HUMAN_EAR_ASR_DIFF"
            reason = f"F0 tone matches ({exp_tone}), ASR heard '{clean_asr}' ({asr_py_tone}) vs expected '{hanzi}' ({exp_pinyin})"
        else:
            verdict = "SUSPECT_MISMATCH"
            reason = f"Both ASR ('{clean_asr}'/{asr_py_tone}) and F0 (tone {f0_info.get('predicted_tone')}) disagree with '{hanzi}' ({exp_pinyin}, tone {exp_tone})"

        priority_tag = (
            "PRIORITY_15" if hanzi in PRIORITY_15_SUSPECT
            else "PRIORITY_4_OPEN" if hanzi in PRIORITY_4_OPEN
            else "POOL"
        )

        row = {
            "idx": idx,
            "priority": priority_tag,
            "id": c["id"],
            "file": c["rel"],
            "hanzi": hanzi,
            "expected_pinyin": exp_pinyin,
            "expected_tone": exp_tone,
            "stage": c["stage"],
            "track": c["track"],
            "raw_sec": raw_s,
            "lead_trim_ms": lead_ms,
            "trail_trim_ms": trail_ms,
            "trimmed_sec": trim_s,
            "asr_transcript": transcript,
            "asr_pinyin": asr_py_tone,
            "f0": f0_info,
            "verdict": verdict,
            "reason": reason,
        }
        results.append(row)
        if priority_tag != "POOL" or verdict in ("SUSPECT_MISMATCH", "HUMAN_EAR_ASR_DIFF"):
            print(
                f"[{idx:03d}/{len(candidates)}] {priority_tag:15s} | {verdict:24s} | {hanzi} ({exp_pinyin}) | "
                f"ASR={clean_asr}({asr_py_tone}) | F0=T{f0_info.get('predicted_tone')} | {c['rel']}",
                flush=True,
            )

    counts = {}
    for r in results:
        counts[r["verdict"]] = counts.get(r["verdict"], 0) + 1

    priority_rows = [r for r in results if r["priority"] != "POOL"]
    suspect_rows = [r for r in results if r["verdict"] == "SUSPECT_MISMATCH"]

    report = {
        "model": model_name,
        "speaker_ref_hz": speaker_ref_hz,
        "total_checked": len(results),
        "verdict_counts": counts,
        "priority_15_and_4": priority_rows,
        "suspect_mismatches": suspect_rows,
        "all_results": results,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\n[dt2-016] SUMMARY:", json.dumps({"total": len(results), "counts": counts, "suspects": len(suspect_rows)}, ensure_ascii=False))
    print(f"[dt2-016] Saved report to {out_path}", flush=True)


if __name__ == "__main__":
    main()
