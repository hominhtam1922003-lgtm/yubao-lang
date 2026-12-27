import { ALL_LANG_IDS, type LangId } from './types';
import { accountStorageScope, getStorageOwner, getStorageOwnerRevision, isGuestStorageOwner, ownerStorageKey } from './storageOwner';
import { getActiveProgressProfileId, storageKeyForLang } from './worldStore';
import { getAgeGroupSpec, type FamilyProfileSlot, type LearnerProfile } from './profileStore';
import { placementGoalKey } from './placementPlan';
import type { AuthSessionState } from './authClient';

type StorageLike=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
type Change={key:string;before:string|null;after:string|null};
type Scope={kind:'family';slotId:string}|{kind:'all-local'};
type Context={scope:Scope;profile:LearnerProfile;family:readonly FamilyProfileSlot[];ownerRevision:number;auth:AuthSessionState};
type Outcome={ok:true;family:FamilyProfileSlot[];nextProfile:LearnerProfile|null}|{ok:false;reason:string};
const profileKey='linhthu-book-profile-v1',familyKey='moc-thu-family-profiles-v1';
const vaultKey='moc-thu-auth-vault-v1',sessionKey='moc-thu-auth-active-v1';
const safeId=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9._-]{1,100}$/.test(id);
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function sameMembers(a:readonly FamilyProfileSlot[],b:readonly FamilyProfileSlot[]){
 const flags=(x:readonly FamilyProfileSlot[])=>JSON.stringify(x.map(i=>[i.id,i.label]).sort((x,y)=>x[0].localeCompare(y[0])));
 return flags(a)===flags(b);
}
function checkedFamily(raw:string|null,expected:readonly FamilyProfileSlot[]):FamilyProfileSlot[]{
 if(raw===null){if(expected.length!==1||expected[0].id!=='default')throw Error('family missing');return [...expected];}
 const parsed:unknown=JSON.parse(raw);
 if(!Array.isArray(parsed)||parsed.length<1||parsed.length>6||!parsed.every(s=>record(s)&&safeId(s.id)&&typeof s.label==='string'&&Boolean(s.label.trim())&&['kid','teen','adult'].includes(String(s.ageGroup))))throw Error('family malformed');
 const rows=parsed as FamilyProfileSlot[];
 if(new Set(rows.map(s=>s.id)).size!==rows.length||!rows.some(s=>s.id==='default')||!sameMembers(rows,expected))throw Error('family changed');
 return rows;
}
function localContextCurrent(c:Context){
 return getStorageOwnerRevision()===c.ownerRevision&&getActiveProgressProfileId()===c.profile.profileId&&
  (c.auth.user?getStorageOwner()===accountStorageScope(c.auth.mode,c.auth.user.id):isGuestStorageOwner());
}
function markerKeys(id:string,lang:LangId){
 const context=encodeURIComponent(id)+':'+lang;
 return [
  storageKeyForLang(lang,id),
  ownerStorageKey('moc-thu-last-open-v1:'+context),
  ownerStorageKey('moc-thu-study-phonetics-v1:'+context),
  ownerStorageKey('moc-thu-topic-target-v1:'+context),
  ownerStorageKey('moc-thu-topic-route-v1:'+context),
  ownerStorageKey(placementGoalKey(id,lang)),
 ];
}
function draftPrefix(id:string,lang:LangId){return ownerStorageKey('moc-thu-study-draft-v1:'+encodeURIComponent(id)+':'+lang+':');}
function existingDraftKeys(storage:StorageLike,prefixes:readonly string[]){
 const keys:string[]=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&prefixes.some(p=>k.startsWith(p)))keys.push(k);}
 return [...new Set(keys)];
}
const write=(s:StorageLike,key:string,value:string|null)=>value===null?s.removeItem(key):s.setItem(key,value);

/** Local-only, synchronous storage transaction. Never clears the origin's storage,
 * never reads/publishes unrelated profile contents, and cannot promise cross-tab atomicity.
 * Restore only observed writes whose bytes still match this exact attempt. */
