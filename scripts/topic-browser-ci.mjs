// Local synthetic learner fixture only: no existing Chrome profile, no external traffic.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const root=path.resolve(process.argv[2]),audioRoot=path.resolve(process.argv[3]),out=path.resolve(process.argv[4]),chrome=process.argv[5]??'/usr/bin/google-chrome';
await fs.mkdir(out,{recursive:true});
const prefix='moc-thu-scope-v2:isolated-guest:',key=prefix+'linhthu-worldtree-progress-v1:ko',profileKey=prefix+'linhthu-book-profile-v1',routeKey=prefix+'moc-thu-topic-route-v1:default:ko';
const otherKey='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1:ko',foreignKey=prefix+'linhthu-worldtree-progress-v1:fr';
const sentinel=JSON.stringify({synthetic:true,xp:123456});
const seed={verifiedAtoms:[],completedLessonIds:[],provisionalAtoms:[],demotedAtoms:[],bookmarkedAtoms:[],reassessedSenseKeys:[],topicRecallProofs:[],blitzRings:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp:0,activeDates:[],todayDate:'2026-12-27',todayLessons:0,todayCompletedIds:[]};
const missing='/audio/fixture-absent.mp3',mediaPath=missing;
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.mp3':'audio/mpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
let blockMedia=false,mediaNetwork=0,rangeNetwork=0;
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),pathname=decodeURIComponent(u.pathname),audio=pathname.startsWith('/audio/'),base=audio?audioRoot:root,rel=audio?pathname.slice('/audio/'.length):pathname==='/'?'index.html':pathname.slice(1),f=path.resolve(base,rel);
 if(pathname===missing||(blockMedia&&pathname===mediaPath)){req.socket.destroy();return;}if(pathname===mediaPath){mediaNetwork++;if(req.headers.range)rangeNetwork++;}if(!f.startsWith(base+path.sep))throw Error('outside');const st=await fs.stat(f);if(!st.isFile())throw Error('not file');const headers={'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-cache'};
 if(audio&&req.headers.range){const m=/^bytes=(\d+)-(\d*)$/i.exec(req.headers.range);if(m){const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),st.size-1):st.size-1;if(start>=st.size||start>end){res.writeHead(416,{'Content-Range':`bytes */${st.size}`});res.end();return;}res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${st.size}`,'Accept-Ranges':'bytes'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f,{start,end}).pipe(res);return;}}
 res.writeHead(200,headers);if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'moc-topic-953f-fixture-'));const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-gpu','--disable-extensions','--renderer-process-limit=1','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],{stdio:'ignore',windowsHide:true});
const memoryGuard=setInterval(()=>{if(os.freemem()<1.5*1024**3){console.error('RAM floor triggered; stopping owned Chrome');child.kill();process.exitCode=18;}},1000);
const delay=ms=>new Promise(r=>setTimeout(r,ms));const wait=async(fn,label,ms=25000)=>{let last;const start=Date.now();while(Date.now()-start<ms){try{last=await fn();if(last)return last;}catch(e){last=e;}await delay(100)}throw Error('Timeout '+label+': '+String(last));};
class Cdp{constructor(url){this.ws=new WebSocket(url);this.pending=new Map();this.n=0;this.ready=new Promise((ok,fail)=>{this.ws.addEventListener('open',ok,{once:true});this.ws.addEventListener('error',fail,{once:true});});this.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.id&&this.pending.has(v.id)){const p=this.pending.get(v.id);this.pending.delete(v.id);v.error?p.reject(Error(v.error.message)):p.resolve(v.result)}})}
 async send(method,params={}){await this.ready;const id=++this.n;return new Promise((resolve,reject)=>{const t=setTimeout(()=>{this.pending.delete(id);reject(Error('CDP timeout '+method))},30000);this.pending.set(id,{resolve:x=>{clearTimeout(t);resolve(x)},reject:x=>{clearTimeout(t);reject(x)}});this.ws.send(JSON.stringify({id,method,params}))})}
 async eval(expression){const r=await this.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value}}
let cdp,browser;const checks=[],requests=[],errors=[];const q=JSON.stringify,sel=t=>'[data-testid="'+t+'"]';
const visible=s=>cdp.eval('(()=>{const e=document.querySelector('+q(s)+');return !!(e&&e.getBoundingClientRect().width&&e.getBoundingClientRect().height)})()');
const expectVisible=s=>wait(()=>visible(s),'visible '+s);
const click=async s=>{await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').scrollIntoView({block:"center",behavior:"instant"})');const r=await wait(()=>cdp.eval('(()=>{const e=document.querySelector('+q(s)+');const b=e.getBoundingClientRect();const x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h))?{x,y,disabled:e.disabled}:null})()'),'hit '+s);assert(!r.disabled,s+' disabled');await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1})};
const text=s=>cdp.eval('document.querySelector('+q(s)+')?.textContent');
const disabled=s=>cdp.eval('document.querySelector('+q(s)+')?.disabled===true');
const snap=()=>cdp.eval('JSON.parse(localStorage.getItem('+q(key)+'))');
const shot=async name=>{const s=await cdp.send('Page.captureScreenshot',{format:'png'});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(s.data,'base64'))};
const rawState=()=>cdp.eval('localStorage.getItem('+q(key)+')');
const assertOwner=async()=>{assert.equal(await cdp.eval('localStorage.getItem('+q(otherKey)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(foreignKey)+')'),sentinel);};
const setMode=mode=>cdp.eval('window.__fixtureWriteMode='+q(mode));
try{
 const dev=await wait(async()=>{const a=await fs.readFile(path.join(tmp,'DevToolsActivePort'),'utf8');return a.trim().split(/\r?\n/)},'dedicated Chrome');const endpoint='http://127.0.0.1:'+Number(dev[0]);browser=new Cdp((await(await fetch(endpoint+'/json/version')).json()).webSocketDebuggerUrl);const tab=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');cdp=new Cdp(tab.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text)});

 const profile={profileId:'default',authMode:'guest',lang:'ko',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7};
 const source='(()=>{if(location.hostname!=="127.0.0.1")return;const x='+JSON.stringify({profile,seed,key,profileKey,otherKey,foreignKey,sentinel})+';if(!localStorage.getItem("topic-fixture-seeded")){localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.profileKey,JSON.stringify(x.profile));localStorage.setItem(x.key,JSON.stringify(x.seed));localStorage.setItem(x.otherKey,x.sentinel);localStorage.setItem(x.foreignKey,x.sentinel);localStorage.setItem("topic-fixture-seeded","1")}window.__fixtureTts=0;if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.__fixtureTts++})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source});await cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 const route=()=>cdp.eval('JSON.parse(localStorage.getItem('+q(routeKey)+'))');
 const lessonId=()=>cdp.eval('document.querySelector("[data-testid=lesson-spread]")?.dataset.lessonId');
 const reload=async()=>{await cdp.send('Page.reload');await delay(600);};
 const expectLesson=async id=>wait(async()=>await lessonId()===id,'lesson '+id,40000);
 const assertPath=async (n,id)=>{await expectVisible(sel('theme-safe-pathway'));assert.match(await text(sel('theme-safe-pathway')),new RegExp('Bài\\s*#?'+n+'\\b'));assert.equal((await route())?.themeId,'health');assert.equal((await route())?.lessonId,id);await assertOwner();};
 const choice=async(prefix,label)=>{const testid=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll('+q('button[data-testid^="'+prefix+'"]')+')].find(e=>(e.querySelector(".bk-choice-content > span")??e.querySelector("span"))?.textContent.trim()==='+q(label)+');return b?.dataset.testid})()'),'visible answer '+label);await click(sel(testid))};
 await expectVisible(sel('toc-spread'));
 await click(sel('toc-nav-themes'));await click(sel('theme-card-health'));await expectVisible(sel('theme-safe-pathway'));assert.match(await text(sel('theme-safe-pathway')),/Bài\s*#?15\b/);await click(sel('btn-theme-pathway-foundation'));await expectLesson('r1-t1-u15');assert.equal((await route()).lessonId,'r1-t1-u15');assert.equal((await snap()).xp,0);await assertOwner();checks.push('fresh health foundation15 opens exact canonical lesson, no XP');
 await reload();await expectLesson('r1-t1-u15');assert.match(await text(sel('btn-back-toc')),/Chủ đề/);assert.equal((await route()).lessonId,'r1-t1-u15');checks.push('unfinished foundation reload restores same lesson and theme attribution');
 // Exact answer labels from actual real KO r1-t1-u15 buildZeroLeakQuiz, empty mastered set.
 for(const [i,gloss] of ['bệnh tật (Bệnh)','viện (Viện)','công cộng (Công)'].entries()){await choice('lock-opt-',gloss);if(i<2)await click(sel('btn-learn-next-word'));else await click(sel('btn-start-quiz'));}
 const questions=[['hz-to-vi','bệnh tật (Bệnh)'],['hz-to-vi','viện (Viện)'],['listen-to-hz','공'],['vi-to-hz','병'],['vi-to-hz','원'],['vi-to-hz','공']];
 for(const [kind,label] of questions){await expectVisible(sel('phase-quiz'));assert.equal(await cdp.eval('document.querySelector("[data-testid=phase-quiz]").dataset.quizKind'),kind);assert.equal(await cdp.eval('document.querySelectorAll("[data-correct]").length'),0);if(kind==='listen-to-hz')await click(sel('btn-quiz-listen-main'));await choice('quiz-opt-',label);await expectVisible(sel('quiz-feedback'));assert(await cdp.eval('document.querySelector("[data-testid=quiz-feedback]").classList.contains("is-ok")'));await click(sel('btn-quiz-next'));}
 await expectVisible(sel('phase-done'));await wait(async()=> (await snap()).xp===30,'actual durable XP30');assert.deepEqual((await snap()).completedLessonIds,['r1-t1-u15']);assert.deepEqual((await snap()).topicRecallProofs,[]);assert.equal(await cdp.eval('window.__fixtureTts'),0);checks.push('actual six quiz answers and completion durable +30 once, no fabricated topic proof');await shot('actual-completion');
 await reload();await expectVisible(sel('theme-safe-pathway'));assert.match(await text(sel('theme-safe-pathway')),/Bài\s*#?7\b/);assert(!(await visible(sel('lesson-spread'))));assert.equal((await snap()).xp,30);checks.push('completed15 reload returns same theme with next foundation7, no auto-open');
 await reload();await expectVisible(sel('theme-safe-pathway'));assert.match(await text(sel('theme-safe-pathway')),/Bài\s*#?7\b/);assert(!(await visible(sel('lesson-spread'))));assert.equal((await snap()).xp,30);await shot('theme-reload');checks.push('repeated reload retains same theme without opening or XP change');
 await click(sel('btn-theme-pathway-foundation'));await expectLesson('r1-t1-u7');await click(sel('btn-back-toc'));await expectVisible(sel('theme-safe-pathway'));await click(sel('btn-themes-back'));assert.equal(await route(),null);await reload();await expectVisible(sel('toc-spread'));assert(!(await visible(sel('lesson-spread'))));assert.equal((await snap()).xp,30);await assertOwner();checks.push('explicit route exit clears marker, ordinary TOC reload, synthetic foreign owner/book intact');
 // Re-enter ordinary health route to exercise explicit scoped reset, not a seeded marker.
 await click(sel('toc-nav-themes'));await click(sel('theme-card-health'));await expectVisible(sel('theme-safe-pathway'));await click(sel('btn-theme-pathway-foundation'));await expectLesson('r1-t1-u7');await click(sel('btn-back-toc'));await expectVisible(sel('theme-safe-pathway'));
 await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));
 const resetButton=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Đặt lại tiến độ");if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'),'reset button');
 for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...resetButton,button:'left',clickCount:1});await click(sel('reset-select-book'));await click(sel('reset-confirm-book'));
 await wait(async()=> (await snap())===null||(await snap()).xp===0,'scoped reset durable');assert.equal(await route(),null);await assertOwner();checks.push('actual scoped reset clears KO route/progress and preserves synthetic other owner/book');
 assert.deepEqual(errors,[]);assert.equal(checks.length,7);console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp){try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,5000))}catch{}}throw e;
}finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,mediaNetwork,rangeNetwork,scope:'synthetic local exact production preview only'},null,2));clearInterval(memoryGuard);try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(500);console.log('fixture temp profile: '+tmp);
}
