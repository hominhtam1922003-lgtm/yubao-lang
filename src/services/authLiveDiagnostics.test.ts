// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthDiagnostics,
  clearLastGoogleRedirectOutcome,
  consumeGoogleRedirectResult,
  extractRawFirebaseErrorCode,
  getAuthState,
  getLastAuthDiagnostic,
  isCrossOriginAuthDomain,
  setAuthUserForTests,
  setCloudTransportForTests,
  setGoogleAuthDriverForTests,
  shouldUseGoogleRedirect,
  signInWithGoogle,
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

describe('Chẩn đoán & vá dứt lỗi đăng nhập Google (live a870568 — đã bỏ hẳn SMS)', () => {
  beforeEach(() => {
    installMemoryStorage();
    clearAuthDiagnostics();
    clearLastGoogleRedirectOutcome();
    setAuthUserForTests(null);
    setGoogleAuthDriverForTests(null);
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
  });

  afterEach(() => {
    setGoogleAuthDriverForTests(null);
    setCloudTransportForTests(null);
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

  it('4. Đường SMS Phone Auth đã bị gỡ hoàn toàn khỏi authService (không còn export SMS hay reCAPTCHA)', async () => {
    const authMod = (await import('./authService')) as Record<string, unknown>;
    expect(authMod.sendPhoneSmsOtp).toBeUndefined();
    expect(authMod.verifyPhoneSmsOtp).toBeUndefined();
    expect(authMod.resetPhoneRecaptcha).toBeUndefined();
    expect(authMod.setPhoneAuthDriverForTests).toBeUndefined();
    expect(authMod.normalizeVietnamPhoneE164).toBeUndefined();
  });
});
