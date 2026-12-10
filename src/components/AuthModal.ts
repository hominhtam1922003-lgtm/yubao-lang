/**
 * Cửa sổ Đăng nhập / Tạo tài khoản đa phương thức chuẩn Duolingo (`AuthModal.ts`):
 * - 1 chạm Google Sign-In
 * - Email & Mật khẩu (Đăng nhập / Đăng ký mới / Quên mật khẩu / Hiện-Ẩn mật khẩu; kết hợp OTP email Worker `yubao-otp`)
 * - Đã bỏ hẳn đăng nhập SMS (giữ Firebase Spark, không lên Blaze)
 * - Luôn có lối "Tiếp tục học với Khách" không khóa trải nghiệm!
 */

import {
  clearLastGoogleRedirectOutcome,
  onGoogleRedirectOutcome,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/authService';
import { recordPrivacyConsent } from '../services/privacyConsent';
import { escapeHtml } from '../utils/html';

let activeModal: HTMLElement | null = null;

/** Danh sách mật khẩu yếu phổ biến bị chặn khi đăng ký Email (YL-091). */
export const COMMON_WEAK_PASSWORDS: ReadonlySet<string> = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'abc12345',
  'abcdef12',
  '11111111',
  '00000000',
  'admin123',
  'yubao123',
  'letmein1',
  'iloveyou1',
  'welcome1',
]);

/**
 * Kiểm tra độ mạnh mật khẩu đăng ký Email phía client (YL-091):
 * - Tối thiểu 8 ký tự
 * - Có ít nhất 1 chữ cái và 1 chữ số
 * - Không thuộc danh sách mật khẩu yếu phổ biến
 */
export function validateSignupPassword(password: string): { ok: boolean; errorVi?: string } {
  const raw = String(password ?? '');
  if (raw.length < 8) {
    return { ok: false, errorVi: 'Mật khẩu cần tối thiểu 8 ký tự (gồm cả chữ cái và chữ số).' };
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    return { ok: false, errorVi: 'Mật khẩu phải chứa ít nhất 1 chữ cái và 1 chữ số để tránh bị đoán.' };
  }
  if (COMMON_WEAK_PASSWORDS.has(raw.trim().toLowerCase())) {
    return { ok: false, errorVi: 'Mật khẩu này quá phổ biến và dễ bị đoán — hãy chọn mật khẩu khác an toàn hơn.' };
  }
  return { ok: true };
}
export function closeAuthModal(): void {
  activeModal?.remove();
  activeModal = null;
}

export interface AuthModalOptions {
  initialTab?: 'google' | 'email';
  initialEmailMode?: 'login' | 'signup';
  titleVi?: string;
  subtitleVi?: string;
  /** YL-140 (COPPA): bật chú thích tài khoản do phụ huynh tạo & quản lý cho hồ sơ trẻ em. */
  isParentalAccountSetup?: boolean;
  /** Hiển thị ngay lỗi tiếng Việt khi quay lại từ Google Redirect thất bại/huỷ. */
  initialErrorVi?: string;
  /** Mã lỗi Firebase thật (vd. `auth/unauthorized-domain`) để hiển thị rõ khi chẩn đoán. */
  initialErrorCode?: string;
  /** Đánh dấu modal báo lỗi quay về từ Google Redirect để router không tự xoá lúc đổi hash ban đầu. */
  isRedirectError?: boolean;
  onSuccess?: () => void;
  onContinueGuest?: () => void;
}

/**
 * Chuẩn hoá hiển thị lỗi đăng nhập phía modal (`AuthModal.ts`):
 * - Bỏ ánh xạ nuốt lỗi kiểu "Chưa kết nối được mạng" / "Tạm chưa kết nối được" cho các lỗi không phải lỗi mạng.
 * - Mỗi mã lỗi Firebase có một thông báo tiếng Việt đúng bản chất + giữ nguyên mã lỗi gốc để chẩn đoán.
 */
