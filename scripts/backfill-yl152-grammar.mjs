/**
 * YL-152 — Backfill 12 chuyên đề ngữ pháp xương sống tiếng Trung (SPEC-BACKFILL.md §4.2A)
 * vào bài thứ 2 (`t*-doc`) của các chủ đề tương ứng trên `content/stage-{2..4}/lessons.json`.
 *
 * Nguyên tắc bảo toàn tuyệt đối:
 *   - Giữ nguyên 29 grammarSpotlight hiện có trên `t*-giao-tiep` (0 MP3 mồ côi).
 *   - Tái dùng 100% câu ví dụ đã xác minh pinyin + audio MP3 sẵn trong kho (0 file MP3 phát sinh mới, giữ an toàn trần Q12 < 20.000 tệp).
 *   - Mọi chuyên đề đều đủ `grammarId`, `processabilityStage`, `productionPromptVi`, `grammarMustMatchRe`,
 *     `explainVi <= 120 từ`, `vsVietnameseVi >= 10 từ`, `commonMistakeVi >= 10 từ`, `examples.length >= 2`.
 *
 * Chạy: node scripts/backfill-yl152-grammar.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ZH_SPOTLIGHTS_BY_STAGE = {
  2: {
    't10-doc': {
      grammarId: 'zh-bi-comparison',
      title: 'Câu so sánh hơn với 「比」 & Mức độ 「得多 / 一点儿」',
      formula: 'A + 比 + B + Tính từ (+ 得多 / 一点儿)  |  Phủ định: A + 没有 + B + Tính từ',
      explainVi: 'Dùng chữ 比 (bǐ) đặt giữa hai đối tượng A và B rồi mới đặt tính từ ở cuối câu để nói A hơn B. Muốn nhấn mạnh hơn nhiều thì thêm 得多 sau tính từ, hơn chút ít thì thêm 一点儿.',
      vsVietnameseVi: 'Tiếng Việt đặt tính từ trước ("nóng hơn năm ngoái"), còn tiếng Trung đặt 比 + B trước rồi mới đưa tính từ ra cuối ("比去年热").',
      commonMistakeVi: 'Cấm ghép 很 trước tính từ trong câu 比: sai "他比我很高" → đúng "他比我高得多" (hoặc "他比我高").',
      processabilityStage: 2,
      productionPromptVi: 'Tự viết 1 câu so sánh thời tiết hai mùa hoặc hai ngày bằng mẫu 「A + 比 + B + Tính từ」.',
      grammarMustMatchRe: '比.+[热冷高大快慢多好贵远近长短凉快舒服]',
      examples: [
        {
          hanzi: '今年夏天比去年热。',
          pinyin: 'jīn nián xià tiān bǐ qù nián rè.',
          vi: 'Mùa hè năm nay nóng hơn năm ngoái.',
          audio: 'audio/teacher-3495e8d398ea.mp3',
        },
        {
          hanzi: '秋天比夏天凉快得多。',
          pinyin: 'qiū tiān bǐ xià tiān liáng kuai de duō.',
          vi: 'Mùa thu mát hơn mùa hè nhiều.',
          audio: 'audio/teacher-3907c711e186.mp3',
        },
      ],
    },
    't11-doc': {
      grammarId: 'zh-de-degree-comp',
      title: 'Bổ ngữ trạng thái 「Động từ + 得 + 很 / 太 + Tính từ」',
      formula: 'Chủ ngữ + Động từ + 得 (de) + 很 / 真 / 太 + Tính từ',
      explainVi: 'Muốn khen hoặc nhận xét một hành động làm đến mức độ nào (chơi rất vui, sống rất hạnh phúc, nói rất giỏi), ta đặt trợ từ 得 ngay sau động từ rồi nối với cụm tính từ đánh giá.',
      vsVietnameseVi: 'Tiếng Việt nói thẳng "chơi rất vui" không cần từ nối, còn tiếng Trung bắt buộc chèn chữ 得 ở giữa hành động và mức độ ("玩得很开心").',
      commonMistakeVi: 'Khi động từ có tân ngữ đi kèm phải lặp lại động từ: sai "他说汉语很好得" → đúng "他说汉语说得很好".',
      processabilityStage: 2,
      productionPromptVi: 'Tự đặt 1 câu nhận xét mức độ của một hoạt động hằng ngày có dùng mẫu 「Động từ + 得 + 很 + Tính từ」.',
      grammarMustMatchRe: '得[很真太不]',
      examples: [
        {
          hanzi: '我今天玩得很开心。',
          pinyin: 'wǒ jīn tiān wán de hěn kāi xīn.',
          vi: 'Hôm nay tôi chơi rất vui.',
          audio: 'audio/teacher-d90698382fc1.mp3',
        },
        {
          hanzi: '他们生活得很幸福。',
          pinyin: 'tā men shēng huó de hěn xìng fú.',
          vi: 'Họ sống rất hạnh phúc.',
          audio: 'audio/teacher-5be6b7b1d226.mp3',
        },
      ],
    },
    't12-doc': {
      grammarId: 'zh-result-comp',
      title: 'Bổ ngữ kết quả 「Động từ + 完 / 见 / 懂 / 到 / 好 / 错」',
      formula: 'Động từ + Kết quả (完 / 见 / 懂 / 到 / 好 / 错) + 了  |  Phủ định: 没 + V + Kết quả',
      explainVi: 'Tiếng Trung ghép trực tiếp một chữ chỉ kết quả ngay sau động từ để báo hành động đã đạt kết quả đó: 做完 (làm xong), 买到 (mua được), 找到 (tìm thấy), 听懂 (nghe hiểu).',
      vsVietnameseVi: 'Rất gần với tiếng Việt ("làm xong", "mua được", "tìm thấy"), chỉ cần nhớ khi phủ định việc đã qua phải dùng 没 chứ không dùng 不.',
      commonMistakeVi: 'Dùng sai 不 để phủ định hành động chưa làm xong: sai "我不看完" → đúng "我没看完" (tôi chưa xem xong).',
      processabilityStage: 2,
      productionPromptVi: 'Tự viết 1 câu kể việc bạn đã làm xong hoặc tìm thấy đồ vật bằng 「做完 / 买到 / 找到 / 看完」.',
      grammarMustMatchRe: '[做看买找听学写吃][完到见懂好错]',
      examples: [
        {
          hanzi: '我做完我的功课后，就读这本书。',
          pinyin: 'wǒ zuò wán wǒ de gōng kè hòu, jiù dú zhè běn shū.',
          vi: 'Mình đọc sách này sau khi làm xong bài tập.',
          audio: 'audio/teacher-3d52a66c654a.mp3',
        },
        {
          hanzi: '我买到了一辆新摩托车。',
          pinyin: 'wǒ mǎi dào le yī liàng xīn mó tuō chē.',
          vi: 'Tôi mua được một chiếc xe máy mới.',
          audio: 'audio/teacher-7ff16467b069.mp3',
        },
      ],
    },
    't14-doc': {
      grammarId: 'zh-cunxian',
      title: 'Câu tồn hiện 「Nơi chốn + 有 / 放着 / 坐着 + Người / Vật」',
      formula: 'Nơi chốn (không thêm 在) + 有 / Động từ + 着 / 了 + Số lượng + Người / Vật',
      explainVi: 'Dùng để miêu tả ở một vị trí nào đó đang có, đang đặt hoặc xuất hiện người/vật gì. Từ chỉ nơi chốn (như 房间里, 公园里, 门口) đứng thẳng làm chủ ngữ mở đầu câu.',
      vsVietnameseVi: 'Tiếng Việt nói "Ở trong phòng có một chiếc giường lớn", còn tiếng Trung lược chữ 在 ở đầu và nói thẳng "房间里有一张大床".',
      commonMistakeVi: 'Thêm thừa chữ 在 vào đầu chủ ngữ nơi chốn: sai "在桌子上放着书" → đúng "桌子上放着一本书" (hoặc "房间里有一张大床").',
      processabilityStage: 2,
      productionPromptVi: 'Tự viết 1 câu tả đồ vật trong phòng hoặc người ở công viên theo mẫu 「Nơi chốn + 有 + Số lượng + Vật/Người」.',
      grammarMustMatchRe: '(上|里|里面|门口|旁边)有',
      examples: [
        {
          hanzi: '房间里有一张大床。',
          pinyin: 'fáng jiān lǐ yǒu yī zhāng dà chuáng.',
          vi: 'Trong phòng có một chiếc giường lớn.',
          audio: 'audio/teacher-d2385c80d0c5.mp3',
        },
        {
          hanzi: '公园里有很多人在跳舞。',
          pinyin: 'gōng yuán lǐ yǒu hěn duō rén zài tiào wǔ.',
          vi: 'Trong công viên có rất nhiều người đang nhảy múa.',
          audio: 'audio/teacher-e84b1342dc68.mp3',
        },
      ],
    },
    't15-doc': {
      grammarId: 'zh-liheci',
      title: 'Động từ ly hợp 「见面 · 帮忙 · 睡觉 · 聊天 · 唱歌」',
      formula: 'Gặp ai: 跟 + Ai + 见面  |  Giúp ai: 帮 + Ai + 的忙  |  Tách được: 睡了觉 / 聊一会儿天',
      explainVi: 'Động từ ly hợp là nhóm động từ 2 chữ mang sẵn đối tượng bên trong (như 见+面 = gặp mặt, 帮+忙 = giúp việc, 睡+觉 = ngủ). Vì đã có đối tượng rồi nên không gắn thêm người/vật trực tiếp ngay phía sau.',
      vsVietnameseVi: 'Tiếng Việt nói thẳng "gặp anh ấy", "giúp tôi", nhưng tiếng Trung phải đưa đối tượng lên trước bằng 跟 ("跟他见面") hoặc chen vào giữa ("帮我的忙").',
      commonMistakeVi: 'Gắn tân ngữ trực tiếp ngay sau động từ ly hợp: sai "见面他" hoặc "帮忙我" → đúng "跟他见面" và "帮我的忙" (hoặc "请你帮忙").',
      processabilityStage: 2,
      productionPromptVi: 'Tự viết 1 câu rủ bạn gặp mặt hoặc nhờ giúp đỡ dùng đúng động từ ly hợp 「见面」 hoặc 「帮忙」.',
      grammarMustMatchRe: '(见面|帮忙|帮.+忙|睡觉|唱歌)',
      examples: [
        {
          hanzi: '我们在学校的大门前见面吧。',
          pinyin: 'wǒ men zài xué xiào de dà mén qián jiàn miàn ba.',
          vi: 'Chúng mình gặp nhau ở trước cổng lớn của trường nhé.',
          audio: 'audio/teacher-97083e16cd33.mp3',
        },
        {
          hanzi: '我有点儿小事情想请你帮忙。',
          pinyin: 'wǒ yǒu diǎnr xiǎo shì qing xiǎng qǐng nǐ bāng máng.',
          vi: 'Mình có chút việc nhỏ muốn nhờ bạn giúp.',
          audio: 'audio/teacher-f36072996723.mp3',
        },
      ],
    },
  },
  3: {
    't19-doc': {
      grammarId: 'zh-ba-sentence',
      title: 'Câu chữ 「把」: Xử lý dứt điểm một đối tượng xác định',
      formula: 'Chủ ngữ + 把 + Đối tượng xác định + Động từ + Kết quả / Vị trí / 了',
      explainVi: 'Khi muốn nhấn mạnh hành động đã tác động làm thay đổi vị trí hoặc trạng thái của một vật cụ thể (đóng cửa lại, giao gói hàng tới cửa, làm xong việc), ta đưa vật đó lên trước động từ bằng chữ 把.',
      vsVietnameseVi: 'Tiếng Việt đặt vật sau động từ ("đóng cửa lại", "làm xong việc"), còn câu chữ 把 đảo vật lên trước rồi chốt bằng động từ kèm kết quả ("把门关上", "把工作做完").',
      commonMistakeVi: 'Để động từ trần 1 chữ đứng cuối câu chữ 把: sai "把书看" → đúng "把书看完"; khi phủ định đặt 没 trước 把 ("没把门关上").',
      processabilityStage: 3,
      productionPromptVi: 'Tự đặt 1 câu dùng mẫu 「把 + Đối tượng + Động từ + Kết quả」 (như đóng cửa, làm xong việc, gửi đồ).',
      grammarMustMatchRe: '把.+[完上好到在了给放关开送]',
      examples: [
        {
          hanzi: '快递员把包裹送到门口了。',
          pinyin: 'kuài dì yuán bǎ bāo guǒ sòng dào mén kǒu le.',
          vi: 'Anh giao hàng đã đưa gói hàng tới trước cửa rồi.',
          audio: 'audio/teacher-02124b225905.mp3',
        },
        {
          hanzi: '请把门关上，开空调吧。',
          pinyin: 'qǐng bǎ mén guān shàng, kāi kōng tiáo ba.',
          vi: 'Hãy đóng cửa lại rồi bật điều hòa nhé.',
          audio: 'audio/teacher-5854ef39ea63.mp3',
        },
      ],
    },
    't20-doc': {
      grammarId: 'zh-potential-comp',
      title: 'Bổ ngữ khả năng 「Động từ + 得 / 不 + 懂 / 见 / 完 / 到」',
      formula: 'Khẳng định: V + 得 + Kết quả (听得懂)  |  Phủ định: V + 不 + Kết quả (听不懂)',
      explainVi: 'Chèn 得 (có thể làm nổi) hoặc 不 (không thể làm nổi) vào giữa động từ và kết quả để nói về khả năng thực hiện được hay không trong thực tế.',
      vsVietnameseVi: 'Tiếng Việt dùng "có thể / không thể" trước động từ, còn tiếng Trung kẹp gọn 得/不 ngay giữa động từ và kết quả ("听不懂" = nghe không hiểu nổi).',
      commonMistakeVi: 'Nhầm lẫn giữa 听不懂 (năng lực/điều kiện không nghe hiểu nổi) với 没听懂 (vừa rồi chưa kịp nghe hiểu lần đó).',
      processabilityStage: 3,
      productionPromptVi: 'Tự viết 1 câu nói việc bạn nghe hiểu hay không nghe hiểu nổi bằng 「听得懂 / 听不懂」 hoặc 「比得上」.',
      grammarMustMatchRe: '[听看找买做吃说比饿][得不][懂见完到上着]',
      examples: [
        {
          hanzi: '老师，我每天都在复习，但是这个问题我听不懂。',
          pinyin: 'lǎo shī, wǒ měi tiān dōu zài fù xí, dàn shì zhè ge wèn tí wǒ tīng bù dǒng.',
          vi: 'Thưa cô, ngày nào em cũng ôn bài, nhưng câu hỏi này em nghe không hiểu ạ.',
          audio: 'audio/male-ee1989cede2b.mp3',
        },
        {
          hanzi: '有点儿紧张，也担心听不懂别人说话。',
          pinyin: 'yǒu diǎnr jǐn zhāng, yě dān xīn tīng bù dǒng bié ren shuō huà.',
          vi: 'Hơi hồi hộp một chút, cũng lo nghe không hiểu mọi người nói.',
          audio: 'audio/male-c3cabbe44a60.mp3',
        },
      ],
    },
    't21-doc': {
      grammarId: 'zh-directional-comp',
      title: 'Bổ ngữ xu hướng 「进 / 出 / 上 / 下 / 回 + 来 / 去」',
      formula: 'Động từ di chuyển + 来 (hướng về người nói) / 去 (đi xa người nói)',
      explainVi: 'Ghép 来 hoặc 去 sau động từ di chuyển để chỉ rõ hướng: hướng về phía người nói dùng 来 (进来 mời vào, 回来 quay về đây), đi xa người nói dùng 去 (出去 đi ra kia). Còn dùng với 停下来 (dừng lại).',
      vsVietnameseVi: 'Tiếng Việt nói "vào đây", "đi ra kia", tương ứng rất rõ với 进来 và 出去; riêng vị trí địa điểm trong tiếng Trung phải chen vào trước 来/去.',
      commonMistakeVi: 'Đặt địa điểm ra sau 来/去: sai "走进来教室" → đúng "走进教室来" (hoặc dừng câu gọn "我可以进来吗？").',
      processabilityStage: 3,
      productionPromptVi: 'Tự đặt 1 câu chỉ hướng di chuyển dùng 「进来 / 回来 / 停下来」.',
      grammarMustMatchRe: '(进来|回来|下来|出去|回去|上去)',
      examples: [
        {
          hanzi: '我可以进来吗？',
          pinyin: 'wǒ kě yǐ jìn lái ma?',
          vi: 'Em có thể vào trong được không ạ?',
          audio: 'audio/teacher-0e56422940a3.mp3',
        },
        {
          hanzi: '走了一个小时后，我们停下来休息。',
          pinyin: 'zǒu le yī ge xiǎo shí hòu, wǒ men tíng xià lai xiū xi.',
          vi: 'Sau khi đi bộ một tiếng, chúng tôi dừng lại nghỉ ngơi.',
          audio: 'audio/teacher-2515d81c74e1.mp3',
        },
      ],
    },
    't22-doc': {
      grammarId: 'zh-reduplication',
      title: 'Trùng điệp động từ 「VV / V一V」 & Tính từ 「AABB」',
      formula: 'Động từ: 看看 · 试试看 (làm nhẹ/thử chút)  |  Tính từ: 高高兴兴 · 干干净净 (rất, thật)',
      explainVi: 'Lặp đôi động từ (看看 xem chút, 试试 thử xem) làm giọng nói nhẹ nhàng, lịch sự và thoải mái hơn. Khi lặp đôi tính từ 2 chữ thành AABB (như 高高兴兴), nghĩa lại nhấn mạnh mức độ cao hơn.',
      vsVietnameseVi: 'Giống cách người Việt nói "xem thử chút", "nghe qua chút" cho mềm câu; riêng tính từ AABB đã mang sẵn mức độ cao nên không cần thêm 很 phía trước.',
      commonMistakeVi: 'Thêm thừa 很 trước tính từ trùng điệp AABB: sai "很高高兴兴" → đúng "高高兴兴地去玩儿"; còn 看看 chữ sau đọc nhẹ.',
      processabilityStage: 3,
      productionPromptVi: 'Tự viết 1 câu nhờ xem thử hoặc rủ thử làm việc gì bằng động từ trùng điệp 「看看 / 试试看」.',
      grammarMustMatchRe: '(看看|试试|想想|说说|听听|聊聊|走走|高高兴兴|干干净净)',
      examples: [
        {
          hanzi: '请问，可以看看菜单吗？',
          pinyin: 'qǐng wèn, kě yǐ kàn kan cài dān ma?',
          vi: 'Xin hỏi, mình xem qua thực đơn một chút được không?',
          audio: 'audio/teacher-dd7f1a89ca82.mp3',
        },
        {
          hanzi: '我们试试看！',
          pinyin: 'wǒ men shì shì kàn!',
          vi: 'Chúng ta hãy thử xem nào!',
          audio: 'audio/teacher-4efa496bfa61.mp3',
        },
      ],
    },
  },
  4: {
    't26-doc': {
      grammarId: 'zh-rhetorical-question',
      title: 'Câu phản vấn 「不是…吗？」 & 「难道…吗？」',
      formula: 'Chủ ngữ + 不是 + Điều hiển nhiên + 吗？  |  难道 + … + 吗？',
      explainVi: 'Câu phản vấn mượn hình thức câu hỏi nhưng không nhằm hỏi thông tin mà để nhấn mạnh điều đã rõ ràng hoặc kéo người nghe đồng tình. Dạng phủ định "不是…吗？" luôn mang sắc thái khẳng định mạnh.',
      vsVietnameseVi: 'Rất gần tiếng Việt "chẳng phải là… sao?" hoặc "lẽ nào… sao?". Dùng trong hội thoại giúp câu tự nhiên và giàu cảm xúc hơn.',
      commonMistakeVi: 'Quên rằng câu phủ định trong phản vấn mang nghĩa khẳng định mạnh: "你不是知道吗？" nghĩa là "Chẳng phải bạn đã biết rồi sao!", không phải hỏi thật.',
      processabilityStage: 3,
      productionPromptVi: 'Tự đặt 1 câu xác nhận/phản vấn dùng mẫu 「…，不是吗？」 hoặc 「难道…吗？」.',
      grammarMustMatchRe: '(不是.+吗|难道.+吗|不是吗)',
      examples: [
        {
          hanzi: '树上有些苹果，不是吗？',
          pinyin: 'shù shàng yǒu xiē píng guǒ, bù shì ma?',
          vi: 'Trên cây có mấy quả táo, chẳng phải vậy sao?',
          audio: 'audio/teacher-f0fddd691b2d.mp3',
        },
        {
          hanzi: '玉宝的观点很有道理！不过时间够准备吗？',
          pinyin: 'Yù bǎo de guān diǎn hěn yǒu dào lǐ! bù guò shí jiān gòu zhǔn bèi ma?',
          vi: 'Quan điểm của Yubao rất có lý! Nhưng liệu thời gian có đủ chuẩn bị không?',
          audio: 'audio/male-612b08278194.mp3',
        },
      ],
    },
    't27-doc': {
      grammarId: 'zh-bei-passive',
      title: 'Câu bị động 「被 / 叫 / 让」: Nhấn mạnh điều đã xảy ra với đối tượng',
      formula: 'Đối tượng chịu tác động + 被 (+ Tác nhân) + Động từ + Thành phần sau (了 / 完 / 走…)',
      explainVi: 'Dùng 被 (bèi) khi muốn nhấn mạnh vật hoặc người bị tác động (như đồng hồ bị trộm mất, nhà bị lấy đồ). Với 被 có thể lược người gây ra, còn trong khẩu ngữ dùng 叫/让 thì bắt buộc nêu rõ người gây ra.',
      vsVietnameseVi: 'Gần với câu "bị/được" của tiếng Việt, nhưng tiếng Trung thường dùng 被 cho sự việc ngoài ý muốn và luôn cần thành phần kết quả/trạng thái sau động từ.',
      commonMistakeVi: 'Kết thúc bằng động từ trần 1 chữ sau 被 hoặc lược tác nhân sau 叫/让: sai "表被偷" → đúng "我的表被偷了".',
      processabilityStage: 3,
      productionPromptVi: 'Tự viết 1 câu bị động kể một sự cố nhỏ dùng mẫu 「Vật + 被 + Động từ + 了」.',
      grammarMustMatchRe: '被.+了',
      examples: [
        {
          hanzi: '我的表被偷了。',
          pinyin: 'wǒ de biǎo bèi tōu le.',
          vi: 'Đồng hồ của tôi bị trộm mất rồi.',
          audio: 'audio/teacher-373f9c617efb.mp3',
        },
        {
          hanzi: '我们走开的时候，房子被盗窃了。',
          pinyin: 'wǒ men zǒu kāi de shí hou, fáng zi bèi dào qiè le.',
          vi: 'Lúc cả nhà đi vắng, ngôi nhà đã bị trộm đột nhập.',
          audio: 'audio/teacher-8304d03004a6.mp3',
        },
      ],
    },
    't28-doc': {
      grammarId: 'zh-serial-pivotal',
      title: 'Câu liên động 「坐车去…」 & Câu kiêm ngữ 「让 / 请 + Ai + Làm gì」',
      formula: 'Liên động: S + V1 (phương tiện/trước) + V2 (mục đích/sau)  |  Kiêm ngữ: S + 请 / 让 + Ai + V2',
      explainVi: 'Câu liên động xếp hai hành động nối tiếp theo đúng thứ tự thời gian (ngồi xe trước rồi mới đến nơi: 坐出租车去). Câu kiêm ngữ dùng 请/让 nhờ hoặc khiến ai làm hành động tiếp theo (请听老师说).',
      vsVietnameseVi: 'Tiếng Việt hay nói "đi làm bằng tàu điện", nhưng tiếng Trung luôn đặt phương tiện trước đích đến theo trình tự thật ("坐出租车去").',
      commonMistakeVi: 'Đảo ngược thứ tự phương tiện và mục đích giống tiếng Việt: sai "去上班坐地铁" → đúng "坐地铁去上班" (hoặc "我们坐出租车去吧").',
      processabilityStage: 3,
      productionPromptVi: 'Tự đặt 1 câu liên động đi bằng phương tiện nào tới đâu, hoặc câu nhờ ai làm gì bằng 「坐…去 / 请… / 让…」.',
      grammarMustMatchRe: '(坐.+去|骑.+去|请.+[说坐帮听看]|让.+[帮说做看解决发生])',
      examples: [
        {
          hanzi: '我们坐出租车去吧。',
          pinyin: 'wǒ men zuò chū zū chē qù ba.',
          vi: 'Chúng mình bắt taxi đi nhé.',
          audio: 'audio/teacher-61e6c1a01c45.mp3',
        },
        {
          hanzi: '不要再让这种事发生了！',
          pinyin: 'bù yào zài ràng zhè zhǒng shì fā shēng le!',
          vi: 'Đừng để chuyện như thế này xảy ra thêm nữa nhé!',
          audio: 'audio/teacher-a7ad0f6100c4.mp3',
        },
      ],
    },
  },
};

let added = 0;
for (const [stStr, mapByLesson] of Object.entries(ZH_SPOTLIGHTS_BY_STAGE)) {
  const filePath = path.join(ROOT, `content/stage-${stStr}/lessons.json`);
  const arr = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  for (const [lessonId, spotlight] of Object.entries(mapByLesson)) {
    const lesson = arr.find((l) => l.id === lessonId);
    if (!lesson) throw new Error(`Lesson ${lessonId} not found in stage-${stStr}/lessons.json`);
    lesson.grammarSpotlight = spotlight;
    added += 1;
  }
  fs.writeFileSync(filePath, JSON.stringify(arr, null, 2) + '\n', 'utf8');
}
console.log(`[YL-152 ZH] Backfilled ${added}/12 core ZH grammar spotlights cleanly.`);
