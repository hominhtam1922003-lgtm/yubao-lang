import {historicalReadFileSync} from './fixtures/tts-policy-historical.mjs';
import {preJATailCorpus} from './fixtures/ja-tail-audio-legacy-view.mjs';
import {preCoverageCorpus,preCoverageManifestRaw} from './fixtures/coverage-audio-first-legacy-view.mjs';
import {roots11} from './fixtures/semantic-phase11-legacy-view.mjs';
import {character10,preCharacter10Corpus} from './fixtures/character-phase10-legacy-view.mjs';
import {preSemantic9Corpus,semantic9} from './fixtures/semantic-phase9-ten-legacy-view.mjs';
import {preAudioGuardCorpus,audioGuard} from './fixtures/audio-review-guard-16-legacy-view.mjs';
import test from 'node:test';
import {readPedagogicEvent,reversePedagogicSnapshot} from '../scripts/pedagogic-history.mjs';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';import {build} from 'esbuild';
import {normalizeThemeTags,unreviewedThemeTags,sharedThemeIds,validateTopicCatalog,summarizeTopicCatalog} from '../scripts/theme-integrity.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')),proof=read('tests/fixtures/topic-phase9-public.json'),manifest=read('public/data/library-manifest.json');
const load=l=>read('public/data/'+l+'-world-compiled.json'),sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex'),rawSha=b=>crypto.createHash('sha256').update(b).digest('hex'),omit=(o,keys)=>Object.fromEntries(Object.entries(o).filter(([k])=>!keys.includes(k)));
async function mod(entry){const out=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))}
const {atomMatchesTheme,lessonMatchesTheme,themeCoverage,verifiedThemeReviewIds,topicReviewMasteredAtoms,planThemeLessons,studyGate}=await mod('src/core/lessonIntegrity.ts');
const {evaluateLessons}=await mod('src/core/worldStore.ts');
test('All exact Phase9 30,450 atom non-theme fields, identities and 10,187 lesson IDs/order/coordinates/bridges, registry metadata unchanged',()=>{
 let total=0,lessons=0,pending=0,classified=0,complete=0;
 const event=readPedagogicEvent(),course=reversePedagogicSnapshot();const aliases=event.changes.filter(row=>row.id!==row.newId);assert.deepEqual(aliases.map(row=>[row.lang,row.id,row.newId]),[['de','die Mitglied','das Mitglied']]);
 for(const [lang,p] of Object.entries(proof.languages)){
  const actualCorpus=load(lang),historicalCorpus=JSON.parse(historicalReadFileSync('public/data/'+lang+'-world-compiled.json','utf8')),d=preAudioGuardCorpus(historicalCorpus),m=manifest.languages.find(x=>x.id===lang),actual=validateTopicCatalog(actualCorpus);
  assert.equal(rawSha(JSON.stringify(preCoverageCorpus(preJATailCorpus(historicalCorpus)))),roots11.languages[lang]?.afterSHA??character10.languages[lang]?.afterSHA??semantic9.languages[lang]?.afterSHA??audioGuard.corpora[lang].afterSHA);assert.equal(rawSha(JSON.stringify(d)),p.afterSHA);
  assert.equal(sha(Object.keys(d.atoms)),p.identityDigest);
  assert.equal(sha(Object.entries(d.atoms).map(([id,a])=>[id,omit(a,['th','themeReview'])])),p.nonThemeAtomDigest);
  assert.equal(sha(d.lessons.map(l=>omit(l,['th']))),p.nonThemeLessonsDigest);
  assert.equal(sha(d.themes.map(t=>omit(t,['wordCount','lessonCount']))),p.nonThemeRegistryDigest);
  assert.equal(sha(omit(d,['atoms','lessons','themes'])),p.nonThemeCorpusDigest);
  assert.deepEqual(validateTopicCatalog(d),p.after);assert.deepEqual(themeCoverage(actualCorpus),{classified:actual.classified,unclassified:actual.unclassified,pendingVerification:actual.pending});
  assert.deepEqual(m.themeCoverage,{classified:actual.classified,unclassified:actual.unclassified,pendingVerification:actual.pending,fullLessons:actual.full,mixedOrUnclassifiedLessons:actual.mixed});
  for(const t of actualCorpus.themes){assert.equal(t.wordCount,Object.keys(actualCorpus.atoms).filter(id=>atomMatchesTheme(actualCorpus,id,t.id)).length);assert.equal(t.lessonCount,actualCorpus.lessons.filter(l=>lessonMatchesTheme(actualCorpus,l,t.id)).length);}
  for(const l of d.lessons)if(l.th)assert.ok(lessonMatchesTheme(d,l,l.th));
  const preCourse=course.corpora[lang]?JSON.parse(course.corpora[lang]):actualCorpus;
  for(const [id] of p.pending){const old=d.atoms[id];assert.deepEqual(old.th,[]);assert.equal(old.themeReview,'needs-theme-verification');const rename=aliases.find(row=>row.lang===lang&&row.id===id),a=actualCorpus.atoms[rename?.newId??id];assert.ok(a,lang+' current pending '+id);if(rename){assert.ok(!actualCorpus.atoms[id]);assert.deepEqual(preCourse.atoms[id],rename.before);assert.deepEqual(a,rename.after);}assert.deepEqual(a.th,[]);assert.equal(a.themeReview,'needs-theme-verification');}
  total+=Object.keys(actualCorpus.atoms).length;lessons+=actualCorpus.lessons.length;classified+=actual.classified;pending+=actual.pending;complete+=actual.full;
 }
 assert.deepEqual([total,lessons,classified,pending,complete],[30459,10196,18009,12450,1644]);assert.equal(manifest.verificationPolicy.themePendingVerification,12450);
 assert.equal(proof.expectedTotals.lessonPrimaryChanges,8478);assert.equal(proof.held.length,46);assert.equal(proof.protected.length,30);
});
test('47 exact verified anchors remain tagged; 46 source collisions and 30 Phase7/8 protected records retain their existing topic labels',()=>{
 assert.equal(proof.anchors.length,47);
 const historic=Object.fromEntries(Object.keys(semantic9.languages).map(l=>[l,preSemantic9Corpus(load(l))]));
 for(const q of proof.anchors){const a=load(q.lang).atoms[q.id];assert.equal(historic[q.lang]?.atoms[q.id].v??preCharacter10Corpus(load(q.lang)).atoms[q.id].v,q.expectedGloss);assert.deepEqual(a.th,q.after);assert.ok(!a.themeReview&&q.source.startsWith('https://'));}
 for(const q of [...proof.held,...proof.protected]){const a=load(q.lang).atoms[q.id];assert.deepEqual(a.th,q.existingTags??q.tags);assert.ok(!a.themeReview);}
 const a=load('en').atoms.medicine;assert.deepEqual(a.th,[]);assert.equal(a.themeReview,'needs-theme-verification');assert.equal(a.senseReview,'corrected-meaning-needs-reassessment');assert.match(a.v,/thuốc chữa bệnh.*y học/);
});
test('Actual topic matches count only all-member lessons, mixed known-word review has no sibling/legacy leaks and normal route remains valid',()=>{
 const d=load('en-AU'),ids=Object.keys(d.atoms).filter(id=>atomMatchesTheme(d,id,'health')),mixed=d.lessons.find(l=>l.w.some(id=>ids.includes(id))&&!lessonMatchesTheme(d,l,'health'));
 assert.ok(mixed);const target=mixed.w.find(id=>ids.includes(id)),i=d.lessons.indexOf(mixed),prior=d.lessons.slice(0,i),known=new Set(prior.flatMap(l=>l.w));known.add(target);
 const progress={verifiedAtoms:[...known],provisionalAtoms:[],demotedAtoms:[],completedLessonIds:prior.map(l=>l.id),blitzRings:[],bookmarkedAtoms:[target],fsrsDueByAtom:{},xp:1234,activeDates:[],todayDate:'',todayLessons:0};
 const before=JSON.stringify(progress),state=evaluateLessons(d,progress,'ring-wave').statusByLesson,safe=topicReviewMasteredAtoms(d,progress),p=planThemeLessons(d,'health',known,state,'ring-wave',0,safe),deck=verifiedThemeReviewIds(d,'health',safe);
 assert.equal(p.matchingLessons.length,d.themes.find(t=>t.id==='health').lessonCount);assert.ok(!p.matchingLessons.includes(mixed));assert.ok(deck.every(id=>known.has(id)&&atomMatchesTheme(d,id,'health')));
 for(const sibling of mixed.w.filter(id=>id!==target&&!known.has(id)))assert.ok(!deck.includes(sibling));assert.equal(JSON.stringify(progress),before);
 const empty=planThemeLessons(d,'not-real',known,state,'ring-wave');assert.equal(empty.matchCount,0);assert.equal(empty.starterLesson,null);assert.equal(empty.foundationLesson,null);assert.equal(empty.reviewOnly,false);
});
test('Future compiler fails closed for fake prefixed, missing, or unreviewed topics and no unknown-as-greeting/coocc fallback',()=>{
 const valid=new Set(['greeting','travel','food']);
 assert.deepEqual(normalizeThemeTags(['en-greet'],valid),{th:[],themeReview:'needs-theme-verification'});assert.deepEqual(normalizeThemeTags([],valid),unreviewedThemeTags());assert.deepEqual(normalizeThemeTags(undefined,valid),unreviewedThemeTags());
 assert.deepEqual(normalizeThemeTags(['travel','travel','invented'],valid),{th:['travel']});assert.deepEqual(normalizeThemeTags(['food'],valid,'needs-theme-verification'),unreviewedThemeTags());
 assert.deepEqual(sharedThemeIds([{th:['travel']},{th:['greeting']}]),[]);assert.deepEqual(sharedThemeIds([{th:['travel','food']},{th:['travel']}]),['travel']);
 assert.deepEqual(sharedThemeIds([{th:[]},{th:[]}]),[]);assert.deepEqual(sharedThemeIds([{th:['travel'],themeReview:'needs-theme-verification'},{th:['travel']}]),[]);
 const compiler=fs.readFileSync('scripts/build-multilang-corpora.mjs','utf8'),miner=fs.readFileSync('scripts/build-wiktionary-expansions.mjs','utf8');
 assert.match(compiler,/normalizeThemeTags\(e.th, validThemeIds, e.themeReview\)/);assert.match(compiler,/primaryTheme && sharedThemeIds\(prevChunk\).includes\(primaryTheme\)/);assert.ok(!compiler.includes('defaultThemeId')&&!compiler.includes('classifyEnTheme')&&!compiler.includes('classifyJaTheme'));assert.ok(!miner.includes('LANG_THEME_MAP')&&!miner.includes('classifySemanticTheme'));assert.match(miner,/\.\.\.unreviewedThemeTags\(\)/);
});
test('All production topic metadata audited and old public audio manifest retained exactly',()=>{
 assert.equal(rawSha(preCoverageManifestRaw()),proof.audioManifestSHA);
 const audit=execFileSync(process.execPath,['scripts/audit-topic-integrity.mjs'],{encoding:'utf8'});assert.match(audit,/Topic metadata integrity verified across the eight books/);
});
