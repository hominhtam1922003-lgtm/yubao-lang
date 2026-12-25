import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {bulkProof,readBulkHumanHistory} from '../../scripts/mandarin-human-history.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function preBulkManifestRaw(raw=fs.readFileSync('public/data/audio-manifest.json','utf8').replace(/\r\n/g,'\n')){
 const p=bulkProof();if(!p)return raw;
 if(sha(raw)===p.oldManifestFileSHA)return raw;
 assert.equal(sha(raw),p.publicNewManifestFileSHA,'unexpected public bulk manifest');
 const prior=readBulkHumanHistory({});const text=JSON.stringify(prior.manifest)+'\n';assert.equal(sha(text),p.oldManifestFileSHA);return text;
}
export function preBulkCorpus(corpus){
 if((corpus.lang??'zh')!=='zh')return corpus;
 const p=bulkProof(),raw=Buffer.from(JSON.stringify(corpus));
 if(!p||sha(raw)===p.languages.zh.beforeSHA)return corpus;
 assert.equal(sha(raw),p.languages.zh.afterSHA);
 const prior=readBulkHumanHistory({zh:raw});return JSON.parse(prior.raw.zh);
}
export function maybePreBulkManifestRaw(raw){const p=bulkProof();return p&&sha(raw)===p.publicNewManifestFileSHA?preBulkManifestRaw(raw):raw;}
export function maybePreBulkCorpus(corpus){const p=bulkProof(),digest=sha(JSON.stringify(corpus));return p&&(corpus.lang??'zh')==='zh'&&digest===p.languages.zh.afterSHA?preBulkCorpus(corpus):corpus;}
