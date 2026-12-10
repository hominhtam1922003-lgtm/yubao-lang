// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm B — Cổng Phụ Huynh (P0):
 * 1. Cổng phụ huynh (`ParentGateModal`) KHÔNG tự biến mất khi có `hashchange` nền re-render cùng trang hoặc sau vài giây.
 * 2. Đổi nhóm tuổi ở CẢ hai đầu (`ProfileScreen` `[data-pr-age-band]` và `LearningPathScreen`/`LangPathScreen` `[data-path-switch-age]`)
 *    LUÔN bắt giải phép toán tươi (`requireFresh: true`), KHÔNG bị lọt qua kể cả khi vừa mở cổng ở thao tác trước.
 * 3. Vào `#/parents` luôn bắt đầu ở trạng thái khoá (`[data-parent-area-locked]`) đòi giải phép toán, không tự mở.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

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

function solveActiveParentGate() {
  const q = document.querySelector<HTMLElement>('[data-pg-question]');
  const inp = document.querySelector<HTMLInputElement>('[data-pg-input]');
  const form = document.querySelector<HTMLFormElement>('[data-pg-form]');
  if (!q || !inp || !form) throw new Error('ParentGateModal not open');
  inp.value = q.dataset.pgExpected ?? '';
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('Cụm B (P0) — Cổng phụ huynh bền bỉ & khoá chặt đổi nhóm tuổi cả hai đầu', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      activeLang: 'zh',
      ageBand: '4-6',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    closeParentGateModal();
    resetParentGateSession();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('B1. ParentGateModal KHÔNG tự biến mất khi có hashchange nền trên cùng trang hoặc click backdrop lạc trong 250ms đầu', async () => {
    window.location.hash = '#/profile';
    await startRouter(root);
    await waitForRouterIdle();

    root.querySelector<HTMLButtonElement>('[data-pr-age-band="adult"]')?.click();
    await flush(20);
    const modal = document.querySelector<HTMLElement>('[data-parent-gate-modal="1"]');
    expect(modal).not.toBeNull();

    // Click lạc vào backdrop ngay khi mới mở (<250ms) -> KHÔNG được tự đóng
    modal!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush(20);
    expect(document.querySelector('[data-parent-gate-modal="1"]')).not.toBeNull();

    // Giả lập sự kiện hashchange nền làm mới cùng trang #/profile (vd sau đồng bộ/timer) -> KHÔNG được xoá cổng!
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(80);
    await waitForRouterIdle();
    expect(document.querySelector('[data-parent-gate-modal="1"]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('4-6');
  }, 15000);

  it('B2. Đổi nhóm tuổi ở cả ProfileScreen và LearningPathScreen LUÔN bắt giải phép toán tươi (kể cả sau khi đã giải 1 lần)', async () => {
    window.location.hash = '#/profile';
    await startRouter(root);
    await waitForRouterIdle();

    // Lần 1 trên Profile: 4-6 -> 7-11 (phải qua cổng)
    root.querySelector<HTMLButtonElement>('[data-pr-age-band="7-11"]')?.click();
    await flush(25);
    expect(document.querySelector('[data-parent-gate-modal="1"]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('4-6');
    solveActiveParentGate();
    await flush(60);
    await waitForRouterIdle();
    expect((await ensureSettings()).ageBand).toBe('7-11');

    // Lần 2 ngay lập tức trên Profile: 7-11 -> adult -> VẪN PHẢI mở cổng tươi (không được tự lọt qua 5 phút TTL!)
    root.querySelector<HTMLButtonElement>('[data-pr-age-band="adult"]')?.click();
    await flush(25);
    expect(document.querySelector('[data-parent-gate-modal="1"]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('7-11');
    closeParentGateModal();

    // Chuyển sang Lộ trình #/path: bấm đổi nhóm tuổi [data-path-switch-age="adult"] -> PHẢI mở cổng
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();
    root.querySelector<HTMLButtonElement>('[data-path-switch-age="adult"]')?.click();
    await flush(25);
    expect(document.querySelector('[data-parent-gate-modal="1"]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('7-11');
    solveActiveParentGate();
    await flush(60);
    await waitForRouterIdle();
    expect((await ensureSettings()).ageBand).toBe('adult');

    // Vào #/parents dù vừa giải cổng modal xong -> VẪN phải bắt đầu ở trạng thái khoá [data-parent-area-locked]
    window.location.hash = '#/parents';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush(60);
    await waitForRouterIdle();
    expect(root.querySelector('[data-parent-area-locked]')).not.toBeNull();
  }, 20000);
});
