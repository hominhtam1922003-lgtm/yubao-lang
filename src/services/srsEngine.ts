import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Grade } from 'ts-fsrs';
import { isFeatureEnabled } from '../config/featureFlags';
import { claimLearningEventId } from './learningEventIdempotency';
import type { CardFacet, ExampleSentence, ReviewRating } from '../types/curriculum';
import {
  getDb,
  invalidateDbReadCache,
  type ActiveLanguage,
  type CurrencyLedger,
  type FsrsReviewLogRecord,
  type ProgressRecord,
  type SettingsFieldKey,
  type SettingsRecord,
  type SrsCardRecord,
} from './db';
import {
  DEFAULT_FSRS5_WEIGHTS,
  FSRS_OPTIMIZER_GATE,
  getFsrsTelemetrySummary,
  isValidFsrsWeightVector,
  optimizeFsrsParameters,
  type FsrsCalibrationReport,
  type FsrsTelemetrySummary,
} from './fsrsOptimizer';
import { resolveEffectiveAgeBand, resolveSafeTrackForSettings } from './ageBandPolicy';
import { setActiveAntiGuessingAgeBand } from './antiGuessingGuard';
import { recordDailyQuestProgress } from './langProgressStore';
import { clearAnonymousTelemetryOutbox, resolveAnonymousContentTelemetryOptIn } from './weaknessProfile';
import type { DistractorRelationTag } from './distractorDiagnostics';
import { activateXpBoost, getXpBoostMultiplier, syncMistakeViewWithFsrs } from './mistakeBank';
import { resolveLangMistake } from './langProgressStore';
import {
  checkQuotaAndPurgeMediaCaches,
  emitProgressMutated,
  getActiveAccountScope,
  getOrCreateDeviceId,
  isQuotaExceededError,
  PROGRESS_MUTATION_LOCK,
  recordIdbWriteFailure,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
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

/**
 * Một nguồn hằng số duy nhất cho tham số giữ trí nhớ FSRS (YL-050):
 * - Từ vựng / mục lõi (`core`): `request_retention = 0.90`
 * - Từ bổ trợ / mở rộng (`supplemental`): `request_retention = 0.85`
 * Mọi bộ lập lịch ôn tập trong ứng dụng (Review, Duo recap, Phòng Sửa Lỗi Sai) đều đọc từ hằng số này.
 */
export const FSRS_RETENTION_CONFIG = {
  coreRequestRetention: 0.9,
  supplementalRequestRetention: 0.85,
  maximumIntervalDays: 365,
} as const;

let coreScheduler = fsrs(
  generatorParameters({
    request_retention: FSRS_RETENTION_CONFIG.coreRequestRetention,
    enable_fuzz: true,
    maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
  }),
);

let supplementalScheduler = fsrs(
  generatorParameters({
    request_retention: FSRS_RETENTION_CONFIG.supplementalRequestRetention,
    enable_fuzz: true,
    maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
  }),
);

let activeFsrsWeightsApplied: readonly number[] = DEFAULT_FSRS5_WEIGHTS;
let hydratedFsrsWeightsScope: string | null = null;
const FSRS_OPT_NEXT_ELIGIBLE_KEY = 'yubao-fsrs-opt-next-eligible-v1';

/** Áp dụng bộ trọng số FSRS-5 đã qua kiểm định holdout (tối ưu chủ động 12/19 trọng số trên vector 19 tham số; truyền `null` để về mặc định — YL-155). */
export function applyOptimizedFsrsWeights(weights: readonly number[] | null): boolean {
  if (weights === null) {
    coreScheduler = fsrs(
      generatorParameters({
        request_retention: FSRS_RETENTION_CONFIG.coreRequestRetention,
        enable_fuzz: true,
        maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
      }),
    );
    supplementalScheduler = fsrs(
      generatorParameters({
        request_retention: FSRS_RETENTION_CONFIG.supplementalRequestRetention,
        enable_fuzz: true,
        maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
      }),
    );
    activeFsrsWeightsApplied = DEFAULT_FSRS5_WEIGHTS;
    return true;
  }
  if (!isValidFsrsWeightVector(weights)) return false;
  const copy = [...weights];
  coreScheduler = fsrs(
    generatorParameters({
      request_retention: FSRS_RETENTION_CONFIG.coreRequestRetention,
      enable_fuzz: true,
      maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
      w: copy,
    }),
  );
  supplementalScheduler = fsrs(
    generatorParameters({
      request_retention: FSRS_RETENTION_CONFIG.supplementalRequestRetention,
      enable_fuzz: true,
      maximum_interval: FSRS_RETENTION_CONFIG.maximumIntervalDays,
      w: copy,
    }),
  );
  activeFsrsWeightsApplied = copy;
  return true;
}

/** Đọc bộ trọng số FSRS đang áp dụng trong runtime scheduler (dùng cho chẩn đoán & test khởi động lại — YL-155). */
export function getActiveFsrsWeightsForDiagnostics(): readonly number[] {
  return activeFsrsWeightsApplied;
}

export function resetFsrsRuntimeHydrationForTests(): void {
  hydratedFsrsWeightsScope = null;
  applyOptimizedFsrsWeights(null);
}

export function getCardRetentionTier(rec: Pick<SrsCardRecord, 'tags'>): 'core' | 'supplemental' {
  return rec.tags?.includes('supplemental') ? 'supplemental' : 'core';
}

function resolveSchedulerForCard(rec: Pick<SrsCardRecord, 'tags'>) {
  return getCardRetentionTier(rec) === 'supplemental' ? supplementalScheduler : coreScheduler;
}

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

export async function safeDbPut<Store extends 'cards' | 'progress' | 'settings' | 'fsrsReviewLog'>(
  db: Awaited<ReturnType<typeof getDb>>,
  store: Store,
  value: Store extends 'cards'
    ? SrsCardRecord
    : Store extends 'progress'
      ? ProgressRecord
      : Store extends 'fsrsReviewLog'
        ? FsrsReviewLogRecord
        : SettingsRecord,
  context: string,
): Promise<boolean> {
  try {
    await db.put(store, value as never);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      // YL-084: Tự động xả toàn bộ cache media tái tải được (audio/strokes) rồi thử ghi lại đúng 1 lần (không vòng lặp vô hạn)
      await checkQuotaAndPurgeMediaCaches({ threshold: 0 }).catch(() => {});
      try {
        await db.put(store, value as never);
        return true;
      } catch (retryErr) {
        recordIdbWriteFailure(store, `${context}:afterMediaPurge`, retryErr);
        return false;
      }
    }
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
  invalidateDbReadCache('progress');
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
  invalidateDbReadCache('settings');
  const db = await getDb();
  let rec = await db.get('settings', 'user');
  if (!rec) {
    rec = defaultSettings();
    await safeDbPut(db, 'settings', rec, 'srsEngine:ensureSettings:init');
  }
  setActiveAntiGuessingAgeBand(resolveEffectiveAgeBand(rec));
  // YL-155: Tự động nạp lại trọng số FSRS đã tối ưu mỗi khi khởi động app hoặc chuyển tài khoản
  const scope = getActiveAccountScope();
  if (hydratedFsrsWeightsScope !== scope) {
    hydratedFsrsWeightsScope = scope;
    if (isValidFsrsWeightVector(rec.customFsrsWeights)) {
      applyOptimizedFsrsWeights(rec.customFsrsWeights);
    } else {
      applyOptimizedFsrsWeights(null);
    }
  }
  return { db, rec };
}

export async function ensureProgress(): Promise<ProgressRecord> {
  const db = await getDb();
  const existing = await db.get('progress', 'main');
  if (existing && existing.weeklyResetKey && !(currentWeekKey() > existing.weeklyResetKey)) {
    return existing;
  }
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { rec } = await readOrInitProgressUnlocked();
    return rec;
  });
}

