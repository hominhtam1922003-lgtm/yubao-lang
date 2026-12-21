/**
 * Động Cơ Giáo Trình 10 Bậc Tương Tác Thật (`tenBandCurriculumEngine.ts`):
 * - Tận dụng trọn vẹn kho 6.331 mục từ đã niêm phong trong `zh-dictionary.ybc` (từ Bậc 1 đến Bậc 10)
 *   có Pinyin chuẩn, Hán-Việt, nghĩa Việt, ví dụ thật & audio MP3.
 * - Phân hoạch 10 Bậc thành các bài học vi mô đúng 5 từ/bài (1:1 intro-word sync, 0 rò từ chưa dạy).
 * - Lưu tiến độ từng bài Bậc K cục bộ và đồng bộ trực tiếp vào FSRS + Shared Mastery Graph.
 */
import { CONTENT_VAULT_VER } from '../config/releaseVersion';
import { unsealContentBytesToJson } from './contentVault';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';

export interface BandDictExample {
  h: string;
  p: string;
  v: string;
  a?: string;
}

export interface BandDictWord {
  h: string;
  t?: string;
  p: string;
  v: string;
  hv: string;
  pos?: string;
  lvl: string;
  hsk?: string;
  a?: string;
  mn?: string;
  ex?: BandDictExample[];
}

export type BandDictCharEntry = readonly [hanViet: string, pinyinHint: string];

interface RawDictPayload {
  words: BandDictWord[];
  chars?: Record<string, BandDictCharEntry>;
}

export interface BandMicroUnit {
  band: number;
  unitIndex: number; // 1-based
  totalUnits: number;
  words: BandDictWord[];
  titleVi: string;
}

const BAND_PROGRESS_KEY = 'yubao-ten-band-done-units-v1';

let cachedWords: BandDictWord[] | null = null;
let cachedChars: Record<string, BandDictCharEntry> | null = null;
let inflightLoad: Promise<BandDictWord[]> | null = null;

/** Nạp kho từ điển đã niêm phong (`.ybc` ở production, `.json` ở dev/test) có bộ nhớ đệm (kèm bảng `chars` 10.848 chữ). */
export async function loadTenBandDictionaryWords(): Promise<BandDictWord[]> {
  if (cachedWords) return cachedWords;
  if (inflightLoad) return inflightLoad;

  const base =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const vQuery = encodeURIComponent(CONTENT_VAULT_VER);
  const ybcUrl = `${cleanBase}data/zh-dictionary.ybc?v=${vQuery}`;
  const jsonUrl = `${cleanBase}data/zh-dictionary.json?v=${vQuery}`;

  inflightLoad = (async (): Promise<BandDictWord[]> => {
    try {
      const ybcRes = await fetch(ybcUrl);
      if (ybcRes.ok) {
        const bytes = new Uint8Array(await ybcRes.arrayBuffer());
        const jsonText = unsealContentBytesToJson('data/zh-dictionary.json', bytes);
        if (jsonText) {
          const parsed = JSON.parse(jsonText) as RawDictPayload;
          if (parsed && Array.isArray(parsed.words)) {
            cachedWords = parsed.words;
            cachedChars = parsed.chars ?? {};
            return parsed.words;
          }
        }
      }
    } catch {
      // fallback JSON
    }
    try {
      const res = await fetch(jsonUrl);
      if (res.ok) {
        const parsed = (await res.json()) as RawDictPayload;
        if (parsed && Array.isArray(parsed.words)) {
          cachedWords = parsed.words;
          cachedChars = parsed.chars ?? {};
          return parsed.words;
        }
      }
    } catch {
      // ignore offline
    }
    inflightLoad = null;
    return [];
  })();

  return inflightLoad;
}

/** Trả bảng 10.848 chữ đơn `[hanViet, pinyinHint]` từ cùng lần nạp `zh-dictionary.ybc` (0 request thêm). */
export async function loadTenBandDictionaryChars(): Promise<Record<string, BandDictCharEntry>> {
  if (!cachedChars) {
    await loadTenBandDictionaryWords();
  }
  return cachedChars ?? {};
}

