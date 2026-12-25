import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {build} from 'esbuild';
const corpus=JSON.parse(fs.readFileSync('public/data/zh-world-compiled.json','utf8')),manifest=JSON.parse(fs.readFileSync('public/data/audio-manifest.json','utf8'));
const id='什么时候',lesson=corpus.lessons.find(l=>l.id==='zh:r1:t4:supp-when-01'),pos=corpus.lessons.indexOf(lesson),a=corpus.atoms[id];
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));}
const {exactComponents,lessonPrerequisiteIssue,studyGate,inspectSentence}=await mod('src/core/lessonIntegrity.ts'),{buildZeroLeakQuiz,evaluateLessons}=await mod('src/core/worldStore.ts'),{getExamAudioPath,getExamAtomAudioPath}=await mod('src/core/examEngine.ts');
test('ZH new atom has exact machine-verified clip, version token and provenance without human certification',()=>{
 assert.equal(a.a,'/audio/v1/zh/words/b66daa82f9c175a64f65.mp3?v=sp-b66daa82f9c1');
 const audio=fs.readFileSync('public'+a.a.split('?')[0]);
 assert.equal(audio.length,17708);assert.equal(crypto.createHash('sha256').update(audio).digest('hex'),'b66daa82f9c175a64f65b166a1d8d119e88ae6f8ef06251d3ced85cb4e0937e8');
 const m=manifest.files['b66daa82f9c175a64f65'];
 assert.equal(m.atomId,id);assert.equal(m.locale,'zh-CN');assert.equal(m.voiceId,'nanxu');assert.equal(m.model,'simba-3.5');assert.equal(m.reviewStatus,'NEEDS_HUMAN_REVIEW');
 assert.equal(m.transcriptVerification.base,id);assert.equal(m.transcriptVerification.turbo,id);assert.equal(m.transcriptVerification.nativeAccentToneVerified,false);
 assert.equal(getExamAudioPath(a.a,'zh'),a.a); // valid play path and version
 assert.equal(getExamAtomAudioPath(a,'zh'),null); // not scored until native review
});
test('ZH supplement preserves position, requires both earlier mastered units including topic mode',()=>{
 assert.equal(pos,180);assert.equal(lesson.u,4456);assert.equal(lesson.r,1);assert.equal(lesson.t,4);assert.deepEqual(exactComponents(corpus,id),['什么','时候']);
 assert.equal(corpus.lessons[pos-1].id,'zh:r1:t4:u180');
 assert.ok(lessonPrerequisiteIssue(corpus,lesson,new Set(['什么'])));
 assert.ok(lessonPrerequisiteIssue(corpus,lesson,new Set(['时候'])));
 assert.equal(lessonPrerequisiteIssue(corpus,lesson,new Set(['什么','时候'])),null);
 const prior=corpus.lessons.slice(0,pos),mastered=prior.flatMap(l=>l.w),complete=prior.map(l=>l.id);
 for(const missing of ['什么','时候',null]){
  const verifiedAtoms=mastered.filter(k=>k!==missing),snap={verifiedAtoms,provisionalAtoms:[],demotedAtoms:[],completedLessonIds:complete,blitzRings:[],fsrsDueByAtom:{},xp:0,activeDates:[],todayDate:'',todayLessons:0};
  const states=evaluateLessons(corpus,snap,'ring-wave').statusByLesson;
  if(missing)assert.ok(studyGate(corpus,lesson,new Set(verifiedAtoms),states));
  else assert.equal(studyGate(corpus,lesson,new Set(verifiedAtoms),states),null);
 }
});
test('ZH supplement quiz uses only current or mastered related words; example and nested composition match',()=>{
 const before=new Set(corpus.lessons.slice(0,pos).flatMap(l=>l.w)),allowed=new Set([...before,id]);
 assert.ok(inspectSentence(corpus,a.ex[0],allowed).safe);
 const q=buildZeroLeakQuiz(corpus,lesson,{ageGroup:'adult',masteredAtomIds:before});
 assert.equal(q.length,2);assert.ok(q[0].options.length>=3);assert.ok(q.every(x=>x.kind!=='listen-to-hz'));
 for(const z of q)assert.ok(z.options.every(o=>o.value===id||(before.has(o.value)&&a.studyDistractors.includes(o.value))));
 const c=q.find(x=>x.kind==='compose-word');assert.ok(c);assert.deepEqual(c.composeExpectedParts,['什么','时候']);assert.ok(c.composeTiles.every(t=>before.has(t.char)&&a.studyDistractors.includes(t.char)));
 const only=buildZeroLeakQuiz(corpus,lesson,{ageGroup:'adult',masteredAtomIds:new Set(['什么','时候'])});
 assert.equal(only.length,2);assert.equal(only[0].options.length,3);
 assert.deepEqual(buildZeroLeakQuiz(corpus,lesson,{ageGroup:'adult',masteredAtomIds:new Set(['什么'])}),[]);
 assert.ok(only.every(x=>x.options.every(o=>[id,'什么','时候'].includes(o.value))));
});
