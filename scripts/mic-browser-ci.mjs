// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'mic-browser-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg','.wav':'audio/wav','.mp4':'video/mp4'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname),relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-mic-fixture-'));
const child=spawn(chrome,['--headless=new','--enable-automation','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--mute-audio','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-gpu','--disable-extensions','--renderer-process-limit=1','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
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

// Instrument the native media APIs before the application initializes. Native
// MediaRecorder and HTMLAudioElement.play remain unchanged (original functions
// invoked). Chrome fake device flags are mandatory: no physical microphone.
const instrument=String.raw`(()=>{
 if(location.hostname!=='127.0.0.1')return;
 const trace=[],audios=new Set(),playing=new Set(),tracks=[],blobs=new Map(),held=[];let holdNext=false,sequence=0,externalSpeech=0;
 const log=(kind,detail={})=>{trace.push({n:++sequence,at:performance.now(),kind,...detail});};
 const co=URL.createObjectURL.bind(URL),ro=URL.revokeObjectURL.bind(URL);
 URL.createObjectURL=function(value){const url=co(value);const t=String(value?.type??'');const kind=t.startsWith('audio/')&&!/wav|wave/i.test(t)?'recorded':'padded';blobs.set(url,{kind,type:t,size:value?.size??0,revoked:false});log('blob-create',{url,kindOfBlob:kind,type:t,size:value?.size??0});return url};
 URL.revokeObjectURL=function(url){if(blobs.has(url)){blobs.get(url).revoked=true;log('blob-revoke',{url})}return ro(url)};
 const classify=src=>src.startsWith('data:')?'unlock':blobs.get(src)?.kind==='recorded'?'recorded':'catalog';
 const snapshot=()=>({active:[...audios].filter(a=>!a.paused&&!a.ended&&playing.has(a)).map(a=>({src:a.currentSrc||a.src,kind:classify(a.currentSrc||a.src)})).filter(x=>x.kind!=='unlock'),tracks:tracks.map(t=>({id:t.track.id,live:t.track.readyState==='live',delivered:t.delivered})),blobs:[...blobs].map(([url,b])=>({url,...b})),trace:trace.slice(),externalSpeech});
 const origPlay=HTMLMediaElement.prototype.play,origPause=HTMLMediaElement.prototype.pause;
 HTMLMediaElement.prototype.play=function(){
  if(this.tagName==='AUDIO'){
   const a=this;if(!audios.has(a)){audios.add(a);for(const ev of ['playing','pause','ended','emptied','error'])a.addEventListener(ev,()=>{if(ev==='playing')playing.add(a);else playing.delete(a);const src=a.currentSrc||a.src;if(src)log('audio-'+ev,{src,media:classify(src),active:snapshot().active,liveDelivered:tracks.filter(t=>t.delivered&&t.track.readyState==='live').map(t=>t.track.id)})})}
   const src=a.src;if(src)log('audio-play-request',{src,media:classify(src)});
  }return origPlay.apply(this,arguments);
 };
 HTMLMediaElement.prototype.pause=function(){if(this.tagName==='AUDIO'){const src=this.currentSrc||this.src;if(src)log('audio-pause-call',{src,media:classify(src)});}return origPause.apply(this,arguments)};
 const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=function(constraints){
  if(!constraints?.audio||constraints.video)throw Error('fixture allows fake audio only');
  const wait=holdNext;holdNext=false;log('gum-request',{held:wait});
  return gum(constraints).then(stream=>{const rows=stream.getTracks().map(track=>({track,delivered:false}));tracks.push(...rows);log('gum-native-stream',{held:wait,ids:rows.map(r=>r.track.id)});
   const deliver=()=>{for(const r of rows)r.delivered=true;log('gum-deliver',{ids:rows.map(r=>r.track.id)});return stream};
   return wait?new Promise(resolve=>held.push(()=>resolve(deliver()))):deliver();
  });
 };
 const trackStop=MediaStreamTrack.prototype.stop;
 MediaStreamTrack.prototype.stop=function(){log('track-stop',{id:this.id});return trackStop.apply(this,arguments)};
 // Do not invoke voice services or browser speech recognition. Any attempted
 // TTS runtime fallback fails this fixture; only repository-local sample audio.
 if(window.speechSynthesis){speechSynthesis.speak=function(){externalSpeech++;log('forbidden-speech-fallback');throw Error('fixture forbids speech provider')}}
 window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;
 window.__micProof={snapshot,holdNext:()=>{holdNext=true},releaseOne:()=>{if(!held.length)throw Error('no synthetic held permission');held.shift()()},heldCount:()=>held.length};
})()`;
let finalSnapshot=null,progressBefore=null,progressAfter=null,fixtureLesson=null;
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated fake-media headless Chrome');
 const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const args=(await browser.send('Browser.getBrowserCommandLine')).arguments;for(const f of ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])assert(args.includes(f),'fake media flag missing');
 const first=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');assert(first);cdp=new Cdp(first.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']}); // HTTPS blocked; resolver denies non-loopback names
 await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await desktop();
 cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text)});
 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';export * from './src/core/humanLearningAudio';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner({mode:'local-pbkdf2',id});m.setActiveProgressProfileId('default');
 let p=m.loadProgress('zh');const l=m.evaluateLessons(c,p,'ring-wave').nextActiveLesson;assert(l&&l.w.length>=2&&l.r===1&&l.t===1);
 for(const word of l.w){const a=c.atoms[word];assert(a?.a&&!a.audioReview&&!a.audioVerification&&!a.readingReview&&!m.isTtsPolicyLearningOnlyPath(a.a));assert((await fs.stat(path.join(root,a.a.split('?')[0].replace(/^\//,'')))).size>0)}
 const completed=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(completed.ok,true);p=completed.progress;assert.equal(p.xp,30);assert(l.w.every(w=>m.verifiedStudyAtoms(c,p).has(w)));assert.equal(m.storageKeyForLang('zh','default'),progressKey);
 fixtureLesson={id:l.id,words:l.w,xp:p.xp,scope:'synthetic canonical completion only'};
 const acct={id,email,name:'Synthetic Mic Learner',createdAt:'2026-01-01',saltHex:'synthetic',hashHex:'synthetic',progress:p,progressByLang:{zh:p}};
 const profileSeed={profileId:'default',name:'Synthetic Mic Learner',authMode:'account',email,lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:null};
 const seed='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("mic-fixture-seeded"))return;const x='+q({p,acct,profileSeed,progressKey,profileKey,email,VAULT,SESSION})+';localStorage.setItem("moc-thu-owner-schema-v2","legacy-quarantined");localStorage.setItem(x.VAULT,JSON.stringify({[x.email]:x.acct}));localStorage.setItem(x.SESSION,x.email);localStorage.setItem(x.progressKey,JSON.stringify(x.p));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));localStorage.setItem("mic-fixture-seeded","1")})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:seed+';'+instrument});
 await cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 const lessonSelector=sel('lesson-row-'+l.id),record=sel('btn-record-mic'),replay=sel('btn-replay-mic'),normal=sel('btn-audio-normal'),pod=sel('btn-podcast-toggle'),active=sel('podcast-active-word'),feedback=sel('mic-feedback');
 const snap=()=>cdp.eval('window.__micProof.snapshot()');
 const checkNoOverlap=async()=>{const x=await snap();assert.equal(x.externalSpeech,0);assert(x.active.length<=1,JSON.stringify(x.active));assert(!(x.active.length&&x.tracks.some(t=>t.delivered&&t.live)),'capture and audio overlap');for(const e of x.trace.filter(e=>e.kind==='audio-playing')){assert(e.active.length<=1,'native audio-playing overlap');assert.equal(e.liveDelivered.length,0,'native playback while delivered capture active');}return x};
 const fastClick=async s=>{const r=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+');if(!e||e.disabled)return null;e.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(h===e||e.contains(h))?{x,y}:null})()');assert(r,'fast hit missing '+s);for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1})};
 const fastWait=async(fn,label,ms=10000)=>{let t=Date.now();while(Date.now()-t<ms){let r=await fn();if(r)return r;await delay(24)}throw Error('Fast timeout: '+label)};
 const startCount=x=>x.trace.filter(e=>e.kind==='audio-playing'&&e.media==='catalog').length;
 const catalogActive=()=>fastWait(async()=>{const x=await snap();return x.active.some(a=>a.kind==='catalog')?x:false},'native catalog active');
 const recording=()=>wait(async()=>{const x=await snap();return x.tracks.some(t=>t.delivered&&t.live)&&await getAttr(record,'aria-pressed')==='true'&&x.active.length===0?x:false},'fake capture active');
 const stopRecord=async()=>{await click(record);await expectVisible(replay);const x=await checkNoOverlap();assert(!x.tracks.some(t=>t.live));const b=x.blobs.filter(b=>b.kind==='recorded'&&!b.revoked).at(-1);assert(b&&b.size>0,'nonempty native MediaRecorder Blob');return b};
 const openReady=async()=>{await click(lessonSelector);await expectVisible(sel('lesson-spread'));await expectVisible(sel('practice-ready'));await expectVisible(pod);await expectVisible(record);assert.equal(await getAttr(record,'disabled'),null);assert.equal(await getAttr(normal,'disabled'),null)};
 await openReady();progressBefore=await cdp.eval('localStorage.getItem('+q(progressKey)+')');assert.equal(JSON.parse(progressBefore).xp,30);
 // 1. Interrupt during native sample playback, wait beyond next-track gap.
 await click(pod);await catalogActive();await fastClick(record);await recording();assert(!(await exists(active)));const n1=startCount(await snap());await delay(1800);assert.equal(startCount(await checkNoOverlap()),n1,'delayed podcast restarted during fake recording');const b1=await stopRecord();checks.push('playing podcast interrupted by real fake-device record control; no delayed track; nonempty native recording');await shot('01-recorded');
 // 2. Interrupt *between* tracks (actual app caption), during a pending 900ms wait.
 await click(pod);await catalogActive();await fastWait(async()=>String(await getText(active)).includes('Nhẩm nghĩa...'),'actual intertrack waiting phase');await fastClick(record);await recording();assert(!(await exists(active)));const n2=startCount(await snap());await delay(1700);assert.equal(startCount(await checkNoOverlap()),n2,'intertrack delay survived cancellation');const b2=await stopRecord();assert.notEqual(b1.url,b2.url);assert((await snap()).blobs.find(b=>b.url===b1.url)?.revoked);checks.push('intertrack wait cancelled; no delayed sample; previous local Blob revoked');
 // 3. Native local replay interrupted by manual sample; original Blob remains reusable.
 await click(replay);await fastWait(async()=>{const x=await snap();return x.active.some(a=>a.kind==='recorded'&&a.src===b2.url)},'native local replay playing');await fastClick(normal);await catalogActive();let x=await checkNoOverlap();assert(!x.active.some(a=>a.kind==='recorded'));assert(x.trace.some(e=>e.kind==='audio-pause-call'&&e.src===b2.url));assert(!x.blobs.find(b=>b.url===b2.url)?.revoked);assert(await exists(replay));
 await click(replay);await fastWait(async()=>{const y=await snap();return y.active.some(a=>a.kind==='recorded'&&a.src===b2.url)},'same captured Blob replay still works');await checkNoOverlap();checks.push('manual sample stops local replay without destroying Blob; same recording replays and pauses sample');
 // 4. Cancel before fake permission resolves, quickly start a fresh capture;
 // then deliver old stream and prove app stops old without stopping new.
 await cdp.eval('window.__micProof.holdNext()');await click(record);await wait(()=>cdp.eval('window.__micProof.heldCount()===1'),'held native fake permission delivery');await click(record);await wait(async()=>await getAttr(record,'aria-pressed')==='false','cancel pre-permission');await click(record);const newer=await recording();const deliveredId=newer.tracks.filter(t=>t.delivered&&t.live).map(t=>t.id);assert.equal(deliveredId.length,1);
 await cdp.eval('window.__micProof.releaseOne()');await wait(async()=>{const y=await snap();return y.tracks.filter(t=>t.live).length===1&&y.tracks.find(t=>t.id===deliveredId[0])?.live},'late old stream released, new stays live');await delay(500);const b3=await stopRecord();assert.notEqual(b3.url,b2.url);checks.push('rapid restart: stale fake permission resolves late, old stream stopped, new recording intact');
 // 5. Unmount while awaiting permission, then resolve; no orphan tracks or blobs.
 await cdp.eval('window.__micProof.holdNext()');await click(record);await wait(()=>cdp.eval('window.__micProof.heldCount()===1'),'held fake permission before unmount');await click(sel('btn-back-toc'));await expectVisible(sel('toc-spread'));await cdp.eval('window.__micProof.releaseOne()');await wait(async()=>!(await snap()).tracks.some(t=>t.live),'unmount releases late stream');await delay(1000);x=await checkNoOverlap();assert.equal(x.active.length,0);assert(x.blobs.filter(b=>b.kind==='recorded').every(b=>b.revoked));assert(!(await exists(feedback)));checks.push('unmount during delayed permission releases late track and revokes recording');
 progressAfter=await cdp.eval('localStorage.getItem('+q(progressKey)+')');assert.deepEqual(JSON.parse(progressAfter),JSON.parse(progressBefore),'scored XP/progress changed from audio-only actions');assert.equal(JSON.parse(progressAfter).xp,30);checks.push('unchanged complete scoped persisted progress and XP, no provider fallback');
 finalSnapshot=await snap();assert.equal(checks.length,6);assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>/^https?:/.test(u)&&!u.startsWith(base)).filter(u=>!/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//.test(u)).length,0,'unexpected external network attempt');assert(!requests.some(u=>/\/api\//.test(u)));console.log('SYNTHETIC_MIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{finalSnapshot=await cdp.eval('window.__micProof?.snapshot()');await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,fixtureLesson,scope:'Actual dedicated Chromium CDP synthetic local account; native MediaRecorder captures browser fake device only; permission resolution delay injected; no real mic, no recognition/phoneme/physical iOS claim',allChecks:6,progressUnchanged:progressBefore!==null&&progressAfter!==null&&JSON.stringify(JSON.parse(progressBefore))===JSON.stringify(JSON.parse(progressAfter)),mediaTrace:finalSnapshot},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-mic-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
