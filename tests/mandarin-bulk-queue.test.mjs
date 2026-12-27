import {readPolicyHumanSnapshot} from '../scripts/tts-policy-history.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {trustedHumanKey} from '../src/core/trustedHumanKey.mjs';import {normalizePinyin,surfacePinyin,verifyToneEvidence,verifySourceBlob,verifyIsolatedPitchCorroboration,verifySingleSyllableASR,verifyCompoundSourceTextStability,verifyWholeWordASR} from '../scripts/mandarin-bulk-queue.mjs';import {createHash} from 'node:crypto';
test('normalization and explicit surface sandhi',()=>{assert.equal(normalizePinyin('nǚ ér'),'nv3 er2');assert.equal(normalizePinyin('bù dà'),'bu4 da4');assert.deepEqual(surfacePinyin('不大','bu4 da4').allowed,['bu2 da4']);assert.deepEqual(surfacePinyin('一','yi1').allowed,['yi1']);assert.deepEqual(surfacePinyin('你好','ni3 hao3').allowed,['ni2 hao3']);assert.throws(()=>surfacePinyin('你我好','ni3 wo3 hao3'));assert.throws(()=>normalizePinyin('ma5'));});
const q={text:'不大',numberedPinyin:'bu4 da4'};
const evidence=()=>({lexicalReading:q.numberedPinyin,rule:'bu4-before-4',method:'independent-pinyin-tone-recognizer',evidenceRef:'fixture',reviewerOrModel:'fixture-model',independentOfTextASR:true,calibrationRef:'fixture',blind:true,thresholdVerified:true,syllablesAligned:true,rawSourceSHA256:'a'.repeat(64),finalSHA256:'b'.repeat(64),raw:{pinyin:'bu2 da4',uncertain:false,noExtraSyllables:true},final:{pinyin:'bu2 da4',uncertain:false,noExtraSyllables:true}});
test('independent phonetic corroboration stays learning only',()=>assert.deepEqual(verifyToneEvidence(q,evidence()),{nativeReviewed:false,learningOnly:true,expectedSurface:['bu2 da4']}));
for(const [name,mut] of [['wrong sandhi',e=>e.final.pinyin='bu4 da4'],['F0-only',e=>e.method='pitch-only'],['same ASR',e=>e.independentOfTextASR=false],['extra syllable',e=>e.raw.noExtraSyllables=false],['uncertain',e=>e.raw.uncertain=true],['not calibrated',e=>delete e.calibrationRef]])test('tone hold '+name,()=>{const e=evidence();mut(e);assert.throws(()=>verifyToneEvidence(q,e))});
test('official Git blob identity',()=>{const b=Buffer.from('fixture');const sourceGitBlobSHA=createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');assert.equal(verifySourceBlob({sourceBytes:b.length,sourceGitBlobSHA},b),createHash('sha256').update(b).digest('hex'));assert.throws(()=>verifySourceBlob({sourceBytes:b.length,sourceGitBlobSHA},Buffer.from('changed')))});
const path='/audio/v1/zh/words/0123456789abcdef0123.mp3?v=human-0123456789ab',origin='https://yubao.online';
test('same-origin and exact app base',()=>{assert.equal(trustedHumanKey(path,origin,'/'),path);assert.equal(trustedHumanKey(origin+path,origin,'/'),path);assert.equal(trustedHumanKey('/yubao-lang'+path,origin,'/yubao-lang/'),path);assert.equal(trustedHumanKey(origin+'/yubao-lang'+path,origin,'/yubao-lang/'),path)});
for(const v of ['https://evil.invalid'+path,'//yubao.online'+path,'https://u:p@yubao.online'+path,'https://yubao.online:444'+path,'/fake'+path,'/x/../'+path,path+'&x=1',path+'#fragment',path.replace('human-012','human-bbb'),path.replace('/audio/','/%61udio/'),'blob:'+origin+path])test('reject human URL '+v,()=>assert.equal(trustedHumanKey(v,origin,'/yubao-lang/'),''));const sq=(text,p)=>({text,numberedPinyin:p,dictionaryExact:true,dictionaryUniqueReading:true,dictionaryPinyinAlternatives:[p]});
const obs=hz=>({noExtraSyllables:true,uncertain:false,syllableWindowSeconds:.5,f0Hz:hz});
const pitch=(reading,hz)=>({method:'isolated-f0-corroboration-v1',evidenceRef:'fixture',extractorVersion:'fixture',independentOfTextASR:true,rawSourceSHA256:'a'.repeat(64),finalSHA256:'b'.repeat(64),exactSourceGitBlobVerified:true,dualRawFinalASRPassed:true,noArtifactRawFinal:true,syllableWindowIndependentlyLocated:true,lexicalReading:reading,raw:obs(hz),final:obs(hz.map(x=>x*1.01))});
const track=(a,b,c)=>[...Array(6).fill(a),...Array(6).fill(b),...Array(6).fill(c)];
for(const [w,p,h] of [['三','san1',track(180,181,182)],['人','ren2',track(140,155,185)],['四','si4',track(200,178,155)],['我','wo3',track(150,130,156)]])test('clear isolated heuristic '+p,()=>{assert.equal(verifyIsolatedPitchCorroboration(sq(w,p),pitch(p,h)).nativeReviewed,false)});
test('low flat third tone hold',()=>assert.throws(()=>verifyIsolatedPitchCorroboration(sq('我','wo3'),pitch('wo3',track(100,100,101)))));
test('pitch direction mismatch hold',()=>assert.throws(()=>verifyIsolatedPitchCorroboration(sq('人','ren2'),pitch('ren2',track(200,180,155)))));
test('pitch octave jump hold',()=>assert.throws(()=>verifyIsolatedPitchCorroboration(sq('三','san1'),pitch('san1',track(180,360,180)))));
test('compound F0-only hold',()=>assert.throws(()=>verifyIsolatedPitchCorroboration(sq('你好','ni3 hao3'),pitch('ni3 hao3',track(150,130,156)))));const asr=(tokens)=>['raw','final'].flatMap((variant,i)=>['base','small'].map((model,j)=>({variant,model,transcript:tokens[i*2+j]})));
const alias={'衣':{reading:'yi1',source:'CC-CEDICT unique reading in frozen metadata queue'},'散':{reading:'san4',source:'CC-CEDICT unique reading in frozen metadata queue'},'她':{reading:'ta1',source:'CC-CEDICT unique reading in frozen metadata queue'}};
test('isolated phonetic alias no character certificate',()=>{const q=sq('一','yi1');const a=verifySingleSyllableASR(q,asr(['1','衣','一','1']),alias);assert.equal(a.status,'VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS');assert.equal(a.characterIdentityCertified,false)});
test('same-sound Han alias accepted pronunciation only',()=>assert.equal(verifySingleSyllableASR(sq('他','ta1'),asr(['她','他','他','她']),alias).characterIdentityCertified,false));
test('exact standalone digit three',()=>assert.equal(verifySingleSyllableASR(sq('三','san1'),asr(['3','三','3','三']),alias).status,'VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS'));
for(const [name,q,tokens] of [['other tone',sq('三','san1'),['散','3','三','三']],['extra syllable',sq('一','yi1'),['认识','衣','一','1']],['unknown dictionary alias',sq('一','yi1'),['依','衣','一','1']],['multi-digit',sq('一','yi1'),['11','衣','一','1']],['ambiguous digit as unrelated alias',sq('衣','yi1'),['1','衣','衣','衣']]])test('alias hold '+name,()=>assert.throws(()=>verifySingleSyllableASR(q,asr(tokens),alias)));const compoundQ=sq('同学','tong2 xue2'),f0=Array.from({length:50},(_,i)=>({time:i/100,hz:190+i*.3,normalizedCorr:.9}));
const cEvidence=()=>({method:'compound-source-text-pitch-stability-v1',lexicalReading:compoundQ.numberedPinyin,evidenceRef:'fixture',extractorVersion:'fixture',independentOfTextASR:true,rawSourceSHA256:'a'.repeat(64),finalSHA256:'b'.repeat(64),exactSourceGitBlobVerified:true,dualRawFinalASRPassed:true,noArtifactRawFinal:true,syllableToneCertified:false,obviousContradiction:false,normalization:{tempo:1,noPitchShift:true,sampleCopyExactBeforeGain:true,floatDirectEncodeNoIntermediatePCMClipping:true,cropStartSample:0,headZeros:6615,sampleRate:44100},rawF0:f0,finalF0:f0.map(x=>({...x,time:x.time+.15,hz:x.hz*1.005}))});
test('compound exact source & F0 preservation is learning only, not certified',()=>{const e=verifyCompoundSourceTextStability(compoundQ,cEvidence());assert.equal(e.syllableToneCertified,false);assert.equal(e.nativeReviewed,false);assert.equal(e.matchedFrames,50)});
for(const [name,mut] of [['pitch shifted',e=>e.finalF0=e.finalF0.map(x=>({...x,hz:x.hz*1.2}))],['insufficient trace',e=>e.rawF0=e.rawF0.slice(0,10)],['extra artifact',e=>e.noArtifactRawFinal=false],['claimed tone cert',e=>e.syllableToneCertified=true],['obvious contradiction',e=>e.obviousContradiction=true],['tempo change',e=>e.normalization.tempo=.87]])test('compound hold '+name,()=>{const e=cEvidence();mut(e);assert.throws(()=>verifyCompoundSourceTextStability(compoundQ,e))});
test('sandhi compound hold even stable',()=>{const e=cEvidence();e.lexicalReading='bu4 da4';assert.throws(()=>verifyCompoundSourceTextStability(sq('不大','bu4 da4'),e))});const pairQ=sq('大学','da4 xue2'),pair={simplified:'大学',traditional:'大學',reading:'da4 xue2',sourceRef:'fixture',exactDictionaryLine:'大學 大学 [da4 xue2]',dictionarySHA256:'a'.repeat(64)};
test('exact dictionary trad/simp pair only, no broad conversion',()=>assert.equal(verifyWholeWordASR(pairQ,asr(['大學','大学','大學','大学']),pair).status,'VERIFIED_EXACT_LEXICAL_PAIR_TWO_OFFLINE_MODELS'));
test('unrelated compound holds',()=>assert.throws(()=>verifyWholeWordASR(pairQ,asr(['大學','大学','風雪','大学']),pair)));
test('unsupported pair metadata holds',()=>assert.throws(()=>verifyWholeWordASR(pairQ,asr(['大學','大学','大學','大学']),{...pair,reading:'da4 xue4'})));import fs from 'node:fs';
import {verifyPinnedAlias,verifyIndependentWeiProof,buildPinnedDictionaryAliasMap} from '../scripts/mandarin-independent-wei.mjs';
import {planBulk,reverseBulk} from '../scripts/bulk-human-plan.mjs';
const proof028=JSON.parse(fs.readFileSync(new URL('./fixtures/mandarin-human-bulk-public-028.json',import.meta.url)));
const e028=proof028.entries;
const copied=structuredClone;
const observations=e=>e.record.transcriptVerification.rawAndNormalized.map(x=>({...x,variant:x.stage==='original'?'raw':'final'}));
test('proof028 independent-source provenance and pinned single-syllable aliases verify exact two',()=>{
 assert.deepEqual(e028.map(e=>e.id).sort(),['\u706f','\u6865'].sort());
 for(const e of e028){
  const q=e.mandarinSourceRow,p=q.independentSourceProvenance;assert.equal(q.sourceDistinctFromHeld,undefined);assert.equal(p.priorAttemptStatus,'unknown');assert.equal(p.priorFinalUnavailable,true);assert.equal(p.priorComparatorNotReplayed,true);
  assert.equal(verifyIndependentWeiProof(q,e.record),true);
  const as=verifySingleSyllableASR(q,observations(e),e.mandarinAliases);assert.equal(as.status,'VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS');assert.equal(as.characterIdentityCertified,false);
  assert.equal(verifyIsolatedPitchCorroboration(q,e.mandarinToneEvidence).nativeReviewed,false);
 }
});
test('proof028 independent provenance fails closed on false status, missing or equal blob, duplicate identity',()=>{
 const e=e028[0];
 for(const mut of [
  q=>q.independentSourceProvenance.priorAttemptStatus='HOLD',
  q=>delete q.independentSourceProvenance.priorAttemptStatus,
  q=>delete q.independentSourceProvenance.priorFrozenSource.gitBlobSHA,
  q=>q.independentSourceProvenance.candidateContentGitBlobSHA1=q.independentSourceProvenance.priorFrozenSource.gitBlobSHA,
  q=>q.independentSourceProvenance.priorFrozenSource.uri='https://upload.wikimedia.org/wikipedia/commons/a/a.ogg',
  q=>q.independentSourceProvenance.priorComparatorNotReplayed=false,
  q=>q.independentSourceProvenance.priorFinalUnavailable=false,
  q=>q.sourceDistinctFromHeld=true,
  q=>q.priorHeldFinalSHA='0'.repeat(64),
  q=>q.independentSourceProvenance.independentReviewSHA256='0'.repeat(64),
  q=>q.independentSourceProvenance.candidateFinalSHA256=e.oldRecord.sha256,
 ]){const q=copied(e.mandarinSourceRow);mut(q);assert.throws(()=>verifyIndependentWeiProof(q,e.record))}
 const duplicate=copied(e.record);duplicate.sha256=e.oldRecord.sha256;assert.throws(()=>verifyIndependentWeiProof(e.mandarinSourceRow,duplicate));
 const equalSource=copied(e.record);equalSource.sourceSHA256=e028[1].record.sourceSHA256;assert.throws(()=>verifyIndependentWeiProof(e.mandarinSourceRow,equalSource));
});
test('proof028 pinned dictionary alias rejects incomplete, wrong tone, ambiguous, digit and compound',()=>{
 const e=e028[1],q=e.mandarinSourceRow,tokens=observations(e),keys=Object.keys(e.mandarinAliases),token=keys.find(k=>e.mandarinAliases[k].exactLines.length>1);
 assert.ok(token);
 for(const mut of [
  a=>a[token].exactLines.pop(),
  a=>a[token].reading='qiao3',
  a=>a[token].exactLines.push(token+' '+token+' [qiao3] /extra/'),
  a=>a[token].dictionary.gzipSHA256='0'.repeat(64),
  a=>delete a[token]
 ]){const map=copied(e.mandarinAliases);mut(map);assert.throws(()=>verifySingleSyllableASR(q,tokens,map));}
 assert.throws(()=>verifySingleSyllableASR({...q,text:'\u533b\u751f',numberedPinyin:'yi1 sheng1',dictionaryPinyinAlternatives:['yi1 sheng1']},tokens,e.mandarinAliases));
 assert.throws(()=>verifySingleSyllableASR({...q,numberedPinyin:'qiao5',dictionaryPinyinAlternatives:['qiao5']},tokens,e.mandarinAliases));
 assert.throws(()=>verifySingleSyllableASR(q,tokens.map((x,i)=>i===0?{...x,transcript:'2'}:x),e.mandarinAliases));
 assert.throws(()=>verifySingleSyllableASR(q,tokens.map((x,i)=>i===0?{...x,transcript:token+token}:x),e.mandarinAliases));
 assert.throws(()=>verifySingleSyllableASR(q,tokens.map((x,i)=>i===0?{...x,transcript:'\u706f'}:x),e.mandarinAliases));
 assert.throws(()=>buildPinnedDictionaryAliasMap(Buffer.from('not pinned')));
});
test('proof028 original physical no-repeat/edge/tone guards and golden inverse remain fail closed',()=>{
 const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url)), manifest=JSON.parse(read('public/data/audio-manifest.json')), raw={};
 for(const k of ['zh','en','en-AU','ja','ko','th','de','fr'])raw[k]=read('public/data/'+k+'-world-compiled.json');
 const stat=p=>{const b=read('public'+p);return {sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length}};
 const historical=readPolicyHumanSnapshot(raw);assert.equal(createHash('sha256').update(historical.raw.zh).digest('hex'),proof028.languages.zh.afterSHA);assert.notEqual(createHash('sha256').update(raw.zh).digest('hex'),proof028.languages.zh.afterSHA);assert.deepEqual(historical.manifest,manifest);
 const prev=reverseBulk(historical.raw,historical.manifest,proof028,stat);const sourceRaw=prev.raw;const sourceManifest=prev.manifest;const manifestRaw=Buffer.concat([Buffer.from(JSON.stringify(sourceManifest)),Buffer.from('\n')]);
 const ledger={schemaVersion:1,base:proof028.base,oldCorpusSHA:{zh:proof028.languages.zh.beforeSHA},oldManifestSHA:proof028.oldManifestFileSHA,releaseUtc:manifest.updatedAt,entries:e028};
 const aliases=Object.assign({},...e028.map(e=>e.mandarinAliases));
 const evidenceStat=e=>({rawSHA256:e.record.sourceSHA256,rawBytes:e.record.sourceBytes,qaReportSHA256:e.evidence.qaReportSHA256,rawPublishedSHA1:e.mandarinSourceRow.sourcePublishedSHA1,rawGitBlobSHA:e.mandarinSourceRow.independentSourceProvenance.candidateContentGitBlobSHA1});
 const run=entries=>planBulk({raw:sourceRaw,manifest:sourceManifest,manifestRaw,ledger:{...ledger,entries},base:ledger.base,stat,evidenceStat,mandarinAliasMap:aliases});
 const again=run(e028);assert.equal(again.proof.newManifestSHA,proof028.newManifestSHA);
 for(const mut of [e=>e.evidence.noRepeatRaw=false,e=>e.evidence.noTrailingSpeech=false,e=>e.record.clippedRatio=.01,e=>e.record.headSilenceSeconds=.1,e=>e.mandarinToneEvidence.raw.noExtraSyllables=false,e=>e.mandarinToneEvidence.raw.f0Hz=track(100,130,160),e=>e.record.sha256=e.oldRecord.sha256]){
  const items=copied(e028);mut(items[0]);assert.throws(()=>run(items));
 }
});
