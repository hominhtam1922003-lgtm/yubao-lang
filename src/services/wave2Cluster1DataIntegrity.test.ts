// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động bắt lỗi hồi quy — Khối A Đợt 2 Cụm 1 (Toàn vẹn dữ liệu):
 * - DT2-056: Chống nuốt lỗi localStorage im lặng (đệm RAM, bộ đếm rơi, banner cảnh báo UI, phục hồi khi storage mở lại).
 * - DT2-057: Merge CRDT không hồi sinh gems đã tiêu, cộng XP 2 nhánh không mất/không lặp, placedStage 2 chiều,
 *            merge settings theo trường (H84/H87), cô lập tài khoản khi đăng xuất/đổi user (H47/H79).
 * - DT2-058: Cấm ghi đè backup cloud hỏng / version > 2 / trường schema lạ; không trộn duoState máy hiện tại khi file thiếu duoState.
 * - DT2-077: Chống đua lost-update trong-tab (5/5), xuyên-tab với Web Locks (10/10) và đua học tiếp trong lúc sync đang bay (ZH/EN/JA + FSRS).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import {
  clearAllLocalLearningData,
  CLOUD_BACKUP_DOC_ID,
  exportFullBackup,
  getAuthState,
  mergeFullBackups,
  setAuthUserForTests,
  setCloudTransportForTests,
  setLocalOwnerUid,
  signOutAccount,
  syncCloudProgress,
  type LangCloudBackup,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  applyLangPlacementStage,
  loadLangProgress,
  markLangStepDone,
  mergeMultiLangCloudSnapshots,
  recordLangMistake,
} from './langProgressStore';
import {
  getClaimedPathChests,
  getDuoCompletedNodeKeys,
  listMistakes,
  markDuoNodeCompleted,
  markPathChestClaimed,
  recordMistake,
} from './mistakeBank';
import { signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import {
  addCardToSrs,
  earnGems,
  ensureProgress,
  ensureSettings,
  getAllCards,
  recordStudyActivity,
  reviewCard,
  saveSettings,
  spendGems,
} from './srsEngine';
import {
  flushRamBufferToStorage,
  getStorageDiagnostics,
  resetStorageDiagnosticsForTests,
  setDeviceIdForTests,
} from './storageGuard';
import { recordBrainAttempt, resetBrainStoreForTests } from './yubaoBrain';

const ROOT = path.resolve(__dirname, '..', '..');

function installMemoryLocalStorage() {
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
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: store });
  Object.defineProperty(window, 'localStorage', { configurable: true, writable: true, value: store });
  return map;
}

function installBlockedLocalStorage() {
  const blocked: Storage = {
    get length() {
      return 0;
    },
    clear() {
      throw new DOMException('Storage blocked (Safari Private / Block All Cookies)', 'SecurityError');
    },
    getItem() {
      throw new DOMException('Storage blocked', 'SecurityError');
    },
    key() {
      return null;
    },
    removeItem() {
      throw new DOMException('Storage blocked', 'SecurityError');
    },
    setItem() {
      throw new DOMException('Storage blocked', 'SecurityError');
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: blocked });
  Object.defineProperty(window, 'localStorage', { configurable: true, writable: true, value: blocked });
}

function createSharedWebLocksPolyfill() {
  const tails = new Map<string, Promise<void>>();
  return {
    async request<T>(name: string, _opts: { mode?: 'exclusive' | 'shared' }, cb: () => Promise<T> | T): Promise<T> {
      const prev = tails.get(name) ?? Promise.resolve();
      let release!: () => void;
      const next = new Promise<void>((resolve) => {
        release = resolve;
      });
      const chained = prev.then(() => next);
      tails.set(name, chained);
      await prev;
      try {
        return await cb();
      } finally {
        release();
        if (tails.get(name) === chained) tails.delete(name);
      }
    },
  };
}

