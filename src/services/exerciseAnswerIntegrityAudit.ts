/**
 * Bộ Kiểm Cơ Học Ngân Hàng Đáp Án 3 Ngôn Ngữ (ZH / EN / JA)
 * Chuẩn bị Vòng Kiểm Nội Dung hậu Lượt 12.
 *
 * Kiểm tự động 3 bất biến cơ học trên MỌI bài tập sinh ra được (và cả tầng tĩnh):
 * 1. `answer_not_in_taught_set`: Đáp án đúng phải thuộc tập đã dạy (`taught_set` của phiên).
 * 2. `distractor_matches_answer` / `answer_not_in_options`: Đáp án đúng xuất hiện đúng 1 lần trong
 *    các phương án, và không có phương án nhiễu nào trùng với đáp án đúng (cả `value` lẫn `label` chuẩn hoá).
 * 3. `duplicate_options` / `duplicate_pairs` / `duplicate_distractor_tile`: Không có 2 phương án
 *    giống nhau trong cùng một câu hỏi (trùng `value`, trùng `label` chuẩn hoá, hoặc trùng cặp nối).
 */
import fs from 'node:fs';
import path from 'node:path';
import { getFoundationCourse } from '../data/foundationCourse';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangCourseBundle, LangVocabItem } from '../data/lang/langTypes';
import type { LessonItem, PatternItem, ReadingItem, WordItem } from '../types/curriculum';
import type { RadicalsBundle } from './contentLoader';
import type { ActiveLanguage } from './db';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  type DuoQuestion,
} from './duoSessionGenerator';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  type LangQuestion,
} from './langCourseEngine';

export type MechanicalViolationCode =
  | 'answer_not_in_taught_set'
  | 'answer_not_in_options'
  | 'distractor_matches_answer'
  | 'duplicate_options'
  | 'duplicate_pairs'
  | 'distractor_tile_duplicates_answer';

export interface MechanicalViolation {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  code: MechanicalViolationCode;
  ref: string;
  kind: string;
  detail: string;
}

export interface LanguageAuditSummary {
  questionsChecked: number;
  dynamicQuestionsChecked: number;
  staticQuestionsChecked: number;
  totalViolations: number;
  dynamicViolations: number;
  staticViolations: number;
  /** Số câu pattern-cloze EN/JA có đáp án là tiểu từ/chia dạng ngữ pháp (thuộc `unit.grammar`, không đứng lẻ trong `words.json`). */
  grammarSlotNotStandaloneVocab: number;
  /** Danh sách duy nhất các patternId thuộc nhóm trên (chuyển Gaia rà trong Vòng Kiểm Nội Dung). */
  grammarSlotPatternIds: string[];
  byCode: Record<MechanicalViolationCode, number>;
  dynamicByCode: Record<MechanicalViolationCode, number>;
  staticByCode: Record<MechanicalViolationCode, number>;
}

export interface FullMechanicalAuditReport {
  seeds: number[];
  byLang: Record<ActiveLanguage, LanguageAuditSummary>;
  totalQuestionsChecked: number;
  totalViolations: number;
  violations: MechanicalViolation[];
}

export interface MechanicalAuditOptions {
  repoRoot?: string;
  seeds?: number[];
  includeStatic?: boolean;
  includeAuxiliarySessions?: boolean;
}

const ALL_CODES: MechanicalViolationCode[] = [
  'answer_not_in_taught_set',
  'answer_not_in_options',
  'distractor_matches_answer',
  'duplicate_options',
  'duplicate_pairs',
  'distractor_tile_duplicates_answer',
];

function emptyCodeCounts(): Record<MechanicalViolationCode, number> {
  return {
    answer_not_in_taught_set: 0,
    answer_not_in_options: 0,
    distractor_matches_answer: 0,
    duplicate_options: 0,
    duplicate_pairs: 0,
    distractor_tile_duplicates_answer: 0,
  };
}

function emptyLangSummary(): LanguageAuditSummary {
  return {
    questionsChecked: 0,
    dynamicQuestionsChecked: 0,
    staticQuestionsChecked: 0,
    totalViolations: 0,
    dynamicViolations: 0,
    staticViolations: 0,
    grammarSlotNotStandaloneVocab: 0,
    grammarSlotPatternIds: [],
    byCode: emptyCodeCounts(),
    dynamicByCode: emptyCodeCounts(),
    staticByCode: emptyCodeCounts(),
  };
}

