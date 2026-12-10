/**
 * Hệ thống Tài Khoản & Đồng Bộ Đám Mây Đa Phương Thức cho Yubao Lang (`authService.ts`):
 * - Chế độ Khách (Guest Mode): Mặc định vào học ngay 0 cản trở, lưu trọn XP/Chuỗi/FSRS trên máy.
 * - Đăng nhập bằng Google (Firebase GoogleAuthProvider).
 * - Đăng nhập & Xác minh Số điện thoại SMS OTP (+84 Việt Nam · Firebase Phone Auth).
 * - Đăng ký / Đăng nhập bằng Email + Mật khẩu & Quên mật khẩu.
 * - Tự động GỘP tiến độ Khách lên mây khi đăng nhập (0 mất bài đã học ở bất kỳ ngôn ngữ nào!).
 */

import { onUserSignedInStoragePersist } from './cacheBudgetManager';
import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebaseConfig';
import {
  clearAllDbStores,
  getDb,
  type CurrencyLedger,
  type ProgressRecord,
  type SettingsFieldKey,
  type SettingsRecord,
  type SrsCardRecord,
  type WeaknessProfileRecord,
} from './db';
import {
  clearMonthlyAttemptRollups,
  getMonthlyAttemptRollups,
  importMonthlyAttemptRollups,
  maybeRunDailyAttemptLogCompaction,
  mergeMonthlyAttemptRollups,
  type MonthlyAttemptRollup,
} from './attemptLogCompactor';
import {
  hydrateFlaggedContentItemIds,
  importWeaknessProfiles,
  listWeaknessProfiles,
  mergeWeaknessProfileSnapshots,
  resolveAnonymousContentTelemetryOptIn,
} from './weaknessProfile';
import {
  clearLangLocalData,
  exportDailyQuestCloudSnapshot,
  exportMultiLangCloudSnapshot,
  importDailyQuestCloudSnapshot,
  importMultiLangCloudSnapshot,
  mergeDailyQuestCloudSnapshots,
  mergeMultiLangCloudSnapshots,
  type DailyQuestCloudSnapshot,
  type MultiLangCloudSnapshot,
} from './langProgressStore';
import {
  clearDuoLocalData,
  exportDuoCloudSnapshot,
  importDuoCloudSnapshot,
  mergeDuoCloudSnapshots,
  type DuoCloudSnapshot,
} from './mistakeBank';
import {
  computeStreak,
  MAX_STREAK_FREEZES,
  readProgressAndSettingsUnlocked,
} from './srsEngine';
import {
  auditCloudBackupPrivacy,
  getUtf8ByteLength,
  MAX_BACKUP_BYTES,
  MAX_FIRESTORE_DOC_UTF8_BYTES,
  MAX_VALID_GEMS,
  signBackupEnvelope,
  validateAndSanitizeBackup,
} from './securityGuard';
import {
  CLOUD_SYNC_LOCK,
  emitCloudSyncSucceeded,
  PROGRESS_MUTATION_LOCK,
  purgeAllScopedKeysForUid,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
  safeStorageGetItem,
  safeStorageRemoveItem,
  safeStorageSetItem,
  setActiveAccountScope,
  withExclusiveLock,
} from './storageGuard';
import { clearSessionDraft } from './sessionDraft';
import { purgeAllRecordedBuffers } from './recorder';
import { detectInAppBrowser, detectPlatformEnv } from './platformEnv';
import { recordPrivacyConsent } from './privacyConsent';
import { getTrustedNowIso, syncServerClock } from './trustedClock';
import {
  exportBrainCloudSnapshot,
  importBrainCloudSnapshot,
  invalidateBrainCache,
  mergeBrainCloudSnapshots,
  resetAllBrainStates,
  type YubaoBrainStore,
} from './yubaoBrain';
import { clearMockBestScores } from './yubaoScore';

export const CLOUD_BACKUP_DOC_ID = 'backup_v3' as const;
export const PENDING_CLOUD_SYNC_KEY = 'yubao-pending-cloud-sync-v1';
export const AUTH_DIAGNOSTICS_KEY = 'yubao-auth-diagnostics-v1';
const MAX_AUTH_DIAGNOSTICS = 15;
const SYNC_META_KEY_PREFIX = 'yubao_cloud_sync_meta_v1:';
const LOCAL_OWNER_UID_KEY = 'yubao-local-owner-uid-v1';

export type AuthDiagnosticFlow =
  | 'auth-init'
  | 'google-popup'
  | 'google-redirect-start'
  | 'google-redirect-result'
  | 'phone-recaptcha-render'
  | 'phone-sms-send'
  | 'phone-otp-verify'
  | 'email-signin'
  | 'email-signup'
  | 'password-reset'
  | 'cloud-sync'
  | 'cloud-reset'
  | 'account-delete'
  | 'sign-out';

export interface AuthDiagnosticEntry {
  at: string;
  flow: AuthDiagnosticFlow;
  outcome: 'ok' | 'cancelled' | 'error';
  /** Mã lỗi nguyên văn từ Firebase SDK (vd `auth/billing-not-enabled`, `auth/unauthorized-domain`, `auth/popup-blocked`). */
  code: string;
  rawMessage?: string;
  mode?: 'popup' | 'redirect';
  authDomain?: string;
  origin?: string;
}

const authDiagnosticsBuffer: AuthDiagnosticEntry[] = [];

function getSafeRuntimeOrigin(): string | undefined {
  try {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin;
    }
  } catch {
    // ignore
  }
  return undefined;
}

function getSafeRuntimeHostname(): string {
  try {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      return window.location.hostname.trim().toLowerCase();
    }
  } catch {
    // ignore
  }
  return '';
}

export function isCrossOriginAuthDomain(
  hostname = getSafeRuntimeHostname(),
  authDomain = FIREBASE_CONFIG.authDomain,
): boolean {
  const host = hostname.trim().toLowerCase();
  const domain = String(authDomain ?? '').trim().toLowerCase();
  if (!host || !domain || host === 'localhost' || host === '127.0.0.1') return false;
  return host !== domain;
}

/**
 * Trích xuất mã lỗi Firebase nguyên văn (`error.code`), tuyệt đối không nuốt mã lỗi.
 * Hỗ trợ cả trường hợp Firebase bọc mã lỗi trong `Error("Firebase: Error (auth/...).")`.
 */
export function extractRawFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const raw = String((err as { code?: unknown }).code ?? '').trim();
    if (raw) return raw;
  }
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const match = msg.match(/\(((?:auth|firestore|app-check|storage)\/[a-z0-9-]+)\)/i);
  if (match?.[1]) return match[1].toLowerCase();
  return 'unknown';
}

function extractRawErrorMessage(err: unknown): string | undefined {
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const cleaned = msg.trim();
  return cleaned ? cleaned.slice(0, 240) : undefined;
}

function loadPersistedAuthDiagnostics(): AuthDiagnosticEntry[] {
  try {
    const raw = safeStorageGetItem(AUTH_DIAGNOSTICS_KEY);
    if (!raw) return [...authDiagnosticsBuffer];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is AuthDiagnosticEntry => Boolean(x && typeof x.code === 'string' && typeof x.flow === 'string'));
    }
  } catch {
    // ignore parse error
  }
  return [...authDiagnosticsBuffer];
}

function recordAuthDiagnostic(
  partial: Omit<AuthDiagnosticEntry, 'at' | 'authDomain' | 'origin'> & {
    authDomain?: string;
    origin?: string;
  },
): AuthDiagnosticEntry {
  const entry: AuthDiagnosticEntry = {
    at: new Date().toISOString(),
    flow: partial.flow,
    outcome: partial.outcome,
    code: partial.code || 'unknown',
    ...(partial.rawMessage ? { rawMessage: partial.rawMessage } : {}),
    ...(partial.mode ? { mode: partial.mode } : {}),
    authDomain: partial.authDomain ?? (FIREBASE_CONFIG.authDomain || undefined),
    origin: partial.origin ?? getSafeRuntimeOrigin(),
  };

  const existing = loadPersistedAuthDiagnostics();
  existing.push(entry);
  const trimmed = existing.slice(-MAX_AUTH_DIAGNOSTICS);
  authDiagnosticsBuffer.length = 0;
  authDiagnosticsBuffer.push(...trimmed);
  safeStorageSetItem(AUTH_DIAGNOSTICS_KEY, JSON.stringify(trimmed), 'authService:recordAuthDiagnostic');

  if (entry.outcome === 'error' || entry.outcome === 'cancelled') {
    console.error(`[Yubao Auth][${entry.flow}] code=${entry.code}`, {
      outcome: entry.outcome,
      code: entry.code,
      rawMessage: entry.rawMessage,
      mode: entry.mode,
      authDomain: entry.authDomain,
      origin: entry.origin,
      at: entry.at,
    });
  } else {
    console.info(`[Yubao Auth][${entry.flow}] code=${entry.code}`, {
      mode: entry.mode,
      authDomain: entry.authDomain,
      origin: entry.origin,
    });
  }
  return entry;
}

export function getAuthDiagnostics(): AuthDiagnosticEntry[] {
  return loadPersistedAuthDiagnostics();
}

export function getLastAuthDiagnostic(): AuthDiagnosticEntry | null {
  const list = loadPersistedAuthDiagnostics();
  return list.length > 0 ? list[list.length - 1] : null;
}

export function clearAuthDiagnostics(): void {
  authDiagnosticsBuffer.length = 0;
  safeStorageRemoveItem(AUTH_DIAGNOSTICS_KEY, 'authService:clearAuthDiagnostics');
}

// Gắn đầu đọc chẩn đoán chỉ-đọc (0 PII) lên globalThis để kiểm ngay mã lỗi nguyên văn trên Chrome DevTools live
try {
  if (typeof globalThis !== 'undefined') {
    (globalThis as Record<string, unknown>).__YUBAO_AUTH_DIAG__ = {
      list: () => getAuthDiagnostics(),
      last: () => getLastAuthDiagnostic(),
      clear: () => clearAuthDiagnostics(),
      config: () => ({
        configured: isFirebaseConfigured(),
        authDomain: FIREBASE_CONFIG.authDomain,
        projectId: FIREBASE_CONFIG.projectId,
        origin: getSafeRuntimeOrigin(),
        crossOriginAuthDomain: isCrossOriginAuthDomain(),
      }),
    };
  }
} catch {
  // ignore in restricted realms
}

const NON_RETRYABLE_SYNC_CODES = new Set([
  'cloud-backup-unreadable',
  'cloud-backup-clamped',
  'cloud-backup-incompatible-fields',
  'payload-too-large',
]);

export function hasPendingOfflineSync(): boolean {
  return safeScopedGetItem(PENDING_CLOUD_SYNC_KEY) === '1';
}

export function markPendingOfflineSync(): void {
  safeScopedSetItem(PENDING_CLOUD_SYNC_KEY, '1', 'authService:markPendingOfflineSync');
}

export function clearPendingOfflineSync(): void {
  safeScopedRemoveItem(PENDING_CLOUD_SYNC_KEY, 'authService:clearPendingOfflineSync');
}

export interface CloudSyncTransport {
  readDoc: (uid: string, docId: string) => Promise<{ exists: boolean; json?: string; serverNowMs?: number }>;
  writeDoc: (uid: string, docId: string, payload: { json: string; updatedAt: string }) => Promise<void>;
  deleteDoc?: (uid: string, docId: string) => Promise<void>;
  /** Mock xóa tài khoản định danh Firebase Auth (`deleteUser`) cho kiểm thử YL-096. */
  deleteAuthUser?: (uid: string) => Promise<void>;
}

let testCloudTransport: CloudSyncTransport | null = null;

export function setCloudTransportForTests(transport: CloudSyncTransport | null): void {
  testCloudTransport = transport;
}

export function getLocalOwnerUid(): string | null {
  return safeStorageGetItem(LOCAL_OWNER_UID_KEY);
}

export function setLocalOwnerUid(uid: string | null): void {
  if (!uid) {
    safeStorageRemoveItem(LOCAL_OWNER_UID_KEY, 'authService:clearLocalOwnerUid');
  } else {
    safeStorageSetItem(LOCAL_OWNER_UID_KEY, uid, 'authService:setLocalOwnerUid');
  }
}

interface PersistedSyncMeta {
  lastSyncAt: string | null;
  lastSyncError: string | null;
  lastSyncErrorAt: string | null;
}

function readPersistedSyncMeta(uid: string): PersistedSyncMeta {
  try {
    const raw = safeStorageGetItem(`${SYNC_META_KEY_PREFIX}${uid}`);
    if (!raw) return { lastSyncAt: null, lastSyncError: null, lastSyncErrorAt: null };
    const parsed = JSON.parse(raw) as Partial<PersistedSyncMeta>;
    return {
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      lastSyncError: typeof parsed.lastSyncError === 'string' ? parsed.lastSyncError : null,
      lastSyncErrorAt: typeof parsed.lastSyncErrorAt === 'string' ? parsed.lastSyncErrorAt : null,
    };
  } catch {
    return { lastSyncAt: null, lastSyncError: null, lastSyncErrorAt: null };
  }
}

