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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-progress-mutation-fixture-'));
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

 // Build the same actual core against the exact candidate checkout. Generate a synthetic
 // 5-lesson progress fixture (not user history); the browser uses the built production app.
 const {build}=createRequire(path.join(process.cwd(),'package.json'))('esbuild');
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};m.initializeStorageOwner();m.setStorageOwner(null);m.setActiveProgressProfileId('default');
 let learned=m.loadProgress('zh');for(let i=0;i<5;i++){const next=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.ok(next);learned=m.completeLesson(learned,next,'zh',c);}
 const eligible=m.reviewEligibility(c,learned),target=[...eligible.known].find(x=>m.buildRepairChoices(c,learned,x).length===3);assert.ok(target);
 const bookmark=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson?.w.find(id=>!eligible.known.has(id)&&id!==target);assert.ok(bookmark);
 const seed={...learned,demotedAtoms:[target],bookmarkedAtoms:[],futureExtension:{proof:'keep-exact'}};
 assert.ok(m.reviewEligibility(c,seed).recoverable.has(target));assert.equal(m.buildRepairChoices(c,seed,target).length,3);
 const learner={profileId:'default',name:'Synthetic Learner',authMode:'guest',lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:null};
 const foreign='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1',sentinel='synthetic-unopened-owner-not-touched';
 const setup='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("progress-mutation-fixture-seeded"))return;const x='+q({seed,learner,progressKey,profileKey,foreign,sentinel})+';localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.progressKey,JSON.stringify(x.seed));localStorage.setItem(x.profileKey,JSON.stringify(x.learner));localStorage.setItem(x.foreign,x.sentinel);localStorage.setItem("progress-mutation-fixture-seeded","1")})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup});await cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 const raw=()=>cdp.eval('localStorage.getItem('+q(progressKey)+')');
 const snap=async()=>JSON.parse(await raw());
 const owner=async()=>{assert.equal(await cdp.eval('localStorage.getItem('+q(foreign)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(VAULT)+')'),null);assert.equal(await cdp.eval('localStorage.getItem('+q(SESSION)+')'),null);};
 const baseline=await snap();assert.equal(baseline.xp,learned.xp);assert.deepEqual(baseline.demotedAtoms,[target]);assert.deepEqual(baseline.bookmarkedAtoms,[]);assert.deepEqual(baseline.futureExtension,seed.futureExtension);await owner();
 const search=async()=>{await expectVisible(sel('toc-spread'));await fill(sel('search-input'),bookmark);await expectVisible(sel('panel-search'));};
 const mark=(saved=false)=>'button[aria-label='+q((saved?'Bỏ lưu ':'Lưu từ khó ')+bookmark)+']';
 const pressed=async(saved)=>{await expectVisible(mark(saved));assert.equal(await getAttr(mark(saved),'aria-pressed'),String(saved));};
 const reload=async()=>{await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));};
 const fault=async mode=>{await cdp.eval('(()=>{const original=Storage.prototype.setItem,key='+q(progressKey)+',mode='+q(mode)+';window.__faultHit=null;Storage.prototype.setItem=function(k,v){if(k===key&&window.__faultHit===null){window.__faultHit=mode;if(mode==="throw")throw new DOMException("synthetic quota","QuotaExceededError");if(mode==="noop")return;}return original.call(this,k,v)};window.__restoreFault=()=>{Storage.prototype.setItem=original}})()');};
 const fired=async mode=>{await wait(()=>cdp.eval('window.__faultHit==='+q(mode)),'fault '+mode);await expectVisible(sel('book-toast'));assert.match(await getText(sel('book-toast')),/Không lưu được thay đổi/);await cdp.eval('window.__restoreFault()');};
 await search();await pressed(false);
 for(const mode of ['throw','noop']){
  const before=await raw();await fault(mode);await click(mark(false));await fired(mode);assert.equal(await raw(),before);await pressed(false);await owner();
  await reload();assert.equal(await raw(),before);await search();await pressed(false);checks.push('bookmark add '+mode+': same bytes and UI, survives reload');
 }
 const beforeAdd=await snap();await click(mark(false));await pressed(true);assert.deepEqual(await snap(),{...beforeAdd,bookmarkedAtoms:[bookmark]});await reload();await search();await pressed(true);await owner();checks.push('bookmark normal add persists exactly one field through reload');
 for(const mode of ['throw','noop']){
  const before=await raw();await fault(mode);await click(mark(true));await fired(mode);assert.equal(await raw(),before);await pressed(true);await owner();await reload();assert.equal(await raw(),before);await search();await pressed(true);checks.push('bookmark remove '+mode+': same bytes and UI, survives reload');
 }
 const beforeRemove=await snap();await click(mark(true));await pressed(false);assert.deepEqual(await snap(),{...beforeRemove,bookmarkedAtoms:[]});await reload();await owner();assert.deepEqual(await snap(),baseline);checks.push('bookmark normal remove persists and all other fields exact');
 const repair=async()=>{await click(sel('toc-nav-review'));await expectVisible(sel('error-repair-room'));assert.equal(await getText('#root .bk-repair-prompt strong'),target);await expectVisible(sel('repair-opt-'+target));};
 await repair();
 for(const mode of ['throw','noop']){
  const before=await raw();await fault(mode);await click(sel('repair-opt-'+target));await fired(mode);assert.equal(await raw(),before);assert.equal(await exists(sel('btn-repair-next')),false);assert.equal(await getText('#root .bk-repair-prompt strong'),target);await owner();await reload();assert.equal(await raw(),before);await repair();checks.push('repair '+mode+': no fake success/advance, same target and bytes after reload');
 }
 const beforeRepair=await snap();await click(sel('repair-opt-'+target));await expectVisible(sel('btn-repair-next'));assert.deepEqual(await snap(),{...beforeRepair,demotedAtoms:[]});await click(sel('btn-repair-next'));await expectVisible(sel('error-repair-complete'));await owner();await reload();assert.deepEqual(await snap(),{...beforeRepair,demotedAtoms:[]});await click(sel('toc-nav-review'));await expectVisible(sel('error-repair-empty'));await owner();checks.push('repair normal restores only previous mastery, no XP or other fields; completes and reloads once');
 assert.equal(checks.length,9);assert.deepEqual(errors,[]);assert.equal(requests.filter(x=>x.startsWith(base)&&x.includes('/api/auth/')).length,0);
 console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'local synthetic exact production preview, durable bookmark and repair, no actual accounts or network traffic'},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-progress-mutation-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
