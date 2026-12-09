// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthDiagnostics,
  clearLastGoogleRedirectOutcome,
  consumeGoogleRedirectResult,
  extractRawFirebaseErrorCode,
  getAuthDiagnostics,
  getAuthState,
  getLastAuthDiagnostic,
  isCrossOriginAuthDomain,
  resetPhoneRecaptcha,
  sendPhoneSmsOtp,
  setAuthUserForTests,
  setCloudTransportForTests,
  setGoogleAuthDriverForTests,
  setPhoneAuthDriverForTests,
  shouldUseGoogleRedirect,
  signInWithGoogle,
  verifyPhoneSmsOtp,
} from './authService';

function installMemoryStorage(): void {
  const mem = new Map<string, string>();
  const storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', { value: storage, configurable: true, writable: true });
  }
}

describe('Chẩn đoán & vá dứt lỗi đăng nhập Google / SMS (live a870568)', () => {
  beforeEach(() => {
    installMemoryStorage();
    clearAuthDiagnostics();
    clearLastGoogleRedirectOutcome();
    resetPhoneRecaptcha(true);
    setAuthUserForTests(null);
    setGoogleAuthDriverForTests(null);
    setPhoneAuthDriverForTests(null);
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
  });

  afterEach(() => {
    setGoogleAuthDriverForTests(null);
    setPhoneAuthDriverForTests(null);
    setCloudTransportForTests(null);
    resetPhoneRecaptcha(true);
    vi.restoreAllMocks();
  });

  it('1. Chrome máy tính (kể cả PWA desktop & laptop cảm ứng cửa sổ hẹp <=768px) luôn dùng popup, không rơi nhầm sang redirect cross-origin', () => {
    // Windows Chrome thường
    expect(
      shouldUseGoogleRedirect({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        viewportWidth: 1366,
        maxTouchPoints: 0,
      }),
    ).toBe(false);

    // Windows Chrome cài PWA standalone hoặc laptop cảm ứng thu hẹp cửa sổ <=768px -> PHẢI giữ popup!
    expect(
      shouldUseGoogleRedirect({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        viewportWidth: 700,
        maxTouchPoints: 10,
        standalone: true,
      }),
    ).toBe(false);

    // macOS Chrome standalone PWA -> PHẢI giữ popup!
    expect(
      shouldUseGoogleRedirect({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        viewportWidth: 1024,
        maxTouchPoints: 0,
        standalone: true,
      }),
    ).toBe(false);

    // Di động thật (iPhone Safari / Android Chrome) -> vẫn dùng redirect
    expect(
      shouldUseGoogleRedirect({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        viewportWidth: 390,
        maxTouchPoints: 5,
      }),
    ).toBe(true);
    expect(
      shouldUseGoogleRedirect({
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
        viewportWidth: 412,
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // Phát hiện chính xác authDomain khác origin (yubao.online vs baobao-b23ad.firebaseapp.com)
    expect(isCrossOriginAuthDomain('yubao.online', 'baobao-b23ad.firebaseapp.com')).toBe(true);
    expect(isCrossOriginAuthDomain('yubao.online', 'yubao.online')).toBe(false);
    expect(isCrossOriginAuthDomain('localhost', 'baobao-b23ad.firebaseapp.com')).toBe(false);
  });

  it('2. Google redirect không bỏ rơi phiên khi getRedirectResult trả null nhưng auth.currentUser đã hydrate', async () => {
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => null),
      getCurrentUser: vi.fn(async () => ({
        uid: 'hydrated-google-u1',
        displayName: 'Ngọc Anh',
        email: 'ngocanh@example.com',
        phoneNumber: null,
        photoURL: null,
        provider: 'google' as const,
      })),
    });

    const startRes = await signInWithGoogle({ forceMode: 'redirect' });
    expect(startRes.ok).toBe(true);
    expect(startRes.redirecting).toBe(true);

    const outcome = await consumeGoogleRedirectResult();
    expect(outcome.status).toBe('success');
    expect(getAuthState().kind).toBe('signed-in');
    expect(getLastAuthDiagnostic()?.flow).toBe('google-redirect-result');
    expect(getLastAuthDiagnostic()?.outcome).toBe('ok');
  });

  it('3. Google popup & redirect GHI LẠI nguyên văn error.code (không nuốt lỗi) kể cả khi Firebase bọc trong message', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(extractRawFirebaseErrorCode({ code: 'auth/unauthorized-domain' })).toBe('auth/unauthorized-domain');
    expect(extractRawFirebaseErrorCode(new Error('Firebase: Error (auth/missing-initial-state).'))).toBe(
      'auth/missing-initial-state',
    );

    // Popup lỗi auth/unauthorized-domain -> trả nguyên văn code & lưu chẩn đoán bền
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(async () => {
        throw Object.assign(new Error('Firebase: Error (auth/unauthorized-domain).'), {
          code: 'auth/unauthorized-domain',
        });
      }),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => {
        throw new Error('Firebase: Error (auth/missing-initial-state).');
      }),
    });

    const popupRes = await signInWithGoogle({ forceMode: 'popup' });
    expect(popupRes.ok).toBe(false);
    expect(popupRes.code).toBe('auth/unauthorized-domain');
    expect(getLastAuthDiagnostic()?.flow).toBe('google-popup');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/unauthorized-domain');
    expect(errSpy).toHaveBeenCalled();

    // Redirect lỗi auth/missing-initial-state -> ghi đúng code nguyên văn
    await signInWithGoogle({ forceMode: 'redirect' });
    const redirOutcome = await consumeGoogleRedirectResult();
    expect(redirOutcome.status).toBe('error');
    if (redirOutcome.status === 'error') {
      expect(redirOutcome.code).toBe('auth/missing-initial-state');
    }
    expect(getLastAuthDiagnostic()?.flow).toBe('google-redirect-result');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/missing-initial-state');
  });

  it('4. SMS Phone Auth: chặn kẹt "Đang gửi mã..." khi reCAPTCHA treo/error-callback & ghi nguyên văn error.code (0 PII)', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    document.body.appendChild(host);

    // (a) reCAPTCHA render treo -> tự thoát sau timeout với mã auth/recaptcha-render-timeout
    setPhoneAuthDriverForTests({
      renderRecaptcha: () => new Promise(() => {}),
      signInWithPhoneNumber: vi.fn(),
    });
    const renderTimeoutRes = await sendPhoneSmsOtp('0912345678', host, { renderTimeoutMs: 40, sendTimeoutMs: 100 });
    expect(renderTimeoutRes.ok).toBe(false);
    expect(renderTimeoutRes.code).toBe('auth/recaptcha-render-timeout');
    expect(getLastAuthDiagnostic()?.flow).toBe('phone-recaptcha-render');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/recaptcha-render-timeout');

    // (b) reCAPTCHA error-callback bắn giữa chừng lúc signInWithPhoneNumber đang chờ -> không treo vô hạn
    const clearSpy = vi.fn();
    setPhoneAuthDriverForTests({
      renderRecaptcha: async (_el, cbs) => {
        setTimeout(() => cbs.onError(), 15);
        return { clear: clearSpy };
      },
      signInWithPhoneNumber: () => new Promise(() => {}),
    });
    const captchaErrRes = await sendPhoneSmsOtp('0912345678', host, { renderTimeoutMs: 200, sendTimeoutMs: 500 });
    expect(captchaErrRes.ok).toBe(false);
    expect(captchaErrRes.code).toBe('auth/captcha-check-failed');
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(getLastAuthDiagnostic()?.code).toBe('auth/captcha-check-failed');

    // (c) Firebase trả lỗi thật auth/billing-not-enabled -> giữ nguyên văn error.code, không lộ SĐT trong log chẩn đoán
    setPhoneAuthDriverForTests({
      renderRecaptcha: async () => ({ clear: vi.fn() }),
      signInWithPhoneNumber: async () => {
        throw Object.assign(new Error('Firebase: Error (auth/billing-not-enabled).'), {
          code: 'auth/billing-not-enabled',
        });
      },
    });
    const billingRes = await sendPhoneSmsOtp('0912345678', host, { renderTimeoutMs: 200, sendTimeoutMs: 500 });
    expect(billingRes.ok).toBe(false);
    expect(billingRes.code).toBe('auth/billing-not-enabled');
    expect(getLastAuthDiagnostic()?.flow).toBe('phone-sms-send');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/billing-not-enabled');
    expect(JSON.stringify(getAuthDiagnostics())).not.toContain('0912345678');
    expect(JSON.stringify(getAuthDiagnostics())).not.toContain('+84912345678');

    // (d) Luồng gửi & xác minh OTP 6 số thành công
    setPhoneAuthDriverForTests({
      renderRecaptcha: async () => ({ clear: vi.fn() }),
      signInWithPhoneNumber: async () => ({
        confirm: async (otp) => {
          if (otp !== '123456') {
            throw Object.assign(new Error('Firebase: Error (auth/invalid-verification-code).'), {
              code: 'auth/invalid-verification-code',
            });
          }
          return {
            user: {
              uid: 'sms-user-1',
              displayName: null,
              email: null,
              phoneNumber: '+84912345678',
              photoURL: null,
              provider: 'phone' as const,
            },
          };
        },
      }),
    });
    const okSend = await sendPhoneSmsOtp('0912345678', host);
    expect(okSend.ok).toBe(true);
    expect(okSend.phoneE164).toBe('+84912345678');

    const badOtp = await verifyPhoneSmsOtp('000000');
    expect(badOtp.ok).toBe(false);
    expect(badOtp.code).toBe('auth/invalid-verification-code');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/invalid-verification-code');

    const okOtp = await verifyPhoneSmsOtp('123456');
    expect(okOtp.ok).toBe(true);
    expect(getAuthState().kind).toBe('signed-in');
    expect(errSpy).toHaveBeenCalled();

    host.remove();
  });
});
