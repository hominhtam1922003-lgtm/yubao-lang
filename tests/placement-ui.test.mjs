import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/placementGoalStore.ts'; export * from './src/core/placementPlan.ts'; export * from './src/core/storageOwner.ts'; export {setActiveProgressProfileId} from './src/core/worldStore.ts';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const store=new Map();
globalThis.localStorage={get length(){return store.size},key:i=>[...store.keys()][i]??null,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const activate=(id,profile='default')=>{m.setStorageOwner(id?{mode:'local-pbkdf2',id}:null);m.setActiveProgressProfileId(profile);return m.getStorageOwnerRevision()};
test('placement goal persists only in the exact account, family profile and book; stale owners fail closed',()=>{
 m.initializeStorageOwner();m.setActiveProgressProfileId('default');
 let guest=m.getStorageOwnerRevision();
 assert.equal(m.readPlacementGoal('default','zh',guest),'beginner');
 assert.equal(m.writePlacementGoal('default','zh',guest,'intermediate'),true);
 let a=activate('account-a');
 assert.equal(m.readPlacementGoal('default','zh',a),'beginner');
 assert.equal(m.writePlacementGoal('default','zh',a,'advanced'),true);
 assert.equal(m.readPlacementGoal('default','en',a),'beginner');
 m.setActiveProgressProfileId('child');
 assert.equal(m.readPlacementGoal('child','zh',a),'beginner');
 assert.equal(m.writePlacementGoal('child','zh',a,'intermediate'),true);
 assert.equal(m.writePlacementGoal('default','zh',a,'beginner'),false);
 let b=activate('account-b');
 assert.equal(m.readPlacementGoal('default','zh',b),'beginner');
 assert.equal(m.writePlacementGoal('default','zh',b,'intermediate'),true);
 assert.equal(m.writePlacementGoal('default','zh',a,'beginner'),false);
 m.clearPlacementGoal('default','zh',a);
 assert.equal(m.readPlacementGoal('default','zh',b),'intermediate');
 a=activate('account-a');
 assert.equal(m.readPlacementGoal('default','zh',a),'advanced');
 assert.equal(m.readPlacementGoal('default','zh',a),'advanced'); // same-owner reload
 m.setActiveProgressProfileId('child');
 assert.equal(m.readPlacementGoal('child','zh',a),'intermediate');
 m.clearPlacementGoal('child','zh',a);
 assert.equal(m.readPlacementGoal('child','zh',a),'beginner');
 m.setActiveProgressProfileId('default');
 assert.equal(m.readPlacementGoal('default','zh',a),'advanced');
 guest=activate(null);
 assert.equal(m.readPlacementGoal('default','zh',guest),'intermediate');
 assert.ok([...store.keys()].filter(k=>k.includes('placement-goal')).every(k=>k.includes('moc-thu-scope-v2:')));
 assert.ok(![...store.keys()].some(k=>k.includes('worldtree-progress')||k.includes('last-open')||k.includes('fsrs')));
});
test('optional response matching preserves NFC, skips empty and does not equate mismatch to incorrect skills',()=>{
 const probe={target:'école'};
 assert.equal(m.classifyPlacementResponse(probe,'  école  '),'exact-match');
 assert.equal(m.classifyPlacementResponse(probe,'établissement'),'different-response');
 assert.equal(m.classifyPlacementResponse(probe,'  '),'skipped');
});
test('TOC placement is explicit, normal resume and full standard opening stay intact; diagnostic cannot write progress',()=>{
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
 const panel=fs.readFileSync('src/book/PlacementPanel.tsx','utf8');
 assert.match(toc,/data-testid="toc-nav-placement"/);assert.match(toc,/activePanel === 'placement'/);
 assert.match(toc,/data-testid="btn-continue-learning"/);assert.match(toc,/onOpenLesson\(nextLesson\)/);
 assert.match(panel,/studyGate\(corpus, lesson, learned, statuses\)/);
 assert.match(panel,/if \(!eligible\(lesson\)\)/);assert.match(panel,/onOpenLesson\(lesson\)/);
 assert.match(panel,/isPlacementOwnerCurrent\(profileId, ownerRevision\)/);
 assert.match(panel,/writePlacementGoal\(profileId, lang, ownerRevision, next\)/);
 assert.match(panel,/classifyPlacementResponse\(current, value\)/);
 assert.match(panel,/Không có điểm, XP, xác nhận trình độ hay thay đổi tiến độ/);
 assert.doesNotMatch(panel,/saveProgress\(|setProgress\(|completeLesson\(|reviewAtomFsrs\(|setProfile\(/);
 assert.doesNotMatch(panel,/\{current\.target\}/); // answers remain hidden even after submission
});

test('French and German metadata separates curriculum and external reference; placement copy distinguishes internal recommendation and typed match',()=>{
 const registry=fs.readFileSync('src/core/languageRegistry.ts','utf8');
 const rows=[...registry.matchAll(/\{\s*id: '([^']+)',[\s\S]*?examSystemLabel: '([^']+)',\s*\},/g)];
 assert.deepEqual(rows.map(r=>r[1]),['zh','en','en-AU','ja','ko','th','de','fr']);
 const byId=Object.fromEntries(rows.map(r=>[r[1],r]));
 assert.equal(byId.fr[2],'DELF / CEFR');assert.equal(byId.de[2],'Goethe / CEFR');
 for(const lang of ['de','fr']){
  const subtitles=[...byId[lang][0].matchAll(/(?:shortSubtitleVi|subtitleVi): '([^']+)'/g)].map(m=>m[1]);
  assert.equal(subtitles.length,2);assert.ok(subtitles.every(s=>!/(?:DELF|DALF|Goethe|CEFR|[ABC][12]–[ABC][12])/u.test(s)));
 }
 assert.doesNotMatch(registry,/DELF[^'\n]*C[12]/u);
 const shelf=fs.readFileSync('src/book/LibraryBookshelfIntro.tsx','utf8');
 assert.match(shelf,/Khung tham khảo/);assert.match(shelf,/Tham khảo, không phải chương trình hay chứng chỉ chính thức/);
 const panel=fs.readFileSync('src/book/PlacementPanel.tsx','utf8');
 assert.match(panel,/Chọn mục tiêu học/);assert.match(panel,/Bài gợi ý trong Tủ Sách/);assert.match(panel,/không phải kết quả kiểm tra cấp độ hay chứng nhận bên ngoài/);
 assert.match(panel,/chỉ đo mức khớp cách viết với kho từ/);assert.match(panel,/Không có điểm, XP, xác nhận trình độ hay thay đổi tiến độ/);
 assert.match(panel,/placement-gap-summary/);assert.match(panel,/placement-open-foundation/);assert.match(panel,/studyGate\(corpus, lesson, learned, statuses\)/);
 assert.match(panel,/Không quy đổi thành cấp độ, điểm hay XP/);
});
