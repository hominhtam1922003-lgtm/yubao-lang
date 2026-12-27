import {checkAishellExcerptRecord,checkAlignedExcerptToneEvidence} from './aishell-excerpt-source.mjs';
import {checkAishellRecord, aishellLicense} from './aishell-source.mjs';
import assert from 'node:assert/strict';
import {verifyToneEvidence,verifyIsolatedPitchCorroboration,verifySingleSyllableASR,verifyCompoundSourceTextStability,verifyWholeWordASR} from './mandarin-bulk-queue.mjs';
import {createHash} from 'node:crypto';
import {verifyIndependentWeiProof} from './mandarin-independent-wei.mjs';
export const STATUS='human-recorded-text-verified-needs-native-review';
const LOCALE={zh:'zh-CN',en:'en-US','en-AU':'en-AU',ja:'ja-JP',ko:'ko-KR',th:'th-TH',de:'de-DE',fr:'fr-FR'};
const LICENSE={'Apache-2.0':aishellLicense,'CC BY 2.0 fr':'https://creativecommons.org/licenses/by/2.0/fr/deed.en','CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/','CC BY-SA 4.0':'https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 3.0':'https://creativecommons.org/licenses/by-sa/3.0/','CC0 1.0':'https://creativecommons.org/publicdomain/zero/1.0/'};
const H=/^[0-9a-f]{64}$/;
const hash=x=>createHash('sha256').update(x).digest('hex'), json=x=>Buffer.from(JSON.stringify(x)), clone=structuredClone;
const key=r=>r.split('?')[0].split('/').at(-1).replace(/\.mp3$/,'');
const rawPath=r=>r.split('?')[0];
const normalize=x=>String(x).normalize('NFC').trim().toLocaleLowerCase('en-US').replace(/[.!?。！？]$/,'');
const ASR_MODELS=new Set(['base','small','turbo','large-v3']);
export const canonicalPath=(lang,h)=>'/audio/v1/'+lang+'/words/'+h.slice(0,20)+'.mp3';
export const canonicalUrl=(lang,h)=>canonicalPath(lang,h)+'?v=human-'+h.slice(0,12);
const licenseUrl=r=>LICENSE[r.sourceLicense];
const https=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port}catch{return false}};
const host=s=>new URL(s).hostname;
const sourceHosts={
 'wei-gao-human':[['commons.wikimedia.org'],['upload.wikimedia.org']],
 'commons-human':[['commons.wikimedia.org'],['upload.wikimedia.org']],
 'lingua-libre-human':[['commons.wikimedia.org','lingualibre.org'],['upload.wikimedia.org','lingualibre.org']],
 'aishell3-human':[['github.com'],['raw.githubusercontent.com']],
 'aishell3-excerpt-human':[['github.com'],['raw.githubusercontent.com']],
 'audio-cmn-human':[['github.com'],['raw.githubusercontent.com']],
 'wanikani-human':[['github.com'],['raw.githubusercontent.com','github.com','media.githubusercontent.com']],
 'shtooka-human':[['shtooka.net','www.shtooka.net','yojik.eu','www.yojik.eu'],['shtooka.net','www.shtooka.net','yojik.eu','www.yojik.eu']],
 'tatoeba-human':[['tatoeba.org','www.tatoeba.org'],['tatoeba.org','www.tatoeba.org','audio.tatoeba.org']]
};
const inspect=(stat,rel,h,b)=>{assert.match(h,H);assert.ok(Number.isInteger(b)&&b>0);assert.deepEqual(stat(rel),{sha256:h,bytes:b},'byte identity '+rel)};
function recordCheck(q,atom,stat) {
 const r=q.record;
 assert.ok(LOCALE[q.lang]);assert.deepEqual([r.atomId,r.lang,r.locale,r.audioText,r.expectedPronunciation],[q.id,q.lang,LOCALE[q.lang],q.id,atom.p]);
 assert.deepEqual([r.humanRecorded,r.aiGenerated,r.nativeReviewed,r.reviewStatus],[true,false,false,'NEEDS_HUMAN_REVIEW']);
 assert.ok(['commons-human','lingua-libre-human','wanikani-human','shtooka-human','tatoeba-human','audio-cmn-human','wei-gao-human','aishell3-human','aishell3-excerpt-human'].includes(r.provider));
 assert.ok(r.speakerAttribution&&r.sourceRecordingTitle&&r.sourceLocaleEvidence&&r.attribution&&r.modifications);
 if(r.sourceLicense==='Apache-2.0')assert.ok(['aishell3-human','aishell3-excerpt-human'].includes(r.provider));
 assert.ok(https(r.sourcePage)&&https(r.sourceDownloadURL)&&licenseUrl(r)&&licenseUrl(r)===r.sourceLicenseURL);const hosts=sourceHosts[r.provider];assert.ok(hosts[0].includes(host(r.sourcePage))&&hosts[1].includes(host(r.sourceDownloadURL)),'unapproved source host');if(r.provider==='audio-cmn-human')assert.ok(new URL(r.sourcePage).pathname.startsWith('/hugolpz/audio-cmn/')&&new URL(r.sourceDownloadURL).pathname.startsWith('/hugolpz/audio-cmn/3b48e380c5eb5d23c1d3d815d52c182a812c81c8/96k/hsk/'),'pinned Audio-CMN source required');if(r.provider==='wanikani-human')assert.ok(new URL(r.sourcePage).pathname.toLowerCase().startsWith('/tofugu/'),'official source repository required');
 assert.match(r.sourceSHA256,H);assert.ok(r.sourceBytes>0);
 assert.equal(r.relPath,canonicalPath(q.lang,r.sha256));inspect(stat,r.relPath,r.sha256,r.bytes);
 assert.ok(r.truePeakDb<=-3&&r.lufsI>=-23&&r.lufsI<=-18&&r.clippedRatio===0);
 assert.ok(r.headSilenceSeconds>=.14&&r.tailSilenceSeconds>=.19&&r.durationSeconds>0);
 const t=r.transcriptVerification;const aliasStatus=t.status==='VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS',pairStatus=t.status==='VERIFIED_EXACT_LEXICAL_PAIR_TWO_OFFLINE_MODELS';assert.deepEqual([t.noPrompt,t.nativeAccentToneVerified],[true,false]);assert.ok(t.status==='VERIFIED_EXACT_TEXT_TWO_OFFLINE_MODELS'||((aliasStatus||pairStatus)&&['audio-cmn-human','wei-gao-human','aishell3-human','aishell3-excerpt-human','lingua-libre-human'].includes(r.provider)));
 assert.equal(t.rawAndNormalized.length,4);
 const stages=['original','final'];let models;
 for(const stage of stages){const rows=t.rawAndNormalized.filter(x=>x.stage===stage);assert.equal(rows.length,2);const names=rows.map(x=>x.model).sort();assert.equal(new Set(names).size,2);assert.ok(names.every(m=>ASR_MODELS.has(m)));if(!aliasStatus&&!pairStatus)assert.ok(rows.every(x=>normalize(x.transcript)===normalize(q.id)),'raw/final dual ASR mismatch');if(models)assert.deepEqual(names,models);models=names;}
 // Separate reviewed evidence, not inferred from transcript strings. A content-bound pair of hashes,
 // explicit no-repeat/tail/timing checks, exact sense/reading/source review and gate approval.
 const e=q.evidence;
 assert.deepEqual([e.sourceSHA256,e.finalSHA256,e.exactOrthography,e.readingSenseChecked,e.licenseChecked,e.localeChecked,e.noRepeatRaw,e.noRepeatFinal,e.noTrailingSpeech,e.noCut],[r.sourceSHA256,r.sha256,true,true,true,true,true,true,true,true]);
 assert.ok(e.localeEvidenceRef&&e.lexicalEvidenceRef&&e.qaReportSHA256&&H.test(e.qaReportSHA256));
 assert.ok(['user-audition-approved','strict-two-model-human-source'].includes(e.disposition));
 if(e.disposition==='user-audition-approved')assert.equal(r.userAuditionApprovedSoundQuality,true);
 if(['audio-cmn-human','wei-gao-human','aishell3-human','aishell3-excerpt-human','lingua-libre-human'].includes(r.provider)){
  assert.equal(q.lang,'zh');const cmn=q.mandarinSourceRow,ph=q.mandarinToneEvidence;assert.ok(cmn&&ph);
  assert.deepEqual([cmn.atomId,cmn.text,cmn.pinyin,cmn.meaningVI,cmn.sourceUrl,cmn.sourceBytes],[q.id,q.id,atom.p,atom.v,r.sourceDownloadURL,r.sourceBytes]);
  assert.deepEqual([ph.rawSourceSHA256,ph.finalSHA256],[r.sourceSHA256,r.sha256]);if(r.provider==='aishell3-excerpt-human'){checkAishellExcerptRecord(r,cmn);checkAlignedExcerptToneEvidence(cmn,ph);assert.equal(ph.exactSourceExcerptVerified,true);assert.ok(!ph.exactSourceGitBlobVerified&&!ph.exactPublishedSourceSHA1Verified);}else if(r.provider==='aishell3-human'){checkAishellRecord(r,cmn);assert.equal(ph.exactSourceGitBlobVerified,true);}else if(r.provider==='audio-cmn-human')assert.equal(ph.exactSourceGitBlobVerified,true);else {assert.equal(ph.exactPublishedSourceSHA1Verified,true);assert.equal(r.sourcePublishedSHA1,cmn.sourcePublishedSHA1);assert.match(r.sourcePublishedSHA1,/^[0-9a-f]{40}$/);if(r.provider==='lingua-libre-human'){assert.ok(['CC BY-SA 4.0','CC0 1.0'].includes(r.sourceLicense));assert.ok(r.sourcePage.startsWith('https://commons.wikimedia.org/wiki/File:LL-Q9192_')&&r.sourceDownloadURL.startsWith('https://upload.wikimedia.org/wikipedia/commons/'));assert.equal(cmn.sourceMetadataVerified,true);assert.ok(r.speakerAttribution&&cmn.sourceRecordingTitle===r.sourceRecordingTitle);}else{assert.equal(r.speakerAttribution,'Wei Gao, Vion Nicolas');assert.equal(r.sourceLicense,'CC BY 2.0 fr');if(cmn.independentSourceProvenance)verifyIndependentWeiProof(cmn,r);else assert.equal(cmn.sourceDistinctFromHeld,true);assert.ok(r.sourcePage.startsWith('https://commons.wikimedia.org/wiki/File:Zh-'));}}assert.equal(q.action,'replace');if(aliasStatus){const v=verifySingleSyllableASR(cmn,t.rawAndNormalized.map(x=>({...x,variant:x.stage==='original'?'raw':'final'})),q.mandarinAliases);assert.equal(v.status,t.status);assert.equal(t.characterIdentityCertified,false);assert.deepEqual(t.phoneticAliasEvidence,v.rows);}if(pairStatus){const v=verifyWholeWordASR(cmn,t.rawAndNormalized.map(x=>({...x,variant:x.stage==='original'?'raw':'final'})),q.mandarinOrthographyPair);assert.equal(v.status,t.status);assert.deepEqual(t.lexicalPairEvidence,v.rows);}assert.deepEqual([cmn.oldAudioUrl,cmn.oldSha256,cmn.oldBytes],[q.before.a,q.oldRecord.sha256,q.oldRecord.bytes]);
  if(ph.method==='isolated-f0-corroboration-v1')verifyIsolatedPitchCorroboration(cmn,ph);else if(ph.method==='compound-source-text-pitch-stability-v1')verifyCompoundSourceTextStability(cmn,ph);else verifyToneEvidence(cmn,ph);
 }
 return r;
}
function atomCheck(a){assert.ok(a.p&&a.v&&!a.readingReview&&!a.senseReview);assert.ok(!a.audioVerification&&!a.retiredAudioPaths,'existing human/other verified audio requires a separate migration');}
function addCheck(d,q) {
 const a=q.atom,l=q.lesson;
 assert.ok(!Object.hasOwn(d.atoms,q.id),'already exists');
 assert.equal(normalize(q.id),normalize(q.id.trim()));assert.ok(q.id.trim().length);
 assert.ok(q.evidence.independentLexicalUnit===true&&q.evidence.missingSenseChecked===true,'not a verified missing independent unit');
 assert.deepEqual([a.r,a.t,a.parts,a.up,a.prod],[1,1,[],[],0]);assert.ok(a.v&&a.p&&!a.ex&&!a.audioReview&&!a.readingReview&&!a.senseReview&&!a.audioVerification&&!a.retiredAudioPaths&&a.a===undefined);
 assert.ok(!Object.keys(d.atoms).some(id=>normalize(id)===normalize(q.id)),'normalized duplicate');
 assert.deepEqual([l.r,l.t,l.w,l.bt,l.br],[1,1,[q.id],'root',[]]);
 assert.ok(!d.lessons.some(x=>x.id===l.id||x.u===l.u));assert.equal(l.u,Math.max(...d.lessons.map(x=>x.u))+1);
 const pos=d.lessons.findLastIndex(x=>x.r===1&&x.t===1);assert.ok(pos>=0);assert.equal(d.lessons[pos].id,q.insertAfter);assert.equal(l.tu,Math.max(...d.lessons.filter(x=>x.r===1&&x.t===1).map(x=>x.tu))+1);
 assert.ok(d.themes.some(t=>t.id===l.th));assert.deepEqual(a.th,[l.th]);
 const allowed=new Set(d.lessons.slice(0,pos+1).flatMap(x=>x.w));
 // Options in this metadata are candidates only; runtime still filters actual mastered IDs.
 assert.ok(Array.isArray(a.studyDistractors)&&new Set(a.studyDistractors).size===a.studyDistractors.length);
 for(const id of a.studyDistractors)assert.ok(allowed.has(id)&&d.atoms[id].r===1&&d.atoms[id].t===1&&!d.atoms[id].senseReview&&!d.atoms[id].readingReview&&(!d.atoms[id].studyDistractors||d.atoms[id].studyDistractors.includes(q.id)),'invalid candidate '+id);
 return pos;
}
const counters=['rawWords','closedTotal','rawSingles','totalSingles'];
function updateCounts(d,n,topicUpdate){for(const k of counters){assert.ok(Number.isInteger(d.audit[k]));d.audit[k]+=n}topicUpdate(d)}
/** No filesystem writes. All input bytes come from exact locked baseline, observations from caller's
 * verified old and staged new files; topicUpdate is existing summarize/validate function. */
