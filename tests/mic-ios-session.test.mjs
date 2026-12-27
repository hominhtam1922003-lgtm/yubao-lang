import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const source = fs.readFileSync('src/core/speechMic.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const mic = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

function mockBrowser(fn) {
  const keys = ['window', 'navigator', 'MediaRecorder', 'AudioContext'];
  const old = Object.fromEntries(keys.map(k => [k, Object.getOwnPropertyDescriptor(globalThis,k)]));
  const originalCreate = URL.createObjectURL, originalRevoke = URL.revokeObjectURL;
  let timers = new Map(), id = 0, speech, recorder, gumCalls = 0, stopped = 0, blobs = [];
  const track = { stop() { stopped++; } };
  const stream = { getTracks: () => [track] };
  class Speech {
    constructor() { speech = this; }
    start() { this.started = true; }
    stop() { this.stopped = true; }
    abort() { this.aborted = true; }
  }
  class Recorder {
    static isTypeSupported(mime) { return mime === 'audio/mp4'; }
    constructor(s, options) { assert.equal(s,stream); recorder = this; this.mimeType = options?.mimeType || 'audio/mp4'; this.state='inactive'; }
    start() { this.state='recording'; }
    stop() { this.state='inactive'; this.stopCalls=(this.stopCalls||0)+1; }
    data(type='audio/mp4') { this.ondataavailable?.({data:new Blob(['fake fixture'],{type})}); }
    end() { this.onstop?.(); }
  }
  define('window', { webkitSpeechRecognition: Speech, isSecureContext: true,
    setTimeout: (cb,ms) => { timers.set(++id,{cb,ms}); return id; },
    clearTimeout: n => timers.delete(n), cancelAnimationFrame() {}, requestAnimationFrame: () => ++id });
  define('navigator',{userAgent:'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Version/17.6 Mobile Safari/604.1',maxTouchPoints:5,mediaDevices:{getUserMedia:()=>{gumCalls++;return Promise.resolve(stream);}}});
  define('MediaRecorder',Recorder); define('AudioContext',undefined);
  URL.createObjectURL = b => { blobs.push(b); return 'blob:fixture-'+blobs.length; };
  URL.revokeObjectURL = () => {};
  function define(k,v) { Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v}); }
  const ctx = { get speech(){return speech}, get recorder(){return recorder}, get gumCalls(){return gumCalls}, get stopped(){return stopped}, get blobs(){return blobs}, stream,
    define, tick() { const copy=[...timers.values()];timers.clear();copy.forEach(t=>t.cb()); }, events: [] };
  return Promise.resolve().then(()=>fn(ctx)).finally(()=>{
    for (const k of keys) { if (old[k]) Object.defineProperty(globalThis,k,old[k]); else delete globalThis[k]; }
    URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;
  });
}
function result(text,isFinal,alt) { return Object.assign([{transcript:text,confidence:.9},...(alt?[{transcript:alt,confidence:.1}]:[])],{isFinal}); }
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

