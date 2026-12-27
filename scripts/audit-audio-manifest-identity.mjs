#!/usr/bin/env node
/**
 * Deterministic, offline word MP3 identity verification. Historical manifest records and all legacy public audio paths are intentionally preserved.
 * Does not infer provider, voice, phonetics, or native approval from bytes.
 */
import assert from 'node:assert/strict';
import {pendingPedagogicAlias,reversePedagogicSnapshot} from './pedagogic-history.mjs';
import {createHash} from 'node:crypto';
import {readFileSync, realpathSync, statSync} from 'node:fs';
import {join, resolve, relative, isAbsolute} from 'node:path';
import {execFileSync} from 'node:child_process';

const root = process.cwd();
reversePedagogicSnapshot({},root);
const langIds = ['zh','en','en-AU','ja','ko','th','de','fr'];
const data = name => JSON.parse(readFileSync(join(root, 'public/data', name), 'utf8'));
const manifest = data('audio-manifest.json');
const files = manifest.files;
const library = data('library-manifest.json');
assert.equal(manifest.totalFiles, Object.keys(files).length, 'manifest totalFiles differs from file records');
const audioRoot = realpathSync(join(root,'public/audio'));
const seen = new Set();
let count=0;
for (const lang of langIds) {
  const corpus = data(lang+'-world-compiled.json');
  let checked=0;
  for (const [atomId, atom] of Object.entries(corpus.atoms)) {
    const url = atom.a;
    assert.equal(typeof url,'string', lang+'/'+atomId+' missing audio URL');
    const rel = url.split('?')[0];
    assert.ok(rel.startsWith('/audio/v1/'+lang+'/words/') && /^[A-Za-z0-9/_\-.]+\.mp3$/.test(rel) && !rel.split('/').includes('..'),lang+'/'+atomId+' unsafe or wrong locale path');
    const key = rel.split('/').at(-1).slice(0,-4);
    assert.ok(!seen.has(key), 'duplicate referenced word key '+key);
    seen.add(key);
    const row=files[key];
    assert.ok(row,lang+'/'+atomId+' missing manifest record');
    const expectedId=pendingPedagogicAlias(lang,atomId,atom,row,root)?'die Mitglied':atomId;
    assert.deepEqual([String(row.relPath).replace(/^\//,''),row.lang,row.atomId,row.purpose],[rel.replace(/^\//,''),lang,expectedId,'word'],'manifest identity mismatch '+lang+'/'+atomId);
    const path=realpathSync(resolve(root,'public',rel.replace(/^\//,'')));
    const inside=relative(audioRoot,path);
    assert.ok(inside && !inside.startsWith('..') && !isAbsolute(inside),'audio path escapes root');
    const b=readFileSync(path);
    assert.equal(row.bytes,b.length,'manifest byte size mismatch '+lang+'/'+atomId);
    assert.equal(row.sha256,createHash('sha256').update(b).digest('hex'),'manifest SHA mismatch '+lang+'/'+atomId);
    assert.equal(statSync(path).size,b.length,'file changed during check '+lang+'/'+atomId);
    if(row.reviewStatus==='NEEDS_HUMAN_REVIEW' && row.transcriptVerification) {
      assert.equal(row.transcriptVerification.nativeAccentToneVerified,false,'transcript is not native certification');
    }
    count++;checked++;
  }
  console.log(lang+': '+checked+' word MP3 byte identities verified');
}
const historical=Object.keys(files).filter(k=>!seen.has(k));
assert.equal(count,library.totalAtoms,'active word count differs from library manifest');
console.log('All '+count+' referenced word MP3 SHA/size/identity verified; '+historical.length+' unreferenced manifest entries preserved.');
// Optional one-off proof against exact pre-reconciliation Git commit. No network.
const baseArg=process.argv.find(a=>a.startsWith('--base='));
if(baseArg) {
 const base=baseArg.slice(7);assert.match(base,/^[0-9a-f]{40}$/);
 const old=JSON.parse(execFileSync('git',['show',base+':public/data/audio-manifest.json'],{encoding:'utf8',maxBuffer:20*1024*1024})).files;
 let hist=0, newReviewed=0,oldFields=0,wrongSHA=0,missingSHA=0,sizeDrift=0,added=0;
 const measuredFields = new Set(['bytes','sha256','provenanceStatus','observedProviderTag']);
 for(const [k,r] of Object.entries(old)){
  const next=files[k];assert.ok(next,'historical record removed: '+k);
  for(const field of ['provider','voiceId','model'])assert.deepEqual(next[field],r[field],k+' provider/voice/model changed');
  oldFields++;
  if(!seen.has(k)){assert.deepEqual(next,r,k+' historical record changed');hist++;}
  else if(r.transcriptVerification?.status==='VERIFIED_EXACT_TEXT_TWO_OFFLINE_MODELS' && r.reviewStatus==='NEEDS_HUMAN_REVIEW'){assert.deepEqual(next,r,k+' new verified text record changed');newReviewed++;}
  else {for(const key of new Set([...Object.keys(r),...Object.keys(next)]))if(!measuredFields.has(key))assert.deepEqual(next[key],r[key],k+' unrelated historical metadata field changed: '+key);if(r.sha256===undefined || r.sha256===null)missingSHA++;else if(r.sha256!==next.sha256)wrongSHA++;if(r.bytes!==next.bytes)sizeDrift++;}
 }
 for(const [k,r] of Object.entries(files))if(!old[k]){assert.ok(seen.has(k),'unexpected new historical entry');assert.ok(['unverified-existing-clip','legacy-metadata-unverified'].includes(r.provenanceStatus),'new identity provenance must be unverified');assert.equal(r.reviewStatus,'NEEDS_HUMAN_REVIEW');assert.equal(r.provider,undefined);assert.equal(r.voiceId,undefined);assert.equal(r.model,undefined);added++;missingSHA++;sizeDrift++;}
 const measured=manifest.observedByteAudit;
 assert.equal(measured.activeWordIdentities,count);
 assert.equal(measured.nativeCertification,false);
 assert.equal(hist,measured.historicalUnreferencedPreserved);
 assert.equal(newReviewed,measured.newEntriesPreservedByteForByte);
 assert.equal(added,measured.counts.addedMissingRecord);
 assert.equal(wrongSHA,measured.counts.wrongSHA);
 assert.equal(missingSHA,measured.counts.missingSHA);
 assert.equal(sizeDrift,measured.counts.wrongOrMissingBytes);
 console.log(JSON.stringify({base,historicalUnchanged:hist,newVerifiedTextRecordsUnchanged:newReviewed,existingProducerFieldsUnchanged:oldFields,wrongSHA,missingSHA,sizeDrift,addedIdentityRecords:added,nativeCertification:false}));
}
