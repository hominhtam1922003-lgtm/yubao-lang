import {maybePolicyHistoricalCorpus} from '../../scripts/tts-policy-history.mjs';
import {maybePreBulkManifestRaw} from './mandarin-bulk-legacy-view.mjs';
import {isVerifiedBulkHumanRecord} from '../../scripts/mandarin-human-history.mjs';
import {next3,isVerifiedNext3Record} from './human-next3-legacy-view.mjs';
import {preNew4ManifestRaw,new4,isVerifiedNew4Record} from './human-new4-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const human2=JSON.parse(fs.readFileSync('tests/fixtures/ja-human2-public.json','utf8'));export const humanStatus='human-recorded-text-verified-needs-native-review';
const sha=b=>createHash('sha256').update(b).digest('hex'),observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length}},key=p=>p.split('/').at(-1).split('.')[0];
const exact=[['スプーン','/audio/v1/ja/words/f7af336a4025142fb285.mp3','3d0fde7f44806548bc5936e2e2c86abd873dfcbbc620c7ef69c3f0ab8ac8968b','e6d0344310b0c6248962ab61a143c20489535d3203f07646c753879f32e39594',20523],['ケーキ','/audio/v1/ja/words/5cac1aaeec6826d65312.mp3','a65183d5833acc0c055260b75a3bb2bcc6f28428ad4760cf76daf0cd538f7d1f','4f799a955ee3d385592c126c948088b278bcbe720de29e7836c4cccbf8026b02',18015]];
assert.deepEqual(human2.entries.map(e=>[e.id,e.oldRecord.relPath,e.oldRecord.sha256,e.record.sha256,e.record.bytes]),exact);
export function preHumanManifestRaw(raw=fs.readFileSync('public/data/audio-manifest.json','utf8').replace(/\r\n/g,'\n')){
 raw=maybePreBulkManifestRaw(raw);if(sha(raw)===human2.oldManifestSHA)return raw;if(sha(raw)===next3.newManifestSHA||sha(raw)===new4.newManifestSHA)raw=preNew4ManifestRaw(raw);assert.equal(sha(raw),human2.newManifestSHA,'unexpected human2 manifest bytes');const m=JSON.parse(raw);
 for(const e of human2.entries){assert.deepEqual(m.files[key(e.oldRecord.relPath)],e.oldRecord);assert.deepEqual(m.files[key(e.record.relPath)],e.record);assert.deepEqual(observe(e.oldRecord.relPath),{sha256:e.oldRecord.sha256,bytes:e.oldRecord.bytes});assert.deepEqual(observe(e.record.relPath),{sha256:e.record.sha256,bytes:e.record.bytes});delete m.files[key(e.record.relPath)];}
 for(const [k,v] of Object.entries(human2.priorHeader))m[k]=v;assert.equal(sha(JSON.stringify(m.files)),human2.oldManifestEntriesSHA);const b=JSON.stringify(m)+'\n';assert.equal(sha(b),human2.oldManifestSHA);return b;
}
export function preHumanCorpus(corpus,stat=observe){corpus=maybePolicyHistoricalCorpus(corpus);
 if(corpus.lang!=='ja')return corpus;const digest=sha(JSON.stringify(corpus)),already=digest===human2.beforeSHA;assert.ok(already||digest===human2.afterSHA);const d=structuredClone(corpus);preHumanManifestRaw();
 for(const e of human2.entries){const a={...e.before,a:e.record.relPath+'?v=human-'+e.record.sha256.slice(0,12)};assert.equal(a.audioReview,'needs-phonetic-verification');delete a.audioReview;a.audioVerification=humanStatus;a.retiredAudioPaths=[e.before.a];assert.deepEqual(a,e.after);assert.deepEqual(d.atoms[e.id],already?e.before:e.after);assert.deepEqual(stat(e.oldRecord.relPath),{sha256:e.oldRecord.sha256,bytes:e.oldRecord.bytes});assert.deepEqual(stat(e.record.relPath),{sha256:e.record.sha256,bytes:e.record.bytes});d.atoms[e.id]=e.before;}
 assert.equal(sha(JSON.stringify(d)),human2.beforeSHA);return d;
}
export function retainedHumanAudio(){preHumanManifestRaw();preHumanCorpus(JSON.parse(fs.readFileSync('public/data/ja-world-compiled.json','utf8')));return new Set(human2.entries.map(e=>e.oldRecord.relPath.slice(1)));}
export function isVerifiedHumanRecord(lang,id,a,manifest){
 if(a.audioVerification!==humanStatus&&!String(a.a||'').includes('v=human-'))return false;
 if(isVerifiedBulkHumanRecord(lang,id,a,manifest)||isVerifiedNext3Record(lang,id,a,manifest)||isVerifiedNew4Record(lang,id,a,manifest))return true;const e=human2.entries.find(x=>x.id===id);assert.ok(e&&lang==='ja');assert.deepEqual(a,e.after);assert.deepEqual(manifest.files[key(e.record.relPath)],e.record);assert.equal(e.record.humanRecorded,true);assert.equal(e.record.aiGenerated,false);assert.equal(e.record.nativeReviewed,false);assert.equal(e.record.sourceLicense,'CC BY 4.0');return true;
}
