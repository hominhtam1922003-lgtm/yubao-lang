/**
 * Nhật ký sự kiện làm bài, bảng chẩn đoán sau buổi học & Drill đích danh (`attemptLogService.ts`) — YL-145.
 *
 * Bảo đảm mọi luật bất biến từ `SPEC-BOT-LOI.md`:
 * - Mọi thao tác ghi `attemptLog` đi qua cơ chế cứu hộ `QuotaExceededError` (`YL-084`) và cô lập theo `scope` (`DT2-075`).
 * - Trần cứng sau buổi học: tối đa 3 điểm yếu (`D-03`), mỗi điểm có ví dụ thật của người học + mẫu câu cố định <= 25 từ (0 LLM).
 * - Lọc sạch tuyệt đối `untaught`, `seenAnswerRetry`, `flaggedContent`, và `low-asr-unverified` (D-04).
 * - Drill đích danh (`buildTargetedDiagnosticDrill`): sinh 5–6 câu hỏi 100% nằm trong `taught_set` (0% rò rỉ từ chưa học!).
 */

import { isFeatureEnabled } from '../config/featureFlags';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import {
  getDb,
  type ActiveLanguage,
  type AttemptConfidenceTier,
  type AttemptLogRecord,
} from './db';
import { claimLearningEventId } from './learningEventIdempotency';
import { recordSkillEvidence } from './skillBktEngine';
import {
  detectZhLookalike,
  detectZhPhoneticRelation,
  parsePinyinSyllables,
  type DistractorRelationTag,
} from './distractorDiagnostics';
import {
  classifyAttemptErrorCode,
  classifyCrossSkillByWordId,
  evaluateWeaknessConfirmation,
  inferSkillFromKind,
  isCleanLearnerAttempt,
  resolveDiagCodeTemplate,
  type ErrorSkill,
} from './errorClassifier';
import {
  checkQuotaAndPurgeMediaCaches,
  getActiveAccountScope,
  isQuotaExceededError,
  recordIdbWriteFailure,
} from './storageGuard';
import { getTrustedIsoDate, getTrustedNowMs } from './trustedClock';
import { maybeRunDailyAttemptLogCompaction } from './attemptLogCompactor';
import {
  getEffectiveItemBeta,
  getLangBrainState,
  predictSuccessProbability,
} from './yubaoBrain';
import {
  buildNearSynonymContrastDrill,
  langWordToNearSynonymUnit,
  zhWordToNearSynonymUnit,
} from './nearSynonymEngine';
import {
  hydrateFlaggedContentItemIds,
  isFlaggedContentItem,
  syncAnonymousTelemetryOutboxForSession,
  upsertWeaknessProfilesFromSession,
} from './weaknessProfile';

export const MAX_SESSION_SUMMARY_WEAKNESSES = 3; // D-03
export const MAX_SESSION_IMPROVED_ITEMS = 2;
export const MAX_SESSION_BEHAVIOR_HINTS = 2;
export const FAST_LISTEN_WRONG_THRESHOLD_MS = 900;
export const FAST_LISTEN_MIN_COUNT = 3;

let monotonicSeq = 0;

function nextAttemptId(tsMs: number): string {
  monotonicSeq = (monotonicSeq + 1) % 1_000_000;
  return `${tsMs}_${String(monotonicSeq).padStart(6, '0')}`;
}

async function safeAttemptLogPut(record: AttemptLogRecord): Promise<boolean> {
  const db = await getDb();
  try {
    await db.put('attemptLog', record);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      await checkQuotaAndPurgeMediaCaches({ threshold: 0 });
      try {
        await db.put('attemptLog', record);
        return true;
      } catch (retryErr) {
        recordIdbWriteFailure('attemptLog', 'attemptLog:putRetryAfterPurge', retryErr);
        return false;
      }
    }
    recordIdbWriteFailure('attemptLog', 'attemptLog:put', err);
    return false;
  }
}

export interface AppendAttemptEventInput {
  sessionId: string;
  lang: ActiveLanguage;
  itemId: string;
  wordId?: string;
  kind: string;
  skill?: ErrorSkill;
  chosen: string;
  expected: string;
  correct: boolean;
  responseMs?: number;
  diagTag?: DistractorRelationTag | string;
  diagCode?: string;
  detail?: string;
  grammarPoint?: string;
  untaught?: boolean;
  seenAnswerRetry?: boolean;
  hintAssisted?: boolean;
  flaggedContent?: boolean;
  predictedP?: number;
  confidenceTier?: AttemptConfidenceTier;
  promptPreview?: string;
  /** ID sự kiện ổn định (Brain V2 Phase 1) giúp chống ghi trùng khi retry mạng/UI. */
  eventId?: string;
  /** Tuỳ chọn cho test / replay thời gian xác định. */
  ts?: number;
  dayKey?: string;
  scope?: string;
}

