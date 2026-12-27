import type { CompiledCorpus, CompiledLesson, LangId, LessonVisualStatus, WorldRing } from './types';
import { verifiedStudyAtoms, standardRecordedStudyAtoms, exactComponents, lessonStructuralIssue, lessonPrerequisiteIssue, studyOrder, type StudyEvidence } from './lessonIntegrity';
import { safeExamMeaningLabel } from './examEngine';

export type PlacementGoal = 'beginner' | 'intermediate' | 'advanced';
export const PLACEMENT_GOALS = ['beginner','intermediate','advanced'] as const;
export function placementGoalKey(profileId:string,lang:LangId):string {
  if (!profileId) throw new Error('Placement requires an explicit profile');
  return `moc-thu-placement-goal-v1:${encodeURIComponent(profileId)}:${lang}`;
}
/** Internal rank bands only: not CEFR/HSK/JLPT accreditation. */
export function placementRingBand(corpus:CompiledCorpus,goal:PlacementGoal):WorldRing[] {
  const rings=[...new Set(corpus.lessons.map(l=>l.r))].sort((a,b)=>a-b);
  if(rings.length!==4&&rings.length!==7)return [];
  const bands=rings.length===7?[rings.slice(0,2),rings.slice(2,5),rings.slice(5)]:[rings.slice(0,1),rings.slice(1,3),rings.slice(3)];
  return bands[PLACEMENT_GOALS.indexOf(goal)]??[];
}
const normalized=(s:string)=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
export type PlacementProbe={id:string;lessonId:string;ring:WorldRing;prompt:string;target:string};
export type PlacementPlan={rings:WorldRing[];available:number;blocked:number;prerequisiteBlocked:number;reviewBlocked:number;otherBlocked:number;choices:CompiledLesson[];recommended:CompiledLesson|null;foundation:CompiledLesson|null;challenge:CompiledLesson|null;probes:PlacementProbe[]};
/** Pure planning: no progress writes, no invented lesson, no opening a blocked target. */
export function planPlacement(corpus:CompiledCorpus,progress:StudyEvidence,goal:PlacementGoal,limit=18,statuses?:ReadonlyMap<string,LessonVisualStatus>):PlacementPlan {
  const rings=placementRingBand(corpus,goal),band=new Set(rings),known=verifiedStudyAtoms(corpus,progress),standard=standardRecordedStudyAtoms(corpus,progress,known);
  const demoted=new Set(progress.demotedAtoms),provisional=new Set(progress.provisionalAtoms??[]),memo=new Map<string,string|null>();
  const ordered=studyOrder(corpus,'ring-wave');
  const byAtom=new Map<string,CompiledLesson>();for(const l of ordered)for(const id of l.w)byAtom.set(id,l);
  const unfinished=(l:CompiledLesson)=>l.w.some(id=>!standard.has(id));
  const safe=(l:CompiledLesson)=>!lessonPrerequisiteIssue(corpus,l,known,memo)&&
    (!statuses||['active','available','verified','due'].includes(statuses.get(l.id)??'locked'));
  // Ordinary study may address corrected or demoted material; diagnostic/challenge never does.
  const strict=(l:CompiledLesson)=>safe(l)&&l.w.every(id=>{const a=corpus.atoms[id];return !!a&&!a.senseReview&&!a.readingReview&&!demoted.has(id)&&!provisional.has(id);});
  const candidates=ordered.filter(l=>band.has(l.r)&&unfinished(l));
  const available=candidates.filter(safe),blocked=candidates.filter(l=>!safe(l));
  const reviewBlocked=blocked.filter(l=>!!lessonStructuralIssue(corpus,l,memo)).length;
  const prerequisiteBlocked=blocked.filter(l=>!lessonStructuralIssue(corpus,l,memo)&&!!lessonPrerequisiteIssue(corpus,l,known,memo)).length;
  const otherBlocked=blocked.length-reviewBlocked-prerequisiteBlocked;
  const choices:CompiledLesson[]=[];
  for(const ring of rings){const first=available.find(l=>l.r===ring);if(first&&choices.length<3)choices.push(first);}
  for(const l of available)if(choices.length<3&&!choices.some(x=>x.id===l.id))choices.push(l);
  const needed=new Set<string>(),visited=new Set<string>();
  const visit=(id:string)=>{if(known.has(id)||visited.has(id))return;visited.add(id);const l=byAtom.get(id);if(!l||lessonStructuralIssue(corpus,l,memo))return;needed.add(l.id);for(const member of l.w)for(const part of exactComponents(corpus,member)??[])visit(part);};
  // Only the first structurally valid blocked target's actual dependency closure.
  const target=blocked.find(l=>!lessonStructuralIssue(corpus,l,memo));
  if(target)for(const id of target.w)for(const part of exactComponents(corpus,id)??[])visit(part);
  const foundation=ordered.find(l=>needed.has(l.id)&&unfinished(l)&&safe(l))??null;
  const recommended=available[0]??foundation;
  const challenge=(foundation&&strict(foundation)?foundation:available.find(strict))??null;
  // Conservative diagnostic: exact unique authored gloss, no visible answer or untaught explicit foreign annotation, no options/audio/examples.
  // The same meaning guard as the mock exam uses actual known text evidence; this never grants mastery to its target.
  // Sample only currently structurally eligible lessons; even advanced diagnostic cannot show a compound with missing prerequisites.
  const meanings=new Map<string,number>();for(const a of Object.values(corpus.atoms)){if(typeof a.v==='string'){const k=normalized(a.v).toLowerCase();meanings.set(k,(meanings.get(k)??0)+1);}}
  const buckets=new Map<WorldRing,PlacementProbe[]>();
  for(const l of ordered){if(!band.has(l.r)||!strict(l))continue;for(const id of l.w){const a=corpus.atoms[id],prompt=normalized(a.v??'');if(!prompt||!safeExamMeaningLabel(corpus,id,known)||meanings.get(prompt.toLowerCase())!==1)continue;const bucket=buckets.get(l.r)??[];bucket.push({id:`${corpus.lang??'zh'}:${l.id}:${id}`,lessonId:l.id,ring:l.r,prompt,target:id});buckets.set(l.r,bucket);}}
  // Distributed deterministic sample within each rank, then round-robin ranks.
  const cap=Math.min(24,Math.max(0,Math.floor(Number.isFinite(limit)?limit:18))),probes:PlacementProbe[]=[];
  for(const r of rings){const b=buckets.get(r)??[];const count=Math.min(b.length,Math.ceil(cap/Math.max(1,rings.length)));buckets.set(r,Array.from({length:count},(_,i)=>b[Math.floor((i+0.5)*b.length/count)]));}
  for(let i=0;probes.length<cap;i++){let added=false;for(const r of rings){const q=buckets.get(r)?.[i];if(q&&probes.length<cap){probes.push(q);added=true;}}if(!added)break;}
  return {rings,available:available.length,blocked:blocked.length,prerequisiteBlocked,reviewBlocked,otherBlocked,choices,recommended,foundation,challenge,probes};
}
/** A mismatch can be another valid synonym. Diagnostic is never an assessment grant. */
export function classifyPlacementResponse(probe:PlacementProbe,input:string):'skipped'|'exact-match'|'different-response' {
  const response=normalized(input);return !response?'skipped':response===normalized(probe.target)?'exact-match':'different-response';
}
