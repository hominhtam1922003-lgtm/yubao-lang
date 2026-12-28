import {accountStorageScope,getStorageOwner,getStorageOwnerRevision,isGuestStorageOwner} from './storageOwner';
import { normalizeTopicRecallProofs } from './topicPilot';
/**
 * Hardened Multi-Language Authentication & Sync Client (`src/core/authClient.ts`):
 * - Uses Cloudflare Worker Edge Auth API (/api/auth/* with HttpOnly HMAC cookies + PBKDF2-SHA256) when online/deployed.
 * - Falls back seamlessly to a local Web Crypto PBKDF2-SHA256 (100,000 iterations + per-user random salt) vault
 *   when running purely static/offline — NEVER storing plaintext passwords anywhere.
 * - Syncs ALL 8 languages (progressByLang) with monotonic union merge so guest->account upgrades & multi-device sync
 *   never lose completed lessons or FSRS-5 memory stability.
 */
import { ALL_LANG_IDS, type LangId } from './types';
import { getActiveProgressProfileId, storageKeyForLang, loadProgress, saveProgress, type ProgressSnapshot } from './worldStore';
import { capturedCompletionState } from './resumeStore';

export type AuthSecurityMode = 'server-httponly' | 'local-pbkdf2';

export function describeAuthStorage(mode:AuthSecurityMode,signedIn:boolean){
  const passwordNote=mode==='local-pbkdf2'
    ? 'Mật khẩu được băm, không lưu dạng trần. Tài khoản chỉ dùng trên trình duyệt này.'
    : 'Mật khẩu được xử lý qua kết nối bảo mật, không lưu dạng trần trên trình duyệt.';
  if(!signedIn)return {title:'Đọc không cần tài khoản',detail:'Hồ sơ và tiến độ lưu trên trình duyệt này.',passwordNote,
    privacyNote:'Khi đọc không cần tài khoản, hồ sơ và tiến độ chỉ lưu cục bộ trên trình duyệt này.'};
  if(mode==='local-pbkdf2')return {title:'Tài khoản trên trình duyệt này',detail:'Tiến độ lưu cục bộ, không đồng bộ sang thiết bị khác.',passwordNote,
    privacyNote:'Mật khẩu được băm nhưng tiến độ học lưu cục bộ, không được mã hóa bằng mật khẩu. Hãy sao lưu JSON để tránh mất dữ liệu khi xóa dữ liệu trình duyệt.'};
  return {title:'Tài khoản máy chủ',detail:'Ứng dụng thử đồng bộ tiến độ với máy chủ khi kết nối thành công.',passwordNote,
    privacyNote:'Tiến độ có bản sao trên trình duyệt này. Việc đồng bộ qua máy chủ phụ thuộc vào kết nối và kết quả lưu thực tế; hãy giữ bản sao JSON.'};
}
export function accountSyncFailureMessage(mode:AuthSecurityMode):string{
  return mode==='local-pbkdf2'
    ? 'Chưa lưu được bản sao tài khoản trên trình duyệt này. Kiểm tra bộ nhớ và sao lưu JSON.'
    : 'Chưa đồng bộ được tiến độ lên máy chủ. Kiểm tra mạng và giữ bản sao JSON.';
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthSessionState {
  user: AuthUser | null;
  mode: AuthSecurityMode;
  syncedProgress?: ProgressSnapshot | null;
  syncedProgressByLang?: Partial<Record<LangId, ProgressSnapshot>> | null;
}

interface LocalVaultUser {
  id: string;
  name: string;
  email: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
  progress?: ProgressSnapshot;
  progressByLang?: Partial<Record<LangId, ProgressSnapshot>>;
}

const VAULT_KEY = 'moc-thu-auth-vault-v1';
const ACTIVE_SESSION_KEY = 'moc-thu-auth-active-v1';
const LOCKOUT_KEY = 'moc-thu-auth-lockout-v1';
const PBKDF2_ITERS = 100_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function toHex(buf: Uint8Array): string {
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function derivePasswordHashHex(password: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERS, hash: 'SHA-256' },
    keyMat,
    256,
  );
  return toHex(new Uint8Array(bits));
}

