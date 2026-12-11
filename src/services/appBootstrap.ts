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
import { getAuthState, initAuthService, PENDING_GOOGLE_REDIRECT_KEY } from './authService';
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

export async function bootstrapAppAuthAndRouter(
  root: HTMLElement,
  opts?: { redirectWaitTimeoutMs?: number },
): Promise<void> {
  installAuthModalRedirectBridge();
  const pending = readActivePendingGoogleRedirect();
  if (pending) {
    root.innerHTML = `
      <div data-auth-redirect-loading style="max-width:460px;margin:64px auto;padding:28px;text-align:center;" class="clay-card">
        <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:var(--ac-ink);">Đang hoàn tất đăng nhập Google…</h2>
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

    // Giữ đúng trang xuất phát (vd. #/profile) nếu Google redirect về root không kèm #hash,
    // tránh để startRouter đẩy về #/path (trang chủ) trong trạng thái chưa rõ ràng.
    if (typeof window !== 'undefined' && (!window.location.hash || window.location.hash === '#/')) {
      const targetHash = pending.returnHash || (getAuthState().kind === 'signed-in' ? '#/profile' : '#/path');
      window.location.hash = targetHash;
    }
  }
  await startRouter(root);
  // PHẦN 3: Trên lượt mở app bình thường (không có redirect Google đang chờ), khởi chạy Firebase Auth
  // SAU khi màn hình đầu đã sơn xong để gói SDK xác thực không tranh băng thông 4G với LCP.
  if (!pending) {
    void initAuthService();
  }
}
