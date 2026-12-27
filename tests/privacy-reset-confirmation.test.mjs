import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { build } from 'esbuild';
const get=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const code=await build({stdin:{contents:"export * from './src/core/dataResetConfirmation.ts'",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {captureResetIntent,resetIntentIsCurrent,resetIntentWarning}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].text).toString('base64'));
const ctx={ownerRevision:12,profileId:'child-a',activeProfileId:'child-a',lang:'zh',learnerLabel:'QA synthetic',bookLabel:'Tiếng Trung',familyIds:['default','child-a'],accountMode:'guest'};
test('book intent warning names exact synthetic learner/book and irreversible scoped effects',()=>{
 const i=captureResetIntent(ctx,'book');assert.ok(i);assert.equal(i.scope,'book');assert.match(resetIntentWarning(i),/QA synthetic/);assert.match(resetIntentWarning(i),/Tiếng Trung/);assert.match(resetIntentWarning(i),/Không thể hoàn tác/);assert.match(resetIntentWarning(i),/các sách và hồ sơ khác không bị xóa/);assert.equal(resetIntentIsCurrent(i,ctx,true),true);
});
test('all-local warning states all 8 books and every family profile, backup scope',()=>{
 const i=captureResetIntent(ctx,'all-local');assert.match(resetIntentWarning(i),/cả 8 sách và 2 hồ sơ gia đình/);assert.match(resetIntentWarning(i),/không chỉ hồ sơ/);assert.match(resetIntentWarning(i),/Sao lưu JSON chỉ chứa sách và hồ sơ đang mở/);
});
test('local-account erase and server logout/remain remote are never conflated',()=>{
 let i=captureResetIntent({...ctx,accountMode:'local-pbkdf2'},'all-local');assert.match(resetIntentWarning(i),/Tài khoản cục bộ đang đăng nhập cũng sẽ bị xóa/);
 i=captureResetIntent({...ctx,accountMode:'server-httponly'},'all-local');assert.match(resetIntentWarning(i),/không xóa tài khoản hoặc dữ liệu trên máy chủ/);
});
test('owner, family profile, current language, display identity, family membership or auth changes invalidate pending intent',()=>{
 const i=captureResetIntent(ctx,'all-local');
 for(const x of [{ownerRevision:13},{profileId:'default',activeProfileId:'default'},{activeProfileId:'default'},{lang:'en'},{learnerLabel:'Renamed'},{bookLabel:'Tiếng Anh'},{familyIds:['default','child-a','child-b']},{accountMode:'server-httponly'}])assert.equal(resetIntentIsCurrent(i,{...ctx,...x},true),false);
 assert.equal(resetIntentIsCurrent(i,ctx,false),false);
 assert.equal(resetIntentIsCurrent(i,{...ctx,familyIds:['child-a','default']},true),true);
});
test('missing owner/profile mismatch/invalid scope cannot capture confirmation',()=>{
 assert.equal(captureResetIntent({...ctx,activeProfileId:'default'},'book'),null);
 assert.equal(captureResetIntent({...ctx,familyIds:['default']},'book'),null);
 assert.equal(captureResetIntent(ctx,'unknown'),null);
});
test('UI scope selection only captures intent and final confirmation is only destructive handler call',()=>{
 const d=get('../src/book/TableOfContentsSpread.tsx');
 const c=d.slice(d.indexOf("const selectResetScope"),d.indexOf("const authStorage"));
 assert.match(c,/captureResetIntent/);assert.match(c,/resetIntentIsCurrent/);
 const choose=d.slice(d.indexOf("confirmReset === 'choose'"),d.indexOf("role=\"group\" aria-label=\"Xác nhận xóa"));
 assert.match(choose,/chưa có dữ liệu nào bị xóa/);assert.match(choose,/selectResetScope\('book'\)/);assert.match(choose,/selectResetScope\('all-local'\)/);assert.ok(!choose.includes('onResetProgress()'));assert.ok(!choose.includes('onEraseAllData()'));
 assert.equal((d.match(/onResetProgress\(\)/g)||[]).length,1);assert.equal((d.match(/onEraseAllData\(\)/g)||[]).length,1);
 assert.match(d,/reset-cancel/);assert.match(d,/Hủy, giữ dữ liệu/);assert.match(d,/Sao lưu sách đang mở trước/);assert.match(d,/reset-confirm-book/);
 assert.match(d,/\[profile.profileId,profile.lang,activePanel,profileSection,resetOwnerRevision\]/);
});
test('legal copy differentiates local recording from browser native ASR, no pronunciation claim',()=>{
 const s=get('../src/book/ErrorRepairAndFamily.tsx');
 assert.match(s,/Chế độ “Ghi âm & nghe lại” giữ bản ghi trong bộ nhớ trình duyệt/);assert.match(s,/có thể gửi âm thanh tới dịch vụ nhận dạng của nhà cung cấp trình duyệt/);assert.match(s,/không phải chấm phát âm/);assert.match(s,/phụ huynh/);assert.ok(!s.includes('30.445 mục từ'));assert.ok(!s.includes('không gửi ra máy chủ ngoài'));
});
test('dynamic release count uses generated pins matching actual manifest 8 books, 30,459',()=>{
 const pins=get('../src/core/corpusRevision.ts'),m=JSON.parse(get('../public/data/library-manifest.json'));const c=JSON.parse(pins.match(/CORPUS_RELEASE_COUNTS: Readonly<Record<LangId, number>> = (\{[\s\S]*?\});/)[1]);
 for(const l of m.languages){const actual=JSON.parse(get('../public/data/'+l.id+'-world-compiled.json'));assert.equal(c[l.id],l.atomCount);assert.equal(c[l.id],Object.keys(actual.atoms).length);}
 assert.equal(Object.keys(c).length,m.languageCount);assert.equal(Object.values(c).reduce((a,b)=>a+b,0),m.totalAtoms);assert.ok(m.totalAtoms>0); // future corpus releases may legitimately add words
 assert.match(get('../src/book/ErrorRepairAndFamily.tsx'),/ALL_LANG_IDS.reduce\(\(total,lang\)=>total\+CORPUS_RELEASE_COUNTS\[lang\],0\)/);
});

