import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const b=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/topicTargetRuntime';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/progressFieldCommit';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));
function fixture(){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined'],['moc-thu-auth-vault-v1','other-vault'],['untouched','keep']]);
 let key='',reads=0,writes=0,fault='',hook=null;
 const storage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>{if(k===key){reads++;if(fault==='read'+reads)throw Error('synthetic read fault');if(hook?.phase==='read'+reads){const h=hook;hook=null;h.fn(k)}}return map.get(k)??null;},
 setItem:(k,v)=>{if(k===key){writes++;if(fault==='noop')return;if(fault==='throw')throw Error('quota');map.set(k,v);if(hook?.phase==='write'){const h=hook;hook=null;h.fn(k,v)}return;}map.set(k,v)},removeItem:k=>map.delete(k)};
 globalThis.localStorage=storage;m.initializeStorageOwner();m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-A'});m.setActiveProgressProfileId('default');key=m.storageKeyForLang('zh','default');
 let p=m.loadProgress('zh');for(let i=0;i<5;i++){const l=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;const r=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(r.ok,true,r.reason);p=r.progress;}
 const l=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;assert.equal(l.id,'zh:r1:t1:u6');const raw=JSON.parse(map.get(key));raw.futureExtension={opaque:'keep'};map.set(key,JSON.stringify(raw));
 const context={profileId:'default',lang:'zh',ownerRevision:m.getStorageOwnerRevision(),isCurrent:()=>true,observed:p,lessonId:l.id,mode:'ring-wave'};
 return {map,key,p,l,context,storage,mode:v=>{fault=v;reads=writes=0},hook:(phase,fn)=>{hook={phase,fn}},get reads(){return reads},get writes(){return writes},summary:()=>JSON.parse(map.get(key)),confusion:(expected='四',wrong='一',ctx=context)=>m.recordPersistedConfusion(c,expected,wrong,ctx)};
}
test('two stale tab snapshots: completion6 XP180 survives wrong-answer telemetry; only confusion field changes',()=>{
 const f=fixture();const r=m.completePersistedLesson(c,f.l,'ring-wave','default','zh');assert.equal(r.ok,true);assert.equal(r.progress.xp,180);const before=f.summary();
 const next=f.confusion();assert.ok(next);assert.equal(next.xp,180);assert.equal(next.completedLessonIds.length,6);assert.equal(next.confusionPairs.四.一,1);
 assert.deepEqual(f.summary(),{...before,confusionPairs:{...before.confusionPairs,四:{一:1}}});
 // Another older callback merges its single event into current counter, not the stale full snapshot.
 assert.equal(f.confusion().confusionPairs.四.一,2);assert.equal(f.summary().xp,180);assert.equal(f.map.get('moc-thu-auth-vault-v1'),'other-vault');
});
test('stale wrong answer after reset or erase cannot resurrect any progress; malformed, unknown or off-scope event ignored',()=>{
 const f=fixture();m.resetProgress('zh');const reset=f.map.get(f.key);f.mode('');assert.equal(f.confusion(),null);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),reset);
 f.map.delete(f.key);f.mode('');assert.equal(f.confusion(),null);assert.equal(f.map.has(f.key),false);
 const a=fixture();const raw=a.map.get(a.key);a.mode('');assert.equal(a.confusion('四','forged'),null);assert.equal(a.confusion('前','一'),null);assert.equal(a.confusion('四','前'),null);assert.equal(a.confusion('四','一',{...a.context,isCurrent:()=>false}),null);assert.equal(a.writes,0);assert.equal(a.map.get(a.key),raw);
});
test('confusion fault read1/2/3, quota/noop and concurrent foreign mutation preserve actual progress',()=>{
 const f=fixture(),raw=f.map.get(f.key);
 for(const fault of ['read1','read2','read3','throw','noop']){f.mode(fault);assert.equal(f.confusion(),null,fault);assert.equal(f.map.get(f.key),raw,fault)}
 f.mode('');const foreign=JSON.stringify({...JSON.parse(raw),xp:333});f.hook('read2',k=>f.map.set(k,foreign));assert.equal(f.confusion(),null);assert.equal(f.map.get(f.key),foreign);
 f.map.set(f.key,raw);f.mode('');f.hook('write',k=>f.map.set(k,foreign));assert.equal(f.confusion(),null);assert.equal(f.map.get(f.key),foreign);
});
test('repair telemetry uses fresh actual known choices only, never grants XP/mastery',()=>{
 const f=fixture(),eligible=m.reviewEligibility(c,f.p);const target=[...eligible.known].find(x=>m.buildRepairChoices(c,f.p,x,eligible).length===3);assert.ok(target);
 const wrong=m.buildRepairChoices(c,f.p,target,eligible).find(o=>!o.correct).value;
 const ctx={...f.context,lessonId:undefined};const before=f.summary();const next=f.confusion(target,wrong,ctx);assert.ok(next);assert.equal(next.xp,before.xp);assert.deepEqual(next.verifiedAtoms,before.verifiedAtoms);assert.deepEqual(next.completedLessonIds,before.completedLessonIds);
 assert.equal(f.confusion(target,'前',ctx),null);
});
function atSecond(f,key='zh|travel|前',answer='前'){
 const original=Date.now;let now=original();Date.now=()=>now;
 const t=m.beginTopicTarget(c,key,'default','zh');assert.ok(t.handle,t.reason);
 assert.equal(m.startTopicRecall(c,t.handle,'default','zh').phase,'recall1');assert.equal(m.answerTopicRecall(c,t.handle,'default','zh',answer).phase,'pause');
 now+=m.TOPIC_RECALL_PAUSE_MS+1;assert.equal(m.resumeTopicSecondRecall(c,t.handle,'default','zh').phase,'recall2');
 return {finish:()=>m.answerTopicRecall(c,t.handle,'default','zh',answer),stop:()=>{Date.now=original}};
}
for(const fault of ['read1','read2','read3','throw','noop'])test('actual topic second recall '+fault+' preserves all prior five lessons with no partial proof/UI advance, retry once',()=>{
 const f=fixture(),raw=f.map.get(f.key),t=atSecond(f);
 try{
  f.mode(fault);const bad=t.finish();assert.equal(bad.phase,'recall2');assert.ok(!bad.progress);assert.equal(f.map.get(f.key),raw);
  f.mode('');const done=t.finish();assert.equal(done.phase,'done');assert.equal(done.progress.xp,150);assert.equal(done.progress.completedLessonIds.length,5);assert.equal(done.progress.topicRecallProofs.length,1);
  const saved=f.summary();assert.deepEqual(saved,{...JSON.parse(raw),topicRecallProofs:saved.topicRecallProofs});
  const exact=f.map.get(f.key);assert.equal(t.finish().phase,'done');assert.equal(f.map.get(f.key),exact);
 }finally{t.stop();}
});
test('former fourth-read fault cannot return empty UI; actual durable readback is final progress read',()=>{
 const f=fixture(),t=atSecond(f);try{f.mode('read4');const done=t.finish();assert.equal(done.phase,'done');assert.equal(f.reads,3);assert.equal(done.progress.xp,150);assert.equal(done.progress.topicRecallProofs.length,1);assert.equal(f.summary().xp,150);assert.equal(f.summary().completedLessonIds.length,5);}finally{t.stop();}
});
test('topic stale reset blocks old handle; fresh concurrent completion retained; post-write owner switch rolls back',()=>{
 const f=fixture(),t=atSecond(f);try{m.resetProgress('zh');const raw=f.map.get(f.key);f.mode('');assert.equal(t.finish().phase,'blocked');assert.equal(f.map.get(f.key),raw);assert.equal(f.writes,0);}finally{t.stop();}
 const q=fixture(),u=atSecond(q);try{const r=m.completePersistedLesson(c,q.l,'ring-wave','default','zh');assert.equal(r.ok,true);const before=q.summary();q.mode('');const done=u.finish();assert.equal(done.phase,'done');assert.equal(done.progress.xp,180);assert.deepEqual(q.summary(),{...before,topicRecallProofs:q.summary().topicRecallProofs});}finally{u.stop();}
 const z=fixture(),v=atSecond(z);try{const raw=z.map.get(z.key);z.mode('');z.hook('write',()=>m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-B'}));assert.equal(v.finish().phase,'recall2');assert.equal(z.map.get(z.key),raw);assert.equal(z.map.has(m.storageKeyForLang('zh','default')),false);}finally{v.stop();}
});
test('topic foreign pre/post-write bytes never overwritten or false success, no duplicate proof',()=>{
 const f=fixture(),t=atSecond(f);try{
  const raw=f.map.get(f.key),foreign=JSON.stringify({...JSON.parse(raw),xp:333});
  f.mode('');f.hook('read2',k=>f.map.set(k,foreign));let r=t.finish();assert.equal(r.phase,'recall2');assert.equal(f.map.get(f.key),foreign);
  f.map.set(f.key,raw);f.mode('');f.hook('write',k=>f.map.set(k,foreign));r=t.finish();assert.equal(r.phase,'recall2');assert.match(r.message,/Không xác minh được/);assert.equal(f.map.get(f.key),foreign);
 }finally{t.stop();}
});
test('actual App wrong callbacks use a fresh durable helper outside React updater; topic proof-only commit returns verified pure result',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),rt=fs.readFileSync('src/core/topicTargetRuntime.ts','utf8');
 assert.doesNotMatch(app,/recordConfusionPair\(/);assert.match(app,/onRecordConfusion=\{handleRecordConfusion\}/);assert.match(app,/handleRecordConfusion\(expectedId,wrongId,activeLesson.id\)/);
 const h=app.slice(app.indexOf('const handleRecordConfusion'),app.indexOf('const handleReviewGrade'));
 assert.match(h,/recordPersistedConfusion/);assert.match(h,/if\(next\)setProgress\(next\)/);assert.doesNotMatch(h,/setProgress\(\(prev\)|syncWithWarning/);
 assert.doesNotMatch(rt,/loadProgress\(|saveProgress\(/);assert.match(rt,/commitScopedProgressField\(captured,next,'topicRecallProofs',valid\)/);assert.match(rt,/progress:result.progress/);
});

function freshTopicFixture(){
 const f=fixture();m.resetProgress('zh');m.clearTopicResume('default','zh');return f;
}
for(const kind of ['fresh-reset','fresh-erase','proof-only-reset','proof-only-replace'])test('stale topic attempt after '+kind+' cannot commit or recreate erased proof',()=>{
 const f=freshTopicFixture();
 if(kind.startsWith('proof-only')){const prior=atSecond(f);try{assert.equal(prior.finish().phase,'done');}finally{prior.stop();}}
 const word=kind.startsWith('proof-only')?'右':'前',key='zh|travel|'+word,t=atSecond(f,key,word);
 try{
  if(kind==='fresh-erase'){f.map.delete(f.key);m.clearTopicResume('default','zh');}
  else if(kind==='proof-only-replace'){const p=m.loadProgress('zh');m.saveProgress({...p,topicRecallProofs:[]},'zh');/* checked replace-book backup preserves pilot marker */}
  else{m.resetProgress('zh');m.clearTopicResume('default','zh');}
  const raw=f.map.get(f.key);f.mode('');const r=t.finish();assert.equal(r.phase,'blocked');assert.ok(!r.progress);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),raw);
  if(kind==='fresh-erase')assert.equal(f.map.has(f.key),false);
  else assert.equal(f.summary().topicRecallProofs.length,0);
 }finally{t.stop();}
});
test('reset then reopen same target issues different nonce, old in-memory handle cannot commit or clear newer marker',()=>{
 const f=freshTopicFixture(),old=atSecond(f);try{
  const markerKey=[...f.map.keys()].find(k=>k.includes('moc-thu-topic-target-v1:'));assert.ok(markerKey);const first=f.map.get(markerKey),a=JSON.parse(first);assert.equal(a.attemptId.length,32);
  m.resetProgress('zh');m.clearTopicResume('default','zh');const next=m.beginTopicTarget(c,'zh|travel|前','default','zh');assert.ok(next.handle,next.reason);
  const second=f.map.get(markerKey);assert.notEqual(second,first);assert.notEqual(JSON.parse(second).attemptId,a.attemptId);
  f.mode('');assert.equal(old.finish().phase,'blocked');assert.equal(f.writes,0);assert.equal(f.map.get(markerKey),second);assert.equal(f.summary().topicRecallProofs.length,0);
  assert.equal(m.startTopicRecall(c,next.handle,'default','zh').phase,'recall1');
 }finally{old.stop();}
});
test('another tab opening and completing same target supersedes old attempt, one durable proof only and no XP',()=>{
 const f=freshTopicFixture(),old=atSecond(f);let other;
 try{
  other=atSecond(f);assert.equal(other.finish().phase,'done');const raw=f.map.get(f.key);assert.equal(f.summary().topicRecallProofs.length,1);assert.equal(f.summary().xp,0);
  f.mode('');assert.equal(old.finish().phase,'blocked');assert.equal(f.writes,0);assert.equal(f.map.get(f.key),raw);assert.equal(other.finish().phase,'done');assert.equal(f.map.get(f.key),raw);
 }finally{other?.stop();old.stop();}
});
test('legacy marker reader and reload remain compatible; explicit fresh resume starts study with new nonce, no automatic proof',()=>{
 const f=freshTopicFixture(),t=atSecond(f);try{
  const markerKey=[...f.map.keys()].find(k=>k.includes('moc-thu-topic-target-v1:'));const current=JSON.parse(f.map.get(markerKey));const legacy={anchorKey:current.anchorKey,themeId:current.themeId,fingerprint:current.fingerprint};f.map.set(markerKey,JSON.stringify(legacy));
  assert.deepEqual(m.readTopicResume('default','zh'),legacy);assert.equal(m.validateTopicResume(c,'default','zh',m.loadProgress('zh')).reason,null);
  const newAttempt=m.beginTopicTarget(c,legacy.anchorKey,'default','zh');assert.ok(newAttempt.handle);assert.equal(newAttempt.view.phase,'study');assert.equal(JSON.parse(f.map.get(markerKey)).attemptId.length,32);
  assert.notEqual(JSON.parse(f.map.get(markerKey)).attemptId,current.attemptId);assert.equal(f.summary().topicRecallProofs.length,0);assert.equal(f.summary().xp,0);
  assert.equal(t.finish().phase,'blocked');
 }finally{t.stop();}
});
test('marker removed mid-write by reset/other session never commits proof and never removes a newer marker',()=>{
 const f=freshTopicFixture(),t=atSecond(f);try{
  const markerKey=[...f.map.keys()].find(k=>k.includes('moc-thu-topic-target-v1:')),raw=f.map.get(f.key);f.mode('');
  const newer=JSON.stringify({...JSON.parse(f.map.get(markerKey)),attemptId:'f'.repeat(32)});
  f.hook('write',()=>f.map.set(markerKey,newer));
  const r=t.finish();assert.equal(r.phase,'recall2');assert.equal(f.map.get(f.key),raw);assert.equal(f.map.get(markerKey),newer);assert.equal(f.summary().topicRecallProofs.length,0);
 }finally{t.stop();}
});

test('optional confusion requires genuine observed study evidence; fresh zero-history reset drops stale wrong answer without new progress',()=>{
 const f=freshTopicFixture(),first=c.lessons[0],empty=m.loadProgress('zh'),ctx={...f.context,observed:empty,lessonId:first.id};
 m.resetProgress('zh');const raw=f.map.get(f.key);f.mode('');assert.equal(f.confusion(first.w[0],first.w[1],ctx),null);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),raw);assert.equal(f.summary().xp,0);
 // After a genuine completion it may record a legitimate error, never reward it.
 const firstDone=m.completePersistedLesson(c,first,'ring-wave','default','zh');assert.equal(firstDone.ok,true);const next=m.evaluateLessons(c,firstDone.progress,'ring-wave').nextActiveLesson;
 const current={...ctx,observed:firstDone.progress,lessonId:next.id};assert.ok(f.confusion(next.w[0],first.w[0],current));assert.equal(f.summary().xp,30);
 // Topic-only history also binds the event: if that evidence disappears, drop it.
 const g=freshTopicFixture(),t=atSecond(g);try{const done=t.finish();assert.equal(done.phase,'done');m.resetProgress('zh');const after=g.map.get(g.key);g.mode('');
  assert.equal(g.confusion(first.w[0],first.w[1],{...ctx,ownerRevision:m.getStorageOwnerRevision(),observed:done.progress}),null);assert.equal(g.writes,0);assert.equal(g.map.get(g.key),after);
 }finally{t.stop();}
});
