import { getStorageOwnerRevision } from './storageOwner';
import { getCorpusMeta, type CompiledCorpus, type LangId } from './types';
import { buildRepairChoices, reviewEligibility } from './lessonIntegrity';
import { decodeProgressSnapshot, getActiveProgressProfileId, restoreDemotedFromRepair, storageKeyForLang, toggleBookmarkAtom, type ProgressSnapshot } from './worldStore';

type Mutation = { kind:'bookmark'; atomId:string } | { kind:'repair'; atomId:string; pickedId:string };
type Outcome = {ok:true; changed:boolean; progress:ProgressSnapshot; saved?:boolean} | {ok:false;reason:string};
type Context={ownerRevision:number;profileId:string;lang:LangId;isCurrent:()=>boolean};
const list=(value:unknown):value is string[]=>Array.isArray(value)&&value.every(v=>typeof v==='string'&&v.length>0);

/** Commit only the intended bookmark/demotion field against captured durable bytes.
 * No optimistic UI or vault sync, no extra mastery / XP, no read-side migration.
 * LocalStorage cannot provide cross-tab CAS; rollback only our observed write. */
export function mutatePersistedProgress(corpus:CompiledCorpus,mutation:Mutation,context:Context):Outcome {
 const current=()=>context.isCurrent()&&getStorageOwnerRevision()===context.ownerRevision&&getActiveProgressProfileId()===context.profileId&&getCorpusMeta(corpus).lang===context.lang;
 const failed=(reason:string):Outcome=>({ok:false,reason});
 if(!current()||!Object.hasOwn(corpus.atoms,mutation.atomId))return failed('Hồ sơ, sách hoặc từ đang thay đổi. Hãy thử lại.');
 const key=storageKeyForLang(context.lang,context.profileId);
 let raw:string|null=null,encoded:string|null=null,attempted=false;
 try{
  raw=localStorage.getItem(key);
  let parsed:Partial<ProgressSnapshot>={};
  if(raw!==null){
   const value:unknown=JSON.parse(raw);
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid progress');
   parsed=value as Partial<ProgressSnapshot>;
   if(!list(parsed.verifiedAtoms)||!list(parsed.completedLessonIds)||
     (parsed.bookmarkedAtoms!==undefined&&!list(parsed.bookmarkedAtoms))||
     (parsed.demotedAtoms!==undefined&&!list(parsed.demotedAtoms))||
     typeof parsed.xp!=='number'||!Number.isSafeInteger(parsed.xp)||parsed.xp<0)throw Error('invalid progress');
  }
  const before=decodeProgressSnapshot(parsed);
  let next:ProgressSnapshot,saved:boolean|undefined,field:'bookmarkedAtoms'|'demotedAtoms';
  if(mutation.kind==='bookmark'){
   const result=toggleBookmarkAtom(before,mutation.atomId,context.lang,false);
   next=result.next;saved=result.saved;field='bookmarkedAtoms';
  }else{
   const eligible=reviewEligibility(corpus,before);
   if(mutation.pickedId!==mutation.atomId||!buildRepairChoices(corpus,before,mutation.atomId,eligible).some(o=>o.correct&&o.value===mutation.pickedId))
    return failed('Từ này không còn đủ điều kiện chữa lỗi theo tiến độ đã lưu.');
   // A previously known word is legitimate practice, not a write/reward.
   if(eligible.known.has(mutation.atomId)){
    if(!current()||localStorage.getItem(key)!==raw)return failed('Tiến độ hoặc hồ sơ đã thay đổi. Hãy thử lại.');
    return {ok:true,changed:false,progress:before};
   }
   next=restoreDemotedFromRepair(before,corpus,mutation.atomId,mutation.pickedId,context.lang,false);
   if(next===before)return failed('Từ này không còn đủ điều kiện phục hồi xác thực trước đây.');
   field='demotedAtoms';
  }
  if(!current()||localStorage.getItem(key)!==raw)return failed('Tiến độ hoặc hồ sơ đã thay đổi. Hãy thử lại.');
  // Preserve every unrelated persisted field, including older/unknown schema fields.
  encoded=JSON.stringify(raw===null?next:{...parsed,[field]:next[field]});
  attempted=true;
  localStorage.setItem(key,encoded);
  if(!current()||localStorage.getItem(key)!==encoded)throw Error('storage mismatch');
  return {ok:true,changed:true,progress:next,saved};
 }catch{
  let restored=true;
  if(attempted)try{
   const value=localStorage.getItem(key);
   if(value!==raw){
    if(value!==encoded)restored=false;
    else{if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)restored=false;}
   }
  }catch{restored=false;}
  return failed(restored?'Không lưu được thay đổi. Tiến độ đã lưu chưa thay đổi; hãy kiểm tra bộ nhớ rồi thử lại.':'Không xác minh được khôi phục dữ liệu sau lỗi. Hãy mở lại sách và kiểm tra bản sao lưu.');
 }
}