export function resolveAuthModalError(
  rawCode: string | undefined,
  serviceError: string | undefined,
  fallbackVi: string,
): { messageVi: string; code: string } {
  const raw = String(rawCode ?? '').trim();
  const code = raw && raw !== 'unknown' ? raw : '';
  const exactMap: Record<string, string> = {
    'auth/network-request-failed':
      'Chưa kết nối được mạng Internet. Tiến độ học trên máy vẫn an toàn — bạn kiểm tra Wi-Fi/4G rồi thử lại nhé.',
    'auth/unauthorized-domain':
      'Tên miền hiện tại chưa được cấp phép đăng nhập trong cấu hình xác thực. Bạn mở lại ứng dụng tại yubao.online hoặc kiểm tra danh sách tên miền được phép nhé.',
    'auth/app-not-authorized':
      'Ứng dụng hiện tại chưa được cấp phép xác thực với hệ thống tài khoản (sai khóa cấu hình hoặc tên miền).',
    'auth/operation-not-allowed':
      'Phương thức đăng nhập này hiện đang tắt trên hệ thống tài khoản. Bạn hãy thử phương thức khác (Google / Email) hoặc kiểm tra cấu hình bật phương thức này nhé.',
    'auth/invalid-api-key':
      'Khóa cấu hình dịch vụ tài khoản của bản dựng này chưa đúng. Dữ liệu học trên máy vẫn được giữ an toàn.',
    'auth/api-key-not-valid':
      'Khóa cấu hình dịch vụ tài khoản của bản dựng này chưa đúng. Dữ liệu học trên máy vẫn được giữ an toàn.',
    'auth/configuration-not-found':
      'Cấu hình dịch vụ đăng nhập chưa được khởi tạo cho ứng dụng này.',
    'auth/invalid-oauth-provider':
      'Cấu hình đăng nhập Google (OAuth) chưa khớp. Bạn hãy thử đăng nhập bằng Email nhé.',
    'auth/invalid-oauth-client-id':
      'Cấu hình đăng nhập Google (OAuth) chưa khớp. Bạn hãy thử đăng nhập bằng Email nhé.',
    'auth/admin-restricted-operation':
      'Thao tác tạo tài khoản mới hiện đang bị giới hạn bởi cấu hình quản trị.',
    'auth/operation-not-supported-in-this-environment':
      'Trình duyệt hiện tại không hỗ trợ phương thức đăng nhập này (cần HTTPS và bật lưu trữ phiên). Bạn thử mở bằng Safari hoặc Chrome thường nhé.',
    'auth/argument-error':
      'Thông tin gửi tới hệ thống xác thực bị thiếu hoặc sai cấu trúc. Bạn tải lại trang rồi thử lại nhé.',
    'auth/internal-error':
      'Hệ thống xác thực gặp lỗi nội bộ khi xử lý đăng nhập (không phải lỗi mất mạng). Bạn thử tải lại trang hoặc chọn phương thức đăng nhập khác nhé.',
    'auth/timeout':
      'Yêu cầu xác thực phản hồi quá lâu nên tạm dừng. Bạn thử lại sau giây lát nhé.',
    'auth/redirect-storage-partitioned':
      'Trình duyệt đang chặn giữ phiên khi quay lại từ Google (do Duyệt riêng tư hoặc chặn Cookie/Storage bên thứ ba). Bạn hãy mở bằng trình duyệt thường hoặc đăng nhập bằng Email nhé.',
    'auth/web-storage-unsupported':
      'Trình duyệt đang chặn bộ nhớ phiên (Duyệt riêng tư / tắt Cookie) nên không thể hoàn tất quay lại từ Google. Bạn tắt Duyệt riêng tư, bật Cookie hoặc đăng nhập bằng Email nhé.',
    'auth/missing-initial-state':
      'Trình duyệt không giữ được trạng thái phiên khi quay lại từ Google (thường do Duyệt riêng tư hoặc chặn Cookie bên thứ ba). Bạn thử lại bằng trình duyệt thường hoặc dùng Email nhé.',
    'auth/redirect-empty-result':
      'Bạn đã huỷ đăng nhập Google trước khi hoàn tất, hoặc trình duyệt chưa giữ được phiên quay lại. Bạn có thể bấm thử lại hoặc đăng nhập bằng Email.',
  };
  if (code && exactMap[code]) {
    return { messageVi: exactMap[code], code };
  }
  const cleanService = String(serviceError ?? '').trim();
  // Nếu có mã lỗi Firebase thật khác `auth/network-request-failed` nhưng thông báo bị nuốt sang câu lỗi mạng chung -> sửa về đúng bản chất.
  const swallowedAsNetwork =
    code !== 'auth/network-request-failed' &&
    /chưa kết nối được mạng|tạm chưa kết nối được dịch vụ tài khoản/i.test(cleanService);
  if (code && (!cleanService || swallowedAsNetwork)) {
    return {
      messageVi:
        'Không thể hoàn tất đăng nhập do lỗi từ hệ thống xác thực (không phải lỗi mất mạng). Dữ liệu học trên máy vẫn an toàn — bạn hãy xem mã lỗi bên dưới để chẩn đoán hoặc dùng phương thức đăng nhập khác nhé.',
      code,
    };
  }
  return {
    messageVi: cleanService || fallbackVi,
    code,
  };
}

