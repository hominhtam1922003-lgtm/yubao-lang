/**
 * Lõi Sư Phạm Đa Ngôn Ngữ (`langCourseEngine.ts`) — Lazy Dynamic Import từng ngôn ngữ!
 * - Trường Hoa Ngữ tải 0 byte dữ liệu Anh/Nhật; Trường Anh tải 0 byte dữ liệu Nhật và ngược lại.
 * - Hỗ trợ đầy đủ 8 dạng bài: listen-meaning, listen-target, match-pairs, pattern-cloze,
 *   listen-tap (nghe câu xếp thẻ), translate-to-vi, translate-to-target, quick-speak.
 * - Tích hợp Smart Mistake Coach Việt→Anh / Việt→Nhật & Ôn 5 câu hồi Tim.
 */

import type { LangCode, LangCourseBundle, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import { shuffleWithSeed } from '../utils/shuffle';
import { fetchSealedContentResult, recordContentFallback } from './contentVault';
import {
  computeDistractorBalanceScore,
  normalizeOptionGlossForChoice,
  selectRotatedTopWindow,
} from './distractorBalance';
import {
  analyzeLangDistractorRelation,
  detectSenseOverlap,
  inferPrebakedLangOptionDiag,
  type DistractorRelationInfo,
  type DistractorRelationTag,
} from './distractorDiagnostics';
import {
  loadLangProgress,
  markLangChestClaimed,
  markLangLegendaryDone,
  markLangStepDone,
  markLangSymbolMastered,
  recordLangMistake,
  resolveLangMistake,
  saveLangMatchBest,
  type LangProgressStore,
} from './langProgressStore';
import { buildNearSynonymCoachTip, langWordToNearSynonymUnit } from './nearSynonymEngine';
import { areEnWordsSameConcept } from './enConceptCrossRef';
import {
  buildTaughtLexicon,
  buildTaughtViDistractors,
  buildUnitGrammarLexiconText,
  expandJapaneseInflections,
  selectOrComposeCurriculumSentence,
  validateSentenceAgainstTaught,
} from './sentenceCurriculumGate';
import { gradeVietnameseTranslation, levenshtein } from './translationGrader';

export {
  loadLangProgress,
  markLangChestClaimed,
  markLangLegendaryDone,
  markLangStepDone,
  markLangSymbolMastered,
  recordLangMistake,
  resolveLangMistake,
  saveLangMatchBest,
  type LangProgressStore,
};

const courseCache = new Map<LangCode, LangCourseBundle>();
const stageWordsCache = new Map<string, LangVocabItem[]>();

export async function loadLangCourse(lang: LangCode): Promise<LangCourseBundle> {
  const cached = courseCache.get(lang);
  if (cached) return cached;
  const bundle =
    lang === 'en'
      ? (await import('../data/lang/englishCourse')).ENGLISH_COURSE
      : (await import('../data/lang/japaneseCourse')).JAPANESE_COURSE;
  courseCache.set(lang, bundle);
  return bundle;
}

export async function loadLangStageWords(lang: LangCode, stage: 1 | 2 | 3 | 4): Promise<LangVocabItem[]> {
  const key = `${lang}:${stage}`;
  const cached = stageWordsCache.get(key);
  if (cached) return cached;
  const relPath = `content/${lang}/stage-${stage}/words.json`;
  try {
    const res = await fetchSealedContentResult<LangVocabItem[] | { words?: LangVocabItem[] }>(relPath);
    if (res.status === 'error') {
      recordContentFallback('langCourseEngine:loadLangStageWords', relPath, res);
      return [];
    }
    const raw = res.data;
    const list: LangVocabItem[] = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.words)
        ? raw.words
        : [];
    stageWordsCache.set(key, list);
    return list;
  } catch (err) {
    recordContentFallback('langCourseEngine:loadLangStageWords', relPath, err);
    return [];
  }
}

export function mergeUnitWords(unit: LangUnit, stageExtra: LangVocabItem[] = []): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  const seen = new Set<string>();
  for (const w of unit.words) {
    const k = w.text.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(w);
    }
  }
  for (const w of stageExtra) {
    if (w.unitId !== unit.id) continue;
    const k = w.text.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(w);
    }
  }
  return out;
}

export type LangMicroGroupKey = 'core' | 'dialogue' | 'expand';

export interface LangMicroLesson {
  stepIndex: number; // 1..N
  labelVi: string;
  groupKey: LangMicroGroupKey;
  groupTitleVi: string;
  words: LangVocabItem[];
}

export interface LangMicroGroup {
  key: LangMicroGroupKey;
  titleVi: string;
  lessons: LangMicroLesson[];
}

const PRESCHOOL_PRIORITY_WORDS: Readonly<Record<string, readonly string[]>> = {
  'ja:2': ['りんご', 'みかん', 'バナナ', '果物', 'いちご', 'ぶどう', 'スイカ', '水', '牛乳', 'パン', 'ごはん', '卵', '魚', '肉', '野菜', 'ケーキ'],
  'ja:3': ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '本', 'ペン', '鉛筆', 'かばん', '時計', '机', 'いす'],
  'en:2': ['apple', 'banana', 'orange', 'fruit', 'water', 'milk', 'bread', 'egg', 'cake', 'chicken', 'fish', 'rice', 'cheese', 'butter', 'tomato'],
  'en:4': ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'red', 'blue', 'green', 'yellow', 'white', 'black', 'pink', 'purple', 'brown', 'color'],
};

const langMicroLessonsMemo = new WeakMap<LangUnit, Map<string, LangMicroLesson[]>>();

export function buildLangMicroLessons(
  unit: LangUnit,
  stageExtra: LangVocabItem[] = [],
  lang?: LangCode,
  opts?: { ageBand?: string },
): LangMicroLesson[] {
  const key = `${stageExtra.length}:${stageExtra[0]?.id ?? ''}:${lang ?? ''}:${opts?.ageBand ?? ''}`;
  let byKey = langMicroLessonsMemo.get(unit);
  const hit = byKey?.get(key);
  if (hit) return hit;
  const computed = buildLangMicroLessonsUncached(unit, stageExtra, lang, opts);
  if (!byKey) {
    byKey = new Map();
    langMicroLessonsMemo.set(unit, byKey);
  }
  byKey.set(key, computed);
  return computed;
}

function buildLangMicroLessonsUncached(
  unit: LangUnit,
  stageExtra: LangVocabItem[] = [],
  lang?: LangCode,
  opts?: { ageBand?: string },
): LangMicroLesson[] {
  const merged = mergeUnitWords(unit, stageExtra);
  const isPreschool = opts?.ageBand === '4-6';
  const priorityList = isPreschool && lang ? PRESCHOOL_PRIORITY_WORDS[`${lang}:${unit.id}`] : undefined;
  // Cấp 1: sắp từ cốt lõi tăng dần độ dễ chuẩn sư phạm (và với 4–6 tuổi B2: ưu tiên đúng từ chủ đề Trái cây / Số đếm 1–10 lên Bài 1!)
  const coreCount = unit.words.length;
  let words: LangVocabItem[];
  const sortLangByLadder = (list: LangVocabItem[]): LangVocabItem[] =>
    [...list].sort((a, b) => {
      if (lang === 'ja') {
        const aKanji = (a.text.match(/[\u4E00-\u9FFF]/g) ?? []).length;
        const bKanji = (b.text.match(/[\u4E00-\u9FFF]/g) ?? []).length;
        if (aKanji !== bKanji) return aKanji - bKanji;
        return a.text.length - b.text.length;
      }
      const wa = a.text.trim().split(/\s+/).length;
      const wb = b.text.trim().split(/\s+/).length;
      if (wa !== wb) return wa - wb;
      return a.text.length - b.text.length;
    });
  if (priorityList && priorityList.length > 0) {
    const rankMap = new Map(priorityList.map((t, i) => [t.toLowerCase(), i]));
    words = [...merged].sort((a, b) => {
      const ra = rankMap.get(a.text.trim().toLowerCase()) ?? 999;
      const rb = rankMap.get(b.text.trim().toLowerCase()) ?? 999;
      if (ra !== rb) return ra - rb;
      return 0;
    });
  } else if (coreCount > 1) {
    words = [...sortLangByLadder(merged.slice(0, coreCount)), ...sortLangByLadder(merged.slice(coreCount))];
  } else {
    words = sortLangByLadder(merged);
  }
  if (words.length === 0) return [];
  const maxPerLesson = isPreschool ? 3 : 6;
  const numChunks = words.length <= maxPerLesson ? 1 : Math.ceil(words.length / maxPerLesson);
  const expandTitle = 'Mở rộng từ vựng';
  const out: LangMicroLesson[] = [];
  for (let i = 0; i < numChunks; i++) {
    const start = Math.floor((i * words.length) / numChunks);
    const end = Math.floor(((i + 1) * words.length) / numChunks);
    const slice = words.slice(start, end);
    if (slice.length > 0) {
      let groupKey: LangMicroGroupKey = 'core';
      let groupTitleVi = 'Từ vựng cốt lõi';
      if (numChunks >= 3) {
        const c1 = Math.ceil(numChunks / 3);
        const c2 = Math.ceil((numChunks * 2) / 3);
        if (i >= c2) {
          groupKey = 'expand';
          groupTitleVi = expandTitle;
        } else if (i >= c1) {
          groupKey = 'dialogue';
          groupTitleVi = 'Giao tiếp ứng dụng';
        }
      }
      out.push({
        stepIndex: out.length + 1,
        labelVi: `Phần ${out.length + 1}`,
        groupKey,
        groupTitleVi,
        words: slice,
      });
    }
  }
  return out;
}

export function groupLangMicroLessons(micros: LangMicroLesson[]): LangMicroGroup[] {
  const order: LangMicroGroupKey[] = ['core', 'dialogue', 'expand'];
  const out: LangMicroGroup[] = [];
  for (const key of order) {
    const lessons = micros.filter((m) => m.groupKey === key);
    if (lessons.length > 0) {
      out.push({ key, titleVi: lessons[0].groupTitleVi, lessons });
    }
  }
  return out;
}

export type LangQuestionKind =
  | 'listen-meaning'
  | 'meaning-to-target'
  | 'listen-target'
  | 'listen-tap'
  | 'match-pairs'
  | 'pattern-cloze'
  | 'translate-to-vi'
  | 'translate-to-target'
  | 'quick-speak';

export interface LangOption {
  label: string;
  sub?: string;
  value: string;
  diagTag?: DistractorRelationTag;
  relationTags?: DistractorRelationTag[];
  diagDetail?: string;
  untaught?: boolean;
}

export interface ScoredLangDistractor extends LangVocabItem {
  relation: DistractorRelationInfo;
}

