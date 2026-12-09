/**
 * Tầng bảo vệ lưu trữ & đồng bộ khóa chống đua (`storageGuard.ts`):
 * - DT2-056: Thay thế toàn bộ ghi `localStorage` nuốt lỗi im lặng bằng ghi có kiểm tra đọc-lại,
 *   đệm RAM trong phiên (không mất dữ liệu EN/JA/ZH ngay giữa phiên khi storage bị chặn),
 *   bộ đếm số lần ghi hỏng, cảnh báo UI rõ ràng và thử ghi lại khi storage hồi phục.
 * - DT2-077: Khóa tuần tự trong-tab (in-tab mutex queue) + khóa xuyên-tab bằng Web Locks API
 *   (`navigator.locks.request`) chống lost-update cho mọi mutation tiến độ / tiền tệ / sync.
 * - YL-133: Tự động bọc phong bì bảo vệ (`ybsec1:`) cho các khóa học tập nhạy cảm trong `localStorage`
 *   và migration trong suốt không mất dữ liệu plaintext cũ khi đọc lần đầu.
 */
import {
  isSensitiveStorageKey,
  sealLocalStorageValue,
  unsealLocalStorageValue,
} from './localDataCrypto';
import { SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME } from '../config/releaseVersion';

export interface StorageWriteFailure {
  key: string;
  context: string;
  reason: string;
  at: string;
}

export interface StorageDiagnostics {
  writeFailureCount: number;
  idbWriteFailureCount: number;
  degraded: boolean;
  ramBufferKeys: string[];
  lastFailure: StorageWriteFailure | null;
}

const ramBuffer = new Map<string, string>();
const dirtyRamKeys = new Set<string>();
let writeFailureCount = 0;
let idbWriteFailureCount = 0;
let lastFailure: StorageWriteFailure | null = null;
const diagListeners = new Set<(diag: StorageDiagnostics) => void>();

function emitDiagnostics(): void {
  if (diagListeners.size === 0) return;
  const snap = getStorageDiagnostics();
  diagListeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {
      // listener error isolated
    }
  });
}

export function getStorageDiagnostics(): StorageDiagnostics {
  return {
    writeFailureCount,
    idbWriteFailureCount,
    degraded: writeFailureCount > 0 || idbWriteFailureCount > 0 || dirtyRamKeys.size > 0,
    ramBufferKeys: Array.from(dirtyRamKeys),
    lastFailure,
  };
}

export function onStorageDiagnostics(fn: (diag: StorageDiagnostics) => void): () => void {
  diagListeners.add(fn);
  fn(getStorageDiagnostics());
  return () => diagListeners.delete(fn);
}

export function resetStorageDiagnosticsForTests(): void {
  ramBuffer.clear();
  dirtyRamKeys.clear();
  writeFailureCount = 0;
  idbWriteFailureCount = 0;
  lastFailure = null;
}

export function clearRamStorageKeys(keys?: readonly string[]): void {
  if (!keys) {
    ramBuffer.clear();
    dirtyRamKeys.clear();
    return;
  }
  for (const k of keys) {
    ramBuffer.delete(k);
    dirtyRamKeys.delete(k);
  }
}

function recordFailure(key: string, context: string, reason: string, isIdb = false): void {
  if (isIdb) idbWriteFailureCount += 1;
  else writeFailureCount += 1;
  lastFailure = {
    key,
    context,
    reason,
    at: new Date().toISOString(),
  };
  console.warn(`[Yubao Storage][${context}] Ghi dữ liệu thất bại (${key}):`, reason);
  emitDiagnostics();
}

export function recordIdbWriteFailure(store: string, context: string, err: unknown): void {
  const reason = err instanceof Error ? err.message : String(err || 'IndexedDB write failed');
  recordFailure(`idb:${store}`, context, reason, true);
}

/**
 * Thử xả lại các khóa đang nằm trong đệm RAM xuống `localStorage` khi bộ nhớ trình duyệt hoạt động lại.
 */
export function flushRamBufferToStorage(): number {
  if (dirtyRamKeys.size === 0 || typeof localStorage === 'undefined') return 0;
  let flushed = 0;
  for (const key of Array.from(dirtyRamKeys)) {
    const val = ramBuffer.get(key);
    if (typeof val !== 'string') {
      dirtyRamKeys.delete(key);
      continue;
    }
    try {
      const payload = isSensitiveStorageKey(key) ? sealLocalStorageValue(key, val) : val;
      localStorage.setItem(key, payload);
      if (localStorage.getItem(key) === payload) {
        dirtyRamKeys.delete(key);
        flushed += 1;
      }
    } catch {
      break;
    }
  }
  if (flushed > 0) emitDiagnostics();
  return flushed;
}