/**
 * Ghi 1 sự kiện làm bài vào IndexedDB v2 `attemptLog` với đầy đủ `sessionId`, `predictedP`, `diagTag`, `diagCode`,
 * `untaught`, `seenAnswerRetry`, `confidenceTier` và cô lập tài khoản theo `scope` (DT2-075).
 */
export async function appendAttemptEvent(input: AppendAttemptEventInput): Promise<AttemptLogRecord> {
  const hasExplicitTs = typeof input.ts === 'number' && Number.isFinite(input.ts);
  const ts = hasExplicitTs ? Math.round(input.ts!) : getTrustedNowMs();
  const dayKey = input.dayKey || (hasExplicitTs ? new Date(ts).toISOString().slice(0, 10) : getTrustedIsoDate());
  const scope = input.scope || getActiveAccountScope();
  const skill: ErrorSkill = input.skill ?? inferSkillFromKind(input.kind);
  const confidenceTier: AttemptConfidenceTier =
    input.confidenceTier ?? (skill === 'speak' ? 'low-asr-unverified' : 'verified');

  const untaught = Boolean(input.untaught || input.diagTag === 'untaught-distractor');
  const seenAnswerRetry = Boolean(input.seenAnswerRetry);
  hydrateFlaggedContentItemIds();
  const flaggedContent = Boolean(input.flaggedContent || isFlaggedContentItem(input.itemId));

  let predictedP = input.predictedP;
  if (typeof predictedP !== 'number' || !Number.isFinite(predictedP)) {
    const brain = getLangBrainState(input.lang);
    const beta = getEffectiveItemBeta(input.lang, input.itemId, input.kind);
    predictedP = Number(predictSuccessProbability(brain.theta[skill], beta).toFixed(4));
  } else {
    predictedP = Number(Math.max(0, Math.min(1, predictedP)).toFixed(4));
  }

  const diagCode = classifyAttemptErrorCode({
    lang: input.lang,
    kind: input.kind,
    skill,
    diagTag: input.diagTag,
    diagCode: input.diagCode,
    detail: input.detail,
    chosen: input.chosen,
    expected: input.expected,
    untaught,
    flaggedContent,
    confidenceTier,
    grammarPoint: input.grammarPoint,
  });

  const record: AttemptLogRecord = {
    id: nextAttemptId(ts),
    scope,
    ts,
    dayKey,
    sessionId: input.sessionId,
    lang: input.lang,
    itemId: input.itemId,
    wordId: input.wordId,
    kind: input.kind,
    skill,
    chosen: String(input.chosen ?? '').slice(0, 160),
    expected: String(input.expected ?? '').slice(0, 160),
    correct: Boolean(input.correct),
    responseMs:
      typeof input.responseMs === 'number' && Number.isFinite(input.responseMs) && input.responseMs >= 0
        ? Math.round(input.responseMs)
        : undefined,
    diagTag: input.diagTag,
    diagCode,
    untaught,
    seenAnswerRetry,
    hintAssisted: input.hintAssisted || undefined,
    flaggedContent: flaggedContent || undefined,
    predictedP,
    confidenceTier,
    promptPreview: input.promptPreview ? String(input.promptPreview).slice(0, 160) : undefined,
  };

  const isDuplicateEvent =
    Boolean(input.eventId) &&
    isFeatureEnabled('brainEventIdempotency') &&
    !claimLearningEventId('attempt', input.eventId);

  if (!isDuplicateEvent) {
    await safeAttemptLogPut(record);
    if (isFeatureEnabled('brainBktMastery') && isCleanLearnerAttempt(record)) {
      const bktSkillId = record.diagCode && !record.diagCode.endsWith('.other')
        ? record.diagCode
        : `${record.lang}.${record.skill}`;
      recordSkillEvidence({
        eventId: input.eventId,
        languageCode: record.lang,
        skillId: bktSkillId,
        answerStatus: record.correct ? 'correct' : 'incorrect',
        hintUsed: Boolean(record.hintAssisted),
        isUntaught: record.untaught,
        isSeenAnswerRetry: record.seenAnswerRetry,
        isFlaggedContent: record.flaggedContent,
        expected: record.expected,
        chosen: record.chosen,
        occurredAt: new Date(record.ts).toISOString(),
      });
    }
    if (!hasExplicitTs) {
      void maybeRunDailyAttemptLogCompaction({ scope, nowMs: ts });
    }
  }
  return record;
}

