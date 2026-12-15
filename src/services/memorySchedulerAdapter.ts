/**
 * Bộ Điều Hợp Lịch Ôn FSRS & Ngân Sách Thời Gian Minh Bạch (`memorySchedulerAdapter.ts` — Brain V2 Phase 2):
 * - Giữ nguyên `ts-fsrs@5.1.1` ổn định trên Node 22 CI (không ép nâng runtime lên Node 24/FSRS-7 gây vỡ build).
 * - TUYỆT ĐỐI KHÔNG tự ý hạ `desiredRetention` khi người học ít thời gian (Spec §5.4).
 * - Thay vào đó tách rõ:
 *   + `desiredRetention` (mặc định 0.90 — giữ bất biến trừ khi chính người học đổi),
 *   + `dailyTimeBudgetMinutes` (quỹ thời gian/ngày),
 *   + `reviewCapacity` (số thẻ vừa sức hoàn thành trong quỹ thời gian đó).
 * - Sắp xếp ưu tiên thẻ có độ nhớ lại `retrievability` thấp nhất (sắp quên nhất) trước, và trả rõ
 *   `overflowCount` (số thẻ còn lại cho phiên sau) để UI hiển thị trung thực.
 */
import type { SrsCardRecord } from './db';
import { getTrustedNowMs } from './trustedClock';

export const DEFAULT_DESIRED_RETENTION = 0.9;
export const AVG_SECONDS_PER_REVIEW_CARD = 20;
export const MIN_SESSION_REVIEW_CAPACITY = 5;
export const MAX_SESSION_REVIEW_CAPACITY = 60;

export interface ReviewBudgetPlan {
  desiredRetention: number;
  dailyTimeBudgetMinutes: number;
  reviewCapacity: number;
  totalDueCount: number;
  scheduledCards: SrsCardRecord[];
  overflowCount: number;
  estimatedMinutes: number;
}

/** Ước lượng độ nhớ lại hiện tại R(t, S) theo công thức FSRS-5 chuẩn (0..1). */
export function estimateCardRetrievability(card: SrsCardRecord, nowMs = getTrustedNowMs()): number {
  const s = Math.max(0.1, Number(card.card?.stability ?? 0.5));
  const lastRevRaw = card.card?.last_review ?? card.card?.due;
  const lastRevMs = lastRevRaw ? new Date(lastRevRaw).getTime() : nowMs;
  const elapsedDays = Math.max(0, (nowMs - lastRevMs) / 86_400_000);
  const r = Math.pow(1 + (19 / 81) * (elapsedDays / s), -0.5);
  return Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0.5;
}

/** Tính sức chứa thẻ ôn phù hợp với quỹ phút học/ngày (không thay đổi `desiredRetention`). */
export function computeReviewCapacityForMinutes(dailyTimeBudgetMinutes: number): number {
  const safeMin = Math.max(3, Math.min(60, Math.round(dailyTimeBudgetMinutes || 10)));
  // Dành tối đa ~60% quỹ thời gian ngày cho ôn thẻ để luôn còn thời lượng học bài mới
  const reviewSeconds = Math.round(safeMin * 60 * 0.6);
  const rawCap = Math.floor(reviewSeconds / AVG_SECONDS_PER_REVIEW_CARD);
  return Math.max(MIN_SESSION_REVIEW_CAPACITY, Math.min(MAX_SESSION_REVIEW_CAPACITY, rawCap));
}

/**
 * Lập kế hoạch phiên ôn thẻ minh bạch theo quỹ thời gian (Spec §5.4):
 * - Không bao giờ biến đổi hay ghi đè `desiredRetention` của người dùng.
 * - Xếp các thẻ có `retrievability` thấp nhất (sắp quên nhất) lên đầu, sau đó ưu tiên thẻ từng nhầm (`lapses > 0`).
 */
export function planReviewSessionByTimeBudget(opts: {
  dueCards: SrsCardRecord[];
  dailyTimeBudgetMinutes: number;
  desiredRetention?: number;
  nowMs?: number;
}): ReviewBudgetPlan {
  const desiredRetention =
    typeof opts.desiredRetention === 'number' && opts.desiredRetention >= 0.7 && opts.desiredRetention <= 0.97
      ? opts.desiredRetention
      : DEFAULT_DESIRED_RETENTION;
  const dailyTimeBudgetMinutes = Math.max(3, Math.min(60, Math.round(opts.dailyTimeBudgetMinutes || 10)));
  const reviewCapacity = computeReviewCapacityForMinutes(dailyTimeBudgetMinutes);
  const nowMs = opts.nowMs ?? getTrustedNowMs();

  const sorted = [...opts.dueCards].sort((a, b) => {
    const rA = estimateCardRetrievability(a, nowMs);
    const rB = estimateCardRetrievability(b, nowMs);
    if (Math.abs(rA - rB) > 0.03) return rA - rB; // Thẻ sắp quên hơn lên trước
    const lA = Number(a.card?.lapses ?? 0);
    const lB = Number(b.card?.lapses ?? 0);
    if (lA !== lB) return lB - lA; // Thẻ hay quên lặp lại lên trước
    const dA = new Date(a.card?.due ?? 0).getTime();
    const dB = new Date(b.card?.due ?? 0).getTime();
    return dA - dB;
  });

  const scheduledCards = sorted.slice(0, reviewCapacity);
  const overflowCount = Math.max(0, sorted.length - scheduledCards.length);
  const estimatedMinutes = Math.max(1, Math.ceil((scheduledCards.length * AVG_SECONDS_PER_REVIEW_CARD) / 60));

  return {
    desiredRetention,
    dailyTimeBudgetMinutes,
    reviewCapacity,
    totalDueCount: sorted.length,
    scheduledCards,
    overflowCount,
    estimatedMinutes,
  };
}
