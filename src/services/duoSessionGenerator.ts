/**
 * Lõi Sư Phạm Duolingo Mandarin cho Yubao (`duoSessionGenerator.ts`):
 * - Mở khóa & phân bổ 100% kho từ vựng của 4 chặng (1.315 từ Chuẩn + BCT/Nâng cao) vào các bài nhỏ 3 phút.
 * - Mini-Birdbrain + Micro-Scaffolding (cùng cụm 5-6 từ đi từ nhận diện -> nghe thuần -> ngữ cảnh -> sản xuất).
 * - Sinh đáp án nhiễu thông minh (Plausible Distractors: cùng chủ đề / cùng bộ thủ / gần âm).
 * - Nhận diện 5 thanh (gồm thanh nhẹ), 20 cặp thanh điệu và 3 quy tắc biến điệu (3+3, 不, 一).
 * - Smart Mistake Coach: phát hiện 6 bẫy ngữ pháp ngược Việt -> Trung + trích `vsVietnameseVi`, `commonMistakeVi`, `mnemonic`.
 * - Chấm câu gõ bàn phím linh hoạt (đồng nghĩa tiếng Việt, dung sai Levenshtein <= 1, chấp nhận Pinyin/Hán tự).
 */

import type { RadicalsBundle } from './contentLoader';
import zhTone3Catalog from '../data/zhTone3Catalog.json';
import {
  computeDistractorBalanceScore,
  normalizeOptionGlossForChoice,
  selectRotatedTopWindow,
} from './distractorBalance';
import {
  analyzeZhDistractorRelation,
  detectSenseOverlap,
  inferPrebakedZhOptionDiag,
  normalizeExactPinyinKey,
  type DistractorRelationInfo,
  type DistractorRelationTag,
} from './distractorDiagnostics';
import { getVisualCueForMeaning } from './earlyLearnerAdapter';
import { buildRadicalAssemblyChallenge, type RadicalBuildChallenge } from './hanziEngine';
import { buildNearSynonymCoachTip, zhWordToNearSynonymUnit } from './nearSynonymEngine';
import {
  alignSentenceSyllables,
  computeZhSurfaceTonePlan,
  pickConfusableTonePairDistractors,
  selectWeightedTonePairWord,
} from './toneBreakdown';
import type { MistakeItem } from './mistakeBank';
import {
  computeSurfaceTones,
  diffHanziByChar,
  gradeChineseAnswer,
  gradePinyinTwoLayer,
  gradeVietnameseTranslation,
  levenshtein,
  normalizePinyinInput,
  normalizeViAnswer,
  type ChineseGradeResult,
  type HanziCharDiffResult,
} from './translationGrader';
import {
  buildTaughtLexicon,
  buildTaughtViDistractors,
  selectOrComposeCurriculumSentence,
  validateSentenceAgainstTaught,
} from './sentenceCurriculumGate';

export { diffHanziByChar, type HanziCharDiffResult };
import type { CurriculumMeta, GrammarSpotlight, LessonItem, PatternItem, WordItem } from '../types/curriculum';
import { pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

export { computeSurfaceTones, gradePinyinTwoLayer, levenshtein, normalizePinyinInput, normalizeViAnswer };

export type DuoQuestionKind =
  | 'listen-meaning'
  | 'meaning-to-hanzi'
  | 'listen-hanzi'
  | 'listen-tap'
  | 'match-pairs'
  | 'word-bank'
  | 'translate-zh-vi'
  | 'tone-identify'
  | 'tone-pair'
  | 'cloze-blank'
  | 'radical-build'
  | 'stroke-mini'
  | 'quick-speak';

export interface DuoOption {
  label: string;
  sub?: string;
  value: string;
  /** Thẻ chẩn đoán chính cho đáp án nhiễu (YL-004). */
  diagTag?: DistractorRelationTag;
  /** Toàn bộ quan hệ chẩn đoán phát hiện được giữa nhiễu và từ đích. */
  relationTags?: DistractorRelationTag[];
  /** Chi tiết chẩn đoán phụ (vd cặp thanh '3->2', cặp âm đầu 'zh-ch'). */
  diagDetail?: string;
  /** Cờ true nếu nhiễu phải rút ngoài taught_set (khi taught_set < 4 từ). */
  untaught?: boolean;
}

export interface ScoredWordDistractor extends WordItem {
  relation: DistractorRelationInfo;
}

export interface DuoQuestion {
  id: string;
  kind: DuoQuestionKind;
  badge: string;
  promptVi: string;
  hanzi?: string;
  pinyin?: string;
  meaningVi?: string;
  audio?: string;
  sentenceHanzi?: string;
  sentencePinyin?: string;
  sentenceVi?: string;
  options?: DuoOption[];
  pairs?: { id: string; hanzi: string; pinyin: string; vi: string; audio?: string }[];
  bankTiles?: string[];
  /** Bản đồ phiên âm chuẩn ngữ cảnh cho từng thẻ từ `bankTiles` (hỗ trợ đa âm ZH & `UAT-BUG-004`). */
  bankTilePhonetics?: Record<string, string>;
  radicalChallenge?: RadicalBuildChallenge;
  strokeChar?: string;
  /** Bước 5 chuỗi Hán tự: viết từ trí nhớ không hiện nét mờ dẫn đường (sai mới bật nét mẫu). */
  hideOutline?: boolean;
  answer: string;
  explainVi: string;
  coachTipVi?: string;
  sourceWord?: WordItem;
  mistakeId?: string;
  isRetry?: boolean;
  /** Cờ true nếu đây là lượt ôn lại sau khi người học đã xem đáp án ở nấc 3 (YL-005). */
  seenAnswer?: boolean;
  /** Cờ true nếu câu này được tiêm trực tiếp từ hàng đợi thẻ FSRS đến hạn (YL-050). */
  isFsrsDue?: boolean;
  isNewWord?: boolean;
  /** Ép ẩn Pinyin trước khi trả lời (cho bài Nghe thuần / Cấp 3-4 / Huyền Thoại). */
  hidePinyinBeforeAnswer?: boolean;
  /** Cờ true nếu câu hỏi có bất kỳ đáp án nhiễu nào lấy ngoài taught_set (YL-001). */
  hasUntaughtDistractor?: boolean;
  /** Tầng nguồn câu trong `selectOrComposeCurriculumSentence` (1 = ví dụ gốc của sourceWord, 2/3 = câu đã học của topic hoặc câu tự ghép). */
  curriculumSentenceTier?: 1 | 2 | 3;
}

export interface TopicMicroLesson {
  lessonIndex: number; // 1..N
  labelVi: string;
  words: WordItem[];
  isCore: boolean;
  /** Nhóm chặng trên đường Path (để gom 2–4 bài 5–6 từ vào 1 Node có vòng tròn tiến độ kiểu Duolingo). */
  groupKey: 'core' | 'dialogue' | 'expand';
  groupTitleVi: string;
}

/**
 * Phân bổ 100% kho `stageWords` vào các Chủ đề thuộc Chặng đó, rồi chia mỗi Chủ đề thành
 * các Bài học siêu nhỏ chuẩn Duolingo / HelloChinese (5–6 từ mới/bài, tối đa 7 từ)
 * để KHÔNG BAO GIỜ nhồi 24 từ vào 1 bài và KHÔNG bỏ sót bất kỳ từ nào trong 1.315 từ!
 */
const microLessonsMemoByWords = new WeakMap<WordItem[], Map<string, TopicMicroLesson[]>>();

export function buildTopicMicroLessons(
  topicId: number,
  stageTopics: { id: number }[],
  stageWords: WordItem[],
  stageLessons: LessonItem[],
): TopicMicroLesson[] {
  let byKey = microLessonsMemoByWords.get(stageWords);
  const memoKey = `${topicId}:${stageTopics.length}:${stageLessons.length}:${stageLessons[0]?.id ?? ''}`;
  const cached = byKey?.get(memoKey);
  if (cached) return cached;
  const computed = buildTopicMicroLessonsUncached(topicId, stageTopics, stageWords, stageLessons);
  if (!byKey) {
    byKey = new Map();
    microLessonsMemoByWords.set(stageWords, byKey);
  }
  byKey.set(memoKey, computed);
  return computed;
}

function buildTopicMicroLessonsUncached(
  topicId: number,
  stageTopics: { id: number }[],
  stageWords: WordItem[],
  stageLessons: LessonItem[],
): TopicMicroLesson[] {
  const wordById = new Map(stageWords.map((w) => [w.id, w]));

  // Tập tất cả wordId đã được gắn chính thức vào lesson.newWords trong chặng
  const assignedStageWordIds = new Set<string>();
  const topicCoreWordIds = new Set<string>();
  for (const l of stageLessons) {
    for (const wid of l.newWords ?? []) {
      assignedStageWordIds.add(wid);
      if (l.topicId === topicId) topicCoreWordIds.add(wid);
    }
  }

  const coreWords = Array.from(topicCoreWordIds)
    .map((id) => wordById.get(id))
    .filter((w): w is WordItem => Boolean(w));

  // A3: Với giáo trình BCT / Nâng cao, TUYỆT ĐỐI không hút từ mồ côi của giáo trình Cơ bản (vd 131 từ Chủ đề 8 cơ bản tràn vào BCT Chủ đề 8!)
  const isBctTrack = stageLessons.some((l) => /^bc-/i.test(l.id));
  const isNcTrack = stageLessons.some((l) => /^nc-/i.test(l.id));
  const orphanWords = stageWords.filter((w) => {
    if (assignedStageWordIds.has(w.id)) return false;
    if (isBctTrack) return /^w-bc-/i.test(w.id);
    if (isNcTrack) return /^w-nc-/i.test(w.id);
    return true;
  });
  const hasSemanticTags = orphanWords.some((w) => typeof w.topicId === 'number');
  let myOrphans: WordItem[];
  if (isBctTrack && coreWords.length > 0) {
    myOrphans = orphanWords.filter((w) => w.topicId === topicId);
  } else if (hasSemanticTags) {
    myOrphans = orphanWords.filter((w) => w.topicId === topicId);
  } else {
    const topicPos = Math.max(0, stageTopics.findIndex((t) => t.id === topicId));
    const topicCount = Math.max(1, stageTopics.length);
    const perTopicOrphan = Math.ceil(orphanWords.length / topicCount);
    myOrphans = orphanWords.slice(topicPos * perTopicOrphan, (topicPos + 1) * perTopicOrphan);
  }

  const topicPos = Math.max(0, stageTopics.findIndex((t) => t.id === topicId));
  const lessons: TopicMicroLesson[] = [];
  const TARGET_WORDS_PER_LESSON = 6;

  // Gỡ va chạm icon minh hoạ trong CÙNG 1 bậc độ dài (`qa:visuals`) bằng cách đổi chỗ nhẹ giữa các bài liền kề
  // cùng bậc độ dài (TUYỆT ĐỐI giữ nguyên bất biến 1 chữ → 2 chữ → 3+ chữ và không đụng các bài đã ghim đầu CĐ1/CĐ3).
  const decollideVisualCues = (slices: WordItem[][], lockedPrefixCount = 0): WordItem[][] => {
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
          // Tìm bài khác cùng bậc độ dài để hoán đổi sao cho cả hai bài đều sạch va chạm
          let swapped = false;
          for (let j = lockedPrefixCount; j < out.length && !swapped; j++) {
            if (j === i) continue;
            const cuesJ = new Set(out[j].map(cueOf).filter(Boolean));
            if (cuesJ.has(cid)) continue;
            for (let wj = 0; wj < out[j].length; wj++) {
              const cand = out[j][wj];
              const candCid = cueOf(cand);
              if (candCid && seen.has(candCid)) continue;
              // Kiểm tra lại cả bài i (ngoại trừ vị trí wi) không chứa candCid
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
  };

  // Tách mảng từ thành các cụm đều nhau ≤ 6 từ (khớp 1-1 với thẻ giới thiệu tối đa 6 từ — 0 cắt ẩn từ #7–#8!)
  const chunkBalanced = (arr: WordItem[]): WordItem[][] => {
    if (arr.length === 0) return [];
    const numChunks = Math.max(1, Math.ceil(arr.length / TARGET_WORDS_PER_LESSON));
    const out: WordItem[][] = [];
    for (let i = 0; i < numChunks; i++) {
      const start = Math.floor((i * arr.length) / numChunks);
      const end = Math.floor(((i + 1) * arr.length) / numChunks);
      const slice = arr.slice(start, end);
      if (slice.length > 0) out.push(slice);
    }
    return decollideVisualCues(out);
  };

  // Sắp từ tăng dần theo độ dài chữ (1 chữ đơn -> 2 chữ -> 3 chữ) và gom sạch theo nhóm độ dài cho Chủ đề 1
  // để người mới học từng chữ đơn (你, 我, 好, 吗 -> 很, 是, 不, 他 -> 您, 人, 请, 见, 们),
  // rồi mới lên từ ghép 2 chữ (你好, 谢谢, 再见, 老师...) và cụm 3 chữ (早上好, 不客气, 对不起, 没关系)!
  const TOPIC1_PRIORITY = [
    // Bậc 1: 1 chữ đơn (13 chữ)
    '你', '我', '好', '吗', '很', '是', '不', '他', '您', '人', '请', '见', '们',
    // Bậc 2: Từ ghép 2 chữ (9 từ)
    '你好', '谢谢', '再见', '老师', '大家', '早上', '高兴', '请问', '请坐',
    // Bậc 3: Cụm giao tiếp 3 chữ (4 cụm)
    '早上好', '不客气', '对不起', '没关系',
  ];
  const TOPIC3_PRIORITY = [
    '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '两', '个', '几', '岁', '年', '月', '号',
    '今年', '生日', '快乐',
  ];
  const priorityRank = (hanzi: string): number => {
    if (topicId === 1) {
      const idx = TOPIC1_PRIORITY.indexOf(hanzi);
      return idx >= 0 ? idx : 500;
    }
    if (topicId === 3) {
      const idx = TOPIC3_PRIORITY.indexOf(hanzi);
      return idx >= 0 ? idx : 500;
    }
    return 999;
  };

  // Chia nhóm tối đa 6 từ/bài với kích thước mục tiêu (đảm bảo 100% <= TARGET_WORDS_PER_LESSON cho qa:intro-sync)
  const chunkWithTarget = (arr: WordItem[], target: number): WordItem[][] => {
    if (arr.length === 0) return [];
    const numChunks = Math.max(
      1,
      Math.ceil(arr.length / TARGET_WORDS_PER_LESSON),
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

  // Bộ lập lịch đồ thị phụ thuộc chữ Hán i+1 (`1 chữ → 2 chữ → 3+ chữ`, gốc đơn luôn đứng trước từ ghép):
  // Tuyệt đối không dạy từ ghép 2–3 chữ rồi mới quay lại dạy chữ đơn thành phần trong cùng chủ đề!
  const extractCjkChars = (s: string): string[] => Array.from(s.replace(/[^\u4e00-\u9fff]/g, ''));

  const coreIdSet = new Set<string>(coreWords.map((w) => w.id));
  const combinedTopicWords: WordItem[] = [];
  const seenTopicWordId = new Set<string>();
  for (const w of [...coreWords, ...myOrphans]) {
    if (!seenTopicWordId.has(w.id)) {
      seenTopicWordId.add(w.id);
      combinedTopicWords.push(w);
    }
  }
  const effectiveAll =
    combinedTopicWords.length > 0 ? combinedTopicWords : stageWords.slice(topicPos * 6, topicPos * 6 + 6);

  // Đếm mức độ xuất hiện của từng chữ đơn trong các từ ghép của chính chủ đề để ưu tiên dạy chữ gốc quan trọng trước
  const compoundRootUseCount = new Map<string, number>();
  for (const w of effectiveAll) {
    const cs = extractCjkChars(w.hanzi);
    if (cs.length >= 2) {
      for (const ch of new Set(cs)) {
        compoundRootUseCount.set(ch, (compoundRootUseCount.get(ch) ?? 0) + (coreIdSet.has(w.id) ? 3 : 1));
      }
    }
  }

  const oneCharAll = effectiveAll.filter((w) => w.hanzi.length === 1);
  const twoCharAll = effectiveAll.filter((w) => w.hanzi.length === 2);
  const threePlusAll = effectiveAll.filter((w) => w.hanzi.length >= 3);

  const origIdxMap = new Map<string, number>(effectiveAll.map((w, idx) => [w.id, idx]));

  // Sắp chữ đơn 1 chữ: giữ nguyên thứ tự nền tảng CĐ1/CĐ3 -> ưu tiên chữ core -> chữ gốc của nhiều từ ghép -> thứ tự gốc
  oneCharAll.sort((a, b) => {
    const pa = priorityRank(a.hanzi);
    const pb = priorityRank(b.hanzi);
    if (pa !== pb) return pa - pb;
    const ca = coreIdSet.has(a.id) ? 0 : 1;
    const cb = coreIdSet.has(b.id) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const ua = compoundRootUseCount.get(a.hanzi) ?? 0;
    const ub = compoundRootUseCount.get(b.hanzi) ?? 0;
    if (ua !== ub) return ub - ua;
    return (origIdxMap.get(a.id) ?? 0) - (origIdxMap.get(b.id) ?? 0);
  });

  // Tập chữ đã biết tích lũy từ các chủ đề trước trong cùng chặng + toàn bộ chữ đơn của chủ đề hiện tại
  const knownChars = new Set<string>();
  for (const sw of stageWords) {
    if (typeof sw.topicId === 'number' && sw.topicId < topicId) {
      for (const ch of extractCjkChars(sw.hanzi)) knownChars.add(ch);
    }
  }
  for (const w of oneCharAll) {
    for (const ch of extractCjkChars(w.hanzi)) knownChars.add(ch);
  }

  const sortCompoundsByCharDependency = (arr: WordItem[]): WordItem[] => {
    const remaining = [...arr];
    const ordered: WordItem[] = [];
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestNovel = Infinity;
      let bestPriority = Infinity;
      let bestOrig = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const w = remaining[i];
        const cs = extractCjkChars(w.hanzi);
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
      for (const ch of extractCjkChars(picked.hanzi)) knownChars.add(ch);
    }
    return ordered;
  };

  const twoCharCore = sortCompoundsByCharDependency(twoCharAll.filter((w) => coreIdSet.has(w.id)));
  const twoCharExpand = sortCompoundsByCharDependency(twoCharAll.filter((w) => !coreIdSet.has(w.id)));
  const threePlusOrdered = sortCompoundsByCharDependency(threePlusAll);

  // Bảo đảm mỗi nhóm độ dài khi tách bài đều đạt >= 4 từ/bài (khi kho đủ từ), không tạo bài lẻ 2–3 từ (vd 7 -> 3+4)
  // và tuyệt đối không làm đảo ngược thứ tự 1 chữ → 2 chữ → 3+ chữ!
  if (twoCharCore.length > 0 && (twoCharCore.length < 4 || twoCharCore.length === 7) && twoCharExpand.length > 0) {
    const targetLen = twoCharCore.length < 4 ? 4 : 8;
    const need = Math.min(targetLen - twoCharCore.length, twoCharExpand.length);
    twoCharCore.push(...twoCharExpand.splice(0, need));
  }

  // Helper gom phần mở rộng 2 chữ + cụm 3+ chữ: nếu 3+ chữ ở dạng lẻ 1–3 hoặc 7 (7 -> 3+4) và có 2 chữ mở rộng,
  // mượn nhẹ đuôi 2 chữ đặt TRƯỚC 3+ chữ để mọi bài đều 4–6 từ mà vẫn giữ 100% đơn điệu 1 → 2 → 3+ chữ!
  const pushExpandTwoAndThree = (
    expTwo: WordItem[],
    threeArr: WordItem[],
    twoLabelPrefix: string,
    threeLabelPrefix: string,
  ) => {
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
    const hasCueOverlap = (a: WordItem[], b: WordItem[]): boolean => {
      const cuesA = new Set(
        a.map((w) => getVisualCueForMeaning(w.meaningVi, w.hanzi).id).filter((id) => id && id !== 'word-card'),
      );
      return b.some((w) => {
        const cid = getVisualCueForMeaning(w.meaningVi, w.hanzi).id;
        return Boolean(cid && cid !== 'word-card' && cuesA.has(cid));
      });
    };
    if (
      workTwo.length > 0 &&
      workTwo.length < 4 &&
      workThree.length >= 4 &&
      workTwo.length + workThree.length <= 6 &&
      !hasCueOverlap(workTwo, workThree)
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
        labelVi:
          threeSlices.length > 1
            ? `${threeLabelPrefix} · Phần ${idx + 1}`
            : threeLabelPrefix,
        words: chunk,
        isCore: false,
        groupKey: 'expand',
        groupTitleVi: 'Mở rộng từ vựng',
      });
    });
  };

  if (!isBctTrack && !isNcTrack && topicId === 1 && oneCharAll.length >= 13) {
    // Bậc thang cứng 1 chữ → 2 chữ → 3 chữ cho Chủ đề 1:
    // 3 bài đầu giữ chính xác 你我好吗 / 很是不他 / 您人请见们; các chữ đơn gốc còn lại (坐·问·对·再·老·高·早·上·没...)
    // học XONG TRONG BẬC 1 trước khi ghép sang Bậc 2 (100% 2 chữ) và Mở rộng + Cụm 3 chữ ở cuối!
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
        labelVi: `Chữ đơn gốc ghép từ · Phần ${pinnedSlices.length + idx + 1}`,
        words: chunk,
        isCore: true,
        groupKey: 'core',
        groupTitleVi: 'Bậc 1 · Chữ đơn 1 chữ',
      });
    });

    const twoCoreSlices = decollideVisualCues(chunkWithTarget(twoCharCore, 4.5));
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

    // Chỉnh cân đối 2 chữ mở rộng (7 từ -> 3+4 bị nhỏ hơn 4): tách 4 + 3 -> cho 1 từ 2 chữ mở rộng lên twoCharCore nếu vừa <= 6 hoặc ghép bài 2 chữ mở rộng = 4..6!
    if (twoCharExpand.length === 7 && twoCoreSlices.length > 0 && twoCoreSlices[twoCoreSlices.length - 1].length < 6) {
      const promoted = twoCharExpand.shift()!;
      lessons[lessons.length - 1].words.push(promoted);
    }

    pushExpandTwoAndThree(twoCharExpand, threePlusOrdered, 'Mở rộng từ ghép 2 chữ', 'Cụm giao tiếp 3 chữ (早上好 · 不客气)');
  } else if (oneCharAll.length > 0) {
    // Mọi chủ đề có chữ đơn: 100% chữ đơn học xong ở Bậc 1 -> 100% từ ghép 2 chữ ở Bậc 2 / Mở rộng -> Cụm 3+ chữ cuối cùng!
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

    // Nếu `twoCharExpand` có đúng 7 từ (sẽ chia 3+4) và bài cuối của Bậc 2 còn trống chỗ (<6), đẩy 1 từ 2 chữ lên để mọi bài đều 4–6 từ
    if (twoCharExpand.length === 7 && twoCoreSlices.length > 0 && lessons[lessons.length - 1].words.length < 6) {
      lessons[lessons.length - 1].words.push(twoCharExpand.shift()!);
    }

    pushExpandTwoAndThree(twoCharExpand, threePlusOrdered, 'Mở rộng từ ghép 2 chữ', 'Cụm từ 3+ chữ');
  } else {
    // Chủ đề nâng cao / BCT không có chữ đơn 1 chữ: đi tuần tự 2 chữ cốt lõi -> 2 chữ mở rộng -> 3+ chữ cuối cùng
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
      pushExpandTwoAndThree(twoCharExpand, threeExp, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    } else {
      pushExpandTwoAndThree(twoCharExpand, threePlusOrdered, 'Mở rộng từ vựng', 'Cụm từ 3+ chữ');
    }
  }

  return lessons;
}

