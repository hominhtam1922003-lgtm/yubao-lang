// @vitest-environment happy-dom
/**
 * Cổng khoá MỚI-12D (PA1 — Gaia chốt):
 * 1. Gỡ triệt để khoá mồ côi `TELEMETRY_OPTIN_KEY` (`yubao-anonymous-telemetry-optin-v1`) trên TOÀN BỘ `src/` (trừ `*.test.ts`).
 * 2. Công tắc `[data-pr-toggle-telemetry]` trên `ProfileScreen` nối thẳng vào `saveSettings({ anonymousContentTelemetryOptIn })`
 *    (lưu nhãn cục bộ bền vững qua reload, tắt là xoá ngay outbox cục bộ).
 * 3. Sau `resetAllProgressAndCloud()`, hồ sơ Người lớn KHÔNG bị khoá tắt công tắc thống kê ẩn danh — vẫn bật/tắt & lưu thật qua `saveSettings()`.
 * 4. Hồ sơ trẻ em (`7-11`) luôn khoá cứng tắt (`disabled`, `data-telemetry-locked="1"`, `anonymousContentTelemetryOptIn !== true`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { resetAllProgressAndCloud, setAuthUserForTests } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureSettings, saveSettings } from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import {
  collectAnonymousTelemetryOutboxFromEvents,
  getAnonymousTelemetryOutbox,
} from './weaknessProfile';

const REPO_ROOT = process.cwd();

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

function walkTsNonTest(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsNonTest(abs, acc);
    else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) acc.push(abs);
  }
  return acc;
}

const flush = (ms = 40) => new Promise((r) => setTimeout(r, ms));

describe('MỚI-12D (PA1): Công tắc thống kê ẩn danh nối thật vào saveSettings + bền sau xoá tiến độ', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    setAuthUserForTests(null);
    await clearAllDbStores();
    root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(root);
    window.location.hash = '#/profile';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. 0 tệp production nào trong src/ còn tham chiếu khoá mồ côi yubao-anonymous-telemetry-optin-v1 / TELEMETRY_OPTIN_KEY', () => {
    const files = walkTsNonTest(path.join(REPO_ROOT, 'src'));
    const offenders: string[] = [];
    for (const abs of files) {
      const content = fs.readFileSync(abs, 'utf8');
      if (content.includes('yubao-anonymous-telemetry-optin-v1') || content.includes('TELEMETRY_OPTIN_KEY')) {
        offenders.push(path.relative(REPO_ROOT, abs));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('2. Bấm công tắc trên ProfileScreen lưu thật qua saveSettings, sống qua re-mount và tắt là xoá ngay outbox cục bộ', async () => {
    await saveSettings({ ageBand: 'adult' });
    const cleanup1 = await renderProfileScreen(root);
    try {
      const btn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]');
      expect(btn).not.toBeNull();
      expect(btn!.disabled).toBe(false);
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang tắt');

      const passGate = () => {
        const pgModal = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
        expect(pgModal).not.toBeNull();
        const expected = pgModal!.querySelector<HTMLElement>('[data-pg-question]')!.dataset.pgExpected!;
        pgModal!.querySelector<HTMLInputElement>('[data-pg-input]')!.value = expected;
        pgModal!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      };
      // Bấm BẬT -> qua Cổng phụ huynh (Wave 15 #6) -> lưu thật xuống settings.anonymousContentTelemetryOptIn === true
      btn!.click();
      passGate();
      await flush();
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang bật');
      expect((await ensureSettings()).anonymousContentTelemetryOptIn).toBe(true);
    } finally {
      cleanup1();
    }

    // Ghi 1 bucket outbox cục bộ khi đang BẬT
    const curSettings = await ensureSettings();
    collectAnonymousTelemetryOutboxFromEvents(
      [
        {
          id: 'ev-pa1-1',
          scope: 'guest',
          dayKey: '2026-12-10',
          sessionId: 'sess-pa1',
          lang: 'zh',
          itemId: 'zh-w-1',
          kind: 'listen-meaning',
          skill: 'listen',
          chosen: 'x',
          expected: 'y',
          correct: false,
          untaught: false,
          seenAnswerRetry: false,
          predictedP: 0.7,
          confidenceTier: 'verified',
          ts: Date.now(),
        },
      ],
      curSettings,
    );
    expect(getAnonymousTelemetryOutbox().length).toBeGreaterThan(0);

    // Tải lại màn ProfileScreen -> trạng thái vẫn Đang bật (đọc từ settings thật), bấm TẮT -> lưu false & xoá sạch outbox!
    const cleanup2 = await renderProfileScreen(root);
    try {
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang bật');
      root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]')!.click();
      const pgModal2 = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
      expect(pgModal2).not.toBeNull();
      pgModal2!.querySelector<HTMLInputElement>('[data-pg-input]')!.value =
        pgModal2!.querySelector<HTMLElement>('[data-pg-question]')!.dataset.pgExpected!;
      pgModal2!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush();
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang tắt');
      expect((await ensureSettings()).anonymousContentTelemetryOptIn).toBe(false);
      expect(getAnonymousTelemetryOutbox()).toEqual([]);
    } finally {
      cleanup2();
    }
  });

  it('3. Sau resetAllProgressAndCloud(), hồ sơ Người lớn KHÔNG bị khoá tắt công tắc & vẫn lưu thật qua saveSettings', async () => {
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    const resetRes = await resetAllProgressAndCloud();
    expect(resetRes.ok).toBe(true);

    const cleanup = await renderProfileScreen(root);
    try {
      const card = root.querySelector<HTMLElement>('[data-pr-telemetry-card]');
      const btn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]');
      expect(card?.dataset.telemetryLocked).toBe('0');
      expect(btn?.disabled).toBe(false);

      btn!.click();
      const pgModal3 = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
      expect(pgModal3).not.toBeNull();
      pgModal3!.querySelector<HTMLInputElement>('[data-pg-input]')!.value =
        pgModal3!.querySelector<HTMLElement>('[data-pg-question]')!.dataset.pgExpected!;
      pgModal3!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush();
      expect((await ensureSettings()).anonymousContentTelemetryOptIn).toBe(true);
    } finally {
      cleanup();
    }
  });
});
