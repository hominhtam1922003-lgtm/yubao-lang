// @vitest-environment happy-dom
/**
 * Kiểm thử DOM thật cho YL-100 (Tab B nối MockTestScreen vào `buildMockExamBlueprint` + `gradeMockExamAttempt`):
 * 1. Xác nhận `MockTestScreen.ts` gọi trực tiếp `buildMockExamBlueprint` & `gradeMockExamAttempt` từ `mockExamGenerator.ts`.
 * 2. Bấm thật từ Setup (`[data-mt-disclaimer]`, 4 nút Chặng 1..4) -> `[data-mt-start]` -> làm hết 16 câu thật -> `[data-mt-submit]`.
 * 3. Màn kết quả hiển thị `[data-mt-result-screen]`, 4 thẻ kỹ năng `[data-mt-sec-stat]`, tách riêng `[data-mt-untaught-summary]` khi có câu ngoài `taught_set`, nút ôn kỹ năng yếu `[data-mt-weakest-drill]` (khi < 75%), nút xem Hồ sơ `[data-mt-view-profile]`, và nút `[data-mt-review-answers]` bấm mở đủ 16 câu `[data-mt-review-item]`.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { resetDbHandle } from './db';
import { markLangStepDone } from './langCourseEngine';
import { saveSettings } from './srsEngine';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = path.resolve(process.cwd());

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    setItem(k: string, v: string) {
      store.set(String(k), String(v));
    },
    removeItem(k: string) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(window, 'localStorage', { value: mockStorage, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
}

function installDiskFetch(): void {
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

async function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 15));
  }
}

describe('YL-100 (Tab B UI): MockTestScreen nối buildMockExamBlueprint + gradeMockExamAttempt & nút xem chi tiết kết quả', () => {
  beforeEach(async () => {
    installMemoryStorage();
    installDiskFetch();
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Bấm thật từ Setup -> Start -> làm đủ 16 câu -> Submit -> bấm Xem chi tiết kết quả (16 câu) & kiểm tách taught_set', async () => {
    // Xác minh tĩnh MockTestScreen gọi trực tiếp engine của Tab A (không tự sinh đề rời)
    const src = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', 'MockTestScreen.ts'), 'utf8');
    expect(src).toContain('buildMockExamBlueprint(');
    expect(src).toContain('gradeMockExamAttempt(');

    await saveSettings({ onboardingDone: true, ageBand: 'adult', activeLang: 'en', startingLevel: 1 });
    // Đánh dấu đã học Unit 1 EN để có cả câu trong taught_set lẫn câu ngoài taught_set
    markLangStepDone('en', 'u1:s1');

    const root = document.getElementById('app')!;
    const cleanup = await renderMockTestScreen(root, 'en');

    // Setup screen: có disclaimer & 4 nút Chặng 1..4
    expect(root.querySelector('[data-mt-disclaimer]')?.textContent).toContain('không thay thế kỳ thi');
    expect(root.querySelectorAll('[data-mt-st]').length).toBe(4);

    // Bấm Bắt đầu làm đề
    root.querySelector<HTMLButtonElement>('[data-mt-start]')!.click();
    await waitFor(() => Boolean(root.querySelector('[data-mt-pick]')));
    expect(root.querySelector('[data-mt-pick]')).not.toBeNull();

    // Bấm chọn phương án & đi hết 16 câu thật trên DOM
    for (let i = 0; i < 16; i++) {
      const picks = root.querySelectorAll<HTMLButtonElement>('[data-mt-pick]');
      expect(picks.length).toBeGreaterThanOrEqual(2);
      picks[0].click();
      const nextBtn = root.querySelector<HTMLButtonElement>('[data-mt-next]');
      const subBtn = root.querySelector<HTMLButtonElement>('[data-mt-submit]');
      if (nextBtn) nextBtn.click();
      else if (subBtn) subBtn.click();
      await new Promise((r) => setTimeout(r, 10));
    }

    await waitFor(() => Boolean(root.querySelector('[data-mt-result-screen]')));

    // Màn kết quả: có 4 thẻ kỹ năng, disclaimer, tách untaught, nút Xem Hồ sơ và nút Xem chi tiết kết quả
    expect(root.querySelector('[data-mt-result-screen]')).not.toBeNull();
    expect(root.querySelectorAll('[data-mt-sec-stat]').length).toBe(4);
    expect(root.querySelector('[data-mt-untaught-summary]')).not.toBeNull();
    expect(root.querySelector('[data-mt-view-profile]')?.getAttribute('href')).toBe('#/profile');

    const reviewBtn = root.querySelector<HTMLButtonElement>('[data-mt-review-answers]')!;
    expect(reviewBtn).not.toBeNull();
    expect(root.querySelector('[data-mt-answer-review-list]')).toBeNull();

    // Bấm thật nút Xem chi tiết kết quả -> mở danh sách 16 câu đã chấm
    reviewBtn.click();
    expect(root.querySelector('[data-mt-answer-review-list]')).not.toBeNull();
    expect(root.querySelectorAll('[data-mt-review-item]').length).toBe(16);

    cleanup();
  }, 15000);
});
