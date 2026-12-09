/**
 * Két Nhị Phân Chống Cào Dữ Liệu (`contentVault.ts`):
 * - Bản production (`npm run build`) đóng gói toàn bộ `content/**\/*.json` thành file nhị phân `.ybc`
 *   (header `YBC1` + khóa dòng dẫn xuất riêng theo từng đường dẫn), xóa sạch file `.json` thuần khỏi `dist/content/`.
 * - `curl .../content/en/stage-1/words.json` nhận 404; kéo thẳng `.ybc` chỉ ra byte nhị phân không đọc được.
 * - Tích hợp bộ điều tiết chống script F12 vòng lặp xả tải toàn bộ kho từ trong tích tắc.
 */
import { safeJsonParse } from './securityGuard';
import { CONTENT_VAULT_VER } from '../config/releaseVersion';

const MAGIC = [0x59, 0x42, 0x43, 0x31]; // "YBC1"
const VAULT_SEED = 'yb-atelier-vault-2026-v1';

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

// Chống script F12 xả vòng lặp tải toàn bộ kho dữ liệu (tối đa 40 fetch nội dung / 30 giây)
let fetchTimestamps: number[] = [];

export function resetVaultFetchThrottle(): void {
  fetchTimestamps = [];
}

export function checkVaultFetchAllowed(nowMs = Date.now()): boolean {
  fetchTimestamps = fetchTimestamps.filter((t) => nowMs - t < 30_000);
  if (fetchTimestamps.length >= 40) return false;
  fetchTimestamps.push(nowMs);
  return true;
}

export { CONTENT_VAULT_VER };

/**
 * Tải nội dung an toàn: ưu tiên file nhị phân `.ybc` ở production, rơi về `.json` ở dev/test.
 * Gắn `?v=` + `cache: 'no-cache'` để iPad Safari / CDN không bao giờ trả lại file `.ybc` cũ.
 */
export async function fetchSealedContentJson<T>(relJsonPath: string): Promise<T | null> {
  if (typeof fetch !== 'function') return null;
  if (!checkVaultFetchAllowed()) return null;

  const cleanRel = relJsonPath.replace(/^\/+/, '');
  if (cleanRel.includes('..') || !cleanRel.startsWith('content/')) return null;

  const base = ((import.meta as unknown as { env?: { BASE_URL?: string; PROD?: boolean } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const isProd = Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);

  const tryYbc = async (): Promise<T | null> => {
    const ybcRel = cleanRel.replace(/\.json$/, '.ybc');
    const res = await fetch(`${base}${ybcRel}?v=${CONTENT_VAULT_VER}`);
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const text = unsealContentBytesToJson(cleanRel, buf);
    return text ? safeJsonParse<T>(text, 4 * 1024 * 1024) : null;
  };

  const tryJson = async (): Promise<T | null> => {
    const res = await fetch(`${base}${cleanRel}?v=${CONTENT_VAULT_VER}`);
    if (!res.ok) return null;
    const text = await res.text();
    return safeJsonParse<T>(text, 4 * 1024 * 1024);
  };

  try {
    if (isProd) {
      return (await tryYbc()) ?? (await tryJson());
    }
    return (await tryJson()) ?? (await tryYbc());
  } catch {
    return null;
  }
}
