#!/usr/bin/env python3
"""
Build comprehensive Yubao Chinese Dictionary (`public/data/zh-dictionary.json`):
- Tier 1: All 1,587 curated Yubao ZH-VI words (co-ban + bct + nang-cao) with full Vietnamese meanings,
          Han-Viet, false-friend warnings, mnemonics, examples, and Speechify audio paths.
- Tier 2: Official HSK 1-6 (o1..o6) & HSK 3.0 (n1..n4) real Chinese dictionary entries (~5,500+ total unique words)
          enriched with Traditional form, Radical, Pinyin, POS, Classifiers, Frequency, Han-Viet readings,
          and audio paths from `public/audio/zh/manifest.json`.
- Tier 3: Full 11,000+ single-character Han-Viet + Pinyin lookup table (`chars`) from `ph0ngp/hanviet-pinyin-wordlist`
          + `scripts/data/unihan-hanviet-map.json` curated overrides.
"""
from __future__ import annotations

import ast
import csv
import io
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "zh-dictionary.json"
ZH_MANIFEST_PATH = ROOT / "public" / "audio" / "zh" / "manifest.json"
CURATED_HV_PATH = ROOT / "scripts" / "data" / "unihan-hanviet-map.json"

HANVIET_CSV_URL = "https://raw.githubusercontent.com/ph0ngp/hanviet-pinyin-wordlist/main/hanviet.csv"
HSK_JSON_URL = "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.min.json"

POS_VI = {
    "n": "Danh từ",
    "v": "Động từ",
    "a": "Tính từ",
    "d": "Phó từ",
    "r": "Đại từ",
    "m": "Số từ",
    "q": "Lượng từ",
    "p": "Giới từ",
    "c": "Liên từ",
    "u": "Trợ từ",
    "e": "Thán từ",
    "y": "Trợ từ ngữ khí",
    "t": "Danh từ thời gian",
    "f": "Phương vị từ",
    "s": "Danh từ địa điểm",
    "b": "Định ngữ từ",
    "z": "Trạng thái từ",
    "l": "Thành ngữ / Cụm cố định",
    "i": "Thành ngữ",
    "nz": "Danh từ riêng",
    "ns": "Địa danh",
    "nr": "Nhân danh",
    "vn": "Danh động từ",
    "vd": "Phó động từ",
    "ad": "Phó tính từ",
    "an": "Danh tính từ",
}


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "YubaoDictBuilder/1.0"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read().decode("utf-8")


def build_hanviet_char_map() -> dict[str, list]:
    """Return { char: [hanVietStr, pinyinStr] } for 11,000+ Hanzi."""
    raw_csv = fetch_text(HANVIET_CSV_URL)
    hv_lists: dict[str, list[str]] = {}
    py_lists: dict[str, list[str]] = {}
    reader = csv.DictReader(io.StringIO(raw_csv))
    for row in reader:
        ch = (row.get("char") or "").strip()
        if len(ch) != 1 or not ("\u4e00" <= ch <= "\u9fff"):
            continue
        hv_raw = (row.get("hanviet") or "").strip()
        py_raw = (row.get("pinyin") or "").strip()
        try:
            parsed = ast.literal_eval(hv_raw) if hv_raw.startswith("[") else [hv_raw]
        except Exception:
            parsed = [hv_raw]
        for h in parsed:
            h = str(h).strip()
            if h:
                arr = hv_lists.setdefault(ch, [])
                if h not in arr and len(arr) < 3:
                    arr.append(h)
        if py_raw:
            parr = py_lists.setdefault(ch, [])
            if py_raw not in parr and len(parr) < 3:
                parr.append(py_raw)

    # Apply curated Thieu Chuu / HVDic overrides from scripts/data/unihan-hanviet-map.json
    if CURATED_HV_PATH.exists():
        cur = json.loads(CURATED_HV_PATH.read_text(encoding="utf-8")).get("map") or {}
        for ch, vals in cur.items():
            if len(ch) == 1 and isinstance(vals, list) and vals:
                hv_lists[ch] = [str(v).strip() for v in vals[:3] if str(v).strip()]

    out: dict[str, list] = {}
    for ch in sorted(hv_lists.keys()):
        out[ch] = ["/".join(hv_lists[ch]), "/".join(py_lists.get(ch, []))]
    return out