export function validateAccountInputs(params: {
  name?: string;
  email: string;
  password: string;
  requireName?: boolean;
}): string | null {
  if (params.requireName) {
    const n = (params.name || '').trim();
    if (n.length < 2 || n.length > 40) return 'Tên người học cần từ 2 đến 40 ký tự.';
  }
  const email = params.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 120) {
    return 'Email chưa đúng định dạng (ví dụ: ten@domain.com).';
  }
  if (params.password.length < 8 || params.password.length > 128) {
    return 'Mật khẩu cần tối thiểu 8 ký tự.';
  }
  if (!/[a-zA-Z]/.test(params.password) || !/[0-9]/.test(params.password)) {
    return 'Mật khẩu cần có cả chữ cái và chữ số để bảo vệ tài khoản.';
  }
  return null;
}

/**
 * Conflict-free monotonic union merge between local guest/device snapshot and remote synced snapshot.
 * Never loses completed lessons, verified atoms, bookmarks, active study dates, or higher FSRS-5 reps.
 */
const UNSAFE_OBJ_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function safeStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.filter((x): x is string => typeof x === 'string' && x.length > 0 && !UNSAFE_OBJ_KEYS.has(x));
}

export function mergeProgressSnapshots(local: ProgressSnapshot, remote: Partial<ProgressSnapshot> | null | undefined): ProgressSnapshot {
  const r = remote && typeof remote === 'object' ? remote : {};
  const verified = new Set([...safeStringArray(local.verifiedAtoms), ...safeStringArray(r.verifiedAtoms)]);
  const provisional = new Set([...safeStringArray(local.provisionalAtoms), ...safeStringArray(r.provisionalAtoms)]);
  for (const id of verified) provisional.delete(id);
  const demoted = new Set(
    [...safeStringArray(local.demotedAtoms), ...safeStringArray(r.demotedAtoms)].filter((id) => !verified.has(id)),
  );
  const completed = [...new Set([...safeStringArray(local.completedLessonIds), ...safeStringArray(r.completedLessonIds)])];
  const bookmarked = [...new Set([...safeStringArray(local.bookmarkedAtoms), ...safeStringArray(r.bookmarkedAtoms)])];
  const remoteBlitz = Array.isArray(r.blitzRings)
    ? r.blitzRings.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 7)
    : [];
  const blitzRings = [...new Set([...(local.blitzRings ?? []), ...remoteBlitz])];
  const activeDates = [...new Set([...safeStringArray(local.activeDates), ...safeStringArray(r.activeDates)])].sort().slice(-365);

  const fsrsDueByAtom: Record<string, string> = { ...(local.fsrsDueByAtom ?? {}) };
  if (r.fsrsDueByAtom && typeof r.fsrsDueByAtom === 'object') {
    for (const [k, v] of Object.entries(r.fsrsDueByAtom)) {
      if (!UNSAFE_OBJ_KEYS.has(k) && typeof v === 'string' && !Number.isNaN(Date.parse(v))) {
        fsrsDueByAtom[k] = v;
      }
    }
  }
  const fsrsCardsByAtom = { ...(local.fsrsCardsByAtom ?? {}) };
  if (r.fsrsCardsByAtom && typeof r.fsrsCardsByAtom === 'object') {
    for (const [id, rCard] of Object.entries(r.fsrsCardsByAtom)) {
      if (UNSAFE_OBJ_KEYS.has(id) || !rCard || typeof rCard !== 'object') continue;
      const lCard = fsrsCardsByAtom[id];
      if (!lCard || (rCard.reps ?? 0) > (lCard.reps ?? 0) || Date.parse(rCard.last_review ?? '') > Date.parse(lCard.last_review ?? '')) {
        fsrsCardsByAtom[id] = rCard;
        if (typeof rCard.due === 'string') fsrsDueByAtom[id] = rCard.due;
      }
    }
  }

  const confusionPairs: Record<string, Record<string, number>> = { ...(local.confusionPairs ?? {}) };
  if (r.confusionPairs && typeof r.confusionPairs === 'object') {
    for (const [k, row] of Object.entries(r.confusionPairs)) {
      if (UNSAFE_OBJ_KEYS.has(k) || !row || typeof row !== 'object') continue;
      const cleanRow: Record<string, number> = { ...(confusionPairs[k] ?? {}) };
      for (const [ck, cv] of Object.entries(row)) {
        if (!UNSAFE_OBJ_KEYS.has(ck) && typeof cv === 'number' && Number.isFinite(cv) && cv > 0) {
          cleanRow[ck] = Math.max(cleanRow[ck] ?? 0, cv);
        }
      }
      confusionPairs[k] = cleanRow;
    }
  }

  const remoteXp = typeof r.xp === 'number' && Number.isFinite(r.xp) && r.xp >= 0 ? r.xp : 0;
  const remoteTodayDate = typeof r.todayDate === 'string' ? r.todayDate : '';
  const remoteTodayLessons = typeof r.todayLessons === 'number' && Number.isFinite(r.todayLessons) && r.todayLessons >= 0 ? r.todayLessons : 0;

  return {
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
    bookmarkedAtoms: bookmarked,
    completedLessonIds: completed,
    reassessedSenseKeys: [...new Set([...safeStringArray(local.reassessedSenseKeys), ...safeStringArray(r.reassessedSenseKeys)])],
    topicRecallProofs: normalizeTopicRecallProofs([...normalizeTopicRecallProofs(local.topicRecallProofs),...normalizeTopicRecallProofs(r.topicRecallProofs)]),
    blitzRings,
    fsrsDueByAtom,
    fsrsCardsByAtom,
    confusionPairs,
    xp: Math.max(Number.isFinite(local.xp) ? local.xp : 0, remoteXp),
    activeDates,
    todayDate: local.todayDate >= remoteTodayDate ? local.todayDate : remoteTodayDate,
    todayLessons:
      local.todayDate === remoteTodayDate
        ? Math.max(local.todayLessons, remoteTodayLessons)
        : local.todayDate > remoteTodayDate
          ? local.todayLessons
          : remoteTodayLessons,
    todayCompletedIds: [...new Set([...safeStringArray(local.todayCompletedIds), ...safeStringArray(r.todayCompletedIds)])],
  };
}

