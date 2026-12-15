// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm A — Điều hướng (P0):
 * 1. Đổi ngôn ngữ trên màn lộ trình (`#/path` <-> `#/en/path` <-> `#/ja/path`) đổi CẢ URL lẫn nội dung tức thì (không cần F5).
 * 2. Vào bài học Anh/Nhật và bấm nút Quay lại (`✕`) chuyển nội dung tức thì về đúng màn lộ trình Anh/Nhật.
 * 3. Link `"Phụ huynh →"` (`#/parents`) mở đúng màn Khu vực phụ huynh (`[data-parent-area-locked]`), KHÔNG kẹt ở màn Lộ trình.
 * 4. Route sai (`#/khong-ton-tai`) KHÔNG âm thầm đẩy về `#/path` gây kẹt nút Back mà hiện màn 404 rõ ràng (`[data-router-not-found]`).
 * 5. `reconcileStreakFreezeOnOpen()` khi store `progress` rỗng KHÔNG deadlock `PROGRESS_MUTATION_LOCK`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetParentGateSession } from '../components/ParentGateModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { reconcileStreakFreezeOnOpen } from './streakDisplayService';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 35) => new Promise((r) => setTimeout(r, ms));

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

describe('Cụm A (P0) — Điều hướng: đổi ngôn ngữ, vào/ra bài EN-JA, link Phụ huynh, 404 không kẹt Back & chống deadlock khoá', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('A1. reconcileStreakFreezeOnOpen() trên DB rỗng không deadlock PROGRESS_MUTATION_LOCK', async () => {
    await clearAllDbStores();
    const res = await Promise.race([
      reconcileStreakFreezeOnOpen(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    expect(res).not.toBeNull();
    expect(res?.effectiveStreak).toBe(0);
  });

  it('A2. Đổi ngôn ngữ trên lộ trình, vào bài Anh/Nhật rồi Quay lại đổi nội dung tức thì (0 cần F5)', async () => {
    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.querySelector('[data-active-lang="zh"]')).not.toBeNull();

    // Đổi sang Tiếng Anh
    root.querySelector<HTMLElement>('[data-path-switch-lang="en"]')?.click();
    await flush(60);
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/en/path');
    expect(root.querySelector('[data-active-lang="en"]')).not.toBeNull();
    expect(root.querySelector('[data-lang-stage]')).not.toBeNull();

    // Vào bài học Tiếng Anh
    window.location.hash = '#/en/lesson/1/1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();
    expect(root.querySelector('.focus-shell')).not.toBeNull();
    const exitLink = root.querySelector<HTMLAnchorElement>('.ac-exit-btn');
    expect(exitLink?.getAttribute('href')).toBe('#/en/path');

    // Bấm quay lại -> về đúng nội dung Lộ trình Anh
    window.location.hash = exitLink!.getAttribute('href')!;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();
    expect(root.querySelector('[data-active-lang="en"]')).not.toBeNull();
    expect(root.querySelector('[data-lang-stage]')).not.toBeNull();

    // Đổi sang Tiếng Nhật
    root.querySelector<HTMLElement>('[data-path-switch-lang="ja"]')?.click();
    await flush(60);
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/ja/path');
    expect(root.querySelector('[data-active-lang="ja"]')).not.toBeNull();
    expect(root.querySelector('[data-lang-stage]')).not.toBeNull();
  }, 20000);

  it('A3. Link "Khu vực phụ huynh" (#/parents) từ Hồ sơ mở đúng màn Khu vực phụ huynh, không kẹt ở Lộ trình', async () => {
    window.location.hash = '#/profile';
    await startRouter(root);
    await waitForRouterIdle();

    const parentLink = root.querySelector<HTMLAnchorElement>('a[href="#/parents"]');
    expect(parentLink).not.toBeNull();
    window.location.hash = parentLink!.getAttribute('href')!;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/parents');
    expect(root.querySelector('[data-parent-area-locked]')).not.toBeNull();
    expect(root.querySelector('[data-track-tablist]')).toBeNull();
  }, 15000);

  it('A4. Route sai (#/khong-ton-tai) hiện màn 404 rõ ràng, KHÔNG âm thầm đổi hash về #/path gây bẫy Back', async () => {
    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    window.location.hash = '#/khong-ton-tai';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/khong-ton-tai');
    expect(root.querySelector('[data-router-not-found]')).not.toBeNull();
    expect(root.textContent).toContain('#/khong-ton-tai');
    expect(root.querySelector('[data-not-found-back]')).not.toBeNull();
    expect(root.querySelector('[data-not-found-home]')).not.toBeNull();
  }, 15000);
});
