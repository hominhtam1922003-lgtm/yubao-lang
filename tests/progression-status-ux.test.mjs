import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:`export * from './src/core/progressionPresentation'; export {evaluateLessons} from './src/core/worldStore'; export {studyGate,planThemeLessons,masteredAtoms} from './src/core/lessonIntegrity';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const mod=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const atom=(t,parts)=>({t,v:'fixture',p:'fixture',parts,th:['travel']});
const lesson=(id,t,r,w,tu)=>({id,t,r,w,u:tu,tu,br:[],th:'travel'});
const a=lesson('a',1,1,['root-a'],1),b=lesson('b',1,1,['root-b'],2),bad=lesson('bad',2,1,['invalid-secret'],3),c=lesson('c',3,1,['future-secret'],4),d=lesson('d',1,2,['later-secret'],5);
const corpus={lang:'en',atoms:{'root-a':atom(1),'root-b':atom(1),'invalid-secret':atom(2,['root-a','missing-secret']),'future-secret':atom(3,['root-a','root-b']),'later-secret':atom(1)},lessons:[a,b,bad,c,d]};
const progress=(verified=[],extra={})=>({verifiedAtoms:verified,provisionalAtoms:[],demotedAtoms:[],completedLessonIds:[],blitzRings:[],bookmarkedAtoms:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp:0,activeDates:[],todayDate:'2026-12-25',todayLessons:0,todayCompletedIds:[],...extra});
const status=(c,p,mode='ring-wave')=>mod.describeCurriculumStatus(c,p,mod.evaluateLessons(c,p,mode),mode);
test('real gate distinguishes legitimate prior lesson from direct/cascading structural quarantine without exposing lexical IDs',()=>{
 const fresh=progress(),e=mod.evaluateLessons(corpus,fresh,'ring-wave'),s=mod.describeCurriculumStatus(corpus,fresh,e,'ring-wave');
 assert.equal(s.kind,'ready');assert.equal(s.nextSafe.id,'a');assert.equal(s.classify(a),'available');assert.equal(s.classify(b),'prerequisite');assert.equal(s.classify(bad),'review-required');assert.equal(s.classify(c),'review-required');assert.equal(s.classify(d),'review-required');
 for(const l of [b,bad,c,d]) {assert.ok(mod.studyGate(corpus,l,mod.masteredAtoms(fresh),e.statusByLesson));assert.ok(!s.lockMessage(l).includes('secret'));assert.ok(!s.lockMessage(l).includes('root-a'));}
 assert.equal(s.structuralCount,1);assert.equal(s.verifiedCount,0);
});
test('cascade cannot pretend book completed or substitute blitz; safe review only includes actually verified legal lessons',()=>{
 const p=progress(['root-a','root-b'],{provisionalAtoms:['invalid-secret'],completedLessonIds:['bad','c','d'],blitzRings:[1,2]});const original=JSON.stringify(p);const e=mod.evaluateLessons(corpus,p,'ring-wave'),s=mod.describeCurriculumStatus(corpus,p,e,'ring-wave');
 assert.equal(e.nextActiveLesson,null);assert.equal(s.kind,'review-required');assert.equal(s.nextSafe,null);assert.equal(s.verifiedCount,2);assert.deepEqual(s.verifiedReviewIds,['root-a','root-b']);assert.equal(JSON.stringify(p),original);
 const topic=mod.planThemeLessons(corpus,'travel',mod.masteredAtoms(p),e.statusByLesson,'ring-wave',2);assert.equal(topic.starterLesson,null);assert.equal(topic.foundationLesson,null);
});
test('true completion requires all valid lessons mastered and excludes forged completed/provisional/demoted flags',()=>{
 const valid={lang:'en',atoms:{'root-a':atom(1),'root-b':atom(1)},lessons:[a,b]};
 assert.equal(status(valid,progress(['root-a','root-b'])).kind,'complete');
 assert.notEqual(status(valid,progress(['root-a'],{completedLessonIds:['a','b'],provisionalAtoms:['root-b']})).kind,'complete');
 assert.notEqual(status(valid,progress(['root-a','root-b'],{demotedAtoms:['root-b']})).kind,'complete');
 assert.equal(status(corpus,progress(Object.keys(corpus.atoms))).kind,'review-required');
 assert.notEqual(status({...valid,lessons:[]},progress([])).kind,'complete');
});
test('all eight actual corpora: presentation never changes eligible gate, never labels incomplete state complete, and is locale-local',()=>{
 for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){
  const c=JSON.parse(fs.readFileSync(`public/data/${lang}-world-compiled.json`,'utf8'));const p=progress();for(const mode of ['ring-wave','full-tree']){const e=mod.evaluateLessons(c,p,mode),s=mod.describeCurriculumStatus(c,p,e,mode);assert.equal(s.kind,'ready');assert.equal(s.verifiedCount,0);assert.equal(s.nextSafe.id,e.nextActiveLesson.id);for(const l of c.lessons){assert.equal(s.classify(l)==='available',!mod.studyGate(c,l,new Set(),e.statusByLesson),lang+':'+l.id);}}
  const ideal=progress(Object.keys(c.atoms));const e=mod.evaluateLessons(c,ideal,'ring-wave'),s=mod.describeCurriculumStatus(c,ideal,e,'ring-wave');assert.equal(s.kind==='complete',s.structuralCount===0&&s.verifiedCount===c.lessons.length);if(s.structuralCount)assert.equal(s.kind,'review-required');
 }
});
