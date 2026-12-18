/**
 * Bộ Biên Dịch Giáo Trình Tháp Cứng 1 → 2 → 3+ Chữ (`staircaseCurriculumCompiler.ts`):
 * - Lõi duy nhất dùng chung cho:
 *   1) Lộ trình 4 Chặng ZH (`duoSessionGenerator.ts`)
 *   2) Lộ trình 10 Bậc (`tenBandCurriculumEngine.ts` + `BandLessonScreen.ts`)
 *   3) Nhà máy sinh bài mới trong tương lai (`scripts/ai-content-factory.mjs`)
 * - Bảo đảm đồng thời 4 bất biến sư phạm tuyệt đối:
 *   (A) Tháp cứng đơn điệu 1 → 2 → 3+ trên TOÀN BỘ chủ đề: học xong 100% chữ đơn 1 chữ (`Bậc 1 · Chữ đơn 1 chữ`)
 *       mới lên 100% từ ghép 2 chữ (`Bậc 2 · Ghép từ 2 chữ` → `Mở rộng từ ghép 2 chữ`),
 *       xong hết 2 chữ mới lên cụm 3+ chữ ở cuối cùng (`Cụm từ 3+ chữ`). Không xen kẽ sóng 2 chữ trước khi hết 1 chữ.
 *   (B) 0 bài trộn độ dài: không mượn từ 2 chữ đắp vào bài 3+ chữ, không trộn 1 chữ với 2+ chữ trong cùng 1 bài.
 *   (C) 0 đảo ngược chữ gốc cùng chủ đề & 0 va chạm icon minh hoạ trong cùng bài.
 *   (D) Bóc tách hình vị (`buildMorphemeBreakdown`) cho 100% từ ghép >= 2 chữ.
 */

import type { WordItem } from '../types/curriculum';
import { pinyinForHanzi } from '../utils/pinyinLookup';
import { getVisualCueForMeaning } from './earlyLearnerAdapter';

const CJK_RE = /[\u4e00-\u9fff]/g;

export function extractHanziChars(text: string): string[] {
  return String(text || '').match(CJK_RE) ?? [];
}

export interface CompiledMicroLesson {
  lessonIndex: number;
  labelVi: string;
  words: WordItem[];
  isCore: boolean;
  groupKey: 'core' | 'dialogue' | 'expand';
  groupTitleVi: string;
}

export interface MorphemeChip {
  char: string;
  pinyin: string;
  meaningVi: string;
  hanViet?: string;
  isTaughtSingle: boolean;
}

/**
 * Gỡ va chạm icon minh hoạ trong cùng 1 nhóm bài học cùng độ dài (giữ nguyên thứ tự bậc thang).
 */
export function decollideMicroLessonVisualCues(slices: WordItem[][], lockedPrefixCount = 0): WordItem[][] {
  if (slices.length <= lockedPrefixCount + 1) return slices;
  const cueOf = (w: WordItem): string => {
    const id = getVisualCueForMeaning(w.meaningVi, w.hanzi).id;
    return id === 'word-card' ? '' : id;
  };
  const out = slices.map((s) => [...s]);
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let i = lockedPrefixCount; i < out.length; i++) {
      const seen = new Set<string>();
      for (let wi = 0; wi < out[i].length; wi++) {
        const w = out[i][wi];
        const cid = cueOf(w);
        if (!cid) continue;
        if (!seen.has(cid)) {
          seen.add(cid);
          continue;
        }
        let swapped = false;
        for (let j = lockedPrefixCount; j < out.length && !swapped; j++) {
          if (j === i) continue;
          const cuesJ = new Set(out[j].map(cueOf).filter(Boolean));
          if (cuesJ.has(cid)) continue;
          for (let wj = 0; wj < out[j].length; wj++) {
            const cand = out[j][wj];
            const candCid = cueOf(cand);
            if (candCid && seen.has(candCid)) continue;
            const otherCuesI = new Set(out[i].filter((_, idx) => idx !== wi).map(cueOf).filter(Boolean));
            if (candCid && otherCuesI.has(candCid)) continue;
            out[i][wi] = cand;
            out[j][wj] = w;
            if (candCid) seen.add(candCid);
            swapped = true;
            changed = true;
            break;
          }
        }
      }
    }
    if (!changed) break;
  }
  return out;
}

