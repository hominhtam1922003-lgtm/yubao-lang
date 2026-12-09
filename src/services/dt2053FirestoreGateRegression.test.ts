/**
 * Khóa hồi quy DT2-053: chặn tuyệt đối lời gọi Firestore trần & lời gọi `void syncCloudProgress()` nuốt lỗi
 * trong `src/services/authService.ts` và toàn bộ `src/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CLOUD_BACKUP_DOC_ID,
  getAuthState,
  installOnlineSyncListener,
  markPendingOfflineSync,
  resetAllProgressAndCloud,
  setAuthUserForTests,
  setCloudTransportForTests,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { resetStorageDiagnosticsForTests } from './storageGuard';

const ROOT = process.cwd();

function walkProductionTs(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkProductionTs(full, acc);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) acc.push(full);
  }
  return acc;
}

function installMemoryLocalStorage(): void {
  const store = new Map<string, string>();
  const mock = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
}

describe('DT2-053 Regression Guard — 0 lệnh gọi Firestore trần & 0 void syncCloudProgress() nuốt lỗi', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    resetDbHandle();
    await clearAllDbStores();
  });

  it('0 lệnh gọi `void syncCloudProgress()` trên toàn bộ src/ và mọi lệnh getDoc/setDoc/deleteDoc chỉ nằm trong đúng 3 hàm cổng duy nhất của authService.ts', () => {
    const files = walkProductionTs(path.join(ROOT, 'src'));
    const bareSyncCalls: string[] = [];
    const outsideFirestoreImports: string[] = [];

    for (const file of files) {
      const rel = path.relative(ROOT, file).replace(/\\/g, '/');
      const src = fs.readFileSync(file, 'utf8');
      if (/void\s+syncCloudProgress\s*\(/.test(src)) {
        bareSyncCalls.push(rel);
      }
      if (rel !== 'src/services/authService.ts' && /firebase\/firestore|\b(?:getDoc|setDoc|deleteDoc)\s*\(/.test(src)) {
        outsideFirestoreImports.push(rel);
      }
    }

    expect(bareSyncCalls).toEqual([]);
    expect(outsideFirestoreImports).toEqual([]);

    // Trong chính authService.ts: chỉ xuất hiện đúng 1 lần gọi getDoc, 1 lần setDoc, 1 lần deleteDoc — tất cả nằm trong 3 hàm *ViaGate
    const authSrc = fs.readFileSync(path.join(ROOT, 'src/services/authService.ts'), 'utf8');
    expect((authSrc.match(/(?<!\.)\bgetDoc\s*\(/g) ?? []).length).toBe(1);
    expect((authSrc.match(/(?<!\.)\bsetDoc\s*\(/g) ?? []).length).toBe(1);
    expect((authSrc.match(/(?<!\.)\bdeleteDoc\s*\(/g) ?? []).length).toBe(1);
    expect(authSrc).toContain('async function readCloudBackupDocViaGate(');
    expect(authSrc).toContain('async function writeCloudBackupDocViaGate(');
    expect(authSrc).toContain('async function deleteCloudBackupDocViaGate(');
    // Không nuốt lỗi deleteDoc bằng `.catch(() => {})`
    expect(authSrc).not.toMatch(/deleteDoc\([^)]*\)\.catch\(\s*\(\)\s*=>\s*\{\s*\}\s*\)/);
  });

  it('cổng ghi Firestore áp chặt docId backup_v3, đúng 2 khóa { json, updatedAt } và giữ lỗi rõ khi đồng bộ nền / reset lỗi', async () => {
    const writtenDocs: Array<{ docId: string; keys: string[] }> = [];
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async (_uid, docId, payload) => {
        writtenDocs.push({ docId, keys: Object.keys(payload).sort() });
      },
      deleteDoc: async () => {
        throw Object.assign(new Error('Permission denied'), { code: 'firestore/permission-denied' });
      },
    });

    setAuthUserForTests({
      uid: 'dt2053-user',
      displayName: 'Test User',
      email: 't@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    // Reset khi deleteDoc gặp lỗi quyền (không phải not-found) -> KHÔNG nuốt lỗi im lặng!
    const failedReset = await resetAllProgressAndCloud();
    expect(failedReset.ok).toBe(false);
    expect(failedReset.error).toBeTruthy();
    expect(failedReset.error).not.toContain('Permission denied');

    // Khi deleteDoc trả not-found -> tiếp tục ghi tombstone đúng chuẩn 2 khóa { json, updatedAt } vào backup_v3
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async (_uid, docId, payload) => {
        writtenDocs.push({ docId, keys: Object.keys(payload).sort() });
      },
      deleteDoc: async () => {
        throw Object.assign(new Error('Not found'), { code: 'firestore/not-found' });
      },
    });
    const okReset = await resetAllProgressAndCloud();
    expect(okReset.ok).toBe(true);
    expect(writtenDocs.length).toBe(1);
    expect(writtenDocs[0].docId).toBe(CLOUD_BACKUP_DOC_ID);
    expect(writtenDocs[0].keys).toEqual(['json', 'updatedAt']);

    // Online listener đi qua triggerBackgroundSync: khi cloud lỗi -> cập nhật AuthState.lastSyncError (0 nuốt lỗi)
    setCloudTransportForTests({
      readDoc: async () => {
        throw Object.assign(new Error('Unavailable'), { code: 'firestore/unavailable' });
      },
      writeDoc: async () => {},
    });
    markPendingOfflineSync();
    const listeners = new Map<string, Set<() => void>>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      value: {
        addEventListener: (ev: string, fn: () => void) => {
          const s = listeners.get(ev) ?? new Set();
          s.add(fn);
          listeners.set(ev, s);
        },
        removeEventListener: (ev: string, fn: () => void) => {
          listeners.get(ev)?.delete(fn);
        },
      },
      configurable: true,
      writable: true,
    });
    try {
      const cleanup = installOnlineSyncListener(5);
      listeners.get('online')?.forEach((fn) => fn());
      await new Promise((r) => setTimeout(r, 40));
      cleanup();
      const st = getAuthState();
      expect(st.kind).toBe('signed-in');
      if (st.kind === 'signed-in') {
        expect(st.syncStatus).toBe('error');
        expect(st.lastSyncError).toBeTruthy();
      }
    } finally {
      Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
    }
  });
});
