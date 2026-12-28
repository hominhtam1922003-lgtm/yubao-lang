import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const code=await build({stdin:{contents:"export * from './src/core/storageOwner';export * from './src/core/authClient';export * from './src/core/worldStore';export * from './src/core/profileStore';export * from './src/core/resumeStore';export * from './src/core/studySession';export * from './src/core/lessonIntegrity';export * from './src/core/progressionPresentation';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].text).toString('base64'));
let data;function reset(){data=new Map;globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),get length(){return data.size},key:i=>[...data.keys()][i]??null};m.setActiveProgressProfileId('default');m.initializeStorageOwner();}
function activate(st){m.setStorageOwner(st.user?{mode:st.mode,id:st.user.id}:null);m.setActiveProgressProfileId('default');if(st.user)m.restoreLocalVaultProgress(st.syncedProgressByLang,st.syncedProgress);}
const signup=async(name,migrateGuestProgress=false)=>{const result=await m.registerLocalAccountFixture({name,email:name.toLowerCase()+'@fixture.test',password:'Fixture1234',migrateGuestProgress});assert.equal(result.ok,true,result.error);activate(result.session);return result.session;};
const login=async(name)=>{const result=await m.loginAccount({email:name.toLowerCase()+'@fixture.test',password:'Fixture1234'});assert.equal(result.ok,true,result.error);activate(result.session);return result.session;};
const logout=async()=>{assert.equal(await m.logoutAccount(),true);activate({user:null,mode:'local-pbkdf2'});};
const xp=(v,lang='zh')=>m.saveProgress({...m.loadProgress(lang),xp:v},lang);
test('A -> B -> A isolates progress, preferences, family, markers, draft and vault across reload/logout',async()=>{
 reset();xp(7);let a=await signup('Alice');assert.equal(m.loadProgress('zh').xp,0);xp(44);xp(88,'en');
 m.rememberLastOpenLesson('default','zh','A22');m.saveLearnerProfile({...m.createDefaultProfile(),name:'Alice',email:a.user.email,paperTone:'night',lang:'en',lastLessonId:'A22'});m.addFamilyProfile('Alice child','kid');
 assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),a.mode,a.user.email,a.user.id),true);
 await logout();assert.equal(m.loadProgress('zh').xp,7);assert.equal(m.loadLearnerProfile().email,'');
 let b=await signup('Bobby');assert.equal(m.loadProgress('zh').xp,0);assert.equal(m.loadProgress('en').xp,0);assert.equal(m.readLastOpenLesson('default','zh'),null);assert.equal(m.loadFamilyProfiles().length,1);assert.notEqual(m.loadLearnerProfile().paperTone,'night');
 xp(12);m.rememberLastOpenLesson('default','zh','B12');assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),b.mode,b.user.email,b.user.id),true);
 assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),a.mode,a.user.email,a.user.id),false);
 m.initializeStorageOwner();const reopened=await m.checkAuthSession();assert.equal(reopened.user.id,b.user.id);activate(reopened);assert.equal(m.loadProgress('zh').xp,12);
 await logout();a=await login('Alice');assert.equal(m.loadProgress('zh').xp,44);assert.equal(m.loadProgress('en').xp,88);assert.equal(m.readLastOpenLesson('default','zh'),'A22');assert.equal(m.loadFamilyProfiles().length,2);assert.equal(m.loadLearnerProfile().paperTone,'night');
 await logout();b=await login('Bobby');assert.equal(m.loadProgress('zh').xp,12);assert.equal(m.readLastOpenLesson('default','zh'),'B12');
});
test('signup migrates only explicit guest progress, legacy ambiguous data preserved without import',async()=>{
 reset();xp(27);let a=await signup('Alice',true);assert.equal(m.loadProgress('zh').xp,27);await logout();assert.equal(m.loadProgress('zh').xp,27);
 reset();data.clear();data.set('linhthu-worldtree-progress-v1',JSON.stringify({...m.loadProgress('zh'),xp:900}));data.set('linhthu-book-profile-v1',JSON.stringify({...m.createDefaultProfile(),authMode:'account',email:'old@fixture.test'}));data.delete('moc-thu-owner-schema-v2');
 assert.equal(m.initializeStorageOwner().quarantined,true);assert.equal(m.loadProgress('zh').xp,0);
 a=await signup('Alice',true);assert.equal(m.loadProgress('zh').xp,0);assert.equal(JSON.parse(data.get('linhthu-worldtree-progress-v1')).xp,900);
});
test('unambiguous legacy guest is copied once; old tab changes cannot alter current guest',()=>{
 reset();data.clear();data.set('linhthu-worldtree-progress-v1',JSON.stringify({...m.loadProgress('zh'),xp:41}));
 assert.equal(m.initializeStorageOwner().quarantined,false);assert.equal(m.loadProgress('zh').xp,41);
 data.set('linhthu-worldtree-progress-v1',JSON.stringify({...m.loadProgress('zh'),xp:999}));
 m.initializeStorageOwner();assert.equal(m.loadProgress('zh').xp,41);
});
test('failed logout preserves session; stale sync and stale async login cannot cross owner',async()=>{
 reset();let a=await signup('Alice');xp(44);assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),a.mode,a.user.email,a.user.id),true);
 const orig=localStorage.removeItem;localStorage.removeItem=()=>{};assert.equal(await m.logoutAccount(),false);assert.equal((await m.checkAuthSession()).user.id,a.user.id);localStorage.removeItem=orig;
 await logout();const pending=m.loginAccount({email:a.user.email,password:'Fixture1234'});m.setStorageOwner({mode:'local-pbkdf2',id:'other'});const result=await pending;assert.equal(result.ok,false);assert.equal(await m.syncProgressToAccount(m.loadProgress('zh'),a.mode,a.user.email,a.user.id),false);assert.equal((await m.checkAuthSession()).user,null);
});
test('review pass advances after Again, duplicates never advance twice, real lesson 22 persists into account reload',async()=>{
 reset();const a=await signup('Alice');const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));
 let progress=m.loadProgress('zh');for(let i=1;i<=21;i++){const lesson=m.describeCurriculumStatus(c,progress,m.evaluateLessons(c,progress,'ring-wave'),'ring-wave').nextSafe;assert.equal(lesson.tu,i);let r=m.completePersistedLesson(c,lesson,'ring-wave','default','zh');assert.equal(r.ok,true,r.reason);progress=r.progress;}
 const lesson=m.describeCurriculumStatus(c,progress,m.evaluateLessons(c,progress,'ring-wave'),'ring-wave').nextSafe;assert.equal(lesson.tu,22);m.rememberLastOpenLesson('default','zh',lesson.id);
 const pool=progress.verifiedAtoms.slice(0,3);let pass=m.startReviewPass(pool);let id=m.inspectReviewPass(pass,pool).currentId;pass=m.rateReviewPass(pass,pool,id,true);assert.notEqual(m.inspectReviewPass(pass,pool).currentId,id);assert.equal(m.rateReviewPass(pass,pool,id,true),pass);
 assert.equal(await m.syncProgressToAccount(progress,a.mode,a.user.email,a.user.id),true);await logout();await signup('Bobby');assert.equal(m.loadProgress('zh').completedLessonIds.length,0);await logout();await login('Alice');progress=m.loadProgress('zh');assert.equal(progress.completedLessonIds.length,21);assert.equal(m.resolveLastOpenLesson(c,progress,m.evaluateLessons(c,progress,'ring-wave'),m.readLastOpenLesson('default','zh')).lesson.id,lesson.id);
});
test('server sync captured before identity switch rejects stale response and queued request',async()=>{
 const b=await build({stdin:{contents:"export * from './src/core/storageOwner';export * from './src/core/authClient';export * from './src/core/worldStore';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.env':'{"VITE_AUTH_API_ENABLED":"true"}'}});
 const t=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
 reset();t.initializeStorageOwner();t.setActiveProgressProfileId('default');t.setStorageOwner({mode:'server-httponly',id:'A'});
 const realFetch=globalThis.fetch;let release,started;const first=new Promise(r=>started=r);const requests=[];
 globalThis.fetch=async(path,init)=>{requests.push({path,body:JSON.parse(init.body)});started();return await new Promise(r=>release=()=>r(new Response('{"ok":true}',{status:200,headers:{'content-type':'application/json'}})));};
 try{
  const one=t.syncProgressToAccount(t.loadProgress('zh'),'server-httponly','a@fixture.test','A');await first;
  const two=t.syncProgressToAccount(t.loadProgress('zh'),'server-httponly','a@fixture.test','A');
  t.setStorageOwner({mode:'server-httponly',id:'B'});release();
  assert.equal(await one,false);assert.equal(await two,false);assert.equal(requests.length,1);assert.equal(requests[0].body.expectedUserId,'A');
 }finally{globalThis.fetch=realFetch}
});

test('static production registration is fail-closed even with valid email/password, no app-visible duplicate or storage change',async()=>{
 reset();xp(44);const before=[...data];const params={name:'Fixture A',email:'prior@example.invalid',password:'Fixture1234',migrateGuestProgress:true};
 const result=await m.registerAccount(params);
 assert.equal(m.accountRegistrationAvailable(),false);assert.equal(result.ok,false);
 assert.match(result.error,/Tạm dừng tạo tài khoản mới/);assert.deepEqual([...data],before);
 // Only the Node fixture can establish a historical local row for testing old accounts.
 const existing=await m.registerLocalAccountFixture(params);assert.equal(existing.ok,true);
 activate(existing.session);xp(90);await logout();const snapshot=[...data];
 assert.equal((await m.registerAccount(params)).ok,false);assert.deepEqual([...data],snapshot);
 const noPassword=await m.loginAccount({email:params.email,password:''});assert.equal(noPassword.ok,false);
 const verified=await m.loginAccount({email:params.email,password:params.password});assert.equal(verified.ok,true);
 activate(verified.session);assert.equal(m.loadProgress('zh').xp,90);
});
