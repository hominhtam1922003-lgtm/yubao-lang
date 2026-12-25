import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function load(rel) {
  const out = await build({ entryPoints: [path.join(root, rel)], bundle: true, format: 'esm', platform: 'node', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
}
const integrity = await load('src/core/lessonIntegrity.ts');
const {buildZeroLeakQuiz, migrateProgressAtomIds} = await load('src/core/worldStore.ts');
const atom = (t, v, opts={}) => ({t,v,p:v,...opts});
const a = {id:'a', t:1,r:1,u:1,tu:1,w:['one'],br:[]};
const b = {id:'b', t:1,r:1,u:2,tu:2,w:['two'],br:['one']};
const c = {id:'c', t:2,r:1,u:3,tu:1,w:['one two'],br:['one','two']};
const corpus = {lang:'en', atoms:{one:atom(1,'mot'),two:atom(1,'hai',{th:['travel']}),'one two':atom(2,'mot hai',{parts:['one','two'],th:['travel']}),'future':atom(1,'future')},lessons:[a,b,c]};
test('strict study gate: incoming upcoming and provisional/forged mastery cannot bypass prerequisite', () => {
  const statuses = new Map([['a','active'],['b','upcoming'],['c','verified']]);
  const learned = integrity.masteredAtoms({verifiedAtoms:['one','two'],demotedAtoms:['two']});
  assert.deepEqual([...learned], ['one']);
  assert.ok(integrity.studyGate(corpus, b, learned, statuses));
  assert.ok(integrity.studyGate(corpus, c, learned, statuses));
  assert.equal(integrity.studyGate(corpus, c, new Set(['one','two']), statuses), null);
  assert.equal(integrity.exactComponents(corpus,'one two').length,2);
});
test('theme planner never bypasses prerequisites and labels foundation separately', () => {
  let statuses = new Map([['a','active'],['b','upcoming'],['c','locked']]);
  let p = integrity.planThemeLessons(corpus,'travel',new Set(),statuses,'ring-wave');
  assert.equal(p.starterLesson,null); assert.equal(p.foundationLesson.id,'a');
  statuses = new Map([['a','verified'],['b','active'],['c','locked']]);
  p = integrity.planThemeLessons(corpus,'travel',new Set(['one']),statuses,'ring-wave');
  assert.equal(p.starterLesson.id,'b'); assert.equal(p.matchCount,2);
});
test('safe sentence exact lexical proof: reject known future and unknown; preserve approved target', () => {
  assert.equal(integrity.inspectSentence(corpus,'one two',new Set(['one'])).safe,false);
  assert.equal(integrity.inspectSentence(corpus,'one two',new Set(['one','two'])).safe,true);
  assert.equal(integrity.inspectSentence(corpus,'one mystery',new Set(['one'])).safe,false);
});
test('all eight actual corpora: quiz answer choices and composition tiles use only actual mastered + taught current IDs', {timeout:180000}, () => {
  let total = 0;
  for (const lang of ['zh','en','en-AU','ja','ko','th','de','fr']) {
    const corpus=JSON.parse(fs.readFileSync(path.join(root,'public/data',lang+'-world-compiled.json'),'utf8'));
    const learned = new Set();
    for(const lesson of corpus.lessons){
      // Deliberately retain gaps in prior knowledge: index cannot substitute for mastery.
      const allowed = new Set([...learned,...lesson.w]);
      for(const ageGroup of ['kid','adult']){
        const quiz=buildZeroLeakQuiz(corpus,lesson,{ageGroup,masteredAtomIds:learned});
        assert.equal(quiz.length,lesson.w.length*2);
        for(const q of quiz){
          total++;
          assert.ok(lesson.w.includes(q.atomId));
          assert.ok(q.options.every(o=>allowed.has(o.value)), lang+' future option '+lesson.id);
          if(q.composeTiles) assert.ok(q.composeTiles.every(t=>learned.has(t.char)),lang+' future tile '+lesson.id);
          if(q.clozeSentence){
            assert.equal(integrity.inspectSentence(corpus,q.clozeSentence.fullZh,allowed).safe,true);
            assert.equal(q.clozeSentence.maskedPinyin,'');
          }
        }
      }
      if(lesson.u % 3===0) lesson.w.forEach(w=>learned.add(w));
    }
  }
  // Existing public corpus is 30,452 atoms; two age groups and two questions per atom.
  assert.equal(total,121808);
});

test('public production preserves existing lowercase weekday progress until corpus deduplication ships', () => {
  const en = JSON.parse(fs.readFileSync(path.join(root, 'public/data/en-world-compiled.json'), 'utf8'));
  for (const id of ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']) {
    assert.ok(en.atoms[id] && en.atoms[id[0].toUpperCase()+id.slice(1)]);
  }
  const snapshot = {verifiedAtoms:['monday','Monday'], fsrsDueByAtom:{monday:'2026-12-25T00:00:00Z',Monday:'2026-12-26T00:00:00Z'}};
  assert.strictEqual(migrateProgressAtomIds(snapshot, 'en'), snapshot);
});