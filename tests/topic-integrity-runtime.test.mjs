import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const out=await build({entryPoints:['src/core/lessonIntegrity.ts'],bundle:true,format:'esm',platform:'node',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const atom=(t,th=[],extras={})=>({t,r:1,p:'fixture',v:'fixture',hv:'',rad:'',a:'',mc:'free',prod:0,up:[],th,...extras});
const lesson=(id,t,w,tu,extras={})=>({id,t,r:1,w,u:tu,tu,bt:'root',br:[],...extras});
const themes=['travel','greeting'].map(id=>({id,nameVi:id,descVi:id,wordCount:0,lessonCount:0}));
const a=lesson('a',1,['passport'],1,{th:'travel'}), b=lesson('b',1,['unclassified','hi'],2,{th:'greeting'}), c=lesson('c',1,['bus','hello'],3,{th:'travel'}), d=lesson('d',2,['bus-passport'],4,{th:'travel'}), e=lesson('e',2,['bad-compound'],5,{th:'travel'});
const corpus={lang:'en',themes,atoms:{passport:atom(1,['travel']),unclassified:atom(1,[],{themeReview:'needs-theme-verification'}),hi:atom(1,['greeting']),bus:atom(1,['travel']),hello:atom(1,['greeting']),'bus-passport':atom(2,['travel'],{parts:['bus','passport']}),'bad-compound':atom(2,['travel'],{parts:[]}),ghost:atom(1,['invented']),flagged:atom(1,['travel'],{themeReview:'needs-theme-verification'})},lessons:[a,b,c,d,e]};
const ss=(...pairs)=>new Map(pairs);

test('Unclassified and pending words remain ordinary learning content; invalid or pending topic never counts as reviewed membership',()=>{
 const known=new Set(['hi']);const state=ss(['b','active']);assert.equal(m.studyGate(corpus,b,known,state),null);assert.equal(m.lessonPrerequisiteIssue(corpus,b,known),null);assert.equal(m.atomMatchesTheme(corpus,'unclassified','greeting'),false);assert.equal(m.atomMatchesTheme(corpus,'flagged','travel'),false);assert.equal(m.atomMatchesTheme(corpus,'ghost','invented'),false);assert.equal(m.lessonMatchesTheme(corpus,b,'greeting'),false);assert.equal(m.lessonMatchesTheme(corpus,c,'travel'),false);assert.deepEqual(m.themeCoverage(corpus),{classified:6,unclassified:3,pendingVerification:2});
});
test('Mixed reviewed word matches are real but never qualify a mixed lesson as a themed lesson; no homogeneous lesson is not a learner lock',()=>{
 const known=new Set(['bus','hi']);const state=ss(['a','active'],['b','active'],['c','active'],['d','locked'],['e','locked']);const p=m.planThemeLessons(corpus,'greeting',known,state,'ring-wave');assert.equal(p.matchCount,2);assert.equal(p.reviewedWordCount,1);assert.equal(p.mixedTaggedCount,2);assert.equal(p.matchingLessons.length,0);assert.equal(p.starterLesson,null);assert.equal(p.foundationLesson,null);assert.equal(p.reviewOnly,false);assert.deepEqual(m.verifiedThemeReviewIds(corpus,'greeting',known),['hi']);assert.ok(m.studyGate(corpus,c,known,state)===null,'ordinary mixed lesson remains available');
});
test('Only a valid homogeneous pending lesson may propose actual required foundation; no theme gate bypass',()=>{
 const known=new Set(['passport','hi']);const state=ss(['a','verified'],['b','active'],['c','available'],['d','locked'],['e','locked']);const p=m.planThemeLessons(corpus,'travel',known,state,'ring-wave');assert.equal(p.matchingLessons.length,3);assert.equal(p.completedMatchingLessons,1);assert.equal(p.pendingMatchingLessons,2);assert.equal(p.structuralPendingLessons,1);assert.equal(p.starterLesson,null);assert.equal(p.foundationLesson?.id,'c');assert.ok(m.studyGate(corpus,d,known,state));assert.ok(!m.lessonMatchesTheme(corpus,b,'travel'));
 const allKnown=new Set(['passport','bus','hi']);const state2=ss(['a','verified'],['c','verified'],['d','active'],['e','locked']);const next=m.planThemeLessons(corpus,'travel',allKnown,state2,'ring-wave');assert.equal(next.starterLesson?.id,'d');assert.equal(next.foundationLesson,null);
});
test('Completed homogeneous topic lessons offer explicit review only; mixed unmastered siblings and global foundation never masquerade as topic completion',()=>{
 const c2={...corpus,lessons:[a,b,c,d]};const known=new Set(['passport','bus','bus-passport']);const state=ss(['a','verified'],['b','active'],['c','upcoming'],['d','verified']);const p=m.planThemeLessons(c2,'travel',known,state,'ring-wave');assert.equal(p.matchingLessons.length,2);assert.equal(p.completedMatchingLessons,2);assert.equal(p.pendingMatchingLessons,0);assert.equal(p.reviewOnly,true);assert.equal(p.starterLesson,null);assert.equal(p.foundationLesson,null);assert.equal(p.mixedTaggedCount,2);assert.equal(p.reviewedWordCount,3);assert.equal(p.matchCount,4,'the still-unverified mixed or orphan-tagged word is not hidden');
});
test('A structural-only themed item gets true waiting, not arbitrary foundation or false completion; safe word review excludes unknown roots and demoted claimed mastery',()=>{
 const only={...corpus,lessons:[b,e]};const known=m.masteredAtoms({verifiedAtoms:['bad-compound','bus-passport','passport','bus','hello'],demotedAtoms:['bus']});const state=ss(['b','active'],['e','locked']);const p=m.planThemeLessons(only,'travel',known,state,'full-tree');assert.equal(p.structuralPendingLessons,1);assert.equal(p.pendingMatchingLessons,1);assert.equal(p.foundationLesson,null);assert.equal(p.reviewOnly,false);assert.deepEqual(m.verifiedThemeReviewIds(only,'travel',known),['passport']);assert.deepEqual(m.verifiedThemeReviewIds(only,'travel',known,2),[]);
});
test('UI wiring separates reviewed word route from themed lesson route and explicit completion/empty/foundation notices',()=>{
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8'),spread=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 assert.match(toc,/data-testid="theme-library-coverage"/);assert.match(toc,/data-testid="theme-no-full-lesson"/);assert.match(toc,/data-testid="theme-full-lessons-verified"/);assert.match(toc,/data-testid="theme-coverage"/);assert.match(toc,/const canStudyThemed = lessonMatchesTheme\(corpus, lesson, activeTheme.id\) && !studyGate/);assert.match(toc,/btn-theme-review-\$\{atomId\}.*startTopicReview\(\[atomId\]\)/);assert.match(toc,/reviewDeckMode === 'topic-verified'/);assert.match(app,/done && !plan.reviewOnly/);assert.match(spread,/coocc: 'Ôn nối với từ đã học/);
});

test('Topic flashcard review is ephemeral, excludes siblings, finishes once, and has no XP/FSRS/mastery callback',()=>{
 const progress={verifiedAtoms:['hi'],demotedAtoms:[],provisionalAtoms:[],xp:900,completedLessonIds:['b'],fsrsDueByAtom:{hi:'2027-01-01'},blitzRings:[]};
 const before=JSON.stringify(progress),ids=m.verifiedThemeReviewIds(corpus,'greeting',m.masteredAtoms(progress));
 assert.deepEqual(ids,['hi']);
 const initial=m.startReviewPass(ids);
 assert.equal(m.rateReviewPass(initial,ids,'unclassified',false),initial);
 const forgot=m.rateReviewPass(initial,ids,'hi',true);assert.deepEqual(forgot.rated,['hi']);assert.deepEqual(forgot.missed,['hi']);assert.equal(m.inspectReviewPass(forgot,ids).currentId,null);
 const recalled=m.rateReviewPass(initial,ids,'hi',false);assert.deepEqual(recalled.rated,['hi']);assert.deepEqual(recalled.missed,[]);assert.equal(m.rateReviewPass(recalled,ids,'hi',false),recalled);
 assert.equal(JSON.stringify(progress),before);
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');
 const handler=toc.slice(toc.indexOf('const handleGradeReviewCard'),toc.indexOf('// Keyboard shortcuts inside'));
 assert.match(handler,/!reviewShowAnswer \|\| !activeReviewItems.includes\(atomId\)/);
 assert.match(handler,/if \(reviewDeckMode !== 'topic-verified' && !eligibleReview\?\.known.has\(atomId\)\) return;/);
 assert.match(handler,/if \(reviewDeckMode !== 'topic-verified' && !onReviewGrade\(atomId, grade\)\) return;/);
 assert.equal((handler.match(/onReviewGrade\(/g)||[]).length,1);
 assert.match(handler,/rateReviewPass[\s\S]*if \(next === previous\) return;[\s\S]*onReviewGrade[\s\S]*reviewPassRef.current = next[\s\S]*setRevealedReviewId\(null\)/);
 // Execute the actual extracted handler with synthetic refs only; no account or storage.
 const runMode=(mode,writable,known=true,revealed=true)=>{
  const pass=m.startReviewPass(['hi']),ref={current:pass},context={current:'scope'},calls=[],advances=[];
  const names=['currentReviewId','reviewShowAnswer','activeReviewItems','reviewDeckMode','eligibleReview','reviewPassContextRef','reviewContext','reviewPassRef','pass','rateReviewPass','onReviewGrade','setReviewPass','setRevealedReviewId'];
  const js=handler.replace('(atomId: string, grade: ReviewGrade)','(atomId, grade)');
  const fn=new Function(...names,js+'\nreturn handleGradeReviewCard;')('hi',revealed,['hi'],mode,{known:new Set(known?['hi']:[])},context,'scope',ref,pass,m.rateReviewPass,(id,grade)=>{calls.push([id,grade]);return writable;},next=>advances.push(['pass',next]),id=>advances.push(['reveal',id]));
  fn('hi','good');
  return {calls,advances,ref,pass};
 };
 const topic=runMode('topic-verified',false,false);assert.deepEqual(topic.calls,[]);assert.deepEqual(topic.ref.current.rated,['hi']);assert.equal(topic.advances.length,2);
 const failed=runMode('due',false);assert.deepEqual(failed.calls,[['hi','good']]);assert.equal(failed.ref.current,failed.pass);assert.deepEqual(failed.advances,[]);
 const saved=runMode('due',true);assert.deepEqual(saved.calls,[['hi','good']]);assert.deepEqual(saved.ref.current.rated,['hi']);assert.equal(saved.advances.length,2);
 for(const blocked of [runMode('due',true,false),runMode('due',true,true,false)]){assert.deepEqual(blocked.calls,[]);assert.equal(blocked.ref.current,blocked.pass);assert.deepEqual(blocked.advances,[]);}

 assert.match(toc,/data-testid="topic-review-no-progress"/);assert.match(toc,/data-testid="btn-repeat-topic-review"/);
 assert.match(toc,/review-pass-complete/);
});

test('Historic Blitz-only and provisional IDs cannot masquerade as reviewed topic words; independent old lesson evidence retained',()=>{
 const legacy={verifiedAtoms:['hi','hello','bus','passport'],demotedAtoms:['bus'],provisionalAtoms:['hello'],blitzRings:[1],completedLessonIds:['b']};
 const before=JSON.stringify(legacy),safe=m.topicReviewMasteredAtoms(corpus,legacy);
 assert.deepEqual([...safe],['hi']);assert.deepEqual(m.verifiedThemeReviewIds(corpus,'greeting',safe),['hi']);
 const p=m.planThemeLessons(corpus,'greeting',m.masteredAtoms(legacy),ss(['b','verified'],['c','active']),'ring-wave',0,safe);
 assert.equal(p.reviewedWordCount,1);assert.equal(JSON.stringify(legacy),before);
});

test('Completed themed lessons never route into XP-granting standard replay; historical Blitz-only claim does not mark topic complete',()=>{const only={...corpus,lessons:[a]},known=new Set(['passport']),status=ss(['a','verified']);const completed=m.planThemeLessons(only,'travel',known,status,'ring-wave');assert.equal(completed.reviewOnly,true);assert.equal(completed.starterLesson,null);const unsafe=m.planThemeLessons(only,'travel',known,status,'ring-wave',0,new Set());assert.equal(unsafe.reviewOnly,false);assert.equal(unsafe.completedMatchingLessons,0);assert.equal(unsafe.starterLesson,null);const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8');assert.ok(toc.includes('!themeMatches.reviewOnly && themeMatches.starterLesson'));assert.ok(toc.includes("!['verified','due'].includes(evalState.statusByLesson.get(lesson.id)??'locked')"));});
