import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const load=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
async function mod(entry){const r=await build({entryPoints:[entry],bundle:true,write:false,format:'esm',platform:'node'});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));}
const {buildExamPlan}=await mod('src/core/examEngine.ts');
const {buildZeroLeakQuiz}=await mod('src/core/worldStore.ts');
test('Phase3 precisely 403 Japanese character reading references and no Mandarin-shaped phonetics remain',()=>{
 const d=load('ja'),zh=load('zh');
 const reviewed=Object.entries(d.atoms).filter(([,a])=>a.readingReview);
 assert.equal(reviewed.length,403);
 assert.equal(reviewed.filter(([,a])=>a.senseReview).length,186);
 for(const [id,a] of reviewed){
  assert.match(a.p,/[\p{Script=Hiragana}\p{Script=Katakana}]/u,id);
  assert.equal(a.audioReview,'needs-phonetic-verification');
  assert.ok(a.a?.startsWith('/audio/v1/ja/words/'),id);
 }
 const suspect=Object.entries(d.atoms).filter(([k,v])=>!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(v.p)&&(/[āēīōūǖáàǎéèěíìǐóòǒúùǔǘǚǜńňǹ]/iu.test(v.p)||zh.atoms[k]?.p===v.p));
 assert.equal(suspect.length,0);
 assert.match(d.atoms['試'].p,/シ/);assert.match(d.atoms['験'].p,/ケン/);assert.match(d.atoms['石'].p,/セキ/);
 assert.match(d.atoms['餃'].p,/ぎょうざ/);assert.equal(d.atoms['餃'].readingReview,'special-compound');
});
test('Phase3 text learning still generates two questions per word; pending reading not assessed through audio',()=>{
 const d=load('ja'),learned=new Set(Object.keys(d.atoms));
 let affected=0;
 for(const lesson of d.lessons){
   if(!lesson.w.some(k=>d.atoms[k].readingReview))continue;
   affected++;
   const q=buildZeroLeakQuiz(d,lesson,{ageGroup:'adult',masteredAtomIds:learned});
   assert.equal(q.length,lesson.w.length*2,lesson.id);
   for(const z of q.filter(q=>q.kind==='listen-to-hz')){
    assert.ok(!d.atoms[z.atomId].audioReview,lesson.id);
    assert.ok(z.options.every(o=>!d.atoms[o.value].audioReview),lesson.id);
   }
 }
 assert.ok(affected>100);
});
test('Phase3 mock exam excludes pending ambiguous sense and all pending audio',()=>{
 const d=load('ja'),mastered={verifiedAtoms:Object.keys(d.atoms),demotedAtoms:[],completedLessonIds:d.lessons.map(l=>l.id)};
 for(let ring=1;ring<=4;ring++){
  const plan=buildExamPlan(d,mastered,ring,123+ring);
  assert.equal(plan.questions.length,12,String(ring));
  for(const q of plan.questions){
   assert.ok(!d.atoms[q.atomId].senseReview);
   assert.ok(q.options.every(o=>!d.atoms[o.value].senseReview));
   if(q.skill==='listening'){assert.ok(!d.atoms[q.atomId].audioReview);assert.ok(q.options.every(o=>!d.atoms[o.value].audioReview))}
  }
 }
});
test('Phase3 French et/es preserve grammatical senses and est east remains separate',()=>{
 const f=load('fr'); assert.equal(f.atoms.et.p,'/e/');assert.equal(f.atoms.et.v,'và');
 assert.equal(f.atoms.es.p,'/ɛ/');assert.match(f.atoms.es.v,/être/);
 assert.equal(f.atoms.est.p,'/ɛst/');assert.match(f.atoms.est.v,/hướng đông/);
 assert.ok(f.atoms.et.audioReview&&f.atoms.es.audioReview);
});