/** Nhận diện thanh điệu của 1 âm tiết Pinyin (1..4, hoặc 5 = Thanh nhẹ). */
export function detectSyllableTone(syllable: string): 1 | 2 | 3 | 4 | 5 {
  const s = syllable.trim().toLowerCase();
  if (/[āēīōūǖ]/.test(s)) return 1;
  if (/[áéíóúǘ]/.test(s)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(s)) return 3;
  if (/[àèìòùǜ]/.test(s)) return 4;
  return 5;
}

/** Tách toàn bộ thanh điệu từng âm tiết (bỏ dấu câu). */
export function detectAllTones(pinyin: string): (1 | 2 | 3 | 4 | 5)[] {
  return pinyin
    .replace(/[.,!?;:"'“”‘’()—–，。！？、]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => /[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(tok))
    .map(detectSyllableTone);
}

/**
 * Phát hiện đủ 4 quy tắc Biến điệu (Tone Sandhi) bắt buộc trong tiếng Trung (YL-142):
 * 1) Thanh 3 + Thanh 3 -> đọc thành Thanh 2 + Thanh 3 (vd 你好 nǐ hǎo -> ní hǎo)
 * 2) 不 (bù) đứng trước Thanh 4 -> đọc thành bú (vd 不是 bú shì)
 * 3) 一 (yī) đứng trước Thanh 4 -> đọc yí; đứng trước Thanh 1/2/3 -> đọc yì (trừ đếm số 一、二、三 / 第一)
 * 4) Nửa Thanh 3 (21): Thanh 3 đứng trước Thanh 1/2/4/nhẹ -> hạ thấp gọn, không hất lên (vd 老师 lǎo shī).
 */
const toneSandhiTipMemo = new Map<string, string | null>();

export function detectToneSandhiTip(hanzi: string, pinyin: string): string | null {
  const key = `${hanzi}\t${pinyin}`;
  if (toneSandhiTipMemo.has(key)) return toneSandhiTipMemo.get(key)!;
  const plan = computeZhSurfaceTonePlan(hanzi, pinyin);
  let tip: string | null = null;
  if (plan.sandhiEvents.length > 0) {
    // Ưu tiên giải thích biến điệu đổi thanh (不, 一, 3+3) trước nửa thanh 3 (21)
    const chars = Array.from(hanzi.replace(/[^\u4e00-\u9fff]/g, ''));
    for (const ev of plan.sandhiEvents) {
      const nextChar = chars[ev.index + 1] ?? '';
      if (ev.rule === 'bu-before-t4') {
        tip = `Biến điệu chữ "不": đứng trước thanh 4 ("${nextChar}") nên đọc thành "bú" (thanh 2)!`;
        break;
      }
      if (ev.rule === 'yi-sandhi') {
        tip =
          ev.toTone === 2
            ? `Biến điệu chữ "一": đứng trước thanh 4 ("${nextChar}") nên đọc thành "yí" (thanh 2)!`
            : `Biến điệu chữ "一": đứng trước thanh ${plan.surfaceTones[ev.index + 1] ?? ''} ("${nextChar}") nên đọc thành "yì" (thanh 4)!`;
        break;
      }
      if (ev.rule === 'tone3-pair') {
        tip = `Biến điệu Thanh 3: hai thanh 3 liền nhau ("${ev.hanzi}${nextChar}") → âm đầu đọc nhẹ lên thành thanh 2 cho êm miệng!`;
        break;
      }
    }
    if (!tip) {
      const half = plan.sandhiEvents.find((e) => e.rule === 'half-third');
      if (half) {
        const nextTone = plan.surfaceTones[half.index + 1];
        tip = `Nửa Thanh 3 (21): "${half.hanzi}" đứng trước thanh ${nextTone === 5 ? 'nhẹ' : nextTone} chỉ cần hạ giọng thấp gọn, không cần hất lên!`;
      }
    }
  }
  if (toneSandhiTipMemo.size > 4000) toneSandhiTipMemo.clear();
  toneSandhiTipMemo.set(key, tip);
  return tip;
}

/** Chấm câu dịch tiếng Việt linh hoạt (chấp nhận từ đồng nghĩa, đảo trạng ngữ & 1 lỗi gõ nhẹ). */
export function gradeVietnameseInput(userRaw: string, expectedRaw: string): { ok: boolean; typoNotice?: string } {
  return gradeVietnameseTranslation(userRaw, expectedRaw);
}

/** Chấm câu tiếng Trung 2 lớp (Giản thể, Phồn thể, Pinyin chuẩn thanh bề mặt sau biến điệu — YL-007). */
export function gradeChineseInput(
  userRaw: string,
  expectedHanzi: string,
  expectedPinyin?: string,
  opts?: { acceptCitationTones?: boolean },
): ChineseGradeResult {
  return gradeChineseAnswer(userRaw, expectedHanzi, expectedPinyin, opts);
}

const TONE3_DEEP_WORD_IDS = new Set<string>(zhTone3Catalog.deepWordIds);
const TONE3_SHALLOW_WORD_IDS = new Set<string>(zhTone3Catalog.shallowWordIds);
const TONE3_REJECTED_WORD_IDS = new Set<string>(zhTone3Catalog.rejectedWordIds);

export type Tone3SampleTier = 'deep' | 'shallow' | 'reject' | 'unclassified';

/** Tra hạng chất lượng F0 đo thật của từ đơn thanh 3 theo `zhTone3Catalog.json` (YL-046). */
export function getTone3SampleTier(wordId: string): Tone3SampleTier {
  if (TONE3_REJECTED_WORD_IDS.has(wordId)) return 'reject';
  if (TONE3_DEEP_WORD_IDS.has(wordId)) return 'deep';
  if (TONE3_SHALLOW_WORD_IDS.has(wordId)) return 'shallow';
  return 'unclassified';
}

/**
 * Kiểm tra một từ có đủ chuẩn làm mẫu dạy thanh 3 trong `tone-identify` / module thanh điệu hay không (YL-046).
 * Trả `false` tuyệt đối với mọi ID thuộc `rejectedWordIds` trong `src/data/zhTone3Catalog.json`.
 */
export function isEligibleTone3TeachingSample(wordId: string): boolean {
  return !TONE3_REJECTED_WORD_IDS.has(wordId);
}

/**
 * Loại 100% từ thuộc `rejectedWordIds` và ưu tiên nhóm `deepWordIds` lên đầu trước khi chọn mẫu dạy thanh 3 (YL-046).
 */
export function prioritizeDeepTone3Samples<T extends Pick<WordItem, 'id'>>(words: readonly T[]): T[] {
  const deep: T[] = [];
  const otherEligible: T[] = [];
  const shallow: T[] = [];
  for (const w of words) {
    if (!isEligibleTone3TeachingSample(w.id)) continue;
    if (TONE3_DEEP_WORD_IDS.has(w.id)) {
      deep.push(w);
    } else if (TONE3_SHALLOW_WORD_IDS.has(w.id)) {
      shallow.push(w);
    } else {
      otherEligible.push(w);
    }
  }
  return [...deep, ...otherEligible, ...shallow];
}

/**
 * Chọn 1 từ mẫu hợp lệ cho bài `tone-identify` từ tập ứng viên (YL-046):
 * - Cấm tuyệt đối mọi từ thuộc `rejectedWordIds`.
 * - Ưu tiên chọn xoay vòng theo `seed` trong nhóm `deepWordIds` nếu có, tránh chọn từ nông (`shallowWordIds`) khi còn mẫu sâu.
 */
export function pickEligibleToneIdentifyWord(
  candidates: readonly WordItem[],
  seed = 0,
  fallbackPool?: readonly WordItem[],
): WordItem | null {
  const selectFrom = (list: readonly WordItem[]): WordItem | null => {
    const eligible = prioritizeDeepTone3Samples(list);
    if (eligible.length === 0) return null;
    const deepOnly = eligible.filter((w) => TONE3_DEEP_WORD_IDS.has(w.id));
    if (deepOnly.length > 0) {
      return deepOnly[Math.abs(seed) % deepOnly.length];
    }
    const nonShallow = eligible.filter((w) => !TONE3_SHALLOW_WORD_IDS.has(w.id));
    const bucket = nonShallow.length > 0 ? nonShallow : eligible;
    return bucket[Math.abs(seed) % bucket.length];
  };
  return selectFrom(candidates) ?? (fallbackPool ? selectFrom(fallbackPool) : null);
}

/**
 * Xây câu hỏi nhận diện thanh điệu đơn (`tone-identify`) đúng quy ước thanh nhẹ (YL-009)
 * và lọc mẫu thanh 3 đạt chuẩn F0 theo `zhTone3Catalog.json` (YL-046):
 * - TUYỆT ĐỐI không ép thanh nhẹ (5) về Thanh 1!
 * - Có phương án Thanh nhẹ ('5') riêng biệt để chấm đúng khái niệm.
 * - Dùng thanh bề mặt sau biến điệu khi từ có nhiều âm tiết.
 * - Nếu `toneWord` nằm trong `rejectedWordIds` và có `fallbackPool`, tự động thay bằng mẫu hợp lệ (ưu tiên `deepWordIds`).
 */
export function buildToneIdentifyQuestion(
  toneWord: WordItem,
  fallbackPool?: readonly WordItem[],
  seed = 0,
): DuoQuestion {
  const resolvedWord = isEligibleTone3TeachingSample(toneWord.id)
    ? toneWord
    : (fallbackPool ? pickEligibleToneIdentifyWord(fallbackPool, seed) : null) ?? toneWord;
  const surfaceTones = computeSurfaceTones(resolvedWord.hanzi, resolvedWord.pinyin);
  const rawTones = detectAllTones(resolvedWord.pinyin);
  const t1 = surfaceTones[0] ?? rawTones[0] ?? 5;
  const ansTone = String(t1);
  const toneOpts: DuoOption[] = [
    { label: 'Thanh 1 (ā)', sub: 'Đọc cao ngang · 55', value: '1' },
    { label: 'Thanh 2 (á)', sub: 'Đi lên như dấu sắc · 35', value: '2' },
    { label: 'Thanh 3 (ǎ)', sub: 'Trầm xuống rồi lên · 214', value: '3' },
    { label: 'Thanh 4 (à)', sub: 'Xuống mạnh dứt khoát · 51', value: '4' },
    { label: 'Thanh nhẹ (a)', sub: 'Đọc nhẹ, ngắn, không dấu thanh', value: '5' },
  ].map((o) =>
    o.value === ansTone
      ? o
      : { ...o, diagTag: 'tone-only', relationTags: ['tone-only'], diagDetail: `${ansTone}->${o.value}` },
  );
  const toneLabel = t1 === 5 ? 'Thanh nhẹ (không dấu thanh)' : `Thanh ${t1}`;
  return {
    id: `duo-tone-${resolvedWord.id}`,
    kind: 'tone-identify',
    badge: 'Luyện tai · Thanh điệu',
    promptVi: `Nghe và chọn đúng thanh điệu của "${resolvedWord.hanzi}":`,
    hanzi: resolvedWord.hanzi,
    pinyin: resolvedWord.pinyin,
    meaningVi: resolvedWord.meaningVi,
    audio: resolvedWord.audio,
    options: toneOpts,
    answer: ansTone,
    explainVi: `"${resolvedWord.hanzi}" đọc là ${resolvedWord.pinyin} — mang ${toneLabel}.`,
    sourceWord: resolvedWord,
    hidePinyinBeforeAnswer: true,
  };
}

/**
 * Smart Mistake Coach — phát hiện 6 bẫy ngữ pháp ngược Việt -> Trung
 * + kết hợp trực tiếp `grammarSpotlight` và `word.mnemonic`/`usageNoteVi`.
 */
export function buildSmartMistakeCoach(opts: {
  kind: DuoQuestionKind;
  userAnswer?: string;
  targetHanzi?: string;
  targetPinyin?: string;
  word?: WordItem;
  /** Từ người học vừa chọn nhầm (dùng sinh phản hồi phân biệt gần nghĩa YL-105). */
  confusedWord?: WordItem;
  grammar?: GrammarSpotlight;
}): string | undefined {
  const { kind, userAnswer = '', targetHanzi = '', targetPinyin = '', word, confusedWord, grammar } = opts;

  // 0. Phân biệt cặp từ gần nghĩa khi người học chọn nhầm (YL-105)
  if (word && confusedWord && word.id !== confusedWord.id) {
    const contrastTip = buildNearSynonymCoachTip(
      'zh',
      zhWordToNearSynonymUnit(word),
      zhWordToNearSynonymUnit(confusedWord),
    );
    if (contrastTip) return contrastTip;
  }

  // 1. Kiểm tra 6 bẫy ngữ pháp ngược Việt -> Trung cho câu xếp/gõ tiếng Trung
  if ((kind === 'word-bank' || kind === 'listen-tap') && userAnswer && targetHanzi) {
    if (targetHanzi.includes('的') && userAnswer.includes('的')) {
      const tIdx = targetHanzi.indexOf('的');
      const uIdx = userAnswer.indexOf('的');
      if (Math.abs(tIdx - uIdx) >= 1) {
        return '💡 Bẫy ngược Việt→Trung (chữ 的): Định ngữ phải đứng TRƯỚC danh từ chính (vd: 我的朋友 = bạn của tôi).';
      }
    }
    if (targetHanzi.includes('在') && userAnswer.includes('在')) {
      const tIdx = targetHanzi.indexOf('在');
      const uIdx = userAnswer.indexOf('在');
      if (uIdx !== tIdx) {
        const isProgressive =
          /正在|在(干|做|吃|喝|看|学|说|听|写|读|玩|睡|等|想|找|买|工作|休息|跑步|打|游泳|开车|聊天|画|唱|哭|笑|准备)/.test(
            targetHanzi,
          );
        if (isProgressive) {
          return '💡 Thì tiếp diễn (在 / 正在 + Động từ): Đặt "在" ngay TRƯỚC động từ để diễn tả hành động đang diễn ra (vd: 你在干什么 = Bạn đang làm gì?).';
        }
        if (uIdx > tIdx) {
          return '💡 Bẫy ngược Việt→Trung (Địa điểm): Cụm "在 + địa điểm" luôn đặt TRƯỚC động từ (S + 在 đâu + làm gì).';
        }
      }
    }
    if (userAnswer.includes('是') && !targetHanzi.includes('是') && targetHanzi.includes('很')) {
      return '💡 Bẫy Việt→Trung: Tiếng Trung nối Chủ ngữ + Tính từ bằng "很", KHÔNG dùng "是" (nói 他很高, không nói 他是高).';
    }
    if (targetHanzi.includes('比') && userAnswer.includes('比')) {
      return '💡 Công thức so sánh chữ 比: "A 比 B + Tính từ" (đặt Tính từ ở CUỐI câu, ngược tiếng Việt).';
    }
    if (targetHanzi.includes('把')) {
      return '💡 Câu chữ 把: "Chủ ngữ + 把 + Tân ngữ + Động từ + kết quả/了" (đưa đối tượng bị tác động lên trước động từ).';
    }
  }

  // 2. Bẫy thanh điệu & biến điệu
  if ((kind === 'tone-identify' || kind === 'tone-pair') && targetHanzi && targetPinyin) {
    const sandhi = detectToneSandhiTip(targetHanzi, targetPinyin);
    if (sandhi) return `🎵 ${sandhi}`;
  }

  // 3. Mẹo nhớ & cách dùng từ dữ liệu sẵn có của WordItem
  if (word) {
    const bits: string[] = [];
    if (word.literalVi) bits.push(`Giải nghĩa: ${word.literalVi}`);
    if (word.usageNoteVi) bits.push(word.usageNoteVi);
    else if (word.mnemonic) bits.push(`Mẹo nhớ: ${word.mnemonic}`);
    if (bits.length > 0) return `💡 ${bits.join(' · ')}`;
  }

  // 4. Điểm ngữ pháp của Chủ đề (so sánh Việt–Trung / lỗi hay gặp)
  if (grammar?.commonMistakeVi) return `⚠️ ${grammar.commonMistakeVi}`;
  if (grammar?.vsVietnameseVi) return `📐 So sánh Việt–Trung: ${grammar.vsVietnameseVi}`;
  return undefined;
}

/**
 * Chính sách Pinyin Fading tự động theo Cấp độ (Scaffolding):
 * - Cấp 1: Hiện Pinyin mặc định (trừ bài Nghe thuần `listen-hanzi`).
 * - Cấp 2: Chỉ hiện Pinyin ở thẻ Từ mới & Dịch câu; ẩn ở bài luyện tai/ghép cặp.
 * - Cấp 3–4 & Huyền Thoại: Ẩn Pinyin mặc định (người học chạm từ để soi khi cần).
 */
export function shouldShowPinyinForStage(
  stage: number,
  userPinyinSetting: 'all' | 'new' | 'off' | undefined,
  isLegendary = false,
): boolean {
  if (isLegendary) return false;
  if (userPinyinSetting === 'off') return false;
  if (stage >= 3) return false;
  return true;
}

function splitViTokens(sentenceVi: string): string[] {
  return sentenceVi
    .replace(/[.,!?;:"'“”‘’()—–]/g, '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

const zhDictByFirstCharCache = new WeakMap<WordItem[], Map<string, string[]>>();

function getZhDictByFirstChar(vocabList: WordItem[]): Map<string, string[]> {
  const cached = zhDictByFirstCharCache.get(vocabList);
  if (cached) return cached;
  const byFirst = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const w of vocabList) {
    const h = w.hanzi.trim();
    if (h.length < 2 || seen.has(h)) continue;
    seen.add(h);
    const ch = h[0];
    const bucket = byFirst.get(ch);
    if (bucket) bucket.push(h);
    else byFirst.set(ch, [h]);
  }
  for (const bucket of byFirst.values()) {
    bucket.sort((a, b) => b.length - a.length);
  }
  zhDictByFirstCharCache.set(vocabList, byFirst);
  return byFirst;
}

/**
 * Trích bản đồ Pinyin chuẩn ngữ cảnh cho từng thẻ trong `bankTiles` (hỗ trợ đa âm như `谁/shéi`, `银行/yín háng`, `都/dōu`):
 * - Ưu tiên cắt thẳng từ `sentencePinyin` khi số âm tiết khớp 1-1 với số chữ Hán trong `sentenceHanzi`.
 * - Fallback về `word.pinyin` trong từ điển `wordPool` cho thẻ nhiễu hoặc câu pha chữ Latin.
 */
export function buildZhBankTilePhonetics(
  tiles: readonly string[],
  sentenceHanzi: string,
  sentencePinyin: string,
  wordPool: readonly WordItem[],
): Record<string, string> {
  const out: Record<string, string> = {};
  const cjkChars = Array.from(sentenceHanzi).filter((ch) => /[\u4E00-\u9FFF]/.test(ch));
  const rawSyllables = sentencePinyin
    .replace(/[，。！？、；：“”‘’（）().,!?;:\-—…·]/g, ' ')
    .split(/[\s']+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (cjkChars.length > 0 && rawSyllables.length === cjkChars.length) {
    const cleanSentence = cjkChars.join('');
    let cursor = 0;
    for (const tile of tiles) {
      const tileCjk = Array.from(tile).filter((ch) => /[\u4E00-\u9FFF]/.test(ch)).join('');
      if (!tileCjk) continue;
      let pos = cleanSentence.indexOf(tileCjk, cursor);
      if (pos < 0) pos = cleanSentence.indexOf(tileCjk);
      if (pos >= 0 && pos + tileCjk.length <= rawSyllables.length) {
        if (!out[tile]) {
          out[tile] = rawSyllables.slice(pos, pos + tileCjk.length).join(' ');
        }
        if (pos === cursor) cursor = pos + tileCjk.length;
      }
    }
  }

  const byHanzi = new Map<string, string>();
  for (const w of wordPool) {
    const k = w.hanzi.trim();
    if (k && w.pinyin && !byHanzi.has(k)) byHanzi.set(k, w.pinyin.trim());
  }
  for (const tile of tiles) {
    if (out[tile]) continue;
    const hit = byHanzi.get(tile.trim());
    if (hit) out[tile] = hit;
  }

  return out;
}

export function splitSentenceTokens(sentence: string, vocabList: WordItem[]): string[] {
  const clean = sentence.replace(/[，。！？、,.!?“”"'：:]/g, ' ').trim();
  if (!clean) return [];
  const dictByFirst = getZhDictByFirstChar(vocabList);
  const out: string[] = [];
  let i = 0;
  while (i < clean.length) {
    if (/\s/.test(clean[i])) {
      i += 1;
      continue;
    }
    // Giữ nguyên tên riêng Latin / số nguyên thành 1 thẻ duy nhất (tránh tách Y-u-b-a-o, B-i-l-l)
    const latinOrNum = /^[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/.exec(clean.slice(i));
    if (latinOrNum) {
      out.push(latinOrNum[0]);
      i += latinOrNum[0].length;
      continue;
    }
    let matched = '';
    const bucket = dictByFirst.get(clean[i]);
    if (bucket) {
      for (const w of bucket) {
        if (clean.startsWith(w, i)) {
          matched = w;
          break;
        }
      }
    }
    if (matched) {
      out.push(matched);
      i += matched.length;
    } else {
      out.push(clean[i]);
      i += 1;
    }
  }
  return out;
}

/**
 * Sinh đáp án nhiễu thông minh (Plausible Distractors) có lọc cứng `allowedPool` (`taught_set`) — YL-001/YL-003/YL-004:
 * - Khi truyền `allowedPool` (`taught_set`), chỉ bốc trong `allowedPool`.
 * - `stagePool` chỉ còn là dự phòng khi `allowedPool.length < 4` (hoặc 0 ứng viên hợp lệ) và mọi lần dùng dự phòng
 *   bắt buộc gắn cờ `untaught: true` + `diagTag: 'untaught-distractor'`.
 * - Trả kèm `relation` (quan hệ thắng thế + tất cả `tags` + điểm) cho từng đáp án nhiễu.
 */
export function pickSmartDistractors(
  target: WordItem,
  topicWords: WordItem[],
  stagePool: WordItem[],
  count: number,
  seed: number,
  preferPhonetic = false,
  allowedPool?: WordItem[],
  opts?: {
    avoidHomophones?: boolean;
    /** Lọc cứng nhiễu chồng lấn nghĩa tiếng Việt (sense-overlap) chống đa đáp án thật (mặc định true — YL-026). */
    avoidSenseOverlap?: boolean;
    lookalikeIndex?: Map<string, Set<string>>;
    allowUntaughtFallback?: boolean;
  },
): ScoredWordDistractor[] {
  const topicSet = new Set(topicWords.map((w) => w.id));
  const avoidHomophones = opts?.avoidHomophones ?? preferPhonetic;
  const avoidSenseOverlap = opts?.avoidSenseOverlap ?? true;
  const targetExactPy = normalizeExactPinyinKey(target.pinyin);
  const targetMeaning = target.meaningVi.trim().toLowerCase();
  const targetNormMeaning = normalizeOptionGlossForChoice(target.meaningVi).trim().toLowerCase();

  const usedIds = new Set<string>([target.id]);
  const usedHanzi = new Set<string>([target.hanzi.trim()]);
  const usedMeaning = new Set<string>([targetMeaning, targetNormMeaning]);
  const usedExactPy = new Set<string>(targetExactPy ? [targetExactPy] : []);
  const chosenMeanings: string[] = [target.meaningVi];

  const selectFromPool = (
    sourcePool: WordItem[],
    needed: number,
    untaught: boolean,
    enforceSenseFilter: boolean,
  ): ScoredWordDistractor[] => {
    if (needed <= 0) return [];
    const seenCandIds = new Set<string>();
    const candidates: WordItem[] = [];
    for (const w of sourcePool) {
      if (seenCandIds.has(w.id)) continue;
      seenCandIds.add(w.id);
      if (usedIds.has(w.id) || usedHanzi.has(w.hanzi.trim())) continue;
      const mk = w.meaningVi.trim().toLowerCase();
      const nmk = normalizeOptionGlossForChoice(w.meaningVi).trim().toLowerCase();
      if (usedMeaning.has(mk) || usedMeaning.has(nmk)) continue;
      if (avoidHomophones) {
        const wPy = normalizeExactPinyinKey(w.pinyin);
        if (wPy && usedExactPy.has(wPy)) continue;
      }
      if (enforceSenseFilter && chosenMeanings.some((m) => detectSenseOverlap(m, w.meaningVi))) {
        continue;
      }
      candidates.push(w);
    }

    // Giữ tốc độ O(1) trên kho lớn (Stage 3–4 > 1.000 từ): luôn giữ đủ ứng viên cùng chủ đề / cùng bộ thủ / cùng âm đầu, lấy mẫu xác định phần còn lại
    let evalCandidates = candidates;
    if (candidates.length > 120) {
      const priority: WordItem[] = [];
      const rest: WordItem[] = [];
      const tFirstPy = preferPhonetic ? normalizePinyinInput(target.pinyin.split(/\s+/)[0] ?? '') : '';
      for (const w of candidates) {
        if (
          topicSet.has(w.id) ||
          (typeof w.topicId === 'number' && w.topicId === target.topicId) ||
          (w.radical && target.radical && w.radical === target.radical) ||
          (tFirstPy && normalizePinyinInput(w.pinyin.split(/\s+/)[0] ?? '') === tFirstPy)
        ) {
          priority.push(w);
        } else {
          rest.push(w);
        }
      }
      const budget = Math.max(24, 120 - priority.length);
      if (rest.length > budget) {
        const stride = Math.max(1, Math.floor(rest.length / budget));
        const offset = Math.abs(seed) % stride;
        const sampled: WordItem[] = [];
        for (let i = offset; i < rest.length && sampled.length < budget; i += stride) {
          sampled.push(rest[i]);
        }
        evalCandidates = [...priority, ...sampled];
      } else {
        evalCandidates = [...priority, ...rest];
      }
    }

    const scored = evalCandidates.map((w, idx) => {
      const baseRelation = analyzeZhDistractorRelation(target, w, {
        topicSet,
        preferPhonetic,
        lookalikeIndex: opts?.lookalikeIndex,
        untaught,
      });
      const balance = computeDistractorBalanceScore({
        lang: 'zh',
        target: { text: target.hanzi, meaningVi: target.meaningVi, pos: target.partOfSpeech, topicId: target.topicId },
        candidate: { text: w.hanzi, meaningVi: w.meaningVi, pos: w.partOfSpeech, topicId: w.topicId },
      });
      const relation =
        balance.samePos && !baseRelation.tags.includes('same-pos')
          ? { ...baseRelation, tags: [...baseRelation.tags, 'same-pos' as const] }
          : baseRelation;
      // Giữ ưu tiên chẩn đoán (tone-only/lookalike) khi preferPhonetic, đồng thời cân bằng mạnh 3 kênh rò độ dài/POS/chủ đề (YL-027/YL-099)
      const balanceWeight = preferPhonetic ? 1.0 : 1.9;
      const tieBreak = ((seed * 31 + idx * 17) % 5) - 2;
      return { w, relation, sortScore: relation.score + Math.round(balance.scoreDelta * balanceWeight) + tieBreak };
    });

    scored.sort((a, b) => b.sortScore - a.sortScore);
    const rotated = selectRotatedTopWindow(scored, needed, seed + 97, 6);
    const picked: ScoredWordDistractor[] = [];
    for (const item of rotated) {
      if (picked.length >= needed) break;
      const mk = item.w.meaningVi.trim().toLowerCase();
      const nmk = normalizeOptionGlossForChoice(item.w.meaningVi).trim().toLowerCase();
      const hk = item.w.hanzi.trim();
      const pk = normalizeExactPinyinKey(item.w.pinyin);
      if (usedMeaning.has(mk) || usedMeaning.has(nmk) || usedHanzi.has(hk)) continue;
      if (avoidHomophones && pk && usedExactPy.has(pk)) continue;
      if (enforceSenseFilter && chosenMeanings.some((m) => detectSenseOverlap(m, item.w.meaningVi))) continue;
      usedIds.add(item.w.id);
      usedHanzi.add(hk);
      usedMeaning.add(mk);
      usedMeaning.add(nmk);
      if (pk) usedExactPy.add(pk);
      chosenMeanings.push(item.w.meaningVi);
      picked.push({ ...item.w, relation: item.relation });
    }
    return picked;
  };

  const hasAllowedPool = Array.isArray(allowedPool) && allowedPool.length > 0;
  const primaryPool = hasAllowedPool ? allowedPool : stagePool;
  const picked = selectFromPool(primaryPool, count, false, avoidSenseOverlap);
  // Chỉ nới lỏng lọc sense-overlap TRONG CHÍNH `primaryPool` khi bể đã học quá nhỏ không đủ ứng viên sạch (tuyệt đối không rò ngoài allowedPool — YL-001)
  if (avoidSenseOverlap && picked.length < count) {
    picked.push(...selectFromPool(primaryPool, count - picked.length, false, false));
  }

  // Dự phòng stagePool CHỈ khi taught_set < 4 từ (hoặc không có nổi 1 nhiễu hợp lệ) và luôn gắn cờ untaught-distractor
  if (
    hasAllowedPool &&
    opts?.allowUntaughtFallback !== false &&
    picked.length < count &&
    (allowedPool.length < 4 || picked.length === 0)
  ) {
    const allowedIds = new Set(allowedPool.map((w) => w.id));
    const fallbackCandidates = stagePool.filter((w) => !allowedIds.has(w.id));
    const extra = selectFromPool(fallbackCandidates, count - picked.length, true, avoidSenseOverlap);
    picked.push(...extra);
    if (avoidSenseOverlap && picked.length < count) {
      picked.push(...selectFromPool(fallbackCandidates, count - picked.length, true, false));
    }
  }

  return picked;
}

/** Ẩn phần Pinyin của từ cần điền trong câu Cloze (tránh lộ đáp án ngay phía trên chỗ trống ＿＿). */
function blankTargetInPinyin(sentencePinyin: string | undefined, targetPinyin: string | undefined): string | undefined {
  if (!sentencePinyin || !targetPinyin) return undefined;
  const escaped = targetPinyin.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  if (!escaped) return undefined;
  const re = new RegExp(escaped, 'i');
  if (!re.test(sentencePinyin)) return undefined;
  return sentencePinyin.replace(re, '___');
}

export interface BuildSessionParams {
  topicId: number;
  stage: number;
  lessonWords: WordItem[];
  recapWords?: WordItem[];
  stagePool: WordItem[];
  /** Các thẻ FSRS đang đến hạn — được đặt mở đầu phiên Duo tối đa `maxFsrsDueOpening` thẻ (YL-050). */
  fsrsDueWords?: WordItem[];
  /** Giới hạn số thẻ FSRS đến hạn mở đầu phiên Duo (mặc định 3 — YL-050). */
  maxFsrsDueOpening?: number;
  /** Tập từ đã dạy (`taught_set`) của người học; nếu không truyền mặc định = lessonWords ∪ recapWords (YL-001). */
  allowedPool?: WordItem[];
  grammar?: GrammarSpotlight;
  patterns?: PatternItem[];
  radicalsBundle?: RadicalsBundle | null;
  isLegendary?: boolean;
  /** Mức trình độ tự chọn ở Onboarding (1 = Mới bắt đầu hoàn toàn .. 5 = Khá vững). */
  startingLevel?: number;
  /** Số thứ tự bài nhỏ trong Chủ đề (1, 2, 3...). */
  lessonIndex?: number;
  /** Danh sách mã điểm yếu đang hoạt động của người học (vd `zh.listen.tone.2-3`) để tự động chèn câu luyện trúng điểm vấp. */
  weakDiagCodes?: string[];
  seed?: number;
}

/**
 * Xây 1 phiên học Micro-Scaffolding 10–12 câu (chuẩn Duolingo Mandarin + HelloChinese):
 * - Cụm 5–6 từ mới + 2 từ cũ xen kẽ (`recapWords`) đi theo 5 bậc độ khó tăng dần.
 * - Kích hoạt 29 bộ `patterns` (khung mẫu câu thay slot ngữ pháp) có sẵn trong giáo trình.
 * - Chế độ `isLegendary`: ẩn 100% Pinyin, ưu tiên Nghe thuần, Nghe xếp câu, Xếp câu Việt→Trung & Cặp thanh điệu.
 */
/**
 * Ánh xạ các thẻ FSRS đang đến hạn (`SrsCardRecord[]`) sang `WordItem[]` để nạp thẳng vào phiên Duo (YL-050).
 * Nếu thẻ thuộc chặng trước không nằm trong `stageWords` hiện tại vẫn dựng được `WordItem` hợp lệ từ chính dữ liệu thẻ.
 */
export function mapFsrsCardsToWordItems(
  dueCards: ReadonlyArray<{
    itemId: string;
    hanzi: string;
    pinyin: string;
    meaningVi: string;
    audio?: string;
    example?: { hanzi: string; pinyin: string; vi: string };
  }>,
  stageWords: readonly WordItem[],
  fallbackTopicId = 1,
): WordItem[] {
  const byId = new Map(stageWords.map((w) => [w.id, w]));
  const out: WordItem[] = [];
  const seen = new Set<string>();
  for (const c of dueCards) {
    if (!c.itemId || seen.has(c.itemId)) continue;
    seen.add(c.itemId);
    const found = byId.get(c.itemId);
    if (found) {
      out.push(found);
      continue;
    }
    if (!c.hanzi || !c.meaningVi) continue;
    out.push({
      id: c.itemId,
      topicId: fallbackTopicId,
      hanzi: c.hanzi,
      pinyin: c.pinyin || '',
      meaningVi: c.meaningVi,
      radical: '',
      level: 1,
      audio: c.audio,
      examples: c.example ? [c.example] : [],
    });
  }
  return out;
}

export function buildScaffoldedDuoSession(params: BuildSessionParams): DuoQuestion[] {
  const {
    topicId,
    stage,
    lessonWords,
    recapWords = [],
    fsrsDueWords = [],
    maxFsrsDueOpening = 3,
    stagePool,
    grammar,
    patterns = [],
    radicalsBundle: _radicalsBundle,
    isLegendary = false,
    startingLevel = 3,
    lessonIndex = 1,
    weakDiagCodes = [],
  } = params;
  const seed = params.seed ?? (topicId * 97 + (Date.now() % 1000));
  const pool = stagePool.length >= 6 ? stagePool : lessonWords;

  // Bậc thang 3 tầng cứng cho Chủ đề 1 (1 chữ → 2 chữ → 3 chữ, KHÔNG ép mẫu câu ngữ pháp khi mới học chữ đơn!):
  // - Tầng 1 (`isGentleBeginner`): Mọi bài Chữ đơn 1 chữ ở Chủ đề 1 (Bài 1–3) -> 100% tập trung chữ đơn + ghép Lego từ đúng chữ vừa học.
  // - Tầng 2 (`isPhraseStepBeginner`): Bài 4–6 Chủ đề 1 (từ 2–3 chữ) & bài đầu Chủ đề 2–3 -> vẫn giữ Pinyin, chỉ đưa câu đã thuộc 100% chữ.
  const isBctOrNcSession = lessonWords.some((w) => /^w-(?:bc|nc)-/i.test(w.id));
  const allSingleHanziLesson = lessonWords.length > 0 && lessonWords.every((w) => w.hanzi.replace(/[^\u4e00-\u9fff]/g, '').length === 1);
  // Quy định cứng cho người mới Chặng 1: học thuần từ vựng theo bậc thang 1 chữ → 2 chữ → 3 chữ,
  // đẩy toàn bộ bài Xếp Hán tự (`listen-tap`), Dịch xếp câu (`word-bank`, `translate-zh-vi`) và Mẫu câu ngữ pháp (`cloze-blank`) sang Chặng 2+!
  const deferSentenceScrambleToStage2 = !isLegendary && stage === 1;
  const isGentleBeginner =
    !isBctOrNcSession &&
    !isLegendary &&
    stage === 1 &&
    topicId === 1 &&
    lessonIndex <= 3 &&
    (startingLevel <= 1 || allSingleHanziLesson);
  const isPhraseStepBeginner =
    !isBctOrNcSession &&
    !isLegendary &&
    !isGentleBeginner &&
    stage === 1 &&
    ((topicId === 1 && lessonIndex <= 6) || (startingLevel <= 1 && topicId <= 3 && lessonIndex <= 2));
  const isSoftStarter = !isLegendary && stage === 1 && startingLevel === 2 && lessonIndex === 1;

  // Khóa cứng 1-1 `focusWords === introWords` (tối đa 6 từ đầu của `lessonWords`, KHÔNG xáo trước khi cắt và KHÔNG cắt 5 ở isSoftStarter!)
  const focusWords = lessonWords.slice(0, Math.min(6, lessonWords.length));
  const focusIds = new Set(focusWords.map((w) => w.id));
  const interleave = isGentleBeginner
    ? []
    : shuffleWithSeed(
        recapWords.filter((w) => !focusIds.has(w.id)),
        seed + 5,
      ).slice(0, isPhraseStepBeginner ? 1 : 2);
  const sessionWords = [...focusWords, ...interleave];
  if (sessionWords.length === 0) return [];

  // Xây allowedPool cứng (taught_set) = hợp allowedPool truyền vào + lessonWords + recapWords + fsrsDueWords (YL-001, YL-050)
  const effectiveAllowedPool: WordItem[] = [];
  const seenAllowedIds = new Set<string>();
  for (const w of [...lessonWords, ...recapWords, ...fsrsDueWords, ...(params.allowedPool ?? [])]) {
    if (seenAllowedIds.has(w.id)) continue;
    seenAllowedIds.add(w.id);
    effectiveAllowedPool.push(w);
  }

  const unitTaughtWords = effectiveAllowedPool.filter((w) => w.topicId === topicId);
  const grammarText = grammar
    ? [grammar.title, grammar.formula, grammar.explainVi, grammar.vsVietnameseVi ?? ''].join(' ')
    : '';
  const zhLexicon = buildTaughtLexicon({
    lang: 'zh',
    allowedWords: effectiveAllowedPool,
    grammarText,
    unitOrTopicId: topicId,
    stage,
  });
  const extraZhCandidates = patterns
    .filter((p) => p.exampleHanzi && (p.exampleVi || p.meaningVi))
    .map((p) => ({
      target: p.exampleHanzi,
      pinyin: p.examplePinyin,
      vi: p.exampleVi || p.meaningVi,
      audio: p.audio,
    }));

  const qs: DuoQuestion[] = [];
  const pickMeaningOpts = (
    target: WordItem,
    salt: number,
  ): { options: DuoOption[]; hasUntaughtDistractor: boolean } => {
    // Chặng 1: câu hỏi cho từ mới trọng tâm ưu tiên tuyệt đối nhiễu ngay trong `focusWords` của bài để tránh tràn chữ lạ
    const preferFocusOnly = !isLegendary && stage === 1 && focusWords.length >= 4 && focusIds.has(target.id);
    let others = preferFocusOnly
      ? pickSmartDistractors(target, focusWords, pool, 3, seed + salt, false, focusWords, {
          allowUntaughtFallback: false,
        })
      : [];
    if (others.length < 3) {
      others = pickSmartDistractors(target, focusWords, pool, 3, seed + salt, false, effectiveAllowedPool, {
        allowUntaughtFallback: false,
      });
    }
    const hasUntaughtDistractor = others.some((d) => Boolean(d.relation.untaught));
    const options = shuffleWithSeed<DuoOption>(
      [
        { label: normalizeOptionGlossForChoice(target.meaningVi), value: target.id },
        ...others.map((d) => ({
          label: normalizeOptionGlossForChoice(d.meaningVi),
          value: d.id,
          diagTag: d.relation.primary,
          relationTags: d.relation.tags,
          diagDetail: d.relation.detail,
          untaught: d.relation.untaught,
        })),
      ],
      seed + salt + 7,
    );
    return { options, hasUntaughtDistractor };
  };
  const pickHanziOpts = (
    target: WordItem,
    salt: number,
    isListening = true,
  ): { options: DuoOption[]; hasUntaughtDistractor: boolean } => {
    const preferFocusOnly = !isLegendary && stage === 1 && focusWords.length >= 4 && focusIds.has(target.id);
    let others = preferFocusOnly
      ? pickSmartDistractors(target, focusWords, pool, 3, seed + salt, isListening, focusWords, {
          avoidHomophones: isListening,
          allowUntaughtFallback: false,
        })
      : [];
    if (others.length < 3) {
      others = pickSmartDistractors(
        target,
        focusWords,
        pool,
        3,
        seed + salt,
        isListening,
        effectiveAllowedPool,
        { avoidHomophones: isListening, allowUntaughtFallback: false },
      );
    }
    const hasUntaughtDistractor = others.some((d) => Boolean(d.relation.untaught));
    const options = shuffleWithSeed<DuoOption>(
      [
        { label: target.hanzi, sub: target.pinyin, value: target.hanzi },
        ...others.map((d) => ({
          label: d.hanzi,
          sub: d.pinyin,
          value: d.hanzi,
          diagTag: d.relation.primary,
          relationTags: d.relation.tags,
          diagDetail: d.relation.detail,
          untaught: d.relation.untaught,
        })),
      ],
      seed + salt + 11,
    );
    return { options, hasUntaughtDistractor };
  };

  // BẬC 0 (YL-050): Mở đầu phiên học chính bằng tối đa N thẻ FSRS đến hạn (không tách rời khỏi phiên chính)
  if (!isLegendary && fsrsDueWords.length > 0 && maxFsrsDueOpening > 0) {
    const seenOpening = new Set<string>();
    const openingDue = fsrsDueWords
      .filter((w) => {
        if (seenOpening.has(w.id)) return false;
        seenOpening.add(w.id);
        return true;
      })
      .slice(0, maxFsrsDueOpening);
    openingDue.forEach((w, idx) => {
      const built = pickMeaningOpts(w, 3 + idx * 7);
      qs.push({
        id: `duo-fsrs-${w.id}-${idx}`,
        kind: 'listen-meaning',
        badge: 'Khởi động · Ôn nhanh từ cũ',
        promptVi: 'Khởi động nhẹ 1 từ đã học trước khi vào bài mới — nghe và chọn nghĩa đúng:',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        options: built.options,
        answer: w.id,
        explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-meaning', word: w, grammar }),
        sourceWord: w,
        isFsrsDue: true,
        hidePinyinBeforeAnswer: stage >= 2,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
    });
  }

  // BẬC 1: Luôn dạy ĐỦ 100% toàn bộ từ mới của bài hiện tại (`focusWords`) TRƯỚC khi sang ôn xoắn ốc / Ghép cặp / Xếp câu
  const introWords = focusWords.slice(0, isLegendary ? 1 : focusWords.length);
  introWords.forEach((w, i) => {
    if (isLegendary) {
      const built = pickHanziOpts(w, 10 + i * 13, true);
      qs.push({
        id: `leg-lh-${w.id}`,
        kind: 'listen-hanzi',
        badge: 'Huyền Thoại · Nghe thuần',
        promptVi: 'Nghe âm thanh và chọn đúng chữ Hán tương ứng:',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        options: built.options,
        answer: w.hanzi,
        explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-hanzi', word: w, grammar }),
        sourceWord: w,
        hidePinyinBeforeAnswer: true,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
    } else {
      const built = pickMeaningOpts(w, 10 + i * 13);
      qs.push({
        id: `duo-lm-${w.id}-${i}`,
        kind: 'listen-meaning',
        badge: i === 0 ? 'Từ mới · Nhận diện âm & nghĩa' : 'Từ mới · Nghe & chọn nghĩa',
        promptVi: 'Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất:',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        options: built.options,
        answer: w.id,
        explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-meaning', word: w, grammar }),
        sourceWord: w,
        isNewWord: true,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
    }
  });

  // BẬC 1.5 (Ôn xoắn ốc sau khi đã luyện đủ từ mới của bài): chỉ tiêm khi thực sự có từ bài trước đã học (`interleave`)
  if (!isLegendary && fsrsDueWords.length === 0 && interleave.length > 0) {
    const spiralWord = interleave[0];
    if (spiralWord) {
      const built = pickMeaningOpts(spiralWord, 7);
      qs.push({
        id: `duo-recap-${spiralWord.id}`,
        kind: 'listen-meaning',
        badge: 'Ôn xoắn ốc · Kết nối bài cũ',
        promptVi: 'Ôn nhanh 1 từ đã học ở bài trước — nghe và chọn nghĩa đúng:',
        hanzi: spiralWord.hanzi,
        pinyin: spiralWord.pinyin,
        meaningVi: spiralWord.meaningVi,
        audio: spiralWord.audio,
        options: built.options,
        answer: spiralWord.id,
        explainVi: `${spiralWord.hanzi} (${spiralWord.pinyin}) = ${spiralWord.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-meaning', word: spiralWord, grammar }),
        sourceWord: spiralWord,
        hidePinyinBeforeAnswer: stage >= 2,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
    }
  }

  // BẬC 1-2 (Câu 3): Ghép cặp 4x2 cho chính cụm từ vừa gặp + 1 từ ôn xen kẽ (lọc sạch trùng nghĩa & sense-overlap để 0 mơ hồ — YL-026!)
  const rawPairCandidates = [...focusWords.slice(0, 4), ...interleave, ...focusWords.slice(4)];
  const pairWords: WordItem[] = [];
  const seenPairHanzi = new Set<string>();
  const seenPairVi = new Set<string>();
  for (const w of rawPairCandidates) {
    if (pairWords.length >= 4) break;
    const hk = w.hanzi.trim();
    const vk = w.meaningVi.trim().toLowerCase();
    if (seenPairHanzi.has(hk) || seenPairVi.has(vk)) continue;
    if (pairWords.some((prev) => detectSenseOverlap(prev.meaningVi, w.meaningVi))) continue;
    seenPairHanzi.add(hk);
    seenPairVi.add(vk);
    pairWords.push(w);
  }
  if (pairWords.length >= 3) {
    qs.push({
      id: `duo-mp-${topicId}-${seed}`,
      kind: 'match-pairs',
      badge: 'Ghép cặp củng cố',
      promptVi: 'Chạm từng thẻ Hán tự bên trái rồi nối đúng nghĩa tiếng Việt bên phải:',
      pairs: pairWords.map((w) => ({
        id: w.id,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        vi: w.meaningVi,
        audio: w.audio,
      })),
      answer: 'ALL_MATCHED',
      explainVi: `Chuẩn xác! Đã củng cố ${pairWords.length} từ trong cụm bài học.`,
      hidePinyinBeforeAnswer: isLegendary || stage >= 2,
    });
  }

  // BẬC 2 (Chặng 1 người mới): Đảo chiều Nghĩa Việt -> Chọn Từ Hán (lặp lại chính từ vừa học, thay cho bài xếp câu!)
  if ((isGentleBeginner || isPhraseStepBeginner || deferSentenceScrambleToStage2) && focusWords.length >= 2) {
    [focusWords[0], focusWords[1]].forEach((rw, idx) => {
      const built = pickHanziOpts(rw, 18 + idx * 11, false);
      qs.push({
        id: `duo-m2h-${rw.id}-${idx}`,
        kind: 'meaning-to-hanzi',
        badge: 'Ngữ cảnh đảo chiều · Việt → Trung',
        promptVi: 'Chọn từ tiếng Trung đúng với nghĩa tiếng Việt sau:',
        hanzi: rw.hanzi,
        pinyin: rw.pinyin,
        meaningVi: rw.meaningVi,
        audio: rw.audio,
        options: built.options,
        answer: rw.hanzi,
        explainVi: `${rw.hanzi} (${rw.pinyin}) = ${rw.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-meaning', word: rw, grammar }),
        sourceWord: rw,
        hidePinyinBeforeAnswer: false,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
    });
  }

  // BẬC 2 (Câu 4): NGHE THUẦN -> CHỌN HÁN TỰ (Ẩn hoàn toàn Pinyin & Hán tự ở mức cao; bật Pinyin cho người mới!)
  const pureListenWord = focusWords[2] ?? focusWords[0];
  if (pureListenWord) {
      const built = pickHanziOpts(pureListenWord, 25, true);
      qs.push({
        id: `duo-lh-${pureListenWord.id}`,
        kind: 'listen-hanzi',
        badge: isGentleBeginner || isPhraseStepBeginner || deferSentenceScrambleToStage2 ? 'Luyện nghe · Chọn từ' : 'Nghe thuần · Không Pinyin',
        promptVi: 'Nghe kỹ phát âm (tốc độ chuẩn hoặc chậm) và chọn đúng chữ Hán:',
        hanzi: pureListenWord.hanzi,
        pinyin: pureListenWord.pinyin,
        meaningVi: pureListenWord.meaningVi,
        audio: pureListenWord.audio,
        options: built.options,
        answer: pureListenWord.hanzi,
        explainVi: `${pureListenWord.hanzi} (${pureListenWord.pinyin}) = ${pureListenWord.meaningVi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-hanzi', word: pureListenWord, grammar }),
        sourceWord: pureListenWord,
        hidePinyinBeforeAnswer: !isGentleBeginner && !isPhraseStepBeginner && !deferSentenceScrambleToStage2,
        hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
      });
  }

  // BẬC 2.2 (Chặng 1): Thêm 1 câu đảo chiều Nghĩa Việt -> Hán tự trên từ trọng tâm thứ 3/4 để củng cố đủ vòng nhớ
  const revRecallWord = deferSentenceScrambleToStage2 ? (focusWords[3] ?? focusWords[2] ?? focusWords[0]) : undefined;
  if (revRecallWord) {
    const built = pickHanziOpts(revRecallWord, 33, false);
    qs.push({
      id: `duo-m2h-extra-${revRecallWord.id}`,
      kind: 'meaning-to-hanzi',
      badge: 'Củng cố mặt chữ · Việt → Trung',
      promptVi: 'Chọn chữ Hán đúng với nghĩa tiếng Việt dưới đây:',
      hanzi: revRecallWord.hanzi,
      pinyin: revRecallWord.pinyin,
      meaningVi: revRecallWord.meaningVi,
      audio: revRecallWord.audio,
      options: built.options,
      answer: revRecallWord.hanzi,
      explainVi: `${revRecallWord.hanzi} (${revRecallWord.pinyin}) = ${revRecallWord.meaningVi}`,
      coachTipVi: buildSmartMistakeCoach({ kind: 'listen-meaning', word: revRecallWord, grammar }),
      sourceWord: revRecallWord,
      hidePinyinBeforeAnswer: false,
      hasUntaughtDistractor: built.hasUntaughtDistractor || undefined,
    });
  }

  // BẬC 2.5 (Chặng 2+ / Huyền thoại): Ghép thẻ chữ đơn Lego — KHÔNG xuất hiện ở Chặng 1 người mới (đẩy xếp Hán tự sang Chặng 2+)
  if (!deferSentenceScrambleToStage2 && isGentleBeginner && topicId === 1) {
    const legoMap: Record<
      number,
      { hanzi: string; pinyin: string; vi: string; tiles: string[]; tipVi: string }[]
    > = {
      1: [
        {
          hanzi: '你好',
          pinyin: 'nǐ hǎo',
          vi: 'Xin chào',
          tiles: ['你', '好', '我', '吗'],
          tipVi: '💡 Bạn vừa tự ghép 2 chữ đơn 你 + 好 thành lời chào "你好" (đọc biến điệu ní hǎo)!',
        },
        {
          hanzi: '你好吗',
          pinyin: 'nǐ hǎo ma',
          vi: 'Bạn có khỏe không?',
          tiles: ['你', '好', '吗', '我'],
          tipVi: '💡 Thêm trợ từ hỏi "吗" vào cuối "你好" là thành câu hỏi thăm 3 chữ "你好吗？"!',
        },
      ],
      2: [
        {
          hanzi: '我很好',
          pinyin: 'wǒ hěn hǎo',
          vi: 'Tôi rất khỏe',
          tiles: ['我', '很', '好', '不', '他'],
          tipVi: '💡 Tiếng Trung nối Chủ ngữ + Tính từ bằng "很" (không dùng 是): 我很好 = Tôi rất khỏe!',
        },
        {
          hanzi: '不是',
          pinyin: 'bú shì',
          vi: 'Không phải',
          tiles: ['不', '是', '很', '他'],
          tipVi: '💡 Biến điệu chữ 不 trước thanh 4 (shì): viết bù shì nhưng đọc là bú shì!',
        },
      ],
      3: [
        {
          hanzi: '您好',
          pinyin: 'nín hǎo',
          vi: 'Chào ngài / chào thầy cô',
          tiles: ['您', '好', '人', '请'],
          tipVi: '💡 Thay 你 bằng kính ngữ 您 thành 您好 — cách chào cực lịch sự với người lớn tuổi!',
        },
        {
          hanzi: '我们',
          pinyin: 'wǒ men',
          vi: 'Chúng tôi / chúng mình',
          tiles: ['我', '们', '他', '人'],
          tipVi: '💡 Gắn hậu tố số nhiều 们 sau đại từ nhân xưng: 我 + 们 = 我们 (chúng tôi), 你 + 们 = 你们 (các bạn)!',
        },
      ],
    };
    const legos = (legoMap[lessonIndex] ?? []).filter((lg) => validateSentenceAgainstTaught('zh', lg.hanzi, zhLexicon).ok);
    legos.forEach((lg, idx) => {
      const validTiles = lg.tiles.filter((t) => validateSentenceAgainstTaught('zh', t, zhLexicon).ok);
      const seenTile = new Set(validTiles);
      const minTileCount = Array.from(lg.hanzi.replace(/[^\u4e00-\u9fff]/g, '')).length + 1;
      if (validTiles.length < minTileCount) {
        for (const w of shuffleWithSeed(effectiveAllowedPool, seed + 23 + idx * 11)) {
          for (const ch of Array.from(w.hanzi.replace(/[^\u4e00-\u9fff]/g, ''))) {
            if (!seenTile.has(ch) && validateSentenceAgainstTaught('zh', ch, zhLexicon).ok) {
              seenTile.add(ch);
              validTiles.push(ch);
              break;
            }
          }
          if (validTiles.length >= minTileCount + 1) break;
        }
      }
      const matchedAudio = pool.find((w) => w.hanzi === lg.hanzi)?.audio;
      qs.push({
        id: `duo-lego-t1-l${lessonIndex}-${idx}`,
        kind: 'word-bank',
        badge: `Ghép Lego · Từ 1 chữ lên ${lg.hanzi.length} chữ`,
        promptVi: 'Ghép chính những chữ đơn bạn vừa học để tạo cụm tiếng Trung:',
        sentenceHanzi: lg.hanzi,
        sentencePinyin: lg.pinyin,
        sentenceVi: lg.vi,
        audio: matchedAudio,
        bankTiles: shuffleWithSeed(validTiles, seed + 29 + idx * 17),
        bankTilePhonetics: buildZhBankTilePhonetics(validTiles, lg.hanzi, lg.pinyin, [...effectiveAllowedPool, ...pool]),
        answer: lg.hanzi,
        explainVi: `${lg.hanzi} (${lg.pinyin}) — ${lg.vi}`,
        coachTipVi: lg.tipVi,
        hidePinyinBeforeAnswer: false,
      });
    });
  }

  // BẬC 2 (Câu 5): Thanh điệu — YL-142 (SPEC-THANH-DIEU Mục 2.3):
  // - Chủ đề 1 Bài 1–3 (`isGentleBeginner || isSoftStarter`): giữ `tone-identify` cơ bản 5 thanh.
  // - Từ Chủ đề 1 Bài 4 trở đi & toàn bộ Stage 1–4: mở `tone-pair` với bộ chọn trọng số ma trận 4×4
  //   (ưu tiên 2-3 / 3-2 ×4.0, đủ 20 cặp thanh, lọc sạch denylist YL-046, ẩn Pinyin trước khi trả lời).
  const isStage1Beginner = !isLegendary && stage === 1 && startingLevel <= 2;
  const hasToneWeakness = weakDiagCodes.some((c) => c.startsWith('zh.listen.tone'));
  const allowTonePair =
    !isGentleBeginner &&
    (!isSoftStarter || hasToneWeakness) &&
    (!isStage1Beginner || topicId > 1 || lessonIndex >= 4 || hasToneWeakness);
  if (allowTonePair) {
    const weightedPick =
      selectWeightedTonePairWord(focusWords, seed + 37) ?? selectWeightedTonePairWord(sessionWords, seed + 37);
    if (weightedPick) {
      const twoSylWord = weightedPick.word;
      const correctPair = weightedPick.pair;
      const [t1, t2] = correctPair.split('-');
      const distractorPairs = pickConfusableTonePairDistractors(correctPair, seed + 37);
      const toneName = (t: string) => (t === '5' ? 'Nhẹ' : `Thanh ${t}`);
      const opts: DuoOption[] = shuffleWithSeed([correctPair, ...distractorPairs], seed + 41).map((p) => {
        const [a, b] = p.split('-');
        return p === correctPair
          ? { label: `${toneName(a)} + ${toneName(b)}`, sub: p, value: p }
          : {
              label: `${toneName(a)} + ${toneName(b)}`,
              sub: p,
              value: p,
              diagTag: 'tone-only',
              relationTags: ['tone-only'],
              diagDetail: `${correctPair}->${p}`,
            };
      });
      const breakdown = alignSentenceSyllables(twoSylWord.hanzi, twoSylWord.pinyin);
      const hanziSlots = breakdown.slots.filter((s) => !s.isNonHanzi && s.surfacePinyin);
      const surfacePinyin = hanziSlots.map((s) => s.surfacePinyin).join(' ');
      const hasToneSandhiChange = hanziSlots.some(
        (s) => s.sandhiRule && s.sandhiRule !== 'half-third' && s.citationTone !== s.surfaceTone,
      );
      const tonePairExplain =
        hasToneSandhiChange && surfacePinyin && surfacePinyin.toLowerCase() !== twoSylWord.pinyin.trim().toLowerCase()
          ? `"${twoSylWord.hanzi}" viết gốc là ${twoSylWord.pinyin}, khi đọc biến điệu thành ${surfacePinyin} (${toneName(t1)} + ${toneName(t2)}).`
          : `"${twoSylWord.hanzi}" đọc là ${twoSylWord.pinyin} (${toneName(t1)} + ${toneName(t2)}).`;
      qs.push({
        id: `duo-tp-${twoSylWord.id}`,
        kind: 'tone-pair',
        badge: 'Luyện tai · Cặp thanh điệu',
        promptVi: `Nghe từ 2 âm tiết "${twoSylWord.hanzi}" và chọn đúng cặp thanh điệu (thanh đọc thực tế):`,
        hanzi: twoSylWord.hanzi,
        pinyin: twoSylWord.pinyin,
        meaningVi: twoSylWord.meaningVi,
        audio: twoSylWord.audio,
        options: opts,
        answer: correctPair,
        explainVi: tonePairExplain,
        coachTipVi: buildSmartMistakeCoach({
          kind: 'tone-pair',
          targetHanzi: twoSylWord.hanzi,
          targetPinyin: twoSylWord.pinyin,
          word: twoSylWord,
        }),
        sourceWord: twoSylWord,
        hidePinyinBeforeAnswer: true,
      });
    } else if (sessionWords.length > 0) {
      const toneCandidate = pickEligibleToneIdentifyWord(sessionWords, seed + 43, effectiveAllowedPool);
      if (toneCandidate) {
        qs.push(buildToneIdentifyQuestion(toneCandidate, effectiveAllowedPool, seed + 43));
      }
    }
  }

  // BẬC 2 (Câu 6): Đã bỏ câu ghép bộ thủ đoán mò ở bài học thường (chỉ dùng chuỗi 6 bước có căn cứ trên chữ trọng tâm; bộ thủ trong suốt chỉ học theo cụm ví dụ ở Cấu tạo Hán tự).

  // BẬC 2 (Câu 7): Dịch Trung → Việt — Cổng Giáo Trình 3 tầng (100% từ + chữ ĐÃ DẠY trong taught_set, không cheat list!)
  const usedSentenceTargets = new Set<string>();
  const buildStrictZhTileDistractors = (
    targetWord: WordItem | undefined,
    toks: string[],
    seedOffset: number,
    isListening = false,
  ): string[] => {
    const maxTilesTotal = stage <= 1 && startingLevel <= 1 ? 7 : 10;
    const maxDistractors = Math.max(0, Math.min(2, maxTilesTotal - toks.length));
    if (maxDistractors === 0) return [];
    const tokSet = new Set(toks.map((t) => t.trim()));
    const taughtPool = effectiveAllowedPool.filter(
      (w) => !tokSet.has(w.hanzi.trim()) && validateSentenceAgainstTaught('zh', w.hanzi, zhLexicon).ok,
    );
    const rawDist =
      taughtPool.length >= 2
        ? shuffleWithSeed(taughtPool, seed + seedOffset)
        : targetWord
          ? pickSmartDistractors(targetWord, lessonWords, pool, 4, seed + seedOffset, isListening, effectiveAllowedPool, {
              avoidHomophones: isListening,
              allowUntaughtFallback: false,
            }).filter((d) => !tokSet.has(d.hanzi.trim()) && validateSentenceAgainstTaught('zh', d.hanzi, zhLexicon).ok)
          : [];
    const distractors: string[] = [];
    const seenDist = new Set<string>(tokSet);
    for (const d of rawDist) {
      const hk = d.hanzi.trim();
      if (!hk || seenDist.has(hk)) continue;
      seenDist.add(hk);
      distractors.push(d.hanzi);
      if (distractors.length >= maxDistractors) break;
    }
    return distractors;
  };

  const zhViCand =
    deferSentenceScrambleToStage2 || isGentleBeginner
      ? null
      : selectOrComposeCurriculumSentence({
        lang: 'zh',
        focusWords,
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon: zhLexicon,
        extraUnitCandidates: extraZhCandidates,
        excludeTargets: usedSentenceTargets,
        stage,
        startingLevel,
        recapWords: interleave,
        seed: seed + 59,
      });
  const zhViWord = (zhViCand?.sourceWord as WordItem | undefined) ?? focusWords[0] ?? sessionWords[0];
  if (zhViCand && zhViWord) {
    usedSentenceTargets.add(zhViCand.target.toLowerCase());
    const viTokens = splitViTokens(zhViCand.vi);
    if (viTokens.length >= 2) {
      const viLower = new Set(viTokens.map((v) => v.toLowerCase()));
      const maxViDist = stage <= 1 && startingLevel <= 1 ? Math.max(1, Math.min(2, 7 - viTokens.length)) : 3;
      const extraVi = buildTaughtViDistractors(effectiveAllowedPool, viLower, seed + 61, maxViDist);
      const sentPy = zhViCand.pinyin ?? zhViCand.reading ?? '';
      qs.push({
        id: `duo-zhvi-${zhViWord.id}`,
        kind: 'translate-zh-vi',
        badge: 'Dịch Trung → Việt',
        promptVi: 'Đọc hoặc nghe câu tiếng Trung và dịch sang tiếng Việt:',
        sentenceHanzi: zhViCand.target,
        sentencePinyin: sentPy,
        sentenceVi: zhViCand.vi,
        audio: zhViCand.audio,
        bankTiles: shuffleWithSeed([...viTokens, ...extraVi], seed + 63),
        answer: normalizeViAnswer(zhViCand.vi),
        explainVi: `${zhViCand.target} (${sentPy}) → "${zhViCand.vi}"`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'translate-zh-vi', word: zhViWord, grammar }),
        sourceWord: zhViWord,
        hidePinyinBeforeAnswer: isLegendary || stage >= 3,
        curriculumSentenceTier: zhViCand.tier,
      });
    }
  }

  // BẬC 2-3 (Câu 8): NGHE CÂU -> XẾP THẺ HÁN TỰ — chỉ mở từ Chặng 2 trở đi (KHÔNG xuất hiện ở Chặng 1 người mới!)
  const listenTapCand =
    deferSentenceScrambleToStage2 || isGentleBeginner || isPhraseStepBeginner || isSoftStarter
      ? null
      : selectOrComposeCurriculumSentence({
          lang: 'zh',
          focusWords,
          unitTaughtWords,
          allowedWords: effectiveAllowedPool,
          lexicon: zhLexicon,
          extraUnitCandidates: extraZhCandidates,
          excludeTargets: usedSentenceTargets,
          preferWithAudio: true,
          stage,
          startingLevel,
          recapWords: interleave,
          seed: seed + 67,
        });
  const listenTapWord = (listenTapCand?.sourceWord as WordItem | undefined) ?? focusWords[0] ?? sessionWords[0];
  if (listenTapCand && listenTapWord) {
    const rawToks = splitSentenceTokens(listenTapCand.target, effectiveAllowedPool);
    const cleanExpected = listenTapCand.target.replace(/[^\u4e00-\u9fff0-9]/g, '');
    const allToksValid =
      rawToks.length >= 2 &&
      rawToks.join('').replace(/[^\u4e00-\u9fff0-9]/g, '') === cleanExpected &&
      rawToks.every((t) => validateSentenceAgainstTaught('zh', t, zhLexicon).ok);
    const toks = allToksValid ? rawToks : [];
    if (toks.length >= 2) {
      usedSentenceTargets.add(listenTapCand.target.toLowerCase());
      const distractors = buildStrictZhTileDistractors(listenTapWord, toks, 71, true);
      const ltapTiles = shuffleWithSeed([...toks, ...distractors], seed + 73);
      const ltapPy = listenTapCand.pinyin ?? listenTapCand.reading ?? '';
      qs.push({
        id: `duo-ltap-${listenTapWord.id}`,
        kind: 'listen-tap',
        badge: 'Nghe câu · Xếp Hán tự',
        promptVi: 'Nghe câu tiếng Trung rồi chạm thẻ ghép lại đúng câu vừa nghe:',
        sentenceHanzi: listenTapCand.target,
        sentencePinyin: ltapPy,
        sentenceVi: listenTapCand.vi,
        audio: listenTapCand.audio,
        bankTiles: ltapTiles,
        bankTilePhonetics: buildZhBankTilePhonetics(ltapTiles, listenTapCand.target, ltapPy, [...effectiveAllowedPool, ...pool]),
        answer: toks.join(''),
        explainVi: `${listenTapCand.target} (${ltapPy}) — ${listenTapCand.vi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'listen-tap', targetHanzi: listenTapCand.target, word: listenTapWord, grammar }),
        sourceWord: listenTapWord,
        hidePinyinBeforeAnswer: isLegendary || stage >= 3,
        curriculumSentenceTier: listenTapCand.tier,
      });
    }
  }

  // BẬC 3 (Câu 9): Khung Mẫu Câu Ngữ Pháp — lọc sạch lựa chọn trùng, xác nhận đáp án, khung câu, câu ví dụ VÀ lựa chọn đều thuộc `zhLexicon`!
  const focusHanziSet = new Set(focusWords.map((w) => w.hanzi.trim()));
  const allowedHanziSet = new Set(effectiveAllowedPool.map((w) => w.hanzi.trim()));
  const validPatterns = patterns.filter((p) => {
    const cs = p.slots?.choices ?? [];
    const ans = p.slots?.answerHanzi?.trim() ?? '';
    if (cs.length < 2 || !ans) return false;
    // Khóa cứng: đáp án mẫu câu PHẢI thực sự đã có trong tập từ đã dạy (`allowedHanziSet`) hoặc được cấu tạo hoàn toàn từ từ đã dạy (không lọt từ bài sau!)
    if (!allowedHanziSet.has(ans) && !validateSentenceAgainstTaught('zh', ans, zhLexicon).ok) return false;
    if (!validateSentenceAgainstTaught('zh', ans, zhLexicon).ok) return false;
    const frameText = String(p.frame ?? '').replace(/[_＿]+/g, '').trim();
    if (frameText && !validateSentenceAgainstTaught('zh', frameText, zhLexicon).ok) return false;
    if (p.exampleHanzi && !validateSentenceAgainstTaught('zh', p.exampleHanzi, zhLexicon).ok) return false;
    // Ở toàn bộ Chặng 1, chỉ đưa mẫu câu liên quan trực tiếp tới từ đang học trong bài (`focusHanziSet`)
    if (stage === 1) {
      const touchesFocus =
        focusHanziSet.has(ans) ||
        Array.from(focusHanziSet).some((fh) => fh && (p.exampleHanzi?.includes(fh) || frameText.includes(fh)));
      if (!touchesFocus) return false;
    }
    const taughtChoices = cs.filter((c) => validateSentenceAgainstTaught('zh', c.hanzi.trim(), zhLexicon).ok);
    const uniq = new Set(taughtChoices.map((c) => c.hanzi.trim()));
    return uniq.size >= 2 && uniq.has(ans);
  });
  const chosenPattern =
    !deferSentenceScrambleToStage2 && !isGentleBeginner && validPatterns.length > 0
      ? validPatterns[Math.abs(seed) % validPatterns.length]
      : undefined;
  if (!deferSentenceScrambleToStage2 && !isGentleBeginner && chosenPattern && chosenPattern.slots?.choices?.length >= 2) {
    const dedupChoices: typeof chosenPattern.slots.choices = [];
    const seenPatVal = new Set<string>();
    for (const c of chosenPattern.slots.choices) {
      const k = c.hanzi.trim();
      if (!k || seenPatVal.has(k) || !validateSentenceAgainstTaught('zh', k, zhLexicon).ok) continue;
      seenPatVal.add(k);
      dedupChoices.push(c);
    }
    const wordsByHanzi = new Map<string, WordItem>();
    for (const w of [...effectiveAllowedPool, ...pool]) {
      const k = w.hanzi.trim();
      if (!wordsByHanzi.has(k)) wordsByHanzi.set(k, w);
    }
    const pOpts: DuoOption[] = shuffleWithSeed(
      dedupChoices.map((c): DuoOption => {
        if (c.hanzi.trim() === chosenPattern.slots.answerHanzi.trim()) {
          return {
            label: c.hanzi,
            // GỐC 3: Chỉ hiển thị Pinyin thuần, không gắn gloss ngữ pháp `c.vi` làm lộ đáp án
            sub: c.pinyin,
            value: c.hanzi,
          };
        }
        const inferred = inferPrebakedZhOptionDiag(
          chosenPattern.slots.answerHanzi,
          c.hanzi,
          c.pinyin,
          c.vi,
          wordsByHanzi,
          'grammar-form',
        );
        return {
          label: c.hanzi,
          sub: c.pinyin,
          value: c.hanzi,
          diagTag: inferred.diagTag,
          relationTags: inferred.relationTags,
          diagDetail: inferred.diagDetail,
        };
      }),
      seed + 83,
    );
    qs.push({
      id: `duo-pat-${chosenPattern.id}`,
      kind: 'cloze-blank',
      badge: 'Mẫu câu ngữ pháp',
      promptVi: chosenPattern.slots.promptVi || 'Chọn mảnh ngữ pháp đúng để hoàn thành khung câu:',
      hanzi: chosenPattern.frame.replace(/_{2,}/g, '＿＿'),
      pinyin: chosenPattern.pinyin,
      sentenceHanzi: chosenPattern.exampleHanzi,
      sentencePinyin: chosenPattern.examplePinyin,
      sentenceVi: chosenPattern.exampleVi || chosenPattern.meaningVi,
      audio: chosenPattern.audio,
      options: pOpts,
      answer: chosenPattern.slots.answerHanzi,
      explainVi: `${chosenPattern.exampleHanzi} (${chosenPattern.examplePinyin}) — ${chosenPattern.exampleVi}`,
      coachTipVi: grammar?.vsVietnameseVi ? `So sánh Việt–Trung: ${grammar.vsVietnameseVi}` : undefined,
      hidePinyinBeforeAnswer: isLegendary || stage >= 3,
    });
  } else if (!deferSentenceScrambleToStage2 && !isGentleBeginner) {
    let clozeWord = sessionWords.find((w) =>
      w.examples?.some(
        (ex) =>
          ex.hanzi.includes(w.hanzi) &&
          ex.hanzi.length > w.hanzi.length + 1 &&
          validateSentenceAgainstTaught('zh', ex.hanzi, zhLexicon).ok,
      ),
    );
    let validEx: { hanzi: string; pinyin: string; vi: string; audio?: string } | undefined = clozeWord?.examples.find(
      (ex) =>
        ex.hanzi.includes(clozeWord!.hanzi) &&
        ex.hanzi.length > clozeWord!.hanzi.length + 1 &&
        validateSentenceAgainstTaught('zh', ex.hanzi, zhLexicon).ok,
    );
    if (!clozeWord || !validEx) {
      const composedCloze = selectOrComposeCurriculumSentence({
        lang: 'zh',
        focusWords,
        unitTaughtWords: [],
        allowedWords: effectiveAllowedPool,
        lexicon: zhLexicon,
        stage,
        startingLevel,
        seed: seed + 77,
      });
      if (composedCloze) {
        const owner = focusWords.find(
          (w) =>
            w.hanzi &&
            composedCloze.target.includes(w.hanzi) &&
            composedCloze.target.length > w.hanzi.length + 1,
        );
        const py = composedCloze.pinyin ?? composedCloze.reading ?? '';
        if (owner && py) {
          clozeWord = owner;
          validEx = {
            hanzi: composedCloze.target,
            pinyin: py,
            vi: composedCloze.vi,
            audio: composedCloze.audio,
          };
        }
      }
    }
    if (clozeWord && validEx) {
      const ex = validEx;
      const blanked = ex.hanzi.replace(clozeWord.hanzi, '＿＿');
      const others = pickSmartDistractors(clozeWord, lessonWords, pool, 3, seed + 79, false, effectiveAllowedPool, {
        allowUntaughtFallback: false,
      });
      const hasUntaught = others.some((d) => Boolean(d.relation.untaught));
      if (others.length >= 1) {
        const opts = shuffleWithSeed<DuoOption>(
          [
            { label: clozeWord.hanzi, sub: clozeWord.pinyin, value: clozeWord.hanzi },
            ...others.map((d) => ({
              label: d.hanzi,
              sub: d.pinyin,
              value: d.hanzi,
              diagTag: d.relation.primary,
              relationTags: d.relation.tags,
              diagDetail: d.relation.detail,
              untaught: d.relation.untaught,
            })),
          ],
          seed + 83,
        );
        qs.push({
          id: `duo-cloze-${clozeWord.id}`,
          kind: 'cloze-blank',
          badge: 'Điền từ vào ngữ cảnh',
          promptVi: 'Chọn từ thích hợp nhất điền vào chỗ trống:',
          hanzi: blanked,
          pinyin: blankTargetInPinyin(ex.pinyin, clozeWord.pinyin),
          sentenceHanzi: ex.hanzi,
          sentencePinyin: ex.pinyin,
          sentenceVi: ex.vi,
          audio: ex.audio,
          options: opts,
          answer: clozeWord.hanzi,
          explainVi: `${ex.hanzi} (${ex.pinyin}) — ${ex.vi}`,
          coachTipVi: buildSmartMistakeCoach({ kind: 'cloze-blank', word: clozeWord, grammar }),
          sourceWord: clozeWord,
          hidePinyinBeforeAnswer: isLegendary || stage >= 3,
          hasUntaughtDistractor: hasUntaught || undefined,
        });
      }
    }
  }

  // BẬC 3 (Câu 10): Dịch Việt → Trung — chỉ mở từ Chặng 2 trở đi (KHÔNG xếp câu ở Chặng 1 người mới!)
  const wbCand =
    deferSentenceScrambleToStage2 || isGentleBeginner
      ? null
    : selectOrComposeCurriculumSentence({
        lang: 'zh',
        focusWords,
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon: zhLexicon,
        extraUnitCandidates: extraZhCandidates,
        excludeTargets: usedSentenceTargets,
        stage,
        startingLevel,
        recapWords: interleave,
        seed: seed + 85,
      });
  const wbWord = (wbCand?.sourceWord as WordItem | undefined) ?? focusWords[0] ?? sessionWords[0];
  if (wbCand && wbWord) {
    const rawToks = splitSentenceTokens(wbCand.target, effectiveAllowedPool);
    const cleanExpected = wbCand.target.replace(/[^\u4e00-\u9fff0-9]/g, '');
    const allToksValid =
      rawToks.length >= 2 &&
      rawToks.join('').replace(/[^\u4e00-\u9fff0-9]/g, '') === cleanExpected &&
      rawToks.every((t) => validateSentenceAgainstTaught('zh', t, zhLexicon).ok);
    const toks = allToksValid ? rawToks : [];
    if (toks.length >= 2) {
      usedSentenceTargets.add(wbCand.target.toLowerCase());
      const distractors = buildStrictZhTileDistractors(wbWord, toks, 89, false);
      const wbTiles = shuffleWithSeed([...toks, ...distractors], seed + 91);
      const wbPy = wbCand.pinyin ?? wbCand.reading ?? '';
      qs.push({
        id: `duo-wb-${wbWord.id}`,
        kind: 'word-bank',
        badge: isLegendary ? 'Huyền Thoại · Dịch Việt → Trung' : 'Dịch Việt → Trung',
        promptVi: 'Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc chuyển sang gõ phím):',
        sentenceHanzi: wbCand.target,
        sentencePinyin: wbPy,
        sentenceVi: wbCand.vi,
        audio: wbCand.audio,
        bankTiles: wbTiles,
        bankTilePhonetics: buildZhBankTilePhonetics(wbTiles, wbCand.target, wbPy, [...effectiveAllowedPool, ...pool]),
        answer: toks.join(''),
        explainVi: `${wbCand.target} (${wbPy}) — ${wbCand.vi}`,
        coachTipVi: buildSmartMistakeCoach({ kind: 'word-bank', targetHanzi: wbCand.target, word: wbWord, grammar }),
        sourceWord: wbWord,
        hidePinyinBeforeAnswer: isLegendary || stage >= 3,
        curriculumSentenceTier: wbCand.tier,
      });
    }
  }

  // BẬC 3 (Câu 11): Đọc to có chấm điểm từng chữ — ưu tiên từ/câu thuần chữ Hán & bắt buộc câu thuộc taught_set!
  const speakWord =
    focusWords.find((w) => !/[A-Za-z]/.test(w.examples?.[0]?.hanzi ?? w.hanzi)) ?? focusWords[0] ?? sessionWords[0];
  if (speakWord) {
    const rawEx = speakWord.examples?.find(
      (ex) => !/[A-Za-z]/.test(ex.hanzi) && validateSentenceAgainstTaught('zh', ex.hanzi, zhLexicon).ok,
    );
    const speakCand =
      rawEx || isGentleBeginner || isPhraseStepBeginner
        ? null
        : selectOrComposeCurriculumSentence({
            lang: 'zh',
            focusWords: [speakWord],
            unitTaughtWords,
            allowedWords: effectiveAllowedPool,
            lexicon: zhLexicon,
            extraUnitCandidates: extraZhCandidates,
            stage,
            startingLevel,
            seed: seed + 95,
          });
    const safeEx =
      rawEx ??
      (speakCand && !/[A-Za-z]/.test(speakCand.target) && validateSentenceAgainstTaught('zh', speakCand.target, zhLexicon).ok
        ? {
            hanzi: speakCand.target,
            pinyin: speakCand.pinyin ?? speakCand.reading ?? '',
            vi: speakCand.vi,
            audio: speakCand.audio,
          }
        : undefined);
    const useWordOnly = deferSentenceScrambleToStage2 || isGentleBeginner || isPhraseStepBeginner || !safeEx;
    qs.push({
      id: `duo-speak-${speakWord.id}`,
      kind: 'quick-speak',
      badge: 'Đọc to · Chấm điểm từng chữ',
      promptVi: 'Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán:',
      hanzi: useWordOnly ? speakWord.hanzi : safeEx.hanzi,
      pinyin: useWordOnly ? speakWord.pinyin : safeEx.pinyin,
      meaningVi: useWordOnly ? speakWord.meaningVi : safeEx.vi,
      audio: useWordOnly ? speakWord.audio : safeEx.audio,
      answer: 'SPOKEN',
      explainVi: useWordOnly
        ? `${speakWord.hanzi} (${speakWord.pinyin}) = ${speakWord.meaningVi}`
        : `${safeEx.hanzi} (${safeEx.pinyin})`,
      sourceWord: speakWord,
    });
  }

  // BẬC 3 (Bước 4 & Bước 5 chuỗi 6 bước Hán tự trên CẢ bài học chính):
  // Bước 4: Tô nét có hướng dẫn trên chữ trọng tâm `focusChar` → Bước 5: Viết lại CHÍNH `focusChar` từ trí nhớ không mẫu (ẩn mặt chữ trên dòng đề, sai tự bật nét mẫu).
  if (!isLegendary && focusWords[0]) {
    const strokeOwner =
      focusWords.find((w) => Array.from(w.hanzi).some((c) => /[\u4e00-\u9fff]/.test(c))) ?? focusWords[0];
    const firstHanzi = Array.from(strokeOwner.hanzi).find((c) => /[\u4e00-\u9fff]/.test(c));
    if (firstHanzi) {
      const charPy = pinyinForHanzi(firstHanzi) || strokeOwner.pinyin;
      // Bước 4: Tô nét có hướng dẫn
      qs.push({
        id: `duo-stroke-${firstHanzi}`,
        kind: 'stroke-mini',
        badge: 'Bước 4 · Tô nét có hướng dẫn',
        promptVi: `Tô chuẩn thứ tự nét chữ "${firstHanzi}" (trong "${strokeOwner.hanzi}" — ${strokeOwner.meaningVi}):`,
        hanzi: firstHanzi,
        pinyin: charPy,
        meaningVi: strokeOwner.meaningVi,
        audio: strokeOwner.audio,
        strokeChar: firstHanzi,
        answer: 'WRITTEN',
        explainVi: `Đã hoàn thành thứ tự nét chuẩn chữ "${firstHanzi}"!`,
        coachTipVi: strokeOwner.mnemonic ? `💡 ${strokeOwner.mnemonic}` : undefined,
        sourceWord: strokeOwner,
      });
      // Bước 5: Viết lại CHÍNH chữ đó từ trí nhớ không mẫu — ẩn mặt chữ ở đề để không lộ hình!
      if (!isGentleBeginner) {
        qs.push({
          id: `duo-stroke-recall-${firstHanzi}`,
          kind: 'stroke-mini',
          badge: 'Bước 5 · Viết từ trí nhớ (không mẫu)',
          promptVi: `Nghe âm và viết lại chữ "${strokeOwner.meaningVi}" (sai sẽ hiện mẫu):`,
          hanzi: firstHanzi,
          pinyin: charPy,
          meaningVi: strokeOwner.meaningVi,
          audio: strokeOwner.audio,
          strokeChar: firstHanzi,
          hideOutline: true,
          answer: 'WRITTEN',
          explainVi: `Xuất sắc! Bạn đã tự viết lại chuẩn chữ "${firstHanzi}" từ trí nhớ!`,
          coachTipVi: strokeOwner.mnemonic ? `💡 ${strokeOwner.mnemonic}` : undefined,
          sourceWord: strokeOwner,
        });
      }
    }
  }

  return qs;
}

/** Xây bài ôn lỗi sai đa dạng dạng câu (Nghe thuần + Dịch câu + Ghép cặp) — dùng chung bộ lọc đồng âm tuyệt đối (YL-003) & diagTag (YL-004). */
export function buildVariedMistakeSession(
  mistakes: MistakeItem[],
  fallbackWords: WordItem[],
  allowedPool?: WordItem[],
  seedOverride?: number,
): DuoQuestion[] {
  const seed = seedOverride ?? Date.now() % 10000;
  const qs: DuoQuestion[] = [];
  // Lọc bỏ mục ghi chú tổng hợp không phải từ tiếng Trung hoặc bị lỗi nghĩa trùng mặt chữ (YB-P0-LEARN-02)
  const wordById = new Map(fallbackWords.map((w) => [w.id, w]));
  const wordByHanzi = new Map(fallbackWords.map((w) => [w.hanzi.trim(), w]));
  const slice = mistakes
    .filter((m) => /[\u4e00-\u9fff]/.test(m.hanzi))
    .map((m) => {
      const matched = wordById.get(m.id) ?? wordByHanzi.get(m.hanzi.trim());
      const resolvedMeaning =
        matched?.meaningVi && matched.meaningVi.trim() !== m.hanzi.trim()
          ? matched.meaningVi
          : m.meaningVi;
      return { ...m, meaningVi: resolvedMeaning };
    })
    .filter((m) => Boolean(m.meaningVi?.trim()) && m.meaningVi.trim() !== m.hanzi.trim())
    .slice(0, 7);

  slice.forEach((m, i) => {
    const matchedWord = wordById.get(m.id) ?? wordByHanzi.get(m.hanzi.trim());
    const resolvedPinyin = m.pinyin || matchedWord?.pinyin || pinyinForHanzi(m.hanzi) || '';
    const resolvedAudio = m.audio || matchedWord?.audio || undefined;
    const targetWord: WordItem = matchedWord ?? {
      id: m.id,
      topicId: m.topicId,
      hanzi: m.hanzi,
      pinyin: resolvedPinyin,
      meaningVi: m.meaningVi,
      radical: '',
      level: m.stage || 1,
      audio: resolvedAudio,
      examples: [],
    };
    const distractors = pickSmartDistractors(
      targetWord,
      fallbackWords,
      fallbackWords,
      3,
      seed + i * 17,
      true,
      allowedPool && allowedPool.length > 0 ? allowedPool : undefined,
      { avoidHomophones: true },
    );
    const hasUntaught = distractors.some((d) => Boolean(d.relation.untaught));

    if (i % 2 === 1 && resolvedAudio) {
      // Câu lẻ có audio -> Nghe thuần chọn Hán tự (đã chặn tuyệt đối đồng âm như 他/她/它)!
      const opts = shuffleWithSeed<DuoOption>(
        [
          { label: m.hanzi, sub: resolvedPinyin, value: m.hanzi },
          ...distractors.map((d) => ({
            label: d.hanzi,
            sub: d.pinyin,
            value: d.hanzi,
            diagTag: d.relation.primary,
            relationTags: d.relation.tags,
            diagDetail: d.relation.detail,
            untaught: d.relation.untaught,
          })),
        ],
        seed + i * 29,
      );
      qs.push({
        id: `mistake-lh-${m.id}-${i}`,
        kind: 'listen-hanzi',
        badge: `🎯 Sửa lỗi sai · Nghe thuần (nhầm ${m.misses} lần)`,
        promptVi: 'Nghe âm thanh và chọn đúng chữ Hán bạn từng nhầm:',
        hanzi: m.hanzi,
        pinyin: resolvedPinyin,
        meaningVi: m.meaningVi,
        audio: resolvedAudio,
        options: opts,
        answer: m.hanzi,
        explainVi: `${m.hanzi} (${resolvedPinyin}) = ${m.meaningVi}`,
        sourceWord: targetWord,
        mistakeId: m.id,
        hidePinyinBeforeAnswer: true,
        hasUntaughtDistractor: hasUntaught || undefined,
      });
    } else {
      const opts = shuffleWithSeed<DuoOption>(
        [
          { label: normalizeOptionGlossForChoice(m.meaningVi), value: m.id },
          ...distractors.map((d) => ({
            label: normalizeOptionGlossForChoice(d.meaningVi),
            value: d.id,
            diagTag: d.relation.primary,
            relationTags: d.relation.tags,
            diagDetail: d.relation.detail,
            untaught: d.relation.untaught,
          })),
        ],
        seed + i * 31,
      );
      qs.push({
        id: `mistake-q-${m.id}-${i}`,
        kind: 'listen-meaning',
        badge: `🎯 Sửa lỗi sai (nhầm ${m.misses} lần)`,
        promptVi: 'Ôn lại từ bạn vừa nhầm — chọn nghĩa tiếng Việt đúng:',
        hanzi: m.hanzi,
        pinyin: resolvedPinyin,
        meaningVi: m.meaningVi,
        audio: resolvedAudio,
        options: opts,
        answer: m.id,
        explainVi: `${m.hanzi} (${resolvedPinyin}) = ${m.meaningVi}`,
        sourceWord: targetWord,
        mistakeId: m.id,
        hasUntaughtDistractor: hasUntaught || undefined,
      });
    }
  });

  const mistakePairs: MistakeItem[] = [];
  const seenMpHz = new Set<string>();
  const seenMpVi = new Set<string>();
  for (const m of slice) {
    if (mistakePairs.length >= 4) break;
    const hk = m.hanzi.trim();
    const vk = m.meaningVi.trim().toLowerCase();
    if (seenMpHz.has(hk) || seenMpVi.has(vk)) continue;
    if (mistakePairs.some((prev) => detectSenseOverlap(prev.meaningVi, m.meaningVi))) continue;
    seenMpHz.add(hk);
    seenMpVi.add(vk);
    mistakePairs.push(m);
  }
  if (mistakePairs.length >= 3) {
    qs.push({
      id: `mistake-mp-${seed}`,
      kind: 'match-pairs',
      badge: '🧩 Ghép cặp củng cố lỗi sai',
      promptVi: 'Ghép chuẩn toàn bộ các từ vừa ôn để chốt trí nhớ:',
      pairs: mistakePairs.map((m) => ({
        id: m.id,
        hanzi: m.hanzi,
        pinyin: m.pinyin || pinyinForHanzi(m.hanzi) || '',
        vi: m.meaningVi,
        audio: m.audio,
      })),
      answer: 'ALL_MATCHED',
      explainVi: 'Tuyệt vời! Bạn đã ghép chính xác nhóm từ cần củng cố.',
    });
  }
  return qs;
}

/** Xây bài 5 câu nhanh để "Luyện tập hồi +1 Tim" (Practice to Earn Hearts) — chặn tuyệt đối đồng âm (YL-003) & gắn diagTag (YL-004). */
export function buildHeartRecoverySession(
  mistakes: MistakeItem[],
  stageWords: WordItem[],
  allowedPool?: WordItem[],
  seedOverride?: number,
): DuoQuestion[] {
  const seed = seedOverride ?? Date.now() % 10000;
  const qs: DuoQuestion[] = [];
  const sourcePool = allowedPool && allowedPool.length > 0 ? allowedPool : stageWords;
  const wordById = new Map(stageWords.map((w) => [w.id, w]));
  const wordByHanzi = new Map(stageWords.map((w) => [w.hanzi.trim(), w]));
  const chosen: { id: string; hanzi: string; pinyin: string; meaningVi: string; audio?: string; mistakeId?: string; word?: WordItem }[] = [];

  for (const m of mistakes.slice(0, 3)) {
    const matched = wordById.get(m.id) ?? wordByHanzi.get(m.hanzi.trim());
    chosen.push({
      id: m.id,
      hanzi: m.hanzi,
      pinyin: m.pinyin || matched?.pinyin || pinyinForHanzi(m.hanzi) || '',
      meaningVi: m.meaningVi,
      audio: m.audio ?? matched?.audio,
      mistakeId: m.id,
      word: matched,
    });
  }
  const usedHanzi = new Set(chosen.map((c) => c.hanzi));
  for (const w of shuffleWithSeed(sourcePool, seed + 9)) {
    if (chosen.length >= 5) break;
    if (usedHanzi.has(w.hanzi)) continue;
    usedHanzi.add(w.hanzi);
    chosen.push({ id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, meaningVi: w.meaningVi, audio: w.audio, word: w });
  }

  chosen.slice(0, 4).forEach((item, i) => {
    const targetWord: WordItem = item.word ?? {
      id: item.id,
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      meaningVi: item.meaningVi,
      radical: '',
      level: 1,
      audio: item.audio,
      examples: [],
    };
    const distractors = pickSmartDistractors(
      targetWord,
      sourcePool,
      stageWords,
      3,
      seed + i * 23,
      true,
      allowedPool && allowedPool.length > 0 ? allowedPool : undefined,
      { avoidHomophones: true },
    );
    const hasUntaught = distractors.some((d) => Boolean(d.relation.untaught));
    qs.push({
      id: `heal-${item.id}-${i}`,
      kind: 'listen-meaning',
      badge: `❤️ Hồi Tim · Câu ${i + 1}/5`,
      promptVi: 'Trả lời đúng để hồi lại Tim học tập:',
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      meaningVi: item.meaningVi,
      audio: item.audio,
      options: shuffleWithSeed<DuoOption>(
        [
          { label: normalizeOptionGlossForChoice(item.meaningVi), value: item.id },
          ...distractors.map((d) => ({
            label: normalizeOptionGlossForChoice(d.meaningVi),
            value: d.id,
            diagTag: d.relation.primary,
            relationTags: d.relation.tags,
            diagDetail: d.relation.detail,
            untaught: d.relation.untaught,
          })),
        ],
        seed + i * 29,
      ),
      answer: item.id,
      explainVi: `${item.hanzi} (${item.pinyin}) = ${item.meaningVi}`,
      sourceWord: targetWord,
      mistakeId: item.mistakeId,
      hasUntaughtDistractor: hasUntaught || undefined,
    });
  });

  const healPairs: typeof chosen = [];
  const seenHealHz = new Set<string>();
  const seenHealVi = new Set<string>();
  for (const c of chosen) {
    if (healPairs.length >= 4) break;
    const hk = c.hanzi.trim();
    const vk = c.meaningVi.trim().toLowerCase();
    if (seenHealHz.has(hk) || seenHealVi.has(vk)) continue;
    if (healPairs.some((prev) => detectSenseOverlap(prev.meaningVi, c.meaningVi))) continue;
    seenHealHz.add(hk);
    seenHealVi.add(vk);
    healPairs.push(c);
  }
  if (healPairs.length >= 3) {
    qs.push({
      id: `heal-mp-${seed}`,
      kind: 'match-pairs',
      badge: '❤️ Hồi Tim · Chốt ghép cặp (5/5)',
      promptVi: 'Ghép nhanh các cặp từ để nhận lại +1 Tim!',
      pairs: healPairs.map((c) => ({
        id: c.id,
        hanzi: c.hanzi,
        pinyin: c.pinyin,
        vi: c.meaningVi,
        audio: c.audio,
      })),
      answer: 'ALL_MATCHED',
      explainVi: 'Hoàn hảo! Bạn đã hồi thêm Tim và sẵn sàng tiếp tục lộ trình.',
    });
  }
  return qs;
}

/**
 * Xây Bài Kiểm Tra Xếp Trình Độ (Placement Test 12 câu = 3 câu × 4 Chặng).
 * Giúp người đã biết tiếng Trung mở khóa thẳng đúng Cấp độ phù hợp!
 */
export function buildPlacementTestSession(
  stageWordLists: [WordItem[], WordItem[], WordItem[], WordItem[]],
  curriculum: CurriculumMeta,
): { questions: (DuoQuestion & { stageLevel: number })[] } {
  const seed = Date.now() % 10000;
  const out: (DuoQuestion & { stageLevel: number })[] = [];

  stageWordLists.forEach((words, idx) => {
    const stageNum = idx + 1;
    const stageTitle = curriculum.stages[idx]?.title ?? `Cấp ${stageNum}`;
    const sample = shuffleWithSeed(words.filter((w) => w.examples?.length > 0), seed + stageNum * 41).slice(0, 3);
    sample.forEach((w, j) => {
      const others = pickSmartDistractors(w, words, words, 3, seed + stageNum * 13 + j * 7, j === 1);
      if (j === 0) {
        out.push({
          id: `place-s${stageNum}-m-${w.id}`,
          kind: 'listen-meaning',
          badge: `🧭 Xếp cấp · ${stageTitle}`,
          promptVi: 'Chọn nghĩa tiếng Việt đúng của từ sau:',
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          meaningVi: w.meaningVi,
          audio: w.audio,
          options: shuffleWithSeed<DuoOption>(
            [
              { label: w.meaningVi, value: w.id },
              ...others.map((x) => ({
                label: x.meaningVi,
                value: x.id,
                diagTag: x.relation.primary,
                relationTags: x.relation.tags,
                diagDetail: x.relation.detail,
              })),
            ],
            seed + stageNum * 19,
          ),
          answer: w.id,
          explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
          hidePinyinBeforeAnswer: stageNum >= 2,
          stageLevel: stageNum,
        });
      } else if (j === 1) {
        out.push({
          id: `place-s${stageNum}-lh-${w.id}`,
          kind: 'listen-hanzi',
          badge: `🧭 Xếp cấp · Nghe ${stageTitle}`,
          promptVi: 'Nghe phát âm và chọn chữ Hán tương ứng:',
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          meaningVi: w.meaningVi,
          audio: w.audio,
          options: shuffleWithSeed<DuoOption>(
            [
              { label: w.hanzi, sub: w.pinyin, value: w.hanzi },
              ...others.map((x) => ({
                label: x.hanzi,
                sub: x.pinyin,
                value: x.hanzi,
                diagTag: x.relation.primary,
                relationTags: x.relation.tags,
                diagDetail: x.relation.detail,
              })),
            ],
            seed + stageNum * 23,
          ),
          answer: w.hanzi,
          explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
          hidePinyinBeforeAnswer: true,
          stageLevel: stageNum,
        });
      } else {
        const clozeWord =
          w.examples?.[0]?.hanzi.includes(w.hanzi)
            ? w
            : words.find((cand) => cand.examples?.[0]?.hanzi.includes(cand.hanzi) && !sample.some((s) => s.id === cand.id)) ?? w;
        const ex = clozeWord.examples[0];
        if (ex?.hanzi.includes(clozeWord.hanzi)) {
          const clozeDist = pickSmartDistractors(clozeWord, words, words, 3, seed + stageNum * 13 + j * 7, false);
          const blanked = ex.hanzi.replace(clozeWord.hanzi, '＿＿');
          out.push({
            id: `place-s${stageNum}-cl-${clozeWord.id}`,
            kind: 'cloze-blank',
            badge: `🧭 Xếp cấp · Ngữ cảnh ${stageTitle}`,
            promptVi: 'Chọn từ thích hợp điền vào câu:',
            hanzi: blanked,
            pinyin: stageNum <= 2 ? blankTargetInPinyin(ex.pinyin, clozeWord.pinyin) : undefined,
            sentenceHanzi: ex.hanzi,
            sentenceVi: ex.vi,
            audio: ex.audio,
            options: shuffleWithSeed<DuoOption>(
              [
                { label: clozeWord.hanzi, sub: clozeWord.pinyin, value: clozeWord.hanzi },
                ...clozeDist.map((x) => ({
                  label: x.hanzi,
                  sub: x.pinyin,
                  value: x.hanzi,
                  diagTag: x.relation.primary,
                  relationTags: x.relation.tags,
                  diagDetail: x.relation.detail,
                })),
              ],
              seed + stageNum * 29,
            ),
            answer: clozeWord.hanzi,
            explainVi: `${ex.hanzi} (${ex.pinyin}) — ${ex.vi}`,
            hidePinyinBeforeAnswer: stageNum >= 2,
            stageLevel: stageNum,
          });
        } else {
          out.push({
            id: `place-s${stageNum}-m2-${w.id}`,
            kind: 'listen-meaning',
            badge: `🧭 Xếp cấp · ${stageTitle}`,
            promptVi: 'Chọn nghĩa tiếng Việt đúng của từ sau:',
            hanzi: w.hanzi,
            pinyin: w.pinyin,
            meaningVi: w.meaningVi,
            audio: w.audio,
            options: shuffleWithSeed<DuoOption>(
              [
                { label: w.meaningVi, value: w.id },
                ...others.map((x) => ({
                  label: x.meaningVi,
                  value: x.id,
                  diagTag: x.relation.primary,
                  relationTags: x.relation.tags,
                  diagDetail: x.relation.detail,
                })),
              ],
              seed + stageNum * 29,
            ),
            answer: w.id,
            explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
            hidePinyinBeforeAnswer: stageNum >= 2,
            stageLevel: stageNum,
          });
        }
      }
    });
  });

  return { questions: out };
}

/**
 * Xây Phiên Cấu Tạo Hán Tự (Component Session chuẩn Duolingo Chinese 2025):
 * Gắn trực tiếp lên từng Chủ đề trên Đường Path gồm:
 * - 3 câu ghép bộ thủ hình thanh / hội ý của chính các chữ trong Chủ đề
 * - 2 câu nghe thuần nhận diện mặt chữ Hán (nhiễu cùng bộ thủ/âm)
 * - 2 câu viết nét chữ trọng tâm trên ô Mễ Tự Cách.
 */
export function buildComponentSession(params: {
  topicId: number;
  topicWords: WordItem[];
  stagePool: WordItem[];
  allowedPool?: WordItem[];
  radicalsBundle: RadicalsBundle | null;
  seed?: number;
}): DuoQuestion[] {
  const { topicId, topicWords, stagePool, radicalsBundle } = params;
  const seed = params.seed ?? (topicId * 131 + 17);
  const pool = stagePool.length >= 6 ? stagePool : topicWords;
  const effectiveAllowed = params.allowedPool && params.allowedPool.length > 0 ? params.allowedPool : topicWords;
  const qs: DuoQuestion[] = [];
  const usedChars = new Set<string>();

  // Chuỗi 6 bước học Hán tự có căn cứ (không còn ghép bộ thủ đoán mò kiểu ? + 夕 = 岁):
  // 1. Gặp từ trong ngữ cảnh + nghe · 2. Nối chữ ↔ Pinyin ↔ nghĩa · 3. Phân biệt chữ dễ nhầm hình/âm
  // 4. Tô nét có hướng dẫn · 5. Viết từ trí nhớ không mẫu · 6. Dùng trong câu (+ tối đa 1 cụm bộ thủ trong suốt thật sự).
  const audioWords = shuffleWithSeed(topicWords.filter((w) => w.audio), seed + 3);

  // Bước 1: Gặp nguyên từ trong câu thật + nghe + ngữ cảnh (chỉ dùng câu ví dụ thuộc tập đã học `effectiveAllowed`!)
  const step1CompLexicon = buildTaughtLexicon({
    lang: 'zh',
    allowedWords: effectiveAllowed,
    unitOrTopicId: topicId,
    stage: topicWords[0]?.level ?? 1,
  });
  const step1Word = audioWords[0] ?? topicWords[0];
  if (step1Word) {
    const others1 = pickSmartDistractors(step1Word, topicWords, pool, 3, seed + 11, true, effectiveAllowed, {
      allowUntaughtFallback: false,
    });
    const ex = step1Word.examples?.find((cand) => Boolean(cand.hanzi) && validateSentenceAgainstTaught('zh', cand.hanzi, step1CompLexicon).ok);
    qs.push({
      id: `comp-ctx-${step1Word.id}`,
      kind: 'listen-meaning',
      badge: 'Bước 1 · Nghe trong ngữ cảnh',
      promptVi: ex
        ? `Nghe và chọn nghĩa của “${step1Word.hanzi}” trong câu “${ex.hanzi}”:`
        : `Nghe phát âm và chọn nghĩa đúng của “${step1Word.hanzi}”:`,
      hanzi: step1Word.hanzi,
      pinyin: step1Word.pinyin,
      meaningVi: step1Word.meaningVi,
      audio: step1Word.audio,
      options: shuffleWithSeed<DuoOption>(
        [
          { label: step1Word.meaningVi, sub: step1Word.hanzi, value: step1Word.id },
          ...others1.map((x) => ({
            label: x.meaningVi,
            sub: x.hanzi,
            value: x.id,
            diagTag: x.relation.primary,
            relationTags: x.relation.tags,
            untaught: x.relation.untaught,
          })),
        ],
        seed + 13,
      ),
      answer: step1Word.id,
      explainVi: ex
        ? `${step1Word.hanzi} (${step1Word.pinyin}) = ${step1Word.meaningVi} · VD: ${ex.hanzi} (${ex.vi})`
        : `${step1Word.hanzi} (${step1Word.pinyin}) = ${step1Word.meaningVi}`,
      sourceWord: step1Word,
    });
  }

  // Bước 2: Nối chữ ↔ Pinyin ↔ nghĩa (4 cặp từ trong chủ đề)
  const pairPool = shuffleWithSeed(topicWords, seed + 17)
    .filter((w, idx, arr) => arr.findIndex((x) => x.meaningVi === w.meaningVi) === idx)
    .slice(0, 4);
  if (pairPool.length >= 3) {
    qs.push({
      id: `comp-mp-${topicId}`,
      kind: 'match-pairs',
      badge: 'Bước 2 · Nối chữ ↔ Pinyin ↔ nghĩa',
      promptVi: 'Ghép mỗi chữ Hán bên trái với đúng nghĩa tiếng Việt bên phải:',
      pairs: pairPool.map((w) => ({
        id: w.id,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        vi: w.meaningVi,
        audio: w.audio,
      })),
      answer: 'MATCHED',
      explainVi: `Đã nối chuẩn ${pairPool.length} từ cốt lõi của chủ đề!`,
    });
  }

  // Cụm bộ thủ trong suốt (tối đa 1 câu — CHỈ xuất hiện khi có chữ Hình thanh/Hội ý trong suốt thật sự, có ví dụ cùng bộ trước)
  if (radicalsBundle) {
    const shuffled = shuffleWithSeed(topicWords, seed + 23);
    for (let i = 0; i < shuffled.length; i++) {
      const subset = shuffled.slice(i, i + 4);
      const rc = buildRadicalAssemblyChallenge(subset, radicalsBundle, seed + i * 19);
      if (!rc || usedChars.has(rc.char)) continue;
      usedChars.add(rc.char);
      const seenCompRad = new Set<string>([rc.radical]);
      const uniqCompDist = rc.distractorRadicals.filter((d) => {
        if (!d.sym || seenCompRad.has(d.sym)) return false;
        seenCompRad.add(d.sym);
        return true;
      });
      const radOpts = shuffleWithSeed<DuoOption>(
        [
          { label: rc.radical, sub: rc.radicalMeaningVi, value: rc.radical },
          ...uniqCompDist.map((d) => ({
            label: d.sym,
            sub: d.meaningVi,
            value: d.sym,
            diagTag: 'same-radical' as const,
            relationTags: ['same-radical', 'lookalike-char'] as DistractorRelationTag[],
          })),
        ],
        seed + i * 29,
      );
      qs.push({
        id: `comp-rad-${rc.char}`,
        kind: 'radical-build',
        badge: 'Cụm bộ thủ trong suốt',
        promptVi: `Quan sát cụm ví dụ cùng bộ trước rồi chọn bộ thủ chỉ nghĩa ghép với "${rc.otherPart}" để tạo chữ có nghĩa "${rc.meaningVi}":`,
        hanzi: rc.char,
        pinyin: rc.pinyin,
        meaningVi: rc.meaningVi,
        radicalChallenge: rc,
        options: radOpts,
        answer: rc.radical,
        explainVi: `${rc.char} (${rc.pinyin}) = bộ ${rc.radical} (${rc.radicalMeaningVi}) + ${rc.otherPart}.`,
        coachTipVi: rc.explainVi,
      });
      break;
    }
  }

  // Bước 3: 2 câu nhận diện mặt chữ & phân biệt chữ dễ nhầm hình/âm (không Pinyin)
  const listenCandidates = shuffleWithSeed(topicWords.filter((w) => w.audio), seed + 41).slice(0, 2);
  listenCandidates.forEach((w, idx) => {
    const others = pickSmartDistractors(w, topicWords, pool, 3, seed + 53 + idx * 11, true, effectiveAllowed, {
      avoidHomophones: true,
    });
    const hasUntaught = others.some((d) => Boolean(d.relation.untaught));
    qs.push({
      id: `comp-lh-${w.id}`,
      kind: 'listen-hanzi',
      badge: 'Bước 3 · Phân biệt chữ dễ nhầm · Không Pinyin',
      promptVi: 'Nghe âm thanh và nhận diện chính xác mặt chữ Hán (cẩn thận chữ gần hình/âm):',
      hanzi: w.hanzi,
      pinyin: w.pinyin,
      meaningVi: w.meaningVi,
      audio: w.audio,
      options: shuffleWithSeed<DuoOption>(
        [
          { label: w.hanzi, sub: w.pinyin, value: w.hanzi },
          ...others.map((x) => ({
            label: x.hanzi,
            sub: x.pinyin,
            value: x.hanzi,
            diagTag: x.relation.primary,
            relationTags: x.relation.tags,
            diagDetail: x.relation.detail,
            untaught: x.relation.untaught,
          })),
        ],
        seed + 61 + idx * 7,
      ),
      answer: w.hanzi,
      explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
      sourceWord: w,
      hidePinyinBeforeAnswer: true,
      hasUntaughtDistractor: hasUntaught || undefined,
    });
  });

  // Bước 4 (tô nét có hướng dẫn) + Bước 5 (viết lại CHÍNH chữ đó từ trí nhớ không mẫu, ẩn mặt chữ trên đề)
  const strokeWords = shuffleWithSeed(topicWords, seed + 79);
  let focusStrokeItem: { char: string; word: WordItem } | null = null;
  for (const w of strokeWords) {
    const ch = Array.from(w.hanzi).find((c) => /[\u4e00-\u9fff]/.test(c));
    if (ch) {
      focusStrokeItem = { char: ch, word: w };
      break;
    }
  }
  if (!focusStrokeItem && step1Word) {
    const ch = Array.from(step1Word.hanzi).find((c) => /[\u4e00-\u9fff]/.test(c));
    if (ch) focusStrokeItem = { char: ch, word: step1Word };
  }
  if (focusStrokeItem) {
    const { char, word } = focusStrokeItem;
    const charPy = pinyinForHanzi(char) || word.pinyin;
    qs.push({
      id: `comp-stroke-${char}-0`,
      kind: 'stroke-mini',
      badge: 'Bước 4 · Tô nét có hướng dẫn',
      promptVi: `Tô chuẩn thứ tự nét chữ "${char}" (trong từ "${word.hanzi}" — ${word.meaningVi}):`,
      hanzi: char,
      pinyin: charPy,
      meaningVi: word.meaningVi,
      audio: word.audio,
      strokeChar: char,
      answer: 'WRITTEN',
      explainVi: `Đã hoàn thành thứ tự nét chuẩn chữ "${char}"!`,
      coachTipVi: word.mnemonic || undefined,
      sourceWord: word,
    });
    qs.push({
      id: `comp-stroke-${char}-1`,
      kind: 'stroke-mini',
      badge: 'Bước 5 · Viết từ trí nhớ (không mẫu)',
      promptVi: `Nghe âm và viết lại chữ vừa luyện (${word.meaningVi}), sai sẽ hiện mẫu:`,
      hanzi: char,
      pinyin: charPy,
      meaningVi: word.meaningVi,
      audio: word.audio,
      strokeChar: char,
      hideOutline: true,
      answer: 'WRITTEN',
      explainVi: `Xuất sắc! Bạn đã tự viết lại chuẩn chữ "${char}" từ trí nhớ!`,
      coachTipVi: word.mnemonic || undefined,
      sourceWord: word,
    });
  }

  // Bước 6: Dùng từ trong câu thật (ghép câu đúng trật tự tiếng Trung, 100% từ/chữ đã học)
  const compLexicon = buildTaughtLexicon({
    lang: 'zh',
    allowedWords: topicWords,
    unitOrTopicId: topicWords[0]?.topicId ?? 1,
    stage: topicWords[0]?.level ?? 1,
  });
  const sentCand = selectOrComposeCurriculumSentence({
    lang: 'zh',
    focusWords: topicWords.slice(0, 4),
    unitTaughtWords: topicWords,
    allowedWords: topicWords,
    lexicon: compLexicon,
    seed: seed + 93,
  });
  if (sentCand) {
    const sentOwner = (sentCand.sourceWord as WordItem | undefined) ?? topicWords[0];
    const tokens = splitSentenceTokens(sentCand.target, topicWords).filter((t) =>
      validateSentenceAgainstTaught('zh', t, compLexicon).ok,
    );
    if (tokens.length >= 2) {
      const tokSet = new Set(tokens);
      const distractors = topicWords
        .filter((w) => w.hanzi !== sentOwner?.hanzi && !tokSet.has(w.hanzi) && validateSentenceAgainstTaught('zh', w.hanzi, compLexicon).ok)
        .slice(0, 2)
        .map((w) => w.hanzi);
      const sentPy = sentCand.pinyin ?? sentCand.reading ?? '';
      qs.push({
        id: `comp-wb-${sentOwner?.id ?? 'topic'}`,
        kind: 'word-bank',
        badge: 'Bước 6 · Dùng chữ trong câu',
        promptVi: 'Sắp xếp thẻ chữ Hán theo đúng trật tự câu:',
        sentenceHanzi: sentCand.target,
        sentencePinyin: sentPy,
        sentenceVi: sentCand.vi,
        audio: sentCand.audio ?? sentOwner?.audio,
        bankTiles: shuffleWithSeed([...tokens, ...distractors], seed + 97),
        answer: tokens.join(''),
        explainVi: `${sentCand.target} (${sentPy}) = ${sentCand.vi}`,
        sourceWord: sentOwner,
        curriculumSentenceTier: sentCand.tier,
      });
    }
  }

  return qs;
}
