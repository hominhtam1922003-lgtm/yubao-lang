import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {BLITZ_REVIEW_SIZE,planBlitzReview,buildBlitzProbe,applyRingBlitzPass,cleanShortGloss,evaluateLessons}=await mod('src/core/worldStore.ts');
const LANGS=['zh','en','en-AU','ja','ko','th','de','fr'];
const load=lang=>JSON.parse(fs.readFileSync('public/data/'+lang+'-world-compiled.json','utf8'));
const snap=(ids=[],done=[],extra={})=>({verifiedAtoms:ids,provisionalAtoms:[],demotedAtoms:[],completedLessonIds:done,bookmarkedAtoms:[],blitzRings:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},xp:4321,activeDates:[],todayDate:'',todayLessons:0,...extra});
const roots=(d,r)=>d.lessons.filter(l=>l.t===1&&l.r===r);
const ringMax=d=>Math.max(...d.lessons.map(l=>l.r));
const norm=s=>s.normalize('NFC').toLocaleLowerCase('vi').trim();
test('Fresh, forged completed-only, provisional-only, demoted, and under-20 profiles cannot start review in all eight books, every ring',()=>{
 for(const lang of LANGS){
  const d=load(lang),fresh=snap();
  for(const r of [...new Set(d.lessons.map(x=>x.r))]){
   const rows=roots(d,r),ids=rows.flatMap(l=>l.w);
   const fixtures=[fresh,snap([],rows.map(l=>l.id)),snap([],[],{provisionalAtoms:ids}),snap(ids,[],{demotedAtoms:ids}),snap(ids.slice(0,19)),snap(ids,[],{provisionalAtoms:ids}),snap(['invalid-id'])];
   for(const p of fixtures){
    const old=JSON.stringify(p),plan=planBlitzReview(d,r,p);assert.deepEqual(plan.items,[],lang+' ring '+r);assert.equal(plan.reason,'insufficient-verified');assert.equal(JSON.stringify(p),old);
   }
   assert.deepEqual(buildBlitzProbe(d,r),[]);
   assert.deepEqual(buildBlitzProbe(d,r,20),[]); // obsolete signature fails closed
  }
 }
});
test('Real corpus review pools have exactly twenty unique known targets and four nonambiguous known choices; no later ring or pending sense',()=>{
 for(const lang of LANGS){
  const d=load(lang);
  for(const ring of [1,ringMax(d)]){
   const prior=d.lessons.filter(l=>l.t===1&&l.r<=ring),selected=prior.filter(l=>l.r===ring).slice(0,90);
   const learnedRows=[...prior.filter(l=>l.r<ring),...selected],known=new Set(learnedRows.flatMap(l=>l.w));
   const p=snap([...known],learnedRows.map(l=>l.id)),demoted=[...known].at(-1);
   p.demotedAtoms=[demoted];
   const before=JSON.stringify(p),plan=planBlitzReview(d,ring,p);
   assert.equal(plan.reason,null,lang+' ring '+ring+' '+plan.reason);
   assert.equal(plan.items.length,BLITZ_REVIEW_SIZE);assert.equal(new Set(plan.items.map(i=>i.atomId)).size,20);
   for(const item of plan.items){
    assert.ok(known.has(item.atomId)&&item.atomId!==demoted);assert.equal(item.atom.r,ring);assert.equal(item.atom.t,1);assert.ok(!item.atom.senseReview);
    assert.equal(item.options.length,4);assert.equal(new Set(item.options.map(o=>o.atomId)).size,4);assert.equal(new Set(item.options.map(o=>norm(o.label))).size,4);
    assert.equal(item.options.filter(o=>o.correct).length,1);assert.equal(item.options.find(o=>o.correct).atomId,item.atomId);
    for(const opt of item.options){const a=d.atoms[opt.atomId];assert.ok(known.has(opt.atomId)&&opt.atomId!==demoted);assert.ok(a.r<=ring&&a.t===1&&!a.senseReview);assert.equal(opt.label,cleanShortGloss(a.v));}
   }
   assert.deepEqual(planBlitzReview(d,ring,p),plan);assert.equal(JSON.stringify(p),before);
  }
 }
});
test('Legacy Blitz flag plus old sampled IDs is not independent learning evidence; completed+verified known IDs are eligible without deleting history',()=>{
 for(const lang of LANGS){
  const d=load(lang),r=ringMax(d),rows=roots(d,r),sample=Array.from({length:20},(_,i)=>rows.flatMap(l=>l.w)[Math.floor(i*rows.flatMap(l=>l.w).length/20)]),all=rows.flatMap(l=>l.w);
  const legacy=snap(sample,[],{blitzRings:[r],xp:99,provisionalAtoms:all.filter(k=>!sample.includes(k)),bookmarkedAtoms:[sample[0]]});
  const old=JSON.stringify(legacy),plan=planBlitzReview(d,r,legacy);assert.deepEqual(plan.items,[]);assert.equal(plan.eligible,0);assert.ok(plan.legacyUnconfirmed>0);assert.equal(JSON.stringify(legacy),old);
  // FSRS self-rating alone cannot distinguish old provisional/Blitz knowledge.
  legacy.fsrsDueByAtom[sample[0]]='2027-01-01T00:00:00.000Z';
  assert.equal(planBlitzReview(d,r,legacy).eligible,0);
  // Independent completed lesson record + actual verified ID, even in a flagged ring.
  const done=rows.slice(0,90),known=new Set(done.flatMap(l=>l.w)),mixed=snap([...new Set([...known,...sample])],done.map(l=>l.id),{blitzRings:[r]});
  const mixedPlan=planBlitzReview(d,r,mixed);assert.equal(mixedPlan.items.length,20,lang);
  for(const item of mixedPlan.items){assert.ok(known.has(item.atomId));for(const o of item.options)assert.ok(known.has(o.atomId));}
 }
});
test('Unambiguous review requires enough distinct options; corrected meaning, same gloss overlaps and curated restrictions fail closed',()=>{
 const d=load('en'),l=roots(d,1).slice(0,30),known=l.flatMap(x=>x.w),p=snap(known,l.map(x=>x.id));
 const duplicate={...d,atoms:{...d.atoms}};
 for(const id of known)duplicate.atoms[id]={...duplicate.atoms[id],v:'một nghĩa giống nhau'};
 assert.equal(planBlitzReview(duplicate,1,p).reason,'insufficient-distinct-choices');assert.deepEqual(planBlitzReview(duplicate,1,p).items,[]);
 const held={...d,atoms:{...d.atoms}};
 for(const id of known)held.atoms[id]={...held.atoms[id],senseReview:'corrected-meaning-needs-reassessment'};
 assert.deepEqual(planBlitzReview(held,1,p).items,[]);
 const restricted={...d,atoms:{...d.atoms}};
 for(const id of known)restricted.atoms[id]={...restricted.atoms[id],studyDistractors:[known[0]]};
 assert.equal(planBlitzReview(restricted,1,p).reason,'insufficient-distinct-choices');assert.deepEqual(planBlitzReview(restricted,1,p).items,[]);
});
test('Old or forged Blitz pass API cannot cause any mutation, XP, streak, mastery, provisional, demotion or unlock',()=>{
 for(const lang of LANGS){
  const d=load(lang),r=ringMax(d),ids=roots(d,r).flatMap(l=>l.w).slice(0,20),fresh=snap(),old=snap([ids[0]],[],{blitzRings:[r],provisionalAtoms:[ids[1]],demotedAtoms:[ids[2]],bookmarkedAtoms:[ids[3]],activeDates:['2026-12-25'],xp:99});
  for(const p of [fresh,old]){
   const before=JSON.stringify(p),beforeStatus=evaluateLessons(d,p,'ring-wave').statusByLesson;
   for(const claimed of [[],ids,[...ids,'no-such-id',ids[0]]]){
    const after=applyRingBlitzPass(p,d,r,claimed,lang);assert.equal(after,p);assert.equal(JSON.stringify(after),before);
    assert.deepEqual(evaluateLessons(d,after,'ring-wave').statusByLesson,beforeStatus);
   }
  }
 }
});
test('Quick-review UI uses current mastery, one answer handler, explicit insufficient state and no unlock/award callback',()=>{
 const ui=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(ui,/planBlitzReview\(corpus, blitzRing, progress\)/);
 assert.match(ui,/data-testid="blitz-insufficient"/);assert.match(ui,/data-testid="blitz-review-result"/);assert.match(ui,/data-testid="blitz-legacy-notice"/);
 assert.match(ui,/không cấp XP, không mở tầng/);assert.equal(ui.includes('onBlitzPass'),false);
 assert.equal(app.includes('applyRingBlitzPass'),false);assert.equal(app.includes('handleBlitzPass'),false);
 assert.match(ui,/onClick=\{\(\) => answerBlitz\(idx\)\}/);
});
