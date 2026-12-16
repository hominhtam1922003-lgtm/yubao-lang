import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card as FsrsCard } from 'ts-fsrs';
import type { CardFacet, ExampleSentence } from '../types/curriculum';
import { recordIdbWriteFailure } from './storageGuard';
import {
  AES_GCM_ENVELOPE_PREFIX,
  LOCAL_ENVELOPE_PREFIX,
  decryptSensitiveRecordAesGcm,
  encryptSensitiveRecordAesGcm,
} from './localDataCrypto';

export type ActiveLanguage = 'zh' | 'en' | 'ja';
export type CurriculumTrack = 'co-ban' | 'bct' | 'nang-cao';
export type AgeBand = '4-6' | '7-11' | '12+' | 'adult';

export interface SrsCardRecord {
  key: string;
  itemId: string;
  facet: CardFacet;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  example?: ExampleSentence;
  audio?: string;
  tags: string[];
  card: FsrsCard;
  /** Số lần vượt qua bài tự tạo câu (free production — YL-132 / YL-153, tiêu chí mastered 5 lớp). */
  freeProductionPassedCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyLedger {
  initial: number;
  earned: Record<string, number>;
  spent: Record<string, number>;
}

export interface ProgressRecord {
  id: 'main';
  xp: number;
  weeklyXp: number;
  weeklyResetKey: string;
  gems: number;
  streak: number;
  bestStreak: number;
  freezesLeft: number;
  dailyXp: number;
  dailyXpDate: string;
  activeDates: string[];
  frozenDates: string[];
  completedLessons: string[];
  totalReviews: number;
  updatedAt: string;
  /** Mã thiết bị/container gần nhất ghi bản ghi này (DT2-057). */
  deviceId?: string;
  /** G-Counter XP tích lũy theo thiết bị để gộp hai nhánh không mất XP (DT2-057). */
  xpByDevice?: Record<string, number>;
  dailyXpByDevice?: Record<string, number>;
  weeklyXpByDevice?: Record<string, number>;
  totalReviewsByDevice?: Record<string, number>;
  /** PN-Counter Ngọc chống hồi sinh tiền đã tiêu khi merge (DT2-057). */
  gemsLedger?: CurrencyLedger;
  gemsUpdatedAt?: string;
  /** PN-Counter Freeze chống hồi sinh freeze khi merge (DT2-057). */
  freezesLedger?: CurrencyLedger;
  freezesUpdatedAt?: string;
  /** Sổ chống farm theo ngày (DT2-066): đếm lượt nhận thưởng từng activityKey trong ngày tin cậy. */
  dailyActivityDate?: string;
  dailyActivityCounts?: Record<string, number>;
  dailyActivityXpEarned?: number;
  dailyActivityGemsEarned?: number;
  dailyReviewXpEarned?: number;
  dailyRecoverHeartCount?: number;
  dailyExamRewardCount?: number;
  /** Các phần thưởng chỉ nhận 1 lần (vd placement:zh/en/ja — DT2-066 H72). */
  claimedOneTimeRewards?: string[];
  /** Các gói thực hành / đặc quyền đã mua bằng Ngọc (sink lặp lại — DT2-071). */
  purchasedPasses?: string[];
  /** Ngày gần nhất đã mua XP Boost bằng Ngọc (tối đa 1 lượt/ngày — DT2-071). */
  lastBoostShopDate?: string;
  /** Mốc ngày hoàn thành lần đầu từng unit (`zh:co-ban:t1`, `en:u1`, `ja:u1` — YL-154(b) Retention Check 14 ngày). */
  unitCompletedAt?: Record<string, string>;
  /** Kết quả Retention Check trì hoãn 14 ngày tách riêng khỏi độ chính xác bài mới (YL-154(b)). */
  retentionCheckDone?: Record<string, { checkedAt: string; correct: number; total: number }>;
  /** Mốc tombstone xóa toàn bộ tiến độ (ISO) — thắng merge union/max để chặn hồi sinh dữ kiện cũ (DT2-076). */
  resetTombstoneAt?: string;
}

export const CURRENT_ONBOARDING_VERSION = 2;

export type DailyGoalMinutes = 5 | 10 | 15 | 20 | 30 | 45 | 60;

export type LearningGoalId =
  | 'hsk_full'
  | 'work_business'
  | 'travel_crash'
  | 'daily_life'
  | 'taiwan_trad'
  | 'study_abroad'
  | 'kids';

export type SettingsFieldKey =
  | 'learnerName'
  | 'activeLang'
  | 'track'
  | 'ageBand'
  | 'sessionLimitMinutes'
  | 'lockedTracks'
  | 'voiceCloudAllowed'
  | 'privacyPolicyVersion'
  | 'privacyConsentAt'
  | 'anonymousContentTelemetryOptIn'
  | 'onboardingDone'
  | 'onboardingVersion'
  | 'reason'
  | 'learningGoal'
  | 'startingLevel'
  | 'dailyGoalMinutes'
  | 'pinyinMode'
  | 'theme';

export interface SettingsRecord {
  id: 'user';
  learnerName: string;
  activeLang: ActiveLanguage;
  track: CurriculumTrack;
  /** Nhóm tuổi của hồ sơ (DT2-001): 4-6 / 7-11 / 12+ / adult. Hồ sơ cũ chưa có trường này mặc định an toàn. */
  ageBand?: AgeBand;
  /** Giới hạn phiên học mềm do phụ huynh tùy chỉnh theo phút (DT2-003 / DT2-006). */
  sessionLimitMinutes?: number;
  /** Danh sách track bị phụ huynh khoá bổ sung cho hồ sơ hiện tại (DT2-006). */
  lockedTracks?: CurriculumTrack[];
  /** Công tắc phụ huynh cho phép dùng Web Speech (gửi giọng tới Apple/Google) hay không (DT2-007 / DT2-011). */
  voiceCloudAllowed?: boolean;
  /** Phiên bản chính sách bảo mật người dùng/phụ huynh đã đồng ý (NĐ 13/2023 — YL-141). */
  privacyPolicyVersion?: string;
  /** Mốc thời gian đồng ý chính sách bảo mật theo trustedClock (ISO UTC — YL-141). */
  privacyConsentAt?: string;
  /** Công tắc opt-in tổng hợp ẩn danh phát hiện câu hỏng (D-02 / YL-146; khoá cứng false với mọi hồ sơ trẻ em). */
  anonymousContentTelemetryOptIn?: boolean;
  /** Bộ 19 trọng số FSRS-5 đã tối ưu riêng cho người học sau >= 1.000 lượt ôn sạch (YL-155). */
  customFsrsWeights?: number[];
  /** Báo cáo kiểm định holdout 20% của lần tối ưu FSRS gần nhất (YL-155). */
  fsrsCalibrationReport?: {
    trainedAt: string;
    version: number;
    accepted: boolean;
    sampleCount: number;
    logLossDefault: number;
    logLossOptimized: number;
    rmseDefault: number;
    rmseOptimized: number;
    predictedRetention: number;
    observedRetention: number;
  };
  onboardingDone: boolean;
  onboardingVersion?: number;
  reason?: string;
  /** Mục tiêu học tập cụ thể chọn ở Onboarding v3 (hsk_full / work_business / travel_crash / daily_life / taiwan_trad / study_abroad / kids). */
  learningGoal?: LearningGoalId;
  startingLevel?: number; // 1..5
  dailyGoalMinutes: DailyGoalMinutes;
  pinyinMode: 'all' | 'new' | 'off';
  theme: 'light' | 'dark';
  updatedAt: string;
  /** Mốc thời gian sửa đổi từng trường để merge settings theo trường (DT2-057). */
  fieldUpdatedAt?: Partial<Record<SettingsFieldKey, string>>;
}

export const YUBAO_DB_NAME = 'yubao-lang-db-v1';
export const YUBAO_DB_VERSION = 2;

export type AttemptConfidenceTier = 'verified' | 'low-asr-unverified' | 'f0-calibrated';

/** Nhật ký sự kiện làm bài cục bộ (IndexedDB v2 — SPEC-BOT-LOI / YL-082 / YL-145). */
export interface AttemptLogRecord {
  id: string;
  scope: string;
  ts: number;
  dayKey: string;
  sessionId: string;
  lang: ActiveLanguage;
  itemId: string;
  wordId?: string;
  kind: string;
  skill: 'listen' | 'read' | 'write' | 'speak';
  chosen: string;
  expected: string;
  correct: boolean;
  responseMs?: number;
  diagTag?: string;
  diagCode?: string;
  untaught: boolean;
  seenAnswerRetry: boolean;
  /** Cờ true nếu người học tự sửa đúng sau gợi ý nấc 1–2 (không phải đúng lần đầu — D7). */
  hintAssisted?: boolean;
  flaggedContent?: boolean;
  predictedP: number;
  confidenceTier: AttemptConfidenceTier;
  promptPreview?: string;
}

export type WeaknessStatus = 'new' | 'persistent' | 'improving' | 'resolved';

/** Hồ sơ điểm yếu dài hạn gom theo mã lỗi 4 tầng (IndexedDB v2 — SPEC-BOT-LOI / YL-082 / YL-146). */
export interface WeaknessProfileRecord {
  key: string;
  scope: string;
  lang: ActiveLanguage;
  diagCode: string;
  status: WeaknessStatus;
  totalAttempts: number;
  totalWrong: number;
  wrongSessionIds: string[];
  cleanSessionStreak: number;
  recentAttemptsWindow: Array<{ ts: number; sessionId: string; ok: boolean }>;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt?: string;
}

/** Nhật ký lượt ôn FSRS phục vụ optimizer sau này (IndexedDB v2 — SPEC-VONG-HOC / YL-082 / YL-155). */
export interface FsrsReviewLogRecord {
  id: string;
  scope: string;
  cardKey: string;
  lang: ActiveLanguage;
  tier: 'core' | 'supplemental';
  rating: 1 | 2 | 3 | 4;
  state: 0 | 1 | 2 | 3;
  dueTs: number;
  reviewTs: number;
  elapsedDays: number;
  scheduledDays: number;
  stabilityBefore: number;
  difficultyBefore: number;
  clean: boolean;
}

interface YubaoLangDb extends DBSchema {
  cards: { key: string; value: SrsCardRecord };
  progress: { key: 'main'; value: ProgressRecord };
  settings: { key: 'user'; value: SettingsRecord };
  attemptLog: {
    key: string;
    value: AttemptLogRecord;
    indexes: {
      byTs: number;
      bySession: string;
      byDiagCode: string;
      byScope: string;
    };
  };
  weaknessProfile: {
    key: string;
    value: WeaknessProfileRecord;
    indexes: {
      byScope: string;
      byStatus: WeaknessStatus;
    };
  };
  fsrsReviewLog: {
    key: string;
    value: FsrsReviewLogRecord;
    indexes: {
      byScope: string;
      byCardKey: string;
      byReviewTs: number;
    };
  };
}

type StoreName = 'cards' | 'progress' | 'settings' | 'attemptLog' | 'weaknessProfile' | 'fsrsReviewLog';

const ALL_STORE_NAMES: readonly StoreName[] = [
  'cards',
  'progress',
  'settings',
  'attemptLog',
  'weaknessProfile',
  'fsrsReviewLog',
];

/**
 * Bộ lưu trữ dự phòng trong RAM khi IndexedDB bị trình duyệt chặn (Safari ẩn danh / WebView bị khóa / lỗi quota).
 * Giúp ứng dụng LUÔN chạy mượt mà không bao giờ trắng màn hình!
 */
function createMemoryFallbackDb(): IDBPDatabase<YubaoLangDb> {
  const stores: Record<StoreName, Map<string, unknown>> = {
    cards: new Map(),
    progress: new Map(),
    settings: new Map(),
    attemptLog: new Map(),
    weaknessProfile: new Map(),
    fsrsReviewLog: new Map(),
  };
  const keyOf = (store: StoreName, val: Record<string, unknown>): string => {
    if (store === 'cards' || store === 'weaknessProfile') return String(val.key ?? '');
    return String(val.id ?? 'main');
  };

  const api = {
    version: YUBAO_DB_VERSION,
    objectStoreNames: {
      contains: (name: string) => (ALL_STORE_NAMES as readonly string[]).includes(name),
      length: ALL_STORE_NAMES.length,
    },
    async get(store: StoreName, key: string) {
      return stores[store].get(key);
    },
    async getAll(store: StoreName) {
      return Array.from(stores[store].values());
    },
    async put(store: StoreName, val: Record<string, unknown>) {
      const k = keyOf(store, val);
      stores[store].set(k, val);
      return k;
    },
    async delete(store: StoreName, key: string) {
      stores[store].delete(key);
    },
    async clear(store: StoreName) {
      stores[store].clear();
    },
    transaction(_names: StoreName | StoreName[]) {
      return {
        objectStore(store: StoreName) {
          return {
            put: async (val: Record<string, unknown>) => {
              const k = keyOf(store, val);
              stores[store].set(k, val);
              return k;
            },
            get: async (key: string) => stores[store].get(key),
            getAll: async () => Array.from(stores[store].values()),
            clear: async () => {
              stores[store].clear();
            },
          };
        },
        done: Promise.resolve(),
      };
    },
  };
  return api as unknown as IDBPDatabase<YubaoLangDb>;
}

const ENCRYPTED_IDB_STORES = new Set<StoreName>(['settings', 'progress']);

const dbSingletonCache = new Map<string, { val: unknown; rev: string }>();
let dbCardsAllCache: SrsCardRecord[] | null = null;
let idbRevCounter = 0;

function getSharedFallbackRevMap(): Map<string, string> {
  const g = globalThis as unknown as { __yubaoIdbRevMap?: Map<string, string> };
  if (!g.__yubaoIdbRevMap) g.__yubaoIdbRevMap = new Map();
  return g.__yubaoIdbRevMap;
}

function readCrossTabStoreRev(store: StoreName): string {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const val = localStorage.getItem(`yubao-idb-rev:${store}`);
      if (val !== null) return val;
    }
  } catch {
    // ignore restricted storage
  }
  return getSharedFallbackRevMap().get(store) ?? '0';
}

