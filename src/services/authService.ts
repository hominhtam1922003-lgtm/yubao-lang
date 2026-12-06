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
import { validateAndSanitizeBackup } from './securityGuard';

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
  | { kind: 'signed-in'; user: AuthUserView; lastSyncAt: string | null }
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
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^0[35789]\d{8}$/.test(cleaned)) return `+84${cleaned.slice(1)}`;
  if (/^84[35789]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  return null;
}

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-phone-number':
      return 'Số điện thoại chưa đúng định dạng (vd: 0912345678 hoặc +84912345678).';
    case 'auth/invalid-verification-code':
      return 'Mã xác minh SMS 6 số chưa đúng. Vui lòng kiểm tra lại tin nhắn.';
    case 'auth/code-expired':
      return 'Mã xác minh đã hết hạn. Vui lòng bấm gửi lại mã mới.';
    case 'auth/too-many-requests':
      return 'Bạn thao tác hơi nhanh. Vui lòng đợi ít phút rồi thử lại.';
    case 'auth/operation-not-allowed':
      return 'Phương thức đăng nhập này chưa bật trong Firebase Console (Authentication → Sign-in method).';
    case 'auth/billing-not-enabled':
      return 'Xác minh SMS thực tế cần bật gói Blaze trên Firebase Console (hoặc dùng số điện thoại test trong Firebase Auth).';
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
    case 'auth/email-already-in-use':
      return 'Email này đã có tài khoản. Hãy chuyển sang tab Đăng nhập.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu chưa chính xác.';
    case 'auth/weak-password':
      return 'Mật khẩu cần tối thiểu 6 ký tự.';
    default:
      return err instanceof Error ? err.message : 'Không thể kết nối dịch vụ tài khoản lúc này.';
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
  const mergedSettings: SettingsRecord =
    local.settings.updatedAt >= cloud.settings.updatedAt
      ? { ...cloud.settings, ...local.settings, onboardingDone: local.settings.onboardingDone || cloud.settings.onboardingDone }
      : { ...local.settings, ...cloud.settings, onboardingDone: local.settings.onboardingDone || cloud.settings.onboardingDone };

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

export async function syncCloudProgress(): Promise<{ ok: boolean; error?: string }> {
  if (state.kind !== 'signed-in') return { ok: false, error: 'Đang ở chế độ Khách.' };
  try {
    const { db } = await ensureFirebase();
    const { doc, getDoc, setDoc } = await import('firebase/firestore');
    const ref = doc(db, 'users', state.user.uid, 'yubao_lang', 'backup_v2');
    const local = await exportFullBackup();
    const snap = await getDoc(ref);
    let finalData = local;
    if (snap.exists()) {
      const raw = snap.data()?.json as string | undefined;
      if (raw) {
        const checked = validateAndSanitizeBackup(raw, false);
        if (checked.ok && checked.backup) {
          finalData = mergeFullBackups(local, checked.backup);
          await applyBackupLocally(finalData);
        }
      }
    }
    await setDoc(ref, { json: JSON.stringify(finalData), updatedAt: finalData.exportedAt }, { merge: true });
    notify({ kind: 'signed-in', user: state.user, lastSyncAt: finalData.exportedAt });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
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
      notify({ kind: 'signed-in', user: toUserView(u), lastSyncAt: null });
      await syncCloudProgress();
    });
  } catch {
    notify({ kind: 'guest' });
  }
}

export async function signInWithGoogle(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    notify({ kind: 'signed-in', user: toUserView(cred.user), lastSyncAt: null });
    await syncCloudProgress();
    return { ok: true };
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
    const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
    if (activeRecaptcha) {
      try {
        activeRecaptcha.clear();
      } catch {
        // ignore
      }
      activeRecaptcha = null;
    }
    recaptchaContainer.innerHTML = '';
    activeRecaptcha = new RecaptchaVerifier(auth, recaptchaContainer, { size: 'invisible' });
    pendingPhoneConfirm = await signInWithPhoneNumber(auth, e164, activeRecaptcha);
    return { ok: true, phoneE164: e164 };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function verifyPhoneSmsOtp(code: string): Promise<{ ok: boolean; error?: string }> {
  if (!pendingPhoneConfirm) {
    return { ok: false, error: 'Phiên gửi mã SMS đã hết. Vui lòng bấm gửi lại mã.' };
  }
  const trimmed = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: 'Mã xác minh SMS gồm đúng 6 chữ số.' };
  }
  try {
    const cred = await pendingPhoneConfirm.confirm(trimmed);
    pendingPhoneConfirm = null;
    notify({ kind: 'signed-in', user: toUserView(cred.user), lastSyncAt: null });
    await syncCloudProgress();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function signUpWithEmail(email: string, password: string, displayName: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
    }
    notify({ kind: 'signed-in', user: toUserView(cred.user), lastSyncAt: null });
    await syncCloudProgress();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapFirebaseError(err) };
  }
}

export async function signInWithEmail(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { auth } = await ensureFirebase();
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    notify({ kind: 'signed-in', user: toUserView(cred.user), lastSyncAt: null });
    await syncCloudProgress();
    return { ok: true };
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
