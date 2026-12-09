import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Grade } from 'ts-fsrs';
import type { CardFacet, ExampleSentence, ReviewRating } from '../types/curriculum';
import {
  getDb,
  type CurrencyLedger,
  type ProgressRecord,
  type SettingsFieldKey,
  type SettingsRecord,
  type SrsCardRecord,
} from './db';
import {
  getOrCreateDeviceId,
  PROGRESS_MUTATION_LOCK,
  recordIdbWriteFailure,
  safeStorageGetItem,
  safeStorageSetItem,
  withExclusiveLock,
} from './storageGuard';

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
  const nowIso = new Date().toISOString();
  const devId = getOrCreateDeviceId();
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
    updatedAt: nowIso,
    deviceId: devId,
    xpByDevice: {},
    dailyXpByDevice: {},
    weeklyXpByDevice: {},
    totalReviewsByDevice: {},
    gemsLedger: { initial: 50, earned: {}, spent: {} },
    gemsUpdatedAt: nowIso,
    freezesLedger: { initial: 1, earned: {}, spent: {} },
    freezesUpdatedAt: nowIso,
  };
}

function defaultSettings(): SettingsRecord {
  let savedTheme: 'light' | 'dark' = 'light';
  const storedTheme = safeStorageGetItem('yubao-lang-theme');
  if (storedTheme === 'dark') {
    savedTheme = 'dark';
  }
  const epoch = '1970-01-01T00:00:00.000Z';
  return {
    id: 'user',
    learnerName: 'Bạn mới',
    activeLang: 'zh',
    track: 'co-ban',
    onboardingDone: false,
    dailyGoalMinutes: 10,
    pinyinMode: 'all',
    theme: savedTheme,
    updatedAt: epoch,
    fieldUpdatedAt: {},
  };
}

async function safeDbPut<Store extends 'cards' | 'progress' | 'settings'>(
  db: Awaited<ReturnType<typeof getDb>>,
  store: Store,
  value: Store extends 'cards' ? SrsCardRecord : Store extends 'progress' ? ProgressRecord : SettingsRecord,
  context: string,
): Promise<boolean> {
  try {
    await db.put(store, value as never);
    return true;
  } catch (err) {
    recordIdbWriteFailure(store, context, err);
    return false;
  }
}

function cloneLedger(ledger: CurrencyLedger | undefined, fallbackBalance: number): CurrencyLedger {
  if (ledger && typeof ledger === 'object') {
    return {
      initial: Number.isFinite(ledger.initial) ? ledger.initial : fallbackBalance,
      earned: { ...(ledger.earned ?? {}) },
      spent: { ...(ledger.spent ?? {}) },
    };
  }
  return {
    initial: Math.max(0, Math.round(fallbackBalance)),
    earned: {},
    spent: {},
  };
}

function cloneCounter(map: Record<string, number> | undefined, fallbackVal: number, fallbackDev: string): Record<string, number> {
  if (map && typeof map === 'object' && Object.keys(map).length > 0) {
    return { ...map };
  }
  return fallbackVal > 0 ? { [fallbackDev]: fallbackVal } : {};
}

async function readOrInitProgressUnlocked(): Promise<{
  db: Awaited<ReturnType<typeof getDb>>;
  rec: ProgressRecord;
}> {
  const db = await getDb();
  let rec = await db.get('progress', 'main');
  if (!rec) {
    rec = defaultProgress();
    await safeDbPut(db, 'progress', rec, 'srsEngine:ensureProgress:init');
    return { db, rec };
  }
  const wk = currentWeekKey();
  if (rec.weeklyResetKey !== wk) {
    rec = { ...rec, weeklyXp: 0, weeklyXpByDevice: {}, weeklyResetKey: wk };
    await safeDbPut(db, 'progress', rec, 'srsEngine:ensureProgress:weeklyReset');
  }
  return { db, rec };
}

async function readOrInitSettingsUnlocked(): Promise<{
  db: Awaited<ReturnType<typeof getDb>>;
  rec: SettingsRecord;
}> {
  const db = await getDb();
  let rec = await db.get('settings', 'user');
  if (!rec) {
    rec = defaultSettings();
    await safeDbPut(db, 'settings', rec, 'srsEngine:ensureSettings:init');
  }
  return { db, rec };
}

export async function ensureProgress(): Promise<ProgressRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { rec } = await readOrInitProgressUnlocked();
    return rec;
  });
}

export async function ensureSettings(): Promise<SettingsRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { rec } = await readOrInitSettingsUnlocked();
    return rec;
  });
}

