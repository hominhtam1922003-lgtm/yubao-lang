import {readPolicyHumanSnapshot,readTtsPolicy} from './tts-policy-history.mjs';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {reverseBulk,STATUS,allowlist} from './bulk-human-plan.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const proofDir='tests/fixtures',proofName='mandarin-human-bulk-public.json';
const parsedProofCache=new Map(),inverseCache=new Map();const stats={proofHits:0,proofMisses:0,inverseHits:0,inverseMisses:0};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))freeze(v);}return x};
const limitedSet=(m,k,v,max)=>{if(m.has(k))m.delete(k);m.set(k,v);while(m.size>max)m.delete(m.keys().next().value)};
function proofsAndDigest(root){
 const dir=path.join(root,proofDir),first=path.join(dir,proofName);if(!fs.existsSync(first))return {proofs:[],digest:''};
 const later=fs.readdirSync(dir).filter(f=>/^mandarin-human-bulk-public-\d{3}\.json$/.test(f)).sort();
 for(const [i,f] of later.entries())assert.equal(f,'mandarin-human-bulk-public-'+String(i+2).padStart(3,'0')+'.json','bulk proof sequence gap');
 const files=[proofName,...later],bytes=files.map(f=>{const p=path.join(dir,f);assert.ok(fs.lstatSync(p).isFile()&&!fs.lstatSync(p).isSymbolicLink(),'unsafe proof path');return fs.readFileSync(p)}),digest=sha(JSON.stringify(files.map((f,i)=>[f,sha(bytes[i])]))),key=path.resolve(root)+'|'+digest;
 const cached=parsedProofCache.get(key);if(cached){stats.proofHits++;return {proofs:cached,digest}}
 stats.proofMisses++;const proofs=bytes.map(b=>JSON.parse(b));const ids=new Set(),paths=new Set();
 for(const [i,p] of proofs.entries()){assert.ok(p.entries.length>0);if(i){const prev=proofs[i-1];assert.equal(p.languages.zh.beforeSHA,prev.languages.zh.afterSHA);assert.equal(p.oldManifestSHA,prev.newManifestSHA);}for(const q of p.entries){const id=q.lang+'|'+q.id;assert.ok(!ids.has(id)&&!paths.has(q.record.relPath),'duplicate bulk target/path');ids.add(id);paths.add(q.record.relPath);}}
 limitedSet(parsedProofCache,key,freeze(proofs),2);return {proofs,digest}
}
export function bulkProofs(root=process.cwd()){return proofsAndDigest(root).proofs}
export function bulkProof(root=process.cwd()){return bulkProofs(root)[0]}
function observe(rel,root){
 assert.ok(typeof rel==='string'&&/^\/audio\/v1\/[A-Za-z0-9/-]+\.mp3$/.test(rel)&&!rel.split('/').includes('..'),'unsafe bulk audio observation path');
 const home=fs.realpathSync(path.join(root,'public','audio')),file=fs.realpathSync(path.join(root,'public',rel.slice(1))),inside=path.relative(home,file);
 assert.ok(inside&&!inside.startsWith('..')&&!path.isAbsolute(inside),'bulk audio path escapes root');
 const b=fs.readFileSync(file);return {sha256:sha(b),bytes:b.length};
}
function verifiedObservations(proofs,root){
 const seen=new Map();
 for(const p of proofs)for(const q of p.entries){
  for(const r of [q.record,...(q.action==='replace'?[q.oldRecord]:[])]){
   const rel=r.relPath,actual=seen.get(rel)||observe(rel,root);
   assert.deepEqual(actual,{sha256:r.sha256,bytes:r.bytes},'bulk active/retained byte identity '+rel);seen.set(rel,actual);
  }
 }
 return seen;
}
function reverseThrough(raw,root,limit){
 const {proofs,digest}=proofsAndDigest(root);if(!proofs.length)return {raw,manifest:JSON.parse(fs.readFileSync(path.join(root,'public/data/audio-manifest.json')))};
 const current=fs.readFileSync(path.join(root,'public/data/zh-world-compiled.json'));const policy=readTtsPolicy(root);const originalRaw=raw;const restored=readPolicyHumanSnapshot({...raw,zh:current},root);raw={...restored.raw};if(!originalRaw.zh)delete raw.zh;const manifestRaw=Buffer.from(JSON.stringify(restored.manifest));
 assert.ok(Number.isInteger(limit)&&limit>=0&&limit<=proofs.length);
 const actual=restored.raw.zh,actualSHA=sha(actual),manifestSHA=sha(manifestRaw);
 assert.equal(actualSHA,proofs.at(-1).languages.zh.afterSHA,'bulk actual corpus drift');
 // Current released manifests are canonical compact JSON with optional trailing LF/CRLF.
 // Validate even when requesting latest snapshot and no inverse is required.
 assert.equal(sha(manifestRaw.toString('utf8').replace(/\r?\n$/,'')),proofs.at(-1).newManifestSHA,'bulk actual manifest drift');
 if(originalRaw.zh)assert.ok([proofs[0].languages.zh.beforeSHA,...proofs.map(p=>p.languages.zh.afterSHA),...(policy?[policy.languages.zh.afterSHA]:[])].includes(sha(originalRaw.zh)),'bulk raw corpus drift');
 // Every access re-reads the actual active + retained clip bytes, and checks each
 // exact expected SHA/size. The cache can only skip repeat pure JSON computation.
 const observed=verifiedObservations(proofs,root);
 const observationDigest=sha(JSON.stringify([...observed.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0)));
 const key=[path.resolve(root),digest,actualSHA,manifestSHA,limit,observationDigest].join('|');
 let result=inverseCache.get(key);
 if(result){stats.inverseHits++;}
 else{
  stats.inverseMisses++;let prior={raw:{zh:actual},manifest:JSON.parse(manifestRaw)};
  for(const p of proofs.slice(limit).reverse())prior=reverseBulk(prior.raw,prior.manifest,p,r=>{assert.ok(observed.has(r),'unobserved proof path');return observed.get(r)});
  result={zh:Buffer.from(prior.raw.zh),manifestBytes:Buffer.from(JSON.stringify(prior.manifest))};
  limitedSet(inverseCache,key,result,3);
 }
 // Copy so no consumer can mutate the memoized inverse across calls.
 const out={...raw};if(raw.zh)out.zh=Buffer.from(result.zh);return {raw:out,manifest:JSON.parse(result.manifestBytes)};
}
export function historyVerificationStats(){return {...stats}}
export function readBulkHumanHistory(raw,root=process.cwd()){return reverseThrough(raw,root,0)}
export function readBulkHumanSnapshot(raw,afterCount,root=process.cwd()){assert.ok(Number.isInteger(afterCount)&&afterCount>=0&&afterCount<=bulkProofs(root).length);return reverseThrough(raw,root,afterCount)}
export function readFirstBulkHumanSnapshot(raw,root=process.cwd()){return readBulkHumanSnapshot(raw,1,root)}
export function bulkHumanCount(root=process.cwd()){return bulkProofs(root).reduce((n,p)=>n+p.entries.length,0)}
export function isVerifiedBulkHumanRecord(lang,id,atom,manifest,root=process.cwd()){
 const q=bulkProofs(root).flatMap(p=>p.entries).find(x=>x.lang===lang&&x.id===id);if(!q)return false;
 assert.equal(atom.audioVerification,STATUS);assert.deepEqual(atom,q.after);assert.deepEqual(manifest.files[q.record.sha256.slice(0,20)],q.record);assert.equal(q.record.humanRecorded,true);assert.equal(q.record.nativeReviewed,false);assert.equal(q.record.transcriptVerification.nativeAccentToneVerified,false);
 return true;
}
export function retainedBulkHumanAudio(root=process.cwd()){
 const proofs=bulkProofs(root);if(!proofs.length)return new Set();readBulkHumanHistory({},root);
 return new Set(proofs.flatMap(p=>p.entries.filter(q=>q.action==='replace').map(e=>e.oldRecord.relPath.slice(1))));
}
export function bulkHumanRuntimeAllowlist(root=process.cwd()){return bulkProofs(root).flatMap(p=>allowlist(p))}