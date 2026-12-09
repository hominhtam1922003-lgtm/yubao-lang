import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM content QA gates script
import { auditLangCourseCore, runRepoAudit } from '../../scripts/content-qa-gates.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('YL-020 · Đưa kho lõi course.ts (englishCourse.ts + japaneseCourse.ts) vào cổng QA chung', () => {
  it('YL-020: auditLangCourseCore & runRepoAudit quét đủ 100% đơn vị lõi EN + JA (words, patterns, story.questions, radio.roleplay, audio manifest) với 0 lỗi', async () => {
    const core = auditLangCourseCore({ repoRoot: ROOT });
    expect(core.ok).toBe(true);
    expect(core.errors).toEqual([]);
    expect(core.langs.en.units).toBe(16);
    expect(core.langs.ja.units).toBe(16);
    expect(core.langs.en.words).toBeGreaterThanOrEqual(160);
    expect(core.langs.ja.words).toBeGreaterThanOrEqual(160);
    expect(core.langs.en.manifestChecked).toBe(true);
    expect(core.langs.ja.manifestChecked).toBe(true);
    expect(core.totals.patterns).toBeGreaterThanOrEqual(30);
    expect(core.totals.storyQuestions).toBeGreaterThanOrEqual(30);
    expect(core.totals.roleplays).toBeGreaterThanOrEqual(30);

    // Xác minh cổng đã cắm trực tiếp vào runRepoAudit (`npm run qa:content` trong CI)
    const repoAudit = await runRepoAudit({ repoRoot: ROOT, silent: true });
    expect(repoAudit.courseCore.ok).toBe(true);
    expect(repoAudit.courseCore.totals.words).toBe(core.totals.words);
    expect(repoAudit.ok).toBe(true);
  });

  it('YL-020: gieo lỗi vào kho lõi course.ts (IPA hỏng, trùng ID, đáp án pattern thiếu, story index sai, roleplay sai số đáp án đúng) -> cổng bắt đỏ ngay', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-yl020-'));
    try {
      const langDir = path.join(tmp, 'src', 'data', 'lang');
      fs.mkdirSync(langDir, { recursive: true });
      fs.writeFileSync(
        path.join(langDir, 'englishCourse.ts'),
        `export const ENGLISH_COURSE = {
          units: [{
            id: 1,
            stage: 1,
            words: [
              { id: 'en-u1-w1', unitId: 1, text: 'hello', phonetic: 'NOT_VALID_IPA', meaningVi: 'xin chào', example: { target: 'Hello!', vi: 'Xin chào!' } },
              { id: 'en-u1-w1', unitId: 1, text: 'world', phonetic: '/wɜːrld/', meaningVi: 'thế giới', example: { target: 'Hello world!', vi: 'Chào thế giới!' } }
            ],
            patterns: [{
              id: 'p1',
              frame: 'Nice to ___ you',
              choices: [{ text: 'meet', vi: 'gặp' }, { text: 'MEET', vi: 'trùng' }],
              answer: 'missing-choice',
              exampleTarget: 'Nice to meet you',
              exampleVi: 'Rất vui gặp bạn'
            }],
            story: {
              questions: [{ id: 'sq1', q: 'Test?', options: ['A', 'B'], answer: 5 }]
            },
            radio: {
              roleplay: [{
                npcTarget: 'Hi',
                npcVi: 'Chào',
                options: [
                  { target: 'Hello', vi: 'Chào', correct: false },
                  { target: 'Bye', vi: 'Tạm biệt', correct: false }
                ]
              }]
            }
          }]
        };`,
        'utf8',
      );

      const coreBad = auditLangCourseCore({ repoRoot: tmp });
      expect(coreBad.ok).toBe(false);
      const kinds = coreBad.errors.map((e: { kind: string }) => e.kind);
      expect(kinds).toContain('word-reading-invalid');
      expect(kinds).toContain('duplicate-word-id');
      expect(kinds).toContain('pattern-invalid-or-duplicate-choices');
      expect(kinds).toContain('pattern-answer-not-in-choices');
      expect(kinds).toContain('story-question-alignment');
      expect(kinds).toContain('roleplay-alignment');

      // Chạy qua đường CI thật runRepoAudit -> phải FAIL cứng
      const repoBad = await runRepoAudit({ repoRoot: tmp, baselinePath: null, silent: true });
      expect(repoBad.ok).toBe(false);
      expect(repoBad.courseCore.errors.length).toBeGreaterThanOrEqual(6);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
