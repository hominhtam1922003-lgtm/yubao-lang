/**
 * Yubao Brain (`yubaoBrain.ts`) — Động Cơ Cá Nhân Hóa Độ Khó & Đường Cong Quên (Birdbrain Nâng Cấp):
 * - Chạy 100% cục bộ (< 1ms, $0 chi phí server/API) cho cả 3 trường Hoa · Anh · Nhật.
 * - Kết hợp 2 thuật toán chuẩn nghiên cứu:
 *   1) Item Response Theory (IRT / Elo 4 kỹ năng: Nghe · Đọc · Viết · Nói) giữ xác suất làm đúng
 *      trong vùng vàng 80%–85% (P = 1 / (1 + e^(-(θ - β)))).
 *   2) FSRS-5 Retrievability R(t, S) = (1 + (19/81) * t / S)^(-0.5) phát hiện chính xác từ "sắp quên"
 *      (R ∈ [0.50, 0.88]) để tự động tiêm 1–2 câu ôn tập đúng thời điểm vào ngay giữa bài học mới.
 *
 * Bảo đảm toàn vẹn & vòng đời (DT2-064, DT2-075, DT2-080):
 * - Tách riêng 3 khóa lưu trữ theo từng ngôn ngữ + khóa chặt theo tài khoản `uid` (`accountScopedKey`)
 *   để 1 ngôn ngữ hỏng JSON không kéo sập 2 ngôn ngữ còn lại và không rò theta giữa 2 tài khoản cùng máy.
 * - Kiểm tra bất biến liên trường nghiêm ngặt (`Number.isFinite`, `correct <= attempts`, `streakCorrect <= attempts`,
 *   `streakMiss <= attempts`) + mã kiểm tra toàn vẹn checksum.
 * - Vòng đời đầy đủ: khởi tạo từ Placement (`initBrainFromPlacement`), decay theo `updatedAt`, nút reset trong Profile,
 *   đồng bộ 2 chiều vào `LangCloudBackup`.
 * - Theta nói 2 chiều: lượt tự xác nhận (`selfConfirmed: true`) KHÔNG nuôi `theta.speak` (tách riêng `selfConfirmedSpeakCount`),
 *   lượt ASR trượt ghi `ok: false` để kéo `theta.speak` xuống đúng công thức IRT.
 */
