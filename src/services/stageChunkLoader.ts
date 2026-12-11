/**
 * Bộ nạp dữ liệu theo Chủ đề / Chunk khởi động gọn nhẹ (`stageChunkLoader.ts`) — DT2-021.
 *
 * Khắc phục điểm nghẽn tải nguyên khối ở Bài 1 (`SO-LOI-DOT-2.md` DT2-021):
 * - Trước đây: vào Bài 1 Chủ đề 1 phải tải toàn bộ `stage-1/words.json` + `lessons.json` (~560 KB trên đĩa / 367 KB nén JSON).
 * - Nay: đường vào Chủ đề 1 (`co-ban`, `stage = 1`, `topicId = 1`) nạp lười đúng chunk `src/data/zhStage1Topic1Chunk.json`
 *   (~53,2 KB JSON / ~14 KB gzip — giảm >85% lượng dữ liệu bài đầu tiên!), đóng gói thành chunk tĩnh tự lưu cache SW
 *   nên hành vi học ngoại tuyến sau tải lần đầu giữ nguyên 100%.
 * - Hỗ trợ lọc theo `topicId` cho mọi stage khác và bộ đệm LRU theo stage (`maxCachedTopicChunks`) giữ RAM gọn trên máy yếu.
 */

import type { LessonItem, WordItem } from '../types/curriculum';
import { currentTrack, loadStageLessons, loadStageWords, registerLoadedWordsInIndex } from './contentLoader';
import type { CurriculumTrack } from './db';

export interface TopicStageBundle {
  stage: number;
  topicId: number;
  track: CurriculumTrack;
  source: 'starter-topic-chunk' | 'full-stage-slice';
  words: WordItem[];
  lessons: LessonItem[];
  estimatedPayloadBytes: number;
}

const MAX_CACHED_TOPIC_CHUNKS = 8;
const topicChunkCache = new Map<string, TopicStageBundle>();

function setLruCache(key: string, bundle: TopicStageBundle): void {
  if (topicChunkCache.has(key)) topicChunkCache.delete(key);
  topicChunkCache.set(key, bundle);
  while (topicChunkCache.size > MAX_CACHED_TOPIC_CHUNKS) {
    const oldestKey = topicChunkCache.keys().next().value;
    if (oldestKey !== undefined) topicChunkCache.delete(oldestKey);
    else break;
  }
}

export function clearTopicChunkCacheForTests(): void {
  topicChunkCache.clear();
}

export function getTopicChunkCacheSize(): number {
  return topicChunkCache.size;
}

/**
 * Nạp đúng cụm dữ liệu từ vựng + bài học của 1 `topicId`:
 * - Với bài khởi đầu (`co-ban`, `stage === 1`, `topicId === 1`): dùng chunk lười gọn nhẹ `zhStage1Topic1Chunk.json` (~53 KB),
 *   KHÔNG kéo nguyên khối 560 KB `stage-1/words.json` + `lessons.json`.
 * - Với các chủ đề / tầng khác: nạp stage tương ứng rồi cắt đúng `topicId` vào bộ đệm LRU.
 */
export async function loadTopicScopedStageBundle(
  stage: number,
  topicId: number,
  opts?: { track?: CurriculumTrack },
): Promise<TopicStageBundle> {
  const track = opts?.track ?? (await currentTrack());
  const cacheKey = `${track}:s${stage}:t${topicId}`;
  const cached = topicChunkCache.get(cacheKey);
  if (cached) {
    setLruCache(cacheKey, cached);
    return cached;
  }

  if (track === 'co-ban' && stage === 1 && topicId === 1) {
    const mod = await import('../data/zhStage1Topic1Chunk.json');
    const data = mod.default as { stage: number; topicId: number; words: WordItem[]; lessons: LessonItem[] };
    registerLoadedWordsInIndex(data.words);
    const estimatedPayloadBytes = new TextEncoder().encode(JSON.stringify(data)).byteLength;
    const bundle: TopicStageBundle = {
      stage: 1,
      topicId: 1,
      track: 'co-ban',
      source: 'starter-topic-chunk',
      words: data.words,
      lessons: data.lessons,
      estimatedPayloadBytes,
    };
    setLruCache(cacheKey, bundle);
    return bundle;
  }

  const [allWords, allLessons] = await Promise.all([loadStageWords(stage, track), loadStageLessons(stage, track)]);
  // Wave 14 (GỐC 5): Với BCT / Nâng cao, không kéo từ cơ bản có cùng topicId tràn vào bài công sở
  const scopedWords =
    track === 'bct'
      ? allWords.filter((w) => /^w-bc-/i.test(w.id) || typeof w.topicId !== 'number')
      : track === 'nang-cao'
        ? allWords.filter((w) => /^w-nc-/i.test(w.id) || typeof w.topicId !== 'number')
        : allWords;
  // Giữ từ vựng luỹ tiến trong stage (`topicId <= currentTopicId`) để bảo toàn recapWordIds & taught_set cho các chủ đề sau Chủ đề 1
  const words = scopedWords.filter((w) => typeof w.topicId !== 'number' || w.topicId <= topicId);
  const lessons = allLessons.filter((l) => l.topicId === topicId);
  const estimatedPayloadBytes = new TextEncoder().encode(JSON.stringify({ words, lessons })).byteLength;
  const bundle: TopicStageBundle = {
    stage,
    topicId,
    track,
    source: 'full-stage-slice',
    words: words.length > 0 ? words : scopedWords.length > 0 ? scopedWords : allWords,
    lessons: lessons.length > 0 ? lessons : allLessons,
    estimatedPayloadBytes,
  };
  setLruCache(cacheKey, bundle);
  return bundle;
}
