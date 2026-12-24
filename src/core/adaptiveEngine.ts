/**
 * Adaptive Learning, Confusion Matrix & Prerequisite Decay Engine (`src/core/adaptiveEngine.ts`)
 * Implements research-backed spaced discrimination & interleaving guardrails:
 *   1. Confusion Matrix: tracks which distractors the learner mistakes for a target word.
 *   2. Asymmetric Contrastive Feedback: explains WHY the wrongly picked word differs from the target.
 *   3. Prerequisite Decay Guardian: detects when a Tier 1 root inside a Tier 2-4 lesson has R(t) < 0.85.
 *   4. Interference-Aware FSRS Queue: orders by lowest Retrievability R(t) first while spacing out
 *      directly confused minimal pairs so FSRS-5 doesn't suffer retroactive interference!
 */
import type { CompiledCorpus, CompiledLesson } from './types';
import type { ProgressSnapshot } from './worldStore';
import { getAtomComponents } from './worldStore';
import { getCardRetrievability } from './fsrsEngine';

export interface ConfusedPairSummary {
  expectedId: string;
  confusedWithId: string;
  count: number;
}

export function getTopConfusedPairs(
  snap: ProgressSnapshot,
  corpus: CompiledCorpus,
  limit = 6,
): ConfusedPairSummary[] {
  const matrix = snap.confusionPairs ?? {};
  const list: ConfusedPairSummary[] = [];
  for (const [expectedId, targets] of Object.entries(matrix)) {
    if (!corpus.atoms[expectedId] || !targets) continue;
    for (const [confusedWithId, count] of Object.entries(targets)) {
      if (!corpus.atoms[confusedWithId] || count <= 0) continue;
      list.push({ expectedId, confusedWithId, count });
    }
  }
  list.sort((a, b) => b.count - a.count || a.expectedId.localeCompare(b.expectedId));
  return list.slice(0, limit);
}

/**
 * Generates specific, constructive contrastive feedback when a learner picks a wrong option.
 */
export function buildContrastiveFeedback(
  expectedId: string,
  wrongPickedId: string,
  corpus: CompiledCorpus,
): string | null {
  if (!wrongPickedId || wrongPickedId === expectedId) return null;
  const wrongAtom = corpus.atoms[wrongPickedId];
  const rightAtom = corpus.atoms[expectedId];
  if (!wrongAtom || !rightAtom) return null;
  const wrongGloss = wrongAtom.v.split(/[;,]/)[0].trim();
  return `Phân biệt nhanh:「${wrongPickedId}」(${wrongAtom.p}) nghĩa là "${wrongGloss}" — hãy tìm đúng từ mục tiêu nhé!`;
}

export interface DecayingRootAlert {
  rootId: string;
  retrievabilityPct: number;
  phonetic: string;
  meaning: string;
}

/**
 * Checks whether any Tier 1 component root required by a Tier 2-4 lesson has faded below 85% retrievability.
 */
export function findDecayingRootPrerequisites(
  lesson: CompiledLesson,
  snap: ProgressSnapshot,
  corpus: CompiledCorpus,
  now = new Date(),
): DecayingRootAlert[] {
  if (lesson.t < 2) return [];
  const demoted = new Set(snap.demotedAtoms);
  const seen = new Set<string>();
  const alerts: DecayingRootAlert[] = [];

  for (const wordId of lesson.w) {
    for (const rootId of getAtomComponents(wordId, corpus)) {
      if (seen.has(rootId)) continue;
      seen.add(rootId);
      const atom = corpus.atoms[rootId];
      if (!atom) continue;
      const card = snap.fsrsCardsByAtom?.[rootId];
      const fallbackDue = snap.fsrsDueByAtom[rootId];
      if (!card && !fallbackDue && !demoted.has(rootId)) continue;
      const r = demoted.has(rootId) ? 0.35 : getCardRetrievability(card, fallbackDue, now);
      if (r < 0.85) {
        alerts.push({
          rootId,
          retrievabilityPct: Math.round(r * 100),
          phonetic: atom.p,
          meaning: atom.v.split(/[;,]/)[0].trim(),
        });
      }
    }
  }
  alerts.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct);
  return alerts.slice(0, 4);
}

/**
 * Interference-Aware Smart FSRS Review Queue:
 * - Orders due/fading items by lowest Retrievability R(t) first
 * - Separates directly confused minimal pairs by >= 2 slots to avoid artificial FSRS difficulty spikes
 */
export function buildSmartFsrsQueue(
  snap: ProgressSnapshot,
  corpus: CompiledCorpus,
  now = new Date(),
): { dueCount: number; items: string[] } {
  const nowMs = now.getTime();
  const dueScored: { id: string; r: number }[] = [];
  const allTracked = new Set<string>([
    ...Object.keys(snap.fsrsDueByAtom || {}),
    ...Object.keys(snap.fsrsCardsByAtom || {}),
  ]);

  for (const id of allTracked) {
    if (!corpus.atoms[id]) continue;
    const dueIso = snap.fsrsCardsByAtom?.[id]?.due ?? snap.fsrsDueByAtom[id];
    const r = getCardRetrievability(snap.fsrsCardsByAtom?.[id], snap.fsrsDueByAtom[id], now);
    if ((dueIso && Date.parse(dueIso) <= nowMs) || r < 0.85) {
      dueScored.push({ id, r });
    }
  }

  dueScored.sort((a, b) => a.r - b.r);
  const dueIds = dueScored.map((x) => x.id);
  const dueSet = new Set(dueIds);

  const bookmarked = (snap.bookmarkedAtoms ?? []).filter((id) => corpus.atoms[id] && !dueSet.has(id));
  const bookSet = new Set(bookmarked);
  const demoted = snap.demotedAtoms.filter(
    (id) => corpus.atoms[id] && !dueSet.has(id) && !bookSet.has(id),
  );
  const demSet = new Set(demoted);
  const verified = snap.verifiedAtoms.filter(
    (id) => corpus.atoms[id] && !dueSet.has(id) && !bookSet.has(id) && !demSet.has(id),
  );

  const rawList = [...dueIds, ...demoted, ...bookmarked, ...verified.slice(0, 24)];

  // Space out directly confused pairs so consecutive reviews don't trigger proactive interference
  const matrix = snap.confusionPairs ?? {};
  const isConfusedPair = (a: string, b: string) =>
    Boolean((matrix[a] && matrix[a][b]) || (matrix[b] && matrix[b][a]));

  const spaced: string[] = [];
  const pending = [...rawList];
  while (pending.length > 0) {
    const prev1 = spaced[spaced.length - 1];
    const prev2 = spaced[spaced.length - 2];
    const safeIdx = pending.findIndex(
      (cand) => (!prev1 || !isConfusedPair(prev1, cand)) && (!prev2 || !isConfusedPair(prev2, cand)),
    );
    const pickIdx = safeIdx !== -1 ? safeIdx : 0;
    spaced.push(pending.splice(pickIdx, 1)[0]);
  }

  return {
    dueCount: dueIds.length + demoted.length + bookmarked.length,
    items: spaced,
  };
}
