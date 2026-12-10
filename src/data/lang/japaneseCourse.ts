import type { AgeBand } from '../../services/db';
import type { LangCourseBundle, LangUnit, LangVocabItem } from './langTypes';

type JRow = [
  text: string,
  reading: string,
  romaji: string,
  vi: string,
  exJa: string,
  exReading: string,
  exVi: string,
  hanViet?: string,
  noteVi?: string,
];

const JA_PRESCHOOL_SAFE_WORDS = new Set([
  'おはよう', 'おはようございます', 'こんにちは', 'こんばんは', 'おやすみなさい', 'ありがとう', 'ありがとうございます',
  'ごめんなさい', 'はい', 'いいえ', 'はじめまして', 'わたし', '名前', '元気', '先生', '家族', '友達',
  '水', 'みず', '牛乳', 'ごはん', 'パン', '魚', '肉', '野菜', '果物', 'りんご', 'バナナ', 'みかん', '卵', 'ケーキ', 'おいしい', '甘い',
  '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '赤', '青', '白', '黒', '黄色', '緑', 'ねこ', 'いぬ',
  '家', '部屋', '本', 'ペン', '鉛筆', 'いす', '机', 'かばん', '時計', '大きい', '小さい', '好き', '食べる', '飲む', '今日', 'あした', '誕生日',
]);

const JA_ADULT_COMMERCIAL_RE =
  /ラーメン|コーヒー|お茶|紅茶|ビール|お酒|店員|注文|会計|メニュー|コンビニ|いくら|円|値段|割引|レシート|カード|現金|切符|駅|地下鉄|電車|新幹線|ホテル|予約|会社|仕事|大学|面接|残業|敬語/;

function inferJaCourseAgeBand(unitId: number, text: string): AgeBand {
  if (unitId >= 12) return '12+';
  if (unitId >= 5) return '7-11';
  const norm = text.trim();
  if (JA_PRESCHOOL_SAFE_WORDS.has(norm)) return '4-6';
  if (JA_ADULT_COMMERCIAL_RE.test(norm)) return '12+';
  return '7-11';
}

function makeJaWords(unitId: number, rows: JRow[]): LangVocabItem[] {
  return rows.map(([text, reading, romaji, meaningVi, exJa, exReading, exVi, hanViet, noteVi], idx) => {
    const item: LangVocabItem = {
      id: `ja-u${unitId}-w${idx + 1}`,
      unitId,
      text,
      reading,
      phonetic: romaji,
      hanViet,
      meaningVi,
      noteVi,
      ageBand: inferJaCourseAgeBand(unitId, text),
      example: { target: exJa, reading: exReading, vi: exVi },
    };
    if (text === 'いらっしゃる') {
      item.examples = [
        { target: '社長は今会議室にいらっしゃいます。', reading: 'しゃちょうはいまかいぎしつにいらっしゃいます。', vi: 'Giám đốc hiện đang ở trong phòng họp ạ.' },
        { target: 'ようこそいらっしゃいました。', reading: 'ようこそいらっしゃいました。', vi: 'Nhiệt liệt chào mừng quý khách đã đến.' },
        { target: '明日東京へいらっしゃいますか。', reading: 'あしたとうきょうへいらっしゃいますか。', vi: 'Ngày mai anh/chị có đi Tokyo không ạ?' },
      ];
    }
    return item;
  });
}

