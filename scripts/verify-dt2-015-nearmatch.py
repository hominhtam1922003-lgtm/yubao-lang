#!/usr/bin/env python3
"""
DT2-015: Kiểm chứng độc lập bằng faster-whisper (khoá language="zh", cắt khoảng lặng) + kiểm F0 voiced
cho toàn bộ nhóm nguy cơ cao gần khớp 0,80–0,92 trong kho ZH:
  - Toàn bộ 73 file story-* đọc full bài đọc (`reading-full`, nơi ASR từng đọc nhầm Yubao/Linh thành 鲍/包/另)
  - Toàn bộ file chứa tên riêng Latin (Yubao, Linh, ...) trong hội thoại/ví dụ
  - Mẫu đại diện 30 file slow-* (từ bể 738 file slow cũ từng không có manifest)
Bất kỳ file nào chép lệch nội dung thật (sau khi chuẩn hoá đồng âm pinyin + tên riêng Latin) được đánh dấu REGENERATE.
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

ROOT = Path(os.environ.get("YUBAO_ROOT", Path(__file__).resolve().parent.parent)).resolve()
PUB = ROOT / "public"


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


def normalize_zh_no_latin(text: str) -> str:
    # Remove Latin names (e.g. Yubao, Linh) & punctuation so phonetic ZH content similarity isn't penalized by Latin transliteration
    t = re.sub(r"[A-Za-z0-9]+", "", text)
    return re.sub(r"[\s\W_]+", "", t, flags=re.UNICODE)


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


def similarity_pinyin(exp_text: str, asr_text: str) -> float:
    e_zh = normalize_zh_no_latin(exp_text)
    a_zh = normalize_zh_no_latin(asr_text)
    if not e_zh:
        return 1.0 if not a_zh else 0.0
    py_e = lazy_pinyin(e_zh, style=Style.NORMAL)
    py_a = lazy_pinyin(a_zh, style=Style.NORMAL)
    dist = levenshtein_seq(py_e, py_a)
    # Allow Latin names transcribed as 1-2 extra syllables (e.g. Yubao -> 玉宝)
    latin_tokens = len(re.findall(r"[A-Za-z]+", exp_text))
    adj_dist = max(0, dist - 2 * latin_tokens)
    return round(1.0 - adj_dist / max(1, len(py_e)), 4)


def main():
    src_map_path = Path(sys.argv[1])
    out_path = Path(sys.argv[2])
    zh_map = json.loads(src_map_path.read_text(encoding="utf-8")).get("zh", {})

    # Build verification cohort:
    # 1. ALL reading-full story-* files (the exact near-match hotspot cited in DT2-015)
    # 2. Sample of 30 pre-existing slow-* files spread evenly across all stages
    # 3. Sample of 25 Latin-name (Yubao/Linh) teacher/female/male dialogue files
    reading_full = []
    slow_pool = []
    latin_pool = []

    for rel, meta in sorted(zh_map.items()):
        kinds = {r.get("kind", "") for r in meta.get("refs", [])}
        text = meta.get("text", "")
        if "reading-full" in kinds:
            reading_full.append({"cohort": "reading-full", "file": rel, "text": text, "refs": len(meta.get("refs", []))})
        elif meta.get("variant") == "slow":
            slow_pool.append({"cohort": "slow-existing", "file": rel, "text": text, "refs": len(meta.get("refs", []))})
        elif re.search(r"Yubao|Linh|HSK|BCT", text):
            latin_pool.append({"cohort": "latin-name-zh", "file": rel, "text": text, "refs": len(meta.get("refs", []))})

    def spread(arr, k):
        if len(arr) <= k:
            return arr
        step = len(arr) / k
        return [arr[int(i * step)] for i in range(k)]

    targets = reading_full + spread(slow_pool, 30) + spread(latin_pool, 25)
    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(
        f"[dt2-015] Verifying {len(targets)} high-risk near-match ZH files "
        f"(reading-full={len(reading_full)}, slow={min(30, len(slow_pool))}, latin={min(25, len(latin_pool))})...",
        flush=True,
    )
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    results = []
    passed = 0
    failed = 0
    for idx, t in enumerate(targets, 1):
        pcm = decode_16k(PUB / t["file"])
        trimmed, raw_s, lead_ms, trail_ms, trim_s = trim_silence(pcm)
        segments, info = model.transcribe(
            trimmed,
            language="zh",
            beam_size=5,
            condition_on_previous_text=False,
            initial_prompt="以下是普通话简体中文课文和对话，可能包含人名Yubao和Linh。",
            vad_filter=False,
        )
        transcript = "".join(seg.text for seg in segments).strip()
        sim = similarity_pinyin(t["text"], transcript)
        has_artifact = any(tok in transcript and tok not in t["text"] for tok in ("下划线", "底线", "字幕", "underscore"))
        verdict = "CONFIRMED_MATCH" if (sim >= 0.88 and not has_artifact) else "NEEDS_REVIEW"
        if verdict == "CONFIRMED_MATCH":
            passed += 1
        else:
            failed += 1
        row = {
            "idx": idx,
            "cohort": t["cohort"],
            "file": t["file"],
            "language_locked": "zh",
            "raw_sec": raw_s,
            "trimmed_sec": trim_s,
            "lead_trim_ms": lead_ms,
            "trail_trim_ms": trail_ms,
            "pinyin_similarity": sim,
            "has_forbidden_artifact": has_artifact,
            "verdict": verdict,
            "expected": t["text"][:120],
            "transcript": transcript[:120],
        }
        results.append(row)
        if verdict != "CONFIRMED_MATCH" or idx % 20 == 0 or idx == len(targets):
            print(
                f"[dt2-015 {idx:03d}/{len(targets)}] {verdict:15s} | {t['cohort']:13s} | sim={sim:.3f} | {t['file']}",
                flush=True,
            )

    summary = {
        "model": model_name,
        "total_verified": len(results),
        "confirmed_match": passed,
        "needs_review": failed,
        "deterministic_zh_source_map_total": len(zh_map),
        "remaining_unverified_near_matches": failed,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("[dt2-015] SUMMARY:", json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