export async function ensureSettings(): Promise<SettingsRecord> {
  const db = await getDb();
  const existing = await db.get('settings', 'user');
  if (existing) {
    setActiveAntiGuessingAgeBand(resolveEffectiveAgeBand(existing));
    const scope = getActiveAccountScope();
    if (hydratedFsrsWeightsScope !== scope) {
      hydratedFsrsWeightsScope = scope;
      if (isValidFsrsWeightVector(existing.customFsrsWeights)) {
        applyOptimizedFsrsWeights(existing.customFsrsWeights);
      } else {
        applyOptimizedFsrsWeights(null);
      }
    }
    return existing;
  }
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
  'privacyPolicyVersion',
  'privacyConsentAt',
  'anonymousContentTelemetryOptIn',
  'onboardingDone',
  'onboardingVersion',
  'reason',
  'learningGoal',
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
    invalidateDbReadCache('settings');
    const { db, rec: cur } = await readOrInitSettingsUnlocked();
    const nowIso = getTrustedNowIso();
    const nextFieldUpdatedAt: Partial<Record<SettingsFieldKey, string>> = { ...(cur.fieldUpdatedAt ?? {}) };
    let changedNonNavField = false;

    const effectivePatch: Partial<SettingsRecord> = { ...patch };
    // Khi đổi nhóm tuổi mà không truyền giới hạn phiên riêng -> đặt lại về mốc chuẩn theo nhóm tuổi mới (1 nguồn sự thật duy nhất)
    if (
      effectivePatch.ageBand !== undefined &&
      effectivePatch.ageBand !== cur.ageBand &&
      !('sessionLimitMinutes' in effectivePatch)
    ) {
      effectivePatch.sessionLimitMinutes = undefined;
    }

    for (const field of TRACKED_SETTINGS_FIELDS) {
      const hasField = field in effectivePatch;
      if (!hasField) continue;
      const prevVal = cur[field];
      const nextVal = effectivePatch[field];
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
      ...effectivePatch,
      id: 'user',
      fieldUpdatedAt: nextFieldUpdatedAt,
      // Điều hướng chuyển tab ngôn ngữ KHÔNG dập mới mốc tổng `updatedAt` để tránh máy cũ đè cài đặt máy mới (DT2-057 H87/H90)
      updatedAt: changedNonNavField ? nowIso : cur.updatedAt,
    };
    const safeTrack = resolveSafeTrackForSettings(mergedRaw.track, mergedRaw);
    const enforcedTelemetryOptIn =
      mergedRaw.anonymousContentTelemetryOptIn !== undefined
        ? resolveAnonymousContentTelemetryOptIn(mergedRaw, mergedRaw.anonymousContentTelemetryOptIn)
        : undefined;
    let next: SettingsRecord =
      safeTrack !== mergedRaw.track
        ? {
            ...mergedRaw,
            track: safeTrack,
            fieldUpdatedAt: { ...nextFieldUpdatedAt, track: nowIso },
            updatedAt: nowIso,
          }
        : mergedRaw;
    if (enforcedTelemetryOptIn !== next.anonymousContentTelemetryOptIn) {
      next = {
        ...next,
        anonymousContentTelemetryOptIn: enforcedTelemetryOptIn,
        fieldUpdatedAt: { ...(next.fieldUpdatedAt ?? nextFieldUpdatedAt), anonymousContentTelemetryOptIn: nowIso },
        updatedAt: nowIso,
      };
    }
    await safeDbPut(db, 'settings', next, 'srsEngine:saveSettings');
    if (!resolveAnonymousContentTelemetryOptIn(next, next.anonymousContentTelemetryOptIn)) {
      clearAnonymousTelemetryOutbox();
    }
    setActiveAntiGuessingAgeBand(resolveEffectiveAgeBand(next));
    if ('customFsrsWeights' in patch) {
      hydratedFsrsWeightsScope = getActiveAccountScope();
      if (isValidFsrsWeightVector(next.customFsrsWeights)) {
        applyOptimizedFsrsWeights(next.customFsrsWeights);
      } else {
        applyOptimizedFsrsWeights(null);
      }
    }
    if (next.theme && next.theme !== cur.theme) {
      safeStorageSetItem('yubao-lang-theme', next.theme, 'srsEngine:saveSettings:theme');
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next.theme;
    }
    if (changedNonNavField) {
      emitProgressMutated('srs:saveSettings');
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
    emitProgressMutated('srsEngine:earnGems');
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
    emitProgressMutated('srsEngine:spendGems');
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
    emitProgressMutated('srsEngine:buyStreakFreezeWithGems');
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
    emitProgressMutated('srsEngine:buyXpBoostWithGems');
    return { ok: true, progress: next, boostUntil };
  });
}

/** Thưởng thêm XP cho mỗi thẻ ôn đến hạn khi người học đang kích hoạt Gói Luyện Tuần (YL-011). */
export const WEEKLY_PASS_REVIEW_BONUS_XP = 3;

export interface WeeklyPracticePassStatus {
  state: 'active' | 'expired' | 'none';
  weekKey: string;
  expiryDateIso: string;
  lastExpiredWeekKey?: string;
  lastExpiredDateIso?: string;
}

/** Kiểm tra người học có đang sở hữu Gói Luyện Tuần cho tuần hiện tại hay không (`weekly-drill:YYYY-MM-DD`). */
export function hasActiveWeeklyPracticePass(
  progress: Pick<ProgressRecord, 'purchasedPasses'>,
  weekKey = currentWeekKey(),
): boolean {
  if (!isFeatureEnabled('weeklyPracticePass')) return false;
  return (progress.purchasedPasses ?? []).includes(`weekly-drill:${weekKey}`);
}

/** Trạng thái đầy đủ của Gói Luyện Tuần (đang mở / đã hết hạn tuần trước / chưa mua) kèm đúng ngày Chủ nhật hết hạn. */
export function getWeeklyPracticePassStatus(
  progress: Pick<ProgressRecord, 'purchasedPasses'>,
  weekKey = currentWeekKey(),
): WeeklyPracticePassStatus {
  const expiryDateIso = shiftIsoDate(weekKey, 6);
  const owned = progress.purchasedPasses ?? [];
  if (owned.includes(`weekly-drill:${weekKey}`)) {
    return { state: 'active', weekKey, expiryDateIso };
  }
  const pastWeeks = owned
    .map((id) => /^weekly-drill:(\d{4}-\d{2}-\d{2})$/.exec(id)?.[1] ?? '')
    .filter((wk) => wk.length === 10 && wk < weekKey)
    .sort();
  if (pastWeeks.length > 0) {
    const lastWk = pastWeeks[pastWeeks.length - 1];
    return {
      state: 'expired',
      weekKey,
      expiryDateIso,
      lastExpiredWeekKey: lastWk,
      lastExpiredDateIso: shiftIsoDate(lastWk, 6),
    };
  }
  return { state: 'none', weekKey, expiryDateIso };
}

/**
 * Sink lặp lại theo tuần/gói: mua Gói Luyện Tuần bằng Ngọc (DT2-071 / YL-011).
 * Khi đang kích hoạt trong tuần, mỗi thẻ ôn đến hạn được cộng thêm `+WEEKLY_PASS_REVIEW_BONUS_XP` (+50% XP ôn tập).
 */
export async function buyPracticePassWithGems(
  passId: string,
  price = PRACTICE_PASS_GEM_PRICE,
): Promise<{ ok: boolean; error?: string; progress?: ProgressRecord }> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const cleanId = passId.trim().slice(0, 64);
    if (!cleanId) return { ok: false, error: 'Mã gói thực hành không hợp lệ.' };
    const wkMatch = /^weekly-drill:(\d{4}-\d{2}-\d{2})$/.exec(cleanId);
    if (wkMatch && wkMatch[1] < currentWeekKey()) {
      return { ok: false, error: 'Gói Luyện Tuần của tuần cũ đã hết hạn — hãy mua gói cho tuần hiện tại.' };
    }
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
    emitProgressMutated('srsEngine:buyPracticePassWithGems');
    return { ok: true, progress: next };
  });
}

const STREAK_GRACE_WEEK_KEY = 'yubao-streak-grace-week-v1';
const RETENTION_CHECK_STORE_KEY = 'yubao-retention-check-v1';

/** Khoảng trì hoãn thực tối thiểu (10 phút theo đồng hồ tin cậy) trước khi thẻ vừa đạt được tính "đã thuộc" (YL-102). */
export const RETENTION_CHECK_MIN_DELAY_MS = 10 * 60_000;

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

