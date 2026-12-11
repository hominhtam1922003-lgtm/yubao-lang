// @vitest-environment happy-dom
/**
 * Test DOM UI YL-146 — Công tắc opt-in tổng hợp ẩn danh tách biệt trên `ProfileScreen` (D-02 / YL-140):
 * 1. Hồ sơ trẻ em (`ageBand: '7-11'` hoặc `'4-6'`) và hồ sơ chưa khai tuổi (`undefined`):
 *    - Công tắc `[data-pr-toggle-telemetry]` mặc định TẮT và BỊ KHOÁ CỨNG (`disabled`, `data-telemetry-locked="1"`),
 *      không thể bật kể cả khi ép click.
 * 2. Hồ sơ người lớn (`ageBand: 'adult'`):
 *    - Mặc định TẮT (`Đang tắt (mặc định)`), bấm thật `[data-pr-toggle-telemetry]` chuyển sang BẬT rồi bấm lại TẮT.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mock: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
  Object.defineProperty(window, 'localStorage', { value: mock, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mock, configurable: true, writable: true });
}

describe('YL-146: Separate Anonymous Telemetry Opt-In Toggle UI on ProfileScreen (Tab B)', () => {
  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/profile';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('hard-locks anonymous telemetry OFF (disabled) for child profile (7-11)', async () => {
    await saveSettings({ ageBand: '7-11' });
    const root = document.getElementById('app')!;
    const cleanup = await renderProfileScreen(root);
    try {
      const card = root.querySelector('[data-pr-telemetry-card]');
      const btn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]');
      const state = root.querySelector('[data-pr-telemetry-state]')?.textContent ?? '';
      expect(card?.getAttribute('data-telemetry-locked')).toBe('1');
      expect(btn?.disabled).toBe(true);
      expect(state).toContain('Khoá cứng tắt');

      // Kể cả khi gỡ disabled bằng script và click -> vẫn không thể bật
      btn!.disabled = false;
      btn!.click();
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Khoá cứng tắt');
    } finally {
      cleanup();
    }
  });

  it('defaults to OFF for explicit adult profile and toggles cleanly ON -> OFF on real DOM click', async () => {
    await saveSettings({ ageBand: 'adult' });
    const root = document.getElementById('app')!;
    const cleanup = await renderProfileScreen(root);
    try {
      const card = root.querySelector('[data-pr-telemetry-card]');
      const btn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]');
      expect(card?.getAttribute('data-telemetry-locked')).toBe('0');
      expect(btn?.disabled).toBe(false);
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang tắt');

      const passGate = () => {
        const pgModal = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
        expect(pgModal).not.toBeNull();
        pgModal!.querySelector<HTMLInputElement>('[data-pg-input]')!.value =
          pgModal!.querySelector<HTMLElement>('[data-pg-question]')!.dataset.pgExpected!;
        pgModal!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      };
      btn!.click();
      passGate();
      await new Promise((r) => setTimeout(r, 30));
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang bật');

      root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]')!.click();
      passGate();
      await new Promise((r) => setTimeout(r, 30));
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang tắt');
    } finally {
      cleanup();
    }
  });
});
