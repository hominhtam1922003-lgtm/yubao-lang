import fs from 'node:fs';
import {readPedagogicEvent,reversePedagogicSnapshot} from './pedagogic-history.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const buf=x=>Buffer.from(JSON.stringify(x));
const eventPath='tests/fixtures/tts-policy-restore-public.json';
const libArchive='tests/fixtures/tts-policy-before-library-public.json';
const file=l=>'public/data/'+l+'-world-compiled.json';
const mf='public/data/audio-manifest.json';
const key=p=>p.split('?')[0].split('/').at(-1).slice(0,-4);
const read=(root,f)=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const exact=(root,r)=>{
 const rel=r.relPath;
 assert.match(rel,/^\/audio\/v1\/(?:zh|en|en-AU|ja|ko|th|de|fr)\/words\/[0-9a-f]{20}\.mp3$/);
 const home=fs.realpathSync(path.join(root,'public/audio'));
 const target=fs.realpathSync(path.join(root,'public',rel.slice(1)));
 const inside=path.relative(home,target);assert.ok(inside&&!inside.startsWith('..')&&!path.isAbsolute(inside));
 const b=fs.readFileSync(target);assert.deepEqual({bytes:b.length,sha256:sha(b)},{bytes:r.bytes,sha256:r.sha256});
};
const canonicalManifest=b=>sha(b.toString('utf8').replace(/\r?\n$/,''));
export const canonicalLibraryArchiveSHA=b=>sha(b.toString('utf8').replace(/\r\n/g,'\n'));
const librarySemantic=x=>{const {generatedAt,...rest}=x;return sha(buf(rest));};
const runtimeFrom=entries=>entries.map(e=>({id:e.id,lang:e.lang,locale:({zh:'zh-cn',en:'en-us','en-AU':'en-au',ja:'ja-jp',de:'de-de',th:'th-th'})[e.lang],mode:e.mode,ttsPath:e.mode==='pending'?'':e.after.a,lessonId:e.lessonId??null}));
const runtimeText=entries=>'// Generated exact user TTS-only policy. Historical human files remain archived.\nexport const TTS_ONLY_POLICY = '+JSON.stringify(runtimeFrom(entries),null,2)+' as const;\n';
function priorProofRows(root){
 const dir=path.join(root,'tests/fixtures'), names=fs.readdirSync(dir).filter(f=>/^mandarin-human-bulk-public(?:-\d{3})?\.json$/.test(f)).sort((a,b)=>a==='mandarin-human-bulk-public.json'?-1:b==='mandarin-human-bulk-public.json'?1:a.localeCompare(b));
 const rows=new Map();
 for(const name of names){for(const q of read(root,'tests/fixtures/'+name).entries){assert.equal(q.lang,'zh');assert.equal(q.action,'replace');assert.equal(q.reason,'human-preference');const k=q.lang+'|'+q.id;assert.ok(!rows.has(k));rows.set(k,{before:q.after,restored:q.before,humanRecord:q.record,ttsRecord:q.oldRecord,sourceProof:name,sourceKind:'retained'});}}
 for(const name of ['ja-human2-public.json','human-new4-public.json','human-next3-public.json'])for(const q of read(root,'tests/fixtures/'+name).entries){
  const lang=q.lang??'ja',k=lang+'|'+q.id;assert.ok(!rows.has(k));rows.set(k,{before:q.after??q.atom,humanRecord:q.record,sourceProof:name,sourceKind:'unavailable',lessonId:q.lesson?.id??null});
 }
 return rows;
}
export function readTtsPolicy(root=process.cwd()){const f=path.join(root,eventPath);return fs.existsSync(f)?read(root,eventPath):null;}
export function policyRows(root=process.cwd()){return new Map((readTtsPolicy(root)?.entries??[]).map(e=>[e.lang+'|'+e.id,e]));}
export function archivedPolicyPaths(root=process.cwd()){return new Set((readTtsPolicy(root)?.entries??[]).map(e=>e.humanRecord.relPath.slice(1)));}
export function isTtsPolicyPending(entry){return entry?.mode==='pending';}
export function reversePolicy(raw,manifest,proof,root=process.cwd()){
 if(!proof)return {raw,manifest};
 const pedagogic=reversePedagogicSnapshot(raw,root);raw=pedagogic.raw;
 assert.equal(proof.schema,1);assert.equal(proof.base,'b40ac11dadc6f693f939b674de11c81632e1d6f7');
 const old=priorProofRows(root);assert.equal(old.size,880);assert.equal(proof.entries.length,old.size);
 assert.equal(proof.entries.filter(e=>e.mode==='restored').length,871);assert.equal(proof.entries.filter(e=>e.mode==='pending').length,9);assert.equal(proof.entries.some(e=>e.mode==='generated'),false,'new generated output is not approved in this policy release');
 const m=structuredClone(manifest),nextRaw={...raw},docs={},preserveRaw=new Set();
 for(const [lang,h] of Object.entries(proof.languages)){
  const b=pedagogic.corpora[lang]??fs.readFileSync(path.join(root,file(lang)));assert.equal(sha(b),h.afterSHA,'current TTS-policy corpus drift '+lang);
  docs[lang]=JSON.parse(b);
  if(raw[lang]&&![h.beforeSHA,h.afterSHA].includes(sha(raw[lang]))){
   const known=lang==='ja'?['ja-human2-public.json','ja-tail-audio-public.json'].flatMap(f=>{const p=read(root,'tests/fixtures/'+f);return [p.beforeSHA,p.afterSHA]}):[];
   assert.ok(known.includes(sha(raw[lang])),'caller corpus mismatch '+lang);preserveRaw.add(lang);
  }
 }
 const ids=new Set(),newKeys=new Set(),normIds=new Set();
 for(const e of proof.entries){
  const id=e.lang+'|'+e.id,q=old.get(id);assert.ok(q&&!ids.has(id),'unknown/duplicate policy entry');ids.add(id);const norm=e.lang+'|'+e.id.normalize('NFC').trim().toLowerCase();assert.ok(!normIds.has(norm),'normalized policy collision');normIds.add(norm);
  assert.equal(e.sourceProof,q.sourceProof);assert.deepEqual(e.before,q.before);assert.deepEqual(e.humanRecord,q.humanRecord);assert.deepEqual(m.files[key(e.humanRecord.relPath)],e.humanRecord);exact(root,e.humanRecord);
  assert.deepEqual(docs[e.lang].atoms[e.id],e.after,'exact active atom '+id);
  if(e.mode==='restored'){
   assert.equal(q.sourceKind,'retained');assert.deepEqual(e.after,q.restored);assert.deepEqual(e.ttsRecord,q.ttsRecord);
   assert.deepEqual(m.files[key(e.ttsRecord.relPath)],e.ttsRecord);exact(root,e.ttsRecord);
  }else if(e.mode==='pending'){
   assert.equal(q.sourceKind,'unavailable');const after={...q.before};delete after.audioVerification;after.audioReview='needs-phonetic-verification';assert.deepEqual(e.after,after);assert.equal(e.ttsRecord,undefined);assert.equal(e.lessonId,q.lessonId);
  }else if(e.mode==='generated'){
   assert.equal(q.sourceKind,'unavailable');const r=e.ttsRecord;assert.ok(r&&r.humanRecorded===false&&r.aiGenerated===true&&r.nativeReviewed===false&&r.reviewStatus==='NEEDS_HUMAN_REVIEW');
   const ev=e.generationEvidence;assert.ok(ev&&ev.independentPronunciationCertified===false&&ev.boundaryTextExact===true&&ev.boundaryTimingsMonotonic===true&&ev.providerTextOnlyEvidence===true&&ev.technicalQA===true);assert.equal(ev.requestedText,e.id);assert.equal(ev.providerVoiceLocale,r.locale);assert.equal(ev.final.sha256,r.sha256);assert.equal(ev.final.bytes,r.bytes);assert.equal(ev.finalPCM.clippedSamples,0);assert.ok(ev.finalPCM.peakDbFS<0);assert.equal(r.transcriptVerification,undefined);
   assert.deepEqual([r.lang,r.atomId,r.audioText,r.purpose],[e.lang,e.id,e.id,'word']);assert.equal(r.relPath,'/audio/v1/'+e.lang+'/words/'+r.sha256.slice(0,20)+'.mp3');assert.match(e.after.a,/^\S+\?v=(?:ms70|tts-[0-9a-f]{12})$/);
   const after={...q.before,a:e.after.a};delete after.audioVerification;delete after.audioReview;delete after.retiredAudioPaths;after.audioVerification='tts-provider-text-only-needs-pronunciation-review';assert.deepEqual(e.after,after);
   const k=key(r.relPath);assert.ok(!newKeys.has(k));newKeys.add(k);assert.deepEqual(m.files[k],r);exact(root,r);delete m.files[k];assert.equal(e.lessonId,q.lessonId);
  }else assert.fail('unknown TTS policy mode');
  docs[e.lang].atoms[e.id]=e.before;
 }
 assert.equal(ids.size,old.size);
 assert.equal(fs.readFileSync(path.join(root,'src/core/ttsPolicy.generated.ts'),'utf8').replace(/\r\n/g,'\n'),runtimeText(proof.entries),'runtime TTS policy differs from validated event');
 // Both the active manifest bytes and exact archived manifest are pinned.
 assert.equal(canonicalManifest(fs.readFileSync(path.join(root,mf))),proof.afterManifestSHA);
 Object.assign(m,proof.oldManifestHeader);assert.equal(sha(buf(m)),proof.beforeManifestSHA);
 for(const [lang,d] of Object.entries(docs)){const b=buf(d);assert.equal(sha(b),proof.languages[lang].beforeSHA,'policy inverse corpus '+lang);if(raw[lang]&&!preserveRaw.has(lang))nextRaw[lang]=b;}
 const lib=fs.readFileSync(path.join(root,libArchive));assert.equal(canonicalLibraryArchiveSHA(lib),proof.beforeLibrarySHA);
 return {raw:nextRaw,manifest:m,library:JSON.parse(lib)};
}
export function readPolicyHumanSnapshot(raw={},root=process.cwd()){
 const m=read(root,mf),p=readTtsPolicy(root);if(!p)return {raw,manifest:m,library:fs.existsSync(path.join(root,'public/data/library-manifest.json'))?read(root,'public/data/library-manifest.json'):undefined};
 const result=reversePolicy(raw,m,p,root);assert.match(p.afterLibrarySemanticSHA,/^[a-f0-9]{64}$/,'unsealed policy library');assert.equal(librarySemantic(reversePedagogicSnapshot({},root).library??read(root,'public/data/library-manifest.json')),p.afterLibrarySemanticSHA,'actual policy library drift');return result;
}
export function createPolicyPlan(root=process.cwd(),generated={}){
 assert.equal(Object.keys(generated).length,0,'new generated outputs are not approved in this release');
 const history=priorProofRows(root);assert.equal(history.size,880);
 const oldManifest=read(root,mf),m=structuredClone(oldManifest),languages={},docs={},entries=[];
 for(const [keyId,q] of history){
  const lang=keyId.slice(0,keyId.indexOf('|')),id=keyId.slice(keyId.indexOf('|')+1);
  if(!docs[lang]){const b=fs.readFileSync(path.join(root,file(lang)));docs[lang]=JSON.parse(b);languages[lang]={beforeSHA:sha(b)};}
  assert.deepEqual(docs[lang].atoms[id],q.before);assert.deepEqual(m.files[key(q.humanRecord.relPath)],q.humanRecord);exact(root,q.humanRecord);
  const row={lang,id,sourceProof:q.sourceProof,before:q.before,humanRecord:q.humanRecord};
  if(q.sourceKind==='retained'){row.mode='restored';row.after=q.restored;row.ttsRecord=q.ttsRecord;assert.deepEqual(m.files[key(row.ttsRecord.relPath)],row.ttsRecord);exact(root,row.ttsRecord);}
  else if(generated[keyId]){const g=generated[keyId],r=g.record;row.mode='generated';row.lessonId=q.lessonId;row.ttsRecord=r;row.after={...q.before,a:g.url};delete row.after.audioVerification;delete row.after.audioReview;delete row.after.retiredAudioPaths;row.after.audioVerification='tts-provider-text-only-needs-pronunciation-review';assert.ok(!m.files[key(r.relPath)]);m.files[key(r.relPath)]=r;exact(root,r);row.generationEvidence=g.evidence;}
  else {row.mode='pending';row.lessonId=q.lessonId;row.after={...q.before};delete row.after.audioVerification;row.after.audioReview='needs-phonetic-verification';row.reason='No valid retained or newly verified TTS; historical human audio retained but playback disabled.';}
  docs[lang].atoms[id]=row.after;entries.push(row);
 }
 const oldManifestHeader={totalFiles:oldManifest.totalFiles,trimmedFiles:oldManifest.trimmedFiles,updatedAt:oldManifest.updatedAt};
 if(entries.some(e=>e.mode==='generated')){m.totalFiles=Object.keys(m.files).length;m.trimmedFiles=Object.values(m.files).filter(x=>x.trimmed).length;m.updatedAt='2026-12-27T03:30:00.000Z';}
 const buffers={};for(const[l,d]of Object.entries(docs)){buffers[l]=buf(d);languages[l].afterSHA=sha(buffers[l]);}
 const lib=fs.readFileSync(path.join(root,'public/data/library-manifest.json'));
 const event={schema:1,base:'b40ac11dadc6f693f939b674de11c81632e1d6f7',reason:'User requested TTS only; historical human proofs and licensed archive preserved.',languages,beforeManifestSHA:sha(buf(oldManifest)),afterManifestSHA:sha(buf(m)),oldManifestHeader,beforeLibrarySHA:canonicalLibraryArchiveSHA(lib),entries};
 const runtime=runtimeFrom(entries);
 return {event,buffers,manifest:m,lib,runtime};
}
export function applyPolicyPlan(plan,root=process.cwd()){
 const p=path.join(root,eventPath);assert.ok(!fs.existsSync(p),'policy already exists');
 for(const[l,b]of Object.entries(plan.buffers))fs.writeFileSync(path.join(root,file(l)),b);
 if(plan.event.beforeManifestSHA!==plan.event.afterManifestSHA)fs.writeFileSync(path.join(root,mf),buf(plan.manifest));
 fs.writeFileSync(path.join(root,libArchive),plan.lib,{flag:'wx'});
 fs.writeFileSync(p,JSON.stringify(plan.event,null,2)+'\n',{flag:'wx'});
 fs.writeFileSync(path.join(root,'src/core/ttsPolicy.generated.ts'),runtimeText(plan.event.entries));
 reversePolicy(Object.fromEntries(Object.keys(plan.buffers).map(l=>[l,plan.buffers[l]])),plan.manifest,plan.event,root);
}