function writePersistedSyncMeta(uid: string, meta: PersistedSyncMeta): void {
  safeStorageSetItem(`${SYNC_META_KEY_PREFIX}${uid}`, JSON.stringify(meta), 'authService:writePersistedSyncMeta');
}

export interface AuthUserView {
  uid: string;
  displayName: string | null;
  email: string | null;
  phoneNumber: string | null;
  photoURL: string | null;
  provider: 'google' | 'phone' | 'email';
}

export type AuthState =
  | { kind: 'guest' }
  | { kind: 'loading' }
  | {
      kind: 'signed-in';
      user: AuthUserView;
      lastSyncAt: string | null;
      lastSyncError?: string | null;
      lastSyncErrorAt?: string | null;
      syncStatus?: 'idle' | 'syncing' | 'ok' | 'error';
    }
  | { kind: 'error'; message: string };

export interface LangCloudBackup {
  version: 2;
  exportedAt: string;
  progress: ProgressRecord;
  settings: SettingsRecord;
  cards: SrsCardRecord[];
  duoState: DuoCloudSnapshot;
  langState: MultiLangCloudSnapshot;
  /** Nhiệm vụ ngày đồng bộ theo tài khoản để áp trần 1 lần/ngày xuyên thiết bị (DT2-069). */
  dailyQuests?: DailyQuestCloudSnapshot;
  /** Trạng thái Yubao Brain IRT 3 ngôn ngữ đồng bộ đám mây (DT2-064). */
  brainState?: YubaoBrainStore;
  /** Hồ sơ điểm yếu dài hạn gọn (trần cứng ≤60 bản ghi & ≤48 KB UTF-8, 0 đáp án gõ tự do — YL-146). */
  weaknessProfiles?: WeaknessProfileRecord[];
  /** Tổng hợp lỗi theo tháng sau nén 90 ngày (YL-146 / D-05). */
  monthlyAttemptRollups?: MonthlyAttemptRollup[];
}

let state: AuthState = { kind: 'guest' };
const listeners = new Set<(s: AuthState) => void>();
let fbRuntime: {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
} | null = null;
let pendingPhoneConfirm: import('firebase/auth').ConfirmationResult | null = null;
let activeRecaptcha: import('firebase/auth').RecaptchaVerifier | null = null;
let authStateUnsubscribe: (() => void) | null = null;
let googleAuthInFlight = false;

function notify(next: AuthState) {
  state = next;
  listeners.forEach((fn) => fn(next));
}

export function getAuthState(): AuthState {
  return state;
}

export function isGuestMode(): boolean {
  return state.kind !== 'signed-in';
}

export function onAuthState(fn: (s: AuthState) => void): () => void {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

/** Chuẩn hóa số điện thoại Việt Nam sang chuẩn quốc tế E.164 (`0912345678` -> `+84912345678`). */
export function normalizeVietnamPhoneE164(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (/^\+840[35789]\d{8}$/.test(cleaned)) return `+84${cleaned.slice(4)}`;
  if (/^840[35789]\d{8}$/.test(cleaned)) return `+84${cleaned.slice(3)}`;
  if (/^\+84[35789]\d{8}$/.test(cleaned)) return cleaned;
  if (/^0[35789]\d{8}$/.test(cleaned)) return `+84${cleaned.slice(1)}`;
  if (/^84[35789]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^[35789]\d{8}$/.test(cleaned)) return `+84${cleaned}`;
  if (/^\+(?!84)[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  return null;
}

export function resetPhoneRecaptcha(clearPendingConfirm = false): void {
  if (activeRecaptcha) {
    try {
      activeRecaptcha.clear();
    } catch {
      // ignore
    }
    activeRecaptcha = null;
  }
  if (clearPendingConfirm) {
    pendingPhoneConfirm = null;
  }
}

export function mapFirebaseError(err: unknown): string {
  const extracted = extractRawFirebaseErrorCode(err);
  const rawCode = extracted === 'unknown' ? '' : extracted;
  const normalizedCode = rawCode.startsWith('firestore/') ? rawCode.slice('firestore/'.length) : rawCode;
  switch (normalizedCode) {
    case 'permission-denied':
      return 'Tài khoản tạm chưa đồng bộ được lên đám mây lúc này. Dữ liệu học vẫn còn trên máy — bạn thử đăng nhập lại rồi đồng bộ sau nhé.';
    case 'unauthenticated':
      return 'Phiên đăng nhập đã hết hạn. Dữ liệu trên máy vẫn an toàn — bạn đăng nhập lại để tiếp tục đồng bộ nhé.';
    case 'unavailable':
      return 'Tạm chưa kết nối được với đám mây (do mạng yếu hoặc máy chủ đang bận). Tiến độ học vẫn đang được giữ an toàn trên máy — bạn thử lại sau ít phút nhé.';
    case 'deadline-exceeded':
      return 'Kết nối đồng bộ hơi lâu nên tạm dừng. Dữ liệu trên máy vẫn còn nguyên — bạn kiểm tra mạng rồi thử lại nhé.';
    case 'resource-exhausted':
      return 'Dữ liệu sao lưu hơi nặng hoặc đám mây đang quá tải tạm thời. Bạn hãy tải bản sao lưu về máy để giữ phòng hờ nhé.';
    case 'invalid-argument':
      return 'Dữ liệu đồng bộ hơi lớn hoặc chưa khớp định dạng. Bạn hãy tải bản sao lưu về máy để giữ an toàn tiến độ nhé.';
    case 'failed-precondition':
      return 'Đám mây đang bận cập nhật nên chưa đồng bộ ngay được. Dữ liệu trên máy vẫn an toàn — bạn tải lại trang rồi thử lại nhé.';
    case 'aborted':
    case 'cancelled':
      return 'Quá trình đồng bộ vừa bị ngắt giữa chừng. Dữ liệu trên máy vẫn còn nguyên — bạn bấm đồng bộ lại nhé.';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Số điện thoại chưa đúng định dạng (ví dụ: 0912345678 hoặc +84912345678).';
    case 'auth/invalid-verification-code':
      return 'Mã xác minh SMS 6 số chưa đúng. Bạn kiểm tra lại tin nhắn rồi nhập lại nhé.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'Mã xác minh đã hết hạn. Bạn bấm gửi lại mã mới nhé.';
    case 'auth/too-many-requests':
      return 'Hệ thống đang tạm nghỉ một chút để giữ an toàn cho tài khoản. Bạn chờ ít phút rồi thử lại nhé.';
    case 'auth/quota-exceeded':
      return 'Hôm nay hệ thống tạm hết lượt gửi tin nhắn SMS. Bạn chuyển sang đăng nhập bằng Google hoặc Email cho nhanh nhé.';
    case 'auth/operation-not-allowed':
      return 'Đăng nhập bằng số điện thoại hiện đang tạm tắt. Bạn hãy dùng Google hoặc Email ngay bên cạnh nhé.';
    case 'auth/billing-not-enabled':
      return 'Tính năng gửi tin nhắn SMS đang tạm bảo trì. Bạn chọn đăng nhập bằng Google hoặc Email để vào học ngay nhé.';
    case 'auth/unauthorized-domain':
    case 'auth/app-not-authorized':
      return 'Địa chỉ web hiện tại chưa hỗ trợ đăng nhập trực tiếp. Bạn mở lại ứng dụng tại yubao.online rồi thử lại nhé.';
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-client-identifier':
    case 'auth/recaptcha-render-timeout':
      return 'Chưa hoàn tất bước kiểm tra bảo mật cho số điện thoại. Bạn thử tắt trình chặn quảng cáo, tải lại trang hoặc đăng nhập bằng Google / Email nhé.';
    case 'auth/phone-send-timeout':
      return 'Hệ thống gửi mã SMS phản hồi hơi lâu nên tạm dừng. Bạn thử lại sau ít phút hoặc đăng nhập bằng Google / Email nhé.';
    case 'auth/redirect-storage-partitioned':
      return 'Trình duyệt đang chặn giữ phiên khi quay lại từ trang đăng nhập Google. Bạn thử mở trực tiếp trên trình duyệt thường hoặc đăng nhập bằng Email nhé.';
    case 'auth/network-request-failed':
      return 'Chưa kết nối được mạng. Tiến độ học trên máy vẫn an toàn — bạn kiểm tra Internet rồi thử lại nhé.';
    case 'auth/internal-error':
      return 'Hệ thống gửi mã SMS đang gặp trục trặc nhỏ. Bạn thử lại sau ít phút hoặc đăng nhập bằng Google / Email nhé.';
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
    case 'auth/popup-blocked':
      return 'Trình duyệt đã chặn cửa sổ bật lên đăng nhập Google. Hãy cho phép cửa sổ bật lên hoặc thử lại.';
    case 'auth/cancelled-popup-request':
    case 'auth/redirect-cancelled-by-user':
      return 'Phiên đăng nhập Google đã bị huỷ trước khi hoàn tất. Bạn có thể bấm thử lại hoặc đăng nhập bằng Email.';
    case 'auth/redirect-operation-pending':
      return 'Đăng nhập Google đang được xử lý dở. Bạn chờ vài giây rồi thử lại nhé.';
    case 'auth/invalid-action-code':
    case 'auth/invalid-continue-uri':
    case 'auth/unauthorized-continue-uri':
      return 'Đường dẫn quay lại sau khi đăng nhập Google đã cũ hoặc bị gián đoạn. Bạn mở trực tiếp yubao.online bằng Safari hoặc Chrome rồi thử lại nhé.';
    case 'auth/web-storage-unsupported':
    case 'auth/missing-initial-state':
      return 'Trình duyệt đang chặn bộ nhớ phiên (hoặc ở chế độ Duyệt riêng tư) nên không thể hoàn tất quay lại từ Google. Hãy tắt Duyệt riêng tư, bật Cookie hoặc đăng nhập bằng Email.';
    case 'auth/email-already-in-use':
      return 'Email này đã có tài khoản. Hãy chuyển sang tab Đăng nhập.';
    case 'auth/invalid-email':
      return 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@gmail.com).';
    case 'auth/missing-password':
      return 'Bạn hãy nhập mật khẩu để tiếp tục nhé.';
    case 'auth/user-not-found':
      return 'Không tìm thấy tài khoản với email này. Hãy kiểm tra lại hoặc chuyển sang tạo tài khoản mới.';
    case 'auth/user-disabled':
      return 'Tài khoản này đang tạm khoá. Bạn hãy liên hệ đội ngũ hỗ trợ để được mở lại nhé.';
    case 'auth/account-exists-with-different-credential':
      return 'Email này đã được đăng ký bằng phương thức khác (Google hoặc Email). Hãy thử đăng nhập bằng phương thức ban đầu.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu chưa chính xác.';
    case 'auth/weak-password':
      return 'Mật khẩu cần tối thiểu 6 ký tự.';
    case 'auth/requires-recent-login':
      return 'Để tránh xoá nhầm tài khoản, bạn hãy đăng nhập lại một lần nữa rồi bấm Xoá tài khoản để hoàn tất nhé.';
    default: {
      const msg = err instanceof Error ? err.message : '';
      if (/requested action is invalid/i.test(msg)) {
        return 'Phiên đăng nhập Google vừa bị gián đoạn trên trình duyệt di động. Bạn mở lại bằng Safari/Chrome thường hoặc đăng nhập bằng Email nhé.';
      }
      if (rawCode) {
        console.warn('[Yubao Auth] Unmapped auth/cloud error code:', rawCode, msg);
      }
      if (!msg || /^Firebase:/i.test(msg) || /Missing or insufficient permissions/i.test(msg)) {
        return 'Tạm chưa kết nối được dịch vụ tài khoản lúc này. Dữ liệu học trên máy vẫn an toàn — bạn thử lại sau ít phút nhé.';
      }
      return msg;
    }
  }
}

async function ensureFirebase() {
  if (!isFirebaseConfigured()) {
    throw new Error('Tính năng tài khoản đám mây chưa sẵn sàng trên bản này. Tiến độ học vẫn đang được lưu an toàn trên máy của bạn.');
  }
  if (fbRuntime) return fbRuntime;
  const [{ initializeApp, getApps }, { getAuth }, { getFirestore }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  fbRuntime = { auth: getAuth(app), db: getFirestore(app) };
  return fbRuntime;
}

/**
 * Cổng Firestore hợp lệ duy nhất cho tài liệu sao lưu đám mây `users/{uid}/yubao_lang/backup_v3` (DT2-053):
 * - Mọi đọc / ghi / xoá Firestore trong toàn ứng dụng PHẢI đi qua 3 hàm cổng này (cấm gọi `getDoc`/`setDoc`/`deleteDoc` rải rác).
 * - Khóa cứng `CLOUD_BACKUP_DOC_ID === 'backup_v3'`, đúng 2 khóa `{ json, updatedAt }` khớp `firestore.rules`,
 *   và kiểm soát trần kích thước 512 KB (`MAX_BACKUP_BYTES` / `MAX_FIRESTORE_DOC_UTF8_BYTES`) ngay tại cổng ghi.
 */
async function readCloudBackupDocViaGate(
  uid: string,
): Promise<{ exists: boolean; json?: string; serverNowMs?: number }> {
  if (testCloudTransport) {
    return testCloudTransport.readDoc(uid, CLOUD_BACKUP_DOC_ID);
  }
  const { db } = await ensureFirebase();
  const { doc, getDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'yubao_lang', CLOUD_BACKUP_DOC_ID);
  const snap = await getDoc(ref);
  const snapData = snap.exists() ? snap.data() : undefined;
  return {
    exists: snap.exists(),
    json: snapData ? (snapData.json as string | undefined) : undefined,
  };
}

async function writeCloudBackupDocViaGate(
  uid: string,
  payload: { json: string; updatedAt: string },
  opts?: { merge?: boolean },
): Promise<void> {
  const utf8Bytes = getUtf8ByteLength(payload.json);
  if (payload.json.length > MAX_BACKUP_BYTES || utf8Bytes > MAX_FIRESTORE_DOC_UTF8_BYTES) {
    throw Object.assign(
      new Error(
        'Bản sao lưu hiện hơi lớn (vượt mức 512 KB cho phép trên đám mây). Dữ liệu trên máy vẫn an toàn — bạn hãy tải tệp sao lưu về máy để giữ phòng hờ nhé.',
      ),
      { code: 'payload-too-large' },
    );
  }
  const strictDocPayload = { json: payload.json, updatedAt: payload.updatedAt };
  if (testCloudTransport) {
    await testCloudTransport.writeDoc(uid, CLOUD_BACKUP_DOC_ID, strictDocPayload);
    return;
  }
  const { db } = await ensureFirebase();
  const { doc, setDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'yubao_lang', CLOUD_BACKUP_DOC_ID);
  await setDoc(ref, strictDocPayload, { merge: opts?.merge ?? true });
}

async function deleteCloudBackupDocViaGate(
  uid: string,
  opts?: { ignoreNotFound?: boolean },
): Promise<void> {
  try {
    if (testCloudTransport) {
      if (testCloudTransport.deleteDoc) {
        await testCloudTransport.deleteDoc(uid, CLOUD_BACKUP_DOC_ID);
      }
      return;
    }
    const { db } = await ensureFirebase();
    const { deleteDoc, doc } = await import('firebase/firestore');
    const ref = doc(db, 'users', uid, 'yubao_lang', CLOUD_BACKUP_DOC_ID);
    await deleteDoc(ref);
  } catch (err) {
    const rawCode =
      typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
    if (opts?.ignoreNotFound && (rawCode === 'not-found' || rawCode === 'firestore/not-found')) {
      return;
    }
    throw err;
  }
}

function toUserView(u: import('firebase/auth').User): AuthUserView {
  const pid = u.providerData[0]?.providerId ?? '';
  const provider: AuthUserView['provider'] =
    pid.includes('google') ? 'google' : pid.includes('phone') || u.phoneNumber ? 'phone' : 'email';
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    phoneNumber: u.phoneNumber,
    photoURL: u.photoURL,
    provider,
  };
}

async function exportFullBackupUnlocked(): Promise<LangCloudBackup> {
  const { progress, settings, cards } = await readProgressAndSettingsUnlocked();
  const [weaknessProfiles] = await Promise.all([listWeaknessProfiles()]);
  const monthlyAttemptRollups = getMonthlyAttemptRollups();
  return {
    version: 2,
    exportedAt: getTrustedNowIso(),
    progress,
    settings,
    cards,
    duoState: exportDuoCloudSnapshot(),
    langState: exportMultiLangCloudSnapshot(),
    dailyQuests: exportDailyQuestCloudSnapshot(),
    brainState: exportBrainCloudSnapshot(),
    ...(weaknessProfiles.length > 0 ? { weaknessProfiles: mergeWeaknessProfileSnapshots(weaknessProfiles, []) } : {}),
    ...(monthlyAttemptRollups.length > 0 ? { monthlyAttemptRollups } : {}),
  };
}

export async function exportFullBackup(): Promise<LangCloudBackup> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => exportFullBackupUnlocked());
}

