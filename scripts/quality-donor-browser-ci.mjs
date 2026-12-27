// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'learner-journey-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname);if(pathname.startsWith('/audio/'))throw Error('no media bytes authorized');const relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-learner-journey-'));
const child=spawn(chrome,['--headless=new','--mute-audio','--enable-automation','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-gpu','--disable-extensions','--renderer-process-limit=1','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let childError=null;child.on('error',e=>{childError=e.message});
const delay=ms=>new Promise(r=>setTimeout(r,ms));const wait=async(fn,label,ms=24000)=>{const start=Date.now();let last;while(Date.now()-start<ms){if(childError)throw Error(childError);try{last=await fn();if(last)return last}catch(e){last=e}await delay(90);}throw Error('Timeout '+label+': '+String(last))};
class Cdp{constructor(url){this.ws=new WebSocket(url);this.pending=new Map();this.n=0;this.ready=new Promise((ok,fail)=>{this.ws.addEventListener('open',ok,{once:true});this.ws.addEventListener('error',fail,{once:true});});this.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.id&&this.pending.has(v.id)){const p=this.pending.get(v.id);this.pending.delete(v.id);v.error?p.reject(Error(v.error.message)):p.resolve(v.result)}})}
 async send(method,params={}){await this.ready;const id=++this.n;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('CDP timeout '+method));},30000);this.pending.set(id,{resolve:x=>{clearTimeout(timer);resolve(x)},reject:x=>{clearTimeout(timer);reject(x)}});this.ws.send(JSON.stringify({id,method,params}));})}
 async eval(expression){const r=await this.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;}}
