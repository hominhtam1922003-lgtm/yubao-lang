import {preCoverageCorpus} from './fixtures/coverage-audio-first-legacy-view.mjs';
import {preRoots11Corpus} from './fixtures/semantic-phase11-legacy-view.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {historicalBuild as build,historicalReadFileSync} from './fixtures/tts-policy-historical.mjs';
import {preSemantic9Corpus,semantic9 as ledger} from './fixtures/semantic-phase9-ten-legacy-view.mjs';
const read=p=>JSON.parse(historicalReadFileSync(p,'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');

const langs=Object.keys(ledger.languages),raw=Object.fromEntries(langs.map(l=>[l,historicalReadFileSync('public/data/'+l+'-world-compiled.json')]));
const observe=rel=>{const b=historicalReadFileSync('public'+rel);return {sha256:sha(b),bytes:b.length};};
const corpora=Object.fromEntries(langs.map(l=>[l,preCoverageCorpus(JSON.parse(raw[l]))]));
const before=Object.fromEntries(langs.map(l=>[l,preSemantic9Corpus(corpora[l])]));
const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/examEngine';export * from './src/core/audioReviewPolicy';export * from './src/core/adaptiveEngine';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const pending=new Set(ledger.changes.map(x=>x.lang+'\0'+x.id));
const snap=(ids,lessons)=>({verifiedAtoms:[...ids],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:lessons.map(l=>l.id),blitzRings:[],bookmarkedAtoms:[...ids].slice(0,1),fsrsDueByAtom:{},xp:543,activeDates:[],todayDate:'',todayLessons:0});
test('Exact ten semantic records, two changed phonetics guarded, prior corpus bytes reconstruct and no other fields/lesson/graph/topic/clip changed',()=>{
 assert.equal(ledger.changes.length,10);assert.equal(pending.size,10);
 for(const l of langs){assert.equal(sha(JSON.stringify(preRoots11Corpus(corpora[l]))),ledger.languages[l].afterSHA);assert.equal(sha(JSON.stringify(before[l])),ledger.languages[l].beforeSHA);assert.deepEqual(corpora[l].lessons,before[l].lessons);assert.deepEqual(corpora[l].themes,before[l].themes);}
 for(const x of ledger.changes){
  const a=corpora[x.lang].atoms[x.id],l=corpora[x.lang].lessons.find(z=>z.w.includes(x.id));assert.deepEqual(a,x.after);assert.equal(l.id,x.lessonId);
  const old=before[x.lang].atoms[x.id];assert.deepEqual(old,x.before);
  for(const k of ['a','parts','r','t','ex','exReview','th','themeReview','rad','mc','prod','up'])assert.deepEqual(a[k],old[k],x.id+' '+k);
  assert.equal(a.senseReview,'corrected-meaning-needs-reassessment');assert.ok(a.exReview);
  if(a.p!==old.p){assert.equal(a.audioReview,'needs-phonetic-verification');assert.equal(m.getExamAtomAudioPath(a,x.lang),null);assert.ok(m.isAtomAudioPending(a));}
 }
 assert.deepEqual(ledger.changes.filter(x=>x.before.p!==x.after.p).map(x=>x.lang+'/'+x.id),['en-AU/bye','en/surgery']);
 const lib=read('public/data/library-manifest.json');assert.equal(lib.totalAtoms,30459);assert.equal(lib.totalLessons,10196);assert.equal(lib.verificationPolicy.compositionPending,687);
 assert.equal(lib.verificationPolicy.themePendingVerification,12450);assert.equal(lib.languages.reduce((n,l)=>n+l.sensePendingReview,0),214);assert.equal(lib.languages.reduce((n,l)=>n+l.audioPendingReview,0),469);
});
test('Historical proof rejects partial/extra change, altered clip, exact prior topic proof remains intact',()=>{
 const x=ledger.changes[0],mutate=fn=>{const d=structuredClone(corpora[x.lang]);fn(d);return d;};
 for(const fn of [d=>delete d.atoms[x.id].senseReview,d=>{d.atoms[x.id].p+='!'},d=>{d.atoms[x.id].th=['health']},d=>{d.lessons[0].u++},d=>{d.atoms[x.id].v+='!'}])assert.throws(()=>preSemantic9Corpus(mutate(fn)));
 assert.throws(()=>preSemantic9Corpus(corpora[x.lang],rel=>({...observe(rel),bytes:0})));
});
test('All ten corrected entries withheld from formal exam, scored review/repair, and Blitz target/options; true prior mastery/history untouched',()=>{
 for(const lang of langs){
  const d=corpora[lang],rows=ledger.changes.filter(x=>x.lang===lang),bad=new Set(rows.map(x=>x.id));
  const ids=new Set(Object.keys(d.atoms));const p=snap(ids,d.lessons),saved=JSON.stringify(p);
  const elig=m.reviewEligibility(d,p);
  for(const row of rows){
   assert.ok(!elig.known.has(row.id));assert.ok(!elig.recoverable.has(row.id));assert.deepEqual(m.buildRepairChoices(d,p,row.id,elig),[]);
   assert.equal(m.reviewAtomFsrs(p,row.id,'good',lang,new Date(),d).next,p);
   const l=d.lessons.find(l=>l.id===row.lessonId);
   const parts=m.exactComponents(d,row.id)??[];
   assert.deepEqual(parts,m.exactComponents(before[lang],row.id)??[]);
   assert.equal(m.lessonPrerequisiteIssue(d,l,new Set(parts)),m.lessonPrerequisiteIssue(before[lang],l,new Set(parts)));
  }
  for(const ring of [...new Set(rows.map(x=>x.after.r))]){
   // Real data and extensive actual historically completed/verified pool; not real user data.
   const exam=m.buildExamPlan(d,p,ring,42);
   assert.ok(exam.questions.every(q=>!bad.has(q.atomId)&&q.options.every(o=>!bad.has(o.value))));
   const blitz=m.planBlitzReview(d,ring,p);
   assert.ok(blitz.items.every(q=>!bad.has(q.atomId)&&q.options.every(o=>!bad.has(o.atomId))));
  }
  assert.equal(JSON.stringify(p),saved);
 }
});
test('Ten corrected current teaching items still have corrected text and no untaught options; old example/audio mismatch not exposed',()=>{
 for(const x of ledger.changes){
  const d=corpora[x.lang],l=d.lessons.find(z=>z.id===x.lessonId);
  const earlier=new Set(d.lessons.slice(0,d.lessons.indexOf(l)).flatMap(z=>z.w));
  const quiz=m.buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:earlier});
  const q=quiz.filter(z=>z.atomId===x.id);assert.equal(q.length,2,x.id);
  assert.ok(q.every(z=>z.atom.v===x.after.v&&z.options.every(o=>l.w.includes(o.value)||earlier.has(o.value))));
  const meaning=q.find(z=>z.kind==='hz-to-vi');if(meaning)assert.equal(meaning.options.find(o=>o.correct).label,m.cleanShortGloss(x.after.v));
  if(x.after.audioReview)assert.ok(q.every(z=>z.kind!=='listen-to-hz'));
 }
});
