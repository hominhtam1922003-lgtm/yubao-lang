import { ownerStorageKey, getStorageOwnerRevision } from './storageOwner';
import type {CompiledCorpus, CompiledLesson, LangId, LockMode} from './types';
import {completeLesson,decodeProgressSnapshot,migrateCapturedCompletionProgress,evaluateLessons,getActiveProgressProfileId,loadProgress,storageKeyForLang,reviewAtomFsrs,type ReviewGrade,type EvaluatedTreeState,type ProgressSnapshot} from './worldStore';
import {getCorpusMeta} from './types';
import {verifiedStudyAtoms,studyGate,reviewEligibility} from './lessonIntegrity';

const prefix='moc-thu-last-open-v1:';
const key=(profileId:string,lang:LangId)=>ownerStorageKey(prefix+encodeURIComponent(profileId||'default')+':'+lang);
export function readLastOpenLesson(profileId:string,lang:LangId):string|null{
 try{return localStorage.getItem(key(profileId,lang))||null;}catch{return null;}
}
export function rememberLastOpenLesson(profileId:string,lang:LangId,id:string):void{
 try{if(id)localStorage.setItem(key(profileId,lang),id);}catch{/* no storage */}
}
export function clearLastOpenLesson(profileId:string,lang:LangId):void{
 try{localStorage.removeItem(key(profileId,lang));}catch{/* no storage */}
}

/** A last-open marker is navigation only, never evidence of mastery. */
export function resolveLastOpenLesson(corpus:CompiledCorpus,progress:ProgressSnapshot,evaluated:EvaluatedTreeState,id:string|null){
 const last=id?corpus.lessons.find(l=>l.id===id)??null:null;
 if(!last)return {lesson:null,blocked:null};
 const status=evaluated.statusByLesson.get(last.id),issue=studyGate(corpus,last,verifiedStudyAtoms(corpus,progress),evaluated.statusByLesson);
 // A completed/reviewed lesson does not replace the next newly unlocked lesson.
 if(!issue && (status==='active'||status==='available'))return {lesson:last,blocked:null};
 if(issue && (status==='locked'||status==='upcoming'))return {lesson:null,blocked:last};
 return {lesson:null,blocked:null};
}

/** Validate the captured object before decoding: the normal loadProgress
 * recovery fallback is deliberately unsuitable for destructive overwrites. */
export function capturedCompletionState(raw:string|null):{parsed:Partial<ProgressSnapshot>;snapshot:ProgressSnapshot}{
 const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const list=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string'&&x.length>0);
 const integer=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
 const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v));
 if(raw===null)return {parsed:{},snapshot:decodeProgressSnapshot({})};
 const value:unknown=JSON.parse(raw);
 if(!obj(value)||!list(value.verifiedAtoms)||!list(value.completedLessonIds)||!integer(value.xp))throw Error('invalid progress');
 for(const field of ['provisionalAtoms','demotedAtoms','bookmarkedAtoms','reassessedSenseKeys','activeDates','todayCompletedIds'])if(value[field]!==undefined&&!list(value[field]))throw Error('invalid progress list');
 if(value.todayDate!==undefined&&typeof value.todayDate!=='string'||value.todayLessons!==undefined&&!integer(value.todayLessons)||
    value.blitzRings!==undefined&&(!Array.isArray(value.blitzRings)||!value.blitzRings.every(integer)))throw Error('invalid historical progress');
 for(const field of ['fsrsDueByAtom','fsrsCardsByAtom','confusionPairs'])if(value[field]!==undefined&&!obj(value[field]))throw Error('invalid progress map');
 if(value.fsrsDueByAtom&&Object.values(value.fsrsDueByAtom).some(v=>!date(v)))throw Error('invalid due');
 if(value.fsrsCardsByAtom&&Object.values(value.fsrsCardsByAtom).some(v=>!obj(v)||!date(v.due)||!number(v.stability)||!number(v.difficulty)||
  !number(v.elapsed_days)||!number(v.scheduled_days)||!integer(v.reps)||!integer(v.lapses)||!integer(v.state)||Number(v.state)>3||
  (v.learning_steps!==undefined&&!integer(v.learning_steps))||(v.last_review!==undefined&&!date(v.last_review))))throw Error('invalid card');
 if(value.confusionPairs&&Object.values(value.confusionPairs).some(v=>!obj(v)||Object.values(v).some(n=>!integer(n))))throw Error('invalid confusion pairs');
 const parsed=value as Partial<ProgressSnapshot>;
 const snapshot=decodeProgressSnapshot(parsed);
 if(value.topicRecallProofs!==undefined&&(!Array.isArray(value.topicRecallProofs)||snapshot.topicRecallProofs?.length!==value.topicRecallProofs.length))throw Error('invalid topic proof');
 return {parsed,snapshot};
}

/** Commit from one captured exact raw snapshot, never a second fallback read.
 * LocalStorage has no cross-tab CAS; compare immediately before/after writes,
 * conditionally roll back only our exact attempted bytes on failure. */
