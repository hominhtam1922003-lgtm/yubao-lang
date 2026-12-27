import {historicalReadFileSync} from './fixtures/tts-policy-historical.mjs';
import {preRoots11Corpus} from './fixtures/semantic-phase11-legacy-view.mjs';
import {preCharacter10Corpus} from './fixtures/character-phase10-legacy-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {exactGuardPlan,evidenceMembers,guardValue} from './fixtures/audio-review-guard-16-plan.mjs';

const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const evidence=read('tests/fixtures/audio-review-guard-16-public.json');
const members=evidenceMembers(evidence);
const released=()=>Object.fromEntries(['th','ja'].map(l=>[l,preRoots11Corpus(preCharacter10Corpus(JSON.parse(historicalReadFileSync('public/data/'+l+'-world-compiled.json','utf8'))))]));
const load=()=>{const before=released();for(const x of members){assert.equal(before[x.lang].atoms[x.atomId].audioReview,guardValue,'released guard absent');delete before[x.lang].atoms[x.atomId].audioReview;}return before;};
const manifest=read('public/data/audio-manifest.json');
const observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length};};
const expectedIDs=new Set(members.map(x=>x.lang+'\0'+x.atomId));
const fixture=load(),original=structuredClone(fixture),manifestBefore=structuredClone(manifest);
const result=exactGuardPlan(fixture,manifest,evidence,observe);

test('16 exact verified evidence records preflight; only audioReview changes in memory',()=>{
 assert.equal(result.changes.length,16);
 assert.deepEqual(new Set(result.changes.map(x=>x.lang+'\0'+x.atomId)),expectedIDs);
 assert.deepEqual(fixture,original);assert.deepEqual(manifest,manifestBefore);
 assert.deepEqual(result.corpora,released(),'released corpus must equal exact preflight result');
 for(const l of read('public/data/library-manifest.json').languages){
  assert.equal(l.audioPendingReview,Object.values(read('public/data/'+l.id+'-world-compiled.json').atoms).filter(a=>a.audioReview).length,'manifest pending review count drift: '+l.id);
 }
 for(const lang of ['th','ja']){
  const old=fixture[lang],next=result.corpora[lang];let changed=0;
  assert.deepEqual(Object.keys(old.atoms),Object.keys(next.atoms));assert.deepEqual(old.lessons,next.lessons);
  for(const [id,a] of Object.entries(old.atoms)){
   if(expectedIDs.has(lang+'\0'+id)){changed++;assert.equal(next.atoms[id].audioReview,guardValue);
    const b={...next.atoms[id]};delete b.audioReview;assert.deepEqual(b,a);}
   else assert.deepEqual(next.atoms[id],a);
  }
  assert.equal(changed,lang==='th'?6:10);
 }
});

test('changed reading, URL, tier, existing review or actual clip identity aborts whole plan, preserving all fields',()=>{
 const x=members[0];
 for(const [field,value] of [['p','changed'],['a','/audio/v1/th/words/deadbeef.mp3'],['t',2],['audioReview',guardValue],['audioReview',null],['readingReview','other']]){
  const c=load();c[x.lang].atoms[x.atomId][field]=value;const before=structuredClone(c);
  assert.throws(()=>exactGuardPlan(c,manifest,evidence,observe));
  assert.deepEqual(c,before,'preflight changed data before failure');
 }
 const m=structuredClone(manifest),key=x.expectedUrl.split('?')[0].split('/').at(-1).slice(0,-4);
 m.files[key].sha256='0'.repeat(64);assert.throws(()=>exactGuardPlan(fixture,m,evidence,observe),/manifest SHA changed/);
 assert.throws(()=>exactGuardPlan(fixture,manifest,evidence,rel=>({...observe(rel),sha256:'0'.repeat(64)})),/observed file SHA\/size changed/);
 assert.deepEqual(fixture,original);
});

