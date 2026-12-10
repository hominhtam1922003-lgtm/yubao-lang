/**
 * Kho lưu trữ tiến độ siêu nhẹ cho Trường Anh Ngữ & Trường Nhật Ngữ + 3 Nhiệm Vụ Ngày (Daily Quests)
 * + Đồng bộ đa thiết bị (`progressBackup.ts`).
 * - Tuyệt đối KHÔNG import dữ liệu khóa học nặng vào đây để giữ bundle chính nhẹ tối đa!
 */

import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { DistractorRelationTag } from './distractorDiagnostics';
import { emitProgressMutated, safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';
import { getTrustedIsoDate, getTrustedNowIso, shiftIsoDate } from './trustedClock';
import { countDistinctErrorSessions } from './mistakeBank';

export interface LangMistakeEntry {
  id: string;
  unitId: number;
  text: string;
  reading?: string;
  phonetic: string;
  meaningVi: string;
  misses: number;
  /** Mốc thời gian sai gần nhất (ISO) phục vụ ưu tiên đuổi mục & theo dõi lỗi (DT2-079). */
  updatedAt?: string;
  /** Lịch sử tối đa 10 mốc ISO gần nhất để tính ngưỡng "3 lần sai qua 2 buổi" (DT2-079). */
  missTimestamps?: string[];
  /** Các ngày tin cậy YYYY-MM-DD đã mắc lỗi. */
  sessionDates?: string[];
  /** Thẻ chẩn đoán gần nhất của đáp án nhiễu người học chọn nhầm (YL-004). */
  lastDiagTag?: DistractorRelationTag;
  /** Mã lỗi 4 tầng gần nhất (vd `ja.listen.register.keigo`). */
  lastDiagCode?: string;
  /** Bộ đếm tích lũy theo mã lỗi chẩn đoán. */
  diagCounts?: Record<string, number>;
  lastChosenValue?: string;
}

export interface LangProgressStore {
  completedSteps: string[];
  legendaryUnits: number[];
  claimedChests: number[];
  masteredSymbols: string[];
  mistakes: LangMistakeEntry[];
  matchBestScore?: number;
  placedStage?: 1 | 2 | 3 | 4;
  /** Mốc thời gian lần đặt cấp gần nhất để hỗ trợ hạ cấp khi thi lại và merge 2 chiều (DT2-057). */
  placedStageUpdatedAt?: string;
  lastActiveStage?: 1 | 2 | 3 | 4;
}

export interface MultiLangCloudSnapshot {
  en?: LangProgressStore;
  ja?: LangProgressStore;
}

function storeKey(lang: LangCode): string {
  return `yubao-lang-progress-${lang}-v1`;
}

function emptyStore(): LangProgressStore {
  return {
    completedSteps: [],
    legendaryUnits: [],
    claimedChests: [],
    masteredSymbols: [],
    mistakes: [],
    matchBestScore: 0,
  };
}

const MAX_LANG_MISTAKES = 60;

/** Sắp xếp ưu tiên chẩn đoán thống nhất (misses giảm dần -> updatedAt mới nhất giảm dần) rồi cắt trần (DT2-079). */
export function sortAndCapLangMistakes(items: LangMistakeEntry[], cap = MAX_LANG_MISTAKES): LangMistakeEntry[] {
  return [...items]
    .filter((m): m is LangMistakeEntry => Boolean(m && typeof m.id === 'string'))
    .sort((a, b) => (b.misses - a.misses) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    .slice(0, cap);
}

/** Kiểm tra ngưỡng chẩn đoán "≥ 3 lần sai qua ≥ 2 buổi khác nhau" cho EN/JA (DT2-079). */
export function isConfirmedLangDiagnosticMistake(
  entry: Pick<LangMistakeEntry, 'misses' | 'missTimestamps' | 'sessionDates'>,
): boolean {
  return entry.misses >= 3 && countDistinctErrorSessions(entry.missTimestamps, entry.sessionDates) >= 2;
}

export function getConfirmedLangMistakes(lang: LangCode): LangMistakeEntry[] {
  return loadLangProgress(lang).mistakes.filter((m) => isConfirmedLangDiagnosticMistake(m));
}

export function loadLangProgress(lang: LangCode): LangProgressStore {
  try {
    const raw = safeScopedGetItem(storeKey(lang));
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LangProgressStore>;
    return {
      completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps.filter((x): x is string => typeof x === 'string') : [],
      legendaryUnits: Array.isArray(parsed.legendaryUnits) ? parsed.legendaryUnits.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : [],
      claimedChests: Array.isArray(parsed.claimedChests) ? parsed.claimedChests.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : [],
      masteredSymbols: Array.isArray(parsed.masteredSymbols) ? parsed.masteredSymbols.filter((x): x is string => typeof x === 'string') : [],
      mistakes: Array.isArray(parsed.mistakes) ? sortAndCapLangMistakes(parsed.mistakes, MAX_LANG_MISTAKES) : [],
      matchBestScore: typeof parsed.matchBestScore === 'number' ? parsed.matchBestScore : 0,
      placedStage: parsed.placedStage && parsed.placedStage >= 1 && parsed.placedStage <= 4 ? parsed.placedStage : undefined,
      placedStageUpdatedAt: typeof parsed.placedStageUpdatedAt === 'string' ? parsed.placedStageUpdatedAt : undefined,
      lastActiveStage:
        parsed.lastActiveStage && parsed.lastActiveStage >= 1 && parsed.lastActiveStage <= 4
          ? parsed.lastActiveStage
          : undefined,
    };
  } catch {
    return emptyStore();
  }
}

export function saveLangProgress(lang: LangCode, data: LangProgressStore): boolean {
  const clean: LangProgressStore = {
    ...data,
    mistakes: sortAndCapLangMistakes(data.mistakes ?? [], MAX_LANG_MISTAKES),
  };
  return safeScopedSetItem(storeKey(lang), JSON.stringify(clean), `langProgressStore:saveLangProgress(${lang})`);
}

export function clearLangLocalData(): void {
  safeScopedRemoveItem(storeKey('en'), 'langProgressStore:clear(en)');
  safeScopedRemoveItem(storeKey('ja'), 'langProgressStore:clear(ja)');
  safeScopedRemoveItem(DAILY_QUESTS_KEY, 'langProgressStore:clear(dailyQuests)');
}

export function markLangStepDone(lang: LangCode, stepKey: string): void {
  const st = loadLangProgress(lang);
  if (!st.completedSteps.includes(stepKey)) {
    st.completedSteps.push(stepKey);
    saveLangProgress(lang, st);
  }
  recordDailyQuestProgress({ lessons: 1 });
  emitProgressMutated(`lang:stepDone:${lang}`);
}

export function markLangLegendaryDone(
  lang: LangCode,
  unitId: number,
  opts?: { highAcc?: boolean },
): void {
  const st = loadLangProgress(lang);
  if (!st.legendaryUnits.includes(unitId)) {
    st.legendaryUnits.push(unitId);
    saveLangProgress(lang, st);
  }
  // DT2-067 H142: KHÔNG ghi highAcc vô điều kiện — chỉ tính khi thực sự đạt accuracy >= 90%
  recordDailyQuestProgress({ lessons: 1, highAcc: opts?.highAcc ? 1 : 0 });
}

export function markLangChestClaimed(lang: LangCode, unitId: number): void {
  const st = loadLangProgress(lang);
  if (!st.claimedChests.includes(unitId)) {
    st.claimedChests.push(unitId);
    saveLangProgress(lang, st);
  }
}

/** Kiểm tra tươi + đánh dấu nhận rương EN/JA nguyên tử (chống nhận trùng tab thứ 2 / render cũ — DT2-073 H200/H201). */
export function tryClaimLangChest(lang: LangCode, unitId: number): boolean {
  const st = loadLangProgress(lang);
  if (st.claimedChests.includes(unitId)) return false;
  st.claimedChests.push(unitId);
  saveLangProgress(lang, st);
  return true;
}

export function markLangSymbolMastered(lang: LangCode, sym: string): void {
  const st = loadLangProgress(lang);
  if (!st.masteredSymbols.includes(sym)) {
    st.masteredSymbols.push(sym);
    saveLangProgress(lang, st);
  }
  recordDailyQuestProgress({ symbols: 1 });
}

export function saveLangMatchBest(lang: LangCode, score: number): boolean {
  const st = loadLangProgress(lang);
  const prev = st.matchBestScore ?? 0;
  if (score > prev) {
    st.matchBestScore = score;
    saveLangProgress(lang, st);
    return true;
  }
  return false;
}

export function recordLangMistake(
  lang: LangCode,
  word: LangVocabItem,
  diag?: {
    diagTag?: DistractorRelationTag;
    diagCode?: string;
    chosenValue?: string;
    /** Sai vì từ/nhiễu chưa dạy -> KHÔNG tính lỗi người học (YL-002 / YL-004). */
    untaught?: boolean;
  },
): void {
  // Luật bất biến: sai "chưa dạy" không bao giờ tính là lỗi người học
  if (diag?.untaught || diag?.diagTag === 'untaught-distractor') {
    return;
  }
  const st = loadLangProgress(lang);
  const now = getTrustedNowIso();
  const today = getTrustedIsoDate();
  const diagKey = diag?.diagCode || diag?.diagTag;
  const existing = st.mistakes.find((m) => m.id === word.id);
  if (existing) {
    existing.misses += 1;
    existing.updatedAt = now;
    existing.missTimestamps = [...(existing.missTimestamps ?? []), now].slice(-10);
    existing.sessionDates = Array.from(new Set([...(existing.sessionDates ?? []), today])).slice(-10);
    if (diag?.diagTag) existing.lastDiagTag = diag.diagTag;
    if (diag?.diagCode) existing.lastDiagCode = diag.diagCode;
    if (diag?.chosenValue) existing.lastChosenValue = diag.chosenValue;
    if (diagKey) {
      existing.diagCounts = { ...(existing.diagCounts ?? {}), [diagKey]: (existing.diagCounts?.[diagKey] ?? 0) + 1 };
    }
  } else {
    st.mistakes.unshift({
      id: word.id,
      unitId: word.unitId,
      text: word.text,
      reading: word.reading,
      phonetic: word.phonetic,
      meaningVi: word.meaningVi,
      misses: 1,
      updatedAt: now,
      missTimestamps: [now],
      sessionDates: [today],
      lastDiagTag: diag?.diagTag,
      lastDiagCode: diag?.diagCode,
      lastChosenValue: diag?.chosenValue,
      diagCounts: diagKey ? { [diagKey]: 1 } : undefined,
    });
  }
  // Đuổi mục theo ưu tiên chẩn đoán (misses giảm dần -> updatedAt giảm dần) thay vì cắt đuôi mù thứ tự chèn (DT2-079)
  st.mistakes = sortAndCapLangMistakes(st.mistakes, MAX_LANG_MISTAKES);
  saveLangProgress(lang, st);
}

export function resolveLangMistake(lang: LangCode, id: string): void {
  const st = loadLangProgress(lang);
  st.mistakes = st.mistakes.filter((m) => m.id !== id);
  saveLangProgress(lang, st);
}

export function saveLangActiveStage(lang: LangCode, stage: 1 | 2 | 3 | 4): void {
  const st = loadLangProgress(lang);
  st.lastActiveStage = stage;
  saveLangProgress(lang, st);
}

export function computePlacedStageFromScores(stageCorrect: Record<number, number>): 1 | 2 | 3 | 4 {
  const s1 = stageCorrect[1] ?? 0;
  const s2 = stageCorrect[2] ?? 0;
  const s3 = stageCorrect[3] ?? 0;
  const s4 = stageCorrect[4] ?? 0;
  if (s1 >= 1 && s2 >= 1 && s3 >= 1 && s4 >= 1) return 4;
  if (s1 >= 1 && s2 >= 1 && (s3 >= 1 || s1 + s2 + s3 >= 4)) return 3;
  if (s1 >= 2 || (s1 >= 1 && s2 >= 1)) return 2;
  return 1;
}

export function applyLangPlacementStage(
  lang: LangCode,
  unlockedStage: 1 | 2 | 3 | 4,
  priorUnitStepKeys: string[],
): LangProgressStore {
  const st = loadLangProgress(lang);
  const set = new Set(st.completedSteps);
  for (const k of priorUnitStepKeys) set.add(k);
  st.completedSteps = Array.from(set);
  // Cho phép cập nhật hai chiều (cả nâng và hạ khi thi lại xếp cấp) kèm mốc thời gian (DT2-057)
  st.placedStage = unlockedStage;
  st.placedStageUpdatedAt = new Date().toISOString();
  st.lastActiveStage = unlockedStage;
  saveLangProgress(lang, st);
  return st;
}

// =========================================================================
// ĐỒNG BỘ ĐÁM MÂY HAI CHIỀU CHO TIẾNG ANH & TIẾNG NHẬT (`progressBackup.ts`)
// =========================================================================
function unionStrings(a: string[] = [], b: string[] = []): string[] {
  return Array.from(new Set([...a, ...b]));
}

function unionNumbers(a: number[] = [], b: number[] = []): number[] {
  return Array.from(new Set([...a, ...b])).sort((x, y) => x - y);
}

function mergeOneLangStore(a?: LangProgressStore, b?: LangProgressStore): LangProgressStore {
  const sa = a ?? emptyStore();
  const sb = b ?? emptyStore();
  const mistakeMap = new Map<string, LangMistakeEntry>();
  for (const m of [...sb.mistakes, ...sa.mistakes]) {
    if (!m || typeof m.id !== 'string') continue;
    const prev = mistakeMap.get(m.id);
    if (!prev) {
      mistakeMap.set(m.id, { ...m });
    } else {
      const newer = (m.updatedAt ?? '') >= (prev.updatedAt ?? '') ? m : prev;
      const mergedTs = Array.from(new Set([...(prev.missTimestamps ?? []), ...(m.missTimestamps ?? [])]))
        .sort()
        .slice(-10);
      const mergedDates = Array.from(new Set([...(prev.sessionDates ?? []), ...(m.sessionDates ?? [])]))
        .sort()
        .slice(-10);
      mistakeMap.set(m.id, {
        ...newer,
        misses: Math.max(prev.misses, m.misses),
        missTimestamps: mergedTs.length > 0 ? mergedTs : undefined,
        sessionDates: mergedDates.length > 0 ? mergedDates : undefined,
      });
    }
  }
  // placedStage gộp theo mốc thời gian mới nhất thắng (không chốt 1 chiều bằng Math.max — DT2-057)
  let placedStage: 1 | 2 | 3 | 4 | undefined;
  let placedStageUpdatedAt: string | undefined;
  const tsA = sa.placedStageUpdatedAt ?? '';
  const tsB = sb.placedStageUpdatedAt ?? '';
  if (tsA && tsB) {
    if (tsA >= tsB) {
      placedStage = sa.placedStage;
      placedStageUpdatedAt = tsA;
    } else {
      placedStage = sb.placedStage;
      placedStageUpdatedAt = tsB;
    }
  } else if (tsA) {
    placedStage = sa.placedStage;
    placedStageUpdatedAt = tsA;
  } else if (tsB) {
    placedStage = sb.placedStage;
    placedStageUpdatedAt = tsB;
  } else {
    placedStage = sa.placedStage ?? sb.placedStage;
  }

  return {
    completedSteps: unionStrings(sa.completedSteps, sb.completedSteps),
    legendaryUnits: unionNumbers(sa.legendaryUnits, sb.legendaryUnits),
    claimedChests: unionNumbers(sa.claimedChests, sb.claimedChests),
    masteredSymbols: unionStrings(sa.masteredSymbols, sb.masteredSymbols),
    mistakes: sortAndCapLangMistakes(Array.from(mistakeMap.values()), MAX_LANG_MISTAKES),
    matchBestScore: Math.max(sa.matchBestScore ?? 0, sb.matchBestScore ?? 0),
    placedStage,
    placedStageUpdatedAt,
    lastActiveStage: sa.lastActiveStage ?? sb.lastActiveStage,
  };
}

export function exportMultiLangCloudSnapshot(): MultiLangCloudSnapshot {
  return {
    en: loadLangProgress('en'),
    ja: loadLangProgress('ja'),
  };
}

export function importMultiLangCloudSnapshot(snap?: MultiLangCloudSnapshot, opts?: { replace?: boolean }): void {
  if (opts?.replace) {
    // Cụm K (97): Khi thay thế toàn bộ (chuyển hồ sơ con / phục hồi bản sạch), luôn đặt sạch cả EN & JA để không rò tiến độ chéo
    saveLangProgress('en', snap?.en ?? emptyStore());
    saveLangProgress('ja', snap?.ja ?? emptyStore());
    return;
  }
  if (!snap) return;
  if (snap.en) saveLangProgress('en', mergeOneLangStore(loadLangProgress('en'), snap.en));
  if (snap.ja) saveLangProgress('ja', mergeOneLangStore(loadLangProgress('ja'), snap.ja));
}

export function mergeMultiLangCloudSnapshots(
  a?: MultiLangCloudSnapshot,
  b?: MultiLangCloudSnapshot,
): MultiLangCloudSnapshot {
  return {
    en: mergeOneLangStore(a?.en, b?.en),
    ja: mergeOneLangStore(a?.ja, b?.ja),
  };
}

// =========================================================================
// 3 NHIỆM VỤ HỌC MỖI NGÀY CHUẨN DUOLINGO (DAILY QUESTS — CHUNG CẢ 3 TRƯỜNG)
// Đồng bộ theo tài khoản qua LangCloudBackup + khóa ngày theo Trusted Clock (DT2-069, DT2-070)
// =========================================================================
const DAILY_QUESTS_KEY = 'yubao-academy-daily-quests-v1';
const VALID_QUEST_IDS = new Set<DailyQuestId>(['xp', 'lesson', 'mastery']);
const MAX_QUEST_HISTORY_DAYS = 7;

export type DailyQuestId = 'xp' | 'lesson' | 'mastery';

export interface DailyQuestDayProgress {
  lessonsDone: number;
  highAccCount: number;
  symbolsPracticed: number;
  xpEarned?: number;
}

export interface DailyQuestCloudSnapshot {
  date: string;
  lessonsDone: number;
  highAccCount: number;
  symbolsPracticed: number;
  xpEarned?: number;
  claimedIds: DailyQuestId[];
  /** Bản đồ nhiệm vụ đã nhận thưởng theo từng ngày YYYY-MM-DD (giữ tối đa 7 ngày gần nhất, gộp union khi sync — DT2-069). */
  claimedByDate?: Record<string, DailyQuestId[]>;
  /** Tiến độ theo từng ngày YYYY-MM-DD để không mất tiến độ khi đồng bộ đa thiết bị. */
  progressByDate?: Record<string, DailyQuestDayProgress>;
}

interface DailyQuestState extends DailyQuestCloudSnapshot {
  claimedByDate: Record<string, DailyQuestId[]>;
  progressByDate: Record<string, DailyQuestDayProgress>;
}

export interface DailyQuestView {
  id: DailyQuestId;
  titleVi: string;
  current: number;
  target: number;
  rewardXu: number;
  completed: boolean;
  claimed: boolean;
}

function sanitizeQuestIdList(raw: unknown): DailyQuestId[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<DailyQuestId>();
  for (const x of raw) {
    if (typeof x === 'string' && VALID_QUEST_IDS.has(x as DailyQuestId)) {
      out.add(x as DailyQuestId);
    }
  }
  return Array.from(out);
}

function pruneRecentDateMap<T>(map: Record<string, T>, maxDays = MAX_QUEST_HISTORY_DAYS): Record<string, T> {
  const keys = Object.keys(map)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort()
    .slice(-maxDays);
  const out: Record<string, T> = {};
  for (const k of keys) {
    out[k] = map[k];
  }
  return out;
}

function normalizeDailyQuestState(parsed: Partial<DailyQuestCloudSnapshot> | null | undefined, today: string): DailyQuestState {
  const claimedByDate: Record<string, DailyQuestId[]> = {};
  const progressByDate: Record<string, DailyQuestDayProgress> = {};

  if (parsed?.claimedByDate && typeof parsed.claimedByDate === 'object') {
    for (const [d, ids] of Object.entries(parsed.claimedByDate)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const clean = sanitizeQuestIdList(ids);
      if (clean.length > 0) claimedByDate[d] = clean;
    }
  }

  if (parsed?.progressByDate && typeof parsed.progressByDate === 'object') {
    for (const [d, p] of Object.entries(parsed.progressByDate)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !p || typeof p !== 'object') continue;
      progressByDate[d] = {
        lessonsDone: Math.max(0, Math.round(Number(p.lessonsDone ?? 0) || 0)),
        highAccCount: Math.max(0, Math.round(Number(p.highAccCount ?? 0) || 0)),
        symbolsPracticed: Math.max(0, Math.round(Number(p.symbolsPracticed ?? 0) || 0)),
        xpEarned: Math.max(0, Math.round(Number(p.xpEarned ?? 0) || 0)),
      };
    }
  }

  // Tương thích bản ghi cũ chỉ có trường phẳng `date` + `claimedIds`
  if (typeof parsed?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)) {
    const legacyClaimed = sanitizeQuestIdList(parsed.claimedIds);
    if (legacyClaimed.length > 0) {
      claimedByDate[parsed.date] = Array.from(new Set([...(claimedByDate[parsed.date] ?? []), ...legacyClaimed]));
    }
    const prevP = progressByDate[parsed.date];
    progressByDate[parsed.date] = {
      lessonsDone: Math.max(prevP?.lessonsDone ?? 0, Math.max(0, Math.round(Number(parsed.lessonsDone ?? 0) || 0))),
      highAccCount: Math.max(prevP?.highAccCount ?? 0, Math.max(0, Math.round(Number(parsed.highAccCount ?? 0) || 0))),
      symbolsPracticed: Math.max(prevP?.symbolsPracticed ?? 0, Math.max(0, Math.round(Number(parsed.symbolsPracticed ?? 0) || 0))),
      xpEarned: Math.max(prevP?.xpEarned ?? 0, Math.max(0, Math.round(Number(parsed.xpEarned ?? 0) || 0))),
    };
  }

  // Không bao giờ lùi ngày hiệu lực về trước ngày mới nhất đã ghi nhận (chống lùi đồng hồ reset quest — DT2-069)
  const knownDates = [...Object.keys(claimedByDate), ...Object.keys(progressByDate)].sort();
  const latestRecorded = knownDates.length > 0 ? knownDates[knownDates.length - 1] : '';
  const effectiveDate = latestRecorded > today ? latestRecorded : today;

  const todayProgress = progressByDate[effectiveDate] ?? { lessonsDone: 0, highAccCount: 0, symbolsPracticed: 0, xpEarned: 0 };
  const todayClaimed = claimedByDate[effectiveDate] ?? [];

  return {
    date: effectiveDate,
    lessonsDone: todayProgress.lessonsDone,
    highAccCount: todayProgress.highAccCount,
    symbolsPracticed: todayProgress.symbolsPracticed,
    xpEarned: todayProgress.xpEarned ?? 0,
    claimedIds: [...todayClaimed],
    claimedByDate: pruneRecentDateMap(claimedByDate),
    progressByDate: pruneRecentDateMap(progressByDate),
  };
}

