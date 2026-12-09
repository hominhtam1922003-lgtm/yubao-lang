/**
 * Bộ sinh đề Kiểm Tra Tổng Hợp Nội Bộ thuần hàm (`mockExamGenerator.ts` — YL-100):
 * - Sinh chính xác 16 câu cân bằng 4×4 (4 Nghe hiểu · 4 Từ vựng · 4 Ngữ pháp · 4 Đọc hiểu) cho đủ 3 ngôn ngữ × 4 chặng.
 * - Trung thực tuyệt đối (`D-09`, `D-10`, `YL-042`): kiểm tra nội bộ theo Chặng 1–4 của chương trình Yubao Lang,
 *   KHÔNG tuyên bố tương đương khảo thí HSK / CEFR / JLPT và KHÔNG cấp chứng nhận khảo thí.
 * - An toàn độ tuổi (`DT2-004`): lọc 100% từ, ví dụ và mẫu ngữ pháp qua `ageContentGate`.
 * - Sạch đồng âm & đa đáp án (`YL-003`): chặn đồng âm Pinyin (ZH) / Kana-reading (JA) / IPA (EN) ở phần Nghe hiểu;
 *   0 nhãn phương án trùng trong cùng câu hỏi.
 * - Sạch khuôn mẫu template (`DT2-036` 8 khung EN + `DT2-043` khung JA) ở phần Đọc hiểu; ưu tiên `examples[1+]` ở ZH.
 * - Không lặp `sourceItemId` giữa Nghe hiểu, Từ vựng và Đọc hiểu trong cùng 1 đề.
 */