export function eraseScopedLearnerData(c:Context,isCurrent:()=>boolean,provided?:StorageLike):Outcome{
 const fail=(reason:string):Outcome=>({ok:false,reason});
 const current=()=>isCurrent()&&localContextCurrent(c);
 if(!current()||!safeId(c.profile.profileId)||!ALL_LANG_IDS.includes(c.profile.lang))return fail('Hồ sơ hoặc sách đang thay đổi. Chưa xóa dữ liệu; hãy mở lại cài đặt.');
 if(c.scope.kind==='all-local'&&c.auth.user&&c.auth.mode==='server-httponly')return fail('Chưa hỗ trợ xóa an toàn dữ liệu phiên máy chủ. Không xóa dữ liệu; hãy giữ bản sao lưu và dùng chức năng đăng xuất.');
 const planned:Change[]=[];const attempted:Change[]=[];let storage:StorageLike|undefined;
 let nextFamily:FamilyProfileSlot[]=[];let nextProfile:LearnerProfile|null=null;
 try{
  storage=provided??localStorage;
  const st=storage;
  const familyStorageKey=ownerStorageKey(familyKey), profileStorageKey=ownerStorageKey(profileKey);
  const rawFamily=st.getItem(familyStorageKey),rawProfile=st.getItem(profileStorageKey);
  const family=checkedFamily(rawFamily,c.family);
  if(!family.some(s=>s.id===c.profile.profileId))throw Error('active family missing');
  if(rawProfile!==null){
   const p:unknown=JSON.parse(rawProfile);
   if(!record(p))throw Error('active profile malformed');
   const storedActiveId=p.profileId||'default';
   if(!safeId(storedActiveId)||storedActiveId!==c.profile.profileId||storedActiveId!==getActiveProgressProfileId()||p.lang!==c.profile.lang)throw Error('active profile changed');
  }else if(c.profile.profileId!=='default')throw Error('active profile missing');
  const targetIds=c.scope.kind==='all-local'?family.map(s=>s.id):[c.scope.slotId];
  if(targetIds.some(id=>!safeId(id)||!family.some(s=>s.id===id))||(c.scope.kind==='family'&&c.scope.slotId==='default'))throw Error('target family invalid');
  const add=(key:string,after:string|null,before=st.getItem(key))=>{
   if(planned.some(w=>w.key===key))throw Error('ambiguous storage key');
   planned.push({key,before,after});
  };
  const prefixes=targetIds.flatMap(id=>ALL_LANG_IDS.map(lang=>draftPrefix(id,lang)));
  for(const id of targetIds)for(const lang of ALL_LANG_IDS)for(const key of markerKeys(id,lang))add(key,null);
  for(const key of existingDraftKeys(st,prefixes))add(key,null);
  if(c.scope.kind==='family'){
   const targetId=c.scope.slotId;
   nextFamily=family.filter(s=>s.id!==targetId);
   if(c.profile.profileId===targetId){
    const slot=nextFamily.find(s=>s.id==='default')!;
    const persisted=rawProfile===null?{}:JSON.parse(rawProfile) as Record<string,unknown>;
    for(const [k,v] of Object.entries(c.profile))if(Object.hasOwn(persisted,k)&&JSON.stringify(persisted[k])!==JSON.stringify(v))throw Error('active profile preferences changed');
    const audioRate=typeof slot.audioRate==='number'&&Number.isFinite(slot.audioRate)&&slot.audioRate>=.5&&slot.audioRate<=1.25?slot.audioRate:getAgeGroupSpec(slot.ageGroup).defaultRate;
    const last=st.getItem(ownerStorageKey('moc-thu-last-open-v1:default:'+c.profile.lang));
    nextProfile={...persisted,...c.profile,profileId:slot.id,name:slot.label,ageGroup:slot.ageGroup,audioRate,lastLessonId:last||null,resumeOnReload:false};
    // Match normal family switch preference persistence without an extra unchecked write.
    nextFamily=nextFamily.map(s=>s.id==='default'?{...s,audioRate}:s);
    add(profileStorageKey,JSON.stringify(nextProfile),rawProfile);
   }
   add(familyStorageKey,JSON.stringify(nextFamily),rawFamily);
  }else{
   add(profileStorageKey,null,rawProfile);add(familyStorageKey,null,rawFamily);
   if(c.auth.user){
    // The current owner's local vault row and session are LAST, not a separate
    // asynchronous delete that could strand progress. Other rows stay intact.
    const email=c.auth.user.email.trim().toLowerCase(),rawVault=st.getItem(vaultKey),rawSession=st.getItem(sessionKey);
    const vault:unknown=rawVault===null?null:JSON.parse(rawVault);
    if(c.auth.mode!=='local-pbkdf2'||rawSession!==email||!record(vault)||!Object.hasOwn(vault,email))throw Error('account changed');
    const user=vault[email];
    if(!record(user)||user.id!==c.auth.user.id||typeof user.email!=='string'||user.email.toLowerCase()!==email)throw Error('account identity changed');
    delete vault[email];
    add(vaultKey,JSON.stringify(vault),rawVault);add(sessionKey,null,rawSession);
   }
  }
  if(!current())throw Error('context changed');
  for(const w of planned)if(st.getItem(w.key)!==w.before)throw Error('snapshot changed');
  for(const w of planned){
   if(!current()||st.getItem(w.key)!==w.before)throw Error('concurrent change');
   if(w.before===w.after)continue;
   // Record the attempt BEFORE mutation: even a mutating setter/remover can throw.
   attempted.push(w);
   write(st,w.key,w.after);
   if(st.getItem(w.key)!==w.after)throw Error('write not persisted');
  }
  if(!current()||planned.some(w=>st.getItem(w.key)!==w.after)||existingDraftKeys(st,prefixes).length)throw Error('final verification failed');
  return {ok:true,family:nextFamily,nextProfile};
 }catch{
  let restored=true;
  if(storage)for(const w of [...attempted].reverse()){
   try{
    const v=storage.getItem(w.key);
    if(v===w.before)continue;
    if(v!==w.after){restored=false;continue;}
    write(storage,w.key,w.before);
    if(storage.getItem(w.key)!==w.before)restored=false;
   }catch{restored=false;}
  }
  return fail(restored?'Không thể xóa dữ liệu an toàn. Các thay đổi của lượt này chưa được ghi nhận; hãy kiểm tra bộ nhớ và thử lại.':'Không xác minh được việc khôi phục dữ liệu sau lỗi. Hãy giữ bản sao lưu và không thử xóa tiếp trước khi kiểm tra dữ liệu.');
 }
}
