import { ownerStorageKey,getStorageOwnerRevision } from './storageOwner';
import type { CompiledCorpus, LangId } from './types';
import type { ProgressSnapshot } from './worldStore';
import { exactTypedRecall, getActiveProgressProfileId } from './worldStore';
import { captureScopedProgress, commitScopedProgressField } from './progressFieldCommit';
import { atomStructuralIssue, exactComponents, verifiedStudyAtoms } from './lessonIntegrity';
import { normalizeTopicRecallProofs, resolveTopicAnchor, topicCorpusLanguage, TOPIC_PILOT_ANCHORS, TOPIC_RECALL_VERSION, TOPIC_RECALL_PAUSE_MS, type ResolvedTopicAnchor, type TopicRecallProof } from './topicPilot';

/** Public planner output is metadata only, not a rendered list of unlearned words. */
export interface TopicTargetPlan {
  total:number; known:number; ready:number; pending:number;
  nextKey:string|null; reason:string|null;
}
type TargetGate = {resolved:ResolvedTopicAnchor; reason:null} | {resolved:ResolvedTopicAnchor|null;reason:string};
export function topicTargetGate(corpus:CompiledCorpus,key:string,progress:ProgressSnapshot):TargetGate {
  const r=resolveTopicAnchor(corpus,key);
  if(!r)return {resolved:null,reason:'Đơn vị chưa đủ bằng chứng chủ đề hoặc dữ liệu đã đổi.'};
  const {anchor,lesson}=r,id=anchor.atomId,known=verifiedStudyAtoms(corpus,progress);
  if(atomStructuralIssue(corpus,id))return {resolved:r,reason:'Cấu thành hoặc nghĩa đang chờ kiểm định.'};
  const parts=exactComponents(corpus,id);
  if(!parts)return {resolved:r,reason:'Chưa có căn cứ cấu thành.'};
  const earlier=(part:string)=>{const upstream=corpus.lessons.filter(l=>l.w.includes(part));return upstream.length===1&&corpus.lessons.indexOf(upstream[0])<corpus.lessons.indexOf(lesson);};
  if(parts.some(part=>!earlier(part)))return {resolved:r,reason:'Thứ tự gốc của cấu thành đang chờ xác minh.'};
  if(progress.demotedAtoms.includes(id)||progress.provisionalAtoms.includes(id))return {resolved:r,reason:'Cần học và xác thực lại mục này trong bài gốc trước.'};
  if(parts.some(part=>!known.has(part)))return {resolved:r,reason:`Cần xác thực ${new Set(parts.filter(x=>!known.has(x))).size} đơn vị cấu thành trực tiếp trước.`};
  if(anchor.prefix.some(part=>!known.has(part)))return {resolved:r,reason:`Cần xác thực ${anchor.prefix.filter(x=>!known.has(x)).length} mục đứng trước trong Bài #${lesson.tu} của sách gốc. Không đưa các mục ấy vào chủ đề này.`};
  if(known.has(id))return {resolved:r,reason:'Đơn vị này đã có bằng chứng học hợp lệ.'};
  return {resolved:r,reason:null};
}
export function planTopicTargets(corpus:CompiledCorpus,themeId:string,tier:number,progress:ProgressSnapshot):TopicTargetPlan {
  const known=verifiedStudyAtoms(corpus,progress),list=TOPIC_PILOT_ANCHORS.filter(a=>a.lang===topicCorpusLanguage(corpus)&&a.themeId===themeId&&(!tier||a.tier===tier));
  const ready:ResolvedTopicAnchor[]=[];let knownCount=0;let reason:string|null=null;
  for(const a of list){const g=topicTargetGate(corpus,a.key,progress);if(g.resolved&&known.has(a.atomId)){knownCount++;continue;}if(!g.reason&&g.resolved)ready.push(g.resolved);else reason??=g.reason;}
  ready.sort((a,b)=>corpus.lessons.indexOf(a.lesson)-corpus.lessons.indexOf(b.lesson));
  return {total:list.length,known:knownCount,ready:ready.length,pending:list.length-knownCount-ready.length,nextKey:ready[0]?.anchor.key??null,reason};
}

