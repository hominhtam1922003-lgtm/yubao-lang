// @vitest-environment happy-dom
/**
 * Hồi quy MỚI-12D (phía Engine Consumer — Tab A):
 * Khẳng định đúng nghĩa OPT-IN cho `settings.anonymousContentTelemetryOptIn` trên CẢ 3 NGÔN NGỮ (ZH/EN/JA):
 *  1. Mặc định TẮT (`undefined` hoặc `false`) dù là người lớn: hoàn thành phiên ở cả ZH/EN/JA -> 0 bucket được thu.
 *  2. Chỉ thu khi người lớn CHỦ ĐỘNG BẬT (`ageBand: 'adult'`, `anonymousContentTelemetryOptIn: true`):
 *     `buildSessionDiagnosticSummary()` gom bucket ẩn danh sạch cho ZH/EN/JA (`0` uid, `0` chosen, `0` promptPreview, `0` gọi mạng D-14).
 *  3. Tắt là DỪNG HẲN & XOÁ NGAY: `saveSettings({ anonymousContentTelemetryOptIn: false })` xoá sạch outbox NGAY LẬP TỨC
 *     (trước cả khi mở phiên mới), và các phiên học tiếp theo sau khi tắt tiếp tục thu `0` bucket.
 *  4. Hồ sơ trẻ em (`4-6` / `7-11` / `12+` / chưa khai tuổi): khoá cứng `false` kể cả khi ép giá trị -> outbox luôn rỗng.
 *  5. Không tồn tại khoá mồ côi `'yubao-anonymous-telemetry-optin-v1'` ở bất kỳ tệp engine nào trong `src/services/`.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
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

describe('MỚI-12D (phía Engine Tab A): Đúng nghĩa opt-in cho settings.anonymousContentTelemetryOptIn (ZH/EN/JA)', () => {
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

  it('1. Mặc định TẮT (chưa bật opt-in): học xong cả 3 ngôn ngữ ZH/EN/JA vẫn thu ĐÚNG 0 bucket & không ghi khoá outbox', async () => {
    await saveSettings({ ageBand: 'adult' }); // anonymousContentTelemetryOptIn mặc định undefined/false
    for (const [lang, itemId] of [
      ['zh', 'w-001'],
      ['en', 'en-s1-u1-1'],
      ['ja', 'ja-u1-x1'],
    ] as const) {
      const ev = await appendAttemptEvent({
        sessionId: `moi12d-default-off-${lang}`,
        lang,
        itemId,
        kind: 'listen-tap',
        chosen: 'wrong',
        expected: 'right',
        correct: false,
        diagTag: 'phonetic-near',
      });
      buildSessionDiagnosticSummary([ev], []);
    }
    await flush(50);
    expect(getAnonymousTelemetryOutbox()).toEqual([]);
    expect(localStorage.getItem('yubao-anon-telemetry-outbox-v1')).toBeNull();
  });

  it('2. Chỉ thu khi người lớn BẬT opt-in (đủ ZH/EN/JA, 0 PII, 0 gọi mạng) & TẮT là DỪNG HẲN + XOÁ NGAY lập tức', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: true });
    for (const [lang, itemId] of [
      ['zh', 'w-010'],
      ['en', 'en-s1-u1-2'],
      ['ja', 'ja-u1-x2'],
    ] as const) {
      const ev = await appendAttemptEvent({
        sessionId: `moi12d-adult-on-${lang}`,
        lang,
        itemId,
        kind: 'listen-tap',
        chosen: 'đáp án nhạy cảm của user',
        expected: 'target',
        correct: false,
        diagTag: lang === 'zh' ? 'tone-only' : 'phonetic-near',
        promptPreview: 'Câu nhạy cảm riêng tư',
      });
      buildSessionDiagnosticSummary([ev], []);
    }
    await flush(60);

    const outbox = getAnonymousTelemetryOutbox();
    expect(outbox.length).toBe(3);
    expect(new Set(outbox.map((b) => b.lang))).toEqual(new Set(['zh', 'en', 'ja']));
    const serialized = JSON.stringify(outbox);
    expect(serialized).not.toContain('đáp án nhạy cảm');
    expect(serialized).not.toContain('Câu nhạy cảm');
    expect(serialized).not.toContain('uid');
    expect(fetchSpy).not.toHaveBeenCalled();

    // Tắt công tắc trong saveSettings -> PHẢI xoá sạch outbox NGAY LẬP TỨC (chưa cần chạy phiên mới!)
    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: false });
    expect(getAnonymousTelemetryOutbox()).toEqual([]);

    // Các phiên tiếp theo sau khi tắt tuyệt đối KHÔNG thu lại bất kỳ bucket nào
    const evAfterOff = await appendAttemptEvent({
      sessionId: 'moi12d-after-off',
      lang: 'zh',
      itemId: 'w-011',
      kind: 'listen-hanzi',
      chosen: 'x',
      expected: 'y',
      correct: false,
      diagTag: 'tone-only',
    });
    buildSessionDiagnosticSummary([evAfterOff], []);
    await flush(50);

    expect(getAnonymousTelemetryOutbox()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('3. Hồ sơ trẻ em (4-6 / 7-11 / 12+ / chưa khai tuổi) luôn khoá cứng OFF & chuyển từ người lớn sang trẻ em xoá ngay outbox', async () => {
    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: true });
    const ev = await appendAttemptEvent({
      sessionId: 'moi12d-child-lock',
      lang: 'en',
      itemId: 'en-s1-u1-1',
      kind: 'listen-tap',
      chosen: 'hi',
      expected: 'hello',
      correct: false,
      diagTag: 'phonetic-near',
    });
    buildSessionDiagnosticSummary([ev], []);
    await flush(50);
    expect(getAnonymousTelemetryOutbox().length).toBe(1);

    // Đổi sang hồ sơ trẻ em -> saveSettings ép opt-in = false & xoá sạch outbox ngay lập tức!
    const childSettings = await saveSettings({ ageBand: '7-11', anonymousContentTelemetryOptIn: true });
    expect(childSettings.anonymousContentTelemetryOptIn).toBe(false);
    expect(getAnonymousTelemetryOutbox()).toEqual([]);

    for (const ageBand of ['4-6', '7-11', '12+', undefined] as const) {
      const res = collectAnonymousTelemetryOutboxFromEvents([ev], {
        ageBand,
        anonymousContentTelemetryOptIn: true,
      });
      expect(res.optedIn).toBe(false);
      expect(res.totalBuckets).toBe(0);
      expect(getAnonymousTelemetryOutbox()).toEqual([]);
    }
  });

  it('4. Quét tĩnh src/services/ (trừ *.test.ts): 0 tệp engine dùng khoá mồ côi yubao-anonymous-telemetry-optin-v1', () => {
    const servicesDir = path.resolve(process.cwd(), 'src/services');
    const hits: string[] = [];
    for (const name of fs.readdirSync(servicesDir)) {
      if (!name.endsWith('.ts') || name.endsWith('.test.ts')) continue;
      const content = fs.readFileSync(path.join(servicesDir, name), 'utf8');
      if (content.includes('yubao-anonymous-telemetry-optin-v1')) {
        hits.push(name);
      }
    }
    expect(hits).toEqual([]);
  });
});
