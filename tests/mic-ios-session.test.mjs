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