export interface TopicResumeMarker {anchorKey:string;themeId:string;fingerprint:string}
const markerKey=(profileId:string,lang:LangId)=>ownerStorageKey('moc-thu-topic-target-v1:'+encodeURIComponent(profileId)+':'+lang);
export function readTopicResume(profileId:string,lang:LangId):TopicResumeMarker|null{
  try {const raw=JSON.parse(localStorage.getItem(markerKey(profileId,lang))??'null');if(!raw||typeof raw!=='object'||typeof raw.fingerprint!=='string'||raw.fingerprint.length>2048)return null;
    const a=TOPIC_PILOT_ANCHORS.find(a=>a.key===raw.anchorKey&&a.themeId===raw.themeId&&a.lang===lang);return a?{anchorKey:a.key,themeId:a.themeId,fingerprint:raw.fingerprint}:null;
  }catch{return null;}
}
/** A runtime attempt must retain its own marker; an old reader still sees the
 * same anchor/theme/fingerprint fields and can explicitly resume with a new attempt. */
function rememberTopicResume(profileId:string,lang:LangId,r:ResolvedTopicAnchor):{key:string;value:string}|null{
 try{
  const key=markerKey(profileId,lang),random=globalThis.crypto.getRandomValues(new Uint8Array(16));
  const attemptId=Array.from(random,n=>n.toString(16).padStart(2,'0')).join('');
  const value=JSON.stringify({anchorKey:r.anchor.key,themeId:r.anchor.themeId,fingerprint:r.fingerprint,attemptId});
  localStorage.setItem(key,value);return localStorage.getItem(key)===value?{key,value}:null;
 }catch{return null;}
}
export function clearTopicResume(profileId:string,lang:LangId,expectedKey?:string){
 try{if(!expectedKey||readTopicResume(profileId,lang)?.anchorKey===expectedKey)localStorage.removeItem(markerKey(profileId,lang));}catch{/* history unchanged */}
}
export function validateTopicResume(corpus:CompiledCorpus,profileId:string,lang:LangId,progress:ProgressSnapshot){
  const marker=readTopicResume(profileId,lang);if(!marker)return null;const gate=topicTargetGate(corpus,marker.anchorKey,progress);
  const reason=gate.resolved?.fingerprint!==marker.fingerprint?'Phiên bản mục đã thay đổi; chọn lại đường học được kiểm định.':gate.reason;
  return {marker,reason};
}