export interface StreakCushionResult {
  frozenDates: string[];
  freezesLeft: number;
  freezesLedger: CurrencyLedger;
  freezesUpdatedAt?: string;
  appliedMode: 'none' | 'auto-freeze' | 'weekly-grace' | 'broken-preserved';
  cushionedDates: string[];
  freezesConsumed: number;
}

/**
 * Cơ chế đệm streak (YL-041 + DT2-060):
 * - Nếu người học lỡ 1..N ngày (N ≤ freezesLeft): tự động tiêu thụ freeze sẵn có để lấp ngày lỡ (`auto-freeze`).
 * - Nếu lỡ đúng 1 ngày nhưng `freezesLeft === 0`: tự động áp 1 lần ân hạn miễn phí mỗi tuần (`weekly-grace`) để 1 ngày nghỉ không phá gãy chuỗi.
 * - Nếu nghỉ dài vượt quá đệm (gãy streak): chuỗi bắt đầu lại từ 1 khi học lại, TUYỆT ĐỐI KHÔNG xóa XP, bestStreak, bài đã xong, thẻ FSRS hay Ngọc!
 */
export function applyStreakCushion(
  cur: ProgressRecord,
  today: string,
  devId: string,
  nowIso: string,
): StreakCushionResult {
  const freezesLedger = cloneLedger(cur.freezesLedger, cur.freezesLeft);
  const coveredPrior = [...cur.activeDates, ...cur.frozenDates]
    .filter((d) => isPlausibleActivityDate(d) && d < today)
    .sort();
  if (coveredPrior.length === 0) {
    return {
      frozenDates: [...cur.frozenDates],
      freezesLeft: cur.freezesLeft,
      freezesLedger,
      freezesUpdatedAt: cur.freezesUpdatedAt,
      appliedMode: 'none',
      cushionedDates: [],
      freezesConsumed: 0,
    };
  }
  const lastCovered = coveredPrior[coveredPrior.length - 1];
  const gapDays: string[] = [];
  for (let step = 1; step <= 7; step++) {
    const d = shiftIsoDate(lastCovered, step);
    if (d >= today) break;
    gapDays.push(d);
  }
  if (gapDays.length === 0) {
    return {
      frozenDates: [...cur.frozenDates],
      freezesLeft: cur.freezesLeft,
      freezesLedger,
      freezesUpdatedAt: cur.freezesUpdatedAt,
      appliedMode: 'none',
      cushionedDates: [],
      freezesConsumed: 0,
    };
  }

  // Nhánh 1 (DT2-060): Tự động tiêu thụ freeze hiện có nếu đủ phủ khoảng nghỉ (1..MAX_STREAK_FREEZES ngày)
  if (gapDays.length <= cur.freezesLeft && gapDays.length <= MAX_STREAK_FREEZES) {
    const nextFrozen = Array.from(new Set([...cur.frozenDates, ...gapDays])).sort();
    freezesLedger.spent[devId] = (freezesLedger.spent[devId] ?? 0) + gapDays.length;
    return {
      frozenDates: nextFrozen,
      freezesLeft: Math.max(0, cur.freezesLeft - gapDays.length),
      freezesLedger,
      freezesUpdatedAt: nowIso,
      appliedMode: 'auto-freeze',
      cushionedDates: gapDays,
      freezesConsumed: gapDays.length,
    };
  }

  // Nhánh 2 (YL-041): Ân hạn miễn phí 1 ngày/tuần khi lỡ đúng 1 ngày và đã hết freeze
  const wk = currentWeekKey();
  const usedGraceWeek = safeScopedGetItem(STREAK_GRACE_WEEK_KEY);
  if (gapDays.length === 1 && usedGraceWeek !== wk) {
    safeScopedSetItem(STREAK_GRACE_WEEK_KEY, wk, 'srsEngine:streakWeeklyGrace');
    const nextFrozen = Array.from(new Set([...cur.frozenDates, gapDays[0]])).sort();
    return {
      frozenDates: nextFrozen,
      freezesLeft: cur.freezesLeft,
      freezesLedger,
      freezesUpdatedAt: cur.freezesUpdatedAt,
      appliedMode: 'weekly-grace',
      cushionedDates: [gapDays[0]],
      freezesConsumed: 0,
    };
  }

  // Nhánh 3: Khoảng nghỉ dài hơn đệm -> gãy streak nhưng giữ nguyên 100% thành quả đã học
  return {
    frozenDates: [...cur.frozenDates],
    freezesLeft: cur.freezesLeft,
    freezesLedger,
    freezesUpdatedAt: cur.freezesUpdatedAt,
    appliedMode: 'broken-preserved',
    cushionedDates: [],
    freezesConsumed: 0,
  };
}

/** Tính nhịp học tuần (YL-041): đếm số ngày học/đệm trong 7 ngày của tuần hiện tại so với mục tiêu tuần (mặc định 4 ngày). */
export function computeWeeklyRhythm(
  activeDates: readonly string[],
  frozenDates: readonly string[] = [],
  goalDays = 4,
  refDate = todayIsoDate(),
): { weekKey: string; activeDaysInWeek: number; coveredDaysInWeek: number; goalDays: number; goalMet: boolean } {
  const safeGoal = Math.max(1, Math.min(7, Math.round(goalDays)));
  const activeSet = new Set(activeDates.filter((d) => isPlausibleActivityDate(d)));
  const coveredSet = new Set([...activeDates, ...frozenDates].filter((d) => isPlausibleActivityDate(d)));
  let activeDaysInWeek = 0;
  let coveredDaysInWeek = 0;
  for (let i = 0; i < 7; i++) {
    const key = shiftIsoDate(refDate, -i);
    if (activeSet.has(key)) activeDaysInWeek += 1;
    if (coveredSet.has(key)) coveredDaysInWeek += 1;
  }
  return {
    weekKey: currentWeekKey(),
    activeDaysInWeek,
    coveredDaysInWeek,
    goalDays: safeGoal,
    goalMet: coveredDaysInWeek >= safeGoal,
  };
}

export function resetStreakGraceForTests(): void {
  safeScopedRemoveItem(STREAK_GRACE_WEEK_KEY, 'srsEngine:resetStreakGrace');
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
    // YL-041 + DT2-060: Áp dụng cơ chế đệm streak (tự tiêu thụ freeze sẵn có hoặc ân hạn 1 ngày/tuần; gãy streak không xóa thành quả đã học)
    const cushion = applyStreakCushion(cur, today, devId, nowIso);
    const streak = Math.max(1, computeStreak(activeDates, cushion.frozenDates));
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
      frozenDates: cushion.frozenDates,
      freezesLeft: cushion.freezesLeft,
      freezesLedger: cushion.freezesLedger,
      freezesUpdatedAt: cushion.freezesUpdatedAt,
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
    if (xpAdd > 0) {
      recordDailyQuestProgress({ xp: xpAdd });
    }
    emitProgressMutated('srs:recordStudyActivity');
    return next;
  });
}

// =========================================================================
// FSRS FLASHCARD ENGINE
// =========================================================================
const PLACEHOLDER_MEANING_RE = /từ trong mạch truyện|chưa có nghĩa|chạm loa để nghe|placeholder|^\s*todo\s*$/i;

