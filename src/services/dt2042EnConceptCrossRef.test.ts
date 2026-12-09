import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import type { LangVocabItem } from '../data/lang/langTypes';
import {
  areEnWordsSameConcept,
  auditEnCrossRepoConceptLinks,
  deduplicateEnWordsByConcept,
  EN_CONCEPT_CROSS_REFS,
  getCanonicalEnConceptId,
} from './enConceptCrossRef';
import { pickSmartLangDistractors } from './langCourseEngine';

const rootDir = process.cwd();
const courseCoreWords: LangVocabItem[] = ENGLISH_COURSE.units.flatMap((u) => u.words);
const stageWords: LangVocabItem[] = [1, 2, 3, 4].flatMap((st) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, `content/en/stage-${st}/words.json`), 'utf8')),
);

describe('DT2-042: Bảng tham chiếu chéo 13 cặp khái niệm EN giữa englishCourse.ts và stage/words.json', () => {
  it('ánh xạ đầy đủ 13 cặp xác nhận cứng trên dữ liệu thật của cả 2 kho EN', () => {
    expect(EN_CONCEPT_CROSS_REFS.length).toBe(13);

    const audit = auditEnCrossRepoConceptLinks(courseCoreWords, stageWords);
    expect(audit.unresolvedConceptIds).toEqual([]);
    expect(audit.linkedPairsResolved.length).toBe(13);

    // Mọi cặp đều dùng chung 1 canonical conceptId
    for (const entry of EN_CONCEPT_CROSS_REFS) {
      const [a, b] = entry.terms;
      expect(getCanonicalEnConceptId(a)).toBe(entry.conceptId);
      expect(getCanonicalEnConceptId(b)).toBe(entry.conceptId);
      expect(areEnWordsSameConcept(a, b)).toBe(true);
    }
    expect(areEnWordsSameConcept('fine', 'coffee')).toBe(false);
  });

  it('bài tập & hàng đợi ôn tập không còn bốc 2 từ cùng khái niệm làm nhiễu của nhau hay lặp đôi trong cùng phiên', () => {
    const fineWord = courseCoreWords.find((w) => w.text.toLowerCase() === 'fine')!;
    const okayWord = stageWords.find((w) => w.text.toLowerCase() === 'okay')!;
    expect(fineWord).toBeDefined();
    expect(okayWord).toBeDefined();

    const pool: LangVocabItem[] = [
      fineWord,
      okayWord,
      ...stageWords.filter((w) => !['okay', 'fine'].includes(w.text.toLowerCase())).slice(0, 12),
    ];

    // Khi đích là `fine`, `okay` (cùng khái niệm) bị loại khỏi tập nhiễu!
    const distractors = pickSmartLangDistractors(fineWord, pool, pool, 3, 42, true, pool, { lang: 'en' });
    expect(distractors.length).toBe(3);
    expect(distractors.some((d) => d.text.toLowerCase() === 'okay')).toBe(false);

    // Kiểm chéo giữa 2 distractor: khi đích là từ khác (`coffee`), KHÔNG được bốc đồng thời cả `fine` và `okay` làm 2 nhiễu!
    const unrelatedTarget = stageWords.find((w) => !['fine', 'okay'].includes(w.text.toLowerCase()))!;
    const crossPool: LangVocabItem[] = [
      unrelatedTarget,
      fineWord,
      okayWord,
      ...stageWords.filter((w) => ![unrelatedTarget.text.toLowerCase(), 'fine', 'okay'].includes(w.text.toLowerCase())).slice(0, 8),
    ];
    const crossDistractors = pickSmartLangDistractors(unrelatedTarget, crossPool, crossPool, 3, 7, true, crossPool, { lang: 'en' });
    const hasBothSameConcept =
      crossDistractors.some((d) => d.text.toLowerCase() === 'fine') &&
      crossDistractors.some((d) => d.text.toLowerCase() === 'okay');
    expect(hasBothSameConcept).toBe(false);

    // Khi gộp danh sách ôn từ 2 kho -> deduplicateEnWordsByConcept giữ đúng 1 đại diện cho mỗi cặp khái niệm
    const deduped = deduplicateEnWordsByConcept([fineWord, okayWord, ...stageWords.slice(0, 5)]);
    const fineOrOkay = deduped.filter((w) => ['fine', 'okay'].includes(w.text.toLowerCase()));
    expect(fineOrOkay.length).toBe(1);
  });
});