export interface LangQuestion {
  id: string;
  kind: LangQuestionKind;
  badge: string;
  promptVi: string;
  targetText?: string;
  reading?: string;
  phonetic?: string;
  hanViet?: string;
  meaningVi?: string;
  sentenceTarget?: string;
  sentenceReading?: string;
  sentenceVi?: string;
  options?: LangOption[];
  pairs?: { id: string; target: string; reading?: string; phonetic?: string; vi: string }[];
  bankTiles?: string[];
  /** Bản đồ phiên âm chính tắc từ kho học liệu cho từng thẻ `bankTiles` (IPA chuẩn Anh-Mỹ cho EN · Kana·Romaji cho JA — hỗ trợ `UAT-BUG-004`). */
  bankTilePhonetics?: Record<string, string>;
  answer: string;
  explainVi: string;
  coachTipVi?: string;
  sourceWord?: LangVocabItem;
  hideHintsBeforeAnswer?: boolean;
  stageLevel?: number;
  isRetry?: boolean;
  /** Cờ true nếu đây là lượt ôn lại sau khi người học đã xem đáp án ở nấc 3 (YL-005). */
  seenAnswer?: boolean;
  /** Cờ true nếu câu này được tiêm trực tiếp từ hàng đợi thẻ FSRS đến hạn (YL-050). */
  isFsrsDue?: boolean;
  hasUntaughtDistractor?: boolean;
  /** Tầng nguồn câu trong `selectOrComposeCurriculumSentence` (1 = ví dụ gốc của sourceWord, 2/3 = câu đã học của unit hoặc câu tự ghép). */
  curriculumSentenceTier?: 1 | 2 | 3;
}