function readJsonIfExists<T>(absPath: string): T | null {
  if (!fs.existsSync(absPath)) return null;
  return JSON.parse(fs.readFileSync(absPath, 'utf8')) as T;
}

function loadWords(absPath: string): WordItem[] {
  const doc = readJsonIfExists<WordItem[] | { words?: WordItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.words ?? []);
}

function loadLangWords(absPath: string): LangVocabItem[] {
  const doc = readJsonIfExists<LangVocabItem[] | { words?: LangVocabItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.words ?? []);
}

function loadLessons(absPath: string): LessonItem[] {
  const doc = readJsonIfExists<LessonItem[] | { lessons?: LessonItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.lessons ?? []);
}

function loadReadings(absPath: string): ReadingItem[] {
  const doc = readJsonIfExists<ReadingItem[] | { readings?: ReadingItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.readings ?? []);
}

export function normalizeMechanicalKey(raw: string | undefined): string {
  return String(raw ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function checkOptionsIntegrity(params: {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  ref: string;
  kind: string;
  answer: string;
  options: Array<{ label: string; value: string }>;
  out: MechanicalViolation[];
}): void {
  const { lang, layer, ref, kind, answer, options, out } = params;
  if (options.length === 0) return;

  const normAnswer = normalizeMechanicalKey(answer);
  const matchingIdx: number[] = [];
  options.forEach((o, idx) => {
    if (normalizeMechanicalKey(o.value) === normAnswer) {
      matchingIdx.push(idx);
    }
  });

  if (matchingIdx.length === 0) {
    out.push({
      lang,
      layer,
      code: 'answer_not_in_options',
      ref,
      kind,
      detail: `Đáp án "${answer}" không khớp bất kỳ option.value nào ([${options.map((o) => o.value).join(' | ')}])`,
    });
  } else if (matchingIdx.length > 1) {
    out.push({
      lang,
      layer,
      code: 'distractor_matches_answer',
      ref,
      kind,
      detail: `Có ${matchingIdx.length} phương án trùng value với đáp án "${answer}" ([${options.map((o) => `${o.label}=${o.value}`).join(' | ')}])`,
    });
  }

  const correctOpt = matchingIdx.length >= 1 ? options[matchingIdx[0]] : undefined;
  const correctLabelKey = correctOpt ? normalizeMechanicalKey(correctOpt.label) : '';

  const seenValues = new Map<string, number>();
  const seenLabels = new Map<string, number>();
  let reportedDup = false;
  let reportedDistractorMatchesAns = matchingIdx.length > 1;

  options.forEach((o, idx) => {
    const vk = normalizeMechanicalKey(o.value);
    const lk = normalizeMechanicalKey(o.label);

    if (correctOpt && idx !== matchingIdx[0] && lk && lk === correctLabelKey && !reportedDistractorMatchesAns) {
      reportedDistractorMatchesAns = true;
      out.push({
        lang,
        layer,
        code: 'distractor_matches_answer',
        ref,
        kind,
        detail: `Phương án nhiễu "${o.label}" (${o.value}) trùng nhãn hiển thị với đáp án đúng "${correctOpt.label}" (${correctOpt.value})`,
      });
    }

    if (seenValues.has(vk) || seenLabels.has(lk)) {
      if (!reportedDup) {
        reportedDup = true;
        out.push({
          lang,
          layer,
          code: 'duplicate_options',
          ref,
          kind,
          detail: `Có >=2 phương án trùng nhau trong cùng câu ([${options.map((x) => `${x.label}=${x.value}`).join(' | ')}])`,
        });
      }
    } else {
      seenValues.set(vk, idx);
      seenLabels.set(lk, idx);
    }
  });
}

export function checkPairsIntegrity(params: {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  ref: string;
  kind: string;
  pairs: Array<{ id?: string; left: string; right: string }>;
  allowedIds?: Set<string>;
  out: MechanicalViolation[];
}): void {
  const { lang, layer, ref, kind, pairs, allowedIds, out } = params;
  if (pairs.length === 0) return;

  const seenId = new Set<string>();
  const seenLeft = new Set<string>();
  const seenRight = new Set<string>();
  let reportedDup = false;

  for (const p of pairs) {
    if (allowedIds && p.id && !allowedIds.has(p.id)) {
      out.push({
        lang,
        layer,
        code: 'answer_not_in_taught_set',
        ref,
        kind,
        detail: `Cặp ghép "${p.left}" (id=${p.id}) nằm ngoài taught_set của phiên`,
      });
    }
    const lk = normalizeMechanicalKey(p.left);
    const rk = normalizeMechanicalKey(p.right);
    const idDup = p.id ? seenId.has(p.id) : false;
    if (idDup || seenLeft.has(lk) || seenRight.has(rk)) {
      if (!reportedDup) {
        reportedDup = true;
        out.push({
          lang,
          layer,
          code: 'duplicate_pairs',
          ref,
          kind,
          detail: `Trùng cặp trong match-pairs ([${pairs.map((x) => `${x.left}=${x.right}`).join(' | ')}])`,
        });
      }
    }
    if (p.id) seenId.add(p.id);
    seenLeft.add(lk);
    seenRight.add(rk);
  }
}

export function checkBankTileDistractors(params: {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  ref: string;
  kind: string;
  answerText: string;
  bankTiles: string[];
  out: MechanicalViolation[];
}): void {
  const { lang, layer, ref, kind, answerText, bankTiles, out } = params;
  if (bankTiles.length === 0) return;

  // Kiểm riêng cho dạng xếp thẻ câu: đếm tần suất mỗi thẻ trong bankTiles so với tần suất xuất hiện trong câu đáp án.
  // Nếu 1 thẻ xuất hiện >= 2 lần trong bankTiles nhưng chỉ xuất hiện 1 lần (hoặc 0 lần) trong câu đáp án,
  // nghĩa là thẻ nhiễu bị trùng với thẻ đáp án hoặc 2 thẻ nhiễu giống hệt nhau.
  const tileFreq = new Map<string, number>();
  for (const t of bankTiles) {
    const k = normalizeMechanicalKey(t);
    if (!k) continue;
    tileFreq.set(k, (tileFreq.get(k) ?? 0) + 1);
  }
  const normSentence = normalizeMechanicalKey(answerText);
  for (const [k, count] of tileFreq.entries()) {
    if (count <= 1) continue;
    // Đếm số lần tối đa token k có thể xuất hiện trong đáp án gốc
    let occurrences = 0;
    if (lang === 'en' || kind === 'translate-zh-vi' || kind === 'translate-to-vi') {
      const words = normSentence
        .replace(/[.,!?;:"“”()—–-]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
      occurrences = words.filter((w) => w === k).length;
    } else {
      // ZH / JA không tách khoảng trắng: đếm số lần xuất hiện không chồng lấn trong chuỗi đáp án
      let pos = 0;
      while (k.length > 0) {
        const hit = normSentence.indexOf(k, pos);
        if (hit < 0) break;
        occurrences += 1;
        pos = hit + k.length;
      }
    }
    if (count > Math.max(0, occurrences)) {
      out.push({
        lang,
        layer,
        code: 'distractor_tile_duplicates_answer',
        ref,
        kind,
        detail: `Thẻ "${k}" xuất hiện ${count} lần trong bankTiles nhưng đáp án "${answerText}" chỉ dùng ${occurrences} lần ([${bankTiles.join(' · ')}])`,
      });
      return;
    }
  }
}

function checkZhDynamicQuestion(
  q: DuoQuestion,
  ref: string,
  allowedIds: Set<string>,
  allowedHanzi: Set<string>,
  allowedChars: Set<string>,
  out: MechanicalViolation[],
): void {
  // 1) Đáp án thuộc taught_set
  if (q.sourceWord) {
    if (!allowedIds.has(q.sourceWord.id)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_not_in_taught_set',
        ref,
        kind: q.kind,
        detail: `sourceWord "${q.sourceWord.hanzi}" (${q.sourceWord.id}) nằm ngoài taught_set`,
      });
    }
  } else if (q.kind === 'word-bank' && q.id.startsWith('duo-lego-')) {
    const chars = Array.from(q.answer.replace(/[^\u4e00-\u9fff]/g, ''));
    const missing = chars.filter((c) => !allowedChars.has(c));
    if (missing.length > 0) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_not_in_taught_set',
        ref,
        kind: q.kind,
        detail: `Lego answer "${q.answer}" chứa chữ chưa dạy: ${missing.join(', ')}`,
      });
    }
  } else if (q.kind === 'radical-build' && q.hanzi) {
    if (!allowedChars.has(q.hanzi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_not_in_taught_set',
        ref,
        kind: q.kind,
        detail: `Chữ chiết tự "${q.hanzi}" nằm ngoài tập chữ đã dạy`,
      });
    }
  } else if (q.kind === 'cloze-blank' && q.id.startsWith('duo-pat-')) {
    // Khung mẫu câu ngữ pháp: kiểm xem mảnh đáp án Hán tự có nằm trong tập chữ/từ đã dạy không
    const ansHanzi = q.answer.trim();
    const chars = Array.from(ansHanzi.replace(/[^\u4e00-\u9fff]/g, ''));
    const inWords = allowedHanzi.has(ansHanzi);
    const allCharsTaught = chars.length > 0 && chars.every((c) => allowedChars.has(c));
    if (!inWords && !allCharsTaught) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_not_in_taught_set',
        ref,
        kind: q.kind,
        detail: `Đáp án mẫu câu "${ansHanzi}" chưa thuộc taught_set của bài (chữ thiếu: ${chars.filter((c) => !allowedChars.has(c)).join('') || ansHanzi})`,
      });
    }
  }

  // 2) Options & distractors
  if (q.options && q.options.length > 0) {
    checkOptionsIntegrity({
      lang: 'zh',
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answer: q.answer,
      options: q.options,
      out,
    });
  }

  // 3) Match pairs
  if (q.pairs && q.pairs.length > 0) {
    checkPairsIntegrity({
      lang: 'zh',
      layer: 'dynamic',
      ref,
      kind: q.kind,
      pairs: q.pairs.map((p) => ({ id: p.id, left: p.hanzi, right: p.vi })),
      allowedIds,
      out,
    });
  }

  // 4) Bank tiles (word-bank / listen-tap / translate-zh-vi)
  if (q.bankTiles && q.bankTiles.length > 0) {
    const answerText = q.kind === 'translate-zh-vi' ? (q.sentenceVi ?? q.answer) : q.answer;
    checkBankTileDistractors({
      lang: 'zh',
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answerText,
      bankTiles: q.bankTiles,
      out,
    });
  }
}

