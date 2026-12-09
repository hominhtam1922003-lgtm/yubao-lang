// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động Tab B (Đợt kế — 5 mã nhóm (c) PHẢI SỬA từ XU-LY-RUI-RO.md):
 * - YL-052: Nhận diện In-App Browser (Zalo/FB/Messenger/TikTok/Instagram/Line) + banner mở Safari/Chrome + thông báo mic chuyên biệt.
 * - YL-091: Kiểm độ mạnh mật khẩu đăng ký Email (>= 8 ký tự, chữ + số, chặn top mật khẩu yếu) + nhắc đăng xuất máy dùng chung.
 * - YL-110: Responsive màn hình nhỏ <= 480px (min-height 44px, hanzi >= 18px, pinyin >= 12.5px, line-height >= 1.45, chống tràn ngang).
 * - YL-113: prefers-reduced-motion: reduce trong CSS + helper safeConfetti không chạy confetti khi bật giảm chuyển động.
 * - YL-130: Trợ năng :focus-visible, cỡ chữ lớn .ac-font-large (+15%), chế độ không âm thanh / hỗ trợ nghe kém lọc 0 câu nghe thuần mù chữ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { closeAuthModal, openAuthModal, validateSignupPassword } from '../components/AuthModal';
import { renderLangAppShell } from '../components/LangShell';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import {
  BLIND_LISTENING_QUESTION_KINDS,
  filterBlindListeningQuestions,
  getAccessibilityPrefs,
  setDeafFriendlyMode,
  setFontScale,
} from './accessibilityPrefs';
import { clearAllDbStores, resetDbHandle } from './db';
import { detectInAppBrowser } from './platformEnv';
import { getRecorderErrorMessage } from './recorder';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
import { safeConfetti } from '../utils/safeConfetti';

const REPO_ROOT = process.cwd();