function mergeDeviceCounters(
  a?: Record<string, number>,
  b?: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const va = Number(a?.[k] ?? 0);
    const vb = Number(b?.[k] ?? 0);
    const merged = Math.max(Number.isFinite(va) ? va : 0, Number.isFinite(vb) ? vb : 0);
    if (merged > 0) out[k] = Math.round(merged);
  }
  return out;
}

function sumCounter(map: Record<string, number>): number {
  let total = 0;
  for (const v of Object.values(map)) {
    if (Number.isFinite(v) && v > 0) total += v;
  }
  return Math.round(total);
}

function mergeAdditiveMetric(
  valA: number,
  valB: number,
  mapA: Record<string, number> | undefined,
  mapB: Record<string, number> | undefined,
  devA: string | undefined,
  devB: string | undefined,
): { total: number; byDevice?: Record<string, number> } {
  const hasMapA = Boolean(mapA && Object.keys(mapA).length > 0);
  const hasMapB = Boolean(mapB && Object.keys(mapB).length > 0);
  if (hasMapA || hasMapB) {
    const effA = hasMapA ? mapA! : valA > 0 ? { [devA ?? 'legacy-a']: valA } : {};
    const effB = hasMapB ? mapB! : valB > 0 ? { [devB ?? 'legacy-b']: valB } : {};
    const merged = mergeDeviceCounters(effA, effB);
    return {
      total: Math.max(valA, valB, sumCounter(merged)),
      byDevice: merged,
    };
  }
  if (devA && devB && devA !== devB && valA > 0 && valB > 0) {
    const merged = { [devA]: valA, [devB]: valB };
    return { total: valA + valB, byDevice: merged };
  }
  return { total: Math.max(valA, valB) };
}

function mergeCurrencyMetric(opts: {
  balA: number;
  balB: number;
  ledgerA?: CurrencyLedger;
  ledgerB?: CurrencyLedger;
  tsA: string;
  tsB: string;
  maxCap: number;
}): { balance: number; ledger?: CurrencyLedger; updatedAt: string } {
  const { balA, balB, ledgerA, ledgerB, tsA, tsB, maxCap } = opts;
  const newestTs = tsA >= tsB ? tsA : tsB;

  // Cả hai nhánh có sổ cái PN-Counter -> gộp earned/spent theo thiết bị (không hồi sinh tiền đã tiêu, không mất tiền đã kiếm!)
  if (ledgerA && ledgerB) {
    const initial = Math.max(ledgerA.initial, ledgerB.initial);
    const earned = mergeDeviceCounters(ledgerA.earned, ledgerB.earned);
    const spent = mergeDeviceCounters(ledgerA.spent, ledgerB.spent);
    const balance = Math.max(0, Math.min(maxCap, initial + sumCounter(earned) - sumCounter(spent)));
    return {
      balance,
      ledger: { initial, earned, spent },
      updatedAt: newestTs,
    };
  }

  // Fallback tương thích bản ghi cũ (thiếu sổ cái ở 1 hoặc 2 phía): mốc thời gian mới nhất thắng, TUYỆT ĐỐI không dùng Math.max (DT2-057)
  if (tsA && tsB) {
    const takeA = tsA >= tsB;
    return {
      balance: Math.max(0, Math.min(maxCap, takeA ? balA : balB)),
      ledger: takeA ? ledgerA : ledgerB,
      updatedAt: newestTs,
    };
  }
  const balance = Math.max(0, Math.min(maxCap, tsB > tsA ? balB : balA));
  return {
    balance,
    ledger: tsB > tsA ? ledgerB : ledgerA,
    updatedAt: newestTs || new Date().toISOString(),
  };
}

function computeStreakFromMergedDates(activeDates: string[], frozenDates: string[]): number {
  return computeStreak(activeDates, frozenDates);
}

const MERGEABLE_SETTINGS_FIELDS: SettingsFieldKey[] = [
  'learnerName',
  'activeLang',
  'track',
  'ageBand',
  'sessionLimitMinutes',
  'lockedTracks',
  'voiceCloudAllowed',
  'privacyPolicyVersion',
  'privacyConsentAt',
  'anonymousContentTelemetryOptIn',
  'reason',
  'startingLevel',
  'dailyGoalMinutes',
  'pinyinMode',
  'theme',
];

