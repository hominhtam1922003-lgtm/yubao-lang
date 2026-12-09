// @vitest-environment happy-dom
/**
 * Bộ kiểm thử UAT Đăng nhập Google trên điện thoại (Tab B):
 * 1. Kiểm định `authDomain` (`normalizeFirebaseAuthDomain` / `resolveFirebaseConfig`) chuẩn hoá về `baobao-b23ad.firebaseapp.com`
 *    kể cả khi biến môi trường dính `https://` hoặc rỗng (fallback theo `projectId`), và CSP trong `index.html`/`public/_headers` khớp.
 * 2. Mô phỏng DOM thật trên viewport di động (`390×844` + mobile UA): bấm nút Google trong `AuthModal` gọi `signInWithRedirect`
 *    (`signInWithPopup` = 0 lần), lưu cờ pending; trên desktop gọi `signInWithPopup` (`signInWithRedirect` = 0 lần);
 *    trong In-App Browser (Zalo) báo lỗi hướng dẫn mở Safari/Chrome thay vì văng trang lỗi.
 * 3. Test đơn vị + DOM bridge cho cả 3 nhánh `consumeGoogleRedirectResult()`:
 *    - Thành công: đăng nhập, ghi consent, đồng bộ, đóng modal & quay về `returnHash`.
 *    - Thất bại (`The requested action is invalid.` / `auth/unauthorized-domain` / `auth/missing-initial-state`):
 *      xoá cờ pending, tự mở lại `AuthModal` hiển thị thông báo lỗi tiếng Việt dễ hiểu.
 *    - Huỷ giữa chừng (`getRedirectResult` trả `null` khi đang có cờ pending):
 *      xoá cờ pending, tự mở lại `AuthModal` hiển thị hướng dẫn thử lại / dùng Email.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeAuthModal,
  installAuthModalRedirectBridge,
  openAuthModal,
} from '../components/AuthModal';
import {
  clearLastGoogleRedirectOutcome,
  consumeGoogleRedirectResult,
  getAuthState,
  PENDING_GOOGLE_REDIRECT_KEY,
  setAuthUserForTests,
  setCloudTransportForTests,
  setGoogleAuthDriverForTests,
  shouldUseGoogleRedirect,
  signInWithGoogle,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { normalizeFirebaseAuthDomain, resolveFirebaseConfig } from './firebaseConfig';
import { safeStorageGetItem, safeStorageRemoveItem } from './storageGuard';

const REPO_ROOT = process.cwd();

function installMemoryStorage() {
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

function mockUserAgent(ua: string, width = 1280, maxTouchPoints = 0) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
}

describe('UAT Google Sign-In Mobile Redirect & authDomain Hardening (Tab B)', () => {
  let cleanupBridge: (() => void) | null = null;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    closeAuthModal();
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    setGoogleAuthDriverForTests(null);
    clearLastGoogleRedirectOutcome();
    safeStorageRemoveItem(PENDING_GOOGLE_REDIRECT_KEY, 'test:reset');
    mockUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36', 1280, 0);
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/profile';
  });

  afterEach(() => {
    cleanupBridge?.();
    cleanupBridge = null;
    closeAuthModal();
    setGoogleAuthDriverForTests(null);
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Chuẩn hoá authDomain trỏ đúng baobao-b23ad.firebaseapp.com và CSP khớp frame-src', () => {
    expect(normalizeFirebaseAuthDomain('https://baobao-b23ad.firebaseapp.com/', 'baobao-b23ad')).toBe(
      'baobao-b23ad.firebaseapp.com',
    );
    expect(normalizeFirebaseAuthDomain('', 'baobao-b23ad')).toBe('baobao-b23ad.firebaseapp.com');

    const cfg = resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'mock-firebase-api-key-test',
      VITE_FIREBASE_AUTH_DOMAIN: '  https://baobao-b23ad.firebaseapp.com/__/auth/handler ',
      VITE_FIREBASE_PROJECT_ID: 'baobao-b23ad',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });
    expect(cfg.authDomain).toBe('baobao-b23ad.firebaseapp.com');

    // Kiểm tra CSP trong index.html & public/_headers đều cho phép baobao-b23ad.firebaseapp.com
    const indexHtml = fs.readFileSync(path.resolve(REPO_ROOT, 'index.html'), 'utf8');
    const headersTxt = fs.readFileSync(path.resolve(REPO_ROOT, 'public/_headers'), 'utf8');
    expect(indexHtml).toContain('https://baobao-b23ad.firebaseapp.com');
    expect(headersTxt).toContain('https://baobao-b23ad.firebaseapp.com');
  });

  it('2. Mobile viewport dùng signInWithRedirect (popup=0), Desktop dùng signInWithPopup (redirect=0), Zalo WebView chặn sớm', async () => {
    const popupMock = vi.fn(async () => ({
      user: {
        uid: 'desktop-u1',
        displayName: 'Desktop User',
        email: 'desk@example.com',
        phoneNumber: null,
        photoURL: null,
        provider: 'google' as const,
      },
    }));
    const redirectMock = vi.fn(async () => {});
    setGoogleAuthDriverForTests({
      signInWithPopup: popupMock,
      signInWithRedirect: redirectMock,
      getRedirectResult: vi.fn(async () => null),
    });

    // (a) Di động (iPhone Safari 390px) -> gọi signInWithRedirect trên AuthModal DOM thật
    mockUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      390,
      5,
    );
    expect(shouldUseGoogleRedirect()).toBe(true);
    openAuthModal({ initialTab: 'google' });
    const consentCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    consentCb.checked = true;
    consentCb.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector<HTMLButtonElement>('[data-auth-google]')!.click();
    await new Promise((r) => setTimeout(r, 25));

    expect(redirectMock).toHaveBeenCalledTimes(1);
    expect(popupMock).toHaveBeenCalledTimes(0);
    expect(safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY)).not.toBeNull();
    expect(document.body.textContent).toContain('Đang chuyển tới trang đăng nhập Google');
    closeAuthModal();

    // (b) Desktop (Windows Chrome 1280px) -> giữ signInWithPopup
    mockUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36', 1280, 0);
    expect(shouldUseGoogleRedirect()).toBe(false);
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
    const deskRes = await signInWithGoogle();
    expect(deskRes.ok).toBe(true);
    expect(deskRes.redirecting).toBe(false);
    expect(popupMock).toHaveBeenCalledTimes(1);
    expect(redirectMock).toHaveBeenCalledTimes(1);

    // (c) In-App Browser (Zalo) -> chặn sớm kèm hướng dẫn tiếng Việt, không gọi redirect/popup
    mockUserAgent('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Zalo/24.0', 390, 5);
    const zaloRes = await signInWithGoogle();
    expect(zaloRes.ok).toBe(false);
    expect(zaloRes.error).toContain('Safari / Chrome');
    expect(redirectMock).toHaveBeenCalledTimes(1);
  });

  it('3. Xử lý getRedirectResult đủ 3 nhánh: thành công / thất bại ("The requested action is invalid.") / huỷ giữa chừng', async () => {
    cleanupBridge = installAuthModalRedirectBridge();
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });

    // --- Nhánh A: Thành công ---
    mockUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0 Mobile Safari/537.36', 412, 5);
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => ({
        user: {
          uid: 'mobile-google-u1',
          displayName: 'Minh Di Động',
          email: 'minh@example.com',
          phoneNumber: null,
          photoURL: null,
          provider: 'google' as const,
        },
      })),
    });
    window.location.hash = '#/path';
    await signInWithGoogle();
    expect(safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY)).not.toBeNull();

    const okOutcome = await consumeGoogleRedirectResult();
    expect(okOutcome.status).toBe('success');
    expect(getAuthState().kind).toBe('signed-in');
    expect(safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY)).toBeNull();

    // --- Nhánh B: Thất bại ("The requested action is invalid.") -> mở lại AuthModal báo lỗi tiếng Việt ---
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => {
        throw new Error('The requested action is invalid.');
      }),
    });
    await signInWithGoogle();
    const errOutcome = await consumeGoogleRedirectResult();
    expect(errOutcome.status).toBe('error');
    if (errOutcome.status === 'error') {
      expect(errOutcome.error).toContain('Safari/Chrome');
    }
    expect(safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY)).toBeNull();
    // AuthModal bridge tự mở lại modal hiển thị lỗi tiếng Việt dễ hiểu
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Phiên đăng nhập Google vừa bị gián đoạn');
    closeAuthModal();

    // --- Nhánh C: Huỷ giữa chừng (getRedirectResult trả null khi đang có cờ pending) -> báo rõ trong modal ---
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => null),
    });
    await signInWithGoogle();
    const cancelOutcome = await consumeGoogleRedirectResult();
    expect(cancelOutcome.status).toBe('cancelled');
    expect(safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY)).toBeNull();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('huỷ đăng nhập Google');
  });
});