export function completePersistedLesson(corpus:CompiledCorpus,lesson:CompiledLesson,mode:LockMode,profileId:string,lang:LangId,
 context:{ownerRevision:number;isCurrent:()=>boolean}={ownerRevision:getStorageOwnerRevision(),isCurrent:()=>true}){
 const current=()=>context.isCurrent()&&getStorageOwnerRevision()===context.ownerRevision&&getActiveProgressProfileId()===profileId&&getCorpusMeta(corpus).lang===lang;
 const failed=(reason:string)=>({ok:false as const,reason});
 if(!current())return failed('Hồ sơ hoặc sách đang thay đổi. Hãy thử lại.');
 const canonical=corpus.lessons.find(l=>l.id===lesson.id);
 if(!canonical||canonical.r!==lesson.r||canonical.t!==lesson.t||canonical.w.length!==lesson.w.length||canonical.w.some((id,i)=>id!==lesson.w[i]))return failed('Bài không thuộc sách hiện tại.');
 const key=storageKeyForLang(lang,profileId);
 let raw:string|null=null,encoded:string|null=null,attempted=false;
 try{
  raw=localStorage.getItem(key);
  const {parsed,snapshot}=capturedCompletionState(raw);
  const before=migrateCapturedCompletionProgress(snapshot,lang),state=evaluateLessons(corpus,before,mode);
  const issue=studyGate(corpus,canonical,verifiedStudyAtoms(corpus,before),state.statusByLesson);
  if(issue)return failed(issue);
  const next=completeLesson(before,canonical,lang,corpus,false);
  if(next===before||!Number.isSafeInteger(next.xp))return failed('Bài chưa đủ điều kiện xác thực.');
  if(!current()||localStorage.getItem(key)!==raw)return failed('Tiến độ hoặc hồ sơ đã thay đổi. Hãy thử lại.');
  // Preserve extension fields in old backups, not merely the currently known schema.
  encoded=JSON.stringify({...parsed,...next});
  attempted=true;
  localStorage.setItem(key,encoded);
  if(!current()||localStorage.getItem(key)!==encoded)throw Error('storage mismatch');
  return {ok:true as const,progress:decodeProgressSnapshot(next),xp:next.xp-before.xp};
 }catch{
  let restored=true;
  if(attempted)try{
   const value=localStorage.getItem(key);
   if(value!==raw){
    if(value!==encoded)restored=false;
    else{if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)restored=false;}
   }
  }catch{restored=false;}
  return failed(restored?'Không đọc hoặc lưu được tiến độ trên thiết bị. Tiến độ đã lưu chưa thay đổi; hãy kiểm tra bộ nhớ rồi thử lại.':'Không xác minh được khôi phục dữ liệu sau lỗi. Hãy mở lại sách và kiểm tra bản sao lưu.');
 }
}

/** Grade a real due review using fresh durable state and the exact current owner/profile/book.
 * No optimistic XP or pass advance when storage rejects or silently ignores the write.
 * LocalStorage has no cross-tab transaction API; compare immediately before/after the
 * synchronous write and fail closed if the observed value or scope changes. */
export function reviewPersistedGrade(corpus:CompiledCorpus,atomId:string,grade:ReviewGrade,ownerRevision:number,profileId:string,lang:LangId,now=new Date()){
 const contextCurrent=()=>getStorageOwnerRevision()===ownerRevision&&getActiveProgressProfileId()===profileId&&getCorpusMeta(corpus).lang===lang;
 const failed=(reason:string)=>({ok:false as const,reason});
 if(!contextCurrent())return failed('Hồ sơ hoặc sách đang thay đổi. Hãy thử lại.');
 const storageKey=storageKeyForLang(lang,profileId);
 let raw:string|null;
 try{
  raw=localStorage.getItem(storageKey);
  if(raw!==null){const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!Array.isArray(parsed.verifiedAtoms)||!Array.isArray(parsed.completedLessonIds))throw Error('invalid saved progress');}
 }catch{return failed('Không đọc được tiến độ đã lưu. Dữ liệu cũ chưa bị thay đổi.');}
 const before=loadProgress(lang);
 try{if(!contextCurrent()||localStorage.getItem(storageKey)!==raw)return failed('Tiến độ hoặc hồ sơ đã thay đổi. Hãy mở lại lượt ôn.');}
 catch{return failed('Không đọc được tiến độ đã lưu. Hãy thử lại.');}
 if(!reviewEligibility(corpus,before).known.has(atomId))return failed('Mục này không còn đủ điều kiện ôn theo tiến độ đã lưu.');
 let result:ReturnType<typeof reviewAtomFsrs>;
 try{result=reviewAtomFsrs(before,atomId,grade,lang,now,corpus,false);}
 catch{return failed('Không thể tính lịch ôn từ dữ liệu đã lưu. Dữ liệu cũ chưa bị thay đổi; hãy thử lại.');}
 if(result.next===before)return {ok:true as const,changed:false,progress:before,intervalLabelVi:result.intervalLabelVi};
 try{
  if(!contextCurrent()||localStorage.getItem(storageKey)!==raw)return failed('Tiến độ hoặc hồ sơ đã thay đổi. Hãy mở lại lượt ôn.');
  const encoded=JSON.stringify(result.next);
  localStorage.setItem(storageKey,encoded);
  if(!contextCurrent()||localStorage.getItem(storageKey)!==encoded)throw Error('storage mismatch');
 }catch{return failed('Không lưu được lịch ôn trên thiết bị. Hãy kiểm tra bộ nhớ rồi thử lại; lượt ôn này chưa được ghi nhận.');}
 return {ok:true as const,changed:true,progress:result.next,intervalLabelVi:result.intervalLabelVi};
}
