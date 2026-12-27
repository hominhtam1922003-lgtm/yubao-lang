import test from 'node:test';
import {reversePedagogicSnapshot} from '../scripts/pedagogic-history.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import {readTtsPolicy,readPolicyHumanSnapshot,reversePolicy,canonicalLibraryArchiveSHA} from '../scripts/tts-policy-history.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const raw=Object.fromEntries(langs.map(l=>[l,fs.readFileSync('public/data/'+l+'-world-compiled.json')]));
const postTts=reversePedagogicSnapshot(raw).raw;
const cur=Object.fromEntries(langs.map(l=>[l,JSON.parse(postTts[l])]));
const event=readTtsPolicy(),manifest=read('public/data/audio-manifest.json'),lib=read('public/data/library-manifest.json');
const historical=readPolicyHumanSnapshot(raw);
const bundle=await build({stdin:{contents:"export * from './src/core/audioReviewPolicy';export * from './src/core/humanLearningAudio';export * from './src/core/examEngine';export * from './src/core/worldStore';export * from './src/core/audio';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const r=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const rows=event.entries;
const libraryArchive=fs.readFileSync('tests/fixtures/tts-policy-before-library-public.json');
test('historical library archive hash equals canonical LF regardless of Windows checkout CRLF',()=>{const lf=libraryArchive.toString('utf8').replace(/\r\n/g,'\n');assert.equal(canonicalLibraryArchiveSHA(Buffer.from(lf)),event.beforeLibrarySHA);assert.equal(canonicalLibraryArchiveSHA(Buffer.from(lf.replace(/\n/g,'\r\n'))),event.beforeLibrarySHA);});
const speechFields=x=>{const a={...x};delete a.a;delete a.audioVerification;delete a.audioReview;delete a.retiredAudioPaths;return a};
test('exact policy inventory, no corpus learning-content drift, all old recordings and proof records preserved',()=>{
 const modes=rows.reduce((a,x)=>(a[x.mode]=(a[x.mode]??0)+1,a),{});assert.deepEqual(modes,{restored:871,pending:9});
 assert.equal(rows.length,880);assert.equal(manifest.totalFiles,historical.manifest.totalFiles+(modes.generated??0));
 for(const[k,v]of Object.entries(historical.manifest.files))assert.deepEqual(manifest.files[k],v);
 for(const l of langs){const before=JSON.parse(historical.raw[l]),after=cur[l];assert.deepEqual(after.lessons,before.lessons);assert.deepEqual(after.themes,before.themes);assert.deepEqual(after.audit,before.audit);assert.deepEqual(Object.keys(after.atoms),Object.keys(before.atoms));
  for(const[id,a]of Object.entries(after.atoms)){const e=rows.find(x=>x.lang===l&&x.id===id);if(e){assert.deepEqual(a,e.after);assert.deepEqual(before.atoms[id],e.before);assert.deepEqual(speechFields(a),speechFields(e.before));}else assert.deepEqual(a,before.atoms[id]);}
 }
 assert.equal(lib.languages.reduce((n,l)=>n+l.audioProvenance.humanRecorded,0),0);
 assert.equal(lib.languages.reduce((n,l)=>n+l.audioProvenance.ttsGenerated,0),30459-modes.pending);
 assert.equal(lib.languages.reduce((n,l)=>n+l.audioProvenance.humanArchivedPendingReplacement,0),modes.pending);
 assert.equal(lib.languages.reduce((n,l)=>n+l.audioProvenance.ttsLegacyRestoredUnverified,0),827);
 const stale=structuredClone(event);stale.entries[0].after.a='/audio/v1/zh/words/00000000000000000000.mp3';assert.throws(()=>reversePolicy(raw,manifest,stale));
});
test('all 880 archived human paths denied; only exact current TTS path/locale/text allowed and never scored',()=>{
 for(const l of langs)r.registerCorpusAudioReview(cur[l]);
 for(const e of rows){
  const locale=({zh:'zh-CN',en:'en-US','en-AU':'en-AU',ja:'ja-JP',de:'de-DE',th:'th-TH'})[e.lang],a=e.after;
  assert.equal(r.getHumanLearningClip(e.before.a),undefined);assert.equal(r.isPendingAudioPath(e.before.a),true);assert.equal(r.isPendingAudioPlayback(e.id,e.before.a,locale),true);assert.equal(r.isPendingAudioPlayback(e.id,undefined,locale),true);
  assert.equal(r.getExamAudioPath(e.before.a,e.lang),null);assert.equal(r.getExamAtomAudioPath(a,e.lang),null);
  if(e.mode==='pending'){assert.ok(a.audioReview);assert.equal(r.isPendingAudioPlayback(e.id,a.a,locale),true);}
  else {assert.equal(r.isPendingAudioPlayback(e.id,a.a,locale),false);assert.equal(r.isPendingAudioPlayback('wrong',a.a,locale),true);assert.equal(r.isPendingAudioPlayback(e.id,a.a,'fr-FR'),true);assert.equal(r.isPendingAudioPath('https://evil.invalid'+a.a),true);assert.equal(r.isPendingAudioPlayback(e.id,'https://evil.invalid'+a.a,locale),true);assert.equal(r.isPendingAudioPath(a.a+(a.a.includes('?')?'&':'?')+'x=1'),true);assert.equal(r.isPendingAudioPlayback(e.id,a.a+(a.a.includes('?')?'&':'?')+'x=1',locale),true);assert.equal(r.isHumanLearningFallbackForbidden(e.id,a.a,locale),true);}
  if(e.lessonId){const lesson=cur[e.lang].lessons.find(x=>x.id===e.lessonId);assert.ok(lesson);assert.equal(r.isCoverageSingletonTypedLesson({...cur[e.lang],lang:e.lang},lesson),true);}
 }
});
test('actual playback call uses exact restored TTS on success; rejected/stale/pending never synthesize',async()=>{
 const saved={window:globalThis.window,Audio:globalThis.Audio,fetch:globalThis.fetch};let calls=[],speech=0;let fail=false;
 globalThis.window={setTimeout,clearTimeout,speechSynthesis:{cancel(){},speak(){speech++},getVoices(){return[]}}};
 globalThis.Audio=class{pause(){} play(){if(this.src.startsWith('data:'))return Promise.resolve();calls.push(this.src);if(fail)return Promise.reject(Error('fixture'));queueMicrotask(()=>this.onended?.());return Promise.resolve();}};
 try{for(const e of [rows.find(x=>x.mode==='restored'),rows.find(x=>x.mode==='generated'),rows.find(x=>x.mode==='pending')].filter(Boolean)){
  const locale=({zh:'zh-CN',en:'en-US','en-AU':'en-AU',ja:'ja-JP',de:'de-DE',th:'th-TH'})[e.lang];r.registerCorpusAudioReview(cur[e.lang]);
  assert.equal(await r.playHanziAudioAsync(e.id,e.before.a,'',.7,'f',locale),false);
  if(e.mode==='pending'){assert.equal(await r.playHanziAudioAsync(e.id,e.after.a,'',.7,'f',locale),false);continue;}
  fail=true;assert.equal(await r.playHanziAudioAsync(e.id,e.after.a,'',.7,'f',locale),false);
  fail=false;assert.equal(await r.playHanziAudioAsync(e.id,e.after.a,'',.7,'f',locale),true);assert.equal(calls.at(-1),e.after.a);
 }}finally{r.stopHanziAudio();Object.assign(globalThis,saved)}assert.equal(speech,0);
});
