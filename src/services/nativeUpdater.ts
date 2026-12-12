/**
 * Trình kiểm tra & thông báo cập nhật nhẹ cho bản Windows EXE (Tauri 2 — GitHub Releases):
 * - Không bao giờ tự khởi động lại hoặc cắt ngang khi người học đang làm dở bài (`isInActiveLessonRoute`).
 * - Nếu đang ở trong bài học, giữ bản cập nhật chờ và chỉ hiện banner khi quay về màn hình ngoài bài.
 * - Lưu bộ đệm RAM trước khi `relaunch()` để bảo toàn 100% tiến độ.
 */
import { escapeHtml } from '../utils/html';
import {
  getAppVersion,
  isTauriRuntime,
  RELEASES_LATEST_API_URL,
  RELEASES_LATEST_PAGE_URL,
  WINDOWS_EXE_DOWNLOAD_URL,
  openSystemBrowser,
  type TauriBridgeLike,
  type TauriUpdateHandleLike,
} from './nativeShell';
import { flushRamBufferToStorage } from './storageGuard';

const NATIVE_UPDATE_ATTR = 'data-native-update-banner';
const DISMISS_SESSION_KEY = 'yubao-native-update-dismissed-v1';

export interface NativeUpdateDescriptor {
  version: string;
  notes?: string;
  handle?: TauriUpdateHandleLike | null;
  downloadUrl?: string;
}

let deferredUpdate: NativeUpdateDescriptor | null = null;
let routeWatcherBound = false;
let updaterBooted = false;

export function compareSemver(a: string, b: string): number {
  const clean = (v: string) =>
    String(v ?? '')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = clean(a);
  const pb = clean(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

/** Trả `true` khi người học đang làm dở bài học hoặc bài thi (cấm làm gián đoạn). */
export function isInActiveLessonRoute(hash = typeof window !== 'undefined' ? window.location.hash : ''): boolean {
  const clean = String(hash ?? '').trim().toLowerCase();
  return (
    clean.startsWith('#/duo/') ||
    clean.startsWith('#/mock-test') ||
    clean.startsWith('#/match-madness') ||
    clean.startsWith('#/en/lesson/') ||
    clean.startsWith('#/en/legendary/') ||
    clean.startsWith('#/en/mistakes/') ||
    clean.startsWith('#/en/recover-heart/') ||
    clean.startsWith('#/en/foundation/') ||
    clean.startsWith('#/en/match-madness') ||
    clean.startsWith('#/ja/lesson/') ||
    clean.startsWith('#/ja/legendary/') ||
    clean.startsWith('#/ja/mistakes/') ||
    clean.startsWith('#/ja/recover-heart/') ||
    clean.startsWith('#/ja/foundation/') ||
    clean.startsWith('#/ja/match-madness')
  );
}

function isDismissedThisSession(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markDismissedThisSession(): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
  } catch {
    // ignore
  }
}

export function resetNativeUpdaterForTests(): void {
  deferredUpdate = null;
  routeWatcherBound = false;
  updaterBooted = false;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(DISMISS_SESSION_KEY);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.querySelector(`[${NATIVE_UPDATE_ATTR}]`)?.remove();
  }
}

export function getDeferredNativeUpdateForTests(): NativeUpdateDescriptor | null {
  return deferredUpdate;
}

export async function checkForNativeDesktopUpdate(
  currentVersion = getAppVersion(),
): Promise<NativeUpdateDescriptor | null> {
  if (!isTauriRuntime()) return null;
  const w = (typeof window !== 'undefined' ? window : null) as (Window & { __TAURI__?: TauriBridgeLike }) | null;

  // 1) Ưu tiên Tauri Updater plugin (khi bản release có chữ ký updater + latest.json)
  if (w?.__TAURI__?.updater?.check) {
    try {
      const update = await w.__TAURI__.updater.check();
      if (update?.available && update.version && compareSemver(update.version, currentVersion) > 0) {
        return {
          version: update.version,
          notes: update.body,
          handle: update,
        };
      }
    } catch {
      // Nếu bản chưa ký pubkey updater, rơi mềm sang kiểm tra GitHub Releases API bên dưới
    }
  }

  // 2) Fallback an toàn: đọc tag mới nhất từ GitHub Releases (chỉ mở trang tải khi có bản mới hơn)
  try {
    const res = await fetch(RELEASES_LATEST_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tag_name?: string; html_url?: string };
    const tagVer = String(data?.tag_name ?? '').trim().replace(/^v/i, '');
    if (tagVer && compareSemver(tagVer, currentVersion) > 0) {
      return {
        version: tagVer,
        downloadUrl: data?.html_url || WINDOWS_EXE_DOWNLOAD_URL,
      };
    }
  } catch {
    // offline hoặc rate-limit GitHub API -> im lặng
  }
  return null;
}

