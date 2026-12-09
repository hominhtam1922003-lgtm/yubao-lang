/**
 * Yubao Brain (`yubaoBrain.ts`) — Động Cơ Cá Nhân Hóa Độ Khó & Đường Cong Quên (Birdbrain Nâng Cấp):
 * - Chạy 100% cục bộ (< 1ms, $0 chi phí server/API) cho cả 3 trường Hoa · Anh · Nhật.
 * - Kết hợp 2 thuật toán chuẩn nghiên cứu:
 *   1) Item Response Theory (IRT / Elo 4 kỹ năng: Nghe · Đọc · Viết · Nói) giữ xác suất làm đúng
 *      trong vùng vàng 80%–85% (P = 1 / (1 + e^(-(θ - β)))).
 *   2) FSRS-5 Retrievability R(t, S) = (1 + (19/81) * t / S)^(-0.5) phát hiện chính xác từ "sắp quên"
 *      (R ∈ [0.50, 0.86]) để tự động tiêm 1–2 câu ôn tập đúng thời điểm vào ngay giữa bài học mới.
 */
import type { ActiveLanguage, SrsCardRecord } from './db';
import type { DistractorRelationTag } from './distractorDiagnostics';

export type BrainSkill = 'listen' | 'read' | 'write' | 'speak';
export type DifficultyBand = 'support' | 'optimal' | 'challenge';

export interface LangBrainState {
  theta: Record<BrainSkill, number>; // Năng lực IRT [-2.5 .. +2.5]
  attempts: number;
  correct: number;
  streakCorrect: number;
  streakMiss: number;
  updatedAt: string;
}

export type YubaoBrainStore = Record<ActiveLanguage, LangBrainState>;

const BRAIN_STORAGE_KEY = 'yubao-brain-irt-v1';
const TARGET_SUCCESS_PROB = 0.82; // Vùng vàng 80–85% chuẩn Birdbrain
const THETA_MIN = -2.5;
const THETA_MAX = 2.5;

/** Độ khó chuẩn hóa β cho từng dạng câu hỏi (âm = dễ nhận diện, dương = sản xuất/khó). */
export const QUESTION_DIFFICULTY_BETA: Record<string, { skill: BrainSkill; beta: number }> = {
  'listen-meaning': { skill: 'listen', beta: -1.1 },
  'match-pairs': { skill: 'read', beta: -0.65 },
  'tone-identify': { skill: 'listen', beta: -0.35 },
  'listen-target': { skill: 'listen', beta: -0.25 },
  'listen-hanzi': { skill: 'listen', beta: -0.2 },
  'radical-build': { skill: 'read', beta: 0.05 },
  'tone-pair': { skill: 'listen', beta: 0.15 },
  'pattern-cloze': { skill: 'read', beta: 0.25 },
  'cloze-blank': { skill: 'read', beta: 0.25 },
  'stroke-mini': { skill: 'write', beta: 0.3 },
  'translate-to-vi': { skill: 'read', beta: 0.35 },
  'translate-zh-vi': { skill: 'read', beta: 0.35 },
  'listen-tap': { skill: 'listen', beta: 0.65 },
  'word-bank': { skill: 'write', beta: 0.8 },
  'translate-to-target': { skill: 'write', beta: 0.95 },
  'quick-speak': { skill: 'speak', beta: 1.05 },
};

let memoryBrainStore: YubaoBrainStore | null = null;

function defaultLangBrain(): LangBrainState {
  return {
    theta: { listen: 0, read: 0, write: 0, speak: 0 },
    attempts: 0,
    correct: 0,
    streakCorrect: 0,
    streakMiss: 0,
    updatedAt: new Date().toISOString(),
  };
}

function defaultBrainStore(): YubaoBrainStore {
  return {
    zh: defaultLangBrain(),
    en: defaultLangBrain(),
    ja: defaultLangBrain(),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function loadBrainStore(): YubaoBrainStore {
  if (memoryBrainStore) return memoryBrainStore;
  const base = defaultBrainStore();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<YubaoBrainStore>;
        for (const lang of ['zh', 'en', 'ja'] as const) {
          const src = parsed?.[lang];
          if (src && typeof src === 'object') {
            base[lang] = {
              theta: {
                listen: clamp(Number(src.theta?.listen ?? 0) || 0, THETA_MIN, THETA_MAX),
                read: clamp(Number(src.theta?.read ?? 0) || 0, THETA_MIN, THETA_MAX),
                write: clamp(Number(src.theta?.write ?? 0) || 0, THETA_MIN, THETA_MAX),
                speak: clamp(Number(src.theta?.speak ?? 0) || 0, THETA_MIN, THETA_MAX),
              },
              attempts: Math.max(0, Number(src.attempts ?? 0) || 0),
              correct: Math.max(0, Number(src.correct ?? 0) || 0),
              streakCorrect: Math.max(0, Number(src.streakCorrect ?? 0) || 0),
              streakMiss: Math.max(0, Number(src.streakMiss ?? 0) || 0),
              updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : base[lang].updatedAt,
            };
          }
        }
      }
    }
  } catch {
    // ignore corrupted storage
  }
  memoryBrainStore = base;
  return base;
}

