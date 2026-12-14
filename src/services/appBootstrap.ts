/**
 * Khởi động phối hợp Auth (Google Redirect) & Router (`appBootstrap.ts` — Tab B):
 * - Với lượt mở app bình thường: chạy `initAuthService()` nền không chặn màn hình đầu (<60s).
 * - Khi vừa quay lại từ `signInWithRedirect` của Google (tồn tại cờ `PENDING_GOOGLE_REDIRECT_KEY` còn hạn):
 *   hiển thị màn chờ ngắn gọn và đợi `initAuthService()` xử lý xong kết quả redirect (kèm timeout an toàn)
 *   TRƯỚC khi `startRouter(root)` điều hướng mặc định `#/` -> `#/path`, tránh vòng đua đẩy người học về
 *   trang chủ ở trạng thái Khách hoặc xoá nhầm modal báo lỗi đăng nhập.
 */
import { installAuthModalRedirectBridge } from '../components/AuthModal';
import { startRouter } from '../router';
import {
  getAuthState,
  hasPossibleSavedAuthSession,
  initAuthService,
  isIncomingEmailOtpLink,
  PENDING_GOOGLE_REDIRECT_KEY,
} from './authService';
import { safeStorageGetItem } from './storageGuard';

const PENDING_GOOGLE_REDIRECT_TTL_MS = 10 * 60 * 1000;

interface PendingRedirectMeta {
  startedAt: number;
  returnHash: string;
}

export function readActivePendingGoogleRedirect(nowMs = Date.now()): PendingRedirectMeta | null {
  try {
    const raw = safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingRedirectMeta>;
    if (typeof parsed.startedAt !== 'number' || nowMs - parsed.startedAt > PENDING_GOOGLE_REDIRECT_TTL_MS) {
      return null;
    }
    const hash = typeof parsed.returnHash === 'string' && parsed.returnHash.startsWith('#/') ? parsed.returnHash : '#/profile';
    return { startedAt: parsed.startedAt, returnHash: hash };
  } catch {
    return null;
  }
}

function renderBootstrapRecoveryCard(root: HTMLElement, onRetry: () => void): void {
  root.innerHTML = `
    <div data-bootstrap-error-card style="max-width:480px;margin:56px auto;padding:26px;text-align:center;" class="clay-card">
      <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:var(--ac-ink);">Ứng dụng đang khởi động lại an toàn</h2>
      <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
        Trình duyệt vừa giới hạn một phần bộ nhớ phiên tạm, nhưng tiến độ học của bạn vẫn được giữ an toàn. Bạn bấm Thử lại hoặc tiếp tục học ở chế độ Khách nhé.
      </p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-comm" data-bootstrap-retry>Thử lại</button>
        <a href="#/path" class="btn btn-soft" data-bootstrap-guest>Tiếp tục chế độ Khách</a>
      </div>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('[data-bootstrap-retry]')?.addEventListener('click', onRetry);
  root.querySelector<HTMLAnchorElement>('[data-bootstrap-guest]')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    try {
      if (typeof window !== 'undefined') window.location.hash = '#/path';
    } catch {
      // ignore
    }
    onRetry();
  });
}

export async function bootstrapAppAuthAndRouter(
  root: HTMLElement,
  opts?: { redirectWaitTimeoutMs?: number },
): Promise<void> {
  try {
    installAuthModalRedirectBridge();
    const pending = readActivePendingGoogleRedirect();
    const incomingEmailOtp = isIncomingEmailOtpLink();
    if (pending || incomingEmailOtp) {
      const waitTitle = incomingEmailOtp ? 'Đang xác minh liên kết Email…' : 'Đang hoàn tất đăng nhập Google…';
      root.innerHTML = `
        <div data-auth-redirect-loading style="max-width:460px;margin:64px auto;padding:28px;text-align:center;" class="clay-card">
          <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:var(--ac-ink);">${waitTitle}</h2>
          <p style="margin:0;font-size:14px;color:var(--ac-muted);line-height:1.5;">Chờ giây lát để đồng bộ tài khoản và quay lại trang của bạn nhé.</p>
        </div>
      `;
      const timeoutMs = Math.max(100, opts?.redirectWaitTimeoutMs ?? 8000);
      let timerId: ReturnType<typeof setTimeout> | null = null;
      await Promise.race([
        initAuthService().catch(() => {}),
        new Promise<void>((resolve) => {
          timerId = setTimeout(resolve, timeoutMs);
        }),
      ]);
      if (timerId !== null) clearTimeout(timerId);

      // Giữ đúng trang xuất phát (vd. #/profile) nếu Google redirect hoặc Email OTP quay về root không kèm #hash.
      if (typeof window !== 'undefined' && (!window.location.hash || window.location.hash === '#/')) {
        const targetHash =
          pending?.returnHash || (getAuthState().kind === 'signed-in' ? '#/profile' : '#/path');
        window.location.hash = targetHash;
      }
    }
    await startRouter(root);
    // PHẦN 3: Trên lượt mở app bình thường (không có redirect Google / Email OTP đang chờ):
    // - Nếu máy có dấu hiệu phiên đăng nhập cũ (hoặc không thể kiểm tra IndexedDB trên Safari cũ),
    //   khởi chạy `initAuthService()` ngay để khôi phục tài khoản & merge tiến độ an toàn.
    // - Nếu chắc chắn là Khách mới 100%, bỏ qua tải Firebase SDK lúc mở trang (0 KB Firebase cho Khách!).
    if (!pending && !incomingEmailOtp) {
      const scheduleIdle = (cb: () => void, fallbackMs: number) => {
        if (typeof window !== 'undefined' && typeof (window as unknown as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => void }).requestIdleCallback === 'function') {
          (window as unknown as { requestIdleCallback: (fn: () => void, o?: { timeout: number }) => void }).requestIdleCallback(cb, { timeout: fallbackMs });
        } else {
          setTimeout(cb, Math.min(fallbackMs, 150));
        }
      };
      void hasPossibleSavedAuthSession().then((maybeSignedIn) => {
        if (maybeSignedIn) {
          scheduleIdle(() => {
            void initAuthService();
          }, 800);
        }
      });
    }
  } catch (err) {
    console.warn('[Yubao Bootstrap] Fallback an toàn khi khởi động:', err);
    renderBootstrapRecoveryCard(root, () => {
      void bootstrapAppAuthAndRouter(root, opts);
    });
  }
}