function installCleanStorage(): void {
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

describe('Tab B Đợt kế — 5 mã nhóm (c): YL-052, YL-091, YL-110, YL-113, YL-130', () => {
  const origUaDescriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');

  beforeEach(async () => {
    resetDbHandle();
    installCleanStorage();
    await clearAllDbStores();
    document.body.innerHTML = '';
    document.documentElement.classList.remove('ac-font-large', 'ac-deaf-friendly');
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(() => {
    closeAuthModal();
    if (origUaDescriptor) {
      Object.defineProperty(navigator, 'userAgent', origUaDescriptor);
    }
    vi.restoreAllMocks();
  });

  it('YL-052: detectInAppBrowser nhận diện Zalo/FB/Messenger/TikTok/Instagram, trả false cho Safari/Chrome; banner & recorder lỗi chuyên biệt', async () => {
    // 1. Unit test UA thật
    expect(
      detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Zalo/24.04.01'),
    ).toEqual({ isInApp: true, appName: 'Zalo' });
    expect(
      detectInAppBrowser('Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 [FBAN/FBIOS;FBAV/450.0.0]'),
    ).toEqual({ isInApp: true, appName: 'Facebook' });
    expect(
      detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 [FBAN/MessengerForiOS]'),
    ).toEqual({ isInApp: true, appName: 'Messenger' });
    expect(
      detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Instagram 318.0.0.15.109'),
    ).toEqual({ isInApp: true, appName: 'Instagram' });
    expect(
      detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 BytedanceWebview/d8a21c6'),
    ).toEqual({ isInApp: true, appName: 'TikTok' });
    expect(
      detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'),
    ).toEqual({ isInApp: false, appName: null });
    expect(
      detectInAppBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'),
    ).toEqual({ isInApp: false, appName: null });

    // 2. Giả lập UA Zalo -> kiểm tra AppShell, LangShell, OnboardingScreen & getRecorderErrorMessage
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Zalo/24.05.01',
      configurable: true,
    });

    const progress = await ensureProgress();
    const settings = await ensureSettings();

    const appRoot = document.createElement('div');
    document.body.appendChild(appRoot);
    renderAppShell({ root: appRoot, progress, settings });
    expect(appRoot.querySelector('[data-inapp-banner]')?.textContent).toContain('Zalo');
    expect(appRoot.querySelector('[data-inapp-copy-url]')).not.toBeNull();
    appRoot.remove();

    const langRoot = document.createElement('div');
    document.body.appendChild(langRoot);
    renderLangAppShell({ root: langRoot, lang: 'en', progress, settings });
    expect(langRoot.querySelector('[data-inapp-banner]')?.textContent).toContain('Zalo');
    expect(langRoot.querySelector('[data-inapp-copy-url]')).not.toBeNull();
    langRoot.remove();

    const obRoot = document.createElement('div');
    document.body.appendChild(obRoot);
    const cleanupOb = await renderOnboardingScreen(obRoot);
    expect(obRoot.querySelector('[data-inapp-banner]')?.textContent).toContain('Zalo');
    cleanupOb();
    obRoot.remove();

    // Thông báo lỗi mic trong Zalo phải hướng dẫn mở Safari/Chrome, KHÔNG nhắc "ổ khóa"
    const micErr = getRecorderErrorMessage('permission-denied');
    expect(micErr).toContain('Safari / Chrome');
    expect(micErr).not.toContain('ổ khóa');
  });

  it('YL-091: validateSignupPassword chặn mật khẩu < 8 ký tự / toàn số / yếu và chấp nhận mật khẩu mạnh; AuthModal có nhắc đăng xuất', () => {
    expect(validateSignupPassword('123456').ok).toBe(false);
    expect(validateSignupPassword('abc123').ok).toBe(false);
    expect(validateSignupPassword('98765432').ok).toBe(false);
    expect(validateSignupPassword('abcdefgh').ok).toBe(false);
    expect(validateSignupPassword('12345678').ok).toBe(false);
    expect(validateSignupPassword('password1').ok).toBe(false);
    expect(validateSignupPassword('qwerty123').ok).toBe(false);
    expect(validateSignupPassword('yubao123').ok).toBe(false);

    expect(validateSignupPassword('YubaoHoc2026').ok).toBe(true);
    expect(validateSignupPassword('tiengtrung99!').ok).toBe(true);

    // Kiểm tra DOM AuthModal: có nhắc đăng xuất máy dùng chung & chặn submit mật khẩu yếu phía client
    openAuthModal({ initialTab: 'email', initialEmailMode: 'signup' });
    expect(document.querySelector('[data-auth-shared-device-note]')?.textContent).toContain('Đăng xuất');

    const consentCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
    expect(consentCb.checked).toBe(false);
    consentCb.checked = true;
    consentCb.dispatchEvent(new Event('change'));

    const emailInput = document.querySelector<HTMLInputElement>('[data-em-email]')!;
    const passInput = document.querySelector<HTMLInputElement>('[data-em-pass]')!;
    emailInput.value = 'learner@example.com';
    passInput.value = '12345678';
    document.querySelector<HTMLButtonElement>('[data-em-submit]')?.click();
    expect(document.body.textContent).toContain('ít nhất 1 chữ cái và 1 chữ số');
  });

  it('YL-110 & YL-113 & YL-130 (CSS): app.css chứa đủ quy tắc <= 480px, prefers-reduced-motion, :focus-visible và .ac-font-large', () => {
    const css = fs.readFileSync(path.join(REPO_ROOT, 'src', 'styles', 'app.css'), 'utf8');
    // YL-110
    expect(css).toContain('@media (max-width: 480px)');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain('overflow-x: hidden');
    // YL-113
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    // YL-130
    expect(css).toContain(':focus-visible');
    expect(css).toContain('html.ac-font-large');
    expect(css).toContain('font-size: 115%');

    // YL-113: 0 file screen nào còn import trực tiếp canvas-confetti
    const screensDir = path.join(REPO_ROOT, 'src', 'screens');
    const directImports: string[] = [];
    for (const f of fs.readdirSync(screensDir)) {
      if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
      const src = fs.readFileSync(path.join(screensDir, f), 'utf8');
      if (/from\s+['"]canvas-confetti['"]/.test(src)) directImports.push(f);
    }
    expect(directImports).toEqual([]);
  });

  it('YL-113: safeConfetti không gọi confetti khi prefers-reduced-motion: reduce bật và gọi bình thường khi tắt', () => {
    const runner = vi.fn();

    // Khi prefers-reduced-motion: reduce = true
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: true }),
    );
    expect(safeConfetti({ particleCount: 50 }, runner)).toBe(false);
    expect(runner).not.toHaveBeenCalled();

    // Khi prefers-reduced-motion: reduce = false
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false }),
    );
    expect(safeConfetti({ particleCount: 50 }, runner)).toBe(true);
    expect(runner).toHaveBeenCalledTimes(1);
  });

  it('YL-130: Công tắc Cỡ chữ lớn (+15%) & Hỗ trợ nghe kém trên ProfileScreen + lọc 0 câu nghe thuần mù chữ', async () => {
    // 1. Lọc hàng đợi bài học khi bật chế độ không âm thanh
    const mixedQueue = [
      { id: '1', kind: 'listen-meaning' },
      { id: '2', kind: 'listen-hanzi' },
      { id: '3', kind: 'listen-target' },
      { id: '4', kind: 'listen-tap' },
      { id: '5', kind: 'tone-identify' },
      { id: '6', kind: 'tone-pair' },
      { id: '7', kind: 'match-pairs' },
      { id: '8', kind: 'translate-zh-vi' },
    ];
    expect(filterBlindListeningQuestions(mixedQueue, false)).toHaveLength(8);
    const deafQueue = filterBlindListeningQuestions(mixedQueue, true);
    expect(deafQueue.some((q) => BLIND_LISTENING_QUESTION_KINDS.has(q.kind))).toBe(false);
    expect(deafQueue.map((q) => q.kind)).toEqual(['listen-meaning', 'match-pairs', 'translate-zh-vi']);

    // 2. Bật trực tiếp qua ProfileScreen UI
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderProfileScreen(root);

    expect(getAccessibilityPrefs()).toEqual({ fontScale: 'normal', deafFriendlyMode: false });
    expect(document.documentElement.classList.contains('ac-font-large')).toBe(false);

    root.querySelector<HTMLButtonElement>('[data-pr-font-scale]')?.click();
    expect(getAccessibilityPrefs().fontScale).toBe('large');
    expect(document.documentElement.classList.contains('ac-font-large')).toBe(true);

    root.querySelector<HTMLButtonElement>('[data-pr-deaf-mode]')?.click();
    expect(getAccessibilityPrefs().deafFriendlyMode).toBe(true);
    expect(document.documentElement.classList.contains('ac-deaf-friendly')).toBe(true);

    // Tắt lại về mặc định
    setFontScale('normal');
    setDeafFriendlyMode(false);
    expect(document.documentElement.classList.contains('ac-font-large')).toBe(false);

    cleanup();
    root.remove();
  });
});