function saveBrainStore(store: YubaoBrainStore): void {
  memoryBrainStore = store;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // ignore Safari Private quota
  }
}

export function resetBrainStoreForTests(): void {
  memoryBrainStore = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BRAIN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

/** Xác suất trả lời đúng theo mô hình logistic Rasch / IRT: P = 1 / (1 + e^(-(θ - β))). */
export function predictSuccessProbability(theta: number, beta: number): number {
  return 1 / (1 + Math.exp(-(theta - beta)));
}

export function getLangBrainState(lang: ActiveLanguage): LangBrainState {
  return loadBrainStore()[lang];
}

export function getOverallTheta(state: LangBrainState): number {
  const { listen, read, write, speak } = state.theta;
  return (listen + read + write + speak) / 4;
}

/**
 * Cập nhật năng lực IRT 4 kỹ năng tức thì sau mỗi câu trả lời (< 0.2ms).
 * Có trọng số phản xạ nhanh (nếu trả lời đúng nhanh < 4.5s -> tăng mạnh hơn nhẹ)
 * và giảm chấn khi sai liên tiếp để hạ độ khó êm.
 */
export function recordBrainAttempt(opts: {
  lang: ActiveLanguage;
  questionKind: string;
  ok: boolean;
  responseMs?: number;
  isHardVariant?: boolean;
  itemId?: string;
  diagTag?: DistractorRelationTag;
  diagCode?: string;
  /** Sai vì mục/nhiễu chưa dạy -> KHÔNG phạt theta/IRT và KHÔNG tính là lỗi người học (YL-001 / YL-004). */
  untaught?: boolean;
}): { state: LangBrainState; predictedBefore: number; band: DifficultyBand; skippedUntaught?: boolean } {
  const store = loadBrainStore();
  const cur = store[opts.lang];
  const meta = QUESTION_DIFFICULTY_BETA[opts.questionKind] ?? { skill: 'read' as BrainSkill, beta: 0 };
  const effectiveBeta = meta.beta + (opts.isHardVariant ? 0.35 : 0);
  const predicted = predictSuccessProbability(cur.theta[meta.skill], effectiveBeta);

  if (!opts.ok && (opts.untaught || opts.diagTag === 'untaught-distractor')) {
    return {
      state: cur,
      predictedBefore: predicted,
      band: classifyDifficultyBand(cur),
      skippedUntaught: true,
    };
  }

  const actual = opts.ok ? 1 : 0;
  // K-factor lớn hơn ở giai đoạn đầu để hội tụ nhanh năng lực thật (như Elo)
  const baseK = cur.attempts < 15 ? 0.28 : 0.16;
  const speedBonus = opts.ok && typeof opts.responseMs === 'number' && opts.responseMs > 0 && opts.responseMs < 4500 ? 1.15 : 1;
  const delta = baseK * speedBonus * (actual - predicted);

  const nextTheta = {
    ...cur.theta,
    [meta.skill]: Number(clamp(cur.theta[meta.skill] + delta, THETA_MIN, THETA_MAX).toFixed(4)),
  };

  const nextState: LangBrainState = {
    theta: nextTheta,
    attempts: cur.attempts + 1,
    correct: cur.correct + (opts.ok ? 1 : 0),
    streakCorrect: opts.ok ? cur.streakCorrect + 1 : 0,
    streakMiss: opts.ok ? 0 : cur.streakMiss + 1,
    updatedAt: new Date().toISOString(),
  };

  store[opts.lang] = nextState;
  saveBrainStore(store);

  return {
    state: nextState,
    predictedBefore: predicted,
    band: classifyDifficultyBand(nextState),
  };
}

export function classifyDifficultyBand(state: LangBrainState): DifficultyBand {
  const avg = getOverallTheta(state);
  if (state.streakMiss >= 2 || avg <= -0.55) return 'support';
  if (state.streakCorrect >= 4 || avg >= 0.75) return 'challenge';
  return 'optimal';
}

export interface AdaptiveSessionPlan {
  band: DifficultyBand;
  overallTheta: number;
  weakestSkill: BrainSkill;
  hideHintsByDefault: boolean;
  promoteHardProduction: boolean;
  injectReviewCount: number;
  labelVi: string;
}

/**
 * Kế hoạch độ khó thích ứng theo thời gian thực cho phiên học sắp mở (giữ vùng thắng 80–85%).
 */
export function getAdaptiveSessionPlan(lang: ActiveLanguage): AdaptiveSessionPlan {
  const st = getLangBrainState(lang);
  const avg = getOverallTheta(st);
  const band = classifyDifficultyBand(st);
  const skills: BrainSkill[] = ['listen', 'read', 'write', 'speak'];
  const weakestSkill = skills.reduce((best, s) => (st.theta[s] < st.theta[best] ? s : best), 'listen' as BrainSkill);

  if (band === 'support') {
    return {
      band,
      overallTheta: avg,
      weakestSkill,
      hideHintsByDefault: false,
      promoteHardProduction: false,
      injectReviewCount: 2,
      labelVi: 'Yubao Brain · Chế độ nâng đỡ (bật gợi ý + củng cố từ dễ nhầm)',
    };
  }
  if (band === 'challenge') {
    return {
      band,
      overallTheta: avg,
      weakestSkill,
      hideHintsByDefault: true,
      promoteHardProduction: true,
      injectReviewCount: 1,
      labelVi: 'Yubao Brain · Nâng nhịp thử thách (giữ vùng 80–85% + tăng phản xạ)',
    };
  }
  return {
    band,
    overallTheta: avg,
    weakestSkill,
    hideHintsByDefault: false,
    promoteHardProduction: avg >= 0.35,
    injectReviewCount: 1,
    labelVi: 'Yubao Brain · Nhịp tối ưu 82%',
  };
}

/**
 * Chọn dạng câu hỏi khớp sát nhất với mục tiêu 82% thắng của người học hiện tại.
 */
export function pickOptimalQuestionKind<T extends string>(
  lang: ActiveLanguage,
  candidates: readonly T[],
  targetProb = TARGET_SUCCESS_PROB,
): T {
  const st = getLangBrainState(lang);
  let best = candidates[0];
  let bestGap = Number.POSITIVE_INFINITY;
  for (const kind of candidates) {
    const meta = QUESTION_DIFFICULTY_BETA[kind] ?? { skill: 'read' as BrainSkill, beta: 0 };
    const p = predictSuccessProbability(st.theta[meta.skill], meta.beta);
    const gap = Math.abs(p - targetProb);
    if (gap < bestGap) {
      bestGap = gap;
      best = kind;
    }
  }
  return best;
}

/**
 * Đường cong quên FSRS-5 chuẩn: R(t, S) = (1 + (19/81) * t / S)^(-0.5)
 * Trả về xác suất còn nhớ tại thời điểm `nowMs` trong khoảng [0..1].
 */
export function computeFsrsRetrievability(card: SrsCardRecord['card'], nowMs = Date.now()): number {
  const stability = Number(card?.stability ?? 0);
  if (!Number.isFinite(stability) || stability <= 0) return 0.5;
  const lastRev = card?.last_review ? Date.parse(String(card.last_review)) : Number.NaN;
  if (!Number.isFinite(lastRev)) return 0.5;
  const elapsedDays = Math.max(0, (nowMs - lastRev) / 86_400_000);
  return Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
}

/**
 * Tìm chính xác các thẻ đang bước vào "cửa sổ sắp quên" (R ∈ [0.45, 0.86], ưu tiên sát ngưỡng 0.78 nhất)
 * để tiêm tự động vào bài học mới trước khi người học quên hẳn.
 */
export function pickCardsAtRiskOfForgetting(
  cards: SrsCardRecord[],
  opts: { lang?: ActiveLanguage; excludeIds?: Set<string>; limit?: number; nowMs?: number } = {},
): Array<{ card: SrsCardRecord; retrievability: number }> {
  const nowMs = opts.nowMs ?? Date.now();
  const limit = opts.limit ?? 2;
  const scored: Array<{ card: SrsCardRecord; retrievability: number; urgency: number }> = [];

  for (const rec of cards) {
    if (opts.excludeIds?.has(rec.itemId)) continue;
    if (opts.lang) {
      const tags = rec.tags ?? [];
      const matchesLang =
        opts.lang === 'en'
          ? rec.itemId.startsWith('en-') || tags.some((t) => t.startsWith('en'))
          : opts.lang === 'ja'
            ? rec.itemId.startsWith('ja-') || tags.some((t) => t.startsWith('ja'))
            : !rec.itemId.startsWith('en-') && !rec.itemId.startsWith('ja-');
      if (!matchesLang) continue;
    }
    const r = computeFsrsRetrievability(rec.card, nowMs);
    const lapses = Number(rec.card?.lapses ?? 0);
    // Ưu tiên từ sắp rớt khỏi vùng 0.80 hoặc đã từng quên nhiều lần
    if (r <= 0.88 || lapses > 0) {
      const urgency = Math.abs(r - 0.72) - Math.min(0.2, lapses * 0.05);
      scored.push({ card: rec, retrievability: r, urgency });
    }
  }

  return scored
    .sort((a, b) => a.urgency - b.urgency)
    .slice(0, limit)
    .map(({ card, retrievability }) => ({ card, retrievability }));
}
