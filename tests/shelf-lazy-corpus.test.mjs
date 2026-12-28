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
 export function useEffect(f){const h=globalThis.__shelfFixture;if(h.runEffects)h.effects.push(f);}
 `}));
 b.onResolve({filter:/^\.\.\/core\/pageSound$/},a=>a.importer.endsWith('LibraryBookshelfIntro.tsx')?{path:'sound-stub',namespace:'shelf-test'}:null);
 b.onLoad({filter:/^sound-stub$/,namespace:'shelf-test'},()=>({loader:'js',contents:`export const playPageFlipSound=()=>{};`}));
}}]});
const {LibraryBookshelfIntro,SHELF_BOOKS}=await import('data:text/javascript;base64,'+Buffer.from(shelfBundle.outputFiles[0].text).toString('base64'));
function shelfFixture(portal3dEnabled=true){
 const h={state:[],refs:[],si:0,ri:0,picks:[],prefetch:[],timers:[],captured:new Set()};
 globalThis.window={matchMedia:()=>({matches:false}),setTimeout:cb=>h.timers.push(cb)};
 const stats=Object.fromEntries(['zh','en','en-AU','ja','ko','th','de','fr'].map(id=>[id,{lessons:0,xp:0,due:0,validated:true}]));
 const props={profile:{lang:'zh',portal3dEnabled,deskAmbiance:'morning',foleyEnabled:false},progressByLang:stats,onToggleFoley(){},onTogglePortal3d(){},onToggleAmbiance(){},onPickBook:x=>h.picks.push(x),onPrefetchBook:x=>h.prefetch.push(x)};
 const render=()=>{globalThis.__shelfFixture=h;h.si=h.ri=0;h.effects=[];const root=LibraryBookshelfIntro(props);const nodes=[];const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return;}if(x?.props){nodes.push(x);visit(x.props.children);}};visit(root);for(const effect of h.effects)effect();return nodes;};
 const get=(id)=>render().find(x=>x.props['data-testid']===id).props;
 const hero=()=>get(portal3dEnabled?'hero-tome-btn':'fallback-tome-btn');
 const currentTarget={setPointerCapture:id=>h.captured.add(id),hasPointerCapture:id=>h.captured.has(id),releasePointerCapture:id=>h.captured.delete(id)};
 const pointer=(id,x=0,y=0,isPrimary=true,pointerType='touch')=>({pointerId:id,clientX:x,clientY:y,isPrimary,pointerType,button:0,target:currentTarget,currentTarget});
 const control=label=>render().find(x=>x.props['aria-label']===label).props;
 return {h,hero,get,pointer,control,render,flush(){h.timers.splice(0).forEach(cb=>cb());}};
}
test('shelf single click switches active language only; deliberate pointer double or native keyboard/AT click opens once',()=>{
 const f=shelfFixture();f.get('shelf-book-fr').onClick({detail:1,nativeEvent:{pointerType:'mouse'}});assert.equal(f.get('shelf-book-fr')['aria-pressed'],true);
 f.hero().onClick?.({detail:1});assert.deepEqual(f.h.prefetch,[]);assert.deepEqual(f.h.picks,[]);
 f.hero().onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});f.hero().onClick?.({detail:0});f.flush();assert.deepEqual(f.h.prefetch,['fr']);assert.deepEqual(f.h.picks,['fr']);
 for(const dimensional of [true,false]){
  const k=shelfFixture(dimensional);k.hero().onClick?.({detail:0});k.hero().onClick?.({detail:0});k.flush();assert.deepEqual(k.h.picks,['zh']);assert.deepEqual(k.h.prefetch,['zh']);assert.match(k.hero()['aria-label'],/Enter hoặc Space/);
 }
 const c=shelfFixture();const card=c.get('shelf-book-ko');card.onClick({detail:1,nativeEvent:{pointerType:'mouse'}});assert.deepEqual(c.h.picks,[]);c.get('shelf-book-ko').onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});c.flush();assert.deepEqual(c.h.picks,['ko']);
});
test('hero rotation retains primary pointer and clears drag on lost capture; secondary contact cannot replace it',()=>{
 const f=shelfFixture();f.hero().onPointerDown(f.pointer(1,0,0));assert.equal(f.h.captured.size,0);f.hero().onPointerDown(f.pointer(2,100,100,false));
 f.hero().onPointerMove(f.pointer(2,200,100,false));assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 f.hero().onPointerMove(f.pointer(1,30,10));assert.equal(f.hero().style['--mt-yaw'],'-1.5deg');assert.equal(f.hero().style['--mt-pitch'],'5deg');assert.deepEqual([...f.h.captured],[1]);
 f.h.captured.delete(1);f.hero().onLostPointerCapture(f.pointer(1,30,10));assert.equal(f.hero().style['--mt-yaw'],'-24deg');f.hero().onPointerMove(f.pointer(1,80,10));assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 f.hero().onDoubleClick({detail:2,nativeEvent:{pointerType:'mouse',sourceCapabilities:{firesTouchEvents:false}}});f.flush();assert.deepEqual(f.h.picks,[]); // drag is not a double-open
 f.hero().onPointerDown(f.pointer(3,0,0));f.hero().onPointerMove(f.pointer(3,20,0));assert.equal(f.hero().style['--mt-yaw'],'-9deg');assert.deepEqual([...f.h.captured],[3]);
 f.hero().onPointerCancel(f.pointer(3,20,0));assert.equal(f.h.captured.size,0);assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 // Predominantly vertical touch never captures or turns the book, even if a later move becomes horizontal.
 f.hero().onPointerDown(f.pointer(4,0,0));f.hero().onPointerMove(f.pointer(4,10,30));assert.equal(f.h.captured.size,0);assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 f.hero().onPointerMove(f.pointer(4,90,30));f.hero().onPointerUp(f.pointer(4,90,30));assert.equal(f.h.captured.size,0);assert.equal(f.hero().style['--mt-yaw'],'-24deg');
 f.hero().onDoubleClick({detail:2,nativeEvent:{pointerType:'touch',sourceCapabilities:{firesTouchEvents:true}}});f.flush();assert.deepEqual(f.h.picks,[]);assert.deepEqual(f.h.prefetch,[]);
});
test('single primary touch selects, secondary cancellation cannot clear intent, and explicit mobile Open activates once',()=>{
 const f=shelfFixture(),en=()=>f.get('shelf-book-en');
 en().onPointerDown(f.pointer(1,0,0));en().onPointerDown(f.pointer(2,2,2,false));en().onPointerCancel(f.pointer(2,2,2,false));
 en().onPointerUp(f.pointer(1,1,1));assert.equal(en()['aria-pressed'],true);assert.deepEqual(f.h.picks,[]);
 const open=()=>f.get('btn-take-book');open().onPointerDown(f.pointer(3,0,0));open().onPointerUp(f.pointer(3,1,1));open().onClick({detail:1,nativeEvent:{pointerType:'touch',sourceCapabilities:{firesTouchEvents:true}}});f.flush();assert.deepEqual(f.h.picks,['en']);assert.deepEqual(f.h.prefetch,['en']);
});


// User-approved antique design removes visible rotation/reset buttons. The
// same behavior is verified via stronger direct book gestures, keyboard Home,
// and a valid reselect of the current edition; no unrelated guard is removed.
test('valid reselect touch resets readable rear after diagnostic yaw 212.25 to front 336 without compatibility click or route',()=>{
 const f=shelfFixture(),selected=()=>f.get('shelf-book-zh');
 f.hero().onPointerDown(f.pointer(1,0,0));f.hero().onPointerMove(f.pointer(1,315,0));assert.equal(f.hero().style['--mt-yaw'],'212.25deg');f.hero().onPointerUp(f.pointer(1,315,0));
 assert.equal(f.hero().style['--mt-yaw'],'180deg');
 selected().onPointerDown(f.pointer(2,0,0));selected().onPointerUp(f.pointer(2,0,0));
 assert.equal(f.hero().style['--mt-yaw'],'336deg');assert.equal(f.hero().style['--mt-pitch'],'5deg');assert.deepEqual(f.h.picks,[]);
 selected().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(f.hero().style['--mt-yaw'],'336deg');
 assert(!f.render().some(x=>x.props.className==='mt-rotate-tools'));
});
test('direct keyboard arrows rotate/pitch, Home restores front, native keyboard/AT and real mouse remain deliberate',()=>{
 const f=shelfFixture(),yaw=()=>f.hero().style['--mt-yaw'],pitch=()=>f.hero().style['--mt-pitch'];
 const key=k=>{let prevented=false;f.hero().onKeyDown({key:k,preventDefault:()=>{prevented=true}});assert.ok(prevented,k);};
 key('ArrowRight');assert.equal(yaw(),'1deg');key('ArrowRight');assert.equal(yaw(),'26deg');key('ArrowLeft');assert.equal(yaw(),'1deg');
 key('ArrowUp');assert.equal(pitch(),'0deg');for(let i=0;i<12;i++)key('ArrowUp');assert.equal(pitch(),'-32deg');
 for(let i=0;i<20;i++)key('ArrowDown');assert.equal(pitch(),'32deg');key('Home');assert.equal(yaw(),'-24deg');assert.equal(pitch(),'5deg');assert.deepEqual(f.h.picks,[]);
 f.hero().onClick({detail:0,nativeEvent:{}});f.flush();assert.deepEqual(f.h.picks,['zh']);
});
test('reselect and mobile Open reject touch movement including return-to-start, secondary cancellation, lost capture and legacy compatibility clicks',()=>{
 const f=shelfFixture(),card=()=>f.get('shelf-book-zh'),open=()=>f.get('btn-take-book'),yaw=()=>f.hero().style['--mt-yaw'];
 f.hero().onPointerDown(f.pointer(9));f.hero().onPointerMove(f.pointer(9,240));assert.equal(yaw(),'156deg');f.hero().onPointerUp(f.pointer(9,240));assert.equal(yaw(),'180deg');
 for(const get of [card,open]){
  get().onPointerDown(f.pointer(1));get().onPointerMove(f.pointer(1,14));get().onPointerMove(f.pointer(1,0));get().onPointerUp(f.pointer(1));get().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'180deg');
  for(const [id,event] of [[4,'onPointerCancel'],[5,'onLostPointerCapture']]){
   get().onPointerDown(f.pointer(id));get()[event](f.pointer(id));get().onPointerUp(f.pointer(id));get().onClick({detail:1,nativeEvent:{pointerType:'touch'}});assert.equal(yaw(),'180deg');
  }
 }
 assert.deepEqual(f.h.picks,[]);
 card().onPointerDown(f.pointer(2));card().onPointerDown(f.pointer(3,0,0,false));card().onPointerCancel(f.pointer(3,0,0,false));card().onPointerUp(f.pointer(2));assert.equal(yaw(),'336deg');
 const realNow=Date.now;try{const t=realNow();Date.now=()=>t+700;card().onClick({detail:1,nativeEvent:{}});assert.equal(yaw(),'336deg');}finally{Date.now=realNow;}
 open().onPointerDown(f.pointer(8,0,0,true,'mouse'));open().onClick({detail:1,nativeEvent:{pointerType:'mouse'}});f.flush();assert.deepEqual(f.h.picks,['zh']);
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
  const open=()=>f.get('btn-take-book');open().onPointerDown(f.pointer(8));open().onPointerUp(f.pointer(8));open().onClick({detail:1,nativeEvent:{pointerType:'touch',sourceCapabilities:{firesTouchEvents:true}}});f.flush();assert.deepEqual(f.h.picks,['ja']);assert.deepEqual(f.h.prefetch,['ja']);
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

test('eight antique editions use exact distinct physical profiles and all 41 versioned approved image bytes',async()=>{
 const {createHash}=await import('node:crypto'),proof=JSON.parse(fs.readFileSync('tests/fixtures/antique-v2-assets.json','utf8'));
 assert.equal(proof.count,41);assert.equal(proof.assets.length,41);assert.equal(new Set(proof.assets.map(x=>x.path)).size,41);
 assert.equal(proof.totalBytes,7191868);assert.equal(proof.assets.slice(0,33).reduce((n,x)=>n+x.bytes,0),4787084);assert.equal(proof.assets.slice(33).reduce((n,x)=>n+x.bytes,0),2404784);
 for(const row of proof.assets){const bytes=fs.readFileSync(row.path);assert.equal(bytes.length,row.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);}
 const expected={zh:'east-4',en:'raised-4','en-AU':'raised-3',ja:'east-4',ko:'east-5',th:'thai',de:'raised-5',fr:'raised-4'};
 assert.equal(SHELF_BOOKS.length,8);
 const f=shelfFixture(),descendants=(root)=>{const out=[];const walk=x=>{if(Array.isArray(x))x.forEach(walk);else if(x?.props){out.push(x);walk(x.props.children);}};walk(root);return out;};
 for(const book of SHELF_BOOKS){
  const stem=book.id==='en-AU'?'au':book.id,origin='/images/cover-'+stem+'.jpg',prefix='/images/antique-editions-v2/'+stem;
  assert.equal(book.binding,expected[book.id]);assert.equal(book.coverImg,prefix+'-front.webp');assert.equal(book.backImg,prefix+'-back.webp');assert.equal(book.rearImg,prefix+'-rear.webp');assert.notEqual(book.rearImg,book.backImg);assert.equal(book.spineImg,prefix+'-spine.webp');assert.equal(book.thumbImg,prefix+'-thumb.webp');assert.equal(book.legacyCoverImg,origin);
  const get=()=>f.get('shelf-book-'+book.id),img=descendants(get().children).find(x=>x.type==='img').props;
  assert.equal(img.src,book.thumbImg);assert.equal(img.width,240);assert.equal(img.height,320);
  const flags=new Set(),synthetic={src:book.thumbImg,getAttribute(name){return this[name]},classList:{add:x=>flags.add(x),remove:x=>flags.delete(x)}};
  img.onError({currentTarget:synthetic});assert.equal(synthetic.src,origin);img.onError({currentTarget:synthetic});assert.ok(flags.has('is-unavailable'));img.onLoad({currentTarget:synthetic});assert.equal(flags.size,0);
  get().onClick({detail:1,nativeEvent:{pointerType:'mouse'}});assert.equal(get()['aria-pressed'],true);
  const hero=f.hero(),faceImgs=descendants(hero.children).filter(x=>x.type==='img').map(x=>x.props.src);
  assert.equal(hero['data-binding'],expected[book.id]);assert.deepEqual(new Set(faceImgs),new Set([book.coverImg,book.backImg,book.spineImg]));
  // The actual rendered shelf has exactly eight composed thumbs + selected
  // three full faces, not all eight full sets. CSS reuses the selected rear
  // board URL, and one archive backdrop; measure actual network in browser CI.
  const allImages=f.render().filter(x=>x.type==='img').map(x=>x.props.src);
  assert.equal(allImages.length,11);assert.deepEqual(new Set(allImages),new Set([...SHELF_BOOKS.map(x=>x.thumbImg),...faceImgs]));assert.ok(allImages.every(url=>!url.endsWith('-rear.webp')));
  const main=f.render().find(x=>x.props['data-testid']==='library-intro');
  assert.equal(main.props.style['--mt-antique-board'],'url("'+book.backImg+'")');
  assert.equal(main.props.style['--mt-antique-archive'],'url("/images/antique-editions-v2/archive-background.webp")');
  const coldImagePaths=[...new Set([...allImages,'/images/antique-editions-v2/archive-background.webp'])];
  const coldImageBytes=coldImagePaths.reduce((sum,url)=>sum+fs.statSync('public'+url).size,0);
  assert.ok(coldImageBytes<=1_100_000,book.id+' cold image byte budget '+coldImageBytes);
 }
 assert.deepEqual(f.h.picks,[]);assert.equal(f.render().filter(x=>x.props.className==='mt-mini-book').length,8);
});
test('antique asset resolver preserves GitHub Pages subpath and no prototype controls or claims',async()=>{
 const compiled=await build({stdin:{contents:"export * from './src/core/assetUrl';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.env.BASE_URL':'"/tu-sach-moc-thu/"'}});
 const {withBase}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
 assert.equal(withBase('/images/antique-editions-v2/au-thumb.webp'),'/tu-sach-moc-thu/images/antique-editions-v2/au-thumb.webp');
 assert.equal(withBase('/images/cover-au.jpg'),'/tu-sach-moc-thu/images/cover-au.jpg');
 const src=fs.readFileSync('src/book/LibraryBookshelfIntro.tsx','utf8');
 assert.doesNotMatch(src,/rotationControl|mt-rotate-tools|Thử vật liệu|Mở thử quyển sách|Bản concept/);
 assert.match(src,/wordCountHint.toLocaleString/);assert.match(src,/lessonCountHint.toLocaleString/);
 assert.match(src,/onPickBook\(lang\)/);
});

test('distinct story rear is requested only by turning the selected book, before back-facing, retained on reset, and never changes board/spine/thumb',()=>{
 const f=shelfFixture();f.h.runEffects=true;
 const back=()=>f.render().find(x=>x.props.className==='mt-tome-back').props.children[0].props;
 const key=k=>{let prevented=false;f.hero().onKeyDown({key:k,preventDefault:()=>{prevented=true}});assert.ok(prevented,k);};
 for(const book of SHELF_BOOKS){
  f.get('shelf-book-'+book.id).onClick({detail:1,nativeEvent:{pointerType:'mouse'}});
  assert.equal(back().src,book.backImg);assert.ok(f.render().filter(x=>x.type==='img').every(x=>!x.props.src.endsWith('-rear.webp')));
  // -24 -> 1 -> 26 -> 51 (still front-facing): loading begins before |yaw|90.
  key('ArrowRight');key('ArrowRight');assert.equal(back().src,book.backImg);key('ArrowRight');
  assert.equal(f.hero().style['--mt-yaw'],'51deg');assert.equal(back().src,book.rearImg);
  const main=f.render().find(x=>x.props['data-testid']==='library-intro');
  assert.equal(main.props.style['--mt-antique-board'],'url("'+book.backImg+'")');
  const images=f.render().filter(x=>x.type==='img').map(x=>x.props.src);
  assert.deepEqual(images.filter(x=>x.endsWith('-rear.webp')),[book.rearImg]);assert.ok(images.includes(book.coverImg)&&images.includes(book.spineImg)&&images.includes(book.thumbImg));
  const afterTurn=[...new Set([...images,book.backImg,'/images/antique-editions-v2/archive-background.webp'])];
  assert.ok(afterTurn.reduce((n,url)=>n+fs.statSync('public'+url).size,0)<=1_500_000,book.id);
  // True outer rear, not the inside/flyleaf; reset keeps this selection's rear
  // mounted (effect latch), without eagerly asking any other edition.
  key('ArrowRight');key('ArrowRight');assert.equal(f.hero().style['--mt-yaw'],'101deg');assert.equal(back().src,book.rearImg);
  key('Home');assert.equal(f.hero().style['--mt-yaw'],'-24deg');assert.equal(back().src,book.rearImg);
  const flags=new Set(),mock={src:book.rearImg,getAttribute(name){return this[name]},classList:{add:x=>flags.add(x),remove:x=>flags.delete(x)}};
  back().onError({currentTarget:mock});assert.equal(mock.src,book.backImg);
  back().onError({currentTarget:mock});assert.equal(mock.src,book.legacyCoverImg.replace('.jpg','-back.jpg'));
  back().onError({currentTarget:mock});assert.ok(flags.has('is-unavailable'));back().onLoad({currentTarget:mock});assert.equal(flags.size,0);
 }
 assert.deepEqual(f.h.picks,[]);assert.deepEqual(f.h.prefetch,[]);
 const flat=shelfFixture(false);flat.h.runEffects=true;assert.ok(flat.render().filter(x=>x.type==='img').every(x=>!x.props.src.endsWith('-rear.webp')));
 const desk=fs.readFileSync('src/book/BookCover.tsx','utf8');assert.doesNotMatch(desk,/rearImg|-rear\.webp/);assert.match(desk,/bk-tome-cover-inside/);
});

test('mobile quick shelf has exactly eight native direct-open buttons before the 3D showcase',()=>{
 const ids=['zh','en','en-AU','ja','ko','th','de','fr'];
 const f=shelfFixture();
 const nodes=f.render();
 const quick=nodes.findIndex(x=>x.props['data-testid']==='mobile-quick-shelf');
 const hero=nodes.findIndex(x=>x.props['data-testid']==='hero-tome-btn');
 assert.ok(quick>=0&&quick<hero);
 assert.deepEqual(nodes.filter(x=>x.props['data-testid']?.startsWith('mobile-open-')).map(x=>x.props['data-testid'].slice(12)),ids);
 for(const dimensional of [true,false]){
  for(const id of ids){
   const c=shelfFixture(dimensional),button=c.get('mobile-open-'+id);
   assert.equal(button.type,'button');
   assert.equal(button.disabled,false);
   assert.match(button['aria-label'],/^Mở sách /);
   assert.equal(button.onPointerDown,undefined);
   button.onClick();button.onClick();c.flush();
   assert.deepEqual(c.h.picks,[id]);
   assert.deepEqual(c.h.prefetch,[id]);
  }
 }
 const css=fs.readFileSync('src/book/mocThuExperience.css','utf8');
 assert.match(css,/\.mt-quick-shelf \{ display:none; \}/);
 assert.match(css,/@media \(max-width: 900px\) \{\s*\.mt-antique-library \{ height:auto; min-height:100dvh; overflow:visible;/);
 assert.match(css,/\.mt-quick-books \{ display:grid; grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
});
