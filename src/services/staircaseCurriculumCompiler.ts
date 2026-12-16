/**
 * Bộ Biên Dịch Giáo Trình Bậc Thang Xoắn Ốc Vi Mô (`staircaseCurriculumCompiler.ts`):
 * - Lõi duy nhất dùng chung cho:
 *   1) Lộ trình 4 Chặng ZH (`duoSessionGenerator.ts`)
 *   2) Lộ trình 10 Bậc (`tenBandCurriculumEngine.ts` + `BandLessonScreen.ts`)
 *   3) Nhà máy sinh bài mới trong tương lai (`scripts/ai-content-factory.mjs`)
 * - Bảo đảm đồng thời 4 bất biến sư phạm:
 *   (A) 0 đảo ngược chữ gốc cùng chủ đề: mọi chữ đơn Loại A xuất hiện trong từ ghép đều đứng TRƯỚC từ ghép đó.
 *   (B) Sóng xoắn ốc vi mô (Micro-Spiral Waves): thay vì nhồi 8 bài 1 chữ liên tiếp mới được học "你好",
 *       mỗi chủ đề tách thành Sóng 1 (Chữ đơn cốt lõi + chữ gốc của Bậc 2 → Ghép ngay 2 chữ Bậc 2)
 *       và Sóng 2 (Chữ đơn mở rộng → Ghép ngay 2 chữ mở rộng → Cụm 3+ chữ ở cuối cùng).
 *   (C) 0 cụm 3 chữ ẩn trong "Bậc 2 · Ghép từ 2 chữ" & 0 va chạm icon minh hoạ trong cùng bài.
 *   (D) Bóc tách hình vị (`buildMorphemeBreakdown`) cho 100% từ ghép >= 2 chữ (giải mã cả 71 chữ Loại B phụ thuộc).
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

function hasVisualCueOverlap(a: WordItem[], b: WordItem[]): boolean {
  const cuesA = new Set(
    a.map((w) => getVisualCueForMeaning(w.meaningVi, w.hanzi).id).filter((id) => id && id !== 'word-card'),
  );
  return b.some((w) => {
    const cid = getVisualCueForMeaning(w.meaningVi, w.hanzi).id;
    return Boolean(cid && cid !== 'word-card' && cuesA.has(cid));
  });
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

/**
 * Biên dịch 1 chủ đề theo **Bậc Thang Xoắn Ốc Vi Mô (Micro-Spiral Compositional Waves)**:
 * - Sóng 1 (`core` → `dialogue`): CHỈ dạy các chữ đơn lõi + chữ đơn gốc trực tiếp tạo nên `twoCharCore`,
 *   rồi lập tức ghép sang `Bậc 2 · Ghép từ 2 chữ` (kéo `你好` từ Bài 9 về Bài 5, `名字/中国` từ Bài 7 về Bài 3!).
 * - Sóng 2 (`expand`): dạy các chữ đơn mở rộng (vd `电, 话, 课, 书`) TRƯỚC → lập tức ghép 2 chữ mở rộng (`电话, 上课`) → Cụm 3+ chữ cuối cùng!
 * - Giữ nguyên **0 đảo ngược chữ gốc** trên 100% chủ đề và mọi bài 4–6 từ (trừ kho tổng < 4 từ).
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

  const oneCharAll = effectiveAll.filter((w) => w.hanzi.length === 1);
  const twoCharAll = effectiveAll.filter((w) => w.hanzi.length === 2);
  const threePlusAll = effectiveAll.filter((w) => w.hanzi.length >= 3);

  // Tách 2 chữ thành Sóng 1 (`twoCharCoreRaw`) và Sóng 2 (`twoCharExpandRaw`)
  const twoCharCoreRaw = twoCharAll.filter((w) => coreIdSet.has(w.id));
  const twoCharExpandRaw = twoCharAll.filter((w) => !coreIdSet.has(w.id));

  // Nếu twoCharCoreRaw bị lẻ (< 4 hoặc === 7) và còn twoCharExpandRaw, mượn trước những từ ghép dùng ít chữ mới nhất
  const priorKnownChars = new Set<string>();
  for (const sw of stageWords) {
    if (typeof sw.topicId === 'number' && sw.topicId < topicId) {
      for (const ch of extractHanziChars(sw.hanzi)) priorKnownChars.add(ch);
    }
  }

  // Phân chia 1 chữ thành Sóng 1 (`oneCharWave1`: chữ đơn core + chữ đơn là thành phần của `twoCharCoreRaw`)
  // và Sóng 2 (`oneCharWave2`: chữ đơn mở rộng còn lại, sẽ dạy TRƯỚC mọi từ 2 chữ & 3 chữ mở rộng!)
  const neededByWave1Compounds = new Set<string>();
  for (const w of twoCharCoreRaw) {
    for (const ch of extractHanziChars(w.hanzi)) neededByWave1Compounds.add(ch);
  }
  const expandRootUseCount = new Map<string, number>();
  for (const w of [...twoCharExpandRaw, ...threePlusAll]) {
    for (const ch of new Set(extractHanziChars(w.hanzi))) {
      expandRootUseCount.set(ch, (expandRootUseCount.get(ch) ?? 0) + 1);
    }
  }
  const wave1RootUseCount = new Map<string, number>();
  for (const w of twoCharCoreRaw) {
    for (const ch of new Set(extractHanziChars(w.hanzi))) {
      wave1RootUseCount.set(ch, (wave1RootUseCount.get(ch) ?? 0) + 1);
    }
  }

  const oneCharWave1: WordItem[] = [];
  const oneCharWave2: WordItem[] = [];
  for (const w of oneCharAll) {
    if (coreIdSet.has(w.id) || neededByWave1Compounds.has(w.hanzi)) {
      oneCharWave1.push(w);
    } else {
      oneCharWave2.push(w);
    }
  }

  // Bảo đảm Sóng 1 và Sóng 2 chữ đơn không bị lẻ (< 4 hoặc === 7) khi có thể cân đối giữa 2 sóng
  // (ưu tiên kéo thêm chữ gốc dùng nhiều nhất từ Wave 2 sang Wave 1 nếu Wave 1 đang lẻ)
  oneCharWave2.sort((a, b) => {
    const pa = priorityRank(a.hanzi);
    const pb = priorityRank(b.hanzi);
    if (pa !== pb) return pa - pb;
    const ua = expandRootUseCount.get(a.hanzi) ?? 0;
    const ub = expandRootUseCount.get(b.hanzi) ?? 0;
    if (ua !== ub) return ub - ua;
    return (origIdxMap.get(a.id) ?? 0) - (origIdxMap.get(b.id) ?? 0);
  });

  if (oneCharWave1.length > 0 && oneCharWave1.length < 4 && oneCharWave2.length > 0) {
    const pull = Math.min(4 - oneCharWave1.length, oneCharWave2.length);
    oneCharWave1.push(...oneCharWave2.splice(0, pull));
  }
  if (oneCharWave1.length === 7 && oneCharWave2.length > 0) {
    oneCharWave1.push(oneCharWave2.shift()!);
  }
  if (oneCharWave2.length > 0 && oneCharWave2.length < 4 && oneCharWave1.length > 0) {
    // Nếu Wave 2 chỉ còn 1–3 chữ đơn lẻ, đưa lên Wave 1 để không có bài 1–3 từ lẻ
    oneCharWave1.push(...oneCharWave2.splice(0, oneCharWave2.length));
  }
  if (oneCharWave2.length === 7 && oneCharWave1.length > 0) {
    oneCharWave1.push(oneCharWave2.shift()!);
  }

  oneCharWave1.sort((a, b) => {
    const pa = priorityRank(a.hanzi);
    const pb = priorityRank(b.hanzi);
    if (pa !== pb) return pa - pb;
    const ca = coreIdSet.has(a.id) ? 0 : 1;
    const cb = coreIdSet.has(b.id) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const ua = wave1RootUseCount.get(a.hanzi) ?? 0;
    const ub = wave1RootUseCount.get(b.hanzi) ?? 0;
    if (ua !== ub) return ub - ua;
    return (origIdxMap.get(a.id) ?? 0) - (origIdxMap.get(b.id) ?? 0);
  });

  // Lập lịch topo phụ thuộc i+1 cho 2 chữ Sóng 1 dựa trên (priorKnownChars + oneCharWave1)
  const knownAfterWave1 = new Set(priorKnownChars);
  for (const w of oneCharWave1) for (const ch of extractHanziChars(w.hanzi)) knownAfterWave1.add(ch);

  const twoCharCore = sortCompoundsByDependency(twoCharCoreRaw, knownAfterWave1, priorityRank, origIdxMap);

  // Lập lịch Sóng 2: cộng thêm oneCharWave2 vào tập đã biết TRƯỚC khi lập lịch twoCharExpand & threePlus
  const knownAfterWave2 = new Set(knownAfterWave1);
  for (const w of oneCharWave2) for (const ch of extractHanziChars(w.hanzi)) knownAfterWave2.add(ch);

  const twoCharExpand = sortCompoundsByDependency(twoCharExpandRaw, knownAfterWave2, priorityRank, origIdxMap);
  const threePlusOrdered = sortCompoundsByDependency(threePlusAll, knownAfterWave2, priorityRank, origIdxMap);

  // Cân đối kích thước `twoCharCore` (< 4 hoặc === 7): chỉ mượn từ `twoCharExpand` KHÔNG chứa chữ nằm trong `oneCharWave2`
  // (bảo vệ tuyệt đối 0 đảo ngược chữ gốc!)
  const wave2OneSet = new Set(oneCharWave2.map((w) => w.hanzi));
  if (twoCharCore.length > 0 && (twoCharCore.length < 4 || twoCharCore.length === 7) && twoCharExpand.length > 0) {
    const targetLen = twoCharCore.length < 4 ? 4 : 8;
    const need = targetLen - twoCharCore.length;
    let moved = 0;
    for (let i = 0; i < twoCharExpand.length && moved < need; ) {
      const cand = twoCharExpand[i];
      const usesWave2Root = extractHanziChars(cand.hanzi).some((c) => wave2OneSet.has(c));
      if (!usesWave2Root) {
        twoCharCore.push(twoCharExpand.splice(i, 1)[0]);
        moved += 1;
      } else {
        i += 1;
      }
    }
    // Nếu không đủ từ không phụ thuộc Wave 2, kéo chữ gốc tương ứng từ Wave 2 sang Wave 1 trước khi mượn!
    while (moved < need && twoCharExpand.length > 0) {
      const cand = twoCharExpand.shift()!;
      for (const ch of extractHanziChars(cand.hanzi)) {
        const w2Idx = oneCharWave2.findIndex((w) => w.hanzi === ch);
        if (w2Idx >= 0) {
          oneCharWave1.push(oneCharWave2.splice(w2Idx, 1)[0]);
          wave2OneSet.delete(ch);
        }
      }
      twoCharCore.push(cand);
      moved += 1;
    }
    // Tránh để sót 1–3 chữ lẻ ở oneCharWave2 sau khi kéo
    if (oneCharWave2.length > 0 && oneCharWave2.length < 4) {
      oneCharWave1.push(...oneCharWave2.splice(0, oneCharWave2.length));
    }
  }

  const lessons: CompiledMicroLesson[] = [];

  const pushExpandWave = (
    expOne: WordItem[],
    expTwo: WordItem[],
    threeArr: WordItem[],
    twoLabelPrefix: string,
    threeLabelPrefix: string,
  ) => {
    // 1. Chữ đơn mở rộng (Sóng 2) đi TRƯỚC mọi từ ghép mở rộng
    const expOneSlices = chunkBalanced(expOne);
    expOneSlices.forEach((chunk, idx) => {
      lessons.push({
        lessonIndex: lessons.length + 1,
        labelVi: `Chữ đơn mở rộng · Phần ${idx + 1}`,
        words: chunk,
        isCore: false,
        groupKey: 'expand',
        groupTitleVi: 'Mở rộng từ vựng',
      });
    });

    // 2. Từ ghép 2 chữ mở rộng -> Cụm 3+ chữ cuối cùng
    const workTwo = [...expTwo];
    let workThree = [...threeArr];
    if (workThree.length > 0 && (workThree.length < 4 || workThree.length === 7) && workTwo.length > 0) {
      const targetLen = workThree.length < 4 ? 4 : 8;
      const borrow = Math.min(targetLen - workThree.length, workTwo.length);
      const threeCues = new Set(
        workThree.map((w) => getVisualCueForMeaning(w.meaningVi, w.hanzi).id).filter((id) => id && id !== 'word-card'),
      );
      const borrowed: WordItem[] = [];
      for (let b = 0; b < borrow && workTwo.length > 0; b++) {
        let pickIdx = workTwo.length - 1;
        for (let k = workTwo.length - 1; k >= 0; k--) {
          const cid = getVisualCueForMeaning(workTwo[k].meaningVi, workTwo[k].hanzi).id;
          if (cid === 'word-card' || !threeCues.has(cid)) {
            pickIdx = k;
            break;
          }
        }
        const [item] = workTwo.splice(pickIdx, 1);
        const ic = getVisualCueForMeaning(item.meaningVi, item.hanzi).id;
        if (ic && ic !== 'word-card') threeCues.add(ic);
        borrowed.unshift(item);
      }
      workThree = [...borrowed, ...workThree];
    }
    if (
      workTwo.length > 0 &&
      workTwo.length < 4 &&
      workThree.length >= 4 &&
      workTwo.length + workThree.length <= 6 &&
      !hasVisualCueOverlap(workTwo, workThree)
    ) {
      workThree = [...workTwo, ...workThree];
      workTwo.length = 0;
    }

    const twoExpSlices = chunkBalanced(workTwo);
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

    const threeSlices = chunkBalanced(workThree);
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

  if (!isBctTrack && !isNcTrack && topicId === 1 && oneCharWave1.length >= 13) {
    // Chủ đề 1 (Sóng 1 siêu mượt):
    // L1–L3 giữ nguyên 你我好吗 / 很是不他 / 您人请见们; L4–L5 chỉ dạy đúng chữ gốc của Bậc 2 (上, 早, 问, 再, 坐, 老, 高, 大)
    // -> NGAY L5/L6 ghép luôn 你好, 再见, 请问, 请坐! Không còn bắt cày 8 bài 1 chữ liên tiếp!
    const t1PinnedOne = oneCharWave1.slice(0, 13);
    const t1RestOne = oneCharWave1.slice(13);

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
        labelVi: `Chữ đơn gốc ghép từ · Phần ${pinnedSlices.length + idx + 1}`,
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

    // Nếu twoCharExpand có đúng 7 từ và không phụ thuộc oneCharWave2, đẩy 1 từ lên cuối Bậc 2 nếu còn chỗ
    if (
      twoCharExpand.length === 7 &&
      twoCoreSlices.length > 0 &&
      lessons[lessons.length - 1].words.length < 6 &&
      !extractHanziChars(twoCharExpand[0].hanzi).some((c) => wave2OneSet.has(c))
    ) {
      lessons[lessons.length - 1].words.push(twoCharExpand.shift()!);
    }

    pushExpandWave(
      oneCharWave2,
      twoCharExpand,
      threePlusOrdered,
      'Mở rộng từ ghép 2 chữ',
      'Cụm giao tiếp 3 chữ (早上好 · 不客气)',
    );
  } else if (oneCharWave1.length > 0) {
    const oneSlices =
      !isBctTrack && !isNcTrack && topicId === 3 && oneCharWave1.length >= 15
        ? [...chunkWithTarget(oneCharWave1.slice(0, 15), 5), ...chunkBalanced(oneCharWave1.slice(15))]
        : chunkBalanced(oneCharWave1);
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

    if (
      twoCharExpand.length === 7 &&
      twoCoreSlices.length > 0 &&
      lessons[lessons.length - 1].words.length < 6 &&
      !extractHanziChars(twoCharExpand[0].hanzi).some((c) => wave2OneSet.has(c))
    ) {
      lessons[lessons.length - 1].words.push(twoCharExpand.shift()!);
    }

    pushExpandWave(oneCharWave2, twoCharExpand, threePlusOrdered, 'Mở rộng từ ghép 2 chữ', 'Cụm từ 3+ chữ');
  } else {
    // Chủ đề nâng cao / BCT không có chữ đơn 1 chữ ở Sóng 1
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
      pushExpandWave(oneCharWave2, twoCharExpand, threeExp, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    } else {
      pushExpandWave(oneCharWave2, twoCharExpand, threePlusOrdered, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    }
  }

  return lessons;
}

/**
 * Kiểm định bất biến bậc thang trên danh sách bài đã biên dịch của 1 chủ đề:
 * 1. 0 đảo ngược chữ gốc (không có chữ đơn nào đứng sau từ ghép chứa chính nó trong cùng chủ đề).
 * 2. 0 cụm 3+ chữ ẩn trong Bậc 2 (`Bậc 2 · Ghép từ 2 chữ`).
 * 3. Đơn điệu độ dài bên trong Sóng 1 (`core` + `dialogue`) và bên trong Sóng 2 (`expand`).
 */
