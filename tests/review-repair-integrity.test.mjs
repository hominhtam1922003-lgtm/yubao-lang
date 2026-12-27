import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
const mod = await build({stdin:{contents:`export * from './src/core/worldStore'; export * from './src/core/lessonIntegrity'; export * from './src/core/adaptiveEngine'; export * from './src/core/fsrsEngine';`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const m = await import(`data:text/javascript;base64,${Buffer.from(mod.outputFiles[0].text).toString('base64')}`);
const store = new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const corpus=lang=>JSON.parse(fs.readFileSync(`public/data/${lang}-world-compiled.json`,'utf8'));
const gate=(c,s,l)=>m.studyGate(c,l,m.masteredAtoms(s),m.evaluateLessons(c,s,'ring-wave').statusByLesson);

test('All 8 fresh books: locked late compounds and first/late root bookmarks cannot enter graded paths or create false unlock/XP',()=>{
  for(const lang of langs){
    store.clear();const c=corpus(lang),s=m.loadProgress(lang),e=m.evaluateLessons(c,s,'ring-wave');
    const late=c.lessons.find(l=>l.r===4&&l.t===1), compound=c.lessons.find(l=>l.r>=2&&l.t>=2&&l.w.some(id=>m.exactComponents(c,id)?.length>=2));
    assert.ok(!gate(c,s,late)||m.lessonStructuralIssue(c,late));assert.ok(gate(c,s,compound));
    let b=s;for(const id of [...e.nextActiveLesson.w,...late.w,...compound.w]) b=m.toggleBookmarkAtom(b,id,lang).next;
    const saved=JSON.stringify([...store]);
    for(const id of b.bookmarkedAtoms){
      assert.equal(m.reviewEligibility(c,b).known.has(id),false);
      assert.equal(m.buildRepairChoices(c,b,id).length,0);
      for(const g of ['again','hard','good','easy'])assert.equal(m.reviewAtomFsrs(b,id,g,lang,new Date(),c).next,b);
      assert.equal(m.promoteAtom(b,id,lang),b);assert.equal(m.restoreDemotedFromRepair(b,c,id,id,lang),b);
    }
    assert.deepEqual(m.buildSmartFsrsQueue(b,c).items,[]);assert.equal(JSON.stringify([...store]),saved);
    assert.equal(b.xp,0);assert.equal(b.verifiedAtoms.length,0);assert.deepEqual(b.completedLessonIds,[]);
    assert.equal(m.evaluateLessons(c,b,'ring-wave').nextActiveLesson.id,e.nextActiveLesson.id);assert.equal(gate(c,b,late),gate(c,s,late));
  }
});

test('All 8 genuine completed lessons: real due self-rating schedules once, no mastery edits; premature repeat gives no XP; eligible repair restores prior verified only',()=>{
  for(const lang of langs){
    store.clear();const c=corpus(lang);let s=m.loadProgress(lang);
    for(let i=0;i<5;i++){const l=m.evaluateLessons(c,s,'ring-wave').nextActiveLesson;assert.ok(l);assert.equal(gate(c,s,l),null);s=m.completeLesson(s,l,lang,c)}
    const eligible=m.reviewEligibility(c,s);assert.ok(eligible.known.size>=5,lang);
    const id=[...eligible.known].find(id=>m.buildRepairChoices(c,s,id,eligible).length===3);assert.ok(id,lang);
    const options=m.buildRepairChoices(c,s,id,eligible);assert.equal(new Set(options.map(o=>o.label.toLowerCase())).size,3);assert.ok(options.every(o=>eligible.known.has(o.value)));assert.equal(options.filter(o=>o.correct).length,1);
    const now=new Date(Date.now()+15*86400000);assert.ok(m.buildSmartFsrsQueue(s,c,now).items.includes(id));
    assert.equal(m.reviewAtomFsrs(s,id,'easy',lang,new Date(),c).next,s);
    const out=m.reviewAtomFsrs(s,id,'good',lang,now,c);assert.notEqual(out.next,s,lang);assert.equal(out.next.xp,s.xp+8);assert.deepEqual(out.next.verifiedAtoms,s.verifiedAtoms);assert.deepEqual(out.next.completedLessonIds,s.completedLessonIds);assert.deepEqual(out.next.demotedAtoms,s.demotedAtoms);
    assert.equal(m.reviewAtomFsrs(out.next,id,'good',lang,new Date(+now+500),c).deduplicated,true);
    assert.equal(m.reviewAtomFsrs(out.next,id,'good',lang,new Date(+now+3000),c).next,out.next);
    const dem={...out.next,demotedAtoms:[id]};const d=m.reviewEligibility(c,dem);assert.ok(d.recoverable.has(id));assert.ok(!d.known.has(id));assert.equal(m.reviewAtomFsrs(dem,id,'easy',lang,now,c).next,dem);
    const repair=m.buildRepairChoices(c,dem,id,d);assert.equal(repair.length,3);assert.ok(repair.filter(o=>!o.correct).every(o=>d.known.has(o.value)));
    assert.equal(m.restoreDemotedFromRepair(dem,c,id,repair.find(o=>!o.correct).value,lang),dem);
    const restored=m.restoreDemotedFromRepair(dem,c,id,id,lang);assert.deepEqual(restored.verifiedAtoms,dem.verifiedAtoms);assert.deepEqual(restored.completedLessonIds,dem.completedLessonIds);assert.equal(restored.xp,dem.xp);assert.ok(!restored.demotedAtoms.includes(id));
    const legacy={...dem,completedLessonIds:[],provisionalAtoms:[id],blitzRings:[1]};assert.equal(m.restoreDemotedFromRepair(legacy,c,id,id,lang),legacy);assert.equal(m.reviewAtomFsrs(legacy,id,'good',lang,now,c).next,legacy);
  }
});

test('An old self-rated verified bookmark without a completed lesson is not review evidence; pending sense, missing composition and unknown distractor stay excluded',()=>{
  const c={lang:'en',atoms:{a:{t:1,r:1,v:'one'},b:{t:1,r:1,v:'two'},c:{t:1,r:1,v:'three'},q:{t:1,r:1,v:'four',senseReview:'corrected-meaning-needs-reassessment'},future:{t:1,r:4,v:'future'},ab:{t:2,r:1,v:'one two',parts:['a','b']},broken:{t:2,r:1,v:'broken',parts:['a','missing']}},lessons:[{id:'r',r:1,t:1,w:['a','b','c','q']},{id:'ab',r:1,t:2,w:['ab']},{id:'br',r:1,t:2,w:['broken']},{id:'f',r:4,t:1,w:['future']}]};
  const s={...m.loadProgress('en'),verifiedAtoms:['a','b','c','q','future','ab','broken'],completedLessonIds:['r','ab','br'],bookmarkedAtoms:['future'],demotedAtoms:['b']};
  const e=m.reviewEligibility(c,s);assert.deepEqual([...e.known],['a','c']);assert.deepEqual([...e.recoverable],['b']);assert.equal(m.buildRepairChoices(c,s,'a').length,0);assert.equal(m.buildRepairChoices(c,s,'future').length,0);assert.equal(m.reviewAtomFsrs(s,'future','easy','en',new Date(),c).next,s);assert.equal(m.restoreDemotedFromRepair(s,c,'future','future','en'),s);
  const p={...s,demotedAtoms:[]};assert.ok(m.reviewEligibility(c,p).known.has('ab'));assert.equal(m.buildRepairChoices(c,p,'a').length,3);assert.ok(m.buildRepairChoices(c,p,'a').every(o=>o.value!=='future'&&o.value!=='q'));
});

test('UI wiring keeps unknown saved words preview-only, removes legacy micro-check mutation and enforces known repair options',()=>{
  const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),repair=fs.readFileSync('src/book/ErrorRepairAndFamily.tsx','utf8'),lesson=fs.readFileSync('src/book/LessonSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8');
  assert.match(toc,/review-bookmark-preview/);assert.match(toc,/eligibleReview\?\.known\.has\(id\)/);assert.match(toc,/reviewDeckMode !== 'topic-verified' && !eligibleReview\?\.known\.has\(atomId\)/);assert.match(toc,/reviewShowAnswer \|\| !activeReviewItems\.includes/);
  assert.match(repair,/buildRepairChoices/);assert.doesNotMatch(repair,/lessons\.slice\(0, 12\)/);assert.doesNotMatch(lesson,/phase-micro|onPromoteAtom|onDemoteAtom/);assert.match(app,/onRepairAnswer=\{handleRepairAnswer\}/);assert.match(app,/mutatePersistedProgress/);assert.match(repair,/if\(!onRepairAnswer\(targetId, opt.value\)\)return;/);assert.doesNotMatch(app,/onPromoteAtom=/);
});


test('Finite passes rate each card once including Again, stable order when due items leave or new items appear, explicit retry only',()=>{
  for(const grade of ['again','good']){
    const single=m.startReviewPass(['one']);assert.equal(m.inspectReviewPass(single,['one']).currentId,'one');
    const done=m.rateReviewPass(single,['one'],'one',grade==='again');assert.deepEqual(done.rated,['one']);assert.equal(m.inspectReviewPass(done,['one']).currentId,null);assert.ok(m.inspectReviewPass(done,[]).complete);assert.equal(m.rateReviewPass(done,['one'],'one',false),done);
    assert.deepEqual(done.missed,grade==='again'?['one']:[]);
  }
  let pass=m.startReviewPass(['a','b','c','a']);assert.deepEqual(pass.ids,['a','b','c']);
  assert.equal(m.rateReviewPass(pass,['a','b','c'],'b',false),pass);
  pass=m.rateReviewPass(pass,['a','b','c'],'a',true);assert.equal(m.inspectReviewPass(pass,['c','b','new']).currentId,'b');
  pass=m.rateReviewPass(pass,['c','b','new'],'b',false);assert.equal(m.inspectReviewPass(pass,['new','c']).currentId,'c');
  pass=m.rateReviewPass(pass,['new','c'],'c',false);assert.equal(m.inspectReviewPass(pass,['new']).currentId,null);assert.deepEqual(pass.rated,['a','b','c']);assert.deepEqual(pass.missed,['a']);
  const retry=m.startReviewPass(pass.missed);assert.equal(m.inspectReviewPass(retry,['a']).currentId,'a');assert.equal(m.inspectReviewPass(retry,[]).currentId,null);
  const skipped=m.startReviewPass(['a','b','c']);assert.deepEqual(m.inspectReviewPass(skipped,['c']),{currentId:'c',position:2,total:3,skipped:2,complete:false});
});

test('All eight real learned/due decks finish without repeated cards or fake XP after eligible due list shrinks',()=>{
  for(const lang of langs){store.clear();const c=corpus(lang);let s=m.loadProgress(lang);for(let i=0;i<3;i++){const l=m.evaluateLessons(c,s,'ring-wave').nextActiveLesson;s=m.completeLesson(s,l,lang,c);}const now=new Date(Date.now()+15*86400000),initial=m.buildSmartFsrsQueue(s,c,now).items;assert.ok(initial.length>=3,lang);
    const xp=s.xp,beforeVerified=[...s.verifiedAtoms];let pass=m.startReviewPass(initial),seen=[];
    for(let i=0;i<initial.length;i++){const current=m.inspectReviewPass(pass,m.buildSmartFsrsQueue(s,c,now).items).currentId;assert.ok(current&&!seen.includes(current),lang);seen.push(current);const again=i===0;pass=m.rateReviewPass(pass,m.buildSmartFsrsQueue(s,c,now).items,current,again);s=m.reviewAtomFsrs(s,current,again?'again':'good',lang,now,c).next;}
    assert.equal(m.inspectReviewPass(pass,m.buildSmartFsrsQueue(s,c,now).items).currentId,null);assert.deepEqual(seen,initial);assert.deepEqual(s.verifiedAtoms,beforeVerified);assert.equal(s.xp,xp+2+8*(initial.length-1));
    const reloaded=m.loadProgress(lang);assert.deepEqual(reloaded.verifiedAtoms,beforeVerified);assert.equal(m.buildSmartFsrsQueue(reloaded,c,now).items.length,0);
    const miss=pass.missed[0];assert.equal(m.reviewAtomFsrs(reloaded,miss,'good',lang,new Date(+now+3000),c).next,reloaded);
    const learned=[...m.reviewEligibility(c,reloaded).known],bookmarks=learned.slice(0,3);for(const deck of [learned,bookmarks]){let p=m.startReviewPass(deck);for(const id of deck){assert.equal(m.inspectReviewPass(p,deck).currentId,id);p=m.rateReviewPass(p,deck,id,true);}assert.equal(m.inspectReviewPass(p,deck).currentId,null);}
  }
});


test('Future legacy due-only, future last_review and malformed FSRS cards never crash preview or alter source card',()=>{
  const now=new Date('2026-12-26T00:00:00Z'),future='2099-01-01T00:00:00Z',past='2025-01-01T00:00:00Z';
  const legacy=m.deserializeFsrsCard(undefined,future,now);assert.equal(legacy.due.toISOString(),new Date(future).toISOString());assert.ok(legacy.last_review<=now);
  assert.equal(Object.keys(m.previewFsrs5Intervals(undefined,future,now)).length,4);
  const raw={due:past,last_review:future,stability:2.3,difficulty:4.5,elapsed_days:1,scheduled_days:2,reps:1,lapses:0,learning_steps:0,state:2};const before=JSON.stringify(raw);
  assert.equal(Object.keys(m.previewFsrs5Intervals(raw,past,now)).length,4);assert.ok(m.deserializeFsrsCard(raw,past,now).last_review<=now);assert.equal(JSON.stringify(raw),before);
  for(const g of ['again','hard','good','easy'])assert.ok(Number.isFinite(Date.parse(m.reviewCardFsrs5(raw,g,past,now).card.due)));
  const invalid={...raw,last_review:'not-a-date',stability:0,scheduled_days:99999};assert.equal(Object.keys(m.previewFsrs5Intervals(invalid,past,now)).length,4);assert.equal(JSON.stringify(raw),before);
});

test('repair panel uses finite explicit passes rather than wrapping indices; independent scope',()=>{
 const repair=fs.readFileSync('src/book/ErrorRepairAndFamily.tsx','utf8'),toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
 assert.match(repair,/startReviewPass\(repairQueue\)/);assert.match(repair,/rateReviewPass\(old, repairQueue, targetId, false\)/);
 assert.match(repair,/error-repair-complete/);assert.match(repair,/btn-repair-repeat/);
 assert.doesNotMatch(repair,/idx % Math.max/);assert.match(toc,/<ErrorRepairRoom\s+key=\{profile.profileId/);
 const pass=m.startReviewPass(['one']);const rated=m.rateReviewPass(pass,['one'],'one',false);
 assert.equal(m.inspectReviewPass(rated,['one']).complete,true);
 assert.equal(m.inspectReviewPass(m.startReviewPass(['one']),['one']).currentId,'one');
});
