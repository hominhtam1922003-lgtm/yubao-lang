// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'cover-intent-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname),relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-cover-auth-fixture-'));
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
const synthetic={name:'Synthetic Learner',email:'fixture-cover@example.invalid',password:'SyntheticOnly123'};
const authSnapshot=()=>cdp.eval('JSON.stringify(Object.fromEntries('+q([VAULT,SESSION,progressKey,profileKey])+'.map(k=>[k,localStorage.getItem(k)])))');
const authSession=()=>cdp.eval('localStorage.getItem('+q(SESSION)+')');
const vault=()=>cdp.eval('localStorage.getItem('+q(VAULT)+')');
const openCover=async(touch=false)=>{await expectVisible(sel('library-intro'));await click(sel('btn-take-book'),touch);await expectVisible(sel('book-cover'));};
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated headless Chrome');const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 const page=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');assert(page);cdp=new Cdp(page.webSocketDebuggerUrl);
 await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await desktop();
 cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Runtime.exceptionThrown')errors.push(v.params.exceptionDetails.text);if(v.method==='Network.requestWillBeSent')requests.push(v.params.request.url)});
 // Valid synthetic older guest progress from the exact public corpus; not real user data or a claimed real completion.
 const corpus=JSON.parse(await fs.readFile(path.join(root,'data','zh-world-compiled.json'),'utf8')),lesson=corpus.lessons[0];assert(lesson?.w?.length);
 const seed={verifiedAtoms:lesson.w,completedLessonIds:[lesson.id],provisionalAtoms:[],demotedAtoms:[],bookmarkedAtoms:[],reassessedSenseKeys:[],topicRecallProofs:[],blitzRings:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},confusionPairs:{},xp:30,activeDates:[],todayDate:'2026-12-27',todayLessons:0,todayCompletedIds:[]};
 const learner={profileId:'default',name:synthetic.name,authMode:'trial',lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:false,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:null};
 const setup='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("cover-fixture-seeded"))return;const x='+q({seed,learner,progressKey,profileKey})+';localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.progressKey,JSON.stringify(x.seed));localStorage.setItem(x.profileKey,JSON.stringify(x.learner));localStorage.setItem("cover-fixture-seeded","1")})()';
 await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup});await cdp.send('Page.navigate',{url:base});await openCover();
 assert.match(await getText(sel('btn-open-book')),/tiếp tục học/i);await click(sel('tab-account'));await expectVisible(sel('input-name'));
 assert.match(await getText(sel('btn-open-book')),/Tạo tài khoản & Mở sách/);assert.equal(await getAttr(sel('book-cover'),'aria-label'),'Đi tới biểu mẫu tạo tài khoản');assert.equal(await exists(sel('registration-terms')),false);
 checks.push('old guest progress does not mislabel explicit registration intent');
 await fill(sel('input-name'),synthetic.name);await fill(sel('input-email'),synthetic.email);await fill(sel('input-password'),synthetic.password);
 const before=await authSnapshot();assert.equal(await vault(),null);assert.equal(await authSession(),null);
 await click(sel('book-cover'));await focus('input-name');assert.equal(await authSnapshot(),before);
 await key(sel('book-cover'),'Enter','Enter',13);await focus('input-name');assert.equal(await authSnapshot(),before);
 await key(sel('book-cover'),' ','Space',32);await focus('input-name');assert.equal(await authSnapshot(),before);
 checks.push('actual desktop pointer and keyboard Enter/Space artwork focus the form without account writes');
 await mobile();await fits();await click(sel('book-cover'),true);await focus('input-name');assert.equal(await authSnapshot(),before);await shot('mobile-register-intent');
 checks.push('actual mobile-emulated touch artwork focuses the name field without registering');
 await desktop();await click(sel('btn-open-book'));await expectVisible(sel('toc-spread'));await wait(async()=>await authSession()===synthetic.email,'explicit local registration');
 const account=JSON.parse(await vault());assert.ok(account[synthetic.email]?.id);assert.equal(account[synthetic.email].termsAcceptance,undefined);assert.equal(await cdp.eval('JSON.parse(localStorage.getItem('+q(progressKey)+')).xp'),30);
 checks.push('only explicit submit creates synthetic local account; seeded guest progress stays separate');
 await click(sel('btn-close-book'));await openCover();await expectVisible(sel('cover-signed-in'));assert(!await exists(sel('tab-trial')));assert(!await exists(sel('tab-account')));assert.match(await getText(sel('cover-signed-in')),/đăng xuất trong Hồ sơ & Cài đặt/);const rowBefore=await vault();
 await key(sel('book-cover'),'Enter','Enter',13);await expectVisible(sel('toc-spread'));assert.equal(await authSession(),synthetic.email);assert.equal(await vault(),rowBefore);
 checks.push('signed-in cover has no fake guest selector; artwork continues same account, no extra registration');
 await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));await click(sel('btn-logout-account'));
 await wait(async()=>await authSession()===null,'explicit logout');await wait(async()=>await visible(sel('library-intro'))||await visible(sel('book-cover'))||await visible(sel('toc-spread')),'guest returns after logout');
 if(await visible(sel('toc-spread'))){await click(sel('btn-close-book'));await expectVisible(sel('library-intro'));}
 if(await visible(sel('library-intro')))await openCover();
 await expectVisible(sel('tab-trial'));assert(await exists(sel('tab-account')));await click(sel('tab-account'));await click(sel('subtab-login'));await fill(sel('input-email'),synthetic.email);await fill(sel('input-password'),synthetic.password);
 assert.match(await getText(sel('btn-open-book')),/Đăng nhập & Mở sách/);assert.equal(await getAttr(sel('book-cover'),'aria-label'),'Đi tới biểu mẫu đăng nhập');const beforeLogin=await authSnapshot();
 await mobile();await click(sel('book-cover'),true);await focus('input-email');assert.equal(await authSnapshot(),beforeLogin);
 await desktop();await key(sel('book-cover'),'Enter','Enter',13);await focus('input-email');assert.equal(await authSnapshot(),beforeLogin);
 await click(sel('btn-open-book'));await expectVisible(sel('toc-spread'));await wait(async()=>await authSession()===synthetic.email,'explicit login');
 assert.equal(await vault(),rowBefore);checks.push('actual explicit logout returns guest; login art focuses email, only CTA reopens existing local account');
 assert.deepEqual(errors,[]);assert.equal(requests.filter(x=>x.startsWith(base)&&x.includes('/api/auth/')).length,0,'unexpected server auth');assert.equal(checks.length,6);
 console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'local synthetic production preview, desktop+emulated touch/keyboard; no real accounts or network auth'},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-cover-auth-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
