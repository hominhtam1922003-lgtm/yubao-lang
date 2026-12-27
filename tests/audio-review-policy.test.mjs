import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const load=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const bundle=await build({stdin:{contents:`export * from './src/core/audioReviewPolicy'; export {playHanziAudioAsync,preloadPaddedAudio} from './src/core/audio'; export * from './src/core/corpusRevision'; export {getCorpusMeta} from './src/core/types';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const mod=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
for(const lang of langs)mod.registerCorpusAudioReview(load(lang));

test('release SHA pins all eight public corpora and rejects stale same-count JSON',async()=>{
  assert.equal(mod.CORPUS_REVISION,'phase39-20261227-8632b94ce546');
  for(const lang of langs){const bytes=fs.readFileSync('public/data/'+lang+'-world-compiled.json');const d=await mod.decodeReleaseCorpus(lang,new Response(bytes));assert.equal(d.audit.closedTotal,Object.keys(d.atoms).length);}
  const stale=load('ja');delete stale.atoms['試'].audioReview;
  await assert.rejects(mod.decodeReleaseCorpus('ja',new Response(JSON.stringify(stale))),/Corpus release mismatch/);
  await assert.rejects(mod.decodeReleaseCorpus('ja',new Response('',{status:503})),/Corpus unavailable/);
});

test('all pending word clips blocked by exact media and locale text; same text in another valid locale stays available',()=>{
  let pending=0;
  for(const lang of langs){const d=load(lang),locale=mod.getCorpusMeta(d).bcp47;for(const [id,a] of Object.entries(d.atoms)){
    if(!mod.isAtomAudioPending(a))continue;
    pending++;
    assert.ok(mod.isPendingAudioPath(a.a),lang+id);
    assert.ok(mod.isPendingAudioPath('https://yubao.online'+a.a),lang+id);
    assert.ok(mod.isPendingAudioPlayback(id,undefined,locale),lang+id);
  }}
  assert.equal(pending,469+9+1); // exact later DE wrong-article pending event
  const en=load('en'),au=load('en-AU');assert.equal(mod.isPendingAudioPlayback('bye',undefined,'en-US'),false);assert.equal(mod.isPendingAudioPlayback('bye',en.atoms.bye.a,'en-US'),false);assert.equal(mod.isPendingAudioPlayback('bye',au.atoms.bye.a,'en-AU'),true);
  const ja=load('ja'),zh=load('zh');const shared=Object.keys(ja.atoms).find(id=>ja.atoms[id].readingReview&&zh.atoms[id]);assert.ok(shared);
  assert.equal(mod.isPendingAudioPlayback(shared,undefined,'zh-CN'),false);
  assert.equal(mod.isPendingAudioPlayback(shared,zh.atoms[shared].a,'zh-CN'),false);
  assert.equal(mod.isPendingAudioPlayback(shared,ja.atoms[shared].a,'ja-JP'),true);
});

test('pending playback and silent prefetch do not create Audio elements, fetch a clip, or fall back to speech synthesis',async()=>{
  const ja=load('ja'),id='試',a=ja.atoms[id];assert.ok(a.audioReview);
  let audio=0,fetch=0,tts=0;
  const originals={window:globalThis.window,Audio:globalThis.Audio,fetch:globalThis.fetch};
  globalThis.window={speechSynthesis:{speak(){tts++;},cancel(){tts++;}}};
  globalThis.Audio=class{constructor(){audio++;throw Error('unexpected audio')}};
  globalThis.fetch=()=>{fetch++;throw Error('unexpected media request')};
  try{
    assert.equal(await mod.playHanziAudioAsync(id,a.a,'',0.7,'review-fixture','ja-JP'),false);
    assert.equal(await mod.playHanziAudioAsync(id,undefined,'',0.7,'atlas-fixture','ja-JP'),false);
    mod.preloadPaddedAudio([a.a]);
    assert.deepEqual({audio,fetch,tts},{audio:0,fetch:0,tts:0});
  } finally {Object.assign(globalThis,originals);}
});

test('machine-text-verified supplement can play educational audio but is not a blocked pending path',()=>{
 const a=load('zh').atoms['什么时候'];assert.equal(a.audioVerification,'machine-text-verified-needs-human-review');
 assert.equal(mod.isAtomAudioPending(a),false);
 assert.equal(mod.isPendingAudioPath(a.a),false);
 assert.equal(mod.isPendingAudioPlayback('什么时候',a.a,'zh-CN'),false);
});