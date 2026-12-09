// @vitest-environment happy-dom
/**
 * Test DOM thật cho D11 & D12 (Gaia Recheck):
 * - D11: Nhãn điều hướng tới `#/leaderboard` trên cả 3 ngôn ngữ (ZH/EN/JA) ghi "Tiến độ tuần"
 *   khớp nội dung "Tiến Độ Tuần Cá Nhân", không còn ghi "Xếp hạng" gây lệch kỳ vọng.
 * - D12a: Nút quay lại (✕) trên `renderFocusShell` quay về đúng trang vừa đứng (`#/review`, `#/profile`, `#/stories`)
 *   thay vì mặc định cứng `#/path`.
 * - D12b: Lộ trình Nhật (`#/ja/path`) và Anh (`#/en/path`) mặc định mở tab Chặng 1 ngay cả khi
 *   `settings.startingLevel = 6` (cấp tiếng Trung cao), không nhảy sang Chặng 4.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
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

describe('D11 & D12: Nhãn điều hướng Tiến độ tuần, nút quay lại (✕) & mặc định Chặng 1 EN/JA (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    stopRouter();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. D11: Thanh điều hướng 3 ngôn ngữ dùng nhãn "Tiến độ tuần" khớp nội dung trang (không dùng "Xếp hạng")', async () => {
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    for (const lang of ['zh', 'en', 'ja'] as const) {
      root.innerHTML = '';
      window.location.hash = lang === 'zh' ? '#/path' : `#/${lang}/path`;
      renderAppShell({ root, lang, progress, settings });
      const navLinks = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href="#/leaderboard"]'));
      expect(navLinks.length).toBeGreaterThan(0);
      const joinedText = navLinks.map((a) => a.textContent ?? '').join(' ');
      expect(joinedText).toContain('Tiến độ');
      expect(joinedText).not.toContain('Xếp hạng');
    }
  });

  it('2. D12a: Nút quay lại (✕) quay về đúng trang vừa đứng (#/review, #/profile, #/stories)', async () => {
    window.location.hash = '#/review';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/review');

    window.location.hash = '#/duo/mistakes';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector<HTMLAnchorElement>('a.ac-exit-btn')?.getAttribute('href')).toBe('#/review');

    window.location.hash = '#/profile';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/profile');

    window.location.hash = '#/en/mistakes';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector<HTMLAnchorElement>('a.ac-exit-btn')?.getAttribute('href')).toBe('#/profile');

    window.location.hash = '#/stories';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/stories');

    window.location.hash = '#/stories/1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector<HTMLAnchorElement>('a.ac-exit-btn')?.getAttribute('href')).toBe('#/stories');
  }, 20000);

  it('3. D12b: Lộ trình Nhật & Anh mặc định mở tab Chặng 1 ngay cả khi settings.startingLevel = 6 (cấp Trung cao)', async () => {
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 6,
      onboardingDone: true,
    });

    for (const lang of ['ja', 'en'] as const) {
      root.innerHTML = '';
      window.location.hash = `#/${lang}/path`;
      const cleanup = await renderLangPathScreen(root, lang);
      try {
        const stage1Tab = root.querySelector<HTMLButtonElement>('[data-lang-stage="1"]');
        const stage4Tab = root.querySelector<HTMLButtonElement>('[data-lang-stage="4"]');
        expect(stage1Tab?.getAttribute('aria-selected')).toBe('true');
        expect(stage1Tab?.classList.contains('is-active')).toBe(true);
        expect(stage4Tab?.getAttribute('aria-selected')).toBe('false');
      } finally {
        cleanup();
      }
    }
  }, 20000);
});
