/**
 * True FSRS-5 Full Card State Engine (`src/core/fsrsEngine.ts`)
 * Persists full DSR card state (Difficulty, Stability, Retrievability, Reps, Lapses, State)
 * instead of resetting cards on every review, enabling:
 *   - Genuine compounding memory stability S across repeated Good/Easy reviews
 *   - Exact power-law Retrievability R(t) via ts-fsrs `get_retrievability`
 *   - Real calculated next-interval previews on all 4 grading buttons (Again/Hard/Good/Easy)
 *   - Seamless zero-loss migration of legacy due-only snapshots
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type State } from 'ts-fsrs';

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

export interface SerializedFsrsCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: State;
  last_review?: string;
}

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365,
    enable_fuzz: false,
  }),
);

export const GRADE_TO_RATING: Record<
  ReviewGrade,
  typeof Rating.Again | typeof Rating.Hard | typeof Rating.Good | typeof Rating.Easy
> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export function serializeFsrsCard(card: Card): SerializedFsrsCard {
  return {
    due: card.due instanceof Date ? card.due.toISOString() : String(card.due),
    stability: Number(card.stability.toFixed(4)),
    difficulty: Number(card.difficulty.toFixed(4)),
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps ?? 0,
    state: card.state,
    ...(card.last_review
      ? {
          last_review:
            card.last_review instanceof Date ? card.last_review.toISOString() : String(card.last_review),
        }
      : {}),
  };
}

export function deserializeFsrsCard(raw: SerializedFsrsCard | undefined, fallbackDueIso?: string, now = new Date()): Card {
  if (!raw || typeof raw !== 'object') {
    const empty = createEmptyCard(now);
    if (fallbackDueIso) {
      const dueDate = new Date(fallbackDueIso);
      if (!Number.isNaN(dueDate.getTime())) {
        return {
          ...empty,
          due: dueDate,
          stability: 2.3,
          difficulty: 4.5,
          reps: 1,
          state: 2 as State,
          // Legacy due-only data has no recorded review timestamp. The inferred
          // timestamp must never be after now (FSRS rejects negative elapsed days).
          last_review: new Date(Math.min(now.getTime(), dueDate.getTime() - 86400000)),
        };
      }
    }
    return empty;
  }
  const dueDate = new Date(raw.due);
  const validState = raw.state === 0 || raw.state === 1 || raw.state === 2 || raw.state === 3;
  const stability = typeof raw.stability === 'number' && Number.isFinite(raw.stability) && raw.stability >= 0 && raw.stability <= 36500 ? raw.stability : NaN;
  const difficulty = typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty) && raw.difficulty >= 0 && raw.difficulty <= 10 ? raw.difficulty : NaN;
  if (Number.isNaN(dueDate.getTime()) || !validState || Number.isNaN(stability) || Number.isNaN(difficulty)) {
    return createEmptyCard(now);
  }
  const lastRev = raw.last_review ? new Date(raw.last_review) : undefined;
  return {
    due: dueDate,
    stability,
    difficulty,
    elapsed_days: typeof raw.elapsed_days === 'number' && Number.isFinite(raw.elapsed_days) && raw.elapsed_days >= 0 ? raw.elapsed_days : 0,
    scheduled_days: typeof raw.scheduled_days === 'number' && Number.isFinite(raw.scheduled_days) && raw.scheduled_days >= 0 ? raw.scheduled_days : 0,
    reps: typeof raw.reps === 'number' && Number.isFinite(raw.reps) && raw.reps >= 0 ? Math.floor(raw.reps) : 0,
    lapses: typeof raw.lapses === 'number' && Number.isFinite(raw.lapses) && raw.lapses >= 0 ? Math.floor(raw.lapses) : 0,
    learning_steps: typeof raw.learning_steps === 'number' && Number.isFinite(raw.learning_steps) && raw.learning_steps >= 0 ? Math.floor(raw.learning_steps) : 0,
    state: raw.state,
    last_review: lastRev && !Number.isNaN(lastRev.getTime())
      ? new Date(Math.min(now.getTime(), lastRev.getTime()))
      : raw.state === 0 ? undefined : new Date(Math.min(now.getTime(), dueDate.getTime() - 86400000)),
  };
}

export function formatIntervalVi(dueDate: Date, now = new Date()): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const mins = Math.round(diffMs / 60000);
  if (mins < 2) return '1 phút';
  if (mins < 60) return `${mins} phút`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(diffMs / 86400000);
  if (days < 30) return `${days} ngày`;
  const months = Math.round((days / 30) * 10) / 10;
  return `${String(months).replace('.', ',')} tháng`;
}

export function reviewCardFsrs5(
  existing: SerializedFsrsCard | undefined,
  grade: ReviewGrade,
  fallbackDueIso?: string,
  now = new Date(),
): { card: SerializedFsrsCard; intervalDays: number; intervalLabelVi: string } {
  const baseCard = deserializeFsrsCard(existing, fallbackDueIso, now);
  let nextCard: Card;
  try {
    nextCard = scheduler.next(baseCard, now, GRADE_TO_RATING[grade]).card;
  } catch {
    // A malformed legacy card is not evidence of durable memory. Start a safe
    // schedule for this legitimately due review instead of crashing the book.
    nextCard = scheduler.next(createEmptyCard(now), now, GRADE_TO_RATING[grade]).card;
  }
  const serialized = serializeFsrsCard(nextCard);
  const intervalDays = Math.max(0, Math.round((nextCard.due.getTime() - now.getTime()) / 86400000));
  return {
    card: serialized,
    intervalDays,
    intervalLabelVi: formatIntervalVi(nextCard.due, now),
  };
}

export function previewFsrs5Intervals(
  existing: SerializedFsrsCard | undefined,
  fallbackDueIso?: string,
  now = new Date(),
): Record<ReviewGrade, string> {
  const baseCard = deserializeFsrsCard(existing, fallbackDueIso, now);
  let preview;
  try { preview = scheduler.repeat(baseCard, now); }
  catch { preview = scheduler.repeat(createEmptyCard(now), now); }
  return {
    again: formatIntervalVi(preview[Rating.Again].card.due, now),
    hard: formatIntervalVi(preview[Rating.Hard].card.due, now),
    good: formatIntervalVi(preview[Rating.Good].card.due, now),
    easy: formatIntervalVi(preview[Rating.Easy].card.due, now),
  };
}

/**
 * Exact FSRS-5 Retrievability R(t) in [0, 1] — probability learner can recall this atom right now.
 */
