import type { DistractorRelationTag } from './distractorDiagnostics';
import {
  emitProgressMutated,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
} from './storageGuard';
import { clampFutureDeadlineMs, getTrustedIsoDate, getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export const MAX_XP_BOOST_MINUTES = 30;
const MAX_XP_BOOST_MS = MAX_XP_BOOST_MINUTES * 60_000;
const DUO_BOOST_DAILY_FREE_BASE = 'yubao-duo-boost-free-date-v1';
const MIN_DISTINCT_SESSION_GAP_MS = 30 * 60_000; // 30 phút giữa 2 lần sai tính là 2 buổi khác nhau (DT2-079)

export interface MistakeItem {
  id: string;
  topicId: number;
  stage: number;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  audio?: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleVi?: string;
  misses: number;
  streakCorrect: number;
  updatedAt: string;
  /** Thẻ chẩn đoán gần nhất của đáp án nhiễu người học chọn nhầm (YL-004). */
  lastDiagTag?: DistractorRelationTag;
  /** Mã lỗi 4 tầng gần nhất (vd `zh.listen.tone.3->2`). */
  lastDiagCode?: string;
  /** Bộ đếm tích lũy theo mã lỗi chẩn đoán (dùng cho bot theo dõi lỗi YL-145). */
  diagCounts?: Record<string, number>;
  lastChosenValue?: string;
  /** Lịch sử các mốc thời gian mắc lỗi (tối đa 10 mốc gần nhất) để tính ngưỡng "3 lần sai qua 2 buổi" (DT2-079). */
  missTimestamps?: string[];
  /** Các ngày tin cậy YYYY-MM-DD đã mắc lỗi. */
  sessionDates?: string[];
}

export interface MatchMadnessRecord {
  bestScore: number;
  bestPairs: number;
  totalRuns: number;
  updatedAt: string;
}

export interface DuoCloudSnapshot {
  /** Phiên bản cấu trúc snapshot ZH để đối chiếu khi nhập sao lưu (DT2-078). */
  version?: number;
  /** Mốc thời gian xuất/cập nhật snapshot ZH (DT2-078). */
  updatedAt?: string;
  mistakes: MistakeItem[];
  matchBest: MatchMadnessRecord;
  completedUnitIds: number[];
  completedNodeKeys: string[];
  legendaryUnitKeys: string[];
  masteredHanzi: string[];
  completedRadicals: string[];
  claimedChests: string[];
  xpBoostUntil?: string;
}

const MISTAKE_STORAGE_BASE = 'yubao-mistake-bank-v1';
const MATCH_BEST_BASE = 'yubao-match-madness-best-v1';
const DUO_UNITS_BASE = 'yubao-duo-units-done-v1';
const DUO_NODES_BASE = 'yubao-duo-nodes-done-v1';
const DUO_LEGENDARY_BASE = 'yubao-duo-legendary-v1';
const DUO_HANZI_BASE = 'yubao-duo-hanzi-v1';
const DUO_RADICALS_BASE = 'yubao-duo-radicals-v1';
const DUO_CHESTS_BASE = 'yubao-duo-chests-v1';
const DUO_BOOST_BASE = 'yubao-duo-xp-boost-v1';
const MAX_MISTAKES = 80;

function mistakeKey(): string {
  return MISTAKE_STORAGE_BASE;
}

function matchBestKey(): string {
  return MATCH_BEST_BASE;
}

function duoUnitsKey(): string {
  return DUO_UNITS_BASE;
}

/** Chặn các bản ghi ghi chú tổng hợp từ AI (vd "Phát âm / Thanh điệu") không phải từ vựng Hán tự làm hỏng Phòng Sửa Lỗi & mất âm. */
export function isValidZhVocabMistake(item: Pick<MistakeItem, 'id' | 'hanzi' | 'meaningVi'> | null | undefined): boolean {
  if (!item || typeof item.id !== 'string' || typeof item.hanzi !== 'string') return false;
  const h = item.hanzi.trim();
  if (!h || !/[\u4e00-\u9fff]/.test(h)) return false;
  if (item.meaningVi === 'Ghi chú sửa phát âm từ Yubao') return false;
  return true;
}

/** Sắp xếp ưu tiên chẩn đoán thống nhất (số lần sai giảm dần -> độ mới giảm dần) rồi cắt trần (DT2-079). */
export function sortAndCapZhMistakes(items: MistakeItem[], cap = MAX_MISTAKES): MistakeItem[] {
  return [...items]
    .filter((x): x is MistakeItem => isValidZhVocabMistake(x))
    .sort((a, b) => (b.misses - a.misses) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    .slice(0, cap);
}

/** Đếm số buổi học phân biệt từ danh sách mốc thời gian/ngày mắc lỗi (DT2-079). */
export function countDistinctErrorSessions(missTimestamps?: string[], sessionDates?: string[]): number {
  const dateCount = new Set((sessionDates ?? []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).size;
  const times = (missTimestamps ?? [])
    .map((t) => Date.parse(t))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);
  let sessionCount = 0;
  let lastMs = -Infinity;
  for (const ms of times) {
    if (ms - lastMs >= MIN_DISTINCT_SESSION_GAP_MS) {
      sessionCount += 1;
      lastMs = ms;
    }
  }
  return Math.max(dateCount, sessionCount);
}

/** Ngưỡng chẩn đoán chính thức: "≥ 3 lần sai qua ≥ 2 buổi học khác nhau" (DT2-079). */
export function isConfirmedZhDiagnosticMistake(item: Pick<MistakeItem, 'misses' | 'missTimestamps' | 'sessionDates'>): boolean {
  return item.misses >= 3 && countDistinctErrorSessions(item.missTimestamps, item.sessionDates) >= 2;
}

export function listMistakes(): MistakeItem[] {
  try {
    const raw = safeScopedGetItem(mistakeKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortAndCapZhMistakes(parsed, MAX_MISTAKES);
  } catch {
    return [];
  }
}

function saveMistakes(items: MistakeItem[]): boolean {
  const capped = sortAndCapZhMistakes(items, MAX_MISTAKES);
  return safeScopedSetItem(mistakeKey(), JSON.stringify(capped), 'mistakeBank:saveMistakes');
}

export function recordMistake(input: {
  id: string;
  topicId?: number;
  stage?: number;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  audio?: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleVi?: string;
  diagTag?: DistractorRelationTag;
  diagCode?: string;
  chosenValue?: string;
  /** Sai vì từ/nhiễu chưa dạy -> KHÔNG tính lỗi người học (YL-001 / YL-004). */
  untaught?: boolean;
}): MistakeItem[] {
  // Luật bất biến: sai "chưa dạy" không bao giờ tính là lỗi người học
  if (input.untaught || input.diagTag === 'untaught-distractor') {
    return listMistakes();
  }
  const cleanHanzi = input.hanzi.trim();
  if (!cleanHanzi || !/[\u4e00-\u9fff]/.test(cleanHanzi) || input.meaningVi === 'Ghi chú sửa phát âm từ Yubao') {
    return listMistakes();
  }
  const list = listMistakes();
  const key = input.id || cleanHanzi;
  const now = getTrustedNowIso();
  const today = getTrustedIsoDate();
  const diagKey = input.diagCode || input.diagTag;
  const existing = list.find((m) => m.id === key || m.hanzi === cleanHanzi);
  if (existing) {
    existing.misses += 1;
    existing.streakCorrect = 0;
    existing.updatedAt = now;
    existing.missTimestamps = [...(existing.missTimestamps ?? []), now].slice(-10);
    existing.sessionDates = Array.from(new Set([...(existing.sessionDates ?? []), today])).slice(-10);
    if (input.pinyin) existing.pinyin = input.pinyin;
    if (input.meaningVi) existing.meaningVi = input.meaningVi;
    if (input.audio) existing.audio = input.audio;
    if (input.exampleHanzi) existing.exampleHanzi = input.exampleHanzi;
    if (input.examplePinyin) existing.examplePinyin = input.examplePinyin;
    if (input.exampleVi) existing.exampleVi = input.exampleVi;
    if (input.diagTag) existing.lastDiagTag = input.diagTag;
    if (input.diagCode) existing.lastDiagCode = input.diagCode;
    if (input.chosenValue) existing.lastChosenValue = input.chosenValue;
    if (diagKey) {
      existing.diagCounts = { ...(existing.diagCounts ?? {}), [diagKey]: (existing.diagCounts?.[diagKey] ?? 0) + 1 };
    }
  } else {
    list.unshift({
      id: key,
      topicId: input.topicId ?? 1,
      stage: input.stage ?? 1,
      hanzi: cleanHanzi,
      pinyin: input.pinyin,
      meaningVi: input.meaningVi,
      audio: input.audio,
      exampleHanzi: input.exampleHanzi,
      examplePinyin: input.examplePinyin,
      exampleVi: input.exampleVi,
      misses: 1,
      streakCorrect: 0,
      updatedAt: now,
      missTimestamps: [now],
      sessionDates: [today],
      lastDiagTag: input.diagTag,
      lastDiagCode: input.diagCode,
      lastChosenValue: input.chosenValue,
      diagCounts: diagKey ? { [diagKey]: 1 } : undefined,
    });
  }
  saveMistakes(list);
  return listMistakes();
}

/**
 * Đánh dấu kết quả ôn 1 lỗi sai (đồng bộ với FSRS — YL-050, YL-005):
 * - Nếu `seenAnswerRetry: true`: KHÔNG cộng `streakCorrect` và KHÔNG gỡ lỗi (người học đã thấy đáp án trước đó).
 * - Nếu `fsrsControlled: true`: không tự xóa theo luật "đúng 2 lần" tách rời FSRS — chỉ cập nhật thống kê,
 *   việc gỡ thẻ khỏi góc nhìn lỗi sai do `syncMistakeViewWithFsrs` (FSRS quyết định khi hết đến hạn).
 */
export function markMistakePracticed(
  id: string,
  ok: boolean,
  opts?: { seenAnswerRetry?: boolean; fsrsControlled?: boolean },
): { resolved: boolean; remaining: number } {
  const list = listMistakes();
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return { resolved: false, remaining: list.length };
  if (opts?.seenAnswerRetry) {
    return { resolved: false, remaining: list.length };
  }
  const item = list[idx];
  item.updatedAt = getTrustedNowIso();
  if (ok) {
    item.streakCorrect += 1;
    if (!opts?.fsrsControlled && item.streakCorrect >= 2) {
      list.splice(idx, 1);
      saveMistakes(list);
      return { resolved: true, remaining: list.length };
    }
  } else {
    item.misses += 1;
    item.streakCorrect = 0;
  }
  saveMistakes(list);
  return { resolved: false, remaining: list.length };
}

/**
 * Đồng bộ góc nhìn `mistakeBank` theo lịch FSRS duy nhất (YL-050):
 * Khi FSRS xác nhận thẻ đã qua trạng thái ôn tập ổn định (hết tag `mistake` và `due > now`),
 * tự động gỡ mục đó khỏi danh sách view lỗi sai để không tồn tại 2 lịch ôn song song.
 */
export function syncMistakeViewWithFsrs(id: string, isStillMistake: boolean): { resolved: boolean; remaining: number } {
  const list = listMistakes();
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return { resolved: false, remaining: list.length };
  if (!isStillMistake) {
    list.splice(idx, 1);
    saveMistakes(list);
    return { resolved: true, remaining: list.length };
  }
  return { resolved: false, remaining: list.length };
}

export function getMistakeCount(): number {
  return listMistakes().length;
}

export function clearMistakes(): void {
  safeScopedRemoveItem(mistakeKey(), 'mistakeBank:clearMistakes');
}

export function clearDuoLocalData(): void {
  safeScopedRemoveItem(mistakeKey(), 'mistakeBank:clear(mistakes)');
  safeScopedRemoveItem(matchBestKey(), 'mistakeBank:clear(matchBest)');
  safeScopedRemoveItem(duoUnitsKey(), 'mistakeBank:clear(units)');
  safeScopedRemoveItem(DUO_NODES_BASE, 'mistakeBank:clear(nodes)');
  safeScopedRemoveItem(DUO_LEGENDARY_BASE, 'mistakeBank:clear(legendary)');
  safeScopedRemoveItem(DUO_HANZI_BASE, 'mistakeBank:clear(hanzi)');
  safeScopedRemoveItem(DUO_RADICALS_BASE, 'mistakeBank:clear(radicals)');
  safeScopedRemoveItem(DUO_CHESTS_BASE, 'mistakeBank:clear(chests)');
  safeScopedRemoveItem(DUO_BOOST_BASE, 'mistakeBank:clear(boost)');
  safeScopedRemoveItem(DUO_BOOST_DAILY_FREE_BASE, 'mistakeBank:clear(boostFreeDate)');
}

/** Alias cho các test UAT/tích hợp dọn sạch toàn bộ kho mistakeBank/Duo cục bộ. */
export function clearMistakeBankForTests(): void {
  clearDuoLocalData();
}

export function getMatchMadnessBest(): MatchMadnessRecord {
  try {
    const raw = safeScopedGetItem(matchBestKey());
    if (!raw) return { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' };
    const parsed = JSON.parse(raw) as Partial<MatchMadnessRecord>;
    return {
      bestScore: Number(parsed.bestScore ?? 0) || 0,
      bestPairs: Number(parsed.bestPairs ?? 0) || 0,
      totalRuns: Number(parsed.totalRuns ?? 0) || 0,
      updatedAt: String(parsed.updatedAt ?? ''),
    };
  } catch {
    return { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' };
  }
}

export function saveMatchMadnessRun(score: number, pairs: number): { record: MatchMadnessRecord; isNewBest: boolean } {
  const prev = getMatchMadnessBest();
  const isNewBest = score > prev.bestScore;
  const next: MatchMadnessRecord = {
    bestScore: Math.max(prev.bestScore, score),
    bestPairs: Math.max(prev.bestPairs, pairs),
    totalRuns: prev.totalRuns + 1,
    updatedAt: getTrustedNowIso(),
  };
  safeScopedSetItem(matchBestKey(), JSON.stringify(next), 'mistakeBank:saveMatchMadnessRun');
  return { record: next, isNewBest };
}

export function getDuoCompletedUnitIds(): number[] {
  try {
    const raw = safeScopedGetItem(duoUnitsKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  } catch {
    return [];
  }
}

export function markDuoUnitCompleted(topicId: number): number[] {
  const set = new Set(getDuoCompletedUnitIds());
  if (topicId > 0) set.add(topicId);
  const arr = Array.from(set).sort((a, b) => a - b);
  safeScopedSetItem(duoUnitsKey(), JSON.stringify(arr), 'mistakeBank:markDuoUnitCompleted');
  return arr;
}

function readStringList(baseKey: string): string[] {
  try {
    const raw = safeScopedGetItem(baseKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function addStringItem(baseKey: string, val: string): string[] {
  const prev = readStringList(baseKey);
  if (prev.includes(val)) return prev;
  const next = [...prev, val];
  safeScopedSetItem(baseKey, JSON.stringify(next), `mistakeBank:addStringItem(${baseKey})`);
  return next;
}

export function getDuoCompletedNodeKeys(): string[] {
  return readStringList(DUO_NODES_BASE);
}

export function markDuoNodeCompleted(nodeKey: string): string[] {
  const res = addStringItem(DUO_NODES_BASE, nodeKey);
  emitProgressMutated('duo:nodeCompleted');
  return res;
}

export function getDuoLegendaryKeys(): string[] {
  return readStringList(DUO_LEGENDARY_BASE);
}

export function markDuoLegendaryCompleted(unitKey: string): string[] {
  return addStringItem(DUO_LEGENDARY_BASE, unitKey);
}

export function getMasteredHanziList(): string[] {
  return readStringList(DUO_HANZI_BASE);
}

export function markHanziMastered(char: string): string[] {
  return addStringItem(DUO_HANZI_BASE, char);
}

export function getCompletedRadicals(): string[] {
  return readStringList(DUO_RADICALS_BASE);
}

export function markRadicalCompleted(radical: string): string[] {
  return addStringItem(DUO_RADICALS_BASE, radical);
}

export function getClaimedPathChests(): string[] {
  return readStringList(DUO_CHESTS_BASE);
}

export function markPathChestClaimed(chestKey: string): string[] {
  return addStringItem(DUO_CHESTS_BASE, chestKey);
}

/**
 * Kiểm tra tươi + đánh dấu nhận rương nguyên tử (chống nhận trùng từ tab thứ 2 / render cũ — DT2-073 H200/H201).
 * Trả về `true` duy nhất lần đầu tiên nhận rương đó.
 */
export function tryClaimPathChest(chestKey: string): boolean {
  const prev = readStringList(DUO_CHESTS_BASE);
  if (prev.includes(chestKey)) return false;
  safeScopedSetItem(DUO_CHESTS_BASE, JSON.stringify([...prev, chestKey]), 'mistakeBank:tryClaimPathChest');
  return true;
}

/**
 * Kích hoạt XP Boost ×2 trong `minutes` phút (mặc định 15 phút, trần cứng 30 phút theo đồng hồ tin cậy — DT2-070).
 * Với nguồn `legendary`: tối đa 1 lần thưởng miễn phí/ngày để chặn vòng lặp farm Boost (DT2-066 H150).
 */
export function activateXpBoost(
  minutes = 15,
  opts?: { source?: 'legendary' | 'shop' | 'manual' },
): string {
  const source = opts?.source ?? 'manual';
  const today = getTrustedIsoDate();
  if (source === 'legendary') {
    const lastFreeDate = safeScopedGetItem(DUO_BOOST_DAILY_FREE_BASE);
    if (lastFreeDate === today) {
      return safeScopedGetItem(DUO_BOOST_BASE) ?? '';
    }
    safeScopedSetItem(DUO_BOOST_DAILY_FREE_BASE, today, 'mistakeBank:activateXpBoost:freeDate');
  }
  const safeMin = Math.max(1, Math.min(MAX_XP_BOOST_MINUTES, Math.round(minutes)));
  const untilMs = getTrustedNowMs() + safeMin * 60_000;
  const until = new Date(untilMs).toISOString();
  safeScopedSetItem(DUO_BOOST_BASE, until, 'mistakeBank:activateXpBoost');
  return until;
}

export function canClaimDailyFreeBoost(): boolean {
  const today = getTrustedIsoDate();
  return safeScopedGetItem(DUO_BOOST_DAILY_FREE_BASE) !== today;
}

export function getXpBoostRemainingSec(): number {
  try {
    const raw = safeScopedGetItem(DUO_BOOST_BASE);
    if (!raw) return 0;
    const parsed = Date.parse(raw);
    const now = getTrustedNowMs();
    if (!Number.isFinite(parsed) || parsed <= now) return 0;
    // Chặn mốc tương lai giả (+3 ngày / chỉnh đồng hồ máy — DT2-070)
    const clamped = clampFutureDeadlineMs(parsed, MAX_XP_BOOST_MS);
    if (clamped <= now) return 0;
    if (clamped < parsed) {
      safeScopedSetItem(DUO_BOOST_BASE, new Date(clamped).toISOString(), 'mistakeBank:clampBoost');
    }
    return Math.ceil((clamped - now) / 1000);
  } catch {
    return 0;
  }
}

export function getXpBoostMultiplier(): number {
  return getXpBoostRemainingSec() > 0 ? 2 : 1;
}

export function exportDuoCloudSnapshot(): DuoCloudSnapshot {
  const xpBoostUntil = safeScopedGetItem(DUO_BOOST_BASE) ?? undefined;
  return {
    version: 2,
    updatedAt: getTrustedNowIso(),
    mistakes: listMistakes(),
    matchBest: getMatchMadnessBest(),
    completedUnitIds: getDuoCompletedUnitIds(),
    completedNodeKeys: getDuoCompletedNodeKeys(),
    legendaryUnitKeys: getDuoLegendaryKeys(),
    masteredHanzi: getMasteredHanziList(),
    completedRadicals: getCompletedRadicals(),
    claimedChests: getClaimedPathChests(),
    xpBoostUntil,
  };
}

/**
 * Áp bản chụp ZH vào máy cục bộ:
 * - Mặc định GỘP với trạng thái hiện tại trên máy (đối xứng với EN/JA `importMultiLangCloudSnapshot`,
 *   tránh ghi đè mất bài ZH vừa học trong cửa sổ sync — DT2-077).
 * - Chỉ ghi đè tuyệt đối khi truyền `{ replace: true }` (vd lúc chuyển tài khoản sau khi dọn sạch).
 */
export function importDuoCloudSnapshot(
  snap: Partial<DuoCloudSnapshot> | null | undefined,
  opts?: { replace?: boolean },
): void {
  if (!snap || typeof snap !== 'object') return;
  const effective = opts?.replace ? snap : mergeDuoCloudSnapshots(exportDuoCloudSnapshot(), snap);
  if (Array.isArray(effective.mistakes)) saveMistakes(effective.mistakes);
  if (effective.matchBest && typeof effective.matchBest.bestScore === 'number') {
    safeScopedSetItem(matchBestKey(), JSON.stringify(effective.matchBest), 'mistakeBank:import(matchBest)');
  }
  if (Array.isArray(effective.completedUnitIds)) {
    safeScopedSetItem(duoUnitsKey(), JSON.stringify(effective.completedUnitIds), 'mistakeBank:import(units)');
  }
  if (Array.isArray(effective.completedNodeKeys)) {
    safeScopedSetItem(DUO_NODES_BASE, JSON.stringify(effective.completedNodeKeys), 'mistakeBank:import(nodes)');
  }
  if (Array.isArray(effective.legendaryUnitKeys)) {
    safeScopedSetItem(DUO_LEGENDARY_BASE, JSON.stringify(effective.legendaryUnitKeys), 'mistakeBank:import(legendary)');
  }
  if (Array.isArray(effective.masteredHanzi)) {
    safeScopedSetItem(DUO_HANZI_BASE, JSON.stringify(effective.masteredHanzi), 'mistakeBank:import(hanzi)');
  }
  if (Array.isArray(effective.completedRadicals)) {
    safeScopedSetItem(DUO_RADICALS_BASE, JSON.stringify(effective.completedRadicals), 'mistakeBank:import(radicals)');
  }
  if (Array.isArray(effective.claimedChests)) {
    safeScopedSetItem(DUO_CHESTS_BASE, JSON.stringify(effective.claimedChests), 'mistakeBank:import(chests)');
  }
  if (typeof effective.xpBoostUntil === 'string') {
    safeScopedSetItem(DUO_BOOST_BASE, effective.xpBoostUntil, 'mistakeBank:import(boost)');
  }
}

export function mergeDuoCloudSnapshots(
  a?: Partial<DuoCloudSnapshot> | null,
  b?: Partial<DuoCloudSnapshot> | null,
): DuoCloudSnapshot {
  const uniqStr = (x?: unknown, y?: unknown): string[] =>
    Array.from(
      new Set(
        [...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : [])].filter(
          (v): v is string => typeof v === 'string',
        ),
      ),
    );
  const uniqNum = (x?: unknown, y?: unknown): number[] =>
    Array.from(
      new Set(
        [...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : [])].filter(
          (v): v is number => typeof v === 'number',
        ),
      ),
    ).sort((p, q) => p - q);

  const mMap = new Map<string, MistakeItem>();
  for (const m of [...(b?.mistakes ?? []), ...(a?.mistakes ?? [])]) {
    if (!m || typeof m.id !== 'string') continue;
    const prev = mMap.get(m.id);
    if (!prev) {
      mMap.set(m.id, { ...m });
    } else {
      const newer = (m.updatedAt ?? '') >= (prev.updatedAt ?? '') ? m : prev;
      const mergedTs = Array.from(new Set([...(prev.missTimestamps ?? []), ...(m.missTimestamps ?? [])]))
        .sort()
        .slice(-10);
      const mergedDates = Array.from(new Set([...(prev.sessionDates ?? []), ...(m.sessionDates ?? [])]))
        .sort()
        .slice(-10);
      mMap.set(m.id, {
        ...newer,
        misses: Math.max(prev.misses, m.misses),
        missTimestamps: mergedTs.length > 0 ? mergedTs : undefined,
        sessionDates: mergedDates.length > 0 ? mergedDates : undefined,
      });
    }
  }

  const ma = a?.matchBest;
  const mb = b?.matchBest;
  const matchBest: MatchMadnessRecord = {
    bestScore: Math.max(ma?.bestScore ?? 0, mb?.bestScore ?? 0),
    bestPairs: Math.max(ma?.bestPairs ?? 0, mb?.bestPairs ?? 0),
    totalRuns: Math.max(ma?.totalRuns ?? 0, mb?.totalRuns ?? 0),
    updatedAt: (ma?.updatedAt ?? '') >= (mb?.updatedAt ?? '') ? (ma?.updatedAt ?? '') : (mb?.updatedAt ?? ''),
  };

  const nowMs = getTrustedNowMs();
  const maxAllowedBoostMs = nowMs + MAX_XP_BOOST_MS;
  const sanitizeBoostMs = (raw?: string): number | null => {
    if (!raw) return null;
    const parsed = Date.parse(raw);
    if (!Number.isFinite(parsed)) return null;
    // Chỉ kẹp trần tương lai giả (> now + 30p) để không lây boost 3 ngày qua cloud, vẫn giữ lịch sử đã hết hạn (DT2-070)
    return parsed > maxAllowedBoostMs ? maxAllowedBoostMs : parsed;
  };
  const msA = sanitizeBoostMs(a?.xpBoostUntil);
  const msB = sanitizeBoostMs(b?.xpBoostUntil);
  const xpBoostUntil =
    msA !== null && msB !== null
      ? new Date(Math.max(msA, msB)).toISOString()
      : msA !== null
        ? new Date(msA).toISOString()
        : msB !== null
          ? new Date(msB).toISOString()
          : undefined;

  const updatedAt =
    (a?.updatedAt ?? '') >= (b?.updatedAt ?? '')
      ? (a?.updatedAt || getTrustedNowIso())
      : (b?.updatedAt || getTrustedNowIso());

  return {
    version: Math.max(a?.version ?? 2, b?.version ?? 2),
    updatedAt,
    // Sắp xếp ưu tiên chẩn đoán trước khi cắt trần (chống đuổi mù số lần sai — DT2-079)
    mistakes: sortAndCapZhMistakes(Array.from(mMap.values()), MAX_MISTAKES),
    matchBest,
    completedUnitIds: uniqNum(a?.completedUnitIds, b?.completedUnitIds),
    completedNodeKeys: uniqStr(a?.completedNodeKeys, b?.completedNodeKeys),
    legendaryUnitKeys: uniqStr(a?.legendaryUnitKeys, b?.legendaryUnitKeys),
    masteredHanzi: uniqStr(a?.masteredHanzi, b?.masteredHanzi),
    completedRadicals: uniqStr(a?.completedRadicals, b?.completedRadicals),
    claimedChests: uniqStr(a?.claimedChests, b?.claimedChests),
    xpBoostUntil,
  };
}
