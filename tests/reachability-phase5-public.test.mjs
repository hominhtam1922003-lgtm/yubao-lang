import {preHumanCorpus} from './fixtures/ja-human2-legacy-view.mjs';
import {preAUCorpus} from './fixtures/au-compound-audio-legacy-view.mjs';
import {phase8LessonLayout} from './fixtures/topic-phase9-legacy-view.mjs';
import {phase8,phase7LessonLayout} from './fixtures/phase8-legacy-view.mjs';
import {preCoverageCorpus,preCoverageManifestRaw} from './fixtures/coverage-audio-first-legacy-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const source=read('tests/fixtures/reachability-phase5-public.json'),ledger=source,laterSource=read('tests/fixtures/reachability-phase6-public.json');
const load=l=>read('public/data/'+l+'-world-compiled.json');
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {exactComponents,lessonPrerequisiteIssue,studyGate,isUsableExample,inspectSentence,planThemeLessons}=await mod('src/core/lessonIntegrity.ts');
const {buildZeroLeakQuiz,evaluateLessons,masteredAtoms}=await mod('src/core/worldStore.ts');
const snapshot=(learned,done=[],xp=0)=>({verifiedAtoms:[...learned],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:done,blitzRings:[],bookmarkedAtoms:[...learned].slice(0,2),fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp,activeDates:[],todayDate:'',todayLessons:0});
test('Phase5 keeps seven old atom IDs, unique membership, historical lesson IDs and exact root evidence',()=>{
 assert.equal(source.repairs.length,7);assert.equal(ledger.lessonChanges.length,7);
 for(const q of source.repairs){
  const d=load(q.lang),a=d.atoms[q.id],old=d.lessons.find(l=>l.id===q.oldLesson),neo=d.lessons.find(l=>l.id===q.lessonId);
  assert.ok(a&&old&&neo,q.id);assert.equal(d.lessons.filter(l=>l.w.includes(q.id)).length,1);
  assert.equal(a.t,q.tier);assert.deepEqual(exactComponents(d,q.id),q.parts);assert.deepEqual(neo.w,[q.id]);assert.ok(!old.w.includes(q.id));
  const i=d.lessons.indexOf(neo),before=new Set(d.lessons.slice(0,i).flatMap(l=>l.w));
  assert.ok(q.parts.every(p=>d.atoms[p].t<q.tier&&before.has(p)));assert.ok(q.studyDistractors.every(p=>before.has(p)));
  assert.ok(isUsableExample(q.id,a),q.id+' standalone/original valid example');
  assert.equal(inspectSentence(d,a.ex[0],new Set([...before,q.id])).safe,true,q.id+' example unknown');
  assert.equal(lessonPrerequisiteIssue(d,neo,new Set(q.parts)),null);
  for(const p of new Set(q.parts))assert.ok(lessonPrerequisiteIssue(d,neo,new Set(q.parts.filter(x=>x!==p))),q.id+' missing '+p);
  const oldEntry=ledger.lessonChanges.find(l=>l.atomId===q.id&&l.lang===q.lang);
  assert.equal(old.id,oldEntry.oldLessonId);assert.equal(old.u,oldEntry.before.u);const later=q.lang==='ja'?phase8.lessonChanges.find(x=>x.oldId===old.id):null;const historical=later?.oldBefore??old;assert.equal(historical.tu,oldEntry.before.tu);assert.equal(historical.r,oldEntry.before.r);assert.equal(historical.t,oldEntry.before.t);if(later)assert.deepEqual(phase8LessonLayout(d).find(l=>l.id===old.id),later.oldAfter);
  for(const w of oldEntry.before.w.filter(w=>![...source.repairs,...laterSource.repairs].some(x=>x.lang===q.lang&&x.id===w&&x.oldLesson===q.oldLesson)))assert.ok(old.w.includes(w)||(later?.mode==='split'&&later.newLesson.w.includes(w)),q.id+' lost sibling '+w);
 }
 for(const q of source.quarantined){const d=load(q.lang),a=d.atoms[q.id],l=d.lessons.find(x=>x.w.includes(q.id));assert.equal(exactComponents(d,q.id),null);assert.ok(lessonPrerequisiteIssue(d,l,new Set(Object.keys(d.atoms))),q.id+' false sibling exposed');assert.deepEqual(a.parts,[])}
});
test('Valid earlier learner opens split target; missing roots or completed-flag-only never grant mastery; old progress unchanged',()=>{
 for(const q of source.repairs){
  const d=load(q.lang),l=d.lessons.find(x=>x.id===q.lessonId),prior=d.lessons.slice(0,d.lessons.indexOf(l)),learned=new Set(),done=[];
  for(const p of prior)if(!lessonPrerequisiteIssue(d,p,learned)){p.w.forEach(x=>learned.add(x));done.push(p.id)}
  for(const missing of [...new Set(q.parts),null]){
   const known=new Set([...learned].filter(k=>k!==missing)),snap=snapshot(known,done),status=evaluateLessons(d,snap,'ring-wave').statusByLesson;
   if(missing){assert.ok(studyGate(d,l,known,status),q.id+' missing root open');continue}
   assert.equal(studyGate(d,l,known,status),null,q.id+' valid previous mastery cannot open');
   const topic=planThemeLessons(d,l.th,known,status,'ring-wave');assert.equal(topic.starterLesson?.id,l.id,q.id+' topic not matched');
  }
  const oldDone=snapshot(new Set([...learned,q.id]),[...done,q.oldLesson],1234),before=JSON.stringify(oldDone);
  const status=evaluateLessons(d,oldDone,'ring-wave').statusByLesson;
  assert.equal(status.get(l.id),'verified',q.id+' lost mastery');
  assert.equal(JSON.stringify(oldDone),before,'evaluation changed existing progress/XP');
  const onlyFlag=snapshot(learned,[...done,q.oldLesson,l.id],1234);
  assert.notEqual(evaluateLessons(d,onlyFlag,'ring-wave').statusByLesson.get(l.id),'verified',q.id+' fake completed flag');
 }
});
test('Repeated Korean components require one mastered root ID, render two different tile IDs and accept only both prescribed slots',()=>{
 const d=load('ko');
 for(const id of ['각각','몇몇']){
  const q=source.repairs.find(x=>x.id===id),l=d.lessons.find(x=>x.id===q.lessonId),root=q.parts[0],known=new Set([root,...q.studyDistractors]);
  const quiz=buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:known}),c=quiz.find(x=>x.kind==='compose-word');
  assert.ok(c,id+' compose not generated');assert.deepEqual(c.composeExpectedParts,[root,root]);
  const same=c.composeTiles.filter(t=>t.char===root);assert.equal(same.length,2);assert.equal(new Set(same.map(t=>t.id)).size,2);assert.ok(c.composeTiles.every(t=>known.has(t.char)));
  assert.ok(lessonPrerequisiteIssue(d,l,new Set(q.studyDistractors)));assert.equal(lessonPrerequisiteIssue(d,l,new Set([root])),null);
  assert.deepEqual(buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:new Set([root])}),[],'insufficient related choices should not be a trivial grade');
 }
});
test('Curated seven targets and isolated punctuation-only authentic examples never leak unrelated/unlearned material',()=>{
 for(const q of source.repairs){
  const d=load(q.lang),l=d.lessons.find(x=>x.id===q.lessonId),known=new Set([...q.parts,...q.studyDistractors,...q.exampleExtra??[]]);
  const quiz=buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:known});assert.equal(quiz.length,2,q.id);
  assert.ok(quiz.every(z=>z.options.every(o=>o.value===q.id||known.has(o.value)&&q.studyDistractors.includes(o.value))),q.id+' unrelated option');
 }
 const a={p:'/boku/',ex:['Beaucoup !','/boku/','Nhiều!','']};assert.equal(isUsableExample('beaucoup',a),true);
 assert.equal(isUsableExample('beaucoup',{...a,ex:['beaucoup de choses','/boku/','nhiều đồ','']}),false);
});


