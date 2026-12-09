/**
 * Bộ Quản Lý Trạng Thái Bảo Vệ Safari ITP 7 Ngày & Kho Tách Biệt PWA (`safariItpGuard.ts` — YL-039 & YL-053):
 * - Đọc trạng thái lưu bền đã có từ `cacheBudgetManager.ts` (`getStoragePersistenceDiagnostics()`) —
 *   TUYỆT ĐỐI KHÔNG gọi trùng API xin lưu bền (duy nhất 1 điểm gọi tại `cacheBudgetManager.ts`).
 * - Chỉ cảnh báo đúng nhóm rủi ro thật: Guest (chưa đăng nhập) trên tab WebKit iOS/iPadOS chưa cài Home Screen
 *   VÀ đã có tiến độ học thật (`xp > 0` / `completedLessons.length > 0` / `activeDates.length > 0`),
 *   không bao giờ chắn trước Bài 1 (`YL-010`) và không chồng lên banner In-App WebView (`YL-052`).
 * - Mốc ẩn 7 ngày dùng 100% đồng hồ tin cậy `getTrustedNowMs()` + `clampFutureDeadlineMs()` (`DT2-070`).
 */

import { getStoragePersistenceDiagnostics } from './cacheBudgetManager';
import type { ProgressRecord } from './db';
import { detectPlatformEnv, type PlatformEnvSnapshot } from './platformEnv';
import {
  safeStorageGetItem,
  safeStorageRemoveItem,
  safeStorageSetItem,
} from './storageGuard';
import { clampFutureDeadlineMs, getTrustedNowMs } from './trustedClock';

export const ITP_DISMISS_UNTIL_KEY = 'yubao-ios-itp-dismiss-until-v1';
export const PWA_WELCOME_DISMISSED_KEY = 'yubao-pwa-first-open-dismissed-v1';
export const ITP_DISMISS_TTL_MS = 7 * 24 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

export type ItpProtectionTier =
  | 'cloud-protected'      // Đã đăng nhập -> đồng bộ cloud bảo vệ
  | 'pwa-standalone'       // Đã cài Home Screen -> WebKit miễn trừ ITP
  | 'persisted-granted'    // Trình duyệt xác nhận storage.persisted() === true
  | 'at-risk-safari-tab'   // Guest trên tab WebKit iOS -> CẦN BẢO VỆ
  | 'non-ios-guest';       // Desktop/Android Guest -> không chịu WebKit ITP 7 ngày

export interface ItpGuardBannerDecision {
  tier: ItpProtectionTier;
  /** Hiện thẻ bảo vệ ITP (chỉ true khi tier === 'at-risk-safari-tab' && hasProgress && chưa bị dismiss trong 7 ngày). */
  showItpWarningCard: boolean;
  /** Mức khẩn cấp cao hơn khi đã có >= 3 ngày học hoặc >= 150 XP mà vẫn chưa bảo vệ. */
  urgency: 'gentle' | 'elevated';
  /** Hiện thẻ hướng dẫn khôi phục khi vừa cài Home Screen mở lần đầu thấy xp === 0 (YL-053). */
  showPwaFirstOpenRecoveryCard: boolean;
  /** Số ngày còn lại trước khi nhắc lại nếu user đã bấm "Để sau". */
  dismissCooldownDaysRemaining: number;
}

function readDismissUntilMs(): number {
  const raw = safeStorageGetItem(ITP_DISMISS_UNTIL_KEY);
  if (!raw) return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return clampFutureDeadlineMs(parsed, ITP_DISMISS_TTL_MS);
}

/** Ghi nhận người học chọn "Nhắc lại sau 7 ngày" bằng đồng hồ tin cậy (DT2-070). */
export function dismissSafariItpWarningFor7Days(): number {
  const untilMs = clampFutureDeadlineMs(getTrustedNowMs() + ITP_DISMISS_TTL_MS, ITP_DISMISS_TTL_MS);
  safeStorageSetItem(ITP_DISMISS_UNTIL_KEY, String(untilMs), 'safariItpGuard:dismiss7d');
  return untilMs;
}

/** Ghi nhận người học đã đóng thẻ chào lần đầu mở PWA Home Screen (YL-053). */
export function dismissPwaFirstOpenRecoveryCard(): void {
  safeStorageSetItem(PWA_WELCOME_DISMISSED_KEY, '1', 'safariItpGuard:dismissPwaWelcome');
}

export function resetSafariItpGuardForTests(): void {
  safeStorageRemoveItem(ITP_DISMISS_UNTIL_KEY, 'safariItpGuard:reset');
  safeStorageRemoveItem(PWA_WELCOME_DISMISSED_KEY, 'safariItpGuard:reset');
}

export function evaluateSafariItpGuard(opts: {
  env?: PlatformEnvSnapshot;
  isSignedIn: boolean;
  progress: Pick<ProgressRecord, 'xp' | 'completedLessons' | 'activeDates'>;
  /** Cho phép test/UI truyền tường minh cờ persisted (mặc định đọc từ `getStoragePersistenceDiagnostics()`). */
  persistedOverride?: boolean;
}): ItpGuardBannerDecision {
  const env = opts.env ?? detectPlatformEnv();
  const persisted =
    typeof opts.persistedOverride === 'boolean'
      ? opts.persistedOverride
      : getStoragePersistenceDiagnostics().persisted;

  let tier: ItpProtectionTier;
  if (opts.isSignedIn) {
    tier = 'cloud-protected';
  } else if (env.isStandalonePwa) {
    tier = 'pwa-standalone';
  } else if (persisted) {
    tier = 'persisted-granted';
  } else if (env.isIosSafariTab) {
    tier = 'at-risk-safari-tab';
  } else {
    tier = 'non-ios-guest';
  }

  const xp = Math.max(0, Number(opts.progress.xp ?? 0) || 0);
  const completedCount = Array.isArray(opts.progress.completedLessons) ? opts.progress.completedLessons.length : 0;
  const activeDaysCount = Array.isArray(opts.progress.activeDates) ? opts.progress.activeDates.length : 0;
  const hasMeaningfulProgress = xp > 0 || completedCount > 0 || activeDaysCount > 0;

  const nowMs = getTrustedNowMs();
  const dismissUntilMs = readDismissUntilMs();
  const remainingMs = Math.max(0, dismissUntilMs - nowMs);
  const dismissCooldownDaysRemaining = remainingMs > 0 ? Math.ceil(remainingMs / DAY_MS) : 0;

  const showItpWarningCard =
    tier === 'at-risk-safari-tab' && hasMeaningfulProgress && remainingMs === 0;

  const urgency: 'gentle' | 'elevated' = activeDaysCount >= 3 || xp >= 150 ? 'elevated' : 'gentle';

  const pwaWelcomeDismissed = safeStorageGetItem(PWA_WELCOME_DISMISSED_KEY) === '1';
  const showPwaFirstOpenRecoveryCard =
    env.isStandalonePwa &&
    !opts.isSignedIn &&
    xp === 0 &&
    completedCount === 0 &&
    !pwaWelcomeDismissed;

  return {
    tier,
    showItpWarningCard,
    urgency,
    showPwaFirstOpenRecoveryCard,
    dismissCooldownDaysRemaining,
  };
}
