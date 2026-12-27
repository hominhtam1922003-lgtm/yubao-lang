import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/topicPathway.ts'; export * from './src/core/lessonIntegrity.ts'; export {evaluateLessons} from './src/core/worldStore.ts'; export {topicTargetGate} from './src/core/topicTargetRuntime.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {planTopicPathway,resolveTopicPathwayRequest,verifiedStudyAtoms,standardRecordedStudyAtoms,evaluateLessons,studyGate,planThemeLessons,topicTargetGate,lessonMatchesTheme}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const load=lang=>JSON.parse(fs.readFileSync(`public/data/${lang}-world-compiled.json`,'utf8'));
const empty=()=>({verifiedAtoms:[],completedLessonIds:[],provisionalAtoms:[],demotedAtoms:[],reassessedSenseKeys:[],topicRecallProofs:[],fsrsDueByAtom:{},fsrsCardsByAtom:{},xp:0,bookmarkedAtoms:[],blitzRings:[],activeDates:[],todayDate:'2026-12-27',todayLessons:0,todayCompletedIds:[]});
function syntheticStandard(c,lessonIds){
 // Test-only assumption of actual completed canonical lesson membership;
 // no claim live mastery. Every selected lesson must pass the exact gate in order.
 const p=empty();
 for(const id of lessonIds){const l=c.lessons.find(x=>x.id===id);assert.ok(l,id);const known=verifiedStudyAtoms(c,p),st=evaluateLessons(c,p,'ring-wave').statusByLesson;assert.equal(studyGate(c,l,known,st),null,id);p.completedLessonIds.push(id);p.verifiedAtoms.push(...l.w)}
 return p
}
function assertAction(c,p,o){if(o.lessonId){const l=c.lessons.find(l=>l.id===o.lessonId);assert.ok(l);assert.equal(studyGate(c,l,verifiedStudyAtoms(c,p),evaluateLessons(c,p,'ring-wave').statusByLesson),null)}if(o.nextKey){assert.equal(topicTargetGate(c,o.nextKey,p).reason,null)}assert.notEqual(o.countsAsTopicCompletion,true);}
test('exact TH travel fresh: no full-themed lesson; actual existing admitted มา only, no future word content',()=>{const c=load('th'),p=empty(),old=JSON.stringify(p),o=planTopicPathway(c,'travel',0,p);assert.equal(o.matchingCount,0);assert.equal(o.taggedCount,43);assert.equal(o.kind,'admitted-topic-learning');assert.equal(o.nextKey,'th|travel|มา');assert.equal(o.practiceOnly,true);assertAction(c,p,o);assert.equal(JSON.stringify(p),old);assert.ok(!JSON.stringify(o).includes('ห้องน้ำ'));});
test('TH after actual canonical มา+น้ำ lesson: select required room foundation; progressed roots show mixed canonical target not fabricated topic proof',()=>{const c=load('th'),p=syntheticStandard(c,['r1-t1-u2']);const a=planTopicPathway(c,'travel',0,p);assert.equal(a.kind,'canonical-foundation');assert.equal(a.lessonId,'r1-t1-u5');assert.equal(a.sourceAdmitted,false);assertAction(c,p,a);const p2=syntheticStandard(c,['r1-t1-u1','r1-t1-u2','r1-t1-u3','r1-t1-u4','r1-t1-u5']);const old=JSON.stringify(p2),o=planTopicPathway(c,'travel',0,p2);assert.equal(o.kind,'mixed-canonical-study');assert.equal(o.lessonId,'r1-t2-u3');assert.equal(o.completeTheme,false);assertAction(c,p2,o);assert.equal(JSON.stringify(p2),old);});
test('KO health fresh: genuine foundation 병/원, no independent source anchor; progressed only those roots require sibling foundations before mixed ordinary lesson; after actual standard target offers review',()=>{const c=load('ko'),p=empty(),a=planTopicPathway(c,'health',0,p);assert.equal(a.taggedCount,9);assert.equal(a.kind,'canonical-foundation');assert.equal(a.lessonId,'r1-t1-u15');assert.equal(a.sourceAdmitted,false);assertAction(c,p,a);const p1=syntheticStandard(c,['r1-t1-u15']),b=planTopicPathway(c,'health',0,p1);assert.equal(b.kind,'canonical-foundation');assert.equal(b.lessonId,'r1-t1-u7');assertAction(c,p1,b);const p2=syntheticStandard(c,['r1-t1-u7','r1-t1-u15','r1-t1-u16']);const m=planTopicPathway(c,'health',0,p2);assert.equal(m.kind,'mixed-canonical-study');assert.equal(m.lessonId,'r1-t2-u6');assertAction(c,p2,m);p2.completedLessonIds.push('r1-t2-u6');p2.verifiedAtoms.push(...c.lessons.find(l=>l.id==='r1-t2-u6').w);const o=planTopicPathway(c,'health',0,p2);assert.equal(o.kind,'verified-topic-review');assert.equal(o.actualReviewCount,1);assert.equal(topicTargetGate(c,'ko|health|병원',p2).resolved,null);});
test('cannot use raw verified IDs without completion, demotion, provisional or changed source fingerprint',()=>{let c=load('ko'),p=empty();p.verifiedAtoms=['병','원'];assert.equal(planTopicPathway(c,'health',0,p).lessonId,'r1-t1-u15');const p2=syntheticStandard(c,['r1-t1-u7','r1-t1-u15','r1-t1-u16']);p2.demotedAtoms.push('병');const r=planTopicPathway(c,'health',0,p2);assert.notEqual(r.kind,'mixed-canonical-study');assertAction(c,p2,r);const p3=syntheticStandard(c,['r1-t1-u7','r1-t1-u15','r1-t1-u16']);p3.provisionalAtoms.push('병원');assert.notEqual(planTopicPathway(c,'health',0,p3).kind,'mixed-canonical-study');c.atoms['병원'].v+='!';assert.equal(planTopicPathway(c,'health',0,empty()).kind,'source-review-hold');});
test('all eight actual corpora every declared theme: preserve whole-theme plan exactly; any offered action passes original gate',()=>{let themes=0,delegations=0;for(const lang of ['zh','en','en-AU','ja','ko','th','de','fr']){const c=load(lang),p=empty(),st=evaluateLessons(c,p,'ring-wave').statusByLesson,k=verifiedStudyAtoms(c,p),s=standardRecordedStudyAtoms(c,p,k);for(const t of c.themes){themes++;const old=planThemeLessons(c,t.id,k,st,'ring-wave',0,s),o=planTopicPathway(c,t.id,0,p,'ring-wave',{known:k,standard:s,statuses:st,full:old});if(old.matchingLessons.length){delegations++;assert.equal(o.kind,'delegate-existing-full-topic-plan',lang+' '+t.id);assert.equal(o.matchingCount,old.matchingLessons.length);assert.equal(o.starterLessonId,old.starterLesson?.id??null);assert.equal(o.foundationLessonId,old.foundationLesson?.id??null);assert.equal(o.reviewOnly,old.reviewOnly);if(o.starterLessonId)assert.ok(lessonMatchesTheme(c,c.lessons.find(l=>l.id===o.starterLessonId),t.id));}else assertAction(c,p,o)}}assert.equal(themes,94);assert.equal(delegations,71);console.log({themes,delegations})});
test('tier filter retains only matching original tier; no forced target or unknown canonical lesson',()=>{const c=load('ko'),p=empty();const o=planTopicPathway(c,'health',1,p);assert.equal(o.kind,'source-review-hold');const th=load('th');const x=planTopicPathway(th,'travel',2,p);assert.equal(x.kind,'canonical-foundation');assertAction(th,p,x);assert.equal(x.completeTheme,false);});

