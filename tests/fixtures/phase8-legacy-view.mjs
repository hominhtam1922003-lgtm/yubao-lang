import {phase8LessonLayout} from './topic-phase9-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const phase8=JSON.parse(fs.readFileSync('tests/fixtures/ja-lexical-phase8-public.json','utf8'));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
/** Verify all exact changed live lesson objects, then reconstruct the older layout for prior release identity proofs. */
export function phase7LessonLayout(corpus){
 const prior=phase8LessonLayout(corpus);if(corpus.lang!=='ja')return prior;
 assert.equal(hash(prior),phase8.newFullLessonDigest);
 const map=new Map(prior.map(l=>[l.id,l]));
 for(const m of phase8.lessonChanges){assert.deepEqual(map.get(m.oldId),m.oldAfter);assert.deepEqual(map.get(m.newLesson.id),m.newLesson);map.set(m.oldId,m.oldBefore);}
 const old=phase8.oldLessonOrder.map(id=>map.get(id));assert.ok(old.every(Boolean));assert.equal(hash(old),phase8.oldFullLessonDigest);return old;
}
