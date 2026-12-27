import { ownerStorageKey } from './storageOwner';
import type {CompiledCorpus, CompiledLesson, LangId, LockMode} from './types';
import {completeLesson,evaluateLessons,getActiveProgressProfileId,loadProgress,storageKeyForLang,type EvaluatedTreeState,type ProgressSnapshot} from './worldStore';
import {getCorpusMeta} from './types';
import {verifiedStudyAtoms,studyGate} from './lessonIntegrity';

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

/** Commit synchronously against actual durable progress; never signal UI completion if storage rejected it. */
export function completePersistedLesson(corpus:CompiledCorpus,lesson:CompiledLesson,mode:LockMode,profileId:string,lang:LangId){
 if(getActiveProgressProfileId()!==profileId||getCorpusMeta(corpus).lang!==lang)return {ok:false as const,reason:'Hồ sơ hoặc sách đang thay đổi. Hãy thử lại.'};
 try{
  const raw=localStorage.getItem(storageKeyForLang(lang,profileId));
  if(raw!==null){const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!Array.isArray(parsed.verifiedAtoms)||!Array.isArray(parsed.completedLessonIds))throw Error('invalid saved progress');}
 }catch{return {ok:false as const,reason:'Không đọc được tiến độ đã lưu. Dữ liệu cũ chưa bị thay đổi.'};}
 const before=loadProgress(lang),state=evaluateLessons(corpus,before,mode);
 const canonical=corpus.lessons.find(l=>l.id===lesson.id);
 if(!canonical)return {ok:false as const,reason:'Bài không thuộc sách hiện tại.'};
 const issue=studyGate(corpus,canonical,verifiedStudyAtoms(corpus,before),state.statusByLesson);
 if(issue)return {ok:false as const,reason:issue};
 const next=completeLesson(before,canonical,lang,corpus);
 if(next===before)return {ok:false as const,reason:'Bài chưa đủ điều kiện xác thực.'};
 try{
  // Compare the exact persisted byte string, not JS object key order after normalization.
  if(localStorage.getItem(storageKeyForLang(lang,profileId))!==JSON.stringify(next))throw Error('storage mismatch');
 }catch{return {ok:false as const,reason:'Không lưu được tiến độ trên thiết bị. Hãy kiểm tra bộ nhớ rồi thử lại.'};}
 return {ok:true as const,progress:loadProgress(lang),xp:next.xp-before.xp};
}
