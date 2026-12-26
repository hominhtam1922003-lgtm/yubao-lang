import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
import {checkAishellExcerptRecord,checkAlignedExcerptToneEvidence} from '../scripts/aishell-excerpt-source.mjs';
import {verifyCompoundSourceTextStability} from '../scripts/mandarin-bulk-queue.mjs';
const proof=JSON.parse(fs.readFileSync('tests/fixtures/mandarin-human-bulk-public-019.json'));
test('AISHELL excerpts bind the original recording, interval, raw bytes, lexical evidence and license',()=>{
 assert.equal(proof.entries.length,3);
 for(const e of proof.entries){
  const {record:r,mandarinSourceRow:q,mandarinToneEvidence:p}=e;
  assert.equal(r.provider,'aishell3-excerpt-human');checkAishellExcerptRecord(r,q);verifyCompoundSourceTextStability(q,p);
  assert.equal(r.nativeReviewed,false);assert.equal(p.exactSourceExcerptVerified,true);assert.ok(!p.exactSourceGitBlobVerified&&!p.exactPublishedSourceSHA1Verified);
  assert.throws(()=>checkAishellExcerptRecord({...r,sourceFullRecordingSHA256:'0'.repeat(64)},q));
  assert.throws(()=>checkAishellExcerptRecord({...r,sourceExcerptSamples:[0,100]},q));
  assert.throws(()=>checkAishellExcerptRecord({...r,sourceGitBlobSHA1:'0'.repeat(40)},q));
  assert.throws(()=>checkAishellExcerptRecord(r,{...q,excerptReceipt:{...q.excerptReceipt,clip_sha256:'0'.repeat(64)}}));
  assert.throws(()=>checkAishellExcerptRecord(r,{...q,numberedPinyin:'wrong'}));
  assert.throws(()=>checkAishellExcerptRecord({...r,sourceLicense:'CC0'},q));
  assert.throws(()=>verifyCompoundSourceTextStability(q,{...p,exactSourceExcerptVerified:false}));
 }
});

test('batch 020 source-aligned pitch windows are bound to actual source receipt',()=>{
 const p=JSON.parse(fs.readFileSync('tests/fixtures/mandarin-human-bulk-public-020.json'));
 for(const {record:r,mandarinSourceRow:q,mandarinToneEvidence:e} of p.entries){
  checkAishellExcerptRecord(r,q);checkAlignedExcerptToneEvidence(q,e);
  assert.throws(()=>checkAishellExcerptRecord(r,{...q,excerptReceipt:{...q.excerptReceipt,clip_sha256:'0'.repeat(64)}}));
  if(e.sourceAlignedSyllables){
   const wrong=structuredClone(e);wrong.sourceAlignedSyllables.intervals[0][0]+=1;
   assert.throws(()=>checkAlignedExcerptToneEvidence(q,wrong));
  }
 }
});
