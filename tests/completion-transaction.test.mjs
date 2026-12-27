import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const corpus=lang=>JSON.parse(fs.readFileSync('public/data/'+lang+'-world-compiled.json','utf8'));
const c=corpus('zh');
function fixture(lang='zh',pid='default'){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined'],['moc-thu-auth-vault-v1','untouched-vault'],['other-key','untouched']]);
 let fault='',reads=0,writes=0,hook=null,key='';
 const storage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>{if(k===key){reads++;if(fault==='read'+reads)throw Error('transient getItem');if(hook?.phase==='read'+reads){const h=hook;hook=null;h.fn(k)}}return map.get(k)??null;},
  setItem:(k,v)=>{if(k===key){writes++;if(fault==='throw')throw Error('quota');if(fault==='noop')return;map.set(k,v);if(hook?.phase==='write'){const h=hook;hook=null;h.fn(k,v)}return;}map.set(k,v);},
  removeItem:k=>map.delete(k)};
 globalThis.localStorage=storage;m.initializeStorageOwner();m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-completion-A'});m.setActiveProgressProfileId(pid);
 key=m.storageKeyForLang(lang,pid);
 const context={ownerRevision:m.getStorageOwnerRevision(),isCurrent:()=>true};
 const run=(lesson,data=c,extra=context)=>{reads=writes=0;return m.completePersistedLesson(data,lesson,'ring-wave',pid,lang,extra)};
 return {map,key,context,storage,run,get reads(){return reads},get writes(){return writes},mode:v=>{fault=v},hook:(phase,fn)=>{hook={phase,fn};}};
}
function firstFive(f){
 let p=m.loadProgress('zh');
 for(let i=0;i<5;i++){const l=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;const r=f.run(l);assert.equal(r.ok,true,r.reason);p=r.progress;}
 assert.equal(p.xp,150);assert.equal(p.completedLessonIds.length,5);
 const lesson=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;assert.equal(lesson.id,'zh:r1:t1:u6');assert.deepEqual(lesson.w,['四','五','六']);
 const old=JSON.parse(f.map.get(f.key));old.futureExtension={keep:['opaque']};f.map.set(f.key,JSON.stringify(old));return {p,lesson,raw:f.map.get(f.key)};
}
test('exact actual P0: transient second-read throw on lesson6 leaves prior five completed records/XP150, normal retry advances to XP180 and no duplicate',()=>{
 const f=fixture();const {p,lesson,raw}=firstFive(f);
 f.mode('read2');let r=f.run(lesson);assert.equal(r.ok,false);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),raw);
 f.mode('');r=f.run(lesson);assert.equal(r.ok,true,r.reason);assert.equal(r.xp,30);assert.equal(r.progress.xp,180);assert.deepEqual(r.progress.completedLessonIds,[...p.completedLessonIds,lesson.id]);
 assert.deepEqual(JSON.parse(f.map.get(f.key)).futureExtension,{keep:['opaque']});
 const again=f.run(lesson);assert.equal(again.ok,true);assert.equal(again.xp,0);assert.equal(again.progress.xp,180);assert.equal(again.progress.completedLessonIds.length,6);
 assert.equal(f.map.get('moc-thu-auth-vault-v1'),'untouched-vault');
});
for(const fault of ['read1','read2','read3','throw','noop'])test('completion '+fault+' fails closed with exact prior bytes, no lost record or XP',()=>{
 const f=fixture();const {lesson,raw}=firstFive(f);f.mode(fault);const r=f.run(lesson);
 assert.equal(r.ok,false);assert.ok(!('progress'in r));assert.ok(!('xp'in r));assert.equal(f.map.get(f.key),raw);assert.equal(f.map.get('other-key'),'untouched');
});
test('malformed progress, malformed cards/proofs and forged lesson scope reject without write',()=>{
 const f=fixture();const {lesson,raw}=firstFive(f),old=JSON.parse(raw);
 for(const bad of ['{broken',JSON.stringify({...old,xp:'150'}),JSON.stringify({...old,completedLessonIds:null}),JSON.stringify({...old,fsrsDueByAtom:[]}),JSON.stringify({...old,fsrsCardsByAtom:{'四':{due:'invalid'}}}),JSON.stringify({...old,topicRecallProofs:[{}]})]){
  f.map.set(f.key,bad);assert.equal(f.run(lesson).ok,false);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),bad);
 }
 f.map.set(f.key,raw);assert.equal(f.run({...lesson,w:['unrelated']}).ok,false);assert.equal(f.writes,0);
 assert.equal(f.run(lesson,c,{...f.context,isCurrent:()=>false}).ok,false);assert.equal(f.writes,0);
});
test('pre-write fresh foreign bytes never overwritten; post-write replacement is not rolled back over independent writer',()=>{
 const f=fixture();const {lesson,raw}=firstFive(f),other=JSON.stringify({...JSON.parse(raw),xp:333});
 f.hook('read2',k=>f.map.set(k,other));let r=f.run(lesson);assert.equal(r.ok,false);assert.equal(f.writes,0);assert.equal(f.map.get(f.key),other);
 f.map.set(f.key,raw);f.hook('write',k=>f.map.set(k,other));r=f.run(lesson);assert.equal(r.ok,false);assert.match(r.reason,/Không xác minh được/);assert.equal(f.map.get(f.key),other);
});
test('owner/profile transition before and after write or mutating throw cannot leak progress or grant XP',()=>{
 const f=fixture();const {lesson,raw}=firstFive(f);
 f.hook('write',()=>{throw Error('mutated then failed')});assert.equal(f.run(lesson).ok,false);assert.equal(f.map.get(f.key),raw);
 f.hook('write',()=>m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-completion-B'}));assert.equal(f.run(lesson).ok,false);assert.equal(f.map.get(f.key),raw);
 const b=m.storageKeyForLang('zh','default');assert.notEqual(b,f.key);assert.equal(f.map.has(b),false);
 const q=fixture();const second=firstFive(q);q.hook('write',()=>m.setActiveProgressProfileId('child-B'));assert.equal(q.run(second.lesson).ok,false);assert.equal(q.map.get(q.key),second.raw);assert.equal(q.map.has(m.storageKeyForLang('zh','child-B')),false);
});
test('actual approved English alias migration is part of completion; known-only demotion stays and extension data retained',()=>{
 const en=corpus('en'),f=fixture('en');assert.equal(m.confirmCanonicalEnglishCorpus(en),true);
 const baseline={...m.decodeProgressSnapshot({}),verifiedAtoms:['monday'],demotedAtoms:['monday'],bookmarkedAtoms:['monday'],futureExtension:'keep'};
 f.map.set(f.key,JSON.stringify(baseline));
 const lesson=en.lessons.find(l=>l.t===1&&l.r===1&&!l.w.some(id=>id==='Monday')&&!m.studyGate(en,l,m.verifiedStudyAtoms(en,m.decodeProgressSnapshot({})),m.evaluateLessons(en,m.decodeProgressSnapshot({}),'ring-wave').statusByLesson));assert.ok(lesson);
 f.mode('noop');let r=f.run(lesson,en);assert.equal(r.ok,false);assert.equal(f.map.get(f.key),JSON.stringify(baseline));
 f.mode('');r=f.run(lesson,en);assert.equal(r.ok,true,r.reason);const p=JSON.parse(f.map.get(f.key));assert.ok(p.verifiedAtoms.includes('Monday'));assert.ok(p.demotedAtoms.includes('Monday'));assert.ok(p.bookmarkedAtoms.includes('Monday'));assert.ok(!p.verifiedAtoms.includes('monday'));assert.equal(p.futureExtension,'keep');assert.equal(r.xp,30);
});
test('actual approved German alias only migrates old ID, preserves demotion, does not grant new sense or extra XP',()=>{
 const de=corpus('de'),f=fixture('de');assert.equal(m.confirmCanonicalGermanCorpus(de),true);
 const old='die Mitglied',current='das Mitglied';const baseline={...m.decodeProgressSnapshot({}),verifiedAtoms:[old],demotedAtoms:[old],bookmarkedAtoms:[old],futureExtension:'keep'};
 f.map.set(f.key,JSON.stringify(baseline));
 const fresh=m.decodeProgressSnapshot({}),lesson=de.lessons.find(l=>l.t===1&&l.r===1&&!l.w.includes(current)&&!m.studyGate(de,l,m.verifiedStudyAtoms(de,fresh),m.evaluateLessons(de,fresh,'ring-wave').statusByLesson));assert.ok(lesson);
 f.mode('throw');let r=f.run(lesson,de);assert.equal(r.ok,false);assert.equal(f.map.get(f.key),JSON.stringify(baseline));
 f.mode('');r=f.run(lesson,de);assert.equal(r.ok,true,r.reason);const p=JSON.parse(f.map.get(f.key));assert.ok(p.verifiedAtoms.includes(current));assert.ok(p.demotedAtoms.includes(current));assert.ok(p.bookmarkedAtoms.includes(current));assert.ok(!p.verifiedAtoms.includes(old));assert.equal(p.futureExtension,'keep');assert.equal(r.xp,30);assert.equal(m.verifiedStudyAtoms(de,r.progress).has(current),false);
});
test('App actual completion guard checks current lesson/owner/profile/book before use and only durable success clears draft, syncs and awards XP',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),spread=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 const a=app.slice(app.indexOf('onComplete={(l) => {'),app.indexOf('onRecordConfusion=',app.indexOf('onComplete={(l) => {')));
 assert.match(a,/liveLessonIdRef.current===l.id/);assert.match(a,/liveProfileRef.current.profileId===profile.profileId/);assert.match(a,/liveProfileRef.current.lang===profile.lang/);
 assert.match(a,/completePersistedLesson\(corpus!,l,profile.lockMode,profile.profileId,profile.lang,\{ownerRevision,isCurrent:current\}\)/);
 for(const operation of ['clearLearningDraft','setProgress(result.progress)','syncWithWarning(result.progress)','return result.xp'])assert.ok(a.indexOf('if(!result.ok)')<a.indexOf(operation));
 assert.match(spread,/if\(awardedXp===false\)return/);
});
