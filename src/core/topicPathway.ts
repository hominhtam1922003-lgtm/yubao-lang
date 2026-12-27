/** Isolated read-only route planner. No storage, progress mutation, new anchors,
 * completion, audio, scoring or XP. All actionable links revalidate via app gates. */
import type {CompiledCorpus, CompiledLesson, LangId, LessonVisualStatus, LockMode, WorldTier} from './types';
import {evaluateLessons, type ProgressSnapshot} from './worldStore';
import {planThemeLessons, verifiedStudyAtoms, standardRecordedStudyAtoms, studyGate, studyOrder, atomStructuralIssue, exactComponents, lessonStructuralIssue, atomMatchesTheme, lessonMatchesTheme, missingLessonComponents, verifiedThemeReviewIds, type ThemePlan} from './lessonIntegrity';
import {planTopicTargets, topicTargetGate} from './topicTargetRuntime';
import {TOPIC_PILOT_ANCHORS, topicCorpusLanguage} from './topicPilot';
export type TopicPathwayTier = 0 | WorldTier;
interface PathwaySummary { matchingCount:0; taggedCount:number; mixedTaggedCount:number; actualReviewCount:number; countsAsTopicCompletion:false; countsAsTopicScore:false }
export type TopicPathwayPlan =
  | {kind:'delegate-existing-full-topic-plan'; matchingCount:number; starterLessonId:string|null; foundationLessonId:string|null; reviewOnly:boolean; unchangedFullTopicGate:true}
  | (PathwaySummary & {kind:'admitted-topic-learning'; nextKey:string; admittedReady:number; practiceOnly:true; label:string})
  | (PathwaySummary & {kind:'canonical-foundation'; lessonId:string; label:string; reason:string; missingCount:number; sourceAdmitted:boolean; mixedCanonical:boolean; completeTheme:false; candidateAdmissionPending?:true; ordinaryCanonicalOnly?:true})
  | (PathwaySummary & {kind:'mixed-canonical-study'; lessonId:string; label:string; candidateAdmissionPending:true; ordinaryCanonicalOnly:true; completeTheme:false})
  | (PathwaySummary & {kind:'verified-topic-review'|'source-review-hold'; label:string});
export interface TopicPathwayRequest {themeId:string; tier:TopicPathwayTier; kind:'canonical-foundation'|'mixed-canonical-study'; lessonId:string}
interface PathwayEvidence {known:ReadonlySet<string>; standard:ReadonlySet<string>; statuses:ReadonlyMap<string,LessonVisualStatus>; full:ThemePlan}
type FixedCandidate={lang:LangId;theme:string;id:string;lesson:string;v:string;p:string;parts:readonly string[]};
const FIXED_CANDIDATES:readonly FixedCandidate[]=Object.freeze([
 {lang:'th',theme:'travel',id:'ห้องน้ำ',lesson:'r1-t2-u3',v:'nhà vệ sinh, phòng tắm',p:'hông-náam',parts:['ห้อง','น้ำ']},
 {lang:'th',theme:'travel',id:'รถไฟ',lesson:'r1-t2-u3',v:'tàu hỏa',p:'rót-fai',parts:['รถ','ไฟ']},
 {lang:'ko',theme:'health',id:'병원',lesson:'r1-t2-u6',v:'bệnh viện',p:'byeongwon',parts:['병','원']}
]);
const same=(a:readonly string[],b:readonly string[])=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function buildMembership(c:CompiledCorpus){
 const found=new Map<string,CompiledLesson[]>();
 for(const l of c.lessons)for(const id of l.w){const v=found.get(id)??[];v.push(l);found.set(id,v)}
 return (id:string)=>{const v=found.get(id);return v?.length===1?v[0]:null};
}
function candidateExact(c:CompiledCorpus,theme:string,q:FixedCandidate,member:(id:string)=>CompiledLesson|null) {
 const a=c.atoms[q.id],l=member(q.id);
 return q.lang===topicCorpusLanguage(c)&&q.theme===theme&&l?.id===q.lesson&&a?.r===l.r&&a?.t===l.t&&a.v===q.v&&a.p===q.p&&same(a.parts??[],q.parts)&&atomMatchesTheme(c,q.id,theme)&&!a.senseReview&&!a.readingReview&&!atomStructuralIssue(c,q.id)?{a,l}:null;
}
// Visit ONLY missing exact target parts/prefix. Canonical foundation lessons
// are normal full lessons; their own sibling prerequisites are mandatory.
// No scan for arbitrary first unlocked lesson.
function findFoundation(c:CompiledCorpus,roots:readonly string[],known:ReadonlySet<string>,statuses:ReadonlyMap<string,LessonVisualStatus>,mode:LockMode,member:(id:string)=>CompiledLesson|null) {
 const needed=new Set<string>(),seen=new Set<string>(),blocked=new Set<string>();
 const visit=(id:string)=>{
  if(known.has(id)||seen.has(id))return;
  seen.add(id);const l=member(id);
  if(!l||atomStructuralIssue(c,id)||lessonStructuralIssue(c,l)){blocked.add(id);return;}
  needed.add(l.id);
  for(const k of missingLessonComponents(c,l,known))visit(k);
 };
 for(const id of roots)visit(id);
 const eligible=studyOrder(c,mode).find(l=>needed.has(l.id)&&l.w.some(id=>!known.has(id))&&!studyGate(c,l,known,statuses));
 return {lesson:eligible??null,blockedCount:blocked.size,neededCount:needed.size};
}
const foundationMetadata=(c:CompiledCorpus,theme:string,l:CompiledLesson,reason:string,missingCount:number,sourceAdmitted:boolean)=>({kind:'canonical-foundation',lessonId:l.id,
  completeTheme:false,mixedCanonical:!lessonMatchesTheme(c,l,theme),sourceAdmitted,missingCount,
  label:'Bài nền tảng trong sách gốc (có thể gồm mục ngoài chủ đề)',reason,
  countsAsTopicCompletion:false,countsAsTopicScore:false} as const);
