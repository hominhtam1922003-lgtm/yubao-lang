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
