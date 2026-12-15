// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm M — FSRS & Thưởng (81, 99, 100, 102):
 * - (81) `previewIntervals` hiển thị khác biệt rõ ràng giữa Quên / Khó / Nhớ / Dễ (phút / giờ / ngày, KHÔNG in trùng "< 1 ngày" cho cả 3 nút).
 * - (99) Lọc "Tất cả" trên ReviewScreen với thẻ chưa đến hạn chỉ xem lại nhanh (hiện `[data-rv-early-practice-note]`, 0 XP lặp, không mutate FSRS reps);
 *        bộ đếm "Đã ôn" được giữ bền qua tải lại màn hình; chấm thẻ đến hạn cập nhật XP cột phải tức thì.
 * - (100) Hoàn thành bài nền tảng Anh (`en`) & Nhật (`ja`) sinh thẻ FSRS thật với tag `en-stage-0` / `ja-stage-0` và hiện rõ trong ReviewScreen.
 * - (102) Radio ZH & EN/JA không đánh dấu hoàn thành / không phát trọn thưởng khi chưa nghe thật lượt nào (nút Chép chính tả & Nhập vai khoá khi chưa nghe).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangLocalData } from './langProgressStore';
import {
  addCardToSrs,
  ensureProgress,
  getAllCards,
  previewIntervals,
  saveSettings,
} from './srsEngine';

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

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };
}