const TRACKED_SETTINGS_FIELDS: SettingsFieldKey[] = [
  'learnerName',
  'activeLang',
  'track',
  'onboardingDone',
  'onboardingVersion',
  'reason',
  'startingLevel',
  'dailyGoalMinutes',
  'pinyinMode',
  'theme',
];

export async function saveSettings(
  patch: Partial<SettingsRecord>,
  opts?: { isNavigation?: boolean },
): Promise<SettingsRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitSettingsUnlocked();
    const nowIso = new Date().toISOString();
    const nextFieldUpdatedAt: Partial<Record<SettingsFieldKey, string>> = { ...(cur.fieldUpdatedAt ?? {}) };
    let changedNonNavField = false;

    for (const field of TRACKED_SETTINGS_FIELDS) {
      if (field in patch && patch[field] !== undefined && patch[field] !== cur[field]) {
        nextFieldUpdatedAt[field] = nowIso;
        if (!opts?.isNavigation || field !== 'activeLang') {
          changedNonNavField = true;
        }
      }
    }

    const next: SettingsRecord = {
      ...cur,
      ...patch,
      id: 'user',
      fieldUpdatedAt: nextFieldUpdatedAt,
      // Điều hướng chuyển tab ngôn ngữ KHÔNG dập mới mốc tổng `updatedAt` để tránh máy cũ đè cài đặt máy mới (DT2-057 H87/H90)
      updatedAt: changedNonNavField ? nowIso : cur.updatedAt,
    };
    await safeDbPut(db, 'settings', next, 'srsEngine:saveSettings');
    if (next.theme && next.theme !== cur.theme) {
      safeStorageSetItem('yubao-lang-theme', next.theme, 'srsEngine:saveSettings:theme');
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next.theme;
    }
    return next;
  });
}

export function getTodayXp(p: ProgressRecord): number {
  return p.dailyXpDate === todayIsoDate() ? p.dailyXp : 0;
}

export function getGems(p: ProgressRecord): number {
  return Math.max(0, Math.round(p.gems ?? 0));
}

export async function earnGems(amount: number): Promise<ProgressRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const add = Math.max(0, Math.round(amount));
    const devId = getOrCreateDeviceId();
    const nowIso = new Date().toISOString();
    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    if (add > 0) {
      gemsLedger.earned[devId] = (gemsLedger.earned[devId] ?? 0) + add;
    }
    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      gems: Math.max(0, cur.gems + add),
      gemsLedger,
      gemsUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:earnGems');
    return next;
  });
}

export async function spendGems(amount: number): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const cost = Math.max(0, Math.round(amount));
    if (cur.gems < cost) {
      return { ok: false, error: `Cần ${cost} Ngọc (bạn hiện có ${cur.gems} Ngọc).` };
    }
    const devId = getOrCreateDeviceId();
    const nowIso = new Date().toISOString();
    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    if (cost > 0) {
      gemsLedger.spent[devId] = (gemsLedger.spent[devId] ?? 0) + cost;
    }
    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      gems: cur.gems - cost,
      gemsLedger,
      gemsUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:spendGems');
    return { ok: true, progress: next };
  });
}