test('Public fallback book counts and tier claims reflect phase5 exact manifests',async()=>{
 const {LANGUAGE_REGISTRY,getTotalLibraryAtoms,getTotalLibraryLessons}=await mod('src/core/languageRegistry.ts');
 const m=read('public/data/library-manifest.json');assert.equal(getTotalLibraryAtoms(),m.totalAtoms);assert.equal(getTotalLibraryLessons(),m.totalLessons);
 for(const row of m.languages){const item=LANGUAGE_REGISTRY.find(x=>x.id===row.id);assert.equal(item.wordCountHint,row.atomCount);assert.equal(item.lessonCountHint,row.lessonCount);}
 assert.equal(m.totalLessons,10193);assert.equal(m.totalAtoms,30456);const ja=m.languages.find(x=>x.id==='ja');assert.equal(ja.tierCounts[1],1388);assert.equal(ja.tierCounts[2],901);const jaBook=LANGUAGE_REGISTRY.find(x=>x.id==='ja');assert.match(jaBook.tiersVi[0],/1\.388/);assert.match(jaBook.tiersVi[1],/901/);const html=fs.readFileSync('index.html','utf8'),web=fs.readFileSync('public/manifest.webmanifest','utf8');assert.ok(html.includes('30.456')&&html.includes('10.193')&&web.includes('30.456')&&web.includes('10.193'));
});