type Phase='study'|'recall1'|'pause'|'recall2'|'done'|'blocked';
export interface TopicSessionHandle { readonly key:string }
interface TopicSession {context:{profileId:string;lang:LangId;ownerRevision:number};marker:{key:string;value:string};history:{xp:number;completedLessonIds:string[];verifiedAtoms:string[];proofKeys:string[]};resolved:ResolvedTopicAnchor;phase:Phase;readyAt:number;firstAt:number;message:string}
const sessions=new WeakMap<TopicSessionHandle,TopicSession>();
export { TOPIC_RECALL_PAUSE_MS } from "./topicPilot";
export interface TopicSessionView {phase:Phase;cue:string;target?:string;message:string;readyAt:number;progress?:ProgressSnapshot}
function snapshot(s:TopicSession):TopicSessionView {
 return {phase:s.phase,cue:s.resolved.anchor.cue,target:s.phase==='study'||s.phase==='done'?s.resolved.anchor.atomId:undefined,message:s.message,readyAt:s.readyAt};
}
function exactContext(corpus:CompiledCorpus,profileId:string,lang:LangId){
  return getActiveProgressProfileId()===profileId&&topicCorpusLanguage(corpus)===lang;
}
export function beginTopicTarget(corpus:CompiledCorpus,key:string,profileId:string,lang:LangId):{handle:TopicSessionHandle;view:TopicSessionView}|{reason:string}{
 const ownerRevision=getStorageOwnerRevision();
 const valid=()=>ownerRevision===getStorageOwnerRevision()&&exactContext(corpus,profileId,lang);
 if(!valid())return {reason:'Hồ sơ hoặc sách đã đổi.'};
 const captured=captureScopedProgress(profileId,lang,valid);if(!captured)return {reason:'Không đọc được tiến độ đã lưu.'};
 const g=topicTargetGate(corpus,key,captured.snapshot);if(g.reason||!g.resolved)return {reason:g.reason??'Chưa đủ điều kiện.'};
 const marker=valid()?rememberTopicResume(profileId,lang,g.resolved):null;
 if(!marker||!valid())return {reason:'Không lưu được vị trí học chủ đề; thử lại sau khi kiểm tra bộ nhớ.'};
 const handle=Object.freeze({key});const session:TopicSession={context:{profileId,lang,ownerRevision},marker,history:{xp:captured.snapshot.xp,completedLessonIds:[...captured.snapshot.completedLessonIds],verifiedAtoms:[...captured.snapshot.verifiedAtoms],proofKeys:proofKeys(captured.snapshot)},resolved:g.resolved,phase:'study',readyAt:0,firstAt:0,message:''};sessions.set(handle,session);
 return {handle,view:snapshot(session)};
}
export function cancelTopicTarget(handle:TopicSessionHandle){sessions.delete(handle);}
function current(corpus:CompiledCorpus,handle:TopicSessionHandle,profileId:string,lang:LangId):TopicSession|null{
 const s=sessions.get(handle);
 if(!s||s.context.ownerRevision!==getStorageOwnerRevision()||s.context.profileId!==profileId||s.context.lang!==lang||!exactContext(corpus,profileId,lang)||resolveTopicAnchor(corpus,handle.key)?.fingerprint!==s.resolved.fingerprint)return null;
 return s;
}
function proofKeys(p:ProgressSnapshot){return normalizeTopicRecallProofs(p.topicRecallProofs).map(q=>JSON.stringify([q.anchorKey,q.fingerprint]));}
function historyCurrent(s:TopicSession,p:ProgressSnapshot){
 const keys=new Set(proofKeys(p));
 return p.xp>=s.history.xp&&s.history.completedLessonIds.every(id=>p.completedLessonIds.includes(id))&&s.history.verifiedAtoms.every(id=>p.verifiedAtoms.includes(id))&&s.history.proofKeys.every(id=>keys.has(id));
}
function markerIntact(s:TopicSession){try{return localStorage.getItem(s.marker.key)===s.marker.value;}catch{return false;}}
function clearSessionMarker(s:TopicSession){try{if(markerIntact(s))localStorage.removeItem(s.marker.key);}catch{/* current history unchanged */}}
const blocked=():TopicSessionView=>({phase:'blocked',cue:'',message:'Phiên học không còn hợp lệ; chọn lại mục chủ đề.',readyAt:0});
function recheck(corpus:CompiledCorpus,h:TopicSessionHandle,s:TopicSession,lang:LangId):boolean {
 const captured=captureScopedProgress(s.context.profileId,lang,()=>current(corpus,h,s.context.profileId,lang)===s&&markerIntact(s));
 const g=captured&&historyCurrent(s,captured.snapshot)?topicTargetGate(corpus,s.resolved.anchor.key,captured.snapshot):null;
 if(!g||g.reason){s.phase='blocked';s.message=g?.reason??'Không đọc được tiến độ.';return false;}return true;
}
export function startTopicRecall(corpus:CompiledCorpus,h:TopicSessionHandle,profileId:string,lang:LangId):TopicSessionView{
 const s=current(corpus,h,profileId,lang);if(!s)return blocked();if(s.phase!=='study')return snapshot(s);if(!recheck(corpus,h,s,lang))return snapshot(s);
 s.phase='recall1';s.message='';return snapshot(s);
}
export function resumeTopicSecondRecall(corpus:CompiledCorpus,h:TopicSessionHandle,profileId:string,lang:LangId):TopicSessionView{
 const s=current(corpus,h,profileId,lang);if(!s)return blocked();if(s.phase!=='pause'||Date.now()<s.readyAt)return snapshot(s);if(!recheck(corpus,h,s,lang))return snapshot(s);
 s.phase='recall2';s.message='';return snapshot(s);
}
/** The only proof-writing path requires both correct typed responses through a live
 * opaque in-memory handle. No public API accepts caller-supplied completion booleans. */
