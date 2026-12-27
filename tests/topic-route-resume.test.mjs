import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/topicRouteResume';export * from './src/core/topicPathway';export * from './src/core/worldStore';export * from './src/core/storageOwner';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const map=new Map();let fail=false,noOp=false;
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');if(!noOp)map.set(k,v)},removeItem:k=>map.delete(k)},configurable:true});
const ko=JSON.parse(fs.readFileSync('public/data/ko-world-compiled.json','utf8'));
const en=JSON.parse(fs.readFileSync('public/data/en-world-compiled.json','utf8'));
const key=(profile='default',lang='ko')=>m.ownerStorageKey('moc-thu-topic-route-v1:'+encodeURIComponent(profile)+':'+lang);
const clean=()=>{map.clear();fail=noOp=false;m.setStorageOwner(null);m.setActiveProgressProfileId('default');};
const ready=()=>{const p=m.loadProgress('ko'),a=m.planTopicPathway(ko,'health',0,p);assert.equal(a.kind,'canonical-foundation');assert.equal(a.lessonId,'r1-t1-u15');return {p,req:{themeId:'health',tier:0,kind:a.kind,lessonId:a.lessonId}};};
const rev=()=>m.getStorageOwnerRevision();
function save(p,req){return m.rememberTopicRoute(ko,req,p,'ring-wave','default','ko',rev());}
function resume(p,id){return m.resolveTopicRouteResume(ko,p,'ring-wave','default','ko',rev(),id);}
test('real KO health reload reconstructs exact route; completion opens themes and recomputes r1-t1-u7 (not global r1-t1-u1)',()=>{
 clean();const {p,req}=ready();const old=JSON.stringify(p),oldProgress=map.get(m.storageKeyForLang('ko'));
 assert.equal(save(p,req),true);assert.deepEqual(resume(p,req.lessonId),{kind:'lesson',request:req});assert.equal(JSON.stringify(p),old);assert.equal(map.get(m.storageKeyForLang('ko')),oldProgress);
 const lesson=ko.lessons.find(x=>x.id===req.lessonId);const done=m.completeLesson(p,lesson,'ko',ko);assert.equal(done.xp,30);const bytes=JSON.stringify(done);
 assert.deepEqual(resume(done,req.lessonId),{kind:'themes',request:req});const next=m.planTopicPathway(ko,'health',0,done);assert.equal(next.lessonId,'r1-t1-u7');assert.equal(JSON.stringify(done),bytes);assert.equal(m.loadProgress('ko').xp,30);
});
test('owner/account generation and child or different language/ID never consume other route',()=>{
 clean();const {p,req}=ready(),old=rev();assert.equal(save(p,req),true);
 m.setActiveProgressProfileId('child');assert.equal(resume(p,req.lessonId),null);
 assert.equal(m.resolveTopicRouteResume(ko,p,'ring-wave','child','ko',rev(),req.lessonId),null);
 m.setActiveProgressProfileId('default');assert.equal(m.resolveTopicRouteResume(en,p,'ring-wave','default','en',rev(),req.lessonId),null);
 assert.equal(resume(p,'r1-t1-u1'),null);m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-A'});assert.equal(resume(p,req.lessonId),null);
 assert.equal(m.rememberTopicRoute(ko,req,p,'ring-wave','default','ko',old),false);
 m.setStorageOwner(null);assert.deepEqual(resume(p,req.lessonId),{kind:'lesson',request:req});
});
test('stale release/corrupt marker, forged route, storage failure and explicit clear are fail closed without progress writes',()=>{
 clean();const {p,req}=ready(),before=JSON.stringify(p);
 assert.equal(save(p,{...req,lessonId:'r1-t2-u6'}),false);assert.equal(save(p,{...req,themeId:'fake'}),false);
 fail=true;assert.equal(save(p,req),false);fail=false;noOp=true;assert.equal(save(p,req),false);noOp=false;
 assert.equal(save(p,req),true);const raw=map.get(key());
 for(const mutation of [x=>{x.corpusSHA='stale'},x=>{x.schema=2},x=>{x.lang='en'},x=>{x.profileId='child'},x=>{x.tier=6},x=>{x.themeId='fake'},x=>{x.kind='fake'},x=>{x.lessonId='r1-t1-u1'}]){
  const bad=JSON.parse(raw);mutation(bad);map.set(key(),JSON.stringify(bad));assert.equal(resume(p,req.lessonId),null);
 }
 map.set(key(),'{bad');assert.equal(resume(p,req.lessonId),null);map.set(key(),raw);m.clearTopicRoute('default','ko',rev());assert.equal(resume(p,req.lessonId),null);assert.equal(JSON.stringify(p),before);assert.equal(m.loadProgress('ko').xp,0);
});
test('App revalidates exact route before ordinary resume, only explicit canonical pathway saves; reset/delete/book switch clear markers',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');
 assert.ok(app.indexOf('const route=resolveTopicRouteResume')<app.indexOf('const candidate=resolveLastOpenLesson'));
 assert.match(app,/if\(route.kind==='themes'\)\{setTocPanel\('themes'\);setView\('toc'\)/);
 assert.match(app,/if\(pathway&&!isReplay\)rememberTopicRoute/);
 for(const handler of ['handlePickBookFromShelf','handleBackToShelf','handleCloseBook','handleSwitchFamilyProfile','handleResetProgress']){
  const i=app.indexOf('const '+handler+' ='),end=app.indexOf('\n  const ',i+10);assert.match(app.slice(i,end),/clearTopicRoute/,handler);
 }
 const erase=fs.readFileSync('src/core/scopedDataErase.ts','utf8');
 assert.match(erase,/ownerStorageKey\('moc-thu-topic-route-v1:'\+context\)/);
 for(const handler of ['handleRemoveFamilyProfile','handleEraseAllData']){
  const i=app.indexOf('const '+handler+' ='),end=app.indexOf('\n  const ',i+10);
  assert.match(app.slice(i,end<0?undefined:end),/eraseScopedLearnerData/,handler);
 }

});