import {
  getActiveAntiGuessingAgeBand,
  isAgeBandExemptFromAntiGuessing,
  isImplausiblyFastResponse,
} from './antiGuessingGuard';
import type { ActiveLanguage, AgeBand, SrsCardRecord } from './db';
import type { DistractorRelationTag } from './distractorDiagnostics';
import { unwrapSignedStore, wrapSignedStore } from './securityGuard';
import {
  getActiveAccountScope,
  onAccountScopeChange,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
  safeStorageGetItem,
  safeStorageRemoveItem,
} from './storageGuard';
import { getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export type BrainSkill = 'listen' | 'read' | 'write' | 'speak';
export type DifficultyBand = 'support' | 'optimal' | 'challenge';

export interface ItemBetaRecord {
  attempts: number;
  correct: number;
  beta: number;
  updatedAt: string;
}

export type BrainExclusionReason =
  | 'untaught'
  | 'system-error'
  | 'seen-answer-retry'
  | 'ungraded-speaking'
  | 'suspicious-guess'
  | 'placement'
  | 'match-pairs-no-fail';

export interface LangBrainState {
  theta: Record<BrainSkill, number>; // Năng lực IRT [-2.5 .. +2.5]
  attempts: number;
  correct: number;
  streakCorrect: number;
  streakMiss: number;
  /** Số lượt luyện nói tự xác nhận / chưa chấm được (không có ASR — tách riêng, không nuôi theta.speak — DT2-080, YL-008). */
  selfConfirmedSpeakCount?: number;
  /** Số lượt luyện nói ghi trạng thái "chưa chấm được" (không có ASR — YL-008). */
  ungradedSpeakCount?: number;
  /** Số lượt làm lại sau khi đã xem đáp án ("đã xem đáp án" — tách riêng, không nuôi IRT — YL-005, YL-006). */
  seenAnswerRetryCount?: number;
  /** Số lượt trả lời ngẫu nhiên / quá nhanh bị chặn khỏi IRT (YL-125). */
  suspiciousGuessCount?: number;
  /** Số lượt nói có ASR chấm thật (dùng để kiểm soát kênh speak_shadow trong adaptiveLessonGenerator — DT2-080). */
  verifiedSpeakAttempts?: number;
  /** Bảng hiệu chuẩn độ khó β theo từng `itemId` chỉ từ dữ liệu sạch (YL-006). */
  itemBetaMap?: Record<string, ItemBetaRecord>;
  updatedAt: string;
}

export type YubaoBrainStore = Record<ActiveLanguage, LangBrainState>;

const LEGACY_BRAIN_STORAGE_KEY = 'yubao-brain-irt-v1';
const BRAIN_LANG_KEY_PREFIX = 'yubao-brain-irt-v2:';
const TARGET_SUCCESS_PROB = 0.82; // Vùng vàng 80–85% chuẩn Birdbrain
const THETA_MIN = -2.5;
const THETA_MAX = 2.5;
const MAX_BRAIN_ATTEMPTS = 1_000_000;
const MAX_STREAK_CORRECT = 200;
const MAX_STREAK_MISS = 100;
const MAX_ITEM_BETA_ENTRIES = 300;
const STREAK_DECAY_MS = 3 * 86_400_000; // 3 ngày không học -> xả chuỗi streak cũ (H120)
const THETA_DECAY_GRACE_MS = 14 * 86_400_000; // >14 ngày không học -> bắt đầu decay nhẹ về 0 (DT2-064)

/** Độ khó chuẩn hóa β cho từng dạng câu hỏi (âm = dễ nhận diện, dương = sản xuất/khó). */
export const QUESTION_DIFFICULTY_BETA: Record<string, { skill: BrainSkill; beta: number }> = {
  'listen-meaning': { skill: 'listen', beta: -1.1 },
  'match-pairs': { skill: 'read', beta: -0.65 },
  'tone-identify': { skill: 'listen', beta: -0.35 },
  'listen-target': { skill: 'listen', beta: -0.25 },
  'listen-hanzi': { skill: 'listen', beta: -0.2 },
  'meaning-to-hanzi': { skill: 'read', beta: -0.1 },
  'meaning-to-target': { skill: 'read', beta: -0.1 },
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
let memoryBrainScope: string | null = null;

// Tự động xóa cache RAM mỗi khi đổi tài khoản / đăng xuất (DT2-064, DT2-075)
onAccountScopeChange(() => {
  memoryBrainStore = null;
  memoryBrainScope = null;
});

export function invalidateBrainCache(): void {
  memoryBrainStore = null;
  memoryBrainScope = null;
}

function brainLangBaseKey(lang: ActiveLanguage): string {
  return `${BRAIN_LANG_KEY_PREFIX}${lang}`;
}

function defaultLangBrain(): LangBrainState {
  return {
    theta: { listen: 0, read: 0, write: 0, speak: 0 },
    attempts: 0,
    correct: 0,
    streakCorrect: 0,
    streakMiss: 0,
    selfConfirmedSpeakCount: 0,
    ungradedSpeakCount: 0,
    seenAnswerRetryCount: 0,
    suspiciousGuessCount: 0,
    verifiedSpeakAttempts: 0,
    itemBetaMap: {},
    updatedAt: getTrustedNowIso(),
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
  if (!Number.isFinite(v)) return lo <= 0 && hi >= 0 ? 0 : lo;
  return Math.max(lo, Math.min(hi, v));
}

function finiteNonNegInt(v: unknown, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.round(n));
}

/**
 * Chuẩn hóa & cưỡng chế bất biến liên trường cho 1 trạng thái não ngôn ngữ (DT2-064 H129/H132/H134):
 * - Mọi trường đều hữu hạn (`Number.isFinite`), không lọt Infinity/NaN.
 * - `theta` kẹp trong `[-2.5, +2.5]`.
 * - `correct <= attempts`, `streakCorrect <= min(attempts, 200)`, `streakMiss <= min(attempts, 100)`.
 * - Áp decay tự nhiên nếu lâu ngày không học (xả streak sau >3 ngày, kéo nhẹ theta về 0 sau >14 ngày).
 */
export function sanitizeLangBrainState(
  src: Partial<LangBrainState> | null | undefined,
  opts?: { applyDecay?: boolean },
): LangBrainState {
  const fallback = defaultLangBrain();
  if (!src || typeof src !== 'object') return fallback;

  const attempts = finiteNonNegInt(src.attempts, MAX_BRAIN_ATTEMPTS);
  const correct = Math.min(attempts, finiteNonNegInt(src.correct, MAX_BRAIN_ATTEMPTS));
  let streakCorrect = Math.min(attempts, finiteNonNegInt(src.streakCorrect, MAX_STREAK_CORRECT));
  let streakMiss = Math.min(attempts, finiteNonNegInt(src.streakMiss, MAX_STREAK_MISS));
  // Không thể đồng thời có cả chuỗi đúng và chuỗi sai > 0
  if (streakCorrect > 0 && streakMiss > 0) {
    streakMiss = 0;
  }

  let listen = Number(clamp(Number(src.theta?.listen ?? 0), THETA_MIN, THETA_MAX).toFixed(4));
  let read = Number(clamp(Number(src.theta?.read ?? 0), THETA_MIN, THETA_MAX).toFixed(4));
  let write = Number(clamp(Number(src.theta?.write ?? 0), THETA_MIN, THETA_MAX).toFixed(4));
  let speak = Number(clamp(Number(src.theta?.speak ?? 0), THETA_MIN, THETA_MAX).toFixed(4));

  const updatedAt =
    typeof src.updatedAt === 'string' && Number.isFinite(Date.parse(src.updatedAt))
      ? src.updatedAt
      : fallback.updatedAt;

  if (opts?.applyDecay !== false) {
    const elapsedMs = Math.max(0, getTrustedNowMs() - Date.parse(updatedAt));
    if (elapsedMs > STREAK_DECAY_MS) {
      streakCorrect = 0;
      streakMiss = 0;
    }
    if (elapsedMs > THETA_DECAY_GRACE_MS) {
      const weeksInactive = Math.min(52, (elapsedMs - THETA_DECAY_GRACE_MS) / (7 * 86_400_000));
      const factor = Math.pow(0.95, weeksInactive);
      listen = Number((listen * factor).toFixed(4));
      read = Number((read * factor).toFixed(4));
      write = Number((write * factor).toFixed(4));
      speak = Number((speak * factor).toFixed(4));
    }
  }

  const rawItemBeta = src.itemBetaMap && typeof src.itemBetaMap === 'object' ? src.itemBetaMap : {};
  const itemBetaEntries: Array<[string, ItemBetaRecord]> = [];
  for (const [k, v] of Object.entries(rawItemBeta)) {
    if (!k || !v || typeof v !== 'object') continue;
    const itemAttempts = finiteNonNegInt(v.attempts, MAX_BRAIN_ATTEMPTS);
    if (itemAttempts <= 0) continue;
    const itemCorrect = Math.min(itemAttempts, finiteNonNegInt(v.correct, MAX_BRAIN_ATTEMPTS));
    const itemBeta = Number(clamp(Number(v.beta ?? 0), THETA_MIN, THETA_MAX).toFixed(4));
    const itemUpdated =
      typeof v.updatedAt === 'string' && Number.isFinite(Date.parse(v.updatedAt))
        ? v.updatedAt
        : updatedAt;
    itemBetaEntries.push([k.slice(0, 80), { attempts: itemAttempts, correct: itemCorrect, beta: itemBeta, updatedAt: itemUpdated }]);
  }
  itemBetaEntries.sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt));
  const itemBetaMap: Record<string, ItemBetaRecord> = {};
  for (const [k, v] of itemBetaEntries.slice(0, MAX_ITEM_BETA_ENTRIES)) {
    itemBetaMap[k] = v;
  }

  return {
    theta: { listen, read, write, speak },
    attempts,
    correct,
    streakCorrect,
    streakMiss,
    selfConfirmedSpeakCount: finiteNonNegInt(src.selfConfirmedSpeakCount, MAX_BRAIN_ATTEMPTS),
    ungradedSpeakCount: finiteNonNegInt(src.ungradedSpeakCount ?? src.selfConfirmedSpeakCount, MAX_BRAIN_ATTEMPTS),
    seenAnswerRetryCount: finiteNonNegInt(src.seenAnswerRetryCount, MAX_BRAIN_ATTEMPTS),
    suspiciousGuessCount: finiteNonNegInt(src.suspiciousGuessCount, MAX_BRAIN_ATTEMPTS),
    verifiedSpeakAttempts: Math.min(attempts, finiteNonNegInt(src.verifiedSpeakAttempts, MAX_BRAIN_ATTEMPTS)),
    itemBetaMap,
    updatedAt,
  };
}

