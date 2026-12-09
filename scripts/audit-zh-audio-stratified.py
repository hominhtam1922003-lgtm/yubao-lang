import json
import math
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
SEED = 20261209

STRATA = [
    ("stage-1", ["content/stage-1/words.json"], 6, 6),
    ("stage-2", ["content/stage-2/words.json"], 5, 5),
    ("stage-3", ["content/stage-3/words.json"], 5, 5),
    ("stage-4", ["content/stage-4/words.json"], 4, 4),
    ("bct", [f"content/tracks/bct/stage-{s}/words.json" for s in (1, 2, 3, 4)], 4, 4),
    ("nang-cao", [f"content/tracks/nang-cao/stage-{s}/words.json" for s in (1, 2, 3, 4)], 4, 4),
]

CJK_RE = re.compile(r"[\u4e00-\u9fff]+")


def only_cjk(s: str) -> str:
    return "".join(CJK_RE.findall(str(s or "")))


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


def batch_measure_node(rel_paths):
    js = f"""
import {{ auditSingleMp3Tone3, decodeMp3ToFloat32Pcm }} from './scripts/audit-zh-tone3-f0.mjs';
import {{ measurePcmLoudness }} from './scripts/audio-qa-gate.mjs';
import {{ pinyin }} from 'pinyin-pro';
const items = {json.dumps(rel_paths)};
const ff = {json.dumps(FFMPEG)};
const out = {{}};
for (const it of items) {{
  const pcm = decodeMp3ToFloat32Pcm(it.abs, ff);
  const loud = measurePcmLoudness(pcm, 24000);
  const f0 = auditSingleMp3Tone3(it.abs, 224.5, ff);
  const expPy = pinyin(it.expectedCjk, {{ toneType: 'none', type: 'array' }}).map(s => s.toLowerCase());
  const asrPy = pinyin(it.asrCjk, {{ toneType: 'none', type: 'array' }}).map(s => s.toLowerCase());
  out[it.audio] = {{ loud, durSec: Number((pcm.length/24000).toFixed(3)), f0, expPy, asrPy }};
}}
console.log(JSON.stringify(out));
"""
    raw = subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=str(REPO), text=True)
    return json.loads(raw.strip())


def char_lcs(a, b):
    m, n = len(a), len(b)
    if m == 0 or n == 0:
        return 0
    dp = [0] * (n + 1)
    for x in a:
        prev = 0
        for j, y in enumerate(b, 1):
            cur = dp[j]
            dp[j] = prev + 1 if x == y else max(dp[j], dp[j - 1])
            prev = cur
    return dp[n]


