// @vitest-environment happy-dom
/**
 * Hồi quy D5 (RECHECK-LIVE-2026-12-09):
 * Gốc bệnh thật:
 *  1) `yubao-duo-nodes-done-v1` & `yubao-duo-units-done-v1` (khớp prefix `'yubao-duo-'`) bị niêm phong
 *     bằng muối `'dev-fallback'` trước khi `recordStudyActivity()` sinh `yubao-device-id-v1`.
 *     Sang trang mới / tải lại trang, `localDataCrypto` dẫn xuất khoá từ `device-id` mới -> MAC trượt ->
 *     trả `null` khiến toàn bộ bộ đếm ZH (`Bài đã xong`, `Đã học qua`, `tiến độ chặng`) kẹt ở 0
 *     trong khi XP/Ngọc (IndexedDB) và EN/JA (`yubao-lang-*`) vẫn chạy!
 *  2) `yubaoScore.ts` làm tròn `Math.round(1/302 * 60) = 0%` và loại `zh:f0:1..4` khiến `Đã học qua` kẹt 0%.
 *  3) `DuoLessonScreen.ts` không truyền `completedLessonId` vào `recordStudyActivity()` nên `progress.completedLessons` luôn 0.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDbStores, resetDbHandle } from './db';
import { markFoundationLessonDone } from './foundationProgress';
import {
  resetLocalCryptoKeyForTests,
  sealLocalStorageValue,
} from './localDataCrypto';
import {
  getDuoCompletedNodeKeys,
  getDuoCompletedUnitIds,
  markDuoNodeCompleted,
  markDuoUnitCompleted,
} from './mistakeBank';
import { ensureProgress, recordStudyActivity } from './srsEngine';
import {
  clearRamStorageKeys,
  resetStorageDiagnosticsForTests,
  safeScopedGetItem,
} from './storageGuard';
import { getYubaoScore } from './yubaoScore';

function createMemoryLocalStorage(): Storage {
  const map = new Map<string, string>();
  return {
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
}

describe('D5 — Bộ đếm tiến độ Tiếng Trung sống sót qua vòng niêm phong + reload & nhích đúng sau 1 bài', () => {
  let memStorage: Storage;

  beforeEach(async () => {
    memStorage = createMemoryLocalStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: memStorage, configurable: true, writable: true });
    Object.defineProperty(window, 'localStorage', { value: memStorage, configurable: true, writable: true });
    resetDbHandle();
    resetLocalCryptoKeyForTests();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    await clearAllDbStores();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Phiên trình duyệt trắng hoàn toàn (chưa có yubao-device-id-v1): xong Bài 1 ZH -> reload -> mọi bộ đếm ZH đều nhích > 0', async () => {
    // Khởi đầu trắng tinh, chưa từng có deviceId
    expect(localStorage.getItem('yubao-device-id-v1')).toBeNull();

    // Đúng thứ tự DuoLessonScreen.renderSummary(): ghi node/unit TRƯỚC rồi mới gọi recordStudyActivity()
    markDuoNodeCompleted('co-ban:t1:l1');
    markDuoUnitCompleted(1);
    await recordStudyActivity({
      xpEarned: 45,
      completedLessonId: 'co-ban:t1:l1',
      source: 'lesson',
      activityKey: 'zh:unit:co-ban:t1:l1',
    });

    expect(localStorage.getItem('yubao-device-id-v1')).toMatch(/^dev-/);

    // Giả lập tải lại trang hoàn toàn (xoá sạch RAM cache & khoá RAM, chỉ giữ nguyên localStorage + IndexedDB)
    resetLocalCryptoKeyForTests();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();

    const nodes = getDuoCompletedNodeKeys();
    const units = getDuoCompletedUnitIds();
    const score = getYubaoScore('zh');
    const prog = await ensureProgress();

    expect(nodes).toEqual(['co-ban:t1:l1']);
    expect(units).toEqual([1]);
    expect(score.coverage.completedSteps).toBe(1);
    expect(score.coverage.coveragePct).toBeGreaterThanOrEqual(1);
    expect(prog.completedLessons).toContain('co-ban:t1:l1');
    expect(prog.xp).toBeGreaterThanOrEqual(45);
  });

  it('2. Tự khôi phục dữ liệu ZH cũ từng bị niêm phong nhầm bằng muối dev-fallback trước bản vá D5', () => {
    // Giả lập trạng thái bị hỏng của người dùng cũ: sealed khi chưa có deviceId (dùng 'dev-fallback')
    // Bằng cách chặn tạm setItem cho riêng key 'yubao-device-id-v1'
    const rawSetItem = memStorage.setItem.bind(memStorage);
    const blockedStorage: Storage = {
      get length() {
        return memStorage.length;
      },
      clear: () => memStorage.clear(),
      getItem: (k: string) => memStorage.getItem(k),
      key: (i: number) => memStorage.key(i),
      removeItem: (k: string) => memStorage.removeItem(k),
      setItem: (k: string, v: string) => {
        if (k === 'yubao-device-id-v1') throw new Error('simulate pre-D5 missing deviceId');
        rawSetItem(k, v);
      },
    };
    Object.defineProperty(globalThis, 'localStorage', { value: blockedStorage, configurable: true, writable: true });
    const legacySealed = sealLocalStorageValue('yubao-duo-nodes-done-v1', JSON.stringify(['co-ban:t1:l1', 'co-ban:t1:l2']));

    // Sau đó khôi phục localStorage bình thường với 1 device-id thật khác hẳn 'dev-fallback'
    Object.defineProperty(globalThis, 'localStorage', { value: memStorage, configurable: true, writable: true });
    memStorage.setItem('yubao-device-id-v1', 'dev-real9999_abcd');
    memStorage.setItem('yubao-duo-nodes-done-v1', legacySealed);
    resetLocalCryptoKeyForTests();
    clearRamStorageKeys();

    // Đọc lại: phải khôi phục được trọn vẹn 2 bài đã học VÀ tự niêm phong lại bằng device-id thật!
    const recoveredRaw = safeScopedGetItem('yubao-duo-nodes-done-v1');
    expect(recoveredRaw).not.toBeNull();
    expect(getDuoCompletedNodeKeys()).toEqual(['co-ban:t1:l1', 'co-ban:t1:l2']);
    expect(memStorage.getItem('yubao-duo-nodes-done-v1')).not.toBe(legacySealed);
  });

  it('3. Hoàn thành Bài Chặng 0 (zh:f0:1) cũng được ghi nhận vào Bài đã xong & Đã học qua >= 1%', () => {
    markFoundationLessonDone('zh', 1);
    resetLocalCryptoKeyForTests();
    clearRamStorageKeys();

    expect(getDuoCompletedNodeKeys()).toContain('zh:f0:1');
    const score = getYubaoScore('zh');
    expect(score.coverage.completedSteps).toBe(1);
    expect(score.coverage.coveragePct).toBeGreaterThanOrEqual(1);
  });
});
