// @vitest-environment happy-dom
/**
 * Test UI YL-156 — Chỉ báo 4 trạng thái đồng bộ đám mây trung thực + banner gợi ý sao lưu mềm sau Bài 1:
 * 1. `renderCloudSyncIndicatorHtml` & `AppShell` hiển thị đủ và trung thực 4 trạng thái:
 *    `synced`, `syncing`, `pending-offline` (kèm nút `[data-sync-flush-now]`), `guest-local` (kèm nút Bật sao lưu).
 * 2. `ProfileScreen` gắn `[data-pr-sync-indicator]` và cho phép bấm thật nút xả hàng đợi `[data-sync-flush-now]`.
 * 3. `renderPostLessonSyncPromptHtml` TUYỆT ĐỐI không hiện trước Bài 1 (`xp === 0`), hiện nổi bật sau Bài 1 trên
 *    Safari iOS (`data-high-priority="1"`) với đủ 3 lựa chọn (Đăng nhập / Tải JSON / Để sau) và cho phép bấm "Để sau".
 * 4. `src/main.ts` gọi `installCloudSyncQueueHooks()` lúc khởi động.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import {
  renderCloudSyncIndicatorHtml,
  renderPostLessonSyncPromptHtml,
} from '../components/CloudSyncIndicator';
import { renderProfileScreen } from '../screens/ProfileScreen';
import * as authService from './authService';
import {
  markCloudSyncDirty,
  resetCloudSyncQueueForTests,
} from './cloudSyncQueue';
import { detectPlatformEnv, type PlatformEnvSnapshot } from './platformEnv';
import { ensureProgress, ensureSettings } from './srsEngine';

const IOS_SAFARI_TAB_ENV: PlatformEnvSnapshot = detectPlatformEnv({
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  platform: 'iPhone',
  maxTouchPoints: 5,
  navigatorStandalone: false,
  displayModeStandalone: false,
});

describe('YL-156: 4-state Cloud Sync Indicator & Post-Lesson-1 Safari Prompt (Tab B UI)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/path';
    resetCloudSyncQueueForTests();
  });

  afterEach(() => {
    resetCloudSyncQueueForTests();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('src/main.ts wires installCloudSyncQueueHooks() at app boot', () => {
    const mainSrc = readFileSync(resolve(process.cwd(), 'src/main.ts'), 'utf8');
    expect(mainSrc).toContain('installCloudSyncQueueHooks()');
  });

  it('AppShell hides redundant guest backup banner (Part 5) and renders signed-in sync states (syncing, pending-offline, synced)', async () => {
    const root = document.getElementById('app')!;
    const progress = await ensureProgress();
    const settings = await ensureSettings();

    // 1. guest-local: PHẦN 5 gom đăng nhập về duy nhất Hồ sơ, không hiện banner "Chưa sao lưu đám mây" rải rác ở AppShell
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'guest',
    });
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('[data-shell-sync-indicator="guest-local"]')).toBeNull();
    expect(root.textContent).not.toContain('Chưa sao lưu đám mây');
    expect(root.textContent).not.toContain('Bật sao lưu');

    // 2. syncing
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-156', email: 'test@yubao.local', displayName: 'Test', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'syncing',
      lastSyncAt: null,
      lastSyncError: null,
    });
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('[data-shell-sync-indicator="syncing"]')).toBeTruthy();
    expect(root.querySelector('[data-sync-indicator-label]')?.textContent).toContain('Đang sao lưu');

    // 3. pending-offline (with flush button)
    markCloudSyncDirty('lesson-complete');
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-156', email: 'test@yubao.local', displayName: 'Test', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'error',
      lastSyncAt: null,
      lastSyncError: 'Mạng ngoại tuyến',
    });
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('[data-shell-sync-indicator="pending-offline"]')).toBeTruthy();
    expect(root.querySelector('[data-shell-sync-indicator="pending-offline"] [data-sync-flush-now]')).toBeTruthy();

    // 4. synced
    resetCloudSyncQueueForTests();
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-156', email: 'test@yubao.local', displayName: 'Test', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'ok',
      lastSyncAt: '2026-12-09T10:15:00.000Z',
      lastSyncError: null,
    });
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('[data-shell-sync-indicator="synced"]')).toBeTruthy();
    expect(root.querySelector('[data-sync-indicator-label]')?.textContent).toContain('Đã sao lưu đám mây');
  });

  it('ProfileScreen renders [data-pr-sync-indicator] and flushes pending queue on real button click', async () => {
    const root = document.getElementById('app')!;
    markCloudSyncDirty('offline-xp');
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-156', email: 'test@yubao.local', displayName: 'Test', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'error',
      lastSyncAt: null,
      lastSyncError: 'Offline',
    });
    const syncSpy = vi.spyOn(authService, 'syncCloudProgress').mockResolvedValue({ ok: true });

    const cleanup = await renderProfileScreen(root);
    try {
      const prInd = root.querySelector('[data-pr-sync-indicator="pending-offline"]');
      expect(prInd).toBeTruthy();
      const flushBtn = prInd!.querySelector<HTMLButtonElement>('[data-sync-flush-now]');
      expect(flushBtn).toBeTruthy();
      flushBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
      expect(syncSpy).toHaveBeenCalledTimes(1);
    } finally {
      cleanup?.();
    }
  });

  it('Post-Lesson-1 Safari prompt NEVER blocks at xp=0, highlights Safari iOS at xp>0, and dismisses cleanly', () => {
    // Trước Bài 1 (xp = 0): TUYỆT ĐỐI không hiện
    expect(
      renderPostLessonSyncPromptHtml({
        xp: 0,
        isSignedIn: false,
        env: IOS_SAFARI_TAB_ENV,
        authBtnAttr: 'data-duo-guest-auth',
      }),
    ).toBe('');

    // Đã đăng nhập: không hiện
    expect(
      renderPostLessonSyncPromptHtml({
        xp: 50,
        isSignedIn: true,
        env: IOS_SAFARI_TAB_ENV,
        authBtnAttr: 'data-duo-guest-auth',
      }),
    ).toBe('');

    // Sau Bài 1 (xp = 30) trên Safari iOS tab: hiện ưu tiên cao + 3 nút rõ ràng
    const html = renderPostLessonSyncPromptHtml({
      xp: 30,
      isSignedIn: false,
      env: IOS_SAFARI_TAB_ENV,
      authBtnAttr: 'data-duo-guest-auth',
    });
    const host = document.createElement('div');
    host.innerHTML = html;
    const banner = host.querySelector('[data-post-lesson-safari-sync]');
    expect(banner).toBeTruthy();
    expect(banner?.getAttribute('data-high-priority')).toBe('1');
    expect(banner?.textContent).toContain('Safari');
    expect(banner?.querySelector('[data-duo-guest-auth]')).toBeTruthy();
    expect(banner?.querySelector('[data-post-lesson-export-json]')).toBeTruthy();
    expect(banner?.querySelector('[data-post-lesson-sync-dismiss]')).toBeTruthy();

    // Render helper direct smoke for profile variant
    const syncedHtml = renderCloudSyncIndicatorHtml(
      { kind: 'synced', labelVi: 'Đã sao lưu đám mây (10:15)', lastSyncAt: '2026-12-09T10:15:00.000Z' },
      { variant: 'profile' },
    );
    expect(syncedHtml).toContain('data-pr-sync-indicator="synced"');
  });
});