function loadOneLangBrainFromStorage(lang: ActiveLanguage): LangBrainState {
  const baseKey = brainLangBaseKey(lang);
  const raw = safeScopedGetItem(baseKey);
  if (raw) {
    const unwrapped = unwrapSignedStore<Partial<LangBrainState>>(baseKey, raw);
    if (unwrapped.ok && unwrapped.data) {
      return sanitizeLangBrainState(unwrapped.data);
    }
    // Cho phép đọc bản JSON chưa ký nếu có trong quá trình chuyển đổi (vẫn qua sanitize liên trường chặt)
    try {
      const parsed = JSON.parse(raw) as Partial<LangBrainState> & { d?: Partial<LangBrainState> };
      if (parsed && !('s' in parsed) && typeof parsed === 'object') {
        return sanitizeLangBrainState(parsed);
      }
    } catch {
      // Hỏng cú pháp JSON của ngôn ngữ này -> chỉ reset đúng ngôn ngữ này, 2 ngôn ngữ kia an toàn tuyệt đối (DT2-064 H126)!
    }
    return defaultLangBrain();
  }

  // Fallback migrate một lần từ khóa v1 cũ CHỈ khi đang ở chế độ Guest (tài khoản đăng nhập không đọc kho chung)
  if (getActiveAccountScope() === 'guest') {
    try {
      const legacyRaw = safeStorageGetItem(LEGACY_BRAIN_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<YubaoBrainStore>;
        if (parsed?.[lang]) {
          return sanitizeLangBrainState(parsed[lang]);
        }
      }
    } catch {
      // ignore corrupted legacy JSON
    }
  }

  return defaultLangBrain();
}

function saveOneLangBrain(lang: ActiveLanguage, state: LangBrainState): boolean {
  const clean = sanitizeLangBrainState(state, { applyDecay: false });
  const baseKey = brainLangBaseKey(lang);
  return safeScopedSetItem(baseKey, wrapSignedStore(baseKey, clean), `yubaoBrain:save(${lang})`);
}

export function loadBrainStore(): YubaoBrainStore {
  const scope = getActiveAccountScope();
  if (memoryBrainStore && memoryBrainScope === scope) {
    return memoryBrainStore;
  }
  const store: YubaoBrainStore = {
    zh: loadOneLangBrainFromStorage('zh'),
    en: loadOneLangBrainFromStorage('en'),
    ja: loadOneLangBrainFromStorage('ja'),
  };
  memoryBrainStore = store;
  memoryBrainScope = scope;
  return store;
}

