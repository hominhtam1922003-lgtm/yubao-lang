// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { isFeatureEnabled, resetRemoteFeatureFlagsForTests } from '../config/featureFlags';
import { appendAttemptEvent, clearAttemptLogsForScope, listAttemptEventsForScope } from './attemptLogService';
import { rankLearningCandidates } from './candidateRanker';
import { clearAllDbStores, resetDbHandle, type SrsCardRecord } from './db';
import { buildLearnerWeaknessReport } from './learningAdvisor';
import {
  claimLearningEventId,
  resetLearningEventIdempotency,
  resolveLearningItemStage,
  validateLearningEvent,
} from './learningEventIdempotency';
import {
  DEFAULT_DESIRED_RETENTION,
  estimateCardRetrievability,
  planReviewSessionByTimeBudget,
} from './memorySchedulerAdapter';
import { clearMistakeBankForTests } from './mistakeBank';
import {
  getConfusionHotspots,
  getSkillMasterySnapshot,
  listWeakBktSkills,
  recordSkillEvidence,
  resetSkillBktState,
} from './skillBktEngine';
import { addCardToSrs, ensureProgress, getAllCards, reviewCardAndAward } from './srsEngine';
import { setActiveAccountScope } from './storageGuard';
import { resetBrainStoreForTests } from './yubaoBrain';

function makeMockCard(key: string, stability: number, daysAgo: number, lapses = 0): SrsCardRecord {
  const now = Date.now();
  const lastRev = new Date(now - daysAgo * 86_400_000);
  const due = new Date(now - 3_600_000);
  return {
    key,
    itemId: key,
    facet: 'vocab',
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaningVi: 'Xin chào',
    tags: ['zh-u1'],
    createdAt: lastRev.toISOString(),
    updatedAt: lastRev.toISOString(),
    card: {
      due,
      stability,
      difficulty: 5,
      elapsed_days: daysAgo,
      scheduled_days: Math.max(1, Math.round(stability)),
      learning_steps: 0,
      reps: 3,
      lapses,
      state: 2,
      last_review: lastRev,
    },
  };
}

