// @vitest-environment happy-dom
/**
 * Cổng đối chiếu tổng hợp cho Tab A (MỚI-12A & MỚI-12B dịch vụ + không nuốt mã lỗi Firebase):
 * 1. `adaptiveLessonGenerator.ts`: 0 token `ɒ` (và họ RP `ɐ/ɵ/ʉ`) trên toàn tệp & trên cả 3 band
 *    `support`/`optimal`/`challenge` của `generateAdaptiveLesson('en')`.
 * 2. `authService.ts` & `securityGuard.ts`:
 *    - 0 chuỗi hiển thị cho người dùng còn văn hành chính / thuật ngữ kỹ thuật (kèm ca gieo lỗi thử răng).
 *    - `mapFirebaseError` nhận diện đúng cả `{ code }` lẫn `new Error('Firebase: Error (auth/...).')`,
 *      trả văn phong thân thiện và không lộ `(auth/...)` thô ra câu hiển thị người học.
 *    - 0 mã lỗi Firebase nào bị nuốt trên mọi đường dịch vụ (`syncCloudProgress`, `resetAllProgressAndCloud`,
 *      `deleteAccountCompletely` bước 1 & 2, `signOutAccountSafely`, `signInWithGoogle`, `sendPhoneSmsOtp`):
 *      mã nguyên văn luôn được giữ trong `code`/`firebaseCode`/`syncErrorCode`, log `console.*`, và `getAuthDiagnostics()`.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateAdaptiveLesson } from './adaptiveLessonGenerator';
import {
  clearAuthDiagnostics,
  deleteAccountCompletely,
  getLastAuthDiagnostic,
  mapFirebaseError,
  resetAllProgressAndCloud,
  resetPhoneRecaptcha,
  sendPhoneSmsOtp,
  setAuthUserForTests,
  setCloudTransportForTests,
  setGoogleAuthDriverForTests,
  setPhoneAuthDriverForTests,
  signInWithGoogle,
  signOutAccountSafely,
  syncCloudProgress,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { validateAndSanitizeBackup } from './securityGuard';
import { resetStorageDiagnosticsForTests } from './storageGuard';

const REPO_ROOT = process.cwd();

const BUREAUCRATIC_OR_TECH_RULES: Array<{ label: string; re: RegExp }> = [
  { label: 'vui lòng', re: /vui lòng/i },
  { label: 'không hợp lệ', re: /không hợp lệ/i },
  { label: 'bị từ chối', re: /bị từ chối/i },
  { label: '524.288 ký tự', re: /524\.288\s*ký tự/i },
  { label: 'UTF-8', re: /\bUTF-8\b/i },
  { label: 'kẹp biên', re: /kẹp biên/i },
  { label: 'Firestore Rules', re: /Firestore Rules/i },
  { label: 'Firebase Console', re: /Firebase Console/i },
  { label: 'reCAPTCHA', re: /\breCAPTCHA\b/ },
  { label: 'điều kiện trạng thái', re: /điều kiện trạng thái/i },
  { label: 'gói Blaze', re: /gói Blaze/i },
  { label: 'Authorized domains', re: /Authorized domains/i },
  { label: 'Prototype Pollution', re: /Prototype Pollution/i },
  { label: 'thao tác hơi nhanh', re: /thao tác hơi nhanh/i },
  { label: 'không còn hiệu lực', re: /không còn hiệu lực/i },
  { label: 'trường lạ/thiếu', re: /trường lạ\/thiếu/i },
];

function stripCommentsAndInternalLogs(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/console\.(?:warn|error|info|log)\([^;]*\);?/g, '')
    .replace(/new Error\('reCAPTCHA[^']*'\)/g, "new Error('')")
    .replace(/'reCAPTCHA render'/g, "''");
}

function findBureaucraticCopy(src: string): string[] {
  const cleaned = stripCommentsAndInternalLogs(src);
  return BUREAUCRATIC_OR_TECH_RULES.filter((r) => r.re.test(cleaned)).map((r) => r.label);
}

function installMemoryStorage(): void {
  const mem = new Map<string, string>();
  const store: Storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('Đợt mới Tab A — Khoá 0 token ɒ & văn phong thân thiện + 0 nuốt mã lỗi Firebase trong tầng dịch vụ', () => {
  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearAuthDiagnostics();
    resetPhoneRecaptcha(true);
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    setGoogleAuthDriverForTests(null);
    setPhoneAuthDriverForTests(null);
    await clearAllDbStores();
  });

  afterEach(() => {
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    setGoogleAuthDriverForTests(null);
    setPhoneAuthDriverForTests(null);
    resetPhoneRecaptcha(true);
    vi.restoreAllMocks();
  });

  it('1. adaptiveLessonGenerator.ts: 0 token ɒ (dòng 77/81 & toàn tệp), giữ chuẩn GenAm nhất quán', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'src/services/adaptiveLessonGenerator.ts'), 'utf8');
    expect(src.match(/ɒ/g) ?? []).toEqual([]);
    expect(src.match(/[ɒɐɵʉ]/g) ?? []).toEqual([]);
    expect(src).toContain('/kʊd aɪ hæv ən aɪst ˈkɔːfi, pliːz/');
    expect(src).toContain('/lɛt ʌs əˈlaɪn ɑːn ðə ˈprɑːdʒɛkt ˈtaɪmlaɪn/');
    expect(src).toContain('/frʌm maɪ pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər/');

    const lesson = generateAdaptiveLesson('en');
    expect(lesson.items.length).toBeGreaterThanOrEqual(2);
    for (const item of lesson.items) {
      expect(item.pinyinOrReading).not.toMatch(/[ɒɐɵʉ]/);
    }
  });

  it('2. Quét tĩnh authService.ts & securityGuard.ts: 0 văn hành chính/thuật ngữ kỹ thuật + thử răng gieo lỗi', () => {
    for (const rel of ['src/services/authService.ts', 'src/services/securityGuard.ts']) {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(findBureaucraticCopy(src), `${rel} còn chuỗi hành chính/kỹ thuật`).toEqual([]);
    }

    // Gieo lỗi thử răng: bắt ngay cả văn hành chính lẫn thuật ngữ nội bộ
    expect(
      findBureaucraticCopy(`return 'Vui lòng kiểm tra Firestore Rules trên Firebase Console (gói Blaze)';`),
    ).toEqual(['vui lòng', 'Firestore Rules', 'Firebase Console', 'gói Blaze']);

    // Kiểm tra runtime mọi nhánh chính của securityGuard trả tiếng Việt thân thiện
    const samples = [
      validateAndSanitizeBackup('', true),
      validateAndSanitizeBackup('x'.repeat(600_000), true),
      validateAndSanitizeBackup('{"__proto__":{"a":1}}', true),
      validateAndSanitizeBackup('{bad json', true),
      validateAndSanitizeBackup(JSON.stringify({ version: 9, progress: {}, settings: {} }), false),
    ];
    for (const res of samples) {
      expect(res.ok).toBe(false);
      expect(findBureaucraticCopy(res.error ?? '')).toEqual([]);
      expect((res.error ?? '').length).toBeGreaterThan(20);
    }
  });

  it('3. mapFirebaseError nhận diện đúng cả { code } lẫn Error("Firebase: Error (auth/...).") mà không lộ mã thô ra câu người học', () => {
    const errObjMsg = mapFirebaseError({ code: 'auth/billing-not-enabled' });
    const wrappedMsg = mapFirebaseError(new Error('Firebase: Error (auth/billing-not-enabled).'));
    expect(wrappedMsg).toBe(errObjMsg);
    expect(wrappedMsg).not.toContain('auth/billing-not-enabled');
    expect(wrappedMsg).not.toContain('Blaze');
    expect(findBureaucraticCopy(wrappedMsg)).toEqual([]);

    const wrappedFs = mapFirebaseError(new Error('Firebase: Error (firestore/permission-denied).'));
    expect(wrappedFs).toBe(mapFirebaseError({ code: 'permission-denied' }));
    expect(wrappedFs).not.toContain('Firestore Rules');
    expect(findBureaucraticCopy(wrappedFs)).toEqual([]);
  });

  it('4. 0 mã lỗi Firebase bị nuốt trên MỌI đường dịch vụ (sync, reset, delete account bước 1&2, signOut, Google, SMS)', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    setAuthUserForTests({
      uid: 'u-preserve-1',
      displayName: 'Minh An',
      email: 'minhan@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'google',
    });

    // (a) syncCloudProgress: lỗi Firestore bọc trong message không có .code -> vẫn giữ nguyên mã firestore/permission-denied
    setCloudTransportForTests({
      readDoc: async () => {
        throw new Error('Firebase: Error (firestore/permission-denied).');
      },
      writeDoc: async () => {},
    });
    const syncRes = await syncCloudProgress();
    expect(syncRes.ok).toBe(false);
    expect(syncRes.code).toBe('firestore/permission-denied');
    expect(findBureaucraticCopy(syncRes.error ?? '')).toEqual([]);
    expect(getLastAuthDiagnostic()?.flow).toBe('cloud-sync');
    expect(getLastAuthDiagnostic()?.code).toBe('firestore/permission-denied');

    // (b) resetAllProgressAndCloud: lỗi firestore/unavailable -> giữ nguyên code trong return & diagnostic
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {
        throw Object.assign(new Error('Unavailable'), { code: 'firestore/unavailable' });
      },
      deleteDoc: async () => {},
    });
    const resetRes = await resetAllProgressAndCloud();
    expect(resetRes.ok).toBe(false);
    expect(resetRes.code).toBe('firestore/unavailable');
    expect(findBureaucraticCopy(resetRes.error ?? '')).toEqual([]);
    expect(getLastAuthDiagnostic()?.flow).toBe('cloud-reset');
    expect(getLastAuthDiagnostic()?.code).toBe('firestore/unavailable');

    // (c) deleteAccountCompletely bước 1 (xoá cloud lỗi) -> giữ contract code + raw firebaseCode
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
      deleteDoc: async () => {
        throw Object.assign(new Error('Permission denied'), { code: 'firestore/permission-denied' });
      },
    });
    const delStep1 = await deleteAccountCompletely();
    expect(delStep1.ok).toBe(false);
    if (!delStep1.ok) {
      expect(delStep1.code).toBe('cloud-delete-failed');
      expect(delStep1.firebaseCode).toBe('firestore/permission-denied');
      expect(findBureaucraticCopy(delStep1.error)).toEqual([]);
    }
    expect(getLastAuthDiagnostic()?.flow).toBe('account-delete');
    expect(getLastAuthDiagnostic()?.code).toBe('firestore/permission-denied');

    // (d) deleteAccountCompletely bước 2 (auth/requires-recent-login) -> giữ nguyên firebaseCode
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
      deleteDoc: async () => {},
    });
    const delStep2 = await deleteAccountCompletely({
      testDeleteAuthUser: async () => {
        throw new Error('Firebase: Error (auth/requires-recent-login).');
      },
    });
    expect(delStep2.ok).toBe(false);
    if (!delStep2.ok) {
      expect(delStep2.code).toBe('requires-recent-login');
      expect(delStep2.firebaseCode).toBe('auth/requires-recent-login');
      expect(findBureaucraticCopy(delStep2.error)).toEqual([]);
    }
    expect(getLastAuthDiagnostic()?.flow).toBe('account-delete');
    expect(getLastAuthDiagnostic()?.code).toBe('auth/requires-recent-login');

    // (e) signOutAccountSafely: đồng bộ trước khi thoát gặp firestore/deadline-exceeded -> giữ syncErrorCode
    setCloudTransportForTests({
      readDoc: async () => {
        throw Object.assign(new Error('Deadline exceeded'), { code: 'firestore/deadline-exceeded' });
      },
      writeDoc: async () => {},
    });
    const signOutRes = await signOutAccountSafely({ syncTimeoutMs: 2000 });
    expect(signOutRes.ok).toBe(false);
    expect(signOutRes.blockedByUnsyncedData).toBe(true);
    expect(signOutRes.syncErrorCode).toBe('firestore/deadline-exceeded');
    expect(findBureaucraticCopy(signOutRes.syncError ?? '')).toEqual([]);

    // (f) Google popup & SMS OTP vẫn giữ nguyên văn error.code + câu thân thiện
    setGoogleAuthDriverForTests({
      signInWithPopup: async () => {
        throw Object.assign(new Error('Unauthorized domain'), { code: 'auth/unauthorized-domain' });
      },
      signInWithRedirect: async () => {},
      getRedirectResult: async () => null,
    });
    const gRes = await signInWithGoogle({ forceMode: 'popup' });
    expect(gRes.ok).toBe(false);
    expect(gRes.code).toBe('auth/unauthorized-domain');
    expect(findBureaucraticCopy(gRes.error ?? '')).toEqual([]);

    const host = document.createElement('div');
    document.body.appendChild(host);
    setPhoneAuthDriverForTests({
      renderRecaptcha: async () => ({ clear: vi.fn() }),
      signInWithPhoneNumber: async () => {
        throw Object.assign(new Error('Billing not enabled'), { code: 'auth/billing-not-enabled' });
      },
    });
    const smsRes = await sendPhoneSmsOtp('0912345678', host);
    expect(smsRes.ok).toBe(false);
    expect(smsRes.code).toBe('auth/billing-not-enabled');
    expect(findBureaucraticCopy(smsRes.error ?? '')).toEqual([]);
    expect(getLastAuthDiagnostic()?.code).toBe('auth/billing-not-enabled');
    host.remove();

    expect(errSpy).toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });
});
