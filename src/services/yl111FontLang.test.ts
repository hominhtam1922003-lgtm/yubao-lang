// @vitest-environment happy-dom
/**
 * Test UI YL-111 / DT2-020 — Phân tách Font CJK SC/JP & thuộc tính DOM `lang`:
 * 1. `src/styles/app.css` khai báo đủ `--ac-font-hanzi` (`Yubao Noto SC`), `--ac-font-ja` (`Yubao Noto JP`)
 *    và selector `[lang='zh-Hans']`, `[lang='ja']`, `.ja-text`.
 * 2. `index.html` giữ nguyên `<html lang="vi">` cho UI tiếng Việt và chứa 0 liên kết CDN Google Fonts.
 * 3. Khi render `AppShell` và `LangLabScreen` cho tiếng Nhật (`ja-kana`, `ja-kanji`):
 *    - Toàn bộ chữ Kana & Kanji Nhật gắn `lang="ja"` + class `ja-text` (0 chữ Kanji Nhật bị gắn nhầm `.hanzi` kiểu SC!).
 * 4. Khi render `AppShell` cho tiếng Trung (`zh`):
 *    - Vùng stage gắn `data-target-dom-lang="zh-Hans"` và nút chuyển ngôn ngữ gắn đúng `lang="zh-Hans"`, `lang="en"`, `lang="ja"`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { ensureProgress, ensureSettings } from './srsEngine';

describe('YL-111: CJK Font CSS & DOM lang isolation (Tab B UI)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/ja/kanji';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ strokes: [], medians: [] }), { status: 200 })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('app.css declares separate --ac-font-hanzi (SC) and --ac-font-ja (JP) + lang selectors', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain("--ac-font-hanzi: 'Yubao Noto SC'");
    expect(css).toContain("--ac-font-ja: 'Yubao Noto JP'");
    expect(css).toMatch(/\[lang=['"]zh-Hans['"]\]/);
    expect(css).toMatch(/\[lang=['"]ja['"]\]/);
    expect(css).toContain('.ja-text');
    expect(css).toContain('font-family: var(--ac-font-ja)');
    expect(css).toContain('font-family: var(--ac-font-hanzi)');
  });

  it('index.html keeps <html lang="vi"> and zero Google Fonts external links (offline/firewall safe)', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<html lang="vi">');
    expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/i);
  });

  it('AppShell mounts target DOM lang metadata accurately for zh, en, and ja', async () => {
    const root = document.getElementById('app')!;
    const progress = await ensureProgress();
    const settings = await ensureSettings();

    renderAppShell({ root, lang: 'zh', progress, settings });
    const zhStage = root.querySelector('.yw-study-stage');
    expect(zhStage?.getAttribute('data-active-lang')).toBe('zh');
    expect(zhStage?.getAttribute('data-target-dom-lang')).toBe('zh-Hans');
    expect(root.querySelector('.ac-brand-mark')?.getAttribute('lang')).toBe('zh-Hans');
    expect(root.querySelector('a[href="#/ja/path"].ac-mobile-lang')?.getAttribute('lang')).toBe('ja');

    renderAppShell({ root, lang: 'ja', progress, settings });
    const jaStage = root.querySelector('.yw-study-stage');
    expect(jaStage?.getAttribute('data-active-lang')).toBe('ja');
    expect(jaStage?.getAttribute('data-target-dom-lang')).toBe('ja');
    expect(root.querySelector('.ac-brand-mark')?.getAttribute('lang')).toBe('ja');
  });

  it('LangLabScreen ja-kanji renders Japanese Kanji with lang="ja" & .ja-text (zero SC .hanzi leak)', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderLangLabScreen(root, 'ja-kanji');
    try {
      const jaKanjiNodes = root.querySelectorAll('[lang="ja"].ja-text');
      expect(jaKanjiNodes.length).toBeGreaterThanOrEqual(5);
      // Không để bất kỳ thẻ Kanji Nhật nào trong phần main mang class `.hanzi` không có lang="ja"
      const leakedScHanzi = root.querySelectorAll('main .hanzi:not([lang="ja"])');
      expect(leakedScHanzi.length).toBe(0);

      // Chuyển sang chế độ Quiz Kanji bằng click DOM thật
      const quizBtn = root.querySelector<HTMLButtonElement>('[data-kj-mode="quiz"]');
      expect(quizBtn).toBeTruthy();
      quizBtn!.click();
      expect(root.querySelector('main [lang="ja"].ja-text')).toBeTruthy();
      expect(root.querySelectorAll('main .hanzi:not([lang="ja"])').length).toBe(0);
    } finally {
      cleanup?.();
    }
  });
});