describe('Khối A Đợt 2 Cụm 1 — Toàn vẹn dữ liệu (DT2-056, DT2-057, DT2-058, DT2-077)', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetBrainStoreForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setDeviceIdForTests('dev-primary');
    resetDbHandle();
    await clearAllDbStores();
    await clearAllLocalLearningData();
    setLocalOwnerUid(null);
    resetStorageDiagnosticsForTests();
  });

  afterEach(() => {
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    vi.restoreAllMocks();
  });

  it('DT2-056: khi localStorage bị chặn, app KHÔNG nuốt lỗi im lặng — tăng bộ đếm, giữ tiến độ EN/JA/ZH trong RAM, hiện banner cảnh báo & xả lại khi storage hồi phục', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    installBlockedLocalStorage();

    markLangStepDone('en', 'u1:s1');
    markLangStepDone('ja', 'u1:s1');
    recordMistake({ id: 'w-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
    recordBrainAttempt({ lang: 'zh', questionKind: 'listen-meaning', ok: true });

    const diag = getStorageDiagnostics();
    expect(diag.degraded).toBe(true);
    expect(diag.writeFailureCount).toBeGreaterThanOrEqual(4);
    expect(diag.lastFailure).not.toBeNull();
    expect(warnSpy).toHaveBeenCalled();

    // Đệm RAM giữ trọn tiến độ trong cùng phiên thay vì mất ngay
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');
    expect(loadLangProgress('ja').completedSteps).toContain('u1:s1');
    expect(listMistakes().some((m) => m.id === 'w-1')).toBe(true);

    // UI AppShell hiển thị banner cảnh báo rõ ràng (không im lặng)
    const root = document.createElement('div');
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    renderAppShell({ root, lang: 'en', progress, settings });
    const banner = root.querySelector('[data-shell-storage-warning]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Bộ nhớ trình duyệt đang bị chặn');

    // Khi storage hoạt động trở lại -> flush xả nguyên vẹn tiến độ xuống disk
    const restoredMap = installMemoryLocalStorage();
    const flushed = flushRamBufferToStorage();
    expect(flushed).toBeGreaterThanOrEqual(3);
    expect(restoredMap.get('yubao-lang-progress-en-v1')).toContain('u1:s1');
    expect(restoredMap.get('yubao-lang-progress-ja-v1')).toContain('u1:s1');

    // Kiểm tra tĩnh: không còn comment nuốt lỗi `// ignore` sau `localStorage.setItem` trong 4 file store tiến độ chính
    for (const rel of [
      'src/services/langProgressStore.ts',
      'src/services/mistakeBank.ts',
      'src/services/yubaoBrain.ts',
      'src/services/yubaoScore.ts',
    ]) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(src).not.toContain('localStorage.setItem(');
    }
  });

  it('DT2-057 (tiền tệ + XP 2 nhánh + placedStage 2 chiều + merge settings theo trường): không hồi sinh gems, không mất XP, không hoàn nguyên tên khi máy cũ chuyển tab', async () => {
    // 1. Tiêu gems ở máy A rồi merge với container cũ B -> KHÔNG hồi sinh gems
    setDeviceIdForTests('dev-A');
    const base = await exportFullBackup(); // 50 gems
    await spendGems(50); // dev-A tiêu sạch -> 0 gems
    const afterSpendA = await exportFullBackup();
    expect(afterSpendA.progress.gems).toBe(0);

    const mergedSpend = mergeFullBackups(afterSpendA, base);
    expect(mergedSpend.progress.gems).toBe(0);
    // Đảo chiều (container cũ B kéo bản mới A) cũng ra đúng 0
    expect(mergeFullBackups(base, afterSpendA).progress.gems).toBe(0);

    // Kể cả bản ghi legacy không có gemsLedger -> mốc thời gian mới nhất thắng (không Math.max!)
    const legacyOld: LangCloudBackup = {
      ...base,
      progress: { ...base.progress, gems: 50, gemsLedger: undefined, gemsUpdatedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' },
    };
    const legacyAfterSpend: LangCloudBackup = {
      ...base,
      progress: { ...base.progress, gems: 0, gemsLedger: undefined, gemsUpdatedAt: '2026-12-02T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z' },
    };
    expect(mergeFullBackups(legacyAfterSpend, legacyOld).progress.gems).toBe(0);
    expect(mergeFullBackups(legacyOld, legacyAfterSpend).progress.gems).toBe(0);

    // 2. Học XP ở cả 2 nhánh A (+100) và B (+80) -> gộp được 180 XP, sync lại lần 2 vẫn 180 (lũy đẳng!)
    await clearAllDbStores();
    setDeviceIdForTests('dev-A');
    await recordStudyActivity({ xpEarned: 100, gemsEarned: 25 });
    const branchA = await exportFullBackup();

    await clearAllDbStores();
    setDeviceIdForTests('dev-B');
    await recordStudyActivity({ xpEarned: 80, gemsEarned: 20 });
    const branchB = await exportFullBackup();

    const mergedAB = mergeFullBackups(branchA, branchB);
    expect(mergedAB.progress.xp).toBe(180);
    expect(mergedAB.progress.dailyXp).toBe(180);
    expect(mergedAB.progress.weeklyXp).toBe(180);
    // Sync lần 2 không nhân đôi
    expect(mergeFullBackups(mergedAB, branchA).progress.xp).toBe(180);
    expect(mergeFullBackups(mergedAB, branchB).progress.xp).toBe(180);

    // 3. placedStage 2 chiều: thi lại thấp hơn (3 -> 2) cập nhật được và thắng bản cũ khi merge
    applyLangPlacementStage('en', 3, ['u1:s1']);
    const snapStage3 = loadLangProgress('en');
    snapStage3.placedStageUpdatedAt = '2026-12-01T08:00:00.000Z';
    applyLangPlacementStage('en', 2, ['u1:s1']);
    const snapStage2 = loadLangProgress('en');
    snapStage2.placedStageUpdatedAt = '2026-12-02T08:00:00.000Z';
    expect(snapStage2.placedStage).toBe(2);
    const mergedLang = mergeMultiLangCloudSnapshots({ en: snapStage2 }, { en: snapStage3 });
    expect(mergedLang.en?.placedStage).toBe(2);

    // 4. Field-level settings merge (H84/H87): máy 1 đổi tên ở t1, máy 2 cũ đổi goal + bấm chuyển tab EN ở t2 -> giữ CẢ HAI
    const s1: LangCloudBackup = {
      ...branchA,
      settings: {
        ...branchA.settings,
        learnerName: 'Ngọc Lan',
        dailyGoalMinutes: 10,
        activeLang: 'zh',
        updatedAt: '2026-12-09T10:00:00.000Z',
        fieldUpdatedAt: {
          learnerName: '2026-12-09T10:00:00.000Z',
          dailyGoalMinutes: '2026-12-01T00:00:00.000Z',
          activeLang: '2026-12-01T00:00:00.000Z',
        },
      },
    };
    const s2: LangCloudBackup = {
      ...branchB,
      settings: {
        ...branchB.settings,
        learnerName: 'Tên Cũ',
        dailyGoalMinutes: 20,
        activeLang: 'en',
        updatedAt: '2026-12-09T11:00:00.000Z',
        fieldUpdatedAt: {
          learnerName: '2026-12-01T00:00:00.000Z',
          dailyGoalMinutes: '2026-12-09T11:00:00.000Z',
          activeLang: '2026-12-09T11:05:00.000Z',
        },
      },
    };
    const mergedSettingsRes = mergeFullBackups(s2, s1).settings;
    expect(mergedSettingsRes.learnerName).toBe('Ngọc Lan');
    expect(mergedSettingsRes.dailyGoalMinutes).toBe(20);
    expect(mergedSettingsRes.activeLang).toBe('en');

    // Router navigation ({ isNavigation: true }) không dập mới mốc learnerName/updatedAt
    await clearAllDbStores();
    const beforeNav = await saveSettings({ learnerName: 'Minh Tâm' });
    const afterNav = await saveSettings({ activeLang: 'ja' }, { isNavigation: true });
    expect(afterNav.activeLang).toBe('ja');
    expect(afterNav.updatedAt).toBe(beforeNav.updatedAt);
    expect(afterNav.fieldUpdatedAt?.learnerName).toBe(beforeNav.fieldUpdatedAt?.learnerName);
  });

  it('DT2-057 (cô lập tài khoản cùng máy): đăng xuất & đổi từ User A sang User B KHÔNG merge chéo dữ liệu', async () => {
    const cloudStore = new Map<string, string>();
    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const key = `${uid}:${docId}`;
        return cloudStore.has(key) ? { exists: true, json: cloudStore.get(key) } : { exists: false };
      },
      writeDoc: async (uid, docId, payload) => {
        cloudStore.set(`${uid}:${docId}`, payload.json);
      },
    });

    // User A đăng nhập và học nhiều dữ liệu (XP, gems, rương, bài ZH/EN, lỗi)
    setAuthUserForTests({ uid: 'uid-A', displayName: 'User A', email: 'a@example.com', phoneNumber: null, photoURL: null, provider: 'email' });
    await recordStudyActivity({ xpEarned: 320, gemsEarned: 80, completedLessonId: 't1-1' });
    markDuoNodeCompleted('co-ban:t1:l1');
    markPathChestClaimed('co-ban:t1:chest');
    markLangStepDone('en', 'u1:s1');
    recordLangMistake('en', { id: 'en-w1', unitId: 1, text: 'hello', phonetic: '/həˈloʊ/', meaningVi: 'xin chào', example: { target: 'hello', vi: 'xin chào' } });
    expect((await syncCloudProgress()).ok).toBe(true);
    expect(cloudStore.has(`uid-A:${CLOUD_BACKUP_DOC_ID}`)).toBe(true);

    // Kịch bản 1: Đăng xuất -> toàn bộ dữ liệu local của A bị dọn sạch
    await signOutAccount();
    expect((await ensureProgress()).xp).toBe(0);
    expect(getDuoCompletedNodeKeys()).toEqual([]);
    expect(getClaimedPathChests()).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);

    // Kịch bản 2: Đổi trực tiếp từ User A (còn dữ liệu trên máy) sang User B mà chưa signOut -> B KHÔNG hấp thụ dữ liệu A!
    await recordStudyActivity({ xpEarned: 500, gemsEarned: 120 });
    markPathChestClaimed('co-ban:t2:chest');
    setLocalOwnerUid('uid-A');

    setAuthUserForTests({ uid: 'uid-B', displayName: 'User B', email: 'b@example.com', phoneNumber: null, photoURL: null, provider: 'email' });
    const resB = await syncCloudProgress();
    expect(resB.ok).toBe(true);

    const progB = await ensureProgress();
    expect(progB.xp).toBe(0);
    expect(progB.gems).toBe(50);
    expect(getClaimedPathChests()).toEqual([]);
    const uploadedB = JSON.parse(cloudStore.get(`uid-B:${CLOUD_BACKUP_DOC_ID}`)!);
    expect(uploadedB.progress.xp).toBe(0);
    expect(uploadedB.duoState.claimedChests).toEqual([]);
  });

  it('DT2-058: CẤM ghi đè backup cloud hỏng / version > 2 / track lạ (trả ok:false, cloud nguyên từng byte); cloud trống vẫn ghi mới bình thường', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cloudDocs = new Map<string, string>();
    let writeCalls = 0;

    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const key = `${uid}:${docId}`;
        return cloudDocs.has(key) ? { exists: true, json: cloudDocs.get(key) } : { exists: false };
      },
      writeDoc: async (uid, docId, payload) => {
        writeCalls += 1;
        cloudDocs.set(`${uid}:${docId}`, payload.json);
      },
    });
    setAuthUserForTests({ uid: 'uid-58', displayName: 'Tester', email: 't@example.com', phoneNumber: null, photoURL: null, provider: 'email' });

    // Ca 1: Cloud backup hỏng JSON -> sync trả ok:false, KHÔNG gọi writeDoc, bản cloud nguyên từng byte
    const corruptRaw = '{"version":2,"progress":BROKEN_JSON';
    cloudDocs.set(`uid-58:${CLOUD_BACKUP_DOC_ID}`, corruptRaw);
    const rCorrupt = await syncCloudProgress();
    expect(rCorrupt.ok).toBe(false);
    expect(writeCalls).toBe(0);
    expect(cloudDocs.get(`uid-58:${CLOUD_BACKUP_DOC_ID}`)).toBe(corruptRaw);
    const authAfterCorrupt = getAuthState();
    expect(authAfterCorrupt.kind === 'signed-in' && authAfterCorrupt.syncStatus).toBe('error');
    expect(authAfterCorrupt.kind === 'signed-in' && Boolean(authAfterCorrupt.lastSyncError)).toBe(true);

    // Ca 2: Cloud backup của bản app mới hơn (version: 3) -> sync trả ok:false + code schema-version-unsupported, KHÔNG ghi đè
    const futureRaw = JSON.stringify({ version: 3, exportedAt: '2027-01-01T00:00:00.000Z', progress: { id: 'main', xp: 900 }, settings: { id: 'user' }, cards: [] });
    cloudDocs.set(`uid-58:${CLOUD_BACKUP_DOC_ID}`, futureRaw);
    const rFuture = await syncCloudProgress();
    expect(rFuture.ok).toBe(false);
    expect(rFuture.code).toBe('schema-version-unsupported');
    expect(writeCalls).toBe(0);
    expect(cloudDocs.get(`uid-58:${CLOUD_BACKUP_DOC_ID}`)).toBe(futureRaw);

    // Ca 3: Cloud backup có track lạ của bản mới ('hsk-5') -> validator ghi nhận coercedFields=['track'] & sync CẤM ghi đè cloud thành 'co-ban'
    const baseBackup = await exportFullBackup();
    const unknownTrackRaw = JSON.stringify({
      ...baseBackup,
      settings: { ...baseBackup.settings, track: 'hsk-5' },
    });
    const checkedTrack = validateAndSanitizeBackup(unknownTrackRaw, false);
    expect(checkedTrack.coercedFields).toContain('track');

    cloudDocs.set(`uid-58:${CLOUD_BACKUP_DOC_ID}`, unknownTrackRaw);
    const rTrack = await syncCloudProgress();
    expect(rTrack.ok).toBe(false);
    expect(rTrack.code).toBe('cloud-backup-incompatible-fields');
    expect(writeCalls).toBe(0);
    expect(cloudDocs.get(`uid-58:${CLOUD_BACKUP_DOC_ID}`)).toBe(unknownTrackRaw);

    // Ca 4: File thiếu duoState KHÔNG bị trộn lặng bằng duoState của thiết bị hiện tại
    markDuoNodeCompleted('co-ban:t1:l99');
    const noDuoRaw = JSON.stringify({ ...baseBackup, duoState: undefined });
    const checkedNoDuo = validateAndSanitizeBackup(noDuoRaw, false);
    expect(checkedNoDuo.ok).toBe(true);
    expect(checkedNoDuo.coercedFields).toContain('duoState');
    expect(checkedNoDuo.backup?.duoState.completedNodeKeys).toEqual([]);

    // Ca 5: Cloud trống/chưa có doc -> ghi mới bình thường và trả ok:true
    cloudDocs.clear();
    const rFresh = await syncCloudProgress();
    expect(rFresh.ok).toBe(true);
    expect(writeCalls).toBe(1);
    expect(cloudDocs.has(`uid-58:${CLOUD_BACKUP_DOC_ID}`)).toBe(true);
  });

  it('DT2-077 (đua trong-tab 5/5 + đua xuyên-tab Web Locks 10/10 + đua học tiếp trong lúc sync đang bay ZH/EN/JA + FSRS)', async () => {
    // 1. Đua trong-tab (H189): 5/5 lần chạy 2 recordStudyActivity đồng thời -> đủ 200 XP / 100 Ngọc (0 lost updates!)
    for (let trial = 0; trial < 5; trial++) {
      await clearAllDbStores();
      await Promise.all([
        recordStudyActivity({ xpEarned: 100 }),
        recordStudyActivity({ xpEarned: 100 }),
      ]);
      const p = await ensureProgress();
      expect(p.xp, `trial ${trial}`).toBe(200);
      expect(p.gems, `trial ${trial}`).toBe(100);
    }

    // earnGems || earnGems -> đủ 100; earnGems(25) || spendGems(50) -> luôn ra 25 (không bao giờ ra 0)
    await clearAllDbStores();
    await Promise.all([earnGems(25), earnGems(25)]);
    expect((await ensureProgress()).gems).toBe(100);

    await clearAllDbStores();
    await Promise.all([earnGems(25), spendGems(50)]);
    expect((await ensureProgress()).gems).toBe(25);

    // 2. Đua xuyên-tab (H192): hai instance module độc lập dùng chung 1 IndexedDB + Web Locks (handle ấm) -> 10/10 lần đủ 200 XP / 100 Ngọc!
    const sharedLocks = createSharedWebLocksPolyfill();
    Object.defineProperty(globalThis.navigator, 'locks', {
      configurable: true,
      writable: true,
      value: sharedLocks,
    });

    vi.resetModules();
    const tabA = await import('./srsEngine');
    vi.resetModules();
    const tabB = await import('./srsEngine');

    for (let trial = 0; trial < 10; trial++) {
      await clearAllDbStores();
      // Làm ấm handle IDB ở cả hai tab giống trạng thái thật hai tab cùng mở app
      await tabA.ensureProgress();
      await tabB.ensureProgress();

      await Promise.all([
        tabA.recordStudyActivity({ xpEarned: 100 }),
        tabB.recordStudyActivity({ xpEarned: 100 }),
      ]);
      const finalP = await tabA.ensureProgress();
      expect(finalP.xp, `cross-tab trial ${trial}`).toBe(200);
      expect(finalP.gems, `cross-tab trial ${trial}`).toBe(100);
    }

    // 3. Đua học tiếp trong cửa sổ sync mạng chậm (H95): hoàn thành bài ZH + EN + JA + ôn 3 thẻ + tạo 1 thẻ mới -> 100% sống nguyên ở cả local và cloud!
    await clearAllDbStores();
    await clearAllLocalLearningData();
    const c1 = await addCardToSrs({ itemId: 'w-1', facet: 'vocab', hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn' });
    const c2 = await addCardToSrs({ itemId: 'w-2', facet: 'vocab', hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi' });
    const c3 = await addCardToSrs({ itemId: 'w-3', facet: 'vocab', hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt' });
    markDuoNodeCompleted('co-ban:t1:l1');

    // Seed cloud bằng snapshot cũ trước khi học thêm
    const oldCloudSnap = await exportFullBackup();
    const cloudBag = new Map<string, string>([
      [`uid-race:${CLOUD_BACKUP_DOC_ID}`, JSON.stringify(signBackupEnvelope(oldCloudSnap))],
    ]);

    let releaseRead!: () => void;
    const readPaused = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    let readStarted!: () => void;
    const waitReadStarted = new Promise<void>((resolve) => {
      readStarted = resolve;
    });

    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        readStarted();
        await readPaused;
        const key = `${uid}:${docId}`;
        return cloudBag.has(key) ? { exists: true, json: cloudBag.get(key) } : { exists: false };
      },
      writeDoc: async (uid, docId, payload) => {
        cloudBag.set(`${uid}:${docId}`, payload.json);
      },
    });
    setAuthUserForTests({ uid: 'uid-race', displayName: 'Race Tester', email: 'r@example.com', phoneNumber: null, photoURL: null, provider: 'email' });

    // Bắt đầu sync chậm
    const syncPromise = syncCloudProgress();
    await waitReadStarted;

    // Học tiếp ngay TRONG cửa sổ sync đang bay: bài ZH mới + EN + JA + ôn 3 thẻ cũ + tạo 1 thẻ mới
    markDuoNodeCompleted('co-ban:t1:l2');
    markLangStepDone('en', 'u1:s2');
    markLangStepDone('ja', 'u1:s2');
    await recordStudyActivity({ xpEarned: 60, gemsEarned: 15, completedLessonId: 't1-2' });
    await reviewCard(c1, 'Good');
    await reviewCard(c2, 'Good');
    await reviewCard(c3, 'Hard');
    await addCardToSrs({ itemId: 'w-4', facet: 'vocab', hanzi: '吗', pinyin: 'ma', meaningVi: 'không (hỏi)' });

    // Cho mạng trả về và hoàn tất sync
    releaseRead();
    const syncRes = await syncPromise;
    expect(syncRes.ok).toBe(true);

    // Xác minh 100% dữ liệu vừa học trong cửa sổ sync còn nguyên vẹn ở LOCAL
    expect(getDuoCompletedNodeKeys()).toContain('co-ban:t1:l2');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s2');
    expect(loadLangProgress('ja').completedSteps).toContain('u1:s2');
    const localProg = await ensureProgress();
    expect(localProg.xp).toBeGreaterThanOrEqual(60);
    expect(localProg.totalReviews).toBeGreaterThanOrEqual(3);
    const localCards = await getAllCards();
    expect(localCards.some((c) => c.itemId === 'w-4')).toBe(true);
    expect(localCards.find((c) => c.itemId === 'w-1')?.card.reps).toBeGreaterThanOrEqual(1);

    // Xác minh 100% cũng có mặt trên CLOUD
    const cloudFinal = JSON.parse(cloudBag.get(`uid-race:${CLOUD_BACKUP_DOC_ID}`)!) as LangCloudBackup;
    expect(cloudFinal.duoState.completedNodeKeys).toContain('co-ban:t1:l2');
    expect(cloudFinal.langState.en?.completedSteps).toContain('u1:s2');
    expect(cloudFinal.langState.ja?.completedSteps).toContain('u1:s2');
    expect(cloudFinal.progress.xp).toBeGreaterThanOrEqual(60);
    expect(cloudFinal.progress.totalReviews).toBeGreaterThanOrEqual(3);
    expect(cloudFinal.cards.some((c) => c.itemId === 'w-4')).toBe(true);
    expect(cloudFinal.cards.find((c) => c.itemId === 'w-1')?.card.reps).toBeGreaterThanOrEqual(1);
  });
});