/**
 * Hợp nhất `singleCharLookup` từ `words` (1 chữ) + `dict.chars` (10.848 chữ):
 * - BỎ pinyin dạng số (`ding1`), dạng liệt kê (`shang3/shang4`) và `*` từ `dict.chars` (3.835/10.848 mục!)
 *   để `buildMorphemeBreakdown` luôn fallback về `pinyinForHanzi(ch)` có dấu thanh chuẩn (`dīng`, `shàng`).
 */
export function buildEnrichedSingleCharLookup(
  allWords: readonly BandDictWord[],
  dictChars: Record<string, BandDictCharEntry>,
): Map<string, { pinyin?: string; meaningVi?: string; hanViet?: string }> {
  const map = new Map<string, { pinyin?: string; meaningVi?: string; hanViet?: string }>();
  for (const w of allWords) {
    if (w.h.length === 1 && !map.has(w.h)) {
      map.set(w.h, { pinyin: w.p, meaningVi: w.v, hanViet: w.hv });
    }
  }
  for (const [ch, entry] of Object.entries(dictChars)) {
    if (map.has(ch) || !Array.isArray(entry)) continue;
    const hv = String(entry[0] || '').trim();
    const py = String(entry[1] || '').trim();
    const cleanPy = py && py !== '*' && !/[0-9/]/.test(py) ? py : undefined;
    map.set(ch, {
      pinyin: cleanPy,
      hanViet: hv ? hv.toUpperCase() : undefined,
    });
  }
  return map;
}

const CJK_CHAR_RE = /[\u4e00-\u9fff]/g;

function extractHanziChars(text: string): string[] {
  return String(text || '').match(CJK_CHAR_RE) ?? [];
}

/**
 * Sắp xếp topo phụ thuộc chữ Hán i+1 trong từng Bậc (`1 chữ → 2 chữ → 3 chữ → 4+ chữ`):
 * - Tầng 1 chữ luôn đi trước và ưu tiên chữ gốc xuất hiện trong nhiều từ ghép nhất.
 * - Tầng 2/3/4+ chữ lập lịch tham lam theo số chữ mới (`novelCharCount` tăng dần 0 → 1 → 2...),
 *   đảm bảo học gốc `电` + `话` xong mới ghép lên `电话`!
 */
function sortBandWordsByCharDependency(
  words: readonly BandDictWord[],
  knownChars: Set<string>,
): BandDictWord[] {
  if (words.length <= 1) {
    for (const w of words) for (const ch of extractHanziChars(w.h)) knownChars.add(ch);
    return [...words];
  }

  const rootUseCount = new Map<string, number>();
  for (const w of words) {
    const cs = extractHanziChars(w.h);
    if (cs.length >= 2) {
      for (const ch of new Set(cs)) rootUseCount.set(ch, (rootUseCount.get(ch) ?? 0) + 1);
    }
  }

  const tiers = new Map<number, Array<{ w: BandDictWord; origIdx: number; chars: string[] }>>();
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const chars = extractHanziChars(w.h);
    const tierKey = Math.min(4, Math.max(1, chars.length || w.h.length));
    const list = tiers.get(tierKey) ?? [];
    list.push({ w, origIdx: i, chars });
    tiers.set(tierKey, list);
  }

  const result: BandDictWord[] = [];

  // Tầng 1: 100% chữ đơn trước (ưu tiên chữ gốc dùng nhiều nhất -> tần suất gốc)
  const tier1 = tiers.get(1) ?? [];
  tier1.sort((a, b) => {
    const ua = rootUseCount.get(a.w.h) ?? 0;
    const ub = rootUseCount.get(b.w.h) ?? 0;
    if (ua !== ub) return ub - ua;
    return a.origIdx - b.origIdx;
  });
  for (const item of tier1) {
    result.push(item.w);
    for (const ch of item.chars) knownChars.add(ch);
  }

  // Tầng 2, 3, 4+: tham lam i+1 bằng hàng đợi ưu tiên theo số chữ mới (`novel = 0..4`)
  for (const tk of [2, 3, 4]) {
    const entries = tiers.get(tk) ?? [];
    if (entries.length === 0) continue;

    const n = entries.length;
    const picked = new Uint8Array(n);
    const novelCnt = new Int16Array(n);
    const charToEntries = new Map<string, number[]>();

    for (let i = 0; i < n; i++) {
      const uniq = new Set(entries[i].chars);
      let unk = 0;
      for (const ch of uniq) {
        if (!knownChars.has(ch)) {
          unk += 1;
          const arr = charToEntries.get(ch);
          if (arr) arr.push(i);
          else charToEntries.set(ch, [i]);
        }
      }
      novelCnt[i] = unk;
    }

    for (let step = 0; step < n; step++) {
      let best = -1;
      let bestNovel = 999;
      for (let i = 0; i < n; i++) {
        if (picked[i]) continue;
        const nv = novelCnt[i];
        if (nv < bestNovel) {
          bestNovel = nv;
          best = i;
          if (nv === 0) break;
        }
      }
      if (best < 0) break;
      picked[best] = 1;
      const chosen = entries[best];
      result.push(chosen.w);
      for (const ch of chosen.chars) {
        if (!knownChars.has(ch)) {
          knownChars.add(ch);
          const affected = charToEntries.get(ch);
          if (affected) {
            for (const idx of affected) {
              if (!picked[idx] && novelCnt[idx] > 0) novelCnt[idx] -= 1;
            }
            charToEntries.delete(ch);
          }
        }
      }
    }
  }

  return result;
}

