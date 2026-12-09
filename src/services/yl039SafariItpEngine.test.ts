/**
 * Bộ kiểm thử đơn vị tầng Engine & Lưu trữ cho YL-039 (+ YL-053 theo SPEC-YL-039-SAFARI-ITP.md):
 * 1. Ma trận nhận diện chính xác 100% 6 thiết bị (iPhone Safari tab, iPadOS 17 MacIntel + touch,
 *    iPhone PWA standalone, iPhone đã đăng nhập, Desktop/Android Chrome Guest, Zalo/FB In-App WebView).
 * 2. Chống làm phiền trước Bài 1 (xp === 0 -> showItpWarningCard === false; xp >= 10 -> true; >= 3 ngày hoặc >= 150 XP -> elevated).
 * 3. Cooldown 7 ngày dùng 100% `trustedClock`: bấm dismiss -> ẩn; +6 ngày -> vẫn ẩn; +7 ngày + 1 phút -> hiện lại.
 * 4. Giao điểm `YL-053` (`showPwaFirstOpenRecoveryCard`): standalone + Guest + xp === 0 -> true; có XP/đăng nhập/dismiss -> false.
 * 5. Cổng tĩnh chống trùng gọi `navigator.storage.persist()`: duy nhất `src/services/cacheBudgetManager.ts` gọi `storage.persist(`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetStoragePersistenceDiagnosticsForTests } from './cacheBudgetManager';
import { detectPlatformEnv } from './platformEnv';
import {
  dismissPwaFirstOpenRecoveryCard,
  dismissSafariItpWarningFor7Days,
  evaluateSafariItpGuard,
  resetSafariItpGuardForTests,
} from './safariItpGuard';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { advanceTrustedMonotonicMsForTests, DAY_MS, resetTrustedClockForTests } from './trustedClock';

function installMemoryLocalStorage() {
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
}

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPADOS_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const CHROME_DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const ZALO_IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo/240501';

describe('YL-039 & YL-053 (Engine): Nhận diện Safari ITP 7 ngày, cooldown 7 ngày trustedClock & chống trùng storage.persist', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetStoragePersistenceDiagnosticsForTests();
    resetTrustedClockForTests(Date.UTC(2026, 11, 9, 8, 0, 0));
    resetSafariItpGuardForTests();
  });

  it('nhận diện chính xác 100% ma trận 6 thiết bị (iPhone Safari, iPadOS MacIntel, PWA standalone, signed-in, Desktop, Zalo WebView)', () => {
    const progressWithXp = { xp: 40, completedLessons: ['zh:t1:s1'], activeDates: ['2026-12-09'] };

    // 1) iPhone Safari tab (Guest) -> at-risk-safari-tab + showItpWarningCard = true
    const envIphoneTab = detectPlatformEnv({
      userAgent: IPHONE_SAFARI_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });
    expect(envIphoneTab.isIos).toBe(true);
    expect(envIphoneTab.isIosSafari).toBe(true);
    expect(envIphoneTab.isIosSafariTab).toBe(true);
    const dec1 = evaluateSafariItpGuard({ env: envIphoneTab, isSignedIn: false, progress: progressWithXp });
    expect(dec1.tier).toBe('at-risk-safari-tab');
    expect(dec1.showItpWarningCard).toBe(true);
    expect(dec1.urgency).toBe('gentle');

    // 2) iPadOS 17 giả dạng MacIntel + maxTouchPoints = 5 -> vẫn bắt chuẩn isIosSafariTab = true
    const envIpadTab = detectPlatformEnv({
      userAgent: IPADOS_DESKTOP_UA,
      platform: 'MacIntel',
      maxTouchPoints: 5,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });
    expect(envIpadTab.isIos).toBe(true);
    expect(envIpadTab.isIosSafariTab).toBe(true);
    expect(evaluateSafariItpGuard({ env: envIpadTab, isSignedIn: false, progress: progressWithXp }).tier).toBe('at-risk-safari-tab');

    // 3) iPhone PWA Home Screen (standalone = true) -> pwa-standalone, 0 hiện cảnh báo ITP
    const envPwa = detectPlatformEnv({
      userAgent: IPHONE_SAFARI_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: true,
      displayModeStandalone: true,
    });
    expect(envPwa.isStandalonePwa).toBe(true);
    expect(envPwa.isIosSafariTab).toBe(false);
    const decPwa = evaluateSafariItpGuard({ env: envPwa, isSignedIn: false, progress: progressWithXp });
    expect(decPwa.tier).toBe('pwa-standalone');
    expect(decPwa.showItpWarningCard).toBe(false);

    // 4) iPhone đã đăng nhập -> cloud-protected, 0 hiện cảnh báo ITP
    const decSigned = evaluateSafariItpGuard({ env: envIphoneTab, isSignedIn: true, progress: progressWithXp });
    expect(decSigned.tier).toBe('cloud-protected');
    expect(decSigned.showItpWarningCard).toBe(false);

    // 5) Desktop Chrome Guest -> non-ios-guest, 0 hiện cảnh báo ITP
    const envDesktop = detectPlatformEnv({
      userAgent: CHROME_DESKTOP_UA,
      platform: 'Win32',
      maxTouchPoints: 0,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });
    expect(envDesktop.isIos).toBe(false);
    const decDesktop = evaluateSafariItpGuard({ env: envDesktop, isSignedIn: false, progress: progressWithXp });
    expect(decDesktop.tier).toBe('non-ios-guest');
    expect(decDesktop.showItpWarningCard).toBe(false);

    // 6) Zalo In-App WebView trên iOS -> nhường banner cho YL-052, 0 chồng banner ITP
    const envZalo = detectPlatformEnv({
      userAgent: ZALO_IOS_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });
    expect(envZalo.isInAppBrowser).toBe(true);
    expect(envZalo.isIosSafariTab).toBe(false);
    expect(evaluateSafariItpGuard({ env: envZalo, isSignedIn: false, progress: progressWithXp }).showItpWarningCard).toBe(false);
  });

  it('chống làm phiền trước Bài 1, nâng urgency khi >= 3 ngày/150 XP, cooldown 7 ngày theo trustedClock & luồng YL-053 PWA mới mở', () => {
    const envIphoneTab = detectPlatformEnv({
      userAgent: IPHONE_SAFARI_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });

    // Chưa có tiến độ (trước Bài 1) -> showItpWarningCard = false
    const beforeL1 = evaluateSafariItpGuard({
      env: envIphoneTab,
      isSignedIn: false,
      progress: { xp: 0, completedLessons: [], activeDates: [] },
    });
    expect(beforeL1.tier).toBe('at-risk-safari-tab');
    expect(beforeL1.showItpWarningCard).toBe(false);

    // Đạt >= 3 ngày học hoặc >= 150 XP -> urgency = 'elevated'
    const elevated = evaluateSafariItpGuard({
      env: envIphoneTab,
      isSignedIn: false,
      progress: { xp: 160, completedLessons: ['zh:t1:s1'], activeDates: ['2026-12-07', '2026-12-08', '2026-12-09'] },
    });
    expect(elevated.showItpWarningCard).toBe(true);
    expect(elevated.urgency).toBe('elevated');

    // Cooldown 7 ngày dùng trustedClock
    dismissSafariItpWarningFor7Days();
    const rightAfter = evaluateSafariItpGuard({
      env: envIphoneTab,
      isSignedIn: false,
      progress: { xp: 160, completedLessons: ['zh:t1:s1'], activeDates: ['2026-12-09'] },
    });
    expect(rightAfter.showItpWarningCard).toBe(false);
    expect(rightAfter.dismissCooldownDaysRemaining).toBe(7);

    // +6 ngày -> vẫn ẩn
    advanceTrustedMonotonicMsForTests(6 * DAY_MS);
    const day6 = evaluateSafariItpGuard({
      env: envIphoneTab,
      isSignedIn: false,
      progress: { xp: 160, completedLessons: ['zh:t1:s1'], activeDates: ['2026-12-09'] },
    });
    expect(day6.showItpWarningCard).toBe(false);
    expect(day6.dismissCooldownDaysRemaining).toBe(1);

    // +1 ngày + 1 phút (tổng 7 ngày 1 phút) -> hiện lại đúng hạn
    advanceTrustedMonotonicMsForTests(DAY_MS + 60_000);
    const day7Plus = evaluateSafariItpGuard({
      env: envIphoneTab,
      isSignedIn: false,
      progress: { xp: 160, completedLessons: ['zh:t1:s1'], activeDates: ['2026-12-09'] },
    });
    expect(day7Plus.showItpWarningCard).toBe(true);
    expect(day7Plus.dismissCooldownDaysRemaining).toBe(0);

    // Giao điểm YL-053: PWA Home Screen mở lần đầu (Guest, xp === 0) -> showPwaFirstOpenRecoveryCard = true
    const envPwa = detectPlatformEnv({
      userAgent: IPHONE_SAFARI_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: true,
      displayModeStandalone: true,
    });
    expect(
      evaluateSafariItpGuard({
        env: envPwa,
        isSignedIn: false,
        progress: { xp: 0, completedLessons: [], activeDates: [] },
      }).showPwaFirstOpenRecoveryCard,
    ).toBe(true);
    expect(
      evaluateSafariItpGuard({
        env: envPwa,
        isSignedIn: true,
        progress: { xp: 0, completedLessons: [], activeDates: [] },
      }).showPwaFirstOpenRecoveryCard,
    ).toBe(false);
    dismissPwaFirstOpenRecoveryCard();
    expect(
      evaluateSafariItpGuard({
        env: envPwa,
        isSignedIn: false,
        progress: { xp: 0, completedLessons: [], activeDates: [] },
      }).showPwaFirstOpenRecoveryCard,
    ).toBe(false);
  });

  it('duy nhất src/services/cacheBudgetManager.ts gọi storage.persist() trong toàn bộ src/ (không trùng API lưu bền)', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const callers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(abs);
        else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
          const body = fs.readFileSync(abs, 'utf8');
          if (/storage\??\.persist\s*\(/.test(body) || /storageApi\.persist\s*\(/.test(body)) {
            callers.push(path.relative(process.cwd(), abs).replace(/\\/g, '/'));
          }
        }
      }
    };
    walk(srcRoot);
    expect(callers).toEqual(['src/services/cacheBudgetManager.ts']);
  });
});
