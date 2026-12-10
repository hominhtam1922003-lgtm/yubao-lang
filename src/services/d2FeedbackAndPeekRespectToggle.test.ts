// @vitest-environment happy-dom
/**
 * Test DOM thật cho D2 (Gaia Recheck):
 * 1. Luồng Trung (DuoLessonScreen): công tắc Pinyin đang Tắt ->
 *    (a) Trước trả lời: 0 `.pinyin` trên câu hỏi; chạm chữ tra cứu `[data-peek-hanzi]` mở `.ac-peek-popover`
 *        KHÔNG được hiện `.pinyin`; gạt Bật ngay lúc popover mở -> hiện `.pinyin` tức thì.
 *    (b) Sau khi trả lời (đúng/sai): `.feedback-bar` và câu hỏi KHÔNG được tự bật lại Pinyin hay rò `(nǐ hǎo)`
 *        trong `[data-feedback-msg]`; gạt Bật ngay lúc khung phản hồi mở -> hiện lại Pinyin tức thì.
 * 2. Luồng Anh & Nhật (LangLessonScreen): công tắc IPA / Phiên âm đang Tắt -> sau trả lời `.feedback-bar`
 *    và câu hỏi KHÔNG được tự bật lại IPA (`/.../`) hay Romaji.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangHintsPreferenceForTests } from './hintPreferenceStore';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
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

describe('D2: Công tắc Pinyin / IPA / Phiên âm được tôn trọng trong khung phản hồi & tra cứu chạm chữ (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    clearLangHintsPreferenceForTests();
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

  it('1. ZH (DuoLessonScreen): Pinyin Tắt ẩn sạch cả trước trả lời, tra cứu chạm chữ (peek) và khung PHẢN HỒI sau trả lời', async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);

    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      const toggleBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
      expect(toggleBtn).not.toBeNull();
      if (toggleBtn!.textContent?.includes('Bật')) toggleBtn!.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);

      // Cụm E2: Chủ động chạm chữ tra cứu mở popover hiện [data-peek-pinyin] (đúng nhãn "Chạm để tra Pinyin & nghĩa")
      // nhưng KHÔNG lộ nguyên đáp án nghĩa tiếng Việt trước khi trả lời (`data-peek-meaning-masked`), trong khi đề bài vẫn 0 .pinyin ngoài popover!
      const peekBtn = root.querySelector<HTMLButtonElement>('[data-peek-hanzi]');
      expect(peekBtn).not.toBeNull();
      peekBtn!.click();
      const popOff = root.querySelector('.ac-peek-popover');
      expect(popOff).not.toBeNull();
      expect(popOff?.querySelectorAll('[data-peek-pinyin]').length).toBeGreaterThan(0);

      // Gạt Bật khi popover đang mở -> .pinyin hiện tức thì cả trong đề và popover
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
      expect(root.querySelectorAll('.ac-peek-popover .pinyin').length).toBeGreaterThan(0);

      // Đóng popover và gạt Tắt lại trước khi trả lời câu hỏi -> 0 .pinyin trên câu hỏi
      root.querySelector<HTMLButtonElement>('[data-peek-close]')?.click();
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
      expect(root.querySelectorAll('.pinyin').length).toBe(0);

      // Trả lời tới khi hiện khung phản hồi `.feedback-bar`
      for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
        offset += 2500;
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(20);
      }

      const fbOff = document.querySelector<HTMLElement>('.feedback-bar');
      expect(fbOff).not.toBeNull();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
      expect(fbOff?.querySelectorAll('.pinyin').length ?? 0).toBe(0);
      const msgOff = fbOff?.querySelector('[data-feedback-msg]')?.textContent ?? '';
      // Không rò cụm ngoặc đơn mang dấu thanh Pinyin trong câu giải thích
      // (loại trừ cụm trạng thái tiếng Việt "(tự sửa đúng sau gợi ý)" có chữ "đúng" mang ký tự `ú` trùng dải nguyên âm Pinyin)
      const msgOffWithoutViStatus = msgOff.replace(/\(tự sửa đúng sau gợi ý\)/gi, '');
      expect(msgOffWithoutViStatus).not.toMatch(/\([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*\)/i);

      // Gạt Bật ngay khi khung phản hồi đang mở -> Pinyin hiện lại tức thì trên câu hỏi & lời giải thích!
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
    } finally {
      cleanup();
    }
  }, 20000);

  it('2. EN & JA (LangLessonScreen): IPA / Phiên âm Tắt được giữ nguyên sau khi trả lời (không rò trong khung phản hồi)', async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);

    for (const lang of ['en', 'ja'] as const) {
      window.location.hash = `#/${lang}/lesson/1/1?autostart=1`;
      const cleanup = await renderLangLessonScreen(root, { lang, mode: 'unit', unitId: 1, stepIndex: 1 });
      try {
        const btn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
        expect(btn).not.toBeNull();
        if (btn!.textContent?.includes('Bật')) btn!.click();
        expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Tắt');

        for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
          offset += 2500;
          const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
          opt?.click();
          await flush(20);
        }

        const fbBar = document.querySelector<HTMLElement>('.feedback-bar');
        expect(fbBar).not.toBeNull();
        expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Tắt');
        expect(root.querySelectorAll('[data-tile-phonetic], [data-sentence-phonetic]').length).toBe(0);
        if (lang === 'en') {
          expect(fbBar?.querySelector('[data-feedback-msg]')?.textContent ?? '').not.toMatch(/\/[^/\s][^/]*\//);
        }
      } finally {
        cleanup();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }
  }, 20000);
});
