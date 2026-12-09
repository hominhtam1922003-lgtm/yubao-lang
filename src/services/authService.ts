/**
 * Hệ thống Tài Khoản & Đồng Bộ Đám Mây Đa Phương Thức cho Yubao Lang (`authService.ts`):
 * - Chế độ Khách (Guest Mode): Mặc định vào học ngay 0 cản trở, lưu trọn XP/Chuỗi/FSRS trên máy.
 * - Đăng nhập bằng Google (Firebase GoogleAuthProvider).
 * - Đăng nhập & Xác minh Số điện thoại SMS OTP (+84 Việt Nam · Firebase Phone Auth).
 * - Đăng ký / Đăng nhập bằng Email + Mật khẩu & Quên mật khẩu.
 * - Tự động GỘP tiến độ Khách lên mây khi đăng nhập (0 mất bài đã học ở bất kỳ ngôn ngữ nào!).
 */

import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebaseConfig';
import { getDb, type ProgressRecord, type SettingsRecord, type SrsCardRecord } from './db';
import {
  exportMultiLangCloudSnapshot,
  importMultiLangCloudSnapshot,
  mergeMultiLangCloudSnapshots,
  type MultiLangCloudSnapshot,
} from './langProgressStore';
import {
  exportDuoCloudSnapshot,
  importDuoCloudSnapshot,
  mergeDuoCloudSnapshots,
  type DuoCloudSnapshot,
} from './mistakeBank';
import { ensureProgress, ensureSettings } from './srsEngine';
import {
  getUtf8ByteLength,
  MAX_BACKUP_BYTES,
  MAX_FIRESTORE_DOC_UTF8_BYTES,
  signBackupEnvelope,
  validateAndSanitizeBackup,
} from './securityGuard';

export const CLOUD_BACKUP_DOC_ID = 'backup_v3' as const;
const SYNC_META_KEY_PREFIX = 'yubao_cloud_sync_meta_v1:';

interface PersistedSyncMeta {
  lastSyncAt: string | null;
  lastSyncError: string | null;
  lastSyncErrorAt: string | null;
}

function readPersistedSyncMeta(uid: string): PersistedSyncMeta {
  try {
    if (typeof localStorage === 'undefined') {
      return { lastSyncAt: null, lastSyncError: null, lastSyncErrorAt: null };
    }
    const raw = localStorage.getItem(`${SYNC_META_KEY_PREFIX}${uid}`);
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
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${SYNC_META_KEY_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // ignore storage blocked
  }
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
}

let state: AuthState = { kind: 'guest' };
const listeners = new Set<(s: AuthState) => void>();
let fbRuntime: {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
} | null = null;
let pendingPhoneConfirm: import('firebase/auth').ConfirmationResult | null = null;
let activeRecaptcha: import('firebase/auth').RecaptchaVerifier | null = null;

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
  const rawCode = String((err as { code?: string })?.code ?? '').trim();
  const normalizedCode = rawCode.startsWith('firestore/') ? rawCode.slice('firestore/'.length) : rawCode;
  switch (normalizedCode) {
    case 'permission-denied':
      return 'Không có quyền đồng bộ dữ liệu đám mây (Firestore Rules từ chối truy cập). Vui lòng thử đăng nhập lại hoặc liên hệ hỗ trợ.';
    case 'unauthenticated':
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục đồng bộ.';
    case 'unavailable':
      return 'Dịch vụ đồng bộ đám mây tạm thời không kết nối được (mất mạng hoặc máy chủ bận). Tiến độ vẫn đang được giữ trên máy này.';
    case 'deadline-exceeded':
      return 'Kết nối đồng bộ đám mây quá thời gian chờ. Vui lòng kiểm tra mạng rồi thử lại.';
    case 'resource-exhausted':
      return 'Dữ liệu sao lưu quá lớn hoặc tạm vượt hạn mức đám mây. Hãy tải file sao lưu JSON để giữ bản phòng hờ.';
    case 'invalid-argument':
      return 'Dữ liệu đồng bộ vượt quá kích thước cho phép hoặc sai định dạng. Hãy tải file sao lưu JSON để bảo toàn tiến độ.';
    case 'failed-precondition':
      return 'Không thể đồng bộ do điều kiện trạng thái đám mây chưa sẵn sàng. Vui lòng tải lại trang và thử lại.';
    case 'aborted':
    case 'cancelled':
      return 'Phiên đồng bộ đám mây bị gián đoạn trước khi hoàn tất. Vui lòng bấm đồng bộ lại.';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Số điện thoại chưa đúng định dạng (vd: 0912345678 hoặc +84912345678).';
    case 'auth/invalid-verification-code':
      return 'Mã xác minh SMS 6 số chưa đúng. Vui lòng kiểm tra lại tin nhắn.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'Mã xác minh đã hết hạn. Vui lòng bấm gửi lại mã mới.';
    case 'auth/too-many-requests':
      return 'Bạn thao tác hơi nhanh. Vui lòng đợi ít phút rồi thử lại.';
    case 'auth/quota-exceeded':
      return 'Đã vượt hạn mức gửi SMS hôm nay. Vui lòng thử đăng nhập bằng Google hoặc Email.';
    case 'auth/operation-not-allowed':
      return 'Phương thức đăng nhập bằng SĐT chưa bật trong Firebase Console (Authentication → Sign-in method → Phone).';
    case 'auth/billing-not-enabled':
      return 'Xác minh SMS thực tế cần bật gói Blaze trên Firebase Console (hoặc dùng số điện thoại test trong Firebase Auth).';
    case 'auth/unauthorized-domain':
    case 'auth/app-not-authorized':
      return 'Tên miền hiện tại chưa được cấp phép trong Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-client-identifier':
      return 'Không thể xác minh reCAPTCHA cho số điện thoại. Hãy tắt trình chặn quảng cáo hoặc kiểm tra tên miền được cấp phép trên Firebase Console rồi thử lại.';
    case 'auth/network-request-failed':
      return 'Lỗi kết nối mạng. Vui lòng kiểm tra Internet rồi thử lại.';
    case 'auth/internal-error':
      return 'Dịch vụ xác minh SMS gặp lỗi kết nối reCAPTCHA hoặc cấu hình Firebase. Vui lòng thử lại hoặc đăng nhập bằng Google / Email.';
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
    case 'auth/email-already-in-use':
      return 'Email này đã có tài khoản. Hãy chuyển sang tab Đăng nhập.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu chưa chính xác.';
    case 'auth/weak-password':
      return 'Mật khẩu cần tối thiểu 6 ký tự.';
    default: {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối dịch vụ tài khoản lúc này.';
      return rawCode ? `${msg} (${rawCode})` : msg;
    }
  }
}

