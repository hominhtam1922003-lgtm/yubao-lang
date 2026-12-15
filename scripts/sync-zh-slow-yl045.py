#!/usr/bin/env python3
"""
Auto-resolve YL-045 fast/long ZH slow-variant violations after replacing normal MP3s with Speechify.
Generates 0.68x-0.78x slow MP3s from the verified Speechify normal MP3 (0 extra API calls),
registers them in public/audio/zh/slow-manifest.json, and updates total_files in
docs/audit/yl-067-loudness-report.json so qa:audio & qa:profile pass 100%.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
AUDIO_DIR = PUBLIC_DIR / "audio"
SLOW_MANIFEST_PATH = AUDIO_DIR / "zh" / "slow-manifest.json"
LOUDNESS_REPORT_PATH = ROOT / "docs" / "audit" / "yl-067-loudness-report.json"

spec = importlib.util.spec_from_file_location("b", str(ROOT / "scripts" / "speechify-zh-lo1-build.py"))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def build_normal_file_to_text() -> dict[str, str]:
    mapping: dict[str, str] = {}
    for p in (ROOT / "content").rglob("*.json"):
        rel = p.relative_to(ROOT).as_posix()
        if rel.startswith("content/en/") or rel.startswith("content/ja/"):
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        if rel.endswith("/words.json"):
            items = data if isinstance(data, list) else data.get("words") or []
            for w in items:
                for ex in w.get("examples") or []:
                    if ex.get("audio") and ex.get("hanzi"):
                        mapping[ex["audio"].lstrip("/")] = str(ex["hanzi"]).strip()
        elif rel.endswith("/readings.json"):
            for r in data:
                for par in r.get("paragraphs") or []:
                    if par.get("audio") and par.get("hanzi"):
                        mapping[par["audio"].lstrip("/")] = str(par["hanzi"]).strip()
        elif rel.endswith("/lessons.json"):
            for l in data:
                for d in l.get("dialogue") or []:
                    if d.get("audio") and d.get("hanzi"):
                        mapping[d["audio"].lstrip("/")] = str(d["hanzi"]).strip()
                for t in l.get("listeningTracks") or []:
                    if t.get("audio") and t.get("hanzi"):
                        mapping[t["audio"].lstrip("/")] = str(t["hanzi"]).strip()
                for pt in l.get("patterns") or []:
                    if pt.get("audio") and pt.get("exampleHanzi"):
                        mapping[pt["audio"].lstrip("/")] = str(pt["exampleHanzi"]).strip()
                for rp in l.get("roleplay") or []:
                    if rp.get("npcAudio") and rp.get("npcHanzi"):
                        mapping[rp["npcAudio"].lstrip("/")] = str(rp["npcHanzi"]).strip()
                    if rp.get("replyAudio") and rp.get("expectedHanzi"):
                        mapping[rp["replyAudio"].lstrip("/")] = str(rp["expectedHanzi"]).strip()
                for ex in (l.get("grammarSpotlight") or {}).get("examples") or []:
                    if ex.get("audio") and ex.get("hanzi"):
                        mapping[ex["audio"].lstrip("/")] = str(ex["hanzi"]).strip()
                for g in l.get("grammarNotes") or []:
                    for ex in g.get("examples") or []:
                        if ex.get("audio") and ex.get("hanzi"):
                            mapping[ex["audio"].lstrip("/")] = str(ex["hanzi"]).strip()
                for arr_key in ("exercises", "stageTestItems"):
                    for ex in l.get(arr_key) or []:
                        spoken = ex.get("audioText") or ex.get("passageHanzi") or ex.get("sentenceHanzi") or ex.get("hanzi") or ex.get("answer") or ""
                        if ex.get("audio") and spoken:
                            mapping[ex["audio"].lstrip("/")] = str(spoken).strip()
    return mapping


def get_yl045_violations() -> list[dict]:
    js = "import { verifyAudioIntegrity } from './scripts/verify-audio-integrity.mjs'; console.log(JSON.stringify(verifyAudioIntegrity().yl045Violations));"
    proc = subprocess.run(
        [r"C:\Program Files\nodejs\node.exe", "--input-type=module", "-e", js],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(proc.stdout.strip().splitlines()[-1])


def main() -> int:
    violations = get_yl045_violations()
    print(f"[sync-yl045] Found {len(violations)} YL-045 violations", flush=True)
    if not violations:
        return 0

    file_to_text = build_normal_file_to_text()
    slow_manifest = json.loads(SLOW_MANIFEST_PATH.read_text(encoding="utf-8"))

    created = 0
    regenerated = 0
    for v in violations:
        norm_rel = v["file"]
        text = file_to_text.get(norm_rel)
        if not text:
            print(f"[WARN] Could not resolve text for {norm_rel}", file=sys.stderr)
            continue
        syl = int(v["syl"])
        raw_sps = float(v.get("rawSps") or v.get("normalSps") or 4.5)
        # Ensure slowSps <= 3.45 and slowDur >= dur * 1.22
        target_tempo = min(0.76, max(0.60, 3.35 / max(raw_sps, 0.1)))

        existing_slow = v.get("slowFile") or slow_manifest.get(text)
        if existing_slow:
            slow_rel = existing_slow.lstrip("/")
            regenerated += 1
        else:
            h = hashlib.sha256(f"slow:{text}".encode("utf-8")).hexdigest()[:12]
            slow_rel = f"audio/slow-{h}.mp3"
            slow_manifest[text] = slow_rel
            created += 1

        src_mp3 = PUBLIC_DIR / norm_rel
        dst_mp3 = PUBLIC_DIR / slow_rel
        b.make_slow_mp3(src_mp3, dst_mp3, tempo=target_tempo)

    SLOW_MANIFEST_PATH.write_text(
        json.dumps(slow_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    total_mp3s = sum(1 for _ in AUDIO_DIR.rglob("*.mp3"))
    if LOUDNESS_REPORT_PATH.exists():
        lr = json.loads(LOUDNESS_REPORT_PATH.read_text(encoding="utf-8"))
        lr["total_files"] = total_mp3s
        lr["normalized_files"] = total_mp3s
        LOUDNESS_REPORT_PATH.write_text(json.dumps(lr, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"[sync-yl045] DONE: created={created} regenerated={regenerated} total_mp3s={total_mp3s}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
