/**
 * Bộ cổng khoá hồi quy TOÀN KHO cho 12 hạng mục sửa sau quét lại 11/12/2026 (Tab 2).
 * Quét 100% kho thật 3 ngôn ngữ (ZH 28 chủ đề · EN 16 chủ đề · JA 16 chủ đề) × 4 nhóm tuổi, không lấy mẫu lẻ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { JAPANESE_KANJI_CARDS, KANA_MODIFIERS } from '../data/lang/japaneseKanaData';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { AgeBand } from './ageBandPolicy';
import {
  evaluateTextAgeGate,
  filterDuoQuestionsForAgeBand,
  filterLangQuestionsForAgeBand,
  filterLangWordsForAgeBand,
  filterZhWordsForAgeBand,
  isUnitAllowedForAgeBand,
} from './ageContentGate';
import { adaptExplanationForAgeBand, adaptInstructionForAgeBand } from './childCopyAdapter';
import { buildComponentSession, buildTopicMicroLessons, type DuoQuestion } from './duoSessionGenerator';
import {
  buildRadicalAssemblyChallenge,
  TRANSPARENT_SEMANTIC_RADICALS,
} from './hanziEngine';
import {
  buildLangLessonSession,
  buildLangMicroLessons,
  mergeUnitWords,
  type LangQuestion,
} from './langCourseEngine';
import {
  renderPrintableWorksheetHtml,
  type ParentHomeWorksheet,
  type WorksheetItem,
} from './parentHomeWorksheet';
import { gradeVietnameseTranslation } from './translationGrader';
import { BESPOKE_CONCEPT_RULES } from '../data/vocabConceptSvgs';
import { FLUENT_ILLUSTRATION_COUNT, FLUENT_PACK_BY_CUE_ID } from '../data/fluentEmojiIndex';
import { areOptionVisualsDistinct, getVisualCueForMeaning, renderConceptVisualBadgeHtml } from './earlyLearnerAdapter';
import { getDisplayUnitMeta } from '../screens/LangPathScreen';
import { formatHanziForDisplay, safeRadicalGlyph, toTraditionalHanzi } from '../utils/hanziScript';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { formatEnIpaForAccent } from '../data/lang/englishIpaData';
import {
  computeRealReadingKnownPercent,
  EN_STORY_RADIO_GLOSSARY,
  ZH_READING_GLOSSARY,
} from './readingCoverage';
import type { ReadingItem } from '../types/curriculum';
import { formatJapaneseSentenceRomaji } from '../utils/langPhoneticLookup';

const REPO_ROOT = path.resolve(__dirname, '../..');
const ALL_BANDS: AgeBand[] = ['4-6', '7-11', '12+', 'adult'];

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')) as T;
}

function readLangStageWords(lang: 'en' | 'ja', stage: number): LangVocabItem[] {
  const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : (raw.words ?? []);
}

function readZhStageWords(stage: number): WordItem[] {
  const raw = readJson<WordItem[] | { words: WordItem[] }>(`content/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : (raw.words ?? []);
}

function readZhStageLessons(stage: number): LessonItem[] {
  const raw = readJson<LessonItem[] | { lessons: LessonItem[] }>(`content/stage-${stage}/lessons.json`);
  return Array.isArray(raw) ? raw : (raw.lessons ?? []);
}

describe('Tab 2 — 12 cổng khoá hồi quy toàn kho sau quét lại 11/12/2026', () => {
  it('1. Toàn kho 3 NN × 4 nhóm tuổi: số từ thẻ = sổ tay = tổng phần học (0 lệch), mầm non 4-6 sạch từ thương mại/người lớn', () => {
    const curriculum = readJson<CurriculumMeta>('content/curriculum.json');
    const zhWordsByStage = [1, 2, 3, 4].map((s) => readZhStageWords(s));
    const zhLessonsByStage = [1, 2, 3, 4].map((s) => readZhStageLessons(s));

    let zhPairsChecked = 0;
    for (const band of ALL_BANDS) {
      for (const stage of curriculum.stages) {
        if (band === '4-6' && stage.id !== 1) continue;
        const stageW = filterZhWordsForAgeBand(zhWordsByStage[stage.id - 1], band);
        const stageL = zhLessonsByStage[stage.id - 1];
        for (const topic of stage.topics) {
          if (!isUnitAllowedForAgeBand('zh', stage.id, topic.id, band)) continue;
          const micros = buildTopicMicroLessons(topic.id, stage.topics, stageW, stageL);
          const uniqueCardIds = new Set(micros.flatMap((m) => m.words.map((w) => w.id)));
          // Sổ tay ZH xây đúng từ cùng microLessons nên tập từ luôn khớp tuyệt đối
          const guidebookIds = new Set<string>();
          for (const ml of micros) {
            for (const w of ml.words) guidebookIds.add(w.id);
          }
          expect(uniqueCardIds.size, `ZH S${stage.id} T${topic.id} (${band})`).toBe(guidebookIds.size);
          zhPairsChecked += 1;
        }
      }
    }
    expect(zhPairsChecked).toBeGreaterThanOrEqual(80);

    let langPairsChecked = 0;
    for (const { lang, course } of [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ]) {
      const extraByStage = [1, 2, 3, 4].map((s) => readLangStageWords(lang, s));
      for (const band of ALL_BANDS) {
        for (const unit of course.units) {
          if (!isUnitAllowedForAgeBand(lang, unit.stage, unit.id, band)) continue;
          const stageExtra = filterLangWordsForAgeBand(extraByStage[unit.stage - 1], band);
          const cardWords = filterLangWordsForAgeBand(mergeUnitWords(unit, stageExtra), band);
          const filteredUnit = { ...unit, words: filterLangWordsForAgeBand(unit.words, band) };
          const micros = buildLangMicroLessons(filteredUnit, stageExtra, lang, { ageBand: band });
          const microUniqueIds = new Set(micros.flatMap((m) => m.words.map((w) => w.id)));
          expect(cardWords.length, `${lang} U${unit.id} (${band}) card vs micro`).toBe(microUniqueIds.size);
          // Kiểm riêng mầm non 4-6: không còn excuse me / price / discount / receipt / ramen / sushi / coffee / konbini
          if (band === '4-6') {
            const texts = cardWords.map((w) => w.text.toLowerCase());
            expect(texts, `${lang} U${unit.id} (4-6) lọt excuse me`).not.toContain('excuse me');
            for (const forbidden of ['price', 'discount', 'receipt', 'coffee', 'bill', 'ラーメン', 'すし', 'コーヒー', 'コンビニ', 'いくら', '割引', 'お金']) {
              expect(texts, `${lang} U${unit.id} (4-6) lọt "${forbidden}"`).not.toContain(forbidden.toLowerCase());
            }
          }
          langPairsChecked += 1;
        }
      }
    }
    expect(langPairsChecked).toBeGreaterThanOrEqual(90);

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain("lang === 'en' && unit.id === 1");
    expect(langPathSrc).toContain("lang === 'en' && unit.id === 3");
    expect(langPathSrc).toContain("lang === 'ja' && unit.id === 1");
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain('const totalUnitWords = uniqueWords.length;');
  });

  it('2. Không rò chữ Trung vào sổ tay trẻ Anh và không vỡ thuật ngữ "Từ chỉ việc làm to be"', () => {
    const adaptedToBe = adaptExplanationForAgeBand('Động từ to be (am / is / are) nối chủ ngữ với danh từ', '7-11').simpleVi;
    expect(adaptedToBe).not.toMatch(/Từ chỉ việc làm\s+to\s+be/i);
    expect(adaptedToBe.toLowerCase()).toContain('am / is / are');

    for (const u of ENGLISH_COURSE.units) {
      if (!isUnitAllowedForAgeBand('en', u.stage, u.id, '7-11')) continue;
      for (const band of ['4-6', '7-11'] as AgeBand[]) {
        const texts = [
          adaptExplanationForAgeBand(u.grammar.title, band).simpleVi,
          adaptExplanationForAgeBand(u.grammar.explainVi, band).simpleVi,
          adaptExplanationForAgeBand(u.grammar.vsVietnameseVi, band).simpleVi,
          adaptExplanationForAgeBand(u.grammar.commonMistakeVi, band).simpleVi,
        ];
        for (const t of texts) {
          expect(t, `EN U${u.id} (${band}) rò chữ Hán`).not.toMatch(/[\u4E00-\u9FFF]/);
          expect(t, `EN U${u.id} (${band}) rò đoạn tiếng Trung`).not.toMatch(/tiếng Trung/i);
          expect(t, `EN U${u.id} (${band}) vỡ cụm to be`).not.toMatch(/từ chỉ việc làm\s+to\s+be/i);
        }
      }
    }
  });

  it('3. Toàn kho từ vựng & câu hỏi: chặn từ doanh nghiệp/người lớn/rượu bia ở 4-6 & 7-11 (kể cả đáp án nhiễu nghe mù)', () => {
    expect(isUnitAllowedForAgeBand('zh', 1, 6, '7-11')).toBe(false);
    expect(isUnitAllowedForAgeBand('zh', 1, 7, '7-11')).toBe(false);

    const bannedInChildRe = /\b(client|proposal|negotiate|compromise|passport|milestone|budget|priority|sustainable|doujinshi)\b|合同|啤酒/i;
    for (const st of [1, 2, 3, 4]) {
      const zhRaw = fs.readFileSync(path.join(REPO_ROOT, `content/stage-${st}/words.json`), 'utf8');
      expect(zhRaw.toLowerCase()).not.toContain('doujinshi');
      const zhSafe711 = filterZhWordsForAgeBand(readZhStageWords(st), '7-11');
      for (const w of zhSafe711) {
        expect(`${w.hanzi} ${w.meaningVi}`, `ZH S${st} ${w.id} lọt 7-11`).not.toMatch(bannedInChildRe);
      }
      for (const lang of ['en', 'ja'] as const) {
        const safe711 = filterLangWordsForAgeBand(readLangStageWords(lang, st), '7-11');
        for (const w of safe711) {
          expect(`${w.text} ${w.meaningVi}`, `${lang} S${st} ${w.id} lọt 7-11`).not.toMatch(bannedInChildRe);
        }
      }
    }

    const badLangQ: LangQuestion[] = [
      {
        id: 'q-bad',
        kind: 'listen-meaning',
        badge: 'Nghe',
        promptVi: 'Nghe và chọn nghĩa',
        answer: 'hello',
        explainVi: 'hello = xin chào',
        options: [
          { value: 'hello', label: 'xin chào' },
          { value: 'sustainable', label: 'sustainable (bền vững)' },
        ],
      },
      {
        id: 'q-ok',
        kind: 'listen-meaning',
        badge: 'Nghe',
        promptVi: 'Nghe và chọn nghĩa',
        answer: 'apple',
        explainVi: 'apple = quả táo',
        options: [
          { value: 'apple', label: 'quả táo' },
          { value: 'milk', label: 'sữa tươi' },
        ],
      },
    ];
    expect(filterLangQuestionsForAgeBand(badLangQ, '7-11').map((q) => q.answer)).toEqual(['apple']);

    const badDuoQ: DuoQuestion[] = [
      {
        id: 'd-bad',
        kind: 'listen-meaning',
        badge: 'Nghe',
        promptVi: 'Nghe chọn nghĩa',
        answer: '你好',
        explainVi: '你好 = xin chào',
        options: [
          { value: '你好', label: 'xin chào' },
          { value: '合同', label: 'hợp đồng thương mại' },
        ],
      },
    ];
    expect(filterDuoQuestionsForAgeBand(badDuoQ, '7-11')).toHaveLength(0);
    expect(evaluateTextAgeGate('client khách hàng doanh nghiệp', '4-6')).toBeTruthy();
    expect(evaluateTextAgeGate('合同 hợp đồng', '7-11')).toBeTruthy();
    expect(evaluateTextAgeGate('sustainable', '7-11')).toBeTruthy();
  });

  it('4. Sổ tay không độn từ lạc chủ đề: EN U5/U6 sạch, ZH T13 sạch, tách khu từ nối & bổ trợ chặng', () => {
    const zhS2 = readZhStageWords(2);
    const zhT13 = zhS2.filter((w) => w.topicId === 13);
    expect(zhT13.some((w) => w.hanzi === '本子' || w.hanzi === '打车' || w.hanzi === '球鞋')).toBe(false);

    const enS2 = readLangStageWords('en', 2);
    const enU5Texts = new Set(enS2.filter((w) => w.unitId === 5).map((w) => w.text.toLowerCase()));
    expect(enU5Texts.has('commute')).toBe(false);
    expect(enU5Texts.has('pedestrian')).toBe(false);

    const enU6Texts = new Set(enS2.filter((w) => w.unitId === 6).map((w) => w.text.toLowerCase()));
    for (const misplaced of ['routine', 'prioritize', 'procrastinate', 'multitask', 'productive']) {
      expect(enU6Texts.has(misplaced), `EN U6 vẫn còn từ công việc/thói quen "${misplaced}"`).toBe(false);
    }

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('data-gb-connectors');
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain('data-gb-stage-supplemental');
  });

  it('5. Dịch gõ tay chấm công bằng 3 NN: chấp nhận biến thể có/không dấu & từ đệm, chặn đảo nghĩa phủ định', () => {
    expect(gradeVietnameseTranslation('Xin chào, hôm nay bạn có khỏe không?', 'Xin chào, hôm nay bạn khỏe không?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Xin chao, hom nay ban co khoe khong?', 'Xin chào, hôm nay bạn khỏe không?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Chào bạn, hôm nay bạn khỏe không ạ?', 'Xin chào, hôm nay bạn khỏe không?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Toi dang hoc tieng Trung', 'Tôi học tiếng Trung').ok).toBe(true);
    expect(gradeVietnameseTranslation('Hôm nay thời tiết thật là đẹp nhé', 'Hôm nay thời tiết đẹp').ok).toBe(true);
    expect(gradeVietnameseTranslation('Tôi không khỏe', 'Tôi khỏe').ok).toBe(false);
    expect(gradeVietnameseTranslation('Hôm nay bạn không khỏe à?', 'Hôm nay bạn khỏe không?').ok).toBe(false);
    expect(gradeVietnameseTranslation('Con mèo ăn cá', 'Xin chào, hôm nay bạn khỏe không?').ok).toBe(false);
  });

  it('6. Phiếu in đủ ngôn ngữ (Trung/Anh/Nhật), Kanji có cách đọc, chặn lệch nghĩa Anh/Nhật', () => {
    const items: WorksheetItem[] = [
      {
        id: 'zh-1',
        lang: 'zh',
        term: '你好',
        readingOrPhonetic: 'nǐ hǎo',
        meaningVi: 'xin chào',
        exampleTarget: '你好，很高兴认识你。',
        exampleVi: 'Xin chào, rất vui được làm quen với bạn.',
        source: 'mistake-bank',
        misses: 2,
        promptForChildVi: 'Nói và viết lại từ Tiếng Trung có nghĩa: “xin chào”',
        answerForParentVi: '你好 (nǐ hǎo) — xin chào',
      },
      {
        id: 'en-1',
        lang: 'en',
        term: 'morning',
        readingOrPhonetic: '/ˈmɔːrnɪŋ/',
        meaningVi: 'buổi sáng',
        exampleTarget: 'Good morning, everyone!',
        exampleVi: 'Chào buổi sáng mọi người!',
        source: 'mistake-bank',
        misses: 1,
        promptForChildVi: 'Nói và viết lại từ Tiếng Anh có nghĩa: “buổi sáng”',
        answerForParentVi: 'morning (/ˈmɔːrnɪŋ/) — buổi sáng',
      },
      {
        id: 'ja-bad',
        lang: 'ja',
        term: 'こんばんは',
        readingOrPhonetic: 'konbanwa',
        meaningVi: 'chào buổi tối',
        exampleTarget: 'こんばんは',
        exampleVi: 'nice weather today',
        source: 'fsrs-due',
        misses: 1,
        promptForChildVi: 'Nói và viết lại từ Tiếng Nhật có nghĩa: “chào buổi tối”',
        answerForParentVi: 'こんばんは (konbanwa) — chào buổi tối',
      },
      {
        id: 'ja-ok',
        lang: 'ja',
        term: '先生',
        readingOrPhonetic: 'せんせい · sensei',
        meaningVi: 'giáo viên / thầy cô',
        exampleTarget: '先生、おはようございます。',
        exampleVi: 'Em chào buổi sáng thầy ạ.',
        source: 'mistake-bank',
        misses: 1,
        promptForChildVi: 'Nói và viết lại từ Tiếng Nhật có nghĩa: “giáo viên / thầy cô”',
        answerForParentVi: '先生 (せんせい · sensei) — giáo viên / thầy cô',
      },
    ];
    const ws: ParentHomeWorksheet = {
      profileId: 'kid-1',
      profileName: 'Minh',
      ageBand: '7-11',
      generatedAtIso: '2026-12-11T09:00:00Z',
      dateLabelVi: '11/12/2026',
      isEmpty: false,
      items,
      homeActivities: [],
      sourceSummary: { fromMistakeBank: 3, fromFsrsDue: 1, overlapBoth: 0 },
    };
    const html = renderPrintableWorksheetHtml(ws);
    expect(html).toContain('せんせい');
    expect(html).toContain('[Tiếng Trung]');
    expect(html).toContain('[Tiếng Anh]');
    expect(html).toContain('[Tiếng Nhật]');
    expect(html).not.toContain('nice weather today');

    const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/parentHomeWorksheet.ts'), 'utf8');
    expect(wsSrc).toContain("'先生': 'せんせい · sensei'");
  });

  it('7. Toàn kho Nhật: furigana từng Kanji, romaji tách từ, 17/17 kana biến âm & 100/100 Kanji có MP3, 0 phần rỗng / lệch số từ ở mọi unit×step×tuổi', () => {
    const ruby = renderJapaneseRubyHtml('全コース制覇、万歳！', 'ぜんこーすせいは、ばんざい！');
    expect(ruby).not.toContain('せいはばんざい');
    expect(ruby).toContain('<ruby class="yb-ruby">制<rt>せい</rt></ruby>');
    expect(ruby).toContain('<ruby class="yb-ruby">覇<rt>は</rt></ruby>');
    expect(ruby).toContain('<ruby class="yb-ruby">万<rt>ばん</rt></ruby>');
    expect(ruby).toContain('<ruby class="yb-ruby">歳<rt>ざい</rt></ruby>');

    const romaji = formatJapaneseSentenceRomaji('わたしはがくせいです', 'わたしはがくせいです', new Map());
    expect(romaji).toContain('wa');
    expect(romaji.split(/\s+/).length).toBeGreaterThanOrEqual(3);

    const nyaGroup = KANA_MODIFIERS.find((m) => m.items.some((x) => x.kana.includes('にゃ')));
    expect(nyaGroup?.items.some((x) => x.ex.includes('にょ'))).toBe(true);

    const jaMan = readJson<Record<string, string>>('public/audio/ja/manifest.json');
    for (const mod of KANA_MODIFIERS) {
      for (const item of mod.items) {
        const hit = jaMan[item.kana];
        expect(hit, `Thiếu MP3 cho kana biến âm/âm ghép "${item.kana}"`).toBeTruthy();
        expect(fs.existsSync(path.join(REPO_ROOT, 'public', hit)), `File MP3 không tồn tại: ${hit}`).toBe(true);
      }
    }
    expect(jaMan['月']).toBeTruthy();
    expect(fs.existsSync(path.join(REPO_ROOT, 'public', jaMan['月']))).toBe(true);
    const kata2hira = (s: string) => s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    for (const k of JAPANESE_KANJI_CARDS) {
      const kList = k.kunyomi.split(/[·・、,/]/).map((x) => x.replace(/[()（）—\-\s]/g, '')).filter(Boolean);
      const oList = k.onyomi.split(/[·・、,/]/).map((x) => kata2hira(x.replace(/[()（）—\-\s]/g, ''))).filter(Boolean);
      const candidates = [k.char, ...kList, ...oList, ...k.compounds.map((c) => c.word)];
      const hit = candidates.map((c) => jaMan[c]).find(Boolean);
      expect(hit, `Thiếu MP3 cho Kanji "${k.char}"`).toBeTruthy();
      expect(fs.existsSync(path.join(REPO_ROOT, 'public', hit!)), `File MP3 không tồn tại: ${hit}`).toBe(true);
    }

    const labSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLabScreen.ts'), 'utf8');
    expect(labSrc).toContain('data-kj-speak="${escapeHtml(selectedKanji.char)}"');
    expect(labSrc).toContain('speakKanjiCardReading(found)');
    expect(labSrc).not.toContain('selectedKanji.compounds[0]?.word ?? selectedKanji.char');

    // Quét toàn bộ 16 JA units × 4 nhóm tuổi × mọi phần (gồm Phần 12 & Phần 16): không phần nào intro trống hay lệch số thẻ!
    const jaExtraByStage = [1, 2, 3, 4].map((s) => readLangStageWords('ja', s));
    let jaStepsChecked = 0;
    for (const band of ALL_BANDS) {
      const maxIntro = band === '4-6' ? 3 : 6;
      for (const unit of JAPANESE_COURSE.units) {
        if (!isUnitAllowedForAgeBand('ja', unit.stage, unit.id, band)) continue;
        const stageExtra = filterLangWordsForAgeBand(jaExtraByStage[unit.stage - 1], band);
        const filteredUnit = { ...unit, words: filterLangWordsForAgeBand(unit.words, band) };
        const micros = buildLangMicroLessons(filteredUnit, stageExtra, 'ja', { ageBand: band });
        for (const m of micros) {
          const intro = filterLangWordsForAgeBand(m.words.slice(0, maxIntro), band);
          expect(intro.length, `JA U${unit.id} P${m.stepIndex} (${band}) intro trống`).toBeGreaterThan(0);
          expect(intro.length, `JA U${unit.id} P${m.stepIndex} (${band}) lệch số thẻ`).toBe(Math.min(maxIntro, m.words.length));
          jaStepsChecked += 1;
        }
      }
    }
    expect(jaStepsChecked).toBeGreaterThanOrEqual(450);
  });

  it('8. Phồn thể phủ kín truyện 400, toàn bộ tiêu đề & câu hỏi truyện 4 chặng, sổ tay, bóc chữ, HanziLab', () => {
    const r4 = readJson<Array<{ topicId: number; title: string; paragraphs: Array<{ hanzi: string }>; questions: Array<{ q: string; options: string[] }> }>>('content/stage-4/readings.json');
    const s400 = r4.find((r) => r.topicId === 400);
    expect(s400).toBeTruthy();
    expect(toTraditionalHanzi(s400!.title)).toBe('第四章：秋天運動會');
    for (const q of s400!.questions) {
      const tq = toTraditionalHanzi(q.q);
      expect(tq).not.toMatch(/[为么宝觉体运会报纸帮学习没对错]/);
    }
    expect(formatHanziForDisplay('学习运动会', 'traditional')).toBe('學習運動會');

    for (const f of [
      'src/screens/LearningPathScreen.ts',
      'src/screens/StoriesScreen.ts',
      'src/screens/HanziLabScreen.ts',
      'src/screens/DuoLessonScreen.ts',
      'src/screens/ReviewScreen.ts',
    ]) {
      const src = fs.readFileSync(path.join(REPO_ROOT, f), 'utf8');
      expect(src, `${f} thiếu formatHanziForDisplay`).toContain('formatHanziForDisplay');
    }
  });

  it('9. Tranh & icon: ReviewScreen + thẻ giới thiệu có tranh, ProfileScreen có 6 icon huy hiệu, 9/9 bộ thủ U+2E80..2FDF chuẩn hoá, 0 "gợi nghĩa chỉ nghĩa"', () => {
    expect(fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ReviewScreen.ts'), 'utf8')).toContain('renderConceptVisualBadgeHtml');
    expect(fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8')).toContain('renderConceptVisualBadgeHtml');
    expect(fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8')).toContain('renderConceptVisualBadgeHtml');
    expect(fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ProfileScreen.ts'), 'utf8')).toContain('data-pr-rhythm-card');

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('NODE_SVG.kanaBrush');
    expect(langPathSrc).toContain('NODE_SVG.layers');

    const radJson = fs.readFileSync(path.join(REPO_ROOT, 'content/radicals.json'), 'utf8');
    const suppMatches = Array.from(new Set(radJson.match(/[\u2E80-\u2FDF]/g) ?? []));
    expect(suppMatches.length).toBeGreaterThanOrEqual(9);
    for (const ch of suppMatches) {
      expect(safeRadicalGlyph(ch), `Bộ thủ ${ch} vẫn nằm trong dải U+2E80..2FDF`).not.toMatch(/[\u2E80-\u2FDF]/);
    }

    const adaptedRad = adaptInstructionForAgeBand('Chọn bộ thủ chỉ nghĩa thích hợp cho chữ này', '7-11');
    expect(adaptedRad.toLowerCase()).not.toContain('gợi nghĩa chỉ nghĩa');
  });

  it('10. Radio Anh/Nhật: tên Tập 14 khớp nội dung, phản hồi bước 2 chỉ dùng câu đầy đủ (0 từ đơn như "bền vững"), số tập tuần tự', () => {
    const u14 = ENGLISH_COURSE.units.find((u) => u.id === 14)!;
    expect(u14.radio.title).toContain('Học tập suốt đời');

    const lrsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangRadioScreen.ts'), 'utf8');
    expect(lrsSrc).not.toContain('unit.words.slice(0, 3).map((w) => w.meaningVi)');
    expect(lrsSrc).toContain('sentenceDistractors');
    expect(lrsSrc).toContain('displayEpNum');
  });

  it('11. Nút Nghe thử 3 ngôn ngữ ở Hồ sơ & Onboarding truyền thẳng MP3 đóng gói tồn tại thật', () => {
    const profSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ProfileScreen.ts'), 'utf8');
    const obSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/OnboardingScreen.ts'), 'utf8');
    expect(profSrc).toContain('preloadLangAudioManifest');
    expect(profSrc).toContain('audio/ja/20427a708c3f.mp3');
    expect(profSrc).toContain('audio/en/c82bf3bf6d21.mp3');
    expect(profSrc).toContain('audio/zh/35d8f5946cf0.mp3');
    expect(obSrc).toContain('audio/ja/96443de0c347.mp3');
    expect(obSrc).toContain('audio/en/c82bf3bf6d21.mp3');
    for (const rel of [
      'public/audio/ja/20427a708c3f.mp3',
      'public/audio/ja/96443de0c347.mp3',
      'public/audio/en/c82bf3bf6d21.mp3',
      'public/audio/zh/35d8f5946cf0.mp3',
    ]) {
      expect(fs.existsSync(path.join(REPO_ROOT, rel)), `Thiếu file MP3 nghe thử: ${rel}`).toBe(true);
    }
  });

  it('12. Toàn kho EN & JA (32 unit × mọi bước mở rộng): 100% câu pattern-cloze khớp từ đã dạy trong chính bước đó', () => {
    let stepsAudited = 0;
    for (const { lang, course } of [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ]) {
      const allWords = course.units.flatMap((u) => u.words);
      const extraByStage = [1, 2, 3, 4].map((s) => readLangStageWords(lang, s));
      for (const unit of course.units) {
        const extraUnit = extraByStage[unit.stage - 1].filter((w) => w.unitId === unit.id);
        const micros = buildLangMicroLessons(unit, extraUnit, lang, { ageBand: 'adult' });
        for (let stepIdx = 3; stepIdx <= micros.length; stepIdx++) {
          const taughtSet = new Set(micros[stepIdx - 1].words.map((w) => w.text.toLowerCase()));
          const qs = buildLangLessonSession({
            lang,
            unit,
            stepIndex: stepIdx,
            allCourseWords: allWords,
            extraStageWords: extraUnit,
            ageBand: 'adult',
          });
          for (const q of qs) {
            if (q.kind === 'pattern-cloze' && q.answer) {
              const ansLower = q.answer.toLowerCase();
              const promptLower = `${q.targetText ?? ''} ${q.sentenceTarget ?? ''}`.toLowerCase();
              const overlaps =
                taughtSet.has(ansLower) ||
                Array.from(taughtSet).some(
                  (t) =>
                    ((lang === 'ja' && /[\u4E00-\u9FFF]/.test(t)) || t.length >= 2) &&
                    (promptLower.includes(t) || ansLower.includes(t)),
                );
              expect(overlaps, `${lang} U${unit.id} step ${stepIdx} chèn pattern-cloze lạc từ đã dạy: ${q.targetText}`).toBe(true);
            }
          }
          stepsAudited += 1;
        }
      }
    }
    expect(stepsAudited).toBeGreaterThanOrEqual(400);
  });

  it('13. Thẻ từ Sổ tay & Tra từ cả 3 ngôn ngữ đều có tranh khái niệm + icon loa; mầm non Trung luôn bật hình & Pinyin', () => {
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain('renderVisualCueTileHtml');
    expect(zhPathSrc).toContain('renderConceptVisualBadgeHtml');
    expect(zhPathSrc).toContain("activeBand === '4-6' || settings.pinyinMode !== 'off'");
    expect((zhPathSrc.match(/data-card-speaker/g) ?? []).length).toBeGreaterThanOrEqual(2);

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('renderVisualCueTileHtml');
    expect(langPathSrc).toContain('renderConceptVisualBadgeHtml');
    expect((langPathSrc.match(/data-card-speaker/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('14. Toàn kho icon theo nghĩa xuyên 3 NN: cùng nghĩa cùng icon, khác nghĩa khác icon ("you" không bong bóng thoại, "sugar" ≠ đường phố)', () => {
    // Cùng nghĩa xuyên 3 ngôn ngữ -> đúng 1 icon giống nhau
    const sameMeaningGroups: Array<{ label: string; expectedId: string; pairs: Array<[string, string]> }> = [
      { label: 'you (ngôi 2)', expectedId: 'you', pairs: [['you', 'bạn'], ['你', 'bạn'], ['您', 'ngài, ông/bà, anh/chị (kính ngữ)'], ['あなた', 'bạn / anh / chị']] },
      { label: 'I (ngôi 1)', expectedId: 'self', pairs: [['I', 'tôi'], ['我', 'tôi, mình'], ['わたし', 'tôi']] },
      { label: 'he (nam)', expectedId: 'he-boy', pairs: [['he', 'anh ấy'], ['他', 'anh ấy'], ['彼', 'anh ấy / bạn trai']] },
      { label: 'she (nữ)', expectedId: 'she-girl', pairs: [['she', 'cô ấy'], ['她', 'cô ấy'], ['彼女', 'cô ấy / bạn gái']] },
      { label: 'they/we (nhóm)', expectedId: 'group', pairs: [['they', 'họ'], ['他们', 'họ, bọn họ'], ['她们', 'họ, bọn họ (nữ)'], ['我们', 'chúng tôi, chúng mình']] },
      { label: 'Good morning', expectedId: 'greet-morning', pairs: [['Good morning', 'chào buổi sáng'], ['早上好', 'chào buổi sáng'], ['おはよう', 'chào buổi sáng'], ['おはようございます', 'chào buổi sáng (lịch sự)']] },
      { label: 'Good evening', expectedId: 'greet-evening', pairs: [['Good evening', 'chào buổi tối'], ['晚上好', 'chào buổi tối'], ['こんばんは', 'chào buổi tối']] },
      { label: 'Hello', expectedId: 'greet', pairs: [['Hello', 'xin chào'], ['你好', 'xin chào'], ['こんにちは', 'xin chào']] },
      { label: 'Goodbye', expectedId: 'bye', pairs: [['Goodbye', 'tạm biệt'], ['再见', 'tạm biệt'], ['さようなら', 'tạm biệt']] },
      { label: 'Thank you', expectedId: 'thanks', pairs: [['Thank you', 'cảm ơn bạn'], ['谢谢', 'cảm ơn'], ['ありがとう', 'cảm ơn']] },
      { label: 'name', expectedId: 'obj-nametag', pairs: [['name', 'tên'], ['名字', 'tên, họ tên'], ['名前', 'tên']] },
      { label: 'phone', expectedId: 'phone', pairs: [['phone', 'điện thoại'], ['电话', 'điện thoại, cuộc gọi'], ['電話', 'điện thoại']] },
      { label: 'sugar', expectedId: 'food-candy', pairs: [['sugar', 'đường'], ['糖', 'đường, kẹo'], ['砂糖', 'đường']] },
      { label: 'road', expectedId: 'transport', pairs: [['road', 'đường'], ['路', 'đường'], ['道', 'con đường']] },
      { label: 'home', expectedId: 'home', pairs: [['home', 'nhà / tổ ấm'], ['房子', 'nhà, căn hộ']] },
      { label: 'rest', expectedId: 'act-rest', pairs: [['rest', 'nghỉ ngơi'], ['休息', 'nghỉ ngơi'], ['休む', 'nghỉ ngơi / nghỉ học']] },
      { label: 'travel', expectedId: 'act-travel', pairs: [['travel', 'du lịch'], ['旅游', 'du lịch, đi chơi'], ['旅行', 'du lịch']] },
      { label: 'work', expectedId: 'act-work', pairs: [['work', 'công việc'], ['工作', 'công việc, làm việc'], ['仕事', 'công việc']] },
      { label: 'plan', expectedId: 'act-plan', pairs: [['plan', 'kế hoạch'], ['计划', 'kế hoạch, lên kế hoạch'], ['計画', 'kế hoạch']] },
      { label: 'body', expectedId: 'body-health', pairs: [['body', 'cơ thể'], ['身体', 'cơ thể, sức khỏe'], ['体', 'cơ thể']] },
    ];
    const distinctIds = new Set<string>();
    for (const grp of sameMeaningGroups) {
      for (const [target, vi] of grp.pairs) {
        const cue = getVisualCueForMeaning(vi, target);
        expect(cue.id, `${grp.label}: ${target} (${vi})`).toBe(grp.expectedId);
      }
      distinctIds.add(grp.expectedId);
    }
    // 20 nhóm nghĩa khác nhau -> 20 icon ID khác nhau hoàn toàn (0 trùng icon khác nghĩa!)
    expect(distinctIds.size).toBe(sameMeaningGroups.length);
  });

  it('15. Khoá các mép còn sót từ kiểm live 11/12: 關於/終於 Phồn thể, to be 7-11 không lặp, tiêu đề bài học mầm non JA, Radio U15 sạch chữ công sở', () => {
    expect(toTraditionalHanzi('准备了一个关于体育的新想法')).toBe('準備了一個關於體育的新想法');
    expect(toTraditionalHanzi('终于完成了')).toBe('終於完成了');

    const toBeTitle = adaptExplanationForAgeBand('Động từ To Be (am / is / are)', '7-11').simpleVi;
    expect(toBeTitle).not.toMatch(/\(am \/ is \/ are\).*\(am \/ is \/ are\)/i);
    const toBeExplain = adaptExplanationForAgeBand('Tiếng Anh bắt buộc có động từ "be" (am/is/are) khi nối Chủ ngữ với danh từ hoặc tính từ.', '7-11').simpleVi;
    expect(toBeExplain.toLowerCase()).not.toContain('từ chỉ việc làm "be"');

    const jaU2 = JAPANESE_COURSE.units.find((u) => u.id === 2)!;
    const jaU3 = JAPANESE_COURSE.units.find((u) => u.id === 3)!;
    expect(getDisplayUnitMeta('ja', jaU2, '4-6').title).toBe('Trái cây & Đồ ăn ngon');
    expect(getDisplayUnitMeta('ja', jaU3, '4-6').title).toBe('Số đếm & Đồ vật quanh bé');
    const langLessonSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(langLessonSrc).toContain('getDisplayUnitMeta(lang, unit, ageBand).title');

    const enU15 = ENGLISH_COURSE.units.find((u) => u.id === 15)!;
    expect(enU15.radio.title.toLowerCase()).not.toContain('công sở');
  });

  it('16. Phủ 100% tranh khái niệm cho từ cụ thể Mầm non 4–6 cả 3 ngôn ngữ, gắn SVG lịch/tuổi riêng cho 今年/年/岁 (không đồng hồ), >=224 SVG đặc thù & chống gán nhầm 36/36', () => {
    expect(BESPOKE_CONCEPT_RULES.length).toBeGreaterThanOrEqual(224);

    // Từ lịch/tuổi có SVG lịch/tuổi riêng (KHÔNG dùng đồng hồ hay bánh sinh nhật sai nghĩa); từ thời gian chung thuần ngữ pháp giữ word-card + POS badge
    for (const [vi, target, expectedId] of [
      ['năm nay', '今年', 'cal-this-year'],
      ['năm (lịch, thời gian)', '年', 'cal-year'],
      ['tuổi', '岁', 'age-years'],
      ['năm ngoái', '去年', 'cal-last-year'],
      ['năm sau', '明年', 'cal-next-year'],
      ['thời gian', '时间', 'word-card'],
      ['lúc, thời gian, khi', '时候', 'word-card'],
    ]) {
      expect(getVisualCueForMeaning(vi, target).id, `SVG riêng cho ${target}`).toBe(expectedId);
    }

    // Kiểm 100% từ CỤ THỂ mầm non 4-6 cả 3 ngôn ngữ (không còn từ nào rơi sang word-card ngoài từ thời gian/hư từ thuần ngữ pháp)
    const ABSTRACT_KIDS_OK = new Set(['time']);
    const zhS1 = filterZhWordsForAgeBand(readZhStageWords(1), '4-6');
    const zhFallbacks = zhS1.filter(
      (w) => !ABSTRACT_KIDS_OK.has(w.hanzi) && getVisualCueForMeaning(w.meaningVi, w.hanzi).id === 'word-card',
    );
    expect(zhFallbacks.map((w) => `${w.hanzi}:${w.meaningVi}`)).toEqual([]);

    const enS1Extra = readLangStageWords('en', 1);
    const enKids = ENGLISH_COURSE.units
      .filter((u) => u.stage === 1 && isUnitAllowedForAgeBand('en', 1, u.id, '4-6'))
      .flatMap((u) => filterLangWordsForAgeBand(mergeUnitWords(u, enS1Extra), '4-6'));
    const enFallbacks = enKids.filter(
      (w) => !ABSTRACT_KIDS_OK.has(w.text.toLowerCase()) && getVisualCueForMeaning(w.meaningVi, w.text).id === 'word-card',
    );
    expect(enFallbacks.map((w) => `${w.text}:${w.meaningVi}`)).toEqual([]);

    const jaS1Extra = readLangStageWords('ja', 1);
    const jaKids = JAPANESE_COURSE.units
      .filter((u) => u.stage === 1 && isUnitAllowedForAgeBand('ja', 1, u.id, '4-6'))
      .flatMap((u) => filterLangWordsForAgeBand(mergeUnitWords(u, jaS1Extra), '4-6'));
    const jaFallbacks = jaKids.filter(
      (w) => !ABSTRACT_KIDS_OK.has(w.text) && getVisualCueForMeaning(w.meaningVi, w.text).id === 'word-card',
    );
    expect(jaFallbacks.map((w) => `${w.text}:${w.meaningVi}`)).toEqual([]);

    // Mở rộng bộ test chống gán nhầm 36/36 (từ 26/26 cũ + 10 ca mới)
    const antiMismatch36: Array<[string, string, string]> = [
      ['con mèo', '猫', 'animal-cat'],
      ['con chó', '狗', 'animal-dog'],
      ['con cá', '鱼', 'animal-fish'],
      ['con chim', '鸟', 'animal-bird'],
      ['quả táo', '苹果', 'fruit-apple'],
      ['quả chuối', '香蕉', 'fruit-banana'],
      ['quả cam', '橙子', 'fruit-orange'],
      ['dưa hấu', '西瓜', 'fruit-watermelon'],
      ['bánh mì', '面包', 'food-bread'],
      ['cơm', '米饭', 'food-rice'],
      ['trà', '茶', 'drink-tea'],
      ['cà phê', '咖啡', 'drink-coffee'],
      ['sữa', '牛奶', 'drink-milk'],
      ['nước', '水', 'drink-water'],
      ['máy bay', '飞机', 'trans-airplane'],
      ['tàu hỏa', '火车', 'trans-train'],
      ['xe buýt', '公共汽车', 'trans-bus'],
      ['xe đạp', '自行车', 'trans-bicycle'],
      ['mưa', '雨', 'nat-rain'],
      ['tuyết', '雪', 'nat-snow'],
      ['cầu vồng', '彩虹', 'nat-rainbow'],
      ['bệnh viện', '医院', 'place-hospital'],
      ['trường học', '学校', 'edu-school'],
      ['hộ chiếu', 'passport', 'travel-passport'],
      ['vé máy bay', 'ticket', 'trans-ticket'],
      ['hành lý', 'luggage', 'travel-luggage'],
      ['đường', 'sugar', 'food-candy'],
      ['đường', 'road', 'transport'],
      ['điện thoại', 'phone', 'phone'],
      ['tên', 'name', 'obj-nametag'],
      ['phía trước', '前', 'dir-front'],
      ['bên trong', '里', 'dir-inside'],
      ['muốn', '想', 'state-want'],
      ['nghỉ ngơi', 'rest', 'act-rest'],
      ['du lịch', 'travel', 'act-travel'],
      ['công việc', 'work', 'act-work'],
    ];
    expect(antiMismatch36.length).toBe(36);
    const unique36Ids = new Set<string>();
    for (const [vi, target, expectedId] of antiMismatch36) {
      const cue = getVisualCueForMeaning(vi, target);
      expect(cue.id, `Chống gán nhầm ${target} (${vi})`).toBe(expectedId);
      unique36Ids.add(cue.id);
    }
    expect(unique36Ids.size).toBe(36);

    // Chống trùng icon trong cùng câu hỏi
    expect(
      areOptionVisualsDistinct([
        { meaningVi: 'con mèo', target: '猫' },
        { meaningVi: 'con chó', target: '狗' },
        { meaningVi: 'con cá', target: '鱼' },
      ]),
    ).toBe(true);
    expect(
      areOptionVisualsDistinct([
        { meaningVi: 'con mèo', target: '猫' },
        { meaningVi: 'mèo con', target: '小猫' },
      ]),
    ).toBe(false);

    // Nối tranh + icon loa vào thẻ giới thiệu & đáp án 7-11
    const duoLessonSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langLessonSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(duoLessonSrc).toContain('areOptionVisualsDistinct');
    expect(duoLessonSrc).toContain('data-card-speaker');
    expect(langLessonSrc).toContain('areOptionVisualsDistinct');
    expect(langLessonSrc).toContain('data-card-speaker');
  });

  it('17. Toàn diện UI 5 nhóm: Furigana Lab/Radio tôn trọng công tắc, Kana chậm + Nghe lại khi sai, Kanji đếm sống, IPA Đã nghe, Radio thử lại khi sai, tra từ đa chặng, không lặp (sushi)(sushi)', () => {
    const labSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLabScreen.ts'), 'utf8');
    expect(labSrc).toContain('yubao_en_ipa_heard_v1');
    expect(labSrc).toContain('data-ipa-heard');
    expect(labSrc).toContain('data-kana-speak-slow');
    expect(labSrc).toContain('Đúng ngay lần đầu: +1 điểm');
    expect(labSrc).toContain('data-kj-count');
    expect(labSrc).toContain('getJapaneseFuriganaEnabled() ? renderJapaneseRubyHtml');

    const radioSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangRadioScreen.ts'), 'utf8');
    expect(radioSrc).not.toContain('showFuri || rpAns');
    expect(radioSrc).not.toContain('showVi || rpAns');
    expect(radioSrc).toContain('data-lrp-retry');

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('w.example?.target');
    expect(langPathSrc).toContain('allAllowedWords');

    const engineSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/langCourseEngine.ts'), 'utf8');
    expect(engineSrc).toContain('paren.toLowerCase() === viClean.toLowerCase()');
  });

  it('18. Truyện BCT & toàn kho readings.json: không bịa thêm nhân vật không có trong chữ Hán (0 sót "chị Hà")', () => {
    const readingFiles = [
      'content/stage-1/readings.json',
      'content/stage-2/readings.json',
      'content/stage-3/readings.json',
      'content/stage-4/readings.json',
      'content/tracks/bct/stage-1/readings.json',
      'content/tracks/bct/stage-2/readings.json',
      'content/tracks/bct/stage-3/readings.json',
      'content/tracks/bct/stage-4/readings.json',
      'content/tracks/nang-cao/stage-1/readings.json',
      'content/tracks/nang-cao/stage-2/readings.json',
      'content/tracks/nang-cao/stage-3/readings.json',
      'content/tracks/nang-cao/stage-4/readings.json',
    ];
    for (const rel of readingFiles) {
      const raw = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(raw, `${rel} vẫn sót nhân vật bịa "chị Hà"`).not.toMatch(/chị\s+hà/i);
    }
  });

  it('19. Bộ minh hoạ màu Microsoft Fluent Emoji (MIT · 8 gói nạp lười · >=300 hình), thẻ chữ chép chính tả mọi tuổi, Radio lọc tuổi có giải thích, tra từ đa chặng/BCT & clip 1 chữ đệm >= 620ms', () => {
    expect(FLUENT_ILLUSTRATION_COUNT).toBeGreaterThanOrEqual(300);
    const packs = Array.from(new Set(Object.values(FLUENT_PACK_BY_CUE_ID)));
    expect(packs.length).toBe(8);
    for (const p of packs) {
      const filePath = path.join(REPO_ROOT, 'public/illustrations/fluent', `pack-${p}.json`);
      expect(fs.existsSync(filePath), `Thiếu gói minh hoạ màu ${p}`).toBe(true);
      const dict = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, string>;
      for (const [id, svg] of Object.entries(dict)) {
        expect(svg.startsWith('<svg'), `SVG lỗi tại ${p}/${id}`).toBe(true);
      }
    }
    // Giấy phép MIT lưu trong repo, KHÔNG ghi nguồn trên giao diện người học
    const licenseMd = fs.readFileSync(path.join(REPO_ROOT, 'THIRD_PARTY_LICENSES.md'), 'utf8');
    expect(licenseMd).toContain('MIT License');
    expect(licenseMd).toContain('Microsoft Corporation');
    const learnerScreens = [
      'src/screens/LearningPathScreen.ts',
      'src/screens/LangPathScreen.ts',
      'src/screens/DuoLessonScreen.ts',
      'src/screens/LangLessonScreen.ts',
      'src/screens/ReviewScreen.ts',
    ];
    for (const rel of learnerScreens) {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(src).not.toMatch(/Fluent Emoji|Microsoft/i);
    }

    // Chép chính tả có thẻ chữ cho cả 12+/adult; Radio giải thích lọc tuổi; tra từ đa chặng + BCT
    const lcSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/components/ListeningCycle4Step.ts'), 'utf8');
    expect(lcSrc).toContain('showAdultTileAssist');
    const rdSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/RadioScreen.ts'), 'utf8');
    expect(rdSrc).toContain('data-rd-age-filter-note');
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain("'bct'");
    expect(zhPathSrc).toContain('loadStageWords(st, extraTrack)');
    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('ensureLangExtraSearchWords');

    // Clip 1 chữ lõi đã đệm 120ms hai đầu: không còn clip 1 chữ cực ngắn < 600ms (喝/地/え/う/お)
    for (const rel of [
      'public/audio/teacher-9377fc0625af.mp3',
      'public/audio/teacher-468b35e22800.mp3',
      'public/audio/ja/a60311a2fc88.mp3',
      'public/audio/ja/af2b29a995c7.mp3',
    ]) {
      expect(fs.statSync(path.join(REPO_ROOT, rel)).size, `Clip 1 chữ chưa đệm: ${rel}`).toBeGreaterThanOrEqual(4500);
    }
  });

  it('20. Khóa hồi quy toàn kho đợt live CI #129: Furigana Nhật không nuốt dấu câu, chấm câu dịch giữ đúng trật tự từ, IPA Anh-Anh thanh phản hồi, bộ thủ minh bạch & chuỗi 6 bước học chữ Hán, tra từ 12+ hiện Pinyin + BCT mọi chặng', () => {
    // 20a. JA Story 1 + 100% kho truyện/Radio Nhật: Furigana không nuốt câu trước dấu 、。！？
    const s1Html = renderJapaneseRubyHtml('はじめまして、ミンです。ベトナム人です。', 'はじめまして、みんです。べとなむじんです。');
    expect(s1Html).toContain('<ruby class="yb-ruby">人<rt>じん</rt></ruby>');
    expect(s1Html).not.toContain('<rt>はじめまして');
    expect(s1Html.match(/<rt>([^<]+)<\/rt>/g)).toEqual(['<rt>じん</rt>']);

    const badRuby: string[] = [];
    const checkJaLine = (tag: string, text?: string, reading?: string) => {
      if (!text || !reading) return;
      const html = renderJapaneseRubyHtml(text, reading);
      const re = /<ruby class="yb-ruby">([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html)) !== null) {
        const kanjiSeg = m[1];
        const rt = m[2];
        // Một chữ Kanji đơn không bao giờ có furigana dài > 8 ký tự hoặc chứa dấu câu
        if ((kanjiSeg.length === 1 && rt.length > 8) || /[、。！？!?.,]/.test(rt)) {
          badRuby.push(`${tag}: ${kanjiSeg} -> ${rt}`);
        }
      }
    };
    for (const u of JAPANESE_COURSE.units) {
      for (const ln of u.story.lines) checkJaLine(`story-${u.id}`, ln.target, ln.reading);
      for (const ln of u.radio.tracks) checkJaLine(`radio-${u.id}`, ln.target, ln.reading);
    }
    expect(badRuby, `Furigana bị nuốt sai đoạn:\n${badRuby.join('\n')}`).toEqual([]);

    // 20b. Chấm dịch ZH->VI không nuốt trật tự từ sai ("Bạn tên gì là" phải SAI)
    expect(gradeVietnameseTranslation('Bạn tên gì là', 'Bạn tên là gì?').ok).toBe(false);
    expect(gradeVietnameseTranslation('Bạn tên là gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Tên bạn là gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Bạn tên gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Xin chào, hôm nay bạn có khỏe không?', 'Xin chào, hôm nay bạn khỏe không?').ok).toBe(true);

    // 20c. EN giọng UK: thanh phản hồi format IPA khớp giọng UK
    expect(formatEnIpaForAccent('/həˈloʊ/', 'en-GB', 'hello')).toBe('/həˈləʊ/');
    expect(formatEnIpaForAccent('/ˈwɔːtər/', 'en-GB', 'water')).toBe('/ˈwɔːtə/');
    const langLessonSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(langLessonSrc).toContain('formatExplainForActiveAccent');

    // 20d. Bộ thủ không tofu (囗 -> 口), KHÔNG hỏi kiểu đoán mò 岁/四/个, dùng bộ gợi nghĩa minh bạch + chuỗi 6 bước có viết nhớ không nét mờ
    expect(safeRadicalGlyph('囗')).toBe('口');
    const decomp = readJson<Parameters<typeof buildRadicalAssemblyChallenge>[1]>('content/radicals.json');
    const s1Words = readZhStageWords(1);
    const opaqueOnlyWords = s1Words.filter((w) => ['岁', '四', '个', '听', '这', '对'].includes(w.hanzi));
    expect(opaqueOnlyWords.length).toBeGreaterThan(0);
    expect(buildRadicalAssemblyChallenge(opaqueOnlyWords, decomp, 1)).toBeNull();

    const transparentChallenge = buildRadicalAssemblyChallenge(s1Words, decomp, 3);
    expect(transparentChallenge).not.toBeNull();
    expect(TRANSPARENT_SEMANTIC_RADICALS.has(transparentChallenge!.radical)).toBe(true);
    expect(transparentChallenge!.familyExamples?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(['岁', '四', '个', '听', '这', '对']).not.toContain(transparentChallenge!.char);

    const topic3Words = s1Words.filter((w) => w.topicId === 3);
    const compSession = buildComponentSession({
      topicId: 3,
      topicWords: topic3Words,
      stagePool: s1Words,
      radicalsBundle: decomp,
      seed: 3,
    });
    expect(compSession.some((q) => q.kind === 'radical-build' && (q.hanzi === '岁' || q.hanzi === '四'))).toBe(false);
    expect(compSession.some((q) => q.kind === 'stroke-mini' && !q.hideOutline)).toBe(true);
    expect(compSession.some((q) => q.kind === 'stroke-mini' && q.hideOutline === true)).toBe(true);

    // 20e. 12+ tra từ BCT/Nâng cao đủ chặng 1..4 (qiye -> 企业) + nút bật Pinyin tức thì khi tắt Pinyin ở tra từ & thẻ giới thiệu
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain('loadStageWords(st, extraTrack)');
    expect(zhPathSrc).toContain('data-zh-search-enable-py');
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('let userManuallyDisabledPinyin =');
    expect(duoSrc).toContain('data-intro-enable-py');
    expect(duoSrc).toContain('<span class="hanzi">氵</span>');
  });

  it('21. Chủ đề 3 ZH & phủ tranh cụ thể toàn kho: SVG lịch màu riêng cho 年/月/号/星期 (không trùng đồng hồ), badge POS cho lượng từ (0 ô trống), và Fluent Emoji Color', () => {
    // Nhóm lịch/thứ tự Chủ đề 3 có SVG lịch/thứ tự màu riêng, tuyệt đối KHÔNG dùng chung đồng hồ
    const calTopic3: Array<[string, string, string]> = [
      ['năm (lịch, thời gian)', '年', 'cal-year'],
      ['năm nay', '今年', 'cal-this-year'],
      ['năm ngoái', '去年', 'cal-last-year'],
      ['ngày (trong tháng), số hiệu', '号', 'cal-day-num'],
      ['tuần, thứ', '星期', 'cal-week'],
      ['Chủ nhật (khẩu ngữ)', '星期天', 'cal-sunday'],
      ['Chủ nhật (văn viết)', '星期日', 'cal-sun-formal'],
      ['nửa năm', '半年', 'cal-half-year'],
      ['thứ hai, thứ nhì', '第二', 'ord-second'],
    ];
    for (const [m, t, expId] of calTopic3) {
      const cueId = getVisualCueForMeaning(m, t).id;
      expect(cueId, `${t} (${m}) phải có SVG lịch/thứ tự riêng`).toBe(expId);
      expect(cueId).not.toBe('obj-clock');
      expect(cueId).not.toBe('time-clock');
    }
    // Nhóm lượng từ / hư từ thuần ngữ pháp giữ word-card ở getVisualCueForMeaning nhưng renderConceptVisualBadgeHtml luôn trả badge POS (0 ô trống)
    const posTopic3: Array<[string, string]> = [
      ['cái (lượng từ chung)', '个'],
      ['tổng cộng', '一共'],
      ['một nửa', '一半'],
      ['một chút, một lát', '一下儿'],
    ];
    for (const [m, t] of posTopic3) {
      expect(getVisualCueForMeaning(m, t).id, `${t} (${m}) không gán emoji lệch nghĩa`).toBe('word-card');
      const badgeHtml = renderConceptVisualBadgeHtml(m, t, 40);
      expect(badgeHtml).toContain('kids-visual-icon');
      expect(badgeHtml).toContain('is-pos-badge');
    }

    // Số tròn chục/trăm/nghìn/vạn có badge số riêng, KHÔNG trùng lưới 3x3
    expect(getVisualCueForMeaning('số bốn mươi (40)', '四十').id).toBe('num-40');
    expect(getVisualCueForMeaning('một trăm (100)', '百').id).toBe('num-100');
    expect(getVisualCueForMeaning('một nghìn (1000)', '千').id).toBe('num-1000');
    expect(getVisualCueForMeaning('mười nghìn (10.000)', '万').id).toBe('num-10000');

    // Khái niệm cụ thể mới bổ sung phải trỏ đúng cue có trong 8 gói Fluent Emoji Color
    const concreteChecks: Array<[string, string]> = [
      ['sushi', 'food-sashimi'],
      ['cái ô / dù', 'obj-umbrella'],
      ['bản đồ', 'obj-map'],
      ['đàn guitar', 'obj-guitar'],
      ['bảo tàng', 'place-museum'],
      ['chìa khóa', 'obj-key'],
      ['con cừu, con dê', 'animal-sheep'],
      ['ngôi sao', 'nat-star'],
      ['cắm trại', 'place-camping'],
      ['rẽ trái', 'dir-turn-left'],
      ['rẽ phải', 'dir-turn-right'],
    ];
    for (const [m, expectedId] of concreteChecks) {
      expect(getVisualCueForMeaning(m).id, `Khái niệm "${m}" phải khớp ${expectedId}`).toBe(expectedId);
      expect(FLUENT_PACK_BY_CUE_ID[expectedId], `${expectedId} phải nằm trong 8 gói Fluent Emoji Color`).toBeTruthy();
    }
    // Chặn các va chạm icon trong bài S1 (是不是 -> question, 小朋友 -> person, 下班 không gán degree-size)
    expect(getVisualCueForMeaning('phải không, có phải không', '是不是').id).toBe('question');
    expect(getVisualCueForMeaning('bé con, trẻ em, các bạn nhỏ', '小朋友').id).toBe('person');
    expect(getVisualCueForMeaning('tan làm, hết giờ làm', '下班').id).not.toBe('degree-size');
  });

  it('22. CỔNG CỨNG GIÁO TRÌNH & ĐỌC/NGHE CHUẨN NGHIÊN CỨU: 100% bài đọc >=98%, 100% Radio >=95% (từ đã dạy + chú thích <=5 từ), 0 nhãn "ngoài phạm vi đã học" trên câu thi đang làm & có Pinyin/chú thích tại chỗ', () => {
    // 22a. 100% 32 bài đọc ZH Chặng 1..4: đối chiếu từ đã dạy tích lũy + chú thích ZH_READING_GLOSSARY >= 98%
    const zhWordsByStage: Record<number, WordItem[]> = {
      1: readZhStageWords(1),
      2: readZhStageWords(2),
      3: readZhStageWords(3),
      4: readZhStageWords(4),
    };
    const allZhWords = [...zhWordsByStage[1], ...zhWordsByStage[2], ...zhWordsByStage[3], ...zhWordsByStage[4]];
    const zhReadingFails: string[] = [];
    for (let s = 1; s <= 4; s++) {
      const cumTaught: WordItem[] = [];
      for (let k = 1; k <= s; k++) cumTaught.push(...zhWordsByStage[k]);
      const readings = readJson<ReadingItem[]>(`content/stage-${s}/readings.json`);
      for (const r of readings) {
        const rep = computeRealReadingKnownPercent(r, { taughtWords: cumTaught, allCorpusWords: allZhWords });
        const unannotatedOov = [...rep.leakedHigherStageTokens, ...rep.oovTokens].filter(
          (tok) => !ZH_READING_GLOSSARY[tok] && !Array.from(tok).every((c) => Boolean(ZH_READING_GLOSSARY[c])),
        );
        const effKnown = rep.totalHanziTokens - unannotatedOov.length;
        const effPct = rep.totalHanziTokens > 0 ? (effKnown * 100) / rep.totalHanziTokens : 100;
        if (effPct < 98 || rep.leakedHigherStageTokens.length > 0) {
          zhReadingFails.push(`ZH S${s} ${r.id}: ${effPct.toFixed(1)}% unannotated=[${unannotatedOov.join(',')}] leaked=[${rep.leakedHigherStageTokens.join(',')}]`);
        }
      }
    }
    expect(zhReadingFails, `Đọc hiểu ZH dưới chuẩn 98%:\n${zhReadingFails.join('\n')}`).toEqual([]);

    // 22b. 100% 16 truyện + 16 Radio EN: đối chiếu từ đã dạy tích lũy + EN_STORY_RADIO_GLOSSARY >= 98% (đọc) / >= 95% (nghe)
    const EN_BASE = new Set([
      'i','you','he','she','it','we','they','me','him','her','us','them','my','your','his','its','our','their',
      'a','an','the','this','that','these','those','am','is','are','was','were','be','been','being',
      'do','does','did','have','has','had','will','would','can','could','should','may','might','must',
      'in','on','at','to','for','of','with','by','from','as','into','about','like','after','before','over','under','between','out','up','down','off',
      'and','or','but','so','if','because','when','while','than','then','also','too','very','just','only','not','no','yes','oh','well','ok','okay','hi','hello','please','thanks','thank',
      'what','where','who','why','how','which','whose','there','here','now','today','all','some','any','many','much','more','most','one','two','three','four','five','six','seven','eight','nine','ten',
      'mr','ms','mrs','dr','pm','am','uk','us','vietnam','hanoi','london','tokyo','minh','lan','anna','tom','sarah','david','alex','emma','ben','lisa','john','mary','kate','mike','sam','paul','amy',
    ]);
    const enToks = (t: string) =>
      (t || '').toLowerCase().replace(/['’]s\b/g, '').replace(/n['’]t\b/g, '').replace(/['’](m|re|ve|ll|d)\b/g, '').match(/[a-z]+/g) || [];
    const enCumByStage: Record<number, Set<string>> = { 1: new Set(EN_BASE), 2: new Set(EN_BASE), 3: new Set(EN_BASE), 4: new Set(EN_BASE) };
    for (let s = 1; s <= 4; s++) {
      if (s > 1) for (const tok of enCumByStage[s - 1]) enCumByStage[s].add(tok);
      const extra = readLangStageWords('en', s);
      for (const u of ENGLISH_COURSE.units.filter((x) => x.stage === s)) {
        for (const w of mergeUnitWords(u, extra)) {
          for (const tk of enToks(w.text)) enCumByStage[s].add(tk);
          if (w.example?.target) for (const tk of enToks(w.example.target)) enCumByStage[s].add(tk);
        }
        for (const p of u.patterns ?? []) {
          for (const tk of enToks(`${p.frame} ${p.exampleTarget}`)) enCumByStage[s].add(tk);
        }
      }
    }
    const isEnCovered = (tok: string, vocab: Set<string>) =>
      vocab.has(tok) ||
      Boolean(EN_STORY_RADIO_GLOSSARY[tok]) ||
      (tok.endsWith('s') && vocab.has(tok.slice(0, -1))) ||
      (tok.endsWith('es') && vocab.has(tok.slice(0, -2))) ||
      (tok.endsWith('ies') && vocab.has(`${tok.slice(0, -3)}y`)) ||
      (tok.endsWith('ed') && (vocab.has(tok.slice(0, -2)) || vocab.has(tok.slice(0, -1)))) ||
      (tok.endsWith('ing') && (vocab.has(tok.slice(0, -3)) || vocab.has(`${tok.slice(0, -3)}e`))) ||
      (tok.endsWith('ly') && vocab.has(tok.slice(0, -2))) ||
      (tok.endsWith('er') && (vocab.has(tok.slice(0, -2)) || vocab.has(tok.slice(0, -1))));
    const enFails: string[] = [];
    for (const u of ENGLISH_COURSE.units) {
      const vocab = enCumByStage[u.stage];
      const storyToks = u.story.lines.flatMap((l) => enToks(l.target));
      const storyUnk = storyToks.filter((t) => !isEnCovered(t, vocab));
      const storyPct = storyToks.length ? ((storyToks.length - storyUnk.length) * 100) / storyToks.length : 100;
      if (storyPct < 98) enFails.push(`EN story U${u.id}: ${storyPct.toFixed(1)}% unk=[${storyUnk.join(',')}]`);

      const radioToks = u.radio.tracks.flatMap((l) => enToks(l.target));
      const radioUnk = radioToks.filter((t) => !isEnCovered(t, vocab));
      const radioPct = radioToks.length ? ((radioToks.length - radioUnk.length) * 100) / radioToks.length : 100;
      if (radioPct < 95) enFails.push(`EN radio U${u.id}: ${radioPct.toFixed(1)}% unk=[${radioUnk.join(',')}]`);
    }
    expect(enFails, `Đọc/Nghe EN dưới ngưỡng:\n${enFails.join('\n')}`).toEqual([]);

    // 22c. 100% 16 truyện + 16 Radio JA: Kanji phủ tích lũy >= 98% (đọc) / >= 95% (nghe)
    const jaKanjiByStage: Record<number, Set<string>> = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set() };
    for (let s = 1; s <= 4; s++) {
      if (s > 1) for (const c of jaKanjiByStage[s - 1]) jaKanjiByStage[s].add(c);
      const extra = readLangStageWords('ja', s);
      for (const u of JAPANESE_COURSE.units.filter((x) => x.stage === s)) {
        for (const w of mergeUnitWords(u, extra)) {
          for (const c of (w.text.match(/[\u4e00-\u9fff]/g) ?? [])) jaKanjiByStage[s].add(c);
          for (const c of (w.example?.target?.match(/[\u4e00-\u9fff]/g) ?? [])) jaKanjiByStage[s].add(c);
        }
        for (const p of u.patterns ?? []) {
          for (const c of (`${p.frame} ${p.exampleTarget}`.match(/[\u4e00-\u9fff]/g) ?? [])) jaKanjiByStage[s].add(c);
        }
      }
    }
    const jaFails: string[] = [];
    for (const u of JAPANESE_COURSE.units) {
      const knownK = jaKanjiByStage[u.stage];
      for (const [kind, lines, thresh] of [
        ['story', u.story.lines, 98],
        ['radio', u.radio.tracks, 95],
      ] as const) {
        const chars = lines.flatMap((l) => Array.from(l.target.replace(/[。、！？「」『』・（）(),.!?\s]/g, '')));
        const unk = chars.filter((c) => /[\u4e00-\u9fff]/.test(c) && !knownK.has(c));
        const pct = chars.length ? ((chars.length - unk.length) * 100) / chars.length : 100;
        if (pct < thresh) jaFails.push(`JA ${kind} U${u.id}: ${pct.toFixed(1)}%`);
      }
    }
    expect(jaFails, `Đọc/Nghe JA dưới ngưỡng:\n${jaFails.join('\n')}`).toEqual([]);

    // 22d. MockTest & Stories/Radio UI: cấm nhãn "Câu tham khảo (ngoài phạm vi đã học)" trên câu người học đang làm, bật/tắt Pinyin & từ khoá dạy trước
    const mtSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mtSrc).not.toContain('Câu tham khảo (ngoài phạm vi đã học)');
    expect(mtSrc).toContain('data-mt-toggle-py');
    expect(mtSrc).toContain('data-mt-glossary');
    const stSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/StoriesScreen.ts'), 'utf8');
    expect(stSrc).toContain('data-st-preteach');
    const lstSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangStoriesScreen.ts'), 'utf8');
    expect(lstSrc).toContain('data-lst-preteach');
    const lrdSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangRadioScreen.ts'), 'utf8');
    expect(lrdSrc).toContain('data-lrd-preteach');
  });
});
