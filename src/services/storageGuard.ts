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
  getSyncCryptoEpoch,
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
  /** True khi heuristic phát hiện Safari/WebKit đang chạy Duyệt riêng tư với quota tạm < 120 MiB (YL-055 / YL-084). */
  suspectedPrivateMode: boolean;
  /** True khi tỉ lệ sử dụng dung lượng trình duyệt >= 80% (YL-084 / YL-056). */
  quotaPressureHigh: boolean;
  ramBufferKeys: string[];
  lastFailure: StorageWriteFailure | null;
}

const ramBuffer = new Map<string, string>();
const dirtyRamKeys = new Set<string>();
const sessionRamBuffer = new Map<string, string>();
const sealedReadCache = new Map<string, { raw: string; plain: string; epoch: number; devId: string | null }>();
let writeFailureCount = 0;
let idbWriteFailureCount = 0;
let suspectedPrivateMode = false;
let quotaPressureHigh = false;
let lastFailure: StorageWriteFailure | null = null;
const diagListeners = new Set<(diag: StorageDiagnostics) => void>();

/**
 * Đọc `window.localStorage` / `globalThis.localStorage` an toàn:
 * trên Safari/WebKit khi storage bị chặn, ngay cả phép truy cập getter `window.localStorage`
 * có thể ném `SecurityError` trước khi gọi `.getItem()`.
 */
function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Safari SecurityError on storage getter
  }
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Đọc `window.sessionStorage` / `globalThis.sessionStorage` an toàn,
 * tránh crash trắng trang nếu trình duyệt ném `SecurityError` khi chạm `sessionStorage`.
 */
function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Safari SecurityError on sessionStorage getter
  }
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

export function clearSessionRamFallbackForTests(): void {
  sessionRamBuffer.clear();
}

export function safeSessionGetItem(key: string): string | null {
  const ss = getSafeSessionStorage();
  if (ss) {
    try {
      const val = ss.getItem(key);
      if (val !== null) {
        sessionRamBuffer.set(key, val);
        return val;
      }
      sessionRamBuffer.delete(key);
      return null;
    } catch {
      // fall through to RAM fallback
    }
  }
  return sessionRamBuffer.has(key) ? (sessionRamBuffer.get(key) ?? null) : null;
}

export function safeSessionSetItem(key: string, value: string): boolean {
  const str = String(value);
  sessionRamBuffer.set(key, str);
  const ss = getSafeSessionStorage();
  if (!ss) return false;
  try {
    ss.setItem(key, str);
    return ss.getItem(key) === str;
  } catch {
    return false;
  }
}

