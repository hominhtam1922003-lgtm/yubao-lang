// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'toc-podcast-browser-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg','.wav':'audio/wav','.mp4':'video/mp4'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname);if(pathname.startsWith('/audio/')){res.writeHead(403);res.end();return;}const relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-toc-podcast-fixture-'));
const child=spawn(chrome,['--headless=new','--enable-automation','--mute-audio','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-gpu','--disable-extensions','--renderer-process-limit=1','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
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
const VAULT='moc-thu-auth-vault-v1',SESSION='moc-thu-auth-active-v1',email='synthetic-a@example.invalid',id='synthetic-A',accountPrefix='moc-thu-scope-v2:account:local-pbkdf2:synthetic-A:',guestPrefix=accountPrefix,progressKey=accountPrefix+'linhthu-worldtree-progress-v1',koKey=progressKey+':ko',profileKey=accountPrefix+'linhthu-book-profile-v1';

// Real Chrome/real production UI, deterministic fake playback boundary only.
// No audio bytes are loaded, no microphone, no provider; actual app runner,
// current target paths, shared audio module and native DOM clicks are retained.
const instrument=String.raw`(()=>{
 if(location.hostname!=='127.0.0.1')return;
 let active=null,seq=0,armed=null,nextTimer=-1,totalFallback=0,micCalls=0;
 const srcs=new WeakMap(),trace=[],held=new Map(),log=(kind,x={})=>trace.push({n:++seq,kind,...x});
 const proto=HTMLMediaElement.prototype,desc=Object.getOwnPropertyDescriptor(proto,'src');
 if(!desc?.get||!desc?.set||!desc.configurable)throw Error('unsupported synthetic media boundary');
 const nativePlay=proto.play,nativePause=proto.pause;
 Object.defineProperty(proto,'src',{configurable:true,enumerable:desc.enumerable,get(){return this.tagName==='AUDIO'?(srcs.get(this)??''):desc.get.call(this)},set(v){if(this.tagName!=='AUDIO')return desc.set.call(this,v);srcs.set(this,String(v));}});
 proto.play=function(){if(this.tagName!=='AUDIO')return nativePlay.call(this);const src=srcs.get(this)??'';if(!src)throw Error('fake playback missing src');
  if(src.startsWith('data:')){log('unlock');return Promise.resolve()}
  if(!src.startsWith('/audio/')&&!src.startsWith(location.origin+'/audio/'))throw Error('unexpected playback src '+src);
  const normalized=new URL(src,location.origin);if(normalized.origin!==location.origin)throw Error('nonlocal playback');
  if(active)log('overlap',{old:active.src,new:normalized.pathname+normalized.search});
  active={el:this,src:normalized.pathname+normalized.search};log('play',{src:active.src,rate:this.playbackRate});return Promise.resolve()};
 proto.pause=function(){if(this.tagName!=='AUDIO')return nativePause.call(this);if(active?.el===this){log('pause',{src:active.src});active=null;}};
 // Without any AudioContext/decoder the app uses its actual local catalog URL.
 // Suppress sound decoding, actual media network requests and all voice APIs.
 Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});
 Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});
 if(window.speechSynthesis){speechSynthesis.speak=function(){totalFallback++;log('forbidden-voice');throw Error('fixture forbids voices')}}
 window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;
 if(navigator.mediaDevices?.getUserMedia)navigator.mediaDevices.getUserMedia=function(){micCalls++;throw Error('fixture forbids microphone')};
 const realTimeout=window.setTimeout.bind(window),realClear=window.clearTimeout.bind(window);
 window.setTimeout=function(cb,ms,...args){if(armed!==null&&ms===armed&&typeof cb==='function'){const id=nextTimer--;armed=null;held.set(id,{id,ms,cb,args});log('wait-held',{id,ms});return id}return realTimeout(cb,ms,...args)};
 window.clearTimeout=function(id){if(held.delete(id)){log('wait-cleared',{id});return}return realClear(id)};
 window.__tocProof={
  snapshot:()=>({active:active?.src??null,trace:trace.slice(),held:[...held.values()].map(({id,ms})=>({id,ms})),armed,micCalls,totalFallback}),
  armWait:ms=>{if(armed!==null||held.size)throw Error('previous wait still armed/held');armed=ms},
  finish:()=>{if(!active?.el.onended)throw Error('no real app media end handler');const row=active;active=null;log('end',{src:row.src});row.el.onended(new Event('ended'))},
  release:ms=>{const row=[...held.values()].find(x=>x.ms===ms);if(!row)throw Error('expected held app wait '+ms);held.delete(row.id);log('wait-release',{ms});row.cb(...row.args)}
 };
})()`;
let finalSnapshot=null,progressBefore=null,progressAfter=null,fixtureLesson=null;
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated headless Chrome');
 const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const first=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');assert(first);cdp=new Cdp(first.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');
 await cdp.send('Network.setBlockedURLs',{urls:['https://*','http://*/audio/*']});
 await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await desktop();
 cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text)});
 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner({mode:'local-pbkdf2',id});m.setActiveProgressProfileId('default');
 let p=m.loadProgress('zh');const l=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;
 assert.equal(l.id,'zh:r1:t1:u1');assert.deepEqual(l.w,['一','二','三']);
 const result=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(result.ok,true,result.reason);p=result.progress;assert.equal(p.xp,30);
 const verified=m.topicReviewMasteredAtoms(c,p),ids=m.verifiedThemeReviewIds(c,'time',verified,0);assert(l.w.every(w=>ids.includes(w)));
 for(const w of l.w){const a=c.atoms[w];assert(a.a.startsWith('/audio/'));assert(!m.isPendingAudioPlayback(w,a.a,'zh-CN'));assert(!m.isAtomAudioPending(a));}
 const exactPath=w=>c.atoms[w].a;
 fixtureLesson={id:l.id,words:l.w,xp:p.xp,theme:'time',scope:'genuine synthetic canonical completion; media bytes never used'};
 assert.equal(m.storageKeyForLang('zh','default'),progressKey);
 const account={id,email,name:'Synthetic TOC Learner',createdAt:'2026-01-01',saltHex:'synthetic',hashHex:'synthetic',progress:p,progressByLang:{zh:p}};
 const profileSeed={profileId:'default',name:'Synthetic TOC Learner',authMode:'account',email,lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:null};
 const seed='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("toc-podcast-fixture-seeded"))return;const x='+q({p,account,profileSeed,progressKey,profileKey,email,VAULT,SESSION})+';localStorage.setItem("moc-thu-owner-schema-v2","legacy-quarantined");localStorage.setItem(x.VAULT,JSON.stringify({[x.email]:x.account}));localStorage.setItem(x.SESSION,x.email);localStorage.setItem(x.progressKey,JSON.stringify(x.p));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));localStorage.setItem("toc-podcast-fixture-seeded","1")})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:seed+';'+instrument});await cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 progressBefore=await cdp.eval('localStorage.getItem('+q(progressKey)+')');
 const vaultBefore=await cdp.eval('localStorage.getItem('+q(VAULT)+')');assert.equal(JSON.parse(progressBefore).xp,30);
 const summary=sel('progress-summary');assert.match(await getText(summary),/30 XP$/);
 await click(sel('toc-nav-themes'));await click(sel('theme-card-time'));
 const pod=sel('btn-podcast-toggle'),echo=sel('btn-podcast-echo'),active=sel('podcast-active-word'),manual='.bk-topic-row button[aria-label="Nghe phát âm 三"]';
 await expectVisible(sel('study-audio-player'));await expectVisible(pod);await expectVisible(manual);
 assert.equal(await cdp.eval('document.querySelectorAll(".bk-topic-row").length'),3);
 for(const w of l.w)assert(await exists('.bk-topic-row button[aria-label="Nghe phát âm '+w+'"]'));
 checks.push('actual topic time opens three genuine verified rows at XP30; no fake learning progression');
 const snap=()=>cdp.eval('window.__tocProof.snapshot()');
 const playing=async src=>wait(async()=>{const x=await snap();return x.active===src?x:false},'fake media active: '+src);
 const fakePlays=x=>x.trace.filter(e=>e.kind==='play');
 const noExtra=async(count,label)=>{await delay(300);const x=await snap();assert.equal(fakePlays(x).length,count,label);assert.equal(x.active,exactPath('三'),label);assert(!x.trace.some(e=>e.kind==='overlap'));assert.equal(x.totalFallback,0);return x};
 const waitPhase=async(ms,phrase)=>{await cdp.eval('window.__tocProof.armWait('+ms+')');await cdp.eval('window.__tocProof.finish()');await wait(async()=>{const x=await snap();return x.held.some(t=>t.ms===ms)&&String(await getText(active)).includes(phrase)},'actual app suspended '+ms+' '+phrase)};
 const manualPriority=async(ms,label)=>{
  const beforeCount=fakePlays(await snap()).length;
  await click(manual);await playing(exactPath('三'));assert.equal(fakePlays(await snap()).length,beforeCount+1);assert(!(await exists(active)));assert.match(await getText(pod),/Nghe liên tục/);
  const count=fakePlays(await snap()).length;await cdp.eval('window.__tocProof.release('+ms+')');await noExtra(count,label);
 };
 // Echo wait: first real runner path starts, fake media completion drives
 // actual app into the 520ms gap; only the gap callback is deterministically held.
 assert.equal(await getAttr(echo,'aria-pressed'),'false');await click(echo);assert.equal(await getAttr(echo,'aria-pressed'),'true');
 await click(pod);await playing(exactPath('一'));await waitPhase(520,'Nhắc lại chậm');await manualPriority(520,'echo must not interrupt manual sample');
 checks.push('actual row click during held echo gap stops sequence; released callback cannot play echo or interrupt manual 三');
 // Toggle same active manual sample off without another start.
 let x=await snap(),count=fakePlays(x).length;await click(manual);await wait(async()=>!(await snap()).active,'same-key manual toggle stops');assert.equal(fakePlays(await snap()).length,count);
 await click(echo);assert.equal(await getAttr(echo,'aria-pressed'),'false');
 // Inter-word wait: actual 900ms gap after successful first track.
 await click(pod);await playing(exactPath('一'));await waitPhase(900,'Nhẩm nghĩa');await manualPriority(900,'next track must not interrupt manual sample');
 checks.push('actual row click during held inter-word gap stops sequence; released callback cannot start 二 or interrupt manual 三');
 await click(manual);await wait(async()=>!(await snap()).active,'same-key toggle after interword');
 // During active track (not a gap), scoped stop cancels audio and starts manual.
 await click(pod);await playing(exactPath('一'));count=fakePlays(await snap()).length;
 await click(manual);await playing(exactPath('三'));assert.equal(fakePlays(await snap()).length,count+1);assert(!(await exists(active)));
 await noExtra(count+1,'active stop cannot advance');checks.push('actual row click during active podcast interrupts current track and never resumes');
 // Idle mounted podcast ref must not destroy sample toggling.
 count=fakePlays(await snap()).length;await click(manual);await wait(async()=>!(await snap()).active,'idle toggle off');assert.equal(fakePlays(await snap()).length,count);
 await click(manual);await playing(exactPath('三'));assert.equal(fakePlays(await snap()).length,count+1);
 await click(manual);await wait(async()=>!(await snap()).active,'idle second toggle off');assert.equal(fakePlays(await snap()).length,count+1);
 checks.push('idle mounted podcast handle preserves real shared audio same-key toggle');
 // Actual search sample after unmount also retains same-key toggle.
 await fill(sel('search-input'),'三');await expectVisible(sel('panel-search'));const search='.bk-search-row[data-testid="search-result"] button[aria-label="Nghe phát âm 三"]';
 await expectVisible(search);assert(!(await exists(sel('study-audio-player'))));count=fakePlays(await snap()).length;
 await click(search);await playing(exactPath('三'));await click(search);await wait(async()=>!(await snap()).active,'search same-key toggle off');
 assert.equal(fakePlays(await snap()).length,count+1);checks.push('actual search row after podcast unmount retains exact same-key toggle');
 // Use a genuine flagged JA search row, not a forged or altered corpus. No
 // retired URL is injected into browser UI; the actual stale-path runtime
 // scenario is independently proven by the source unit test, not this browser.
 const ja=JSON.parse(await fs.readFile(path.join(root,'data/ja-world-compiled.json'),'utf8'));assert(m.isAtomAudioPending(ja.atoms['いいえ']));
 await click(sel('btn-close-book'));await expectVisible(sel('library-intro'));await click(sel('shelf-book-ja'));await click(sel('btn-take-book'));await expectVisible(sel('book-cover'));await click(sel('btn-open-book'));await expectVisible(sel('toc-spread'));
 const jaKey=progressKey+':ja',jaBefore=await cdp.eval('localStorage.getItem('+q(jaKey)+')');
 await fill(sel('search-input'),'いいえ');await expectVisible(sel('panel-search'));
 const pending='.bk-search-row[data-testid="search-result"] button[aria-label="Nghe phát âm いいえ"]';await expectVisible(pending);
 assert(await cdp.eval('document.querySelector('+q(pending)+').disabled'));assert.match(await getAttr(pending,'title'),/chờ xác minh/);
 count=fakePlays(await snap()).length;
 const r=await cdp.eval('(()=>{const e=document.querySelector('+q(pending)+');e.scrollIntoView({block:"center",behavior:"instant"});const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(h===e||e.contains(h))?{x,y}:null})()');assert(r,'pending control hit target unreachable');
 for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...r,button:'left',clickCount:1});
 await delay(300);assert.equal(fakePlays(await snap()).length,count);assert.equal((await snap()).active,null);
 assert.equal(await cdp.eval('localStorage.getItem('+q(jaKey)+')'),jaBefore);checks.push('real flagged Japanese search control disabled; native click generates no media request/play and no progress mutation');
 progressAfter=await cdp.eval('localStorage.getItem('+q(progressKey)+')');assert.equal(progressAfter,progressBefore);assert.equal(await cdp.eval('localStorage.getItem('+q(VAULT)+')'),vaultBefore);assert.equal(JSON.parse(progressAfter).xp,30);
 finalSnapshot=await snap();assert.equal(finalSnapshot.micCalls,0);assert.equal(finalSnapshot.totalFallback,0);assert(!finalSnapshot.trace.some(e=>e.kind==='overlap'));
 assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>/\/audio\//.test(u)).length,0,'media byte request forbidden');assert(!requests.some(u=>/\/api\//.test(u)));
 checks.push('no progress, XP or account backup mutation, no provider/physical mic/media bytes/overlap');
 assert.equal(checks.length,8);console.log('SYNTHETIC_TOC_PODCAST_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000));finalSnapshot=await cdp.eval('window.__tocProof?.snapshot()')}catch{}throw e;
}finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,fixtureLesson,progressUnchanged:progressBefore!==null&&progressBefore===progressAfter,scope:'actual Chrome UI, synthetic HTML Audio source/play/pause/end and selected timer callbacks only; no native audio, voice or mic',media:finalSnapshot},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-toc-podcast-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
