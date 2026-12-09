// @vitest-environment happy-dom
/**
 * Test DOM thật cho D1 (Gaia Recheck):
 * 1. Đổi từ lộ trình Anh sang lộ trình Trung (`#/path`) khi kết nối IndexedDB gặp lỗi tạm thời
 *    (`InvalidStateError: The database connection is closing`) -> router tự `resetDbHandle()`
 *    và nạp lại 1 lần thành công, KHÔNG văng màn hình lỗi.
 * 2. Khi màn hình gặp lỗi dai dẳng ngay tại `#/path`, khung `[data-router-error-card]` có đủ đường thoát
 *    hoạt động thật: nút "Về Lộ trình học" (cùng hash `#/path`), nút "Thử tải lại" và link chuyển ngôn ngữ.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installDiskFetch(opts?: { failCurriculum?: () => boolean }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      if (opts?.failCurriculum?.() && urlPath.includes('curriculum')) {
        return new Response('Injected 500 error', { status: 500 });
      }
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

describe('D1: Router IDB crash recovery & working escape button on error screen (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    stopRouter();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'en',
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

  it('1. Đổi từ lộ trình Anh sang Trung (#/path) khi IDB transaction lỗi closing 1 lần -> tự khôi phục không văng màn lỗi', async () => {
    window.location.hash = '#/en/path';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/en/path');

    // Gieo lỗi IDB InvalidStateError thật trên IDBDatabase.prototype.transaction đúng 1 lần khi mở lộ trình Trung
    let injectedOnce = false;
    const origTx = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (this: IDBDatabase, ...args: Parameters<typeof origTx>) {
      if (!injectedOnce) {
        injectedOnce = true;
        const err = new Error('The database connection is closing.');
        err.name = 'InvalidStateError';
        throw err;
      }
      return origTx.apply(this, args);
    });

    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();

    expect(injectedOnce).toBe(true);
    expect(root.querySelector('[data-router-error-card]')).toBeNull();
    expect(root.textContent).not.toContain('Không tải được màn hình');
    expect(root.dataset.route).toBe('#/path');
  }, 20000);

  it('2. Khi gặp lỗi dai dẳng ngay tại #/path -> nút "Về Lộ trình học" & "Thử tải lại" bấm thoát lỗi thật (kể cả cùng hash)', async () => {
    let shouldFail = true;
    const origTx = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (this: IDBDatabase, ...args: Parameters<typeof origTx>) {
      if (shouldFail) {
        const err = new Error('IndexedDB transaction aborted');
        err.name = 'AbortError';
        throw err;
      }
      return origTx.apply(this, args);
    });

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-router-error-card]')).not.toBeNull();
    expect(root.textContent).toContain('Không tải được màn hình');
    const homeBtn = root.querySelector<HTMLAnchorElement>('[data-router-recover-home]');
    const retryBtn = root.querySelector<HTMLButtonElement>('[data-router-retry]');
    expect(homeBtn?.textContent).toContain('Về Lộ trình học');
    expect(retryBtn?.textContent).toContain('Thử tải lại');

    // Hết lỗi rồi bấm nút "Về Lộ trình học" dù đang ở đúng hash #/path -> PHẢI thoát lỗi và dựng lại lộ trình Trung thật!
    shouldFail = false;
    homeBtn!.click();
    await waitForRouterIdle();

    expect(root.querySelector('[data-router-error-card]')).toBeNull();
    expect(root.textContent).not.toContain('Không tải được màn hình');
    expect(root.dataset.route).toBe('#/path');
  }, 20000);

  it('3. Nút chuyển nhanh sang lộ trình Anh từ màn hình lỗi Trung hoạt động thật kể cả khi lộ trình Trung vẫn lỗi', async () => {
    const origTx = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (this: IDBDatabase, ...args: Parameters<typeof origTx>) {
      if (window.location.hash === '#/path') {
        const err = new Error('The database connection is closing.');
        err.name = 'InvalidStateError';
        throw err;
      }
      return origTx.apply(this, args);
    });

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-router-error-card]')).not.toBeNull();
    const escapeEn = root.querySelector<HTMLAnchorElement>('[data-router-escape="en"]');
    expect(escapeEn).not.toBeNull();
    escapeEn!.click();
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/en/path');
    expect(root.querySelector('[data-router-error-card]')).toBeNull();
    expect(root.dataset.route).toBe('#/en/path');
  }, 20000);
});
