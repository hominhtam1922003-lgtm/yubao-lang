/**
 * Hàng đợi Đồng Bộ Đám Mây Bền Vững & Kiểm Định Riêng Tư Sao Lưu (`cloudSyncQueue.ts` — YL-156 / D-02):
 * - Debounce 3 giây (`scheduleAutoCloudSync`), đánh dấu cờ bẩn `yubao-sync-dirty-v1` (phân vùng theo `uid` DT2-075).
 * - Khi rớt mạng hoặc lỗi mạng tạm thời: giữ nguyên cờ `dirty`, tự động thử lại khi `window` bắn `online`,
 *   khi `document` trở lại `visible`, hoặc theo backoff tăng dần `5s → 30s → 120s`.
 * - Cung cấp 4 trạng thái đồng bộ trung thực (`getCloudSyncStatusSnapshot`) và quy tắc lời nhắc mềm sau Bài 1
 *   cho khách trên Safari tab (`shouldShowSafariPostLesson1SyncPrompt`) để Tab B gắn trực tiếp vào Shell/Profile.
 * - Kiểm định luật riêng tư `D-02` & `YL-135`: payload `backup_v3` gửi lên Firestore chứa **0 chuỗi đáp án gõ tự do**,
 *   **0 bản ghi `attemptLog` thô**, **0 dữ liệu âm thanh PCM/WAV**.
 */

import {
  getAuthState,
  hasPendingOfflineSync,
  syncCloudProgress,
  type LangCloudBackup,
} from './authService';
import { detectPlatformEnv, type PlatformEnvSnapshot } from './platformEnv';
import {
  onCloudSyncSucceeded,
  onProgressMutated,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
} from './storageGuard';

export const SYNC_DIRTY_KEY = 'yubao-sync-dirty-v1';
export const SYNC_DIRTY_COUNT_KEY = 'yubao-sync-dirty-count-v1';
export const CLOUD_SYNC_DEBOUNCE_MS = 3_000;
export const CLOUD_SYNC_BACKOFF_STEPS_MS: readonly number[] = [5_000, 30_000, 120_000] as const;

export type CloudSyncIndicatorState =
  | { kind: 'synced'; labelVi: string; lastSyncAt: string | null }
  | { kind: 'syncing'; labelVi: string }
  | { kind: 'pending-offline'; labelVi: string; pendingChanges: number; lastError: string | null }
  | { kind: 'guest-local'; labelVi: string };

const FORBIDDEN_CLOUD_KEYS = new Set([
  'rawTypedAnswer',
  'typedAnswer',
  'attemptLog',
  'attemptLogs',
  'rawAttemptEvents',
  'promptPreview',
  'pcm',
  'pcmBuffer',
  'wavBlob',
  'audioBlob',
  'recordedAudio',
]);

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let hooksCleanup: (() => void) | null = null;

export function isCloudSyncDirty(): boolean {
  return safeScopedGetItem(SYNC_DIRTY_KEY) === '1' || hasPendingOfflineSync();
}

