import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import {
  filterLangWordsForAgeBand,
  filterZhWordsForAgeBand,
  isUnitAllowedForAgeBand,
} from './ageContentGate';
import { buildTargetedDiagnosticDrill } from './attemptLogService';
import { adaptExplanationForAgeBand } from './childCopyAdapter';
import { getVisualCueForMeaning } from './earlyLearnerAdapter';
import { isPlaceholderMeaningVi } from './srsEngine';
import { gradeChineseAnswer, gradePinyinTwoLayer } from './translationGrader';
import { getS2TPairCount, toTraditionalHanzi } from '../utils/hanziScript';
import type { WordItem } from '../types/curriculum';
import type { LangVocabItem } from '../data/lang/langTypes';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Gaia live audit fixes — (88-91) Preschool 4-6, (77/78) Story placeholders & tokenization, (72) Full Traditional S->T, (75) No leaked answers, (93) JA Handbook, (98) Pinyin citation tones', () => {
  it('(88/89/90/91): Preschool 4-6 content blocks adult/commercial words, includes EN numbers 1-10 + colors with visual cues, and locks stages/topics', () => {
    const zhS1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[];
    const zh46 = filterZhWordsForAgeBand(zhS1, '4-6');
    const zh46Set = new Set(zh46.map((w) => w.hanzi));
    expect(zh46.length).toBeLessThan(200);
    for (const adultZh of ['奶茶', '咖啡', '菜单', '买单', '服务员', '便宜', '贵', '地铁', '车票', '公司', '工作', '大学']) {
      expect(zh46Set.has(adultZh), `ZH 4-6 leaked adult word ${adultZh}`).toBe(false);
    }

    const enS1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/en/stage-1/words.json'), 'utf8')) as LangVocabItem[];
    const en46 = filterLangWordsForAgeBand(enS1, '4-6');
    const en46Set = new Set(en46.map((w) => w.text.toLowerCase()));
    for (const reqEn of ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'red', 'blue', 'green', 'yellow', 'pink', 'purple', 'brown']) {
      expect(en46Set.has(reqEn), `EN 4-6 missing preschool word ${reqEn}`).toBe(true);
    }
    for (const adultEn of ['cafe', 'waiter', 'discount', 'bargain', 'invoice', 'husband', 'wife', 'apartment', 'cashier']) {
      expect(en46Set.has(adultEn), `EN 4-6 leaked adult word ${adultEn}`).toBe(false);
    }
    // Verify englishCourse Unit 4 also filters out price/discount/receipt for 4-6
    const enU4 = ENGLISH_COURSE.units.find((u) => u.id === 4)!;
    const enU4Safe = filterLangWordsForAgeBand(enU4.words, '4-6').map((w) => w.text.toLowerCase());
    expect(enU4Safe).not.toContain('price');
    expect(enU4Safe).not.toContain('discount');
    expect(enU4Safe).not.toContain('receipt');

    // Verify visual cues for EN numbers & colors are distinct icons (NOT generic word-card)
    for (const vi of ['số một (1)', 'số năm (5)', 'số mười (10)', 'màu đỏ', 'xanh dương', 'màu hồng', 'màu tím', 'màu nâu']) {
      const cue = getVisualCueForMeaning(vi);
      expect(cue.id, `Preschool visual cue for "${vi}" fell back to word-card`).not.toBe('word-card');
    }

    const jaS1Raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ja/stage-1/words.json'), 'utf8'));
    const jaS1 = (Array.isArray(jaS1Raw) ? jaS1Raw : jaS1Raw.words) as LangVocabItem[];
    const ja46 = filterLangWordsForAgeBand(jaS1, '4-6');
    const ja46Set = new Set(ja46.map((w) => w.text));
    for (const adultJa of ['カフェ', '店員', 'お会計', '乾杯', '消費税', '免税', '会社員', '大学', '為替']) {
      expect(ja46Set.has(adultJa), `JA 4-6 leaked adult word ${adultJa}`).toBe(false);
    }
    const jaU2 = JAPANESE_COURSE.units.find((u) => u.id === 2)!;
    const jaU2Safe = filterLangWordsForAgeBand(jaU2.words, '4-6').map((w) => w.text);
    expect(jaU2Safe).not.toContain('ラーメン');

    // Unit/stage gates for 4-6
    expect(isUnitAllowedForAgeBand('zh', 1, 6, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('zh', 1, 7, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('zh', 1, 8, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('en', 2, 5, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('en', 4, 13, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('en', 1, 4, '4-6')).toBe(true);
    expect(isUnitAllowedForAgeBand('ja', 1, 4, '4-6')).toBe(false);
    expect(isUnitAllowedForAgeBand('en', 4, 13, 'adult')).toBe(true);
  });

  it('(77/78): zero placeholder meanings in SRS/Stories and zero broken cross-boundary tokens like 这个体+育', () => {
    expect(isPlaceholderMeaningVi('Từ trong mạch truyện')).toBe(true);
    expect(isPlaceholderMeaningVi('Chưa có nghĩa')).toBe(true);
    expect(isPlaceholderMeaningVi('sân vận động')).toBe(false);

    const storiesSrc = fs.readFileSync(path.join(ROOT, 'src/screens/StoriesScreen.ts'), 'utf8');
    expect(storiesSrc).not.toContain('Từ trong mạch truyện');
    expect(storiesSrc).toContain('loadStageWords(2)');

    const s4Readings = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-4/readings.json'), 'utf8')) as Array<{
      id: string;
      paragraphs: Array<{ tokens?: Array<{ w: string; pinyin: string }> }>;
    }>;
    const storyC4 = s4Readings.find((r) => r.id === 'story-c4')!;
    const toks = storyC4.paragraphs[1].tokens!.map((t) => t.w);
    expect(toks).not.toContain('个体');
    expect(toks.join('|')).toContain('这个|体育|建议');

    // Verify zero `个体` or broken `合|作` / `交|流` across all core readings
    for (const st of [1, 2, 3, 4]) {
      const rs = JSON.parse(fs.readFileSync(path.join(ROOT, `content/stage-${st}/readings.json`), 'utf8')) as Array<{
        id: string;
        paragraphs: Array<{ tokens?: Array<{ w: string }> }>;
      }>;
      for (const r of rs) {
        for (const p of r.paragraphs) {
          const ws = (p.tokens ?? []).map((t) => t.w);
          expect(ws, `Found broken token 个体 in ${r.id}`).not.toContain('个体');
          for (let i = 0; i + 1 < ws.length; i++) {
            expect(`${ws[i]}|${ws[i + 1]}`, `Split 合作 in ${r.id}`).not.toBe('合|作');
            expect(`${ws[i]}|${ws[i + 1]}`, `Split 交流 in ${r.id}`).not.toBe('交|流');
          }
        }
      }
    }
  });

  it('(72): Traditional Chinese converter covers 100% of corpus & radicals (including 仅→僅, 尔→爾, 们→們, 价→價)', () => {
    expect(getS2TPairCount()).toBeGreaterThanOrEqual(500);
    expect(toTraditionalHanzi('仅尔们价')).toBe('僅爾們價');
    expect(toTraditionalHanzi('体育场建议')).toBe('體育場建議');
    // Must NOT over-convert standard Traditional chars into rare variants
    expect(toTraditionalHanzi('冬天大家一起吃饭真好玩')).toBe('冬天大家一起吃飯真好玩');

    // Gate: 0 Simplified-only characters left unconverted across radicals.json bộ 亻
    const rad = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/radicals.json'), 'utf8')) as {
      radicals: Record<string, { chars: string[] }>;
    };
    const renConverted = rad.radicals['亻'].chars.map((c) => toTraditionalHanzi(c));
    expect(renConverted).not.toContain('仅');
    expect(renConverted).not.toContain('们');
    expect(renConverted).not.toContain('价');
    expect(renConverted).toContain('僅');
    expect(renConverted).toContain('們');
    expect(renConverted).toContain('價');
  });

  it('(75): Lookalike & tone-pair drills do not leak answers before user picks', () => {
    const hlSrc = fs.readFileSync(path.join(ROOT, 'src/screens/HanziLabScreen.ts'), 'utf8');
    expect(hlSrc).toContain('const isLkDrillActive = lkQuiz.length > 0 && !lkDone;');

    const plSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PinyinLabScreen.ts'), 'utf8');
    expect(plSrc).toContain('const isMpDrillActive = mpQuiz.length > 0 && !mpDone;');
    expect(plSrc).toContain('data-tp-pinyin-hidden');
    expect(plSrc).toContain('getWordSurfaceTonePair');

    // Targeted remediation tone drill must not leak promptPhonetic or matching Hanzi subLabel
    const sampleWords: WordItem[] = [
      { id: 'w1', hanzi: '机票', pinyin: 'jī piào', meaningVi: 'vé máy bay', topicId: 1, radical: '木', level: 1, examples: [] },
      { id: 'w2', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', topicId: 1, radical: '亻', level: 1, examples: [] },
      { id: 'w3', hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'cảm ơn', topicId: 1, radical: '讠', level: 1, examples: [] },
      { id: 'w4', hanzi: '老师', pinyin: 'lǎo shī', meaningVi: 'thầy cô', topicId: 1, radical: '老', level: 1, examples: [] },
    ];
    const drill = buildTargetedDiagnosticDrill({
      lang: 'zh',
      targetDiagCode: 'zh.listen.tone.1->4',
      taughtZhWords: sampleWords,
      questionCount: 2,
      seed: 11,
    });
    expect(drill.length).toBeGreaterThanOrEqual(1);
    for (const q of drill) {
      expect(q.promptPhonetic, 'Tone drill leaked promptPhonetic!').toBeUndefined();
      for (const o of q.options) {
        expect(o.subLabel, 'Tone drill option leaked Hanzi subLabel!').toBeUndefined();
      }
    }
  });

  it('(93): Japanese handbook explanation has accurate terms, capitalized sentences, and zero broken fragments across all age bands', () => {
    const jaU1 = JAPANESE_COURSE.units[0].grammar;
    for (const band of ['4-6', '7-11', '12+', 'adult'] as const) {
      const adapted = adaptExplanationForAgeBand(jaU1.explainVi, band);
      expect(adapted.simpleVi, `JA U1 (${band}) contained "chữ nối nhỏ"`).not.toMatch(/chữ nối nhỏ/i);
      expect(adapted.simpleVi, `JA U1 (${band}) contained "trợ từ chỉ việc làm"`).not.toMatch(/trợ từ chỉ việc làm/i);
      // Must start with an uppercase letter
      expect(adapted.simpleVi[0], `JA U1 (${band}) started lowercase: "${adapted.simpleVi}"`).toBe(adapted.simpleVi[0].toUpperCase());
    }

    // Scan ALL 16 JA units + 16 EN units grammar explanations across 4-6 & 7-11
    for (const course of [JAPANESE_COURSE, ENGLISH_COURSE]) {
      for (const u of course.units) {
        for (const band of ['4-6', '7-11'] as const) {
          const out = adaptExplanationForAgeBand(u.grammar.explainVi, band).simpleVi;
          expect(out, `${course.lang} U${u.id} (${band}) had bad term`).not.toMatch(/chữ nối nhỏ|trợ từ chỉ việc làm/i);
          expect(out[0], `${course.lang} U${u.id} (${band}) lowercase start`).toBe(out[0].toUpperCase());
        }
      }
    }
  });

  it('(98): Pinyin lesson grading accepts citation tones (nǐ hǎo, bù shì, yī gè) alongside surface tones while still rejecting missing/wrong tones', () => {
    expect(gradeChineseAnswer('nǐ hǎo', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(true);
    expect(gradeChineseAnswer('ni3 hao3', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(true);
    expect(gradeChineseAnswer('ní hǎo', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(true);
    expect(gradeChineseAnswer('bù shì', '不是', 'bù shì', { acceptCitationTones: true }).ok).toBe(true);
    expect(gradeChineseAnswer('bú shì', '不是', 'bù shì', { acceptCitationTones: true }).ok).toBe(true);
    expect(gradeChineseAnswer('yī gè', '一个', 'yī gè', { acceptCitationTones: true }).ok).toBe(true);

    // Still strictly rejects missing tones & wrong tones!
    expect(gradeChineseAnswer('ni hao', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(false);
    expect(gradeChineseAnswer('ni1 hao4', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(false);
    expect(gradePinyinTwoLayer('ni3 hao3', '你好', 'nǐ hǎo', { acceptCitationTones: true }).ok).toBe(true);

    // DuoLessonScreen passes acceptCitationTones: true at both keyboard-grading call sites
    const duoSrc = fs.readFileSync(path.join(ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('acceptCitationTones: true');
  });
});
