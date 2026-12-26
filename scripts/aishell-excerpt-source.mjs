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
  },
  "SSB13200043": {
    "source_full_path": "audio/aishell3/SSB1320/SSB13200043.mp3",
    "source_full_sha256": "2721b59e2d7e5cf471fc676b62398651afd2c859fd40c3a2551e149efb4678df",
    "source_full_git_blob_computed": "ad7c94afe770da1562ef0f80006e21e8e7e2e218",
    "source_full_bytes": 29700,
    "source_shard_sha256": "ea4289925303a049f541bcc63927947e81837234fc7b2bb9978f8b90c3df90d5",
    "source_shard_blob_computed": "dab8e8d52e499c47e58da06702083ecb9082d22d",
    "source_full_text": "是深圳证监局的精心部署",
    "source_full_pinyin": "shi4 shen1 zhen4 zheng4 jian2 ju2 de5 jing1 xin1 bu4 shu3",
    "source_speaker": "SSB1320",
    "source_token_index": 0,
    "alignment_member": "test/wav/SSB1320/SSB13200043.TextGrid",
    "alignment_sha256": "f4e9b296c87d9b0bfd03557a300dfb133e46b4b131b09d910e14009bb065c364",
    "alignment_duration_seconds": 4.821293,
    "source_decoded_seconds": 4.825958333333333,
    "sample_rate": 24000,
    "target_start_sample": 8640,
    "target_end_sample": 24000,
    "clip_start_sample": 6960,
    "clip_end_sample": 25680,
    "boundary": {
      "left_rms_db": -180.0,
      "right_rms_db": -70.22743225097656,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "9a577f8903bbe3a49a85a8758b13bc99845abbfe01764357eb39c72278dd6d7f",
    "clip_bytes": 37484,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "是",
    "reading": "shi4",
    "clip_sample_copy_exact": true
  },
  "SSB16860391": {
    "source_full_path": "audio/aishell3/SSB1686/SSB16860391.mp3",
    "source_full_sha256": "16939203359e7dac67cc3e468c27a701fa817d964e983d636feaf7e7812bdbca",
    "source_full_git_blob_computed": "e460536528da553eb3a652e5876fce554468090b",
    "source_full_bytes": 31697,
    "source_shard_sha256": "4036c7ed044ecd8fa95bab4a9c95d193ead61a9b1ccbb29c966338638b840696",
    "source_shard_blob_computed": "dd63bc4c623f4d66b7ae329b43d6084b6f7590b3",
    "source_full_text": "包括融资融劵在内的金融创新",
    "source_full_pinyin": "bao1 kuo4 rong2 zi1 rong2 juan4 zai4 nei4 de5 jin1 rong2 chuang4 xin1",
    "source_speaker": "SSB1686",
    "source_token_index": 0,
    "alignment_member": "train/wav/SSB1686/SSB16860391.TextGrid",
    "alignment_sha256": "9299de684c8c67d5d953e63393595f34acf0ebc17f95b8e6d0a3e95110ddb53d",
    "alignment_duration_seconds": 5.134036,
    "source_decoded_seconds": 5.184,
    "sample_rate": 24000,
    "target_start_sample": 11760,
    "target_end_sample": 32880,
    "clip_start_sample": 10080,
    "clip_end_sample": 34320,
    "boundary": {
      "left_rms_db": -58.59373092651367,
      "right_rms_db": -51.83783721923828,
      "left_samples": 1680,
      "right_samples": 1440
    },
    "clip_sha256": "4d126245931f897c92e628b1937e7b658e6e086ce667e8e1374ee3448caef7ae",
    "clip_bytes": 48524,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "包括",
    "reading": "bao1 kuo4",
    "clip_sample_copy_exact": true
  },
  "SSB19560273": {
    "source_full_path": "audio/aishell3/SSB1956/SSB19560273.mp3",
    "source_full_sha256": "350bd704f999c81d88444248dc6f702870c5449d90d909ff772ac79e1d44f787",
    "source_full_git_blob_computed": "fb91be95ad112b94fa4e703c586a3391bf62a3ae",
    "source_full_bytes": 28529,
    "source_shard_sha256": "174b8fb8c7ffef71659cd46dc0b0a61b2e4f64a7b19ea577532a8a7077b7ec20",
    "source_shard_blob_computed": "78090325f5a757a33928f2612f8586d524da3aad",
    "source_full_text": "例如江苏等地的票决制",
    "source_full_pinyin": "li4 ru2 jiang1 shu1 deng3 di4 de5 piao4 jue2 zhi4",
    "source_speaker": "SSB1956",
    "source_token_index": 7,
    "alignment_member": "train/wav/SSB1956/SSB19560273.TextGrid",
    "alignment_sha256": "9df99a362b45778e802a7927d4b47f8b10c7aa55ab29016bce7a4b844c6ee33d",
    "alignment_duration_seconds": 4.604014,
    "source_decoded_seconds": 4.656,
    "sample_rate": 24000,
    "target_start_sample": 64800,
    "target_end_sample": 75840,
    "clip_start_sample": 63120,
    "clip_end_sample": 77520,
    "boundary": {
      "left_rms_db": -63.6158447265625,
      "right_rms_db": -51.8598518371582,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "c5bf42625cc7b47e79af580c0d425747af33670be5f71e130fe768493acdad6d",
    "clip_bytes": 28844,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "票",
    "reading": "piao4",
    "clip_sample_copy_exact": true
  },
  "SSB08170296": {
    "source_full_path": "audio/aishell3/SSB0817/SSB08170296.mp3",
    "source_full_sha256": "1aab7f65e05ff001037d3f5730b39ba6d1ef6707e6128ded9e1e24914cf7ba35",
    "source_full_git_blob_computed": "4b28f49f7d582d0df6d716e6a63287ad535e619e",
    "source_full_bytes": 24660,
    "source_shard_sha256": "ba372562d9589346a238484fd2fe2af2560481bb0ddcce16181a116ccabdb4b4",
    "source_shard_blob_computed": "66f65e9e54b11e36655f3894eac96d46e406424c",
    "source_full_text": "当然这还是一个早期样品",
    "source_full_pinyin": "dang1 ran2 zhe4 hai2 shi4 yi2 ge4 zao3 qi1 yang4 pin3",
    "source_speaker": "SSB0817",
    "source_token_index": 0,
    "alignment_member": "test/wav/SSB0817/SSB08170296.TextGrid",
    "alignment_sha256": "c993ce7a6c19a32998ce6316029ea5073496f76cc1e5ec69c0958684936051fe",
    "alignment_duration_seconds": 3.97449,
    "source_decoded_seconds": 3.9859583333333335,
    "sample_rate": 24000,
    "target_start_sample": 7920,
    "target_end_sample": 23280,
    "clip_start_sample": 6240,
    "clip_end_sample": 24960,
    "boundary": {
      "left_rms_db": -62.60000228881836,
      "right_rms_db": -55.67893600463867,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "015c9ec8245cbe7134a1b1fc5e061c2b077b65cc94b17d20333d468012a58faf",
    "clip_bytes": 37484,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "当然",
    "reading": "dang1 ran2",
    "clip_sample_copy_exact": true,
    "source_aligned_syllables": {
      "gridSHA256": "c993ce7a6c19a32998ce6316029ea5073496f76cc1e5ec69c0958684936051fe",
      "intervals": [
        [
          0.07,
          0.30999999999999994,
          "当",
          "dang1"
        ],
        [
          0.30999999999999994,
          0.71,
          "然",
          "ran2"
        ]
      ]
    }
  },
  "SSB03150134": {
    "source_full_path": "audio/aishell3/SSB0315/SSB03150134.mp3",
    "source_full_sha256": "13db63be9bb7f543d6176d11b7996f136096b9ebb29bdaff3404753cac94f047",
    "source_full_git_blob_computed": "9729cac9d5808820da13b18df05803f803b33b8e",
    "source_full_bytes": 38033,
    "source_shard_sha256": "291b7eb1fdb26ae27e651f593c98310e691a1f93b15239db54bb6f7150ad2483",
    "source_shard_blob_computed": "b37f37932a5bd3c7e6f914ecda77b919396d6d7c",
    "source_full_text": "北京商报记者从某参与标准制订的工作人员处获悉",
    "source_full_pinyin": "bei3 jing1 shang1 bao4 ji4 zhe3 cong2 mou3 can1 yu4 biao1 zhun3 zhi4 ding4 de5 gong1 zuo4 ren2 yuan2 chu4 huo4 xi1",
    "source_speaker": "SSB0315",
    "source_token_index": 8,
    "alignment_member": "train/wav/SSB0315/SSB03150134.TextGrid",
    "alignment_sha256": "e2cc95ae4a97acd5b78f355b0bd997aed6755965f5948e7c32ee3d7fc809833a",
    "alignment_duration_seconds": 6.188005,
    "source_decoded_seconds": 6.24,
    "sample_rate": 24000,
    "target_start_sample": 61200,
    "target_end_sample": 78960,
    "clip_start_sample": 59520,
    "clip_end_sample": 80160,
    "boundary": {
      "left_rms_db": -57.69657516479492,
      "right_rms_db": -55.755210876464844,
      "left_samples": 1680,
      "right_samples": 1200
    },
    "clip_sha256": "4e206ec2cf6acb35129fecb3a71c3d1f9d4c5fbb0ac85019f2cde5af1405007d",
    "clip_bytes": 41324,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "参与",
    "reading": "can1 yu4",
    "clip_sample_copy_exact": true,
    "source_aligned_syllables": {
      "gridSHA256": "e2cc95ae4a97acd5b78f355b0bd997aed6755965f5948e7c32ee3d7fc809833a",
      "intervals": [
        [
          0.06999999999999984,
          0.43000000000000016,
          "参",
          "can1"
        ],
        [
          0.43000000000000016,
          0.81,
          "与",
          "yu4"
        ]
      ]
    }
  },
  "SSB13280420": {
    "source_full_path": "audio/aishell3/SSB1328/SSB13280420.mp3",
    "source_full_sha256": "b9c1b3547d6f7a3633fd00c273eb62cc86a829aa542a92ded36b60831178a408",
    "source_full_git_blob_computed": "ba3122d46182fdf20ddd75e68e949ef56ff409db",
    "source_full_bytes": 20772,
    "source_shard_sha256": "a2f86d2f1f2e7da6471abba9f8b5903c9dc68cc49b90cf30deabcb5a36dff628",
    "source_shard_blob_computed": "3628c2e3c269e036fca27b1706e29781ee6d01da",
    "source_full_text": "因为练球投入技术好",
    "source_full_pinyin": "yin1 wei4 lian4 qiu2 tou2 ru4 ji4 shu4 hao3",
    "source_speaker": "SSB1328",
    "source_token_index": 0,
    "alignment_member": "test/wav/SSB1328/SSB13280420.TextGrid",
    "alignment_sha256": "da79847c662a7b5f2722ca269b0c02802e8cd318815d70e3916b54ffc93f4990",
    "alignment_duration_seconds": 3.330091,
    "source_decoded_seconds": 3.3379583333333334,
    "sample_rate": 24000,
    "target_start_sample": 10320,
    "target_end_sample": 22320,
    "clip_start_sample": 8640,
    "clip_end_sample": 24000,
    "boundary": {
      "left_rms_db": -180.0,
      "right_rms_db": -46.7164192199707,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "208bc9887d20f01fc23aee6bbbe5c1fa28f6328d22680ba5af6ad630125f842d",
    "clip_bytes": 30764,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "因为",
    "reading": "yin1 wei4",
    "clip_sample_copy_exact": true,
    "source_aligned_syllables": {
      "gridSHA256": "da79847c662a7b5f2722ca269b0c02802e8cd318815d70e3916b54ffc93f4990",
      "intervals": [
        [
          0.07,
          0.24,
          "因",
          "yin1"
        ],
        [
          0.24,
          0.5700000000000001,
          "为",
          "wei4"
        ]
      ]
    }
  },
  "SSB00730058": {
    "source_full_path": "audio/aishell3/SSB0073/SSB00730058.mp3",
    "source_full_sha256": "b136c25a4dc005f3b7441e6aef4f3bd017380fe7fac418c7f2e15c03a47196a7",
    "source_full_git_blob_computed": "1beb19218ba751c46589c031b54a422330c2fc85",
    "source_full_bytes": 29412,
    "source_shard_sha256": "ad27087a7625f52f0905fc428d373ec530d8aa8d2295486c71a4a0f86906c846",
    "source_shard_blob_computed": "dbc57ceb146fd83ed840952cc0e2babbbc3b9751",
    "source_full_text": "或许就是因为缺乏追究民事司法责任",
    "source_full_pinyin": "huo4 xu3 jiu4 shi4 yin1 wei2 que1 fa2 zhui1 jiu1 min2 shi4 si1 fa3 ze2 ren4",
    "source_speaker": "SSB0073",
    "source_token_index": 8,
    "alignment_member": "train/wav/SSB0073/SSB00730058.TextGrid",
    "alignment_sha256": "371f816f16b46123536b4a3234ad2c75c3917c9f9814f2b3cde1f775c47e0a0f",
    "alignment_duration_seconds": 4.759887,
    "source_decoded_seconds": 4.777958333333333,
    "sample_rate": 24000,
    "target_start_sample": 56160,
    "target_end_sample": 69840,
    "clip_start_sample": 54720,
    "clip_end_sample": 70800,
    "boundary": {
      "left_rms_db": -51.645538330078125,
      "right_rms_db": -57.80980682373047,
      "left_samples": 1440,
      "right_samples": 960
    },
    "clip_sha256": "a5d17d9262c3637f6ae99ff419d3362fef1ebd87611fc597be6ef03a6b6814a6",
    "clip_bytes": 32204,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "83bc867ad812de58af36cc10a2e7412a6ea0daf9f524493ef1fafc49d7f2d189"
    },
    "target": "追究",
    "reading": "zhui1 jiu1",
    "clip_sample_copy_exact": true,
    "source_aligned_syllables": {
      "gridSHA256": "371f816f16b46123536b4a3234ad2c75c3917c9f9814f2b3cde1f775c47e0a0f",
      "intervals": [
        [
          0.06000000000000005,
          0.25,
          "追",
          "zhui1"
        ],
        [
          0.25,
          0.6300000000000003,
          "究",
          "jiu1"
        ]
      ]
    }
  },
  "SSB00430281": {
    "source_full_path": "audio/aishell3/SSB0043/SSB00430281.mp3",
    "source_full_sha256": "360c27927f54ea307e9cf3272a370f43ec9dd6419e02a451924dcbaa504b44cc",
    "source_full_git_blob_computed": "8ebfb8e58562aa77a1db0fddf6b613005654f256",
    "source_full_bytes": 13428,
    "source_shard_sha256": "9971259698eca9684b95928b9380ce1d55e78f529eb2ea5ba58262360a6f6635",
    "source_shard_blob_computed": "0d9629202995969515f348e466412a3cccd17e41",
    "source_full_text": "音乐中国范儿",
    "source_full_pinyin": "yin1 yue4 zhong1 guo2 fanr4",
    "source_speaker": "SSB0043",
    "source_token_index": 0,
    "alignment_member": "train/wav/SSB0043/SSB00430281.TextGrid",
    "alignment_sha256": "e93f82045e8d828e82cb26dffa03cc2b71b3b9b81dff96b5697218ddb84d7fb8",
    "alignment_duration_seconds": 2.1,
    "source_decoded_seconds": 2.113958333333333,
    "sample_rate": 24000,
    "target_start_sample": 2640,
    "target_end_sample": 17520,
    "clip_start_sample": 960,
    "clip_end_sample": 19200,
    "boundary": {
      "left_rms_db": -91.92124938964844,
      "right_rms_db": -66.77323913574219,
      "left_samples": 1680,
      "right_samples": 1680
    },
    "clip_sha256": "c8868504d6840d9e98a2b212ac691b703efb2498ebd77bc58a34f8d848b12c29",
    "clip_bytes": 36524,
    "archive_receipt": {
      "archiveSHA256": "882a688dc84bb6eeebef82d0e3ee606b14cd1e7d41af9245405830e87ac99b2f",
      "archiveBytes": 1911091660,
      "sourceCommit": "431c2d31d96db79999366f3d2ae82603c7b80005",
      "manifestSHA256": "a4ee9eb5d039abebc3faf28d136e857c521474d6f66ad3eb0c67b9bea9bd2944",
      "alignmentArchiveSHA256": "23b098fd9a468a7118236bc9bbf392339bce96af2e808f34453abafe560a62ae",
      "alignmentCandidatePackageSHA256": "800dd8d26b1b59f0a43acc4a142d05075a2083d9e8364afdc1669a0bec2eca26"
    },
    "target": "音乐",
    "reading": "yin1 yue4",
    "clip_sample_copy_exact": true,
    "source_aligned_syllables": {
      "gridSHA256": "e93f82045e8d828e82cb26dffa03cc2b71b3b9b81dff96b5697218ddb84d7fb8",
      "intervals": [
        [
          0.07,
          0.31,
          "音",
          "yin1"
        ],
        [
          0.31,
          0.69,
          "乐",
          "yue4"
        ]
      ]
    }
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

export function checkAlignedExcerptToneEvidence(q,e) {
 const expected=q.excerptReceipt.source_aligned_syllables;
 if(!expected){assert.ok(!e.sourceAlignedSyllables);return;}
 assert.deepEqual(e.sourceAlignedSyllables,expected);
 assert.equal(expected.gridSHA256,q.excerptReceipt.alignment_sha256);
 const syllables=q.numberedPinyin.split(' '),n=[...q.atomId].length;
 assert.equal(expected.intervals.length,n);assert.equal(syllables.length,n);
 const obs=n===1?[{index:0,raw:e.raw,final:e.final}]:e.independentSyllableObservations;
 assert.equal(obs.length,n);
 const shift=(e.normalization.headZeros-e.normalization.cropStartSample)/e.normalization.sampleRate;
 for(const [i,[start,end,han,pinyin]] of expected.intervals.entries()){
  assert.equal(han,[...q.atomId][i]);assert.equal(pinyin,syllables[i]);assert.ok(start>=0&&end>start);
  const o=obs[i];assert.equal(o.index,i);
  for(const [v,offset] of [[o.raw,0],[o.final,shift]]){
   assert.ok(v.start>=start+offset-.012&&v.start+v.syllableWindowSeconds<=end+offset+.015,'pitch observation outside source-aligned syllable');
  }
 }
}
