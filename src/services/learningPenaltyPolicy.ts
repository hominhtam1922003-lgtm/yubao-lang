/**
 * Chính sách không phạt học tập thống nhất cho cả 3 ngôn ngữ ZH / EN / JA (`learningPenaltyPolicy.ts`) — YL-011.
 *
 * Theo QĐ4 & QĐ10 (`BAO-CAO-TONG-HOP.md` & `SO-LOI-DOT-1.md` YL-011):
 * - KHÔNG trừ Tim khi trả lời sai trên bất kỳ ngôn ngữ hay nhóm tuổi nào (người học được sửa sai và học tiếp).
 * - KHÔNG chặn cứng phiên học khi hết Tim ở cả ZH, EN và JA (giải quyết triệt để gốc bất nhất `DT2-061`/`DT2-062`).
 * - KHÔNG thu Ngọc để "hồi Tim" trong phiên học; chế độ `recover-heart` được chuyển hoá thành phiên ôn tập củng cố
 *   miễn phí không điều kiện (`review-only`).
 * - Bảo vệ chuỗi học tập dựa trên cơ chế đệm ân hạn tự động miễn phí (`YL-041` / `DT2-060`), không ép mua Streak Freeze
 *   bằng tiền/Ngọc để khỏi mất thành quả đã học.
 */

import type { ActiveLanguage, AgeBand } from './db';

export interface LearningPenaltyPolicy {
  readonly disableHeartsPenalty: true;
  readonly blockSessionOnZeroHearts: false;
  readonly chargeGemsForHeartRefillInLessons: false;
  readonly requireGemsToProtectStreak: false;
  readonly recoverHeartModeIsFreeReviewOnly: true;
  readonly deductResourcesOnWrongAnswer: false;
}

export const LEARNING_PENALTY_POLICY: LearningPenaltyPolicy = Object.freeze({
  disableHeartsPenalty: true,
  blockSessionOnZeroHearts: false,
  chargeGemsForHeartRefillInLessons: false,
  requireGemsToProtectStreak: false,
  recoverHeartModeIsFreeReviewOnly: true,
  deductResourcesOnWrongAnswer: false,
});

/** Trả `false` tuyệt đối: không bao giờ trừ Tim khi người học trả lời sai (ZH/EN/JA, mọi nhóm tuổi). */
export function shouldDeductHeartOnWrongAnswer(
  _lang?: ActiveLanguage,
  _ageBand?: AgeBand,
): false {
  return false;
}

/** Trả `false` tuyệt đối: không bao giờ chặn người học tiếp tục bài học vì hết Tim (ZH/EN/JA). */
export function shouldBlockLessonOnZeroHearts(_lang?: ActiveLanguage): false {
  return false;
}

/** Chuẩn hoá số Tim hiển thị an toàn: luôn giữ nguyên, không giảm xuống 0 do trả lời sai. */
export function resolveNextHeartsAfterWrongAnswer(currentHearts: number, maxHearts = 5): number {
  const safeMax = Math.max(1, Math.round(maxHearts));
  const safeCur = Number.isFinite(currentHearts) ? Math.round(currentHearts) : safeMax;
  return Math.max(1, Math.min(safeMax, safeCur));
}

/**
 * Chuyển đổi chế độ `recover-heart` cũ sang chế độ ôn tập củng cố miễn phí (không yêu cầu mất Tim, không thu Ngọc).
 */
export function resolvePracticeSessionMode(requestedMode: string): {
  effectiveMode: string;
  isFreeReviewOnly: boolean;
  labelVi: string;
} {
  if (requestedMode === 'recover-heart') {
    return {
      effectiveMode: 'review-practice',
      isFreeReviewOnly: true,
      labelVi: 'Ôn củng cố từ vựng miễn phí',
    };
  }
  return {
    effectiveMode: requestedMode,
    isFreeReviewOnly: false,
    labelVi: 'Phiên học chính',
  };
}
