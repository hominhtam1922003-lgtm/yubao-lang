// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkBankTileDistractors,
  checkClozeFrameSubstitution,
  checkLangSourceAlignment,
  checkOptionsIntegrity,
  checkPairsIntegrity,
  checkPureListeningHomophoneCollision,
  checkZhSourceAlignment,
  runMechanicalAnswerBankAudit,
  type FullMechanicalAuditReport,
  type MechanicalViolation,
} from './exerciseAnswerIntegrityAudit';

describe('Mechanical Answer-Bank Integrity Gate — Layer 1 & Layer 2 (ZH / EN / JA)', () => {
  let report: FullMechanicalAuditReport;

  beforeAll(() => {
    report = runMechanicalAnswerBankAudit({
      seeds: [1, 2, 3],
      includeStatic: true,
      includeAuxiliarySessions: true,
    });
  }, 120_000);

  it('audits full dynamic + legendary + homophone-stress + static exercise bank across ZH, EN, and JA', () => {
    console.log(
      `[MechanicalAudit L1+L2] total=${report.totalQuestionsChecked} (zh=${report.byLang.zh.questionsChecked} [dyn=${report.byLang.zh.dynamicQuestionsChecked},static=${report.byLang.zh.staticQuestionsChecked}], en=${report.byLang.en.questionsChecked} [dyn=${report.byLang.en.dynamicQuestionsChecked},static=${report.byLang.en.staticQuestionsChecked}], ja=${report.byLang.ja.questionsChecked} [dyn=${report.byLang.ja.dynamicQuestionsChecked},static=${report.byLang.ja.staticQuestionsChecked}]) violations=${report.totalViolations}`,
    );
    expect(report.byLang.zh.questionsChecked).toBeGreaterThan(9500);
    expect(report.byLang.en.questionsChecked).toBeGreaterThan(7000);
    expect(report.byLang.ja.questionsChecked).toBeGreaterThan(7000);
    expect(report.totalQuestionsChecked).toBeGreaterThan(24000);
  });

  it('ZH has 0 mechanical violations across Layer 1 (taught_set/options/pairs/tiles) and Layer 2 (source meaning/context/homophones)', () => {
    const zhViolations = report.violations.filter((v) => v.lang === 'zh');
    expect(zhViolations, JSON.stringify(zhViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.zh.totalViolations).toBe(0);
  });

  it('EN has 0 mechanical violations across Layer 1 (taught_set/options/pairs/tiles) and Layer 2 (source meaning/context/homophones)', () => {
    const enViolations = report.violations.filter((v) => v.lang === 'en');
    expect(enViolations, JSON.stringify(enViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.en.totalViolations).toBe(0);
  });

  it('JA has 0 mechanical violations across Layer 1 (taught_set/options/pairs/tiles) and Layer 2 (source meaning/context/homophones)', () => {
    const jaViolations = report.violations.filter((v) => v.lang === 'ja');
    expect(jaViolations, JSON.stringify(jaViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.ja.totalViolations).toBe(0);
  });

  it('Layer-1 fault-injection teeth: catches missing answer, colliding distractor, duplicate options, duplicate pairs, and duplicate bank tile', () => {
    const missingAns: MechanicalViolation[] = [];
    checkOptionsIntegrity({
      lang: 'zh',
      layer: 'dynamic',
      ref: 'synth:missing',
      kind: 'listen-meaning',
      answer: 'w-999',
      options: [
        { label: 'xin chào', value: 'w-1' },
        { label: 'cảm ơn', value: 'w-2' },
      ],
      out: missingAns,
    });
    expect(missingAns.some((v) => v.code === 'answer_not_in_options')).toBe(true);

    const distractorMatchesAns: MechanicalViolation[] = [];
    checkOptionsIntegrity({
      lang: 'en',
      layer: 'dynamic',
      ref: 'synth:collide',
      kind: 'listen-meaning',
      answer: 'w-1',
      options: [
        { label: 'Xin chào', value: 'w-1' },
        { label: 'xin   chào', value: 'w-2' },
        { label: 'Tạm biệt', value: 'w-3' },
      ],
      out: distractorMatchesAns,
    });
    expect(distractorMatchesAns.some((v) => v.code === 'distractor_matches_answer')).toBe(true);
    expect(distractorMatchesAns.some((v) => v.code === 'duplicate_options')).toBe(true);

    const dupOptions: MechanicalViolation[] = [];
    checkOptionsIntegrity({
      lang: 'ja',
      layer: 'dynamic',
      ref: 'synth:dup',
      kind: 'listen-target',
      answer: '水',
      options: [
        { label: '水', value: '水' },
        { label: 'お茶', value: 'お茶' },
        { label: 'お茶', value: 'お茶' },
      ],
      out: dupOptions,
    });
    expect(dupOptions.some((v) => v.code === 'duplicate_options')).toBe(true);

    const badPairs: MechanicalViolation[] = [];
    checkPairsIntegrity({
      lang: 'zh',
      layer: 'dynamic',
      ref: 'synth:pairs',
      kind: 'match-pairs',
      pairs: [
        { id: 'w-1', left: '你好', right: 'xin chào' },
        { id: 'w-untaught', left: '您好', right: 'Xin chào' },
      ],
      allowedIds: new Set(['w-1']),
      out: badPairs,
    });
    expect(badPairs.some((v) => v.code === 'answer_not_in_taught_set')).toBe(true);
    expect(badPairs.some((v) => v.code === 'duplicate_pairs')).toBe(true);

    const dupTile: MechanicalViolation[] = [];
    checkBankTileDistractors({
      lang: 'en',
      layer: 'dynamic',
      ref: 'synth:tile',
      kind: 'listen-tap',
      answerText: 'Taste this soup now.',
      bankTiles: ['Taste', 'this', 'soup', 'now', 'soup', 'serve'],
      out: dupTile,
    });
    expect(dupTile.some((v) => v.code === 'distractor_tile_duplicates_answer')).toBe(true);
  });

  it('Layer-2 fault-injection teeth: catches pure-listening homophone collisions (ZH/EN/JA), wrong source meaning, and cloze frame mismatch', () => {
    // 1) Đồng âm thuần trên cả 3 ngôn ngữ (他/她, sore/soar, 橋/はし)
    const zhHomo: MechanicalViolation[] = [];
    checkPureListeningHomophoneCollision({
      lang: 'zh',
      layer: 'dynamic',
      ref: 'synth:zh-homo',
      kind: 'listen-hanzi',
      answer: '他',
      options: [
        { label: '他', sub: 'tā', value: '他' },
        { label: '她', sub: 'tā', value: '她' },
      ],
      out: zhHomo,
    });
    expect(zhHomo.some((v) => v.code === 'homophone_distractor_collision')).toBe(true);

    const enHomo: MechanicalViolation[] = [];
    checkPureListeningHomophoneCollision({
      lang: 'en',
      layer: 'dynamic',
      ref: 'synth:en-homo',
      kind: 'listen-target',
      answer: 'sore',
      options: [
        { label: 'sore', sub: '/sɔːr/', value: 'sore' },
        { label: 'soar', sub: '/sɔːr/', value: 'soar' },
      ],
      out: enHomo,
    });
    expect(enHomo.some((v) => v.code === 'homophone_distractor_collision')).toBe(true);

    const jaHomo: MechanicalViolation[] = [];
    checkPureListeningHomophoneCollision({
      lang: 'ja',
      layer: 'dynamic',
      ref: 'synth:ja-homo',
      kind: 'listen-target',
      answer: '橋',
      options: [
        { label: '橋', sub: 'はし · hashi', value: '橋' },
        { label: 'はし', sub: 'hashi', value: 'はし' },
      ],
      out: jaHomo,
    });
    expect(jaHomo.some((v) => v.code === 'homophone_distractor_collision')).toBe(true);

    // 2) Đáp án gắn nhầm nghĩa của từ đồng âm khác (他 "anh ấy" nhưng nhãn đáp án lại là "cô ấy" của 她)
    const zhWrongMean: MechanicalViolation[] = [];
    checkZhSourceAlignment({
      q: {
        id: 'synth-zh-wrong-mean',
        kind: 'listen-meaning',
        badge: 'Test',
        promptVi: 'Test',
        hanzi: '他',
        pinyin: 'tā',
        meaningVi: 'anh ấy',
        options: [
          { label: 'cô ấy', value: 'w-ta-m' },
          { label: 'tôi', value: 'w-wo' },
        ],
        answer: 'w-ta-m',
        explainVi: '他 (tā) = anh ấy',
        sourceWord: {
          id: 'w-ta-m',
          hanzi: '他',
          pinyin: 'tā',
          meaningVi: 'anh ấy',
          radical: '亻',
          level: 1,
          examples: [],
        },
      },
      ref: 'synth:zh-wrong-mean',
      wordById: new Map(),
      out: zhWrongMean,
    });
    expect(zhWrongMean.some((v) => v.code === 'answer_source_meaning_mismatch')).toBe(true);

    // 3) Đáp án câu tiếng Anh gán nhầm câu ví dụ của từ khác
    const enWrongCtx: MechanicalViolation[] = [];
    checkLangSourceAlignment({
      lang: 'en',
      q: {
        id: 'synth-en-wrong-ctx',
        kind: 'listen-tap',
        badge: 'Test',
        promptVi: 'Test',
        sentenceTarget: 'Birds soar high in the sky.',
        sentenceVi: 'Chim bay cao trên bầu trời.',
        answer: 'Birds soar high in the sky.',
        explainVi: 'Test',
        sourceWord: {
          id: 'en-sore',
          unitId: 7,
          text: 'sore',
          phonetic: '/sɔːr/',
          meaningVi: 'đau rát',
          example: { target: 'I have a sore throat.', vi: 'Tôi bị đau họng.' },
        },
      },
      ref: 'synth:en-wrong-ctx',
      wordById: new Map(),
      out: enWrongCtx,
    });
    expect(enWrongCtx.some((v) => v.code === 'answer_context_frame_mismatch')).toBe(true);

    // 4) Khung điền từ + đáp án không khớp câu mẫu
    const badFrame: MechanicalViolation[] = [];
    checkClozeFrameSubstitution({
      lang: 'en',
      layer: 'dynamic',
      ref: 'synth:bad-frame',
      kind: 'pattern-cloze',
      frame: 'Where ___ you from?',
      answer: 'is',
      expectedSentence: 'Where are you from?',
      out: badFrame,
    });
    expect(badFrame.some((v) => v.code === 'answer_context_frame_mismatch')).toBe(true);
  });
});
