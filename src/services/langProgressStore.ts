/**
 * Kho lưu trữ tiến độ siêu nhẹ cho Trường Anh Ngữ & Trường Nhật Ngữ + 3 Nhiệm Vụ Ngày (Daily Quests)
 * + Đồng bộ đa thiết bị (`progressBackup.ts`).
 * - Tuyệt đối KHÔNG import dữ liệu khóa học nặng vào đây để giữ bundle chính nhẹ tối đa!
 */

import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { DistractorRelationTag } from './distractorDiagnostics';
import { safeStorageGetItem, safeStorageRemoveItem, safeStorageSetItem } from './storageGuard';

export interface LangMistakeEntry {
  id: string;
  unitId: number;
  text: string;
  reading?: string;
  phonetic: string;
  meaningVi: string;
  misses: number;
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

export function loadLangProgress(lang: LangCode): LangProgressStore {
  try {
    const raw = safeStorageGetItem(storeKey(lang));
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LangProgressStore>;
    return {
      completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps : [],
      legendaryUnits: Array.isArray(parsed.legendaryUnits) ? parsed.legendaryUnits : [],
      claimedChests: Array.isArray(parsed.claimedChests) ? parsed.claimedChests : [],
      masteredSymbols: Array.isArray(parsed.masteredSymbols) ? parsed.masteredSymbols : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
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
  return safeStorageSetItem(storeKey(lang), JSON.stringify(data), `langProgressStore:saveLangProgress(${lang})`);
}

export function clearLangLocalData(): void {
  safeStorageRemoveItem(storeKey('en'), 'langProgressStore:clear(en)');
  safeStorageRemoveItem(storeKey('ja'), 'langProgressStore:clear(ja)');
  safeStorageRemoveItem(DAILY_QUESTS_KEY, 'langProgressStore:clear(dailyQuests)');
}

export function markLangStepDone(lang: LangCode, stepKey: string): void {
  const st = loadLangProgress(lang);
  if (!st.completedSteps.includes(stepKey)) {
    st.completedSteps.push(stepKey);
    saveLangProgress(lang, st);
  }
  recordDailyQuestProgress({ lessons: 1 });
}

export function markLangLegendaryDone(lang: LangCode, unitId: number): void {
  const st = loadLangProgress(lang);
  if (!st.legendaryUnits.includes(unitId)) {
    st.legendaryUnits.push(unitId);
    saveLangProgress(lang, st);
  }
  recordDailyQuestProgress({ lessons: 1, highAcc: 1 });
}

export function markLangChestClaimed(lang: LangCode, unitId: number): void {
  const st = loadLangProgress(lang);
  if (!st.claimedChests.includes(unitId)) {
    st.claimedChests.push(unitId);
    saveLangProgress(lang, st);
  }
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
  const diagKey = diag?.diagCode || diag?.diagTag;
  const existing = st.mistakes.find((m) => m.id === word.id);
  if (existing) {
    existing.misses += 1;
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
      lastDiagTag: diag?.diagTag,
      lastDiagCode: diag?.diagCode,
      lastChosenValue: diag?.chosenValue,
      diagCounts: diagKey ? { [diagKey]: 1 } : undefined,
    });
  }
  st.mistakes = st.mistakes.slice(0, 60);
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
    const prev = mistakeMap.get(m.id);
    if (!prev || m.misses > prev.misses) mistakeMap.set(m.id, m);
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
    mistakes: Array.from(mistakeMap.values()).slice(0, 60),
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
  if (!snap) return;
  if (opts?.replace) {
    if (snap.en) saveLangProgress('en', snap.en);
    if (snap.ja) saveLangProgress('ja', snap.ja);
    return;
  }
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
// =========================================================================
const DAILY_QUESTS_KEY = 'yubao-academy-daily-quests-v1';

interface DailyQuestState {
  date: string;
  lessonsDone: number;
  highAccCount: number;
  symbolsPracticed: number;
  claimedIds: string[];
}

export interface DailyQuestView {
  id: 'xp' | 'lesson' | 'mastery';
  titleVi: string;
  current: number;
  target: number;
  rewardXu: number;
  completed: boolean;
  claimed: boolean;
}

function todayKeyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadDailyQuestState(): DailyQuestState {
  const today = todayKeyLocal();
  try {
    const raw = safeStorageGetItem(DAILY_QUESTS_KEY);
    if (!raw) return { date: today, lessonsDone: 0, highAccCount: 0, symbolsPracticed: 0, claimedIds: [] };
    const parsed = JSON.parse(raw) as Partial<DailyQuestState>;
    if (parsed.date !== today) {
      return { date: today, lessonsDone: 0, highAccCount: 0, symbolsPracticed: 0, claimedIds: [] };
    }
    return {
      date: today,
      lessonsDone: Number(parsed.lessonsDone ?? 0),
      highAccCount: Number(parsed.highAccCount ?? 0),
      symbolsPracticed: Number(parsed.symbolsPracticed ?? 0),
      claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
    };
  } catch {
    return { date: today, lessonsDone: 0, highAccCount: 0, symbolsPracticed: 0, claimedIds: [] };
  }
}

function saveDailyQuestState(st: DailyQuestState): boolean {
  return safeStorageSetItem(DAILY_QUESTS_KEY, JSON.stringify(st), 'langProgressStore:saveDailyQuestState');
}

export function recordDailyQuestProgress(delta: { lessons?: number; highAcc?: number; symbols?: number }): void {
  const st = loadDailyQuestState();
  st.lessonsDone += delta.lessons ?? 0;
  st.highAccCount += delta.highAcc ?? 0;
  st.symbolsPracticed += delta.symbols ?? 0;
  saveDailyQuestState(st);
}

export function getDailyAcademyQuests(todayXp: number, dailyGoalXp: number): DailyQuestView[] {
  const st = loadDailyQuestState();
  const xpTarget = Math.max(30, dailyGoalXp);
  return [
    {
      id: 'xp',
      titleVi: `Kiếm ${xpTarget} XP hôm nay`,
      current: Math.min(xpTarget, todayXp),
      target: xpTarget,
      rewardXu: 20,
      completed: todayXp >= xpTarget,
      claimed: st.claimedIds.includes('xp'),
    },
    {
      id: 'lesson',
      titleVi: 'Hoàn thành 2 bài học (bất kỳ trường nào)',
      current: Math.min(2, st.lessonsDone),
      target: 2,
      rewardXu: 25,
      completed: st.lessonsDone >= 2,
      claimed: st.claimedIds.includes('lesson'),
    },
    {
      id: 'mastery',
      titleVi: 'Đạt ≥ 90% chính xác hoặc luyện 3 âm/chữ',
      current: Math.min(3, Math.max(st.highAccCount >= 1 ? 3 : 0, st.symbolsPracticed)),
      target: 3,
      rewardXu: 25,
      completed: st.highAccCount >= 1 || st.symbolsPracticed >= 3,
      claimed: st.claimedIds.includes('mastery'),
    },
  ];
}

export function markDailyQuestClaimed(id: 'xp' | 'lesson' | 'mastery'): boolean {
  const st = loadDailyQuestState();
  if (st.claimedIds.includes(id)) return false;
  st.claimedIds.push(id);
  saveDailyQuestState(st);
  return true;
}

/** Tạo lịch chuỗi 7 ngày gần nhất (T2..CN) hiển thị trực quan trên cột phải. */
export function buildSevenDayStreakCalendar(activeDates: string[], frozenDates: string[] = []): {
  dayLabel: string;
  dateKey: string;
  status: 'active' | 'frozen' | 'today' | 'empty';
}[] {
  const activeSet = new Set(activeDates);
  const frozenSet = new Set(frozenDates);
  const today = new Date();
  const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const out: { dayLabel: string; dateKey: string; status: 'active' | 'frozen' | 'today' | 'empty' }[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const status = activeSet.has(key)
      ? 'active'
      : frozenSet.has(key)
        ? 'frozen'
        : offset === 0
          ? 'today'
          : 'empty';
    out.push({ dayLabel: labels[d.getDay()], dateKey: key, status });
  }
  return out;
}
