import type { CurriculumMeta, LessonItem, ReadingItem, WordItem } from '../types/curriculum';
import {
  fetchSealedContentResult,
  recordContentFallback,
  type ContentVaultErrorCode,
} from './contentVault';
import { escapeHtml } from '../utils/html';
import type { CurriculumTrack } from './db';
import type { PrereqMapFile } from './prereqGraph';
import { hydrateReadingWithRealKnownPercent } from './readingCoverage';
import { resolveSafeTrackForSettings } from './ageBandPolicy';
import { ensureSettings } from './srsEngine';

export class ContentLoadError extends Error {
  readonly path: string;
  readonly code: ContentVaultErrorCode;
  readonly httpStatus?: number;

  constructor(message: string, path: string, code: ContentVaultErrorCode, httpStatus?: number) {
    super(message);
    this.name = 'ContentLoadError';
    this.path = path;
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface ContentLoadFailure {
  context: string;
  path: string;
  code: ContentVaultErrorCode;
  message: string;
}

export function resetContentLoaderCacheForTests(): void {
  cache.curriculum = null;
  cache.curriculumFile = null;
  cache.radicals = null;
  cache.prereqMap = null;
  cache.track = null;
  cache.wordsByStage.clear();
  cache.lessonsByStage.clear();
  cache.readingsByStage.clear();
  cache.wordIndex.clear();
}

/**
 * Thay thế cho `.catch(() => [])` im lặng ở các màn hình:
 * khi nạp nội dung thất bại, ghi nhận bộ đếm rơi fallback + log tường minh + đẩy vào `errorBucket`
 * để màn hình hiện trạng thái "Lỗi tải nội dung" khác biệt hoàn toàn với kho trống thật.
 */
export async function withContentFallback<T>(
  context: string,
  relLabel: string,
  promise: Promise<T>,
  fallbackValue: T,
  errorBucket?: ContentLoadFailure[],
): Promise<T> {
  try {
    return await promise;
  } catch (err) {
    const ev = recordContentFallback(context, relLabel, err);
    errorBucket?.push({
      context,
      path: ev.path,
      code: ev.code,
      message: ev.message,
    });
    return fallbackValue;
  }
}

export function renderContentLoadErrorBanner(
  errors: ContentLoadFailure[],
  heading = 'Lỗi tải nội dung học tập',
): string {
  if (!errors || errors.length === 0) return '';
  const uniqueMsgs = Array.from(new Set(errors.map((e) => e.message))).slice(0, 3);
  return `
    <div data-content-load-error role="alert" style="margin-bottom:14px;padding:12px 14px;border-radius:14px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px;">
        <strong style="font-size:14px;">⚠ ${escapeHtml(heading)} (${errors.length} mục không tải được)</strong>
        <button type="button" class="btn btn-sm btn-soft" onclick="window.location.reload()">Tải lại nội dung</button>
      </div>
      <div style="font-size:12.5px;line-height:1.45;">
        ${uniqueMsgs.map((m) => `<div>• ${escapeHtml(m)}</div>`).join('')}
      </div>
    </div>
  `;
}

export interface RadicalsBundle {
  radicals: Record<string, { radical: string; meaning: string; pinyin?: string; strokes?: number; chars: string[] }>;
  characters: Record<string, { radical: string; decomposition: string; etymology?: { type?: string; hint?: string }; definition: string }>;
}

const base = import.meta.env.BASE_URL;

/** File giáo trình mặc định — tầng 'co-ban' và đường quay về khi file tầng chưa có. */
export const DEFAULT_CURRICULUM_FILE = 'content/curriculum.json';

/**
 * Ánh xạ TẦNG GIÁO TRÌNH → file giáo trình. Mỗi tầng là một bộ giáo
 * trình riêng phù hợp trình độ + mục tiêu của người học. File của
 * tầng 'nang-cao'/'bct' do đợt sản xuất nội dung riêng tạo ra; khi
 * file chưa tồn tại, loadCurriculum tự quay về file cơ bản.
 */
export function curriculumFileForTrack(track: CurriculumTrack | null | undefined): string {
  if (track === 'nang-cao') return 'content/curriculum-nang-cao.json';
  if (track === 'bct') return 'content/curriculum-bct.json';
  return DEFAULT_CURRICULUM_FILE;
}

const cache = {
  curriculum: null as CurriculumMeta | null,
  curriculumFile: null as string | null,
  radicals: null as RadicalsBundle | null,
  prereqMap: null as PrereqMapFile | null,
  track: null as CurriculumTrack | null,
  wordsByStage: new Map<string, WordItem[]>(),
  lessonsByStage: new Map<string, LessonItem[]>(),
  readingsByStage: new Map<string, ReadingItem[]>(),
  wordIndex: new Map<string, WordItem>(),
};

/** Tầng giáo trình hiện hành của người học — luôn chặn tầng BCT công sở với nhóm dưới 18 tuổi (4-6, 7-11, 12+) (lỗi 112). */
export async function currentTrack(): Promise<CurriculumTrack> {
  const settings = await ensureSettings().catch(() => null);
  return resolveSafeTrackForSettings(settings?.track ?? 'co-ban', settings ?? undefined);
}

/**
 * Thư mục dữ liệu stage theo tầng. 'co-ban' dùng đường gốc
 * content/stage-<n>; hai tầng mới nằm dưới content/tracks/<track>/
 * để tuyệt đối không ghi đè dữ liệu của giáo trình Cơ bản.
 */
export function stageDirForTrack(
  track: CurriculumTrack | null | undefined,
  stage: number
): string {
  if (track === 'nang-cao' || track === 'bct') {
    return `content/tracks/${track}/stage-${stage}`;
  }
  return `content/stage-${stage}`;
}

/**
 * Đồng bộ cache theo tầng: người học đổi tầng thì xoá toàn bộ cache
 * stage + wordIndex, tránh học tiếp nội dung của tầng cũ từ cache.
 */
function syncTrack(track: CurriculumTrack): void {
  if (cache.track !== track) {
    cache.track = track;
    cache.wordsByStage.clear();
    cache.lessonsByStage.clear();
    cache.readingsByStage.clear();
    cache.wordIndex.clear();
  }
}

async function fetchJson<T>(relPath: string): Promise<T> {
  const res = await fetchSealedContentResult<T>(relPath);
  if (res.status === 'error') {
    throw new ContentLoadError(res.message, res.path, res.code, res.httpStatus);
  }
  return res.data;
}

export async function loadCurriculum(trackOverride?: CurriculumTrack): Promise<CurriculumMeta> {
  // Giáo trình nạp theo TẦNG của người học (settings.track — suy ra
  // từ popup giới thiệu sau đăng nhập). Đổi tầng thì nạp lại file của
  // tầng mới; file tầng chưa tồn tại (nội dung chưa sản xuất) thì
  // quay về giáo trình cơ bản thay vì báo lỗi.
  const track = trackOverride ?? (await currentTrack());
  syncTrack(track);
  const file = curriculumFileForTrack(track);
  if (cache.curriculum && cache.curriculumFile === file) {
    return cache.curriculum;
  }
  let meta: CurriculumMeta;
  try {
    meta = await fetchJson<CurriculumMeta>(file);
  } catch {
    if (file === DEFAULT_CURRICULUM_FILE) throw new Error('Không tải được giáo trình.');
    meta = await fetchJson<CurriculumMeta>(DEFAULT_CURRICULUM_FILE);
  }
  cache.curriculum = meta;
  cache.curriculumFile = file;
  return meta;
}

export async function loadRadicals(): Promise<RadicalsBundle> {
  if (!cache.radicals) {
    cache.radicals = await fetchJson<RadicalsBundle>('content/radicals.json');
  }
  return cache.radicals;
}

export async function loadPrereqMap(): Promise<PrereqMapFile | null> {
  if (!cache.prereqMap) {
    const res = await fetchSealedContentResult<PrereqMapFile>('content/prereq-map.json');
    if (res.status === 'error') {
      recordContentFallback('contentLoader:loadPrereqMap', 'content/prereq-map.json', res);
      return null;
    }
    cache.prereqMap = res.data;
  }
  return cache.prereqMap;
}

export async function loadStageWords(stage = 1, trackOverride?: CurriculumTrack): Promise<WordItem[]> {
  const track = trackOverride ?? (await currentTrack());
  syncTrack(track);
  const key = `${track}:${stage}`;
  if (!cache.wordsByStage.has(key)) {
    const baseWords = await fetchJson<WordItem[]>(`content/stage-${stage}/words.json`);
    let words = baseWords;
    if (track !== 'co-ban') {
      // Ngân hàng từ của tầng mới = vốn Cơ bản + từ mới của tầng
      // (đúng mô hình ngân sách từ đã kiểm). Từ dạy lại trùng hanzi:
      // thẻ của TẦNG HIỆN TẠI thắng (ví dụ/cách dùng theo trình độ).
      const trackWords = await fetchJson<WordItem[]>(
        `${stageDirForTrack(track, stage)}/words.json`
      );
      const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
      const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
      words = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
      words.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
    }
    cache.wordsByStage.set(key, words);
    for (const w of words) {
      cache.wordIndex.set(w.hanzi, w);
      cache.wordIndex.set(w.id, w);
    }
  }
  return cache.wordsByStage.get(key)!;
}

export async function loadStageLessons(stage = 1, trackOverride?: CurriculumTrack): Promise<LessonItem[]> {
  const track = trackOverride ?? (await currentTrack());
  syncTrack(track);
  const key = `${track}:${stage}`;
  if (!cache.lessonsByStage.has(key)) {
    const lessons = await fetchJson<LessonItem[]>(
      `${stageDirForTrack(track, stage)}/lessons.json`
    );
    cache.lessonsByStage.set(key, lessons);
  }
  return cache.lessonsByStage.get(key)!;
}

export async function loadStageReadings(stage = 1): Promise<ReadingItem[]> {
  const track = await currentTrack();
  syncTrack(track);
  const key = `${track}:${stage}`;
  if (!cache.readingsByStage.has(key)) {
    const rawReadings = await fetchJson<ReadingItem[]>(
      `${stageDirForTrack(track, stage)}/readings.json`
    );
    // YL-016: tự động tính lại `knownPercent` bằng máy từ `taught_set` qua `hydrateReadingWithRealKnownPercent`
    // để mọi màn hình production (StoriesScreen thư viện + đọc theo chủ đề) nhận đúng % đã học thật (sai lệch = 0).
    let readings = rawReadings;
    try {
      const stagesToLoad = Array.from({ length: Math.max(1, Math.min(4, Math.round(stage))) }, (_, idx) => idx + 1);
      const wordLists = await Promise.all(
        stagesToLoad.map(async (s) => {
          try {
            return await loadStageWords(s);
          } catch {
            return null;
          }
        }),
      );
      const corpusUpToStage = wordLists.filter((arr): arr is WordItem[] => Array.isArray(arr)).flat();
      if (corpusUpToStage.length > 0) {
        readings = rawReadings.map((reading) => {
          const taughtWords = corpusUpToStage.filter((w) => {
            const lv = Number(w.level) || 1;
            if (lv < reading.stage) return true;
            if (lv === reading.stage && typeof w.topicId === 'number') return w.topicId <= reading.topicId;
            return lv === reading.stage;
          });
          return hydrateReadingWithRealKnownPercent(reading, {
            taughtWords,
            allCorpusWords: corpusUpToStage,
          });
        });
      }
    } catch {
      // Giữ nguyên dữ liệu bài đọc nếu chưa tải được ngân hàng từ trong môi trường cục bộ
    }
    cache.readingsByStage.set(key, readings);
  }
  return cache.readingsByStage.get(key)!;
}

/** Bổ sung từ vựng đã nạp qua chunk chủ đề vào `wordIndex` để `lookupWord()` luôn tra được (DT2-021). */
export function registerLoadedWordsInIndex(words: readonly WordItem[]): void {
  for (const w of words) {
    if (!w) continue;
    if (w.hanzi) cache.wordIndex.set(w.hanzi, w);
    if (w.id) cache.wordIndex.set(w.id, w);
  }
}

export function resolveStageForTopic(topicId: number): number {
  if (topicId <= 8) return 1;
  if (topicId <= 16) return 2;
  if (topicId <= 24) return 3;
  return 4;
}

/**
 * Bỏ tiền tố tầng (nc-/bc-) khỏi id để dùng chung logic stage của
 * bản gốc. Id tầng mới: nc-t14-giao-tiep, nc-stage-2-test,
 * r-nc-t9, story-nc-c2 (tương tự bc-). Không bỏ tiền tố thì mọi id
 * của 2 tầng mới rơi hết về stage 1.
 */
export function stripTrackPrefix(id: string): string {
  return id
    .replace(/^story-(nc|bc)-/, 'story-')
    .replace(/^r-(nc|bc)-/, 'r-')
    .replace(/^(nc|bc)-/, '');
}

export function resolveStageForLessonId(lessonId: string): number {
  lessonId = stripTrackPrefix(lessonId);
  const stageMatch = /^stage-(\d+)-test$/.exec(lessonId);
  if (stageMatch) {
    return Math.min(4, Math.max(1, Number(stageMatch[1])));
  }
  const topicMatch = /^t(\d+)-/.exec(lessonId);
  if (topicMatch) {
    return resolveStageForTopic(Number(topicMatch[1]));
  }
  return 1;
}

export function resolveStageForReadingId(readingId: string): number {
  readingId = stripTrackPrefix(readingId);
  const storyMatch = /^story-c(\d+)$/.exec(readingId);
  if (storyMatch) {
    return Math.min(4, Math.max(1, Number(storyMatch[1])));
  }
  const topicMatch = /^r-t(\d+)$/.exec(readingId);
  if (topicMatch) {
    return resolveStageForTopic(Number(topicMatch[1]));
  }
  return 1;
}

export async function loadStageBundle(stage: number): Promise<{
  words: WordItem[];
  lessons: LessonItem[];
  readings: ReadingItem[];
}> {
  const [words, lessons, readings] = await Promise.all([
    loadStageWords(stage),
    loadStageLessons(stage),
    loadStageReadings(stage),
  ]);
  return { words, lessons, readings };
}

export function lookupWord(hanziOrId: string): WordItem | undefined {
  return cache.wordIndex.get(hanziOrId);
}

export function collectStageAssetUrls(
  stage: number,
  words: WordItem[],
  lessons: LessonItem[],
  readings: ReadingItem[]
): string[] {
  // Gói tải trước phải theo TẦNG đang học: file giáo trình của tầng +
  // thư mục stage của tầng; tầng ≠ co-ban còn cần words.json Cơ bản
  // của stage tương ứng vì ngân hàng từ là bản GỘP.
  const track = cache.track ?? 'co-ban';
  const urls = new Set<string>([
    `${base}${curriculumFileForTrack(track)}`,
    `${base}content/radicals.json`,
    `${base}${stageDirForTrack(track, stage)}/words.json`,
    `${base}${stageDirForTrack(track, stage)}/lessons.json`,
    `${base}${stageDirForTrack(track, stage)}/readings.json`,
  ]);
  if (track !== 'co-ban') {
    urls.add(`${base}content/stage-${stage}/words.json`);
  }

  const addRel = (rel?: string) => {
    if (rel) urls.add(`${base}${rel.replace(/^\//, '')}`);
  };

  for (const w of words) {
    addRel(w.audio);
    for (const ex of w.examples) addRel(ex.audio);
  }
  for (const l of lessons) {
    for (const p of l.patterns ?? []) addRel(p.audio);
    for (const gex of l.grammarSpotlight?.examples ?? []) addRel(gex.audio);
    for (const t of l.dialogue ?? []) addRel(t.audio);
    for (const rp of l.roleplay ?? []) {
      addRel(rp.npcAudio);
      addRel(rp.replyAudio);
    }
    for (const ex of l.exercises ?? []) {
      addRel(ex.audio);
      addRel(ex.audioSlow);
    }
    for (const tr of l.listeningTracks ?? []) {
      addRel(tr.audio);
      addRel(tr.audioSlow);
    }
    for (const wc of l.writingChars ?? []) {
      urls.add(`${base}strokes/${encodeURIComponent(wc.char)}.json`);
    }
    for (const stItem of l.stageTestItems ?? []) {
      addRel(stItem.audio);
      addRel(stItem.audioSlow);
      if (stItem.writingChar) {
        urls.add(`${base}strokes/${encodeURIComponent(stItem.writingChar.char)}.json`);
      }
    }
  }
  for (const r of readings) {
    addRel(r.audioFull);
    for (const sa of r.audioSentences ?? []) addRel(sa);
  }

  return Array.from(urls);
}
