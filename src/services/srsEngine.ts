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
import { resolveSafeTrackForSettings } from './ageBandPolicy';
import { activateXpBoost } from './mistakeBank';
import {
  getOrCreateDeviceId,
  PROGRESS_MUTATION_LOCK,
  recordIdbWriteFailure,
  safeStorageGetItem,
  safeStorageSetItem,
  withExclusiveLock,
} from './storageGuard';
import {
  getTrustedIsoDate,
  getTrustedNowDate,
  getTrustedNowIso,
  getTrustedNowMs,
  getTrustedWeekKey,
  isPlausibleActivityDate,
  shiftIsoDate,
} from './trustedClock';

export const MAX_STREAK_FREEZES = 2;
export const STREAK_FREEZE_GEM_PRICE = 150;
export const HEART_REFILL_GEM_PRICE = 50;
export const XP_BOOST_GEM_PRICE = 80;
export const PRACTICE_PASS_GEM_PRICE = 60;

/**
 * Bảng tham số kinh tế & chống farm công khai (DT2-066, DT2-071).
 * Mục tiêu cân bằng tuần cho người học thật: tỷ lệ tiêu/thu Ngọc (sink/source) trong biên 35%–85%.
 */
export const ECONOMY_CONFIG = {
  dailyActivityXpCap: 600,
  dailyActivityGemsCap: 35,
  dailyReviewXpCap: 120,
  dailyRecoverHeartRewardCap: 2,
  recoverHeartMaxXp: 10,
  dailyExamRewardCap: 2,
  defaultGemPerXpDivisor: 10,
  streakFreezePrice: STREAK_FREEZE_GEM_PRICE,
  heartRefillPrice: HEART_REFILL_GEM_PRICE,
  xpBoostPrice: XP_BOOST_GEM_PRICE,
  practicePassPrice: PRACTICE_PASS_GEM_PRICE,
  targetWeeklySinkSourceRatioMin: 0.35,
  targetWeeklySinkSourceRatioMax: 0.85,
} as const;

export type StudyActivitySource =
  | 'lesson'
  | 'review'
  | 'exam'
  | 'match'
  | 'radio'
  | 'story'
  | 'lab'
  | 'foundation'
  | 'placement'
  | 'recover-heart'
  | 'legendary'
  | 'components';

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, maximum_interval: 365 }));

export function todayIsoDate(): string {
  return getTrustedIsoDate();
}

export function currentWeekKey(): string {
  return getTrustedWeekKey();
}

