import {
  reviewCardFsrs5,
  type ReviewGrade,
  type SerializedFsrsCard,
} from './fsrsEngine';
import {
  ALL_LANG_IDS,
  type CompiledAtom,
  type CompiledCorpus,
  type CompiledLesson,
  type LangId,
  type LessonVisualStatus,
  type LockMode,
  type WorldRing,
  type WorldTier,
} from './types';

export type { ReviewGrade, SerializedFsrsCard };

export interface ProgressSnapshot {
  verifiedAtoms: string[];
  provisionalAtoms: string[];
  demotedAtoms: string[];
  bookmarkedAtoms: string[];
  completedLessonIds: string[];
  blitzRings: number[];
  fsrsDueByAtom: Record<string, string>; // Legacy & fast due index (ISO due date)
  fsrsCardsByAtom?: Record<string, SerializedFsrsCard>; // True FSRS-5 full DSR card state
  confusionPairs?: Record<string, Record<string, number>>; // Confusion Matrix: expectedId -> wrongId -> count
  xp: number;
  activeDates: string[]; // YYYY-MM-DD local study dates for honest non-toxic streak
  todayDate: string; // YYYY-MM-DD
  todayLessons: number;
  todayCompletedIds?: string[]; // Anti-XP-farming: prevents unlimited same-day replay XP
}

export interface HonestBadge {
  id: string;
  titleVi: string;
  descVi: string;
  earned: boolean;
  progressLabel: string;
}

