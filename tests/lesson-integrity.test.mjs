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

test('study metadata: fresh actual English air retains POS without exposing later root or compounds', () => {
  const actual=JSON.parse(fs.readFileSync(path.join(root,'public/data/en-world-compiled.json'),'utf8'));
  assert.deepEqual(actual.lessons[0].w,['air','port','sun']);
  const first=actual.atoms.air, exposed=new Set(['air']);
  assert.match(first.rad,/airport, airplane/);
  assert.match(first.mn,/air \+ port = airport/);
  assert.deepEqual(integrity.studyWordMetadata(actual,first,exposed),{cognate:'Danh từ',structure:null,structureMeaning:null,mnemonic:null});
  assert.equal(integrity.safeStudyMetadata(actual,'air',exposed),'air');
  assert.equal(integrity.safeStudyMetadata(actual,'air port',exposed),null);
  assert.equal(integrity.safeStudyMetadata(actual,'air port',new Set(['air','port'])),'air port');
  assert.equal(integrity.safeStudyMetadata(actual,'airplane',new Set(['air','port','airport'])),null);
  assert.equal(integrity.safeStudyMetadata(actual,first.mn,new Set(['air','port','line','airport','airline'])),null,'unstructured mixed text still held');
});

test('study metadata: en-AU, German and French hold mixed text, preserve exact safe labels and attribution', () => {
  for(const [lang,current,future,gender,expected] of [
    ['en-AU','mate','gday','Danh từ','Danh từ'],
    ['de','Haus','Häuser','Giống trung (das)','Giống trung'],
    ['fr','maison','maisons','Giống cái (la)','Giống cái'],
  ]) {
    const sample={lang,atoms:{[current]:atom(1,'hiện tại'),[future]:atom(1,'sau')},radMeanings:{'Danh từ':future}};
    const known=new Set([current]);
    const metadata=integrity.studyWordMetadata(sample,{hv:gender,rad:'Danh từ',mn:current+' + '+future},known);
    assert.deepEqual(metadata,{cognate:expected,structure:'Danh từ',structureMeaning:null,mnemonic:null},lang);
    assert.equal(integrity.safeStudyMetadata(sample,'Wiktionary CC-BY-SA · Danh từ',known),'Wiktionary CC-BY-SA · Danh từ');
    assert.equal(integrity.safeStudyMetadata(sample,'Wiktionary CC-BY-SA · '+future,known),null);
    assert.equal(integrity.safeStudyMetadata(sample,'Danh từ: '+future,known),null);
    assert.equal(integrity.safeStudyMetadata(sample,current+' '+future,known),null);
    assert.equal(integrity.safeStudyMetadata(sample,current+' '+future,new Set([current,future])),current+' '+future);
    assert.equal(integrity.studyWordMetadata(sample,{rad:'Danh từ'},new Set([current,future])).structureMeaning,future);
  }
});

test('study metadata: per-script guard also covers raw annotations and radix meanings', () => {
  for(const [lang,current,future] of [['zh','一','二'],['ja','ねこ','とり'],['ko','가','나'],['th','ก','ข']]) {
    const sample={lang,atoms:{[current]:atom(1,'hiện tại'),[future]:atom(1,'sau')},radMeanings:{[current]:future}};
    const known=new Set([current]);
    assert.deepEqual(integrity.studyWordMetadata(sample,{hv:future,rad:current,mn:future},known),{cognate:null,structure:current,structureMeaning:null,mnemonic:null},lang);
    assert.equal(integrity.safeStudyMetadata(sample,'Danh từ',known),'Danh từ');
    assert.deepEqual(integrity.studyWordMetadata(sample,{hv:future,rad:current,mn:future},new Set([current,future])),{cognate:future,structure:current,structureMeaning:future,mnemonic:future},lang);
  }
});

