// @vitest-environment happy-dom
/**
 * Test DOM trọn luồng đăng nhập/đăng ký Email & SMS OTP trong AuthModal (Tab B):
 * 1. Email: định dạng sai/rỗng, sai mật khẩu, không tìm thấy tài khoản, mật khẩu yếu, quên mật khẩu,
 *    huỷ đóng modal giữa chừng khi đang chờ phản hồi, và đăng nhập/đăng ký thành công.
 * 2. SMS OTP (+84): SĐT rỗng/sai định dạng, gửi mã + đếm ngược 60s, nhập thiếu 6 số, sai mã OTP,
 *    mã hết hạn, đổi số / huỷ giữa chừng, và xác minh 6 số thành công.
 * 3. Kiểm tra `mapFirebaseError` map đầy đủ mã lỗi Email/SMS sang tiếng Việt dễ hiểu.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  signInWithGoogle: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  sendPasswordReset: vi.fn(),
  onGoogleRedirectOutcome: vi.fn(() => () => {}),
  clearLastGoogleRedirectOutcome: vi.fn(),
}));

vi.mock('./authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./authService')>();
  return {
    ...actual,
    signInWithGoogle: authMocks.signInWithGoogle,
    signInWithEmail: authMocks.signInWithEmail,
    signUpWithEmail: authMocks.signUpWithEmail,
    sendPasswordReset: authMocks.sendPasswordReset,
    onGoogleRedirectOutcome: authMocks.onGoogleRedirectOutcome,
    clearLastGoogleRedirectOutcome: authMocks.clearLastGoogleRedirectOutcome,
  };
});

import { closeAuthModal, openAuthModal } from '../components/AuthModal';
import { mapFirebaseError } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

async function waitForModalClose(maxTicks = 40): Promise<void> {
  for (let i = 0; i < maxTicks; i++) {
    await flush(25);
    if (document.querySelector('[role="dialog"]') === null) return;
  }
}

function tickConsent() {
  const cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
  cb.checked = true;
  cb.dispatchEvent(new Event('change', { bubbles: true }));
}

function setInput(selector: string, val: string) {
  const el = document.querySelector<HTMLInputElement>(selector)!;
  el.value = val;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('AuthModal Email & Google trọn luồng thành công + nhánh lỗi + huỷ giữa chừng (đã bỏ SMS)', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllDbStores();
    vi.clearAllMocks();
    closeAuthModal();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    closeAuthModal();
    document.body.innerHTML = '';
  });

  it('1. mapFirebaseError trả thông báo tiếng Việt dễ hiểu cho các mã lỗi Email/Google phổ biến', () => {
    expect(mapFirebaseError({ code: 'auth/wrong-password' })).toContain('Email hoặc mật khẩu chưa chính xác');
    expect(mapFirebaseError({ code: 'auth/user-not-found' })).toContain('Không tìm thấy tài khoản');
    expect(mapFirebaseError({ code: 'auth/invalid-email' })).toContain('chưa đúng định dạng');
    expect(mapFirebaseError({ code: 'auth/user-disabled' })).toContain('tạm khoá');
    expect(mapFirebaseError({ code: 'auth/code-expired' })).toContain('đã hết hạn');
  });

  it('2. Luồng Email: kiểm đầu vào, sai mật khẩu, quên mật khẩu, đăng ký mật khẩu yếu, huỷ giữa chừng và thành công', async () => {
    const onSuccess = vi.fn();
    openAuthModal({ initialTab: 'email', initialEmailMode: 'login', onSuccess });
    tickConsent();

    // (a) Email sai định dạng -> báo lỗi tiếng Việt ngay, không gọi signInWithEmail
    setInput('[data-em-email]', 'khong-hop-le');
    setInput('[data-em-pass]', 'Pass1234');
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    expect(document.querySelector('[data-auth-status]')?.textContent).toContain('chưa đúng định dạng');
    expect(authMocks.signInWithEmail).not.toHaveBeenCalled();

    // (b) Quên mật khẩu khi email sai định dạng -> báo ngay; khi email hợp lệ -> gọi sendPasswordReset
    document.querySelector<HTMLButtonElement>('[data-em-reset]')!.click();
    expect(document.querySelector('[data-auth-status]')?.textContent).toContain('địa chỉ email');
    expect(authMocks.sendPasswordReset).not.toHaveBeenCalled();

    authMocks.sendPasswordReset.mockResolvedValueOnce({ ok: true });
    setInput('[data-em-email]', 'hocvien@yubao.online');
    document.querySelector<HTMLButtonElement>('[data-em-reset]')!.click();
    await flush();
    expect(authMocks.sendPasswordReset).toHaveBeenCalledWith('hocvien@yubao.online');
    expect(document.querySelector('[data-auth-status]')?.textContent).toContain('Đã gửi email khôi phục mật khẩu');

    // (c) Sai mật khẩu -> báo tiếng Việt trong modal, modal vẫn mở an toàn (0 trang trắng)
    authMocks.signInWithEmail.mockResolvedValueOnce({
      ok: false,
      error: mapFirebaseError({ code: 'auth/wrong-password' }),
    });
    setInput('[data-em-pass]', 'SaiMatKhau1');
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    await flush();
    expect(document.querySelector('[data-auth-status]')?.textContent).toContain('Email hoặc mật khẩu chưa chính xác');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();

    // (d) Đăng ký: mật khẩu yếu bị chặn ở client; email hợp lệ thành công -> đóng modal + gọi onSuccess
    document.querySelector<HTMLButtonElement>('[data-em-mode="signup"]')!.click();
    setInput('[data-em-email]', 'newuser@yubao.online');
    setInput('[data-em-pass]', '12345678');
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    expect(document.querySelector('[data-auth-status]')?.textContent).toContain('chữ cái');
    expect(authMocks.signUpWithEmail).not.toHaveBeenCalled();

    authMocks.signUpWithEmail.mockResolvedValueOnce({ ok: true });
    setInput('[data-em-name]', 'An Nhiên');
    setInput('[data-em-pass]', 'AnNhien2026');
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    await waitForModalClose();
    expect(authMocks.signUpWithEmail).toHaveBeenCalledWith('newuser@yubao.online', 'AnNhien2026', 'An Nhiên');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(onSuccess).toHaveBeenCalledTimes(1);

    // (e) Huỷ/đóng modal giữa chừng khi request đăng nhập đang pending -> không gọi onSuccess hay mở lại modal
    let resolveLate!: (v: { ok: boolean }) => void;
    authMocks.signInWithEmail.mockReturnValueOnce(
      new Promise<{ ok: boolean }>((r) => {
        resolveLate = r;
      }),
    );
    const onLateSuccess = vi.fn();
    openAuthModal({ initialTab: 'email', initialEmailMode: 'login', onSuccess: onLateSuccess });
    tickConsent();
    setInput('[data-em-email]', 'hocvien@yubao.online');
    setInput('[data-em-pass]', 'Pass1234');
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    document.querySelector<HTMLButtonElement>('[data-auth-close]')!.click();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    resolveLate({ ok: true });
    await flush();
    expect(onLateSuccess).not.toHaveBeenCalled();
  });

  it('3. AuthModal chỉ còn 2 tab Google & Email — tuyệt đối không còn tab/nút SMS hay hộp reCAPTCHA', () => {
    openAuthModal({ initialTab: 'google' });
    const tabIds = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]')).map((b) => b.dataset.authTab);
    expect(tabIds).toEqual(['google', 'email']);
    expect(document.querySelector('[data-auth-tab="phone"]')).toBeNull();
    expect(document.querySelector('[data-phone-input]')).toBeNull();
    expect(document.querySelector('[data-send-sms]')).toBeNull();
    expect(document.querySelector('[data-recaptcha-box]')).toBeNull();
  });
});
