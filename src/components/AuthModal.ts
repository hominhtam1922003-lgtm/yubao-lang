/**
 * Cửa sổ Đăng nhập / Tạo tài khoản đa phương thức chuẩn Duolingo (`AuthModal.ts`):
 * - 1 chạm Google Sign-In
 * - Email & Mật khẩu (Đăng nhập / Đăng ký mới / Quên mật khẩu / Hiện-Ẩn mật khẩu; kết hợp OTP email Worker `yubao-otp`)
 * - Đã bỏ hẳn đăng nhập SMS (giữ Firebase Spark, không lên Blaze)
 * - Luôn có lối "Tiếp tục học với Khách" không khóa trải nghiệm!
 */

import {
  clearLastEmailOtpBootOutcome,
  clearLastGoogleRedirectOutcome,
  completeEmailOtpSignInLink,
  EMAIL_OTP_RESEND_COOLDOWN_SEC,
  getGuestProgressSummary,
  getPendingEmailOtpInfo,
  isGuestMode,
  onEmailOtpBootOutcome,
  onGoogleRedirectOutcome,
  preloadAuthSdk,
  sendEmailOtpSignInLink,
  sendPasswordReset,
  setPendingGuestSyncDecision,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type GuestProgressSummary,
  type GuestSyncDecision,
} from '../services/authService';
import { recordPrivacyConsent } from '../services/privacyConsent';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';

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
  initialEmailMode?: 'login' | 'signup' | 'otp';
  initialEmailOtpUrl?: string;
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
      'Phương thức đăng nhập này hiện đang tắt trên hệ thống tài khoản. Bạn hãy thử phương thức khác (Google / Email / Email OTP) hoặc kiểm tra cấu hình bật phương thức này nhé.',
    'auth/invalid-api-key':
      'Khóa cấu hình dịch vụ tài khoản của bản dựng này chưa đúng. Dữ liệu học trên máy vẫn được giữ an toàn.',
    'auth/api-key-not-valid':
      'Khóa cấu hình dịch vụ tài khoản của bản dựng này chưa đúng. Dữ liệu học trên máy vẫn được giữ an toàn.',
    'auth/configuration-not-found':
      'Cấu hình dịch vụ đăng nhập chưa được khởi tạo cho ứng dụng này.',
    'auth/invalid-oauth-provider':
      'Cấu hình đăng nhập Google (OAuth) chưa khớp. Bạn hãy thử đăng nhập bằng Email hoặc Email OTP nhé.',
    'auth/invalid-oauth-client-id':
      'Cấu hình đăng nhập Google (OAuth) chưa khớp. Bạn hãy thử đăng nhập bằng Email hoặc Email OTP nhé.',
    'auth/admin-restricted-operation':
      'Thao tác tạo tài khoản mới hiện đang bị giới hạn bởi cấu hình quản trị.',
    'auth/operation-not-supported-in-this-environment':
      'Trình duyệt hiện tại chưa hỗ trợ mở cửa sổ đăng nhập Google theo cách này. Bạn bấm Thử lại hoặc chọn Email OTP (không cần mật khẩu) ngay bên dưới nhé.',
    'auth/argument-error':
      'Thông tin gửi tới hệ thống xác thực bị thiếu hoặc sai cấu trúc. Bạn tải lại trang rồi thử lại nhé.',
    'auth/internal-error':
      'Hệ thống xác thực gặp lỗi nội bộ khi xử lý đăng nhập (không phải lỗi mất mạng). Bạn thử tải lại trang hoặc chọn phương thức đăng nhập khác nhé.',
    'auth/timeout':
      'Yêu cầu xác thực phản hồi quá lâu nên tạm dừng. Bạn thử lại sau giây lát nhé.',
    'auth/popup-blocked':
      'Trình duyệt tạm chặn cửa sổ bật lên đăng nhập Google. Bạn bấm Thử lại một chạm hoặc chuyển sang Email OTP (không cần mật khẩu) nhé.',
    'auth/redirect-storage-partitioned':
      'Trình duyệt không giữ được phiên quay lại từ Google lúc này. Bạn bấm Thử lại để mở cửa sổ Google mới hoặc chọn Email OTP (không cần mật khẩu) mà không cần thay đổi cài đặt bảo vệ của trình duyệt nhé.',
    'auth/web-storage-unsupported':
      'Bộ nhớ phiên tạm của trình duyệt vừa bị tách riêng nên chưa hoàn tất quay lại từ Google. Bạn bấm Thử lại hoặc chọn Email OTP (không cần mật khẩu) ngay bên dưới — không cần tắt bất kỳ chế độ bảo vệ nào của Safari.',
    'auth/missing-initial-state':
      'Bộ nhớ phiên tạm của trình duyệt vừa bị tách riêng nên chưa hoàn tất quay lại từ Google. Bạn bấm Thử lại hoặc chọn Email OTP (không cần mật khẩu) ngay bên dưới — không cần tắt bất kỳ chế độ bảo vệ nào của Safari.',
    'auth/redirect-empty-result':
      'Bạn đã huỷ đăng nhập Google trước khi hoàn tất, hoặc trình duyệt chưa giữ được phiên quay lại. Bạn có thể bấm Thử lại hoặc dùng Email OTP.',
    'auth/expired-action-code':
      'Liên kết đăng nhập qua Email đã hết hạn. Bạn bấm gửi lại liên kết mới qua Email OTP nhé.',
    'auth/invalid-action-code':
      'Liên kết đăng nhập qua Email đã cũ hoặc đã được dùng trước đó. Bạn bấm gửi lại liên kết mới qua Email OTP nhé.',
    'auth/email-otp-needs-email':
      'Bạn hãy nhập lại đúng địa chỉ email đã dùng để nhận liên kết đăng nhập nhằm hoàn tất xác minh nhé.',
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
  void preloadAuthSdk();
  let tab: 'google' | 'email' = opts?.initialTab === 'email' ? 'email' : 'google';
  let emailMode: 'login' | 'signup' | 'otp' = opts?.initialEmailMode ?? 'signup';
  let showPass = false;
  const pendingOtp = getPendingEmailOtpInfo();
  let emailDraft = pendingOtp?.email ?? '';
  let nameDraft = '';
  let passDraft = '';
  let otpLinkDraft = opts?.initialEmailOtpUrl ?? '';
  let otpSentEmail = '';
  let otpCooldownSec = 0;
  let otpCooldownTimer: ReturnType<typeof setInterval> | null = null;
  const initResolved =
    opts?.initialErrorVi || opts?.initialErrorCode
      ? resolveAuthModalError(opts?.initialErrorCode, opts?.initialErrorVi, 'Đăng nhập Google chưa hoàn tất.')
      : { messageVi: '', code: '' };
  let statusMsg = initResolved.messageVi;
  let statusCode = initResolved.code;
  let statusErr = Boolean(statusMsg);
  let busy = false;
  let guestSummary: GuestProgressSummary | null = null;
  let guestSyncDecision: GuestSyncDecision = 'merge';
  let modalClosed = false;
  let submittedAuthFlow = false;
  const isModalOpen = () => !modalClosed && activeModal === backdrop && backdrop.isConnected;
  const stopOtpCooldown = () => {
    if (otpCooldownTimer !== null) {
      clearInterval(otpCooldownTimer);
      otpCooldownTimer = null;
    }
  };
  const closeThisModal = () => {
    modalClosed = true;
    stopOtpCooldown();
    if (!submittedAuthFlow) {
      setPendingGuestSyncDecision('merge');
    }
    closeAuthModal();
  };
  const startOtpCooldown = (seconds = EMAIL_OTP_RESEND_COOLDOWN_SEC) => {
    stopOtpCooldown();
    otpCooldownSec = Math.max(0, Math.round(seconds));
    if (otpCooldownSec <= 0) return;
    otpCooldownTimer = setInterval(() => {
      if (!isModalOpen()) {
        stopOtpCooldown();
        return;
      }
      otpCooldownSec = Math.max(0, otpCooldownSec - 1);
      const sendBtn = backdrop.querySelector<HTMLButtonElement>('[data-em-otp-send]');
      if (sendBtn) {
        sendBtn.disabled = busy || !isAllConsentsSatisfied() || otpCooldownSec > 0;
        sendBtn.textContent =
          otpCooldownSec > 0
            ? `Gửi lại liên kết sau ${otpCooldownSec}s`
            : otpSentEmail
              ? 'Gửi lại liên kết Email OTP'
              : 'Gửi liên kết đăng nhập qua Email';
      }
      if (otpCooldownSec <= 0) {
        stopOtpCooldown();
      }
    }, 1000);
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
    const showOtpLinkPaste = Boolean(otpSentEmail || otpLinkDraft.trim() || opts?.initialEmailOtpUrl);
    cardHost.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:460px;padding:26px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
          <div>
            <h2 style="margin:0 0 4px;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opts?.titleVi ?? 'Lưu tiến độ & Đồng bộ đám mây')}</h2>
            <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(opts?.subtitleVi ?? 'Toàn bộ XP, Chuỗi ngày & bài đã học ở chế độ Khách sẽ tự động gộp vào tài khoản.')}</div>
          </div>
          <button type="button" class="ac-exit-btn" data-auth-close aria-label="Đóng">${UI_STROKE_ICONS.close}</button>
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

        ${
          guestSummary?.hasProgress
            ? `<div data-auth-guest-sync-box style="margin-bottom:12px;padding:11px 13px;border-radius:13px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);display:flex;flex-direction:column;gap:7px;">
                <div style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">
                  Bạn đang có tiến trình Khách trên máy này (${guestSummary.xp} XP${guestSummary.completedLessons > 0 ? ` · ${guestSummary.completedLessons} bài đã học` : ''}${guestSummary.srsCards > 0 ? ` · ${guestSummary.srsCards} thẻ ôn` : ''})
                </div>
                <div style="font-size:12px;color:var(--ac-ink-2);">Bạn muốn xử lý tiến trình đang học này thế nào khi đăng nhập / tạo tài khoản?</div>
                <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:var(--ac-ink);font-weight:700;cursor:pointer;">
                  <input type="radio" name="yubao-guest-sync" value="merge" data-guest-sync-choice="merge" ${guestSyncDecision === 'merge' ? 'checked' : ''} style="margin-top:2px;" />
                  <span>Đồng bộ &amp; gộp tiến trình Khách vào tài khoản này (Khuyên dùng — không mất bài đã học)</span>
                </label>
                <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:var(--ac-ink-2);font-weight:600;cursor:pointer;">
                  <input type="radio" name="yubao-guest-sync" value="cloud-only" data-guest-sync-choice="cloud-only" ${guestSyncDecision === 'cloud-only' ? 'checked' : ''} style="margin-top:2px;" />
                  <span>Không mang tiến trình Khách (chỉ tải dữ liệu của tài khoản / bắt đầu mới)</span>
                </label>
              </div>`
            : ''
        }

        <label data-auth-consent-wrap style="display:flex;align-items:flex-start;gap:9px;margin-bottom:${requiresParentalConsent ? '10px' : '14px'};padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid ${consentChecked ? 'var(--ac-brand)' : 'var(--ac-border-strong)'};font-size:12px;color:var(--ac-ink-2);line-height:1.5;cursor:pointer;">
          <input type="checkbox" data-auth-consent-checkbox ${consentChecked ? 'checked' : ''} style="margin-top:2px;width:16px;height:16px;flex-shrink:0;" />
          <span>Tôi đã đọc và đồng ý với <a href="#/privacy" data-auth-privacy-link style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">Chính sách Bảo vệ Dữ liệu Cá nhân</a> (bao gồm việc lưu bản sao lưu tiến độ trên máy chủ Google Firebase ngoài Việt Nam). Nếu người học dưới 16 tuổi, thao tác này do cha/mẹ hoặc người giám hộ thực hiện.</span>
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
            ? `<div style="display:flex;flex-direction:column;gap:10px;">
                <p style="margin:0;font-size:14px;color:var(--ac-ink-2);line-height:1.5;">
                  Đăng nhập nhanh trong 1 chạm bằng tài khoản Google để đồng bộ tiến độ Tiếng Trung · Tiếng Anh · Tiếng Nhật trên mọi thiết bị.
                </p>
                <button type="button" class="btn btn-comm" data-auth-google ${busy || !isAllConsentsSatisfied() ? 'disabled' : ''} style="width:100%;padding:12px 16px;">
                  ${busy ? 'Đang kết nối Google…' : 'Tiếp tục với Google'}
                </button>
                <button type="button" class="btn btn-sm btn-soft" data-auth-switch-email-otp style="width:100%;font-size:12.5px;">
                  Hoặc đăng nhập nhanh bằng Email OTP (không cần mật khẩu)
                </button>
              </div>`
            : `<div style="display:flex;flex-direction:column;gap:11px;">
                  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
                    <button type="button" class="btn btn-sm ${emailMode === 'signup' ? 'btn-comm' : 'btn-soft'}" data-em-mode="signup" style="padding:8px 6px;font-size:12.5px;">Tạo tài khoản</button>
                    <button type="button" class="btn btn-sm ${emailMode === 'login' ? 'btn-comm' : 'btn-soft'}" data-em-mode="login" style="padding:8px 6px;font-size:12.5px;">Đã có tài khoản</button>
                    <button type="button" class="btn btn-sm ${emailMode === 'otp' ? 'btn-comm' : 'btn-soft'}" data-em-mode="otp" style="padding:8px 6px;font-size:12.5px;">Link Email</button>
                  </div>
                  ${
                    emailMode === 'otp'
                      ? `<input type="email" data-em-email value="${escapeHtml(emailDraft)}" placeholder="Địa chỉ email nhận liên kết" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14.5px;font-weight:600;" />
                         <div data-em-email-hint role="alert" style="display:${emailDraft.trim() && !EMAIL_FORMAT_RE.test(emailDraft.trim()) ? 'block' : 'none'};font-size:12px;font-weight:700;color:var(--ac-err-deep);margin-top:-6px;">Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).</div>
                         <div data-auth-email-otp-info style="padding:9px 11px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-ink-2);line-height:1.5;">
                           <strong>Đăng nhập qua liên kết Email (không cần mật khẩu):</strong> Yubao gửi 1 đường dẫn xác minh 1 chạm vào hộp thư của bạn (hết hạn sau <strong>10 phút</strong> — chỉ cần bấm mở liên kết, không cần nhập mã số). Hoạt động ổn định trên Safari iPad/iPhone mà không cần thay đổi cài đặt bảo vệ của trình duyệt.
                         </div>
                         <button type="button" class="btn btn-comm" data-em-otp-send ${busy || !isAllConsentsSatisfied() || otpCooldownSec > 0 ? 'disabled' : ''} style="width:100%;">
                           ${
                             busy
                               ? 'Đang gửi liên kết…'
                               : otpCooldownSec > 0
                                 ? `Gửi lại liên kết sau ${otpCooldownSec}s`
                                 : otpSentEmail
                                   ? 'Gửi lại liên kết Email OTP'
                                   : 'Gửi liên kết đăng nhập qua Email'
                           }
                         </button>
                         ${
                           showOtpLinkPaste
                             ? `<div data-em-otp-paste-box style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                                  <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.45;">
                                    ${
                                      otpSentEmail
                                        ? `Đã gửi tới <strong>${escapeHtml(otpSentEmail)}</strong>. Bạn có thể bấm thẳng liên kết trong hộp thư, hoặc dán liên kết vào đây nếu mở ở ứng dụng thư khác:`
                                        : 'Nhập email ở trên rồi bấm nút bên dưới để hoàn tất liên kết đăng nhập:'
                                    }
                                  </div>
                                  <input type="url" data-em-otp-link-input value="${escapeHtml(otpLinkDraft)}" placeholder="Dán liên kết đăng nhập từ email (nếu mở ở trình duyệt khác)" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
                                  <button type="button" class="btn btn-sm btn-comm" data-em-otp-complete ${busy || !isAllConsentsSatisfied() ? 'disabled' : ''} style="width:100%;">
                                    ${busy ? 'Đang xác minh…' : 'Xác nhận đăng nhập bằng liên kết'}
                                  </button>
                                </div>`
                             : ''
                         }`
                      : `${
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
                          <strong>Đăng nhập Email &amp; Bảo mật dữ liệu:</strong> Bạn có thể dùng mật khẩu hoặc chuyển sang <strong>Email OTP không cần nhớ mật khẩu</strong> (liên kết hết hạn sau <strong>10 phút</strong>). Yubao chỉ dùng email để sao lưu tiến độ học, không bán dữ liệu và cho phép xoá tài khoản vĩnh viễn bất kỳ lúc nào trong Hồ sơ.
                        </div>
                        <button type="button" class="btn btn-comm" data-em-submit ${busy || !isAllConsentsSatisfied() ? 'disabled' : ''} style="width:100%;">
                          ${busy ? 'Đang xử lý…' : emailMode === 'signup' ? 'Tạo tài khoản miễn phí' : 'Đăng nhập'}
                        </button>
                        ${
                          emailMode === 'login'
                            ? `<button type="button" class="btn btn-sm btn-soft" data-em-reset ${busy ? 'disabled' : ''} style="width:100%;font-size:12.5px;">Quên mật khẩu? Gửi email khôi phục</button>`
                            : ''
                        }`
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
                ${
                  statusErr && !busy
                    ? `<div data-auth-error-actions style="display:flex;gap:8px;flex-wrap:wrap;margin-top:9px;">
                        <button type="button" class="btn btn-sm btn-comm" data-auth-retry style="padding:6px 12px;font-size:12px;">Thử lại</button>
                        ${
                          tab === 'google'
                            ? `<button type="button" class="btn btn-sm btn-soft" data-auth-fallback-email-otp style="padding:6px 12px;font-size:12px;">Dùng Email OTP dự phòng</button>`
                            : emailMode === 'otp' && statusCode === 'auth/operation-not-allowed'
                              ? `<button type="button" class="btn btn-sm btn-soft" data-em-otp-switch-login style="padding:6px 12px;font-size:12px;">Dùng Email + Mật khẩu</button>`
                              : ''
                        }
                      </div>`
                    : ''
                }
              </div>`
            : ''
        }

        <div data-auth-shared-device-note style="margin-top:12px;padding:8px 11px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:11.5px;color:var(--ac-muted);line-height:1.45;">
          Khuyến nghị dùng <strong>Google</strong>, <strong>Email OTP</strong> hoặc <strong>Email</strong> có mật khẩu mạnh để bảo mật tốt hơn. Nếu học trên máy tính/điện thoại dùng chung, nhớ bấm <strong>Đăng xuất</strong> sau khi học xong.
        </div>

        <div style="margin-top:14px;padding-top:14px;border-top:1.5px solid var(--ac-border);text-align:center;">
          <button type="button" class="btn btn-sm btn-soft" data-auth-guest style="width:100%;">
            Tiếp tục học với Khách (lưu trên máy này)
          </button>
        </div>
      </div>
    `;

    backdrop.querySelector('[data-auth-close]')?.addEventListener('click', closeThisModal);
    backdrop.querySelector('[data-auth-privacy-link]')?.addEventListener('click', () => {
      closeThisModal();
    });
    backdrop.querySelectorAll<HTMLInputElement>('[data-guest-sync-choice]').forEach((radio) => {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        guestSyncDecision = radio.value === 'cloud-only' ? 'cloud-only' : 'merge';
        setPendingGuestSyncDecision(guestSyncDecision);
      });
    });
    backdrop.querySelector('[data-auth-guest]')?.addEventListener('click', () => {
      closeThisModal();
      opts?.onContinueGuest?.();
    });
    backdrop.querySelectorAll<HTMLElement>('[data-auth-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.authTab as typeof tab;
        statusMsg = '';
        statusCode = '';
        statusErr = false;
        render();
      });
    });
    backdrop.querySelector('[data-auth-switch-email-otp]')?.addEventListener('click', () => {
      tab = 'email';
      emailMode = 'otp';
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
    });
    backdrop.querySelector('[data-auth-fallback-email-otp]')?.addEventListener('click', () => {
      tab = 'email';
      emailMode = 'otp';
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
    });
    backdrop.querySelector('[data-em-otp-switch-login]')?.addEventListener('click', () => {
      tab = 'email';
      emailMode = 'login';
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
    });
    backdrop.querySelectorAll<HTMLElement>('[data-em-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        emailMode = b.dataset.emMode as typeof emailMode;
        statusMsg = '';
        statusCode = '';
        statusErr = false;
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
    backdrop.querySelector<HTMLInputElement>('[data-em-otp-link-input]')?.addEventListener('input', (e) => {
      otpLinkDraft = (e.target as HTMLInputElement).value;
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

    const handleGoogleSignIn = async () => {
      if (!assertConsentsOrError()) return;
      submittedAuthFlow = true;
      setPendingGuestSyncDecision(guestSyncDecision);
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
    };

    backdrop.querySelector('[data-auth-google]')?.addEventListener('click', () => {
      void handleGoogleSignIn();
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

    const handleEmailPasswordSubmit = async () => {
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
      submittedAuthFlow = true;
      setPendingGuestSyncDecision(guestSyncDecision);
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
    };

    backdrop.querySelector('[data-em-submit]')?.addEventListener('click', () => {
      void handleEmailPasswordSubmit();
    });

    const handleOtpSend = async () => {
      if (!assertConsentsOrError()) return;
      const email = (backdrop.querySelector<HTMLInputElement>('[data-em-email]')?.value ?? emailDraft).trim();
      emailDraft = email;
      if (!EMAIL_FORMAT_RE.test(email)) {
        statusErr = true;
        statusMsg = 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).';
        statusCode = '';
        render();
        return;
      }
      submittedAuthFlow = true;
      setPendingGuestSyncDecision(guestSyncDecision);
      busy = true;
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
      const res = await sendEmailOtpSignInLink(email, {
        parentalConsentAccepted: requiresParentalConsent,
      });
      if (!isModalOpen()) return;
      busy = false;
      if (res.ok) {
        otpSentEmail = email;
        statusErr = false;
        statusCode = '';
        statusMsg = `Đã gửi liên kết đăng nhập Email OTP tới ${email}. Mở hộp thư (hoặc thư rác) rồi bấm liên kết trong vòng 10 phút nhé.`;
        startOtpCooldown(EMAIL_OTP_RESEND_COOLDOWN_SEC);
      } else {
        const resolved = resolveAuthModalError(res.code, res.error, 'Chưa gửi được liên kết Email OTP.');
        statusErr = true;
        statusMsg = resolved.messageVi;
        statusCode = resolved.code;
      }
      render();
    };

    const handleOtpComplete = async () => {
      if (!assertConsentsOrError()) return;
      const email = (backdrop.querySelector<HTMLInputElement>('[data-em-email]')?.value ?? emailDraft).trim();
      const pastedLink = (backdrop.querySelector<HTMLInputElement>('[data-em-otp-link-input]')?.value ?? otpLinkDraft).trim();
      emailDraft = email;
      otpLinkDraft = pastedLink;
      if (!EMAIL_FORMAT_RE.test(email)) {
        statusErr = true;
        statusMsg = 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).';
        statusCode = '';
        render();
        return;
      }
      if (!pastedLink) {
        statusErr = true;
        statusMsg = 'Bạn hãy dán liên kết đăng nhập nhận được trong email vào ô bên trên, hoặc bấm trực tiếp liên kết trong hộp thư nhé.';
        statusCode = '';
        render();
        return;
      }
      submittedAuthFlow = true;
      setPendingGuestSyncDecision(guestSyncDecision);
      busy = true;
      statusMsg = '';
      statusCode = '';
      statusErr = false;
      render();
      const res = await completeEmailOtpSignInLink(email, pastedLink);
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
        const resolved = resolveAuthModalError(res.code, res.error, 'Không thể xác minh liên kết Email OTP.');
        statusErr = true;
        statusMsg = resolved.messageVi;
        statusCode = resolved.code;
        render();
      }
    };

    backdrop.querySelector('[data-em-otp-send]')?.addEventListener('click', () => {
      void handleOtpSend();
    });
    backdrop.querySelector('[data-em-otp-complete]')?.addEventListener('click', () => {
      void handleOtpComplete();
    });

    backdrop.querySelector('[data-auth-retry]')?.addEventListener('click', () => {
      if (tab === 'google') {
        void handleGoogleSignIn();
      } else if (emailMode === 'otp') {
        if (otpLinkDraft.trim() || opts?.initialEmailOtpUrl) {
          void handleOtpComplete();
        } else {
          void handleOtpSend();
        }
      } else {
        void handleEmailPasswordSubmit();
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
  if (isGuestMode()) {
    void getGuestProgressSummary().then((sum) => {
      if (!isModalOpen() || !sum.hasProgress) return;
      guestSummary = sum;
      render();
    });
  }
}

let redirectBridgeCleanup: (() => void) | null = null;

/**
 * Móc lắng nghe kết quả quay lại từ `signInWithRedirect` (di động) và liên kết đăng nhập Email OTP:
 * - Nếu thất bại hoặc huỷ giữa chừng: mở lại `AuthModal` và hiển thị lỗi tiếng Việt dễ hiểu + nút Thử lại / Email OTP.
 * - Nếu Email OTP cần xác nhận email (mở ở trình duyệt/tab khác): mở tab Email OTP kèm URL đang xác minh.
 * - Nếu thành công: đóng modal (nếu đang mở) và điều hướng về `returnHash` / làm mới màn hình hiện tại.
 */
export function installAuthModalRedirectBridge(): () => void {
  if (redirectBridgeCleanup) return redirectBridgeCleanup;
  const unsubGoogle = onGoogleRedirectOutcome((outcome) => {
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
  const unsubEmailOtp = onEmailOtpBootOutcome((outcome) => {
    if (outcome.status === 'needs-email') {
      clearLastEmailOtpBootOutcome();
      openAuthModal({
        initialTab: 'email',
        initialEmailMode: 'otp',
        initialEmailOtpUrl: outcome.url,
        initialErrorVi: outcome.error,
        initialErrorCode: outcome.code,
        isRedirectError: true,
      });
    } else if (outcome.status === 'error') {
      clearLastEmailOtpBootOutcome();
      openAuthModal({
        initialTab: 'email',
        initialEmailMode: 'otp',
        initialErrorVi: outcome.error,
        initialErrorCode: outcome.code,
        isRedirectError: true,
      });
    } else if (outcome.status === 'success') {
      clearLastEmailOtpBootOutcome();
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
    unsubGoogle();
    unsubEmailOtp();
    redirectBridgeCleanup = null;
  };
  return redirectBridgeCleanup;
}
