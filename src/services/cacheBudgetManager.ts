/**
 * Quản Lý Trần Dung Lượng Cache (LRU) & Quyền Lưu Bền Trình Duyệt (`cacheBudgetManager.ts` — DT2-019):
 * - Đọc trần cấu hình từ MỘT nguồn duy nhất `CACHE_BUDGET_CONFIG` trong `src/config/releaseVersion.ts`
 *   (tách trần riêng cho `audio`, `strokes` và `shell`).
 * - Dọn cache theo chuẩn LRU thật: chạm mục nào đẩy mục đó lên cuối hàng (mới dùng nhất); khi chạm trần
 *   `maxEntries` HOẶC `maxBytes` thì dọn từ đầu hàng (ít dùng nhất).
 * - TUYỆT ĐỐI không bao giờ đụng vào IndexedDB tiến độ (`yubao-lang-db`) hay `localStorage` dữ kiện học/sao lưu.
 * - Gọi `navigator.storage.persist()` đúng thời điểm (sau tương tác đầu tiên hoặc sau đăng nhập)
 *   và đọc `navigator.storage.estimate()` ghi vào chẩn đoán bộ nhớ để theo dõi rủi ro đầy bộ nhớ iOS/Safari.
 */
import { CACHE_BUDGET_CONFIG, type ManagedCacheBucket } from '../config/releaseVersion';
import {
  checkQuotaAndPurgeMediaCaches,
  probeStorageEphemerality,
  type StorageQuotaPurgeResult,
} from './storageGuard';
import { getTrustedNowIso } from './trustedClock';

export { CACHE_BUDGET_CONFIG, type ManagedCacheBucket };
export const CRITICAL_PURGE_QUOTA_RATIO = 0.8;

export type PersistTriggerSource = 'first-interaction' | 'post-login' | 'manual';

export interface StorageEstimateSnapshot {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  usageRatio: number;
  usageMb: number;
  quotaMb: number;
  estimatedAt: string;
}

export interface StoragePersistenceDiagnostics {
  persistSupported: boolean;
  persisted: boolean;
  requested: boolean;
  lastTrigger: PersistTriggerSource | null;
  lastRequestedAt: string | null;
  estimate: StorageEstimateSnapshot | null;
  lastTrimSummary: Record<
    ManagedCacheBucket,
    { evictedCount: number; remainingCount: number; remainingBytes: number; trimmedAt: string } | null
  >;
}

export interface CacheLike {
  keys(): Promise<readonly { url: string }[]>;
  match(request: string | { url: string }): Promise<Response | undefined>;
  put(request: string | { url: string }, response: Response): Promise<void>;
  delete(request: string | { url: string }): Promise<boolean>;
}

