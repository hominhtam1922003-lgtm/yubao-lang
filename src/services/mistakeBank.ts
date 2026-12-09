import type { DistractorRelationTag } from './distractorDiagnostics';

function scopedWorldKey(k: string): string {
  return k;
}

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
}

export interface MatchMadnessRecord {
  bestScore: number;
  bestPairs: number;
  totalRuns: number;
  updatedAt: string;
}

export interface DuoCloudSnapshot {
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
  return scopedWorldKey(MISTAKE_STORAGE_BASE);
}

function matchBestKey(): string {
  return scopedWorldKey(MATCH_BEST_BASE);
}

function duoUnitsKey(): string {
  return scopedWorldKey(DUO_UNITS_BASE);
}

export function listMistakes(): MistakeItem[] {
  try {
    const raw = localStorage.getItem(mistakeKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is MistakeItem => Boolean(x && typeof x.id === 'string' && typeof x.hanzi === 'string'))
      .sort((a, b) => (b.misses - a.misses) || b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

function saveMistakes(items: MistakeItem[]): void {
  try {
    localStorage.setItem(mistakeKey(), JSON.stringify(items.slice(0, MAX_MISTAKES)));
  } catch {
    // Bỏ qua lỗi bộ nhớ
  }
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
  if (!cleanHanzi) return listMistakes();
  const list = listMistakes();
  const key = input.id || cleanHanzi;
  const now = new Date().toISOString();
  const diagKey = input.diagCode || input.diagTag;
  const existing = list.find((m) => m.id === key || m.hanzi === cleanHanzi);
  if (existing) {
    existing.misses += 1;
    existing.streakCorrect = 0;
    existing.updatedAt = now;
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
      lastDiagTag: input.diagTag,
      lastDiagCode: input.diagCode,
      lastChosenValue: input.chosenValue,
      diagCounts: diagKey ? { [diagKey]: 1 } : undefined,
    });
  }
  saveMistakes(list);
  return list;
}

/**
 * Đánh dấu kết quả ôn 1 lỗi sai.
 * Đúng liên tiếp 2 lần sẽ tự động gỡ khỏi kho lỗi sai (đã khắc phục!).
 */
export function markMistakePracticed(id: string, ok: boolean): { resolved: boolean; remaining: number } {
  const list = listMistakes();
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return { resolved: false, remaining: list.length };
  const item = list[idx];
  item.updatedAt = new Date().toISOString();
  if (ok) {
    item.streakCorrect += 1;
    if (item.streakCorrect >= 2) {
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

export function getMistakeCount(): number {
  return listMistakes().length;
}

export function clearMistakes(): void {
  try {
    localStorage.removeItem(mistakeKey());
  } catch {
    // ignore
  }
}

export function getMatchMadnessBest(): MatchMadnessRecord {
  try {
    const raw = localStorage.getItem(matchBestKey());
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
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(matchBestKey(), JSON.stringify(next));
  } catch {
    // ignore
  }
  return { record: next, isNewBest };
}

export function getDuoCompletedUnitIds(): number[] {
  try {
    const raw = localStorage.getItem(duoUnitsKey());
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
  try {
    localStorage.setItem(duoUnitsKey(), JSON.stringify(arr));
  } catch {
    // ignore
  }
  return arr;
}

function readStringList(baseKey: string): string[] {
  try {
    const raw = localStorage.getItem(scopedWorldKey(baseKey));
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
  try {
    localStorage.setItem(scopedWorldKey(baseKey), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getDuoCompletedNodeKeys(): string[] {
  return readStringList(DUO_NODES_BASE);
}

export function markDuoNodeCompleted(nodeKey: string): string[] {
  return addStringItem(DUO_NODES_BASE, nodeKey);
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

/** Kích hoạt XP Boost ×2 trong `minutes` phút (mặc định 15 phút kiểu Duolingo!). */
export function activateXpBoost(minutes = 15): string {
  const until = new Date(Date.now() + minutes * 60_000).toISOString();
  try {
    localStorage.setItem(scopedWorldKey(DUO_BOOST_BASE), until);
  } catch {
    // ignore
  }
  return until;
}

export function getXpBoostRemainingSec(): number {
  try {
    const raw = localStorage.getItem(scopedWorldKey(DUO_BOOST_BASE));
    if (!raw) return 0;
    const ms = Date.parse(raw) - Date.now();
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
  } catch {
    return 0;
  }
}

export function getXpBoostMultiplier(): number {
  return getXpBoostRemainingSec() > 0 ? 2 : 1;
}

export function exportDuoCloudSnapshot(): DuoCloudSnapshot {
  let xpBoostUntil: string | undefined;
  try {
    xpBoostUntil = localStorage.getItem(scopedWorldKey(DUO_BOOST_BASE)) ?? undefined;
  } catch {
    xpBoostUntil = undefined;
  }
  return {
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

export function importDuoCloudSnapshot(snap: Partial<DuoCloudSnapshot> | null | undefined): void {
  if (!snap || typeof snap !== 'object') return;
  try {
    if (Array.isArray(snap.mistakes)) saveMistakes(snap.mistakes);
    if (snap.matchBest && typeof snap.matchBest.bestScore === 'number') {
      localStorage.setItem(matchBestKey(), JSON.stringify(snap.matchBest));
    }
    if (Array.isArray(snap.completedUnitIds)) {
      localStorage.setItem(duoUnitsKey(), JSON.stringify(snap.completedUnitIds));
    }
    if (Array.isArray(snap.completedNodeKeys)) {
      localStorage.setItem(scopedWorldKey(DUO_NODES_BASE), JSON.stringify(snap.completedNodeKeys));
    }
    if (Array.isArray(snap.legendaryUnitKeys)) {
      localStorage.setItem(scopedWorldKey(DUO_LEGENDARY_BASE), JSON.stringify(snap.legendaryUnitKeys));
    }
    if (Array.isArray(snap.masteredHanzi)) {
      localStorage.setItem(scopedWorldKey(DUO_HANZI_BASE), JSON.stringify(snap.masteredHanzi));
    }
    if (Array.isArray(snap.completedRadicals)) {
      localStorage.setItem(scopedWorldKey(DUO_RADICALS_BASE), JSON.stringify(snap.completedRadicals));
    }
    if (Array.isArray(snap.claimedChests)) {
      localStorage.setItem(scopedWorldKey(DUO_CHESTS_BASE), JSON.stringify(snap.claimedChests));
    }
    if (typeof snap.xpBoostUntil === 'string') {
      localStorage.setItem(scopedWorldKey(DUO_BOOST_BASE), snap.xpBoostUntil);
    }
  } catch {
    // ignore storage quota errors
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
    if (!prev || (m.updatedAt ?? '') >= (prev.updatedAt ?? '')) mMap.set(m.id, m);
  }

  const ma = a?.matchBest;
  const mb = b?.matchBest;
  const matchBest: MatchMadnessRecord = {
    bestScore: Math.max(ma?.bestScore ?? 0, mb?.bestScore ?? 0),
    bestPairs: Math.max(ma?.bestPairs ?? 0, mb?.bestPairs ?? 0),
    totalRuns: Math.max(ma?.totalRuns ?? 0, mb?.totalRuns ?? 0),
    updatedAt: (ma?.updatedAt ?? '') >= (mb?.updatedAt ?? '') ? (ma?.updatedAt ?? '') : (mb?.updatedAt ?? ''),
  };

  const boostA = a?.xpBoostUntil && Number.isFinite(Date.parse(a.xpBoostUntil)) ? a.xpBoostUntil : undefined;
  const boostB = b?.xpBoostUntil && Number.isFinite(Date.parse(b.xpBoostUntil)) ? b.xpBoostUntil : undefined;
  const xpBoostUntil =
    boostA && boostB ? (Date.parse(boostA) >= Date.parse(boostB) ? boostA : boostB) : boostA ?? boostB;

  return {
    mistakes: Array.from(mMap.values()).slice(0, MAX_MISTAKES),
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
