import assert from 'node:assert/strict';
import {PINNED_ALIAS_SOURCE,verifyPinnedAlias} from './mandarin-independent-wei.mjs';
import {createHash} from 'node:crypto';
const sha=(b,n='sha256')=>createHash(n).update(b).digest('hex');
const sourceCommit='3b48e380c5eb5d23c1d3d815d52c182a812c81c8';
const sourceRepo='https://github.com/hugolpz/audio-cmn';
const marks={'\u0304':1,'\u0301':2,'\u030c':3,'\u0300':4};
const numbered=(s)=>String(s).toLowerCase().trim().split(/\s+/).map(part=>{
 let tone=0,letters='';
 for(const ch of part.normalize('NFD')){if(marks[ch]){assert.ok(!tone,'multiple tone marks');tone=marks[ch]}else if(ch==='\u0308'){assert.ok(letters.endsWith('u'));letters=letters.slice(0,-1)+'v'}else if(/[a-z]/.test(ch))letters+=ch;else if(/[1-5]/.test(ch)){assert.ok(!tone);tone=Number(ch)}else {throw Error('unhandled pinyin '+part)}}
 assert.ok(letters&&tone>=1&&tone<=4,'neutral or unmarked syllable');return letters+tone;
}).join(' ');
export const normalizePinyin=numbered;
export function surfacePinyin(text,lexical){
 const syll=numbered(lexical).split(' ');const chars=[...text];
 assert.equal(chars.length,syll.length,'non-one-to-one or erhua segmentation requires native review');
 if(chars.length===1)return {allowed:[syll.join(' ')],rule:'isolated'};
 let rule='lexical';
 const surface=[...syll];
 for(let i=0;i<chars.length-1;i++){
  const next=Number(syll[i+1].at(-1));
  if(chars[i]==='不'&&syll[i]==='bu4'&&next===4){surface[i]='bu2';rule='bu4-before-4'}
  if(chars[i]==='一'&&syll[i]==='yi1'){
   // Ordinal / lexicalized/no tone change cases require contextual native source.
   assert.ok(i===0&&chars.length===2&&!['一一','一二','一三','一四','一五','一六','一七','一八','一九'].includes(text),'yi sandhi lexical context needs native review');
   surface[i]=next===4?'yi2':'yi4';rule='yi1-context';
  }
 }
 const third=surface.map((s,i)=>s.endsWith('3')&&surface[i+1]?.endsWith('3')?i:-1).filter(i=>i>=0);
 assert.ok(third.length<=1,'multi-third prosodic grouping needs native review');
 if(third.length){const i=third[0];surface[i]=surface[i].slice(0,-1)+'2';rule='third-tone-pair'}
 return {allowed:[surface.join(' ')],rule};
}
const oldKey=url=>url.split('?')[0].split('/').at(-1).replace(/\.mp3$/,'');
export function verifyMandarinQueue(queue,raw,manifestRaw){
 assert.equal(queue.schema,'moc-zh-human-metadata-queue-v1');assert.equal(queue.sourceCommit,sourceCommit);assert.equal(queue.sourceRepo,sourceRepo);assert.equal(sha(raw),queue.corpusSHA256);assert.equal(sha(manifestRaw),queue.manifestSHA256);
 const d=JSON.parse(raw),m=JSON.parse(manifestRaw),seen=new Set(),rows=[];
 for(const q of queue.first50){
  assert.ok(!seen.has(q.atomId));seen.add(q.atomId);
  assert.equal(q.atomId,q.text);const a=d.atoms[q.atomId];assert.ok(a);assert.deepEqual([a.p,a.v,a.t,a.r,a.a],[q.pinyin,q.meaningVI,q.tier,q.ring,q.oldAudioUrl]);
  assert.deepEqual(q.flags,{});assert.ok(!a.audioReview&&!a.readingReview&&!a.senseReview&&!a.audioVerification&&!a.retiredAudioPaths);
  assert.ok(q.dictionaryExact&&q.dictionaryUniqueReading&&q.dictionaryPinyinAlternatives.length===1);
  assert.equal(numbered(a.p),q.numberedPinyin);assert.equal(q.dictionaryPinyinAlternatives[0],q.numberedPinyin);
  const lesson=d.lessons.find(l=>l.id===q.lesson.lessonId);assert.ok(lesson&&lesson.w.includes(q.atomId));assert.deepEqual([lesson.u,lesson.r,lesson.t],[q.lesson.u,q.lesson.r,q.lesson.t]);
  const r=m.files[oldKey(a.a)];assert.deepEqual([r.lang,r.atomId,r.sha256,r.bytes,r.relPath],['zh',q.atomId,q.oldSha256,q.oldBytes,a.a.split('?')[0]]);
  assert.equal(q.sourceRepoCommit,sourceCommit);assert.ok(q.sourcePath.startsWith('96k/hsk/cmn-')&&q.sourcePath.endsWith('.mp3'));assert.equal(q.sourcePath,'96k/hsk/cmn-'+q.text+'.mp3');assert.match(q.sourceGitBlobSHA,/^[0-9a-f]{40}$/);assert.ok(q.sourceBytes>0);
  assert.equal(decodeURIComponent(q.sourceUrl),'https://raw.githubusercontent.com/hugolpz/audio-cmn/'+sourceCommit+'/'+q.sourcePath);
  let surface;try{surface=surfacePinyin(q.text,q.numberedPinyin)}catch(e){surface={allowed:[],rule:'HOLD: '+e.message}}
  rows.push({id:q.atomId,reading:q.numberedPinyin,...surface,oldSha256:q.oldSha256,sourceGitBlobSHA:q.sourceGitBlobSHA,sourceBytes:q.sourceBytes});
 }
 return rows;
}
export function verifySourceBlob(q,raw){assert.equal(raw.length,q.sourceBytes);assert.equal(sha(Buffer.concat([Buffer.from('blob '+raw.length+'\0'),raw]),'sha1'),q.sourceGitBlobSHA,'official Git blob mismatch');return sha(raw)}
/** Phonetic evidence is separate from text ASR. F0 by itself is a triage plot, not a pass:
 * requires independent native listener or blind phone/tone recognizer with calibrated model
 * and reviewed threshold. The same ASR model transcribing Han characters does not qualify.
 * This is intentionally conservative; ambiguous surface variants are held. */