export async function listAttemptEventsForScope(opts?: {
  scope?: string;
  lang?: ActiveLanguage;
  sessionId?: string;
  sinceTs?: number;
}): Promise<AttemptLogRecord[]> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const db = await getDb();
  const all = (await db.getAll('attemptLog')) as AttemptLogRecord[];
  return all
    .filter((rec) => {
      if (!rec || rec.scope !== scope) return false;
      if (opts?.lang && rec.lang !== opts.lang) return false;
      if (opts?.sessionId && rec.sessionId !== opts.sessionId) return false;
      if (typeof opts?.sinceTs === 'number' && rec.ts < opts.sinceTs) return false;
      return true;
    })
    .sort((a, b) => a.ts - b.ts);
}

export async function clearAttemptLogsForScope(scope?: string): Promise<number> {
  const targetScope = scope ?? getActiveAccountScope();
  const db = await getDb();
  const all = (await db.getAll('attemptLog')) as AttemptLogRecord[];
  let deleted = 0;
  for (const rec of all) {
    if (rec && rec.scope === targetScope) {
      await db.delete('attemptLog', rec.id);
      deleted += 1;
    }
  }
  return deleted;
}

export interface SessionWeaknessExample {
  itemId: string;
  wordId?: string;
  promptPreview: string;
  chosen: string;
  expected: string;
  summaryVi: string;
}

export interface SessionWeaknessCard {
  diagCode: string;
  titleVi: string;
  tipVi: string;
  confirmed: boolean;
  sessionWrongCount: number;
  totalWrongCount: number;
  totalAttempts: number;
  wrongRate: number;
  example: SessionWeaknessExample;
}

export interface SessionImprovedItem {
  diagCode: string;
  titleVi: string;
  sessionCorrectCount: number;
}

export interface SessionBehaviorHint {
  code: 'fast-listen-tap' | 'frequent-seen-answer-retry';
  messageVi: string;
}

export interface SessionDiagnosticSummary {
  sessionId: string;
  lang: ActiveLanguage;
  totalQuestions: number;
  firstTryAttempts: number;
  firstTryCorrect: number;
  firstTryAccuracyPct: number;
  seenAnswerRetryCount: number;
  /** Bộ đếm nội bộ rò rỉ chưa dạy — KHÔNG BAO GIỜ hiện trong `weaknesses` của người học. */
  systemLeakageCount: number;
  durationMs: number;
  /** Trần cứng <= 3 điểm vấp (D-03). */
  weaknesses: SessionWeaknessCard[];
  /** Tối đa 2 điểm đã tiến bộ (đúng 100% lần đầu trong buổi này). */
  improvedItems: SessionImprovedItem[];
  /** Tối đa 2 lưu ý hành vi bằng luật số học thuần. */
  behaviorHints: SessionBehaviorHint[];
  recommendedDrillCode: string | null;
}

function buildRealLearnerExample(ev: AttemptLogRecord): SessionWeaknessExample {
  const prompt = (ev.promptPreview || ev.expected || ev.itemId).trim();
  const chosen = (ev.chosen || '—').trim();
  const expected = (ev.expected || '—').trim();
  return {
    itemId: ev.itemId,
    wordId: ev.wordId,
    promptPreview: prompt,
    chosen,
    expected,
    summaryVi: `Ở câu "${prompt}", bạn chọn "${chosen}", đáp án đúng là "${expected}".`,
  };
}

const persistedWeaknessSessionKeys = new Set<string>();

export function resetPersistedWeaknessSessionCacheForTests(): void {
  persistedWeaknessSessionKeys.clear();
}

/**
 * Tạo bảng chẩn đoán sau buổi học (`SessionDiagnosticSummary` — SPEC-BOT-LOI Mục 2.3):
 * - Cứng trần `weaknesses.length <= 3` (D-03).
 * - Loại sạch 100% sự kiện `untaught`, `seenAnswerRetry`, `flaggedContent`, `low-asr-unverified`.
 * - Ưu tiên: điểm yếu đã xác nhận (>= 3 sai / >= 2 buổi / >= 40%) tái xuất trong phiên > mã lỗi sai >= 2 lần trong phiên.
 * - Tự động cập nhật hồ sơ điểm yếu dài hạn 4 trạng thái vào IndexedDB (`upsertWeaknessProfilesFromSession` — YL-146).
 */
