// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'backup-scope-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname),relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-backup-fixture-'));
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
 // Genuine canonical snapshots built using exact corpus and existing scoped completion.
 const learn=(corpus,lang,count)=>{const result=[];let p=m.loadProgress(lang);for(let i=0;i<count;i++){const l=m.evaluateLessons(corpus,p,'ring-wave').nextActiveLesson;assert(l);const r=m.completePersistedLesson(corpus,l,'ring-wave','default',lang);assert.equal(r.ok,true,r.reason);p=r.progress;assert.equal(p.xp,30*(i+1));result.push(p);}return result};
 const [p30,p60,p90]=learn(c,'zh',3);
 const kc=JSON.parse(await fs.readFile(path.join(root,'data/ko-world-compiled.json'),'utf8'));m.registerCorpusAudioReview(kc);
 const [ko30,ko60]=learn(kc,'ko',2);
 assert.equal(m.storageKeyForLang('zh','default'),progressKey);assert.equal(m.storageKeyForLang('ko','default'),koKey);
 const word=p60.verifiedAtoms[0];assert(word);
 const fsrs={due:'2028-01-01T00:00:00.000Z',stability:1,difficulty:5,elapsed_days:0,scheduled_days:1,reps:1,lapses:0,state:1,learning_steps:0,last_review:'2026-12-26T00:00:00.000Z'};
 const p60extras={...p60,fsrsCardsByAtom:{...p60.fsrsCardsByAtom,[word]:{...fsrs,email:'synthetic-fsrs@example.invalid',age:99,settings:{private:true}}}};
 const otherEmail='synthetic-b@example.invalid',other={id:'synthetic-B',email:otherEmail,name:'Other synthetic',marker:'preserve'};
 const acct={id,email,name:'Synthetic Learner',createdAt:'2026-01-01',saltHex:'synthetic',hashHex:'synthetic',progress:p30,progressByLang:{zh:p30,ko:ko60}};
 const prior=JSON.stringify({[email]:acct,[otherEmail]:other});
 const profileSeed={profileId:'default',name:'Synthetic Learner',authMode:'account',email,lang:'zh',ageGroup:'adult',lockMode:'ring-wave',activeRing:1,bookOpened:true,resumeOnReload:false,portal3dEnabled:false,foleyEnabled:false,audioRate:.7,deskAmbiance:'evening',paperTone:'warm',lastLessonId:null};
 const foreign='moc-thu-scope-v2:account:local:synthetic-unopened-owner:linhthu-worldtree-progress-v1',sentinel='unchanged owner';
 const setup='(()=>{if(location.hostname!=="127.0.0.1"||localStorage.getItem("backup-fixture-seeded"))return;const x='+q({p30,ko60,prior,profileSeed,progressKey,koKey,profileKey,foreign,sentinel,email,VAULT,SESSION})+';localStorage.setItem("moc-thu-owner-schema-v2","legacy-quarantined");localStorage.setItem(x.VAULT,x.prior);localStorage.setItem(x.SESSION,x.email);localStorage.setItem(x.progressKey,JSON.stringify(x.p30));localStorage.setItem(x.koKey,JSON.stringify(x.ko60));localStorage.setItem(x.profileKey,JSON.stringify(x.profileSeed));localStorage.setItem(x.foreign,x.sentinel);localStorage.setItem("backup-fixture-seeded","1")})()';
 await a.cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:setup});
 await a.cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 const summary=()=>getText(sel('progress-summary'));
 const expectXP=x=>wait(async()=>new RegExp('(?:^|\\D)'+x+' XP$').test(await summary()??''),'visible XP'+x);
 const raw=()=>cdp.eval('localStorage.getItem('+q(progressKey)+')');
 const koRaw=()=>cdp.eval('localStorage.getItem('+q(koKey)+')');
 const verifyOther=async()=>{assert.equal(await koRaw(),JSON.stringify(ko60));assert.equal(await cdp.eval('localStorage.getItem('+q(foreign)+')'),sentinel);assert.equal(await cdp.eval('localStorage.getItem('+q(SESSION)+')'),email);assert.deepEqual(JSON.parse(await cdp.eval('localStorage.getItem('+q(VAULT)+')'))[otherEmail],other);};
 await expectXP(30);await verifyOther();
 const settings=async()=>{await click(sel('toc-nav-profile'));await click(sel('profile-section-settings'));await expectVisible(sel('btn-export-data'));assert(await exists('#backup-import-file'))};
 await settings();
 checks.push('actual signed-in synthetic profile opens at genuine XP30; KO60 and other account unchanged');
 // Real second Chrome tab writes a precomputed genuine completion snapshot as a
 // deterministic concurrent-tab fixture, without clicking learning in this tab.
 // First tab remains genuinely stale, checked before export.
 const b=await newTab();await use(b);await b.cdp.send('Page.navigate',{url:base});await expectVisible(sel('toc-spread'));
 await b.cdp.eval('localStorage.setItem('+q(progressKey)+','+q(JSON.stringify(p60extras))+')');
 await use(a);await expectXP(30);assert.equal(JSON.parse(await raw()).xp,60);
 const downloads=path.join(out,'downloads');await fs.mkdir(downloads,{recursive:true});
 await browser.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads,eventsEnabled:true});
 const files=async()=> (await fs.readdir(downloads)).sort();
 const jsonFiles=async()=> (await files()).filter(x=>x.endsWith('.json'));
 await click(sel('btn-export-data'));
 const downloaded=await wait(async()=>{const f=await jsonFiles();return f.length===1&&!(await files()).some(x=>x.endsWith('.crdownload'))?f[0]:false},'actual Chrome download');
 const exported=JSON.parse(await fs.readFile(path.join(downloads,downloaded),'utf8'));
 assert.equal(exported.schemaVersion,2);assert.equal(exported.scope,'single-language');assert.equal(exported.lang,'zh');
 assert.deepEqual(Object.keys(exported.profile).sort(),['lang','name','profileId']);assert.equal(exported.profile.profileId,'default');
 assert.equal(exported.progress.xp,60);assert.deepEqual(exported.progress.completedLessonIds,p60.completedLessonIds);
 assert.deepEqual(exported.progress.fsrsCardsByAtom[word],fsrs);assert.ok(!JSON.stringify(exported).includes('synthetic-fsrs@example.invalid'));assert.ok(!JSON.stringify(exported).includes(email));
 assert.equal(await raw(),JSON.stringify(p60extras));await verifyOther();checks.push('real JSON download uses newer durable XP60 not visible stale XP30, minimal profile and FSRS schema, no primary write');
 // Actual file input and actual native confirmation dialog, not synthetic handler invocation.
 const imports=path.join(out,'inputs');await fs.mkdir(imports,{recursive:true});
 const makeFile=async(label,p)=>{const f=path.join(imports,label+'.json');await fs.writeFile(f,JSON.stringify({schemaVersion:2,scope:'single-language',lang:'zh',profile:{profileId:'default',name:'Synthetic Learner',lang:'zh'},progress:p}));return f;};
 const importViaInput=async(f,accept=true)=>{await expectVisible(sel('btn-export-data'));const doc=await cdp.send('DOM.getDocument');const node=await cdp.send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#backup-import-file'});assert(node.nodeId,'real file input missing');
  let dialog=null,dialogError=null,handled=false;
  const onMessage=e=>{const v=JSON.parse(e.data);if(v.method==='Page.javascriptDialogOpening'){dialog=v.params;void cdp.send('Page.handleJavaScriptDialog',{accept}).then(()=>{handled=true}).catch(e=>{dialogError=e.message})}};
  cdp.ws.addEventListener('message',onMessage);try{await cdp.send('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[f]});await wait(()=>{if(dialogError)throw Error(dialogError);return handled&&dialog},'native import confirmation');assert.match(dialog.message,/Khôi phục JSON vào hồ sơ/);assert.match(dialog.message,/Thay thế tiến độ/);}finally{cdp.ws.removeEventListener('message',onMessage)}
 };
 const newer=await makeFile('actual-import-90',p90),older=await makeFile('actual-import-30',p30);
 const notice=()=>getText(sel('book-toast'));
 // Fault only AFTER both required post-write verification reads. No replacement
 // read is allowed for UI; actual local account vault secondary capture may warn.
 await cdp.eval('(()=>{const origGet=Storage.prototype.getItem,origSet=Storage.prototype.setItem,k='+q(progressKey)+';let armed=false,reads=0,failures=0;Storage.prototype.setItem=function(key,v){const r=origSet.call(this,key,v);if(key===k){armed=true;reads=0}return r};Storage.prototype.getItem=function(key){if(key===k&&armed&&++reads>2){failures++;throw Error("synthetic later primary read fault")}return origGet.call(this,key)};window.__backupFault={stats:()=>({armed,reads,failures}),raw:()=>origGet.call(localStorage,k),restore:()=>{Storage.prototype.getItem=origGet;Storage.prototype.setItem=origSet}}})()');
 await importViaInput(newer);await expectXP(90);
 await wait(()=>cdp.eval('window.__backupFault.stats().failures>0'),'real post-commit read fault was exercised');
 const faultStats=await cdp.eval('window.__backupFault.stats()');assert(faultStats.armed&&faultStats.reads>=3&&faultStats.failures>=1);
 assert.equal(JSON.parse(await cdp.eval('window.__backupFault.raw()')).xp,90);
 await cdp.eval('window.__backupFault.restore()');assert.deepEqual(JSON.parse(await raw()).completedLessonIds,p90.completedLessonIds);await verifyOther();
 checks.push('actual import file confirms and persists XP90; continued post-commit read fault exercised but visible XP90 stays exact');
 // No-op and quota happen only for active-book write. Outcome must be failure,
 // exact bytes retained, visible XP90 unchanged, no unrelated updates.
 for(const mode of ['noop','quota']){
  const before=await raw(),vaultBefore=await cdp.eval('localStorage.getItem('+q(VAULT)+')');
  await cdp.eval('(()=>{const orig=Storage.prototype.setItem,k='+q(progressKey)+',mode='+q(mode)+';let hits=0;Storage.prototype.setItem=function(key,v){if(key===k){hits++;if(mode==="quota")throw new DOMException("synthetic quota","QuotaExceededError");return}return orig.call(this,key,v)};window.__backupWrite={hits:()=>hits,restore:()=>Storage.prototype.setItem=orig}})()');
  await importViaInput(older);await wait(async()=>/Không thể khôi phục tệp/.test(await notice()??''),'visible failed restore '+mode);
  assert((await cdp.eval('window.__backupWrite.hits()'))>0);await cdp.eval('window.__backupWrite.restore()');assert.equal(await raw(),before);await expectXP(90);assert.equal(await cdp.eval('localStorage.getItem('+q(VAULT)+')'),vaultBefore);await verifyOther();
  checks.push('actual '+mode+' import failure reports failure; exact primary and vault unchanged, UI XP90, unrelated KO unchanged');
 }
 // Prove cancellation with the same native input/confirmation.
 const cancelBefore=await raw();await importViaInput(older,false);await wait(async()=>/Đã hủy khôi phục/.test(await notice()??''),'visible canceled restore');assert.equal(await raw(),cancelBefore);await expectXP(90);checks.push('native cancel leaves current progress and visible XP90 untouched');
 // Restore normal storage before independently checking shelf/reload. Existing
 // shelf navigation deliberately refreshes normal summaries, not claimed as
 // resilient during an ongoing unreadable localStorage fault.
 await click(sel('btn-close-book'));await expectVisible(sel('library-intro'));
 const eval90=m.evaluateLessons(c,p90,'ring-wave');const num=Object.values(eval90.tierDone).reduce((s,n)=>s+n,0);assert.equal(num,3);
 const shelfLabel=await getAttr(sel('shelf-book-zh'),'aria-label');assert(shelfLabel.includes(eval90.dueCount?eval90.dueCount+' thẻ ôn':num+' bài đã xác thực'),shelfLabel);
 await click(sel('shelf-book-zh'));await click(sel('btn-take-book'));await expectVisible(sel('book-cover'));await click(sel('btn-open-book'));await expectVisible(sel('toc-spread'));await expectXP(90);
 await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));await expectXP(90);await verifyOther();checks.push('after fault recovery actual shelf shows correct derived study count and reopen/reload visible XP90');
 // Isolated XP0 but meaningful review/provisional evidence: use same owner
 // with valid present explicit synthetic state; reload derives genuine UI
 // snapshot, then remove raw via second tab to simulate erase.
 const zero={...m.decodeProgressSnapshot({}),provisionalAtoms:[word],fsrsDueByAtom:{[word]:fsrs.due},fsrsCardsByAtom:{[word]:fsrs},activeDates:['2026-12-26']};
 await cdp.eval('localStorage.setItem('+q(progressKey)+','+q(JSON.stringify(zero))+')');await cdp.send('Page.reload');await expectVisible(sel('toc-spread'));await expectXP(0);assert.deepEqual(JSON.parse(await raw()).provisionalAtoms,[word]);
 await settings();await use(b);await b.cdp.eval('localStorage.removeItem('+q(progressKey)+')');await use(a);assert.equal(await raw(),null);await expectXP(0);
 const noDownloads=await files();await click(sel('btn-export-data'));await wait(async()=>/Không thể xác minh tiến độ/.test(await notice()??''),'missing raw warning with stale review-only progress');await delay(500);assert.deepEqual(await files(),noDownloads);assert.equal(await raw(),null);await verifyOther();checks.push('actual missing raw with visible XP0 and earlier stored review/provisional evidence blocks download and does not recreate data');
 assert.equal(checks.length,8);assert.deepEqual(errors,[]);assert.equal(requests.filter(x=>x.includes('/api/auth/')).length,0);
 const nonlocal=requests.filter(x=>/^https?:/.test(x)&&!x.startsWith(base));assert(nonlocal.every(x=>x.startsWith('https://'))); // HTTPS blocked by CDP; no navigation outside local origin
 console.log('SYNTHETIC_BROWSER_PASS '+JSON.stringify(checks));
}catch(e){if(cdp)try{await shot('failure');await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{}throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({checks,errors,scope:'actual isolated local browser; synthetic account only, canonical fixture snapshots, native file download/input and dialogs',allChecks:8},null,2));
 try{await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);
 if(path.basename(profile).startsWith('moc-backup-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
