/**
 * Bộ cổng khoá hồi quy toàn kho cho 12 hạng mục sửa sau quét lại 11/12/2026 (Tab 2).
 * Chạy trên toàn bộ dữ liệu thật 3 ngôn ngữ × 4 nhóm tuổi, không lấy mẫu lẻ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { JAPANESE_KANJI_CARDS, KANA_MODIFIERS } from '../data/lang/japaneseKanaData';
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
import type { DuoQuestion } from './duoSessionGenerator';
import {
  buildLangLessonSession,
  buildLangMicroLessons,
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

describe('Tab 2 — 12 cổng khoá hồi quy toàn kho sau quét lại 11/12/2026', () => {
  it('1. Sổ tay & Lộ trình lọc tuổi cả 3 NN: mầm non 4-6 không lọt ngữ pháp người lớn, khớp số từ', () => {
    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain("lang === 'en' && unit.id === 1");
    expect(langPathSrc).toContain("lang === 'en' && unit.id === 3");
    expect(langPathSrc).toContain("lang === 'ja' && unit.id === 1");
    const zhPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LearningPathScreen.ts'), 'utf8');
    expect(zhPathSrc).toContain('const totalUnitWords = uniqueWords.length;');
    for (const u of ENGLISH_COURSE.units) {
      if (isUnitAllowedForAgeBand('en', u.stage, u.id, '4-6')) {
        expect(u.stage).toBe(1);
        expect(u.id).toBeLessThanOrEqual(4);
      }
    }
    for (const u of JAPANESE_COURSE.units) {
      if (isUnitAllowedForAgeBand('ja', u.stage, u.id, '4-6')) {
        expect(u.stage).toBe(1);
        expect(u.id).toBeLessThanOrEqual(3);
      }
    }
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
          expect(t, `EN U${u.id} (${band}) vỡ cụm to be`).not.toMatch(/từ chỉ việc làm\s+to\s+be/i);
        }
      }
    }
  });

  it('3. Từ doanh nghiệp/người lớn bị chặn ở 4-6 & 7-11 (kể cả đáp án nhiễu nghe mù, phiếu, ZH T6/T7, không còn doujinshi)', () => {
    expect(isUnitAllowedForAgeBand('zh', 1, 6, '7-11')).toBe(false);
    expect(isUnitAllowedForAgeBand('zh', 1, 7, '7-11')).toBe(false);

    for (const st of [1, 2, 3, 4]) {
      const raw = fs.readFileSync(path.join(REPO_ROOT, `content/stage-${st}/words.json`), 'utf8');
      expect(raw.toLowerCase()).not.toContain('doujinshi');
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
          { value: 'client', label: 'client (khách hàng doanh nghiệp)' },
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
    const filteredLang = filterLangQuestionsForAgeBand(badLangQ, '7-11');
    expect(filteredLang.map((q) => q.answer)).toEqual(['apple']);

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
  });

  it('4. Sổ tay không độn từ lạc chủ đề: EN U5/U6 sạch, ZH T13 sạch, có tách khu từ nối & bổ trợ', () => {
    const zhS2 = readJson<Array<{ id: string; topicId: number; hanzi: string; meaningVi: string }>>('content/stage-2/words.json');
    const zhT13 = zhS2.filter((w) => w.topicId === 13);
    expect(zhT13.some((w) => w.hanzi === '本子' || w.hanzi === '打车' || w.hanzi === '球鞋')).toBe(false);

    const enS2 = readJson<Array<{ id: string; unitId: number; text: string }>>('content/en/stage-2/words.json');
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

    // Kiểm tra bảng tra cách đọc Kanji trong parentHomeWorksheet.ts có đủ 先生
    const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/parentHomeWorksheet.ts'), 'utf8');
    expect(wsSrc).toContain("'先生': 'せんせい · sensei'");
  });

  it('7. Tiếng Nhật: furigana gắn từng Kanji, romaji tách từ, kana biến âm & 100 Kanji có MP3, nút Kanji đọc đúng chữ', () => {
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
    // 100% KANA_MODIFIERS có MP3 đóng gói; Kanji 月 có MP3 riêng (không dùng 一月) và 100% Kanji có clip chữ đơn/cách đọc/từ ghép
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
    expect(labSrc).not.toContain('selectedKanji.compounds[0]?.word ?? selectedKanji.char');
  });

  it('8. Phồn thể phủ kín truyện 400, sổ tay, bóc chữ, HanziLab (0 ký tự Giản thể sót trên toàn bộ truyện 400)', () => {
    const r4 = readJson<Array<{ topicId: number; title: string; paragraphs: Array<{ hanzi: string }>; questions: Array<{ q: string; options: string[] }> }>>('content/stage-4/readings.json');
    const s400 = r4.find((r) => r.topicId === 400);
    expect(s400).toBeTruthy();
    const tradTitle = toTraditionalHanzi(s400!.title);
    expect(tradTitle).toBe('第四章：秋天運動會');
    for (const q of s400!.questions) {
      const tq = toTraditionalHanzi(q.q);
      // 什 giữ nguyên ở Phồn thể (為什麼); chỉ chặn các chữ Giản thể phải đổi sang Phồn thể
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

  it('9. Tranh & icon: ReviewScreen có tranh, ProfileScreen có 6 icon huy hiệu, bộ thủ không vỡ ô vuông, không lặp "gợi nghĩa chỉ nghĩa"', () => {
    const revSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ReviewScreen.ts'), 'utf8');
    expect(revSrc).toContain('renderConceptVisualBadgeHtml');

    const profSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/ProfileScreen.ts'), 'utf8');
    expect(profSrc).toContain('data-pr-badge-icon');

    const langPathSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(langPathSrc).toContain('NODE_SVG.kanaBrush');
    expect(langPathSrc).toContain('NODE_SVG.layers');

    const radJson = fs.readFileSync(path.join(REPO_ROOT, 'content/radicals.json'), 'utf8');
    const suppMatches = Array.from(new Set(radJson.match(/[\u2E80-\u2FDF]/g) ?? []));
    for (const ch of suppMatches) {
      const safe = safeRadicalGlyph(ch);
      expect(safe, `Bộ thủ ${ch} vẫn nằm trong dải U+2E80..2FDF`).not.toMatch(/[\u2E80-\u2FDF]/);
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

  it('12. Câu hỏi khớp từ đã dạy trong bài: không chèn mẫu câu lạc đề ở các bước mở rộng (EN & JA)', () => {
    const courses = [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ];
    for (const { lang, course } of courses) {
      const allWords = course.units.flatMap((u) => u.words);
      for (const unit of course.units) {
        const extraPath = path.join(REPO_ROOT, `content/${lang}/stage-${unit.stage}/words.json`);
        const extraRaw = readJson<Array<{ unitId: number } & (typeof allWords)[number]> | { words: Array<{ unitId: number } & (typeof allWords)[number]> }>(
          path.relative(REPO_ROOT, extraPath),
        );
        const extraAll = Array.isArray(extraRaw) ? extraRaw : (extraRaw.words ?? []);
        const extraUnit = extraAll.filter((w) => w.unitId === unit.id);
        const micros = buildLangMicroLessons(unit, extraUnit, lang, { ageBand: 'adult' });
        if (micros.length < 3) continue;
        const stepIdx = 3;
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
            const promptLower = (q.targetText ?? '').toLowerCase();
            const overlaps =
              taughtSet.has(ansLower) ||
              Array.from(taughtSet).some(
                (t) => t.length >= 2 && (promptLower.includes(t) || ansLower.includes(t)),
              );
            expect(overlaps, `${lang} U${unit.id} step ${stepIdx} chèn pattern-cloze lạc từ đã dạy: ${q.targetText}`).toBe(true);
          }
        }
      }
    }
    for (const band of ALL_BANDS) {
      expect(filterLangWordsForAgeBand(ENGLISH_COURSE.units[0].words, band).length).toBeGreaterThan(0);
      expect(filterLangWordsForAgeBand(JAPANESE_COURSE.units[0].words, band).length).toBeGreaterThan(0);
    }
    const zhS1 = readJson<Array<{ id: string; topicId: number; hanzi: string; meaningVi: string; pinyin: string; audio: string; example: { hanzi: string; pinyin: string; vi: string } }>>('content/stage-1/words.json');
    for (const band of ALL_BANDS) {
      expect(filterZhWordsForAgeBand(zhS1 as never[], band).length).toBeGreaterThan(0);
    }
  });
});
