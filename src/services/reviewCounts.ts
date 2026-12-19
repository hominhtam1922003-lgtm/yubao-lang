import { State } from 'ts-fsrs';
import type { SrsCardRecord } from './db';
import type { ReviewRating } from '../types/curriculum';

/**
 * Nguồn sự thật duy nhất cho mọi số đếm ở màn Ôn tập.
 *
 * Quy tắc (lệnh user 18/12/2026): ghi 100 từ đến hạn, ôn xong 20 thì ở trên
 * còn 80. Vì vậy:
 * - "Đến hạn hôm nay" = hạn <= cuối ngày hôm nay (giờ địa phương), gồm cả
 *   thẻ học dở tới hạn muộn trong ngày và thẻ backlog tạm hoãn ngoài phiên gọn
 *   (đếm trên toàn kho, không đếm theo hàng đợi đã cắt).
 * - Chấm Hard/Good/Easy = xong hôm nay, trừ ngay khỏi số còn lại kể cả khi
 *   FSRS xếp bước học tiếp sau ít phút.
 * - Chấm Again = chưa xong, vẫn nằm trong số còn lại đúng 1 lần và quay lại
 *   cuối hàng đợi phiên.
 */
export interface ReviewCounts {
  /** Toàn bộ thẻ đến hạn hôm nay trên kho (trước khi trừ thẻ đã ôn xong). */
  dueTodayTotal: number;
  /** Số còn phải ôn hôm nay = dueTodayTotal - thẻ đã chấm xong trong phiên. */
  dueRemaining: number;
  /** Thẻ mới (chưa học lần nào) trong số còn phải ôn hôm nay. */
  newDueRemaining: number;
  /** Thẻ đang củng cố trên toàn kho. */
  learningCount: number;
  /** Thẻ nhớ chắc (Review, độ bền >= 7 ngày, >= 2 lần ôn) trên toàn kho. */
  masteredCount: number;
  /** Thẻ mới trên toàn kho. */
  newCount: number;
  totalCount: number;
}

export function endOfTodayMs(nowMs: number): number {
  const d = new Date(nowMs);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function isDueToday(card: SrsCardRecord, nowMs: number): boolean {
  const dueMs = new Date(card.card.due).getTime();
  return Number.isFinite(dueMs) && dueMs <= endOfTodayMs(nowMs);
}

export function dueTodayCards(cards: SrsCardRecord[], nowMs: number): SrsCardRecord[] {
  return cards.filter((c) => isDueToday(c, nowMs));
}

function isMastered(c: SrsCardRecord): boolean {
  return c.card.state === State.Review && (c.card.stability ?? 0) >= 7 && (c.card.reps ?? 0) >= 2;
}

function isNew(c: SrsCardRecord): boolean {
  return c.card.state === State.New;
}

export function computeReviewCounts(
  cards: SrsCardRecord[],
  doneKeys: ReadonlySet<string>,
  nowMs: number,
): ReviewCounts {
  const dueToday = dueTodayCards(cards, nowMs);
  const remaining = dueToday.filter((c) => !doneKeys.has(c.key));
  const masteredCount = cards.filter(isMastered).length;
  const newCount = cards.filter(isNew).length;
  // Phân hoạch nhất quán: mọi thẻ thuộc đúng 1 nhóm mới / đang củng cố / nhớ chắc.
  const learningCount = Math.max(0, cards.length - masteredCount - newCount);
  return {
    dueTodayTotal: dueToday.length,
    dueRemaining: remaining.length,
    newDueRemaining: remaining.filter(isNew).length,
    learningCount,
    masteredCount,
    newCount,
    totalCount: cards.length,
  };
}

/** Cập nhật tập thẻ đã ôn xong hôm nay sau 1 lần chấm. Again gỡ khỏi tập xong. */
export function applyRatingToDoneKeys(
  doneKeys: ReadonlySet<string>,
  cardKey: string,
  rating: ReviewRating,
): Set<string> {
  const next = new Set(doneKeys);
  if (rating === 'Again') next.delete(cardKey);
  else next.add(cardKey);
  return next;
}
