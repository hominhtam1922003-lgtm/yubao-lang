import {maybePolicyHistoricalCorpus} from '../../scripts/tts-policy-history.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {bulkProofs,readBulkHumanHistory} from '../../scripts/mandarin-human-history.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function preBulkManifestRaw(raw=fs.readFileSync('public/data/audio-manifest.json','utf8').replace(/\r\n/g,'\n')){
 const ps=bulkProofs();if(!ps.length)return raw;
 if(sha(raw)===ps[0].oldManifestFileSHA)return raw;
 assert.ok(ps.some(p=>sha(raw)===p.publicNewManifestFileSHA),'unexpected public bulk manifest');
 const prior=readBulkHumanHistory({}),text=JSON.stringify(prior.manifest)+'\n';assert.equal(sha(text),ps[0].oldManifestFileSHA);return text;
}
export function preBulkCorpus(corpus){corpus=maybePolicyHistoricalCorpus(corpus);
 if((corpus.lang??'zh')!=='zh')return corpus;
 const ps=bulkProofs(),raw=Buffer.from(JSON.stringify(corpus));
 if(!ps.length||sha(raw)===ps[0].languages.zh.beforeSHA)return corpus;
 assert.ok(ps.some(p=>sha(raw)===p.languages.zh.afterSHA),'unexpected public bulk corpus');
 const prior=readBulkHumanHistory({zh:raw});return JSON.parse(prior.raw.zh);
}
export function maybePreBulkManifestRaw(raw){const ps=bulkProofs();return ps.some(p=>sha(raw)===p.publicNewManifestFileSHA)?preBulkManifestRaw(raw):raw;}
export function maybePreBulkCorpus(corpus){corpus=maybePolicyHistoricalCorpus(corpus);const ps=bulkProofs(),digest=sha(JSON.stringify(corpus));return (corpus.lang??'zh')==='zh'&&ps.some(p=>digest===p.languages.zh.afterSHA)?preBulkCorpus(corpus):corpus;}