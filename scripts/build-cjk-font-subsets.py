#!/usr/bin/env python3
"""
Tạo 4 file subset WOFF2 CJK (SC 400/700 + JP 400/700) từ nguồn mở Noto Sans CJK (SIL OFL 1.1)
theo SPEC-YL-111 / DT2-020. Chạy qua `node scripts/build-cjk-font-subsets.mjs`.
"""
import json
import math
import os
import urllib.request
from pathlib import Path

from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter, load_font
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

REPO = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(os.environ.get("TEMP", os.environ.get("TMPDIR", "/tmp"))) / "yb_fonts"
CACHE_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR = REPO / "src" / "assets" / "fonts"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SOURCES = [
    (
        "NotoSansCJKsc-Regular.otf",
        "https://github.com/notofonts/noto-cjk/raw/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf",
        "yubao-zh-sc-400.woff2",
        "zhCodepoints",
    ),
    (
        "NotoSansCJKsc-Bold.otf",
        "https://github.com/notofonts/noto-cjk/raw/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Bold.otf",
        "yubao-zh-sc-700.woff2",
        "zhCodepoints",
    ),
    (
        "NotoSansCJKjp-Regular.otf",
        "https://github.com/notofonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansCJKjp-Regular.otf",
        "yubao-ja-jp-400.woff2",
        "jaCodepoints",
    ),
    (
        "NotoSansCJKjp-Bold.otf",
        "https://github.com/notofonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansCJKjp-Bold.otf",
        "yubao-ja-jp-700.woff2",
        "jaCodepoints",
    ),
]