/**
 * Đọc `localStorage` an toàn: ưu tiên giá trị mới nhất trong đệm RAM nếu khóa đó chưa xả được xuống disk
 * (giúp tiến độ EN/JA/ZH không biến mất ngay trong cùng phiên khi Safari Private / Block Cookies chặn storage).
 */
export function safeStorageGetItem(key: string): string | null {
  if (dirtyRamKeys.has(key) && ramBuffer.has(key)) {
    return ramBuffer.get(key) ?? null;
  }
  if (typeof localStorage === 'undefined') {
    return ramBuffer.has(key) ? (ramBuffer.get(key) ?? null) : null;
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      if (isSensitiveStorageKey(key)) {
        const opened = unsealLocalStorageValue(key, raw);
        if (!opened.ok || opened.value === null) {
          ramBuffer.delete(key);
          return null;
        }
        // YL-133: Tự động migration plaintext cũ sang phong bì bảo vệ mà không làm mất dữ liệu
        if (opened.legacyPlaintext) {
          try {
            localStorage.setItem(key, sealLocalStorageValue(key, opened.value));
          } catch {
            // Không chặn luồng đọc nếu storage tạm chỉ-đọc
          }
        }
        ramBuffer.set(key, opened.value);
        return opened.value;
      }
      ramBuffer.set(key, raw);
      return raw;
    }
    // localStorage hoạt động bình thường nhưng khóa đã bị xóa/chưa tồn tại -> không trả bản cũ trong RAM
    ramBuffer.delete(key);
    return null;
  } catch {
    return ramBuffer.has(key) ? (ramBuffer.get(key) ?? null) : null;
  }
}

/**
 * Ghi `localStorage` an toàn với đệm RAM, kiểm tra đọc-lại (verify read-back),
 * bộ đếm lỗi và tín hiệu cảnh báo — KHÔNG BAO GIỜ nuốt lỗi im lặng (DT2-056).
 */
export function safeStorageSetItem(key: string, value: string, context: string): boolean {
  ramBuffer.set(key, value);
  try {
    if (typeof localStorage === 'undefined') {
      dirtyRamKeys.add(key);
      recordFailure(key, context, 'localStorage không khả dụng trong môi trường này.');
      return false;
    }
    const storedPayload = isSensitiveStorageKey(key) ? sealLocalStorageValue(key, value) : value;
    localStorage.setItem(key, storedPayload);
    // Kiểm tra đọc-lại để phát hiện trường hợp trình duyệt nuốt lệnh ghi (Block All Cookies / quota im lặng)
    const verify = localStorage.getItem(key);
    if (verify !== storedPayload) {
      dirtyRamKeys.add(key);
      recordFailure(key, context, 'Kiểm tra đọc-lại sau khi ghi localStorage không khớp.');
      return false;
    }
    dirtyRamKeys.delete(key);
    if (dirtyRamKeys.size > 0) {
      flushRamBufferToStorage();
    }
    return true;
  } catch (err) {
    dirtyRamKeys.add(key);
    const reason = err instanceof Error ? err.message : String(err || 'localStorage.setItem failed');
    recordFailure(key, context, reason);
    return false;
  }
}

export function safeStorageRemoveItem(key: string, context: string): boolean {
  ramBuffer.delete(key);
  dirtyRamKeys.delete(key);
  try {
    if (typeof localStorage === 'undefined') return true;
    localStorage.removeItem(key);
    return true;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err || 'localStorage.removeItem failed');
    recordFailure(key, context, reason);
    return false;
  }
}

// =========================================================================
// KHÓA TUẦN TỰ TRONG-TAB + WEB LOCKS XUYÊN-TAB (DT2-077)
// =========================================================================
export const PROGRESS_MUTATION_LOCK = 'yubao-lang:progress-mutation-v1';
export const CLOUD_SYNC_LOCK = 'yubao-lang:cloud-sync-v1';

const inTabLockTails = new Map<string, Promise<void>>();

