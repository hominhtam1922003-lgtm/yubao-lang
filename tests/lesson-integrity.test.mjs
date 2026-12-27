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
const {buildZeroLeakQuiz, cleanShortGloss, migrateProgressAtomIds, loadProgress, storageKeyForLang, setActiveProgressProfileId, confirmCanonicalEnglishCorpus, isCanonicalEnglishCorpus, getSavedProgressSummaryByLang} = await load('src/core/worldStore.ts');
const atom = (t, v, opts={}) => ({t,r:1,v,p:v,...opts});
const a = {id:'a', t:1,r:1,u:1,tu:1,w:['one'],br:[]};
const b = {id:'b', t:1,r:1,u:2,tu:2,w:['two'],br:['one']};
const c = {id:'c', t:2,r:1,u:3,tu:1,w:['one two'],br:['one','two']};
const corpus = {lang:'en', atoms:{one:atom(1,'mot'),two:atom(1,'hai',{th:['travel']}),'one two':atom(2,'mot hai',{parts:['one','two'],th:['travel']}),'future':atom(1,'future')},lessons:[a,b,c]};
test('strict study gate: incoming upcoming and provisional/forged mastery cannot bypass prerequisite', () => {
  const statuses = new Map([['a','active'],['b','available'],['c','verified']]);
  const learned = integrity.masteredAtoms({verifiedAtoms:['one','two'],demotedAtoms:['two']});
  assert.deepEqual([...learned], ['one']);
  assert.equal(integrity.studyGate(corpus, b, learned, statuses),null);
  assert.ok(integrity.studyGate(corpus, c, learned, statuses));
  assert.equal(integrity.studyGate(corpus, c, new Set(['one','two']), statuses), null);
  assert.equal(integrity.exactComponents(corpus,'one two').length,2);
});
test('theme planner never bypasses prerequisites and labels foundation separately', () => {
  let statuses = new Map([['a','active'],['b','available'],['c','locked']]);
  let p = integrity.planThemeLessons(corpus,'travel',new Set(),statuses,'ring-wave');
  assert.equal(p.starterLesson.id,'b'); assert.equal(p.foundationLesson,null);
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
  let total = 0, deferredQuestions = 0;
  const approved = [...JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/phase4-public.json'),'utf8')).approved,...JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/reachability-phase5-public.json'),'utf8')).repairs,...JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/reachability-phase6-public.json'),'utf8')).repairs,...JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/ja-lexical-phase8-public.json'),'utf8')).groups.flatMap(g=>g.records.map(q=>({...q,lang:'ja'})))];
  for (const lang of ['zh','en','en-AU','ja','ko','th','de','fr']) {
    const corpus=JSON.parse(fs.readFileSync(path.join(root,'public/data',lang+'-world-compiled.json'),'utf8'));
    const learned = new Set();
    for(const lesson of corpus.lessons){
      // Deliberately retain gaps in prior knowledge: index cannot substitute for mastery.
      const allowed = new Set([...learned,...lesson.w]);
      for(const ageGroup of ['kid','adult']){
        const quiz=buildZeroLeakQuiz(corpus,lesson,{ageGroup,masteredAtomIds:learned});
        const shouldDefer = lesson.w.some(id => {
          const a=corpus.atoms[id];if(!a.studyDistractors)return false;
          const target=cleanShortGloss(a.v).toLowerCase();
          const meanings=new Set(a.studyDistractors.filter(k=>learned.has(k)&&corpus.atoms[k]).map(k=>cleanShortGloss(corpus.atoms[k].v).toLowerCase()).filter(v=>v&&v!==target));
          return meanings.size<2 && approved.some(q=>q.lang===lang&&q.id===id);
        });
        if(shouldDefer){assert.equal(quiz.length,0,lang+' curated insufficient mastery '+lesson.id);deferredQuestions+=lesson.w.length*2;}
        else assert.equal(quiz.length,lesson.w.length*2);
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
  // 30,452 atoms; two age groups and two honest questions per atom, or explicit approved deferral.
  assert.equal(total+deferredQuestions,121836);
  assert.ok(deferredQuestions>0&&deferredQuestions<=approved.length*4);
});

test('public corpus deduplication and existing weekday progress migration ship together', () => {
  const en = JSON.parse(fs.readFileSync(path.join(root, 'public/data/en-world-compiled.json'), 'utf8'));
  for (const id of ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']) {
    assert.ok(!en.atoms[id] && en.atoms[id[0].toUpperCase()+id.slice(1)]);
    assert.ok(!en.lessons.some(l => l.w.includes(id)));
  }
  const snapshot = {
    verifiedAtoms:['monday','Monday','help'], provisionalAtoms:['sunday'], demotedAtoms:['friday'], bookmarkedAtoms:['tuesday'],
    completedLessonIds:['r3-t1-u637'], blitzRings:[], xp:60,
    fsrsDueByAtom:{monday:'2026-12-25T00:00:00Z',Monday:'2026-12-26T00:00:00Z'},
    fsrsCardsByAtom:{monday:{reps:5,due:'2026-12-25T00:00:00Z'},Monday:{reps:2,due:'2026-12-26T00:00:00Z'}},
    confusionPairs:{monday:{sunday:2},Monday:{Sunday:3}}, todayCompletedIds:['r3-t1-u637']
  };
  const migrated=migrateProgressAtomIds(snapshot,'en');
  assert.deepEqual(migrated.verifiedAtoms,['Monday','help']);
  assert.deepEqual(migrated.provisionalAtoms,['Sunday']);
  assert.deepEqual(migrated.demotedAtoms,['Friday']);
  assert.deepEqual(migrated.bookmarkedAtoms,['Tuesday']);
  assert.equal(migrated.fsrsDueByAtom.Monday,'2026-12-25T00:00:00Z');
  assert.equal(migrated.fsrsCardsByAtom.Monday.reps,5);
  assert.equal(migrated.confusionPairs.Monday.Sunday,5);
  assert.equal(migrated.xp,60);
  assert.deepEqual(migrated.completedLessonIds,snapshot.completedLessonIds);
  assert.deepEqual(migrateProgressAtomIds(migrated,'en'),migrated);
  assert.strictEqual(migrateProgressAtomIds(snapshot,'fr'),snapshot);
});
test('canonical corpus release cannot reuse the pre-migration service-worker data cache', () => {
  const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');
  const sw=fs.readFileSync(path.join(root,'public/sw.js'),'utf8');
  const revision=fs.readFileSync(path.join(root,'src/core/corpusRevision.ts'),'utf8');
  assert.match(app,/world-compiled\.json\?v=\$\{CORPUS_REVISION\}/);
  assert.match(revision,/CORPUS_REVISION = 'phase39-20261227-8632b94ce546'/);
  assert.match(app,/cache: 'no-cache'/);
  assert.match(app,/lang === 'en' && !isCanonicalEnglishCorpus\(data\)/);
  assert.match(app,/confirmCanonicalEnglishCorpus\(data\)/);
  const historicalSw=fs.readFileSync(path.join(root,'tests/fixtures/sw-prelaunch-public-before.js'),'utf8');
  assert.match(historicalSw,/CACHE_NAME = 'moc-thu-v51-tts-only-release-2026-12-course-exam'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction').replace('moc-thu-v57-tts-only-release-2026-12-completion-transaction','moc-thu-v56-tts-only-release-2026-12-progress-mutation').replace('moc-thu-v56-tts-only-release-2026-12-progress-mutation','moc-thu-v55-tts-only-release-2026-12-cover-auth').replace('moc-thu-v55-tts-only-release-2026-12-cover-auth','moc-thu-v54-tts-only-release-2026-12-scoped-erase').replace('moc-thu-v54-tts-only-release-2026-12-scoped-erase','moc-thu-v53-tts-only-release-2026-12-topic-resume').replace('moc-thu-v53-tts-only-release-2026-12-topic-resume','moc-thu-v52-tts-only-release-2026-12-prelaunch1'),/CACHE_NAME = 'moc-thu-v52-tts-only-release-2026-12-prelaunch1'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction').replace('moc-thu-v57-tts-only-release-2026-12-completion-transaction','moc-thu-v56-tts-only-release-2026-12-progress-mutation').replace('moc-thu-v56-tts-only-release-2026-12-progress-mutation','moc-thu-v55-tts-only-release-2026-12-cover-auth').replace('moc-thu-v55-tts-only-release-2026-12-cover-auth','moc-thu-v54-tts-only-release-2026-12-scoped-erase').replace('moc-thu-v54-tts-only-release-2026-12-scoped-erase','moc-thu-v53-tts-only-release-2026-12-topic-resume'),/CACHE_NAME = 'moc-thu-v53-tts-only-release-2026-12-topic-resume'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction').replace('moc-thu-v57-tts-only-release-2026-12-completion-transaction','moc-thu-v56-tts-only-release-2026-12-progress-mutation').replace('moc-thu-v56-tts-only-release-2026-12-progress-mutation','moc-thu-v55-tts-only-release-2026-12-cover-auth').replace('moc-thu-v55-tts-only-release-2026-12-cover-auth','moc-thu-v54-tts-only-release-2026-12-scoped-erase'),/CACHE_NAME = 'moc-thu-v54-tts-only-release-2026-12-scoped-erase'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction').replace('moc-thu-v57-tts-only-release-2026-12-completion-transaction','moc-thu-v56-tts-only-release-2026-12-progress-mutation').replace('moc-thu-v56-tts-only-release-2026-12-progress-mutation','moc-thu-v55-tts-only-release-2026-12-cover-auth'),/CACHE_NAME = 'moc-thu-v55-tts-only-release-2026-12-cover-auth'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction').replace('moc-thu-v57-tts-only-release-2026-12-completion-transaction','moc-thu-v56-tts-only-release-2026-12-progress-mutation'),/CACHE_NAME = 'moc-thu-v56-tts-only-release-2026-12-progress-mutation'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic').replace('moc-thu-v58-tts-only-release-2026-12-confusion-topic','moc-thu-v57-tts-only-release-2026-12-completion-transaction'),/CACHE_NAME = 'moc-thu-v57-tts-only-release-2026-12-completion-transaction'/);
  assert.match(sw.replace('moc-thu-v59-tts-only-release-2026-12-local-vault','moc-thu-v58-tts-only-release-2026-12-confusion-topic'),/CACHE_NAME = 'moc-thu-v58-tts-only-release-2026-12-confusion-topic'/);
  assert.match(sw,/CACHE_NAME = 'moc-thu-v59-tts-only-release-2026-12-local-vault'/);
  assert.match(sw,/AUDIO_CACHE_NAME = 'moc-thu-audio-v3-tts-only'/);
  assert.match(sw,/url\.searchParams\.has\('v'\)/);
  assert.match(sw,/MAX_AUDIO_CACHE_ENTRIES = 360/);
  assert.match(sw,/\.filter\(\(k\) => k !== CACHE_NAME && k !== AUDIO_CACHE_NAME\)/);
  assert.match(sw,/\.map\(\(k\) => caches\.delete\(k\)\)/);
});
test('returning learner migration writes only after verified canonical EN loads, exactly once, scoped to active profile', () => {
  const en=JSON.parse(fs.readFileSync(path.join(root,'public/data/en-world-compiled.json'),'utf8'));
  const stale={...en,audit:{...en.audit,closedTotal:4318},atoms:{...en.atoms,monday:en.atoms.Monday}};
  const before={verifiedAtoms:['monday','Monday','help'],provisionalAtoms:['sunday'],demotedAtoms:['friday'],bookmarkedAtoms:['tuesday'],
    completedLessonIds:['r3-t1-u637'],blitzRings:[],fsrsDueByAtom:{monday:'2026-12-25T00:00:00Z',Monday:'2026-12-26T00:00:00Z'},
    fsrsCardsByAtom:{monday:{reps:5,due:'2026-12-25T00:00:00Z'},Monday:{reps:2,due:'2026-12-26T00:00:00Z'}},
    confusionPairs:{monday:{sunday:2},Monday:{Sunday:3}},xp:60,activeDates:['2026-12-25'],todayDate:'2026-12-25',todayLessons:1,todayCompletedIds:['r3-t1-u637']};
  const priorGlobal=globalThis.localStorage;
  const active='returning-fixture',other='unrelated-fixture';
  const key=storageKeyForLang('en',active),otherKey=storageKeyForLang('en',other);
  const raw=JSON.stringify(before),store=new Map([[key,raw],[otherKey,raw]]);let writes=0;
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,v)},removeItem:k=>store.delete(k)};
  try {
    setActiveProgressProfileId(active);
    assert.deepEqual(loadProgress('en').verifiedAtoms,before.verifiedAtoms);
    getSavedProgressSummaryByLang();
    assert.equal(writes,0);
    assert.equal(isCanonicalEnglishCorpus(stale),false);
    assert.equal(confirmCanonicalEnglishCorpus(stale),false);
    assert.deepEqual(loadProgress('en').verifiedAtoms,before.verifiedAtoms);
    assert.equal(store.get(key),raw);assert.equal(writes,0);
    assert.equal(isCanonicalEnglishCorpus(en),true);
    assert.equal(confirmCanonicalEnglishCorpus(en),true);
    const migrated=loadProgress('en');
    assert.deepEqual(migrated.verifiedAtoms,['Monday','help']);
    assert.deepEqual(migrated.bookmarkedAtoms,['Tuesday']);
    assert.equal(migrated.fsrsDueByAtom.Monday,'2026-12-25T00:00:00Z');
    assert.equal(migrated.fsrsCardsByAtom.Monday.reps,5);
    assert.equal(migrated.confusionPairs.Monday.Sunday,5);
    assert.equal(migrated.xp,60);
    assert.equal(writes,1);
    assert.deepEqual(loadProgress('en'),migrated);assert.equal(writes,1);
    assert.equal(store.get(otherKey),raw);
    setActiveProgressProfileId(other);
    assert.deepEqual(loadProgress('en').verifiedAtoms,before.verifiedAtoms);
    assert.equal(store.get(otherKey),raw);assert.equal(writes,1);
  } finally {setActiveProgressProfileId('default');globalThis.localStorage=priorGlobal;}
});