export function answerTopicRecall(corpus:CompiledCorpus,h:TopicSessionHandle,profileId:string,lang:LangId,input:string):TopicSessionView {
  const s=current(corpus,h,profileId,lang);if(!s)return blocked();if(s.phase!=='recall1'&&s.phase!=='recall2')return snapshot(s);
  const valid=()=>current(corpus,h,profileId,lang)===s&&markerIntact(s);
  if(!valid()){s.phase='blocked';s.message='Vị trí học đã được xóa hoặc mở ở phiên khác. Hãy chọn lại mục chủ đề.';return snapshot(s);}
  const captured=captureScopedProgress(profileId,lang,valid);
  if(!captured){s.message='Không đọc được tiến độ. Thử lại.';return snapshot(s);}
  const p=captured.snapshot;
  if(!historyCurrent(s,p)){s.phase='blocked';s.message='Tiến độ đã được đặt lại hoặc thay đổi. Hãy chọn lại mục chủ đề.';return snapshot(s);}
  const r=s.resolved,existing=normalizeTopicRecallProofs(p.topicRecallProofs).some(q=>q.anchorKey===r.anchor.key&&q.fingerprint===r.fingerprint);
  if(existing&&verifiedStudyAtoms(corpus,p).has(r.anchor.atomId)){
    try{if(!valid()||localStorage.getItem(captured.key)!==captured.raw)throw Error('storage mismatch');}catch{s.message='Tiến độ đã thay đổi; thử lại.';return snapshot(s);}
    s.phase='done';clearSessionMarker(s);return {...snapshot(s),progress:p};
  }
  const g=topicTargetGate(corpus,h.key,p);if(g.reason||!g.resolved||g.resolved.fingerprint!==r.fingerprint){s.phase='blocked';s.message=g.reason??'Dữ liệu đã đổi.';return snapshot(s);}
  if(!input.trim())return snapshot(s);
  if(!exactTypedRecall(input,r.anchor.atomId)){s.phase='study';s.readyAt=0;s.firstAt=0;s.message='Chưa đúng. Xem lại từ, rồi làm lại cả hai lượt; chưa ghi xác thực.';return snapshot(s);}
  if(s.phase==='recall1'){s.phase='pause';s.firstAt=Date.now();s.readyAt=s.firstAt+TOPIC_RECALL_PAUSE_MS;s.message='Lượt 1 đúng. Nghỉ ngắn rồi tự nhớ lại, không hiện đáp án.';return snapshot(s);}
  const secondAt=Date.now();if(secondAt-s.firstAt<TOPIC_RECALL_PAUSE_MS){s.phase='pause';return snapshot(s);}
  const proof:TopicRecallProof={anchorKey:r.anchor.key,lang,themeId:r.anchor.themeId,atomId:r.anchor.atomId,lessonId:r.lesson.id,fingerprint:r.fingerprint,version:TOPIC_RECALL_VERSION,outcomes:[{round:1,typed:r.anchor.atomId,at:s.firstAt},{round:2,typed:r.anchor.atomId,at:secondAt}],completedAt:new Date(secondAt).toISOString()};
  const next:ProgressSnapshot={...p,topicRecallProofs:normalizeTopicRecallProofs([...normalizeTopicRecallProofs(p.topicRecallProofs),proof])};
  if(!next.topicRecallProofs?.some(q=>q.anchorKey===proof.anchorKey&&q.fingerprint===proof.fingerprint)){s.message="Chưa lưu được chứng cứ mới; lịch sử cũ vẫn giữ nguyên.";return snapshot(s);}
  const result=commitScopedProgressField(captured,next,'topicRecallProofs',valid);
  if(!result.ok){s.message=result.uncertain?'Không xác minh được khôi phục dữ liệu sau lỗi. Hãy mở lại sách và kiểm tra bản sao lưu.':'Chưa lưu được tiến độ; thử lại. Chưa ghi xác thực.';return snapshot(s);}
  s.phase='done';s.message='Đã xác thực chữ và nghĩa của một từ. Không tính bài chuẩn, XP hoặc lịch ôn.';clearSessionMarker(s);
  return {...snapshot(s),progress:result.progress};
}