function saveBrainStore(store: YubaoBrainStore): boolean {
  const scope = getActiveAccountScope();
  memoryBrainStore = store;
  memoryBrainScope = scope;
  let allOk = true;
  for (const lang of ['zh', 'en', 'ja'] as const) {
    if (!saveOneLangBrain(lang, store[lang])) allOk = false;
  }
  return allOk;
}

/** Đặt lại mức độ thích ứng IRT của 1 ngôn ngữ về mặc định (dùng được trong Profile production — DT2-064). */
export function resetLangBrain(lang: ActiveLanguage): LangBrainState {
  const store = loadBrainStore();
  const fresh = defaultLangBrain();
  store[lang] = fresh;
  saveOneLangBrain(lang, fresh);
  return fresh;
}

/** Đặt lại toàn bộ 3 ngôn ngữ của tài khoản hiện tại về mặc định (Profile / Reset tiến độ — DT2-064, DT2-076). */
export function resetAllBrainStates(): void {
  const fresh = defaultBrainStore();
  memoryBrainStore = fresh;
  memoryBrainScope = getActiveAccountScope();
  for (const lang of ['zh', 'en', 'ja'] as const) {
    safeScopedRemoveItem(brainLangBaseKey(lang), `yubaoBrain:reset(${lang})`);
  }
  if (getActiveAccountScope() === 'guest') {
    safeStorageRemoveItem(LEGACY_BRAIN_STORAGE_KEY, 'yubaoBrain:resetLegacy');
  }
}

export function resetBrainStoreForTests(): void {
  memoryBrainStore = null;
  memoryBrainScope = null;
  for (const lang of ['zh', 'en', 'ja'] as const) {
    safeScopedRemoveItem(brainLangBaseKey(lang), `yubaoBrain:resetTest(${lang})`);
  }
  safeStorageRemoveItem(LEGACY_BRAIN_STORAGE_KEY, 'yubaoBrain:resetTestLegacy');
}

/**
 * Khởi tạo/hiệu chuẩn sạch theta IRT từ kết quả thi xếp cấp (`placement`) — DT2-064:
 * - Stage 1 -> 0.00 (optimal mới bắt đầu)
 * - Stage 2 -> 0.45 (sơ trung)
 * - Stage 3 -> 0.90 (trung cấp)
 * - Stage 4 -> 1.35 (nâng cao)
 * Reset `attempts = 0` và `streakCorrect/streakMiss = 0` để người học vẫn giữ pha hội tụ nhanh K=0.28!
 */
export function initBrainFromPlacement(lang: ActiveLanguage, placedStage: 1 | 2 | 3 | 4): LangBrainState {
  const baseByStage: Record<1 | 2 | 3 | 4, number> = {
    1: 0,
    2: 0.45,
    3: 0.9,
    4: 1.35,
  };
  const thetaVal = baseByStage[placedStage] ?? 0;
  const store = loadBrainStore();
  const next: LangBrainState = {
    theta: { listen: thetaVal, read: thetaVal, write: thetaVal, speak: Number((thetaVal * 0.7).toFixed(4)) },
    attempts: 0,
    correct: 0,
    streakCorrect: 0,
    streakMiss: 0,
    selfConfirmedSpeakCount: 0,
    ungradedSpeakCount: 0,
    seenAnswerRetryCount: 0,
    suspiciousGuessCount: 0,
    verifiedSpeakAttempts: 0,
    itemBetaMap: store[lang]?.itemBetaMap ?? {},
    updatedAt: getTrustedNowIso(),
  };
  store[lang] = next;
  saveOneLangBrain(lang, next);
  return next;
}

export function exportBrainCloudSnapshot(): YubaoBrainStore {
  const st = loadBrainStore();
  return {
    zh: sanitizeLangBrainState(st.zh, { applyDecay: false }),
    en: sanitizeLangBrainState(st.en, { applyDecay: false }),
    ja: sanitizeLangBrainState(st.ja, { applyDecay: false }),
  };
}

export function mergeBrainCloudSnapshots(
  a?: Partial<YubaoBrainStore> | null,
  b?: Partial<YubaoBrainStore> | null,
): YubaoBrainStore {
  const out = defaultBrainStore();
  for (const lang of ['zh', 'en', 'ja'] as const) {
    const sa = a?.[lang] ? sanitizeLangBrainState(a[lang], { applyDecay: false }) : null;
    const sb = b?.[lang] ? sanitizeLangBrainState(b[lang], { applyDecay: false }) : null;
    if (!sa && !sb) {
      out[lang] = defaultLangBrain();
      continue;
    }
    if (sa && !sb) {
      out[lang] = sa;
      continue;
    }
    if (!sa && sb) {
      out[lang] = sb;
      continue;
    }
    // Ưu tiên nhánh có hoạt động nhiều hơn hoặc mốc `updatedAt` mới hơn; giữ bất biến liên trường
    const pickA =
      sa!.attempts === 0 && sb!.attempts > 0
        ? false
        : sb!.attempts === 0 && sa!.attempts > 0
          ? true
          : sa!.updatedAt >= sb!.updatedAt;
    out[lang] = pickA ? sa! : sb!;
  }
  return out;
}

