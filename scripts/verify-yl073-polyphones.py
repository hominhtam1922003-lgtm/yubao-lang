#!/usr/bin/env python3
"""
YL-073: Kiểm chứng độc lập bằng faster-whisper (khoá language="zh"/"ja", cắt khoảng lặng)
trên nhóm từ đa âm ZH và kanji đa cách đọc JA để phát hiện ca TTS đọc lệch cách đọc theo ngữ cảnh.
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
from pypinyin import Style, lazy_pinyin

ROOT = Path(os.environ.get("YUBAO_ROOT", Path(__file__).resolve().parent.parent)).resolve()
PUB = ROOT / "public"
KKS = pykakasi.kakasi()

# Curated high-risk JA multi-reading kanji words where TTS often guesses wrong on'yomi/kun'yomi
JA_HIGH_RISK = {
    "一日", "二日", "三日", "今日", "明日", "昨日", "今年", "大人", "上手", "下手",
    "一人", "二人", "十分", "人気", "工夫", "大家", "市場", "開く", "辛い", "空く",
    "表", "角", "額", "風", "生物", "一言", "一生", "一番", "一方", "行く",
    "方", "間", "中", "後", "前", "今", "日本", "何", "金", "橋", "箸",
    "紙", "髪", "雨", "飴", "花", "鼻", "日", "月", "火", "水", "木", "土",
    "人", "男", "女", "大", "小", "上", "下", "右", "左", "口", "目", "手",
    "足", "耳", "心", "力", "声", "音", "色", "空", "海", "川", "山", "道",
    "町", "家", "店", "車", "駅", "国", "本", "話", "夢", "訳", "光", "影",
    "波", "気", "体", "意見", "手順", "斬新", "密に", "重", "軽", "早", "遅",
    "人気", "自然", "本当", "大変", "大切", "一時", "一定", "一般", "一生",
    "入る", "出る", "上る", "下る", "着く", "付く", "通る", "弾く", "引く",
    "生まれる", "生きる", "生える", "建てる", "立てる", "撮る", "取る",
}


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
        return audio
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
        return audio
    pad = int(sr * pad_ms / 1000)
    s = max(0, int(active[0] * frame_len) - pad)
    e = min(audio.size, int((active[-1] + 1) * frame_len) + pad)
    return audio[s:e]


def strip_zh_tones(s: str) -> str:
    rep = str.maketrans("āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ", "aaaaeeeeiiiioooouuuuvvvv")
    return re.sub(r"[^a-z]+", "", (s or "").lower().translate(rep).replace("ü", "v"))


def ja_hira(s: str) -> str:
    clean = re.sub(r"[\s\W_]+", "", s or "", flags=re.UNICODE)
    return "".join(p["hira"] for p in KKS.convert(clean)).replace("ー", "")


def main():
    cand_path = Path(sys.argv[1])
    out_path = Path(sys.argv[2])
    raw = json.loads(cand_path.read_text(encoding="utf-8"))

    ja_items = [x for x in raw["ja"] if x["text"] in JA_HIGH_RISK or len(x["text"]) == 1]
    zh_items = raw["zh"]

    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(f"[YL-073] Auditing {len(ja_items)} JA ambiguous kanji + {len(zh_items)} ZH polyphone files with faster-whisper ({model_name})...", flush=True)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    ja_mismatches = []
    ja_all = []
    for i, it in enumerate(ja_items, 1):
        pcm = trim_silence(decode_16k(PUB / it["file"]))
        segs, _ = model.transcribe(pcm, language="ja", beam_size=5, condition_on_previous_text=False, initial_prompt="標準的な日本語の単語です。", vad_filter=False)
        asr = "".join(s.text for s in segs).strip()
        exp_h = ja_hira(it["reading"])
        act_h = ja_hira(asr)
        # Also accept exact kanji match (pykakasi sometimes guesses alternative reading for kanji ASR output)
        ok = (act_h == exp_h) or (re.sub(r"[\s\W_]+", "", asr) == it["text"])
        row = {**it, "asr": asr, "exp_hira": exp_h, "asr_hira": act_h, "ok": ok}
        ja_all.append(row)
        if not ok:
            ja_mismatches.append(row)
            print(f"[JA {i:03d}/{len(ja_items)}] MISMATCH | {it['text']} ({it['reading']} / {it['meaningVi']}) | ASR={asr} ({act_h}) | {it['file']}", flush=True)

    zh_mismatches = []
    zh_all = []
    for i, it in enumerate(zh_items, 1):
        pcm = trim_silence(decode_16k(PUB / it["file"]))
        segs, _ = model.transcribe(pcm, language="zh", beam_size=5, condition_on_previous_text=False, initial_prompt="普通话简体中文词语。", vad_filter=False)
        asr = "".join(s.text for s in segs).strip()
        clean_asr = re.sub(r"[\s\W_]+", "", asr, flags=re.UNICODE)
        asr_py = "".join(lazy_pinyin(clean_asr, style=Style.TONE3, neutral_tone_with_five=True)) if clean_asr else ""
        exp_base = strip_zh_tones(it["pinyin"])
        asr_base = re.sub(r"[1-5]", "", asr_py).replace("ü", "v")
        ok = (clean_asr == it["text"]) or (bool(asr_base) and asr_base == exp_base)
        row = {**it, "asr": asr, "asr_pinyin": asr_py, "ok": ok}
        zh_all.append(row)
        if not ok:
            zh_mismatches.append(row)
            print(f"[ZH {i:03d}/{len(zh_items)}] MISMATCH | {it['text']} ({it['pinyin']} / {it['meaningVi']}) | ASR={asr} ({asr_py}) | {it['file']}", flush=True)

    report = {
        "model": model_name,
        "summary": {
            "ja_checked": len(ja_all),
            "ja_mismatches": len(ja_mismatches),
            "zh_checked": len(zh_all),
            "zh_mismatches": len(zh_mismatches),
        },
        "ja_mismatches": ja_mismatches,
        "zh_mismatches": zh_mismatches,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("[YL-073] SUMMARY:", json.dumps(report["summary"], ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
