import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { LessonItem, WordItem } from '../types/curriculum';
import { evaluateTextAgeGate } from './ageContentGate';
import { normalizeExactPinyinKey } from './distractorDiagnostics';
import {
  buildMockExamBlueprint,
  gradeMockExamAttempt,
  isTemplateMockSentence,
  MOCK_EXAM_DURATION_SEC,
  type MockSection,
} from './mockExamGenerator';

const ROOT = path.resolve(__dirname, '../..');

function loadZhStageData(stage: 1 | 2 | 3 | 4): { words: WordItem[]; lessons: LessonItem[] } {
  const words = JSON.parse(
    fs.readFileSync(path.join(ROOT, `content/stage-${stage}/words.json`), 'utf8'),
  ) as WordItem[];
  const lessons = JSON.parse(
    fs.readFileSync(path.join(ROOT, `content/stage-${stage}/lessons.json`), 'utf8'),
  ) as LessonItem[];
  return { words, lessons };
}

function loadLangExtraWords(lang: LangCode, stage: 1 | 2 | 3 | 4): LangVocabItem[] {
  const file = path.join(ROOT, `content/${lang}/stage-${stage}/words.json`);
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as LangVocabItem[] | { words?: LangVocabItem[] };
  return Array.isArray(raw) ? raw : Array.isArray(raw?.words) ? raw.words : [];
}

