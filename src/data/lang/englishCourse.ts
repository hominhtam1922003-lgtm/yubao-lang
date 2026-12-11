import type { AgeBand } from '../../services/db';
import type { LangCourseBundle, LangUnit, LangVocabItem } from './langTypes';

type WRow = [text: string, ipa: string, vi: string, exEn: string, exVi: string, noteVi?: string];

const EN_PRESCHOOL_SAFE_WORDS = new Set([
  'hello', 'hi', 'good morning', 'goodbye', 'bye', 'thank you', 'please', 'yes', 'no', 'fine', 'good',
  'name', 'friend', 'teacher', 'family', 'mother', 'father', 'mom', 'dad', 'sister', 'brother', 'baby',
  'water', 'milk', 'bread', 'egg', 'apple', 'banana', 'orange', 'fish', 'chicken', 'fruit', 'rice', 'cake', 'eat', 'drink',
  'home', 'house', 'room', 'bed', 'chair', 'door', 'book', 'bag', 'hat', 'cat', 'dog', 'bird',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'red', 'blue', 'green', 'yellow', 'white', 'black', 'pink', 'purple', 'brown', 'color',
  'today', 'morning', 'happy', 'big', 'small', 'hot', 'cold', 'sweet',
]);

const EN_ADULT_COMMERCIAL_RE =
  /\b(?:price|cheap|expensive|buy|pay|cash|discount|size|receipt|coffee|cafe|waiter|menu|bill|order|tip|salary|interview|negotiate|contract|meeting|deadline|office|company|colleague|manager|airport|hotel|passport|visa|boarding|subway|ticket|rent|apartment)\b/i;

function inferEnCourseAgeBand(unitId: number, text: string): AgeBand {
  // Bug 138: Unit 5 (Sân bay/Khách sạn) và Unit 9–16 (Công sở/Đàm phán/Phỏng vấn) gắn từ 12+ trở lên
  if (unitId === 5 || unitId === 9 || unitId === 10 || unitId === 13 || unitId === 16) return '12+';
  if (unitId >= 9) return '12+';
  if (unitId >= 5) return '7-11';
  const norm = text.trim().toLowerCase();
  if (EN_PRESCHOOL_SAFE_WORDS.has(norm)) return '4-6';
  if (EN_ADULT_COMMERCIAL_RE.test(norm)) return '12+';
  return '7-11';
}

function makeWords(unitId: number, rows: WRow[]): LangVocabItem[] {
  return rows.map(([text, phonetic, meaningVi, exEn, exVi, noteVi], idx) => ({
    id: `en-u${unitId}-w${idx + 1}`,
    unitId,
    text,
    phonetic,
    meaningVi,
    noteVi,
    ageBand: inferEnCourseAgeBand(unitId, text),
    example: { target: exEn, vi: exVi },
  }));
}

