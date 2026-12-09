// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-140 (Tuân thủ bảo vệ dữ liệu trẻ em COPPA & chuẩn quốc tế):
 * 1. Ma trận chính sách 4 nhóm tuổi (`4-6`, `7-11`, `12+`, `adult`) + hồ sơ cũ chưa khai tuổi.
 * 2. Test DOM trên `AppShell` & `ProfileScreen` với `ageBand='7-11'`: bấm Đăng nhập/Tạo tài khoản -> mở `ParentGateModal` trước, 0 `[data-auth-google]` cho tới khi giải toán người lớn -> khi mở hiện chú thích `[data-auth-parental-notice]`.
 * 3. Route `#/privacy` hiển thị đầy đủ khối `[data-privacy-sec="coppa-summary"]` (song ngữ VI + EN, quyền phụ huynh, kênh liên hệ) ở chế độ Khách.
 * 4. Quét tĩnh chống tracker/quảng cáo trong `index.html`, `src/main.ts`, `src/screens/`, `src/components/`; 0 link ngoài `https://` trần trong màn học trẻ; 100% đường mở Auth từ màn trẻ đi qua `openAuthModalWithComplianceGate`.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { closeAuthModal } from '../components/AuthModal';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { renderPrivacyScreen } from '../screens/PrivacyScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { resolveChildCompliancePolicy } from './childComplianceGuard';
import { resetDbHandle, type ProgressRecord, type SettingsRecord } from './db';
import { PRIVACY_CONTACT_EMAIL } from './privacyConsent';
import { saveSettings } from './srsEngine';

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