export function mergeFullBackups(local: LangCloudBackup, cloud: LangCloudBackup): LangCloudBackup {
  const pA = local.progress;
  const pB = cloud.progress;

  // 0. Cơ chế Tombstone thắng Union/Max (DT2-076):
  // Nếu một phía vừa thực hiện "Xóa toàn bộ tiến độ" tại mốc mới hơn mọi cập nhật của phía còn lại,
  // tombstone thắng tuyệt đối để máy cũ không hồi sinh dữ kiện đã xóa!
  const tombA = pA.resetTombstoneAt ?? '';
  const tombB = pB.resetTombstoneAt ?? '';
  const tsLocalActivity = pA.updatedAt ?? local.exportedAt ?? '';
  const tsCloudActivity = pB.updatedAt ?? cloud.exportedAt ?? '';
  if (tombB && tombB > tombA && tombB >= tsLocalActivity) {
    return {
      ...cloud,
      exportedAt: getTrustedNowIso(),
      progress: {
        ...cloud.progress,
        resetTombstoneAt: tombB,
      },
    };
  }
  if (tombA && tombA > tombB && tombA >= tsCloudActivity) {
    return {
      ...local,
      exportedAt: getTrustedNowIso(),
      progress: {
        ...local.progress,
        resetTombstoneAt: tombA,
      },
    };
  }
  const latestTombstone = tombA >= tombB ? (tombA || undefined) : tombB;

  const unionStr = (a: string[] = [], b: string[] = []) => Array.from(new Set([...a, ...b]));
  const cardMap = new Map<string, SrsCardRecord>();
  for (const c of [...cloud.cards, ...local.cards]) {
    const prev = cardMap.get(c.key);
    if (!prev || c.updatedAt >= prev.updatedAt) cardMap.set(c.key, c);
  }

  // 1. XP / dailyXp / weeklyXp / totalReviews gộp cộng G-Counter theo thiết bị (không mất XP 2 nhánh, lũy đẳng khi sync lặp — DT2-057)
  const xpMerged = mergeAdditiveMetric(pA.xp, pB.xp, pA.xpByDevice, pB.xpByDevice, pA.deviceId, pB.deviceId);
  const reviewsMerged = mergeAdditiveMetric(
    pA.totalReviews,
    pB.totalReviews,
    pA.totalReviewsByDevice,
    pB.totalReviewsByDevice,
    pA.deviceId,
    pB.deviceId,
  );

  const weeklyResetKey = pA.weeklyResetKey >= pB.weeklyResetKey ? pA.weeklyResetKey : pB.weeklyResetKey;
  const weeklyMerged =
    pA.weeklyResetKey === pB.weeklyResetKey
      ? mergeAdditiveMetric(pA.weeklyXp, pB.weeklyXp, pA.weeklyXpByDevice, pB.weeklyXpByDevice, pA.deviceId, pB.deviceId)
      : pA.weeklyResetKey > pB.weeklyResetKey
        ? { total: pA.weeklyXp, byDevice: pA.weeklyXpByDevice }
        : { total: pB.weeklyXp, byDevice: pB.weeklyXpByDevice };

  const dailyXpDate = pA.dailyXpDate >= pB.dailyXpDate ? pA.dailyXpDate : pB.dailyXpDate;
  const dailyMerged =
    pA.dailyXpDate === pB.dailyXpDate
      ? mergeAdditiveMetric(pA.dailyXp, pB.dailyXp, pA.dailyXpByDevice, pB.dailyXpByDevice, pA.deviceId, pB.deviceId)
      : pA.dailyXpDate > pB.dailyXpDate
        ? { total: pA.dailyXp, byDevice: pA.dailyXpByDevice }
        : { total: pB.dailyXp, byDevice: pB.dailyXpByDevice };

  // 2. Gems & Freezes gộp theo PN-Counter sổ cái / mốc mới nhất thắng (chặn hồi sinh tiền đã tiêu — DT2-057, DT2-059)
  const gemsMerged = mergeCurrencyMetric({
    balA: pA.gems,
    balB: pB.gems,
    ledgerA: pA.gemsLedger,
    ledgerB: pB.gemsLedger,
    tsA: pA.gemsUpdatedAt ?? pA.updatedAt ?? '',
    tsB: pB.gemsUpdatedAt ?? pB.updatedAt ?? '',
    maxCap: MAX_VALID_GEMS,
  });
  const freezesMerged = mergeCurrencyMetric({
    balA: pA.freezesLeft,
    balB: pB.freezesLeft,
    ledgerA: pA.freezesLedger,
    ledgerB: pB.freezesLedger,
    tsA: pA.freezesUpdatedAt ?? pA.updatedAt ?? '',
    tsB: pB.freezesUpdatedAt ?? pB.updatedAt ?? '',
    maxCap: MAX_STREAK_FREEZES,
  });

  const activeDates = unionStr(pA.activeDates, pB.activeDates);
  const frozenDates = unionStr(pA.frozenDates, pB.frozenDates);
  const recomputedStreak = computeStreakFromMergedDates(activeDates, frozenDates);

  const actDateA = pA.dailyActivityDate ?? '';
  const actDateB = pB.dailyActivityDate ?? '';
  const dailyActivityDate = actDateA >= actDateB ? actDateA : actDateB;
  const sameActDate = actDateA !== '' && actDateA === actDateB;
  const pickActA = actDateA >= actDateB;
  const dailyActivityCounts = sameActDate
    ? mergeDeviceCounters(pA.dailyActivityCounts, pB.dailyActivityCounts)
    : pickActA
      ? pA.dailyActivityCounts
      : pB.dailyActivityCounts;

  const mergedProgress: ProgressRecord = {
    id: 'main',
    xp: xpMerged.total,
    xpByDevice: xpMerged.byDevice,
    weeklyXp: weeklyMerged.total,
    weeklyXpByDevice: weeklyMerged.byDevice,
    weeklyResetKey,
    gems: gemsMerged.balance,
    gemsLedger: gemsMerged.ledger,
    gemsUpdatedAt: gemsMerged.updatedAt,
    streak: recomputedStreak,
    bestStreak: Math.max(pA.bestStreak, pB.bestStreak, recomputedStreak),
    freezesLeft: freezesMerged.balance,
    freezesLedger: freezesMerged.ledger,
    freezesUpdatedAt: freezesMerged.updatedAt,
    dailyXp: dailyMerged.total,
    dailyXpByDevice: dailyMerged.byDevice,
    dailyXpDate,
    activeDates,
    frozenDates,
    completedLessons: unionStr(pA.completedLessons, pB.completedLessons),
    totalReviews: reviewsMerged.total,
    totalReviewsByDevice: reviewsMerged.byDevice,
    deviceId: pA.deviceId ?? pB.deviceId,
    dailyActivityDate: dailyActivityDate || undefined,
    dailyActivityCounts,
    dailyActivityXpEarned: sameActDate
      ? Math.max(pA.dailyActivityXpEarned ?? 0, pB.dailyActivityXpEarned ?? 0)
      : pickActA
        ? pA.dailyActivityXpEarned
        : pB.dailyActivityXpEarned,
    dailyActivityGemsEarned: sameActDate
      ? Math.max(pA.dailyActivityGemsEarned ?? 0, pB.dailyActivityGemsEarned ?? 0)
      : pickActA
        ? pA.dailyActivityGemsEarned
        : pB.dailyActivityGemsEarned,
    dailyReviewXpEarned: sameActDate
      ? Math.max(pA.dailyReviewXpEarned ?? 0, pB.dailyReviewXpEarned ?? 0)
      : pickActA
        ? pA.dailyReviewXpEarned
        : pB.dailyReviewXpEarned,
    dailyRecoverHeartCount: sameActDate
      ? Math.max(pA.dailyRecoverHeartCount ?? 0, pB.dailyRecoverHeartCount ?? 0)
      : pickActA
        ? pA.dailyRecoverHeartCount
        : pB.dailyRecoverHeartCount,
    dailyExamRewardCount: sameActDate
      ? Math.max(pA.dailyExamRewardCount ?? 0, pB.dailyExamRewardCount ?? 0)
      : pickActA
        ? pA.dailyExamRewardCount
        : pB.dailyExamRewardCount,
    claimedOneTimeRewards: unionStr(pA.claimedOneTimeRewards, pB.claimedOneTimeRewards),
    purchasedPasses: unionStr(pA.purchasedPasses, pB.purchasedPasses),
    lastBoostShopDate:
      (pA.lastBoostShopDate ?? '') >= (pB.lastBoostShopDate ?? '')
        ? pA.lastBoostShopDate
        : pB.lastBoostShopDate,
    unitCompletedAt: (() => {
      const mergedUnits: Record<string, string> = {};
      const allKeys = new Set([...Object.keys(pA.unitCompletedAt ?? {}), ...Object.keys(pB.unitCompletedAt ?? {})]);
      for (const k of allKeys) {
        const va = pA.unitCompletedAt?.[k];
        const vb = pB.unitCompletedAt?.[k];
        if (va && vb) mergedUnits[k] = va <= vb ? va : vb; // giữ mốc hoàn thành lần đầu sớm hơn cho đồng hồ 14 ngày (YL-154b)
        else if (va || vb) mergedUnits[k] = (va || vb)!;
      }
      return Object.keys(mergedUnits).length > 0 ? mergedUnits : undefined;
    })(),
    retentionCheckDone: (() => {
      const mergedRet: Record<string, { checkedAt: string; correct: number; total: number }> = {};
      const allKeys = new Set([...Object.keys(pA.retentionCheckDone ?? {}), ...Object.keys(pB.retentionCheckDone ?? {})]);
      for (const k of allKeys) {
        const va = pA.retentionCheckDone?.[k];
        const vb = pB.retentionCheckDone?.[k];
        if (va && vb) mergedRet[k] = va.checkedAt >= vb.checkedAt ? va : vb;
        else if (va || vb) mergedRet[k] = (va || vb)!;
      }
      return Object.keys(mergedRet).length > 0 ? mergedRet : undefined;
    })(),
    resetTombstoneAt: latestTombstone,
    updatedAt: getTrustedNowIso(),
  };

  // 3. Merge Settings THEO TỪNG TRƯỜNG (field-level LWW) — đổi tên máy A + đổi goal/chuyển tab máy B đều sống nguyên (DT2-057 H82/H84/H87)
  const localIsFresh = pA.xp === 0 && pA.completedLessons.length === 0 && pA.totalReviews === 0;
  const cloudHasData = pB.xp > 0 || pB.completedLessons.length > 0 || pB.totalReviews > 0;
  const maxObVer = Math.max(local.settings.onboardingVersion ?? 0, cloud.settings.onboardingVersion ?? 0);

  const mergedFieldUpdatedAt: Partial<Record<SettingsFieldKey, string>> = {};
  const mergedSettings: SettingsRecord = {
    ...local.settings,
    id: 'user',
    onboardingDone: Boolean(local.settings.onboardingDone || cloud.settings.onboardingDone),
    onboardingVersion: maxObVer > 0 ? maxObVer : undefined,
    updatedAt:
      (cloud.settings.updatedAt ?? '') > (local.settings.updatedAt ?? '')
        ? cloud.settings.updatedAt
        : local.settings.updatedAt,
    fieldUpdatedAt: mergedFieldUpdatedAt,
  };

  for (const field of MERGEABLE_SETTINGS_FIELDS) {
    const explicitTsA = local.settings.fieldUpdatedAt?.[field];
    const explicitTsB = cloud.settings.fieldUpdatedAt?.[field];
    const tsA = explicitTsA ?? (localIsFresh && cloudHasData ? '' : local.settings.updatedAt ?? '');
    const tsB = explicitTsB ?? cloud.settings.updatedAt ?? '';

    const pickCloud =
      (localIsFresh && cloudHasData && !explicitTsA) ||
      (tsB !== '' && (tsA === '' || tsB > tsA));

    const chosenVal = pickCloud ? cloud.settings[field] : local.settings[field];
    if (chosenVal !== undefined) {
      (mergedSettings as unknown as Record<string, unknown>)[field] = chosenVal;
    }
    const chosenTs = pickCloud ? tsB : tsA;
    if (chosenTs) {
      mergedFieldUpdatedAt[field] = chosenTs;
    }
  }

  // Khoá cứng fail-closed cho YL-146 / D-02 sau merge theo trường (chặn trường hợp thiết bị cũ bật true nhưng hồ sơ đã đổi về trẻ em)
  if (mergedSettings.anonymousContentTelemetryOptIn !== undefined) {
    mergedSettings.anonymousContentTelemetryOptIn = resolveAnonymousContentTelemetryOptIn(
      mergedSettings,
      mergedSettings.anonymousContentTelemetryOptIn,
    );
  }

  // Bảo toàn bộ trọng số FSRS đã tối ưu mới hơn / phiên bản cao hơn giữa 2 thiết bị (YL-155)
  const calA = local.settings.fsrsCalibrationReport;
  const calB = cloud.settings.fsrsCalibrationReport;
  const pickCloudCal = Boolean(
    cloud.settings.customFsrsWeights &&
      calB?.accepted &&
      (!local.settings.customFsrsWeights ||
        !calA?.accepted ||
        calB.version > calA.version ||
        (calB.version === calA.version && calB.trainedAt > calA.trainedAt)),
  );
  if (pickCloudCal) {
    mergedSettings.customFsrsWeights = [...cloud.settings.customFsrsWeights!];
    mergedSettings.fsrsCalibrationReport = { ...calB! };
  } else if (local.settings.customFsrsWeights && calA?.accepted) {
    mergedSettings.customFsrsWeights = [...local.settings.customFsrsWeights];
    mergedSettings.fsrsCalibrationReport = { ...calA };
  }

  const mergedWeaknessProfiles = mergeWeaknessProfileSnapshots(local.weaknessProfiles, cloud.weaknessProfiles);
  const mergedMonthlyRollups = mergeMonthlyAttemptRollups(local.monthlyAttemptRollups, cloud.monthlyAttemptRollups);

  return {
    version: 2,
    exportedAt: getTrustedNowIso(),
    progress: mergedProgress,
    settings: mergedSettings,
    cards: Array.from(cardMap.values()),
    duoState: mergeDuoCloudSnapshots(local.duoState, cloud.duoState),
    langState: mergeMultiLangCloudSnapshots(local.langState, cloud.langState),
    dailyQuests: mergeDailyQuestCloudSnapshots(local.dailyQuests, cloud.dailyQuests),
    brainState: mergeBrainCloudSnapshots(local.brainState, cloud.brainState),
    ...(mergedWeaknessProfiles.length > 0 ? { weaknessProfiles: mergedWeaknessProfiles } : {}),
    ...(mergedMonthlyRollups.length > 0 ? { monthlyAttemptRollups: mergedMonthlyRollups } : {}),
  };
}

async function applyBackupLocallyUnlocked(
  backup: LangCloudBackup,
  opts?: { replace?: boolean },
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['cards', 'progress', 'settings'], 'readwrite');
  if (opts?.replace) {
    await tx.objectStore('cards').clear();
  }
  await tx.objectStore('progress').put(backup.progress);
  await tx.objectStore('settings').put(backup.settings);
  for (const c of backup.cards) {
    await tx.objectStore('cards').put(c);
  }
  await tx.done;
  importDuoCloudSnapshot(backup.duoState, { replace: opts?.replace });
  importMultiLangCloudSnapshot(backup.langState, { replace: opts?.replace });
  if (backup.dailyQuests) {
    importDailyQuestCloudSnapshot(backup.dailyQuests, { replace: opts?.replace });
  }
  if (backup.brainState) {
    importBrainCloudSnapshot(backup.brainState, { replace: opts?.replace });
  }
  if (backup.weaknessProfiles || opts?.replace) {
    await importWeaknessProfiles(backup.weaknessProfiles, { replace: opts?.replace });
  }
  if (backup.monthlyAttemptRollups || opts?.replace) {
    importMonthlyAttemptRollups(backup.monthlyAttemptRollups, { replace: opts?.replace });
  }
}

export async function applyBackupLocally(
  backup: LangCloudBackup,
  opts?: { replace?: boolean },
): Promise<void> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    await applyBackupLocallyUnlocked(backup, opts);
  });
}

/**
 * Nhập file sao lưu JSON an toàn (DT2-078):
 * - Mặc định GỘP (`mode: 'merge'`) qua `mergeFullBackups`: so mốc `updatedAt` từng thẻ FSRS (không làm lùi stability/due),
 *   giữ tiến độ mới hơn ở cả 3 ngôn ngữ ZH/EN/JA, XP, Ngọc, Brain và Quest.
 * - So `exportedAt` với mốc local hiện tại; nếu `mode === 'replace'` trên file cũ hơn mà chưa có xác nhận (`allowOlderReplace`),
 *   từ chối và trả `requiresConfirmation: true` để UI cảnh báo rõ.
 */
