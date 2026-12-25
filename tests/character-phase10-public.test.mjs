import {preNew4Corpus} from './fixtures/human-new4-legacy-view.mjs';
import {preJATailCorpus} from './fixtures/ja-tail-audio-legacy-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {character10 as ledger,preCharacter10Corpus} from './fixtures/character-phase10-legacy-view.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')), sha=b=>createHash('sha256').update(b).digest('hex');

const raw=Object.fromEntries(['ja','de'].map(l=>[l,Buffer.from(JSON.stringify(preJATailCorpus(preNew4Corpus(read('public/data/'+l+'-world-compiled.json')))))]));
const stat=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length}};
const old=Object.fromEntries(Object.entries(raw).map(([l,b])=>[l,Buffer.from(JSON.stringify(preCharacter10Corpus(JSON.parse(b),stat)))]));
const current=Object.fromEntries(Object.entries(raw).map(([l,b])=>[l,JSON.parse(b)]));
const historical=Object.fromEntries(Object.entries(old).map(([l,b])=>[l,JSON.parse(b)]));
const out=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/examEngine';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const stats=c=>{
 const memo=new Map(),blocked=c.lessons.filter(l=>m.lessonStructuralIssue(c,l,memo)).length,known=new Set(),done=new Set();
 let changed=true;while(changed){changed=false;for(const l of c.lessons)if(!done.has(l.id)&&!m.lessonPrerequisiteIssue(c,l,known,memo)){for(const id of l.w)known.add(id);done.add(l.id);changed=true;}}
 return [c.lessons.length,blocked,done.size,known.size];
};
test('Exact 16 authorized records, previous hashes, source proof, unchanged IDs, lessons, MP3 and all other fields',()=>{
 for(const l of ['ja','de']){assert.equal(sha(raw[l]),ledger.languages[l].afterSHA);assert.equal(sha(old[l]),ledger.languages[l].beforeSHA);assert.deepEqual(current[l].lessons,historical[l].lessons);assert.deepEqual(current[l].themes,historical[l].themes);}
 assert.equal(ledger.changes.filter(x=>x.lang==='ja').length,15);
 for(const x of ledger.changes){assert.deepEqual(current[x.lang].atoms[x.id],x.after);assert.equal(x.before.a,x.after.a);assert.equal(x.before.p,x.after.p);assert.equal(x.before.audioReview,x.after.audioReview);assert.equal(x.before.readingReview,x.after.readingReview);assert.equal(m.isUsableExample(x.id,x.after),false);}
 const bad=structuredClone(current.ja);bad.atoms['発'].v+='!';assert.throws(()=>preCharacter10Corpus(bad,stat));
 assert.throws(()=>preCharacter10Corpus(current.ja,r=>({...stat(r),bytes:0})));

});
test('Actual core all eight structural closure counts, prior JA and DE exact comparison, no unrelated graph changes',()=>{
 const expected={zh:[4458,0,4458,13345],en:[1451,101,1350,4016],'en-AU':[527,19,508,1518],ja:[870,421,368,1063],ko:[922,20,902,2706],th:[619,5,614,1838],de:[733,13,720,2161],fr:[616,20,596,1789]};
 for(const [lang,e] of Object.entries(expected)){const c=read('public/data/'+lang+'-world-compiled.json');assert.deepEqual(stats(c),e,lang);}
 assert.deepEqual(stats(historical.ja),[870,463,347,1000]);assert.deepEqual(stats(historical.de),[732,14,718,2156]);
});
test('Returning JA profile has historical XP, bookmarks, IDs but must genuinely reassess each exact revised meaning; no duplicate XP or old key transfer',()=>{
 const c=current.ja;
 for(const x of ledger.changes.filter(x=>x.lang==='ja')){
  const l=c.lessons.find(l=>l.id===x.lessonId);
  const p={...m.loadProgress('ja'),verifiedAtoms:[...l.w],completedLessonIds:[l.id],bookmarkedAtoms:[x.id],xp:1234,reassessedSenseKeys:[m.correctedSenseKey(x.id,x.before)]};
  const saved=JSON.stringify(p);assert.ok(!m.verifiedStudyAtoms(c,p).has(x.id));assert.ok(!m.reviewEligibility(c,p).known.has(x.id));
  assert.equal(JSON.stringify(p),saved);
  if(m.lessonStructuralIssue(c,l))continue; // still-pending sibling cannot be unlocked by this change.
  const next=m.completeLesson(p,l,'ja',c);assert.equal(next.xp,1234);assert.ok(next.bookmarkedAtoms.includes(x.id));assert.ok(m.verifiedStudyAtoms(c,next).has(x.id));assert.ok(next.reassessedSenseKeys.includes(m.correctedSenseKey(x.id,x.after)));assert.ok(m.verifiedStudyAtoms(c,m.loadProgress('ja')).has(x.id));
  assert.ok(!m.verifiedStudyAtoms({...c,atoms:{...c.atoms,[x.id]:{...x.after,v:x.after.v+' changed'}}},next).has(x.id));
 }
});
test('German phrase needs BOTH actual roots and keeps legacy identifier; no new audio or invented options',()=>{
 const c=current.de,l=c.lessons.find(x=>x.w.includes('Alles klar!'));
 assert.deepEqual(m.exactComponents(c,'Alles klar!'),['alles','klar']);
 for(const p of ['alles','klar'])assert.ok(m.lessonPrerequisiteIssue(c,l,new Set([p])));
 const set=new Set(Object.keys(c.atoms));assert.equal(m.lessonPrerequisiteIssue(c,l,set),null);
 const q=m.buildZeroLeakQuiz(c,l,{ageGroup:'adult',masteredAtomIds:new Set(['alles','klar'])});assert.ok(q.length);assert.ok(q.every(z=>z.options.every(o=>['alles','klar',...l.w].includes(o.value))));
});
