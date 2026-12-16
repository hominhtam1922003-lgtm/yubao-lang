// @vitest-environment happy-dom
/**
 * Test DOM thật cho D8 & D9 (Gaia Recheck):
 * - D8: Nút "Giải thích lỗi sâu" trên cả ZH (`DuoLessonScreen`) và EN (`LangLessonScreen`) luôn bấm được,
 *   kể cả khi mất mạng tải `.ybc`, hiển thị khung `[data-deep-explain-panel]` có gạch đầu dòng tiếng Việt thật,
 *   không treo ở "Đang phân tích…".
 * - D9: Chạm thẻ từ vựng ở màn làm quen (`[data-intro-word]`, `[data-ls-intro-word]`) và Sổ tay Chủ đề
 *   (`[data-gb-audio]`, `[data-gb-speak]`) đều tạo phản hồi trực quan tức thì (`is-selected`, `aria-pressed="true"`,
 *   `data-vocab-active="1"`, `[data-vocab-status]`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { skipFoundationStage } from './foundationProgress';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

function installDiskFetch(opts?: { failYbc?: boolean }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      if (opts?.failYbc && urlPath.endsWith('.ybc')) {
        return new Response('Offline ybc failure', { status: 500 });
      }
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('D8 & D9: Nút "Giải thích lỗi sâu" & phản hồi chạm thẻ từ vựng (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch({ failYbc: true });
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      pinyinMode: 'all',
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. D8: Bấm "Giải thích lỗi sâu" khi trả lời sai trên ZH & EN đều dựng [data-deep-explain-panel] có nội dung thật (kể cả khi mất mạng .ybc)', async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);

    // ZH: chọn sai cho tới khi hiện thanh phản hồi lỗi `.feedback-bar.is-err` (duyệt tối đa 3 bài nếu vô tình bấm trúng hết đáp án đúng)
    let zhPanelFound = false;
    for (const lessonIndex of [1, 2, 3]) {
      if (zhPanelFound) break;
      window.location.hash = `#/duo/unit/1/${lessonIndex}?autostart=1`;
      const cZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex });
      try {
        for (let qGuard = 0; qGuard < 24; qGuard++) {
          const startBtn = root.querySelector<HTMLButtonElement>('[data-duo-start], [data-start-practice]');
          if (startBtn) {
            startBtn.click();
            await flush(20);
            continue;
          }
          const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]'));
          if (opts.length >= 2) {
            for (let attempt = 0; attempt < 3 && !document.querySelector('.feedback-bar'); attempt++) {
              offset += 2500;
              const open = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);
              open[open.length - 1]?.click();
              await flush(20);
            }
          } else {
            const typedBox = root.querySelector<HTMLTextAreaElement | HTMLInputElement>('[data-duo-typed]');
            const wbPick = root.querySelector<HTMLButtonElement>('[data-wb-pick]');
            if (typedBox) {
              for (let attempt = 0; attempt < 2 && !document.querySelector('.feedback-bar'); attempt++) {
                offset += 2500;
                typedBox.value = 'sai-hoan-toan';
                typedBox.dispatchEvent(new Event('input', { bubbles: true }));
                await flush(10);
                root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
                await flush(20);
              }
            } else if (wbPick) {
              for (let attempt = 0; attempt < 2 && !document.querySelector('.feedback-bar'); attempt++) {
                offset += 2500;
                root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
                await flush(10);
                root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
                await flush(20);
              }
            } else {
              const skipBtn = root.querySelector<HTMLButtonElement>(
                '[data-duo-stroke-skip], [data-skip-speak-snooze], [data-duo-cant-listen], [data-duo-speak-skip]',
              );
              if (skipBtn) {
                skipBtn.click();
                await flush(20);
                continue;
              }
            }
          }
          const errBar = document.querySelector<HTMLElement>('.feedback-bar.is-err');
          if (errBar) {
            const explainBtn = errBar.querySelector<HTMLButtonElement>('[data-duo-explain]');
            expect(explainBtn).not.toBeNull();
            explainBtn!.click();
            let panel: HTMLElement | null = null;
            for (let w = 0; w < 20; w++) {
              await flush(25);
              panel = document.querySelector<HTMLElement>('.feedback-bar [data-deep-explain-panel]');
              if (panel) break;
            }
            expect(panel).not.toBeNull();
            expect(panel?.querySelectorAll('li').length ?? 0).toBeGreaterThanOrEqual(1);
            expect(panel?.textContent?.trim().length ?? 0).toBeGreaterThan(15);
            zhPanelFound = true;
            break;
          }
          const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
          if (!nextBtn) break;
          nextBtn.click();
          await flush(20);
        }
      } finally {
        cZh();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }
    expect(zhPanelFound).toBe(true);

    // EN: bấm "Giải thích lỗi sâu" -> hiện [data-deep-explain-panel]
    let enPanelFound = false;
    for (const stepIndex of [1, 2, 3]) {
      if (enPanelFound) break;
      window.location.hash = `#/en/lesson/1/${stepIndex}?autostart=1`;
      const cEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex });
      try {
        for (let qGuard = 0; qGuard < 24; qGuard++) {
          const startBtn = root.querySelector<HTMLButtonElement>('[data-ls-start], [data-start-practice]');
          if (startBtn) {
            startBtn.click();
            await flush(20);
            continue;
          }
          const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]'));
          if (opts.length >= 2) {
            for (let attempt = 0; attempt < 3 && !document.querySelector('.feedback-bar'); attempt++) {
              offset += 2500;
              const open = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).filter((b) => !b.disabled);
              open[open.length - 1]?.click();
              await flush(20);
            }
          } else {
            const typedBox = root.querySelector<HTMLTextAreaElement | HTMLInputElement>('[data-ls-typed]');
            const wbPick = root.querySelector<HTMLButtonElement>('[data-wb-pick]');
            if (typedBox) {
              for (let attempt = 0; attempt < 2 && !document.querySelector('.feedback-bar'); attempt++) {
                offset += 2500;
                typedBox.value = 'sai-hoan-toan';
                typedBox.dispatchEvent(new Event('input', { bubbles: true }));
                await flush(10);
                root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
                await flush(20);
              }
            } else if (wbPick) {
              for (let attempt = 0; attempt < 2 && !document.querySelector('.feedback-bar'); attempt++) {
                offset += 2500;
                root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
                await flush(10);
                root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
                await flush(20);
              }
            } else {
              const skipBtn = root.querySelector<HTMLButtonElement>(
                '[data-ls-spskip], [data-ls-cant-listen], [data-skip-speak-snooze], [data-ls-stroke-skip]',
              );
              if (skipBtn) {
                skipBtn.click();
                await flush(20);
                continue;
              }
            }
          }
          const errBar = document.querySelector<HTMLElement>('.feedback-bar.is-err');
          if (errBar) {
            const explainBtn = errBar.querySelector<HTMLButtonElement>('[data-ls-explain]');
            expect(explainBtn).not.toBeNull();
            explainBtn!.click();
            let panel: HTMLElement | null = null;
            for (let w = 0; w < 20; w++) {
              await flush(25);
              panel = document.querySelector<HTMLElement>('.feedback-bar [data-deep-explain-panel]');
              if (panel) break;
            }
            expect(panel).not.toBeNull();
            expect(panel?.querySelectorAll('li').length ?? 0).toBeGreaterThanOrEqual(1);
            enPanelFound = true;
            break;
          }
          const nextBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
          if (!nextBtn) break;
          nextBtn.click();
          await flush(20);
        }
      } finally {
        cEn();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }
    expect(enPanelFound).toBe(true);
  }, 25000);

  it('2. D9: Chạm thẻ từ vựng ở màn làm quen (ZH & EN) và Sổ tay Chủ đề (ZH & JA) đều phản hồi DOM tức thì', async () => {
    // (a) Màn làm quen ZH
    window.location.hash = '#/duo/unit/1/1';
    const cZhIntro = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      const card0 = root.querySelector<HTMLButtonElement>('[data-intro-word="0"]');
      expect(card0).not.toBeNull();
      card0!.click();
      const active0 = root.querySelector<HTMLButtonElement>('[data-intro-word="0"]');
      expect(active0?.classList.contains('is-selected')).toBe(true);
      expect(active0?.getAttribute('aria-pressed')).toBe('true');
      expect(active0?.dataset.vocabActive).toBe('1');
      expect(root.querySelector('[data-vocab-status]')?.textContent).toContain('Đang nghe:');
    } finally {
      cZhIntro();
    }

    // (b) Màn làm quen EN
    window.location.hash = '#/en/lesson/1/1';
    const cEnIntro = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      const card0 = root.querySelector<HTMLButtonElement>('[data-ls-intro-word="0"]');
      expect(card0).not.toBeNull();
      card0!.click();
      const active0 = root.querySelector<HTMLButtonElement>('[data-ls-intro-word="0"]');
      expect(active0?.classList.contains('is-selected')).toBe(true);
      expect(active0?.getAttribute('aria-pressed')).toBe('true');
      expect(root.querySelector('[data-vocab-status]')?.textContent).toContain('Đang nghe:');
    } finally {
      cEnIntro();
    }

    // (c) Sổ tay Chủ đề ZH (LearningPathScreen — mở khoá Chặng 0 trước để kiểm Sổ tay chủ đề đã mở khoá theo Cụm J 70)
    skipFoundationStage('zh');
    window.location.hash = '#/path';
    const cZhPath = await renderLearningPathScreen(root);
    try {
      const gbBtn = root.querySelector<HTMLButtonElement>('[data-open-guidebook]');
      expect(gbBtn).not.toBeNull();
      gbBtn!.click();
      await flush(50);
      const modal = document.querySelector<HTMLElement>('.yw-guidebook-modal');
      expect(modal).not.toBeNull();
      const vocabCard = modal!.querySelector<HTMLButtonElement>('[data-gb-audio]');
      expect(vocabCard).not.toBeNull();
      vocabCard!.click();
      expect(vocabCard!.classList.contains('is-selected')).toBe(true);
      expect(vocabCard!.getAttribute('aria-pressed')).toBe('true');
      expect(modal!.querySelector('[data-vocab-status]')?.textContent).toContain('Đang nghe:');
    } finally {
      cZhPath();
      document.querySelectorAll('.yw-guidebook-modal').forEach((e) => e.remove());
    }

    // (d) Sổ tay Chủ đề JA (LangPathScreen — mở khoá Chặng 0 trước để kiểm Sổ tay chủ đề đã mở khoá)
    skipFoundationStage('ja');
    window.location.hash = '#/ja/path';
    const cJaPath = await renderLangPathScreen(root, 'ja');
    try {
      const gbBtn = root.querySelector<HTMLButtonElement>('[data-open-lang-gb]');
      expect(gbBtn).not.toBeNull();
      gbBtn!.click();
      await flush(30);
      const modal = document.querySelector<HTMLElement>('.yw-guidebook-modal');
      expect(modal).not.toBeNull();
      const vocabCard = modal!.querySelector<HTMLButtonElement>('[data-gb-speak]');
      expect(vocabCard).not.toBeNull();
      vocabCard!.click();
      expect(vocabCard!.classList.contains('is-selected')).toBe(true);
      expect(vocabCard!.getAttribute('aria-pressed')).toBe('true');
      expect(modal!.querySelector('[data-vocab-status]')?.textContent).toContain('Đang nghe:');
    } finally {
      cJaPath();
      document.querySelectorAll('.yw-guidebook-modal').forEach((e) => e.remove());
    }
  }, 25000);
});
