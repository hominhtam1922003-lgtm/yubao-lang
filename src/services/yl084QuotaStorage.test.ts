/**
 * Bộ kiểm thử tự động tầng Engine cho YL-084 (+ DT2-049 & YL-055 theo SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md):
 * 1. DT2-049 (rơi RAM không im lặng): khi `indexedDB` không khả dụng hoặc `openDB` lỗi bảo mật,
 *    `isUsingMemoryFallbackDb() === true`, `getDbBackendMode() === 'memory-fallback'`,
 *    `getStorageDiagnostics().degraded === true` và `idbWriteFailureCount >= 1`.
 * 2. YL-084 (`safeDbPut` cứu hộ QuotaExceededError 1 lần):
 *    - Lần 1 ném `QuotaExceededError`, lần 2 thành công -> gọi xả cache media tĩnh (`SW_AUDIO_CACHE_NAME` + `SW_STROKES_CACHE_NAME`),
 *      thử ghi lại đúng 1 lần, trả `true` và 0 mất dữ liệu tiến độ.
 *    - Cả 2 lần đều ném `QuotaExceededError` -> dừng ngay sau đúng 1 lần retry (0 vòng lặp vô hạn),
 *      trả `false`, tăng `idbWriteFailureCount` lên 1 và bật cờ `degraded`.
 * 3. YL-055 (`probeStorageEphemerality` Safari 17+ Private Mode & áp lực quota >= 80%):
 *    - Safari UA + quota 50 MiB (< 120 MiB) -> `suspectedPrivateMode === true`.
 *    - Safari UA + quota 1 GB hoặc Chrome Desktop + quota 50 MiB -> `suspectedPrivateMode === false` (0 dương tính giả).
 *    - `usageRatio >= 0.8` -> tự động kích hoạt xả cache media (`purgedMediaCaches === true`), không đụng `localStorage`/`IndexedDB`.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME } from '../config/releaseVersion';
import {
  getDb,
  getDbBackendMode,
  getMemoryFallbackReason,
  isUsingMemoryFallbackDb,
  resetDbHandle,
  type ProgressRecord,
} from './db';
import { safeDbPut } from './srsEngine';
import {
  getStorageDiagnostics,
  isQuotaExceededError,
  probeStorageEphemerality,
  resetStorageDiagnosticsForTests,
} from './storageGuard';

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  return map;
}

const SAMPLE_PROGRESS: ProgressRecord = {
  id: 'main',
  xp: 240,
  weeklyXp: 80,
  weeklyResetKey: '2026-W50',
  gems: 150,
  streak: 4,
  bestStreak: 6,
  freezesLeft: 1,
  dailyXp: 40,
  dailyXpDate: '2026-12-09',
  activeDates: ['2026-12-08', '2026-12-09'],
  frozenDates: [],
  completedLessons: ['zh:t1:s1'],
  totalReviews: 12,
  updatedAt: '2026-12-09T10:00:00.000Z',
};

describe('YL-084 / DT2-049 / YL-055: Engine chặn thất bại im lặng quota, rơi RAM IDB & Duyệt riêng tư', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetDbHandle();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
  });

  it('DT2-049: khi IndexedDB bị chặn hoặc openDB lỗi -> rơi RAM có báo động rõ ràng (không im lặng)', async () => {
    // Ca 1: indexedDB = undefined (Safari Private cũ / WebView khoá storage)
    vi.stubGlobal('indexedDB', undefined);
    resetDbHandle();

    const db = await getDb();
    expect(db).toBeTruthy();
    expect(isUsingMemoryFallbackDb()).toBe(true);
    expect(getDbBackendMode()).toBe('memory-fallback');
    expect(getMemoryFallbackReason()).toBe('indexeddb-unavailable');

    const diag1 = getStorageDiagnostics();
    expect(diag1.degraded).toBe(true);
    expect(diag1.idbWriteFailureCount).toBeGreaterThanOrEqual(1);
    expect(diag1.lastFailure?.context).toBe('db:indexeddbUnavailable');

    // Ca 2: indexedDB tồn tại nhưng open() ném SecurityError
    resetStorageDiagnosticsForTests();
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new DOMException('SecurityError: The operation is insecure.', 'SecurityError');
      },
    });
    resetDbHandle();

    await getDb();
    expect(isUsingMemoryFallbackDb()).toBe(true);
    expect(getMemoryFallbackReason()).toContain('SecurityError');
    const diag2 = getStorageDiagnostics();
    expect(diag2.degraded).toBe(true);
    expect(diag2.idbWriteFailureCount).toBe(1);
    expect(diag2.lastFailure?.context).toBe('db:openFallbackRam');
  });

  it('YL-084: safeDbPut gặp QuotaExceededError -> tự xả cache media tĩnh + retry đúng 1 lần; nếu vẫn đầy thì dừng và bật cảnh báo', async () => {
    expect(isQuotaExceededError(new DOMException('Quota exceeded', 'QuotaExceededError'))).toBe(true);
    expect(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' })).toBe(true);
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError(new Error('Normal error'))).toBe(false);

    const deletedCaches: string[] = [];
    vi.stubGlobal('caches', {
      delete: vi.fn(async (name: string) => {
        deletedCaches.push(name);
        return true;
      }),
    });

    // Ca A: Lần 1 ném QuotaExceededError, lần 2 ghi thành công -> cứu được tiến độ, 0 mất dữ liệu!
    let putCallsA = 0;
    const mockDbRecoverable = {
      put: vi.fn(async () => {
        putCallsA += 1;
        if (putCallsA === 1) {
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        }
        return 'main';
      }),
    } as unknown as Awaited<ReturnType<typeof getDb>>;

    const okA = await safeDbPut(mockDbRecoverable, 'progress', SAMPLE_PROGRESS, 'test:quotaRecover');
    expect(okA).toBe(true);
    expect(putCallsA).toBe(2);
    expect(deletedCaches).toContain(SW_AUDIO_CACHE_NAME);
    expect(deletedCaches).toContain(SW_STROKES_CACHE_NAME);
    expect(getStorageDiagnostics().idbWriteFailureCount).toBe(0);

    // Ca B: Cả 2 lần đều ném QuotaExceededError -> dừng ngay sau đúng 1 lần retry (0 vòng lặp vô hạn) + báo degraded
    let putCallsB = 0;
    const mockDbAlwaysFull = {
      put: vi.fn(async () => {
        putCallsB += 1;
        throw new DOMException('Disk full', 'QuotaExceededError');
      }),
    } as unknown as Awaited<ReturnType<typeof getDb>>;

    const okB = await safeDbPut(mockDbAlwaysFull, 'progress', SAMPLE_PROGRESS, 'test:quotaStillFull');
    expect(okB).toBe(false);
    expect(putCallsB).toBe(2);
    const diagB = getStorageDiagnostics();
    expect(diagB.degraded).toBe(true);
    expect(diagB.idbWriteFailureCount).toBe(1);
    expect(diagB.lastFailure?.context).toBe('test:quotaStillFull:afterMediaPurge');
  });

  it('YL-055 & YL-084: probeStorageEphemerality nhận diện đúng Safari Private (< 120 MiB), 0 dương tính giả, và tự xả media khi >= 80%', async () => {
    const safariUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const chromeDesktopUa =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

    // 1) Safari 17+ Private (quota 50 MiB < 120 MiB) -> suspectedPrivateMode = true
    const privRes = await probeStorageEphemerality({
      userAgent: safariUa,
      storageApi: { estimate: async () => ({ usage: 2_000_000, quota: 50_000_000 }) },
    });
    expect(privRes.suspectedPrivateMode).toBe(true);
    expect(privRes.quotaPressureHigh).toBe(false);
    expect(getStorageDiagnostics().suspectedPrivateMode).toBe(true);

    // 2) Safari thường (quota 1 GB) -> suspectedPrivateMode = false
    const normalSafari = await probeStorageEphemerality({
      userAgent: safariUa,
      storageApi: { estimate: async () => ({ usage: 5_000_000, quota: 1_000_000_000 }) },
    });
    expect(normalSafari.suspectedPrivateMode).toBe(false);

    // 3) Chrome Desktop dù quota nhỏ 50 MiB -> suspectedPrivateMode = false (0 dương tính giả)
    const chromeRes = await probeStorageEphemerality({
      userAgent: chromeDesktopUa,
      storageApi: { estimate: async () => ({ usage: 1_000_000, quota: 50_000_000 }) },
    });
    expect(chromeRes.suspectedPrivateMode).toBe(false);

    // 4) Áp lực quota >= 80% -> tự xả cache media tĩnh và giữ nguyên localStorage tiến độ
    localStorage.setItem('yubao-user-progress-keep', 'alive');
    const deleted: string[] = [];
    let estCalls = 0;
    const highPressureRes = await probeStorageEphemerality({
      userAgent: chromeDesktopUa,
      storageApi: {
        estimate: async () => {
          estCalls += 1;
          // Lần 1 & 2 (trong probe + checkQuota): 85%; lần 3 (đọc lại sau xả): 35%
          return estCalls <= 2
            ? { usage: 85_000_000, quota: 100_000_000 }
            : { usage: 35_000_000, quota: 100_000_000 };
        },
      },
      cachesApi: {
        delete: async (name) => {
          deleted.push(name);
          return true;
        },
      },
    });
    expect(highPressureRes.purgedMediaCaches).toBe(true);
    expect(highPressureRes.quotaPressureHigh).toBe(false);
    expect(deleted).toEqual([SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME]);
    expect(localStorage.getItem('yubao-user-progress-keep')).toBe('alive');
  });
});
