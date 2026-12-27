// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'cover-intent-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname),relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-confusion-topic-fixture-'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-gpu','--disable-extensions','--renderer-process-limit=1','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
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
const VAULT='moc-thu-auth-vault-v1',SESSION='moc-thu-auth-active-v1',guestPrefix='moc-thu-scope-v2:isolated-guest:',progressKey=guestPrefix+'linhthu-worldtree-progress-v1',profileKey=guestPrefix+'linhthu-book-profile-v1';

let topicServer,freshServer;
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated headless Chrome');
 const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const first=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');assert(first);
 const attachTab=async row=>{const client=new Cdp(row.webSocketDebuggerUrl);await client.send('Page.enable');await client.send('Runtime.enable');await client.send('Network.enable');await client.send('Network.setBlockedURLs',{urls:['https://*']});await client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});client.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text)});return {id:row.id,cdp:client};};
 const newTab=async()=>{const t=await browser.send('Target.createTarget',{url:'about:blank'});const row=await wait(async()=> (await(await fetch(endpoint+'/json/list')).json()).find(x=>x.id===t.targetId),'real separate Chrome tab');return attachTab(row);};
 const use=async t=>{await browser.send('Target.activateTarget',{targetId:t.id});cdp=t.cdp;await desktop();};
 const a=await attachTab(first);await use(a);
 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';export * from './src/core/topicTargetRuntime';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner(null);m.setActiveProgressProfileId('default');
 let learned=m.loadProgress('zh');for(let i=0;i<5;i++){const l=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.ok(l);const r=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(r.ok,true,r.reason);learned=r.progress;}
 assert.equal(learned.xp,150);assert.equal(learned.completedLessonIds.length,5);
 const lesson=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.equal(lesson.id,'zh:r1:t1:u6');assert.deepEqual(lesson.w,['四','五','六']);
 const seed={...learned,bookmarkedAtoms:[learned.verifiedAtoms[0]],futureExtension:{keep:['opaque-fixture']}},foreign='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1',sentinel='untouched foreign owner';
 const markerKey=guestPrefix+'moc-thu-last-open-v1:default:zh',topicMarker=guestPrefix+'moc-thu-topic-target-v1:default:zh';
 const profileFor=(lessonId)=>({profileId:'default',name:'Synthetic Learner',authMode:'guest',lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:Boolean(lessonId),portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:lessonId});
 const setup=(lessonId,seedOverride=seed)=>'(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("confusion-fixture-seeded"))return;const x='+q({seed:seedOverride,profileSeed:profileFor(lessonId),progressKey,profileKey,markerKey,lessonId,foreign,sentinel})+';localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.progressKey,JSON.stringify(x.seed));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));if(x.lessonId)localStorage.setItem(x.markerKey,x.lessonId);localStorage.setItem(x.foreign,x.sentinel);localStorage.setItem("confusion-fixture-seeded","1")})()';
 const raw=()=>cdp.eval('localStorage.getItem('+q(progressKey)+')');const snap=async()=>JSON.parse(await raw());const marker=()=>cdp.eval('localStorage.getItem('+q(topicMarker)+')');
 const owner=async()=>{assert.equal(await cdp.eval('localStorage.getItem('+q(foreign)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(VAULT)+')'),null);assert.equal(await cdp.eval('localStorage.getItem('+q(SESSION)+')'),null);};
 const lessonId=()=>cdp.eval('document.querySelector("[data-testid=lesson-spread]")?.dataset.lessonId');const waitLesson=async id=>wait(async()=>await lessonId()===id,'actual lesson '+id,40000);
 const choice=async(prefix,label)=>{const testid=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll('+q('button[data-testid^="'+prefix+'"]')+')].find(e=>(e.querySelector(".bk-choice-content > span")??e.querySelector("span"))?.textContent.trim()==='+q(label)+');return b?.dataset.testid})()'),'visible answer '+label);await click(sel(testid));};
 const questions=p=>{const mastered=m.standardRecordedStudyAtoms(c,p,m.verifiedStudyAtoms(c,p));const q=m.buildZeroLeakQuiz(c,lesson,{ageGroup:'adult',confusionPairs:p.confusionPairs,masteredAtomIds:mastered});assert.equal(q.length,6);assert.ok(q.every(x=>!x.mandatoryTyping&&x.options?.some(o=>o.correct)));return q;};
 const prepareQuiz=async()=>{await waitLesson(lesson.id);for(const [i,id] of lesson.w.entries()){if(await exists(sel('btn-start-quiz'))){await click(sel('btn-start-quiz'));return;}await choice('lock-opt-',c.atoms[id].v.split(/[;,]/)[0].trim());if(i<lesson.w.length-1)await click(sel('btn-learn-next-word'));else await click(sel('btn-start-quiz'));}await expectVisible(sel('phase-quiz'));};
 const answerAll=async(p)=>{for(const x of questions(p)){await expectVisible(sel('phase-quiz'));assert.equal(await getAttr(sel('phase-quiz'),'data-quiz-kind'),x.kind);assert.equal(await cdp.eval('document.querySelectorAll("[data-correct]").length'),0);if(x.kind==='listen-to-hz')await click(sel('btn-quiz-listen-main'));await choice('quiz-opt-',x.options.find(o=>o.correct).label);await expectVisible(sel('quiz-feedback'));assert(await cdp.eval('document.querySelector("[data-testid=quiz-feedback]").classList.contains("is-ok")'));await click(sel('btn-quiz-next'));}};
 await a.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup(lesson.id)});await a.cdp.send('Page.navigate',{url:base});await waitLesson(lesson.id);const initial=await snap();assert.equal(initial.xp,150);assert.deepEqual(initial.completedLessonIds,learned.completedLessonIds);await owner();
 const b=await newTab();await use(b);await b.cdp.send('Page.navigate',{url:base});await waitLesson(lesson.id);assert.deepEqual(await snap(),initial);await owner();
 // B remains a real same-origin tab with its actual React progress initialized at XP150.
 await prepareQuiz();assert.equal(await getAttr(sel('phase-quiz'),'data-quiz-kind'),questions(initial)[0].kind);
 const known=m.verifiedStudyAtoms(c,initial),firstQuestion=questions(initial)[0],wrongs=firstQuestion.options.filter(o=>!o.correct&&(lesson.w.includes(o.value)||known.has(o.value)));
 assert.ok(wrongs.length>=2,'actual generated question needs two eligible distractors');checks.push('two real same-origin tabs opened lesson6 before completion, both synthetic XP150, genuine question/distractors');
 await use(a);await prepareQuiz();await answerAll(initial);await expectVisible(sel('phase-done'));const completed=await snap();assert.equal(completed.xp,180);assert.deepEqual(completed.completedLessonIds,[...initial.completedLessonIds,lesson.id]);assert.deepEqual(completed.futureExtension,initial.futureExtension);await owner();checks.push('tab A actual six correct responses commit six lessons/XP180');
 await use(b);await waitLesson(lesson.id);assert.equal(await getAttr(sel('phase-quiz'),'data-quiz-kind'),firstQuestion.kind);await choice('quiz-opt-',wrongs[0].label);
 await wait(async()=>((await snap()).confusionPairs?.[firstQuestion.atomId]?.[wrongs[0].value]??0)===((completed.confusionPairs?.[firstQuestion.atomId]?.[wrongs[0].value]??0)+1),'actual B wrong telemetry durable');
 const afterWrong=await snap();const expectedConf=structuredClone(completed.confusionPairs??{});expectedConf[firstQuestion.atomId]??={};expectedConf[firstQuestion.atomId][wrongs[0].value]=(expectedConf[firstQuestion.atomId][wrongs[0].value]??0)+1;
 assert.deepEqual(afterWrong,{...completed,confusionPairs:expectedConf});await owner();checks.push('stale tab B real wrong answer merges only confusionPairs, retains A XP180/six IDs and all other fields');
 await use(a);await click(sel('btn-back-toc'));await expectVisible(sel('toc-spread'));await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));
 const resetSelector=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Đặt lại tiến độ");if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'),'actual book reset button');
 for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...resetSelector,button:'left',clickCount:1});await click(sel('reset-select-book'));await click(sel('reset-confirm-book'));await wait(async()=> (await snap())?.xp===0,'durable reset');
 const afterResetRaw=await raw();const empty=await snap();assert.equal(empty.xp,0);assert.deepEqual(empty.completedLessonIds,[]);assert.deepEqual(empty.confusionPairs,{});await owner();
 await use(b);await waitLesson(lesson.id);await choice('quiz-opt-',wrongs[1].label);await delay(250);assert.equal(await raw(),afterResetRaw);await owner();checks.push('tab A actual reset then stale tab B second wrong cannot recreate progress or telemetry');
 // New loopback origin, independent storage; same exact production bytes, no real account.
 topicServer=http.createServer(server.listeners('request')[0]);await new Promise(ok=>topicServer.listen(0,'127.0.0.1',ok));const topicBase='http://127.0.0.1:'+topicServer.address().port+'/';
 const t=await newTab();await use(t);await t.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup(null)});await t.cdp.send('Page.navigate',{url:topicBase});await expectVisible(sel('toc-spread'));const beforeTopic=await snap();assert.equal(beforeTopic.xp,150);assert.equal(beforeTopic.completedLessonIds.length,5);await owner();
 const selectTravel=async()=>{await click(sel('toc-nav-themes'));await click(sel('theme-card-travel'));await expectVisible(sel('topic-pilot-coverage'));};
 await selectTravel();await click(sel('btn-topic-start-target'));await expectVisible(sel('topic-target-word'));assert.equal(await getText(sel('topic-target-word')),'前');await click(sel('btn-topic-start-recall'));await expectVisible(sel('topic-recall-input'));await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-recall-pause'));
 await wait(async()=>await cdp.eval('document.querySelector("[data-testid=btn-topic-second-recall]")?.disabled===false'),'actual inter-recall pause elapsed',10000);await click(sel('btn-topic-second-recall'));await expectVisible(sel('topic-recall-input'));assert.equal(await getAttr(sel('topic-target-panel'),'data-phase'),'recall2');checks.push('real topic Travel 前 first typed recall and actual required pause before recall2');
 const priorTopicRaw=await raw(),priorMarker=await marker();assert.ok(priorMarker);
 const inject=async mode=>cdp.eval('(()=>{const g=Storage.prototype.getItem,s=Storage.prototype.setItem,k='+q(progressKey)+',mode='+q(mode)+';let reads=0;window.__topicFault=null;Storage.prototype.getItem=function(key){if(key===k&&++reads===(mode==="read1"?1:mode==="read2"?2:mode==="read3"?3:-1)&&window.__topicFault===null){window.__topicFault=mode;throw Error("synthetic transient read")}return g.call(this,key)};Storage.prototype.setItem=function(key,v){if(key===k&&window.__topicFault===null&&(mode==="throw"||mode==="noop"||mode==="mutate-throw")){window.__topicFault=mode;if(mode==="throw")throw new DOMException("synthetic quota","QuotaExceededError");if(mode==="noop")return;s.call(this,key,v);throw Error("synthetic mutation then throw")}return s.call(this,key,v)};window.__restoreTopic=()=>{Storage.prototype.getItem=g;Storage.prototype.setItem=s}})()');
 for(const mode of ['read1','read2','read3','throw','noop','mutate-throw']){
  await fill(sel('topic-recall-input'),'前');await inject(mode);await click(sel('btn-topic-recall-submit'));await wait(()=>cdp.eval('window.__topicFault==='+q(mode)),'actual topic '+mode);await expectVisible(sel('topic-target-message'));assert.match(await getText(sel('topic-target-message')),/Không đọc được|Chưa lưu được/);await cdp.eval('window.__restoreTopic()');
  assert.equal(await getAttr(sel('topic-target-panel'),'data-phase'),'recall2');assert.equal(await exists(sel('topic-target-done')),false);assert.equal(await raw(),priorTopicRaw);assert.equal(await marker(),priorMarker);await owner();checks.push('topic final '+mode+' keeps exact raw XP/history and marker, recall2 remains, no proof');
 }
 await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-target-done'));const final=await snap();assert.equal(final.xp,150);assert.deepEqual(final.completedLessonIds,beforeTopic.completedLessonIds);assert.equal(final.topicRecallProofs.length,1);const proof=final.topicRecallProofs[0];assert.equal(proof.anchorKey,'zh|travel|前');assert.equal(proof.atomId,'前');assert.equal(proof.outcomes.length,2);assert.deepEqual(proof.outcomes.map(x=>[x.round,x.typed]),[[1,'前'],[2,'前']]);assert.ok(proof.outcomes[1].at-proof.outcomes[0].at>=3000);assert.deepEqual(final,{...beforeTopic,topicRecallProofs:[proof]});assert.ok(m.verifiedStudyAtoms(c,final).has('前'));assert.equal(await marker(),null);await owner();checks.push('real final typed recall succeeds once, only one exact topic proof, XP150/five lessons and all prior fields preserved');
 await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));assert.deepEqual(await snap(),final);await selectTravel();await click(sel('btn-topic-start-target'));await expectVisible(sel('topic-target-word'));assert.notEqual(await getText(sel('topic-target-word')),'前');assert.deepEqual(await snap(),final);await owner();checks.push('actual reload retains one proof, next pilot is a different enabled word, no duplicate/progress mutation');
 
 // Fresh empty-state topic case: the old history-subset check alone cannot
 // distinguish reset of a zero-XP/no-lesson session. Real second tab resets a
 // genuinely empty current book, so final recall MUST require the live marker.
 freshServer=http.createServer(server.listeners('request')[0]);await new Promise(ok=>freshServer.listen(0,'127.0.0.1',ok));const freshBase='http://127.0.0.1:'+freshServer.address().port+'/';
 const f=await newTab();await use(f);const emptySeed=m.decodeProgressSnapshot({});await f.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup(null,emptySeed)});await f.cdp.send('Page.navigate',{url:freshBase});await expectVisible(sel('toc-spread'));assert.equal((await snap()).xp,0);assert.deepEqual((await snap()).completedLessonIds,[]);await owner();
 await selectTravel();await click(sel('btn-topic-start-target'));await expectVisible(sel('topic-target-word'));assert.equal(await getText(sel('topic-target-word')),'前');await click(sel('btn-topic-start-recall'));await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-recall-pause'));await wait(async()=>await cdp.eval('document.querySelector("[data-testid=btn-topic-second-recall]")?.disabled===false'),'fresh actual pause elapsed',10000);await click(sel('btn-topic-second-recall'));assert.equal(await getAttr(sel('topic-target-panel'),'data-phase'),'recall2');assert.ok(await marker());
 
 const firstNonceRaw=await marker(),freshBeforeSupersede=await raw();assert.ok(JSON.parse(firstNonceRaw).attemptId);
 // Another actual same-origin tab opens/resumes the SAME target, creating its
 // own nonce. It must not permit the older tab to finish or clear its marker.
 const secondTopic=await newTab();await use(secondTopic);await secondTopic.cdp.send('Page.navigate',{url:freshBase});await expectVisible(sel('toc-spread'));
 await wait(async()=>await visible(sel('topic-target-word'))||await visible(sel('btn-topic-resume'))||await visible(sel('theme-card-travel')),'same-target resume view');
 if(!(await visible(sel('topic-target-word')))){
  if(await visible(sel('btn-topic-resume')))await click(sel('btn-topic-resume'));
  else{await selectTravel();if(await visible(sel('btn-topic-resume')))await click(sel('btn-topic-resume'));else await click(sel('btn-topic-start-target'));}
 }
 await expectVisible(sel('topic-target-word'));assert.equal(await getText(sel('topic-target-word')),'前');
 const secondNonceRaw=await marker();const oldNonce=JSON.parse(firstNonceRaw),newNonce=JSON.parse(secondNonceRaw);
 assert.equal(newNonce.anchorKey,oldNonce.anchorKey);assert.equal(newNonce.fingerprint,oldNonce.fingerprint);assert.notEqual(newNonce.attemptId,oldNonce.attemptId);assert.equal(await raw(),freshBeforeSupersede);
 await use(f);await expectVisible(sel('topic-recall-input'));await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-target-blocked'));assert.equal(await exists(sel('topic-target-done')),false);assert.equal(await raw(),freshBeforeSupersede);assert.equal(await marker(),secondNonceRaw);await owner();checks.push('same-target real tab supersede changes nonce, stale recall2 blocks and cannot clear newer attempt or write proof');
 // Prepare the newer attempt, then reset from the OLD already-open tab (no
 // new navigation that could itself invalidate the newer nonce).
 await use(secondTopic);await click(sel('btn-topic-start-recall'));await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-recall-pause'));await wait(async()=>await cdp.eval('document.querySelector("[data-testid=btn-topic-second-recall]")?.disabled===false'),'newer actual recall pause',10000);await click(sel('btn-topic-second-recall'));assert.equal(await getAttr(sel('topic-target-panel'),'data-phase'),'recall2');assert.equal(await marker(),secondNonceRaw);
 await use(f);await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));assert.equal(await marker(),secondNonceRaw);

 const freshReset=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Đặt lại tiến độ");if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'),'actual empty book reset button');
 for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...freshReset,button:'left',clickCount:1});await click(sel('reset-select-book'));await click(sel('reset-confirm-book'));await wait(async()=>await marker()===null,'actual reset removes topic marker');
 const resetRaw=await raw();assert.equal((await snap()).xp,0);assert.deepEqual((await snap()).topicRecallProofs,[]);await owner();
 await use(secondTopic);await expectVisible(sel('topic-recall-input'));await fill(sel('topic-recall-input'),'前');await click(sel('btn-topic-recall-submit'));await expectVisible(sel('topic-target-blocked'));assert.equal(await exists(sel('topic-target-done')),false);assert.equal(await raw(),resetRaw);assert.equal(await marker(),null);await owner();checks.push('fresh zero-XP topic in one real tab cannot write proof after another already-open tab resets current book');
 assert.equal(checks.length,15);assert.deepEqual(errors,[]);
assert.equal(requests.filter(x=>x.includes('/api/auth/')).length,0);
 console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'local synthetic exact production preview, two real tabs and isolated topic, no real accounts'},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();topicServer?.close();freshServer?.close();await delay(250);
 if(path.basename(profile).startsWith('moc-confusion-topic-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