export function openAuthModal(opts?: AuthModalOptions): void {
  closeAuthModal();
  let tab: 'google' | 'email' = opts?.initialTab === 'email' ? 'email' : 'google';
  let emailMode: 'login' | 'signup' = opts?.initialEmailMode ?? 'signup';
  let showPass = false;
  let emailDraft = '';
  let nameDraft = '';
  let passDraft = '';
  const initResolved =
    opts?.initialErrorVi || opts?.initialErrorCode
      ? resolveAuthModalError(opts?.initialErrorCode, opts?.initialErrorVi, 'Đăng nhập Google chưa hoàn tất.')
      : { messageVi: '', code: '' };
  let statusMsg = initResolved.messageVi;
  let statusCode = initResolved.code;
  let statusErr = Boolean(statusMsg);
  let busy = false;
  let modalClosed = false;
  const isModalOpen = () => !modalClosed && activeModal === backdrop && backdrop.isConnected;
  const closeThisModal = () => {
    modalClosed = true;
    closeAuthModal();
  };
  const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // Điều 11 NĐ 13/2023/NĐ-CP & COPPA YL-140: bất biến chống tick sẵn — LUÔN khởi tạo false mỗi lần mở modal.
  let consentChecked = false;
  const requiresParentalConsent = Boolean(opts?.isParentalAccountSetup);
  let parentalConsentChecked = false;
  const isAllConsentsSatisfied = () => consentChecked && (!requiresParentalConsent || parentalConsentChecked);
  const CONSENT_REQUIRED_MSG =
    'Bạn hãy đọc và tích chọn đồng ý Chính sách Bảo vệ Dữ liệu Cá nhân trước khi tiếp tục nhé.';
  const PARENTAL_CONSENT_REQUIRED_MSG =
    'Phụ huynh hãy tích chọn xác nhận là cha/mẹ hoặc người giám hộ hợp pháp đồng ý tạo tài khoản cho hồ sơ trẻ em nhé.';

  const backdrop = document.createElement('div');
  backdrop.className = 'yw-guidebook-modal';
  backdrop.setAttribute('data-auth-modal', '1');
  if (opts?.isRedirectError) {
    backdrop.setAttribute('data-auth-redirect-error', '1');
  }
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const cardHost = document.createElement('div');
  cardHost.style.width = '100%';
  cardHost.style.display = 'flex';
  cardHost.style.justifyContent = 'center';
  backdrop.appendChild(cardHost);

  const render = () => {
    cardHost.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:460px;padding:26px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opts?.titleVi ?? 'Lưu tiến độ & Đồng bộ đám mây')}</h2>
            <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(opts?.subtitleVi ?? 'Toàn bộ XP, Chuỗi ngày & bài đã học ở chế độ Khách sẽ tự động gộp vào tài khoản.')}</div>
          </div>
          <button type="button" class="ac-exit-btn" data-auth-close aria-label="Đóng">✕</button>
        </div>

        <div class="ac-segment" style="width:100%;display:grid;grid-template-columns:repeat(2,1fr);margin-bottom:14px;">
          <button type="button" class="ac-segment-btn ${tab === 'google' ? 'is-active' : ''}" data-auth-tab="google">Google</button>
          <button type="button" class="ac-segment-btn ${tab === 'email' ? 'is-active' : ''}" data-auth-tab="email">Email</button>
        </div>

        ${
          opts?.isParentalAccountSetup
            ? `<div data-auth-parental-notice style="margin-bottom:12px;padding:10px 12px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;">
                <strong style="color:var(--ac-ink);">Dành cho phụ huynh:</strong> tài khoản này lưu tiến độ học của con dưới quyền quản lý của cha/mẹ. Không nhập thông tin liên hệ cá nhân của trẻ.
              </div>`
            : ''
        }

        <label data-auth-consent-wrap style="display:flex;align-items:flex-start;gap:9px;margin-bottom:${requiresParentalConsent ? '10px' : '14px'};padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid ${consentChecked ? 'var(--ac-brand)' : 'var(--ac-border-strong)'};font-size:12px;color:var(--ac-ink-2);line-height:1.5;cursor:pointer;">
          <input type="checkbox" data-auth-consent-checkbox ${consentChecked ? 'checked' : ''} style="margin-top:2px;width:16px;height:16px;flex-shrink:0;" />
          <span>Tôi đã đọc và đồng ý với <a href="#/privacy" target="_blank" rel="noopener noreferrer" data-auth-privacy-link style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">Chính sách Bảo vệ Dữ liệu Cá nhân</a> (bao gồm việc lưu bản sao lưu tiến độ trên máy chủ Google Firebase ngoài Việt Nam). Nếu người học dưới 16 tuổi, thao tác này do cha/mẹ hoặc người giám hộ thực hiện.</span>
        </label>

        ${
          requiresParentalConsent
            ? `<label data-auth-parental-consent-wrap style="display:flex;align-items:flex-start;gap:9px;margin-bottom:14px;padding:10px 12px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid ${parentalConsentChecked ? 'var(--ac-brand)' : 'rgba(245,158,11,0.55)'};font-size:12px;color:var(--ac-ink-2);line-height:1.5;cursor:pointer;">
                <input type="checkbox" data-auth-parental-consent-checkbox ${parentalConsentChecked ? 'checked' : ''} style="margin-top:2px;width:16px;height:16px;flex-shrink:0;" />
                <span><strong style="color:var(--ac-ink);">Xác nhận đồng ý phụ huynh (COPPA &amp; Điều 20 NĐ 13):</strong> Tôi là cha/mẹ hoặc người giám hộ hợp pháp của trẻ và đồng ý tạo/đăng nhập tài khoản đồng bộ tiến độ học cho con bằng thông tin tài khoản của phụ huynh.</span>
              </label>`
            : ''
        }

        ${
          tab === 'google'
            ? `<div style="display:flex;flex-direction:column;gap:12px;">
                <p style="margin:0;font-size:14px;color:var(--ac-ink-2);line-height:1.5;">
                  Đăng nhập nhanh trong 1 chạm bằng tài khoản Google để đồng bộ tiến độ Tiếng Trung · Tiếng Anh · Tiếng Nhật trên mọi thiết bị.
                </p>
                <button type="button" class="btn btn-comm" data-auth-google ${busy || !isAllConsentsSatisfied() ? 'disabled' : ''} style="width:100%;padding:12px 16px;">
                  ${busy ? 'Đang kết nối Google…' : 'Tiếp tục với Google'}
                </button>
              </div>`
            : `<div style="display:flex;flex-direction:column;gap:11px;">
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-sm ${emailMode === 'signup' ? 'btn-comm' : 'btn-soft'}" data-em-mode="signup" style="flex:1;">Tạo tài khoản mới</button>
                    <button type="button" class="btn btn-sm ${emailMode === 'login' ? 'btn-comm' : 'btn-soft'}" data-em-mode="login" style="flex:1;">Đã có tài khoản</button>
                  </div>
                  ${
                    emailMode === 'signup'
                      ? `<input type="text" data-em-name value="${escapeHtml(nameDraft)}" placeholder="Tên hiển thị của bạn" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14.5px;font-weight:600;" />`
                      : ''
                  }
                  <input type="email" data-em-email value="${escapeHtml(emailDraft)}" placeholder="Địa chỉ email" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14.5px;font-weight:600;" />
                  <div data-em-email-hint role="alert" style="display:${emailDraft.trim() && !EMAIL_FORMAT_RE.test(emailDraft.trim()) ? 'block' : 'none'};font-size:12px;font-weight:700;color:var(--ac-err-deep);margin-top:-6px;">Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).</div>
                  <div style="display:flex;gap:6px;">
                    <input type="${showPass ? 'text' : 'password'}" data-em-pass value="${escapeHtml(passDraft)}" placeholder="${emailMode === 'signup' ? 'Mật khẩu (≥ 8 ký tự, gồm chữ & số)' : 'Mật khẩu của bạn'}" style="flex:1;box-sizing:border-box;padding:10px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14.5px;font-weight:600;" />
                    <button type="button" class="btn btn-sm btn-soft" data-em-toggle-pass style="padding:8px 12px;">${showPass ? 'Ẩn' : 'Hiện'}</button>
                  </div>
                  <div data-em-pass-hint role="alert" style="display:${passDraft && ((emailMode === 'signup' && !validateSignupPassword(passDraft).ok) || (emailMode === 'login' && passDraft.length < 6)) ? 'block' : 'none'};font-size:12px;font-weight:700;color:var(--ac-err-deep);margin-top:-6px;">${
                    emailMode === 'signup'
                      ? escapeHtml(validateSignupPassword(passDraft).errorVi ?? 'Mật khẩu cần tối thiểu 8 ký tự, gồm chữ và số.')
                      : 'Mật khẩu cần tối thiểu 6 ký tự.'
                  }</div>
                  <div data-auth-email-info style="padding:9px 11px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-ink-2);line-height:1.5;">
                    <strong>Đăng nhập Email &amp; Bảo mật dữ liệu:</strong> Bạn có thể dùng mật khẩu hoặc nhận <strong>mã/liên kết khôi phục qua email không cần nhớ mật khẩu</strong> (mã/liên kết hết hạn sau <strong>10 phút</strong>). Yubao chỉ dùng email để sao lưu tiến độ học, không bán dữ liệu và cho phép xoá tài khoản vĩnh viễn bất kỳ lúc nào trong Hồ sơ.
                  </div>
                  <button type="button" class="btn btn-comm" data-em-submit ${busy || !isAllConsentsSatisfied() ? 'disabled' : ''} style="width:100%;">
                    ${busy ? 'Đang xử lý…' : emailMode === 'signup' ? 'Tạo tài khoản miễn phí' : 'Đăng nhập'}
                  </button>
                  ${
                    emailMode === 'login'
                      ? `<button type="button" class="btn btn-sm btn-soft" data-em-reset ${busy ? 'disabled' : ''} style="width:100%;font-size:12.5px;">Quên mật khẩu? Gửi email khôi phục</button>`
                      : ''
                  }
                </div>`
        }

        ${
          statusMsg
            ? `<div data-auth-status data-auth-status-err="${statusErr ? '1' : '0'}" role="${statusErr ? 'alert' : 'status'}" style="margin-top:12px;padding:10px 12px;border-radius:12px;font-size:13px;font-weight:700;background:${statusErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};color:${statusErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">
                <div>${escapeHtml(statusMsg)}</div>
                ${
                  statusErr && statusCode
                    ? `<div data-auth-error-code style="margin-top:6px;font-size:11.5px;font-weight:700;opacity:0.88;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">Mã lỗi Firebase: ${escapeHtml(statusCode)}</div>`
                    : ''
                }
              </div>`
            : ''
        }

        <div data-auth-shared-device-note style="margin-top:12px;padding:8px 11px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:11.5px;color:var(--ac-muted);line-height:1.45;">
          🔒 Khuyến nghị dùng <strong>Google</strong> hoặc <strong>Email</strong> có mật khẩu mạnh để bảo mật tốt hơn. Nếu học trên máy tính/điện thoại dùng chung, nhớ bấm <strong>Đăng xuất</strong> sau khi học xong.
        </div>

        <div style="margin-top:14px;padding-top:14px;border-top:1.5px solid var(--ac-border);text-align:center;">
          <button type="button" class="btn btn-sm btn-soft" data-auth-guest style="width:100%;">
            Tiếp tục học với Khách (lưu trên máy này)
          </button>
        </div>
      </div>
    `;

    backdrop.querySelector('[data-auth-close]')?.addEventListener('click', closeThisModal);
    backdrop.querySelector('[data-auth-guest]')?.addEventListener('click', () => {
      closeThisModal();
      opts?.onContinueGuest?.();
    });
    backdrop.querySelectorAll<HTMLElement>('[data-auth-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.authTab as typeof tab;
        statusMsg = '';
        statusCode = '';
        render();
      });
    });
    backdrop.querySelectorAll<HTMLElement>('[data-em-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        emailMode = b.dataset.emMode as typeof emailMode;
        statusMsg = '';
        statusCode = '';
        render();
      });
    });

    backdrop.querySelector<HTMLInputElement>('[data-em-name]')?.addEventListener('input', (e) => {
      nameDraft = (e.target as HTMLInputElement).value;
    });
    backdrop.querySelector<HTMLInputElement>('[data-em-email]')?.addEventListener('input', (e) => {
      emailDraft = (e.target as HTMLInputElement).value;
    });
    backdrop.querySelector<HTMLInputElement>('[data-em-pass]')?.addEventListener('input', (e) => {
      passDraft = (e.target as HTMLInputElement).value;
    });
    backdrop.querySelector('[data-em-toggle-pass]')?.addEventListener('click', () => {
      showPass = !showPass;
      render();
    });

    const assertConsentsOrError = (): boolean => {
      if (!consentChecked) {
        statusErr = true;
        statusMsg = CONSENT_REQUIRED_MSG;
        statusCode = '';
        render();
        return false;
      }
      if (requiresParentalConsent && !parentalConsentChecked) {
        statusErr = true;
        statusMsg = PARENTAL_CONSENT_REQUIRED_MSG;
        statusCode = '';
        render();
        return false;
      }
      return true;
    };

    backdrop.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')?.addEventListener('change', (e) => {
      consentChecked = (e.target as HTMLInputElement).checked;
      if (consentChecked && statusMsg === CONSENT_REQUIRED_MSG) {
        statusMsg = '';
        statusErr = false;
      }
      render();
    });

    backdrop.querySelector<HTMLInputElement>('[data-auth-parental-consent-checkbox]')?.addEventListener('change', (e) => {
      parentalConsentChecked = (e.target as HTMLInputElement).checked;
      if (parentalConsentChecked && statusMsg === PARENTAL_CONSENT_REQUIRED_MSG) {
        statusMsg = '';
        statusErr = false;
      }
      render();
    });

    backdrop.querySelector('[data-auth-google]')?.addEventListener('click', async () => {
      if (!assertConsentsOrError()) return;
      busy = true;
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
      const res = await signInWithGoogle({ parentalConsentAccepted: requiresParentalConsent });
      if (!isModalOpen()) return;
      if (res.ok && res.redirecting) {
        statusErr = false;
        statusMsg = 'Đang chuyển tới trang đăng nhập Google…';
        statusCode = '';
        render();
        return;
      }
      busy = false;
      if (res.ok) {
        await recordPrivacyConsent('google', { parentalConsentAccepted: requiresParentalConsent });
        closeThisModal();
        if (opts?.onSuccess) {
          opts.onSuccess();
        } else {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      } else {
        const resolved = resolveAuthModalError(res.code, res.error, 'Đăng nhập Google thất bại.');
        statusErr = true;
        statusMsg = resolved.messageVi;
        statusCode = resolved.code;
        render();
      }
    });

    // Cụm N (84): Kiểm tra định dạng email & độ dài mật khẩu trực tiếp ngay khi nhập trên giao diện
    const emEmailInput = backdrop.querySelector<HTMLInputElement>('[data-em-email]');
    const emEmailHint = backdrop.querySelector<HTMLElement>('[data-em-email-hint]');
    emEmailInput?.addEventListener('input', () => {
      emailDraft = emEmailInput.value;
      if (emEmailHint) {
        const trimmed = emailDraft.trim();
        emEmailHint.style.display = trimmed && !EMAIL_FORMAT_RE.test(trimmed) ? 'block' : 'none';
      }
    });
    const emPassInput = backdrop.querySelector<HTMLInputElement>('[data-em-pass]');
    const emPassHint = backdrop.querySelector<HTMLElement>('[data-em-pass-hint]');
    emPassInput?.addEventListener('input', () => {
      passDraft = emPassInput.value;
      if (emPassHint) {
        if (!passDraft) {
          emPassHint.style.display = 'none';
        } else if (emailMode === 'signup') {
          const chk = validateSignupPassword(passDraft);
          emPassHint.textContent = chk.errorVi ?? 'Mật khẩu cần tối thiểu 8 ký tự, gồm chữ và số.';
          emPassHint.style.display = chk.ok ? 'none' : 'block';
        } else {
          emPassHint.textContent = 'Mật khẩu cần tối thiểu 6 ký tự.';
          emPassHint.style.display = passDraft.length < 6 ? 'block' : 'none';
        }
      }
    });

    backdrop.querySelector('[data-em-submit]')?.addEventListener('click', async () => {
      if (!assertConsentsOrError()) return;
      const email = (backdrop.querySelector<HTMLInputElement>('[data-em-email]')?.value ?? emailDraft).trim();
      const pass = backdrop.querySelector<HTMLInputElement>('[data-em-pass]')?.value ?? passDraft;
      const name = backdrop.querySelector<HTMLInputElement>('[data-em-name]')?.value ?? nameDraft;
      emailDraft = email;
      passDraft = pass;
      nameDraft = name;
      if (!EMAIL_FORMAT_RE.test(email)) {
        statusErr = true;
        statusMsg = 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).';
        statusCode = '';
        render();
        return;
      }
      if (!pass) {
        statusErr = true;
        statusMsg = 'Bạn hãy nhập mật khẩu để tiếp tục nhé.';
        statusCode = '';
        render();
        return;
      }
      if (emailMode === 'signup') {
        const pwdCheck = validateSignupPassword(pass);
        if (!pwdCheck.ok) {
          statusErr = true;
          statusMsg = pwdCheck.errorVi ?? 'Mật khẩu chưa đạt yêu cầu an toàn.';
          statusCode = '';
          render();
          return;
        }
      }
      busy = true;
      statusMsg = '';
      statusCode = '';
      render();
      const res = emailMode === 'signup' ? await signUpWithEmail(email, pass, name) : await signInWithEmail(email, pass);
      if (!isModalOpen()) return;
      busy = false;
      if (res.ok) {
        await recordPrivacyConsent('email', { parentalConsentAccepted: requiresParentalConsent });
        closeThisModal();
        if (opts?.onSuccess) {
          opts.onSuccess();
        } else {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      } else {
        const resolved = resolveAuthModalError(res.code, res.error, 'Không thể xác thực tài khoản.');
        statusErr = true;
        statusMsg = resolved.messageVi;
        statusCode = resolved.code;
        render();
      }
    });

    backdrop.querySelector('[data-em-reset]')?.addEventListener('click', async () => {
      const email = (backdrop.querySelector<HTMLInputElement>('[data-em-email]')?.value ?? emailDraft).trim();
      emailDraft = email;
      if (!EMAIL_FORMAT_RE.test(email)) {
        statusErr = true;
        statusMsg = 'Bạn hãy nhập đúng địa chỉ email của tài khoản cần khôi phục mật khẩu nhé.';
        statusCode = '';
        render();
        return;
      }
      busy = true;
      statusMsg = '';
      statusCode = '';
      render();
      const res = await sendPasswordReset(email);
      if (!isModalOpen()) return;
      busy = false;
      if (res.ok) {
        statusErr = false;
        statusMsg = `Đã gửi email khôi phục mật khẩu tới ${email}. Kiểm tra hộp thư đến hoặc Spam nhé.`;
        statusCode = '';
      } else {
        const resolved = resolveAuthModalError(res.code, res.error, 'Không gửi được email khôi phục.');
        statusErr = true;
        statusMsg = resolved.messageVi;
        statusCode = resolved.code;
      }
      render();
    });
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target === cardHost) closeThisModal();
  });

  render();
  document.body.appendChild(backdrop);
  activeModal = backdrop;
}