test('Every real corpus: composition manifest/audit pending counts match the strict runtime (no false semantic certification)',async()=>{
 const {compositionSummary}=await import('../scripts/composition-summary.mjs');const m=read('public/data/library-manifest.json');let total=0,pendingLessons=0,graph=0;
 for(const row of m.languages){const d=load(row.id),all=new Set(Object.keys(d.atoms)),actual=compositionSummary(d);assert.deepEqual(row.compositionPending,actual);assert.equal(actual.pendingAtoms,Object.keys(d.atoms).filter(id=>exactComponents(d,id)===null).length);assert.ok(actual.pendingLessons<=d.lessons.filter(l=>lessonPrerequisiteIssue(d,l,all)!==null).length);const known=new Set(),done=new Set();let change=true;while(change){change=false;for(const l of d.lessons)if(!done.has(l.id)&&!lessonPrerequisiteIssue(d,l,known)){l.w.forEach(w=>known.add(w));done.add(l.id);change=true}}assert.ok(actual.graphReachableLessons>=done.size);assert.ok(actual.graphReachableAtoms>=known.size);total+=actual.pendingAtoms;pendingLessons+=actual.pendingLessons;graph+=actual.graphReachableLessons;}
 assert.equal(total,687);assert.equal(pendingLessons,330);assert.equal(graph,9863);assert.equal(m.verificationPolicy.compositionPending,total);
});


test('All old lesson identity coordinates/order, word audio URL/identity and reconciled manifest stay unchanged',()=>{
 const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 for(const [lang,q] of Object.entries(source.identityDigests)){const d=preCoverageCorpus(preHumanCorpus(load(lang))),old=phase7LessonLayout(d).filter(l=>![...q.newLessonIds,...laterSource.identityDigests[lang].newLessonIds].includes(l.id));assert.equal(old.length,q.oldLessons);assert.equal(hash(old.map(l=>[l.id,l.r,l.t,l.u,l.tu])),q.oldLessonIdentityOrderSHA256);assert.equal(hash(Object.keys(d.atoms).sort((a,b)=>{const aa=[...a].map(x=>x.codePointAt(0)),bb=[...b].map(x=>x.codePointAt(0));for(let i=0;i<Math.min(aa.length,bb.length);i++){if(aa[i]!==bb[i])return aa[i]-bb[i];}return aa.length-bb.length;}).map(id=>[id,d.atoms[id].a])),q.audioIdentitySHA256);}
 const raw=preCoverageManifestRaw();assert.equal(createHash('sha256').update(raw).digest('hex'),source.audioManifestSHA256);const a=JSON.parse(raw);assert.equal(a.totalFiles,32545);assert.equal(a.observedByteAudit.activeWordIdentities,30450);
});
test('Seven newly reviewed IPA entries retain existing clips but no old incorrect audio can be graded or played',async()=>{
 const {isAtomAudioPending,registerCorpusAudioReview,isPendingAudioPath}=await mod('src/core/audioReviewPolicy.ts');const {getExamAtomAudioPath}=await mod('src/core/examEngine.ts');const changes=source.changedAtoms.filter(x=>x.audioPending);assert.equal(changes.length,7);for(const row of changes){const current=load(row.lang),d=preAUCorpus(current),a=d.atoms[row.id];registerCorpusAudioReview(d);assert.equal(a.audioReview,'needs-phonetic-verification');assert.ok(isAtomAudioPending(a)&&isPendingAudioPath(a.a));assert.equal(getExamAtomAudioPath(a,row.lang),null);assert.equal(getExamAtomAudioPath(current.atoms[row.id],row.lang),null);}
});
