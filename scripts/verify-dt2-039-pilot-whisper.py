#!/usr/bin/env python3
"""
Chép kiểm mẫu faster-whisper cho Đợt 0 (Pilot) DT2-039: 30 file EN + 30 file JA.
- Bắt buộc cắt khoảng lặng đầu/cuối trước khi chép.
- Khoá cứng language="en" cho EN và language="ja" cho JA.
- Đối chiếu chữ gốc + chuẩn hoá phiên âm/kana (pykakasi cho JA) để phát hiện lệch nội dung thật.
"""

import json
import os
import re
import sys
from pathlib import Path

import av
import numpy as np
import pykakasi
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parent.parent
KKS = pykakasi.kakasi()


def decode_mp3_to_16k_mono(mp3_path: Path) -> np.ndarray:
    resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
    chunks = []
    with av.open(str(mp3_path)) as container:
        for frame in container.decode(audio=0):
            for rf in resampler.resample(frame):
                chunks.append(rf.to_ndarray().reshape(-1))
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
        return audio, round(raw_sec, 3), 0.0, 0.0, round(raw_sec, 3)

    pad_samples = int(sr * pad_ms / 1000)
    start_sample = max(0, int(active[0] * frame_len) - pad_samples)
    end_sample = min(audio.size, int((active[-1] + 1) * frame_len) + pad_samples)
    lead_ms = round((start_sample / sr) * 1000.0, 1)
    trail_ms = round(((audio.size - end_sample) / sr) * 1000.0, 1)
    trimmed = audio[start_sample:end_sample]
    return trimmed, round(raw_sec, 3), lead_ms, trail_ms, round(trimmed.size / sr, 3)


def levenshtein(a: str, b: str) -> int:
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


def norm_en(text: str) -> str:
    t = text.lower().replace("’", "'").replace("‘", "'")
    # Expand common English contractions so "I'm" == "I am", "don't" == "do not", etc.
    replacements = {
        "i'm": "i am",
        "you're": "you are",
        "he's": "he is",
        "she's": "she is",
        "it's": "it is",
        "we're": "we are",
        "they're": "they are",
        "that's": "that is",
        "there's": "there is",
        "what's": "what is",
        "don't": "do not",
        "doesn't": "does not",
        "didn't": "did not",
        "can't": "cannot",
        "won't": "will not",
        "isn't": "is not",
        "aren't": "are not",
        "let's": "let us",
        "i'd": "i would",
        "i'll": "i will",
        "i've": "i have",
    }
    for k, v in replacements.items():
        t = re.sub(rf"\b{re.escape(k)}\b", v, t)
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def ja_to_hira(text: str) -> str:
    clean = re.sub(r"[\s\W_]+", "", text, flags=re.UNICODE)
    out = "".join(part["hira"] for part in KKS.convert(clean))
    # Normalize long vowel mark & particle wa/ha/e/o variations only gently
    out = out.replace("ー", "").replace("〜", "")
    return out


