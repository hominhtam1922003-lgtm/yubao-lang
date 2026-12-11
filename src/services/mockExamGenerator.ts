/**
 * Bộ sinh đề & chấm điểm Kiểm Tra Tổng Hợp Nội Bộ thuần hàm (`mockExamGenerator.ts` — YL-100):
 * - Sinh chính xác 16 câu cân bằng 4×4 (4 Nghe hiểu · 4 Từ vựng · 4 Ngữ pháp · 4 Đọc hiểu) cho đủ 3 ngôn ngữ × 4 chặng.
 * - Trung thực tuyệt đối (`D-09`, `D-10`, `YL-042`): kiểm tra nội bộ theo Chặng 1–4 của chương trình Yubao Lang,
 *   KHÔNG tuyên bố tương đương khảo thí HSK / CEFR / JLPT và KHÔNG cấp chứng nhận khảo thí.
 * - An toàn độ tuổi (`DT2-004`): lọc 100% từ, ví dụ và mẫu ngữ pháp qua `ageContentGate`.
 * - Sạch đồng âm & đa đáp án (`YL-003`, `YL-026`): chặn đồng âm Pinyin (ZH) / Kana-reading (JA) / IPA (EN) ở Nghe hiểu,
 *   lọc chồng lấn nghĩa `detectSenseOverlap`, và đảm bảo 0 nhãn phương án trùng trong cùng câu hỏi.
 * - Sạch khuôn mẫu template (`DT2-036` 8 khung EN + `DT2-043` khung JA) ở phần Đọc hiểu; ưu tiên `examples[1+]` ở ZH.
 * - Không lặp `sourceItemId` giữa Nghe hiểu, Từ vựng và Đọc hiểu trong cùng 1 đề.
 * - Ưu tiên `taught_set` khi sinh đề & **CHẤM ĐIỂM CHỈ TRÊN `taught_set`** (`gradeMockExamAttempt`):
 *   câu ngoài `taught_set` bị tách riêng (`untaught-excluded`), không trừ điểm, không bơm điểm giả và không phạt IRT/FSRS (`YL-006`).
 */

