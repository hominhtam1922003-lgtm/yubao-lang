#!/usr/bin/env python3
"""
Xác minh độc lập bằng faster-whisper cho 15 file điền khuyết DT2-013 (+ 4 file ZH vá cục bộ DT2-039).
Quy tắc cứng (YL-047 / DT2-016 / DT2-013):
  - Bắt buộc giải mã MP3 -> 16 kHz mono float32 PCM và CẮT KHOẢNG LẶNG ĐẦU/CUỐI trước khi chép.
  - Bắt buộc KHOÁ language="zh" (cấm auto-detect).
  - Đối chiếu từng file với text gốc (CER + kiểm tra 0 "下划线"/"字幕"), báo cáo từng file riêng lẻ.
"""

import json
import os
import re
import sys
from pathlib import Path

import av
import numpy as np
from faster_whisper import WhisperModel
from pypinyin import Style, lazy_pinyin

ROOT = Path(__file__).resolve().parent.parent

DT2_013_ITEMS = [
    {"idx": 1, "group": "DT2-013", "id": "ex-nc-t1n-4:normal", "rel": "audio/teacher-8631b80c1d47.mp3", "expected": "我从事服务工作。"},
    {"idx": 2, "group": "DT2-013", "id": "ex-nc-t1n-4:slow", "rel": "audio/slow-5156933ecc80.mp3", "expected": "我从事服务工作。"},
    {"idx": 3, "group": "DT2-013", "id": "ex-nc-t2n-4:normal", "rel": "audio/teacher-a4facffe36ef.mp3", "expected": "我的水平还不高。"},
    {"idx": 4, "group": "DT2-013", "id": "ex-nc-t2n-4:slow", "rel": "audio/slow-a954cd928ff1.mp3", "expected": "我的水平还不高。"},
    {"idx": 5, "group": "DT2-013", "id": "ex-nc-t3n-4:normal", "rel": "audio/teacher-405dc2a3607a.mp3", "expected": "请做得清淡一点儿。"},
    {"idx": 6, "group": "DT2-013", "id": "ex-nc-t3n-4:slow", "rel": "audio/slow-826870928911.mp3", "expected": "请做得清淡一点儿。"},
    {"idx": 7, "group": "DT2-013", "id": "ex-nc-t4n-4:normal", "rel": "audio/teacher-c7e75db9c6fa.mp3", "expected": "售后服务怎么样？"},
    {"idx": 8, "group": "DT2-013", "id": "ex-nc-t4n-4:slow", "rel": "audio/slow-d8b84fc1512f.mp3", "expected": "售后服务怎么样？"},
    {"idx": 9, "group": "DT2-013", "id": "st2-q1", "rel": "audio/female-28d1a2d58a25.mp3", "expected": "小明：小美，中午我们去吃饭吗？小美：好啊，你想吃什么？小明：我想吃小笼包。请问，小美该怎么回答？"},
    {"idx": 10, "group": "DT2-013", "id": "st2-q2", "rel": "audio/female-b2ff3781db38.mp3", "expected": "王老师：你什么时候去学校？我上午十点去。请问，王老师该怎么回答？"},
    {"idx": 11, "group": "DT2-013", "id": "st3-q1", "rel": "audio/female-29f0d566ff13.mp3", "expected": "小明：我们去吃小笼包，怎么样？请问，该怎么回答？"},
    {"idx": 12, "group": "DT2-013", "id": "st3-q2", "rel": "audio/female-d9a1e0899812.mp3", "expected": "小美：王老师，请问，小美该怎么问？"},
    {"idx": 13, "group": "DT2-013", "id": "st-bc-2-1", "rel": "audio/female-2f95879a7e95.mp3", "expected": "经理：客户投诉了，产品有问题。请问，该怎么回答？"},
    {"idx": 14, "group": "DT2-013", "id": "st-bc-2-5", "rel": "audio/female-b633c3d03694.mp3", "expected": "消费者：今天有促销吗？请问，该怎么回答？"},
    {"idx": 15, "group": "DT2-013", "id": "st-bc-3-1", "rel": "audio/female-f0a9c02d0a82.mp3", "expected": "客户：我的产品有问题。请问，该怎么回答？"},
]

DT2_039_ZH_ITEMS = [
    {"idx": 16, "group": "DT2-039-ZH", "id": "r-t7-p2", "rel": "audio/story-00a4e291424a.mp3", "expected": "那个东西很便宜。三块钱，我买了。"},
    {"idx": 17, "group": "DT2-039-ZH", "id": "p-t2-2", "rel": "audio/teacher-60fc4992c069.mp3", "expected": "你是中国人吗？"},
    {"idx": 18, "group": "DT2-039-ZH", "id": "p-t8-2", "rel": "audio/teacher-c3f2c59a040b.mp3", "expected": "地铁在左边。"},
    {"idx": 19, "group": "DT2-039-ZH", "id": "p-nc-t9-2", "rel": "audio/teacher-e9c643347b1a.mp3", "expected": "手续费是二十块钱。"},
]


