import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card as FsrsCard } from 'ts-fsrs';
import type { CardFacet, ExampleSentence } from '../types/curriculum';

export type ActiveLanguage = 'zh' | 'en' | 'ja';
export type CurriculumTrack = 'co-ban' | 'bct' | 'nang-cao';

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
}

export const CURRENT_ONBOARDING_VERSION = 2;

export interface SettingsRecord {
  id: 'user';
  learnerName: string;
  activeLang: ActiveLanguage;
  track: CurriculumTrack;
  onboardingDone: boolean;
  onboardingVersion?: number;
  reason?: string;
  startingLevel?: number; // 1..5
  dailyGoalMinutes: 5 | 10 | 15 | 20;
  pinyinMode: 'all' | 'new' | 'off';
  theme: 'light' | 'dark';
  updatedAt: string;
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

export function resetDbHandle(): void {
  dbPromise = null;
}