export function sealTtsPolicyLibrary(root=process.cwd()){
 const p=path.join(root,eventPath),event=read(root,eventPath);
 assert.equal(event.afterLibrarySemanticSHA,undefined,'policy library already sealed');
 reversePolicy({},read(root,mf),event,root);
 event.afterLibrarySemanticSHA=librarySemantic(read(root,'public/data/library-manifest.json'));
 fs.writeFileSync(p,JSON.stringify(event,null,2)+'\n');
 readPolicyHumanSnapshot({},root);
}

/** Only exact active policy corpus maps to archived pre-policy data. Earlier
 * historical inputs remain untouched for their original exact guards. */
export function maybePolicyHistoricalCorpus(corpus,root=process.cwd()){
 const p=readTtsPolicy(root),lang=corpus?.lang??'zh',h=p?.languages?.[lang];
 const b=buf(corpus),later=readPedagogicEvent(root)?.languages?.[lang];
 // Only exact current later-corrected data maps through the validated pedagogic inverse.
 if(later&&sha(b)===later.afterSHA)return JSON.parse(readPolicyHumanSnapshot({[lang]:b},root).raw[lang]);
 if(!h||sha(b)!==h.afterSHA)return corpus;
 return JSON.parse(readPolicyHumanSnapshot({[lang]:b},root).raw[lang]);
}
