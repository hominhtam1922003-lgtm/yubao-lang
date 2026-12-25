import {preCharacter10Corpus} from './character-phase10-legacy-view.mjs';
import {preSemantic9Corpus} from './semantic-phase9-ten-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const audioGuard=JSON.parse(fs.readFileSync('tests/fixtures/audio-review-guard-16-public.json','utf8'));
const sha=x=>createHash('sha256').update(x).digest('hex');
export function preAudioGuardCorpus(corpus){
 corpus=preSemantic9Corpus(preCharacter10Corpus(corpus));
 const lang=corpus.lang??'zh',p=audioGuard.corpora[lang];assert.equal(sha(JSON.stringify(corpus)),p.afterSHA);
 const old=structuredClone(corpus);for(const x of audioGuard.groups.flatMap(g=>g.members).filter(x=>x.lang===lang)){assert.equal(old.atoms[x.atomId].audioReview,audioGuard.guardValue);delete old.atoms[x.atomId].audioReview;}
 assert.equal(sha(JSON.stringify(old)),p.beforeSHA);return old;
}