export function importBrainCloudSnapshot(
  snap?: Partial<YubaoBrainStore> | null,
  opts?: { replace?: boolean },
): void {
  if (!snap || typeof snap !== 'object') return;
  const effective = opts?.replace
    ? {
        zh: sanitizeLangBrainState(snap.zh, { applyDecay: false }),
        en: sanitizeLangBrainState(snap.en, { applyDecay: false }),
        ja: sanitizeLangBrainState(snap.ja, { applyDecay: false }),
      }
    : mergeBrainCloudSnapshots(exportBrainCloudSnapshot(), snap);
  saveBrainStore(effective);
}

/** Xác suất trả lời đúng theo mô hình logistic Rasch / IRT: P = 1 / (1 + e^(-(θ - β))). */
export function predictSuccessProbability(theta: number, beta: number): number {
  return 1 / (1 + Math.exp(-(theta - beta)));
}

/**
 * Hiệu chuẩn độ khó β của từng item từ tập lượt làm SẠCH bằng Bayesian shrinkage về prior theo loại câu hỏi (YL-006):
 * - Khi chưa có lượt sạch: β = `priorBeta`.
 * - Khi có nhiều lượt sạch: β dịch dần về log-odds sai thực tế (`-ln(p / (1 - p))`), kẹp trong `[-2.5, +2.5]`.
 */
export function computeBayesianItemBeta(
  priorBeta: number,
  cleanAttempts: number,
  cleanCorrect: number,
  priorStrength = 4,
): number {
  const safePrior = clamp(priorBeta, THETA_MIN, THETA_MAX);
  const n = Math.max(0, cleanAttempts);
  if (n <= 0) return Number(safePrior.toFixed(4));
  const c = Math.max(0, Math.min(n, cleanCorrect));
  const priorP = predictSuccessProbability(0, safePrior);
  const smoothedP = clamp((c + priorStrength * priorP) / (n + priorStrength), 0.05, 0.95);
  const empiricalBeta = -Math.log(smoothedP / (1 - smoothedP));
  return Number(clamp(empiricalBeta, THETA_MIN, THETA_MAX).toFixed(4));
}

/** Lấy độ khó β hiệu dụng cho 1 `itemId` (ưu tiên β đã hiệu chuẩn theo item từ dữ liệu sạch, fallback theo `questionKind` — YL-006). */
export function getEffectiveItemBeta(
  lang: ActiveLanguage,
  itemId: string | undefined,
  questionKind: string,
  isHardVariant = false,
): number {
  const meta = QUESTION_DIFFICULTY_BETA[questionKind] ?? { skill: 'read' as BrainSkill, beta: 0 };
  const st = getLangBrainState(lang);
  const itemRec = itemId ? st.itemBetaMap?.[itemId] : undefined;
  const baseBeta = itemRec && itemRec.attempts > 0 ? itemRec.beta : meta.beta;
  return Number(clamp(baseBeta + (isHardVariant ? 0.35 : 0), THETA_MIN, THETA_MAX).toFixed(4));
}

export interface AttemptCalibrationEvent {
  itemId: string;
  questionKind: string;
  ok: boolean;
  untaught?: boolean;
  systemError?: boolean;
  seenAnswerRetry?: boolean;
  ungraded?: boolean;
  selfConfirmed?: boolean;
  diagTag?: DistractorRelationTag;
  /** Cờ dữ liệu lịch sử trước khi vá YL-001/005/008 — được hạ trọng số khi hiệu chuẩn chuyển tiếp (YL-006). */
  isLegacyNoisy?: boolean;
}

/**
 * Hiệu chuẩn lại bảng β theo item từ nhật ký làm bài hỗn hợp (YL-006):
 * - Loại bỏ tuyệt đối mọi sự kiện nhiễu: `untaught`, `systemError`, `untaught-distractor`, `seenAnswerRetry`, `ungraded`, `selfConfirmed`.
 * - Hạ trọng số sự kiện lịch sử bị nhiễm (`isLegacyNoisy`) xuống `legacyWeight` (mặc định 0.2).
 */