function sortCompoundsByDependency(
  arr: WordItem[],
  knownChars: Set<string>,
  priorityRank: (hanzi: string) => number,
  origIdxMap: Map<string, number>,
): WordItem[] {
  const remaining = [...arr];
  const ordered: WordItem[] = [];
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestNovel = Infinity;
    let bestPriority = Infinity;
    let bestOrig = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const w = remaining[i];
      const cs = extractHanziChars(w.hanzi);
      let novel = 0;
      const uniq = new Set<string>();
      for (const ch of cs) {
        if (!knownChars.has(ch) && !uniq.has(ch)) {
          uniq.add(ch);
          novel += 1;
        }
      }
      const pr = priorityRank(w.hanzi);
      const oi = origIdxMap.get(w.id) ?? i;
      if (
        novel < bestNovel ||
        (novel === bestNovel && pr < bestPriority) ||
        (novel === bestNovel && pr === bestPriority && oi < bestOrig)
      ) {
        bestIdx = i;
        bestNovel = novel;
        bestPriority = pr;
        bestOrig = oi;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked);
    for (const ch of extractHanziChars(picked.hanzi)) knownChars.add(ch);
  }
  return ordered;
}

function hanziLengthTier(hanzi: string): 1 | 2 | 3 {
  const cjkLen = extractHanziChars(hanzi).length || String(hanzi || '').trim().length;
  if (cjkLen <= 1) return 1;
  if (cjkLen === 2) return 2;
  return 3;
}

/**
 * Biên dịch 1 chủ đề theo **Tháp Cứng 1 → 2 → 3+ Chữ**:
 * - Tầng 1 (`core` · `Bậc 1 · Chữ đơn 1 chữ`): 100% chữ đơn 1 chữ của chủ đề phải hoàn thành TRƯỚC TIÊN.
 * - Tầng 2 (`dialogue` · `Bậc 2 · Ghép từ 2 chữ` + `expand` · `Mở rộng từ ghép 2 chữ`): 100% từ 2 chữ, chỉ mở SAU khi xong hết 1 chữ.
 * - Tầng 3 (`expand` · `Cụm từ 3+ chữ`): 100% cụm 3+ chữ ở cuối cùng (3 chữ trước 4+ chữ), tuyệt đối không mượn từ 2 chữ trộn vào.
 */