export function isPlaceholderMeaningVi(meaningVi?: string | null): boolean {
  const s = (meaningVi ?? '').trim();
  return !s || PLACEHOLDER_MEANING_RE.test(s);
}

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
  if (isPlaceholderMeaningVi(input.meaningVi)) {
    throw new Error(`Chặn lưu thẻ FSRS mang nghĩa giữ chỗ: "${input.meaningVi}" (${input.hanzi})`);
  }
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    const key = `${input.itemId}:${input.facet}`;
    const existing = await db.get('cards', key);
    if (existing) return existing;
    // Cụm I (53): Chống trùng 2 thẻ cùng từ & cùng ngôn ngữ (vd "hello" có 2 itemId khác nhau giữa kho unit & stage)
    const inferLang = (itemId: string, tags?: string[]): 'zh' | 'en' | 'ja' => {
      if (itemId.startsWith('en-') || tags?.some((t) => t === 'en' || t.startsWith('en-'))) return 'en';
      if (itemId.startsWith('ja-') || tags?.some((t) => t === 'ja' || t.startsWith('ja-'))) return 'ja';
      return 'zh';
    };
    const targetLang = inferLang(input.itemId, input.tags);
    const normTerm = input.hanzi.trim().toLowerCase();
    if (normTerm) {
      const allCards = await db.getAll('cards');
      const dup = allCards.find(
        (c) =>
          c.facet === input.facet &&
          inferLang(c.itemId, c.tags) === targetLang &&
          c.hanzi.trim().toLowerCase() === normTerm,
      );
      if (dup) return dup;
    }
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
  const raw = await db.getAll('cards');
  return raw.filter((c) => !isPlaceholderMeaningVi(c.meaningVi));
}

const RATING_MAP: Record<ReviewRating, Grade> = {
  Again: Rating.Again,
  Hard: Rating.Hard,
  Good: Rating.Good,
  Easy: Rating.Easy,
};

export function previewIntervals(rec: SrsCardRecord): Record<ReviewRating, string> {
  const now = getTrustedNowDate();
  const nowMs = now.getTime();
  const out = resolveSchedulerForCard(rec).repeat(rec.card, now);
  // Cụm M (81): Hiển thị rõ khoảng cách phút/giờ/ngày/tháng theo `card.due` thực tế để Quên/Khó/Nhớ/Dễ phân biệt hệ quả
  const fmt = (card: SrsCardRecord['card']) => {
    const dueMs = new Date(card.due).getTime();
    const diffMs = Math.max(60_000, Number.isFinite(dueMs) ? dueMs - nowMs : card.scheduled_days * 86_400_000);
    const diffMin = Math.round(diffMs / 60_000);
    if (diffMin < 60) return `${Math.max(1, diffMin)} phút`;
    const diffHours = Math.round(diffMin / 60);
    if (diffHours < 24) return `${diffHours} giờ`;
    const days = Math.max(1, Math.round(card.scheduled_days >= 1 ? card.scheduled_days : diffMs / 86_400_000));
    if (days < 30) return `${days} ngày`;
    return `${Math.max(1, Math.round(days / 30))} tháng`;
  };
  return {
    Again: fmt(out[Rating.Again].card),
    Hard: fmt(out[Rating.Hard].card),
    Good: fmt(out[Rating.Good].card),
    Easy: fmt(out[Rating.Easy].card),
  };
}

export interface ReviewCardOptions {
  /** Lỗi từ/nhiễu chưa dạy -> KHÔNG làm biến dạng lịch FSRS (YL-006). */
  untaught?: boolean;
  /** Lỗi hệ thống -> KHÔNG tính thành quên/lapses trong FSRS (YL-006). */
  systemError?: boolean;
  /** Làm lại sau khi đã xem đáp án ("đã xem đáp án") -> KHÔNG kéo giãn stability/interval FSRS (YL-005 / YL-006). */
  seenAnswerRetry?: boolean;
  /** Câu nói chưa chấm được (thiếu ASR) -> KHÔNG cập nhật FSRS (YL-008 / YL-006). */
  ungraded?: boolean;
  /** Lượt bấm ngẫu nhiên / quá nhanh -> KHÔNG cập nhật FSRS (YL-125). */
  suspiciousGuess?: boolean;
  diagTag?: DistractorRelationTag;
}

let fsrsReviewLogSeq = 0;

function inferCardLanguage(rec: Pick<SrsCardRecord, 'itemId' | 'tags'>): ActiveLanguage {
  const tags = rec.tags ?? [];
  if (rec.itemId.startsWith('en-') || tags.some((t) => t === 'lang:en' || t.startsWith('en-'))) return 'en';
  if (rec.itemId.startsWith('ja-') || tags.some((t) => t === 'lang:ja' || t.startsWith('ja-'))) return 'ja';
  return 'zh';
}

function buildFsrsReviewLogEntry(
  rec: SrsCardRecord,
  rating: ReviewRating,
  nowMs: number,
  scheduledDaysAfter: number,
  clean: boolean,
): FsrsReviewLogRecord {
  fsrsReviewLogSeq = (fsrsReviewLogSeq + 1) % 1_000_000;
  const dueTs = new Date(rec.card.due).getTime();
  const lastRevTs = rec.card.last_review ? new Date(rec.card.last_review).getTime() : NaN;
  const elapsedDays = Number.isFinite(lastRevTs)
    ? Number(Math.max(0, (nowMs - lastRevTs) / 86_400_000).toFixed(4))
    : Math.max(0, Number(rec.card.elapsed_days ?? 0) || 0);
  const rawState = Number(rec.card.state ?? 0);
  const safeState = (rawState >= 0 && rawState <= 3 ? rawState : 0) as 0 | 1 | 2 | 3;
  const ratingNum = RATING_MAP[rating] as 1 | 2 | 3 | 4;

  return {
    id: `frev_${nowMs}_${String(fsrsReviewLogSeq).padStart(6, '0')}`,
    scope: getActiveAccountScope(),
    cardKey: rec.key,
    lang: inferCardLanguage(rec),
    tier: getCardRetentionTier(rec),
    rating: ratingNum,
    state: safeState,
    dueTs: Number.isFinite(dueTs) ? dueTs : nowMs,
    reviewTs: nowMs,
    elapsedDays,
    scheduledDays: Number(Math.max(0, scheduledDaysAfter).toFixed(4)),
    stabilityBefore: Number(Math.max(0, Number(rec.card.stability ?? 0) || 0).toFixed(4)),
    difficultyBefore: Number(Math.max(0, Number(rec.card.difficulty ?? 0) || 0).toFixed(4)),
    clean,
  };
}

/** Đọc nhật ký lượt ôn FSRS theo phạm vi tài khoản hiện hành (YL-155). */
export async function listFsrsReviewLogs(opts?: {
  scope?: string;
  lang?: ActiveLanguage;
  cleanOnly?: boolean;
}): Promise<FsrsReviewLogRecord[]> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const db = await getDb();
  const all = (await db.getAll('fsrsReviewLog')) as FsrsReviewLogRecord[];
  return all
    .filter((l) => {
      if (!l || l.scope !== scope) return false;
      if (opts?.lang && l.lang !== opts.lang) return false;
      if (opts?.cleanOnly && !l.clean) return false;
      return true;
    })
    .sort((a, b) => a.reviewTs - b.reviewTs);
}

let inFlightFsrsOptimization: Promise<FsrsCalibrationReport | null> | null = null;

/** Chạy optimizer FSRS trên nhật ký hiện có của tài khoản và lưu + áp dụng ngay nếu holdout 20% cải thiện thật (YL-155). */
export async function runAndApplyFsrsOptimization(): Promise<FsrsCalibrationReport> {
  const logs = await listFsrsReviewLogs();
  const settings = await ensureSettings();
  const report = optimizeFsrsParameters(logs, {
    previousVersion: settings.fsrsCalibrationReport?.version ?? 0,
  });
  const nextEligible =
    report.nextEligibleAtSampleCount ??
    (report.accepted
      ? report.sampleCount + FSRS_OPTIMIZER_GATE.retryAfterNewSamples
      : FSRS_OPTIMIZER_GATE.minCleanSamples);
  safeScopedSetItem(FSRS_OPT_NEXT_ELIGIBLE_KEY, String(nextEligible), 'srsEngine:fsrsOptNextEligible');
  if (report.accepted && isValidFsrsWeightVector(report.weightsUsed)) {
    applyOptimizedFsrsWeights(report.weightsUsed);
    await saveSettings({
      customFsrsWeights: report.weightsUsed,
      fsrsCalibrationReport: {
        trainedAt: report.trainedAt,
        version: report.version,
        accepted: true,
        sampleCount: report.sampleCount,
        logLossDefault: report.logLossDefault,
        logLossOptimized: report.logLossOptimized,
        rmseDefault: report.rmseDefault,
        rmseOptimized: report.rmseOptimized,
        predictedRetention: report.predictedRetention,
        observedRetention: report.observedRetention,
      },
    });
  }
  return report;
}