export function recalibrateItemBetasFromCleanLog(
  events: readonly AttemptCalibrationEvent[],
  opts?: { legacyWeight?: number; priorStrength?: number },
): {
  itemBetas: Record<string, { cleanAttempts: number; cleanCorrect: number; beta: number }>;
  cleanCount: number;
  excludedCount: number;
  excludedByReason: Record<string, number>;
} {
  const legacyWeight = clamp(opts?.legacyWeight ?? 0.2, 0, 1);
  const priorStrength = Math.max(1, opts?.priorStrength ?? 4);
  const buckets = new Map<string, { weightedN: number; weightedOk: number; priorBeta: number }>();
  let cleanCount = 0;
  let excludedCount = 0;
  const excludedByReason: Record<string, number> = {};

  for (const ev of events) {
    let reason: BrainExclusionReason | null = null;
    if (ev.untaught || ev.diagTag === 'untaught-distractor') reason = 'untaught';
    else if (ev.systemError) reason = 'system-error';
    else if (ev.seenAnswerRetry) reason = 'seen-answer-retry';
    else if (ev.ungraded || ev.selfConfirmed) reason = 'ungraded-speaking';

    if (reason) {
      excludedCount += 1;
      excludedByReason[reason] = (excludedByReason[reason] ?? 0) + 1;
      continue;
    }

    cleanCount += 1;
    const w = ev.isLegacyNoisy ? legacyWeight : 1;
    const priorBeta = (QUESTION_DIFFICULTY_BETA[ev.questionKind] ?? { beta: 0 }).beta;
    const cur = buckets.get(ev.itemId) ?? { weightedN: 0, weightedOk: 0, priorBeta };
    cur.weightedN += w;
    cur.weightedOk += ev.ok ? w : 0;
    buckets.set(ev.itemId, cur);
  }

  const itemBetas: Record<string, { cleanAttempts: number; cleanCorrect: number; beta: number }> = {};
  for (const [itemId, b] of buckets.entries()) {
    itemBetas[itemId] = {
      cleanAttempts: Number(b.weightedN.toFixed(2)),
      cleanCorrect: Number(b.weightedOk.toFixed(2)),
      beta: computeBayesianItemBeta(b.priorBeta, b.weightedN, b.weightedOk, priorStrength),
    };
  }
  return { itemBetas, cleanCount, excludedCount, excludedByReason };
}

export function getLangBrainState(lang: ActiveLanguage): LangBrainState {
  const st = loadBrainStore()[lang];
  return sanitizeLangBrainState(st, { applyDecay: true });
}

export function getOverallTheta(state: LangBrainState): number {
  const { listen, read, write, speak } = state.theta;
  return (listen + read + write + speak) / 4;
}

/**
 * Cập nhật năng lực IRT 4 kỹ năng tức thì sau mỗi câu trả lời (< 0.2ms).
 * Bộ lọc sạch dữ liệu đầu vào (YL-006, YL-005, YL-008, DT2-064, DT2-080):
 * - `untaught: true` / `diagTag === 'untaught-distractor'`: bỏ qua hoàn toàn (KHÔNG phạt theta/streak/β-item).
 * - `systemError: true`: lỗi hệ thống (mất mạng, hỏng audio/nội dung, lỗi chấm) -> bỏ qua hoàn toàn.
 * - `seenAnswerRetry: true`: lượt retry sau khi đã lộ đáp án -> KHÔNG nuôi theta/streak/β-item (tăng `seenAnswerRetryCount`).
 * - `ungraded: true` / `selfConfirmed: true`: lượt nói chưa chấm được (thiếu ASR) -> KHÔNG nuôi `theta.speak` (tăng `ungradedSpeakCount`).
 * - `isPlacement: true`: không đốt attempts K=0.28 giữa chừng bài placement (placement khởi tạo theta sạch lúc kết thúc — DT2-064 H76).
 * - `questionKind === 'match-pairs'` (miễn trượt, chỉ có ok=true): không thổi `theta.read` vô hạn (DT2-080 H171).
 */