function isAnswerCoveredByGrammarOrInflection(
  lang: 'en' | 'ja',
  answer: string,
  allowedTexts: Set<string>,
  cumulativeGrammarText: string,
): boolean {
  const ansKey = normalizeMechanicalKey(answer);
  if (!ansKey) return false;
  if (cumulativeGrammarText.includes(ansKey)) return true;

  // Kiểm biến thể ngữ pháp của động từ / từ gốc đã dạy hoặc quy tắc chia thì của unit.grammar:
  if (lang === 'en') {
    // Ví dụ: studies <- study (V-s/es), hearing <- hear (V-ing), celebrated <- celebrate (V-ed)
    const stems = [
      ansKey.replace(/ies$/, 'y'),
      ansKey.replace(/ing$/, ''),
      ansKey.replace(/ed$/, ''),
      ansKey.replace(/ed$/, 'e'),
      ansKey.replace(/s$/, ''),
    ].filter((s) => s.length >= 3);
    if (stems.some((s) => allowedTexts.has(s))) return true;
    // Quy tắc chia động từ trong unit.grammar (vd Could you + V, If + S + V, look forward to + V-ing)
    const grammarRuleMarkers = ['v-s/es', 'could you + v', 'if + s + v', 'look forward to + v-ing'];
    if (grammarRuleMarkers.some((m) => cumulativeGrammarText.includes(m))) return true;
  } else if (lang === 'ja') {
    // Ví dụ: thể khả năng 読め (u→eru) khi unit.grammar dạy trực tiếp quy tắc chuyển thể u→eru
    if (cumulativeGrammarText.includes('u→eru') && /[\u4e00-\u9fff][\u3040-\u309f]$/.test(ansKey)) {
      const kanjiStem = ansKey[0];
      if (Array.from(allowedTexts).some((t) => t.startsWith(kanjiStem))) return true;
    }
  }
  return false;
}

