import {preJATailCorpus} from './fixtures/ja-tail-audio-legacy-view.mjs';
import {phase8LessonLayout} from './fixtures/topic-phase9-legacy-view.mjs';
import test from 'node:test';
import {readPedagogicEvent,reversePedagogicSnapshot} from '../scripts/pedagogic-history.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const source=read('tests/fixtures/ja-lexical-phase8-public.json'),ledger=source,load=()=>read('public/data/ja-world-compiled.json');
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {exactComponents,lessonPrerequisiteIssue,studyGate,inspectSentence,isUsableExample,planThemeLessons,correctedSenseKey}=await mod('src/core/lessonIntegrity.ts');
const {evaluateLessons,buildZeroLeakQuiz,quizMasteredForLesson,quizDonorReadinessForProgress,QUIZ_DONOR_REQUIRED}=await mod('src/core/worldStore.ts');
const {buildExamPlan}=await mod('src/core/examEngine.ts');
const snap=(known=[],done=[],xp=4321)=>({verifiedAtoms:[...known],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:done,bookmarkedAtoms:[],blitzRings:[],fsrsDueByAtom:{},xp,activeDates:[],todayDate:'',todayLessons:0});
test('Phase8 exact source 16 independent lexical atoms, four unsafe sibling relations held, old reading, raw example and clip retained',()=>{
 const d=preJATailCorpus(load()),records=source.groups.flatMap(g=>g.records);
 assert.equal(records.length,16);assert.equal(ledger.atomChanges.length,22);
 for(const q of records){
  const a=d.atoms[q.id],row=ledger.atomChanges.find(x=>x.id===q.id);
  assert.ok(row&&a);assert.deepEqual(a,row.after);assert.equal(a.t,1);assert.equal(a.r,1);assert.equal(row.before.t,2);assert.deepEqual(exactComponents(d,q.id),[]);assert.equal(a.v,q.v);assert.equal(a.p,q.p);
  for(const f of ['a','p','ex','audioReview','readingReview'])assert.deepEqual(a[f],row.before[f],q.id+' changed '+f);
  assert.equal(a.exReview,'prerequisite-pending');assert.equal(isUsableExample(q.id,a),false);
  assert.ok(fs.existsSync('public'+a.a.split('?')[0]));assert.ok(q.source.startsWith('https://marugoto.jpf.go.jp/'));
  const position=d.lessons.findIndex(l=>l.w.includes(q.id));assert.ok(position>=0);const known=new Set(d.lessons.slice(0,position).flatMap(l=>l.w));
  assert.equal(inspectSentence(d,a.ex[0],new Set([...known,q.id])).safe,false,q.id+' prior example quarantine justified');
 }
 for(const q of source.quarantine){
  const a=d.atoms[q.id],row=ledger.atomChanges.find(x=>x.id===q.id);assert.deepEqual(row.before.parts,q.parts);assert.deepEqual(a.parts,[]);assert.equal(exactComponents(d,q.id),null);assert.equal(a.senseReview,'needs-composition-sense-verification');
  for(const f of ['p','a','v','ex','audioReview'])assert.deepEqual(a[f],row.before[f],q.id+' changed '+f);assert.equal(isUsableExample(q.id,a),false);
 }
 for(const q of source.reciprocal){const a=d.atoms[q.id],row=ledger.atomChanges.find(x=>x.id===q.id);assert.deepEqual(a.studyDistractors,[...new Set([...row.before.studyDistractors,...q.add])]);assert.deepEqual({...a,studyDistractors:row.before.studyDistractors},row.before);}
});
test('Three wholly moved old IDs/u/w retained, six residual lesson IDs/u/tu/order unchanged, all 2,563 words exactly one membership',()=>{
 const d=load(),moves=ledger.lessonChanges,oldOrder=ledger.oldLessonOrder;
 assert.equal(moves.length,9);assert.equal(moves.filter(x=>x.mode==='relocate').length,3);assert.equal(moves.filter(x=>x.mode==='split').length,6);
 assert.equal(d.lessons.length,870);assert.equal(oldOrder.length,864);assert.equal(new Set(d.lessons.map(l=>l.id)).size,870);
 const all=d.lessons.flatMap(l=>l.w);assert.equal(all.length,2563);assert.equal(new Set(all).size,2563);assert.ok(d.lessons.every(l=>l.w.length&&l.w.every(id=>d.atoms[id].r===l.r&&d.atoms[id].t===l.t)));
 const relocated=new Set(moves.filter(m=>m.mode==='relocate').map(m=>m.oldId)),newIds=new Set(moves.filter(m=>m.mode==='split').map(m=>m.newLesson.id));
 const unaffected=d.lessons.map(l=>l.id).filter(id=>!newIds.has(id)&&!relocated.has(id));assert.deepEqual(unaffected,oldOrder.filter(id=>!relocated.has(id)));
 assert.ok(oldOrder.every(id=>d.lessons.some(l=>l.id===id)));
 for(const m of moves){
  const old=d.lessons.find(l=>l.id===m.oldId),neo=d.lessons.find(l=>l.id===m.newLesson.id);const prior=phase8LessonLayout(d);assert.deepEqual(prior.find(l=>l.id===old.id),m.oldAfter);assert.deepEqual(prior.find(l=>l.id===neo.id),m.newLesson);
  assert.equal(old.u,m.oldBefore.u);assert.equal(old.r,m.oldBefore.r);
  assert.equal(neo.r,1);assert.equal(neo.t,1);assert.ok(d.lessons.indexOf(neo)<d.lessons.findIndex(l=>l.r===1&&l.t===2));
  if(m.mode==='relocate'){assert.equal(old.id,neo.id);assert.deepEqual(old.w,m.oldBefore.w);assert.notEqual(old.t,m.oldBefore.t);assert.deepEqual(old.br,[]);}
  else {assert.equal(old.tu,m.oldBefore.tu);assert.equal(old.t,m.oldBefore.t);assert.deepEqual(old.w,m.oldBefore.w.filter(w=>!neo.w.includes(w)));assert.ok(old.w.length);}
 }
 const rootLessons=d.lessons.filter(l=>l.r===1&&l.t===1);assert.equal(new Set(rootLessons.map(l=>l.tu)).size,rootLessons.length);
});
test('Fresh or completed-only profiles cannot jump; ideal earlier study opens actual lexical groups and only related known quiz choices',()=>{
 const d=load();
 for(const g of source.groups){
  const neo=d.lessons.find(l=>l.id===(g.newId??g.old)),fake=snap([],[g.old,neo.id]);
  const cold=evaluateLessons(d,fake,'ring-wave'),coldKnown=quizMasteredForLesson(d,neo,fake);
  // Completed IDs alone were already not mastery. A curated group without genuine related donor meanings must now remain closed, rather than open to a zero-question exercise.
  assert.equal(lessonPrerequisiteIssue(d,neo,new Set()),null,neo.id);
  assert.equal(cold.statusByLesson.get(neo.id),'locked',neo.id);assert.equal(cold.lockReasonByLesson.get(neo.id),QUIZ_DONOR_REQUIRED,neo.id);
  assert.ok(studyGate(d,neo,new Set(),cold.statusByLesson),neo.id);assert.notEqual(cold.statusByLesson.get(neo.id),'verified');
  assert.equal(quizDonorReadinessForProgress(d,neo,fake).ready,false,neo.id);assert.equal(buildZeroLeakQuiz(d,neo,{ageGroup:'adult',masteredAtomIds:coldKnown}).length,0,neo.id);
  const before=d.lessons.slice(0,d.lessons.indexOf(neo)),known=new Set(),done=[];
  for(const l of before){if(!lessonPrerequisiteIssue(d,l,known)){l.w.forEach(k=>known.add(k));done.push(l.id)}}
  const p=snap(known,done);p.reassessedSenseKeys=[...known].filter(id=>d.atoms[id].senseReview==='corrected-meaning-needs-reassessment').map(id=>correctedSenseKey(id,d.atoms[id]));const s=evaluateLessons(d,p,'ring-wave');assert.equal(studyGate(d,neo,known,s.statusByLesson),null,neo.id);assert.equal(s.nextActiveLesson?.id,neo.id);
  const theme=planThemeLessons(d,'food',known,s.statusByLesson,'ring-wave');assert.equal(theme.starterLesson?.id,neo.id);
  const actualKnown=quizMasteredForLesson(d,neo,p);assert.equal(quizDonorReadinessForProgress(d,neo,p).ready,true,neo.id);
  const quiz=buildZeroLeakQuiz(d,neo,{ageGroup:'adult',masteredAtomIds:actualKnown});assert.equal(quiz.length,neo.w.length*2,neo.id);
  for(const q of quiz){const a=d.atoms[q.atomId];assert.ok(q.options.length>=3,q.atomId+' insufficient choices');assert.ok(q.options.every(o=>o.value===q.atomId||known.has(o.value)&&actualKnown.has(o.value)&&a.studyDistractors.includes(o.value)));assert.ok(q.kind!=='compose-word'&&q.kind!=='context-cloze');}
 }
});
test('Existing IDs, old full-group completion, bookmarks and XP remain; 4 residual false relations fail closed even with former mastery',()=>{
 const d=load();
 for(const m of ledger.lessonChanges){
  const old=d.lessons.find(l=>l.id===m.oldId),neo=d.lessons.find(l=>l.id===m.newLesson.id),prior=d.lessons.slice(0,d.lessons.indexOf(neo)),known=new Set(prior.filter(l=>l.t===1).flatMap(l=>l.w)),p=snap(new Set([...known,...m.oldBefore.w]),[m.oldId,...prior.filter(l=>l.t===1).map(l=>l.id)]);p.bookmarkedAtoms=[...m.oldBefore.w];const before=JSON.stringify(p);
  const states=evaluateLessons(d,p,'ring-wave').statusByLesson;if(old.id!==neo.id)assert.notEqual(states.get(old.id),'due');assert.equal(states.get(neo.id),'verified');assert.ok(p.completedLessonIds.includes(m.oldId)&&m.oldBefore.w.every(w=>p.verifiedAtoms.includes(w))); assert.equal(JSON.stringify(p),before);assert.equal(p.xp,4321);
  if(m.mode==='relocate')assert.equal(studyGate(d,neo,new Set(p.verifiedAtoms),states),null);
  // A historical completed ID alone is never evidence for the moved words.
  const fake=snap([],[old.id]);assert.notEqual(evaluateLessons(d,fake,'ring-wave').statusByLesson.get(neo.id),'verified');
 }
 const all=new Set(Object.keys(d.atoms));
 for(const q of source.quarantine){
  const a=d.atoms[q.id],l=d.lessons.find(l=>l.w.includes(q.id));assert.ok(lessonPrerequisiteIssue(d,l,all),q.id+' invalid relation exposed');
  const p=snap([...q.parts,q.id,...l.w],[l.id]);assert.ok(studyGate(d,l,new Set(p.verifiedAtoms),evaluateLessons(d,p,'ring-wave').statusByLesson));
  const roots=d.lessons.filter(x=>x.r===1&&x.t===1).slice(0,90).flatMap(x=>x.w),plan=buildExamPlan(d,snap([...new Set([...roots,...p.verifiedAtoms])],d.lessons.filter(l=>l.w.some(id=>roots.includes(id))).map(l=>l.id)),1,4);
  assert.ok(plan.questions.every(z=>z.atomId!==q.id&&z.options.every(o=>o.value!==q.id)));
 }
});
test('Phase8 manifest, registry, prior examples and graph counters exactly match bounded repairs',async()=>{
 const d=load(),m=read('public/data/library-manifest.json'),ja=m.languages.find(l=>l.id==='ja'),{LANGUAGE_REGISTRY,getTotalLibraryAtoms,getTotalLibraryLessons}=await mod('src/core/languageRegistry.ts'),j=LANGUAGE_REGISTRY.find(l=>l.id==='ja');
 assert.equal(m.totalAtoms,30459);assert.equal(m.totalLessons,10196);assert.equal(getTotalLibraryAtoms(),30459);assert.equal(getTotalLibraryLessons(),10196);assert.equal(j.lessonCountHint,870);assert.equal(ja.lessonCount,870);
 assert.deepEqual(ja.tierCounts,{1:1388,2:901,3:198,4:76});assert.deepEqual([ja.compositionPending.pendingAtoms,ja.compositionPending.pendingLessons,ja.compositionPending.graphReachableLessons],[245,152,718]);
 assert.equal(m.verificationPolicy.compositionPending,687);assert.equal(m.languages.reduce((s,row)=>s+row.compositionPending.pendingLessons,0),330);assert.equal(m.languages.reduce((s,row)=>s+row.compositionPending.graphReachableLessons,0),9866);const prior=reversePedagogicSnapshot().library,event=readPedagogicEvent(),exampleChanges=event.changes.filter(row=>row.before.exReview!==row.after.exReview);assert.deepEqual(exampleChanges.map(row=>[row.lang,row.id,row.before.exReview,row.after.exReview]),[['en-AU','father',undefined,'phonetics-mismatch']]);assert.equal(prior.languages.reduce((s,row)=>s+row.quarantinedExamples,0),13629);assert.equal(m.languages.reduce((s,row)=>s+row.quarantinedExamples,0),13629+1);
 assert.ok(j.tiersVi[0].includes('1.388')&&j.tiersVi[1].includes('901'));
});
