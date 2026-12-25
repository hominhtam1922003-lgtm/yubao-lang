import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validateTopicCatalog} from './theme-integrity.mjs';
const read=f=>JSON.parse(fs.readFileSync('public/data/'+f,'utf8'));
const m=read('library-manifest.json');let pending=0;
for(const row of m.languages){const d=read(row.id+'-world-compiled.json'),t=validateTopicCatalog(d);assert.deepEqual(row.themeCoverage,{classified:t.classified,unclassified:t.unclassified,pendingVerification:t.pending,fullLessons:t.full,mixedOrUnclassifiedLessons:t.mixed});pending+=t.pending;console.log(row.id,t.classified,'classified;',t.pending,'pending theme review;',t.full,'complete theme-member lessons');}
assert.equal(m.verificationPolicy.themePendingVerification,pending);
console.log('Topic metadata integrity verified across the eight books; no claim of semantic or learner mastery.');
