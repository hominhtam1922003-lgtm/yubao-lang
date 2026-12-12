/**
 * Cầu nối đăng nhập Google qua trình duyệt hệ thống cho ứng dụng Windows Desktop (`#/native-auth`):
 * - Tauri WebView2 mở trình duyệt ngoài tới `https://yubao.online/#/native-auth?platform=tauri&state=<nonce>`.
 * - Sau khi người học hoàn tất Google Sign-In chuẩn trên trình duyệt thật, lấy `idToken` / `accessToken`
 *   của Firebase `GoogleAuthProvider.credentialFromResult(cred)` và chuyển hướng về deep link
 *   `yubao://auth/callback#id_token=...&access_token=...&state=...` để ứng dụng Windows đăng nhập đồng bộ.
 */

import { ensureFirebase } from '../services/authService';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { escapeHtml } from '../utils/html';

export interface NativeAuthBridgeParams {
  platform: string;
  state: string;
}

export function parseNativeAuthRouteParams(hash = typeof window !== 'undefined' ? window.location.hash : ''): NativeAuthBridgeParams {
  const qIdx = hash.indexOf('?');
  const rawQuery = qIdx >= 0 ? hash.slice(qIdx + 1) : typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : '';
  const params = new URLSearchParams(rawQuery);
  return {
    platform: (params.get('platform') ?? '').trim(),
    state: (params.get('state') ?? '').trim(),
  };
}

export function isValidNativeAuthState(state: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(state.trim());
}

export function buildYubaoAuthCallbackDeepLink(opts: {
  state: string;
  idToken?: string;
  accessToken?: string;
  error?: string;
}): string {
  const frag = new URLSearchParams();
  frag.set('state', opts.state);
  if (opts.idToken) frag.set('id_token', opts.idToken);
  if (opts.accessToken) frag.set('access_token', opts.accessToken);
  if (opts.error) frag.set('error', opts.error);
  return `yubao://auth/callback#${frag.toString()}`;
}

export async function renderNativeAuthBridgeScreen(root: HTMLElement): Promise<() => void> {
  const { platform, state } = parseNativeAuthRouteParams();
  const paramsValid = platform === 'tauri' && isValidNativeAuthState(state);

  root.innerHTML = `
    <div class="yw-study-stage" data-native-auth-screen style="min-height:100vh;padding:32px 16px;background:var(--ac-bg);display:flex;align-items:center;justify-content:center;">
      <div class="clay-card" style="max-width:480px;width:100%;padding:28px 24px;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Yubao Lang · Xác thực Google cho Windows</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">Đăng nhập Google an toàn trên trình duyệt</h1>
        ${
          paramsValid
            ? `<p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
                 Google yêu cầu đăng nhập qua trình duyệt hệ thống. Sau khi chọn tài khoản Google bên dưới, trình duyệt sẽ tự đưa bạn quay lại ứng dụng <strong>Yubao Lang</strong> trên Windows.
               </p>
               <button type="button" class="btn btn-comm" data-native-auth-google style="width:100%;justify-content:center;padding:12px 18px;font-size:15px;">
                 Tiếp tục với tài khoản Google
               </button>
               <div data-native-auth-status style="margin-top:14px;font-size:13px;font-weight:600;color:var(--ac-muted);line-height:1.5;"></div>
               <div data-native-auth-fallback style="display:none;margin-top:14px;">
                 <a href="#/path" data-native-auth-return class="btn btn-soft" style="width:100%;justify-content:center;">Mở lại ứng dụng Yubao Lang</a>
               </div>`
            : `<div data-native-auth-invalid role="alert" style="margin:12px 0 18px;padding:12px 14px;border-radius:12px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:13.5px;font-weight:700;line-height:1.5;">
                 ${UI_STROKE_ICONS.warn} Liên kết xác thực không hợp lệ hoặc đã hết hạn. Hãy quay lại ứng dụng Yubao Lang và bấm "Đăng nhập bằng Google" lại một lần nữa.
               </div>
               <a href="#/download" class="btn btn-soft">Về trang Tải ứng dụng</a>`
        }
      </div>
    </div>
  `;

  if (!paramsValid) return () => {};

  const btn = root.querySelector<HTMLButtonElement>('[data-native-auth-google]');
  const statusEl = root.querySelector<HTMLElement>('[data-native-auth-status]');
  const fallbackBox = root.querySelector<HTMLElement>('[data-native-auth-fallback]');
  const returnLink = root.querySelector<HTMLAnchorElement>('[data-native-auth-return]');

  btn?.addEventListener('click', () => {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang mở cửa sổ Google…';
    }
    if (statusEl) {
      statusEl.textContent = 'Vui lòng chọn tài khoản Google trong cửa sổ vừa mở…';
    }

    void (async () => {
      try {
        const { auth } = await ensureFirebase();
        const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const result = await signInWithPopup(auth, provider);
        const oauthCred = GoogleAuthProvider.credentialFromResult(result);
        const idToken = oauthCred?.idToken ?? undefined;
        const accessToken = oauthCred?.accessToken ?? undefined;
        if (!idToken && !accessToken) {
          throw new Error('Không nhận được mã xác thực Google từ phiên đăng nhập.');
        }

        const deepLink = buildYubaoAuthCallbackDeepLink({ state, idToken, accessToken });
        if (returnLink) {
          returnLink.setAttribute('href', deepLink);
        }
        if (fallbackBox) fallbackBox.style.display = 'block';
        if (statusEl) {
          statusEl.innerHTML = `<span style="color:var(--ac-brand-text);">${UI_STROKE_ICONS.check} Đã xác thực xong! Đang chuyển về ứng dụng Yubao Lang trên máy tính… Nếu trình duyệt hỏi xác nhận, hãy bấm "Mở Yubao Lang".</span>`;
        }
        window.location.href = deepLink;
      } catch (err) {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Thử đăng nhập Google lại';
        }
        const msg = err instanceof Error ? err.message : String(err);
        if (statusEl) {
          statusEl.innerHTML = `<span style="color:var(--ac-err-deep);">${UI_STROKE_ICONS.warn} ${escapeHtml(msg)}</span>`;
        }
      }
    })();
  });

  return () => {};
}