describe('Yubao Brain V2 Free-Only Acceptance Gates (Spec §15)', () => {
  beforeEach(async () => {
    if (typeof localStorage !== 'undefined') localStorage.clear();
    resetRemoteFeatureFlagsForTests();
    setActiveAccountScope('guest');
    resetLearningEventIdempotency();
    resetSkillBktState();
    clearMistakeBankForTests();
    resetBrainStoreForTests();
    await clearAllDbStores();
    resetDbHandle();
  });

  it('15.1 Isolation: Account A and Account B + ZH/EN/JA states never leak', () => {
    setActiveAccountScope('acct-a');
    const rA = recordSkillEvidence({
      eventId: 'ev-shared-1',
      languageCode: 'zh',
      skillId: 'zh.listen.tone.3->2',
      answerStatus: 'incorrect',
      expected: 'mǎ',
      chosen: 'má',
    });
    expect(rA.applied).toBe(true);
    expect(Object.keys(getSkillMasterySnapshot('zh').skills)).toContain('zh.listen.tone.3->2');
    expect(Object.keys(getSkillMasterySnapshot('en').skills)).toHaveLength(0);
    expect(Object.keys(getSkillMasterySnapshot('ja').skills)).toHaveLength(0);

    // Switch to Account B: BKT, confusion, and eventId ledger must be completely clean
    setActiveAccountScope('acct-b');
    expect(Object.keys(getSkillMasterySnapshot('zh').skills)).toHaveLength(0);
    expect(getConfusionHotspots('zh')).toHaveLength(0);
    expect(claimLearningEventId('bkt', 'ev-shared-1')).toBe(true);
  });

  it('15.2 Curriculum Integrity: untaught/seenAnswerRetry/flagged rejected & 5-stage item separation', () => {
    const untaughtEv = validateLearningEvent({
      languageCode: 'zh',
      skillId: 'zh.read',
      itemId: 'w-future',
      activityType: 'mcq',
      answerStatus: 'incorrect',
      isUntaught: true,
    });
    expect(untaughtEv.isEligibleForLearningModel).toBe(false);
    expect(untaughtEv.isEligibleForReward).toBe(false);

    const retryEv = validateLearningEvent({
      languageCode: 'zh',
      skillId: 'zh.read',
      itemId: 'w-1',
      activityType: 'mcq',
      answerStatus: 'correct',
      isSeenAnswerRetry: true,
    });
    expect(retryEv.isEligibleForLearningModel).toBe(false);
    expect(retryEv.isEligibleForReward).toBe(false);

    const cleanCorrect = validateLearningEvent({
      languageCode: 'zh',
      skillId: 'zh.read',
      itemId: 'w-1',
      activityType: 'mcq',
      answerStatus: 'correct',
    });
    expect(cleanCorrect.isEligibleForLearningModel).toBe(true);
    expect(cleanCorrect.isEligibleForReward).toBe(true);

    // 5-stage lifecycle: exposed -> taught -> practiced -> assessed -> mastered
    expect(resolveLearningItemStage({ inTaughtSet: false, exposedOnly: true })).toBe('exposed');
    expect(resolveLearningItemStage({ inTaughtSet: true })).toBe('taught');
    expect(
      resolveLearningItemStage({
        inTaughtSet: true,
        card: { card: { ...makeMockCard('c1', 1.2, 1).card, reps: 1 } },
      }),
    ).toBe('practiced');
    expect(
      resolveLearningItemStage({
        inTaughtSet: true,
        card: { card: { ...makeMockCard('c2', 4.5, 2).card, reps: 2 } },
      }),
    ).toBe('assessed');
    expect(
      resolveLearningItemStage({
        inTaughtSet: true,
        card: { card: { ...makeMockCard('c3', 10, 5).card, reps: 3 }, freeProductionPassedCount: 1 },
      }),
    ).toBe('mastered');
  });

  it('15.3 BKT Mastery: ignores ungraded/duplicate, tracks confidence & recency-weighted confusions', async () => {
    expect(
      recordSkillEvidence({
        languageCode: 'zh',
        skillId: 'zh.listen.tone',
        answerStatus: 'ungraded',
      }).applied,
    ).toBe(false);

    const first = recordSkillEvidence({
      eventId: 'ev-bkt-1',
      languageCode: 'zh',
      skillId: 'zh.listen.tone',
      answerStatus: 'correct',
    });
    expect(first.applied).toBe(true);
    expect(first.record!.masteryProbability).toBeGreaterThan(0.15);
    expect(first.record!.confidence).toBe('low');

    // Duplicate eventId must NOT update BKT again
    const dup = recordSkillEvidence({
      eventId: 'ev-bkt-1',
      languageCode: 'zh',
      skillId: 'zh.listen.tone',
      answerStatus: 'correct',
    });
    expect(dup.applied).toBe(false);
    expect(dup.reason).toBe('duplicate-event');
    expect(getSkillMasterySnapshot('zh').skills['zh.listen.tone'].sampleCount).toBe(1);

    // Wrong answer lowers mastery and records recency-weighted confusion
    const beforeWrong = getSkillMasterySnapshot('zh').skills['zh.listen.tone'].masteryProbability;
    const t0 = new Date('2026-12-01T10:00:00Z').toISOString();
    const wrong = recordSkillEvidence({
      eventId: 'ev-bkt-2',
      languageCode: 'zh',
      skillId: 'zh.listen.tone',
      answerStatus: 'incorrect',
      expected: 'mǎ',
      chosen: 'má',
      occurredAt: t0,
    });
    expect(wrong.applied).toBe(true);
    expect(wrong.record!.masteryProbability).toBeLessThan(beforeWrong);

    // Confusion decays by half after 14 days
    const now0 = new Date(t0).getTime();
    const hot0 = getConfusionHotspots('zh', { nowMs: now0 })[0];
    const hot14d = getConfusionHotspots('zh', { nowMs: now0 + 14 * 86_400_000 })[0];
    expect(hot0.weightedScore).toBeCloseTo(1, 2);
    expect(hot14d.weightedScore).toBeCloseTo(0.5, 2);

    // Confidence reaches 'medium' at 5 samples
    for (let i = 3; i <= 5; i++) {
      recordSkillEvidence({
        eventId: `ev-bkt-${i}`,
        languageCode: 'zh',
        skillId: 'zh.listen.tone',
        answerStatus: 'correct',
      });
    }
    expect(getSkillMasterySnapshot('zh').skills['zh.listen.tone'].confidence).toBe('medium');

    // Attempt log idempotency: identical eventId writes only 1 record to IndexedDB
    await clearAttemptLogsForScope();
    await appendAttemptEvent({
      eventId: 'ev-attempt-dedup',
      sessionId: 'sess-1',
      lang: 'zh',
      itemId: 'w1',
      kind: 'listen-target',
      chosen: 'má',
      expected: 'mǎ',
      correct: false,
    });
    await appendAttemptEvent({
      eventId: 'ev-attempt-dedup',
      sessionId: 'sess-1',
      lang: 'zh',
      itemId: 'w1',
      kind: 'listen-target',
      chosen: 'má',
      expected: 'mǎ',
      correct: false,
    });
    const rows = await listAttemptEventsForScope({ sessionId: 'sess-1' });
    expect(rows).toHaveLength(1);
    expect(listWeakBktSkills('zh', { maxMastery: 0.99 }).length).toBeGreaterThan(0);
  });

  it('15.4 Rewards Idempotency: duplicate eventId on reviewCardAndAward never awards XP twice', async () => {
    await addCardToSrs({
      itemId: 'w-idemp-1',
      facet: 'vocab',
      hanzi: '谢谢',
      pinyin: 'xiè xie',
      meaningVi: 'Cảm ơn',
      tags: ['zh-u1'],
    });
    const cards = await getAllCards();
    expect(cards.length).toBeGreaterThan(0);
    // Force card due now
    const card: SrsCardRecord = {
      ...cards[0],
      card: { ...cards[0].card, due: new Date(Date.now() - 60_000) },
    };

    const p0 = await ensureProgress();
    const first = await reviewCardAndAward(card, 'Good', 10, { eventId: 'rev-ev-001' });
    expect(first.wasDue).toBe(true);
    expect(first.xpAwarded).toBeGreaterThan(0);
    expect(first.deduplicated).toBeUndefined();

    const p1 = await ensureProgress();
    // Replay the exact same card + eventId (simulated double-click / network retry)
    const second = await reviewCardAndAward(card, 'Good', 10, { eventId: 'rev-ev-001' });
    expect(second.deduplicated).toBe(true);
    expect(second.xpAwarded).toBe(0);
    expect(second.gemsAwarded).toBe(0);

    const p2 = await ensureProgress();
    expect(p2.xp).toBe(p1.xp);
    expect(p1.xp).toBeGreaterThan(p0.xp);
  });

  it('15.5 Scheduling Adapter: sorts by lowest retrievability, caps capacity, never lowers desiredRetention', () => {
    const dueCards: SrsCardRecord[] = [];
    for (let i = 0; i < 20; i++) {
      // Card 0 has lowest stability & longest gap -> lowest retrievability
      dueCards.push(makeMockCard(`c-${i}`, 1 + i * 2, 12 - Math.min(10, i * 0.4), i === 0 ? 2 : 0));
    }
    const plan = planReviewSessionByTimeBudget({
      dueCards,
      dailyTimeBudgetMinutes: 5,
      desiredRetention: 0.92,
    });
    // desiredRetention MUST remain untouched even under tight 5-minute budget
    expect(plan.desiredRetention).toBe(0.92);
    expect(plan.scheduledCards.length).toBe(plan.reviewCapacity);
    expect(plan.overflowCount).toBe(20 - plan.reviewCapacity);
    expect(plan.overflowCount).toBeGreaterThan(0);

    // First scheduled card must have lower or equal retrievability than last scheduled card
    const rFirst = estimateCardRetrievability(plan.scheduledCards[0]);
    const rLast = estimateCardRetrievability(plan.scheduledCards[plan.scheduledCards.length - 1]);
    expect(rFirst).toBeLessThanOrEqual(rLast);

    // Default retention preserved
    const defaultPlan = planReviewSessionByTimeBudget({ dueCards: dueCards.slice(0, 3), dailyTimeBudgetMinutes: 10 });
    expect(defaultPlan.desiredRetention).toBe(DEFAULT_DESIRED_RETENTION);
    expect(defaultPlan.overflowCount).toBe(0);
  });

  it('15.6 Candidate Ranker, Jargon-Free Advisor & Free-Only Guarantee', async () => {
    const result = rankLearningCandidates(
      [
        {
          id: 'bad-invalid',
          languageCode: 'zh',
          actionKind: 'drill',
          titleVi: 'Lỗi',
          valid: false,
          estimatedMinutes: 3,
          factors: { dueUrgency: 1, skillWeakness: 1, errorRecurrence: 1, curriculumGain: 1, coverageBalance: 1, fatigueCost: 0, timeMismatch: 0 },
        },
        {
          id: 'wrong-lang',
          languageCode: 'en',
          actionKind: 'drill',
          titleVi: 'EN drill',
          estimatedMinutes: 3,
          factors: { dueUrgency: 1, skillWeakness: 1, errorRecurrence: 1, curriculumGain: 1, coverageBalance: 1, fatigueCost: 0, timeMismatch: 0 },
        },
        {
          id: 'missing-prereq',
          languageCode: 'zh',
          actionKind: 'continue',
          titleVi: 'Chưa mở khóa',
          prerequisitesMet: false,
          estimatedMinutes: 5,
          factors: { dueUrgency: 0.5, skillWeakness: 0.5, errorRecurrence: 0.5, curriculumGain: 1, coverageBalance: 1, fatigueCost: 0.1, timeMismatch: 0 },
        },
        {
          id: 'continue-zh',
          languageCode: 'zh',
          actionKind: 'continue',
          titleVi: 'Học tiếp bài mới',
          estimatedMinutes: 5,
          factors: { dueUrgency: 0.1, skillWeakness: 0.2, errorRecurrence: 0.1, curriculumGain: 0.85, coverageBalance: 0.7, fatigueCost: 0.2, timeMismatch: 0.05 },
        },
        {
          id: 'urgent-drill-zh',
          languageCode: 'zh',
          actionKind: 'drill',
          titleVi: 'Luyện thanh 3 và thanh 2',
          estimatedMinutes: 3,
          factors: { dueUrgency: 0.8, skillWeakness: 0.9, errorRecurrence: 0.95, curriculumGain: 0.75, coverageBalance: 0.7, fatigueCost: 0.2, timeMismatch: 0.05 },
        },
      ],
      { activeLanguage: 'zh', availableMinutes: 10 },
    );

    expect(result.rejected.map((r) => r.reason).sort()).toEqual(['invalid', 'missing-prerequisite', 'wrong-language']);
    expect(result.ranked).toHaveLength(2);
    expect(result.ranked[0].id).toBe('urgent-drill-zh');
    expect(result.ranked[0].score).toBeGreaterThan(result.ranked[1].score);
    expect(result.ranked[0].reasonVi.length).toBeGreaterThan(10);

    // Advisor copy must not leak raw 'FSRS' acronym to learners
    const advisorSource = fs.readFileSync(path.resolve(__dirname, 'learningAdvisor.ts'), 'utf8');
    expect(advisorSource).not.toContain('ôn thẻ FSRS');

    // Build report smoke check
    const report = await buildLearnerWeaknessReport('zh');
    expect(report.primaryRecommendation.reasonVi).toBeTruthy();

    // Free-only guarantee: 0 paid SDKs added and FSRS-7 shadow disabled by default
    expect(isFeatureEnabled('brainEventIdempotency')).toBe(true);
    expect(isFeatureEnabled('brainBktMastery')).toBe(true);
    expect(isFeatureEnabled('brainCandidateRanker')).toBe(true);
    expect(isFeatureEnabled('brainFsrs7Shadow')).toBe(false);
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    const deps = Object.keys(pkg.dependencies ?? {});
    for (const forbidden of ['openai', '@anthropic-ai/sdk', 'stripe', '@pinecone-database/pinecone']) {
      expect(deps).not.toContain(forbidden);
    }
  });
});
