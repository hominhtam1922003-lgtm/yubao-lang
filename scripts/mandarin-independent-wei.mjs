import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const hash=(b,alg='sha256')=>createHash(alg).update(b).digest('hex');
const H=/^[0-9a-f]{64}$/, G=/^[0-9a-f]{40}$/;
export const PINNED_DICTIONARY={gzipSHA256:'88c6ce86e77ebb8c53bafd25c1ecf0be8b4977e14cbc70c98a69abcd9a669f60',plaintextSHA256:'aae3c23776e75fb717b80a6b3b19700d05a2067a6abced73822ff2945b91416d',revision:'2026-12-26T07:49:28Z',source:'https://www.mdbg.net/chinese/dictionary?page=cc-cedict',license:'CC BY-SA 4.0'};
export const PINNED_ALIAS_SOURCE='CC-CEDICT unique reading in pinned 2026-12-26 dictionary snapshot';
const FROZEN_QUEUE_SHA='f42b0976b70221663d647105000b28c5e3415f45a9799e2c48253495e0498873';
const PRIOR_COMMIT='3b48e380c5eb5d23c1d3d815d52c182a812c81c8';
const PRIOR_AUTHOR='Yue Tan, Nicolas Vion, Hugo Pierre Lopez';
const REVIEW_SHA='87e6f5916c8bfe6c8bf37136df54e74583ae35be27603c45f16cffeb9621d52b';
const ALIAS_LINES={
 '\u71c8':['deng1','a20303b32747a12d8e3bdeb6c9a81130129023aa2dae10ea578091c4ed8b77dc'],
 '\u767b':['deng1','396048cda2991f20f3b963bb64f1cada013d2ff2bac9dda8facf7628883b3af8'],
 '\u55ac':['qiao2','dc3e29d5c116953776b27fa4dc76627f35d39bc20c7d72b93b532251dbdf68f2'],
 '\u77a7':['qiao2','40fd0d71eb55264bdf201b4638ef606acd56129e7148ade44edc72acdf359b90'],
 '\u706f':['deng1','a20303b32747a12d8e3bdeb6c9a81130129023aa2dae10ea578091c4ed8b77dc'],
 '\u6865':['qiao2','471c294d00f5179a0a5be466edba06acee55b9b01dbc778e2c2042a6a8ba55d4'],
};
// This narrowly scoped review is not a general homophone expansion or an assertion of prior QA.
const TARGETS={
 '\u706f':{reading:'deng1',priorGitBlob:'dc81663f69376811d9797ed96cd13268691c8591',priorBytes:12538,oldSHA:'2156e55183e98011425802c711aa4d5b478c4d77ea857a538289bc672a652065',oldBytes:6189,oldURL:'/audio/v1/zh/words/c98b4d9b120c7b669591.mp3?v=ms70',publishedSHA1:'3bcf25508460aaf78b9451d454ade4eb0a81bdbd',sourceBytes:12510,sourcePage:'https://commons.wikimedia.org/wiki/File:Zh-d%C4%93ng.ogg',sourceURL:'https://upload.wikimedia.org/wikipedia/commons/1/1f/Zh-d%C4%93ng.ogg',aliases:['\u71c8','\u767b'],candidateGitBlob:'63b093fb70b0a8a3ed415aae0a161a8c390ac24a',sourceSHA256:'f1ac4e89a9a1f11fbf31039f6612e4bd4ab0ae8396df8031968ccedfdf0b31c3',finalSHA256:'9c26a33b926ac5d8abb79338c360e8adc942769669b1af7e51cdd83ced505d37'},
 '\u6865':{reading:'qiao2',priorGitBlob:'b31e1771e0331d7352df9195f5e268399ceee932',priorBytes:14419,oldSHA:'f40bf0bd396fbd643c9b11089ff042f80e9a82be680c8e7064c81b262b24caeb',oldBytes:7149,oldURL:'/audio/v1/zh/words/7acb033ad8545907f08d.mp3?v=ms70',publishedSHA1:'ccdcbe58beb9a973c80bf919bbd45a429c77ecc1',sourceBytes:13886,sourcePage:'https://commons.wikimedia.org/wiki/File:Zh-qi%C3%A1o.ogg',sourceURL:'https://upload.wikimedia.org/wikipedia/commons/1/15/Zh-qi%C3%A1o.ogg',aliases:['\u55ac','\u77a7'],candidateGitBlob:'e029de3d0a2886bf20c59cc3bfd9f549ee7f177e',sourceSHA256:'73f0ed1aad3d2d4bb1a5f158fc41514661a0d4a0e6676b73d126b14050f059e0',finalSHA256:'9be210f639b0929bd598f329e62c52d9a05aaf54b2e686cc0c857d873c378807'}
};
const isHan=x=>typeof x==='string'&&/^\p{Script=Han}$/u.test(x);
const parseLine=l=>{const m=/^(\S+) (\S+) \[([^\]]+)\] \//.exec(l);assert.ok(m,'invalid dictionary line');return {traditional:m[1],simplified:m[2],reading:m[3].toLowerCase()};};
const linesSHA=lines=>hash(Buffer.from(JSON.stringify([...lines].sort())));
function checkCompleteLines(token,lines){
 const pinned=ALIAS_LINES[token];assert.ok(isHan(token)&&pinned&&Array.isArray(lines)&&lines.length>0,'unapproved pinned alias');
 assert.equal(new Set(lines).size,lines.length);assert.equal(linesSHA(lines),pinned[1],'complete dictionary line set mismatch');
 const readings=new Set(lines.map(l=>{const q=parseLine(l);assert.ok(q.traditional===token||q.simplified===token);return q.reading;}));
 assert.deepEqual([...readings],[pinned[0]]);assert.match(pinned[0],/^[a-z]+[1-4]$/);return pinned[0];
}
export function buildPinnedDictionaryAliasMap(gzipBytes){
 assert.equal(hash(gzipBytes),PINNED_DICTIONARY.gzipSHA256,'pinned dictionary gzip mismatch');const decoded=gunzipSync(gzipBytes);assert.equal(hash(decoded),PINNED_DICTIONARY.plaintextSHA256,'pinned dictionary plaintext mismatch');
 const all=Object.fromEntries(Object.keys(ALIAS_LINES).map(k=>[k,[]]));
 for(const l of decoded.toString('utf8').split(/\r?\n/)){if(!l||l.startsWith('#'))continue;const q=parseLine(l);for(const t of new Set([q.traditional,q.simplified]))if(Object.hasOwn(all,t))all[t].push(l);}
 return Object.fromEntries(Object.entries(all).map(([token,lines])=>[token,{reading:checkCompleteLines(token,lines),source:PINNED_ALIAS_SOURCE,dictionary:{...PINNED_DICTIONARY},exactLines:[...lines].sort()}]));
}
export function verifyPinnedAlias(q,token,a){
 const t=TARGETS[q.text];assert.ok(t&&isHan(q.text)&&isHan(token)&&t.aliases.includes(token),'unapproved single-syllable alias target');
 assert.equal(q.numberedPinyin,t.reading);assert.deepEqual(a.dictionary,PINNED_DICTIONARY);assert.equal(a.source,PINNED_ALIAS_SOURCE);
 assert.equal(checkCompleteLines(token,a.exactLines),t.reading);assert.equal(a.reading,t.reading);return a.reading;
}
export function verifyIndependentWeiProof(cmn,r){
 const p=cmn.independentSourceProvenance,t=TARGETS[cmn.text];assert.ok(t&&isHan(cmn.text)&&p,'independent source route is restricted to reviewed singles');
 assert.equal(cmn.numberedPinyin,t.reading);assert.equal(p.schema,'independent-commons-source-v1');assert.equal(p.priorAttemptStatus,'unknown');assert.equal(p.priorFinalUnavailable,true);assert.equal(p.priorComparatorNotReplayed,true);assert.equal(p.frozenQueueSHA256,FROZEN_QUEUE_SHA);assert.equal(p.independentReviewSHA256,REVIEW_SHA);
 assert.ok(!cmn.sourceDistinctFromHeld&&!cmn.priorHeldSourceSHA&&!cmn.priorHeldFinalSHA,'cannot assert historical HOLD/comparator');
 const old=p.priorFrozenSource;assert.deepEqual(old,{repoCommit:PRIOR_COMMIT,path:'96k/hsk/cmn-'+cmn.text+'.mp3',gitBlobSHA:t.priorGitBlob,bytes:t.priorBytes,author:PRIOR_AUTHOR,uri:'https://raw.githubusercontent.com/hugolpz/audio-cmn/'+PRIOR_COMMIT+'/96k/hsk/cmn-'+encodeURIComponent(cmn.text)+'.mp3'});
 assert.match(p.candidateContentGitBlobSHA1,G);assert.equal(p.candidateContentGitBlobSHA1,t.candidateGitBlob);assert.notEqual(p.candidateContentGitBlobSHA1,old.gitBlobSHA);
 assert.equal(p.candidateSourceSHA256,t.sourceSHA256);assert.equal(p.candidateFinalSHA256,t.finalSHA256);assert.equal(r.sourceSHA256,t.sourceSHA256);assert.equal(r.sha256,t.finalSHA256);assert.equal(r.sourceContentGitBlobSHA1,p.candidateContentGitBlobSHA1);
 assert.equal(r.provider,'wei-gao-human');assert.equal(r.speakerAttribution,'Wei Gao, Vion Nicolas');assert.notEqual(r.speakerAttribution,old.author);assert.notEqual(r.sourceDownloadURL,old.uri);assert.equal(r.sourceLicense,'CC BY 2.0 fr');
 assert.equal(r.sourcePublishedSHA1,t.publishedSHA1);assert.equal(r.sourceBytes,t.sourceBytes);assert.equal(r.sourcePage,t.sourcePage);assert.equal(r.sourceDownloadURL,t.sourceURL);assert.deepEqual([cmn.oldAudioUrl,cmn.oldSha256,cmn.oldBytes],[t.oldURL,t.oldSHA,t.oldBytes]);
 assert.equal(r.transcriptVerification.status,'VERIFIED_PHONETIC_EQUIVALENCE_TWO_OFFLINE_MODELS');assert.deepEqual([...new Set(r.transcriptVerification.rawAndNormalized.map(x=>x.model))].sort(),['base','small']);
 return true;
}
export function independentWeiSourceProof({queueBytes,lex,original,processed,reviewBytes}){
 assert.equal(hash(queueBytes),FROZEN_QUEUE_SHA,'immutable earlier queue mismatch');assert.equal(hash(reviewBytes),REVIEW_SHA,'independent review mismatch');const t=TARGETS[lex.text];assert.ok(t&&isHan(lex.text));const rr=JSON.parse(reviewBytes).results.find(x=>x.id===lex.text);
 assert.ok(rr&&rr.numericToneLexicalResearchPass===true&&rr.acousticLearningOnlyPass===true&&rr.nativeCertified===false&&rr.characterIdentityCertified===false);
 assert.equal(rr.reading,t.reading);assert.equal(rr.sourceSHA1,t.publishedSHA1);assert.equal(rr.sourcePage,t.sourcePage);assert.equal(rr.sourceLicense,'CC BY 2.0 fr');assert.equal(rr.sourceAuthor,'Wei Gao, Vion Nicolas');assert.equal(original.length,t.sourceBytes);assert.equal(hash(original,'sha1'),t.publishedSHA1);assert.equal(rr.sourceSHA256,hash(original));assert.equal(rr.finalSHA256,hash(processed));assert.equal(rr.sourceSHA256,t.sourceSHA256);assert.equal(rr.finalSHA256,t.finalSHA256);
 const blob=hash(Buffer.concat([Buffer.from('blob '+original.length+'\0'),original]),'sha1');assert.equal(blob,t.candidateGitBlob);assert.equal(rr.candidateGitBlobSHA1,blob);assert.notEqual(blob,lex.sourceGitBlobSHA);
 assert.equal(lex.sourceRepoCommit,PRIOR_COMMIT);assert.equal(lex.sourcePath,'96k/hsk/cmn-'+lex.text+'.mp3');assert.equal(lex.sourceGitBlobSHA,t.priorGitBlob);assert.equal(lex.sourceBytes,t.priorBytes);assert.equal(lex.sourceAuthor,PRIOR_AUTHOR);
 return {schema:'independent-commons-source-v1',priorAttemptStatus:'unknown',priorFinalUnavailable:true,priorComparatorNotReplayed:true,frozenQueueSHA256:FROZEN_QUEUE_SHA,independentReviewSHA256:REVIEW_SHA,priorFrozenSource:{repoCommit:lex.sourceRepoCommit,path:lex.sourcePath,gitBlobSHA:lex.sourceGitBlobSHA,bytes:lex.sourceBytes,author:lex.sourceAuthor,uri:lex.sourceUrl},candidateContentGitBlobSHA1:blob,candidateSourceSHA256:hash(original),candidateFinalSHA256:hash(processed)};
}
