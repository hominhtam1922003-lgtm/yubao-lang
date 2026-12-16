/**
 * Dịch vụ Phòng Nghe Bài Khóa & Trình Phát Karaoke 3 Ngôn Ngữ (`listeningRoomService.ts`):
 * - Gom playlist câu thoại có audio thật (ZH `readings.json` + `listeningTracks`, EN/JA `story` + `radio`)
 *   theo từng Chặng hoặc từng bài, luôn tuân thủ lọc độ tuổi (`ageBandPolicy` / `ageContentGate`).
 * - Theo dõi số phút nghe hôm nay (`yubao-listening-time-v1`, giữ 14 ngày gần nhất) và danh sách câu yêu thích.
 * - Tính khoảng lặng tự động cho chế độ `Nghe – nhại` (Shadowing) theo độ dài câu và tốc độ phát.
 */
import type { LangCourseBundle, LangCode } from '../data/lang/langTypes';
import type { ActiveLanguage } from './db';
import type { AgeBand } from './ageBandPolicy';
import { isTopicAllowedForPreschool } from './ageBandPolicy';
import { evaluateTextAgeGate, isUnitAllowedForAgeBand } from './ageContentGate';
import { safeStorageGetItem, safeStorageSetItem } from './storageGuard';
import type { LessonItem, ReadingItem } from '../types/curriculum';

export type ListeningMode = 'continuous' | 'shadowing' | 'target-only';
export type SleepTimerOption = 0 | 10 | 15 | 30 | -1; // 0 = off, -1 = end of current chapter

export interface ListeningSentenceItem {
  id: string;
  lang: ActiveLanguage;
  topicId: number;
  topicTitle: string;
  speaker?: string;
  target: string;
  phonetic: string;
  vi: string;
  audio?: string;
  audioSlow?: string;
}

export interface ListeningPlaylist {
  id: string;
  lang: ActiveLanguage;
  stage: number;
  title: string;
  subtitle: string;
  items: ListeningSentenceItem[];
}

export interface FavoriteSentenceRecord {
  id: string;
  lang: ActiveLanguage;
  target: string;
  phonetic: string;
  vi: string;
  audio?: string;
  topicTitle: string;
  savedAt: string;
}

