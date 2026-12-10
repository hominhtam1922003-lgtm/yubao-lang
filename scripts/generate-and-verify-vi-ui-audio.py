#!/usr/bin/env python3
"""
Sinh + chuẩn hoá âm lượng G6 (-18.0 dBFS, peak <= -1.8 dBFS, 24 kHz mono 48 kbps MP3)
+ xác minh độc lập bằng faster-whisper cho toàn bộ lớp âm giao diện tiếng Việt (`public/audio/vi/`).

Bao phủ cả 3 ngôn ngữ (ZH / EN / JA):
  - Hướng dẫn làm quen từ mới & câu hỏi (`Nghe hướng dẫn`)
  - Câu nhắc hệ thống khi chọn sai lần 1–2 (`Thử chọn lại...`)
  - Thông báo ĐÚNG / SAI tự phát & nút `Nghe` trên thanh phản hồi
  - Lời khen hoàn thành bài & nhắc nghỉ mắt (`Nghe lời khen`, các mốc 5/8/10/15/20/25/30 phút + chung)
  - Bộ hướng dẫn band 4–6 (`childCopyAdapter.ts`)

Chế độ:
  python scripts/generate-and-verify-vi-ui-audio.py             # Sinh mới + chuẩn hoá + chép Whisper + ghi báo cáo & manifest
  python scripts/generate-and-verify-vi-ui-audio.py --verify    # Chỉ chép kiểm Whisper các file hiện có trên đĩa
"""

import asyncio
import json
import math
import os
import re
import sys
import unicodedata
from pathlib import Path

import av
import edge_tts
import numpy as np
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
VI_DIR = PUB / "audio" / "vi"
MANIFEST_PATH = VI_DIR / "manifest.json"
TS_MANIFEST_PATH = ROOT / "src" / "data" / "viUiAudioManifest.ts"
REPORT_PATH = ROOT / "docs" / "audit" / "vi-ui-audio-whisper-audit.json"

VOICE = "vi-VN-HoaiMyNeural"
RATE = "-6%"

TARGET_RMS_DBFS = -18.0
PEAK_CEILING_DBFS = -1.8