export function collectAllLanguagesProgress(): Record<LangId, ProgressSnapshot> {
  const out = {} as Record<LangId, ProgressSnapshot>;
  for (const lang of ALL_LANG_IDS) {
    out[lang] = loadProgress(lang);
  }
  return out;
}

export function applySyncedMultiLangProgress(
  remoteByLang?: Partial<Record<LangId, ProgressSnapshot>> | null,
  legacyZh?: ProgressSnapshot | null,
): void {
  const map: Partial<Record<LangId, ProgressSnapshot>> = { ...(remoteByLang ?? {}) };
  if (!map.zh && legacyZh) map.zh = legacyZh;
  for (const lang of ALL_LANG_IDS) {
    const remote = map[lang];
    if (!remote) continue;
    const merged = mergeProgressSnapshots(loadProgress(lang), remote);
    saveProgress(merged, lang);
  }
}

/** The static account vault is a backup in this browser, not a remote peer.
 * Existing profile storage is authoritative, including an intentional reset,
 * demotion or bookmark removal. Hydrate only genuinely missing language keys.
 * Children's namespaces must never be merged into the account backup.
 */
export function restoreLocalVaultProgress(remoteByLang?: Partial<Record<LangId, ProgressSnapshot>> | null,legacyZh?: ProgressSnapshot|null):void{
 if(getActiveProgressProfileId()!=='default')return;
 const map={...(remoteByLang??{})};if(!map.zh&&legacyZh)map.zh=legacyZh;
 for(const lang of ALL_LANG_IDS){
  if(!map[lang])continue;
  try{
   if(localStorage.getItem(storageKeyForLang(lang,'default'))!==null)continue;
   const restored=mergeProgressSnapshots(loadProgress(lang),map[lang]);
   // A backed-up demotion may coexist with historical verified evidence.
   restored.demotedAtoms=safeStringArray(map[lang]?.demotedAtoms);
   saveProgress(restored,lang);
  }catch{/* unavailable storage; never overwrite uncertain existing progress */}
 }
}

function readLocalVault(): Record<string, LocalVaultUser> {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalVaultUser>) : {};
  } catch {
    return {};
  }
}

type LocalVaultCapture={raw:string|null;vault:Record<string,LocalVaultUser>};
type LocalProgressCapture={rows:{key:string;raw:string|null}[];progress:Record<LangId,ProgressSnapshot>};
const objectRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** Local backup writes must not use the tolerant display loader or replace
 * a vault that could not be read. No account contents are sent off device. */
