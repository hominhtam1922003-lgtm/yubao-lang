import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {reverseBulk,STATUS,allowlist} from './bulk-human-plan.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const proofPath='tests/fixtures/mandarin-human-bulk-public.json';
export function bulkProof(root=process.cwd()){const p=path.join(root,proofPath);return fs.existsSync(p)?read(p):undefined}
const observe=(rel,root)=>{const b=fs.readFileSync(path.join(root,'public',rel.slice(1)));return {sha256:sha(b),bytes:b.length}};
export function readBulkHumanHistory(raw,root=process.cwd()){
 const manifest=read(path.join(root,'public/data/audio-manifest.json')),proof=bulkProof(root);
 if(!proof)return {raw,manifest};
 const actual=fs.readFileSync(path.join(root,'public/data/zh-world-compiled.json'));
 assert.equal(sha(actual),proof.languages.zh.afterSHA,'bulk actual corpus drift');
 if(raw.zh)assert.ok([proof.languages.zh.beforeSHA,proof.languages.zh.afterSHA].includes(sha(raw.zh)),'bulk raw corpus drift');
 const prior=reverseBulk({...raw,zh:actual},manifest,proof,r=>observe(r,root));
 if(!raw.zh)delete prior.raw.zh;
 return prior;
}
export function isVerifiedBulkHumanRecord(lang,id,atom,manifest,root=process.cwd()){
 const q=bulkProof(root)?.entries.find(x=>x.lang===lang&&x.id===id);if(!q)return false;
 assert.equal(atom.audioVerification,STATUS);assert.deepEqual(atom,q.after);assert.deepEqual(manifest.files[q.record.sha256.slice(0,20)],q.record);assert.equal(q.record.humanRecorded,true);assert.equal(q.record.nativeReviewed,false);assert.equal(q.record.transcriptVerification.nativeAccentToneVerified,false);
 return true;
}
export function retainedBulkHumanAudio(root=process.cwd()){
 const proof=bulkProof(root);if(!proof)return new Set();
 readBulkHumanHistory({},root);
 return new Set(proof.entries.filter(q=>q.action==='replace').map(q=>q.oldRecord.relPath.slice(1)));
}
export function bulkHumanRuntimeAllowlist(root=process.cwd()){const p=bulkProof(root);return p?allowlist(p):[]}