function solveActiveParentGateModal(): void {
  const qEl = document.querySelector<HTMLElement>('[data-pg-question]');
  const inp = document.querySelector<HTMLInputElement>('[data-pg-input]');
  const form = document.querySelector<HTMLFormElement>('[data-pg-form]');
  expect(qEl).not.toBeNull();
  expect(inp).not.toBeNull();
  expect(form).not.toBeNull();
  const m = (qEl!.textContent ?? '').match(/(\d+)\s*([+×\-−])\s*(\d+)/);
  expect(m).not.toBeNull();
  const a = Number(m![1]);
  const op = m![2];
  const b = Number(m![3]);
  const ans = op === '+' ? a + b : op === '×' ? a * b : a - b;
  inp!.value = String(ans);
  form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function makeSettings(ageBand: SettingsRecord['ageBand']): SettingsRecord {
  return {
    id: 'user',
    learnerName: 'Bé An',
    ageBand,
    track: 'co-ban',
    dailyGoalMinutes: 10,
    pinyinMode: 'all',
    theme: 'light',
    activeLang: 'zh',
    onboardingDone: true,
    onboardingVersion: 4,
    voiceCloudAllowed: ageBand === 'adult',
    updatedAt: '2026-12-09T10:00:00Z',
  };
}

function makeProgress(): ProgressRecord {
  return {
    id: 'main',
    xp: 20,
    weeklyXp: 20,
    weeklyResetKey: '',
    gems: 50,
    streak: 0,
    bestStreak: 0,
    freezesLeft: 0,
    dailyXp: 20,
    dailyXpDate: '2026-12-09',
    activeDates: [],
    frozenDates: [],
    completedLessons: [],
    totalReviews: 0,
    updatedAt: '2026-12-09T10:00:00Z',
  };
}

describe('YL-140: Tuân thủ COPPA & bảo vệ dữ liệu trẻ em', () => {
  beforeEach(async () => {
    installMemoryStorage();
    closeAuthModal();
    closeParentGateModal();
    resetParentGateSession();
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
    vi.clearAllMocks();
  });

  afterEach(() => {
    closeAuthModal();
    closeParentGateModal();
    resetParentGateSession();
  });

  it('1. Ma trận chính sách 4 nhóm tuổi + hồ sơ cũ chưa khai tuổi', () => {
    for (const band of ['4-6', '7-11', undefined] as const) {
      const p = resolveChildCompliancePolicy(band ? { ageBand: band } : {});
      expect(p.isCoppaProtected).toBe(true);
      expect(p.isMinor).toBe(true);
      expect(p.requireParentGateForAuth).toBe(true);
      expect(p.requireParentGateForExternalLinks).toBe(true);
      expect(p.allowAnonymousTelemetry).toBe(false);
      expect(p.allowLiveAiConversation).toBe(false);
      expect(p.defaultVoiceCloudAllowed).toBe(false);
    }

    const teen = resolveChildCompliancePolicy({ ageBand: '12+' });
    expect(teen.isCoppaProtected).toBe(false);
    expect(teen.isMinor).toBe(true);
    expect(teen.requireParentGateForAuth).toBe(false);
    expect(teen.allowAnonymousTelemetry).toBe(false);
    expect(teen.allowLiveAiConversation).toBe(false);
    expect(teen.defaultVoiceCloudAllowed).toBe(false);

    const adult = resolveChildCompliancePolicy({ ageBand: 'adult' });
    expect(adult.isCoppaProtected).toBe(false);
    expect(adult.isMinor).toBe(false);
    expect(adult.requireParentGateForAuth).toBe(false);
    expect(adult.defaultVoiceCloudAllowed).toBe(true);
  });

  it('2. DOM AppShell & ProfileScreen với ageBand=7-11: bấm Đăng nhập mở ParentGateModal trước, 0 AuthModal cho tới khi vượt phép toán', async () => {
    const root = document.getElementById('app')!;

    // 2a. AppShell với ageBand = '7-11'
    renderAppShell({
      root,
      progress: makeProgress(),
      settings: makeSettings('7-11'),
    });
    const shellAuthBtn = root.querySelector<HTMLButtonElement>('[data-open-auth]');
    expect(shellAuthBtn).not.toBeNull();
    shellAuthBtn!.click();

    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect(document.querySelector('[data-auth-google]')).toBeNull();

    solveActiveParentGateModal();
    expect(document.querySelector('[data-auth-google]')).not.toBeNull();
    expect(document.querySelector('[data-auth-parental-notice]')).not.toBeNull();
    {
      // CHECKLIST-NOP-STORE A4/A5: bắt buộc 2 ô tick (Chính sách + Đồng ý phụ huynh) đều mặc định KHÔNG tick
      const privCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
      const parCb = document.querySelector<HTMLInputElement>('[data-auth-parental-consent-checkbox]')!;
      expect(privCb.checked).toBe(false);
      expect(parCb.checked).toBe(false);
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(true);
      // Chỉ tick ô Chính sách -> nút Google VẪN khoá vì chưa tick đồng ý phụ huynh
      privCb.checked = true;
      privCb.dispatchEvent(new Event('change'));
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(true);
      // Tick thêm ô Đồng ý phụ huynh -> nút Google mới mở khoá
      const parCb2 = document.querySelector<HTMLInputElement>('[data-auth-parental-consent-checkbox]')!;
      parCb2.checked = true;
      parCb2.dispatchEvent(new Event('change'));
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(false);
    }
    closeAuthModal();

    // 2b. ProfileScreen với ageBand = '7-11'
    resetParentGateSession();
    await saveSettings(makeSettings('7-11'));
    const cleanProfile = await renderProfileScreen(root);
    const prAuthBtn = root.querySelector<HTMLButtonElement>('[data-pr-auth="google"]');
    expect(prAuthBtn).not.toBeNull();
    prAuthBtn!.click();

    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect(document.querySelector('[data-auth-google]')).toBeNull();

    solveActiveParentGateModal();
    expect(document.querySelector('[data-auth-google]')).not.toBeNull();
    expect(document.querySelector('[data-auth-parental-notice]')).not.toBeNull();
    {
      // CHECKLIST-NOP-STORE A4/A5: bắt buộc 2 ô tick (Chính sách + Đồng ý phụ huynh) đều mặc định KHÔNG tick
      const privCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]')!;
      const parCb = document.querySelector<HTMLInputElement>('[data-auth-parental-consent-checkbox]')!;
      expect(privCb.checked).toBe(false);
      expect(parCb.checked).toBe(false);
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(true);
      // Chỉ tick ô Chính sách -> nút Google VẪN khoá vì chưa tick đồng ý phụ huynh
      privCb.checked = true;
      privCb.dispatchEvent(new Event('change'));
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(true);
      // Tick thêm ô Đồng ý phụ huynh -> nút Google mới mở khoá
      const parCb2 = document.querySelector<HTMLInputElement>('[data-auth-parental-consent-checkbox]')!;
      parCb2.checked = true;
      parCb2.dispatchEvent(new Event('change'));
      expect(document.querySelector<HTMLButtonElement>('[data-auth-google]')!.disabled).toBe(false);
    }
    closeAuthModal();
    cleanProfile();

    // 2c. Người lớn (adult): mở thẳng AuthModal không vướng ParentGateModal
    resetParentGateSession();
    await saveSettings(makeSettings('adult'));
    const cleanAdult = await renderProfileScreen(root);
    root.querySelector<HTMLButtonElement>('[data-pr-auth="google"]')!.click();
    expect(document.querySelector('[data-parent-gate-modal]')).toBeNull();
    expect(document.querySelector('[data-auth-google]')).not.toBeNull();
    expect(document.querySelector('[data-auth-parental-notice]')).toBeNull();
    closeAuthModal();
    cleanAdult();
  });

  it('3. Trang #/privacy chứa khối [data-privacy-sec="coppa-summary"] song ngữ VI+EN, quyền phụ huynh & kênh liên hệ', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderPrivacyScreen(root);
    const coppaEl = root.querySelector('[data-privacy-sec="coppa-summary"]');
    expect(coppaEl).not.toBeNull();
    const txt = coppaEl!.textContent ?? '';
    expect(txt).toContain('COPPA');
    expect(txt).toContain('Children');
    expect(txt).toContain('#/for-parents');
    expect(txt).toContain(PRIVACY_CONTACT_EMAIL);
    cleanup();
  });

  it('4. Kiểm tĩnh chống tracker/quảng cáo, 0 link ngoài trần trong màn học trẻ và mọi lối mở Auth đi qua compliance gate', () => {
    const trackerRegex = /googletagmanager|google-analytics|fbevents|clarity\.ms|mixpanel|amplitude|browser\.sentry-cdn|sentry\.io/i;
    const filesToScanForTrackers: string[] = [
      path.join(REPO_ROOT, 'index.html'),
      path.join(REPO_ROOT, 'src', 'main.ts'),
    ];
    for (const dir of ['screens', 'components']) {
      const fullDir = path.join(REPO_ROOT, 'src', dir);
      for (const f of fs.readdirSync(fullDir)) {
        if (f.endsWith('.ts') && !f.endsWith('.test.ts')) {
          filesToScanForTrackers.push(path.join(fullDir, f));
        }
      }
    }
    const trackerHits: string[] = [];
    for (const f of filesToScanForTrackers) {
      const src = fs.readFileSync(f, 'utf8');
      if (trackerRegex.test(src)) trackerHits.push(path.relative(REPO_ROOT, f));
    }
    expect(trackerHits).toEqual([]);

    // 0 thẻ <a href="https://..."> trỏ ra ngoài yubao.online trên các màn học của trẻ
    const childLearningScreens = [
      'DuoLessonScreen.ts',
      'LangLessonScreen.ts',
      'LearningPathScreen.ts',
      'LangPathScreen.ts',
      'RadioScreen.ts',
      'StoriesScreen.ts',
    ];
    const bareExternalLinks: string[] = [];
    const extAnchorRe = /<a\b[^>]*href=["'](https?:\/\/(?!yubao\.online)[^"']+)["']/gi;
    for (const f of childLearningScreens) {
      const src = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', f), 'utf8');
      if (extAnchorRe.test(src)) bareExternalLinks.push(f);
    }
    expect(bareExternalLinks).toEqual([]);

    // Không còn lời gọi openAuthModal( trực tiếp trên AppShell, ProfileScreen, DuoLessonScreen, LangLessonScreen
    const gatedCallers = [
      path.join(REPO_ROOT, 'src', 'components', 'AppShell.ts'),
      path.join(REPO_ROOT, 'src', 'screens', 'ProfileScreen.ts'),
      path.join(REPO_ROOT, 'src', 'screens', 'DuoLessonScreen.ts'),
      path.join(REPO_ROOT, 'src', 'screens', 'LangLessonScreen.ts'),
    ];
    for (const f of gatedCallers) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src).toContain('openAuthModalWithComplianceGate(');
      expect(src).not.toMatch(/\bopenAuthModal\s*\(/);
    }
  });
});
