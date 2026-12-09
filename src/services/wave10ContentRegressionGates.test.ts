/**
 * Cổng giữ lỗi hồi quy (YL-117) cho đợt nghiệm thu 10 & tiền kiểm đợt 11:
 * - DT2-018: chuẩn hóa IPA tiếng Anh General American (0 ký tự ɒ lẻ lạc trong words.json)
 * - DT2-037: nhất quán gloss đa nghĩa & không dùng Hán-Việt trơ ("dương" cho 羊, 喂/book có chú thích rõ)
 * - DT2-023: nhất quán romaji họ っち -> tch (0 cch/tchi lẫn lộn)
 * - DT2-027: nhất quán chính tả erhua (-r dính liền) trên toàn bộ kho & track nang-cao
 * - YL-023: từ đa âm ZH giữ đúng nghĩa của âm dạy (không gộp nghĩa âm đọc khác vào gloss chính)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkEnCoursePhonetics,
  checkJaRomajiConventions,
  checkZhGlossSafety,
  checkZhPinyinIntegrity,
  checkZhPolyphoneGlossAlignment,
  verifyJaRomajiTchi,
  verifyZhPolyphoneGlossAlignment,
  // @ts-expect-error ESM verification script
} from '../../scripts/verify-content-readings.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

function withTempFixture(setup: (dir: string) => void, run: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yubao-w10-reg-'));
  try {
    setup(dir);
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('Block K · Khóa hồi quy Wave 10/11 nội dung & ngữ âm (YL-117)', () => {
  it('DT2-018: toàn bộ IPA EN words.json không còn ký hiệu UK ɒ lạc loài + gieo thử ɒ bị chặn cứng', () => {
    const live = checkEnCoursePhonetics({ root: ROOT });
    expect(live.ok).toBe(true);
    expect(live.dt2029Errors.filter((e: { issues?: string[] }) => e.issues?.includes('DT2018_STRAY_UK_LOT_SYMBOL'))).toEqual([]);

    withTempFixture(
      (dir) => {
        fs.mkdirSync(path.join(dir, 'src/data/lang'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'src/data/lang/englishCourse.ts'), 'export const ENGLISH_COURSE = [];', 'utf8');
        fs.mkdirSync(path.join(dir, 'content/en/stage-1'), { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'content/en/stage-1/words.json'),
          JSON.stringify([{ id: 'en-seed-lot', word: 'hot', phonetic: '/hɒt/', meaningVi: 'nóng' }]),
          'utf8',
        );
      },
      (dir) => {
        const seeded = checkEnCoursePhonetics({ root: dir });
        expect(seeded.ok).toBe(false);
        expect(seeded.dt2029Errors.some((e: { issues?: string[] }) => e.issues?.includes('DT2018_STRAY_UK_LOT_SYMBOL'))).toBe(true);
      },
    );
  });

  it('DT2-037: gloss nhất quán (羊 không dùng Hán-Việt trơ "dương", 喂 & book đủ chú thích đa nghĩa) + gieo thử bị chặn', () => {
    const live = checkZhGlossSafety({ root: ROOT });
    expect(live.ok).toBe(true);
    expect(live.errors).toEqual([]);

    withTempFixture(
      (dir) => {
        fs.mkdirSync(path.join(dir, 'content/stage-4'), { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'content/stage-4/words.json'),
          JSON.stringify([{ id: 'w4-018', hanzi: '羊', meaningVi: 'dương' }]),
          'utf8',
        );
        fs.mkdirSync(path.join(dir, 'content/en/stage-2'), { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'content/en/stage-2/words.json'),
          JSON.stringify([{ id: 'en-s2-u5-47', word: 'book', meaningVi: 'đặt chỗ' }]),
          'utf8',
        );
      },
      (dir) => {
        const seeded = checkZhGlossSafety({ root: dir });
        expect(seeded.ok).toBe(false);
        const codes = seeded.errors.map((e: { code: string }) => e.code);
        expect(codes).toContain('DT2037_YANG_BARE_HANVIET');
        expect(codes).toContain('DT2037_BOOK_MISSING_POLYSEMY_NOTE');
      },
    );
  });

  it('DT2-023: romaji họ っち thống nhất 100% dùng tch (không cch) + gieo thử cch bị chặn', () => {
    const live = checkJaRomajiConventions({ root: ROOT });
    expect(live.ok).toBe(true);
    expect(live.errors).toEqual([]);

    expect(verifyJaRomajiTchi('こっち', 'kocchi').ok).toBe(false);
    expect(verifyJaRomajiTchi('こっち', 'kotchi').ok).toBe(true);
  });

  it('DT2-027: quy ước erhua (-r dính liền) và chính tả pinyin nhất quán toàn kho + gieo thử erhua tách bị chặn', () => {
    const live = checkZhPinyinIntegrity({ root: ROOT });
    expect(live.ok).toBe(true);
    expect(live.conflicts).toEqual([]);
    expect(live.gluedErrors).toEqual([]);
    expect(live.mismatchErrors).toEqual([]);
    expect(live.auxFieldErrors).toEqual([]);

    withTempFixture(
      (dir) => {
        fs.mkdirSync(path.join(dir, 'content/stage-1'), { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'content/stage-1/words.json'),
          JSON.stringify([{ id: 'w-seed-erhua', hanzi: '一点儿', pinyin: 'yī diǎn ér', meaningVi: 'một chút' }]),
          'utf8',
        );
      },
      (dir) => {
        const seeded = checkZhPinyinIntegrity({ root: dir });
        expect(seeded.ok).toBe(false);
        expect(
          seeded.mismatchErrors.length +
            seeded.gluedErrors.length +
            seeded.conflicts.length +
            seeded.auxFieldErrors.length,
        ).toBeGreaterThan(0);
      },
    );
  }, 15_000); // Quét toàn bộ 17.731 trường pinyin ZH trên 41 file khi chạy song song trên CI 2 vCPU

  it('YL-023: 12 từ đa âm ZH tách bạch nghĩa theo âm dạy (không gộp nghĩa âm khác vào gloss chính) + gieo thử bị chặn', () => {
    const live = checkZhPolyphoneGlossAlignment({ root: ROOT });
    expect(live.ok).toBe(true);
    expect(live.rulesCount).toBe(12);
    expect(live.errors).toEqual([]);

    expect(verifyZhPolyphoneGlossAlignment('行', 'xíng', 'được, đi, ngành hàng').ok).toBe(false);
    expect(verifyZhPolyphoneGlossAlignment('行', 'xíng', 'được, đi (âm khác háng: hàng, ngành)').ok).toBe(true);
    expect(verifyZhPolyphoneGlossAlignment('只', 'zhǐ', 'chỉ, con vật').ok).toBe(false);
    expect(verifyZhPolyphoneGlossAlignment('只', 'zhǐ', 'chỉ (âm khác zhī: lượng từ con vật)').ok).toBe(true);
  });
});