interface WebLockManagerLike {
  request<T>(name: string, options: { mode?: 'exclusive' | 'shared' }, callback: () => Promise<T> | T): Promise<T>;
}

function getWebLocksApi(): WebLockManagerLike | null {
  try {
    const nav = (globalThis as unknown as { navigator?: { locks?: WebLockManagerLike } }).navigator;
    if (nav && nav.locks && typeof nav.locks.request === 'function') {
      return nav.locks;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Thực thi vùng găng độc quyền vừa tuần tự hóa mọi tác vụ đồng thời trong cùng tab (in-tab mutex queue)
 * vừa phối hợp xuyên tab bằng Web Locks API (`navigator.locks.request`) khi trình duyệt hỗ trợ (DT2-077).
 */
export async function withExclusiveLock<T>(lockName: string, fn: () => Promise<T>): Promise<T> {
  const prevTail = inTabLockTails.get(lockName) ?? Promise.resolve();
  let releaseInTab!: () => void;
  const nextTail = new Promise<void>((resolve) => {
    releaseInTab = resolve;
  });
  const chained = prevTail.then(() => nextTail);
  inTabLockTails.set(lockName, chained);

  await prevTail;
  try {
    const locks = getWebLocksApi();
    if (locks) {
      return await locks.request(lockName, { mode: 'exclusive' }, async () => await fn());
    }
    return await fn();
  } finally {
    releaseInTab();
    if (inTabLockTails.get(lockName) === chained) {
      inTabLockTails.delete(lockName);
    }
  }
}

/** Mã định danh thiết bị/container cục bộ phục vụ CRDT G-Counter / PN-Counter khi gộp tiến độ đa máy (DT2-057). */
const DEVICE_ID_STORAGE_KEY = 'yubao-device-id-v1';
let cachedDeviceId: string | null = null;

export function getOrCreateDeviceId(): string {
  if (cachedDeviceId) return cachedDeviceId;
  const existing = safeStorageGetItem(DEVICE_ID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{6,48}$/.test(existing)) {
    cachedDeviceId = existing;
    return existing;
  }
  const rand = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const created = `dev-${rand}`;
  cachedDeviceId = created;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    }
  } catch {
    ramBuffer.set(DEVICE_ID_STORAGE_KEY, created);
  }
  return created;
}

export function setDeviceIdForTests(id: string | null): void {
  cachedDeviceId = id;
  if (id) {
    ramBuffer.set(DEVICE_ID_STORAGE_KEY, id);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    } catch {
      // ignore
    }
  }
}

// =========================================================================
// PHÂN VÙNG KHO LOCAL THEO TÀI KHOẢN / UID (DT2-075, DT2-064)
// Đảm bảo tài khoản A, tài khoản B và Khách ('guest') trên cùng 1 trình duyệt
// không bao giờ đọc/ghi chung kho tiến độ, nhiệm vụ, rương, lỗi hay theta IRT!
// =========================================================================
let activeAccountUid: string | null = null;
const accountScopeListeners = new Set<(scope: string) => void>();

export function getActiveAccountScope(): string {
  return activeAccountUid ? `u:${activeAccountUid}` : 'guest';
}

export function getActiveAccountUid(): string | null {
  return activeAccountUid;
}

export function setActiveAccountScope(uid: string | null): void {
  const clean = typeof uid === 'string' && uid.trim().length > 0 ? uid.trim().slice(0, 128) : null;
  if (clean === activeAccountUid) return;
  activeAccountUid = clean;
  const scope = getActiveAccountScope();
  accountScopeListeners.forEach((fn) => {
    try {
      fn(scope);
    } catch {
      // ignore listener errors
    }
  });
}

export function onAccountScopeChange(fn: (scope: string) => void): () => void {
  accountScopeListeners.add(fn);
  return () => accountScopeListeners.delete(fn);
}

/**
 * Tạo khóa localStorage gắn chặt theo uid hiện hành (DT2-075):
 * - Tài khoản đã đăng nhập (`uid`): `${baseKey}::u:${uid}` — cô lập tuyệt đối giữa từng tài khoản và với Khách.
 * - Chế độ Khách (`guest`): dùng trực tiếp `${baseKey}` riêng cho Khách (tương thích ngược 100% dữ liệu Khách cũ).
 */
export function accountScopedKey(baseKey: string): string {
  return activeAccountUid ? `${baseKey}::u:${activeAccountUid}` : baseKey;
}

