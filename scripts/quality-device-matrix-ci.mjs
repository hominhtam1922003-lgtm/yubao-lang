// Synthetic local-only production preview. Never connect to an existing browser or real account.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const dist=path.resolve(process.argv[2]??'dist'),out=path.resolve(process.argv[3]??'device-matrix-evidence'),chrome=process.argv[4]??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/google-chrome');
await fs.mkdir(out,{recursive:true});const root=await fs.realpath(dist);
// All 41 approved image bytes/dimensions are checked before launching Chrome.
// Exact manifest is the reviewed candidate's test fixture, not a network request.
const manifestPath=path.resolve(process.argv[5]??'tests/fixtures/antique-v2-assets.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
const artRaw=await fs.readFile(manifestPath);assert.equal(sha(artRaw),'d108108b585e7edd1934930ef475d0ae98991553628ac7385dc76880b02e6162');
const art=JSON.parse(artRaw);assert.equal(art.count,41);assert.equal(art.assets.length,41);assert.equal(art.totalBytes,7191868);
const webpDimensions=b=>{assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.equal(b.readUInt32LE(4)+8,b.length);for(let i=12;i+8<=b.length;){const kind=b.toString('ascii',i,i+4),size=b.readUInt32LE(i+4),v=i+8;assert(v+size<=b.length);if(kind==='VP8X'){assert(size>=10);return [1+b.readUIntLE(v+4,3),1+b.readUIntLE(v+7,3)];}if(kind==='VP8 '){assert(size>=10&&b[v+3]===0x9d&&b[v+4]===1&&b[v+5]===0x2a);return [b.readUInt16LE(v+6)&0x3fff,b.readUInt16LE(v+8)&0x3fff];}if(kind==='VP8L'){assert(size>=5&&b[v]===0x2f);const bits=b.readUInt32LE(v+1);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];}i=v+size+(size%2);}throw Error('no WebP dimensions');};
const imageDir=path.join(root,'images','antique-editions-v2'),artNames=new Set();let artBytes=0;
for(const a of art.assets){assert.match(a.path,/^public\/images\/antique-editions-v2\/[a-z0-9-]+\.webp$/);const name=path.basename(a.path);assert(!artNames.has(name));artNames.add(name);const b=await fs.readFile(path.join(imageDir,name));assert.equal(b.length,a.bytes,name);assert.equal(sha(b),a.sha256,name);assert.deepEqual(webpDimensions(b),[a.width,a.height],name);artBytes+=b.length;}
assert.equal(artBytes,art.totalBytes);assert.deepEqual((await fs.readdir(imageDir)).sort(),[...artNames].sort());assert.equal([...artNames].filter(n=>n.endsWith('-rear.webp')).length,8);
console.log('APPROVED_ART_41_PASS '+JSON.stringify({files:artNames.size,bytes:artBytes,manifestSHA:sha(artRaw)}));

