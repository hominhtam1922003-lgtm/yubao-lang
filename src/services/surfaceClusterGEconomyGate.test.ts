// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm G — Kinh tế & Thưởng (Sổ lỗi live Gaia):
 * - (43) Nhiệm vụ ngày chưa đạt điều kiện thực tế tuyệt đối không cho nhận Ngọc (cả tầng service lẫn UI).
 * - (59) Cửa hàng Ngọc (XP Boost ×2 / Gói Luyện Tuần) bắt buộc mở hộp xác nhận ghi rõ giá + quyền lợi;
 *        bấm 1 lần hoặc Huỷ / nhấn Esc tuyệt đối không trừ Ngọc.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  clearLangLocalData,
  getDailyAcademyQuests,
  markDailyQuestClaimed,
  recordDailyQuestProgress,
} from './langProgressStore';
import {
  earnGems,
  ensureProgress,
  ensureSettings,
  getGems,
  PRACTICE_PASS_GEM_PRICE,
  recordStudyActivity,
  XP_BOOST_GEM_PRICE,
} from './srsEngine';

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

describe('Surface Cluster G Gate — Economy & Rewards (43, 59)', () => {
  beforeEach(async () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(43) blocks claiming any uncompleted daily quest in both service & UI, and allows claiming once real conditions are met', async () => {
    // 0 XP, 0 lessons, 0 highAcc/symbols -> ALL 3 quests must refuse claim!
    expect(markDailyQuestClaimed('xp', { todayXp: 0, dailyGoalXp: 50 })).toBe(false);
    expect(markDailyQuestClaimed('xp')).toBe(false);
    expect(markDailyQuestClaimed('lesson')).toBe(false);
    expect(markDailyQuestClaimed('mastery')).toBe(false);

    // Partial progress (1 lesson, 2 symbols, 20 XP < 50 goal) -> STILL blocked!
    recordDailyQuestProgress({ lessons: 1, symbols: 2 });
    await recordStudyActivity({ xpEarned: 20, source: 'lesson', activityKey: 'test:partial' });
    expect(markDailyQuestClaimed('xp', { todayXp: 20, dailyGoalXp: 50 })).toBe(false);
    expect(markDailyQuestClaimed('lesson')).toBe(false);
    expect(markDailyQuestClaimed('mastery')).toBe(false);

    // Even if someone injects a fake claim button in the DOM before completion, AppShell re-verifies live state
    const root = document.getElementById('app')!;
    const progBefore = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root, progress: progBefore, settings });
    expect(root.querySelectorAll('[data-claim-dq]').length).toBe(0);

    // Complete all 3 quests legitimately
    recordDailyQuestProgress({ lessons: 1, symbols: 1 });
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'test:done' });
    const afterEarn = await ensureProgress();
    const quests = getDailyAcademyQuests(afterEarn.dailyXp, 50);
    expect(quests.every((q) => q.completed && !q.claimed)).toBe(true);

    renderAppShell({ root, progress: afterEarn, settings });
    const claimBtns = root.querySelectorAll<HTMLButtonElement>('[data-claim-dq]');
    expect(claimBtns.length).toBe(3);

    const gemsBeforeClaim = getGems(afterEarn);
    claimBtns[0].click();
    await new Promise((r) => setTimeout(r, 25));
    expect(getGems(await ensureProgress())).toBeGreaterThan(gemsBeforeClaim);
  });

  it('(59) Gem Shop requires explicit confirmation modal showing price & benefits; Cancel/Esc never deducts Gems', async () => {
    await earnGems(200); // 250 Gems total
    const root = document.getElementById('app')!;
    const prog = await ensureProgress();
    const settings = await ensureSettings();
    const initialGems = getGems(prog);
    renderAppShell({ root, progress: prog, settings });

    // Click XP Boost once -> modal appears with price & benefits, 0 Gems deducted yet
    root.querySelector<HTMLButtonElement>('[data-buy-boost]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    const boostModal = document.querySelector<HTMLElement>('[data-gem-shop-confirm-modal="xp-boost"]');
    expect(boostModal).not.toBeNull();
    expect(boostModal!.textContent).toContain(`${XP_BOOST_GEM_PRICE} Ngọc`);
    expect(boostModal!.textContent).toContain('Nhân đôi');
    expect(getGems(await ensureProgress())).toBe(initialGems);

    // Press Escape -> modal closes, still 0 Gems deducted
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-gem-shop-confirm-modal]')).toBeNull();
    expect(getGems(await ensureProgress())).toBe(initialGems);

    // Click Weekly Pass -> modal appears with price & FSRS +50% XP benefit -> Cancel keeps Gems intact
    root.querySelector<HTMLButtonElement>('[data-buy-pass]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    const passModal = document.querySelector<HTMLElement>('[data-gem-shop-confirm-modal="weekly-pass"]');
    expect(passModal).not.toBeNull();
    expect(passModal!.textContent).toContain(`${PRACTICE_PASS_GEM_PRICE} Ngọc`);
    expect(passModal!.textContent).toContain('+50% XP');
    passModal!.querySelector<HTMLButtonElement>('[data-gem-confirm-cancel]')!.click();
    expect(document.querySelector('[data-gem-shop-confirm-modal]')).toBeNull();
    expect(getGems(await ensureProgress())).toBe(initialGems);

    // Click Weekly Pass again & Confirm -> deducts exact price
    root.querySelector<HTMLButtonElement>('[data-buy-pass]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    document.querySelector<HTMLButtonElement>('[data-gem-shop-confirm-modal="weekly-pass"] [data-gem-confirm-ok]')!.click();
    await new Promise((r) => setTimeout(r, 25));
    expect(getGems(await ensureProgress())).toBe(initialGems - PRACTICE_PASS_GEM_PRICE);
  });
});
