import {preHumanCorpus,preHumanManifestRaw} from './ja-human2-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const jaTail=JSON.parse(fs.readFileSync('tests/fixtures/ja-tail-audio-public.json','utf8'));const sha=b=>createHash('sha256').update(b).digest('hex'),observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length}};
const expected=[['スプーン','3d0fde7f44806548bc5936e2e2c86abd873dfcbbc620c7ef69c3f0ab8ac8968b','/audio/v1/ja/words/f7af336a4025142fb285.mp3',14253],['ケーキ','a65183d5833acc0c055260b75a3bb2bcc6f28428ad4760cf76daf0cd538f7d1f','/audio/v1/ja/words/5cac1aaeec6826d65312.mp3',14253],['コップ','d8d57fd90137d2344cdb85d6f11b87cb9965317c841d884efbd5da9cdf0e6c9d','/audio/v1/ja/words/a31086073c22f3aaa86a.mp3',14061],['いいえ','2acf9bfc4fec7d0493a93e3ce4b1c507a4914184ea116b285465ca3a36eadf85','/audio/v1/ja/words/9945bb370b065abf7313.mp3',13293]];
assert.deepEqual(jaTail.changes.map(e=>[e.id,e.sha256,e.url,e.bytes]),expected);
export function preJATailCorpus(corpus,stat=observe){
 if(corpus.lang!=='ja')return corpus;
 if(sha(JSON.stringify(corpus))!==jaTail.beforeSHA)corpus=preHumanCorpus(corpus,stat);
 const digest=sha(JSON.stringify(corpus)),already=digest===jaTail.beforeSHA;assert.ok(already||digest===jaTail.afterSHA,'JA exact corpus SHA outside guard proof');const d=structuredClone(corpus);
 const raw=preHumanManifestRaw();assert.equal(sha(raw),jaTail.manifestSHA);const m=JSON.parse(raw);assert.equal(sha(JSON.stringify(m.files)),jaTail.manifestEntriesSHA);
 for(const e of jaTail.changes){const k=e.url.split('/').at(-1).slice(0,-4);assert.deepEqual(m.files[k],e.manifestRecord);assert.deepEqual(stat(e.url),{sha256:e.sha256,bytes:e.bytes});assert.equal(e.after.audioReview,'needs-phonetic-verification');assert.ok(!Object.hasOwn(e.before,'audioReview'));const atom={...e.after};delete atom.audioReview;assert.deepEqual(atom,e.before);assert.equal(e.before.a,e.url);assert.deepEqual(d.lessons.filter(l=>l.w.includes(e.id)).map(l=>l.id),[e.lessonId]);assert.deepEqual(d.atoms[e.id],already?e.before:e.after);d.atoms[e.id]=e.before;}
 assert.equal(sha(JSON.stringify(d)),jaTail.beforeSHA);return d;
}
