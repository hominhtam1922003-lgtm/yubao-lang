import { describe, expect, it } from 'vitest';
import { getAgeBandPolicy } from './ageBandPolicy';
import {
  LEARNING_PENALTY_POLICY,
  resolveNextHeartsAfterWrongAnswer,
  resolvePracticeSessionMode,
  shouldBlockLessonOnZeroHearts,
  shouldDeductHeartOnWrongAnswer,
} from './learningPenaltyPolicy';

describe('YL-011: Chính sách không phạt học tập thống nhất 3 ngôn ngữ (ZH/EN/JA)', () => {
  it('không trừ Tim khi trả lời sai và không chặn phiên học vì hết Tim trên mọi ngôn ngữ & mọi band tuổi', () => {
    expect(LEARNING_PENALTY_POLICY.disableHeartsPenalty).toBe(true);
    expect(LEARNING_PENALTY_POLICY.blockSessionOnZeroHearts).toBe(false);
    expect(LEARNING_PENALTY_POLICY.chargeGemsForHeartRefillInLessons).toBe(false);
    expect(LEARNING_PENALTY_POLICY.requireGemsToProtectStreak).toBe(false);
    expect(LEARNING_PENALTY_POLICY.deductResourcesOnWrongAnswer).toBe(false);

    for (const lang of ['zh', 'en', 'ja'] as const) {
      expect(shouldBlockLessonOnZeroHearts(lang)).toBe(false);
      for (const band of ['4-6', '7-11', '12+', 'adult'] as const) {
        expect(shouldDeductHeartOnWrongAnswer(lang, band)).toBe(false);
        expect(getAgeBandPolicy(band).disableHeartsPenalty).toBe(true);
      }
    }

    // Sai nhiều lần liên tiếp vẫn không bị hạ Tim xuống 0
    let hearts = 5;
    for (let i = 0; i < 10; i++) {
      hearts = resolveNextHeartsAfterWrongAnswer(hearts, 5);
    }
    expect(hearts).toBe(5);
  });

  it('chuyển chế độ recover-heart thành phiên ôn tập củng cố miễn phí (review-practice)', () => {
    const mode = resolvePracticeSessionMode('recover-heart');
    expect(mode.effectiveMode).toBe('review-practice');
    expect(mode.isFreeReviewOnly).toBe(true);
    expect(mode.labelVi).toContain('miễn phí');

    const normal = resolvePracticeSessionMode('lesson');
    expect(normal.effectiveMode).toBe('lesson');
    expect(normal.isFreeReviewOnly).toBe(false);
  });
});