def pick_stratified_sample(items: list[dict], target_n: int = 30) -> list[dict]:
    if len(items) <= target_n:
        return items
    # Split into sentences/phrases vs single words for balanced evaluation
    sentences = [x for x in items if (" " in x["text"] or len(x["text"]) >= 8 or "。" in x["text"] or "、" in x["text"])]
    words = [x for x in items if x not in sentences]

    def spread(arr, k):
        if k <= 0 or not arr:
            return []
        if len(arr) <= k:
            return list(arr)
        step = len(arr) / k
        return [arr[int(i * step)] for i in range(k)]

    n_sent = min(len(sentences), target_n // 2)
    n_word = min(len(words), target_n - n_sent)
    rem = target_n - (n_sent + n_word)
    if rem > 0 and len(sentences) > n_sent:
        n_sent += min(rem, len(sentences) - n_sent)
    return spread(words, n_word) + spread(sentences, n_sent)


def verify_lang(model: WhisperModel, lang: str, pilot_json: Path, sample_n: int = 30):
    data = json.loads(pilot_json.read_text(encoding="utf-8"))
    items = data.get("items", [])
    sample = pick_stratified_sample(items, sample_n)
    results = []
    pass_count = 0
    warn_count = 0
    fail_count = 0

    for idx, it in enumerate(sample, 1):
        mp3_path = ROOT / "public" / it["rel"]
        pcm = decode_mp3_to_16k_mono(mp3_path)
        trimmed, raw_s, lead_ms, trail_ms, trim_s = trim_silence(pcm)

        prompt = "Standard American English vocabulary and sentences." if lang == "en" else "標準的な日本語の単語と例文です。"
        segments, info = model.transcribe(
            trimmed,
            language=lang,
            beam_size=5,
            condition_on_previous_text=False,
            initial_prompt=prompt,
            vad_filter=False,
        )
        transcript = "".join(seg.text for seg in segments).strip()

        if lang == "en":
            exp_n = norm_en(it["text"])
            act_n = norm_en(transcript)
            dist = levenshtein(exp_n, act_n)
            cer = round(dist / max(1, len(exp_n)), 4)
            verdict = "PASS" if cer <= 0.15 else ("WARN_SHORT" if len(exp_n) <= 5 and cer <= 0.4 else "FAIL")
        else:
            exp_h = ja_to_hira(it["text"])
            act_h = ja_to_hira(transcript)
            dist = levenshtein(exp_h, act_h)
            cer = round(dist / max(1, len(exp_h)), 4)
            verdict = "PASS" if cer <= 0.15 else ("WARN_SHORT" if len(exp_h) <= 3 and cer <= 0.5 else "FAIL")

        if verdict == "PASS":
            pass_count += 1
        elif verdict == "WARN_SHORT":
            warn_count += 1
        else:
            fail_count += 1

        row = {
            "idx": idx,
            "lang": lang,
            "stage": it.get("stage"),
            "category": it.get("category"),
            "voice": it.get("voice"),
            "file": it["rel"],
            "language_locked": lang,
            "raw_sec": raw_s,
            "lead_trim_ms": lead_ms,
            "trail_trim_ms": trail_ms,
            "trimmed_sec": trim_s,
            "expected": it["text"],
            "transcript": transcript,
            "cer": cer,
            "verdict": verdict,
        }
        results.append(row)
        print(
            f"[{lang.upper()} {idx:02d}/{len(sample)}] {verdict:10s} | {it['category']:15s} | "
            f"trim={raw_s}s->{trim_s}s | CER={cer*100:5.1f}% | EXP={it['text']} || ASR={transcript}",
            flush=True,
        )

    return {
        "lang": lang,
        "voice": data.get("voice"),
        "pilot_generated_total": len(items),
        "sampled": len(sample),
        "pass": pass_count,
        "warn_short": warn_count,
        "fail": fail_count,
        "results": results,
    }


def main():
    if len(sys.argv) < 3:
        print("Usage: verify-dt2-039-pilot-whisper.py <pilot-en.json> <pilot-ja.json> [out.json]")
        sys.exit(1)
    en_json = Path(sys.argv[1])
    ja_json = Path(sys.argv[2])
    out_path = Path(sys.argv[3]) if len(sys.argv) >= 4 else ROOT / "docs" / "audit" / "dt2-039-pilot-whisper-results.json"

    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(f"[faster-whisper] Loading model={model_name} (cpu, int8)...", flush=True)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    en_report = verify_lang(model, "en", en_json, 30)
    ja_report = verify_lang(model, "ja", ja_json, 30)

    report = {"model": model_name, "en": en_report, "ja": ja_report}
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"\n[PILOT SUMMARY] EN: {en_report['pass']}/{en_report['sampled']} PASS, {en_report['warn_short']} WARN_SHORT, {en_report['fail']} FAIL | "
        f"JA: {ja_report['pass']}/{ja_report['sampled']} PASS, {ja_report['warn_short']} WARN_SHORT, {ja_report['fail']} FAIL",
        flush=True,
    )
    print(f"Saved pilot report to {out_path}", flush=True)


if __name__ == "__main__":
    main()