export function buildSessionDiagnosticSummary(
  sessionEvents: readonly AttemptLogRecord[],
  historicalEvents: readonly AttemptLogRecord[] = [],
): SessionDiagnosticSummary {
  const orderedSession = [...sessionEvents].sort((a, b) => a.ts - b.ts);
  const sessionId = orderedSession[0]?.sessionId ?? 'session-empty';
  const lang: ActiveLanguage = orderedSession[0]?.lang ?? 'zh';

  if (orderedSession.length > 0 && sessionId !== 'session-empty') {
    const scope = orderedSession[0]?.scope || getActiveAccountScope();
    const dedupKey = `${scope}::${sessionId}::${orderedSession.length}`;
    if (!persistedWeaknessSessionKeys.has(dedupKey)) {
      if (persistedWeaknessSessionKeys.size >= 200) persistedWeaknessSessionKeys.clear();
      persistedWeaknessSessionKeys.add(dedupKey);
      void upsertWeaknessProfilesFromSession(orderedSession, historicalEvents, { scope }).catch(() => {});
      void syncAnonymousTelemetryOutboxForSession(orderedSession).catch(() => {});
    }
  }

  const durationMs =
    orderedSession.length >= 2
      ? Math.max(0, orderedSession[orderedSession.length - 1].ts - orderedSession[0].ts)
      : 0;

  let seenAnswerRetryCount = 0;
  let systemLeakageCount = 0;
  let firstTryAttempts = 0;
  let firstTryCorrect = 0;

  for (const ev of orderedSession) {
    if (ev.untaught || ev.diagTag === 'untaught-distractor') {
      systemLeakageCount += 1;
      continue;
    }
    if (ev.seenAnswerRetry) {
      seenAnswerRetryCount += 1;
      continue;
    }
    if (!isCleanLearnerAttempt(ev)) continue;
    firstTryAttempts += 1;
    if (ev.correct && !ev.hintAssisted) firstTryCorrect += 1;
  }

  const firstTryAccuracyPct =
    firstTryAttempts > 0 ? Math.round((firstTryCorrect / firstTryAttempts) * 100) : 0;

  const cleanSession = orderedSession.filter(isCleanLearnerAttempt);
  const cleanHistory = historicalEvents.filter(
    (e) => isCleanLearnerAttempt(e) && e.lang === lang && e.sessionId !== sessionId,
  );
  const combined = [...cleanHistory, ...cleanSession];

  // Gom sự kiện theo diagCode
  const byCodeCombined = new Map<string, AttemptLogRecord[]>();
  const byCodeSession = new Map<string, AttemptLogRecord[]>();
  const byCodeHistory = new Map<string, AttemptLogRecord[]>();

  for (const ev of combined) {
    const code = ev.diagCode || classifyAttemptErrorCode(ev);
    if (!code || code.startsWith('system.')) continue;
    const list = byCodeCombined.get(code) ?? [];
    list.push(ev);
    byCodeCombined.set(code, list);
  }
  for (const ev of cleanSession) {
    const code = ev.diagCode || classifyAttemptErrorCode(ev);
    if (!code || code.startsWith('system.')) continue;
    const list = byCodeSession.get(code) ?? [];
    list.push(ev);
    byCodeSession.set(code, list);
  }
  for (const ev of cleanHistory) {
    const code = ev.diagCode || classifyAttemptErrorCode(ev);
    if (!code || code.startsWith('system.')) continue;
    const list = byCodeHistory.get(code) ?? [];
    list.push(ev);
    byCodeHistory.set(code, list);
  }

  // Bổ sung chẩn đoán chéo kỹ năng (14 ngày) nếu có sai trong phiên hiện tại
  const crossSkill = classifyCrossSkillByWordId(combined);
  const sessionWordIds = new Set(cleanSession.filter((e) => !e.correct && e.wordId).map((e) => e.wordId!));
  const crossCandidates = new Map<string, AttemptLogRecord[]>();
  for (const cs of crossSkill) {
    if (!sessionWordIds.has(cs.wordId)) continue;
    const arr = crossCandidates.get(cs.diagCode) ?? [];
    arr.push(cs.latestWrongEvent);
    crossCandidates.set(cs.diagCode, arr);
  }

  const candidateCards: SessionWeaknessCard[] = [];

  for (const [diagCode, sessionList] of byCodeSession.entries()) {
    const sessionWrongs = sessionList.filter((e) => !e.correct);
    if (sessionWrongs.length === 0) continue;

    const fullList = byCodeCombined.get(diagCode) ?? sessionList;
    const evalRes = evaluateWeaknessConfirmation(fullList);

    // Đủ ngưỡng hiển thị nếu đã xác nhận điểm yếu thật HOẶC sai >= 2 lần ngay trong phiên
    if (!evalRes.confirmed && sessionWrongs.length < 2) continue;

    const tpl = resolveDiagCodeTemplate(diagCode);
    const latestWrong = sessionWrongs[sessionWrongs.length - 1];
    candidateCards.push({
      diagCode,
      titleVi: tpl.titleVi,
      tipVi: tpl.tipVi,
      confirmed: evalRes.confirmed,
      sessionWrongCount: sessionWrongs.length,
      totalWrongCount: evalRes.wrongCount,
      totalAttempts: evalRes.totalAttempts,
      wrongRate: evalRes.wrongRate,
      example: buildRealLearnerExample(latestWrong),
    });
  }

  // Nếu chưa đủ 3 thẻ và có chẩn đoán chéo kỹ năng rõ ràng (vd sai nghe + đúng đọc), bổ sung ứng viên
  for (const [diagCode, wrongEvents] of crossCandidates.entries()) {
    if (candidateCards.some((c) => c.diagCode === diagCode)) continue;
    const latestWrong = wrongEvents[wrongEvents.length - 1];
    const tpl = resolveDiagCodeTemplate(diagCode);
    candidateCards.push({
      diagCode,
      titleVi: tpl.titleVi,
      tipVi: tpl.tipVi,
      confirmed: wrongEvents.length >= 2,
      sessionWrongCount: wrongEvents.length,
      totalWrongCount: wrongEvents.length,
      totalAttempts: wrongEvents.length,
      wrongRate: 1,
      example: buildRealLearnerExample(latestWrong),
    });
  }

  // Xếp hạng: điểm yếu đã xác nhận > sai nhiều lần trong phiên > tỉ lệ sai cao
  candidateCards.sort((a, b) => {
    if (a.confirmed !== b.confirmed) return a.confirmed ? -1 : 1;
    if (b.sessionWrongCount !== a.sessionWrongCount) return b.sessionWrongCount - a.sessionWrongCount;
    if (b.totalWrongCount !== a.totalWrongCount) return b.totalWrongCount - a.totalWrongCount;
    return b.wrongRate - a.wrongRate;
  });

  const weaknesses = candidateCards.slice(0, MAX_SESSION_SUMMARY_WEAKNESSES);

  // Khối "Đã tiến bộ" (tối đa 2): mã từng yếu ở lịch sử nhưng phiên này đúng 100% lần đầu
  const improvedItems: SessionImprovedItem[] = [];
  for (const [diagCode, sessionList] of byCodeSession.entries()) {
    if (sessionList.length === 0) continue;
    const allCorrectNow = sessionList.every((e) => e.correct);
    if (!allCorrectNow) continue;
    const histList = byCodeHistory.get(diagCode);
    if (!histList || histList.length === 0) continue;
    const wasWeakBefore =
      evaluateWeaknessConfirmation(histList).confirmed || histList.filter((e) => !e.correct).length >= 2;
    if (!wasWeakBefore) continue;
    const tpl = resolveDiagCodeTemplate(diagCode);
    improvedItems.push({
      diagCode,
      titleVi: tpl.titleVi,
      sessionCorrectCount: sessionList.length,
    });
    if (improvedItems.length >= MAX_SESSION_IMPROVED_ITEMS) break;
  }

  // Lưu ý hành vi (tối đa 2 dòng — luật số học thuần)
  const behaviorHints: SessionBehaviorHint[] = [];
  const fastWrongListenCount = cleanSession.filter(
    (e) =>
      e.skill === 'listen' &&
      !e.correct &&
      typeof e.responseMs === 'number' &&
      e.responseMs < FAST_LISTEN_WRONG_THRESHOLD_MS,
  ).length;
  if (fastWrongListenCount >= FAST_LISTEN_MIN_COUNT) {
    behaviorHints.push({
      code: 'fast-listen-tap',
      messageVi: 'Bạn hay bấm khá nhanh trước khi nghe hết câu — thử nghe trọn câu 1 lượt rồi chọn nhé.',
    });
  }
  if (seenAnswerRetryCount >= 3 && behaviorHints.length < MAX_SESSION_BEHAVIOR_HINTS) {
    behaviorHints.push({
      code: 'frequent-seen-answer-retry',
      messageVi: 'Bạn vừa xem đáp án khá nhiều lần — thử dừng lại 3 giây nhớ lại trước khi mở gợi ý nhé.',
    });
  }

  return {
    sessionId,
    lang,
    totalQuestions: orderedSession.length,
    firstTryAttempts,
    firstTryCorrect,
    firstTryAccuracyPct,
    seenAnswerRetryCount,
    systemLeakageCount,
    durationMs,
    weaknesses,
    improvedItems,
    behaviorHints: behaviorHints.slice(0, MAX_SESSION_BEHAVIOR_HINTS),
    recommendedDrillCode: weaknesses[0]?.diagCode ?? null,
  };
}