export function safeSessionRemoveItem(key: string): boolean {
  sessionRamBuffer.delete(key);
  const ss = getSafeSessionStorage();
  if (!ss) return true;
  try {
    ss.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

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
    suspectedPrivateMode,
    quotaPressureHigh,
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
  sessionRamBuffer.clear();
  sealedReadCache.clear();
  writeFailureCount = 0;
  idbWriteFailureCount = 0;
  suspectedPrivateMode = false;
  quotaPressureHigh = false;
  lastFailure = null;
}

export function clearRamStorageKeys(keys?: readonly string[]): void {
  if (!keys) {
    ramBuffer.clear();
    dirtyRamKeys.clear();
    sealedReadCache.clear();
    return;
  }
  for (const k of keys) {
    ramBuffer.delete(k);
    dirtyRamKeys.delete(k);
    sealedReadCache.delete(k);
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
  // YL-056: Nếu lỗi do chạm trần bộ nhớ (QuotaExceededError), kích hoạt xả cache media ngay lập tức
  if (/quota|NS_ERROR_DOM_QUOTA_REACHED/i.test(reason)) {
    void checkQuotaAndPurgeMediaCaches({ threshold: 0.8 });
  }
}

export function recordIdbWriteFailure(store: string, context: string, err: unknown): void {
  const reason = err instanceof Error ? err.message : String(err || 'IndexedDB write failed');
  recordFailure(`idb:${store}`, context, reason, true);
}

/**
 * Thử xả lại các khóa đang nằm trong đệm RAM xuống `localStorage` khi bộ nhớ trình duyệt hoạt động lại.
 */
export function flushRamBufferToStorage(): number {
  const ls = getSafeLocalStorage();
  if (dirtyRamKeys.size === 0 || !ls) return 0;
  let flushed = 0;
  for (const key of Array.from(dirtyRamKeys)) {
    const val = ramBuffer.get(key);
    if (typeof val !== 'string') {
      dirtyRamKeys.delete(key);
      continue;
    }
    try {
      const payload = isSensitiveStorageKey(key) ? sealLocalStorageValue(key, val) : val;
      ls.setItem(key, payload);
      if (ls.getItem(key) === payload) {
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
  const ls = getSafeLocalStorage();
  if (!ls) {
    return ramBuffer.has(key) ? (ramBuffer.get(key) ?? null) : null;
  }
  try {
    const raw = ls.getItem(key);
    if (raw !== null) {
      if (isSensitiveStorageKey(key)) {
        const epoch = getSyncCryptoEpoch();
        const curDevId = ls.getItem(DEVICE_ID_STORAGE_KEY);
        const cached = sealedReadCache.get(key);
        if (cached && cached.raw === raw && cached.epoch === epoch && cached.devId === curDevId) {
          ramBuffer.set(key, cached.plain);
          return cached.plain;
        }
        const opened = unsealLocalStorageValue(key, raw);
        if (!opened.ok || opened.value === null) {
          ramBuffer.delete(key);
          sealedReadCache.delete(key);
          return null;
        }
        // YL-133: Tự động migration plaintext cũ sang phong bì bảo vệ mà không làm mất dữ liệu
        let effectiveRaw = raw;
        if (opened.legacyPlaintext) {
          try {
            const sealed = sealLocalStorageValue(key, opened.value);
            ls.setItem(key, sealed);
            effectiveRaw = sealed;
          } catch {
            // Không chặn luồng đọc nếu storage tạm chỉ-đọc
          }
        }
        const postDevId = ls.getItem(DEVICE_ID_STORAGE_KEY);
        sealedReadCache.set(key, { raw: effectiveRaw, plain: opened.value, epoch, devId: postDevId });
        ramBuffer.set(key, opened.value);
        return opened.value;
      }
      ramBuffer.set(key, raw);
      return raw;
    }
    // localStorage hoạt động bình thường nhưng khóa đã bị xóa/chưa tồn tại -> không trả bản cũ trong RAM
    ramBuffer.delete(key);
    sealedReadCache.delete(key);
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
    const ls = getSafeLocalStorage();
    if (!ls) {
      dirtyRamKeys.add(key);
      recordFailure(key, context, 'localStorage không khả dụng trong môi trường này.');
      return false;
    }
    const storedPayload = isSensitiveStorageKey(key) ? sealLocalStorageValue(key, value) : value;
    ls.setItem(key, storedPayload);
    // Kiểm tra đọc-lại để phát hiện trường hợp trình duyệt nuốt lệnh ghi (Block All Cookies / quota im lặng)
    const verify = ls.getItem(key);
    if (verify !== storedPayload) {
      dirtyRamKeys.add(key);
      recordFailure(key, context, 'Kiểm tra đọc-lại sau khi ghi localStorage không khớp.');
      return false;
    }
    dirtyRamKeys.delete(key);
    if (isSensitiveStorageKey(key)) {
      sealedReadCache.set(key, {
        raw: storedPayload,
        plain: value,
        epoch: getSyncCryptoEpoch(),
        devId: ls.getItem(DEVICE_ID_STORAGE_KEY),
      });
    }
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
  sealedReadCache.delete(key);
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return true;
    ls.removeItem(key);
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
    const ls = getSafeLocalStorage();
    if (ls) {
      ls.setItem(DEVICE_ID_STORAGE_KEY, created);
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
      const ls = getSafeLocalStorage();
      if (ls) ls.setItem(DEVICE_ID_STORAGE_KEY, id);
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
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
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

/** Nhận diện lỗi đầy bộ nhớ / QuotaExceededError chuẩn đa trình duyệt (Chrome, Safari, Firefox — YL-084). */
export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    /quota|storage full|disk full/i.test(String(e.message ?? ''))
  );
}

const SAFARI_PRIVATE_QUOTA_THRESHOLD_BYTES = 120 * 1024 * 1024; // 120 MiB

function isWebKitOrSafariUa(ua: string): boolean {
  if (!ua) return false;
  const hasSafari = /Safari/i.test(ua);
  const isOtherEngine = /Chrome|Chromium|CriOS|Edg|EdgiOS|Firefox|FxiOS|OPR|OPiOS|Android/i.test(ua);
  const isIosWebKit = /iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua);
  return (hasSafari && !isOtherEngine) || isIosWebKit;
}

export interface StorageEphemeralityProbeResult {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  usageRatio: number;
  suspectedPrivateMode: boolean;
  quotaPressureHigh: boolean;
  purgedMediaCaches: boolean;
}

/**
 * Thăm dò nền phát hiện Duyệt riêng tư Safari iOS 17+ (`quota < 120 MiB` trên WebKit — YL-055)
 * và áp lực bộ nhớ `>= 80%` (tự động xả cache media tĩnh bảo vệ tiến độ — YL-084 / YL-056).
 */
export async function probeStorageEphemerality(opts?: {
  userAgent?: string;
  storageApi?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } | null;
  cachesApi?: { delete: (cacheName: string) => Promise<boolean> } | null;
  pressureThreshold?: number;
}): Promise<StorageEphemeralityProbeResult> {
  const threshold = Number(opts?.pressureThreshold ?? 0.8);
  const ua =
    typeof opts?.userAgent === 'string'
      ? opts.userAgent
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
        ? navigator.userAgent
        : '';
  const storageApi =
    opts?.storageApi !== undefined
      ? opts.storageApi
      : typeof navigator !== 'undefined'
        ? (navigator as unknown as { storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } }).storage
        : null;

  if (!storageApi || typeof storageApi.estimate !== 'function') {
    return {
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      usageRatio: 0,
      suspectedPrivateMode,
      quotaPressureHigh,
      purgedMediaCaches: false,
    };
  }

  try {
    const est = await storageApi.estimate();
    const usageBytes = Math.max(0, Number(est?.usage ?? 0) || 0);
    const quotaBytes = Math.max(0, Number(est?.quota ?? 0) || 0);
    let usageRatio = quotaBytes > 0 ? Number((usageBytes / quotaBytes).toFixed(4)) : 0;

    // Chỉ bật suspectedPrivateMode trên Safari/WebKit khi quota bị kẹp dưới 120 MiB (0 dương tính giả trên Chrome Desktop / Safari thường)
    suspectedPrivateMode =
      isWebKitOrSafariUa(ua) && quotaBytes > 0 && quotaBytes < SAFARI_PRIVATE_QUOTA_THRESHOLD_BYTES;

    let purgedMediaCaches = false;
    if (usageRatio >= threshold) {
      quotaPressureHigh = true;
      const purgeRes = await checkQuotaAndPurgeMediaCaches({
        threshold,
        storageApi,
        cachesApi: opts?.cachesApi,
      });
      purgedMediaCaches = purgeRes.purged;
      // Đọc lại estimate sau khi xả cache để cập nhật trạng thái áp lực thật
      const after = await storageApi.estimate().catch(() => est);
      const afterUsage = Math.max(0, Number(after?.usage ?? usageBytes) || 0);
      const afterQuota = Math.max(0, Number(after?.quota ?? quotaBytes) || 0);
      usageRatio = afterQuota > 0 ? Number((afterUsage / afterQuota).toFixed(4)) : usageRatio;
      quotaPressureHigh = usageRatio >= threshold;
    } else {
      quotaPressureHigh = false;
    }

    emitDiagnostics();
    return {
      supported: true,
      usageBytes,
      quotaBytes,
      usageRatio,
      suspectedPrivateMode,
      quotaPressureHigh,
      purgedMediaCaches,
    };
  } catch {
    return {
      supported: true,
      usageBytes: 0,
      quotaBytes: 0,
      usageRatio: 0,
      suspectedPrivateMode,
      quotaPressureHigh,
      purgedMediaCaches: false,
    };
  }
}

/**
 * Kiểm tra `navigator.storage.estimate()`: nếu `usage / quota >= threshold` (mặc định 0.8),
 * hoặc khi gọi cứu hộ khẩn cấp (`threshold <= 0`, ví dụ ngay khi `safeDbPut` gặp `QuotaExceededError`),
 * chủ động xóa CHỈ cache media (`SW_AUDIO_CACHE_NAME`, `SW_STROKES_CACHE_NAME`) để tránh iOS evict
 * toàn bộ dữ liệu web; tuyệt đối KHÔNG xóa IndexedDB hay `localStorage` tiến độ người học.
 */
export async function checkQuotaAndPurgeMediaCaches(opts?: {
  threshold?: number;
  storageApi?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } | null;
  cachesApi?: { delete: (cacheName: string) => Promise<boolean> } | null;
}): Promise<StorageQuotaPurgeResult> {
  const threshold = Number(opts?.threshold ?? 0.8);
  const emergencyForce = threshold <= 0;
  const storageApi =
    opts?.storageApi !== undefined
      ? opts.storageApi
      : typeof navigator !== 'undefined'
        ? (navigator as unknown as { storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> } }).storage
        : null;

  let usageRatio = 0;
  let supported = Boolean(storageApi && typeof storageApi.estimate === 'function');

  if (!emergencyForce) {
    if (!supported || !storageApi || typeof storageApi.estimate !== 'function') {
      return { supported: false, usageRatio: 0, purged: false, deletedCaches: [] };
    }
    try {
      const est = await storageApi.estimate();
      const usage = Number(est?.usage ?? 0);
      const quota = Number(est?.quota ?? 0);
      if (!Number.isFinite(usage) || !Number.isFinite(quota) || quota <= 0) {
        return { supported: true, usageRatio: 0, purged: false, deletedCaches: [] };
      }
      usageRatio = Number((usage / quota).toFixed(4));
      if (usageRatio < threshold) {
        return { supported: true, usageRatio, purged: false, deletedCaches: [] };
      }
    } catch {
      return { supported: true, usageRatio: 0, purged: false, deletedCaches: [] };
    }
  } else if (supported && storageApi && typeof storageApi.estimate === 'function') {
    try {
      const est = await storageApi.estimate();
      const usage = Number(est?.usage ?? 0);
      const quota = Number(est?.quota ?? 0);
      if (Number.isFinite(usage) && Number.isFinite(quota) && quota > 0) {
        usageRatio = Number((usage / quota).toFixed(4));
      }
    } catch {
      supported = true;
    }
  }

  try {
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
    return { supported: supported || emergencyForce, usageRatio, purged: true, deletedCaches };
  } catch {
    return { supported: supported || emergencyForce, usageRatio, purged: false, deletedCaches: [] };
  }
}

// =========================================================================
// BUS SỰ KIỆN ĐỘT BIẾN TIẾN ĐỘ NỘI BỘ (CHỐNG IMPORT VÒNG CHO YL-156)
// =========================================================================

type ProgressMutationListener = (reason: string) => void;
type CloudSyncSucceededListener = () => void;

const progressMutationListeners = new Set<ProgressMutationListener>();
const cloudSyncSucceededListeners = new Set<CloudSyncSucceededListener>();

/** Đăng ký lắng nghe mỗi khi engine ghi thay đổi tiến độ/cài đặt thật để kích hoạt hàng đợi `cloudSyncQueue` (YL-156). */
export function onProgressMutated(listener: ProgressMutationListener): () => void {
  progressMutationListeners.add(listener);
  return () => {
    progressMutationListeners.delete(listener);
  };
}

/** Phát tín hiệu thay đổi tiến độ từ các điểm ghi production (`srsEngine`, `mistakeBank`, `langProgressStore` — YL-156). */
export function emitProgressMutated(reason: string): void {
  for (const fn of progressMutationListeners) {
    try {
      fn(reason);
    } catch {
      // Không để lỗi listener làm gián đoạn đường lưu tiến độ cục bộ
    }
  }
}

export function onCloudSyncSucceeded(listener: CloudSyncSucceededListener): () => void {
  cloudSyncSucceededListeners.add(listener);
  return () => {
    cloudSyncSucceededListeners.delete(listener);
  };
}

export function emitCloudSyncSucceeded(): void {
  for (const fn of cloudSyncSucceededListeners) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}