function normalizeEn(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\bi'd\b/g, 'i would')
    .replace(/\bi've\b/g, 'i have')
    .replace(/\bi'll\b/g, 'i will')
    .replace(/\byou're\b/g, 'you are')
    .replace(/\byou've\b/g, 'you have')
    .replace(/\byou'll\b/g, 'you will')
    .replace(/\bwe're\b/g, 'we are')
    .replace(/\bwe've\b/g, 'we have')
    .replace(/\bwe'll\b/g, 'we will')
    .replace(/\bthey're\b/g, 'they are')
    .replace(/\bthey've\b/g, 'they have')
    .replace(/\bthey'll\b/g, 'they will')
    .replace(/\bhe's\b/g, 'he is')
    .replace(/\bshe's\b/g, 'she is')
    .replace(/\bit's\b/g, 'it is')
    .replace(/\bthat's\b/g, 'that is')
    .replace(/\bthere's\b/g, 'there is')
    .replace(/\bwhat's\b/g, 'what is')
    .replace(/\bwho's\b/g, 'who is')
    .replace(/\bdon't\b/g, 'do not')
    .replace(/\bdoesn't\b/g, 'does not')
    .replace(/\bdidn't\b/g, 'did not')
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bcannot\b/g, 'can not')
    .replace(/\bcouldn't\b/g, 'could not')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bwouldn't\b/g, 'would not')
    .replace(/\bshouldn't\b/g, 'should not')
    .replace(/\bisn't\b/g, 'is not')
    .replace(/\baren't\b/g, 'are not')
    .replace(/\bwasn't\b/g, 'was not')
    .replace(/\bweren't\b/g, 'were not')
    .replace(/\bhaven't\b/g, 'have not')
    .replace(/\bhasn't\b/g, 'has not')
    .replace(/\bhadn't\b/g, 'had not')
    .replace(/\blet's\b/g, 'let us')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeJa(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ō/g, 'ou')
    .replace(/ū/g, 'uu')
    .replace(/ā/g, 'aa')
    .replace(/ē/g, 'ee')
    .replace(/ī/g, 'ii')
    .replace(/[。、！？「」『』・.,!?\u3000\s]/g, '')
    .trim();
}

const EN_SOFT_NUMBER_WORDS: Record<string, string> = {
  '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four',
  '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine',
  '10': 'ten', '11': 'eleven', '12': 'twelve', '13': 'thirteen', '14': 'fourteen',
  '15': 'fifteen', '16': 'sixteen', '17': 'seventeen', '18': 'eighteen', '19': 'nineteen', '20': 'twenty',
};

const EN_SOFT_SYNONYM_RULES: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:hi|hey)\b/g, 'hello'],
  [/\b(?:bye bye|bye)\b/g, 'goodbye'],
  [/\bthanks\b/g, 'thank you'],
  [/\b(?:ok|alright)\b/g, 'okay'],
  [/\b(?:mom|mum)\b/g, 'mother'],
  [/\bdad\b/g, 'father'],
  [/\btv\b/g, 'television'],
  [/\bphone\b/g, 'telephone'],
  [/\bfilm\b/g, 'movie'],
  [/\bshop\b/g, 'store'],
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bhave got\b/g, 'have'],
  [/\b(?:lots of|a lot of)\b/g, 'a lot of'],
  [/\bplease\b/g, 'please'],
];

function canonicalSoftEn(raw: string): string {
  let out = normalizeEn(raw);
  out = out.replace(/\b(\d{1,2})\b/g, (m) => EN_SOFT_NUMBER_WORDS[m] ?? m);
  for (const [re, rep] of EN_SOFT_SYNONYM_RULES) {
    out = out.replace(re, rep);
  }
  return out.replace(/\s+/g, ' ').trim();
}

function expandEnExpectedVariants(expectedTarget: string): string[] {
  const base = expectedTarget.normalize('NFC').trim();
  const out = new Set<string>([base]);
  const noParen = base.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (noParen) out.add(noParen);
  for (const src of [base, noParen]) {
    if (src.includes('/')) {
      for (const part of src.split('/')) {
        const clean = part.trim();
        if (clean) out.add(clean);
      }
    }
  }
  return Array.from(out);
}

const EN_CRITICAL_WORDS = new Set(['not', 'no', 'never', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of']);

const JA_EQUIV_KANJI_KANA_PAIRS: ReadonlyArray<[string, string]> = [
  ['私', 'わたし'], ['僕', 'ぼく'], ['貴方', 'あなた'], ['人', 'ひと'], ['日本', 'にほん'], ['日本語', 'にほんご'],
  ['水', 'みず'], ['本', 'ほん'], ['今', 'いま'], ['今日', 'きょう'], ['明日', 'あした'], ['昨日', 'きのう'],
  ['毎日', 'まいにち'], ['友達', 'ともだち'], ['元気', 'げんき'], ['名前', 'なまえ'], ['先生', 'せんせい'],
  ['学生', 'がくせい'], ['学校', 'がっこう'], ['食べる', 'たべる'], ['食べます', 'たべます'], ['飲む', 'のむ'],
  ['飲みます', 'のみます'], ['行く', 'いく'], ['行きます', 'いきます'], ['見る', 'みる'], ['見ます', 'みます'],
  ['好き', 'すき'], ['大きい', 'おおきい'], ['小さい', 'ちいさい'], ['新しい', 'あたらしい'], ['古い', 'ふるい'],
  ['家', 'いえ'], ['部屋', 'へや'], ['犬', 'いぬ'], ['猫', 'ねこ'], ['魚', 'さかな'], ['肉', 'にく'],
  ['野菜', 'やさい'], ['果物', 'くだもの'], ['卵', 'たまご'], ['お茶', 'おちゃ'], ['時間', 'じかん'],
  ['天気', 'てんき'], ['雨', 'あめ'], ['山', 'やま'], ['川', 'かわ'], ['花', 'はな'], ['車', 'くるま'],
  ['電車', 'でんしゃ'], ['駅', 'えき'], ['大丈夫', 'だいじょうぶ'], ['美味しい', 'おいしい'], ['有難う', 'ありがとう'],
];

const JA_EQUIV_SORTED: ReadonlyArray<[string, string]> = [...JA_EQUIV_KANJI_KANA_PAIRS].sort(
  (a, b) => b[0].length - a[0].length,
);

function canonicalJaKanaForm(raw: string): string {
  let out = normalizeJa(raw);
  for (const [kanji, kana] of JA_EQUIV_SORTED) {
    if (out.includes(kanji)) out = out.split(kanji).join(kana);
  }
  return out;
}

export function gradeLangTargetAnswer(
  lang: LangCode,
  userRaw: string,
  expectedTarget: string,
  expectedReading?: string,
  expectedRomaji?: string,
  acceptedVariants?: readonly string[],
): { ok: boolean; note?: string } {
  if (lang === 'en') {
    const u = normalizeEn(userRaw);
    if (!u) return { ok: false };
    const cu = canonicalSoftEn(userRaw);
    const variants = [...expandEnExpectedVariants(expectedTarget), ...(acceptedVariants ?? [])];
    for (const v of variants) {
      const e = normalizeEn(v);
      if (!e) continue;
      if (u === e) return { ok: true };
      const ce = canonicalSoftEn(v);
      if (cu === ce) return { ok: true };
    }
    // Dung sai gõ phím mềm (1 ký tự cho >= 8 ký tự; tối đa 2 ký tự cho >= 18 ký tự), bảo vệ từ khóa phủ định/giới từ
    for (const v of variants) {
      const ce = canonicalSoftEn(v);
      const uWords = cu.split(' ').filter(Boolean);
      const eWords = ce.split(' ').filter(Boolean);
      if (ce.length >= 8 && uWords.length === eWords.length) {
        const maxDist = ce.length >= 18 ? 2 : 1;
        if (levenshtein(cu, ce) <= maxDist) {
          const hasCriticalMismatch = eWords.some(
            (ew, idx) => (EN_CRITICAL_WORDS.has(ew) || EN_CRITICAL_WORDS.has(uWords[idx])) && ew !== uWords[idx],
          );
          if (!hasCriticalMismatch) {
            return { ok: true, note: `Gần chuẩn tuyệt đối (chú ý chính tả: "${expectedTarget}").` };
          }
        }
      }
    }
    return { ok: false };
  }

  const u = normalizeJa(userRaw);
  if (!u) return { ok: false };
  const rawCands = [expectedTarget, expectedReading, expectedRomaji, ...(acceptedVariants ?? [])].filter(
    (x): x is string => Boolean(x),
  );
  const exactCands = rawCands.map(normalizeJa);
  if (exactCands.some((c) => c === u)) return { ok: true };

  // B4: Chấp nhận tương đương Kanji ↔ Hiragana hợp lệ (vd 私は学生です ↔ わたしは学生です ↔ わたしはがくせいです)
  const uCanon = canonicalJaKanaForm(userRaw);
  const canonCands = rawCands.map(canonicalJaKanaForm).filter(Boolean);
  if (uCanon && canonCands.some((c) => c === uCanon)) {
    return { ok: true, note: `Đúng! Cách viết chuẩn trong bài: "${expectedTarget}".` };
  }

  // Chỉ châm chước sai 1 ký tự trên Romaji thuần Latin (>= 8 ký tự) — TUYỆT ĐỐI không bỏ qua lỗi sai trợ từ/Kanji tiếng Nhật!
  if (/^[a-z0-9'-]+$/.test(u) && expectedRomaji) {
    const normRomaji = normalizeJa(expectedRomaji);
    if (normRomaji.length >= 8 && levenshtein(u, normRomaji) <= 1) {
      return { ok: true, note: `Chuẩn xác (chú ý nhẹ Romaji: "${expectedRomaji}").` };
    }
  }
  return { ok: false };
}

export function gradeLangViAnswer(userRaw: string, expectedVi: string): { ok: boolean; typoNotice?: string } {
  return gradeVietnameseTranslation(userRaw, expectedVi);
}

/**
 * Smart Mistake Coach chuyên biệt cho người Việt học Anh & Nhật:
 * Tự động phát hiện lỗi ngữ pháp điển hình của người Việt khi gõ/chọn sai.
 */
export function buildLangMistakeCoach(opts: {
  lang: LangCode;
  userRaw?: string;
  expectedTarget?: string;
  targetWord?: LangVocabItem;
  confusedWord?: LangVocabItem;
  fallbackTip?: string;
}): string | undefined {
  const { lang, userRaw = '', expectedTarget = '', targetWord, confusedWord, fallbackTip } = opts;
  if (targetWord && confusedWord && targetWord.id !== confusedWord.id) {
    const contrastTip = buildNearSynonymCoachTip(
      lang,
      langWordToNearSynonymUnit(targetWord),
      langWordToNearSynonymUnit(confusedWord),
    );
    if (contrastTip) return contrastTip;
  }
  if (lang === 'en' && userRaw && expectedTarget) {
    const u = userRaw.toLowerCase();
    const e = expectedTarget.toLowerCase();
    if (/\bdespite of\b/.test(u)) {
      return 'Bẫy Việt→Anh: Sau "Despite" KHÔNG có "of" (nói "Despite the rain", không nói "Despite of").';
    }
    if (/\blook forward to (see|hear|meet)\b/.test(u)) {
      return 'Bẫy Việt→Anh: Cụm "look forward to" luôn đi với V-ing ("looking forward to seeing/hearing").';
    }
    if (/\bnext the\b/.test(u) && e.includes('next to')) {
      return 'Bẫy giới từ: "Bên cạnh" là "next to" (không bỏ chữ "to").';
    }
    if ((e.includes(' is ') || e.includes(' am ') || e.includes(' are ')) && !/\b(am|is|are|'m|'s|'re)\b/.test(u)) {
      return 'Bẫy Việt→Anh: Tiếng Anh BẮT BUỘC có động từ to-be (am/is/are) trước tính từ hoặc danh từ.';
    }
  }
  if (lang === 'ja' && userRaw && expectedTarget) {
    if (expectedTarget.includes('が好き') && userRaw.includes('を好き')) {
      return 'Bẫy trợ từ tiếng Nhật: Trước 好き (thích) luôn dùng trợ từ が (〜が好きです), không dùng を.';
    }
    if (expectedTarget.includes('きれいな') && userRaw.includes('きれい') && !userRaw.includes('きれいな')) {
      return 'Bẫy kinh điển: きれい là Tính từ đuôi な (không phải い), nên trước danh từ phải thêm な (きれいな花).';
    }
    if (expectedTarget.includes('で') && userRaw.includes('に') && !expectedTarget.includes('に')) {
      return 'Phân biệt trợ từ: Phương tiện đi lại & nơi diễn ra hành động dùng で (電車で行きます / 図書館で読みます).';
    }
  }
  return fallbackTip;
}

const JA_FIXED_LEXICON: string[] = [
  'よろしくお願いします',
  'よろしくおねがいします',
  'おはようございます',
  'ありがとうございます',
  'ごちそうさまでした',
  'はじめまして',
  'いただきます',
  'お疲れ様です',
  'こんにちは',
  'こんばんは',
  'すみません',
  'さようなら',
  'ありがとう',
  'おはよう',
  'よろしく',
  'ベトナム人',
  '大学生',
  '小学生',
  '中学生',
  '高校生',
  '留学生',
  'わたしたち',
  'わたし',
  'あなた',
  'お元気',
  'お名前',
  'ました',
  'ません',
  'でした',
  'ですか',
  'ますか',
  'ください',
  'ています',
  'ていました',
  'たいです',
  'ましょう',
  'でしょう',
  'です',
  'ます',
  'から',
  'まで',
  'より',
  'けれど',
  'でも',
  'そして',
  'だから',
  'とても',
  'どこ',
  'いつ',
  'だれ',
  'なに',
  'なん',
  'これ',
  'それ',
  'あれ',
  'ここ',
  'そこ',
  'あそこ',
  'はい',
  'いいえ',
  'また',
  'あります',
  'ありません',
  'ありました',
  'ありませんでした',
  'ありますか',
  'います',
  'いません',
  'いました',
  'おります',
  'さん',
];

const JA_SINGLE_PARTICLES = new Set(['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ']);
const JA_CLAUSE_ENDINGS = ['ていました', 'ています', 'ください', 'たいです', 'ましょう', 'でしょう', 'ました', 'ません', 'でした', 'ですか', 'ますか', 'です', 'ます'];

const jaDictByFirstCharCache = new WeakMap<LangVocabItem[], Map<string, string[]>>();

function getJaDictByFirstChar(vocabPool: LangVocabItem[]): Map<string, string[]> {
  const cached = jaDictByFirstCharCache.get(vocabPool);
  if (cached) return cached;
  const dictSet = new Set<string>(JA_FIXED_LEXICON);
  const inflectedForms = new Set<string>();
  for (const w of vocabPool) {
    const t = w.text.trim();
    if (t) expandJapaneseInflections(t, inflectedForms);
    const r = (w.reading ?? '').trim();
    if (r) expandJapaneseInflections(r, inflectedForms);
  }
  for (const f of inflectedForms) {
    if (f.length >= 2 || /^[\u4E00-\u9FFF]$/.test(f)) dictSet.add(f);
  }
  const byFirst = new Map<string, string[]>();
  for (const w of dictSet) {
    const ch = w[0];
    const bucket = byFirst.get(ch);
    if (bucket) bucket.push(w);
    else byFirst.set(ch, [w]);
  }
  for (const bucket of byFirst.values()) {
    bucket.sort((a, b) => b.length - a.length);
  }
  jaDictByFirstCharCache.set(vocabPool, byFirst);
  return byFirst;
}

/**
 * Trích bản đồ phiên âm từ kho học liệu chính tắc cho từng thẻ `bankTiles` của EN/JA
 * (hỗ trợ Tab B cho `listen-tap` / `translate-to-target` — dùng đúng IPA chuẩn Anh-Mỹ cho EN và Kana·Romaji cho JA).
 */
export function buildLangBankTilePhonetics(
  lang: LangCode,
  tiles: readonly string[],
  vocabPool: readonly LangVocabItem[],
): Record<string, string> {
  const out: Record<string, string> = {};
  const byKey = new Map<string, LangVocabItem>();
  for (const w of vocabPool) {
    const raw = w.text.trim();
    if (!raw) continue;
    const key = lang === 'en' ? raw.toLowerCase() : raw;
    if (!byKey.has(key)) byKey.set(key, w);
  }
  for (const tile of tiles) {
    const trimmed = tile.trim();
    if (!trimmed || out[tile]) continue;
    const key = lang === 'en' ? trimmed.replace(/[.,!?;:"“”()]+/g, '').toLowerCase() : trimmed;
    const hit = byKey.get(key);
    if (!hit) continue;
    const formatted = lang === 'en' ? (hit.phonetic || hit.reading || '').trim() : formatLangSub('ja', hit).trim();
    if (formatted) out[tile] = formatted;
  }
  return out;
}

export function splitLangTargetTiles(lang: LangCode, sentence: string, vocabPool: LangVocabItem[] = []): string[] {
  if (lang === 'en') {
    return sentence
      .replace(/[.,!?;:"“”]/g, '')
      .split(/\s+/)
      .filter(Boolean);
  }

  // Tách tiếng Nhật theo ranh giới mệnh đề + từ điển khóa học + cụm Katakana/Kanji (TUYỆT ĐỐI không cắt vỡ giữa từ!)
  const dictByFirst = getJaDictByFirstChar(vocabPool);

  const clauses = sentence
    .split(/[。、！？「」『』・,.!?\u3000\s]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const clause of clauses) {
    let i = 0;
    let hiraBuf = '';
    const flushHira = () => {
      if (hiraBuf) {
        out.push(hiraBuf);
        hiraBuf = '';
      }
    };

    while (i < clause.length) {
      const rest = clause.slice(i);

      // 1. Khớp dài nhất trong từ điển từ vựng + cụm cố định (VD: おはようございます, はじめまして, 先生, ベトナム人)
      let dictHit = '';
      const bucket = dictByFirst.get(clause[i]);
      if (bucket) {
        for (const w of bucket) {
          if (rest.startsWith(w)) {
            dictHit = w;
            break;
          }
        }
      }
      if (dictHit) {
        flushHira();
        out.push(dictHit);
        i += dictHit.length;
        continue;
      }

      // 2. Giữ nguyên cả cụm Katakana (VD: ミン, ベトナム, コーヒー, ホテル)
      const kataMatch = /^[\u30A1-\u30FA\u30FC]+/.exec(rest);
      if (kataMatch) {
        flushHira();
        out.push(kataMatch[0]);
        i += kataMatch[0].length;
        continue;
      }

      // 3. Giữ nguyên số / Latin nếu có
      const latinMatch = /^[A-Za-z0-9０-９]+/.exec(rest);
      if (latinMatch) {
        flushHira();
        out.push(latinMatch[0]);
        i += latinMatch[0].length;
        continue;
      }

      // 4. Giữ nguyên cụm Kanji (VD: 大学生, 図書館), nhưng không nuốt chữ Kanji đầu của từ/động từ kế tiếp
      const kanjiMatch = /^[\u4E00-\u9FFF々]+/.exec(rest);
      if (kanjiMatch) {
        flushHira();
        let takeLen = kanjiMatch[0].length;
        for (let j = 1; j < takeLen; j++) {
          const nextBucket = dictByFirst.get(rest[j]);
          if (nextBucket?.some((w) => w.length >= 2 && rest.slice(j).startsWith(w))) {
            takeLen = j;
            break;
          }
        }
        out.push(kanjiMatch[0].slice(0, takeLen));
        i += takeLen;
        continue;
      }

      // 5. Đuôi lịch sự / chia động từ ở cuối vế
      const endHit = JA_CLAUSE_ENDINGS.find((e) => rest.startsWith(e));
      if (endHit) {
        flushHira();
        out.push(endHit);
        i += endHit.length;
        continue;
      }

      // 6. Trợ từ đơn lẻ (chỉ tách sau khi đã có thành phần đứng trước, không tách giữa từ điển)
      const ch = clause[i];
      if (JA_SINGLE_PARTICLES.has(ch) && (hiraBuf.length > 0 || out.length > 0)) {
        flushHira();
        out.push(ch);
        i += 1;
        continue;
      }

      hiraBuf += ch;
      i += 1;
    }
    flushHira();
  }

  return out.length >= 1 ? out : [sentence.trim()].filter(Boolean);
}

function splitViTiles(sentenceVi: string): string[] {
  return sentenceVi
    .replace(/[.,!?;:"'“”‘’()—–]/g, '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Sinh đáp án nhiễu thông minh EN/JA có lọc cứng `allowedPool` (`taught_set`) & xuất `relation` chẩn đoán (YL-002 / YL-004).
 * - Khi truyền `allowedPool`: tuyệt đối KHÔNG rơi về `fallbackPool` toàn khóa (thiếu nhiễu thì giảm số option, leakage = 0).
 */
export function pickSmartLangDistractors(
  target: LangVocabItem,
  preferredPool: LangVocabItem[],
  fallbackPool: LangVocabItem[],
  count: number,
  seed: number,
  avoidHomophones = false,
  allowedPool?: LangVocabItem[],
  opts?: { lang?: LangCode; allowUntaughtFallback?: boolean; avoidSenseOverlap?: boolean },
): ScoredLangDistractor[] {
  const prefIds = new Set(preferredPool.map((w) => w.id));
  const lang: LangCode =
    opts?.lang ?? (target.reading || /[\u3040-\u30ff\u4e00-\u9fff]/.test(target.text) ? 'ja' : 'en');
  const avoidSenseOverlap = opts?.avoidSenseOverlap ?? true;
  const targetPhonetic = (target.phonetic || '').trim().toLowerCase();
  const targetReading = (target.reading ?? '').trim().toLowerCase();

  const usedIds = new Set<string>([target.id]);
  const targetNormMean = normalizeOptionGlossForChoice(target.meaningVi).trim().toLowerCase();
  const usedMean = new Set<string>([target.meaningVi.trim().toLowerCase(), targetNormMean]);
  const usedText = new Set<string>([target.text.trim().toLowerCase()]);
  const usedPhonetic = new Set<string>(targetPhonetic ? [targetPhonetic] : []);
  const usedReading = new Set<string>(targetReading ? [targetReading] : []);
  const chosenMeanings: string[] = [target.meaningVi];
  const chosenTexts: string[] = [target.text];

  const selectFrom = (
    source: LangVocabItem[],
    needed: number,
    untaught: boolean,
    enforceSenseFilter: boolean,
  ): ScoredLangDistractor[] => {
    if (needed <= 0) return [];
    // Tiền lọc nhanh khi kho > 140 từ để tránh duyệt toàn bộ 1.300 từ ở Stage 3–4 (vẫn giữ 100% preferredPool + cùng unitId)
    let scanSource = source;
    if (source.length > 140) {
      const priority: LangVocabItem[] = [];
      const rest: LangVocabItem[] = [];
      for (const w of source) {
        if (prefIds.has(w.id) || w.unitId === target.unitId) priority.push(w);
        else rest.push(w);
      }
      const budget = Math.max(24, 140 - priority.length);
      if (rest.length > budget) {
        const stride = Math.max(1, Math.floor(rest.length / budget));
        const offset = Math.abs(seed) % stride;
        const sampled: LangVocabItem[] = [];
        for (let i = offset; i < rest.length && sampled.length < budget; i += stride) {
          sampled.push(rest[i]);
        }
        scanSource = [...priority, ...sampled];
      } else {
        scanSource = [...priority, ...rest];
      }
    }

    const seenCand = new Set<string>();
    const combined: LangVocabItem[] = [];
    for (const w of scanSource) {
      if (seenCand.has(w.id)) continue;
      seenCand.add(w.id);
      const tKey = w.text.trim().toLowerCase();
      const mKey = w.meaningVi.trim().toLowerCase();
      const nmKey = normalizeOptionGlossForChoice(w.meaningVi).trim().toLowerCase();
      if (usedIds.has(w.id) || usedText.has(tKey) || usedMean.has(mKey) || usedMean.has(nmKey)) continue;
      if (avoidHomophones) {
        const wp = (w.phonetic || '').trim().toLowerCase();
        const wr = (w.reading ?? '').trim().toLowerCase();
        if ((wp && usedPhonetic.has(wp)) || (wr && usedReading.has(wr))) continue;
      }
      if (lang === 'en' && enforceSenseFilter && chosenTexts.some((t) => areEnWordsSameConcept(t, w.text))) {
        continue;
      }
      if (enforceSenseFilter && chosenMeanings.some((m) => detectSenseOverlap(m, w.meaningVi))) {
        continue;
      }
      combined.push(w);
    }

    const scored = combined.map((w, idx) => {
      const baseRelation = analyzeLangDistractorRelation(lang, target, w, { preferredIds: prefIds, untaught });
      const balance = computeDistractorBalanceScore({
        lang,
        target: { text: target.text, meaningVi: target.meaningVi, pos: target.pos, topicId: target.unitId },
        candidate: { text: w.text, meaningVi: w.meaningVi, pos: w.pos, topicId: w.unitId },
      });
      const relation =
        balance.samePos && !baseRelation.tags.includes('same-pos')
          ? { ...baseRelation, tags: [...baseRelation.tags, 'same-pos' as const] }
          : baseRelation;
      // Tăng trọng số cân bằng độ dài/POS để chế ngự độ lệch gloss & 0% POS JA ngay trong allowedPool (YL-027/YL-099)
      const tieBreak = ((seed * 31 + idx * 17) % 5) - 2;
      return { w, relation, sortScore: relation.score + Math.round(balance.scoreDelta * 2.0) + tieBreak };
    });
    scored.sort((a, b) => b.sortScore - a.sortScore);
    const rotated = selectRotatedTopWindow(scored, needed, seed + 97, 6);

    const out: ScoredLangDistractor[] = [];
    for (const item of rotated) {
      if (out.length >= needed) break;
      const mKey = item.w.meaningVi.trim().toLowerCase();
      const nmKey = normalizeOptionGlossForChoice(item.w.meaningVi).trim().toLowerCase();
      const tKey = item.w.text.trim().toLowerCase();
      const wp = (item.w.phonetic || '').trim().toLowerCase();
      const wr = (item.w.reading ?? '').trim().toLowerCase();
      if (usedMean.has(mKey) || usedMean.has(nmKey) || usedText.has(tKey)) continue;
      if (avoidHomophones && ((wp && usedPhonetic.has(wp)) || (wr && usedReading.has(wr)))) continue;
      if (lang === 'en' && enforceSenseFilter && chosenTexts.some((t) => areEnWordsSameConcept(t, item.w.text))) continue;
      if (enforceSenseFilter && chosenMeanings.some((m) => detectSenseOverlap(m, item.w.meaningVi))) continue;
      usedIds.add(item.w.id);
      usedMean.add(mKey);
      usedMean.add(nmKey);
      usedText.add(tKey);
      if (wp) usedPhonetic.add(wp);
      if (wr) usedReading.add(wr);
      chosenMeanings.push(item.w.meaningVi);
      chosenTexts.push(item.w.text);
      out.push({ ...item.w, relation: item.relation });
    }
    return out;
  };

  const hasAllowed = Array.isArray(allowedPool) && allowedPool.length > 0;
  const primarySource = hasAllowed ? allowedPool : [...preferredPool, ...fallbackPool];
  const out = selectFrom(primarySource, count, false, avoidSenseOverlap);
  // Chỉ nới lỏng lọc sense-overlap bên trong CHÍNH primarySource khi bể quá nhỏ (không rò ngoài allowedPool — YL-002)
  if (avoidSenseOverlap && out.length < count) {
    out.push(...selectFrom(primarySource, count - out.length, false, false));
  }

  if (hasAllowed && opts?.allowUntaughtFallback === true && out.length < count) {
    const allowedIds = new Set(allowedPool.map((w) => w.id));
    const fallbackOnly = fallbackPool.filter((w) => !allowedIds.has(w.id));
    out.push(...selectFrom(fallbackOnly, count - out.length, true, avoidSenseOverlap));
    if (avoidSenseOverlap && out.length < count) {
      out.push(...selectFrom(fallbackOnly, count - out.length, true, false));
    }
  }

  return out;
}

function formatLangSub(lang: LangCode, w: LangVocabItem): string {
  if (lang !== 'ja') return w.reading || w.phonetic;
  const hasKanji = /[\u4E00-\u9FFF]/.test(w.text);
  if (hasKanji && w.reading && w.reading !== w.text) {
    return w.phonetic ? `${w.reading} · ${w.phonetic}` : w.reading;
  }
  return w.phonetic;
}

function formatLangExplain(lang: LangCode, w: LangVocabItem): string {
  const showReading =
    Boolean(w.reading) &&
    w.reading !== w.text &&
    (lang !== 'ja' || /[\u4E00-\u9FFF]/.test(w.text));
  const phClean = (w.phonetic ?? '').trim();
  const viClean = (w.meaningVi ?? '').trim();
  const paren = `${showReading ? `${w.reading} · ` : ''}${phClean}`.trim();
  if (!paren) return `${w.text} = ${viClean}`;
  if (paren.toLowerCase() === viClean.toLowerCase()) {
    return `${w.text} (${paren})`;
  }
  return `${w.text} (${paren}) = ${viClean}`;
}

export function buildLangLessonSession(params: {
  lang: LangCode;
  unit: LangUnit;
  stepIndex: number;
  allCourseWords: LangVocabItem[];
  extraStageWords?: LangVocabItem[];
  /** Tập từ đã dạy (`taught_set`) cho đường chính EN/JA (YL-002). Nếu bỏ trống, tự lấy các bước 1..stepIndex trong unit hiện tại. */
  allowedPool?: LangVocabItem[];
  /** Từ vựng các bước/unit trước để tạo câu ôn xoắn ốc (Spiral Recap). */
  recapWords?: LangVocabItem[];
  /** Mã điểm yếu đang hoạt động của người học (vd `en.listen.final-consonant`, `ja.read.grammar.wa-ga`). */
  weakDiagCodes?: string[];
  isLegendary?: boolean;
  startingLevel?: number;
  ageBand?: string;
  seed?: number;
}): LangQuestion[] {
  const {
    lang,
    unit,
    stepIndex,
    allCourseWords: _allCourseWords,
    extraStageWords = [],
    recapWords = [],
    weakDiagCodes = [],
    isLegendary = false,
    startingLevel = 3,
    ageBand,
  } = params;
  const mergedWords = mergeUnitWords(unit, extraStageWords);
  const micro = buildLangMicroLessons(unit, extraStageWords, lang, { ageBand });
  const seed = params.seed ?? (unit.id * 97 + stepIndex * 31);
  const isGentleBeginner = !isLegendary && unit.stage === 1 && startingLevel <= 1 && stepIndex <= 3;
  const clampedStepIdx = Math.min(micro.length - 1, Math.max(0, stepIndex - 1));
  const baseChosen = isLegendary
    ? shuffleWithSeed(mergedWords, seed + 5).slice(0, 8)
    : (micro[clampedStepIdx]?.words ?? mergedWords.slice(0, 5));
  const chosen = baseChosen.slice(0, 6);

  // Xây allowedPool cứng (taught_set) — tuyệt đối bỏ fallback toàn khóa (YL-002)
  const effectiveAllowedPool: LangVocabItem[] = [];
  const seenAllowed = new Set<string>();
  const defaultUnitTaught = isLegendary
    ? mergedWords
    : micro.slice(0, clampedStepIdx + 1).flatMap((m) => m.words);
  const sourceAllowed =
    params.allowedPool && params.allowedPool.length > 0
      ? [...chosen, ...recapWords, ...params.allowedPool]
      : [...chosen, ...recapWords, ...defaultUnitTaught];
  for (const w of sourceAllowed) {
    if (seenAllowed.has(w.id)) continue;
    seenAllowed.add(w.id);
    effectiveAllowedPool.push(w);
  }

  // Ôn xoắn ốc (Spiral Recap): tự động lấy 1–2 từ đã học từ bài/unit trước (không nằm trong từ mới bước hiện tại)
  const chosenIdSet = new Set(chosen.map((w) => w.id));
  const rawSpiralPool =
    recapWords.length > 0
      ? recapWords.filter((w) => !chosenIdSet.has(w.id))
      : stepIndex > 1 || unit.id > 1
        ? effectiveAllowedPool.filter((w) => !chosenIdSet.has(w.id))
        : [];
  const spiralRecap = shuffleWithSeed(rawSpiralPool, seed + 109).slice(0, isGentleBeginner ? 1 : 2);

  const qs: LangQuestion[] = [];

  const pickDistractors = (
    target: LangVocabItem,
    salt: number,
    count = 3,
    avoidHomophones = false,
  ): ScoredLangDistractor[] => {
    // Chặng 1: câu hỏi cho từ mới trọng tâm ưu tiên tuyệt đối nhiễu ngay trong `chosen` của bước để tránh tràn từ ngoài bài
    const preferChosenOnly = !isLegendary && unit.stage === 1 && chosen.length >= 4 && chosenIdSet.has(target.id);
    if (preferChosenOnly) {
      const tight = pickSmartLangDistractors(target, chosen, chosen, count, seed + salt, avoidHomophones, chosen, {
        lang,
        allowUntaughtFallback: false,
      });
      if (tight.length >= count) return tight;
    }
    return pickSmartLangDistractors(target, chosen, effectiveAllowedPool, count, seed + salt, avoidHomophones, effectiveAllowedPool, {
      lang,
      allowUntaughtFallback: false,
    });
  };

  // 1-2: Luôn giới thiệu ĐỦ 100% toàn bộ từ mới của bước hiện tại (`chosen`) TRƯỚC khi sang ôn xoắn ốc / Ghép cặp / Xếp câu
  const introTargets = isLegendary ? chosen.slice(0, 2) : chosen;
  introTargets.forEach((w, idx) => {
    const dist = pickDistractors(w, 11 + idx * 17, 3, isLegendary);
    if (isLegendary) {
      qs.push({
        id: `${lang}-leg-lt-${w.id}`,
        kind: 'listen-target',
        badge: 'Huyền Thoại · Nghe thuần',
        promptVi: 'Nghe phát âm và chọn đúng từ tương ứng:',
        targetText: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        hanViet: w.hanViet,
        meaningVi: w.meaningVi,
        options: shuffleWithSeed<LangOption>(
          [
            { label: w.text, sub: formatLangSub(lang, w), value: w.text },
            ...dist.map((x) => ({
              label: x.text,
              sub: formatLangSub(lang, x),
              value: x.text,
              diagTag: x.relation.primary,
              relationTags: x.relation.tags,
              diagDetail: x.relation.detail,
              untaught: x.relation.untaught,
            })),
          ],
          seed + 13 + idx,
        ),
        answer: w.text,
        explainVi: formatLangExplain(lang, w),
        coachTipVi: w.noteVi || unit.grammar.vsVietnameseVi,
        sourceWord: w,
        hideHintsBeforeAnswer: isLegendary || unit.stage >= 2,
      });
    } else {
      qs.push({
        id: `${lang}-lm-${w.id}-${idx}`,
        kind: 'listen-meaning',
        badge: idx === 0 ? 'Từ mới · Nghe & chọn nghĩa' : 'Từ mới · Nhận diện nhanh',
        promptVi: 'Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất:',
        targetText: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        hanViet: w.hanViet,
        meaningVi: w.meaningVi,
        options: shuffleWithSeed<LangOption>(
          [
            { label: normalizeOptionGlossForChoice(w.meaningVi), value: w.id },
            ...dist.map((x) => ({
              label: normalizeOptionGlossForChoice(x.meaningVi),
              value: x.id,
              diagTag: x.relation.primary,
              relationTags: x.relation.tags,
              diagDetail: x.relation.detail,
              untaught: x.relation.untaught,
            })),
          ],
          seed + 17 + idx,
        ),
        answer: w.id,
        explainVi: formatLangExplain(lang, w),
        coachTipVi: w.noteVi || (w.hanViet ? `Âm Hán–Việt: ${w.hanViet}` : undefined),
        sourceWord: w,
      });
    }
  });

  // 2.5: Ôn xoắn ốc kết nối bài cũ — chỉ chạy SAU khi luyện đủ từ mới của bước và CHỈ khi thực sự có từ bài trước đã học!
  if (!isLegendary && spiralRecap.length > 0) {
    const rw = spiralRecap[0];
    const dist = pickDistractors(rw, 7, 3, false);
    if (dist.length >= 1) {
      qs.push({
        id: `${lang}-recap-${rw.id}`,
        kind: 'listen-meaning',
        badge: 'Ôn xoắn ốc · Kết nối bài cũ',
        promptVi: 'Ôn nhanh 1 từ đã học ở bài trước — nghe và chọn nghĩa đúng:',
        targetText: rw.text,
        reading: rw.reading,
        phonetic: rw.phonetic,
        hanViet: rw.hanViet,
        meaningVi: rw.meaningVi,
        options: shuffleWithSeed<LangOption>(
          [
            { label: normalizeOptionGlossForChoice(rw.meaningVi), value: rw.id },
            ...dist.map((x) => ({
              label: normalizeOptionGlossForChoice(x.meaningVi),
              value: x.id,
              diagTag: x.relation.primary,
              relationTags: x.relation.tags,
              diagDetail: x.relation.detail,
              untaught: x.relation.untaught,
            })),
          ],
          seed + 9,
        ),
        answer: rw.id,
        explainVi: formatLangExplain(lang, rw),
        coachTipVi: rw.noteVi || (rw.hanViet ? `Âm Hán–Việt: ${rw.hanViet}` : undefined),
        sourceWord: rw,
        hideHintsBeforeAnswer: unit.stage >= 2,
      });
    }
  }

  // 3: Ghép cặp 4x2 (lọc trùng nghĩa tiếng Việt & chồng lấn nghĩa sense-overlap để 0 mơ hồ — YL-026)
  const pairList: LangVocabItem[] = [];
  const seenMpTarget = new Set<string>();
  const seenMpVi = new Set<string>();
  for (const w of [...chosen.slice(0, 3), ...spiralRecap, ...chosen.slice(3)]) {
    if (pairList.length >= 4) break;
    const tk = w.text.trim().toLowerCase();
    const vk = w.meaningVi.trim().toLowerCase();
    if (seenMpTarget.has(tk) || seenMpVi.has(vk)) continue;
    if (pairList.some((prev) => detectSenseOverlap(prev.meaningVi, w.meaningVi))) continue;
    seenMpTarget.add(tk);
    seenMpVi.add(vk);
    pairList.push(w);
  }
  if (pairList.length >= 3) {
    qs.push({
      id: `${lang}-mp-${unit.id}-${stepIndex}`,
      kind: 'match-pairs',
      badge: 'Ghép cặp củng cố',
      promptVi: 'Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng nghĩa bên phải:',
      pairs: pairList.map((w) => ({
        id: w.id,
        target: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        vi: w.meaningVi,
      })),
      answer: 'ALL_MATCHED',
      explainVi: `Đã ghép chuẩn ${pairList.length} từ trọng tâm trong chặng.`,
      hideHintsBeforeAnswer: isLegendary || unit.stage >= 3,
    });
  }

  // 3b (Người mới tinh): Đảo chiều Nghĩa Việt -> Chọn Từ Ngoại Ngữ (lặp lại chính từ vừa học ở ngữ cảnh mới!)
  if (isGentleBeginner && chosen.length >= 2) {
    [chosen[0], chosen[1]].forEach((rw, idx) => {
      const dist = pickDistractors(rw, 29 + idx * 13);
      qs.push({
        id: `${lang}-m2t-${rw.id}-${idx}`,
        kind: 'meaning-to-target',
        badge: lang === 'en' ? 'Ngữ cảnh đảo chiều · Việt → Anh' : 'Ngữ cảnh đảo chiều · Việt → Nhật',
        promptVi: `Chọn cách nói ${lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật'} đúng cho nghĩa sau:`,
        targetText: rw.text,
        reading: rw.reading,
        phonetic: rw.phonetic,
        meaningVi: rw.meaningVi,
        options: shuffleWithSeed<LangOption>(
          [
            { label: rw.text, sub: formatLangSub(lang, rw), value: rw.text },
            ...dist.map((x) => ({
              label: x.text,
              sub: formatLangSub(lang, x),
              value: x.text,
              diagTag: x.relation.primary,
              relationTags: x.relation.tags,
              diagDetail: x.relation.detail,
              untaught: x.relation.untaught,
            })),
          ],
          seed + 33 + idx,
        ),
        answer: rw.text,
        explainVi: formatLangExplain(lang, rw),
        coachTipVi: rw.noteVi,
        sourceWord: rw,
        hideHintsBeforeAnswer: false,
      });
    });
  }

  // 4: Nghe thuần chọn từ
  const pureW = chosen[2] ?? chosen[0];
  if (pureW) {
    const dist = pickDistractors(pureW, 43, 3, true);
    qs.push({
      id: `${lang}-lt-${pureW.id}`,
      kind: 'listen-target',
      badge: 'Nghe thuần · Luyện tai',
      promptVi: 'Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa nghe:',
      targetText: pureW.text,
      reading: pureW.reading,
      phonetic: pureW.phonetic,
      meaningVi: pureW.meaningVi,
      options: shuffleWithSeed<LangOption>(
        [
          { label: pureW.text, sub: formatLangSub(lang, pureW), value: pureW.text },
          ...dist.map((x) => ({
            label: x.text,
            sub: formatLangSub(lang, x),
            value: x.text,
            diagTag: x.relation.primary,
            relationTags: x.relation.tags,
            diagDetail: x.relation.detail,
            untaught: x.relation.untaught,
          })),
        ],
        seed + 47,
      ),
      answer: pureW.text,
      explainVi: `${pureW.text} (${pureW.phonetic}) = ${pureW.meaningVi}`,
      coachTipVi: pureW.noteVi,
      sourceWord: pureW,
      hideHintsBeforeAnswer: isLegendary || unit.stage >= 2,
    });
  }

  // 4b: Nếu hồ sơ điểm yếu đang báo yếu kỹ năng Nghe (`*.listen.*`), tăng cường thêm 1 câu nghe phân biệt từ thứ 2
  const hasListenWeakness = weakDiagCodes.some((c) => c.startsWith(`${lang}.listen.`));
  if (hasListenWeakness && !isLegendary && chosen.length >= 2) {
    const extraListenW = chosen.find((w) => w.id !== pureW?.id) ?? chosen[0];
    if (extraListenW && extraListenW.id !== pureW?.id) {
      const dist = pickDistractors(extraListenW, 49, 3, true);
      if (dist.length >= 1) {
        qs.push({
          id: `${lang}-lt-weak-${extraListenW.id}`,
          kind: 'listen-target',
          badge: 'Luyện tai trúng điểm yếu',
          promptVi: 'Nghe thật kỹ phát âm cuối từ / trường âm rồi chọn đúng từ:',
          targetText: extraListenW.text,
          reading: extraListenW.reading,
          phonetic: extraListenW.phonetic,
          meaningVi: extraListenW.meaningVi,
          options: shuffleWithSeed<LangOption>(
            [
              { label: extraListenW.text, sub: formatLangSub(lang, extraListenW), value: extraListenW.text },
              ...dist.map((x) => ({
                label: x.text,
                sub: formatLangSub(lang, x),
                value: x.text,
                diagTag: x.relation.primary,
                relationTags: x.relation.tags,
                diagDetail: x.relation.detail,
                untaught: x.relation.untaught,
              })),
            ],
            seed + 51,
          ),
          answer: extraListenW.text,
          explainVi: formatLangExplain(lang, extraListenW),
          coachTipVi: extraListenW.noteVi,
          sourceWord: extraListenW,
          hideHintsBeforeAnswer: true,
        });
      }
    }
  }

  const unitTaughtIds = new Set(defaultUnitTaught.map((w) => w.id));
  const unitTaughtWords = effectiveAllowedPool.filter((w) => unitTaughtIds.has(w.id));
  const unitGrammarText = buildUnitGrammarLexiconText(unit.grammar);
  const lexicon = buildTaughtLexicon({
    lang,
    allowedWords: effectiveAllowedPool,
    grammarText: unitGrammarText,
    unitOrTopicId: unit.id,
    stage: unit.stage,
  });
  const extraUnitCandidates = [
    ...(unit.patterns ?? []).map((p) => ({ target: p.exampleTarget, vi: p.exampleVi })),
    ...(unit.story?.lines ?? []).map((l) => ({ target: l.target, vi: l.vi })),
    ...(unit.grammar?.example?.target ? [{ target: unit.grammar.example.target, vi: unit.grammar.example.vi }] : []),
  ];
  const usedSentenceTargets = new Set<string>();

  const maxStageTiles = unit.stage <= 1 && startingLevel <= 1 ? 7 : 11;

  // 5: Nghe cả câu -> Xếp thẻ — bỏ qua ở 2 bài đầu của người mới hoàn toàn (tránh quá tải khi mới quen từ)
  const ltCand = isGentleBeginner
    ? null
    : selectOrComposeCurriculumSentence({
        lang,
        focusWords: chosen,
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon,
        extraUnitCandidates,
        excludeTargets: usedSentenceTargets,
        stage: unit.stage,
        startingLevel,
        recapWords: spiralRecap,
        seed: seed + 5,
      });
  if (ltCand?.target) {
    const tiles = splitLangTargetTiles(lang, ltCand.target, effectiveAllowedPool);
    const allTilesValid =
      tiles.length >= 2 &&
      tiles.length <= maxStageTiles &&
      tiles.every((t) => validateSentenceAgainstTaught(lang, t, lexicon).ok);
    if (allTilesValid) {
      usedSentenceTargets.add(ltCand.target.toLowerCase());
      const ltWord = (ltCand.sourceWord as LangVocabItem | undefined) ?? chosen[1] ?? chosen[0];
      const tileNormSet = new Set(tiles.map((t) => t.trim().toLowerCase()));
      const maxExtra = Math.max(0, Math.min(2, maxStageTiles - tiles.length));
      const extraCandidates = maxExtra > 0 ? pickDistractors(ltWord, 53, 8) : [];
      const extraWords: ScoredLangDistractor[] = [];
      const seenExtra = new Set<string>(tileNormSet);
      for (const d of extraCandidates) {
        if (extraWords.length >= maxExtra) break;
        const key = d.text.trim().toLowerCase();
        if (!key || seenExtra.has(key)) continue;
        if (!validateSentenceAgainstTaught(lang, d.text, lexicon).ok) continue;
        seenExtra.add(key);
        extraWords.push(d);
      }
      const extra = extraWords.map((d) => d.text);
      const ltapTiles = shuffleWithSeed([...tiles, ...extra], seed + 55);
      qs.push({
        id: `${lang}-ltap-${ltWord.id}`,
        kind: 'listen-tap',
        badge: 'Nghe câu · Xếp thẻ (Listen & Tap)',
        promptVi: 'Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đúng câu vừa nghe:',
        sentenceTarget: ltCand.target,
        sentenceReading: ltCand.reading,
        sentenceVi: ltCand.vi,
        bankTiles: ltapTiles,
        bankTilePhonetics: buildLangBankTilePhonetics(lang, ltapTiles, [ltWord, ...extraWords, ...effectiveAllowedPool]),
        answer: ltCand.target,
        explainVi: `${ltCand.target} — ${ltCand.vi}`,
        coachTipVi:
          ltWord.noteVi ||
          (lang === 'en'
            ? `Từ trọng tâm: "${ltWord.text}" = ${ltWord.meaningVi}. Nghe kỹ trọng âm và trật tự từ trong câu.`
            : `Từ trọng tâm: 「${ltWord.text}」 = ${ltWord.meaningVi}. Chú ý trợ từ và trật tự cuối câu tiếng Nhật.`),
        sourceWord: ltWord,
        hideHintsBeforeAnswer: isLegendary || unit.stage >= 2,
        curriculumSentenceTier: ltCand.tier,
      });
    }
  }

  // 6: Điền khung ngữ pháp (`patterns`) — lọc sạch lựa chọn trùng, bắt buộc cả khung câu lẫn mọi lựa chọn đều nằm trong `taught_set`
  if (!isGentleBeginner && unit.patterns.length > 0) {
    const grammarHaystack = unitGrammarText.toLowerCase();
    const taughtTextSet = new Set(effectiveAllowedPool.map((w) => w.text.trim().toLowerCase()));
    const isPatternCoveredByTaughtOrGrammar = (p: (typeof unit.patterns)[number]): boolean => {
      const ans = p.answer.trim().toLowerCase();
      if (!ans) return false;
      const fullSent = (p.exampleTarget || p.frame.replace(/_{2,}/g, p.answer)).trim();
      if (!validateSentenceAgainstTaught(lang, fullSent, lexicon).ok) return false;
      if (!p.choices.every((c) => validateSentenceAgainstTaught(lang, c.text, lexicon).ok)) return false;
      if (taughtTextSet.has(ans)) return true;
      if (grammarHaystack.includes(ans)) return true;
      for (const t of taughtTextSet) {
        if (lang === 'en') {
          if (t.split(/\s+/).includes(ans)) return true;
        } else if (ans.length >= 2 && t.includes(ans)) {
          return true;
        }
      }
      return false;
    };

    const EN_PATTERN_STOPWORDS = new Set([
      'am', 'is', 'are', 'was', 'were', 'be', 'do', 'does', 'did',
      'i', 'you', 'we', 'they', 'he', 'she', 'it', 'my', 'your', 'our',
      'the', 'a', 'an', 'to', 'in', 'on', 'at', 'of', 'for', 'and', 'or', 'so', 'no', 'hi',
    ]);
    const chosenTokens = new Set<string>();
    for (const cw of chosen) {
      const clean = cw.text.trim().toLowerCase();
      if (clean) chosenTokens.add(clean);
      if (lang === 'en') {
        for (const tok of clean.split(/[^a-z']+/).filter((x) => x.length >= 2 && !EN_PATTERN_STOPWORDS.has(x))) {
          chosenTokens.add(tok);
        }
      }
    }
    const isPatternRelevantToCurrentStep = (p: (typeof unit.patterns)[number]): boolean => {
      if (stepIndex <= 2) return true;
      const ans = p.answer.trim().toLowerCase();
      const ex = (p.exampleTarget ?? '').toLowerCase();
      const frame = (p.frame ?? '').toLowerCase();
      if (chosenTokens.has(ans)) return true;
      if (lang === 'en') {
        const patWords = new Set(`${frame} ${ex}`.split(/[^a-z']+/).filter((x) => x.length >= 2 && !EN_PATTERN_STOPWORDS.has(x)));
        for (const tok of chosenTokens) {
          if (patWords.has(tok)) return true;
        }
        return false;
      }
      for (const tok of chosenTokens) {
        if (tok.length >= 2 && (frame.includes(tok) || ex.includes(tok))) return true;
      }
      return false;
    };

    const isPatternChoiceAllowed = (choiceText: string): boolean => {
      const clean = choiceText.trim();
      if (!clean) return false;
      const lower = clean.toLowerCase();
      if (lexicon.taughtTokens.has(lower) || lexicon.grammarGlueTokens.has(lower)) return true;
      if (lang === 'ja' && (lexicon.taughtJaUnits.has(clean) || /^(?:い|かった|くない|くなかった|ました|ません|ます|です|でした|て|た|ない)$/.test(clean))) {
        return true;
      }
      return validateSentenceAgainstTaught(lang, clean, lexicon).ok;
    };

    const validUnitPatterns = unit.patterns.filter((p) => {
      const ans = p.answer.trim().toLowerCase();
      if (!ans || !Array.isArray(p.choices) || p.choices.length < 2) return false;
      if (!isPatternChoiceAllowed(p.answer)) return false;
      const allowedChoices = p.choices.filter((c) => isPatternChoiceAllowed(c.text));
      const uniq = new Set(allowedChoices.map((c) => c.text.trim().toLowerCase()).filter(Boolean));
      return uniq.size >= 2 && uniq.has(ans);
    });
    const taughtUnitPatterns = validUnitPatterns.filter(isPatternCoveredByTaughtOrGrammar);
    const coveredPatterns = taughtUnitPatterns.filter(isPatternRelevantToCurrentStep);
    const candidatePatterns = coveredPatterns.length > 0 ? coveredPatterns : stepIndex <= 2 ? taughtUnitPatterns : [];

    if (candidatePatterns.length > 0) {
      const pat = candidatePatterns[(stepIndex - 1) % candidatePatterns.length];
      const dedupChoices: typeof pat.choices = [];
      const seenPatText = new Set<string>();
      for (const c of pat.choices) {
        const k = c.text.trim().toLowerCase();
        if (!k || seenPatText.has(k) || !isPatternChoiceAllowed(c.text)) continue;
        seenPatText.add(k);
        dedupChoices.push(c);
      }
      const wordsByText = new Map<string, LangVocabItem>();
      for (const w of mergedWords) {
        const key = w.text.trim().toLowerCase();
        if (!wordsByText.has(key)) wordsByText.set(key, w);
      }
      qs.push({
        id: `${lang}-pat-${pat.id}`,
        kind: 'pattern-cloze',
        badge: 'Mẫu câu ngữ pháp',
        promptVi: pat.promptVi,
        targetText: pat.frame.replace(/_{2,}/g, '＿＿'),
        sentenceTarget: pat.exampleTarget,
        sentenceVi: pat.exampleVi,
        options: shuffleWithSeed(dedupChoices, seed + 59).map((c): LangOption => {
          if (c.text.trim().toLowerCase() === pat.answer.trim().toLowerCase()) {
            return {
              label: c.text,
              sub: c.sub ?? '',
              value: c.text,
            };
          }
          const inferred = inferPrebakedLangOptionDiag(lang, pat.answer, c.text, wordsByText, 'grammar-form');
          return {
            label: c.text,
            sub: c.sub ?? '',
            value: c.text,
            diagTag: inferred.diagTag,
            relationTags: inferred.relationTags,
            diagDetail: inferred.diagDetail,
          };
        }),
        answer: pat.answer,
        explainVi: `${pat.exampleTarget} — ${pat.exampleVi}`,
        coachTipVi: unit.grammar.commonMistakeVi,
      });
    } else {
      // #12: Khi bước mở rộng không trùng mẫu ngữ pháp đầu chặng, tự dựng câu điền khuyết từ CHÍNH câu ĐÃ HỌC ở bước này!
      let clozeHost: LangVocabItem | undefined;
      let clozeEx: { target: string; reading?: string; vi: string } | undefined;
      for (const cw of chosen) {
        if (!cw.text) continue;
        const cands = [cw.example, ...(cw.examples ?? [])].filter((ex) => Boolean(ex?.target));
        const maxClozeToks = unit.stage <= 1 && startingLevel <= 1 ? (lang === 'en' ? 6 : 12) : (lang === 'en' ? 12 : 20);
        const safeEx = cands.find((ex) => {
          const exT = ex.target;
          const tokLen =
            lang === 'en'
              ? exT.replace(/[.,!?;:"“”]/g, '').trim().split(/\s+/).filter(Boolean).length
              : exT.replace(/[。、！？「」『』・.,!?\s\u3000]/g, '').length;
          if (tokLen < 2 || tokLen > maxClozeToks) return false;
          const hasWord =
            lang === 'en'
              ? new RegExp(`\\b${cw.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(exT)
              : exT.includes(cw.text);
          return hasWord && validateSentenceAgainstTaught(lang, exT, lexicon).ok;
        });
        if (safeEx) {
          clozeHost = cw;
          clozeEx = safeEx;
          break;
        }
      }
      if (!clozeHost && chosen.length > 0) {
        const composed = selectOrComposeCurriculumSentence({
          lang,
          focusWords: chosen,
          unitTaughtWords: [],
          allowedWords: effectiveAllowedPool,
          lexicon,
          stage: unit.stage,
          startingLevel,
          seed: seed + 61,
        });
        if (composed) {
          const matchesTarget = (cw: LangVocabItem | undefined): cw is LangVocabItem =>
            Boolean(
              cw?.text &&
                (lang === 'en'
                  ? new RegExp(`\\b${cw.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(composed.target)
                  : composed.target.includes(cw.text)),
            );
          const owner = chosen.find(matchesTarget);
          if (owner) {
            clozeHost = owner;
            clozeEx = { target: composed.target, reading: composed.reading, vi: composed.vi };
          }
        }
      }
      if (clozeHost && clozeEx) {
        const exT = clozeEx.target;
        const blanked =
          lang === 'en'
            ? exT.replace(new RegExp(`\\b${clozeHost.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '＿＿')
            : exT.replace(clozeHost.text, '＿＿');
        const hostReadingKey = (clozeHost.reading || clozeHost.text || '').trim();
        const blankedReading =
          lang === 'ja' && clozeEx.reading && hostReadingKey && clozeEx.reading.includes(hostReadingKey)
            ? clozeEx.reading.replace(hostReadingKey, '＿＿')
            : undefined;
        const dist = pickDistractors(clozeHost, 61, 2).filter((d) => validateSentenceAgainstTaught(lang, d.text, lexicon).ok);
        if (blanked.includes('＿＿') && dist.length >= 1) {
          qs.push({
            id: `${lang}-pat-step-${clozeHost.id}`,
            kind: 'pattern-cloze',
            badge: 'Điền từ vào câu vừa học',
            promptVi: `Chọn từ phù hợp điền vào chỗ trống (${clozeEx.vi}):`,
            targetText: blanked,
            reading: blankedReading,
            sentenceTarget: exT,
            sentenceReading: clozeEx.reading,
            sentenceVi: clozeEx.vi,
            options: shuffleWithSeed<LangOption>(
              [
                { label: clozeHost.text, sub: formatLangSub(lang, clozeHost), value: clozeHost.text },
                ...dist.map((x) => ({
                  label: x.text,
                  sub: formatLangSub(lang, x),
                  value: x.text,
                  diagTag: x.relation.primary,
                  relationTags: x.relation.tags,
                  diagDetail: x.relation.detail,
                  untaught: x.relation.untaught,
                })),
              ],
              seed + 63,
            ),
            answer: clozeHost.text,
            explainVi: `${exT} — ${clozeEx.vi}`,
            coachTipVi: clozeHost.noteVi || `${clozeHost.text} = ${clozeHost.meaningVi}`,
            sourceWord: clozeHost,
          });
        }
      }
    }
  }

  // 7: Dịch Ngoại ngữ -> Việt — chỉ dùng câu đã dạy + thẻ nhiễu tiếng Việt rút từ `effectiveAllowedPool`
  const toViCand = isGentleBeginner
    ? null
    : selectOrComposeCurriculumSentence({
        lang,
        focusWords: chosen,
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon,
        extraUnitCandidates,
        excludeTargets: usedSentenceTargets,
        stage: unit.stage,
        startingLevel,
        recapWords: spiralRecap,
        seed: seed + 19,
      });
  if (toViCand?.target) {
    usedSentenceTargets.add(toViCand.target.toLowerCase());
    const wToVi = (toViCand.sourceWord as LangVocabItem | undefined) ?? chosen[0];
    const viToks = splitViTiles(toViCand.vi);
    const viLower = new Set(viToks.map((t) => t.toLowerCase()));
    const maxViDist = unit.stage <= 1 && startingLevel <= 1 ? Math.max(1, Math.min(2, 7 - viToks.length)) : 3;
    const extraVi = buildTaughtViDistractors(effectiveAllowedPool, viLower, seed + 71, maxViDist);
    qs.push({
      id: `${lang}-tovi-${wToVi.id}`,
      kind: 'translate-to-vi',
      badge: lang === 'en' ? 'Dịch Anh → Việt' : 'Dịch Nhật → Việt',
      promptVi: 'Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ để soi nghĩa):',
      sentenceTarget: toViCand.target,
      sentenceReading: toViCand.reading,
      sentenceVi: toViCand.vi,
      bankTiles: shuffleWithSeed([...viToks, ...extraVi], seed + 71),
      answer: toViCand.vi,
      explainVi: `${toViCand.target} → "${toViCand.vi}"`,
      coachTipVi:
        wToVi.noteVi ||
        (lang === 'en'
          ? `Từ trọng tâm: "${wToVi.text}" (${wToVi.meaningVi}). Đối chiếu đúng thì và nghĩa từng cụm từ trong câu gốc.`
          : `Từ trọng tâm: 「${wToVi.text}」 (${wToVi.meaningVi}). Đọc kỹ chủ đề câu và sắc thái lịch sự ở cuối câu.`),
      sourceWord: wToVi,
      hideHintsBeforeAnswer: isLegendary || unit.stage >= 3,
      curriculumSentenceTier: toViCand.tier,
    });
  }

  // 8: Dịch Việt -> Ngoại ngữ — chỉ dùng câu + thẻ nhiễu nằm 100% trong `taught_set`
  const toTgtCand = isGentleBeginner
    ? null
    : selectOrComposeCurriculumSentence({
        lang,
        focusWords: [...chosen].reverse(),
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon,
        extraUnitCandidates,
        excludeTargets: usedSentenceTargets,
        stage: unit.stage,
        startingLevel,
        recapWords: spiralRecap,
        seed: seed + 29,
      });
  if (toTgtCand?.target) {
    const targetToks = splitLangTargetTiles(lang, toTgtCand.target, effectiveAllowedPool);
    const allTgtTilesValid =
      targetToks.length >= 2 &&
      targetToks.length <= maxStageTiles &&
      targetToks.every((t) => validateSentenceAgainstTaught(lang, t, lexicon).ok);
    if (allTgtTilesValid) {
      usedSentenceTargets.add(toTgtCand.target.toLowerCase());
      const wToTarget = (toTgtCand.sourceWord as LangVocabItem | undefined) ?? chosen[chosen.length - 1] ?? chosen[0];
      const tgtNormSet = new Set(targetToks.map((t) => t.trim().toLowerCase()));
      const maxExtra = Math.max(0, Math.min(2, maxStageTiles - targetToks.length));
      const distCandidates = maxExtra > 0 ? pickDistractors(wToTarget, 83, 8) : [];
      const distractorWords: ScoredLangDistractor[] = [];
      const seenTgtDist = new Set<string>(tgtNormSet);
      for (const d of distCandidates) {
        if (distractorWords.length >= maxExtra) break;
        const key = d.text.trim().toLowerCase();
        if (!key || seenTgtDist.has(key)) continue;
        if (!validateSentenceAgainstTaught(lang, d.text, lexicon).ok) continue;
        seenTgtDist.add(key);
        distractorWords.push(d);
      }
      const distractors = distractorWords.map((d) => d.text);
      const targetBankTiles = shuffleWithSeed([...targetToks, ...distractors], seed + 89);
      qs.push({
        id: `${lang}-totarget-${wToTarget.id}`,
        kind: 'translate-to-target',
        badge: lang === 'en' ? 'Dịch Việt → Anh' : 'Dịch Việt → Nhật',
        promptVi: `Dịch câu tiếng Việt sang ${lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật'} (chạm thẻ từ hoặc gõ phím):`,
        sentenceTarget: toTgtCand.target,
        sentenceReading: toTgtCand.reading,
        sentenceVi: toTgtCand.vi,
        bankTiles: targetBankTiles,
        bankTilePhonetics: buildLangBankTilePhonetics(lang, targetBankTiles, [wToTarget, ...distractorWords, ...effectiveAllowedPool]),
        answer: toTgtCand.target,
        explainVi: `${toTgtCand.target} — ${toTgtCand.vi}`,
        coachTipVi:
          wToTarget.noteVi ||
          (lang === 'en'
            ? `Từ trọng tâm: "${wToTarget.text}" (${wToTarget.meaningVi}). Kiểm tra chủ ngữ, động từ và giới từ khớp câu tiếng Việt.`
            : `Từ trọng tâm: 「${wToTarget.text}」 (${wToTarget.meaningVi}). Kiểm tra đúng trợ từ và đuôi động từ cuối câu.`),
        sourceWord: wToTarget,
        hideHintsBeforeAnswer: isLegendary,
        curriculumSentenceTier: toTgtCand.tier,
      });
    }
  }

  // 9: Nói to chấm điểm — người mới tinh chỉ đọc 1 từ đơn/cụm ngắn vừa học; các chặng sau đọc câu ĐÃ DẠY hợp lệ!
  const spCand = isGentleBeginner
    ? null
    : selectOrComposeCurriculumSentence({
        lang,
        focusWords: [...chosen].reverse(),
        unitTaughtWords,
        allowedWords: effectiveAllowedPool,
        lexicon,
        extraUnitCandidates,
        stage: unit.stage,
        startingLevel,
        seed: seed + 37,
      });
  const spW =
    isGentleBeginner
      ? (chosen[chosen.length - 1] ?? chosen[0])
      : ((spCand?.sourceWord as LangVocabItem | undefined) ?? chosen[chosen.length - 1] ?? chosen[0]);
  if (spW) {
    const speakTarget = isGentleBeginner ? spW.text : (spCand?.target ?? spW.text);
    const speakReading = isGentleBeginner ? spW.reading : (spCand?.reading ?? spW.reading);
    const speakVi = isGentleBeginner ? spW.meaningVi : (spCand?.vi ?? spW.meaningVi);
    qs.push({
      id: `${lang}-speak-${spW.id}`,
      kind: 'quick-speak',
      badge: 'Luyện nói · Chấm phát âm',
      promptVi: 'Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm:',
      targetText: speakTarget,
      reading: speakReading,
      phonetic: spW.phonetic,
      meaningVi: speakVi,
      answer: 'SPOKEN',
      explainVi: `${speakTarget} — ${speakVi}`,
      sourceWord: spW,
    });
  }

  return qs;
}

export function buildLangPlacementSession(course: LangCourseBundle): LangQuestion[] {
  const lang = course.lang;
  const qs: LangQuestion[] = [];
  for (const st of course.stages) {
    const stUnits = course.units.filter((u) => u.stage === st.id);
    const stWords = stUnits.flatMap((u) => u.words);
    const sample = shuffleWithSeed(stWords, st.id * 41 + 7).slice(0, 2);
    sample.forEach((w, idx) => {
      const others = pickSmartLangDistractors(
        w,
        stWords.filter((x) => x.unitId === w.unitId),
        stWords,
        3,
        st.id * 19 + idx * 11,
        idx === 1,
        undefined,
        { lang },
      );
      qs.push({
        id: `${lang}-place-s${st.id}-${idx}`,
        kind: idx === 0 ? 'listen-meaning' : 'listen-target',
        badge: `Xếp cấp · ${st.shortLabel}`,
        promptVi: idx === 0 ? 'Chọn nghĩa tiếng Việt đúng của từ sau:' : 'Nghe âm thanh và chọn đúng từ tương ứng:',
        targetText: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        meaningVi: w.meaningVi,
        options:
          idx === 0
            ? shuffleWithSeed<LangOption>(
                [
                  { label: normalizeOptionGlossForChoice(w.meaningVi), value: w.id },
                  ...others.map((x) => ({
                    label: normalizeOptionGlossForChoice(x.meaningVi),
                    value: x.id,
                    diagTag: x.relation.primary,
                    relationTags: x.relation.tags,
                    diagDetail: x.relation.detail,
                  })),
                ],
                st.id * 23,
              )
            : shuffleWithSeed<LangOption>(
                [
                  { label: w.text, sub: xSubFallback(w), value: w.text },
                  ...others.map((x) => ({
                    label: x.text,
                    sub: xSubFallback(x),
                    value: x.text,
                    diagTag: x.relation.primary,
                    relationTags: x.relation.tags,
                    diagDetail: x.relation.detail,
                  })),
                ],
                st.id * 29,
              ),
        answer: idx === 0 ? w.id : w.text,
        explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
        hideHintsBeforeAnswer: idx === 1 || st.id >= 3,
        stageLevel: st.id,
      });
    });
  }
  return qs;
}

function xSubFallback(w: LangVocabItem): string {
  return w.phonetic;
}

export function buildLangHeartRecoverySession(
  course: LangCourseBundle,
  allowedPool?: LangVocabItem[],
  seedOverride?: number,
): LangQuestion[] {
  const lang = course.lang;
  const lp = loadLangProgress(lang);
  const seed = seedOverride ?? (Date.now() % 997) + 13;

  // Chốt chặn cứng taught_set cho đường phụ hồi tim (YL-002):
  // Nếu không truyền allowedPool, chỉ gom từ của các bước đã hoàn thành (hoặc unit 1 bước 1 nếu người mới).
  let effectivePool: LangVocabItem[];
  if (allowedPool && allowedPool.length > 0) {
    effectivePool = allowedPool;
  } else {
    const completedSet = new Set(lp.completedSteps);
    const taught: LangVocabItem[] = [];
    const seen = new Set<string>();
    for (const u of course.units) {
      const micros = buildLangMicroLessons(u, [], lang);
      for (const m of micros) {
        if (completedSet.has(`u${u.id}:s${m.stepIndex}`) || lp.legendaryUnits.includes(u.id)) {
          for (const w of m.words) {
            if (!seen.has(w.id)) {
              seen.add(w.id);
              taught.push(w);
            }
          }
        }
      }
    }
    effectivePool = taught.length >= 4 ? taught : (buildLangMicroLessons(course.units[0], [], lang)[0]?.words ?? course.units[0].words.slice(0, 6));
  }

  const sample = shuffleWithSeed(effectivePool, seed).slice(0, 5);
  const qs: LangQuestion[] = [];
  sample.slice(0, 4).forEach((w, idx) => {
    const dist = pickSmartLangDistractors(
      w,
      effectivePool.filter((x) => x.unitId === w.unitId),
      effectivePool,
      3,
      idx * 31 + 5,
      true,
      effectivePool,
      { lang, allowUntaughtFallback: false },
    );
    qs.push({
      id: `${lang}-heal-${w.id}-${idx}`,
      kind: 'listen-meaning',
      badge: `Ôn hồi Tim · Câu ${idx + 1}/5`,
      promptVi: 'Trả lời đúng để hồi Tim miễn phí:',
      targetText: w.text,
      reading: w.reading,
      phonetic: w.phonetic,
      meaningVi: w.meaningVi,
      options: shuffleWithSeed<LangOption>(
        [
          { label: normalizeOptionGlossForChoice(w.meaningVi), value: w.id },
          ...dist.map((x) => ({
            label: normalizeOptionGlossForChoice(x.meaningVi),
            value: x.id,
            diagTag: x.relation.primary,
            relationTags: x.relation.tags,
            diagDetail: x.relation.detail,
            untaught: x.relation.untaught,
          })),
        ],
        idx * 17 + 9,
      ),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
      sourceWord: w,
    });
  });
  const healPairs: LangVocabItem[] = [];
  const seenHealTgt = new Set<string>();
  const seenHealVi = new Set<string>();
  for (const w of [...sample, ...shuffleWithSeed(effectivePool, seed + 41)]) {
    if (healPairs.length >= 4) break;
    const tk = w.text.trim().toLowerCase();
    const vk = w.meaningVi.trim().toLowerCase();
    if (seenHealTgt.has(tk) || seenHealVi.has(vk)) continue;
    if (healPairs.some((prev) => detectSenseOverlap(prev.meaningVi, w.meaningVi))) continue;
    seenHealTgt.add(tk);
    seenHealVi.add(vk);
    healPairs.push(w);
  }
  if (healPairs.length >= 3) {
    qs.push({
      id: `${lang}-heal-mp`,
      kind: 'match-pairs',
      badge: 'Ôn hồi Tim · Chốt ghép cặp (5/5)',
      promptVi: 'Ghép nhanh 4 cặp từ để hoàn tất hồi Tim:',
      pairs: healPairs.map((w) => ({ id: w.id, target: w.text, reading: w.reading, phonetic: w.phonetic, vi: w.meaningVi })),
      answer: 'ALL_MATCHED',
      explainVi: 'Hoàn hảo! Bạn đã hồi đầy Tim học tập.',
    });
  }
  return qs;
}
