import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const mod=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/storageOwner';export * from './src/core/progressMutation';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].text).toString('base64'));
const c=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8'));
function fixture(owner='A',profileId='default'){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined'],['moc-thu-auth-vault-v1','independent-vault-bytes'],['unrelated','keep']]);
 let behavior='normal',writes=0,hook=null;
 const storage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,
  setItem:(k,v)=>{writes++;if(behavior==='throw')throw Error('quota');if(behavior==='noop')return;map.set(k,v);if(hook){const cb=hook;hook=null;cb(k,v)}},
  removeItem:k=>map.delete(k)};
 globalThis.localStorage=storage;m.initializeStorageOwner();m.setStorageOwner(owner?{mode:'local-pbkdf2',id:owner}:null);m.setActiveProgressProfileId(profileId);
 const key=m.storageKeyForLang('zh',profileId);const context={ownerRevision:m.getStorageOwnerRevision(),profileId,lang:'zh',isCurrent:()=>true};
 return {map,key,context,storage,get writes(){return writes},mode:v=>{behavior=v},hook:cb=>{hook=cb},run:mutation=>m.mutatePersistedProgress(c,mutation,context),seed:p=>map.set(key,JSON.stringify(p))};
}
const id=c.lessons[0].w[0];
test('bookmark add/remove uses real durable snapshot, permits catalog preview only, never grants mastery or XP or changes unrelated fields',()=>{
 const f=fixture();const before={...m.loadProgress('zh'),futureExtension:{retained:true}};f.seed(before);
 let r=f.run({kind:'bookmark',atomId:id});assert.equal(r.ok,true);assert.equal(r.saved,true);assert.deepEqual(r.progress.bookmarkedAtoms,[id]);
 assert.deepEqual(JSON.parse(f.map.get(f.key)),{...before,bookmarkedAtoms:[id]});
 assert.equal(r.progress.xp,before.xp);assert.deepEqual(r.progress.verifiedAtoms,before.verifiedAtoms);assert.equal(m.reviewEligibility(c,r.progress).known.has(id),false);
 r=f.run({kind:'bookmark',atomId:id});assert.equal(r.ok,true);assert.equal(r.saved,false);assert.deepEqual(JSON.parse(f.map.get(f.key)),before);
 const writes=f.writes;assert.equal(f.run({kind:'bookmark',atomId:'forged-unknown-id'}).ok,false);assert.equal(f.writes,writes);
 assert.equal(f.map.get('moc-thu-auth-vault-v1'),'independent-vault-bytes');assert.equal(f.map.get('unrelated'),'keep');
});
for(const behavior of ['throw','noop'])test('bookmark add/remove fails closed and durable prior remains exact on '+behavior,()=>{
 for(const marked of [false,true]){
  const f=fixture();const before={...m.loadProgress('zh'),bookmarkedAtoms:marked?[id]:[],xp:30};f.seed(before);const raw=f.map.get(f.key);
  f.mode(behavior);const r=f.run({kind:'bookmark',atomId:id});assert.equal(r.ok,false);assert.ok(!('progress'in r));assert.equal(f.map.get(f.key),raw);assert.equal(f.map.get('moc-thu-auth-vault-v1'),'independent-vault-bytes');
 }
});
test('missing initial key, malformed saved progress and owner/profile/book change fail safely',()=>{
 const f=fixture(null,'child-a');assert.equal(f.run({kind:'bookmark',atomId:id}).ok,true);assert.deepEqual(m.loadProgress('zh').bookmarkedAtoms,[id]);
 f.map.set(f.key,'{"xp":30}');let writes=f.writes;assert.equal(f.run({kind:'bookmark',atomId:id}).ok,false);assert.equal(f.writes,writes);
 const raw=f.map.get(f.key);m.setActiveProgressProfileId('default');assert.equal(f.run({kind:'bookmark',atomId:id}).ok,false);assert.equal(f.writes,writes);
 m.setActiveProgressProfileId('child-a');m.setStorageOwner({mode:'local-pbkdf2',id:'B'});assert.equal(f.run({kind:'bookmark',atomId:id}).ok,false);assert.equal(f.map.get(f.key),raw);
 const other=fixture();assert.equal(m.mutatePersistedProgress(c,{kind:'bookmark',atomId:id},{...other.context,lang:'en'}).ok,false);
 assert.equal(m.mutatePersistedProgress(c,{kind:'bookmark',atomId:id},{...other.context,isCurrent:()=>false}).ok,false);assert.equal(other.writes,0);
});
test('mutating setter throw rolls back observed bytes only; concurrent replacement never overwritten',()=>{
 const f=fixture();f.seed(m.loadProgress('zh'));const raw=f.map.get(f.key);
 f.hook(()=>{throw Error('mutated then failed')});const r=f.run({kind:'bookmark',atomId:id});assert.equal(r.ok,false);assert.equal(f.map.get(f.key),raw);
 const changed=JSON.stringify({...JSON.parse(raw),xp:90});f.hook(k=>{f.map.set(k,changed);throw Error('concurrent change')});
 const o=f.run({kind:'bookmark',atomId:id});assert.equal(o.ok,false);assert.match(o.reason,/Không xác minh được/);assert.equal(f.map.get(f.key),changed);
});
test('post-write storage read failure and owner transition roll back exact attempted bytes; no cross-owner write',()=>{
 const f=fixture();f.seed(m.loadProgress('zh'));const raw=f.map.get(f.key);
 const get=f.storage.getItem;f.hook(()=>{let failed=false;f.storage.getItem=k=>{if(k===f.key&&!failed){failed=true;throw Error('readback failure');}return get(k);};});
 assert.equal(f.run({kind:'bookmark',atomId:id}).ok,false);assert.equal(f.map.get(f.key),raw);f.storage.getItem=get;
 f.hook(()=>m.setStorageOwner({mode:'local-pbkdf2',id:'B'}));assert.equal(f.run({kind:'bookmark',atomId:id}).ok,false);assert.equal(f.map.get(f.key),raw);
 const b=m.storageKeyForLang('zh','default');assert.notEqual(b,f.key);assert.equal(f.map.has(b),false);assert.equal(f.map.get('moc-thu-auth-vault-v1'),'independent-vault-bytes');
});
test('repair actual prior five lessons, real 3 choices, correct restore only on durable commit; known-only practice writes nothing',()=>{
 const f=fixture();let learned=m.loadProgress('zh');for(let i=0;i<5;i++)learned=m.completeLesson(learned,m.evaluateLessons(c,learned,'ring-wave').nextActiveLesson,'zh',c);
 const target=[...m.reviewEligibility(c,learned).known].find(x=>m.buildRepairChoices(c,learned,x).length===3);assert.ok(target);
 const dem={...learned,demotedAtoms:[target],futureExtension:'unchanged'};f.seed(dem);const elig=m.reviewEligibility(c,dem);assert.equal(elig.recoverable.has(target),true);assert.equal(elig.known.has(target),false);
 const choices=m.buildRepairChoices(c,dem,target,elig);assert.equal(choices.length,3);
 const correct={kind:'repair',atomId:target,pickedId:target},raw=f.map.get(f.key);
 let writes=f.writes;assert.equal(f.run({...correct,pickedId:choices.find(x=>!x.correct).value}).ok,false);assert.equal(f.writes,writes);
 for(const behavior of ['throw','noop']){f.mode(behavior);const r=f.run(correct);assert.equal(r.ok,false);assert.ok(!('progress'in r));assert.equal(f.map.get(f.key),raw);assert.equal(m.reviewEligibility(c,m.loadProgress('zh')).known.has(target),false);}
 f.mode('normal');let r=f.run(correct);assert.equal(r.ok,true);assert.equal(r.changed,true);assert.equal(m.reviewEligibility(c,m.loadProgress('zh')).known.has(target),true);
 assert.deepEqual(JSON.parse(f.map.get(f.key)),{...dem,demotedAtoms:[]});assert.equal(r.progress.xp,learned.xp);assert.deepEqual(r.progress.verifiedAtoms,learned.verifiedAtoms);assert.deepEqual(r.progress.completedLessonIds,learned.completedLessonIds);
 writes=f.writes;r=f.run(correct);assert.equal(r.ok,true);assert.equal(r.changed,false);assert.equal(f.writes,writes);
 const forged={...dem,completedLessonIds:[],provisionalAtoms:[target]};f.seed(forged);writes=f.writes;assert.equal(f.run(correct).ok,false);assert.equal(f.writes,writes);
});
test('actual App uses single durable mutation callback, no optimistic setters or sync, repair requires success before feedback/advance',()=>{
 const app=fs.readFileSync('src/App.tsx','utf8'),repair=fs.readFileSync('src/book/ErrorRepairAndFamily.tsx','utf8');
 const h=app.slice(app.indexOf('const mutateStudyMarker'),app.indexOf('const handleReviewGrade'));
 assert.match(h,/mutatePersistedProgress/);assert.ok(h.indexOf('if(!result.ok)')<h.indexOf('setProgress(result.progress)'));assert.ok(h.indexOf('if(result.changed)')<h.indexOf('syncWithWarning(result.progress)'));
 assert.equal((app.match(/onToggleBookmark=\{handleToggleBookmark\}/g)||[]).length,2);assert.equal((app.match(/onRepairAnswer=\{handleRepairAnswer\}/g)||[]).length,1);
 assert.doesNotMatch(app,/toggleBookmarkAtom\(|restoreDemotedFromRepair\(/);
 const click=repair.slice(repair.indexOf('if (opt.correct)'),repair.indexOf('} else {',repair.indexOf('if (opt.correct)')));
 assert.ok(click.indexOf('if(!onRepairAnswer(targetId, opt.value))return;')<click.indexOf('setFeedback('));assert.ok(click.indexOf('if(!onRepairAnswer(targetId, opt.value))return;')<click.indexOf('setPass('));
});

test('actual ErrorRepairRoom JSX handler on failure stays on same card, success reveals and finishes once (synthetic hooks)',async()=>{
 const bundle=await build({stdin:{contents:"export * from './src/book/ErrorRepairAndFamily';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',plugins:[{name:'repair-synthetic-hooks',setup(b){
  b.onResolve({filter:/^react$/},a=>a.importer.endsWith('/ErrorRepairAndFamily.tsx')||a.importer.endsWith('\\ErrorRepairAndFamily.tsx')?{path:'repair-hooks',namespace:'repair-test'}:null);
  b.onLoad({filter:/^repair-hooks$/,namespace:'repair-test'},()=>({loader:'js',contents:`
   export function useState(init){const h=globalThis.__repairHook,i=h.index++;if(!(i in h.state))h.state[i]=typeof init==='function'?init():init;return [h.state[i],v=>h.state[i]=typeof v==='function'?v(h.state[i]):v];}
   export function useMemo(init){return init();}
   export function useRef(init){return {current:init};}
  `}));
  b.onResolve({filter:/^\.\.\/core\/pageSound$/},a=>a.importer.endsWith('ErrorRepairAndFamily.tsx')?{path:'repair-sound',namespace:'repair-test'}:null);
  b.onLoad({filter:/^repair-sound$/,namespace:'repair-test'},()=>({loader:'js',contents:'export function playBookChime(){}'}));
 }}]});
 const {ErrorRepairRoom}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const f=fixture();let progress=m.loadProgress('zh');for(let i=0;i<5;i++)progress=m.completeLesson(progress,m.evaluateLessons(c,progress,'ring-wave').nextActiveLesson,'zh',c);
 const target=[...m.reviewEligibility(c,progress).known].find(x=>m.buildRepairChoices(c,progress,x).length===3);assert.ok(target);
 progress={...progress,demotedAtoms:[target]};f.seed(progress);const raw=f.map.get(f.key);let calls=0;
 const h={index:0,state:[]};
 const render=()=>{globalThis.__repairHook=h;h.index=0;return ErrorRepairRoom({corpus:c,progress,audioRate:.7,onRecordConfusion:()=>{},onRepairAnswer:(atomId,pickedId)=>{
  calls++;const r=f.run({kind:'repair',atomId,pickedId});if(!r.ok)return false;progress=r.progress;return true;
 }});};
 const nodes=root=>{const out=[];const visit=x=>{if(Array.isArray(x))x.forEach(visit);else if(x&&typeof x==='object'&&x.props){out.push(x);visit(x.props.children);}};visit(root);return out;};
 const find=(tree,id)=>nodes(tree).find(x=>x.props['data-testid']===id);
 let tree=render();
 for(const mode of ['throw','noop']){f.mode(mode);find(tree,'repair-opt-'+target).props.onClick();tree=render();assert.equal(find(tree,'btn-repair-next'),undefined);assert.ok(find(tree,'repair-opt-'+target));assert.equal(f.map.get(f.key),raw);}
 f.mode('normal');find(tree,'repair-opt-'+target).props.onClick();tree=render();assert.ok(find(tree,'btn-repair-next'));assert.equal(m.reviewEligibility(c,progress).known.has(target),true);
 find(tree,'btn-repair-next').props.onClick();tree=render();assert.ok(find(tree,'error-repair-complete'));assert.equal(calls,3);
 delete globalThis.__repairHook;
});