let cdp,browser;const checks=[],errors=[],requests=[];const q=JSON.stringify,sel=t=>'[data-testid="'+t+'"]';
const visible=s=>cdp.eval('(()=>{const e=document.querySelector('+q(s)+');return !!(e&&e.getBoundingClientRect().width&&e.getBoundingClientRect().height)})()');
const expectVisible=s=>wait(()=>visible(s),'visible '+s);
const getText=s=>cdp.eval('document.querySelector('+q(s)+')?.textContent?.trim()');
const getAttr=(s,a)=>cdp.eval('document.querySelector('+q(s)+')?.getAttribute('+q(a)+')');
const exists=s=>cdp.eval('!!document.querySelector('+q(s)+')');
const click=async(s,touch=false)=>{
 await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
 let previous=null,stable=0;
 const rect=await wait(async()=>{const r=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h))?{x,y,disabled:e.disabled}:null})()');if(!r){stable=0;previous=null;return false;}stable=previous&&Math.abs(previous.x-r.x)<1&&Math.abs(previous.y-r.y)<1?stable+1:0;previous=r;return stable>=2?r:false;},'hit '+s,7000);
 assert(!rect.disabled,'target disabled '+s);
 if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x,y:rect.y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,x:rect.x,y:rect.y,button:'left',clickCount:1});
};
const key=async(s,word,code,vk)=>{await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').focus()');for(const type of ['keyDown','keyUp'])await cdp.send('Input.dispatchKeyEvent',{type,key:word,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});};
const fill=async(s,value)=>{await expectVisible(s);await cdp.eval('(()=>{const e=document.querySelector('+q(s)+');e.focus();e.select()})()');await cdp.send('Input.insertText',{text:value})};
const focus=async id=>wait(()=>cdp.eval('document.activeElement?.dataset.testid==='+q(id)),'actual focus '+id,5000);
const desktop=async()=>{await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false})};
const mobile=async()=>{await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,screenWidth:390,screenHeight:844,deviceScaleFactor:1,mobile:true});await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})};
const fits=async()=>{const x=await cdp.eval('({w:innerWidth,doc:document.documentElement.scrollWidth})');assert(x.doc<=x.w+1,'horizontal overflow '+x.doc+' > '+x.w)};
const shot=async name=>{const s=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(s.data,'base64'))};
const GUEST='moc-thu-scope-v2:isolated-guest:',VAULT='moc-thu-auth-vault-v1',SESSION='moc-thu-auth-active-v1',progressKey=GUEST+'linhthu-worldtree-progress-v1',profileKey=GUEST+'linhthu-book-profile-v1';
const media=String.raw`(()=>{if(location.hostname!=='127.0.0.1')return;
 const proto=HTMLMediaElement.prototype,desc=Object.getOwnPropertyDescriptor(proto,'src'),srcs=new WeakMap(),terminal=new WeakMap(),nativeAudio=window.Audio,nativePlay=proto.play,nativePause=proto.pause,trace=[];const state=a=>{if(!terminal.has(a))terminal.set(a,{currentSrc:'',ended:false,duration:NaN,currentTime:0});return terminal.get(a)};
 if(!desc?.get||!desc?.set||!desc.configurable)throw Error('unsupported synthetic no-media boundary');
 Object.defineProperty(proto,'src',{configurable:true,enumerable:desc.enumerable,get(){return this.tagName==='AUDIO'?(srcs.get(this)??''):desc.get.call(this)},set(v){if(this.tagName!=='AUDIO')return desc.set.call(this,v);srcs.set(this,String(v));terminal.set(this,{currentSrc:'',ended:false,duration:NaN,currentTime:0});}});
 for(const k of ['currentSrc','ended','duration','currentTime']){const d=Object.getOwnPropertyDescriptor(proto,k);if(!d?.get||!d.configurable)throw Error('unsupported synthetic terminal media boundary '+k);Object.defineProperty(proto,k,{configurable:true,enumerable:d.enumerable,get(){return this.tagName==='AUDIO'?state(this)[k]:d.get.call(this)},...(d.set?{set(v){if(this.tagName==='AUDIO')state(this)[k]=Number(v);else d.set.call(this,v)}}:{})});}
 window.Audio=function Audio(src){const a=new nativeAudio();if(src!==undefined)a.src=src;return a;};window.Audio.prototype=nativeAudio.prototype;
 let failure=false,forbidden=0,active=null,token=0;
 proto.play=function(){if(this.tagName!=='AUDIO')return nativePlay.call(this);const src=srcs.get(this)??'';if(!src)throw Error('empty synthetic audio source');if(src.startsWith('data:'))return Promise.resolve();
 const u=new URL(src,location.origin);if(u.origin!==location.origin||!u.pathname.startsWith('/audio/v1/'))throw Error('unexpected catalog path');trace.push({kind:failure?'failure':'simulated-play',path:u.pathname+u.search});Object.assign(state(this),{currentSrc:src,ended:false,duration:.8,currentTime:0});if(failure)return Promise.reject(Error('synthetic device audio unavailable'));
 active=this;const t=++token;setTimeout(()=>{if(active===this&&t===token){active=null;Object.assign(state(this),{ended:true,currentTime:state(this).duration});this.dispatchEvent(new Event('ended'));}},30);return Promise.resolve()};
 proto.pause=function(){if(this.tagName!=='AUDIO')return nativePause.call(this);if(active===this){active=null;token++}};
 Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});
 if(window.speechSynthesis)speechSynthesis.speak=function(){forbidden++;throw Error('voice provider forbidden')};window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;
 if(navigator.mediaDevices?.getUserMedia)navigator.mediaDevices.getUserMedia=function(){forbidden++;throw Error('physical mic forbidden')};
 window.__journeyMedia={fail:v=>{failure=v},snapshot:()=>({trace:[...trace],forbidden})};
})()`;
let contextId,targetId,currentStage='startup';const mobileResults=[],examEvidence=[],completedUi=[],reviewEvidence={};let finalSummary=null;const expandedUi=[],typedEvidence=[],observedDefects=[],mixedLanguageEvidence={},validImportEvidence={};let allPassed=false;const responseOrigins=[],listeningProbeEvidence=[];
const mark=(s)=>{currentStage=s;checks.push(s);console.log('JOURNEY_CHECK '+s)};
const shelf=sel('library-intro'),cover=sel('book-cover'),toc=sel('toc-spread'),lesson=sel('lesson-spread');
const quiz=sel('phase-quiz'),done=sel('phase-done'),toast=sel('book-toast');
const readRaw=key=>cdp.eval('localStorage.getItem('+q(key)+')');
const lessonId=()=>getAttr(lesson,'data-lesson-id');
const expectLesson=id=>wait(async()=>await lessonId()===id,'lesson '+id,35000);
const settings=async(touch=false)=>{await click(sel('toc-nav-profile'),touch);await click(sel('profile-section-settings'),touch);await expectVisible(sel('btn-export-data'));};
const goToc=async(touch=false)=>{if(await visible(lesson))await click(sel('btn-back-toc'),touch);await expectVisible(toc);};
const goShelf=async(touch=false)=>{if(await visible(shelf))return;if(await visible(cover)){await click(sel('btn-back-shelf'),touch);await expectVisible(shelf);return}await goToc(touch);if(touch&&await visible(sel('toc-nav-chapters'))&&!(await cdp.eval('document.querySelector('+q(sel('toc-nav-chapters'))+')?.classList.contains("is-active")'))){await click(sel('toc-nav-chapters'),true);await wait(()=>cdp.eval(`new Promise(resolve=>{const samples=[];function frame(){const nav=document.querySelector('[data-testid="toc-nav-chapters"]'),page=document.querySelector('[data-testid="toc-spread"] .bk-page-right'),r=page?.getBoundingClientRect(),sc=document.scrollingElement;const row={active:nav?.classList.contains('is-active')??false,focus:document.activeElement===page,top:r?.top??null,y:scrollY,max:sc?Math.max(0,sc.scrollHeight-innerHeight):null};samples.push(row);if(samples.length<4){requestAnimationFrame(frame);return;}const f=samples.at(-1),stable=samples.every(x=>x.active&&x.focus&&Math.abs(x.y-f.y)<1&&Math.abs(x.top-f.top)<1),arrived=Math.abs(f.top)<4||Math.abs(f.y-f.max)<2;resolve(stable&&arrived?samples:false)}requestAnimationFrame(frame)})`),'actual settled Chapters before closing mobile TOC');}await click(sel('btn-close-book'),touch);await expectVisible(shelf)};
const openCover=async(lang,touch=false)=>{await expectVisible(shelf);await click(sel('shelf-book-'+lang),touch);await click(sel('btn-take-book'),touch);await expectVisible(cover)};
const guestOpen=async(lang,touch=false)=>{await openCover(lang,touch);if(await visible(sel('tab-trial')))await click(sel('tab-trial'),touch);if(await visible(sel('age-adult')))await click(sel('age-adult'),touch);await click(sel('btn-open-book'),touch);await wait(async()=>await visible(toc)||await visible(lesson),'guest learning view')};
const createContext=async(endpoint,w,h,touch)=>{
 contextId=(await browser.send('Target.createBrowserContext')).browserContextId;targetId=(await browser.send('Target.createTarget',{url:'about:blank',browserContextId:contextId})).targetId;
 const page=await wait(async()=>(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.id===targetId),'new isolated learner context');cdp=new Cdp(page.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*',base+'audio/*']});
 await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,screenWidth:w,screenHeight:h,deviceScaleFactor:1,mobile:touch});await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:touch?1:1});
 cdp.ws.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);if(x.method==='Network.requestWillBeSent')requests.push(x.params.request.url);if(x.method==='Network.responseReceived'&&/^https?:/.test(x.params.response.url))responseOrigins.push(x.params.response.url)});
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:media});await cdp.send('Page.navigate',{url:base});await expectVisible(shelf);
 assert.equal(await readRaw(VAULT),null,'not fresh account context');assert.equal(await readRaw(SESSION),null);await fits();
 if(await getAttr(sel('btn-toggle-foley'),'aria-pressed')==='true')await click(sel('btn-toggle-foley'),touch);
};
const closeContext=async()=>{await browser.send('Target.closeTarget',{targetId});await browser.send('Target.disposeBrowserContext',{browserContextId:contextId});targetId=null;contextId=null};
const ensurePracticePane=async(touch=false)=>{if(touch&&await visible(sel('mobile-tab-practice'))&&await getAttr(sel('mobile-tab-practice'),'aria-selected')!=='true')await click(sel('mobile-tab-practice'),true);await expectVisible(sel('phase-learn'));};
const hearQuizPrompt=async(touch=false)=>{const status=sel('quiz-listening-status'),listen=sel('btn-quiz-listen-main');await expectVisible(status);await delay(400);const first=await getText(status);if(!/Đã nghe xong|Nghe hết/.test(first??'')){await wait(()=>cdp.eval('!document.querySelector('+q(listen)+').disabled'),'actual play control enabled');await click(listen,touch);}await wait(async()=>/Đã nghe xong/.test(await getText(status)??''),'actual recorded prompt naturally finished');};
const choice=async(prefix,label,touch=false)=>{const id=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll('+q('button[data-testid^="'+prefix+'"]')+')].find(e=>(e.querySelector(".bk-choice-content > span")??e.querySelector("span:last-child"))?.textContent.trim()==='+q(label)+'&&!e.disabled);return b?.dataset.testid})()'),'actual choice '+label);await click(sel(id),touch)};
const measure=async(s)=>{await expectVisible(s);const r=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),b=e.getBoundingClientRect();return {w:b.width,h:b.height,name:e.getAttribute("aria-label")||e.textContent.trim()||e.title}})()');assert(r.name&&r.w>=24&&r.h>=24,'small or unnamed control '+s+' '+JSON.stringify(r));return r;};
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated Chrome');const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/progressionPresentation';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64')),c=JSON.parse(await fs.readFile(path.join(root,'data/ja-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};m.initializeStorageOwner();m.setStorageOwner(null);m.setActiveProgressProfileId('default');const k=m.storageKeyForLang('ja','default'),empty=m.loadProgress('ja'),target=c.lessons.find(l=>l.id==='ja:r1:t1:repair-no');assert.deepEqual(target.w,['いいえ']);assert.equal(empty.xp,0);
 const snap=async()=>{const raw=await readRaw(k);return raw?JSON.parse(raw):structuredClone(empty)};
 const noAward=async(before)=>{const a=await snap();assert.equal(a.xp,before.xp);assert.deepEqual(a.verifiedAtoms,before.verifiedAtoms);assert.deepEqual(a.completedLessonIds,before.completedLessonIds)};
 const selectSearch=async(touch)=>{await goToc(touch);await fill(sel('search-input'),'いいえ');await expectVisible(sel('panel-search'));const ix=await wait(()=>cdp.eval("(()=>{const rows=[...document.querySelectorAll('[data-testid=search-result]')];const i=rows.findIndex(e=>e.querySelector('.bk-search-hz')?.textContent.trim()==='いいえ');return i<0?null:i+1})()"),'exact Japanese search result');return '[data-testid=search-result]:nth-child('+ix+')';};
 const curriculum=p=>m.describeCurriculumStatus(c,p,m.evaluateLessons(c,p,'ring-wave'),'ring-wave');
 const complete=async(l,touch)=>{
  await expectLesson(l.id);const before=await snap(),known=m.quizMasteredForLesson(c,l,before),qs=m.buildZeroLeakQuiz(c,l,{ageGroup:'adult',confusionPairs:before.confusionPairs,masteredAtomIds:known});assert.equal(qs.length,l.w.length*2);assert(qs.every(q=>q.options.every(o=>l.w.includes(o.value)||known.has(o.value))));
  await ensurePracticePane(touch);
  for(const [i,id] of l.w.entries()){
   await choice('lock-opt-',c.atoms[id].v.split(/[;,]/)[0].trim(),touch);await noAward(before);
   if(i<l.w.length-1)await click(sel('btn-learn-next-word'),touch);else{assert(!/0 câu/.test(await getText(sel('btn-start-quiz'))));await click(sel('btn-start-quiz'),touch);}
  }
  for(const x of qs){
   await expectVisible(quiz);assert.equal(await getAttr(quiz,'data-quiz-kind'),x.kind);assert.equal(await cdp.eval('document.querySelectorAll("[data-correct]").length'),0);
   if(x.kind==='listen-to-hz')await click(sel('btn-quiz-listen-main'),touch);
   if(x.mandatoryTyping){await fill(sel('input-typing-recall'),x.atomId);await click(sel('btn-submit-typing-recall'),touch);}
   else{const correct=x.options.find(o=>o.correct);assert(correct);const toggle=sel('btn-toggle-typing-recall');if(await visible(toggle)&&await getAttr(toggle,'aria-pressed')==='true')await click(toggle,touch);await choice('quiz-opt-',correct.label,touch);}
   await expectVisible(sel('quiz-feedback'));assert(await cdp.eval('document.querySelector("[data-testid=quiz-feedback]").classList.contains("is-ok")'));await noAward(before);await click(sel('btn-quiz-next'),touch);
  }
  await expectVisible(done);const after=await snap();assert.equal(after.xp,before.xp+30);assert.deepEqual(after.completedLessonIds,[...before.completedLessonIds,l.id]);assert(l.w.every(id=>m.verifiedStudyAtoms(c,after).has(id)));return {lesson:l.id,words:l.w,questions:qs.length,xp:after.xp};
 };
 for(const d of [{name:'desktop',w:1366,h:768,touch:false},{name:'mobile',w:390,h:844,touch:true}]){
  currentStage=d.name+' cold';await createContext(endpoint,d.w,d.h,d.touch);await guestOpen('ja',d.touch);assert.equal((await snap()).xp,0);const donorResults=[];
  while(!m.quizDonorReadinessForProgress(c,target,await snap()).ready){
   currentStage=d.name+' donor '+donorResults.length;assert(donorResults.length<8);
   const before=await snap(),ui=curriculum(before),f=ui.foundationFor(target);assert(f&&f.id!==target.id&&f.u<target.u);assert(f.w.some(id=>c.atoms[target.w[0]].studyDistractors.includes(id)));
   const row=await selectSearch(d.touch);assert.equal(await getAttr(row,'data-lock-kind'),'prerequisite');assert.match(await getText(row),/từ liên quan/);const button=row+' .bk-search-gate button';assert.match(await getText(button),/Học bài liên quan/);
   await noAward(before);await click(button,d.touch);await expectLesson(f.id);await noAward(before);donorResults.push(await complete(f,d.touch));
  }
  assert.deepEqual(donorResults.map(x=>[x.lesson,x.questions,x.xp]),[['r1-t1-u1',6,30],['r1-t1-u100',6,60]]);currentStage=d.name+' unlocked';const prior=await snap(),row=await selectSearch(d.touch);assert.equal(await getAttr(row,'data-lock-kind'),'available');const learn=row+' > button.bk-mini-btn';assert.equal(await getText(learn),'Học ngay');
  await click(learn,d.touch);await expectLesson(target.id);await noAward(prior);const targetResult=await complete(target,d.touch);assert.equal(targetResult.questions,2);assert.equal(targetResult.xp,90);await fits();
  expandedUi.push({name:d.name,donors:donorResults,target:targetResult});mark(d.name+' actual cold lock -> related donor learning -> two legitimate target questions and XP exactly once');await closeContext();
 }
 // Independent explicit pre-existing synthetic legacy history, NOT new learning.
 currentStage='legacy';await createContext(endpoint,1366,768,false);const legacy={...empty,verifiedAtoms:[...target.w],completedLessonIds:[target.id],xp:30};await cdp.eval('localStorage.setItem('+q(k)+','+q(JSON.stringify(legacy))+')');await cdp.send('Page.reload');await expectVisible(shelf);await guestOpen('ja');const prior=await snap();assert.equal(prior.xp,30);assert(prior.completedLessonIds.includes(target.id));const row=await selectSearch(false);assert.equal(await getAttr(row,'data-lock-kind'),'prerequisite');assert.match(await getText(row),/từ liên quan/);await noAward(prior);assert(!(await visible(lesson)));mark('legacy synthetic verified history preserved while donor-deficient replay is blocked');await closeContext();
 assert.equal(expandedUi.length,2);assert.deepEqual(errors,[]);assert(!requests.some(u=>u.includes('/api/auth/')||u.startsWith(base+'audio/')),'forbidden auth/media network');assert(responseOrigins.every(u=>u.startsWith(base)),'non-loopback response');allPassed=true;console.log('DONOR_BROWSER_PASS '+JSON.stringify({checks,journeys:expandedUi,syntheticLegacy:true,externalResponses:0}));
}catch(e){console.error('DONOR_BROWSER_FAIL '+JSON.stringify({stage:currentStage,checks,errors,expandedUi}));if(cdp)try{console.error('actual UI '+String(await cdp.eval('document.body.innerText')).slice(0,3500));}catch{};throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({allPassed,checks,errors,expandedUi,responseOrigins,scope:'Actual Chrome loopback desktop/mobile synthetic guest; simulated media no audio bytes/provider; separate seeded legacy profile only; no real users/devices.'},null,2));
 try{if(targetId)await browser?.send('Target.closeTarget',{targetId});if(contextId)await browser?.send('Target.disposeBrowserContext',{browserContextId:contextId});await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);if(path.basename(profile).startsWith('moc-learner-journey-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