export function planBulk({raw,manifest,manifestRaw,ledger,base,stat,evidenceStat,mandarinAliasMap,mandarinPairs,topicUpdate}) {
 assert.match(base,/^[0-9a-f]{40}$/);assert.equal(ledger.base,base);assert.equal(hash(manifestRaw),ledger.oldManifestSHA);assert.deepEqual(JSON.parse(manifestRaw),manifest);
 assert.equal(typeof evidenceStat,"function","independent raw and QA artifact observations required");assert.equal(ledger.schemaVersion,1);assert.ok(/^\d{4}-\d{2}-\d{2}T.*Z$/.test(ledger.releaseUtc));
 assert.ok(ledger.entries.length>=1&&ledger.entries.length<=100);
 const m=clone(manifest),d={},languages={},entries=[];
 const named=new Set(),hashes=new Set(Object.values(m.files).map(x=>x.sha256).filter(Boolean)),sources=new Set(),active=new Set(Object.values(m.files).map(x=>x.relPath));const claimed=new Map();
 for(const [lang,b] of Object.entries(raw)){d[lang]=JSON.parse(b);for(const [id,a] of Object.entries(d[lang].atoms)){if(a.a){const p=rawPath(a.a);if(!claimed.has(p))claimed.set(p,[]);claimed.get(p).push([lang,id])}}}
 for(const q of ledger.entries){
  if(["audio-cmn-human","wei-gao-human","aishell3-human","aishell3-excerpt-human","lingua-libre-human"].includes(q.record.provider)&&q.record.transcriptVerification.status==="VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS"){assert.ok(mandarinAliasMap);for(const [k,v] of Object.entries(q.mandarinAliases)){assert.deepEqual(v,mandarinAliasMap[k],"alias source evidence drift")}}
  if(["audio-cmn-human","wei-gao-human","aishell3-human","aishell3-excerpt-human","lingua-libre-human"].includes(q.record.provider)&&q.record.transcriptVerification.status==="VERIFIED_EXACT_LEXICAL_PAIR_TWO_OFFLINE_MODELS")assert.deepEqual(q.mandarinOrthographyPair,mandarinPairs?.[q.id],"dictionary lexical pair evidence drift");
  const {lang,id}=q,k=lang+'|'+id;assert.ok(!named.has(k),'duplicate target');named.add(k);
  assert.ok(d[lang]);assert.equal(hash(raw[lang]),ledger.oldCorpusSHA[lang]);const x=d[lang],before=x.atoms[id];
  assert.ok(['replace','append-root'].includes(q.action));
  let newAtom,oldRecord,pos;
  if(q.action==='replace'){
   assert.ok(before);atomCheck(before);assert.deepEqual(before,q.before,'exact baseline atom mismatch');assert.ok(q.reason==='human-preference'||q.reason==='verified-existing-audio-defect');
   if(q.reason==='verified-existing-audio-defect')assert.ok(q.evidence.oldDefectEvidenceRef,'defect must be independently evidenced');
   if(before.audioReview)assert.equal(before.audioReview,'needs-phonetic-verification');
   assert.ok(before.a);const oldPath=rawPath(before.a);assert.deepEqual(claimed.get(oldPath),[[lang,id]],'old shared audio cannot be retired automatically');
   oldRecord=m.files[key(before.a)];assert.ok(oldRecord&&oldRecord.relPath===oldPath&&oldRecord.lang===lang&&oldRecord.atomId===id);
   assert.deepEqual(oldRecord,q.oldRecord);inspect(stat,oldPath,oldRecord.sha256,oldRecord.bytes);
   recordCheck(q,before,stat);newAtom={...before,a:canonicalUrl(lang,q.record.sha256),audioVerification:STATUS,retiredAudioPaths:[oldPath]};delete newAtom.audioReview;
  }else{
   assert.ok(topicUpdate);pos=addCheck(x,q);recordCheck(q,q.atom,stat);newAtom={...q.atom,a:canonicalUrl(lang,q.record.sha256),audioVerification:STATUS};
   x.lessons.splice(pos+1,0,clone(q.lesson));updateCounts(x,1,()=>{}); // update catalog after insertion below
  }
  const r=q.record;assert.deepEqual(evidenceStat(q),{rawSHA256:r.sourceSHA256,rawBytes:r.sourceBytes,qaReportSHA256:q.evidence.qaReportSHA256,...(["audio-cmn-human","aishell3-human"].includes(r.provider)?{rawGitBlobSHA:q.mandarinSourceRow.sourceGitBlobSHA}:["wei-gao-human","lingua-libre-human"].includes(r.provider)?{rawPublishedSHA1:q.mandarinSourceRow.sourcePublishedSHA1,...(q.mandarinSourceRow.independentSourceProvenance?{rawGitBlobSHA:q.mandarinSourceRow.independentSourceProvenance.candidateContentGitBlobSHA1}:{})}:r.provider==='aishell3-excerpt-human'?{rawExcerptSHA: q.mandarinSourceRow.excerptReceipt.clip_sha256, fullSourceSHA:q.mandarinSourceRow.excerptReceipt.source_full_sha256}:{})},"raw and QA artifact identity");assert.ok(!hashes.has(r.sha256)&&!sources.has(r.sourceSHA256)&&!m.files[key(r.relPath)]&&!active.has(r.relPath),'duplicate bytes/source/path or prefix collision');
  // Existing prior same raw source forbidden too: no cross-fanout.
  assert.ok(!Object.values(manifest.files).some(v=>v.sourceSHA256===r.sourceSHA256),'raw source already used');
  hashes.add(r.sha256);sources.add(r.sourceSHA256);active.add(r.relPath);
  m.files[key(r.relPath)]=clone(r);x.atoms[id]=newAtom;
  if(q.action==='append-root')topicUpdate(x);
  entries.push({...clone(q),after:newAtom,...(q.action==='replace'?{oldRecord}: {})});
 }
 const buffers={};
 for(const lang of [...new Set(entries.map(x=>x.lang))].sort()){buffers[lang]=json(d[lang]);languages[lang]={beforeSHA:hash(raw[lang]),afterSHA:hash(buffers[lang])};}
 m.totalFiles=Object.keys(m.files).length;m.trimmedFiles=Object.values(m.files).filter(x=>x.trimmed).length;m.updatedAt=ledger.releaseUtc;
 const proof={base,languages,entries,oldManifestSHA:hash(json(manifest)),oldManifestFileSHA:hash(manifestRaw),oldManifestEntriesSHA:hash(json(manifest.files)),newManifestSHA:hash(json(m)),oldHeader:{totalFiles:manifest.totalFiles,trimmedFiles:manifest.trimmedFiles,updatedAt:manifest.updatedAt}};
 return {buffers,manifest:m,proof,runtimeAllowlist:allowlist(proof),credits:entries.map(q=>({lang:q.lang,id:q.id,...Object.fromEntries(['sourcePage','sourceLicense','sourceLicenseURL','speakerAttribution','attribution','modifications','relPath'].map(k=>[k,q.record[k]]))}))};
}
export function allowlist(proof){return proof.entries.map(q=>({id:q.id,locale:LOCALE[q.lang].toLowerCase(),path:q.after.a,retired:q.action==='replace'?rawPath(q.before.a):'',addLead:Math.max(0,Math.round((.16-q.record.headSilenceSeconds)*1000)/1000),addTail:Math.max(0,Math.round((.28-q.record.tailSilenceSeconds)*1000)/1000),lang:q.lang,...(q.action==='append-root'?{lessonId:q.lesson.id}:{})})).sort((a,b)=>(a.locale<b.locale?-1:a.locale>b.locale?1:a.id<b.id?-1:a.id>b.id?1:0));}
export function reverseBulk(raw,manifest,proof,stat,topicUpdate){
 assert.equal(hash(json(manifest)),proof.newManifestSHA);const m=clone(manifest),d={},out={...raw};for(const [lang,h] of Object.entries(proof.languages)){if(raw[lang]){assert.equal(hash(raw[lang]),h.afterSHA);d[lang]=JSON.parse(raw[lang])}}
 for(const q of [...proof.entries].reverse()){
  const r=q.record;assert.deepEqual(m.files[key(r.relPath)],r);recordCheck(q,q.action==='replace'?q.before:q.atom,stat);delete m.files[key(r.relPath)];
  if(q.action==='replace'){assert.deepEqual(m.files[key(q.before.a)],q.oldRecord);inspect(stat,rawPath(q.before.a),q.oldRecord.sha256,q.oldRecord.bytes);}
  const x=d[q.lang];if(!x)continue;assert.deepEqual(x.atoms[q.id],q.after);
  if(q.action==='replace')x.atoms[q.id]=q.before;else{assert.deepEqual(x.lessons.filter(z=>z.id===q.lesson.id),[q.lesson]);delete x.atoms[q.id];x.lessons.splice(x.lessons.findIndex(z=>z.id===q.lesson.id),1);updateCounts(x,-1,topicUpdate)}
 }
 Object.assign(m,proof.oldHeader);assert.equal(hash(json(m.files)),proof.oldManifestEntriesSHA);assert.equal(hash(json(m)),proof.oldManifestSHA);
 for(const [l,x] of Object.entries(d)){out[l]=json(x);assert.equal(hash(out[l]),proof.languages[l].beforeSHA);}
 return {raw:out,manifest:m};
}