def download_if_missing(filename: str, url: str) -> Path:
    dest = CACHE_DIR / filename
    if dest.exists() and dest.stat().st_size > 1_000_000:
        return dest
    print(f"[YL-111] Downloading {filename} (SIL OFL 1.1)...", flush=True)
    req = urllib.request.Request(url, headers={"User-Agent": "yubao-lang-font-builder/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        dest.write_bytes(resp.read())
    return dest


def pt_line_dist(bx, by, ax, ay, cx, cy):
    dx, dy = cx - ax, cy - ay
    seg_len = math.hypot(dx, dy)
    if seg_len < 1e-6:
        return math.hypot(bx - ax, by - ay)
    return abs(dx * (by - ay) - dy * (bx - ax)) / seg_len


def optimize_contour(pts, flags, col_tol: float, flat_tol: float, mid_tol: float):
    n = len(pts)
    if n > 3 and flat_tol > 0:
        keep = [True] * n
        for i in range(n):
            ia, ib, ic = (i - 1) % n, i, (i + 1) % n
            if not (flags[ib] & 1) and (flags[ia] & 1) and (flags[ic] & 1):
                d = 0.5 * pt_line_dist(pts[ib][0], pts[ib][1], pts[ia][0], pts[ia][1], pts[ic][0], pts[ic][1])
                if d <= flat_tol:
                    keep[ib] = False
        pts = [pts[i] for i in range(n) if keep[i]]
        flags = [flags[i] for i in range(n) if keep[i]]

    n = len(pts)
    if n > 3 and col_tol > 0:
        keep = [True] * n
        changed = True
        while changed:
            changed = False
            active = [i for i in range(n) if keep[i]]
            m = len(active)
            if m <= 3:
                break
            for k in range(m):
                ia, ib, ic = active[(k - 1) % m], active[k], active[(k + 1) % m]
                if not ((flags[ia] & 1) and (flags[ib] & 1) and (flags[ic] & 1)):
                    continue
                ax, ay = pts[ia]
                bx, by = pts[ib]
                cx, cy = pts[ic]
                dx, dy = cx - ax, cy - ay
                seg_len = math.hypot(dx, dy)
                if seg_len < 1e-6:
                    dist = math.hypot(bx - ax, by - ay)
                else:
                    t = ((bx - ax) * dx + (by - ay) * dy) / (seg_len * seg_len)
                    if t < -0.05 or t > 1.05:
                        continue
                    dist = abs(dx * (by - ay) - dy * (bx - ax)) / seg_len
                if dist <= col_tol:
                    keep[ib] = False
                    changed = True
                    break
        pts = [pts[i] for i in range(n) if keep[i]]
        flags = [flags[i] for i in range(n) if keep[i]]

    n = len(pts)
    if n > 3 and mid_tol > 0:
        keep2 = [True] * n
        for i in range(n):
            ia, ib, ic = (i - 1) % n, i, (i + 1) % n
            if (flags[ib] & 1) and not (flags[ia] & 1) and not (flags[ic] & 1):
                mx = (pts[ia][0] + pts[ic][0]) / 2.0
                my = (pts[ia][1] + pts[ic][1]) / 2.0
                if math.hypot(pts[ib][0] - mx, pts[ib][1] - my) <= mid_tol:
                    keep2[ib] = False
        pts = [pts[i] for i in range(n) if keep2[i]]
        flags = [flags[i] for i in range(n) if keep2[i]]

    if len(pts) > 3:
        dedup_p, dedup_f = [], []
        for p, f in zip(pts, flags):
            if not dedup_p or p != dedup_p[-1]:
                dedup_p.append(p)
                dedup_f.append(f)
        if len(dedup_p) > 3 and dedup_p[0] == dedup_p[-1]:
            dedup_p.pop()
            dedup_f.pop()
        pts, flags = dedup_p, dedup_f
    return pts, flags


def optimize_glyf(glyf, col_tol: float, flat_tol: float, mid_tol: float):
    for gname, g in glyf.glyphs.items():
        if g.numberOfContours <= 0 or not hasattr(g, "coordinates"):
            continue
        coords = list(g.coordinates)
        flags = list(g.flags)
        end_pts = list(g.endPtsOfContours)
        out_pts, out_flags, out_ends = [], [], []
        start = 0
        for end in end_pts:
            s_pts, s_fl = optimize_contour(coords[start : end + 1], flags[start : end + 1], col_tol, flat_tol, mid_tol)
            if len(s_pts) >= 2:
                out_pts.extend(s_pts)
                out_flags.extend(s_fl)
                out_ends.append(len(out_pts) - 1)
            start = end + 1
        if out_ends:
            g.coordinates = GlyphCoordinates(out_pts)
            g.flags = bytearray(out_flags)
            g.endPtsOfContours = out_ends
            g.numberOfContours = len(out_ends)
            g.recalcBounds(glyf)


def scale_upm(font: TTFont, target_upm: int):
    orig_upm = font["head"].unitsPerEm
    scale = target_upm / orig_upm
    font["head"].unitsPerEm = target_upm
    for attr in ("ascender", "descender", "lineGap"):
        if hasattr(font["hhea"], attr):
            setattr(font["hhea"], attr, int(round(getattr(font["hhea"], attr) * scale)))
    if "OS/2" in font:
        os2 = font["OS/2"]
        for attr in (
            "sTypoAscender",
            "sTypoDescender",
            "sTypoLineGap",
            "usWinAscent",
            "usWinDescent",
            "yStrikeoutPosition",
            "yStrikeoutSize",
            "sxHeight",
            "sCapHeight",
            "xAvgCharWidth",
            "ySubscriptXSize",
            "ySubscriptYSize",
            "ySubscriptXOffset",
            "ySubscriptYOffset",
            "ySuperscriptXSize",
            "ySuperscriptYSize",
            "ySuperscriptXOffset",
            "ySuperscriptYOffset",
        ):
            if hasattr(os2, attr):
                setattr(os2, attr, int(round(getattr(os2, attr) * scale)))
    if "post" in font:
        font["post"].underlinePosition = int(round(font["post"].underlinePosition * scale))
        font["post"].underlineThickness = max(1, int(round(font["post"].underlineThickness * scale)))
    hmtx = font["hmtx"]
    for gname, (adv, lsb) in list(hmtx.metrics.items()):
        hmtx.metrics[gname] = (int(round(adv * scale)), int(round(lsb * scale)))
    glyf = font["glyf"]
    for gname, g in glyf.glyphs.items():
        if g.numberOfContours > 0 and hasattr(g, "coordinates"):
            coords = g.coordinates
            for i in range(len(coords)):
                x, y = coords[i]
                coords[i] = (int(round(x * scale)), int(round(y * scale)))
            g.recalcBounds(glyf)


def recalc_font_metrics(font: TTFont):
    """Recalculate head bbox, hhea horizontal metrics, OS/2 avg width, and maxp bounds.
    Prevents DirectWrite/FreeType/CoreText from skipping glyph rasterization when maxp=(0,0).
    """
    glyf = font["glyf"]
    hmtx = font["hmtx"]
    x_min, y_min, x_max, y_max = 32767, 32767, -32768, -32768
    max_pts = 0
    max_contours = 0
    adv_max = 0
    min_lsb = 32767
    min_rsb = 32767
    xmax_ext = -32768
    has_bounds = False

    for gname in font.getGlyphOrder():
        g = glyf[gname]
        adv, lsb = hmtx[gname]
        if adv > adv_max:
            adv_max = adv
        if g.numberOfContours > 0:
            g.recalcBounds(glyf)
            has_bounds = True
            max_contours = max(max_contours, g.numberOfContours)
            max_pts = max(max_pts, len(g.coordinates))
            x_min = min(x_min, g.xMin)
            y_min = min(y_min, g.yMin)
            x_max = max(x_max, g.xMax)
            y_max = max(y_max, g.yMax)
            min_lsb = min(min_lsb, lsb)
            width = g.xMax - g.xMin
            rsb = adv - (lsb + width)
            min_rsb = min(min_rsb, rsb)
            xmax_ext = max(xmax_ext, lsb + width)

    if has_bounds:
        font["head"].xMin = x_min
        font["head"].yMin = y_min
        font["head"].xMax = x_max
        font["head"].yMax = y_max
        font["hhea"].advanceWidthMax = adv_max
        font["hhea"].minLeftSideBearing = min_lsb
        font["hhea"].minRightSideBearing = min_rsb
        font["hhea"].xMaxExtent = xmax_ext

    font["maxp"].maxPoints = max_pts
    font["maxp"].maxContours = max_contours
    font["maxp"].maxCompositePoints = 0
    font["maxp"].maxCompositeContours = 0
    font["maxp"].recalc(font)
    if "OS/2" in font:
        font["OS/2"].recalcAvgCharWidth(font)
    assert font["maxp"].maxPoints > 0 and font["maxp"].maxContours > 0, (
        f"Invalid maxp after recalc: maxPoints={font['maxp'].maxPoints}, maxContours={font['maxp'].maxContours}"
    )


def main():
    cp_data = json.loads((REPO / "scripts" / "data" / "cjk-corpus-codepoints.json").read_text(encoding="utf-8"))
    for fname, url, out_name, cp_key in SOURCES:
        src = download_if_missing(fname, url)
        cps = cp_data[cp_key]

        opts = Options()
        opts.flavor = None
        opts.hinting = False
        opts.desubroutinize = True
        opts.layout_features = []
        opts.drop_tables += ["DSIG", "GPOS", "GSUB", "vhea", "vmtx", "VORG", "GDEF", "BASE"]
        opts.name_IDs = [0, 1, 2, 4, 5, 6, 13, 14]
        opts.glyph_names = False
        opts.notdef_outline = True

        font = load_font(str(src), opts)
        subsetter = Subsetter(options=opts)
        subsetter.populate(unicodes=cps)
        subsetter.subset(font)

        glyph_order = font.getGlyphOrder()
        glyph_set = font.getGlyphSet()
        glyf = newTable("glyf")
        glyf.glyphs = {}
        glyf.setGlyphOrder(glyph_order)
        for gname in glyph_order:
            tt_pen = TTGlyphPen(glyph_set)
            cu2qu_pen = Cu2QuPen(tt_pen, max_err=20.0, reverse_direction=True)
            glyph_set[gname].draw(cu2qu_pen)
            g = tt_pen.glyph()
            if g.numberOfContours > 0:
                g.recalcBounds(glyf)
            glyf.glyphs[gname] = g

        font.sfntVersion = "\x00\x01\x00\x00"
        font["glyf"] = glyf
        font["loca"] = newTable("loca")
        del font["CFF "]
        maxp = newTable("maxp")
        maxp.tableVersion = 0x00010000
        maxp.numGlyphs = len(glyph_order)
        maxp.maxPoints = maxp.maxContours = maxp.maxCompositePoints = maxp.maxCompositeContours = 0
        maxp.maxZones = 1
        maxp.maxTwilightPoints = maxp.maxStorage = maxp.maxFunctionDefs = maxp.maxInstructionDefs = 0
        maxp.maxStackElements = maxp.maxSizeOfInstructions = maxp.maxComponentElements = maxp.maxComponentDepth = 0
        font["maxp"] = maxp
        font["post"].formatType = 3.0

        scale_upm(font, 128)
        optimize_glyf(glyf, col_tol=2.5, flat_tol=3.5, mid_tol=2.0)
        recalc_font_metrics(font)

        out_p = OUT_DIR / out_name
        font.flavor = "woff2"
        font.save(str(out_p))
        font.close()
        print(f"[YL-111] Built {out_name}: {out_p.stat().st_size:,} B ({out_p.stat().st_size/1024:.1f} KB)", flush=True)


if __name__ == "__main__":
    main()
