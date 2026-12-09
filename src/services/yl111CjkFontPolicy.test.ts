import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeCorpusGlyphCoverage,
  buildTargetLangAttribute,
  CJK_FONT_POLICY,
  extractCjkCodepointsFromText,
  formatUnicodeRangesForSubset,
  resolveCjkFontCssVar,
  resolveDomLangForActiveLanguage,
} from './cjkFontPolicy';

const ROOT = path.resolve(__dirname, '../..');

describe('YL-111 / DT2-020 (phần engine/dữ kiện) · Chính sách Font CJK (SC + JP), thuộc tính lang & trích codepoint corpus', () => {
  it('resolveDomLangForActiveLanguage & resolveCjkFontCssVar tách bạch zh-Hans và ja', () => {
    expect(resolveDomLangForActiveLanguage('zh')).toBe('zh-Hans');
    expect(resolveDomLangForActiveLanguage('ja')).toBe('ja');
    expect(resolveDomLangForActiveLanguage('en')).toBe('en');
    expect(buildTargetLangAttribute('zh')).toBe('lang="zh-Hans"');
    expect(buildTargetLangAttribute('ja')).toBe('lang="ja"');
    expect(resolveCjkFontCssVar('zh')).toBe('var(--ac-font-hanzi)');
    expect(resolveCjkFontCssVar('ja')).toBe('var(--ac-font-ja)');
    expect(CJK_FONT_POLICY.maxCombinedSubsetBytes).toBeLessThanOrEqual(550 * 1024);
  });

  it('analyzeCorpusGlyphCoverage phát hiện chính xác 100% ký tự thiếu glyph và báo ok=true khi phủ đủ', () => {
    const req = extractCjkCodepointsFromText('你好氵直骨海あいうカタカナ');
    expect(req.length).toBeGreaterThanOrEqual(11);

    const complete = analyzeCorpusGlyphCoverage(req, new Set(req));
    expect(complete.ok).toBe(true);
    expect(complete.missingCount).toBe(0);
    expect(complete.coveragePct).toBe(100);

    // Giả lập thiếu 2 glyph (bộ thủ 氵 và shinjitai 骨)
    const missingSet = new Set(req.filter((cp) => cp !== '氵'.codePointAt(0) && cp !== '骨'.codePointAt(0)));
    const partial = analyzeCorpusGlyphCoverage(req, missingSet);
    expect(partial.ok).toBe(false);
    expect(partial.missingCount).toBe(2);
    expect(partial.missingChars).toContain('氵');
    expect(partial.missingChars).toContain('骨');

    const ranges = formatUnicodeRangesForSubset([0x3041, 0x3042, 0x3043, 0x4e00]);
    expect(ranges).toBe('U+3041-3043,U+4E00');
  });

  it('scripts/data/cjk-corpus-codepoints.json phủ đủ 100% ký tự trong content/stage-1/words.json, radicals.json và content/ja/stage-1/words.json', () => {
    const file = path.join(ROOT, 'scripts/data/cjk-corpus-codepoints.json');
    expect(fs.existsSync(file)).toBe(true);
    const data = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      zhCodepoints: number[];
      jaCodepoints: number[];
      zhUnicodeRanges: string;
      jaUnicodeRanges: string;
    };

    expect(data.zhCodepoints.length).toBeGreaterThanOrEqual(1453);
    expect(data.jaCodepoints.length).toBeGreaterThanOrEqual(1232);
    expect(data.zhUnicodeRanges.length).toBeGreaterThan(20);
    expect(data.jaUnicodeRanges.length).toBeGreaterThan(20);

    const zhSet = new Set(data.zhCodepoints);
    const jaSet = new Set(data.jaCodepoints);

    // Kiểm 100% ký tự của radicals.json + stage-1 ZH đều có trong zhCodepoints
    const radicalsRaw = fs.readFileSync(path.join(ROOT, 'content/radicals.json'), 'utf8');
    const stage1ZhRaw = fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8');
    const zhReport = analyzeCorpusGlyphCoverage(
      extractCjkCodepointsFromText(`${radicalsRaw}\n${stage1ZhRaw}`),
      zhSet,
    );
    expect(zhReport.ok, `Missing ZH codepoints: ${zhReport.missingChars.join('')}`).toBe(true);

    // Kiểm 100% ký tự stage-1 JA đều có trong jaCodepoints
    const stage1JaRaw = fs.readFileSync(path.join(ROOT, 'content/ja/stage-1/words.json'), 'utf8');
    const jaReport = analyzeCorpusGlyphCoverage(extractCjkCodepointsFromText(stage1JaRaw), jaSet);
    expect(jaReport.ok, `Missing JA codepoints: ${jaReport.missingChars.join('')}`).toBe(true);
  });
});