def decode_mp3_to_16k_mono(mp3_path: Path) -> np.ndarray:
    resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
    chunks = []
    with av.open(str(mp3_path)) as container:
        for frame in container.decode(audio=0):
            for rf in resampler.resample(frame):
                arr = rf.to_ndarray()
                chunks.append(arr.reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32)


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
        return audio, raw_sec, 0.0, 0.0, raw_sec

    pad_samples = int(sr * pad_ms / 1000)
    start_sample = max(0, int(active[0] * frame_len) - pad_samples)
    end_sample = min(audio.size, int((active[-1] + 1) * frame_len) + pad_samples)
    lead_ms = round((start_sample / sr) * 1000.0, 1)
    trail_ms = round(((audio.size - end_sample) / sr) * 1000.0, 1)
    trimmed = audio[start_sample:end_sample]
    return trimmed, round(raw_sec, 3), lead_ms, trail_ms, round(trimmed.size / sr, 3)


def normalize_zh(text: str) -> str:
    return re.sub(r"[\s\W_]+", "", text, flags=re.UNICODE)


def to_pinyin_tokens(text: str, strip_erhua: bool = False) -> list[str]:
    clean = normalize_zh(text)
    if strip_erhua:
        clean = clean.replace("一点儿", "一点")
    return lazy_pinyin(clean, style=Style.TONE3, neutral_tone_with_five=True)


def levenshtein_seq(a, b) -> int:
    m, n = len(a), len(b)
    if m == 0:
        return n
    if n == 0:
        return m
    prev = list(range(n + 1))
    curr = [0] * (n + 1)
    for i in range(1, m + 1):
        curr[0] = i
        for j in range(1, n + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev, curr = curr, prev
    return prev[n]


def explain_diff(norm_exp: str, norm_act: str, py_cer: float, py_cer_erhua: float) -> str:
    if norm_exp == norm_act:
        return "exact_match"
    if py_cer == 0.0:
        pairs = [f"{a}->{b}" for a, b in zip(norm_exp, norm_act) if a != b]
        return "exact_homophone_match (" + ", ".join(pairs) + ")"
    if py_cer_erhua == 0.0:
        return "erhua_orthography_only (一点儿->一点)"
    return "content_mismatch"


def main():
    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(f"[faster-whisper] Loading model={model_name} (cpu, int8)...", flush=True)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    items = DT2_013_ITEMS + DT2_039_ZH_ITEMS
    results = []
    any_fail = False

    for it in items:
        mp3_path = ROOT / "public" / it["rel"]
        pcm = decode_mp3_to_16k_mono(mp3_path)
        trimmed, raw_s, lead_ms, trail_ms, trim_s = trim_silence(pcm)

        segments, info = model.transcribe(
            trimmed,
            language="zh",
            beam_size=5,
            condition_on_previous_text=False,
            initial_prompt="以下是普通话简体中文对话与句子。",
            vad_filter=False,
        )
        transcript = "".join(seg.text for seg in segments).strip()

        norm_exp = normalize_zh(it["expected"])
        norm_act = normalize_zh(transcript)
        dist = levenshtein_seq(norm_exp, norm_act)
        cer = round(dist / max(1, len(norm_exp)), 4)

        py_exp = to_pinyin_tokens(it["expected"], strip_erhua=False)
        py_act = to_pinyin_tokens(transcript, strip_erhua=False)
        py_dist = levenshtein_seq(py_exp, py_act)
        py_cer = round(py_dist / max(1, len(py_exp)), 4)

        py_exp_e = to_pinyin_tokens(it["expected"], strip_erhua=True)
        py_act_e = to_pinyin_tokens(transcript, strip_erhua=True)
        py_cer_e = round(levenshtein_seq(py_exp_e, py_act_e) / max(1, len(py_exp_e)), 4)

        has_artifact = any(tok in transcript for tok in ("下划线", "底线", "字幕", "backslash", "underscore"))
        diff_note = explain_diff(norm_exp, norm_act, py_cer, py_cer_e)
        passed = (not has_artifact) and (cer <= 0.05 or py_cer_e == 0.0)
        if not passed:
            any_fail = True

        row = {
            "idx": it["idx"],
            "group": it["group"],
            "id": it["id"],
            "file": it["rel"],
            "language_locked": "zh",
            "detected_prob": round(float(info.language_probability), 3),
            "raw_sec": raw_s,
            "lead_trim_ms": lead_ms,
            "trail_trim_ms": trail_ms,
            "trimmed_sec": trim_s,
            "expected": it["expected"],
            "transcript": transcript,
            "edit_distance": dist,
            "hanzi_cer": cer,
            "pinyin_expected": " ".join(py_exp),
            "pinyin_transcript": " ".join(py_act),
            "pinyin_cer": py_cer,
            "pinyin_cer_erhua_norm": py_cer_e,
            "diff_note": diff_note,
            "has_forbidden_artifact": has_artifact,
            "verdict": "PASS" if passed else "FAIL",
        }
        results.append(row)
        print(
            f"[{row['idx']:02d}/{len(items)}] {row['verdict']} | {row['id']} | {row['file']} | "
            f"trim={raw_s}s->{trim_s}s (lead={lead_ms}ms, trail={trail_ms}ms) | "
            f"hanziCER={cer*100:.2f}% | pyCER={py_cer_e*100:.2f}% ({diff_note}) | ASR={transcript}",
            flush=True,
        )

    out_path = ROOT / "docs" / "audit" / "dt2-013-whisper-results.json"
    out_path.write_text(json.dumps({"model": model_name, "results": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nSaved per-file faster-whisper report to {out_path}", flush=True)
    if any_fail:
        sys.exit(2)


if __name__ == "__main__":
    main()
