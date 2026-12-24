#!/usr/bin/env python3
"""
Microsoft Edge Neural TTS Tier-1 Single-Character / Single-Word Generator
(`scripts/microsoft-t1-tts-runner.py`)

- Regenerates ONLY Tier 1 (`t === 1`) single characters/words across ALL 8 languages
  using Microsoft Edge Neural TTS at native studio rate `-28%` (~0.70x clear articulation).
- Preserves ALL Tier 2, 3, 4 (`t >= 2`) multi-character/phrase MP3s synthesized by Speechify 10-key.
- Gentle ffmpeg-static trim preserves 120ms natural head + 280ms natural ending tail (never clips!).
- Tags updated Tier 1 `atom.a` URLs with `?v=ms70` (cache-bust + native 0.70x playback scaling).
- Fully resumable via checkpoint file so interrupted runs continue instantly.
"""

import asyncio
import hashlib
import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import edge_tts

ROOT = Path(os.getcwd())
DATA_DIR = ROOT / "public" / "data"
AUDIO_ROOT = ROOT / "public" / "audio"
CHECKPOINT_PATH = ROOT / "scripts" / ".ms-t1-checkpoint.json"

VOICES = {
    "zh": "zh-CN-XiaoxiaoNeural",
    "en": "en-US-AvaNeural",
    "en-AU": "en-AU-NatashaNeural",
    "ja": "ja-JP-NanamiNeural",
    "ko": "ko-KR-SunHiNeural",
    "th": "th-TH-NiwatNeural",
    "de": "de-DE-TanjaNeural",
    "fr": "fr-FR-YvetteNeural",
}

FALLBACK_VOICES = {
    "zh": "zh-CN-XiaoyiNeural",
    "en": "en-US-EmmaNeural",
    "en-AU": "en-AU-WilliamMultilingualNeural",
    "ja": "ja-JP-KeitaNeural",
    "ko": "ko-KR-InJoonNeural",
    "th": "th-TH-PremwadeeNeural",
    "de": "de-DE-ChristophNeural",
    "fr": "fr-FR-YvesNeural",
}

RATE = "-28%"
GENTLE_TRIM_AF = (
    "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-40dB:start_silence=0.12,"
    "areverse,"
    "silenceremove=start_periods=1:start_duration=0.03:start_threshold=-40dB:start_silence=0.28,"
    "areverse"
)


def resolve_ffmpeg() -> str:
    out = subprocess.check_output(
        ["node", "-e", "console.log(require('ffmpeg-static'))"],
        cwd=str(ROOT),
        text=True,
    ).strip()
    return out


def clean_text(raw: str, lang: str) -> str:
    txt = str(raw or "").replace("‿", " ").strip()
    if lang == "zh" and len(txt) == 1:
        return txt
    return txt


def is_valid_mp3(path: Path) -> bool:
    if not path.exists():
        return False
    size = path.stat().st_size
    if size < 900:
        return False
    with open(path, "rb") as f:
        hdr = f.read(3)
    return (hdr[:3] == b"ID3") or (len(hdr) >= 2 and hdr[0] == 0xFF and (hdr[1] & 0xE0) == 0xE0)


