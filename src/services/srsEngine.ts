import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Grade } from 'ts-fsrs';
import type { CardFacet, ExampleSentence, ReviewRating } from '../types/curriculum';
import { getDb, type ProgressRecord, type SettingsRecord, type SrsCardRecord } from './db';

export const MAX_STREAK_FREEZES = 2;
export const STREAK_FREEZE_GEM_PRICE = 150;
export const HEART_REFILL_GEM_PRICE = 50;

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, maximum_interval: 365 }));

export function todayIsoDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function currentWeekKey(): string {
  const d = new Date();
  const day = d.getDay() || 7;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day + 1);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
}

function defaultProgress(): ProgressRecord {
  const today = todayIsoDate();
  return {
    id: 'main',
    xp: 0,
    weeklyXp: 0,
    weeklyResetKey: currentWeekKey(),
    gems: 50,
    streak: 0,
    bestStreak: 0,
    freezesLeft: 1,
    dailyXp: 0,
    dailyXpDate: today,
    activeDates: [],
    frozenDates: [],
    completedLessons: [],
    totalReviews: 0,
    updatedAt: new Date().toISOString(),
  };
}

function defaultSettings(): SettingsRecord {
  let savedTheme: 'light' | 'dark' = 'light';
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('yubao-lang-theme') === 'dark') {
      savedTheme = 'dark';
    }
  } catch {
    // ignore
  }
  return {
    id: 'user',
    learnerName: 'Bạn mới',
    activeLang: 'zh',
    track: 'co-ban',
    onboardingDone: false,
    dailyGoalMinutes: 10,
    pinyinMode: 'all',
    theme: savedTheme,
    updatedAt: new Date().toISOString(),
  };
}

export async function ensureProgress(): Promise<ProgressRecord> {
  const db = await getDb();
  let rec = await db.get('progress', 'main');
  if (!rec) {
    rec = defaultProgress();
    await db.put('progress', rec);
    return rec;
  }
  const wk = currentWeekKey();
  if (rec.weeklyResetKey !== wk) {
    rec = { ...rec, weeklyXp: 0, weeklyResetKey: wk };
    await db.put('progress', rec);
  }
  return rec;
}

export async function ensureSettings(): Promise<SettingsRecord> {
  const db = await getDb();
  let rec = await db.get('settings', 'user');
  if (!rec) {
    rec = defaultSettings();
    await db.put('settings', rec);
  }
  return rec;
}

export async function saveSettings(patch: Partial<SettingsRecord>): Promise<SettingsRecord> {
  const db = await getDb();
  const cur = await ensureSettings();
  const next: SettingsRecord = {
    ...cur,
    ...patch,
    id: 'user',
    updatedAt: new Date().toISOString(),
  };
  await db.put('settings', next);
  try {
    if (typeof localStorage !== 'undefined' && next.theme) {
      localStorage.setItem('yubao-lang-theme', next.theme);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next.theme;
    }
  } catch {
    // ignore
  }
  return next;
}

export function getTodayXp(p: ProgressRecord): number {
  return p.dailyXpDate === todayIsoDate() ? p.dailyXp : 0;
}

export function getGems(p: ProgressRecord): number {
  return Math.max(0, Math.round(p.gems ?? 0));
}

