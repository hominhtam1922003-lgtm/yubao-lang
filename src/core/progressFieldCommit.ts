import { capturedCompletionState } from './resumeStore';
import { getStorageOwnerRevision } from './storageOwner';
import { getCorpusMeta, type CompiledCorpus, type LangId, type LockMode } from './types';
import { buildRepairChoices, reviewEligibility, studyGate, verifiedStudyAtoms } from './lessonIntegrity';
import { normalizeTopicRecallProofs } from './topicPilot';
import { evaluateLessons, getActiveProgressProfileId, recordConfusionPair, storageKeyForLang, decodeProgressSnapshot, type ProgressSnapshot } from './worldStore';

export type CapturedProgress={key:string;raw:string|null;parsed:Partial<ProgressSnapshot>;snapshot:ProgressSnapshot};
export function captureScopedProgress(profileId:string,lang:LangId,current:()=>boolean):CapturedProgress|null{
 if(!current())return null;
 try{
  const key=storageKeyForLang(lang,profileId),raw=localStorage.getItem(key);
  const {parsed,snapshot}=capturedCompletionState(raw);
  return current()?{key,raw,parsed,snapshot}:null;
 }catch{return null;}
}

/** Field-only compare/write/readback. Never overwrite unrelated progress or
 * roll back a newer independent writer. LocalStorage offers no cross-tab CAS. */
export function commitScopedProgressField(c:CapturedProgress,next:ProgressSnapshot,field:'confusionPairs'|'topicRecallProofs',current:()=>boolean):
 {ok:true;progress:ProgressSnapshot}|{ok:false;uncertain:boolean}{
 let encoded:string|null=null,attempted=false;
 try{
  if(!current()||localStorage.getItem(c.key)!==c.raw)return {ok:false,uncertain:false};
  encoded=JSON.stringify(c.raw===null?next:{...c.parsed,[field]:next[field]});
  attempted=true;
  localStorage.setItem(c.key,encoded);
  if(!current()||localStorage.getItem(c.key)!==encoded)throw Error('storage mismatch');
  return {ok:true,progress:decodeProgressSnapshot(next)};
 }catch{
  let restored=true;
  if(attempted)try{
   const value=localStorage.getItem(c.key);
   if(value!==c.raw){
    if(value!==encoded)restored=false;
    else{if(c.raw===null)localStorage.removeItem(c.key);else localStorage.setItem(c.key,c.raw);if(localStorage.getItem(c.key)!==c.raw)restored=false;}
   }
  }catch{restored=false;}
  return {ok:false,uncertain:!restored};
 }
}

type ConfusionContext={profileId:string;lang:LangId;ownerRevision:number;isCurrent:()=>boolean;observed:ProgressSnapshot;lessonId?:string;mode:LockMode};
/** Optional telemetry: on a stale, erased, invalid or unavailable record, drop
 * the event. Never recreate erased progress or replace a snapshot from React. */
export function recordPersistedConfusion(corpus:CompiledCorpus,expectedId:string,wrongId:string,context:ConfusionContext){
 const current=()=>context.isCurrent()&&getStorageOwnerRevision()===context.ownerRevision&&getActiveProgressProfileId()===context.profileId&&getCorpusMeta(corpus).lang===context.lang;
 if(!current()||expectedId===wrongId||!Object.hasOwn(corpus.atoms,expectedId)||!Object.hasOwn(corpus.atoms,wrongId))return null;
 const captured=captureScopedProgress(context.profileId,context.lang,current);
 if(!captured||captured.raw===null)return null;
 const p=captured.snapshot,seen=context.observed;
 // At fresh zero history, a reset can be byte-identical. Optional confusion
 // telemetry has no verified session evidence to bind; safely drop it until
 // real study evidence exists, rather than resurrect a stale wrong answer.
 if(!verifiedStudyAtoms(corpus,seen).size)return null;
 const proofs=new Set(normalizeTopicRecallProofs(p.topicRecallProofs).map(q=>JSON.stringify([q.anchorKey,q.fingerprint])));
 // Reset/replace (or another scope) invalidates the old question intent. An
 // ordinary concurrently completed lesson only extends recorded evidence.
 if(p.xp<seen.xp||seen.completedLessonIds.some(id=>!p.completedLessonIds.includes(id))||
    seen.verifiedAtoms.some(id=>!p.verifiedAtoms.includes(id))||
    normalizeTopicRecallProofs(seen.topicRecallProofs).some(q=>!proofs.has(JSON.stringify([q.anchorKey,q.fingerprint]))))return null;
 if(context.lessonId){
  const lesson=corpus.lessons.find(l=>l.id===context.lessonId),known=verifiedStudyAtoms(corpus,p);
  if(!lesson||!lesson.w.includes(expectedId)||(!lesson.w.includes(wrongId)&&!known.has(wrongId))||
    studyGate(corpus,lesson,known,evaluateLessons(corpus,p,context.mode).statusByLesson))return null;
 }else{
  const eligible=reviewEligibility(corpus,p);
  if(!buildRepairChoices(corpus,p,expectedId,eligible).some(o=>!o.correct&&o.value===wrongId))return null;
 }
 const next=recordConfusionPair(p,expectedId,wrongId,context.lang,false);
 const count=next.confusionPairs?.[expectedId]?.[wrongId];
 if(next===p||!Number.isSafeInteger(count))return null;
 const result=commitScopedProgressField(captured,next,'confusionPairs',current);
 return result.ok?result.progress:null;
}