// User-facing result contains counts/keys and lesson IDs only, never unlearned
// vocabulary text. All normal dialogue opening must re-run studyGate, then app's
// normal explicit navigation; this helper NEVER returns a virtual lesson.
export function planTopicPathway(c:CompiledCorpus,theme:string,tier:TopicPathwayTier,progress:ProgressSnapshot,mode:LockMode='ring-wave',current?:PathwayEvidence):TopicPathwayPlan{
 const known=current?.known??verifiedStudyAtoms(c,progress),standard=current?.standard??standardRecordedStudyAtoms(c,progress,known);
 const statuses=current?.statuses??evaluateLessons(c,progress,mode).statusByLesson;
 const full=current?.full??planThemeLessons(c,theme,known,statuses,mode,tier,standard);
 if(full.matchingLessons.length)return {kind:'delegate-existing-full-topic-plan',matchingCount:full.matchingLessons.length,starterLessonId:full.starterLesson?.id??null,foundationLessonId:full.foundationLesson?.id??null,reviewOnly:full.reviewOnly,unchangedFullTopicGate:true};
 const summary:PathwaySummary={matchingCount:0,taggedCount:full.matchCount,mixedTaggedCount:full.mixedTaggedCount,
  actualReviewCount:verifiedThemeReviewIds(c,theme,standard,tier).length,countsAsTopicCompletion:false,countsAsTopicScore:false};
 const admitted=planTopicTargets(c,theme,tier,progress);
 // Existing allowlist and exact runtime gate are the ONLY way to expose
 // a topic-specific learning action. Candidate diagnostic list cannot admit.
 if(admitted.nextKey){const g=topicTargetGate(c,admitted.nextKey,progress);if(!g.reason&&g.resolved)return {...summary,kind:'admitted-topic-learning',nextKey:admitted.nextKey,admittedReady:admitted.ready,practiceOnly:true,label:'Học và tự nhớ từ theo chủ đề (không tính bài chuẩn hoặc XP)'}}
 const member=buildMembership(c),lang=topicCorpusLanguage(c);
 const anchors=TOPIC_PILOT_ANCHORS.filter(a=>a.lang===lang&&a.themeId===theme&&(!tier||a.tier===tier));
 for(const a of anchors){const g=topicTargetGate(c,a.key,progress),r=g.resolved;
  if(!r||known.has(a.atomId)||progress.demotedAtoms.includes(a.atomId)||progress.provisionalAtoms.includes(a.atomId)||atomStructuralIssue(c,a.atomId))continue;
  const parts=exactComponents(c,a.atomId);if(!parts)continue;
  const roots=[...new Set([...parts,...a.prefix])].filter(id=>!known.has(id));
  // Only use the foundation if the gate's blocked reason is actual missing
  // components/prefix, not changed source or some unrelated condition.
  if(!roots.length||!g.reason?.startsWith('Cần xác thực'))continue;
  const f=findFoundation(c,roots,known,statuses,mode,member);
  if(f.lesson)return {...summary,...foundationMetadata(c,theme,f.lesson,'Thiếu cấu thành/mục đứng trước của mục chủ đề đã kiểm định.',roots.length,true)};
 }
 // Next safe route is an explicit canonical foundation/mixed lesson for
 // a narrow, source-reviewed meaning candidate whose anchor is NOT admitted.
 // No special assessment, no automatic opening, no claim that finishing this
 // canon makes a whole topic lesson. Candidate admission is separate review.
 for(const q of FIXED_CANDIDATES){if(tier&&tier!==2)continue;const hit=candidateExact(c,theme,q,member);if(!hit||known.has(q.id)||progress.demotedAtoms.includes(q.id)||progress.provisionalAtoms.includes(q.id))continue;
  const l=hit.l,rootGaps=q.parts.filter(id=>!known.has(id));
  if(rootGaps.length){
    const f=findFoundation(c,rootGaps,known,statuses,mode,member);
    if(f.lesson)return {...summary,...foundationMetadata(c,theme,f.lesson,'Mục chủ đề đang chờ duyệt đường học riêng; có thể học cấu thành trong bài chính.',rootGaps.length,false),candidateAdmissionPending:true,ordinaryCanonicalOnly:true};
    continue;
  }
  // To take the whole canonical lesson, all siblings' prerequisites MUST
  // pass. This is not an independent topic proof; may need extra roots.
  if(lessonStructuralIssue(c,l))continue;
  const fullGaps=missingLessonComponents(c,l,known);
  if(fullGaps.length){const f=findFoundation(c,fullGaps,known,statuses,mode,member);
    if(f.lesson)return {...summary,...foundationMetadata(c,theme,f.lesson,'Đã đủ cấu thành chính; bài hỗn hợp còn thiếu nền của mục cùng bài.',fullGaps.length,false),candidateAdmissionPending:true,ordinaryCanonicalOnly:true};continue;}
  if(!studyGate(c,l,known,statuses))return {...summary,kind:'mixed-canonical-study',lessonId:l.id,label:'Bài chính hỗn hợp – không phải bài riêng chủ đề',candidateAdmissionPending:true,ordinaryCanonicalOnly:true,completeTheme:false,countsAsTopicCompletion:false,countsAsTopicScore:false};
 }
 if(summary.actualReviewCount>0)return {...summary,kind:'verified-topic-review',label:'Ôn từ đã học trong chủ đề; không chấm hoàn thành bài mới'};
 return {...summary,kind:'source-review-hold',label:'Chưa có mục học riêng chủ đề được kiểm định. Không tự mở bài.'};
}

/** Revalidate an exact canonical request against fresh progress and the current book. */
export function resolveTopicPathwayRequest(corpus:CompiledCorpus, request:TopicPathwayRequest, progress:ProgressSnapshot, mode:LockMode):CompiledLesson|null {
 const plan=planTopicPathway(corpus,request.themeId,request.tier,progress,mode);
 if((plan.kind!=='canonical-foundation'&&plan.kind!=='mixed-canonical-study')||plan.kind!==request.kind||plan.lessonId!==request.lessonId)return null;
 const lesson=corpus.lessons.find(l=>l.id===plan.lessonId);
 return lesson&&!studyGate(corpus,lesson,verifiedStudyAtoms(corpus,progress),evaluateLessons(corpus,progress,mode).statusByLesson)?lesson:null;
}
