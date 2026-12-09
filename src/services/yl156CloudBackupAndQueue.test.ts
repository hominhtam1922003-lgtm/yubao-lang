// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllLocalLearningData,
  exportFullBackup,
  setAuthUserForTests,
  setCloudTransportForTests,
  syncCloudProgress,
} from './authService';
import {
  auditCloudBackupPrivacy,
  getCloudSyncStatusSnapshot,
  getPendingSyncChangeCount,
  installCloudSyncQueueHooks,
  isCloudSyncDirty,
  resetCloudSyncQueueForTests,
  scheduleAutoCloudSync,
  shouldShowSafariPostLesson1SyncPrompt,
} from './cloudSyncQueue';
import { getDb, resetDbHandle } from './db';
import { loadLangProgress, markLangStepDone } from './langProgressStore';
import { exportDuoCloudSnapshot, markDuoNodeCompleted } from './mistakeBank';
import { detectPlatformEnv } from './platformEnv';
import { addCardToSrs, readProgressAndSettingsUnlocked, recordStudyActivity, reviewCard } from './srsEngine';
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

describe('YL-156 · Bản sao tiến độ ngoài máy (backup_v3 0 sai lệch FSRS, riêng tư D-02 & cloudSyncQueue)', () => {
  let cleanupHooks: (() => void) | null = null;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetDbHandle();
    resetCloudSyncQueueForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  afterEach(() => {
    cleanupHooks?.();
    cleanupHooks = null;
    resetCloudSyncQueueForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  it('tích hợp 2 máy (Máy A → đồng bộ → xoá sạch giả lập Safari ITP → Máy B): 0 sai lệch trên 100% thẻ FSRS, XP, Gems, activeDates, completedLessons & langProgress', async () => {
    const cloudStore = new Map<string, string>();
    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const json = cloudStore.get(`${uid}/${docId}`);
        return json ? { exists: true, json } : { exists: false };
      },
      writeDoc: async (uid, docId, payload) => {
        cloudStore.set(`${uid}/${docId}`, payload.json);
      },
    });

    const user = {
      uid: 'uid-yl156-2dev',
      displayName: 'Minh Anh',
      email: 'minhanh@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email' as const,
    };

    // === MÁY A: học 1 phiên Duo + 1 bài EN + ôn 5 thẻ FSRS ===
    setAuthUserForTests(user);
    await recordStudyActivity({
      xpEarned: 40,
      gemsEarned: 5,
      completedLessonId: 's1-l1',
      activityKey: 'duo:t1:l1',
      source: 'lesson',
    });
    markDuoNodeCompleted('t1:l1');
    markLangStepDone('en', 'u1:s1');

    const sampleWords = [
      { id: 'w-001', hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn' },
      { id: 'w-002', hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi' },
      { id: 'w-003', hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt' },
      { id: 'w-004', hanzi: '吗', pinyin: 'ma', meaningVi: 'không (hỏi)' },
      { id: 'w-005', hanzi: '很', pinyin: 'hěn', meaningVi: 'rất' },
    ];
    for (const w of sampleWords) {
      await addCardToSrs({
        itemId: w.id,
        facet: 'vocab',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        tags: ['stage-1', 'core'],
      });
    }
    const dbA = await getDb();
    const cardsAInitial = await dbA.getAll('cards');
    expect(cardsAInitial.length).toBeGreaterThanOrEqual(5);
    for (const c of cardsAInitial.slice(0, 5)) {
      await reviewCard(c, 'Good');
    }

    const beforeSyncBackup = await exportFullBackup();
    const syncA = await syncCloudProgress();
    expect(syncA.ok).toBe(true);

    // Kiểm tra quyền riêng tư D-02 trên đúng payload JSON đã đẩy lên Firestore
    const uploadedRaw = cloudStore.get(`${user.uid}/backup_v3`);
    expect(uploadedRaw).toBeTruthy();
    const uploadedObj = JSON.parse(uploadedRaw!) as Record<string, unknown>;
    const privacyAudit = auditCloudBackupPrivacy(uploadedObj);
    expect(privacyAudit.ok, `Forbidden keys in cloud payload: ${privacyAudit.forbiddenKeysFound.join(', ')}`).toBe(true);
    expect(uploadedRaw).not.toContain('attemptLog');
    expect(uploadedRaw).not.toContain('rawTypedAnswer');

    // === MÔ PHỎNG SAFARI ITP XOÁ SẠCH SITE DATA & ĐỔI SANG MÁY B ===
    await clearAllLocalLearningData();
    resetDbHandle();
    // Xác nhận máy B đang trống rỗng trước khi đồng bộ
    const emptyCheck = await readProgressAndSettingsUnlocked();
    expect(emptyCheck.cards.length).toBe(0);
    expect(emptyCheck.progress.xp).toBe(0);

    setAuthUserForTests(user);
    const syncB = await syncCloudProgress();
    expect(syncB.ok).toBe(true);

    const restored = await exportFullBackup();
    expect(restored.progress.xp).toBe(beforeSyncBackup.progress.xp);
    expect(restored.progress.gems).toBe(beforeSyncBackup.progress.gems);
    expect(restored.progress.activeDates).toEqual(beforeSyncBackup.progress.activeDates);
    expect(restored.progress.completedLessons).toEqual(beforeSyncBackup.progress.completedLessons);
    expect(exportDuoCloudSnapshot().completedNodeKeys).toContain('t1:l1');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');

    // Sai lệch = 0 trên toàn bộ các trường cốt lõi của từng thẻ FSRS!
    expect(restored.cards.length).toBe(beforeSyncBackup.cards.length);
    const beforeMap = new Map(beforeSyncBackup.cards.map((c) => [c.key, c]));
    for (const rc of restored.cards) {
      const bc = beforeMap.get(rc.key);
      expect(bc).toBeTruthy();
      expect(new Date(rc.card.due).getTime()).toBe(new Date(bc!.card.due).getTime());
      expect(rc.card.stability).toBeCloseTo(bc!.card.stability, 6);
      expect(rc.card.difficulty).toBeCloseTo(bc!.card.difficulty, 6);
      expect(rc.card.reps).toBe(bc!.card.reps);
      expect(rc.card.lapses).toBe(bc!.card.lapses);
      expect(rc.card.state).toBe(bc!.card.state);
    }
  });

  it('hàng đợi cloudSyncQueue: rớt mạng giữ cờ dirty & báo pending-offline; sự kiện online tự xả và chuyển sang synced', async () => {
    let online = false;
    let writes = 0;
    setCloudTransportForTests({
      readDoc: async () => {
        if (!online) throw Object.assign(new Error('Offline'), { code: 'unavailable' });
        return { exists: false };
      },
      writeDoc: async () => {
        if (!online) throw Object.assign(new Error('Offline'), { code: 'unavailable' });
        writes += 1;
      },
    });

    expect(getCloudSyncStatusSnapshot().kind).toBe('guest-local');

    setAuthUserForTests({
      uid: 'uid-yl156-queue',
      displayName: 'Học viên',
      email: 'q@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    cleanupHooks = installCloudSyncQueueHooks({ onlineDebounceMs: 20, backoffStepsMs: [] });
    scheduleAutoCloudSync('duo:complete', { debounceMs: 20, backoffStepsMs: [] });
    expect(isCloudSyncDirty()).toBe(true);
    await new Promise((r) => setTimeout(r, 70));

    expect(writes).toBe(0);
    expect(isCloudSyncDirty()).toBe(true);
    expect(getCloudSyncStatusSnapshot().kind).toBe('pending-offline');

    // Mạng hồi phục -> bắn online -> tự động xả sạch hàng đợi
    online = true;
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 100));

    expect(writes).toBe(1);
    expect(isCloudSyncDirty()).toBe(false);
    expect(getCloudSyncStatusSnapshot().kind).toBe('synced');
  });

  it('lời nhắc mềm sau Bài 1 trên Safari tab (QĐ2 / YL-039 / YL-156): 0 chặn trước Bài 1, hiện ưu tiên sau Bài 1 cho khách', () => {
    const safariEnv = detectPlatformEnv({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
      navigatorStandalone: false,
      displayModeStandalone: false,
    });
    expect(shouldShowSafariPostLesson1SyncPrompt({ xp: 0, isSignedIn: false, env: safariEnv }).show).toBe(false);
    const afterL1 = shouldShowSafariPostLesson1SyncPrompt({ xp: 20, isSignedIn: false, env: safariEnv });
    expect(afterL1.show).toBe(true);
    expect(afterL1.highPrioritySafariTab).toBe(true);
    expect(afterL1.messageVi).toContain('7 ngày');
    expect(shouldShowSafariPostLesson1SyncPrompt({ xp: 200, isSignedIn: true, env: safariEnv }).show).toBe(false);
  });

  it('Vá Lượt 10 YL-156 (production wiring): recordStudyActivity / markDuoNodeCompleted / markLangStepDone tự kích hoạt scheduleAutoCloudSync & markCloudSyncDirty qua installCloudSyncQueueHooks rồi xả debounce', async () => {
    let writes = 0;
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {
        writes += 1;
      },
    });
    setAuthUserForTests({
      uid: 'uid-yl156-prod-hooks',
      displayName: 'Học viên thật',
      email: 'prod@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    cleanupHooks = installCloudSyncQueueHooks({
      mutationDebounceMs: 30,
      onlineDebounceMs: 20,
      backoffStepsMs: [],
    });
    expect(isCloudSyncDirty()).toBe(false);

    // Gọi các đường lưu tiến độ production THẬT (không gọi scheduleAutoCloudSync thủ công!)
    await recordStudyActivity({
      xpEarned: 15,
      gemsEarned: 2,
      completedLessonId: 's1-l2',
      activityKey: 'duo:t1:l2',
      source: 'lesson',
    });
    markDuoNodeCompleted('t1:l2');
    markLangStepDone('ja', 'u1:s1');

    // Cờ bẩn & bộ đếm thay đổi PHẢI bật ngay lập tức trước khi debounce xả
    expect(isCloudSyncDirty()).toBe(true);
    expect(getPendingSyncChangeCount()).toBeGreaterThanOrEqual(3);
    expect(writes).toBe(0);

    // Chờ hết debounce 30ms -> gom thành đúng 1 lần đẩy cloud & dọn sạch cờ dirty!
    await new Promise((r) => setTimeout(r, 90));
    expect(writes).toBe(1);
    expect(isCloudSyncDirty()).toBe(false);
    expect(getCloudSyncStatusSnapshot().kind).toBe('synced');
  });
});
