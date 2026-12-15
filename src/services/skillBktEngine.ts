/**
 * Động Cơ Theo Dõi Độ Thành Thạo Theo Kỹ Năng (Per-Skill BKT — `skillBktEngine.ts`, Brain V2 Phase 3):
 * - 100% TypeScript thuần, 0 dependency ngoài, 0 gọi mạng, 0 LLM.
 * - Mô hình Bayesian Knowledge Tracing (BKT) thận trọng, có phiên bản (`bkt-v1`),
 *   cập nhật xác suất thành thạo riêng cho từng kỹ năng (`skillId`) và từng ngôn ngữ (`zh` | `en` | `ja`).
 * - Chống thổi phồng độ thành thạo:
 *   + Từ chối mọi sự kiện `ungraded`, `isUntaught`, `isSeenAnswerRetry`, `isFlaggedContent`.
 *   + Chống ghi trùng theo `eventId` (`claimLearningEventId('bkt', eventId)`).
 *   + Gắn nhãn độ tin cậy `confidence`: `< 5` mẫu -> `'low'`, `5..14` -> `'medium'`, `>= 15` -> `'high'`.
 * - Lưu bảng nhầm lẫn có suy giảm theo thời gian (`halfLifeDays = 14`), giới hạn trần cứng `< 6 KB` / ngôn ngữ,
 *   cô lập tuyệt đối theo `accountScope` (`safeScopedGetItem/SetItem` — DT2-075).
 */
