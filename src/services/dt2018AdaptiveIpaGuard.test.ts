import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateAdaptiveLesson } from './adaptiveLessonGenerator';

const ROOT = path.resolve(__dirname, '../..');
const ALLOWED_TURNED_ALPHA_REL_PATHS = new Set(['src/data/lang/englishIpaData.ts']);
/** Bảng ký tự IPA chuẩn Anh-Mỹ (GenAm — DT2-018 / YL-030) cho phép trong chuỗi phiên âm Tiếng Anh. */
const STANDARD_GENAM_IPA_CHARS = new Set(
  Array.from("abdefghijklmnoprstuvwzæŋðɑɔəɛɜɪʃʊʌʒθˈˌːˑ. -'(),;?!~/ɡɫɾʔ"),
);

interface TurnedAlphaHit {
  rel: string;
  count: number;
}

interface NonStandardIpaHit {
  source: string;
  ipa: string;
  disallowedChars: string[];
}

function findNonStandardGenAmIpa(entries: Array<{ source: string; ipa: string }>): NonStandardIpaHit[] {
  const hits: NonStandardIpaHit[] = [];
  for (const { source, ipa } of entries) {
    const disallowed = Array.from(new Set(Array.from(ipa).filter((ch) => !STANDARD_GENAM_IPA_CHARS.has(ch))));
    if (disallowed.length > 0) {
      hits.push({ source, ipa, disallowedChars: disallowed });
    }
  }
  return hits;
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

  it('quét toàn bộ dữ liệu phiên âm Tiếng Anh toàn kho (1.600+ chuỗi IPA): 0 token ngoài bảng IPA chuẩn GenAm (kể cả họ lỗi RP ɒ/ɐ/ɵ/ʉ)', () => {
    const entries: Array<{ source: string; ipa: string }> = [];

    // 1. Bộ sinh bài thích ứng EN (`adaptiveLessonGenerator.ts` — kiểm cả 3 band: support / optimal / challenge)
    const algSrc = fs.readFileSync(path.join(ROOT, 'src/services/adaptiveLessonGenerator.ts'), 'utf8');
    const algEnBlock = algSrc.slice(algSrc.indexOf('en: {'), algSrc.indexOf('ja: {'));
    for (const m of algEnBlock.matchAll(/reading:\s*['"]([^'"]+)['"]/g)) {
      entries.push({ source: 'adaptiveLessonGenerator.ts', ipa: m[1] });
    }

    // 2. Kho 1.314 từ EN (`content/en/stage-1..4/words.json`)
    for (const stage of [1, 2, 3, 4]) {
      const arr = JSON.parse(
        fs.readFileSync(path.join(ROOT, `content/en/stage-${stage}/words.json`), 'utf8'),
      ) as Array<{ id: string; phonetic?: string; example?: { phonetic?: string }; examples?: Array<{ phonetic?: string }> }>;
      for (const w of arr) {
        if (w.phonetic) entries.push({ source: `en/stage-${stage}:${w.id}`, ipa: w.phonetic });
        if (w.example?.phonetic) entries.push({ source: `en/stage-${stage}:${w.id}:ex`, ipa: w.example.phonetic });
        for (const [i, ex] of (w.examples ?? []).entries()) {
          if (ex.phonetic) entries.push({ source: `en/stage-${stage}:${w.id}:ex${i}`, ipa: ex.phonetic });
        }
      }
    }

    // 3. `englishCourse.ts` & `langPhoneticLookup.ts`
    const ecSrc = fs.readFileSync(path.join(ROOT, 'src/data/lang/englishCourse.ts'), 'utf8');
    for (const m of ecSrc.matchAll(/(?:phonetic|sub):\s*['"]([^'"]+)['"]/g)) {
      if (m[1].includes('/')) entries.push({ source: 'englishCourse.ts', ipa: m[1] });
    }
    const lplSrc = fs.readFileSync(path.join(ROOT, 'src/utils/langPhoneticLookup.ts'), 'utf8');
    for (const m of lplSrc.matchAll(/:\s*['"](\/[^'"]+\/)['"]/g)) {
      entries.push({ source: 'langPhoneticLookup.ts', ipa: m[1] });
    }

    expect(entries.length).toBeGreaterThanOrEqual(1550);
    expect(findNonStandardGenAmIpa(entries)).toEqual([]);

    // Thử răng (gieo lỗi họ ký tự ngoài bảng IPA GenAm chuẩn: ɒ, ɐ, ɵ, ʉ)
    const seededBad = findNonStandardGenAmIpa([
      { source: 'seed-rp', ipa: '/ˈkɒfi/' },
      { source: 'seed-family', ipa: '/kɐt/ /gɵʊ/ /fʉːd/' },
    ]);
    expect(seededBad.length).toBe(2);
    expect(seededBad[0].disallowedChars).toEqual(['ɒ']);
    expect(seededBad[1].disallowedChars).toEqual(['ɐ', 'ɵ', 'ʉ']);
  });
});
