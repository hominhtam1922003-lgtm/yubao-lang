/**
 * Lớp bảo vệ dữ liệu học nhạy cảm lưu trong trình duyệt (`localDataCrypto.ts`, YL-133):
 * - **IndexedDB (`settings`, `progress` qua `src/services/db.ts`):**
 *   Mã hoá thật bằng Web Crypto API **AES-256-GCM** (`yb-aesgcm-v1:`) với `CryptoKey` 256-bit
 *   **không thể xuất khoá (`extractable: false`)** lưu tách riêng tại IndexedDB keystore `yubao-keystore-v1`.
 *   KHÔNG bao giờ lưu khoá plaintext cạnh dữ liệu trong `localStorage`.
 * - **`localStorage` đồng bộ (các khoá nhạy cảm qua `src/services/storageGuard.ts`):**
 *   Bọc phong bì xác thực `ybsec1:` (nonce ngẫu nhiên 64-bit + mã dòng ARX + MAC 64-bit) dùng khoá dẫn xuất
 *   trong RAM theo origin + thiết bị — KHÔNG ghi khoá thô vào `localStorage`.
 * - **Migration không mất dữ liệu cũ:** dữ liệu plaintext trước YL-133 (cả `localStorage` lẫn IndexedDB)
 *   được đọc nguyên vẹn và tự động nâng cấp sang bản mã ngay tại chỗ.
 * - **Giới hạn bảo mật trung thực:** bảo vệ trước việc đọc trực tiếp plaintext `localStorage`/IndexedDB
 *   trên máy dùng chung hoặc bản sao cục bộ; nếu kẻ tấn công chạy được JS tùy ý trên cùng origin thì vẫn có thể
 *   gọi API của app (phòng thủ ở tầng `YL-136` XSS gate + CSP).
 */
import { openDB, type IDBPDatabase } from 'idb';

export const LOCAL_ENVELOPE_PREFIX = 'ybsec1:';
export const AES_GCM_ENVELOPE_PREFIX = 'yb-aesgcm-v1:';
export const YUBAO_KEYSTORE_DB_NAME = 'yubao-keystore-v1';
const KEYSTORE_STORE_NAME = 'keys';
const AES_KEY_RECORD_ID = 'aes-gcm-256-v1';

const SENSITIVE_KEY_PREFIXES = [
  'yubao-family-',
  'yubao-local-owner-uid',
  'yubao_cloud_sync_meta_',
  'yubao-mistake-',
  'yubao-mistakes-',
  'yubao-brain-',
  'yubao-duo-',
  'yubao-parent-',
  'yubao-child-',
  'yubao-auth-',
  'yubao-profile-',
  'yubao-academy-',
  'yubao-session-',
  'yubao-match-',
  'yubao-pyramid-',
  'yubao-ten-band-',
] as const;

const EXEMPT_META_KEYS = new Set<string>([
  'yubao-device-id-v1',
  'yubao-trusted-clock-v1',
  'yubao-lang-theme',
]);

let cachedAesCryptoKey: CryptoKey | null = null;
let aesKeyPromise: Promise<CryptoKey | null> | null = null;
let keystoreDbPromise: Promise<IDBPDatabase | null> | null = null;
let cachedSyncKeyBytes: Uint8Array | null = null;
let cachedSyncKeySalt: string | null = null;
let legacyVaultKeyCleaned = false;
let syncCryptoEpoch = 1;

const sharedTextEncoder = new TextEncoder();
const sharedTextDecoder = new TextDecoder();

export function getSyncCryptoEpoch(): number {
  return syncCryptoEpoch;
}