function readStrictLocalVault():LocalVaultCapture{
 const raw=localStorage.getItem(VAULT_KEY),parsed:unknown=raw===null?{}:JSON.parse(raw);
 if(!objectRecord(parsed))throw Error('invalid vault');
 return {raw,vault:parsed as Record<string,LocalVaultUser>};
}
function hasBackupEvidence(p:ProgressSnapshot){
 return p.xp>0||p.verifiedAtoms.length||p.completedLessonIds.length||p.provisionalAtoms.length||p.demotedAtoms.length||
  p.bookmarkedAtoms.length||(p.reassessedSenseKeys?.length??0)||(p.topicRecallProofs?.length??0)||p.blitzRings.length||
  Object.keys(p.fsrsDueByAtom).length||Object.keys(p.fsrsCardsByAtom??{}).length||Object.keys(p.confusionPairs??{}).length||
  p.activeDates.length||p.todayLessons>0||(p.todayCompletedIds?.length??0);
}
function captureLocalProgress(current:()=>boolean,prior?:LocalVaultUser):LocalProgressCapture|null{
 try{
  const rows:LocalProgressCapture['rows']=[],progress={} as Record<LangId,ProgressSnapshot>;
  if(prior?.progressByLang!==undefined&&!objectRecord(prior.progressByLang))throw Error('invalid prior backup');
  for(const lang of ALL_LANG_IDS){
   if(!current())return null;
   const key=storageKeyForLang(lang,'default'),raw=localStorage.getItem(key);
   // A present validated zero is an intentional reset. A missing primary
   // key cannot authorize deleting a nonempty recoverable backup.
   const previous=prior?.progressByLang?.[lang]??(lang==='zh'?prior?.progress:undefined);
   if(raw===null&&previous!==undefined&&previous!==null){
    const checked=capturedCompletionState(JSON.stringify(previous));
    if(hasBackupEvidence(checked.snapshot)||Object.keys(checked.parsed).some(key=>!Object.hasOwn(checked.snapshot,key)))return null;
   }
   const {parsed,snapshot}=capturedCompletionState(raw);
   progress[lang]={...parsed,...snapshot};rows.push({key,raw});
  }
  return current()?{rows,progress}:null;
 }catch{return null;}
}
function localProgressUnchanged(c:LocalProgressCapture|undefined,current:()=>boolean){
 return current()&&(!c||c.rows.every(r=>localStorage.getItem(r.key)===r.raw))&&current();
}
/** Compare exact vault and all captured primary bytes around the secondary
 * write. No cross-tab CAS exists; roll back only our observed attempted bytes. */
function writeCapturedLocalVault(c:LocalVaultCapture,vault:Record<string,LocalVaultUser>,current:()=>boolean,
 progress?:LocalProgressCapture):boolean{
 let encoded:string|null=null,attempted=false;
 try{
  if(!localProgressUnchanged(progress,current)||localStorage.getItem(VAULT_KEY)!==c.raw||!current())return false;
  encoded=JSON.stringify(vault);attempted=true;localStorage.setItem(VAULT_KEY,encoded);
  if(localStorage.getItem(VAULT_KEY)!==encoded||!localProgressUnchanged(progress,current)||localStorage.getItem(VAULT_KEY)!==encoded)throw Error('storage mismatch');
  return true;
 }catch{
  if(attempted)try{
   const value=localStorage.getItem(VAULT_KEY);
   if(value!==c.raw&&value===encoded){if(c.raw===null)localStorage.removeItem(VAULT_KEY);else localStorage.setItem(VAULT_KEY,c.raw);if(localStorage.getItem(VAULT_KEY)!==c.raw)throw Error('rollback mismatch');}
  }catch{/* fail closed, do not overwrite a different concurrent writer */}
  return false;
 }
}

function writeLocalVault(vault: Record<string, LocalVaultUser>): boolean {
  try {
    const bytes=JSON.stringify(vault);
    localStorage.setItem(VAULT_KEY,bytes);
    return localStorage.getItem(VAULT_KEY)===bytes;
  } catch {
    return false;
  }
}
function writeLocalSession(email:string):boolean{
  try {localStorage.setItem(ACTIVE_SESSION_KEY,email);return localStorage.getItem(ACTIVE_SESSION_KEY)===email;}
  catch{return false;}
}

