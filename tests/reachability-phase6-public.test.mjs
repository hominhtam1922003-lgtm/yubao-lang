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
const source=read('tests/fixtures/reachability-phase6-public.json'),ledger=source;
const load=l=>read('public/data/'+l+'-world-compiled.json');
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {exactComponents,lessonPrerequisiteIssue,atomStructuralIssue,correctedSenseKey,studyGate,isUsableExample,inspectSentence,planThemeLessons}=await mod('src/core/lessonIntegrity.ts');
const {buildZeroLeakQuiz,evaluateLessons,quizMasteredForLesson,quizDonorReadinessForProgress,QUIZ_DONOR_REQUIRED}=await mod('src/core/worldStore.ts');
const {getExamAtomAudioPath}=await mod('src/core/examEngine.ts');
const snap=(known,done=[],xp=1234)=>({verifiedAtoms:[...known],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:done,bookmarkedAtoms:[],blitzRings:[],fsrsDueByAtom:{},xp,activeDates:[],todayDate:'',todayLessons:0});
test('Phase6 exact evidence-backed 19 previously existing atom IDs, no duplicate membership or unsafe examples',()=>{
 assert.equal(source.repairs.length,19);assert.equal(ledger.lessonChanges.length,19);assert.equal(ledger.atomChanges.length,31);
 for(const q of source.repairs){
  const d=load(q.lang),a=d.atoms[q.id],old=d.lessons.find(l=>l.id===q.oldLesson),neo=d.lessons.find(l=>l.id===q.lessonId);
  assert.ok(a&&old&&neo,q.id);assert.equal(d.lessons.filter(l=>l.w.includes(q.id)).length,1);assert.equal(a.t,q.tier);assert.equal(a.r,q.ring);assert.deepEqual(exactComponents(d,q.id),q.parts);
  assert.deepEqual(neo.w,[q.id]);assert.ok(!old.w.includes(q.id));const i=d.lessons.indexOf(neo),before=new Set(d.lessons.slice(0,i).flatMap(l=>l.w));
  for(const p of [...q.parts,...q.studyDistractors])assert.ok(before.has(p),q.id+' future '+p);
  assert.equal(isUsableExample(q.id,a),true,q.id+' original short example');assert.equal(inspectSentence(d,a.ex[0],new Set([...before,q.id])).safe,true,q.id+' unsafe example');
  assert.equal(lessonPrerequisiteIssue(d,neo,new Set(q.parts)),null);for(const p of new Set(q.parts))assert.ok(lessonPrerequisiteIssue(d,neo,new Set(q.parts.filter(x=>x!==p))));
  const move=ledger.lessonChanges.find(l=>l.atomId===q.id&&l.lang===q.lang);
  assert.equal(old.id,move.oldLessonId);assert.equal(old.u,move.before.u);const later=q.lang==='ja'?phase8.lessonChanges.find(x=>x.oldId===old.id):null;const historical=later?.oldBefore??old;assert.equal(historical.tu,move.before.tu);assert.equal(historical.r,move.before.r);assert.equal(historical.t,move.before.t);if(later)assert.deepEqual(phase8LessonLayout(d).find(l=>l.id===old.id),later.oldAfter);
  for(const w of move.before.w.filter(w=>!source.repairs.some(x=>x.lang===q.lang&&x.id===w&&x.oldLesson===q.oldLesson)))assert.ok(old.w.includes(w)||(later?.mode==='split'&&later.newLesson.w.includes(w)),q.id+' lost sibling '+w);
 }
 const j=load('ja');assert.equal(inspectSentence(j,'ひらがな？',new Set(['ひらがな'])).safe,true);assert.equal(inspectSentence(j,'ひらがな？',new Set()).safe,false);assert.equal(inspectSentence(j,'ひらがな と 未知',new Set(['ひらがな'])).safe,false);
});
test('Cross-rank A2 lexical moves preserve returning mastery and old ID/bookmark, never unlock A2 before actual foundation; no future bridges',()=>{
 const cross=source.repairs.filter(q=>q.ring===2);assert.deepEqual(cross.map(q=>q.id),['wonderful','apartment','mistake']);
 for(const q of cross){
  const d=load(q.lang),l=d.lessons.find(x=>x.id===q.lessonId),old=d.lessons.find(x=>x.id===q.oldLesson);
  assert.ok(d.lessons.filter(x=>x.r<q.ring).every(x=>!x.br?.includes(q.id)),q.id+' earlier bridge points forward');
  assert.ok(Object.values(d.atoms).filter(a=>a.parts?.includes(q.id)).every(a=>a.r>=q.ring&&a.t>q.tier),q.id+' earlier literal dependence');
  const fresh=snap([],[q.oldLesson,l.id]),cold=evaluateLessons(d,fresh,'ring-wave');
  assert.equal(cold.statusByLesson.get(l.id),'locked',q.id);assert.equal(cold.lockReasonByLesson.get(l.id),QUIZ_DONOR_REQUIRED,q.id);
  assert.equal(quizDonorReadinessForProgress(d,l,fresh).ready,false,q.id);assert.equal(buildZeroLeakQuiz(d,l,{masteredAtomIds:quizMasteredForLesson(d,l,fresh)}).length,0,q.id);
  const known=new Set(),done=[];for(const prior of d.lessons.slice(0,d.lessons.indexOf(l)))if(!lessonPrerequisiteIssue(d,prior,known)){prior.w.forEach(id=>known.add(id));done.push(prior.id);}
  const genuine={...snap(known,done),reassessedSenseKeys:[...known].filter(id=>d.atoms[id].senseReview==='corrected-meaning-needs-reassessment').map(id=>correctedSenseKey(id,d.atoms[id]))};
  const active=evaluateLessons(d,genuine,'ring-wave'),actualKnown=quizMasteredForLesson(d,l,genuine);
  assert.equal(quizDonorReadinessForProgress(d,l,genuine).ready,true,q.id);assert.equal(studyGate(d,l,known,active.statusByLesson),null,q.id);assert.equal(active.nextActiveLesson?.id,l.id);
  const quiz=buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:actualKnown});assert.equal(quiz.length,2,q.id);assert.ok(quiz.every(z=>z.options.every(o=>o.value===q.id||actualKnown.has(o.value)&&q.studyDistractors.includes(o.value))),q.id+' unrelated options');
  const returned=snap([q.id],[q.oldLesson],1234);returned.bookmarkedAtoms=[q.id];const before=JSON.stringify(returned);
  assert.equal(evaluateLessons(d,returned,'ring-wave').statusByLesson.get(l.id),'verified');assert.equal(JSON.stringify(returned),before);
  assert.equal(lessonPrerequisiteIssue(d,l,new Set()),null,'independent new rank has no structural blocker');
  assert.ok(old.w.length);
 }
 assert.equal(ledger.bridgeChanges.length,1);assert.equal(ledger.bridgeChanges[0].atomId,'apartment');assert.deepEqual(ledger.bridgeChanges[0].after,['living room']);
});
test('Genuine earlier mastered valid lessons open same-rank repaired targets; text quiz related only, no fake mastery',()=>{
 for(const q of source.repairs.filter(q=>q.ring===1)){
  const d=load(q.lang),l=d.lessons.find(x=>x.id===q.lessonId),prior=d.lessons.slice(0,d.lessons.indexOf(l)),known=new Set(),done=[];
  for(const p of prior)if(!lessonPrerequisiteIssue(d,p,known)){p.w.forEach(id=>known.add(id));done.push(p.id)}
  const evidence=(ids,completed)=>({...snap(ids,completed),reassessedSenseKeys:[...ids].filter(id=>d.atoms[id].senseReview==='corrected-meaning-needs-reassessment').map(id=>correctedSenseKey(id,d.atoms[id]))});
  const state=evaluateLessons(d,evidence(known,done),'ring-wave').statusByLesson;assert.equal(studyGate(d,l,known,state),null,q.id);
  const theme=planThemeLessons(d,l.th,known,state,'ring-wave');assert.equal(theme.starterLesson?.id,l.id);
  const quiz=buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:known});assert.equal(quiz.length,2,q.id);assert.ok(quiz.every(z=>z.options.every(o=>o.value===q.id||known.has(o.value)&&q.studyDistractors.includes(o.value))),q.id+' unrelated options');
  for(const missing of new Set(q.parts)){const k=new Set([...known].filter(x=>x!==missing));assert.ok(studyGate(d,l,k,evaluateLessons(d,evidence(k,done),'ring-wave').statusByLesson));}
  const ret=evidence(new Set([...known,q.id]),[...done,q.oldLesson]);ret.bookmarkedAtoms=[q.id];const before=JSON.stringify(ret);assert.equal(evaluateLessons(d,ret,'ring-wave').statusByLesson.get(l.id),'verified');assert.equal(JSON.stringify(ret),before);
 }
});
test('Newly released residual siblings: earlier exact roots, evidence-corrected meaning/context and safe pronunciation gating',()=>{
 const en=load('en'),ja=load('ja'),au=load('en-AU');
 for(const [d,ids] of [[en,['go on','ice cream']],[ja,['大人','外国','辞書','鉛筆','黒板','時計','電話','牛乳']]]){
  for(const id of ids){const l=d.lessons.find(x=>x.w.includes(id)),prior=new Set(d.lessons.slice(0,d.lessons.indexOf(l)).flatMap(x=>x.w)),parts=exactComponents(d,id);assert.ok(parts?.length>=2&&parts.every(p=>prior.has(p)),id+' missing actual earlier roots');if(l.w.some(w=>atomStructuralIssue(d,w)))assert.ok(lessonPrerequisiteIssue(d,l,prior));else assert.equal(lessonPrerequisiteIssue(d,l,prior),null,id+' blocked sibling group');}
 }
 assert.match(ja.atoms['辞'].v,/từ ngữ/);assert.match(ja.atoms['牛'].v,/bò/);assert.match(ja.atoms['乳'].v,/sữa/);assert.match(ja.atoms['牛乳'].mn,/bò/);assert.match(ja.atoms['鉛筆'].mn,/enpitsu/);
 for(const [d,ids] of [[en,['go','on','go on']],[preAUCorpus(au),['out','flat out']]])for(const id of ids){assert.equal(d.atoms[id].audioReview,'needs-phonetic-verification');assert.equal(getExamAtomAudioPath(d.atoms[id],d.lang),null);}assert.equal(au.atoms['flat out'].audioVerification,'machine-text-verified-needs-human-review');assert.equal(getExamAtomAudioPath(au.atoms['flat out'],au.lang),null);
});
test('Manifest, registry, tier totals and pending graph after phase6 exactly match 19 fixes, no new atom count',async()=>{
 const m=read('public/data/library-manifest.json'),{LANGUAGE_REGISTRY,getTotalLibraryAtoms,getTotalLibraryLessons}=await mod('src/core/languageRegistry.ts');assert.equal(m.totalAtoms,30459);assert.equal(m.totalLessons,10196);assert.equal(m.verificationPolicy.compositionPending,687);assert.equal(getTotalLibraryAtoms(),30459);assert.equal(getTotalLibraryLessons(),10196);
 for(const row of m.languages){const d=load(row.id),r=LANGUAGE_REGISTRY.find(x=>x.id===row.id);assert.equal(r.wordCountHint,row.atomCount);assert.equal(r.lessonCountHint,row.lessonCount);assert.equal(row.compositionPending.pendingAtoms,Object.keys(d.atoms).filter(id=>exactComponents(d,id)===null).length)}
 const en=m.languages.find(x=>x.id==='en'),ja=m.languages.find(x=>x.id==='ja');assert.deepEqual([en.tierCounts[1],en.tierCounts[2],ja.tierCounts[1],ja.tierCounts[2]],[2878,1165,1388,901]);const enBook=LANGUAGE_REGISTRY.find(x=>x.id==='en'),jaBook=LANGUAGE_REGISTRY.find(x=>x.id==='ja');assert.match(enBook.tiersVi[0],/2\.878/);assert.match(enBook.tiersVi[1],/1\.165/);assert.match(jaBook.tiersVi[0],/1\.388/);assert.match(jaBook.tiersVi[1],/901/);const html=fs.readFileSync('index.html','utf8'),manifest=fs.readFileSync('public/manifest.webmanifest','utf8');assert.ok(html.includes('30.459')&&html.includes('10.196')&&manifest.includes('30.459')&&manifest.includes('10.196'));
});