function defaultProgress(): ProgressRecord {
  const today = todayIsoDate();
  const nowIso = getTrustedNowIso();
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
    dailyActivityDate: today,
    dailyActivityCounts: {},
    dailyActivityXpEarned: 0,
    dailyActivityGemsEarned: 0,
    dailyReviewXpEarned: 0,
    dailyRecoverHeartCount: 0,
    dailyExamRewardCount: 0,
    claimedOneTimeRewards: [],
    purchasedPasses: [],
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
  // Chỉ reset XP tuần khi bước sang tuần MỚI hơn (wk > rec.weeklyResetKey), KHÔNG reset khi đồng hồ lùi (DT2-070)
  if (rec.weeklyResetKey && wk > rec.weeklyResetKey) {
    rec = { ...rec, weeklyXp: 0, weeklyXpByDevice: {}, weeklyResetKey: wk };
    await safeDbPut(db, 'progress', rec, 'srsEngine:ensureProgress:weeklyReset');
  } else if (!rec.weeklyResetKey) {
    rec = { ...rec, weeklyResetKey: wk };
    await safeDbPut(db, 'progress', rec, 'srsEngine:ensureProgress:weeklyInit');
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
  'ageBand',
  'sessionLimitMinutes',
  'lockedTracks',
  'voiceCloudAllowed',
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
    const nowIso = getTrustedNowIso();
    const nextFieldUpdatedAt: Partial<Record<SettingsFieldKey, string>> = { ...(cur.fieldUpdatedAt ?? {}) };
    let changedNonNavField = false;

    for (const field of TRACKED_SETTINGS_FIELDS) {
      const hasField = field in patch;
      if (!hasField) continue;
      const prevVal = cur[field];
      const nextVal = patch[field];
      const changed =
        Array.isArray(prevVal) || Array.isArray(nextVal)
          ? JSON.stringify(prevVal ?? null) !== JSON.stringify(nextVal ?? null)
          : nextVal !== prevVal;
      if (changed && (nextVal !== undefined || field === 'sessionLimitMinutes' || field === 'lockedTracks')) {
        nextFieldUpdatedAt[field] = nowIso;
        if (!opts?.isNavigation || field !== 'activeLang') {
          changedNonNavField = true;
        }
      }
    }

    const mergedRaw: SettingsRecord = {
      ...cur,
      ...patch,
      id: 'user',
      fieldUpdatedAt: nextFieldUpdatedAt,
      // Điều hướng chuyển tab ngôn ngữ KHÔNG dập mới mốc tổng `updatedAt` để tránh máy cũ đè cài đặt máy mới (DT2-057 H87/H90)
      updatedAt: changedNonNavField ? nowIso : cur.updatedAt,
    };
    const safeTrack = resolveSafeTrackForSettings(mergedRaw.track, mergedRaw);
    const next: SettingsRecord =
      safeTrack !== mergedRaw.track
        ? {
            ...mergedRaw,
            track: safeTrack,
            fieldUpdatedAt: { ...nextFieldUpdatedAt, track: nowIso },
            updatedAt: nowIso,
          }
        : mergedRaw;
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
  const today = todayIsoDate();
  if (!p.dailyXpDate) return 0;
  return p.dailyXpDate >= today ? p.dailyXp : 0;
}

export function getGems(p: ProgressRecord): number {
  return Math.max(0, Math.round(p.gems ?? 0));
}

export async function earnGems(amount: number): Promise<ProgressRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const add = Math.max(0, Math.round(amount));
    const devId = getOrCreateDeviceId();
    const nowIso = getTrustedNowIso();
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
    const nowIso = getTrustedNowIso();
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
    const nowIso = getTrustedNowIso();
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

/** Sink lặp lại chuẩn chung 3 ngôn ngữ ZH/EN/JA: nạp đầy Tim học tập bằng 50 Ngọc (DT2-071). */
export async function buyHeartRefillWithGems(): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  return spendGems(HEART_REFILL_GEM_PRICE);
}

/** Sink lặp lại theo ngày: mua gói XP Boost ×2 (15 phút) bằng 80 Ngọc, tối đa 1 lần/ngày (DT2-071). */
export async function buyXpBoostWithGems(minutes = 15): Promise<{
  ok: boolean;
  error?: string;
  progress?: ProgressRecord;
  boostUntil?: string;
}> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const today = todayIsoDate();
    if (cur.lastBoostShopDate === today) {
      return { ok: false, error: 'Bạn đã mua gói XP Boost ×2 hôm nay rồi — quay lại vào ngày mai nhé.' };
    }
    if (cur.gems < XP_BOOST_GEM_PRICE) {
      return { ok: false, error: `Cần ${XP_BOOST_GEM_PRICE} Ngọc để mua XP Boost (bạn hiện có ${cur.gems} Ngọc).` };
    }
    const devId = getOrCreateDeviceId();
    const nowIso = getTrustedNowIso();
    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    gemsLedger.spent[devId] = (gemsLedger.spent[devId] ?? 0) + XP_BOOST_GEM_PRICE;

    const boostUntil = activateXpBoost(minutes, { source: 'shop' });
    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      gems: cur.gems - XP_BOOST_GEM_PRICE,
      gemsLedger,
      gemsUpdatedAt: nowIso,
      lastBoostShopDate: today,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:buyXpBoostWithGems');
    return { ok: true, progress: next, boostUntil };
  });
}