test('study metadata: render uses one guarded source for chips and mnemonic, no raw fallback', () => {
  const src=fs.readFileSync(path.join(root,'src/book/LessonSpread.tsx'),'utf8');
  assert.match(src,/visibleMetadata = studyWordMetadata\(corpus, curAtom, exposureSet\)/);
  const from=src.indexOf('<div className="bk-meta-chips">');
  const to=src.indexOf('data-testid="word-mnemonic"',from);
  const fragment=src.slice(from,to);
  assert.ok(from>=0&&to>from);
  assert.doesNotMatch(fragment,/curAtom\.(?:hv|rad|mn)\b/);
  assert.match(fragment,/exactComponents\(corpus, curWordId\)/);
  assert.match(fragment,/parts\.every\(p => exposureSet\.has\(p\)\)/);
  assert.match(fragment,/safeStudyMetadata\(corpus, pa\?\.v\?\.split/);
  assert.match(fragment,/safeStudyMetadata\(corpus, curAtom\.v\.split/);
  // No change to existing example gate, which still checks current exposure.
  assert.match(src,/safeExample = Boolean\(isUsableExample\(curWordId, curAtom\).*inspectSentence\(corpus, curAtom\.ex\[0\], exposureSet\)\.safe\)/);
});

test('study metadata: actual first English quiz retry never reveals future airport, airline, passport or sunlight, preserves known label', () => {
  const actual=JSON.parse(fs.readFileSync(path.join(root,'public/data/en-world-compiled.json'),'utf8'));
  const lesson=actual.lessons[0];assert.deepEqual(lesson.w,['air','port','sun']);
  const qs=buildZeroLeakQuiz(actual,lesson,{ageGroup:'adult',masteredAtomIds:new Set()});
  assert.equal(qs.length,6);const allowed=new Set(lesson.w);
  const labels={phoneticLabel:'Đọc',cognateLabel:'Từ loại',structLabel:'Cấu tạo'};
  for(const q of qs){
    assert.ok(lesson.w.includes(q.atomId));
    assert.match(q.atom.mn,/(airport|pass\+port|sunlight)/);
    const hint=integrity.safeStudyRetryHint(actual,q.atom,allowed,false,labels);
    assert.ok(hint);assert.doesNotMatch(hint,/(airport|airline|airplane|passport|transport|sunlight|sunrise|Sunday|portare)/i);
    if(q.atomId==='air')assert.equal(hint,'Từ loại: Danh từ');
    const withReading=integrity.safeStudyRetryHint(actual,q.atom,allowed,true,labels);assert.ok(withReading.includes(q.atom.p));
  }
  const held=integrity.safeStudyRetryHint(actual,{mn:'future airport',hv:'airline',rad:'airplane'},allowed,false,labels);
  assert.equal(held,'Xem lại phần từ đang học rồi thử một lần nữa.');
});

test('study metadata: actual morph airport requires explicit known target and every verified constituent; known gloss retained and foreign metadata held', () => {
  const actual=JSON.parse(fs.readFileSync(path.join(root,'public/data/en-world-compiled.json'),'utf8'));
  assert.deepEqual(integrity.exactComponents(actual,'airport'),['air','port']);
  for(const ids of [['air'],['air','port'],['air','airport'],['port','airport']])assert.deepEqual(integrity.exposedStudyComponents(actual,'airport',new Set(ids)),[]);
  const known=new Set(['air','port','airport']);assert.deepEqual(integrity.exposedStudyComponents(actual,'airport',known),['air','port']);
  assert.equal(integrity.safeStudyMetadata(actual,actual.atoms.port.hv,known),null);
  assert.equal(integrity.safeStudyMetadata(actual,actual.atoms.airport.hv,known),null);
  assert.equal(integrity.safeStudyMetadata(actual,actual.atoms.airport.rad,known),'air + port');
  assert.equal(integrity.safeStudyPreviewGloss(actual,actual.atoms.air,known),'không khí');
  assert.equal(integrity.safeStudyPreviewGloss(actual,actual.atoms.port,known),'bến cảng');
  assert.equal(integrity.safeStudyPreviewGloss(actual,actual.atoms.airport,known),'sân bay');
  assert.equal(integrity.safeStudyPreviewGloss(actual,{v:'không khí airport airline'},known),null);
  const malformed={...actual,atoms:{...actual.atoms,airport:{...actual.atoms.airport,parts:['air','missing']}}};
  assert.deepEqual(integrity.exposedStudyComponents(malformed,'airport',known),[]);
});

test('study metadata: exact retry and morph render sinks all share the gate, no direct raw fallback or unverified graph traversal', () => {
  const src=fs.readFileSync(path.join(root,'src/book/LessonSpread.tsx'),'utf8');
  assert.match(src,/const hintText = safeStudyRetryHint\(corpus, q.atom, exposureSet, showOptionPinyin, meta\)/);
  assert.doesNotMatch(src,/q\.atom\.(?:mn|hv|rad)\b/);
  const morph=src.slice(src.indexOf('{/* Interactive Word Family'),src.indexOf('{/* Mobile CTA'));
  assert.ok(morph.length>1000);assert.match(morph,/visibleComponents\.map\(/);
  assert.match(morph,/safeStudyMetadata\(corpus, sub\?\.hv, exposureSet\)/);
  assert.match(morph,/safeStudyMetadata\(corpus, activeCompound\.hv, exposureSet\)/);
  assert.match(morph,/exposedStudyComponents\(corpus, activeCompoundId, exposureSet\)\.map/);
  assert.doesNotMatch(morph,/getAtomComponents\(|sub\?\.hv\s*\|\||activeCompound\.hv\s*\?/);
  assert.match(morph,/safeStudyPreviewGloss\(corpus, compAtom, exposureSet\)/);
});

// New test cases appended to the existing registered lesson-integrity suite.
function typingHarnessSource(ui,world){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a+' '+b);return s.slice(i,j);};
 return cut(ui,'function normalizeRecallInput','interface LessonSpreadProps')+
 cut(world,'export function exactTypedRecall','export interface QuizQuestion')+
 `\nexport function makeTypingHarness(state,corpus,input,ready=true){
 const quizQueue=state.quizQueue,qIdx=0,picked=state.picked,wrongAttempts=state.wrongAttempts,
   retryNeededRef={current:state.retryNeeded},typingCompositionRef={current:state.composing},
   typingAnswer=input,profile={audioRate:1},
   canAnswerListening=q=>q.kind!=='listen-to-hz'||ready,
   quizKey=q=>q.atomId,setPicked=value=>{state.picked=value},
   setCorrectCount=f=>{state.correctCount=f(state.correctCount)},playBookChime=()=>{},speak=()=>{},
   setShakeTick=()=>{},onRecordConfusion=(expected,wrong)=>state.confusions.push([expected,wrong]),
   setWrongAttempts=value=>{state.wrongAttempts=typeof value==='function'?value(state.wrongAttempts):value},
   setRequeueCount=f=>{state.requeueCount=f(state.requeueCount)},setQuizQueue=f=>{state.quizQueue=f(state.quizQueue)};
 `+cut(ui,'  const handleSelectQuizOption =','  const handleTapComposeTile =')+
 cut(ui,'  const handleSubmitTypingRecall =','  const startPractice =')+
 '\nreturn handleSubmitTypingRecall; }';
}
function typingState(id,atom,kind='vi-to-hz',mandatoryTyping=false){return {quizQueue:[{atomId:id,atom,kind,mandatoryTyping}],picked:null,wrongAttempts:[],retryNeeded:new Set(),composing:false,correctCount:0,confusions:[],requeueCount:0};}
function typingSubmit(makeTypingHarness,state,book,raw,ready=true){makeTypingHarness(state,book,raw,ready)({preventDefault(){}});return state;}
const frCollisionPairs=[['sur','sûr','r1-t1-u63','r1-t1-u123'],['la','là','r1-t1-u17','r1-t1-u139'],['porte','porté','r1-t1-u71','r2-t1-u259'],['ferme','fermé','r1-t1-u99','r2-t1-u236'],['manque','manqué','r1-t1-u108','r2-t1-u247'],['vide','vidé','r2-t1-u209','r4-t1-u554'],['lâche','lâché','r2-t1-u244','r3-t1-u381']];
const deCollisionPairs=[['schon','schön','r1-t1-u127','r1-t1-u94'],['zahlen','zählen','r2-t1-u163','r4-t1-u411']];
function assertRecallCases(makeTypingHarness,books,heldListening=false){
 for(const [lang,pairs] of [['fr',frCollisionPairs],['de',deCollisionPairs]])for(const [a,b,la,lb] of pairs){
  const book=books[lang];assert.ok(book.atoms[a]&&book.atoms[b]&&book.atoms[a].v!==book.atoms[b].v);
  assert.equal(book.lessons.find(l=>l.w.includes(a)).id,la);assert.equal(book.lessons.find(l=>l.w.includes(b)).id,lb);
  for(const [target,wrong] of [[a,b],[b,a]]){
   const q=book.atoms[target],s=typingState(target,q);
   typingSubmit(makeTypingHarness,s,book,wrong);assert.equal(s.correctCount,0,lang+' wrong written '+wrong+' -> '+target);assert.equal(s.picked,null);assert.deepEqual(s.wrongAttempts,[wrong]);
   typingSubmit(makeTypingHarness,s,book,target.normalize('NFD'));assert.equal(s.picked,target);assert.equal(s.correctCount,0,'retry never earns first-try credit');
   for(const raw of [target,target.normalize('NFD'),'  '+target.toUpperCase()+'  ']){
    const fresh=typingState(target,q);typingSubmit(makeTypingHarness,fresh,book,raw);assert.equal(fresh.correctCount,1,lang+' exact composed/decomposed optional spelling');assert.equal(fresh.picked,target);
   }
  }
 }
 for(const [lang,target,wrong] of [['fr','l’école','lécole'],['fr','le train','letrain'],['de','die Bahn','diebahn'],['en','ice cream','icecream'],['en-AU','co-operate','cooperate']]){
  const atom={p:wrong},book={lang,atoms:{[target]:atom,[wrong]:{p:wrong}}};
  const bad=typingState(target,atom);typingSubmit(makeTypingHarness,bad,book,wrong);assert.equal(bad.correctCount,0);assert.equal(bad.picked,null);
  const exact=typingState(target,atom);typingSubmit(makeTypingHarness,exact,book,target.replace(/ /g,'  ').toUpperCase());assert.equal(exact.correctCount,1);
 }
 for(const [lang,target,p,reading] of [['zh','一','yī','yi'],['ja','食べる','taberu','TABERU'],['ko','학교','hakgyo','hakgyo'],['th','มา','ma','ma']]){
  const atom={p},book={lang,atoms:{[target]:atom}};
  const pass=typingState(target,atom);typingSubmit(makeTypingHarness,pass,book,reading);assert.equal(pass.correctCount,1,lang+' existing optional approved reading mode');
  const known={...book,atoms:{...book.atoms,[reading]:{p:reading}}};const alias=typingState(target,atom);typingSubmit(makeTypingHarness,alias,known,reading);assert.equal(alias.correctCount,0);assert.equal(alias.picked,null);
  for(const flag of ['readingReview','audioReview']){const held={...atom,[flag]:'held'},s=typingState(target,held);typingSubmit(makeTypingHarness,s,{lang,atoms:{[target]:held}},reading);assert.equal(s.correctCount,0);assert.equal(s.picked,null);}
  const mandatory=typingState(target,atom,'vi-to-hz',true);typingSubmit(makeTypingHarness,mandatory,book,reading);assert.equal(mandatory.correctCount,0);assert.ok(mandatory.retryNeeded.has(target));
 }
 const exactAtom=books.fr.atoms['sûr'];
 for(const [raw,correct] of [['sur',false],['su\u0302r',true],['SÛR',false]]){
  const s=typingState('sûr',exactAtom,'vi-to-hz',true);typingSubmit(makeTypingHarness,s,books.fr,raw);assert.equal(s.correctCount,correct?1:0);assert.equal(s.picked,correct?'sûr':raw);
 }
 const composing=typingState('sûr',exactAtom);composing.composing=true;typingSubmit(makeTypingHarness,composing,books.fr,'sûr');assert.equal(composing.correctCount,0);assert.equal(composing.picked,null);
 if(heldListening){const s=typingState('sûr',exactAtom,'listen-to-hz');typingSubmit(makeTypingHarness,s,books.fr,'sûr',false);assert.equal(s.correctCount,0);assert.equal(s.picked,null);typingSubmit(makeTypingHarness,s,books.fr,'sûr',true);assert.equal(s.correctCount,1);}
}
test('optional spelling preserves exact accents and boundaries, known reading aliases cannot award wrong credit; mandatory unchanged',async()=>{
 const ui=fs.readFileSync(path.join(root,'src/book/LessonSpread.tsx'),'utf8'),world=fs.readFileSync(path.join(root,'src/core/worldStore.ts'),'utf8');
 const output=await build({stdin:{contents:typingHarnessSource(ui,world),loader:'ts'},format:'esm',platform:'node',write:false});
 const {makeTypingHarness}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'));
 const books=Object.fromEntries(['fr','de'].map(lang=>[lang,JSON.parse(fs.readFileSync(path.join(root,'public/data',lang+'-world-compiled.json'),'utf8'))]));
 assertRecallCases(makeTypingHarness,books,ui.includes('if (!canAnswerListening(q)) return;'));
 assert.match(ui,/const recallAnswerLabel = recallReadingAllowed \?/);
 assert.match(ui,/Phiên âm chỉ dùng để gợi nhớ phát âm; khi gõ cần đúng cách viết/);
 assert.match(ui,/aria-label=\{q.mandatoryTyping \|\| !recallReadingAllowed/);
 assert.match(ui,/placeholder=\{q.mandatoryTyping \|\| !recallReadingAllowed/);
 assert.match(ui,/q.mandatoryTyping \? exactTypedRecall\(raw,q.atomId\)/);
});