export async function importBackupSafely(
  rawText: string,
  opts?: {
    mode?: 'merge' | 'replace';
    requireIntegrityChecksum?: boolean;
    allowOlderReplace?: boolean;
  },
): Promise<{
  ok: boolean;
  error?: string;
  warning?: string;
  requiresConfirmation?: boolean;
  isOlderThanLocal?: boolean;
  importedExportedAt?: string;
  localUpdatedAt?: string;
  modeApplied?: 'merge' | 'replace';
}> {
  const check = validateAndSanitizeBackup(rawText, opts?.requireIntegrityChecksum ?? true);
  if (!check.ok || !check.backup) {
    return {
      ok: false,
      error:
        check.error ??
        'Tệp sao lưu chưa đúng định dạng hoặc bị lỗi. Dữ liệu đang học trên máy vẫn an toàn — bạn chọn lại tệp sao lưu khác nhé.',
    };
  }

  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    const localBackup = await exportFullBackupUnlocked();
    const imported = check.backup!;
    const importedMs = Date.parse(imported.exportedAt || imported.progress.updatedAt || '');
    const localProgressMs = Date.parse(localBackup.progress.updatedAt || '');
    const localDuoMs = Date.parse(localBackup.duoState?.updatedAt || '');
    const localMs = Math.max(
      Number.isFinite(localProgressMs) ? localProgressMs : 0,
      Number.isFinite(localDuoMs) ? localDuoMs : 0,
    );
    const localHasData =
      localBackup.progress.xp > 0 ||
      localBackup.cards.length > 0 ||
      localBackup.duoState.completedNodeKeys.length > 0 ||
      (localBackup.langState.en?.completedSteps.length ?? 0) > 0 ||
      (localBackup.langState.ja?.completedSteps.length ?? 0) > 0;
    const isOlderThanLocal = Boolean(
      localHasData && Number.isFinite(importedMs) && localMs > 0 && importedMs < localMs,
    );

    const mode = opts?.mode ?? 'merge';
    if (mode === 'replace' && isOlderThanLocal && !opts?.allowOlderReplace) {
      return {
        ok: false,
        requiresConfirmation: true,
        isOlderThanLocal: true,
        importedExportedAt: imported.exportedAt,
        localUpdatedAt: localBackup.progress.updatedAt,
        error: `Tệp sao lưu (${imported.exportedAt.slice(0, 16).replace('T', ' ')}) cũ hơn tiến độ đang học trên máy (${localBackup.progress.updatedAt.slice(0, 16).replace('T', ' ')}). Bạn hãy xác nhận nếu muốn thay bằng bản cũ này, hoặc chọn Gộp an toàn nhé.`,
      };
    }

    const finalBackup = mode === 'replace' ? imported : mergeFullBackups(localBackup, imported);
    await applyBackupLocallyUnlocked(finalBackup, { replace: mode === 'replace' });
    return {
      ok: true,
      warning: check.warning,
      isOlderThanLocal,
      importedExportedAt: imported.exportedAt,
      localUpdatedAt: localBackup.progress.updatedAt,
      modeApplied: mode,
    };
  });
}

async function clearAllLocalLearningDataUnlocked(): Promise<void> {
  await clearAllDbStores();
  clearDuoLocalData();
  clearLangLocalData();
  resetAllBrainStates();
  clearMockBestScores();
  clearSessionDraft();
  clearPendingOfflineSync();
  clearMonthlyAttemptRollups();
  purgeAllRecordedBuffers();
}

/** Xóa sạch toàn bộ dữ liệu học cục bộ của tài khoản hiện tại (KHÔNG ảnh hưởng tài khoản khác trên cùng máy — DT2-057, DT2-075, DT2-076). */
export async function clearAllLocalLearningData(): Promise<void> {
  return withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    await clearAllLocalLearningDataUnlocked();
  });
}

/**
 * Xóa toàn bộ tiến độ của tài khoản hiện tại (cục bộ + đám mây) kèm Tombstone chống hồi sinh (DT2-076):
 * - Dọn sạch toàn bộ dữ liệu học trong IndexedDB + tất cả store local scoped của tài khoản hiện tại
 *   (tài khoản khác trên cùng thiết bị hoàn toàn không bị ảnh hưởng!).
 * - Ghi mốc `resetTombstoneAt` mới nhất vào bản ghi sạch và đẩy lên đám mây (hoặc gọi deleteDoc + ghi tombstone)
 *   để mọi máy cũ còn dữ liệu cũ khi đồng bộ đều nhận tombstone và tự dọn sạch thay vì hồi sinh!
 */
export async function resetAllProgressAndCloud(): Promise<{ ok: boolean; error?: string; code?: string; tombstoneAt: string }> {
  return withExclusiveLock(CLOUD_SYNC_LOCK, async () => {
    const tombstoneAt = getTrustedNowIso();
    const cleanSnapshot = await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
      await clearAllLocalLearningDataUnlocked();
      const fresh = await exportFullBackupUnlocked();
      const withTombstone: LangCloudBackup = {
        ...fresh,
        exportedAt: tombstoneAt,
        progress: {
          ...fresh.progress,
          updatedAt: tombstoneAt,
          resetTombstoneAt: tombstoneAt,
        },
      };
      await applyBackupLocallyUnlocked(withTombstone, { replace: true });
      return withTombstone;
    });

    if (state.kind !== 'signed-in') {
      return { ok: true, tombstoneAt };
    }

    const currentUser = state.user;
    try {
      const serialized = JSON.stringify(signBackupEnvelope(cleanSnapshot));
      await deleteCloudBackupDocViaGate(currentUser.uid, { ignoreNotFound: true });
      await writeCloudBackupDocViaGate(
        currentUser.uid,
        { json: serialized, updatedAt: tombstoneAt },
        { merge: false },
      );
      writePersistedSyncMeta(currentUser.uid, {
        lastSyncAt: tombstoneAt,
        lastSyncError: null,
        lastSyncErrorAt: null,
      });
      notify({
        kind: 'signed-in',
        user: currentUser,
        lastSyncAt: tombstoneAt,
        lastSyncError: null,
        lastSyncErrorAt: null,
        syncStatus: 'ok',
      });
      return { ok: true, tombstoneAt };
    } catch (err) {
      const rawCode = extractRawFirebaseErrorCode(err);
      recordAuthDiagnostic({
        flow: 'cloud-reset',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
      });
      const mapped = mapFirebaseError(err);
      return { ok: false, error: mapped, code: rawCode === 'unknown' ? undefined : rawCode, tombstoneAt };
    }
  });
}

/** Hỗ trợ test đặt phiên đăng nhập giả lập để kiểm thử trực tiếp `syncCloudProgress()` & cô lập uid (DT2-075). */
export function setAuthUserForTests(user: AuthUserView | null): void {
  if (!user) {
    setActiveAccountScope(null);
    invalidateBrainCache();
    notify({ kind: 'guest' });
  } else {
    notifySignedIn(user);
  }
}

function notifySignedIn(user: AuthUserView): void {
  setActiveAccountScope(user.uid);
  invalidateBrainCache();
  const persisted = readPersistedSyncMeta(user.uid);
  notify({
    kind: 'signed-in',
    user,
    lastSyncAt: persisted.lastSyncAt,
    lastSyncError: persisted.lastSyncError,
    lastSyncErrorAt: persisted.lastSyncErrorAt,
    syncStatus: persisted.lastSyncError ? 'error' : persisted.lastSyncAt ? 'ok' : 'idle',
  });
}

const INCOMPATIBLE_CLOUD_COERCE_FIELDS = new Set(['track', 'activeLang', 'dailyGoalMinutes']);

export async function syncCloudProgress(): Promise<{ ok: boolean; error?: string; code?: string }> {
  return withExclusiveLock(CLOUD_SYNC_LOCK, async () => {
    if (state.kind !== 'signed-in') return { ok: false, error: 'Đang ở chế độ Khách.' };
    const currentUser = state.user;
    const prevLastSyncAt = state.lastSyncAt ?? readPersistedSyncMeta(currentUser.uid).lastSyncAt;
    const recordSyncFailure = (errMsg: string, code?: string): { ok: false; error: string; code?: string } => {
      const errAt = new Date().toISOString();
      if (!code || !NON_RETRYABLE_SYNC_CODES.has(code)) {
        markPendingOfflineSync();
      }
      writePersistedSyncMeta(currentUser.uid, {
        lastSyncAt: prevLastSyncAt,
        lastSyncError: errMsg,
        lastSyncErrorAt: errAt,
      });
      notify({
        kind: 'signed-in',
        user: currentUser,
        lastSyncAt: prevLastSyncAt,
        lastSyncError: errMsg,
        lastSyncErrorAt: errAt,
        syncStatus: 'error',
      });
      return { ok: false, error: errMsg, code };
    };

    if (!testCloudTransport && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return recordSyncFailure(
        'Đang mất mạng — bài học đã được giữ an toàn trên máy này và sẽ tự đồng bộ khi có mạng lại.',
        'offline',
      );
    }

    notify({
      kind: 'signed-in',
      user: currentUser,
      lastSyncAt: prevLastSyncAt,
      lastSyncError: state.lastSyncError ?? null,
      lastSyncErrorAt: state.lastSyncErrorAt ?? null,
      syncStatus: 'syncing',
    });

    try {
      // Cô lập tài khoản trên cùng thiết bị: nếu dữ liệu local thuộc uid KHÁC -> KHÔNG merge chéo (DT2-057 H47/H79)
      const prevOwnerUid = getLocalOwnerUid();
      const switchedAccount = Boolean(prevOwnerUid && prevOwnerUid !== currentUser.uid);

      // Bước 1: Đọc bản cloud qua cổng Firestore hợp lệ duy nhất TRƯỚC khi chụp local (loại bỏ cửa sổ đua đọc-ghi DT2-077 H95)
      const readRes = await readCloudBackupDocViaGate(currentUser.uid);
      if (typeof readRes.serverNowMs === 'number' && Number.isFinite(readRes.serverNowMs)) {
        syncServerClock(readRes.serverNowMs);
      }
      const cloudExists = readRes.exists;
      const cloudRaw = readRes.json;
      const writeCloudDoc = (payload: { json: string; updatedAt: string }) =>
        writeCloudBackupDocViaGate(currentUser.uid, payload, { merge: true });

      // Bước 2: Kiểm định bản cloud — CẤM GHI ĐÈ nếu bản cloud tồn tại nhưng hỏng / lệch phiên bản / chứa trường schema mới / bị kẹp biên số dư (DT2-058, DT2-059)
      let cloudBackup: LangCloudBackup | null = null;
      if (cloudExists && typeof cloudRaw === 'string' && cloudRaw.trim().length > 0) {
        const checked = validateAndSanitizeBackup(cloudRaw, false);
        if (checked.warning) {
          console.warn('[Yubao Sync] Cảnh báo bản sao lưu đám mây:', checked.warning);
        }
        if (!checked.ok || !checked.backup) {
          const errMsg =
            checked.error ??
            'Bản sao lưu trên đám mây tạm chưa đọc được hoặc thuộc phiên bản ứng dụng mới hơn. Ứng dụng đã giữ nguyên cả hai bản để tránh mất tiến độ — bạn cập nhật ứng dụng rồi thử đồng bộ lại nhé.';
          console.warn('[Yubao Sync] Aborting sync to protect unreadable cloud backup:', checked.code, errMsg);
          return recordSyncFailure(errMsg, checked.code ?? 'cloud-backup-unreadable');
        }
        if (checked.wasClamped) {
          const errMsg =
            'Bản sao lưu trên đám mây có vài chỉ số bất thường nên ứng dụng tạm dừng ghi đè để giữ an toàn dữ liệu gốc. Tiến độ học trên máy vẫn còn nguyên — bạn hãy tải tệp sao lưu dự phòng nhé.';
          console.warn('[Yubao Sync] Aborting cloud write-back for clamped backup (DT2-059):', checked.clampedFields);
          return recordSyncFailure(errMsg, 'cloud-backup-clamped');
        }
        const blockingCoerced = (checked.coercedFields ?? []).filter((f) => INCOMPATIBLE_CLOUD_COERCE_FIELDS.has(f));
        if (blockingCoerced.length > 0) {
          const errMsg =
            'Bản sao lưu trên đám mây có vài cài đặt của phiên bản mới hơn nên ứng dụng tạm dừng ghi đè để giữ nguyên tiến độ. Bạn hãy cập nhật ứng dụng rồi đồng bộ lại nhé.';
          console.warn('[Yubao Sync] Aborting overwrite due to unknown cloud schema fields:', blockingCoerced);
          return recordSyncFailure(errMsg, 'cloud-backup-incompatible-fields');
        }
        cloudBackup = checked.backup;
      }

      // Bước 3: Chụp lại local TƯƠI + gộp + áp xuống local TRONG CÙNG KHÓA PROGRESS_MUTATION_LOCK (chống đua DT2-077)
      const finalData = await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
        if (switchedAccount) {
          await clearAllLocalLearningDataUnlocked();
        }
        const freshLocal = await exportFullBackupUnlocked();
        const merged = switchedAccount
          ? (cloudBackup ?? freshLocal)
          : cloudBackup
            ? mergeFullBackups(freshLocal, cloudBackup)
            : freshLocal;
        const tombstoneReplaced = Boolean(
          cloudBackup?.progress.resetTombstoneAt &&
            cloudBackup.progress.resetTombstoneAt === merged.progress.resetTombstoneAt &&
            cloudBackup.progress.resetTombstoneAt >= (freshLocal.progress.updatedAt ?? ''),
        );
        await applyBackupLocallyUnlocked(merged, { replace: switchedAccount || tombstoneReplaced });
        setLocalOwnerUid(currentUser.uid);
        return merged;
      });

      // Bước 4: Kiểm định riêng tư D-02 + đóng dấu toàn vẹn + kiểm tra kích thước + ghi cloud (YL-156)
      const privacyAudit = auditCloudBackupPrivacy(finalData);
      if (!privacyAudit.ok) {
        const errMsg =
          'Ứng dụng tạm dừng tải lên đám mây để bảo vệ dữ liệu riêng tư trên máy của bạn. Tiến độ học trên máy vẫn được giữ nguyên.';
        console.warn('[Yubao Sync] Blocked cloud upload by D-02 privacy audit:', privacyAudit.forbiddenKeysFound);
        return recordSyncFailure(errMsg, 'privacy-audit-failed');
      }
      const serialized = JSON.stringify(signBackupEnvelope(finalData));
      const utf8Bytes = getUtf8ByteLength(serialized);
      if (serialized.length > MAX_BACKUP_BYTES || utf8Bytes > MAX_FIRESTORE_DOC_UTF8_BYTES) {
        const errMsg =
          'Bản sao lưu hiện hơi lớn (vượt mức 512 KB cho phép trên đám mây). Dữ liệu trên máy vẫn an toàn — bạn hãy tải tệp sao lưu về máy để giữ phòng hờ nhé.';
        console.warn('[Yubao Sync] Payload exceeded MAX_BACKUP_BYTES:', utf8Bytes);
        return recordSyncFailure(errMsg, 'payload-too-large');
      }

      await writeCloudDoc({ json: serialized, updatedAt: finalData.exportedAt });
      clearPendingOfflineSync();
      emitCloudSyncSucceeded();
      writePersistedSyncMeta(currentUser.uid, {
        lastSyncAt: finalData.exportedAt,
        lastSyncError: null,
        lastSyncErrorAt: null,
      });
      notify({
        kind: 'signed-in',
        user: currentUser,
        lastSyncAt: finalData.exportedAt,
        lastSyncError: null,
        lastSyncErrorAt: null,
        syncStatus: 'ok',
      });
      return { ok: true };
    } catch (err) {
      const rawCode = extractRawFirebaseErrorCode(err);
      const code = rawCode === 'unknown' ? undefined : rawCode;
      recordAuthDiagnostic({
        flow: 'cloud-sync',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
      });
      const mapped = mapFirebaseError(err);
      console.warn('[Yubao Sync] Cloud sync failed:', rawCode, mapped);
      return recordSyncFailure(mapped, code);
    }
  });
}

