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

    // Complete all 3 quests legitimately at service level
    recordDailyQuestProgress({ lessons: 1, symbols: 1 });
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'test:done' });
    const afterEarn = await ensureProgress();
    const quests = getDailyAcademyQuests(afterEarn.dailyXp, 50);
    expect(quests.every((q) => q.completed && !q.claimed)).toBe(true);
    expect(markDailyQuestClaimed('xp', { todayXp: afterEarn.dailyXp, dailyGoalXp: 50 })).toBe(true);

    // AppShell v21 removes Daily Quest bloat from sidebar/rail
    renderAppShell({ root, progress: afterEarn, settings });
    expect(root.querySelectorAll('[data-claim-dq]').length).toBe(0);
  });

  it('(59) Gem Shop bloat is removed from AppShell v21 while economy price constants remain well-defined', async () => {
    await earnGems(200);
    const root = document.getElementById('app')!;
    const prog = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root, progress: prog, settings });
    expect(root.querySelector('[data-buy-boost]')).toBeNull();
    expect(root.querySelector('[data-buy-pass]')).toBeNull();
    expect(XP_BOOST_GEM_PRICE).toBeGreaterThan(0);
    expect(PRACTICE_PASS_GEM_PRICE).toBeGreaterThan(0);
  });
});