function checkLocalLockout(): string | null {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw) as { fails: number; lockedUntil: number };
    if (st.lockedUntil > Date.now()) {
      const sec = Math.ceil((st.lockedUntil - Date.now()) / 1000);
      return `Tài khoản tạm khóa chống dò mật khẩu. Vui lòng thử lại sau ${sec} giây.`;
    }
    return null;
  } catch {
    return null;
  }
}

function recordLocalFailure(): void {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    const prev = raw ? (JSON.parse(raw) as { fails: number; lockedUntil: number }) : { fails: 0, lockedUntil: 0 };
    const fails = prev.fails + 1;
    const lockedUntil = fails >= 5 ? Date.now() + 30_000 : 0;
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify({ fails: lockedUntil ? 0 : fails, lockedUntil }));
  } catch {
    // ignore
  }
}

function clearLocalFailure(): void {
  try {
    localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // ignore
  }
}

let serverApiKnownUnavailable = false;
const serverApiEnabled=()=> (import.meta as unknown as { env?: { VITE_AUTH_API_ENABLED?: string } }).env?.VITE_AUTH_API_ENABLED === 'true';

async function tryServerJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data: T | null; available: boolean }> {
  // Only probe server /api/* endpoints when explicitly enabled (e.g. Cloudflare Workers deployment).
  // Static GitHub Pages deployments run zero-404 local PBKDF2-SHA256 vaults cleanly.
  const isServerApiEnabled = serverApiEnabled();
  if (serverApiKnownUnavailable || !isServerApiEnabled) {
    return { ok: false, status: 0, data: null, available: false };
  }
  try {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
      ...init,
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      serverApiKnownUnavailable = true;
      return { ok: false, status: res.status, data: null, available: false };
    }
    const data = (await res.json()) as T;
    return { ok: res.ok, status: res.status, data, available: true };
  } catch {
    // Keep serverApiKnownUnavailable untouched on transient offline/network drops so sync recovers when online
    return { ok: false, status: 0, data: null, available: false };
  }
}

export async function checkAuthSession(): Promise<AuthSessionState> {
  const srv = await tryServerJson<{
    user: AuthUser | null;
    progress?: ProgressSnapshot | null;
    progressByLang?: Partial<Record<LangId, ProgressSnapshot>> | null;
  }>('/api/auth/me', { method: 'GET' });
  if (srv.available && srv.ok && srv.data) {
    return {
      user: srv.data.user,
      mode: 'server-httponly',
      syncedProgress: srv.data.progress ?? null,
      syncedProgressByLang: srv.data.progressByLang ?? null,
    };
  }

  if(serverApiEnabled())return {user:null,mode:'server-httponly'};
  try {
    const rawEmail = localStorage.getItem(ACTIVE_SESSION_KEY);
    const email = rawEmail ? rawEmail.trim().toLowerCase() : '';
    if (!email) return { user: null, mode: 'local-pbkdf2' };
    const vault = readLocalVault();
    const u = vault[email];
    if (!u) return { user: null, mode: 'local-pbkdf2' };
    return {
      user: { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt },
      mode: 'local-pbkdf2',
      syncedProgress: u.progress ?? null,
      syncedProgressByLang: u.progressByLang ?? null,
    };
  } catch {
    return { user: null, mode: 'local-pbkdf2' };
  }
}