/**
 * Kích hoạt đồng bộ nền từ các màn hình học mà KHÔNG nuốt lỗi im lặng:
 * kết quả thất bại được ghi log có ngữ cảnh và cập nhật vào `AuthState.lastSyncError`
 * để thanh trạng thái & màn Hồ sơ cảnh báo rõ cho người dùng.
 */
export function triggerBackgroundSync(context: string): Promise<{ ok: boolean; error?: string; code?: string }> {
  if (state.kind !== 'signed-in') {
    return Promise.resolve({ ok: true });
  }
  return syncCloudProgress().then((res) => {
    if (!res.ok) {
      console.warn(`[Yubao Sync][${context}] Không thể đồng bộ tiến độ đám mây:`, res.code ?? 'unknown', res.error);
    }
    return res;
  });
}

let onlineSyncCleanup: (() => void) | null = null;

/**
 * Đăng ký listener `window.addEventListener('online', ...)` (1 lần duy nhất, debounce 1500ms mặc định)
 * để tự xả đồng bộ đám mây nền khi mạng hồi phục sau lúc học offline (YL-078).
 */
export function installOnlineSyncListener(debounceMs = 1500): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  if (onlineSyncCleanup) {
    onlineSyncCleanup();
    onlineSyncCleanup = null;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const onOnline = () => {
    if (state.kind !== 'signed-in' || !hasPendingOfflineSync()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (state.kind === 'signed-in' && hasPendingOfflineSync()) {
        void triggerBackgroundSync('online-reconnect');
      }
    }, Math.max(0, debounceMs));
  };
  window.addEventListener('online', onOnline);
  const cleanup = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    window.removeEventListener('online', onOnline);
    if (onlineSyncCleanup === cleanup) {
      onlineSyncCleanup = null;
    }
  };
  onlineSyncCleanup = cleanup;
  return cleanup;
}

export const PENDING_GOOGLE_REDIRECT_KEY = 'yubao-google-redirect-pending-v1';
const PENDING_GOOGLE_REDIRECT_TTL_MS = 10 * 60 * 1000; // 10 phút

interface PendingGoogleRedirectState {
  startedAt: number;
  returnHash: string;
  parentalConsentAccepted: boolean;
}

export type GoogleRedirectOutcome =
  | { status: 'none' }
  | { status: 'success'; user: AuthUserView; syncOk: boolean; syncError?: string; returnHash?: string }
  | { status: 'cancelled'; error: string; code?: string; returnHash?: string }
  | { status: 'error'; error: string; code?: string; returnHash?: string };

export interface GoogleAuthDriver {
  signInWithPopup: () => Promise<{ user: AuthUserView }>;
  signInWithRedirect: () => Promise<void>;
  getRedirectResult: () => Promise<{ user: AuthUserView } | null>;
  /** Tuỳ chọn: giả lập `auth.currentUser` đã hydrate sẵn sau `authStateReady()` dù `getRedirectResult` trả null. */
  getCurrentUser?: () => Promise<AuthUserView | null>;
}

export interface PhoneAuthDriver {
  renderRecaptcha: (
    container: HTMLElement,
    callbacks: { onExpired: () => void; onError: () => void },
  ) => Promise<{ clear: () => void }>;
  signInWithPhoneNumber: (
    phoneE164: string,
  ) => Promise<{ confirm: (code: string) => Promise<{ user: AuthUserView }> }>;
}

let testGoogleAuthDriver: GoogleAuthDriver | null = null;
let testPhoneAuthDriver: PhoneAuthDriver | null = null;
let lastGoogleRedirectOutcome: GoogleRedirectOutcome = { status: 'none' };
const googleRedirectListeners = new Set<(outcome: GoogleRedirectOutcome) => void>();

export function setGoogleAuthDriverForTests(driver: GoogleAuthDriver | null): void {
  testGoogleAuthDriver = driver;
}

export function setPhoneAuthDriverForTests(driver: PhoneAuthDriver | null): void {
  testPhoneAuthDriver = driver;
}

export function getLastGoogleRedirectOutcome(): GoogleRedirectOutcome {
  return lastGoogleRedirectOutcome;
}

export function clearLastGoogleRedirectOutcome(): void {
  lastGoogleRedirectOutcome = { status: 'none' };
}

export function onGoogleRedirectOutcome(fn: (outcome: GoogleRedirectOutcome) => void): () => void {
  googleRedirectListeners.add(fn);
  if (lastGoogleRedirectOutcome.status !== 'none') {
    fn(lastGoogleRedirectOutcome);
  }
  return () => {
    googleRedirectListeners.delete(fn);
  };
}

function emitGoogleRedirectOutcome(outcome: GoogleRedirectOutcome): void {
  lastGoogleRedirectOutcome = outcome;
  googleRedirectListeners.forEach((fn) => {
    try {
      fn(outcome);
    } catch {
      // bỏ qua listener lỗi
    }
  });
}

function readPendingGoogleRedirect(nowMs = Date.now()): PendingGoogleRedirectState | null {
  try {
    const raw = safeStorageGetItem(PENDING_GOOGLE_REDIRECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGoogleRedirectState>;
    if (typeof parsed.startedAt !== 'number' || nowMs - parsed.startedAt > PENDING_GOOGLE_REDIRECT_TTL_MS) {
      safeStorageRemoveItem(PENDING_GOOGLE_REDIRECT_KEY, 'authService:expireRedirectPending');
      return null;
    }
    return {
      startedAt: parsed.startedAt,
      returnHash: typeof parsed.returnHash === 'string' ? parsed.returnHash : '#/path',
      parentalConsentAccepted: Boolean(parsed.parentalConsentAccepted),
    };
  } catch {
    return null;
  }
}

export function hasPendingGoogleRedirect(nowMs = Date.now()): boolean {
  return readPendingGoogleRedirect(nowMs) !== null;
}

function writePendingGoogleRedirect(pending: PendingGoogleRedirectState): void {
  safeStorageSetItem(PENDING_GOOGLE_REDIRECT_KEY, JSON.stringify(pending), 'authService:writeRedirectPending');
}

function clearPendingGoogleRedirect(): void {
  safeStorageRemoveItem(PENDING_GOOGLE_REDIRECT_KEY, 'authService:clearRedirectPending');
}

/**
 * Quyết định dùng `signInWithRedirect` (trình duyệt di động / PWA standalone) thay cho `signInWithPopup` (desktop):
 * Trên điện thoại, `signInWithPopup` thường mất `window.opener` ở `firebaseapp.com/__/auth/handler`
 * và văng sang màn lỗi `"The requested action is invalid."`.
 */
export function shouldUseGoogleRedirect(opts?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  viewportWidth?: number;
  coarsePointer?: boolean;
  standalone?: boolean;
}): boolean {
  let ua = '';
  let platform = '';
  let maxTouchPoints = 0;
  let viewportWidth = 1280;
  let coarsePointer = false;

  try {
    ua =
      typeof opts?.userAgent === 'string'
        ? opts.userAgent
        : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
          ? navigator.userAgent
          : '';
    platform =
      typeof opts?.platform === 'string'
        ? opts.platform
        : typeof navigator !== 'undefined' && typeof navigator.platform === 'string'
          ? navigator.platform
          : '';
    maxTouchPoints =
      typeof opts?.maxTouchPoints === 'number'
        ? opts.maxTouchPoints
        : typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
          ? navigator.maxTouchPoints
          : 0;
    viewportWidth =
      typeof opts?.viewportWidth === 'number'
        ? opts.viewportWidth
        : typeof window !== 'undefined' && typeof window.innerWidth === 'number'
          ? window.innerWidth
          : 1280;
    coarsePointer =
      typeof opts?.coarsePointer === 'boolean'
        ? opts.coarsePointer
        : typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            Boolean(window.matchMedia('(pointer: coarse)').matches);
  } catch {
    // fallback an toàn
  }

  const env = detectPlatformEnv({
    userAgent: ua,
    platform,
    maxTouchPoints,
    navigatorStandalone: opts?.standalone,
    displayModeStandalone: opts?.standalone,
  });
  const isMobileUa = /Android|Mobile|Mobi|Tablet|Windows Phone|Silk\//i.test(ua);
  // Chỉ dùng redirect trên thiết bị di động/máy tính bảng thật (iOS / Android / Mobile UA).
  // Trên Chrome/Edge/Firefox máy tính (kể cả cài PWA desktop hoặc laptop màn cảm ứng thu nhỏ cửa sổ <=768px),
  // LUÔN ưu tiên signInWithPopup để tránh Chrome 115+ Third-Party Storage Partitioning làm mất phiên redirect
  // khi authDomain khác origin (yubao.online vs baobao-b23ad.firebaseapp.com)!
  if (env.isIos || isMobileUa) return true;
  const isDesktopOs = /Windows NT|Macintosh|X11|CrOS/i.test(ua) && !env.isIos;
  if (isDesktopOs) return false;
  if (env.isStandalonePwa) return true;
  if (viewportWidth > 0 && viewportWidth <= 768 && coarsePointer) return true;
  return false;
}

/**
 * Xử lý kết quả trả về từ `signInWithRedirect` khi ứng dụng tải lại (thành công / thất bại / huỷ giữa chừng).
 * - Luôn đối chiếu thêm `auth.authStateReady()` + `auth.currentUser` trước khi kết luận huỷ (tránh bỏ rơi phiên).
 * - Luôn ghi lại mã lỗi nguyên văn (`error.code` hoặc `auth/redirect-storage-partitioned`) vào log chẩn đoán.
 */