const antiqueAssets=art.assets;
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(u.pathname),relative=pathname==='/'?'index.html':pathname.slice(1),f=await fs.realpath(path.resolve(root,relative));
 if(!f.startsWith(root+path.sep))throw Error('outside preview');const stat=await fs.stat(f);if(!stat.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});if(req.method==='HEAD')res.end();else fsSync.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'moc-device-fixture-'));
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
const closeGeo=async(label)=>{const result=await cdp.eval(`(()=>{const e=document.querySelector('[data-testid="btn-close-book"]'),rect=o=>{if(!o)return null;const r=o.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right}},desc=o=>{if(!o)return null;const c=getComputedStyle(o);return {tag:o.tagName,id:o.id,testid:o.dataset?.testid??null,cls:typeof o.className==='string'?o.className:null,text:(o.innerText??'').slice(0,120),rect:rect(o),scroll:[o.scrollLeft,o.scrollTop,o.scrollWidth,o.scrollHeight,o.clientWidth,o.clientHeight],style:{display:c.display,position:c.position,overflow:c.overflow,overflowX:c.overflowX,overflowY:c.overflowY,pointerEvents:c.pointerEvents,visibility:c.visibility,opacity:c.opacity,zIndex:c.zIndex,transform:c.transform}}};const b=rect(e),x=b?b.x+b.width/2:null,y=b?b.y+b.height/2:null,anc=[],hits=b?document.elementsFromPoint(x,y):[];for(let a=e;a&&anc.length<12;a=a.parentElement)anc.push(desc(a));return {at:performance.now(),url:location.href,w:innerWidth,h:innerHeight,scroll:[scrollX,scrollY],viewport:{x:visualViewport?.offsetLeft,y:visualViewport?.offsetTop,width:visualViewport?.width,height:visualViewport?.height,scale:visualViewport?.scale,pageTop:visualViewport?.pageTop},center:{x,y},target:desc(e),ancestors:anc,hit:desc(hits[0]),hits:hits.slice(0,10).map(desc),active:desc(document.activeElement),toc:!!document.querySelector('[data-testid="toc-spread"]'),profile:!!document.querySelector('[data-testid="panel-profile"]'),profileVisible:!!document.querySelector('[data-testid="panel-profile"]')?.getBoundingClientRect().width,chapters:desc(document.querySelector('[data-testid="toc-nav-chapters"]')),overlay:[...document.querySelectorAll('[role="dialog"],.bk-toast,.bk-mobile-pane-bar')].map(desc)}})()`);console.log('TOC_CLOSE_GEOMETRY '+JSON.stringify({profile:current?.name,label,...result}));return result};
const click=async(s,touch=false,beforeDispatch=null)=>{
 const isClose=s===sel('btn-close-book');if(isClose)await closeGeo('before scroll');
 await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
 if(isClose)await closeGeo('after scroll');
 let previous=null,stable=0;
 const rect=await wait(async()=>{const r=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h))?{x,y,disabled:e.disabled}:null})()');if(!r){stable=0;previous=null;return false;}stable=previous&&Math.abs(previous.x-r.x)<1&&Math.abs(previous.y-r.y)<1?stable+1:0;previous=r;return stable>=2?r:false;},'hit '+s,7000).catch(async e=>{if(isClose)await closeGeo('strict hit timeout');throw e});
 if(isClose)await closeGeo('strict hit accepted');
 assert(!rect.disabled,'target disabled '+s);
 if(beforeDispatch)await beforeDispatch(rect);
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
const defs=[
 {name:'laptop-1366x768',w:1366,h:768,kind:'desktop',book:'zh',entry:'card-double'},
 {name:'desktop-1920x1080',w:1920,h:1080,kind:'desktop',book:'en',entry:'hero-double',keyboard:true,settings:true},
 {name:'iphone-375x667',w:375,h:667,kind:'touch',book:'en-AU'},
 {name:'iphone-390x844',w:390,h:844,kind:'touch',book:'ja',rotate:true,settings:true},
 {name:'android-360x800',w:360,h:800,kind:'touch',book:'ko'},
 {name:'android-412x915',w:412,h:915,kind:'touch',book:'th'},
 {name:'ipad-768x1024',w:768,h:1024,kind:'touch',book:'de',rotate:true},
 {name:'ipad-1024x768',w:1024,h:768,kind:'touch',book:'fr'},
];
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];const shelf=sel('library-intro'),take=sel('btn-take-book'),hero=sel('hero-tome-btn'),flat=sel('fallback-tome-btn'),cover=sel('book-cover'),toc=sel('toc-spread'),lesson=sel('lesson-spread');
const runs=[],consoleErrors=[],externalAttempts=[];let current=null,contextId=null,targetId=null,globalAssertionsPassed=false;
const verifyViewport=async(d,w=d.w,h=d.h,check=true)=>{await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,screenWidth:w,screenHeight:h,deviceScaleFactor:1,mobile:d.kind==='touch',screenOrientation:{type:w>h?'landscapePrimary':'portraitPrimary',angle:w>h?90:0}});await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:d.kind==='touch',maxTouchPoints:d.kind==='touch'?5:1});if(!check)return;await wait(async()=>{const v=await cdp.eval('({w:innerWidth,h:innerHeight,t:navigator.maxTouchPoints})');return v.w===w&&v.h===h&&(d.kind!=='touch'||v.t>0)?v:false},'exact CSS viewport '+w+'x'+h)};
const visiblePanel=async(s,label)=>{await expectVisible(s);const r=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),b=e.getBoundingClientRect();return {left:b.left,right:b.right,width:b.width,height:b.height,client:e.clientWidth,scroll:e.scrollWidth,w:innerWidth,display:getComputedStyle(e).display}})()');assert(r.left>=-2&&r.right<=r.w+2,label+' clipped '+JSON.stringify(r));return r};
const fitsPage=async(label)=>{const v=await cdp.eval('({w:innerWidth,h:innerHeight,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,viewport:visualViewport?.width??innerWidth})');assert(v.doc<=v.w+1&&v.body<=v.w+1,label+' page horizontal overflow '+JSON.stringify(v));return v};
const measureControl=async(s,phase,{required=true}={})=>{
 if(!await visible(s)){assert(!required,'missing required control '+s);return;}
 const t=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),r=e.getBoundingClientRect();return {selector:'+q(s)+',name:e.getAttribute("aria-label")||e.textContent.trim()||e.title,role:e.getAttribute("role")||e.tagName.toLowerCase(),width:r.width,height:r.height,disabled:e.disabled||e.getAttribute("aria-disabled")==="true"}})()');assert(t.name,phase+' unnamed control '+s);assert(t.width>=24&&t.height>=24,phase+' control smaller than 24 CSS px '+JSON.stringify(t));current.controlMeasurements.push({phase,...t});if(current.kind==='touch'&&(t.width<44||t.height<44))current.touch44Advisories.push({phase,...t});return t;
};
const axName=async(s)=>{const doc=await cdp.send('DOM.getDocument');const node=await cdp.send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:s});assert(node.nodeId);const a=await cdp.send('Accessibility.getPartialAXTree',{nodeId:node.nodeId,fetchRelatives:false});const n=a.nodes.find(x=>!x.ignored&&String(x.name?.value??'').trim());assert(n,'missing actual AX name '+s);return {selector:s,name:n.name.value,role:n.role?.value}};
const imageReady=async(s,n=null)=>wait(async()=>{const rows=await cdp.eval('Array.from(document.querySelectorAll('+q(s)+')).map(e=>({src:e.currentSrc||e.src,w:e.naturalWidth,h:e.naturalHeight,complete:e.complete}))');return rows.length>0&&(n===null||rows.length===n)&&rows.every(x=>x.complete&&x.w>0&&x.h>0)?rows:false},'image decoded '+s);
const selected=lang=>cdp.eval('document.querySelector('+q(sel('shelf-book-'+lang))+')?.getAttribute("aria-pressed")==="true"&&document.querySelectorAll(".mt-shelf-card[aria-pressed=true]").length===1');
const artBase='/images/antique-editions-v2/',artId=l=>l==='en-AU'?'au':l;
const expectedArt=(lang,face)=>artBase+artId(lang)+'-'+face+'.webp';
const pathOnly=u=>new URL(u,base).pathname;
const assertArt=async(lang,face,selector)=>{const rows=await imageReady(selector,1);assert.equal(pathOnly(rows[0].src),expectedArt(lang,face),'fallback/wrong art '+lang+' '+face);const a=antiqueAssets.find(x=>x.path==='public'+expectedArt(lang,face));assert.equal(rows[0].w,a.width);assert.equal(rows[0].h,a.height);return rows[0];};
const antiqueControls=()=>cdp.eval(`(()=>{const h=document.querySelector('.mt-showcase');return {visibleStageButtons:[...h.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height).map(e=>({id:e.dataset.testid,aria:e.getAttribute('aria-label')})),legacyButtons:[...document.querySelectorAll('button')].filter(e=>!(h.contains(e)&&e.classList.contains('mt-tome')&&['hero-tome-btn','fallback-tome-btn'].includes(e.dataset.testid))).filter(e=>/Xoay sách sang|Đưa sách về góc nhìn ban đầu|Mặt trước|Mặt sau|gáy sách/i.test(e.getAttribute('aria-label')??'')).length,legacyLabelMatches:[...document.querySelectorAll('button')].filter(e=>/Xoay sách sang|Đưa sách về góc nhìn ban đầu|Mặt trước|Mặt sau|gáy sách/i.test(e.getAttribute('aria-label')??'')).map(e=>({id:e.dataset.testid,aria:e.getAttribute('aria-label'),isHero:h.contains(e)&&e.classList.contains('mt-tome')&&['hero-tome-btn','fallback-tome-btn'].includes(e.dataset.testid)})),background:getComputedStyle(h).backgroundImage,plinth:!!h.querySelector('.mt-antique-plinth'),frontTitle:document.querySelector('.mt-tome-front .mt-antique-title')?.textContent,selected:document.querySelector('.mt-shelf-card[aria-pressed=true]')?.dataset.testid}})()`);
const contrastCTA=()=>cdp.eval(`(()=>{const e=document.querySelector('.mt-primary');const s=getComputedStyle(e),parse=c=>c.match(/[\\d.]+/g).map(Number).slice(0,3),lum=c=>parse(c).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0),a=lum(s.color),b=lum(s.backgroundColor);return {foreground:s.color,background:s.backgroundColor,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}})()`);
const coldArt=async(reqStart)=>{const lang=(await cdp.eval('document.querySelector(".mt-shelf-card[aria-pressed=true]").dataset.testid')).replace('shelf-book-','');await Promise.all(['front','back','spine'].map(face=>assertArt(lang,face,'.mt-tome-'+face+' img')));for(const l of langs)await assertArt(l,'thumb',sel('shelf-book-'+l)+' img');await wait(()=>cdp.eval('performance.getEntriesByType("resource").some(e=>e.name.includes("/archive-background.webp"))'),'archive background resource');await delay(350);const observed=[...new Set(requests.slice(reqStart).filter(u=>u.includes(artBase)).map(pathOnly))].sort();const expected=[artBase+'archive-background.webp',...langs.map(l=>expectedArt(l,'thumb')),...['front','back','spine'].map(f=>expectedArt(lang,f))].sort();assert.deepEqual(observed,expected,'cold load must fetch selected art + 8 thumbs + background only');const visual=await antiqueControls();assert.equal(visual.visibleStageButtons.length,1);assert.equal(visual.visibleStageButtons[0].id,'hero-tome-btn');assert.match(visual.visibleStageButtons[0].aria,/^Xem bìa sách .+Home về mặt trước\. Chạm lại sách đang chọn để về mặt trước\. Nhấp đúp bằng chuột, dùng Enter hoặc Space, hoặc nút Mở sách để đọc\.$/);console.log('ANTIQUE_CONTROL_IDENTITY '+JSON.stringify({profile:current.name,visual}));assert.equal(visual.legacyButtons,0);assert(visual.background.includes('archive-background.webp')&&visual.plinth&&visual.frontTitle,'antique art structure/background missing');const contrast=await contrastCTA();assert(contrast.ratio>=4.5,'solid Open CTA contrast '+JSON.stringify(contrast));return {lang,observed,expected,visual,contrast};};
const selectBook=async(lang,d,keyboard=false)=>{const s=sel('shelf-book-'+lang);const title=await getText(s+' .mt-card-label strong');assert(title);if(keyboard)await key(s,'Enter','Enter',13);else await click(s,d.kind==='touch');await wait(()=>selected(lang),'selected '+lang);await wait(async()=>await getText('.mt-feature h2')===title,'correct featured title');await delay(360);assert(await visible(shelf),'single input opened book unexpectedly');assert(!(await exists(cover)));const faces=await imageReady('.mt-tome-front img,.mt-tome-back img,.mt-tome-spine img',3);assert(faces[0].src!==faces[1].src&&faces[0].src!==faces[2].src&&faces[1].src!==faces[2].src);const exact=await Promise.all(['front','back','spine'].map(f=>assertArt(lang,f,'.mt-tome-'+f+' img')));return {lang,title,faces,exact}};
const point=async(s)=>{await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');return wait(async()=>{const p=await cdp.eval('(()=>{const e=document.querySelector('+q(s)+'),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return h&&(h===e||e.contains(h))?{x,y,w:innerWidth,h:innerHeight}:null})()');return p||false},'hit point '+s)};
const dbl=async s=>{const p=await point(s);for(const count of [1,2])for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'left',clickCount:count});};
const dragOnce=async(d)=>{const p=await point(hero),dx=Math.min(105,p.w-p.x-10);assert(dx>=55,'insufficient drag space');if(d.kind==='touch'){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:0}]});for(const k of [0.3,0.6,1])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+dx*k,y:p.y,id:0}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});for(const k of [.3,.6,1])await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+dx*k,y:p.y,button:'left',buttons:1});await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+dx,y:p.y,button:'left',buttons:0,clickCount:1});}
 await delay(120);assert(await visible(shelf),'drag opened book');};