test('iPad speech-to-text: no getUserMedia or fake volume; only complete final result can match',()=>mockBrowser(c=>{
  const updates=[]; let volume=0;
  mic.startLanguageMicSession('你好','nǐ hǎo',r=>updates.push(r),'zh-CN','Tiếng Trung',()=>volume++);
  assert.equal(c.gumCalls,0); assert.equal(volume,0); assert.equal(c.speech.lang,'zh-CN');
  c.speech.onstart();
  c.speech.onresult({results:[result('你好',false)]});
  assert.equal(updates.at(-1).status,'listening');
  c.speech.onresult({results:[result('你',true),result('好',false)]});
  assert.equal(updates.at(-1).status,'listening');
  const stale = c.speech.onend;
  c.speech.onresult({results:[result('你',true),result('好',true)]});
  assert.equal(updates.at(-1).status,'matched');
  assert.equal(updates.at(-1).mode,'recognition');
  assert.equal(updates.at(-1).pronunciationAssessment,'not-available');
  assert.match(updates.at(-1).feedbackVi,/không phải điểm phát âm/i);
  const n=updates.length;stale();assert.equal(updates.length,n);
}));
test('interim match followed by permission/network error or timeout never scores; lower-ranked alternative ignored',()=>mockBrowser(c=>{
  for(const error of ['not-allowed','network']) {
    const u=[];mic.startLanguageMicSession('abc','abc',r=>u.push(r));
    c.speech.onresult({results:[result('abc',false)]});
    c.speech.onerror({error});assert.notEqual(u.at(-1).outcomeCode,'CORRECT');
    assert.notEqual(u.at(-1).status,'matched');
  }
  const u=[];mic.startLanguageMicSession('abc','abc',r=>u.push(r));
  c.speech.onresult({results:[result('abc',false)]});c.tick();
  assert.equal(u.at(-1).outcomeCode,'UNCERTAIN');
  assert.equal(u.at(-1).similarity,0);
  const v=[];mic.startLanguageMicSession('abc','abc',r=>v.push(r));
  c.speech.onresult({results:[result('xyz',true,'abc')]});assert.notEqual(v.at(-1).status,'matched');
}));
test('text similarity cannot turn short substring or fuzzy word into a match',()=>{
  assert.notEqual(mic.evaluateSpokenMatch('bonjour','bonjour',['bonjou']).status,'matched');
  assert.notEqual(mic.evaluateSpokenMatch('bonjour','bonjour',['bonjourx']).status,'matched');
  assert.notEqual(mic.evaluateSpokenMatch('das Krankenhaus','krankenhaus',['a']).status,'matched');
});
test('iPad recording-only uses supported MP4, replay Blob after final data, never creates speech recognizer',()=>mockBrowser(async c=>{
  const u=[];const s=mic.startLocalRecordingSession(r=>u.push(r));
  assert.equal(c.gumCalls,1);assert.equal(c.speech,undefined);
  await flush();assert.equal(c.recorder.mimeType,'audio/mp4');
  assert.equal(u.at(-1).captureActive,true);assert.equal(u.at(-1).meterAvailable,false);
  s.stop();s.stop();assert.equal(c.recorder.stopCalls,1);
  c.recorder.data();c.recorder.end();
  assert.equal(u.at(-1).status,'recorded');assert.equal(u.at(-1).mode,'recording');
  assert.equal(u.at(-1).pronunciationAssessment,'not-available');
  assert.equal(u.at(-1).playbackUrl,'blob:fixture-1');
  assert.equal(c.blobs[0].type,'audio/mp4');assert.equal(c.stopped,1);
  assert.equal(u.at(-1).outcomeCode,undefined);
  s.cancel(); assert.equal(c.stopped,1);
}));
test('permission resolution after cancel releases late tracks with no state resurrection',()=>mockBrowser(async c=>{
  let resolve; navigator.mediaDevices.getUserMedia=()=>new Promise(r=>resolve=r);
  const u=[];const s=mic.startLocalRecordingSession(r=>u.push(r));
  s.cancel();const n=u.length;resolve(c.stream);await flush();
  assert.equal(c.stopped,1);assert.equal(c.recorder,undefined);assert.equal(u.length,n);assert.equal(c.blobs.length,0);
}));
test('denied/empty/recorder timeout never emits false recording or score',()=>mockBrowser(async c=>{
  const u=[];navigator.mediaDevices.getUserMedia=()=>Promise.reject({name:'NotAllowedError'});
  mic.startLocalRecordingSession(r=>u.push(r));await flush();await flush();
  assert.equal(u.at(-1).status,'denied');assert.equal(u.at(-1).outcomeCode,'PERMISSION_DENIED');
  navigator.mediaDevices.getUserMedia=()=>Promise.resolve(c.stream);
  const v=[];const s=mic.startLocalRecordingSession(r=>v.push(r));await flush();
  s.stop();c.recorder.end();assert.equal(v.at(-1).status,'uncertain');assert.equal(c.blobs.length,0);
  const q=[];const t=mic.startLocalRecordingSession(r=>q.push(r));await flush();t.stop();c.tick();
  assert.equal(q.at(-1).status,'uncertain');assert.equal(c.blobs.length,0);
}));
test('recording cancel suppresses late queued recorder callbacks and revokes capture resources',()=>mockBrowser(async c=>{
  const u=[];const s=mic.startLocalRecordingSession(r=>u.push(r));await flush();
  const data=c.recorder.ondataavailable,end=c.recorder.onstop;
  s.cancel();const n=u.length;data({data:new Blob(['late'],{type:'audio/mp4'})});end();
  assert.equal(u.length,n);assert.equal(c.blobs.length,0);assert.equal(c.stopped,1);
}));
test('lesson entry preserves guards, separate mic buttons and honest disclosure before gesture',()=>{
  const ui=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
  assert.match(ui,/data-testid="btn-speak-mic"/);assert.match(ui,/data-testid="btn-record-mic"/);
  assert.match(ui,/micBlocked \|\|/);assert.match(ui,/audioReview \|\| curAtom\?\.audioVerification \|\| curAtom\?\.readingReview/);
  assert.match(ui,/data-testid="mic-mode-notice"/);assert.match(ui,/Chưa thể đánh giá chính xác phát âm/);
  assert.match(ui,/micState\.captureActive && micState\.meterAvailable/);
  assert.match(ui,/micGenerationRef\.current\+\+/);
  assert.doesNotMatch(source,/Math\.sin\(phase\)/);
});