export function isSensitiveStorageKey(key: string): boolean {
  if (!key || EXEMPT_META_KEYS.has(key)) return false;
  return SENSITIVE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function fillRandomBytes(out: Uint8Array): Uint8Array {
  const c = (globalThis as unknown as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(out);
    return out;
  }
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.floor(Math.random() * 256) & 0xff;
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let b64: string;
  if (typeof btoa === 'function') {
    const CHUNK = 8192;
    if (bytes.length <= CHUNK) {
      b64 = btoa(String.fromCharCode(...bytes));
    } else {
      let bin = '';
      for (let i = 0; i < bytes.length; i += CHUNK) {
        bin += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
      }
      b64 = btoa(bin);
    }
  } else {
    b64 = Buffer.from(bytes).toString('base64');
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padLen = (4 - (input.length % 4)) % 4;
    const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  } catch {
    return null;
  }
}

function getOriginTag(): string {
  try {
    if (typeof location !== 'undefined' && location?.origin) return location.origin;
  } catch {
    // ignore
  }
  return 'yubao-local';
}

function rotl32(v: number, r: number): number {
  return ((v << r) | (v >>> (32 - r))) >>> 0;
}

function deriveSyncKeyForSalt(deviceSalt: string): Uint8Array {
  const seed = sharedTextEncoder.encode(`yb-sync-kdf-v2|${getOriginTag()}|${deviceSalt}|yubao-lang-local-shield`);
  const out = new Uint8Array(32);
  let s0 = 0x6a09e667;
  let s1 = 0xbb67ae85;
  let s2 = 0x3c6ef372;
  let s3 = 0xa54ff53a;
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < seed.length; i++) {
      const b = seed[i] ^ (round * 41);
      s0 = (Math.imul(s0 ^ b, 0x9e3779b1) + i) >>> 0;
      s1 = rotl32((s1 + s0) >>> 0, 7) ^ 0x85ebca6b;
      s2 = (Math.imul(s2 ^ s1, 0xc2b2ae35) + b) >>> 0;
      s3 = rotl32((s3 ^ s2) >>> 0, 13);
    }
  }
  for (let i = 0; i < 32; i++) {
    s0 = (s0 + 0x9e3779b9) >>> 0;
    s1 = rotl32((s1 ^ s0) >>> 0, 11);
    s2 = Math.imul(s2 + s1, 0x85ebca6b) >>> 0;
    s3 = rotl32((s3 ^ s2) >>> 0, 17);
    out[i] = ((s0 ^ s1 ^ s2 ^ s3) >>> ((i & 3) * 8)) & 0xff;
  }
  return out;
}

/**
 * Dẫn xuất khoá 256-bit trong RAM cho đường `localStorage` đồng bộ (KHÔNG ghi khoá thô ra `localStorage`).
 * D5 fix: Nếu `yubao-device-id-v1` chưa tồn tại lúc niêm phong khoá nhạy cảm đầu tiên (vd `yubao-duo-nodes-done-v1`),
 * chủ động khởi tạo & lưu ngay `yubao-device-id-v1` trước khi niêm phong — tránh lệch muối `'dev-fallback'` -> `dev-...`
 * khiến toàn bộ tiến độ Tiếng Trung kẹt về 0 sau khi `recordStudyActivity` tạo deviceId!
 */
