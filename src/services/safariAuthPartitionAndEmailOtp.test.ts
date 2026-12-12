// @vitest-environment happy-dom
/**
 * Bộ kiểm thử hồi quy cho lỗi Safari / iPadOS:
 * 1. Chống trắng trang khi `window.sessionStorage` bị chặn (`SecurityError` ngay trên getter).
 * 2. Chiến lược Popup đồng bộ cho iPadOS / iOS Safari khi `authDomain` khác site (`baobao-b23ad.firebaseapp.com` vs `yubao.online`)
 *    và hỗ trợ `authDomain` cùng miền (`yubao.online` / `auth.yubao.online`) + bypass Service Worker `/__/auth/*`.
 * 3. Luồng dự phòng Email OTP (Passwordless Email Link) + nút `Thử lại` + chuyển nhanh từ lỗi Google.
 * 4. Cổng khoá CẤM khuyên/bắt người dùng tắt bảo vệ Safari (Prevent Cross-Site Tracking, bật Cookie, tắt ITP, tắt Duyệt riêng tư).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeAuthModal,
  installAuthModalRedirectBridge,
  openAuthModal,
  resolveAuthModalError,
} from '../components/AuthModal';
import { stopRouter, waitForRouterIdle } from '../router';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLangStoriesScreen } from '../screens/LangStoriesScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import { bootstrapAppAuthAndRouter } from './appBootstrap';
import {
  clearAuthDiagnostics,
  clearLastEmailOtpBootOutcome,
  clearLastGoogleRedirectOutcome,
  completeEmailOtpSignInLink,
  getAuthState,
  isCrossSiteAuthDomain,
  isIncomingEmailOtpLink,
  mapFirebaseError,
  PENDING_EMAIL_OTP_KEY,
  PENDING_GOOGLE_REDIRECT_KEY,
  sendEmailOtpSignInLink,
  setAuthUserForTests,
  setCloudTransportForTests,
  setEmailOtpAuthDriverForTests,
  setGoogleAuthDriverForTests,
  shouldUseGoogleRedirect,
  signInWithGoogle,
} from './authService';
import { attemptOneShotChunkReload, clearChunkReloadCooldown } from './chunkRecovery';
import { clearAllDbStores, resetDbHandle } from './db';
import { getRegistrableSite, isSameSiteAuthDomain } from './firebaseConfig';
import { saveSettings } from './srsEngine';
import {
  clearSessionRamFallbackForTests,
  resetStorageDiagnosticsForTests,
  safeSessionGetItem,
  safeSessionRemoveItem,
  safeSessionSetItem,
  safeStorageRemoveItem,
} from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

async function flush(ms = 35) {
  await new Promise((r) => setTimeout(r, ms));
}

describe('Safari/iPad Auth Partitioning, sessionStorage White-Screen Fix & Email OTP Fallback', () => {
  const origWinSessionDesc = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
  const origGlobalSessionDesc = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');

  beforeEach(async () => {
    stopRouter();
    closeAuthModal();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearSessionRamFallbackForTests();
    clearAuthDiagnostics();
    installMemoryLocalStorage();
    setAuthUserForTests(null);
    setGoogleAuthDriverForTests(null);
    setEmailOtpAuthDriverForTests(null);
    clearLastGoogleRedirectOutcome();
    clearLastEmailOtpBootOutcome();
    safeStorageRemoveItem(PENDING_GOOGLE_REDIRECT_KEY, 'test:reset');
    safeStorageRemoveItem(PENDING_EMAIL_OTP_KEY, 'test:reset');
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/profile';
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
      configurable: true,
    });
    Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true });
  });

  afterEach(() => {
    if (origWinSessionDesc) {
      Object.defineProperty(window, 'sessionStorage', origWinSessionDesc);
    }
    if (origGlobalSessionDesc) {
      Object.defineProperty(globalThis, 'sessionStorage', origGlobalSessionDesc);
    }
    stopRouter();
    closeAuthModal();
    setGoogleAuthDriverForTests(null);
    setEmailOtpAuthDriverForTests(null);
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    clearLastEmailOtpBootOutcome();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  function installDiskFetch() {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const rawUrl = typeof input === 'string' ? input : input.toString();
        const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
        for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
          if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
            return new Response(fs.readFileSync(abs, 'utf8'), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
        }
        return new Response('Not found', { status: 404 });
      }),
    );
  }

  function installThrowingSessionStorage() {
    const throwGetter = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    Object.defineProperty(window, 'sessionStorage', { get: throwGetter, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { get: throwGetter, configurable: true });
  }

  it('1. Chống trắng trang khi window.sessionStorage ném SecurityError trên Safari (storageGuard, bootstrap, router, stories/radio, chunkRecovery)', async () => {
    installDiskFetch();
    installThrowingSessionStorage();

    // Tầng storageGuard fallback RAM mượt, không ném lỗi
    expect(() => safeSessionSetItem('k1', 'v1')).not.toThrow();
    expect(safeSessionGetItem('k1')).toBe('v1');
    expect(safeSessionRemoveItem('k1')).toBe(true);
    expect(safeSessionGetItem('k1')).toBeNull();

    // chunkRecovery không sập khi sessionStorage ném SecurityError
    const reloadSpy = vi.fn();
    expect(() => clearChunkReloadCooldown()).not.toThrow();
    expect(attemptOneShotChunkReload({ reloadFn: reloadSpy, activateWaitingSw: false })).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    // Boot + router dựng giao diện hoàn chỉnh, 0 trắng trang
    const root = document.getElementById('app') as HTMLElement;
    window.location.hash = '#/profile';
    await bootstrapAppAuthAndRouter(root, { redirectWaitTimeoutMs: 500 });
    await waitForRouterIdle();
    await flush(30);
    expect(root.textContent?.trim().length).toBeGreaterThan(30);
    expect(root.querySelector('[data-bootstrap-error-card]')).toBeNull();

    // Các màn hình từng chạm sessionStorage trực tiếp đều render sạch khi sessionStorage bị chặn
    const c1 = await renderStoriesScreen(root);
    expect(root.textContent).toContain('Truyện');
    c1();

    const c2 = await renderRadioScreen(root);
    expect(root.textContent).toContain('Radio');
    c2();

    const c3 = await renderLangStoriesScreen(root, 'en');
    expect(root.textContent).toContain('Truyện');
    c3();

    const c4 = await renderLangRadioScreen(root, 'ja');
    expect(root.textContent).toContain('Radio');
    c4();
  });

  it('2. iPad/iOS Safari chọn popup khi authDomain khác site; nhận diện authDomain cùng site yubao.online & bypass SW /__/auth/*', () => {
    expect(getRegistrableSite('yubao.online')).toBe('yubao.online');
    expect(getRegistrableSite('auth.yubao.online')).toBe('yubao.online');
    expect(isSameSiteAuthDomain('yubao.online', 'yubao.online')).toBe(true);
    expect(isSameSiteAuthDomain('yubao.online', 'auth.yubao.online')).toBe(true);
    expect(isSameSiteAuthDomain('www.yubao.online', 'auth.yubao.online')).toBe(true);
    expect(isSameSiteAuthDomain('yubao.online', 'baobao-b23ad.firebaseapp.com')).toBe(false);

    expect(isCrossSiteAuthDomain('yubao.online', 'auth.yubao.online')).toBe(false);
    expect(isCrossSiteAuthDomain('yubao.online', 'baobao-b23ad.firebaseapp.com')).toBe(true);

    // iPadOS Safari (MacIntel + maxTouchPoints=5) + cross-site authDomain -> dùng popup (false), tránh redirect-storage-partitioned!
    expect(
      shouldUseGoogleRedirect({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        hostname: 'yubao.online',
        authDomain: 'baobao-b23ad.firebaseapp.com',
      }),
    ).toBe(false);

    // iPhone Safari + cross-site authDomain -> dùng popup (false)
    expect(
      shouldUseGoogleRedirect({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
        hostname: 'yubao.online',
        authDomain: 'baobao-b23ad.firebaseapp.com',
      }),
    ).toBe(false);

    // Khi đã cấu hình authDomain cùng site (auth.yubao.online / yubao.online) -> iPadOS Safari có thể redirect an toàn
    expect(
      shouldUseGoogleRedirect({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        hostname: 'yubao.online',
        authDomain: 'auth.yubao.online',
      }),
    ).toBe(true);

    // Kiểm cấu hình CSP, SW bypass & proxy worker hỗ trợ auth.yubao.online + yubao.online
    const indexHtml = fs.readFileSync(path.resolve(REPO_ROOT, 'index.html'), 'utf8');
    const headersTxt = fs.readFileSync(path.resolve(REPO_ROOT, 'public/_headers'), 'utf8');
    const swJs = fs.readFileSync(path.resolve(REPO_ROOT, 'public/sw.js'), 'utf8');
    const workerTs = fs.readFileSync(path.resolve(REPO_ROOT, 'workers/firebase-auth-proxy.ts'), 'utf8');

    expect(indexHtml).toContain('https://auth.yubao.online');
    expect(headersTxt).toContain('https://auth.yubao.online');
    expect(swJs).toContain('/__/auth/');
    expect(swJs).toContain('/__/firebase/');
    expect(workerTs).toContain('auth.yubao.online');
  });

  it('3. Popup bị chặn ở same-site fallback sang redirect; lỗi redirect-storage-partitioned có nút Thử lại & Email OTP dự phòng trọn luồng', async () => {
    const cleanupBridge = installAuthModalRedirectBridge();
    try {
      // (a) Same-site (localhost trong test) bị popup-blocked -> tự fallback sang redirect
      const redirectMock = vi.fn(async () => {});
      setGoogleAuthDriverForTests({
        signInWithPopup: vi.fn(async () => {
          throw Object.assign(new Error('Firebase: Error (auth/popup-blocked).'), { code: 'auth/popup-blocked' });
        }),
        signInWithRedirect: redirectMock,
        getRedirectResult: vi.fn(async () => null),
      });
      const fallbackRes = await signInWithGoogle();
      expect(fallbackRes.ok).toBe(true);
      expect(fallbackRes.redirecting).toBe(true);
      expect(redirectMock).toHaveBeenCalledTimes(1);
      safeStorageRemoveItem(PENDING_GOOGLE_REDIRECT_KEY, 'test:clear');

      // (b) Lỗi auth/redirect-storage-partitioned trên AuthModal -> nút Thử lại + nút Dùng Email OTP dự phòng
      const popupRetrySpy = vi
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error('Firebase: Error (auth/redirect-storage-partitioned).'), {
            code: 'auth/redirect-storage-partitioned',
          }),
        )
        .mockResolvedValueOnce({
          user: {
            uid: 'u-retry-ok',
            displayName: 'Lan Retry',
            email: 'lan@example.com',
            phoneNumber: null,
            photoURL: null,
            provider: 'google' as const,
          },
        });
      setGoogleAuthDriverForTests({
        signInWithPopup: popupRetrySpy,
        signInWithRedirect: vi.fn(async () => {}),
        getRedirectResult: vi.fn(async () => null),
      });

      openAuthModal({
        initialTab: 'google',
        initialErrorCode: 'auth/redirect-storage-partitioned',
        initialErrorVi: mapFirebaseError({ code: 'auth/redirect-storage-partitioned' }),
      });

      expect(document.querySelector('[data-auth-retry]')).not.toBeNull();
      expect(document.querySelector('[data-auth-fallback-email-otp]')).not.toBeNull();

      // Tick consent và bấm nút Thử lại
      const cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
      cb.checked = true;
      cb.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector<HTMLButtonElement>('[data-auth-retry]')!.click();
      await flush(30);
      expect(popupRetrySpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-auth-error-code]')?.textContent).toContain('auth/redirect-storage-partitioned');

      // Bấm "Dùng Email OTP dự phòng" -> chuyển sang tab Email mode OTP
      document.querySelector<HTMLButtonElement>('[data-auth-fallback-email-otp]')!.click();
      expect(document.querySelector('[data-em-otp-send]')).not.toBeNull();

      // Gửi Email OTP qua driver
      const sendLinkSpy = vi.fn(async () => {});
      const signInLinkSpy = vi.fn(async () => ({
        user: {
          uid: 'u-email-otp-1',
          displayName: null,
          email: 'ipad.learner@example.com',
          phoneNumber: null,
          photoURL: null,
          provider: 'email' as const,
        },
      }));
      setEmailOtpAuthDriverForTests({
        sendSignInLink: sendLinkSpy,
        isSignInLink: (u) => u.includes('mode=signIn') && u.includes('oobCode='),
        signInWithEmailLink: signInLinkSpy,
      });

      const emailInput = document.querySelector<HTMLInputElement>('[data-em-email]')!;
      emailInput.value = 'ipad.learner@example.com';
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector<HTMLButtonElement>('[data-em-otp-send]')!.click();
      await flush(30);

      expect(sendLinkSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-auth-status]')?.textContent).toContain('ipad.learner@example.com');
      expect(document.querySelector('[data-em-otp-link-input]')).not.toBeNull();

      // Dán liên kết và hoàn tất đăng nhập Email OTP
      const linkInput = document.querySelector<HTMLInputElement>('[data-em-otp-link-input]')!;
      linkInput.value = 'https://yubao.online/?mode=signIn&oobCode=otp-code-123';
      linkInput.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector<HTMLButtonElement>('[data-em-otp-complete]')!.click();
      await flush(35);

      expect(signInLinkSpy).toHaveBeenCalledWith(
        'ipad.learner@example.com',
        'https://yubao.online/?mode=signIn&oobCode=otp-code-123',
      );
      expect(getAuthState().kind).toBe('signed-in');
      expect(document.querySelector('[data-auth-modal="1"]')).toBeNull();

      // (c) Boot khi quay về từ Email OTP ở trình duyệt khác (chưa lưu email local) -> tự mở AuthModal yêu cầu nhập email
      setAuthUserForTests(null);
      safeStorageRemoveItem(PENDING_EMAIL_OTP_KEY, 'test:clear-otp');
      const root = document.getElementById('app') as HTMLElement;
      Object.defineProperty(window, 'location', {
        value: {
          ...window.location,
          href: 'https://yubao.online/?mode=signIn&oobCode=boot-code-999',
          origin: 'https://yubao.online',
          hostname: 'yubao.online',
          pathname: '/',
          search: '?mode=signIn&oobCode=boot-code-999',
          hash: '',
        },
        configurable: true,
        writable: true,
      });
      expect(isIncomingEmailOtpLink()).toBe(true);
      await bootstrapAppAuthAndRouter(root, { redirectWaitTimeoutMs: 1500 });
      await waitForRouterIdle();
      await flush(35);

      const bootModal = document.querySelector('[data-auth-modal="1"]');
      expect(bootModal).not.toBeNull();
      expect(bootModal?.querySelector('[data-em-otp-link-input]')).not.toBeNull();
      expect(bootModal?.querySelector('[data-auth-error-code]')?.textContent).toContain('auth/email-otp-needs-email');

      // (d) Direct service send & expired code error
      const invalidEmailRes = await sendEmailOtpSignInLink('khong-hop-le');
      expect(invalidEmailRes.ok).toBe(false);
      expect(invalidEmailRes.code).toBe('auth/invalid-email');

      setEmailOtpAuthDriverForTests({
        sendSignInLink: sendLinkSpy,
        isSignInLink: () => true,
        signInWithEmailLink: vi.fn(async () => {
          throw Object.assign(new Error('Firebase: Error (auth/expired-action-code).'), {
            code: 'auth/expired-action-code',
          });
        }),
      });
      const expiredRes = await completeEmailOtpSignInLink(
        'ipad.learner@example.com',
        'https://yubao.online/?mode=signIn&oobCode=expired',
      );
      expect(expiredRes.ok).toBe(false);
      expect(expiredRes.code).toBe('auth/expired-action-code');
      expect(expiredRes.error).toContain('Email OTP');
    } finally {
      cleanupBridge();
    }
  });

  it('4. CẤM tuyệt đối khuyên/bắt người dùng tắt bảo vệ Safari, tắt Duyệt riêng tư hay bật Cookie trong thông báo lỗi đăng nhập', () => {
    const codes = [
      'auth/redirect-storage-partitioned',
      'auth/missing-initial-state',
      'auth/web-storage-unsupported',
      'auth/popup-blocked',
      'auth/redirect-empty-result',
      'auth/operation-not-supported-in-this-environment',
      'auth/expired-action-code',
      'auth/invalid-action-code',
    ];
    const forbiddenAdviceRe =
      /bật Cookie|tắt Duyệt riêng tư|tắt bảo vệ|tắt chặn theo dõi|Prevent Cross-Site Tracking|tắt ITP|cho phép theo dõi/i;

    for (const code of codes) {
      const svcMsg = mapFirebaseError({ code });
      const modalRes = resolveAuthModalError(code, svcMsg, 'Đăng nhập chưa hoàn tất.');
      expect(svcMsg, `authService.mapFirebaseError(${code}) chứa lời khuyên tắt bảo vệ Safari`).not.toMatch(
        forbiddenAdviceRe,
      );
      expect(modalRes.messageVi, `AuthModal.resolveAuthModalError(${code}) chứa lời khuyên tắt bảo vệ Safari`).not.toMatch(
        forbiddenAdviceRe,
      );
    }

    const authServiceSrc = fs.readFileSync(path.resolve(REPO_ROOT, 'src/services/authService.ts'), 'utf8');
    const authModalSrc = fs.readFileSync(path.resolve(REPO_ROOT, 'src/components/AuthModal.ts'), 'utf8');
    expect(authServiceSrc).not.toMatch(forbiddenAdviceRe);
    expect(authModalSrc).not.toMatch(forbiddenAdviceRe);
  });
});
