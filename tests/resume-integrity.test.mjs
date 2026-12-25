import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/progressionPresentation';export * from './src/core/profileStore';export * from './src/core/authClient';export * from './src/core/resumeStore';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const load=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
const state=(d,p)=>m.evaluateLessons(d,p,'ring-wave');
const next=(d,p)=>m.describeCurriculumStatus(d,p,state(d,p),'ring-wave').nextSafe;
const storage=new Map();
let failWrites=false;
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{if(failWrites)throw Error('quota');storage.set(k,v);},removeItem:k=>storage.delete(k)},configurable:true});
const clean=()=>{storage.clear();failWrites=false;m.setActiveProgressProfileId('default');};
function finish(d,l,pid='default',lang='zh'){
 const r=m.completePersistedLesson(d,l,'ring-wave',pid,lang);assert.equal(r.ok,true,r.reason);return r;
}

test('all eight real curricula: sequential 1-21 persist, unfinished Bài22 stable resume after reload/shelf switch, completed22 advances23',()=>{
 for(const lang of langs){
  clean();const d=load(lang);let p=m.loadProgress(lang);
  for(let i=1;i<=21;i++){const l=next(d,p);assert.equal(l.tu,i);p=finish(d,l,'default',lang).progress;}
  const l22=next(d,p),id=l22.id;assert.equal(l22.tu,22);assert.equal(p.completedLessonIds.length,21);
  const profile={...m.createDefaultProfile(),lang,lastLessonId:id,bookOpened:true,resumeOnReload:true};
  m.saveLearnerProfile(profile);
  assert.equal(m.loadLearnerProfile().lastLessonId,id); // legacy one-key migration
  assert.equal(m.readLastOpenLesson('default',lang),id);
  assert.equal(m.resolveLastOpenLesson(d,m.loadProgress(lang),state(d,m.loadProgress(lang)),id).lesson.id,id);
  const other=langs.find(x=>x!==lang);
  m.saveLearnerProfile({...profile,lang:other,lastLessonId:m.readLastOpenLesson('default',other),bookOpened:false,resumeOnReload:false});
  assert.equal(m.loadLearnerProfile().lastLessonId,null);
  assert.equal(m.readLastOpenLesson('default',lang),id);
  m.saveLearnerProfile({...profile,lastLessonId:m.readLastOpenLesson('default',lang),bookOpened:false,resumeOnReload:false});
  p=m.loadProgress(lang);assert.equal(p.completedLessonIds.length,21);
  assert.equal(m.resolveLastOpenLesson(d,p,state(d,p),id).lesson.id,id);
  p=finish(d,l22,'default',lang).progress;
  assert.equal(m.resolveLastOpenLesson(d,p,state(d,p),id).lesson,null);assert.equal(next(d,p).tu,23);
  assert.equal(p.completedLessonIds.length,22);
 }
});

test('Unrelated foundation demotion preserves Bài22 access; actual descendants remain blocked and resume stays truthful',()=>{
 clean();const d=load('zh');let p=m.loadProgress('zh');for(let i=0;i<21;i++)p=finish(d,next(d,p)).progress;
 const last=next(d,p),id=d.lessons[11].w[0];m.rememberLastOpenLesson('default','zh',last.id);
 p=m.demoteAtom(p,id,'zh');const before=JSON.stringify(p);
 assert.equal(next(d,p).tu,12);
 const r=m.resolveLastOpenLesson(d,p,state(d,p),last.id);assert.equal(r.lesson.id,last.id);
 const dep=d.lessons.find(l=>l.w.some(w=>(m.exactComponents(d,w)??[]).includes(id)));
 assert.ok(dep);assert.ok(m.studyGate(d,dep,m.verifiedStudyAtoms(d,p),state(d,p).statusByLesson));
 assert.equal(JSON.stringify(m.loadProgress('zh')),before);assert.equal(p.completedLessonIds.length,21);
 p=finish(d,next(d,p)).progress;assert.equal(next(d,p).tu,22);
 assert.equal(m.resolveLastOpenLesson(d,p,state(d,p),last.id).lesson.id,last.id);
});