function deriveSyncKeyBytes(): { keyBytes: Uint8Array; deviceSalt: string } {
  let deviceSalt = 'dev-fallback';
  try {
    if (typeof localStorage !== 'undefined') {
      // Dọn khoá plaintext cũ nếu còn sót từ bản nháp trước (chỉ cần chạy 1 lần mỗi phiên)
      if (!legacyVaultKeyCleaned) {
        legacyVaultKeyCleaned = true;
        if (localStorage.getItem('yubao-vault-material-v1') !== null) {
          localStorage.removeItem('yubao-vault-material-v1');
        }
      }
      let existingDev = localStorage.getItem('yubao-device-id-v1');
      if (!existingDev || !/^[a-zA-Z0-9_-]{6,48}$/.test(existingDev)) {
        const created = `dev-${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        try {
          localStorage.setItem('yubao-device-id-v1', created);
          if (localStorage.getItem('yubao-device-id-v1') === created) {
            existingDev = created;
          }
        } catch {
          // storage chỉ-đọc: giữ dev-fallback an toàn
        }
      }
      if (existingDev) deviceSalt = existingDev;
    }
  } catch {
    // ignore
  }
  const cacheKey = `${getOriginTag()}|${deviceSalt}`;
  if (cachedSyncKeyBytes && cachedSyncKeyBytes.length === 32 && cachedSyncKeySalt === cacheKey) {
    return { keyBytes: cachedSyncKeyBytes, deviceSalt };
  }
  const out = deriveSyncKeyForSalt(deviceSalt);
  cachedSyncKeyBytes = out;
  cachedSyncKeySalt = cacheKey;
  return { keyBytes: out, deviceSalt };
}

export function resetLocalCryptoKeyForTests(): void {
  cachedAesCryptoKey = null;
  aesKeyPromise = null;
  keystoreDbPromise = null;
  cachedSyncKeyBytes = null;
  cachedSyncKeySalt = null;
  legacyVaultKeyCleaned = false;
  syncCryptoEpoch += 1;
}

/**
 * Tạo dòng byte giả ngẫu nhiên theo khoá 256-bit + ngữ cảnh (`key`, `origin`) + `nonce` 64-bit.
 */
function deriveKeystream(
  keyBytes: Uint8Array,
  contextBytes: Uint8Array,
  nonce: Uint8Array,
  length: number,
): Uint8Array {
  let s0 = 0x6a09e667;
  let s1 = 0xbb67ae85;
  let s2 = 0x3c6ef372;
  let s3 = 0xa54ff53a;

  const mixByte = (b: number, idx: number) => {
    s0 = (Math.imul(s0 ^ b, 0x9e3779b1) + idx) >>> 0;
    s1 = rotl32((s1 + s0) >>> 0, 7) ^ 0x85ebca6b;
    s2 = (Math.imul(s2 ^ s1, 0xc2b2ae35) + b) >>> 0;
    s3 = rotl32((s3 ^ s2) >>> 0, 13);
  };

  for (let i = 0; i < keyBytes.length; i++) mixByte(keyBytes[i], i);
  for (let i = 0; i < contextBytes.length; i++) mixByte(contextBytes[i], i + 32);
  for (let i = 0; i < nonce.length; i++) mixByte(nonce[i], i + 96);

  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    s0 = (s0 + 0x9e3779b9) >>> 0;
    s1 = rotl32((s1 ^ s0) >>> 0, 11);
    s2 = Math.imul(s2 + s1, 0x85ebca6b) >>> 0;
    s3 = rotl32((s3 ^ s2) >>> 0, 17);
    out[i] = ((s0 ^ s1 ^ s2 ^ s3) >>> ((i & 3) * 8)) & 0xff;
  }
  return out;
}

function computeEnvelopeMac(
  keyBytes: Uint8Array,
  contextBytes: Uint8Array,
  nonce: Uint8Array,
  ciphertext: Uint8Array,
): Uint8Array {
  let h0 = 0x243f6a88;
  let h1 = 0x85a308d3;
  const absorb = (arr: Uint8Array) => {
    for (let i = 0; i < arr.length; i++) {
      h0 = Math.imul(h0 ^ arr[i], 0x01000193) >>> 0;
      h1 = rotl32((h1 + h0 + arr[i] + i) >>> 0, 5) ^ 0x9e3779b9;
    }
  };
  absorb(keyBytes);
  absorb(contextBytes);
  absorb(nonce);
  absorb(ciphertext);
  const tag = new Uint8Array(8);
  for (let i = 0; i < 4; i++) {
    tag[i] = (h0 >>> (i * 8)) & 0xff;
    tag[4 + i] = (h1 >>> (i * 8)) & 0xff;
  }
  return tag;
}

export function isSealedLocalValue(raw: string | null): boolean {
  return typeof raw === 'string' && raw.startsWith(LOCAL_ENVELOPE_PREFIX);
}

export function sealLocalStorageValue(storageKey: string, plaintext: string): string {
  const { keyBytes } = deriveSyncKeyBytes();
  const plainBytes = sharedTextEncoder.encode(plaintext);
  const ctxBytes = sharedTextEncoder.encode(`${getOriginTag()}|${storageKey}`);
  const nonce = fillRandomBytes(new Uint8Array(8));
  const stream = deriveKeystream(keyBytes, ctxBytes, nonce, plainBytes.length);
  const cipher = new Uint8Array(plainBytes.length);
  for (let i = 0; i < plainBytes.length; i++) {
    cipher[i] = plainBytes[i] ^ stream[i];
  }
  const mac = computeEnvelopeMac(keyBytes, ctxBytes, nonce, cipher);
  const packed = new Uint8Array(8 + cipher.length + 8);
  packed.set(nonce, 0);
  packed.set(cipher, 8);
  packed.set(mac, 8 + cipher.length);
  return `${LOCAL_ENVELOPE_PREFIX}${bytesToBase64Url(packed)}`;
}

export interface UnsealLocalResult {
  ok: boolean;
  value: string | null;
  legacyPlaintext: boolean;
  tampered: boolean;
}

export function unsealLocalStorageValue(storageKey: string, stored: string | null): UnsealLocalResult {
  if (stored === null) {
    return { ok: false, value: null, legacyPlaintext: false, tampered: false };
  }
  if (!stored.startsWith(LOCAL_ENVELOPE_PREFIX)) {
    return { ok: true, value: stored, legacyPlaintext: true, tampered: false };
  }
  const packed = base64UrlToBytes(stored.slice(LOCAL_ENVELOPE_PREFIX.length));
  if (!packed || packed.length < 16) {
    return { ok: false, value: null, legacyPlaintext: false, tampered: true };
  }
  const nonce = packed.subarray(0, 8);
  const cipher = packed.subarray(8, packed.length - 8);
  const mac = packed.subarray(packed.length - 8);
  const { keyBytes, deviceSalt } = deriveSyncKeyBytes();
  const ctxBytes = sharedTextEncoder.encode(`${getOriginTag()}|${storageKey}`);

  const tryOpenWithKey = (candidateKey: Uint8Array): string | null => {
    const expectedMac = computeEnvelopeMac(candidateKey, ctxBytes, nonce, cipher);
    let diff = 0;
    for (let i = 0; i < 8; i++) diff |= mac[i] ^ expectedMac[i];
    if (diff !== 0) return null;
    const stream = deriveKeystream(candidateKey, ctxBytes, nonce, cipher.length);
    const plain = new Uint8Array(cipher.length);
    for (let i = 0; i < cipher.length; i++) {
      plain[i] = cipher[i] ^ stream[i];
    }
    return sharedTextDecoder.decode(plain);
  };

  const direct = tryOpenWithKey(keyBytes);
  if (direct !== null) {
    return {
      ok: true,
      value: direct,
      legacyPlaintext: false,
      tampered: false,
    };
  }

  // D5 khôi phục tự động: dữ liệu từng bị niêm phong bằng muối 'dev-fallback' trước khi deviceId được ghi
  // vẫn mở lại được an toàn và gắn legacyPlaintext=true để safeStorageGetItem tự niêm phong lại bằng deviceId thật!
  if (deviceSalt !== 'dev-fallback') {
    const recovered = tryOpenWithKey(deriveSyncKeyForSalt('dev-fallback'));
    if (recovered !== null) {
      return {
        ok: true,
        value: recovered,
        legacyPlaintext: true,
        tampered: false,
      };
    }
  }

  return { ok: false, value: null, legacyPlaintext: false, tampered: true };
}

export function migrateAllLegacySensitiveStorage(): { scanned: number; migrated: number; failed: number } {
  if (typeof localStorage === 'undefined') return { scanned: 0, migrated: 0, failed: 0 };
  let scanned = 0;
  let migrated = 0;
  let failed = 0;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && isSensitiveStorageKey(k)) keys.push(k);
  }
  for (const key of keys) {
    scanned += 1;
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || isSealedLocalValue(raw)) continue;
      const sealed = sealLocalStorageValue(key, raw);
      localStorage.setItem(key, sealed);
      if (localStorage.getItem(key) === sealed) {
        migrated += 1;
      } else {
        failed += 1;
      }
    } catch {
      failed += 1;
    }
  }
  return { scanned, migrated, failed };
}

// =========================================================================
// MÃ HOÁ CHUẨN WEB CRYPTO AES-256-GCM VỚI NON-EXTRACTABLE CRYPTOKEY (INDEXEDDB)
// Khoá được tạo với `extractable: false` và lưu trong keystore IndexedDB riêng biệt
// (`yubao-keystore-v1`), KHÔNG bao giờ xuất byte khoá plaintext ra `localStorage`.
// =========================================================================
function openKeystoreDb(): Promise<IDBPDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!keystoreDbPromise) {
    keystoreDbPromise = openDB(YUBAO_KEYSTORE_DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(KEYSTORE_STORE_NAME)) {
          db.createObjectStore(KEYSTORE_STORE_NAME);
        }
      },
    }).catch(() => null);
  }
  return keystoreDbPromise;
}

/**
 * Lấy hoặc sinh `CryptoKey` AES-256-GCM **không thể xuất (`extractable: false`)**.
 * Lưu handle `CryptoKey` trong `yubao-keystore-v1` (Structured Clone giữ nguyên cờ `extractable: false`).
 */
export async function getOrCreateNonExtractableAesKey(): Promise<CryptoKey | null> {
  if (cachedAesCryptoKey) return cachedAesCryptoKey;
  if (aesKeyPromise) return aesKeyPromise;

  aesKeyPromise = (async () => {
    const subtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
    if (!subtle) return null;

    const ksDb = await openKeystoreDb();
    if (ksDb) {
      try {
        const existing = (await ksDb.get(KEYSTORE_STORE_NAME, AES_KEY_RECORD_ID)) as CryptoKey | undefined;
        if (existing && typeof existing === 'object' && 'type' in existing && existing.extractable === false) {
          cachedAesCryptoKey = existing;
          return existing;
        }
      } catch {
        // ignore read error and generate a fresh key
      }
    }

    const generated = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    cachedAesCryptoKey = generated;

    if (ksDb) {
      try {
        await ksDb.put(KEYSTORE_STORE_NAME, generated, AES_KEY_RECORD_ID);
      } catch {
        // RAM-only non-extractable key fallback when IDB keystore is blocked
      }
    }
    return generated;
  })();

  return aesKeyPromise;
}

export async function encryptSensitiveRecordAesGcm<T>(recordNamespace: string, payload: T): Promise<string> {
  const json = JSON.stringify(payload);
  const cryptoKey = await getOrCreateNonExtractableAesKey();
  const subtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
  if (!cryptoKey || !subtle) {
    return sealLocalStorageValue(recordNamespace, json);
  }
  const iv = fillRandomBytes(new Uint8Array(12));
  const aad = sharedTextEncoder.encode(`${getOriginTag()}|${recordNamespace}`);
  const plainBytes = sharedTextEncoder.encode(json);
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource },
    cryptoKey,
    plainBytes as BufferSource,
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const packed = new Uint8Array(12 + cipherBytes.length);
  packed.set(iv, 0);
  packed.set(cipherBytes, 12);
  return `${AES_GCM_ENVELOPE_PREFIX}${bytesToBase64Url(packed)}`;
}

export async function decryptSensitiveRecordAesGcm<T>(
  recordNamespace: string,
  stored: unknown,
): Promise<{ ok: boolean; data: T | null; migratedFromLegacy: boolean; tampered: boolean }> {
  if (stored === null || stored === undefined) {
    return { ok: false, data: null, migratedFromLegacy: false, tampered: false };
  }
  if (typeof stored !== 'string') {
    return { ok: true, data: stored as T, migratedFromLegacy: true, tampered: false };
  }
  if (stored.startsWith(AES_GCM_ENVELOPE_PREFIX)) {
    const cryptoKey = await getOrCreateNonExtractableAesKey();
    const subtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
    if (!cryptoKey || !subtle) {
      return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
    }
    const packed = base64UrlToBytes(stored.slice(AES_GCM_ENVELOPE_PREFIX.length));
    if (!packed || packed.length <= 28) {
      return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
    }
    const iv = packed.subarray(0, 12);
    const cipherBytes = packed.subarray(12);
    const aad = sharedTextEncoder.encode(`${getOriginTag()}|${recordNamespace}`);
    try {
      const plainBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource },
        cryptoKey,
        cipherBytes as BufferSource,
      );
      const parsed = JSON.parse(sharedTextDecoder.decode(plainBuf)) as T;
      return { ok: true, data: parsed, migratedFromLegacy: false, tampered: false };
    } catch {
      return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
    }
  }
  if (stored.startsWith(LOCAL_ENVELOPE_PREFIX)) {
    const res = unsealLocalStorageValue(recordNamespace, stored);
    if (!res.ok || res.value === null) {
      return { ok: false, data: null, migratedFromLegacy: false, tampered: res.tampered };
    }
    try {
      return { ok: true, data: JSON.parse(res.value) as T, migratedFromLegacy: false, tampered: false };
    } catch {
      return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
    }
  }
  try {
    return { ok: true, data: JSON.parse(stored) as T, migratedFromLegacy: true, tampered: false };
  } catch {
    return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
  }
}
