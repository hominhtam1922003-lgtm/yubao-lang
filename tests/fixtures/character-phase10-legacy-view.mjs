import {preNew4Corpus} from './human-new4-legacy-view.mjs';
import {preJATailCorpus} from './ja-tail-audio-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const character10=JSON.parse(fs.readFileSync('tests/fixtures/character-phase10-public.json','utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex'),manifest=JSON.parse(fs.readFileSync('public/data/audio-manifest.json','utf8'));
const allowed=new Set([...Array.from('発満差画果快自理記情共敬片効布',id=>'ja/'+id),'de/Alles klar!']);
assert.equal(character10.changes.length,16);assert.deepEqual(new Set(character10.changes.map(x=>x.lang+'/'+x.id)),allowed);
export function preCharacter10Corpus(corpus,observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length};}){
 if(corpus.lang==='de'&&Object.hasOwn(corpus.atoms,'die Apotheke'))corpus=preNew4Corpus(corpus,observe);corpus=preJATailCorpus(corpus,observe);const lang=corpus.lang??'zh',p=character10.languages[lang];if(!p)return corpus;
 assert.equal(sha(JSON.stringify(corpus)),p.afterSHA,lang+' exact phase10 release SHA');
 const old=structuredClone(corpus);
 for(const x of character10.changes.filter(x=>x.lang===lang)){
  assert.deepEqual(old.atoms[x.id],x.after);assert.equal(old.lessons.find(l=>l.w.includes(x.id)).id,x.lessonId);
  const permitted=lang==='ja'?['v','senseReview','exReview']:['parts','exReview'];
  const omit=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!permitted.includes(k)));
  assert.deepEqual(omit(x.before),omit(x.after));assert.equal(x.after.exReview,'prerequisite-pending');
  if(lang==='ja'){assert.equal(x.before.senseReview,'needs-character-sense-verification');assert.equal(x.after.senseReview,'corrected-meaning-needs-reassessment');assert.equal(x.after.audioReview,'needs-phonetic-verification');assert.equal(x.after.readingReview,'official-reading-list');}
  else assert.deepEqual(x.after.parts,['alles','klar']);
  const rel=x.clip.rel,m=manifest.files[rel.split('/').at(-1).slice(0,-4)];assert.deepEqual([m.lang,m.atomId,m.purpose,m.relPath.replace(/^\//,'')],[lang,x.id,'word',rel.replace(/^\//,'')]);
  assert.deepEqual({sha256:m.sha256,bytes:m.bytes},{sha256:x.clip.sha256,bytes:x.clip.bytes});
  assert.deepEqual(observe(rel),{sha256:x.clip.sha256,bytes:x.clip.bytes});
  old.atoms[x.id]=x.before;
 }
 assert.equal(sha(JSON.stringify(old)),p.beforeSHA,lang+' restored exact previous SHA');return old;
}
