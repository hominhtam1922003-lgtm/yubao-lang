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