import type { LangCode, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import type { LessonItem, PatternItem, WordItem } from '../types/curriculum';
import { shuffleWithSeed } from '../utils/shuffle';
import {
  evaluateTextAgeGate,
  filterLangWordsForAgeBand,
  filterZhWordsForAgeBand,
} from './ageContentGate';
import type { ActiveLanguage, AgeBand } from './db';
import { computeDistractorBalanceScore, normalizeOptionGlossForChoice } from './distractorBalance';
import { normalizeExactPinyinKey } from './distractorDiagnostics';
import { mergeUnitWords } from './langCourseEngine';

export type MockSection = 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';

export interface MockExamQuestion {
  id: string;
  section: MockSection;
  /** ID từ/pattern nguồn dùng chống trùng lặp giữa 4 phần trong cùng 1 đề. */
  sourceItemId: string;
  promptVi: string;
  stimulus?: string;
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
}

export type BuildMockExamParams =
  | {
      lang: 'zh';
      stage: 1 | 2 | 3 | 4;
      words: WordItem[];
      lessons?: LessonItem[];
      ageBand?: AgeBand;
      seed?: number;
    }
  | {
      lang: LangCode;
      stage: 1 | 2 | 3 | 4;
      stageUnits: LangUnit[];
      extraStageWords?: LangVocabItem[];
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

function pickBalancedZhDistractors(
  target: WordItem,
  pool: WordItem[],
  count: number,
  seed: number,
  opts: {
    keyFn: (w: WordItem) => string;
    avoidHomophones?: boolean;
  },
): WordItem[] {
  const targetKey = opts.keyFn(target);
  const targetPy = normalizeExactPinyinKey(target.pinyin);
  const usedIds = new Set<string>([target.id]);
  const usedKeys = new Set<string>(targetKey ? [targetKey] : []);
  const usedHanzi = new Set<string>([target.hanzi.trim()]);
  const usedPy = new Set<string>(targetPy ? [targetPy] : []);

  const candidates = shuffleWithSeed(pool, seed).filter((w) => {
    if (usedIds.has(w.id) || usedHanzi.has(w.hanzi.trim())) return false;
    const k = opts.keyFn(w);
    if (!k || usedKeys.has(k)) return false;
    if (opts.avoidHomophones) {
      const py = normalizeExactPinyinKey(w.pinyin);
      if (py && usedPy.has(py)) return false;
    }
    return true;
  });

  const scored = candidates.slice(0, 80).map((w, idx) => {
    const bal = computeDistractorBalanceScore({
      lang: 'zh',
      target: { text: target.hanzi, meaningVi: target.meaningVi, pos: target.partOfSpeech, topicId: target.topicId },
      candidate: { text: w.hanzi, meaningVi: w.meaningVi, pos: w.partOfSpeech, topicId: w.topicId },
    });
    return { w, score: bal.scoreDelta + ((seed * 17 + idx * 13) % 7) };
  });
  scored.sort((a, b) => b.score - a.score);

  const out: WordItem[] = [];
  for (const item of scored) {
    if (out.length >= count) break;
    const k = opts.keyFn(item.w);
    const hk = item.w.hanzi.trim();
    const py = normalizeExactPinyinKey(item.w.pinyin);
    if (!k || usedKeys.has(k) || usedHanzi.has(hk)) continue;
    if (opts.avoidHomophones && py && usedPy.has(py)) continue;
    usedIds.add(item.w.id);
    usedKeys.add(k);
    usedHanzi.add(hk);
    if (py) usedPy.add(py);
    out.push(item.w);
  }
  return out;
}

function pickBalancedLangDistractors(
  lang: LangCode,
  target: LangVocabItem,
  pool: LangVocabItem[],
  count: number,
  seed: number,
  opts: {
    keyFn: (w: LangVocabItem) => string;
    avoidHomophones?: boolean;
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
    return true;
  });

  const scored = candidates.slice(0, 80).map((w, idx) => {
    const bal = computeDistractorBalanceScore({
      lang,
      target: { text: target.text, meaningVi: target.meaningVi, pos: target.pos, topicId: target.unitId },
      candidate: { text: w.text, meaningVi: w.meaningVi, pos: w.pos, topicId: w.unitId },
    });
    return { w, score: bal.scoreDelta + ((seed * 19 + idx * 11) % 7) };
  });
  scored.sort((a, b) => b.score - a.score);

  const out: LangVocabItem[] = [];
  for (const item of scored) {
    if (out.length >= count) break;
    const k = opts.keyFn(item.w);
    const tk = normKey(item.w.text);
    const r = normKey(item.w.reading ?? '');
    const p = normKey(item.w.phonetic ?? '');
    if (!k || usedKeys.has(k) || usedText.has(tk)) continue;
    if (opts.avoidHomophones) {
      if (lang === 'ja' && r && usedReading.has(r)) continue;
      if (p && usedPhonetic.has(p)) continue;
    }
    usedIds.add(item.w.id);
    usedKeys.add(k);
    usedText.add(tk);
    if (r) usedReading.add(r);
    if (p) usedPhonetic.add(p);
    out.push(item.w);
  }
  return out;
}

function buildZhMockQuestions(
  stage: 1 | 2 | 3 | 4,
  rawWords: WordItem[],
  lessons: LessonItem[],
  ageBand: AgeBand,
  seed: number,
): MockExamQuestion[] {
  const safeWords = filterZhWordsForAgeBand(rawWords, ageBand);
  const shuffledWords = shuffleWithSeed(safeWords, seed);
  const usedWordIds = new Set<string>();
  const out: MockExamQuestion[] = [];

  const takeUnusedWords = (n: number, pred: (w: WordItem) => boolean = () => true): WordItem[] => {
    const res: WordItem[] = [];
    for (const w of shuffledWords) {
      if (res.length >= n) break;
      if (usedWordIds.has(w.id) || !pred(w)) continue;
      usedWordIds.add(w.id);
      res.push(w);
    }
    // Chỉ fallback dùng lại nếu kho quá nhỏ (< 12 từ)
    if (res.length < n) {
      for (const w of shuffledWords) {
        if (res.length >= n) break;
        if (res.some((r) => r.id === w.id) || !pred(w)) continue;
        res.push(w);
      }
    }
    return res;
  };

  // 1. 4 câu Nghe hiểu (chặn tuyệt đối đồng âm Pinyin & trùng nghĩa VI)
  const listenWords = takeUnusedWords(4, (w) => Boolean(w.hanzi && w.meaningVi));
  listenWords.forEach((w, i) => {
    const dist = pickBalancedZhDistractors(w, safeWords, 3, seed + 101 + i * 17, {
      keyFn: (x) => normKey(normalizeOptionGlossForChoice(x.meaningVi)),
      avoidHomophones: true,
    });
    out.push({
      id: `mock-zh-l-${stage}-${i}`,
      section: 'Nghe hiểu',
      sourceItemId: w.id,
      promptVi: 'Nghe phát âm tiếng Trung và chọn nghĩa tiếng Việt đúng:',
      audioPath: w.audio,
      speakText: w.hanzi,
      options: shuffleWithSeed([w, ...dist], seed + 131 + i * 7).map((o) => ({
        label: normalizeOptionGlossForChoice(o.meaningVi),
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
    });
  });

  // 2. 4 câu Từ vựng (chọn Hán tự phân biệt theo nghĩa Việt)
  const vocabWords = takeUnusedWords(4, (w) => Boolean(w.hanzi && w.meaningVi));
  vocabWords.forEach((w, i) => {
    const dist = pickBalancedZhDistractors(w, safeWords, 3, seed + 211 + i * 19, {
      keyFn: (x) => x.hanzi.trim(),
      avoidHomophones: false,
    });
    out.push({
      id: `mock-zh-v-${stage}-${i}`,
      section: 'Từ vựng',
      sourceItemId: w.id,
      promptVi: 'Chọn chữ Hán đúng với nghĩa tiếng Việt sau:',
      stimulus: normalizeOptionGlossForChoice(w.meaningVi),
      options: shuffleWithSeed([w, ...dist], seed + 241 + i * 11).map((o) => ({
        label: o.hanzi,
        value: o.id,
      })),
      answer: w.id,
      explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
    });
  });

  // 3. 4 câu Ngữ pháp (lọc cổng tuổi + deduplicate lựa chọn + fallback cloze tự nhiên nếu thiếu pattern)
  const validPatterns: PatternItem[] = [];
  const seenPatIds = new Set<string>();
  for (const l of lessons) {
    for (const p of l.patterns ?? []) {
      if (seenPatIds.has(p.id)) continue;
      const probe = `${p.frame} ${p.meaningVi} ${p.exampleHanzi} ${p.exampleVi}`;
      if (evaluateTextAgeGate(probe, ageBand)) continue;
      const cs = p.slots?.choices ?? [];
      const ans = p.slots?.answerHanzi?.trim() ?? '';
      const uniq = new Set(cs.map((c) => c.hanzi.trim()).filter(Boolean));
      if (uniq.size >= 3 && uniq.has(ans)) {
        seenPatIds.add(p.id);
        validPatterns.push(p);
      }
    }
  }
  const pickedPatterns = shuffleWithSeed(validPatterns, seed + 307).slice(0, 4);
  pickedPatterns.forEach((pat, i) => {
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
    out.push({
      id: `mock-zh-g-${stage}-${i}`,
      section: 'Ngữ pháp',
      sourceItemId: `pat:${pat.id}`,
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

  // Fallback câu Ngữ pháp dạng điền từ vào câu ví dụ tự nhiên khi stage < 4 pattern hợp lệ
  const grammarMissing = 4 - pickedPatterns.length;
  if (grammarMissing > 0) {
    const clozeWords = takeUnusedWords(
      grammarMissing,
      (w) => Boolean(w.examples?.some((ex) => ex.hanzi.includes(w.hanzi) && ex.hanzi.length > w.hanzi.length + 1)),
    );
    clozeWords.forEach((w, idx) => {
      const ex = w.examples.find((e) => e.hanzi.includes(w.hanzi) && e.hanzi.length > w.hanzi.length + 1) ?? w.examples[0];
      const dist = pickBalancedZhDistractors(w, safeWords, 3, seed + 367 + idx * 23, {
        keyFn: (x) => x.hanzi.trim(),
      });
      const blanked = ex ? ex.hanzi.replace(w.hanzi, '＿＿') : w.hanzi;
      out.push({
        id: `mock-zh-g-fb-${stage}-${idx}`,
        section: 'Ngữ pháp',
        sourceItemId: w.id,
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
    // Dự phòng cuối cùng nếu vẫn thiếu
    const stillMissing = 4 - (pickedPatterns.length + clozeWords.length);
    if (stillMissing > 0) {
      const pyFallback = takeUnusedWords(stillMissing, (w) => Boolean(w.pinyin));
      pyFallback.forEach((w, idx) => {
        const dist = pickBalancedZhDistractors(w, safeWords, 3, seed + 409 + idx * 17, {
          keyFn: (x) => normKey(x.pinyin),
          avoidHomophones: true,
        });
        out.push({
          id: `mock-zh-g-py-${stage}-${idx}`,
          section: 'Ngữ pháp',
          sourceItemId: w.id,
          promptVi: 'Chọn cách đọc Pinyin chuẩn của từ sau:',
          stimulus: w.hanzi,
          options: shuffleWithSeed([w, ...dist], seed + 421 + idx * 7).map((o) => ({
            label: o.pinyin,
            value: o.id,
          })),
          answer: w.id,
          explainVi: `${w.hanzi} đọc là ${w.pinyin} (${w.meaningVi}).`,
        });
      });
    }
  }

  // 4. 4 câu Đọc hiểu — ưu tiên `examples[1+]` (đo hiểu thực chất thay vì học thuộc ví dụ 0), 0 lặp từ đã dùng
  const pickZhReadingExample = (w: WordItem) => {
    const exs = (w.examples ?? []).filter((e) => Boolean(e.hanzi && e.vi && !isTemplateMockSentence(e.hanzi)));
    if (exs.length >= 2) return exs[1];
    return exs[0];
  };
  const multiExWords = takeUnusedWords(4, (w) => (w.examples?.length ?? 0) >= 2 && Boolean(pickZhReadingExample(w)));
  const readingWords =
    multiExWords.length >= 4
      ? multiExWords
      : [...multiExWords, ...takeUnusedWords(4 - multiExWords.length, (w) => Boolean(pickZhReadingExample(w)))];
  const readingFinal =
    readingWords.length >= 4 ? readingWords : [...readingWords, ...takeUnusedWords(4 - readingWords.length)];

  const readingPool = safeWords.filter((w) => Boolean(pickZhReadingExample(w)));
  readingFinal.forEach((w, i) => {
    const targetEx = pickZhReadingExample(w);
    const targetLabel = targetEx?.vi || w.meaningVi;
    const dist = pickBalancedZhDistractors(w, readingPool.length >= 4 ? readingPool : safeWords, 3, seed + 503 + i * 29, {
      keyFn: (x) => normKey(pickZhReadingExample(x)?.vi || x.meaningVi),
    });
    out.push({
      id: `mock-zh-r-${stage}-${i}`,
      section: 'Đọc hiểu',
      sourceItemId: w.id,
      promptVi: 'Đọc câu tiếng Trung sau và chọn nghĩa tiếng Việt đúng nhất:',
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

  return out;
}

function getSafeNaturalLangExample(
  w: LangVocabItem,
  ageBand: AgeBand,
): { target: string; reading?: string; vi: string } | null {
  const candidates = [...(w.examples ?? []), w.example].filter(
    (ex): ex is { target: string; reading?: string; vi: string } => Boolean(ex?.target && ex?.vi),
  );
  // Ưu tiên ví dụ không phải template và sạch cổng tuổi; ưu tiên ví dụ phụ nếu có nhiều ví dụ tự nhiên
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
): MockExamQuestion[] {
  const rawMerged = stageUnits.flatMap((u) => mergeUnitWords(u, extraStageWords));
  const safeWords = filterLangWordsForAgeBand(rawMerged, ageBand);
  const shuffledWords = shuffleWithSeed(safeWords, seed);
  const usedWordIds = new Set<string>();
  const out: MockExamQuestion[] = [];

  const takeUnused = (n: number, pred: (w: LangVocabItem) => boolean = () => true): LangVocabItem[] => {
    const res: LangVocabItem[] = [];
    for (const w of shuffledWords) {
      if (res.length >= n) break;
      if (usedWordIds.has(w.id) || !pred(w)) continue;
      usedWordIds.add(w.id);
      res.push(w);
    }
    if (res.length < n) {
      for (const w of shuffledWords) {
        if (res.length >= n) break;
        if (res.some((r) => r.id === w.id) || !pred(w)) continue;
        res.push(w);
      }
    }
    return res;
  };

  // 1. 4 câu Nghe hiểu (chặn đồng âm Kana/IPA và trùng nghĩa VI)
  const listenWords = takeUnused(4, (w) => Boolean(w.text && w.meaningVi));
  listenWords.forEach((w, i) => {
    const dist = pickBalancedLangDistractors(lang, w, safeWords, 3, seed + 109 + i * 19, {
      keyFn: (x) => normKey(normalizeOptionGlossForChoice(x.meaningVi)),
      avoidHomophones: true,
    });
    out.push({
      id: `mock-${lang}-l-${stage}-${i}`,
      section: 'Nghe hiểu',
      sourceItemId: w.id,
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
    const dist = pickBalancedLangDistractors(lang, w, safeWords, 3, seed + 223 + i * 23, {
      keyFn: (x) => normKey(x.text),
      avoidHomophones: false,
    });
    out.push({
      id: `mock-${lang}-v-${stage}-${i}`,
      section: 'Từ vựng',
      sourceItemId: w.id,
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

  // 3. 4 câu Ngữ pháp — gom TOÀN BỘ patterns hợp lệ của mọi unit trong stage + fallback cloze từ câu tự nhiên
  const validPatterns: LangUnit['patterns'] = [];
  const seenPatIds = new Set<string>();
  for (const u of stageUnits) {
    for (const pat of u.patterns ?? []) {
      if (seenPatIds.has(pat.id)) continue;
      const probe = `${pat.frame} ${pat.promptVi} ${pat.exampleTarget} ${pat.exampleVi}`;
      if (evaluateTextAgeGate(probe, ageBand)) continue;
      const uniqTexts = new Set(pat.choices.map((c) => normKey(c.text)).filter(Boolean));
      if (uniqTexts.size >= 3 && uniqTexts.has(normKey(pat.answer))) {
        seenPatIds.add(pat.id);
        validPatterns.push(pat);
      }
    }
  }
  const pickedPatterns = shuffleWithSeed(validPatterns, seed + 311).slice(0, 4);
  pickedPatterns.forEach((pat, i) => {
    const uniqChoices: typeof pat.choices = [];
    const seen = new Set<string>();
    for (const c of pat.choices) {
      const k = normKey(c.text);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      uniqChoices.push(c);
    }
    out.push({
      id: `mock-${lang}-g-${stage}-${i}`,
      section: 'Ngữ pháp',
      sourceItemId: `pat:${pat.id}`,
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
      const ex = getSafeNaturalLangExample(w, ageBand) ?? w.example;
      const escaped = w.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const blanked = ex?.target
        ? ex.target.replace(new RegExp(escaped, 'i'), '＿＿')
        : `＿＿ (${w.meaningVi})`;
      const dist = pickBalancedLangDistractors(lang, w, safeWords, 3, seed + 383 + idx * 17, {
        keyFn: (x) => normKey(x.text),
      });
      out.push({
        id: `mock-${lang}-g-fb-${stage}-${idx}`,
        section: 'Ngữ pháp',
        sourceItemId: w.id,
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

  // 4. 4 câu Đọc hiểu — lọc sạch 8 khung EN + 1 khung JA (`TEMPLATE_SENTENCE_PATTERNS`), 0 lặp từ đã dùng
  const naturalWords = takeUnused(4, (w) => Boolean(getSafeNaturalLangExample(w, ageBand)));
  const readingWords =
    naturalWords.length >= 4
      ? naturalWords
      : [...naturalWords, ...takeUnused(4 - naturalWords.length, (w) => Boolean(w.example?.target && w.example?.vi))];
  const naturalDistractorPool = safeWords.filter((w) => Boolean(getSafeNaturalLangExample(w, ageBand)));
  const distPool = naturalDistractorPool.length >= 4 ? naturalDistractorPool : safeWords;

  readingWords.forEach((w, i) => {
    const ex = getSafeNaturalLangExample(w, ageBand) ?? w.example;
    const targetVi = ex?.vi || w.meaningVi;
    const dist = pickBalancedLangDistractors(lang, w, distPool, 3, seed + 509 + i * 31, {
      keyFn: (x) => normKey((getSafeNaturalLangExample(x, ageBand) ?? x.example)?.vi || x.meaningVi),
    });
    out.push({
      id: `mock-${lang}-r-${stage}-${i}`,
      section: 'Đọc hiểu',
      sourceItemId: w.id,
      promptVi: 'Đọc câu sau và chọn bản dịch sát nghĩa nhất:',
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

  return out;
}

/**
 * Xây bản thiết kế đề Kiểm Tra Tổng Hợp Nội Bộ 16 câu (4×4) cho 3 ngôn ngữ × 4 chặng (`YL-100`).
 */
export function buildMockExamBlueprint(params: BuildMockExamParams): MockExamBlueprint {
  const ageBand: AgeBand = params.ageBand ?? 'adult';
  const seed = params.seed ?? (params.stage * 131 + 17);

  const questions =
    params.lang === 'zh'
      ? buildZhMockQuestions(params.stage, params.words, params.lessons ?? [], ageBand, seed)
      : buildLangMockQuestions(
          params.lang,
          params.stage,
          params.stageUnits,
          params.extraStageWords ?? [],
          ageBand,
          seed,
        );

  const uniqueSourceCount = new Set(questions.map((q) => q.sourceItemId)).size;

  return {
    lang: params.lang,
    stage: params.stage,
    scopeLabelVi: `Kiểm Tra Tổng Hợp Nội Bộ · ${getLangDisplayNameVi(params.lang)} · Chặng ${params.stage}/4`,
    disclaimerVi: MOCK_EXAM_DISCLAIMER_VI,
    durationSec: MOCK_EXAM_DURATION_SEC,
    questions,
    uniqueSourceCount,
  };
}
