// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho DT2-049 (IndexedDB mở lỗi -> rơi sang DB trong RAM phải hiện cảnh báo mất-lưu-trữ ngay khi khởi động & trong phiên học):
 * 1. Mô phỏng `indexedDB` không khả dụng -> `isUsingMemoryFallbackDb() === true`, có lý do lỗi & tăng bộ đếm lỗi lưu trữ.
 * 2. Ngay lúc mở app vào `OnboardingScreen`, `AppShell` và `renderFocusShell`: cả 3 đều lập tức hiện banner cảnh báo mất tiến độ khi tải lại trang (không cho học lặng lẽ trên RAM).
 * 3. Khi IndexedDB hoạt động bình thường (`fake-indexeddb`): 0 banner RAM-fallback xuất hiện.
 */

import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderAppShell, renderFocusShell } from '../components/AppShell';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import {
  getMemoryFallbackReason,
  isUsingMemoryFallbackDb,
  resetDbHandle,
  type ProgressRecord,
  type SettingsRecord,
} from './db';
import { ensureSettings } from './srsEngine';
import { getStorageDiagnostics, resetStorageDiagnosticsForTests } from './storageGuard';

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

function makeSettings(): SettingsRecord {
  return {
    id: 'user',
    learnerName: 'Khách',
    ageBand: 'adult',
    track: 'co-ban',
    dailyGoalMinutes: 10,
    pinyinMode: 'all',
    theme: 'light',
    activeLang: 'zh',
    onboardingDone: true,
    onboardingVersion: 4,
    voiceCloudAllowed: false,
    updatedAt: '2026-12-09T10:00:00Z',
  };
}

function makeProgress(): ProgressRecord {
  return {
    id: 'main',
    xp: 0,
    weeklyXp: 0,
    weeklyResetKey: '',
    gems: 50,
    streak: 0,
    bestStreak: 0,
    freezesLeft: 0,
    dailyXp: 0,
    dailyXpDate: '2026-12-09',
    activeDates: [],
    frozenDates: [],
    completedLessons: [],
    totalReviews: 0,
    updatedAt: '2026-12-09T10:00:00Z',
  };
}

describe('DT2-049: Cảnh báo tức thì khi IndexedDB mở lỗi và rơi sang DB trong RAM', () => {
  const realIndexedDb = globalThis.indexedDB;

  beforeEach(async () => {
    installMemoryStorage();
    resetStorageDiagnosticsForTests();
    Object.defineProperty(globalThis, 'indexedDB', { value: realIndexedDb, configurable: true, writable: true });
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(async () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: realIndexedDb, configurable: true, writable: true });
    await resetDbHandle();
  });

  it('1. Khi IndexedDB bị chặn/không khả dụng: OnboardingScreen, AppShell và FocusShell đều hiện cảnh báo RAM-fallback ngay lập tức', async () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true, writable: true });
    await resetDbHandle();

    // Mở DB ở chế độ không có IndexedDB -> rơi RAM fallback + ghi nhận lý do & bộ đếm
    await ensureSettings();
    expect(isUsingMemoryFallbackDb()).toBe(true);
    expect(getMemoryFallbackReason()).toBeTruthy();
    expect(getStorageDiagnostics().idbWriteFailureCount).toBeGreaterThanOrEqual(1);

    const root = document.getElementById('app')!;

    // 1a. OnboardingScreen (màn khởi động đầu tiên khi IDB trống/lỗi)
    const cleanOb = await renderOnboardingScreen(root);
    const obBanner = root.querySelector('[data-ram-fallback-banner]');
    expect(obBanner).not.toBeNull();
    expect(obBanner?.textContent).toContain('RAM');
    expect(obBanner?.textContent).toContain('mất khi tải lại trang');
    cleanOb();

    // 1b. AppShell
    renderAppShell({ root, progress: makeProgress(), settings: makeSettings() });
    const shellWarn = root.querySelector('[data-shell-storage-warning="ram-fallback"]');
    expect(shellWarn).not.toBeNull();
    expect(shellWarn?.textContent).toContain('RAM');

    // 1c. FocusShell (trong bài học)
    renderFocusShell({ root, progressPct: 25, accentVar: '#0F766E' });
    const focusBanner = root.querySelector('[data-ram-fallback-banner]');
    expect(focusBanner).not.toBeNull();
    expect(focusBanner?.textContent).toContain('RAM');
  });

  it('2. Khi IndexedDB hoạt động bình thường: 0 cảnh báo RAM-fallback trên cả 3 màn hình', async () => {
    await ensureSettings();
    expect(isUsingMemoryFallbackDb()).toBe(false);

    const root = document.getElementById('app')!;
    const cleanOb = await renderOnboardingScreen(root);
    expect(root.querySelector('[data-ram-fallback-banner]')).toBeNull();
    cleanOb();

    renderAppShell({ root, progress: makeProgress(), settings: makeSettings() });
    expect(root.querySelector('[data-shell-storage-warning="ram-fallback"]')).toBeNull();

    renderFocusShell({ root, progressPct: 25, accentVar: '#0F766E' });
    expect(root.querySelector('[data-ram-fallback-banner]')).toBeNull();
  });
});
