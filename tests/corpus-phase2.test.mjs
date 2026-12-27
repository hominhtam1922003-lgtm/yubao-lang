import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const load=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
async function mod(entry){const r=await build({entryPoints:[entry],bundle:true,write:false,format:'esm',platform:'node'});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));}
const {buildExamPlan}=await mod('src/core/examEngine.ts');
const {buildZeroLeakQuiz}=await mod('src/core/worldStore.ts');
const {exactComponents}=await mod('src/core/lessonIntegrity.ts');
test('Phase2 corrected meaning without conflating homographs',()=>{
 const ko=load('ko'),th=load('th'),fr=load('fr');
 assert.match(ko.atoms['그'].v,/đó, kia/); assert.equal(ko.atoms['네'].v,'bốn');assert.match(ko.atoms['내'].v,/dòng suối/);
 assert.match(th.atoms['โอเค'].v,/đồng ý/);assert.match(th.atoms['สวัสดี'].v,/xin chào/);assert.match(th.atoms['นั่น'].v,/đó, kia/);assert.equal(th.atoms['ไหม'].v,'con tằm');
 assert.match(fr.atoms.travailler.v,/làm việc/);assert.match(fr.atoms['désolé'].v,/xin lỗi/);assert.match(fr.atoms.louer.v,/ca ngợi/);assert.match(fr.atoms.est.v,/hướng đông/);
 assert.equal(fr.atoms.est.p,'/ɛst/');assert.equal(fr.atoms.est.audioReview,'needs-phonetic-verification');
});
test('Phase2 explicit prerequisite chain uses lower-tier earlier component',()=>{
 const c=load('zh'); assert.deepEqual(exactComponents(c,'火车站'),['火车','站']);assert.deepEqual(exactComponents(c,'海水'),['海','水']);
 const pos=new Map(c.lessons.flatMap((l,i)=>l.w.map(k=>[k,i])));
 for(const k of ['火车站','海水','书包','电灯'])for(const p of exactComponents(c,k))assert.ok(pos.get(p)<pos.get(k));
 assert.deepEqual(c.atoms['书包'].th,['study']);
});
test('Phase2 pronunciation review never selected for listening target/distractor',()=>{
 for(const l of ['en','en-AU','fr','de']){
  const d=load(l),verifiedAtoms=Object.keys(d.atoms),progress={verifiedAtoms,demotedAtoms:[],completedLessonIds:d.lessons.map(l=>l.id)};
  for(let seed=1;seed<5;seed++){
   const plan=buildExamPlan(d,progress,1,seed);
   assert.equal(plan.questions.length,12,l);
   for(const q of plan.questions.filter(q=>q.skill==='listening')) {
    assert.ok(!d.atoms[q.atomId]?.audioReview,l+q.atomId);
    for(const o of q.options)assert.ok(!d.atoms[o.value]?.audioReview,l+o.value);
   }
  }
 }
});
test('Approved public corpus release preserves exact totals and pending review metadata',()=>{
 const manifest=JSON.parse(fs.readFileSync('public/data/library-manifest.json','utf8'));
 assert.equal(manifest.totalAtoms,30459);
 let pending=0;
 for(const meta of manifest.languages){const d=load(meta.id);assert.equal(Object.keys(d.atoms).length,meta.atomCount);const count=Object.values(d.atoms).filter(a=>a.audioReview).length;assert.equal(count,meta.audioPendingReview);pending+=count;}
 assert.equal(pending,469+9+1); // exact later DE wrong-article pending event
});
test('Phase2 review candidate is substituted with meaning task in lesson quiz',()=>{
 const c=load('fr'),base=c.lessons.find(l=>l.w.includes('est')),id=base.w.find(k=>!c.atoms[k].audioReview);
 const lesson={...base,w:[id,id,'est']}; // force the reviewed audio item into guided-listen slot
 const quiz=buildZeroLeakQuiz(c,lesson,new Set(Object.keys(c.atoms)));
 const qs=Array.isArray(quiz)?quiz:quiz.questions||quiz.guidedRound||[];
 assert.ok(qs.length>0);
 assert.ok(!qs.some(q=>q.kind==='listen-to-hz'&&q.atomId==='est'));
});
