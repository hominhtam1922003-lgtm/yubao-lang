/**
 * DT2-060 + DT2-082:
 * - DT2-082: Tính lại streak hiệu lực trực tiếp từ dữ kiện ngày học/ngày bảo vệ (`activeDates`, `frozenDates`)
 *   khi hiển thị trên AppShell (cả 3 điểm hiển thị), KHÔNG đọc mù trường `progress.streak` lưu sẵn đã cũ sau ngày nghỉ.
 * - DT2-060: Nối đường tiêu thụ Bảo vệ chuỗi (Streak Freeze) ngay khi mở app sau ngày bỏ lỡ:
 *   + Có freeze >= số ngày bỏ lỡ (tối đa MAX_STREAK_FREEZES): tự động trừ freeze, ghi `frozenDates`,
 *     cập nhật `freezesLedger.spent[devId]` (tương thích DT2-057), giữ nguyên chuỗi và hiển thị `❄` trên lịch 7 ngày.
 *   + Không có freeze: streak hiệu lực về 0 ngay khi mở app (giữ nguyên toàn bộ XP, Ngọc, bestStreak, bài đã học).
 */

import { getDb, type CurrencyLedger, type ProgressRecord } from './db';
import {
  computeStreak,
  MAX_STREAK_FREEZES,
  readProgressAndSettingsUnlocked,
  todayIsoDate,
} from './srsEngine';
import {
  getOrCreateDeviceId,
  PROGRESS_MUTATION_LOCK,
  recordIdbWriteFailure,
  withExclusiveLock,
} from './storageGuard';
import { getTrustedNowIso, isPlausibleActivityDate, shiftIsoDate } from './trustedClock';

export interface StreakDisplayPreview {
  effectiveStreak: number;
  effectiveFreezesLeft: number;
  effectiveFrozenDates: string[];
  willConsumeFreeze: boolean;
  cushionedDates: string[];
  freezeTooltipVi: string;
}

function cloneFreezeLedger(ledger: CurrencyLedger | undefined, fallbackBalance: number): CurrencyLedger {
  if (ledger && typeof ledger === 'object') {
    return {
      initial: Number.isFinite(ledger.initial) ? ledger.initial : fallbackBalance,
      earned: { ...(ledger.earned ?? {}) },
      spent: { ...(ledger.spent ?? {}) },
    };
  }
  return {
    initial: Math.max(0, Math.round(fallbackBalance)),
    earned: {},
    spent: {},
  };
}

/**
 * Tính toán đồng bộ trạng thái streak & freeze hiệu lực tại thời điểm mở app (theo đồng hồ tin cậy DT2-070).
 * Dùng cho render tức thì ở AppShell (0 độ trễ, không chớp số chuỗi cũ).
 */
export function previewStreakFreezeOnOpen(
  progress: ProgressRecord,
  today = todayIsoDate(),
): StreakDisplayPreview {
  const activeDates = Array.isArray(progress.activeDates) ? progress.activeDates : [];
  const frozenDates = Array.isArray(progress.frozenDates) ? progress.frozenDates : [];
  const freezesLeft = Math.max(0, Math.floor(Number(progress.freezesLeft) || 0));

  const coveredPrior = [...activeDates, ...frozenDates]
    .filter((d) => isPlausibleActivityDate(d) && d < today)
    .sort();

  const gapDays: string[] = [];
  if (coveredPrior.length > 0) {
    const lastCovered = coveredPrior[coveredPrior.length - 1];
    for (let step = 1; step <= 7; step++) {
      const d = shiftIsoDate(lastCovered, step);
      if (d >= today) break;
      gapDays.push(d);
    }
  }

  let effectiveFrozenDates = [...frozenDates];
  let effectiveFreezesLeft = freezesLeft;
  let willConsumeFreeze = false;
  let cushionedDates: string[] = [];

  if (gapDays.length > 0 && gapDays.length <= freezesLeft && gapDays.length <= MAX_STREAK_FREEZES) {
    effectiveFrozenDates = Array.from(new Set([...frozenDates, ...gapDays])).sort();
    effectiveFreezesLeft = Math.max(0, freezesLeft - gapDays.length);
    willConsumeFreeze = true;
    cushionedDates = gapDays;
  }

  const effectiveStreak = computeStreak(activeDates, effectiveFrozenDates);
  const freezeTooltipVi =
    effectiveFreezesLeft > 0
      ? `Đang có ${effectiveFreezesLeft}/${MAX_STREAK_FREEZES} lượt Bảo vệ chuỗi miễn phí — tự động giữ chuỗi khi bạn nghỉ 1 ngày.`
      : `Hiện có 0/${MAX_STREAK_FREEZES} lượt Bảo vệ chuỗi — học không phạt, không cần mua bằng Ngọc; quay lại học bất cứ lúc nào.`;

  return {
    effectiveStreak,
    effectiveFreezesLeft,
    effectiveFrozenDates,
    willConsumeFreeze,
    cushionedDates,
    freezeTooltipVi,
  };
}

export interface ReconcileStreakResult {
  progress: ProgressRecord;
  consumedFreeze: boolean;
  cushionedDates: string[];
  effectiveStreak: number;
}

/**
 * Đối soát & lưu bền việc tiêu thụ Bảo vệ chuỗi (hoặc cập nhật streak đã gãy về 0) ngay khi mở app.
 * Chạy dưới khóa `PROGRESS_MUTATION_LOCK` để không xung đột với `recordStudyActivity` / cloud sync.
 */
export async function reconcileStreakFreezeOnOpen(): Promise<ReconcileStreakResult> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    let cur = await db.get('progress', 'main');
    if (!cur) {
      // Đang giữ sẵn PROGRESS_MUTATION_LOCK -> dùng bản unlocked để tuyệt đối không deadlock router!
      cur = (await readProgressAndSettingsUnlocked()).progress;
    }
    const today = todayIsoDate();
    const preview = previewStreakFreezeOnOpen(cur, today);

    if (preview.willConsumeFreeze) {
      const devId = getOrCreateDeviceId();
      const nowIso = getTrustedNowIso();
      const freezesLedger = cloneFreezeLedger(cur.freezesLedger, cur.freezesLeft);
      freezesLedger.spent[devId] = (freezesLedger.spent[devId] ?? 0) + preview.cushionedDates.length;

      const updated: ProgressRecord = {
        ...cur,
        streak: preview.effectiveStreak,
        frozenDates: preview.effectiveFrozenDates,
        freezesLeft: preview.effectiveFreezesLeft,
        freezesLedger,
        freezesUpdatedAt: nowIso,
      };
      try {
        await db.put('progress', updated);
      } catch (err) {
        recordIdbWriteFailure('progress', 'streakDisplayService:consumeFreezeOnOpen', err);
      }
      return {
        progress: updated,
        consumedFreeze: true,
        cushionedDates: preview.cushionedDates,
        effectiveStreak: preview.effectiveStreak,
      };
    }

    if (cur.streak !== preview.effectiveStreak) {
      const updated: ProgressRecord = {
        ...cur,
        streak: preview.effectiveStreak,
      };
      try {
        await db.put('progress', updated);
      } catch (err) {
        recordIdbWriteFailure('progress', 'streakDisplayService:syncBrokenStreakOnOpen', err);
      }
      return {
        progress: updated,
        consumedFreeze: false,
        cushionedDates: [],
        effectiveStreak: preview.effectiveStreak,
      };
    }

    return {
      progress: cur,
      consumedFreeze: false,
      cushionedDates: [],
      effectiveStreak: preview.effectiveStreak,
    };
  });
}