// Exercise the actual lesson handlers and the actual async StudyAudioPlayer
// runner with a deterministic media/clock boundary (no real recording/ASR).
const lessonSrc=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
const podcastSrc=fs.readFileSync('src/book/StudyAudioPlayer.tsx','utf8');
function actualSlice(text,start,end,returns,b){
  const a=text.indexOf(start),z=text.indexOf(end,a);assert.ok(a>=0&&z>a);
  return actualCode(text.slice(a,z),returns,b);
}
function actualCode(text,returns,b){
  const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022}}).outputText;
  return new Function(...Object.keys(b),js+'\nreturn '+returns+';')(...Object.values(b));
}
function podcastFixture({echo=false,beforeStart=()=>{}}={}){
  let pending=null,active=false,playing=false,phase='',index=-1,stops=0;
  const plays=[],timers=[],tracksSeen=[],runTokenRef={current:0},ownedKeyRef={current:null},observedAudioKeyRef={current:null},tracks=[{id:'一',atom:{a:'a'}},{id:'二',atom:{a:'b'}}];
  const stopHanziAudio=()=>{stops++;active=false;observedAudioKeyRef.current=null;if(pending){const f=pending;pending=null;f(false)}};
  const b={runTokenRef,ownedKeyRef,observedAudioKeyRef,tracks,stopHanziAudio,setPlaying:v=>playing=v,setPhaseLabel:v=>phase=v,setIdx:v=>index=v,
    onActiveTrackChange:id=>tracksSeen.push(id),onBeforeStart:beforeStart,
    playHanziAudioAsync:(id,a,base,rate,key)=>{assert.equal(active,false);active=true;observedAudioKeyRef.current=key;plays.push({id,key});return new Promise(r=>pending=r)},
    audioBaseUrl:'',rateRef:{current:.7},bcp47:'zh-CN',echoRef:{current:echo},loopRef:{current:false},
    window:{setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length},clearTimeout:()=>{}}};
  const stop=actualSlice(podcastSrc,'  const interruptPlayback =','  useImperativeHandle','stopPlayback',b);
  const interrupt=actualSlice(podcastSrc,'  const interruptPlayback =','  const stopPlayback =','interruptPlayback',b);
  const start=actualSlice(podcastSrc,'  const sleep =','  if (tracks.length === 0) return null;','startFromIndex',b);
  let cleanup;
  actualSlice(podcastSrc,'  useEffect(() => {\n    setIdx(0);','  const sleep =','undefined',{...b,interruptPlayback:interrupt,title:'fixture',useEffect:f=>cleanup=f()});
  const resolve=async(ok=true)=>{assert.ok(pending);const r=pending;pending=null;active=false;observedAudioKeyRef.current=null;r(ok);await flush();};
  const tick=async(ms)=>{const t=timers.shift();assert.equal(t?.ms,ms);t.f();await flush();};
  // Same-key toggle contract of real playHanziAudio (toggleIfSame=true),
  // with no media device, for deterministic direct-sample entrypoint tests.
  const manual=(id,path,base,rate,key,lang)=>{
    const sampleKey=key??`${lang}:${id}@${rate}`;
    if(observedAudioKeyRef.current===sampleKey){stopHanziAudio();return;}
    stopHanziAudio();active=true;observedAudioKeyRef.current=sampleKey;
  };
  return {start,stop,cleanup,resolve,tick,plays,timers,tracksSeen,stopHanziAudio,runTokenRef,observedAudioKeyRef,manual,
    get stops(){return stops},get active(){return active},get playing(){return playing},get phase(){return phase},get index(){return index}};
}
function lessonFixture(p,{initialReplay=false}={}){
  let capture=null,replayPlaying=initialReplay,pauses=0,revoked=0,canceled=0;
  const stopMicRef={current:null},finishRecordingRef={current:null},micGenerationRef={current:0},
    micBlobUrlRef={current:initialReplay?'blob:own-fixture':null};
  const replayAudio={paused:!initialReplay,currentTime:4,onended:()=>{},pause(){this.paused=true;replayPlaying=false;pauses++},removeAttribute(){},load(){}};
  const micReplayRef={current:initialReplay?replayAudio:null};
  const common={stopMicRef,finishRecordingRef,micGenerationRef,micBlobUrlRef,micReplayRef,
    URL:{revokeObjectURL(){revoked++}},setMicState(){},setMicLevel(){}};
  const cleanup=actualSlice(lessonSrc,'  const stopMicReplay =','  const meta =','{stopMicReplay,cancelMicSession}',common);
  const stopPodcast=()=>p.stop();
  const b={...common,...cleanup,stopPodcast,stopPlayAll:()=>{},stopHanziAudio:p.stopHanziAudio,
    curAtom:{p:'yī'},curWordId:'一',micBlocked:false,micState:null,profile:{audioRate:.7},isAtomAudioPending:()=>false,
    corpus:{atoms:{一:{p:'yī'}},audioBaseUrl:''},meta:{bcp47:'zh-CN'},activeLangSpec:{nameVi:'Trung'},
    playHanziAudio:()=>{assert.equal(replayPlaying,false);assert.equal(capture,null);},updateMic:()=>{},
    startLocalRecordingSession:onUpdate=>{assert.equal(p.active,false);capture='recording';onUpdate({status:'listening'});return {cancel(){capture=null;canceled++},stop(){capture=null}}},
    startLanguageMicSession:(a,b,onUpdate)=>{assert.equal(p.active,false);capture='recognition';onUpdate({status:'listening'});return ()=>{capture=null;canceled++}}};
  const record=actualSlice(lessonSrc,'  const handleRecordMic =','  // Keyboard shortcuts','handleRecordMic',b);
  const recognize=actualSlice(lessonSrc,'  const handleToggleMic =','  const handleRecordMic =','handleToggleMic',b);
  const speak=actualSlice(lessonSrc,'  const speak =','  const decayingRoots','speak',b);
  // Rendered podcast prop callback is invoked only by explicit user action.
  const at=lessonSrc.indexOf('onBeforeStart={()=>{'),end=lessonSrc.indexOf('\n                title=',at);assert(at>=0&&end>at);
  const before=actualCode('const beforeStart='+lessonSrc.slice(at,end).replace('onBeforeStart={','').trim().slice(0,-1)+';','beforeStart',b);
  return {record,recognize,speak,before,cleanup,micBlobUrlRef,stopMicRef,micReplayRef,get capture(){return capture},get canceled(){return canceled},get pauses(){return pauses},get revoked(){return revoked}};
}
test('sample playback pauses own completed recording replay without revoking reusable blob',()=>{
  const p=podcastFixture(),l=lessonFixture(p,{initialReplay:true});
  l.speak('一','a');assert.equal(l.pauses,1);assert.equal(l.micReplayRef.current,null);
  assert.equal(l.micBlobUrlRef.current,'blob:own-fixture');assert.equal(l.revoked,0);
  l.cleanup.cancelMicSession();assert.equal(l.revoked,1);
});
test('actual mic and recognition entry stop active podcast before capture; no delayed next track',async()=>{
  for(const mode of ['record','recognize']){
    const p=podcastFixture(),l=lessonFixture(p),run=p.start(0);assert(p.active);
    l[mode]();await run;assert.equal(l.capture,mode==='record'?'recording':'recognition');
    assert.equal(p.active,false);assert.equal(p.playing,false);assert.equal(p.timers.length,0);assert.equal(p.plays.length,1);
    l.cleanup.cancelMicSession();assert.equal(l.capture,null);
  }
});
test('mic start during podcast echo wait or inter-word wait invalidates exact delayed continuation',async()=>{
  for(const echo of [true,false]){
    const p=podcastFixture({echo}),l=lessonFixture(p),run=p.start(0);await p.resolve();
    assert.equal(p.timers.length,1);l.record();await p.tick(echo?520:900);await run;
    assert.equal(l.capture,'recording');assert.equal(p.active,false);assert.equal(p.plays.length,1);
    l.cleanup.cancelMicSession();assert.equal(l.capture,null);
  }
});
test('externally interrupted first or echo play stops runner, but genuine uninterrupted echo and next track continue',async()=>{
  for(const echo of [false,true]){
    const p=podcastFixture({echo}),run=p.start(0);
    if(echo){await p.resolve();await p.tick(520);assert.equal(p.plays.length,2);}
    p.stopHanziAudio();await run;assert.equal(p.playing,false);assert.equal(p.timers.length,0);
    assert.equal(p.plays.length,echo?2:1);
  }
  const p=podcastFixture({echo:true}),run=p.start(0);await p.resolve();await p.tick(520);await p.resolve();await p.tick(900);
  assert.deepEqual(p.plays.map(x=>x.key),['podcast:一','podcast-slow:一','podcast:二']);
  await p.resolve();await p.tick(520);await p.resolve();await p.tick(900);await run;assert.equal(p.playing,false);
});
test('rapid restart and unmount cleanup invalidate old clock and leave no orphan audio',async()=>{
  const p=podcastFixture(),old=p.start(0);await p.resolve();assert.equal(p.timers.length,1);
  p.stop();const next=p.start(1);assert.equal(p.plays.length,2);await p.tick(900);await old;
  assert.equal(p.playing,true);assert.equal(p.active,true);p.cleanup();await next;assert.equal(p.active,false);assert.equal(p.plays.length,2);
});
test('explicit podcast re-entry cancels mic capture, own replay stops without destroying retained blob, ordinary playback cancels active capture',async()=>{
  let l;const p=podcastFixture({beforeStart:()=>l.before()});l=lessonFixture(p,{initialReplay:true});
  const first=p.start(0);assert.equal(l.pauses,1);assert.equal(l.revoked,0);assert.equal(l.micBlobUrlRef.current,'blob:own-fixture');
  l.record();await first;assert.equal(l.capture,'recording');const second=p.start(0);
  assert.equal(l.capture,null);assert.equal(l.canceled,1);assert.equal(p.active,true);p.stop();await second;
  l.recognize();assert.equal(l.capture,'recognition');l.speak('一','a');assert.equal(l.capture,null);assert.equal(l.canceled,2);
});
test('real lesson hooks wire scoped podcast ref and stop before local replay, sample and capture without touching scoring',()=>{
  assert.match(lessonSrc,/const stopPodcast = \(\) => podcastRef\.current\?\.stop\(\)/);
  assert.match(lessonSrc,/<StudyAudioPlayer\s+ref=\{podcastRef\}\s+onBeforeStart=/);
  assert.match(podcastSrc,/useImperativeHandle\(ref, \(\) => \(\{ stop: stopPlayback \}\)\)/);
  const replay=lessonSrc.slice(lessonSrc.indexOf('data-testid="btn-replay-mic"'),lessonSrc.indexOf('Nghe lại giọng mình'));
  assert.match(replay,/stopPodcast\(\);[\s\S]*?stopMicReplay\(\);[\s\S]*?new Audio\(/);
  assert.match(lessonSrc,/Chưa thể đánh giá chính xác phát âm, âm vị hay thanh điệu/);
});
test('actual own-voice replay click interrupts podcast synchronously, repeated replay pauses prior audio, URL remains reusable',async()=>{
  const p=podcastFixture(),run=p.start(0),l=lessonFixture(p,{initialReplay:true});
  const players=[];class FakeAudio{
    constructor(url){this.url=url;this.paused=true;players.push(this)}
    play(){assert.equal(p.active,false);this.paused=false;return Promise.resolve()}
    pause(){this.paused=true} removeAttribute(){} load(){}
  }
  const start=lessonSrc.indexOf('onClick={() => {',lessonSrc.indexOf('data-testid="btn-replay-mic"'));
  const end=lessonSrc.indexOf('\n                    >',start);
  assert.ok(start>=0&&end>start);
  const replay=actualCode('const replay='+lessonSrc.slice(start,end).replace('onClick={','').trim().slice(0,-1)+';','replay',{
    stopPodcast:p.stop,stopPlayAll:()=>{},stopHanziAudio:p.stopHanziAudio,stopMicReplay:l.cleanup.stopMicReplay,
    micState:{playbackUrl:'blob:own-fixture'},micReplayRef:l.micReplayRef,Audio:FakeAudio,setMicState:()=>{}});
  replay();await run;assert.equal(p.plays.length,1);assert.equal(p.playing,false);assert.equal(players[0].paused,false);
  replay();assert.equal(players[0].paused,true);assert.equal(players[1].paused,false);
  assert.equal(l.micBlobUrlRef.current,'blob:own-fixture');assert.equal(l.revoked,0);
  l.cleanup.cancelMicSession();assert.equal(players[1].paused,true);assert.equal(l.revoked,1);
});
test('unsupported browser branches are honest, invoke no capture, and allow learner to continue without penalty',()=>mockBrowser(c=>{
  window.webkitSpeechRecognition=undefined;
  assert.equal(mic.isSpeechMicSupported(),false);
  const u=[];const stop=mic.startLanguageMicSession('你好','nǐ hǎo',x=>u.push(x));stop();
  assert.equal(u.at(-1).status,'unsupported');assert.equal(u.at(-1).pronunciationAssessment,'not-available');assert.equal(u.at(-1).penaltyApplied,false);assert.equal(u.at(-1).canContinueWithoutMic,true);
  c.define('MediaRecorder',undefined);assert.equal(mic.isLocalRecordingSupported(),false);
  const v=[];const record=mic.startLocalRecordingSession(x=>v.push(x));record.stop();record.cancel();
  assert.equal(v.at(-1).status,'unsupported');assert.equal(v.at(-1).pronunciationAssessment,'not-available');assert.equal(v.at(-1).canContinueWithoutMic,true);
  assert.equal(v.at(-1).playbackUrl,undefined);assert.equal(c.gumCalls,0);assert.equal(c.blobs.length,0);
}));
test('scoped podcast interruption never stops an unrelated active sample while idle or waiting',async()=>{
  const p=podcastFixture(),l=lessonFixture(p);
  p.observedAudioKeyRef.current='study:external:norm';const before=p.stops;
  p.stop();assert.equal(p.stops,before);l.speak('一','a');assert.equal(p.stops,before);
  const run=p.start(0);await p.resolve();assert.equal(p.timers.length,1);
  p.observedAudioKeyRef.current='study:external:norm';const during=p.stops;
  p.stop();await p.tick(900);await run;assert.equal(p.stops,during);assert.equal(p.plays.length,1);
  p.cleanup();assert.equal(p.stops,during);
});

// Actual TOC direct audio handlers, using the same reviewed podcast runner.
// All routes share the scoped interrupt, but mounted/idle and absent refs
// retain the real playHanziAudio same-key toggle semantics.
const tocSrc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
function tocSampleFixture(p,{mounted=true,pending=false,pendingPlayback=()=>false,audioRelPath='c',targetId='三'}={}){
  const topicPodcastRef={current:mounted?{stop:p.stop}:null};
  const bindings={topicPodcastRef,isAtomAudioPending:()=>pending,isPendingAudioPlayback:pendingPlayback,corpus:{atoms:{[targetId]:{}},audioBaseUrl:''},profile:{audioRate:.7},meta:{bcp47:'zh-CN'},playHanziAudio:p.manual};
  const playTocSample=actualSlice(tocSrc,'  const playTocSample=','  const ageSpec =','playTocSample',bindings);
  const rows=[...tocSrc.matchAll(/onClick=\{(\(\) => playTocSample\(atomId, a\.a\))\}/g)];
  assert.equal(rows.length,2,'actual topic and search click handlers');
  const review=tocSrc.match(/onClick=\{\s*(\(\) =>\s*playTocSample\(currentReviewId, currentReviewAtom\.a\))\s*\}/);
  const blitz=tocSrc.match(/onClick=\{\s*(\(\) =>\s*playTocSample\(blitzItems\[blitzIdx\]\.atomId, blitzItems\[blitzIdx\]\.atom\.a\))\s*\}/);
  assert.ok(review&&blitz,'actual review/blitz click handlers');
  const b={playTocSample,atomId:targetId,a:{a:audioRelPath},currentReviewId:targetId,currentReviewAtom:{a:audioRelPath},blitzItems:[{atomId:targetId,atom:{a:audioRelPath}}],blitzIdx:0};
  const handler=row=>actualCode('const click='+row[1]+';','click',b);
  return {topic:handler(rows[0]),search:handler(rows[1]),review:handler(review),blitz:handler(blitz),topicPodcastRef};
}
test('actual TOC topic row interrupts podcast at echo/inter-word wait; the new manual sample is never cut by delayed track',async()=>{
  for(const echo of [true,false]){
    const p=podcastFixture({echo}),row=tocSampleFixture(p),run=p.start(0);await p.resolve();
    assert.equal(p.timers.length,1);assert.equal(p.timers[0].ms,echo?520:900);
    row.topic();assert.equal(p.observedAudioKeyRef.current,'zh-CN:三@0.7');
    assert.equal(p.playing,false);const before=p.stops;
    await p.tick(echo?520:900);await run;
    assert.equal(p.plays.length,1);assert.equal(p.observedAudioKeyRef.current,'zh-CN:三@0.7');assert.equal(p.stops,before);
  }
});
test('actual TOC manual sample while podcast plays cancels current runner; pending row cannot interrupt it',async()=>{
  const p=podcastFixture(),run=p.start(0),blocked=tocSampleFixture(p,{pending:true});
  const before=p.stops;blocked.topic();assert.equal(p.active,true);assert.equal(p.stops,before);
  const row=tocSampleFixture(p);row.topic();await run;
  assert.equal(p.playing,false);assert.equal(p.plays.length,1);assert.equal(p.timers.length,0);
  assert.equal(p.observedAudioKeyRef.current,'zh-CN:三@0.7');
});
test('actual TOC topic/search/review/blitz samples preserve same-key toggle with idle or absent scoped podcast ref',()=>{
  for(const mounted of [true,false]){
    const p=podcastFixture(),row=tocSampleFixture(p,{mounted});
    for(const route of ['topic','search','review','blitz']){
      const before=p.stops;row[route]();assert.equal(p.observedAudioKeyRef.current,'zh-CN:三@0.7',route);
      row[route]();assert.equal(p.observedAudioKeyRef.current,null,route);assert.equal(p.stops,before+2,route);
    }
  }
  assert.match(tocSrc,/<StudyAudioPlayer\s+ref=\{topicPodcastRef\}/);
  assert.equal((tocSrc.match(/playHanziAudio\(/g)??[]).length,1,'all direct TOC sample paths use the scoped helper');
});
test('actual runtime path policy blocks unflagged stale row before interrupting podcast',async()=>{
  const {build}=await import('esbuild');
  const b=await build({stdin:{contents:"export * from './src/core/audioReviewPolicy';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
  const policy=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
  // Exact globally retired article clip is denied by the existing runtime path
  // policy even when a stale row does not carry its original review flag.
  const path='/audio/v1/de/words/7a3fb45ad9fa40180d98.mp3?v=warm';
  assert.equal(policy.isAtomAudioPending({a:path}),false);
  assert.equal(policy.isPendingAudioPlayback('三',path,'zh-CN'),true);
  const p=podcastFixture(),run=p.start(0),before=p.stops;
  const row=tocSampleFixture(p,{pendingPlayback:policy.isPendingAudioPlayback,audioRelPath:path});
  row.topic();assert.equal(p.stops,before);assert.equal(p.active,true);assert.equal(p.observedAudioKeyRef.current,'podcast:一');
  await p.resolve();await p.tick(900);assert.equal(p.plays.length,2);p.stop();await run;
  // The actual restored 您 row has no review flag. The stale retired human
  // path is a string fixture only; absolutely no media fetch or playback.
  const corpus=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));
  policy.registerCorpusAudioReview(corpus);
  const atom=corpus.atoms['您'],old='/audio/v1/zh/words/57088f1ccffba18e6339.mp3?v=human-57088f1ccffb';
  assert.equal(policy.isAtomAudioPending(atom),false);assert.equal(policy.isPendingAudioPlayback('您',old,'zh-CN'),true);
  assert.equal(policy.isPendingAudioPlayback('您',atom.a,'zh-CN'),false);
  const q=podcastFixture(),waiting=q.start(0),stops=q.stops;await q.resolve();assert.equal(q.timers.length,1);
  const stale=tocSampleFixture(q,{targetId:'您',audioRelPath:old,pendingPlayback:policy.isPendingAudioPlayback});
  stale.topic();assert.equal(q.stops,stops);assert.equal(q.playing,true);assert.equal(q.observedAudioKeyRef.current,null);
  const valid=tocSampleFixture(q,{targetId:'您',audioRelPath:atom.a,pendingPlayback:policy.isPendingAudioPlayback});
  valid.topic();assert.equal(q.stops,stops+1);assert.equal(q.playing,false);assert.equal(q.observedAudioKeyRef.current,'zh-CN:您@0.7');
  await q.tick(900);await waiting;assert.equal(q.plays.length,1);assert.equal(q.observedAudioKeyRef.current,'zh-CN:您@0.7');
});