/**
 * Sink lặp lại theo tuần/gói: mua thẻ luyện chuyên sâu, đề thi thử mở rộng hoặc huy hiệu thực hành bằng Ngọc (DT2-071).
 * `passId` nên gắn theo tuần hoặc bộ đề (vd `weekly-drill:2026-12-07`, `mock-pack:zh:2026-12-07`) để vừa chống trừ trùng
 * vừa hỗ trợ tiêu thụ lặp lại mỗi tuần.
 */
export async function buyPracticePassWithGems(
  passId: string,
  price = PRACTICE_PASS_GEM_PRICE,
): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const cleanId = passId.trim().slice(0, 64);
    if (!cleanId) return { ok: false, error: 'Mã gói thực hành không hợp lệ.' };
    const cost = Math.max(10, Math.round(price));
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const owned = cur.purchasedPasses ?? [];
    if (owned.includes(cleanId)) {
      return { ok: false, error: 'Bạn đã sở hữu gói thực hành này rồi.' };
    }
    if (cur.gems < cost) {
      return { ok: false, error: `Cần ${cost} Ngọc để mở gói này (bạn hiện có ${cur.gems} Ngọc).` };
    }
    const devId = getOrCreateDeviceId();
    const nowIso = getTrustedNowIso();
    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    gemsLedger.spent[devId] = (gemsLedger.spent[devId] ?? 0) + cost;

    const next: ProgressRecord = {
      ...cur,
      deviceId: devId,
      gems: cur.gems - cost,
      gemsLedger,
      gemsUpdatedAt: nowIso,
      purchasedPasses: [...owned, cleanId].slice(-120),
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'progress', next, 'srsEngine:buyPracticePassWithGems');
    return { ok: true, progress: next };
  });
}