test('A2 independent lexical item unlocks after genuine valid A1 mastery in a small future-repaired fixture',()=>{
 const d=load('en'),root=d.atoms.nationality,target=d.atoms.wonderful;
 const fixture={...d,atoms:{nationality:root,wonderful:target},lessons:[
  {id:'valid-a1',r:1,t:1,u:1,tu:1,w:['nationality'],br:[]},
  {id:'valid-a2',r:2,t:1,u:2,tu:1,w:['wonderful'],br:[]}
 ]};
 // The historical two-word subset deliberately omits both curated donor sets. It is structurally independent but cannot produce honest practice, even with an old completed A1 ID.
 const after=snap(['nationality'],['valid-a1'],1234),before=JSON.stringify(after);
 for(const p of [snap([]),after]){
  const state=evaluateLessons(fixture,p,'ring-wave');assert.equal(state.statusByLesson.get('valid-a2'),'locked');
  assert.equal(state.lockReasonByLesson.get('valid-a2'),QUIZ_DONOR_REQUIRED);assert.equal(lessonPrerequisiteIssue(fixture,fixture.lessons[1],new Set(p.verifiedAtoms)),null);
  assert.equal(quizDonorReadinessForProgress(fixture,fixture.lessons[1],p).ready,false);assert.equal(buildZeroLeakQuiz(fixture,fixture.lessons[1],{masteredAtomIds:quizMasteredForLesson(fixture,fixture.lessons[1],p)}).length,0);
 }
 assert.equal(JSON.stringify(after),before);assert.ok(!after.verifiedAtoms.includes('wonderful'));
 // Preserve the rank-independence oracle separately with two complete real canonical uncurated groups (no removing curated metadata or fabricating donors).
 const a1=d.lessons.find(l=>l.id==='r1-t1-u1'),a2=d.lessons.find(l=>l.id==='r2-t1-u264');assert.deepEqual(a1.w,['air','port','sun']);assert.deepEqual(a2.w,['borrow','lend','airline']);
 const simple={...d,atoms:Object.fromEntries([...a1.w,...a2.w].map(id=>[id,d.atoms[id]])),lessons:[a1,a2]};
 assert.ok([...a1.w,...a2.w].every(id=>!simple.atoms[id].studyDistractors));assert.equal(lessonPrerequisiteIssue(simple,a2,new Set()),null);
 const valid=snap(a1.w,[a1.id],1234),unchanged=JSON.stringify(valid),cold=evaluateLessons(simple,snap([]),'ring-wave'),warm=evaluateLessons(simple,valid,'ring-wave');
 assert.equal(cold.statusByLesson.get(a2.id),'available');assert.equal(warm.statusByLesson.get(a2.id),'active');assert.equal(studyGate(simple,a2,new Set(a1.w),warm.statusByLesson),null);
 const quiz=buildZeroLeakQuiz(simple,a2,{masteredAtomIds:quizMasteredForLesson(simple,a2,valid)});assert.equal(quiz.length,6);assert.ok(quiz.every(q=>q.options.every(o=>[...a1.w,...a2.w].includes(o.value))));
 assert.equal(JSON.stringify(valid),unchanged);assert.ok(a2.w.every(id=>!valid.verifiedAtoms.includes(id)));
});