export function safeScopedGetItem(baseKey: string): string | null {
  return safeStorageGetItem(accountScopedKey(baseKey));
}

export function safeScopedSetItem(baseKey: string, value: string, context: string): boolean {
  return safeStorageSetItem(accountScopedKey(baseKey), value, context);
}

export function safeScopedRemoveItem(baseKey: string, context: string): boolean {
  return safeStorageRemoveItem(accountScopedKey(baseKey), context);
}

/**
 * Xoá triệt để mọi khóa localStorage và ramBuffer thuộc đúng `uid` (hậu tố `::u:${uid}`),
 * KHÔNG chạm vào khóa của `otherUid`, khóa Guest không hậu tố, hay khóa thiết bị chung (`yubao-device-id-v1`).
 * Trả về danh sách tên khóa đã xoá phục vụ kiểm toán/test (SPEC-YL-096).
 */
export function purgeAllScopedKeysForUid(uid: string): string[] {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return [];
  const suffix = `::u:${cleanUid}`;
  const matchedKeys = new Set<string>();

  for (const k of Array.from(ramBuffer.keys())) {
    if (k.endsWith(suffix)) matchedKeys.add(k);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.endsWith(suffix)) {
          matchedKeys.add(k);
        }
      }
    } catch {
      // ignore read errors on restricted storage
    }
  }

  const removed: string[] = [];
  for (const key of matchedKeys) {
    if (safeStorageRemoveItem(key, 'storageGuard:purgeAllScopedKeysForUid')) {
      removed.push(key);
    }
  }
  return removed;
}

// =========================================================================
// CHỦ ĐỘNG GIẢI PHÓNG CACHE MEDIA KHI QUOTA >= 80% BẢO VỆ INDEXEDDB (YL-056)
// =========================================================================
export interface StorageQuotaPurgeResult {
  supported: boolean;
  usageRatio: number;
  purged: boolean;
  deletedCaches: string[];
}

/**
 * Kiểm tra `navigator.storage.estimate()`: nếu `usage / quota >= threshold` (mặc định 0.8),
 * chủ động xóa CHỈ cache media (`SW_AUDIO_CACHE_NAME`, `SW_STROKES_CACHE_NAME`) để tránh iOS evict
 * toàn bộ dữ liệu web; tuyệt đối KHÔNG xóa IndexedDB hay `localStorage` tiến độ người học.
 */
export async function checkQuotaAndPurgeMediaCaches(opts?: {
  threshold?: number;
  storageApi?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } | null;
  cachesApi?: { delete: (cacheName: string) => Promise<boolean> } | null;
}): Promise<StorageQuotaPurgeResult> {
  const threshold = Number(opts?.threshold ?? 0.8);
  const storageApi =
    opts?.storageApi !== undefined
      ? opts.storageApi
      : typeof navigator !== 'undefined'
        ? (navigator as unknown as { storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } }).storage
        : null;
  if (!storageApi || typeof storageApi.estimate !== 'function') {
    return { supported: false, usageRatio: 0, purged: false, deletedCaches: [] };
  }
  try {
    const est = await storageApi.estimate();
    const usage = Number(est?.usage ?? 0);
    const quota = Number(est?.quota ?? 0);
    if (!Number.isFinite(usage) || !Number.isFinite(quota) || quota <= 0) {
      return { supported: true, usageRatio: 0, purged: false, deletedCaches: [] };
    }
    const usageRatio = Number((usage / quota).toFixed(4));
    if (usageRatio < threshold) {
      return { supported: true, usageRatio, purged: false, deletedCaches: [] };
    }

    const cachesApi =
      opts?.cachesApi !== undefined
        ? opts.cachesApi
        : typeof caches !== 'undefined'
          ? caches
          : null;
    const deletedCaches: string[] = [];
    if (cachesApi && typeof cachesApi.delete === 'function') {
      for (const name of [SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME]) {
        const removed = await cachesApi.delete(name).catch(() => false);
        if (removed) deletedCaches.push(name);
      }
    }
    // Gửi thêm tín hiệu tới SW đang hoạt động nếu có
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.controller?.postMessage({ type: 'YUBAO_PURGE_MEDIA_CACHES' });
    }
    return { supported: true, usageRatio, purged: true, deletedCaches };
  } catch {
    return { supported: true, usageRatio: 0, purged: false, deletedCaches: [] };
  }
}