export function compileMicroSpiralTopicLessons(params: {
  topicId: number;
  topicPos: number;
  isBctTrack: boolean;
  isNcTrack: boolean;
  coreWords: WordItem[];
  myOrphans: WordItem[];
  stageWords: WordItem[];
  priorityRank: (hanzi: string) => number;
  targetWordsPerLesson?: number;
}): CompiledMicroLesson[] {
  const {
    topicId,
    topicPos,
    isBctTrack,
    isNcTrack,
    coreWords,
    myOrphans,
    stageWords,
    priorityRank,
    targetWordsPerLesson = 6,
  } = params;

  const chunkBalanced = (arr: WordItem[]): WordItem[][] => {
    if (arr.length === 0) return [];
    const numChunks = Math.max(1, Math.ceil(arr.length / targetWordsPerLesson));
    const out: WordItem[][] = [];
    for (let i = 0; i < numChunks; i++) {
      const start = Math.floor((i * arr.length) / numChunks);
      const end = Math.floor(((i + 1) * arr.length) / numChunks);
      const slice = arr.slice(start, end);
      if (slice.length > 0) out.push(slice);
    }
    return decollideMicroLessonVisualCues(out);
  };

  const chunkWithTarget = (arr: WordItem[], target: number): WordItem[][] => {
    if (arr.length === 0) return [];
    const numChunks = Math.max(
      1,
      Math.ceil(arr.length / targetWordsPerLesson),
      Math.round(arr.length / target),
    );
    const out: WordItem[][] = [];
    for (let i = 0; i < numChunks; i++) {
      const start = Math.floor((i * arr.length) / numChunks);
      const end = Math.floor(((i + 1) * arr.length) / numChunks);
      const slice = arr.slice(start, end);
      if (slice.length > 0) out.push(slice);
    }
    return out;
  };

  const coreIdSet = new Set<string>(coreWords.map((w) => w.id));
  const combinedTopicWords: WordItem[] = [];
  const seenId = new Set<string>();
  for (const w of [...coreWords, ...myOrphans]) {
    if (!seenId.has(w.id)) {
      seenId.add(w.id);
      combinedTopicWords.push(w);
    }
  }
  const effectiveAll =
    combinedTopicWords.length > 0 ? combinedTopicWords : stageWords.slice(topicPos * 6, topicPos * 6 + 6);
  const origIdxMap = new Map<string, number>(effectiveAll.map((w, idx) => [w.id, idx]));

  const oneCharAll = effectiveAll.filter((w) => hanziLengthTier(w.hanzi) === 1);
  const twoCharAll = effectiveAll.filter((w) => hanziLengthTier(w.hanzi) === 2);
  const threePlusAll = effectiveAll.filter((w) => hanziLengthTier(w.hanzi) === 3);

  const priorKnownChars = new Set<string>();
  for (const sw of stageWords) {
    if (typeof sw.topicId === 'number' && sw.topicId < topicId) {
      for (const ch of extractHanziChars(sw.hanzi)) priorKnownChars.add(ch);
    }
  }

  // Đếm tần suất chữ đơn làm gốc trong mọi từ ghép 2+ chữ của chủ đề để ưu tiên dạy trước
  const rootUseCount = new Map<string, number>();
  for (const w of [...twoCharAll, ...threePlusAll]) {
    for (const ch of new Set(extractHanziChars(w.hanzi))) {
      rootUseCount.set(ch, (rootUseCount.get(ch) ?? 0) + 1);
    }
  }

  // ── TẦNG 1: 100% CHỮ ĐƠN 1 CHỮ (học sạch trước khi bước sang bất kỳ từ 2 chữ nào) ──
  oneCharAll.sort((a, b) => {
    const pa = priorityRank(a.hanzi);
    const pb = priorityRank(b.hanzi);
    if (pa !== pb) return pa - pb;
    const ca = coreIdSet.has(a.id) ? 0 : 1;
    const cb = coreIdSet.has(b.id) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const ua = rootUseCount.get(a.hanzi) ?? 0;
    const ub = rootUseCount.get(b.hanzi) ?? 0;
    if (ua !== ub) return ub - ua;
    return (origIdxMap.get(a.id) ?? 0) - (origIdxMap.get(b.id) ?? 0);
  });

  const knownAfterOne = new Set(priorKnownChars);
  for (const w of oneCharAll) for (const ch of extractHanziChars(w.hanzi)) knownAfterOne.add(ch);

  // ── TẦNG 2: 100% TỪ GHÉP 2 CHỮ (cốt lõi -> mở rộng, chỉ cân đối nội bộ trong tầng 2 chữ) ──
  const twoCharCoreRaw = twoCharAll.filter((w) => coreIdSet.has(w.id));
  const twoCharExpandRaw = twoCharAll.filter((w) => !coreIdSet.has(w.id));

  const twoCharCore = sortCompoundsByDependency(twoCharCoreRaw, knownAfterOne, priorityRank, origIdxMap);
  const twoCharExpand = sortCompoundsByDependency(twoCharExpandRaw, knownAfterOne, priorityRank, origIdxMap);

  if (twoCharCore.length > 0 && (twoCharCore.length < 4 || twoCharCore.length === 7) && twoCharExpand.length > 0) {
    const targetLen = twoCharCore.length < 4 ? 4 : 8;
    const need = Math.min(targetLen - twoCharCore.length, twoCharExpand.length);
    twoCharCore.push(...twoCharExpand.splice(0, need));
  }
  if (twoCharExpand.length > 0 && twoCharExpand.length < 4 && twoCharCore.length > 0) {
    twoCharCore.push(...twoCharExpand.splice(0, twoCharExpand.length));
  }
  if (twoCharExpand.length === 7 && twoCharCore.length > 0) {
    twoCharCore.push(twoCharExpand.shift()!);
  }

  // ── TẦNG 3: 100% CỤM 3+ CHỮ (3 chữ trước 4+ chữ, TUYỆT ĐỐI không mượn từ 2 chữ trộn vào!) ──
  const knownAfterTwo = new Set(knownAfterOne);
  for (const w of [...twoCharCore, ...twoCharExpand]) {
    for (const ch of extractHanziChars(w.hanzi)) knownAfterTwo.add(ch);
  }
  const exactThree = threePlusAll.filter((w) => (extractHanziChars(w.hanzi).length || w.hanzi.length) === 3);
  const fourPlus = threePlusAll.filter((w) => (extractHanziChars(w.hanzi).length || w.hanzi.length) >= 4);
  const threeOrdered = sortCompoundsByDependency(exactThree, knownAfterTwo, priorityRank, origIdxMap);
  const fourPlusOrdered = sortCompoundsByDependency(fourPlus, knownAfterTwo, priorityRank, origIdxMap);
  const threePlusOrdered = [...threeOrdered, ...fourPlusOrdered];

  const lessons: CompiledMicroLesson[] = [];

  const pushExpandCompounds = (
    expTwo: WordItem[],
    threeArr: WordItem[],
    twoLabelPrefix: string,
    threeLabelPrefix: string,
  ) => {
    const twoExpSlices = chunkBalanced(expTwo);
    twoExpSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `${twoLabelPrefix} · Phần ${idx + 1}`,
        words: chunk,
        isCore: false,
        groupKey: 'expand',
        groupTitleVi: 'Mở rộng từ vựng',
      });
    });

    const threeSlices = chunkBalanced(threeArr);
    threeSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: threeSlices.length > 1 ? `${threeLabelPrefix} · Phần ${idx + 1}` : threeLabelPrefix,
        words: chunk,
        isCore: false,
        groupKey: 'expand',
        groupTitleVi: 'Mở rộng từ vựng',
      });
    });
  };

  if (!isBctTrack && !isNcTrack && topicId === 1 && oneCharAll.length >= 13) {
    // Chủ đề 1: L1–L3 giữ nguyên 13 chữ đơn nền tảng (你我好吗 | 很是不他 | 您人请见们),
    // nối tiếp toàn bộ chữ đơn còn lại của Chủ đề 1 cho xong 100% Bậc 1 trước khi mở Bậc 2 (你好...)!
    const t1PinnedOne = oneCharAll.slice(0, 13);
    const t1RestOne = oneCharAll.slice(13);

    const pinnedSlices = chunkWithTarget(t1PinnedOne, 4);
    const oneLabels = [
      'Chữ đơn nền tảng 1 (你 · 我 · 好 · 吗)',
      'Chữ đơn nối câu 2 (很 · 是 · 不 · 他)',
      'Chữ đơn xưng hô & lịch sự 3 (您 · 人 · 请 · 见 · 们)',
    ];
    pinnedSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: oneLabels[idx] ?? `Chữ đơn 1 chữ · Phần ${idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'core',
        groupTitleVi: 'Bậc 1 · Chữ đơn 1 chữ',
      });
    });

    const restOneSlices = chunkBalanced(t1RestOne);
    restOneSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `Chữ đơn 1 chữ · Phần ${pinnedSlices.length + idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'core',
        groupTitleVi: 'Bậc 1 · Chữ đơn 1 chữ',
      });
    });

    const twoCoreSlices = decollideMicroLessonVisualCues(chunkWithTarget(twoCharCore, 4.5));
    twoCoreSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `Từ ghép 2 chữ · Phần ${idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'dialogue',
        groupTitleVi: 'Bậc 2 · Ghép từ 2 chữ',
      });
    });

    pushExpandCompounds(
      twoCharExpand,
      threePlusOrdered,
      'Mở rộng từ ghép 2 chữ',
      'Cụm giao tiếp 3 chữ (早上好 · 不客气)',
    );
  } else if (oneCharAll.length > 0) {
    const oneSlices =
      !isBctTrack && !isNcTrack && topicId === 3 && oneCharAll.length >= 15
        ? [...chunkWithTarget(oneCharAll.slice(0, 15), 5), ...chunkBalanced(oneCharAll.slice(15))]
        : chunkBalanced(oneCharAll);
    oneSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `Chữ đơn 1 chữ · Phần ${idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'core',
        groupTitleVi: 'Bậc 1 · Chữ đơn 1 chữ',
      });
    });

    const twoCoreSlices = chunkBalanced(twoCharCore);
    twoCoreSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `Từ ghép 2 chữ · Phần ${idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'dialogue',
        groupTitleVi: 'Bậc 2 · Ghép từ 2 chữ',
      });
    });

    pushExpandCompounds(twoCharExpand, threePlusOrdered, 'Mở rộng từ ghép 2 chữ', 'Cụm từ 3+ chữ');
  } else {
    // Chủ đề nâng cao / BCT không có chữ đơn 1 chữ
    const twoCoreSlices = chunkBalanced(twoCharCore);
    const coreSplitAt = Math.ceil(twoCoreSlices.length / 2);
    twoCoreSlices.forEach((chunk, idx) => {
      const inSecondGroup = twoCoreSlices.length >= 4 && idx >= coreSplitAt;
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: inSecondGroup ? `Giao tiếp · Phần ${idx - coreSplitAt + 1}` : `Từ cốt lõi · Phần ${idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: inSecondGroup ? 'dialogue' : 'core',
        groupTitleVi: inSecondGroup ? 'Giao tiếp ứng dụng' : 'Từ vựng cốt lõi',
      });
    });

    const threeCore = threePlusOrdered.filter((w) => coreIdSet.has(w.id));
    const threeExp = threePlusOrdered.filter((w) => !coreIdSet.has(w.id));
    if (twoCoreSlices.length === 0 && threeCore.length > 0) {
      chunkBalanced(threeCore).forEach((chunk, idx) => {
        lessons.push({
          lessonIndex: lessons.length + 1,
          labelVi: `Từ cốt lõi · Phần ${idx + 1}`,
          words: chunk,
          isCore: true,
          groupKey: 'core',
          groupTitleVi: 'Từ vựng cốt lõi',
        });
      });
      pushExpandCompounds(twoCharExpand, threeExp, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    } else {
      pushExpandCompounds(twoCharExpand, threePlusOrdered, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    }
  }

  return lessons;
}