export function computeHonestBadges(
  snap: ProgressSnapshot,
  totalLanguagesStarted = 1,
): HonestBadge[] {
  const streak = computeStudyStreak(snap.activeDates ?? []);
  const cards = Object.values(snap.fsrsCardsByAtom ?? {});
  const durableCount = cards.filter((c) => c.stability >= 14).length;
  const lessonsDone = snap.completedLessonIds.length;
  const wordsDone = snap.verifiedAtoms.length;

  return [
    {
      id: 'first-page',
      titleVi: 'Trang Sách Đầu Tiên',
      descVi: 'Hoàn tất bài học đầu tiên với kiểm tra không lộ đáp án',
      earned: lessonsDone >= 1,
      progressLabel: `${Math.min(1, lessonsDone)}/1 bài`,
    },
    {
      id: 'steady-7',
      titleVi: 'Nhịp Đọc 7 Ngày',
      descVi: 'Duy trì mạch học đều 7 ngày liên tiếp (không ép cày)',
      earned: streak >= 7,
      progressLabel: `${Math.min(7, streak)}/7 ngày`,
    },
    {
      id: 'roots-50',
      titleVi: 'Nền Móng 50 Từ',
      descVi: 'Xác thực 50 từ vựng gốc đóng kín trong sách',
      earned: wordsDone >= 50,
      progressLabel: `${Math.min(50, wordsDone)}/50 từ`,
    },
    {
      id: 'durable-20',
      titleVi: 'Trí Nhớ Dài Hạn',
      descVi: '20 thẻ đạt độ bền FSRS-5 từ 14 ngày trở lên',
      earned: durableCount >= 20,
      progressLabel: `${Math.min(20, durableCount)}/20 thẻ`,
    },
    {
      id: 'polyglot-2',
      titleVi: 'Khám Phá Đa Ngữ',
      descVi: 'Mở và học thật ít nhất 2 cuốn sách trong Tủ Sách Mộc Thư',
      earned: totalLanguagesStarted >= 2,
      progressLabel: `${Math.min(2, totalLanguagesStarted)}/2 cuốn`,
    },
  ];
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStudyStreak(activeDates: readonly string[], now = new Date()): number {
  if (!activeDates.length) return 0;
  const set = new Set(activeDates);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = getLocalDateKey(cursor);
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(getLocalDateKey(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function recordStudyDay(
  snap: ProgressSnapshot,
  addLessonCount: number,
  now = new Date(),
): { activeDates: string[]; todayDate: string; todayLessons: number } {
  const today = getLocalDateKey(now);
  const dates = new Set(snap.activeDates ?? []);
  dates.add(today);
  const todayLessons = (snap.todayDate === today ? snap.todayLessons : 0) + addLessonCount;
  return {
    activeDates: [...dates].sort().slice(-365),
    todayDate: today,
    todayLessons,
  };
}

const BASE_STORAGE_KEY = 'linhthu-worldtree-progress-v1';
const CJK_RE = /[\u4e00-\u9fff]/g;

let activeProfileNamespace = 'default';

export function setActiveProgressProfileId(profileId: string): void {
  activeProfileNamespace = profileId && profileId !== 'default' ? profileId : 'default';
}

export function getActiveProgressProfileId(): string {
  return activeProfileNamespace;
}

export function storageKeyForLang(lang: LangId = 'zh', profileId = activeProfileNamespace): string {
  const prefix = profileId && profileId !== 'default' ? `${BASE_STORAGE_KEY}:p:${profileId}` : BASE_STORAGE_KEY;
  return lang === 'zh' ? prefix : `${prefix}:${lang}`;
}

export function cleanShortGloss(raw: string | undefined, maxLen = 48): string {
  if (!raw) return '';
  const parts = String(raw)
    .split(/[;,]/)
    .map((p) => p.replace(/^\([^)]{2,60}\)\s*/g, '').replace(/\s*\([^)]{24,}\)$/g, '').trim())
    .filter(Boolean);
  const first = parts[0] || String(raw).trim();
  return first.length > maxLen ? `${first.slice(0, maxLen - 1).trim()}…` : first;
}

export function extractCjk(s: string): string[] {
  return String(s || '').match(CJK_RE) ?? [];
}

/**
 * Language-agnostic compositional component extractor:
 * - Uses explicit `atom.parts` when defined (Korean, Thai, German, French, English, Aussie, Japanese)
 * - Falls back to CJK character extraction for Chinese / Japanese Kanji compounds
 */
export function getAtomComponents(atomId: string, corpus: CompiledCorpus): string[] {
  const atom = corpus.atoms[atomId];
  if (atom?.parts && atom.parts.length > 0) {
    return atom.parts.filter((p) => Boolean(corpus.atoms[p]));
  }
  const lang = corpus.lang ?? 'zh';
  if (lang === 'zh' || lang === 'ja') {
    return extractCjk(atomId);
  }
  return [];
}

export function loadProgress(lang: LangId = 'zh'): ProgressSnapshot {
  try {
    const raw = localStorage.getItem(storageKeyForLang(lang));
    if (raw) {
      const p = JSON.parse(raw) as Partial<ProgressSnapshot>;
      return {
        verifiedAtoms: Array.isArray(p.verifiedAtoms) ? p.verifiedAtoms : [],
        provisionalAtoms: Array.isArray(p.provisionalAtoms) ? p.provisionalAtoms : [],
        demotedAtoms: Array.isArray(p.demotedAtoms) ? p.demotedAtoms : [],
        bookmarkedAtoms: Array.isArray(p.bookmarkedAtoms) ? p.bookmarkedAtoms : [],
        completedLessonIds: Array.isArray(p.completedLessonIds) ? p.completedLessonIds : [],
        blitzRings: Array.isArray(p.blitzRings) ? p.blitzRings : [],
        fsrsDueByAtom: p.fsrsDueByAtom && typeof p.fsrsDueByAtom === 'object' ? p.fsrsDueByAtom : {},
        fsrsCardsByAtom: p.fsrsCardsByAtom && typeof p.fsrsCardsByAtom === 'object' ? p.fsrsCardsByAtom : {},
        confusionPairs: p.confusionPairs && typeof p.confusionPairs === 'object' ? p.confusionPairs : {},
        xp: typeof p.xp === 'number' ? p.xp : 0,
        activeDates: Array.isArray(p.activeDates) ? p.activeDates : [],
        todayDate: typeof p.todayDate === 'string' ? p.todayDate : getLocalDateKey(),
        todayLessons: typeof p.todayLessons === 'number' ? p.todayLessons : 0,
        todayCompletedIds: Array.isArray(p.todayCompletedIds) ? p.todayCompletedIds : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    verifiedAtoms: [],
    provisionalAtoms: [],
    demotedAtoms: [],
    bookmarkedAtoms: [],
    completedLessonIds: [],
    blitzRings: [],
    fsrsDueByAtom: {},
    fsrsCardsByAtom: {},
    confusionPairs: {},
    xp: 0,
    activeDates: [],
    todayDate: getLocalDateKey(),
    todayLessons: 0,
    todayCompletedIds: [],
  };
}

export function saveProgress(snap: ProgressSnapshot, lang: LangId = 'zh'): void {
  try {
    localStorage.setItem(storageKeyForLang(lang), JSON.stringify(snap));
  } catch {
    // ignore quota
  }
}

export function getSavedProgressSummaryByLang(): Record<LangId, { lessons: number; xp: number; due: number }> {
  const nowMs = Date.now();
  const out = {} as Record<LangId, { lessons: number; xp: number; due: number }>;
  for (const id of ALL_LANG_IDS) {
    const p = loadProgress(id);
    let due = 0;
    for (const iso of Object.values(p.fsrsDueByAtom)) {
      if (Date.parse(iso) <= nowMs) due++;
    }
    out[id] = { lessons: p.completedLessonIds.length, xp: p.xp, due };
  }
  return out;
}

export function completeLesson(
  snap: ProgressSnapshot,
  lesson: CompiledLesson,
  lang: LangId = 'zh',
): ProgressSnapshot {
  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  const completed = new Set(snap.completedLessonIds);
  const alreadyCompleted = completed.has(lesson.id);
  const dueMap = { ...snap.fsrsDueByAtom };
  const cardsMap: Record<string, SerializedFsrsCard> = { ...(snap.fsrsCardsByAtom ?? {}) };
  const now = new Date();

  completed.add(lesson.id);
  for (const id of lesson.w) {
    verified.add(id);
    provisional.delete(id);
    demoted.delete(id);
    const { card } = reviewCardFsrs5(cardsMap[id], 'good', dueMap[id], now);
    cardsMap[id] = card;
    dueMap[id] = card.due;
  }

  const dayMeta = recordStudyDay(snap, alreadyCompleted ? 0 : 1, now);
  const prevTodayIds = snap.todayDate === dayMeta.todayDate ? (snap.todayCompletedIds ?? []) : [];
  const alreadyReplayedToday = prevTodayIds.includes(lesson.id);
  const xpAward = !alreadyCompleted ? 30 : alreadyReplayedToday ? 0 : 10;
  const nextTodayIds = alreadyReplayedToday ? prevTodayIds : [...prevTodayIds, lesson.id];

  const next: ProgressSnapshot = {
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
    bookmarkedAtoms: snap.bookmarkedAtoms ?? [],
    completedLessonIds: [...completed],
    blitzRings: snap.blitzRings,
    fsrsDueByAtom: dueMap,
    fsrsCardsByAtom: cardsMap,
    confusionPairs: snap.confusionPairs ?? {},
    xp: snap.xp + xpAward,
    todayCompletedIds: nextTodayIds,
    ...dayMeta,
  };
  saveProgress(next, lang);
  return next;
}

export function applyRingBlitzPass(
  snap: ProgressSnapshot,
  corpus: CompiledCorpus,
  ring: WorldRing,
  verifiedProbeIds: readonly string[],
  lang: LangId = 'zh',
): ProgressSnapshot {
  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  const blitzRings = new Set(snap.blitzRings);

  for (const id of verifiedProbeIds) {
    verified.add(id);
    provisional.delete(id);
    demoted.delete(id);
  }
  for (const l of corpus.lessons) {
    if (l.t === 1 && l.r === ring) {
      for (const id of l.w) {
        if (!verified.has(id)) provisional.add(id);
      }
    }
  }
  blitzRings.add(ring);
  const next: ProgressSnapshot = {
    ...snap,
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
    blitzRings: [...blitzRings],
    xp: snap.xp + 60,
  };
  saveProgress(next, lang);
  return next;
}

export function demoteAtom(snap: ProgressSnapshot, atomId: string, lang: LangId = 'zh'): ProgressSnapshot {
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  provisional.delete(atomId);
  demoted.add(atomId);
  const next: ProgressSnapshot = {
    ...snap,
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
  };
  saveProgress(next, lang);
  return next;
}

export function promoteAtom(snap: ProgressSnapshot, atomId: string, lang: LangId = 'zh'): ProgressSnapshot {
  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  provisional.delete(atomId);
  demoted.delete(atomId);
  verified.add(atomId);
  const next: ProgressSnapshot = {
    ...snap,
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
  };
  saveProgress(next, lang);
  return next;
}

export function reviewAtomFsrs(
  snap: ProgressSnapshot,
  atomId: string,
  grade: ReviewGrade,
  lang: LangId = 'zh',
): { next: ProgressSnapshot; nextDueIso: string; intervalDays: number; intervalLabelVi: string; stability: number } {
  const now = new Date();
  const prevCards = snap.fsrsCardsByAtom ?? {};
  const { card, intervalDays, intervalLabelVi } = reviewCardFsrs5(
    prevCards[atomId],
    grade,
    snap.fsrsDueByAtom[atomId],
    now,
  );
  const nextDueIso = card.due;

  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);

  if (grade === 'again') {
    demoted.add(atomId);
    provisional.delete(atomId);
  } else {
    verified.add(atomId);
    provisional.delete(atomId);
    demoted.delete(atomId);
  }

  const dayMeta = recordStudyDay(snap, 0, now);
  const next: ProgressSnapshot = {
    ...snap,
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
    fsrsDueByAtom: {
      ...snap.fsrsDueByAtom,
      [atomId]: nextDueIso,
    },
    fsrsCardsByAtom: {
      ...prevCards,
      [atomId]: card,
    },
    xp: snap.xp + (grade === 'again' ? 2 : 8),
    ...dayMeta,
  };
  saveProgress(next, lang);
  return { next, nextDueIso, intervalDays, intervalLabelVi, stability: card.stability };
}

export function recordConfusionPair(
  snap: ProgressSnapshot,
  expectedId: string,
  wrongPickedId: string,
  lang: LangId = 'zh',
): ProgressSnapshot {
  if (!expectedId || !wrongPickedId || expectedId === wrongPickedId) return snap;
  const prev = snap.confusionPairs ?? {};
  const row = { ...(prev[expectedId] ?? {}) };
  row[wrongPickedId] = (row[wrongPickedId] ?? 0) + 1;
  const next: ProgressSnapshot = {
    ...snap,
    confusionPairs: {
      ...prev,
      [expectedId]: row,
    },
  };
  saveProgress(next, lang);
  return next;
}

export function toggleBookmarkAtom(
  snap: ProgressSnapshot,
  atomId: string,
  lang: LangId = 'zh',
): { next: ProgressSnapshot; saved: boolean } {
  const set = new Set(snap.bookmarkedAtoms ?? []);
  const saved = !set.has(atomId);
  if (saved) set.add(atomId);
  else set.delete(atomId);
  const next: ProgressSnapshot = { ...snap, bookmarkedAtoms: [...set] };
  saveProgress(next, lang);
  return { next, saved };
}

export function resetProgress(lang: LangId = 'zh'): ProgressSnapshot {
  const fresh: ProgressSnapshot = {
    verifiedAtoms: [],
    provisionalAtoms: [],
    demotedAtoms: [],
    bookmarkedAtoms: [],
    completedLessonIds: [],
    blitzRings: [],
    fsrsDueByAtom: {},
    fsrsCardsByAtom: {},
    confusionPairs: {},
    xp: 0,
    activeDates: [],
    todayDate: getLocalDateKey(),
    todayLessons: 0,
  };
  saveProgress(fresh, lang);
  return fresh;
}

export function resetAllLanguagesProgress(): void {
  for (const id of ALL_LANG_IDS) {
    resetProgress(id);
  }
}

export interface EvaluatedTreeState {
  statusByLesson: Map<string, LessonVisualStatus>;
  lockReasonByLesson: Map<string, string>;
  nextActiveLesson: CompiledLesson | null;
  tierDone: Record<WorldTier, number>;
  tierTotal: Record<WorldTier, number>;
  overallProgress01: number;
  dueCount: number;
}

export function evaluateLessons(
  corpus: CompiledCorpus,
  snap: ProgressSnapshot,
  mode: LockMode,
): EvaluatedTreeState {
  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  const completed = new Set(snap.completedLessonIds);
  const nowMs = Date.now();

  const isAtomOk = (id: string) => !demoted.has(id) && (verified.has(id) || provisional.has(id));
  const isLessonDone = (l: CompiledLesson) => {
    if (l.w.some((id) => demoted.has(id))) return false;
    if (completed.has(l.id)) return true;
    return l.w.length > 0 && l.w.every(isAtomOk);
  };

  const ordered =
    mode === 'full-tree'
      ? [...corpus.lessons].sort((a, b) => a.t - b.t || a.r - b.r || a.tu - b.tu)
      : corpus.lessons;

  const doneMap = new Map<string, boolean>();
  const tierDone: Record<WorldTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const tierTotal: Record<WorldTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const firstUndone = new Map<string, CompiledLesson>();

  for (const l of ordered) {
    tierTotal[l.t]++;
    const d = isLessonDone(l);
    doneMap.set(l.id, d);
    if (d) tierDone[l.t]++;
    else {
      const gk = mode === 'ring-wave' ? `r${l.r}:t${l.t}` : `all:t${l.t}`;
      if (!firstUndone.has(gk)) firstUndone.set(gk, l);
    }
  }

  const statusByLesson = new Map<string, LessonVisualStatus>();
  const lockReasonByLesson = new Map<string, string>();
  let nextActiveLesson: CompiledLesson | null = null;
  let upcomingBudget = 5;

  for (const l of ordered) {
    const done = doneMap.get(l.id) ?? false;
    let lockReason = '';

    if (!done) {
      if (mode === 'ring-wave') {
        for (let pr = 1; pr < l.r && !lockReason; pr++) {
          for (const pt of [1, 2, 3, 4] as const) {
            const blk = firstUndone.get(`r${pr}:t${pt}`);
            if (blk) {
              lockReason = `Hoàn tất Vòng ${pr} · Tầng ${pt} (${blk.w.slice(0, 3).join(' · ')}) trước khi mở Vòng ${l.r}.`;
              break;
            }
          }
        }
        if (!lockReason && l.t > 1) {
          for (let pt = 1; pt < l.t; pt++) {
            const blk = firstUndone.get(`r${l.r}:t${pt}`);
            if (blk) {
              lockReason = `Khóa cấu thành Vòng ${l.r}: học xong 100% Tầng ${pt} mới mở Tầng ${l.t}.`;
              break;
            }
          }
        }
      } else if (l.t > 1) {
        for (let pt = 1; pt < l.t; pt++) {
          const blk = firstUndone.get(`all:t${pt}`);
          if (blk) {
            lockReason = `Khóa Toàn Kho: hoàn tất 100% Tầng ${pt} mới mở khóa Tầng ${l.t}.`;
            break;
          }
        }
      }
      if (!lockReason && l.t >= 2) {
        for (const w of l.w) {
          const bad = getAtomComponents(w, corpus).find((c) => demoted.has(c));
          if (bad) {
            lockReason = `Gốc「${bad}」chưa qua kiểm chứng — cần ôn lại ở Tầng 1 trước.`;
            break;
          }
        }
      }
    }

    if (lockReason) lockReasonByLesson.set(l.id, lockReason);

    if (done) {
      const hasDue = l.w.some((id) => snap.fsrsDueByAtom[id] && Date.parse(snap.fsrsDueByAtom[id]) <= nowMs);
      const isProv = l.w.some((id) => provisional.has(id) && !verified.has(id));
      statusByLesson.set(l.id, hasDue ? 'due' : isProv ? 'provisional' : 'verified');
    } else if (lockReason) {
      statusByLesson.set(l.id, 'locked');
    } else if (!nextActiveLesson) {
      nextActiveLesson = l;
      statusByLesson.set(l.id, 'active');
    } else if (upcomingBudget > 0) {
      upcomingBudget--;
      statusByLesson.set(l.id, 'upcoming');
    } else {
      statusByLesson.set(l.id, 'locked');
    }
  }

  let dueCount = 0;
  for (const iso of Object.values(snap.fsrsDueByAtom)) {
    if (Date.parse(iso) <= nowMs) dueCount++;
  }
  const totalDone = tierDone[1] + tierDone[2] + tierDone[3] + tierDone[4];
  const overallProgress01 = corpus.lessons.length ? totalDone / corpus.lessons.length : 0;

  return {
    statusByLesson,
    lockReasonByLesson,
    nextActiveLesson,
    tierDone,
    tierTotal,
    overallProgress01,
    dueCount,
  };
}

export interface QuizQuestion {
  atomId: string;
  atom: CompiledAtom;
  kind: 'hz-to-vi' | 'vi-to-hz' | 'listen-to-hz' | 'context-cloze' | 'compose-word';
  scaffold: 'guided' | 'recall';
  options: { label: string; sub?: string; meaning?: string; value: string; correct: boolean }[];
  clozeSentence?: { maskedZh: string; maskedPinyin?: string; fullPinyin?: string; vi: string; fullZh: string; audio?: string };
  composeTiles?: { id: string; char: string; hint: string; meaning?: string }[];
  composeExpectedParts?: string[];
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const out = [...arr];
  let s = hashSeed(seedStr) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildZeroLeakQuiz(
  corpus: CompiledCorpus,
  lesson: CompiledLesson,
  opts?: { ageGroup?: 'kid' | 'teen' | 'adult'; confusionPairs?: Record<string, Record<string, number>> },
): QuizQuestion[] {
  const maxChoices = opts?.ageGroup === 'kid' ? 3 : 4;
  const confusionMatrix = opts?.confusionPairs ?? {};
  const priorIds: string[] = [];
  const priorT1Chars: string[] = [];
  for (const l of corpus.lessons) {
    if (l.u <= lesson.u && l.t === lesson.t) priorIds.push(...l.w);
    if (l.u <= lesson.u && l.t === 1) priorT1Chars.push(...l.w);
    if (l.u >= lesson.u) break;
  }
  const pool = [...new Set([...lesson.w, ...priorIds.slice(-60).reverse()])];
  const learnedSinglePool = [...new Set(priorT1Chars.slice(-48).reverse())];
  const guidedRound: QuizQuestion[] = [];
  const recallRound: QuizQuestion[] = [];

  lesson.w.forEach((id, idx) => {
    const atom = corpus.atoms[id];
    if (!atom) return;
    const shortV = cleanShortGloss(atom.v);

    // Rank distractors: prioritize confused minimal pairs, then closest length to prevent length-bias answer leakage
    const confusedRow = confusionMatrix[id] ?? {};
    const rankCandidates = (cands: string[], byMeaning: boolean) =>
      [...cands]
        .filter((cid) => cid !== id && Boolean(corpus.atoms[cid]))
        .sort((a, b) => {
          const ca = confusedRow[a] ?? 0;
          const cb = confusedRow[b] ?? 0;
          if (ca !== cb) return cb - ca;
          const lenTarget = byMeaning ? shortV.length : id.length;
          const la = byMeaning ? cleanShortGloss(corpus.atoms[a].v).length : a.length;
          const lb = byMeaning ? cleanShortGloss(corpus.atoms[b].v).length : b.length;
          return Math.abs(la - lenTarget) - Math.abs(lb - lenTarget);
        });

    const makeTargetOptions = (salt: string) => {
      const optionsList: { label: string; sub?: string; meaning?: string; value: string; correct: boolean }[] = [
        { label: id, sub: atom.p, meaning: shortV, value: id, correct: true },
      ];
      for (const cid of rankCandidates(pool, false)) {
        if (optionsList.length >= maxChoices) break;
        const ca = corpus.atoms[cid];
        optionsList.push({
          label: cid,
          sub: ca?.p || '',
          meaning: cleanShortGloss(ca?.v),
          value: cid,
          correct: false,
        });
      }
      return deterministicShuffle(optionsList, `${lesson.id}:${salt}:${idx}:${id}`);
    };

    // Round 1 (Guided)
    if (idx === 2 && lesson.w.length >= 3) {
      guidedRound.push({
        atomId: id,
        atom,
        kind: 'listen-to-hz',
        scaffold: 'guided',
        options: makeTargetOptions('listen'),
      });
    } else {
      const seenV = new Set<string>([shortV.toLowerCase()]);
      const opts1: { label: string; value: string; correct: boolean }[] = [
        { label: shortV, value: id, correct: true },
      ];
      for (const cid of rankCandidates(pool, true)) {
        if (opts1.length >= maxChoices) break;
        const ca = corpus.atoms[cid];
        if (!ca) continue;
        const cv = cleanShortGloss(ca.v);
        if (!cv || seenV.has(cv.toLowerCase())) continue;
        seenV.add(cv.toLowerCase());
        opts1.push({ label: cv, value: cid, correct: false });
      }
      guidedRound.push({
        atomId: id,
        atom,
        kind: 'hz-to-vi',
        scaffold: 'guided',
        options: deterministicShuffle(opts1, `${lesson.id}:hz:${idx}:${id}`),
      });
    }

    // Round 2 (Active Recall: Compositional Tile Builder / Context Cloze / Direct Recall)
    const parts = getAtomComponents(id, corpus);
    if (idx === 0 && lesson.t >= 2 && parts.length >= 2 && parts.length <= 4) {
      const rawTiles: { id: string; char: string; hint: string; meaning?: string }[] = parts.map((ch, ci) => ({
        id: `t-${ci}-${ch}`,
        char: ch,
        hint: corpus.atoms[ch]?.p || '',
        meaning: corpus.atoms[ch]?.v.split(/[;,]/)[0].trim() || '',
      }));
      const usedSet = new Set(parts);
      const distractorTarget = Math.min(6, parts.length + 2);
      for (const dch of learnedSinglePool) {
        if (rawTiles.length >= distractorTarget) break;
        if (usedSet.has(dch) || !corpus.atoms[dch]) continue;
        usedSet.add(dch);
        rawTiles.push({
          id: `d-${rawTiles.length}-${dch}`,
          char: dch,
          hint: corpus.atoms[dch].p,
          meaning: corpus.atoms[dch].v.split(/[;,]/)[0].trim(),
        });
      }
      recallRound.push({
        atomId: id,
        atom,
        kind: 'compose-word',
        scaffold: 'recall',
        options: makeTargetOptions('compose-fallback'),
        composeTiles: deterministicShuffle(rawTiles, `${lesson.id}:tiles:${id}`),
        composeExpectedParts: parts,
      });
    } else if (
      idx === 1 &&
      atom.ex &&
      atom.ex[0] &&
      atom.ex[0].toLowerCase().includes(id.toLowerCase()) &&
      atom.ex[0].length > id.length + 2
    ) {
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const maskedZh = atom.ex[0].replace(new RegExp(escaped, 'i'), '〔 ＿＿ 〕');
      const fullPinyin = atom.ex[1] || '';
      let maskedPinyin = '';
      if (fullPinyin && atom.p) {
        const stripAcc = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const targetPyTokens = atom.p.trim().split(/\s+/).filter(Boolean);
        const firstTargetBase = stripAcc(targetPyTokens[0] || '');
        const tokens = fullPinyin.split(/(\s+)/);
        let didMask = false;
        const outToks = tokens.map((tok) => {
          if (didMask || !tok.trim()) return tok;
          const cleanTok = stripAcc(tok.replace(/[.,!?;:'"()（）]/g, ''));
          if (firstTargetBase && (cleanTok === firstTargetBase || (firstTargetBase.length >= 2 && cleanTok.startsWith(firstTargetBase) && cleanTok.length <= firstTargetBase.length + 1))) {
            didMask = true;
            return tok.replace(/[A-Za-zÀ-ỹāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+/, '〔 ___ 〕');
          }
          return tok;
        });
        maskedPinyin = didMask ? outToks.join('') : fullPinyin;
      }
      recallRound.push({
        atomId: id,
        atom,
        kind: 'context-cloze',
        scaffold: 'recall',
        options: makeTargetOptions('cloze'),
        clozeSentence: {
          maskedZh,
          maskedPinyin,
          fullPinyin,
          vi: atom.ex[2] || '',
          fullZh: atom.ex[0],
          audio: atom.ex[3] || '',
        },
      });
    } else {
      recallRound.push({
        atomId: id,
        atom,
        kind: 'vi-to-hz',
        scaffold: 'recall',
        options: makeTargetOptions('vi'),
      });
    }
  });

  return [...guidedRound, ...recallRound];
}

export interface BlitzItem {
  atomId: string;
  atom: CompiledAtom;
  options: { label: string; correct: boolean }[];
}

export function buildBlitzProbe(corpus: CompiledCorpus, ring: WorldRing, count = 20): BlitzItem[] {
  const ringT1 = corpus.lessons.filter((l) => l.r === ring && l.t === 1).flatMap((l) => l.w);
  const allT1 = corpus.lessons.filter((l) => l.t === 1).flatMap((l) => l.w);
  const n = Math.min(count, ringT1.length);
  const items: BlitzItem[] = [];

  for (let k = 0; k < n; k++) {
    const id = ringT1[Math.floor((k * ringT1.length) / n)];
    const atom = corpus.atoms[id];
    if (!atom) continue;
    const correctGloss = atom.v.split(/[;,]/)[0].trim();
    const seen = new Set<string>([correctGloss.toLowerCase()]);
    const opts: { label: string; correct: boolean }[] = [{ label: correctGloss, correct: true }];
    const stride = Math.max(1, Math.floor(allT1.length / 29));
    for (let j = 0; j < allT1.length && opts.length < 6; j++) {
      const cid = allT1[(k * 19 + j * stride) % allT1.length];
      if (cid === id) continue;
      const ca = corpus.atoms[cid];
      if (!ca) continue;
      const g = ca.v.split(/[;,]/)[0].trim();
      if (!g || seen.has(g.toLowerCase())) continue;
      seen.add(g.toLowerCase());
      opts.push({ label: g, correct: false });
    }
    opts.sort((a, b) => a.label.localeCompare(b.label));
    items.push({ atomId: id, atom, options: opts });
  }
  return items;
}
