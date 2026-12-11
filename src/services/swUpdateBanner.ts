/**
 * Thanh thông báo cập nhật nóng Service Worker (PHẦN 6 — Hot Update):
 * - Không bao giờ ép tải lại khi người học đang làm dở bài.
 * - Khi phát hiện bản Service Worker mới ở trạng thái `waiting`, hiển thị thanh thông báo
 *   "Có bản cập nhật mới — bấm để áp dụng".
 * - Chỉ khi người dùng bấm nút áp dụng mới gửi `YUBAO_SKIP_WAITING` và tải lại sau `controllerchange`,
 *   bảo toàn 100% tiến độ trong IndexedDB & localStorage.
 */

export interface SwUpdateBannerOptions {
  waitingWorker: Pick<ServiceWorker, 'postMessage'> & { state?: string };
  onApply?: () => void;
  onDismiss?: () => void;
  reloadFn?: () => void;
  applyTimeoutMs?: number;
}

import { flushRamBufferToStorage } from './storageGuard';

const BANNER_ATTR = 'data-sw-update-banner';
const DISMISS_SESSION_KEY = 'yubao-sw-update-dismissed-v1';
let pendingWaitingWorker: (Pick<ServiceWorker, 'postMessage'> & { state?: string }) | null = null;
let userRequestedApply = false;
let swLifecycleBound = false;
let activeApplyTimeout: number | null = null;
let activeReloadFn: () => void = () => window.location.reload();

function isSwBannerDismissedThisSession(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markSwBannerDismissedThisSession(): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
  } catch {
    // ignore private mode
  }
}

function clearSwBannerDismissed(): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(DISMISS_SESSION_KEY);
  } catch {
    // ignore
  }
}

function clearApplyTimeout(): void {
  if (activeApplyTimeout !== null) {
    window.clearTimeout(activeApplyTimeout);
    activeApplyTimeout = null;
  }
}

export function hideSwUpdateBanner(): void {
  clearApplyTimeout();
  if (typeof document === 'undefined') return;
  document.querySelector(`[${BANNER_ATTR}]`)?.remove();
}

export function showSwUpdateBanner(opts: SwUpdateBannerOptions): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (isSwBannerDismissedThisSession()) return null;
  pendingWaitingWorker = opts.waitingWorker;
  if (opts.reloadFn) activeReloadFn = opts.reloadFn;

  const existing = document.querySelector<HTMLElement>(`[${BANNER_ATTR}]`);
  if (existing) return existing;

  const bar = document.createElement('div');
  bar.setAttribute(BANNER_ATTR, '1');
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  bar.style.cssText =
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9998;max-width:min(94vw,540px);width:max-content;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 15px;border-radius:14px;background:var(--ac-surface,#FFFFFF);color:var(--ac-ink,#111827);border:2px solid var(--ac-brand,#0E7C66);box-shadow:0 14px 36px rgba(15,23,42,0.22);font-size:13.5px;font-weight:700;';
  bar.innerHTML = `
    <span data-sw-update-text style="flex:1;min-width:190px;color:var(--ac-ink);line-height:1.45;">Có bản cập nhật mới — bấm để áp dụng (tiến độ và hồ sơ hiện tại được giữ nguyên)</span>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button type="button" class="btn btn-sm btn-comm" data-sw-update-apply style="padding:7px 13px;font-size:12.5px;">Áp dụng ngay</button>
      <button type="button" class="btn btn-sm btn-soft" data-sw-update-dismiss style="padding:7px 11px;font-size:12.5px;">Để sau</button>
    </div>
  `;

  const triggerSafeReload = (btn: HTMLButtonElement | null, textEl: HTMLElement | null) => {
    clearApplyTimeout();
    userRequestedApply = false;
    try {
      // Bảo vệ hồ sơ/tuổi/ngôn ngữ/tiến độ đang chờ ghi trong RAM trước khi tải lại
      flushRamBufferToStorage();
    } catch {
      // ignore flush errors
    }
    try {
      activeReloadFn();
      hideSwUpdateBanner();
    } catch {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Tải lại ngay';
      }
      if (textEl) {
        textEl.textContent = 'Không tự tải lại được — bạn bấm "Tải lại ngay" để hoàn tất cập nhật nhé.';
      }
    }
  };

  bar.querySelector<HTMLButtonElement>('[data-sw-update-apply]')?.addEventListener('click', (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const textEl = bar.querySelector<HTMLElement>('[data-sw-update-text]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang áp dụng…';
    }
    userRequestedApply = true;
    // Item #2: Nếu worker đã chuyển sang activated/redundant sẵn, tải lại ngay không chờ treo >10s
    const curState = pendingWaitingWorker?.state;
    if (curState === 'activated' || curState === 'redundant') {
      opts.onApply?.();
      triggerSafeReload(btn, textEl);
      return;
    }
    let postOk = false;
    try {
      if (pendingWaitingWorker) {
        pendingWaitingWorker.postMessage({ type: 'YUBAO_SKIP_WAITING' });
        postOk = true;
      }
    } catch {
      postOk = false;
    }
    opts.onApply?.();
    if (!postOk) {
      triggerSafeReload(btn, textEl);
      return;
    }
    // Item #2: Watchdog cứng tối đa 3,5 giây — nếu trình duyệt không phát controllerchange thì tự tải lại (chấm dứt treo >10s)
    clearApplyTimeout();
    const timeoutMs = Math.max(500, opts.applyTimeoutMs ?? 3500);
    activeApplyTimeout = window.setTimeout(() => {
      if (!userRequestedApply) return;
      triggerSafeReload(btn, textEl);
    }, timeoutMs);
  });

  bar.querySelector<HTMLButtonElement>('[data-sw-update-dismiss]')?.addEventListener('click', () => {
    clearApplyTimeout();
    userRequestedApply = false;
    markSwBannerDismissedThisSession();
    bar.remove();
    opts.onDismiss?.();
  });

  document.body.appendChild(bar);
  return bar;
}

