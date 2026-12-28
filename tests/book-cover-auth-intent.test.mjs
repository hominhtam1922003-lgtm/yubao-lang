import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import {renderToStaticMarkup} from 'react-dom/server';
// Exercise the actual BookCover JSX and handlers with isolated synthetic hooks,
// explicit fake auth responses and no storage/network. Real browser touch/Tab order
// still requires an independent preview; this is not a physical-device test.
const bundle=await build({stdin:{contents:"export * from './src/book/BookCover';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',loader:{'.css':'empty'},plugins:[{name:'cover-synthetic-events',setup(b){
 b.onResolve({filter:/^react$/},a=>a.importer.endsWith('/BookCover.tsx')||a.importer.endsWith('\\BookCover.tsx')?{path:'cover-hooks',namespace:'cover-test'}:null);
 b.onLoad({filter:/^cover-hooks$/,namespace:'cover-test'},()=>({loader:'js',contents:`
 export function useState(init){const h=globalThis.__coverHarness,i=h.si++;if(!(i in h.state))h.state[i]=typeof init==='function'?init():init;return [h.state[i],v=>h.state[i]=typeof v==='function'?v(h.state[i]):v];}
 export function useRef(init){const h=globalThis.__coverHarness,i=h.ri++;if(!h.refs[i])h.refs[i]={current:{focus:()=>h.focus.push(i)}};return h.refs[i];}
 `}));
 b.onResolve({filter:/^\.\.\/core\/authClient$/},a=>a.importer.endsWith('/BookCover.tsx')||a.importer.endsWith('\\BookCover.tsx')?{path:'cover-auth',namespace:'cover-test'}:null);
 b.onLoad({filter:/^cover-auth$/,namespace:'cover-test'},()=>({loader:'js',contents:`
 export const accountRegistrationAvailable=()=>globalThis.__coverHarness.registrationEnabled;
 export const REGISTRATION_UNAVAILABLE='Tạm dừng tạo tài khoản mới';
 export const describeAuthStorage=()=>({title:'Local synthetic',detail:'Test only',passwordNote:'Synthetic password note'});
 const call=async(kind,params)=>{const h=globalThis.__coverHarness;h.authCalls.push({kind,params});return {ok:true,session:{user:{id:'synthetic-user',name:'Synthetic',email:'test@example.invalid'},mode:'local-pbkdf2'}};};
 export const registerAccount=p=>call('register',p);export const loginAccount=p=>call('login',p);
 `}));
 }}]});