/**
 * Tự kích hoạt optimizer FSRS trong production sau các lượt ôn sạch khi người học chạm ngưỡng `>= 1.000` lượt
 * (và chờ đủ `+500` lượt mới sau mỗi lần chạy để không làm nặng UI — YL-155).
 */
export async function maybeAutoRunFsrsOptimization(
  observedTotalReviews?: number,
): Promise<FsrsCalibrationReport | null> {
  const rawNext = safeScopedGetItem(FSRS_OPT_NEXT_ELIGIBLE_KEY);
  const nextThreshold = Math.max(
    FSRS_OPTIMIZER_GATE.minCleanSamples,
    rawNext && Number.isFinite(Number(rawNext)) ? Math.floor(Number(rawNext)) : FSRS_OPTIMIZER_GATE.minCleanSamples,
  );
  if (typeof observedTotalReviews === 'number' && observedTotalReviews < nextThreshold) {
    return null;
  }
  if (inFlightFsrsOptimization) return inFlightFsrsOptimization;
  inFlightFsrsOptimization = (async () => {
    try {
      const logs = await listFsrsReviewLogs({ cleanOnly: true });
      const eligibleReviews = logs.filter((l) => l.state >= 2).length;
      if (eligibleReviews < nextThreshold) {
        return null;
      }
      return await runAndApplyFsrsOptimization();
    } catch {
      return null;
    } finally {
      inFlightFsrsOptimization = null;
    }
  })();
  return inFlightFsrsOptimization;
}

/**
 * Báo cáo telemetry FSRS trực tiếp từ dữ liệu thật của tài khoản hiện hành (`getFsrsTelemetrySummary` — YL-155):
 * sẵn sàng cho màn `#/profile` / `#/status` hoặc chẩn đoán runtime.
 */
export async function getLiveFsrsTelemetrySummary(): Promise<FsrsTelemetrySummary> {
  const [logs, settings] = await Promise.all([listFsrsReviewLogs(), ensureSettings()]);
  return getFsrsTelemetrySummary(logs, settings);
}

