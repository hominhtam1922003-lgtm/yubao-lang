import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const b=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/authClient';export * from './src/core/storageOwner';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const corpus=lang=>JSON.parse(fs.readFileSync('public/data/'+lang+'-world-compiled.json','utf8')),zh=corpus('zh'),ko=corpus('ko');
const vaultKey='moc-thu-auth-vault-v1',sessionKey='moc-thu-auth-active-v1',email='synthetic-a@example.invalid',id='synthetic-A',otherEmail='synthetic-b@example.invalid';
const other={id:'synthetic-B',email:otherEmail,name:'Synthetic B',marker:'preserve exact other row'};
function fixture(guest=false){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined']]);let hook=null,mode='',koKey='',koReads=0,vaultReads=0,vaultWrites=0;
 const storage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>{
  if(k===koKey){koReads++;if(mode==='ko-throw'||mode==='ko-read'+koReads)throw Error('synthetic ko read');}
  if(k===vaultKey){vaultReads++;if(mode==='vault-read'+vaultReads)throw Error('synthetic vault read');}
  if(hook?.phase==='read'&&hook.key===k){const h=hook;hook=null;h.fn(k)}
  return map.get(k)??null;
 },setItem:(k,v)=>{
  if(k===vaultKey){vaultWrites++;if(mode==='vault-throw')throw Error('synthetic quota');if(mode==='vault-noop')return;}
  map.set(k,v);
  if(hook?.phase==='write'&&hook.key===k){const h=hook;hook=null;h.fn(k,v)}
 },removeItem:k=>map.delete(k)};
 globalThis.localStorage=storage;m.initializeStorageOwner();m.setStorageOwner(guest?null:{mode:'local-pbkdf2',id});m.setActiveProgressProfileId('default');koKey=m.storageKeyForLang('ko','default');
 if(!guest){map.set(vaultKey,JSON.stringify({[email]:{id,email,name:'Synthetic A',saltHex:'synthetic',hashHex:'synthetic',createdAt:'2026-01-01'},[otherEmail]:other}));map.set(sessionKey,email);}
 const learn=(lang,n)=>{const c=lang==='zh'?zh:ko;let p=m.loadProgress(lang);for(let i=0;i<n;i++){const r=m.completePersistedLesson(c,m.evaluateLessons(c,p,'ring-wave').nextActiveLesson,'ring-wave','default',lang);assert.equal(r.ok,true,r.reason);p=r.progress;}return p;};
 return {map,koKey,storage,learn,backup:()=>JSON.parse(map.get(vaultKey))[email],sync:p=>m.syncProgressToAccount(p,'local-pbkdf2',email,id),mode:v=>{mode=v;koReads=vaultReads=vaultWrites=0},hook:(phase,key,fn)=>{hook={phase,key,fn}},get vaultWrites(){return vaultWrites}};
}
async function existing(){const f=fixture(),z=f.learn('zh',5),k=f.learn('ko',3);assert.equal(z.xp,150);assert.equal(k.xp,90);assert.equal(await f.sync(z),true);const raw=f.map.get(vaultKey),oldKo=f.map.get(f.koKey);const next=f.learn('zh',1);assert.equal(next.xp,180);return {f,raw,oldKo,next};}
test('actual ZH completion 180 and KO90: single KO read throw aborts secondary vault write, primary exact; recovery retry copies both',async()=>{
 const {f,raw,oldKo,next}=await existing();f.mode('ko-throw');assert.equal(await f.sync(next),false);assert.equal(f.vaultWrites,0);assert.equal(f.map.get(vaultKey),raw);assert.equal(f.map.get(f.koKey),oldKo);
 f.mode('');assert.equal(await f.sync(next),true);assert.equal(f.backup().progressByLang.zh.xp,180);assert.equal(f.backup().progressByLang.ko.xp,90);assert.deepEqual(JSON.parse(f.map.get(vaultKey))[otherEmail],other);
});
test('malformed primary and truly missing previously nonempty book cannot erase its recoverable vault backup; present zero reset is authoritative',async()=>{
 const {f,raw,oldKo,next}=await existing();f.map.set(f.koKey,'{broken');f.mode('');assert.equal(await f.sync(next),false);assert.equal(f.vaultWrites,0);assert.equal(f.map.get(vaultKey),raw);
 f.map.delete(f.koKey);f.mode('');assert.equal(await f.sync(next),false);assert.equal(f.vaultWrites,0);assert.equal(f.map.get(vaultKey),raw);assert.equal(f.map.has(f.koKey),false);
 m.restoreLocalVaultProgress(f.backup().progressByLang,null);assert.equal(m.loadProgress('ko').xp,90);assert.deepEqual(JSON.parse(f.map.get(f.koKey)).completedLessonIds,JSON.parse(oldKo).completedLessonIds);
 m.resetProgress('ko');assert.ok(f.map.has(f.koKey));assert.equal(await f.sync(next),true);assert.equal(f.backup().progressByLang.ko.xp,0);assert.equal(f.backup().progressByLang.zh.xp,180);assert.deepEqual(f.backup().progressByLang.ko.completedLessonIds,[]);
});
test('unknown extension bytes stay in current backup, missing genuinely empty books no loss; caller/UI snapshot never substituted',async()=>{
 const f=fixture(),p=f.learn('zh',1),key=m.storageKeyForLang('zh','default');const extended={...JSON.parse(f.map.get(key)),futureExtension:{opaque:'preserve'}};f.map.set(key,JSON.stringify(extended));
 assert.equal(await f.sync({...p,xp:999,verifiedAtoms:['forged']}),true);assert.equal(f.backup().progressByLang.zh.xp,30);assert.deepEqual(f.backup().progressByLang.zh.futureExtension,extended.futureExtension);assert.equal(f.backup().progressByLang.ko.xp,0);
});
test('all prior backup bytes unchanged on second/third primary comparison failure, vault quota/noop, and vault readback throw',async()=>{
 const {f,raw,next}=await existing();
 for(const fault of ['ko-read2','ko-read3','vault-throw','vault-noop','vault-read3']){f.mode(fault);assert.equal(await f.sync(next),false,fault);assert.equal(f.map.get(vaultKey),raw,fault);}
});
test('concurrent independent vault row or primary change is never overwritten; stale owner switch rolls back exact attempted secondary write',async()=>{
 const {f,raw,oldKo,next}=await existing();const foreign=JSON.stringify({...JSON.parse(raw),[otherEmail]:{...other,marker:'newer independent'}});
 f.mode('');f.hook('read',f.koKey,()=>f.map.set(vaultKey,foreign));assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),foreign);assert.equal(f.vaultWrites,0);
 f.map.set(vaultKey,raw);f.mode('');f.hook('write',vaultKey,()=>f.map.set(vaultKey,foreign));assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),foreign);
 f.map.set(vaultKey,raw);f.mode('');const changed=JSON.stringify({...JSON.parse(oldKo),xp:120});f.hook('write',vaultKey,()=>f.map.set(f.koKey,changed));assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),raw);assert.equal(f.map.get(f.koKey),changed);
 f.map.set(f.koKey,oldKo);f.mode('');f.hook('write',vaultKey,()=>m.setStorageOwner({mode:'local-pbkdf2',id:'synthetic-B'}));assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),raw);assert.deepEqual(JSON.parse(f.map.get(vaultKey))[otherEmail],other);
});
test('mutating vault setter throw rolls back only exact attempted bytes; other writer cannot be reverted',async()=>{
 const {f,raw,next}=await existing();f.mode('');f.hook('write',vaultKey,()=>{throw Error('mutated then throw')});assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),raw);
 const foreign=JSON.stringify({...JSON.parse(raw),[otherEmail]:{...other,marker:'newer'}});f.mode('');f.hook('write',vaultKey,()=>{f.map.set(vaultKey,foreign);throw Error('foreign writer')});assert.equal(await f.sync(next),false);assert.equal(f.map.get(vaultKey),foreign);
});
const params={name:'Synthetic Guest',email:'guest-migration@example.invalid',password:'SyntheticPass123!',migrateGuestProgress:true};
test('opt-in guest migration reads all 8 before creating account/session; failing KO read leaves exact guest progress, retry copies 60/60',async()=>{
 const f=fixture(true);assert.equal(f.learn('zh',2).xp,60);assert.equal(f.learn('ko',2).xp,60);const oldKo=f.map.get(f.koKey),oldZh=f.map.get(m.storageKeyForLang('zh','default'));
 f.mode('ko-throw');let res=await m.registerAccount(params);assert.equal(res.ok,false);assert.match(res.error,/Không đọc được đầy đủ tiến độ/);assert.equal(f.map.has(vaultKey),false);assert.equal(f.map.has(sessionKey),false);assert.equal(f.map.get(f.koKey),oldKo);assert.equal(f.map.get(m.storageKeyForLang('zh','default')),oldZh);
 f.mode('');res=await m.registerAccount(params);assert.equal(res.ok,true,res.error);assert.equal(res.session.syncedProgressByLang.zh.xp,60);assert.equal(res.session.syncedProgressByLang.ko.xp,60);assert.equal(f.map.get(f.koKey),oldKo);
});
test('opt-in guest capture comparison fault or changed scope before write aborts account/session; non-opt-in does not read progress',async()=>{
 const f=fixture(true);f.learn('zh',1);f.learn('ko',1);f.mode('ko-read2');let r=await m.registerAccount(params);assert.equal(r.ok,false);assert.equal(f.map.has(vaultKey),false);assert.equal(f.map.has(sessionKey),false);
 const h=fixture(true);h.learn('zh',1);h.learn('ko',1);h.mode('ko-read3');r=await m.registerAccount(params);assert.equal(r.ok,false);assert.equal(h.map.has(vaultKey),false);assert.equal(h.map.has(sessionKey),false);
 const g=fixture(true);g.learn('ko',1);g.mode('ko-throw');r=await m.registerAccount({...params,migrateGuestProgress:false});assert.equal(r.ok,true,r.error);assert.equal(r.session.syncedProgressByLang,undefined);
});
test('malformed existing vault is never replaced by registration, even without guest migration',async()=>{
 const f=fixture(true),raw='{broken-old-vault';f.map.set(vaultKey,raw);f.mode('');const r=await m.registerAccount({...params,migrateGuestProgress:false});assert.equal(r.ok,false);assert.equal(f.map.get(vaultKey),raw);assert.equal(f.map.has(sessionKey),false);assert.equal(f.vaultWrites,0);
});
test('missing book with unknown prior extension is not deemed empty and is preserved',async()=>{
 const f=fixture();const p=f.learn('zh',1);assert.equal(await f.sync(p),true);
 const v=JSON.parse(f.map.get(vaultKey));v[email].progressByLang.ko.futureExtension={keep:'unknown schema'};const raw=JSON.stringify(v);f.map.set(vaultKey,raw);assert.equal(f.map.has(f.koKey),false);
 f.mode('');assert.equal(await f.sync(p),false);assert.equal(f.map.get(vaultKey),raw);assert.equal(f.vaultWrites,0);
});
test('static local sync is strict, server feature gate and existing online paths untouched',()=>{
 const s=fs.readFileSync('src/core/authClient.ts','utf8');const sync=s.slice(s.indexOf('export async function syncProgressToAccount'),s.indexOf('export function eraseLocalAuthVault'));
 assert.match(sync,/captureLocalProgress\(current,u\)/);assert.match(sync,/writeCapturedLocalVault\(before,nextVault,current,captured\)/);assert.match(sync,/server-httponly/);
 assert.match(s,/VITE_AUTH_API_ENABLED\?\.VITE_AUTH_API_ENABLED|VITE_AUTH_API_ENABLED === 'true'/);assert.match(s,/if \(serverApiKnownUnavailable \|\| !isServerApiEnabled\)/);
});
