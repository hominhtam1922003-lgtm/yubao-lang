// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderProfileScreen } from '../screens/ProfileScreen';
import {
  getAuthState,
  setAuthUserForTests,
  setPasswordActionDriverForTests,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';

describe('ProfileScreen — Đặt mật khẩu cho tài khoản Google & Đổi mật khẩu', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllDbStores();
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    setPasswordActionDriverForTests(null);
    setAuthUserForTests(null);
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Tài khoản Google chưa có mật khẩu hiển thị nút "Đặt mật khẩu", liên kết xong chuyển sang "Đổi mật khẩu"', async () => {
    const linkMock = vi.fn(async () => {});
    const updateMock = vi.fn(async () => {});
    setPasswordActionDriverForTests({ linkPassword: linkMock, updatePassword: updateMock });
    setAuthUserForTests({
      uid: 'google-u1',
      displayName: 'Loi Thanh',
      email: 'hominhtam19021991@gmail.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'google',
      providerIds: ['google.com'],
      hasPasswordProvider: false,
    });

    const root = document.getElementById('app')!;
    const cleanup = await renderProfileScreen(root);
    try {
      const toggleBtn = root.querySelector<HTMLButtonElement>('[data-pr-password-toggle]');
      expect(toggleBtn?.textContent?.trim()).toBe('Đặt mật khẩu');
      toggleBtn!.click();

      const form = root.querySelector<HTMLFormElement>('[data-pr-password-form]');
      expect(form).not.toBeNull();
      expect(root.querySelector('[data-pr-pw-current]')).toBeNull();

      // Mismatch validation
      root.querySelector<HTMLInputElement>('[data-pr-pw-new]')!.value = 'Secret123';
      root.querySelector<HTMLInputElement>('[data-pr-pw-confirm]')!.value = 'Secret999';
      form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      expect(root.querySelector('[data-pr-pw-msg]')?.textContent).toContain('chưa khớp');
      expect(linkMock).not.toHaveBeenCalled();

      // Matching valid password -> links password credential
      root.querySelector<HTMLInputElement>('[data-pr-pw-new]')!.value = 'Secret123';
      root.querySelector<HTMLInputElement>('[data-pr-pw-confirm]')!.value = 'Secret123';
      root.querySelector<HTMLFormElement>('[data-pr-password-form]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
      await new Promise((r) => setTimeout(r, 25));

      expect(linkMock).toHaveBeenCalledWith('hominhtam19021991@gmail.com', 'Secret123');
      expect(updateMock).not.toHaveBeenCalled();
      const auth = getAuthState();
      expect(auth.kind === 'signed-in' && auth.user.hasPasswordProvider).toBe(true);
      expect(root.querySelector('[data-pr-password-toggle]')?.textContent?.trim()).toBe('Đổi mật khẩu');
    } finally {
      cleanup();
    }
  });

  it('2. Tài khoản đã có mật khẩu hiển thị nút "Đổi mật khẩu" kèm ô mật khẩu hiện tại', async () => {
    const linkMock = vi.fn(async () => {});
    const updateMock = vi.fn(async () => {});
    setPasswordActionDriverForTests({ linkPassword: linkMock, updatePassword: updateMock });
    setAuthUserForTests({
      uid: 'pw-u1',
      displayName: 'Minh Tam',
      email: 'hominhtam19021991@gmail.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'google',
      providerIds: ['google.com', 'password'],
      hasPasswordProvider: true,
    });

    const root = document.getElementById('app')!;
    const cleanup = await renderProfileScreen(root);
    try {
      const toggleBtn = root.querySelector<HTMLButtonElement>('[data-pr-password-toggle]');
      expect(toggleBtn?.textContent?.trim()).toBe('Đổi mật khẩu');
      toggleBtn!.click();

      expect(root.querySelector('[data-pr-pw-current]')).not.toBeNull();
      root.querySelector<HTMLInputElement>('[data-pr-pw-current]')!.value = 'OldPass123';
      root.querySelector<HTMLInputElement>('[data-pr-pw-new]')!.value = 'NewPass456';
      root.querySelector<HTMLInputElement>('[data-pr-pw-confirm]')!.value = 'NewPass456';
      root.querySelector<HTMLFormElement>('[data-pr-password-form]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
      await new Promise((r) => setTimeout(r, 25));

      expect(updateMock).toHaveBeenCalledWith('hominhtam19021991@gmail.com', 'NewPass456', 'OldPass123');
      expect(linkMock).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });
});