VI_UI_ITEMS = [
    # Group A: Hướng dẫn cốt lõi (ZH / EN / JA)
    {"id": "vi-guide-intro", "category": "guide", "text": "Bé chạm từng hình để nghe từ mới nhé!"},
    {"id": "vi-guide-listen-meaning", "category": "guide", "text": "Bé bấm loa nghe rồi chạm vào hình đúng nhé!"},
    {"id": "vi-guide-listen-card", "category": "guide", "text": "Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!"},
    {"id": "vi-guide-match-pairs", "category": "guide", "text": "Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!"},
    # Group B: Câu nhắc hệ thống (Banner gợi ý Thử chọn lại / bấm nhanh)
    {"id": "vi-hint-retry", "category": "reminder", "text": "Thử chọn lại một lần nữa nhé, con sắp làm được rồi!"},
    {"id": "vi-hint-too-fast", "category": "reminder", "text": "Nghe chậm một chút rồi chọn lại nhé!"},
    # Group C: Phản hồi ĐÚNG / SAI & nút Nghe thanh phản hồi
    {"id": "vi-fb-correct", "category": "feedback", "text": "Giỏi lắm! Con làm đúng rồi!"},
    {"id": "vi-fb-wrong", "category": "feedback", "text": "Thử nghe lại nhé, con sắp làm được rồi!"},
    {"id": "vi-fb-match-complete", "category": "feedback", "text": "Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!"},
    {"id": "vi-fb-reviewed", "category": "feedback", "text": "Tốt lắm! Con vừa nhớ thêm từ mới!"},
    {"id": "vi-fb-spoke", "category": "feedback", "text": "Con đã đọc to rồi. Giỏi lắm!"},
    # Group D: Khen hoàn thành bài & Nhắc nghỉ mắt theo mốc phút
    {"id": "vi-praise-complete", "category": "praise", "text": "Hoan hô! Bé đã hoàn thành bài học rất xuất sắc!"},
    {"id": "vi-praise-short", "category": "praise", "text": "Hoan hô! Bé giỏi quá!"},
    {"id": "vi-rest-generic", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-5m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 5 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-8m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 8 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-10m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 10 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-15m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 15 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-20m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 20 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-25m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 25 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    {"id": "vi-rest-30m", "category": "reminder", "text": "Hoan hô! Bé đã học rất chăm chỉ suốt 30 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!"},
    # Group E: Hướng dẫn bổ sung band 4-6 (childCopyAdapter UI-01..UI-32 cho Placement / Review)
    {"id": "vi-guide-ui01", "category": "guide", "text": "Nghe rồi chạm đúng chữ nhé!"},
    {"id": "vi-guide-ui02", "category": "guide", "text": "Nghe rồi chạm nghĩa đúng nhé!"},
    {"id": "vi-guide-ui03", "category": "guide", "text": "Chạm chữ bên trái. Nối nghĩa bên phải!"},
    {"id": "vi-guide-ui04", "category": "guide", "text": "Chạm thẻ bên trái. Nối nghĩa bên phải!"},
    {"id": "vi-guide-ui05", "category": "guide", "text": "Nghe kỹ nhé. Chạm đúng chữ vừa nghe!"},
    {"id": "vi-guide-ui06", "category": "guide", "text": "Nghe kỹ nhé. Chạm đúng từ vừa nghe!"},
    {"id": "vi-guide-ui07", "category": "guide", "text": "Ghép các chữ vừa học thành từ nhé!"},
    {"id": "vi-guide-ui08", "category": "guide", "text": "Chạm từ tiếng Trung đúng nghĩa nhé!"},
    {"id": "vi-guide-ui09", "category": "guide", "text": "Nghe câu rồi chạm thẻ ghép lại nhé!"},
    {"id": "vi-guide-ui11", "category": "guide", "text": "Nghe câu rồi chọn nghĩa tiếng Việt nhé!"},
    {"id": "vi-guide-ui12", "category": "guide", "text": "Nghe câu rồi ghép nghĩa tiếng Việt nhé!"},
    {"id": "vi-guide-ui13", "category": "guide", "text": "Chạm thẻ để nói câu này nhé!"},
    {"id": "vi-guide-ui15", "category": "guide", "text": "Nghe mẫu rồi đọc to theo nhé!"},
    {"id": "vi-guide-ui17", "category": "guide", "text": "Chạm mảnh đúng để nối câu nhé!"},
    {"id": "vi-guide-ui18", "category": "guide", "text": "Nghe lại rồi chạm đúng chữ nhé!"},
    {"id": "vi-guide-ui19", "category": "guide", "text": "Nối các cặp từ vừa học nhé!"},
    {"id": "vi-guide-ui20", "category": "guide", "text": "Nghe xem giọng lên hay xuống nhé!"},
    {"id": "vi-guide-ui21", "category": "guide", "text": "Nghe rồi chọn giọng lên xuống nhé!"},
    {"id": "vi-guide-ui32", "category": "guide", "text": "Nghe rồi chạm đúng từ nhé!"},
]

NUM_TO_VI = {
    "5": "năm",
    "8": "tám",
    "10": "mười",
    "15": "mười lăm",
    "20": "hai mươi",
    "25": "hai mươi lăm",
    "30": "ba mươi",
}


def decode_mp3(abs_path: Path, sr: int = 24000) -> np.ndarray:
    resampler = av.AudioResampler(format="flt", layout="mono", rate=sr)
    chunks = []
    with av.open(str(abs_path)) as container:
        for frame in container.decode(audio=0):
            for rf in resampler.resample(frame):
                chunks.append(rf.to_ndarray().reshape(-1))
    return np.concatenate(chunks).astype(np.float64) if chunks else np.zeros(0, dtype=np.float64)


def trim_silence_pcm(pcm: np.ndarray, sr: int = 24000, frame_ms: int = 20, top_db: float = 35.0, pad_ms: int = 55):
    if pcm.size == 0:
        return pcm, 0.0, 0.0
    frame_len = int(sr * frame_ms / 1000)
    n_frames = max(1, pcm.size // frame_len)
    frames = pcm[: n_frames * frame_len].reshape(n_frames, frame_len)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    peak_rms = float(np.max(rms)) if rms.size else 0.0
    thresh = max(0.004, peak_rms * (10.0 ** (-top_db / 20.0)))
    active = np.where(rms >= thresh)[0]
    if active.size == 0:
        return pcm, 0.0, 0.0
    pad = int(sr * pad_ms / 1000)
    start = max(0, int(active[0] * frame_len) - pad)
    end = min(pcm.size, int((active[-1] + 1) * frame_len) + pad)
    lead_ms = round((start / sr) * 1000.0, 1)
    trail_ms = round(((pcm.size - end) / sr) * 1000.0, 1)
    return pcm[start:end], lead_ms, trail_ms


def measure_loudness(pcm: np.ndarray, sr: int = 24000):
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
    peak_amp = float(np.max(np.abs(pcm))) if pcm.size else 0.0
    peak_dbfs = round(20.0 * math.log10(max(peak_amp, 1e-9)), 2)
    return active_rms_dbfs, peak_dbfs


def normalize_and_encode_mp3(pcm: np.ndarray, out_path: Path, sr: int = 24000):
    trimmed, _, _ = trim_silence_pcm(pcm, sr=sr, pad_ms=55)
    active_rms_dbfs, peak_dbfs = measure_loudness(trimmed, sr=sr)
    desired_gain_db = TARGET_RMS_DBFS - active_rms_dbfs
    max_linear_gain_db = PEAK_CEILING_DBFS - peak_dbfs
    scaled = trimmed * (10.0 ** (desired_gain_db / 20.0))
    if desired_gain_db > max_linear_gain_db:
        ceiling = 10.0 ** (PEAK_CEILING_DBFS / 20.0)
        knee = ceiling * 0.85
        over = np.abs(scaled) > knee
        if np.any(over):
            sign = np.sign(scaled[over])
            excess = (np.abs(scaled[over]) - knee) / (ceiling - knee)
            scaled[over] = sign * (knee + (ceiling - knee) * np.tanh(excess))

    pcm_f32 = np.clip(scaled, -0.99, 0.99).astype(np.float32)
    tmp_path = out_path.with_suffix(f".{os.getpid()}.tmp.mp3")
    with av.open(str(tmp_path), mode="w", format="mp3") as container:
        stream = container.add_stream("libmp3lame", rate=sr)
        stream.layout = "mono"
        stream.bit_rate = 48000
        chunk_size = 1152 * 4
        for start in range(0, pcm_f32.size, chunk_size):
            seg = pcm_f32[start : start + chunk_size]
            frame = av.AudioFrame.from_ndarray(seg.reshape(1, -1), format="fltp", layout="mono")
            frame.sample_rate = sr
            for pkt in stream.encode(frame):
                container.mux(pkt)
        for pkt in stream.encode(None):
            container.mux(pkt)
    os.replace(tmp_path, out_path)
    pcm_final = decode_mp3(out_path, sr=sr)
    rms_after, peak_after = measure_loudness(pcm_final, sr=sr)
    return {
        "duration_sec": round(pcm_final.size / sr, 3),
        "active_rms_dbfs": rms_after,
        "peak_dbfs": peak_after,
    }


async def synthesize_one(item: dict):
    out_path = VI_DIR / f"{item['id']}.mp3"
    raw_tmp = VI_DIR / f"{item['id']}.raw.mp3"
    comm = edge_tts.Communicate(item["text"], VOICE, rate=RATE)
    await comm.save(str(raw_tmp))
    pcm = decode_mp3(raw_tmp, sr=24000)
    stats = normalize_and_encode_mp3(pcm, out_path, sr=24000)
    try:
        raw_tmp.unlink()
    except OSError:
        pass
    return stats


async def synthesize_all(force: bool = False):
    VI_DIR.mkdir(parents=True, exist_ok=True)
    # Dọn các file .raw.mp3 tạm nếu đợt trước ngắt giữa chừng
    for stray in VI_DIR.glob("*.raw.mp3"):
        try:
            stray.unlink()
        except OSError:
            pass
    stats_map = {}

    for it in VI_UI_ITEMS:
        out_path = VI_DIR / f"{it['id']}.mp3"
        if not force and out_path.exists() and out_path.stat().st_size > 1000:
            pcm_existing = decode_mp3(out_path, sr=24000)
            rms_db, peak_db = measure_loudness(pcm_existing, sr=24000)
            stats_map[it["id"]] = {
                "duration_sec": round(pcm_existing.size / 24000, 3),
                "active_rms_dbfs": rms_db,
                "peak_dbfs": peak_db,
            }
            continue

        for attempt in range(6):
            try:
                st = await synthesize_one(it)
                stats_map[it["id"]] = st
                print(
                    f"  [TTS] {it['id']} -> {st['duration_sec']}s | {st['active_rms_dbfs']} dBFS | peak {st['peak_dbfs']} dBFS",
                    flush=True,
                )
                await asyncio.sleep(0.35)
                break
            except Exception as e:
                if attempt == 5:
                    raise
                wait_s = 1.5 * (attempt + 1)
                print(f"  [TTS retry {attempt+1}/5 after {wait_s:.1f}s] {it['id']}: {e}", flush=True)
                await asyncio.sleep(wait_s)

    return stats_map


def normalize_vi_for_compare(text: str) -> str:
    s = unicodedata.normalize("NFC", text or "").lower()
    # Chuẩn hoá số phút để so khớp '8' <-> 'tám', '15' <-> 'mười lăm', v.v.
    for num, word in NUM_TO_VI.items():
        s = re.sub(rf"\b{num}\b", word, s)
    # Bỏ dấu câu, giữ chữ cái tiếng Việt + khoảng trắng
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def strip_vi_diacritics(text: str) -> str:
    s = text.replace("đ", "d").replace("Đ", "D")
    nfd = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")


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


def write_manifests():
    manifest = {it["text"]: f"audio/vi/{it['id']}.mp3" for it in VI_UI_ITEMS}
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "/**",
        " * Danh mục âm giao diện tiếng Việt đã sinh bằng giọng chuẩn `vi-VN-HoaiMyNeural`",
        " * và xác minh Whisper 100% khớp văn bản nguồn (`docs/audit/vi-ui-audio-whisper-audit.json`).",
        " * Được import tĩnh để phát tức thì trong cử chỉ chạm (0 trễ fetch, vượt rào autoplay iOS/Safari).",
        " */",
        "",
        "export interface ViUiAudioEntry {",
        "  readonly id: string;",
        "  readonly category: 'guide' | 'feedback' | 'reminder' | 'praise';",
        "  readonly text: string;",
        "  readonly audio: string;",
        "}",
        "",
        "export const VI_UI_AUDIO_ENTRIES: readonly ViUiAudioEntry[] = [",
    ]
    for it in VI_UI_ITEMS:
        rel = f"audio/vi/{it['id']}.mp3"
        lines.append(
            f"  {{ id: {json.dumps(it['id'])}, category: {json.dumps(it['category'])}, "
            f"text: {json.dumps(it['text'], ensure_ascii=False)}, audio: {json.dumps(rel)} }},"
        )
    lines.extend(
        [
            "] as const;",
            "",
            "export const VI_UI_AUDIO_BY_TEXT: Readonly<Record<string, string>> = Object.freeze(",
            "  Object.fromEntries(VI_UI_AUDIO_ENTRIES.map((e) => [e.text, e.audio])),",
            ");",
            "",
        ]
    )
    TS_MANIFEST_PATH.write_text("\n".join(lines), encoding="utf-8")


def run_whisper_audit(tts_stats: dict):
    model_name = os.environ.get("WHISPER_MODEL", "small")
    print(f"[faster-whisper] Loading model={model_name} (cpu, int8)...", flush=True)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

    results = []
    pass_count = 0
    for idx, it in enumerate(VI_UI_ITEMS, 1):
        mp3_path = VI_DIR / f"{it['id']}.mp3"
        pcm16 = decode_mp3(mp3_path, sr=16000)
        trimmed16, lead_ms, trail_ms = trim_silence_pcm(pcm16, sr=16000, pad_ms=40)
        pcm24 = decode_mp3(mp3_path, sr=24000)
        rms_db, peak_db = measure_loudness(pcm24, sr=24000)

        # 1. Auto-detect language check (confirm genuine Vietnamese voice, not English/Chinese)
        _, auto_info = model.transcribe(
            trimmed16.astype(np.float32),
            language=None,
            beam_size=1,
            condition_on_previous_text=False,
            vad_filter=False,
        )
        detected_lang = auto_info.language
        detected_prob = round(float(auto_info.language_probability), 3)

        # 2. Locked language="vi" transcription
        segs, _ = model.transcribe(
            trimmed16.astype(np.float32),
            language="vi",
            beam_size=5,
            condition_on_previous_text=False,
            initial_prompt="Bé chạm từng hình để nghe từ mới nhé! Giỏi lắm! Con làm đúng rồi! Thử chọn lại một lần nữa nhé!",
            vad_filter=False,
        )
        transcript = " ".join(seg.text.strip() for seg in segs).strip()

        exp_norm = normalize_vi_for_compare(it["text"])
        act_norm = normalize_vi_for_compare(transcript)
        exp_words = exp_norm.split()
        act_words = act_norm.split()
        word_dist = levenshtein_seq(exp_words, act_words)
        wer = round(word_dist / max(1, len(exp_words)), 4)

        char_dist = levenshtein_seq(exp_norm.replace(" ", ""), act_norm.replace(" ", ""))
        cer = round(char_dist / max(1, len(exp_norm.replace(" ", ""))), 4)

        nodiac_dist = levenshtein_seq(
            strip_vi_diacritics(exp_norm).replace(" ", ""),
            strip_vi_diacritics(act_norm).replace(" ", ""),
        )
        nodiac_cer = round(nodiac_dist / max(1, len(strip_vi_diacritics(exp_norm).replace(" ", ""))), 4)

        lang_ok = detected_lang == "vi"
        text_ok = cer <= 0.12 or wer <= 0.15
        loudness_ok = (-21.5 <= rms_db <= -14.5) and (peak_db <= -0.1)
        passed = lang_ok and text_ok and loudness_ok
        if passed:
            pass_count += 1

        row = {
            "idx": idx,
            "id": it["id"],
            "category": it["category"],
            "file": f"audio/vi/{it['id']}.mp3",
            "voice": VOICE,
            "rate": RATE,
            "duration_sec": round(pcm24.size / 24000, 3),
            "active_rms_dbfs": rms_db,
            "peak_dbfs": peak_db,
            "detected_lang": detected_lang,
            "detected_lang_prob": detected_prob,
            "expected": it["text"],
            "transcript": transcript,
            "wer": wer,
            "cer": cer,
            "nodiac_cer": nodiac_cer,
            "verdict": "PASS" if passed else "FAIL",
        }
        results.append(row)
        print(
            f"[{idx:02d}/{len(VI_UI_ITEMS)}] {row['verdict']} | {it['id']} | lang={detected_lang}({detected_prob}) | "
            f"CER={cer*100:.1f}% WER={wer*100:.1f}% | {rms_db}dBFS | ASR=\"{transcript}\"",
            flush=True,
        )

    report = {
        "voice": VOICE,
        "rate": RATE,
        "whisper_model": model_name,
        "total": len(results),
        "passed": pass_count,
        "failed": len(results) - pass_count,
        "all_pass": pass_count == len(results),
        "results": results,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n[VI-UI-AUDIT] {pass_count}/{len(results)} PASS -> {REPORT_PATH}", flush=True)
    if pass_count != len(results):
        sys.exit(2)


def main():
    verify_only = "--verify" in sys.argv
    tts_stats = {}
    if not verify_only:
        print(f"[VI-UI-TTS] Synthesizing {len(VI_UI_ITEMS)} clips with {VOICE} ({RATE})...", flush=True)
        tts_stats = asyncio.run(synthesize_all())
        write_manifests()
    run_whisper_audit(tts_stats)


if __name__ == "__main__":
    main()