export function getPendingSyncChangeCount(): number {
  const raw = safeScopedGetItem(SYNC_DIRTY_COUNT_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return isCloudSyncDirty() ? 1 : 0;
}

export function markCloudSyncDirty(reason: string): number {
  const nextCount = getPendingSyncChangeCount() + 1;
  safeScopedSetItem(SYNC_DIRTY_KEY, '1', `cloudSyncQueue:markDirty:${reason}`);
  safeScopedSetItem(SYNC_DIRTY_COUNT_KEY, String(nextCount), `cloudSyncQueue:count:${reason}`);
  return nextCount;
}

export function clearCloudSyncDirty(): void {
  safeScopedRemoveItem(SYNC_DIRTY_KEY, 'cloudSyncQueue:clearDirty');
  safeScopedRemoveItem(SYNC_DIRTY_COUNT_KEY, 'cloudSyncQueue:clearCount');
  retryAttempt = 0;
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

export async function flushCloudSyncQueueNow(opts?: {
  backoffStepsMs?: readonly number[];
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const auth = getAuthState();
  if (auth.kind !== 'signed-in') {
    return { ok: false, skipped: true, error: 'Đang ở chế độ Khách.' };
  }
  if (!isCloudSyncDirty()) {
    return { ok: true, skipped: true };
  }

  const res = await syncCloudProgress();
  if (res.ok) {
    clearCloudSyncDirty();
    return { ok: true };
  }

  // Giữ nguyên cờ dirty và lên lịch backoff 5s → 30s → 120s
  const steps = opts?.backoffStepsMs ?? CLOUD_SYNC_BACKOFF_STEPS_MS;
  if (steps.length > 0 && retryAttempt < steps.length) {
    const delayMs = steps[retryAttempt];
    retryAttempt += 1;
    if (retryTimer !== null) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (isCloudSyncDirty() && getAuthState().kind === 'signed-in') {
        void flushCloudSyncQueueNow({ backoffStepsMs: steps });
      }
    }, Math.max(0, delayMs));
  }
  return { ok: false, error: res.error };
}

/**
 * Lên lịch tự đồng bộ đám mây có chống mất gói (debounce mặc định 3 giây — YL-156):
 * - Đánh dấu cờ `yubao-sync-dirty-v1 = '1'` tức thì trước khi đợi debounce.
 * - Khi đang ở chế độ Khách không bắn lỗi, chỉ giữ tiến độ cục bộ an toàn.
 */
export function scheduleAutoCloudSync(
  reason: string,
  opts?: { debounceMs?: number; backoffStepsMs?: readonly number[] },
): void {
  const auth = getAuthState();
  if (auth.kind !== 'signed-in') return;
  markCloudSyncDirty(reason);

  const delay = opts?.debounceMs ?? CLOUD_SYNC_DEBOUNCE_MS;
  if (debounceTimer !== null) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void flushCloudSyncQueueNow({ backoffStepsMs: opts?.backoffStepsMs });
  }, Math.max(0, delay));
}

/**
 * Đăng ký các móc tự xả hàng đợi đồng bộ (`online`, `visibilitychange(visible)` và khởi động app — YL-156).
 */
export function installCloudSyncQueueHooks(opts?: {
  onlineDebounceMs?: number;
  mutationDebounceMs?: number;
  backoffStepsMs?: readonly number[];
}): () => void {
  if (hooksCleanup) {
    hooksCleanup();
    hooksCleanup = null;
  }

  let wakeTimer: ReturnType<typeof setTimeout> | null = null;
  const triggerWakeFlush = () => {
    if (getAuthState().kind !== 'signed-in' || !isCloudSyncDirty()) return;
    const waitMs = opts?.onlineDebounceMs ?? 500;
    if (wakeTimer !== null) clearTimeout(wakeTimer);
    wakeTimer = setTimeout(() => {
      wakeTimer = null;
      void flushCloudSyncQueueNow({ backoffStepsMs: opts?.backoffStepsMs });
    }, Math.max(0, waitMs));
  };

  // Nối thẳng mọi đường ghi tiến độ production (`recordStudyActivity`, `reviewCard`, `saveSettings`, `markDuoNodeCompleted`, `markLangStepDone`)
  // vào `scheduleAutoCloudSync` -> `markCloudSyncDirty` (YL-156)
  const offProgressMutated = onProgressMutated((reason) => {
    scheduleAutoCloudSync(reason, {
      debounceMs: opts?.mutationDebounceMs,
      backoffStepsMs: opts?.backoffStepsMs,
    });
  });
  const offCloudSyncSucceeded = onCloudSyncSucceeded(() => {
    clearCloudSyncDirty();
  });

  const onOnline = () => triggerWakeFlush();
  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      triggerWakeFlush();
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', onOnline);
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  // Xả ngay nếu mở lại app mà còn thay đổi pending từ phiên trước
  if (getAuthState().kind === 'signed-in' && isCloudSyncDirty()) {
    triggerWakeFlush();
  }

  const cleanup = () => {
    offProgressMutated();
    offCloudSyncSucceeded();
    if (wakeTimer !== null) {
      clearTimeout(wakeTimer);
      wakeTimer = null;
    }
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', onOnline);
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (hooksCleanup === cleanup) hooksCleanup = null;
  };
  hooksCleanup = cleanup;
  return cleanup;
}

