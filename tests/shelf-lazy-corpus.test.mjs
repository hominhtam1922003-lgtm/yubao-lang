import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/corpusRequestPool.ts'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {createCorpusRequestPool}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return {promise,resolve,reject};}
test('explicit prefetch and book open coalesce into one exact-language request',async()=>{
 const cache=new Map(),d=deferred();let calls=0;
 const request=createCorpusRequestPool(cache,async key=>{calls++;const v=await d.promise;cache.set(key,v);return v});
 const prefetch=request('zh'),open=request('zh');
 assert.equal(prefetch,open);await Promise.resolve();assert.equal(calls,1);
 const payload={id:'zh',version:'fixture'};d.resolve(payload);
 assert.equal(await prefetch,payload);assert.equal(await open,payload);
 assert.equal(await request('zh'),payload);assert.equal(calls,1);
});
test('languages cannot share a pending or cached corpus',async()=>{
 const cache=new Map(),a=deferred(),b=deferred(),calls=[];
 const request=createCorpusRequestPool(cache,async key=>{calls.push(key);const v=await (key==='en'?a:b).promise;cache.set(key,v);return v});
 const en=request('en'),au=request('en-AU');assert.notEqual(en,au);await Promise.resolve();assert.deepEqual(calls,['en','en-AU']);
 b.resolve({lang:'en-AU'});a.resolve({lang:'en'});assert.equal((await en).lang,'en');assert.equal((await au).lang,'en-AU');
});
test('warm exact cache does not start a new transport',async()=>{
 const corpus={lang:'th'},cache=new Map([['th',corpus]]);
 const request=createCorpusRequestPool(cache,()=>{throw Error('must not fetch')});assert.equal(await request('th'),corpus);
});
test('a shared failed fetch never poisons retry',async()=>{
 const cache=new Map();let calls=0;const request=createCorpusRequestPool(cache,async key=>{if(++calls===1)throw Error('offline');const v={lang:key};cache.set(key,v);return v});
 const a=request('fr'),b=request('fr');assert.equal(a,b);await assert.rejects(a,/offline/);await assert.rejects(b,/offline/);assert.equal(calls,1);assert.equal((await request('fr')).lang,'fr');assert.equal(calls,2);
});
test('synchronous loader failure also releases pending key',async()=>{
 let calls=0;const request=createCorpusRequestPool(new Map(),()=>{if(++calls===1)throw Error('invalid');return Promise.resolve('ok')});
 await assert.rejects(request('ja'),/invalid/);assert.equal(await request('ja'),'ok');assert.equal(calls,2);
});
test('cold shelf returns before any corpus request, only deliberate open can prefetch',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),shelf=fs.readFileSync('src/book/LibraryBookshelfIntro.tsx','utf8');
 const effect=app.slice(app.indexOf('// A preview on the shelf needs no full book data.'),app.indexOf('// Reload isolated progress'));
 assert.match(effect,/if \(view === 'shelf'\) \{\s*setCorpusLoading\(false\);\s*setError\(null\);\s*return;/);
 assert.ok(effect.indexOf("view === 'shelf'")<effect.indexOf('requestCorpus(lang)'));
 assert.doesNotMatch(effect,/requestIdleCallback|setTimeout\(startFetch/);
 const prefetch=app.slice(app.indexOf('const prefetchCorpus'),app.indexOf('installGlobalPaperTexture();'));
 assert.match(prefetch,/saveData\) return/);assert.match(prefetch,/void requestCorpus\(lang\)\.catch/);assert.doesNotMatch(prefetch,/\.then\(/);
 const preview=shelf.slice(shelf.indexOf('const preview ='),shelf.indexOf('const dragStart'));
 assert.doesNotMatch(preview,/onPrefetchBook/);
 assert.match(shelf,/const openBook = \(lang: LangId\).*?onPrefetchBook\?\.\(lang\)/s);
 assert.match(app,/if \(error && view !== 'shelf'\)/);
});
test('late shared responses never install stale profile, locale or shelf',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8');
 const effect=app.slice(app.indexOf('// A preview on the shelf needs no full book data.'),app.indexOf('// Reload isolated progress'));
 assert.match(effect,/isOwnerCurrent\(\) && subscribed && liveViewRef\.current !== 'shelf'/);
 assert.match(effect,/liveProfileRef\.current\.lang === lang && liveProfileRef\.current\.profileId === profile\.profileId/);
 assert.match(effect,/getActiveProgressProfileId\(\) === progressProfileId/);
 assert.match(effect,/if \(!isCurrent\(\)\) return;/);
 assert.match(effect,/if \(!isCurrent\(\) \|\| err\?\.name === 'AbortError'\) return;/);
 assert.match(effect,/return \(\) => \{ subscribed = false; \}/);
 assert.match(app,/profile\.bookOpened \? profile\.resumeOnReload&&profile\.lastLessonId\?'lesson':'toc' : 'shelf'/);
});

