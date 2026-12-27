import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {build} from 'esbuild';
const b=await build({stdin:{contents:"export * from './src/core/placementPlan.ts'; export * from './src/core/lessonIntegrity.ts'; export {safeExamMeaningLabel} from './src/core/examEngine.ts'; export {evaluateLessons,loadProgress,completeLesson,buildZeroLeakQuiz} from './src/core/worldStore.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {planPlacement,placementGoalKey,placementRingBand,classifyPlacementResponse,lessonPrerequisiteIssue,exactComponents,studyGate,evaluateLessons,verifiedStudyAtoms,safeExamMeaningLabel,loadProgress,completeLesson,buildZeroLeakQuiz}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const fresh={verifiedAtoms:[],demotedAtoms:[],provisionalAtoms:[],completedLessonIds:[]};
const fullFresh={...fresh,blitzRings:[],bookmarkedAtoms:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp:0,activeDates:[],todayDate:'2026-12-27',todayLessons:0,todayCompletedIds:[]};
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
for(const lang of langs)test(`${lang}: high goal does not bypass graph; safe text probes and isolated plan`,()=>{
 const c=JSON.parse(fs.readFileSync(`public/data/${lang}-world-compiled.json`,'utf8')),before=JSON.stringify(fresh);
 const evalState=evaluateLessons(c,fullFresh,'ring-wave');const p=planPlacement(c,fullFresh,'advanced',18,evalState.statusByLesson);assert.ok(p.available>0);assert.ok(p.recommended);assert.equal(lessonPrerequisiteIssue(c,p.recommended,new Set()),null);
 assert.ok(p.rings.includes(p.recommended.r));assert.ok(p.choices.length>=1&&p.choices.length<=3);assert.equal(p.blocked,p.prerequisiteBlocked+p.reviewBlocked+p.otherBlocked);for(const choice of p.choices){assert.ok(p.rings.includes(choice.r));assert.equal(studyGate(c,choice,new Set(),evalState.statusByLesson),null);}assert.ok(p.probes.length>0&&p.probes.length<=18);assert.equal(new Set(p.probes.map(q=>q.id)).size,p.probes.length);
 for(const q of p.probes){assert.ok(p.rings.includes(q.ring));assert.deepEqual(exactComponents(c,q.target),[]);assert.ok(!c.atoms[q.target].senseReview&&!c.atoms[q.target].readingReview);assert.equal(classifyPlacementResponse(q,q.target),'exact-match');assert.equal(classifyPlacementResponse(q,''),'skipped');}
 assert.equal(JSON.stringify(fresh),before);assert.equal(fullFresh.xp,0);assert.deepEqual(fullFresh.completedLessonIds,[]);
 for(const goal of ['beginner','intermediate','advanced']){assert.ok(placementRingBand(c,goal).length);const q=goal==='advanced'?p:planPlacement(c,fullFresh,goal,18,evalState.statusByLesson);assert.ok(q.probes.length>0);for(const probe of q.probes)assert.ok(safeExamMeaningLabel(c,probe.target,new Set()),lang+' untaught diagnostic annotation '+probe.target);}
 assert.equal(JSON.stringify(fresh),before);assert.equal(fullFresh.xp,0);
});
test('scope per profile and language, no implicit default owner',()=>{assert.notEqual(placementGoalKey('A','en'),placementGoalKey('B','en'));assert.notEqual(placementGoalKey('A','en'),placementGoalKey('A','en-AU'));assert.throws(()=>placementGoalKey('','zh'));});
test('demoted/provisional targets barred from diagnostics/challenge; no change to history',()=>{const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const base=planPlacement(c,fresh,'advanced'),ids=base.challenge.w;const old={...fresh,verifiedAtoms:[...ids],demotedAtoms:[ids[0]],provisionalAtoms:ids.slice(1),completedLessonIds:[base.challenge.id]};const before=JSON.stringify(old),p=planPlacement(c,old,'advanced');assert.ok(p.challenge);assert.notEqual(p.challenge.id,base.challenge.id);assert.ok(p.probes.every(q=>!ids.includes(q.target)));assert.equal(JSON.stringify(old),before);});
test('higher compound requires exact constituent closure, forged raw verified IDs insufficient',()=>{const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const known=new Set();const l=c.lessons.find(l=>l.r>=6&&l.t===2&&l.w.every(id=>exactComponents(c,id)?.length));assert.ok(l);const parts=[...new Set(l.w.flatMap(id=>exactComponents(c,id)))];assert.ok(parts.length);assert.notEqual(lessonPrerequisiteIssue(c,l,known),null);const forged={...fresh,verifiedAtoms:parts};const p=planPlacement(c,forged,'advanced');assert.ok(p.probes.every(q=>q.lessonId!==l.id));assert.notEqual(p.challenge?.id,l.id);assert.notEqual(p.recommended?.id,l.id);});

test('actual locked status cannot become an eligible placement choice or diagnostic',()=>{
 const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const p=planPlacement(c,fullFresh,'advanced',8,new Map(c.lessons.map(l=>[l.id,'locked'])));
 assert.equal(p.available,0);assert.deepEqual(p.choices,[]);assert.equal(p.recommended,null);assert.equal(p.foundation,null);assert.deepEqual(p.probes,[]);assert.equal(p.challenge,null);
 assert.equal(p.blocked,p.prerequisiteBlocked+p.reviewBlocked+p.otherBlocked);
});

test('Exact observed JA diagnostic annotations remain withheld until genuine known evidence, never progress from diagnostics',()=>{
 const c=JSON.parse(fs.readFileSync('public/data/ja-world-compiled.json','utf8'));
 const donut='\u30c9\u30fc\u30ca\u30c3\u30c4',donutRoot='\u30c9\u30fc\u30ca\u30c4',oru='\u304a\u308b',iru='\u3044\u308b',yutaka='\u8c4a\u304b',na='\u306a';
 const exact=[[donut,donutRoot,'beginner'],[oru,iru,'advanced'],[yutaka,na,'advanced']];
 for(const [id,annotation,goal] of exact){assert.ok(c.atoms[id].v.includes(annotation));assert.equal(safeExamMeaningLabel(c,id,new Set()),null);assert.ok(planPlacement(c,fresh,goal).probes.every(q=>q.target!==id));}
 const de=JSON.parse(fs.readFileSync('public/data/de-world-compiled.json','utf8'));assert.equal(de.atoms['die Pizza'].v,'pizza');assert.equal(safeExamMeaningLabel(de,'die Pizza',new Set()),null);assert.ok(planPlacement(de,fresh,'advanced').probes.every(q=>q.target!=='die Pizza'));
 const forged={...fresh,verifiedAtoms:[donutRoot]};assert.equal(verifiedStudyAtoms(c,forged).size,0);assert.equal(safeExamMeaningLabel(c,donut,verifiedStudyAtoms(c,forged)),null);
 const prior=globalThis.localStorage,store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 try{const lesson=c.lessons.find(l=>l.w.includes(donutRoot)),empty=loadProgress('ja');assert.ok(lesson);assert.equal(lessonPrerequisiteIssue(c,lesson,new Set()),null);
 const quiz=buildZeroLeakQuiz(c,lesson,{masteredAtomIds:[]});assert.equal(quiz.length,2*lesson.w.length);for(const q of quiz)assert.ok(q.mandatoryTyping||q.options.some(o=>o.value===q.atomId&&o.correct));
 const learned=completeLesson(empty,lesson,'ja',c);assert.equal(learned.xp,30);const known=verifiedStudyAtoms(c,learned);assert.ok(known.has(donutRoot));assert.equal(safeExamMeaningLabel(c,donut,known),c.atoms[donut].v);const half='\uff84\uff9e\uff70\uff85\uff82';assert.ok(!c.atoms[half]);const changed={...c,atoms:{...c.atoms,[donut]:{...c.atoms[donut],v:'dạng thay thế của '+half}}};assert.equal(safeExamMeaningLabel(changed,donut,new Set([...known,half])),null);assert.equal(safeExamMeaningLabel(c,oru,new Set([iru])),null);assert.equal(safeExamMeaningLabel(c,yutaka,new Set([na])),null);
 const before=JSON.stringify(learned),saved=JSON.stringify([...store]);const plan=planPlacement(c,learned,'beginner');assert.ok(plan.probes.every(q=>safeExamMeaningLabel(c,q.target,known)));assert.equal(JSON.stringify(learned),before);assert.equal(JSON.stringify([...store]),saved);
 }finally{globalThis.localStorage=prior;}
});
