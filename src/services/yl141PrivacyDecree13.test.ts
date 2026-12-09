// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-141 (Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân):
 * 1. Route `#/privacy` công khai 100% ở chế độ Khách ngay cả khi `onboardingDone === false`, đủ 6/6 mục bắt buộc + phiên bản `2026-12-v1`.
 * 2. Hộp kiểm đồng ý trong `AuthModal` KHÔNG tick sẵn trên cả 3 tab (Google / SMS / Email), khoá cứng nút & chặn 0 lời gọi Firebase Auth khi chưa tick; sau khi tick và đăng nhập thành công sẽ ghi bằng chứng đồng ý (`policyVersion`, `consentedAt`).
 * 3. Vòng đời bản thu giọng nói `purgeAllRecordedBuffers()` + `getRecordedBufferCacheSizeForTests() === 0` + gọi từ cleanup unmount của `DuoLessonScreen`/`LangLessonScreen`.
 * 4. Đủ liên kết `href="#/privacy"` trong `AuthModal`, `ForParentsScreen`, `ProfileScreen`, `OnboardingScreen`.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  signInWithGoogle: vi.fn().mockResolvedValue({ ok: true }),
  sendPhoneSmsOtp: vi.fn().mockResolvedValue({ ok: true, phoneE164: '+84912345678' }),
  verifyPhoneSmsOtp: vi.fn().mockResolvedValue({ ok: true }),
  signUpWithEmail: vi.fn().mockResolvedValue({ ok: true }),
  signInWithEmail: vi.fn().mockResolvedValue({ ok: true }),
  sendPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
  resetPhoneRecaptcha: vi.fn(),
  getAuthState: vi.fn().mockReturnValue({ kind: 'guest' }),
  onAuthState: vi.fn(() => () => {}),
  isGuestMode: vi.fn().mockReturnValue(true),
  exportFullBackup: vi.fn().mockResolvedValue({}),
  resetAllProgressAndCloud: vi.fn().mockResolvedValue({ ok: true }),
  triggerBackgroundSync: vi.fn().mockResolvedValue(undefined),
  syncCloudProgress: vi.fn().mockResolvedValue({ ok: true }),
  signOutAccount: vi.fn().mockResolvedValue(undefined),
  onAccountScopeChange: vi.fn(() => () => {}),
}));

vi.mock('./authService', () => authMocks);

import { closeAuthModal, openAuthModal } from '../components/AuthModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { resetDbHandle } from './db';
import {
  clearPrivacyConsentForTests,
  CURRENT_PRIVACY_POLICY_VERSION,
  getLatestPrivacyConsent,
  hasRecordedPrivacyConsent,
} from './privacyConsent';
import {
  getRecordedBufferCacheSizeForTests,
  purgeAllRecordedBuffers,
  registerRecordedBufferForTests,
} from './recorder';
import { ensureSettings, saveSettings } from './srsEngine';