export interface TargetedDrillOption {
  wordId: string;
  label: string;
  subLabel?: string;
  isCorrect: boolean;
}

export interface TargetedDrillQuestion {
  id: string;
  lang: ActiveLanguage;
  targetDiagCode: string;
  kind: 'tone-pair' | 'listen-hanzi' | 'meaning-to-hanzi' | 'listen-target' | 'meaning-to-target' | 'translate-to-target';
  targetWordId: string;
  promptVi: string;
  promptTarget: string;
  promptPhonetic?: string;
  answer: string;
  options: TargetedDrillOption[];
  distractorWordIds: string[];
  /** Khẳng định 100% từ đích và mọi đáp án nhiễu đều nằm trong `taught_set`. */
  verifiedInTaughtSet: true;
}

function seededPickOrder<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function extractTargetToneDigits(diagCode: string): number[] {
  const m = diagCode.match(/(\d)/g);
  if (!m) return [];
  return Array.from(new Set(m.map((d) => Number(d)).filter((n) => n >= 1 && n <= 5)));
}

/**
 * Bộ sinh bài Drill đích danh 5–6 câu (`mode: 'targeted-drill'`) theo `targetDiagCode` (SPEC-BOT-LOI Mục 2.3.4).
 * BẤT BIẾN TUYỆT ĐỐI: 100% câu hỏi và 100% phương án nhiễu PHẢI lấy từ `taughtZhWords` / `taughtLangWords` (0% leakage).
 */
