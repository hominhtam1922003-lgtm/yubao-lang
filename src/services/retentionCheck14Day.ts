/**
 * Lịch & bộ sinh Kiểm tra trí nhớ trì hoãn 14 ngày (`retentionCheck14Day.ts`) — YL-154(b) (SPEC-VONG-HOC.md Mục 3.2).
 *
 * - Ghi nhận `unitCompletedAt[unitKey]` (lần hoàn thành đầu tiên theo `trustedClock`, không ghi đè mốc cũ hơn).
 * - Khi `now - unitCompletedAt >= 14 ngày` và chưa có `retentionCheckDone[unitKey]`:
 *   tiêm 5–8 câu kiểm tra trì hoãn bất ngờ (không gợi ý trước khi trả lời, ưu tiên nghe + sản xuất từ chính unit đó).
 * - Câu sai đẩy ngay `Rating.Again` lên thẻ FSRS tương ứng (`recordMistakeInFsrs` — YL-050).
 * - Tính chỉ số riêng `delayedRetentionPct` tách biệt hoàn toàn với độ chính xác bài vừa học xong!
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { getDb, type ActiveLanguage, type ProgressRecord } from './db';
import { readProgressAndSettingsUnlocked, recordMistakeInFsrs, safeDbPut } from './srsEngine';
import { PROGRESS_MUTATION_LOCK, withExclusiveLock } from './storageGuard';
import { getTrustedIsoDate, getTrustedNowIso } from './trustedClock';

export const RETENTION_CHECK_14D_MIN_DAYS = 14;
export const RETENTION_CHECK_MIN_QUESTIONS = 5;
export const RETENTION_CHECK_MAX_QUESTIONS = 8;

export interface RetentionCheckRecord {
  checkedAt: string;
  correct: number;
  total: number;
}

export interface Due14DayRetentionUnit {
  unitKey: string;
  completedAt: string;
  daysElapsed: number;
}

export interface DelayedRetentionStats {
  completedChecks: number;
  totalCorrect: number;
  totalQuestions: number;
  /** Phần trăm nhớ bền sau 14 ngày (`null` nếu chưa làm bài kiểm tra trì hoãn nào). */
  delayedRetentionPct: number | null;
}

export interface Retention14DayQuestion {
  id: string;
  unitKey: string;
  lang: ActiveLanguage;
  itemId: string;
  kind: 'listen-recall' | 'active-production';
  promptVi: string;
  targetText: string;
  targetPhonetic?: string;
  audio?: string;
  options?: string[];
  answer: string;
  /** Bất biến YL-154(b): không bật gợi ý / không lộ Pinyin trước khi người học trả lời. */
  noHintBeforeAnswer: true;
  hidePinyinBeforeAnswer: true;
}