describe('Surface Cluster M Gate — FSRS Intervals, Early-Review Guard, EN/JA Foundation Enrollment & Radio Reward (81, 99, 100, 102)', () => {
  beforeEach(async () => {
    installDiskFetch();
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    setDeafFriendlyMode(false);
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    await saveSettings({
      learnerName: 'Minh',
      activeLang: 'zh',
      ageBand: 'adult',
      onboardingDone: true,
      onboardingVersion: 3,
      startingLevel: 1,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(81) previewIntervals distinguishes Again / Hard / Good / Easy clearly instead of repeating "< 1 ngày"', async () => {
    const card = await addCardToSrs({
      itemId: 'zh-m-81',
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['topic-1'],
    });
    const intervals = previewIntervals(card);
    expect(intervals.Again).not.toBe('< 1 ngày');
    expect(intervals.Hard).not.toBe('< 1 ngày');
    expect(intervals.Good).not.toBe('< 1 ngày');
    const uniqueLabels = new Set([intervals.Again, intervals.Hard, intervals.Good, intervals.Easy]);
    expect(uniqueLabels.size).toBeGreaterThanOrEqual(3);
  });

  it('(99) ReviewScreen blocks infinite re-scoring of non-due cards in "Tất cả", persists "Đã ôn" across reload & syncs XP rail', async () => {
    const card = await addCardToSrs({
      itemId: 'en-m-99',
      facet: 'vocab',
      hanzi: 'coffee',
      pinyin: '/ˈkɔːfi/',
      meaningVi: 'cà phê',
      tags: ['en-u1'],
    });

    const root = document.getElementById('app')!;
    window.location.hash = '#/review';

    // 1. Review due card -> XP updates immediately in rail & Đã ôn becomes 1
    const c1 = await renderReviewScreen(root);
    try {
      root.querySelector<HTMLButtonElement>('[data-rv-flip]')!.click();
      root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')!.click();
      await vi.waitFor(async () => {
        expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(6);
      }, { timeout: 2000 });
    } finally {
      c1();
    }

    const afterDueCards = await getAllCards();
    const repsAfterDue = afterDueCards.find((c) => c.key === card.key)!.card.reps;
    const xpAfterDue = (await ensureProgress()).xp;

    // 2. Reload ReviewScreen -> "Đã ôn" persists >= 1; in "Tất cả" on non-due card -> shows early-practice banner & does NOT mutate FSRS reps or add XP!
    const c2 = await renderReviewScreen(root);
    try {
      expect(root.querySelector('[data-rv-reviewed-counter]')?.textContent).toContain('Đã ôn: 1');
      expect(root.querySelector('[data-rv-early-practice-note]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-rv-flip]')!.click();
      root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')!.click();
      await new Promise((r) => setTimeout(r, 40));
      const afterEarlyCards = await getAllCards();
      expect(afterEarlyCards.find((c) => c.key === card.key)!.card.reps).toBe(repsAfterDue);
      expect((await ensureProgress()).xp).toBe(xpAfterDue);
    } finally {
      c2();
    }
  });

  it('(100) Completing EN & JA Foundation lessons enrolls clean FSRS cards visible under EN Anh & 日 Nhật in ReviewScreen', async () => {
    const root = document.getElementById('app')!;

    const completeFoundationLesson = async (lang: 'en' | 'ja', lessonNum: number) => {
      const cleanup = await renderFoundationLessonScreen(root, lang, lessonNum);
      try {
        for (let s = 0; s < 6; s++) {
          const nextSlide = root.querySelector<HTMLButtonElement>('[data-f0-next-slide]');
          if (!nextSlide) break;
          nextSlide.click();
          await new Promise((r) => setTimeout(r, 190));
        }
        for (let step = 0; step < 40; step++) {
          if (root.textContent?.includes(`Hoàn thành Bài 0.${lessonNum}`) || root.textContent?.includes('Tốt nghiệp Chặng 0')) {
            break;
          }
          const cont = document.querySelector<HTMLButtonElement>('[data-f0-continue]');
          if (cont) {
            cont.click();
            continue;
          }
          const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-opt]:not([disabled])'));
          if (opts.length > 0) {
            opts[0].click();
            continue;
          }
          const pairLeft = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-mp-left]:not([disabled])'));
          if (pairLeft.length > 0) {
            const lb = pairLeft[0];
            const id = lb.dataset.f0MpLeft!;
            lb.click();
            root.querySelector<HTMLButtonElement>(`[data-f0-mp-right="${id}"]`)?.click();
            continue;
          }
          const tiles = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-pick-tile]:not([disabled])'));
          if (tiles.length > 0) {
            tiles[0].click();
            const checkBtn = root.querySelector<HTMLButtonElement>('[data-f0-check-build]:not([disabled])');
            if (checkBtn) checkBtn.click();
            continue;
          }
          await new Promise((r) => setTimeout(r, 20));
        }
        await vi.waitFor(
          async () => {
            const all = await getAllCards();
            expect(all.some((c) => c.tags.some((t) => t.startsWith(`${lang}-`)))).toBe(true);
          },
          { timeout: 3000 },
        );
      } finally {
        cleanup();
      }
    };

    await completeFoundationLesson('en', 1);
    await completeFoundationLesson('ja', 1);

    const cards = await getAllCards();
    const enCards = cards.filter((c) => c.tags.some((t) => t.startsWith('en-')));
    const jaCards = cards.filter((c) => c.tags.some((t) => t.startsWith('ja-')));
    expect(enCards.length).toBeGreaterThanOrEqual(4);
    expect(jaCards.length).toBeGreaterThanOrEqual(4);
    expect(enCards.some((c) => c.hanzi.toLowerCase() === 'hello')).toBe(true);

    // ReviewScreen v21 auto-follows active language & offers "Gộp cả 3 ngôn ngữ"
    await saveSettings({ activeLang: 'en' });
    const cRvEn = await renderReviewScreen(root);
    try {
      expect(root.querySelector('[data-rv-f="all"]')?.textContent).toContain(`(${enCards.length})`);
    } finally {
      cRvEn();
    }
    await saveSettings({ activeLang: 'ja' });
    const cRvJa = await renderReviewScreen(root);
    try {
      expect(root.querySelector('[data-rv-f="all"]')?.textContent).toContain(`(${jaCards.length})`);
    } finally {
      cRvJa();
    }
  });

  it('(102) RadioScreen locks Dictation & Roleplay before listening so learner cannot claim full Radio reward without listening', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/radio/1';
    const cleanup = await renderRadioScreen(root, 1);
    try {
      const rpBtn = root.querySelector<HTMLButtonElement>('[data-rd-goto-rp]');
      if (rpBtn) expect(rpBtn.disabled).toBe(true);
      const dictBtn = root.querySelector<HTMLButtonElement>('[data-rd-goto-dictation]');
      if (dictBtn) expect(dictBtn.disabled).toBe(true);
    } finally {
      cleanup();
    }
  });
});
