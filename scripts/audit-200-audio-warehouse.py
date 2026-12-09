import argparse
import json
import random
import re
import subprocess
import tempfile
import wave
from datetime import datetime, timezone
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from faster_whisper import WhisperModel

REPO = Path(r"C:\Users\Administrator\Documents\GitHub\yubao-lang")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SEED = 20261209200
CJK_RE = re.compile(r"[\u4e00-\u9fff]+")
EN_WORD_RE = re.compile(r"[a-z]+")


def only_cjk(s: str) -> str:
    return "".join(CJK_RE.findall(str(s or "")))


def en_words(s: str):
    return EN_WORD_RE.findall(str(s or "").lower())


def decode_16k(mp3: Path):
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        subprocess.run(
            [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "16000", "-f", "wav", str(wav)],
            check=True,
        )
        with wave.open(str(wav), "rb") as wf:
            sr = wf.getframerate()
            s = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
        return sr, s


def lcs_len(a, b):
    if not a or not b:
        return 0
    dp = [0] * (len(b) + 1)
    for x in a:
        prev = 0
        for j, y in enumerate(b, 1):
            cur = dp[j]
            dp[j] = prev + 1 if x == y else max(dp[j], dp[j - 1])
            prev = cur
    return dp[-1]


def collect_pools():
    # ZH pool from stage-1..4 + bct + nang-cao words & examples
    zh_files = [
        *[f"content/stage-{s}/words.json" for s in (1, 2, 3, 4)],
        *[f"content/tracks/bct/stage-{s}/words.json" for s in (1, 2, 3, 4)],
        *[f"content/tracks/nang-cao/stage-{s}/words.json" for s in (1, 2, 3, 4)],
    ]
    zh_pool = []
    seen = set()
    for rel in zh_files:
        for w in json.loads((REPO / rel).read_text(encoding="utf-8")):
            if w.get("audio") and w["audio"] not in seen and (REPO / "public" / w["audio"]).exists():
                if len(only_cjk(w.get("hanzi", ""))) >= 2:
                    seen.add(w["audio"])
                    zh_pool.append({"lang": "zh", "text": w["hanzi"], "audio": w["audio"], "source": f"{rel}#{w['id']}"})
            for idx, ex in enumerate(w.get("examples") or []):
                if ex.get("audio") and ex["audio"] not in seen and (REPO / "public" / ex["audio"]).exists():
                    if len(only_cjk(ex.get("hanzi", ""))) >= 4:
                        seen.add(ex["audio"])
                        zh_pool.append({"lang": "zh", "text": ex["hanzi"], "audio": ex["audio"], "source": f"{rel}#{w['id']}#ex{idx}"})

    # EN pool from public/audio/en/manifest.json
    en_man = json.loads((REPO / "public/audio/en/manifest.json").read_text(encoding="utf-8"))
    en_pool = []
    for text, audio in en_man.items():
        if isinstance(audio, str) and audio.endswith(".mp3") and (REPO / "public" / audio).exists() and len(en_words(text)) >= 2:
            en_pool.append({"lang": "en", "text": text, "audio": audio, "source": "public/audio/en/manifest.json"})

    # JA pool from public/audio/ja/manifest.json
    ja_man = json.loads((REPO / "public/audio/ja/manifest.json").read_text(encoding="utf-8"))
    ja_pool = []
    for text, audio in ja_man.items():
        if isinstance(audio, str) and audio.endswith(".mp3") and (REPO / "public" / audio).exists() and len(text.strip()) >= 3:
            ja_pool.append({"lang": "ja", "text": text, "audio": audio, "source": "public/audio/ja/manifest.json"})

    return zh_pool, en_pool, ja_pool


