import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const out=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/resumeStore';export * from './src/core/examEngine';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const atom=(r,t,v,extra={})=>({r,t,v,p:v,...extra});
const lesson=(id,r,t,w,u)=>({id,r,t,w,u,tu:u,br:[]});
const a=lesson('a',1,1,['a'],1),b=lesson('b',1,1,['b'],2),unrelated=lesson('unrelated',2,1,['x'],3),ab=lesson('ab',1,2,['ab'],4),abc=lesson('abc',2,3,['abx'],5),bad=lesson('bad',1,2,['broken'],6),amb=lesson('amb',1,1,['amb'],7),corrected=lesson('sense',1,1,['sense'],8);
const d={lang:'en',atoms:{a:atom(1,1,'one'),b:atom(1,1,'two'),x:atom(2,1,'third'),ab:atom(1,2,'one two',{parts:['a','b']}),abx:atom(2,3,'three combined',{parts:['ab','x']}),broken:atom(1,2,'broken',{parts:['a','missing']}),amb:atom(1,1,'ambiguous',{senseReview:'needs-character-sense-verification'}),sense:atom(1,1,'new meaning',{senseReview:'corrected-meaning-needs-reassessment'})},lessons:[a,b,unrelated,ab,abc,bad,amb,corrected]};
const initial=()=>{storage.clear();return m.loadProgress('en')};
const state=(c,p)=>m.evaluateLessons(c,p,'ring-wave');
const gate=(c,p,l)=>m.studyGate(c,l,m.verifiedStudyAtoms(c,p),state(c,p).statusByLesson);
test('Specific dependency, no unrelated tier/ring locks, forged completion or raw IDs do not create mastery',()=>{
 let p=initial();assert.equal(state(d,p).nextActiveLesson.id,'a');for(const l of [a,b,unrelated,corrected])assert.equal(gate(d,p,l),null);for(const l of [ab,abc,bad,amb])assert.ok(gate(d,p,l));
 const fake={...p,verifiedAtoms:['a','b','ab','x','abx','amb','missing'],completedLessonIds:['abc']};assert.equal(m.verifiedStudyAtoms(d,fake).size,0);assert.ok(gate(d,fake,abc));
 p=m.completeLesson(p,b,'en',d);assert.equal(p.xp,30);assert.ok(gate(d,p,ab));
 p=m.completeLesson(p,a,'en',d);assert.equal(gate(d,p,ab),null);assert.ok(gate(d,p,abc));p=m.completeLesson(p,ab,'en',d);p=m.completeLesson(p,unrelated,'en',d);assert.equal(gate(d,p,abc),null);
 p=m.completeLesson(p,abc,'en',d);assert.ok(m.verifiedStudyAtoms(d,p).has('abx'));assert.equal(p.xp,150);
 const dem={...p,demotedAtoms:['a']};assert.ok(!m.verifiedStudyAtoms(d,dem).has('abx'));assert.ok(gate(d,dem,abc));assert.equal(gate(d,dem,unrelated),null);
 const prov={...p,provisionalAtoms:['a']};assert.ok(!m.verifiedStudyAtoms(d,prov).has('abx'));assert.ok(gate(d,prov,abc));assert.equal(m.completeLesson(dem,abc,'en',d),dem);
 const newer={...d,atoms:{...d.atoms,new:atom(1,1,'unrelated new')},lessons:[lesson('new',1,1,['new'],0),...d.lessons]};assert.ok(m.verifiedStudyAtoms(newer,p).has('abx'));assert.equal(state(newer,p).nextActiveLesson.id,'new');
});
test('Historical corrected meaning stays recorded but requires actual reassessment without duplicate XP or formal claim',()=>{
 const p={...initial(),verifiedAtoms:['sense'],completedLessonIds:['sense'],xp:200};assert.ok(!m.verifiedStudyAtoms(d,p).has('sense'));assert.equal(gate(d,p,corrected),null);
 const after=m.completeLesson(p,corrected,'en',d);assert.equal(after.xp,200);assert.ok(m.verifiedStudyAtoms(d,after).has('sense'));assert.deepEqual(after.reassessedSenseKeys,[m.correctedSenseKey('sense',d.atoms.sense)]);assert.ok(m.reviewEligibility(d,after).known.has('sense'));
 assert.equal(m.buildExamPlan(d,after,1,0).questions.length,0);assert.ok(!m.verifiedStudyAtoms({...d,atoms:{...d.atoms,sense:{...d.atoms.sense,v:'revised again'}}},after).has('sense'));
 assert.ok(m.verifiedStudyAtoms(d,m.loadProgress('en')).has('sense'));assert.ok(!p.reassessedSenseKeys?.length);
});
test('Eight exact corpora: all currently available fresh lessons legal, no fresh exam/review, every blocked composition is still blocked',()=>{
 for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){
 const c=JSON.parse(fs.readFileSync('public/data/'+lang+'-world-compiled.json','utf8')),p=initial(),e=state(c,p),known=m.verifiedStudyAtoms(c,p);
 assert.equal(known.size,0);assert.equal(m.reviewEligibility(c,p).known.size,0);assert.equal(m.buildExamPlan(c,p,4,1).questions.length,0);
 for(const l of c.lessons){const ready=['available','active'].includes(e.statusByLesson.get(l.id));assert.equal(ready,!m.studyGate(c,l,known,e.statusByLesson),lang+':'+l.id);if(ready)assert.ok(l.w.every(id=>m.exactComponents(c,id)?.length===0));}
 }
});
test('Lone-option questions require exact typed lexical response, never silent one-click mastery or hint',()=>{
 const c={lang:'ja',atoms:{'駅':atom(1,1,'nhà ga')},lessons:[lesson('station',1,1,['駅'],1)]};
 for(const ageGroup of ['kid','adult']){
   const qs=m.buildZeroLeakQuiz(c,c.lessons[0],{ageGroup,masteredAtomIds:[]});assert.equal(qs.length,2);assert.ok(qs.every(q=>q.kind==='vi-to-hz'&&q.mandatoryTyping&&q.options.length===0));
   assert.ok(qs.every(q=>!q.typingPrompt.includes('駅')));
 }
 assert.equal(m.exactTypedRecall('駅','駅'),true);assert.equal(m.exactTypedRecall('eki','駅'),false);
 assert.equal(m.exactTypedRecall('café','café'),true);assert.equal(m.exactTypedRecall('cafe','café'),false);
 assert.equal(m.exactTypedRecall('か','が'),false);assert.equal(m.exactTypedRecall('Cafe','cafe'),false);
 const ui=fs.readFileSync('src/book/LessonSpread.tsx','utf8');assert.match(ui,/mandatory-recall-veil/);assert.match(ui,/q\.mandatoryTyping \? exactTypedRecall/);assert.match(ui,/!q\.mandatoryTyping && !answered/);assert.match(ui,/q\.mandatoryTyping \|\| \(q\.scaffold/);assert.match(ui,/q\.mandatoryTyping && !fromTyping/);
});