async function ensureFirebase() {
  if (!isFirebaseConfigured()) {
    throw new Error('Chưa cấu hình khóa Firebase.');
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

export async function exportFullBackup(): Promise<LangCloudBackup> {
  const db = await getDb();
  const [progress, settings, cards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    db.getAll('cards'),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    progress,
    settings,
    cards,
    duoState: exportDuoCloudSnapshot(),
    langState: exportMultiLangCloudSnapshot(),
  };
}

export function mergeFullBackups(local: LangCloudBackup, cloud: LangCloudBackup): LangCloudBackup {
  const pA = local.progress;
  const pB = cloud.progress;
  const unionStr = (a: string[] = [], b: string[] = []) => Array.from(new Set([...a, ...b]));
  const cardMap = new Map<string, SrsCardRecord>();
  for (const c of [...cloud.cards, ...local.cards]) {
    const prev = cardMap.get(c.key);
    if (!prev || c.updatedAt >= prev.updatedAt) cardMap.set(c.key, c);
  }
  const mergedProgress: ProgressRecord = {
    id: 'main',
    xp: Math.max(pA.xp, pB.xp),
    weeklyXp: pA.weeklyResetKey === pB.weeklyResetKey ? Math.max(pA.weeklyXp, pB.weeklyXp) : pA.weeklyResetKey > pB.weeklyResetKey ? pA.weeklyXp : pB.weeklyXp,
    weeklyResetKey: pA.weeklyResetKey >= pB.weeklyResetKey ? pA.weeklyResetKey : pB.weeklyResetKey,
    gems: Math.max(pA.gems, pB.gems),
    streak: Math.max(pA.streak, pB.streak),
    bestStreak: Math.max(pA.bestStreak, pB.bestStreak),
    freezesLeft: Math.max(pA.freezesLeft, pB.freezesLeft),
    dailyXp: pA.dailyXpDate === pB.dailyXpDate ? Math.max(pA.dailyXp, pB.dailyXp) : pA.dailyXpDate > pB.dailyXpDate ? pA.dailyXp : pB.dailyXp,
    dailyXpDate: pA.dailyXpDate >= pB.dailyXpDate ? pA.dailyXpDate : pB.dailyXpDate,
    activeDates: unionStr(pA.activeDates, pB.activeDates),
    frozenDates: unionStr(pA.frozenDates, pB.frozenDates),
    completedLessons: unionStr(pA.completedLessons, pB.completedLessons),
    totalReviews: Math.max(pA.totalReviews, pB.totalReviews),
    updatedAt: new Date().toISOString(),
  };
  const localIsFresh = pA.xp === 0 && pA.completedLessons.length === 0 && pA.totalReviews === 0;
  const cloudHasData = pB.xp > 0 || pB.completedLessons.length > 0 || pB.totalReviews > 0;
  const preferCloudSettings = (localIsFresh && cloudHasData) || cloud.settings.updatedAt > local.settings.updatedAt;
  const maxObVer = Math.max(local.settings.onboardingVersion ?? 0, cloud.settings.onboardingVersion ?? 0);
  const mergedSettings: SettingsRecord = preferCloudSettings
    ? {
        ...local.settings,
        ...cloud.settings,
        onboardingDone: local.settings.onboardingDone || cloud.settings.onboardingDone,
        onboardingVersion: maxObVer > 0 ? maxObVer : undefined,
      }
    : {
        ...cloud.settings,
        ...local.settings,
        onboardingDone: local.settings.onboardingDone || cloud.settings.onboardingDone,
        onboardingVersion: maxObVer > 0 ? maxObVer : undefined,
      };

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    progress: mergedProgress,
    settings: mergedSettings,
    cards: Array.from(cardMap.values()),
    duoState: mergeDuoCloudSnapshots(local.duoState, cloud.duoState),
    langState: mergeMultiLangCloudSnapshots(local.langState, cloud.langState),
  };
}

export async function applyBackupLocally(backup: LangCloudBackup): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['cards', 'progress', 'settings'], 'readwrite');
  await tx.objectStore('progress').put(backup.progress);
  await tx.objectStore('settings').put(backup.settings);
  for (const c of backup.cards) {
    await tx.objectStore('cards').put(c);
  }
  await tx.done;
  importDuoCloudSnapshot(backup.duoState);
  importMultiLangCloudSnapshot(backup.langState);
}