const LISTENING_SECONDS_KEY = 'yubao-listening-seconds-v1';
const FAVORITE_SENTENCES_KEY = 'yubao-favorite-sentences-v1';
const MAX_FAVORITE_SENTENCES = 200;

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readListeningLog(): Record<string, number> {
  try {
    const raw = safeStorageGetItem(LISTENING_SECONDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        out[k] = Math.round(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeListeningLog(log: Record<string, number>): void {
  const keys = Object.keys(log).sort().slice(-14);
  const trimmed: Record<string, number> = {};
  for (const k of keys) trimmed[k] = log[k];
  safeStorageSetItem(LISTENING_SECONDS_KEY, JSON.stringify(trimmed), 'listeningRoom:time');
}

export function getTodayListeningSeconds(now = new Date()): number {
  const log = readListeningLog();
  return log[getLocalDateKey(now)] ?? 0;
}

export function getTodayListeningMinutes(now = new Date()): number {
  return Math.floor(getTodayListeningSeconds(now) / 60);
}

export function recordListeningSeconds(deltaSec: number, now = new Date()): number {
  const clean = Math.max(0, Math.min(300, Math.round(deltaSec)));
  if (clean <= 0) return getTodayListeningSeconds(now);
  const log = readListeningLog();
  const key = getLocalDateKey(now);
  const next = (log[key] ?? 0) + clean;
  log[key] = next;
  writeListeningLog(log);
  return next;
}

export function getFavoriteSentences(): FavoriteSentenceRecord[] {
  try {
    const raw = safeStorageGetItem(FAVORITE_SENTENCES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is FavoriteSentenceRecord =>
        Boolean(x && typeof x.id === 'string' && typeof x.target === 'string' && typeof x.vi === 'string'),
    );
  } catch {
    return [];
  }
}

export function isFavoriteSentence(id: string): boolean {
  return getFavoriteSentences().some((s) => s.id === id);
}

export function toggleFavoriteSentence(item: ListeningSentenceItem): boolean {
  const prev = getFavoriteSentences();
  const exists = prev.some((s) => s.id === item.id);
  const next = exists
    ? prev.filter((s) => s.id !== item.id)
    : [
        {
          id: item.id,
          lang: item.lang,
          target: item.target,
          phonetic: item.phonetic,
          vi: item.vi,
          audio: item.audio,
          topicTitle: item.topicTitle,
          savedAt: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, MAX_FAVORITE_SENTENCES);
  safeStorageSetItem(FAVORITE_SENTENCES_KEY, JSON.stringify(next), 'listeningRoom:fav');
  return !exists;
}

/**
 * Tính khoảng lặng chờ người học đọc nhại lại (Shadowing) bằng ms:
 * Ước lượng thời lượng tự nhiên theo số âm tiết/từ của từng ngôn ngữ, nhân 1.25× rồi kẹp [1.8s, 6.0s].
 */
export function computeShadowingGapMs(
  targetText: string,
  lang: ActiveLanguage,
  rate = 1,
  measuredDurationSec?: number,
): number {
  const effRate = Math.max(0.5, Math.min(2, rate || 1));
  if (typeof measuredDurationSec === 'number' && Number.isFinite(measuredDurationSec) && measuredDurationSec > 0.3) {
    const ms = Math.round((measuredDurationSec / effRate) * 1250);
    return Math.max(1800, Math.min(6000, ms));
  }
  const clean = targetText.trim();
  let estSec = 1.6;
  if (lang === 'zh') {
    const hanCount = Array.from(clean.replace(/[^\u4e00-\u9fff]/g, '')).length;
    estSec = Math.max(1.2, hanCount * 0.36);
  } else if (lang === 'ja') {
    const jpCount = Array.from(clean.replace(/[\s。、！？「」()（）]/g, '')).length;
    estSec = Math.max(1.2, jpCount * 0.24);
  } else {
    const wordCount = clean.split(/\s+/).filter(Boolean).length;
    estSec = Math.max(1.3, wordCount * 0.42);
  }
  const ms = Math.round((estSec / effRate) * 1250);
  return Math.max(1800, Math.min(6000, ms));
}

export function estimatePlaylistMinutes(items: readonly ListeningSentenceItem[]): number {
  if (items.length === 0) return 0;
  let totalSec = 0;
  for (const it of items) {
    totalSec += computeShadowingGapMs(it.target, it.lang, 1) / 1000 + 1.1;
  }
  return Math.max(1, Math.round(totalSec / 60));
}

export function buildZhStageListeningPlaylist(opts: {
  stage: number;
  stageTitle: string;
  readings?: readonly ReadingItem[];
  lessons?: readonly LessonItem[];
  topicTitles?: ReadonlyMap<number, string>;
  ageBand: AgeBand;
  onlyTopicId?: number;
}): ListeningPlaylist {
  const items: ListeningSentenceItem[] = [];
  const seen = new Set<string>();

  for (const r of opts.readings ?? []) {
    if (opts.onlyTopicId !== undefined && r.topicId !== opts.onlyTopicId) continue;
    if (!isUnitAllowedForAgeBand('zh', opts.stage, r.topicId, opts.ageBand)) continue;
    const topicTitle = opts.topicTitles?.get(r.topicId) || r.title;
    r.paragraphs.forEach((p, pIdx) => {
      const target = (p.hanzi ?? '').trim();
      if (!target) return;
      if (evaluateTextAgeGate(`${target} ${p.vi ?? ''}`, opts.ageBand)) return;
      const key = `zh|${target}`;
      if (seen.has(key)) return;
      seen.add(key);
      const tokenPy = (p.tokens ?? [])
        .map((tk) => tk.pinyin?.trim())
        .filter(Boolean)
        .join(' ');
      items.push({
        id: `zh-r-${r.id}-${pIdx}`,
        lang: 'zh',
        topicId: r.topicId,
        topicTitle,
        target,
        phonetic: tokenPy,
        vi: (p.vi ?? '').trim(),
        audio: p.audio,
      });
    });
  }

  for (const l of opts.lessons ?? []) {
    if (opts.onlyTopicId !== undefined && l.topicId !== opts.onlyTopicId) continue;
    if (!isUnitAllowedForAgeBand('zh', opts.stage, l.topicId, opts.ageBand)) continue;
    const topicTitle = opts.topicTitles?.get(l.topicId) || l.title;
    (l.listeningTracks ?? []).forEach((tr, idx) => {
      const target = (tr.hanzi ?? '').trim();
      if (!target) return;
      if (evaluateTextAgeGate(`${target} ${tr.vi ?? ''}`, opts.ageBand)) return;
      const key = `zh|${target}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        id: `zh-rd-${l.id}-${idx}`,
        lang: 'zh',
        topicId: l.topicId,
        topicTitle,
        speaker: tr.speaker,
        target,
        phonetic: (tr.pinyin ?? '').trim(),
        vi: (tr.vi ?? '').trim(),
        audio: tr.audio,
        audioSlow: tr.audioSlow,
      });
    });
  }

  const topicCount = new Set(items.map((x) => x.topicId)).size;
  const estMin = estimatePlaylistMinutes(items);
  return {
    id: opts.onlyTopicId !== undefined ? `zh-t${opts.onlyTopicId}` : `zh-stage-${opts.stage}`,
    lang: 'zh',
    stage: opts.stage,
    title:
      opts.onlyTopicId !== undefined
        ? opts.topicTitles?.get(opts.onlyTopicId) || `Chủ đề ${opts.onlyTopicId}`
        : `Tất cả bài khóa Chặng ${opts.stage} · ${opts.stageTitle}`,
    subtitle: `${topicCount} chủ đề · ${items.length} câu · khoảng ${estMin} phút`,
    items,
  };
}

export function buildLangStageListeningPlaylist(opts: {
  lang: LangCode;
  course: LangCourseBundle;
  stage: number;
  ageBand: AgeBand;
  source?: 'both' | 'stories' | 'radio';
  onlyUnitId?: number;
}): ListeningPlaylist {
  const source = opts.source ?? 'both';
  const items: ListeningSentenceItem[] = [];
  const seen = new Set<string>();
  const stageMeta = opts.course.stages.find((s) => s.id === opts.stage);

  const units = opts.course.units
    .filter((u) => {
      if (opts.onlyUnitId !== undefined) return u.id === opts.onlyUnitId;
      if (u.stage !== opts.stage) return false;
      if (!isUnitAllowedForAgeBand(opts.lang, u.stage, u.id, opts.ageBand)) return false;
      if (opts.ageBand === '4-6') {
        const allowS = isTopicAllowedForPreschool(opts.lang, u.id, 'story');
        const allowR = isTopicAllowedForPreschool(opts.lang, u.id, 'radio');
        if (source === 'stories' && !allowS) return false;
        if (source === 'radio' && !allowR) return false;
        if (!allowS && !allowR) return false;
      }
      return true;
    })
    .sort((a, b) => a.id - b.id);

  for (const u of units) {
    if (source === 'both' || source === 'stories') {
      (u.story?.lines ?? []).forEach((ln, idx) => {
        const target = (ln.target ?? '').trim();
        if (!target) return;
        if (evaluateTextAgeGate(`${target} ${ln.vi ?? ''}`, opts.ageBand)) return;
        const key = `${opts.lang}|${target.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);
        items.push({
          id: `${opts.lang}-st-u${u.id}-${idx}`,
          lang: opts.lang,
          topicId: u.id,
          topicTitle: u.story.title || u.title,
          speaker: ln.speaker,
          target,
          phonetic: (ln.phonetic ?? '').trim(),
          vi: (ln.vi ?? '').trim(),
        });
      });
    }
    if (source === 'both' || source === 'radio') {
      (u.radio?.tracks ?? []).forEach((tr, idx) => {
        const target = (tr.target ?? '').trim();
        if (!target) return;
        if (evaluateTextAgeGate(`${target} ${tr.vi ?? ''}`, opts.ageBand)) return;
        const key = `${opts.lang}|${target.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);
        items.push({
          id: `${opts.lang}-rd-u${u.id}-${idx}`,
          lang: opts.lang,
          topicId: u.id,
          topicTitle: u.radio.title || u.title,
          speaker: tr.speaker,
          target,
          phonetic: (tr.phonetic ?? '').trim(),
          vi: (tr.vi ?? '').trim(),
        });
      });
    }
  }

  const unitCount = new Set(items.map((x) => x.topicId)).size;
  const estMin = estimatePlaylistMinutes(items);
  return {
    id: opts.onlyUnitId !== undefined ? `${opts.lang}-u${opts.onlyUnitId}` : `${opts.lang}-stage-${opts.stage}`,
    lang: opts.lang,
    stage: opts.stage,
    title:
      opts.onlyUnitId !== undefined
        ? units[0]?.title || `Chủ đề ${opts.onlyUnitId}`
        : `Tất cả bài nghe ${stageMeta?.shortLabel ?? `Chặng ${opts.stage}`}`,
    subtitle: `${unitCount} bài · ${items.length} câu · khoảng ${estMin} phút`,
    items,
  };
}
