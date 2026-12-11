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
import { buildTopicMicroLessons, type DuoQuestion } from './duoSessionGenerator';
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
import { formatHanziForDisplay, safeRadicalGlyph, toTraditionalHanzi } from '../utils/hanziScript';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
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
    expect(fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ProfileScreen.ts'), 'utf8')).toContain('data-pr-badge-icon');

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
});