test('evidence scope tampering cannot silently add/remove/change review identities',()=>{
 for(const mutate of [
  d=>d.groups[0].members.pop(),
  d=>{d.groups[0].members[0].atomId='not-approved';},
  d=>{d.groups[0].members[0].sha256='0'.repeat(64);},
  d=>{d.groups[0].members[0].expectedP=d.groups[0].members[1].expectedP;}
 ]){
  const changed=structuredClone(evidence);mutate(changed);
  assert.throws(()=>exactGuardPlan(fixture,manifest,changed,observe));
 }
});

async function runtime(){
 let build;
 if(process.env.MOC_THU_ESBUILD_ROOT){
  const req=createRequire(path.join(process.env.MOC_THU_ESBUILD_ROOT,'package.json'));
  ({build}=req('esbuild'));
 }else({build}=await import('esbuild'));
 const out=await build({stdin:{contents:`export * from './src/core/audioReviewPolicy'; export {isTtsPolicyLearningOnlyPath} from './src/core/humanLearningAudio'; export {playHanziAudioAsync,preloadPaddedAudio} from './src/core/audio'; export {buildZeroLeakQuiz} from './src/core/worldStore'; export {getExamAtomAudioPath,buildExamPlan} from './src/core/examEngine'; export {getCorpusMeta} from './src/core/types';`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false,nodePaths:process.env.MOC_THU_ESBUILD_ROOT?[path.join(process.env.MOC_THU_ESBUILD_ROOT,'node_modules')]:[]});
 return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
}
test('existing runtime guard parity: no Audio/fetch/TTS, pending target/distractor excluded from scored listening, text quiz retained',async()=>{
 const mod=await runtime();let audio=0,fetch=0,tts=0,progressWrites=0;
 const originals={window:globalThis.window,Audio:globalThis.Audio,fetch:globalThis.fetch,localStorage:globalThis.localStorage};
 globalThis.window={speechSynthesis:{speak(){tts++;},cancel(){tts++;}}};
 globalThis.Audio=class{constructor(){audio++;throw Error('unexpected audio')}};
 globalThis.fetch=()=>{fetch++;throw Error('unexpected fetch')};
 globalThis.localStorage={getItem(){return null;},setItem(){progressWrites++;}};
 try{
  for(const lang of ['th','ja']){
   const before=fixture[lang],after=result.corpora[lang],locale=mod.getCorpusMeta(after).bcp47;
   mod.registerCorpusAudioReview(before);
   for(const x of members.filter(x=>x.lang===lang))assert.equal(mod.isAtomAudioPending(before.atoms[x.atomId]),false);
   mod.registerCorpusAudioReview(after);
   const ids=new Set(members.filter(x=>x.lang===lang).map(x=>x.atomId));
   for(const id of ids){
    const a=after.atoms[id];assert.equal(mod.isAtomAudioPending(a),true);
    assert.equal(mod.getExamAtomAudioPath(a,lang),null);
    assert.ok(mod.isPendingAudioPath(a.a));assert.ok(mod.isPendingAudioPath('https://yubao.online'+a.a.replace(/\?.*$/,'')+'?v=updated'));
    assert.ok(mod.isPendingAudioPlayback(id,undefined,locale));
    assert.equal(await mod.playHanziAudioAsync(id,a.a,'',.7,'fixture',locale),false);
    assert.equal(await mod.playHanziAudioAsync(id,undefined,'',.7,'fixture',locale),false);
    mod.preloadPaddedAudio([a.a]);
   }
   const learned=new Set(Object.keys(after.atoms));
   const relevant=after.lessons.filter(l=>l.w.some(id=>ids.has(id)));
   for(const lesson of relevant){
    const qs=mod.buildZeroLeakQuiz(after,lesson,{ageGroup:'adult',masteredAtomIds:learned});
    assert.equal(qs.length,lesson.w.length*2,'text learning retained');
    for(const q of qs.filter(x=>x.kind==='listen-to-hz')){
     assert.ok(!ids.has(q.atomId));assert.ok(q.options.every(o=>!ids.has(o.value)));
    }
   }
   // Force all 16 guarded IDs into the usual third-word listening target slot
   // irrespective of their existing lesson position; keep actual atom data.
   const safe=Object.keys(after.atoms).filter(id=>after.atoms[id].t===1&&!mod.isAtomAudioPending(after.atoms[id])&&!after.atoms[id].audioVerification).slice(0,2);
   const template=after.lessons.find(l=>l.t===1);
   for(const id of ids){
    const q=mod.buildZeroLeakQuiz(after,{...template,w:[...safe,id]},{ageGroup:'adult',masteredAtomIds:learned});
    assert.equal(q.length,6);assert.ok(q.filter(z=>z.atomId===id).every(z=>z.kind!=='listen-to-hz'));
   }
   for(let ring=1;ring<=4;ring++){
    const draft=mod.buildExamPlan(after,{verifiedAtoms:[...learned],demotedAtoms:[]},ring,42+ring);
    for(const q of draft.questions.filter(x=>x.skill==='listening')){
     assert.ok(!ids.has(q.atomId));assert.ok(q.options.every(o=>!ids.has(o.value)));
    }
   }
  }
  assert.deepEqual({audio,fetch,tts,progressWrites},{audio:0,fetch:0,tts:0,progressWrites:0});
 }finally{Object.assign(globalThis,originals);}
});

test('Both Mic entry modes fail closed for missing or pending/learning-only atoms, before reaching device APIs',async()=>{
 const ui=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 const predicate=ui.match(/const micBlocked = ([^;]+);/)?.[1];
 assert.equal(predicate,'!curAtom || Boolean(curAtom?.audioReview || curAtom?.audioVerification || curAtom?.readingReview || isTtsPolicyLearningOnlyPath(curAtom?.a))');
 const mod=await runtime();const isBlockedRaw=Function('curAtom','isTtsPolicyLearningOnlyPath',`return ${predicate}`);
 const isBlocked=atom=>isBlockedRaw(atom,mod.isTtsPolicyLearningOnlyPath);const zh=read('public/data/zh-world-compiled.json'),restored=zh.atoms['\u706f'];assert.equal(mod.isTtsPolicyLearningOnlyPath(restored.a),true);const normal=Object.values(zh.atoms).find(a=>!a.audioReview&&!a.audioVerification&&!a.readingReview&&!mod.isTtsPolicyLearningOnlyPath(a.a));assert.ok(normal);
 for(const [handler,testid,otherMode] of [['handleToggleMic','btn-speak-mic',"micState.mode === 'recording'"],['handleRecordMic','btn-record-mic',"micState.mode !== 'recording'"]]){
  const prefix=ui.match(new RegExp(`const ${handler} = \\(\\) => \\{\\s*(if \\([^\\n]+\\) return;)`))?.[1];
  assert.ok(prefix?.startsWith('if (!curAtom || micBlocked ||'));assert.ok(prefix.includes(otherMode));
  const enter=Function('curAtom','micBlocked','micState','onDeviceEntry',`${prefix}\nonDeviceEntry()`);
  const button=ui.match(new RegExp(`data-testid="${testid}"([\\s\\S]*?)</button>`))?.[1];
  assert.ok(button?.includes(`disabled={micBlocked || (micState?.status === 'listening' && ${otherMode})}`));
  assert.ok(button.includes(`onClick={${handler}}`));
  let deviceCalls=0;
  const fixture=[undefined,{audioReview:'needs-phonetic-verification'},{readingReview:'needs-review'},{audioVerification:{mode:'human-verified-learning-only'}},{audioVerification:{mode:'machine-verified-learning-only'}},restored];
  for(const atom of fixture){assert.equal(isBlocked(atom),true);enter(atom,isBlocked(atom),null,()=>{deviceCalls++});}
  assert.equal(deviceCalls,0);
  assert.equal(isBlocked({}),false);assert.equal(isBlocked(normal),false);enter(normal,false,null,()=>deviceCalls++);assert.equal(deviceCalls,1,'unblocked still reaches its real entry gate');
 }
});
