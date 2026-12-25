import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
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
test('26 exact approved source fingerprints: old6 unchanged, 22 fresh, 4 dependent, actual all8 locale scope',()=>{
 const fixture=JSON.parse(fs.readFileSync('tests/fixtures/topic-expansion-fingerprints.json','utf8'));assert.equal(fixture.rows.length,26);assert.equal(m.TOPIC_PILOT_ANCHORS.length,26);assert.equal(fixture.priorCount,6);
 assert.ok(!m.TOPIC_PILOT_ANCHORS.some(a=>a.atomId==='hi'||['เครื่องบิน','รถบัส','เที่ยวบิน','เที่ยว','ขอบใจ','ลาก่อน','แผนที่','ยินดีต้อนรับ'].includes(a.atomId)));
 let fresh=0;for(const a of m.TOPIC_PILOT_ANCHORS){const d=read(a.lang),p=clean(a.lang),r=m.resolveTopicAnchor(d,a.key),f=fixture.rows.find(x=>x.key===a.key);assert.ok(r&&f,a.key);
  assert.equal(createHash('sha256').update(r.fingerprint).digest('hex'),f.sha256,a.key);assert.equal(!m.topicTargetGate(d,a.key,p).reason,f.fresh,a.key);if(f.fresh)fresh++;
  assert.equal(m.resolveTopicAnchor({...d,atoms:{...d.atoms,[a.atomId]:{...d.atoms[a.atomId],v:'changed'}}},a.key),null);
  assert.equal(m.resolveTopicAnchor({...d,lessons:d.lessons.map(l=>l.id===a.lessonId?{...l,w:[a.atomId,'unapproved']}:l)},a.key),null);
 }assert.equal(fresh,22);
 assert.equal(m.planTopicTargets(read('en-AU'),'greeting',0,clean('en-AU')).total,2);
 assert.equal(m.planTopicTargets(read('en'),'travel',0,clean('en')).total,3);
 assert.equal(m.planTopicTargets(read('zh'),'travel',2,clean('zh')).total,1);
});
test('Actual raw legacy Mandarin context: only valid missing-locale legacy identification, no null/arbitrary/foreign locale acceptance',()=>{
 const zh=read('zh'),p=clean('zh'),key='zh|travel|前';assert.equal(zh.lang,undefined);assert.equal(m.topicCorpusLanguage(zh),'zh');assert.ok(m.resolveTopicAnchor(zh,key));assert.ok(m.planTopicTargets(zh,'travel',1,p).ready>0);
 assert.ok(m.beginTopicTarget(zh,key,'default','zh').handle);
 for(const forged of [{...zh,lang:null},{...zh,lang:'xx'},{...zh,lang:'ja'},{...zh,bcp47:'en-US'},{...zh,scriptMode:'latin'},{...read('ja'),lang:undefined},{...read('en'),lang:undefined},{...zh,lessons:[]}])assert.equal(m.resolveTopicAnchor(forged,key),null);
 assert.ok(m.beginTopicTarget(zh,key,'default','en').reason);assert.ok(m.beginTopicTarget(zh,key,'other','zh').reason);
});
test('Real two-recall engine on all 19 new topic-path units across eight books, sequential prefix, recall-only no canonical/FSRS/reward',()=>{
 const rows=m.TOPIC_PILOT_ANCHORS.slice(6);let count=0;
 for(const lang of ['zh','ja','ko','th','fr','de','en','en-AU']){
  const d=read(lang),before=clean(lang),local=rows.filter(a=>a.lang===lang&&a.atomId!=='前面');
  for(const a of local){
   if(a.prefix.length){const beforeAny=snap(lang);assert.ok(m.topicTargetGate(d,a.key,{...beforeAny,topicRecallProofs:[]}).reason,a.key);}
   const p=attempt(d,a.key,lang,a.atomId,{wrong:a.atomId==='左'});assert.ok(m.verifiedStudyAtoms(d,p).has(a.atomId),a.key);count++;
   for(const field of ['xp','verifiedAtoms','completedLessonIds','fsrsDueByAtom','fsrsCardsByAtom','activeDates','todayLessons','todayCompletedIds'])assert.deepEqual(p[field],before[field],a.key+' '+field);
   assert.equal(m.getMasteredExamIds(d,p,4).length,0);assert.equal(m.verifiedFullLessonIds(d,p).size,0);
   for(const prefix of a.prefix){const dem={...p,demotedAtoms:[prefix]};assert.ok(m.topicTargetGate(d,a.key,dem).reason);assert.ok(!m.verifiedStudyAtoms(d,dem).has(a.atomId));}
  }assert.equal(snap(lang).topicRecallProofs.length,local.length);
 }assert.equal(count,19);
});
test('Returning T2 前面 requires both genuinely recorded earlier constituents; topic proof alone does not complete new canonical lesson',()=>{
 const lang='zh',d=read(lang),p=clean(lang),key='zh|travel|前面',pr=m.resolveTopicAnchor(d,key);assert.deepEqual(m.exactComponents(d,pr.anchor.atomId),['前','面']);assert.ok(m.topicTargetGate(d,key,p).reason);
 const root=d.lessons.find(l=>l.id==='zh:r1:t1:u36'),quiz=m.buildZeroLeakQuiz(d,root,{ageGroup:'adult',masteredAtomIds:new Set()});assert.equal(quiz.length,6);
 const ret=m.completeLesson(p,root,lang,d);assert.equal(ret.xp,30);assert.deepEqual(new Set(ret.verifiedAtoms),new Set(root.w));m.saveProgress(ret,lang);assert.equal(m.topicTargetGate(d,key,ret).reason,null);
 for(const id of ['前','面']){
  assert.ok(m.topicTargetGate(d,key,{...ret,verifiedAtoms:ret.verifiedAtoms.filter(x=>x!==id)}).reason);
  assert.ok(m.topicTargetGate(d,key,{...ret,demotedAtoms:[id]}).reason);
  assert.ok(m.topicTargetGate(d,key,{...ret,provisionalAtoms:[id]}).reason);
 }assert.ok(m.topicTargetGate(d,key,{...ret,completedLessonIds:[]}).reason);
 const after=attempt(d,key,lang,'前面');assert.ok(m.verifiedStudyAtoms(d,after).has('前面'));assert.equal(after.xp,30);assert.deepEqual(after.completedLessonIds,ret.completedLessonIds);assert.deepEqual(after.fsrsCardsByAtom,ret.fsrsCardsByAtom);assert.ok(!m.verifiedFullLessonIds(d,after).has(pr.lesson.id));assert.ok(!m.getMasteredExamIds(d,after,4).includes('前面'));
 for(const id of ['前','面'])assert.ok(!m.verifiedStudyAtoms(d,{...after,demotedAtoms:[id]}).has('前面'));
});
test('Prior six exact fingerprints still accept durable old proof, with no relock or accidental formal mastery',()=>{
 const fixture=JSON.parse(fs.readFileSync('tests/fixtures/topic-expansion-fingerprints.json','utf8'));
 for(const a of m.TOPIC_PILOT_ANCHORS.slice(0,6)){const d=read(a.lang),r=m.resolveTopicAnchor(d,a.key),p=clean(a.lang),old=fixture.rows.find(x=>x.key===a.key);assert.equal(createHash('sha256').update(r.fingerprint).digest('hex'),old.sha256);
  // Fixture of valid older exactly versioned record; no real learner data.
  const first=1700000000000,second=first+4000,legacy={anchorKey:a.key,lang:a.lang,themeId:a.themeId,atomId:a.atomId,lessonId:a.lessonId,fingerprint:r.fingerprint,version:'topic-text-recall-v1',outcomes:[{round:1,typed:a.atomId,at:first},{round:2,typed:a.atomId,at:second}],completedAt:new Date(second).toISOString()};
  p.topicRecallProofs=[legacy];m.saveProgress(p,a.lang);const resolved=snap(a.lang);assert.ok(m.verifiedStudyAtoms(d,resolved).has(a.atomId));assert.ok(m.topicTargetGate(d,a.key,resolved).reason);assert.equal(m.verifiedStandardStudyAtoms(d,resolved).size,0);assert.equal(resolved.xp,0);
 }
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

test('Guarded legacy Japanese いいえ keeps the approved text-only topic fingerprint; its old audio remains explicitly ineligible',()=>{
 const d=read('ja'),id='いいえ',key='ja|greeting|'+id,a=d.atoms[id];assert.ok(a.audioReview,'guard must not be cleared');assert.equal(m.getExamAtomAudioPath(a,'ja'),null);
 const p=clean('ja'),r=m.resolveTopicAnchor(d,key),f=JSON.parse(fs.readFileSync('tests/fixtures/topic-expansion-fingerprints.json','utf8')).rows.find(x=>x.key===key);assert.ok(r);assert.equal(createHash('sha256').update(r.fingerprint).digest('hex'),f.sha256);
 assert.equal(m.topicTargetGate(d,key,p).reason,null);const q=attempt(d,key,'ja',id);assert.equal(q.xp,0);assert.ok(m.verifiedStudyAtoms(d,q).has(id));assert.ok(!m.verifiedStandardStudyAtoms(d,q).has(id));assert.ok(!m.getMasteredExamIds(d,q,4).includes(id));assert.ok(a.audioReview);
});