export function attachSwRegistrationUpdateHooks(
  reg: ServiceWorkerRegistration,
  reloadFn: () => void = () => window.location.reload(),
): void {
  activeReloadFn = reloadFn;
  const notifyWaiting = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return;
    showSwUpdateBanner({ waitingWorker: worker, reloadFn });
  };

  if (reg.waiting && navigator.serviceWorker?.controller) {
    notifyWaiting(reg.waiting);
  }

  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker?.controller) {
        notifyWaiting(reg.waiting ?? installing);
      }
    });
  });

  if (!swLifecycleBound && typeof navigator !== 'undefined' && navigator.serviceWorker) {
    swLifecycleBound = true;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!userRequestedApply) return;
      clearApplyTimeout();
      userRequestedApply = false;
      try {
        flushRamBufferToStorage();
      } catch {
        // ignore flush errors
      }
      try {
        activeReloadFn();
        hideSwUpdateBanner();
      } catch {
        const banner = document.querySelector(`[${BANNER_ATTR}]`);
        const btn = banner?.querySelector<HTMLButtonElement>('[data-sw-update-apply]') ?? null;
        const textEl = banner?.querySelector<HTMLElement>('[data-sw-update-text]') ?? null;
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Tải lại ngay';
        }
        if (textEl) {
          textEl.textContent = 'Không tự tải lại được — bạn bấm "Tải lại ngay" để hoàn tất cập nhật nhé.';
        }
      }
    });
  }
}

export function initSwHotUpdate(baseUrl: string): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const registerNow = () => {
    void navigator.serviceWorker
      .register(`${normalizedBase}sw.js`)
      .then((reg) => {
        attachSwRegistrationUpdateHooks(reg);
        void reg.update().catch(() => {});
        // Kiểm tra cập nhật định kỳ khi quay lại tab hoặc mỗi 15 phút (không ép tải lại)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void reg.update().catch(() => {});
          }
        });
        window.setInterval(() => {
          void reg.update().catch(() => {});
        }, 15 * 60_000);
      })
      .catch(() => {});
  };
  if (document.readyState === 'complete') {
    registerNow();
  } else {
    window.addEventListener('load', registerNow, { once: true });
  }
}

export function resetSwUpdateBannerForTests(): void {
  clearApplyTimeout();
  clearSwBannerDismissed();
  pendingWaitingWorker = null;
  userRequestedApply = false;
  swLifecycleBound = false;
  activeReloadFn = () => window.location.reload();
  hideSwUpdateBanner();
}