const JAPANESE_UNITS: LangUnit[] = [
  // =========================================================================
  // STAGE 1 · JLPT N5 NHẬP MÔN (CHÀO HỎI · ẨM THỰC · MUA SẮM · GIA ĐÌNH)
  // =========================================================================
  {
    id: 1,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Chào hỏi & Tự giới thiệu',
    subtitle: 'Chào theo buổi, giới thiệu bản thân và làm quen với cấu trúc A は B です',
    grammar: {
      title: 'Cấu trúc nền tảng "A は B です" (A là B)',
      formula: 'Chủ ngữ + は (đọc "wa") + Danh từ + です (desu)',
      explainVi: 'Trợ từ は viết là "ha" nhưng khi đánh dấu chủ đề câu LUÔN đọc là "wa". Trợ động từ lịch sự です nằm ở CUỐI câu.',
      vsVietnameseVi: 'Tiếng Việt nói "Tôi là học sinh", tiếng Nhật đảo thành "Tôi (wa) học sinh (です)" — trợ động từ/động từ kết câu luôn đứng cuối!',
      commonMistakeVi: 'Nhầm đọc trợ từ は thành "ha" → đúng phải đọc là "wa" (watashi wa gakusei desu).',
      example: { target: 'わたしはベトナム人です。', reading: 'わたしはベトナムじんです。', phonetic: 'Watashi wa Betonamu-jin desu.', vi: 'Tôi là người Việt Nam.' },
    },
    patterns: [
      {
        id: 'ja-p1-1',
        frame: 'わたし ___ 学生です。',
        promptVi: 'Chọn trợ từ đánh dấu chủ đề câu (đọc là "wa"):',
        choices: [
          { text: 'は', sub: 'wa', vi: 'trợ từ chủ đề' },
          { text: 'を', sub: 'o', vi: 'trợ từ tân ngữ' },
          { text: 'へ', sub: 'e', vi: 'hướng tới' },
        ],
        answer: 'は',
        exampleTarget: 'わたしは学生です。',
        exampleReading: 'わたしはがくせいです。',
        exampleVi: 'Tôi là học sinh/sinh viên.',
      },
    ],
    words: makeJaWords(1, [
      ['こんにちは', 'こんにちは', 'konnichiwa', 'xin chào (ban ngày)', 'こんにちは、お元気ですか。', 'こんにちは、おげんきですか。', 'Xin chào, bạn có khỏe không?'],
      ['おはようございます', 'おはようございます', 'ohayou gozaimasu', 'chào buổi sáng (lịch sự)', '先生、おはようございます。', 'せんせい、おはようございます。', 'Em chào buổi sáng thầy/cô ạ.'],
      ['こんばんは', 'こんばんは', 'konbanwa', 'chào buổi tối', 'こんばんは、いい天気ですね。', 'こんばんは、いいてんきですね。', 'Chào buổi tối, thời tiết đẹp quá nhỉ.'],
      ['はじめまして', 'はじめまして', 'hajimemashite', 'rất hân hạnh lần đầu gặp', 'はじめまして、わたしはミンです。', 'はじめまして、わたしはミンです。', 'Lần đầu gặp mặt, mình là Minh.'],
      ['ありがとう', 'ありがとう', 'arigatou', 'cảm ơn', 'ありがとうございます。', 'ありがとうございます。', 'Xin cảm ơn rất nhiều ạ.'],
      ['すみません', 'すみません', 'sumimasen', 'xin lỗi / làm phiền', 'すみません、駅はどこですか。', 'すみません、えきはどこですか。', 'Xin lỗi, nhà ga ở đâu ạ?'],
      ['さようなら', 'さようなら', 'sayounara', 'tạm biệt', 'さようなら、また明日。', 'さようなら、またあした。', 'Tạm biệt, hẹn gặp lại ngày mai.'],
      ['わたし', 'わたし', 'watashi', 'tôi / mình', 'わたしは日本が好きです。', 'わたしはにほんがすきです。', 'Tôi thích Nhật Bản.'],
      ['学生', 'がくせい', 'gakusei', 'học sinh / sinh viên', 'わたしは大学生です。', 'わたしはだいがくせいです。', 'Tôi là sinh viên đại học.', 'Học Sinh'],
      ['先生', 'せんせい', 'sensei', 'thầy cô giáo', 'さくら先生はやさしいです。', 'さくらせんせいはやさしいです。', 'Cô Sakura rất hiền.', 'Tiên Sinh'],
      ['日本', 'にほん', 'nihon', 'Nhật Bản', '日本へ旅行したいです。', 'にほんへりょこうしたいです。', 'Tôi muốn đi du lịch Nhật Bản.', 'Nhật Bản'],
      ['日本語', 'にほんご', 'nihongo', 'tiếng Nhật', '日本語は楽しいです。', 'にほんごはたのしいです。', 'Tiếng Nhật rất thú vị.', 'Nhật Bản Ngữ'],
      ['名前', 'なまえ', 'namae', 'tên', 'お名前は何ですか。', 'おなまえはなんですか。', 'Tên của bạn là gì vậy ạ?', 'Danh Tiền'],
      ['元気', 'げんき', 'genki', 'khỏe mạnh / tràn đầy năng lượng', 'はい、元気です。', 'はい、げんきです。', 'Vâng, tôi khỏe ạ.', 'Nguyên Khí'],
      ['よろしく', 'よろしく', 'yoroshiku', 'nhờ bạn giúp đỡ / vui được làm quen', 'よろしくお願いします。', 'よろしくおねがいします。', 'Rất mong nhận được sự giúp đỡ ạ.'],
    ]),
    story: {
      unitId: 1,
      title: 'Buổi gặp đầu tiên tại lớp học Nhật ngữ',
      subtitleVi: 'Luyện chào hỏi tự nhiên và làm quen trợ từ は · か',
      lines: [
        { speaker: 'Sakura', target: 'おはようございます！はじめまして、さくらです。', reading: 'おはようございます！はじめまして、さくらです。', vi: 'Chào buổi sáng! Rất vui lần đầu gặp, cô là Sakura.' },
        { speaker: 'Minh', target: 'はじめまして、ミンです。ベトナム人です。', reading: 'はじめまして、ミンです。ベトナムじんです。', vi: 'Lần đầu gặp mặt, em là Minh. Em là người Việt Nam.' },
        { speaker: 'Sakura', target: 'ミンさんは学生ですか。', reading: 'ミンさんはがくせいですか。', vi: 'Minh là sinh viên phải không?' },
        { speaker: 'Minh', target: 'はい、学生です。よろしくお願いします！', reading: 'はい、がくせいです。よろしくおねがいします！', vi: 'Vâng, em là sinh viên ạ. Rất mong được cô chỉ bảo!' },
      ],
      questions: [
        {
          id: 'ja-s1-q1',
          q: 'Trong câu "ミンさんは学生ですか", chữ か ở cuối câu có tác dụng gì?',
          options: ['Biến câu thành câu hỏi (?)', 'Biến câu thành phủ định', 'Chỉ thời gian quá khứ'],
          answer: 0,
          explainVi: 'Thêm か ở cuối câu です sẽ biến ngay thành câu hỏi lịch sự (như chữ "không/phải không?").',
        },
      ],
    },
    radio: {
      unitId: 1,
      title: 'Radio Tập 1 · Tự giới thiệu ở lớp học Tokyo',
      subtitleVi: 'Nghe mẫu giới thiệu chuẩn giọng Tokyo và nhập vai đáp lại',
      tracks: [
        { speaker: 'Kenji', target: 'こんにちは、けんじです。', reading: 'こんにちは、けんじです。', vi: 'Xin chào, mình là Kenji.' },
        { speaker: 'Lan', target: 'はじめまして、ランです。日本語を勉強しています。', reading: 'はじめまして、ランです。にほんごをべんきょうしています。', vi: 'Rất hân hạnh, mình là Lan. Mình đang học tiếng Nhật.' },
        { speaker: 'Kenji', target: 'よろしくお願いします！', reading: 'よろしくおねがいします！', vi: 'Rất mong được làm quen nhé!' },
      ],
      roleplay: [
        {
          npcTarget: 'はじめまして、さくらです。お名前は何ですか。',
          npcReading: 'はじめまして、さくらです。おなまえはなんですか。',
          npcVi: 'Rất vui lần đầu gặp, cô là Sakura. Bạn tên là gì?',
          promptVi: 'Hãy giới thiệu tên mình là An và nói mong được giúp đỡ:',
          options: [
            { target: 'はじめまして、アンです。よろしくお願いします。', reading: 'はじめまして、アンです。よろしくおねがいします。', vi: 'Rất vui lần đầu gặp, em là An. Mong được giúp đỡ ạ.', correct: true },
            { target: 'さようなら、また明日。', reading: 'さようなら、またあした。', vi: 'Tạm biệt, hẹn ngày mai.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 2,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Ẩm thực, Ramen & Gọi món',
    subtitle: 'Gọi món với "〜をください", khen ngon và nói "Itadakimasu"',
    grammar: {
      title: 'Gọi món chuẩn Nhật: "Danh từ + をください" & Trợ từ を',
      formula: '[Món muốn gọi] + をください (o kudasai) · [Tân ngữ] + を + Động từ',
      explainVi: 'Trợ từ を (đọc là "o") đứng ngay sau đối tượng bị tác động (ví dụ: ラーメンを食べます = ăn mì ramen).',
      vsVietnameseVi: 'Ngược hoàn toàn trật tự tiếng Việt: "ăn cơm" → "cơm (o) ăn" (ごはんを食べます)!',
      commonMistakeVi: 'Đặt động từ trước tân ngữ theo thói quen tiếng Việt → luôn đưa động từ xuống CUỐI câu.',
      example: { target: 'ラーメンとお茶をください。', reading: 'らーめんとおちゃをください。', phonetic: 'Rāmen to ocha o kudasai.', vi: 'Cho tôi một bát ramen và một ly trà ạ.' },
    },
    patterns: [
      {
        id: 'ja-p2-1',
        frame: 'みず ___ 飲みます。',
        promptVi: 'Chọn trợ từ tân ngữ đứng giữa "nước" (みず) và động từ "uống" (飲みます):',
        choices: [
          { text: 'を', sub: 'o', vi: 'trợ từ tân ngữ trực tiếp' },
          { text: 'か', sub: 'ka', vi: 'trợ từ nghi vấn' },
          { text: 'の', sub: 'no', vi: 'sở hữu (của)' },
        ],
        answer: 'を',
        exampleTarget: 'みずを飲みます。',
        exampleReading: 'みずをのみます。',
        exampleVi: 'Tôi uống nước.',
      },
    ],
    words: makeJaWords(2, [
      ['ラーメン', 'らーめん', 'rāmen', 'mì Ramen', 'このラーメンはおいしいです。', 'このらーめんはおいしいです。', 'Bát ramen này ngon quá.'],
      ['すし', 'すし', 'sushi', 'sushi', 'すしが大好きです。', 'すしがだいすきです。', 'Tôi cực kỳ thích sushi.'],
      ['ごはん', 'ごはん', 'gohan', 'cơm / bữa ăn', '朝ごはんを食べます。', 'あさごはんをたべます。', 'Tôi ăn bữa sáng.'],
      ['お茶', 'おちゃ', 'ocha', 'trà xanh', 'あついお茶をください。', 'あついおちゃをください。', 'Cho tôi trà nóng nhé.', 'Trà'],
      ['水', 'みず', 'mizu', 'nước lọc', 'お水をください。', 'おみずをください。', 'Cho tôi xin nước lọc ạ.', 'Thủy'],
      ['コーヒー', 'こーひー', 'kōhī', 'cà phê', '毎朝コーヒーを飲みます。', 'まいあさこーひーをのみます。', 'Mỗi sáng tôi uống cà phê.'],
      ['パン', 'ぱん', 'pan', 'bánh mì', 'パンとミルクを買います。', 'ぱんとみるくをかいます。', 'Tôi mua bánh mì và sữa.'],
      ['食べる', 'たべる', 'taberu', 'ăn', 'いっしょに食べましょう。', 'いっしょにたべましょう。', 'Chúng ta cùng ăn nhé.', 'Thực'],
      ['飲む', 'のむ', 'nomu', 'uống', '冷たいお茶を飲みます。', 'つめたいおちゃをのみます。', 'Tôi uống trà lạnh.', 'Ẩm'],
      ['おいしい', 'おいしい', 'oishii', 'ngon miệng', 'とてもおいしいですね！', 'とてもおいしいですね！', 'Ngon quá đi mất!'],
      ['ください', 'ください', 'kudasai', 'cho tôi / vui lòng', 'メニューをください。', 'めにゅーをください。', 'Cho tôi xem thực đơn ạ.'],
      ['いただきます', 'いただきます', 'itadakimasu', 'xin phép dùng bữa', 'わあ、おいしそう！いただきます。', 'わあ、おいしそう！いただきます。', 'Oa, trông ngon quá! Xin phép ăn ạ.'],
    ]),
    story: {
      unitId: 2,
      title: 'Bữa tối ở quán Ramen Kyoto',
      subtitleVi: 'Thực hành gọi món bằng をください và giao tiếp bàn ăn Nhật',
      lines: [
        { speaker: 'Tenin', target: 'いらっしゃいませ！何にしますか。', reading: 'いらっしゃいませ！なににしますか。', vi: 'Xin kính chào quý khách! Quý khách dùng món gì ạ?' },
        { speaker: 'Huy', target: 'ラーメンと冷たいお茶をください。', reading: 'らーめんとつめたいおちゃをください。', vi: 'Cho tôi một ramen và trà lạnh ạ.' },
        { speaker: 'Tenin', target: 'はい、どうぞ！', reading: 'はい、どうぞ！', vi: 'Vâng, mời quý khách dùng!' },
        { speaker: 'Huy', target: 'いただきます！うわあ、とてもおいしいです！', reading: 'いただきます！うわあ、とてもおいしいです！', vi: 'Xin phép dùng bữa! Oa, ngon tuyệt vời!' },
      ],
      questions: [
        {
          id: 'ja-s2-q1',
          q: 'Trước khi bắt đầu ăn, người Nhật luôn nói câu gì?',
          options: ['さようなら', 'いただきます', 'すみません'],
          answer: 1,
          explainVi: '"いただきます" thể hiện lòng biết ơn trước khi dùng bữa.',
        },
      ],
    },
    radio: {
      unitId: 2,
      title: 'Radio Tập 2 · Gọi trà và bánh ở quán trà Nhật',
      subtitleVi: 'Luyện nghe cách gọi trà xanh nóng, bánh mì và nói cảm ơn bằng 〜をください',
      tracks: [
        { speaker: 'Staff', target: 'いらっしゃいませ！ご注文は？', reading: 'いらっしゃいませ！ごちゅうもんは？', vi: 'Xin chào quý khách! Quý khách gọi gì ạ?' },
        { speaker: 'Guest', target: 'あついお茶とパンをください。', reading: 'あついおちゃとぱんをください。', vi: 'Cho tôi trà nóng và bánh mì nhé.' },
        { speaker: 'Staff', target: 'はい、どうぞ！', reading: 'はい、どうぞ！', vi: 'Vâng, mời quý khách dùng!' },
        { speaker: 'Guest', target: 'ありがとうございます。', reading: 'ありがとうございます。', vi: 'Xin cảm ơn ạ.' },
      ],
      roleplay: [
        {
          npcTarget: 'いらっしゃいませ！飲み物は何にしますか。',
          npcReading: 'いらっしゃいませ！のみものはなににしますか。',
          npcVi: 'Kính chào! Quý khách dùng đồ uống gì ạ?',
          promptVi: 'Gọi một ly trà xanh nóng thật lịch sự:',
          options: [
            { target: 'あついお茶をください。', reading: 'あついおちゃをください。', vi: 'Cho tôi một ly trà nóng ạ.', correct: true },
            { target: 'お会計をお願いします。', reading: 'おかいけいをおねがいします。', vi: 'Cho tôi thanh toán hóa đơn ạ.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 3,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Số đếm, Giờ giấc & Cửa hàng tiện lợi',
    subtitle: 'Hỏi giá "いくらですか", xem giờ và mua đồ tại Konbini Nhật Bản',
    grammar: {
      title: 'Chỉ định これ / それ / あれ & Hỏi giá "いくらですか"',
      formula: 'これ (cái này) · それ (cái đó) · あれ (cái kia) + はいくらですか。',
      explainVi: 'Bộ ba こそあど (ko-so-a-do) phân khoảng cách: gần người nói (これ), gần người nghe (それ), xa cả hai (あれ).',
      vsVietnameseVi: 'Rất tương đồng tiếng Việt: cái này / cái đó / cái kia.',
      commonMistakeVi: 'Trước danh từ phải đổi sang この / その / あの (ví dụ この本, KHÔNG nói これ本!).',
      example: { target: 'このおにぎりはいくらですか。', reading: 'このおにぎりはいくらですか。', phonetic: 'Kono onigiri wa ikura desu ka.', vi: 'Cơm nắm này bao nhiêu tiền vậy ạ?' },
    },
    patterns: [
      {
        id: 'ja-p3-1',
        frame: '___ 本は高いです。',
        promptVi: 'Chọn từ chỉ định đúng đứng TRƯỚC danh từ "本" (quyển sách này):',
        choices: [
          { text: 'この', sub: 'kono', vi: 'này (+ danh từ)' },
          { text: 'これ', sub: 'kore', vi: 'cái này (đứng một mình)' },
          { text: 'どこ', sub: 'doko', vi: 'ở đâu' },
        ],
        answer: 'この',
        exampleTarget: 'この本は高いです。',
        exampleReading: 'このほんはたかいです。',
        exampleVi: 'Quyển sách này đắt.',
      },
    ],
    words: makeJaWords(3, [
      ['いくら', 'いくら', 'ikura', 'bao nhiêu tiền', 'これはいくらですか。', 'これはいくらですか。', 'Cái này bao nhiêu tiền?'],
      ['円', 'えん', 'en', 'yên Nhật', '三百円です。', 'さんびゃくえんです。', 'Giá 300 yên ạ.', 'Viên'],
      ['安い', 'やすい', 'yasui', 'rẻ', 'この店は安いです。', 'このみせはやすいです。', 'Cửa hàng này rẻ lắm.', 'An'],
      ['高い', 'たかい', 'takai', 'đắt / cao', '少し高いですね。', 'すこしたかいですね。', 'Hơi đắt một chút nhỉ.', 'Cao'],
      ['買う', 'かう', 'kau', 'mua', 'コンビニでお茶を買います。', 'こんびにでおちゃをかいます。', 'Tôi mua trà ở cửa hàng tiện lợi.', 'Mãi'],
      ['今', 'いま', 'ima', 'bây giờ', '今何時ですか。', 'いまなんじですか。', 'Bây giờ là mấy giờ?', 'Kim'],
      ['時間', 'じかん', 'jikan', 'thời gian / tiếng đồng hồ', '時間がありません。', 'じかんがありません。', 'Tôi không có thời gian.', 'Thời Gian'],
      ['今日', 'きょう', 'kyou', 'hôm nay', '今日は金曜日です。', 'きょうはきんようびです。', 'Hôm nay là thứ Sáu.', 'Kim Nhật'],
      ['明日', 'あした', 'ashita', 'ngày mai', '明日会いましょう。', 'あしたあいましょう。', 'Ngày mai gặp nhau nhé.', 'Minh Nhật'],
      ['コンビニ', 'こんびに', 'konbini', 'cửa hàng tiện lợi', 'コンビニは二十四時間です。', 'こんびにはにじゅうよじかんです。', 'Konbini mở cửa 24 giờ.'],
      ['本', 'ほん', 'hon', 'quyển sách', '日本語の本を買いました。', 'にほんごのほんをかいました。', 'Tôi đã mua sách tiếng Nhật.', 'Bản'],
      ['お金', 'おかね', 'okane', 'tiền', 'カードでお金を払います。', 'かーどでおかねをはらいます。', 'Tôi trả tiền bằng thẻ.', 'Kim'],
    ]),
    story: {
      unitId: 3,
      title: 'Mua đồ ăn sáng tại Konbini',
      subtitleVi: 'Hỏi giá tiền và thanh toán nhanh gọn ở cửa hàng tiện lợi Nhật',
      lines: [
        { speaker: 'Lan', target: 'すみません、このパンはいくらですか。', reading: 'すみません、このぱんはいくらですか。', vi: 'Xin lỗi, bánh mì này bao nhiêu tiền ạ?' },
        { speaker: 'Staff', target: '二百円です。安いですよ！', reading: 'にひゃくえんです。やすいですよ！', vi: '200 yên ạ. Rẻ lắm đấy!' },
        { speaker: 'Lan', target: 'じゃあ、パンとお茶を買います。', reading: 'じゃあ、ぱんとおちゃをかいます。', vi: 'Vậy tôi mua bánh mì và trà nhé.' },
      ],
      questions: [
        {
          id: 'ja-s3-q1',
          q: 'Chiếc bánh mì có giá bao nhiêu?',
          options: ['200 yên', '500 yên', '1.000 yên'],
          answer: 0,
          explainVi: '"二百円です" (nihyaku-en = 200 yên).',
        },
      ],
    },
    radio: {
      unitId: 3,
      title: 'Radio Tập 3 · Hỏi giờ hẹn gặp',
      subtitleVi: 'Luyện nghe cách nói giờ và ngày',
      tracks: [
        { speaker: 'A', target: '今、何時ですか。', reading: 'いま、なんじですか。', vi: 'Bây giờ mấy giờ rồi?' },
        { speaker: 'B', target: '三時半です。四時に駅で会いましょう。', reading: 'さんじはんです。よじにえきであいましょう。', vi: '3 giờ rưỡi rồi. 4 giờ gặp nhau ở nhà ga nhé.' },
      ],
      roleplay: [
        {
          npcTarget: 'いらっしゃいませ！何かお探しですか。',
          npcReading: 'いらっしゃいませ！なにかおさがしですか。',
          npcVi: 'Xin chào! Bạn đang tìm gì vậy?',
          promptVi: 'Hỏi giá quyển sách này:',
          options: [
            { target: 'すみません、この本はいくらですか。', reading: 'すみません、このほんはいくらですか。', vi: 'Xin lỗi, quyển sách này bao nhiêu tiền ạ?', correct: true },
            { target: 'すみません、レジはどこですか。', reading: 'すみません、れじはどこですか。', vi: 'Xin lỗi, quầy thanh toán ở đâu ạ?', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 4,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Gia đình, Bạn bè & Sở thích',
    subtitle: 'Trợ từ sở hữu の và nói điều mình yêu thích với "〜が好きです"',
    grammar: {
      title: 'Trợ từ sở hữu "の" & Nói sở thích "〜が好きです"',
      formula: 'A の B (B của A) · わたしは [Danh từ] が好きです (Tôi thích ...)',
      explainVi: 'Khác với động từ ăn/uống dùng を, tính từ thích 好き (suki) đi với trợ từ が!',
      vsVietnameseVi: 'Ngược tiếng Việt với の: "Bạn của tôi" → "わたしの友だち" (Tôi の Bạn).',
      commonMistakeVi: 'Sai "音楽を好きです" → Đúng "音楽が好きです" (dùng が với 好き!).',
      example: { target: 'わたしの友だちは音楽が好きです。', reading: 'わたしのともだちはおんがくがすきです。', phonetic: 'Watashi no tomodachi wa ongaku ga suki desu.', vi: 'Bạn của tôi thích âm nhạc.' },
    },
    patterns: [
      {
        id: 'ja-p4-1',
        frame: 'わたしはアニメ ___ 好きです。',
        promptVi: 'Chọn trợ từ chuẩn đi trước 好きです (thích):',
        choices: [
          { text: 'が', sub: 'ga', vi: 'đi với 好き (thích)' },
          { text: 'を', sub: 'o', vi: 'tân ngữ hành động' },
          { text: 'へ', sub: 'e', vi: 'hướng đi' },
        ],
        answer: 'が',
        exampleTarget: 'わたしはアニメが好きです。',
        exampleReading: 'わたしはあにめがすきです。',
        exampleVi: 'Tôi thích phim hoạt hình Anime.',
      },
    ],
    words: makeJaWords(4, [
      ['家族', 'かぞく', 'kazoku', 'gia đình', '家族は四人です。', 'かぞくはよにんです。', 'Gia đình tôi có 4 người.', 'Gia Tộc'],
      ['母', 'はは', 'haha', 'mẹ (của mình)', '母は料理が上手です。', 'はははりょうりがじょうずです。', 'Mẹ tôi nấu ăn rất giỏi.', 'Mẫu'],
      ['父', 'ちち', 'chichi', 'bố (của mình)', '父は会社員です。', 'ちちはかいしゃいんです。', 'Bố tôi là nhân viên công ty.', 'Phụ'],
      ['友だち', 'ともだち', 'tomodachi', 'bạn bè', '友だちと映画を見ます。', 'ともだちとえいがをみます。', 'Tôi xem phim cùng bạn bè.', 'Hữu'],
      ['好き', 'すき', 'suki', 'thích', '日本の文化が好きです。', 'にほんのぶんかがすきです。', 'Tôi thích văn hóa Nhật Bản.', 'Hảo'],
      ['音楽', 'おんがく', 'ongaku', 'âm nhạc', '毎日音楽を聞きます。', 'まいにちおんがくをききます。', 'Mỗi ngày tôi đều nghe nhạc.', 'Âm Nhạc'],
      ['映画', 'えいが', 'eiga', 'phim điện ảnh', '週末に映画を見ます。', 'しゅうまつにえいがをみます。', 'Cuối tuần tôi đi xem phim.', 'Ánh Họa'],
      ['写真', 'しゃしん', 'shashin', 'bức ảnh', '桜の写真を撮ります。', 'さくらのしゃしんをとります。', 'Tôi chụp ảnh hoa anh đào.', 'Tả Chân'],
      ['ねこ', 'ねこ', 'neko', 'con mèo', 'かわいいねこがいます。', 'かわいいねこがいます。', 'Có một chú mèo dễ thương.'],
      ['いぬ', 'いぬ', 'inu', 'con chó', 'いぬと公園を散歩します。', 'いぬとこうえんをさんぽします。', 'Tôi dắt chó đi dạo công viên.'],
    ]),
    story: {
      unitId: 4,
      title: 'Kể về gia đình & chú mèo nhỏ',
      subtitleVi: 'Luyện dùng の và が好きです trong hội thoại đời thường',
      lines: [
        { speaker: 'Kenji', target: 'ミンさんの趣味は何ですか。', reading: 'ミンさんのしゅみはなんですか。', vi: 'Sở thích của Minh là gì vậy?' },
        { speaker: 'Minh', target: 'わたしは写真と音楽が好きです。', reading: 'わたしはしゃしんとおんがくがすきです。', vi: 'Mình thích chụp ảnh và âm nhạc.' },
        { speaker: 'Kenji', target: 'いいですね！わたしの家族もねこが大好きです。', reading: 'いいですね！わたしのかぞくもねこがだいすきです。', vi: 'Hay quá! Gia đình mình cũng cực kỳ thích mèo.' },
      ],
      questions: [
        {
          id: 'ja-s4-q1',
          q: 'Minh thích những gì?',
          options: ['Bơi lội', 'Chụp ảnh và âm nhạc', 'Nấu mì'],
          answer: 1,
          explainVi: '"わたしは写真と音楽が好きです" (ảnh và âm nhạc).',
        },
      ],
    },
    radio: {
      unitId: 4,
      title: 'Radio Tập 4 · Trò chuyện về sở thích cuối tuần',
      subtitleVi: 'Luyện tai nhận diện trợ từ が và の',
      tracks: [
        { speaker: 'Yuki', target: '週末はいつも何をしますか。', reading: 'しゅうまつはいつもなにをしますか。', vi: 'Cuối tuần bạn thường làm gì?' },
        { speaker: 'An', target: '友だちと映画を見たり、写真を撮ったりします。', reading: 'ともだちとえいがをみたり、しゃしんをとったりします。', vi: 'Mình xem phim cùng bạn và chụp ảnh.' },
      ],
      roleplay: [
        {
          npcTarget: 'どんな音楽が好きですか。',
          npcReading: 'どんなおんがくがすきですか。',
          npcVi: 'Bạn thích thể loại âm nhạc nào?',
          promptVi: 'Nói bạn thích nhạc Nhật:',
          options: [
            { target: '日本の音楽が大好きです！', reading: 'にほんのおんがくがだいすきです！', vi: 'Mình rất thích nhạc Nhật!', correct: true },
            { target: '三百円です。', reading: 'さんびゃくえんです。', vi: '300 yên ạ.', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 2 · JLPT N5 GIAO TIẾP (TÀU ĐIỆN · ĐỘNG TỪ ます · BỐN MÙA · TÍNH TỪ)
  // =========================================================================
  {
    id: 5,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Tàu điện, Đường phố & Du lịch Nhật',
    subtitle: 'Đi Shinkansen, hỏi nhà ga và phân biệt trợ từ へ / に / で',
    grammar: {
      title: 'Trợ từ di chuyển "へ / に" & Phương tiện "で"',
      formula: '[Phương tiện] で + [Đích đến] へ + 行きます / 来ます / 帰ります',
      explainVi: 'Dùng で sau phương tiện đi lại (電車で = bằng tàu điện) và へ (đọc "e") hoặc に trước động từ di chuyển.',
      vsVietnameseVi: 'Ngược thứ tự Việt: "Đi Kyoto bằng tàu điện" → "Tàu điện (で) Kyoto (へ) đi".',
      commonMistakeVi: 'Dùng nhầm に cho phương tiện → phương tiện LUÔN dùng で (電車で行きます).',
      example: { target: '新幹線で京都へ行きます。', reading: 'しんかんせんできょうとへいきます。', phonetic: 'Shinkansen de Kyouto e ikimasu.', vi: 'Tôi đi Kyoto bằng tàu siêu tốc Shinkansen.' },
    },
    patterns: [
      {
        id: 'ja-p5-1',
        frame: '電車 ___ 学校へ行きます。',
        promptVi: 'Chọn trợ từ chỉ phương tiện di chuyển ("bằng tàu điện"):',
        choices: [
          { text: 'で', sub: 'de', vi: 'bằng (phương tiện)' },
          { text: 'を', sub: 'o', vi: 'tân ngữ' },
          { text: 'か', sub: 'ka', vi: 'câu hỏi' },
        ],
        answer: 'で',
        exampleTarget: '電車で学校へ行きます。',
        exampleReading: 'でんしゃでがっこうへいきます。',
        exampleVi: 'Tôi đi đến trường bằng tàu điện.',
      },
    ],
    words: makeJaWords(5, [
      ['駅', 'えき', 'eki', 'nhà ga', '東京駅はとても広いです。', 'とうきょうえきはとてもひろいです。', 'Ga Tokyo rất rộng lớn.', 'Dịch'],
      ['電車', 'でんしゃ', 'densha', 'tàu điện', '電車で学校へ行きます。', 'でんしゃでがっこうへいきます。', 'Tôi đi học bằng tàu điện.', 'Điện Xa'],
      ['新幹線', 'しんかんせん', 'shinkansen', 'tàu cao tốc Shinkansen', '新幹線はすごく速いです。', 'しんかんせんはすごくはやいです。', 'Tàu Shinkansen cực kỳ nhanh.', 'Tân Cán Tuyến'],
      ['行く', 'いく', 'iku', 'đi', '明日京都へ行きます。', 'あしたきょうとへいきます。', 'Ngày mai tôi đi Kyoto.', 'Hành'],
      ['来る', 'くる', 'kuru', 'đến', '友だちが日本から来ます。', 'ともだちがにほんからきます。', 'Bạn tôi từ Nhật sang chơi.', 'Lai'],
      ['帰る', 'かえる', 'kaeru', 'trở về (nhà/nước)', '六時に家へ帰ります。', 'ろくじにいえへかえります。', '6 giờ tôi về nhà.', 'Quy'],
      ['切符', 'きっぷ', 'kippu', 'vé tàu', 'ここで切符を買います。', 'ここできっぷをかいます。', 'Mua vé tàu ở đây.', 'Thiết Phù'],
      ['ホテル', 'ほてる', 'hoteru', 'khách sạn', '駅の近くにホテルがあります。', 'えきのちかくにほてるがあります。', 'Gần nhà ga có khách sạn.'],
      ['旅行', 'りょこう', 'ryokou', 'du lịch', '日本旅行は最高でした！', 'にほんりょこうはさいこうでした！', 'Chuyến du lịch Nhật thật tuyệt đỉnh!', 'Lữ Hành'],
      ['右 / 左', 'みぎ / ひだり', 'migi / hidari', 'bên phải / bên trái', '次の角を左へ曲がります。', 'つぎのかどをひだりへまがります。', 'Rẽ trái ở góc phố tiếp theo.', 'Hữu / Tả'],
    ]),
    story: {
      unitId: 5,
      title: 'Bắt tàu Shinkansen đi Kyoto',
      subtitleVi: 'Luyện trợ từ phương tiện で và điểm đến へ',
      lines: [
        { speaker: 'An', target: 'すみません、京都行きの新幹線は何番線ですか。', reading: 'すみません、きょうといきのしんかんせんはなんばんせんですか。', vi: 'Xin lỗi, tàu Shinkansen đi Kyoto ở sân ga số mấy ạ?' },
        { speaker: 'Staff', target: '十四番線です。まっすぐ行って、右にあります。', reading: 'じゅうよんばんせんです。まっすぐいって、みぎにあります。', vi: 'Sân ga số 14 ạ. Đi thẳng rồi nằm bên tay phải.' },
        { speaker: 'An', target: 'ありがとうございます！急いで行きます。', reading: 'ありがとうございます！いそいでいきます。', vi: 'Cảm ơn nhiều ạ! Tôi đi nhanh đây.' },
      ],
      questions: [
        {
          id: 'ja-s5-q1',
          q: 'Tàu đi Kyoto nằm ở sân ga số mấy?',
          options: ['Sân ga số 4', 'Sân ga số 14', 'Sân ga số 24'],
          answer: 1,
          explainVi: '"十四番線です" (juuyon-bansen = sân ga số 14).',
        },
      ],
    },
    radio: {
      unitId: 5,
      title: 'Radio Tập 5 · Thông báo tại ga Tokyo',
      subtitleVi: 'Nghe hướng dẫn đi tàu điện và mua vé',
      tracks: [
        { speaker: 'Announcer', target: 'まもなく京都駅に到着します。', reading: 'まもなくきょうとえきにとうちゃくします。', vi: 'Tàu sắp đến ga Kyoto.' },
        { speaker: 'Traveler', target: 'やった！今からホテルへ行きます。', reading: 'やった！いまからほてるへいきます。', vi: 'Tuyệt quá! Giờ mình đến khách sạn đây.' },
      ],
      roleplay: [
        {
          npcTarget: '学校へどうやって行きますか。',
          npcReading: 'がっこうへどうやっていきますか。',
          npcVi: 'Bạn đến trường bằng cách nào?',
          promptVi: 'Trả lời bạn đi bằng tàu điện:',
          options: [
            { target: '毎日電車で行きます。', reading: 'まいにちでんしゃでいきます。', vi: 'Mỗi ngày mình đi bằng tàu điện.', correct: true },
            { target: 'ラーメンをください。', reading: 'らーめんをください。', vi: 'Cho tôi mì ramen.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 6,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Lịch trình Hằng ngày & Động từ ます',
    subtitle: 'Chia động từ lịch sự ます / ません / ました và trợ từ thời gian に',
    grammar: {
      title: '4 dạng lịch sự của Động từ (ます · ません · ました · ませんでした)',
      formula: 'Khẳng định: Vます · Phủ định: Vません · Quá khứ: Vました · Thời gian cụ thể + に',
      explainVi: 'Mốc giờ cụ thể (七時に = lúc 7 giờ) phải thêm に; còn các từ như 今日 (hôm nay), 毎日 (mỗi ngày) KHÔNG thêm に.',
      vsVietnameseVi: 'Không cần thêm chữ "đã/không" phía trước như tiếng Việt — chỉ cần đổi đuôi cuối động từ!',
      commonMistakeVi: 'Sai "今日に勉強します" → Đúng "今日勉強します" (không thêm に sau 今日).',
      example: { target: '毎朝七時に起きて、日本語を勉強します。', reading: 'まいあさしちじにおきて、にほんごをべんきょうします。', phonetic: 'Maiasa shichiji ni okite, Nihongo o benkyou shimasu.', vi: 'Mỗi sáng tôi dậy lúc 7 giờ và học tiếng Nhật.' },
    },
    patterns: [
      {
        id: 'ja-p6-1',
        frame: '七時 ___ 起きます。',
        promptVi: 'Chọn trợ từ đi sau mốc giờ cụ thể "七時" (lúc 7 giờ):',
        choices: [
          { text: 'に', sub: 'ni', vi: 'vào lúc (mốc thời gian)' },
          { text: 'を', sub: 'o', vi: 'tân ngữ' },
          { text: 'と', sub: 'to', vi: 'và / cùng với' },
        ],
        answer: 'に',
        exampleTarget: '七時に起きます。',
        exampleReading: 'しちじにおきます。',
        exampleVi: 'Tôi thức dậy lúc 7 giờ.',
      },
    ],
    words: makeJaWords(6, [
      ['起きる', 'おきる', 'okiru', 'thức dậy', '六時に起きます。', 'ろくじにおきます。', 'Tôi dậy lúc 6 giờ.', 'Khởi'],
      ['寝る', 'ねる', 'neru', 'đi ngủ', '十一時に寝ます。', 'じゅういちじにねます。', 'Tôi đi ngủ lúc 11 giờ.', 'Tẩm'],
      ['勉強する', 'べんきょうする', 'benkyou suru', 'học bài', '毎日漢字を勉強します。', 'まいにちかんじをべんきょうします。', 'Mỗi ngày tôi học Kanji.', 'Miễn Cường'],
      ['働く', 'はたらく', 'hataraku', 'làm việc', '東京の会社で働きます。', 'とうきょうのかいしゃではたらきます。', 'Tôi làm việc tại công ty ở Tokyo.', 'Động'],
      ['読む', 'よむ', 'yomu', 'đọc', '図書館で本を読みます。', 'としょかんでほんをよみます。', 'Tôi đọc sách ở thư viện.', 'Độc'],
      ['書く', 'かく', 'kaku', 'viết', 'ノートにひらがなを書きます。', 'のーとにひらがなをかきます。', 'Tôi viết Hiragana vào vở.', 'Thư'],
      ['聞く', 'きく', 'kiku', 'nghe / hỏi', 'ラジオを聞きます。', 'らじおをききます。', 'Tôi nghe đài Radio.', 'Văn'],
      ['話す', 'はなす', 'hanasu', 'nói chuyện', '日本語で話しましょう。', 'にほんごではなしましょう。', 'Hãy nói chuyện bằng tiếng Nhật nhé.', 'Thoại'],
      ['見る', 'みる', 'miru', 'nhìn / xem', '夜ニュースを見ます。', 'よるにゅーすをみます。', 'Buổi tối tôi xem tin tức.', 'Kiến'],
      ['毎日', 'まいにち', 'mainichi', 'mỗi ngày', '毎日十分練習します。', 'まいにちじゅっぷんれんしゅうします。', 'Mỗi ngày tôi luyện 10 phút.', 'Mỗi Nhật'],
    ]),
    story: {
      unitId: 6,
      title: 'Một ngày của học viên Sakura',
      subtitleVi: 'Thực hành chia động từ ます và trợ từ địa điểm hành động で',
      lines: [
        { speaker: 'Minh', target: 'わたしは毎朝七時に起きます。', reading: 'わたしはまいあさしちじにおきます。', vi: 'Mỗi sáng mình dậy lúc 7 giờ.' },
        { speaker: 'Minh', target: '午前中、図書館で日本語の本を読みます。', reading: 'ごぜんちゅう、としょかんでにほんごのほんをよみます。', vi: 'Buổi sáng mình đọc sách tiếng Nhật ở thư viện.' },
        { speaker: 'Minh', target: '夜、ラジオを聞いてから十一時に寝ます。', reading: 'よる、らじおをきいてからじゅういちじにねます。', vi: 'Buổi tối nghe Radio xong rồi 11 giờ đi ngủ.' },
      ],
      questions: [
        {
          id: 'ja-s6-q1',
          q: 'Buổi sáng Minh đọc sách tiếng Nhật ở đâu?',
          options: ['Ở nhà ga', 'Ở thư viện (図書館)', 'Ở quán ramen'],
          answer: 1,
          explainVi: '"図書館で日本語の本を読みます" — lưu ý nơi diễn ra hành động dùng trợ từ で.',
        },
      ],
    },
    radio: {
      unitId: 6,
      title: 'Radio Tập 6 · Thói quen luyện nghe mỗi ngày',
      subtitleVi: 'Luyện phân biệt ます (hiện tại) và ました (quá khứ)',
      tracks: [
        { speaker: 'Teacher', target: '昨日、漢字を勉強しましたか。', reading: 'きのう、かんじをべんきょうしましたか。', vi: 'Hôm qua bạn đã học Kanji chưa?' },
        { speaker: 'Student', target: 'はい、新しい漢字を十書きました！', reading: 'はい、あたらしいかんじをじゅうかきました！', vi: 'Dạ rồi, em đã viết 10 chữ Kanji mới!' },
      ],
      roleplay: [
        {
          npcTarget: '毎朝何時に起きますか。',
          npcReading: 'まいあさなんじにおきますか。',
          npcVi: 'Mỗi sáng bạn thức dậy lúc mấy giờ?',
          promptVi: 'Trả lời bạn dậy lúc 7 giờ mỗi sáng:',
          options: [
            { target: '毎朝七時に起きます。', reading: 'まいあさしちじにおきます。', vi: 'Mỗi sáng tôi dậy lúc 7 giờ.', correct: true },
            { target: '七時を起きます。', reading: 'しちじをおきます。', vi: 'Sai trợ từ thời gian.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 7,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Thời tiết, Bốn mùa & Hoa Anh Đào',
    subtitle: 'Nói về mùa xuân Hanami, trời nóng lạnh và cảm thán với ね',
    grammar: {
      title: 'Đuôi câu đồng cảm "〜ですね" & Quá khứ tính từ い',
      formula: 'Tính từ đuôi い → bỏ い thêm かった (暑かった = đã nóng)',
      explainVi: 'Thêm ね cuối câu để tạo sự thân thiện, mong người nghe đồng cảm ("Hôm nay ấm quá nhỉ!").',
      vsVietnameseVi: 'Giống hệt chữ "nhỉ / quá ha" của tiếng Việt.',
      commonMistakeVi: 'Chia quá khứ tính từ い sai thành "暑いでした" → Đúng phải là "暑かったです"!',
      example: { target: '春の京都はとてもきれいですね。', reading: 'はるのきょうとはとてもきれいですね。', phonetic: 'Haru no Kyouto wa totemo kirei desu ne.', vi: 'Kyoto mùa xuân đẹp quá nhỉ.' },
    },
    extraGrammars: [
      {
        grammarId: 'ja-nai-form-system',
        title: 'Hệ thống thể ない (〜ないでください · 〜なければならない · 〜なくてもいい)',
        formula: 'Nhóm I: đuôi う→あ+ない (riêng う→わ+ない) · Nhóm II: bỏ る+ない · Nhóm III: しない / こない',
        explainVi: 'Thể ngắn phủ định ない là chìa khóa tạo 3 mẫu cực thông dụng: Vないでください (xin đừng làm), Vなければなりません (phải làm), và Vなくてもいいです (không cần làm cũng được). Chú ý động từ nhóm I kết thúc bằng う phải đổi thành わ (買う → かわない).',
        vsVietnameseVi: 'Tiếng Việt chỉ cần thêm "đừng / phải / không cần" trước động từ giữ nguyên, còn tiếng Nhật bắt buộc chia động từ sang thể ない trước khi ghép đuôi mẫu câu.',
        commonMistakeVi: 'Quên đổi う thành わ ở động từ nhóm I: sai "買いない (kainai)" → đúng "買わない (kawanai)"; sai "忘れらない" → đúng "忘れない".',
        processabilityStage: 2,
        productionPromptVi: 'Tự viết 1 câu nhắc nhở thời tiết dùng 「〜ないでください」 hoặc 「〜なくてもいいです」.',
        grammarMustMatchRe: '(ないでください|なければなりません|なくてもいいです)',
        example: { target: '雨ですから、傘を忘れないでください。', reading: 'あめですから、かさをわすれないでください。', phonetic: 'Ame desu kara, kasa o wasurenaide kudasai.', vi: 'Vì trời mưa nên xin đừng quên mang ô nhé.' },
        examples: [
          { target: '雨ですから、傘を忘れないでください。', reading: 'あめですから、かさをわすれないでください。', phonetic: 'Ame desu kara, kasa o wasurenaide kudasai.', vi: 'Vì trời mưa nên xin đừng quên mang ô nhé.' },
          { target: '今日は暖かいですから、コートを着なくてもいいです。', reading: 'きょうはあたたかいですから、こーとをきなくてもいいです。', phonetic: 'Kyou wa atatakai desu kara, kooto o kinakute mo ii desu.', vi: 'Hôm nay trời ấm nên không cần mặc áo khoác cũng được.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'ja-p7-1',
        frame: '昨日はとても暑 ___ です。',
        promptVi: 'Chia quá khứ cho tính từ đuôi い "暑い" (hôm qua đã rất nóng):',
        choices: [
          { text: 'かった', sub: 'katta', vi: 'quá khứ tính từ い' },
          { text: 'い', sub: 'i', vi: 'hiện tại' },
          { text: 'ました', sub: 'mashita', vi: 'chỉ dùng cho động từ' },
        ],
        answer: 'かった',
        exampleTarget: '昨日はとても暑かったです。',
        exampleReading: 'きのうはとてもあつかったです。',
        exampleVi: 'Hôm qua trời đã rất nóng.',
      },
    ],
    words: makeJaWords(7, [
      ['桜', 'さくら', 'sakura', 'hoa anh đào', '春に桜が咲きます。', 'はるにさくらがさきます。', 'Mùa xuân hoa anh đào nở.', 'Anh'],
      ['春', 'はる', 'haru', 'mùa xuân', '春は暖かいです。', 'はるはあたたかいです。', 'Mùa xuân thật ấm áp.', 'Xuân'],
      ['夏', 'なつ', 'natsu', 'mùa hè', '夏は海へ行きたいです。', 'なつはうみへいきたいです。', 'Mùa hè tôi muốn đi biển.', 'Hạ'],
      ['秋', 'あき', 'aki', 'mùa thu', '秋の紅葉がきれいです。', 'あきのもみじがきれいです。', 'Lá đỏ mùa thu rất đẹp.', 'Thu'],
      ['冬', 'ふゆ', 'fuyu', 'mùa đông', '冬は雪が降ります。', 'ふゆはゆきがふります。', 'Mùa đông có tuyết rơi.', 'Đông'],
      ['天気', 'てんき', 'tenki', 'thời tiết', '今日はいい天気ですね。', 'きょうはいいてんきですね。', 'Hôm nay thời tiết đẹp quá nhỉ.', 'Thiên Khí'],
      ['雨', 'あめ', 'ame', 'mưa', '雨が降っています。', 'あめがふっています。', 'Trời đang mưa.', 'Vũ'],
      ['暑い', 'あつい', 'atsui', 'nóng (thời tiết)', '今日は少し暑いです。', 'きょうはすこしあついです。', 'Hôm nay trời hơi nóng.', 'Thử'],
      ['寒い', 'さむい', 'samui', 'lạnh (thời tiết)', '外は寒いですから気をつけて。', 'そとはさむいですからきをつけて。', 'Ngoài trời lạnh nên giữ ấm nhé.', 'Hàn'],
      ['花見', 'はなみ', 'hanami', 'ngắm hoa anh đào', '公園でお花見をします。', 'こうえんでおはなみをします。', 'Đi ngắm hoa anh đào ở công viên.', 'Hoa Kiến'],
    ]),
    story: {
      unitId: 7,
      title: 'Ngắm hoa anh đào ở công viên Ueno',
      subtitleVi: 'Luyện miêu tả thời tiết bốn mùa và rủ đi Hanami',
      lines: [
        { speaker: 'Sakura', target: '今日は暖かいですね！桜が満開ですよ。', reading: 'きょうはあたたかいですね！さくらがまんかいですよ。', vi: 'Hôm nay ấm quá nhỉ! Hoa anh đào nở rộ rồi đấy.' },
        { speaker: 'Lan', target: 'わあ、本当にきれいですね！写真を撮りましょう。', reading: 'わあ、ほんとうにきれいですね！しゃしんをとりましょう。', vi: 'Oa, đẹp thật đấy! Chúng ta chụp ảnh nhé.' },
      ],
      questions: [
        {
          id: 'ja-s7-q1',
          q: 'Hai người đang ở mùa nào trong năm?',
          options: ['Mùa đông tuyết rơi', 'Mùa xuân hoa anh đào nở', 'Mùa hè đi biển'],
          answer: 1,
          explainVi: 'Có 暖かい (ấm áp) và 桜が満開 (hoa anh đào nở rộ) → mùa xuân.',
        },
      ],
    },
    radio: {
      unitId: 7,
      title: 'Radio Tập 7 · Dự báo thời tiết bốn mùa',
      subtitleVi: 'Luyện nghe thời tiết nắng mưa nóng lạnh',
      tracks: [
        { speaker: 'Caster', target: '明日の東京は晴れ、暖かい一日になります。', reading: 'あしたのとうきょうははれ、あたたかいいちにちになります。', vi: 'Ngày mai Tokyo nắng đẹp, một ngày ấm áp.' },
        { speaker: 'Caster', target: 'お花見にぴったりの天気ですね。', reading: 'おはなみにぴったりのてんきですね。', vi: 'Thời tiết quá lý tưởng để đi ngắm hoa anh đào.' },
      ],
      roleplay: [
        {
          npcTarget: '日本のどの季節が一番好きですか。',
          npcReading: 'にほんのどのきせつがいちばんすきですか。',
          npcVi: 'Bạn thích mùa nào nhất ở Nhật Bản?',
          promptVi: 'Trả lời bạn thích mùa xuân vì có hoa anh đào:',
          options: [
            { target: '春が一番好きです。桜がきれいですから。', reading: 'はるがいちばんすきです。さくらがきれいですから。', vi: 'Mình thích mùa xuân nhất vì hoa anh đào rất đẹp.', correct: true },
            { target: 'お水をください。', reading: 'おみずをください。', vi: 'Cho tôi xin nước.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 8,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Tính từ い / な & Miêu tả',
    subtitle: 'Phân biệt chính xác 2 nhóm tính từ tiếng Nhật để nói chuẩn tự nhiên',
    grammar: {
      title: 'Phân biệt Tính từ đuôi い và Tính từ đuôi な',
      formula: 'Tính từ い + Danh từ (新しい本) · Tính từ な + な + Danh từ (静かな町)',
      explainVi: 'Chú ý 2 từ "bẫy" kinh điển kết thúc bằng い nhưng thực chất là Tính từ な: きれい (đẹp/sạch) và 有名 (nổi tiếng)!',
      vsVietnameseVi: 'Tính từ tiếng Nhật đứng TRƯỚC danh từ (ngược tiếng Việt: "phố yên tĩnh" → "静かな町").',
      commonMistakeVi: 'Sai "きれい花" → Đúng "きれいな花" (vì きれい là tính từ な!).',
      example: { target: '京都は静かで美しい町です。', reading: 'きょうとはしずかでうつくしいまちです。', phonetic: 'Kyouto wa shizuka de utsukushii machi desu.', vi: 'Kyoto là một thành phố yên tĩnh và xinh đẹp.' },
    },
    patterns: [
      {
        id: 'ja-p8-1',
        frame: 'ここはとても静か ___ 公園です。',
        promptVi: 'Nối tính từ な "静か" (yên tĩnh) với danh từ "公園" (công viên):',
        choices: [
          { text: 'な', sub: 'na', vi: 'nối tính từ な trước danh từ' },
          { text: 'の', sub: 'no', vi: 'sở hữu danh từ' },
          { text: 'を', sub: 'o', vi: 'tân ngữ' },
        ],
        answer: 'な',
        exampleTarget: 'ここはとても静かな公園です。',
        exampleReading: 'ここはとてもしずかなこうえんです。',
        exampleVi: 'Đây là một công viên rất yên tĩnh.',
      },
    ],
    words: makeJaWords(8, [
      ['新しい', 'あたらしい', 'atarashii', 'mới mẻ', '新しいスマホを買いました。', 'あたらしいすまほをかいました。', 'Tôi đã mua điện thoại mới.', 'Tân'],
      ['古い', 'ふるい', 'furui', 'cũ / cổ kính', '古いお寺を見ました。', 'ふるいおてらをみました。', 'Tôi đã thăm một ngôi chùa cổ.', 'Cổ'],
      ['きれい', 'きれい', 'kirei', 'đẹp / sạch sẽ (tính từ な)', 'きれいな花ですね。', 'きれいなはなですね。', 'Bông hoa đẹp quá.', '', 'Bẫy kinh điển: きれい là tính từ な!'],
      ['静か', 'しずか', 'shizuka', 'yên tĩnh (tính từ な)', '静かなカフェで勉強します。', 'しずかなかふぇでべんきょうします。', 'Tôi học bài ở quán cà phê yên tĩnh.', 'Tĩnh'],
      ['便利', 'べんり', 'benri', 'tiện lợi (tính từ な)', '日本の電車はとても便利です。', 'にほんのでんしゃはとてもべんりです。', 'Tàu điện Nhật Bản rất tiện lợi.', 'Tiện Lợi'],
      ['有名', 'ゆうめい', 'yūmei', 'nổi tiếng (tính từ な)', 'ここは有名なラーメン屋です。', 'ここはゆうめいならーめんやです。', 'Đây là quán ramen nổi tiếng.', 'Hữu Danh'],
      ['楽しい', 'たのしい', 'tanoshii', 'vui vẻ / thú vị', '日本語のクラスは楽しいです。', 'にほんごのくらすはたのしいです。', 'Lớp học tiếng Nhật rất vui.', 'Lạc'],
      ['難しい', 'むずかしい', 'muzukashii', 'khó', '漢字は少し難しいですが面白いです。', 'かんじはすこしむずかしいですがおもしろいです。', 'Kanji hơi khó nhưng rất thú vị.', 'Nan'],
      ['易しい', 'やさしい', 'yasashii', 'dễ dàng (phân biệt với 優しい: dịu dàng, tốt bụng)', 'この問題は易しいです。', 'このもんだいはやさしいです。', 'Câu hỏi này dễ lắm.', 'Dị'],
      ['忙しい', 'いそがしい', 'isogashii', 'bận rộn', '今週はとても忙しいです。', 'こんしゅうはとてもいそがしいです。', 'Tuần này tôi rất bận.', 'Mang'],
    ]),
    story: {
      unitId: 8,
      title: 'Khám phá góc phố cổ Kyoto',
      subtitleVi: 'Luyện nối tính từ い và な miêu tả cảnh vật',
      lines: [
        { speaker: 'Kenji', target: 'ここは有名な古い通りですよ。', reading: 'ここはゆうめいなふるいとおりですよ。', vi: 'Đây là con phố cổ nổi tiếng đấy.' },
        { speaker: 'Minh', target: 'とても静かできれいな町ですね！', reading: 'とてもしずかできれいなまちですね！', vi: 'Một khu phố thật yên tĩnh và đẹp quá!' },
      ],
      questions: [
        {
          id: 'ja-s8-q1',
          q: 'Vì sao trong câu có chữ な ở "きれいな町"?',
          options: ['Vì きれい là tính từ đuôi な đứng trước danh từ', 'Vì là câu hỏi', 'Vì là động từ'],
          answer: 0,
          explainVi: 'きれい là tính từ な đặc biệt, nên khi bổ nghĩa cho danh từ 町 bắt buộc thêm な.',
        },
      ],
    },
    radio: {
      unitId: 8,
      title: 'Radio Tập 8 · Cảm nhận về thành phố mới',
      subtitleVi: 'Luyện nghe cặp tính từ đối lập',
      tracks: [
        { speaker: 'Host', target: '東京での生活はどうですか。', reading: 'とうきょうでのせいかつはどうですか。', vi: 'Cuộc sống ở Tokyo thế nào?' },
        { speaker: 'Guest', target: 'とても便利で楽しいですが、少し忙しいです。', reading: 'とてもべんりでたのしいですが、すこしいそがしいです。', vi: 'Rất tiện lợi và vui, nhưng hơi bận một chút.' },
      ],
      roleplay: [
        {
          npcTarget: 'このカフェはどうですか。',
          npcReading: 'このかふぇはどうですか。',
          npcVi: 'Quán cà phê này thế nào?',
          promptVi: 'Khen đây là quán cà phê yên tĩnh và đẹp:',
          options: [
            { target: 'とても静かできれいなカフェですね！', reading: 'とてもしずかできれいなかふぇですね！', vi: 'Quán cà phê rất yên tĩnh và đẹp nhỉ!', correct: true },
            { target: '明日帰ります。', reading: 'あしたかえります。', vi: 'Ngày mai tôi về.', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 3 · JLPT N4 ĐỜI SỐNG (THỂ て · KINH NGHIỆM た · SỨC KHỎE · CÔNG VIỆC)
  // =========================================================================
  {
    id: 9,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Thể て · Nhờ vả, Cho phép & Đang làm',
    subtitle: 'Chinh phục "xương sống" ngữ pháp Nhật: Vてください · Vています · Vてもいいですか',
    grammar: {
      title: '3 mẫu vàng từ Thể て (Te-form)',
      formula: 'Vてください (Hãy...) · Vています (Đang...) · Vてもいいですか (Làm... được không?)',
      explainVi: 'Chỉ cần nắm chắc Thể て, bạn lập tức nói được nhờ vả lịch sự, hỏi xin phép, nối chuỗi hành động và thì tiếp diễn!',
      vsVietnameseVi: 'Vています giống "đang...", Vてもいいですか giống "... có được không ạ?".',
      commonMistakeVi: 'Nhầm chia Thể て nhóm 1 (う/つ/る→って, む/ぶ/ぬ→んで, く→いて, ぐ→いで).',
      example: { target: 'ここで写真を撮ってもいいですか。', reading: 'ここでしゃしんをとってもいいですか。', phonetic: 'Koko de shashin o totte mo ii desu ka.', vi: 'Chụp ảnh ở đây có được không ạ?' },
    },
    patterns: [
      {
        id: 'ja-p9-1',
        frame: 'もう少しゆっくり話して ___。',
        promptVi: 'Nhờ ai đó nói chậm lại một chút ("Làm ơn hãy..."):',
        choices: [
          { text: 'ください', sub: 'kudasai', vi: 'Vてください = làm ơn hãy...' },
          { text: 'います', sub: 'imasu', vi: 'đang làm' },
          { text: 'ました', sub: 'mashita', vi: 'đã làm' },
        ],
        answer: 'ください',
        exampleTarget: 'もう少しゆっくり話してください。',
        exampleReading: 'もうすこしゆっくりはなしてください。',
        exampleVi: 'Làm ơn hãy nói chậm lại thêm một chút ạ.',
      },
    ],
    words: makeJaWords(9, [
      ['待ってください', 'まってください', 'matte kudasai', 'vui lòng đợi một chút', 'ちょっと待ってください。', 'ちょっとまってください。', 'Xin vui lòng đợi một chút ạ.', 'Đãi'],
      ['教えてください', 'おしえてください', 'oshiete kudasai', 'hãy chỉ/dạy cho tôi', '使い方を教えてください。', 'つかいかたをおしえてください。', 'Hãy chỉ tôi cách dùng nhé.', 'Giáo'],
      ['ゆっくり', 'ゆっくり', 'yukkuri', 'chậm rãi / thong thả', 'ゆっくり話してください。', 'ゆっくりはなしてください。', 'Xin hãy nói chậm một chút ạ.'],
      ['手伝う', 'てつだう', 'tetsudau', 'giúp đỡ', '荷物を手伝いましょうか。', 'にもつをてつだいましょうか。', 'Tôi giúp bạn xách đồ nhé?'],
      ['座る', 'すわる', 'suwaru', 'ngồi xuống', 'ここに座ってもいいですか。', 'ここにすわってもいいですか。', 'Tôi ngồi ở đây được không?', 'Tọa'],
      ['開ける', 'あける', 'akeru', 'mở (cửa/cửa sổ)', '窓を開けてもいいですか。', 'まどをあけてもいいですか。', 'Tôi mở cửa sổ được không?', 'Khai'],
      ['住んでいる', 'すんでいる', 'sunde iru', 'đang sinh sống', '今大阪に住んでいます。', 'いまおおさかにすんでいます。', 'Hiện tại tôi đang sống ở Osaka.', 'Trú'],
      ['持っている', 'もっている', 'motte iru', 'đang mang / có', '辞書を持っていますか。', 'じしょをもっていますか。', 'Bạn có mang theo từ điển không?', 'Trì'],
      ['調べる', 'しらべる', 'shiraberu', 'tra cứu / tìm hiểu', 'スマホで調べています。', 'すまほでしらべています。', 'Tôi đang tra trên điện thoại.', 'Điều'],
      ['覚える', 'おぼえる', 'oboeru', 'ghi nhớ', '毎日新しい言葉を覚えています。', 'まいにちあたらしいことばをおぼえています。', 'Mỗi ngày tôi đều nhớ thêm từ mới.', 'Giác'],
    ]),
    story: {
      unitId: 9,
      title: 'Tham quan Bảo tàng ở Tokyo',
      subtitleVi: 'Ứng dụng thành thạo 3 mẫu Thể て thực chiến',
      lines: [
        { speaker: 'Lan', target: 'すみません、ここで写真を撮ってもいいですか。', reading: 'すみません、ここでしゃしんをとってもいいですか。', vi: 'Xin lỗi, ở đây có được chụp ảnh không ạ?' },
        { speaker: 'Guard', target: 'はい、いいですよ。でもフラッシュは消してください。', reading: 'はい、いいですよ。でもふらっしゅはけしてください。', vi: 'Vâng được ạ. Nhưng xin hãy tắt đèn flash nhé.' },
        { speaker: 'Lan', target: 'わかりました！教えてくれてありがとうございます。', reading: 'わかりました！おしえてくれてありがとうございます。', vi: 'Tôi hiểu rồi! Cảm ơn anh đã chỉ giúp ạ.' },
      ],
      questions: [
        {
          id: 'ja-s9-q1',
          q: 'Nhân viên bảo tàng nhắc Lan điều gì khi chụp ảnh?',
          options: ['Không được chụp ảnh', 'Được chụp nhưng hãy tắt đèn flash', 'Phải mua vé thêm'],
          answer: 1,
          explainVi: '"はい、いいですよ。でもフラッシュは消してください。"',
        },
      ],
    },
    radio: {
      unitId: 9,
      title: 'Radio Tập 9 · Nhờ giúp đỡ lịch sự',
      subtitleVi: 'Luyện tai nghe biến âm Thể て nhanh của người Nhật',
      tracks: [
        { speaker: 'A', target: 'すみません、もう少しゆっくり話してください。', reading: 'すみません、もうすこしゆっくりはなしてください。', vi: 'Xin lỗi, vui lòng nói chậm thêm một chút ạ.' },
        { speaker: 'B', target: 'はい、もちろんです！こちらへどうぞ。', reading: 'はい、もちろんです！こちらへどうぞ。', vi: 'Vâng, tất nhiên rồi! Mời đi lối này.' },
      ],
      roleplay: [
        {
          npcTarget: 'この席、空いていますよ。',
          npcReading: 'このせき、あいていますよ。',
          npcVi: 'Chỗ này còn trống đấy ạ.',
          promptVi: 'Hỏi xin phép ngồi xuống bằng Vてもいいですか:',
          options: [
            { target: 'ありがとうございます。ここに座ってもいいですか。', reading: 'ありがとうございます。ここにすわってもいいですか。', vi: 'Cảm ơn ạ. Tôi ngồi ở đây được chứ?', correct: true },
            { target: 'ここに座りますか。', reading: 'ここにすわりますか。', vi: 'Chưa lịch sự bằng mẫu xin phép.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 10,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Thể た · Kinh nghiệm & Kế hoạch',
    subtitle: 'Kể trải nghiệm đã từng làm (Vたことがある) và dự định muốn làm (Vたい)',
    grammar: {
      title: 'Kể kinh nghiệm "Vたことがあります" & Mong muốn "Vたいです"',
      formula: 'V (thể た) + ことがあります (Đã từng...) · V (bỏ ます) + たいです (Muốn...)',
      explainVi: 'Dùng Vたことがある để chia sẻ trải nghiệm cuộc sống ("Tôi từng leo núi Phú Sĩ").',
      vsVietnameseVi: 'Tương đương "đã từng ..." và "muốn ..." trong tiếng Việt.',
      commonMistakeVi: 'Không dùng thể nguyên mẫu (行くことがある ≠ 行ったことがある!).',
      example: { target: '富士山に登ったことがあります。', reading: 'ふじさんにのぼったことがあります。', phonetic: 'Fujisan ni nobotta koto ga arimasu.', vi: 'Tôi đã từng leo núi Phú Sĩ.' },
    },
    patterns: [
      {
        id: 'ja-p10-1',
        frame: 'すしを食べた ___ があります。',
        promptVi: 'Hoàn thành mẫu câu kể kinh nghiệm "Tôi đã từng ăn sushi":',
        choices: [
          { text: 'こと', sub: 'koto', vi: 'Vたことがある = đã từng' },
          { text: 'もの', sub: 'mono', vi: 'đồ vật' },
          { text: 'ひと', sub: 'hito', vi: 'con người' },
        ],
        answer: 'こと',
        exampleTarget: 'すしを食べたことがあります。',
        exampleReading: 'すしをたべたことがあります。',
        exampleVi: 'Tôi đã từng ăn sushi.',
      },
    ],
    words: makeJaWords(10, [
      ['経験', 'けいけん', 'keiken', 'kinh nghiệm', 'いい経験になりました。', 'いいけいけんになりました。', 'Đó đã là một trải nghiệm tuyệt vời.', 'Kinh Nghiệm'],
      ['登る', 'のぼる', 'noboru', 'leo (núi)', '富士山に登りたいです。', 'ふじさんにのぼりたいです。', 'Tôi muốn leo núi Phú Sĩ.', 'Đăng'],
      ['温泉', 'おんせん', 'onsen', 'suối nước nóng Onsen', '温泉に入ったことがありますか。', 'おんせんにはいったことがありますか。', 'Bạn đã từng tắm Onsen chưa?', 'Ôn Tuyền'],
      ['旅館', 'りょかん', 'ryokan', 'nhà trọ truyền thống Nhật', '京都の旅館に泊まりました。', 'きょうとのりょかんにとまりました。', 'Tôi đã nghỉ tại lữ quán ở Kyoto.', 'Lữ Quán'],
      ['お土産', 'おみやげ', 'omiyage', 'quà lưu niệm', '家族にお土産を買いました。', 'かぞくにおみやげをかいました。', 'Tôi đã mua quà cho gia đình.', 'Thổ Sản'],
      ['予約', 'よやく', 'yoyaku', 'đặt chỗ trước', 'レストランを予約しました。', 'れすとらんをよやくしました。', 'Tôi đã đặt bàn nhà hàng rồi.', 'Dự Ước'],
      ['予定', 'よてい', 'yotei', 'dự định / lịch trình', '来月の予定を決めました。', 'らいげつのよていをきめました。', 'Tôi đã chốt kế hoạch tháng sau.', 'Dự Định'],
      ['夢', 'ゆめ', 'yume', 'ước mơ', 'わたしの夢は日本留学です。', 'わたしのゆめはにほんりゅうがくです。', 'Ước mơ của tôi là du học Nhật.', 'Mộng'],
      ['挑戦する', 'ちょうせんする', 'chousen suru', 'thử thách bản thân', 'JLPT N3に挑戦したいです！', 'じぇーえるぴーてぃーえぬさんにちょうせんしたいです！', 'Tôi muốn thử sức với JLPT N3!', 'Khiêu Chiến'],
      ['初めて', 'はじめて', 'hajimete', 'lần đầu tiên', '初めて雪を見ました。', 'はじめてゆきをみました。', 'Lần đầu tiên tôi thấy tuyết.', 'Sơ'],
    ]),
    story: {
      unitId: 10,
      title: 'Kỷ niệm lần đầu đi suối nước nóng',
      subtitleVi: 'Luyện mẫu Vたことがある và Vたいです',
      lines: [
        { speaker: 'Kenji', target: 'ミンさんは温泉に入ったことがありますか。', reading: 'ミンさんはおんせんにはいったことがありますか。', vi: 'Minh đã từng tắm suối nước nóng Onsen bao giờ chưa?' },
        { speaker: 'Minh', target: 'いいえ、まだありません。冬の箱根へ行ってみたいです！', reading: 'いいえ、まだありません。ふゆのはこねへいってみたいです！', vi: 'Chưa đâu. Mình muốn thử đi Hakone vào mùa đông lắm!' },
      ],
      questions: [
        {
          id: 'ja-s10-q1',
          q: 'Minh đã từng tắm Onsen chưa?',
          options: ['Đã tắm 3 lần', 'Chưa từng, nhưng rất muốn đi thử', 'Không thích Onsen'],
          answer: 1,
          explainVi: '"いいえ、まだありません。...行ってみたいです！" (Chưa từng, nhưng muốn đi thử).',
        },
      ],
    },
    radio: {
      unitId: 10,
      title: 'Radio Tập 10 · Ước mơ du lịch khắp Nhật Bản',
      subtitleVi: 'Nghe chia sẻ trải nghiệm lần đầu tại Nhật',
      tracks: [
        { speaker: 'Host', target: '日本で一番印象に残った経験は何ですか。', reading: 'にほんでいちばんいんしょうにのこったけいけんはなんですか。', vi: 'Trải nghiệm ấn tượng nhất ở Nhật của bạn là gì?' },
        { speaker: 'Guest', target: '初めて旅館に泊まって、お土産をたくさん買ったことです！', reading: 'はじめてりょかんにとまって、おみやげをたくさんかったことです！', vi: 'Là lần đầu nghỉ ở lữ quán truyền thống và mua thật nhiều quà lưu niệm!' },
      ],
      roleplay: [
        {
          npcTarget: '京都へ行ったことがありますか。',
          npcReading: 'きょうとへいったことがありますか。',
          npcVi: 'Bạn đã từng đi Kyoto bao giờ chưa?',
          promptVi: 'Nói chưa từng nhưng rất muốn đi vào mùa xuân:',
          options: [
            { target: 'まだありませんが、春にぜひ行きたいです！', reading: 'まだありませんが、はるにぜひいきたいです！', vi: 'Mình chưa từng, nhưng mùa xuân nhất định muốn đi!', correct: true },
            { target: 'ありがとうございます。', reading: 'ありがとうございます。', vi: 'Cảm ơn.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 11,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Sức khỏe, Bệnh viện & Lời khuyên',
    subtitle: 'Miêu tả triệu chứng ốm và đưa lời khuyên với "Vたほうがいいです"',
    grammar: {
      title: 'Khuyên nhủ "Vたほうがいいです" (Nên làm gì)',
      formula: 'V (thể た) + ほうがいいです (Nên...) · V (thể ない) + ほうがいいです (Không nên...)',
      explainVi: 'Khi khuyên bạn bè đi khám bác sĩ hoặc nghỉ ngơi, dùng Vたほうがいいです nghe cực kỳ tự nhiên.',
      vsVietnameseVi: 'Tương đương "nên làm ... thì tốt hơn" trong tiếng Việt.',
      commonMistakeVi: 'Dùng thể từ điển trước ほうがいい → chuẩn tự nhiên là dùng thể た (休んだほうがいいです).',
      example: { target: '熱がありますから、早く休んだほうがいいですよ。', reading: 'ねつがありますから、はやくやすんだほうがいいですよ。', phonetic: 'Netsu ga arimasu kara, hayaku yasunda hou ga ii desu yo.', vi: 'Bạn bị sốt rồi, nên nghỉ ngơi sớm thì hơn nhé.' },
    },
    patterns: [
      {
        id: 'ja-p11-1',
        frame: '薬を飲んだ ___ がいいですよ。',
        promptVi: 'Hoàn thành cấu trúc lời khuyên "Bạn nên uống thuốc thì tốt hơn":',
        choices: [
          { text: 'ほう', sub: 'hou', vi: 'Vたほうがいい = nên...' },
          { text: 'こと', sub: 'koto', vi: 'việc' },
          { text: 'とき', sub: 'toki', vi: 'khi' },
        ],
        answer: 'ほう',
        exampleTarget: '薬を飲んだほうがいいですよ。',
        exampleReading: 'くすりをのんだほうがいいですよ。',
        exampleVi: 'Bạn nên uống thuốc thì tốt hơn nhé.',
      },
    ],
    words: makeJaWords(11, [
      ['病院', 'びょういん', 'byouin', 'bệnh viện', '近くの病院へ行きます。', 'ちかくのびょういんへいきます。', 'Tôi đi tới bệnh viện gần đây.', 'Bệnh Viện'],
      ['薬', 'くすり', 'kusuri', 'thuốc', '食後に薬を飲んでください。', 'しょくごにくすりをのんでください。', 'Hãy uống thuốc sau bữa ăn.', 'Dược'],
      ['熱', 'ねつ', 'netsu', 'cơn sốt', '少し熱があります。', 'すこしねつがあります。', 'Tôi hơi bị sốt.', 'Nhiệt'],
      ['頭が痛い', 'あたまがいたい', 'atama ga itai', 'đau đầu', '朝から頭が痛いです。', 'あさからあたまがいたいです。', 'Tôi bị đau đầu từ sáng.'],
      ['風邪', 'かぜ', 'kaze', 'cảm cúm', '風邪を引きました。', 'かぜをひきました。', 'Tôi bị cảm rồi.', 'Phong Tà'],
      ['休む', 'やすむ', 'yasumu', 'nghỉ ngơi / nghỉ học', '今日はゆっくり休んでください。', 'きょうはゆっくりやすんでください。', 'Hôm nay hãy nghỉ ngơi thong thả nhé.', 'Hưu'],
      ['健康', 'けんこう', 'kenkou', 'sức khỏe', '健康が一番大切です。', 'けんこうがいちばんたいせつです。', 'Sức khỏe là quan trọng nhất.', 'Kiện Khang'],
      ['運動', 'うんどう', 'undou', 'tập thể dục', '毎朝少し運動しています。', 'まいあさすこしうんどうしています。', 'Mỗi sáng tôi tập thể dục một chút.', 'Vận Động'],
      ['大丈夫', 'だいじょうぶ', 'daijoubu', 'ổn / không sao đâu', '大丈夫ですか。無理しないでね。', 'だいじょうぶですか。むりしないでね。', 'Bạn có ổn không? Đừng cố quá sức nhé.', 'Đại Trượng Phu'],
      ['お大事に', 'おだいじに', 'odaijini', 'chúc mau khỏe lại', '早く良くなりますように。お大事に！', 'はやくよくなりますように。おだいじに！', 'Mong bạn sớm khỏe. Giữ gìn sức khỏe nhé!', 'Đại Sự'],
    ]),
    story: {
      unitId: 11,
      title: 'Lời hỏi thăm khi bị cảm lạnh',
      subtitleVi: 'Luyện mẫu lời khuyên Vたほうがいい và câu chúc お大事に',
      lines: [
        { speaker: 'Sakura', target: '大丈夫ですか。顔色が少し悪いですよ。', reading: 'だいじょうぶですか。かおいろがすこしわるいですよ。', vi: 'Bạn có ổn không? Sắc mặt hơi kém đấy.' },
        { speaker: 'Huy', target: 'ちょっと風邪を引いて、頭が痛いです。', reading: 'ちょっとかぜをひいて、あたまがいたいです。', vi: 'Mình hơi bị cảm và đau đầu.' },
        { speaker: 'Sakura', target: '薬を飲んで、今日は早く休んだほうがいいですよ。お大事に！', reading: 'くすりをのんで、きょうははやくやすんだほうがいいですよ。おだいじに！', vi: 'Uống thuốc rồi hôm nay nên nghỉ sớm nhé. Chúc mau khỏe!' },
      ],
      questions: [
        {
          id: 'ja-s11-q1',
          q: 'Câu "お大事に" (odaijini) dùng trong hoàn cảnh nào?',
          options: ['Chúc người đang ốm mau khỏe lại', 'Chào khi mới gặp lần đầu', 'Hỏi giá tiền'],
          answer: 0,
          explainVi: '"お大事に" là câu chúc sức khỏe lịch sự dành riêng cho người đang ốm/mệt.',
        },
      ],
    },
    radio: {
      unitId: 11,
      title: 'Radio Tập 11 · Giữ gìn sức khỏe mùa đông',
      subtitleVi: 'Nghe lời khuyên chăm sóc sức khỏe tự nhiên',
      tracks: [
        { speaker: 'Doctor', target: '寒い日は暖かい飲み物を飲んだほうがいいです。', reading: 'さむいひはあたたかいのみものをのんだほうがいいです。', vi: 'Ngày lạnh nên uống đồ uống ấm thì tốt hơn.' },
        { speaker: 'Doctor', target: '十分な睡眠と軽い運動で健康を守りましょう。', reading: 'じゅうぶんなすいみんとかるいうんどうでけんこうをまもりましょう。', vi: 'Hãy bảo vệ sức khỏe bằng giấc ngủ đủ và vận động nhẹ.' },
      ],
      roleplay: [
        {
          npcTarget: '少し熱があって、のどが痛いです。',
          npcReading: 'すこしねつがあって、のどがいたいです。',
          npcVi: 'Mình hơi sốt và đau họng.',
          promptVi: 'Khuyên bạn đi khám bệnh viện và chúc mau khỏe:',
          options: [
            { target: '病院へ行ったほうがいいですよ。お大事に！', reading: 'びょういんへいったほうがいいですよ。おだいじに！', vi: 'Bạn nên đi bệnh viện khám nhé. Chúc mau khỏe!', correct: true },
            { target: '春に桜が咲きます。', reading: 'はるにさくらがさきます。', vi: 'Mùa xuân hoa anh đào nở.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 12,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Công việc, Công sở & Văn hóa Nhật',
    subtitle: 'Trao đổi lịch họp, nói lý do với から / ので và phép lịch sự công ty Nhật',
    grammar: {
      title: 'Diễn đạt nguyên nhân lịch sự "〜ので" vs "〜から"',
      formula: 'Lý do + ので (nhẹ nhàng, khách quan) / から (chủ quan), Kết quả',
      explainVi: 'Trong công sở Nhật, dùng ので tạo sắc thái mềm mại, khiêm tốn hơn nhiều so với から.',
      vsVietnameseVi: 'Cả hai đều có nghĩa "Vì ... nên ...". Chú ý tính từ な / danh từ trước ので phải thêm な (静かなので).',
      commonMistakeVi: 'Sai "雨ので行きません" → Đúng "雨なので行きません" (danh từ + なので).',
      example: { target: '電車が遅れたので、少し遅刻します。', reading: 'でんしゃがおくれたので、すこしちこくします。', phonetic: 'Densha ga okureta node, sukoshi chikoku shimasu.', vi: 'Vì tàu điện bị trễ nên tôi sẽ đến muộn một chút.' },
    },
    extraGrammars: [
      {
        grammarId: 'ja-conditionals-4',
        title: 'Phân biệt 4 mẫu điều kiện 「と / ば / たら / なら」',
        formula: 'と (quy luật tự nhiên) · ば (điều kiện chung) · たら (xong rồi mới làm / đa năng) · なら (theo lời đối phương)',
        explainVi: 'Tiếng Nhật chia "nếu" thành 4 sắc thái: と dùng cho quy luật tất yếu (hễ bấm nút là chạy); ば nêu điều kiện giả định chung; たら đa năng nhất (dùng được cho nhờ vả, dự định sau khi xong việc); なら đáp lại chủ đề người kia vừa nhắc tới.',
        vsVietnameseVi: 'Tiếng Việt dùng chung chữ "nếu ... thì ...", nhưng trong tiếng Nhật dùng nhầm と cho câu nhờ vả hay rủ rê sẽ nghe sai ngữ pháp ngay.',
        commonMistakeVi: 'Dùng と cho câu nhờ vả hoặc ý chí cá nhân: sai "駅に着くと電話してください" → đúng "駅に着いたら電話してください".',
        processabilityStage: 3,
        productionPromptVi: 'Tự đặt 1 câu điều kiện công việc/đời sống phân biệt đúng 「たら」 (nhờ vả) hoặc 「と」 (quy luật).',
        grammarMustMatchRe: '(たら|なら|ば|と、)',
        example: { target: '会社に着いたら、すぐ連絡してください。', reading: 'かいしゃについたら、すぐれんらくしてください。', phonetic: 'Kaisha ni tsuitara, sugu renraku shite kudasai.', vi: 'Khi nào tới công ty thì hãy liên hệ ngay nhé.' },
        examples: [
          { target: '会社に着いたら、すぐ連絡してください。', reading: 'かいしゃについたら、すぐれんらくしてください。', phonetic: 'Kaisha ni tsuitara, sugu renraku shite kudasai.', vi: 'Khi nào tới công ty thì hãy liên hệ ngay nhé.' },
          { target: 'このボタンを押すと、コピーが始まります。', reading: 'このぼたんをおすと、こぴーがはじまります。', phonetic: 'Kono botan o osu to, kopii ga hajimarimasu.', vi: 'Hễ nhấn nút này là máy sẽ bắt đầu in sao.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'ja-p12-1',
        frame: '会議があります ___、三時に戻ります。',
        promptVi: 'Chọn từ nối nguyên nhân ("vì có cuộc họp nên 3 giờ tôi quay lại"):',
        choices: [
          { text: 'ので', sub: 'node', vi: 'vì... nên... (lịch sự)' },
          { text: 'まで', sub: 'made', vi: 'cho đến khi' },
          { text: 'より', sub: 'yori', vi: 'so sánh hơn' },
        ],
        answer: 'ので',
        exampleTarget: '会議がありますので、三時に戻ります。',
        exampleReading: 'かいぎがありますので、さんじにもどります。',
        exampleVi: 'Vì có cuộc họp nên 3 giờ tôi sẽ quay lại.',
      },
    ],
    words: makeJaWords(12, [
      ['仕事', 'しごと', 'shigoto', 'công việc', '仕事はとてもやりがいがあります。', 'しごとはとてもやりがいがあります。', 'Công việc rất có ý nghĩa.', 'Sĩ Sự'],
      ['会社', 'かいしゃ', 'kaisha', 'công ty', 'ITの会社で働いています。', 'あいてぃーのかいしゃではたらいています。', 'Tôi đang làm ở công ty CNTT.', 'Hội Xã'],
      ['会議', 'かいぎ', 'kaigi', 'cuộc họp', '二時から会議が始まります。', 'にじからかいぎがはじまります。', 'Cuộc họp bắt đầu từ 2 giờ.', 'Hội Nghị'],
      ['資料', 'しりょう', 'shiryou', 'tài liệu', '資料をメールで送りました。', 'しりょうをめーるでおくりました。', 'Tôi đã gửi tài liệu qua email.', 'Tư Liệu'],
      ['約束', 'やくそく', 'yakusoku', 'cuộc hẹn / lời hứa', '約束の時間を守ります。', 'やくそくのじかんをまもります。', 'Luôn đúng giờ hẹn.', 'Ước Thúc'],
      ['遅刻', 'ちこく', 'chikoku', 'đi trễ', '遅刻しないように早めに出ます。', 'ちこくしないようにはやめにでます。', 'Tôi ra ngoài sớm để không đi trễ.', 'Trì Khắc'],
      ['確認', 'かくにん', 'kakunin', 'xác nhận / kiểm tra', '内容を確認してください。', 'ないようをかくにんしてください。', 'Vui lòng xác nhận nội dung.', 'Xác Nhận'],
      ['お疲れ様', 'おつかれさま', 'otsukaresama', 'vất vả rồi / chào đồng nghiệp', 'お疲れ様でした！また明日。', 'おつかれさまでした！またあした。', 'Anh chị vất vả rồi! Hẹn ngày mai.'],
      ['連絡', 'れんらく', 'renraku', 'liên lạc', '着いたら連絡します。', 'ついたられんらくします。', 'Khi nào tới tôi sẽ liên lạc.', 'Liên Lạc'],
      ['準備', 'じゅんび', 'junbi', 'chuẩn bị', 'プレゼンの準備ができました。', 'ぷれぜんのじゅんびができました。', 'Tôi đã chuẩn bị xong bài thuyết trình.', 'Chuẩn Bị'],
    ]),
    story: {
      unitId: 12,
      title: 'Chuẩn bị cuộc họp ở văn phòng Tokyo',
      subtitleVi: 'Luyện từ vựng công sở và câu cửa miệng お疲れ様です',
      lines: [
        { speaker: 'Kenji', target: 'お疲れ様です！会議の資料は準備できましたか。', reading: 'おつかれさまです！かいぎのしりょうはじゅんびできましたか。', vi: 'Chào bạn! Tài liệu cuộc họp đã chuẩn bị xong chưa?' },
        { speaker: 'Lan', target: 'はい、先ほどメールで送りましたので、確認してください。', reading: 'はい、さきほどめーるでおくりましたので、かくにんしてください。', vi: 'Dạ rồi, em vừa gửi qua email nên anh kiểm tra giúp em nhé.' },
        { speaker: 'Kenji', target: '助かります！ありがとうございます。', reading: 'たすかります！ありがとうございます。', vi: 'Giúp được việc quá! Cảm ơn em nhiều.' },
      ],
      questions: [
        {
          id: 'ja-s12-q1',
          q: 'Câu "お疲れ様です" dùng khi nào trong công ty Nhật?',
          options: ['Chỉ dùng khi bị ốm', 'Câu chào chuyên nghiệp với đồng nghiệp trong giờ làm và lúc tan làm', 'Dùng để gọi món ăn'],
          answer: 1,
          explainVi: '"お疲れ様です / お疲れ様でした" là câu chào không thể thiếu nơi công sở Nhật Bản.',
        },
      ],
    },
    radio: {
      unitId: 12,
      title: 'Radio Tập 12 · Báo tin tàu trễ đúng chuẩn Nhật',
      subtitleVi: 'Luyện nghe cách báo lịch sự khi có sự cố giao thông',
      tracks: [
        { speaker: 'Staff', target: 'もしもし、電車が遅れたので十分ほど遅刻します。', reading: 'もしもし、でんしゃがおくれたのでじゅっぷんほどちこくします。', vi: 'A lô, vì tàu điện bị trễ nên em sẽ đến muộn khoảng 10 phút ạ.' },
        { speaker: 'Boss', target: 'わかりました、気をつけて来てくださいね。', reading: 'わかりました、きをつけてきてくださいね。', vi: 'Anh hiểu rồi, em đi cẩn thận nhé.' },
      ],
      roleplay: [
        {
          npcTarget: 'お疲れ様でした！今日はここまでですね。',
          npcReading: 'おつかれさまでした！きょうはここまでですね。',
          npcVi: 'Bạn vất vả rồi! Hôm nay làm tới đây nhé.',
          promptVi: 'Chào tan làm lịch sự chuẩn Nhật:',
          options: [
            { target: 'お疲れ様でした！また明日よろしくお願いします。', reading: 'おつかれさまでした！またあしたよろしくおねがいします。', vi: 'Anh/chị vất vả rồi ạ! Hẹn ngày mai nhé.', correct: true },
            { target: 'いらっしゃいませ！', reading: 'いらっしゃいませ！', vi: 'Kính chào quý khách (sai ngữ cảnh).', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 4 · JLPT N3 TRUNG CẤP (THỂ KHẢ NĂNG · KÍNH NGỮ KEIGO · XÃ HỘI · LƯU LOÁT)
  // =========================================================================
  {
    id: 13,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Thể Khả Năng & Diễn đạt Năng lực',
    subtitle: 'Nói "có thể làm gì" gọn mượt với Thể Khả Năng (話せます · 読めます) & 〜ようになります',
    grammar: {
      title: 'Thể Khả Năng (Potential Form) & Trợ từ が',
      formula: 'Nhóm 1: u→eru (話す→話せる) · Nhóm 2: る→られる (食べる→食べられる) · Nhóm 3 (Bất quy tắc): する→できる · 来る→来られる (こられる) · Tân ngữ dùng が',
      explainVi: 'Thể Khả năng diễn đạt năng lực hoặc khả năng thực hiện hành động. Lưu ý 2 động từ bất quy tắc Nhóm 3: する → できる và 来る (くる) → 来られる (こられる). Về trợ từ: CHỈ trợ từ tân ngữ trực tiếp を đổi sang が (vd 日本語が話せます); các trợ từ địa điểm/phương tiện/đích đến như に・で・へ・と giữ nguyên không đổi! (Riêng わかる và できる luôn đi với が.)',
      vsVietnameseVi: 'Gọn hơn nhiều so với Vことができます, người Nhật dùng thể Khả năng trong 90% hội thoại thật!',
      commonMistakeVi: 'Chia nhầm Nhóm 3 (sai "しられる / くられる" → đúng "できる / 来られる (こられる)") hoặc giữ nguyên を thay vì đổi sang が (dùng chuẩn "日本語が話せます", không đổi nhầm に/で/へ sang が).',
      example: { target: '毎日練習したので、日本語が話せるようになりました。', reading: 'まいにちれんしゅうしたので、にほんごがはなせるようになりました。', phonetic: 'Mainichi renshuu shita node, Nihongo ga hanaseru you ni narimashita.', vi: 'Nhờ luyện tập mỗi ngày, tôi đã trở nên nói được tiếng Nhật.' },
    },
    patterns: [
      {
        id: 'ja-p13-1',
        frame: 'わたしは漢字が少し ___ ます。',
        promptVi: 'Chọn Thể Khả Năng của động từ 読む ("có thể đọc được Kanji"):',
        choices: [
          { text: '読め', sub: 'yome', vi: '読めます = có thể đọc' },
          { text: '読み', sub: 'yomi', vi: '読みます = đọc (thường)' },
          { text: '読ま', sub: 'yoma', vi: 'dạng phủ định' },
        ],
        answer: '読め',
        exampleTarget: 'わたしは漢字が少し読めます。',
        exampleReading: 'わたしはかんじがすこしよめます。',
        exampleVi: 'Tôi có thể đọc được một chút Kanji.',
      },
    ],
    words: makeJaWords(13, [
      ['話せる', 'はなせる', 'hanaseru', 'có thể nói', '英語と日本語が話せます。', 'えいごとにほんごがはなせます。', 'Tôi có thể nói tiếng Anh và tiếng Nhật.', 'Thoại'],
      ['読める', 'よめる', 'yomeru', 'có thể đọc', '新聞が少し読めるようになりました。', 'しんぶんがすこしよめるようになりました。', 'Tôi đã bắt đầu đọc được báo.', 'Độc'],
      ['書ける', 'かける', 'kakeru', 'có thể viết', 'ひらがなは全部書けます。', 'ひらがなはぜんぶかけます。', 'Tôi có thể viết toàn bộ Hiragana.', 'Thư'],
      ['成長', 'せいちょう', 'seichou', 'trưởng thành / tiến bộ', '自分の成長を感じます。', 'じぶんのせいちょうをかんじます。', 'Tôi cảm nhận rõ sự tiến bộ của mình.', 'Thành Trưởng'],
      ['習慣', 'しゅうかん', 'shūkan', 'thói quen', '良い習慣を続けることが大事です。', 'よいしゅうかんをつづけることがだいじです。', 'Duy trì thói quen tốt rất quan trọng.', 'Tập Quán'],
      ['目標', 'もくひょう', 'mokuhyou', 'mục tiêu', '今年の目標はN3合格です。', 'ことしのもくひょうはえぬさんごうかくです。', 'Mục tiêu năm nay là đỗ N3.', 'Mục Tiêu'],
      ['合格', 'ごうかく', 'goukaku', 'thi đỗ / vượt qua', '試験に合格しました！', 'しけんにごうかくしました！', 'Tôi đã thi đỗ kỳ thi rồi!', 'Hợp Cách'],
      ['努力', 'どりょく', 'doryoku', 'nỗ lực', '毎日の努力が実を結びます。', 'まいにちのどりょくがみをむすびます。', 'Nỗ lực mỗi ngày sẽ kết trái.', 'Nỗ Lực'],
      ['工夫', 'くふう', 'kufū', 'sáng tạo / tìm cách hay', '覚え方をいろいろ工夫しています。', 'おぼえかたをいろいろくふうしています。', 'Tôi tìm nhiều mẹo hay để ghi nhớ.', 'Công Phu'],
      ['自信', 'じしん', 'jishin', 'sự tự tin', '少しずつ自信がついてきました。', 'すこしずつじしんがついてきました。', 'Từng chút một tôi đã tự tin hơn.', 'Tự Tín'],
    ]),
    story: {
      unitId: 13,
      title: 'Bí quyết đọc hiểu tiếng Nhật không cần dịch',
      subtitleVi: 'Luyện Thể Khả năng và mẫu 〜ようになる (trở nên có thể)',
      lines: [
        { speaker: 'Sakura', target: 'ミンさん、本当に日本語が上手になりましたね！', reading: 'ミンさん、ほんとうににほんごがじょうずになりましたね！', vi: 'Minh thực sự giỏi tiếng Nhật lên hẳn rồi đấy!' },
        { speaker: 'Minh', target: 'ありがとうございます！毎日声に出して練習したので、自然に話せるようになりました。', reading: 'ありがとうございます！まいにちこえにだしてれんしゅうしたので、しぜんにはなせるようになりました。', vi: 'Cảm ơn cô ạ! Nhờ luyện nói thành tiếng mỗi ngày nên em đã nói tự nhiên hơn được.' },
      ],
      questions: [
        {
          id: 'ja-s13-q1',
          q: 'Mẫu "話せるようになりました" diễn đạt ý nghĩa gì?',
          options: ['Quên cách nói', 'Trở nên có thể nói được (tiến bộ so với trước)', 'Không muốn nói'],
          answer: 1,
          explainVi: 'V(khả năng) + ようになる diễn tả sự thay đổi năng lực từ chưa làm được sang làm được.',
        },
      ],
    },
    radio: {
      unitId: 13,
      title: 'Radio Tập 13 · Hành trình chinh phục Chặng 3 tiếng Nhật',
      subtitleVi: 'Luyện nghe chia sẻ phương pháp học tiếng Nhật bền vững',
      tracks: [
        { speaker: 'Host', target: 'N3合格の秘訣は何ですか。', reading: 'えぬさんごうかくのひけつはなんですか。', vi: 'Bí quyết đỗ N3 là gì vậy?' },
        { speaker: 'Winner', target: '毎日十分でも続ける習慣を作ることです！', reading: 'まいにちじゅっぷんでもつづけるしゅうかんをつくることです！', vi: 'Là tạo thói quen duy trì đều đặn dù chỉ 10 phút mỗi ngày!' },
      ],
      roleplay: [
        {
          npcTarget: '日本語でニュースが読めますか。',
          npcReading: 'にほんごでにゅーすがよめますか。',
          npcVi: 'Bạn có đọc được tin tức bằng tiếng Nhật không?',
          promptVi: 'Trả lời khiêm tốn rằng bạn có thể đọc được một chút và đang cố gắng mỗi ngày:',
          options: [
            { target: 'まだ少しだけ読めますが、毎日努力しています！', reading: 'まだすこしだけよめますが、まいにちどりょくしています！', vi: 'Mình mới đọc được một chút thôi, nhưng đang nỗ lực mỗi ngày!', correct: true },
            { target: 'すみません、まだ日本語のニュースは読めません。', reading: 'すみません、まだにほんごのにゅーすはよめません。', vi: 'Xin lỗi, mình vẫn chưa đọc được tin tức tiếng Nhật.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 14,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Kính ngữ Keigo (尊敬語 · 謙譲語)',
    subtitle: 'Giao tiếp chuẩn mực với khách hàng, cấp trên và đối tác Nhật Bản',
    grammar: {
      title: 'Tôn kính ngữ (nâng đối phương) vs Khiêm nhường ngữ (hạ mình)',
      formula: '行く/来る: いらっしゃる (Tôn kính) · まいる (Khiêm nhường) · 食べる: 召し上がる (Tôn kính) · いただく (Khiêm nhường)',
      explainVi: 'Quy tắc vàng của Kính ngữ Nhật: nâng hành động của khách/sếp lên, hạ hành động của bản thân xuống.',
      vsVietnameseVi: 'Tương tự cách nói trang trọng "Xin mời quý khách dùng bữa" vs "Em xin phép trình bày".',
      commonMistakeVi: 'Dùng Tôn kính ngữ cho chính mình (sai "わたしが召し上がります" → phải dùng "わたしがいただきます"!).',
      example: { target: '社長はもういらっしゃいましたか。', reading: 'しゃちょうはもういらっしゃいましたか。', phonetic: 'Shachou wa mou irasshaimashita ka.', vi: 'Giám đốc đã đến chưa ạ?' },
    },
    extraGrammars: [
      {
        grammarId: 'ja-passive-causative',
        title: 'Thể Bị động (〜られる) & Thể Sai khiến (〜させる)',
        formula: 'Bị động: A は B に V(ら)れる  |  Sai khiến: A は B に/を V(さ)せる (nhờ/cho phép/bắt làm)',
        explainVi: 'Thể Bị động (〜られる) dùng khi chủ ngữ chịu tác động từ người khác (gồm cả bị động phiền toái めいわくのうけみ như bị mưa ướt, bị khen/nhắc). Thể Sai khiến (〜させる) dùng khi cấp trên giao việc hoặc xin phép làm gì (〜させてください = xin hãy cho phép em làm).',
        vsVietnameseVi: 'Tiếng Việt phân biệt rõ "bị/được" và "bắt/cho phép", còn tiếng Nhật chia trực tiếp vào đuôi động từ và phải chọn đúng trợ từ に cho tác nhân.',
        commonMistakeVi: 'Dùng sai trợ từ tác nhân hoặc nhầm bị động với thể khả năng cùng đuôi られる: sai "社長をほめられました" → đúng "社長にほめられました".',
        processabilityStage: 3,
        productionPromptVi: 'Tự đặt 1 câu bị động có tác nhân 「〜に〜られました」 hoặc xin phép lịch sự bằng sai khiến 「〜させてください」.',
        grammarMustMatchRe: '(られました|れました|させてください|させました)',
        example: { target: '会議のあとで、社長にほめられました。', reading: 'かいぎのあとで、しゃちょうにほめられました。', phonetic: 'Kaigi no ato de, shachou ni homeraremashita.', vi: 'Sau cuộc họp, tôi đã được giám đốc khen ngợi.' },
        examples: [
          { target: '会議のあとで、社長にほめられました。', reading: 'かいぎのあとで、しゃちょうにほめられました。', phonetic: 'Kaigi no ato de, shachou ni homeraremashita.', vi: 'Sau cuộc họp, tôi đã được giám đốc khen ngợi.' },
          { target: 'このプロジェクトを担当させてください。', reading: 'このぷろじぇくとをたんとうさせてください。', phonetic: 'Kono purojekuto o tantou sasete kudasai.', vi: 'Xin hãy cho phép tôi phụ trách dự án này ạ.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'ja-p14-1',
        frame: '少々お待ち ___。',
        promptVi: 'Mời khách hàng chờ một chút bằng kính ngữ chuẩn công sở:',
        choices: [
          { text: 'ください', sub: 'kudasai', vi: 'お待ちください = xin vui lòng đợi' },
          { text: 'まいる', sub: 'mairu', vi: 'khiêm nhường của đi/đến' },
          { text: '食べる', sub: 'taberu', vi: 'ăn' },
        ],
        answer: 'ください',
        exampleTarget: '少々お待ちください。',
        exampleReading: 'しょうしょうおまちください。',
        exampleVi: 'Xin quý khách vui lòng chờ trong giây lát.',
      },
    ],
    words: makeJaWords(14, [
      [
        'いらっしゃる',
        'いらっしゃる',
        'irassharu',
        'ở / đến / đi (Tôn kính ngữ của いる・来る・行く)',
        '社長は今会議室にいらっしゃいます。',
        'しゃちょうはいまかいぎしつにいらっしゃいます。',
        'Giám đốc hiện đang ở trong phòng họp ạ.',
        undefined,
        'Phân biệt 3 nghĩa bằng trợ từ: (1) Ở/có mặt [に]: 社長は今会議室にいらっしゃいます。(Giám đốc đang ở phòng họp) · (2) Đến [〜から/ようこそ]: ようこそいらっしゃいました。(Chào mừng quý khách đã đến) · (3) Đi [へ]: 明日東京へいらっしゃいますか。(Ngày mai anh/chị có đi Tokyo không ạ?)',
      ],
      ['召し上がる', 'めしあがる', 'meshiagaru', 'ăn / uống (Tôn kính)', 'どうぞ召し上がってください。', 'どうぞめしあがってください。', 'Xin mời quý khách dùng bữa ạ.', undefined, 'Động từ tôn kính thuần Nhật (không dùng âm Hán–Việt ghép máy móc); dùng cho khách/cấp trên, không dùng cho bản thân.'],
      ['いただく', 'いただく', 'itadaku', 'nhận / ăn uống (Khiêm nhường)', 'ご意見をいただきました。', 'ごいけんをいただきました。', 'Tôi xin chân thành tiếp nhận ý kiến ạ.'],
      ['申す', 'もうす', 'mousu', 'tên là / nói (Khiêm nhường)', 'ミンと申します。', 'ミンともうします。', 'Tôi xin tự giới thiệu tên là Minh.', 'Thân'],
      ['少々', 'しょうしょう', 'shoushou', 'một chút (trang trọng)', '少々お待ちください。', 'しょうしょうおまちください。', 'Xin vui lòng chờ một lát ạ.', 'Thiểu Thiểu'],
      ['承知しました', 'しょうちしました', 'shouchi shimashita', 'tôi đã rõ / xin tuân lệnh', '承知いたしました。すぐに対応します。', 'しょうちいたしました。すぐにたいおうします。', 'Tôi đã rõ ạ. Tôi sẽ xử lý ngay.', 'Thừa Tri'],
      ['失礼します', 'しつれいします', 'shitsurei shimasu', 'xin phép (khi vào phòng/về trước)', 'お先に失礼します。', 'おさきにしつれいします。', 'Em xin phép về trước ạ.', 'Thất Lễ'],
      ['お世話になる', 'おせわになる', 'osewa ni naru', 'nhận được sự quan tâm giúp đỡ', 'いつもお世話になっております。', 'いつもおせわになっております。', 'Cảm ơn anh/chị luôn quan tâm hỗ trợ.'],
      ['ご案内', 'ごあんない', 'go-annai', 'hướng dẫn / dẫn đường', '会議室へご案内いたします。', 'かいぎしつへごあんないいたします。', 'Tôi xin phép dẫn quý khách tới phòng họp.', 'Án Nội'],
      ['申し訳ありません', 'もうしわけありません', 'moushiwake arimasen', 'vô cùng xin lỗi (trang trọng)', 'お待たせして申し訳ありません。', 'おまたせしてもうしわけありません。', 'Vô cùng xin lỗi vì đã để quý khách chờ.'],
    ]),
    story: {
      unitId: 14,
      title: 'Đón tiếp đối tác tại công ty Nhật',
      subtitleVi: 'Thực chiến 4 mẫu Kính ngữ lịch sự nhất trong môi trường doanh nghiệp',
      lines: [
        { speaker: 'Lan', target: 'いらっしゃいませ。担当のランと申します。', reading: 'いらっしゃいませ。たんとうのらんともうします。', vi: 'Kính chào quý khách. Tôi tên là Lan, người phụ trách ạ.' },
        { speaker: 'Client', target: 'いつもお世話になっております。', reading: 'いつもおせわになっております。', vi: 'Cảm ơn quý công ty luôn hỗ trợ.' },
        { speaker: 'Lan', target: '会議室へご案内いたします。少々お待ちください。', reading: 'かいぎしつへごあんないいたします。しょうしょうおまちください。', vi: 'Tôi xin dẫn quý khách tới phòng họp. Xin chờ một lát ạ.' },
      ],
      questions: [
        {
          id: 'ja-s14-q1',
          q: 'Khi giới thiệu tên mình cực kỳ trang trọng với đối tác Nhật, Lan dùng từ nào thay cho です?',
          options: ['と申します (to moushimasu)', '食べます', '安いです'],
          answer: 0,
          explainVi: '"〜と申します" là khiêm nhường ngữ chuẩn mực khi tự giới thiệu tên trong công việc/phỏng vấn.',
        },
      ],
    },
    radio: {
      unitId: 14,
      title: 'Radio Tập 14 · Điện thoại doanh nghiệp Nhật',
      subtitleVi: 'Luyện tai bắt các cụm Keigo nói nhanh',
      tracks: [
        { speaker: 'Reception', target: 'お電話ありがとうございます。少々お待ちください。', reading: 'おでんわありがとうございます。しょうしょうおまちください。', vi: 'Cảm ơn quý khách đã gọi điện. Xin vui lòng chờ giây lát.' },
        { speaker: 'Staff', target: '承知いたしました。すぐにご連絡いたします。', reading: 'しょうちいたしました。すぐにごれんらくいたします。', vi: 'Tôi đã rõ ạ. Tôi sẽ liên hệ lại ngay.' },
      ],
      roleplay: [
        {
          npcTarget: 'すみません、明日の資料を今日中に送ってもらえますか。',
          npcReading: 'すみません、あしたのしりょうをきょうじゅうにおくってもらえますか。',
          npcVi: 'Xin lỗi, em gửi tài liệu ngày mai trong hôm nay giúp anh được không?',
          promptVi: 'Nhận việc trang trọng bằng "承知いたしました":',
          options: [
            { target: '承知いたしました！すぐにお送りします。', reading: 'しょうちいたしました！すぐにおおくりします。', vi: 'Em đã rõ ạ! Em sẽ gửi ngay.', correct: true },
            { target: 'お元気ですか。', reading: 'おげんきですか。', vi: 'Anh có khỏe không?', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 15,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Văn hóa, Công nghệ & Đời sống Hiện đại',
    subtitle: 'Thảo luận xu hướng công nghệ, bảo vệ môi trường và nét đẹp văn hóa Nhật Bản',
    grammar: {
      title: 'Trích dẫn suy nghĩ "〜と思います" & Nguyên nhân "〜おかげで"',
      formula: 'Thể thông thường + と思います (Tôi nghĩ rằng...) · ...おかげで (Nhờ có...)',
      explainVi: 'Trước と思います dùng thể ngắn (nguyên thể / た / ない) thay vì です/ます. Dùng おかげで để bày tỏ lòng biết ơn.',
      vsVietnameseVi: 'Giống hệt "Nhờ có ... nên ..." và "Tôi nghĩ rằng ..." trong tiếng Việt.',
      commonMistakeVi: 'Sai "便利だと思います" cho danh từ/tính từ な thiếu だ → nhớ thêm だ: "便利だと思います".',
      example: { target: '先生のおかげで、日本語がもっと好きになったと思います。', reading: 'せんせいのおかげで、にほんごがもっとすきになったとおもいます。', phonetic: 'Sensei no okage de, Nihongo ga motto suki ni natta to omoimasu.', vi: 'Nhờ có cô giáo, tôi nghĩ mình đã thích tiếng Nhật hơn nhiều.' },
    },
    patterns: [
      {
        id: 'ja-p15-1',
        frame: 'AIはとても便利だ ___ 思います。',
        promptVi: 'Chọn trợ từ trích dẫn trước 思います ("Tôi nghĩ rằng AI rất tiện lợi"):',
        choices: [
          { text: 'と', sub: 'to', vi: 'trợ từ trích dẫn suy nghĩ' },
          { text: 'を', sub: 'o', vi: 'tân ngữ' },
          { text: 'に', sub: 'ni', vi: 'thời gian / đích' },
        ],
        answer: 'と',
        exampleTarget: 'AIはとても便利だと思います。',
        exampleReading: 'えーあいはとてもべんりだとおもいます。',
        exampleVi: 'Tôi nghĩ rằng AI rất tiện lợi.',
      },
    ],
    words: makeJaWords(15, [
      ['文化', 'ぶんか', 'bunka', 'văn hóa', '日本の伝統文化に興味があります。', 'にほんのでんとうぶんかにきょうみがあります。', 'Tôi có hứng thú với văn hóa truyền thống Nhật.', 'Văn Hóa'],
      ['技術', 'ぎじゅつ', 'gijutsu', 'công nghệ / kỹ thuật', '新しい技術が生活を変えています。', 'あたらしいぎじゅつがせいかつをかえています。', 'Công nghệ mới đang thay đổi đời sống.', 'Kỹ Thuật'],
      ['環境', 'かんきょう', 'kankyou', 'môi trường', '環境を守ることが大切です。', 'かんきょうをまもることがたいせつです。', 'Bảo vệ môi trường rất quan trọng.', 'Hoàn Cảnh'],
      ['伝統', 'でんとう', 'dentou', 'truyền thống', '京都には古い伝統が残っています。', 'きょうとにはふるいでんとうがのこっています。', 'Kyoto lưu giữ nhiều truyền thống cổ xưa.', 'Truyền Thống'],
      ['興味', 'きょうみ', 'kyoumi', 'sự hứng thú', '日本建築に興味があります。', 'にほんけんちくにきょうみがあります。', 'Tôi hứng thú với kiến trúc Nhật Bản.', 'Hứng Vị'],
      ['意見', 'いけん', 'iken', 'ý kiến', 'いろいろな意見を聞くのは楽しいです。', 'いろいろないけんをきくのはたのしいです。', 'Lắng nghe nhiều ý kiến thật thú vị.', 'Ý Kiến'],
      ['おかげで', 'おかげで', 'okage de', 'nhờ có...', '皆さんのおかげで成功しました。', 'みなさんのおかげでせいこうしました。', 'Nhờ có mọi người mà đã thành công.'],
      ['社会', 'しゃかい', 'shakai', 'xã hội', '国際社会で活躍したいです。', 'こくさいしゃかいでかつやくしたいです。', 'Tôi muốn phát triển trong xã hội quốc tế.', 'Xã Hội'],
      ['情報', 'じょうほう', 'jouhou', 'thông tin', '正確な情報を集めます。', 'せいかくなじょうほうをあつめます。', 'Thu thập thông tin chính xác.', 'Tình Báo'],
      ['自然', 'しぜん', 'shizen', 'thiên nhiên / tự nhiên', '日本の豊かな自然が好きです。', 'にほんのゆたかなしぜんがすきです。', 'Tôi yêu thiên nhiên trù phú của Nhật.', 'Tự Nhiên'],
    ]),
    story: {
      unitId: 15,
      title: 'Trò chuyện về Truyền thống và Công nghệ',
      subtitleVi: 'Luyện bày tỏ quan điểm bằng と思います ở Chặng 4',
      lines: [
        { speaker: 'Kenji', target: '日本のどんな文化に興味がありますか。', reading: 'にほんのどんなぶんかにきょうみがありますか。', vi: 'Bạn hứng thú với nét văn hóa nào của Nhật Bản?' },
        { speaker: 'An', target: '古い伝統と最新の技術が一緒に並んでいるところが素晴らしいと思います！', reading: 'ふるいでんとうとさいしんのぎじゅつがいっしょにならんでいるところがすばらしいとおもいます！', vi: 'Mình thấy tuyệt vời nhất là truyền thống cổ kính và công nghệ tối tân cùng song hành!' },
      ],
      questions: [
        {
          id: 'ja-s15-q1',
          q: 'An thấy điều gì tuyệt vời ở Nhật Bản?',
          options: ['Truyền thống cổ kính song hành cùng công nghệ hiện đại', 'Chỉ thích đồ ngọt', 'Chỉ thích đi ngủ'],
          answer: 0,
          explainVi: '"古い伝統と最新の技術が一緒に並んでいるところ".',
        },
      ],
    },
    radio: {
      unitId: 15,
      title: 'Radio Tập 15 · Bảo vệ môi trường đô thị',
      subtitleVi: 'Luyện nghe bản tin văn hóa – xã hội Chặng 4',
      tracks: [
        { speaker: 'Host', target: '環境のためにどんなことを心がけていますか。', reading: 'かんきょうのためにどんなことをこころがけていますか。', vi: 'Bạn thường chú ý làm gì để bảo vệ môi trường?' },
        { speaker: 'Guest', target: 'エコバッグを持ち歩いて、電車を利用するようにしています。', reading: 'えこばっぐをもちあるいて、でんしゃをりようするようにしています。', vi: 'Mình luôn mang túi vải tái sử dụng và cố gắng đi tàu điện.' },
      ],
      roleplay: [
        {
          npcTarget: 'アプリで外国語を勉強するのはどう思いますか。',
          npcReading: 'あぷりでがいこくごをべんきょうするのはどうおもいますか。',
          npcVi: 'Bạn nghĩ sao về việc học ngoại ngữ qua ứng dụng?',
          promptVi: 'Nêu ý kiến dùng と思います rằng rất tiện lợi và thú vị:',
          options: [
            { target: '毎日続けやすいので、とても便利で楽しいと思います！', reading: 'まいにちつづけやすいので、とてもべんりでたのしいとおもいます！', vi: 'Vì dễ duy trì mỗi ngày nên mình thấy rất tiện và thú vị!', correct: true },
            { target: 'すみません、駅はどこですか。', reading: 'すみません、えきはどこですか。', vi: 'Xin lỗi nhà ga ở đâu?', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 16,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Đàm thoại Tự nhiên & Phỏng vấn Nhật Bản',
    subtitle: 'Chặng tổng kết 1–4: phỏng vấn tự tin, trao đổi trôi chảy như người bản xứ',
    grammar: {
      title: 'Nêu mục đích "〜ために" & Cố gắng "〜ようにしています"',
      formula: 'V (nguyên thể) + ために (Để làm...) · V (nguyên thể) + ようにしています (Luôn cố gắng duy trì...)',
      explainVi: 'Hai cấu trúc cực hay xuất hiện trong phỏng vấn xin việc/du học Nhật Bản để trình bày mục tiêu và thói quen rèn luyện.',
      vsVietnameseVi: 'Tương đương "Để ... tôi luôn cố gắng duy trì việc ...".',
      commonMistakeVi: 'Trước ために dùng động từ nguyên thể (Vる) hoặc Danh từ + の (将来のために).',
      example: { target: '日本で働くために、毎日日本語で話すようにしています。', reading: 'にほんではたらくために、まいにちにほんごではなすようにしています。', phonetic: 'Nihon de hataraku tame ni, mainichi Nihongo de hanasu you ni shite imasu.', vi: 'Để làm việc tại Nhật, mỗi ngày tôi đều cố gắng nói tiếng Nhật.' },
    },
    patterns: [
      {
        id: 'ja-p16-1',
        frame: '夢を叶える ___ に、毎日勉強しています。',
        promptVi: 'Hoàn thành mẫu câu mục đích ("Để biến ước mơ thành hiện thực"): ',
        choices: [
          { text: 'ため', sub: 'tame', vi: 'ために = để (mục đích)' },
          { text: 'ほう', sub: 'hou', vi: 'so sánh / khuyên' },
          { text: 'まえ', sub: 'mae', vi: 'trước khi' },
        ],
        answer: 'ため',
        exampleTarget: '夢を叶えるために、毎日勉強しています。',
        exampleReading: 'ゆめをかなえるために、まいにちべんきょうしています。',
        exampleVi: 'Để thực hiện ước mơ, tôi học tập mỗi ngày.',
      },
    ],
    words: makeJaWords(16, [
      ['面接', 'めんせつ', 'mensetsu', 'phỏng vấn', '明日は会社の面接があります。', 'あしたはかいしゃのめんせつがあります。', 'Ngày mai tôi có buổi phỏng vấn công ty.', 'Diện Tiếp'],
      ['将来', 'しょうらい', 'shourai', 'tương lai', '将来のために技術を磨きます。', 'しょうらいのためにぎじゅつをみがきます。', 'Tôi trau dồi kỹ năng cho tương lai.', 'Tương Lai'],
      ['協力', 'きょうりょく', 'kyouryoku', 'hợp tác', 'チームで協力して成功しました。', 'ちーむできょうりょくしてせいこうしました。', 'Nhóm đã hợp tác và thành công.', 'Hiệp Lực'],
      ['感謝', 'かんしゃ', 'kansha', 'lòng biết ơn', '支えてくれた皆さんに感謝します。', 'ささえてくれたみなさんにかんしゃします。', 'Tôi biết ơn mọi người đã ủng hộ.', 'Cảm Tạ'],
      ['活躍', 'かつやく', 'katsuyaku', 'tỏa sáng / hoạt động tích cực', '世界中で活躍したいです。', 'せかいじゅうでかつやくしたいです。', 'Tôi muốn tỏa sáng trên khắp thế giới.', 'Hoạt Dược'],
      ['伝える', 'つたえる', 'tsutaeru', 'truyền đạt', '自分の気持ちを言葉で伝えます。', 'じぶんのきもちをことばでつたえます。', 'Truyền đạt cảm xúc của mình bằng lời nói.', 'Truyền'],
      ['続ける', 'つづける', 'tsuzukeru', 'tiếp tục duy trì', 'これからも学習を続けます。', 'これからもがくしゅうをつづけます。', 'Từ nay về sau tôi vẫn tiếp tục học.', 'Tục'],
      ['挑戦', 'ちょうせん', 'chousen', 'thử thách', '新しい挑戦を楽しみたいです。', 'あたらしいちょうせんをたのしみたいです。', 'Tôi muốn tận hưởng những thử thách mới.', 'Khiêu Chiến'],
      ['卒業', 'そつぎょう', 'sotsugyou', 'tốt nghiệp', '桜学院を卒業しました！', 'さくらがくいんをそつぎょうしました！', 'Tôi đã tốt nghiệp Học Viện Sakura!', 'Tốt Nghiệp'],
      ['おめでとう', 'おめでとう', 'omedetou', 'chúc mừng', 'コース完了おめでとうございます！', 'こーすかんりょうおめでとうございます！', 'Xin chúc mừng bạn hoàn thành khóa học!'],
    ]),
    story: {
      unitId: 16,
      title: 'Lễ tốt nghiệp Học Viện Sakura',
      subtitleVi: 'Chặng tổng kết 4 — tự tin trò chuyện trôi chảy bằng tiếng Nhật',
      lines: [
        { speaker: 'Sakura', target: 'N3コース完了おめでとうございます！ここまでよく続けましたね。', reading: 'えぬさんこーすかんりょうおめでとうございます！ここまでよくつづけましたね。', vi: 'Chúc mừng bạn hoàn thành khóa N3! Bạn đã duy trì đến đây thật xuất sắc.' },
        { speaker: 'Minh', target: '先生のおかげです！これからも日本で活躍するために勉強を続けます。', reading: 'せんせいのおかげです！これからもにほんでかつやくするためにべんきょうをつづけます。', vi: 'Nhờ có cô đấy ạ! Từ giờ em vẫn sẽ tiếp tục học để tỏa sáng tại Nhật Bản.' },
      ],
      questions: [
        {
          id: 'ja-s16-q1',
          q: 'Câu "おめでとうございます" có nghĩa là gì?',
          options: ['Xin lỗi', 'Xin chúc mừng', 'Tạm biệt'],
          answer: 1,
          explainVi: '"おめでとうございます" dùng để chúc mừng trang trọng khi đỗ kỳ thi, tốt nghiệp hoặc có tin vui.',
        },
      ],
    },
    radio: {
      unitId: 16,
      title: 'Radio Tập 16 · Phỏng vấn vào công ty Nhật Bản',
      subtitleVi: 'Nghe mẫu trả lời mục tiêu nghề nghiệp Chặng 4',
      tracks: [
        { speaker: 'Interviewer', target: '将来の目標を教えてください。', reading: 'しょうらいのもくひょうをおしえてください。', vi: 'Hãy chia sẻ mục tiêu tương lai của bạn.' },
        { speaker: 'Candidate', target: 'ベトナムと日本の架け橋として活躍するために、毎日努力を続けています。', reading: 'ベトナムとにほんのかけはしとしてかつやくするために、まいにちどりょくをつづけています。', vi: 'Để trở thành cầu nối giữa Việt Nam và Nhật Bản, em nỗ lực học hỏi mỗi ngày.' },
      ],
      roleplay: [
        {
          npcTarget: '日本語を上手にするために、どんな工夫をしていますか。',
          npcReading: 'にほんごをじょうずにするために、どんなくふうをしていますか。',
          npcVi: 'Để giỏi tiếng Nhật hơn, bạn có bí quyết gì không?',
          promptVi: 'Trả lời bạn cố gắng nghe Radio và nói thành tiếng mỗi ngày:',
          options: [
            { target: '毎日ラジオを聞いて、声に出して話すようにしています。', reading: 'まいにちらじおをきいて、こえにだしてはなすようにしています。', vi: 'Mỗi ngày mình cố gắng nghe Radio và nói thành tiếng.', correct: true },
            { target: 'パンとミルクをください。', reading: 'ぱんとみるくをください。', vi: 'Cho tôi bánh mì và sữa.', correct: false },
          ],
        },
      ],
    },
  },
];

export const JAPANESE_COURSE: LangCourseBundle = {
  lang: 'ja',
  schoolNameVi: 'Yubao Nhật Ngữ',
  schoolSubVi: '4 Chặng nội bộ · Kana & Kanji',
  accentColor: '#E11D48',
  accentDeep: '#BE123C',
  accentSoft: '#FFF1F2',
  accentText: '#BE123C',
  stages: [
    { id: 1, shortLabel: 'Chặng 1', title: 'Chặng 1 · Nhập môn', levelRange: 'Chặng 1' },
    { id: 2, shortLabel: 'Chặng 2', title: 'Chặng 2 · Giao tiếp', levelRange: 'Chặng 2' },
    { id: 3, shortLabel: 'Chặng 3', title: 'Chặng 3 · Đời sống', levelRange: 'Chặng 3' },
    { id: 4, shortLabel: 'Chặng 4', title: 'Chặng 4 · Trung cấp', levelRange: 'Chặng 4' },
  ],
  units: JAPANESE_UNITS,
};