export async function consumeGoogleRedirectResult(): Promise<GoogleRedirectOutcome> {
  const pending = readPendingGoogleRedirect();
  if (!testGoogleAuthDriver && !isFirebaseConfigured()) {
    if (pending) {
      clearPendingGoogleRedirect();
      recordAuthDiagnostic({
        flow: 'google-redirect-result',
        outcome: 'error',
        code: 'firebase-not-configured',
        mode: 'redirect',
      });
      const outcome: GoogleRedirectOutcome = {
        status: 'error',
        error: 'Tính năng đăng nhập Google chưa sẵn sàng trên bản này. Tiến độ học trên máy vẫn được giữ an toàn.',
        code: 'firebase-not-configured',
        returnHash: pending.returnHash,
      };
      emitGoogleRedirectOutcome(outcome);
      return outcome;
    }
    return { status: 'none' };
  }

  try {
    let userView: AuthUserView | null = null;
    if (testGoogleAuthDriver) {
      const res = await testGoogleAuthDriver.getRedirectResult();
      userView = res?.user ?? null;
      if (!userView && pending && testGoogleAuthDriver.getCurrentUser) {
        userView = await testGoogleAuthDriver.getCurrentUser();
      }
    } else {
      const { auth } = await ensureFirebase();
      const { getRedirectResult } = await import('firebase/auth');
      const cred = await getRedirectResult(auth);
      userView = cred?.user ? toUserView(cred.user) : null;
      // Phòng trường hợp SDK đã hydrate `auth.currentUser` qua persistence trước hoặc song song `getRedirectResult`
      if (!userView && pending) {
        const authWithReady = auth as import('firebase/auth').Auth & { authStateReady?: () => Promise<void> };
        if (typeof authWithReady.authStateReady === 'function') {
          await authWithReady.authStateReady().catch(() => {});
        }
        if (auth.currentUser) {
          userView = toUserView(auth.currentUser);
        }
      }
    }

    if (userView) {
      const returnHash = pending?.returnHash;
      const parentalConsentAccepted = Boolean(pending?.parentalConsentAccepted);
      clearPendingGoogleRedirect();
      notifySignedIn(userView);
      void onUserSignedInStoragePersist();
      await recordPrivacyConsent('google', { parentalConsentAccepted }).catch(() => {});
      const syncRes = await syncCloudProgress();
      recordAuthDiagnostic({
        flow: 'google-redirect-result',
        outcome: 'ok',
        code: 'ok',
        mode: 'redirect',
      });
      const outcome: GoogleRedirectOutcome = {
        status: 'success',
        user: userView,
        syncOk: syncRes.ok,
        syncError: syncRes.ok ? undefined : syncRes.error,
        returnHash,
      };
      emitGoogleRedirectOutcome(outcome);
      return outcome;
    }

    if (pending && state.kind !== 'signed-in') {
      clearPendingGoogleRedirect();
      const crossOrigin = !testGoogleAuthDriver && isCrossOriginAuthDomain();
      const diagCode = crossOrigin ? 'auth/redirect-storage-partitioned' : 'auth/redirect-empty-result';
      recordAuthDiagnostic({
        flow: 'google-redirect-result',
        outcome: 'cancelled',
        code: diagCode,
        mode: 'redirect',
        rawMessage: crossOrigin
          ? `getRedirectResult returned null across cross-origin authDomain (${FIREBASE_CONFIG.authDomain})`
          : 'getRedirectResult returned null while redirect pending flag was set',
      });
      const outcome: GoogleRedirectOutcome = {
        status: 'cancelled',
        code: diagCode,
        returnHash: pending.returnHash,
        error: crossOrigin
          ? mapFirebaseError({ code: 'auth/redirect-storage-partitioned' })
          : 'Bạn đã huỷ đăng nhập Google trước khi hoàn tất, hoặc trình duyệt chưa giữ được phiên quay lại. Bạn có thể bấm thử lại hoặc đăng nhập bằng Email.',
      };
      emitGoogleRedirectOutcome(outcome);
      return outcome;
    }

    if (pending) {
      clearPendingGoogleRedirect();
    }
    return { status: 'none' };
  } catch (err) {
    clearPendingGoogleRedirect();
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'google-redirect-result',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
      mode: 'redirect',
    });
    const outcome: GoogleRedirectOutcome = {
      status: 'error',
      error: mapFirebaseError(err),
      code: rawCode === 'unknown' ? undefined : rawCode,
      returnHash: pending?.returnHash,
    };
    emitGoogleRedirectOutcome(outcome);
    return outcome;
  }
}

export async function initAuthService(): Promise<void> {
  installOnlineSyncListener(1500);
  hydrateFlaggedContentItemIds();
  void maybeRunDailyAttemptLogCompaction();
  if (!testGoogleAuthDriver && !isFirebaseConfigured()) {
    notify({ kind: 'guest' });
    return;
  }
  try {
    await consumeGoogleRedirectResult();
    if (testGoogleAuthDriver) return;
    const { auth } = await ensureFirebase();
    const { onAuthStateChanged } = await import('firebase/auth');
    if (authStateUnsubscribe) {
      authStateUnsubscribe();
      authStateUnsubscribe = null;
    }
    authStateUnsubscribe = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        // Không ghi đè về Guest khi luồng Google popup đang hoàn tất hoặc vừa ký xong
        if (googleAuthInFlight) return;
        notify({ kind: 'guest' });
        return;
      }
      notifySignedIn(toUserView(u));
      void onUserSignedInStoragePersist();
      const syncRes = await syncCloudProgress();
      if (!syncRes.ok) {
        console.warn('[Yubao Sync][onAuthStateChanged] Đồng bộ tự động thất bại:', syncRes.code ?? 'unknown', syncRes.error);
      }
    });
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'auth-init',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    notify({ kind: 'guest' });
  }
}

export async function signInWithGoogle(opts?: {
  parentalConsentAccepted?: boolean;
  forceMode?: 'popup' | 'redirect';
}): Promise<{ ok: boolean; redirecting?: boolean; error?: string; code?: string; syncOk?: boolean; syncError?: string }> {
  const inApp = detectInAppBrowser();
  if (inApp.isInApp && opts?.forceMode !== 'popup') {
    recordAuthDiagnostic({
      flow: 'google-redirect-start',
      outcome: 'error',
      code: 'auth/in-app-browser-blocked',
      rawMessage: `Blocked Google sign-in inside in-app browser (${inApp.appName ?? 'unknown'})`,
      mode: 'redirect',
    });
    return {
      ok: false,
      code: 'auth/in-app-browser-blocked',
      error: `Google không cho phép đăng nhập trong trình duyệt nhúng ${inApp.appName ?? 'ứng dụng'}. Hãy bấm ⋯ hoặc ⋮ chọn "Mở bằng Safari / Chrome", hoặc dùng tab Email ngay bên cạnh.`,
    };
  }

  const useRedirect = opts?.forceMode === 'redirect' || (opts?.forceMode !== 'popup' && shouldUseGoogleRedirect());

  if (useRedirect) {
    try {
      const returnHash = typeof window !== 'undefined' && window.location.hash ? window.location.hash : '#/path';
      writePendingGoogleRedirect({
        startedAt: Date.now(),
        returnHash,
        parentalConsentAccepted: Boolean(opts?.parentalConsentAccepted),
      });
      recordAuthDiagnostic({
        flow: 'google-redirect-start',
        outcome: 'ok',
        code: 'redirect-started',
        mode: 'redirect',
      });
      if (testGoogleAuthDriver) {
        await testGoogleAuthDriver.signInWithRedirect();
      } else {
        const { auth } = await ensureFirebase();
        const { GoogleAuthProvider, signInWithRedirect } = await import('firebase/auth');
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithRedirect(auth, provider);
      }
      return { ok: true, redirecting: true };
    } catch (err) {
      clearPendingGoogleRedirect();
      const rawCode = extractRawFirebaseErrorCode(err);
      recordAuthDiagnostic({
        flow: 'google-redirect-start',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
        mode: 'redirect',
      });
      return { ok: false, code: rawCode, error: mapFirebaseError(err) };
    }
  }

  googleAuthInFlight = true;
  try {
    let userView: AuthUserView;
    if (testGoogleAuthDriver) {
      const cred = await testGoogleAuthDriver.signInWithPopup();
      userView = cred.user;
    } else {
      const { auth } = await ensureFirebase();
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      userView = toUserView(cred.user);
    }
    notifySignedIn(userView);
    void onUserSignedInStoragePersist();
    recordAuthDiagnostic({
      flow: 'google-popup',
      outcome: 'ok',
      code: 'ok',
      mode: 'popup',
    });
    const syncRes = await syncCloudProgress();
    return { ok: true, redirecting: false, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'google-popup',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
      mode: 'popup',
    });
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  } finally {
    googleAuthInFlight = false;
  }
}

const DEFAULT_RECAPTCHA_RENDER_TIMEOUT_MS = 15_000;
const DEFAULT_PHONE_SMS_SEND_TIMEOUT_MS = 25_000;

function withBoundedTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutCode: string, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error(`${label} timed out after ${timeoutMs}ms`), { code: timeoutCode }));
    }, Math.max(20, timeoutMs));
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function sendPhoneSmsOtp(
  rawPhone: string,
  recaptchaContainer: HTMLElement,
  opts?: { renderTimeoutMs?: number; sendTimeoutMs?: number },
): Promise<{ ok: boolean; phoneE164?: string; error?: string; code?: string }> {
  const e164 = normalizeVietnamPhoneE164(rawPhone);
  if (!e164) {
    recordAuthDiagnostic({
      flow: 'phone-sms-send',
      outcome: 'error',
      code: 'auth/invalid-phone-number',
      rawMessage: 'Invalid Vietnam phone number format',
    });
    return {
      ok: false,
      code: 'auth/invalid-phone-number',
      error: 'Số điện thoại chưa đúng định dạng. Bạn nhập kiểu 0912345678 hoặc +84912345678 nhé.',
    };
  }

  const renderTimeoutMs = opts?.renderTimeoutMs ?? DEFAULT_RECAPTCHA_RENDER_TIMEOUT_MS;
  const sendTimeoutMs = opts?.sendTimeoutMs ?? DEFAULT_PHONE_SMS_SEND_TIMEOUT_MS;
  let recaptchaErrorReject: ((err: Error & { code?: string }) => void) | null = null;
  const recaptchaErrorPromise = new Promise<never>((_, reject) => {
    recaptchaErrorReject = reject;
  });
  let stage: 'phone-recaptcha-render' | 'phone-sms-send' = 'phone-recaptcha-render';

  try {
    resetPhoneRecaptcha(false);
    recaptchaContainer.innerHTML = '';
    // Tạo phần tử con mới tinh mỗi lần gửi để tránh lỗi "reCAPTCHA has already been rendered in this element"
    const freshSlot = document.createElement('div');
    freshSlot.id = `yb-recaptcha-${Date.now()}`;
    recaptchaContainer.appendChild(freshSlot);

    if (testPhoneAuthDriver) {
      const handle = await withBoundedTimeout(
        testPhoneAuthDriver.renderRecaptcha(freshSlot, {
          onExpired: () => {
            recaptchaErrorReject?.(
              Object.assign(new Error('captcha challenge expired before SMS verification completed'), {
                code: 'auth/captcha-check-failed',
              }),
            );
          },
          onError: () => {
            recaptchaErrorReject?.(
              Object.assign(new Error('captcha error-callback triggered'), {
                code: 'auth/captcha-check-failed',
              }),
            );
          },
        }),
        renderTimeoutMs,
        'auth/recaptcha-render-timeout',
        'captcha render',
      );
      activeRecaptcha = handle as unknown as import('firebase/auth').RecaptchaVerifier;
      stage = 'phone-sms-send';
      const confirmRes = await Promise.race([
        withBoundedTimeout(
          testPhoneAuthDriver.signInWithPhoneNumber(e164),
          sendTimeoutMs,
          'auth/phone-send-timeout',
          'signInWithPhoneNumber',
        ),
        recaptchaErrorPromise,
      ]);
      pendingPhoneConfirm = confirmRes as unknown as import('firebase/auth').ConfirmationResult;
    } else {
      const { auth } = await ensureFirebase();
      auth.languageCode = 'vi';
      const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
      // KHÔNG gọi resetPhoneRecaptcha() ngay bên trong error-callback lúc signInWithPhoneNumber đang await,
      // tránh phá huỷ verifier giữa chừng gây treo "Đang gửi mã..."; thay vào đó từ chối sạch kèm mã lỗi thật.
      activeRecaptcha = new RecaptchaVerifier(auth, freshSlot, {
        size: 'invisible',
        'expired-callback': () => {
          recaptchaErrorReject?.(
            Object.assign(new Error('captcha challenge expired before SMS send completed'), {
              code: 'auth/captcha-check-failed',
            }),
          );
        },
        'error-callback': () => {
          recaptchaErrorReject?.(
            Object.assign(new Error('captcha error-callback fired'), {
              code: 'auth/captcha-check-failed',
            }),
          );
        },
      });
      if (typeof activeRecaptcha.render === 'function') {
        await withBoundedTimeout(
          activeRecaptcha.render(),
          renderTimeoutMs,
          'auth/recaptcha-render-timeout',
          'captcha render',
        );
      }
      stage = 'phone-sms-send';
      pendingPhoneConfirm = await Promise.race([
        withBoundedTimeout(
          signInWithPhoneNumber(auth, e164, activeRecaptcha),
          sendTimeoutMs,
          'auth/phone-send-timeout',
          'signInWithPhoneNumber',
        ),
        recaptchaErrorPromise,
      ]);
    }

    recordAuthDiagnostic({
      flow: 'phone-sms-send',
      outcome: 'ok',
      code: 'ok',
    });
    return { ok: true, phoneE164: e164 };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: stage,
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    resetPhoneRecaptcha(false);
    recaptchaContainer.innerHTML = '';
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  }
}

