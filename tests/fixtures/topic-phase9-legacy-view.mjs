import {preCoverageCorpus} from './coverage-audio-first-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const topicPhase9=JSON.parse(fs.readFileSync('tests/fixtures/topic-phase9-public.json','utf8'));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
/** Restore only explicitly documented old primary labels, preserving every actual non-theme lesson field.
 * Verify exact current and reconstructed old full-layout digest rather than refreshing historical expectations. */
export function phase8LessonLayout(corpus){
 corpus=preCoverageCorpus(corpus);
 const p=topicPhase9.languages[corpus.lang??'zh'];assert.equal(hash(corpus.lessons),p.newFullLessonDigest);
 const changes=new Map(p.lessonPrimaryChanges.map(([id,before,after])=>[id,{before,after}]));const seen=new Set();
 const old=corpus.lessons.map(l=>{const q=changes.get(l.id);if(!q)return l;seen.add(l.id);assert.equal(l.th??null,q.after);const x={...l};if(q.before===null)delete x.th;else x.th=q.before;return x;});
 assert.equal(seen.size,changes.size);assert.equal(hash(old),p.oldFullLessonDigest);return old;
}