export function verifyToneEvidence(q,e){
 const exp=surfacePinyin(q.text,q.numberedPinyin);assert.ok(exp.allowed.length);
 assert.equal(e.lexicalReading,q.numberedPinyin);assert.equal(e.rule,exp.rule);
 assert.ok(['native-mandarin-listener','independent-pinyin-tone-recognizer'].includes(e.method),'F0-only/homophone ASR not phonetic evidence');
 assert.ok(e.evidenceRef&&e.reviewerOrModel&&e.independentOfTextASR===true);
 if(e.method==='independent-pinyin-tone-recognizer'){assert.ok(e.calibrationRef&&e.blind===true&&e.thresholdVerified===true&&e.syllablesAligned===true)}
 assert.ok(e.rawSourceSHA256&&e.finalSHA256);
 for(const obs of [e.raw,e.final]){assert.ok(obs&&obs.uncertain===false&&obs.noExtraSyllables===true);assert.ok(exp.allowed.includes(numbered(obs.pinyin)),'tone/segment mismatch or contextual exception requires review')}
 if(e.method==='native-mandarin-listener')assert.ok(e.nativeLocaleEvidence&&e.reviewerConfirmedTone===true);
 // Independent phonetic evidence can pass learner-only, never claims expert native certification.
 return {nativeReviewed:false,learningOnly:true,expectedSurface:exp.allowed};
}const median=x=>{const y=x.slice().sort((a,b)=>a-b),i=Math.floor(y.length/2);return y.length%2?y[i]:(y[i-1]+y[i])/2};
const quantile=(x,q)=>{const y=x.slice().sort((a,b)=>a-b);return y[Math.round((y.length-1)*q)]};
function contour(obs,tone){
 assert.ok(obs&&obs.noExtraSyllables===true&&obs.uncertain===false);
 assert.ok(obs.syllableWindowSeconds>=.12&&obs.syllableWindowSeconds<=1.6);
 const hz=obs.f0Hz;assert.ok(Array.isArray(hz)&&hz.length>=12&&hz.length<=500);
 assert.ok(hz.every(v=>v===null||(typeof v==='number'&&v>=55&&v<=650)),'invalid pitch track');
 const voiced=hz.filter(v=>v!==null);assert.ok(voiced.length/hz.length>=.70,'low voiced coverage');
 const ref=median(voiced);const st=hz.map(v=>v===null?null:12*Math.log2(v/ref)),finite=st.filter(v=>v!==null);
 let maxJump=0;for(let i=1;i<st.length;i++)if(st[i]!==null&&st[i-1]!==null)maxJump=Math.max(maxJump,Math.abs(st[i]-st[i-1]));
 assert.ok(maxJump<5,'pitch tracking jump or octave ambiguity');
 const thirds=[st.slice(0,Math.floor(st.length/3)),st.slice(Math.floor(st.length/3),Math.floor(2*st.length/3)),st.slice(Math.floor(2*st.length/3))].map(x=>x.filter(v=>v!==null));
 assert.ok(thirds.every(x=>x.length>=3),'insufficient pitch support per interval');
 const [early,mid,late]=thirds.map(median),iqr=quantile(finite,.75)-quantile(finite,.25);const n20=Math.max(3,Math.floor(finite.length*.2)),first20=median(finite.slice(0,n20)),last20=median(finite.slice(-n20));
 // Heuristic *corroboration* only, not independent pronunciation certification.
 if(tone===1)assert.ok(iqr<=2&&Math.abs(late-early)<=1.5&&Math.abs(mid-early)<=1.5&&Math.abs(late-mid)<=1.5,'not stable level');
 else if(tone===2)assert.ok(late-early>=1.5&&late-mid>=.6&&mid-early>=-3.0&&last20-first20>=2.5&&last20-mid>=2,'not clear rise');
 else if(tone===4)assert.ok(early-late>=3&&mid-late>=.6&&early-mid>=-.5,'not clear fall');
 else if(tone===3)assert.ok(early-mid>=1.5&&late-mid>=2,'third tone mere low/ambiguous (hold)');
 else throw Error('neutral tone unsupported');
 return {early,mid,late,first20,last20,iqr,voicedCoverage:voiced.length/hz.length,maxJump};
}
export function verifyIsolatedPitchCorroboration(q,e){
 assert.equal([...q.text].length,1);assert.ok(q.dictionaryExact&&q.dictionaryUniqueReading&&q.dictionaryPinyinAlternatives.length===1);
 assert.equal(q.dictionaryPinyinAlternatives[0],q.numberedPinyin);
 const lexical=numbered(q.numberedPinyin);assert.ok(!lexical.includes(' '));const tone=Number(lexical.at(-1));
 assert.equal(e.method,'isolated-f0-corroboration-v1');
 assert.ok(e.evidenceRef&&e.extractorVersion&&e.independentOfTextASR&&e.rawSourceSHA256&&e.finalSHA256);
 assert.ok((e.exactSourceGitBlobVerified||e.exactPublishedSourceSHA1Verified||e.exactSourceExcerptVerified)&&e.dualRawFinalASRPassed&&e.noArtifactRawFinal&&e.syllableWindowIndependentlyLocated);
 assert.equal(e.lexicalReading,q.numberedPinyin);
 const r=contour(e.raw,tone),f=contour(e.final,tone);
 for(const k of ['early','mid','late','first20','last20'])assert.ok(Math.abs(r[k]-f[k])<=1.7,'raw/final contour disagrees');
 return {nativeReviewed:false,learningOnly:true,method:e.method,heuristicOnly:true,tone,raw:r,final:f};
}const DIGITS={'0':'零','1':'一','2':'二','3':'三','4':'四','5':'五','6':'六','7':'七','8':'八','9':'九'};
const oneHan=/^\p{Script=Han}$/u;
export function buildMandarinAliasMap(fullQueue){
 assert.equal(fullQueue.sourceCommit,sourceCommit);assert.equal(fullQueue.schema,'moc-zh-human-metadata-queue-v1');
 const out={};
 for(const q of fullQueue.allRows){if(!oneHan.test(q.atomId)||!q.dictionaryExact||!q.dictionaryUniqueReading||q.dictionaryPinyinAlternatives.length!==1)continue;try{const p=numbered(q.numberedPinyin);if(q.dictionaryPinyinAlternatives[0]!==p||p.includes(' '))continue;out[q.atomId]={reading:p,source:'CC-CEDICT unique reading in frozen metadata queue'};}catch{/* neutral & ambiguous held */}}
 return out;
}
const transcriptToken=s=>String(s).normalize('NFC').trim().replace(/[.!?。！？]$/,'');
export function verifySingleSyllableASR(q,transcripts,aliases){
 assert.ok(oneHan.test(q.text)&&q.dictionaryExact&&q.dictionaryUniqueReading&&q.dictionaryPinyinAlternatives.length===1);
 assert.equal(q.dictionaryPinyinAlternatives[0],q.numberedPinyin);
 assert.equal(transcripts.length,4);const used=[];let models;
 for(const stage of ['raw','final']){
  const rows=transcripts.filter(x=>x.variant===stage);assert.equal(rows.length,2);const names=rows.map(x=>x.model).sort();assert.equal(new Set(names).size,2);if(models)assert.deepEqual(names,models);models=names;
  for(const x of rows){let t=transcriptToken(x.transcript);assert.ok(oneHan.test(t)||/^[0-9]$/.test(t),'not one Han character or digit');
   let han=t;let aliasSource='exact source target';
   if(/^[0-9]$/.test(t)){
    han=DIGITS[t]; // no inferred multi-digit, telephone, range or ordinal readings
    if(['0','1','2'].includes(t))assert.equal(han,q.text,'ambiguous contact/quantity numeral cannot alias unrelated target');
    aliasSource='single standalone cardinal numeral; source exact lexeme';
   }
   let p;
   if(han===q.text)p=q.numberedPinyin;
   else {const a=aliases[han];assert.ok(a,'alias lacks unique authoritative reading');if(a.source===PINNED_ALIAS_SOURCE)p=verifyPinnedAlias(q,han,a);else {assert.equal(a.source,'CC-CEDICT unique reading in frozen metadata queue','alias lacks unique authoritative reading');p=a.reading;}aliasSource=a.source;}
   assert.equal(p,q.numberedPinyin,'non-equivalent tone or syllable');
   used.push({stage,model:x.model,transcript:x.transcript,han,reading:p,source:aliasSource});
  }
 }
 return {status:used.every(x=>transcriptToken(x.transcript)===q.text)?'VERIFIED_EXACT_TEXT_TWO_OFFLINE_MODELS':'VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS',nativeAccentToneVerified:false,characterIdentityCertified:false,rows:used};
}/** Compounds learning-only source/text + unchanged pitch corroboration.
 * Explicitly NOT individual tone certification; ambiguous sandhi/neutral/heteronyms
 * and any known syllabic contradiction are held. No equal subdivisions.
 */