export async function earnGems(amount: number): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const next: ProgressRecord = {
    ...cur,
    gems: Math.max(0, cur.gems + Math.max(0, Math.round(amount))),
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

export async function spendGems(amount: number): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  const db = await getDb();
  const cur = await ensureProgress();
  const cost = Math.max(0, Math.round(amount));
  if (cur.gems < cost) {
    return { ok: false, error: `Cần ${cost} Ngọc (bạn hiện có ${cur.gems} Ngọc).` };
  }
  const next: ProgressRecord = {
    ...cur,
    gems: cur.gems - cost,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return { ok: true, progress: next };
}

export async function buyStreakFreezeWithGems(): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (cur.freezesLeft >= MAX_STREAK_FREEZES) {
    return { ok: false, error: `Bạn đã có tối đa ${MAX_STREAK_FREEZES} lá chắn Đóng băng chuỗi.` };
  }
  if (cur.gems < STREAK_FREEZE_GEM_PRICE) {
    return { ok: false, error: `Cần ${STREAK_FREEZE_GEM_PRICE} Ngọc để mua (bạn hiện có ${cur.gems} Ngọc).` };
  }
  const next: ProgressRecord = {
    ...cur,
    gems: cur.gems - STREAK_FREEZE_GEM_PRICE,
    freezesLeft: cur.freezesLeft + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return { ok: true, progress: next };
}

function computeStreak(activeDates: string[], frozenDates: string[]): number {
  const set = new Set([...activeDates, ...frozenDates]);
  const today = new Date();
  let count = 0;
  for (let i = 0; i < 400; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (set.has(key)) {
      count += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return count;
}

export async function recordStudyActivity(opts: {
  xpEarned: number;
  gemsEarned?: number;
  completedLessonId?: string;
  writingCorrectAdd?: number;
  skill?: string;
}): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const today = todayIsoDate();
  const wk = currentWeekKey();
  const xpAdd = Math.max(0, Math.round(opts.xpEarned));
  const gemsAdd = opts.gemsEarned ?? Math.max(5, Math.round(xpAdd / 4));
  const activeDates = cur.activeDates.includes(today) ? cur.activeDates : [...cur.activeDates, today];
  const streak = Math.max(1, computeStreak(activeDates, cur.frozenDates));
  const completedLessons =
    opts.completedLessonId && !cur.completedLessons.includes(opts.completedLessonId)
      ? [...cur.completedLessons, opts.completedLessonId]
      : cur.completedLessons;

  const next: ProgressRecord = {
    ...cur,
    xp: cur.xp + xpAdd,
    weeklyXp: (cur.weeklyResetKey === wk ? cur.weeklyXp : 0) + xpAdd,
    weeklyResetKey: wk,
    gems: cur.gems + gemsAdd,
    dailyXp: (cur.dailyXpDate === today ? cur.dailyXp : 0) + xpAdd,
    dailyXpDate: today,
    activeDates,
    streak,
    bestStreak: Math.max(cur.bestStreak, streak),
    completedLessons,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

// =========================================================================
// FSRS FLASHCARD ENGINE
// =========================================================================
export async function addCardToSrs(input: {
  itemId: string;
  facet: CardFacet;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  example?: ExampleSentence;
  audio?: string;
  tags?: string[];
}): Promise<SrsCardRecord> {
  const db = await getDb();
  const key = `${input.itemId}:${input.facet}`;
  const existing = await db.get('cards', key);
  if (existing) return existing;
  const now = new Date();
  const rec: SrsCardRecord = {
    key,
    itemId: input.itemId,
    facet: input.facet,
    hanzi: input.hanzi,
    pinyin: input.pinyin,
    meaningVi: input.meaningVi,
    example: input.example,
    audio: input.audio,
    tags: input.tags ?? [],
    card: createEmptyCard(now),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  await db.put('cards', rec);
  return rec;
}

export async function getAllCards(): Promise<SrsCardRecord[]> {
  const db = await getDb();
  return db.getAll('cards');
}

const RATING_MAP: Record<ReviewRating, Grade> = {
  Again: Rating.Again,
  Hard: Rating.Hard,
  Good: Rating.Good,
  Easy: Rating.Easy,
};

export function previewIntervals(rec: SrsCardRecord): Record<ReviewRating, string> {
  const now = new Date();
  const out = scheduler.repeat(rec.card, now);
  const fmt = (days: number) => {
    if (days < 1) return '< 1 ngày';
    if (days < 30) return `${Math.round(days)} ngày`;
    return `${Math.round(days / 30)} tháng`;
  };
  return {
    Again: fmt(out[Rating.Again].card.scheduled_days),
    Hard: fmt(out[Rating.Hard].card.scheduled_days),
    Good: fmt(out[Rating.Good].card.scheduled_days),
    Easy: fmt(out[Rating.Easy].card.scheduled_days),
  };
}

export async function reviewCard(rec: SrsCardRecord, rating: ReviewRating): Promise<SrsCardRecord> {
  const db = await getDb();
  const now = new Date();
  const res = scheduler.repeat(rec.card, now)[RATING_MAP[rating]];
  const next: SrsCardRecord = {
    ...rec,
    card: res.card,
    updatedAt: now.toISOString(),
  };
  await db.put('cards', next);
  const cur = await ensureProgress();
  await db.put('progress', { ...cur, totalReviews: cur.totalReviews + 1, updatedAt: now.toISOString() });
  return next;
}

export function filterDueCards(cards: SrsCardRecord[], mode: 'due' | 'weak' | 'all'): SrsCardRecord[] {
  const now = Date.now();
  if (mode === 'all') return cards;
  if (mode === 'weak') {
    return cards.filter((c) => c.card.lapses > 0 || c.card.state === State.Relearning || c.card.difficulty >= 6.5);
  }
  return cards.filter((c) => new Date(c.card.due).getTime() <= now);
}