export interface CacheStorageLike {
  open(cacheName: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(cacheName: string): Promise<boolean>;
}

export interface NavigatorStorageLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

let diagnostics: StoragePersistenceDiagnostics = {
  persistSupported: false,
  persisted: false,
  requested: false,
  lastTrigger: null,
  lastRequestedAt: null,
  estimate: null,
  lastTrimSummary: {
    audio: null,
    strokes: null,
    shell: null,
  },
};

let interactionHookInstalled = false;

function resolveNavigatorStorage(override?: NavigatorStorageLike | null): NavigatorStorageLike | null {
  if (override !== undefined) return override;
  try {
    const nav = (globalThis as unknown as { navigator?: { storage?: NavigatorStorageLike } }).navigator;
    return nav?.storage ?? null;
  } catch {
    return null;
  }
}

function resolveCacheStorage(override?: CacheStorageLike | null): CacheStorageLike | null {
  if (override !== undefined) return override;
  try {
    const c = (globalThis as unknown as { caches?: CacheStorageLike }).caches;
    return c && typeof c.open === 'function' ? c : null;
  } catch {
    return null;
  }
}

async function estimateResponseBytes(res: Response | undefined): Promise<number> {
  if (!res) return 0;
  try {
    const cl = res.headers?.get?.('content-length');
    if (cl) {
      const parsed = Number(cl);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    const clone = typeof res.clone === 'function' ? res.clone() : res;
    if (typeof clone.arrayBuffer === 'function') {
      const buf = await clone.arrayBuffer();
      return buf.byteLength;
    }
    if (typeof clone.text === 'function') {
      const txt = await clone.text();
      return txt.length;
    }
  } catch {
    // Fallback ước lượng an toàn khi response opaque
  }
  return 16 * 1024;
}

/**
 * Đưa 1 mục tài nguyên (audio / strokes / shell) vào đúng Cache Storage có kiểm soát trần LRU (DT2-019):
 * - Nếu URL đã có sẵn thì xóa cũ trước rồi ghi lại để đẩy lên vị trí "mới dùng nhất" (cuối danh sách `keys()`).
 * - Ngay sau khi ghi sẽ cưỡng chế cắt LRU nếu vượt `maxEntries` hoặc `maxBytes`.
 */
export async function putAssetInBudgetedCache(
  bucket: ManagedCacheBucket,
  url: string,
  response: Response,
  opts?: {
    cachesApi?: CacheStorageLike | null;
    maxEntriesOverride?: number;
    maxBytesOverride?: number;
  },
): Promise<{
  stored: boolean;
  evictedUrls: string[];
  remainingCount: number;
  remainingBytes: number;
}> {
  const cachesApi = resolveCacheStorage(opts?.cachesApi);
  if (!cachesApi) {
    return { stored: false, evictedUrls: [], remainingCount: 0, remainingBytes: 0 };
  }
  const spec = CACHE_BUDGET_CONFIG[bucket];
  const cache = await cachesApi.open(spec.cacheName);
  // Xóa trước nếu đã tồn tại để vị trí trong `cache.keys()` phản ánh đúng thứ tự dùng gần nhất (LRU)
  await cache.delete(url).catch(() => false);
  await cache.put(url, response);
  const trim = await enforceCacheBudgetLru(bucket, {
    cachesApi,
    maxEntriesOverride: opts?.maxEntriesOverride,
    maxBytesOverride: opts?.maxBytesOverride,
  });
  return {
    stored: true,
    evictedUrls: trim.evictedUrls,
    remainingCount: trim.remainingCount,
    remainingBytes: trim.remainingBytes,
  };
}

/**
 * Đánh dấu 1 mục vừa được sử dụng lại (cache hit) để đẩy lên cuối hàng LRU, tránh bị dọn nhầm.
 */
export async function touchAssetInBudgetedCache(
  bucket: ManagedCacheBucket,
  url: string,
  opts?: { cachesApi?: CacheStorageLike | null },
): Promise<boolean> {
  const cachesApi = resolveCacheStorage(opts?.cachesApi);
  if (!cachesApi) return false;
  const cache = await cachesApi.open(CACHE_BUDGET_CONFIG[bucket].cacheName);
  const hit = await cache.match(url);
  if (!hit) return false;
  const copy = typeof hit.clone === 'function' ? hit.clone() : hit;
  await cache.delete(url).catch(() => false);
  await cache.put(url, copy);
  return true;
}

/**
 * Cưỡng chế trần dung lượng LRU cho 1 ngăn cache (`audio` | `strokes` | `shell`) — DT2-019:
 * - Dọn từ mục đầu danh sách (ít dùng gần nhất) cho tới khi `count <= maxEntries` VÀ `totalBytes <= maxBytes`.
 * - Chỉ đụng đúng tên cache của tài nguyên tĩnh, TUYỆT ĐỐI không đụng IndexedDB tiến độ hay localStorage.
 */
export async function enforceCacheBudgetLru(
  bucket: ManagedCacheBucket,
  opts?: {
    cachesApi?: CacheStorageLike | null;
    maxEntriesOverride?: number;
    maxBytesOverride?: number;
  },
): Promise<{
  cacheName: string;
  evictedUrls: string[];
  remainingCount: number;
  remainingBytes: number;
}> {
  const spec = CACHE_BUDGET_CONFIG[bucket];
  const maxEntries = Math.max(1, opts?.maxEntriesOverride ?? spec.maxEntries);
  const maxBytes = Math.max(1024, opts?.maxBytesOverride ?? spec.maxBytes);
  const cachesApi = resolveCacheStorage(opts?.cachesApi);
  if (!cachesApi) {
    return { cacheName: spec.cacheName, evictedUrls: [], remainingCount: 0, remainingBytes: 0 };
  }

  const cache = await cachesApi.open(spec.cacheName);
  const keys = Array.from(await cache.keys());
  const sizes: number[] = [];
  let totalBytes = 0;

  for (const req of keys) {
    const res = await cache.match(req);
    const sz = await estimateResponseBytes(res);
    sizes.push(sz);
    totalBytes += sz;
  }

  const evictedUrls: string[] = [];
  let remainingCount = keys.length;
  let idx = 0;

  while (idx < keys.length && (remainingCount > maxEntries || totalBytes > maxBytes)) {
    const req = keys[idx];
    const sz = sizes[idx];
    await cache.delete(req).catch(() => false);
    evictedUrls.push(req.url);
    remainingCount -= 1;
    totalBytes = Math.max(0, totalBytes - sz);
    idx += 1;
  }

  diagnostics.lastTrimSummary[bucket] = {
    evictedCount: evictedUrls.length,
    remainingCount,
    remainingBytes: totalBytes,
    trimmedAt: getTrustedNowIso(),
  };

  return {
    cacheName: spec.cacheName,
    evictedUrls,
    remainingCount,
    remainingBytes: totalBytes,
  };
}

export async function enforceAllCacheBudgets(opts?: {
  cachesApi?: CacheStorageLike | null;
}): Promise<Record<ManagedCacheBucket, { evictedCount: number; remainingCount: number; remainingBytes: number }>> {
  const audio = await enforceCacheBudgetLru('audio', opts);
  const strokes = await enforceCacheBudgetLru('strokes', opts);
  const shell = await enforceCacheBudgetLru('shell', opts);
  return {
    audio: { evictedCount: audio.evictedUrls.length, remainingCount: audio.remainingCount, remainingBytes: audio.remainingBytes },
    strokes: { evictedCount: strokes.evictedUrls.length, remainingCount: strokes.remainingCount, remainingBytes: strokes.remainingBytes },
    shell: { evictedCount: shell.evictedUrls.length, remainingCount: shell.remainingCount, remainingBytes: shell.remainingBytes },
  };
}

/**
 * Xin quyền lưu bền (`navigator.storage.persist()`) đúng thời điểm (sau tương tác đầu hoặc sau đăng nhập) — DT2-019.
 * Ghi nhận đầy đủ trạng thái vào bộ chẩn đoán để phòng ngừa iOS/Safari xóa trọn bộ nhớ.
 */
export async function requestPersistentStorage(
  trigger: PersistTriggerSource = 'manual',
  opts?: { storageApi?: NavigatorStorageLike | null; force?: boolean },
): Promise<{ supported: boolean; persisted: boolean; alreadyPersisted: boolean }> {
  const storageApi = resolveNavigatorStorage(opts?.storageApi);
  const nowIso = getTrustedNowIso();
  if (!storageApi || typeof storageApi.persist !== 'function') {
    diagnostics = {
      ...diagnostics,
      persistSupported: false,
      persisted: false,
      requested: true,
      lastTrigger: trigger,
      lastRequestedAt: nowIso,
    };
    return { supported: false, persisted: false, alreadyPersisted: false };
  }

  if (diagnostics.persisted && !opts?.force) {
    return { supported: true, persisted: true, alreadyPersisted: true };
  }

  try {
    const already = typeof storageApi.persisted === 'function' ? Boolean(await storageApi.persisted()) : false;
    const granted = already ? true : Boolean(await storageApi.persist());
    diagnostics = {
      ...diagnostics,
      persistSupported: true,
      persisted: granted,
      requested: true,
      lastTrigger: trigger,
      lastRequestedAt: nowIso,
    };
    return { supported: true, persisted: granted, alreadyPersisted: already };
  } catch {
    diagnostics = {
      ...diagnostics,
      persistSupported: true,
      persisted: false,
      requested: true,
      lastTrigger: trigger,
      lastRequestedAt: nowIso,
    };
    return { supported: true, persisted: false, alreadyPersisted: false };
  }
}

/**
 * Đọc `navigator.storage.estimate()` và ghi vào chẩn đoán bộ nhớ (DT2-019).
 * Nếu tỉ lệ sử dụng chạm ngưỡng áp lực cao (`>= highPressureRatio`), tự động chạy dọn LRU cho cache audio & strokes.
 */
export async function sampleStorageEstimate(opts?: {
  storageApi?: NavigatorStorageLike | null;
  cachesApi?: CacheStorageLike | null;
  autoTrimOnPressure?: boolean;
}): Promise<StorageEstimateSnapshot> {
  const storageApi = resolveNavigatorStorage(opts?.storageApi);
  const nowIso = getTrustedNowIso();
  if (!storageApi || typeof storageApi.estimate !== 'function') {
    const snap: StorageEstimateSnapshot = {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      usageRatio: 0,
      usageMb: 0,
      quotaMb: 0,
      estimatedAt: nowIso,
    };
    diagnostics = { ...diagnostics, estimate: snap };
    return snap;
  }

  try {
    const raw = await storageApi.estimate();
    const usageBytes = Math.max(0, Number(raw?.usage ?? 0) || 0);
    const quotaBytes = Math.max(0, Number(raw?.quota ?? 0) || 0);
    const usageRatio = quotaBytes > 0 ? Number((usageBytes / quotaBytes).toFixed(4)) : 0;
    const snap: StorageEstimateSnapshot = {
      supported: true,
      usageBytes,
      quotaBytes,
      usageRatio,
      usageMb: Number((usageBytes / (1024 * 1024)).toFixed(2)),
      quotaMb: Number((quotaBytes / (1024 * 1024)).toFixed(2)),
      estimatedAt: nowIso,
    };
    diagnostics = { ...diagnostics, estimate: snap };

    if (opts?.autoTrimOnPressure !== false && usageRatio >= CACHE_BUDGET_CONFIG.highPressureRatio) {
      await enforceCacheBudgetLru('audio', { cachesApi: opts?.cachesApi });
      await enforceCacheBudgetLru('strokes', { cachesApi: opts?.cachesApi });
    }
    return snap;
  } catch {
    const snap: StorageEstimateSnapshot = {
      supported: true,
      usageBytes: 0,
      quotaBytes: 0,
      usageRatio: 0,
      usageMb: 0,
      quotaMb: 0,
      estimatedAt: nowIso,
    };
    diagnostics = { ...diagnostics, estimate: snap };
    return snap;
  }
}

export function getStoragePersistenceDiagnostics(): StoragePersistenceDiagnostics {
  return {
    ...diagnostics,
    estimate: diagnostics.estimate ? { ...diagnostics.estimate } : null,
    lastTrimSummary: {
      audio: diagnostics.lastTrimSummary.audio ? { ...diagnostics.lastTrimSummary.audio } : null,
      strokes: diagnostics.lastTrimSummary.strokes ? { ...diagnostics.lastTrimSummary.strokes } : null,
      shell: diagnostics.lastTrimSummary.shell ? { ...diagnostics.lastTrimSummary.shell } : null,
    },
  };
}

export function resetStoragePersistenceDiagnosticsForTests(): void {
  interactionHookInstalled = false;
  diagnostics = {
    persistSupported: false,
    persisted: false,
    requested: false,
    lastTrigger: null,
    lastRequestedAt: null,
    estimate: null,
    lastTrimSummary: {
      audio: null,
      strokes: null,
      shell: null,
    },
  };
}

/**
 * Đường kiểm tra quota production hoàn chỉnh (DT2-019 + YL-056):
 * - Đọc `navigator.storage.estimate()` và dọn LRU khi đạt ngưỡng áp lực cao (>= 75%).
 * - Khi chạm ngưỡng nguy hiểm iOS eviction (>= 80%, `CRITICAL_PURGE_QUOTA_RATIO`),
 *   gọi `checkQuotaAndPurgeMediaCaches` để xả toàn bộ cache media (`audio` + `strokes`)
 *   và gửi tín hiệu `YUBAO_PURGE_MEDIA_CACHES` tới Service Worker, giữ nguyên 100% IndexedDB/localStorage.
 */
export async function runProductionQuotaGuard(opts?: {
  storageApi?: NavigatorStorageLike | null;
  cachesApi?: CacheStorageLike | null;
}): Promise<{ estimate: StorageEstimateSnapshot; purge: StorageQuotaPurgeResult | null }> {
  const estimate = await sampleStorageEstimate({
    storageApi: opts?.storageApi,
    cachesApi: opts?.cachesApi,
  });
  let purge: StorageQuotaPurgeResult | null = null;
  if (estimate.supported && estimate.usageRatio >= CRITICAL_PURGE_QUOTA_RATIO) {
    purge = await checkQuotaAndPurgeMediaCaches({
      threshold: CRITICAL_PURGE_QUOTA_RATIO,
      storageApi: opts?.storageApi,
      cachesApi: opts?.cachesApi,
    });
  }
  return { estimate, purge };
}

/** Gọi sau khi người dùng đăng nhập thành công để xin quyền lưu bền & chạy cổng kiểm tra quota thật (DT2-019 / YL-056). */
export async function onUserSignedInStoragePersist(): Promise<void> {
  await requestPersistentStorage('post-login');
  await runProductionQuotaGuard();
}

/** Gắn lắng nghe tương tác đầu tiên trong phiên trình duyệt để xin quyền lưu bền & kiểm tra quota thật (DT2-019 / YL-056). */
export function initStoragePersistenceHooks(): void {
  if (interactionHookInstalled || typeof window === 'undefined') return;
  interactionHookInstalled = true;

  const onFirstInteraction = () => {
    window.removeEventListener('pointerdown', onFirstInteraction);
    window.removeEventListener('keydown', onFirstInteraction);
    void requestPersistentStorage('first-interaction').then(() => runProductionQuotaGuard());
  };

  window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
  window.addEventListener('keydown', onFirstInteraction, { passive: true });
  // Đọc ước lượng bộ nhớ, xả cache media nếu chạm >= 80% & thăm dò Duyệt riêng tư ở chế độ nền (DT2-019 / YL-055 / YL-056 / YL-084)
  void runProductionQuotaGuard();
  void probeStorageEphemerality();
}