export function resetCloudSyncQueueForTests(): void {
  hooksCleanup?.();
  hooksCleanup = null;
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  retryAttempt = 0;
  clearCloudSyncDirty();
}

function formatClockHHMM(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Trả về đúng 1 trong 4 trạng thái đồng bộ trung thực cho UI (`AppShell`, `LangShell`, `ProfileScreen` — YL-156).
 */
export function getCloudSyncStatusSnapshot(): CloudSyncIndicatorState {
  const auth = getAuthState();
  if (auth.kind !== 'signed-in') {
    return {
      kind: 'guest-local',
      labelVi: 'Chưa sao lưu đám mây (Chế độ Khách — bấm để bảo vệ tiến độ)',
    };
  }
  if (auth.syncStatus === 'syncing') {
    return { kind: 'syncing', labelVi: 'Đang sao lưu...' };
  }
  if (isCloudSyncDirty() || auth.syncStatus === 'error') {
    const count = getPendingSyncChangeCount();
    return {
      kind: 'pending-offline',
      labelVi: `Chờ có mạng để sao lưu (${count} thay đổi)`,
      pendingChanges: count,
      lastError: auth.lastSyncError ?? null,
    };
  }
  const hhmm = formatClockHHMM(auth.lastSyncAt);
  return {
    kind: 'synced',
    labelVi: hhmm ? `Đã sao lưu đám mây (${hhmm})` : 'Đã sao lưu đám mây',
    lastSyncAt: auth.lastSyncAt,
  };
}

/**
 * Quy tắc lời nhắc mềm sau Bài 1 cho khách trên Safari tab (`QĐ2` + `YL-039` + `YL-156`):
 * - TUYỆT ĐỐI KHÔNG chặn trước Bài 1 (`xp <= 0`).
 * - Chỉ gợi ý sau khi hoàn thành tối thiểu Bài 1 (`xp > 0`) ở chế độ Khách; gắn cờ ưu tiên cao khi `isIosSafariTab`.
 */
export function shouldShowSafariPostLesson1SyncPrompt(opts: {
  xp: number;
  isSignedIn: boolean;
  env?: PlatformEnvSnapshot;
}): { show: boolean; highPrioritySafariTab: boolean; messageVi: string } {
  if (opts.isSignedIn || !Number.isFinite(opts.xp) || opts.xp <= 0) {
    return { show: false, highPrioritySafariTab: false, messageVi: '' };
  }
  const env = opts.env ?? detectPlatformEnv();
  const highPrioritySafariTab = env.isIosSafariTab;
  const messageVi = highPrioritySafariTab
    ? 'Tiến độ của bạn đang chỉ lưu trên tab Safari này (có thể tự dọn sau 7 ngày không mở). Đăng nhập 1 chạm hoặc tải file sao lưu (.json) để giữ vĩnh viễn nhé!'
    : 'Tiến độ của bạn đang lưu cục bộ trên trình duyệt này. Bật sao lưu đám mây hoặc tải file sao lưu (.json) để giữ an toàn khi đổi máy.';
  return { show: true, highPrioritySafariTab, messageVi };
}

/**
 * Kiểm định payload `backup_v3` trước khi gửi lên Firestore (`D-02` & `YL-135`):
 * đảm bảo 0 chuỗi đáp án gõ tự do nguyên văn, 0 mảng `attemptLog` thô, 0 dữ liệu âm thanh PCM/WAV.
 */
export function auditCloudBackupPrivacy(backup: LangCloudBackup | Record<string, unknown>): {
  ok: boolean;
  forbiddenKeysFound: string[];
} {
  const found: string[] = [];
  const walk = (node: unknown, pathPrefix: string, depth: number): void => {
    if (depth > 8 || node === null || node === undefined || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 50); i++) {
        walk(node[i], `${pathPrefix}[${i}]`, depth + 1);
      }
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_CLOUD_KEYS.has(k)) {
        found.push(pathPrefix ? `${pathPrefix}.${k}` : k);
      }
      walk(v, pathPrefix ? `${pathPrefix}.${k}` : k, depth + 1);
    }
  };
  walk(backup, '', 0);
  return { ok: found.length === 0, forbiddenKeysFound: found };
}