export const REGISTRATION_UNAVAILABLE = 'Tạm dừng tạo tài khoản mới để tránh trùng tài khoản. Nếu đã học trên phiên bản web cũ (Firebase), đừng tạo lại tài khoản hoặc xóa dữ liệu; đang kết nối khôi phục. Tài khoản Mộc Thư trên máy này vẫn đăng nhập được.';
export function accountRegistrationAvailable():boolean { return serverApiEnabled(); }

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
  migrateGuestProgress?:boolean;
}): Promise<{ ok: true; session: AuthSessionState } | { ok: false; error: string }> {
  // Static deployments cannot verify global email ownership or uniqueness.
  // Do not create a second, empty account for the same email on a new device.
  if(!accountRegistrationAvailable())return {ok:false,error:REGISTRATION_UNAVAILABLE};
  if(!isGuestStorageOwner())return {ok:false,error:'Hãy đăng xuất tài khoản hiện tại trước.'};
  const revision=getStorageOwnerRevision();
  if(getActiveProgressProfileId()!=='default')return {ok:false,error:'Hãy chuyển về hồ sơ chính để tạo tài khoản.'};
  const err = validateAccountInputs({ ...params, requireName: true });
  if (err) return { ok: false, error: err };

  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  const srv = await tryServerJson<{ user?: AuthUser; error?: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: cleanName, email: cleanEmail, password: params.password }),
  });

  if (srv.available) {
    if (!srv.ok || !srv.data?.user) {
      return { ok: false, error: srv.data?.error || 'Không thể đăng ký lúc này.' };
    }
    if(revision!==getStorageOwnerRevision()||!isGuestStorageOwner()||getActiveProgressProfileId()!=='default')return {ok:false,error:'Phiên đã thay đổi. Hãy thử lại.'};
    const allProg=params.migrateGuestProgress?collectAllLanguagesProgress():undefined;
    if(allProg)await tryServerJson('/api/progress',{method:'PUT',body:JSON.stringify({expectedUserId:srv.data.user.id,progressByLang:allProg})});
    return {ok:true,session:{user:srv.data.user,mode:'server-httponly',syncedProgressByLang:allProg}};
  }
  return {ok:false,error:'Máy chủ chưa kết nối. Hãy thử lại; không tạo tài khoản khác trên máy.'};
}

// Historical local enrollment is exercised only by synthetic fixtures, not
// reachable through registerAccount/UI. Keep old vault migration tests intact.
export async function registerLocalAccountFixture(params: {
  name: string;
  email: string;
  password: string;
  migrateGuestProgress?:boolean;
}): Promise<{ ok: true; session: AuthSessionState } | { ok: false; error: string }> {
  if(typeof window!=='undefined')return {ok:false,error:REGISTRATION_UNAVAILABLE};
  if(!isGuestStorageOwner())return {ok:false,error:'Hãy đăng xuất tài khoản hiện tại trước.'};
  const revision=getStorageOwnerRevision();
  if(getActiveProgressProfileId()!=='default')return {ok:false,error:'Hãy chuyển về hồ sơ chính để tạo tài khoản.'};
  const err = validateAccountInputs({ ...params, requireName: true });
  if (err) return { ok: false, error: err };

  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  const guestCurrent=()=>revision===getStorageOwnerRevision()&&isGuestStorageOwner()&&getActiveProgressProfileId()==='default'&&localStorage.getItem(ACTIVE_SESSION_KEY)===null;
  let initial:LocalVaultCapture;
  try{if(!guestCurrent())return {ok:false,error:'Phiên đã thay đổi. Hãy thử lại.'};initial=readStrictLocalVault();}
  catch{return {ok:false,error:'Không đọc được tài khoản trên trình duyệt. Hãy kiểm tra bộ nhớ; dữ liệu cũ giữ nguyên.'};}
  if (Object.hasOwn(initial.vault,cleanEmail)) {
    return { ok: false, error: 'Email này đã được đăng ký trên máy. Hãy chọn Đăng nhập.' };
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashHex = await derivePasswordHashHex(params.password, salt);
  try{if(!guestCurrent())return {ok:false,error:'Hồ sơ đã thay đổi. Hãy trở lại hồ sơ chính để tạo tài khoản.'};}
  catch{return {ok:false,error:'Không đọc được phiên trên trình duyệt. Hãy thử lại.'};}
  const captured = params.migrateGuestProgress ? captureLocalProgress(guestCurrent) : undefined;
  if(params.migrateGuestProgress&&!captured)return {ok:false,error:'Không đọc được đầy đủ tiến độ của 8 sách. Chưa tạo tài khoản hoặc sao chép dữ liệu; hãy kiểm tra bộ nhớ rồi thử lại.'};
  const allProg = captured?.progress;
  const user: LocalVaultUser = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    saltHex: toHex(salt),
    hashHex,
    createdAt: new Date().toISOString(),
    progress: allProg?.zh,
    progressByLang: allProg,
  };
  let latest:LocalVaultCapture;
  try{latest=readStrictLocalVault();}
  catch{return {ok:false,error:'Không đọc được tài khoản trên trình duyệt. Hãy kiểm tra bộ nhớ; dữ liệu cũ giữ nguyên.'};}
  if(Object.hasOwn(latest.vault,cleanEmail))return {ok:false,error:'Email này đã được đăng ký. Hãy đăng nhập.'};
  const nextVault={...latest.vault,[cleanEmail]:user};
  if(!writeCapturedLocalVault(latest,nextVault,guestCurrent,captured??undefined))return {ok:false,error:'Không lưu được tài khoản trên trình duyệt. Hãy kiểm tra bộ nhớ và sao lưu JSON.'};
  try{if(!guestCurrent()||!writeLocalSession(cleanEmail))return {ok:false,error:'Tài khoản đã lưu trên trình duyệt nhưng chưa mở được phiên. Hãy thử đăng nhập lại.'};}
  catch{return {ok:false,error:'Tài khoản đã lưu trên trình duyệt nhưng chưa mở được phiên. Hãy thử đăng nhập lại.'};}
  clearLocalFailure();

  return {
    ok: true,
    session: {
      user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
      mode: 'local-pbkdf2',
      syncedProgress: allProg?.zh,
      syncedProgressByLang: allProg,
    },
  };
}

