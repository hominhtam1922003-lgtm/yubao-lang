// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import type { LessonItem, WordItem } from '../types/curriculum';
import { resetContentLoaderCacheForTests } from './contentLoader';
import { resetVaultCacheForTests, resetVaultFetchThrottle } from './contentVault';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  clearTopicChunkCacheForTests,
  getTopicChunkCacheSize,
  loadTopicScopedStageBundle,
} from './stageChunkLoader';

const rootDir = process.cwd();

describe('DT2-021: Nạp chunk Chủ đề 1 gọn nhẹ thay vì tải nguyên khối Stage 1 (~560 KB -> ~53 KB)', () => {
  beforeEach(() => {
    clearTopicChunkCacheForTests();
  });

  it('bài đầu tiên (co-ban Stage 1 Topic 1) nạp qua starter-topic-chunk giảm >80% dung lượng và khớp 100% từ/bài với stage-1 gốc', async () => {
    const fullWords: WordItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/words.json'), 'utf8'));
    const fullLessons: LessonItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/lessons.json'), 'utf8'));
    const fullDiskBytes =
      fs.statSync(path.join(rootDir, 'content/stage-1/words.json')).size +
      fs.statSync(path.join(rootDir, 'content/stage-1/lessons.json')).size;
    const chunkDiskBytes = fs.statSync(path.join(rootDir, 'src/data/zhStage1Topic1Chunk.json')).size;

    // Dung lượng chunk bài đầu nhỏ hơn < 20% dung lượng stage-1 nguyên khối (~54 KB vs ~560 KB)
    expect(chunkDiskBytes).toBeLessThan(fullDiskBytes * 0.2);
    expect(chunkDiskBytes).toBeLessThan(80 * 1024);

    // Không cần fetch mạng khi nạp Chủ đề 1 cơ bản -> hoạt động trọn vẹn kể cả offline sau tải lần đầu!
    const prevFetch = globalThis.fetch;
    let fetchHits = 0;
    globalThis.fetch = (async () => {
      fetchHits += 1;
      throw new Error('Should not fetch full stage-1 files for Topic 1 starter chunk');
    }) as typeof fetch;

    try {
      const bundle = await loadTopicScopedStageBundle(1, 1, { track: 'co-ban' });
      expect(fetchHits).toBe(0);
      expect(bundle.source).toBe('starter-topic-chunk');
      expect(bundle.estimatedPayloadBytes).toBeLessThan(80 * 1024);
      expect(getTopicChunkCacheSize()).toBe(1);

      const expectedTopic1WordIds = fullWords.filter((w) => w.topicId === 1).map((w) => w.id);
      const expectedTopic1LessonIds = fullLessons.filter((l) => l.topicId === 1).map((l) => l.id);
      expect(bundle.words.map((w) => w.id)).toEqual(expectedTopic1WordIds);
      expect(bundle.lessons.map((l) => l.id)).toEqual(expectedTopic1LessonIds);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  it('nối production (DT2-021): mở Bài 1 Chủ đề 1 trên DuoLessonScreen KHÔNG nạp nguyên khối stage-1/words.json hay stage-1/lessons.json', async () => {
    resetContentLoaderCacheForTests();
    resetVaultCacheForTests();
    resetVaultFetchThrottle();
    resetDbHandle();
    await clearAllDbStores();
    clearTopicChunkCacheForTests();

    const prevFetch = globalThis.fetch;
    const fetchedUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      const cleanRel = urlStr.split('?')[0].replace(/^\/+/, '');
      fetchedUrls.push(cleanRel);
      if (cleanRel === 'content/stage-1/words.json' || cleanRel === 'content/stage-1/lessons.json') {
        throw new Error(`KHÔNG ĐƯỢC nạp nguyên khối ${cleanRel} khi mở Bài 1 Chủ đề 1!`);
      }
      const fullPath = path.join(rootDir, cleanRel);
      if (fs.existsSync(fullPath)) {
        const body = fs.readFileSync(fullPath, 'utf8');
        return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch;

    const root = document.createElement('div');
    document.body.appendChild(root);

    try {
      const cleanup = await renderDuoLessonScreen(root, {
        mode: 'unit',
        topicId: 1,
        lessonIndex: 1,
      });

      // Xác nhận DuoLessonScreen đã gọi thật loadTopicScopedStageBundle() qua starter-topic-chunk
      expect(getTopicChunkCacheSize()).toBeGreaterThanOrEqual(1);
      // Xác nhận tuyệt đối 0 lệnh fetch tới file nguyên khối stage-1/words.json & stage-1/lessons.json!
      expect(fetchedUrls.some((u) => u.includes('stage-1/words.json'))).toBe(false);
      expect(fetchedUrls.some((u) => u.includes('stage-1/lessons.json'))).toBe(false);
      // Màn bài học render thật có nội dung bài 1 (không lỗi)
      expect(root.textContent?.length ?? 0).toBeGreaterThan(20);
      expect(root.querySelector('[data-content-load-error]')).toBeNull();

      cleanup?.();
    } finally {
      root.remove();
      globalThis.fetch = prevFetch;
      resetContentLoaderCacheForTests();
      resetVaultCacheForTests();
      resetVaultFetchThrottle();
    }
  });
});
