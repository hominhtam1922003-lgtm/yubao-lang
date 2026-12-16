/**
 * SmartReviewEngine v2 (Đợt 2B — v3.0):
 * 1. Backlog Triage (<= 35% trần nợ thẻ mỗi phiên theo `dailyGoalMinutes`):
 *    - Ưu tiên thẻ lỗi gần đây (`lapses > 0`) xen kẽ thẻ dễ nhớ để giữ nhịp tâm lý (không ném 10 thẻ cực khó liền nhau).
 *    - Tách rõ `selected[]` (ôn gọn hôm nay) và `deferredCount` (tạm hoãn sang ngày mai).
 * 2. Per-Word Pinyin Fading (Stage 2+):
 *    - Tự động ẩn Pinyin mặt trước cho từ đã thuộc sâu (`stability >= 14 ngày` && `reps >= 4`) để luyện đọc Hán tự thật.
 * 3. Visibility-Paused Response Timer:
 *    - Tạm dừng đồng hồ đo `responseMs` ngay khi người học ẩn tab / nghe điện thoại, không phạt FSRS oan xuống Hard.
 */
import type { SrsCardRecord } from './db';

export interface BacklogTriageResult {
  selected: SrsCardRecord[];
  deferredCount: number;
  capUsed: number;
  wasTriaged: boolean;
}

export function computeReviewBudgetCap(dailyGoalMinutes: number): number {
  const mins = Math.max(5, Math.min(60, Math.round(Number(dailyGoalMinutes) || 10)));
  // <= 35% thời lượng ngày, ~4 thẻ/phút, tối thiểu 10 thẻ và tối đa 60 thẻ/phiên
  return Math.max(10, Math.min(60, Math.round(mins * 0.35 * 4)));
}

/**
 * Sắp xếp xen kẽ thẻ yếu + thẻ ổn định & cắt trần Backlog Triage chống quá tải.
 */
export function triageReviewQueue(
  dueCards: SrsCardRecord[],
  opts?: { dailyGoalMinutes?: number; forceAll?: boolean },
): BacklogTriageResult {
  if (dueCards.length === 0) {
    return { selected: [], deferredCount: 0, capUsed: 0, wasTriaged: false };
  }

  const weak: SrsCardRecord[] = [];
  const steady: SrsCardRecord[] = [];
  for (const c of dueCards) {
    if ((c.card.lapses ?? 0) > 0 || (c.card.stability ?? 0) < 3) {
      weak.push(c);
    } else {
      steady.push(c);
    }
  }

  // Sắp xếp từng nhóm theo hạn cũ nhất trước (nhưng ổn định thứ tự)
  const byDueAsc = (a: SrsCardRecord, b: SrsCardRecord) =>
    new Date(a.card.due).getTime() - new Date(b.card.due).getTime();
  weak.sort(byDueAsc);
  steady.sort(byDueAsc);

  // Xen kẽ 2 thẻ yếu : 1 thẻ vững để giữ đà tự tin (Peak-End & flow)
  const interleaved: SrsCardRecord[] = [];
  let wi = 0;
  let si = 0;
  while (wi < weak.length || si < steady.length) {
    if (wi < weak.length) interleaved.push(weak[wi++]);
    if (wi < weak.length) interleaved.push(weak[wi++]);
    if (si < steady.length) interleaved.push(steady[si++]);
  }

  const cap = computeReviewBudgetCap(opts?.dailyGoalMinutes ?? 10);
  if (opts?.forceAll || interleaved.length <= cap) {
    return {
      selected: interleaved,
      deferredCount: 0,
      capUsed: cap,
      wasTriaged: false,
    };
  }

  return {
    selected: interleaved.slice(0, cap),
    deferredCount: interleaved.length - cap,
    capUsed: cap,
    wasTriaged: true,
  };
}

/**
 * Per-Word Pinyin Fading: với từ ZH đã có độ bền trí nhớ >= 14 ngày & >= 4 lần ôn,
 * tự ẩn Pinyin mặt trước để ép não nhận diện chữ Hán trực tiếp (bấm gợi ý hiện lại ngay).
 */
export function shouldFadePinyinForCard(card: SrsCardRecord): boolean {
  const stability = card.card.stability ?? 0;
  const reps = card.card.reps ?? 0;
  const lapses = card.card.lapses ?? 0;
  return stability >= 14 && reps >= 4 && lapses <= 2;
}

export interface VisibilityPausedTimer {
  reset(): void;
  getElapsedMs(): number;
  suggestEasyEligible(): boolean;
  dispose(): void;
}

/**
 * Bộ đếm thời gian phản xạ tự dừng khi người học ẩn tab/nghe điện thoại (`document.hidden`).
 * Chỉ dùng thời gian nhanh (< 2.6s) để gợi ý Easy; KHÔNG bao giờ tự phạt sang Hard khi người học bận!
 */
export function createVisibilityPausedTimer(): VisibilityPausedTimer {
  let accumulatedMs = 0;
  let runningSince: number | null = typeof document !== 'undefined' && document.hidden ? null : Date.now();

  const onVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    const now = Date.now();
    if (document.hidden) {
      if (runningSince !== null) {
        accumulatedMs += Math.max(0, now - runningSince);
        runningSince = null;
      }
    } else if (runningSince === null) {
      runningSince = now;
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  return {
    reset() {
      accumulatedMs = 0;
      runningSince = typeof document !== 'undefined' && document.hidden ? null : Date.now();
    },
    getElapsedMs() {
      const now = Date.now();
      return accumulatedMs + (runningSince !== null ? Math.max(0, now - runningSince) : 0);
    },
    suggestEasyEligible() {
      const ms = this.getElapsedMs();
      return ms > 250 && ms <= 2600;
    },
    dispose() {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    },
  };
}