const rotation=()=>cdp.eval('(()=>{const e=document.querySelector(".mt-tome"),m=document.querySelector(".mt-tome-model"),s=getComputedStyle(m),mx=new DOMMatrixReadOnly(s.transform);return {yaw:parseFloat(e.style.getPropertyValue("--mt-yaw")),pitch:parseFloat(e.style.getPropertyValue("--mt-pitch")),m33:mx.m33,transform:s.transform,front:getComputedStyle(document.querySelector(".mt-tome-front")).backfaceVisibility,back:getComputedStyle(document.querySelector(".mt-tome-back")).backfaceVisibility}})()');
const editionStem=lang=>lang==='en-AU'?'au':lang;
const approvedURL=(lang,kind)=>new URL('images/antique-editions-v2/'+editionStem(lang)+'-'+kind+'.webp',base).href;
const rearRequests=from=>[...new Set(requests.slice(from).filter(u=>/\/images\/antique-editions-v2\/[a-z]+-rear\.webp(?:\?|$)/.test(u)))].sort();
const assertFaces=async(lang,backKind)=>{
 const entries=[['front','.mt-tome-front img'],['spine','.mt-tome-spine img'],[backKind,'.mt-tome-back img'],['thumb',sel('shelf-book-'+lang)+' img']];
 const result={};for(const [kind,selector] of entries){const [im]=await imageReady(selector,1);const expected=approvedURL(lang,kind);assert.equal(im.src,expected,lang+' '+kind+' exact URL');const a=art.assets.find(a=>path.basename(a.path)===path.basename(new URL(expected).pathname));assert(a);assert.deepEqual([im.w,im.h],[a.width,a.height],lang+' '+kind+' dimensions');result[kind]=im;}
 assert.notEqual(approvedURL(lang,'back'),approvedURL(lang,'rear'));
 return result;
};
const normYaw=y=>Math.abs(((y+180)%360+360)%360-180);
const checkRearBeforeTurn=async(d,from)=>{
 // No hidden prefetch on cold boot or any of the eight front-only selections.
 assert.deepEqual(rearRequests(from),[],'rear requested before turning '+d.name);
 const before=await assertFaces(d.book,'back');const b=await rotation();assert(normYaw(b.yaw)<45&&b.m33>0);
 // Deliberate actual CDP ArrowLeft moves -24 to -49: safe pre-edge staging.
 // Original native mouse/touch rotation/reset checks still run unchanged below.
 await key(hero,'ArrowLeft','ArrowLeft',37);
 const preEdge=await wait(async()=>{const r=await rotation();return normYaw(r.yaw)>=45&&normYaw(r.yaw)<90&&r.m33>0.05?r:false},'rear threshold while still front-facing');
 const turned=await assertFaces(d.book,'rear');const decoded=await rotation();assert(normYaw(decoded.yaw)>=45&&normYaw(decoded.yaw)<90&&decoded.m33>0.05,'rear failed to decode before back-facing');
 assert.deepEqual(rearRequests(from),[approvedURL(d.book,'rear')],'other language rear requested');
 for(const k of ['front','spine','thumb'])assert.deepEqual(turned[k],before[k]);
 await key(hero,'Home','Home',36);await wait(async()=>{const r=await rotation();return normYaw(r.yaw+24)<1&&r.m33>0?r:false},'rear latch front reset');
 const latched=await assertFaces(d.book,'rear');assert.deepEqual(latched,turned,'reset dropped/replaced selected rear or other faces');
 assert(await visible(shelf)&&!(await exists(cover)),'rear pre-edge or reset unexpectedly opened');
 return {before,preEdge,decoded,turned,latched,coldRearRequests:0,rearURL:approvedURL(d.book,'rear')};
};
const checkRearAfterNativeTurn=async(d,from)=>{
 const latched=await assertFaces(d.book,'rear');assert.deepEqual(rearRequests(from),[approvedURL(d.book,'rear')]);
 const alt=langs.find(x=>x!==d.book);await selectBook(alt,d);const alternate=await assertFaces(alt,'back');
 assert.deepEqual(rearRequests(from),[approvedURL(d.book,'rear')],'alternate rear fetched without turn');
 await selectBook(d.book,d);const restored=await assertFaces(d.book,'back');
 for(const k of ['front','spine','thumb'])assert.deepEqual(restored[k],latched[k]);
 assert.deepEqual(rearRequests(from),[approvedURL(d.book,'rear')],'return selection fetched unintended rear');
 return {nativeResetLatch:latched,alternate:{lang:alt,faces:alternate},reselected:restored};
};