const {BookCover}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
function nodes(root){
 const out=[];const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return;}if(x&&typeof x==='object'&&x.props){out.push(x);visit(x.props.children);}};visit(root);return out;
}
const label=x=>Array.isArray(x)?x.map(label).join(''):typeof x==='string'?x:x?.props?label(x.props.children):'';
const get=(tree,id)=>nodes(tree).find(e=>e.props['data-testid']===id);
const signed={user:{id:'synthetic-registered-user',name:'Existing account',email:'existing@example.invalid'},mode:'local-pbkdf2'};
const guest={user:null,mode:'local-pbkdf2'};
function fixture(completedCount=12){
 const h={registrationEnabled:true,state:[],refs:[],si:0,ri:0,focus:[],authCalls:[],updates:[],opened:0,authSuccess:[],prevented:0};
 const props={corpus:{audit:{closedTotal:100},themes:[]},profile:{profileId:'default',lang:'zh',authMode:'trial',name:'Synthetic Learner',email:'test@example.invalid',ageGroup:'adult',audioRate:.7,deskAmbiance:'evening'},authSession:guest,completedCount,verifiedAtomsCount:15,xp:100,isOpening:false,onUpdateProfile:p=>h.updates.push(p),onAuthSuccess:s=>h.authSuccess.push(s),onToggleAmbiance:()=>{},onBackToShelf:()=>{},onOpenBook:()=>h.opened++};
 const render=()=>{globalThis.__coverHarness=h;h.si=h.ri=0;return BookCover(props);};
 const key=k=>({key:k,preventDefault:()=>h.prevented++});
 return {h,props,render,key,submit:async t=>nodes(t).find(e=>e.type==='form').props.onSubmit({preventDefault:()=>h.prevented++})};
}
test('real CTA and aria-label describe selected registration/login even with old progress; guest continuation remains unchanged',()=>{
 const f=fixture();let t=f.render();assert.equal(label(get(t,'btn-open-book')),'Lật mở sách tiếp tục học');
 get(t,'tab-account').props.onClick();t=f.render();assert.equal(label(get(t,'btn-open-book')),'Đăng nhập & Mở sách');get(t,'subtab-register').props.onClick();t=f.render();assert.equal(label(get(t,'btn-open-book')),'Tạo tài khoản & Mở sách');assert.equal(get(t,'book-cover').props['aria-label'],'Đi tới biểu mẫu tạo tài khoản');
 const html=renderToStaticMarkup(t);assert.match(html,/type="submit"[^>]*data-testid="btn-open-book"|data-testid="btn-open-book"[^>]*type="submit"/);assert.match(html,/Tạo tài khoản &amp; Mở sách/);
 get(t,'subtab-login').props.onClick();t=f.render();assert.equal(label(get(t,'btn-open-book')),'Đăng nhập & Mở sách');assert.equal(get(t,'book-cover').props['aria-label'],'Đi tới biểu mẫu đăng nhập');
 assert.equal(f.h.authCalls.length,0);assert.equal(f.h.updates.length,0);
});
test('artwork click, simulated touch click, Enter and Space only focus actual register/login field, even when inputs are completed',async()=>{
 const f=fixture();let t=f.render();get(t,'tab-account').props.onClick();t=f.render();get(t,'subtab-register').props.onClick();t=f.render();
 for(const [id,value] of [['input-name','Synthetic Learner'],['input-email','test@example.invalid'],['input-password','FakePassword123']]){get(t,id).props.onChange({target:{value}});t=f.render();}
 let art=get(t,'book-cover');assert.equal(art.props.role,'button');assert.equal(art.props.tabIndex,0);
 art.props.onClick({pointerType:'mouse'});art.props.onClick({pointerType:'touch'});art.props.onKeyDown(f.key('Enter'));art.props.onKeyDown(f.key(' '));
 assert.deepEqual(f.h.focus,[0,0,0,0]);assert.equal(f.h.prevented,2);assert.equal(f.h.authCalls.length,0);assert.equal(f.h.updates.length,0);assert.equal(f.h.opened,0);
 // Explicit form submit remains the only tested registration action.
 await f.submit(t);assert.equal(f.h.authCalls.length,1);assert.equal(f.h.authCalls[0].kind,'register');assert.equal(f.h.authSuccess.length,1);
 t=f.render();get(t,'subtab-login').props.onClick();t=f.render();setPassword(t);
 function setPassword(current){get(current,'input-password').props.onChange({target:{value:'FakePassword123'}});};
 t=f.render();art=get(t,'book-cover');
 art.props.onClick({pointerType:'touch'});art.props.onKeyDown(f.key('Enter'));art.props.onKeyDown(f.key(' '));
 assert.deepEqual(f.h.focus.slice(-3),[1,1,1]);assert.equal(f.h.authCalls.length,1);
 await f.submit(t);assert.equal(f.h.authCalls.length,2);assert.equal(f.h.authCalls[1].kind,'login');
});
test('signed-in account no misleading guest tab even with stale trial state; artwork continues account without auth or owner change',()=>{
 const f=fixture();let t=f.render();
 assert.ok(get(t,'tab-trial'));assert.ok(get(t,'tab-account'));
 // Keep old rendered trial state, then simulate the supplied session changing.
 f.props.authSession=signed;t=f.render();
 assert.equal(get(t,'tab-trial'),undefined);assert.equal(get(t,'tab-account'),undefined);
 const banner=get(t,'cover-signed-in');assert.ok(banner);assert.match(label(banner),/đăng xuất trong Hồ sơ & Cài đặt/);
 const art=get(t,'book-cover');assert.match(art.props['aria-label'],/^Mở cuốn sách/);art.props.onClick({pointerType:'touch'});
 assert.equal(f.h.opened,1);assert.equal(f.h.authCalls.length,0);assert.equal(f.h.authSuccess.length,0);assert.equal(f.h.updates.length,1);assert.equal(f.h.updates[0].authMode,'account');assert.equal(f.h.updates[0].email,signed.user.email);
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');assert.match(toc,/data-testid="btn-logout-account"[\s\S]{0,160}onLogout\(\)/);
});
test('guest artwork opens normally, signed-in explicit form opens account; busy/opening artwork performs no actions',async()=>{
 const f=fixture(0);let t=f.render();get(t,'book-cover').props.onKeyDown(f.key(' '));assert.equal(f.h.opened,1);assert.equal(f.h.updates[0].authMode,'trial');assert.equal(f.h.authCalls.length,0);
 const a=fixture();a.props.authSession=signed;t=a.render();await a.submit(t);assert.equal(a.h.opened,1);assert.equal(a.h.updates[0].authMode,'account');assert.equal(a.h.authCalls.length,0);
 const b=fixture();b.props.isOpening=true;t=b.render();const art=get(t,'book-cover');assert.equal(art.props['aria-disabled'],true);art.props.onClick({pointerType:'mouse'});art.props.onKeyDown(b.key('Enter'));assert.equal(b.h.opened,0);assert.equal(b.h.updates.length,0);assert.equal(b.h.authCalls.length,0);
});