export function verifyCompoundSourceTextStability(q,e){
 assert.ok([...q.text].length>=2&&q.dictionaryExact&&q.dictionaryUniqueReading&&q.dictionaryPinyinAlternatives.length===1);
 assert.equal(q.dictionaryPinyinAlternatives[0],q.numberedPinyin);
 const exp=surfacePinyin(q.text,q.numberedPinyin);assert.equal(exp.rule,'lexical','complex surface sandhi held');
 assert.equal(e.method,'compound-source-text-pitch-stability-v1');assert.equal(e.lexicalReading,q.numberedPinyin);
 assert.ok(e.evidenceRef&&e.extractorVersion&&e.independentOfTextASR&&e.rawSourceSHA256&&e.finalSHA256&&(e.exactSourceGitBlobVerified||e.exactPublishedSourceSHA1Verified||e.exactSourceExcerptVerified)&&e.dualRawFinalASRPassed&&e.noArtifactRawFinal);
 assert.equal(e.syllableToneCertified,false);assert.equal(e.obviousContradiction,false);
 assert.equal(e.normalization.tempo,1);assert.ok(e.normalization.noPitchShift&&e.normalization.sampleCopyExactBeforeGain&&e.normalization.floatDirectEncodeNoIntermediatePCMClipping);
 const {cropStartSample,headZeros,sampleRate}=e.normalization;assert.ok(sampleRate>0&&cropStartSample>=0&&headZeros>=0);
 const offset=(headZeros-cropStartSample)/sampleRate;
 const reliable=xs=>xs.filter(x=>Number.isFinite(x.time)&&x.normalizedCorr>=.75&&x.hz>=55&&x.hz<=650);
 const raw=reliable(e.rawF0),final=reliable(e.finalF0),minFrames=12*[...q.text].length;
 assert.ok(raw.length>=minFrames&&final.length>=minFrames,'insufficient reliable pitch');
 function jumps(a){let worst=0;for(let i=1;i<a.length;i++)if(a[i].time-a[i-1].time<=.015)worst=Math.max(worst,Math.abs(12*Math.log2(a[i].hz/a[i-1].hz)));return worst}
 assert.ok(jumps(raw)<6&&jumps(final)<6,'pitch track ambiguous octave jump');
 let p=0;const ds=[];
 for(const x of raw){const time=x.time+offset;while(p+1<final.length&&Math.abs(final[p+1].time-time)<Math.abs(final[p].time-time))p++;if(Math.abs(final[p].time-time)<=.012)ds.push(Math.abs(12*Math.log2(final[p].hz/x.hz)))}
 assert.ok(ds.length/Math.max(raw.length,final.length)>=.75,'raw/final pitch coverage drift');
 const md=median(ds),p90=quantile(ds,.9);assert.ok(md<=.5&&p90<=1.5,'raw/final pitch altered or uncertain');
 // If an independent aligner identified a clean contiguous syllable, require its
 // observed shape not contradict expected tone; absence of such alignment is NOT a claim.
 for(const o of e.independentSyllableObservations||[]){assert.equal(o.independentlyLocated,true);const expected=exp.allowed[0].split(' ')[o.index];assert.ok(expected);contour(o.raw,Number(expected.at(-1)));contour(o.final,Number(expected.at(-1)))}
 return {nativeReviewed:false,learningOnly:true,method:e.method,syllableToneCertified:false,matchedFrames:ds.length,coverage:ds.length/Math.max(raw.length,final.length),medianAbsoluteSemitones:md,p90AbsoluteSemitones:p90};
}export function verifyWholeWordASR(q,transcripts,pair){
 assert.ok([...q.text].length>=2&&q.dictionaryExact&&q.dictionaryUniqueReading&&q.dictionaryPinyinAlternatives.length===1);
 assert.equal(q.dictionaryPinyinAlternatives[0],q.numberedPinyin);assert.equal(transcripts.length,4);
 if(pair){assert.equal(pair.simplified,q.text);assert.equal(pair.reading,q.numberedPinyin);assert.ok(pair.traditional&&pair.sourceRef&&pair.exactDictionaryLine&&pair.dictionarySHA256)}
 const accepted=new Set([q.text,...(pair?[pair.traditional]:[])]);let models,used=[];
 for(const stage of ['raw','final']){const group=transcripts.filter(x=>x.variant===stage);assert.equal(group.length,2);const names=group.map(x=>x.model).sort();assert.equal(new Set(names).size,2);if(models)assert.deepEqual(names,models);models=names;
 for(const t of group){const token=transcriptToken(t.transcript);assert.ok(accepted.has(token),'not exact dictionary lexical pair');used.push({stage,model:t.model,transcript:t.transcript,lexeme:q.text,reading:q.numberedPinyin})}}
 return {status:used.every(x=>transcriptToken(x.transcript)===q.text)?'VERIFIED_EXACT_TEXT_TWO_OFFLINE_MODELS':'VERIFIED_EXACT_LEXICAL_PAIR_TWO_OFFLINE_MODELS',nativeAccentToneVerified:false,characterIdentityCertified:false,rows:used};
}