def compute_hanviet(hanzi: str, char_map: dict[str, list]) -> str:
    parts = []
    for ch in hanzi:
        if "\u4e00" <= ch <= "\u9fff":
            ent = char_map.get(ch)
            if ent and ent[0]:
                parts.append(ent[0].split("/")[0].capitalize())
            else:
                return ""
    return " ".join(parts)


def hsk_level_label(levels: list[str]) -> str:
    for lvl in ["o1", "o2", "o3", "o4", "o5", "o6"]:
        if lvl in levels:
            return f"HSK {lvl[1]}"
    for lvl in ["n1", "n2", "n3", "n4", "n5", "n6", "n7"]:
        if lvl in levels:
            return f"HSK {lvl[1]}+" if lvl == "n7" else f"HSK 3.0-{lvl[1]}"
    return "HSK"


def main() -> None:
    print("1. Loading zh audio manifest & Han-Viet character table...", flush=True)
    zh_manifest: dict[str, str] = json.loads(ZH_MANIFEST_PATH.read_text(encoding="utf-8"))
    char_map = build_hanviet_char_map()
    print(f"   Han-Viet chars loaded: {len(char_map)}", flush=True)

    print("2. Loading all curated Yubao curriculum words (co-ban + bct + nang-cao)...", flush=True)
    entries_by_hanzi: dict[str, dict] = {}

    sources = [
        ("co-ban", "Chặng", [ROOT / f"content/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
        ("bct", "BCT", [ROOT / f"content/tracks/bct/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
        ("nang-cao", "Nâng cao", [ROOT / f"content/tracks/nang-cao/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
    ]

    for track_key, track_label, paths in sources:
        for st_idx, wp in enumerate(paths, 1):
            if not wp.exists():
                continue
            ws = json.loads(wp.read_text(encoding="utf-8"))
            if isinstance(ws, dict):
                ws = ws.get("words") or ws.get("items") or []
            for w in ws:
                h = str(w.get("hanzi") or "").strip()
                if not h:
                    continue
                if h in entries_by_hanzi:
                    # Merge additional examples if present
                    ex_list = entries_by_hanzi[h].setdefault("ex", [])
                    seen_ex = {e["h"] for e in ex_list}
                    for ex in (w.get("examples") or [])[:2]:
                        eh = str(ex.get("hanzi") or "").strip()
                        if eh and eh not in seen_ex:
                            seen_ex.add(eh)
                            ex_list.append({
                                "h": eh,
                                "p": str(ex.get("pinyin") or "").strip(),
                                "v": str(ex.get("vi") or "").strip(),
                                "a": str(ex.get("audio") or zh_manifest.get(eh) or "").strip(),
                            })
                    continue

                aud = str(w.get("audio") or zh_manifest.get(h) or "").strip()
                hv = str(w.get("hanViet") or "").strip() or compute_hanviet(h, char_map)
                exs = []
                for ex in (w.get("examples") or [])[:3]:
                    eh = str(ex.get("hanzi") or "").strip()
                    if not eh:
                        continue
                    exs.append({
                        "h": eh,
                        "p": str(ex.get("pinyin") or "").strip(),
                        "v": str(ex.get("vi") or "").strip(),
                        "a": str(ex.get("audio") or zh_manifest.get(eh) or "").strip(),
                    })
                rec = {
                    "h": h,
                    "p": str(w.get("pinyin") or "").strip(),
                    "v": str(w.get("meaningVi") or "").strip(),
                    "hv": hv,
                    "pos": str(w.get("partOfSpeech") or "").strip(),
                    "lvl": f"{track_label} {st_idx}",
                    "tr": track_key,
                    "st": st_idx,
                    "a": aud,
                    "src": "yubao",
                }
                if w.get("mnemonic"):
                    rec["mn"] = str(w["mnemonic"]).strip()
                if w.get("falseFriendLevel"):
                    rec["ff"] = int(w["falseFriendLevel"])
                if w.get("falseFriendNoteVi"):
                    rec["ffn"] = str(w["falseFriendNoteVi"]).strip()
                if exs:
                    rec["ex"] = exs
                entries_by_hanzi[h] = rec

    curated_count = len(entries_by_hanzi)
    print(f"   Curated Yubao words: {curated_count}", flush=True)

    print("3. Merging official HSK 1-6 & HSK 3.0 dictionary entries...", flush=True)
    hsk_raw = json.loads(fetch_text(HSK_JSON_URL))
    wanted_levels = {"o1", "o2", "o3", "o4", "o5", "o6", "n1", "n2", "n3", "n4"}
    hsk_added = 0
    hsk_enriched = 0
    for item in hsk_raw:
        s = str(item.get("s") or "").strip()
        if not s or not re.search(r"[\u4e00-\u9fff]", s):
            continue
        levels = item.get("l") or []
        forms = item.get("f") or []
        f0 = forms[0] if forms else {}
        trad = str(f0.get("t") or "").strip()
        rad = str(item.get("r") or "").strip()
        freq = int(item.get("q") or 99999)
        pos_codes = item.get("p") or []
        pos_vi = POS_VI.get(pos_codes[0], "") if pos_codes else ""
        classifiers = [str(c).strip() for c in (f0.get("c") or [])[:3] if str(c).strip()]
        en_meanings = [str(m).strip() for m in (f0.get("m") or [])[:4] if str(m).strip()]

        if s in entries_by_hanzi:
            rec = entries_by_hanzi[s]
            if trad and trad != s:
                rec["t"] = trad
            if rad:
                rec["r"] = rad
            if classifiers:
                rec["cl"] = classifiers
            if not rec.get("pos") and pos_vi:
                rec["pos"] = pos_vi
            rec["q"] = freq
            hsk_label = hsk_level_label(levels)
            if hsk_label and hsk_label != "HSK":
                rec["hsk"] = hsk_label
            hsk_enriched += 1
            continue

        if not any(l in wanted_levels for l in levels):
            continue

        py = str((f0.get("i") or {}).get("y") or "").strip()
        if not py:
            continue
        hv = compute_hanviet(s, char_map)
        aud = str(zh_manifest.get(s) or "").strip()
        rec = {
            "h": s,
            "p": py,
            "v": "",
            "en": "; ".join(en_meanings),
            "hv": hv,
            "pos": pos_vi,
            "lvl": hsk_level_label(levels),
            "hsk": hsk_level_label(levels),
            "a": aud,
            "q": freq,
            "src": "hsk",
        }
        if trad and trad != s:
            rec["t"] = trad
        if rad:
            rec["r"] = rad
        if classifiers:
            rec["cl"] = classifiers
        entries_by_hanzi[s] = rec
        hsk_added += 1

    # Sort: Yubao curated first (by stage then length), then HSK by frequency
    all_entries = sorted(
        entries_by_hanzi.values(),
        key=lambda e: (
            0 if e["src"] == "yubao" else 1,
            e.get("st", 9),
            len(e["h"]),
            e.get("q", 99999),
            e["h"],
        ),
    )

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "version": 1,
        "stats": {
            "totalWords": len(all_entries),
            "curatedZhVi": curated_count,
            "hskExtended": hsk_added,
            "hanVietChars": len(char_map),
            "withAudio": sum(1 for e in all_entries if e.get("a")),
        },
        "words": all_entries,
        "chars": char_map,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    sz_kb = OUT_PATH.stat().st_size / 1024
    print(f"Done! {OUT_PATH.relative_to(ROOT)} = {sz_kb:.1f} KB")
    print("Stats:", payload["stats"])


if __name__ == "__main__":
    main()