function checkLangDynamicQuestion(
  lang: 'en' | 'ja',
  q: LangQuestion,
  ref: string,
  allowedIds: Set<string>,
  allowedTexts: Set<string>,
  cumulativeGrammarText: string,
  grammarSlotTracker: { count: number; patternIds: Set<string> },
  out: MechanicalViolation[],
): void {
  // 1) Đáp án thuộc taught_set
  if (q.sourceWord) {
    if (!allowedIds.has(q.sourceWord.id)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_not_in_taught_set',
        ref,
        kind: q.kind,
        detail: `sourceWord "${q.sourceWord.text}" (${q.sourceWord.id}) nằm ngoài taught_set`,
      });
    }
  } else if (q.kind === 'pattern-cloze') {
    const ansKey = normalizeMechanicalKey(q.answer);
    const ansWords = ansKey
      .replace(/[.,!?;:"“”()…/]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const inExact = allowedTexts.has(ansKey);
    const containedInAnyTaught = Array.from(allowedTexts).some(
      (t) => t === ansKey || (ansKey.length >= 2 && t.includes(ansKey)),
    );
    const allTokensTaught = ansWords.length > 0 && ansWords.every((tok) => allowedTexts.has(tok));
    const inVocabOnly = inExact || containedInAnyTaught || allTokensTaught;
    if (!inVocabOnly) {
      if (isAnswerCoveredByGrammarOrInflection(lang, q.answer, allowedTexts, cumulativeGrammarText)) {
        grammarSlotTracker.count += 1;
        grammarSlotTracker.patternIds.add(q.id);
      } else {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_not_in_taught_set',
          ref,
          kind: q.kind,
          detail: `Đáp án pattern-cloze "${q.answer}" không thuộc tập từ đã dạy lẫn khung ngữ pháp của chặng`,
        });
      }
    }
  }

  // 2) Options
  if (q.options && q.options.length > 0) {
    checkOptionsIntegrity({
      lang,
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answer: q.answer,
      options: q.options,
      out,
    });
  }

  // 3) Match pairs
  if (q.pairs && q.pairs.length > 0) {
    checkPairsIntegrity({
      lang,
      layer: 'dynamic',
      ref,
      kind: q.kind,
      pairs: q.pairs.map((p) => ({ id: p.id, left: p.target, right: p.vi })),
      allowedIds,
      out,
    });
  }

  // 4) Bank tiles
  if (q.bankTiles && q.bankTiles.length > 0) {
    const answerText = q.kind === 'translate-to-vi' ? (q.sentenceVi ?? q.answer) : q.answer;
    checkBankTileDistractors({
      lang,
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answerText,
      bankTiles: q.bankTiles,
      out,
    });
  }
}

