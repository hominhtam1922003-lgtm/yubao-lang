import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {build} from 'esbuild';
const modules="export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/progressionPresentation';export * from './src/core/storageOwner';export * from './src/core/resumeStore';";
const b=await build({stdin:{contents:modules,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'],books=Object.fromEntries(langs.map(l=>[l,JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json'))])),blank=()=>m.decodeProgressSnapshot({});
const curated=(c,l)=>l.w.some(id=>c.atoms[id].studyDistractors);
function reachable(c){
 const known=new Set,done=new Set,memo=new Map;let changed=true;
 while(changed){changed=false;for(const l of c.lessons){if(done.has(l.id)||m.lessonStructuralIssue(c,l,memo))continue;if(!l.w.every(id=>m.exactComponents(c,id)?.every(p=>known.has(p))))continue;done.add(l.id);for(const id of l.w)known.add(id);changed=true;}}
 return {known,done};
}
function prior(c,l){const r=reachable(c),verifiedAtoms=[...r.known].filter(id=>!l.w.includes(id));return {...blank(),verifiedAtoms,completedLessonIds:[...r.done].filter(id=>id!==l.id),reassessedSenseKeys:verifiedAtoms.flatMap(id=>c.atoms[id].senseReview==='corrected-meaning-needs-reassessment'?[JSON.stringify([id,c.atoms[id].v,c.atoms[id].p])]:[])}}
function fixture(lang){
 const map=new Map([['moc-thu-owner-schema-v2','legacy-quarantined']]);globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 m.initializeStorageOwner();m.setStorageOwner(null);m.setActiveProgressProfileId('default');return {map,key:m.storageKeyForLang(lang,'default')};
}
test('all8 actual corpus: 49 curated lessons, 29 existing cold dead ends become explicit locked, all relevant route, unrelated roots unchanged',()=>{
 let total=0,blocked=0,routes=0;
 for(const lang of langs){const c=books[lang],p=blank(),known=m.verifiedStudyAtoms(c,p),ev=m.evaluateLessons(c,p,'ring-wave'),ui=m.describeCurriculumStatus(c,p,ev,'ring-wave');
  for(const l of c.lessons.filter(l=>curated(c,l))){
   total++;const q=m.buildZeroLeakQuiz(c,l,{masteredAtomIds:m.quizMasteredForLesson(c,l,p)}),component=m.lessonPrerequisiteIssue(c,l,known),need=m.quizDonorReadinessForProgress(c,l,p);
   if(!component&&q.length===0){blocked++;assert.equal(need.ready,false);assert.equal(ev.statusByLesson.get(l.id),'locked');assert.equal(ev.lockReasonByLesson.get(l.id),m.QUIZ_DONOR_REQUIRED);assert.equal(ui.classify(l),'prerequisite');assert.match(ui.lockMessage(l),/từ liên quan/);
    const f=ui.foundationFor(l);assert(f,lang+':'+l.id);routes++;assert.equal(ui.routeLabel(l),'Học bài liên quan');assert.notEqual(f.id,l.id);assert(f.u<l.u&&f.r<=l.r&&f.t<=l.t);assert(f.w.some(id=>need.candidateIds.includes(id)));assert.equal(m.studyGate(c,f,known,ev.statusByLesson),null);
   }
  }
  for(const l of c.lessons.filter(l=>!curated(c,l)&&!m.lessonPrerequisiteIssue(c,l,known)))assert(['active','available'].includes(ev.statusByLesson.get(l.id)),lang+l.id);
 }
 assert.equal(total,49);assert.equal(blocked,29);assert.equal(routes,29);
});
test('all49 actual lessons ideal legitimate prior evidence full quiz, no unknown choice/tiles and canonical route',()=>{
 let count=0;
 for(const c of Object.values(books))for(const l of c.lessons.filter(l=>curated(c,l))){count++;const p=prior(c,l),known=m.verifiedStudyAtoms(c,p),quizKnown=m.quizMasteredForLesson(c,l,p,known),r=m.curatedQuizDonorReadiness(c,l,quizKnown),q=m.buildZeroLeakQuiz(c,l,{masteredAtomIds:quizKnown});
 assert(r.ready,l.id);assert.equal(q.length,2*l.w.length,l.id);assert(q.every(x=>x.options.every(o=>l.w.includes(o.value)||quizKnown.has(o.value))&&(x.composeTiles??[]).every(t=>quizKnown.has(t.char))));
 }
 assert.equal(count,49);
});
test('actual JA greeting いいえ cold locked, actual related donor completion unlocks only with legitimate enough meanings',()=>{
 const c=books.ja,l=c.lessons.find(x=>x.id==='ja:r1:t1:repair-no'),f=fixture('ja'),p=()=>m.loadProgress('ja');assert(l);
 let ev=m.evaluateLessons(c,p(),'ring-wave');assert.equal(ev.statusByLesson.get(l.id),'locked');assert.equal(m.completePersistedLesson(c,l,'ring-wave','default','ja').ok,false);
 let steps=0;
 while(!m.quizDonorReadinessForProgress(c,l,p()).ready&&steps<8){const ui=m.describeCurriculumStatus(c,p(),ev,'ring-wave'),next=ui.foundationFor(l);assert(next,'missing earlier donor');assert(next.w.some(id=>c.atoms[l.w[0]].studyDistractors.includes(id)));assert(m.completePersistedLesson(c,next,'ring-wave','default','ja').ok);steps++;ev=m.evaluateLessons(c,p(),'ring-wave');}
 assert(steps>0&&steps<=8);assert(m.quizDonorReadinessForProgress(c,l,p()).ready);assert.equal(m.studyGate(c,l,m.verifiedStudyAtoms(c,p()),ev.statusByLesson),null);
 const actual=m.buildZeroLeakQuiz(c,l,{masteredAtomIds:m.quizMasteredForLesson(c,l,p())});assert.equal(actual.length,2);assert(actual.every(q=>q.options.every(o=>o.value===l.w[0]||m.quizMasteredForLesson(c,l,p()).has(o.value))));
});
test('raw IDs and only one distinct meaning never unlock; real demotion blocks again',()=>{
 const c=books.ja,l=c.lessons.find(x=>x.id==='ja:r1:t1:repair-no'),ids=c.atoms[l.w[0]].studyDistractors;
 const fake={...blank(),verifiedAtoms:ids};assert.equal(m.quizDonorReadinessForProgress(c,l,fake).ready,false);
 const first=ids[0],member=c.lessons.find(x=>x.w.includes(first)),one={...blank(),verifiedAtoms:[first],completedLessonIds:[member.id]};assert.equal(m.quizDonorReadinessForProgress(c,l,one).ready,false);
 const full=prior(c,l);assert(m.quizDonorReadinessForProgress(c,l,full).ready);
 const demoted={...full,demotedAtoms:ids};assert(!m.quizDonorReadinessForProgress(c,l,demoted).ready);
 assert.equal(m.evaluateLessons(c,demoted,'full-tree').statusByLesson.get(l.id),'locked');
});
test('legacy verified/due history retained when donor demotion prevents replay, no extra XP or full lesson loss',()=>{
 const c=books.ja,l=c.lessons.find(x=>x.id==='ja:r1:t1:repair-no'),p={...blank(),verifiedAtoms:[...l.w],completedLessonIds:[l.id],xp:30};
 const ev=m.evaluateLessons(c,p,'ring-wave'),ui=m.describeCurriculumStatus(c,p,ev,'ring-wave');assert.equal(ev.statusByLesson.get(l.id),'verified');assert.equal(ui.verifiedCount,1);assert(ui.verifiedReviewIds.includes(l.w[0]));assert.equal(ui.classify(l),'prerequisite');
 assert.equal(m.completeLesson(p,l,'ja',c,false),p);const f=fixture('ja');f.map.set(f.key,JSON.stringify(p));assert.equal(m.completePersistedLesson(c,l,'ring-wave','default','ja').ok,false);assert.equal(m.loadProgress('ja').xp,30);
});
test('reviewed exact typed singleton policy still works; no generic singleton bypass',()=>{
 const c=books.en,l=c.lessons.find(x=>x.id==='en:r1:t1:coverage-school'),q=m.buildZeroLeakQuiz(c,l,{masteredAtomIds:[]});
 assert(m.isCoverageSingletonTypedLesson(c,l));assert(m.curatedQuizDonorReadiness(c,l,new Set()).ready);assert.equal(q.length,2);assert(q.every(x=>x.mandatoryTyping));
 const j=books.ja,t=j.lessons.find(x=>x.id==='ja:r1:t1:repair-no');assert(!m.isCoverageSingletonTypedLesson(j,t));assert.equal(m.buildZeroLeakQuiz(j,t,{masteredAtomIds:[]}).length,0);
});
test('new reviewed FR le délai draft in memory follows same actual gate; no data changes',()=>{
 const c=books.fr,id='le délai',l={"id":"r1-t1-u579","r":1,"t":1,"u":631,"tu":579,"w":["le délai"],"bt":"root","br":[],"th":"time"};
 const atom={"r":1,"t":1,"p":"/lə delɛ/","v":"thời hạn phải hoàn thành","th":["time"],"parts":[],"studyDistractors":["le matin","le soir","la nuit"],"a":"","mc":"free","prod":0,"up":[],"audioReview":"needs-phonetic-verification","hv":"Từ vựng độc lập","rad":"Một đơn vị từ vựng độc lập."};
 const draft={...c,atoms:{...c.atoms,[id]:atom},lessons:[...c.lessons,l]},p=blank(),ev=m.evaluateLessons(draft,p,'ring-wave'),ui=m.describeCurriculumStatus(draft,p,ev,'ring-wave');assert.equal(ev.statusByLesson.get(l.id),'locked');assert(ui.foundationFor(l).w.some(x=>atom.studyDistractors.includes(x)));assert.equal(m.buildZeroLeakQuiz(draft,l,{masteredAtomIds:[]}).length,0);
 const full=prior(draft,l),known=m.quizMasteredForLesson(draft,l,full);assert(m.curatedQuizDonorReadiness(draft,l,known).ready);assert.equal(m.buildZeroLeakQuiz(draft,l,{masteredAtomIds:known}).length,2);assert(!Object.hasOwn(c.atoms,id));
});
test('duplicate donor meaning or no verified earlier donor route fail closed, unrelated recommendation is never reused',()=>{
 const c=books.ja,l=c.lessons.find(x=>x.id==='ja:r1:t1:repair-no'),id=l.w[0],donors=c.atoms[id].studyDistractors;
 const modified={...c,atoms:{...c.atoms,[donors[1]]:{...c.atoms[donors[1]],v:c.atoms[donors[0]].v}}};assert(!m.curatedQuizDonorReadiness(modified,l,new Set(donors.slice(0,2))).ready);
 const impossible={...c,atoms:{...c.atoms,[id]:{...c.atoms[id],studyDistractors:['__unknown_missing__']}}},ev=m.evaluateLessons(impossible,blank(),'ring-wave'),ui=m.describeCurriculumStatus(impossible,blank(),ev,'ring-wave');assert(ui.nextSafe);assert.equal(ui.foundationFor(l),null);assert.equal(ui.classify(l),'prerequisite');
});
test('cut actual zero-quiz CTA, correct locked banner uses exact foundation only, preserve theme goal',()=>{
 const lesson=fs.readFileSync('src/book/LessonSpread.tsx','utf8'),toc=fs.readFileSync('src/book/TableOfContentsSpread.tsx','utf8'),app=fs.readFileSync('src/App.tsx','utf8');
 assert.match(lesson,/quizReady=baseQuestions.length>=lesson.w.length\*2/);assert.match(lesson,/data-testid="quiz-readiness-blocked"/);assert.match(lesson,/!quizReady\?quizBlockedControl:/);assert.match(lesson,/!quizReady \? quizBlockedControl :/);assert.match(lesson,/if \(baseQuestions.length < lesson.w.length \* 2\) \{setMobilePane\(\x27practice\x27\);return;\}/);
 assert.match(toc,/data-testid="btn-lock-foundation" onClick=\{\(\) => onOpenLesson\(lockedFoundation\)\}/);assert(!/data-testid="btn-lock-foundation"[^\n]*onOpenLesson\(nextLesson\)/.test(toc));assert.match(toc,/data-testid="btn-theme-donor"/);
 assert.match(app,/quizDonorReadinessForProgress\(corpus,lesson,freshProgress\)\.ready/);
});
test('all8 fixed-point real donor progression retains every formerly structurally reachable lesson; no circular new locks',()=>{
 for(const l of langs){const c=books[l],baseline=reachable(c),known=new Set,done=new Set,memo=new Map;let changed=true;
  while(changed){changed=false;for(const lesson of c.lessons){if(done.has(lesson.id)||m.lessonStructuralIssue(c,lesson,memo)||!lesson.w.every(id=>m.exactComponents(c,id)?.every(p=>known.has(p))))continue;
   if(curated(c,lesson)&&!m.curatedQuizDonorReadiness(c,lesson,known).ready)continue;
   done.add(lesson.id);for(const w of lesson.w)known.add(w);changed=true;
  }}
  assert.deepEqual([...done].sort(),[...baseline.done].sort(),l+' actual fixed-point reachability');
  assert.deepEqual([...known].sort(),[...baseline.known].sort(),l+' actual atom reachability');
 }
});
test('stored unfinished curated target reports related route, not fake review or generic next, and original target resumes after genuine donors',()=>{
 const c=books.ja,l=c.lessons.find(x=>x.id==='ja:r1:t1:repair-no'),p=blank(),ev=m.evaluateLessons(c,p,'ring-wave'),resume=m.resolveLastOpenLesson(c,p,ev,l.id);assert.equal(resume.lesson,null);assert.equal(resume.blocked.id,l.id);
 const ui=m.describeCurriculumStatus(c,p,ev,'ring-wave'),notice=ui.resumeNotice(resume.blocked);assert(notice.foundation);assert.match(notice.route,/bài liên quan/);assert(notice.foundation.w.some(w=>c.atoms[l.w[0]].studyDistractors.includes(w)));
 const full=prior(c,l),res=m.resolveLastOpenLesson(c,full,m.evaluateLessons(c,full,'ring-wave'),l.id);assert.equal(res.lesson.id,l.id);
});