export function getCardRetrievability(
  existing: SerializedFsrsCard | undefined,
  fallbackDueIso?: string,
  now = new Date(),
): number {
  if (!existing && !fallbackDueIso) return 0;
  const card = deserializeFsrsCard(existing, fallbackDueIso, now);
  if (card.reps === 0 && !card.last_review) return 1;
  try {
    const r = scheduler.get_retrievability(card, now, false);
    if (typeof r === 'number' && Number.isFinite(r)) return Math.max(0, Math.min(1, r));
  } catch {
    // fallback power-law curve
  }
  const elapsedDays = Math.max(
    0,
    (now.getTime() - (card.last_review?.getTime() ?? now.getTime())) / 86400000,
  );
  const s = Math.max(0.2, card.stability || 1);
  return Math.max(0, Math.min(1, Math.pow(1 + elapsedDays / (9 * s), -1)));
}

export interface MemoryTelemetry {
  trackedCount: number;
  learningCount: number;      // S < 3 days
  consolidatingCount: number; // 3 <= S < 14 days
  durableCount: number;       // S >= 14 days
  fadingCount: number;        // R(t) < 0.85
  avgRetrievabilityPct: number;
  avgStabilityDays: number;
}

export function computeMemoryTelemetry(
  cardsByAtom: Record<string, SerializedFsrsCard> | undefined,
  dueByAtom: Record<string, string>,
  now = new Date(),
): MemoryTelemetry {
  const ids = new Set<string>([...Object.keys(dueByAtom || {}), ...Object.keys(cardsByAtom || {})]);
  if (ids.size === 0) {
    return {
      trackedCount: 0,
      learningCount: 0,
      consolidatingCount: 0,
      durableCount: 0,
      fadingCount: 0,
      avgRetrievabilityPct: 100,
      avgStabilityDays: 0,
    };
  }

  let learningCount = 0;
  let consolidatingCount = 0;
  let durableCount = 0;
  let fadingCount = 0;
  let sumR = 0;
  let sumS = 0;

  for (const id of ids) {
    const c = cardsByAtom?.[id];
    const fallback = dueByAtom[id];
    const r = getCardRetrievability(c, fallback, now);
    const s = c?.stability ?? 2.3;
    sumR += r;
    sumS += s;
    if (r < 0.85) fadingCount++;
    if (s < 3) learningCount++;
    else if (s < 14) consolidatingCount++;
    else durableCount++;
  }

  return {
    trackedCount: ids.size,
    learningCount,
    consolidatingCount,
    durableCount,
    fadingCount,
    avgRetrievabilityPct: Math.round((sumR / ids.size) * 100),
    avgStabilityDays: Math.round((sumS / ids.size) * 10) / 10,
  };
}
