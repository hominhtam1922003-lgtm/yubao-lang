/**
 * Lớp bảo vệ dữ liệu học nhạy cảm lưu trong trình duyệt (`localDataCrypto.ts`, YL-133):
 * - Bảo vệ dữ liệu lưu trong `localStorage` (đồng bộ) bằng phong bì xác thực `ybsec1:`
 *   (nonce ngẫu nhiên 64-bit + mã dòng dẫn xuất từ khóa thiết bị ngẫu nhiên 256-bit + MAC 64-bit).
 * - Cung cấp mã hóa chuẩn **AES-256-GCM** qua Web Crypto API (`crypto.subtle`) cho luồng bất đồng bộ / IndexedDB
 *   (`yb-aesgcm-v1:`).
 * - Hỗ trợ **migration tự động không mất dữ liệu cũ**: dữ liệu plaintext cũ đọc lên nguyên vẹn và tự nâng cấp
 *   sang phong bì bảo vệ ngay tại chỗ.
 * - Giới hạn trung thực: mã hóa cục bộ chặn lộ plaintext khi xem trực tiếp `localStorage`/IndexedDB trên máy dùng chung;
 *   không thay thế xác thực phía máy chủ nếu kẻ tấn công đã chạy được JS tùy ý trong cùng origin (được chặn ở YL-136).
 */

export const LOCAL_ENVELOPE_PREFIX = 'ybsec1:';
export const AES_GCM_ENVELOPE_PREFIX = 'yb-aesgcm-v1:';
const VAULT_KEY_STORAGE = 'yubao-vault-material-v1';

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
] as const;

const EXEMPT_META_KEYS = new Set<string>([
  VAULT_KEY_STORAGE,
  'yubao-device-id-v1',
  'yubao-trusted-clock-v1',
  'yubao-lang-theme',
]);

let cachedKeyBytes: Uint8Array | null = null;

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
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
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

export function getOrCreateDeviceKeyMaterial(): Uint8Array {
  if (cachedKeyBytes && cachedKeyBytes.length === 32) return cachedKeyBytes;
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(VAULT_KEY_STORAGE);
      if (stored) {
        const decoded = base64UrlToBytes(stored);
        if (decoded && decoded.length === 32) {
          cachedKeyBytes = decoded;
          return decoded;
        }
      }
    }
  } catch {
    // ignore storage read error
  }
  const fresh = fillRandomBytes(new Uint8Array(32));
  cachedKeyBytes = fresh;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VAULT_KEY_STORAGE, bytesToBase64Url(fresh));
    }
  } catch {
    // RAM-only fallback when storage is locked
  }
  return fresh;
}

export function resetLocalCryptoKeyForTests(): void {
  cachedKeyBytes = null;
}

function rotl32(v: number, r: number): number {
  return ((v << r) | (v >>> (32 - r))) >>> 0;
}

/**
 * Tạo dòng byte giả ngẫu nhiên theo khóa 256-bit + ngữ cảnh (`key`, `origin`) + `nonce` 64-bit
 * bằng trộn ARX 4 trạng thái 32-bit.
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
    s2 = (Math.imul(s2 + s1, 0x85ebca6b)) >>> 0;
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
  const keyBytes = getOrCreateDeviceKeyMaterial();
  const encoder = new TextEncoder();
  const plainBytes = encoder.encode(plaintext);
  const ctxBytes = encoder.encode(`${getOriginTag()}|${storageKey}`);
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
  // Migration không mất dữ liệu cũ: chuỗi plaintext trước YL-133 vẫn đọc nguyên vẹn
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
  const keyBytes = getOrCreateDeviceKeyMaterial();
  const encoder = new TextEncoder();
  const ctxBytes = encoder.encode(`${getOriginTag()}|${storageKey}`);
  const expectedMac = computeEnvelopeMac(keyBytes, ctxBytes, nonce, cipher);

  let diff = 0;
  for (let i = 0; i < 8; i++) diff |= mac[i] ^ expectedMac[i];
  if (diff !== 0) {
    return { ok: false, value: null, legacyPlaintext: false, tampered: true };
  }

  const stream = deriveKeystream(keyBytes, ctxBytes, nonce, cipher.length);
  const plain = new Uint8Array(cipher.length);
  for (let i = 0; i < cipher.length; i++) {
    plain[i] = cipher[i] ^ stream[i];
  }
  return {
    ok: true,
    value: new TextDecoder().decode(plain),
    legacyPlaintext: false,
    tampered: false,
  };
}

/**
 * Quét toàn bộ `localStorage` và nâng cấp mọi khóa nhạy cảm còn ở dạng plaintext cũ sang `ybsec1:`
 * mà không làm mất bất kỳ trường dữ liệu nào.
 */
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
// LỚP MÃ HÓA BẤT ĐỒNG BỘ CHUẨN WEB CRYPTO AES-256-GCM (CHO INDEXEDDB / RECORD)
// =========================================================================
async function importAesGcmKey(): Promise<CryptoKey | null> {
  const subtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) return null;
  const raw = getOrCreateDeviceKeyMaterial();
  const keyCopy = new Uint8Array(raw.length);
  keyCopy.set(raw);
  return await subtle.importKey('raw', keyCopy.buffer, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptSensitiveRecordAesGcm<T>(recordNamespace: string, payload: T): Promise<string> {
  const json = JSON.stringify(payload);
  const cryptoKey = await importAesGcmKey();
  const subtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
  if (!cryptoKey || !subtle) {
    // Fallback đồng bộ nếu môi trường không hỗ trợ Web Crypto Subtle
    return sealLocalStorageValue(recordNamespace, json);
  }
  const iv = fillRandomBytes(new Uint8Array(12));
  const aad = new TextEncoder().encode(`${getOriginTag()}|${recordNamespace}`);
  const plainBytes = new TextEncoder().encode(json);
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
  // Bản ghi IndexedDB cũ lưu dạng object plaintext -> trả nguyên vẹn để caller tự nâng cấp không mất dữ liệu
  if (typeof stored !== 'string') {
    return { ok: true, data: stored as T, migratedFromLegacy: true, tampered: false };
  }
  if (stored.startsWith(AES_GCM_ENVELOPE_PREFIX)) {
    const cryptoKey = await importAesGcmKey();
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
    const aad = new TextEncoder().encode(`${getOriginTag()}|${recordNamespace}`);
    try {
      const plainBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource },
        cryptoKey,
        cipherBytes as BufferSource,
      );
      const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as T;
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
  // Chuỗi JSON plaintext cũ
  try {
    return { ok: true, data: JSON.parse(stored) as T, migratedFromLegacy: true, tampered: false };
  } catch {
    return { ok: false, data: null, migratedFromLegacy: false, tampered: true };
  }
}
