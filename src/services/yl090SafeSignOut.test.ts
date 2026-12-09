import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getAuthState,
  onAuthState,
  setAuthUserForTests,
  setCloudTransportForTests,
  signOutAccountSafely,
} from './authService';
import { getDb, resetDbHandle } from './db';
import { readProgressAndSettingsUnlocked } from './srsEngine';
import { safeScopedGetItem, safeScopedSetItem, setActiveAccountScope } from './storageGuard';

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

describe('YL-090 · signOutAccountSafely đồng bộ trước khi xoá IDB & chống mất bài offline', () => {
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
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  it('khi có mạng: gọi syncCloudProgress trước, rồi mới xoá IDB và chuyển về guest (đúng thứ tự)', async () => {
    const order: string[] = [];
    setAuthUserForTests({
      uid: 'uid-online-90',
      displayName: 'Minh',
      email: 'minh@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const db = await getDb();
    const { progress: prog } = await readProgressAndSettingsUnlocked();
    await db.put('progress', { ...prog, xp: 320 });

    setCloudTransportForTests({
      readDoc: async () => {
        order.push('cloud:read');
        return { exists: false };
      },
      writeDoc: async (_uid, _docId, payload) => {
        order.push('cloud:write');
        // Khi đồng bộ lên mây, dữ liệu xp=320 vẫn còn nguyên trong IDB chưa bị xoá!
        expect(payload.json).toContain('320');
      },
    });

    const unsub = onAuthState((s) => {
      if (s.kind === 'guest') order.push('state:guest');
    });

    const res = await signOutAccountSafely({ forceWithoutSync: false });
    unsub();

    expect(res.ok).toBe(true);
    expect(res.signedOutEmailOrName).toBe('minh@example.com');
    expect(getAuthState().kind).toBe('guest');
    expect(order).toEqual(['cloud:read', 'cloud:write', 'state:guest']);

    // IndexedDB đã được dọn sạch sau khi đồng bộ thành công
    const afterDb = await getDb();
    const afterProg = await afterDb.get('progress', 'main');
    expect(afterProg).toBeUndefined();
  });

  it('khi mất mạng / lỗi đồng bộ: chặn đăng xuất an toàn, giữ nguyên phiên signed-in và giữ nguyên xp=250 trong IDB', async () => {
    setAuthUserForTests({
      uid: 'uid-offline-90',
      displayName: 'Lan',
      email: 'lan@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const db = await getDb();
    const { progress: prog } = await readProgressAndSettingsUnlocked();
    await db.put('progress', { ...prog, xp: 250 });

    setCloudTransportForTests({
      readDoc: async () => {
        throw Object.assign(new Error('Mất mạng'), { code: 'unavailable' });
      },
      writeDoc: async () => {
        throw Object.assign(new Error('Mất mạng'), { code: 'unavailable' });
      },
    });

    const res = await signOutAccountSafely({ forceWithoutSync: false });
    expect(res.ok).toBe(false);
    expect(res.blockedByUnsyncedData).toBe(true);
    expect(res.syncError).toBeTruthy();

    // Tuyệt đối giữ nguyên phiên và không xoá IDB!
    expect(getAuthState().kind).toBe('signed-in');
    const stillProg = await (await getDb()).get('progress', 'main');
    expect(stillProg?.xp).toBe(250);
  });

  it('khi mạng treo vượt syncTimeoutMs: dừng mềm trả blockedByUnsyncedData=true và giữ nguyên IDB', async () => {
    setAuthUserForTests({
      uid: 'uid-slow-90',
      displayName: 'Tú',
      email: 'tu@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const db = await getDb();
    const { progress: prog } = await readProgressAndSettingsUnlocked();
    await db.put('progress', { ...prog, xp: 180 });

    setCloudTransportForTests({
      readDoc: () => new Promise(() => {}), // treo vô hạn mô phỏng mạng chập chờn
      writeDoc: async () => {},
    });

    const res = await signOutAccountSafely({ forceWithoutSync: false, syncTimeoutMs: 60 });
    expect(res.ok).toBe(false);
    expect(res.blockedByUnsyncedData).toBe(true);
    expect(getAuthState().kind).toBe('signed-in');
    expect((await (await getDb()).get('progress', 'main'))?.xp).toBe(180);
  });

  it('khi forceWithoutSync=true: dọn sạch IDB, chuyển về guest nhưng vẫn bảo toàn khóa ::u:${uid} (DT2-075)', async () => {
    setAuthUserForTests({
      uid: 'uid-force-90',
      displayName: 'An',
      email: 'an@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    const db = await getDb();
    const { progress: prog } = await readProgressAndSettingsUnlocked();
    await db.put('progress', { ...prog, xp: 400 });
    safeScopedSetItem('yubao-test-preserve-key', 'saved-for-an', 'test:yl090');

    setCloudTransportForTests({
      readDoc: async () => {
        throw new Error('Offline');
      },
      writeDoc: async () => {},
    });

    const res = await signOutAccountSafely({ forceWithoutSync: true });
    expect(res.ok).toBe(true);
    expect(getAuthState().kind).toBe('guest');
    expect(await (await getDb()).get('progress', 'main')).toBeUndefined();

    // Khi đăng nhập lại đúng uid-force-90, khóa scoped cục bộ vẫn còn nguyên
    setActiveAccountScope('uid-force-90');
    expect(safeScopedGetItem('yubao-test-preserve-key')).toBe('saved-for-an');
  });
});
