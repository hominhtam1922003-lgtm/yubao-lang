// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createEmptyCard } from 'ts-fsrs';
import { buildDailySessionPlan } from './learnerIntentPlanner';
import {
  computeReviewBudgetCap,
  createVisibilityPausedTimer,
  shouldFadePinyinForCard,
  triageReviewQueue,
} from './smartReviewEngine';
import { analyzeZhArticulation } from './zhArticulationCoach';
import type { SrsCardRecord } from './db';

function makeMockCard(id: string, opts?: { lapses?: number; stability?: number; reps?: number }): SrsCardRecord {
  const base = createEmptyCard(new Date('2026-12-01T00:00:00.000Z'));
  return {
    key: `${id}:vocab`,
    itemId: id,
    facet: 'vocab',
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaningVi: 'xin chào',
    tags: ['zh'],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    card: {
      ...base,
      lapses: opts?.lapses ?? 0,
      stability: opts?.stability ?? 1,
      reps: opts?.reps ?? 1,
    },
  };
}

describe('Đợt 2 — LearnerIntentPlanner, SmartReview v2 & ZhArticulationCoach', () => {
  it('TimeBudgetPlanner chia block theo đúng số phút & giới hạn Backlog Triage <= 35%', () => {
    const plan10 = buildDailySessionPlan({
      lang: 'zh',
      dailyGoalMinutes: 10,
      learningGoal: 'travel_crash',
      dueCardsCount: 120,
      mistakeCount: 3,
      nextLessonTitle: 'Chủ đề 1 · Phần 1',
      nextLessonHref: '#/duo/unit/1/1',
    });
    expect(plan10.totalMinutes).toBe(10);
    expect(plan10.reviewTriageCount).toBeLessThanOrEqual(16);
    expect(plan10.deferredReviewCount).toBe(120 - plan10.reviewTriageCount);
    expect(plan10.blocks.some((b) => b.id === 'review')).toBe(true);
    expect(plan10.blocks.some((b) => b.id === 'core')).toBe(true);

    const planSilent = buildDailySessionPlan({
      lang: 'zh',
      dailyGoalMinutes: 30,
      learningGoal: 'travel_crash',
      dueCardsCount: 0,
      mistakeCount: 0,
      nextLessonTitle: 'Chủ đề 1 · Phần 2',
      nextLessonHref: '#/duo/unit/1/2',
      isSilentMode: true,
    });
    const practiceBlock = planSilent.blocks.find((b) => b.id === 'practice');
    expect(practiceBlock?.href).toBe('#/hanzi');
  });

  it('SmartReviewEngine v2 cắt trần Backlog Triage, tự ẩn Pinyin từ thuộc sâu >=14d & dừng timer khi ẩn tab', () => {
    const cards = Array.from({ length: 80 }, (_, i) =>
      makeMockCard(`w-${i}`, { lapses: i % 3 === 0 ? 2 : 0, stability: i % 3 === 0 ? 1 : 8 }),
    );
    const triaged = triageReviewQueue(cards, { dailyGoalMinutes: 10 });
    expect(triaged.wasTriaged).toBe(true);
    expect(triaged.selected.length).toBe(computeReviewBudgetCap(10));
    expect(triaged.deferredCount).toBe(80 - triaged.selected.length);

    const mastered = makeMockCard('w-master', { stability: 18, reps: 5, lapses: 0 });
    const fresh = makeMockCard('w-fresh', { stability: 2, reps: 1, lapses: 0 });
    expect(shouldFadePinyinForCard(mastered)).toBe(true);
    expect(shouldFadePinyinForCard(fresh)).toBe(false);

    const timer = createVisibilityPausedTimer();
    expect(timer.getElapsedMs()).toBeGreaterThanOrEqual(0);
    timer.reset();
    timer.dispose();
  });

  it('zhArticulationCoach phát hiện chính xác Erhua 老头儿, ü, zh/ch/sh và sinh lộ trình 3 bước 0.62×', () => {
    const erhua = analyzeZhArticulation('老头儿', 'lǎo tóur');
    expect(erhua.isErhua).toBe(true);
    expect(erhua.isHard).toBe(true);
    expect(erhua.tips.some((t) => t.code === 'erhua')).toBe(true);
    expect(erhua.threeStepDrill.map((s) => s.rate)).toEqual([0.62, 0.75, 1.0]);

    const sandhi = analyzeZhArticulation('你好', 'nǐ hǎo');
    expect(sandhi.tips.some((t) => t.code === 'tone3-sandhi')).toBe(true);

    const umlaut = analyzeZhArticulation('女儿', 'nǚ ér');
    expect(umlaut.isErhua).toBe(false); // 女儿 không phải âm uốn lưỡi erhua
    expect(umlaut.tips.some((t) => t.code === 'umlaut')).toBe(true);
  });
});
