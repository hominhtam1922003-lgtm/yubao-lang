// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho YL-010 (Onboarding <= 2 màn, vào Bài 1 dưới 60 giây, hỏi band tuổi ngay màn đầu):
 * 1. Cold start -> màn đầu hỏi ngay nhóm tuổi (4-6 / 7-11 / 12+ / adult) + ngôn ngữ; tổng tối đa 2 màn.
 * 2. Chỉ với <= 2 lần chạm (chọn band tuổi -> bấm "Vào Bài 1 ngay"), câu hỏi đầu tiên của Bài 1 hiển thị ngay,
 *    KHÔNG qua tường đăng nhập, thời gian < 60s, áp đúng chế độ band đã chọn!
 * 3. E2E Khách -> học xong ghi tiến độ -> đăng nhập & đồng bộ đám mây -> tiến độ khách còn nguyên 100%.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_ONBOARDING_SCREENS } from '../screens/OnboardingScreen';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { setAuthUserForTests, setCloudTransportForTests, syncCloudProgress } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, recordStudyActivity } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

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

const flush = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe('YL-010: Onboarding tối đa 2 màn, hỏi band tuổi ngay màn 1, vào Bài 1 <= 2 chạm (< 60s)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('cold start -> hỏi band tuổi ngay màn 1 -> chỉ 2 chạm vào thẳng câu hỏi 1 của Bài 1, không tường đăng nhập', async () => {
    expect(MAX_ONBOARDING_SCREENS).toBeLessThanOrEqual(2);
    const t0 = Date.now();
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();

    // Màn 1 hiện ngay 4 nhóm tuổi + ngôn ngữ, không mở modal đăng nhập
    expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();
    expect(document.querySelector('[data-auth-modal]')).toBeNull();
    expect(root.querySelector('[data-ob-age-band="4-6"]')).not.toBeNull();
    expect(root.querySelector('[data-ob-age-band="adult"]')).not.toBeNull();

    // Chạm 1: chọn band 4-6 ngay trên màn 1
    root.querySelector<HTMLButtonElement>('[data-ob-age-band="4-6"]')?.click();
    await flush();

    // Chạm 2: bấm "Vào Bài 1 ngay →"
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    for (let i = 0; i < 40 && !window.location.hash.includes('#/duo/unit/1/1'); i++) {
      await flush(15);
    }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    for (let i = 0; i < 40 && !root.querySelector('.yw-study-stage.is-age-4-6'); i++) {
      await flush(15);
    }

    const elapsedSec = (Date.now() - t0) / 1000;
    expect(elapsedSec).toBeLessThan(60);

    // Đã vào thẳng câu hỏi đầu tiên của Bài 1 ở đúng chế độ 4-6 (không qua màn trung gian thứ 3!)
    expect(window.location.hash).toContain('#/duo/unit/1/1');
    expect(root.querySelector('.yw-study-stage')?.classList.contains('is-age-4-6')).toBe(true);
    const hasInteractiveQ1 =
      root.querySelectorAll('[data-duo-opt]').length > 0 || root.querySelectorAll('[data-mp-left]').length > 0;
    expect(hasInteractiveQ1).toBe(true);
    expect((await ensureSettings()).ageBand).toBe('4-6');
  }, 15000);

  it('E2E Khách học trước -> đăng nhập lần đầu -> tiến độ & band tuổi của Khách còn nguyên 100%', async () => {
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();

    root.querySelector<HTMLButtonElement>('[data-ob-age-band="7-11"]')?.click();
    await flush();
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    await waitForRouterIdle();
    await flush(40);

    // Khách ghi nhận tiến độ thật
    await recordStudyActivity({ xpEarned: 60, source: 'lesson', activityKey: 'guest:yl010:l1' });
    const guestBefore = await ensureProgress();
    expect(guestBefore.xp).toBeGreaterThanOrEqual(60);

    // Đăng nhập tài khoản mới lần đầu & đồng bộ đám mây
    let savedCloud: { json: string; updatedAt: string } | null = null;
    setCloudTransportForTests({
      readDoc: async () => (savedCloud ? { exists: true, json: savedCloud.json } : { exists: false }),
      writeDoc: async (_uid, _docId, payload) => {
        savedCloud = payload;
      },
    });
    setAuthUserForTests({
      uid: 'guest-upgraded-u1',
      displayName: 'Học viên mới',
      email: 'new@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const syncRes = await syncCloudProgress();
    expect(syncRes.ok).toBe(true);
    expect(savedCloud).not.toBeNull();

    // Tiến độ khách & band tuổi còn nguyên sau khi gắn tài khoản
    const after = await ensureProgress();
    expect(after.xp).toBeGreaterThanOrEqual(guestBefore.xp);
    expect((await ensureSettings()).ageBand).toBe('7-11');
  }, 15000);

  it('EN (adult) & JA (7-11): cold start -> chọn tuổi + ngôn ngữ -> bấm Vào Bài 1 ngay -> vào thẳng câu hỏi 1 không kẹt intro (< 60s)', async () => {
    for (const tc of [
      { lang: 'en' as const, band: 'adult' as const, expectedHash: '#/en/lesson/1/1?autostart=1' },
      { lang: 'ja' as const, band: '7-11' as const, expectedHash: '#/ja/lesson/1/1?autostart=1' },
    ]) {
      stopRouter();
      await clearAllDbStores();
      document.body.innerHTML = '<div id="app"></div>';
      root = document.getElementById('app') as HTMLElement;

      const t0 = Date.now();
      window.location.hash = '#/';
      await startRouter(root);
      await waitForRouterIdle();

      expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();
      expect(document.querySelector('[data-auth-modal]')).toBeNull();

      // Chạm 1: chọn band tuổi; Chạm 2: chọn ngôn ngữ; Chạm 3: Vào Bài 1 ngay
      root.querySelector<HTMLButtonElement>(`[data-ob-age-band="${tc.band}"]`)?.click();
      await flush();
      root.querySelector<HTMLElement>(`[data-ob-lang="${tc.lang}"]`)?.click();
      await flush();
      root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();

      for (let i = 0; i < 40 && !window.location.hash.includes(tc.expectedHash); i++) {
        await flush(15);
      }
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await waitForRouterIdle();
      for (let i = 0; i < 40 && !root.querySelector('[data-ls-opt], [data-mp-left], [data-ls-play], [data-ls-check]'); i++) {
        await flush(15);
      }

      const elapsedSec = (Date.now() - t0) / 1000;
      expect(elapsedSec).toBeLessThan(60);
      expect(window.location.hash).toContain(tc.expectedHash);
      // Không bị kẹt màn intro ngữ pháp ([data-lang-start]) mà vào thẳng câu hỏi 1
      expect(root.querySelector('[data-lang-start]')).toBeNull();
      expect(
        root.querySelector('[data-ls-opt], [data-mp-left], [data-ls-play], [data-ls-check]'),
      ).not.toBeNull();
      expect((await ensureSettings()).ageBand).toBe(tc.band);
      expect((await ensureSettings()).activeLang).toBe(tc.lang);
    }
  }, 20000);
});
