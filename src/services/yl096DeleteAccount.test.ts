/**
 * Bộ kiểm thử tự động — YL-096 (SPEC-YL-096-XOA-TAI-KHOAN.md):
 * 1. Thứ tự gọi chuẩn xác: ['deleteDoc', 'deleteUser', 'clearLocal'] (tuyệt đối không gọi deleteUser trước deleteDoc).
 * 2. Không xoá sót 3 tầng: localStorage ::u:user-A = 0, IndexedDB trống sạch, Auth về 'guest',
 *    trong khi ::u:user-B và khóa thiết bị chung (yubao-device-id-v1) nguyên vẹn 100%.
 * 3. Đủ 3+ ca lỗi:
 *    - `auth/requires-recent-login` -> `{ ok: false, code: 'requires-recent-login', dataAlreadyCleared: true }`.
 *    - `deleteDoc` lỗi mạng -> dừng sớm `{ ok: false, code: 'cloud-delete-failed', dataAlreadyCleared: false }`, 0 lần gọi `deleteUser`.
 *    - Gọi ở chế độ Khách -> `{ ok: false, code: 'not-signed-in', dataAlreadyCleared: false }`, không ném exception.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLOUD_BACKUP_DOC_ID,
  deleteAccountCompletely,
  getAuthState,
  setAuthUserForTests,
  setCloudTransportForTests,
} from './authService';
import { clearAllDbStores, getDb, onDbCleared, resetDbHandle } from './db';
import { addCardToSrs, getAllCards, recordStudyActivity, saveSettings } from './srsEngine';
import {
  getActiveAccountScope,
  getOrCreateDeviceId,
  purgeAllScopedKeysForUid,
  resetStorageDiagnosticsForTests,
  safeScopedSetItem,
} from './storageGuard';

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
  return map;
}

describe('YL-096: deleteAccountCompletely & purgeAllScopedKeysForUid (SPEC-YL-096)', () => {
  let rawStorage: Map<string, string>;

  beforeEach(async () => {
    rawStorage = installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    resetDbHandle();
    await clearAllDbStores();
  });

  afterEach(() => {
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
  });

  it('thực thi đúng thứ tự [deleteDoc, deleteUser, clearLocal], xoá sạch 3 tầng của user-A và giữ nguyên user-B + deviceId', async () => {
    const uidA = 'user-A';
    const uidB = 'user-B';
    const deviceId = getOrCreateDeviceId();

    // Tạo dữ liệu cho user-B trên cùng thiết bị (PHẢI nguyên vẹn 100%)
    rawStorage.set(`yubao-lang-duo-state::u:${uidB}`, '{"xp":500}');
    rawStorage.set(`yubao-brain-irt-v2:zh::u:${uidB}`, '{"theta":1.2}');

    // Đăng nhập user-A và tạo dữ liệu thật trên cả 3 tầng
    setAuthUserForTests({
      uid: uidA,
      displayName: 'Phụ huynh A',
      email: 'a@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    await saveSettings({ learnerName: 'Bé A', ageBand: '7-11', activeLang: 'zh' });
    await recordStudyActivity({ xpEarned: 80, gemsEarned: 20, activityKey: 'yl096-lesson-a' });
    await addCardToSrs({ itemId: 'w-a1', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
    safeScopedSetItem('yubao-extra-pref', '{"v":1}', 'test:yl096');
    expect((await getAllCards()).length).toBe(1);
    expect(Array.from(rawStorage.keys()).some((k) => k.endsWith(`::u:${uidA}`))).toBe(true);

    const callOrder: string[] = [];
    const unsubDbClear = onDbCleared(() => {
      callOrder.push('clearLocal');
    });

    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
      deleteDoc: async (uid, docId) => {
        expect(uid).toBe(uidA);
        expect(docId).toBe(CLOUD_BACKUP_DOC_ID);
        callOrder.push('deleteDoc');
      },
    });

    const res = await deleteAccountCompletely({
      testDeleteAuthUser: async (uid) => {
        expect(uid).toBe(uidA);
        callOrder.push('deleteUser');
      },
    });
    unsubDbClear();

    // 1) Thứ tự gọi chính xác 100%: deleteDoc -> deleteUser -> clearLocal
    expect(callOrder).toEqual(['deleteDoc', 'deleteUser', 'clearLocal']);

    // 2) Kết quả trả về khớp chuẩn SPEC-YL-096
    expect(res).toEqual({
      ok: true,
      deletedUid: uidA,
      cloudDocDeleted: true,
      authUserDeleted: true,
      purgedLocalKeysCount: expect.any(Number),
    });
    if (res.ok) {
      expect(res.purgedLocalKeysCount).toBeGreaterThanOrEqual(1);
    }

    // 3) Không sót khóa ::u:user-A, nhưng ::u:user-B & khóa thiết bị chung nguyên vẹn 100%
    expect(Array.from(rawStorage.keys()).filter((k) => k.includes(`::u:${uidA}`))).toEqual([]);
    expect(rawStorage.get(`yubao-lang-duo-state::u:${uidB}`)).toBe('{"xp":500}');
    expect(rawStorage.get(`yubao-brain-irt-v2:zh::u:${uidB}`)).toBe('{"theta":1.2}');
    expect(rawStorage.get('yubao-device-id-v1')).toBe(deviceId);

    // 4) IndexedDB trống sạch & phiên chuyển về Guest
    const db = await getDb();
    expect((await db.getAll('cards')).length).toBe(0);
    expect(await db.get('progress', 'main')).toBeUndefined();
    expect(await db.get('settings', 'user')).toBeUndefined();
    expect(getAuthState().kind).toBe('guest');
    expect(getActiveAccountScope()).toBe('guest');

    // Kiểm tra trực tiếp hàm purgeAllScopedKeysForUid trả danh sách khóa đã xóa
    rawStorage.set('custom-key::u:temp-uid', '1');
    expect(purgeAllScopedKeysForUid('temp-uid')).toEqual(['custom-key::u:temp-uid']);
  });

  it('xử lý đúng 3 ca lỗi: requires-recent-login, cloud-delete-failed (0 lần gọi deleteUser), và chế độ Khách (not-signed-in)', async () => {
    // Ca 1: Gọi ở chế độ Khách -> not-signed-in, không ném lỗi
    const guestRes = await deleteAccountCompletely();
    expect(guestRes.ok).toBe(false);
    if (!guestRes.ok) {
      expect(guestRes.code).toBe('not-signed-in');
      expect(guestRes.dataAlreadyCleared).toBe(false);
    }

    // Ca 2: deleteDoc lỗi mạng -> dừng sớm cloud-delete-failed, 0 lần gọi deleteUser!
    const uid = 'user-err-case';
    setAuthUserForTests({
      uid,
      displayName: 'User Err',
      email: 'err@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const deleteUserSpy = vi.fn(async () => {});
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
      deleteDoc: async () => {
        throw Object.assign(new Error('Network unavailable'), { code: 'firestore/unavailable' });
      },
    });
    const cloudFailRes = await deleteAccountCompletely({ testDeleteAuthUser: deleteUserSpy });
    expect(cloudFailRes.ok).toBe(false);
    if (!cloudFailRes.ok) {
      expect(cloudFailRes.code).toBe('cloud-delete-failed');
      expect(cloudFailRes.dataAlreadyCleared).toBe(false);
    }
    expect(deleteUserSpy).toHaveBeenCalledTimes(0);

    // Ca 3: testDeleteAuthUser ném auth/requires-recent-login -> requires-recent-login + dataAlreadyCleared: true
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
      deleteDoc: async () => {},
    });
    const recentRes = await deleteAccountCompletely({
      testDeleteAuthUser: async () => {
        throw Object.assign(new Error('Requires recent login'), { code: 'auth/requires-recent-login' });
      },
    });
    expect(recentRes.ok).toBe(false);
    if (!recentRes.ok) {
      expect(recentRes.code).toBe('requires-recent-login');
      expect(recentRes.dataAlreadyCleared).toBe(true);
      expect(recentRes.error).toContain('đăng nhập lại');
    }
  });
});
