/**
 * P0 Tự hồi phục lỗi chunk cũ sau deploy (`chunkRecovery.ts`):
 * - Khi người học mở tab/PWA giữ HTML/JS cũ sau khi deploy bản mới, trình duyệt nạp dynamic import
 *   có thể gặp lỗi `Importing a module script failed` (Safari/WebKit) hoặc `Failed to fetch dynamically imported module` (Chrome).
 * - Tự động lưu đệm RAM -> Storage, kích hoạt Service Worker chờ (nếu có), và tải lại trang ĐÚNG 1 LẦN
 *   trong cửa sổ 60 giây để lấy bản mới nhất (chống vòng lặp reload vô hạn).
 * - Mọi thông điệp hiển thị cho người học luôn hoàn toàn bằng tiếng Việt thân thiện, 0 chuỗi lỗi kỹ thuật tiếng Anh.
 */

import { flushRamBufferToStorage } from './storageGuard';

const CHUNK_RELOAD_TS_KEY = 'yubao-chunk-reload-ts-v1';
const CHUNK_RELOAD_COOLDOWN_MS = 60_000;

const STALE_CHUNK_PATTERNS: RegExp[] = [
  /importing a module script failed/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /loading chunk [\w-]+ failed/i,
  /loading css chunk [\w-]+ failed/i,
  /unable to preload css/i,
  /chunkloaderror/i,
  /failed to load module script/i,
];

export function extractErrorMessage(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message || err.name || '';
  if (typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
}

/** Nhận diện lỗi nạp chunk/module JS-CSS cũ sau khi deploy bản mới. */
export function isStaleChunkError(err: unknown): boolean {
  const msg = extractErrorMessage(err);
  const name = err instanceof Error ? err.name : '';
  const combined = `${name} ${msg}`.trim();
  if (!combined) return false;
  return STALE_CHUNK_PATTERNS.some((rx) => rx.test(combined));
}

function readLastChunkReloadAt(storage?: Pick<Storage, 'getItem'> | null): number {
  try {
    const target = storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (!target) return 0;
    const raw = target.getItem(CHUNK_RELOAD_TS_KEY);
    const parsed = Number(raw ?? 0);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLastChunkReloadAt(nowMs: number, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const target = storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (!target) return;
    target.setItem(CHUNK_RELOAD_TS_KEY, String(nowMs));
  } catch {
    // ignore private mode
  }
}

export function clearChunkReloadCooldown(storage?: Pick<Storage, 'removeItem'> | null): void {
  try {
    const target = storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (!target) return;
    target.removeItem(CHUNK_RELOAD_TS_KEY);
  } catch {
    // ignore
  }
}

export interface ChunkReloadOptions {
  nowMs?: number;
  cooldownMs?: number;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  reloadFn?: () => void;
  activateWaitingSw?: boolean;
}

/**
 * Thử tự động tải lại trang ĐÚNG 1 LẦN để lấy bản mới nhất khi gặp lỗi chunk cũ.
 * Trả `true` nếu đã kích hoạt tải lại; trả `false` nếu vừa mới tải lại trong vòng 60s (tránh lặp vô hạn).
 */
export function attemptOneShotChunkReload(opts: ChunkReloadOptions = {}): boolean {
  const nowMs = opts.nowMs ?? Date.now();
  const cooldownMs = Math.max(5_000, opts.cooldownMs ?? CHUNK_RELOAD_COOLDOWN_MS);
  const lastReloadAt = readLastChunkReloadAt(opts.storage);
  if (lastReloadAt > 0 && nowMs - lastReloadAt < cooldownMs) {
    return false;
  }

  writeLastChunkReloadAt(nowMs, opts.storage);
  try {
    flushRamBufferToStorage();
  } catch {
    // ignore storage flush error
  }

  if (opts.activateWaitingSw !== false && typeof navigator !== 'undefined' && navigator.serviceWorker) {
    try {
      void navigator.serviceWorker.getRegistration?.().then((reg) => {
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'YUBAO_SKIP_WAITING' });
        } else {
          void reg?.update?.().catch(() => {});
        }
      }).catch(() => {});
    } catch {
      // ignore SW error
    }
  }

  const doReload =
    opts.reloadFn ??
    (() => {
      if (typeof window !== 'undefined' && window.location) {
        window.location.reload();
      }
    });

  try {
    doReload();
    return true;
  } catch {
    return false;
  }
}

/**
 * Chuyển mọi thông báo lỗi kỹ thuật (đặc biệt lỗi tiếng Anh của trình duyệt/chunk/mạng)
 * sang câu tiếng Việt thân thiện, dễ hiểu cho người học.
 */
export function formatFriendlyRouteErrorVi(err: unknown): string {
  if (isStaleChunkError(err)) {
    return 'Ứng dụng vừa có bản cập nhật mới nên màn hình này cần tải lại để đồng bộ. Bạn hãy bấm "Thử tải lại" (hoặc kiểm tra kết nối mạng) — tiến độ học tập vẫn được giữ nguyên.';
  }
  const msg = extractErrorMessage(err);
  if (/network|offline|failed to fetch|load failed|timeout|abort/i.test(msg)) {
    return 'Kết nối mạng đang chập chờn nên chưa tải xong màn hình này. Bạn hãy kiểm tra Wi-Fi/4G rồi bấm "Thử tải lại" nhé.';
  }
  if (/indexeddb|idb|quota|storage/i.test(msg)) {
    return 'Bộ nhớ trình duyệt đang bận hoặc sắp đầy. Bạn hãy bấm "Thử tải lại" để khôi phục phiên học nhé.';
  }
  return 'Chưa thể mở màn hình này ngay lúc này. Bạn hãy bấm "Thử tải lại" hoặc quay về Lộ trình học — tiến độ của bạn vẫn an toàn.';
}
