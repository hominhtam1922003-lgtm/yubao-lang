import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript'),{build}=require('esbuild');
const root=process.cwd(),ui=fs.readFileSync(path.join(root,'src/book/LessonSpread.tsx'),'utf8');
const bundled=async(contents)=>{const b=await build({stdin:{contents,resolveDir:root},bundle:true,write:false,format:'esm',platform:'node'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))};
const core=await bundled("export * from './src/core/quizListeningGate';export * from './src/core/audio';");
const actual=(source,bindings,returnCode='')=>{const out=ts.transpileModule(source+'\n'+returnCode,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;return new Function(...Object.keys(bindings),out)(...Object.values(bindings));};
const between=(a,b)=>{const i=ui.indexOf(a),j=ui.indexOf(b,i+1);assert(i>=0&&j>i,`${a} ${b}`);return ui.slice(i,j)};
const key='ownerA:zh:lesson1:question2:listen:一:original',later='ownerA:zh:lesson1:question3:listen:二:retry';

test('exact transient gate rejects idle, playing, failed and interrupted evidence; only natural true permits answer',()=>{
 const g=core.createQuizListeningGate();g.enter(key);assert.equal(g.canAnswer(key,true),false);const first=g.begin(key);assert.equal(typeof first,'number');assert.equal(g.begin(key),null);assert.equal(g.canAnswer(key,true),false);assert(g.finish(key,first,false));assert.equal(g.snapshot().status,'failed');assert.equal(g.canAnswer(key,true),false);
 const second=g.begin(key);assert(second>first);assert.equal(g.finish(key,first,true),false);assert.equal(g.canAnswer(key,true),false);assert(g.finish(key,second,true));assert(g.canAnswer(key,true));assert.equal(g.canAnswer(key,false),false);assert.equal(g.canAnswer(later,true),false);
 const replay=g.begin(key);assert.equal(g.canAnswer(key,true),false);assert(g.finish(key,replay,false));assert.equal(g.canAnswer(key,true),false);
});
test('route, retry, profile or locale key changes invalidate old async results, including re-entered same key',()=>{
 const g=core.createQuizListeningGate();const a=g.begin(key);g.enter(later);assert.equal(g.finish(key,a,true),false);const b=g.begin(later);g.invalidate(later);assert.equal(g.finish(later,b,true),false);g.enter(later);const c=g.begin(later);assert(c>b);assert.equal(g.finish(later,b,true),false);assert(g.finish(later,c,true));assert(g.canAnswer(later,true));g.enter(null);assert.equal(g.canAnswer(later,true),false);
});
test('actual shared audio engine strictly requires started exact catalog clip ending; default ordinary fallback still works',async()=>{
 const old={window:globalThis.window,Audio:globalThis.Audio,SpeechSynthesisUtterance:globalThis.SpeechSynthesisUtterance,fetch:globalThis.fetch};let mode='good',spoken=0,playing=null,plays=[],timerId=0;const timers=new Map();
 globalThis.window={setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId},clearTimeout:id=>timers.delete(id),speechSynthesis:{cancel(){},getVoices(){return[]},speak(u){spoken++;queueMicrotask(()=>u.onend?.())}}};globalThis.SpeechSynthesisUtterance=class{};
 globalThis.Audio=class{pause(){};play(){if(String(this.src).startsWith('data:'))return Promise.resolve();plays.push(this.src);playing=this;this.ended=false;this.duration=.8;this.currentTime=0;this.currentSrc=this.src;if(mode==='bad')return Promise.reject(Error('synthetic failed device'));if(mode==='endonly'){this.ended=true;this.currentTime=.8;this.onended?.();return new Promise(()=>{});}this.onplaying?.();if(mode==='hold')return Promise.resolve();if(mode==='stale-event'){this.onended?.();return Promise.resolve();}this.ended=true;this.currentTime=.8;if(mode==='wrong-current-src')this.currentSrc='/audio/wrong.mp3';if(mode==='wrong-position')this.currentTime=.1;if(mode==='wrongsrc')this.src='/audio/wrong.mp3';queueMicrotask(()=>this.onended?.());return Promise.resolve();}};
 const run=(strict=true,rel='/audio/v1/en/words/fixture-only.mp3')=>core.playHanziAudioAsync('fixture-only-word',rel,'',.7,'strict-fixture','en-US',false,!strict);
 const tick=()=>new Promise(r=>setTimeout(r,0));const fireStrictDeadline=()=>{const entries=[...timers].filter(([,t])=>t.ms===15000);assert.equal(entries.length,1);const [id,t]=entries[0];timers.delete(id);t.fn()};
 try{
  mode='bad';assert.equal(await run(),false);assert.equal(spoken,0);
  // Old/queued end event delivered to the NEW handler: even after onplaying,
  // nonterminal, wrong currentSrc/assigned src, or wrong position cannot pass.
  for(const wrong of ['endonly','stale-event','wrong-current-src','wrong-position','wrongsrc']){mode=wrong;let result='pending';const p=run();p.then(v=>result=v);await tick();assert.equal(result,'pending',wrong);fireStrictDeadline();assert.equal(await p,false,wrong);assert.equal(spoken,0);}
  mode='hold';const p=run();for(let i=0;i<20&&(!playing||!playing.onended);i++)await new Promise(r=>setTimeout(r,0));const stale=playing.onended;assert.equal(typeof stale,'function');core.stopHanziAudio();assert.equal(await p,false);stale();assert.equal(spoken,0);
  mode='good';assert.equal(await run(),true);assert.equal(spoken,0);
  assert.equal(await run(true,''),false);assert.equal(spoken,0);
  // Hung pad fetch: deadline begins BEFORE getPaddedAudioUrl. A fresh explicit
  // strict retry uses the exact approved raw source, never the stale pad promise.
  globalThis.window.AudioContext=class{state='running';};let fetchResolve,fetches=0;globalThis.fetch=()=>{fetches++;return new Promise(r=>fetchResolve=r)};const hungPath='/audio/v1/en/words/hung-pad-fixture.mp3';const before=plays.length;const hung=run(true,hungPath);await tick();assert.equal(fetches,1);assert.equal(plays.length,before);fireStrictDeadline();assert.equal(await hung,false);assert.equal(plays.length,before);
  assert.equal(await run(true,hungPath),true);assert.equal(fetches,1);assert.equal(plays.at(-1),hungPath);const completed=plays.length;fetchResolve({ok:false});await tick();assert.equal(plays.length,completed,'late timed-out pad must never play');delete globalThis.window.AudioContext;
  mode='bad';assert.equal(await run(false),true);assert.equal(spoken,1,'ordinary study fallback preserved');
  assert(plays.every(x=>String(x).includes('fixture-only.mp3')||String(x).includes('hung-pad-fixture.mp3')));
 }finally{core.stopHanziAudio();Object.assign(globalThis,old)}
});

