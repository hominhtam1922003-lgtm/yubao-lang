/**
 * Bộ kiểm thử hồi quy migration schema — YL-082:
 * Phủ tối thiểu 3 thế hệ schema sao lưu (backup_v1, backup_v2, backup_v3) + nâng cấp thật IndexedDB oldVersion = 1 -> 2.
 * Khẳng định mọi bản dữ liệu cũ mở/nhập/nâng cấp không lỗi và bảo toàn 100% thẻ FSRS, XP, Ngọc, streak và cài đặt.
 */
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { createEmptyCard } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importBackupSafely, type LangCloudBackup } from './authService';
import {
  clearAllDbStores,
  getDb,
  resetDbHandle,
  YUBAO_DB_NAME,
  YUBAO_DB_VERSION,
  type ProgressRecord,
  type SettingsRecord,
  type SrsCardRecord,
} from './db';
import { signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import { ensureProgress, ensureSettings, getAllCards } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

function installMemoryLocalStorage() {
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
}

function makeSampleCard(key: string, hanzi: string, pinyin: string, meaningVi: string, freeProd = 0): SrsCardRecord {
  return {
    key,
    itemId: key.split(':')[0],
    facet: 'vocab',
    hanzi,
    pinyin,
    meaningVi,
    tags: ['topic-1'],
    card: {
      ...createEmptyCard(new Date('2026-01-10T00:00:00.000Z')),
      reps: 4,
      stability: 9.5,
      difficulty: 4.2,
    },
    ...(freeProd > 0 ? { freeProductionPassedCount: freeProd } : {}),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-10T00:00:00.000Z',
  };
}

/** Thế hệ 1 (backup_v1): schema đời đầu version: 1, chưa có multi-lang, chưa có CRDT ledger, chưa có ageBand/integrity. */
const FIXTURE_BACKUP_V1 = {
  version: 1,
  exportedAt: '2025-11-20T08:00:00.000Z',
  progress: {
    id: 'main',
    xp: 420,
    weeklyXp: 110,
    weeklyResetKey: '2025-W47',
    gems: 230,
    streak: 5,
    bestStreak: 9,
    freezesLeft: 1,
    dailyXp: 40,
    dailyXpDate: '2025-11-20',
    activeDates: ['2025-11-16', '2025-11-17', '2025-11-18', '2025-11-19', '2025-11-20'],
    frozenDates: [],
    completedLessons: ['zh:t1:s1', 'zh:t1:s2'],
    totalReviews: 28,
    updatedAt: '2025-11-20T08:00:00.000Z',
  },
  settings: {
    id: 'user',
    learnerName: 'Minh An v1',
    onboardingDone: true,
    dailyGoalMinutes: 15,
    pinyinMode: 'new',
    theme: 'dark',
    updatedAt: '2025-11-20T08:00:00.000Z',
  },
  cards: [makeSampleCard('w-v1-1:vocab', '你好', 'nǐ hǎo', 'xin chào')],
};

/** Thế hệ 2 (backup_v2): schema version: 2 trước CRDT & ageBand (đã có multi-lang duoState/langState nhưng chưa có ledger/brainState). */
const FIXTURE_BACKUP_V2 = {
  version: 2,
  exportedAt: '2026-02-15T10:30:00.000Z',
  progress: {
    id: 'main',
    xp: 1250,
    weeklyXp: 300,
    weeklyResetKey: '2026-W07',
    gems: 480,
    streak: 12,
    bestStreak: 15,
    freezesLeft: 2,
    dailyXp: 80,
    dailyXpDate: '2026-02-15',
    activeDates: ['2026-02-14', '2026-02-15'],
    frozenDates: ['2026-02-13'],
    completedLessons: ['zh:t1:s1', 'zh:t1:s2', 'zh:t2:s1'],
    totalReviews: 92,
    updatedAt: '2026-02-15T10:30:00.000Z',
  },
  settings: {
    id: 'user',
    learnerName: 'Lan Chi v2',
    activeLang: 'ja',
    track: 'nang-cao',
    onboardingDone: true,
    startingLevel: 2,
    dailyGoalMinutes: 20,
    pinyinMode: 'off',
    theme: 'light',
    updatedAt: '2026-02-15T10:30:00.000Z',
  },
  cards: [
    makeSampleCard('w-v2-1:vocab', '谢谢', 'xièxie', 'cảm ơn'),
    makeSampleCard('w-v2-2:vocab', '方便', 'fāngbiàn', 'thuận tiện'),
  ],
  duoState: {
    completedTopics: [1],
    completedSteps: ['1:1', '1:2'],
    legendaryTopics: [],
    masteredHanzi: ['你', '好'],
    mistakes: [],
    xpBoostUntil: '',
    claimedChests: ['stage-1'],
  },
  langState: {
    ja: {
      completedSteps: ['u1:s1', 'u1:s2'],
      legendaryUnits: [],
      masteredSymbols: ['あ', 'い'],
      mistakes: [],
      placedStage: 1,
      claimedChests: [],
    },
  },
};

/** Thế hệ 3 (backup_v3): schema hiện hành version: 2 đủ CRDT ledgers, ageBand, fieldUpdatedAt, freeProductionPassedCount & mã integrity. */
const FIXTURE_BACKUP_V3_BASE: LangCloudBackup = {
  version: 2,
  exportedAt: '2026-12-09T09:00:00.000Z',
  progress: {
    id: 'main',
    xp: 3680,
    weeklyXp: 460,
    weeklyResetKey: '2026-W50',
    gems: 740,
    streak: 18,
    bestStreak: 22,
    freezesLeft: 1,
    dailyXp: 95,
    dailyXpDate: '2026-12-09',
    activeDates: ['2026-12-08', '2026-12-09'],
    frozenDates: [],
    completedLessons: ['zh:t1:s1', 'zh:t1:s2', 'zh:t3:s1'],
    totalReviews: 215,
    deviceId: 'dev-v3-alpha',
    xpByDevice: { 'dev-v3-alpha': 3680 },
    gemsLedger: { initial: 100, earned: { 'dev-v3-alpha': 700 }, spent: { 'dev-v3-alpha': 60 } },
    updatedAt: '2026-12-09T09:00:00.000Z',
  },
  settings: {
    id: 'user',
    learnerName: 'Gia Huy v3',
    activeLang: 'en',
    track: 'co-ban',
    ageBand: '7-11',
    sessionLimitMinutes: 15,
    onboardingDone: true,
    onboardingVersion: 2,
    startingLevel: 2,
    dailyGoalMinutes: 15,
    pinyinMode: 'all',
    theme: 'light',
    updatedAt: '2026-12-09T09:00:00.000Z',
    fieldUpdatedAt: {
      ageBand: '2026-12-09T09:00:00.000Z',
      activeLang: '2026-12-09T09:00:00.000Z',
    },
  },
  cards: [
    makeSampleCard('w-v3-1:vocab', '虽然', 'suīrán', 'mặc dù', 2),
    makeSampleCard('w-v3-2:vocab', '但是', 'dànshì', 'nhưng mà', 1),
  ],
  duoState: {
    version: 2,
    updatedAt: '2026-12-09T09:00:00.000Z',
    mistakes: [],
    matchBest: { bestScore: 120, bestPairs: 8, totalRuns: 2, updatedAt: '2026-12-09T09:00:00.000Z' },
    completedUnitIds: [1, 2],
    completedNodeKeys: ['1:1', '1:2', '2:1'],
    legendaryUnitKeys: ['1'],
    masteredHanzi: ['虽', '然'],
    completedRadicals: ['口'],
    claimedChests: ['stage-1'],
    xpBoostUntil: '',
  },
  langState: {
    en: {
      completedSteps: ['u1:s1', 'u1:s2', 'u1:s3'],
      legendaryUnits: [1],
      masteredSymbols: ['/iː/', '/æ/'],
      mistakes: [],
      placedStage: 1,
      claimedChests: [],
    },
  },
};

function deleteIdbDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

describe('YL-082: Tương thích ngược migration schema (backup_v1/v2/v3 & IndexedDB oldVersion 1 -> 2)', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetDbHandle();
    await clearAllDbStores();
  });

  afterEach(async () => {
    const db = await getDb();
    if (typeof db.close === 'function') db.close();
    resetDbHandle();
  });

  it('validate & import thành công cả 3 thế hệ backup (v1 -> v2, v2, v3) không lỗi, không mất thẻ FSRS/XP/cài đặt', async () => {
    // 1) backup_v1 (version: 1 đời đầu) -> tự di trú sang version: 2
    const v1Raw = JSON.stringify(FIXTURE_BACKUP_V1);
    const v1Check = validateAndSanitizeBackup(v1Raw, false);
    expect(v1Check.ok).toBe(true);
    expect(v1Check.migratedFromVersion).toBe(1);
    expect(v1Check.backup?.version).toBe(2);
    expect(v1Check.backup?.progress.xp).toBe(420);
    expect(v1Check.backup?.progress.gems).toBe(230);
    expect(v1Check.backup?.settings.learnerName).toBe('Minh An v1');
    expect(v1Check.backup?.settings.theme).toBe('dark');
    expect(v1Check.backup?.cards.length).toBe(1);
    expect(v1Check.backup?.cards[0].hanzi).toBe('你好');

    const v1Import = await importBackupSafely(v1Raw, {
      mode: 'replace',
      requireIntegrityChecksum: false,
      allowOlderReplace: true,
    });
    expect(v1Import.ok).toBe(true);
    expect((await ensureProgress()).xp).toBe(420);
    expect((await ensureSettings()).learnerName).toBe('Minh An v1');
    expect((await getAllCards()).map((c) => c.key)).toEqual(['w-v1-1:vocab']);

    // 2) backup_v2 (version: 2 trung gian, pre-CRDT/ageBand) -> giữ đủ thẻ + multi-lang + settings
    await clearAllDbStores();
    const v2Raw = JSON.stringify(FIXTURE_BACKUP_V2);
    const v2Check = validateAndSanitizeBackup(v2Raw, false);
    expect(v2Check.ok).toBe(true);
    expect(v2Check.migratedFromVersion).toBeUndefined();
    expect(v2Check.backup?.settings.activeLang).toBe('ja');
    expect(v2Check.backup?.settings.track).toBe('nang-cao');
    expect(v2Check.backup?.cards.length).toBe(2);

    const v2Import = await importBackupSafely(v2Raw, {
      mode: 'replace',
      requireIntegrityChecksum: false,
      allowOlderReplace: true,
    });
    expect(v2Import.ok).toBe(true);
    expect((await ensureProgress()).xp).toBe(1250);
    expect((await ensureSettings()).activeLang).toBe('ja');
    expect((await getAllCards()).length).toBe(2);

    // 3) backup_v3 (hiện hành có ký integrity + CRDT + ageBand + freeProductionPassedCount)
    await clearAllDbStores();
    const v3Signed = JSON.stringify(signBackupEnvelope(FIXTURE_BACKUP_V3_BASE));
    const v3Check = validateAndSanitizeBackup(v3Signed, true);
    expect(v3Check.ok).toBe(true);
    expect(v3Check.integrityStatus).toBe('valid');
    expect(v3Check.backup?.settings.ageBand).toBe('7-11');
    expect(v3Check.backup?.cards[0].freeProductionPassedCount).toBe(2);

    const v3Import = await importBackupSafely(v3Signed, {
      mode: 'replace',
      requireIntegrityChecksum: true,
      allowOlderReplace: true,
    });
    expect(v3Import.ok).toBe(true);
    const prog3 = await ensureProgress();
    const set3 = await ensureSettings();
    const cards3 = await getAllCards();
    expect(prog3.xp).toBe(3680);
    expect(prog3.gems).toBe(740);
    expect(set3.ageBand).toBe('7-11');
    expect(set3.activeLang).toBe('en');
    expect(cards3.find((c) => c.key === 'w-v3-1:vocab')?.freeProductionPassedCount).toBe(2);

    // 4) Bảo vệ chiều ngược (DT2-058): bản schema mới hơn tương lai (version: 3) vẫn bị chặn rõ ràng
    const futureRes = validateAndSanitizeBackup(
      JSON.stringify({ ...FIXTURE_BACKUP_V3_BASE, version: 3 }),
      false,
    );
    expect(futureRes.ok).toBe(false);
    expect(futureRes.code).toBe('schema-version-unsupported');
  });

  it('nâng cấp thật IndexedDB từ oldVersion = 1 lên version = 2 mà giữ nguyên 100% cards, progress, settings cũ', async () => {
    // Đóng handle hiện tại và xóa sạch DB để tái tạo chính xác môi trường người dùng cài app v1
    const existing = await getDb();
    if (typeof existing.close === 'function') existing.close();
    resetDbHandle();
    await deleteIdbDatabase(YUBAO_DB_NAME);

    // Bước 1: Tạo DB v1 thật với đúng 3 object stores (cards, progress, settings)
    const v1Card = makeSampleCard('legacy-idb-v1:vocab', '学习', 'xuéxí', 'học tập');
    const v1Progress: ProgressRecord = {
      id: 'main',
      xp: 890,
      weeklyXp: 210,
      weeklyResetKey: '2026-W01',
      gems: 315,
      streak: 7,
      bestStreak: 11,
      freezesLeft: 1,
      dailyXp: 50,
      dailyXpDate: '2026-01-05',
      activeDates: ['2026-01-04', '2026-01-05'],
      frozenDates: [],
      completedLessons: ['zh:t1:s1', 'zh:t1:s2'],
      totalReviews: 44,
      updatedAt: '2026-01-05T12:00:00.000Z',
    };
    const v1Settings: SettingsRecord = {
      id: 'user',
      learnerName: 'Người Dùng V1',
      activeLang: 'zh',
      track: 'co-ban',
      onboardingDone: true,
      dailyGoalMinutes: 15,
      pinyinMode: 'all',
      theme: 'dark',
      updatedAt: '2026-01-05T12:00:00.000Z',
    };

    const dbV1 = await openDB(YUBAO_DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore('cards', { keyPath: 'key' });
        db.createObjectStore('progress', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'id' });
      },
    });
    await dbV1.put('cards', v1Card);
    await dbV1.put('progress', v1Progress);
    await dbV1.put('settings', v1Settings);
    dbV1.close();

    // Bước 2: Mở lại bằng getDb() của app hiện tại (YUBAO_DB_VERSION = 2) -> kích hoạt upgrade(oldVersion = 1 -> 2)
    resetDbHandle();
    const dbV2 = await getDb();
    expect(dbV2.version).toBe(YUBAO_DB_VERSION);
    expect(dbV2.version).toBe(2);

    // Đủ cả 3 store cũ + 3 store mới của v2
    for (const storeName of ['cards', 'progress', 'settings', 'attemptLog', 'weaknessProfile', 'fsrsReviewLog'] as const) {
      expect(dbV2.objectStoreNames.contains(storeName)).toBe(true);
    }

    // Dữ liệu v1 còn nguyên vẹn 100%
    const savedCard = await dbV2.get('cards', 'legacy-idb-v1:vocab');
    const savedProgress = await dbV2.get('progress', 'main');
    const savedSettings = await dbV2.get('settings', 'user');
    expect(savedCard?.hanzi).toBe('学习');
    expect(savedCard?.card.stability).toBe(9.5);
    expect(savedProgress?.xp).toBe(890);
    expect(savedProgress?.gems).toBe(315);
    expect(savedProgress?.streak).toBe(7);
    expect(savedSettings?.learnerName).toBe('Người Dùng V1');
    expect(savedSettings?.theme).toBe('dark');

    // Ghi/đọc thử trên 3 store v2 mới hoạt động trơn tru không ảnh hưởng dữ liệu v1
    await dbV2.put('attemptLog', {
      id: 'att-1',
      scope: 'guest',
      ts: 1765260000000,
      dayKey: '2026-12-09',
      sessionId: 'sess-1',
      lang: 'zh',
      itemId: 'legacy-idb-v1',
      kind: 'listen-meaning',
      skill: 'listen',
      chosen: 'a',
      expected: 'b',
      correct: false,
      untaught: false,
      seenAnswerRetry: false,
      predictedP: 0.72,
      confidenceTier: 'verified',
    });
    await dbV2.put('weaknessProfile', {
      key: 'guest::zh.listen.tone.3->2',
      scope: 'guest',
      lang: 'zh',
      diagCode: 'zh.listen.tone.3->2',
      status: 'new',
      totalAttempts: 5,
      totalWrong: 3,
      wrongSessionIds: ['sess-1', 'sess-2'],
      cleanSessionStreak: 0,
      recentAttemptsWindow: [],
      firstSeenAt: '2026-12-08T00:00:00.000Z',
      lastSeenAt: '2026-12-09T00:00:00.000Z',
    });
    await dbV2.put('fsrsReviewLog', {
      id: 'rev-1',
      scope: 'guest',
      cardKey: 'legacy-idb-v1:vocab',
      lang: 'zh',
      tier: 'core',
      rating: 3,
      state: 2,
      dueTs: 1765260000000,
      reviewTs: 1765260000000,
      elapsedDays: 3,
      scheduledDays: 7,
      stabilityBefore: 9.5,
      difficultyBefore: 4.2,
      clean: true,
    });

    expect((await dbV2.get('attemptLog', 'att-1'))?.itemId).toBe('legacy-idb-v1');
    expect((await dbV2.get('weaknessProfile', 'guest::zh.listen.tone.3->2'))?.status).toBe('new');
    expect((await dbV2.get('fsrsReviewLog', 'rev-1'))?.rating).toBe(3);
  });
});