test('fresh request revalidation rejects stale, forged or wrong-theme canonical routes; normal progress is never written',()=>{
 const c=load('ko'),fresh=empty(),p=planTopicPathway(c,'health',0,fresh);
 assert.equal(p.kind,'canonical-foundation');const req={themeId:'health',tier:0,kind:p.kind,lessonId:p.lessonId};const before=JSON.stringify(fresh);
 assert.equal(resolveTopicPathwayRequest(c,req,fresh,'ring-wave').id,p.lessonId);
 assert.equal(resolveTopicPathwayRequest(c,{...req,lessonId:'r1-t2-u6'},fresh,'ring-wave'),null);
 assert.equal(resolveTopicPathwayRequest(c,{...req,themeId:'not-real'},fresh,'ring-wave'),null);
 assert.equal(resolveTopicPathwayRequest(c,{...req,kind:'mixed-canonical-study'},fresh,'ring-wave'),null);
 assert.equal(resolveTopicPathwayRequest(c,{...req,tier:1},fresh,'ring-wave'),null);
 assert.equal(JSON.stringify(fresh),before);
 const progressed=syntheticStandard(c,[p.lessonId]);assert.equal(resolveTopicPathwayRequest(c,req,progressed,'ring-wave'),null);
 const newPlan=planTopicPathway(c,'health',0,progressed);assert.equal(newPlan.kind,'canonical-foundation');assert.notEqual(newPlan.lessonId,p.lessonId);
});
test('UI only exposes marked mixed/foundation metadata, fresh App gate and ordinary completion; no automatic next or topic-proof emission',()=>{
 const toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8'),lesson=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 assert.match(toc,/activePanel==='themes'&&activeTheme&&themeMatches.matchingLessons.length===0/);
 assert.match(toc,/data-testid="btn-theme-pathway-foundation"/);assert.match(toc,/data-testid="btn-theme-pathway-canonical"/);
 assert.match(toc,/onOpenPathwayLesson\(\{themeId:activeTheme.id,tier:themeTierFilter,kind:topicPathway.kind,lessonId:pathwayLesson.id\}\)/);
 const pathwayPanel=toc.slice(toc.indexOf('data-testid="theme-safe-pathway"'),toc.indexOf('{themeMatches.reviewOnly'));
 assert.doesNotMatch(pathwayPanel,/corpus.atoms|\.w\.map|atomId|nextKey/);
 assert.match(app,/resolveTopicPathwayRequest\(corpus,request,loadProgress\(profile.lang\),profile.lockMode\)/);
 assert.match(app,/handleOpenLesson\(lesson,'next',null,false,null,false,\{\.\.\.request,ownerRevision,profileId:profile.profileId,lang:profile.lang\}\)/);
 assert.match(app,/if \(currentPathway\?\.lessonId===activeLesson.id\) return \{ prevLesson:null, nextLesson:null \}/);
 assert.match(app,/pathwayContext\.profileId===profile.profileId&&pathwayContext\.lang===profile.lang/);
 assert.match(app,/if\(currentPathway&&currentPathway.lessonId===activeLesson\?\.id\)setTocPanel\('themes'\)/);
 assert.match(lesson,/returnToTopic\?'Quay lại chủ đề':'Về Mục lục'/);
 assert.match(toc,/data-testid="btn-theme-start-study"/);assert.match(toc,/data-testid="btn-topic-start-target"/);assert.match(toc,/data-testid="btn-theme-review-verified"/);
});

test('withhold candidate pathway if exact source reading, parts or review flag changes',()=>{
 for(const mutate of [a=>{a.p+='!'},a=>{a.parts=['원','병']},a=>{a.readingReview='needs-review'},a=>{a.senseReview='needs-character-sense-verification'}]){
  const c=load('ko');mutate(c.atoms['병원']);const plan=planTopicPathway(c,'health',0,empty());assert.equal(plan.kind,'source-review-hold');
 }
});