export function recordBrainAttempt(opts: {
  lang: ActiveLanguage;
  questionKind: string;
  ok: boolean;
  responseMs?: number;
  isHardVariant?: boolean;
  itemId?: string;
  /** Độ khó β truyền tường minh cho item (nếu bỏ trống sẽ dùng β đã hiệu chuẩn theo `itemId` rồi mới fallback loại câu hỏi — YL-006). */
  itemBeta?: number;
  diagTag?: DistractorRelationTag;
  diagCode?: string;
  /** Sai vì mục/nhiễu chưa dạy -> KHÔNG phạt theta/IRT và KHÔNG tính là lỗi người học (YL-001 / YL-004 / YL-006). */
  untaught?: boolean;
  /** Lỗi hệ thống (lỗi đề/âm thanh/bộ chấm) -> KHÔNG tính là lỗi người học (YL-006). */
  systemError?: boolean;
  /** Lượt làm lại sau khi đã thấy đáp án ("đã xem đáp án") -> KHÔNG tính đạt cho IRT (YL-005 / YL-006). */
  seenAnswerRetry?: boolean;
  /** Bài thi xếp cấp -> không cập nhật Elo từng câu, chờ initBrainFromPlacement ở cuối bài (DT2-064 H76). */
  isPlacement?: boolean;
  /** Câu nói chưa chấm được (không có ASR) -> tách riêng, trọng số 0 với theta.speak (YL-008). */
  ungraded?: boolean;
  /** Câu nói tự xác nhận (không qua ASR chấm thật) -> tách riêng, trọng số 0 với theta.speak (DT2-080 / YL-008). */
  selfConfirmed?: boolean;
  /** Lượt bấm ngẫu nhiên / quá nhanh bị bộ chống gaming gắn cờ -> KHÔNG cập nhật theta và KHÔNG tính đạt (YL-125). */
  suspiciousGuess?: boolean;
  /** Band tuổi tường minh (band 4–6 được miễn anti-guessing theo DT2-002). */
  ageBand?: AgeBand;
}): {
  state: LangBrainState;
  predictedBefore: number;
  band: DifficultyBand;
  effectiveBetaUsed: number;
  excludedReason?: BrainExclusionReason;
  skippedUntaught?: boolean;
  skippedSystemError?: boolean;
  skippedSeenAnswerRetry?: boolean;
  skippedSelfConfirmed?: boolean;
  skippedUngraded?: boolean;
  skippedSuspiciousGuess?: boolean;
} {
  const store = loadBrainStore();
  const cur = sanitizeLangBrainState(store[opts.lang], { applyDecay: true });
  const meta = QUESTION_DIFFICULTY_BETA[opts.questionKind] ?? { skill: 'read' as BrainSkill, beta: 0 };
  const calibratedBase =
    typeof opts.itemBeta === 'number' && Number.isFinite(opts.itemBeta)
      ? opts.itemBeta
      : opts.itemId && cur.itemBetaMap?.[opts.itemId] && cur.itemBetaMap[opts.itemId].attempts > 0
        ? cur.itemBetaMap[opts.itemId].beta
        : meta.beta;
  const effectiveBeta = Number(clamp(calibratedBase + (opts.isHardVariant ? 0.35 : 0), THETA_MIN, THETA_MAX).toFixed(4));
  const predicted = predictSuccessProbability(cur.theta[meta.skill], effectiveBeta);

  // YL-006: Chặn sự kiện nhiễu "chưa dạy" (untaught / untaught-distractor) trước khi chạm vào theta/FSRS
  if (opts.untaught || opts.diagTag === 'untaught-distractor') {
    return {
      state: cur,
      predictedBefore: predicted,
      band: classifyDifficultyBand(cur),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'untaught',
      skippedUntaught: true,
    };
  }

  // YL-006: Chặn lỗi hệ thống (audio/network/content/grader) khỏi năng lực người học
  if (opts.systemError) {
    return {
      state: cur,
      predictedBefore: predicted,
      band: classifyDifficultyBand(cur),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'system-error',
      skippedSystemError: true,
    };
  }

  // YL-125: Chặn lượt bấm quá nhanh / đoán mò ngẫu nhiên — KHÔNG cập nhật theta/attempts/correct/itemBetaMap
  // DT2-002: Miễn trừ band 4–6 (nghe + chạm hình, không phạt tốc độ bấm hay đẩy câu làm lại)
  const effectiveBand = opts.ageBand ?? getActiveAntiGuessingAgeBand();
  const exemptAntiGuess = isAgeBandExemptFromAntiGuessing(effectiveBand);
  if (!exemptAntiGuess && (opts.suspiciousGuess || isImplausiblyFastResponse(opts.questionKind, opts.responseMs, effectiveBand))) {
    const nextState: LangBrainState = {
      ...cur,
      suspiciousGuessCount: Math.min(MAX_BRAIN_ATTEMPTS, (cur.suspiciousGuessCount ?? 0) + 1),
      updatedAt: getTrustedNowIso(),
    };
    store[opts.lang] = nextState;
    saveOneLangBrain(opts.lang, nextState);
    return {
      state: nextState,
      predictedBefore: predicted,
      band: classifyDifficultyBand(nextState),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'suspicious-guess',
      skippedSuspiciousGuess: true,
    };
  }

  // YL-005 & YL-006: Lượt retry sau khi đã xem đáp án KHÔNG nuôi theta/attempts/streak/itemBeta
  if (opts.seenAnswerRetry) {
    const nextState: LangBrainState = {
      ...cur,
      seenAnswerRetryCount: Math.min(MAX_BRAIN_ATTEMPTS, (cur.seenAnswerRetryCount ?? 0) + 1),
      updatedAt: getTrustedNowIso(),
    };
    store[opts.lang] = nextState;
    saveOneLangBrain(opts.lang, nextState);
    return {
      state: nextState,
      predictedBefore: predicted,
      band: classifyDifficultyBand(nextState),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'seen-answer-retry',
      skippedSeenAnswerRetry: true,
    };
  }

  if (opts.isPlacement) {
    return {
      state: cur,
      predictedBefore: predicted,
      band: classifyDifficultyBand(cur),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'placement',
    };
  }

  // YL-008 & DT2-080: Lượt nói chưa chấm được / tự xác nhận KHÔNG nuôi theta.speak, chỉ ghi bộ đếm tách riêng
  if (opts.ungraded || opts.selfConfirmed) {
    const nextState: LangBrainState = {
      ...cur,
      selfConfirmedSpeakCount: Math.min(MAX_BRAIN_ATTEMPTS, (cur.selfConfirmedSpeakCount ?? 0) + 1),
      ungradedSpeakCount: Math.min(MAX_BRAIN_ATTEMPTS, (cur.ungradedSpeakCount ?? 0) + 1),
      updatedAt: getTrustedNowIso(),
    };
    store[opts.lang] = nextState;
    saveOneLangBrain(opts.lang, nextState);
    return {
      state: nextState,
      predictedBefore: predicted,
      band: classifyDifficultyBand(nextState),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'ungraded-speaking',
      skippedSelfConfirmed: true,
      skippedUngraded: true,
    };
  }

  // DT2-080 H171: match-pairs là dạng miễn-trượt (luôn gọi ok=true khi ghép xong) -> không thổi đơn điệu theta.read
  if (opts.questionKind === 'match-pairs' && opts.ok) {
    return {
      state: cur,
      predictedBefore: predicted,
      band: classifyDifficultyBand(cur),
      effectiveBetaUsed: effectiveBeta,
      excludedReason: 'match-pairs-no-fail',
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

  // YL-006: Hiệu chuẩn độ khó β theo từng `itemId` từ chính dữ liệu sạch này
  const nowIso = getTrustedNowIso();
  const nextItemBetaMap: Record<string, ItemBetaRecord> = { ...(cur.itemBetaMap ?? {}) };
  if (opts.itemId) {
    const prevItem = nextItemBetaMap[opts.itemId];
    const nextItemAttempts = Math.min(MAX_BRAIN_ATTEMPTS, (prevItem?.attempts ?? 0) + 1);
    const nextItemCorrect = Math.min(nextItemAttempts, (prevItem?.correct ?? 0) + (opts.ok ? 1 : 0));
    nextItemBetaMap[opts.itemId] = {
      attempts: nextItemAttempts,
      correct: nextItemCorrect,
      beta: computeBayesianItemBeta(meta.beta, nextItemAttempts, nextItemCorrect),
      updatedAt: nowIso,
    };
  }

  const nextAttempts = Math.min(MAX_BRAIN_ATTEMPTS, cur.attempts + 1);
  const nextState: LangBrainState = {
    theta: nextTheta,
    attempts: nextAttempts,
    correct: Math.min(nextAttempts, cur.correct + (opts.ok ? 1 : 0)),
    streakCorrect: opts.ok ? Math.min(nextAttempts, Math.min(MAX_STREAK_CORRECT, cur.streakCorrect + 1)) : 0,
    streakMiss: opts.ok ? 0 : Math.min(nextAttempts, Math.min(MAX_STREAK_MISS, cur.streakMiss + 1)),
    selfConfirmedSpeakCount: cur.selfConfirmedSpeakCount ?? 0,
    ungradedSpeakCount: cur.ungradedSpeakCount ?? 0,
    seenAnswerRetryCount: cur.seenAnswerRetryCount ?? 0,
    suspiciousGuessCount: cur.suspiciousGuessCount ?? 0,
    verifiedSpeakAttempts:
      meta.skill === 'speak'
        ? Math.min(nextAttempts, (cur.verifiedSpeakAttempts ?? 0) + 1)
        : (cur.verifiedSpeakAttempts ?? 0),
    itemBetaMap: nextItemBetaMap,
    updatedAt: nowIso,
  };

  store[opts.lang] = nextState;
  saveOneLangBrain(opts.lang, nextState);

  return {
    state: nextState,
    predictedBefore: predicted,
    band: classifyDifficultyBand(nextState),
    effectiveBetaUsed: effectiveBeta,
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
export function computeFsrsRetrievability(card: SrsCardRecord['card'], nowMs = getTrustedNowMs()): number {
  const stability = Number(card?.stability ?? 0);
  if (!Number.isFinite(stability) || stability <= 0) return 0.5;
  const lastRev = card?.last_review ? Date.parse(String(card.last_review)) : Number.NaN;
  if (!Number.isFinite(lastRev)) return 0.5;
  const elapsedDays = Math.max(0, (nowMs - lastRev) / 86_400_000);
  return Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
}

/**
 * Tìm chính xác các thẻ đang bước vào "cửa sổ sắp quên" (R <= 0.88 hoặc lapses > 0, ưu tiên sát ngưỡng 0.78 nhất)
 * để tiêm tự động vào bài học mới trước khi người học quên hẳn.
 */
export function pickCardsAtRiskOfForgetting(
  cards: SrsCardRecord[],
  opts: { lang?: ActiveLanguage; excludeIds?: Set<string>; limit?: number; nowMs?: number } = {},
): Array<{ card: SrsCardRecord; retrievability: number }> {
  const nowMs = opts.nowMs ?? getTrustedNowMs();
  const limit = opts.limit ?? 2;
  const scored: Array<{ card: SrsCardRecord; retrievability: number; urgency: number }> = [];

  for (const rec of cards) {
    if (opts.excludeIds?.has(rec.itemId)) continue;
    if (opts.lang) {
      const tags = rec.tags ?? [];
      const isEnCard = rec.itemId.startsWith('en-') || tags.some((t) => t === 'lang:en' || t.startsWith('en-'));
      const isJaCard = rec.itemId.startsWith('ja-') || tags.some((t) => t === 'lang:ja' || t.startsWith('ja-'));
      const matchesLang =
        opts.lang === 'en' ? isEnCard : opts.lang === 'ja' ? isJaCard : !isEnCard && !isJaCard;
      if (!matchesLang) continue;
    }
    const r = computeFsrsRetrievability(rec.card, nowMs);
    const lapses = Number(rec.card?.lapses ?? 0);
    if (r <= 0.88 || lapses > 0) {
      const urgency = Math.abs(r - 0.78) - Math.min(0.25, lapses * 0.05);
      scored.push({ card: rec, retrievability: r, urgency });
    }
  }

  scored.sort((a, b) => a.urgency - b.urgency);
  return scored.slice(0, limit).map(({ card, retrievability }) => ({ card, retrievability }));
}
