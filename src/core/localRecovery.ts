import { constantTimeEqual, derivePasswordHashHex, type AuthSessionState } from './authClient';
import { captureProgressBackup } from './backupImport';
import { accountStorageScope, getStorageOwner, getStorageOwnerRevision } from './storageOwner';
import { ALL_LANG_IDS, type LangId } from './types';
import { decodeProgressSnapshot, getActiveProgressProfileId, storageKeyForLang } from './worldStore';

// Local vault only. The recovery reader never enumerates localStorage, reads
// unscoped learning history, exports a credential field, or writes data.
const VAULT_KEY='moc-thu-auth-vault-v1', SESSION_KEY='moc-thu-auth-active-v1';
type Backup=NonNullable<ReturnType<typeof captureProgressBackup>>;
type RecoverySource={
  state:'missing'|'unreadable'|'available';
  xp:number|null;
  lessons:number|null;
  backup:Backup|null;
};
type RecoveryResult={ok:true;lang:LangId;ownerRevision:number;primary:RecoverySource;vault:RecoverySource}
  |{ok:false;reason:string};
const denied=():RecoveryResult=>({ok:false,reason:'Không xác minh được đúng tài khoản, mật khẩu hoặc dữ liệu trên trình duyệt này. Không thay đổi tiến độ.'});
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function hex(s:unknown,len:number):Uint8Array|null{
  if(typeof s!=='string'||s.length!==len*2||!/^[0-9a-f]+$/i.test(s))return null;
  return Uint8Array.from(s.match(/../g)!,h=>Number.parseInt(h,16));
}
export function localRecoveryContextCurrent(session:AuthSessionState,profileId:string,revision:number):boolean{
  if(session.mode!=='local-pbkdf2'||!session.user||profileId!=='default'||
      getActiveProgressProfileId()!=='default'||revision!==getStorageOwnerRevision())return false;
  try {
    return getStorageOwner()===accountStorageScope(session.mode,session.user.id)&&
      localStorage.getItem(SESSION_KEY)===session.user.email.trim().toLowerCase();
  }catch{return false;}
}
function describe(raw:string|null,lang:LangId,isCurrent:()=>boolean):RecoverySource{
  if(raw===null)return {state:'missing',xp:null,lessons:null,backup:null};
  const key=storageKeyForLang(lang,'default');
  // Reuse the established strict, field-allowlisted, credential-free backup
  // schema. Supply only the captured selected snapshot; never pass a vault or
  // profile metadata into the export pipeline.
  const backup=captureProgressBackup({profileId:'default',lang},'',isCurrent,decodeProgressSnapshot({}),{getItem:k=>k===key?raw:null});
  if(!backup)return {state:'unreadable',xp:null,lessons:null,backup:null};
  return {state:'available',xp:backup.progress.xp,lessons:backup.progress.completedLessonIds.length,backup};
}
/** Independently re-check the selected local account with its password. The
 * currently stored primary and its own account backup remain separate; a
 * present zero can be an intentional reset. Nothing is merged or written. */
export async function inspectLocalRecovery(session:AuthSessionState,profileId:string,lang:LangId,password:string,
  stillSelected:()=>boolean=()=>true):Promise<RecoveryResult>{
  const revision=getStorageOwnerRevision();
  const user=session.user;
  const current=()=>stillSelected()&&localRecoveryContextCurrent(session,profileId,revision);
  if(!user||!password||password.length>128||!ALL_LANG_IDS.includes(lang)||!current())return denied();
  try{
    const rawVault=localStorage.getItem(VAULT_KEY);
    if(rawVault===null)return denied();
    const vault:unknown=JSON.parse(rawVault),email=user.email.trim().toLowerCase();
    if(!obj(vault)||!Object.hasOwn(vault,email))return denied();
    const record=vault[email];
    if(!obj(record)||record.id!==user.id||typeof record.email!=='string'||record.email.trim().toLowerCase()!==email)return denied();
    const salt=hex(record.saltHex,16),stored=hex(record.hashHex,32);
    if(!salt||!stored)return denied();
    const computed=hex(await derivePasswordHashHex(password,salt),32);
    if(!computed||!constantTimeEqual(computed,stored)||!current()||localStorage.getItem(VAULT_KEY)!==rawVault)return denied();
    const key=storageKeyForLang(lang,'default');
    const primaryRaw=localStorage.getItem(key);
    let saved:unknown;
    if(obj(record.progressByLang)&&Object.hasOwn(record.progressByLang,lang))saved=record.progressByLang[lang];
    else if(lang==='zh'&&Object.hasOwn(record,'progress'))saved=record.progress;
    // Never fall back from another account, child, or the old shared keys.
    const vaultRaw=saved===undefined||saved===null?null:JSON.stringify(saved);
    const primary=describe(primaryRaw,lang,current),localVault=describe(vaultRaw,lang,current);
    if(!current()||localStorage.getItem(VAULT_KEY)!==rawVault||localStorage.getItem(key)!==primaryRaw||!current())return denied();
    return {ok:true,lang,ownerRevision:revision,primary,vault:localVault};
  }catch{return denied();}
}