export async function reviewCard(
  rec: SrsCardRecord,
  rating: ReviewRating,
  opts?: ReviewCardOptions,
): Promise<SrsCardRecord> {
  const isNoisyExcluded = Boolean(
    opts?.untaught ||
      opts?.systemError ||
      opts?.diagTag === 'untaught-distractor' ||
      opts?.ungraded ||
      opts?.suspiciousGuess,
  );
  const isSeenAnswerNonAgain = Boolean(opts?.seenAnswerRetry && rating !== 'Again');
  const isCleanReview = !isNoisyExcluded && !opts?.seenAnswerRetry;

  // YL-006, YL-005, YL-125 & YL-155: Sự kiện nhiễu tuyệt đối KHÔNG làm biến dạng thẻ FSRS,
  // NHƯNG vẫn ghi đúng 1 dòng `fsrsReviewLog` gắn `clean: false` để kiểm chứng và loại khỏi tập huấn luyện!
  if (isNoisyExcluded || isSeenAnswerNonAgain) {
    const db = await getDb();
    const nowMs = getTrustedNowMs();
    const dirtyEntry = buildFsrsReviewLogEntry(
      rec,
      rating,
      nowMs,
      Number(rec.card.scheduled_days ?? 0) || 0,
      false,
    );
    await safeDbPut(db, 'fsrsReviewLog', dirtyEntry, 'srsEngine:reviewCard:dirtyLog');
    return rec;
  }
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const { db, rec: cur } = await readOrInitProgressUnlocked();
    const now = getTrustedNowDate();
    const nowIso = now.toISOString();
    const devId = getOrCreateDeviceId();
    const res = resolveSchedulerForCard(rec).repeat(rec.card, now)[RATING_MAP[rating]];
    const isNowScheduledFuture = new Date(res.card.due).getTime() > now.getTime() && res.card.state === State.Review;
    const hadMistakeTag = Boolean(rec.tags?.includes('mistake'));
    const resolvedMistake = Boolean(hadMistakeTag && rating !== 'Again' && isNowScheduledFuture);
    const nextTags = resolvedMistake
      ? (rec.tags ?? []).filter((t) => t !== 'mistake')
      : (rec.tags ?? []);
    const next: SrsCardRecord = {
      ...rec,
      tags: nextTags,
      card: res.card,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'cards', next, 'srsEngine:reviewCard:card');
    if (resolvedMistake) {
      syncCardMistakeStoreWithFsrs(next, false);
    }
    // YL-155: 100% lượt ôn FSRS ghi đúng 1 dòng vào `fsrsReviewLog` (gắn `clean: false` nếu `seenAnswerRetry`)
    const logEntry = buildFsrsReviewLogEntry(
      rec,
      rating,
      now.getTime(),
      Number(res.card.scheduled_days ?? 0) || 0,
      isCleanReview,
    );
    await safeDbPut(db, 'fsrsReviewLog', logEntry, 'srsEngine:reviewCard:fsrsLog');
    // YL-102: Ghi nhận bước kiểm tra trì hoãn (chỉ thăng cấp "đã thuộc" sau khi vượt khoảng trì hoãn thật >= RETENTION_CHECK_MIN_DELAY_MS)
    recordRetentionCheckAttempt(rec.itemId, rating !== 'Again', {
      nowMs: now.getTime(),
      seenAnswerRetry: opts?.seenAnswerRetry,
      ungraded: opts?.ungraded,
      suspiciousGuess: opts?.suspiciousGuess,
      untaught: opts?.untaught,
      systemError: opts?.systemError,
    });
    const totalReviewsByDevice = cloneCounter(cur.totalReviewsByDevice, cur.totalReviews, cur.deviceId ?? devId);
    totalReviewsByDevice[devId] = (totalReviewsByDevice[devId] ?? 0) + 1;
    const nextTotalReviews = cur.totalReviews + 1;
    await safeDbPut(
      db,
      'progress',
      {
        ...cur,
        deviceId: devId,
        totalReviews: nextTotalReviews,
        totalReviewsByDevice,
        updatedAt: nowIso,
      },
      'srsEngine:reviewCard:progress',
    );
    return { next, nextTotalReviews };
  }).then(({ next, nextTotalReviews }) => {
    emitProgressMutated('srs:reviewCard');
    if (isCleanReview && nextTotalReviews >= FSRS_OPTIMIZER_GATE.minCleanSamples) {
      void maybeAutoRunFsrsOptimization(nextTotalReviews);
    }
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
  opts?: { eventId?: string },
): Promise<{ card: SrsCardRecord; wasDue: boolean; xpAwarded: number; gemsAwarded: number; deduplicated?: boolean }> {
  const wasDue = new Date(rec.card.due).getTime() <= getTrustedNowMs();
  if (opts?.eventId && isFeatureEnabled('brainEventIdempotency')) {
    if (!claimLearningEventId('review', opts.eventId)) {
      return { card: rec, wasDue, xpAwarded: 0, gemsAwarded: 0, deduplicated: true };
    }
  }
  const before = await ensureProgress();
  const updated = await reviewCard(rec, rating);
  if (!wasDue || xpPerDueCard <= 0) {
    return { card: updated, wasDue, xpAwarded: 0, gemsAwarded: 0 };
  }
  if (opts?.eventId && isFeatureEnabled('brainEventIdempotency')) {
    if (!claimLearningEventId('reward', opts.eventId)) {
      return { card: updated, wasDue: true, xpAwarded: 0, gemsAwarded: 0, deduplicated: true };
    }
  }
  const baseEffectiveXp =
    xpPerDueCard + (hasActiveWeeklyPracticePass(before) ? WEEKLY_PASS_REVIEW_BONUS_XP : 0);
  // GỐC 4: Áp dụng XP Boost ×2 cả ở phiên ôn thẻ như cam kết tại Cửa hàng Ngọc
  const effectiveXp = Math.round(baseEffectiveXp * getXpBoostMultiplier());
  const after = await recordStudyActivity({
    xpEarned: effectiveXp,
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

/**
 * Lỗi 144 + GỐC 4: Khôi phục trọn vẹn thẻ FSRS, trừ lại đúng XP/Ngọc/totalReviews/fsrsReviewLog/dailyActivityCounts
 * của lượt chấm vừa hoàn tác — chống cày XP vô hạn & chống lệch lịch ôn!
 */
export async function restoreCardSnapshotForUndo(
  prevCard: SrsCardRecord,
  undoMeta?: { xpAwarded?: number; gemsAwarded?: number; wasDue?: boolean },
): Promise<SrsCardRecord> {
  const restored = await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    await db.put('cards', prevCard);

    // 1. Gỡ bản ghi fsrsReviewLog gần nhất của thẻ vừa chấm để không làm bẩn mẫu tối ưu
    try {
      const logs = await db.getAll('fsrsReviewLog');
      const cardLogs = logs
        .filter((l) => l.cardKey === prevCard.key)
        .sort((a, b) => (b.reviewTs ?? 0) - (a.reviewTs ?? 0));
      if (cardLogs.length > 0 && cardLogs[0].id) {
        await db.delete('fsrsReviewLog', cardLogs[0].id);
      }
    } catch {
      // ignore if store unavailable
    }

    // 2. Trừ lại đúng XP, Ngọc, totalReviews & dailyActivityCounts trên progress
    const { rec: cur } = await readOrInitProgressUnlocked();
    const devId = getOrCreateDeviceId();
    const xpDelta = Math.max(0, Math.round(undoMeta?.xpAwarded ?? 0));
    const gemsDelta = Math.max(0, Math.round(undoMeta?.gemsAwarded ?? 0));
    const actKey = `review-card:${prevCard.key}`;
    const nextCounts = { ...(cur.dailyActivityCounts ?? {}) };
    if ((nextCounts[actKey] ?? 0) > 1) {
      nextCounts[actKey] = nextCounts[actKey] - 1;
    } else {
      delete nextCounts[actKey];
    }

    const totalReviewsByDevice = cloneCounter(cur.totalReviewsByDevice, cur.totalReviews, cur.deviceId ?? devId);
    totalReviewsByDevice[devId] = Math.max(0, (totalReviewsByDevice[devId] ?? 0) - 1);

    const xpByDevice = cloneCounter(cur.xpByDevice, cur.xp, cur.deviceId ?? devId);
    const dailyXpByDevice = cloneCounter(cur.dailyXpByDevice, cur.dailyXp, cur.deviceId ?? devId);
    const weeklyXpByDevice = cloneCounter(cur.weeklyXpByDevice, cur.weeklyXp, cur.deviceId ?? devId);
    if (xpDelta > 0) {
      xpByDevice[devId] = Math.max(0, (xpByDevice[devId] ?? 0) - xpDelta);
      dailyXpByDevice[devId] = Math.max(0, (dailyXpByDevice[devId] ?? 0) - xpDelta);
      weeklyXpByDevice[devId] = Math.max(0, (weeklyXpByDevice[devId] ?? 0) - xpDelta);
    }

    const gemsLedger = cloneLedger(cur.gemsLedger, cur.gems);
    if (gemsDelta > 0) {
      gemsLedger.earned[devId] = Math.max(0, (gemsLedger.earned[devId] ?? 0) - gemsDelta);
    }

    const nextProgress: ProgressRecord = {
      ...cur,
      deviceId: devId,
      xp: Math.max(0, cur.xp - xpDelta),
      xpByDevice,
      dailyXp: Math.max(0, cur.dailyXp - xpDelta),
      dailyXpByDevice,
      weeklyXp: Math.max(0, cur.weeklyXp - xpDelta),
      weeklyXpByDevice,
      gems: Math.max(0, cur.gems - gemsDelta),
      gemsLedger,
      totalReviews: Math.max(0, cur.totalReviews - 1),
      totalReviewsByDevice,
      dailyActivityXpEarned: Math.max(0, (cur.dailyActivityXpEarned ?? 0) - xpDelta),
      dailyReviewXpEarned: Math.max(0, (cur.dailyReviewXpEarned ?? 0) - xpDelta),
      dailyActivityGemsEarned: Math.max(0, (cur.dailyActivityGemsEarned ?? 0) - gemsDelta),
      dailyActivityCounts: nextCounts,
      updatedAt: getTrustedNowIso(),
    };
    await safeDbPut(db, 'progress', nextProgress, 'srsEngine:undoCard:progress');
    return prevCard;
  });
  emitProgressMutated('srs:undoCard');
  return restored;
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
    return cards.filter(
      (c) =>
        c.tags?.includes('mistake') ||
        c.card.lapses > 0 ||
        c.card.state === State.Relearning ||
        c.card.difficulty >= 6.5,
    );
  }
  return cards.filter((c) => new Date(c.card.due).getTime() <= now);
}

// =========================================================================
// HỢP NHẤT LỊCH ÔN DUY NHẤT VỀ FSRS (YL-050)
// =========================================================================

function cardMatchesLanguage(rec: SrsCardRecord, lang: ActiveLanguage): boolean {
  const tags = rec.tags ?? [];
  if (lang === 'en') {
    return rec.itemId.startsWith('en-') || tags.some((t) => t === 'lang:en' || t.startsWith('en-'));
  }
  if (lang === 'ja') {
    return rec.itemId.startsWith('ja-') || tags.some((t) => t === 'lang:ja' || t.startsWith('ja-'));
  }
  return (
    !rec.itemId.startsWith('en-') &&
    !rec.itemId.startsWith('ja-') &&
    !tags.some((t) => t === 'lang:en' || t === 'lang:ja' || t.startsWith('en-') || t.startsWith('ja-'))
  );
}

function syncCardMistakeStoreWithFsrs(rec: Pick<SrsCardRecord, 'itemId' | 'tags'>, isMistakeActive: boolean): void {
  if (cardMatchesLanguage(rec as SrsCardRecord, 'en')) {
    if (!isMistakeActive) resolveLangMistake('en', rec.itemId);
    return;
  }
  if (cardMatchesLanguage(rec as SrsCardRecord, 'ja')) {
    if (!isMistakeActive) resolveLangMistake('ja', rec.itemId);
    return;
  }
  syncMistakeViewWithFsrs(rec.itemId, isMistakeActive);
}

/**
 * Ghi nhận lỗi sai thực sự trực tiếp vào thẻ FSRS duy nhất `${itemId}:vocab` và gắn tag `'mistake'` (YL-050).
 * Tuân thủ chặt bộ lọc YL-006: nếu `untaught` hoặc `systemError` thì bỏ qua hoàn toàn.
 */
export async function recordMistakeInFsrs(input: {
  itemId: string;
  lang?: ActiveLanguage;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  example?: ExampleSentence;
  audio?: string;
  tags?: string[];
  untaught?: boolean;
  systemError?: boolean;
  diagTag?: DistractorRelationTag;
}): Promise<SrsCardRecord | null> {
  if (input.untaught || input.systemError || input.diagTag === 'untaught-distractor') {
    return null;
  }
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    const key = `${input.itemId}:vocab`;
    const now = getTrustedNowDate();
    const nowIso = now.toISOString();
    const existing = await db.get('cards', key);
    const mergedPriorTags = [...(existing?.tags ?? []), ...(input.tags ?? [])];
    const langPrefixTag =
      input.lang === 'en' && !mergedPriorTags.some((t) => t.startsWith('en-'))
        ? ['en-mistake']
        : input.lang === 'ja' && !mergedPriorTags.some((t) => t.startsWith('ja-'))
          ? ['ja-mistake']
          : [];
    const baseTags = new Set<string>([
      ...mergedPriorTags,
      ...(input.lang ? [`lang:${input.lang}`] : []),
      ...langPrefixTag,
      'mistake',
    ]);
    const baseRec: SrsCardRecord = existing
      ? {
          ...existing,
          tags: Array.from(baseTags),
        }
      : {
          key,
          itemId: input.itemId,
          facet: 'vocab',
          hanzi: input.hanzi,
          pinyin: input.pinyin,
          meaningVi: input.meaningVi,
          example: input.example,
          audio: input.audio,
          tags: Array.from(baseTags),
          card: createEmptyCard(now),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
    const graded = resolveSchedulerForCard(baseRec).repeat(baseRec.card, now)[Rating.Again];
    const next: SrsCardRecord = {
      ...baseRec,
      card: graded.card,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'cards', next, 'srsEngine:recordMistakeInFsrs');
    return next;
  });
}

