// @vitest-environment happy-dom
/**
 * Bộ kiểm thử DOM thật cho mặt Đăng nhập & Luồng quay về Google Redirect (Tab B):
 * 1. (a) Modal đăng nhập hiện ĐÚNG mã lỗi Firebase thật (`[data-auth-error-code]`) và thông báo đúng bản chất từng loại lỗi —
 *        tuyệt đối không nuốt lỗi cấu hình/tên miền/nội bộ/chưa map sang câu "Chưa kết nối được mạng".
 * 2. (b) Luồng quay về sau redirect Google qua `bootstrapAppAuthAndRouter(root)` (đúng luồng `src/main.ts` + `router.ts`):
 *    - Redirect thành công (kể cả khi Google bỏ `#hash` quay về root `""` hoặc `getRedirectResult` trả `null` nhưng `currentUser` đã có):
 *      vào thẳng `#/profile` ở trạng thái đã đăng nhập (hiện tên/email thật, không văng về `#/path` dạng Khách).
 *    - Redirect thất bại (vd. `auth/unauthorized-domain`, `auth/missing-initial-state`):
 *      router không xoá im lặng modal lỗi, không văng về trang chủ không báo gì — `AuthModal` giữ nguyên trên màn hình
 *      với đúng mã lỗi Firebase thật và lời giải thích đúng bản chất.
 * 3. `ProfileScreen` tự cập nhật tức thì khi `onAuthState` chuyển từ Khách sang Đã đăng nhập.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeAuthModal,
  openAuthModal,
  resolveAuthModalError,
} from '../components/AuthModal';
import { stopRouter, waitForRouterIdle } from '../router';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { bootstrapAppAuthAndRouter } from './appBootstrap';
import {
  clearLastGoogleRedirectOutcome,
  getAuthState,
  PENDING_GOOGLE_REDIRECT_KEY,
  setAuthUserForTests,
  setCloudTransportForTests,
  setGoogleAuthDriverForTests,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests, safeStorageSetItem } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

async function flush(ms = 30) {
  await new Promise((r) => setTimeout(r, ms));
}

describe('Mặt Đăng nhập (Tab B): Hiện đúng mã lỗi Firebase thật & luồng quay về Google Redirect', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    stopRouter();
    closeAuthModal();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    setGoogleAuthDriverForTests(null);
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
    root = document.getElementById('app') as HTMLElement;
    window.location.hash = '#/profile';
    // Desktop UA mặc định cho ca bấm nút Google popup
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36',
      configurable: true,
    });
  });

  afterEach(() => {
    stopRouter();
    closeAuthModal();
    setGoogleAuthDriverForTests(null);
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    clearLastGoogleRedirectOutcome();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. (a) Modal đăng nhập hiện ĐÚNG mã lỗi Firebase thật & thông báo đúng bản chất từng loại lỗi (không nuốt sang lỗi mạng)', async () => {
    const cases: Array<{ code: string; mustContain: string; mustNotMentionNetwork: boolean }> = [
      { code: 'auth/unauthorized-domain', mustContain: 'Tên miền', mustNotMentionNetwork: true },
      { code: 'auth/operation-not-allowed', mustContain: 'Phương thức đăng nhập', mustNotMentionNetwork: true },
      { code: 'auth/internal-error', mustContain: 'lỗi nội bộ', mustNotMentionNetwork: false },
      { code: 'auth/invalid-api-key', mustContain: 'Khóa cấu hình', mustNotMentionNetwork: true },
      { code: 'auth/configuration-not-found', mustContain: 'chưa được khởi tạo', mustNotMentionNetwork: true },
      { code: 'auth/custom-weird-code', mustContain: 'hệ thống xác thực', mustNotMentionNetwork: false },
      { code: 'auth/network-request-failed', mustContain: 'mạng Internet', mustNotMentionNetwork: false },
    ];

    for (const c of cases) {
      // Kiểm trực tiếp helper chuẩn hoá lỗi
      const resolved = resolveAuthModalError(
        c.code,
        c.code === 'auth/custom-weird-code' ? 'Tạm chưa kết nối được dịch vụ tài khoản lúc này.' : undefined,
        'Đăng nhập thất bại.',
      );
      expect(resolved.code).toBe(c.code);
      expect(resolved.messageVi).toContain(c.mustContain);
      if (c.mustNotMentionNetwork) {
        expect(resolved.messageVi.toLowerCase()).not.toContain('chưa kết nối được mạng');
      }

      // Kiểm DOM thật trên AuthModal khi bấm Google Sign-In gặp lỗi Firebase đó
      setGoogleAuthDriverForTests({
        signInWithPopup: vi.fn(async () => {
          throw Object.assign(new Error(`Firebase: Error (${c.code}).`), { code: c.code });
        }),
        signInWithRedirect: vi.fn(async () => {}),
        getRedirectResult: vi.fn(async () => null),
      });

      openAuthModal({ initialTab: 'google' });
      const cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
      cb.checked = true;
      cb.dispatchEvent(new Event('change'));
      document.querySelector<HTMLButtonElement>('[data-auth-google]')!.click();
      await flush(30);

      const statusBox = document.querySelector<HTMLElement>('[data-auth-status]');
      const codeEl = document.querySelector<HTMLElement>('[data-auth-error-code]');
      expect(statusBox).not.toBeNull();
      expect(statusBox?.getAttribute('data-auth-status-err')).toBe('1');
      expect(statusBox?.textContent).toContain(c.mustContain);
      expect(codeEl?.textContent).toContain(c.code);
      if (c.code !== 'auth/network-request-failed') {
        expect(statusBox?.textContent?.toLowerCase()).not.toContain('chưa kết nối được mạng');
      }
      closeAuthModal();
    }
  });

  it('2. (b) Redirect Google về thành công (dù mất #hash về root "") -> vào thẳng #/profile ở trạng thái đã đăng nhập', async () => {
    // Giả lập user vừa bấm Google từ #/profile, sau đó Google redirect quay về root "" (không có #hash)
    safeStorageSetItem(
      PENDING_GOOGLE_REDIRECT_KEY,
      JSON.stringify({ startedAt: Date.now(), returnHash: '#/profile', parentalConsentAccepted: false }),
      'test:pending-redirect-ok',
    );
    window.location.hash = '';

    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => ({
        user: {
          uid: 'uid-google-redirect-ok',
          displayName: 'Nguyễn Minh',
          email: 'minh.google@example.com',
          phoneNumber: null,
          photoURL: null,
          provider: 'google' as const,
        },
      })),
    });

    await bootstrapAppAuthAndRouter(root, { redirectWaitTimeoutMs: 2000 });
    await waitForRouterIdle();
    await flush(30);

    expect(getAuthState().kind).toBe('signed-in');
    expect(window.location.hash).toBe('#/profile');
    expect(root.textContent).toContain('Nguyễn Minh');
    expect(root.textContent).toContain('Đã kết nối qua Google');
    expect(root.textContent).not.toContain('Chế độ Khách');
    expect(document.querySelector('[data-auth-modal="1"]')).toBeNull();
  });

  it('2b. (b) Redirect Google trên Safari/Chrome mobile: getRedirectResult trả null nhưng currentUser đã hydrate -> vẫn vào #/profile đã đăng nhập', async () => {
    safeStorageSetItem(
      PENDING_GOOGLE_REDIRECT_KEY,
      JSON.stringify({ startedAt: Date.now(), returnHash: '#/profile', parentalConsentAccepted: false }),
      'test:pending-redirect-hydrate',
    );
    window.location.hash = '';

    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => null),
      getCurrentUser: vi.fn(async () => ({
        uid: 'uid-google-hydrated',
        displayName: 'Lê Hoàng',
        email: 'hoang.safari@example.com',
        phoneNumber: null,
        photoURL: null,
        provider: 'google' as const,
      })),
    });

    await bootstrapAppAuthAndRouter(root, { redirectWaitTimeoutMs: 2000 });
    await waitForRouterIdle();
    await flush(30);

    expect(getAuthState().kind).toBe('signed-in');
    expect(window.location.hash).toBe('#/profile');
    expect(root.textContent).toContain('Lê Hoàng');
    expect(root.textContent).toContain('Đã kết nối qua Google');
    expect(document.querySelector('[data-auth-modal="1"]')).toBeNull();
  });

  it('3. (b) Redirect Google về thất bại (auth/unauthorized-domain) -> router KHÔNG xoá modal lỗi & hiện đúng mã lỗi thật', async () => {
    safeStorageSetItem(
      PENDING_GOOGLE_REDIRECT_KEY,
      JSON.stringify({ startedAt: Date.now(), returnHash: '#/profile', parentalConsentAccepted: false }),
      'test:pending-redirect-fail',
    );
    window.location.hash = '';

    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(async () => {}),
      getRedirectResult: vi.fn(async () => {
        throw Object.assign(new Error('Firebase: Error (auth/unauthorized-domain).'), {
          code: 'auth/unauthorized-domain',
        });
      }),
    });

    await bootstrapAppAuthAndRouter(root, { redirectWaitTimeoutMs: 2000 });
    await waitForRouterIdle();
    await flush(30);

    // Giữ đúng trang xuất phát #/profile, không đẩy âm thầm về #/path không báo gì
    expect(window.location.hash).toBe('#/profile');
    expect(getAuthState().kind).toBe('guest');

    // Modal báo lỗi vẫn còn nguyên trên DOM sau khi router dựng xong màn hình
    const modal = document.querySelector<HTMLElement>('[data-auth-modal="1"][data-auth-redirect-error="1"]');
    expect(modal).not.toBeNull();
    const statusBox = modal?.querySelector<HTMLElement>('[data-auth-status]');
    const codeEl = modal?.querySelector<HTMLElement>('[data-auth-error-code]');
    expect(statusBox?.textContent).toContain('Tên miền');
    expect(statusBox?.textContent?.toLowerCase()).not.toContain('chưa kết nối được mạng');
    expect(codeEl?.textContent).toContain('auth/unauthorized-domain');
  });

  it('4. (b) ProfileScreen tự cập nhật tức thì từ Khách sang Đã đăng nhập khi onAuthState phát muộn', async () => {
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      expect(root.textContent).toContain('Chế độ Khách');
      setAuthUserForTests({
        uid: 'uid-late-hydrate',
        displayName: 'Trần Lan',
        email: 'lan.hydrate@example.com',
        phoneNumber: null,
        photoURL: null,
        provider: 'google',
      });
      await flush(20);
      expect(root.textContent).toContain('Trần Lan');
      expect(root.textContent).toContain('Đã kết nối qua Google');
      expect(root.textContent).not.toContain('Chế độ Khách');
    } finally {
      cleanup();
    }
  });
});
