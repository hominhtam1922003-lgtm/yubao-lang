/**
 * Đồng hồ tin cậy & Chống lệch đồng hồ máy (`trustedClock.ts` — DT2-070, DT2-069):
 *
 * Bảo vệ đồng bộ tất cả các cơ chế nhạy cảm với thời gian:
 * 1. Streak (`srsEngine.ts`, `authService.ts`)
 * 2. XP Boost (`mistakeBank.ts`)
 * 3. XP tuần / weeklyResetKey (`srsEngine.ts`)
 * 4. XP ngày / dailyXpDate (`srsEngine.ts`)
 * 5. Hàng thẻ FSRS đến hạn (`srsEngine.ts`)
 * 6. Speaking Snooze (`recorder.ts`)
 * 7. Daily Quests (`langProgressStore.ts`)
 *
 * Cơ chế hoạt động:
 * - Neo mốc thời gian server (`syncServerClock(serverNowMs)`) khi đồng bộ đám mây thành công.
 * - Trong suốt phiên chạy, đối chiếu `Date.now()` với đồng hồ đơn điệu `performance.now()`:
 *   + Nếu thời gian trôi bình thường (`|wallDelta - perfDelta| <= 5 phút`), đồng hồ tin cậy tiến theo thực tế.
 *   + Nếu đồng hồ hệ thống bị chỉnh đột ngột (`±vài giờ` / `±3 ngày`), hệ thống phát hiện `clockSkewDetected`
 *     và giữ nguyên mốc tin cậy cộng với thời gian thực đã trôi theo `performance.now()`.
 * - Neo vạch cao nhất đã thấy (`maxSeenEpochMs`, `maxSeenIsoDate`) và múi giờ ban đầu (`tzOffsetMinutes`) vào bộ lưu trữ:
 *   + Lùi đồng hồ máy (kể cả sau reload) KHÔNG làm lùi `trustedNowMs` hoặc lùi ngày làm mới quest/dailyXp/weeklyXp.
 *   + Đổi múi giờ máy giữa ngày KHÔNG làm đứt chuỗi hoặc mở lại trần quest.
 */

import { safeStorageGetItem, safeStorageRemoveItem, safeStorageSetItem } from './storageGuard';

const TRUSTED_CLOCK_STORAGE_KEY = 'yubao-trusted-clock-v1';
const CLOCK_JUMP_THRESHOLD_MS = 5 * 60_000; // 5 phút
const DAY_MS = 86_400_000;

interface PersistedClockState {
  maxSeenEpochMs: number;
  maxSeenIsoDate: string;
  tzOffsetMinutes: number;
  serverOffsetMs?: number;
  lastServerSyncEpochMs?: number;
}

interface SessionClockAnchor {
  baseEpochMs: number;
  basePerfMs: number;
  lastWallMs: number;
  lastPerfMs: number;
  tzOffsetMinutes: number;
  serverAnchored: boolean;
  clockSkewDetected: boolean;
  lastSkewDeltaMs: number;
}

let sessionAnchor: SessionClockAnchor | null = null;
let testMonotonicOffsetMs = 0;

function readPerfNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    const v = performance.now();
    if (Number.isFinite(v)) return v + testMonotonicOffsetMs;
  }
  return testMonotonicOffsetMs;
}

function readPersistedClock(): PersistedClockState | null {
  try {
    const raw = safeStorageGetItem(TRUSTED_CLOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedClockState>;
    if (typeof parsed.maxSeenEpochMs !== 'number' || !Number.isFinite(parsed.maxSeenEpochMs)) {
      return null;
    }
    const tz =
      typeof parsed.tzOffsetMinutes === 'number' && Number.isFinite(parsed.tzOffsetMinutes)
        ? Math.max(-840, Math.min(840, Math.round(parsed.tzOffsetMinutes)))
        : new Date().getTimezoneOffset();
    return {
      maxSeenEpochMs: parsed.maxSeenEpochMs,
      maxSeenIsoDate:
        typeof parsed.maxSeenIsoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.maxSeenIsoDate)
          ? parsed.maxSeenIsoDate
          : formatEpochAsIsoDate(parsed.maxSeenEpochMs, tz),
      tzOffsetMinutes: tz,
      serverOffsetMs:
        typeof parsed.serverOffsetMs === 'number' && Number.isFinite(parsed.serverOffsetMs)
          ? parsed.serverOffsetMs
          : undefined,
      lastServerSyncEpochMs:
        typeof parsed.lastServerSyncEpochMs === 'number' && Number.isFinite(parsed.lastServerSyncEpochMs)
          ? parsed.lastServerSyncEpochMs
          : undefined,
    };
  } catch {
    return null;
  }
}

function persistClockState(st: PersistedClockState): void {
  safeStorageSetItem(TRUSTED_CLOCK_STORAGE_KEY, JSON.stringify(st), 'trustedClock:persist');
}

