/**
 * Két Nhị Phân Chống Cào Dữ Liệu (`contentVault.ts`):
 * - Bản production (`npm run build`) đóng gói toàn bộ `content/**\/*.json` thành file nhị phân `.ybc`
 *   (header `YBC1` + khóa dòng dẫn xuất riêng theo từng đường dẫn), xóa sạch file `.json` thuần khỏi `dist/content/`.
 * - `curl .../content/en/stage-1/words.json` nhận 404; kéo thẳng `.ybc` chỉ ra byte nhị phân không đọc được.
 * - DT2-050: Tách bạch kết quả `ok` / `empty` / `error` (không gộp mọi lỗi nạp thành `null` im lặng),
 *   lưu cache giải mã trong phiên + gộp request trùng để luồng học bình thường không chạm throttle,
 *   và duy trì bộ đếm lỗi + bộ đếm lần rơi fallback + log tường minh.
 */
import { safeJsonParse } from './securityGuard';
import { CONTENT_VAULT_VER, SW_CACHE_NAME } from '../config/releaseVersion';
import { markCdnRecovered, recordCdnOutageFailure } from './cdnResilience';

export { CONTENT_VAULT_VER };

const MAGIC = [0x59, 0x42, 0x43, 0x31]; // "YBC1"
const VAULT_SEED = 'yb-atelier-vault-2026-v1';

export type ContentVaultErrorCode =
  | 'no-fetch'
  | 'invalid-path'
  | 'throttled'
  | 'version-mismatch'
  | 'network'
  | 'http-error'
  | 'corrupt-vault'
  | 'parse-error';

export interface AtomicReleaseLock {
  expectedReleaseId: string;
  reasons: string[];
  detectedAt: string;
}

export type ContentVaultResult<T> =
  | { status: 'ok'; data: T; source: 'cache' | 'ybc' | 'json'; path: string }
  | { status: 'empty'; data: T; source: 'cache' | 'ybc' | 'json'; path: string }
  | { status: 'error'; code: ContentVaultErrorCode; message: string; path: string; httpStatus?: number };

export interface ContentVaultErrorEvent {
  path: string;
  code: ContentVaultErrorCode;
  message: string;
  httpStatus?: number;
  context?: string;
  at: string;
}

export interface ContentVaultDiagnostics {
  vaultErrorCount: number;
  fallbackCount: number;
  throttleHitCount: number;
  lastError: ContentVaultErrorEvent | null;
  recentErrors: ContentVaultErrorEvent[];
}

function buildKeyCodes(pathKey: string): Uint16Array {
  const k = `${VAULT_SEED}:${pathKey}`;
  const codes = new Uint16Array(k.length);
  for (let i = 0; i < k.length; i++) codes[i] = k.charCodeAt(i);
  return codes;
}

export function sealContentJsonToBytes(pathKey: string, jsonText: string): Uint8Array {
  const raw = new TextEncoder().encode(jsonText);
  const out = new Uint8Array(MAGIC.length + raw.length);
  out.set(MAGIC, 0);
  const normKey = pathKey.replace(/^\/+/, '').replace(/\.ybc$/, '.json');
  const codes = buildKeyCodes(normKey);
  const kLen = codes.length;
  for (let i = 0; i < raw.length; i++) {
    const c1 = codes[i % kLen];
    const c2 = codes[(i * 7 + 3) % kLen];
    const b = ((c1 ^ ((c2 + i * 31) & 0xff)) + ((i * 13) & 0xff)) & 0xff;
    out[MAGIC.length + i] = raw[i] ^ b;
  }
  return out;
}

export function unsealContentBytesToJson(pathKey: string, bytes: Uint8Array): string | null {
  if (!bytes || bytes.length <= MAGIC.length) return null;
  for (let i = 0; i < MAGIC.length; i++) {
    if (bytes[i] !== MAGIC[i]) return null;
  }
  const normKey = pathKey.replace(/^\/+/, '').replace(/\.ybc$/, '.json');
  const codes = buildKeyCodes(normKey);
  const kLen = codes.length;
  const plain = new Uint8Array(bytes.length - MAGIC.length);
  for (let i = 0; i < plain.length; i++) {
    const c1 = codes[i % kLen];
    const c2 = codes[(i * 7 + 3) % kLen];
    const b = ((c1 ^ ((c2 + i * 31) & 0xff)) + ((i * 13) & 0xff)) & 0xff;
    plain[i] = bytes[MAGIC.length + i] ^ b;
  }
  return new TextDecoder().decode(plain);
}

