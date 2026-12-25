import {preHumanCorpus} from './fixtures/ja-human2-legacy-view.mjs';
import {phase8,phase7LessonLayout} from './fixtures/phase8-legacy-view.mjs';
import {preCoverageCorpus,preCoverageManifestRaw} from './fixtures/coverage-audio-first-legacy-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {build} from 'esbuild';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const source=read('tests/fixtures/semantic-health-phase7-public.json'),ledger=source;
const load=l=>read('public/data/'+l+'-world-compiled.json');
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {getMasteredExamIds,buildExamPlan,getExamAtomAudioPath}=await mod('src/core/examEngine.ts');
const {evaluateLessons,buildZeroLeakQuiz,cleanShortGloss}=await mod('src/core/worldStore.ts');
const {exactComponents,lessonPrerequisiteIssue}=await mod('src/core/lessonIntegrity.ts');
const {isAtomAudioPending}=await mod('src/core/audioReviewPolicy.ts');
const snap=(ids,completed=[])=>({verifiedAtoms:[...ids],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:completed,blitzRings:[],fsrsDueByAtom:{},xp:4321,activeDates:[],todayDate:'',todayLessons:0});
test('Phase7 exact source ledger preserves existing nine IDs, valid senses, ranks, parts, history and audio',()=>{
 assert.equal(source.records.length,9);assert.equal(ledger.changes.length,9);
 const ids=new Set(source.records.map(q=>q.lang+':'+q.id));assert.equal(ids.size,9);
 for(const q of source.records){
  const d=load(q.lang),a=d.atoms[q.id],row=ledger.changes.find(c=>c.lang===q.lang&&c.id===q.id);
  assert.ok(row&&a);if(q.lang==='en'&&q.id==='medicine')assert.deepEqual(a,{...row.after,th:[],themeReview:'needs-theme-verification'});else assert.deepEqual(a,row.after);assert.equal(a.v,q.v);
  assert.equal(a.senseReview,'corrected-meaning-needs-reassessment');
  for(const field of ['r','t','a','parts','mc','up','prod','ex','exReview'])assert.deepEqual(a[field],row.before[field],q.id+' changed '+field);
  assert.equal(d.lessons.filter(l=>l.w.includes(q.id)).length,1);assert.equal(d.lessons.find(l=>l.w.includes(q.id)).id,row.lessonId);
  assert.ok(fs.existsSync('public'+a.a.split('?')[0]),q.id+' audio lost');
  assert.ok((a.th??[]).every(t=>d.themes.some(h=>h.id===t)),q.id+' invalid topic');
  assert.ok(a.exReview,'historical example must remain hidden');
  if(a.p!==row.before.p){assert.equal(a.audioReview,'needs-phonetic-verification');assert.equal(getExamAtomAudioPath(a,q.lang),null);assert.equal(isAtomAudioPending(a),true);}
 }
 for(const lang of ['en','en-AU']){const a=load(lang).atoms.flight;assert.match(a.v,/chuyến bay/);assert.match(a.v,/sự bỏ chạy, sự rút chạy/);}
 assert.match(load('en').atoms.medicine.v,/thuốc chữa bệnh.*y học/);assert.match(load('en-AU').atoms.patient.v,/bệnh nhân.*kiên nhẫn/);
 assert.match(load('de').atoms['die Medizin'].v,/y học.*thuốc chữa bệnh/);
 assert.equal(load('ko').atoms['간호사'].v.includes('cá nhám'),false);assert.equal(load('de').atoms['die Krankenschwester'].v.includes('cá nhám'),false);
});
test('Corrected meaning cannot be assessed based on legacy mastery, but does not delete historical records or change gate',()=>{
 for(const q of source.records){
  const d=load(q.lang),row=ledger.changes.find(c=>c.lang===q.lang&&c.id===q.id),a=d.atoms[q.id],l=d.lessons.find(l=>l.id===row.lessonId);
  const before={...d,atoms:{...d.atoms,[q.id]:row.before}};
  const parts=exactComponents(d,q.id)??[];assert.deepEqual(parts,exactComponents(before,q.id)??[]);
  assert.equal(lessonPrerequisiteIssue(d,l,new Set(parts)),lessonPrerequisiteIssue(before,l,new Set(parts)));
  const old=snap([...new Set([...parts,...l.w])],[l.id]);old.bookmarkedAtoms=[q.id];const snapshot=JSON.stringify(old);
  assert.notEqual(evaluateLessons(d,old,'ring-wave').statusByLesson.get(l.id),'verified');
  assert.equal(JSON.stringify(old),snapshot);
  const roots=d.lessons.filter(x=>x.r<=a.r&&x.t===1).flatMap(x=>x.w).slice(-100);
  const progress=snap([...new Set([...parts,...roots,q.id])]);assert.ok(!getMasteredExamIds(d,progress,a.r).includes(q.id),q.id+' corrected legacy meaning is not verified');
  for(const seed of [2,7,23]){
   const plan=buildExamPlan(d,progress,a.r,seed);
   assert.ok(plan.questions.every(z=>z.atomId!==q.id&&z.options.every(o=>o.value!==q.id)),q.id+' legacy sense scored or option');
  }
 }
});
test('Corrected text remains studyable with earlier mastered knowledge and no prior obsolete gloss or phantom audio',()=>{
 for(const q of source.records){
  const d=load(q.lang),row=ledger.changes.find(c=>c.lang===q.lang&&c.id===q.id),a=d.atoms[q.id],l=d.lessons.find(x=>x.id===row.lessonId);
  const earlier=d.lessons.slice(0,d.lessons.indexOf(l)),known=new Set(earlier.flatMap(p=>p.w)),quiz=buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:known});
  const items=quiz.filter(z=>z.atomId===q.id);assert.equal(items.length,2,q.id+' text study still available');
  assert.ok(items.every(x=>x.atom.v===q.v));assert.ok(items.every(x=>x.options.every(o=>l.w.includes(o.value)||known.has(o.value))));
  const guided=items.find(z=>z.kind==='hz-to-vi');if(guided){const correct=guided.options.find(o=>o.correct);assert.equal(correct.label,cleanShortGloss(q.v));assert.equal(correct.value,q.id);}
  if(a.audioReview)assert.ok(items.every(z=>z.kind!=='listen-to-hz'));
 }
});
test('Corrected status preserves full public AU corpus and UI separate from unresolved character readings',()=>{
 for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){
  const d=preCoverageCorpus(preHumanCorpus(load(lang))),h=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.equal(h(phase7LessonLayout(d)),source.identityDigests[lang].lessons);
  assert.equal(h(Object.keys(d.atoms).sort().map(k=>[k,d.atoms[k].a])),source.identityDigests[lang].audio);
 }
 assert.equal(crypto.createHash('sha256').update(preCoverageManifestRaw()).digest('hex'),source.audioManifestSHA256);
 const ui=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 assert.match(ui,/senseReview === 'corrected-meaning-needs-reassessment'/);
 assert.match(ui,/data-testid="meaning-reassessment-pending"/);
 assert.match(ui,/senseReview === 'needs-character-sense-verification'/);
 const m=read('public/data/library-manifest.json');
 assert.equal(m.totalAtoms,30456);assert.equal(m.totalLessons,10193);assert.equal(m.verificationPolicy.compositionPending,687);
});
