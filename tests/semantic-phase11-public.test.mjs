import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {historicalBuild as build,historicalReadFileSync} from './fixtures/tts-policy-historical.mjs';
import {preCoverageCorpus} from './fixtures/coverage-audio-first-legacy-view.mjs';
import {roots11 as ledger,preRoots11Corpus} from './fixtures/semantic-phase11-legacy-view.mjs';
const read=f=>JSON.parse(historicalReadFileSync(f,'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');

const raw=Object.fromEntries(Object.keys(ledger.languages).map(l=>[l,Buffer.from(JSON.stringify(preCoverageCorpus(read('public/data/'+l+'-world-compiled.json'))))]));
const stat=rel=>{const b=historicalReadFileSync('public'+rel);return {sha256:sha(b),bytes:b.length}};
const old=Object.fromEntries(Object.entries(raw).map(([l,b])=>[l,Buffer.from(JSON.stringify(preRoots11Corpus(JSON.parse(b),stat)))])),cur=Object.fromEntries(Object.entries(raw).map(([l,b])=>[l,JSON.parse(b)])),prev=Object.fromEntries(Object.entries(old).map(([l,b])=>[l,JSON.parse(b)]));
const out=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/examEngine';export * from './src/core/audioReviewPolicy';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
const lesson=(c,id)=>c.lessons.find(l=>l.w.includes(id));
const profile=(lang,c,ids)=>({...m.loadProgress(lang),verifiedAtoms:[...new Set(ids)],completedLessonIds:[...new Set(ids.map(id=>lesson(c,id).id))],bookmarkedAtoms:[ids[0]],provisionalAtoms:[],demotedAtoms:[],reassessedSenseKeys:[],xp:1234});
test('Exact four approved records and historical byte hashes; no IDs, lessons, topic flags, bytes or Thai phonetics altered',()=>{
 for(const l of Object.keys(raw)){assert.equal(sha(raw[l]),ledger.languages[l].afterSHA);assert.equal(sha(old[l]),ledger.languages[l].beforeSHA);assert.deepEqual(cur[l].lessons,prev[l].lessons);assert.deepEqual(cur[l].themes,prev[l].themes);assert.deepEqual(Object.keys(cur[l].atoms),Object.keys(prev[l].atoms));}
 for(const x of ledger.changes){const a=cur[x.lang].atoms[x.id];assert.deepEqual(a,x.after);assert.equal(a.a,x.before.a);assert.deepEqual(a.th,x.before.th);assert.equal(a.themeReview,x.before.themeReview);assert.equal(m.isUsableExample(x.id,a),false);if(x.lang==='th'){assert.equal(a.p,x.before.p);assert.equal(a.audioReview,x.before.audioReview);}else assert.ok(m.isAtomAudioPending(a));}
 const bad=structuredClone(cur.th);bad.atoms['เที่ยว'].v+='!';assert.throws(()=>preRoots11Corpus(bad,stat));assert.throws(()=>preRoots11Corpus(cur.th,r=>({...stat(r),bytes:0})));

});
test('All eight actual core closure counts unchanged; no graph migration or new atom/lesson',()=>{
 const expected={zh:[4458,0,4458,13345],en:[1451,101,1350,4016],'en-AU':[527,19,508,1518],ja:[870,421,368,1063],ko:[922,20,902,2706],th:[619,5,614,1838],de:[733,13,720,2161],fr:[616,20,596,1789]};
 for(const [lang,e] of Object.entries(expected)){
  const d=read('public/data/'+lang+'-world-compiled.json'),memo=new Map(),blocked=d.lessons.filter(l=>m.lessonStructuralIssue(d,l,memo)).length,known=new Set(),done=new Set();
  let changed=true;while(changed){changed=false;for(const l of d.lessons)if(!done.has(l.id)&&!m.lessonPrerequisiteIssue(d,l,known,memo)){for(const id of l.w)known.add(id);done.add(l.id);changed=true;}}
  assert.deepEqual([d.lessons.length,blocked,done.size,known.size],e,lang);
 }
 const manifest=read('public/data/library-manifest.json');assert.equal(manifest.totalAtoms,30459);assert.equal(manifest.totalLessons,10196);assert.equal(manifest.verificationPolicy.compositionPending,687);assert.equal(manifest.languages.reduce((n,l)=>n+l.sensePendingReview,0),214);assert.equal(manifest.languages.reduce((n,l)=>n+l.audioPendingReview,0),469);
});
test('Old mastered four roots await current actual sense, no review/exam/Blitz or duplicate XP, audio holds on both hi',()=>{
 for(const x of ledger.changes){memory.clear();const d=cur[x.lang],l=lesson(d,x.id),p=profile(x.lang,d,l.w);p.bookmarkedAtoms=[x.id];p.reassessedSenseKeys=[m.correctedSenseKey(x.id,x.before)];const original=JSON.stringify(p);
  assert.ok(!m.verifiedStudyAtoms(d,p).has(x.id));assert.ok(!m.reviewEligibility(d,p).known.has(x.id));assert.ok(!m.getMasteredExamIds(d,p,l.r).includes(x.id));assert.ok(!m.topicReviewMasteredAtoms(d,p).has(x.id));assert.ok(m.planBlitzReview(d,l.r,p).items.every(z=>z.atomId!==x.id&&z.options.every(o=>o.atomId!==x.id)));assert.equal(JSON.stringify(p),original);
  const quiz=m.buildZeroLeakQuiz(d,l,{ageGroup:'adult',masteredAtomIds:[]}).filter(z=>z.atomId===x.id);assert.equal(quiz.length,2);
  assert.ok(quiz.every(z=>z.atom.v===x.after.v&&z.options.every(o=>l.w.includes(o.value))));
  if(x.lang!=='th')assert.ok(quiz.every(z=>z.kind!=='listen-to-hz'));
  const next=m.completeLesson(p,l,x.lang,d);assert.equal(next.xp,1234);assert.ok(next.bookmarkedAtoms.includes(x.id));assert.ok(m.verifiedStudyAtoms(d,next).has(x.id));assert.ok(next.reassessedSenseKeys.includes(m.correctedSenseKey(x.id,x.after)));assert.ok(!m.verifiedStudyAtoms({...d,atoms:{...d.atoms,[x.id]:{...x.after,v:x.after.v+' changed'}}},next).has(x.id));
 }
});
test('เที่ยว noun/verb reassessed before old ไปเที่ยว can count; no fabricated completion or XP; both true prior components required',()=>{
 memory.clear();const d=cur.th,root=lesson(d,'เที่ยว'),compound=lesson(d,'ไปเที่ยว'),ids=[...root.w,'ไป','ไปเที่ยว'];
 assert.deepEqual(m.exactComponents(d,'ไปเที่ยว'),['ไป','เที่ยว']);assert.ok(d.atoms['เที่ยว'].v.startsWith('chuyến/lượt đi'));
 const p=profile('th',d,ids),original=JSON.stringify(p);assert.ok(m.verifiedStudyAtoms(prev.th,p).has('ไปเที่ยว'));
 const known=m.verifiedStudyAtoms(d,p);assert.ok(!known.has('เที่ยว'));assert.ok(!known.has('ไปเที่ยว'));assert.ok(m.lessonPrerequisiteIssue(d,compound,known));assert.equal(JSON.stringify(p),original);
 const next=m.completeLesson(p,root,'th',d);assert.equal(next.xp,1234);assert.ok(m.verifiedStudyAtoms(d,next).has('เที่ยว'));assert.ok(m.verifiedStudyAtoms(d,next).has('ไปเที่ยว'));
 const freshCompound={...p,completedLessonIds:p.completedLessonIds.filter(id=>id!==compound.id),verifiedAtoms:p.verifiedAtoms.filter(id=>id!=='ไปเที่ยว')};
 const after=m.completeLesson(freshCompound,root,'th',d),state=m.evaluateLessons(d,after,'ring-wave');assert.ok(!m.verifiedStudyAtoms(d,after).has('ไปเที่ยว'));assert.notEqual(state.statusByLesson.get(compound.id),'verified');
 const missing={...after,demotedAtoms:['ไป']};assert.ok(m.lessonPrerequisiteIssue(d,compound,m.verifiedStudyAtoms(d,missing)));
});
