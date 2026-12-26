import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {aishellCommit,aishellLicense} from './aishell-source.mjs';
// These are narrow, independently redecoded contiguous excerpt receipts, not full-utterance Git blob claims.
const pinned = {
  "SSB06320344": {
    "source_full_path": "audio/aishell3/SSB0632/SSB06320344.mp3",
    "source_full_sha256": "6764f48022f769929a9c3601c526c28f94310eac22bf96fffbf8aeee46a55e82",
    "source_full_git_blob_computed": "cde0da3def896180292c734b19a2d2c0f062e730",
    "source_full_bytes": 40769,
    "source_shard_sha256": "e74349e3dcbec2c3ccaa2fa45005b17b66c74a4a79e4623d542077f3224079cf",
    "source_shard_blob_computed": "1b96034aef2e504c6f868a6f17d9dcde9dbdf4b1",
    "source_full_text": "政府不如采取措施创造有利于创新的环境",
    "source_full_pinyin": "zheng4 fu3 bu4 ru2 cai2 qu3 cuo4 shi1 chuang4 zao4 you3 li4 yu2 chuang4 xin1 de5 huan2 jing4",
    "source_speaker": "SSB0632",
    "source_token_index": 6,
    "alignment_member": "train/wav/SSB0632/SSB06320344.TextGrid",
    "alignment_sha256": "b043868e418e06c711dc33cca006b411aae33495faa804ab062ddebe62bf0589",
    "alignment_duration_seconds": 6.643923,
    "source_decoded_seconds": 6.696,
    "sample_rate": 24000,
    "target_start_sample": 55680,
    "target_end_sample": 72960,
    "clip_start_sample": 54000,
    "clip_end_sample": 74640,
    "boundary": {
      "left_rms_db": -74.5965576171875,
      "right_rms_db": -52.663230895996094,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "43c71106146bf2eb392dd25f8eaa0be6be91403fe4bbd608ce91bcfb68f3fc9a",
    "clip_bytes": 41324,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "措施",
    "reading": "cuo4 shi1",
    "clip_sample_copy_exact": true
  },
  "SSB03850370": {
    "source_full_path": "audio/aishell3/SSB0385/SSB03850370.mp3",
    "source_full_sha256": "36b34549e7878f9e8904223ed5abd05444a28e53e9c7f93e9c44cba94ae7de85",
    "source_full_git_blob_computed": "3cd6e80dc3df833acb944f3fca23f12f0aab8cd2",
    "source_full_bytes": 40625,
    "source_shard_sha256": "16aff940ab6662114871d8db9927c6ce26858c7156107bffedf03408febc6999",
    "source_shard_blob_computed": "a76829e83536da2cc94eb586e64441ee15b0acfd",
    "source_full_text": "据新华社电为维护公平有序的市场环境",
    "source_full_pinyin": "ju4 xin1 hua2 she4 dian4 wei1 wei2 hu4 gong1 ping2 you3 xu4 de5 shi4 chang3 huan2 jing4",
    "source_speaker": "SSB0385",
    "source_token_index": 6,
    "alignment_member": "train/wav/SSB0385/SSB03850370.TextGrid",
    "alignment_sha256": "5094c6d072396e6685c48b4a737f5e3b4b542a641e9650b76f0c7185dd8fc223",
    "alignment_duration_seconds": 6.617052,
    "source_decoded_seconds": 6.672,
    "sample_rate": 24000,
    "target_start_sample": 64560,
    "target_end_sample": 82560,
    "clip_start_sample": 62880,
    "clip_end_sample": 84240,
    "boundary": {
      "left_rms_db": -60.044822692871094,
      "right_rms_db": -60.41364669799805,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "d840e45f59e0aa0b4046676c3c3eebc55d3fc318b8528205521395d2904332ba",
    "clip_bytes": 42764,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "维护",
    "reading": "wei2 hu4",
    "clip_sample_copy_exact": true
  },
  "SSB10550230": {
    "source_full_path": "audio/aishell3/SSB1055/SSB10550230.mp3",
    "source_full_sha256": "8a810a4751741aa9f183c1ac1e4315b4295d052bc86fe8b07d5caf0a6648aec5",
    "source_full_git_blob_computed": "e71ba31e53fad01651f3f729539c3b08b799e914",
    "source_full_bytes": 37188,
    "source_shard_sha256": "0d93f4c1a53a1a0f2e9ee4c1ed7856f0d66f686ca0eb023b6207e120173b8247",
    "source_shard_blob_computed": "ca5f99ada8553169d938602bd4f69b66b647a8cc",
    "source_full_text": "凯河镇凯河场镇社区居民委员会",
    "source_full_pinyin": "kai3 he2 zhen4 kai3 he2 chang3 zhen4 she4 qu1 ju1 min2 wei3 yuan2 hui4",
    "source_speaker": "SSB1055",
    "source_token_index": 7,
    "alignment_member": "test/wav/SSB1055/SSB10550230.TextGrid",
    "alignment_sha256": "cdb10b70a0637c102880176887d88fa57893fe577179cc9f203838c09efc1bf4",
    "alignment_duration_seconds": 6.049977,
    "source_decoded_seconds": 6.073958333333334,
    "sample_rate": 24000,
    "target_start_sample": 83520,
    "target_end_sample": 103200,
    "clip_start_sample": 81840,
    "clip_end_sample": 104160,
    "boundary": {
      "left_rms_db": -76.20303344726562,
      "right_rms_db": -66.15335083007812,
      "left_samples": 1680,
      "right_samples": 960
    },
    "clip_sha256": "cd972ea3a85243b8c19083f48945b7300448b57b49cd89753d5f5eabd487cd39",
    "clip_bytes": 44684,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "社区",
    "reading": "she4 qu1",
    "clip_sample_copy_exact": true
  }
};
const repo='fbngrm/mandarin-sentence-audio',publisher='Beijing Shell Shell Technology Co., Ltd. / AISHELL-3';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function checkAishellExcerptRecord(r,q){
 const p=pinned[q.originalId];assert.ok(p,'unpinned excerpt');assert.deepEqual(q.excerptReceipt,p);
 assert.equal(q.sourceRepoCommit,aishellCommit);assert.equal(r.sourceRepoCommit,aishellCommit);
 assert.equal(q.numberedPinyin,p.reading);assert.equal(q.atomId,p.target);assert.equal(r.atomId,p.target);
 assert.equal(r.sourceLicense,'Apache-2.0');assert.equal(r.sourceLicenseURL,aishellLicense);assert.equal(r.speakerAttribution,publisher);
 assert.equal(r.sourceRecordingTitle,p.source_full_path);assert.equal(r.sourceSHA256,p.clip_sha256);assert.equal(r.sourceBytes,p.clip_bytes);
 assert.equal(r.sourceFullRecordingSHA256,p.source_full_sha256);assert.equal(r.sourceFullRecordingBytes,p.source_full_bytes);
 assert.equal(r.sourcePage,'https://github.com/'+repo+'/blob/'+aishellCommit+'/'+p.source_full_path);
 assert.equal(r.sourceDownloadURL,'https://raw.githubusercontent.com/'+repo+'/'+aishellCommit+'/'+p.source_full_path);
 assert.deepEqual(r.sourceExcerptSamples,[p.clip_start_sample,p.clip_end_sample]);assert.equal(r.sourceExcerptSampleRate,p.sample_rate);
 assert.equal(r.sourceExcerpt,true);assert.ok(!r.sourceGitBlobSHA1&&!r.sourcePublishedSHA1,'excerpt must not pretend to be full source file');
 assert.equal(p.clip_sample_copy_exact,true);assert.equal(p.sample_rate,24000);
 assert.ok(p.clip_start_sample<p.target_start_sample&&p.target_start_sample<p.target_end_sample&&p.target_end_sample<p.clip_end_sample);
 assert.ok(p.boundary.left_samples>=720&&p.boundary.right_samples>=720&&p.boundary.left_rms_db<=-35&&p.boundary.right_rms_db<=-35);
 assert.equal(p.boundary.left_samples,p.target_start_sample-p.clip_start_sample);assert.equal(p.boundary.right_samples,p.clip_end_sample-p.target_end_sample);
 assert.ok(Math.abs(p.source_decoded_seconds-p.alignment_duration_seconds)<=.06);
}
export function aishellExcerptSource(lex,r,original){
 const p=pinned[r.metadata.recording_id];assert.ok(p);
 for(const [k,v] of Object.entries(p))assert.deepEqual(r.metadata[k],v);
 assert.equal(sha(original),p.clip_sha256);assert.equal(original.length,p.clip_bytes);
 assert.ok(r.sourceExcerptVerified&&r.sourceAuthor===publisher&&r.sourceLicense==='Apache-2.0');
 assert.equal(lex.numberedPinyin,p.reading);assert.equal(lex.atomId,p.target);
 assert.ok(lex.dictionaryExact&&lex.dictionaryUniqueReading);
 return {...lex,sourceRepoCommit:aishellCommit,sourcePath:p.source_full_path,sourceUrl:'https://raw.githubusercontent.com/'+repo+'/'+aishellCommit+'/'+p.source_full_path,sourceBytes:original.length,originalId:r.metadata.recording_id,excerptReceipt:p};
}
