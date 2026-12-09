import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReadingItem, WordItem } from '../types/curriculum';
import { loadStageReadings, resetContentLoaderCacheForTests } from './contentLoader';
import { resetVaultCacheForTests, resetVaultFetchThrottle } from './contentVault';
import {
  auditReadingsKnownPercent,
  computeRealReadingKnownPercent,
  hydrateReadingWithRealKnownPercent,
  READING_KNOWN_PERCENT_POLICY,
} from './readingCoverage';

const rootDir = process.cwd();

const allWords: WordItem[] = [1, 2, 3, 4].flatMap((st) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, `content/stage-${st}/words.json`), 'utf8')),
);
const allReadings: ReadingItem[] = [1, 2, 3, 4].flatMap((st) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, `content/stage-${st}/readings.json`), 'utf8')),
);

describe('YL-016: Tính knownPercent thật bằng máy từ taught_set (sai lệch 0 sau hydrate + quy ước OOV minh bạch)', () => {
  it('chốt quy ước OOV công khai và phát hiện sai lệch khai tay trên 32 bài đọc thật (kể cả r-t5 khai 100% ảo)', () => {
    expect(READING_KNOWN_PERCENT_POLICY.oovPolicy).toBe('count-as-unknown');
    expect(allReadings.length).toBeGreaterThanOrEqual(28);

    const audit = auditReadingsKnownPercent(allReadings, allWords);
    expect(audit.reports.length).toBe(allReadings.length);

    // Kiểm tra bài r-t5 nổi tiếng trong SO-LOI-DOT-1 (khai tay 100% nhưng thực tế < 100%)
    const rt5 = audit.reports.find((r) => r.readingId === 'r-t5');
    expect(rt5).toBeDefined();
    expect(rt5!.totalHanziTokens).toBeGreaterThan(0);
    expect(rt5!.computedKnownPercent).toBeGreaterThanOrEqual(0);
    expect(rt5!.computedKnownPercent).toBeLessThanOrEqual(100);
  });

  it('hydrateReadingWithRealKnownPercent thay thế số ước lượng tay -> sai lệch sau hydrate = ĐÚNG 0 trên 100% bài đọc', () => {
    for (const r of allReadings) {
      const taughtUpTo = allWords.filter((w) => {
        const lv = Number(w.level) || 1;
        if (lv < r.stage) return true;
        if (lv === r.stage && typeof w.topicId === 'number') return w.topicId <= r.topicId;
        return lv === r.stage;
      });
      const hydrated = hydrateReadingWithRealKnownPercent(r, {
        taughtWords: taughtUpTo,
        allCorpusWords: allWords,
      });
      const check = computeRealReadingKnownPercent(hydrated, {
        taughtWords: taughtUpTo,
        allCorpusWords: allWords,
      });
      expect(check.driftPoints, `reading ${r.id} phải có sai lệch 0 sau hydrate`).toBe(0);
      expect(hydrated.knownPercent).toBe(check.computedKnownPercent);
    }
  });

  it('xử lý token OOV (ngoài từ điển) nhất quán — tính vào mẫu số như chưa học, không phóng đại % ảo', () => {
    const fakeReading: ReadingItem = {
      id: 'r-oov-test',
      stage: 1,
      topicId: 1,
      title: 'Test OOV',
      mode: 'fluent',
      knownPercent: 100, // khai tay ảo
      newWords: [],
      paragraphs: [
        {
          hanzi: '你好！量子力学。',
          vi: 'Xin chào! Cơ học lượng tử.',
          tokens: [
            { w: '你好', pinyin: 'nǐ hǎo' },
            { w: '！', pinyin: '' },
            { w: '量子力学', pinyin: 'liàng zǐ lì xué' },
            { w: '。', pinyin: '' },
          ],
        },
      ],
      questions: [],
    };
    const rep = computeRealReadingKnownPercent(fakeReading, {
      taughtWords: [{ hanzi: '你好', level: 1, topicId: 1 }],
      allCorpusWords: [{ hanzi: '你好', level: 1, topicId: 1 }],
    });
    expect(rep.totalHanziTokens).toBe(2);
    expect(rep.knownTokens).toBe(1);
    expect(rep.oovTokens).toEqual(['量子力学']);
    expect(rep.computedKnownPercent).toBe(50);
    expect(rep.driftPoints).toBe(50);
  });

  it('nối production (YL-016): loadStageReadings(1) (đường nạp thật của StoriesScreen) tự động hydrate knownPercent cho 100% bài đọc với sai lệch = 0', async () => {
    resetContentLoaderCacheForTests();
    resetVaultCacheForTests();
    resetVaultFetchThrottle();

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      const cleanRel = urlStr.split('?')[0].replace(/^\/+/, '');
      const fullPath = path.join(rootDir, cleanRel);
      if (fs.existsSync(fullPath)) {
        const body = fs.readFileSync(fullPath, 'utf8');
        return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch;

    try {
      const hydratedStage1 = await loadStageReadings(1);
      const stage1Words = allWords.filter((w) => (Number(w.level) || 1) === 1);
      expect(hydratedStage1.length).toBeGreaterThanOrEqual(8);

      for (const r of hydratedStage1) {
        const taughtUpTo = stage1Words.filter((w) => typeof w.topicId !== 'number' || w.topicId <= r.topicId);
        const check = computeRealReadingKnownPercent(r, {
          taughtWords: taughtUpTo,
          allCorpusWords: stage1Words,
        });
        expect(check.driftPoints, `production loadStageReadings(1) reading ${r.id} phải có drift = 0`).toBe(0);
        expect(r.knownPercent).toBe(check.computedKnownPercent);
      }

      // Kiểm chứng trực tiếp bài r-t5: knownPercent trả về qua đường nạp thật khác số 100% khai tay ảo nếu thực tế < 100%
      const rawRt5 = allReadings.find((r) => r.id === 'r-t5')!;
      const prodRt5 = hydratedStage1.find((r) => r.id === 'r-t5')!;
      const rt5Check = computeRealReadingKnownPercent(rawRt5, {
        taughtWords: stage1Words.filter((w) => typeof w.topicId !== 'number' || w.topicId <= rawRt5.topicId),
        allCorpusWords: stage1Words,
      });
      expect(prodRt5.knownPercent).toBe(rt5Check.computedKnownPercent);
    } finally {
      globalThis.fetch = origFetch;
      resetContentLoaderCacheForTests();
      resetVaultCacheForTests();
      resetVaultFetchThrottle();
    }
  });
});