test('repeat TOC reload preserves validated route only; explicit theme switch/reset invalidates, no auto-open or XP',()=>{
 clean();const {p,req}=ready();assert.equal(save(p,req),true);
 assert.deepEqual(resume(p,req.lessonId),{kind:'lesson',request:req});
 const done=m.completeLesson(p,ko.lessons.find(l=>l.id===req.lessonId),'ko',ko);
 for(let i=0;i<2;i++)assert.deepEqual(resume(m.loadProgress('ko'),req.lessonId),{kind:'themes',request:req});
 assert.equal(m.loadProgress('ko').xp,30);
 const app=fs.readFileSync('src/App.tsx','utf8'),toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
 const effect=app.slice(app.indexOf('// A second reload'),app.indexOf('// Reconcile view cleanly'));
 assert.match(effect,/liveViewRef.current!=='toc'/);assert.match(effect,/profile.resumeOnReload/);assert.match(effect,/resolveTopicRouteResume/);assert.match(effect,/setTocPanel\('themes'\)/);
 assert.doesNotMatch(effect,/setView\('lesson'\)|handleOpenLesson|setProgress\(/);assert.match(app,/corpusLoading \|\| tocRouteRestorePending/);
 assert.match(toc,/onLeavePathwayTheme\?\.\(\);setActiveTopicKey\(null\);setSelectedThemeId\(null\)/);
 assert.match(toc,/tierVal!==themeTierFilter\)onLeavePathwayTheme\?\.\(\)/);
 const reset=app.slice(app.indexOf('const handleResetProgress'),app.indexOf('const handleEraseAllData'));
 assert.match(reset,/clearTopicRoute\(profile.profileId,profile.lang,ownerRevision\)/);
 m.clearTopicRoute('default','ko',rev());assert.equal(resume(done,req.lessonId),null);assert.equal(m.loadProgress('ko').xp,30);
});
