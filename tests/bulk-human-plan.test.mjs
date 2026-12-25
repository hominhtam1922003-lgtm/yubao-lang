import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {planBulk,reverseBulk,STATUS,canonicalPath} from '../scripts/bulk-human-plan.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex'),json=x=>Buffer.from(JSON.stringify(x));
const base='a'.repeat(40);
const h1='b'.repeat(64),h2='c'.repeat(64),h3='d'.repeat(64);
const oldPath='/audio/v1/en/words/old.mp3';
const old={lang:'en',atomId:'old',sha256:h1,bytes:20,relPath:oldPath};
const atom={r:1,t:1,p:'/old/',v:'old meaning',parts:[],up:[],prod:0,th:['travel'],a:oldPath};
const book={atoms:{old:atom},lessons:[{id:'old-l',u:1,tu:1,r:1,t:1,w:['old'],bt:'root',br:[],th:'travel'}],themes:[{id:'travel',wordCount:1,lessonCount:1}],audit:{rawWords:1,closedTotal:1,rawSingles:1,totalSingles:1}};
const themeUpdate=x=>{x.themes[0].wordCount=Object.keys(x.atoms).length;x.themes[0].lessonCount=x.lessons.length};
const manifest={files:{old},updatedAt:'before',totalFiles:1,trimmedFiles:0};const manifestRaw=json(manifest);
const makeRecord=(id,p,h,source)=>({atomId:id,lang:'en',locale:'en-US',audioText:id,expectedPronunciation:p,provider:'commons-human',humanRecorded:true,aiGenerated:false,nativeReviewed:false,reviewStatus:'NEEDS_HUMAN_REVIEW',speakerAttribution:'fixture only',sourceRecordingTitle:'fixture',sourceLocaleEvidence:'fixture-only',attribution:'fixture-only',modifications:'fixture-only',sourcePage:'https://commons.wikimedia.org/wiki/File:fixture.ogg',sourceDownloadURL:'https://upload.wikimedia.org/fixture.ogg',sourceLicense:'CC BY-SA 4.0',sourceLicenseURL:'https://creativecommons.org/licenses/by-sa/4.0/',sourceSHA256:source,sourceBytes:15,relPath:canonicalPath('en',h),sha256:h,bytes:20,truePeakDb:-4,lufsI:-19,clippedRatio:0,headSilenceSeconds:.15,tailSilenceSeconds:.20,durationSeconds:1,trimmed:'fixture',transcriptVerification:{status:'VERIFIED_EXACT_TEXT_TWO_OFFLINE_MODELS',noPrompt:true,nativeAccentToneVerified:false,rawAndNormalized:['original','final'].flatMap(stage=>['base','turbo'].map(model=>({stage,model,transcript:id})))}});
function evidence(r){return {sourceSHA256:r.sourceSHA256,finalSHA256:r.sha256,exactOrthography:true,readingSenseChecked:true,licenseChecked:true,localeChecked:true,noRepeatRaw:true,noRepeatFinal:true,noTrailingSpeech:true,noCut:true,localeEvidenceRef:'fixture',lexicalEvidenceRef:'fixture',qaReportSHA256:'e'.repeat(64),disposition:'strict-two-model-human-source'}}
function fixture(){
 const r=makeRecord('old','/old/',h2,'f'.repeat(64)),a=makeRecord('new','/new/',h3,'9'.repeat(64));
 const rows=[{lang:'en',id:'old',action:'replace',reason:'human-preference',before:structuredClone(atom),oldRecord:structuredClone(old),record:r,evidence:evidence(r)},{lang:'en',id:'new',action:'append-root',record:a,evidence:{...evidence(a),independentLexicalUnit:true,missingSenseChecked:true},atom:{r:1,t:1,p:'/new/',v:'new meaning',parts:[],up:[],prod:0,th:['travel'],studyDistractors:['old']},lesson:{id:'new-l',u:2,tu:2,r:1,t:1,w:['new'],bt:'root',br:[],th:'travel'},insertAfter:'old-l'}];
 const raw={en:json(book)},ledger={base,schemaVersion:1,oldCorpusSHA:{en:hash(raw.en)},oldManifestSHA:hash(manifestRaw),releaseUtc:'2026-12-25T20:00:00Z',entries:rows};
 const observed=structuredClone([old,r,a]); const stat=rel=>{const f=observed.find(x=>x.relPath===rel);return {sha256:f.sha256,bytes:f.bytes}};
 const rawEvidence=structuredClone(rows);const evidenceStat=q=>{const z=rawEvidence.find(x=>x.id===q.id);return {rawSHA256:z.record.sourceSHA256,rawBytes:z.record.sourceBytes,qaReportSHA256:z.evidence.qaReportSHA256}};return {raw,manifest,manifestRaw,ledger,base,stat,evidenceStat,topicUpdate:themeUpdate};
}
test('two-action batch reversible; old records unchanged; runtime allowlist exact',()=>{
 const f=fixture(),p=planBulk(f),d=JSON.parse(p.buffers.en);
 assert.equal(d.atoms.old.audioVerification,STATUS);assert.deepEqual(d.atoms.old.retiredAudioPaths,[oldPath]);assert.deepEqual(d.lessons[0],book.lessons[0]);assert.equal(d.lessons.length,2);assert.equal(d.themes[0].wordCount,2);
 assert.deepEqual(p.manifest.files.old,old);assert.equal(p.manifest.totalFiles,3);assert.equal(p.runtimeAllowlist.length,2);
 const reverse=reverseBulk(p.buffers,p.manifest,p.proof,f.stat,themeUpdate);assert.ok(reverse.raw.en.equals(f.raw.en));assert.deepEqual(reverse.manifest,manifest);
});
for(const [name,mutate] of [
 ['wrong raw stage transcript',f=>f.ledger.entries[0].record.transcriptVerification.rawAndNormalized[0].transcript='old old'],
 ['duplicate model',f=>f.ledger.entries[0].record.transcriptVerification.rawAndNormalized[1].model='base'],
 ['missing no-tail evidence',f=>delete f.ledger.entries[0].evidence.noTrailingSpeech],
 ['wrong locale',f=>f.ledger.entries[0].record.locale='en-AU'],
 ['wrong reading',f=>f.ledger.entries[0].record.expectedPronunciation='/bad/'],
 ['wrong source host',f=>f.ledger.entries[0].record.sourcePage='https://example.invalid/file'],
 ['wrong license',f=>f.ledger.entries[0].record.sourceLicense='unknown'],
 ['source reused',f=>{f.ledger.entries[1].record.sourceSHA256=f.ledger.entries[0].record.sourceSHA256;f.ledger.entries[1].evidence.sourceSHA256=f.ledger.entries[0].record.sourceSHA256}],
 ['old metadata drift',f=>f.ledger.entries[0].before.v='changed'],
 ['unknown distractor',f=>f.ledger.entries[1].atom.studyDistractors=['unseen']],
 ['fake new compound',f=>f.ledger.entries[1].atom.parts=['old']],
 ['forged old defect',f=>f.ledger.entries[0].reason='verified-existing-audio-defect'],
 ['unstable lesson ID',f=>f.ledger.entries[1].lesson.u=1],
 ['native reviewed false claim',f=>f.ledger.entries[0].record.nativeReviewed=true],
 ['not approved audition',f=>f.ledger.entries[0].evidence.disposition='user-audition-approved'],
 ['artifact report hash drift',f=>f.ledger.entries[0].evidence.qaReportSHA256='2'.repeat(64)],
 ['incorrect bytes',f=>f.ledger.entries[0].record.bytes=99],
 ['manifest drift',f=>f.ledger.oldManifestSHA='1'.repeat(64)],
 ['duplicate target',f=>f.ledger.entries.push(f.ledger.entries[0])],
 ['source baseline drift',f=>f.ledger.oldCorpusSHA.en='2'.repeat(64)]
])test('reject '+name,()=>{let f=fixture();mutate(f);assert.throws(()=>planBulk(f))});
test('retained bytes altered -> inverse fails',()=>{const f=fixture(),p=planBulk(f);assert.throws(()=>reverseBulk(p.buffers,p.manifest,p.proof,r=>r===oldPath?{sha256:h3,bytes:20}:f.stat(r),themeUpdate))});
test('modified proof corpus/manifest -> inverse fails',()=>{const f=fixture(),p=planBulk(f);p.manifest.files.old.bytes++;assert.throws(()=>reverseBulk(p.buffers,p.manifest,p.proof,f.stat,themeUpdate))});
test('bounded grouped bulk admission rejects >100 entries before any partial plan',()=>{const f=fixture();f.ledger.entries=Array.from({length:101},()=>f.ledger.entries[0]);assert.throws(()=>planBulk(f));});
