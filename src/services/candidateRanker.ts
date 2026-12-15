/**
 * Bộ Xếp Hạng Ứng Viên Học Tập Giải Thích Được (`candidateRanker.ts` — Brain V2 Phase 4, Spec §9):
 * - 100% cục bộ, tất định (deterministic), 0 LLM, 0 gọi mạng.
 * - Quy trình 2 bước rõ ràng:
 *   1. Lọc điều kiện hợp lệ (Eligibility Filter): loại bỏ mục chưa hợp lệ, sai ngôn ngữ, thiếu tiên quyết, hoặc quá tải.
 *   2. Chấm điểm đa yếu tố chuẩn hoá `[0..1]` và sinh giải thích tiếng Việt ngắn gọn (`reasonVi`).
 */
import type { ActiveLanguage } from './db';

export type CandidateActionKind = 'drill' | 'mistakes' | 'review' | 'lab' | 'continue';

export interface CandidateFactors {
  /** Độ gấp của thẻ / từ đến hạn ôn (0..1). */
  dueUrgency: number;
  /** Mức độ yếu của kỹ năng liên quan theo BKT/IRT (0..1). */
  skillWeakness: number;
  /** Tần suất lặp lại lỗi sai nhiều phiên (0..1). */
  errorRecurrence: number;
  /** Giá trị tiến bộ chương trình nếu hoàn thành (0..1). */
  curriculumGain: number;
  /** Đóng góp cân bằng 4 kỹ năng Nghe–Nói–Đọc–Viết (0..1). */
  coverageBalance: number;
  /** Mức tiêu hao nhận thức / độ mệt của hoạt động (0..1, trừ điểm). */
  fatigueCost: number;
  /** Mức lệch so với quỹ thời gian hiện có của người học (0..1, trừ điểm). */
  timeMismatch: number;
}

export interface LearningCandidateInput {
  id: string;
  languageCode: ActiveLanguage;
  actionKind: CandidateActionKind;
  titleVi: string;
  valid?: boolean;
  prerequisitesMet?: boolean;
  estimatedMinutes: number;
  factors: CandidateFactors;
  payload?: unknown;
}

export interface RankerContext {
  activeLanguage: ActiveLanguage;
  availableMinutes?: number;
  fatigueScore?: number; // 0..1
}

export interface RankedLearningCandidate extends LearningCandidateInput {
  score: number;
  reasonVi: string;
}

export interface RejectedLearningCandidate {
  id: string;
  reason: 'invalid' | 'wrong-language' | 'missing-prerequisite' | 'over-fatigued';
}

export interface CandidateRankingResult {
  ranked: RankedLearningCandidate[];
  rejected: RejectedLearningCandidate[];
}

export const RANKER_WEIGHTS = Object.freeze({
  dueUrgency: 0.28,
  skillWeakness: 0.26,
  errorRecurrence: 0.18,
  curriculumGain: 0.14,
  coverageBalance: 0.10,
  fatigueCost: 0.12,
  timeMismatch: 0.12,
});

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function explainTopFactorVi(f: CandidateFactors, kind: CandidateActionKind): string {
  const weighted: Array<{ key: keyof CandidateFactors; val: number; text: string }> = [
    { key: 'errorRecurrence', val: RANKER_WEIGHTS.errorRecurrence * f.errorRecurrence, text: 'Lỗi này lặp lại nhiều lần nên xử lý trước sẽ nhẹ bài sau.' },
    { key: 'skillWeakness', val: RANKER_WEIGHTS.skillWeakness * f.skillWeakness, text: 'Kỹ năng này đang thấp nhất trong hồ sơ hiện tại của bạn.' },
    { key: 'dueUrgency', val: RANKER_WEIGHTS.dueUrgency * f.dueUrgency, text: 'Nhiều từ đang đến đúng điểm sắp quên, ôn ngay giữ trí nhớ tốt nhất.' },
    { key: 'curriculumGain', val: RANKER_WEIGHTS.curriculumGain * f.curriculumGain, text: 'Mở rộng đều bài mới theo đúng trình tự lộ trình.' },
    { key: 'coverageBalance', val: RANKER_WEIGHTS.coverageBalance * f.coverageBalance, text: 'Giúp cân bằng lại 4 kỹ năng Nghe · Nói · Đọc · Viết.' },
  ];
  weighted.sort((a, b) => b.val - a.val);
  if (kind === 'mistakes' && f.errorRecurrence >= 0.45) {
    return 'Xóa sạch các từ vừa nhầm giúp tránh lặp lại lỗi ở bài kế tiếp.';
  }
  return weighted[0]?.text ?? 'Phù hợp nhất với tiến độ và quỹ thời gian hiện tại của bạn.';
}

/**
 * Lọc điều kiện hợp lệ & xếp hạng tất định danh sách ứng viên hoạt động học tập.
 */
export function rankLearningCandidates(
  candidates: readonly LearningCandidateInput[],
  context: RankerContext,
): CandidateRankingResult {
  const availableMinutes = Math.max(2, Math.min(60, Math.round(context.availableMinutes ?? 10)));
  const fatigueScore = clamp01(context.fatigueScore ?? 0);

  const rejected: RejectedLearningCandidate[] = [];
  const eligible: RankedLearningCandidate[] = [];

  for (const cand of candidates) {
    if (cand.valid === false || !cand.id?.trim() || !cand.titleVi?.trim()) {
      rejected.push({ id: cand.id || 'unknown', reason: 'invalid' });
      continue;
    }
    if (cand.languageCode !== context.activeLanguage) {
      rejected.push({ id: cand.id, reason: 'wrong-language' });
      continue;
    }
    if (cand.prerequisitesMet === false) {
      rejected.push({ id: cand.id, reason: 'missing-prerequisite' });
      continue;
    }
    if (fatigueScore >= 0.85 && cand.factors.fatigueCost >= 0.8) {
      rejected.push({ id: cand.id, reason: 'over-fatigued' });
      continue;
    }

    const timeOverflow = Math.max(0, (cand.estimatedMinutes - availableMinutes) / Math.max(3, availableMinutes));
    const norm: CandidateFactors = {
      dueUrgency: clamp01(cand.factors.dueUrgency),
      skillWeakness: clamp01(cand.factors.skillWeakness),
      errorRecurrence: clamp01(cand.factors.errorRecurrence),
      curriculumGain: clamp01(cand.factors.curriculumGain),
      coverageBalance: clamp01(cand.factors.coverageBalance),
      fatigueCost: clamp01(cand.factors.fatigueCost + fatigueScore * 0.25),
      timeMismatch: clamp01(Math.max(cand.factors.timeMismatch, timeOverflow)),
    };

    const rawScore =
      RANKER_WEIGHTS.dueUrgency * norm.dueUrgency +
      RANKER_WEIGHTS.skillWeakness * norm.skillWeakness +
      RANKER_WEIGHTS.errorRecurrence * norm.errorRecurrence +
      RANKER_WEIGHTS.curriculumGain * norm.curriculumGain +
      RANKER_WEIGHTS.coverageBalance * norm.coverageBalance -
      RANKER_WEIGHTS.fatigueCost * norm.fatigueCost -
      RANKER_WEIGHTS.timeMismatch * norm.timeMismatch;

    eligible.push({
      ...cand,
      factors: norm,
      score: Number(rawScore.toFixed(4)),
      reasonVi: explainTopFactorVi(norm, cand.actionKind),
    });
  }

  eligible.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { ranked: eligible, rejected };
}