test('actual closed/opening BookCover has separate artwork and non-mirrored decorative inside faces for all eight covers',()=>{
 const css=fs.readFileSync('src/book/mocThuExperience.css','utf8');
 for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){
  const f=fixture();f.props.profile.lang=lang;
  for(const opening of [false,true]){
   f.props.isOpening=opening;const tree=f.render(),all=nodes(tree);
   const hinge=all.find(x=>x.props.className===('bk-tome-cover '+(opening?'is-opening':'')));
   assert.ok(hinge);const front=nodes(hinge).find(x=>x.props.className==='bk-tome-cover-front'),inside=nodes(hinge).find(x=>x.props.className==='bk-tome-cover-inside');
   assert.ok(front&&inside);assert.equal(inside.props['aria-hidden'],'true');
   assert.equal(nodes(front).filter(x=>x.type==='img').length,1);assert.equal(nodes(inside).filter(x=>x.type==='img').length,0);
   const stem=lang==='en-AU'?'au':lang;assert.equal(nodes(front).find(x=>x.type==='img').props.src,'/images/antique-editions-v2/'+stem+'-front.webp');
   assert.equal(nodes(front).find(x=>x.type==='img').props.width,720);
   const wrapped=all.find(x=>x.props['data-testid']==='book-cover');assert.ok(wrapped.props['data-binding']);
   assert.equal(nodes(front).filter(x=>x.props.className==='bk-tome-badge').length,1);
   assert.equal(all.filter(x=>x.props.className==='bk-tome-endpaper').length,1);
   assert.match(renderToStaticMarkup(tree),/bk-tome-cover-inside" aria-hidden="true"/);
  }
 }
 assert.match(css,/\.bk-tome-stage3d \.bk-tome-cover \{\s*overflow:visible;[^}]*transform-style:preserve-3d/);
 assert.match(css,/\.bk-tome-cover-front,\s*[\s\S]*?\.bk-tome-cover-inside \{[^}]*backface-visibility:hidden;-webkit-backface-visibility:hidden/);
 assert.match(css,/\.bk-tome-cover-front \{\s*transform:rotateY\(0deg\)/);
 assert.match(css,/\.bk-tome-cover-inside \{\s*transform:rotateY\(180deg\)/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\) \{\s*\.bk-app \.bk-desk\.is-cover-desk \.bk-tome-cover\.is-opening \{transform:none;transition:none!important/);
});

test('static site defaults to password login and blocks new registration and empty password before any auth call',async()=>{
 const f=fixture();f.h.registrationEnabled=false;let t=f.render();
 get(t,'tab-account').props.onClick();t=f.render();
 assert.equal(label(get(t,'btn-open-book')),'Đăng nhập & Mở sách');
 assert.equal(get(t,'subtab-register').props.disabled,true);
 assert.ok(get(t,'registration-unavailable'));get(t,'subtab-register').props.onClick();t=f.render();
 assert.equal(label(get(t,'btn-open-book')),'Đăng nhập & Mở sách');
 get(t,'input-email').props.onChange({target:{value:'existing@example.invalid'}});t=f.render();
 assert.equal(get(t,'input-password').props.required,true);await f.submit(t);t=f.render();
 assert.match(label(get(t,'cover-error')),/mật khẩu/);assert.equal(f.h.authCalls.length,0);assert.equal(f.h.opened,0);assert.equal(f.h.authSuccess.length,0);
 get(t,'input-password').props.onChange({target:{value:'Fixture1234'}});t=f.render();await f.submit(t);
 assert.equal(f.h.authCalls.length,1);assert.equal(f.h.authCalls[0].kind,'login');
});
test('profile login CTA requests auth form by default, not a new account or guest mode',()=>{
 const f=fixture();f.props.openAccount=true;const t=f.render();
 assert.equal(label(get(t,'btn-open-book')),'Đăng nhập & Mở sách');
 assert.equal(get(t,'input-password').props.required,true);
 assert.equal(get(t,'input-email').props.value,'');
});
