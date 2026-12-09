import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import zhTone3Catalog from '../data/zhTone3Catalog.json';
import type { WordItem } from '../types/curriculum';
import {
  buildScaffoldedDuoSession,
  buildToneIdentifyQuestion,
  getTone3SampleTier,
  isEligibleTone3TeachingSample,
  pickEligibleToneIdentifyWord,
  prioritizeDeepTone3Samples,
} from './duoSessionGenerator';

const ROOT = path.resolve(__dirname, '../..');

function loadAllRealZhWords(): WordItem[] {
  const out: WordItem[] = [];
  for (const stage of [1, 2, 3, 4]) {
    const file = path.join(ROOT, `content/stage-${stage}/words.json`);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as WordItem[];
    out.push(...raw);
  }
  return out;
}

describe('YL-046 · Bộ lọc mẫu dạy thanh 3 F0 trong duoSessionGenerator', () => {
  const allWords = loadAllRealZhWords();
  const byId = new Map(allWords.map((w) => [w.id, w]));
  const rejectedSet = new Set(zhTone3Catalog.rejectedWordIds);
  const deepSet = new Set(zhTone3Catalog.deepWordIds);
  const shallowSet = new Set(zhTone3Catalog.shallowWordIds);

  const catalogTone3Words: WordItem[] = [
    ...zhTone3Catalog.rejectedWordIds,
    ...zhTone3Catalog.shallowWordIds,
    ...zhTone3Catalog.deepWordIds,
  ]
    .map((id) => byId.get(id))
    .filter((w): w is WordItem => Boolean(w));

  it('xác nhận w-014 (好) thuộc deepWordIds và isEligibleTone3TeachingSample chặn 100% rejectedWordIds', () => {
    expect(zhTone3Catalog.deepWordIds).toContain('w-014');
    expect(byId.get('w-014')?.hanzi).toBe('好');
    expect(getTone3SampleTier('w-014')).toBe('deep');
    expect(isEligibleTone3TeachingSample('w-014')).toBe(true);

    expect(zhTone3Catalog.rejectedWordIds.length).toBeGreaterThan(0);
    for (const id of zhTone3Catalog.rejectedWordIds) {
      expect(getTone3SampleTier(id)).toBe('reject');
      expect(isEligibleTone3TeachingSample(id)).toBe(false);
    }
    for (const id of zhTone3Catalog.deepWordIds) {
      expect(getTone3SampleTier(id)).toBe('deep');
      expect(isEligibleTone3TeachingSample(id)).toBe(true);
    }
  });

  it('prioritizeDeepTone3Samples loại sạch 100% rejectedWordIds và xếp deepWordIds lên trước shallowWordIds', () => {
    const ordered = prioritizeDeepTone3Samples(catalogTone3Words);
    expect(ordered.length).toBe(catalogTone3Words.length - zhTone3Catalog.rejectedWordIds.length);
    for (const w of ordered) {
      expect(rejectedSet.has(w.id)).toBe(false);
    }
    const firstShallowIdx = ordered.findIndex((w) => shallowSet.has(w.id));
    const lastDeepIdx = ordered.reduce((acc, w, idx) => (deepSet.has(w.id) ? idx : acc), -1);
    expect(lastDeepIdx).toBeGreaterThanOrEqual(0);
    expect(firstShallowIdx).toBeGreaterThan(lastDeepIdx);
  });

  it('sinh 200 câu tone-identify cho thanh 3: 0 lần chọn rejectedWordIds và luôn ưu tiên nhóm deepWordIds', () => {
    expect(catalogTone3Words.length).toBeGreaterThanOrEqual(80);
    const rejectedWords = zhTone3Catalog.rejectedWordIds
      .map((id) => byId.get(id))
      .filter((w): w is WordItem => Boolean(w));
    const deepWords = zhTone3Catalog.deepWordIds
      .map((id) => byId.get(id))
      .filter((w): w is WordItem => Boolean(w));
    const shallowWords = zhTone3Catalog.shallowWordIds
      .map((id) => byId.get(id))
      .filter((w): w is WordItem => Boolean(w));

    let generatedCount = 0;
    let rejectedPickCount = 0;
    let deepPickCount = 0;

    for (let seed = 1; seed <= 200; seed++) {
      // Trộn cố ý rejected + shallow + deep trong cùng một phiên toàn từ đơn 1 âm tiết thanh 3
      const slice: WordItem[] = [
        rejectedWords[seed % rejectedWords.length],
        shallowWords[seed % shallowWords.length],
        deepWords[seed % deepWords.length],
        deepWords[(seed * 7 + 3) % deepWords.length],
      ];

      const session = buildScaffoldedDuoSession({
        topicId: 1,
        stage: 2,
        lessonWords: slice,
        stagePool: catalogTone3Words,
        allowedPool: catalogTone3Words,
        startingLevel: 3,
        lessonIndex: 1,
        seed,
      });

      const toneQs = session.filter((q) => q.kind === 'tone-identify');
      expect(toneQs.length).toBe(1);
      const q = toneQs[0];
      generatedCount += 1;
      expect(q.answer).toBe('3');
      const pickedId = q.sourceWord?.id ?? '';
      if (rejectedSet.has(pickedId)) rejectedPickCount += 1;
      if (deepSet.has(pickedId)) deepPickCount += 1;
    }

    expect(generatedCount).toBe(200);
    expect(rejectedPickCount).toBe(0);
    expect(deepPickCount).toBe(200);
  });

  it('chặn tuyệt đối khi truyền trực tiếp từ reject vào buildToneIdentifyQuestion có fallbackPool hoặc phiên toàn từ reject', () => {
    const rejectedWords = zhTone3Catalog.rejectedWordIds
      .map((id) => byId.get(id))
      .filter((w): w is WordItem => Boolean(w));

    // 1. Truyền trực tiếp từ reject kèm fallbackPool -> tự động thay sang mẫu deep hợp lệ
    for (let i = 0; i < rejectedWords.length; i++) {
      const q = buildToneIdentifyQuestion(rejectedWords[i], catalogTone3Words, i + 11);
      expect(q.kind).toBe('tone-identify');
      expect(q.sourceWord?.id).toBeTruthy();
      expect(rejectedSet.has(q.sourceWord!.id)).toBe(false);
      expect(deepSet.has(q.sourceWord!.id)).toBe(true);
    }

    // 2. Phiên mà 100% lessonWords và allowedPool đều thuộc rejected -> không phát câu tone-identify lỗi
    expect(pickEligibleToneIdentifyWord(rejectedWords, 7, rejectedWords)).toBeNull();
    const onlyRejectedSession = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 2,
      lessonWords: rejectedWords,
      stagePool: rejectedWords,
      allowedPool: rejectedWords,
      startingLevel: 3,
      lessonIndex: 1,
      seed: 99,
    });
    const toneQs = onlyRejectedSession.filter((q) => q.kind === 'tone-identify');
    expect(toneQs.length).toBe(0);
  });
});
