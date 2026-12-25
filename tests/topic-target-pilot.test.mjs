import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const out=await build({stdin:{contents:"export * from './src/core/topicPilot'; export * from './src/core/topicTargetRuntime'; export * from './src/core/lessonIntegrity';export * from './src/core/worldStore';export * from './src/core/examEngine';export * from './src/core/adaptiveEngine';export * from './src/core/authClient';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const store=new Map();let fail=false;globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');store.set(k,String(v));},removeItem:k=>store.delete(k)};
const read=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
const lang='en-AU',c=read(lang),key='en-AU|greeting|thank',r=m.resolveTopicAnchor(c,key);
const clean=(l=lang)=>{store.clear();fail=false;m.setActiveProgressProfileId('default');const p=m.loadProgress(l);m.saveProgress(p,l);return p;};
const snap=l=>m.loadProgress(l??lang);
function attempt(corpus,key,language,answer,opts={}){
 const old=Date.now;let now=old();Date.now=()=>now;
 try{
 const result=m.beginTopicTarget(corpus,key,'default',language);assert.ok(result.handle,JSON.stringify(result));const h=result.handle;assert.equal(result.view.target,answer);
 assert.equal(m.startTopicRecall(corpus,h,'default',language).phase,'recall1');
 if(opts.wrong){assert.equal(m.answerTopicRecall(corpus,h,'default',language,'wrong').phase,'study');assert.equal(m.startTopicRecall(corpus,h,'default',language).phase,'recall1');}
 const first=m.answerTopicRecall(corpus,h,'default',language,answer);assert.equal(first.phase,'pause');assert.equal(first.target,undefined);
 assert.equal(m.resumeTopicSecondRecall(corpus,h,'default',language).phase,'pause');now+=m.TOPIC_RECALL_PAUSE_MS+1;
 assert.equal(m.resumeTopicSecondRecall(corpus,h,'default',language).phase,'recall2');
 const done=m.answerTopicRecall(corpus,h,'default',language,answer);assert.equal(done.phase,'done');assert.ok(done.progress);
 return done.progress;
 }finally{Date.now=old;}
}
test('Six exact source-backed anchors only; all fresh first-slot text-ready; hold AU hi/Thai and changed canonical version',()=>{
 assert.equal(m.TOPIC_PILOT_ANCHORS.length,6);assert.ok(!m.TOPIC_PILOT_ANCHORS.some(a=>a.atomId==='hi'||a.lang==='th'));
 for(const a of m.TOPIC_PILOT_ANCHORS){const d=read(a.lang),p=clean(a.lang);assert.ok(m.resolveTopicAnchor(d,a.key));assert.equal(m.topicTargetGate(d,a.key,p).reason,null);assert.equal(m.resolveTopicAnchor({...d,atoms:{...d.atoms,[a.atomId]:{...d.atoms[a.atomId],v:'changed'}}},a.key),null);assert.equal(m.resolveTopicAnchor({...d,lessons:d.lessons.map(l=>l.id===a.lessonId?{...l,w:[a.atomId]}:l)},a.key),null);}
 for(const l of ['zh','ja','ko','th','fr'])assert.equal(m.planTopicTargets(read(l),'travel',0,clean(l)).total,0);
 assert.equal(m.planTopicTargets(read('en-AU'),'greeting',0,clean('en-AU')).total,1);
 assert.equal(m.planTopicTargets(read('en'),'travel',0,clean('en')).total,3);
});
test('Two real recalls, pause, wrong resets both, one idempotent durable proof; no XP/cards/full completion or formal assessment',()=>{
 const before=clean(),old=Date.now;let now=old();Date.now=()=>now;
 try{
 const a=m.beginTopicTarget(c,key,'default',lang);assert.ok(a.handle);const h=a.handle;
 assert.equal(m.readTopicResume('default',lang).anchorKey,key);
 assert.equal(m.answerTopicRecall(c,{key},'default',lang,'thank').phase,'blocked');
 assert.equal(m.answerTopicRecall(c,h,'default',lang,'thank').phase,'study');
 assert.equal(m.startTopicRecall(c,h,'default',lang).phase,'recall1');
 const first=m.answerTopicRecall(c,h,'default',lang,'thank');assert.equal(first.phase,'pause');assert.equal(first.target,undefined);assert.deepEqual(snap(),before);
 assert.equal(m.resumeTopicSecondRecall(c,h,'default',lang).phase,'pause');now+=m.TOPIC_RECALL_PAUSE_MS+1;
 assert.equal(m.resumeTopicSecondRecall(c,h,'default',lang).phase,'recall2');
 assert.equal(m.answerTopicRecall(c,h,'default',lang,'wrong').phase,'study');assert.deepEqual(snap(),before);
 assert.equal(m.startTopicRecall(c,h,'default',lang).phase,'recall1');
 assert.equal(m.answerTopicRecall(c,h,'default',lang,'thank').phase,'pause');now+=m.TOPIC_RECALL_PAUSE_MS+1;
 assert.equal(m.resumeTopicSecondRecall(c,h,'default',lang).phase,'recall2');
 const done=m.answerTopicRecall(c,h,'default',lang,'thank');assert.equal(done.phase,'done');const p=done.progress;assert.equal(p.topicRecallProofs.length,1);assert.deepEqual(p.topicRecallProofs[0].outcomes.map(x=>x.round),[1,2]);
 for(const field of ['xp','verifiedAtoms','completedLessonIds','fsrsDueByAtom','fsrsCardsByAtom','activeDates','todayLessons','todayCompletedIds'])assert.deepEqual(p[field],before[field],field);
 assert.deepEqual([...m.verifiedStudyAtoms(c,p)],['thank']);assert.equal(m.verifiedStandardStudyAtoms(c,p).size,0);assert.equal(m.reviewEligibility(c,p).known.size,0);assert.equal(m.getMasteredExamIds(c,p,4).length,0);assert.equal(m.planBlitzReview(c,1,p).items.length,0);assert.equal(m.buildSmartFsrsQueue(p,c).dueCount,0);
 assert.notEqual(m.evaluateLessons(c,p,'ring-wave').statusByLesson.get(r.lesson.id),'verified');assert.equal(m.readTopicResume('default',lang),null);
 const raw=JSON.stringify([...store]);assert.equal(m.answerTopicRecall(c,h,'default',lang,'thank').phase,'done');assert.equal(JSON.stringify([...store]),raw);assert.ok(m.beginTopicTarget(c,key,'default',lang).reason);
 }finally{Date.now=old;}
});
test('Topic proof invalidates on current demotion/provisional, stale fingerprint, foreign profile/lang, malformed/raw claim; standard dependency only',()=>{
 clean();const p=attempt(c,key,lang,'thank');
 assert.ok(m.verifiedStudyAtoms(c,p).has('thank'));
 for(const q of [{...p,demotedAtoms:['thank']},{...p,provisionalAtoms:['thank']},{...p,topicRecallProofs:[{...p.topicRecallProofs[0],fingerprint:'fake'}]},{...p,topicRecallProofs:[{...p.topicRecallProofs[0],outcomes:['recall-1','recall-2']}]},{...p,topicRecallProofs:[{...p.topicRecallProofs[0],outcomes:[p.topicRecallProofs[0].outcomes[0]]}]},{...p,topicRecallProofs:[],verifiedAtoms:['thank']}])assert.ok(!m.verifiedStudyAtoms(c,q).has('thank'));
 assert.ok(!m.verifiedStudyAtoms(read('en'),p).has('thank'));
 const changed={...c,atoms:{...c.atoms,thank:{...c.atoms.thank,v:'changed meaning'}}};assert.ok(!m.verifiedStudyAtoms(changed,p).has('thank'));
 const synthetic={...c,atoms:{...c.atoms,zz:{r:1,t:1,v:'other',p:'other'},'thank zz':{r:1,t:2,v:'combined',p:'combined',parts:['thank','zz']}},lessons:[...c.lessons,{id:'z-root',r:1,t:1,w:['zz'],u:10000,tu:10000,br:[]},{id:'z-comp',r:1,t:2,w:['thank zz'],u:10001,tu:10001,br:[]}]};
 const prior={...p,verifiedAtoms:['zz'],completedLessonIds:['z-root']},l=synthetic.lessons.at(-1),known=m.verifiedStudyAtoms(synthetic,prior);
 assert.ok(known.has('thank')&&known.has('zz')&&!known.has('ask'));assert.equal(m.studyGate(synthetic,l,known,m.evaluateLessons(synthetic,prior,'ring-wave').statusByLesson),null);
 const dem={...prior,demotedAtoms:['thank']};assert.ok(m.studyGate(synthetic,l,m.verifiedStudyAtoms(synthetic,dem),m.evaluateLessons(synthetic,dem,'ring-wave').statusByLesson));
 const staleCard={...p,fsrsDueByAtom:{thank:'2020-01-01T00:00:00Z'}};assert.equal(m.reviewAtomFsrs(staleCard,'thank','good',lang,new Date(),c).next,staleCard);assert.equal(m.buildSmartFsrsQueue(staleCard,c).dueCount,0);
 const merged=m.mergeProgressSnapshots(clean(),p);assert.ok(m.verifiedStudyAtoms(c,merged).has('thank'));assert.equal(merged.verifiedAtoms.length,0);
});
test('Full standard completion remains real and first +30 exactly once; even known-all cannot fake a full lesson',()=>{
 clean();const p=attempt(c,key,lang,'thank');const all=new Set(r.lesson.w);assert.equal(m.verifiedFullLessonIds(c,p,all).has(r.lesson.id),false);
 const old={...p,verifiedAtoms:r.lesson.w.filter(id=>id!=='thank'),completedLessonIds:[r.lesson.id]};assert.ok(r.lesson.w.every(id=>m.verifiedStudyAtoms(c,old).has(id)));assert.notEqual(m.evaluateLessons(c,old,'ring-wave').statusByLesson.get(r.lesson.id),'verified');assert.ok(!m.verifiedFullLessonIds(c,old).has(r.lesson.id));
 const result=m.completeLesson(p,r.lesson,lang,c);assert.equal(result.xp,p.xp+30);assert.deepEqual(new Set(result.verifiedAtoms),all);assert.ok(result.completedLessonIds.includes(r.lesson.id));assert.equal(result.topicRecallProofs.length,1);assert.ok(result.fsrsCardsByAtom.thank);assert.ok(m.verifiedFullLessonIds(c,result).has(r.lesson.id));assert.ok(m.getMasteredExamIds(c,result,4).includes('thank'));
 assert.equal(m.completeLesson(result,r.lesson,lang,c).xp,result.xp);
});
test('Durable quota failure/profile switch/reload marker: no partial proof, only fresh two recalls; marker scoped per book',()=>{
 const before=clean(),old=Date.now;let now=old();Date.now=()=>now;
 try{
 fail=true;assert.ok(m.beginTopicTarget(c,key,'default',lang).reason);fail=false;assert.equal(m.readTopicResume('default',lang),null);
 const a=m.beginTopicTarget(c,key,'default',lang);m.startTopicRecall(c,a.handle,'default',lang);m.answerTopicRecall(c,a.handle,'default',lang,'thank');
 m.cancelTopicTarget(a.handle);assert.equal(m.answerTopicRecall(c,a.handle,'default',lang,'thank').phase,'blocked');
 assert.equal(m.readTopicResume('other',lang),null);assert.equal(m.readTopicResume('default','en'),null);assert.equal(m.validateTopicResume(c,'default',lang,snap()).reason,null);
 const b=m.beginTopicTarget(c,key,'default',lang);assert.equal(b.view.phase,'study');m.startTopicRecall(c,b.handle,'default',lang);m.answerTopicRecall(c,b.handle,'default',lang,'thank');now+=m.TOPIC_RECALL_PAUSE_MS+1;m.resumeTopicSecondRecall(c,b.handle,'default',lang);
 m.setActiveProgressProfileId('other');assert.equal(m.answerTopicRecall(c,b.handle,'default',lang,'thank').phase,'blocked');m.setActiveProgressProfileId('default');assert.equal(m.answerTopicRecall(c,b.handle,'default','en','thank').phase,'blocked');
 fail=true;const q=m.answerTopicRecall(c,b.handle,'default',lang,'thank');assert.equal(q.phase,'recall2');assert.deepEqual(snap(),before);assert.ok(m.readTopicResume('default',lang));fail=false;
 assert.equal(m.answerTopicRecall(c,b.handle,'default',lang,'thank').phase,'done');assert.equal(snap().topicRecallProofs.length,1);
 }finally{Date.now=old;fail=false;}
});
test('Topic panel UI text-only, no play/answer hint/standard completion, marker and full-status next guarded',()=>{
 const ui=fs.readFileSync('src/book/TopicTargetPanel.tsx','utf8'),toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(ui,/topic-recall-input/);assert.match(ui,/btn-topic-second-recall/);assert.doesNotMatch(ui,/playHanziAudio|completeLesson|completePersistedLesson|\.phonetic|\.example/);assert.match(toc,/topic-pilot-coverage/);assert.match(app,/standardRecordedStudyAtoms/);assert.match(app,/currentDone = \['verified','due'\]/);
});