import type { ActiveLanguage } from './db';
import { claimLearningEventId, type LearningAnswerStatus } from './learningEventIdempotency';
import { getActiveAccountScope, safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import { getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export const BKT_MODEL_VERSION = 'bkt-v1';
export const MAX_BKT_SKILLS_PER_LANG = 40;
export const MAX_CONFUSION_PAIRS_PER_LANG = 30;
export const CONFUSION_DECAY_HALF_LIFE_DAYS = 14;

export interface BktParams {
  pInit: number;
  pTransition: number;
  pGuess: number;
  pSlip: number;
}

export const CONSERVATIVE_BKT_PARAMS: Readonly<BktParams> = Object.freeze({
  pInit: 0.15,
  pTransition: 0.14,
  pGuess: 0.22,
  pSlip: 0.08,
});

export type SkillConfidenceBand = 'low' | 'medium' | 'high';

export interface SkillBktRecord {
  skillId: string;
  languageCode: ActiveLanguage;
  masteryProbability: number;
  observedAccuracy: number;
  sampleCount: number;
  correctCount: number;
  confidence: SkillConfidenceBand;
  lastEvidenceAt: string;
  modelVersion: string;
}

export interface ConfusionPairRecord {
  pairKey: string;
  skillId: string;
  expected: string;
  chosen: string;
  rawCount: number;
  weightedScore: number;
  lastSeenAt: string;
}

export interface SkillBktSnapshot {
  version: 1;
  modelVersion: string;
  languageCode: ActiveLanguage;
  skills: Record<string, SkillBktRecord>;
  confusions: ConfusionPairRecord[];
  updatedAt: string;
}

export interface SkillEvidenceInput {
  eventId?: string;
  languageCode: ActiveLanguage;
  skillId: string;
  answerStatus: LearningAnswerStatus;
  hintUsed?: boolean;
  isUntaught?: boolean;
  isSeenAnswerRetry?: boolean;
  isFlaggedContent?: boolean;
  expected?: string;
  chosen?: string;
  occurredAt?: string;
}

export interface SkillEvidenceResult {
  applied: boolean;
  reason?: 'invalid-skill' | 'ungraded' | 'untaught' | 'seen-answer-retry' | 'flagged-content' | 'duplicate-event';
  record?: SkillBktRecord;
}

function clampProb(p: number): number {
  if (!Number.isFinite(p)) return CONSERVATIVE_BKT_PARAMS.pInit;
  return Number(Math.max(0.01, Math.min(0.99, p)).toFixed(4));
}

export function resolveSkillConfidence(sampleCount: number): SkillConfidenceBand {
  if (sampleCount >= 15) return 'high';
  if (sampleCount >= 5) return 'medium';
  return 'low';
}

function storageKeyForLang(lang: ActiveLanguage): string {
  return `yubao-brain-v2-bkt-${lang}-v1`;
}

function createEmptySnapshot(lang: ActiveLanguage): SkillBktSnapshot {
  return {
    version: 1,
    modelVersion: BKT_MODEL_VERSION,
    languageCode: lang,
    skills: {},
    confusions: [],
    updatedAt: getTrustedNowIso(),
  };
}

const memorySnapshots = new Map<string, SkillBktSnapshot>();

function memKey(lang: ActiveLanguage): string {
  return `${getActiveAccountScope()}::${lang}`;
}

export function getSkillMasterySnapshot(lang: ActiveLanguage): SkillBktSnapshot {
  const mk = memKey(lang);
  try {
    const raw = safeScopedGetItem(storageKeyForLang(lang));
    if (!raw) {
      return memorySnapshots.get(mk) ?? createEmptySnapshot(lang);
    }
    const parsed = JSON.parse(raw) as Partial<SkillBktSnapshot>;
    if (parsed && parsed.version === 1 && parsed.skills && typeof parsed.skills === 'object') {
      const snap: SkillBktSnapshot = {
        version: 1,
        modelVersion: typeof parsed.modelVersion === 'string' ? parsed.modelVersion : BKT_MODEL_VERSION,
        languageCode: lang,
        skills: parsed.skills as Record<string, SkillBktRecord>,
        confusions: Array.isArray(parsed.confusions) ? (parsed.confusions as ConfusionPairRecord[]) : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : getTrustedNowIso(),
      };
      memorySnapshots.set(mk, snap);
      return snap;
    }
  } catch {
    // Fallback to clean snapshot on corrupt JSON
  }
  return memorySnapshots.get(mk) ?? createEmptySnapshot(lang);
}

function saveSkillMasterySnapshot(snap: SkillBktSnapshot): void {
  // Áp trần cứng số kỹ năng & cặp nhầm lẫn để dữ liệu cục bộ luôn < 6 KB
  const skillEntries = Object.values(snap.skills);
  if (skillEntries.length > MAX_BKT_SKILLS_PER_LANG) {
    skillEntries.sort((a, b) => b.lastEvidenceAt.localeCompare(a.lastEvidenceAt));
    const trimmed: Record<string, SkillBktRecord> = {};
    for (const rec of skillEntries.slice(0, MAX_BKT_SKILLS_PER_LANG)) {
      trimmed[rec.skillId] = rec;
    }
    snap.skills = trimmed;
  }
  if (snap.confusions.length > MAX_CONFUSION_PAIRS_PER_LANG) {
    snap.confusions = [...snap.confusions]
      .sort((a, b) => b.weightedScore - a.weightedScore || b.lastSeenAt.localeCompare(a.lastSeenAt))
      .slice(0, MAX_CONFUSION_PAIRS_PER_LANG);
  }
  snap.updatedAt = getTrustedNowIso();
  memorySnapshots.set(memKey(snap.languageCode), snap);
  safeScopedSetItem(storageKeyForLang(snap.languageCode), JSON.stringify(snap), 'brainV2:bktSave');
}

function decayWeight(score: number, lastSeenIso: string, nowMs: number): number {
  const prevMs = new Date(lastSeenIso).getTime();
  if (!Number.isFinite(prevMs) || prevMs >= nowMs) return Math.max(0, score);
  const elapsedDays = (nowMs - prevMs) / 86_400_000;
  return score * Math.pow(0.5, elapsedDays / CONFUSION_DECAY_HALF_LIFE_DAYS);
}

/**
 * Cập nhật một quan sát học tập mới vào mô hình BKT cho kỹ năng tương ứng.
 * Đảm bảo tính đơn điệu: đúng tăng `masteryProbability`, sai giảm `masteryProbability`,
 * câu chưa chấm / chưa dạy / lặp `eventId` không bao giờ làm sai lệch trạng thái.
 */
export function recordSkillEvidence(
  input: SkillEvidenceInput,
  params: BktParams = CONSERVATIVE_BKT_PARAMS,
): SkillEvidenceResult {
  const skillId = String(input.skillId ?? '').trim().slice(0, 80);
  if (!skillId) return { applied: false, reason: 'invalid-skill' };
  if (input.answerStatus === 'ungraded') return { applied: false, reason: 'ungraded' };
  if (input.isUntaught) return { applied: false, reason: 'untaught' };
  if (input.isSeenAnswerRetry) return { applied: false, reason: 'seen-answer-retry' };
  if (input.isFlaggedContent) return { applied: false, reason: 'flagged-content' };

  if (input.eventId && !claimLearningEventId('bkt', input.eventId)) {
    const existing = getSkillMasterySnapshot(input.languageCode).skills[skillId];
    return { applied: false, reason: 'duplicate-event', record: existing };
  }

  const snap = getSkillMasterySnapshot(input.languageCode);
  const nowIso = input.occurredAt || getTrustedNowIso();
  const nowMs = Number.isFinite(new Date(nowIso).getTime()) ? new Date(nowIso).getTime() : getTrustedNowMs();

  const prev: SkillBktRecord = snap.skills[skillId] ?? {
    skillId,
    languageCode: input.languageCode,
    masteryProbability: params.pInit,
    observedAccuracy: 0,
    sampleCount: 0,
    correctCount: 0,
    confidence: 'low',
    lastEvidenceAt: nowIso,
    modelVersion: BKT_MODEL_VERSION,
  };

  const pPrior = clampProb(prev.masteryProbability);
  let pNext = pPrior;
  let correctDelta = 0;

  if (input.answerStatus === 'correct') {
    const num = pPrior * (1 - params.pSlip);
    const den = num + (1 - pPrior) * params.pGuess;
    const pPost = den > 0 ? num / den : pPrior;
    const rawNext = pPost + (1 - pPost) * params.pTransition;
    // Có gợi ý -> giảm tốc tăng thành thạo để tránh ảo giác biết bài
    pNext = input.hintUsed ? pPrior + (rawNext - pPrior) * 0.45 : rawNext;
    correctDelta = 1;
  } else if (input.answerStatus === 'partial') {
    pNext = pPrior + (1 - pPrior) * (params.pTransition * 0.25);
    correctDelta = 0.5;
  } else {
    // incorrect
    const num = pPrior * params.pSlip;
    const den = num + (1 - pPrior) * (1 - params.pGuess);
    const pPost = den > 0 ? num / den : pPrior * 0.5;
    pNext = pPost + (1 - pPost) * (params.pTransition * 0.2);
  }

  const nextSampleCount = prev.sampleCount + 1;
  const nextCorrectCount = Number((prev.correctCount + correctDelta).toFixed(2));
  const updated: SkillBktRecord = {
    skillId,
    languageCode: input.languageCode,
    masteryProbability: clampProb(pNext),
    observedAccuracy: Number(Math.max(0, Math.min(1, nextCorrectCount / nextSampleCount)).toFixed(4)),
    sampleCount: nextSampleCount,
    correctCount: nextCorrectCount,
    confidence: resolveSkillConfidence(nextSampleCount),
    lastEvidenceAt: nowIso,
    modelVersion: BKT_MODEL_VERSION,
  };

  snap.skills[skillId] = updated;

  // Ghi nhận cặp nhầm lẫn có suy giảm theo thời gian khi người học trả lời sai
  if (input.answerStatus === 'incorrect') {
    const expected = String(input.expected ?? '').trim().slice(0, 64);
    const chosen = String(input.chosen ?? '').trim().slice(0, 64);
    if (expected && chosen && expected !== chosen) {
      const pairKey = `${skillId}::${expected}=>${chosen}`;
      const existingPair = snap.confusions.find((c) => c.pairKey === pairKey);
      if (existingPair) {
        existingPair.rawCount += 1;
        existingPair.weightedScore = Number(
          (decayWeight(existingPair.weightedScore, existingPair.lastSeenAt, nowMs) + 1).toFixed(3),
        );
        existingPair.lastSeenAt = nowIso;
      } else {
        snap.confusions.push({
          pairKey,
          skillId,
          expected,
          chosen,
          rawCount: 1,
          weightedScore: 1,
          lastSeenAt: nowIso,
        });
      }
    }
  }

  saveSkillMasterySnapshot(snap);
  return { applied: true, record: updated };
}

/** Danh sách các kỹ năng còn yếu nhất (xếp ưu tiên mẫu đủ tin cậy & xác suất thành thạo thấp). */
export function listWeakBktSkills(
  lang: ActiveLanguage,
  opts?: { maxCount?: number; maxMastery?: number; minSamples?: number },
): SkillBktRecord[] {
  const maxCount = opts?.maxCount ?? 5;
  const maxMastery = opts?.maxMastery ?? 0.72;
  const minSamples = opts?.minSamples ?? 1;
  const snap = getSkillMasterySnapshot(lang);
  return Object.values(snap.skills)
    .filter((s) => s.sampleCount >= minSamples && s.masteryProbability <= maxMastery)
    .sort((a, b) => a.masteryProbability - b.masteryProbability || b.sampleCount - a.sampleCount)
    .slice(0, maxCount);
}

/** Các cặp nhầm lẫn nóng nhất (tính lại suy giảm theo thời gian thực tại `nowMs`). */
export function getConfusionHotspots(
  lang: ActiveLanguage,
  opts?: { maxCount?: number; nowMs?: number },
): ConfusionPairRecord[] {
  const maxCount = opts?.maxCount ?? 5;
  const nowMs = opts?.nowMs ?? getTrustedNowMs();
  const snap = getSkillMasterySnapshot(lang);
  return snap.confusions
    .map((c) => ({
      ...c,
      weightedScore: Number(decayWeight(c.weightedScore, c.lastSeenAt, nowMs).toFixed(3)),
    }))
    .filter((c) => c.weightedScore >= 0.2)
    .sort((a, b) => b.weightedScore - a.weightedScore)
    .slice(0, maxCount);
}

/** Xoá dữ liệu BKT cho 1 ngôn ngữ hoặc cả 3 ngôn ngữ (test / reset tiến độ). */
export function resetSkillBktState(lang?: ActiveLanguage): void {
  const langs: ActiveLanguage[] = lang ? [lang] : ['zh', 'en', 'ja'];
  for (const l of langs) {
    memorySnapshots.delete(memKey(l));
    safeScopedSetItem(storageKeyForLang(l), JSON.stringify(createEmptySnapshot(l)), 'brainV2:bktReset');
  }
}