/**
 * Cập nhật kết quả ôn lỗi sai trực tiếp trên chính thẻ FSRS duy nhất `${itemId}:vocab` (YL-050):
 * - Nếu `seenAnswerRetry && ok`: KHÔNG tính đạt, KHÔNG gỡ tag `'mistake'`, KHÔNG giãn lịch FSRS (YL-005).
 * - Nếu `ok` thật: chấm `Good` trên FSRS; CHỈ gỡ tag `'mistake'` khi FSRS đã chuyển thẻ sang `State.Review`
 *   với `due > now` (bỏ hẳn luật xóa riêng tách biệt FSRS), đồng thời đồng bộ view `mistakeBank`.
 */
export async function resolveMistakeInFsrs(
  itemId: string,
  ok: boolean,
  opts?: ReviewCardOptions,
): Promise<{ card: SrsCardRecord | null; resolved: boolean; skipped?: boolean }> {
  if (
    opts?.untaught ||
    opts?.systemError ||
    opts?.diagTag === 'untaught-distractor' ||
    opts?.ungraded ||
    opts?.suspiciousGuess
  ) {
    return { card: null, resolved: false, skipped: true };
  }
  if (opts?.seenAnswerRetry && ok) {
    return { card: null, resolved: false, skipped: true };
  }
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    const key = `${itemId}:vocab`;
    const existing = await db.get('cards', key);
    if (!existing) {
      return { card: null, resolved: false };
    }
    const now = getTrustedNowDate();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const grade = ok ? Rating.Good : Rating.Again;
    const res = resolveSchedulerForCard(existing).repeat(existing.card, now)[grade];
    const isNowScheduledFuture = new Date(res.card.due).getTime() > nowMs && res.card.state === State.Review;
    const resolved = Boolean(ok && isNowScheduledFuture);
    const nextTags = resolved
      ? (existing.tags ?? []).filter((t) => t !== 'mistake')
      : Array.from(new Set([...(existing.tags ?? []), ...(ok ? [] : ['mistake'])]));

    const next: SrsCardRecord = {
      ...existing,
      tags: nextTags,
      card: res.card,
      updatedAt: nowIso,
    };
    await safeDbPut(db, 'cards', next, 'srsEngine:resolveMistakeInFsrs');
    syncCardMistakeStoreWithFsrs(next, !resolved && nextTags.includes('mistake'));
    return { card: next, resolved };
  });
}

/**
 * Lấy danh sách thẻ FSRS đang đến hạn (`due <= now` hoặc đang gắn tag `'mistake'`)
 * để tiêm thẳng vào phiên học chính (DuoLessonScreen / LangLessonScreen) thay vì chỉ nằm ở ReviewScreen (YL-050).
 */
export async function getUnifiedDueCardsForSession(opts: {
  lang: ActiveLanguage;
  limit?: number;
  excludeItemIds?: Set<string>;
  preferMistakes?: boolean;
  nowMs?: number;
}): Promise<SrsCardRecord[]> {
  const nowMs = opts.nowMs ?? getTrustedNowMs();
  const limit = Math.max(0, opts.limit ?? 3);
  if (limit === 0) return [];
  const all = await getAllCards();
  const delayedIds = new Set(getItemsNeedingDelayedRetentionCheck(nowMs));
  const candidates = all.filter((rec) => {
    if (opts.excludeItemIds?.has(rec.itemId)) return false;
    if (!cardMatchesLanguage(rec, opts.lang)) return false;
    const dueMs = new Date(rec.card.due).getTime();
    const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
    const isMistake = Boolean(rec.tags?.includes('mistake'));
    const needsDelayedCheck = delayedIds.has(rec.itemId);
    return isDue || isMistake || needsDelayedCheck;
  });

  candidates.sort((a, b) => {
    if (opts.preferMistakes !== false) {
      const am = a.tags?.includes('mistake') ? 0 : 1;
      const bm = b.tags?.includes('mistake') ? 0 : 1;
      if (am !== bm) return am - bm;
    }
    return new Date(a.card.due).getTime() - new Date(b.card.due).getTime();
  });

  return candidates.slice(0, limit);
}

/**
 * Truy vấn lịch ôn FSRS chính tắc duy nhất cho 1 mục từ (YL-050):
 * Dùng để kiểm chứng bất biến: 1 `itemId` chỉ có tối đa 1 lịch ôn duy nhất trên toàn hệ thống.
 */
export async function getCanonicalScheduleForItem(
  itemId: string,
  facet: CardFacet = 'vocab',
): Promise<{
  key: string;
  matchingCardCount: number;
  card: SrsCardRecord;
  dueIso: string;
  isDue: boolean;
  isMistakeTagged: boolean;
  retentionTier: 'core' | 'supplemental';
  requestRetention: number;
} | null> {
  const all = await getAllCards();
  const matches = all.filter((c) => c.itemId === itemId && c.facet === facet);
  if (matches.length === 0) return null;
  const rec = matches[0];
  const dueMs = new Date(rec.card.due).getTime();
  const tier = getCardRetentionTier(rec);
  return {
    key: rec.key,
    matchingCardCount: matches.length,
    card: rec,
    dueIso: new Date(rec.card.due).toISOString(),
    isDue: Number.isFinite(dueMs) && dueMs <= getTrustedNowMs(),
    isMistakeTagged: Boolean(rec.tags?.includes('mistake')),
    retentionTier: tier,
    requestRetention:
      tier === 'supplemental'
        ? FSRS_RETENTION_CONFIG.supplementalRequestRetention
        : FSRS_RETENTION_CONFIG.coreRequestRetention,
  };
}

// =========================================================================
// KIỂM TRA TRÌ HOÃN TRƯỚC KHI TÍNH "ĐÃ THUỘC" (RETENTION CHECK — YL-102)
// =========================================================================

export type RetentionMasteryStatus = 'unlearned' | 'provisional' | 'verified-mastered';

export interface RetentionCheckEntry {
  itemId: string;
  status: RetentionMasteryStatus;
  firstPassedAtMs: number | null;
  lastPassedAtMs: number | null;
  lastVerifiedAtMs: number | null;
  delayedChecksPassed: number;
}

function loadRetentionStore(): Record<string, RetentionCheckEntry> {
  try {
    const raw = safeScopedGetItem(RETENTION_CHECK_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, RetentionCheckEntry>) : {};
  } catch {
    return {};
  }
}

function saveRetentionStore(store: Record<string, RetentionCheckEntry>): void {
  // Giới hạn 2.000 mục gần nhất để không phình localStorage
  const entries = Object.entries(store);
  const trimmed =
    entries.length > 2000
      ? Object.fromEntries(
          entries
            .sort((a, b) => (b[1].lastPassedAtMs ?? 0) - (a[1].lastPassedAtMs ?? 0))
            .slice(0, 2000),
        )
      : store;
  safeScopedSetItem(RETENTION_CHECK_STORE_KEY, JSON.stringify(trimmed), 'srsEngine:saveRetentionStore');
}

/**
 * Ghi nhận kết quả kiểm tra trí nhớ cho 1 mục từ theo cơ chế Retention Check trì hoãn (YL-102):
 * - Đạt lần đầu (hoặc đạt lặp lại ngay trong cùng phiên khi chưa qua khoảng trì hoãn thật `minDelayMs`):
 *   CHỈ ở trạng thái `'provisional'` ("mới đạt tạm thời — chờ kiểm tra trì hoãn"), CHƯA tính `"đã thuộc"`.
 * - Đạt lại SAU KHI đã trôi qua ít nhất `minDelayMs` (mặc định 10 phút theo đồng hồ tin cậy):
 *   thăng cấp lên `'verified-mastered'` ("đã thuộc" được kiểm chứng trì hoãn!).
 * - Lượt sai thật: hạ về `'unlearned'` để phải kiểm lại từ đầu.
 * - Lượt nhiễu (`seenAnswerRetry`, `ungraded`, `suspiciousGuess`, `untaught`, `systemError`): bỏ qua tuyệt đối.
 */