const ENGLISH_UNITS: LangUnit[] = [
  // =========================================================================
  // STAGE 1 · CEFR A1 — NHẬP MÔN & SINH TỒN
  // =========================================================================
  {
    id: 1,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Chào hỏi & Tự giới thiệu',
    subtitle: 'Chào tự nhiên, giới thiệu tên, quốc tịch và hỏi thăm sức khỏe',
    grammar: {
      title: 'Động từ To Be (am / is / are)',
      formula: 'I am · He/She/It is · You/We/They are + Danh từ / Tính từ',
      explainVi: 'Tiếng Anh bắt buộc có động từ "be" (am/is/are) khi nối Chủ ngữ với danh từ hoặc tính từ.',
      vsVietnameseVi: 'Tiếng Việt nói "Tôi khỏe" (không có "là"), nhưng tiếng Anh BẮT BUỘC nói "I am fine" (không nói "I fine").',
      commonMistakeVi: 'Quên động từ "be" trước tính từ: sai "She happy" → đúng "She is happy".',
      example: { target: 'I am Minh, and I am from Vietnam.', phonetic: '/aɪ æm mɪnh, ænd aɪ æm frʌm ˌvjetˈnæm/', vi: 'Mình là Minh và mình đến từ Việt Nam.' },
    },
    patterns: [
      {
        id: 'en-p1-1',
        frame: 'Nice to ___ you!',
        promptVi: 'Hoàn thành câu "Rất vui được gặp bạn":',
        choices: [
          { text: 'meet', sub: '/miːt/', vi: 'gặp gỡ' },
          { text: 'eat', sub: '/iːt/', vi: 'ăn' },
          { text: 'name', sub: '/neɪm/', vi: 'tên' },
        ],
        answer: 'meet',
        exampleTarget: 'Nice to meet you!',
        exampleVi: 'Rất vui được gặp bạn!',
      },
      {
        id: 'en-p1-2',
        frame: 'Where ___ you from?',
        promptVi: 'Chọn đúng động từ to-be cho chủ ngữ "you":',
        choices: [
          { text: 'are', sub: '/ɑːr/', vi: 'đi với you/we/they' },
          { text: 'is', sub: '/ɪz/', vi: 'đi với he/she/it' },
          { text: 'am', sub: '/æm/', vi: 'đi với I' },
        ],
        answer: 'are',
        exampleTarget: 'Where are you from?',
        exampleVi: 'Bạn đến từ đâu?',
      },
    ],
    words: makeWords(1, [
      ['hello', '/həˈloʊ/', 'xin chào', 'Hello, how are you today?', 'Xin chào, hôm nay bạn khỏe không?'],
      ['good morning', '/ɡʊd ˈmɔːrnɪŋ/', 'chào buổi sáng', 'Good morning, everyone!', 'Chào buổi sáng mọi người!'],
      ['good evening', '/ɡʊd ˈiːvnɪŋ/', 'chào buổi tối', 'Good evening, welcome to London.', 'Chào buổi tối, chào mừng đến London.'],
      ['goodbye', '/ˌɡʊdˈbaɪ/', 'tạm biệt', 'Goodbye, see you tomorrow!', 'Tạm biệt, hẹn gặp lại ngày mai!'],
      ['thank you', '/ˈθæŋk juː/', 'cảm ơn bạn', 'Thank you very much for your help.', 'Cảm ơn bạn rất nhiều vì đã giúp đỡ.', 'Chú ý đặt lưỡi giữa 2 răng cho âm /θ/ trong "thank"!'],
      ['excuse me', '/ɪkˈskjuːz miː/', 'xin lỗi (làm phiền)', 'Excuse me, are you a teacher?', 'Xin lỗi cho hỏi, bạn là giáo viên phải không?'],
      ['sorry', '/ˈsɑːri/', 'xin lỗi (nhận lỗi)', 'I am sorry, I am late.', 'Tôi xin lỗi, tôi đến trễ.'],
      ['please', '/pliːz/', 'làm ơn / vui lòng', 'One coffee, please.', 'Cho tôi một ly cà phê nhé.'],
      ['name', '/neɪm/', 'tên', 'My name is Lan.', 'Tên tôi là Lan.'],
      ['from', '/frʌm/', 'đến từ', 'Where are you from?', 'Bạn đến từ đâu?'],
      ['student', '/ˈstuːdənt/', 'học sinh / sinh viên', 'She is a university student.', 'Cô ấy là sinh viên đại học.'],
      ['teacher', '/ˈtiːtʃər/', 'giáo viên', 'Mr. Oliver is my English teacher.', 'Thầy Oliver là giáo viên tiếng Anh của tôi.'],
      ['friend', '/frend/', 'bạn bè', 'He is my best friend.', 'Cậu ấy là bạn thân nhất của tôi.'],
      ['nice', '/naɪs/', 'tốt đẹp / dễ mến', 'It is very nice to meet you.', 'Rất vui được gặp bạn.'],
      ['fine', '/faɪn/', 'khỏe / ổn', 'I am fine, thank you.', 'Tôi khỏe, cảm ơn bạn.'],
    ]),
    story: {
      unitId: 1,
      title: 'Ngày đầu tiên tại lớp học Yubao',
      subtitleVi: 'Minh gặp cô giáo Emma và làm quen bạn mới trước cổng trường',
      lines: [
        { speaker: 'Emma', target: 'Good morning! Welcome to Oxford Hall.', vi: 'Chào buổi sáng! Chào mừng đến sảnh Oxford.' },
        { speaker: 'Minh', target: 'Good morning! My name is Minh. I am a new student.', vi: 'Chào buổi sáng! Em tên là Minh. Em là học viên mới ạ.' },
        { speaker: 'Emma', target: 'Nice to meet you, Minh! Where are you from?', vi: 'Rất vui được gặp em, Minh! Em đến từ đâu?' },
        { speaker: 'Minh', target: 'I am from Vietnam. Nice to meet you too!', vi: 'Em đến từ Việt Nam. Em cũng rất vui được gặp cô ạ!' },
      ],
      questions: [
        {
          id: 'en-s1-q1',
          q: 'Minh giới thiệu mình là ai?',
          options: ['Một giáo viên mới', 'Một học viên mới đến từ Việt Nam', 'Một du khách London'],
          answer: 1,
          explainVi: 'Minh nói: "I am a new student" và "I am from Vietnam".',
        },
        {
          id: 'en-s1-q2',
          q: 'Khi muốn nói "Rất vui được gặp bạn", Emma dùng câu nào?',
          options: ['Excuse me!', 'Good evening!', 'Nice to meet you!'],
          answer: 2,
          explainVi: '"Nice to meet you" là câu chào lịch sự chuẩn khi gặp lần đầu.',
        },
      ],
    },
    radio: {
      unitId: 1,
      title: 'Radio Tập 1 · Làm quen ở quán Café London',
      subtitleVi: 'Luyện nghe đoạn chào hỏi tự nhiên giữa hai sinh viên mới gặp nhau',
      tracks: [
        { speaker: 'Alex', target: 'Excuse me, is this seat free?', vi: 'Xin lỗi, chỗ này còn trống không?' },
        { speaker: 'Linh', target: 'Yes, please sit down! My name is Linh.', vi: 'Vâng, mời bạn ngồi! Mình tên là Linh.' },
        { speaker: 'Alex', target: 'Nice to meet you, Linh. I am Alex from London.', vi: 'Rất vui được gặp Linh. Mình là Alex ở London.' },
        { speaker: 'Linh', target: 'Nice to meet you too! How are you today?', vi: 'Mình cũng rất vui được gặp bạn! Hôm nay bạn khỏe không?' },
      ],
      roleplay: [
        {
          npcTarget: 'Hello! Welcome to our class. What is your name?',
          npcVi: 'Xin chào! Chào mừng tới lớp học. Bạn tên là gì?',
          promptVi: 'Hãy giới thiệu tên mình và nói rất vui được gặp họ:',
          options: [
            { target: 'Hi! My name is An. Nice to meet you!', vi: 'Chào bạn! Mình tên là An. Rất vui được gặp bạn!', correct: true },
            { target: 'Goodbye, see you tomorrow!', vi: 'Tạm biệt, hẹn gặp lại ngày mai!', correct: false },
            { target: 'One coffee, please.', vi: 'Cho tôi một ly cà phê nhé.', correct: false },
          ],
        },
        {
          npcTarget: 'Where are you from?',
          npcVi: 'Bạn đến từ đâu?',
          promptVi: 'Trả lời bạn đến từ Việt Nam:',
          options: [
            { target: 'I am from Vietnam.', vi: 'Mình đến từ Việt Nam.', correct: true },
            { target: 'I am a teacher.', vi: 'Mình là giáo viên.', correct: false },
            { target: 'Excuse me, sorry.', vi: 'Xin lỗi làm phiền.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 2,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Đồ ăn, Thức uống & Gọi món',
    subtitle: 'Gọi cà phê, đồ ăn sáng, hỏi thực đơn và thanh toán lịch sự',
    grammar: {
      title: 'Mạo từ a / an & Câu gọi món "I would like..."',
      formula: 'I would like (I\'d like) + a/an + Danh từ đếm được',
      explainVi: 'Dùng "an" trước âm nguyên âm (an apple, an orange), "a" trước phụ âm (a sandwich, a cup of coffee). "I would like" lịch sự hơn nhiều so với "I want".',
      vsVietnameseVi: 'Tiếng Việt không có mạo từ bắt buộc trước danh từ đếm được số ít, nhưng tiếng Anh bắt buộc nói "a cup of tea" (hoặc "a sandwich") và "an egg".',
      commonMistakeVi: 'Nói "I want water" hơi cụt với phục vụ → nên nói "I would like some water, please".',
      example: { target: 'I would like a cup of hot tea, please.', phonetic: '/aɪ wʊd laɪk ə kʌp ʌv hɑːt tiː pliːz/', vi: 'Cho tôi một tách trà nóng nhé.' },
    },
    patterns: [
      {
        id: 'en-p2-1',
        frame: 'I would like ___ orange juice, please.',
        promptVi: 'Chọn mạo từ đúng trước từ "orange" (bắt đầu bằng nguyên âm):',
        choices: [
          { text: 'an', sub: '/æn/', vi: 'trước âm nguyên âm' },
          { text: 'a', sub: '/ə/', vi: 'trước phụ âm' },
          { text: 'are', sub: '/ɑːr/', vi: 'động từ to-be' },
        ],
        answer: 'an',
        exampleTarget: 'I would like an orange juice, please.',
        exampleVi: 'Cho tôi một ly nước cam nhé.',
      },
    ],
    words: makeWords(2, [
      ['coffee', '/ˈkɔːfi/', 'cà phê', 'I drink iced coffee every morning.', 'Tôi uống cà phê đá mỗi sáng.'],
      ['tea', '/tiː/', 'trà', 'Would you like green tea or black tea?', 'Bạn muốn trà xanh hay trà đen?'],
      ['water', '/ˈwɔːtər/', 'nước lọc', 'Can I have a glass of water?', 'Cho tôi xin một cốc nước được không?'],
      ['bread', '/bred/', 'bánh mì', 'This fresh bread smells wonderful.', 'Ổ bánh mì mới nướng này thơm quá.'],
      ['rice', '/raɪs/', 'cơm / gạo', 'We eat rice for dinner.', 'Chúng tôi ăn cơm vào bữa tối.', 'Nhớ bật âm cuối /s/ để không nhầm với "right"!'],
      ['noodles', '/ˈnuːdəlz/', 'mì / phở', 'Beef noodles are very delicious.', 'Phở bò rất ngon.'],
      ['milk', '/mɪlk/', 'sữa', 'Do you take milk in your coffee?', 'Bạn có cho sữa vào cà phê không?'],
      ['menu', '/ˈmenjuː/', 'thực đơn', 'Could I see the menu, please?', 'Tôi có thể xem thực đơn được không?'],
      ['delicious', '/dɪˈlɪʃəs/', 'ngon miệng', 'The soup is really delicious!', 'Món súp thực sự rất ngon!'],
      ['hungry', '/ˈhʌŋɡri/', 'đói bụng', 'I am very hungry right now.', 'Bây giờ tôi đang rất đói.'],
      ['thirsty', '/ˈθɜːrsti/', 'khát nước', 'Are you thirsty after walking?', 'Đi bộ xong bạn có khát không?'],
      ['breakfast', '/ˈbrekfəst/', 'bữa sáng', 'What do you eat for breakfast?', 'Bạn ăn gì vào bữa sáng?'],
      ['bill', '/bɪl/', 'hóa đơn', 'Can we have the bill, please?', 'Cho chúng tôi xin hóa đơn nhé.'],
      ['sugar', '/ˈʃʊɡər/', 'đường', 'Less sugar, please.', 'Cho ít đường thôi nhé.'],
      ['ice', '/aɪs/', 'đá lạnh', 'I prefer iced tea with lemon.', 'Tôi thích trà đá chanh hơn.'],
    ]),
    story: {
      unitId: 2,
      title: 'Bữa sáng tại quán Café London',
      subtitleVi: 'Linh gọi đồ ăn sáng và yêu cầu ít đường đúng chuẩn bản xứ',
      lines: [
        { speaker: 'Waiter', target: 'Good morning! Here is the menu. What would you like?', vi: 'Chào buổi sáng! Thực đơn đây ạ. Bạn muốn dùng gì?' },
        { speaker: 'Linh', target: 'I am hungry. I would like bread and hot coffee, please.', vi: 'Tôi đang đói. Cho tôi bánh mì và cà phê nóng nhé.' },
        { speaker: 'Waiter', target: 'Would you like milk or sugar in your coffee?', vi: 'Bạn có muốn thêm sữa hay đường vào cà phê không?' },
        { speaker: 'Linh', target: 'A little milk, and no sugar, please. Thank you!', vi: 'Một chút sữa và không đường nhé. Cảm ơn bạn!' },
      ],
      questions: [
        {
          id: 'en-s2-q1',
          q: 'Linh gọi cà phê như thế nào?',
          options: ['Nhiều đường, không sữa', 'Một chút sữa, không đường', 'Cà phê đá đen'],
          answer: 1,
          explainVi: 'Linh nói: "A little milk, and no sugar, please."',
        },
      ],
    },
    radio: {
      unitId: 2,
      title: 'Radio Tập 2 · Gọi món trưa và thanh toán',
      subtitleVi: 'Hội thoại ngắn thực tế tại nhà hàng',
      tracks: [
        { speaker: 'Server', target: 'Are you ready to order?', vi: 'Bạn sẵn sàng gọi món chưa?' },
        { speaker: 'Nam', target: 'Yes, I would like beef noodles and iced tea.', vi: 'Rồi ạ, cho tôi phở bò và trà đá.' },
        { speaker: 'Server', target: 'Anything else? Our soup is delicious today.', vi: 'Bạn có gọi thêm gì không? Súp hôm nay rất ngon.' },
        { speaker: 'Nam', target: 'No, that is all. Could I have the bill later?', vi: 'Không, vậy đủ rồi. Lát nữa cho tôi xin hóa đơn nhé.' },
      ],
      roleplay: [
        {
          npcTarget: 'Good afternoon! What would you like to drink?',
          npcVi: 'Chào buổi chiều! Bạn muốn uống gì ạ?',
          promptVi: 'Gọi một tách trà nóng một cách lịch sự:',
          options: [
            { target: 'I would like a hot tea, please.', vi: 'Cho tôi một tách trà nóng nhé.', correct: true },
            { target: 'I am from Vietnam.', vi: 'Tôi đến từ Việt Nam.', correct: false },
            { target: 'Where is the bill?', vi: 'Hóa đơn ở đâu?', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 3,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Gia đình, Bạn bè & Thói quen',
    subtitle: 'Giới thiệu người thân và kể hoạt động hằng ngày với Hiện tại đơn',
    grammar: {
      title: 'Thì Hiện tại đơn (Thêm -s/-es với He/She/It)',
      formula: 'I/You/We/They + V · He/She/It + V-s/es',
      explainVi: 'Dùng thì Hiện tại đơn để nói về thói quen, sở thích và sự thật hiển nhiên. Động từ phải thêm -s/-es khi đi với ngôi thứ 3 số ít.',
      vsVietnameseVi: 'Tiếng Việt không chia động từ theo chủ ngữ, nên người Việt rất dễ quên đuôi -s của "works / lives / likes".',
      commonMistakeVi: 'Sai "My sister live in Hanoi" → Đúng "My sister lives in Hanoi".',
      example: { target: 'My mother cooks dinner every evening.', phonetic: '/maɪ ˈmʌðər kʊks ˈdɪnər ˈevri ˈiːvnɪŋ/', vi: 'Mẹ tôi nấu bữa tối mỗi chiều.' },
    },
    patterns: [
      {
        id: 'en-p3-1',
        frame: 'My brother ___ English every day.',
        promptVi: 'Chia động từ "study" với chủ ngữ số ít "My brother":',
        choices: [
          { text: 'studies', sub: '/ˈstʌdiz/', vi: 'học (ngôi thứ 3 số ít)' },
          { text: 'study', sub: '/ˈstʌdi/', vi: 'nguyên thể' },
          { text: 'studying', sub: '/ˈstʌdiɪŋ/', vi: 'đang học' },
        ],
        answer: 'studies',
        exampleTarget: 'My brother studies English every day.',
        exampleVi: 'Anh trai tôi học tiếng Anh mỗi ngày.',
      },
    ],
    words: makeWords(3, [
      ['family', '/ˈfæməli/', 'gia đình', 'I have a happy family.', 'Tôi có một gia đình hạnh phúc.'],
      ['mother', '/ˈmʌðər/', 'mẹ', 'My mother is very kind.', 'Mẹ tôi rất tốt bụng.'],
      ['father', '/ˈfɑːðər/', 'bố / cha', 'My father works in a bank.', 'Bố tôi làm việc ở ngân hàng.'],
      ['sister', '/ˈsɪstər/', 'chị / em gái', 'My younger sister likes music.', 'Em gái tôi thích âm nhạc.'],
      ['brother', '/ˈbrʌðər/', 'anh / em trai', 'My brother lives in Tokyo.', 'Anh trai tôi sống ở Tokyo.'],
      ['home', '/hoʊm/', 'nhà / tổ ấm', 'I go home at six o\'clock.', 'Tôi về nhà lúc 6 giờ.'],
      ['wake up', '/weɪk ʌp/', 'thức dậy', 'I wake up early every day.', 'Tôi thức dậy sớm mỗi ngày.'],
      ['work', '/wɜːrk/', 'làm việc', 'They work from Monday to Friday.', 'Họ làm việc từ thứ Hai đến thứ Sáu.'],
      ['study', '/ˈstʌdi/', 'học tập', 'We study languages together.', 'Chúng tôi cùng học ngoại ngữ.'],
      ['read', '/riːd/', 'đọc sách', 'She reads books before bed.', 'Cô ấy đọc sách trước khi ngủ.'],
      ['cook', '/kʊk/', 'nấu ăn', 'He cooks very well.', 'Anh ấy nấu ăn rất ngon.'],
      ['sleep', '/sliːp/', 'ngủ', 'I sleep eight hours every night.', 'Tôi ngủ 8 tiếng mỗi đêm.'],
      ['always', '/ˈɔːlweɪz/', 'luôn luôn', 'She always smiles at everyone.', 'Cô ấy luôn mỉm cười với mọi người.'],
      ['sometimes', '/ˈsʌmtaɪmz/', 'thỉnh thoảng', 'Sometimes we walk in the park.', 'Thỉnh thoảng chúng tôi đi dạo công viên.'],
      ['together', '/təˈɡeðər/', 'cùng nhau', 'We eat dinner together.', 'Chúng tôi ăn tối cùng nhau.'],
    ]),
    story: {
      unitId: 3,
      title: 'Buổi tối ấm áp của gia đình Mai',
      subtitleVi: 'Luyện chia động từ Hiện tại đơn trong sinh hoạt gia đình',
      lines: [
        { speaker: 'Mai', target: 'I live with my mother, father, and little brother.', vi: 'Mình sống cùng mẹ, bố và em trai.' },
        { speaker: 'Mai', target: 'Every evening, my father cooks dinner for our family.', vi: 'Mỗi buổi tối, bố mình nấu bữa tối cho cả nhà.' },
        { speaker: 'Mai', target: 'After dinner, I study English and my brother reads comic books.', vi: 'Sau bữa tối, mình học tiếng Anh còn em trai đọc truyện tranh.' },
        { speaker: 'Mai', target: 'We always talk and laugh together before we sleep.', vi: 'Cả nhà luôn trò chuyện và cười đùa cùng nhau trước khi ngủ.' },
      ],
      questions: [
        {
          id: 'en-s3-q1',
          q: 'Ai là người nấu bữa tối cho gia đình Mai?',
          options: ['Mẹ Mai', 'Bố Mai', 'Em trai Mai'],
          answer: 1,
          explainVi: '"Every evening, my father cooks dinner for our family."',
        },
      ],
    },
    radio: {
      unitId: 3,
      title: 'Radio Tập 3 · Thói quen buổi sáng',
      subtitleVi: 'Nghe hai người bạn chia sẻ lịch trình sáng hằng ngày',
      tracks: [
        { speaker: 'Sam', target: 'What time do you wake up every day?', vi: 'Mỗi ngày bạn thức dậy lúc mấy giờ?' },
        { speaker: 'Mai', target: 'I usually wake up at six thirty and drink coffee.', vi: 'Mình thường dậy lúc 6 giờ 30 và uống cà phê.' },
        { speaker: 'Sam', target: 'That is early! Do you study in the morning?', vi: 'Sớm thật đấy! Bạn có học buổi sáng không?' },
        { speaker: 'Mai', target: 'Yes, I always study for twenty minutes before work.', vi: 'Có, mình luôn học 20 phút trước khi đi làm.' },
      ],
      roleplay: [
        {
          npcTarget: 'Tell me about your daily routine. What do you do in the evening?',
          npcVi: 'Kể mình nghe lịch trình hằng ngày của bạn đi. Buổi tối bạn làm gì?',
          promptVi: 'Nói bạn nấu ăn và học tiếng Anh buổi tối:',
          options: [
            { target: 'I cook dinner and study English every evening.', vi: 'Mình nấu bữa tối và học tiếng Anh mỗi tối.', correct: true },
            { target: 'I am hungry right now.', vi: 'Bây giờ mình đang đói.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 4,
    stage: 1,
    levelBadge: 'Chặng 1',
    title: 'Số đếm, Giờ giấc & Mua sắm',
    subtitle: 'Hỏi giá tiền, xem đồng hồ, chọn cỡ đồ và mặc cả cơ bản',
    grammar: {
      title: 'Hỏi giá "How much is / are...?" & Số nhiều',
      formula: 'How much is this + Danh từ số ít? / How much are these + Danh từ số nhiều?',
      explainVi: 'Dùng "this / is" cho 1 món đồ, "these / are" cho từ 2 món trở lên (shoes, glasses, apples).',
      vsVietnameseVi: 'Tiếng Việt chỉ nói "Cái này bao nhiêu tiền?", còn tiếng Anh đổi cả đại từ (this→these) lẫn động từ (is→are).',
      commonMistakeVi: 'Sai "How much is these shoes?" → Đúng "How much are these shoes?".',
      example: { target: 'How much is this blue jacket?', phonetic: '/haʊ mʌtʃ ɪz ðɪs bluː ˈdʒækɪt/', vi: 'Chiếc áo khoác xanh này bao nhiêu tiền?' },
    },
    patterns: [
      {
        id: 'en-p4-1',
        frame: 'How ___ is this shirt?',
        promptVi: 'Hoàn thành câu hỏi giá tiền:',
        choices: [
          { text: 'much', sub: '/mʌtʃ/', vi: 'bao nhiêu (giá tiền)' },
          { text: 'many', sub: '/ˈmeni/', vi: 'bao nhiêu (đếm số lượng)' },
          { text: 'old', sub: '/oʊld/', vi: 'bao nhiêu tuổi' },
        ],
        answer: 'much',
        exampleTarget: 'How much is this shirt?',
        exampleVi: 'Chiếc áo sơ mi này bao nhiêu tiền?',
      },
    ],
    words: makeWords(4, [
      ['price', '/praɪs/', 'giá cả', 'The price is very reasonable.', 'Giá cả rất hợp lý.'],
      ['cheap', '/tʃiːp/', 'rẻ', 'This notebook is quite cheap.', 'Quyển sổ này khá rẻ.'],
      ['expensive', '/ɪkˈspensɪv/', 'đắt tiền', 'That watch is too expensive.', 'Chiếc đồng hồ kia đắt quá.'],
      ['buy', '/baɪ/', 'mua', 'I want to buy a new jacket.', 'Tôi muốn mua một chiếc áo khoác mới.'],
      ['pay', '/peɪ/', 'thanh toán', 'Can I pay by card?', 'Tôi có thể trả bằng thẻ không?'],
      ['cash', '/kæʃ/', 'tiền mặt', 'Sorry, we only accept cash.', 'Xin lỗi, chúng tôi chỉ nhận tiền mặt.'],
      ['discount', '/ˈdɪskaʊnt/', 'giảm giá', 'Is there a student discount?', 'Có giảm giá cho sinh viên không?'],
      ['size', '/saɪz/', 'kích cỡ', 'Do you have this in medium size?', 'Bạn có mẫu này cỡ vừa không?'],
      ['today', '/təˈdeɪ/', 'hôm nay', 'What day is it today?', 'Hôm nay là thứ mấy?'],
      ['tomorrow', '/təˈmɑːroʊ/', 'ngày mai', 'See you tomorrow morning!', 'Hẹn gặp lại sáng mai!'],
      ['morning', '/ˈmɔːrnɪŋ/', 'buổi sáng', 'The shop opens at nine in the morning.', 'Cửa hàng mở lúc 9 giờ sáng.'],
      ['afternoon', '/ˌæftərˈnuːn/', 'buổi chiều', 'Let us meet this afternoon.', 'Chiều nay chúng ta gặp nhau nhé.'],
      ['o\'clock', '/əˈklɑːk/', 'giờ đúng', 'It is ten o\'clock now.', 'Bây giờ là 10 giờ đúng.'],
      ['half past', '/hæf pæst/', 'giờ rưỡi', 'The train leaves at half past eight.', 'Tàu khởi hành lúc 8 giờ rưỡi.'],
      ['receipt', '/rɪˈsiːt/', 'biên lai', 'Here is your receipt.', 'Biên lai của bạn đây.', 'Chữ "p" trong "receipt" là âm CÂM (/rɪˈsiːt/)!'],
    ]),
    story: {
      unitId: 4,
      title: 'Mua áo khoác ở phố Oxford',
      subtitleVi: 'Hỏi kích cỡ, giá tiền và thanh toán bằng thẻ',
      lines: [
        { speaker: 'Clerk', target: 'Hello! Can I help you find something?', vi: 'Xin chào! Tôi có thể giúp bạn tìm gì không?' },
        { speaker: 'Huy', target: 'Yes, how much is this blue jacket?', vi: 'Có ạ, chiếc áo khoác xanh này bao nhiêu tiền?' },
        { speaker: 'Clerk', target: 'It is forty pounds, and there is a ten percent discount today.', vi: 'Giá 40 bảng, và hôm nay đang giảm giá 10%.' },
        { speaker: 'Huy', target: 'Great! Do you have medium size? Can I pay by card?', vi: 'Tuyệt quá! Có cỡ vừa không? Tôi trả bằng thẻ được chứ?' },
        { speaker: 'Clerk', target: 'Yes, we have medium size, and card payment is welcome. With the ten percent discount, it is thirty-six pounds.', vi: 'Có ạ, chúng tôi có cỡ vừa và nhận thanh toán bằng thẻ. Sau khi giảm 10%, giá là 36 bảng.' },
      ],
      questions: [
        {
          id: 'en-s4-q1',
          q: 'Hôm nay chiếc áo khoác được ưu đãi gì?',
          options: ['Mua 1 tặng 1', 'Giảm giá 10%', 'Tặng mũ len'],
          answer: 1,
          explainVi: '"There is a ten percent discount today."',
        },
      ],
    },
    radio: {
      unitId: 4,
      title: 'Radio Tập 4 · Hẹn giờ và thanh toán',
      subtitleVi: 'Luyện nghe số giờ và cách hỏi thanh toán',
      tracks: [
        { speaker: 'Clerk', target: 'After the ten percent discount, your total is thirty-six pounds.', vi: 'Sau khi giảm 10%, tổng cộng của bạn là 36 bảng.' },
        { speaker: 'An', target: 'Can I pay by card, or only cash?', vi: 'Tôi trả bằng thẻ được không, hay chỉ tiền mặt?' },
        { speaker: 'Clerk', target: 'Both are fine! Here is your receipt.', vi: 'Cả hai đều được! Biên lai của bạn đây.' },
      ],
      roleplay: [
        {
          npcTarget: 'This sweater is thirty pounds. Would you like to try it on?',
          npcVi: 'Chiếc áo len này 30 bảng. Bạn có muốn mặc thử không?',
          promptVi: 'Hỏi cửa hàng có cỡ vừa (medium size) không:',
          options: [
            { target: 'Yes, do you have this in medium size?', vi: 'Vâng, bạn có cái này cỡ vừa không?', correct: true },
            { target: 'I wake up at seven o\'clock.', vi: 'Tôi dậy lúc 7 giờ.', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 2 · CEFR A2 — ĐỜI SỐNG & DU LỊCH
  // =========================================================================
  {
    id: 5,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Du lịch, Sân bay & Khách sạn',
    subtitle: 'Làm thủ tục bay, hỏi cổng lên máy bay và nhận phòng khách sạn',
    grammar: {
      title: 'Câu yêu cầu lịch sự "Could you / Can I...?"',
      formula: 'Could you + V (nguyên thể) ...? / Can I + V ...?',
      explainVi: 'Trong du lịch và dịch vụ, "Could you..." và "Could I..." tạo ấn tượng cực kỳ lịch sự và tự nhiên.',
      vsVietnameseVi: 'Tương đương "Anh/chị có thể giúp tôi... được không ạ?" trong tiếng Việt.',
      commonMistakeVi: 'Không thêm "to" sau Could/Can: sai "Could you to help me?" → đúng "Could you help me?".',
      example: { target: 'Could I have a window seat, please?', phonetic: '/kʊd aɪ hæv ə ˈwɪndoʊ siːt pliːz/', vi: 'Cho tôi xin ghế gần cửa sổ được không ạ?' },
    },
    patterns: [
      {
        id: 'en-p5-1',
        frame: 'Could you ___ me where Gate 12 is?',
        promptVi: 'Điền động từ nguyên thể vào câu hỏi đường sân bay:',
        choices: [
          { text: 'tell', sub: '/tel/', vi: 'nói / chỉ cho biết' },
          { text: 'tells', sub: '/telz/', vi: 'chia số ít (sai sau Could)' },
          { text: 'telling', sub: '/ˈtelɪŋ/', vi: 'V-ing' },
        ],
        answer: 'tell',
        exampleTarget: 'Could you tell me where Gate 12 is?',
        exampleVi: 'Bạn có thể chỉ giúp tôi Cổng 12 ở đâu không?',
      },
    ],
    words: makeWords(5, [
      ['passport', '/ˈpæspɔːrt/', 'hộ chiếu', 'Please show your passport at the counter.', 'Vui lòng xuất trình hộ chiếu tại quầy.'],
      ['ticket', '/ˈtɪkɪt/', 'vé (máy bay/tàu)', 'I booked a round-trip ticket online.', 'Tôi đã đặt vé khứ hồi trên mạng.'],
      ['boarding pass', '/ˈbɔːrdɪŋ pæs/', 'thẻ lên máy bay', 'Keep your boarding pass ready.', 'Hãy cầm sẵn thẻ lên máy bay nhé.'],
      ['luggage', '/ˈlʌɡɪdʒ/', 'hành lý', 'My luggage is under twenty kilos.', 'Hành lý của tôi dưới 20 cân.', 'Luggage là danh từ KHÔNG đếm được (không thêm -s!).'],
      ['gate', '/ɡeɪt/', 'cổng lên máy bay', 'Our flight leaves from Gate 14.', 'Chuyến bay của chúng ta rời từ Cổng 14.'],
      ['flight', '/flaɪt/', 'chuyến bay', 'The flight to London is on time.', 'Chuyến bay tới London đúng giờ.'],
      ['delayed', '/dɪˈleɪd/', 'bị trễ chuyến', 'Sorry, the flight is delayed by one hour.', 'Xin lỗi, chuyến bay bị trễ 1 tiếng.'],
      ['hotel', '/hoʊˈtel/', 'khách sạn', 'Our hotel is near the city center.', 'Khách sạn của chúng tôi gần trung tâm.'],
      ['reservation', '/ˌrezərˈveɪʃən/', 'đặt phòng / đặt chỗ', 'I have a reservation under the name Minh.', 'Tôi có đặt phòng dưới tên Minh.'],
      ['check in', '/tʃek ɪn/', 'làm thủ tục nhận phòng/bay', 'What time can we check in?', 'Mấy giờ chúng tôi có thể nhận phòng?'],
      ['check out', '/tʃek aʊt/', 'trả phòng', 'Check-out time is twelve noon.', 'Giờ trả phòng là 12 giờ trưa.'],
      ['key card', '/kiː kɑːrd/', 'thẻ từ mở phòng', 'Here is your room key card.', 'Thẻ phòng của bạn đây ạ.'],
      ['airport', '/ˈerpɔːrt/', 'sân bay', 'Take a taxi to the airport.', 'Bắt taxi ra sân bay nhé.'],
      ['window seat', '/ˈwɪndoʊ siːt/', 'ghế cạnh cửa sổ', 'I prefer a window seat on long flights.', 'Tôi thích ghế cửa sổ khi bay đường dài.'],
    ]),
    story: {
      unitId: 5,
      title: 'Nhận phòng tại khách sạn London',
      subtitleVi: 'Tình huống check-in khách sạn Chặng 2',
      lines: [
        { speaker: 'Receptionist', target: 'Good evening! Welcome to Thames Hotel. How may I help you?', vi: 'Chào buổi tối! Chào mừng tới khách sạn Thames. Tôi giúp gì được bạn?' },
        { speaker: 'Lan', target: 'Hello, I have a reservation under the name Lan Nguyen.', vi: 'Xin chào, tôi có đặt phòng dưới tên Lan Nguyễn.' },
        { speaker: 'Receptionist', target: 'Could I see your passport, please? Great, you are in Room 405.', vi: 'Cho tôi xem hộ chiếu được không? Tuyệt, phòng của bạn là 405.' },
        { speaker: 'Lan', target: 'Thank you! What time is breakfast and check-out tomorrow?', vi: 'Cảm ơn! Ngày mai bữa sáng và giờ trả phòng lúc mấy giờ ạ?' },
        { speaker: 'Receptionist', target: 'Breakfast is served from seven to ten a.m., and check-out is at twelve noon. Enjoy your stay!', vi: 'Bữa sáng phục vụ từ 7 đến 10 giờ sáng, còn giờ trả phòng là 12 giờ trưa. Chúc bạn có kỳ nghỉ vui vẻ!' },
      ],
      questions: [
        {
          id: 'en-s5-q1',
          q: 'Lễ tân yêu cầu Lan xuất trình giấy tờ gì?',
          options: ['Vé tàu', 'Hộ chiếu (passport)', 'Thẻ sinh viên'],
          answer: 1,
          explainVi: '"Could I see your passport, please?"',
        },
      ],
    },
    radio: {
      unitId: 5,
      title: 'Radio Tập 5 · Thông báo tại sân bay',
      subtitleVi: 'Luyện nghe thông báo cổng bay và thủ tục',
      tracks: [
        { speaker: 'Agent', target: 'May I see your passport and ticket, please?', vi: 'Cho tôi xem hộ chiếu và vé của bạn nhé.' },
        { speaker: 'Traveler', target: 'Sure. Could I have a window seat?', vi: 'Chắc chắn rồi. Cho tôi ghế cửa sổ được không?' },
        { speaker: 'Agent', target: 'Of course! Here is your boarding pass. Boarding starts at Gate 9.', vi: 'Được chứ! Thẻ lên máy bay đây. Bắt đầu lên máy bay ở Cổng 9.' },
      ],
      roleplay: [
        {
          npcTarget: 'Welcome! Do you have a reservation with us tonight?',
          npcVi: 'Chào mừng! Tối nay bạn có đặt phòng trước với chúng tôi không?',
          promptVi: 'Xác nhận bạn có đặt phòng trước:',
          options: [
            { target: 'Yes, I have a reservation under my name.', vi: 'Có, tôi có đặt phòng dưới tên mình.', correct: true },
            { target: 'No, I already checked out this morning.', vi: 'Không, tôi đã trả phòng từ sáng nay rồi.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 6,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Chỉ đường, Phố xá & Phương tiện',
    subtitle: 'Hỏi đường, đi tàu điện ngầm và mô tả vị trí các địa điểm',
    grammar: {
      title: 'Giới từ chỉ vị trí & Câu mệnh lệnh chỉ đường',
      formula: 'Go straight · Turn left/right · Next to · Across from · Between A and B',
      explainVi: 'Khi chỉ đường, dùng trực tiếp động từ nguyên thể đứng đầu câu (Go straight, Turn left at the corner).',
      vsVietnameseVi: 'Rất gần tiếng Việt ("Đi thẳng", "Rẽ trái"), chỉ cần nhớ cặp giới từ "next to" (bên cạnh) và "across from" (đối diện).',
      commonMistakeVi: 'Thiếu "to" trong "next to": sai "next the bank" → đúng "next to the bank".',
      example: { target: 'Turn left at the corner, and the museum is next to the park.', phonetic: '/tɜːrn left æt ðə ˈkɔːrnər, ænd ðə mjuˈziːəm ɪz nekst tuː ðə pɑːrk/', vi: 'Rẽ trái ở góc phố, bảo tàng nằm ngay cạnh công viên.' },
    },
    extraGrammars: [
      {
        grammarId: 'en-comparatives-system',
        title: 'Hệ thống so sánh (-er / more · -est / the most · as...as)',
        formula: 'Ngắn: adj-er than / the adj-est  |  Dài: more adj than / the most adj  |  Bằng: as + adj + as',
        explainVi: 'Tính từ ngắn (1 âm tiết) thêm -er/-est (faster, the fastest); tính từ dài dùng more/the most (more convenient, the most convenient). Nhớ 3 ngoại lệ vàng: good → better → the best, bad → worse → the worst, far → farther → the farthest.',
        vsVietnameseVi: 'Tiếng Việt chỉ ghép chữ "hơn" hoặc "nhất" sau mọi tính từ, còn tiếng Anh phân biệt tính từ ngắn/dài và luôn bắt buộc có "the" trước so sánh nhất.',
        commonMistakeVi: 'Quên "the" trước so sánh nhất hoặc ghép kép: sai "more better" và "best route" → đúng "better" và "the best route".',
        processabilityStage: 2,
        productionPromptVi: 'Tự viết 1 câu so sánh hai phương tiện di chuyển bằng "-er than / more ... than" hoặc "as ... as".',
        grammarMustMatchRe: '\\b(faster|cheaper|closer|better|worse|more\\s+\\w+\\s+than|the\\s+most|the\\s+best|as\\s+\\w+\\s+as)\\b',
        example: { target: 'The subway is faster than the bus during rush hour.', phonetic: '/ðə ˈsʌbweɪ ɪz ˈfæstər ðæn ðə bʌs ˈdjʊrɪŋ rʌʃ ˈaʊər/', vi: 'Tàu điện ngầm nhanh hơn xe buýt vào giờ cao điểm.' },
        examples: [
          { target: 'The subway is faster than the bus during rush hour.', phonetic: '/ðə ˈsʌbweɪ ɪz ˈfæstər ðæn ðə bʌs ˈdjʊrɪŋ rʌʃ ˈaʊər/', vi: 'Tàu điện ngầm nhanh hơn xe buýt vào giờ cao điểm.' },
          { target: 'Walking is the healthiest way, and it is as cheap as riding a bike.', phonetic: '/ˈwɔːkɪŋ ɪz ðə ˈhelθiəst weɪ, ænd ɪt ɪz æz tʃiːp æz ˈraɪdɪŋ ə baɪk/', vi: 'Đi bộ là cách khỏe mạnh nhất, và rẻ ngang đi xe đạp.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'en-p6-1',
        frame: 'The café is next ___ the library.',
        promptVi: 'Chọn giới từ đúng đi cùng "next":',
        choices: [
          { text: 'to', sub: '/tuː/', vi: 'next to = bên cạnh' },
          { text: 'on', sub: '/ɑːn/', vi: 'ở trên' },
          { text: 'at', sub: '/æt/', vi: 'tại' },
        ],
        answer: 'to',
        exampleTarget: 'The café is next to the library.',
        exampleVi: 'Quán cà phê nằm ngay cạnh thư viện.',
      },
    ],
    words: makeWords(6, [
      ['straight', '/streɪt/', 'đi thẳng', 'Go straight for two blocks.', 'Đi thẳng hai dãy nhà.'],
      ['turn left', '/tɜːrn left/', 'rẽ trái', 'Turn left at the traffic light.', 'Rẽ trái ở đèn giao thông.'],
      ['turn right', '/tɜːrn raɪt/', 'rẽ phải', 'Turn right after the bridge.', 'Rẽ phải sau cây cầu.'],
      ['corner', '/ˈkɔːrnər/', 'góc phố', 'There is a bakery on the corner.', 'Có một tiệm bánh ở góc phố.'],
      ['subway', '/ˈsʌbweɪ/', 'tàu điện ngầm', 'Taking the subway is fast and cheap.', 'Đi tàu điện ngầm nhanh và rẻ.'],
      ['bus stop', '/bʌs stɑːp/', 'trạm xe buýt', 'Where is the nearest bus stop?', 'Trạm xe buýt gần nhất ở đâu?'],
      ['bridge', '/brɪdʒ/', 'cây cầu', 'Walk across the stone bridge.', 'Đi bộ qua cây cầu đá.'],
      ['next to', '/nekst tuː/', 'bên cạnh', 'The pharmacy is next to the hotel.', 'Hiệu thuốc nằm ngay cạnh khách sạn.'],
      ['across from', '/əˈkrɔːs frʌm/', 'đối diện', 'The bank is across from the station.', 'Ngân hàng đối diện nhà ga.'],
      ['museum', '/mjuˈziːəm/', 'bảo tàng', 'The British Museum is free to enter.', 'Bảo tàng Anh miễn phí vé vào cửa.'],
      ['map', '/mæp/', 'bản đồ', 'Let me check the map on my phone.', 'Để tôi xem bản đồ trên điện thoại.'],
      ['traffic', '/ˈtræfɪk/', 'giao thông', 'The traffic is heavy at five p.m.', 'Giao thông lúc 5 giờ chiều rất đông.'],
    ]),
    story: {
      unitId: 6,
      title: 'Tìm đường tới Bảo tàng Anh',
      subtitleVi: 'Nghe và làm theo chỉ dẫn đường phố thực tế',
      lines: [
        { speaker: 'Nam', target: 'Excuse me, how can I get to the museum?', vi: 'Xin lỗi, làm sao để tôi đi tới bảo tàng ạ?' },
        { speaker: 'Local', target: 'It is easy! Go straight for two blocks and turn right at the corner.', vi: 'Dễ lắm! Đi thẳng hai dãy nhà rồi rẽ phải ở góc phố.' },
        { speaker: 'Nam', target: 'Is it far from here?', vi: 'Từ đây có xa không ạ?' },
        { speaker: 'Local', target: 'No, about five minutes on foot. It is across from the coffee shop.', vi: 'Không, đi bộ khoảng 5 phút thôi. Nó đối diện quán cà phê.' },
      ],
      questions: [
        {
          id: 'en-s6-q1',
          q: 'Bảo tàng nằm ở vị trí nào?',
          options: ['Cách 30 phút đi xe', 'Đối diện quán cà phê, đi bộ khoảng 5 phút', 'Ngay cạnh sân bay'],
          answer: 1,
          explainVi: '"About five minutes on foot. It is across from the coffee shop."',
        },
      ],
    },
    radio: {
      unitId: 6,
      title: 'Radio Tập 6 · Hỏi đường đi tàu điện ngầm',
      subtitleVi: 'Luyện nghe hướng dẫn chuyển tuyến tàu',
      tracks: [
        { speaker: 'Tourist', target: 'Excuse me, where is the nearest subway station?', vi: 'Xin lỗi, ga tàu điện ngầm gần nhất ở đâu?' },
        { speaker: 'Guide', target: 'Walk straight past the bridge, then turn left.', vi: 'Đi thẳng qua cây cầu, sau đó rẽ trái.' },
        { speaker: 'Tourist', target: 'Thank you so much! Have a nice day.', vi: 'Cảm ơn nhiều lắm! Chúc một ngày tốt lành.' },
      ],
      roleplay: [
        {
          npcTarget: 'Excuse me, is the bank near here?',
          npcVi: 'Xin lỗi, ngân hàng có gần đây không?',
          promptVi: 'Chỉ đường: đi thẳng rồi rẽ phải, nó ở bên cạnh khách sạn:',
          options: [
            { target: 'Go straight and turn right. It is next to the hotel.', vi: 'Đi thẳng rồi rẽ phải. Nó nằm cạnh khách sạn.', correct: true },
            { target: 'My luggage is heavy.', vi: 'Hành lý của tôi nặng.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 7,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Sức khỏe, Bác sĩ & Thời tiết',
    subtitle: 'Diễn đạt triệu chứng khi ốm, lời khuyên should và nói về thời tiết',
    grammar: {
      title: 'Đưa lời khuyên với "should / shouldn\'t"',
      formula: 'S + should / shouldn\'t + V (nguyên thể)',
      explainVi: 'Dùng "should" (nên) và "shouldn\'t" (không nên) để khuyên ai đó làm gì; động từ sau đó luôn ở dạng nguyên thể.',
      vsVietnameseVi: 'Giống hệt chữ "nên / không nên" trong tiếng Việt.',
      commonMistakeVi: 'Sai "You should to rest" → Đúng "You should rest".',
      example: { target: 'You should drink warm water and take a rest.', phonetic: '/juː ʃʊd drɪŋk wɔːrm ˈwɔːtər ænd teɪk ə rest/', vi: 'Bạn nên uống nước ấm và nghỉ ngơi.' },
    },
    patterns: [
      {
        id: 'en-p7-1',
        frame: 'You have a fever. You ___ see a doctor.',
        promptVi: 'Chọn động từ khuyết thiếu phù hợp để đưa lời khuyên:',
        choices: [
          { text: 'should', sub: '/ʃʊd/', vi: 'nên' },
          { text: 'are', sub: '/ɑːr/', vi: 'là' },
          { text: 'does', sub: '/dʌz/', vi: 'trợ động từ' },
        ],
        answer: 'should',
        exampleTarget: 'You have a fever. You should see a doctor.',
        exampleVi: 'Bạn bị sốt rồi. Bạn nên đi khám bác sĩ.',
      },
    ],
    words: makeWords(7, [
      ['headache', '/ˈhedeɪk/', 'đau đầu', 'I have a terrible headache today.', 'Hôm nay tôi bị đau đầu kinh khủng.'],
      ['fever', '/ˈfiːvər/', 'cơn sốt', 'She has a mild fever.', 'Cô ấy bị sốt nhẹ.'],
      ['medicine', '/ˈmedɪsən/', 'thuốc uống', 'Take this medicine after meals.', 'Uống thuốc này sau bữa ăn.'],
      ['doctor', '/ˈdɑːktər/', 'bác sĩ', 'You should visit the doctor soon.', 'Bạn nên đi khám bác sĩ sớm.'],
      ['rest', '/rest/', 'nghỉ ngơi', 'Get plenty of rest tonight.', 'Tối nay hãy nghỉ ngơi thật nhiều nhé.'],
      ['sunny', '/ˈsʌni/', 'có nắng', 'It is warm and sunny outside.', 'Ngoài trời ấm áp và có nắng.'],
      ['rainy', '/ˈreɪni/', 'có mưa', 'London is often rainy in autumn.', 'London thường có mưa vào mùa thu.'],
      ['umbrella', '/ʌmˈbrelə/', 'cái ô / dù', 'Do not forget your umbrella!', 'Đừng quên mang theo ô nhé!'],
      ['cold', '/koʊld/', 'lạnh / cảm lạnh', 'Wear a coat because it is cold.', 'Mặc áo khoác vào vì trời lạnh đấy.'],
      ['temperature', '/ˈtemprətʃər/', 'nhiệt độ', 'The temperature dropped to ten degrees.', 'Nhiệt độ giảm xuống 10 độ.'],
      ['healthy', '/ˈhelθi/', 'khỏe mạnh', 'Eating vegetables keeps you healthy.', 'Ăn rau giúp bạn khỏe mạnh.'],
      ['exercise', '/ˈeksərsaɪz/', 'tập thể dục', 'I exercise three times a week.', 'Tôi tập thể dục ba lần một tuần.'],
    ]),
    story: {
      unitId: 7,
      title: 'Cơn mưa bất chợt ở London',
      subtitleVi: 'Luyện từ vựng thời tiết và lời khuyên sức khỏe',
      lines: [
        { speaker: 'Emma', target: 'It looks rainy today. Did you bring an umbrella?', vi: 'Hôm nay trời có vẻ sắp mưa. Bạn có mang ô không?' },
        { speaker: 'Minh', target: 'Oh no, I forgot it! And I have a slight headache.', vi: 'Ôi không, mình quên mất! Mà mình cũng hơi đau đầu nữa.' },
        { speaker: 'Emma', target: 'You can share my umbrella. You should drink hot tea and rest.', vi: 'Dùng chung ô với mình đi. Bạn nên uống trà nóng và nghỉ ngơi.' },
      ],
      questions: [
        {
          id: 'en-s7-q1',
          q: 'Emma khuyên Minh nên làm gì?',
          options: ['Đi chạy bộ', 'Uống trà nóng và nghỉ ngơi', 'Đi mua đồng hồ'],
          answer: 1,
          explainVi: '"You should drink hot tea and rest."',
        },
      ],
    },
    radio: {
      unitId: 7,
      title: 'Radio Tập 7 · Phòng khám sức khỏe',
      subtitleVi: 'Hội thoại khám bệnh và dặn dò uống thuốc',
      tracks: [
        { speaker: 'Doctor', target: 'What seems to be the problem today?', vi: 'Hôm nay bạn cảm thấy khó chịu ở đâu?' },
        { speaker: 'Patient', target: 'I have a fever and a sore throat since yesterday.', vi: 'Tôi bị sốt và đau họng từ hôm qua.' },
        { speaker: 'Doctor', target: 'Take this medicine twice a day and get plenty of rest.', vi: 'Uống thuốc này ngày hai lần và nghỉ ngơi nhiều nhé.' },
      ],
      roleplay: [
        {
          npcTarget: 'You look tired today. Are you feeling okay?',
          npcVi: 'Hôm nay trông bạn hơi mệt. Bạn thấy ổn không?',
          promptVi: 'Nói bạn hơi đau đầu và sẽ nghỉ sớm:',
          options: [
            { target: 'I have a headache, so I should rest early tonight.', vi: 'Mình bị đau đầu nên tối nay mình nên nghỉ sớm.', correct: true },
            { target: 'Turn left at the corner.', vi: 'Rẽ trái ở góc phố.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 8,
    stage: 2,
    levelBadge: 'Chặng 2',
    title: 'Sở thích, Phim ảnh & Cuối tuần',
    subtitle: 'Rủ bạn đi chơi, nói về kế hoạch tương lai với "be going to"',
    grammar: {
      title: 'Dự định tương lai gần "be going to + V"',
      formula: 'S + am/is/are + going to + V (nguyên thể)',
      explainVi: 'Dùng "be going to" khi bạn đã lên kế hoạch hoặc dự định sẵn cho cuối tuần / tương lai gần.',
      vsVietnameseVi: 'Tương đương "định sẽ / sắp sửa" trong tiếng Việt.',
      commonMistakeVi: 'Quên to-be: sai "I going to watch a movie" → đúng "I am going to watch a movie".',
      example: { target: 'We are going to watch a movie this Saturday.', phonetic: '/wiː ɑːr ˈɡoʊɪŋ tuː wɑːtʃ ə ˈmuːvi ðɪs ˈsætərdeɪ/', vi: 'Thứ Bảy này chúng tôi dự định đi xem phim.' },
    },
    patterns: [
      {
        id: 'en-p8-1',
        frame: 'What are you ___ to do this weekend?',
        promptVi: 'Hoàn thành câu hỏi kế hoạch cuối tuần:',
        choices: [
          { text: 'going', sub: '/ˈɡoʊɪŋ/', vi: 'be going to = dự định' },
          { text: 'go', sub: '/ɡoʊ/', vi: 'đi' },
          { text: 'went', sub: '/went/', vi: 'đã đi' },
        ],
        answer: 'going',
        exampleTarget: 'What are you going to do this weekend?',
        exampleVi: 'Cuối tuần này bạn dự định làm gì?',
      },
    ],
    words: makeWords(8, [
      ['weekend', '/ˈwiːkend/', 'cuối tuần', 'Have a wonderful weekend!', 'Chúc cuối tuần thật vui nhé!'],
      ['movie', '/ˈmuːvi/', 'bộ phim', 'Let us watch an action movie.', 'Chúng ta xem phim hành động đi.'],
      ['concert', '/ˈkɑːnsərt/', 'buổi hòa nhạc', 'She is going to a live concert.', 'Cô ấy sắp đi xem hòa nhạc trực tiếp.'],
      ['photography', '/fəˈtɑːɡrəfi/', 'nhiếp ảnh', 'Photography is my favorite hobby.', 'Nhiếp ảnh là sở thích yêu thích nhất của tôi.'],
      ['travel', '/ˈtrævəl/', 'du lịch', 'I love to travel with friends.', 'Tôi thích đi du lịch cùng bạn bè.'],
      ['hike', '/haɪk/', 'đi bộ leo núi', 'We plan to hike in the hills.', 'Chúng tôi dự định đi leo đồi.'],
      ['invite', '/ɪnˈvaɪt/', 'mời', 'Thank you for inviting me!', 'Cảm ơn đã mời tôi!'],
      ['free time', '/friː taɪm/', 'thời gian rảnh', 'What do you do in your free time?', 'Lúc rảnh bạn thường làm gì?'],
      ['exciting', '/ɪkˈsaɪtɪŋ/', 'thú vị / hào hứng', 'That sounds really exciting!', 'Nghe thú vị thật đấy!'],
      ['relax', '/rɪˈlæks/', 'thư giãn', 'I just want to relax at home.', 'Tôi chỉ muốn thư giãn ở nhà.'],
      ['guitar', '/ɡɪˈtɑːr/', 'đàn guitar', 'He plays the guitar very well.', 'Anh ấy chơi đàn guitar rất giỏi.'],
      ['picnic', '/ˈpɪknɪk/', 'dã ngoại', 'Let us have a picnic by the lake.', 'Chúng ta đi dã ngoại bên hồ nhé.'],
    ]),
    story: {
      unitId: 8,
      title: 'Kế hoạch dã ngoại cuối tuần',
      subtitleVi: 'Rủ bạn bè cùng đi công viên và xem phim',
      lines: [
        { speaker: 'Oliver', target: 'What are you going to do this weekend?', vi: 'Cuối tuần này bạn dự định làm gì?' },
        { speaker: 'An', target: 'I am going to have a picnic by the lake on Saturday.', vi: 'Thứ Bảy mình định đi dã ngoại bên hồ.' },
        { speaker: 'Oliver', target: 'That sounds exciting! Can I bring my guitar?', vi: 'Nghe thú vị quá! Mình mang đàn guitar theo được không?' },
        { speaker: 'An', target: 'Of course! You are always invited.', vi: 'Chắc chắn rồi! Bạn luôn được chào đón.' },
      ],
      questions: [
        {
          id: 'en-s8-q1',
          q: 'Oliver muốn mang thứ gì đi dã ngoại?',
          options: ['Máy ảnh', 'Đàn guitar', 'Cây ô'],
          answer: 1,
          explainVi: '"Can I bring my guitar?"',
        },
      ],
    },
    radio: {
      unitId: 8,
      title: 'Radio Tập 8 · Trò chuyện về sở thích',
      subtitleVi: 'Luyện nghe cách hỏi và đáp tự nhiên về thời gian rảnh',
      tracks: [
        { speaker: 'Host', target: 'What do you enjoy doing in your free time?', vi: 'Bạn thích làm gì vào thời gian rảnh?' },
        { speaker: 'Guest', target: 'I love photography and hiking in the mountains.', vi: 'Mình thích chụp ảnh và đi bộ leo núi.' },
        { speaker: 'Host', target: 'Sounds like a great way to relax!', vi: 'Nghe như một cách thư giãn tuyệt vời!' },
      ],
      roleplay: [
        {
          npcTarget: 'Are you free this Sunday afternoon?',
          npcVi: 'Chiều Chủ Nhật này bạn có rảnh không?',
          promptVi: 'Nói bạn rảnh và rủ đi xem phim:',
          options: [
            { target: 'Yes, I am free! Let us watch a movie together.', vi: 'Có, mình rảnh! Cùng đi xem phim nhé.', correct: true },
            { target: 'My passport is at the hotel.', vi: 'Hộ chiếu của tôi ở khách sạn.', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 3 · CEFR B1 — CÔNG SỞ, CÔNG NGHỆ & KỂ CHUYỆN
  // =========================================================================
  {
    id: 9,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Công việc, Văn phòng & Sự nghiệp',
    subtitle: 'Trao đổi deadline, lịch họp, đồng nghiệp và phỏng vấn xin việc',
    grammar: {
      title: 'Thì Hiện tại hoàn thành (Present Perfect)',
      formula: 'S + have / has + V3 (Past Participle)',
      explainVi: 'Dùng Hiện tại hoàn thành cho hành động vừa xong, kinh nghiệm sống hoặc việc bắt đầu trong quá khứ kéo dài đến hiện tại.',
      vsVietnameseVi: 'Tương đương "đã ... rồi" hoặc "đã làm được bao lâu" trong tiếng Việt.',
      commonMistakeVi: 'Dùng nhầm Quá khứ đơn với "since / for": sai "I work here since 2022" → đúng "I have worked here since 2022".',
      example: { target: 'I have finished the report before the deadline.', phonetic: '/aɪ hæv ˈfɪnɪʃt ðə rɪˈpɔːrt bɪˈfɔːr ðə ˈdedlaɪn/', vi: 'Tôi đã hoàn thành báo cáo trước hạn chót.' },
    },
    patterns: [
      {
        id: 'en-p9-1',
        frame: 'She ___ worked at this company for three years.',
        promptVi: 'Chọn trợ động từ đúng cho chủ ngữ "She" ở Hiện tại hoàn thành:',
        choices: [
          { text: 'has', sub: '/hæz/', vi: 'đi với he/she/it' },
          { text: 'have', sub: '/hæv/', vi: 'đi với I/you/we/they' },
          { text: 'is', sub: '/ɪz/', vi: 'to-be' },
        ],
        answer: 'has',
        exampleTarget: 'She has worked at this company for three years.',
        exampleVi: 'Cô ấy đã làm việc tại công ty này được ba năm.',
      },
    ],
    words: makeWords(9, [
      ['deadline', '/ˈdedlaɪn/', 'hạn chót', 'We must meet the Friday deadline.', 'Chúng ta phải kịp hạn chót thứ Sáu.'],
      ['colleague', '/ˈkɑːliːɡ/', 'đồng nghiệp', 'My colleagues are very supportive.', 'Đồng nghiệp của tôi rất hay giúp đỡ.'],
      ['meeting', '/ˈmiːtɪŋ/', 'cuộc họp', 'The team meeting starts at ten.', 'Cuộc họp nhóm bắt đầu lúc 10 giờ.'],
      ['project', '/ˈprɑːdʒekt/', 'dự án', 'We launched a new design project.', 'Chúng tôi đã khởi động một dự án thiết kế mới.'],
      ['schedule', '/ˈskedʒuːl/', 'lịch trình', 'Let me check my schedule first.', 'Để tôi kiểm tra lịch trình trước đã.'],
      ['interview', '/ˈɪntərvjuː/', 'buổi phỏng vấn', 'She prepared well for her job interview.', 'Cô ấy chuẩn bị rất kỹ cho buổi phỏng vấn.'],
      ['experience', '/ɪkˈspɪriəns/', 'kinh nghiệm', 'He has five years of experience.', 'Anh ấy có năm năm kinh nghiệm.'],
      ['report', '/rɪˈpɔːrt/', 'báo cáo', 'Please send the weekly report by email.', 'Vui lòng gửi báo cáo tuần qua email.'],
      ['manager', '/ˈmænɪdʒər/', 'quản lý', 'I will discuss this with my manager.', 'Tôi sẽ trao đổi việc này với quản lý.'],
      ['salary', '/ˈsæləri/', 'mức lương', 'They offered a competitive salary.', 'Họ đề nghị một mức lương cạnh tranh.'],
      ['feedback', '/ˈfiːdbæk/', 'phản hồi / góp ý', 'Thank you for your constructive feedback.', 'Cảm ơn những góp ý xây dựng của bạn.'],
      ['promote', '/prəˈmoʊt/', 'thăng chức / quảng bá', 'She got promoted to senior designer.', 'Cô ấy đã được thăng chức nhà thiết kế cao cấp.'],
    ]),
    story: {
      unitId: 9,
      title: 'Buổi họp sáng thứ Hai',
      subtitleVi: 'Cập nhật tiến độ dự án với quản lý bằng Hiện tại hoàn thành',
      lines: [
        { speaker: 'Manager', target: 'Good morning! Have you finished the client report yet?', vi: 'Chào buổi sáng! Bạn đã làm xong báo cáo khách hàng chưa?' },
        { speaker: 'Huy', target: 'Yes, I have just sent it to your inbox.', vi: 'Dạ rồi, em vừa gửi vào hộp thư của anh ạ.' },
        { speaker: 'Manager', target: 'Awesome! Let us review the schedule before the afternoon meeting.', vi: 'Tuyệt vời! Chúng ta cùng rà lại lịch trước buổi họp chiều nhé.' },
      ],
      questions: [
        {
          id: 'en-s9-q1',
          q: 'Huy đã làm gì với bản báo cáo khách hàng?',
          options: ['Chưa bắt đầu', 'Vừa gửi vào hộp thư của quản lý', 'Hẹn tuần sau mới nộp'],
          answer: 1,
          explainVi: '"I have just sent it to your inbox."',
        },
      ],
    },
    radio: {
      unitId: 9,
      title: 'Radio Tập 9 · Phỏng vấn việc làm',
      subtitleVi: 'Nghe mẫu trả lời câu hỏi kinh nghiệm chuyên nghiệp',
      tracks: [
        { speaker: 'Interviewer', target: 'How long have you worked in software design?', vi: 'Bạn đã làm trong lĩnh vực thiết kế phần mềm bao lâu rồi?' },
        { speaker: 'Candidate', target: 'I have worked in this field for four years and led two major projects.', vi: 'Tôi đã làm trong ngành 4 năm và dẫn dắt 2 dự án lớn.' },
        { speaker: 'Interviewer', target: 'Impressive! We really value teamwork and clear feedback.', vi: 'Ấn tượng đấy! Chúng tôi rất coi trọng làm việc nhóm và phản hồi rõ ràng.' },
      ],
      roleplay: [
        {
          npcTarget: 'Can we move our meeting to three o\'clock?',
          npcVi: 'Chúng ta có thể dời cuộc họp sang 3 giờ được không?',
          promptVi: 'Nói bạn đã kiểm tra lịch và 3 giờ rất phù hợp:',
          options: [
            { target: 'I checked my schedule, and three o\'clock works well for me.', vi: 'Tôi đã xem lịch, 3 giờ rất ổn với tôi.', correct: true },
            { target: 'Sorry, I have another meeting at three o\'clock.', vi: 'Xin lỗi, tôi có cuộc họp khác lúc 3 giờ.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 10,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Công nghệ, Internet & Làm việc từ xa',
    subtitle: 'Trao đổi họp trực tuyến, bảo mật tài khoản và ứng dụng số',
    grammar: {
      title: 'Câu điều kiện loại 1 (If + Hiện tại đơn, will + V)',
      formula: 'If + S + V (hiện tại đơn), S + will + V (nguyên thể)',
      explainVi: 'Diễn tả tình huống có thật có thể xảy ra ở hiện tại hoặc tương lai.',
      vsVietnameseVi: 'Giống "Nếu ... thì sẽ ...", nhưng KHÔNG dùng "will" trong vế "If"!',
      commonMistakeVi: 'Sai "If it will rain, I will stay home" → Đúng "If it rains, I will stay home".',
      example: { target: 'If the internet drops, I will reconnect right away.', phonetic: '/ɪf ði ˈɪntərnet drɑːps, aɪ wɪl ˌriːkəˈnekt raɪt əˈweɪ/', vi: 'Nếu mạng bị rớt, tôi sẽ kết nối lại ngay.' },
    },
    extraGrammars: [
      {
        grammarId: 'en-tag-questions',
        title: 'Câu hỏi đuôi (Tag Questions: isn\'t it? · don\'t you? · aren\'t I?)',
        formula: 'Vế khẳng định, trợ động từ PHỦ ĐỊNH + S?  |  Vế phủ định, trợ động từ KHẲNG ĐỊNH + S?',
        explainVi: 'Câu hỏi đuôi gắn ở cuối câu trần thuật để xác nhận thông tin hoặc kéo người nghe đồng ý. Quy tắc đảo cực: vế trước khẳng định thì đuôi phủ định, vế trước phủ định thì đuôi khẳng định. Đặc biệt: "I am ..., aren\'t I?" và câu mệnh lệnh dùng "will you?".',
        vsVietnameseVi: 'Tiếng Việt chỉ cần thêm "đúng không?" hoặc "phải không?" cho mọi câu, còn tiếng Anh phải lặp đúng trợ động từ và đại từ chủ ngữ của vế trước.',
        commonMistakeVi: 'Dùng "right?" cho mọi tình huống hoặc quên đảo cực: sai "You work remotely, do you?" → đúng "You work remotely, don\'t you?".',
        processabilityStage: 3,
        productionPromptVi: 'Tự đặt 1 câu hỏi đuôi xác nhận thông tin công việc/công nghệ có đảo cực trợ động từ.',
        grammarMustMatchRe: ',\\s*(isn\'t|aren\'t|don\'t|doesn\'t|didn\'t|won\'t|can\'t|is|are|do|does|did|will|can)\\s+(it|you|he|she|we|they|I)\\?',
        example: { target: 'This video call is clear, isn\'t it?', phonetic: '/ðɪs ˈvɪdioʊ kɔːl ɪz klɪr, ˈɪzənt ɪt/', vi: 'Cuộc gọi video này rõ nét lắm, đúng không?' },
        examples: [
          { target: 'This video call is clear, isn\'t it?', phonetic: '/ðɪs ˈvɪdioʊ kɔːl ɪz klɪr, ˈɪzənt ɪt/', vi: 'Cuộc gọi video này rõ nét lắm, đúng không?' },
          { target: 'You don\'t share your password, do you?', phonetic: '/juː doʊnt ʃer jʊr ˈpæswɜːrd, duː juː/', vi: 'Bạn không chia sẻ mật khẩu của mình đâu, phải không?' },
        ],
      },
    ],
    patterns: [
      {
        id: 'en-p10-1',
        frame: 'If you ___ your password, click reset.',
        promptVi: 'Chọn động từ ở Hiện tại đơn cho vế điều kiện "If":',
        choices: [
          { text: 'forget', sub: '/fərˈɡet/', vi: 'quên' },
          { text: 'will forget', sub: '/wɪl fərˈɡet/', vi: 'không dùng will sau If' },
          { text: 'forgot', sub: '/fərˈɡɑːt/', vi: 'quá khứ' },
        ],
        answer: 'forget',
        exampleTarget: 'If you forget your password, click reset.',
        exampleVi: 'Nếu bạn quên mật khẩu, hãy bấm đặt lại.',
      },
    ],
    words: makeWords(10, [
      ['connection', '/kəˈnekʃən/', 'kết nối mạng', 'My internet connection is stable today.', 'Kết nối mạng hôm nay của tôi rất ổn định.'],
      ['password', '/ˈpæswɜːrd/', 'mật khẩu', 'Use a strong password for safety.', 'Hãy dùng mật khẩu mạnh để bảo mật.'],
      ['download', '/ˈdaʊnloʊd/', 'tải xuống', 'You can download the slides here.', 'Bạn có thể tải tài liệu trình chiếu ở đây.'],
      ['update', '/ʌpˈdeɪt/', 'cập nhật', 'Please update the app to the latest version.', 'Vui lòng cập nhật ứng dụng lên bản mới nhất.'],
      ['screen', '/skriːn/', 'màn hình', 'Can everyone see my shared screen?', 'Mọi người có thấy màn hình tôi chia sẻ không?'],
      ['mute', '/mjuːt/', 'tắt tiếng micro', 'Sorry, I was on mute!', 'Xin lỗi, nãy tôi quên mở mic!'],
      ['remote', '/rɪˈmoʊt/', 'từ xa', 'Many developers enjoy remote work.', 'Nhiều lập trình viên thích làm việc từ xa.'],
      ['battery', '/ˈbætəri/', 'pin thiết bị', 'My phone battery is almost empty.', 'Pin điện thoại tôi sắp hết rồi.'],
      ['backup', '/ˈbækʌp/', 'bản sao lưu', 'Always keep a cloud backup of your files.', 'Luôn giữ một bản sao lưu đám mây cho tài liệu.'],
      ['feature', '/ˈfiːtʃər/', 'tính năng', 'This learning app has a great speaking feature.', 'Ứng dụng học này có tính năng luyện nói rất hay.'],
    ]),
    story: {
      unitId: 10,
      title: 'Sự cố nhỏ trong buổi họp Zoom',
      subtitleVi: 'Các câu nói thực chiến khi họp trực tuyến quốc tế',
      lines: [
        { speaker: 'Emma', target: 'Hi Minh, can you hear me clearly?', vi: 'Chào Minh, bạn có nghe rõ mình nói không?' },
        { speaker: 'Minh', target: 'Wait a second—oh, I was on mute! Yes, I can hear you now.', vi: 'Chờ chút—ôi mình quên bật mic! Rồi, giờ mình nghe rõ rồi.' },
        { speaker: 'Emma', target: 'Great! I will share my screen so we can test the new feature.', vi: 'Tuyệt! Mình sẽ chia sẻ màn hình để tụi mình thử tính năng mới.' },
      ],
      questions: [
        {
          id: 'en-s10-q1',
          q: 'Lúc đầu vì sao Emma không nghe thấy Minh?',
          options: ['Minh hết pin', 'Minh đang tắt tiếng micro (on mute)', 'Minh chưa tải ứng dụng'],
          answer: 1,
          explainVi: '"Oh, I was on mute!" — câu kinh điển trong họp trực tuyến.',
        },
      ],
    },
    radio: {
      unitId: 10,
      title: 'Radio Tập 10 · Hỗ trợ kỹ thuật nhanh',
      subtitleVi: 'Luyện nghe tình huống xử lý lỗi mạng và sao lưu',
      tracks: [
        { speaker: 'Support', target: 'If the app freezes, please update to the newest version.', vi: 'Nếu ứng dụng bị đơ, bạn hãy cập nhật lên bản mới nhất nhé.' },
        { speaker: 'User', target: 'Will I lose my progress if I reinstall it?', vi: 'Nếu tôi cài lại có bị mất tiến độ không?' },
        { speaker: 'Support', target: 'No worries, your cloud backup saves everything automatically.', vi: 'Đừng lo, bản sao lưu đám mây tự động lưu mọi thứ rồi.' },
      ],
      roleplay: [
        {
          npcTarget: 'Can you see my slides on the screen now?',
          npcVi: 'Bây giờ bạn có thấy trang trình chiếu trên màn hình không?',
          promptVi: 'Xác nhận thấy rõ màn hình và âm thanh ổn định:',
          options: [
            { target: 'Yes, I can see your screen and the connection is clear.', vi: 'Vâng, tôi thấy màn hình và kết nối rất rõ.', correct: true },
            { target: 'I have a slight fever.', vi: 'Tôi bị sốt nhẹ.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 11,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Quan điểm, Tranh luận & Kể chuyện quá khứ',
    subtitle: 'Nêu ý kiến lịch sự, đồng tình/phản biện và kể trải nghiệm đáng nhớ',
    grammar: {
      title: 'Quá khứ đơn vs Quá khứ tiếp diễn khi kể chuyện',
      formula: 'While + S + was/were + V-ing, S + V-ed (hành động xen vào)',
      explainVi: 'Dùng Quá khứ tiếp diễn cho bối cảnh đang diễn ra, và Quá khứ đơn cho sự việc bất ngờ chen ngang.',
      vsVietnameseVi: 'Tương đương "Trong lúc tôi đang ... thì đột nhiên ...".',
      commonMistakeVi: 'Quên chia Quá khứ cho động từ bất quy tắc (go→went, see→saw, meet→met).',
      example: { target: 'While I was walking in Kyoto, I met an old friend.', phonetic: '/waɪl aɪ wəz ˈwɔːkɪŋ ɪn ˈkjoʊtoʊ, aɪ met ən oʊld frend/', vi: 'Trong lúc đang đi dạo ở Kyoto, tôi gặp một người bạn cũ.' },
    },
    extraGrammars: [
      {
        grammarId: 'en-used-to',
        title: 'Phân biệt "used to + V" (thói quen xưa) vs "be / get used to + V-ing" (quen với)',
        formula: 'Thói quen đã bỏ: S + used to + V (nguyên thể)  |  Quen với việc gì: S + be/get used to + V-ing / Danh từ',
        explainVi: 'Dùng "used to + V nguyên thể" kể thói quen trước đây nay không còn làm nữa. Ngược lại, "be/get used to + V-ing" diễn tả việc bản thân đã quen hoặc đang dần quen với một hoàn cảnh mới.',
        vsVietnameseVi: 'Tiếng Việt tách rõ hai cụm "đã từng" và "quen với", còn tiếng Anh nhìn gần giống hệt nhau nên chỉ cần nhìn có "be/get" phía trước hay không là phân biệt được ngay.',
        commonMistakeVi: 'Dùng V nguyên thể sau "be used to": sai "I am used to wake up early" → đúng "I am used to waking up early" (vì "to" ở đây là giới từ).',
        processabilityStage: 3,
        productionPromptVi: 'Tự viết 1 câu kể thói quen cũ dùng "used to + V" hoặc việc bạn đã quen làm bằng "am used to + V-ing".',
        grammarMustMatchRe: '\\b(used to\\s+[a-z]+|(am|is|are|was|were|get|got)\\s+used to\\s+[a-z]+ing)\\b',
        example: { target: 'I used to live in a small town, but now I am used to city life.', phonetic: '/aɪ juːst tuː lɪv ɪn ə smɔːl taʊn, bʌt naʊ aɪ æm juːst tuː ˈsɪti laɪf/', vi: 'Trước đây tôi từng sống ở thị trấn nhỏ, nhưng giờ tôi đã quen với cuộc sống thành phố.' },
        examples: [
          { target: 'I used to live in a small town, but now I am used to city life.', phonetic: '/aɪ juːst tuː lɪv ɪn ə smɔːl taʊn, bʌt naʊ aɪ æm juːst tuː ˈsɪti laɪf/', vi: 'Trước đây tôi từng sống ở thị trấn nhỏ, nhưng giờ tôi đã quen với cuộc sống thành phố.' },
          { target: 'She got used to speaking in public after joining the debate club.', phonetic: '/ʃiː ɡɑːt juːst tuː ˈspiːkɪŋ ɪn ˈpʌblɪk ˈæftər ˈdʒɔɪnɪŋ ðə dɪˈbeɪt klʌb/', vi: 'Cô ấy đã quen nói trước đám đông sau khi tham gia câu lạc bộ tranh biện.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'en-p11-1',
        frame: 'In my ___, learning every day beats cramming.',
        promptVi: 'Hoàn thành cụm mở đầu nêu quan điểm "Theo ý kiến của tôi":',
        choices: [
          { text: 'opinion', sub: '/əˈpɪnjən/', vi: 'ý kiến / quan điểm' },
          { text: 'luggage', sub: '/ˈlʌɡɪdʒ/', vi: 'hành lý' },
          { text: 'receipt', sub: '/rɪˈsiːt/', vi: 'biên lai' },
        ],
        answer: 'opinion',
        exampleTarget: 'In my opinion, learning every day beats cramming.',
        exampleVi: 'Theo ý kiến của tôi, học đều mỗi ngày hiệu quả hơn học nhồi.',
      },
    ],
    words: makeWords(11, [
      ['opinion', '/əˈpɪnjən/', 'ý kiến / quan điểm', 'In my opinion, practice makes perfect.', 'Theo ý kiến tôi, luyện tập tạo nên sự hoàn hảo.'],
      ['agree', '/əˈɡriː/', 'đồng ý', 'I completely agree with your point.', 'Tôi hoàn toàn đồng ý với luận điểm của bạn.'],
      ['disagree', '/ˌdɪsəˈɡriː/', 'không đồng tình', 'I respectfully disagree on this detail.', 'Tôi xin phép có ý kiến khác về chi tiết này.'],
      ['however', '/haʊˈevər/', 'tuy nhiên', 'It was difficult; however, we succeeded.', 'Việc đó khó; tuy nhiên chúng tôi đã thành công.'],
      ['although', '/ɔːlˈðoʊ/', 'mặc dù', 'Although it rained, we enjoyed the trip.', 'Mặc dù trời mưa, chúng tôi vẫn rất thích chuyến đi.'],
      ['memorable', '/ˈmemərəbəl/', 'đáng nhớ', 'That summer was truly memorable.', 'Mùa hè đó thực sự rất đáng nhớ.'],
      ['realize', '/ˈriːəlaɪz/', 'nhận ra', 'I suddenly realized my mistake.', 'Tôi chợt nhận ra lỗi sai của mình.'],
      ['improve', '/ɪmˈpruːv/', 'cải thiện', 'Daily listening improved my accent.', 'Nghe mỗi ngày đã cải thiện giọng phát âm của tôi.'],
      ['advantage', '/ədˈvæntɪdʒ/', 'lợi thế', 'Knowing three languages is a huge advantage.', 'Biết ba ngoại ngữ là lợi thế cực lớn.'],
      ['reason', '/ˈriːzən/', 'lý do', 'That is the main reason I moved here.', 'Đó là lý do chính tôi chuyển đến đây.'],
    ]),
    story: {
      unitId: 11,
      title: 'Tranh luận nhỏ về cách học ngoại ngữ',
      subtitleVi: 'Cách đưa quan điểm và phản biện văn minh bằng tiếng Anh Chặng 3',
      lines: [
        { speaker: 'Oliver', target: 'In my opinion, watching movies is the best way to learn English.', vi: 'Theo mình, xem phim là cách học tiếng Anh tốt nhất.' },
        { speaker: 'Lan', target: 'I agree it helps listening; however, speaking aloud every day is also essential.', vi: 'Mình đồng ý nó giúp luyện nghe; tuy nhiên nói thành tiếng mỗi ngày cũng thiết yếu.' },
        { speaker: 'Oliver', target: 'Good point! Combining both gives the biggest advantage.', vi: 'Ý hay đấy! Kết hợp cả hai mang lại lợi thế lớn nhất.' },
      ],
      questions: [
        {
          id: 'en-s11-q1',
          q: 'Lan bổ sung yếu tố quan trọng nào bên cạnh việc xem phim?',
          options: ['Chỉ học ngữ pháp', 'Nói thành tiếng mỗi ngày', 'Ngủ 10 tiếng'],
          answer: 1,
          explainVi: '"Speaking aloud every day is also essential."',
        },
      ],
    },
    radio: {
      unitId: 11,
      title: 'Radio Tập 11 · Kỷ niệm du học đáng nhớ',
      subtitleVi: 'Luyện nghe kể chuyện kết hợp Quá khứ tiếp diễn',
      tracks: [
        { speaker: 'Host', target: 'What was your most memorable moment abroad?', vi: 'Khoảnh khắc đáng nhớ nhất khi ở nước ngoài của bạn là gì?' },
        { speaker: 'Guest', target: 'While I was ordering coffee, I realized I understood every single word!', vi: 'Trong lúc đang gọi cà phê, mình chợt nhận ra mình hiểu từng chữ một!' },
      ],
      roleplay: [
        {
          npcTarget: 'Do you think remote work is better than working in an office?',
          npcVi: 'Bạn có nghĩ làm việc từ xa tốt hơn làm ở văn phòng không?',
          promptVi: 'Nêu quan điểm cân bằng dùng "In my opinion" và "however":',
          options: [
            { target: 'In my opinion, remote work saves time; however, office days build teamwork.', vi: 'Theo tôi làm từ xa tiết kiệm thời gian; tuy nhiên lên văn phòng giúp gắn kết đội nhóm.', correct: true },
            { target: 'Check-out is at noon.', vi: 'Trả phòng lúc 12 giờ trưa.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 12,
    stage: 3,
    levelBadge: 'Chặng 3',
    title: 'Văn hóa, Lễ hội & Đời sống Xã hội',
    subtitle: 'Giới thiệu văn hóa Việt Nam, ẩm thực và phong tục với bạn quốc tế',
    grammar: {
      title: 'Câu bị động cơ bản (Passive Voice)',
      formula: 'S + is/are/was/were + V3 (+ by ...)',
      explainVi: 'Rất hay dùng khi giới thiệu món ăn, lễ hội hoặc công trình văn hóa (is celebrated, is made from, was built).',
      vsVietnameseVi: 'Tương đương "được tổ chức / được làm từ / được xây dựng".',
      commonMistakeVi: 'Thiếu động từ to-be trong bị động: sai "Tet celebrated in spring" → đúng "Tet is celebrated in spring".',
      example: { target: 'Pho is made from rice noodles and slow-cooked broth.', phonetic: '/fɜːr ɪz meɪd frʌm raɪs ˈnuːdəlz ænd ˌsloʊˈkʊkt brɔːθ/', vi: 'Phở được làm từ bánh phở gạo và nước dùng ninh chậm.' },
    },
    patterns: [
      {
        id: 'en-p12-1',
        frame: 'This festival is ___ every spring.',
        promptVi: 'Chọn phân từ 2 (V3) cho câu bị động:',
        choices: [
          { text: 'celebrated', sub: '/ˈselɪbreɪtɪd/', vi: 'được tổ chức / ăn mừng' },
          { text: 'celebrate', sub: '/ˈselɪbreɪt/', vi: 'nguyên thể' },
          { text: 'celebrating', sub: '/ˈselɪbreɪtɪŋ/', vi: 'V-ing' },
        ],
        answer: 'celebrated',
        exampleTarget: 'This festival is celebrated every spring.',
        exampleVi: 'Lễ hội này được tổ chức vào mỗi mùa xuân.',
      },
    ],
    words: makeWords(12, [
      ['tradition', '/trəˈdɪʃən/', 'truyền thống', 'Family reunions are a cherished tradition.', 'Đoàn tụ gia đình là một truyền thống quý báu.'],
      ['celebrate', '/ˈselɪbreɪt/', 'ăn mừng / tổ chức lễ', 'We celebrate Lunar New Year with family.', 'Chúng tôi đón Tết Nguyên Đán cùng gia đình.'],
      ['cuisine', '/kwɪˈziːn/', 'ẩm thực', 'Vietnamese cuisine is fresh and balanced.', 'Ẩm thực Việt Nam thanh mát và hài hòa.'],
      ['heritage', '/ˈherɪtɪdʒ/', 'di sản', 'Hoi An is a world heritage site.', 'Hội An là di sản văn hóa thế giới.'],
      ['custom', '/ˈkʌstəm/', 'phong tục', 'Every country has unique customs.', 'Mỗi quốc gia đều có phong tục độc đáo.'],
      ['hospitality', '/ˌhɑːspɪˈtæləti/', 'lòng hiếu khách', 'Visitors love the warm hospitality here.', 'Du khách rất yêu thích sự hiếu khách nồng hậu ở đây.'],
      ['festival', '/ˈfestɪvəl/', 'lễ hội', 'The lantern festival lights up the river.', 'Lễ hội đèn lồng thắp sáng cả dòng sông.'],
      ['architecture', '/ˈɑːrkɪtektʃər/', 'kiến trúc', 'The ancient architecture is breathtaking.', 'Kiến trúc cổ kính thật ngoạn mục.'],
      ['local', '/ˈloʊkəl/', 'địa phương / bản địa', 'Try the local street food at night.', 'Hãy thử ẩm thực đường phố địa phương vào buổi tối.'],
      ['polite', '/pəˈlaɪt/', 'lịch sự', 'Removing shoes indoors is polite in Japan.', 'Cởi giày khi vào nhà là phép lịch sự ở Nhật.'],
    ]),
    story: {
      unitId: 12,
      title: 'Giới thiệu Tết Việt với bạn London',
      subtitleVi: 'Dùng câu bị động để mô tả văn hóa thật tự nhiên',
      lines: [
        { speaker: 'Emma', target: 'How is Lunar New Year celebrated in Vietnam?', vi: 'Tết Nguyên Đán được đón như thế nào ở Việt Nam vậy?' },
        { speaker: 'Minh', target: 'Homes are decorated with peach blossoms, and families gather for traditional dishes.', vi: 'Nhà cửa được trang trí hoa đào và các gia đình sum họp thưởng thức món ăn truyền thống.' },
        { speaker: 'Emma', target: 'That sounds so warm! I would love to experience Vietnamese hospitality someday.', vi: 'Nghe ấm áp quá! Một ngày nào đó mình rất muốn trải nghiệm lòng hiếu khách Việt Nam.' },
      ],
      questions: [
        {
          id: 'en-s12-q1',
          q: 'Theo Minh, nhà cửa dịp Tết được trang trí bằng gì?',
          options: ['Đèn neon', 'Hoa đào (peach blossoms)', 'Cờ thể thao'],
          answer: 1,
          explainVi: '"Homes are decorated with peach blossoms."',
        },
      ],
    },
    radio: {
      unitId: 12,
      title: 'Radio Tập 12 · Khám phá ẩm thực đường phố',
      subtitleVi: 'Luyện nghe giới thiệu món ăn truyền thống',
      tracks: [
        { speaker: 'Host', target: 'What makes Vietnamese cuisine so popular worldwide?', vi: 'Điều gì khiến ẩm thực Việt Nam được yêu thích khắp thế giới?' },
        { speaker: 'Chef', target: 'Every dish is balanced with fresh herbs, light broth, and bold flavors.', vi: 'Mỗi món ăn đều cân bằng giữa rau thơm tươi, nước dùng thanh và hương vị đậm đà.' },
      ],
      roleplay: [
        {
          npcTarget: 'What local dish should I try first in Vietnam?',
          npcVi: 'Món địa phương nào tôi nên thử đầu tiên ở Việt Nam?',
          promptVi: 'Giới thiệu món Phở dùng cấu trúc bị động:',
          options: [
            { target: 'You should try Pho—it is made with rice noodles and rich beef broth.', vi: 'Bạn nên thử Phở—món ăn được làm từ bánh phở và nước dùng bò đậm đà.', correct: true },
            { target: 'My battery is low.', vi: 'Pin của tôi sắp hết.', correct: false },
          ],
        },
      ],
    },
  },

  // =========================================================================
  // STAGE 4 · CEFR B2 — THƯƠNG MẠI, HỌC THUẬT & LƯU LOÁT
  // =========================================================================
  {
    id: 13,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Đàm phán, Thương mại & Thuyết trình',
    subtitle: 'Trình bày đề xuất, thương lượng điều khoản và chốt phương án chuyên nghiệp',
    grammar: {
      title: 'Câu điều kiện loại 2 & Ngôn ngữ ngoại giao Chặng 4',
      formula: 'If we + V2 (quá khứ), we could/would + V (nguyên thể)',
      explainVi: 'Dùng "would / could" giúp lời đề nghị trong đàm phán trở nên mềm mỏng, chuyên nghiệp thay vì ép buộc.',
      vsVietnameseVi: 'Giống cách nói khéo "Nếu chúng ta có thể... thì sẽ thuận lợi hơn rất nhiều".',
      commonMistakeVi: 'Nói quá cứng "You must reduce the price" → lịch sự Chặng 4: "Would it be possible to adjust the pricing?".',
      example: { target: 'If we extended the timeline by a week, we could guarantee top quality.', phonetic: '/ɪf wiː ɪkˈstendɪd ðə ˈtaɪmlaɪn baɪ ə wiːk, wiː kʊd ˌɡærənˈtiː tɑːp ˈkwɑːləti/', vi: 'Nếu gia hạn tiến độ thêm một tuần, chúng tôi có thể đảm bảo chất lượng tốt nhất.' },
    },
    extraGrammars: [
      {
        grammarId: 'en-reported-speech',
        title: 'Câu tường thuật (Reported Speech: lùi thì · say vs tell · đổi trạng từ)',
        formula: 'S + said (that) / told + Ai + (that) + S + V (lùi 1 thì)  |  now→then · tomorrow→the next day',
        explainVi: 'Khi thuật lại lời người khác trong cuộc họp hay đàm phán, động từ thường lùi một thì (is→was, will→would, can→could), đồng thời đổi đại từ và mốc thời gian (today→that day, tomorrow→the next day). Nhớ: "tell" đi thẳng với người nghe, còn "say" không đi trực tiếp với người nghe.',
        vsVietnameseVi: 'Tiếng Việt thuật lại lời nói không cần lùi thì ("Anh ấy nói ngày mai sẽ gửi"), còn tiếng Anh bắt buộc lùi "will → would" và đổi "tomorrow → the next day".',
        commonMistakeVi: 'Viết "said me" thay vì "told me": sai "He said me he will send it tomorrow" → đúng "He told me that he would send it the next day".',
        processabilityStage: 3,
        productionPromptVi: 'Tự thuật lại 1 lời hứa trong cuộc họp dùng "told me that ... would ..." hoặc "said that ...".',
        grammarMustMatchRe: '\\b(told\\s+\\w+\\s+(that\\s+)?|said\\s+(that\\s+)?)\\w+\\s+(was|were|would|could|had)\\b',
        example: { target: 'The manager told me that they would review the contract the next day.', phonetic: '/ðə ˈmænɪdʒər toʊld miː ðæt ðeɪ wʊd rɪˈvjuː ðə ˈkɑːntrækt ðə nekst deɪ/', vi: 'Người quản lý nói với tôi rằng họ sẽ xem lại hợp đồng vào ngày hôm sau.' },
        examples: [
          { target: 'The manager told me that they would review the contract the next day.', phonetic: '/ðə ˈmænɪdʒər toʊld miː ðæt ðeɪ wʊd rɪˈvjuː ðə ˈkɑːntrækt ðə nekst deɪ/', vi: 'Người quản lý nói với tôi rằng họ sẽ xem lại hợp đồng vào ngày hôm sau.' },
          { target: 'She said that the proposal was ready for the client.', phonetic: '/ʃiː sed ðæt ðə prəˈpoʊzəl wəz ˈredi fɔːr ðə ˈklaɪənt/', vi: 'Cô ấy nói rằng bản đề xuất đã sẵn sàng gửi cho khách hàng.' },
        ],
      },
    ],
    patterns: [
      {
        id: 'en-p13-1',
        frame: 'Would it be ___ to finalize the proposal today?',
        promptVi: 'Chọn tính từ cho mẫu đề nghị lịch sự chuẩn thương mại:',
        choices: [
          { text: 'possible', sub: '/ˈpɑːsəbəl/', vi: 'có thể / khả thi' },
          { text: 'hungry', sub: '/ˈhʌŋɡri/', vi: 'đói' },
          { text: 'rainy', sub: '/ˈreɪni/', vi: 'có mưa' },
        ],
        answer: 'possible',
        exampleTarget: 'Would it be possible to finalize the proposal today?',
        exampleVi: 'Liệu hôm nay chúng ta có thể chốt bản đề xuất được không?',
      },
    ],
    words: makeWords(13, [
      ['proposal', '/prəˈpoʊzəl/', 'bản đề xuất', 'Our proposal won unanimous approval.', 'Bản đề xuất của chúng tôi nhận được sự đồng thuận tuyệt đối.'],
      ['negotiate', '/nɪˈɡoʊʃieɪt/', 'đàm phán / thương lượng', 'Both sides negotiated a fair partnership.', 'Hai bên đã đàm phán một thỏa thuận hợp tác công bằng.'],
      ['budget', '/ˈbʌdʒɪt/', 'ngân sách', 'We delivered the project under budget.', 'Chúng tôi hoàn thành dự án dưới mức ngân sách.'],
      ['strategy', '/ˈstrætədʒi/', 'chiến lược', 'Let us align on our growth strategy.', 'Hãy thống nhất về chiến lược tăng trưởng.'],
      ['stakeholder', '/ˈsteɪkhoʊldər/', 'bên liên quan', 'We gathered input from key stakeholders.', 'Chúng tôi đã thu thập ý kiến từ các bên liên quan chính.'],
      ['compromise', '/ˈkɑːmprəmaɪz/', 'thỏa hiệp / phương án dung hòa', 'Finding a compromise benefits everyone.', 'Tìm được phương án dung hòa có lợi cho tất cả.'],
      ['priority', '/praɪˈɔːrəti/', 'ưu tiên hàng đầu', 'User experience remains our top priority.', 'Trải nghiệm người dùng vẫn là ưu tiên số một.'],
      ['milestone', '/ˈmaɪlstoʊn/', 'cột mốc quan trọng', 'Reaching ten thousand learners is a huge milestone.', 'Đạt 10.000 người học là một cột mốc lớn.'],
      ['implement', '/ˈɪmplɪment/', 'triển khai thực hiện', 'We will implement the rollout next Monday.', 'Chúng tôi sẽ triển khai kế hoạch vào thứ Hai tới.'],
      ['outcome', '/ˈaʊtkʌm/', 'kết quả đầu ra', 'We are confident in a positive outcome.', 'Chúng tôi tự tin vào một kết quả tích cực.'],
    ]),
    story: {
      unitId: 13,
      title: 'Chốt thỏa thuận hợp tác quốc tế',
      subtitleVi: 'Luyện sắc thái ngoại giao trong đàm phán Chặng 4',
      lines: [
        { speaker: 'Director', target: 'Thank you for your proposal. Our main concern is the budget.', vi: 'Cảm ơn bản đề xuất của bạn. Mối quan tâm chính của chúng tôi là ngân sách.' },
        { speaker: 'Lan', target: 'I understand. If we split the rollout into two milestones, we could lower initial costs.', vi: 'Tôi hiểu ạ. Nếu tách đợt triển khai thành hai cột mốc, ta có thể giảm chi phí ban đầu.' },
        { speaker: 'Director', target: 'That is a smart compromise. Let us implement Phase One this month.', vi: 'Phương án dung hòa rất khéo. Triển khai Giai đoạn 1 trong tháng này nhé.' },
      ],
      questions: [
        {
          id: 'en-s13-q1',
          q: 'Lan đề xuất giải pháp gì để xử lý bài toán ngân sách?',
          options: ['Hủy dự án', 'Tách triển khai thành hai cột mốc để giảm chi phí ban đầu', 'Tăng gấp đôi giá'],
          answer: 1,
          explainVi: '"If we split the rollout into two milestones, we could lower initial costs."',
        },
      ],
    },
    radio: {
      unitId: 13,
      title: 'Radio Tập 13 · Mở đầu bài thuyết trình ấn tượng',
      subtitleVi: 'Luyện nghe giọng điệu thuyết trình chuyên nghiệp',
      tracks: [
        { speaker: 'Presenter', target: 'Good morning everyone. Today I will walk you through our product strategy.', vi: 'Chào buổi sáng mọi người. Hôm nay tôi sẽ trình bày chiến lược sản phẩm của chúng ta.' },
        { speaker: 'Presenter', target: 'Our top priority is delivering measurable outcomes for every learner.', vi: 'Ưu tiên hàng đầu của chúng ta là mang lại kết quả đo lường được cho từng người học.' },
      ],
      roleplay: [
        {
          npcTarget: 'The timeline feels quite tight for our engineering team.',
          npcVi: 'Tiến độ có vẻ khá gấp đối với đội kỹ thuật của chúng ta.',
          promptVi: 'Đề xuất gia hạn thêm một tuần để đảm bảo chất lượng:',
          options: [
            { target: 'If we added one extra week, we could ensure a smooth outcome.', vi: 'Nếu thêm một tuần, chúng ta có thể đảm bảo kết quả trơn tru.', correct: true },
            { target: 'Please bring an umbrella.', vi: 'Nhớ mang theo ô nhé.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 14,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Học thuật, Môi trường & Vấn đề Toàn cầu',
    subtitle: 'Phân tích nguyên nhân–hệ quả, xu hướng bền vững và lập luận mạch lạc',
    grammar: {
      title: 'Từ nối học thuật (Therefore · Consequently · Despite)',
      formula: 'Despite + Cụm danh từ/V-ing · S + V; therefore, S + V',
      explainVi: 'Dùng "Despite" trước cụm danh từ (khác "Although" đứng trước mệnh đề S+V) và "therefore/consequently" để chốt hệ quả.',
      vsVietnameseVi: 'Phân biệt cực rõ: "Although it rained" (Mặc dù trời mưa) vs "Despite the rain" (Bất chấp cơn mưa).',
      commonMistakeVi: 'Sai "Despite of the challenge" → Đúng "Despite the challenge" (KHÔNG có "of" sau Despite!).',
      example: { target: 'Despite the challenges, renewable energy is expanding rapidly.', phonetic: '/dɪˈspaɪt ðə ˈtʃælɪndʒɪz, rɪˈnjuːəbl ˈenərdʒi ɪz ɪkˈspændɪŋ ˈræpɪdli/', vi: 'Bất chấp các thách thức, năng lượng tái tạo đang mở rộng nhanh chóng.' },
    },
    patterns: [
      {
        id: 'en-p14-1',
        frame: '___ the high cost, solar power pays off long term.',
        promptVi: 'Chọn từ nối đúng đứng trước cụm danh từ "the high cost":',
        choices: [
          { text: 'Despite', sub: '/dɪˈspaɪt/', vi: 'bất chấp (+ cụm danh từ)' },
          { text: 'Although', sub: '/ɔːlˈðoʊ/', vi: 'mặc dù (+ mệnh đề S+V)' },
          { text: 'Because', sub: '/bɪˈkɔːz/', vi: 'bởi vì (+ mệnh đề S+V)' },
        ],
        answer: 'Despite',
        exampleTarget: 'Despite the high cost, solar power pays off long term.',
        exampleVi: 'Bất chấp chi phí ban đầu cao, điện mặt trời sinh lợi về dài hạn.',
      },
    ],
    words: makeWords(14, [
      ['sustainable', '/səˈsteɪnəbəl/', 'bền vững', 'Cities are investing in sustainable transport.', 'Các thành phố đang đầu tư giao thông bền vững.'],
      ['renewable', '/rɪˈnuːəbəl/', 'có thể tái tạo', 'Wind and solar are renewable energy sources.', 'Gió và mặt trời là nguồn năng lượng tái tạo.'],
      ['impact', '/ˈɪmpækt/', 'tác động / ảnh hưởng', 'Small habits have a lasting impact.', 'Những thói quen nhỏ tạo ra tác động lâu dài.'],
      ['evidence', '/ˈevɪdəns/', 'bằng chứng', 'The study provides compelling evidence.', 'Nghiên cứu đưa ra bằng chứng thuyết phục.'],
      ['innovation', '/ˌɪnəˈveɪʃən/', 'đổi mới sáng tạo', 'Innovation drives economic progress.', 'Đổi mới sáng tạo thúc đẩy tiến bộ kinh tế.'],
      ['consequently', '/ˈkɑːnsɪkwəntli/', 'do đó / hệ quả là', 'Demand rose; consequently, supply expanded.', 'Nhu cầu tăng; do đó nguồn cung mở rộng.'],
      ['perspective', '/pərˈspektɪv/', 'góc nhìn / quan điểm', 'Travel broadens your global perspective.', 'Du lịch mở rộng góc nhìn toàn cầu của bạn.'],
      ['significant', '/sɪɡˈnɪfɪkənt/', 'đáng kể / quan trọng', 'There was a significant rise in literacy.', 'Đã có sự gia tăng đáng kể về tỷ lệ biết chữ.'],
      ['climate', '/ˈklaɪmət/', 'khí hậu', 'Climate action requires global cooperation.', 'Hành động vì khí hậu đòi hỏi hợp tác toàn cầu.'],
      ['efficient', '/ɪˈfɪʃnt/', 'hiệu quả / tiết kiệm', 'Electric trains are remarkably efficient.', 'Tàu điện cực kỳ tiết kiệm năng lượng.'],
    ]),
    story: {
      unitId: 14,
      title: 'Hội thảo Thành phố Xanh',
      subtitleVi: 'Luyện đọc hiểu bài phân tích học thuật Chặng 4',
      lines: [
        { speaker: 'Speaker', target: 'Despite rapid urban growth, green public transit cuts emissions dramatically.', vi: 'Bất chấp đô thị hóa nhanh, giao thông công cộng xanh giảm khí thải rõ rệt.' },
        { speaker: 'Host', target: 'What evidence shows the biggest impact so far?', vi: 'Bằng chứng nào cho thấy tác động lớn nhất tới nay?' },
        { speaker: 'Speaker', target: 'Cities with efficient rail systems saw a significant drop in air pollution.', vi: 'Các thành phố có hệ thống đường sắt hiệu quả đã giảm ô nhiễm không khí đáng kể.' },
      ],
      questions: [
        {
          id: 'en-s14-q1',
          q: 'Theo diễn giả, yếu tố nào giúp giảm ô nhiễm không khí đáng kể?',
          options: ['Hệ thống đường sắt công cộng hiệu quả', 'Tăng giá xăng', 'Xây thêm bãi đỗ xe'],
          answer: 0,
          explainVi: '"Cities with efficient rail systems saw a significant drop in air pollution."',
        },
      ],
    },
    radio: {
      unitId: 14,
      title: 'Radio Tập 14 · Học tập suốt đời và kỹ năng thích ứng',
      subtitleVi: 'Luyện nghe lập luận và từ nối học thuật',
      tracks: [
        { speaker: 'Host', target: 'Why is lifelong learning so significant today?', vi: 'Vì sao học tập suốt đời lại quan trọng đến vậy ngày nay?' },
        { speaker: 'Professor', target: 'Technology evolves quickly; consequently, updating our skills keeps us adaptable.', vi: 'Công nghệ thay đổi nhanh; do đó cập nhật kỹ năng giúp ta luôn thích ứng.' },
      ],
      roleplay: [
        {
          npcTarget: 'Why should cities invest in renewable energy despite the upfront cost?',
          npcVi: 'Vì sao các thành phố nên đầu tư năng lượng tái tạo bất chấp chi phí ban đầu?',
          promptVi: 'Trả lời nhấn mạnh tác động bền vững lâu dài:',
          options: [
            { target: 'Because renewable energy creates a sustainable, long-term impact.', vi: 'Bởi vì năng lượng tái tạo tạo ra tác động bền vững lâu dài.', correct: true },
            { target: 'Because I am thirsty.', vi: 'Bởi vì tôi đang khát.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 15,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Cụm Động Từ & Thành Ngữ Bản Xứ',
    subtitle: 'Nói tự nhiên như người bản xứ với Phrasal Verbs & Idioms thông dụng nhất',
    grammar: {
      title: 'Cụm động từ (Phrasal Verbs — Động từ + Giới từ)',
      formula: 'figure out (tìm ra) · carry on (tiếp tục) · look forward to + V-ing',
      explainVi: 'Người bản xứ dùng cụm động từ cực nhiều trong giao tiếp hằng ngày. Chú ý "look forward to" đi với V-ing!',
      vsVietnameseVi: 'Không dịch từng từ lẻ (vd "break a leg" nghĩa là "chúc may mắn", không phải gãy chân!).',
      commonMistakeVi: 'Sai "I look forward to see you" → Đúng "I look forward to seeing you".',
      example: { target: 'I really look forward to seeing you next week.', phonetic: '/aɪ ˈriːəli lʊk ˈfɔːrwərd tuː ˈsiːɪŋ juː nekst wiːk/', vi: 'Tôi thực sự mong chờ được gặp bạn vào tuần tới.' },
    },
    patterns: [
      {
        id: 'en-p15-1',
        frame: 'I look forward to ___ from you soon.',
        promptVi: 'Sau cụm "look forward to", động từ chia ở dạng nào?',
        choices: [
          { text: 'hearing', sub: '/ˈhɪrɪŋ/', vi: 'V-ing (chuẩn ngữ pháp)' },
          { text: 'hear', sub: '/hɪr/', vi: 'nguyên thể (sai)' },
          { text: 'heard', sub: '/hɜːrd/', vi: 'quá khứ' },
        ],
        answer: 'hearing',
        exampleTarget: 'I look forward to hearing from you soon.',
        exampleVi: 'Tôi rất mong sớm nhận được hồi âm từ bạn.',
      },
    ],
    words: makeWords(15, [
      ['figure out', '/ˈfɪɡjər aʊt/', 'tìm ra cách giải quyết', 'We will figure out the solution together.', 'Chúng ta sẽ cùng tìm ra lời giải.'],
      ['look forward to', '/lʊk ˈfɔːrwərd tuː/', 'mong chờ', 'I look forward to meeting the team.', 'Tôi rất mong chờ được gặp cả nhóm.'],
      ['catch up', '/kætʃ ʌp/', 'bắt kịp / ôn chuyện cũ', 'Let us grab coffee and catch up!', 'Đi uống cà phê tâm sự chuyện cũ nhé!'],
      ['give up', '/ɡɪv ʌp/', 'bỏ cuộc', 'Never give up on your goals.', 'Đừng bao giờ bỏ cuộc trước mục tiêu của bạn.'],
      ['turn out', '/tɜːrn aʊt/', 'hóa ra / kết quả là', 'The event turned out better than expected.', 'Sự kiện hóa ra còn tuyệt hơn mong đợi.'],
      ['keep up with', '/kiːp ʌp wɪð/', 'theo kịp', 'It is fun to keep up with new trends.', 'Thật thú vị khi theo kịp các xu hướng mới.'],
      ['piece of cake', '/piːs ʌv keɪk/', 'dễ như ăn bánh', 'After practice, the test was a piece of cake.', 'Sau khi luyện tập, bài kiểm tra dễ như ăn bánh.'],
      ['on the same page', '/ɑːn ðə seɪm peɪdʒ/', 'cùng chung quan điểm', 'Let us make sure we are on the same page.', 'Hãy chắc chắn chúng ta cùng chung cách hiểu nhé.'],
      ['break the ice', '/breɪk ði aɪs/', 'phá tan bầu không khí ngại ngùng', 'A friendly joke helped break the ice.', 'Một câu đùa vui giúp phá tan sự ngại ngùng.'],
      ['in the long run', '/ɪn ðə lɔːŋ rʌn/', 'về lâu dài', 'Consistency always wins in the long run.', 'Sự kiên trì luôn chiến thắng về lâu dài.'],
    ]),
    story: {
      unitId: 15,
      title: 'Gặp lại người bạn cũ ở London',
      subtitleVi: 'Ứng dụng 5 thành ngữ bản xứ trong cùng một cuộc trò chuyện',
      lines: [
        { speaker: 'Sam', target: 'It is so great to catch up after two years!', vi: 'Tuyệt quá khi được hàn huyên lại sau hai năm!' },
        { speaker: 'Lan', target: 'I know! At first, living abroad was tough, but everything turned out wonderfully.', vi: 'Đúng vậy! Ban đầu sống ở nước ngoài hơi vất vả, nhưng mọi thứ hóa ra lại tuyệt vời.' },
        { speaker: 'Sam', target: 'And your English is fluent now—you never gave up!', vi: 'Và tiếng Anh của bạn giờ trôi chảy rồi—bạn chưa từng bỏ cuộc!' },
      ],
      questions: [
        {
          id: 'en-s15-q1',
          q: 'Cụm "catch up" trong bài mang nghĩa gì?',
          options: ['Bắt xe buýt', 'Hàn huyên cập nhật tin tức sau thời gian xa cách', 'Bỏ cuộc'],
          answer: 1,
          explainVi: '"Catch up" với bạn cũ nghĩa là gặp gỡ trò chuyện cập nhật tình hình của nhau.',
        },
      ],
    },
    radio: {
      unitId: 15,
      title: 'Radio Tập 15 · Cụm động từ giao tiếp hằng ngày',
      subtitleVi: 'Luyện tai bắt cụm động từ nói nhanh của người bản xứ',
      tracks: [
        { speaker: 'Lead', target: 'Before we start, let us make sure everyone is on the same page.', vi: 'Trước khi bắt đầu, hãy đảm bảo mọi người đều hiểu thống nhất nhé.' },
        { speaker: 'Dev', target: 'We figured out the bug, and the release turned out super smooth.', vi: 'Tụi mình đã tìm ra lỗi, và bản phát hành hóa ra cực kỳ mượt.' },
      ],
      roleplay: [
        {
          npcTarget: 'Thanks for the interview today! We will email you on Monday.',
          npcVi: 'Cảm ơn buổi phỏng vấn hôm nay! Thứ Hai chúng tôi sẽ gửi email cho bạn.',
          promptVi: 'Đáp lại lịch sự bằng "look forward to + V-ing":',
          options: [
            { target: 'Thank you! I look forward to hearing from you soon.', vi: 'Cảm ơn anh/chị! Em rất mong sớm nhận được hồi âm.', correct: true },
            { target: 'I look forward to hear you yesterday.', vi: 'Sai ngữ pháp hoàn toàn.', correct: false },
          ],
        },
      ],
    },
  },

  {
    id: 16,
    stage: 4,
    levelBadge: 'Chặng 4',
    title: 'Lưu loát, Phỏng vấn & Giao tiếp Tự tin',
    subtitle: 'Tổng hợp phản xạ toàn diện Chặng 1–4: phỏng vấn, diễn đạt sắc thái và kể câu chuyện cá nhân',
    grammar: {
      title: 'Mệnh đề quan hệ (who · which · that) nối câu mượt mà',
      formula: 'Danh từ + who (người) / which (vật) / that + Mệnh đề bổ nghĩa',
      explainVi: 'Mệnh đề quan hệ giúp bạn ghép 2 câu ngắn đơn điệu thành 1 câu trôi chảy, giàu thông tin ở Chặng 4.',
      vsVietnameseVi: 'Tương đương chữ "người mà / cái mà" trong tiếng Việt, nhưng tiếng Anh KHÔNG lặp lại đại từ sau nó.',
      commonMistakeVi: 'Sai "The book which I read it" → Đúng "The book which I read" (bỏ "it"!).',
      example: { target: 'She is the mentor who inspired me to speak confidently.', phonetic: '/ʃiː ɪz ðə ˈmentɔːr huː ɪnˈspaɪərd miː tuː spiːk ˈkɑːnfɪdəntli/', vi: 'Cô ấy là người hướng dẫn đã truyền cảm hứng cho tôi nói tự tin.' },
    },
    patterns: [
      {
        id: 'en-p16-1',
        frame: 'This is the course ___ helped me reach fluency.',
        promptVi: 'Chọn đại từ quan hệ thay cho vật ("the course"):',
        choices: [
          { text: 'which', sub: '/wɪtʃ/', vi: 'dùng cho vật / sự việc' },
          { text: 'who', sub: '/huː/', vi: 'dùng cho người' },
          { text: 'where', sub: '/wer/', vi: 'dùng cho nơi chốn' },
        ],
        answer: 'which',
        exampleTarget: 'This is the course which helped me reach fluency.',
        exampleVi: 'Đây là khóa học đã giúp tôi đạt tới sự lưu loát.',
      },
    ],
    words: makeWords(16, [
      ['confident', '/ˈkɑːnfɪdənt/', 'tự tin', 'You sound much more confident now!', 'Bây giờ bạn nói nghe tự tin hơn nhiều rồi!'],
      ['fluent', '/ˈfluːənt/', 'trôi chảy / lưu loát', 'She became fluent in three languages.', 'Cô ấy đã nói trôi chảy ba ngôn ngữ.'],
      ['achieve', '/əˈtʃiːv/', 'đạt được', 'Small steps help you achieve big dreams.', 'Những bước nhỏ giúp bạn đạt được ước mơ lớn.'],
      ['passion', '/ˈpæʃən/', 'niềm đam mê', 'He speaks with genuine passion.', 'Anh ấy chia sẻ với niềm đam mê chân thật.'],
      ['collaborate', '/kəˈlæbəreɪt/', 'cộng tác', 'We love to collaborate across cultures.', 'Chúng tôi thích cộng tác xuyên văn hóa.'],
      ['articulate', '/ɑːrˈtɪkjəleɪt/', 'diễn đạt rõ ràng mạch lạc', 'Practice helps you articulate complex ideas.', 'Luyện tập giúp bạn diễn đạt ý tưởng phức tạp mạch lạc.'],
      ['adaptable', '/əˈdæptəbəl/', 'dễ thích ứng', 'Being adaptable is vital in modern careers.', 'Khả năng thích ứng rất quan trọng trong sự nghiệp hiện đại.'],
      ['accomplish', '/əˈkɑːmplɪʃ/', 'hoàn thành xuất sắc', 'Look at everything you have accomplished!', 'Hãy nhìn tất cả những gì bạn đã hoàn thành!'],
      ['opportunity', '/ˌɑːpərˈtuːnəti/', 'cơ hội', 'English opens doors to global opportunities.', 'Tiếng Anh mở ra cánh cửa tới các cơ hội toàn cầu.'],
      ['grateful', '/ˈɡreɪtfəl/', 'biết ơn', 'I am truly grateful for your guidance.', 'Tôi thực sự biết ơn sự hướng dẫn của bạn.'],
    ]),
    story: {
      unitId: 16,
      title: 'Lễ tốt nghiệp Học Viện Quốc Tế',
      subtitleVi: 'Chặng tổng kết 4 — tự tin diễn đạt hành trình học của chính bạn',
      lines: [
        { speaker: 'Emma', target: 'Congratulations on finishing Stage 4! How do you feel?', vi: 'Chúc mừng bạn đã hoàn thành Chặng 4! Bạn cảm thấy thế nào?' },
        { speaker: 'Minh', target: 'I feel proud and grateful. Every daily lesson helped me grow more confident.', vi: 'Em thấy tự hào và biết ơn. Mỗi bài học hằng ngày đã giúp em tự tin hơn nhiều.' },
        { speaker: 'Emma', target: 'You can now collaborate globally and seize new opportunities!', vi: 'Giờ đây bạn có thể cộng tác toàn cầu và nắm bắt những cơ hội mới!' },
      ],
      questions: [
        {
          id: 'en-s16-q1',
          q: 'Điều gì giúp Minh tự tin hơn theo lời chia sẻ?',
          options: ['Chỉ học trước ngày thi', 'Mỗi bài học đều đặn hằng ngày', 'Bỏ qua kỹ năng nghe'],
          answer: 1,
          explainVi: '"Every daily lesson helped me grow more confident."',
        },
      ],
    },
    radio: {
      unitId: 16,
      title: 'Radio Tập 16 · Tự tin trả lời phỏng vấn quốc tế',
      subtitleVi: 'Luyện nghe câu trả lời Chặng 4 gây ấn tượng mạnh',
      tracks: [
        { speaker: 'Interviewer', target: 'What motivates you most in your career?', vi: 'Điều gì tạo động lực lớn nhất cho bạn trong sự nghiệp?' },
        { speaker: 'Speaker', target: 'I am passionate about building products which genuinely help people grow.', vi: 'Tôi đam mê xây dựng những sản phẩm thực sự giúp mọi người tiến bộ.' },
      ],
      roleplay: [
        {
          npcTarget: 'Why would you like to join our international team?',
          npcVi: 'Vì sao bạn muốn gia nhập đội ngũ quốc tế của chúng tôi?',
          promptVi: 'Trả lời tự tin nhấn mạnh cộng tác và cơ hội phát triển:',
          options: [
            { target: 'I love collaborating across cultures and I am eager to contribute to this opportunity.', vi: 'Tôi thích cộng tác đa văn hóa và rất hào hứng đóng góp cho cơ hội này.', correct: true },
            { target: 'The soup is delicious.', vi: 'Món súp rất ngon.', correct: false },
          ],
        },
      ],
    },
  },
];

export const ENGLISH_COURSE: LangCourseBundle = {
  lang: 'en',
  schoolNameVi: 'Yubao · Trường Quốc Tế Anh Ngữ',
  schoolSubVi: '4 Chặng nội bộ · 44 Âm IPA',
  accentColor: '#2563EB',
  accentDeep: '#1D4ED8',
  accentSoft: '#EFF6FF',
  accentText: '#1D4ED8',
  stages: [
    { id: 1, shortLabel: 'Chặng 1', title: 'Chặng 1 · Nhập môn', levelRange: 'Chặng 1' },
    { id: 2, shortLabel: 'Chặng 2', title: 'Chặng 2 · Đời sống', levelRange: 'Chặng 2' },
    { id: 3, shortLabel: 'Chặng 3', title: 'Chặng 3 · Công sở', levelRange: 'Chặng 3' },
    { id: 4, shortLabel: 'Chặng 4', title: 'Chặng 4 · Lưu loát', levelRange: 'Chặng 4' },
  ],
  units: ENGLISH_UNITS,
};
