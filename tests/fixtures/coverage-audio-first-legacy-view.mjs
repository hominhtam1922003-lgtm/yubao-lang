import {maybePreBulkCorpus} from './mandarin-bulk-legacy-view.mjs';
import {next3,preNext3Corpus} from './human-next3-legacy-view.mjs';
import {new4,preNew4Corpus} from './human-new4-legacy-view.mjs';
import {preAUCorpus,preAUManifestRaw} from './au-compound-audio-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {summarizeTopicCatalog,validateTopicCatalog} from '../../scripts/theme-integrity.mjs';
export const coverage=JSON.parse(fs.readFileSync('tests/fixtures/coverage-audio-first-public.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex'),manifest=JSON.parse(fs.readFileSync('public/data/audio-manifest.json','utf8'));
assert.equal(coverage.entries.length,2);assert.deepEqual(coverage.entries.map(e=>[e.lang,e.id]),[['en','school'],['fr','le menu']]);
/** Restore exactly the two release additions, not any unrelated change. */
export function preCoverageCorpus(corpus,stat=rel=>{const b=fs.readFileSync('public'+rel);return {bytes:b.length,sha256:hash(b)}}){
 corpus=maybePreBulkCorpus(corpus);if(next3.entries.some(e=>e.lang===corpus.lang&&Object.hasOwn(corpus.atoms,e.id)))corpus=preNext3Corpus(corpus,stat);if(new4.entries.some(e=>e.lang===corpus.lang&&Object.hasOwn(corpus.atoms,e.id)))corpus=preNew4Corpus(corpus,stat);corpus=preAUCorpus(corpus,stat);const lang=corpus.lang??'zh',p=coverage.languages[lang];if(!p)return corpus;
 const digest=hash(JSON.stringify(corpus));if(digest===p.beforeSHA)return corpus;assert.equal(digest,p.afterSHA,lang+' unexpected coverage corpus bytes');
 const e=coverage.entries.find(e=>e.lang===lang),d=structuredClone(corpus);assert.deepEqual(d.atoms[e.id],e.atom);assert.deepEqual(d.lessons.filter(l=>l.id===e.lesson.id),[e.lesson]);
 const record=manifest.files[e.record.sha256.slice(0,20)];assert.deepEqual(record,e.record);assert.deepEqual(stat(record.relPath),{bytes:record.bytes,sha256:record.sha256});assert.equal(record.reviewStatus,'NEEDS_HUMAN_REVIEW');assert.equal(record.transcriptVerification.nativeAccentToneVerified,false);
 delete d.atoms[e.id];d.lessons.splice(d.lessons.findIndex(l=>l.id===e.lesson.id),1);for(const k of ['rawWords','closedTotal','rawSingles','totalSingles'])d.audit[k]--;const t=summarizeTopicCatalog(d);for(const th of d.themes){th.wordCount=t.perTheme[th.id].words;th.lessonCount=t.perTheme[th.id].fullLessons;}validateTopicCatalog(d);
 assert.equal(hash(JSON.stringify(d)),p.beforeSHA,lang+' historical exact SHA mismatch');return d;
}
export function preCoverageManifestRaw(raw=fs.readFileSync('public/data/audio-manifest.json','utf8').replace(/\r\n/g,'\n')){
 raw=preAUManifestRaw(raw);assert.equal(hash(raw),coverage.newManifestSHA,'current manifest unexpectedly changed');const m=JSON.parse(raw);
 for(const e of coverage.entries){const k=e.record.sha256.slice(0,20);assert.deepEqual(m.files[k],e.record);delete m.files[k];}
 for(const [k,v] of Object.entries(coverage.priorManifestHeader))m[k]=v;
 assert.equal(Object.keys(m.files).length,coverage.oldManifestFiles);assert.equal(hash(JSON.stringify(m.files)),coverage.oldManifestEntriesSHA);
 const old=JSON.stringify(m)+'\n';assert.equal(hash(old),coverage.oldManifestSHA,'prior manifest exact SHA must reconstruct');return old;
}