// Chống script F12 xả vòng lặp tải toàn bộ kho dữ liệu (tối đa 40 fetch mạng chưa cache / 30 giây)
let fetchTimestamps: number[] = [];
const decodedCache = new Map<string, unknown>();
const inFlightRequests = new Map<string, Promise<ContentVaultResult<unknown>>>();

let vaultErrorCount = 0;
let fallbackCount = 0;
let throttleHitCount = 0;
let recentErrors: ContentVaultErrorEvent[] = [];
let atomicReleaseLock: AtomicReleaseLock | null = null;

export function setAtomicReleaseLock(lock: AtomicReleaseLock): void {
  atomicReleaseLock = { ...lock, reasons: [...lock.reasons] };
  decodedCache.clear();
  inFlightRequests.clear();
}

export function getAtomicReleaseLock(): AtomicReleaseLock | null {
  return atomicReleaseLock ? { ...atomicReleaseLock, reasons: [...atomicReleaseLock.reasons] } : null;
}

export function clearAtomicReleaseLock(): void {
  atomicReleaseLock = null;
}

function pushVaultError(ev: ContentVaultErrorEvent, isFallback = false): void {
  if (isFallback) {
    fallbackCount += 1;
  } else {
    vaultErrorCount += 1;
    if (ev.code === 'throttled') throttleHitCount += 1;
  }
  recentErrors = [...recentErrors.slice(-19), ev];
  console.warn(
    `[Yubao ContentVault]${isFallback ? '[Fallback]' : ''} ${ev.code} (${ev.path})${ev.context ? ` @ ${ev.context}` : ''}: ${ev.message}`,
  );
}

export function getContentVaultDiagnostics(): ContentVaultDiagnostics {
  return {
    vaultErrorCount,
    fallbackCount,
    throttleHitCount,
    lastError: recentErrors.length > 0 ? recentErrors[recentErrors.length - 1] : null,
    recentErrors: [...recentErrors],
  };
}

export function recordContentFallback(context: string, path: string, err: unknown): ContentVaultErrorEvent {
  const errObj = err as { code?: ContentVaultErrorCode; httpStatus?: number; message?: string } | null;
  const code: ContentVaultErrorCode =
    errObj && typeof errObj.code === 'string' ? errObj.code : 'network';
  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : `Không thể tải nội dung (${path}).`;
  const ev: ContentVaultErrorEvent = {
    path,
    code,
    message,
    httpStatus: typeof errObj?.httpStatus === 'number' ? errObj.httpStatus : undefined,
    context,
    at: new Date().toISOString(),
  };
  pushVaultError(ev, true);
  return ev;
}

export function clearContentVaultDiagnostics(): void {
  vaultErrorCount = 0;
  fallbackCount = 0;
  throttleHitCount = 0;
  recentErrors = [];
}

export function resetVaultCacheForTests(): void {
  decodedCache.clear();
  inFlightRequests.clear();
  atomicReleaseLock = null;
}

export function resetVaultFetchThrottle(): void {
  fetchTimestamps = [];
}

export function checkVaultFetchAllowed(nowMs = Date.now()): boolean {
  fetchTimestamps = fetchTimestamps.filter((t) => nowMs - t < 30_000);
  if (fetchTimestamps.length >= 40) return false;
  fetchTimestamps.push(nowMs);
  return true;
}

function isEmptyContentValue(val: unknown): boolean {
  if (Array.isArray(val)) return val.length === 0;
  if (val && typeof val === 'object') return Object.keys(val as Record<string, unknown>).length === 0;
  return false;
}

function toSuccessResult<T>(data: T, source: 'cache' | 'ybc' | 'json', path: string): ContentVaultResult<T> {
  return isEmptyContentValue(data)
    ? { status: 'empty', data, source, path }
    : { status: 'ok', data, source, path };
}

