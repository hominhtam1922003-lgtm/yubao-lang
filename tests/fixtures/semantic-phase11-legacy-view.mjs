import {preCoverageCorpus} from './coverage-audio-first-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const roots11=JSON.parse(fs.readFileSync('tests/fixtures/semantic-phase11-public.json','utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex'),manifest=JSON.parse(fs.readFileSync('public/data/audio-manifest.json','utf8'));
const allowed=new Set(['en/hi','en-AU/hi','th/เครื่อง','th/เที่ยว']);
assert.equal(roots11.changes.length,4);assert.deepEqual(new Set(roots11.changes.map(x=>x.lang+'/'+x.id)),allowed);
export function preRoots11Corpus(corpus,observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length};}){
 corpus=preCoverageCorpus(corpus,observe);
 const lang=corpus.lang??'zh',p=roots11.languages[lang];if(!p)return corpus;
 assert.equal(sha(JSON.stringify(corpus)),p.afterSHA,lang+' exact phase11 release SHA');
 const old=structuredClone(corpus);
 for(const x of roots11.changes.filter(x=>x.lang===lang)){
  assert.deepEqual(old.atoms[x.id],x.after);assert.equal(old.lessons.find(l=>l.w.includes(x.id)).id,x.lessonId);
  const permitted=lang==='th'?(x.id==='เที่ยว'?['v','senseReview','exReview']:['v','senseReview']):['v','p','senseReview','audioReview'];
  const omit=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!permitted.includes(k)));
  assert.deepEqual(omit(x.before),omit(x.after));assert.equal(x.after.senseReview,'corrected-meaning-needs-reassessment');assert.ok(!x.before.senseReview);
  if(lang==='th'){assert.equal(x.after.p,x.before.p);assert.equal(x.after.audioReview,x.before.audioReview);assert.equal(x.after.exReview,x.id==='เที่ยว'?'prerequisite-pending':x.before.exReview);}
  else {assert.equal(x.after.p,lang==='en'?'/haɪ/':'/hɑe/');assert.equal(x.after.audioReview,'needs-phonetic-verification');}
  const rel=x.clip.rel,m=manifest.files[rel.split('/').at(-1).slice(0,-4)];assert.deepEqual([m.lang,m.atomId,m.purpose,m.relPath.replace(/^\//,'')],[lang,x.id,'word',rel.replace(/^\//,'')]);
  assert.deepEqual({sha256:m.sha256,bytes:m.bytes},{sha256:x.clip.sha256,bytes:x.clip.bytes});assert.deepEqual(observe(rel),{sha256:x.clip.sha256,bytes:x.clip.bytes});old.atoms[x.id]=x.before;
 }
 assert.equal(sha(JSON.stringify(old)),p.beforeSHA,lang+' exact prior SHA restored');return old;
}
