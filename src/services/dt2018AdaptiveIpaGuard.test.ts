import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateAdaptiveLesson } from './adaptiveLessonGenerator';

const ROOT = path.resolve(__dirname, '../..');
const ALLOWED_TURNED_ALPHA_REL_PATHS = new Set(['src/data/lang/englishIpaData.ts']);

function listTsFilesRecursive(dirAbs: string): string[] {
  if (!fs.existsSync(dirAbs)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsFilesRecursive(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

describe('MỚI-12A (mở rộng DT2-018): 0 ký hiệu IPA Anh-Anh ɒ ngoài bảng đối chiếu sư phạm englishIpaData.ts', () => {
  it('quét toàn bộ src/ (trừ *.test.ts): ɒ chỉ xuất hiện ĐÚNG 1 tệp englishIpaData.ts, và 0 lần trong src/services/', () => {
    const files = listTsFilesRecursive(path.join(ROOT, 'src'));
    const hits: Array<{ rel: string; count: number }> = [];

    for (const abs of files) {
      const content = fs.readFileSync(abs, 'utf8');
      const matches = content.match(/ɒ/g);
      if (matches && matches.length > 0) {
        const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
        hits.push({ rel, count: matches.length });
      }
    }

    const unexpected = hits.filter((h) => !ALLOWED_TURNED_ALPHA_REL_PATHS.has(h.rel));
    expect(unexpected).toEqual([]);
    const allowedHit = hits.find((h) => h.rel === 'src/data/lang/englishIpaData.ts');
    expect(allowedHit?.count).toBeGreaterThanOrEqual(1);
    expect(hits.length).toBe(1);
  });

  it('generateAdaptiveLesson("en") & tệp nguồn adaptiveLessonGenerator.ts dùng IPA General American nhất quán, 0 ký hiệu ɒ', () => {
    const lesson = generateAdaptiveLesson('en');
    expect(lesson.items.length).toBeGreaterThanOrEqual(2);
    for (const item of lesson.items) {
      expect(item.pinyinOrReading).not.toContain('ɒ');
    }
    const rawSrc = fs.readFileSync(path.join(ROOT, 'src/services/adaptiveLessonGenerator.ts'), 'utf8');
    expect(rawSrc).not.toContain('ɒ');
    expect(rawSrc).toContain('ˈkɔːfi, pliːz');
    expect(rawSrc).toContain('ˈprɑːdʒɛkt');
  });
});