export function recordRetentionCheckAttempt(
  itemId: string,
  ok: boolean,
  opts?: {
    nowMs?: number;
    minDelayMs?: number;
    seenAnswerRetry?: boolean;
    ungraded?: boolean;
    suspiciousGuess?: boolean;
    untaught?: boolean;
    systemError?: boolean;
  },
): {
  entry: RetentionCheckEntry;
  promotedToMastered: boolean;
  isVerifiedMastered: boolean;
  delayRemainingMs: number;
  skipped?: boolean;
} {
  const store = loadRetentionStore();
  const prev: RetentionCheckEntry = store[itemId] ?? {
    itemId,
    status: 'unlearned',
    firstPassedAtMs: null,
    lastPassedAtMs: null,
    lastVerifiedAtMs: null,
    delayedChecksPassed: 0,
  };
  const nowMs = opts?.nowMs ?? getTrustedNowMs();
  const minDelayMs = Math.max(1000, opts?.minDelayMs ?? RETENTION_CHECK_MIN_DELAY_MS);

  if (
    opts?.seenAnswerRetry ||
    opts?.ungraded ||
    opts?.suspiciousGuess ||
    opts?.untaught ||
    opts?.systemError
  ) {
    const elapsed = prev.firstPassedAtMs !== null ? Math.max(0, nowMs - prev.firstPassedAtMs) : 0;
    return {
      entry: prev,
      promotedToMastered: false,
      isVerifiedMastered: prev.status === 'verified-mastered',
      delayRemainingMs: prev.status === 'verified-mastered' ? 0 : Math.max(0, minDelayMs - elapsed),
      skipped: true,
    };
  }

  if (!ok) {
    const next: RetentionCheckEntry = {
      ...prev,
      status: 'unlearned',
      firstPassedAtMs: null,
      lastPassedAtMs: prev.lastPassedAtMs,
      lastVerifiedAtMs: prev.lastVerifiedAtMs,
    };
    store[itemId] = next;
    saveRetentionStore(store);
    return {
      entry: next,
      promotedToMastered: false,
      isVerifiedMastered: false,
      delayRemainingMs: minDelayMs,
    };
  }

  // Trường hợp trả lời ĐÚNG thật:
  if (prev.firstPassedAtMs === null) {
    // Lần đầu đạt -> tạm thời ('provisional'), CHƯA tính là "đã thuộc" cho tới khi qua retention check trì hoãn!
    const next: RetentionCheckEntry = {
      ...prev,
      status: 'provisional',
      firstPassedAtMs: nowMs,
      lastPassedAtMs: nowMs,
    };
    store[itemId] = next;
    saveRetentionStore(store);
    return {
      entry: next,
      promotedToMastered: false,
      isVerifiedMastered: false,
      delayRemainingMs: minDelayMs,
    };
  }

  const elapsedMs = Math.max(0, nowMs - prev.firstPassedAtMs);
  if (elapsedMs < minDelayMs) {
    // Mới ôn xong & làm lại quá sớm (chưa đủ khoảng trì hoãn thật) -> giữ nguyên 'provisional', KHÔNG tính "đã thuộc"!
    const next: RetentionCheckEntry = {
      ...prev,
      status: prev.status === 'verified-mastered' ? 'verified-mastered' : 'provisional',
      lastPassedAtMs: nowMs,
    };
    store[itemId] = next;
    saveRetentionStore(store);
    return {
      entry: next,
      promotedToMastered: false,
      isVerifiedMastered: next.status === 'verified-mastered',
      delayRemainingMs: next.status === 'verified-mastered' ? 0 : Math.max(0, minDelayMs - elapsedMs),
    };
  }

  // Đã vượt qua khoảng trì hoãn thật và trả lời đúng lại -> xác nhận "đã thuộc" ('verified-mastered')!
  const wasAlreadyMastered = prev.status === 'verified-mastered';
  const next: RetentionCheckEntry = {
    ...prev,
    status: 'verified-mastered',
    lastPassedAtMs: nowMs,
    lastVerifiedAtMs: nowMs,
    delayedChecksPassed: prev.delayedChecksPassed + 1,
  };
  store[itemId] = next;
  saveRetentionStore(store);
  return {
    entry: next,
    promotedToMastered: !wasAlreadyMastered,
    isVerifiedMastered: true,
    delayRemainingMs: 0,
  };
}

export function getItemRetentionStatus(
  itemId: string,
  nowMs = getTrustedNowMs(),
  minDelayMs = RETENTION_CHECK_MIN_DELAY_MS,
): {
  status: RetentionMasteryStatus;
  isVerifiedMastered: boolean;
  isDueForDelayedCheck: boolean;
  firstPassedAtMs: number | null;
  delayedChecksPassed: number;
} {
  const entry = loadRetentionStore()[itemId];
  if (!entry) {
    return {
      status: 'unlearned',
      isVerifiedMastered: false,
      isDueForDelayedCheck: false,
      firstPassedAtMs: null,
      delayedChecksPassed: 0,
    };
  }
  const isDueForDelayedCheck =
    entry.status === 'provisional' &&
    entry.firstPassedAtMs !== null &&
    nowMs - entry.firstPassedAtMs >= minDelayMs;
  return {
    status: entry.status,
    isVerifiedMastered: entry.status === 'verified-mastered',
    isDueForDelayedCheck,
    firstPassedAtMs: entry.firstPassedAtMs,
    delayedChecksPassed: entry.delayedChecksPassed,
  };
}

export function getItemsNeedingDelayedRetentionCheck(
  nowMs = getTrustedNowMs(),
  minDelayMs = RETENTION_CHECK_MIN_DELAY_MS,
): string[] {
  const store = loadRetentionStore();
  return Object.values(store)
    .filter(
      (e) => e.status === 'provisional' && e.firstPassedAtMs !== null && nowMs - e.firstPassedAtMs >= minDelayMs,
    )
    .map((e) => e.itemId);
}

export function clearRetentionCheckStoreForTests(): void {
  safeScopedRemoveItem(RETENTION_CHECK_STORE_KEY, 'srsEngine:clearRetentionCheck');
}

// =========================================================================
// TIÊU CHÍ MASTERED 5 LỚP GẮN FREE PRODUCTION (YL-132 / YL-153)
// =========================================================================
export const FIVE_LAYER_MASTERY_MIN_STABILITY_DAYS = 7;

/**
 * Thẻ từ chỉ đạt trạng thái "mastered 5 lớp" khi vừa bền trí nhớ FSRS (`stability >= 7` ngày)
 * vừa đã vượt qua tối thiểu 1 lượt tự tạo câu (`freeProductionPassedCount >= 1`).
 */
export function isCardFiveLayerMastered(
  rec: Pick<SrsCardRecord, 'card' | 'freeProductionPassedCount'> | null | undefined,
): boolean {
  if (!rec) return false;
  const prodCount = typeof rec.freeProductionPassedCount === 'number' ? rec.freeProductionPassedCount : 0;
  const stability = typeof rec.card?.stability === 'number' ? rec.card.stability : 0;
  return prodCount >= 1 && stability >= FIVE_LAYER_MASTERY_MIN_STABILITY_DAYS;
}

/** Ghi nhận 1 lượt tự tạo câu đạt cho thẻ FSRS chuẩn tắc (`itemId:facet`) trong vùng khóa loại trừ. */
export async function recordFreeProductionPass(
  itemId: string,
  facet: CardFacet = 'vocab',
): Promise<SrsCardRecord | null> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const db = await getDb();
    const key = `${itemId}:${facet}`;
    const existing = await db.get('cards', key);
    if (!existing) return null;
    const updated: SrsCardRecord = {
      ...existing,
      freeProductionPassedCount: (existing.freeProductionPassedCount ?? 0) + 1,
      updatedAt: getTrustedNowIso(),
    };
    await safeDbPut(db, 'cards', updated, 'srsEngine:recordFreeProductionPass');
    return updated;
  });
}
