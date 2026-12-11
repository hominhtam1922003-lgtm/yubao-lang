// @vitest-environment happy-dom
/**
 * Cổng khoá gỡ bỏ hoàn toàn đăng nhập SMS (User chốt không lên Firebase Blaze — giữ 3 đường:
 * Google + Email/mật khẩu + OTP email Worker `yubao-otp`):
 * 1. `authService` không còn export bất kỳ hàm/driver SMS Phone Auth nào (`sendPhoneSmsOtp`,
 *    `verifyPhoneSmsOtp`, `resetPhoneRecaptcha`, `setPhoneAuthDriverForTests`, `normalizeVietnamPhoneE164`)
 *    và vẫn giữ nguyên các đường Google / Email / Password Reset + `TURNSTILE_VERIFY_ENDPOINT` (`yubao-otp`).
 * 2. DOM thật `AuthModal` & `ProfileScreen`: 0 tab/nút SMS, 0 ô nhập SĐT/OTP SMS, 0 hộp reCAPTCHA;
 *    2 tab giao diện Google & Email hoạt động sạch.
 * 3. Quét tĩnh toàn bộ màn hình UI & `authService.ts`: 0 chữ hiển thị mời đăng nhập bằng SMS / số điện thoại.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeAuthModal, openAuthModal } from '../components/AuthModal';
import { renderProfileScreen } from '../screens/ProfileScreen';
import * as authService from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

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

describe('Gỡ bỏ hoàn toàn đăng nhập SMS (giữ Google + Email/mật khẩu + OTP email yubao-otp)', () => {
  beforeEach(async () => {
    closeAuthModal();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    authService.setAuthUserForTests(null);
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    closeAuthModal();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. authService không còn export SMS/Phone Auth nào và vẫn giữ đủ Google + Email + Worker yubao-otp', () => {
    const mod = authService as Record<string, unknown>;
    expect(mod.sendPhoneSmsOtp).toBeUndefined();
    expect(mod.verifyPhoneSmsOtp).toBeUndefined();
    expect(mod.resetPhoneRecaptcha).toBeUndefined();
    expect(mod.setPhoneAuthDriverForTests).toBeUndefined();
    expect(mod.normalizeVietnamPhoneE164).toBeUndefined();

    // Giữ nguyên các đường Google / Email / Password Reset + Worker yubao-otp
    expect(typeof authService.signInWithGoogle).toBe('function');
    expect(typeof authService.consumeGoogleRedirectResult).toBe('function');
    expect(typeof authService.signInWithEmail).toBe('function');
    expect(typeof authService.signUpWithEmail).toBe('function');
    expect(typeof authService.sendPasswordReset).toBe('function');
    expect(TURNSTILE_VERIFY_ENDPOINT).toContain('yubao-otp');
  });

  it('2. DOM thật AuthModal & ProfileScreen: 0 nút/tab/ô nhập SMS, 0 hộp reCAPTCHA; Google & Email hoạt động sạch', async () => {
    openAuthModal({ initialTab: 'google' });
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]')).map((b) => b.dataset.authTab);
    expect(tabs).toEqual(['google', 'email']);
    expect(document.querySelector('[data-auth-tab="phone"]')).toBeNull();
    expect(document.querySelector('[data-phone-input]')).toBeNull();
    expect(document.querySelector('[data-send-sms]')).toBeNull();
    expect(document.querySelector('[data-verify-sms]')).toBeNull();
    expect(document.querySelector('[data-otp-input]')).toBeNull();
    expect(document.querySelector('[data-recaptcha-box]')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(/\bSMS\b|Số ĐT|số điện thoại/i);
    closeAuthModal();

    const root = document.getElementById('app') as HTMLElement;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      // Đợt 13 (PHẦN 5): Hồ sơ gom thành 1 nút duy nhất "Đăng nhập / Tạo tài khoản" mở modal gồm đúng 2 tab Google & Email (0 SMS)
      const prAuthBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pr-auth]'));
      expect(prAuthBtns.length).toBe(1);
      expect(prAuthBtns[0].textContent).toContain('Đăng nhập / Tạo tài khoản');
      expect(prAuthBtns.map((b) => b.dataset.prAuth)).not.toContain('phone');
      expect(root.querySelector('[data-pr-auth="phone"]')).toBeNull();
      expect(root.textContent ?? '').not.toMatch(/\bSMS\b|Xác minh SĐT/i);
    } finally {
      cleanup();
    }
  });

  it('3. Quét tĩnh toàn bộ UI & authService.ts: 0 lối vào đăng nhập SMS / RecaptchaVerifier / signInWithPhoneNumber', () => {
    const filesToCheck = [
      'src/components/AuthModal.ts',
      'src/components/DeleteAccountModal.ts',
      'src/screens/ProfileScreen.ts',
      'src/screens/OnboardingScreen.ts',
      'src/screens/PrivacyScreen.ts',
      'src/screens/ForParentsScreen.ts',
      'src/services/authService.ts',
      'src/services/privacyConsent.ts',
      'index.html',
    ];
    const forbiddenPatterns: Array<{ label: string; re: RegExp }> = [
      { label: 'signInWithPhoneNumber', re: /\bsignInWithPhoneNumber\b/ },
      { label: 'RecaptchaVerifier', re: /\bRecaptchaVerifier\b/ },
      { label: 'sendPhoneSmsOtp', re: /\bsendPhoneSmsOtp\b/ },
      { label: 'verifyPhoneSmsOtp', re: /\bverifyPhoneSmsOtp\b/ },
      { label: 'data-auth-tab="phone"', re: /data-auth-tab=["']phone["']/ },
      { label: 'data-pr-auth="phone"', re: /data-pr-auth=["']phone["']/ },
      { label: 'data-send-sms', re: /data-send-sms/ },
      { label: 'data-recaptcha-box', re: /data-recaptcha-box/ },
      { label: 'Số ĐT (SMS) / SMS OTP / Xác minh SĐT', re: /Số ĐT \(SMS\)|SMS OTP|Xác minh SĐT|SĐT SMS|Google \/ Email \/ SĐT|Email \/ SĐT \/ Google/i },
    ];

    for (const rel of filesToCheck) {
      const raw = fs.readFileSync(path.resolve(REPO_ROOT, rel), 'utf8');
      const noComments = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      for (const rule of forbiddenPatterns) {
        expect(rule.re.test(noComments), `${rel} vẫn còn tham chiếu SMS cấm: ${rule.label}`).toBe(false);
      }
    }
  });
});