export async function loginAccount(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSessionState } | { ok: false; error: string }> {
  if(!isGuestStorageOwner())return {ok:false,error:'Hãy đăng xuất trước khi đổi tài khoản.'};
  const revision=getStorageOwnerRevision();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail) || !params.password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
  }

  const srv = await tryServerJson<{
    user?: AuthUser;
    progress?: ProgressSnapshot | null;
    progressByLang?: Partial<Record<LangId, ProgressSnapshot>> | null;
    error?: string;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: cleanEmail, password: params.password }),
  });

  if (srv.available) {
    if (!srv.ok || !srv.data?.user) {
      return { ok: false, error: srv.data?.error || 'Email hoặc mật khẩu chưa đúng.' };
    }
    if(revision!==getStorageOwnerRevision()||!isGuestStorageOwner())return {ok:false,error:'Phiên đã thay đổi.'};
    return {
      ok: true,
      session: {
        user: srv.data.user,
        mode: 'server-httponly',
        syncedProgress: srv.data.progress ?? null,
        syncedProgressByLang: srv.data.progressByLang ?? null,
      },
    };
  }

  if(serverApiEnabled())return {ok:false,error:'Máy chủ chưa kết nối. Hãy thử lại.'};
  const lockErr = checkLocalLockout();
  if (lockErr) return { ok: false, error: lockErr };

  const vault = readLocalVault();
  const stored = vault[cleanEmail];
  if (!stored) {
    recordLocalFailure();
    return { ok: false, error: 'Email hoặc mật khẩu chưa đúng.' };
  }

  const computedHex = await derivePasswordHashHex(params.password, fromHex(stored.saltHex));
  if (!constantTimeEqual(fromHex(computedHex), fromHex(stored.hashHex))) {
    recordLocalFailure();
    return { ok: false, error: 'Email hoặc mật khẩu chưa đúng.' };
  }

  if(revision!==getStorageOwnerRevision()||!isGuestStorageOwner()||readLocalVault()[cleanEmail]?.hashHex!==stored.hashHex)return {ok:false,error:'Phiên đã thay đổi. Hãy thử lại.'};
  if(!writeLocalSession(cleanEmail))return {ok:false,error:'Không mở được phiên trên trình duyệt. Hãy kiểm tra bộ nhớ.'};
  clearLocalFailure();
  return {
    ok: true,
    session: {
      user: { id: stored.id, name: stored.name, email: stored.email, createdAt: stored.createdAt },
      mode: 'local-pbkdf2',
      syncedProgress: stored.progress ?? null,
      syncedProgressByLang: stored.progressByLang ?? null,
    },
  };
}