function bumpCrossTabStoreRev(store: StoreName): string {
  idbRevCounter += 1;
  const rev = `${Date.now().toString(36)}-${idbRevCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  getSharedFallbackRevMap().set(store, rev);
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(`yubao-idb-rev:${store}`, rev);
    }
  } catch {
    // ignore restricted storage
  }
  return rev;
}

function cloneCachedValue<T>(val: T): T {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(val);
    } catch {
      // fall through
    }
  }
  return JSON.parse(JSON.stringify(val)) as T;
}

export function invalidateDbReadCache(store?: StoreName): void {
  if (!store) {
    dbSingletonCache.clear();
    dbCardsAllCache = null;
    return;
  }
  if (store === 'cards') {
    dbCardsAllCache = null;
    return;
  }
  if (ENCRYPTED_IDB_STORES.has(store)) {
    const prefix = `${store}:`;
    for (const k of Array.from(dbSingletonCache.keys())) {
      if (k.startsWith(prefix)) dbSingletonCache.delete(k);
    }
  }
}

interface EncryptedIdbEnvelope {
  id: string;
  __enc: string;
}

function isEncryptedIdbEnvelope(val: unknown): val is EncryptedIdbEnvelope {
  if (!val || typeof val !== 'object') return false;
  const rec = val as Record<string, unknown>;
  return (
    typeof rec.__enc === 'string' &&
    (rec.__enc.startsWith(AES_GCM_ENVELOPE_PREFIX) || rec.__enc.startsWith(LOCAL_ENVELOPE_PREFIX))
  );
}

async function sealIdbRecordIfSensitive(store: StoreName, val: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!ENCRYPTED_IDB_STORES.has(store) || isEncryptedIdbEnvelope(val)) return val;
  const id = String(val.id ?? (store === 'settings' ? 'user' : 'main'));
  const ciphertext = await encryptSensitiveRecordAesGcm(`idb:${store}`, val);
  return { id, __enc: ciphertext };
}

async function unsealIdbRecordIfSensitive(
  rawDb: IDBPDatabase<YubaoLangDb>,
  store: StoreName,
  raw: unknown,
): Promise<unknown> {
  if (!raw || !ENCRYPTED_IDB_STORES.has(store)) return raw;
  if (isEncryptedIdbEnvelope(raw)) {
    const dec = await decryptSensitiveRecordAesGcm<Record<string, unknown>>(`idb:${store}`, raw.__enc);
    return dec.ok ? dec.data : undefined;
  }
  // Migration tự động không mất dữ liệu cũ (YL-133): đọc nguyên vẹn bản ghi plaintext cũ và tự nâng cấp tại chỗ sang AES-256-GCM
  if (typeof raw === 'object') {
    try {
      const sealed = await sealIdbRecordIfSensitive(store, raw as Record<string, unknown>);
      await rawDb.put(store, sealed as never);
    } catch {
      // không chặn luồng đọc nếu storage tạm thời chỉ-đọc
    }
  }
  return raw;
}

export function isRecoverableIdbConnectionError(err: unknown): boolean {
  if (!err) return false;
  const name =
    err instanceof Error
      ? err.name
      : typeof (err as { name?: unknown }).name === 'string'
        ? String((err as { name?: unknown }).name)
        : '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /InvalidStateError|TransactionInactiveError|AbortError/i.test(name) ||
    /database connection is closing|connection is closing|transaction has finished/i.test(msg)
  );
}

/**
 * Bọc `IDBPDatabase` bằng tầng mã hoá Web Crypto AES-256-GCM trong suốt cho các store nhạy cảm
 * (`settings`, `progress` — YL-133). Toàn bộ caller hiện hữu (`srsEngine`, `authService`, ...)
 * tự động mã hoá khi ghi, giải mã + di trú bản cũ khi đọc, và tự mở lại kết nối 1 lần khi IDB
 * đóng đột ngột (`InvalidStateError: The database connection is closing` — D1).
 */
function wrapEncryptedDb(rawDb: IDBPDatabase<YubaoLangDb>): IDBPDatabase<YubaoLangDb> {
  let currentRawDb = rawDb;
  const withReconnectRetry = async <T>(op: (dbRef: IDBPDatabase<YubaoLangDb>) => Promise<T>): Promise<T> => {
    try {
      return await op(currentRawDb);
    } catch (err) {
      if (!isRecoverableIdbConnectionError(err)) throw err;
      resetDbHandle();
      currentRawDb = await getRawDb();
      return await op(currentRawDb);
    }
  };

  const wrapper = {
    get version() {
      return currentRawDb.version;
    },
    get objectStoreNames() {
      return currentRawDb.objectStoreNames;
    },
    async get(store: StoreName, key: string) {
      if (ENCRYPTED_IDB_STORES.has(store)) {
        const cacheKey = `${store}:${key}`;
        const curRev = readCrossTabStoreRev(store);
        const hit = dbSingletonCache.get(cacheKey);
        if (hit && hit.rev === curRev) {
          return cloneCachedValue(hit.val);
        }
        const resolved = await withReconnectRetry(async (dbRef) => {
          const raw = await dbRef.get(store, key as never);
          return await unsealIdbRecordIfSensitive(dbRef, store, raw);
        });
        if (resolved !== undefined) {
          dbSingletonCache.set(cacheKey, { val: cloneCachedValue(resolved), rev: readCrossTabStoreRev(store) });
        }
        return resolved;
      }
      return await withReconnectRetry(async (dbRef) => {
        const raw = await dbRef.get(store, key as never);
        return await unsealIdbRecordIfSensitive(dbRef, store, raw);
      });
    },
    async getAll(store: StoreName) {
      if (store === 'cards' && dbCardsAllCache !== null) {
        return dbCardsAllCache.map((c) => ({ ...c, tags: [...c.tags], card: { ...c.card } }));
      }
      return await withReconnectRetry(async (dbRef) => {
        const all = await dbRef.getAll(store);
        if (store === 'cards') {
          dbCardsAllCache = (all as SrsCardRecord[]).map((c) => ({ ...c, tags: [...c.tags], card: { ...c.card } }));
          return all;
        }
        if (!ENCRYPTED_IDB_STORES.has(store)) return all;
        const out: unknown[] = [];
        for (const item of all) {
          const plain = await unsealIdbRecordIfSensitive(dbRef, store, item);
          if (plain !== undefined) out.push(plain);
        }
        return out;
      });
    },
    async put(store: StoreName, val: Record<string, unknown>) {
      const toWrite = await sealIdbRecordIfSensitive(store, val);
      const res = await withReconnectRetry((dbRef) => dbRef.put(store, toWrite as never));
      if (ENCRYPTED_IDB_STORES.has(store)) {
        const id = String(val.id ?? (store === 'settings' ? 'user' : 'main'));
        const nextRev = bumpCrossTabStoreRev(store);
        if (isEncryptedIdbEnvelope(val)) {
          dbSingletonCache.delete(`${store}:${id}`);
        } else {
          dbSingletonCache.set(`${store}:${id}`, { val: cloneCachedValue(val), rev: nextRev });
        }
      } else if (store === 'cards') {
        dbCardsAllCache = null;
      }
      return res;
    },
    async delete(store: StoreName, key: string) {
      const res = await withReconnectRetry((dbRef) => dbRef.delete(store, key as never));
      if (ENCRYPTED_IDB_STORES.has(store)) {
        bumpCrossTabStoreRev(store);
        dbSingletonCache.delete(`${store}:${key}`);
      } else if (store === 'cards') {
        dbCardsAllCache = null;
      }
      return res;
    },
    async clear(store: StoreName) {
      const res = await withReconnectRetry((dbRef) => dbRef.clear(store));
      if (ENCRYPTED_IDB_STORES.has(store)) bumpCrossTabStoreRev(store);
      invalidateDbReadCache(store);
      return res;
    },
    transaction(names: StoreName | StoreName[], mode?: IDBTransactionMode) {
      const list = Array.isArray(names) ? names : [names];
      const hasEncrypted = list.some((n) => ENCRYPTED_IDB_STORES.has(n));
      if (!hasEncrypted) {
        if (list.includes('cards') && mode === 'readwrite') {
          dbCardsAllCache = null;
        }
        const tx = currentRawDb.transaction(names as never, mode as never);
        if (list.includes('cards') && mode === 'readwrite' && tx?.done) {
          void tx.done.finally(() => {
            dbCardsAllCache = null;
          });
        }
        return tx;
      }
      // Khi giao dịch có chứa store mã hoá AES-256-GCM (`settings`/`progress`), thực thi từng thao tác
      // qua `withReconnectRetry` và đợi hoàn tất trong `tx.done` để tránh `TransactionInactiveError` trên Safari/fake-indexeddb
      // khi `crypto.subtle` chạy bất đồng bộ giữa các bước trong cùng vòng lặp.
      const pendingOps: Promise<unknown>[] = [];

      return {
        objectStore(store: StoreName) {
          return {
            put(val: Record<string, unknown>) {
              const op = (async () => {
                const toWrite = await sealIdbRecordIfSensitive(store, val);
                const res = await withReconnectRetry((dbRef) => dbRef.put(store, toWrite as never));
                if (ENCRYPTED_IDB_STORES.has(store)) {
                  const id = String(val.id ?? (store === 'settings' ? 'user' : 'main'));
                  const nextRev = bumpCrossTabStoreRev(store);
                  if (isEncryptedIdbEnvelope(val)) {
                    dbSingletonCache.delete(`${store}:${id}`);
                  } else {
                    dbSingletonCache.set(`${store}:${id}`, { val: cloneCachedValue(val), rev: nextRev });
                  }
                } else if (store === 'cards') {
                  dbCardsAllCache = null;
                }
                return res;
              })();
              pendingOps.push(op);
              return op;
            },
            get(key: string) {
              return wrapper.get(store, key);
            },
            getAll() {
              return wrapper.getAll(store);
            },
            clear() {
              const op = wrapper.clear(store);
              pendingOps.push(op);
              return op;
            },
          };
        },
        get done() {
          return Promise.all(pendingOps).then(() => undefined);
        },
      };
    },
  };

  return new Proxy(rawDb as unknown as Record<string, unknown>, {
    get(_target, prop, receiver) {
      if (prop in wrapper) {
        return (wrapper as Record<PropertyKey, unknown>)[prop];
      }
      const v = Reflect.get(currentRawDb as unknown as Record<string, unknown>, prop, receiver);
      return typeof v === 'function' ? v.bind(currentRawDb) : v;
    },
  }) as unknown as IDBPDatabase<YubaoLangDb>;
}

export type DbBackendMode = 'indexeddb' | 'memory-fallback';

let activeDbBackend: DbBackendMode = 'indexeddb';
let memoryFallbackReason: string | null = null;
let rawDbPromise: Promise<IDBPDatabase<YubaoLangDb>> | null = null;
let dbPromise: Promise<IDBPDatabase<YubaoLangDb>> | null = null;

export function getDbBackendMode(): DbBackendMode {
  return activeDbBackend;
}

export function isUsingMemoryFallbackDb(): boolean {
  return activeDbBackend === 'memory-fallback';
}

export function getMemoryFallbackReason(): string | null {
  return memoryFallbackReason;
}

function getRawDb(): Promise<IDBPDatabase<YubaoLangDb>> {
  if (!rawDbPromise) {
    if (typeof indexedDB === 'undefined') {
      activeDbBackend = 'memory-fallback';
      memoryFallbackReason = 'indexeddb-unavailable';
      recordIdbWriteFailure('openDB', 'db:indexeddbUnavailable', new Error('IndexedDB is unavailable'));
      rawDbPromise = Promise.resolve(createMemoryFallbackDb());
    } else {
      activeDbBackend = 'indexeddb';
      memoryFallbackReason = null;
      const handleOpenFailure = (err: unknown): IDBPDatabase<YubaoLangDb> => {
        activeDbBackend = 'memory-fallback';
        memoryFallbackReason = err instanceof Error ? err.message : String(err || 'openDB failed');
        recordIdbWriteFailure('openDB', 'db:openFallbackRam', err);
        return createMemoryFallbackDb();
      };
      try {
        rawDbPromise = openDB<YubaoLangDb>(YUBAO_DB_NAME, YUBAO_DB_VERSION, {
          upgrade(db, oldVersion) {
            if (oldVersion < 1) {
              if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'key' });
              if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'id' });
              if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
            } else {
              // Đảm bảo tương thích phòng thủ nếu v1 thiếu store nào
              if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'key' });
              if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'id' });
              if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
            }
            // Nâng cấp v1 -> v2 (YL-082): bổ sung 3 store mở rộng mà giữ nguyên 100% dữ liệu cards/progress/settings cũ
            if (oldVersion < 2) {
              if (!db.objectStoreNames.contains('attemptLog')) {
                const attemptStore = db.createObjectStore('attemptLog', { keyPath: 'id' });
                attemptStore.createIndex('byTs', 'ts');
                attemptStore.createIndex('bySession', 'sessionId');
                attemptStore.createIndex('byDiagCode', 'diagCode');
                attemptStore.createIndex('byScope', 'scope');
              }
              if (!db.objectStoreNames.contains('weaknessProfile')) {
                const weakStore = db.createObjectStore('weaknessProfile', { keyPath: 'key' });
                weakStore.createIndex('byScope', 'scope');
                weakStore.createIndex('byStatus', 'status');
              }
              if (!db.objectStoreNames.contains('fsrsReviewLog')) {
                const reviewStore = db.createObjectStore('fsrsReviewLog', { keyPath: 'id' });
                reviewStore.createIndex('byScope', 'scope');
                reviewStore.createIndex('byCardKey', 'cardKey');
                reviewStore.createIndex('byReviewTs', 'reviewTs');
              }
            }
          },
          blocking() {
            // Tab khác yêu cầu nâng cấp phiên bản DB -> nhả handle cũ để lượt đọc/ghi kế mở lại sạch (D1)
            resetDbHandle();
          },
          terminated() {
            // Trình duyệt tự đóng kết nối IDB bất thường (Safari/iOS/WebView) -> xoá cache handle để tự mở lại (D1)
            resetDbHandle();
          },
        }).catch(handleOpenFailure);
      } catch (syncErr) {
        rawDbPromise = Promise.resolve(handleOpenFailure(syncErr));
      }
    }
  }
  return rawDbPromise;
}

export function getDb(): Promise<IDBPDatabase<YubaoLangDb>> {
  if (!dbPromise) {
    dbPromise = getRawDb().then((raw) => wrapEncryptedDb(raw));
  }
  return dbPromise;
}

/** Đọc bản ghi THÔ trực tiếp trong store nền (không giải mã) — phục vụ kiểm định YL-133 xác nhận không lộ plaintext trên đĩa. */
export async function readRawIdbRecord(store: StoreName, key: string): Promise<unknown> {
  const rawDb = await getRawDb();
  return await rawDb.get(store, key as never);
}

/** Ghi bản ghi THÔ trực tiếp vào store nền (không mã hoá) — phục vụ test giả lập dữ liệu plaintext cũ để kiểm di trú YL-133. */
export async function writeRawIdbRecordForTests(store: StoreName, val: Record<string, unknown>): Promise<void> {
  const rawDb = await getRawDb();
  await rawDb.put(store, val as never);
  invalidateDbReadCache(store);
}

const dbClearedListeners = new Set<() => void>();

/** Đăng ký callback chạy khi DB bị reset/xóa sạch (chuyển tài khoản, test reset) để xóa cache trạng thái phụ thuộc settings. */
export function onDbCleared(cb: () => void): () => void {
  dbClearedListeners.add(cb);
  return () => {
    dbClearedListeners.delete(cb);
  };
}

function notifyDbCleared(): void {
  for (const cb of dbClearedListeners) {
    try {
      cb();
    } catch {
      /* ignore */
    }
  }
}

export function resetDbHandle(): void {
  rawDbPromise = null;
  dbPromise = null;
  activeDbBackend = 'indexeddb';
  memoryFallbackReason = null;
  invalidateDbReadCache();
  notifyDbCleared();
}

/** Xóa sạch toàn bộ bản ghi học tập trong IndexedDB (dùng khi đăng xuất / chuyển tài khoản — DT2-057 / YL-082). */
export async function clearAllDbStores(): Promise<void> {
  const db = await getDb();
  const presentStores = ALL_STORE_NAMES.filter((name) => !db.objectStoreNames || db.objectStoreNames.contains(name));
  // Xóa từng store qua `db.clear(name)` để tương thích tuyệt đối cả store mã hoá (YL-133) lẫn store thường, không bị IDB auto-commit giữa chừng
  await Promise.all(presentStores.map((name) => db.clear(name)));
  invalidateDbReadCache();
  notifyDbCleared();
}