function loadDailyQuestState(): DailyQuestState {
  const today = getTrustedIsoDate();
  try {
    const raw = safeScopedGetItem(DAILY_QUESTS_KEY);
    if (!raw) return normalizeDailyQuestState(null, today);
    const parsed = JSON.parse(raw) as Partial<DailyQuestCloudSnapshot>;
    return normalizeDailyQuestState(parsed, today);
  } catch {
    return normalizeDailyQuestState(null, today);
  }
}

function saveDailyQuestState(st: DailyQuestState): boolean {
  const synced: DailyQuestState = {
    ...st,
    claimedByDate: pruneRecentDateMap({
      ...st.claimedByDate,
      ...(st.claimedIds.length > 0 ? { [st.date]: sanitizeQuestIdList(st.claimedIds) } : {}),
    }),
    progressByDate: pruneRecentDateMap({
      ...st.progressByDate,
      [st.date]: {
        lessonsDone: st.lessonsDone,
        highAccCount: st.highAccCount,
        symbolsPracticed: st.symbolsPracticed,
        xpEarned: st.xpEarned ?? 0,
      },
    }),
  };
  return safeScopedSetItem(DAILY_QUESTS_KEY, JSON.stringify(synced), 'langProgressStore:saveDailyQuestState');
}

export function exportDailyQuestCloudSnapshot(): DailyQuestCloudSnapshot {
  const st = loadDailyQuestState();
  return {
    date: st.date,
    lessonsDone: st.lessonsDone,
    highAccCount: st.highAccCount,
    symbolsPracticed: st.symbolsPracticed,
    xpEarned: st.xpEarned ?? 0,
    claimedIds: [...st.claimedIds],
    claimedByDate: { ...st.claimedByDate },
    progressByDate: { ...st.progressByDate },
  };
}