// Real CDP primary + secondary touch events; secondary cancellation is a
// targeted synthetic DOM PointerEvent because CDP touchCancel cancels all
// contacts. Real standard releasePointerCapture generates lost capture.
const verifyPointerCancellation=async d=>{
 const p=await point(hero),initial=await rotation(),dx=Math.min(22,Math.max(12,(p.w-p.x-20)/4));
 await cdp.eval('(()=>{window.__pointerTrace=[];const h=document.querySelector(".mt-tome");for(const type of ["pointerdown","pointermove","pointercancel","pointerup","gotpointercapture","lostpointercapture"])h.addEventListener(type,e=>window.__pointerTrace.push({type,id:e.pointerId,primary:e.isPrimary,trusted:e.isTrusted,x:e.clientX,y:e.clientY}));return true})()');
 const a={id:0,x:p.x,y:p.y},b={id:1,x:p.x-18,y:p.y+12},send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await send('touchStart',[a]);await send('touchMove',[{...a,x:a.x+dx}]);
 const first=await wait(async()=>{const r=await rotation();return r.yaw>initial.yaw+5?r:false},'primary native touch rotated');
 let events=await cdp.eval('window.__pointerTrace');const primary=events.find(e=>e.type==='pointerdown'&&e.primary&&e.trusted);assert(primary,'native primary pointer not observed');assert(await cdp.eval('document.querySelector(".mt-tome").hasPointerCapture('+primary.id+')'),'primary capture not held');
 await send('touchStart',[{...a,x:a.x+dx},b]);events=await wait(async()=>{const e=await cdp.eval('window.__pointerTrace');return e.some(v=>v.type==='pointerdown'&&!v.primary&&v.trusted)?e:false},'actual native secondary pointer');
 const secondary=events.find(e=>e.type==='pointerdown'&&!e.primary&&e.trusted);assert(secondary.id!==primary.id);
 await send('touchMove',[{...a,x:a.x+dx},{...b,x:b.x+dx}]);await delay(100);let r=await rotation();assert(Math.abs(r.yaw-first.yaw)<1,'secondary native movement altered primary rotation '+JSON.stringify(r));
 // DOM synthetic cancellation of only the actual secondary ID; the primary
 // input continues natively. Do NOT claim this cancellation event was trusted.
 await cdp.eval('document.querySelector(".mt-tome").dispatchEvent(new PointerEvent("pointercancel",{bubbles:true,pointerId:'+secondary.id+',pointerType:"touch",isPrimary:false,clientX:'+String(b.x+dx)+',clientY:'+String(b.y)+'}))');
 await send('touchMove',[{...a,x:a.x+dx*2},{...b,x:b.x+dx}]);const held=await wait(async()=>{const x=await rotation();return x.yaw>first.yaw+5?x:false},'primary continues after secondary cancellation');
 assert(Math.abs(held.yaw-(initial.yaw+dx*2*.75))<2,'primary rotation overwritten '+JSON.stringify({held,initial,dx}));
 assert(await cdp.eval('document.querySelector(".mt-tome").hasPointerCapture('+primary.id+')'),'primary capture lost by secondary cancel');
 // Actual release; dispatch one native move to flush browser lost capture.
 await cdp.eval('document.querySelector(".mt-tome").releasePointerCapture('+primary.id+')');
 await send('touchMove',[{...a,x:a.x+dx*3},{...b,x:b.x+dx}]);
 const lost=await wait(async()=>{const e=await cdp.eval('window.__pointerTrace');return e.find(v=>v.type==='lostpointercapture'&&v.id===primary.id&&v.trusted)||false},'actual native lostpointercapture');
 // Targeted DOM move after genuine lost capture ensures handler is inert,
 // even if native move after release happens outside the rotated artwork.
 await cdp.eval('document.querySelector(".mt-tome").dispatchEvent(new PointerEvent("pointermove",{bubbles:true,pointerId:'+primary.id+',pointerType:"touch",isPrimary:true,clientX:'+String(a.x+dx*4)+',clientY:'+String(a.y)+'}))');
 await delay(80);r=await rotation();assert(Math.abs(r.yaw-held.yaw)<1,'rotation continued after capture lost');await send('touchEnd',[]);await delay(400);assert(await visible(shelf),'secondary/lost pointer opened book');
 const trace=await cdp.eval('window.__pointerTrace');assert(trace.some(e=>e.type==='pointercancel'&&e.id===secondary.id&&!e.trusted));
 // Fresh native touch drag must work after cancellation, not permanently lock.
 const oldYaw=r.yaw;await dragOnce(d);const fresh=await rotation();assert(fresh.yaw>oldYaw+20,'fresh primary drag did not recover');
 await resetAntique(d,'reset after cancellation');
 // Isolate shelf touch intent from compatibility click: DOM synthetic pointer
 // events only, no click. Primary tap still selects despite second contact.
 const original=await cdp.eval('document.querySelector(".mt-shelf-card[aria-pressed=true]").dataset.testid'),alternative=langs.find(l=>'shelf-book-'+l!==original);
 const ss=sel('shelf-book-'+alternative);await expectVisible(ss);
 await cdp.eval('(()=>{const e=document.querySelector('+q(ss)+');const ev=(type,id,primary,x)=>e.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:id,pointerType:"touch",isPrimary:primary,button:0,clientX:x,clientY:10}));ev("pointerdown",1001,true,10);ev("pointerdown",1002,false,12);ev("pointercancel",1002,false,12);ev("pointerup",1001,true,11);return true})()');
 await wait(()=>selected(alternative),'primary touch intent survives secondary cancel');assert(await visible(shelf));await selectBook(original.replace('shelf-book-',''),d);
 return {nativePrimary:true,nativeSecondary:true,nativeLostCapture:true,secondaryCancellation:'explicit synthetic DOM pointercancel',afterLossMove:'explicit synthetic DOM pointermove',shelfIntent:'explicit synthetic DOM pointer events, no compatibility click',first,held,afterLoss:r,lossEvent:lost,trace,fresh};
};
// Calibrate real browser default button keyboard activation, without an app
// or synthetic click. Only choose corrected CDP text when the old dispatcher
// demonstrably fails a native bare button. Each mode must produce one trusted
// detail=0 click. This is a transport diagnostic, not a product result.
const calibratedDispatch={};
const nativeDispatch=async(s,keyWord,code,vk,mode)=>{
 await expectVisible(s);await cdp.eval('document.querySelector('+q(s)+').focus()');
 assert(await cdp.eval('document.activeElement===document.querySelector('+q(s)+')'),'native key focus failed '+s);
 const args={key:keyWord,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk};
 if(mode==='text'){const text=code==='Enter'?'\r':code==='Space'?' ':'';assert(text);await cdp.send('Input.dispatchKeyEvent',{...args,type:'keyDown',text,unmodifiedText:text});}
 else await cdp.send('Input.dispatchKeyEvent',{...args,type:'keyDown'});
 await cdp.send('Input.dispatchKeyEvent',{...args,type:'keyUp'});
};
const calibration=async()=>{
 await cdp.eval('(()=>{const b=document.createElement("button");b.id="transport-calibration";b.type="button";b.textContent="Native bare button";document.body.appendChild(b);window.__nativeCal=[];for(const type of ["keydown","keypress","keyup","click"])b.addEventListener(type,e=>queueMicrotask(()=>window.__nativeCal.push({type,key:e.key??null,code:e.code??null,detail:e.detail,trusted:e.isTrusted,defaultPrevented:e.defaultPrevented})));return true})()');
 const rows=[];
 for(const [keyWord,code,vk] of [['Enter','Enter',13],[' ','Space',32]]){
  let passed=false;
  for(const mode of ['old','text']){
   await cdp.eval('window.__nativeCal=[]');await nativeDispatch('#transport-calibration',keyWord,code,vk,mode);await delay(180);
   const events=await cdp.eval('window.__nativeCal'),clicks=events.filter(x=>x.type==='click');const success=clicks.length===1&&clicks[0].detail===0&&clicks[0].trusted===true;
   rows.push({code,mode,success,events});console.log('NATIVE_KEY_CALIBRATION '+JSON.stringify(rows.at(-1)));
   if(success){calibratedDispatch[code]=mode;passed=true;break;}
  }
  assert(passed,'native bare button did not generate trusted click for '+code);
 }
 await cdp.eval('document.getElementById("transport-calibration").remove()');return rows;
};
const nativeHeroKey=async(d,lang,keyWord,code,vk,which=hero)=>{
 const title=(await selectBook(lang,d,true)).title;
 await cdp.eval('(()=>{window.__heroNativeClick=[];window.__heroInputTrace=[];const e=document.querySelector('+q(which)+');for(const type of ["keydown","keypress","keyup","click"])e.addEventListener(type,x=>{if(type==="click")window.__heroNativeClick.push({detail:x.detail,trusted:x.isTrusted});queueMicrotask(()=>window.__heroInputTrace.push({type,key:x.key??null,code:x.code??null,detail:x.detail,trusted:x.isTrusted,defaultPrevented:x.defaultPrevented,active:document.activeElement?.dataset?.testid??null,disabled:e.disabled,opening:document.querySelector(".mt-library")?.classList.contains("is-opening")}))},true);return true})()');
 const mode=calibratedDispatch[code];assert(mode,'missing native dispatcher calibration');
 await nativeDispatch(which,keyWord,code,vk,mode);await delay(100);
 const trace=await cdp.eval('({events:window.__heroInputTrace,clicks:window.__heroNativeClick,active:document.activeElement?.dataset?.testid??null,heroDisabled:document.querySelector(".mt-tome")?.disabled??null,selected:document.querySelector(".mt-shelf-card[aria-pressed=true]")?.dataset?.testid??null,opening:document.querySelector(".mt-library")?.classList.contains("is-opening")??null,cover:!!document.querySelector("[data-testid=book-cover]")})');
 console.log('NATIVE_HERO_KEY_TRACE '+JSON.stringify({lang,code,mode,...trace}));
 assert.deepEqual(trace.clicks,[{detail:0,trusted:true}],'native calibrated hero activation missing '+JSON.stringify(trace));
 try{await expectVisible(cover);}catch(e){const after=await cdp.eval('({events:window.__heroInputTrace,clicks:window.__heroNativeClick,shelf:!!document.querySelector("[data-testid=library-intro]"),cover:!!document.querySelector("[data-testid=book-cover]"),opening:document.querySelector(".mt-library")?.classList.contains("is-opening")??null,disabled:document.querySelector(".mt-tome")?.disabled??null})');console.error('NATIVE_HERO_ROUTE_FAIL '+JSON.stringify({lang,code,mode,...after}));throw e;}
 const actual=await getText('.bk-exlibris-vol');assert.equal(actual,title,'native key opened wrong book');
 const evidence=await cdp.eval('window.__heroNativeClick');assert.equal(evidence.length,1,'native hero key opened multiple times');assert.deepEqual(evidence,[{detail:0,trusted:true}]);await click(sel('btn-back-shelf'),d.kind==='touch');await expectVisible(shelf);return {lang,key:code,mode,click:evidence,openedTitle:actual,trace};
};
// Direct model input and selected-shelf reset replace the removed face controls.
const resetAntique=async(d,label='front reset')=>{
 const before=await rotation(),expected=Math.round((before.yaw+24)/360)*360-24,active=await cdp.eval('document.querySelector(".mt-shelf-card[aria-pressed=true]").dataset.testid');
 if(d.kind==='touch'){
   const s=sel(active);await cdp.eval(`(()=>{window.__resetTouch=[];const e=document.querySelector(${q(s)});for(const type of ['pointerdown','pointerup','touchstart','touchend','click'])e.addEventListener(type,x=>window.__resetTouch.push({type,trusted:x.isTrusted,pointerType:x.pointerType??null,primary:x.isPrimary??null,detail:x.detail??null}),true);return true})()`);
   await click(s,true);const events=await cdp.eval('window.__resetTouch');assert(events.some(x=>x.type==='pointerdown'&&x.trusted&&x.pointerType==='touch'&&x.primary));assert(events.some(x=>x.type==='pointerup'&&x.trusted&&x.pointerType==='touch'&&x.primary));console.log('ANTIQUE_RESET_TOUCH '+JSON.stringify({profile:d.name,active,before,expected,events}));
 }else{
   await key(hero,'Home','Home',36);
 }
 const after=await wait(async()=>{const r=await rotation();return r.m33>0&&Math.abs(r.yaw-expected)<1&&Math.abs(r.pitch-5)<1?r:false},label);
 assert(await visible(shelf)&&await selected(active.replace('shelf-book-','')),'reset changed route/selection');return {before,after,expected,active};
};
const mobileNoOpen=async(d)=>{
 const lang=(await cdp.eval('document.querySelector(".mt-shelf-card[aria-pressed=true]").dataset.testid')).replace('shelf-book-',''),results=[];
 for(const s of [sel('shelf-book-'+lang),hero]){
  await cdp.eval(`(()=>{window.__compatTouch=[];const e=document.querySelector(${q(s)});for(const type of ['pointerdown','pointerup','touchstart','touchend','click','dblclick'])e.addEventListener(type,x=>window.__compatTouch.push({type,trusted:x.isTrusted,pointerType:x.pointerType??null,detail:x.detail??null}),true);return true})()`);
  await click(s,true);assert(await visible(shelf));
  // Explicit synthetic legacy compatibility event, not called a trusted touch.
  await cdp.eval(`document.querySelector(${q(s)}).dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,detail:2,button:0}))`);
  await delay(390);const events=await cdp.eval('window.__compatTouch');assert(events.some(x=>x.type==='pointerup'&&x.trusted&&x.pointerType==='touch'));assert(events.some(x=>x.type==='dblclick'&&!x.trusted&&x.detail===2));assert(await visible(shelf)&&await selected(lang)&&!(await exists(cover)),'touch compatibility double opened book');results.push({selector:s,events});
 }return results;
};
const verifyRotation=async d=>{await expectVisible(hero);const before=await rotation();assert(before.m33>0,'initial face not front');await shot(d.name+'-front');const yaw=before.yaw;for(let i=0;i<3;i++)await dragOnce(d);await delay(300);const back=await rotation();assert(back.yaw>yaw+100&&back.m33<-.05&&back.front==='hidden'&&back.back==='hidden','back not rotated '+JSON.stringify(back));current.rearArtwork.backFacing=await assertFaces(d.book,'rear');await shot(d.name+'-back');const reset=await resetAntique(d);return {before,back,reset,nativePointer:d.kind==='touch'?'CDP touch':'CDP mouse'};};
const assertNoDuplicate=async()=>{const dup=await cdp.eval('(()=>{const ids=[...document.querySelectorAll("[data-testid]")].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height).map(e=>e.dataset.testid);return [...new Set(ids.filter((x,i)=>ids.indexOf(x)!==i))]})()');assert.deepEqual(dup,[],'duplicate visible test controls');};
const hingeClosed=async()=>{const r=await cdp.eval('(()=>{const h=document.querySelector(".bk-tome-cover"),f=document.querySelector(".bk-tome-cover-front"),b=document.querySelector(".bk-tome-cover-inside");if(!h||!f||!b)return {missing:true};const hs=getComputedStyle(h),fs=getComputedStyle(f),bs=getComputedStyle(b);return {preserve:hs.transformStyle,overflow:hs.overflow,frontBackface:fs.backfaceVisibility,insideBackface:bs.backfaceVisibility,frontM33:new DOMMatrixReadOnly(fs.transform==="none"?undefined:fs.transform).m33,insideM33:new DOMMatrixReadOnly(bs.transform==="none"?undefined:bs.transform).m33,frontImages:f.querySelectorAll("img").length,insideImages:b.querySelectorAll("img").length,insideHidden:b.getAttribute("aria-hidden"),insideBackground:bs.backgroundImage}})()');assert(!r.missing,'known pre-patch mirror hinge defect: distinct front/inside missing');assert(r.preserve==='preserve-3d'&&r.overflow==='visible'&&r.frontBackface==='hidden'&&r.insideBackface==='hidden'&&r.frontM33>0.9&&r.insideM33<-.9&&r.frontImages===1&&r.insideImages===0&&r.insideHidden==='true'&&r.insideBackground.includes('gradient'),JSON.stringify(r));return r};
const beginHingeTrace=()=>cdp.eval('(()=>{window.__hingeTrace=[];window.__hingeTraceDone=false;const t=performance.now();function frame(){const e=document.querySelector(".bk-tome-cover");if(e){const s=getComputedStyle(e),m=new DOMMatrixReadOnly(s.transform==="none"?undefined:s.transform);window.__hingeTrace.push({ms:performance.now()-t,opening:e.classList.contains("is-opening"),m33:m.m33,transform:s.transform,preserve:s.transformStyle,overflow:s.overflow});}if((!e&&window.__hingeTrace.length)||performance.now()-t>1800){window.__hingeTraceDone=true;return;}requestAnimationFrame(frame);}requestAnimationFrame(frame);return true})()');
const navigateGuest=async(d)=>{
 await expectVisible(cover);await visiblePanel('.is-cover-desk','cover');await fitsPage('cover');await measureControl(sel('btn-back-shelf'),'cover');await measureControl(sel('btn-open-book'),'cover');
 current.coverAX=await axName(cover);current.openedArt=await assertArt(d.book,'front','.bk-tome-cover-front img');current.secondHingeClosed=await hingeClosed();await shot(d.name+'-second-cover');if(await visible(sel('tab-trial'))&&await getAttr(sel('tab-trial'),'aria-selected')!=='true')await click(sel('tab-trial'),d.kind==='touch');
 await beginHingeTrace();await click(sel('btn-open-book'),d.kind==='touch');
 await wait(async()=>await visible(toc)||await visible(lesson),'guest enters local learning');
 current.secondHingeTrace=await cdp.eval('window.__hingeTrace');assert(current.secondHingeTrace.some(x=>x.opening&&x.m33<-.01&&x.preserve==='preserve-3d'&&x.overflow==='visible'),'no actual back-facing opening frame '+JSON.stringify(current.secondHingeTrace));current.checks.push('second BookCover native CSS opening crosses back-facing angle with distinct neutral inside');
 if(await visible(toc)){await fitsPage('toc');await measureControl(sel('btn-continue-learning'),'toc');await click(sel('btn-continue-learning'),d.kind==='touch')}
 await expectVisible(lesson);await fitsPage('lesson');await visiblePanel(lesson,'lesson');current.lessonId=await getAttr(lesson,'data-lesson-id');assert(current.lessonId);
 await measureControl(sel('btn-back-toc'),'lesson');await measureControl(sel('btn-audio-normal'),'lesson',{required:false});
 if(await visible(sel('mobile-tab-practice'))){await measureControl(sel('mobile-tab-study'),'lesson-mobile');await measureControl(sel('mobile-tab-practice'),'lesson-mobile');await click(sel('mobile-tab-practice'),true);await wait(async()=>await getAttr(sel('mobile-tab-practice'),'aria-selected')==='true','practice pane active');await fitsPage('practice');await expectVisible(sel('phase-learn'));await click(sel('mobile-tab-study'),true);await wait(async()=>await getAttr(sel('mobile-tab-study'),'aria-selected')==='true','study pane active');current.mobilePane=true;}
 if(d.rotate){await verifyViewport(d,d.h,d.w);await fitsPage('lesson landscape');assert.equal(await getAttr(lesson,'data-lesson-id'),current.lessonId);await verifyViewport(d);await fitsPage('lesson original orientation');assert.equal(await getAttr(lesson,'data-lesson-id'),current.lessonId);current.lessonOrientationPreserved=true;}
 await assertNoDuplicate();await shot(d.name+'-lesson');
 await click(sel('btn-back-toc'),d.kind==='touch');await expectVisible(toc);await fitsPage('toc return');await measureControl(sel('btn-close-book'),'toc');await visiblePanel(toc,'toc');
 if(d.settings&&await visible(sel('btn-edit-profile-quick'))){await click(sel('btn-edit-profile-quick'),d.kind==='touch');await expectVisible(sel('panel-profile'));if(await visible(sel('profile-section-settings'))){await measureControl(sel('profile-section-settings'),'settings');await click(sel('profile-section-settings'),d.kind==='touch');await fitsPage('settings');assert(!/đổi sách nhanh|chuyển sách nhanh/i.test(String(await getText(sel('panel-profile')))));await assertNoDuplicate();current.settingsNoQuickSwitch=true;}await click(sel('toc-nav-chapters'),d.kind==='touch');if(d.kind==='touch'&&d.w<=900){const settled=await wait(()=>cdp.eval(`new Promise(resolve=>{const samples=[];function frame(){const nav=document.querySelector('[data-testid="toc-nav-chapters"]'),page=document.querySelector('[data-testid="toc-spread"] .bk-page-right'),r=page?.getBoundingClientRect(),scroll=document.scrollingElement;const row={at:performance.now(),active:nav?.classList.contains('is-active')??false,focus:document.activeElement===page,top:r?.top??null,y:scrollY,max:scroll?Math.max(0,scroll.scrollHeight-innerHeight):null};samples.push(row);if(samples.length<4){requestAnimationFrame(frame);return;}const final=samples.at(-1);const stable=samples.every(x=>x.active&&x.focus&&Math.abs(x.y-final.y)<1&&Math.abs(x.top-final.top)<1);const arrived=Math.abs(final.top)<4||Math.abs(final.y-final.max)<2;resolve(stable&&arrived?samples:false)}requestAnimationFrame(frame)})`),'actual Chapters mobile right-page focus and settled scroll');console.log('TOC_CHAPTERS_SCROLL_SETTLED '+JSON.stringify({profile:d.name,samples:settled}));}}
 await click(sel('btn-close-book'),d.kind==='touch');await expectVisible(shelf);await fitsPage('return shelf');console.log('TOC_CLOSE_ROUTE_PASS '+JSON.stringify({profile:d.name,shelf:await visible(shelf),cover:await visible(cover),toc:await visible(toc)}));
};
try{
 const dev=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/),'dedicated Chrome');
 const endpoint='http://127.0.0.1:'+Number(dev[0]),ver=await(await fetch(endpoint+'/json/version')).json();browser=new Cdp(ver.webSocketDebuggerUrl);
 for(const d of defs){
  current={...d,checks:[],coverSelection:[],controlMeasurements:[],touch44Advisories:[],axNames:[]};runs.push(current);console.log('PROFILE_START '+d.name);
  contextId=(await browser.send('Target.createBrowserContext',{disposeOnDetach:false})).browserContextId;targetId=(await browser.send('Target.createTarget',{url:'about:blank',browserContextId:contextId})).targetId;
  const row=await wait(async()=>(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.id===targetId),'fresh synthetic context');
  cdp=new Cdp(row.webSocketDebuggerUrl);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('DOM.enable');await cdp.send('Accessibility.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
  cdp.ws.addEventListener('message',e=>{const v=JSON.parse(e.data);if(v.method==='Runtime.exceptionThrown')errors.push({device:d.name,text:v.params.exceptionDetails.text});if(v.method==='Runtime.consoleAPICalled'&&v.params.type==='error')consoleErrors.push({device:d.name,text:v.params.args.map(x=>x.value??x.description).join(' ')});if(v.method==='Network.requestWillBeSent'){requests.push(v.params.request.url);if(/^https?:/.test(v.params.request.url)&&!v.params.request.url.startsWith(base))externalAttempts.push({device:d.name,url:v.params.request.url})}});
  await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await verifyViewport(d,d.w,d.h,false);
  if(d.keyboard)current.nativeKeyCalibration=await calibration();
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:'if(location.hostname==="127.0.0.1"&&window.speechSynthesis)speechSynthesis.speak=function(){throw Error("fixture forbids voice providers")};'});
  const reqStart=requests.length,rearRequestStart=reqStart;await cdp.send('Page.navigate',{url:base});await expectVisible(shelf);await verifyViewport(d);await expectVisible(hero);await fitsPage('home '+d.name);
  const images=await imageReady('.mt-shelf-card img',8);assert.equal(new Set(images.map(x=>x.src)).size,8);assert.equal(await cdp.eval('document.querySelectorAll(".mt-shelf-card").length'),8);current.checks.push('8 unique cover images decoded');current.coldArtwork=await coldArt(reqStart);current.checks.push('41 exact artifact asset hashes; cold selected full art,8 thumbnails and archive only; no face controls');await shot(d.name+'-home');
  for(const id of ['btn-toggle-portal3d','btn-toggle-ambiance','btn-toggle-foley','btn-take-book'])await measureControl(sel(id),'home');
  if(await getAttr(sel('btn-toggle-foley'),'aria-pressed')==='true')await click(sel('btn-toggle-foley'),d.kind==='touch');
  for(const lang of langs){await measureControl(sel('shelf-book-'+lang),'collection');current.coverSelection.push(await selectBook(lang,d));}
  current.checks.push('8 single selections update correct front/back/spine without opening');
  if(!(await selected(d.book)))await selectBook(d.book,d);
  current.rearArtwork=await checkRearBeforeTurn(d,rearRequestStart);current.checks.push('selected rear only requested and decoded at pre-edge; exact faces, reset latch and cold no-rear');
  current.axNames.push(await axName(hero),await axName(take),await axName(sel('shelf-book-'+d.book)));
  current.rotation=await verifyRotation(d);current.checks.push('real pointer drag rotates from front to back and resets without opening');current.rearArtwork.afterNative=await checkRearAfterNativeTurn(d,rearRequestStart);current.checks.push('native rotation retains exact rear; alternate and reselected front reset rear latch');if(d.kind==='touch'){current.pointerCancellation=await verifyPointerCancellation(d);current.mobileCompatibility=await mobileNoOpen(d);current.checks.push('real single touch plus legacy synthetic dblclick cannot open shelf card or hero');current.checks.push('native multi-touch primary survives secondary movement/synthetic cancel, native lost capture clears drag and fresh input works');}
  if(d.rotate){await verifyViewport(d,d.h,d.w);await fitsPage('home rotated');assert(await selected(d.book));await verifyViewport(d);await fitsPage('home restored orientation');assert(await selected(d.book));current.homeOrientationPreserved=true;current.checks.push('same-context orientation preserves selected book');}
  await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await expectVisible(flat);assert.equal(await cdp.eval('getComputedStyle(document.querySelector(".mt-tome-model")).transform'),'none');assert.equal((await antiqueControls()).legacyButtons,0);await fitsPage('reduced-motion');await shot(d.name+'-reduced');await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await expectVisible(hero);current.checks.push('reduced motion switches real flat fallback and restores 3D');
  if(d.entry==='card-double'){await dbl(sel('shelf-book-'+d.book));}else if(d.entry==='hero-double'){const before=await point(hero);for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,x:before.x,y:before.y,button:'left',clickCount:1});await delay(400);assert(await visible(shelf),'single hero click opened');await dbl(hero);}else await click(take,true);
  await navigateGuest(d);current.checks.push('actual open, guest lesson, TOC, return to shelf');
  if(d.keyboard){await selectBook('zh',d,true);const kr=await rotation();await key(hero,'ArrowRight','ArrowRight',39);await wait(async()=>Math.abs((await rotation()).yaw-kr.yaw-25)<1,'keyboard right 25');await key(hero,'ArrowLeft','ArrowLeft',37);await wait(async()=>Math.abs((await rotation()).yaw-kr.yaw)<1,'keyboard left 25');await key(hero,'ArrowUp','ArrowUp',38);await wait(async()=>Math.abs((await rotation()).pitch-kr.pitch+5)<1,'keyboard pitch');await resetAntique(d,'keyboard Home resets yaw and pitch');await key(take,'Enter','Enter',13);await expectVisible(cover);await click(sel('btn-back-shelf'));await expectVisible(shelf);current.checks.push('keyboard selects, rotates and explicit Open works');current.heroNativeKeys=[await nativeHeroKey(d,'fr','Enter','Enter',13),await nativeHeroKey(d,'ko',' ','Space',32)];current.checks.push('native hero Enter and Space produce one trusted detail=0 click each and open exact selected book');}
  await assertNoDuplicate();await fitsPage('final shelf');current.checks.push('no page horizontal overflow or duplicate visible test controls');
  assert.deepEqual(rearRequests(rearRequestStart),[approvedURL(d.book,'rear')],'unexpected language rear fetch in device profile');current.done=true;console.log('REAR_ARTWORK_PASS '+JSON.stringify({profile:d.name,book:d.book,rear:current.rearArtwork,requests:rearRequests(rearRequestStart)}));console.log('PROFILE_PASS '+JSON.stringify({device:d.name,checks:current.checks.length,selected:current.coverSelection.length,controls:current.controlMeasurements.length,advisories44:current.touch44Advisories,minimumControlWidth:Math.min(...current.controlMeasurements.map(t=>t.width)),minimumControlHeight:Math.min(...current.controlMeasurements.map(t=>t.height)),lessonId:current.lessonId,heroNativeKeys:current.heroNativeKeys??[],nativePointerCancellation:Boolean(current.pointerCancellation)}));
  await browser.send('Target.closeTarget',{targetId});await browser.send('Target.disposeBrowserContext',{browserContextId:contextId});targetId=null;contextId=null;
 }
 assert.equal(runs.length,8);assert(runs.every(r=>r.done&&r.coverSelection.length===8));assert.equal(runs.reduce((n,r)=>n+r.coverSelection.length,0),64);assert.equal(new Set(runs.map(r=>r.rearArtwork.rearURL)).size,8);assert(runs.every(r=>r.rearArtwork.coldRearRequests===0&&r.rearArtwork.backFacing&&r.rearArtwork.afterNative));assert.equal(runs.filter(r=>r.kind==='touch'&&r.pointerCancellation?.nativePrimary&&r.pointerCancellation?.nativeSecondary&&r.pointerCancellation?.nativeLostCapture).length,6);assert.equal(runs.flatMap(r=>r.heroNativeKeys??[]).length,2);assert.equal(runs.flatMap(r=>r.nativeKeyCalibration??[]).filter(x=>x.success).length,2);
 assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert(!requests.some(u=>/\/api\/auth\//.test(u)));assert(externalAttempts.every(x=>/^https:\/\/(fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net)\//.test(x.url)),'unexpected external request attempt (blocked)');
 globalAssertionsPassed=true;
 console.log('SYNTHETIC_DEVICE_MATRIX_PASS '+JSON.stringify({deviceProfiles:8,coverSelections:64,checks:runs.reduce((n,r)=>n+r.checks.length,0),consoleErrors:0,physicalDevices:0}));
}catch(e){console.error('DEVICE_MATRIX_FAIL '+JSON.stringify({device:current?.name,checks:current?.checks,hinge:current?.secondHingeTrace,errors,consoleErrors}));if(cdp)try{await shot('failure-'+(current?.name??'startup'));await fs.writeFile(path.join(out,'failure-body.txt'),String(await cdp.eval('document.body.innerText')).slice(0,4000))}catch{};throw e;}
finally{
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({scope:'Actual isolated Chrome engine, CSS viewport and real CDP mouse/touch emulation only. No native iOS/Android devices, Safari, accounts, mic, or provider. External HTTPS blocked (fonts/CDN unavailable).',deviceProfiles:runs,checks:runs.reduce((n,r)=>n+r.checks.length,0),errors,consoleErrors,externalAttempts,allProfilesPassed:globalAssertionsPassed&&runs.length===8&&runs.every(r=>r.done)&&errors.length===0&&consoleErrors.length===0},null,2));
 try{if(targetId)await browser?.send('Target.closeTarget',{targetId});if(contextId)await browser?.send('Target.disposeBrowserContext',{browserContextId:contextId});await browser?.send('Browser.close')}catch{};child.kill();server.close();await delay(250);if(path.basename(profile).startsWith('moc-device-fixture-'))try{await fs.rm(profile,{recursive:true,force:true})}catch{}
}
