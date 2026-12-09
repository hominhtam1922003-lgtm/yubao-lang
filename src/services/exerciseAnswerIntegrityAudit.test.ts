// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkBankTileDistractors,
  checkOptionsIntegrity,
  checkPairsIntegrity,
  runMechanicalAnswerBankAudit,
  type FullMechanicalAuditReport,
  type MechanicalViolation,
} from './exerciseAnswerIntegrityAudit';

describe('Mechanical Answer-Bank Integrity Gate (ZH / EN / JA)', () => {
  let report: FullMechanicalAuditReport;

  beforeAll(() => {
    report = runMechanicalAnswerBankAudit({
      seeds: [1, 2, 3],
      includeStatic: true,
      includeAuxiliarySessions: true,
    });
  }, 60_000);

  it('audits full dynamic + static exercise bank across ZH, EN, and JA', () => {
    expect(report.byLang.zh.questionsChecked).toBeGreaterThan(8000);
    expect(report.byLang.en.questionsChecked).toBeGreaterThan(6000);
    expect(report.byLang.ja.questionsChecked).toBeGreaterThan(6000);
    expect(report.totalQuestionsChecked).toBeGreaterThan(20000);
  });

  it('ZH has 0 mechanical violations (taught_set, distractor != answer, unique options/pairs/tiles)', () => {
    const zhViolations = report.violations.filter((v) => v.lang === 'zh');
    expect(zhViolations, JSON.stringify(zhViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.zh.totalViolations).toBe(0);
  });

  it('EN has 0 mechanical violations (taught_set, distractor != answer, unique options/pairs/tiles)', () => {
    const enViolations = report.violations.filter((v) => v.lang === 'en');
    expect(enViolations, JSON.stringify(enViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.en.totalViolations).toBe(0);
  });

  it('JA has 0 mechanical violations (taught_set, distractor != answer, unique options/pairs/tiles)', () => {
    const jaViolations = report.violations.filter((v) => v.lang === 'ja');
    expect(jaViolations, JSON.stringify(jaViolations.slice(0, 5), null, 2)).toEqual([]);
    expect(report.byLang.ja.totalViolations).toBe(0);
  });

  it('fault-injection teeth: catches missing answer, colliding distractor, duplicate options, duplicate pairs, and duplicate bank tile', () => {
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
});
