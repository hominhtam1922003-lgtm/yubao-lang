import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card as FsrsCard } from 'ts-fsrs';
import type { CardFacet, ExampleSentence } from '../types/curriculum';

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
  /** Mốc tombstone xóa toàn bộ tiến độ (ISO) — thắng merge union/max để chặn hồi sinh dữ kiện cũ (DT2-076). */
  resetTombstoneAt?: string;
}

export const CURRENT_ONBOARDING_VERSION = 2;

export type SettingsFieldKey =
  | 'learnerName'
  | 'activeLang'
  | 'track'
  | 'ageBand'
  | 'sessionLimitMinutes'
  | 'lockedTracks'
  | 'voiceCloudAllowed'
  | 'onboardingDone'
  | 'onboardingVersion'
  | 'reason'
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
  onboardingDone: boolean;
  onboardingVersion?: number;
  reason?: string;
  startingLevel?: number; // 1..5
  dailyGoalMinutes: 5 | 10 | 15 | 20;
  pinyinMode: 'all' | 'new' | 'off';
  theme: 'light' | 'dark';
  updatedAt: string;
  /** Mốc thời gian sửa đổi từng trường để merge settings theo trường (DT2-057). */
  fieldUpdatedAt?: Partial<Record<SettingsFieldKey, string>>;
}

interface YubaoLangDb extends DBSchema {
  cards: { key: string; value: SrsCardRecord };
  progress: { key: 'main'; value: ProgressRecord };
  settings: { key: 'user'; value: SettingsRecord };
}

type StoreName = 'cards' | 'progress' | 'settings';

/**
 * Bộ lưu trữ dự phòng trong RAM khi IndexedDB bị trình duyệt chặn (Safari ẩn danh / WebView bị khóa / lỗi quota).
 * Giúp ứng dụng LUÔN chạy mượt mà không bao giờ trắng màn hình!
 */
function createMemoryFallbackDb(): IDBPDatabase<YubaoLangDb> {
  const stores: Record<StoreName, Map<string, unknown>> = {
    cards: new Map(),
    progress: new Map(),
    settings: new Map(),
  };
  const keyOf = (store: StoreName, val: Record<string, unknown>): string =>
    store === 'cards' ? String(val.key ?? '') : String(val.id ?? 'main');

  const api = {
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

let dbPromise: Promise<IDBPDatabase<YubaoLangDb>> | null = null;

export function getDb(): Promise<IDBPDatabase<YubaoLangDb>> {
  if (!dbPromise) {
    if (typeof indexedDB === 'undefined') {
      dbPromise = Promise.resolve(createMemoryFallbackDb());
    } else {
      dbPromise = openDB<YubaoLangDb>('yubao-lang-db-v1', 1, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'key' });
          if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
        },
      }).catch(() => createMemoryFallbackDb());
    }
  }
  return dbPromise;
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
  dbPromise = null;
  notifyDbCleared();
}

/** Xóa sạch toàn bộ bản ghi học tập trong IndexedDB (dùng khi đăng xuất / chuyển tài khoản — DT2-057). */
export async function clearAllDbStores(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['cards', 'progress', 'settings'], 'readwrite');
  await tx.objectStore('cards').clear();
  await tx.objectStore('progress').clear();
  await tx.objectStore('settings').clear();
  await tx.done;
  notifyDbCleared();
}
