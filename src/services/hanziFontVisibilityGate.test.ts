// @vitest-environment happy-dom
/**
 * Cổng khoá hồi quy P0 — Phông Hán tự (ZH), Kana/Kanji (JA), IPA (EN) & dự phòng phông hệ thống:
 *
 * Bối cảnh lỗi bắt sống 17:47 11/12/2026 trên `yubao.online/#/duo/unit/3/1`:
 * - 4 file WOFF2 CJK (`yubao-zh-sc-400/700.woff2`, `yubao-ja-jp-400/700.woff2`) do `scripts/build-cjk-font-subsets.py`
 *   tạo có `maxp.maxPoints = 0`, `maxp.maxContours = 0` và `head`/`hhea`/`OS/2` lệch tỷ lệ UPM=128.
 * - Trình duyệt báo `document.fonts` = `loaded` (chặn fallback sang phông hệ thống) nhưng DirectWrite/FreeType/CoreText
 *   bỏ qua rasterize toàn bộ glyph -> mọi chữ Hán và chữ Nhật biến mất hoàn toàn (0 pixel mực).
 *
 * Cổng này khoá cứng:
 * 1. Toàn bộ 8 file WOFF2 nhúng (ZH-SC, ZH-TC, JA-JP, IPA × 400/700) qua `inspectWoff2Integrity`:
 *    `maxp.maxPoints > 0`, `maxp.maxContours > 0`, `head`/`hhea`/`OS/2` đúng tỷ lệ UPM, `glyf` có stream nét thật.
 * 2. Kiểm tra âm tính: `inspectWoff2Integrity` bắt được font lỗi nếu `maxp.maxPoints = 0` hoặc `maxp.maxContours = 0`.
 * 3. `scripts/build-cjk-font-subsets.py` bắt buộc gọi `recalc_font_metrics(font)` trước `font.save()`.
 * 4. Toàn bộ `@font-face` có `url(...)` đều khai báo `font-display: swap` (không bao giờ FOIT trắng trang),
 *    và `--ac-font-hanzi`, `--ac-font-ja`, `--ac-font-ipa`, `--ac-font-ui` đều có đầy đủ phông hệ thống dự phòng.
 * 5. Trang bài tiếng Trung (`#/duo/unit/3/1` giới thiệu từ + vào luyện tập), Truyện, Radio, Lab Hán tự,
 *    bài Nhật (`ja-kanji`, `ja-kana`) và Lab IPA Anh (`en-phonics`) đều render chữ hiển thị thật kể cả khi chặn phông web (`.woff2`).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error ESM script without .d.ts
import { inspectWoff2Integrity, verifyFontGlyphs } from '../../scripts/verify-font-glyphs.mjs';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderHanziLabScreen } from '../screens/HanziLabScreen';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import { ensureSettings, saveSettings } from './srsEngine';

const REPO_ROOT = path.resolve(process.cwd());
const FONTS_DIR = path.join(REPO_ROOT, 'src', 'assets', 'fonts');
const ALL_WOFF2_FILES = [
  'yubao-zh-sc-400.woff2',
  'yubao-zh-sc-700.woff2',
  'yubao-zh-tc-400.woff2',
  'yubao-zh-tc-700.woff2',
  'yubao-ja-jp-400.woff2',
  'yubao-ja-jp-700.woff2',
  'yubao-ipa-400.woff2',
  'yubao-ipa-700.woff2',
];

const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;
const JA_KANA_OR_KANJI_RE = /[\u3040-\u30FF\u4E00-\u9FFF]/;
const IPA_SPECIAL_RE = /[ɡɪʒʃəŋθðæʌʊɔɑɜˈˌː]/;

/** Giả lập fetch nội dung từ repo cục bộ nhưng CHẶN hoàn toàn mọi yêu cầu phông web `.woff2`/`.woff`. */
function stubContentFetchWithWebfontsBlocked(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (/\.woff2?(\?|$)/i.test(rawUrl)) {
        throw new TypeError('Blocked webfont by test policy');
      }
      const cleanPath = rawUrl.replace(/^https?:\/\/[^/]+/i, '').replace(/^\.\//, '').replace(/^\//, '').split('?')[0];
      const candidates = [
        path.join(REPO_ROOT, 'public', cleanPath),
        path.join(REPO_ROOT, cleanPath),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const data = fs.readFileSync(candidate);
          const isJson = candidate.endsWith('.json');
          return new Response(isJson ? data.toString('utf8') : data, {
            status: 200,
            headers: { 'content-type': isJson ? 'application/json; charset=utf-8' : 'application/octet-stream' },
          });
        }
      }
      if (cleanPath.includes('strokes/')) {
        return new Response(JSON.stringify({ strokes: [], medians: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    }),
  );
}

/** Tạo một buffer WOFF2 giả lập bị lỗi `maxp=(0,0)` để xác minh bộ kiểm định thật sự bắt được lỗi gốc. */
function buildSyntheticBrokenMaxpWoff2(): Buffer {
  // 4 bảng tối thiểu: head (54B), hhea (36B), maxp (32B với maxPoints=0, maxContours=0), glyf (36B)
  const head = Buffer.alloc(54);
  head.writeUInt16BE(128, 18); // unitsPerEm
  head.writeInt16BE(-10, 36);
  head.writeInt16BE(-10, 38);
  head.writeInt16BE(120, 40);
  head.writeInt16BE(120, 42);

  const hhea = Buffer.alloc(36);
  hhea.writeUInt16BE(128, 10); // advanceWidthMax

  const maxp = Buffer.alloc(32);
  maxp.writeUInt32BE(0x00010000, 0);
  maxp.writeUInt16BE(200, 4); // numGlyphs
  maxp.writeUInt16BE(0, 6); // BROKEN: maxPoints = 0
  maxp.writeUInt16BE(0, 8); // BROKEN: maxContours = 0

  const glyf = Buffer.alloc(36);
  glyf.writeUInt32BE(100, 8);
  glyf.writeUInt32BE(200, 20);

  const rawStream = Buffer.concat([head, hhea, maxp, glyf]);
  const compressed = zlib.brotliCompressSync(rawStream);

  // Table directory: known tags head=1, hhea=2, maxp=4, glyf=10 (tv=0 -> hasTransformLen for glyf)
  const dir = Buffer.from([
    1, 54,
    2, 36,
    4, 32,
    10, 36, 36,
  ]);

  const header = Buffer.alloc(48);
  header.write('wOF2', 0, 'ascii');
  header.writeUInt32BE(0x00010000, 4); // TrueType flavor
  header.writeUInt32BE(48 + dir.length + compressed.length, 8);
  header.writeUInt16BE(4, 12); // numTables
  header.writeUInt32BE(compressed.length, 20);
  return Buffer.concat([header, dir, compressed]);
}

describe('P0 Hanzi / JA / IPA Font Integrity & System Fallback Visibility Gate', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app')!;
    const s = await ensureSettings();
    await saveSettings({ ...s, ageBand: '12+', onboardingDone: true });
    stubContentFetchWithWebfontsBlocked();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Toàn bộ 8 file WOFF2 (ZH-SC/TC, JA-JP, IPA × 400/700) có bảng maxp/head/hhea/OS2/glyf hợp lệ (maxPoints > 0, maxContours > 0)', () => {
    for (const fileName of ALL_WOFF2_FILES) {
      const abs = path.join(FONTS_DIR, fileName);
      expect(fs.existsSync(abs), `Thiếu file font ${fileName}`).toBe(true);
      const buf = fs.readFileSync(abs);
      const res = inspectWoff2Integrity(buf);
      expect(res.ok, `${fileName} lỗi bảng OpenType: ${res.issues.join(', ')}`).toBe(true);
      expect(res.maxPoints, `${fileName} maxPoints phải > 0`).toBeGreaterThan(0);
      expect(res.maxContours, `${fileName} maxContours phải > 0`).toBeGreaterThan(0);
      expect(res.numGlyphs, `${fileName} numGlyphs phải >= 100`).toBeGreaterThanOrEqual(100);
      expect(res.glyfOutlineBytes, `${fileName} phải có dữ liệu đường nét glyf`).toBeGreaterThan(0);
    }

    const summary = verifyFontGlyphs({ root: REPO_ROOT, checkDist: false });
    expect(summary.ok, `verifyFontGlyphs lỗi: ${summary.errors.join('; ')}`).toBe(true);
  });

  it('2. Kiểm tra âm tính: inspectWoff2Integrity bắt sống ngay font TrueType bị maxp=(0,0)', () => {
    const brokenBuf = buildSyntheticBrokenMaxpWoff2();
    const res = inspectWoff2Integrity(brokenBuf);
    expect(res.ok).toBe(false);
    expect(res.issues).toContain('ZERO_MAXP_MAX_POINTS');
    expect(res.issues).toContain('ZERO_MAXP_MAX_CONTOURS');
  });

  it('3. Pipeline build-cjk-font-subsets.py khoá cứng recalc_font_metrics để không thể sinh lại maxp=(0,0)', () => {
    const pySrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'build-cjk-font-subsets.py'), 'utf8');
    expect(pySrc).toContain('def recalc_font_metrics(');
    expect(pySrc).toContain('recalc_font_metrics(font)');
    expect(pySrc).toContain('font["maxp"].recalc(font)');
    expect(pySrc).toContain('assert font["maxp"].maxPoints > 0 and font["maxp"].maxContours > 0');
  });

  it('4. Mọi @font-face có url() đều dùng font-display: swap và app.css có đủ dự phòng phông hệ thống cho ZH/JA/IPA/UI', () => {
    for (const cssFile of ['src/styles/cjk-fonts.css', 'src/styles/ui-fonts.css']) {
      const css = fs.readFileSync(path.join(REPO_ROOT, cssFile), 'utf8');
      const blocks = css.match(/@font-face\s*\{[^}]+\}/g) || [];
      expect(blocks.length).toBeGreaterThan(0);
      for (const blk of blocks) {
        if (!blk.includes('url(')) continue;
        expect(blk, `${cssFile} có @font-face thiếu font-display: swap`).toMatch(/font-display\s*:\s*swap\b/i);
        expect(blk, `${cssFile} cấm dùng font-display: block`).not.toMatch(/font-display\s*:\s*block\b/i);
      }
    }

    const appCss = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/app.css'), 'utf8');
    const hanziLine = appCss.match(/--ac-font-hanzi:[^;]+;/)?.[0] || '';
    const jaLine = appCss.match(/--ac-font-ja:[^;]+;/)?.[0] || '';
    const ipaLine = appCss.match(/--ac-font-ipa:[^;]+;/)?.[0] || '';
    const uiLine = appCss.match(/--ac-font-ui:[^;]+;/)?.[0] || '';

    expect(hanziLine).toContain('PingFang SC');
    expect(hanziLine).toContain('Microsoft YaHei');
    expect(hanziLine).toContain('Noto Sans CJK SC');
    expect(hanziLine).toContain('sans-serif');

    expect(jaLine).toContain('Hiragino Sans');
    expect(jaLine).toContain('Yu Gothic');
    expect(jaLine).toContain('Noto Sans CJK JP');
    expect(jaLine).toContain('sans-serif');

    expect(ipaLine).toContain('DejaVu Sans');
    expect(ipaLine).toContain('Segoe UI');
    expect(ipaLine).toContain('sans-serif');

    expect(uiLine).toContain('PingFang SC');
    expect(uiLine).toContain('Microsoft YaHei');
    expect(uiLine).toContain('sans-serif');
  });

  it('5. Bài tiếng Trung #/duo/unit/3/1 hiển thị thật Hán tự trên thẻ giới thiệu & luyện tập ngay cả khi chặn toàn bộ phông web (.woff2)', async () => {
    window.location.hash = '#/duo/unit/3/1';
    const cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 3, lessonIndex: 1 });
    try {
      const introHanziNodes = Array.from(root.querySelectorAll('.hanzi'));
      expect(introHanziNodes.length).toBeGreaterThanOrEqual(6);
      const joinedIntro = introHanziNodes.map((n) => (n.textContent || '').trim()).join('');
      for (const ch of ['一', '二', '三', '四', '五', '六']) {
        expect(joinedIntro, `Thiếu chữ Hán ${ch} ở màn giới thiệu unit 3/1`).toContain(ch);
      }
      for (const el of introHanziNodes) {
        const style = (el as HTMLElement).style;
        expect(style.display).not.toBe('none');
        expect(style.visibility).not.toBe('hidden');
        expect(style.opacity).not.toBe('0');
      }

      const startBtn = Array.from(root.querySelectorAll('button')).find((b) =>
        /Bắt đầu luyện tập/i.test(b.textContent || ''),
      );
      expect(startBtn).toBeTruthy();
      startBtn!.click();
      await new Promise((r) => setTimeout(r, 30));

      const exerciseText = root.textContent || '';
      expect(CJK_RE.test(exerciseText), 'Màn luyện tập bài 3/1 mất chữ Hán').toBe(true);
      const exHanzi = root.querySelector('.hanzi');
      expect(exHanzi).toBeTruthy();
      expect(CJK_RE.test(exHanzi!.textContent || '')).toBe(true);
    } finally {
      cleanup();
    }
  });

  it('6. Các bề mặt tiếng Trung khác (Sổ tay/Lộ trình, Truyện, Radio, Lab Hán tự, Thi) và Nhật/IPA Anh đều hiển thị chữ thật khi chặn phông web', async () => {
    const cPath = await renderLearningPathScreen(root);
    try {
      // Mở Sổ tay (Guidebook) của Bài 1 để kiểm ghi chú ngữ pháp + câu ví dụ + từ vựng Hán tự
      const guideBtn = root.querySelector('[data-open-guidebook]') as HTMLElement | null;
      if (guideBtn) {
        guideBtn.click();
        await new Promise((r) => setTimeout(r, 40));
      }
      expect(CJK_RE.test(root.textContent || ''), 'Sổ tay / Lộ trình tiếng Trung thiếu Hán tự').toBe(true);
    } finally {
      cPath();
    }

    const cStories = await renderStoriesScreen(root, 1);
    try {
      expect(CJK_RE.test(root.textContent || ''), 'Truyện tiếng Trung thiếu Hán tự').toBe(true);
    } finally {
      cStories();
    }

    const cRadio = await renderRadioScreen(root);
    try {
      expect((root.textContent || '').trim().length, 'Radio tiếng Trung phải render danh sách tập').toBeGreaterThan(20);
    } finally {
      cRadio();
    }

    const cLab = await renderHanziLabScreen(root);
    try {
      expect(CJK_RE.test(root.textContent || ''), 'Lab Hán tự thiếu Hán tự').toBe(true);
    } finally {
      cLab();
    }

    const cMock = await renderMockTestScreen(root, 'zh');
    try {
      expect((root.textContent || '').trim().length, 'Màn Thi tiếng Trung phải render nội dung').toBeGreaterThan(20);
    } finally {
      cMock();
    }

    const cJaKanji = await renderLangLabScreen(root, 'ja-kanji');
    try {
      const jaNodes = root.querySelectorAll('.ja-text, [lang="ja"]');
      expect(jaNodes.length).toBeGreaterThan(0);
      expect(JA_KANA_OR_KANJI_RE.test(root.textContent || ''), 'Lab Kanji Nhật thiếu ký tự Nhật').toBe(true);
    } finally {
      cJaKanji();
    }

    const cJaKana = await renderLangLabScreen(root, 'ja-kana');
    try {
      expect(JA_KANA_OR_KANJI_RE.test(root.textContent || ''), 'Lab Kana Nhật thiếu ký tự Kana').toBe(true);
    } finally {
      cJaKana();
    }

    const cIpa = await renderLangLabScreen(root, 'en-phonics');
    try {
      const ipaNodes = root.querySelectorAll('.ipa-text');
      expect(ipaNodes.length).toBeGreaterThan(0);
      expect(IPA_SPECIAL_RE.test(root.textContent || ''), 'Lab 44 Âm IPA Anh thiếu ký tự IPA chuẩn').toBe(true);
    } finally {
      cIpa();
    }
  });
});