export async function buyStreakFreezeWithGems(): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    if (cur.freezesLeft >= MAX_STREAK_FREEZES) {
      return { ok: false, error: `Bạn đã có tối đa ${MAX_STREAK_FREEZES} lượt Bảo vệ chuỗi.` };
    }
    if (cur.gems < STREAK_FREEZE_GEM_PRICE) {
      return { ok: false, error: `Cần ${STREAK_FREEZE_GEM_PRICE} Ngọc để mua (bạn hiện có ${cur.gems} Ngọc).` };
    }
    const devId = getOrCreateDeviceId();
    const nowIso = new Date().toISOString();
    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    gemsLedger.spent[devId] = (gemsLedger.spent[devId] ?? 0) + STREAK_FREEZE_GEM_PRICE;
    const freezesLedger = cloneLedger(cur.freezesLedger, cur.freezesLeft);
    freezesLedger.earned[devId] = (freezesLedger.earned[devId] ?? 0) + 1;

    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      gems: cur.gems - STREAK_FREEZE_GEM_PRICE,
      gemsLedger,
      gemsUpdatedAt: nowIso,
      freezesLeft: cur.freezesLeft + 1,
      freezesLedger,
      freezesUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:buyStreakFreezeWithGems');
    return { ok: true, progress: next };
  });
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
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const today = todayIsoDate();
    const wk = currentWeekKey();
    const devId = getOrCreateDeviceId();
    const nowIso = new Date().toISOString();
    const xpAdd = Math.max(0, Math.round(opts.xpEarned));
    const gemsAdd = Math.max(0, Math.round(opts.gemsEarned ?? Math.max(5, Math.round(xpAdd / 4))));
    const activeDates = cur.activeDates.includes(today) ? cur.activeDates : [...cur.activeDates, today];
    const streak = Math.max(1, computeStreak(activeDates, cur.frozenDates));
    const completedLessons =
      opts.completedLessonId && !cur.completedLessons.includes(opts.completedLessonId)
        ? [...cur.completedLessons, opts.completedLessonId]
        : cur.completedLessons;

    const xpByDevice = cloneCounter(cur.xpByDevice, cur.xp, cur.deviceId ?? devId);
    xpByDevice[devId] = (xpByDevice[devId] ?? 0) + xpAdd;

    const sameWeek = cur.weeklyResetKey === wk;
    const weeklyXpByDevice = sameWeek
      ? cloneCounter(cur.weeklyXpByDevice, cur.weeklyXp, cur.deviceId ?? devId)
      : {};
    weeklyXpByDevice[devId] = (weeklyXpByDevice[devId] ?? 0) + xpAdd;

    const sameDay = cur.dailyXpDate === today;
    const dailyXpByDevice = sameDay
      ? cloneCounter(cur.dailyXpByDevice, cur.dailyXp, cur.deviceId ?? devId)
      : {};
    dailyXpByDevice[devId] = (dailyXpByDevice[devId] ?? 0) + xpAdd;

    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    if (gemsAdd > 0) {
      gemsLedger.earned[devId] = (gemsLedger.earned[devId] ?? 0) + gemsAdd;
    }

    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      xp: cur.xp + xpAdd,
      xpByDevice,
      weeklyXp: (sameWeek ? cur.weeklyXp : 0) + xpAdd,
      weeklyXpByDevice,
      weeklyResetKey: wk,
      gems: cur.gems + gemsAdd,
      gemsLedger,
      gemsUpdatedAt: nowIso,
      dailyXp: (sameDay ? cur.dailyXp : 0) + xpAdd,
      dailyXpByDevice,
      dailyXpDate: today,
      activeDates,
      streak,
      bestStreak: Math.max(cur.bestStreak, streak),
      completedLessons,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:recordStudyActivity');
    return next;
  });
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
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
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
    await safeDbPut(db, 'cards', rec, 'srsEngine:addCardToSrs');
    return rec;
  });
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
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const now = new Date();
    const nowIso = now.toISOString();
    const devId = getOrCreateDeviceId();
    const res = scheduler.repeat(rec.card, now)[RATING_MAP[rating]];
    const next: SrsCardRecord = {
      ...rec,
      card: res.card,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'cards', next, 'srsEngine:reviewCard:card');
    const totalReviewsByDevice = cloneCounter(cur.totalReviewsByDevice, cur.totalReviews, cur.deviceId ?? devId);
    totalReviewsByDevice[devId] = (totalReviewsByDevice[devId] ?? 0) + 1;
    await safeDbPut(
      db,
      'progress',
      {
        ...cur,
        deviceId: devId,
        totalReviews: cur.totalReviews + 1,
        totalReviewsByDevice,
        updatedAt: nowIso,
      },
      'srsEngine:reviewCard:progress',
    );
    return next;
  });
}

/** Bản đọc không khóa dùng nội bộ trong vùng găng `PROGRESS_MUTATION_LOCK` (ví dụ `authService.ts`). */
export async function readProgressAndSettingsUnlocked(): Promise<{
  progress: ProgressRecord;
  settings: SettingsRecord;
  cards: SrsCardRecord[];
}> {
  const { db, rec: progress } = await readOrInitProgressUnlocked();
  const { rec: settings } = await readOrInitSettingsUnlocked();
  const cards = await db.getAll('cards');
  return { progress, settings, cards };
}

export function filterDueCards(cards: SrsCardRecord[], mode: 'due' | 'weak' | 'all'): SrsCardRecord[] {
  const now = Date.now();
  if (mode === 'all') return cards;
  if (mode === 'weak') {
    return cards.filter((c) => c.card.lapses > 0 || c.card.state === State.Relearning || c.card.difficulty >= 6.5);
  }
  return cards.filter((c) => new Date(c.card.due).getTime() <= now);
}