const REPO_ROOT = path.resolve(process.cwd());

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    setItem(k: string, v: string) {
      store.set(String(k), String(v));
    },
    removeItem(k: string) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(window, 'localStorage', { value: mockStorage, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
}

describe('YL-141: Tuân thủ kỹ thuật Nghị định 13/2023/NĐ-CP', () => {
  beforeEach(async () => {
    installMemoryStorage();
    clearPrivacyConsentForTests();
    closeAuthModal();
    stopRouter();
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
    vi.clearAllMocks();
    authMocks.getAuthState.mockReturnValue({ kind: 'guest' });
    authMocks.signInWithGoogle.mockResolvedValue({ ok: true });
    authMocks.sendPhoneSmsOtp.mockResolvedValue({ ok: true, phoneE164: '+84912345678' });
    authMocks.signUpWithEmail.mockResolvedValue({ ok: true });
    authMocks.signInWithEmail.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    closeAuthModal();
    stopRouter();
    purgeAllRecordedBuffers();
  });

  it('1. Route #/privacy công khai 100% khi onboardingDone=false & Guest, đủ 6/6 mục bắt buộc + phiên bản 2026-12-v1', async () => {
    await saveSettings({ onboardingDone: false, onboardingVersion: 0 });
    const root = document.getElementById('app')!;
    window.location.hash = '#/privacy';

    await startRouter(root);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/privacy');
    expect(root.querySelector('[data-privacy-screen]')).not.toBeNull();
    expect(root.querySelector('[data-ob-screen]')).toBeNull();

    const requiredSections = [
      'controller',
      'collected-data',
      'voice-lifecycle',
      'cross-border',
      'children',
      'rights',
    ];
    for (const sec of requiredSections) {
      expect(root.querySelector(`[data-privacy-sec="${sec}"]`)).not.toBeNull();
    }

    const txt = root.textContent ?? '';
    expect(txt).toContain(CURRENT_PRIVACY_POLICY_VERSION);
    expect(txt).toContain('Google Firebase');
    expect(txt).toContain('Apple');
    expect(txt).toContain('Google');
    expect(root.querySelector('a[href="#/for-parents"]')).not.toBeNull();
    expect(root.querySelector('a[href="#/profile"]')).not.toBeNull();
  });

  it('2. AuthModal: checkbox đồng ý KHÔNG tick sẵn trên cả 3 tab, chặn 0 lời gọi Firebase khi chưa tick, lưu bằng chứng khi đăng nhập thành công', async () => {
    // Tab Google
    openAuthModal({ initialTab: 'google' });
    let cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    expect(cb).not.toBeNull();
    expect(cb.checked).toBe(false);
    expect(document.querySelector('a[href="#/privacy"][data-auth-privacy-link]')).not.toBeNull();

    const googleBtn = document.querySelector<HTMLButtonElement>('[data-auth-google]')!;
    expect(googleBtn.disabled).toBe(true);
    // Cưỡng bức bỏ disabled và click để kiểm tra hard-guard trong handler
    googleBtn.disabled = false;
    googleBtn.click();
    expect(authMocks.signInWithGoogle).toHaveBeenCalledTimes(0);

    // Chuyển tab Phone
    document.querySelector<HTMLButtonElement>('[data-auth-tab="phone"]')!.click();
    cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    expect(cb.checked).toBe(false);
    const smsBtn = document.querySelector<HTMLButtonElement>('[data-send-sms]')!;
    expect(smsBtn.disabled).toBe(true);
    smsBtn.disabled = false;
    smsBtn.click();
    expect(authMocks.sendPhoneSmsOtp).toHaveBeenCalledTimes(0);

    // Chuyển tab Email
    document.querySelector<HTMLButtonElement>('[data-auth-tab="email"]')!.click();
    cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    expect(cb.checked).toBe(false);
    const emBtn = document.querySelector<HTMLButtonElement>('[data-em-submit]')!;
    expect(emBtn.disabled).toBe(true);
    emBtn.disabled = false;
    emBtn.click();
    expect(authMocks.signUpWithEmail).toHaveBeenCalledTimes(0);
    expect(authMocks.signInWithEmail).toHaveBeenCalledTimes(0);

    // Tick chọn đồng ý -> mở khoá nút & đăng nhập Google ghi bằng chứng đồng ý
    document.querySelector<HTMLButtonElement>('[data-auth-tab="google"]')!.click();
    cb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));

    const unlockedGoogleBtn = document.querySelector<HTMLButtonElement>('[data-auth-google]')!;
    expect(unlockedGoogleBtn.disabled).toBe(false);
    unlockedGoogleBtn.click();

    await new Promise((r) => setTimeout(r, 15));
    expect(authMocks.signInWithGoogle).toHaveBeenCalledTimes(1);

    const saved = getLatestPrivacyConsent();
    expect(saved).not.toBeNull();
    expect(saved?.policyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(saved?.channel).toBe('google');
    expect(saved?.consentedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(hasRecordedPrivacyConsent()).toBe(true);

    // Xác nhận bằng chứng đồng ý cũng đã ghi bền vào SettingsRecord (IndexedDB / đồng bộ cloud)
    const persistedSettings = await ensureSettings();
    expect(persistedSettings.privacyPolicyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(persistedSettings.privacyConsentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    // Kiểm chứng thêm luồng Email signup sau khi tick -> ghi privacyPolicyVersion & privacyConsentAt vào SettingsRecord
    clearPrivacyConsentForTests();
    await saveSettings({ privacyPolicyVersion: '', privacyConsentAt: '' });
    openAuthModal({ initialTab: 'email', initialEmailMode: 'signup' });
    const emCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    emCb.checked = true;
    emCb.dispatchEvent(new Event('change'));
    document.querySelector<HTMLInputElement>('[data-em-email]')!.value = 'test-nd13@example.com';
    document.querySelector<HTMLInputElement>('[data-em-pass]')!.value = 'Yubao2026!';
    document.querySelector<HTMLButtonElement>('[data-em-submit]')!.click();
    await new Promise((r) => setTimeout(r, 25));
    expect(authMocks.signUpWithEmail).toHaveBeenCalledTimes(1);
    const emSettings = await ensureSettings();
    expect(emSettings.privacyPolicyVersion).toBe(CURRENT_PRIVACY_POLICY_VERSION);
    expect(emSettings.privacyConsentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('3. Vòng đời bản thu giọng (D-13 / YL-135): purgeAllRecordedBuffers() xoá sạch RAM & gọi revokeObjectURL; màn học gọi trong unmount cleanup', () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    purgeAllRecordedBuffers();
    revokeSpy.mockClear();

    registerRecordedBufferForTests('blob:yl141-sample-1', null);
    // Thêm bản thu thứ 2 sẽ tự thu hồi bản thu 1 theo bất biến tối đa 1 bản thu sống; tổng revoke khi purge đủ 2 lần
    registerRecordedBufferForTests('blob:yl141-sample-2', null);
    expect(getRecordedBufferCacheSizeForTests()).toBe(1);

    purgeAllRecordedBuffers();
    expect(getRecordedBufferCacheSizeForTests()).toBe(0);
    expect(revokeSpy).toHaveBeenCalledTimes(2);
    revokeSpy.mockRestore();

    // Kiểm tĩnh: DuoLessonScreen & LangLessonScreen đều gọi purgeAllRecordedBuffers() trong cleanup unmount
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', 'DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', 'LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('purgeAllRecordedBuffers();');
    expect(langSrc).toContain('purgeAllRecordedBuffers();');
  });

  it('4. Tồn tại link href="#/privacy" trong DOM của AuthModal, OnboardingScreen, ForParentsScreen và ProfileScreen', async () => {
    const root = document.getElementById('app')!;

    // AuthModal
    openAuthModal({ initialTab: 'google' });
    expect(document.querySelector('a[href="#/privacy"]')).not.toBeNull();
    closeAuthModal();

    // OnboardingScreen
    await saveSettings({ onboardingDone: false });
    const cleanOb = await renderOnboardingScreen(root);
    expect(root.querySelector('a[href="#/privacy"]')).not.toBeNull();
    cleanOb();

    // ForParentsScreen
    await saveSettings({ onboardingDone: true, ageBand: '7-11' });
    const cleanFp = await renderForParentsScreen(root);
    expect(root.querySelector('a[href="#/privacy"]')).not.toBeNull();
    cleanFp();

    // ProfileScreen
    const cleanPr = await renderProfileScreen(root);
    expect(root.querySelector('a[href="#/privacy"]')).not.toBeNull();
    cleanPr();

    // Trang tĩnh public/privacy/index.html (CHECKLIST-NOP-STORE A3 & A6) + sạch metadata C2/C3
    const staticPrivacy = fs.readFileSync(path.join(REPO_ROOT, 'public', 'privacy', 'index.html'), 'utf8');
    expect(staticPrivacy).toContain(CURRENT_PRIVACY_POLICY_VERSION);
    expect(staticPrivacy).toContain('COPPA');
    expect(staticPrivacy).toContain('backup_v3');
    expect(staticPrivacy).toContain('Account &amp; Data Deletion');

    const manifest = fs.readFileSync(path.join(REPO_ROOT, 'public', 'manifest.webmanifest'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    expect(manifest).not.toMatch(/duolingo/i);
    expect(indexHtml).not.toMatch(/duolingo/i);
    expect(indexHtml).not.toContain('HSK 1–4');
  });
});
