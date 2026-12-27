import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/studySession';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const { readLearningDraft, saveLearningDraft, clearLearningDraft, clearLearningDrafts, initialStudyIndex, readStudyPhonetics, saveStudyPhonetics, clearStudyPhonetics, audioRateOptions } = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const makeStorage = () => {
  const data = new Map();
  return {get length(){return data.size;},key(i){return [...data.keys()][i]??null;},getItem(k){return data.get(k)??null;},
    setItem(k,v){data.set(k,String(v));},removeItem(k){data.delete(k);},clear(){data.clear();}};
};
const lesson={id:'zh:r1:t1:u1',w:['一','二','三']};
const noMastered=new Set();
test('a partially studied word and teaching position persist per profile and book, not mastery', ()=>{
  globalThis.localStorage=makeStorage();
  const draft={selectedIdx:1,lockedWords:{一:true},phase:'learn'};
  saveLearningDraft('default','zh',lesson,draft);
  assert.deepEqual(readLearningDraft('default','zh',lesson,noMastered),draft);
  assert.equal(readLearningDraft('other','zh',lesson,noMastered),null);
  assert.equal(readLearningDraft('default','ja',lesson,noMastered),null);
  assert.equal(localStorage.length,1);
  assert.match(localStorage.key(0),/^moc-thu-study-draft-v1:/);
  assert.equal(localStorage.getItem(localStorage.key(0)).includes('verifiedAtoms'),false);
});
test('modified curriculum and invalid persisted draft cannot skip unlearned words or grant a ready quiz', ()=>{
  globalThis.localStorage=makeStorage();
  saveLearningDraft('default','zh',lesson,{selectedIdx:2,lockedWords:{三:true},phase:'ready'});
  assert.deepEqual(readLearningDraft('default','zh',lesson,noMastered),{selectedIdx:0,lockedWords:{},phase:'learn'});
  assert.equal(readLearningDraft('default','zh',{...lesson,w:['一','三','二']},noMastered),null);
  localStorage.setItem(localStorage.key(0),'not-json');
  assert.equal(readLearningDraft('default','zh',lesson,noMastered),null);
});
test('returning from interrupted quiz restores teaching-ready navigation, but never answer or XP state', ()=>{
  globalThis.localStorage=makeStorage();
  const draft={selectedIdx:2,lockedWords:{一:true,二:true,三:true},phase:'ready'};
  saveLearningDraft('default','zh',lesson,draft);
  assert.deepEqual(readLearningDraft('default','zh',lesson,noMastered),draft);
  const raw=JSON.parse(localStorage.getItem(localStorage.key(0)));
  assert.deepEqual(Object.keys(raw).sort(),['locked','phase','selectedIdx','words']);
});
test('scoped reset removes only selected lesson or profile-language drafts', ()=>{
  globalThis.localStorage=makeStorage();
  const draft={selectedIdx:1,lockedWords:{一:true},phase:'learn'};
  const second={...lesson,id:'zh:r1:t1:u2'};
  for(const pair of [['default','zh',lesson],['default','zh',second],['other','zh',lesson],['default','ja',lesson]]) saveLearningDraft(...pair,draft);
  clearLearningDraft('default','zh',lesson);
  assert.equal(readLearningDraft('default','zh',lesson,noMastered),null);
  assert.ok(readLearningDraft('default','zh',second,noMastered));
  clearLearningDrafts('default','zh');
  assert.equal(readLearningDraft('default','zh',second,noMastered),null);
  assert.ok(readLearningDraft('other','zh',lesson,noMastered));
  assert.ok(readLearningDraft('default','ja',lesson,noMastered));
});
test('exact search focuses searched word only when earlier words are eligible; explicit replay starts first', ()=>{
  const draft={selectedIdx:1,lockedWords:{一:true},phase:'learn'};
  assert.equal(initialStudyIndex(lesson,'二',null,new Set(['一','二','三'])),1);
  assert.equal(initialStudyIndex(lesson,'三',null,noMastered),0);
  assert.equal(initialStudyIndex(lesson,'二',draft,noMastered),1);
  assert.equal(initialStudyIndex(lesson,'三',draft,noMastered),1);
  assert.equal(initialStudyIndex(lesson,'三',draft,new Set(lesson.w),true),0);
});
test('phonetics preference is persistent and isolated; one set of rate presets handles 1x and old custom pace', ()=>{
  globalThis.localStorage=makeStorage();
  assert.equal(readStudyPhonetics('default','zh'),true);
  saveStudyPhonetics('default','zh',false);
  assert.equal(readStudyPhonetics('default','zh'),false);
  assert.equal(readStudyPhonetics('other','zh'),true);
  assert.equal(readStudyPhonetics('default','ja'),true);
  clearStudyPhonetics('default','zh');
  assert.equal(readStudyPhonetics('default','zh'),true);
  assert.deepEqual(audioRateOptions(1),[0.58,0.7,0.85,1]);
  assert.deepEqual(audioRateOptions(0.68),[0.58,0.68,0.7,0.85,1]);
});

test('Practice answers do not disclose an answer key through pre-answer DOM attributes',()=>{
 const ui=fs.readFileSync('src/book/LessonSpread.tsx','utf8');
 assert.doesNotMatch(ui,/data-correct\s*=/);assert.doesNotMatch(ui,/data-testid=\{`(?:lock|quiz)-opt-\$\{opt\.value\}`\}/);
 assert.match(ui,/learnLockOptions\.map\(\(opt, optIdx\) =>/);assert.match(ui,/data-testid=\{`lock-opt-\$\{optIdx\}`\}/);assert.match(ui,/data-testid=\{`quiz-opt-\$\{oIdx\}`\}/);
 // No change to learning/scoring or legitimate feedback once an answer is given.
 assert.match(ui,/const isCorrectDone = isCurLocked && opt\.correct/);assert.match(ui,/const stateCls = !answered/);assert.match(ui,/onClick=\{\(\) => handleSelectQuizOption\(opt\.value, opt\.correct\)\}/);assert.match(ui,/if \(opt\.correct\) \{/);
 const exam=fs.readFileSync('src/book/ExamCertPanel.tsx','utf8');assert.doesNotMatch(exam,/data-correct\s*=/);assert.match(exam,/data-testid=\{'exam-opt-' \+ idx\}/);
});