import type { LangCode, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import type { LessonItem, PatternItem, ReadingItem, WordItem } from '../types/curriculum';
import { shuffleWithSeed } from '../utils/shuffle';
import {
  evaluateTextAgeGate,
  filterLangWordsForAgeBand,
  filterZhWordsForAgeBand,
} from './ageContentGate';
import type { ActiveLanguage, AgeBand } from './db';
import { computeDistractorBalanceScore, normalizeOptionGlossForChoice } from './distractorBalance';
import { detectSenseOverlap, normalizeExactPinyinKey } from './distractorDiagnostics';
import { mergeUnitWords } from './langCourseEngine';

export type MockSection = 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';

export const MOCK_SECTIONS: readonly MockSection[] = ['Nghe hiểu', 'Từ vựng', 'Ngữ pháp', 'Đọc hiểu'] as const;

export interface MockExamQuestion {
  id: string;
  section: MockSection;
  /** Nhãn kỹ năng hiển thị trung thực theo đúng bản chất câu hỏi (vd 'Đọc hiểu đoạn văn' / 'Đọc hiểu câu' / 'Điền từ ngữ cảnh' — Bug 132). */
  skillTagVi?: string;
  /** ID từ/pattern nguồn dùng chống trùng lặp giữa 4 phần trong cùng 1 đề. */
  sourceItemId: string;
  /** True nếu mục đích thuộc tập từ/mẫu đã học (`taught_set`) và được tính vào điểm kiểm chứng (YL-100). */
  inTaughtSet: boolean;
  /** True nếu mục đích chưa nằm trong `taught_set` — loại khỏi mẫu số chấm điểm & IRT/FSRS (YL-006). */
  untaught?: boolean;
  promptVi: string;
  stimulus?: string;
  /** Phiên âm hỗ trợ đọc hiểu (Pinyin cho ZH, có thể bật/tắt ngay trên đề thi). */
  stimulusPinyin?: string;
  /** Chú thích tại chỗ (tối đa 5 từ khoá mới) cho đoạn văn đọc hiểu — không bao giờ thả người học vào đoạn chữ trần chưa học. */
  stimulusGlossary?: Array<{ term: string; phonetic: string; vi: string }>;
  subStimulus?: string;
  speakText?: string;
  audioPath?: string;
  options: { label: string; value: string }[];
  answer: string;
  explainVi: string;
}

export interface MockExamBlueprint {
  lang: ActiveLanguage;
  stage: 1 | 2 | 3 | 4;
  /** Mô tả phạm vi thật của bài kiểm tra (không tuyên bố chuẩn HSK/CEFR/JLPT). */
  scopeLabelVi: string;
  disclaimerVi: string;
  durationSec: number;
  questions: MockExamQuestion[];
  /** Số sourceItemId phân biệt trong đề (>= 14/16; 0 lặp giữa Nghe hiểu, Từ vựng & Đọc hiểu). */
  uniqueSourceCount: number;
  /** Số câu nằm trong `taught_set` (được tính điểm) và ngoài `taught_set` (không tính điểm). */
  taughtQuestionCount: number;
  untaughtQuestionCount: number;
}

export type BuildMockExamParams =
  | {
      lang: 'zh';
      stage: 1 | 2 | 3 | 4;
      words: WordItem[];
      lessons?: LessonItem[];
      /** Kho bài đọc chặng (dùng sinh câu Đọc hiểu đoạn văn thật thay vì dịch 1 câu — Bug 132/109). */
      readings?: ReadingItem[];
      /** Tập wordId người học đã học (`taught_set`). Nếu truyền vào, đề ưu tiên rút từ đây và gắn cờ `inTaughtSet`. */
      taughtWordIds?: ReadonlySet<string> | readonly string[];
      /** Tập patternId người học đã gặp (tùy chọn; mặc định suy từ `lessons` có từ thuộc `taughtWordIds`). */
      taughtPatternIds?: ReadonlySet<string> | readonly string[];
      ageBand?: AgeBand;
      seed?: number;
    }
  | {
      lang: LangCode;
      stage: 1 | 2 | 3 | 4;
      stageUnits: LangUnit[];
      extraStageWords?: LangVocabItem[];
      /** Tập wordId người học đã học (`taught_set`). Nếu truyền vào, đề ưu tiên rút từ đây và gắn cờ `inTaughtSet`. */
      taughtWordIds?: ReadonlySet<string> | readonly string[];
      /** Tập patternId người học đã gặp (tùy chọn; mặc định suy từ các unit có từ thuộc `taughtWordIds`). */
      taughtPatternIds?: ReadonlySet<string> | readonly string[];
      ageBand?: AgeBand;
      seed?: number;
    };

export const MOCK_EXAM_DURATION_SEC = 480;

export const MOCK_EXAM_DISCLAIMER_VI =
  'Đề gồm 16 câu cân bằng 4 kỹ năng (Nghe · Từ vựng · Ngữ pháp · Đọc hiểu) trong 8 phút để tự kiểm chứng mức độ nắm bài theo chương trình Yubao Lang — không thay thế kỳ thi khảo thí chính thức HSK / CEFR / JLPT.';

/**
 * Danh sách khung câu template lặp nhân tạo cần lọc sạch khỏi phần Đọc hiểu (`DT2-036` 8 khung EN + `DT2-043` JA).
 */
export const TEMPLATE_SENTENCE_PATTERNS: readonly RegExp[] = [
  /Understanding\s+"/i,
  /You will often hear\s+"/i,
  /In\s+(?:A1|A2|B1|B2)\s+discussions/i,
  /In everyday conversation/i,
  /feels very\s+/i,
  /helps\s+(?:explain|you communicate naturally)/i,
  /When people talk about/i,
  /A common way to use/i,
  /会話で「.+」をよく使います/,
];

export function isTemplateMockSentence(sentence?: string): boolean {
  const s = (sentence || '').trim();
  if (!s) return true;
  return TEMPLATE_SENTENCE_PATTERNS.some((re) => re.test(s));
}

function getLangDisplayNameVi(lang: ActiveLanguage): string {
  if (lang === 'zh') return 'Tiếng Trung';
  if (lang === 'en') return 'Tiếng Anh';
  return 'Tiếng Nhật';
}

function normKey(s: string): string {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function toOptionalSet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> | null {
  if (!input) return null;
  return input instanceof Set ? input : new Set(input);
}

function pickBalancedZhDistractors(
  target: WordItem,
  primaryPool: WordItem[],
  fallbackPool: WordItem[],
  count: number,
  seed: number,
  opts: {
    keyFn: (w: WordItem) => string;
    avoidHomophones?: boolean;
    avoidSenseOverlap?: boolean;
    recentDistractorIds?: Set<string>;
  },
): WordItem[] {
  const targetKey = opts.keyFn(target);
  const targetPy = normalizeExactPinyinKey(target.pinyin);
  const usedIds = new Set<string>([target.id]);
  const usedKeys = new Set<string>(targetKey ? [targetKey] : []);
  const usedHanzi = new Set<string>([target.hanzi.trim()]);
  const usedPy = new Set<string>(targetPy ? [targetPy] : []);
  const chosenMeanings: string[] = [target.meaningVi];

  const selectPass = (pool: WordItem[], strictOverlap: boolean, needed: number): WordItem[] => {
    if (needed <= 0) return [];
    const candidates = shuffleWithSeed(pool, seed).filter((w) => {
      if (usedIds.has(w.id) || usedHanzi.has(w.hanzi.trim())) return false;
      const k = opts.keyFn(w);
      if (!k || usedKeys.has(k)) return false;
      if (opts.avoidHomophones) {
        const py = normalizeExactPinyinKey(w.pinyin);
        if (py && usedPy.has(py)) return false;
      }
      if (strictOverlap && chosenMeanings.some((m) => detectSenseOverlap(m, w.meaningVi))) {
        return false;
      }
      return true;
    });

    const scored = candidates.slice(0, 80).map((w, idx) => {
      const bal = computeDistractorBalanceScore({
        lang: 'zh',
        target: { text: target.hanzi, meaningVi: target.meaningVi, pos: target.partOfSpeech, topicId: target.topicId },
        candidate: { text: w.hanzi, meaningVi: w.meaningVi, pos: w.partOfSpeech, topicId: w.topicId },
      });
      const repeatPenalty = opts.recentDistractorIds?.has(w.id) ? -40 : 0;
      return { w, score: bal.scoreDelta + repeatPenalty + ((seed * 17 + idx * 13) % 7) };
    });
    scored.sort((a, b) => b.score - a.score);

    const out: WordItem[] = [];
    for (const item of scored) {
      if (out.length >= needed) break;
      const k = opts.keyFn(item.w);
      const hk = item.w.hanzi.trim();
      const py = normalizeExactPinyinKey(item.w.pinyin);
      if (!k || usedKeys.has(k) || usedHanzi.has(hk)) continue;
      if (opts.avoidHomophones && py && usedPy.has(py)) continue;
      if (strictOverlap && chosenMeanings.some((m) => detectSenseOverlap(m, item.w.meaningVi))) continue;
      usedIds.add(item.w.id);
      usedKeys.add(k);
      usedHanzi.add(hk);
      if (py) usedPy.add(py);
      chosenMeanings.push(item.w.meaningVi);
      out.push(item.w);
    }
    return out;
  };

  const wantOverlapFilter = opts.avoidSenseOverlap ?? true;
  const picked = selectPass(primaryPool, wantOverlapFilter, count);
  if (picked.length < count && fallbackPool !== primaryPool) {
    picked.push(...selectPass(fallbackPool, wantOverlapFilter, count - picked.length));
  }
  if (picked.length < count && wantOverlapFilter) {
    picked.push(...selectPass(primaryPool, false, count - picked.length));
    if (picked.length < count && fallbackPool !== primaryPool) {
      picked.push(...selectPass(fallbackPool, false, count - picked.length));
    }
  }
  return picked;
}

function pickBalancedLangDistractors(
  lang: LangCode,
  target: LangVocabItem,
  primaryPool: LangVocabItem[],
  fallbackPool: LangVocabItem[],
  count: number,
  seed: number,
  opts: {
    keyFn: (w: LangVocabItem) => string;
    avoidHomophones?: boolean;
    avoidSenseOverlap?: boolean;
    recentDistractorIds?: Set<string>;
  },
): LangVocabItem[] {
  const targetKey = opts.keyFn(target);
  const targetReading = normKey(target.reading ?? '');
  const targetPhonetic = normKey(target.phonetic ?? '');
  const usedIds = new Set<string>([target.id]);
  const usedKeys = new Set<string>(targetKey ? [targetKey] : []);
  const usedText = new Set<string>([normKey(target.text)]);
  const usedReading = new Set<string>(targetReading ? [targetReading] : []);
  const usedPhonetic = new Set<string>(targetPhonetic ? [targetPhonetic] : []);
  const chosenMeanings: string[] = [target.meaningVi];

  const selectPass = (pool: LangVocabItem[], strictOverlap: boolean, needed: number): LangVocabItem[] => {
    if (needed <= 0) return [];
    const candidates = shuffleWithSeed(pool, seed).filter((w) => {
      if (usedIds.has(w.id) || usedText.has(normKey(w.text))) return false;
      const k = opts.keyFn(w);
      if (!k || usedKeys.has(k)) return false;
      if (opts.avoidHomophones) {
        const r = normKey(w.reading ?? '');
        const p = normKey(w.phonetic ?? '');
        if (lang === 'ja' && r && usedReading.has(r)) return false;
        if (p && usedPhonetic.has(p)) return false;
      }
      if (strictOverlap && chosenMeanings.some((m) => detectSenseOverlap(m, w.meaningVi))) {
        return false;
      }
      return true;
    });

    const scored = candidates.slice(0, 80).map((w, idx) => {
      const bal = computeDistractorBalanceScore({
        lang,
        target: { text: target.text, meaningVi: target.meaningVi, pos: target.pos, topicId: target.unitId },
        candidate: { text: w.text, meaningVi: w.meaningVi, pos: w.pos, topicId: w.unitId },
      });
      const repeatPenalty = opts.recentDistractorIds?.has(w.id) ? -40 : 0;
      return { w, score: bal.scoreDelta + repeatPenalty + ((seed * 19 + idx * 11) % 7) };
    });
    scored.sort((a, b) => b.score - a.score);

    const out: LangVocabItem[] = [];
    for (const item of scored) {
      if (out.length >= needed) break;
      const k = opts.keyFn(item.w);
      const tk = normKey(item.w.text);
      const r = normKey(item.w.reading ?? '');
      const p = normKey(item.w.phonetic ?? '');
      if (!k || usedKeys.has(k) || usedText.has(tk)) continue;
      if (opts.avoidHomophones) {
        if (lang === 'ja' && r && usedReading.has(r)) continue;
        if (p && usedPhonetic.has(p)) continue;
      }
      if (strictOverlap && chosenMeanings.some((m) => detectSenseOverlap(m, item.w.meaningVi))) continue;
      usedIds.add(item.w.id);
      usedKeys.add(k);
      usedText.add(tk);
      if (r) usedReading.add(r);
      if (p) usedPhonetic.add(p);
      chosenMeanings.push(item.w.meaningVi);
      out.push(item.w);
    }
    return out;
  };

  const wantOverlapFilter = opts.avoidSenseOverlap ?? true;
  const picked = selectPass(primaryPool, wantOverlapFilter, count);
  if (picked.length < count && fallbackPool !== primaryPool) {
    picked.push(...selectPass(fallbackPool, wantOverlapFilter, count - picked.length));
  }
  if (picked.length < count && wantOverlapFilter) {
    picked.push(...selectPass(primaryPool, false, count - picked.length));
    if (picked.length < count && fallbackPool !== primaryPool) {
      picked.push(...selectPass(fallbackPool, false, count - picked.length));
    }
  }
  return picked;
}

/** Từ mang biến thể nhi hoá Bắc Kinh (儿 hóa) — chỉ đưa vào đề thi khi đã thuộc taught_set (Bug 114). */
const UNTAUGHT_ZH_ERHUA_RE = /[这哪那点玩事条下会孩画话空块头天]儿$/;

function buildZhMockQuestions(
  stage: 1 | 2 | 3 | 4,
  rawWords: WordItem[],
  lessons: LessonItem[],
  readings: ReadingItem[],
  ageBand: AgeBand,
  seed: number,
  taughtWordSet: ReadonlySet<string> | null,
  taughtPatternSet: ReadonlySet<string> | null,
): MockExamQuestion[] {
  const ageSafeWords = filterZhWordsForAgeBand(rawWords, ageBand);
  // Bug 114: Chặn từ nhi hoá Bắc Kinh (儿) chưa nằm trong bài đã dạy rơi vào đáp án đề thi
  const safeWords = ageSafeWords.filter(
    (w) => !UNTAUGHT_ZH_ERHUA_RE.test(w.hanzi.trim()) || Boolean(taughtWordSet?.has(w.id)),
  );
  const isWordTaught = (id: string) => (taughtWordSet ? taughtWordSet.has(id) : true);
  const taughtWords = taughtWordSet ? safeWords.filter((w) => taughtWordSet.has(w.id)) : safeWords;
  const untaughtWords = taughtWordSet ? safeWords.filter((w) => !taughtWordSet.has(w.id)) : [];
  // Ưu tiên tuyệt đối từ thuộc taught_set trước khi rơi về từ chưa học để đảm bảo đủ 16 câu
  const orderedWords = [
    ...shuffleWithSeed(taughtWords, seed),
    ...shuffleWithSeed(untaughtWords, seed + 13),
  ];
  const distPrimaryPool = taughtWords.length >= 4 ? taughtWords : safeWords;
  const usedWordIds = new Set<string>();
  const out: MockExamQuestion[] = [];

  const takeUnusedWords = (n: number, pred: (w: WordItem) => boolean = () => true): WordItem[] => {
    const res: WordItem[] = [];
    for (const w of orderedWords) {
      if (res.length >= n) break;
      if (usedWordIds.has(w.id) || !pred(w)) continue;
      usedWordIds.add(w.id);
      res.push(w);
    }
    if (res.length < n) {
      for (const w of orderedWords) {
        if (res.length >= n) break;
        if (res.some((r) => r.id === w.id) || !pred(w)) continue;
        res.push(w);
      }
    }
    return res;
  };

  /** Ghi chú nhẹ thanh nhẹ (轻声) cho từ >= 2 âm tiết có âm tiết không dấu theo DT2-026 (vd 喜欢 xǐ huan), tránh nhầm là mất dấu thanh. */
  const formatZhPinyinWithNeutralNote = (py: string): string => {
    const clean = String(py || '').trim();
    const toks = clean.split(/\s+/).filter(Boolean);
    if (toks.length >= 2) {
      const neutralTok = toks.slice(1).find((t) => /^[a-zü]+$/i.test(t) && !/^(de|le|ma|ne|ba|a|ya)$/i.test(t));
      if (neutralTok) return `${clean} · âm "${neutralTok}" thanh nhẹ`;
    }
    return clean;
  };

  // 1. 4 câu Nghe hiểu (chặn đồng âm Pinyin + chồng lấn nghĩa + không lặp nguyên bộ nhiễu ở 2 câu liền kề)
  const listenWords = takeUnusedWords(4, (w) => Boolean(w.hanzi && w.meaningVi));
  let prevZhListenDistIds = new Set<string>();
  listenWords.forEach((w, i) => {
    const inTaughtSet = isWordTaught(w.id);
    const dist = pickBalancedZhDistractors(w, distPrimaryPool, safeWords, 3, seed + 101 + i * 17, {
      keyFn: (x) => normKey(normalizeOptionGlossForChoice(x.meaningVi)),
      avoidHomophones: true,
      avoidSenseOverlap: true,
      recentDistractorIds: prevZhListenDistIds,
    });
    prevZhListenDistIds = new Set(dist.map((d) => d.id));
    out.push({
      id: `mock-zh-l-${stage}-${i}`,
      section: 'Nghe hiểu',
      sourceItemId: w.id,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: 'Nghe phát âm tiếng Trung và chọn nghĩa tiếng Việt đúng:',
      audioPath: w.audio,
      speakText: w.hanzi,
      options: shuffleWithSeed([w, ...dist], seed + 131 + i * 7).map((o) => ({
        label: normalizeOptionGlossForChoice(o.meaningVi),
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.hanzi} (${formatZhPinyinWithNeutralNote(w.pinyin)}) = ${w.meaningVi}`,
    });
  });

  // 2. 4 câu Từ vựng (chọn Hán tự phân biệt theo nghĩa Việt + lọc sense-overlap + giãn lặp nhiễu)
  const vocabWords = takeUnusedWords(4, (w) => Boolean(w.hanzi && w.meaningVi));
  let prevZhVocabDistIds = new Set<string>();
  vocabWords.forEach((w, i) => {
    const inTaughtSet = isWordTaught(w.id);
    const dist = pickBalancedZhDistractors(w, distPrimaryPool, safeWords, 3, seed + 211 + i * 19, {
      keyFn: (x) => x.hanzi.trim(),
      avoidHomophones: false,
      avoidSenseOverlap: true,
      recentDistractorIds: prevZhVocabDistIds,
    });
    prevZhVocabDistIds = new Set(dist.map((d) => d.id));
    out.push({
      id: `mock-zh-v-${stage}-${i}`,
      section: 'Từ vựng',
      sourceItemId: w.id,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: 'Chọn chữ Hán đúng với nghĩa tiếng Việt sau:',
      stimulus: normalizeOptionGlossForChoice(w.meaningVi),
      options: shuffleWithSeed([w, ...dist], seed + 241 + i * 11).map((o) => ({
        label: o.hanzi,
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.hanzi} (${formatZhPinyinWithNeutralNote(w.pinyin)}) = ${w.meaningVi}`,
    });
  });

  // 3. 4 câu Ngữ pháp — ưu tiên pattern thuộc bài học đã có từ trong taught_set + lọc cổng tuổi
  const taughtPatterns: PatternItem[] = [];
  const untaughtPatterns: PatternItem[] = [];
  const seenPatIds = new Set<string>();
  for (const l of lessons) {
    const lessonIsTaught = taughtWordSet
      ? (l.newWords ?? []).some((wid) => taughtWordSet.has(wid))
      : true;
    for (const p of l.patterns ?? []) {
      if (seenPatIds.has(p.id)) continue;
      const probe = `${p.frame} ${p.meaningVi} ${p.exampleHanzi} ${p.exampleVi}`;
      if (evaluateTextAgeGate(probe, ageBand)) continue;
      const cs = p.slots?.choices ?? [];
      const ans = p.slots?.answerHanzi?.trim() ?? '';
      const uniq = new Set(cs.map((c) => c.hanzi.trim()).filter(Boolean));
      if (uniq.size >= 3 && uniq.has(ans)) {
        seenPatIds.add(p.id);
        const patTaught = taughtPatternSet ? taughtPatternSet.has(p.id) : lessonIsTaught;
        if (patTaught) taughtPatterns.push(p);
        else untaughtPatterns.push(p);
      }
    }
  }
  const pickedPatterns: { pat: PatternItem; inTaughtSet: boolean }[] = [
    ...shuffleWithSeed(taughtPatterns, seed + 307).map((pat) => ({ pat, inTaughtSet: true })),
    ...shuffleWithSeed(untaughtPatterns, seed + 313).map((pat) => ({ pat, inTaughtSet: false })),
  ].slice(0, 4);

  pickedPatterns.forEach(({ pat, inTaughtSet }, i) => {
    const uniqChoices: typeof pat.slots.choices = [];
    const seenLabel = new Set<string>();
    const seenVal = new Set<string>();
    for (const c of pat.slots.choices) {
      const val = c.hanzi.trim();
      const label = stage <= 2 ? `${val} (${c.pinyin})` : val;
      if (!val || seenVal.has(val) || seenLabel.has(normKey(label))) continue;
      seenVal.add(val);
      seenLabel.add(normKey(label));
      uniqChoices.push(c);
    }
    // Lỗi 122 + Wave 14 (GỐC 4): Mọi câu ngữ pháp thi thử PHẢI có đủ 4 đáp án cùng loại ngữ pháp (ưu tiên trợ từ/từ nối cùng phạm trù trước khi bù từ vựng).
    if (uniqChoices.length < 4) {
      const ZH_GRAMMAR_POOL: Array<{ hanzi: string; pinyin: string; vi: string }> = [
        { hanzi: '吗', pinyin: 'ma', vi: 'trợ từ nghi vấn' },
        { hanzi: '呢', pinyin: 'ne', vi: 'trợ từ hỏi tiếp' },
        { hanzi: '了', pinyin: 'le', vi: 'trợ từ hoàn thành' },
        { hanzi: '的', pinyin: 'de', vi: 'trợ từ sở hữu' },
        { hanzi: '吧', pinyin: 'ba', vi: 'trợ từ gợi ý' },
        { hanzi: '过', pinyin: 'guo', vi: 'trợ từ trải nghiệm' },
        { hanzi: '在', pinyin: 'zài', vi: 'giới từ đang/ở' },
        { hanzi: '和', pinyin: 'hé', vi: 'liên từ và' },
      ];
      for (const gc of shuffleWithSeed(ZH_GRAMMAR_POOL, seed + 323 + i * 17)) {
        if (uniqChoices.length >= 4) break;
        const val = gc.hanzi.trim();
        const label = stage <= 2 ? `${val} (${gc.pinyin})` : val;
        if (!val || seenVal.has(val) || seenLabel.has(normKey(label))) continue;
        seenVal.add(val);
        seenLabel.add(normKey(label));
        uniqChoices.push(gc);
      }
    }
    if (uniqChoices.length < 4) {
      const fillerPool = shuffleWithSeed(
        safeWords.filter((w) => w.hanzi.trim() && !seenVal.has(w.hanzi.trim())),
        seed + 331 + i * 19,
      );
      for (const fw of fillerPool) {
        if (uniqChoices.length >= 4) break;
        const val = fw.hanzi.trim();
        const label = stage <= 2 ? `${val} (${fw.pinyin})` : val;
        if (!val || seenVal.has(val) || seenLabel.has(normKey(label))) continue;
        seenVal.add(val);
        seenLabel.add(normKey(label));
        uniqChoices.push({ hanzi: val, pinyin: fw.pinyin, vi: fw.meaningVi });
      }
    }
    out.push({
      id: `mock-zh-g-${stage}-${i}`,
      section: 'Ngữ pháp',
      sourceItemId: `pat:${pat.id}`,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: pat.slots.promptVi || 'Chọn mảnh ngữ pháp đúng để hoàn thành câu:',
      stimulus: pat.frame.replace(/_{2,}/g, '＿＿'),
      subStimulus: stage <= 2 ? pat.pinyin : pat.meaningVi,
      options: shuffleWithSeed(uniqChoices, seed + 337 + i * 13).map((c) => ({
        label: stage <= 2 ? `${c.hanzi.trim()} (${c.pinyin})` : c.hanzi.trim(),
        value: c.hanzi.trim(),
      })),
      answer: pat.slots.answerHanzi.trim(),
      explainVi: `${pat.exampleHanzi} (${pat.examplePinyin}) — ${pat.exampleVi}`,
    });
  });

  const grammarMissing = 4 - pickedPatterns.length;
  if (grammarMissing > 0) {
    const clozeWords = takeUnusedWords(
      grammarMissing,
      (w) => Boolean(w.examples?.some((ex) => ex.hanzi.includes(w.hanzi) && ex.hanzi.length > w.hanzi.length + 1)),
    );
    clozeWords.forEach((w, idx) => {
      const inTaughtSet = isWordTaught(w.id);
      const ex = w.examples.find((e) => e.hanzi.includes(w.hanzi) && e.hanzi.length > w.hanzi.length + 1) ?? w.examples[0];
      const dist = pickBalancedZhDistractors(w, distPrimaryPool, safeWords, 3, seed + 367 + idx * 23, {
        keyFn: (x) => x.hanzi.trim(),
        avoidSenseOverlap: true,
      });
      const blanked = ex ? ex.hanzi.replace(w.hanzi, '＿＿') : w.hanzi;
      out.push({
        id: `mock-zh-g-fb-${stage}-${idx}`,
        section: 'Ngữ pháp',
        skillTagVi: 'Điền từ ngữ cảnh',
        sourceItemId: w.id,
        inTaughtSet,
        ...(inTaughtSet ? {} : { untaught: true }),
        promptVi: 'Chọn từ thích hợp nhất điền vào chỗ trống trong câu:',
        stimulus: blanked,
        subStimulus: ex?.vi ?? w.meaningVi,
        options: shuffleWithSeed([w, ...dist], seed + 389 + idx * 11).map((o) => ({
          label: o.hanzi,
          value: o.id,
        })),
        answer: w.id,
        explainVi: ex ? `${ex.hanzi} (${ex.pinyin}) — ${ex.vi}` : `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
      });
    });
    const stillMissing = 4 - (pickedPatterns.length + clozeWords.length);
    if (stillMissing > 0) {
      const pyFallback = takeUnusedWords(stillMissing, (w) => Boolean(w.pinyin));
      pyFallback.forEach((w, idx) => {
        const inTaughtSet = isWordTaught(w.id);
        const dist = pickBalancedZhDistractors(w, distPrimaryPool, safeWords, 3, seed + 409 + idx * 17, {
          keyFn: (x) => normKey(x.pinyin),
          avoidHomophones: true,
          avoidSenseOverlap: false,
        });
        out.push({
          id: `mock-zh-g-py-${stage}-${idx}`,
          section: 'Ngữ pháp',
          skillTagVi: 'Phiên âm Pinyin',
          sourceItemId: w.id,
          inTaughtSet,
          ...(inTaughtSet ? {} : { untaught: true }),
          promptVi: 'Chọn cách đọc Pinyin chuẩn của từ sau:',
          stimulus: w.hanzi,
          options: shuffleWithSeed([w, ...dist], seed + 421 + idx * 7).map((o) => ({
            label: o.pinyin,
            value: o.id,
          })),
          answer: w.id,
          explainVi: `${w.hanzi} đọc là ${formatZhPinyinWithNeutralNote(w.pinyin)} (${w.meaningVi}).`,
        });
      });
    }
  }

  // 4. 4 câu Đọc hiểu — ưu tiên đoạn văn từ chủ đề đã học (`taughtTopicIds`), tuyệt đối không đánh nhãn sai `untaught` vì nhầm wordId vs hanzi!
  const taughtTopicIds = new Set<number>(taughtWords.map((w) => w.topicId).filter((id): id is number => typeof id === 'number'));
  const taughtHanziSet = new Set<string>(taughtWords.map((w) => w.hanzi));
  const wordByHanzi = new Map<string, WordItem>(safeWords.map((w) => [w.hanzi, w]));
  const passageReadingQs: MockExamQuestion[] = [];
  if (readings.length > 0) {
    const taughtReadings = readings.filter((r) => taughtTopicIds.size === 0 || taughtTopicIds.has(r.topicId));
    const fallbackReadings = readings.filter((r) => taughtTopicIds.size > 0 && !taughtTopicIds.has(r.topicId));
    const orderedReadings = [
      ...shuffleWithSeed(taughtReadings, seed + 491),
      ...shuffleWithSeed(fallbackReadings, seed + 503),
    ];
    const seenReadIds = new Set<string>();
    for (const r of orderedReadings) {
      if (passageReadingQs.length >= 4) break;
      const bodyHanzi = (r.paragraphs ?? []).map((p) => p.hanzi).filter(Boolean).join('\n');
      if (!bodyHanzi || evaluateTextAgeGate(`${r.title} ${bodyHanzi}`, ageBand)) continue;
      const validQs = (r.questions ?? []).filter(
        (rq) =>
          rq.id &&
          !seenReadIds.has(rq.id) &&
          Array.isArray(rq.options) &&
          rq.options.length >= 3 &&
          rq.answer >= 0 &&
          rq.answer < rq.options.length &&
          new Set(rq.options.map((o) => normKey(o))).size === rq.options.length &&
          !evaluateTextAgeGate(`${rq.q} ${rq.options.join(' ')}`, ageBand),
      );
      if (validQs.length === 0) continue;
      const pickedRq = validQs[0];
      seenReadIds.add(pickedRq.id);
      const readingWordsInTaught = taughtWordSet
        ? taughtTopicIds.has(r.topicId) ||
          (r.newWords ?? []).length === 0 ||
          (r.newWords ?? []).some((hz) => taughtHanziSet.has(hz))
        : true;
      const bodyPinyin = (r.paragraphs ?? [])
        .map((p) => (p.tokens ?? []).map((t) => t.pinyin || t.w).join(' ').replace(/\s+([，。！？；：、])/g, '$1'))
        .filter(Boolean)
        .join('\n');
      const glossary: Array<{ term: string; phonetic: string; vi: string }> = [];
      const seenGl = new Set<string>();
      for (const nw of r.newWords ?? []) {
        if (seenGl.has(nw) || glossary.length >= 5) continue;
        const matched = wordByHanzi.get(nw);
        if (matched) {
          seenGl.add(nw);
          glossary.push({ term: nw, phonetic: matched.pinyin, vi: matched.meaningVi });
        }
      }
      const rawReadingOpts = pickedRq.options.map((lbl, oi) => ({ label: lbl, value: String(oi) }));
      // Wave 14 (GỐC 4): Mọi câu Đọc hiểu phải có đủ 4 lựa chọn (không để 3 lựa chọn)
      const readingPadCandidates = [
        'Không có thông tin này trong đoạn văn',
        'Đoạn văn không đề cập đến chi tiết này',
        'Cả hai nhân vật đều không nhắc tới việc này',
      ];
      const existingReadNorms = new Set(rawReadingOpts.map((o) => normKey(o.label)));
      for (const pad of readingPadCandidates) {
        if (rawReadingOpts.length >= 4) break;
        if (!existingReadNorms.has(normKey(pad))) {
          existingReadNorms.add(normKey(pad));
          rawReadingOpts.push({ label: pad, value: `pad-${rawReadingOpts.length}` });
        }
      }
      const opts = shuffleWithSeed(
        rawReadingOpts,
        seed + 521 + passageReadingQs.length * 19,
      );
      passageReadingQs.push({
        id: `mock-zh-rp-${stage}-${passageReadingQs.length}`,
        section: 'Đọc hiểu',
        skillTagVi: 'Đọc hiểu đoạn văn',
        sourceItemId: `read:${r.id}:${pickedRq.id}`,
        inTaughtSet: readingWordsInTaught,
        ...(readingWordsInTaught ? {} : { untaught: true }),
        promptVi: pickedRq.q,
        stimulus: bodyHanzi,
        ...(bodyPinyin ? { stimulusPinyin: bodyPinyin } : {}),
        ...(glossary.length > 0 ? { stimulusGlossary: glossary } : {}),
        subStimulus: `Đọc đoạn văn: ${r.title}`,
        audioPath: r.paragraphs?.[0]?.audio,
        speakText: r.paragraphs?.[0]?.hanzi,
        options: opts,
        answer: String(pickedRq.answer),
        explainVi: pickedRq.explainVi || `Đáp án đúng: ${pickedRq.options[pickedRq.answer]}`,
      });
    }
  }
  out.push(...passageReadingQs);

  const zhReadingNeed = 4 - passageReadingQs.length;
  if (zhReadingNeed > 0) {
    const pickZhReadingExample = (w: WordItem) => {
      const exs = (w.examples ?? []).filter((e) => Boolean(e.hanzi && e.vi && !isTemplateMockSentence(e.hanzi)));
      if (exs.length >= 2) return exs[1];
      return exs[0];
    };
    const multiExWords = takeUnusedWords(
      zhReadingNeed,
      (w) => (w.examples?.length ?? 0) >= 2 && Boolean(pickZhReadingExample(w)),
    );
    const readingWords =
      multiExWords.length >= zhReadingNeed
        ? multiExWords
        : [...multiExWords, ...takeUnusedWords(zhReadingNeed - multiExWords.length, (w) => Boolean(pickZhReadingExample(w)))];
    const readingFinal =
      readingWords.length >= zhReadingNeed
        ? readingWords
        : [...readingWords, ...takeUnusedWords(zhReadingNeed - readingWords.length)];

    const taughtReadingPool = taughtWords.filter((w) => Boolean(pickZhReadingExample(w)));
    const allReadingPool = safeWords.filter((w) => Boolean(pickZhReadingExample(w)));
    const readingPrimaryPool = taughtReadingPool.length >= 4 ? taughtReadingPool : allReadingPool;
    readingFinal.forEach((w, i) => {
      const inTaughtSet = isWordTaught(w.id);
      const targetEx = pickZhReadingExample(w);
      const targetLabel = targetEx?.vi || w.meaningVi;
      // Bug 109: Ưu tiên phương án nhiễu cùng chủ đề để câu Đọc hiểu câu liên quan ngữ cảnh thay vì ngẫu nhiên lạc đề
      const sameTopicPool = allReadingPool.filter((x) => x.topicId === w.topicId);
      const dist = pickBalancedZhDistractors(
        w,
        sameTopicPool.length >= 4 ? sameTopicPool : readingPrimaryPool.length >= 4 ? readingPrimaryPool : safeWords,
        allReadingPool.length >= 4 ? allReadingPool : safeWords,
        3,
        seed + 503 + i * 29,
        {
          keyFn: (x) => normKey(pickZhReadingExample(x)?.vi || x.meaningVi),
          avoidSenseOverlap: false,
        },
      );
      out.push({
        id: `mock-zh-r-${stage}-${i}`,
        section: 'Đọc hiểu',
        skillTagVi: 'Đọc hiểu câu',
        sourceItemId: w.id,
        inTaughtSet,
        ...(inTaughtSet ? {} : { untaught: true }),
        promptVi: 'Đọc câu tiếng Trung sau và chọn ý nghĩa đúng nhất:',
        stimulus: targetEx?.hanzi || w.hanzi,
        subStimulus: stage <= 2 ? (targetEx?.pinyin || w.pinyin) : undefined,
        audioPath: targetEx?.audio ?? w.audio,
        speakText: targetEx?.hanzi || w.hanzi,
        options: shuffleWithSeed(
          [
            { label: targetLabel, value: w.id },
            ...dist.map((o) => ({ label: pickZhReadingExample(o)?.vi || o.meaningVi, value: o.id })),
          ],
          seed + 541 + i * 13,
        ),
        answer: w.id,
        explainVi: `${targetEx?.hanzi || w.hanzi} → ${targetLabel}`,
      });
    });
  }

  return out;
}

function getSafeNaturalLangExample(
  w: LangVocabItem,
  ageBand: AgeBand,
): { target: string; reading?: string; vi: string } | null {
  const candidates = [...(w.examples ?? []), w.example].filter(
    (ex): ex is { target: string; reading?: string; vi: string } => Boolean(ex?.target && ex?.vi),
  );
  const natural = candidates.filter(
    (ex) => !isTemplateMockSentence(ex.target) && !evaluateTextAgeGate(`${ex.target} ${ex.vi}`, ageBand),
  );
  if (natural.length > 0) return natural[0];
  return null;
}

function buildLangMockQuestions(
  lang: LangCode,
  stage: 1 | 2 | 3 | 4,
  stageUnits: LangUnit[],
  extraStageWords: LangVocabItem[],
  ageBand: AgeBand,
  seed: number,
  taughtWordSet: ReadonlySet<string> | null,
  taughtPatternSet: ReadonlySet<string> | null,
): MockExamQuestion[] {
  const rawMerged = stageUnits.flatMap((u) => mergeUnitWords(u, extraStageWords));
  const safeWords = filterLangWordsForAgeBand(rawMerged, ageBand);
  const isWordTaught = (id: string) => (taughtWordSet ? taughtWordSet.has(id) : true);
  const taughtWords = taughtWordSet ? safeWords.filter((w) => taughtWordSet.has(w.id)) : safeWords;
  const untaughtWords = taughtWordSet ? safeWords.filter((w) => !taughtWordSet.has(w.id)) : [];
  const orderedWords = [
    ...shuffleWithSeed(taughtWords, seed),
    ...shuffleWithSeed(untaughtWords, seed + 17),
  ];
  const distPrimaryPool = taughtWords.length >= 4 ? taughtWords : safeWords;
  const usedWordIds = new Set<string>();
  const out: MockExamQuestion[] = [];

  const takeUnused = (n: number, pred: (w: LangVocabItem) => boolean = () => true): LangVocabItem[] => {
    const res: LangVocabItem[] = [];
    for (const w of orderedWords) {
      if (res.length >= n) break;
      if (usedWordIds.has(w.id) || !pred(w)) continue;
      usedWordIds.add(w.id);
      res.push(w);
    }
    if (res.length < n) {
      for (const w of orderedWords) {
        if (res.length >= n) break;
        if (res.some((r) => r.id === w.id) || !pred(w)) continue;
        res.push(w);
      }
    }
    return res;
  };

  // 1. 4 câu Nghe hiểu (chặn đồng âm Kana/IPA + chồng lấn nghĩa + không lặp nguyên bộ nhiễu ở 2 câu liền kề)
  const listenWords = takeUnused(4, (w) => Boolean(w.text && w.meaningVi));
  let prevLangListenDistIds = new Set<string>();
  listenWords.forEach((w, i) => {
    const inTaughtSet = isWordTaught(w.id);
    const dist = pickBalancedLangDistractors(lang, w, distPrimaryPool, safeWords, 3, seed + 109 + i * 19, {
      keyFn: (x) => normKey(normalizeOptionGlossForChoice(x.meaningVi)),
      avoidHomophones: true,
      avoidSenseOverlap: true,
      recentDistractorIds: prevLangListenDistIds,
    });
    prevLangListenDistIds = new Set(dist.map((d) => d.id));
    out.push({
      id: `mock-${lang}-l-${stage}-${i}`,
      section: 'Nghe hiểu',
      sourceItemId: w.id,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: 'Nghe âm thanh mẫu và chọn nghĩa tiếng Việt chính xác:',
      speakText: w.text,
      options: shuffleWithSeed([w, ...dist], seed + 137 + i * 7).map((o) => ({
        label: normalizeOptionGlossForChoice(o.meaningVi),
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
    });
  });

  // 2. 4 câu Từ vựng
  const vocabWords = takeUnused(4, (w) => Boolean(w.text && w.meaningVi));
  vocabWords.forEach((w, i) => {
    const inTaughtSet = isWordTaught(w.id);
    const dist = pickBalancedLangDistractors(lang, w, distPrimaryPool, safeWords, 3, seed + 223 + i * 23, {
      keyFn: (x) => normKey(x.text),
      avoidHomophones: false,
      avoidSenseOverlap: true,
    });
    out.push({
      id: `mock-${lang}-v-${stage}-${i}`,
      section: 'Từ vựng',
      sourceItemId: w.id,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: 'Chọn từ đúng với nghĩa tiếng Việt sau:',
      stimulus: normalizeOptionGlossForChoice(w.meaningVi),
      options: shuffleWithSeed([w, ...dist], seed + 251 + i * 13).map((o) => ({
        label: o.text,
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
    });
  });

  // 3. 4 câu Ngữ pháp — gom TOÀN BỘ patterns hợp lệ của mọi unit, ưu tiên unit có từ thuộc taught_set
  const taughtPatterns: LangUnit['patterns'] = [];
  const untaughtPatterns: LangUnit['patterns'] = [];
  const seenPatIds = new Set<string>();
  for (const u of stageUnits) {
    const unitMerged = mergeUnitWords(u, extraStageWords);
    const unitIsTaught = taughtWordSet ? unitMerged.some((w) => taughtWordSet.has(w.id)) : true;
    for (const pat of u.patterns ?? []) {
      if (seenPatIds.has(pat.id)) continue;
      const probe = `${pat.frame} ${pat.promptVi} ${pat.exampleTarget} ${pat.exampleVi}`;
      if (evaluateTextAgeGate(probe, ageBand)) continue;
      const uniqTexts = new Set(pat.choices.map((c) => normKey(c.text)).filter(Boolean));
      if (uniqTexts.size >= 3 && uniqTexts.has(normKey(pat.answer))) {
        seenPatIds.add(pat.id);
        const patTaught = taughtPatternSet ? taughtPatternSet.has(pat.id) : unitIsTaught;
        if (patTaught) taughtPatterns.push(pat);
        else untaughtPatterns.push(pat);
      }
    }
  }
  const pickedPatterns: { pat: LangUnit['patterns'][number]; inTaughtSet: boolean }[] = [
    ...shuffleWithSeed(taughtPatterns, seed + 311).map((pat) => ({ pat, inTaughtSet: true })),
    ...shuffleWithSeed(untaughtPatterns, seed + 317).map((pat) => ({ pat, inTaughtSet: false })),
  ].slice(0, 4);

  pickedPatterns.forEach(({ pat, inTaughtSet }, i) => {
    const uniqChoices: typeof pat.choices = [];
    const seen = new Set<string>();
    for (const c of pat.choices) {
      const k = normKey(c.text);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      uniqChoices.push(c);
    }
    // Lỗi 122 + Wave 14 (GỐC 4): Mọi câu ngữ pháp thi thử EN/JA PHẢI có đủ 4 đáp án CÙNG LOẠI NGỮ PHÁP (tránh nhét danh từ ngẫu nhiên làm nhiễu cho trợ từ Nhật/giới từ Anh).
    if (uniqChoices.length < 4) {
      const sameCategoryGrammarPool: Array<{ text: string; sub?: string; vi: string }> =
        lang === 'ja'
          ? [
              { text: 'は', sub: 'wa', vi: 'trợ từ chủ đề' },
              { text: 'が', sub: 'ga', vi: 'trợ từ chủ ngữ' },
              { text: 'を', sub: 'o', vi: 'trợ từ tân ngữ' },
              { text: 'に', sub: 'ni', vi: 'trợ từ địa điểm/thời gian' },
              { text: 'で', sub: 'de', vi: 'trợ từ nơi hành động/phương tiện' },
              { text: 'へ', sub: 'e', vi: 'trợ từ phương hướng' },
              { text: 'の', sub: 'no', vi: 'trợ từ sở hữu' },
              { text: 'と', sub: 'to', vi: 'trợ từ cùng với' },
              { text: 'も', sub: 'mo', vi: 'trợ từ cũng' },
              { text: 'から', sub: 'kara', vi: 'từ / vì' },
              { text: 'まで', sub: 'made', vi: 'đến' },
            ]
          : [
              { text: 'in', vi: 'trong' },
              { text: 'on', vi: 'trên / vào ngày' },
              { text: 'at', vi: 'tại / vào lúc' },
              { text: 'to', vi: 'đến' },
              { text: 'for', vi: 'cho' },
              { text: 'with', vi: 'với' },
              { text: 'from', vi: 'từ' },
              { text: 'by', vi: 'bằng / bởi' },
              { text: 'is', vi: 'là (số ít)' },
              { text: 'are', vi: 'là (số nhiều)' },
              { text: 'do', vi: 'trợ động từ' },
              { text: 'does', vi: 'trợ động từ (ngôi 3 số ít)' },
            ];
      for (const gc of shuffleWithSeed(sameCategoryGrammarPool, seed + 343 + i * 19)) {
        if (uniqChoices.length >= 4) break;
        const k = normKey(gc.text);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        uniqChoices.push(gc);
      }
    }
    if (uniqChoices.length < 4) {
      const fillerPool = shuffleWithSeed(
        safeWords.filter((w) => w.text.trim() && !seen.has(normKey(w.text))),
        seed + 347 + i * 23,
      );
      for (const fw of fillerPool) {
        if (uniqChoices.length >= 4) break;
        const k = normKey(fw.text);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        uniqChoices.push({ text: fw.text.trim(), sub: fw.reading, vi: fw.meaningVi });
      }
    }
    out.push({
      id: `mock-${lang}-g-${stage}-${i}`,
      section: 'Ngữ pháp',
      sourceItemId: `pat:${pat.id}`,
      inTaughtSet,
      ...(inTaughtSet ? {} : { untaught: true }),
      promptVi: pat.promptVi,
      stimulus: pat.frame.replace(/_{2,}/g, '＿＿'),
      subStimulus: pat.exampleVi,
      options: shuffleWithSeed(uniqChoices, seed + 349 + i * 29).map((c) => ({
        label: c.text.trim(),
        value: c.text.trim(),
      })),
      answer: pat.answer.trim(),
      explainVi: `${pat.exampleTarget} — ${pat.exampleVi}`,
    });
  });

  const grammarMissing = 4 - pickedPatterns.length;
  if (grammarMissing > 0) {
    const clozeCandidates = takeUnused(grammarMissing, (w) => {
      const ex = getSafeNaturalLangExample(w, ageBand);
      return Boolean(ex && ex.target.toLowerCase().includes(w.text.toLowerCase()) && ex.target.length > w.text.length + 2);
    });
    const fallbackGrammarWords =
      clozeCandidates.length >= grammarMissing
        ? clozeCandidates
        : [...clozeCandidates, ...takeUnused(grammarMissing - clozeCandidates.length)];
    fallbackGrammarWords.forEach((w, idx) => {
      const inTaughtSet = isWordTaught(w.id);
      const ex = getSafeNaturalLangExample(w, ageBand) ?? w.example;
      const escaped = w.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const blanked = ex?.target
        ? ex.target.replace(new RegExp(escaped, 'i'), '＿＿')
        : `＿＿ (${w.meaningVi})`;
      const dist = pickBalancedLangDistractors(lang, w, distPrimaryPool, safeWords, 3, seed + 383 + idx * 17, {
        keyFn: (x) => normKey(x.text),
        avoidSenseOverlap: true,
      });
      out.push({
        id: `mock-${lang}-g-fb-${stage}-${idx}`,
        section: 'Ngữ pháp',
        skillTagVi: 'Điền từ ngữ cảnh',
        sourceItemId: w.id,
        inTaughtSet,
        ...(inTaughtSet ? {} : { untaught: true }),
        promptVi: 'Chọn từ/cụm đúng để hoàn thành câu sau:',
        stimulus: blanked,
        subStimulus: ex?.vi ?? w.meaningVi,
        options: shuffleWithSeed([w, ...dist], seed + 401 + idx * 11).map((o) => ({
          label: o.text,
          value: o.id,
        })),
        answer: w.id,
        explainVi: `${ex?.target ?? w.text} — ${ex?.vi ?? w.meaningVi}`,
      });
    });
  }

  // 4. 4 câu Đọc hiểu — ưu tiên câu hỏi hiểu đoạn hội thoại thật từ `unit.story` (Bug 132 & 109);
  //    nếu chưa đủ 4 câu (vd ageBand lọc mất truyện), bổ sung Đọc hiểu câu cùng chủ đề với nhãn trung thực.
  const storyReadingQs: MockExamQuestion[] = [];
  const shuffledUnitsForStory = shuffleWithSeed(stageUnits, seed + 499);
  for (const u of shuffledUnitsForStory) {
    if (storyReadingQs.length >= 4) break;
    if (!u.story || !Array.isArray(u.story.lines) || u.story.lines.length < 2) continue;
    const bodyText = u.story.lines.map((ln) => `${ln.speaker}: ${ln.target}`).join('\n');
    if (evaluateTextAgeGate(`${u.story.title} ${bodyText}`, ageBand)) continue;
    const validSq = (u.story.questions ?? []).find(
      (sq) =>
        Array.isArray(sq.options) &&
        sq.options.length >= 3 &&
        sq.answer >= 0 &&
        sq.answer < sq.options.length &&
        new Set(sq.options.map((o) => normKey(o))).size === sq.options.length &&
        !evaluateTextAgeGate(`${sq.q} ${sq.options.join(' ')}`, ageBand),
    );
    if (!validSq) continue;
    const unitMerged = mergeUnitWords(u, extraStageWords);
    const unitInTaught = taughtWordSet ? unitMerged.some((w) => taughtWordSet.has(w.id)) : true;
    const rawStoryOpts = validSq.options.map((lbl, oi) => ({ label: lbl, value: String(oi) }));
    // Wave 14 (GỐC 4): Mọi câu Đọc hiểu đoạn hội thoại phải có đủ 4 lựa chọn
    const storyPadCandidates = [
      'Đoạn hội thoại không đề cập đến thông tin này',
      'Không có chi tiết nào như vậy trong hội thoại',
      'Hai nhân vật không bàn tới nội dung này',
    ];
    const existingStoryNorms = new Set(rawStoryOpts.map((o) => normKey(o.label)));
    for (const pad of storyPadCandidates) {
      if (rawStoryOpts.length >= 4) break;
      if (!existingStoryNorms.has(normKey(pad))) {
        existingStoryNorms.add(normKey(pad));
        rawStoryOpts.push({ label: pad, value: `pad-${rawStoryOpts.length}` });
      }
    }
    const opts = shuffleWithSeed(
      rawStoryOpts,
      seed + 523 + storyReadingQs.length * 17,
    );
    storyReadingQs.push({
      id: `mock-${lang}-rp-${stage}-${storyReadingQs.length}`,
      section: 'Đọc hiểu',
      skillTagVi: 'Đọc hiểu đoạn hội thoại',
      sourceItemId: `story:${lang}:${u.id}:${validSq.id}`,
      inTaughtSet: unitInTaught,
      ...(unitInTaught ? {} : { untaught: true }),
      promptVi: validSq.q,
      stimulus: bodyText,
      subStimulus: `Đọc đoạn hội thoại: ${u.story.title}`,
      speakText: u.story.lines[0]?.target,
      options: opts,
      answer: String(validSq.answer),
      explainVi: validSq.explainVi || `Đáp án đúng: ${validSq.options[validSq.answer]}`,
    });
  }
  out.push(...storyReadingQs);

  const langReadingNeed = 4 - storyReadingQs.length;
  if (langReadingNeed > 0) {
    const naturalWords = takeUnused(langReadingNeed, (w) => Boolean(getSafeNaturalLangExample(w, ageBand)));
    const readingWords =
      naturalWords.length >= langReadingNeed
        ? naturalWords
        : [
            ...naturalWords,
            ...takeUnused(langReadingNeed - naturalWords.length, (w) => Boolean(w.example?.target && w.example?.vi)),
          ];
    const taughtNaturalPool = taughtWords.filter((w) => Boolean(getSafeNaturalLangExample(w, ageBand)));
    const allNaturalPool = safeWords.filter((w) => Boolean(getSafeNaturalLangExample(w, ageBand)));
    const readingPrimaryPool = taughtNaturalPool.length >= 4 ? taughtNaturalPool : allNaturalPool;

    readingWords.forEach((w, i) => {
      const inTaughtSet = isWordTaught(w.id);
      const ex = getSafeNaturalLangExample(w, ageBand) ?? w.example;
      const targetVi = ex?.vi || w.meaningVi;
      // Bug 109: Ưu tiên đáp án nhiễu cùng unitId để tránh câu nhiễu lạc đề hoàn toàn
      const sameUnitPool = allNaturalPool.filter((x) => x.unitId === w.unitId);
      const dist = pickBalancedLangDistractors(
        lang,
        w,
        sameUnitPool.length >= 4 ? sameUnitPool : readingPrimaryPool.length >= 4 ? readingPrimaryPool : safeWords,
        allNaturalPool.length >= 4 ? allNaturalPool : safeWords,
        3,
        seed + 509 + i * 31,
        {
          keyFn: (x) => normKey((getSafeNaturalLangExample(x, ageBand) ?? x.example)?.vi || x.meaningVi),
          avoidSenseOverlap: false,
        },
      );
      out.push({
        id: `mock-${lang}-r-${stage}-${i}`,
        section: 'Đọc hiểu',
        skillTagVi: 'Đọc hiểu câu',
        sourceItemId: w.id,
        inTaughtSet,
        ...(inTaughtSet ? {} : { untaught: true }),
        promptVi: 'Đọc câu sau và chọn ý nghĩa sát nhất:',
        stimulus: ex?.target || w.text,
        subStimulus:
          lang === 'ja' && stage <= 2 && ex?.target && /[\u4E00-\u9FFF]/.test(ex.target)
            ? ex.reading
            : undefined,
        speakText: ex?.target || w.text,
        options: shuffleWithSeed(
          [
            { label: targetVi, value: w.id },
            ...dist.map((o) => ({
              label: (getSafeNaturalLangExample(o, ageBand) ?? o.example)?.vi || o.meaningVi,
              value: o.id,
            })),
          ],
          seed + 547 + i * 17,
        ),
        answer: w.id,
        explainVi: `${ex?.target || w.text} → "${targetVi}"`,
      });
    });
  }

  return out;
}

/**
 * Xây bản thiết kế đề Kiểm Tra Tổng Hợp Nội Bộ 16 câu (4×4) cho 3 ngôn ngữ × 4 chặng (`YL-100`).
 */
export function buildMockExamBlueprint(params: BuildMockExamParams): MockExamBlueprint {
  const ageBand: AgeBand = params.ageBand ?? 'adult';
  const seed = params.seed ?? (params.stage * 131 + 17);
  const taughtWordSet = toOptionalSet(params.taughtWordIds);
  const taughtPatternSet = toOptionalSet(params.taughtPatternIds);

  const questions =
    params.lang === 'zh'
      ? buildZhMockQuestions(
          params.stage,
          params.words,
          params.lessons ?? [],
          params.readings ?? [],
          ageBand,
          seed,
          taughtWordSet,
          taughtPatternSet,
        )
      : buildLangMockQuestions(
          params.lang,
          params.stage,
          params.stageUnits,
          params.extraStageWords ?? [],
          ageBand,
          seed,
          taughtWordSet,
          taughtPatternSet,
        );

  const uniqueSourceCount = new Set(questions.map((q) => q.sourceItemId)).size;
  const taughtQuestionCount = questions.filter((q) => q.inTaughtSet).length;
  const untaughtQuestionCount = questions.length - taughtQuestionCount;

  return {
    lang: params.lang,
    stage: params.stage,
    scopeLabelVi: `Kiểm Tra Tổng Hợp Nội Bộ · ${getLangDisplayNameVi(params.lang)} · Chặng ${params.stage}/4`,
    disclaimerVi: MOCK_EXAM_DISCLAIMER_VI,
    durationSec: MOCK_EXAM_DURATION_SEC,
    questions,
    uniqueSourceCount,
    taughtQuestionCount,
    untaughtQuestionCount,
  };
}

export type MockQuestionDiagCategory = 'correct' | 'learner-error' | 'untaught-excluded';

export interface MockExamQuestionResult {
  questionId: string;
  section: MockSection;
  sourceItemId: string;
  inTaughtSet: boolean;
  chosen: string | null;
  expected: string;
  isRightRaw: boolean;
  countedInScore: boolean;
  diagCategory: MockQuestionDiagCategory;
}

export interface MockExamSectionStat {
  section: MockSection;
  correct: number;
  gradedTotal: number;
  untaughtExcluded: number;
  /** `null` khi `gradedTotal === 0` (tuyệt đối không mặc định 100% khi mẫu số 0 — DT2-067). */
  pct: number | null;
}

export interface MockExamWeakestRecommendation {
  section: MockSection;
  pct: number;
  recommendedRoute: string;
  recommendedLabelVi: string;
}

export interface MockExamGradeResult {
  lang: ActiveLanguage;
  stage: 1 | 2 | 3 | 4;
  totalQuestions: number;
  /** Số câu thuộc `taught_set` được đưa vào mẫu số chấm điểm (YL-100). */
  gradedCount: number;
  /** Số câu trả lời đúng trong phạm vi `taught_set`. */
  correctCount: number;
  /** Tỉ lệ % đúng CHỈ trên `taught_set` (`0` khi `gradedCount === 0`, không mặc định 100%). */
  scorePct: number;
  hasGradedItems: boolean;
  /** Chỉ cập nhật lớp "Đã kiểm chứng" (`saveMockBestScore`) khi có câu thuộc `taught_set` được chấm. */
  shouldRecordVerifiedStage: boolean;
  /** Các câu ngoài `taught_set` được tách riêng: không trừ điểm, không bơm điểm giả, không phạt IRT/FSRS (YL-006). */
  untaughtExcludedCount: number;
  untaughtCorrectCount: number;
  excludedUntaughtIds: string[];
  sectionStats: MockExamSectionStat[];
  weakestSection: MockExamWeakestRecommendation | null;
  questionResults: MockExamQuestionResult[];
}

function resolveSectionRecommendation(
  lang: ActiveLanguage,
  section: MockSection,
): { route: string; labelVi: string } {
  const prefix = lang === 'zh' ? '#' : `#/${lang}`;
  switch (section) {
    case 'Nghe hiểu':
      return { route: `${prefix}/radio`, labelVi: 'Luyện nghe Radio đúng chặng' };
    case 'Từ vựng':
      return { route: '#/review', labelVi: 'Ôn tập thẻ FSRS từ vựng' };
    case 'Ngữ pháp':
      return { route: `${prefix}/path`, labelVi: 'Ôn lại mẫu câu trong lộ trình' };
    case 'Đọc hiểu':
      return { route: `${prefix}/stories`, labelVi: 'Đọc thêm truyện ngắn song ngữ' };
  }
}

/**
 * Chấm điểm bài kiểm tra nội bộ CHỈ TRÊN `taught_set` (`YL-100` + `YL-006` + `DT2-067`):
 * - Câu ngoài `taught_set` được tách riêng vào `excludedUntaughtIds` (`diagCategory = 'untaught-excluded'`),
 *   không làm tụt điểm người học và cũng không bơm điểm ảo.
 * - Khi mẫu số `gradedCount === 0`: `scorePct = 0`, `hasGradedItems = false`, `shouldRecordVerifiedStage = false`.
 * - Xuất sẵn thống kê 4 kỹ năng & gợi ý ôn phần yếu nhất (`< 75%`) để `MockTestScreen.ts` (Tab B) hiển thị trực tiếp.
 */
export function gradeMockExamAttempt(
  blueprint: MockExamBlueprint,
  answers: ReadonlyMap<string, string> | Readonly<Record<string, string>>,
  opts?: {
    /** Ghi đè tập `taught_set` tại thời điểm chấm điểm (nếu không truyền sẽ dùng cờ `q.inTaughtSet` của đề). */
    taughtWordIds?: ReadonlySet<string> | readonly string[];
    taughtPatternIds?: ReadonlySet<string> | readonly string[];
  },
): MockExamGradeResult {
  const overrideWords = toOptionalSet(opts?.taughtWordIds);
  const overridePatterns = toOptionalSet(opts?.taughtPatternIds);
  const readAnswer = (qid: string): string | null => {
    if (answers instanceof Map) {
      return answers.has(qid) ? (answers.get(qid) ?? null) : null;
    }
    const rec = answers as Record<string, string | undefined>;
    return Object.prototype.hasOwnProperty.call(rec, qid) ? (rec[qid] ?? null) : null;
  };

  let gradedCount = 0;
  let correctCount = 0;
  let untaughtExcludedCount = 0;
  let untaughtCorrectCount = 0;
  const excludedUntaughtIds: string[] = [];
  const questionResults: MockExamQuestionResult[] = [];

  const secMap = new Map<MockSection, { correct: number; gradedTotal: number; untaughtExcluded: number }>();
  for (const sec of MOCK_SECTIONS) {
    secMap.set(sec, { correct: 0, gradedTotal: 0, untaughtExcluded: 0 });
  }

  for (const q of blueprint.questions) {
    const isPattern = q.sourceItemId.startsWith('pat:');
    let inTaughtSet = q.inTaughtSet;
    if (isPattern && overridePatterns) {
      inTaughtSet = overridePatterns.has(q.sourceItemId.slice(4));
    } else if (!isPattern && overrideWords) {
      inTaughtSet = overrideWords.has(q.sourceItemId);
    } else if (isPattern && overrideWords && overrideWords.size === 0) {
      inTaughtSet = false;
    }

    const chosen = readAnswer(q.id);
    const isRightRaw = chosen !== null && chosen === q.answer;
    const bucket = secMap.get(q.section)!;

    if (inTaughtSet) {
      gradedCount += 1;
      bucket.gradedTotal += 1;
      if (isRightRaw) {
        correctCount += 1;
        bucket.correct += 1;
      }
      questionResults.push({
        questionId: q.id,
        section: q.section,
        sourceItemId: q.sourceItemId,
        inTaughtSet: true,
        chosen,
        expected: q.answer,
        isRightRaw,
        countedInScore: true,
        diagCategory: isRightRaw ? 'correct' : 'learner-error',
      });
    } else {
      untaughtExcludedCount += 1;
      bucket.untaughtExcluded += 1;
      excludedUntaughtIds.push(q.id);
      if (isRightRaw) untaughtCorrectCount += 1;
      questionResults.push({
        questionId: q.id,
        section: q.section,
        sourceItemId: q.sourceItemId,
        inTaughtSet: false,
        chosen,
        expected: q.answer,
        isRightRaw,
        countedInScore: false,
        diagCategory: 'untaught-excluded',
      });
    }
  }

  const hasGradedItems = gradedCount > 0;
  const scorePct = hasGradedItems ? Math.round((correctCount / gradedCount) * 100) : 0;

  const sectionStats: MockExamSectionStat[] = MOCK_SECTIONS.map((section) => {
    const b = secMap.get(section)!;
    return {
      section,
      correct: b.correct,
      gradedTotal: b.gradedTotal,
      untaughtExcluded: b.untaughtExcluded,
      pct: b.gradedTotal > 0 ? Math.round((b.correct / b.gradedTotal) * 100) : null,
    };
  });

  let weakestSection: MockExamWeakestRecommendation | null = null;
  for (const st of sectionStats) {
    if (st.pct === null || st.pct >= 75) continue;
    if (!weakestSection || st.pct < weakestSection.pct) {
      const rec = resolveSectionRecommendation(blueprint.lang, st.section);
      weakestSection = {
        section: st.section,
        pct: st.pct,
        recommendedRoute: rec.route,
        recommendedLabelVi: rec.labelVi,
      };
    }
  }

  return {
    lang: blueprint.lang,
    stage: blueprint.stage,
    totalQuestions: blueprint.questions.length,
    gradedCount,
    correctCount,
    scorePct,
    hasGradedItems,
    shouldRecordVerifiedStage: hasGradedItems,
    untaughtExcludedCount,
    untaughtCorrectCount,
    excludedUntaughtIds,
    sectionStats,
    weakestSection,
    questionResults,
  };
}