export async function changeAccountPassword(params: {
  email: string;
  currentPassword: string;
  newPassword: string;
  mode: AuthSecurityMode;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const err = validateAccountInputs({ email: params.email, password: params.newPassword });
  if (err) return { ok: false, error: err };

  if (params.mode === 'server-httponly') {
    const srv = await tryServerJson<{ ok?: boolean; error?: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: params.currentPassword, newPassword: params.newPassword }),
    });
    if (srv.available) {
      return srv.ok ? { ok: true } : { ok: false, error: srv.data?.error || 'Không đổi được mật khẩu.' };
    }
  }

  const vault = readLocalVault();
  const stored = vault[params.email.trim().toLowerCase()];
  if (!stored) return { ok: false, error: 'Không tìm thấy tài khoản trên máy.' };
  const computed = await derivePasswordHashHex(params.currentPassword, fromHex(stored.saltHex));
  if (!constantTimeEqual(fromHex(computed), fromHex(stored.hashHex))) {
    return { ok: false, error: 'Mật khẩu hiện tại chưa đúng.' };
  }
  const newSalt = new Uint8Array(16);
  crypto.getRandomValues(newSalt);
  stored.saltHex = toHex(newSalt);
  stored.hashHex = await derivePasswordHashHex(params.newPassword, newSalt);
  if(!writeLocalVault(vault))return {ok:false,error:'Không lưu được mật khẩu mới trên trình duyệt.'};
  return { ok: true };
}

export async function deleteAccount(mode: AuthSecurityMode, email: string | null): Promise<boolean> {
  if (mode === 'server-httponly') {
    const result=await tryServerJson('/api/auth/account',{method:'DELETE'});
    if(!result.ok)return false;
  }
  if (email) {
    const vault = readLocalVault();
    delete vault[email.trim().toLowerCase()];
    if(!writeLocalVault(vault))return false;
  }
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    return localStorage.getItem(ACTIVE_SESSION_KEY)===null;
  } catch {return false;}
}

export async function logoutAccount(mode:AuthSecurityMode='local-pbkdf2'): Promise<boolean> {
  if(mode==='server-httponly'){
    const result=await tryServerJson('/api/auth/logout',{method:'POST'});
    if(!result.ok)return false;
  }
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    return localStorage.getItem(ACTIVE_SESSION_KEY)===null;
  } catch {return false;}
}

let serverSyncTail:Promise<unknown>=Promise.resolve();
export async function syncProgressToAccount(
  _progress: ProgressSnapshot,
  mode: AuthSecurityMode,
  userEmail: string | null,
  userId?:string,
): Promise<boolean> {
  if (!userEmail || getActiveProgressProfileId()!=='default') return false;
  const cleanEmail = userEmail.trim().toLowerCase();
  const revision=getStorageOwnerRevision();
  if (mode === 'server-httponly') {
    if(!userId||getStorageOwner()!==accountStorageScope(mode,userId))return false;
    const pending=serverSyncTail.catch(()=>{}).then(async()=>{
      if(revision!==getStorageOwnerRevision()||getStorageOwner()!==accountStorageScope(mode,userId)||getActiveProgressProfileId()!=='default')return false;
      const allLangProgress=collectAllLanguagesProgress();
      const res=await tryServerJson('/api/progress',{method:'PUT',body:JSON.stringify({expectedUserId:userId,progressByLang:allLangProgress})});
      return res.ok&&revision===getStorageOwnerRevision();
    });
    serverSyncTail=pending;
    return pending;
  }
  try{
    const before=readStrictLocalVault(),u=Object.hasOwn(before.vault,cleanEmail)?before.vault[cleanEmail]:null;
    if(!u||typeof u.id!=='string'||typeof u.email!=='string'||u.email.toLowerCase()!==cleanEmail||(userId&&userId!==u.id))return false;
    const current=()=>revision===getStorageOwnerRevision()&&getStorageOwner()===accountStorageScope(mode,u.id)&&
      getActiveProgressProfileId()==='default'&&localStorage.getItem(ACTIVE_SESSION_KEY)===cleanEmail;
    if(!current())return false;
    // Never substitute caller/UI state for the durable primary keys, and never
    // use a tolerant loadProgress fallback as the authoritative backup.
    const captured=captureLocalProgress(current,u);if(!captured)return false;
    const nextVault={...before.vault,[cleanEmail]:{...u,progress:captured.progress.zh,progressByLang:captured.progress}};
    return writeCapturedLocalVault(before,nextVault,current,captured);
  }catch{return false;}
}

export function eraseLocalAuthVault(): void {
  try {
    localStorage.removeItem(VAULT_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // ignore
  }
}
