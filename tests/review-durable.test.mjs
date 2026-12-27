import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
const b=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/storageOwner';export * from './src/core/lessonIntegrity';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const r=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const corpus=JSON.parse(readFileSync('public/data/zh-world-compiled.json','utf8')),lesson=corpus.lessons[0],atom=lesson.w[0],old='2020-01-01T00:00:00.000Z',now=new Date('2026-12-27T12:00:00.000Z');
function fixture(mode='write'){
 const m=new Map();let writes=0,behavior='write';
 globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>{writes++;if(behavior==='throw')throw Error('quota');if(behavior==='noop')return;m.set(k,v);},removeItem:k=>m.delete(k)};
 r.setStorageOwner({mode:'account',id:'synthetic-review-A'});r.setActiveProgressProfileId('child-A');
 const p=r.completeLesson(r.loadProgress('zh'),lesson,'zh',corpus);const due={...p,fsrsDueByAtom:{...p.fsrsDueByAtom,[atom]:old},fsrsCardsByAtom:{...p.fsrsCardsByAtom,[atom]:{...p.fsrsCardsByAtom[atom],due:old,last_review:old}}};
 r.saveProgress(due,'zh');const key=r.storageKeyForLang('zh','child-A'),raw=m.get(key),rev=r.getStorageOwnerRevision();
 behavior=mode;writes=0;return {m,key,raw,rev,due,get writes(){return writes;},setMode:x=>{behavior=x;}};
}
const grade=f=>r.reviewPersistedGrade(corpus,atom,'good',f.rev,'child-A','zh',now);
for(const mode of ['throw','noop'])test('durable review fails closed on '+mode+'; raw due/XP and scope stay unchanged',()=>{
 const f=fixture(mode);const result=grade(f);assert.equal(result.ok,false);assert.match(result.reason,/Không lưu được lịch ôn/);assert.equal(f.m.get(f.key),f.raw);assert.equal(r.loadProgress('zh').xp,30);assert.equal(r.loadProgress('zh').fsrsDueByAtom[atom],old);assert.equal(f.writes,1);
 // A real retry once the storage is writable earns exactly one ordinary grade.
 f.setMode('write');const retry=grade(f);assert.equal(retry.ok,true);assert.equal(retry.changed,true);assert.equal(retry.progress.xp,38);assert.equal(f.m.get(f.key),JSON.stringify(retry.progress));
});
test('success persists exact bytes; repeated due event and later practice do not earn extra XP or writes',()=>{
 const f=fixture();const first=grade(f);assert.equal(first.ok,true);assert.equal(first.changed,true);assert.equal(first.progress.xp,38);assert.equal(f.m.get(f.key),JSON.stringify(first.progress));assert.equal(f.writes,1);
 for(const t of [new Date(+now+500),new Date(+now+3000)]){const again=r.reviewPersistedGrade(corpus,atom,'good',f.rev,'child-A','zh',t);assert.equal(again.ok,true);assert.equal(again.changed,false);assert.equal(again.progress.xp,38);}
 assert.equal(f.writes,1);assert.equal(r.loadProgress('zh').xp,38);
});
test('stale owner, profile, book, ineligible atom and malformed raw storage never write',()=>{
 const f=fixture();const original=f.m.get(f.key);
 r.setStorageOwner({mode:'account',id:'synthetic-review-B'});r.setActiveProgressProfileId('child-A');assert.equal(grade(f).ok,false);
 r.setStorageOwner({mode:'account',id:'synthetic-review-A'});r.setActiveProgressProfileId('child-B');const rev=r.getStorageOwnerRevision();assert.equal(r.reviewPersistedGrade(corpus,atom,'good',rev,'child-A','zh',now).ok,false);
 r.setActiveProgressProfileId('child-A');assert.equal(r.reviewPersistedGrade(corpus,atom,'good',rev,'child-A','en',now).ok,false);assert.equal(r.reviewPersistedGrade(corpus,'not-a-real-atom','good',rev,'child-A','zh',now).ok,false);
 assert.equal(f.m.get(f.key),original);f.m.set(f.key,'{invalid');assert.equal(r.reviewPersistedGrade(corpus,atom,'good',rev,'child-A','zh',now).ok,false);assert.equal(f.m.get(f.key),'{invalid');assert.equal(f.writes,0);
});
test('another tab changing stored snapshot before write is not overwritten',()=>{
 const f=fixture();const oldGet=globalThis.localStorage.getItem;let reads=0;
 const newer={...f.due,xp:123};globalThis.localStorage.getItem=k=>{if(k===f.key&&++reads===3)f.m.set(k,JSON.stringify(newer));return oldGet(k);};const out=grade(f);assert.equal(out.ok,false);assert.equal(f.m.get(f.key),JSON.stringify(newer));assert.equal(f.writes,0);
});
test('ordinary review UI only advances after synchronous durable result; topic-only preview remains local',()=>{
 const app=readFileSync('src/App.tsx','utf8'),toc=readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
 const h=app.slice(app.indexOf('const handleReviewGrade ='),app.indexOf('const handleAuthSuccess ='));
 assert.match(h,/reviewPersistedGrade\(/);assert.match(h,/if\(!result\.ok\)\{flashToast\(result\.reason\);return false;\}/);assert.ok(h.indexOf('if(!result.ok)')<h.indexOf('Đã lưu lịch ôn'));assert.ok(h.indexOf('if(!result.ok)')<h.indexOf('setProgress(result.progress)'));
 const g=toc.slice(toc.indexOf('const handleGradeReviewCard ='),toc.indexOf('// Keyboard shortcuts inside Sổ Ôn Chữ'));
 assert.match(g,/if \(reviewDeckMode !== 'topic-verified' && !onReviewGrade\(atomId, grade\)\) return;/);assert.ok(g.indexOf('!onReviewGrade')<g.indexOf('reviewPassRef.current = next'));assert.ok(g.indexOf('!onReviewGrade')<g.indexOf('setRevealedReviewId(null)'));
});

test('malformed nested FSRS card calculation fails closed without persistence or XP',()=>{
 const f=fixture();const corrupted={...f.due,fsrsCardsByAtom:{...f.due.fsrsCardsByAtom,[atom]:{...f.due.fsrsCardsByAtom[atom],last_review:{toString:null,valueOf:null}}}};
 const bytes=JSON.stringify(corrupted);f.m.set(f.key,bytes);
 const result=grade(f);assert.equal(result.ok,false);assert.equal(f.m.get(f.key),bytes);assert.equal(f.writes,0);assert.equal(r.loadProgress('zh').xp,30);
 f.m.set(f.key,f.raw);const retry=grade(f);assert.equal(retry.ok,true);assert.equal(retry.progress.xp,38);assert.equal(f.writes,1);
});
