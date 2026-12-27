import {getStorageOwnerRevision,ownerStorageKey} from './storageOwner';
import {getActiveProgressProfileId,evaluateLessons,type ProgressSnapshot} from './worldStore';
import {getCorpusMeta,type CompiledCorpus,type LangId,type LockMode} from './types';
import {CORPUS_RELEASE_SHA256} from './corpusRevision';
import {resolveTopicPathwayRequest,type TopicPathwayRequest} from './topicPathway';
import {verifiedStudyAtoms,studyGate} from './lessonIntegrity';

// Navigation metadata only, never a completed lesson, mastery, XP or topic proof.
type Marker = TopicPathwayRequest & {schema:1; profileId:string;lang:LangId;corpusSHA:string};
const key=(profileId:string,lang:LangId)=>ownerStorageKey('moc-thu-topic-route-v1:'+encodeURIComponent(profileId)+':'+lang);
const current=(profileId:string,ownerRevision:number)=>getStorageOwnerRevision()===ownerRevision&&getActiveProgressProfileId()===profileId;
export function clearTopicRoute(profileId:string,lang:LangId,ownerRevision:number):void{
 if(getStorageOwnerRevision()!==ownerRevision)return;
 try{localStorage.removeItem(key(profileId,lang));}catch{/* route-only */}
}
function read(corpus:CompiledCorpus,profileId:string,lang:LangId,ownerRevision:number,lastId:string|null):Marker|null{
 if(!lastId||!current(profileId,ownerRevision)||getCorpusMeta(corpus).lang!==lang)return null;
 try{
  const m=JSON.parse(localStorage.getItem(key(profileId,lang))??'null');
  if(!m||m.schema!==1||m.profileId!==profileId||m.lang!==lang||m.corpusSHA!==CORPUS_RELEASE_SHA256[lang]||
    m.lessonId!==lastId||!['canonical-foundation','mixed-canonical-study'].includes(m.kind)||
    ![0,1,2,3,4].includes(m.tier)||typeof m.themeId!=='string'||!corpus.themes?.some(t=>t.id===m.themeId)||
    !corpus.lessons.some(l=>l.id===m.lessonId))return null;
  return {schema:1,profileId,lang,corpusSHA:m.corpusSHA,themeId:m.themeId,tier:m.tier,kind:m.kind,lessonId:m.lessonId};
 }catch{return null;}
}
export function rememberTopicRoute(corpus:CompiledCorpus,request:TopicPathwayRequest,progress:ProgressSnapshot,mode:LockMode,profileId:string,lang:LangId,ownerRevision:number):boolean{
 if(!current(profileId,ownerRevision)||getCorpusMeta(corpus).lang!==lang||!resolveTopicPathwayRequest(corpus,request,progress,mode))return false;
 const marker:Marker={schema:1,profileId,lang,corpusSHA:CORPUS_RELEASE_SHA256[lang],themeId:request.themeId,tier:request.tier,kind:request.kind,lessonId:request.lessonId};
 try{const raw=JSON.stringify(marker);localStorage.setItem(key(profileId,lang),raw);return localStorage.getItem(key(profileId,lang))===raw;}catch{return false;}
}
export function resolveTopicRouteResume(corpus:CompiledCorpus,progress:ProgressSnapshot,mode:LockMode,profileId:string,lang:LangId,ownerRevision:number,lastId:string|null){
 const marker=read(corpus,profileId,lang,ownerRevision,lastId);
 if(!marker)return null;
 const request:TopicPathwayRequest={themeId:marker.themeId,tier:marker.tier,kind:marker.kind,lessonId:marker.lessonId};
 const evaluated=evaluateLessons(corpus,progress,mode);
 const status=evaluated.statusByLesson.get(marker.lessonId);
 const lesson=resolveTopicPathwayRequest(corpus,request,progress,mode);
 if(lesson&&(status==='active'||status==='available'))return {kind:'lesson' as const,request};
 // Already completed or now blocked: no auto-navigation or credit. Return
 // to the topic UI so the user sees the freshly recomputed pathway.
 if((status==='verified'||status==='due')&&progress.completedLessonIds.includes(marker.lessonId))return {kind:'themes' as const,request};
 const last=corpus.lessons.find(l=>l.id===marker.lessonId);
 if(last&&studyGate(corpus,last,verifiedStudyAtoms(corpus,progress),evaluated.statusByLesson))return {kind:'themes' as const,request};
 return null;
}