// Exercise the actual library component handlers with synthetic hooks/pointer
// events. Real browser native keyboard event generation and touch capture are
// checked separately in the device matrix, not claimed from these fixtures.
const shelfBundle=await build({stdin:{contents:"export * from './src/book/LibraryBookshelfIntro';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',loader:{'.css':'empty'},define:{'import.meta.env.BASE_URL':'"/"'},plugins:[{name:'shelf-input-hooks',setup(b){
 b.onResolve({filter:/^react$/},a=>a.importer.endsWith('LibraryBookshelfIntro.tsx')?{path:'shelf-hooks',namespace:'shelf-test'}:null);
 b.onLoad({filter:/^shelf-hooks$/,namespace:'shelf-test'},()=>({loader:'js',contents:`
 export function useState(init){const h=globalThis.__shelfFixture,i=h.si++;if(!(i in h.state))h.state[i]=typeof init==='function'?init():init;return [h.state[i],v=>h.state[i]=typeof v==='function'?v(h.state[i]):v];}
 export function useRef(init){const h=globalThis.__shelfFixture,i=h.ri++;if(!h.refs[i])h.refs[i]={current:init};return h.refs[i];}
 export function useEffect(){}
 `}));
 b.onResolve({filter:/^\.\.\/core\/pageSound$/},a=>a.importer.endsWith('LibraryBookshelfIntro.tsx')?{path:'sound-stub',namespace:'shelf-test'}:null);
 b.onLoad({filter:/^sound-stub$/,namespace:'shelf-test'},()=>({loader:'js',contents:`export const playPageFlipSound=()=>{};`}));
}}]});
const {LibraryBookshelfIntro}=await import('data:text/javascript;base64,'+Buffer.from(shelfBundle.outputFiles[0].text).toString('base64'));
function shelfFixture(portal3dEnabled=true){
 const h={state:[],refs:[],si:0,ri:0,picks:[],prefetch:[],timers:[],captured:new Set()};
 globalThis.window={matchMedia:()=>({matches:false}),setTimeout:cb=>h.timers.push(cb)};
 const stats=Object.fromEntries(['zh','en','en-AU','ja','ko','th','de','fr'].map(id=>[id,{lessons:0,xp:0,due:0,validated:true}]));
 const props={profile:{lang:'zh',portal3dEnabled,deskAmbiance:'morning',foleyEnabled:false},progressByLang:stats,onToggleFoley(){},onTogglePortal3d(){},onToggleAmbiance(){},onPickBook:x=>h.picks.push(x),onPrefetchBook:x=>h.prefetch.push(x)};
 const render=()=>{globalThis.__shelfFixture=h;h.si=h.ri=0;const root=LibraryBookshelfIntro(props);const nodes=[];const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return;}if(x?.props){nodes.push(x);visit(x.props.children);}};visit(root);return nodes;};
 const get=(id)=>render().find(x=>x.props['data-testid']===id).props;
 const hero=()=>get(portal3dEnabled?'hero-tome-btn':'fallback-tome-btn');
 const currentTarget={setPointerCapture:id=>h.captured.add(id),hasPointerCapture:id=>h.captured.has(id),releasePointerCapture:id=>h.captured.delete(id)};
 const pointer=(id,x=0,y=0,isPrimary=true,pointerType='touch')=>({pointerId:id,clientX:x,clientY:y,isPrimary,pointerType,button:0,currentTarget});
 const control=label=>render().find(x=>x.props['aria-label']===label).props;
 return {h,hero,get,pointer,control,flush(){h.timers.splice(0).forEach(cb=>cb());}};
}
test('shelf single click switches active language only; deliberate pointer double or native keyboard/AT click opens once',()=>{
 const f=shelfFixture();f.get('shelf-book-fr').onClick();assert.equal(f.get('shelf-book-fr')['aria-pressed'],true);
 f.hero().onClick?.({detail:1});assert.deepEqual(f.h.prefetch,[]);assert.deepEqual(f.h.picks,[]);
 f.hero().onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});f.hero().onClick?.({detail:0});f.flush();assert.deepEqual(f.h.prefetch,['fr']);assert.deepEqual(f.h.picks,['fr']);
 for(const dimensional of [true,false]){
  const k=shelfFixture(dimensional);k.hero().onClick?.({detail:0});k.hero().onClick?.({detail:0});k.flush();assert.deepEqual(k.h.picks,['zh']);assert.deepEqual(k.h.prefetch,['zh']);assert.match(k.hero()['aria-label'],/Enter hoặc Space/);
 }
 const c=shelfFixture();const card=c.get('shelf-book-ko');card.onClick();assert.deepEqual(c.h.picks,[]);c.get('shelf-book-ko').onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});c.flush();assert.deepEqual(c.h.picks,['ko']);
});
test('hero rotation retains primary pointer and clears drag on lost capture; secondary contact cannot replace it',()=>{
 const f=shelfFixture();f.hero().onPointerDown(f.pointer(1,0,0));f.hero().onPointerDown(f.pointer(2,100,100,false));
 f.hero().onPointerMove(f.pointer(2,200,100,false));assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 f.hero().onPointerMove(f.pointer(1,30,10));assert.equal(f.hero().style['--mt-yaw'],'-1.5deg');
 f.h.captured.delete(1);f.hero().onLostPointerCapture(f.pointer(1,30,10));f.hero().onPointerMove(f.pointer(1,80,10));assert.equal(f.hero().style['--mt-yaw'],'-1.5deg');
 f.hero().onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});f.flush();assert.deepEqual(f.h.picks,[]); // drag is not a double-open
 f.hero().onPointerDown(f.pointer(3,0,0));f.hero().onPointerMove(f.pointer(3,20,0));assert.equal(f.hero().style['--mt-yaw'],'13.5deg');
 f.hero().onPointerCancel(f.pointer(3,20,0));assert.equal(f.h.captured.size,0);
});
test('single primary touch selects, secondary cancellation cannot clear intent, and explicit mobile Open activates once',()=>{
 const f=shelfFixture(),en=()=>f.get('shelf-book-en');
 en().onPointerDown(f.pointer(1,0,0));en().onPointerDown(f.pointer(2,2,2,false));en().onPointerCancel(f.pointer(2,2,2,false));
 en().onPointerUp(f.pointer(1,1,1));assert.equal(en()['aria-pressed'],true);assert.deepEqual(f.h.picks,[]);
 const open=()=>f.get('btn-take-book');open().onPointerDown(f.pointer(3,0,0));open().onPointerUp(f.pointer(3,1,1));open().onClick();f.flush();assert.deepEqual(f.h.picks,['en']);assert.deepEqual(f.h.prefetch,['en']);
});