test('All phase5 lesson order/coordinates, audio URL identities and reconciled manifest preserved exactly',()=>{
 const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const compare=(a,b)=>{const aa=[...a].map(x=>x.codePointAt(0)),bb=[...b].map(x=>x.codePointAt(0));for(let i=0;i<Math.min(aa.length,bb.length);i++)if(aa[i]!==bb[i])return aa[i]-bb[i];return aa.length-bb.length;};
 for(const [lang,q] of Object.entries(source.identityDigests)){const d=preCoverageCorpus(preHumanCorpus(load(lang))),old=phase7LessonLayout(d).filter(l=>!q.newLessonIds.includes(l.id));assert.equal(old.length,q.oldLessons);assert.equal(hash(old.map(l=>[l.id,l.r,l.t,l.u,l.tu])),q.oldLessonIdentityOrderSHA256);assert.equal(hash(Object.keys(d.atoms).sort(compare).map(id=>[id,d.atoms[id].a])),q.audioIdentitySHA256);}
 const raw=preCoverageManifestRaw();assert.equal(createHash('sha256').update(raw).digest('hex'),source.audioManifestSHA256);assert.equal(JSON.parse(raw).totalFiles,32545);
 const au=load('en-AU'),old=au.lessons.find(l=>l.id==='r1-t2-u2');assert.deepEqual(old.br,['fair']);assert.deepEqual(old.w,['fair go']);
});