describe('YL-100 · Bộ sinh đề Kiểm Tra Tổng Hợp Nội Bộ 16 câu (4×4) cho toàn ma trận 3 ngôn ngữ × 4 chặng', () => {
  it('ma trận 12 đề thi thật (ZH/EN/JA × Chặng 1..4): đúng 16 câu (4×4), 0 trùng nhãn, 0 đồng âm Nghe hiểu, 0 lặp từ, 0 câu template Đọc hiểu, nhãn trung thực', () => {
    const sections: MockSection[] = ['Nghe hiểu', 'Từ vựng', 'Ngữ pháp', 'Đọc hiểu'];

    for (const stage of [1, 2, 3, 4] as const) {
      // 1. ZH
      const { words: zhWords, lessons: zhLessons } = loadZhStageData(stage);
      const zhWordById = new Map(zhWords.map((w) => [w.id, w]));
      const zhBp = buildMockExamBlueprint({
        lang: 'zh',
        stage,
        words: zhWords,
        lessons: zhLessons,
        ageBand: 'adult',
        seed: 700 + stage * 53,
      });

      expect(zhBp.durationSec).toBe(MOCK_EXAM_DURATION_SEC);
      expect(zhBp.scopeLabelVi).toContain(`Chặng ${stage}`);
      expect(zhBp.scopeLabelVi).not.toMatch(/HSK|CEFR|JLPT|CHỨNG NHẬN/i);
      expect(zhBp.disclaimerVi).toMatch(/không thay thế kỳ thi khảo thí chính thức/i);
      expect(zhBp.questions.length, `ZH stage ${stage} length`).toBe(16);

      for (const sec of sections) {
        expect(
          zhBp.questions.filter((q) => q.section === sec).length,
          `ZH stage ${stage} section ${sec}`,
        ).toBe(4);
      }

      // 0 lặp từ giữa Nghe hiểu, Từ vựng & Đọc hiểu (12 câu phân biệt)
      const zhLvrIds = zhBp.questions
        .filter((q) => q.section !== 'Ngữ pháp')
        .map((q) => q.sourceItemId);
      expect(new Set(zhLvrIds).size, `ZH stage ${stage} unique L/V/R`).toBe(12);
      expect(zhBp.uniqueSourceCount, `ZH stage ${stage} uniqueSourceCount`).toBeGreaterThanOrEqual(14);

      for (const q of zhBp.questions) {
        const normLabels = q.options.map((o) => o.label.trim().toLowerCase());
        expect(new Set(normLabels).size, `ZH stage ${stage} ${q.id} unique labels`).toBe(q.options.length);
        expect(q.options.some((o) => o.value === q.answer), `ZH stage ${stage} ${q.id} answer in options`).toBe(true);
        if (q.section === 'Nghe hiểu') {
          const pys = q.options
            .map((o) => normalizeExactPinyinKey(zhWordById.get(o.value)?.pinyin ?? ''))
            .filter(Boolean);
          expect(new Set(pys).size, `ZH stage ${stage} ${q.id} no homophone pinyin`).toBe(pys.length);
        }
      }

      // 2. EN & JA
      for (const lang of ['en', 'ja'] as const) {
        const course = lang === 'en' ? ENGLISH_COURSE : JAPANESE_COURSE;
        const stageUnits = course.units.filter((u) => u.stage === stage);
        const extraStageWords = loadLangExtraWords(lang, stage);
        const bp = buildMockExamBlueprint({
          lang,
          stage,
          stageUnits,
          extraStageWords,
          ageBand: 'adult',
          seed: 900 + stage * 71 + (lang === 'ja' ? 19 : 0),
        });

        expect(bp.durationSec).toBe(MOCK_EXAM_DURATION_SEC);
        expect(bp.scopeLabelVi).toContain(`Chặng ${stage}`);
        expect(bp.scopeLabelVi).not.toMatch(/HSK|CEFR|JLPT|CHỨNG NHẬN/i);
        expect(bp.questions.length, `${lang} stage ${stage} length`).toBe(16);

        for (const sec of sections) {
          expect(
            bp.questions.filter((q) => q.section === sec).length,
            `${lang} stage ${stage} section ${sec}`,
          ).toBe(4);
        }

        const lvrIds = bp.questions
          .filter((q) => q.section !== 'Ngữ pháp')
          .map((q) => q.sourceItemId);
        expect(new Set(lvrIds).size, `${lang} stage ${stage} unique L/V/R`).toBe(12);
        expect(bp.uniqueSourceCount, `${lang} stage ${stage} uniqueSourceCount`).toBeGreaterThanOrEqual(14);

        const allStageWords = new Map<string, LangVocabItem>();
        for (const u of stageUnits) {
          for (const w of u.words) allStageWords.set(w.id, w);
        }
        for (const w of extraStageWords) allStageWords.set(w.id, w);

        // Đếm số câu tự nhiên trong stage để kiểm điều kiện 0 template ở Đọc hiểu
        const naturalCount = Array.from(allStageWords.values()).filter((w) =>
          [w.example, ...(w.examples ?? [])].some((ex) => ex?.target && !isTemplateMockSentence(ex.target)),
        ).length;

        for (const q of bp.questions) {
          const normLabels = q.options.map((o) => o.label.trim().toLowerCase());
          expect(new Set(normLabels).size, `${lang} stage ${stage} ${q.id} unique labels`).toBe(q.options.length);
          expect(q.options.some((o) => o.value === q.answer), `${lang} stage ${stage} ${q.id} answer in options`).toBe(true);

          if (q.section === 'Nghe hiểu' && lang === 'ja') {
            const readings = q.options
              .map((o) => (allStageWords.get(o.value)?.reading ?? '').trim().toLowerCase())
              .filter(Boolean);
            expect(new Set(readings).size, `JA stage ${stage} ${q.id} no homophone reading`).toBe(readings.length);
          }

          if (q.section === 'Đọc hiểu' && naturalCount >= 4) {
            expect(
              isTemplateMockSentence(q.stimulus),
              `${lang} stage ${stage} ${q.id} reading stimulus must not match template: ${q.stimulus}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('cổng an toàn độ tuổi ageBand=7-11 (DT2-004): 20 seed Chặng 1 ZH & JA có 0 mục nhạy cảm (hẹn hò/rượu/bia/thuốc lá)', () => {
    const { words: zhWords1, lessons: zhLessons1 } = loadZhStageData(1);
    const jaUnits1 = JAPANESE_COURSE.units.filter((u) => u.stage === 1);
    const jaExtra1 = loadLangExtraWords('ja', 1);

    for (let seed = 1; seed <= 20; seed++) {
      const zhBp = buildMockExamBlueprint({
        lang: 'zh',
        stage: 1,
        words: zhWords1,
        lessons: zhLessons1,
        ageBand: '7-11',
        seed: seed * 97,
      });
      expect(zhBp.questions.length).toBe(16);
      for (const q of zhBp.questions) {
        const probe = [q.stimulus ?? '', q.subStimulus ?? '', q.explainVi, ...q.options.map((o) => o.label)].join(' ');
        expect(evaluateTextAgeGate(probe, '7-11'), `ZH seed ${seed} ${q.id} leaked: ${probe}`).toBeNull();
      }

      const jaBp = buildMockExamBlueprint({
        lang: 'ja',
        stage: 1,
        stageUnits: jaUnits1,
        extraStageWords: jaExtra1,
        ageBand: '7-11',
        seed: seed * 101,
      });
      expect(jaBp.questions.length).toBe(16);
      for (const q of jaBp.questions) {
        const probe = [q.stimulus ?? '', q.subStimulus ?? '', q.explainVi, ...q.options.map((o) => o.label)].join(' ');
        expect(evaluateTextAgeGate(probe, '7-11'), `JA seed ${seed} ${q.id} leaked: ${probe}`).toBeNull();
      }
    }
  });

  it('nhận diện đủ cả 8 khung template EN (DT2-036) & khung 会話で「...」をよく使います JA (DT2-043)', () => {
    const templates = [
      'Understanding "policy" helps you communicate naturally.',
      'You will often hear "deadline" at work.',
      'In B2 discussions, people use "framework" frequently.',
      'In everyday conversation, this phrase is common.',
      'This word feels very natural in speech.',
      'It helps explain the main idea clearly.',
      'When people talk about health, they mention this.',
      'A common way to use this word is in a question.',
      '会話で「予定」をよく使います。',
    ];
    for (const t of templates) {
      expect(isTemplateMockSentence(t), `must detect template: ${t}`).toBe(true);
    }
    expect(isTemplateMockSentence('I drink coffee every morning before work.')).toBe(false);
    expect(isTemplateMockSentence('毎朝、図書館で日本語を勉強します。')).toBe(false);
  });

  it('taught_set prioritization & gradeMockExamAttempt: chỉ chấm điểm trên taught_set, không phạt/không bơm điểm từ câu chưa dạy, 0/0 không thành 100%', () => {
    const { words: zhWords1, lessons: zhLessons1 } = loadZhStageData(1);

    // 1. Khi người học đã học 24 từ đầu của Chặng 1 -> đề ưu tiên rút 100% câu từ vựng/nghe/đọc từ taught_set
    const taught24 = new Set(zhWords1.slice(0, 24).map((w) => w.id));
    const bp24 = buildMockExamBlueprint({
      lang: 'zh',
      stage: 1,
      words: zhWords1,
      lessons: zhLessons1,
      taughtWordIds: taught24,
      seed: 1234,
    });
    expect(bp24.questions.length).toBe(16);
    const lvrQs = bp24.questions.filter((q) => q.section !== 'Ngữ pháp');
    expect(lvrQs.every((q) => q.inTaughtSet && taught24.has(q.sourceItemId))).toBe(true);

    // 2. Khi người học mới học 6 từ -> đề vẫn đủ 16 câu nhưng chỉ các câu thuộc taught_set được chấm điểm!
    const taught6 = new Set(zhWords1.slice(0, 6).map((w) => w.id));
    const bpPartial = buildMockExamBlueprint({
      lang: 'zh',
      stage: 1,
      words: zhWords1,
      lessons: zhLessons1,
      taughtWordIds: taught6,
      taughtPatternIds: new Set<string>(),
      seed: 2026,
    });
    expect(bpPartial.questions.length).toBe(16);
    expect(bpPartial.taughtQuestionCount).toBeGreaterThan(0);
    expect(bpPartial.untaughtQuestionCount).toBeGreaterThan(0);
    expect(bpPartial.taughtQuestionCount + bpPartial.untaughtQuestionCount).toBe(16);

    // 2a. Trả lời ĐÚNG toàn bộ câu thuộc taught_set, SAI toàn bộ câu ngoài taught_set -> scorePct === 100% (không bị phạt câu chưa dạy!)
    const answersRightTaughtWrongUntaught = new Map<string, string>();
    for (const q of bpPartial.questions) {
      if (q.inTaughtSet) {
        answersRightTaughtWrongUntaught.set(q.id, q.answer);
      } else {
        const wrongOpt = q.options.find((o) => o.value !== q.answer);
        answersRightTaughtWrongUntaught.set(q.id, wrongOpt?.value ?? '__wrong__');
      }
    }
    const gradeA = gradeMockExamAttempt(bpPartial, answersRightTaughtWrongUntaught);
    expect(gradeA.gradedCount).toBe(bpPartial.taughtQuestionCount);
    expect(gradeA.correctCount).toBe(bpPartial.taughtQuestionCount);
    expect(gradeA.untaughtExcludedCount).toBe(bpPartial.untaughtQuestionCount);
    expect(gradeA.scorePct).toBe(100);
    expect(gradeA.hasGradedItems).toBe(true);
    expect(gradeA.shouldRecordVerifiedStage).toBe(true);
    expect(gradeA.weakestSection).toBeNull();
    expect(
      gradeA.questionResults
        .filter((r) => !r.inTaughtSet)
        .every((r) => r.countedInScore === false && r.diagCategory === 'untaught-excluded'),
    ).toBe(true);

    // 2b. Trả lời SAI toàn bộ câu thuộc taught_set, ĐÚNG toàn bộ câu ngoài taught_set -> scorePct === 0% (không bơm điểm ảo!)
    const answersWrongTaughtRightUntaught: Record<string, string> = {};
    for (const q of bpPartial.questions) {
      if (q.inTaughtSet) {
        const wrongOpt = q.options.find((o) => o.value !== q.answer);
        answersWrongTaughtRightUntaught[q.id] = wrongOpt?.value ?? '__wrong__';
      } else {
        answersWrongTaughtRightUntaught[q.id] = q.answer;
      }
    }
    const gradeB = gradeMockExamAttempt(bpPartial, answersWrongTaughtRightUntaught);
    expect(gradeB.gradedCount).toBe(bpPartial.taughtQuestionCount);
    expect(gradeB.correctCount).toBe(0);
    expect(gradeB.scorePct).toBe(0);
    expect(gradeB.untaughtCorrectCount).toBe(bpPartial.untaughtQuestionCount);
    expect(gradeB.weakestSection).not.toBeNull();
    expect(gradeB.weakestSection!.pct).toBe(0);

    // 3. Khi taught_set RỖNG (0 câu thuộc taught_set) -> mẫu số 0 KHÔNG mặc định 100% (DT2-067) và không ghi verifiedStage
    const gradeEmpty = gradeMockExamAttempt(bpPartial, answersRightTaughtWrongUntaught, {
      taughtWordIds: [],
      taughtPatternIds: [],
    });
    expect(gradeEmpty.gradedCount).toBe(0);
    expect(gradeEmpty.scorePct).toBe(0);
    expect(gradeEmpty.hasGradedItems).toBe(false);
    expect(gradeEmpty.shouldRecordVerifiedStage).toBe(false);
    expect(gradeEmpty.untaughtExcludedCount).toBe(16);
    expect(gradeEmpty.sectionStats.every((s) => s.pct === null)).toBe(true);
  });
});