test('rotation reset acts on verified primary touch even without compatibility click; exact diagnostic yaw 212.25 returns to front 336',()=>{
 const f=shelfFixture(),reset=()=>f.control('Đưa sách về góc nhìn ban đầu');
 f.hero().onPointerDown(f.pointer(1,0,0));f.hero().onPointerMove(f.pointer(1,315,0));f.hero().onPointerUp(f.pointer(1,315,0));
 assert.equal(f.hero().style['--mt-yaw'],'212.25deg');
 reset().onPointerDown?.(f.pointer(2,0,0));reset().onPointerUp?.(f.pointer(2,0,0));
 assert.equal(f.hero().style['--mt-yaw'],'336deg');assert.equal(f.hero().style['--mt-pitch'],'5deg');assert.deepEqual(f.h.picks,[]);
 reset().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(f.hero().style['--mt-yaw'],'336deg');
});
test('left/right touch rotations happen once despite compatibility click, repeat taps, delayed legacy click, and still accept mouse/keyboard',()=>{
 const f=shelfFixture(),right=()=>f.control('Xoay sách sang phải'),left=()=>f.control('Xoay sách sang trái');
 const touchTap=(get,id)=>{get().onPointerDown?.(f.pointer(id));get().onPointerUp?.(f.pointer(id));};
 const yaw=()=>f.hero().style['--mt-yaw'];
 touchTap(right,1);assert.equal(yaw(),'11deg');
 right().onClick({detail:1,nativeEvent:{pointerType:'touch'}});right().onClick({detail:1,nativeEvent:{sourceCapabilities:{firesTouchEvents:true}}});
 const realNow=Date.now;try{const touchTime=realNow();Date.now=()=>touchTime+700;right().onClick({detail:1,nativeEvent:{}});assert.equal(yaw(),'11deg');Date.now=()=>touchTime+1500;right().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'11deg');}finally{Date.now=realNow;}
 touchTap(right,2);touchTap(right,3);right().onClick({detail:1,nativeEvent:{}});assert.equal(yaw(),'81deg');
 touchTap(left,4);left().onClick({detail:1,nativeEvent:{sourceCapabilities:{firesTouchEvents:true}}});assert.equal(yaw(),'46deg');
 // The physical mouse pointerdown clears the short legacy ghost-click fence.
 left().onPointerDown(f.pointer(5,0,0,true,'mouse'));left().onClick({detail:1,nativeEvent:{pointerType:'mouse'}});assert.equal(yaw(),'11deg');
 right().onClick({detail:0,nativeEvent:{}});assert.equal(yaw(),'46deg');
 assert.deepEqual(f.h.picks,[]);
});
test('rotation controls reject movement including return-to-start, secondary contacts, canceled or lost primary, and unmatched touch click',()=>{
 const f=shelfFixture(),right=()=>f.control('Xoay sách sang phải'),yaw=()=>f.hero().style['--mt-yaw'];
 right().onPointerDown?.(f.pointer(1));right().onPointerMove?.(f.pointer(1,14));right().onPointerMove?.(f.pointer(1,0));right().onPointerUp?.(f.pointer(1));right().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'-24deg');
 right().onPointerDown?.(f.pointer(2));right().onPointerDown?.(f.pointer(3,0,0,false));right().onPointerCancel?.(f.pointer(3,0,0,false));right().onPointerUp?.(f.pointer(3,0,0,false));assert.equal(yaw(),'-24deg');
 right().onPointerUp?.(f.pointer(2));right().onClick({detail:1,nativeEvent:{}});assert.equal(yaw(),'11deg');
 for(const [id,event] of [[4,'onPointerCancel'],[5,'onLostPointerCapture']]){
  right().onPointerDown(f.pointer(id));right()[event](f.pointer(id));right().onPointerUp(f.pointer(id));right().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'11deg');
 }
 right().onPointerUp(f.pointer(7));right().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'11deg');assert.deepEqual(f.h.picks,[]);
});

