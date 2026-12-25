import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {reverseBulk,STATUS,allowlist} from './bulk-human-plan.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const proofDir='tests/fixtures',proofName='mandarin-human-bulk-public.json';
export function bulkProofs(root=process.cwd()){
 const dir=path.join(root,proofDir),first=path.join(dir,proofName);if(!fs.existsSync(first))return [];
 const later=fs.readdirSync(dir).filter(f=>/^mandarin-human-bulk-public-\d{3}\.json$/.test(f)).sort();
 for(const [i,f] of later.entries())assert.equal(f,'mandarin-human-bulk-public-'+String(i+2).padStart(3,'0')+'.json','bulk proof sequence gap');
 const proofs=[read(first),...later.map(f=>read(path.join(dir,f)))];const ids=new Set(),paths=new Set();
 for(const [i,p] of proofs.entries()){assert.equal(p.entries.length>0,true);if(i){const prev=proofs[i-1];assert.equal(p.languages.zh.beforeSHA,prev.languages.zh.afterSHA);assert.equal(p.oldManifestSHA,prev.newManifestSHA);}for(const q of p.entries){const id=q.lang+'|'+q.id;assert.ok(!ids.has(id)&&!paths.has(q.record.relPath),'duplicate bulk target/path');ids.add(id);paths.add(q.record.relPath);}}
 return proofs;
}
export function bulkProof(root=process.cwd()){return bulkProofs(root)[0]}
const observe=(rel,root)=>{const b=fs.readFileSync(path.join(root,'public',rel.slice(1)));return {sha256:sha(b),bytes:b.length}};
function reverseThrough(raw,root,limit){
 const manifest=read(path.join(root,'public/data/audio-manifest.json')),proofs=bulkProofs(root);
 if(!proofs.length)return {raw,manifest};
 const actual=fs.readFileSync(path.join(root,'public/data/zh-world-compiled.json'));
 assert.equal(sha(actual),proofs.at(-1).languages.zh.afterSHA,'bulk actual corpus drift');
 if(raw.zh)assert.ok([proofs[0].languages.zh.beforeSHA,...proofs.map(p=>p.languages.zh.afterSHA)].includes(sha(raw.zh)),'bulk raw corpus drift');
 let prior={raw:{...raw,zh:actual},manifest};
 for(const p of proofs.slice(limit).reverse())prior=reverseBulk(prior.raw,prior.manifest,p,r=>observe(r,root));
 if(!raw.zh)delete prior.raw.zh;
 return prior;
}
export function readBulkHumanHistory(raw,root=process.cwd()){return reverseThrough(raw,root,0)}
/** Validated snapshot following the first bulk release, reversing only newer batches. */
export function readBulkHumanSnapshot(raw,afterCount,root=process.cwd()){assert.ok(Number.isInteger(afterCount)&&afterCount>=0&&afterCount<=bulkProofs(root).length);return reverseThrough(raw,root,afterCount)}
export function readFirstBulkHumanSnapshot(raw,root=process.cwd()){return readBulkHumanSnapshot(raw,1,root)}
export function bulkHumanCount(root=process.cwd()){return bulkProofs(root).reduce((n,p)=>n+p.entries.length,0)}
export function isVerifiedBulkHumanRecord(lang,id,atom,manifest,root=process.cwd()){
 const q=bulkProofs(root).flatMap(p=>p.entries).find(x=>x.lang===lang&&x.id===id);if(!q)return false;
 assert.equal(atom.audioVerification,STATUS);assert.deepEqual(atom,q.after);assert.deepEqual(manifest.files[q.record.sha256.slice(0,20)],q.record);assert.equal(q.record.humanRecorded,true);assert.equal(q.record.nativeReviewed,false);assert.equal(q.record.transcriptVerification.nativeAccentToneVerified,false);
 return true;
}
export function retainedBulkHumanAudio(root=process.cwd()){
 const proofs=bulkProofs(root);if(!proofs.length)return new Set();
 readBulkHumanHistory({},root);
 return new Set(proofs.flatMap(p=>p.entries.filter(q=>q.action==='replace').map(e=>e.oldRecord.relPath.slice(1))));
}
export function bulkHumanRuntimeAllowlist(root=process.cwd()){return bulkProofs(root).flatMap(p=>allowlist(p))}