/** Format mốc epoch UTC sang YYYY-MM-DD theo múi giờ cố định `tzOffsetMinutes` (giống Date.getTimezoneOffset: VN = -420). */
export function formatEpochAsIsoDate(epochMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(epochMs - tzOffsetMinutes * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Tính khóa tuần (thứ Hai YYYY-MM-DD) từ một chuỗi ngày YYYY-MM-DD độc lập múi giờ hệ thống. */
export function isoDateToWeekKey(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = dt.getUTCDay() || 7; // 1=Mon..7=Sun
  dt.setUTCDate(dt.getUTCDate() - dow + 1);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/** Cộng/trừ `deltaDays` ngày trên chuỗi YYYY-MM-DD theo lịch UTC thuần (miễn nhiễm DST & múi giờ). */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function ensureSessionAnchor(): SessionClockAnchor {
  if (sessionAnchor) return sessionAnchor;

  const wallNow = Date.now();
  const perfNow = readPerfNowMs();
  const persisted = readPersistedClock();
  const tzOffsetMinutes = persisted?.tzOffsetMinutes ?? new Date(wallNow).getTimezoneOffset();

  // Nếu có mốc lệch server từ trước, áp offset đó để ước lượng giờ chuẩn;
  // đồng thời không bao giờ cho đồng hồ lùi về trước vạch `maxSeenEpochMs` đã ghi nhận.
  const estimatedEpoch =
    persisted?.serverOffsetMs !== undefined ? wallNow + persisted.serverOffsetMs : wallNow;
  const baseEpochMs = persisted ? Math.max(estimatedEpoch, persisted.maxSeenEpochMs) : estimatedEpoch;
  const skewedAtBoot = persisted ? estimatedEpoch < persisted.maxSeenEpochMs - CLOCK_JUMP_THRESHOLD_MS : false;

  sessionAnchor = {
    baseEpochMs,
    basePerfMs: perfNow,
    lastWallMs: wallNow,
    lastPerfMs: perfNow,
    tzOffsetMinutes,
    serverAnchored: persisted?.serverOffsetMs !== undefined,
    clockSkewDetected: skewedAtBoot,
    lastSkewDeltaMs: skewedAtBoot && persisted ? estimatedEpoch - persisted.maxSeenEpochMs : 0,
  };

  const todayIso = formatEpochAsIsoDate(baseEpochMs, tzOffsetMinutes);
  const maxSeenIsoDate =
    persisted && persisted.maxSeenIsoDate > todayIso ? persisted.maxSeenIsoDate : todayIso;
  persistClockState({
    maxSeenEpochMs: Math.max(baseEpochMs, persisted?.maxSeenEpochMs ?? 0),
    maxSeenIsoDate,
    tzOffsetMinutes,
    serverOffsetMs: persisted?.serverOffsetMs,
    lastServerSyncEpochMs: persisted?.lastServerSyncEpochMs,
  });

  return sessionAnchor;
}

/**
 * Neo đồng hồ tin cậy theo mốc thời gian trả về từ server (Firestore / HTTP Date / đồng bộ đám mây).
 * Luôn ưu tiên mốc server hơn đồng hồ máy cục bộ (DT2-070).
 */
export function syncServerClock(serverEpochMs: number, tzOffsetMinutes?: number): void {
  if (!Number.isFinite(serverEpochMs) || serverEpochMs <= 0) return;
  const wallNow = Date.now();
  const perfNow = readPerfNowMs();
  const persisted = readPersistedClock();
  const tz = tzOffsetMinutes ?? sessionAnchor?.tzOffsetMinutes ?? persisted?.tzOffsetMinutes ?? new Date(serverEpochMs).getTimezoneOffset();
  const offsetMs = serverEpochMs - wallNow;
  const skewed = Math.abs(offsetMs) > CLOCK_JUMP_THRESHOLD_MS;

  sessionAnchor = {
    baseEpochMs: serverEpochMs,
    basePerfMs: perfNow,
    lastWallMs: wallNow,
    lastPerfMs: perfNow,
    tzOffsetMinutes: tz,
    serverAnchored: true,
    clockSkewDetected: skewed,
    lastSkewDeltaMs: skewed ? -offsetMs : 0,
  };

  const serverIso = formatEpochAsIsoDate(serverEpochMs, tz);
  persistClockState({
    maxSeenEpochMs: serverEpochMs,
    maxSeenIsoDate: serverIso,
    tzOffsetMinutes: tz,
    serverOffsetMs: offsetMs,
    lastServerSyncEpochMs: serverEpochMs,
  });
}

/**
 * Trả về mốc thời gian tin cậy (ms từ epoch UTC).
 * Nếu đồng hồ máy bị chỉnh nhảy vọt ±vài giờ / ±nhiều ngày trong phiên, bỏ qua cú nhảy giả
 * và tiến theo đồng hồ đơn điệu `performance.now()`.
 */
export function getTrustedNowMs(): number {
  const anchor = ensureSessionAnchor();
  const wallNow = Date.now();
  const perfNow = readPerfNowMs();
  const perfDelta = Math.max(0, perfNow - anchor.lastPerfMs);
  const wallDelta = wallNow - anchor.lastWallMs;
  const drift = wallDelta - perfDelta;

  if (Math.abs(drift) > CLOCK_JUMP_THRESHOLD_MS) {
    anchor.clockSkewDetected = true;
    anchor.lastSkewDeltaMs = drift;
  }

  anchor.lastWallMs = wallNow;
  anchor.lastPerfMs = perfNow;

  // Luôn tính theo đồng hồ đơn điệu kể từ mốc neo tin cậy (không bị kéo theo khi đồng hồ máy nhảy ±3 ngày!)
  const monotonicNow = anchor.baseEpochMs + Math.max(0, perfNow - anchor.basePerfMs);

  const persisted = readPersistedClock();
  const effectiveNow = persisted ? Math.max(monotonicNow, persisted.maxSeenEpochMs) : monotonicNow;

  // Cập nhật vạch cao nhất định kỳ (mỗi >= 60s để tránh ghi storage liên tục)
  if (!persisted || effectiveNow - persisted.maxSeenEpochMs >= 60_000) {
    const iso = formatEpochAsIsoDate(effectiveNow, anchor.tzOffsetMinutes);
    persistClockState({
      maxSeenEpochMs: effectiveNow,
      maxSeenIsoDate: persisted && persisted.maxSeenIsoDate > iso ? persisted.maxSeenIsoDate : iso,
      tzOffsetMinutes: anchor.tzOffsetMinutes,
      serverOffsetMs: persisted?.serverOffsetMs,
      lastServerSyncEpochMs: persisted?.lastServerSyncEpochMs,
    });
  }

  return Math.round(effectiveNow);
}

export function getTrustedNowDate(): Date {
  return new Date(getTrustedNowMs());
}

export function getTrustedNowIso(): string {
  return new Date(getTrustedNowMs()).toISOString();
}

export function getTrustedIsoDate(): string {
  const anchor = ensureSessionAnchor();
  const nowMs = getTrustedNowMs();
  const computed = formatEpochAsIsoDate(nowMs, anchor.tzOffsetMinutes);
  const persisted = readPersistedClock();
  if (persisted && persisted.maxSeenIsoDate > computed && !anchor.serverAnchored) {
    return persisted.maxSeenIsoDate;
  }
  return computed;
}

export function getTrustedWeekKey(): string {
  return isoDateToWeekKey(getTrustedIsoDate());
}

export function getTrustedClockStatus(): {
  trustedNowMs: number;
  trustedIsoDate: string;
  serverAnchored: boolean;
  clockSkewDetected: boolean;
  lastSkewDeltaMs: number;
} {
  const nowMs = getTrustedNowMs();
  const anchor = ensureSessionAnchor();
  return {
    trustedNowMs: nowMs,
    trustedIsoDate: getTrustedIsoDate(),
    serverAnchored: anchor.serverAnchored,
    clockSkewDetected: anchor.clockSkewDetected,
    lastSkewDeltaMs: anchor.lastSkewDeltaMs,
  };
}

/**
 * Kiểm tra xem mốc hết hạn (vd XP Boost / Speaking Snooze) có hợp lệ không,
 * đồng thời kẹp trần tối đa `maxDurationMs` tính từ `getTrustedNowMs()`
 * để chặn timestamp tương lai giả (+3 ngày / +1 năm) lây qua đồng bộ hoặc đồng hồ máy.
 */
export function clampFutureDeadlineMs(expiresAtMs: number, maxDurationMs: number): number {
  const nowMs = getTrustedNowMs();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) return 0;
  return Math.min(expiresAtMs, nowMs + Math.max(0, maxDurationMs));
}

/**
 * Kiểm tra một ngày YYYY-MM-DD có nằm trong quá khứ/hiện tại hợp lệ không
 * (loại ngày tương lai xa hơn ngày tin cậy > 1 ngày).
 */
export function isPlausibleActivityDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const maxAllowed = shiftIsoDate(getTrustedIsoDate(), 0);
  return isoDate <= maxAllowed;
}

/** Dùng trong bài test tự động để mô phỏng thời gian thật trôi qua (độc lập với chỉnh đồng hồ máy). */
export function advanceTrustedMonotonicMsForTests(deltaMs: number): void {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
  ensureSessionAnchor();
  testMonotonicOffsetMs += deltaMs;
}

/** Dùng trong bài test tự động để khởi tạo lại đồng hồ tin cậy sạch giữa các test case. */
export function resetTrustedClockForTests(initialEpochMs?: number, tzOffsetMinutes = -420): void {
  sessionAnchor = null;
  testMonotonicOffsetMs = 0;
  safeStorageRemoveItem(TRUSTED_CLOCK_STORAGE_KEY, 'trustedClock:resetForTests');
  if (typeof initialEpochMs === 'number' && Number.isFinite(initialEpochMs)) {
    syncServerClock(initialEpochMs, tzOffsetMinutes);
  }
}

export { DAY_MS };