export function mergeDailyQuestCloudSnapshots(
  a?: Partial<DailyQuestCloudSnapshot> | null,
  b?: Partial<DailyQuestCloudSnapshot> | null,
): DailyQuestCloudSnapshot {
  const today = getTrustedIsoDate();
  const sa = normalizeDailyQuestState(a, today);
  const sb = normalizeDailyQuestState(b, today);

  const claimedByDate: Record<string, DailyQuestId[]> = {};
  const allClaimDates = new Set([...Object.keys(sa.claimedByDate), ...Object.keys(sb.claimedByDate)]);
  for (const d of allClaimDates) {
    const merged = Array.from(new Set([...(sa.claimedByDate[d] ?? []), ...(sb.claimedByDate[d] ?? [])]));
    if (merged.length > 0) claimedByDate[d] = merged;
  }

  const progressByDate: Record<string, DailyQuestDayProgress> = {};
  const allProgDates = new Set([...Object.keys(sa.progressByDate), ...Object.keys(sb.progressByDate)]);
  for (const d of allProgDates) {
    const pa = sa.progressByDate[d];
    const pb = sb.progressByDate[d];
    progressByDate[d] = {
      lessonsDone: Math.max(pa?.lessonsDone ?? 0, pb?.lessonsDone ?? 0),
      highAccCount: Math.max(pa?.highAccCount ?? 0, pb?.highAccCount ?? 0),
      symbolsPracticed: Math.max(pa?.symbolsPracticed ?? 0, pb?.symbolsPracticed ?? 0),
      xpEarned: Math.max(pa?.xpEarned ?? 0, pb?.xpEarned ?? 0),
    };
  }

  return normalizeDailyQuestState(
    {
      date: sa.date >= sb.date ? sa.date : sb.date,
      claimedByDate,
      progressByDate,
    },
    today,
  );
}