function bindDeferredRouteWatcher(): void {
  if (routeWatcherBound || typeof window === 'undefined') return;
  routeWatcherBound = true;
  window.addEventListener('hashchange', () => {
    if (!deferredUpdate) return;
    if (!isInActiveLessonRoute(window.location.hash)) {
      const pending = deferredUpdate;
      deferredUpdate = null;
      showNativeUpdateBanner(pending);
    }
  });
}

export function showNativeUpdateBanner(info: NativeUpdateDescriptor): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (isDismissedThisSession()) return null;

  if (isInActiveLessonRoute(typeof window !== 'undefined' ? window.location.hash : '')) {
    deferredUpdate = info;
    bindDeferredRouteWatcher();
    return null;
  }

  const existing = document.querySelector<HTMLElement>(`[${NATIVE_UPDATE_ATTR}]`);
  if (existing) return existing;

  const bar = document.createElement('div');
  bar.setAttribute(NATIVE_UPDATE_ATTR, '1');
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  bar.style.cssText =
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9998;max-width:min(94vw,540px);width:max-content;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 15px;border-radius:14px;background:var(--ac-surface,#FFFFFF);color:var(--ac-ink,#111827);border:2px solid var(--ac-brand,#0E7C66);box-shadow:0 14px 36px rgba(15,23,42,0.22);font-size:13.5px;font-weight:700;';
  bar.innerHTML = `
    <span data-native-update-text style="flex:1;min-width:190px;color:var(--ac-ink);line-height:1.45;">
      Đã có Yubao Lang bản <strong>v${escapeHtml(info.version)}</strong> — bấm cập nhật khi rảnh (giữ nguyên toàn bộ tiến độ).
    </span>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button type="button" class="btn btn-sm btn-comm" data-native-update-apply style="padding:7px 13px;font-size:12.5px;">Cập nhật ngay</button>
      <button type="button" class="btn btn-sm btn-soft" data-native-update-dismiss style="padding:7px 11px;font-size:12.5px;">Để sau</button>
    </div>
  `;

  bar.querySelector<HTMLButtonElement>('[data-native-update-apply]')?.addEventListener('click', () => {
    const btn = bar.querySelector<HTMLButtonElement>('[data-native-update-apply]');
    const textEl = bar.querySelector<HTMLElement>('[data-native-update-text]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang chuẩn bị…';
    }
    try {
      flushRamBufferToStorage();
    } catch {
      // ignore
    }
    void (async () => {
      const w = (typeof window !== 'undefined' ? window : null) as (Window & { __TAURI__?: TauriBridgeLike }) | null;
      if (info.handle?.downloadAndInstall) {
        try {
          if (textEl) textEl.textContent = `Đang tải bản v${info.version}…`;
          await info.handle.downloadAndInstall();
          if (w?.__TAURI__?.process?.relaunch) {
            await w.__TAURI__.process.relaunch();
            return;
          }
        } catch {
          // rơi về mở trang tải trực tiếp
        }
      }
      await openSystemBrowser(info.downloadUrl || WINDOWS_EXE_DOWNLOAD_URL || RELEASES_LATEST_PAGE_URL);
      bar.remove();
    })();
  });

  bar.querySelector<HTMLButtonElement>('[data-native-update-dismiss]')?.addEventListener('click', () => {
    markDismissedThisSession();
    bar.remove();
  });

  document.body.appendChild(bar);
  return bar;
}

export function initNativeDesktopUpdater(): void {
  if (updaterBooted || !isTauriRuntime()) return;
  updaterBooted = true;
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    void checkForNativeDesktopUpdate().then((info) => {
      if (info) showNativeUpdateBanner(info);
    });
  }, 4500);
}