export function computeStreak(activeDates: string[], frozenDates: string[]): number {
  const today = todayIsoDate();
  const set = new Set([...activeDates, ...frozenDates].filter((d) => isPlausibleActivityDate(d)));
  if (set.size === 0) return 0;
  let count = 0;
  for (let i = 0; i < 400; i++) {
    const key = shiftIsoDate(today, -i);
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
  /** Khóa định danh bài/hoạt động để chống farm lặp vô hạn cùng 1 bài trong ngày (DT2-066). */
  activityKey?: string;
  /** Phân loại nguồn hoạt động để áp trần riêng & chính sách Ngọc (DT2-066, DT2-071). */
  source?: StudyActivitySource;
  writingCorrectAdd?: number;
  skill?: string;
}): Promise<ProgressRecord> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const today = todayIsoDate();
    const wk = currentWeekKey();
    const devId = getOrCreateDeviceId();
    const nowIso = getTrustedNowIso();

    const sameActivityDay = cur.dailyActivityDate === today;
    const dailyActivityCounts: Record<string, number> = sameActivityDay ? { ...(cur.dailyActivityCounts ?? {}) } : {};
    let dailyActivityXpEarned = sameActivityDay ? (cur.dailyActivityXpEarned ?? 0) : 0;
    let dailyActivityGemsEarned = sameActivityDay ? (cur.dailyActivityGemsEarned ?? 0) : 0;
    let dailyReviewXpEarned = sameActivityDay ? (cur.dailyReviewXpEarned ?? 0) : 0;
    let dailyRecoverHeartCount = sameActivityDay ? (cur.dailyRecoverHeartCount ?? 0) : 0;
    let dailyExamRewardCount = sameActivityDay ? (cur.dailyExamRewardCount ?? 0) : 0;
    const claimedOneTimeRewards = [...(cur.claimedOneTimeRewards ?? [])];

    const source = opts.source;
    const activityKey = (opts.activityKey ?? opts.completedLessonId)?.trim().slice(0, 80);

    let xpAdd = Math.max(0, Math.round(opts.xpEarned));
    const explicitGems = opts.gemsEarned !== undefined ? Math.max(0, Math.round(opts.gemsEarned)) : undefined;
    let allowGems = true;

    // 1. Placement test: thưởng duy nhất 1 lần/ngôn ngữ, không trả Ngọc (DT2-066 H72)
    if (source === 'placement') {
      const oneTimeKey = activityKey || 'placement:default';
      allowGems = false;
      if (claimedOneTimeRewards.includes(oneTimeKey) || xpAdd <= 0) {
        xpAdd = 0;
      } else {
        claimedOneTimeRewards.push(oneTimeKey);
      }
    }

    // 2. Hồi Tim miễn phí: TUYỆT ĐỐI 0 Ngọc, XP tối đa 10 và tối đa 2 lần/ngày (DT2-071 H65, DT2-066 H163)
    if (source === 'recover-heart') {
      allowGems = false;
      if (dailyRecoverHeartCount >= ECONOMY_CONFIG.dailyRecoverHeartRewardCap) {
        xpAdd = 0;
      } else {
        xpAdd = Math.min(xpAdd, ECONOMY_CONFIG.recoverHeartMaxXp);
        if (xpAdd > 0) dailyRecoverHeartCount += 1;
      }
    }

    // 3. Thi thử: tối đa 2 lượt nhận thưởng/ngày; nộp bài 0 điểm -> 0 XP, 0 Ngọc (DT2-066 H59)
    if (source === 'exam') {
      if (xpAdd <= 0 || dailyExamRewardCount >= ECONOMY_CONFIG.dailyExamRewardCap) {
        xpAdd = 0;
        allowGems = false;
      } else {
        dailyExamRewardCount += 1;
      }
    }

    // 4. Chống farm lặp cùng 1 activityKey trong ngày (lần 1 = 100%, lần 2 = 25% XP & 0 Ngọc, lần 3+ = 0 XP & 0 Ngọc)
    if (activityKey && source !== 'placement' && source !== 'recover-heart') {
      const prevCount = dailyActivityCounts[activityKey] ?? 0;
      if (prevCount === 1) {
        xpAdd = Math.round(xpAdd * 0.25);
        allowGems = false;
      } else if (prevCount >= 2) {
        xpAdd = 0;
        allowGems = false;
      }
      if (xpAdd > 0 || prevCount > 0) {
        dailyActivityCounts[activityKey] = prevCount + 1;
      }
    }

    // 5. Kênh ôn FSRS: áp trần XP ngày riêng (120 XP/ngày) để chặn kênh farm mạnh nhất H190
    if (source === 'review') {
      const remainingReviewXp = Math.max(0, ECONOMY_CONFIG.dailyReviewXpCap - dailyReviewXpEarned);
      xpAdd = Math.min(xpAdd, remainingReviewXp);
      if (xpAdd <= 0) allowGems = false;
    }

    // 6. Trần XP tổng ngày từ hoạt động học (600 XP/ngày — không ảnh hưởng người học bình thường 2–10 bài/ngày)
    const remainingDailyXp = Math.max(0, ECONOMY_CONFIG.dailyActivityXpCap - dailyActivityXpEarned);
    xpAdd = Math.min(xpAdd, remainingDailyXp);
    if (source === 'review' && xpAdd > 0) {
      dailyReviewXpEarned += xpAdd;
    }

    // 7. Công thức Ngọc tái cân bằng + trần Ngọc ngày (DT2-071): không tặng sàn +5 Ngọc khi 0 XP!
    let gemsAdd = 0;
    if (allowGems) {
      const rawGems =
        explicitGems !== undefined
          ? explicitGems
          : xpAdd > 0
            ? Math.floor(xpAdd / ECONOMY_CONFIG.defaultGemPerXpDivisor)
            : 0;
      const remainingDailyGems = Math.max(0, ECONOMY_CONFIG.dailyActivityGemsCap - dailyActivityGemsEarned);
      gemsAdd = Math.min(rawGems, remainingDailyGems);
    }

    dailyActivityXpEarned += xpAdd;
    dailyActivityGemsEarned += gemsAdd;

    const activeDates = cur.activeDates.includes(today) ? cur.activeDates : [...cur.activeDates, today];
    const streak = Math.max(1, computeStreak(activeDates, cur.frozenDates));
    const completedLessons =
      opts.completedLessonId && !cur.completedLessons.includes(opts.completedLessonId)
        ? [...cur.completedLessons, opts.completedLessonId]
        : cur.completedLessons;

    const xpByDevice = cloneCounter(cur.xpByDevice, cur.xp, cur.deviceId ?? devId);
    xpByDevice[devId] = (xpByDevice[devId] ?? 0) + xpAdd;

    const effectiveWeekKey = cur.weeklyResetKey && cur.weeklyResetKey > wk ? cur.weeklyResetKey : wk;
    const sameWeek = cur.weeklyResetKey === effectiveWeekKey;
    const weeklyXpByDevice = sameWeek
      ? cloneCounter(cur.weeklyXpByDevice, cur.weeklyXp, cur.deviceId ?? devId)
      : {};
    weeklyXpByDevice[devId] = (weeklyXpByDevice[devId] ?? 0) + xpAdd;

    const effectiveDailyDate = cur.dailyXpDate && cur.dailyXpDate > today ? cur.dailyXpDate : today;
    const sameDay = cur.dailyXpDate === effectiveDailyDate;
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
      weeklyResetKey: effectiveWeekKey,
      gems: cur.gems + gemsAdd,
      gemsLedger,
      gemsUpdatedAt: gemsAdd > 0 ? nowIso : cur.gemsUpdatedAt,
      dailyXp: (sameDay ? cur.dailyXp : 0) + xpAdd,
      dailyXpByDevice,
      dailyXpDate: effectiveDailyDate,
      activeDates,
      streak,
      bestStreak: Math.max(cur.bestStreak, streak),
      completedLessons,
      dailyActivityDate: today,
      dailyActivityCounts,
      dailyActivityXpEarned,
      dailyActivityGemsEarned,
      dailyReviewXpEarned,
      dailyRecoverHeartCount,
      dailyExamRewardCount,
      claimedOneTimeRewards,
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
    const now = getTrustedNowDate();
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
  const now = getTrustedNowDate();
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
    const now = getTrustedNowDate();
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