export async function verifyPhoneSmsOtp(
  code: string,
): Promise<{ ok: boolean; error?: string; code?: string; syncOk?: boolean; syncError?: string }> {
  if (!pendingPhoneConfirm) {
    recordAuthDiagnostic({
      flow: 'phone-otp-verify',
      outcome: 'error',
      code: 'auth/session-expired',
      rawMessage: 'No active pendingPhoneConfirm',
    });
    return { ok: false, code: 'auth/session-expired', error: 'Phiên gửi mã SMS đã hết hạn. Bạn bấm gửi lại mã mới nhé.' };
  }
  const trimmed = code.replace(/\D/g, '');
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, code: 'auth/invalid-verification-code', error: 'Mã xác minh SMS gồm đúng 6 chữ số.' };
  }
  try {
    const cred = await pendingPhoneConfirm.confirm(trimmed);
    resetPhoneRecaptcha(true);
    const userView =
      'providerData' in cred.user ? toUserView(cred.user) : (cred.user as unknown as AuthUserView);
    notifySignedIn(userView);
    void onUserSignedInStoragePersist();
    recordAuthDiagnostic({
      flow: 'phone-otp-verify',
      outcome: 'ok',
      code: 'ok',
    });
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'phone-otp-verify',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<{ ok: boolean; error?: string; code?: string; syncOk?: boolean; syncError?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
    }
    notifySignedIn(toUserView(cred.user));
    void onUserSignedInStoragePersist();
    recordAuthDiagnostic({ flow: 'email-signup', outcome: 'ok', code: 'ok' });
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'email-signup',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; code?: string; syncOk?: boolean; syncError?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    notifySignedIn(toUserView(cred.user));
    void onUserSignedInStoragePersist();
    recordAuthDiagnostic({ flow: 'email-signin', outcome: 'ok', code: 'ok' });
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'email-signin',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  }
}

export async function sendPasswordReset(email: string): Promise<{ ok: boolean; error?: string; code?: string }> {
  const clean = email.trim();
  if (!clean || !clean.includes('@')) {
    return { ok: false, code: 'auth/invalid-email', error: 'Bạn hãy nhập đúng địa chỉ email (ví dụ: ten@gmail.com) để nhận liên kết đặt lại mật khẩu nhé.' };
  }
  try {
    const { auth } = await ensureFirebase();
    const { sendPasswordResetEmail } = await import('firebase/auth');
    await sendPasswordResetEmail(auth, clean);
    recordAuthDiagnostic({ flow: 'password-reset', outcome: 'ok', code: 'ok' });
    return { ok: true };
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'password-reset',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    return { ok: false, code: rawCode, error: mapFirebaseError(err) };
  }
}

export type DeleteAccountResult =
  | {
      ok: true;
      deletedUid: string;
      cloudDocDeleted: true;
      authUserDeleted: true;
      purgedLocalKeysCount: number;
    }
  | {
      ok: false;
      code:
        | 'not-signed-in'
        | 'requires-recent-login'
        | 'cloud-delete-failed'
        | 'auth-delete-failed'
        | 'offline';
      error: string;
      /** Mã lỗi Firebase nguyên văn (vd `firestore/permission-denied`, `auth/requires-recent-login`) giữ lại để chẩn đoán. */
      firebaseCode?: string;
      /** True nếu dữ liệu học cục bộ & đám mây đã được dọn trước khi gặp lỗi ở bước xoá Auth. */
      dataAlreadyCleared: boolean;
    };

/**
 * Xoá hoàn toàn tài khoản & dữ liệu người học theo đúng SPEC-YL-096 (COPPA / NĐ 13/2023):
 * Thứ tự nguyên tử bắt buộc trong `CLOUD_SYNC_LOCK`:
 * 1) Kiểm tra đã đăng nhập & có mạng.
 * 2) Xoá cứng tài liệu Firestore `backup_v3` TRƯỚC (`deleteDoc`). Nếu lỗi -> dừng sớm, KHÔNG gọi `deleteUser`.
 * 3) Xoá định danh tài khoản Firebase Auth (`deleteUser(auth.currentUser)`).
 *    Nếu trả `auth/requires-recent-login` -> trả rõ `{ ok: false, code: 'requires-recent-login', dataAlreadyCleared: true }`.
 * 4) Dọn sạch toàn bộ dữ liệu cục bộ của đúng `uid` đó (IndexedDB + mọi khóa `::u:${uid}` + sync meta),
 *    KHÔNG chạm tài khoản khác hay khóa thiết bị chung, rồi đưa phiên về chế độ Khách sạch.
 */
export async function deleteAccountCompletely(opts?: {
  /** Cho phép test tiêm mock deleteUser mà không cần Firebase thật. */
  testDeleteAuthUser?: (uid: string) => Promise<void>;
}): Promise<DeleteAccountResult> {
  return withExclusiveLock(CLOUD_SYNC_LOCK, async () => {
    if (state.kind !== 'signed-in') {
      return {
        ok: false,
        code: 'not-signed-in',
        error: 'Bạn đang học ở chế độ Khách nên chưa có tài khoản đám mây. Nếu muốn làm mới bài học, bạn chọn mục Xoá tiến độ trên máy này nhé.',
        dataAlreadyCleared: false,
      };
    }

    if (!testCloudTransport && !opts?.testDeleteAuthUser && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        code: 'offline',
        error: 'Cần có kết nối mạng để xoá dữ liệu và tài khoản trên đám mây.',
        dataAlreadyCleared: false,
      };
    }

    const uid = state.user.uid;

    // Bước 1: Xoá cứng tài liệu Firestore `backup_v3` qua cổng hợp lệ TRƯỚC khi thu hồi phiên Auth
    try {
      await deleteCloudBackupDocViaGate(uid, { ignoreNotFound: true });
    } catch (err) {
      const rawCode = extractRawFirebaseErrorCode(err);
      recordAuthDiagnostic({
        flow: 'account-delete',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
      });
      return {
        ok: false,
        code: 'cloud-delete-failed',
        firebaseCode: rawCode === 'unknown' ? undefined : rawCode,
        error: mapFirebaseError(err),
        dataAlreadyCleared: false,
      };
    }

    // Bước 2: Xoá định danh tài khoản trên Firebase Auth (`deleteUser`)
    try {
      if (opts?.testDeleteAuthUser) {
        await opts.testDeleteAuthUser(uid);
      } else if (testCloudTransport?.deleteAuthUser) {
        await testCloudTransport.deleteAuthUser(uid);
      } else {
        const { auth } = await ensureFirebase();
        const { deleteUser } = await import('firebase/auth');
        if (!auth.currentUser) {
          throw Object.assign(new Error('Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại rồi thử tiếp nhé.'), {
            code: 'auth/requires-recent-login',
          });
        }
        await deleteUser(auth.currentUser);
      }
    } catch (err) {
      const rawCode = extractRawFirebaseErrorCode(err);
      const isRecentLoginErr = rawCode === 'auth/requires-recent-login' || rawCode.endsWith('requires-recent-login');
      recordAuthDiagnostic({
        flow: 'account-delete',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
      });

      // Dọn dữ liệu học cục bộ để không còn sót tiến độ nhạy cảm trên máy (nhưng giữ phiên để UI re-auth & xoá tiếp)
      await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
        await clearAllLocalLearningDataUnlocked();
      });

      if (isRecentLoginErr) {
        return {
          ok: false,
          code: 'requires-recent-login',
          firebaseCode: rawCode === 'unknown' ? undefined : rawCode,
          error: 'Vì lý do bảo mật, bạn cần đăng nhập lại một lần nữa để xác nhận xoá vĩnh viễn tài khoản.',
          dataAlreadyCleared: true,
        };
      }
      return {
        ok: false,
        code: 'auth-delete-failed',
        firebaseCode: rawCode === 'unknown' ? undefined : rawCode,
        error: mapFirebaseError(err),
        dataAlreadyCleared: true,
      };
    }

    // Bước 3: Dọn sạch 100% dữ liệu cục bộ của đúng `uid` đó (KHÔNG đụng tài khoản khác hay khóa thiết bị chung)
    let purgedKeysCount = 0;
    await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
      await clearAllLocalLearningDataUnlocked();
      const purged = purgeAllScopedKeysForUid(uid);
      purgedKeysCount = purged.length;
      const syncMetaKey = `${SYNC_META_KEY_PREFIX}${uid}`;
      if (safeStorageGetItem(syncMetaKey) !== null) {
        safeStorageRemoveItem(syncMetaKey, 'authService:deleteAccountCompletely:syncMeta');
        purgedKeysCount += 1;
      }
    });

    if (getLocalOwnerUid() === uid) {
      setLocalOwnerUid(null);
    }
    setActiveAccountScope(null);
    invalidateBrainCache();

    // Bước 4: Đưa phiên về chế độ Khách sạch
    notify({ kind: 'guest' });

    return {
      ok: true,
      deletedUid: uid,
      cloudDocDeleted: true,
      authUserDeleted: true,
      purgedLocalKeysCount: purgedKeysCount,
    };
  });
}

export interface SignOutResult {
  ok: boolean;
  /** True nếu bị dừng lại an toàn vì không đồng bộ được dữ liệu mới lên đám mây và `forceWithoutSync` chưa bật. */
  blockedByUnsyncedData?: boolean;
  syncError?: string;
  /** Mã lỗi Firebase nguyên văn nếu bước đồng bộ trước khi đăng xuất thất bại. */
  syncErrorCode?: string;
  signedOutEmailOrName?: string;
}

/**
 * Đăng xuất an toàn có kiểm tra đồng bộ đám mây trước khi xoá IndexedDB (YL-090):
 * 1) Khi đang `signed-in` và `!opts?.forceWithoutSync`: thử `syncCloudProgress()` với timeout mềm 4.000ms
 *    TRƯỚC khi gọi `signOut(auth)` và TRƯỚC khi gọi `clearAllDbStores()`.
 * 2) Nếu đồng bộ thất bại (mất mạng / lỗi Firestore / quá thời gian chờ): DỪNG LẠI AN TOÀN,
 *    giữ nguyên phiên đăng nhập và toàn bộ dữ liệu IndexedDB, trả `{ ok: false, blockedByUnsyncedData: true, syncError }`.
 * 3) Khi đồng bộ thành công (hoặc người dùng chủ động xác nhận `forceWithoutSync: true`):
 *    `signOut(auth)` → `clearAllDbStores()` → `purgeAllRecordedBuffers()` → chuyển về Guest sạch
 *    (giữ nguyên khóa `::u:${uid}` của tài khoản cũ để đăng nhập lại không mất dữ liệu cục bộ — DT2-075).
 */
export async function signOutAccountSafely(opts?: {
  forceWithoutSync?: boolean;
  syncTimeoutMs?: number;
}): Promise<SignOutResult> {
  const signedOutEmailOrName =
    state.kind === 'signed-in'
      ? (state.user.email || state.user.displayName || state.user.phoneNumber || state.user.uid)
      : undefined;

  if (state.kind === 'signed-in' && !opts?.forceWithoutSync) {
    const timeoutMs = Math.max(50, opts?.syncTimeoutMs ?? 4000);
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const timeoutPromise = new Promise<{ ok: false; timedOut: true; error: string }>((resolve) => {
      timerId = setTimeout(() => {
        resolve({
          ok: false,
          timedOut: true,
          error:
            'Mạng hơi chậm nên chưa kịp lưu bài học mới nhất lên đám mây. Dữ liệu vẫn còn trên máy — bạn thử lại hoặc tải tệp sao lưu dự phòng trước khi đăng xuất nhé.',
        });
      }, timeoutMs);
    });

    try {
      const syncOutcome = await Promise.race([syncCloudProgress(), timeoutPromise]);
      if (timerId !== null) clearTimeout(timerId);
      if (!syncOutcome.ok) {
        return {
          ok: false,
          blockedByUnsyncedData: true,
          syncError: syncOutcome.error ?? 'Chưa thể đồng bộ tiến độ mới nhất lên đám mây.',
          syncErrorCode: 'code' in syncOutcome ? syncOutcome.code : undefined,
        };
      }
    } catch (err) {
      if (timerId !== null) clearTimeout(timerId);
      const rawCode = extractRawFirebaseErrorCode(err);
      recordAuthDiagnostic({
        flow: 'sign-out',
        outcome: 'error',
        code: rawCode,
        rawMessage: extractRawErrorMessage(err),
      });
      return {
        ok: false,
        blockedByUnsyncedData: true,
        syncError: mapFirebaseError(err),
        syncErrorCode: rawCode === 'unknown' ? undefined : rawCode,
      };
    }
  }

  try {
    if (fbRuntime) {
      const { signOut } = await import('firebase/auth');
      await signOut(fbRuntime.auth);
    }
  } catch (err) {
    const rawCode = extractRawFirebaseErrorCode(err);
    recordAuthDiagnostic({
      flow: 'sign-out',
      outcome: 'error',
      code: rawCode,
      rawMessage: extractRawErrorMessage(err),
    });
    console.warn('[Yubao Auth] Lỗi khi đăng xuất Firebase:', rawCode, err);
  }

  // Cô lập hoàn toàn theo uid (DT2-057, DT2-075):
  // - Dọn sạch IndexedDB chung & dọn bản thu âm trong RAM, rồi chuyển account scope về 'guest'
  //   để người tiếp theo KHÔNG thấy tiến độ của tài khoản vừa đăng xuất.
  // - Các store localStorage gắn khóa `::u:${uid}` của tài khoản cũ vẫn giữ nguyên riêng biệt.
  await withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
    await clearAllDbStores();
  });
  purgeAllRecordedBuffers();
  setLocalOwnerUid(null);
  setActiveAccountScope(null);
  invalidateBrainCache();
  notify({ kind: 'guest' });
  return { ok: true, signedOutEmailOrName };
}

export async function signOutAccount(): Promise<void> {
  await signOutAccountSafely({ forceWithoutSync: true });
}