/**
 * Kiểm định bất biến tháp cứng 1 → 2 → 3+ trên toàn bộ danh sách bài của 1 chủ đề:
 * 1. 0 đảo ngược chữ gốc (không có chữ đơn nào đứng sau từ ghép chứa chính nó trong cùng chủ đề).
 * 2. Đơn điệu nghiêm ngặt 1 → 2 → 3+ xuyên suốt TOÀN BỘ chủ đề (không tụt ngược về 1 chữ sau khi đã lên 2 chữ).
 * 3. 0 bài trộn độ dài giữa các tầng (1 chữ, 2 chữ, 3+ chữ luôn tách bạch).
 * 4. 0 từ >= 2 chữ trong `Bậc 1 · Chữ đơn 1 chữ`, 0 cụm 3+ chữ trong `Bậc 2 · Ghép từ 2 chữ`.
 */
export function validateStaircaseTopicOrder(micros: readonly CompiledMicroLesson[]): string[] {
  const errors: string[] = [];
  const singlePos = new Map<string, number>();
  for (let i = 0; i < micros.length; i++) {
    for (const w of micros[i].words) {
      if (hanziLengthTier(w.hanzi) === 1 && !singlePos.has(w.hanzi)) {
        singlePos.set(w.hanzi, i);
      }
    }
  }
  let prevMaxTier = 0;
  for (let i = 0; i < micros.length; i++) {
    const ml = micros[i];
    if (ml.words.length === 0) continue;
    const tiers = ml.words.map((w) => hanziLengthTier(w.hanzi));
    const minT = Math.min(...tiers);
    const maxT = Math.max(...tiers);

    if (ml.groupTitleVi === 'Bậc 1 · Chữ đơn 1 chữ' && maxT > 1) {
      errors.push(`L${ml.lessonIndex}: multi-char word inside Bậc 1`);
    }
    if (ml.groupTitleVi === 'Bậc 2 · Ghép từ 2 chữ' && (minT < 2 || maxT > 2)) {
      errors.push(`L${ml.lessonIndex}: non-2-char word inside Bậc 2`);
    }
    if (minT !== maxT) {
      errors.push(`L${ml.lessonIndex} (${ml.groupKey}): mixed char tiers [${minT}..${maxT}] in same lesson`);
    }
    if (minT < prevMaxTier) {
      errors.push(`L${ml.lessonIndex} (${ml.groupKey}): tier=${minT} < prevMaxTier=${prevMaxTier} (pyramid inversion)`);
    }
    prevMaxTier = Math.max(prevMaxTier, maxT);

    for (const w of ml.words) {
      if (hanziLengthTier(w.hanzi) < 2) continue;
      for (const ch of extractHanziChars(w.hanzi)) {
        const sIdx = singlePos.get(ch);
        if (sIdx !== undefined && sIdx > i) {
          errors.push(`L${ml.lessonIndex}: compound "${w.hanzi}" appears BEFORE 1-char root "${ch}" at L${sIdx + 1}`);
        }
      }
    }
  }
  return errors;
}