export function validateStaircaseTopicOrder(micros: readonly CompiledMicroLesson[]): string[] {
  const errors: string[] = [];
  const singlePos = new Map<string, number>();
  for (let i = 0; i < micros.length; i++) {
    for (const w of micros[i].words) {
      if (w.hanzi.length === 1 && !singlePos.has(w.hanzi)) {
        singlePos.set(w.hanzi, i);
      }
    }
  }
  for (let i = 0; i < micros.length; i++) {
    const ml = micros[i];
    if (ml.groupTitleVi === 'Bậc 2 · Ghép từ 2 chữ' && ml.words.some((w) => w.hanzi.length > 2)) {
      errors.push(`L${ml.lessonIndex}: 3+-char word inside Bậc 2`);
    }
    for (const w of ml.words) {
      if (w.hanzi.length < 2) continue;
      for (const ch of extractHanziChars(w.hanzi)) {
        const sIdx = singlePos.get(ch);
        if (sIdx !== undefined && sIdx > i) {
          errors.push(`L${ml.lessonIndex}: compound "${w.hanzi}" appears BEFORE 1-char root "${ch}" at L${sIdx + 1}`);
        }
      }
    }
  }
  // Kiểm đơn điệu trong từng sóng (Sóng 1: core+dialogue; Sóng 2: expand)
  for (const waveCheck of [
    micros.filter((m) => m.groupKey !== 'expand'),
    micros.filter((m) => m.groupKey === 'expand'),
  ]) {
    let prevMax = 0;
    for (const ml of waveCheck) {
      const lens = ml.words.map((w) => Math.min(3, Math.max(1, w.hanzi.length)));
      const minL = Math.min(...lens);
      const maxL = Math.max(...lens);
      if (minL < prevMax) {
        errors.push(`L${ml.lessonIndex} (${ml.groupKey}): len=${minL} < prevMax=${prevMax} within same wave`);
      }
      prevMax = Math.max(prevMax, maxL);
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
