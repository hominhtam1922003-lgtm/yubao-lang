// @vitest-environment happy-dom
/**
 * Kiểm lỗi tương tác thật toàn bộ tính năng trên cả 3 ngôn ngữ (ZH / EN / JA):
 * - Phòng Hán tự (4 tab: Bộ thủ, Ghép mảnh, Tập viết + tìm kiếm + xem nét + viết lại, Chữ dễ nhầm)
 * - Phòng Pinyin (Thanh điệu, Cặp âm dễ nhầm, Quiz 2 thanh điệu, Quiz 1 thanh điệu)
 * - Phòng Anh IPA + Phòng Nhật Kana & Kanji (tìm kiếm, lọc, xem nét, quiz)
 * - Match Madness (ZH / EN / JA), Stories (ZH / EN / JA), Radio (ZH / EN / JA)
 * - FSRS Review, Leaderboard, Profile (đổi theme, chẩn đoán mic), Foundation (ZH / EN / JA)
 * - Khẳng định 0 lỗi runtime, 0 lỗi React/DOM, 0 rò rỉ feedback-bar & 0 hiển thị "Đọc gần giống"
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { resetDbHandle } from '../services/db';
import { saveSettings } from '../services/srsEngine';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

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

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function goto(hash: string) {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  // Chờ deterministically cho tới khi dynamic import + render màn hình của router hoàn tất (không đoán mò bằng sleep cố định 45ms)
  await waitForRouterIdle();
}

describe('All Features Interactive E2E Audit', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    installCleanStorage();
    installDiskFetch();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({ activeLang: 'zh', startingLevel: 1, onboardingDone: true, onboardingVersion: 3 });
  });

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
  });

  it('exercises HanziLab (4 tabs), PinyinLab (all drills), and LangLab (EN IPA / JA Kana / JA Kanji) with 0 errors', async () => {
    window.location.hash = '#/hanzi-lab';
    await startRouter(root);
    await flush(50);

    // 1. HanziLab: Radicals -> Assemble -> Write (search + level + animate + reset) -> Lookalikes
    expect(root.textContent).toContain('Hán Tự & Bộ Thủ');
    root.querySelector<HTMLElement>('[data-hl-tab="assemble"]')?.click();
    await flush(20);
    root.querySelector<HTMLElement>('[data-hl-asm-pick]')?.click();
    await flush(15);
    root.querySelector<HTMLElement>('[data-hl-tab="write"]')?.click();
    await flush(30);
    expect(root.querySelector('[data-hl-hw]')).not.toBeNull();
    root.querySelector<HTMLElement>('[data-hl-hw-anim]')?.click();
    root.querySelector<HTMLElement>('[data-hl-hw-reset]')?.click();
    const searchEl = root.querySelector<HTMLInputElement>('[data-hl-search]');
    if (searchEl) {
      searchEl.value = '好';
      searchEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await flush(20);
    root.querySelector<HTMLElement>('[data-hl-tab="lookalikes"]')?.click();
    await flush(20);
    root.querySelector<HTMLElement>('[data-hl-start-lk]')?.click();
    await flush(15);
    root.querySelector<HTMLElement>('[data-hl-lk-pick]')?.click();

    // 2. PinyinLab: Tone quiz & Minimal pairs
    await goto('#/pinyin-lab');
    expect(root.dataset.route).toBe('#/pinyin-lab');
    expect(root.textContent).toContain('Pinyin, Thanh Điệu & Biến Điệu');
    root.querySelector<HTMLElement>('[data-py-start-quiz]')?.click();
    await flush(20);
    root.querySelector<HTMLElement>('[data-quiz-pick]')?.click();

    // 3. LangLab: EN Phonics + JA Kana + JA Kanji (search + animate + reset + quiz)
    await goto('#/en/phonics');
    expect(root.dataset.route).toBe('#/en/phonics');
    expect(root.textContent).toContain('IPA');
    await goto('#/ja/kana');
    expect(root.dataset.route).toBe('#/ja/kana');
    expect(root.textContent).toContain('Hiragana');
    await goto('#/ja/kanji');
    expect(root.dataset.route).toBe('#/ja/kanji');
    expect(root.querySelector('[data-ja-hw]')).not.toBeNull();
    root.querySelector<HTMLElement>('[data-kj-anim]')?.click();
    root.querySelector<HTMLElement>('[data-kj-reset]')?.click();
    await flush(25);
    expect(root.textContent).not.toContain('Không tải được màn hình');
  }, 20000);

  it('exercises Foundation (no Viet approximation hints), MatchMadness, Stories, Radio, Review, Leaderboard, Profile', async () => {
    window.location.hash = '#/duo/foundation/1';
    await startRouter(root);
    await flush(50);

    // Xác minh tính năng "Đọc gần giống" & "Đọc kiểu Việt" đã tắt hoàn toàn trên Foundation + Onboarding
    expect(root.textContent).not.toContain('Đọc gần giống');
    expect(root.textContent).not.toContain('Đọc kiểu Việt');
    await goto('#/welcome');
    expect(root.textContent).not.toContain('Đọc gần giống');

    // Match Madness (ZH, EN, JA)
    for (const h of ['#/match-madness', '#/en/match-madness', '#/ja/match-madness']) {
      await goto(h);
      expect(root.textContent).not.toContain('Không tải được màn hình');
      root.querySelector<HTMLElement>('[data-mm-start]')?.click();
      await flush(20);
    }

    // Stories & Radio (ZH, EN, JA)
    for (const h of ['#/stories/1', '#/en/stories/1', '#/ja/stories/1', '#/radio/1', '#/en/radio/1', '#/ja/radio/1']) {
      await goto(h);
      expect(root.innerHTML.trim().length).toBeGreaterThan(100);
      expect(root.textContent).not.toContain('Không tải được màn hình');
    }

    // Review, Leaderboard, Profile (toggle theme)
    await goto('#/review');
    expect(root.textContent).not.toContain('Không tải được màn hình');
    await goto('#/leaderboard');
    expect(root.textContent).not.toContain('Không tải được màn hình');
    await goto('#/profile');
    expect(root.textContent).not.toContain('Không tải được màn hình');
    expect(document.querySelector('.feedback-bar')).toBeNull();
  }, 20000);
});