/**
 * Bóc tách hình vị từng chữ Hán cho 1 từ ghép >= 2 chữ (dùng chung ở DuoLessonScreen & BandLessonScreen):
 * Giúp người học luôn hiểu nghĩa & âm từng chữ con (cả 71 chữ Loại B phụ thuộc như 师, 谢, 咖, 啡) trước khi ghép từ!
 */
export function buildMorphemeBreakdown(
  hanzi: string,
  lookupByChar: ReadonlyMap<string, { pinyin?: string; meaningVi?: string; hanViet?: string }>,
  taughtSingleChars?: ReadonlySet<string>,
  literalViHint?: string,
): MorphemeChip[] {
  const chars = extractHanziChars(hanzi);
  if (chars.length < 2) return [];

  // Trích chú thích từng chữ từ `literalVi` nếu có (vd: "老 (lão/kính trọng) + 师 (thầy)")
  const literalGlossByChar = new Map<string, string>();
  if (literalViHint) {
    const matches = literalViHint.matchAll(/([\u4e00-\u9fff])\s*\(([^)]+)\)/g);
    for (const m of matches) {
      if (m[1] && m[2]) literalGlossByChar.set(m[1], m[2].trim());
    }
  }

  return chars.map((ch) => {
    const info = lookupByChar.get(ch);
    const shortMeaning =
      literalGlossByChar.get(ch) ||
      (info?.meaningVi ? info.meaningVi.split(/[;,·(]/)[0].trim() : '') ||
      (info?.hanViet ? `Hán–Việt: ${info.hanViet}` : 'chữ thành phần');
    return {
      char: ch,
      pinyin: info?.pinyin || pinyinForHanzi(ch) || '',
      meaningVi: shortMeaning,
      hanViet: info?.hanViet,
      isTaughtSingle: Boolean(taughtSingleChars?.has(ch)),
    };
  });
}