def main():
    rng = random.Random(SEED)
    sampled = []
    stratum_totals = {}

    for name, files, n_words, n_ex in STRATA:
        word_pool = []
        ex_pool = []
        for rel in files:
            arr = json.loads((REPO / rel).read_text(encoding="utf-8"))
            for w in arr:
                if w.get("audio") and (REPO / "public" / w["audio"]).exists():
                    hz = only_cjk(w.get("hanzi", ""))
                    if len(hz) >= 2:  # multi-char words for reliable ASR + single-char covered by YL-046/DT2-016
                        word_pool.append({
                            "stratum": name,
                            "kind": "word",
                            "id": w["id"],
                            "hanzi": w["hanzi"],
                            "pinyin": w.get("pinyin", ""),
                            "audio": w["audio"],
                            "sourceFile": rel,
                        })
                for idx, ex in enumerate(w.get("examples") or []):
                    if ex.get("audio") and (REPO / "public" / ex["audio"]).exists():
                        hz = only_cjk(ex.get("hanzi", ""))
                        if len(hz) >= 4:
                            ex_pool.append({
                                "stratum": name,
                                "kind": "example",
                                "id": f"{w['id']}#ex{idx}",
                                "hanzi": ex["hanzi"],
                                "pinyin": ex.get("pinyin", ""),
                                "audio": ex["audio"],
                                "sourceFile": rel,
                            })
        # Deduplicate by audio path
        seen = set()
        wp = [x for x in word_pool if not (x["audio"] in seen or seen.add(x["audio"]))]
        ep = [x for x in ex_pool if not (x["audio"] in seen or seen.add(x["audio"]))]
        stratum_totals[name] = {"wordPool": len(wp), "examplePool": len(ep)}
        sampled.extend(rng.sample(wp, min(n_words, len(wp))))
        sampled.extend(rng.sample(ep, min(n_ex, len(ep))))

    print(f"Stratified sample size: {len(sampled)} files across {len(STRATA)} strata (seed={SEED})")
    model = WhisperModel("small", device="cpu", compute_type="int8")

    node_inputs = []
    for item in sampled:
        abs_mp3 = REPO / "public" / item["audio"]
        sr, s = decode_16k(abs_mp3)
        nz = np.where(np.abs(s) > 10 ** (-42 / 20.0))[0]
        trimmed = s[max(0, nz[0] - int(0.08 * sr)):min(len(s), nz[-1] + int(0.08 * sr))] if len(nz) else s
        segs, _ = model.transcribe(trimmed.astype(np.float32), language="zh", beam_size=5, vad_filter=False)
        asr = "".join(x.text for x in segs).strip()
        item["asr"] = asr
        item["expectedCjk"] = only_cjk(item["hanzi"])
        item["asrCjk"] = only_cjk(asr)
        node_inputs.append({
            "audio": item["audio"],
            "abs": str(abs_mp3),
            "expectedCjk": item["expectedCjk"],
            "asrCjk": item["asrCjk"],
        })

    node_metrics = batch_measure_node(node_inputs)
    results = []
    by_stratum = {}
    failures = []

    for item in sampled:
        nm = node_metrics[item["audio"]]
        exp_py = nm["expPy"]
        asr_py = nm["asrPy"]
        lcs_py = char_lcs(exp_py, asr_py)
        py_sim = round(lcs_py / max(1, len(exp_py)), 3)
        loud = nm["loud"]
        loud_ok = (-21.5 <= loud["activeRmsDbfs"] <= -15.5) and (loud["peakDbfs"] <= -0.2)
        asr_ok = py_sim >= 0.75
        passed = asr_ok and loud_ok
        rec = {
            "stratum": item["stratum"],
            "kind": item["kind"],
            "id": item["id"],
            "hanzi": item["hanzi"],
            "audio": item["audio"],
            "asr": item["asr"],
            "pinyinSimilarity": py_sim,
            "asrOk": asr_ok,
            "loudness": {
                "activeRmsDbfs": loud["activeRmsDbfs"],
                "peakDbfs": loud["peakDbfs"],
                "durationSec": nm["durSec"],
                "loudOk": loud_ok,
            },
            "f0": {
                "f0MedHz": nm["f0"]["f0MedHz"],
                "voicedFrames": nm["f0"]["voicedFrames"],
            },
            "verdict": "PASS" if passed else "FAIL",
        }
        results.append(rec)
        st = by_stratum.setdefault(item["stratum"], {"checked": 0, "passed": 0, "failed": 0})
        st["checked"] += 1
        if passed:
            st["passed"] += 1
        else:
            st["failed"] += 1
            failures.append(rec)
            print(f"  [FAIL] {rec['stratum']:8s} {rec['kind']:7s} {rec['id']:14s} hanzi={rec['hanzi']!r} asr={rec['asr']!r} pySim={py_sim} rms={loud['activeRmsDbfs']} peak={loud['peakDbfs']}")

    pass_count = sum(1 for r in results if r["verdict"] == "PASS")
    pass_rate = round(100.0 * pass_count / max(1, len(results)), 2)
    report = {
        "audit": "C-2 Stage-Stratified ZH Audio Whisper+F0+Loudness Audit",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "seed": SEED,
        "whisperModel": "faster-whisper small (language='zh', silence-trimmed)",
        "summary": {
            "totalSampled": len(results),
            "passed": pass_count,
            "failed": len(failures),
            "passRatePct": pass_rate,
        },
        "byStratum": by_stratum,
        "stratumPools": stratum_totals,
        "failures": failures,
        "results": results,
    }
    out_path = REPO / "docs/audit/zh-audio-stratified-audit.json"
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nSUMMARY: {pass_count}/{len(results)} PASS ({pass_rate}%), {len(failures)} FAIL")
    print("By stratum:", by_stratum)


if __name__ == "__main__":
    main()
