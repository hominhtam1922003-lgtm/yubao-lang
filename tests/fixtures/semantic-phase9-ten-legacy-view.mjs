import {preRoots11Corpus} from './semantic-phase11-legacy-view.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
export const semantic9=JSON.parse(fs.readFileSync('tests/fixtures/semantic-phase9-ten-public.json','utf8'));
const manifest=JSON.parse(fs.readFileSync('public/data/audio-manifest.json','utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const permitted=new Set(['v','hv','p','senseReview','audioReview']);
const allowed=new Set([['ko','수술'],['th','กรรมการ'],['th','กรรม'],['th','การ'],['th','ตำรวจ'],['th','พยาบาล'],['th','สมาชิก'],['en','bye'],['en-AU','bye'],['en','surgery']].map(([l,id])=>l+'\0'+id));
assert.equal(semantic9.changes.length,10);assert.deepEqual(new Set(semantic9.changes.map(x=>x.lang+'\0'+x.id)),allowed);
export function preSemantic9Corpus(corpus,observe=rel=>{const b=fs.readFileSync('public'+rel);return {sha256:sha(b),bytes:b.length};}){
 corpus=preRoots11Corpus(corpus,observe);
 const lang=corpus.lang??'zh',p=semantic9.languages[lang];if(!p)return corpus;
 assert.equal(sha(JSON.stringify(corpus)),p.afterSHA,lang+' exact semantic release SHA');
 const old=structuredClone(corpus);
 for(const x of semantic9.changes.filter(x=>x.lang===lang)){
  assert.deepEqual(old.atoms[x.id],x.after);
  assert.equal(old.lessons.find(l=>l.w.includes(x.id)).id,x.lessonId);
  assert.deepEqual(Object.fromEntries(Object.entries(x.before).filter(([k])=>!permitted.has(k))),Object.fromEntries(Object.entries(x.after).filter(([k])=>!permitted.has(k))));
  assert.equal(x.after.senseReview,'corrected-meaning-needs-reassessment');
  const rel=x.clipIdentity.rel,key=rel.split('/').at(-1).slice(0,-4),m=manifest.files[key];
  assert.deepEqual([m.lang,m.atomId,m.purpose,m.relPath.replace(/^\//,'')],[lang,x.id,'word',rel.replace(/^\//,'')]);
  assert.deepEqual({sha256:m.sha256,bytes:m.bytes},{sha256:x.clipIdentity.sha256,bytes:x.clipIdentity.bytes});
  assert.deepEqual(observe(rel),{sha256:x.clipIdentity.sha256,bytes:x.clipIdentity.bytes});
  old.atoms[x.id]=x.before;
 }
 assert.equal(sha(JSON.stringify(old)),p.beforeSHA,lang+' reconstructed exact prior SHA');
 return old;
}