const question={kind:'listen-to-hz',atomId:'一',atom:{a:'/audio/v1/zh/words/fixture.mp3'},scaffold:'guided',options:[{value:'一',correct:true},{value:'二',correct:false}]};
function componentFixture(overrides={}){
 const gate=core.createQuizListeningGate(),ref={current:key};let view=gate.snapshot(),revision=7,cleanup,resolve;const events=[];
 const opts={listeningGate:gate,listeningKey:key,listeningKeyRef:ref,listeningView:view,listeningQuestion:question,studyOwnerRevision:7,getStorageOwnerRevision:()=>revision,isAtomAudioPending:q=>Boolean(q.audioReview||q.readingReview),isTtsPolicyLearningOnlyPath:()=>false,picked:null,stopPodcast:()=>events.push('stopPodcast'),stopMicRef:{current:null},cancelMicSession:()=>events.push('cancelMic'),stopMicReplay:()=>events.push('stopMicReplay'),playHanziAudioAsync:(...a)=>{events.push(['play',...a]);return new Promise(r=>resolve=r)},corpus:{audioBaseUrl:''},profile:{audioRate:.7},meta:{bcp47:'zh-CN'},setListeningView:s=>{view=s},useEffect:f=>{cleanup=f()},...overrides};
 const api=actual(between('  const listeningOwnerCurrent =','  const strokeRef ='),opts,'return {canAnswerListening,playQuizListening};');return {api,gate,ref,events,finish:v=>resolve(v),cleanup:()=>cleanup(),owner:v=>revision=v,view:()=>view};
}
test('actual LessonSpread async gate invokes strict exact source, rejects duplicate/manual failure, retry succeeds, stale owner ignored',async()=>{
 const f=componentFixture();assert(!f.api.canAnswerListening(question));const a=f.api.playQuizListening();assert.equal(f.view().status,'playing');await f.api.playQuizListening();assert.equal(f.events.filter(x=>Array.isArray(x)).length,1);assert.deepEqual(f.events.find(x=>Array.isArray(x)).slice(-2),[false,false]);assert(!f.api.canAnswerListening(question));f.finish(false);await a;assert.equal(f.view().status,'failed');assert(!f.api.canAnswerListening(question));const b=f.api.playQuizListening();f.finish(true);await b;assert(f.api.canAnswerListening(question));assert(f.api.canAnswerListening({...question,kind:'vi-to-hz'}));
 const late=f.api.playQuizListening();f.ref.current=later;f.finish(true);await late;assert(!f.api.canAnswerListening(question));f.cleanup();
 const g=componentFixture();const pending=g.api.playQuizListening();g.owner(8);g.finish(true);await pending;assert(!g.api.canAnswerListening(question));g.cleanup();
 const h=componentFixture({listeningQuestion:{...question,atom:{...question.atom,audioReview:'hold'}}});await h.api.playQuizListening();assert.equal(h.view().status,'failed');assert(!h.events.some(Array.isArray));assert(!h.api.canAnswerListening({...question,atom:{...question.atom,audioReview:'hold'}}));
});
function answerFixture(ready,kind='listen-to-hz'){
 let picked=null,count=0;const events=[];const q={...question,kind};const b={quizQueue:[q],qIdx:0,picked,wrongAttempts:[],retryNeededRef:{current:new Set()},quizKey:q=>q.atomId,canAnswerListening:q=>q.kind!=='listen-to-hz'||ready,setPicked:x=>{picked=x;events.push(['picked',x])},setCorrectCount:f=>{count=f(count)},playBookChime:x=>events.push(['chime',x]),speak:()=>events.push('speak'),profile:{audioRate:.7},setShakeTick:()=>events.push('shake'),onRecordConfusion:()=>events.push('confusion'),setWrongAttempts:()=>events.push('wrong'),setRequeueCount:()=>events.push('requeue'),setQuizQueue:()=>events.push('queue')};
 const fn=actual(between('  const handleSelectQuizOption =','  const handleTapComposeTile'),b,'return handleSelectQuizOption;');return {fn,result:()=>({picked,count,events})};
}
test('actual shared answer handler cannot score, confuse or pick when listening is unready; normal correct/wrong preserved',()=>{
 const bad=answerFixture(false);bad.fn('一',true);bad.fn('二',false);assert.deepEqual(bad.result(),{picked:null,count:0,events:[]});
 const good=answerFixture(true);good.fn('一',true);assert.equal(good.result().count,1);assert.equal(good.result().picked,'一');
 const wrong=answerFixture(true);wrong.fn('二',false);assert.equal(wrong.result().count,0);assert(wrong.result().events.includes('confusion'));assert(wrong.result().events.includes('wrong'));
 const normal=answerFixture(false,'vi-to-hz');normal.fn('一',true);assert.equal(normal.result().count,1);
});
test('actual typing submit and advance handlers fail closed on unready listening',()=>{
 const optionalTypedRecall=actual(between('function normalizeRecallInput','interface LessonSpreadProps'),{},'return optionalTypedRecall;');
 for(const ready of [false,true]){const calls=[];const b={quizQueue:[question],qIdx:0,picked:null,typingCompositionRef:{current:false},canAnswerListening:()=>ready,typingAnswer:'一',optionalTypedRecall,corpus:{lang:'zh',atoms:{'一':question.atom}},exactTypedRecall:(a,b)=>a===b,handleSelectQuizOption:(...x)=>calls.push(x)};const f=actual(between('  const handleSubmitTypingRecall =','  const startPractice ='),b,'return handleSubmitTypingRecall;');f({preventDefault(){}});assert.deepEqual(calls,ready?[['一',true,true]]:[]);}
 const calls=[];const b={quizQueue:[question,question],qIdx:0,picked:null,setQIdx:()=>calls.push('next'),setPicked:()=>{},setWrongAttempts:()=>{},setComposedTileIds:()=>{},setTypingAnswer:()=>{},setTypingHintShown:()=>{},setPeekDuringQuiz:()=>{},finishLessonOnce:()=>calls.push('finish')};actual(between('  const advanceQuestion =','  const handleSubmitTypingRecall'),b,'return advanceQuestion;')();assert.deepEqual(calls,[]);
});
test('actual keyboard R/Space use strict listening helper, number selection shares gated handler; auto prompt never overwrites manual attempt',()=>{
 const calls=[];let handler;class El{isContentEditable=false}class Input extends El{}class Area extends El{}class Select extends El{}class Button extends El{};
 const b={phase:'quiz',picked:null,qIdx:0,quizQueue:[question],wrongAttempts:[],lockedWords:{},learnLockOptions:[],selectedIdx:0,lesson:{w:['一']},curAtom:question.atom,curWordId:'一',prevLesson:null,nextLesson:null,nextLessonUnlocked:false,justCompleted:false,profile:{audioRate:.7},showKbdSheet:false,listeningKey:key,window:{addEventListener:(n,f)=>handler=f,removeEventListener(){}},useEffect:f=>f(),HTMLElement:El,HTMLInputElement:Input,HTMLTextAreaElement:Area,HTMLSelectElement:Select,HTMLButtonElement:Button,playQuizListening:()=>calls.push('strict'),speak:()=>calls.push('ordinary'),handleSelectQuizOption:()=>calls.push('sharedGate')};
 actual(between('  // Keyboard shortcuts for effortless book navigation','  const canTurnNext'),b);for(const k of ['r',' '])handler({key:k,target:new El,preventDefault(){}});handler({key:'1',target:new El,preventDefault(){}});assert.deepEqual(calls,['strict','strict','sharedGate']);
 const auto=between('  // Dual Coding auto-audio:','  // High-Scaffold');let timer,cleared=0;const g=core.createQuizListeningGate();g.enter(key);const events=[];let cleanup;
 const ctx={phase:'quiz',qIdx:0,quizQueue:[question],window:{setTimeout:f=>{timer=f;return 1},clearTimeout:()=>cleared++},useEffect:f=>cleanup=f(),listeningKeyRef:{current:key},listeningKey:key,listeningGate:g,playQuizListening:()=>events.push('strict'),speak:()=>events.push('ordinary'),profile:{audioRate:.7}};actual(auto,ctx);timer();assert.deepEqual(events,['strict']);g.begin(key);timer();assert.deepEqual(events,['strict']);cleanup();assert.equal(cleared,1);
});
test('actual UI all input controls share listening gate, manual retry/aria status, no changes to ordinary control callbacks',()=>{
 assert.match(ui,/data-testid="btn-quiz-listen-main"\s+disabled=\{!answered && listeningStatus === 'playing'\}\s+onClick=\{\(\) => answered \? speak\([\s\S]*?void playQuizListening\(\)\}/);
 assert.match(ui,/data-testid="quiz-listening-status"[\s\S]*?chưa tính điểm/);
 assert.match(ui,/disabled=\{answered \|\| wasEliminated \|\| !listeningAnswerReady\}/);
 assert.match(ui,/data-testid="input-typing-recall"[\s\S]*?disabled=\{answered \|\| !listeningAnswerReady\}/);
 assert.match(ui,/data-testid="btn-submit-typing-recall"\s+disabled=\{answered \|\| !typingAnswer\.trim\(\) \|\| !listeningAnswerReady\}/);
 assert.match(ui,/data-testid="btn-toggle-typing-recall"[\s\S]*?disabled=\{!listeningAnswerReady\}/);
 assert.match(ui,/onClick=\{\(\) => handleSelectQuizOption\(opt.value, opt.correct\)\}/);
});
