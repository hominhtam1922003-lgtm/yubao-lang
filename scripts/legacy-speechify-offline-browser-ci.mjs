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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-vault-fixture-'));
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
const VAULT='moc-thu-auth-vault-v1',SESSION='moc-thu-auth-active-v1',email='synthetic-a@example.invalid',id='synthetic-A',accountPrefix='moc-thu-scope-v2:account:local-pbkdf2:synthetic-A:',guestPrefix=accountPrefix,progressKey=accountPrefix+'linhthu-worldtree-progress-v1',koKey=progressKey+':ko',profileKey=accountPrefix+'linhthu-book-profile-v1';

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
 const bundled=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/resumeStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/audioReviewPolicy';export * from './src/core/topicTargetRuntime';export * from './src/core/authClient';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const m=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
 const c=JSON.parse(await fs.readFile(path.join(root,'data/zh-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(c);
 const map=new Map();globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner({mode:'local-pbkdf2',id});m.setActiveProgressProfileId('default');
 let learned=m.loadProgress('zh');for(let i=0;i<5;i++){const l=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.ok(l);const r=m.completePersistedLesson(c,l,'ring-wave','default','zh');assert.equal(r.ok,true,r.reason);learned=r.progress;}
 assert.equal(learned.xp,150);assert.equal(learned.completedLessonIds.length,5);
 const lesson=m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson;assert.equal(lesson.id,'zh:r1:t1:u6');assert.deepEqual(lesson.w,['四','五','六']);
 const seed={...learned,bookmarkedAtoms:[learned.verifiedAtoms[0]],futureExtension:{keep:['opaque-fixture']}},foreign='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1',sentinel='untouched foreign owner';
 const markerKey=guestPrefix+'moc-thu-last-open-v1:default:zh',topicMarker=guestPrefix+'moc-thu-topic-target-v1:default:zh';
 const profileFor=(lessonId)=>({profileId:'default',name:'Synthetic Learner',authMode:'guest',lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:Boolean(lessonId),portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:lessonId});
 const kc=JSON.parse(await fs.readFile(path.join(root,'data/ko-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(kc);
 let ko=m.loadProgress('ko');for(let i=0;i<3;i++){const l=m.evaluateLessons(kc,ko,'ring-wave').nextActiveLesson;assert(l);const r=m.completePersistedLesson(kc,l,'ring-wave','default','ko');assert.equal(r.ok,true,r.reason);ko=r.progress;}
 assert.equal(ko.xp,90);assert.equal(ko.completedLessonIds.length,3);assert.equal(m.storageKeyForLang('zh','default'),progressKey);assert.equal(m.storageKeyForLang('ko','default'),koKey);
 const otherEmail='synthetic-b@example.invalid',other={id:'synthetic-B',email:otherEmail,name:'Synthetic B',marker:'preserve independent unrelated row'};
 const acct={id,email,name:'Synthetic Learner',createdAt:'2026-01-01',saltHex:'synthetic',hashHex:'synthetic',progress:seed,progressByLang:{zh:seed,ko}};
 const prior=JSON.stringify({[email]:acct,[otherEmail]:other});
 const setup=(lessonId)=>'(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("vault-fixture-seeded"))return;const x='+q({seed,ko,prior,profileSeed:{...profileFor(lessonId),authMode:'account',email},progressKey,koKey,profileKey,markerKey,lessonId,foreign,sentinel,email,VAULT,SESSION})+';localStorage.setItem("moc-thu-owner-schema-v2","legacy-quarantined");localStorage.setItem(x.VAULT,x.prior);localStorage.setItem(x.SESSION,x.email);localStorage.setItem(x.progressKey,JSON.stringify(x.seed));localStorage.setItem(x.koKey,JSON.stringify(x.ko));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));localStorage.setItem(x.markerKey,x.lessonId);localStorage.setItem(x.foreign,x.sentinel);localStorage.setItem("vault-fixture-seeded","1")})()';
 const raw=()=>cdp.eval('localStorage.getItem('+q(progressKey)+')');const snap=async()=>JSON.parse(await raw());const marker=()=>cdp.eval('localStorage.getItem('+q(topicMarker)+')');
 const vaultRaw=()=>cdp.eval('localStorage.getItem('+q(VAULT)+')');const koRaw=()=>cdp.eval('localStorage.getItem('+q(koKey)+')');const backup=async()=>JSON.parse(await vaultRaw())[email].progressByLang;
 const owner=async()=>{assert.equal(await cdp.eval('localStorage.getItem('+q(foreign)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(SESSION)+')'),email);assert.deepEqual(JSON.parse(await vaultRaw())[otherEmail],other);};
 const lessonId=()=>cdp.eval('document.querySelector("[data-testid=lesson-spread]")?.dataset.lessonId');const waitLesson=async id=>wait(async()=>await lessonId()===id,'actual lesson '+id,40000);
 const choice=async(prefix,label)=>{const testid=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll('+q('button[data-testid^="'+prefix+'"]')+')].find(e=>(e.querySelector(".bk-choice-content > span")??e.querySelector("span"))?.textContent.trim()==='+q(label)+');return b?.dataset.testid})()'),'visible answer '+label);await click(sel(testid));};
 const questions=p=>{const mastered=m.standardRecordedStudyAtoms(c,p,m.verifiedStudyAtoms(c,p));const q=m.buildZeroLeakQuiz(c,lesson,{ageGroup:'adult',confusionPairs:p.confusionPairs,masteredAtomIds:mastered});assert.equal(q.length,6);assert.ok(q.every(x=>!x.mandatoryTyping&&x.options?.some(o=>o.correct)));return q;};
 const prepareQuiz=async()=>{await waitLesson(lesson.id);for(const [i,id] of lesson.w.entries()){if(await exists(sel('btn-start-quiz'))){await click(sel('btn-start-quiz'));return;}await choice('lock-opt-',c.atoms[id].v.split(/[;,]/)[0].trim());if(i<lesson.w.length-1)await click(sel('btn-learn-next-word'));else await click(sel('btn-start-quiz'));}await expectVisible(sel('phase-quiz'));};
 const answerAll=async(p)=>{for(const x of questions(p)){await expectVisible(sel('phase-quiz'));assert.equal(await getAttr(sel('phase-quiz'),'data-quiz-kind'),x.kind);assert.equal(await cdp.eval('document.querySelectorAll("[data-correct]").length'),0);if(x.kind==='listen-to-hz')await click(sel('btn-quiz-listen-main'));await choice('quiz-opt-',x.options.find(o=>o.correct).label);await expectVisible(sel('quiz-feedback'));assert(await cdp.eval('document.querySelector("[data-testid=quiz-feedback]").classList.contains("is-ok")'));await click(sel('btn-quiz-next'));}};
 // Existing account: synthetic real durable lessons, no real account credentials or server.
 await a.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup(lesson.id)});await a.cdp.send('Page.navigate',{url:base});await waitLesson(lesson.id);
 const initial=await snap();assert.equal(initial.xp,150);assert.equal(JSON.parse(await koRaw()).xp,90);assert.equal(await vaultRaw(),prior);await owner();checks.push('existing isolated account opens real ZH lesson6 with ZH150 KO90 and exact two-book vault');
 const oldKo=await koRaw();
 const fault=async k=>cdp.eval('(()=>{const get=Storage.prototype.getItem;window.__vaultFaultCount=0;Storage.prototype.getItem=function(key){if(key==='+q(k)+'){window.__vaultFaultCount++;throw Error("synthetic isolated KO read")}return get.call(this,key)};window.__restoreVaultFault=()=>Storage.prototype.getItem=get})()');
 const warning=async()=>wait(async()=>/Chưa lưu được bản sao tài khoản/.test(await getText(sel('book-toast'))??''),'visible backup failure warning',10000);
 await prepareQuiz();await fault(koKey);await answerAll(initial);await expectVisible(sel('phase-done'));await warning();assert((await cdp.eval('window.__vaultFaultCount'))>0);await cdp.eval('window.__restoreVaultFault()');const complete=await snap();assert.equal(complete.xp,180);assert.deepEqual(complete.completedLessonIds,[...initial.completedLessonIds,lesson.id]);assert.equal(await vaultRaw(),prior);assert.equal(await koRaw(),oldKo);await owner();checks.push('six real quiz answers complete ZH180; KO-only backup read fault retains exact prior two-book vault and visible warning');
 await click(sel('btn-back-toc'));await expectVisible(sel('toc-spread'));await click(sel('btn-continue-learning'));await expectVisible(sel('btn-bookmark-word'));
 const toggle=async()=>{const prev=await getAttr(sel('btn-bookmark-word'),'aria-pressed');await click(sel('btn-bookmark-word'));await wait(async()=>await getAttr(sel('btn-bookmark-word'),'aria-pressed')!==prev,'real bookmark state changed');};
 await toggle();await wait(async()=>{const b=await backup();return b.zh.xp===180&&b.ko.xp===90},'recovered backup via real bookmark action');assert.deepEqual((await backup()).zh,await snap());assert.deepEqual((await backup()).ko,JSON.parse(oldKo));await owner();checks.push('recovered secondary write through actual bookmark saves both exact current books');
 let stable=await vaultRaw();await cdp.eval('localStorage.setItem('+q(koKey)+',"{broken")');await toggle();await warning();assert.equal(await vaultRaw(),stable);assert.equal(await koRaw(),'{broken');assert.equal((await snap()).xp,180);await owner();checks.push('malformed KO primary never replaces existing vault');
 await cdp.eval('localStorage.removeItem('+q(koKey)+')');await toggle();await delay(200);assert.equal(await vaultRaw(),stable);assert.equal(await koRaw(),null);assert.equal((await snap()).xp,180);await owner();checks.push('missing previously nonempty KO never erases recoverable backup');
 // Reload hydrates missing KO only, existing ZH remains authoritative. Then actual KO reset UI writes explicit zero.
 await cdp.eval('(()=>{const p=JSON.parse(localStorage.getItem('+q(profileKey)+'));localStorage.setItem('+q(profileKey)+',JSON.stringify({...p,lang:"ko",bookOpened:true,resumeOnReload:false,lastLessonId:null,activeRing:1}))})()');await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));assert.equal(JSON.parse(await koRaw()).xp,90);assert.equal((await snap()).xp,180);await owner();checks.push('real reload restores genuinely missing KO90 without overwriting ZH180');
 await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));
 const resetButton=await wait(()=>cdp.eval('(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Đặt lại tiến độ");if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'),'actual KO reset button');
 for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...resetButton,button:'left',clickCount:1});await click(sel('reset-select-book'));await click(sel('reset-confirm-book'));
 await wait(async()=>JSON.parse(await koRaw()).xp===0&&(await backup()).ko.xp===0,'explicit KO reset saved to primary and vault');assert.equal((await backup()).zh.xp,180);assert.deepEqual((await backup()).ko.completedLessonIds,[]);assert.deepEqual((await backup()).zh,await snap());await owner();checks.push('actual KO explicit reset zero accepted, ZH180 preserved');
 // Separate origin and genuine guest seed generated by the very same core, two lessons each.
 topicServer=http.createServer(server.listeners('request')[0]);await new Promise(ok=>topicServer.listen(0,'127.0.0.1',ok));const guestBase='http://127.0.0.1:'+topicServer.address().port+'/';
 m.setStorageOwner(null);m.setActiveProgressProfileId('default');const learn=(corpus,lang)=>{let p=m.loadProgress(lang);for(let i=0;i<2;i++){const l=m.evaluateLessons(corpus,p,'ring-wave').nextActiveLesson;assert(l);const r=m.completePersistedLesson(corpus,l,'ring-wave','default',lang);assert.equal(r.ok,true,r.reason);p=r.progress;}assert.equal(p.xp,60);return p;};
 const gz=learn(c,'zh'),gk=learn(kc,'ko'),gzk=m.storageKeyForLang('zh','default'),gkk=m.storageKeyForLang('ko','default'),gpk='moc-thu-scope-v2:isolated-guest:linhthu-book-profile-v1';
 const guestEmail='synthetic-guest@example.invalid',guestName='Synthetic Guest',guestPassword='SyntheticPass123!';
 const guestSetup='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("guest-vault-fixture"))return;const x='+q({gz,gk,gzk,gkk,gpk,profile:{...profileFor(null),bookOpened:false,resumeOnReload:false,authMode:'guest',name:'Guest',email:''}})+';localStorage.setItem("moc-thu-owner-schema-v2","guest-copied");localStorage.setItem(x.gzk,JSON.stringify(x.gz));localStorage.setItem(x.gkk,JSON.stringify(x.gk));localStorage.setItem(x.gpk,JSON.stringify(x.profile));localStorage.setItem("guest-vault-fixture","1")})()';
 const g=await newTab();await use(g);await g.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:guestSetup});await g.cdp.send('Page.navigate',{url:guestBase});await expectVisible(sel('library-intro'));await click(sel('shelf-book-zh'));await click(sel('btn-take-book'));await expectVisible(sel('book-cover'));await click(sel('tab-account'));await click(sel('subtab-register'));await fill(sel('input-name'),guestName);await fill(sel('input-email'),guestEmail);await fill(sel('input-password'),guestPassword);if(!await cdp.eval('document.querySelector("[data-testid=migrate-guest-progress]").checked'))await click(sel('migrate-guest-progress'));
 const gr=async()=>cdp.eval('({zh:localStorage.getItem('+q(gzk)+'),ko:localStorage.getItem('+q(gkk)+'),vault:localStorage.getItem('+q(VAULT)+'),session:localStorage.getItem('+q(SESSION)+')})');const gr0=await gr();assert.equal(JSON.parse(gr0.zh).xp,60);assert.equal(JSON.parse(gr0.ko).xp,60);assert.equal(gr0.vault,null);assert.equal(gr0.session,null);checks.push('isolated genuine guest selected explicit opt-in register, two books XP60 each, no account/session');
 await fault(gkk);await click(sel('btn-open-book'));await expectVisible(sel('cover-error'));assert.match(await getText(sel('cover-error')),/Không đọc được đầy đủ tiến độ/);assert((await cdp.eval('window.__vaultFaultCount'))>0);await cdp.eval('window.__restoreVaultFault()');assert.deepEqual(await gr(),gr0);checks.push('real opt-in signup failure retains exact guest progress with no account/session and visible form error');
 // Refill if form cleared any password; no credentials outside synthetic origin.
 await fill(sel('input-password'),guestPassword);await click(sel('btn-open-book'));await expectVisible(sel('toc-spread'));const final=await gr();assert.equal(final.session,guestEmail);const u=JSON.parse(final.vault)[guestEmail];assert.equal(u.progressByLang.zh.xp,60);assert.equal(u.progressByLang.ko.xp,60);assert.deepEqual(u.progressByLang.zh,JSON.parse(gr0.zh));assert.deepEqual(u.progressByLang.ko,JSON.parse(gr0.ko));assert.equal(final.zh,gr0.zh);assert.equal(final.ko,gr0.ko);checks.push('real recovery signup writes account/session only after complete exact guest capture, both books copied and guest unchanged');
 assert.equal(checks.length,10);assert.deepEqual(errors,[]);assert.equal(requests.filter(x=>x.includes('/api/auth/')).length,0);console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'local synthetic exact production preview, isolated local-account vault and guest migration, no real accounts'},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();topicServer?.close();freshServer?.close();await delay(250);
 if(path.basename(profile).startsWith('moc-vault-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