function diffIsoDays(fromIsoDate: string, toIsoDate: string): number {
  const fromMs = Date.parse(`${fromIsoDate.slice(0, 10)}T00:00:00Z`);
  const toMs = Date.parse(`${toIsoDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.floor((toMs - fromMs) / 86_400_000);
}

/**
 * Ghi nhận mốc hoàn thành đầu tiên của 1 unit (`zh:co-ban:t1`, `en:u1`, `ja:u1`) vào `ProgressRecord.unitCompletedAt`.
 * Không ghi đè nếu unit đã có mốc hoàn thành sớm hơn trước đó.
 */
export async function recordUnitCompletedAt(unitKey: string, dateIso?: string): Promise<ProgressRecord> {
  const cleanKey = unitKey.trim().slice(0, 64);
  const completedDate = (dateIso || getTrustedIsoDate()).slice(0, 10);
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { progress: cur } = await readProgressAndSettingsUnlocked();
    const map = { ...(cur.unitCompletedAt ?? {}) };
    if (map[cleanKey] && map[cleanKey] <= completedDate) {
      return cur;
    }
    map[cleanKey] = completedDate;
    const next: ProgressRecord = {
      ...cur,
      unitCompletedAt: map,
      updatedAt: getTrustedNowIso(),
    };
    const db = await getDb();
    await safeDbPut(db, 'progress', next, 'retentionCheck14Day:recordUnitCompletedAt');
    return next;
  });
}

/**
 * Tìm toàn bộ các unit đã hoàn thành `>= 14 ngày` (theo `trustedClock`) nhưng chưa làm Retention Check 14 ngày.
 */
export function getDue14DayRetentionUnits(
  progress: Pick<ProgressRecord, 'unitCompletedAt' | 'retentionCheckDone'>,
  nowDateIso?: string,
): Due14DayRetentionUnit[] {
  const today = (nowDateIso || getTrustedIsoDate()).slice(0, 10);
  const completedMap = progress.unitCompletedAt ?? {};
  const doneMap = progress.retentionCheckDone ?? {};
  const due: Due14DayRetentionUnit[] = [];

  for (const [unitKey, completedAt] of Object.entries(completedMap)) {
    if (!unitKey || !completedAt) continue;
    if (doneMap[unitKey]) continue;
    const daysElapsed = diffIsoDays(completedAt, today);
    if (daysElapsed >= RETENTION_CHECK_14D_MIN_DAYS) {
      due.push({ unitKey, completedAt, daysElapsed });
    }
  }

  return due.sort((a, b) => b.daysElapsed - a.daysElapsed || a.unitKey.localeCompare(b.unitKey));
}

function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const copy = [...arr];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Sinh bộ 5–8 câu kiểm tra trí nhớ trì hoãn 14 ngày từ chính từ vựng của unit đã hoàn thành (0% rò từ ngoài unit).
 * Xen kẽ câu nghe không gợi ý (`listen-recall`) và sản xuất chủ động (`active-production`).
 */
export function build14DayRetentionCheckSession(opts: {
  unitKey: string;
  lang: ActiveLanguage;
  unitZhWords?: readonly WordItem[];
  unitLangWords?: readonly LangVocabItem[];
  questionCount?: number;
  seed?: number;
}): Retention14DayQuestion[] {
  const desired = Math.max(
    RETENTION_CHECK_MIN_QUESTIONS,
    Math.min(RETENTION_CHECK_MAX_QUESTIONS, Math.round(opts.questionCount ?? 6)),
  );
  const seed = opts.seed ?? 14_2026;

  if (opts.lang === 'zh') {
    const pool = (opts.unitZhWords ?? []).filter((w) => w && w.id && w.hanzi && w.meaningVi);
    if (pool.length === 0) return [];
    const ordered = seededShuffle(pool, seed);
    const total = Math.min(desired, Math.max(RETENTION_CHECK_MIN_QUESTIONS, ordered.length));
    const out: Retention14DayQuestion[] = [];
    for (let i = 0; i < total; i++) {
      const w = ordered[i % ordered.length];
      const isListen = i % 2 === 0;
      const distractors = seededShuffle(
        pool.filter((o) => o.id !== w.id && o.meaningVi !== w.meaningVi),
        seed + i * 29,
      ).slice(0, 3);
      out.push({
        id: `ret14_${opts.unitKey}_${i + 1}_${w.id}`,
        unitKey: opts.unitKey,
        lang: 'zh',
        itemId: w.id,
        kind: isListen ? 'listen-recall' : 'active-production',
        promptVi: isListen
          ? 'Kiểm tra trí nhớ sau 14 ngày — nghe không gợi ý và chọn nghĩa đúng:'
          : `Kiểm tra trí nhớ sau 14 ngày — viết/chọn tiếng Trung cho "${w.meaningVi}":`,
        targetText: w.hanzi,
        targetPhonetic: w.pinyin,
        audio: w.audio,
        options: isListen
          ? seededShuffle([w.meaningVi, ...distractors.map((d) => d.meaningVi)], seed + i * 53)
          : undefined,
        answer: isListen ? w.meaningVi : w.hanzi,
        noHintBeforeAnswer: true,
        hidePinyinBeforeAnswer: true,
      });
    }
    return out;
  }

  const pool = (opts.unitLangWords ?? []).filter((w) => w && w.id && w.text && w.meaningVi);
  if (pool.length === 0) return [];
  const ordered = seededShuffle(pool, seed);
  const total = Math.min(desired, Math.max(RETENTION_CHECK_MIN_QUESTIONS, ordered.length));
  const out: Retention14DayQuestion[] = [];
  for (let i = 0; i < total; i++) {
    const w = ordered[i % ordered.length];
    const isListen = i % 2 === 0;
    const distractors = seededShuffle(
      pool.filter((o) => o.id !== w.id && o.meaningVi !== w.meaningVi),
      seed + i * 31,
    ).slice(0, 3);
    out.push({
      id: `ret14_${opts.unitKey}_${i + 1}_${w.id}`,
      unitKey: opts.unitKey,
      lang: opts.lang,
      itemId: w.id,
      kind: isListen ? 'listen-recall' : 'active-production',
      promptVi: isListen
        ? 'Kiểm tra trí nhớ sau 14 ngày — nghe không gợi ý và chọn nghĩa đúng:'
        : `Kiểm tra trí nhớ sau 14 ngày — viết/chọn từ đúng cho "${w.meaningVi}":`,
      targetText: w.text,
      targetPhonetic: w.reading || w.phonetic,
      audio: w.audio,
      options: isListen
        ? seededShuffle([w.meaningVi, ...distractors.map((d) => d.meaningVi)], seed + i * 67)
        : undefined,
      answer: isListen ? w.meaningVi : w.text,
      noHintBeforeAnswer: true,
      hidePinyinBeforeAnswer: true,
    });
  }
  return out;
}

export interface Retention14DayAttemptOutcome {
  itemId: string;
  lang: ActiveLanguage;
  targetText: string;
  phonetic?: string;
  meaningVi: string;
  ok: boolean;
}

/**
 * Lưu kết quả Retention Check 14 ngày và đẩy ngay `Rating.Again` lên thẻ FSRS cho mọi câu làm sai (`recordMistakeInFsrs`).
 */
export async function record14DayRetentionCheckResult(
  unitKey: string,
  attempts: readonly Retention14DayAttemptOutcome[],
  checkedDateIso?: string,
): Promise<{
  unitKey: string;
  correct: number;
  total: number;
  fsrsLapsedCount: number;
  stats: DelayedRetentionStats;
}> {
  const cleanKey = unitKey.trim().slice(0, 64);
  const total = attempts.length;
  const correct = attempts.filter((a) => a.ok).length;
  let fsrsLapsedCount = 0;

  for (const att of attempts) {
    if (!att.ok) {
      await recordMistakeInFsrs({
        itemId: att.itemId,
        hanzi: att.targetText,
        pinyin: att.phonetic || '',
        meaningVi: att.meaningVi,
        lang: att.lang,
        tags: ['retention-14d-lapse'],
      });
      fsrsLapsedCount += 1;
    }
  }

  const updatedProgress = await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { progress: cur } = await readProgressAndSettingsUnlocked();
    const doneMap = { ...(cur.retentionCheckDone ?? {}) };
    doneMap[cleanKey] = {
      checkedAt: (checkedDateIso || getTrustedIsoDate()).slice(0, 10),
      correct,
      total,
    };
    const next: ProgressRecord = {
      ...cur,
      retentionCheckDone: doneMap,
      updatedAt: getTrustedNowIso(),
    };
    const db = await getDb();
    await safeDbPut(db, 'progress', next, 'retentionCheck14Day:recordResult');
    return next;
  });

  return {
    unitKey: cleanKey,
    correct,
    total,
    fsrsLapsedCount,
    stats: computeDelayedRetentionStats(updatedProgress),
  };
}

/**
 * Tính chỉ số nhớ bền sau 14 ngày (`delayedRetentionPct`) tách biệt hoàn toàn với độ chính xác bài mới học (Lớp 2 Đã kiểm chứng).
 */
export function computeDelayedRetentionStats(
  progress: Pick<ProgressRecord, 'retentionCheckDone'>,
): DelayedRetentionStats {
  const entries = Object.values(progress.retentionCheckDone ?? {}).filter(
    (e) => e && typeof e.total === 'number' && e.total > 0,
  );
  if (entries.length === 0) {
    return {
      completedChecks: 0,
      totalCorrect: 0,
      totalQuestions: 0,
      delayedRetentionPct: null,
    };
  }
  const totalCorrect = entries.reduce((acc, e) => acc + Math.max(0, Math.min(e.total, e.correct)), 0);
  const totalQuestions = entries.reduce((acc, e) => acc + Math.max(0, e.total), 0);
  const delayedRetentionPct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;
  return {
    completedChecks: entries.length,
    totalCorrect,
    totalQuestions,
    delayedRetentionPct,
  };
}
