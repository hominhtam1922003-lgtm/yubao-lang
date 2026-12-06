/**
 * Lõi Sư Phạm Đa Ngôn Ngữ (`langCourseEngine.ts`) — Lazy Dynamic Import từng ngôn ngữ!
 * - Trường Hoa Ngữ tải 0 byte dữ liệu Anh/Nhật; Trường Anh tải 0 byte dữ liệu Nhật và ngược lại.
 * - Hỗ trợ đầy đủ 8 dạng bài: listen-meaning, listen-target, match-pairs, pattern-cloze,
 *   listen-tap (nghe câu xếp thẻ), translate-to-vi, translate-to-target, quick-speak.
 * - Tích hợp Smart Mistake Coach Việt→Anh / Việt→Nhật & Ôn 5 câu hồi Tim.
 */

import type { LangCode, LangCourseBundle, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import { shuffleWithSeed } from '../utils/shuffle';
import { fetchSealedContentJson } from './contentVault';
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
  try {
    const raw = await fetchSealedContentJson<LangVocabItem[] | { words?: LangVocabItem[] }>(
      `content/${lang}/stage-${stage}/words.json`,
    );
    if (!raw) return [];
    const list: LangVocabItem[] = Array.isArray(raw)
      ? raw
      : Array.isArray(raw.words)
        ? raw.words
        : [];
    stageWordsCache.set(key, list);
    return list;
  } catch {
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

export function buildLangMicroLessons(
  unit: LangUnit,
  stageExtra: LangVocabItem[] = [],
  lang?: LangCode,
): LangMicroLesson[] {
  const words = mergeUnitWords(unit, stageExtra);
  if (words.length === 0) return [];
  const numChunks = words.length <= 6 ? 1 : Math.ceil(words.length / 6);
  const expandTitle = lang === 'ja' ? 'Mở rộng JLPT' : lang === 'en' ? 'Mở rộng CEFR' : 'Mở rộng chuyên sâu';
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
  | 'listen-target'
  | 'listen-tap'
  | 'match-pairs'
  | 'pattern-cloze'
  | 'translate-to-vi'
  | 'translate-to-target'
  | 'quick-speak';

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
  options?: { label: string; sub?: string; value: string }[];
  pairs?: { id: string; target: string; reading?: string; phonetic?: string; vi: string }[];
  bankTiles?: string[];
  answer: string;
  explainVi: string;
  coachTipVi?: string;
  sourceWord?: LangVocabItem;
  hideHintsBeforeAnswer?: boolean;
  stageLevel?: number;
  isRetry?: boolean;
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

const EN_CRITICAL_WORDS = new Set(['not', 'no', 'never', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of']);

export function gradeLangTargetAnswer(
  lang: LangCode,
  userRaw: string,
  expectedTarget: string,
  expectedReading?: string,
  expectedRomaji?: string,
): { ok: boolean; note?: string } {
  if (lang === 'en') {
    const u = normalizeEn(userRaw);
    const e = normalizeEn(expectedTarget);
    if (!u) return { ok: false };
    if (u === e) return { ok: true };
    const uWords = u.split(' ');
    const eWords = e.split(' ');
    // Chỉ châm chước lỗi đánh máy 1 ký tự khi cùng số từ, câu dài >= 8 ký tự và không lệch từ khóa ngữ pháp/phủ định
    if (e.length >= 8 && uWords.length === eWords.length && levenshtein(u, e) <= 1) {
      const hasCriticalMismatch = eWords.some(
        (ew, idx) => (EN_CRITICAL_WORDS.has(ew) || EN_CRITICAL_WORDS.has(uWords[idx])) && ew !== uWords[idx],
      );
      if (!hasCriticalMismatch) {
        return { ok: true, note: `Gần chuẩn tuyệt đối (chú ý chính tả: "${expectedTarget}").` };
      }
    }
    return { ok: false };
  }

  const u = normalizeJa(userRaw);
  if (!u) return { ok: false };
  const exactCands = [expectedTarget, expectedReading, expectedRomaji]
    .filter((x): x is string => Boolean(x))
    .map(normalizeJa);
  if (exactCands.some((c) => c === u)) return { ok: true };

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
  fallbackTip?: string;
}): string | undefined {
  const { lang, userRaw = '', expectedTarget = '', fallbackTip } = opts;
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

export function splitLangTargetTiles(lang: LangCode, sentence: string): string[] {
  if (lang === 'en') {
    return sentence
      .replace(/[.,!?;:"“”]/g, '')
      .split(/\s+/)
      .filter(Boolean);
  }
  const clean = sentence.replace(/[。、！？「」\s]/g, '');
  const particles = new Set(['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ']);
  const out: string[] = [];
  let buf = '';
  for (const ch of Array.from(clean)) {
    if (particles.has(ch) && buf.length >= 1) {
      out.push(buf);
      out.push(ch);
      buf = '';
    } else {
      buf += ch;
      if (buf.length >= 4) {
        out.push(buf);
        buf = '';
      }
    }
  }
  if (buf) out.push(buf);
  return out.length >= 2 ? out : Array.from(clean);
}

function splitViTiles(sentenceVi: string): string[] {
  return sentenceVi
    .replace(/[.,!?;:"“”()]/g, '')
    .split(/\s+/)
    .filter(Boolean);
}

function pickExampleForWord(w: LangVocabItem, seed: number) {
  const all = [w.example, ...(w.examples ?? [])].filter((ex) => Boolean(ex?.target));
  if (all.length <= 1) return w.example;
  return all[Math.abs(seed) % all.length];
}

export function buildLangLessonSession(params: {
  lang: LangCode;
  unit: LangUnit;
  stepIndex: number;
  allCourseWords: LangVocabItem[];
  extraStageWords?: LangVocabItem[];
  isLegendary?: boolean;
  seed?: number;
}): LangQuestion[] {
  const { lang, unit, stepIndex, allCourseWords, extraStageWords = [], isLegendary = false } = params;
  const mergedWords = mergeUnitWords(unit, extraStageWords);
  const micro = buildLangMicroLessons(unit, extraStageWords, lang);
  const seed = params.seed ?? (unit.id * 97 + stepIndex * 31);
  const chosen = isLegendary
    ? shuffleWithSeed(mergedWords, seed + 5).slice(0, 8)
    : (micro[Math.min(micro.length - 1, Math.max(0, stepIndex - 1))]?.words ?? mergedWords.slice(0, 5));
  const pool = allCourseWords.length >= 8 ? allCourseWords : mergedWords;
  const qs: LangQuestion[] = [];

  const pickDistractors = (target: LangVocabItem, salt: number, count = 3): LangVocabItem[] => {
    const others = pool.filter((w) => w.id !== target.id && w.meaningVi !== target.meaningVi && w.text !== target.text);
    const sameUnit = others.filter((w) => w.unitId === target.unitId);
    const otherUnits = others.filter((w) => w.unitId !== target.unitId);
    const ranked = [...shuffleWithSeed(sameUnit, seed + salt), ...shuffleWithSeed(otherUnits, seed + salt + 7)];
    return ranked.slice(0, count);
  };

  // 1-2: Nạp từ mới (hoặc Nghe thuần nếu Legendary)
  chosen.slice(0, 2).forEach((w, idx) => {
    const dist = pickDistractors(w, 11 + idx * 17);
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
        options: shuffleWithSeed([w, ...dist], seed + 13 + idx).map((x) => ({
          label: x.text,
          sub: x.reading || x.phonetic,
          value: x.text,
        })),
        answer: w.text,
        explainVi: `${w.text} (${w.reading ? `${w.reading} · ` : ''}${w.phonetic}) = ${w.meaningVi}`,
        coachTipVi: w.noteVi || unit.grammar.vsVietnameseVi,
        sourceWord: w,
        hideHintsBeforeAnswer: true,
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
        options: shuffleWithSeed([w, ...dist], seed + 17 + idx).map((x) => ({
          label: x.meaningVi,
          value: x.id,
        })),
        answer: w.id,
        explainVi: `${w.text} (${w.reading ? `${w.reading} · ` : ''}${w.phonetic}) = ${w.meaningVi}`,
        coachTipVi: w.noteVi || (w.hanViet ? `Âm Hán–Việt: ${w.hanViet}` : undefined),
        sourceWord: w,
      });
    }
  });

  // 3: Ghép cặp 4x2
  if (chosen.length >= 3) {
    const pairList = chosen.slice(0, 4);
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

  // 4: Nghe thuần chọn từ
  const pureW = chosen[2] ?? chosen[0];
  if (pureW) {
    const dist = pickDistractors(pureW, 43);
    qs.push({
      id: `${lang}-lt-${pureW.id}`,
      kind: 'listen-target',
      badge: 'Nghe thuần · Luyện tai',
      promptVi: 'Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa nghe:',
      targetText: pureW.text,
      reading: pureW.reading,
      phonetic: pureW.phonetic,
      meaningVi: pureW.meaningVi,
      options: shuffleWithSeed([pureW, ...dist], seed + 47).map((x) => ({
        label: x.text,
        sub: x.reading || x.phonetic,
        value: x.text,
      })),
      answer: pureW.text,
      explainVi: `${pureW.text} (${pureW.phonetic}) = ${pureW.meaningVi}`,
      coachTipVi: pureW.noteVi,
      sourceWord: pureW,
      hideHintsBeforeAnswer: true,
    });
  }

  // 5: Nghe cả câu -> Xếp thẻ (Listen & Tap chuẩn Duolingo!)
  const ltWord = chosen[1] ?? chosen[0];
  const ltEx = ltWord ? pickExampleForWord(ltWord, seed + 5) : undefined;
  if (ltWord && ltEx?.target) {
    const tiles = splitLangTargetTiles(lang, ltEx.target);
    const extra = pickDistractors(ltWord, 53, 2).map((d) => d.text);
    qs.push({
      id: `${lang}-ltap-${ltWord.id}`,
      kind: 'listen-tap',
      badge: 'Nghe câu · Xếp thẻ (Listen & Tap)',
      promptVi: 'Nghe câu bản xứ (không hiện chữ mẫu) rồi chạm thẻ ghép lại đúng câu vừa nghe:',
      sentenceTarget: ltEx.target,
      sentenceReading: ltEx.reading,
      sentenceVi: ltEx.vi,
      bankTiles: shuffleWithSeed([...tiles, ...extra], seed + 55),
      answer: ltEx.target,
      explainVi: `${ltEx.target} — ${ltEx.vi}`,
      coachTipVi: unit.grammar.vsVietnameseVi,
      sourceWord: ltWord,
      hideHintsBeforeAnswer: true,
    });
  }

  // 6: Điền khung ngữ pháp (`patterns`)
  if (unit.patterns.length > 0) {
    const pat = unit.patterns[(stepIndex - 1) % unit.patterns.length];
    qs.push({
      id: `${lang}-pat-${pat.id}`,
      kind: 'pattern-cloze',
      badge: 'Mẫu câu ngữ pháp',
      promptVi: pat.promptVi,
      targetText: pat.frame.replace(/_{2,}/g, '＿＿'),
      sentenceTarget: pat.exampleTarget,
      sentenceVi: pat.exampleVi,
      options: shuffleWithSeed(pat.choices, seed + 59).map((c) => ({
        label: c.text,
        sub: c.sub ? `${c.sub} · ${c.vi}` : c.vi,
        value: c.text,
      })),
      answer: pat.answer,
      explainVi: `${pat.exampleTarget} — ${pat.exampleVi}`,
      coachTipVi: unit.grammar.commonMistakeVi,
    });
  }

  // 7: Dịch Ngoại ngữ -> Việt (kèm Tap-to-Peek)
  const wToVi = chosen.find((w) => w.example?.target) ?? chosen[0];
  if (wToVi) {
    const exViObj = pickExampleForWord(wToVi, seed + 19);
    const viToks = splitViTiles(exViObj.vi);
    const extraVi = ['tôi', 'bạn', 'rất', 'hôm nay', 'không', 'đi', 'thích'].filter(
      (x) => !viToks.some((t) => t.toLowerCase() === x),
    );
    qs.push({
      id: `${lang}-tovi-${wToVi.id}`,
      kind: 'translate-to-vi',
      badge: lang === 'en' ? 'Dịch Anh → Việt' : 'Dịch Nhật → Việt',
      promptVi: 'Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ để soi nghĩa):',
      sentenceTarget: exViObj.target,
      sentenceReading: exViObj.reading,
      sentenceVi: exViObj.vi,
      bankTiles: shuffleWithSeed([...viToks, ...extraVi.slice(0, 3)], seed + 71),
      answer: exViObj.vi,
      explainVi: `${exViObj.target} → "${exViObj.vi}"`,
      coachTipVi: unit.grammar.vsVietnameseVi,
      sourceWord: wToVi,
      hideHintsBeforeAnswer: isLegendary || unit.stage >= 3,
    });
  }

  // 8: Dịch Việt -> Ngoại ngữ
  const wToTarget = chosen[3] ?? chosen[1] ?? chosen[0];
  if (wToTarget) {
    const exTgtObj = pickExampleForWord(wToTarget, seed + 29);
    const targetToks = splitLangTargetTiles(lang, exTgtObj.target);
    const distractors = pickDistractors(wToTarget, 83, 2).map((d) => d.text);
    qs.push({
      id: `${lang}-totarget-${wToTarget.id}`,
      kind: 'translate-to-target',
      badge: lang === 'en' ? 'Dịch Việt → Anh' : 'Dịch Việt → Nhật',
      promptVi: `Dịch câu tiếng Việt sang ${lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật'} (chạm thẻ từ hoặc gõ phím):`,
      sentenceTarget: exTgtObj.target,
      sentenceReading: exTgtObj.reading,
      sentenceVi: exTgtObj.vi,
      bankTiles: shuffleWithSeed([...targetToks, ...distractors], seed + 89),
      answer: exTgtObj.target,
      explainVi: `${exTgtObj.target} — ${exTgtObj.vi}`,
      coachTipVi: unit.grammar.commonMistakeVi,
      sourceWord: wToTarget,
      hideHintsBeforeAnswer: isLegendary,
    });
  }

  // 9: Nói to chấm điểm
  const spW = chosen[chosen.length - 1] ?? chosen[0];
  if (spW) {
    qs.push({
      id: `${lang}-speak-${spW.id}`,
      kind: 'quick-speak',
      badge: 'Luyện nói · Chấm phát âm',
      promptVi: 'Nghe mẫu bản xứ rồi bấm micro đọc to để kiểm tra phát âm:',
      targetText: spW.example.target,
      reading: spW.example.reading,
      phonetic: spW.phonetic,
      meaningVi: spW.example.vi,
      answer: 'SPOKEN',
      explainVi: `${spW.example.target} — ${spW.example.vi}`,
      sourceWord: spW,
    });
  }

  return qs;
}

export function buildLangPlacementSession(course: LangCourseBundle): LangQuestion[] {
  const lang = course.lang;
  const allWords = course.units.flatMap((u) => u.words);
  const qs: LangQuestion[] = [];
  for (const st of course.stages) {
    const stUnits = course.units.filter((u) => u.stage === st.id);
    const stWords = stUnits.flatMap((u) => u.words);
    const sample = shuffleWithSeed(stWords, st.id * 41 + 7).slice(0, 2);
    sample.forEach((w, idx) => {
      const others = shuffleWithSeed(
        allWords.filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi),
        st.id * 19 + idx * 11,
      ).slice(0, 3);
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
            ? shuffleWithSeed([w, ...others], st.id * 23).map((x) => ({ label: x.meaningVi, value: x.id }))
            : shuffleWithSeed([w, ...others], st.id * 29).map((x) => ({ label: x.text, sub: x.phonetic, value: x.text })),
        answer: idx === 0 ? w.id : w.text,
        explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
        hideHintsBeforeAnswer: idx === 1 || st.id >= 3,
        stageLevel: st.id,
      });
    });
  }
  return qs;
}

export function buildLangHeartRecoverySession(course: LangCourseBundle): LangQuestion[] {
  const lang = course.lang;
  const allWords = course.units.flatMap((u) => u.words);
  const lp = loadLangProgress(lang);
  const sample = shuffleWithSeed(allWords, (Date.now() % 997) + 13).slice(0, 5);
  const qs: LangQuestion[] = [];
  sample.slice(0, 4).forEach((w, idx) => {
    const dist = shuffleWithSeed(
      allWords.filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi),
      idx * 31 + 5,
    ).slice(0, 3);
    qs.push({
      id: `${lang}-heal-${w.id}-${idx}`,
      kind: 'listen-meaning',
      badge: `Ôn hồi Tim · Câu ${idx + 1}/5`,
      promptVi: 'Trả lời đúng để hồi Tim miễn phí:',
      targetText: w.text,
      reading: w.reading,
      phonetic: w.phonetic,
      meaningVi: w.meaningVi,
      options: shuffleWithSeed([w, ...dist], idx * 17 + 9).map((x) => ({ label: x.meaningVi, value: x.id })),
      answer: w.id,
      explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
    });
  });
  void lp;
  qs.push({
    id: `${lang}-heal-mp`,
    kind: 'match-pairs',
    badge: 'Ôn hồi Tim · Chốt ghép cặp (5/5)',
    promptVi: 'Ghép nhanh 4 cặp từ để hoàn tất hồi Tim:',
    pairs: sample.slice(0, 4).map((w) => ({ id: w.id, target: w.text, reading: w.reading, phonetic: w.phonetic, vi: w.meaningVi })),
    answer: 'ALL_MATCHED',
    explainVi: 'Hoàn hảo! Bạn đã hồi đầy Tim học tập.',
  });
  return qs;
}