/**
 * Tải nội dung có niêm phong và trả kết quả tường minh `ok` / `empty` / `error`.
 * - Cache trong phiên + gộp request đang bay để luồng học bình thường không tự kích hoạt throttle 40/30s.
 * - Không bao giờ cache kết quả lỗi; mọi lỗi đều được ghi bộ đếm và log rõ nguyên nhân.
 */
export async function fetchSealedContentResult<T>(
  relJsonPath: string,
  options?: { bypassCache?: boolean },
): Promise<ContentVaultResult<T>> {
  const rawPath = String(relJsonPath ?? '');
  const cleanRel = rawPath.replace(/^\/+/, '');
  if (cleanRel.includes('..') || !cleanRel.startsWith('content/')) {
    const errRes: ContentVaultResult<T> = {
      status: 'error',
      code: 'invalid-path',
      message: `Đường dẫn nội dung không hợp lệ: ${rawPath}`,
      path: rawPath,
    };
    pushVaultError({ path: rawPath, code: 'invalid-path', message: errRes.message, at: new Date().toISOString() });
    return errRes;
  }

  if (atomicReleaseLock) {
    const errRes: ContentVaultResult<T> = {
      status: 'error',
      code: 'version-mismatch',
      message: `Phiên bản đang chạy lệch bản phát hành nguyên tử (${atomicReleaseLock.expectedReleaseId}): ${atomicReleaseLock.reasons.join('; ')}. Cần tải lại trọn bộ.`,
      path: cleanRel,
    };
    pushVaultError({ path: cleanRel, code: 'version-mismatch', message: errRes.message, at: new Date().toISOString() });
    return errRes;
  }

  if (!options?.bypassCache && decodedCache.has(cleanRel)) {
    return toSuccessResult(decodedCache.get(cleanRel) as T, 'cache', cleanRel);
  }

  if (!options?.bypassCache && inFlightRequests.has(cleanRel)) {
    return (await inFlightRequests.get(cleanRel)!) as ContentVaultResult<T>;
  }

  if (typeof fetch !== 'function') {
    const errRes: ContentVaultResult<T> = {
      status: 'error',
      code: 'no-fetch',
      message: 'Trình duyệt không hỗ trợ fetch để tải dữ liệu nội dung.',
      path: cleanRel,
    };
    pushVaultError({ path: cleanRel, code: 'no-fetch', message: errRes.message, at: new Date().toISOString() });
    return errRes;
  }

  if (!checkVaultFetchAllowed()) {
    const errRes: ContentVaultResult<T> = {
      status: 'error',
      code: 'throttled',
      message: 'Tạm giới hạn tốc độ tải nội dung (quá 40 lượt/30 giây). Vui lòng đợi vài giây rồi thử lại.',
      path: cleanRel,
    };
    pushVaultError({ path: cleanRel, code: 'throttled', message: errRes.message, at: new Date().toISOString() });
    return errRes;
  }

  const base = ((import.meta as unknown as { env?: { BASE_URL?: string; PROD?: boolean } }).env?.BASE_URL ?? '/').replace(
    /\/?$/,
    '/',
  );
  const isProd = Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);

  const runFetch = async (): Promise<ContentVaultResult<T>> => {
    const tryYbc = async (): Promise<ContentVaultResult<T>> => {
      const ybcRel = cleanRel.replace(/\.json$/, '.ybc');
      let res: Response;
      try {
        res = await fetch(`${base}${ybcRel}?v=${CONTENT_VAULT_VER}&rv=${encodeURIComponent(SW_CACHE_NAME)}`);
      } catch (err) {
        return {
          status: 'error',
          code: 'network',
          message: `Lỗi mạng khi tải ${ybcRel}: ${err instanceof Error ? err.message : String(err)}`,
          path: cleanRel,
        };
      }
      if (!res.ok) {
        return {
          status: 'error',
          code: 'http-error',
          message: `Máy chủ trả HTTP ${res.status} khi tải ${ybcRel}.`,
          path: cleanRel,
          httpStatus: res.status,
        };
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      const text = unsealContentBytesToJson(cleanRel, buf);
      if (text === null) {
        return {
          status: 'error',
          code: 'corrupt-vault',
          message: `File nội dung niêm phong bị hỏng hoặc sai định dạng YBC1: ${ybcRel}.`,
          path: cleanRel,
        };
      }
      const parsed = safeJsonParse<T>(text, 4 * 1024 * 1024);
      if (parsed === null) {
        return {
          status: 'error',
          code: 'parse-error',
          message: `Không thể giải mã JSON sau khi mở khóa ${ybcRel}.`,
          path: cleanRel,
        };
      }
      return toSuccessResult(parsed, 'ybc', cleanRel);
    };

    const tryJson = async (): Promise<ContentVaultResult<T>> => {
      let res: Response;
      try {
        res = await fetch(`${base}${cleanRel}?v=${CONTENT_VAULT_VER}`);
      } catch (err) {
        return {
          status: 'error',
          code: 'network',
          message: `Lỗi mạng khi tải ${cleanRel}: ${err instanceof Error ? err.message : String(err)}`,
          path: cleanRel,
        };
      }
      if (!res.ok) {
        return {
          status: 'error',
          code: 'http-error',
          message: `Máy chủ trả HTTP ${res.status} khi tải ${cleanRel}.`,
          path: cleanRel,
          httpStatus: res.status,
        };
      }
      const text = await res.text();
      const parsed = safeJsonParse<T>(text, 4 * 1024 * 1024);
      if (parsed === null) {
        return {
          status: 'error',
          code: 'parse-error',
          message: `Nội dung JSON bị hỏng hoặc không hợp lệ: ${cleanRel}.`,
          path: cleanRel,
        };
      }
      return toSuccessResult(parsed, 'json', cleanRel);
    };

    const primary = isProd ? await tryYbc() : await tryJson();
    if (primary.status !== 'error') {
      decodedCache.set(cleanRel, primary.data);
      markCdnRecovered();
      return primary;
    }

    const secondary = isProd ? await tryJson() : await tryYbc();
    if (secondary.status !== 'error') {
      decodedCache.set(cleanRel, secondary.data);
      markCdnRecovered();
      return secondary;
    }

    // Ưu tiên báo lỗi cụ thể (corrupt-vault / parse-error / network) thay vì lỗi 404 dự phòng
    const bestErr =
      primary.code === 'corrupt-vault' || primary.code === 'parse-error' || primary.code === 'network'
        ? primary
        : secondary.code === 'corrupt-vault' || secondary.code === 'parse-error'
          ? secondary
          : primary;

    const isCdnOrNetworkOutage =
      bestErr.code === 'network' ||
      (bestErr.code === 'http-error' &&
        typeof bestErr.httpStatus === 'number' &&
        (bestErr.httpStatus >= 500 || bestErr.httpStatus === 429));
    if (isCdnOrNetworkOutage) {
      recordCdnOutageFailure(bestErr.message, bestErr.httpStatus);
      // YL-119: Khi CDN/GitHub Pages sập hoặc mất mạng -> vẫn cho học tiếp từ bộ nhớ đệm nếu bài đã từng nạp
      if (decodedCache.has(cleanRel)) {
        return toSuccessResult(decodedCache.get(cleanRel) as T, 'cache', cleanRel);
      }
    }

    pushVaultError({
      path: cleanRel,
      code: bestErr.code,
      message: bestErr.message,
      httpStatus: bestErr.httpStatus,
      at: new Date().toISOString(),
    });
    return bestErr;
  };

  const promise = runFetch().finally(() => {
    inFlightRequests.delete(cleanRel);
  });
  inFlightRequests.set(cleanRel, promise as Promise<ContentVaultResult<unknown>>);
  return promise;
}

/**
 * API tương thích ngược: trả `T | null`, nhưng mọi lỗi vẫn được ghi nhận đầy đủ vào diagnostics + console.warn.
 * Các màn hình mới nên ưu tiên `fetchSealedContentResult` hoặc `contentLoader` (`ContentLoadError`).
 */
export async function fetchSealedContentJson<T>(relJsonPath: string): Promise<T | null> {
  const res = await fetchSealedContentResult<T>(relJsonPath);
  return res.status === 'error' ? null : res.data;
}
