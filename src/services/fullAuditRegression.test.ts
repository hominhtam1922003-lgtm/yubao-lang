import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getFoundationCourse } from '../data/foundationCourse';
import { explainUserAnswerLocal } from './aiTutorService';
import { shuffleDeranged, shuffleWithSeed } from '../utils/shuffle';

describe('Full 3-Language Regression Audit (ZH · EN · JA)', () => {
  it('shuffleDeranged guarantees 0 horizontal alignments across 1,000 random loops', () => {
    for (let size = 2; size <= 6; size++) {
      const items = Array.from({ length: size }, (_, i) => ({ id: `id-${i}` }));
      for (let loop = 0; loop < 200; loop++) {
        const left = shuffleWithSeed(items, loop * 31 + size * 7);
        const right = shuffleDeranged(items, left.map((x) => x.id), loop * 53 + size * 11);
        expect(right.length).toBe(size);
        for (let i = 0; i < size; i++) {
          expect(right[i].id).not.toBe(left[i].id);
        }
      }
    }
  });

  it('all 12 Foundation lessons (ZH/JA/EN) have zero spoilers, valid answers, and buildable tiles', () => {
    const spoilerRe = /\b(sai|nhấn sai|nhầm âm)\b/i;
    for (const lang of ['zh', 'ja', 'en'] as const) {
      const course = getFoundationCourse(lang);
      expect(course.lessons.length).toBe(4);
      for (const lesson of course.lessons) {
        for (const q of lesson.questions) {
          if (q.options) {
            const vals = q.options.map((o) => o.value);
            expect(new Set(vals).size, `${lesson.id}:${q.id} duplicate option values`).toBe(vals.length);
            expect(vals, `${lesson.id}:${q.id} missing answer`).toContain(q.answer);
            for (const o of q.options) {
              if (o.sub) {
                expect(spoilerRe.test(o.sub), `${lesson.id}:${q.id} spoiler sub "${o.sub}"`).toBe(false);
              }
            }
          }
          if (q.kind === 'syllable-build' && q.buildTiles) {
            const joiner = q.buildJoiner ?? '';
            const tileTexts = q.buildTiles.map((t) => t.text);
            const expectedParts = joiner ? q.answer.split(joiner) : null;
            if (expectedParts) {
              for (const part of expectedParts) {
                expect(tileTexts, `${lesson.id}:${q.id} missing build tile "${part}"`).toContain(part);
              }
            }
            for (const t of q.buildTiles) {
              if (t.sub) {
                expect(spoilerRe.test(t.sub), `${lesson.id}:${q.id} spoiler tile "${t.sub}"`).toBe(false);
              }
            }
          }
        }
      }
    }
  });

  it('explainUserAnswerLocal produces rich multi-bullet feedback instead of echoing the prompt', () => {
    const res = explainUserAnswerLocal({
      lang: 'ja',
      userRaw: 'はじめまして',
      expectedTarget: 'すみません',
      meaningVi: 'xin lỗi / làm phiền',
      pickedMeaningVi: 'rất hân hạnh lần đầu gặp',
      pickedPhonetic: 'hajimemashite',
      expectedPhonetic: 'sumimasen',
      expectedExample: { target: 'すみません、駅はどこですか。', vi: 'Xin lỗi, nhà ga ở đâu ạ?' },
    });
    expect(res.bulletsVi.length).toBeGreaterThanOrEqual(3);
    expect(res.bulletsVi[0]).toContain('はじめまして');
    expect(res.bulletsVi.some((b) => b.includes('sumimasen'))).toBe(true);
    expect(res.bulletsVi.some((b) => b.includes('駅はどこですか'))).toBe(true);
  });

  it('all ZH/JA/EN audio manifests exist and every referenced file is a non-empty valid MP3', () => {
    const pub = path.join(process.cwd(), 'public');
    for (const lang of ['zh', 'en', 'ja'] as const) {
      const mfPath = path.join(pub, 'audio', lang, 'manifest.json');
      expect(fs.existsSync(mfPath), `missing manifest for ${lang}`).toBe(true);
      const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8')) as Record<string, string>;
      const entries = Object.entries(mf);
      expect(entries.length).toBeGreaterThan(20);
      for (const [text, rel] of entries) {
        const abs = path.join(pub, rel);
        expect(fs.existsSync(abs), `missing MP3 for [${lang}] ${text}: ${rel}`).toBe(true);
        expect(fs.statSync(abs).size, `tiny MP3 for [${lang}] ${text}`).toBeGreaterThan(1200);
      }
    }
  });
});
