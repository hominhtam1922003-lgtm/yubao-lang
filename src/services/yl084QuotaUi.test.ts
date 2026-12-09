// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI cho SPEC-YL-084 (+ YL-055, DT2-049):
 * 1. Nghi Duyệt riêng tư Safari (`suspectedPrivateMode = true`): banner `[data-shell-storage-warning="private-mode"]`
 *    hiển thị trên cả 3 ngôn ngữ ZH / EN / JA.
 * 2. Áp lực bộ nhớ cao (`quotaPressureHigh = true`): hiện `[data-shell-storage-warning="quota-high"]`
 *    và nút `[data-shell-purge-cache]` dọn cache media giữ nguyên tiến độ.
 * 3. Lỗi ghi / rơi RAM (`degraded`): hiện `[data-shell-storage-warning="ram-fallback"]`.
 * 4. ProfileScreen hiển thị thông tin dung lượng `[data-pr-storage-quota]` & nút `[data-pr-purge-media-cache]`.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle, type ProgressRecord, type SettingsRecord } from './db';
import {
  probeStorageEphemerality,
  recordIdbWriteFailure,
  resetStorageDiagnosticsForTests,
} from './storageGuard';

const SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

const PROGRESS: ProgressRecord = {
  id: 'main',
  xp: 40,
  weeklyXp: 40,
  weeklyResetKey: '',
  gems: 50,
  streak: 0,
  bestStreak: 0,
  freezesLeft: 1,
  dailyXp: 40,
  dailyXpDate: '2026-12-09',
  activeDates: [],
  frozenDates: [],
  completedLessons: [],
  totalReviews: 0,
  updatedAt: '2026-12-09T10:00:00Z',
};

const SETTINGS: SettingsRecord = {
  id: 'user',
  learnerName: 'Minh',
  activeLang: 'zh',
  track: 'co-ban',
  ageBand: 'adult',
  onboardingDone: true,
  onboardingVersion: 3,
  startingLevel: 1,
  dailyGoalMinutes: 10,
  pinyinMode: 'all',
  theme: 'light',
  updatedAt: '2026-12-09T10:00:00Z',
};

describe('SPEC-YL-084 (+ YL-055, DT2-049) Tab B UI: Banner bộ nhớ đầy / Duyệt riêng tư / Rơi RAM & dọn cache Profile', () => {
  beforeEach(async () => {
    installMemoryStorage();
    resetStorageDiagnosticsForTests();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    resetStorageDiagnosticsForTests();
    vi.restoreAllMocks();
  });

  it('1) YL-055 Duyệt riêng tư Safari (quota < 120 MiB): banner [data-shell-storage-warning="private-mode"] hiện trên cả ZH, EN, JA', async () => {
    await probeStorageEphemerality({
      userAgent: SAFARI_UA,
      storageApi: { estimate: async () => ({ usage: 2 * 1024 * 1024, quota: 64 * 1024 * 1024 }) },
      cachesApi: null,
    });

    const root = document.createElement('div');
    document.body.appendChild(root);
    for (const lang of ['zh', 'en', 'ja'] as const) {
      renderAppShell({ root, lang, progress: PROGRESS, settings: SETTINGS });
      const warn = root.querySelector<HTMLElement>('[data-shell-storage-warning="private-mode"]');
      expect(warn).toBeTruthy();
      expect(warn!.textContent).toContain('Duyệt riêng tư');
      expect(warn!.querySelector('[data-shell-purge-cache]')).toBeTruthy();
    }
  });

  it('2) YL-084 Áp lực quota >= 80% & DT2-049 Rơi RAM: hiện đúng loại banner cảnh báo + nút dọn cache hoạt động', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Áp lực quota cao (90%) -> banner quota-high
    await probeStorageEphemerality({
      userAgent: 'Mozilla/5.0 Chrome/124.0',
      storageApi: { estimate: async () => ({ usage: 90 * 1024 * 1024, quota: 100 * 1024 * 1024 }) },
      cachesApi: null,
    });
    renderAppShell({ root, lang: 'zh', progress: PROGRESS, settings: SETTINGS });
    expect(root.querySelector('[data-shell-storage-warning="quota-high"]')).toBeTruthy();

    // Bấm nút dọn đệm âm thanh trên banner -> hiển thị trạng thái đã kiểm tra/giải phóng
    root.querySelector<HTMLButtonElement>('[data-shell-purge-cache]')!.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(root.querySelector<HTMLElement>('[data-shell-purge-status]')?.style.display).toBe('block');

    // Ghi lỗi IDB (degraded / rơi RAM) -> banner ram-fallback
    resetStorageDiagnosticsForTests();
    recordIdbWriteFailure('progress', 'test:ram', new Error('IDB blocked'));
    renderAppShell({ root, lang: 'zh', progress: PROGRESS, settings: SETTINGS });
    expect(root.querySelector('[data-shell-storage-warning="ram-fallback"]')).toBeTruthy();
  });

  it('3) ProfileScreen hiển thị [data-pr-storage-quota] và nút [data-pr-purge-media-cache] giải phóng đệm giữ nguyên tiến độ', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderProfileScreen(root);

    expect(root.querySelector('[data-pr-storage-quota]')).toBeTruthy();
    const purgeBtn = root.querySelector<HTMLButtonElement>('[data-pr-purge-media-cache]');
    expect(purgeBtn).toBeTruthy();
    purgeBtn!.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(root.textContent).toContain('giữ nguyên');
    cleanup();
  });
});
