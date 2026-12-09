// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI cho SPEC-YL-090 (Hộp xác nhận đăng xuất an toàn & đồng bộ trước khi xoá IDB):
 * 1. Bấm `[data-pr-logout]` trên `ProfileScreen` (người lớn) -> KHÔNG đăng xuất ngay mà mở `[data-signout-confirm-modal]`;
 *    bấm `[data-so-cancel]` giữ nguyên phiên đăng nhập.
 * 2. Hồ sơ trẻ em bấm `[data-pr-logout]` -> bắt buộc qua `ParentGateModal` trước (DT2-011).
 * 3. Nhánh mất mạng (`syncBeforeSignOut` trả `{ ok: false }`): KHÔNG gọi `performSignOut`, giữ modal mở,
 *    hiển thị `[data-so-unsynced-warn]` + `[data-so-export-json]` + `[data-so-retry]` + `[data-so-force]`.
 * 4. Nhánh sync thành công: gọi theo đúng thứ tự `['sync', 'signOut']`, đóng modal & hiện thông báo trấn an.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import {
  closeSignOutConfirmModal,
  openSignOutConfirmModal,
} from '../components/SignOutConfirmModal';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { getAuthState, setAuthUserForTests } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';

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

describe('SPEC-YL-090 (Tab B UI): Hộp xác nhận đăng xuất an toàn & chặn mất bài offline', () => {
  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    resetParentGateSession();
    closeParentGateModal();
    closeSignOutConfirmModal();
    setAuthUserForTests(null);
    document.body.innerHTML = '';
  });

  afterEach(() => {
    setAuthUserForTests(null);
    closeParentGateModal();
    closeSignOutConfirmModal();
    vi.restoreAllMocks();
  });

  it('1) ProfileScreen: bấm [data-pr-logout] mở [data-signout-confirm-modal], huỷ giữ nguyên phiên; hồ sơ trẻ qua ParentGate trước', async () => {
    setAuthUserForTests({ uid: 'u-so-1', displayName: 'Minh', email: 'minh@test.com', phoneNumber: null, photoURL: null, provider: 'email' });
    await saveSettings({ ageBand: 'adult', learnerName: 'Minh' });

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderProfileScreen(root);

    root.querySelector<HTMLButtonElement>('[data-pr-logout]')!.click();
    expect(document.querySelector('[data-signout-confirm-modal]')).toBeTruthy();
    expect(getAuthState().kind).toBe('signed-in');

    // Bấm Hủy -> đóng modal, giữ nguyên phiên đăng nhập
    document.querySelector<HTMLButtonElement>('[data-so-cancel]')!.click();
    expect(document.querySelector('[data-signout-confirm-modal]')).toBeNull();
    expect(getAuthState().kind).toBe('signed-in');
    cleanup();

    // Hồ sơ trẻ (7-11) -> qua ParentGateModal trước
    await saveSettings({ ageBand: '7-11', learnerName: 'Bé An' });
    const cleanKid = await renderProfileScreen(root);
    root.querySelector<HTMLButtonElement>('[data-pr-logout]')!.click();
    expect(document.querySelector('[data-parent-gate-modal]')).toBeTruthy();
    expect(document.querySelector('[data-signout-confirm-modal]')).toBeNull();
    closeParentGateModal();
    cleanKid();
  });

  it('2) Nhánh mất mạng (sync lỗi): DỪNG đăng xuất (0 gọi signOut), hiện [data-so-unsynced-warn] + nút tải JSON & cưỡng chế', async () => {
    const callOrder: string[] = [];
    const syncSpy = vi.fn(async () => {
      callOrder.push('sync-fail');
      return { ok: false, error: 'Mất kết nối mạng' };
    });
    const signOutSpy = vi.fn(async () => {
      callOrder.push('signOut');
    });
    const onSignedOut = vi.fn();

    openSignOutConfirmModal({
      syncBeforeSignOut: syncSpy,
      performSignOut: signOutSpy,
      onSignedOut,
    });

    document.querySelector<HTMLButtonElement>('[data-so-confirm]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(syncSpy).toHaveBeenCalledTimes(1);
    expect(signOutSpy).toHaveBeenCalledTimes(0);
    expect(onSignedOut).toHaveBeenCalledTimes(0);
    expect(document.querySelector('[data-so-unsynced-warn]')).toBeTruthy();
    expect(document.querySelector('[data-so-export-json]')).toBeTruthy();
    expect(document.querySelector('[data-so-retry]')).toBeTruthy();

    // Khi người dùng chủ động bấm "Vẫn đăng xuất" -> mới thực thi signOut
    document.querySelector<HTMLButtonElement>('[data-so-force]')!.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(onSignedOut).toHaveBeenCalledWith({ forcedWithoutSync: true });
    expect(document.querySelector('[data-signout-confirm-modal]')).toBeNull();
  });

  it('3) Nhánh có mạng (sync OK): gọi đúng thứ tự sync -> signOut và đóng modal sạch sẽ', async () => {
    const callOrder: string[] = [];
    const onSignedOut = vi.fn();

    openSignOutConfirmModal({
      syncBeforeSignOut: async () => {
        callOrder.push('sync');
        return { ok: true };
      },
      performSignOut: async () => {
        callOrder.push('signOut');
      },
      onSignedOut,
    });

    document.querySelector<HTMLButtonElement>('[data-so-confirm]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(callOrder).toEqual(['sync', 'signOut']);
    expect(onSignedOut).toHaveBeenCalledWith({ forcedWithoutSync: false });
    expect(document.querySelector('[data-signout-confirm-modal]')).toBeNull();
  });
});