const eraseCode=await build({stdin:{contents:"export * from './src/core/scopedDataErase';export * from './src/core/storageOwner';export * from './src/core/profileStore';export * from './src/core/worldStore';export * from './src/core/placementPlan';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const er=await import('data:text/javascript;base64,'+Buffer.from(eraseCode.outputFiles[0].text).toString('base64'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const vaultKey='moc-thu-auth-vault-v1',sessionKey='moc-thu-auth-active-v1';
const signature=m=>JSON.stringify([...m].sort((a,b)=>a[0].localeCompare(b[0])));
function eraseFixture(mode='local-pbkdf2',active='child-a'){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined']]);let count=0,failAt=0,failureMode='',interfere=null,badReadback=null;const mutations=[];
 const change=(k,v)=>{
  count++;mutations.push(k);
  if(count===failAt){
   if(failureMode==='mutate-throw'||failureMode==='readback-throw'){
    if(v===null)map.delete(k);else map.set(k,v);
    if(interfere)interfere(map);
    if(failureMode==='readback-throw'){badReadback=k;return;}
    throw Error('synthetic mutating failure');
   }
   if(interfere)interfere(map);
   if(failureMode==='noop')return;
   throw Error('synthetic failure');
  }
  if(failureMode==='rollback'&&count>failAt)throw Error('synthetic rollback failure');
  if(v===null)map.delete(k);else map.set(k,v);
 };
 const storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>{if(k===badReadback){badReadback=null;throw Error('synthetic post-write readback failure');}return map.get(k)??null;},setItem:(k,v)=>change(k,v),removeItem:k=>change(k,null)};
 globalThis.localStorage=storage;er.initializeStorageOwner();
 const user={id:'account-A',email:'a@example.com',name:'Synthetic A',createdAt:'2026-01-01'};
 const other={id:'account-B',email:'b@example.com',name:'Synthetic B',marker:'other-account-must-stay'};
 if(mode!=='guest')er.setStorageOwner({mode,id:user.id});
 else er.setStorageOwner(null);
 const profile={...er.createDefaultProfile(),profileId:active,name:active,authMode:mode==='guest'?'trial':'account',email:mode==='guest'?'':user.email,lang:'zh'};
 er.setActiveProgressProfileId(active);
 const family=[{id:'default',label:'Main',ageGroup:'adult',createdAt:'2026-01-01',audioRate:.85},{id:'child-a',label:'Child A',ageGroup:'kid',createdAt:'2026-01-01'},{id:'child-b',label:'Child B',ageGroup:'teen',createdAt:'2026-01-01'}];
 map.set(er.ownerStorageKey('linhthu-book-profile-v1'),JSON.stringify(profile));
 map.set(er.ownerStorageKey('moc-thu-family-profiles-v1'),JSON.stringify(family));
 const targetKeys={};
 for(const slot of family){
  targetKeys[slot.id]=[];
  for(const lang of langs){
   const k=encodeURIComponent(slot.id)+':'+lang;
   for(const key of [er.storageKeyForLang(lang,slot.id),er.ownerStorageKey('moc-thu-last-open-v1:'+k),er.ownerStorageKey('moc-thu-study-phonetics-v1:'+k),er.ownerStorageKey('moc-thu-topic-target-v1:'+k),er.ownerStorageKey('moc-thu-topic-route-v1:'+k),er.ownerStorageKey(er.placementGoalKey(slot.id,lang)),er.ownerStorageKey('moc-thu-study-draft-v1:'+k+':lesson-1')]){
    map.set(key,'synthetic '+key);targetKeys[slot.id].push(key);
   }
  }
 }
 // These are fabricated vault entries only; no real credential/password access.
 map.set(vaultKey,JSON.stringify({'a@example.com':{...user,marker:'synthetic A'},'b@example.com':other}));
 map.set(sessionKey,mode==='guest'?'b@example.com':user.email);
 map.set('moc-thu-scope-v2:account:local-pbkdf2:account-B:linhthu-worldtree-progress-v1','other account data');
 map.set('moc-thu-scope-v2:isolated-guest:legacy-note','other scope sentinel');
 map.set('unrelated-site-key','other public feature');
 const raw=signature(map);
 const c={profile,family,ownerRevision:er.getStorageOwnerRevision(),auth:{user:mode==='guest'?null:user,mode:mode==='guest'?'local-pbkdf2':mode}};
 return {map,storage,raw,c,targetKeys,other,mutations,get count(){return count;},fault:(n,kind,fn)=>{failAt=n;failureMode=kind;interfere=fn;},run:(scope,guard=()=>true)=>er.eraseScopedLearnerData({...c,scope},guard,storage)};
}
test('family erase removes exactly one donor across all 8 books and every marker, switches active fallback durably, preserves other profile and credentials',()=>{
 const f=eraseFixture();const otherKeys=[...f.targetKeys.default,...f.targetKeys['child-b'],vaultKey,sessionKey,'unrelated-site-key'];const keep=otherKeys.map(k=>[k,f.map.get(k)]);
 const result=f.run({kind:'family',slotId:'child-a'});assert.ok(result.ok);assert.equal(result.nextProfile.profileId,'default');assert.equal(result.nextProfile.audioRate,.85);
 for(const k of f.targetKeys['child-a'])assert.ok(!f.map.has(k),k);
 for(const [k,v] of keep)assert.equal(f.map.get(k),v,k);
 assert.deepEqual(JSON.parse(f.map.get(er.ownerStorageKey('moc-thu-family-profiles-v1'))).map(x=>x.id),['default','child-b']);
 assert.deepEqual(JSON.parse(f.map.get(er.ownerStorageKey('linhthu-book-profile-v1'))),result.nextProfile);
});
test('non-active family removal leaves the exact active profile bytes and other account/guest data unchanged',()=>{
 const f=eraseFixture('local-pbkdf2','default');const k=er.ownerStorageKey('linhthu-book-profile-v1'),before=f.map.get(k);
 const result=f.run({kind:'family',slotId:'child-b'});assert.ok(result.ok);assert.equal(result.nextProfile,null);assert.equal(f.map.get(k),before);assert.ok(f.targetKeys['child-b'].every(k=>!f.map.has(k)));
});
test('all-local account erase verifies all intended data and deletes only the current vault row/session last',()=>{
 const f=eraseFixture();const result=f.run({kind:'all-local'});assert.ok(result.ok);
 for(const keys of Object.values(f.targetKeys))assert.ok(keys.every(k=>!f.map.has(k)));
 assert.equal(f.map.has(er.ownerStorageKey('moc-thu-family-profiles-v1')),false);assert.equal(f.map.has(er.ownerStorageKey('linhthu-book-profile-v1')),false);
 assert.deepEqual(f.mutations.slice(-2),[vaultKey,sessionKey]);assert.deepEqual(JSON.parse(f.map.get(vaultKey)),{'b@example.com':f.other});assert.ok(!f.map.has(sessionKey));assert.equal(f.map.get('moc-thu-scope-v2:account:local-pbkdf2:account-B:linhthu-worldtree-progress-v1'),'other account data');assert.equal(f.map.get('unrelated-site-key'),'other public feature');
});
test('guest all-local never touches account vault or another session, remote mode fails closed without a write',()=>{
 const f=eraseFixture('guest');const v=f.map.get(vaultKey),s=f.map.get(sessionKey);assert.ok(f.run({kind:'all-local'}).ok);assert.equal(f.map.get(vaultKey),v);assert.equal(f.map.get(sessionKey),s);
 const r=eraseFixture('server-httponly');const result=r.run({kind:'all-local'});assert.equal(result.ok,false);assert.match(result.reason,/phiên máy chủ/);assert.equal(r.count,0);assert.equal(signature(r.map),r.raw);
});
test('every failure position, including credential/session last writes, restores exact original bytes on throw, silent no-op, mutate-then-throw and failed readback',()=>{
 for(const scope of [{kind:'family',slotId:'child-a'},{kind:'all-local'}]){
  const baseline=eraseFixture();assert.ok(baseline.run(scope).ok);const total=baseline.count;assert.ok(total>=49);
  for(const behavior of ['throw','noop','mutate-throw','readback-throw'])for(let n=1;n<=total;n++){
   const f=eraseFixture();f.fault(n,behavior);const o=f.run(scope);assert.equal(o.ok,false,behavior+' '+n);assert.equal(signature(f.map),f.raw,behavior+' '+n);assert.match(o.reason,/chưa được ghi nhận/);
  }
 }
});
test('stale owner/profile/family/vault or concurrent writer never overwrites unrelated data; rollback failure is explicitly uncertain',()=>{
 const a=eraseFixture();const stale={...a.c,ownerRevision:a.c.ownerRevision-1};assert.equal(er.eraseScopedLearnerData({...stale,scope:{kind:'all-local'}},()=>true,a.storage).ok,false);assert.equal(a.count,0);
 const b=eraseFixture();b.map.set(sessionKey,'b@example.com');assert.equal(b.run({kind:'all-local'}).ok,false);assert.equal(b.count,0);
 const p=eraseFixture();const pk=er.ownerStorageKey('linhthu-book-profile-v1');p.map.set(pk,JSON.stringify({...p.c.profile,profileId:'child-b'}));assert.equal(p.run({kind:'family',slotId:'child-a'}).ok,false);assert.equal(p.count,0);
 const oldDefault=eraseFixture('guest','default');const oldKey=er.ownerStorageKey('linhthu-book-profile-v1'),legacy={...oldDefault.c.profile};delete legacy.profileId;oldDefault.map.set(oldKey,JSON.stringify(legacy));assert.ok(oldDefault.run({kind:'all-local'}).ok);
 const q=eraseFixture();const familyKey=er.ownerStorageKey('moc-thu-family-profiles-v1');const fam=JSON.parse(q.map.get(familyKey));fam[1].label='Changed by another tab';q.map.set(familyKey,JSON.stringify(fam));assert.equal(q.run({kind:'family',slotId:'child-a'}).ok,false);assert.equal(q.count,0);
 const c=eraseFixture();const changed=c.targetKeys['child-a'][0];c.fault(2,'throw',map=>map.set(changed,'newer independent bytes'));const o=c.run({kind:'family',slotId:'child-a'});assert.equal(o.ok,false);assert.match(o.reason,/Không xác minh được/);assert.equal(c.map.get(changed),'newer independent bytes');assert.equal(c.map.get('unrelated-site-key'),'other public feature');
 const mut=eraseFixture();const mutKey=mut.targetKeys['child-a'][0];mut.fault(1,'mutate-throw',map=>map.set(mutKey,'concurrent replacement after mutation'));assert.equal(mut.run({kind:'family',slotId:'child-a'}).ok,false);assert.equal(mut.map.get(mutKey),'concurrent replacement after mutation');
 const d=eraseFixture();d.fault(2,'rollback');const uncertain=d.run({kind:'family',slotId:'child-a'});assert.equal(uncertain.ok,false);assert.match(uncertain.reason,/Không xác minh được/);
});
test('both destructive handlers verify result before any UI progression, no old silent reset loops or early account deletion',()=>{
 const a=get('../src/App.tsx'),h=a.slice(a.indexOf('const handleRemoveFamilyProfile'),a.indexOf('const handleImportBackup')),e=a.slice(a.indexOf('const handleEraseAllData'),a.indexOf('if (error && view'));
 for(const s of [h,e]){assert.match(s,/eraseScopedLearnerData/);assert.ok(s.indexOf('if(!result.ok)')<s.indexOf('setFamilyProfiles'));assert.doesNotMatch(s,/resetAllLanguagesProgress|deleteAccount\(/);}
});

test('guest active child all-local success returns to clean default namespace, can genuinely learn there and never revive erased child',()=>{
 const f=eraseFixture('guest','child-a');assert.ok(f.run({kind:'all-local'}).ok);
 // The helper itself must not change scope before success; App resets afterward.
 assert.equal(er.getActiveProgressProfileId(),'child-a');er.setActiveProgressProfileId('default');er.createDefaultProfile();
 assert.equal(er.getActiveProgressProfileId(),'default');assert.equal(er.loadProgress('zh').xp,0);
 const corpus=JSON.parse(readFileSync('public/data/zh-world-compiled.json','utf8'));
 const learned=er.completeLesson(er.loadProgress('zh'),corpus.lessons[0],'zh',corpus);assert.equal(learned.xp,30);
 assert.equal(JSON.parse(f.map.get(er.storageKeyForLang('zh','default'))).xp,30);
 assert.ok(f.targetKeys['child-a'].every(k=>!f.map.has(k)));
 const app=get('../src/App.tsx'),h=app.slice(app.indexOf('const handleEraseAllData'),app.indexOf('if (error && view'));
 assert.ok(h.indexOf('if(!result.ok)')<h.indexOf("setActiveProgressProfileId('default')"));
 assert.ok(h.indexOf("setActiveProgressProfileId('default')")<h.indexOf("loadProgress('zh')"));
 assert.ok(h.indexOf("setActiveProgressProfileId('default')")<h.indexOf("refreshShelfSummaries()"));
});
