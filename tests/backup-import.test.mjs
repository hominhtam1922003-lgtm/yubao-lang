import test from 'node:test';
import assert from 'node:assert/strict';
import {build,transform} from 'esbuild';
import {readFileSync} from 'node:fs';
const bundle=await build({stdin:{contents:"export * from './src/core/backupImport';export {storageKeyForLang,setActiveProgressProfileId,getActiveProgressProfileId,loadProgress} from './src/core/worldStore';export * from './src/core/storageOwner';export {describeAuthStorage,accountSyncFailureMessage,syncProgressToAccount,registerLocalAccountFixture} from './src/core/authClient';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {parseProgressBackup,applyScopedBackup,captureProgressBackup,loadProgress,getStorageOwnerRevision,getActiveProgressProfileId,storageKeyForLang,MAX_PROGRESS_BACKUP_BYTES,setActiveProgressProfileId,describeAuthStorage,accountSyncFailureMessage,syncProgressToAccount,registerLocalAccountFixture,setStorageOwner}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const zh={profileId:'default',lang:'zh'},en={profileId:'default',lang:'en'},child={profileId:'qa-child',lang:'zh'};
const snapshot=(id='一',xp=30,lesson='zh:r1:t1:u1')=>({verifiedAtoms:[id],completedLessonIds:[lesson],xp,provisionalAtoms:[],demotedAtoms:[],bookmarkedAtoms:[],blitzRings:[],fsrsDueByAtom:{},activeDates:['2026-12-26'],todayDate:'2026-12-26',todayLessons:1,todayCompletedIds:[lesson]});
const legacy=(context=zh,progress=snapshot())=>({profile:{...context,name:'QA'},progress});
const store=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}};
test('old single-book backup rejects a different active book even if shared lesson IDs overlap',()=>{
 assert.throws(()=>parseProgressBackup(legacy(zh),en),/không thuộc sách đang mở/);
 assert.throws(()=>parseProgressBackup({progress:snapshot()},zh),/không ghi rõ ngôn ngữ/);
 assert.throws(()=>parseProgressBackup({schemaVersion:2,scope:'single-language',lang:'en',profile:zh,progress:snapshot()},en),/ngôn ngữ trong hồ sơ/);
 assert.equal(parseProgressBackup(legacy(zh),zh).languages[0],'zh');
});
test('versioned same-book payload preserves explicit scope and source profile metadata for confirmation',()=>{
 const plan=parseProgressBackup({schemaVersion:2,scope:'single-language',lang:'zh',profile:{...child,name:'Child'},progress:snapshot()},zh);
 assert.equal(plan.mode,'replace-book');assert.equal(plan.sourceProfileId,child.profileId);assert.equal(plan.sourceProfileName,'Child');
 assert.deepEqual(plan.languages,['zh']);
});
test('malformed and unsafe partial records are rejected, including invalid nested FSRS values',()=>{
 for(const progress of [{completedLessonIds:[]},{verifiedAtoms:['一'],completedLessonIds:[],xp:-1},{...snapshot(),verifiedAtoms:[null]},{...snapshot(),fsrsDueByAtom:{一:'invalid'}},{...snapshot(),fsrsCardsByAtom:{一:{due:'2026-12-26',reps:1}}},{...snapshot(),confusionPairs:{一:{二:'5'}}}]){
   assert.throws(()=>parseProgressBackup(legacy(zh,progress),zh),/không hợp lệ/);
 }
 assert.throws(()=>parseProgressBackup(JSON.parse('{"profile":{"lang":"zh"},"progress":{"verifiedAtoms":[],"completedLessonIds":[],"xp":0,"__proto__":{}}}'),zh),/không hợp lệ/);
 assert.throws(()=>parseProgressBackup({progressByLang:{zh:snapshot(),xx:snapshot()}},zh),/ngôn ngữ/);
 assert.throws(()=>parseProgressBackup({progressByLang:{zh:snapshot(),en:{completedLessonIds:[]}}},zh),/không hợp lệ/);
});
test('stale profile or language guard rejects read completion before touching any data',()=>{
 const storage=store(),key=storageKeyForLang('zh','default');
 storage.setItem(key,'old');const before=[...storage.data];
 const plan=parseProgressBackup(legacy(),zh);
 const result=applyScopedBackup(plan,zh,()=>false,storage);
 assert.equal(result.ok,false);assert.match(result.reason,/đã thay đổi/);assert.deepEqual([...storage.data],before);
});
test('same-book replacement after confirmation writes only the explicitly selected profile-language key',()=>{
 const storage=store();
 for(const ctx of [zh,en,child])storage.setItem(storageKeyForLang(ctx.lang,ctx.profileId),JSON.stringify(snapshot('old',90,'old-id')));
 const oldEn=storage.getItem(storageKeyForLang('en','default')),oldChild=storage.getItem(storageKeyForLang('zh',child.profileId));
 const plan=parseProgressBackup(legacy(),zh),res=applyScopedBackup(plan,zh,()=>true,storage);
 assert.equal(res.ok,true);
 assert.equal(JSON.parse(storage.getItem(storageKeyForLang('zh','default'))).xp,30);
 assert.equal(storage.getItem(storageKeyForLang('en','default')),oldEn);
 assert.equal(storage.getItem(storageKeyForLang('zh',child.profileId)),oldChild);
});
test('multi-book merge writes explicit language keys only and retains demoted-word status',()=>{
 const storage=store(),key=storageKeyForLang('zh','default');
 storage.setItem(key,JSON.stringify({...snapshot('一',90),demotedAtoms:['一']}));
 const otherKey=storageKeyForLang('ja','default');storage.setItem(otherKey,'unchanged');
 const plan=parseProgressBackup({progressByLang:{zh:snapshot('二',30),en:snapshot('air',30,'r1-t1-u1')}},zh);
 assert.deepEqual(plan.languages,['zh','en']);assert.equal(plan.mode,'merge-books');
 assert.equal(applyScopedBackup(plan,zh,()=>true,storage).ok,true);
 const restored=JSON.parse(storage.getItem(key));
 assert.deepEqual(restored.demotedAtoms,['一']);assert.ok(restored.verifiedAtoms.includes('二'));assert.equal(restored.xp,90);
 assert.equal(JSON.parse(storage.getItem(storageKeyForLang('en','default'))).verifiedAtoms[0],'air');
 assert.equal(storage.getItem(otherKey),'unchanged');
});
test('failed storage write rolls back earlier scope writes; malformed existing merge does not overwrite',()=>{
 const storage=store(),zhKey=storageKeyForLang('zh','default'),enKey=storageKeyForLang('en','default');
 storage.setItem(zhKey,JSON.stringify(snapshot('一',90)));storage.setItem(enKey,JSON.stringify(snapshot('sun',90,'r1-t1-u1')));
 const before=[...storage.data],set=storage.setItem;
 storage.setItem=(key,v)=>{if(key===enKey)throw Error('quota');set(key,v)};
 const plan=parseProgressBackup({progressByLang:{zh:snapshot('二',30),en:snapshot('air',30,'r1-t1-u1')}},zh);
 const res=applyScopedBackup(plan,zh,()=>true,storage);
 assert.equal(res.ok,false);assert.match(res.reason,/tiến độ cũ chưa bị thay đổi/);assert.deepEqual([...storage.data],before);
 storage.setItem=set;set(enKey,'invalid JSON');
 const beforeMalformed=[...storage.data];assert.equal(applyScopedBackup(plan,zh,()=>true,storage).ok,false);assert.deepEqual([...storage.data],beforeMalformed);
});

test('full-book-sized backup remains inside the same bounded export/import size cap',()=>{
 const ids=Array.from({length:13345},(_,i)=>'词语'+i);
 const card={due:'2027-04-01T00:00:00.000Z',stability:12.2,difficulty:4.8,elapsed_days:8,scheduled_days:30,reps:4,lapses:1,learning_steps:0,state:2,last_review:'2026-12-26T00:00:00.000Z'};
 const progress={...snapshot(),verifiedAtoms:ids,fsrsDueByAtom:Object.fromEntries(ids.map(id=>[id,card.due])),fsrsCardsByAtom:Object.fromEntries(ids.map(id=>[id,card]))};
 const file=JSON.stringify({schemaVersion:2,scope:'single-language',lang:'zh',profile:zh,progress},null,2);
 assert.ok(Buffer.byteLength(file)>2*1024*1024);
 assert.ok(Buffer.byteLength(file)<=MAX_PROGRESS_BACKUP_BYTES);
 const plan=parseProgressBackup(JSON.parse(file),zh);
 assert.equal(Object.keys(plan.progressByLang.zh.fsrsCardsByAtom).length,13345);
});

test('mode-specific disclosure is honest about local password hashes and conditional remote sync',()=>{
 const local=describeAuthStorage('local-pbkdf2',true);
 assert.match(local.title,/trình duyệt này/);assert.match(local.detail,/không đồng bộ sang thiết bị khác/);
 assert.match(local.passwordNote,/mật khẩu được băm/i);assert.match(local.privacyNote,/không được mã hóa bằng mật khẩu/);
 const server=describeAuthStorage('server-httponly',true);assert.match(server.detail,/thử đồng bộ/);assert.match(server.detail,/khi kết nối thành công/);
 assert.match(describeAuthStorage('local-pbkdf2',false).privacyNote,/chỉ lưu cục bộ/);
 assert.match(accountSyncFailureMessage('local-pbkdf2'),/Chưa lưu được bản sao tài khoản trên trình duyệt/);
 assert.match(accountSyncFailureMessage('server-httponly'),/Chưa đồng bộ/);
});
test('local vault sync verifies persisted bytes and never returns true on quota failure or silent no-op',async()=>{
 const storage=store();globalThis.localStorage=storage;setActiveProgressProfileId('default');
 const email='fixture@example.test',key='moc-thu-auth-vault-v1';
 storage.setItem(key,JSON.stringify({[email]:{id:'fixture',name:'Fixture',email,saltHex:'',hashHex:'',createdAt:'2026-12-26T00:00:00Z',progress:snapshot('一',30)}}));
 setStorageOwner({mode:'local-pbkdf2',id:'fixture'});storage.setItem('moc-thu-auth-active-v1',email);
 const before=storage.getItem(key);storage.setItem(storageKeyForLang('zh','default'),JSON.stringify(snapshot('二',90)));
 const set=storage.setItem;
 storage.setItem=(k,v)=>{if(k===key)throw Error('quota');set(k,v)};
 assert.equal(await syncProgressToAccount(snapshot(),'local-pbkdf2',email),false);assert.equal(storage.getItem(key),before);
 storage.setItem=(k,v)=>{if(k!==key)set(k,v)};
 assert.equal(await syncProgressToAccount(snapshot(),'local-pbkdf2',email),false);assert.equal(storage.getItem(key),before);
 storage.setItem=set;
 assert.equal(await syncProgressToAccount(snapshot(),'local-pbkdf2',email),true);
 assert.equal(JSON.parse(storage.getItem(key))[email].progressByLang.zh.xp,90);setStorageOwner(null);
});
test('local account registration does not claim success or open a session when storage rejects vault',async()=>{
 const storage=store();globalThis.localStorage=storage;setActiveProgressProfileId('default');const set=storage.setItem;
 storage.setItem=(k,v)=>{if(k==='moc-thu-auth-vault-v1')throw Error('quota');set(k,v)};
 const res=await registerLocalAccountFixture({name:'QA Fixture',email:'qa-test@example.test',password:'QaPass123!'});
 assert.equal(res.ok,false);assert.match(res.error,/Không lưu được tài khoản trên trình duyệt/);
 assert.equal(storage.getItem('moc-thu-auth-active-v1'),null);
});

// Run actual App and TOC entrypoint callbacks with browser boundary doubles;
// no mocked persistence logic or real learner/account data.
const appSource=readFileSync('src/App.tsx','utf8'),tocSource=readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
const extract=async(source,start,end,name,bindings)=>{
 const from=source.indexOf(start),to=source.indexOf(end,from);assert.ok(from>=0&&to>from);
 const code=(await transform(source.slice(from,to),{loader:'ts'})).code;
 return new Function(...Object.keys(bindings),code+'\nreturn '+name+';')(...Object.values(bindings));
};
const synth={profileId:'default',lang:'zh',name:'Synthetic QA',email:'synthetic@example.test',ageGroup:'adult',foleyEnabled:true};
const init=()=>{const storage=store();globalThis.localStorage=storage;setStorageOwner({mode:'local-pbkdf2',id:'backup-fixture-a'});setActiveProgressProfileId('default');return storage;};
async function exportEntrypoint(storage,observed,live={...synth},ctx={...zh,revision:0},isOwnerCurrent=()=>true){
 const onCaptureBackup=await extract(appSource,'  const handleCaptureBackup =','  const handleImportBackup =','handleCaptureBackup',{
  backupContextRef:{current:ctx},isOwnerCurrent,liveProfileRef:{current:live},profile:synth,getActiveProgressProfileId,captureProgressBackup,progress:observed});
 let blob,clicked=0,notices=[];
 const run=await extract(tocSource,'  const handleExportData =','  // Clean Printed Book Table','handleExportData',{
  onCaptureBackup,MAX_PROGRESS_BACKUP_BYTES,getLocalDateKey:()=>'',activeLangSpec:{nameVi:'Trung'},onNotify:x=>notices.push(x),
  URL:{createObjectURL(b){blob=b;return 'fixture'},revokeObjectURL(){}},document:{createElement(){return {click(){clicked++},remove(){}}},body:{appendChild(){}}}});
 const ok=run();return {ok,clicked,notices,payload:blob?JSON.parse(await blob.text()):null};
}
test('actual export button captures newer durable tab progress; only minimal v2 scope metadata, valid roundtrip',async()=>{
 const s=init(),key=storageKeyForLang('zh','default'),other=storageKeyForLang('ko','default');
 s.setItem(key,JSON.stringify(snapshot('二',60,'lesson2')));s.setItem(other,JSON.stringify(snapshot('가',150,'ko-other')));
 const before=[...s.data],out=await exportEntrypoint(s,snapshot('一',30,'lesson1'));
 assert.equal(out.ok,true);assert.equal(out.clicked,1);assert.deepEqual(Object.keys(out.payload.profile).sort(),['lang','name','profileId']);
 assert.equal(out.payload.progress.xp,60);assert.deepEqual(out.payload.progress.verifiedAtoms,['二']);assert.ok(!JSON.stringify(out.payload).includes(synth.email));
 const plan=parseProgressBackup(out.payload,zh);assert.equal(plan.progressByLang.zh.xp,60);assert.deepEqual([...s.data],before);
});
test('actual export refuses read fault, malformed, erased populated screen, stale owner/profile/book and changed bytes',async()=>{
 const s=init(),key=storageKeyForLang('zh','default'),old=snapshot('一',30,'lesson1'),raw=JSON.stringify(old);s.setItem(key,raw);
 const get=s.getItem;s.getItem=k=>{if(k===key)throw Error('read');return get(k)};
 assert.equal((await exportEntrypoint(s,old)).clicked,0);s.getItem=get;s.setItem(key,'invalid');assert.equal((await exportEntrypoint(s,old)).clicked,0);
 s.removeItem(key);assert.equal((await exportEntrypoint(s,old)).clicked,0);s.setItem(key,raw);
 for(const [live,ctx,owner] of [[synth,{...zh,revision:0},()=>false],[{...synth,profileId:'child'}, {...zh,revision:1},()=>true],[{...synth,lang:'ko'},{...zh,revision:1},()=>true]])assert.equal((await exportEntrypoint(s,old,live,ctx,owner)).clicked,0);
 let reads=0;s.getItem=k=>{if(k===key&&++reads===2)s.setItem(key,JSON.stringify(snapshot('二',60,'lesson2')));return get(k)};
 assert.equal((await exportEntrypoint(s,old)).clicked,0);assert.equal(JSON.parse(get(key)).xp,60);
});
test('fresh missing book can export honest empty v2 and present reset remains exportable',async()=>{
 const s=init(),empty={...snapshot(),xp:0,verifiedAtoms:[],completedLessonIds:[],todayCompletedIds:[],activeDates:[],todayLessons:0};
 assert.equal((await exportEntrypoint(s,empty)).payload.progress.xp,0);
 s.setItem(storageKeyForLang('zh','default'),JSON.stringify(empty));assert.equal((await exportEntrypoint(s,snapshot())).payload.progress.xp,0);
});
async function importEntrypoint(storage,payload,{afterApply=()=>{},confirm=()=>true,owner=()=>true,live={...synth}}={}){
 const ctx={...zh,revision:0},notices=[],out={};
 const summaries=await extract(appSource,'  const refreshShelfSummaries =','  const evalState =','refreshShelfSummaries',{
  ALL_LANG_IDS:['zh','en','en-AU','ja','ko','th','de','fr'],corpusCacheRef:{current:new Map()},setProgressByLang:updater=>out.shelves=updater({ko:{xp:777}}),
  getSavedProgressSummaryByLang:()=>{throw Error('unexpected tolerant shelf read')},evaluateLessons:()=>{throw Error('no corpus fixture')}});
 class Reader {readAsText(){this.result=JSON.stringify(payload);this.onload()}}
 const run=await extract(appSource,'  const handleImportBackup =','  const handleLogout =','handleImportBackup',{
  MAX_PROGRESS_BACKUP_BYTES,flashToast:x=>notices.push(x),backupContextRef:{current:ctx},isOwnerCurrent:owner,
  liveProfileRef:{current:live},getActiveProgressProfileId,FileReader:Reader,parseProgressBackup,FOREST_LANGUAGES:[],familyProfiles:[],authSession:{user:null},
  window:{confirm},applyScopedBackup:(...a)=>{const r=applyScopedBackup(...a);afterApply(r);return r},clearTopicRoute:()=>{},
  ownerRevision:getStorageOwnerRevision(),setPathwayContext:()=>{},loadProgress,setProgress:p=>out.visible=p,refreshShelfSummaries:summaries,syncWithWarning:p=>out.sync=p});
 run({size:JSON.stringify(payload).length});return {...out,notices};
}
test('actual import callback shows/syncs exact verified result despite subsequent read fault; reload after recovery agrees',async()=>{
 const s=init(),key=storageKeyForLang('zh','default');s.setItem(key,JSON.stringify(snapshot('一',30,'lesson1')));
 const get=s.getItem,restored=snapshot('二',90,'lesson3');
 const out=await importEntrypoint(s,legacy(zh,restored),{afterApply:r=>{assert.equal(r.ok,true);s.getItem=k=>{if(k===key)throw Error('post-commit');return get(k)}}});
 assert.equal(out.visible.xp,90);assert.equal(out.sync.xp,90);assert.equal(out.shelves.zh.xp,90);assert.match(out.notices.at(-1),/Đã khôi phục/);
 assert.equal(JSON.parse(get(key)).xp,90);s.getItem=get;assert.equal(loadProgress('zh').xp,90);
});
test('actual import multi-book excludes active book write; verified visible/current and imported shelf snapshot',async()=>{
 const s=init(),key=storageKeyForLang('zh','default');s.setItem(key,JSON.stringify(snapshot('一',30,'lesson1')));const before=s.getItem(key);
 const out=await importEntrypoint(s,{progressByLang:{en:snapshot('air',90,'other')}});
 assert.equal(out.visible.xp,30);assert.equal(out.shelves.en.xp,90);assert.equal(out.shelves.ko.xp,777);assert.equal(s.getItem(key),before);
});
test('actual import no-op/quota/readback failure or stale owner never claims success, updates UI or sync',async()=>{
 for(const mode of ['noop','quota','readback','owner']){
  const s=init(),key=storageKeyForLang('zh','default'),old=JSON.stringify(snapshot('一',30,'lesson1'));s.setItem(key,old);
  const set=s.setItem,get=s.getItem;let failed=false,current=true;
  s.setItem=(k,v)=>{if(k===key&&!failed){failed=true;if(mode==='noop')return;if(mode==='quota')throw Error('quota');if(mode==='owner')current=false;if(mode==='readback'){set(k,v);s.getItem=k2=>{s.getItem=get;if(k2===key)throw Error('readback');return get(k2)};return;}}set(k,v)};
  const out=await importEntrypoint(s,legacy(zh,snapshot('二',90,'lesson3')),{owner:()=>current});
  assert.equal(out.visible,undefined,mode);assert.equal(out.sync,undefined,mode);assert.ok(!out.notices.some(x=>x.includes('Đã khôi phục')),mode);
  assert.equal(get(key),old,mode);
 }
});

test('raw-null export refuses every meaningful observed progress-only field (no fabricated empty backup)',async()=>{
 const s=init(),empty={...snapshot(),xp:0,verifiedAtoms:[],completedLessonIds:[],todayCompletedIds:[],activeDates:[],todayLessons:0};
 const fields={provisionalAtoms:['一'],demotedAtoms:['二'],reassessedSenseKeys:['sense'],blitzRings:[1],
  fsrsDueByAtom:{一:'2026-12-27T00:00:00Z'},fsrsCardsByAtom:{一:{due:'2026-12-27T00:00:00Z'}},
  confusionPairs:{一:{二:1}},activeDates:['2026-12-26'],todayCompletedIds:['lesson1'],todayLessons:1};
 for(const [field,value] of Object.entries(fields)){
  const out=await exportEntrypoint(s,{...empty,[field]:value});
  assert.equal(out.clicked,0,field);assert.equal(out.payload,null,field);
 }
});
test('actual export strips arbitrary nested imported FSRS extras without changing stored historical cards',async()=>{
 const s=init(),key=storageKeyForLang('zh','default');
 const card={due:'2026-12-27T00:00:00Z',stability:1,difficulty:5,elapsed_days:0,scheduled_days:1,reps:1,lapses:0,state:1,learning_steps:0,last_review:'2026-12-26T00:00:00Z'};
 const legacyCard={...card,email:'synthetic@example.invalid',age:99,settings:{private:true}};
 const parsed=parseProgressBackup(legacy(zh,{...snapshot(),fsrsCardsByAtom:{一:legacyCard}}),zh);
 assert.equal(parsed.progressByLang.zh.fsrsCardsByAtom.一.email,legacyCard.email);
 assert.equal(applyScopedBackup(parsed,zh,()=>true,s).ok,true);
 const before=s.getItem(key),out=await exportEntrypoint(s,snapshot());
 assert.equal(out.clicked,1);assert.deepEqual(out.payload.progress.fsrsCardsByAtom.一,card);
 assert.deepEqual(parseProgressBackup(out.payload,zh).progressByLang.zh.fsrsCardsByAtom.一,card);
 assert.equal(s.getItem(key),before);assert.equal(JSON.parse(before).fsrsCardsByAtom.一.email,legacyCard.email);
});