test('durable completion fails closed under quota, wrong profile/lang, stale lock and later retry; repeated same-day XP no duplicate',()=>{
 clean();const d=load('zh'),l=d.lessons[0],before=m.loadProgress('zh');
 failWrites=true;const r=m.completePersistedLesson(d,l,'ring-wave','default','zh');assert.equal(r.ok,false);assert.deepEqual(m.loadProgress('zh'),before);
 failWrites=false;
 const key=m.storageKeyForLang('zh','default');storage.set(key,'{broken');
 assert.equal(m.completePersistedLesson(d,l,'ring-wave','default','zh').ok,false);assert.equal(storage.get(key),'{broken');storage.delete(key);
 assert.equal(m.completePersistedLesson(d,l,'ring-wave','child','zh').ok,false);
 assert.equal(m.completePersistedLesson(d,l,'ring-wave','default','ja').ok,false);
 assert.equal(finish(d,l).xp,30);assert.equal(finish(d,l).xp,0);assert.equal(m.loadProgress('zh').xp,30);
});

test('static local vault cannot overwrite existing reset, demotion, bookmark removal; missing keys hydrate; family isolation',async()=>{
 clean();const d=load('zh');let p=finish(d,d.lessons[0]).progress;
 const atom=d.lessons[0].w[0];p=m.toggleBookmarkAtom(p,atom,'zh').next;const older=structuredClone(p);
 p=m.demoteAtom(p,atom,'zh');p=m.toggleBookmarkAtom(p,atom,'zh').next;
 const before=JSON.stringify(p);m.restoreLocalVaultProgress({zh:older},null);
 assert.equal(JSON.stringify(m.loadProgress('zh')),before);
 assert.ok(m.loadProgress('zh').demotedAtoms.includes(atom));assert.ok(!m.loadProgress('zh').bookmarkedAtoms.includes(atom));
 m.resetProgress('zh');m.restoreLocalVaultProgress({zh:older},null);assert.equal(m.loadProgress('zh').xp,0);
 storage.delete(m.storageKeyForLang('zh','default'));m.restoreLocalVaultProgress({zh:p},null);
 assert.ok(m.loadProgress('zh').demotedAtoms.includes(atom));assert.equal(m.loadProgress('zh').xp,p.xp);
 const defaultKey=m.storageKeyForLang('zh','default'),saved=storage.get(defaultKey);
 m.rememberLastOpenLesson('default','zh','one');m.rememberLastOpenLesson('child','zh','two');m.setActiveProgressProfileId('child');
 const vaultBefore=JSON.stringify([...storage]);assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),'local-pbkdf2','fixture@example.test'),false);
 assert.equal(JSON.stringify([...storage]),vaultBefore);m.restoreLocalVaultProgress({zh:older},null);
 assert.equal(m.loadProgress('zh').xp,0);assert.equal(storage.get(defaultKey),saved);
 assert.equal(m.readLastOpenLesson('default','zh'),'one');assert.equal(m.readLastOpenLesson('child','zh'),'two');
 m.clearLastOpenLesson('child','zh');assert.equal(m.readLastOpenLesson('child','zh'),null);assert.equal(m.readLastOpenLesson('default','zh'),'one');
});

test('App uses scoped durable completion and real resume/stop gate; labels separate lesson from physical page',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),spread=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 assert.match(app,/completePersistedLesson\(corpus!/);assert.match(app,/if\(!result.ok\).*return false/);
 assert.match(app,/return result.xp/);assert.match(app,/restoreLocalVaultProgress/);
 assert.match(toc,/data-testid="resume-foundation-required"/);assert.match(toc,/Tiếp tục Bài #/);
 assert.match(spread,/if\(awardedXp===false\)return/);assert.match(spread,/BÀI #\{lesson.tu\}/);assert.match(spread,/Trang \{pageRightNum\}/);
});
