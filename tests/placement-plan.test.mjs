import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {build} from 'esbuild';
const b=await build({stdin:{contents:"export * from './src/core/placementPlan.ts'; export * from './src/core/lessonIntegrity.ts'; export {evaluateLessons} from './src/core/worldStore.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {planPlacement,placementGoalKey,placementRingBand,classifyPlacementResponse,lessonPrerequisiteIssue,exactComponents,studyGate,evaluateLessons}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const fresh={verifiedAtoms:[],demotedAtoms:[],provisionalAtoms:[],completedLessonIds:[]};
const fullFresh={...fresh,blitzRings:[],bookmarkedAtoms:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp:0,activeDates:[],todayDate:'2026-12-27',todayLessons:0,todayCompletedIds:[]};
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
for(const lang of langs)test(`${lang}: high goal does not bypass graph; safe text probes and isolated plan`,()=>{
 const c=JSON.parse(fs.readFileSync(`public/data/${lang}-world-compiled.json`,'utf8')),before=JSON.stringify(fresh);
 const evalState=evaluateLessons(c,fullFresh,'ring-wave');const p=planPlacement(c,fullFresh,'advanced',18,evalState.statusByLesson);assert.ok(p.available>0);assert.ok(p.recommended);assert.equal(lessonPrerequisiteIssue(c,p.recommended,new Set()),null);
 assert.ok(p.rings.includes(p.recommended.r));assert.ok(p.choices.length>=1&&p.choices.length<=3);assert.equal(p.blocked,p.prerequisiteBlocked+p.reviewBlocked+p.otherBlocked);for(const choice of p.choices){assert.ok(p.rings.includes(choice.r));assert.equal(studyGate(c,choice,new Set(),evalState.statusByLesson),null);}assert.ok(p.probes.length>0&&p.probes.length<=18);assert.equal(new Set(p.probes.map(q=>q.id)).size,p.probes.length);
 for(const q of p.probes){assert.ok(p.rings.includes(q.ring));assert.deepEqual(exactComponents(c,q.target),[]);assert.ok(!c.atoms[q.target].senseReview&&!c.atoms[q.target].readingReview);assert.equal(classifyPlacementResponse(q,q.target),'exact-match');assert.equal(classifyPlacementResponse(q,''),'skipped');}
 assert.equal(JSON.stringify(fresh),before);assert.equal(fullFresh.xp,0);assert.deepEqual(fullFresh.completedLessonIds,[]);
 for(const goal of ['beginner','intermediate','advanced'])assert.ok(placementRingBand(c,goal).length);
});
test('scope per profile and language, no implicit default owner',()=>{assert.notEqual(placementGoalKey('A','en'),placementGoalKey('B','en'));assert.notEqual(placementGoalKey('A','en'),placementGoalKey('A','en-AU'));assert.throws(()=>placementGoalKey('','zh'));});
test('demoted/provisional targets barred from diagnostics/challenge; no change to history',()=>{const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const base=planPlacement(c,fresh,'advanced'),ids=base.challenge.w;const old={...fresh,verifiedAtoms:[...ids],demotedAtoms:[ids[0]],provisionalAtoms:ids.slice(1),completedLessonIds:[base.challenge.id]};const before=JSON.stringify(old),p=planPlacement(c,old,'advanced');assert.ok(p.challenge);assert.notEqual(p.challenge.id,base.challenge.id);assert.ok(p.probes.every(q=>!ids.includes(q.target)));assert.equal(JSON.stringify(old),before);});
test('higher compound requires exact constituent closure, forged raw verified IDs insufficient',()=>{const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const known=new Set();const l=c.lessons.find(l=>l.r>=6&&l.t===2&&l.w.every(id=>exactComponents(c,id)?.length));assert.ok(l);const parts=[...new Set(l.w.flatMap(id=>exactComponents(c,id)))];assert.ok(parts.length);assert.notEqual(lessonPrerequisiteIssue(c,l,known),null);const forged={...fresh,verifiedAtoms:parts};const p=planPlacement(c,forged,'advanced');assert.ok(p.probes.every(q=>q.lessonId!==l.id));assert.notEqual(p.challenge?.id,l.id);assert.notEqual(p.recommended?.id,l.id);});

test('actual locked status cannot become an eligible placement choice or diagnostic',()=>{
 const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));const p=planPlacement(c,fullFresh,'advanced',8,new Map(c.lessons.map(l=>[l.id,'locked'])));
 assert.equal(p.available,0);assert.deepEqual(p.choices,[]);assert.equal(p.recommended,null);assert.equal(p.foundation,null);assert.deepEqual(p.probes,[]);assert.equal(p.challenge,null);
 assert.equal(p.blocked,p.prerequisiteBlocked+p.reviewBlocked+p.otherBlocked);
});