const partitionMemo = new WeakMap<readonly BandDictWord[], Map<number, BandDictWord[]>>();

/** Ánh xạ xác định từng mục từ trong 6.331 từ vào đúng Bậc 1..10 (ổn định, không trùng lặp, topo i+1 1→2→3→4 chữ). */
export function partitionWordsByTenBands(allWords: readonly BandDictWord[]): Map<number, BandDictWord[]> {
  const cached = partitionMemo.get(allWords);
  if (cached) return cached;

  const rawBuckets = new Map<number, BandDictWord[]>();
  for (let b = 1; b <= 10; b++) rawBuckets.set(b, []);

  const valid = allWords.filter((w) => w && w.h && w.p && w.v && w.v.trim().length > 0);
  const b6Raw: BandDictWord[] = [];
  const b7PlusRaw: BandDictWord[] = [];

  for (const w of valid) {
    const tag = (w.hsk || '').trim();
    if (tag === 'HSK 1' || tag === 'HSK 3.0-1') {
      rawBuckets.get(1)!.push(w);
    } else if (tag === 'HSK 2' || tag === 'HSK 3.0-2') {
      rawBuckets.get(2)!.push(w);
    } else if (tag === 'HSK 3' || tag === 'HSK 3.0-3') {
      rawBuckets.get(3)!.push(w);
    } else if (tag === 'HSK 4' || tag === 'HSK 3.0-4') {
      rawBuckets.get(4)!.push(w);
    } else if (tag === 'HSK 5' || tag === 'HSK 3.0-5') {
      rawBuckets.get(5)!.push(w);
    } else if (tag === 'HSK 6' || tag === 'HSK 3.0-6') {
      b6Raw.push(w);
    } else {
      b7PlusRaw.push(w);
    }
  }

  // Giữ 1.260 từ đầu của tầng 6 cho Bậc 6; phần nâng cao còn lại (thành ngữ 4 chữ, học thuật, HSK 7+) chia đều Bậc 7–10
  const b6CoreCount = Math.min(b6Raw.length, 1260);
  rawBuckets.get(6)!.push(...b6Raw.slice(0, b6CoreCount));

  const advPool = [...b7PlusRaw, ...b6Raw.slice(b6CoreCount)];
  // Ưu tiên đẩy từ 4 chữ (thành ngữ) & từ phức dài lên Bậc 9–10
  advPool.sort((a, b) => a.h.length - b.h.length);
  const chunk = Math.max(1, Math.ceil(advPool.length / 4));
  rawBuckets.get(7)!.push(...advPool.slice(0, chunk));
  rawBuckets.get(8)!.push(...advPool.slice(chunk, chunk * 2));
  rawBuckets.get(9)!.push(...advPool.slice(chunk * 2, chunk * 3));
  rawBuckets.get(10)!.push(...advPool.slice(chunk * 3));

  // Sắp topo phụ thuộc chữ Hán i+1 lũy tiến từ Bậc 1 → Bậc 10 (100% chữ đơn trước từ ghép!)
  const buckets = new Map<number, BandDictWord[]>();
  const cumulativeKnownChars = new Set<string>();
  for (let b = 1; b <= 10; b++) {
    buckets.set(b, sortBandWordsByCharDependency(rawBuckets.get(b)!, cumulativeKnownChars));
  }

  partitionMemo.set(allWords, buckets);
  return buckets;
}