function notifySignedIn(user: AuthUserView): void {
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

export async function syncCloudProgress(): Promise<{ ok: boolean; error?: string; code?: string }> {
  if (state.kind !== 'signed-in') return { ok: false, error: 'Đang ở chế độ Khách.' };
  const currentUser = state.user;
  const prevLastSyncAt = state.lastSyncAt ?? readPersistedSyncMeta(currentUser.uid).lastSyncAt;
  notify({
    kind: 'signed-in',
    user: currentUser,
    lastSyncAt: prevLastSyncAt,
    lastSyncError: state.lastSyncError ?? null,
    lastSyncErrorAt: state.lastSyncErrorAt ?? null,
    syncStatus: 'syncing',
  });
  try {
    const { db } = await ensureFirebase();
    const { doc, getDoc, setDoc } = await import('firebase/firestore');
    // Dùng namespace backup_v3 khớp với firestore.rules
    const ref = doc(db, 'users', currentUser.uid, 'yubao_lang', CLOUD_BACKUP_DOC_ID);
    const local = await exportFullBackup();
    const snap = await getDoc(ref);
    let finalData = local;
    if (snap.exists()) {
      const raw = snap.data()?.json as string | undefined;
      if (raw) {
        const checked = validateAndSanitizeBackup(raw, false);
        if (checked.warning) {
          console.warn('[Yubao Sync] Cảnh báo bản sao lưu đám mây:', checked.warning);
        }
        if (checked.ok && checked.backup) {
          finalData = mergeFullBackups(local, checked.backup);
          await applyBackupLocally(finalData);
        }
      }
    }
    const serialized = JSON.stringify(signBackupEnvelope(finalData));
    const utf8Bytes = getUtf8ByteLength(serialized);
    if (serialized.length > MAX_BACKUP_BYTES || utf8Bytes > MAX_FIRESTORE_DOC_UTF8_BYTES) {
      const errMsg = `Dữ liệu sao lưu (${serialized.length.toLocaleString('en-US')} ký tự / ${Math.round(utf8Bytes / 1000)} KB UTF-8) vượt quá giới hạn đám mây 512 KB (524.288 ký tự). Hãy tải file sao lưu JSON để bảo toàn tiến độ.`;
      const errAt = new Date().toISOString();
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
      console.warn('[Yubao Sync] Payload exceeded MAX_BACKUP_BYTES:', utf8Bytes);
      return { ok: false, error: errMsg, code: 'payload-too-large' };
    }
    await setDoc(ref, { json: serialized, updatedAt: finalData.exportedAt }, { merge: true });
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
    const code = String((err as { code?: string })?.code ?? '').trim() || undefined;
    const mapped = mapFirebaseError(err);
    const errAt = new Date().toISOString();
    writePersistedSyncMeta(currentUser.uid, {
      lastSyncAt: prevLastSyncAt,
      lastSyncError: mapped,
      lastSyncErrorAt: errAt,
    });
    notify({
      kind: 'signed-in',
      user: currentUser,
      lastSyncAt: prevLastSyncAt,
      lastSyncError: mapped,
      lastSyncErrorAt: errAt,
      syncStatus: 'error',
    });
    console.warn('[Yubao Sync] Cloud sync failed:', code ?? 'unknown', mapped);
    return { ok: false, error: mapped, code };
  }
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

export async function initAuthService(): Promise<void> {
  if (!isFirebaseConfigured()) {
    notify({ kind: 'guest' });
    return;
  }
  try {
    const { auth } = await ensureFirebase();
    const { onAuthStateChanged } = await import('firebase/auth');
    onAuthStateChanged(auth, async (u) => {
      if (!u) {
        notify({ kind: 'guest' });
        return;
      }
      notifySignedIn(toUserView(u));
      const syncRes = await syncCloudProgress();
      if (!syncRes.ok) {
        console.warn('[Yubao Sync][onAuthStateChanged] Đồng bộ tự động thất bại:', syncRes.code ?? 'unknown', syncRes.error);
      }
    });
  } catch (err) {
    console.warn('[Yubao Auth] Khởi tạo Firebase Auth thất bại, chuyển sang chế độ Khách:', err);
    notify({ kind: 'guest' });
  }
}

export async function signInWithGoogle(): Promise<{ ok: boolean; error?: string; syncOk?: boolean; syncError?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    notifySignedIn(toUserView(cred.user));
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function sendPhoneSmsOtp(
  rawPhone: string,
  recaptchaContainer: HTMLElement,
): Promise<{ ok: boolean; phoneE164?: string; error?: string }> {
  const e164 = normalizeVietnamPhoneE164(rawPhone);
  if (!e164) {
    return { ok: false, error: 'Số điện thoại không hợp lệ. Nhập dạng 0912345678 hoặc +84912345678.' };
  }
  try {
    const { auth } = await ensureFirebase();
    auth.languageCode = 'vi';
    const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
    resetPhoneRecaptcha(false);
    recaptchaContainer.innerHTML = '';
    // Tạo phần tử con mới tinh mỗi lần gửi để tránh lỗi "reCAPTCHA has already been rendered in this element"
    const freshSlot = document.createElement('div');
    freshSlot.id = `yb-recaptcha-${Date.now()}`;
    recaptchaContainer.appendChild(freshSlot);
    activeRecaptcha = new RecaptchaVerifier(auth, freshSlot, {
      size: 'invisible',
      'expired-callback': () => {
        resetPhoneRecaptcha(false);
      },
      'error-callback': () => {
        resetPhoneRecaptcha(false);
      },
    });
    if (typeof activeRecaptcha.render === 'function') {
      await activeRecaptcha.render();
    }
    pendingPhoneConfirm = await signInWithPhoneNumber(auth, e164, activeRecaptcha);
    return { ok: true, phoneE164: e164 };
  } catch (err) {
    resetPhoneRecaptcha(false);
    recaptchaContainer.innerHTML = '';
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function verifyPhoneSmsOtp(code: string): Promise<{ ok: boolean; error?: string; syncOk?: boolean; syncError?: string }> {
  if (!pendingPhoneConfirm) {
    return { ok: false, error: 'Phiên gửi mã SMS đã hết. Vui lòng bấm gửi lại mã.' };
  }
  const trimmed = code.replace(/\D/g, '');
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: 'Mã xác minh SMS gồm đúng 6 chữ số.' };
  }
  try {
    const cred = await pendingPhoneConfirm.confirm(trimmed);
    resetPhoneRecaptcha(true);
    notifySignedIn(toUserView(cred.user));
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<{ ok: boolean; error?: string; syncOk?: boolean; syncError?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
    }
    notifySignedIn(toUserView(cred.user));
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; syncOk?: boolean; syncError?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    notifySignedIn(toUserView(cred.user));
    const syncRes = await syncCloudProgress();
    return { ok: true, syncOk: syncRes.ok, syncError: syncRes.ok ? undefined : syncRes.error };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function sendPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim();
  if (!clean || !clean.includes('@')) {
    return { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ để nhận link đặt lại mật khẩu.' };
  }
  try {
    const { auth } = await ensureFirebase();
    const { sendPasswordResetEmail } = await import('firebase/auth');
    await sendPasswordResetEmail(auth, clean);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function signOutAccount(): Promise<void> {
  try {
    if (fbRuntime) {
      const { signOut } = await import('firebase/auth');
      await signOut(fbRuntime.auth);
    }
  } catch {
    // ignore
  }
  notify({ kind: 'guest' });
}
