/**
 * Thanh thông báo cập nhật nóng Service Worker (PHẦN 6 — Hot Update):
 * - Không bao giờ ép tải lại khi người học đang làm dở bài.
 * - Khi phát hiện bản Service Worker mới ở trạng thái `waiting`, hiển thị thanh thông báo
 *   "Có bản cập nhật mới — bấm để áp dụng".
 * - Chỉ khi người dùng bấm nút áp dụng mới gửi `YUBAO_SKIP_WAITING` và tải lại sau `controllerchange`,
 *   bảo toàn 100% tiến độ trong IndexedDB & localStorage.
 */

export interface SwUpdateBannerOptions {
  waitingWorker: Pick<ServiceWorker, 'postMessage'>;
  onApply?: () => void;
  onDismiss?: () => void;
}

const BANNER_ATTR = 'data-sw-update-banner';
let pendingWaitingWorker: Pick<ServiceWorker, 'postMessage'> | null = null;
let userRequestedApply = false;
let swLifecycleBound = false;

export function hideSwUpdateBanner(): void {
  if (typeof document === 'undefined') return;
  document.querySelector(`[${BANNER_ATTR}]`)?.remove();
}

export function showSwUpdateBanner(opts: SwUpdateBannerOptions): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  pendingWaitingWorker = opts.waitingWorker;

  const existing = document.querySelector<HTMLElement>(`[${BANNER_ATTR}]`);
  if (existing) return existing;

  const bar = document.createElement('div');
  bar.setAttribute(BANNER_ATTR, '1');
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  bar.style.cssText =
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9998;max-width:min(94vw,520px);width:max-content;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:var(--ac-ink,#111827);color:#FFFFFF;box-shadow:0 12px 32px rgba(0,0,0,0.24);font-size:13.5px;font-weight:700;';
  bar.innerHTML = `
    <span style="flex:1;min-width:190px;">Có bản cập nhật mới — bấm để áp dụng (tiến độ được giữ nguyên)</span>
    <div style="display:flex;gap:6px;align-items:center;">
      <button type="button" class="btn btn-sm btn-comm" data-sw-update-apply style="padding:6px 12px;font-size:12.5px;">Áp dụng ngay</button>
      <button type="button" class="btn btn-sm btn-soft" data-sw-update-dismiss style="padding:6px 10px;font-size:12px;">Để sau</button>
    </div>
  `;

  bar.querySelector<HTMLButtonElement>('[data-sw-update-apply]')?.addEventListener('click', (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang áp dụng…';
    }
    userRequestedApply = true;
    try {
      pendingWaitingWorker?.postMessage({ type: 'YUBAO_SKIP_WAITING' });
    } catch {
      // ignore postMessage error
    }
    opts.onApply?.();
  });

  bar.querySelector<HTMLButtonElement>('[data-sw-update-dismiss]')?.addEventListener('click', () => {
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
  const notifyWaiting = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return;
    showSwUpdateBanner({ waitingWorker: worker });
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
      userRequestedApply = false;
      hideSwUpdateBanner();
      reloadFn();
    });
  }
}

export function initSwHotUpdate(baseUrl: string): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  window.addEventListener('load', () => {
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
  });
}

export function resetSwUpdateBannerForTests(): void {
  pendingWaitingWorker = null;
  userRequestedApply = false;
  swLifecycleBound = false;
  hideSwUpdateBanner();
}