const bandUnitsMemo = new WeakMap<readonly BandDictWord[], Map<number, BandDictWord[][]>>();

function bandWordTier(w: BandDictWord): 1 | 2 | 3 | 4 {
  const len = extractHanziChars(w.h).length || w.h.trim().length;
  if (len <= 1) return 1;
  if (len === 2) return 2;
  if (len === 3) return 3;
  return 4;
}

/**
 * Chia 1 Bậc thành các bài nhỏ thuần độ dài chữ (1 chữ → 2 chữ → 3 chữ → 4+ chữ):
 * tuyệt đối không trộn chữ đơn 1 chữ với từ ghép 2 chữ ở bài ranh giới!
 */
function getBandPureTierUnits(allWords: readonly BandDictWord[], band: number): BandDictWord[][] {
  const safeBand = Math.max(1, Math.min(10, Math.round(band || 1)));
  let byBand = bandUnitsMemo.get(allWords);
  if (byBand?.has(safeBand)) return byBand.get(safeBand)!;
  const pool = partitionWordsByTenBands(allWords).get(safeBand) ?? [];
  const tierGroups: BandDictWord[][] = [[], [], [], []];
  for (const w of pool) {
    tierGroups[bandWordTier(w) - 1].push(w);
  }
  const units: BandDictWord[][] = [];
  for (const group of tierGroups) {
    if (group.length === 0) continue;
    // Cắt chuẩn 5 từ/bài từ đầu tầng; nếu đuôi chỉ còn lẻ 1–2 từ (và tầng >= 6 từ), cân 2 bài cuối thành 3–4 từ thay vì bài 1 từ
    if (group.length <= WORDS_PER_BAND_UNIT) {
      units.push([...group]);
      continue;
    }
    const rem = group.length % WORDS_PER_BAND_UNIT;
    const regularEnd =
      rem > 0 && rem < 3 ? group.length - (WORDS_PER_BAND_UNIT + rem) : group.length - rem;
    for (let i = 0; i < regularEnd; i += WORDS_PER_BAND_UNIT) {
      units.push(group.slice(i, i + WORDS_PER_BAND_UNIT));
    }
    const tail = group.slice(regularEnd);
    if (tail.length > WORDS_PER_BAND_UNIT) {
      const splitAt = Math.ceil(tail.length / 2);
      units.push(tail.slice(0, splitAt));
      units.push(tail.slice(splitAt));
    } else if (tail.length > 0) {
      units.push(tail);
    }
  }
  if (!byBand) {
    byBand = new Map();
    bandUnitsMemo.set(allWords, byBand);
  }
  byBand.set(safeBand, units);
  return units;
}

export function getBandMicroUnitCount(allWords: readonly BandDictWord[], band: number): number {
  return Math.max(1, getBandPureTierUnits(allWords, band).length);
}

/** Trả về đúng tập từ + tập chữ Hán ĐÃ DẠY lũy tiến tính đến Bậc `band`, Bài `unitIndex` (0 rò từ tương lai!). */
export function getCumulativeTaughtBandContext(
  allWords: readonly BandDictWord[],
  band: number,
  unitIndex: number,
): { taughtWords: BandDictWord[]; taughtChars: Set<string> } {
  const safeBand = Math.max(1, Math.min(10, Math.round(band || 1)));
  const buckets = partitionWordsByTenBands(allWords);
  const taughtWords: BandDictWord[] = [];
  for (let b = 1; b < safeBand; b++) {
    taughtWords.push(...(buckets.get(b) ?? []));
  }
  const curUnits = getBandPureTierUnits(allWords, safeBand);
  const totalUnits = Math.max(1, curUnits.length);
  const safeUnit = Math.max(1, Math.min(totalUnits, Math.round(unitIndex || 1)));
  for (let i = 0; i < safeUnit && i < curUnits.length; i++) {
    taughtWords.push(...curUnits[i]);
  }

  const taughtChars = new Set<string>();
  for (const w of taughtWords) {
    for (const ch of extractHanziChars(w.h)) taughtChars.add(ch);
  }
  return { taughtWords, taughtChars };
}

