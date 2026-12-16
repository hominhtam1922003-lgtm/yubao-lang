// @vitest-environment happy-dom
/**
 * Kiểm thử hồi quy DT2-002 × YL-125:
 * Chốt hành vi band 4–6 được miễn cơ chế chống bấm bừa / đẩy câu làm lại (SessionGamingDetector + yubaoBrain):
 * - KHÔNG cần mock Date.now() (chạm nhanh thực tế ~15–20ms trong test vẫn không bị bắt lỗi `too-fast`).
 * - Không đẩy thêm câu "Làm lại cẩn thận hơn" làm phình hàng đợi từ 5 lên 24 câu.
 * - Hoàn thành trọn bài ZH và EN band 4–6 trong giới hạn bước ngắn, 0 cảnh báo người lớn, 0 `suspiciousGuessCount`.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { resetViPromptSpeakStatsForTests } from './earlyLearnerAdapter';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { getLangBrainState, resetBrainStoreForTests } from './yubaoBrain';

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

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

describe('DT2-002 × YL-125: Band 4–6 miễn chống bấm bừa — không phình hàng đợi 24 câu khi chạm nhanh thật', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetViPromptSpeakStatsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    resetBrainStoreForTests();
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

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('hoàn thành trọn bài ZH band 4–6 với thao tác chạm nhanh thật (~20ms, KHÔNG mock Date.now) mà không bị đẩy câu làm lại', async () => {
    window.location.hash = '#/duo/unit/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    await flush(35);

    const startBtn = root.querySelector<HTMLButtonElement>('[data-start-after-grammar]');
    expect(startBtn).not.toBeNull();
    startBtn?.click();
    await flush(25);

    let stepsGuard = 0;
    let optTryIdx = 0;
    let sawAntiGuessBanner = false;
    let sawRecheckBadge = false;

    // Cố tình chạy KHÔNG có mock Date.now — mọi cú chạm đều < 100ms
    while (stepsGuard < 40) {
      stepsGuard += 1;
      if (root.textContent?.includes('Hoan hô! Bé giỏi quá!')) break;
      if (root.textContent?.includes('bấm quá nhanh') || document.body.textContent?.includes('bấm quá nhanh')) {
        sawAntiGuessBanner = true;
      }
      if (root.textContent?.includes('Làm lại cẩn thận hơn')) {
        sawRecheckBadge = true;
      }

      const optBtns = root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]');
      const mpLefts = root.querySelectorAll<HTMLButtonElement>('[data-mp-left]');
      if (optBtns.length > 0) {
        const enabledOpts = Array.from(optBtns).filter((b) => !b.disabled);
        const pick = enabledOpts[optTryIdx % Math.max(1, enabledOpts.length)];
        optTryIdx += 1;
        pick?.click();
        await flush(15);
      } else if (mpLefts.length > 0) {
        for (const lBtn of Array.from(mpLefts)) {
          const id = lBtn.dataset.mpLeft ?? '';
          const rBtn = root.querySelector<HTMLButtonElement>(`[data-mp-right="${CSS.escape(id)}"]`);
          lBtn.click();
          rBtn?.click();
          await flush(10);
        }
      }

      const nextBarBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
      if (nextBarBtn) {
        optTryIdx = 0;
        nextBarBtn.click();
        await flush(20);
      }
    }

    for (let w = 0; w < 40 && !root.textContent?.includes('Hoan hô! Bé giỏi quá!'); w++) {
      await flush(25);
    }

    expect(sawAntiGuessBanner).toBe(false);
    expect(sawRecheckBadge).toBe(false);
    expect(root.textContent).toContain('Hoan hô! Bé giỏi quá!');
    expect(stepsGuard).toBeLessThan(40);
    expect(getLangBrainState('zh').suspiciousGuessCount ?? 0).toBe(0);
  }, 15000);

  it('hoàn thành bài EN band 4–6 với thao tác chạm nhanh thật (~20ms, KHÔNG mock Date.now) không bị chống bấm bừa', async () => {
    await saveSettings({ activeLang: 'en', ageBand: '4-6', startingLevel: 1, onboardingDone: true });
    window.location.hash = '#/en/lesson/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    for (let i = 0; i < 150 && !root.querySelector('[data-lang-start]'); i++) {
      await flush(30);
    }

    root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
    for (let i = 0; i < 60 && !root.querySelector('[data-ls-opt], [data-lmp-l]'); i++) {
      await flush(20);
    }

    let stepsGuard = 0;
    let idleSpins = 0;
    let optTryIdx = 0;
    let sawAntiGuessBanner = false;
    let sawRecheckBadge = false;

    while (stepsGuard < 35 && idleSpins < 60) {
      if (
        root.textContent?.includes('Hoan hô! Bé giỏi quá!') ||
        root.textContent?.includes('Hoàn thành') ||
        root.querySelector('[data-lang-done-home]')
      ) {
        break;
      }
      if (root.textContent?.includes('bấm quá nhanh') || document.body.textContent?.includes('bấm quá nhanh')) {
        sawAntiGuessBanner = true;
      }
      if (root.textContent?.includes('Làm lại cẩn thận hơn')) {
        sawRecheckBadge = true;
      }

      const optBtns = root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]');
      const mpLefts = root.querySelectorAll<HTMLButtonElement>('[data-lmp-l]');
      const nextBarBtnBefore = document.querySelector<HTMLButtonElement>('[data-ls-next]');
      if (optBtns.length === 0 && mpLefts.length === 0 && !nextBarBtnBefore) {
        idleSpins += 1;
        await flush(20);
        continue;
      }
      idleSpins = 0;
      stepsGuard += 1;

      if (optBtns.length > 0) {
        const enabledOpts = Array.from(optBtns).filter((b) => !b.disabled);
        const pick = enabledOpts[optTryIdx % Math.max(1, enabledOpts.length)];
        optTryIdx += 1;
        pick?.click();
        await flush(15);
      } else if (mpLefts.length > 0) {
        for (const lBtn of Array.from(mpLefts)) {
          const id = lBtn.dataset.lmpL ?? '';
          const rBtn = root.querySelector<HTMLButtonElement>(`[data-lmp-r="${CSS.escape(id)}"]`);
          lBtn.click();
          rBtn?.click();
          await flush(10);
        }
      }

      const nextBarBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
      if (nextBarBtn) {
        optTryIdx = 0;
        nextBarBtn.click();
        await flush(20);
      }
    }

    expect(sawAntiGuessBanner).toBe(false);
    expect(sawRecheckBadge).toBe(false);
    expect(stepsGuard).toBeGreaterThan(0);
    expect(stepsGuard).toBeLessThan(35);
    expect(getLangBrainState('en').suspiciousGuessCount ?? 0).toBe(0);
  }, 20000);
});