export function importDailyQuestCloudSnapshot(
  snap?: Partial<DailyQuestCloudSnapshot> | null,
  opts?: { replace?: boolean },
): void {
  if (!snap || typeof snap !== 'object') return;
  const today = getTrustedIsoDate();
  const next = opts?.replace
    ? normalizeDailyQuestState(snap, today)
    : normalizeDailyQuestState(mergeDailyQuestCloudSnapshots(exportDailyQuestCloudSnapshot(), snap), today);
  saveDailyQuestState(next);
}

export function recordDailyQuestProgress(delta: { lessons?: number; highAcc?: number; symbols?: number; xp?: number }): void {
  const st = loadDailyQuestState();
  st.lessonsDone += Math.max(0, Math.round(delta.lessons ?? 0));
  st.highAccCount += Math.max(0, Math.round(delta.highAcc ?? 0));
  st.symbolsPracticed += Math.max(0, Math.round(delta.symbols ?? 0));
  st.xpEarned = (st.xpEarned ?? 0) + Math.max(0, Math.round(delta.xp ?? 0));
  saveDailyQuestState(st);
}

export const DAILY_QUEST_REWARDS: Record<DailyQuestId, number> = {
  xp: 10,
  lesson: 15,
  mastery: 15,
};

export function getDailyAcademyQuests(todayXp: number, dailyGoalXp: number): DailyQuestView[] {
  const st = loadDailyQuestState();
  const xpTarget = Math.max(30, dailyGoalXp);
  return [
    {
      id: 'xp',
      titleVi: `Kiếm ${xpTarget} XP hôm nay`,
      current: Math.min(xpTarget, todayXp),
      target: xpTarget,
      rewardXu: DAILY_QUEST_REWARDS.xp,
      completed: todayXp >= xpTarget,
      claimed: st.claimedIds.includes('xp'),
    },
    {
      id: 'lesson',
      titleVi: 'Hoàn thành 2 bài học (bất kỳ trường nào)',
      current: Math.min(2, st.lessonsDone),
      target: 2,
      rewardXu: DAILY_QUEST_REWARDS.lesson,
      completed: st.lessonsDone >= 2,
      claimed: st.claimedIds.includes('lesson'),
    },
    {
      id: 'mastery',
      titleVi: 'Đạt ≥ 90% chính xác hoặc luyện 3 âm/chữ',
      current: Math.min(3, Math.max(st.highAccCount >= 1 ? 3 : 0, st.symbolsPracticed)),
      target: 3,
      rewardXu: DAILY_QUEST_REWARDS.mastery,
      completed: st.highAccCount >= 1 || st.symbolsPracticed >= 3,
      claimed: st.claimedIds.includes('mastery'),
    },
  ];
}