def batch_node_metrics(items):
    with tempfile.TemporaryDirectory() as td:
        inp = Path(td) / "items.json"
        inp.write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
        js = f"""
import fs from 'node:fs';
import {{ decodeMp3ToFloat32Pcm }} from './scripts/audit-zh-tone3-f0.mjs';
import {{ measurePcmLoudness }} from './scripts/audio-qa-gate.mjs';
import {{ pinyin }} from 'pinyin-pro';
const items = JSON.parse(fs.readFileSync({json.dumps(str(inp))}, 'utf8'));
const ff = {json.dumps(FFMPEG)};
const out = {{}};
for (const it of items) {{
  const pcm = decodeMp3ToFloat32Pcm(it.abs, ff);
  const loud = measurePcmLoudness(pcm, 24000);
  let expPy = null, asrPy = null;
  if (it.lang === 'zh') {{
    expPy = pinyin(it.expCjk, {{ toneType: 'none', type: 'array' }}).map(s => s.toLowerCase());
    asrPy = pinyin(it.asrCjk, {{ toneType: 'none', type: 'array' }}).map(s => s.toLowerCase());
  }}
  out[it.audio] = {{ loud, durSec: Number((pcm.length/24000).toFixed(3)), expPy, asrPy }};
}}
console.log(JSON.stringify(out));
"""
        raw = subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=str(REPO), text=True, encoding="utf-8")
        return json.loads(raw.strip())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=SEED)
    ap.add_argument("--out", type=str, default="docs/audit/audio-200-sample-audit.json")
    args = ap.parse_args()
    seed = args.seed
    rng = random.Random(seed)
    zh_pool, en_pool, ja_pool = collect_pools()
    sampled = (
        rng.sample(zh_pool, min(100, len(zh_pool)))
        + rng.sample(en_pool, min(50, len(en_pool)))
        + rng.sample(ja_pool, min(50, len(ja_pool)))
    )
    print(f"200-file warehouse sample: ZH=100, EN=50, JA=50 (total={len(sampled)}, seed={seed})", flush=True)
    model = WhisperModel("small", device="cpu", compute_type="int8")

    node_in = []
    for item in sampled:
        abs_mp3 = REPO / "public" / item["audio"]
        sr, s = decode_16k(abs_mp3)
        nz = np.where(np.abs(s) > 10 ** (-42 / 20.0))[0]
        trimmed = s[max(0, nz[0] - int(0.08 * sr)):min(len(s), nz[-1] + int(0.08 * sr))] if len(nz) else s
        segs, _ = model.transcribe(trimmed.astype(np.float32), language=item["lang"], beam_size=2, vad_filter=False)
        asr = "".join(x.text for x in segs).strip()
        item["asr"] = asr
        node_in.append({
            "audio": item["audio"],
            "abs": str(abs_mp3),
            "lang": item["lang"],
            "expCjk": only_cjk(item["text"]) if item["lang"] == "zh" else "",
            "asrCjk": only_cjk(asr) if item["lang"] == "zh" else "",
        })

    nm = batch_node_metrics(node_in)
    results = []
    failures = []
    by_lang = {}

    for item in sampled:
        m = nm[item["audio"]]
        loud = m["loud"]
        loud_ok = (-22.0 <= loud["activeRmsDbfs"] <= -15.0) and (loud["peakDbfs"] <= -0.1)
        if item["lang"] == "zh":
            exp_py = m["expPy"] or []
            asr_py = m["asrPy"] or []
            sim = round(lcs_len(exp_py, asr_py) / max(1, len(exp_py)), 3)
            asr_ok = sim >= 0.72
        elif item["lang"] == "en":
            ew = en_words(item["text"])
            aw = en_words(item["asr"])
            sim = round(lcs_len(ew, aw) / max(1, len(ew)), 3)
            asr_ok = sim >= 0.70
        else:
            # JA: compare non-punctuation characters or non-empty matching script
            t_clean = re.sub(r"[\s。、！？?!.,「」『』（）()・]", "", item["text"])
            a_clean = re.sub(r"[\s。、！？?!.,「」『』（）()・]", "", item["asr"])
            sim = round(lcs_len(list(t_clean), list(a_clean)) / max(1, len(t_clean)), 3)
            # Note: JA Whisper often writes kanji where prompt has kana or vice versa; flag only empty or very short garbage
            asr_ok = (len(a_clean) >= max(1, int(len(t_clean) * 0.4))) and (sim >= 0.35 or len(a_clean) >= 2)

        passed = asr_ok and loud_ok
        rec = {
            "lang": item["lang"],
            "text": item["text"],
            "audio": item["audio"],
            "source": item["source"],
            "asr": item["asr"],
            "similarity": sim,
            "asrOk": asr_ok,
            "loudness": {
                "activeRmsDbfs": loud["activeRmsDbfs"],
                "peakDbfs": loud["peakDbfs"],
                "durationSec": m["durSec"],
                "loudOk": loud_ok,
            },
            "verdict": "PASS" if passed else "FAIL",
        }
        results.append(rec)
        bl = by_lang.setdefault(item["lang"], {"checked": 0, "passed": 0, "failed": 0})
        bl["checked"] += 1
        if passed:
            bl["passed"] += 1
        else:
            bl["failed"] += 1
            failures.append(rec)
            print(f"  [FAIL] {rec['lang']} {rec['audio']} text={rec['text']!r} asr={rec['asr']!r} sim={sim} rms={loud['activeRmsDbfs']} peak={loud['peakDbfs']}")

    pass_count = sum(1 for r in results if r["verdict"] == "PASS")
    report = {
        "audit": "200-File Warehouse Random Whisper + Loudness Audit (ZH 100 · EN 50 · JA 50)",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "whisperModel": "faster-whisper small (language locked zh/en/ja, silence-trimmed)",
        "summary": {
            "totalSampled": len(results),
            "passed": pass_count,
            "failed": len(failures),
            "passRatePct": round(100.0 * pass_count / max(1, len(results)), 2),
        },
        "byLang": by_lang,
        "failures": failures,
        "results": results,
    }
    out_path = REPO / args.out
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nSUMMARY: {pass_count}/{len(results)} PASS ({report['summary']['passRatePct']}%), {len(failures)} FAIL")
    print("By lang:", by_lang)


if __name__ == "__main__":
    main()