export function buildTargetedDiagnosticDrill(opts: {
  lang: ActiveLanguage;
  targetDiagCode: string;
  taughtZhWords?: readonly WordItem[];
  taughtLangWords?: readonly LangVocabItem[];
  questionCount?: number;
  seed?: number;
}): TargetedDrillQuestion[] {
  const desiredCount = Math.max(5, Math.min(6, Math.round(opts.questionCount ?? 5)));
  const seed = opts.seed ?? 20261209;
  const code = (opts.targetDiagCode || '').toLowerCase();

  const isNearSynonymDrill =
    code.includes('near-synonym') ||
    code.includes('.vocab.contrast') ||
    code.includes('.vocab.same-topic') ||
    code.includes('.vocab.meaning');

  if (opts.lang === 'zh') {
    const pool = (opts.taughtZhWords ?? []).filter((w) => w && w.id && w.hanzi && w.pinyin && w.meaningVi);
    if (pool.length === 0) return [];
    const taughtIdSet = new Set(pool.map((w) => w.id));
    const targetTones = extractTargetToneDigits(code);

    const questions: TargetedDrillQuestion[] = [];
    if (isNearSynonymDrill) {
      const contrastItems = buildNearSynonymContrastDrill('zh', pool.map(zhWordToNearSynonymUnit), {
        count: desiredCount,
        seed,
      });
      for (const cq of contrastItems) {
        if (!taughtIdSet.has(cq.targetId) || !taughtIdSet.has(cq.contrastId)) continue;
        const safeOpts: TargetedDrillOption[] = cq.options
          .filter((o) => taughtIdSet.has(o.value))
          .map((o) => ({
            wordId: o.value,
            label: o.label,
            subLabel: o.sub,
            isCorrect: o.value === cq.targetId,
          }));
        const correctOpt = safeOpts.find((o) => o.isCorrect);
        if (!correctOpt || safeOpts.length < 2) continue;
        questions.push({
          id: cq.id,
          lang: 'zh',
          targetDiagCode: opts.targetDiagCode,
          kind: 'meaning-to-hanzi',
          targetWordId: cq.targetId,
          promptVi: `${cq.promptVi} "${cq.sentenceBlanked}" (${cq.sentenceVi})`,
          promptTarget: cq.sentenceBlanked,
          promptPhonetic: cq.sentenceReading,
          answer: correctOpt.label,
          options: safeOpts,
          distractorWordIds: safeOpts.filter((o) => !o.isCorrect).map((o) => o.wordId),
          verifiedInTaughtSet: true,
        });
      }
      if (questions.length >= desiredCount) return questions.slice(0, desiredCount);
    }

    const isToneDrill = code.includes('.tone.') || code.includes('.sandhi.');
    const isLookalikeDrill = code.includes('.hanzi.lookalike') || code.includes('.hanzi.radical') || code.includes('.hanzi.homophone');
    const isListenDrill = isToneDrill || code.includes('.listen.');
    const isWriteDrill = code.includes('.write.');

    // Chấm điểm mức độ ăn khớp với `targetDiagCode` trong `taught_set`
    const scored = pool.map((w) => {
      let score = 0;
      const syls = parsePinyinSyllables(w.pinyin);
      if (isToneDrill) {
        if (targetTones.length > 0 && syls.some((s) => targetTones.includes(s.tone))) score += 5;
        if (code.includes('sandhi.3+3') && syls.length >= 2 && syls[0].tone === 3 && syls[1].tone === 3) score += 8;
        if (code.includes('sandhi.bu') && w.hanzi.includes('不')) score += 8;
        if (code.includes('sandhi.yi') && w.hanzi.includes('一')) score += 8;
      }
      if (isLookalikeDrill) {
        const hasLookalike = pool.some(
          (o) => o.id !== w.id && (detectZhLookalike(w.hanzi, o.hanzi) || (w.radical && o.radical === w.radical)),
        );
        if (hasLookalike) score += 6;
      }
      return { word: w, score };
    });

    const randomized = seededPickOrder(scored, seed).sort((a, b) => b.score - a.score);

    for (let i = 0; questions.length < desiredCount; i++) {
      const target = randomized[i % randomized.length].word;
      const others = pool.filter((o) => o.id !== target.id && o.hanzi !== target.hanzi);

      // Ưu tiên chọn nhiễu bám sát `targetDiagCode` nhưng 100% trong `taught_set`
      const rankedOthers = seededPickOrder(others, seed + i * 31).sort((a, b) => {
        let sa = 0;
        let sb = 0;
        if (isToneDrill) {
          const ra = detectZhPhoneticRelation(target.pinyin, a.pinyin);
          const rb = detectZhPhoneticRelation(target.pinyin, b.pinyin);
          if (ra?.tag === 'tone-only') sa += 6;
          if (rb?.tag === 'tone-only') sb += 6;
        }
        if (isLookalikeDrill) {
          if (detectZhLookalike(target.hanzi, a.hanzi)) sa += 6;
          if (detectZhLookalike(target.hanzi, b.hanzi)) sb += 6;
          if (target.radical && a.radical === target.radical) sa += 3;
          if (target.radical && b.radical === target.radical) sb += 3;
        }
        return sb - sa;
      });

      const distractors = rankedOthers.slice(0, 3);
      const rawOptions: TargetedDrillOption[] = [
        {
          wordId: target.id,
          label: isToneDrill ? target.pinyin : target.hanzi,
          subLabel: isToneDrill ? undefined : isLookalikeDrill ? undefined : target.pinyin,
          isCorrect: true,
        },
        ...distractors.map((d) => ({
          wordId: d.id,
          label: isToneDrill ? d.pinyin : d.hanzi,
          subLabel: isToneDrill ? undefined : isLookalikeDrill ? undefined : d.pinyin,
          isCorrect: false,
        })),
      ];

      // Kiểm định cứng 100% nằm trong taughtIdSet
      const safeOptions = seededPickOrder(
        rawOptions.filter((o) => taughtIdSet.has(o.wordId)),
        seed + i * 97,
      );

      const kind: TargetedDrillQuestion['kind'] = isWriteDrill
        ? 'translate-to-target'
        : isToneDrill
          ? 'tone-pair'
          : isListenDrill
            ? 'listen-hanzi'
            : 'meaning-to-hanzi';

      questions.push({
        id: `drill_zh_${i + 1}_${target.id}`,
        lang: 'zh',
        targetDiagCode: opts.targetDiagCode,
        kind,
        targetWordId: target.id,
        promptVi: isToneDrill
          ? `Nghe và chọn đúng Pinyin có dấu thanh của "${target.meaningVi}"`
          : isWriteDrill
            ? `Viết/chọn tiếng Trung đúng cho "${target.meaningVi}"`
            : `Chọn chữ Hán đúng cho "${target.meaningVi}"`,
        promptTarget: target.hanzi,
        promptPhonetic: isToneDrill ? undefined : target.pinyin,
        answer: isToneDrill ? target.pinyin : target.hanzi,
        options: safeOptions,
        distractorWordIds: distractors.map((d) => d.id),
        verifiedInTaughtSet: true,
      });
    }

    return questions;
  }

  // Tiếng Anh & Tiếng Nhật (`en` / `ja`)
  const pool = (opts.taughtLangWords ?? []).filter((w) => w && w.id && w.text && w.meaningVi);
  if (pool.length === 0) return [];
  const taughtIdSet = new Set(pool.map((w) => w.id));
  const randomized = seededPickOrder(pool, seed);
  const isListen = code.includes('.listen.');
  const isWrite = code.includes('.write.');
  const questions: TargetedDrillQuestion[] = [];

  if (isNearSynonymDrill) {
    const contrastItems = buildNearSynonymContrastDrill(opts.lang, pool.map(langWordToNearSynonymUnit), {
      count: desiredCount,
      seed,
    });
    for (const cq of contrastItems) {
      if (!taughtIdSet.has(cq.targetId) || !taughtIdSet.has(cq.contrastId)) continue;
      const safeOpts: TargetedDrillOption[] = cq.options
        .filter((o) => taughtIdSet.has(o.value))
        .map((o) => ({
          wordId: o.value,
          label: o.label,
          subLabel: o.sub,
          isCorrect: o.value === cq.targetId,
        }));
      const correctOpt = safeOpts.find((o) => o.isCorrect);
      if (!correctOpt || safeOpts.length < 2) continue;
      questions.push({
        id: cq.id,
        lang: opts.lang,
        targetDiagCode: opts.targetDiagCode,
        kind: 'meaning-to-target',
        targetWordId: cq.targetId,
        promptVi: `${cq.promptVi} "${cq.sentenceBlanked}" (${cq.sentenceVi})`,
        promptTarget: cq.sentenceBlanked,
        promptPhonetic: cq.sentenceReading,
        answer: correctOpt.label,
        options: safeOpts,
        distractorWordIds: safeOpts.filter((o) => !o.isCorrect).map((o) => o.wordId),
        verifiedInTaughtSet: true,
      });
    }
    if (questions.length >= desiredCount) return questions.slice(0, desiredCount);
  }

  for (let i = 0; questions.length < desiredCount; i++) {
    const target = randomized[i % randomized.length];
    const distractors = seededPickOrder(
      pool.filter((o) => o.id !== target.id && o.text !== target.text),
      seed + i * 37,
    ).slice(0, 3);

    const rawOptions: TargetedDrillOption[] = [
      { wordId: target.id, label: target.text, subLabel: target.reading || target.phonetic, isCorrect: true },
      ...distractors.map((d) => ({
        wordId: d.id,
        label: d.text,
        subLabel: d.reading || d.phonetic,
        isCorrect: false,
      })),
    ];

    const safeOptions = seededPickOrder(
      rawOptions.filter((o) => taughtIdSet.has(o.wordId)),
      seed + i * 73,
    );

    questions.push({
      id: `drill_${opts.lang}_${i + 1}_${target.id}`,
      lang: opts.lang,
      targetDiagCode: opts.targetDiagCode,
      kind: isWrite ? 'translate-to-target' : isListen ? 'listen-target' : 'meaning-to-target',
      targetWordId: target.id,
      promptVi: isListen
        ? `Nghe và chọn đúng từ cho "${target.meaningVi}"`
        : isWrite
          ? `Tự viết/chọn đáp án đúng cho "${target.meaningVi}"`
          : `Chọn đúng từ cho "${target.meaningVi}"`,
      promptTarget: target.text,
      promptPhonetic: target.reading || target.phonetic,
      answer: target.text,
      options: safeOptions,
      distractorWordIds: distractors.map((d) => d.id),
      verifiedInTaughtSet: true,
    });
  }

  return questions;
}