/** Chỉ chọn ví dụ của từ nếu 100% chữ Hán trong câu ví dụ đã nằm trong `taughtChars` (0 chữ lạ!). */
export function pickZeroLeakBandExample(
  word: BandDictWord,
  taughtChars: ReadonlySet<string>,
): BandDictExample | null {
  for (const ex of word.ex ?? []) {
    if (!ex?.h || !ex.h.includes(word.h)) continue;
    const chars = extractHanziChars(ex.h);
    if (chars.length > 0 && chars.every((ch) => taughtChars.has(ch))) {
      return ex;
    }
  }
  return null;
}

export const WORDS_PER_BAND_UNIT = 5;

export function getBandMicroUnit(
  allWords: readonly BandDictWord[],
  band: number,
  unitIndex: number,
): BandMicroUnit | null {
  const safeBand = Math.max(1, Math.min(10, Math.round(band)));
  const units = getBandPureTierUnits(allWords, safeBand);
  if (units.length === 0) return null;
  const totalUnits = units.length;
  const safeUnit = Math.max(1, Math.min(totalUnits, Math.round(unitIndex || 1)));
  const words = units[safeUnit - 1] ?? [];
  return {
    band: safeBand,
    unitIndex: safeUnit,
    totalUnits,
    words,
    titleVi: `Bậc ${safeBand} · Bài ${safeUnit}/${totalUnits} (${words.map((w) => w.h).slice(0, 3).join(' · ')})`,
  };
}

export function getCompletedBandUnitKeys(): string[] {
  try {
    const raw = safeScopedGetItem(BAND_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markBandUnitCompleted(band: number, unitIndex: number): string[] {
  const key = `b${band}:u${unitIndex}`;
  const cur = new Set(getCompletedBandUnitKeys());
  cur.add(key);
  const arr = Array.from(cur);
  safeScopedSetItem(BAND_PROGRESS_KEY, JSON.stringify(arr), 'tenBand:markDone');
  return arr;
}

export function exportTenBandCloudSnapshot(): string[] {
  return getCompletedBandUnitKeys().slice(0, 3000);
}

export function mergeTenBandCloudSnapshots(a?: readonly string[], b?: readonly string[]): string[] {
  const set = new Set<string>([...(a ?? []), ...(b ?? [])]);
  return Array.from(set).filter((k) => /^b([1-9]|10):u\d{1,4}$/.test(k)).slice(0, 3000);
}

export function importTenBandCloudSnapshot(keys?: readonly string[], opts?: { replace?: boolean }): void {
  if (opts?.replace) {
    safeScopedSetItem(BAND_PROGRESS_KEY, JSON.stringify(mergeTenBandCloudSnapshots([], keys)), 'tenBand:importReplace');
    return;
  }
  if (!keys || keys.length === 0) return;
  const merged = mergeTenBandCloudSnapshots(getCompletedBandUnitKeys(), keys);
  safeScopedSetItem(BAND_PROGRESS_KEY, JSON.stringify(merged), 'tenBand:importMerge');
}

export function clearTenBandLocalData(): void {
  safeScopedRemoveItem(BAND_PROGRESS_KEY, 'tenBand:clear');
}

export function getBandCompletionSummary(band: number, totalUnits: number): {
  doneCount: number;
  nextUnit: number;
  pct: number;
} {
  const prefix = `b${band}:u`;
  const doneNums = new Set(
    getCompletedBandUnitKeys()
      .filter((k) => k.startsWith(prefix))
      .map((k) => Number(k.slice(prefix.length)))
      .filter((n) => Number.isInteger(n) && n >= 1),
  );
  let nextUnit = 1;
  for (let i = 1; i <= totalUnits; i++) {
    if (!doneNums.has(i)) {
      nextUnit = i;
      break;
    }
    if (i === totalUnits) nextUnit = totalUnits;
  }
  const pct = totalUnits > 0 ? Math.min(100, Math.round((doneNums.size / totalUnits) * 100)) : 0;
  return { doneCount: doneNums.size, nextUnit, pct };
}
