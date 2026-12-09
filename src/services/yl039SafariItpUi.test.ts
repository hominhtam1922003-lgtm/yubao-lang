// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI cho SPEC-YL-039 (+ YL-053):
 * 1. Guest trên iPhone Safari tab có tiến độ (xp > 0): hiện `[data-shell-ios-itp-card]` trên ZH/EN/JA,
 *    bấm `[data-itp-show-a2hs]` bung hướng dẫn 2 bước kèm cảnh báo kho tách biệt YL-053 + link #/profile.
 * 2. Không làm phiền trước Bài 1: Guest iOS Safari tab với xp === 0 -> 0 hiển thị `[data-shell-ios-itp-card]`.
 * 3. Cooldown 7 ngày dùng trustedClock: bấm `[data-itp-dismiss]` -> ẩn ngay; +6 ngày vẫn ẩn; +7 ngày + 1 phút -> hiện lại.
 * 4. Standalone PWA lần đầu mở (Guest, xp === 0): hiện `[data-shell-pwa-first-open]` (YL-053), 0 `[data-shell-ios-itp-card]`.
 * 5. Đã đăng nhập hoặc Desktop Chrome hoặc Zalo WebView -> 0 `[data-shell-ios-itp-card]`.
 * 6. ProfileScreen hiển thị chip `[data-pr-storage-tier]` trung thực theo tier bảo vệ.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { setAuthUserForTests } from './authService';
import { clearAllDbStores, resetDbHandle, type ProgressRecord, type SettingsRecord } from './db';
import { resetSafariItpGuardForTests } from './safariItpGuard';
import { advanceTrustedMonotonicMsForTests, resetTrustedClockForTests } from './trustedClock';

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const ZALO_IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo/24.04.01';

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

function setMockUa(ua: string, standalone = false) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'platform', { value: ua.includes('iPhone') ? 'iPhone' : 'Win32', configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: ua.includes('iPhone') ? 5 : 0, configurable: true });
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
}

function makeProgress(xp: number): ProgressRecord {
  return {
    id: 'main',
    xp,
    weeklyXp: xp,
    weeklyResetKey: '',
    gems: 50,
    streak: 0,
    bestStreak: xp > 0 ? 1 : 0,
    freezesLeft: 1,
    dailyXp: xp,
    dailyXpDate: '2026-12-09',
    activeDates: [],
    frozenDates: [],
    completedLessons: xp > 0 ? ['t1-l1'] : [],
    totalReviews: 0,
    updatedAt: '2026-12-09T10:00:00Z',
  };
}

const BASE_SETTINGS: SettingsRecord = {
  id: 'user',
  learnerName: 'Bạn Học',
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

describe('SPEC-YL-039 (+ YL-053) Tab B UI: Thẻ bảo vệ Safari ITP, kho tách biệt PWA & chip Profile', () => {
  const origUa = navigator.userAgent;

  beforeEach(async () => {
    installMemoryStorage();
    resetTrustedClockForTests();
    resetSafariItpGuardForTests();
    setAuthUserForTests(null);
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    setAuthUserForTests(null);
    setMockUa(origUa, false);
    resetTrustedClockForTests();
    vi.restoreAllMocks();
  });

  it('1) Guest iPhone Safari tab: 0 hiện trước Bài 1 (xp=0); hiện khi xp>=10 trên ZH/EN/JA + hướng dẫn YL-053 + cooldown 7 ngày', () => {
    setMockUa(IPHONE_SAFARI_UA, false);
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Chưa học bài 1 (xp = 0) -> KHÔNG hiện thẻ làm phiền
    renderAppShell({ root, lang: 'zh', progress: makeProgress(0), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // Đã có tiến độ (xp = 20) -> hiện trên cả 3 ngôn ngữ ZH, EN, JA
    for (const lang of ['zh', 'en', 'ja'] as const) {
      renderAppShell({ root, lang, progress: makeProgress(20), settings: BASE_SETTINGS });
      const card = root.querySelector('[data-shell-ios-itp-card]');
      expect(card).toBeTruthy();
      expect(card!.textContent).toContain('Giữ an toàn tiến độ trên iPhone/iPad');
    }

    // Bấm mở hướng dẫn 2 bước -> chứa rõ cảnh báo kho tách biệt YL-053 + link #/profile
    const stepsEl = root.querySelector<HTMLElement>('[data-itp-a2hs-steps]')!;
    expect(stepsEl.style.display).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-itp-show-a2hs]')!.click();
    expect(stepsEl.style.display).toBe('block');
    expect(stepsEl.textContent).toContain('kho riêng với tab Safari');
    expect(stepsEl.querySelector('a[href="#/profile"]')).toBeTruthy();

    // Bấm "Nhắc lại sau 7 ngày" -> ẩn ngay, +6 ngày vẫn ẩn, +7 ngày + 1 phút -> hiện lại
    root.querySelector<HTMLButtonElement>('[data-itp-dismiss]')!.click();
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    advanceTrustedMonotonicMsForTests(6 * 24 * 60 * 60_000);
    renderAppShell({ root, lang: 'zh', progress: makeProgress(20), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    advanceTrustedMonotonicMsForTests(24 * 60 * 60_000 + 60_000);
    renderAppShell({ root, lang: 'zh', progress: makeProgress(20), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeTruthy();
  });

  it('2) Standalone PWA lần đầu mở (YL-053) hiện thẻ khôi phục; Desktop / Signed-in / Zalo WebView không hiện thẻ Safari ITP', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Standalone PWA, Guest, xp = 0 -> hiện [data-shell-pwa-first-open], 0 [data-shell-ios-itp-card]
    setMockUa(IPHONE_SAFARI_UA, true);
    renderAppShell({ root, lang: 'zh', progress: makeProgress(0), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-pwa-first-open]')).toBeTruthy();
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // Standalone PWA, Guest, xp > 0 -> ẩn cả 2 thẻ
    renderAppShell({ root, lang: 'zh', progress: makeProgress(30), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-pwa-first-open]')).toBeNull();
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // Desktop Chrome -> 0 thẻ ITP
    setMockUa(DESKTOP_CHROME_UA, false);
    renderAppShell({ root, lang: 'zh', progress: makeProgress(50), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // Zalo WebView trên iOS -> nhường cho banner WebView YL-052, 0 thẻ ITP đè chồng
    setMockUa(ZALO_IOS_UA, false);
    renderAppShell({ root, lang: 'zh', progress: makeProgress(50), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // iPhone Safari tab nhưng đã đăng nhập -> 0 thẻ ITP
    setMockUa(IPHONE_SAFARI_UA, false);
    setAuthUserForTests({ uid: 'u-ios', displayName: 'Lan', email: 'lan@test.com', phoneNumber: null, photoURL: null, provider: 'email' });
    renderAppShell({ root, lang: 'zh', progress: makeProgress(50), settings: BASE_SETTINGS });
    expect(root.querySelector('[data-shell-ios-itp-card]')).toBeNull();

    // ProfileScreen hiện chip trạng thái lưu bền [data-pr-storage-tier]
    const cleanupPr = await renderProfileScreen(root);
    const chip = root.querySelector<HTMLElement>('[data-pr-storage-tier]');
    expect(chip).toBeTruthy();
    expect(chip!.dataset.prStorageTier).toBe('cloud-protected');
    cleanupPr();
  });
});
