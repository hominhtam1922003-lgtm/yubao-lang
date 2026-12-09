// @vitest-environment happy-dom
/**
 * Hồi quy MỚI-12D (phía Engine Consumer — Tab A):
 * Chứng minh `settings.anonymousContentTelemetryOptIn` có thành phần tiêu thụ production thật
 * (`syncAnonymousTelemetryOutboxForSession` -> `collectAnonymousTelemetryOutboxFromEvents` -> `buildAnonymousTelemetryBatch`)
 * được nối vào cuối mỗi buổi học (`buildSessionDiagnosticSummary`):
 *  1. Người lớn bật opt-in (`ageBand: 'adult'`, `anonymousContentTelemetryOptIn: true`):
 *     outbox cục bộ gom đúng bucket ẩn danh (`0` uid, `0` chosen, `0` promptPreview, `0` gọi mạng theo D-14).
 *  2. Người lớn tắt opt-in (`anonymousContentTelemetryOptIn: false`): xoá sạch outbox ngay lập tức.
 *  3. Hồ sơ trẻ em (`7-11`, `4-6`, chưa khai tuổi): khoá cứng `false` kể cả khi ép giá trị -> outbox luôn rỗng.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appendAttemptEvent,
  buildSessionDiagnosticSummary,
  clearAttemptLogsForScope,
  resetPersistedWeaknessSessionCacheForTests,
} from './attemptLogService';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import {
  clearAnonymousTelemetryOutbox,
  collectAnonymousTelemetryOutboxFromEvents,
  getAnonymousTelemetryOutbox,
} from './weaknessProfile';

function installCleanStorage() {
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

const flush = (ms = 40) => new Promise((r) => setTimeout(r, ms));

describe('MỚI-12D (phía Engine Tab A): Thành phần tiêu thụ thật cho settings.anonymousContentTelemetryOptIn', () => {
  beforeEach(async () => {
    installCleanStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    resetPersistedWeaknessSessionCacheForTests();
    clearAnonymousTelemetryOutbox();
    await clearAllDbStores();
    await clearAttemptLogsForScope();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('1. Người lớn bật opt-in: buildSessionDiagnosticSummary() tự gom bucket ẩn danh 0 PII, 0 gọi mạng; tắt opt-in thì xoá sạch outbox', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: true });
    const ev = await appendAttemptEvent({
      sessionId: 'moi12d-adult-on',
      lang: 'zh',
      itemId: 'w-010',
      kind: 'listen-hanzi',
      chosen: 'đáp án nhạy cảm của user',
      expected: '好',
      correct: false,
      diagTag: 'tone-only',
      promptPreview: 'Câu nhạy cảm riêng tư',
    });

    buildSessionDiagnosticSummary([ev], []);
    await flush(50);

    const outbox = getAnonymousTelemetryOutbox();
    expect(outbox.length).toBe(1);
    expect(outbox[0].itemId).toBe('w-010');
    expect(outbox[0].attempts).toBe(1);
    expect(outbox[0].wrong).toBe(1);
    const serialized = JSON.stringify(outbox);
    expect(serialized).not.toContain('đáp án nhạy cảm');
    expect(serialized).not.toContain('Câu nhạy cảm');
    expect(serialized).not.toContain('uid');
    expect(fetchSpy).not.toHaveBeenCalled();

    // Tắt công tắc -> phiên kế tự xoá sạch outbox ngay lập tức
    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: false });
    const ev2 = await appendAttemptEvent({
      sessionId: 'moi12d-adult-off',
      lang: 'zh',
      itemId: 'w-011',
      kind: 'listen-hanzi',
      chosen: 'x',
      expected: 'y',
      correct: true,
    });
    buildSessionDiagnosticSummary([ev2], []);
    await flush(50);

    expect(getAnonymousTelemetryOutbox()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('2. Hồ sơ trẻ em (7-11 / 4-6 / chưa khai tuổi) luôn khoá cứng OFF & outbox rỗng kể cả khi cố truyền opt-in=true', async () => {
    const ev = await appendAttemptEvent({
      sessionId: 'moi12d-child',
      lang: 'en',
      itemId: 'en-s1-u1-1',
      kind: 'listen-tap',
      chosen: 'hi',
      expected: 'hello',
      correct: false,
      diagTag: 'phonetic-near',
    });

    for (const ageBand of ['7-11', '4-6', undefined] as const) {
      const res = collectAnonymousTelemetryOutboxFromEvents([ev], {
        ageBand,
        anonymousContentTelemetryOptIn: true,
      });
      expect(res.optedIn).toBe(false);
      expect(res.totalBuckets).toBe(0);
      expect(getAnonymousTelemetryOutbox()).toEqual([]);
    }
  });
});
