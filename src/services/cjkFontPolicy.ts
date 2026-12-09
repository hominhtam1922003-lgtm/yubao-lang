/**
 * Chính sách Font CJK (SC + JP), thuộc tính DOM `lang` & kiểm phủ glyph (`cjkFontPolicy.ts` — YL-111 / DT2-020):
 * - Chuẩn hoá tách biệt hình chữ Giản thể (`zh-Hans` → `'Yubao Noto SC'`) và Shinjitai Nhật (`ja` → `'Yubao Noto JP'`).
 * - Cung cấp hàm trích xuất codepoint CJK/Radicals/Kana và kiểm định `cmap` 100% không thiếu glyph.
 * - Bàn giao UI (`src/styles/app.css`, `AppShell.ts`, màn học) cho Tab B dùng trực tiếp các helper này;
 *   bàn giao tạo 4 file WOFF2 subset (`yubao-zh-sc-{400,700}.woff2`, `yubao-ja-jp-{400,700}.woff2`) cho Tab C từ
 *   `scripts/data/cjk-corpus-codepoints.json`.
 */

import type { ActiveLanguage } from './db';

export type CjkDomLang = 'zh-Hans' | 'ja' | 'en';

export const CJK_FONT_POLICY = {
  zhFamily: "'Yubao Noto SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  jaFamily: "'Yubao Noto JP', 'Noto Sans JP', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', sans-serif",
  maxZhSubsetBytes: 300 * 1024,
  maxJaSubsetBytes: 250 * 1024,
  maxCombinedSubsetBytes: 550 * 1024,
} as const;

export function resolveDomLangForActiveLanguage(lang: ActiveLanguage): CjkDomLang {
  if (lang === 'zh') return 'zh-Hans';
  if (lang === 'ja') return 'ja';
  return 'en';
}

export function resolveCjkFontCssVar(lang: ActiveLanguage): string {
  if (lang === 'zh') return 'var(--ac-font-hanzi)';
  if (lang === 'ja') return 'var(--ac-font-ja)';
  return 'var(--ac-font-body, inherit)';
}

/** Sinh thuộc tính HTML `lang="..."` gọn cho vùng chữ đích (giữ nguyên `<html lang="vi">` cho UI tiếng Việt). */
export function buildTargetLangAttribute(lang: ActiveLanguage): string {
  return `lang="${resolveDomLangForActiveLanguage(lang)}"`;
}

/** Kiểm tra một codepoint có thuộc dải CJK / Bộ thủ Kangxi / Kana / Dấu câu CJK cần phủ glyph hay không. */
export function isTrackedCjkOrKanaCodepoint(cp: number): boolean {
  return (
    (cp >= 0x2e80 && cp <= 0x2eff) || // CJK Radicals Supplement
    (cp >= 0x2f00 && cp <= 0x2fdf) || // Kangxi Radicals
    (cp >= 0x3000 && cp <= 0x303f) || // CJK Symbols and Punctuation
    (cp >= 0x3040 && cp <= 0x309f) || // Hiragana
    (cp >= 0x30a0 && cp <= 0x30ff) || // Katakana
    (cp >= 0x3400 && cp <= 0x4dbf) || // CJK Unified Ideographs Extension A
    (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified Ideographs
    (cp >= 0xf900 && cp <= 0xfaff) || // CJK Compatibility Ideographs
    (cp >= 0xff00 && cp <= 0xffef) || // Halfwidth and Fullwidth Forms
    (cp >= 0x20000 && cp <= 0x2a6df) // CJK Extension B
  );
}

/** Trích danh sách codepoint CJK / Radicals / Kana duy nhất, đã sắp tăng dần từ một chuỗi bất kỳ. */
export function extractCjkCodepointsFromText(text: string): number[] {
  const seen = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && isTrackedCjkOrKanaCodepoint(cp)) {
      seen.add(cp);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export interface CorpusGlyphCoverageReport {
  ok: boolean;
  totalRequired: number;
  coveredCount: number;
  missingCount: number;
  coveragePct: number;
  missingCodepoints: number[];
  missingChars: string[];
}

/** Đối chiếu danh sách codepoint thực dùng của corpus với tập `cmap` của bộ font đóng gói (YL-111). */
export function analyzeCorpusGlyphCoverage(
  requiredCodepoints: readonly number[],
  fontCmapCodepoints: ReadonlySet<number> | readonly number[],
): CorpusGlyphCoverageReport {
  const cmapSet = fontCmapCodepoints instanceof Set ? fontCmapCodepoints : new Set(fontCmapCodepoints);
  const uniqRequired = Array.from(new Set(requiredCodepoints)).sort((a, b) => a - b);
  const missingCodepoints = uniqRequired.filter((cp) => !cmapSet.has(cp));
  const coveredCount = uniqRequired.length - missingCodepoints.length;
  const coveragePct = uniqRequired.length > 0 ? Math.round((coveredCount / uniqRequired.length) * 10000) / 100 : 100;
  return {
    ok: missingCodepoints.length === 0,
    totalRequired: uniqRequired.length,
    coveredCount,
    missingCount: missingCodepoints.length,
    coveragePct,
    missingCodepoints,
    missingChars: missingCodepoints.map((cp) => String.fromCodePoint(cp)),
  };
}

/** Định dạng danh sách codepoint thành chuỗi Unicode Range chuẩn cho `pyftsubset --unicodes=...`. */
export function formatUnicodeRangesForSubset(codepoints: readonly number[]): string {
  const sorted = Array.from(new Set(codepoints)).sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  const pushRange = (s: number, e: number) => {
    const hs = s.toString(16).toUpperCase().padStart(4, '0');
    const he = e.toString(16).toUpperCase().padStart(4, '0');
    ranges.push(s === e ? `U+${hs}` : `U+${hs}-${he}`);
  };
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      pushRange(start, prev);
      start = cur;
      prev = cur;
    }
  }
  pushRange(start, prev);
  return ranges.join(',');
}
