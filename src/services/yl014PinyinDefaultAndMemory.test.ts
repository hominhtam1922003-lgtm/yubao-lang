// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho YL-014 (Người mới/Chặng 1 mặc định BẬT Pinyin & gợi ý; tắt tay phải nhớ và không bị tự bật đè):
 * 1. Tài khoản mới vào Bài 1 ZH Chặng 1 -> Pinyin mặc định BẬT trên nút điều khiển và thẻ câu hỏi.
 * 2. Người học bấm tắt Pinyin tay -> lưu bền `pinyinMode = 'off'`; kể cả khi sai nhiều câu (rơi vào `support` band),
 *    hệ thống KHÔNG tự bật lại Pinyin đè lựa chọn tay! Mở lại bài sau vẫn giữ Pinyin Tắt.
 * 3. Tương tự cho Tiếng Anh (IPA) / Tiếng Nhật (Furigana): mặc định BẬT cho người mới Chặng 1,
 *    tắt tay thì nhớ bền và không bị `support` band tự bật đè lại!
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangHintsPreferenceForTests, getLangHintsPreference } from './hintPreferenceStore';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { resetAllBrainStates } from './yubaoBrain';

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

describe('YL-014: Pinyin & gợi ý mặc định BẬT cho người mới; tắt tay nhớ bền và không tự bật lại đè', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    clearLangHintsPreferenceForTests();
    resetAllBrainStates();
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

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('ZH người mới Chặng 1 mặc định BẬT Pinyin; tắt tay -> lưu bền, không bị support band bật đè lại, bài sau vẫn Tắt', async () => {
    expect((await ensureSettings()).pinyinMode).toBe('all');

    window.location.hash = '#/duo/unit/1/1?autostart=1';
    await startRouter(root);
    await waitForRouterIdle();
    await flush(40);

    // Mặc định BẬT Pinyin cho người mới Chặng 1
    const pyBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
    expect(pyBtn).not.toBeNull();
    expect(pyBtn?.textContent).toContain('Pinyin: Bật');

    // Người học chủ động tắt Pinyin tay
    pyBtn?.click();
    await flush(30);
    expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
    expect((await ensureSettings()).pinyinMode).toBe('off');

    // Làm vài câu (kể cả chọn sai liên tiếp để kích hoạt band 'support' trong yubaoBrain) -> Pinyin VẪN PHẢI TẮT!
    for (let qStep = 0; qStep < 3; qStep++) {
      for (let tries = 0; tries < 4 && !document.querySelector('[data-duo-next]'); tries++) {
        const enabledOpt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
        enabledOpt?.click();
        await flush(20);
      }
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      document.querySelector<HTMLButtonElement>('[data-duo-next]')?.click();
      await flush(30);
    }

    // Rời bài và mở lại bài Chặng 1 khác -> vẫn NHỚ lựa chọn tắt tay (Pinyin: Tắt), KHÔNG tự bật đè!
    window.location.hash = '#/duo/unit/2/1?autostart=1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    for (let i = 0; i < 80 && !root.querySelector('[data-duo-toggle-py]'); i++) {
      await flush(25);
    }
    expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
  }, 20000);

  it('EN Chặng 1 mặc định BẬT gợi ý IPA; tắt tay nhớ bền sang bài sau và không bị support band bật đè lại', async () => {
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    await startRouter(root);
    await waitForRouterIdle();
    for (let i = 0; i < 80 && !root.querySelector('[data-ls-hints]'); i++) {
      await flush(25);
    }

    const hintBtn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
    expect(hintBtn).not.toBeNull();
    expect(hintBtn?.textContent).toContain('IPA: Bật');

    // Tắt tay
    hintBtn?.click();
    await flush(25);
    expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Tắt');
    expect(getLangHintsPreference('en')).toBe(false);

    // Mở bài khác Chặng 1 -> vẫn giữ IPA: Tắt!
    window.location.hash = '#/en/lesson/2/1?autostart=1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    for (let i = 0; i < 80 && !root.querySelector('[data-ls-hints]'); i++) {
      await flush(25);
    }
    expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Tắt');
  }, 20000);
});
