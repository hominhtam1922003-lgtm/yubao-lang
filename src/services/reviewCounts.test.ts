import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import type { SrsCardRecord } from './db';
import { applyRatingToDoneKeys, computeReviewCounts } from './reviewCounts';

const NOW = new Date('2026-12-19T09:00:00').getTime();

function card(key: string, dueIso: string, state: State = State.Review, stability = 10, reps = 3): SrsCardRecord {
  return {
    key,
    itemId: key,
    hanzi: key,
    pinyin: '',
    meaningVi: key,
    tags: [],
    card: {
      due: new Date(dueIso),
      stability,
      difficulty: 5,
      elapsed_days: 0,
      scheduled_days: 0,
      reps,
      lapses: 0,
      state,
    },
  } as unknown as SrsCardRecord;
}

function dueCards(n: number): SrsCardRecord[] {
  return Array.from({ length: n }, (_, i) => card(`c${i}`, '2026-12-19T08:00:00'));
}

describe('reviewCounts — số đến hạn trừ dần', () => {
  it('100 đến hạn, ôn xong 20 còn 80, trừ từng thẻ một', () => {
    const cards = dueCards(100);
    let done = new Set<string>();
    expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(100);
    for (let i = 0; i < 20; i += 1) {
      done = applyRatingToDoneKeys(done, `c${i}`, 'Good');
      expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(100 - i - 1);
    }
    expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(80);
  });

  it('Hard/Good/Easy đều trừ ngay kể cả khi FSRS xếp học tiếp sau ít phút', () => {
    // Thẻ vừa chấm Hard, hạn mới 10 phút nữa (vẫn trong hôm nay) vẫn phải trừ.
    const cards = [card('a', '2026-12-19T09:10:00', State.Learning, 0.5, 1)];
    for (const rating of ['Hard', 'Good', 'Easy'] as const) {
      const done = applyRatingToDoneKeys(new Set(), 'a', rating);
      expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(0);
    }
  });

  it('Again vẫn đếm đúng 1 lần, không đếm đôi khi chấm Again nhiều lần', () => {
    const cards = dueCards(3);
    let done = applyRatingToDoneKeys(new Set(), 'c0', 'Good');
    expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(2);
    done = applyRatingToDoneKeys(done, 'c0', 'Again');
    expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(3);
    done = applyRatingToDoneKeys(done, 'c0', 'Again');
    expect(computeReviewCounts(cards, done, NOW).dueRemaining).toBe(3);
  });

  it('backlog tạm hoãn ngoài phiên gọn vẫn được đếm trên toàn kho', () => {
    // 107 đến hạn, phiên gọn chỉ lấy 21, hoãn 86. Ôn xong 20 còn 87.
    const cards = dueCards(107);
    let done = new Set<string>();
    for (let i = 0; i < 20; i += 1) done = applyRatingToDoneKeys(done, `c${i}`, 'Good');
    const counts = computeReviewCounts(cards, done, NOW);
    expect(counts.dueTodayTotal).toBe(107);
    expect(counts.dueRemaining).toBe(87);
  });

  it('hạn muộn hôm nay được tính, hạn ngày mai không tính, hạn hỏng không tính', () => {
    const cards = [
      card('late-today', '2026-12-19T23:30:00'),
      card('tomorrow', '2026-12-20T00:30:00'),
      card('broken', 'not-a-date'),
      card('overdue', '2026-12-10T08:00:00'),
    ];
    const counts = computeReviewCounts(cards, new Set(), NOW);
    expect(counts.dueTodayTotal).toBe(2);
    expect(counts.dueRemaining).toBe(2);
  });

  it('số phụ nhất quán: mới + đang củng cố + nhớ chắc = tổng kho', () => {
    const cards = [
      card('new1', '2026-12-19T08:00:00', State.New, 0, 0),
      card('new2', '2026-12-19T08:00:00', State.New, 0, 0),
      card('learn1', '2026-12-19T08:00:00', State.Learning, 1, 1),
      card('weak-review', '2026-12-19T08:00:00', State.Review, 3, 5),
      card('mastered1', '2026-12-25T08:00:00', State.Review, 30, 6),
      card('relearn1', '2026-12-19T08:00:00', State.Relearning, 2, 4),
    ];
    const counts = computeReviewCounts(cards, new Set(), NOW);
    expect(counts.newCount).toBe(2);
    expect(counts.masteredCount).toBe(1);
    expect(counts.learningCount).toBe(3);
    expect(counts.newCount + counts.learningCount + counts.masteredCount).toBe(counts.totalCount);
    // Thẻ mới trong số còn đến hạn: 2 (thẻ nhớ chắc hạn 25/12 không tính).
    expect(counts.newDueRemaining).toBe(2);
    expect(counts.dueRemaining).toBe(5);
  });

  it('kho rỗng và doneKeys chứa key lạ không làm âm số', () => {
    expect(computeReviewCounts([], new Set(['ghost']), NOW).dueRemaining).toBe(0);
    const counts = computeReviewCounts(dueCards(2), new Set(['ghost', 'c0']), NOW);
    expect(counts.dueRemaining).toBe(1);
  });
});