let redirectBridgeCleanup: (() => void) | null = null;

/**
 * Móc lắng nghe kết quả quay lại từ `signInWithRedirect` (di động):
 * - Nếu thất bại hoặc huỷ giữa chừng: mở lại `AuthModal` ở tab Google và hiển thị lỗi tiếng Việt dễ hiểu.
 * - Nếu thành công: đóng modal (nếu đang mở) và điều hướng về `returnHash` / làm mới màn hình hiện tại.
 */
export function installAuthModalRedirectBridge(): () => void {
  if (redirectBridgeCleanup) return redirectBridgeCleanup;
  const unsub = onGoogleRedirectOutcome((outcome) => {
    if (outcome.status === 'error' || outcome.status === 'cancelled') {
      clearLastGoogleRedirectOutcome();
      openAuthModal({
        initialTab: 'google',
        initialErrorVi: outcome.error,
        initialErrorCode: outcome.code,
        isRedirectError: true,
      });
    } else if (outcome.status === 'success') {
      clearLastGoogleRedirectOutcome();
      closeAuthModal();
      if (typeof window !== 'undefined') {
        const targetHash = outcome.returnHash || '#/profile';
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        } else {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      }
    }
  });
  redirectBridgeCleanup = () => {
    unsub();
    redirectBridgeCleanup = null;
  };
  return redirectBridgeCleanup;
}
