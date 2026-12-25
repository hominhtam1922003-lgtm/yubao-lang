import assert from 'node:assert/strict';
const GUARD='needs-phonetic-verification';
const ALLOWED = new Set([
 'th\0จ','th\0จะ','th\0ป','th\0ปะ','th\0ร','th\0ระ',
 'ja\0湖','ja\0個','ja\0庫','ja\0磨','ja\0間','ja\0危','ja\0喜','ja\0木','ja\0歯','ja\0師'
]);
const idKey=(lang,id)=>lang+'\0'+id;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const guardValue=GUARD;

export function evidenceMembers(evidence){
 assert.equal(evidence.guardCount,16,'unexpected guard count');
 assert.equal(evidence.guardValue,GUARD,'unexpected guard policy');
 assert.equal(evidence.groups.length,7,'unexpected group count');
 const out=evidence.groups.flatMap(g=>{
  assert.ok(Array.isArray(g.members)&&g.members.length>=2,g.id+' incomplete conflict group');
  assert.equal(new Set(g.members.map(x=>x.sha256)).size,1,g.id+' no same-byte identity');
  assert.ok(new Set(g.members.map(x=>x.expectedP)).size>=2,g.id+' no incompatible display reading evidence');
  return g.members.map(x=>({...x,groupId:g.id}));
 });
 assert.equal(out.length,ALLOWED.size,'guard must include exact 16 evidence IDs');
 assert.equal(new Set(out.map(x=>idKey(x.lang,x.atomId))).size,16,'duplicate evidence ID');
 assert.ok(out.every(x=>ALLOWED.has(idKey(x.lang,x.atomId))),'out-of-scope evidence ID');
 return out;
}

export function exactGuardPlan(corpora,manifest,evidence,observeFile){
 const members=evidenceMembers(evidence);
 const validated=[];
 // Complete preflight of ALL records before any mutation or candidate creation.
 for(const x of members){
  const label=x.lang+'/'+x.atomId,c=corpora[x.lang],a=c?.atoms?.[x.atomId];
  assert.ok(a,label+' missing from corpus');
  assert.equal(a.p,x.expectedP,label+' displayed pronunciation changed');
  assert.equal(a.a,x.expectedUrl,label+' audio URL changed');
  assert.equal(a.t,x.expectedTier,label+' lesson tier changed');
  assert.ok(!own(a,'audioReview'),label+' existing audioReview: abort to preserve it');
  assert.ok(!a.readingReview&&!a.audioVerification,label+' already pending reading/audio verification: abort');
  assert.equal(x.existingAudioReviewAtEvidence,null,label+' was pending in evidence');
  assert.ok(x.liveCorpusMatchesSource&&x.liveAudioShaMatchesSource,label+' absent exact live evidence');
  const rel=a.a.split('?')[0];
  assert.match(rel,new RegExp('^/audio/v1/'+x.lang+'/words/[0-9a-f]+\\.mp3$'),label+' unsafe audio path');
  const key=rel.split('/').at(-1).slice(0,-4),m=manifest.files?.[key];
  assert.ok(m,label+' manifest record absent');
  assert.deepEqual([m.lang,m.atomId,m.purpose,String(m.relPath).replace(/^\//,'')],[x.lang,x.atomId,'word',rel.replace(/^\//,'')],label+' manifest identity changed');
  assert.equal(m.sha256,x.sha256,label+' manifest SHA changed');
  assert.equal(m.bytes,x.bytes,label+' manifest byte count changed');
  const actual=observeFile(rel);
  assert.deepEqual(actual,{sha256:x.sha256,bytes:x.bytes},label+' observed file SHA/size changed');
  validated.push({lang:x.lang,atomId:x.atomId,groupId:x.groupId,expectedP:x.expectedP,url:x.expectedUrl,sha256:x.sha256,bytes:x.bytes,beforeAudioReview:null,afterAudioReview:GUARD});
 }
 const next=structuredClone(corpora);
 for(const x of validated)next[x.lang].atoms[x.atomId].audioReview=GUARD;
 // Remove only the 16 inserted fields from a copy and prove the entire corpus
 // (word/lesson IDs, orders, data, links and all fields) remains equal.
 const restored=structuredClone(next);
 for(const x of validated)delete restored[x.lang].atoms[x.atomId].audioReview;
 assert.deepEqual(restored,corpora,'guard planning changed unrelated fields');
 return {corpora:next,changes:validated};
}
