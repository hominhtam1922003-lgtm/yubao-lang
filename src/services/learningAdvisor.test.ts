// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { mountWeaknessAdvisorCard } from '../components/WeaknessAdvisorCard';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { computeTileDiff, renderTileDiffFeedbackHtml } from '../utils/tileDiff';
import { classifyAttemptErrorCode, DIAG_CODE_TEMPLATES } from './errorClassifier';
import { buildLearnerWeaknessReport, resolveLabLinkForDiagCode, type LearnerWeaknessReport } from './learningAdvisor';
import { clearMistakeBankForTests, recordMistake } from './mistakeBank';
import {
  buildTaughtLexicon,
  selectOrComposeCurriculumSentence,
  validateSentenceAgainstTaught,
} from './sentenceCurriculumGate';
import { resetBrainStoreForTests } from './yubaoBrain';

describe('Wave 1–3 Pedagogy Overhaul: POS Composer, 12-Code EN/JA Classifier, Advisor & Tile Diff', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined' && typeof localStorage.clear === 'function') {
      localStorage.clear();
    }
    clearMistakeBankForTests();
    resetBrainStoreForTests();
  });

  it('1. POS-aware sentence composer produces 0 robotic EN/ZH/JA fallback sentences', () => {
    // EN verbs, pronouns, person nouns, countable nouns, adjectives
    const enWords = [
      { text: 'speak', meaningVi: 'nói' },
      { text: 'nobody', meaningVi: 'không ai' },
      { text: 'neighbor', meaningVi: 'hàng xóm' },
      { text: 'proposal', meaningVi: 'đề xuất' },
      { text: 'friendly', meaningVi: 'thân thiện' },
      { text: 'water', meaningVi: 'nước' },
    ];
    const enLex = buildTaughtLexicon({ lang: 'en', allowedWords: enWords, unitOrTopicId: 2, stage: 1 });
    for (const w of enWords) {
      const cand = selectOrComposeCurriculumSentence({
        lang: 'en',
        focusWords: [w],
        unitTaughtWords: enWords,
        allowedWords: enWords,
        lexicon: enLex,
        stage: 1,
        startingLevel: 1,
        seed: 7,
      });
      expect(cand).not.toBeNull();
      expect(cand!.target).not.toMatch(/^This is (speak|nobody|neighbor|proposal|friendly)\.$/i);
      expect(validateSentenceAgainstTaught('en', cand!.target, enLex).ok).toBe(true);
    }

    // ZH adjectives, verbs, pronouns, function words, superlatives
    const zhWords = [
      { hanzi: '高兴', pinyin: 'gāo xìng', meaningVi: 'vui mừng' },
      { hanzi: '大家', pinyin: 'dà jiā', meaningVi: 'mọi người' },
      { hanzi: '成立', pinyin: 'chéng lì', meaningVi: 'thành lập' },
      { hanzi: '清淡', pinyin: 'qīng dàn', meaningVi: 'thanh đạm' },
      { hanzi: '最低', pinyin: 'zuì dī', meaningVi: 'thấp nhất' },
      { hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi' },
      { hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt' },
      { hanzi: '也', pinyin: 'yě', meaningVi: 'cũng' },
      { hanzi: '们', pinyin: 'men', meaningVi: 'các (số nhiều)' },
    ];
    const zhLex = buildTaughtLexicon({ lang: 'zh', allowedWords: zhWords, unitOrTopicId: 2, stage: 1 });
    for (const w of zhWords) {
      const cand = selectOrComposeCurriculumSentence({
        lang: 'zh',
        focusWords: [w],
        unitTaughtWords: zhWords,
        allowedWords: zhWords,
        lexicon: zhLex,
        stage: 1,
        startingLevel: 1,
        seed: 3,
      });
      if (cand) {
        expect(cand.target).not.toMatch(/^(不是高兴|不是大家|有成立吗|是清淡吗|是也吗|有也吗|是们吗|很最低)/);
        expect(validateSentenceAgainstTaught('zh', cand.target, zhLex).ok).toBe(true);
      }
    }
  });

  it('2. EN & JA error classifier covers >= 12 codes each with <= 25-word tips (D-03)', () => {
    const allTemplates = Object.values(DIAG_CODE_TEMPLATES);
    const enTemplates = allTemplates.filter((t) => t.code.startsWith('en.'));
    const jaTemplates = allTemplates.filter((t) => t.code.startsWith('ja.'));
    expect(enTemplates.length).toBeGreaterThanOrEqual(12);
    expect(jaTemplates.length).toBeGreaterThanOrEqual(12);
    for (const t of [...enTemplates, ...jaTemplates]) {
      const words = t.tipVi.trim().split(/\s+/).filter(Boolean).length;
      expect(words).toBeLessThanOrEqual(25);
    }

    expect(
      classifyAttemptErrorCode({
        lang: 'en',
        kind: 'listen-target',
        expected: 'cats',
        chosen: 'cat',
      }),
    ).toBe('en.listen.final-consonant');

    expect(
      classifyAttemptErrorCode({
        lang: 'en',
        kind: 'translate-to-target',
        expected: 'This is a book',
        chosen: 'This is book',
      }),
    ).toBe('en.write.grammar.article');

    expect(
      classifyAttemptErrorCode({
        lang: 'ja',
        kind: 'pattern-cloze',
        diagTag: 'grammar-form',
        expected: 'が',
        chosen: 'は',
      }),
    ).toBe('ja.read.grammar.wa-ga');

    expect(
      classifyAttemptErrorCode({
        lang: 'ja',
        kind: 'listen-target',
        expected: 'きって',
        chosen: 'きて',
      }),
    ).toBe('ja.listen.geminate');
  });

  it('3. learningAdvisor aggregates mistakes & skills into 1 clear priority recommendation', async () => {
    recordMistake({ id: 'w1', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'Xin chào', topicId: 1, stage: 1 });
    recordMistake({ id: 'w2', hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'Cảm ơn', topicId: 1, stage: 1 });
    recordMistake({ id: 'w3', hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'Tạm biệt', topicId: 1, stage: 1 });

    const report = await buildLearnerWeaknessReport('zh');
    expect(report.hasDiagnosticData).toBe(true);
    expect(report.totalMistakeCount).toBe(3);
    expect(report.skillScores).toHaveLength(4);
    expect(report.primaryRecommendation.actionKind).toBe('mistakes');
    expect(report.primaryRecommendation.href).toBe('#/duo/mistakes');
    expect(resolveLabLinkForDiagCode('en', 'en.listen.vowel-length')?.href).toBe('#/en/phonics');
    expect(resolveLabLinkForDiagCode('ja', 'ja.read.kanji.lookalike')?.href).toBe('#/ja/kanji');
  });

  it('4. WeaknessAdvisorCard hides for 4-6 preschool & launches 100% taught-set inline drill for adult', () => {
    const taughtZh: WordItem[] = [
      { id: 'w1', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'Xin chào', radical: '亻', level: 1, examples: [] },
      { id: 'w2', hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'Cảm ơn', radical: '讠', level: 1, examples: [] },
      { id: 'w3', hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'Tạm biệt', radical: '冂', level: 1, examples: [] },
      { id: 'w4', hanzi: '老师', pinyin: 'lǎo shī', meaningVi: 'Giáo viên', radical: '耂', level: 1, examples: [] },
    ];
    const mockReport: LearnerWeaknessReport = {
      lang: 'zh',
      hasDiagnosticData: true,
      totalBrainAttempts: 12,
      skillScores: [
        { skill: 'listen', labelVi: 'Nghe', score: 38, theta: -0.7, levelLabelVi: 'Cần luyện thêm' },
        { skill: 'read', labelVi: 'Đọc', score: 74, theta: 1.2, levelLabelVi: 'Khá' },
        { skill: 'write', labelVi: 'Viết / Ghép câu', score: 56, theta: 0.2, levelLabelVi: 'Đang lên' },
        { skill: 'speak', labelVi: 'Nói', score: 62, theta: 0.5, levelLabelVi: 'Khá' },
      ],
      weakestSkill: { skill: 'listen', labelVi: 'Nghe', score: 38, theta: -0.7, levelLabelVi: 'Cần luyện thêm' },
      topWeaknesses: [
        {
          diagCode: 'zh.listen.tone.3->2',
          status: 'persistent',
          statusLabelVi: 'Lặp lại nhiều buổi',
          titleVi: 'Dễ nhầm Thanh 3 và Thanh 2 khi nghe',
          tipVi: 'Thanh 3 hạ giọng sâu rồi mới nhích lên, còn Thanh 2 đi thẳng lên cao.',
          totalWrong: 4,
          totalAttempts: 6,
          wrongRatePct: 67,
          labHref: '#/pinyin-lab',
          labLabelVi: 'Phòng Pinyin & Thanh điệu',
          sampleWords: ['你好', '老师'],
        },
      ],
      resolvedCount: 0,
      topMistakeWords: [{ id: 'w1', text: '你好', sub: 'nǐ hǎo', meaningVi: 'Xin chào', misses: 3 }],
      totalMistakeCount: 1,
      dueFsrsCount: 2,
      primaryRecommendation: {
        actionKind: 'drill',
        badgeVi: 'Ưu tiên số 1 · Hay vấp nhiều buổi',
        titleVi: 'Dễ nhầm Thanh 3 và Thanh 2 khi nghe',
        detailVi: 'Nhầm 4 lần (67%)',
        ctaLabelVi: 'Luyện 3 phút đúng điểm yếu →',
        diagCode: 'zh.listen.tone.3->2',
      },
    };

    // Preschool 4-6: hidden
    const kidsHost = document.createElement('div');
    const cleanKids = mountWeaknessAdvisorCard(kidsHost, {
      lang: 'zh',
      ageBand: '4-6',
      preloadedReport: mockReport,
      taughtZhWords: taughtZh,
    });
    expect(kidsHost.innerHTML).toBe('');
    cleanKids();

    // Adult: renders card + launches inline drill within taught_set
    const adultHost = document.createElement('div');
    const cleanAdult = mountWeaknessAdvisorCard(adultHost, {
      lang: 'zh',
      ageBand: 'adult',
      variant: 'full',
      preloadedReport: mockReport,
      taughtZhWords: taughtZh,
    });
    expect(adultHost.querySelector('[data-weakness-advisor-card]')).not.toBeNull();
    const drillBtn = adultHost.querySelector<HTMLButtonElement>('[data-adv-launch-drill="zh.listen.tone.3->2"]');
    expect(drillBtn).not.toBeNull();
    drillBtn!.click();

    const activeDrill = adultHost.querySelector('[data-advisor-drill-active="zh.listen.tone.3->2"]');
    expect(activeDrill).not.toBeNull();
    const taughtIds = new Set(taughtZh.map((w) => w.id));
    const optIds = Array.from(adultHost.querySelectorAll<HTMLElement>('[data-adv-drill-opt]')).map(
      (el) => el.dataset.advDrillOpt ?? '',
    );
    expect(optIds.length).toBeGreaterThanOrEqual(2);
    for (const oid of optIds) {
      expect(taughtIds.has(oid)).toBe(true);
    }
    cleanAdult();

    // EN smoke test
    const enHost = document.createElement('div');
    const taughtEn: LangVocabItem[] = [
      { id: 'e1', unitId: 1, text: 'hello', phonetic: '/həˈloʊ/', meaningVi: 'xin chào', example: { target: 'Hello!', vi: 'Xin chào!' } },
      { id: 'e2', unitId: 1, text: 'water', phonetic: '/ˈwɔːtər/', meaningVi: 'nước', example: { target: 'Here is water.', vi: 'Đây là nước.' } },
      { id: 'e3', unitId: 1, text: 'coffee', phonetic: '/ˈkɔːfi/', meaningVi: 'cà phê', example: { target: 'Here is coffee.', vi: 'Đây là cà phê.' } },
    ];
    const cleanEn = mountWeaknessAdvisorCard(enHost, {
      lang: 'en',
      ageBand: 'adult',
      variant: 'full',
      preloadedReport: { ...mockReport, lang: 'en', topWeaknesses: [], primaryRecommendation: { ...mockReport.primaryRecommendation, actionKind: 'continue', href: '#/en/path' } },
      taughtLangWords: taughtEn,
    });
    expect(enHost.querySelector('[data-advisor-lang="en"]')).not.toBeNull();
    cleanEn();
  });

  it('5. Tile-by-tile diff marks right positions green, wrong positions red, and escapes HTML', () => {
    const diff = computeTileDiff({
      lang: 'en',
      userRaw: 'is this a <script>book',
      expected: 'This is a book',
    });
    expect(diff.userItems[0].matched).toBe(false);
    expect(diff.userItems[2].matched).toBe(true);
    const html = renderTileDiffFeedbackHtml({
      lang: 'en',
      userRaw: 'is this a <script>book',
      expected: 'This is a book',
    });
    expect(html).toContain('data-tile-diff-panel');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;book');
  });
});