export function markDailyQuestClaimed(
  id: DailyQuestId,
  eligibility?: { todayXp: number; dailyGoalXp?: number },
): boolean {
  const st = loadDailyQuestState();
  if (st.claimedIds.includes(id)) return false;
  // Cụm G (43): Chặn cứng nhận Ngọc khi điều kiện nhiệm vụ thực tế chưa đạt!
  if (id === 'xp') {
    const effectiveXp = eligibility ? eligibility.todayXp : (st.xpEarned ?? 0);
    const targetXp = Math.max(30, eligibility?.dailyGoalXp ?? 30);
    if (effectiveXp < targetXp) return false;
  } else if (id === 'lesson') {
    if (st.lessonsDone < 2) return false;
  } else if (id === 'mastery') {
    if (st.highAccCount < 1 && st.symbolsPracticed < 3) return false;
  }
  st.claimedIds.push(id);
  saveDailyQuestState(st);
  return true;
}

/** Tạo lịch chuỗi 7 ngày gần nhất (T2..CN) hiển thị trực quan trên cột phải (theo đồng hồ tin cậy — DT2-070). */
export function buildSevenDayStreakCalendar(activeDates: string[], frozenDates: string[] = []): {
  dayLabel: string;
  dateKey: string;
  status: 'active' | 'frozen' | 'today' | 'empty';
}[] {
  const activeSet = new Set(activeDates);
  const frozenSet = new Set(frozenDates);
  const todayIso = getTrustedIsoDate();
  const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const out: { dayLabel: string; dateKey: string; status: 'active' | 'frozen' | 'today' | 'empty' }[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const key = shiftIsoDate(todayIso, -offset);
    const parts = key.split('-').map(Number);
    const dow = new Date(Date.UTC(parts[0], (parts[1] ?? 1) - 1, parts[2] ?? 1)).getUTCDay();
    const status = activeSet.has(key)
      ? 'active'
      : frozenSet.has(key)
        ? 'frozen'
        : offset === 0
          ? 'today'
          : 'empty';
    out.push({ dayLabel: labels[dow], dateKey: key, status });
  }
  return out;
}