export function runMechanicalAnswerBankAudit(opts: MechanicalAuditOptions = {}): FullMechanicalAuditReport {
  const repoRoot = opts.repoRoot ?? process.cwd();
  const seeds = opts.seeds ?? [1, 2, 3];
  const includeStatic = opts.includeStatic ?? true;
  const includeAuxiliary = opts.includeAuxiliarySessions ?? true;

  const violations: MechanicalViolation[] = [];
  const byLang: Record<ActiveLanguage, LanguageAuditSummary> = {
    zh: emptyLangSummary(),
    en: emptyLangSummary(),
    ja: emptyLangSummary(),
  };

  const countQuestion = (lang: ActiveLanguage, layer: 'dynamic' | 'static') => {
    byLang[lang].questionsChecked += 1;
    if (layer === 'dynamic') byLang[lang].dynamicQuestionsChecked += 1;
    else byLang[lang].staticQuestionsChecked += 1;
  };

  // ==================== 1. ZH DYNAMIC (ALL 28 TOPICS × ALL MICRO-LESSONS × SEEDS) ====================
  const curriculum = readJsonIfExists<{
    stages: Array<{ id: number; topics: Array<{ id: number; title?: string }> }>;
  }>(path.join(repoRoot, 'content/curriculum.json'));
  const radicalsBundle = readJsonIfExists<RadicalsBundle>(path.join(repoRoot, 'content/radicals.json'));

  if (curriculum) {
    const cumulativeZhWords: WordItem[] = [];
    const seenCumulativeZh = new Set<string>();
    const addCumulativeZh = (ws: WordItem[]) => {
      for (const w of ws) {
        if (seenCumulativeZh.has(w.id)) continue;
        seenCumulativeZh.add(w.id);
        cumulativeZhWords.push(w);
      }
    };

    for (const stageMeta of curriculum.stages) {
      const stage = stageMeta.id as 1 | 2 | 3 | 4;
      const words = loadWords(path.join(repoRoot, `content/stage-${stage}/words.json`));
      const lessons = loadLessons(path.join(repoRoot, `content/stage-${stage}/lessons.json`));
      const patternsByTopic = new Map<number, PatternItem[]>();
      for (const l of lessons) {
        if (l.patterns && l.patterns.length > 0) {
          const prev = patternsByTopic.get(l.topicId) ?? [];
          patternsByTopic.set(l.topicId, [...prev, ...l.patterns]);
        }
      }

      for (const topic of stageMeta.topics) {
        const micros = buildTopicMicroLessons(topic.id, stageMeta.topics, words, lessons);
        const topicPatterns = patternsByTopic.get(topic.id) ?? [];

        for (let mIdx = 0; mIdx < micros.length; mIdx++) {
          const micro = micros[mIdx];
          addCumulativeZh(micro.words);
          const allowedPool = [...cumulativeZhWords];
          const allowedIds = new Set(allowedPool.map((w) => w.id));
          const allowedHanzi = new Set(allowedPool.map((w) => w.hanzi.trim()));
          const allowedChars = new Set<string>();
          for (const w of allowedPool) {
            for (const ch of Array.from(w.hanzi)) allowedChars.add(ch);
          }
          const recapWords = mIdx > 0 ? micros[mIdx - 1].words : [];

          for (const seed of seeds) {
            const startingLevel = stage === 1 && topic.id === 1 && micro.lessonIndex <= 3 && seed === seeds[0] ? 1 : 3;
            const qs = buildScaffoldedDuoSession({
              stage,
              topicId: topic.id,
              lessonWords: micro.words,
              recapWords,
              stagePool: words,
              allowedPool,
              patterns: topicPatterns,
              radicalsBundle,
              startingLevel,
              lessonIndex: micro.lessonIndex,
              seed: seed * 1000 + stage * 100 + topic.id * 17 + micro.lessonIndex,
            });
            for (const q of qs) {
              countQuestion('zh', 'dynamic');
              checkZhDynamicQuestion(
                q,
                `zh:s${stage}:t${topic.id}:l${micro.lessonIndex}:seed${seed}:${q.id}`,
                allowedIds,
                allowedHanzi,
                allowedChars,
                violations,
              );
            }
          }
        }

        // Auxiliary ZH sessions: Component + Heart Recovery (1 seed per topic)
        if (includeAuxiliary && micros.length > 0) {
          const topicWords = micros.flatMap((m) => m.words);
          const allowedIds = new Set(cumulativeZhWords.map((w) => w.id));
          const allowedHanzi = new Set(cumulativeZhWords.map((w) => w.hanzi.trim()));
          const allowedChars = new Set<string>();
          for (const w of cumulativeZhWords) {
            for (const ch of Array.from(w.hanzi)) allowedChars.add(ch);
          }

          const compQs = buildComponentSession({
            topicId: topic.id,
            topicWords,
            stagePool: words,
            allowedPool: cumulativeZhWords,
            radicalsBundle,
            seed: topic.id * 71 + 13,
          });
          for (const q of compQs) {
            countQuestion('zh', 'dynamic');
            checkZhDynamicQuestion(
              q,
              `zh:comp:s${stage}:t${topic.id}:${q.id}`,
              allowedIds,
              allowedHanzi,
              allowedChars,
              violations,
            );
          }

          const healQs = buildHeartRecoverySession([], words, cumulativeZhWords, topic.id * 53 + 7);
          for (const q of healQs) {
            countQuestion('zh', 'dynamic');
            checkZhDynamicQuestion(
              q,
              `zh:heal:s${stage}:t${topic.id}:${q.id}`,
              allowedIds,
              allowedHanzi,
              allowedChars,
              violations,
            );
          }
        }
      }
    }
  }

  // ==================== 2. EN & JA DYNAMIC (ALL 16 UNITS × ALL STEPS × SEEDS) ====================
  const langCourses: Array<{ lang: 'en' | 'ja'; course: LangCourseBundle }> = [
    { lang: 'en', course: ENGLISH_COURSE },
    { lang: 'ja', course: JAPANESE_COURSE },
  ];

  for (const { lang, course } of langCourses) {
    const extraByStage = new Map<1 | 2 | 3 | 4, LangVocabItem[]>();
    for (const st of [1, 2, 3, 4] as const) {
      extraByStage.set(st, loadLangWords(path.join(repoRoot, `content/${lang}/stage-${st}/words.json`)));
    }
    const allCourseWords = [
      ...course.units.flatMap((u) => u.words),
      ...[1, 2, 3, 4].flatMap((st) => extraByStage.get(st as 1 | 2 | 3 | 4) ?? []),
    ];

    const cumulativeLangWords: LangVocabItem[] = [];
    const seenCumulativeLang = new Set<string>();
    const grammarChunks: string[] = [];
    const grammarSlotTracker = { count: 0, patternIds: new Set<string>() };
    const addCumulativeLang = (ws: LangVocabItem[]) => {
      for (const w of ws) {
        if (seenCumulativeLang.has(w.id)) continue;
        seenCumulativeLang.add(w.id);
        cumulativeLangWords.push(w);
      }
    };

    for (const unit of course.units) {
      grammarChunks.push(
        unit.grammar.title,
        unit.grammar.formula,
        unit.grammar.explainVi,
        unit.grammar.vsVietnameseVi,
        unit.grammar.commonMistakeVi,
        unit.grammar.example?.target ?? '',
      );
      const cumulativeGrammarText = normalizeMechanicalKey(grammarChunks.join(' '));
      const extra = extraByStage.get(unit.stage) ?? [];
      const micros = buildLangMicroLessons(unit, extra, lang);

      for (const micro of micros) {
        addCumulativeLang(micro.words);
        const allowedPool = [...cumulativeLangWords];
        const allowedIds = new Set(allowedPool.map((w) => w.id));
        const allowedTexts = new Set(allowedPool.map((w) => normalizeMechanicalKey(w.text)));
        for (const w of allowedPool) {
          if (w.reading) allowedTexts.add(normalizeMechanicalKey(w.reading));
        }

        for (const seed of seeds) {
          const startingLevel = unit.stage === 1 && micro.stepIndex <= 3 && seed === seeds[0] ? 1 : 3;
          const qs = buildLangLessonSession({
            lang,
            unit,
            stepIndex: micro.stepIndex,
            allCourseWords,
            extraStageWords: extra,
            allowedPool,
            startingLevel,
            seed: seed * 1000 + unit.id * 97 + micro.stepIndex * 31,
          });
          for (const q of qs) {
            countQuestion(lang, 'dynamic');
            checkLangDynamicQuestion(
              lang,
              q,
              `${lang}:s${unit.stage}:u${unit.id}:step${micro.stepIndex}:seed${seed}:${q.id}`,
              allowedIds,
              allowedTexts,
              cumulativeGrammarText,
              grammarSlotTracker,
              violations,
            );
          }
        }
      }

      if (includeAuxiliary && cumulativeLangWords.length >= 4) {
        const allowedIds = new Set(cumulativeLangWords.map((w) => w.id));
        const allowedTexts = new Set(cumulativeLangWords.map((w) => normalizeMechanicalKey(w.text)));
        const healQs = buildLangHeartRecoverySession(course, cumulativeLangWords, unit.id * 53 + 11);
        for (const q of healQs) {
          countQuestion(lang, 'dynamic');
          checkLangDynamicQuestion(
            lang,
            q,
            `${lang}:heal:u${unit.id}:${q.id}`,
            allowedIds,
            allowedTexts,
            cumulativeGrammarText,
            grammarSlotTracker,
            violations,
          );
        }
      }
    }
    byLang[lang].grammarSlotNotStandaloneVocab = grammarSlotTracker.count;
    byLang[lang].grammarSlotPatternIds = Array.from(grammarSlotTracker.patternIds).sort();
  }

  // ==================== 3. STATIC EXERCISES (FOUNDATION + LESSONS + READINGS + STORIES + RADIO) ====================
  if (includeStatic) {
    for (const lang of ['zh', 'en', 'ja'] as const) {
      const fCourse = getFoundationCourse(lang);
      for (const lesson of fCourse.lessons) {
        for (const q of lesson.questions) {
          countQuestion(lang, 'static');
          const ref = `${lang}:static:foundation:f0-${lesson.lessonNum}:${q.id}`;
          if (q.options && q.options.length > 0) {
            checkOptionsIntegrity({
              lang,
              layer: 'static',
              ref,
              kind: q.kind,
              answer: q.answer,
              options: q.options.map((o) => ({ label: o.label, value: o.value })),
              out: violations,
            });
          }
          if (q.pairs && q.pairs.length > 0) {
            checkPairsIntegrity({
              lang,
              layer: 'static',
              ref,
              kind: q.kind,
              pairs: q.pairs.map((p) => ({ left: p.left, right: p.right })),
              out: violations,
            });
          }
        }
      }
    }

    // ZH static lessons/readings across tracks
    const zhTrackDirs = [
      { track: 'co-ban', stages: [1, 2, 3, 4], baseRel: 'content' },
      { track: 'bct', stages: [1, 2, 3], baseRel: 'content/tracks/bct' },
      { track: 'nang-cao', stages: [1, 2, 3], baseRel: 'content/tracks/nang-cao' },
    ];
    for (const cfg of zhTrackDirs) {
      for (const st of cfg.stages) {
        const lessons = loadLessons(path.join(repoRoot, `${cfg.baseRel}/stage-${st}/lessons.json`));
        for (const lesson of lessons) {
          for (const ex of lesson.exercises ?? []) {
            countQuestion('zh', 'static');
            const ref = `zh:static:${cfg.track}:s${st}:${lesson.id}:${ex.id}`;
            if (ex.options && ex.options.length > 0 && typeof ex.answer === 'string') {
              checkOptionsIntegrity({
                lang: 'zh',
                layer: 'static',
                ref,
                kind: ex.kind,
                answer: ex.answer,
                options: ex.options.map((o) => ({ label: o.label, value: o.value })),
                out: violations,
              });
            }
            if (ex.pairs && ex.pairs.length > 0) {
              checkPairsIntegrity({
                lang: 'zh',
                layer: 'static',
                ref,
                kind: ex.kind,
                pairs: ex.pairs.map((p) => ({ left: p.hanzi, right: p.vi })),
                out: violations,
              });
            }
          }
          (lesson.patterns ?? []).forEach((pat) => {
            countQuestion('zh', 'static');
            const ref = `zh:static:${cfg.track}:s${st}:${lesson.id}:pat:${pat.id}`;
            if (pat.slots?.choices && pat.slots.choices.length > 0) {
              checkOptionsIntegrity({
                lang: 'zh',
                layer: 'static',
                ref,
                kind: 'pattern-cloze',
                answer: pat.slots.answerHanzi,
                options: pat.slots.choices.map((c) => ({ label: c.hanzi, value: c.hanzi })),
                out: violations,
              });
            }
          });
        }
        const readings = loadReadings(path.join(repoRoot, `${cfg.baseRel}/stage-${st}/readings.json`));
        for (const rd of readings) {
          (rd.questions ?? []).forEach((rq, idx) => {
            countQuestion('zh', 'static');
            const ref = `zh:static:${cfg.track}:s${st}:reading:${rd.id}:q${idx + 1}`;
            checkOptionsIntegrity({
              lang: 'zh',
              layer: 'static',
              ref,
              kind: 'reading-comprehension',
              answer: String(rq.answer),
              options: rq.options.map((label, oi) => ({ label, value: String(oi) })),
              out: violations,
            });
          });
        }
      }
    }

    // EN & JA static patterns / stories / radio
    for (const { lang, course } of langCourses) {
      for (const unit of course.units) {
        for (const pat of unit.patterns ?? []) {
          countQuestion(lang, 'static');
          checkOptionsIntegrity({
            lang,
            layer: 'static',
            ref: `${lang}:static:pat:u${unit.id}:${pat.id}`,
            kind: 'pattern-cloze',
            answer: pat.answer,
            options: pat.choices.map((c) => ({ label: c.text, value: c.text })),
            out: violations,
          });
        }
        for (const sq of unit.story?.questions ?? []) {
          countQuestion(lang, 'static');
          checkOptionsIntegrity({
            lang,
            layer: 'static',
            ref: `${lang}:static:story:u${unit.id}:${sq.id}`,
            kind: 'reading-comprehension',
            answer: String(sq.answer),
            options: sq.options.map((label, oi) => ({ label, value: String(oi) })),
            out: violations,
          });
        }
        (unit.radio?.roleplay ?? []).forEach((turn, idx) => {
          countQuestion(lang, 'static');
          const correct = turn.options.find((o) => o.correct);
          checkOptionsIntegrity({
            lang,
            layer: 'static',
            ref: `${lang}:static:radio:u${unit.id}:turn-${idx + 1}`,
            kind: 'roleplay-choice',
            answer: correct?.target ?? '',
            options: turn.options.map((o) => ({ label: o.target, value: o.target })),
            out: violations,
          });
        });
      }
    }
  }

  for (const v of violations) {
    const s = byLang[v.lang];
    s.totalViolations += 1;
    s.byCode[v.code] += 1;
    if (v.layer === 'dynamic') {
      s.dynamicViolations += 1;
      s.dynamicByCode[v.code] += 1;
    } else {
      s.staticViolations += 1;
      s.staticByCode[v.code] += 1;
    }
  }

  // Ensure deterministic code keys
  for (const l of ['zh', 'en', 'ja'] as const) {
    for (const c of ALL_CODES) {
      byLang[l].byCode[c] = byLang[l].byCode[c] ?? 0;
    }
  }

  return {
    seeds,
    byLang,
    totalQuestionsChecked: byLang.zh.questionsChecked + byLang.en.questionsChecked + byLang.ja.questionsChecked,
    totalViolations: violations.length,
    violations,
  };
}