def trim_mp3_sync(ffmpeg_path: str, mp3_path: Path) -> bool:
    tmp = mp3_path.with_suffix(".mstmp.mp3")
    try:
        subprocess.run(
            [
                ffmpeg_path,
                "-y",
                "-v",
                "error",
                "-i",
                str(mp3_path),
                "-af",
                GENTLE_TRIM_AF,
                "-c:a",
                "libmp3lame",
                "-b:a",
                "64k",
                str(tmp),
            ],
            check=True,
            timeout=15,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if is_valid_mp3(tmp) and tmp.stat().st_size >= 2400:
            os.replace(tmp, mp3_path)
            return True
        if tmp.exists():
            tmp.unlink()
        return is_valid_mp3(mp3_path)
    except Exception:
        if tmp.exists():
            try:
                tmp.unlink()
            except Exception:
                pass
        return is_valid_mp3(mp3_path)


def collect_tier1_jobs():
    """Collects ALL Tier 1 (t === 1) atoms across all 8 languages in strict Ring 1 -> N priority order."""
    corpora = {}
    buckets = {}
    for lang in VOICES:
        p = DATA_DIR / f"{lang}-world-compiled.json"
        if not p.exists():
            continue
        with open(p, "r", encoding="utf-8") as f:
            c = json.load(f)
        corpora[lang] = (p, c)

        ordered_ids = []
        seen = set()
        for lesson in c.get("lessons", []):
            if lesson.get("t") != 1:
                continue
            for aid in lesson.get("w", []):
                if aid not in seen and aid in c.get("atoms", {}):
                    seen.add(aid)
                    ordered_ids.append(aid)
        for aid, atom in c.get("atoms", {}).items():
            if atom.get("t") == 1 and aid not in seen:
                seen.add(aid)
                ordered_ids.append(aid)

        lang_jobs = []
        for aid in ordered_ids:
            atom = c["atoms"][aid]
            rel = str(atom.get("a", "")).split("?")[0]
            if not rel or not rel.startswith("/audio/"):
                h = hashlib.sha256(f"ms-t1|{lang}|{aid}".encode("utf-8")).hexdigest()[:20]
                rel = f"/audio/v1/{lang}/{h}.mp3"
            out_path = ROOT / "public" / rel.lstrip("/")
            lang_jobs.append(
                {
                    "lang": lang,
                    "atom_id": aid,
                    "text": clean_text(aid, lang),
                    "voice": VOICES[lang],
                    "rel": rel,
                    "out_path": out_path,
                }
            )
        buckets[lang] = lang_jobs

    # Round-robin across all 8 languages so every book's early Tier 1 lessons finish first
    interleaved = []
    max_len = max((len(v) for v in buckets.values()), default=0)
    for idx in range(max_len):
        for lang in VOICES:
            b = buckets.get(lang, [])
            if idx < len(b):
                interleaved.append(b[idx])
    return corpora, interleaved


def load_checkpoint() -> set:
    if not CHECKPOINT_PATH.exists():
        return set()
    try:
        with open(CHECKPOINT_PATH, "r", encoding="utf-8") as f:
            return set(json.load(f))
    except Exception:
        return set()


def save_checkpoint(done_set: set):
    data = json.dumps(sorted(done_set))
    tmp = CHECKPOINT_PATH.with_suffix(".tmp")
    for attempt in range(5):
        try:
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(data)
            os.replace(tmp, CHECKPOINT_PATH)
            return
        except PermissionError:
            time.sleep(0.1 * (attempt + 1))
    try:
        with open(CHECKPOINT_PATH, "w", encoding="utf-8") as f:
            f.write(data)
    except Exception:
        pass


def patch_corpora_and_manifest(corpora, done_set: set):
    updated_counts = {}
    for lang, (p, c) in corpora.items():
        cnt = 0
        for aid, atom in c.get("atoms", {}).items():
            if atom.get("t") != 1:
                continue
            rel = str(atom.get("a", "")).split("?")[0]
            key = f"{lang}|{aid}"
            if key in done_set and rel:
                new_a = f"{rel}?v=ms70"
                if atom.get("a") != new_a:
                    atom["a"] = new_a
                    cnt += 1
        updated_counts[lang] = cnt
        with open(p, "w", encoding="utf-8") as f:
            json.dump(c, f, ensure_ascii=False, separators=(",", ":"))
    subprocess.run(["node", "scripts/generate-library-manifest.mjs"], cwd=str(ROOT), check=True)
    return updated_counts


async def run():
    conc = 16
    limit = 0
    for arg in sys.argv[1:]:
        if arg.startswith("--conc="):
            conc = max(2, min(32, int(arg.split("=")[1])))
        elif arg.startswith("--limit="):
            limit = int(arg.split("=")[1])

    ffmpeg_path = resolve_ffmpeg()
    corpora, all_jobs = collect_tier1_jobs()
    done_set = load_checkpoint()

    todo = [j for j in all_jobs if f"{j['lang']}|{j['atom_id']}" not in done_set]
    if limit > 0:
        todo = todo[:limit]

    print(
        f"[MS-T1] Total Tier-1 across 8 langs: {len(all_jobs)} | Already done: {len(done_set)} | To synth: {len(todo)} | conc={conc}",
        flush=True,
    )
    if not todo:
        counts = patch_corpora_and_manifest(corpora, done_set)
        print(f"[MS-T1] All done! Patched corpora: {counts}", flush=True)
        return

    sem = asyncio.Semaphore(conc)
    pool = ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4))
    loop = asyncio.get_running_loop()

    ok_count = 0
    fail_list = []
    t0 = time.time()
    last_save = t0

    async def worker(job):
        nonlocal ok_count, last_save
        key = f"{job['lang']}|{job['atom_id']}"
        out_path: Path = job["out_path"]
        out_path.parent.mkdir(parents=True, exist_ok=True)
        raw_tmp = out_path.with_suffix(".msraw.mp3")

        async with sem:
            for attempt in range(5):
                try:
                    voice_use = job["voice"] if attempt < 3 else FALLBACK_VOICES.get(job["lang"], job["voice"])
                    comm = edge_tts.Communicate(job["text"], voice_use, rate=RATE)
                    await comm.save(str(raw_tmp))
                    if is_valid_mp3(raw_tmp):
                        os.replace(raw_tmp, out_path)
                        await loop.run_in_executor(pool, trim_mp3_sync, ffmpeg_path, out_path)
                        done_set.add(key)
                        ok_count += 1
                        now = time.time()
                        if ok_count % 250 == 0 or (now - last_save > 25):
                            last_save = now
                            save_checkpoint(done_set)
                            rate_s = ok_count / max(0.1, now - t0)
                            eta = (len(todo) - ok_count) / max(0.1, rate_s)
                            print(
                                f"[MS-T1] {ok_count}/{len(todo)} ({len(done_set)}/{len(all_jobs)}) | {rate_s:.1f}/s | ETA {eta/60:.1f}m | fails={len(fail_list)}",
                                flush=True,
                            )
                        return
                except Exception:
                    if raw_tmp.exists():
                        try:
                            raw_tmp.unlink()
                        except Exception:
                            pass
                    await asyncio.sleep(0.6 * (attempt + 1))
            fail_list.append(key)

    # Process in waves of 800 so memory & socket reuse stay rock solid
    wave_size = 800
    for i in range(0, len(todo), wave_size):
        chunk = todo[i : i + wave_size]
        await asyncio.gather(*(worker(j) for j in chunk))
        save_checkpoint(done_set)

    # Retry failed jobs once with lower concurrency
    if fail_list:
        print(f"[MS-T1] Retrying {len(fail_list)} transient failures at conc=4...", flush=True)
        fail_set = set(fail_list)
        fail_list.clear()
        sem = asyncio.Semaphore(4)
        retry_jobs = [j for j in todo if f"{j['lang']}|{j['atom_id']}" in fail_set]
        await asyncio.gather(*(worker(j) for j in retry_jobs))
        save_checkpoint(done_set)

    pool.shutdown(wait=True)
    counts = patch_corpora_and_manifest(corpora, done_set)
    elapsed = time.time() - t0
    print(
        f"[MS-T1] COMPLETE in {elapsed/60:.1f}m | ok={ok_count} | remaining_fails={len(fail_list)} | total_done={len(done_set)}/{len(all_jobs)} | patched={counts}",
        flush=True,
    )


if __name__ == "__main__":
    asyncio.run(run())
