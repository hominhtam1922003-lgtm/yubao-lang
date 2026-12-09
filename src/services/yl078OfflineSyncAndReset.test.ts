// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAllLocalLearningData,
  clearPendingOfflineSync,
  hasPendingOfflineSync,
  installOnlineSyncListener,
  setAuthUserForTests,
  setCloudTransportForTests,
  triggerBackgroundSync,
} from './authService';
import { resetDbHandle } from './db';
import { loadValidSessionDraft, saveSessionDraft } from './sessionDraft';
import { setActiveAccountScope } from './storageGuard';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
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
}

describe('YL-078 (phần Tab A) · Tự xả sync nền khi mạng hồi phục & dọn sessionDraft khi reset', () => {
  let cleanupOnline: (() => void) | null = null;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetDbHandle();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  afterEach(() => {
    cleanupOnline?.();
    cleanupOnline = null;
    vi.useRealTimers();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  it('clearAllLocalLearningData() dọn sạch sessionDraft & cờ pending sync của đúng tài khoản đang mở (không ảnh hưởng uid khác)', async () => {
    setAuthUserForTests({
      uid: 'uid-A',
      displayName: 'Bé A',
      email: 'a@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'duo',
      routeKey: 'zh:unit:t1:l1',
      lang: 'zh',
      savedAtMs: Date.now(),
      totalQuestions: 10,
      currentIdx: 3,
      questionIds: ['q1', 'q2', 'q3', 'q4'],
      stats: {
        attemptCount: 3,
        correctCount: 3,
        firstTryCorrectCount: 3,
        afterHintCorrectCount: 0,
        seenAnswerRetryCount: 0,
        skippedCount: 0,
        combo: 3,
        maxCombo: 3,
        hearts: 5,
      },
    });

    // Lưu nháp riêng cho uid-B để xác nhận cô lập
    setActiveAccountScope('uid-B');
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'duo',
      routeKey: 'zh:unit:t1:l1',
      lang: 'zh',
      savedAtMs: Date.now(),
      totalQuestions: 10,
      currentIdx: 4,
      questionIds: ['q1', 'q2', 'q3', 'q4', 'q5'],
      stats: {
        attemptCount: 4,
        correctCount: 4,
        firstTryCorrectCount: 4,
        afterHintCorrectCount: 0,
        seenAnswerRetryCount: 0,
        skippedCount: 0,
        combo: 4,
        maxCombo: 4,
        hearts: 5,
      },
    });

    // Quay về uid-A và gọi reset cục bộ
    setActiveAccountScope('uid-A');
    expect(loadValidSessionDraft('zh:unit:t1:l1')).not.toBeNull();
    await clearAllLocalLearningData();
    expect(loadValidSessionDraft('zh:unit:t1:l1')).toBeNull();
    expect(hasPendingOfflineSync()).toBe(false);

    // Nháp của uid-B còn nguyên vẹn
    setActiveAccountScope('uid-B');
    const draftB = loadValidSessionDraft('zh:unit:t1:l1');
    expect(draftB).not.toBeNull();
    expect(draftB?.kind === 'duo' && draftB.currentIdx).toBe(4);
  });

  it('hoàn thành bài lúc mất mạng đặt cờ pending; bắn sự kiện online tự gọi syncCloudProgress() và xoá cờ khi thành công', async () => {
    let onlineNow = false;
    let writeCalls = 0;

    setCloudTransportForTests({
      readDoc: async () => {
        if (!onlineNow) {
          throw Object.assign(new Error('Network offline'), { code: 'unavailable' });
        }
        return { exists: false };
      },
      writeDoc: async () => {
        if (!onlineNow) {
          throw Object.assign(new Error('Network offline'), { code: 'unavailable' });
        }
        writeCalls += 1;
      },
    });

    setAuthUserForTests({
      uid: 'uid-offline-sync',
      displayName: 'Học viên Offline',
      email: 'offline@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    cleanupOnline = installOnlineSyncListener(30);

    // 1. Hoàn thành bài lúc mất mạng -> sync thất bại, cờ pending được bật
    const failRes = await triggerBackgroundSync('test:offline-finish');
    expect(failRes.ok).toBe(false);
    expect(hasPendingOfflineSync()).toBe(true);
    expect(writeCalls).toBe(0);

    // 2. Mạng hồi phục -> bắn sự kiện 'online' -> tự động xả sync nền sau debounce & xoá cờ pending
    onlineNow = true;
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 120));

    expect(writeCalls).toBe(1);
    expect(hasPendingOfflineSync()).toBe(false);

    // 3. Bắn 'online' lần nữa khi không còn pending -> không gọi thừa
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 80));
    expect(writeCalls).toBe(1);

    clearPendingOfflineSync();
  });
});
