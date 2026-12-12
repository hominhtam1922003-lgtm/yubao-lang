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
import { normalizeOptionGlossForChoice } from './distractorBalance';
import { normalizeExactPinyinKey } from './distractorDiagnostics';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildPlacementTestSession,
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  buildVariedMistakeSession,
  computeSurfaceTones,
  normalizeViAnswer,
  type DuoQuestion,
} from './duoSessionGenerator';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  buildLangPlacementSession,
  type LangQuestion,
} from './langCourseEngine';
import type { MistakeItem } from './mistakeBank';
import type { CurriculumMeta } from '../types/curriculum';
import { computeZhSurfaceTonePlan } from './toneBreakdown';

export type MechanicalViolationCode =
  | 'answer_not_in_taught_set'
  | 'answer_not_in_options'
  | 'distractor_matches_answer'
  | 'duplicate_options'
  | 'duplicate_pairs'
  | 'distractor_tile_duplicates_answer'
  | 'answer_source_meaning_mismatch'
  | 'answer_context_frame_mismatch'
  | 'homophone_distractor_collision';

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
  'answer_source_meaning_mismatch',
  'answer_context_frame_mismatch',
  'homophone_distractor_collision',
];

function emptyCodeCounts(): Record<MechanicalViolationCode, number> {
  return {
    answer_not_in_taught_set: 0,
    answer_not_in_options: 0,
    distractor_matches_answer: 0,
    duplicate_options: 0,
    duplicate_pairs: 0,
    distractor_tile_duplicates_answer: 0,
    answer_source_meaning_mismatch: 0,
    answer_context_frame_mismatch: 0,
    homophone_distractor_collision: 0,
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

function normalizeSentenceLoose(raw: string | undefined): string {
  return String(raw ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()（）—–\-。、，：；！？「」『』《》【】・…\s\u3000]/g, '');
}

/**
 * Lớp 2a: Kiểm đồng âm thuần ở câu nghe-chọn-từ (`listen-hanzi` ZH, `listen-target` EN/JA).
 * Nếu 1 phương án nhiễu có cùng âm đọc chính xác với đáp án đúng (vd `他/她/它` cùng `tā`,
 * `see/sea` cùng `/siː/`, `橋/箸` cùng `はし`), người nghe thuần KHÔNG thể phân biệt bằng tai.
 */
export function checkPureListeningHomophoneCollision(params: {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  ref: string;
  kind: string;
  answer: string;
  options: Array<{ label: string; sub?: string; value: string }>;
  out: MechanicalViolation[];
}): void {
  const { lang, layer, ref, kind, answer, options, out } = params;
  if (kind !== 'listen-hanzi' && kind !== 'listen-target') return;
  const normAns = normalizeMechanicalKey(answer);
  const correctOpt = options.find((o) => normalizeMechanicalKey(o.value) === normAns);
  if (!correctOpt?.sub) return;

  const phoneticKey = (sub: string | undefined): string => {
    const raw = (sub ?? '').trim();
    if (!raw) return '';
    if (lang === 'zh') return normalizeExactPinyinKey(raw);
    if (lang === 'ja') {
      // Định dạng JA có thể là `kana · romaji` hoặc chỉ `romaji` — lấy phần romaji chuẩn cuối cùng sau dấu `·`
      const parts = raw.split('·').map((s) => s.trim()).filter(Boolean);
      return normalizeMechanicalKey(parts[parts.length - 1] ?? raw);
    }
    return normalizeMechanicalKey(raw);
  };

  const correctPh = phoneticKey(correctOpt.sub);
  if (!correctPh) return;

  for (const opt of options) {
    if (normalizeMechanicalKey(opt.value) === normAns) continue;
    const distPh = phoneticKey(opt.sub);
    if (distPh && distPh === correctPh) {
      out.push({
        lang,
        layer,
        code: 'homophone_distractor_collision',
        ref,
        kind,
        detail: `Câu nghe thuần có phương án nhiễu "${opt.label}" (${opt.sub}) trùng hệt âm đọc với đáp án "${correctOpt.label}" (${correctOpt.sub})`,
      });
      return;
    }
  }
}

/**
 * Lớp 2b: Kiểm khớp khung câu điền chỗ trống (`frame` + `answer` === `exampleSentence`).
 */
export function checkClozeFrameSubstitution(params: {
  lang: ActiveLanguage;
  layer: 'dynamic' | 'static';
  ref: string;
  kind: string;
  frame: string | undefined;
  answer: string;
  expectedSentence: string | undefined;
  out: MechanicalViolation[];
}): void {
  const { lang, layer, ref, kind, frame, answer, expectedSentence, out } = params;
  if (!frame || !expectedSentence) return;
  if (!/[_＿]{2,}/.test(frame)) return;
  const filled = frame.replace(/[_＿]{2,}/, answer);
  const normFilled = normalizeSentenceLoose(filled);
  const normExpected = normalizeSentenceLoose(expectedSentence);
  if (!normFilled || !normExpected) return;
  // Một số khung mẫu câu rút gọn (vd "A：谢谢你！— ___。" vs example "不客气！" hoặc câu đầy đủ chứa cả vế)
  if (normFilled !== normExpected && !normExpected.includes(normFilled) && !normFilled.includes(normExpected)) {
    out.push({
      lang,
      layer,
      code: 'answer_context_frame_mismatch',
      ref,
      kind,
      detail: `Điền đáp án "${answer}" vào khung "${frame}" ra "${filled}", không khớp câu mẫu "${expectedSentence}"`,
    });
  }
}

/**
 * Lớp 2c: Kiểm khớp tuyệt đối giữa đáp án đúng / phương án đúng / giải thích / ngữ cảnh câu với `sourceWord` gốc.
 * Bắt lỗi đáp án lấy nhầm từ đồng âm, sai nghĩa tiếng Việt, hoặc gán nhầm ví dụ của từ khác.
 */
export function checkZhSourceAlignment(params: {
  q: DuoQuestion;
  ref: string;
  wordById: Map<string, WordItem>;
  out: MechanicalViolation[];
}): void {
  const { q, ref, wordById, out } = params;

  // 1) Đồng âm trong câu nghe thuần
  if (q.options && q.options.length > 0) {
    checkPureListeningHomophoneCollision({
      lang: 'zh',
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answer: q.answer,
      options: q.options,
      out,
    });
  }

  // 2) Match-pairs: từng cặp (hanzi, vi) phải khớp đúng nguồn wordById
  if (q.pairs && q.pairs.length > 0) {
    for (const p of q.pairs) {
      const src = wordById.get(p.id);
      if (!src) continue;
      if (
        normalizeMechanicalKey(p.hanzi) !== normalizeMechanicalKey(src.hanzi) ||
        normalizeMechanicalKey(p.vi) !== normalizeMechanicalKey(src.meaningVi)
      ) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Cặp ghép (${p.hanzi} = "${p.vi}") lệch với từ nguồn ${src.id} (${src.hanzi} = "${src.meaningVi}")`,
        });
      }
    }
  }

  // 3) Khung cloze-blank / pattern
  if (q.kind === 'cloze-blank') {
    checkClozeFrameSubstitution({
      lang: 'zh',
      layer: 'dynamic',
      ref,
      kind: q.kind,
      frame: q.hanzi,
      answer: q.answer,
      expectedSentence: q.sentenceHanzi,
      out,
    });
  }

  // 4) Đối chiếu trực tiếp với `sourceWord`
  const sw = q.sourceWord;
  if (!sw) {
    if (q.kind === 'radical-build' && q.radicalChallenge) {
      if (
        q.hanzi !== q.radicalChallenge.char ||
        q.answer !== q.radicalChallenge.radical ||
        normalizeMechanicalKey(q.meaningVi) !== normalizeMechanicalKey(q.radicalChallenge.meaningVi)
      ) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Câu chiết tự (${q.hanzi}, ans=${q.answer}) lệch với radicalChallenge (${q.radicalChallenge.char}, rad=${q.radicalChallenge.radical})`,
        });
      }
    }
    return;
  }

  const normAns = normalizeMechanicalKey(q.answer);
  const correctOpt = q.options?.find((o) => normalizeMechanicalKey(o.value) === normAns);

  if (q.kind === 'listen-meaning') {
    if (q.answer !== sw.id) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án "${q.answer}" không khớp sourceWord.id "${sw.id}"`,
      });
    }
    if (normalizeMechanicalKey(q.hanzi) !== normalizeMechanicalKey(sw.hanzi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đề hanzi "${q.hanzi}" lệch sourceWord.hanzi "${sw.hanzi}"`,
      });
    }
    const expectedLabel = normalizeMechanicalKey(normalizeOptionGlossForChoice(sw.meaningVi));
    const expectedRaw = normalizeMechanicalKey(sw.meaningVi);
    if (correctOpt) {
      const gotLabel = normalizeMechanicalKey(correctOpt.label);
      if (gotLabel !== expectedLabel && gotLabel !== expectedRaw) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Nhãn phương án đúng "${correctOpt.label}" lệch nghĩa nguồn "${sw.meaningVi}" của từ "${sw.hanzi}"`,
        });
      }
    }
    if (q.explainVi && !q.explainVi.includes(sw.hanzi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Giải thích "${q.explainVi}" không chứa từ nguồn "${sw.hanzi}"`,
      });
    }
  } else if (q.kind === 'listen-hanzi' || q.kind === 'meaning-to-hanzi' || q.kind === 'cloze-blank') {
    if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(sw.hanzi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án "${q.answer}" lệch sourceWord.hanzi "${sw.hanzi}"`,
      });
    }
    if (correctOpt && normalizeMechanicalKey(correctOpt.label) !== normalizeMechanicalKey(sw.hanzi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Nhãn đáp án đúng "${correctOpt.label}" lệch sourceWord.hanzi "${sw.hanzi}"`,
      });
    }
    if (correctOpt?.sub && sw.pinyin && normalizeExactPinyinKey(correctOpt.sub) !== normalizeExactPinyinKey(sw.pinyin)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Pinyin phương án đúng "${correctOpt.sub}" lệch sourceWord.pinyin "${sw.pinyin}" (nguy cơ lấy nhầm từ đồng âm/đa âm)`,
      });
    }
    if (q.kind === 'meaning-to-hanzi' && normalizeMechanicalKey(q.meaningVi) !== normalizeMechanicalKey(sw.meaningVi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đề nghĩa "${q.meaningVi}" lệch sourceWord.meaningVi "${sw.meaningVi}"`,
      });
    }
  } else if (q.kind === 'tone-pair') {
    const plan = computeZhSurfaceTonePlan(sw.hanzi, sw.pinyin);
    const expectedPair = plan.surfaceTones.length >= 2 ? `${plan.surfaceTones[0]}-${plan.surfaceTones[1]}` : '';
    if (expectedPair && q.answer !== expectedPair) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_context_frame_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án cặp thanh "${q.answer}" lệch thanh bề mặt thực tế "${expectedPair}" của "${sw.hanzi}" (${sw.pinyin})`,
      });
    }
  } else if (q.kind === 'tone-identify') {
    const tones = computeSurfaceTones(sw.hanzi, sw.pinyin);
    if (tones.length > 0 && q.answer !== String(tones[0])) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_context_frame_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án thanh điệu "${q.answer}" lệch thanh bề mặt "${tones[0]}" của "${sw.hanzi}" (${sw.pinyin})`,
      });
    }
  } else if (q.kind === 'translate-zh-vi' || q.kind === 'word-bank' || q.kind === 'listen-tap') {
    if (q.curriculumSentenceTier === 2 || q.curriculumSentenceTier === 3) {
      if (!q.sentenceHanzi || !q.sentenceVi) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Câu ngữ cảnh tầng ${q.curriculumSentenceTier} thiếu sentenceHanzi hoặc sentenceVi (${sw.id})`,
        });
      } else if (q.kind === 'translate-zh-vi') {
        if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(normalizeViAnswer(q.sentenceVi))) {
          out.push({
            lang: 'zh',
            layer: 'dynamic',
            code: 'answer_source_meaning_mismatch',
            ref,
            kind: q.kind,
            detail: `Đáp án dịch "${q.answer}" lệch bản dịch chuẩn của "${q.sentenceHanzi}" ("${q.sentenceVi}")`,
          });
        }
      } else if (normalizeSentenceLoose(q.answer) !== normalizeSentenceLoose(q.sentenceHanzi)) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án xếp câu "${q.answer}" lệch câu ngữ cảnh "${q.sentenceHanzi}"`,
        });
      }
      return;
    }
    const exMatch = (sw.examples ?? []).find(
      (ex) => normalizeSentenceLoose(ex.hanzi) === normalizeSentenceLoose(q.sentenceHanzi),
    );
    if (!exMatch) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_context_frame_mismatch',
        ref,
        kind: q.kind,
        detail: `Câu ngữ cảnh "${q.sentenceHanzi}" không khớp bất kỳ ví dụ nào của từ nguồn "${sw.hanzi}" (${sw.id})`,
      });
    } else if (normalizeMechanicalKey(q.sentenceVi) !== normalizeMechanicalKey(exMatch.vi)) {
      out.push({
        lang: 'zh',
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Nghĩa câu "${q.sentenceVi}" lệch bản dịch gốc "${exMatch.vi}" của câu "${exMatch.hanzi}"`,
      });
    }
    if (q.kind === 'translate-zh-vi' && exMatch) {
      if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(normalizeViAnswer(exMatch.vi))) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án dịch "${q.answer}" lệch bản dịch chuẩn của "${exMatch.hanzi}" ("${exMatch.vi}")`,
        });
      }
    } else if ((q.kind === 'word-bank' || q.kind === 'listen-tap') && exMatch) {
      if (normalizeSentenceLoose(q.answer) !== normalizeSentenceLoose(exMatch.hanzi)) {
        out.push({
          lang: 'zh',
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án xếp câu "${q.answer}" lệch câu ví dụ gốc "${exMatch.hanzi}"`,
        });
      }
    }
  }
}

export function checkLangSourceAlignment(params: {
  lang: 'en' | 'ja';
  q: LangQuestion;
  ref: string;
  wordById: Map<string, LangVocabItem>;
  out: MechanicalViolation[];
}): void {
  const { lang, q, ref, wordById, out } = params;

  // 1) Đồng âm trong câu nghe thuần
  if (q.options && q.options.length > 0) {
    checkPureListeningHomophoneCollision({
      lang,
      layer: 'dynamic',
      ref,
      kind: q.kind,
      answer: q.answer,
      options: q.options,
      out,
    });
  }

  // 2) Match-pairs khớp đúng nguồn
  if (q.pairs && q.pairs.length > 0) {
    for (const p of q.pairs) {
      const src = wordById.get(p.id);
      if (!src) continue;
      if (
        normalizeMechanicalKey(p.target) !== normalizeMechanicalKey(src.text) ||
        normalizeMechanicalKey(p.vi) !== normalizeMechanicalKey(src.meaningVi)
      ) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Cặp ghép (${p.target} = "${p.vi}") lệch từ nguồn ${src.id} (${src.text} = "${src.meaningVi}")`,
        });
      }
    }
  }

  // 3) Khung pattern-cloze khớp câu mẫu
  if (q.kind === 'pattern-cloze') {
    checkClozeFrameSubstitution({
      lang,
      layer: 'dynamic',
      ref,
      kind: q.kind,
      frame: q.targetText,
      answer: q.answer,
      expectedSentence: q.sentenceTarget,
      out,
    });
  }

  // 4) Đối chiếu trực tiếp với `sourceWord`
  const sw = q.sourceWord;
  if (!sw) return;

  const normAns = normalizeMechanicalKey(q.answer);
  const correctOpt = q.options?.find((o) => normalizeMechanicalKey(o.value) === normAns);

  if (q.kind === 'listen-meaning') {
    if (q.answer !== sw.id) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án "${q.answer}" không khớp sourceWord.id "${sw.id}"`,
      });
    }
    if (normalizeMechanicalKey(q.targetText) !== normalizeMechanicalKey(sw.text)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đề targetText "${q.targetText}" lệch sourceWord.text "${sw.text}"`,
      });
    }
    const expectedLabel = normalizeMechanicalKey(normalizeOptionGlossForChoice(sw.meaningVi));
    const expectedRaw = normalizeMechanicalKey(sw.meaningVi);
    if (correctOpt) {
      const gotLabel = normalizeMechanicalKey(correctOpt.label);
      if (gotLabel !== expectedLabel && gotLabel !== expectedRaw) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Nhãn đáp án đúng "${correctOpt.label}" lệch nghĩa nguồn "${sw.meaningVi}" của "${sw.text}"`,
        });
      }
    }
  } else if (q.kind === 'listen-target' || q.kind === 'meaning-to-target') {
    if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(sw.text)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đáp án "${q.answer}" lệch sourceWord.text "${sw.text}"`,
      });
    }
    if (correctOpt && normalizeMechanicalKey(correctOpt.label) !== normalizeMechanicalKey(sw.text)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Nhãn phương án đúng "${correctOpt.label}" lệch sourceWord.text "${sw.text}"`,
      });
    }
    if (q.kind === 'meaning-to-target' && normalizeMechanicalKey(q.meaningVi) !== normalizeMechanicalKey(sw.meaningVi)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Đề nghĩa "${q.meaningVi}" lệch sourceWord.meaningVi "${sw.meaningVi}"`,
      });
    }
  } else if (q.kind === 'listen-tap' || q.kind === 'translate-to-vi' || q.kind === 'translate-to-target') {
    if (q.curriculumSentenceTier === 2 || q.curriculumSentenceTier === 3) {
      if (!q.sentenceTarget || !q.sentenceVi) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Câu ngữ cảnh tầng ${q.curriculumSentenceTier} thiếu sentenceTarget hoặc sentenceVi (${sw.id})`,
        });
      } else if (q.kind === 'translate-to-vi') {
        if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(q.sentenceVi)) {
          out.push({
            lang,
            layer: 'dynamic',
            code: 'answer_source_meaning_mismatch',
            ref,
            kind: q.kind,
            detail: `Đáp án dịch "${q.answer}" lệch nghĩa gốc "${q.sentenceVi}"`,
          });
        }
      } else if (normalizeSentenceLoose(q.answer) !== normalizeSentenceLoose(q.sentenceTarget)) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án câu "${q.answer}" lệch câu ngữ cảnh "${q.sentenceTarget}"`,
        });
      }
      return;
    }
    const allEx = [sw.example, ...(sw.examples ?? [])].filter((e): e is NonNullable<typeof e> => Boolean(e?.target));
    const exMatch = allEx.find((ex) => normalizeSentenceLoose(ex.target) === normalizeSentenceLoose(q.sentenceTarget));
    if (!exMatch) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_context_frame_mismatch',
        ref,
        kind: q.kind,
        detail: `Câu ngữ cảnh "${q.sentenceTarget}" không khớp ví dụ nào của từ nguồn "${sw.text}" (${sw.id})`,
      });
    } else if (normalizeMechanicalKey(q.sentenceVi) !== normalizeMechanicalKey(exMatch.vi)) {
      out.push({
        lang,
        layer: 'dynamic',
        code: 'answer_source_meaning_mismatch',
        ref,
        kind: q.kind,
        detail: `Nghĩa câu "${q.sentenceVi}" lệch bản dịch gốc "${exMatch.vi}" của "${exMatch.target}"`,
      });
    }
    if (q.kind === 'translate-to-vi' && exMatch) {
      if (normalizeMechanicalKey(q.answer) !== normalizeMechanicalKey(exMatch.vi)) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_source_meaning_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án dịch "${q.answer}" lệch nghĩa gốc "${exMatch.vi}"`,
        });
      }
    } else if ((q.kind === 'listen-tap' || q.kind === 'translate-to-target') && exMatch) {
      if (normalizeSentenceLoose(q.answer) !== normalizeSentenceLoose(exMatch.target)) {
        out.push({
          lang,
          layer: 'dynamic',
          code: 'answer_context_frame_mismatch',
          ref,
          kind: q.kind,
          detail: `Đáp án câu "${q.answer}" lệch câu ví dụ gốc "${exMatch.target}"`,
        });
      }
    }
  }
}

function checkZhDynamicQuestion(
  q: DuoQuestion,
  ref: string,
  allowedIds: Set<string>,
  allowedHanzi: Set<string>,
  allowedChars: Set<string>,
  wordById: Map<string, WordItem>,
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

  // 5) Lớp 2: Khớp nghĩa/ngữ cảnh/đồng âm với từ nguồn sinh ra câu hỏi
  checkZhSourceAlignment({ q, ref, wordById, out });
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
  wordById: Map<string, LangVocabItem>,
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

  // 5) Lớp 2: Khớp nghĩa/ngữ cảnh/đồng âm với từ nguồn sinh ra câu hỏi
  checkLangSourceAlignment({ lang, q, ref, wordById, out });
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
  const curriculum = readJsonIfExists<CurriculumMeta>(path.join(repoRoot, 'content/curriculum.json'));
  const radicalsBundle = readJsonIfExists<RadicalsBundle>(path.join(repoRoot, 'content/radicals.json'));
  const zhWordsByStage: WordItem[][] = [[], [], [], []];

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
      zhWordsByStage[stage - 1] = words;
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
          const zhWordById = new Map(allowedPool.map((w) => [w.id, w]));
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
                zhWordById,
                violations,
              );
            }
          }
        }

        // Auxiliary ZH sessions: Legendary + Component + Heart Recovery (1 seed per topic)
        if (includeAuxiliary && micros.length > 0) {
          const topicWords = micros.flatMap((m) => m.words);
          const allowedIds = new Set(cumulativeZhWords.map((w) => w.id));
          const zhWordById = new Map(cumulativeZhWords.map((w) => [w.id, w]));
          const allowedHanzi = new Set(cumulativeZhWords.map((w) => w.hanzi.trim()));
          const allowedChars = new Set<string>();
          for (const w of cumulativeZhWords) {
            for (const ch of Array.from(w.hanzi)) allowedChars.add(ch);
          }

          const legQs = buildScaffoldedDuoSession({
            stage,
            topicId: topic.id,
            lessonWords: micros[0].words,
            recapWords: micros.length > 1 ? micros[micros.length - 1].words : [],
            stagePool: words,
            allowedPool: cumulativeZhWords,
            patterns: topicPatterns,
            radicalsBundle,
            isLegendary: true,
            startingLevel: 4,
            lessonIndex: 1,
            seed: 9000 + stage * 100 + topic.id * 19,
          });
          for (const q of legQs) {
            countQuestion('zh', 'dynamic');
            checkZhDynamicQuestion(
              q,
              `zh:legendary:s${stage}:t${topic.id}:${q.id}`,
              allowedIds,
              allowedHanzi,
              allowedChars,
              zhWordById,
              violations,
            );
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
              zhWordById,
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
              zhWordById,
              violations,
            );
          }
        }
      }
    }

    // Auxiliary ZH global sessions: Homophone-stress Mistake Session + Placement Test Session
    if (includeAuxiliary && cumulativeZhWords.length >= 10) {
      const allZhIds = new Set(cumulativeZhWords.map((w) => w.id));
      const allZhById = new Map(cumulativeZhWords.map((w) => [w.id, w]));
      const allZhHanzi = new Set(cumulativeZhWords.map((w) => w.hanzi.trim()));
      const allZhChars = new Set<string>();
      for (const w of cumulativeZhWords) {
        for (const ch of Array.from(w.hanzi)) allZhChars.add(ch);
      }

      // Gieo chính các cặp từ đồng âm thật trong kho (vd 他/她/它, 在/再, 做/作...) vào buildVariedMistakeSession
      const byExactPy = new Map<string, WordItem[]>();
      for (const w of cumulativeZhWords) {
        const pk = normalizeExactPinyinKey(w.pinyin);
        if (!pk) continue;
        const arr = byExactPy.get(pk) ?? [];
        arr.push(w);
        byExactPy.set(pk, arr);
      }
      const homophoneGroups = Array.from(byExactPy.values()).filter(
        (g) => new Set(g.map((w) => w.hanzi.trim())).size >= 2,
      );
      const homophoneWords = homophoneGroups.flatMap((g) => g).slice(0, 21);
      // Cũng gieo trực tiếp từng nhóm đồng âm thật (vd 他/她/它, 坐/做, 在/再) vào phiên Legendary nghe thuần
      for (let gIdx = 0; gIdx < homophoneGroups.length; gIdx++) {
        const grp = homophoneGroups[gIdx];
        const pad = cumulativeZhWords.filter((w) => !grp.some((x) => x.id === w.id)).slice(0, 4);
        const stressWords = [...grp.slice(0, 4), ...pad].slice(0, 6);
        const stressQs = buildScaffoldedDuoSession({
          stage: 1,
          topicId: grp[0].topicId ?? 1,
          lessonWords: stressWords,
          stagePool: cumulativeZhWords,
          allowedPool: [...grp, ...pad, ...cumulativeZhWords.slice(0, 12)],
          isLegendary: true,
          startingLevel: 4,
          lessonIndex: 2,
          seed: 7700 + gIdx * 13,
        });
        for (const q of stressQs) {
          countQuestion('zh', 'dynamic');
          checkZhDynamicQuestion(
            q,
            `zh:homophone-stress:g${gIdx}:${q.id}`,
            allZhIds,
            allZhHanzi,
            allZhChars,
            allZhById,
            violations,
          );
        }
      }
      for (let batch = 0; batch < homophoneWords.length; batch += 7) {
        const sub = homophoneWords.slice(batch, batch + 7);
        const mistakes: MistakeItem[] = sub.map((w) => ({
          id: w.id,
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          meaningVi: w.meaningVi,
          audio: w.audio,
          topicId: w.topicId ?? 1,
          stage: 1,
          misses: 2,
          streakCorrect: 0,
          updatedAt: '2026-12-09T00:00:00.000Z',
        }));
        const mQs = buildVariedMistakeSession(mistakes, cumulativeZhWords, cumulativeZhWords, 401 + batch);
        for (const q of mQs) {
          countQuestion('zh', 'dynamic');
          checkZhDynamicQuestion(
            q,
            `zh:mistake-homophone:b${batch}:${q.id}`,
            allZhIds,
            allZhHanzi,
            allZhChars,
            allZhById,
            violations,
          );
        }
      }

      if (zhWordsByStage.every((arr) => arr.length > 0)) {
        const place = buildPlacementTestSession(
          [zhWordsByStage[0], zhWordsByStage[1], zhWordsByStage[2], zhWordsByStage[3]],
          curriculum,
        );
        for (const q of place.questions) {
          countQuestion('zh', 'dynamic');
          checkZhDynamicQuestion(
            q,
            `zh:placement:${q.id}`,
            allZhIds,
            allZhHanzi,
            allZhChars,
            allZhById,
            violations,
          );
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
        const langWordById = new Map(allowedPool.map((w) => [w.id, w]));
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
              langWordById,
              cumulativeGrammarText,
              grammarSlotTracker,
              violations,
            );
          }
        }
      }

      if (includeAuxiliary && cumulativeLangWords.length >= 4) {
        const allowedIds = new Set(cumulativeLangWords.map((w) => w.id));
        const langWordById = new Map(cumulativeLangWords.map((w) => [w.id, w]));
        const allowedTexts = new Set(cumulativeLangWords.map((w) => normalizeMechanicalKey(w.text)));
        for (const w of cumulativeLangWords) {
          if (w.reading) allowedTexts.add(normalizeMechanicalKey(w.reading));
        }

        const legQs = buildLangLessonSession({
          lang,
          unit,
          stepIndex: 1,
          allCourseWords,
          extraStageWords: extra,
          allowedPool: cumulativeLangWords,
          isLegendary: true,
          startingLevel: 4,
          seed: 8800 + unit.id * 43,
        });
        for (const q of legQs) {
          countQuestion(lang, 'dynamic');
          checkLangDynamicQuestion(
            lang,
            q,
            `${lang}:legendary:u${unit.id}:${q.id}`,
            allowedIds,
            allowedTexts,
            langWordById,
            cumulativeGrammarText,
            grammarSlotTracker,
            violations,
          );
        }

        const healQs = buildLangHeartRecoverySession(course, cumulativeLangWords, unit.id * 53 + 11);
        for (const q of healQs) {
          countQuestion(lang, 'dynamic');
          checkLangDynamicQuestion(
            lang,
            q,
            `${lang}:heal:u${unit.id}:${q.id}`,
            allowedIds,
            allowedTexts,
            langWordById,
            cumulativeGrammarText,
            grammarSlotTracker,
            violations,
          );
        }
      }
    }
    byLang[lang].grammarSlotNotStandaloneVocab = grammarSlotTracker.count;
    byLang[lang].grammarSlotPatternIds = Array.from(grammarSlotTracker.patternIds).sort();

    // Auxiliary EN/JA Placement Test + Homophone-Group Stress Session
    if (includeAuxiliary) {
      const allLangIds = new Set(allCourseWords.map((w) => w.id));
      const allLangById = new Map(allCourseWords.map((w) => [w.id, w]));
      const allLangTexts = new Set(allCourseWords.map((w) => normalizeMechanicalKey(w.text)));
      for (const w of allCourseWords) {
        if (w.reading) allLangTexts.add(normalizeMechanicalKey(w.reading));
      }
      const fullGrammarText = normalizeMechanicalKey(grammarChunks.join(' '));
      const placeQs = buildLangPlacementSession(course);
      for (const q of placeQs) {
        countQuestion(lang, 'dynamic');
        checkLangDynamicQuestion(
          lang,
          q,
          `${lang}:placement:${q.id}`,
          allLangIds,
          allLangTexts,
          allLangById,
          fullGrammarText,
          grammarSlotTracker,
          violations,
        );
      }

      // Gieo trực tiếp toàn bộ cặp đồng âm thật EN (vd sore/soar) & JA (vd 熱い/厚い, 橋/はし, 切る/着る) vào phiên Legendary
      const bySound = new Map<string, LangVocabItem[]>();
      for (const w of allCourseWords) {
        const sk = normalizeMechanicalKey(lang === 'ja' ? (w.reading || w.phonetic) : w.phonetic);
        if (!sk) continue;
        const arr = bySound.get(sk) ?? [];
        arr.push(w);
        bySound.set(sk, arr);
      }
      const langHomos = Array.from(bySound.values()).filter(
        (g) => new Set(g.map((w) => normalizeMechanicalKey(w.text))).size >= 2,
      );
      langHomos.forEach((grp, gIdx) => {
        const pad = allCourseWords.filter((w) => !grp.some((x) => x.id === w.id)).slice(0, 6);
        const syntheticUnit = { ...course.units[0], words: [...grp.slice(0, 4), ...pad].slice(0, 6) };
        const stressQs = buildLangLessonSession({
          lang,
          unit: syntheticUnit,
          stepIndex: 1,
          allCourseWords,
          allowedPool: [...grp, ...pad],
          isLegendary: true,
          startingLevel: 4,
          seed: 6600 + gIdx * 17,
        });
        for (const q of stressQs) {
          countQuestion(lang, 'dynamic');
          checkLangDynamicQuestion(
            lang,
            q,
            `${lang}:homophone-stress:g${gIdx}:${q.id}`,
            allLangIds,
            allLangTexts,
            allLangById,
            fullGrammarText,
            grammarSlotTracker,
            violations,
          );
        }
      });
    }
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
        const stageWords = loadWords(path.join(repoRoot, `${cfg.baseRel}/stage-${st}/words.json`));
        const stageWordsByHanzi = new Map<string, WordItem[]>();
        for (const w of stageWords) {
          const hk = w.hanzi.trim();
          const arr = stageWordsByHanzi.get(hk) ?? [];
          arr.push(w);
          stageWordsByHanzi.set(hk, arr);
        }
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
              checkPureListeningHomophoneCollision({
                lang: 'zh',
                layer: 'static',
                ref,
                kind: ex.kind,
                answer: ex.answer,
                options: ex.options.map((o) => ({ label: o.label, sub: o.sub, value: o.value })),
                out: violations,
              });
              // Kiểm đối chiếu nguồn cho bài tập tĩnh có hanziPrompt trùng từ trong stageWords
              if (ex.hanziPrompt) {
                const matched = stageWordsByHanzi.get(ex.hanziPrompt.trim());
                if (matched && matched.length === 1) {
                  const src = matched[0];
                  if (ex.pinyinPrompt && normalizeExactPinyinKey(ex.pinyinPrompt) !== normalizeExactPinyinKey(src.pinyin)) {
                    violations.push({
                      lang: 'zh',
                      layer: 'static',
                      code: 'answer_source_meaning_mismatch',
                      ref,
                      kind: ex.kind,
                      detail: `Bài tĩnh hanziPrompt="${ex.hanziPrompt}" có pinyinPrompt="${ex.pinyinPrompt}" lệch từ nguồn "${src.pinyin}"`,
                    });
                  }
                  const cOpt = ex.options.find((o) => normalizeMechanicalKey(o.value) === normalizeMechanicalKey(ex.answer));
                  if (cOpt) {
                    const lbl = normalizeMechanicalKey(cOpt.label);
                    const mean = normalizeMechanicalKey(src.meaningVi);
                    const isViGloss =
                      !/[\u4e00-\u9fff]/.test(lbl) && !/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ\s]+$/i.test(lbl);
                    if (isViGloss && mean) {
                      const toks = mean.split(/[\s/,;()]+/).filter((t) => t.length >= 2);
                      const hasOverlap = toks.some((t) => lbl.includes(t)) || lbl.includes(mean) || mean.includes(lbl);
                      if (!hasOverlap) {
                        violations.push({
                          lang: 'zh',
                          layer: 'static',
                          code: 'answer_source_meaning_mismatch',
                          ref,
                          kind: ex.kind,
                          detail: `Bài tĩnh "${ex.hanziPrompt}" có đáp án nghĩa "${cOpt.label}" lệch nghĩa nguồn "${src.meaningVi}"`,
                        });
                      }
                    }
                  }
                }
              }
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
              checkClozeFrameSubstitution({
                lang: 'zh',
                layer: 'static',
                ref,
                kind: 'pattern-cloze',
                frame: pat.frame,
                answer: pat.slots.answerHanzi,
                expectedSentence: pat.exampleHanzi,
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
          const patRef = `${lang}:static:pat:u${unit.id}:${pat.id}`;
          checkOptionsIntegrity({
            lang,
            layer: 'static',
            ref: patRef,
            kind: 'pattern-cloze',
            answer: pat.answer,
            options: pat.choices.map((c) => ({ label: c.text, value: c.text })),
            out: violations,
          });
          checkClozeFrameSubstitution({
            lang,
            layer: 'static',
            ref: patRef,
            kind: 'pattern-cloze',
            frame: pat.frame,
            answer: pat.answer,
            expectedSentence: pat.exampleTarget,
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
