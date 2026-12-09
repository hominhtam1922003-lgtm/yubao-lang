// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI cho SPEC-YL-096 (`DeleteAccountModal` + `ForParentsScreen` + `ProfileScreen`):
 * 1. Tách bạch nút "Xoá vĩnh viễn tài khoản" chỉ hiện khi đã đăng nhập (`signed-in`), ẩn ở chế độ Khách.
 * 2. Chống xoá nhầm tầng 1: bấm nút xoá tài khoản mở `ParentGateModal` trước — `DeleteAccountModal` CHƯA mở khi chưa qua cổng.
 * 3. Chống xoá nhầm tầng 2: trong `DeleteAccountModal`, ô `[data-del-confirm-input]` rỗng hoặc gõ `"abc"`
 *    -> `[data-del-confirm-submit]` ở trạng thái `disabled === true`; gõ `"XOA"` (hoặc `"xoá"`) -> `disabled === false`.
 * 4. Xử lý `requires-recent-login`: giữ modal mở, hiện cảnh báo + nút `[data-del-reauth]` mở `AuthModal` để xác thực lại.
 * 5. Khi `executeDelete` thành công (`ok: true`): đóng modal & gọi callback `onDeleted`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeDeleteAccountModal,
  isValidDeleteConfirmText,
  openDeleteAccountModal,
} from '../components/DeleteAccountModal';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { setAuthUserForTests } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';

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

describe('SPEC-YL-096 (Tab B UI): DeleteAccountModal chống xoá nhầm 2 tầng & luồng requires-recent-login', () => {
  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    resetParentGateSession();
    setAuthUserForTests(null);
    closeDeleteAccountModal();
    closeParentGateModal();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    setAuthUserForTests(null);
    closeDeleteAccountModal();
    closeParentGateModal();
    vi.restoreAllMocks();
  });

  it('1) Chỉ hiện nút "Xoá vĩnh viễn tài khoản" khi đã đăng nhập và bắt buộc đi qua ParentGateModal trước', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Chế độ Khách: KHÔNG hiện nút xoá tài khoản (chỉ có nút xoá tiến độ cục bộ)
    const cleanupGuest = await renderForParentsScreen(root);
    expect(root.querySelector('[data-fp-delete-account]')).toBeNull();
    expect(root.querySelector('[data-fp-delete-all]')).toBeTruthy();
    cleanupGuest();

    // Đã đăng nhập: hiện nút xoá vĩnh viễn tài khoản ở cả ForParentsScreen và ProfileScreen
    setAuthUserForTests({
      uid: 'uid-parent-96',
      displayName: 'Phụ Huynh An',
      email: 'parent@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const cleanupFp = await renderForParentsScreen(root);
    const fpBtn = root.querySelector<HTMLButtonElement>('[data-fp-delete-account]');
    expect(fpBtn).toBeTruthy();

    // Bấm nút khi chưa qua Cổng phụ huynh -> mở ParentGateModal, TUYỆT ĐỐI chưa mở DeleteAccountModal
    fpBtn!.click();
    expect(document.querySelector('[data-parent-gate-modal]')).toBeTruthy();
    expect(document.querySelector('[data-delete-account-modal]')).toBeNull();
    closeParentGateModal();
    cleanupFp();

    // Kiểm tra ProfileScreen cũng hiển thị nút [data-pr-delete-account] và chặn qua ParentGateModal
    const cleanupPr = await renderProfileScreen(root);
    const prBtn = root.querySelector<HTMLButtonElement>('[data-pr-delete-account]');
    expect(prBtn).toBeTruthy();
    prBtn!.click();
    expect(document.querySelector('[data-parent-gate-modal]')).toBeTruthy();
    expect(document.querySelector('[data-delete-account-modal]')).toBeNull();
    closeParentGateModal();
    cleanupPr();
  });

  it('2) DeleteAccountModal khoá nút đỏ khi ô [data-del-confirm-input] rỗng hoặc sai; mở khoá khi gõ đúng XOA / XOÁ', () => {
    expect(isValidDeleteConfirmText('')).toBe(false);
    expect(isValidDeleteConfirmText('abc')).toBe(false);
    expect(isValidDeleteConfirmText('xoa')).toBe(true);
    expect(isValidDeleteConfirmText('XOÁ')).toBe(true);
    expect(isValidDeleteConfirmText('  XOA  ')).toBe(true);

    openDeleteAccountModal({
      accountLabel: 'parent@example.com',
      executeDelete: vi.fn(),
    });

    const modal = document.querySelector('[data-delete-account-modal]');
    expect(modal).toBeTruthy();

    const input = modal!.querySelector<HTMLInputElement>('[data-del-confirm-input]')!;
    const submitBtn = modal!.querySelector<HTMLButtonElement>('[data-del-confirm-submit]')!;

    // Ban đầu rỗng -> disabled
    expect(submitBtn.disabled).toBe(true);

    // Gõ sai "abc" -> vẫn disabled
    input.value = 'abc';
    input.dispatchEvent(new Event('input'));
    expect(submitBtn.disabled).toBe(true);

    // Gõ đúng "XOA" -> mở khoá (disabled === false)
    input.value = 'XOA';
    input.dispatchEvent(new Event('input'));
    expect(submitBtn.disabled).toBe(false);
  });

  it('3) Xử lý requires-recent-login (giữ modal + hiện nút [data-del-reauth]) và đóng sạch khi xoá thành công', async () => {
    const execMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false as const,
        code: 'requires-recent-login' as const,
        error: 'Vì lý do bảo mật, bạn cần đăng nhập lại một lần nữa để xác nhận xoá vĩnh viễn tài khoản.',
        dataAlreadyCleared: true,
      })
      .mockResolvedValueOnce({
        ok: true as const,
        deletedUid: 'uid-parent-96',
        cloudDocDeleted: true as const,
        authUserDeleted: true as const,
        purgedLocalKeysCount: 4,
      });

    const onDeletedSpy = vi.fn();

    openDeleteAccountModal({
      accountLabel: 'parent@example.com',
      executeDelete: execMock,
      onDeleted: onDeletedSpy,
    });

    const modal = document.querySelector('[data-delete-account-modal]')!;
    const input = modal.querySelector<HTMLInputElement>('[data-del-confirm-input]')!;
    input.value = 'XOA';
    input.dispatchEvent(new Event('input'));

    modal.querySelector<HTMLButtonElement>('[data-del-confirm-submit]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    // Lần 1 gặp requires-recent-login -> modal VẪN MỞ, hiện thông báo lỗi + nút [data-del-reauth], onDeleted = 0 lần
    expect(document.querySelector('[data-delete-account-modal]')).toBeTruthy();
    expect(document.querySelector('[data-del-reauth]')).toBeTruthy();
    expect(document.querySelector('[data-del-status]')?.textContent).toContain('đăng nhập lại');
    expect(onDeletedSpy).toHaveBeenCalledTimes(0);

    // Lần 2 bấm lại sau khi xác thực lại -> thành công, đóng modal & gọi onDeleted
    document.querySelector<HTMLButtonElement>('[data-del-confirm-submit]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(document.querySelector('[data-delete-account-modal]')).toBeNull();
    expect(onDeletedSpy).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledTimes(2);
  });
});