test('actual iPhone390 trace: one JA touch detail=2 compatibility click and dblclick never opens a selected shelf book',()=>{
 const f=shelfFixture(),card=id=>f.get('shelf-book-'+id),touch=(id,pid)=>{card(id).onPointerDown(f.pointer(pid));card(id).onPointerUp(f.pointer(pid));};
 const realNow=Date.now;let clock=5172.4;Date.now=()=>clock;
 try{
  // Prior real JA native click >3.2 seconds before the failing single restore tap.
  touch('ja',1);card('ja').onClick({detail:1,nativeEvent:{pointerType:'touch',sourceCapabilities:{firesTouchEvents:true}}});
  clock=8350;card('zh').onPointerDown(f.pointer(1001));card('zh').onPointerDown(f.pointer(1002,0,0,false));card('zh').onPointerCancel(f.pointer(1002,0,0,false));card('zh').onPointerUp(f.pointer(1001));assert.equal(card('zh')['aria-pressed'],true);
  clock=8387.4;card('ja').onPointerDown(f.pointer(7));clock=8400;card('ja').onPointerUp(f.pointer(7));assert.equal(card('ja')['aria-pressed'],true);
  card('ja').onClick({detail:2,nativeEvent:{pointerType:'touch',sourceCapabilities:{firesTouchEvents:true}}});
  clock=8420.8;card('ja').onDoubleClick({detail:2,nativeEvent:{sourceCapabilities:{firesTouchEvents:true}}});f.flush();
  assert.deepEqual(f.h.picks,[]);assert.deepEqual(f.h.prefetch,[]);
  // Explicit mobile open remains the only navigation from this sequence.
  const open=()=>f.get('btn-take-book');open().onPointerDown(f.pointer(8));open().onPointerUp(f.pointer(8));open().onClick();f.flush();assert.deepEqual(f.h.picks,['ja']);assert.deepEqual(f.h.prefetch,['ja']);
 }finally{Date.now=realNow;}
});
test('both hero and shelf reject metadata-tagged touch double events and matching legacy fallback; new real mouse stays intentional',()=>{
 for(const type of ['hero','shelf']){
  const f=shelfFixture(),get=()=>type==='hero'?f.hero():f.get('shelf-book-fr'),realNow=Date.now;let clock=10000;Date.now=()=>clock;
  try{
   get().onPointerDown(f.pointer(1));get().onPointerUp(f.pointer(1));
   // Touch provenance beats conflicting pointerType, including late events.
   get().onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:true}}});
   clock+=600;get().onDoubleClick({detail:2,nativeEvent:{}});f.flush();assert.deepEqual(f.h.picks,[]);
   clock+=1000;get().onDoubleClick({detail:2,nativeEvent:{pointerType:'touch'}});f.flush();assert.deepEqual(f.h.picks,[]);
   // A new primary touch then a new physical mouse down on same target.
   get().onPointerDown(f.pointer(2));get().onPointerUp(f.pointer(2));clock+=10;
   get().onPointerDown(f.pointer(3,0,0,true,'mouse'));get().onPointerUp(f.pointer(3,0,0,true,'mouse'));
   get().onDoubleClick({detail:2,nativeEvent:{}});f.flush();assert.deepEqual(f.h.picks,[type==='hero'?'zh':'fr']);
  }finally{Date.now=realNow;}
 }
});
test('explicit real mouse provenance and unrelated control do not share touch fence; native hero keyboard/AT detail0 still opens',()=>{
 for(const nativeEvent of [{pointerType:'mouse'},{sourceCapabilities:{firesTouchEvents:false}}]){
  const f=shelfFixture(),card=()=>f.get('shelf-book-ko');card().onPointerDown(f.pointer(1));card().onPointerUp(f.pointer(1));card().onDoubleClick({detail:2,nativeEvent});f.flush();assert.deepEqual(f.h.picks,['ko']);
 }
 const s=shelfFixture(),en=()=>s.get('shelf-book-en');en().onPointerDown(s.pointer(1));en().onPointerUp(s.pointer(1));
 s.get('shelf-book-de').onDoubleClick({detail:2,nativeEvent:{}});s.flush();assert.deepEqual(s.h.picks,['de']);
 const h=shelfFixture();h.hero().onPointerDown(h.pointer(1));h.hero().onPointerUp(h.pointer(1));h.hero().onClick({detail:0,nativeEvent:{}});h.flush();assert.deepEqual(h.h.picks,['zh']);
});
