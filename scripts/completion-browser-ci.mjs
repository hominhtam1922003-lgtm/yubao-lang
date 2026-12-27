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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-completion-fixture-'));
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
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated headless Chrome');const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const page=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');assert(page);cdp=new Cdp(page.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await desktop();
 cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url)});

 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner(null);m.setActiveProgressProfileId('default');
 let learned=m.loadProgress('zh');for(let i=0;i<5;i++){const l=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.ok(l);const r=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(r.ok,true,r.reason);learned=r.progress;}
 assert.equal(learned.xp,150);assert.equal(learned.completedLessonIds.length,5);
 const lesson=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.equal(lesson.id,'zh:r1:t1:u6');assert.deepEqual(lesson.w,['四','五','六']);
 const seed={...learned,bookmarkedAtoms:[learned.verifiedAtoms[0]],futureExtension:{keep:['opaque-fixture']}};
 const profileSeed={profileId:'default',name:'Synthetic Learner',authMode:'guest',lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:true,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:lesson.id};
 const markerKey=guestPrefix+'moc-thu-last-open-v1:default:zh',draftKey=guestPrefix+'moc-thu-study-draft-v1:default:zh:'+encodeURIComponent(lesson.id),foreign='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1',sentinel='untouched foreign owner';
 const setup='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("completion-fixture-seeded"))return;const x='+q({seed,profileSeed,progressKey,profileKey,markerKey,lessonId:lesson.id,foreign,sentinel})+';localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.progressKey,JSON.stringify(x.seed));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));localStorage.setItem(x.markerKey,x.lessonId);localStorage.setItem(x.foreign,x.sentinel);localStorage.setItem("completion-fixture-seeded","1")})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup});await cdp.send('Page.navigate',{url:base});
 const raw=()=>cdp.eval('localStorage.getItem('+q(progressKey)+')');const draft=()=>cdp.eval('localStorage.getItem('+q(draftKey)+')');const snap=async()=>JSON.parse(await raw());
 const owner=async()=>{assert.equal(await cdp.eval('localStorage.getItem('+q(foreign)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(VAULT)+')'),null);assert.equal(await cdp.eval('localStorage.getItem('+q(SESSION)+')'),null);};
 const lessonId=()=>cdp.eval('document.querySelector("[data-testid=lesson-spread]")?.dataset.lessonId');
 const waitLesson=async id=>wait(async()=>await lessonId()===id,'actual lesson '+id,40000);
 await waitLesson(lesson.id);const initial=await snap();assert.equal(initial.xp,150);assert.deepEqual(initial.completedLessonIds,learned.completedLessonIds);assert.deepEqual(initial.futureExtension,seed.futureExtension);await owner();checks.push('actual prior five synthetic completion calls produced XP150, next lesson6 四五六');
 const choice=async(prefix,label)=>{const testid=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll('+q('button[data-testid^="'+prefix+'"]')+')].find(e=>(e.querySelector(".bk-choice-content > span")??e.querySelector("span"))?.textContent.trim()==='+q(label)+');return b?.dataset.testid})()'),'visible answer '+label);await click(sel(testid));};
 const questions=p=>{const mastered=m.standardRecordedStudyAtoms(c,p,m.verifiedStudyAtoms(c,p));const q=m.buildZeroLeakQuiz(c,lesson,{ageGroup:'adult',confusionPairs:p.confusionPairs,masteredAtomIds:mastered});assert.equal(q.length,6);assert.ok(q.every(x=>!x.mandatoryTyping&&x.options?.some(o=>o.correct)));return q;};
 const answerQuiz=async(p,finish=false)=>{const qs=questions(p);for(const [idx,x] of qs.entries()){await expectVisible(sel('phase-quiz'));assert.equal(await getAttr(sel('phase-quiz'),'data-quiz-kind'),x.kind);assert.equal(await cdp.eval('document.querySelectorAll("[data-correct]").length'),0);if(x.kind==='listen-to-hz')await click(sel('btn-quiz-listen-main'));await choice('quiz-opt-',x.options.find(o=>o.correct).label);await expectVisible(sel('quiz-feedback'));assert(await cdp.eval('document.querySelector("[data-testid=quiz-feedback]").classList.contains("is-ok")'));if(idx<qs.length-1||finish)await click(sel('btn-quiz-next'));}};
 for(const [i,id] of lesson.w.entries()){await choice('lock-opt-',c.atoms[id].v.split(/[;,]/)[0].trim());if(i<lesson.w.length-1)await click(sel('btn-learn-next-word'));else await click(sel('btn-start-quiz'));}
 await answerQuiz(initial,false);assert.match(await getText(sel('btn-quiz-next')),/Hoàn thành trang/);
 const priorRaw=await raw(),priorDraft=await draft();assert.deepEqual(JSON.parse(priorRaw),initial);assert.ok(priorDraft);assert.equal(JSON.parse(priorDraft).phase,'ready');assert.deepEqual(JSON.parse(priorDraft).locked,lesson.w);
 const inject=async mode=>cdp.eval('(()=>{const g=Storage.prototype.getItem,s=Storage.prototype.setItem,k='+q(progressKey)+',mode='+q(mode)+';let reads=0;window.__completionFault=null;Storage.prototype.getItem=function(key){if(key===k&&++reads===(mode==="read2"?2:mode==="read3"?3:-1)&&window.__completionFault===null){window.__completionFault=mode;throw Error("synthetic transient read")}return g.call(this,key)};Storage.prototype.setItem=function(key,v){if(key===k&&window.__completionFault===null&&(mode==="throw"||mode==="noop"||mode==="mutate-throw")){window.__completionFault=mode;if(mode==="throw")throw new DOMException("synthetic quota","QuotaExceededError");if(mode==="noop")return;s.call(this,key,v);throw Error("synthetic mutation then throw")}return s.call(this,key,v)};window.__restoreCompletion=()=>{Storage.prototype.getItem=g;Storage.prototype.setItem=s}})()');
 for(const mode of ['read2','throw','noop','mutate-throw','read3']){
  await inject(mode);await click(sel('btn-quiz-next'));await wait(()=>cdp.eval('window.__completionFault==='+q(mode)),'exact completion fault '+mode);await expectVisible(sel('book-toast'));assert.match(await getText(sel('book-toast')),/Không đọc hoặc lưu được tiến độ/);await cdp.eval('window.__restoreCompletion()');
  assert.equal(await raw(),priorRaw);assert.equal(await draft(),priorDraft);assert.equal(await lessonId(),lesson.id);assert.equal(await exists(sel('phase-done')),false);await expectVisible(sel('phase-quiz'));assert.match(await getText(sel('btn-quiz-next')),/Hoàn thành trang/);await owner();checks.push('completion '+mode+' preserves exact prior XP150/history and teaching draft, no success/advance');
 }
 await cdp.send('Page.reload');await waitLesson(lesson.id);assert.equal(await raw(),priorRaw);assert.equal(await draft(),priorDraft);await expectVisible(sel('btn-start-quiz'));assert.equal(await exists(sel('phase-done')),false);await owner();checks.push('actual reload restores same lesson6 and ready teaching draft; quiz answers not persisted');
 await click(sel('btn-start-quiz'));await answerQuiz(initial,true);await expectVisible(sel('phase-done'));const done=await snap();assert.equal(done.xp,180);assert.deepEqual(done.completedLessonIds,[...initial.completedLessonIds,lesson.id]);assert.deepEqual(done.futureExtension,initial.futureExtension);assert.deepEqual(done.bookmarkedAtoms,initial.bookmarkedAtoms);for(const id of initial.verifiedAtoms){assert.ok(done.verifiedAtoms.includes(id));assert.deepEqual(done.fsrsDueByAtom[id],initial.fsrsDueByAtom[id]);assert.deepEqual(done.fsrsCardsByAtom[id],initial.fsrsCardsByAtom[id]);}assert.equal(await draft(),null);await owner();checks.push('actual retry six correct answers commits XP180 once, preserves all prior history/FSRS/extension and clears draft only on success');
 const repeatSelector='.bk-done-secondary > button:first-child';await expectVisible(repeatSelector);assert.equal(await getText(repeatSelector),'Ôn lại trang này');await click(repeatSelector);await answerQuiz(done,true);await expectVisible(sel('phase-done'));const repeated=await snap();assert.equal(repeated.xp,180);assert.deepEqual(repeated.completedLessonIds,done.completedLessonIds);assert.deepEqual(repeated.futureExtension,done.futureExtension);assert.equal(await draft(),null);await owner();checks.push('actual same-day explicit quiz repeat does not duplicate XP or completion IDs');
 await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));assert.equal((await snap()).xp,180);const next=m.evaluateLessons(c,repeated,'ring-wave').nextActiveLesson;assert.ok(next);assert.equal(next.id,'zh:r1:t1:u7');await click(sel('lesson-row-'+next.id));await waitLesson(next.id);assert.equal((await snap()).xp,180);assert.equal((await snap()).completedLessonIds.length,6);await owner();checks.push('actual reload returns TOC; next lesson7 opens, six completed records persist');
 assert.equal(checks.length,10);assert.deepEqual(errors,[]);assert.equal(requests.filter(x=>x.startsWith(base)&&x.includes('/api/auth/')).length,0);
 console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'local synthetic exact production preview, completion durability, no real accounts or network auth'},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-completion-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
