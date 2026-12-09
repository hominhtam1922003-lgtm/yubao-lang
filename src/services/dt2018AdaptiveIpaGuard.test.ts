import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateAdaptiveLesson } from './adaptiveLessonGenerator';

const ROOT = path.resolve(__dirname, '../..');
const ALLOWED_TURNED_ALPHA_REL_PATHS = new Set(['src/data/lang/englishIpaData.ts']);

interface TurnedAlphaHit {
  rel: string;
  count: number;
}

/**
 * Pure scanner dùng chung cho cả quét kho thật lẫn ca gieo lỗi (fault-injection):
 * trả về toàn bộ tệp chứa ký hiệu IPA Anh-Anh `ɒ` và danh sách vi phạm ngoài whitelist.
 */
function scanTurnedAlphaInEntries(
  entries: Array<{ rel: string; content: string }>,
): { allHits: TurnedAlphaHit[]; unexpected: TurnedAlphaHit[] } {
  const allHits: TurnedAlphaHit[] = [];
  for (const entry of entries) {
    const matches = entry.content.match(/ɒ/g);
    if (matches && matches.length > 0) {
      allHits.push({ rel: entry.rel, count: matches.length });
    }
  }
  const unexpected = allHits.filter((h) => !ALLOWED_TURNED_ALPHA_REL_PATHS.has(h.rel));
  return { allHits, unexpected };
}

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
    const entries = listTsFilesRecursive(path.join(ROOT, 'src')).map((abs) => ({
      rel: path.relative(ROOT, abs).replace(/\\/g, '/'),
      content: fs.readFileSync(abs, 'utf8'),
    }));

    const { allHits, unexpected } = scanTurnedAlphaInEntries(entries);

    expect(unexpected).toEqual([]);
    const allowedHit = allHits.find((h) => h.rel === 'src/data/lang/englishIpaData.ts');
    expect(allowedHit?.count).toBeGreaterThanOrEqual(1);
    expect(allHits.length).toBe(1);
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

  it('thử răng cổng (gieo lỗi): tự bắt ngay nếu có tệp engine mới hoặc cũ lọt ký hiệu ɒ, vẫn cho qua whitelist englishIpaData.ts', () => {
    const seeded = scanTurnedAlphaInEntries([
      { rel: 'src/data/lang/englishIpaData.ts', content: "ukNote: 'Anh-Anh hay đọc /ɒ/ như hot'" },
      { rel: 'src/services/adaptiveLessonGenerator.ts', content: "pinyinOrReading: '/ˈkɒfi, pliːz/'" },
      { rel: 'src/services/newEnDrill.ts', content: "ipa: '/ˈprɒdʒɛkt/ /ɒn/'" },
    ]);

    expect(seeded.unexpected).toEqual([
      { rel: 'src/services/adaptiveLessonGenerator.ts', count: 1 },
      { rel: 'src/services/newEnDrill.ts', count: 2 },
    ]);
  });
});
