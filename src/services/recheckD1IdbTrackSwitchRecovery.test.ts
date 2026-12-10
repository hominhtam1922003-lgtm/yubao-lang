// @vitest-environment happy-dom
/**
 * Khoá hồi quy tầng Engine + Lộ trình Trung cho D1 (RECHECK-LIVE-2026-12-09):
 * 1. Tầng `db.ts` (`wrapEncryptedDb` + `isRecoverableIdbConnectionError`): khi kết nối IndexedDB
 *    bất ngờ đóng giữa phiên (`InvalidStateError: The database connection is closing.`) ở cả lượt
 *    đọc lẫn lượt ghi ngoài router (`saveSettings({ track: 'bct' })`), DB wrapper tự `resetDbHandle()`,
 *    mở lại kết nối tươi và hoàn tất đọc/ghi không văng lỗi, không mất dữ liệu.
 * 2. DOM thật `LearningPathScreen` (`[data-switch-track]`): đang đứng ở Lộ trình Trung (`co-ban`),
 *    bấm đổi sang `bct` đúng lúc IDB ném `InvalidStateError` -> tự khôi phục, đổi lộ trình thành công,
 *    không sinh unhandled rejection.
 * 3. Khi IDB lỗi dai dẳng lúc bấm `[data-switch-track]`: không ném unhandled rejection và hiển thị
 *    thông báo thân thiện để người học thử lại, màn hình vẫn sống nguyên vẹn.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { clearAllDbStores, isRecoverableIdbConnectionError, resetDbHandle } from './db';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 40) => new Promise((r) => setTimeout(r, ms));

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

describe('D1 — Tự khôi phục IDB ở tầng db.ts & đổi nhánh lộ trình Trung (LearningPathScreen)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      track: 'co-ban',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetDbHandle();
    document.body.innerHTML = '';
  });

  it('1. Tầng db.ts: gặp InvalidStateError (closing) ở cả lượt đọc & ghi của saveSettings -> tự reconnect & lưu track bct thành công', async () => {
    expect(isRecoverableIdbConnectionError(Object.assign(new Error('The database connection is closing.'), { name: 'InvalidStateError' }))).toBe(true);
    expect(isRecoverableIdbConnectionError(Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' }))).toBe(false);

    let injectedRead = false;
    let injectedWrite = false;
    const origTx = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (
      this: IDBDatabase,
      storeNames: string | Iterable<string>,
      mode?: IDBTransactionMode,
    ) {
      if (mode !== 'readwrite' && !injectedRead) {
        injectedRead = true;
        const err = new Error('The database connection is closing.');
        err.name = 'InvalidStateError';
        throw err;
      }
      if (mode === 'readwrite' && !injectedWrite) {
        injectedWrite = true;
        const err = new Error('The database connection is closing.');
        err.name = 'InvalidStateError';
        throw err;
      }
      return origTx.call(this, storeNames, mode);
    });

    const saved = await saveSettings({ track: 'bct' });
    expect(injectedRead).toBe(true);
    expect(injectedWrite).toBe(true);
    expect(saved.track).toBe('bct');

    resetDbHandle();
    const persisted = await ensureSettings();
    expect(persisted.track).toBe('bct');
  });

  it('2. DOM thật (LearningPathScreen): bấm đổi lộ trình Trung co-ban -> bct đúng lúc IDB closing -> tự khôi phục, đổi lộ trình sạch, 0 crash', async () => {
    window.location.hash = '#/path';
    const cleanup = await renderLearningPathScreen(root);
    try {
      const bctBtn = root.querySelector<HTMLElement>('[data-switch-track="bct"]');
      expect(bctBtn).not.toBeNull();

      let injectedOnce = false;
      const origTx = IDBDatabase.prototype.transaction;
      vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (
        this: IDBDatabase,
        ...args: Parameters<typeof origTx>
      ) {
        if (!injectedOnce) {
          injectedOnce = true;
          const err = new Error('The database connection is closing.');
          err.name = 'InvalidStateError';
          throw err;
        }
        return origTx.apply(this, args);
      });

      bctBtn!.click();
      await flush(120);

      expect(injectedOnce).toBe(true);
      expect(root.textContent).toContain('Đã chuyển khóa học sang');
      expect(root.textContent).not.toContain('Không tải được màn hình');
      const s = await ensureSettings();
      expect(s.track).toBe('bct');
    } finally {
      cleanup();
    }
  }, 20000);

  it('3. DOM thật (LearningPathScreen): khi IDB lỗi dai dẳng lúc bấm đổi nhánh lộ trình -> hiện thông báo thân thiện, không chết màn hình', async () => {
    window.location.hash = '#/path';
    const cleanup = await renderLearningPathScreen(root);
    try {
      const bctBtn = root.querySelector<HTMLElement>('[data-switch-track="bct"]');
      expect(bctBtn).not.toBeNull();

      vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
        const err = new Error('The database connection is closing.');
        err.name = 'InvalidStateError';
        throw err;
      });

      bctBtn!.click();
      await flush(120);

      expect(root.textContent).toContain('Chưa đổi được khóa học lúc này');
      expect(root.querySelector('[data-switch-track="bct"]')).not.toBeNull();
    } finally {
      cleanup();
    }
  }, 20000);
});
