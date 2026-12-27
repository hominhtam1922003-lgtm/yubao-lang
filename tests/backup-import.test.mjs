import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/backupImport';export {storageKeyForLang,setActiveProgressProfileId} from './src/core/worldStore';export * from './src/core/storageOwner';export {describeAuthStorage,accountSyncFailureMessage,syncProgressToAccount,registerAccount} from './src/core/authClient';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {parseProgressBackup,applyScopedBackup,storageKeyForLang,MAX_PROGRESS_BACKUP_BYTES,setActiveProgressProfileId,describeAuthStorage,accountSyncFailureMessage,syncProgressToAccount,registerAccount,setStorageOwner}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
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
 const res=await registerAccount({name:'QA Fixture',email:'qa-test@example.test',password:'QaPass123!'});
 assert.equal(res.ok,false);assert.match(res.error,/Không lưu được tài khoản trên trình duyệt/);
 assert.equal(storage.getItem('moc-thu-auth-active-v1'),null);
});