/**
 * Ôn 1 thẻ FSRS và ghi XP ngay lập tức theo từng thẻ (DT2-068):
 * - Thoát giữa chừng sau 5/10 thẻ -> giữ nguyên XP của 5 thẻ đã ghi DB (không mất trắng!).
 * - Đổi bộ lọc giữa phiên -> không bao giờ trả trùng XP của queue trước (mỗi thẻ chỉ thưởng theo `review-card:${key}`).
 * - Chỉ thưởng XP cho thẻ thực sự đến hạn theo đồng hồ tin cậy (chống farm tab 'all' — DT2-066 H190).
 */
export async function reviewCardAndAward(
  rec: SrsCardRecord,
  rating: ReviewRating,
  xpPerDueCard = 6,
): Promise<{ card: SrsCardRecord; wasDue: boolean; xpAwarded: number; gemsAwarded: number }> {
  const wasDue = new Date(rec.card.due).getTime() <= getTrustedNowMs();
  const before = await ensureProgress();
  const updated = await reviewCard(rec, rating);
  if (!wasDue || xpPerDueCard <= 0) {
    return { card: updated, wasDue, xpAwarded: 0, gemsAwarded: 0 };
  }
  const after = await recordStudyActivity({
    xpEarned: xpPerDueCard,
    source: 'review',
    activityKey: `review-card:${rec.key}`,
  });
  return {
    card: updated,
    wasDue: true,
    xpAwarded: Math.max(0, after.xp - before.xp),
    gemsAwarded: Math.max(0, getGems(after) - getGems(before)),
  };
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
  const now = getTrustedNowMs();
  if (mode === 'all') return cards;
  if (mode === 'weak') {
    return cards.filter((c) => c.card.lapses > 0 || c.card.state === State.Relearning || c.card.difficulty >= 6.5);
  }
  return cards.filter((c) => new Date(c.card.due).getTime() <= now);
}
