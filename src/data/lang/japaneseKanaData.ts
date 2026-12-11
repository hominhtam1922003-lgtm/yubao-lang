/**
 * Trọn bộ Bảng Chữ Tiếng Nhật chuẩn Duolingo Japanese:
 * - Đủ 46 Hiragana (五十音) + 46 Katakana + 25 Biến âm (Dakuten/Handakuten) + Âm ghép (Yoon)
 * - Kho 100 chữ Kanji N5–N4 cốt lõi kèm ÂM HÁN–VIỆT, Onyomi, Kunyomi & Từ ghép thực tế!
 */

export interface KanaCharItem {
  kana: string;
  romaji: string;
  row: string;
  example: string;
  exampleVi: string;
  tipVi: string;
}

export interface KanjiCardItem {
  char: string;
  hanViet: string;
  onyomi: string;
  kunyomi: string;
  meaningVi: string;
  jlpt: 'N5' | 'N4';
  radicalVi: string;
  compounds: { word: string; reading: string; vi: string }[];
}

export const HIRAGANA_46: KanaCharItem[] = [
  // Hàng A
  { kana: 'あ', romaji: 'a', row: 'A', example: 'あめ (ame)', exampleVi: 'mưa / kẹo', tipVi: 'Giống chữ "a" cuộn trong chữ An (安).' },
  { kana: 'い', romaji: 'i', row: 'A', example: 'いぬ (inu)', exampleVi: 'con chó', tipVi: 'Hai nét cong song song như chữ "ii".' },
  { kana: 'う', romaji: 'u', row: 'A', example: 'うみ (umi)', exampleVi: 'biển', tipVi: 'Như người cúi gập chữ "u".' },
  { kana: 'え', romaji: 'e', row: 'A', example: 'えき (eki)', exampleVi: 'nhà ga', tipVi: 'Giống chữ "e" đang chạy.' },
  { kana: 'お', romaji: 'o', row: 'A', example: 'おちゃ (ocha)', exampleVi: 'trà', tipVi: 'Có dấu chấm nhỏ bên phải phân biệt với あ.' },
  // Hàng K
  { kana: 'か', romaji: 'ka', row: 'K', example: 'かさ (kasa)', exampleVi: 'cái ô', tipVi: 'Biến thể của chữ Gia (加).' },
  { kana: 'き', romaji: 'ki', row: 'K', example: 'き (ki)', exampleVi: 'cái cây', tipVi: 'Giống chiếc chìa khóa (key).' },
  { kana: 'く', romaji: 'ku', row: 'K', example: 'くつ (kutsu)', exampleVi: 'đôi giày', tipVi: 'Mỏ chim cúc cu "<".' },
  { kana: 'け', romaji: 'ke', row: 'K', example: 'けさ (kesa)', exampleVi: 'sáng nay', tipVi: 'Cánh cổng có thanh ngang.' },
  { kana: 'こ', romaji: 'ko', row: 'K', example: 'こども (kodomo)', exampleVi: 'trẻ em', tipVi: 'Hai nét ngang đối xứng như 2 đồng xu (coin).' },
  // Hàng S
  { kana: 'さ', romaji: 'sa', row: 'S', example: 'さくら (sakura)', exampleVi: 'hoa anh đào', tipVi: 'Giống き nhưng chỉ có 1 nét ngang.' },
  { kana: 'し', romaji: 'shi', row: 'S', example: 'すし (sushi)', exampleVi: 'sushi', tipVi: 'Như lưỡi câu cá (đọc "si" mềm).' },
  { kana: 'す', romaji: 'su', row: 'S', example: 'すき (suki)', exampleVi: 'thích', tipVi: 'Nét vòng xoắn như sợi mì.' },
  { kana: 'せ', romaji: 'se', row: 'S', example: 'せんせい (sensei)', exampleVi: 'giáo viên', tipVi: 'Bắt nguồn từ chữ Thế (世).' },
  { kana: 'そ', romaji: 'so', row: 'S', example: 'そら (sora)', exampleVi: 'bầu trời', tipVi: 'Đường zic-zac khâu áo (sew).' },
  // Hàng T
  { kana: 'た', romaji: 'ta', row: 'T', example: 'たべる (taberu)', exampleVi: 'ăn', tipVi: 'Nhìn gần giống chữ "ta" ghép từ t + co.' },
  { kana: 'ち', romaji: 'chi', row: 'T', example: 'ちず (chizu)', exampleVi: 'bản đồ', tipVi: 'Giống số 5 (chú ý đọc là "chi").' },
  { kana: 'つ', romaji: 'tsu', row: 'T', example: 'つき (tsuki)', exampleVi: 'mặt trăng', tipVi: 'Như ngọn sóng thần (tsunami).' },
  { kana: 'て', romaji: 'te', row: 'T', example: 'てがみ (tegami)', exampleVi: 'bức thư', tipVi: 'Như chữ T uốn cong đuôi.' },
  { kana: 'と', romaji: 'to', row: 'T', example: 'ともだち (tomodachi)', exampleVi: 'bạn bè', tipVi: 'Ngón chân (toe) có gai nhỏ.' },
  // Hàng N
  { kana: 'な', romaji: 'na', row: 'N', example: 'なまえ (namae)', exampleVi: 'tên', tipVi: 'Có 4 nét, phần dưới giống nút thắt.' },
  { kana: 'に', romaji: 'ni', row: 'N', example: 'にほん (nihon)', exampleVi: 'Nhật Bản', tipVi: 'Nét sổ đứng bên trái + chữ こ bên phải.' },
  { kana: 'ぬ', romaji: 'nu', row: 'N', example: 'いぬ (inu)', exampleVi: 'con chó', tipVi: 'Đũa gắp mì có vòng nhỏ ở đuôi (noodles).' },
  { kana: 'ね', romaji: 'ne', row: 'N', example: 'ねこ (neko)', exampleVi: 'con mèo', tipVi: 'Mèo cuộn đuôi bên cột dọc.' },
  { kana: 'の', romaji: 'no', row: 'N', example: 'のむ (nomu)', exampleVi: 'uống', tipVi: 'Vòng tròn 1 nét như biển cấm "No".' },
  // Hàng H
  { kana: 'は', romaji: 'ha', row: 'H', example: 'はな (hana)', exampleVi: 'hoa', tipVi: 'Khi làm trợ từ chủ đề đọc là "wa"!' },
  { kana: 'ひ', romaji: 'hi', row: 'H', example: 'ひと (hito)', exampleVi: 'con người', tipVi: 'Nụ cười tươi "hihi".' },
  { kana: 'ふ', romaji: 'fu', row: 'H', example: 'ふじさん (fujisan)', exampleVi: 'núi Phú Sĩ', tipVi: 'Giống hình dáng núi Phú Sĩ (thổi hơi nhẹ giữa h và f).' },
  { kana: 'へ', romaji: 'he', row: 'H', example: 'へや (heya)', exampleVi: 'căn phòng', tipVi: 'Mái nhà nhọn đơn giản (Hiragana & Katakana gần giống nhau).' },
  { kana: 'ほ', romaji: 'ho', row: 'H', example: 'ほん (hon)', exampleVi: 'quyển sách', tipVi: 'Giống は nhưng có 2 nét ngang.' },
  // Hàng M
  { kana: 'ま', romaji: 'ma', row: 'M', example: 'まち (machi)', exampleVi: 'thị trấn', tipVi: '2 nét ngang + vòng tròn ở chân.' },
  { kana: 'み', romaji: 'mi', row: 'M', example: 'みず (mizu)', exampleVi: 'nước', tipVi: 'Giống số 21 viết liền nét.' },
  { kana: 'む', romaji: 'mu', row: 'M', example: 'むずかしい', exampleVi: 'khó', tipVi: 'Mặt chú bò kêu "muuu".' },
  { kana: 'め', romaji: 'me', row: 'M', example: 'め (me)', exampleVi: 'đôi mắt', tipVi: 'Giống ぬ nhưng không có vòng nhỏ ở đuôi.' },
  { kana: 'も', romaji: 'mo', row: 'M', example: 'もり (mori)', exampleVi: 'khu rừng', tipVi: 'Lưỡi câu cắm thêm 2 mồi (more).' },
  // Hàng Y
  { kana: 'や', romaji: 'ya', row: 'Y', example: 'やま (yama)', exampleVi: 'ngọn núi', tipVi: 'Cánh buồm ra khơi.' },
  { kana: 'ゆ', romaji: 'yu', row: 'Y', example: 'ゆき (yuki)', exampleVi: 'tuyết', tipVi: 'Chú cá nhỏ bơi trong nước.' },
  { kana: 'よ', romaji: 'yo', row: 'Y', example: 'よる (yoru)', exampleVi: 'ban đêm', tipVi: 'Nét ngang ngắn + vòng tròn dưới.' },
  // Hàng R
  { kana: 'ら', romaji: 'ra', row: 'R', example: 'らいしゅう', exampleVi: 'tuần sau', tipVi: 'Gần giống số 5 có dấu chấm trên đầu (r Nhật chạm nhẹ giữa r/l).' },
  { kana: 'り', romaji: 'ri', row: 'R', example: 'りんご (ringo)', exampleVi: 'quả táo', tipVi: 'Hai cành lau rủ xuống.' },
  { kana: 'る', romaji: 'ru', row: 'R', example: 'くるま (kuruma)', exampleVi: 'xe hơi', tipVi: 'Giống số 3 có vòng tròn ở đuôi.' },
  { kana: 'れ', romaji: 're', row: 'R', example: 'れんしゅう', exampleVi: 'luyện tập', tipVi: 'Giống ね nhưng đuôi hất ra ngoài.' },
  { kana: 'ろ', romaji: 'ro', row: 'R', example: 'ろく (roku)', exampleVi: 'số 6', tipVi: 'Giống số 3 mở (phân biệt với る có vòng).' },
  // Hàng W + N
  { kana: 'わ', romaji: 'wa', row: 'W', example: 'わたし (watashi)', exampleVi: 'tôi', tipVi: 'Giống れ/ね nhưng đuôi cong tròn vào trong.' },
  { kana: 'を', romaji: 'wo (o)', row: 'W', example: 'みずをのむ', exampleVi: 'uống nước', tipVi: 'Chuyên dùng làm trợ từ tân ngữ, đọc là "o".' },
  { kana: 'ん', romaji: 'n', row: 'W', example: 'にほん (nihon)', exampleVi: 'Nhật Bản', tipVi: 'Phụ âm đứng một mình duy nhất, giống chữ "h/n" viết tay.' },
];

export const KATAKANA_46: KanaCharItem[] = [
  { kana: 'ア', romaji: 'a', row: 'A', example: 'アメリカ', exampleVi: 'nước Mỹ', tipVi: 'Nét góc cạnh giống chữ A nghiêng.' },
  { kana: 'イ', romaji: 'i', row: 'A', example: 'イタリア', exampleVi: 'nước Ý', tipVi: 'Giống bộ nhân đứng 亻.' },
  { kana: 'ウ', romaji: 'u', row: 'A', example: 'ウイルス', exampleVi: 'vi-rút', tipVi: 'Góc cạnh hóa của chữ う.' },
  { kana: 'エ', romaji: 'e', row: 'A', example: 'エレベーター', exampleVi: 'thang máy', tipVi: 'Giống chữ I hoa / chữ Công (工).' },
  { kana: 'オ', romaji: 'o', row: 'A', example: 'オレンジ', exampleVi: 'quả cam', tipVi: 'Giống chữ Tài (才).' },
  { kana: 'カ', romaji: 'ka', row: 'K', example: 'カメラ', exampleVi: 'máy ảnh', tipVi: 'Giống か nhưng bỏ dấu chấm, nét cứng.' },
  { kana: 'キ', romaji: 'ki', row: 'K', example: 'キッチン', exampleVi: 'nhà bếp', tipVi: 'Phần đầu chiếc chìa khóa của き.' },
  { kana: 'ク', romaji: 'ku', row: 'K', example: 'クラス', exampleVi: 'lớp học', tipVi: 'Không có gạch ngang giữa (khác タ).' },
  { kana: 'ケ', romaji: 'ke', row: 'K', example: 'ケーキ', exampleVi: 'bánh kem', tipVi: 'Giống nửa chữ K.' },
  { kana: 'コ', romaji: 'ko', row: 'K', example: 'コーヒー', exampleVi: 'cà phê', tipVi: 'Góc vuông mở bên trái (corner).' },
  { kana: 'サ', romaji: 'sa', row: 'S', example: 'サラダ', exampleVi: 'xa-lát', tipVi: 'Giống bộ thảo đầu 艹 kéo dài chân phải.' },
  { kana: 'シ', romaji: 'shi', row: 'S', example: 'シャツ', exampleVi: 'áo sơ mi', tipVi: '2 chấm xếp dọc + hất LÊN (phân biệt với ツ!).' },
  { kana: 'ス', romaji: 'su', row: 'S', example: 'スポーツ', exampleVi: 'thể thao', tipVi: 'Người trượt tuyết (ski).' },
  { kana: 'セ', romaji: 'se', row: 'S', example: 'セーター', exampleVi: 'áo len', tipVi: 'Rút gọn góc cạnh của せ.' },
  { kana: 'ソ', romaji: 'so', row: 'S', example: 'ソファ', exampleVi: 'ghế sofa', tipVi: '1 chấm đứng + phẩy XUỐNG (phân biệt với ン!).' },
  { kana: 'タ', romaji: 'ta', row: 'T', example: 'タクシー', exampleVi: 'xe taxi', tipVi: 'Giống ク nhưng có thêm gạch nhỏ ở giữa.' },
  { kana: 'チ', romaji: 'chi', row: 'T', example: 'チーズ', exampleVi: 'phô mai', tipVi: 'Giống chữ Thiên (千).' },
  { kana: 'ツ', romaji: 'tsu', row: 'T', example: 'ツアー', exampleVi: 'tour du lịch', tipVi: '2 chấm xếp ngang + phẩy XUỐNG (phân biệt với シ!).' },
  { kana: 'テ', romaji: 'te', row: 'T', example: 'テレビ', exampleVi: 'ti-vi', tipVi: 'Cột ăng-ten chữ T.' },
  { kana: 'ト', romaji: 'to', row: 'T', example: 'トイレ', exampleVi: 'nhà vệ sinh', tipVi: 'Cột chỉ đường có nhánh phải.' },
  { kana: 'ナ', romaji: 'na', row: 'N', example: 'ナイフ', exampleVi: 'con dao', tipVi: 'Chữ thập uốn nhẹ chân.' },
  { kana: 'ニ', romaji: 'ni', row: 'N', example: 'ニュース', exampleVi: 'tin tức', tipVi: 'Giống chữ Nhị (二 = số 2).' },
  { kana: 'ヌ', romaji: 'nu', row: 'N', example: 'ヌードル', exampleVi: 'mì gói', tipVi: 'Giống bộ Hựu (又).' },
  { kana: 'ネ', romaji: 'ne', row: 'N', example: 'ネクタイ', exampleVi: 'cà vạt', tipVi: 'Giống bộ Thị (礻).' },
  { kana: 'ノ', romaji: 'no', row: 'N', example: 'ノート', exampleVi: 'quyển vở', tipVi: 'Một nét phẩy chéo gọn gàng.' },
  { kana: 'ハ', romaji: 'ha', row: 'H', example: 'ハンバーガー', exampleVi: 'hamburger', tipVi: 'Giống chữ Bát (八).' },
  { kana: 'ヒ', romaji: 'hi', row: 'H', example: 'ヒント', exampleVi: 'gợi ý', tipVi: 'Chữ L có gạch ngang trên.' },
  { kana: 'フ', romaji: 'fu', row: 'H', example: 'フランス', exampleVi: 'nước Pháp', tipVi: 'Một góc nhọn gọn (7).' },
  { kana: 'ヘ', romaji: 'he', row: 'H', example: 'ヘルメット', exampleVi: 'mũ bảo hiểm', tipVi: 'Y hệt へ trong Hiragana.' },
  { kana: 'ホ', romaji: 'ho', row: 'H', example: 'ホテル', exampleVi: 'khách sạn', tipVi: 'Giống chữ Mộc có 2 chân rời.' },
  { kana: 'マ', romaji: 'ma', row: 'M', example: 'マップ', exampleVi: 'bản đồ', tipVi: 'Góc nhọn có chấm chân.' },
  { kana: 'ミ', romaji: 'mi', row: 'M', example: 'ミルク', exampleVi: 'sữa tươi', tipVi: 'Ba nét song song nghiêng.' },
  { kana: 'ム', romaji: 'mu', row: 'M', example: 'ムード', exampleVi: 'tâm trạng', tipVi: 'Hình tam giác mở.' },
  { kana: 'メ', romaji: 'me', row: 'M', example: 'メニュー', exampleVi: 'thực đơn', tipVi: 'Hai nét cắt chéo như chữ X.' },
  { kana: 'モ', romaji: 'mo', row: 'M', example: 'モデル', exampleVi: 'người mẫu', tipVi: 'Góc cạnh hóa của も.' },
  { kana: 'ヤ', romaji: 'ya', row: 'Y', example: 'ヤクルト', exampleVi: 'sữa chua uống', tipVi: 'Góc cạnh hóa của や.' },
  { kana: 'ユ', romaji: 'yu', row: 'Y', example: 'ユニフォーム', exampleVi: 'đồng phục', tipVi: 'Giống số 1 nằm ngang có đế dài.' },
  { kana: 'ヨ', romaji: 'yo', row: 'Y', example: 'ヨーグルト', exampleVi: 'sữa chua', tipVi: 'Giống chữ E quay ngược.' },
  { kana: 'ラ', romaji: 'ra', row: 'R', example: 'ラーメン', exampleVi: 'mì Ramen', tipVi: 'Giống フ có thêm 1 gạch ngang trên đầu.' },
  { kana: 'リ', romaji: 'ri', row: 'R', example: 'リズム', exampleVi: 'nhịp điệu', tipVi: 'Giống り nhưng nét thẳng sắc.' },
  { kana: 'ル', romaji: 'ru', row: 'R', example: 'ルール', exampleVi: 'quy tắc', tipVi: 'Hai chân bước rẽ sang hai bên.' },
  { kana: 'レ', romaji: 're', row: 'R', example: 'レストラン', exampleVi: 'nhà hàng', tipVi: 'Nét hất chữ V lệch phải.' },
  { kana: 'ロ', romaji: 'ro', row: 'R', example: 'ロボット', exampleVi: 'rô-bốt', tipVi: 'Hình vuông như chữ Khẩu (口).' },
  { kana: 'ワ', romaji: 'wa', row: 'W', example: 'ワイン', exampleVi: 'rượu vang', tipVi: 'Giống ウ nhưng bỏ nét chấm trên đỉnh.' },
  { kana: 'ヲ', romaji: 'wo', row: 'W', example: '—', exampleVi: 'trợ từ (ít dùng)', tipVi: 'Hai gạch ngang + nét cong xuống.' },
  { kana: 'ン', romaji: 'n', row: 'W', example: 'パン', exampleVi: 'bánh mì', tipVi: '1 chấm nằm ngang + hất LÊN (phân biệt với ソ!).' },
];

export const KANA_MODIFIERS = [
  {
    title: 'Biến âm đục (Dakuten ゛) — K→G · S→Z · T→D · H→B',
    items: [
      { kana: 'が ぎ ぐ げ ご', romaji: 'ga gi gu ge go', ex: 'がっこう (gakkou = trường học)' },
      { kana: 'ざ じ ず ぜ ぞ', romaji: 'za ji zu ze zo', ex: 'じかん (jikan = thời gian)' },
      { kana: 'だ ぢ づ で ど', romaji: 'da ji zu de do', ex: 'でんしゃ (densha = tàu điện)' },
      { kana: 'ば び ぶ べ ぼ', romaji: 'ba bi bu be bo', ex: 'ばんごはん (bữa tối)' },
    ],
  },
  {
    title: 'Biến âm bán đục (Handakuten ゜) — H→P',
    items: [
      { kana: 'ぱ ぴ ぷ ぺ ぽ', romaji: 'pa pi pu pe po', ex: 'パン (pan = bánh mì) · さんぽ (đi dạo)' },
    ],
  },
  {
    title: 'Âm ghép (Yoon — đủ 11 hàng) & Âm ngắt (っ) · Trường âm (ー)',
    items: [
      { kana: 'きゃ · きゅ · きょ', romaji: 'kya · kyu · kyo', ex: 'きょうと (Kyoto) · きょう (hôm nay)' },
      { kana: 'しゃ · しゅ · しょ', romaji: 'sha · shu · sho', ex: 'しゃしん (ảnh) · しゅくだい (bài tập)' },
      { kana: 'ちゃ · ちゅ · ちょ', romaji: 'cha · chu · cho', ex: 'おちゃ (trà) · ちょっと (một chút)' },
      { kana: 'にゃ · にゅ · にょ', romaji: 'nya · nyu · nyo', ex: 'ぎゅうにゅう (sữa bò) · にゃん (tiếng mèo) · にょきにょき (mọc lên)' },
      { kana: 'ひゃ · ひゅ · ひょ', romaji: 'hya · hyu · hyo', ex: 'ひゃく (một trăm) · ひょう (bảng biểu)' },
      { kana: 'みゃ · みゅ · みょ', romaji: 'mya · myu · myo', ex: 'みょうじ (họ tên) · みゃく (mạch đập)' },
      { kana: 'りゃ · りゅ · りょ', romaji: 'rya · ryu · ryo', ex: 'りょこう (du lịch) · りゅうがく (du học)' },
      { kana: 'ぎゃ · ぎゅ · ぎょ', romaji: 'gya · gyu · gyo', ex: 'ぎゅうにく (thịt bò) · ぎょうざ (há cảo)' },
      { kana: 'じゃ · じゅ · じょ', romaji: 'ja · ju · jo', ex: 'じゅぎょう (tiết học) · じょうず (giỏi)' },
      { kana: 'びゃ · びゅ · びょ', romaji: 'bya · byu · byo', ex: 'びょういん (bệnh viện) · さんびゃく (ba trăm)' },
      { kana: 'ぴゃ · ぴゅ · ぴょ', romaji: 'pya · pyu · pyo', ex: 'ろっぴゃく (sáu trăm) · はっぴょう (thuyết trình)' },
      { kana: 'っ (Sokuon) · ー (Trường âm)', romaji: 'nhân đôi phụ âm · kéo dài', ex: 'きって (kitte = tem) · コーヒー (koohii = cà phê)' },
    ],
  },
];

export const JAPANESE_KANJI_CARDS: KanjiCardItem[] = [
  { char: '日', hanViet: 'NHẬT', onyomi: 'ニチ · ジツ', kunyomi: 'ひ · か', meaningVi: 'mặt trời / ngày / Nhật Bản', jlpt: 'N5', radicalVi: 'Bộ Nhật (mặt trời)', compounds: [{ word: '日本', reading: 'にほん', vi: 'Nhật Bản' }, { word: '毎日', reading: 'まいにち', vi: 'mỗi ngày' }] },
  { char: '月', hanViet: 'NGUYỆT', onyomi: 'ゲツ · ガツ', kunyomi: 'つき', meaningVi: 'mặt trăng / tháng', jlpt: 'N5', radicalVi: 'Bộ Nguyệt (trăng)', compounds: [{ word: '一月', reading: 'いちがつ', vi: 'tháng 1' }, { word: '月曜日', reading: 'げつようび', vi: 'thứ Hai' }] },
  { char: '水', hanViet: 'THỦY', onyomi: 'スイ', kunyomi: 'みず', meaningVi: 'nước', jlpt: 'N5', radicalVi: 'Bộ Thủy (dòng nước)', compounds: [{ word: '水', reading: 'みず', vi: 'nước lọc' }, { word: '水曜日', reading: 'すいようび', vi: 'thứ Tư' }] },
  { char: '火', hanViet: 'HỎA', onyomi: 'カ', kunyomi: 'ひ', meaningVi: 'lửa', jlpt: 'N5', radicalVi: 'Bộ Hỏa (ngọn lửa)', compounds: [{ word: '火曜日', reading: 'かようび', vi: 'thứ Ba' }, { word: '花火', reading: 'はなび', vi: 'pháo hoa' }] },
  { char: '木', hanViet: 'MỘC', onyomi: 'モク · ボク', kunyomi: 'き', meaningVi: 'cây / gỗ', jlpt: 'N5', radicalVi: 'Bộ Mộc (cái cây)', compounds: [{ word: '木', reading: 'き', vi: 'cái cây' }, { word: '木曜日', reading: 'もくようび', vi: 'thứ Năm' }] },
  { char: '金', hanViet: 'KIM', onyomi: 'キン', kunyomi: 'かね', meaningVi: 'vàng / tiền', jlpt: 'N5', radicalVi: 'Bộ Kim (kim loại)', compounds: [{ word: 'お金', reading: 'おかね', vi: 'tiền bạc' }, { word: '金曜日', reading: 'きんようび', vi: 'thứ Sáu' }] },
  { char: '土', hanViet: 'THỔ', onyomi: 'ド · ト', kunyomi: 'つち', meaningVi: 'đất', jlpt: 'N5', radicalVi: 'Bộ Thổ (đất)', compounds: [{ word: '土曜日', reading: 'どようび', vi: 'thứ Bảy' }, { word: 'お土産', reading: 'おみやげ', vi: 'quà lưu niệm' }] },
  { char: '人', hanViet: 'NHÂN', onyomi: 'ジン · ニン', kunyomi: 'ひと', meaningVi: 'người', jlpt: 'N5', radicalVi: 'Bộ Nhân (người đi)', compounds: [{ word: '日本人', reading: 'にほんじん', vi: 'người Nhật' }, { word: 'ベトナム人', reading: 'ベトナムじん', vi: 'người Việt Nam' }] },
  { char: '学', hanViet: 'HỌC', onyomi: 'ガク', kunyomi: 'まな(ぶ)', meaningVi: 'học tập', jlpt: 'N5', radicalVi: 'Bộ Tử (trẻ học dưới mái)', compounds: [{ word: '学生', reading: 'がくせい', vi: 'học sinh / sinh viên' }, { word: '大学', reading: 'だいがく', vi: 'đại học' }] },
  { char: '生', hanViet: 'SINH', onyomi: 'セイ · ショウ', kunyomi: 'い(きる) · う(まれる)', meaningVi: 'sống / sinh ra', jlpt: 'N5', radicalVi: 'Bộ Sinh (mầm cây)', compounds: [{ word: '先生', reading: 'せんせい', vi: 'giáo viên / tiên sinh' }, { word: '生活', reading: 'せいかつ', vi: 'đời sống' }] },
  { char: '先', hanViet: 'TIÊN', onyomi: 'セン', kunyomi: 'さき', meaningVi: 'trước / tiên phong', jlpt: 'N5', radicalVi: 'Bộ Nhi (bước đi trước)', compounds: [{ word: '先生', reading: 'せんせい', vi: 'thầy cô giáo' }, { word: '先週', reading: 'せんしゅう', vi: 'tuần trước' }] },
  { char: '語', hanViet: 'NGỮ', onyomi: 'ゴ', kunyomi: 'かた(る)', meaningVi: 'ngôn ngữ / lời nói', jlpt: 'N5', radicalVi: 'Bộ Ngôn (言 lời nói)', compounds: [{ word: '日本語', reading: 'にほんご', vi: 'tiếng Nhật' }, { word: '英語', reading: 'えいご', vi: 'tiếng Anh' }] },
  { char: '食', hanViet: 'THỰC', onyomi: 'ショク', kunyomi: 'た(べる)', meaningVi: 'ăn / ẩm thực', jlpt: 'N5', radicalVi: 'Bộ Thực (đồ ăn)', compounds: [{ word: '食べる', reading: 'たべる', vi: 'ăn' }, { word: '食事', reading: 'しょくじ', vi: 'bữa ăn' }] },
  { char: '飲', hanViet: 'ẨM', onyomi: 'イン', kunyomi: 'の(む)', meaningVi: 'uống', jlpt: 'N5', radicalVi: 'Bộ Thực + Khiếm', compounds: [{ word: '飲む', reading: 'のむ', vi: 'uống' }, { word: '飲み物', reading: 'のみもの', vi: 'đồ uống' }] },
  { char: '行', hanViet: 'HÀNH', onyomi: 'コウ · ギョウ', kunyomi: 'い(く)', meaningVi: 'đi / thực hành', jlpt: 'N5', radicalVi: 'Bộ Hành (ngã tư)', compounds: [{ word: '行く', reading: 'いく', vi: 'đi' }, { word: '旅行', reading: 'りょこう', vi: 'du lịch' }] },
  { char: '来', hanViet: 'LAI', onyomi: 'ライ', kunyomi: 'く(る)', meaningVi: 'đến / tới', jlpt: 'N5', radicalVi: 'Bộ Mộc (lúa chín)', compounds: [{ word: '来る', reading: 'くる', vi: 'đến' }, { word: '来週', reading: 'らいしゅう', vi: 'tuần tới' }] },
  { char: '見', hanViet: 'KIẾN', onyomi: 'ケン', kunyomi: 'み(る)', meaningVi: 'nhìn / xem', jlpt: 'N5', radicalVi: 'Bộ Kiến (mắt trên chân)', compounds: [{ word: '見る', reading: 'みる', vi: 'xem / nhìn' }, { word: '意見', reading: 'いけん', vi: 'ý kiến' }] },
  { char: '聞', hanViet: 'VĂN', onyomi: 'ブン · モン', kunyomi: 'き(く)', meaningVi: 'nghe / hỏi', jlpt: 'N5', radicalVi: 'Bộ Môn (cổng) + Nhĩ (tai)', compounds: [{ word: '聞く', reading: 'きく', vi: 'nghe / hỏi' }, { word: '新聞', reading: 'しんぶん', vi: 'báo chí (tân văn)' }] },
  { char: '話', hanViet: 'THOẠI', onyomi: 'ワ', kunyomi: 'はな(す)', meaningVi: 'nói chuyện', jlpt: 'N5', radicalVi: 'Bộ Ngôn (言) + Thiệt (lưỡi)', compounds: [{ word: '話す', reading: 'はなす', vi: 'nói chuyện' }, { word: '電話', reading: 'でんわ', vi: 'điện thoại' }] },
  { char: '読', hanViet: 'ĐỘC', onyomi: 'ドク', kunyomi: 'よ(む)', meaningVi: 'đọc', jlpt: 'N5', radicalVi: 'Bộ Ngôn (言)', compounds: [{ word: '読む', reading: 'よむ', vi: 'đọc sách' }, { word: '読書', reading: 'どくしょ', vi: 'việc đọc sách' }] },
  { char: '書', hanViet: 'THƯ', onyomi: 'ショ', kunyomi: 'か(く)', meaningVi: 'viết / sách', jlpt: 'N5', radicalVi: 'Bộ Viết (bút lông)', compounds: [{ word: '書く', reading: 'かく', vi: 'viết' }, { word: '図書館', reading: 'としょかん', vi: 'thư viện' }] },
  { char: '電', hanViet: 'ĐIỆN', onyomi: 'デン', kunyomi: '—', meaningVi: 'điện', jlpt: 'N5', radicalVi: 'Bộ Vũ (mưa + tia chớp)', compounds: [{ word: '電車', reading: 'でんしゃ', vi: 'tàu điện' }, { word: '電話', reading: 'でんわ', vi: 'điện thoại' }] },
  { char: '車', hanViet: 'XA', onyomi: 'シャ', kunyomi: 'くるま', meaningVi: 'xe cộ', jlpt: 'N5', radicalVi: 'Bộ Xa (bánh xe)', compounds: [{ word: '車', reading: 'くるま', vi: 'ô tô' }, { word: '自転車', reading: 'じてんしゃ', vi: 'xe đạp' }] },
  { char: '駅', hanViet: 'DỊCH', onyomi: 'エキ', kunyomi: '—', meaningVi: 'nhà ga', jlpt: 'N5', radicalVi: 'Bộ Mã (ngựa trạm dịch)', compounds: [{ word: '駅', reading: 'えき', vi: 'nhà ga tàu' }, { word: '東京駅', reading: 'とうきょうえき', vi: 'ga Tokyo' }] },
  { char: '時', hanViet: 'THỜI', onyomi: 'ジ', kunyomi: 'とき', meaningVi: 'giờ / thời gian', jlpt: 'N5', radicalVi: 'Bộ Nhật + Tự', compounds: [{ word: '時間', reading: 'じかん', vi: 'thời gian' }, { word: '時計', reading: 'とけい', vi: 'đồng hồ' }] },
  { char: '間', hanViet: 'GIAN', onyomi: 'カン · ケン', kunyomi: 'あいだ · ま', meaningVi: 'khoảng giữa / không gian', jlpt: 'N5', radicalVi: 'Bộ Môn (cổng) + Nhật (nắng)', compounds: [{ word: '時間', reading: 'じかん', vi: 'thời gian' }, { word: '人間', reading: 'にんげん', vi: 'con người' }] },
  { char: '今', hanViet: 'KIM', onyomi: 'コン', kunyomi: 'いま', meaningVi: 'bây giờ / hôm nay', jlpt: 'N5', radicalVi: 'Bộ Nhân (mái che)', compounds: [{ word: '今', reading: 'いま', vi: 'bây giờ' }, { word: '今日', reading: 'きょう', vi: 'hôm nay' }] },
  { char: '花', hanViet: 'HOA', onyomi: 'カ', kunyomi: 'はな', meaningVi: 'bông hoa', jlpt: 'N5', radicalVi: 'Bộ Thảo (艹 thực vật)', compounds: [{ word: '花', reading: 'はな', vi: 'hoa' }, { word: '花見', reading: 'はなみ', vi: 'ngắm hoa anh đào' }] },
  { char: '高', hanViet: 'CAO', onyomi: 'コウ', kunyomi: 'たか(い)', meaningVi: 'cao / đắt', jlpt: 'N5', radicalVi: 'Bộ Cao (lầu cao)', compounds: [{ word: '高い', reading: 'たかい', vi: 'cao / đắt' }, { word: '高校', reading: 'こうこう', vi: 'trường cấp 3' }] },
  { char: '安', hanViet: 'AN', onyomi: 'アン', kunyomi: 'やす(い)', meaningVi: 'rẻ / bình an', jlpt: 'N5', radicalVi: 'Bộ Miên (mái) + Nữ', compounds: [{ word: '安い', reading: 'やすい', vi: 'rẻ' }, { word: '安心', reading: 'あんしん', vi: 'an tâm' }] },
  { char: '新', hanViet: 'TÂN', onyomi: 'シン', kunyomi: 'あたら(しい)', meaningVi: 'mới', jlpt: 'N5', radicalVi: 'Bộ Cân (rìu đẽo gỗ mới)', compounds: [{ word: '新しい', reading: 'あたらしい', vi: 'mới mẻ' }, { word: '新幹線', reading: 'しんかんせん', vi: 'tàu siêu tốc Shinkansen' }] },
  { char: '会', hanViet: 'HỘI', onyomi: 'カイ', kunyomi: 'あ(う)', meaningVi: 'gặp gỡ / công ty', jlpt: 'N4', radicalVi: 'Bộ Nhân (tụ họp)', compounds: [{ word: '会社', reading: 'かいしゃ', vi: 'công ty' }, { word: '会議', reading: 'かいぎ', vi: 'cuộc họp' }] },
  { char: '社', hanViet: 'XÃ', onyomi: 'シャ', kunyomi: 'やしろ', meaningVi: 'công ty / xã hội / đền', jlpt: 'N4', radicalVi: 'Bộ Thị + Thổ', compounds: [{ word: '会社', reading: 'かいしゃ', vi: 'công ty' }, { word: '社会', reading: 'しゃかい', vi: 'xã hội' }] },
  { char: '仕', hanViet: 'SĨ', onyomi: 'シ', kunyomi: 'つか(える)', meaningVi: 'phụng sự / làm việc', jlpt: 'N4', radicalVi: 'Bộ Nhân đứng (亻)', compounds: [{ word: '仕事', reading: 'しごと', vi: 'công việc' }] },
  { char: '事', hanViet: 'SỰ', onyomi: 'ジ', kunyomi: 'こと', meaningVi: 'việc / sự việc', jlpt: 'N4', radicalVi: 'Bộ Quyết', compounds: [{ word: '仕事', reading: 'しごと', vi: 'công việc' }, { word: '食事', reading: 'しょくじ', vi: 'bữa ăn' }] },
  { char: '旅', hanViet: 'LỮ', onyomi: 'リョ', kunyomi: 'たび', meaningVi: 'du hành / lữ khách', jlpt: 'N4', radicalVi: 'Bộ Phương (lá cờ)', compounds: [{ word: '旅行', reading: 'りょこう', vi: 'du lịch' }, { word: '旅館', reading: 'りょかん', vi: 'lữ quán truyền thống' }] },
  { char: '春', hanViet: 'XUÂN', onyomi: 'シュン', kunyomi: 'はる', meaningVi: 'mùa xuân', jlpt: 'N4', radicalVi: 'Bộ Nhật (nắng xuân)', compounds: [{ word: '春', reading: 'はる', vi: 'mùa xuân' }, { word: '春休み', reading: 'はるやすみ', vi: 'kỳ nghỉ xuân' }] },
  { char: '夏', hanViet: 'HẠ', onyomi: 'カ', kunyomi: 'なつ', meaningVi: 'mùa hè', jlpt: 'N4', radicalVi: 'Bộ Tuy', compounds: [{ word: '夏', reading: 'なつ', vi: 'mùa hè' }, { word: '夏休み', reading: 'なつやすみ', vi: 'kỳ nghỉ hè' }] },
  { char: '秋', hanViet: 'THU', onyomi: 'シュウ', kunyomi: 'あき', meaningVi: 'mùa thu', jlpt: 'N4', radicalVi: 'Bộ Hòa (lúa) + Hỏa (lá đỏ)', compounds: [{ word: '秋', reading: 'あき', vi: 'mùa thu' }] },
  { char: '冬', hanViet: 'ĐÔNG', onyomi: 'トウ', kunyomi: 'ふゆ', meaningVi: 'mùa đông', jlpt: 'N4', radicalVi: 'Bộ Băng (băng giá)', compounds: [{ word: '冬', reading: 'ふゆ', vi: 'mùa đông' }] },
  { char: '天', hanViet: 'THIÊN', onyomi: 'テン', kunyomi: 'あめ', meaningVi: 'bầu trời', jlpt: 'N5', radicalVi: 'Bộ Đại (người đội trời)', compounds: [{ word: '天気', reading: 'てんき', vi: 'thời tiết' }] },
  { char: '気', hanViet: 'KHÍ', onyomi: 'キ', kunyomi: '—', meaningVi: 'khí / tinh thần', jlpt: 'N5', radicalVi: 'Bộ Khí (hơi bốc lên)', compounds: [{ word: '元気', reading: 'げんき', vi: 'khỏe mạnh' }, { word: '天気', reading: 'てんき', vi: 'thời tiết' }] },
  { char: '雨', hanViet: 'VŨ', onyomi: 'ウ', kunyomi: 'あめ', meaningVi: 'mưa', jlpt: 'N5', radicalVi: 'Bộ Vũ (giọt mưa rơi)', compounds: [{ word: '雨', reading: 'あめ', vi: 'mưa' }] },
  { char: '山', hanViet: 'SƠN', onyomi: 'サン', kunyomi: 'やま', meaningVi: 'núi', jlpt: 'N5', radicalVi: 'Bộ Sơn (3 đỉnh núi)', compounds: [{ word: '富士山', reading: 'ふじさん', vi: 'núi Phú Sĩ' }] },
  { char: '川', hanViet: 'XUYÊN', onyomi: 'セン', kunyomi: 'かわ', meaningVi: 'sông', jlpt: 'N5', radicalVi: 'Bộ Xuyên (3 dòng chảy)', compounds: [{ word: '川', reading: 'かわ', vi: 'con sông' }] },
  { char: '国', hanViet: 'QUỐC', onyomi: 'コク', kunyomi: 'くに', meaningVi: 'đất nước', jlpt: 'N5', radicalVi: 'Bộ Vi (biên giới) + Ngọc', compounds: [{ word: '外国', reading: 'がいこく', vi: 'nước ngoài' }, { word: '国際', reading: 'こくさい', vi: 'quốc tế' }] },
  { char: '大', hanViet: 'ĐẠI', onyomi: 'ダイ · タイ', kunyomi: 'おお(きい)', meaningVi: 'to lớn', jlpt: 'N5', radicalVi: 'Bộ Đại (người dang tay)', compounds: [{ word: '大学', reading: 'だいがく', vi: 'đại học' }, { word: '大切', reading: 'たいせつ', vi: 'quan trọng' }] },
  { char: '小', hanViet: 'TIỂU', onyomi: 'ショウ', kunyomi: 'ちい(さい)', meaningVi: 'nhỏ bé', jlpt: 'N5', radicalVi: 'Bộ Tiểu', compounds: [{ word: '小さい', reading: 'ちいさい', vi: 'nhỏ bé' }, { word: '小学校', reading: 'しょうがっこう', vi: 'trường tiểu học' }] },
  { char: '好', hanViet: 'HẢO', onyomi: 'コウ', kunyomi: 'す(き)', meaningVi: 'thích / tốt đẹp', jlpt: 'N4', radicalVi: 'Bộ Nữ (女) + Tử (子)', compounds: [{ word: '好き', reading: 'すき', vi: 'thích' }, { word: '大好き', reading: 'だいすき', vi: 'rất thích' }] },
  { char: '心', hanViet: 'TÂM', onyomi: 'シン', kunyomi: 'こころ', meaningVi: 'trái tim / tấm lòng', jlpt: 'N4', radicalVi: 'Bộ Tâm', compounds: [{ word: '安心', reading: 'あんしん', vi: 'an tâm' }, { word: '中心', reading: 'ちゅうしん', vi: 'trung tâm' }] },
  { char: '一', hanViet: 'NHẤT', onyomi: 'イチ · イツ', kunyomi: 'ひと(つ)', meaningVi: 'số một', jlpt: 'N5', radicalVi: 'Bộ Nhất (1 nét ngang)', compounds: [{ word: '一人', reading: 'ひとり', vi: 'một người' }, { word: '一番', reading: 'いちばん', vi: 'số một / nhất' }] },
  { char: '二', hanViet: 'NHỊ', onyomi: 'ニ', kunyomi: 'ふた(つ)', meaningVi: 'số hai', jlpt: 'N5', radicalVi: 'Bộ Nhị (2 nét ngang)', compounds: [{ word: '二人', reading: 'ふたり', vi: 'hai người' }, { word: '二月', reading: 'にがつ', vi: 'tháng 2' }] },
  { char: '三', hanViet: 'TAM', onyomi: 'サン', kunyomi: 'みっ(つ)', meaningVi: 'số ba', jlpt: 'N5', radicalVi: 'Bộ Nhất (3 nét ngang)', compounds: [{ word: '三時', reading: 'さんじ', vi: '3 giờ' }, { word: '三日', reading: 'みっか', vi: 'ngày mồng 3' }] },
  { char: '四', hanViet: 'TỨ', onyomi: 'シ', kunyomi: 'よん · よっ(つ)', meaningVi: 'số bốn', jlpt: 'N5', radicalVi: 'Bộ Vi (khung vuông)', compounds: [{ word: '四人', reading: 'よにん', vi: '4 người' }, { word: '四月', reading: 'しがつ', vi: 'tháng 4' }] },
  { char: '五', hanViet: 'NGŨ', onyomi: 'ゴ', kunyomi: 'いつ(つ)', meaningVi: 'số năm', jlpt: 'N5', radicalVi: 'Bộ Nhị', compounds: [{ word: '五分', reading: 'ごふん', vi: '5 phút' }, { word: '五月', reading: 'ごがつ', vi: 'tháng 5' }] },
  { char: '六', hanViet: 'LỤC', onyomi: 'ロク', kunyomi: 'むっ(つ)', meaningVi: 'số sáu', jlpt: 'N5', radicalVi: 'Bộ Bát', compounds: [{ word: '六時', reading: 'ろくじ', vi: '6 giờ' }, { word: '六月', reading: 'ろくがつ', vi: 'tháng 6' }] },
  { char: '七', hanViet: 'THẤT', onyomi: 'シチ', kunyomi: 'なな(つ)', meaningVi: 'số bảy', jlpt: 'N5', radicalVi: 'Bộ Nhất', compounds: [{ word: '七時', reading: 'しちじ', vi: '7 giờ' }, { word: '七日', reading: 'なのか', vi: 'ngày mồng 7' }] },
  { char: '八', hanViet: 'BÁT', onyomi: 'ハチ', kunyomi: 'やっ(つ)', meaningVi: 'số tám', jlpt: 'N5', radicalVi: 'Bộ Bát', compounds: [{ word: '八月', reading: 'はちがつ', vi: 'tháng 8' }, { word: '八百屋', reading: 'やおや', vi: 'tiệm rau củ' }] },
  { char: '九', hanViet: 'CỬU', onyomi: 'キュウ · ク', kunyomi: 'ここの(つ)', meaningVi: 'số chín', jlpt: 'N5', radicalVi: 'Bộ Ất', compounds: [{ word: '九時', reading: 'くじ', vi: '9 giờ' }, { word: '九月', reading: 'くがつ', vi: 'tháng 9' }] },
  { char: '十', hanViet: 'THẬP', onyomi: 'ジュウ', kunyomi: 'とお', meaningVi: 'số mười', jlpt: 'N5', radicalVi: 'Bộ Thập (chữ thập)', compounds: [{ word: '十分', reading: 'じゅっぷん', vi: '10 phút' }, { word: '十月', reading: 'じゅうがつ', vi: 'tháng 10' }] },
  { char: '百', hanViet: 'BÁCH', onyomi: 'ヒャク', kunyomi: '—', meaningVi: 'một trăm', jlpt: 'N5', radicalVi: 'Bộ Bạch', compounds: [{ word: '百円', reading: 'ひゃくえん', vi: '100 yên' }, { word: '三百', reading: 'さんびゃく', vi: '300' }] },
  { char: '千', hanViet: 'THIÊN', onyomi: 'セン', kunyomi: 'ち', meaningVi: 'một nghìn', jlpt: 'N5', radicalVi: 'Bộ Thập', compounds: [{ word: '千円', reading: 'せんえん', vi: '1.000 yên' }, { word: '三千', reading: 'さんぜん', vi: '3.000' }] },
  { char: '万', hanViet: 'VẠN', onyomi: 'マン · バン', kunyomi: '—', meaningVi: 'mười nghìn (1 vạn)', jlpt: 'N5', radicalVi: 'Bộ Nhất', compounds: [{ word: '一万円', reading: 'いちまんえん', vi: '10.000 yên' }, { word: '万が一', reading: 'まんがいち', vi: 'nhỡ đâu / vạn nhất' }] },
  { char: '円', hanViet: 'VIÊN', onyomi: 'エン', kunyomi: 'まる(い)', meaningVi: 'đồng Yên / hình tròn', jlpt: 'N5', radicalVi: 'Bộ Quynh', compounds: [{ word: '五百円', reading: 'ごひゃくえん', vi: '500 yên' }, { word: '円高', reading: 'えんだか', vi: 'đồng Yên tăng giá' }] },
  { char: '年', hanViet: 'NIÊN', onyomi: 'ネン', kunyomi: 'とし', meaningVi: 'năm / tuổi tác', jlpt: 'N5', radicalVi: 'Bộ Can', compounds: [{ word: '今年', reading: 'ことし', vi: 'năm nay' }, { word: '来年', reading: 'らいねん', vi: 'năm sau' }] },
  { char: '分', hanViet: 'PHÂN', onyomi: 'フン · ブン', kunyomi: 'わ(かる)', meaningVi: 'phút / chia / hiểu', jlpt: 'N5', radicalVi: 'Bộ Đao (chia đôi)', compounds: [{ word: '五分', reading: 'ごふん', vi: '5 phút' }, { word: '自分', reading: 'じぶん', vi: 'bản thân' }] },
  { char: '半', hanViet: 'BÁN', onyomi: 'ハン', kunyomi: 'なか(ば)', meaningVi: 'một nửa / rưỡi', jlpt: 'N5', radicalVi: 'Bộ Thập', compounds: [{ word: '三時半', reading: 'さんじはん', vi: '3 giờ rưỡi' }, { word: '半年', reading: 'はんとし', vi: 'nửa năm' }] },
  { char: '午', hanViet: 'NGỌ', onyomi: 'ゴ', kunyomi: '—', meaningVi: 'buổi trưa', jlpt: 'N5', radicalVi: 'Bộ Thập', compounds: [{ word: '午前', reading: 'ごぜん', vi: 'buổi sáng (AM)' }, { word: '午後', reading: 'ごご', vi: 'buổi chiều (PM)' }] },
  { char: '前', hanViet: 'TIỀN', onyomi: 'ゼン', kunyomi: 'まえ', meaningVi: 'phía trước / trước khi', jlpt: 'N5', radicalVi: 'Bộ Đao', compounds: [{ word: '名前', reading: 'なまえ', vi: 'tên gọi' }, { word: '駅前', reading: 'えきまえ', vi: 'trước nhà ga' }] },
  { char: '後', hanViet: 'HẬU', onyomi: 'ゴ · コウ', kunyomi: 'うし(ろ) · あと', meaningVi: 'phía sau / sau khi', jlpt: 'N5', radicalVi: 'Bộ Xích', compounds: [{ word: '後ろ', reading: 'うしろ', vi: 'phía sau' }, { word: '最後', reading: 'さいご', vi: 'cuối cùng' }] },
  { char: '上', hanViet: 'THƯỢNG', onyomi: 'ジョウ', kunyomi: 'うえ · あ(がる)', meaningVi: 'bên trên / tăng lên', jlpt: 'N5', radicalVi: 'Bộ Nhất (chỉ lên trên)', compounds: [{ word: '上手', reading: 'じょうず', vi: 'giỏi / khéo' }, { word: '以上', reading: 'いじょう', vi: 'trở lên / hết' }] },
  { char: '下', hanViet: 'HẠ', onyomi: 'カ · ゲ', kunyomi: 'した · さ(がる)', meaningVi: 'bên dưới / giảm xuống', jlpt: 'N5', radicalVi: 'Bộ Nhất (chỉ xuống dưới)', compounds: [{ word: '地下鉄', reading: 'ちかてつ', vi: 'tàu điện ngầm' }, { word: '下手', reading: 'へた', vi: 'kém' }] },
  { char: '中', hanViet: 'TRUNG', onyomi: 'チュウ', kunyomi: 'なか', meaningVi: 'bên trong / ở giữa', jlpt: 'N5', radicalVi: 'Bộ Cổn (xuyên tâm)', compounds: [{ word: '中国', reading: 'ちゅうごく', vi: 'Trung Quốc' }, { word: '一日中', reading: 'いちにちじゅう', vi: 'suốt cả ngày' }] },
  { char: '左', hanViet: 'TẢ', onyomi: 'サ', kunyomi: 'ひだり', meaningVi: 'bên trái', jlpt: 'N5', radicalVi: 'Bộ Công (工)', compounds: [{ word: '左', reading: 'ひだり', vi: 'bên trái' }, { word: '左右', reading: 'さゆう', vi: 'trái phải' }] },
  { char: '右', hanViet: 'HỮU', onyomi: 'ウ · ユウ', kunyomi: 'みぎ', meaningVi: 'bên phải', jlpt: 'N5', radicalVi: 'Bộ Khẩu (口)', compounds: [{ word: '右', reading: 'みぎ', vi: 'bên phải' }, { word: '右側', reading: 'みぎがわ', vi: 'phía bên phải' }] },
  { char: '東', hanViet: 'ĐÔNG', onyomi: 'トウ', kunyomi: 'ひがし', meaningVi: 'hướng Đông', jlpt: 'N5', radicalVi: 'Bộ Mộc + Nhật (nắng qua cây)', compounds: [{ word: '東京', reading: 'とうきょう', vi: 'Tokyo (Đông Kinh)' }, { word: '東口', reading: 'ひがしぐち', vi: 'cửa Đông' }] },
  { char: '西', hanViet: 'TÂY', onyomi: 'セイ · サイ', kunyomi: 'にし', meaningVi: 'hướng Tây', jlpt: 'N5', radicalVi: 'Bộ Tây', compounds: [{ word: '西', reading: 'にし', vi: 'hướng Tây' }, { word: '関西', reading: 'かんさい', vi: 'vùng Kansai' }] },
  { char: '南', hanViet: 'NAM', onyomi: 'ナン', kunyomi: 'みなみ', meaningVi: 'hướng Nam', jlpt: 'N5', radicalVi: 'Bộ Thập', compounds: [{ word: '南', reading: 'みなみ', vi: 'hướng Nam' }, { word: '東南アジア', reading: 'とうなんあじあ', vi: 'Đông Nam Á' }] },
  { char: '北', hanViet: 'BẮC', onyomi: 'ホク', kunyomi: 'きた', meaningVi: 'hướng Bắc', jlpt: 'N5', radicalVi: 'Bộ Chủy', compounds: [{ word: '北', reading: 'きた', vi: 'hướng Bắc' }, { word: '北海道', reading: 'ほっかいどう', vi: 'Hokkaido' }] },
  { char: '口', hanViet: 'KHẨU', onyomi: 'コウ · ク', kunyomi: 'くち', meaningVi: 'cái miệng / lối ra vào', jlpt: 'N5', radicalVi: 'Bộ Khẩu', compounds: [{ word: '入口', reading: 'いりぐち', vi: 'lối vào' }, { word: '出口', reading: 'でぐち', vi: 'lối ra' }] },
  { char: '目', hanViet: 'MỤC', onyomi: 'モク', kunyomi: 'め', meaningVi: 'đôi mắt / mục tiêu', jlpt: 'N5', radicalVi: 'Bộ Mục', compounds: [{ word: '目的', reading: 'もくてき', vi: 'mục đích' }, { word: '目標', reading: 'もくひょう', vi: 'mục tiêu' }] },
  { char: '耳', hanViet: 'NHĨ', onyomi: 'ジ', kunyomi: 'みみ', meaningVi: 'đôi tai', jlpt: 'N5', radicalVi: 'Bộ Nhĩ', compounds: [{ word: '耳', reading: 'みみ', vi: 'đôi tai' }, { word: '早耳', reading: 'はやみみ', vi: 'thính tai / nhanh nhạy tin tức' }] },
  { char: '手', hanViet: 'THỦ', onyomi: 'シュ', kunyomi: 'て', meaningVi: 'bàn tay', jlpt: 'N5', radicalVi: 'Bộ Thủ', compounds: [{ word: '手紙', reading: 'てがみ', vi: 'bức thư' }, { word: '手伝う', reading: 'てつだう', vi: 'giúp đỡ' }] },
  { char: '足', hanViet: 'TÚC', onyomi: 'ソク', kunyomi: 'あし · た(りる)', meaningVi: 'bàn chân / đầy đủ', jlpt: 'N5', radicalVi: 'Bộ Túc', compounds: [{ word: '足', reading: 'あし', vi: 'chân' }, { word: '遠足', reading: 'えんそく', vi: 'chuyến dã ngoại' }] },
  { char: '力', hanViet: 'LỰC', onyomi: 'リョク · リキ', kunyomi: 'ちから', meaningVi: 'sức mạnh / năng lực', jlpt: 'N5', radicalVi: 'Bộ Lực', compounds: [{ word: '努力', reading: 'どりょく', vi: 'nỗ lực' }, { word: '能力', reading: 'のうりょく', vi: 'năng lực' }] },
  { char: '名', hanViet: 'DANH', onyomi: 'メイ · ミョウ', kunyomi: 'な', meaningVi: 'tên / danh tiếng', jlpt: 'N5', radicalVi: 'Bộ Tịch + Khẩu', compounds: [{ word: '名前', reading: 'なまえ', vi: 'tên' }, { word: '有名', reading: 'ゆうめい', vi: 'nổi tiếng' }] },
  { char: '本', hanViet: 'BẢN', onyomi: 'ホン', kunyomi: 'もと', meaningVi: 'quyển sách / gốc rễ', jlpt: 'N5', radicalVi: 'Bộ Mộc (đánh dấu gốc cây)', compounds: [{ word: '日本', reading: 'にほん', vi: 'Nhật Bản' }, { word: '本屋', reading: 'ほんや', vi: 'hiệu sách' }] },
  { char: '友', hanViet: 'HỮU', onyomi: 'ユウ', kunyomi: 'とも', meaningVi: 'bạn bè', jlpt: 'N5', radicalVi: 'Bộ Hựu (hai bàn tay)', compounds: [{ word: '友だち', reading: 'ともだち', vi: 'bạn bè' }, { word: '親友', reading: 'しんゆう', vi: 'bạn thân' }] },
  { char: '母', hanViet: 'MẪU', onyomi: 'ボ', kunyomi: 'はは', meaningVi: 'người mẹ', jlpt: 'N5', radicalVi: 'Bộ Vô', compounds: [{ word: 'お母さん', reading: 'おかあさん', vi: 'mẹ' }, { word: '祖母', reading: 'そぼ', vi: 'bà nội/ngoại' }] },
  { char: '父', hanViet: 'PHỤ', onyomi: 'フ', kunyomi: 'ちち', meaningVi: 'người bố', jlpt: 'N5', radicalVi: 'Bộ Phụ', compounds: [{ word: 'お父さん', reading: 'おとうさん', vi: 'bố' }, { word: '祖父', reading: 'そふ', vi: 'ông nội/ngoại' }] },
  { char: '子', hanViet: 'TỬ', onyomi: 'シ · ス', kunyomi: 'こ', meaningVi: 'trẻ em / con', jlpt: 'N5', radicalVi: 'Bộ Tử', compounds: [{ word: '子ども', reading: 'こども', vi: 'trẻ em' }, { word: 'お菓子', reading: 'おかし', vi: 'bánh kẹo' }] },
  { char: '女', hanViet: 'NỮ', onyomi: 'ジョ · ニョ', kunyomi: 'おんな', meaningVi: 'phụ nữ / con gái', jlpt: 'N5', radicalVi: 'Bộ Nữ', compounds: [{ word: '女の子', reading: 'おんなのこ', vi: 'bé gái' }, { word: '彼女', reading: 'かのじょ', vi: 'cô ấy / bạn gái' }] },
  { char: '男', hanViet: 'NAM', onyomi: 'ダン · ナン', kunyomi: 'おとこ', meaningVi: 'đàn ông / con trai', jlpt: 'N5', radicalVi: 'Bộ Điền (ruộng) + Lực (sức)', compounds: [{ word: '男の子', reading: 'おとこのこ', vi: 'bé trai' }, { word: '男性', reading: 'だんせい', vi: 'nam giới' }] },
  { char: '家', hanViet: 'GIA', onyomi: 'カ · ケ', kunyomi: 'いえ · うち', meaningVi: 'ngôi nhà / gia đình', jlpt: 'N4', radicalVi: 'Bộ Miên (mái nhà)', compounds: [{ word: '家族', reading: 'かぞく', vi: 'gia đình' }, { word: '作家', reading: 'さっか', vi: 'nhà văn' }] },
  { char: '校', hanViet: 'HIỆU', onyomi: 'コウ', kunyomi: '—', meaningVi: 'trường học', jlpt: 'N5', radicalVi: 'Bộ Mộc + Giao', compounds: [{ word: '学校', reading: 'がっこう', vi: 'trường học' }, { word: '高校', reading: 'こうこう', vi: 'trường cấp 3' }] },
  { char: '買', hanViet: 'MÃI', onyomi: 'バイ', kunyomi: 'か(う)', meaningVi: 'mua sắm', jlpt: 'N5', radicalVi: 'Bộ Võng + Bối (tiền vỏ sò)', compounds: [{ word: '買う', reading: 'かう', vi: 'mua' }, { word: '買い物', reading: 'かいもの', vi: 'việc mua sắm' }] },
  { char: '休', hanViet: 'HƯU', onyomi: 'キュウ', kunyomi: 'やす(む)', meaningVi: 'nghỉ ngơi', jlpt: 'N5', radicalVi: 'Bộ Nhân (người) + Mộc (tựa gốc cây)', compounds: [{ word: '休む', reading: 'やすむ', vi: 'nghỉ ngơi' }, { word: '夏休み', reading: 'なつやすみ', vi: 'kỳ nghỉ hè' }] },
  { char: '帰', hanViet: 'QUY', onyomi: 'キ', kunyomi: 'かえ(る)', meaningVi: 'trở về', jlpt: 'N4', radicalVi: 'Bộ Chỉ + Tảo', compounds: [{ word: '帰る', reading: 'かえる', vi: 'về nhà' }, { word: '帰国', reading: 'きこく', vi: 'về nước' }] },
  { char: '病', hanViet: 'BỆNH', onyomi: 'ビョウ', kunyomi: 'や(む)', meaningVi: 'bệnh tật', jlpt: 'N4', radicalVi: 'Bộ Nạch (giường bệnh)', compounds: [{ word: '病院', reading: 'びょういん', vi: 'bệnh viện' }, { word: '病気', reading: 'びょうき', vi: 'bệnh tật' }] },
  { char: '音', hanViet: 'ÂM', onyomi: 'オン · イン', kunyomi: 'おと · ね', meaningVi: 'âm thanh', jlpt: 'N4', radicalVi: 'Bộ Âm', compounds: [{ word: '音楽', reading: 'おんがく', vi: 'âm nhạc' }, { word: '発音', reading: 'はつおん', vi: 'phát âm' }] },
];

export interface JapaneseVerbConjugationRow {
  group: 'Nhóm 1 (Godan)' | 'Nhóm 2 (Ichidan)' | 'Nhóm 3 (Bất quy tắc)';
  dict: string;
  reading: string;
  vi: string;
  masu: string;
  te: string;
  ta: string;
  nai: string;
  potential: string;
  volitional: string;
  conditionalBa: string;
  passive: string;
  causative: string;
  imperative: string;
}

export const JAPANESE_VERB_CONJUGATIONS: JapaneseVerbConjugationRow[] = [
  { group: 'Nhóm 1 (Godan)', dict: '買う', reading: 'かう', vi: 'mua', masu: '買います', te: '買って', ta: '買った', nai: '買わない', potential: '買える', volitional: '買おう', conditionalBa: '買えば', passive: '買われる', causative: '買わせる', imperative: '買え' },
  { group: 'Nhóm 1 (Godan)', dict: '書く', reading: 'かく', vi: 'viết', masu: '書きます', te: '書いて', ta: '書いた', nai: '書かない', potential: '書ける', volitional: '書こう', conditionalBa: '書けば', passive: '書かれる', causative: '書かせる', imperative: '書け' },
  { group: 'Nhóm 1 (Godan)', dict: '話す', reading: 'はなす', vi: 'nói chuyện', masu: '話します', te: '話して', ta: '話した', nai: '話さない', potential: '話せる', volitional: '話そう', conditionalBa: '話せば', passive: '話される', causative: '話させる', imperative: '話せ' },
  { group: 'Nhóm 1 (Godan)', dict: '読む', reading: 'よむ', vi: 'đọc', masu: '読みます', te: '読んで', ta: '読んだ', nai: '読まない', potential: '読める', volitional: '読もう', conditionalBa: '読めば', passive: '読まれる', causative: '読ませる', imperative: '読め' },
  { group: 'Nhóm 1 (Godan)', dict: '飲む', reading: 'のむ', vi: 'uống', masu: '飲みます', te: '飲んで', ta: '飲んだ', nai: '飲まない', potential: '飲める', volitional: '飲もう', conditionalBa: '飲めば', passive: '飲まれる', causative: '飲ませる', imperative: '飲め' },
  { group: 'Nhóm 1 (Godan)', dict: '行く', reading: 'いく', vi: 'đi (đặc biệt て→行って)', masu: '行きます', te: '行って', ta: '行った', nai: '行かない', potential: '行ける', volitional: '行こう', conditionalBa: '行けば', passive: '行かれる', causative: '行かせる', imperative: '行け' },
  { group: 'Nhóm 2 (Ichidan)', dict: '食べる', reading: 'たべる', vi: 'ăn', masu: '食べます', te: '食べて', ta: '食べた', nai: '食べない', potential: '食べられる', volitional: '食べよう', conditionalBa: '食べれば', passive: '食べられる', causative: '食べさせる', imperative: '食べろ' },
  { group: 'Nhóm 2 (Ichidan)', dict: '見る', reading: 'みる', vi: 'xem / nhìn', masu: '見ます', te: '見て', ta: '見た', nai: '見ない', potential: '見られる', volitional: '見よう', conditionalBa: '見れば', passive: '見られる', causative: '見させる', imperative: '見ろ' },
  { group: 'Nhóm 2 (Ichidan)', dict: '起きる', reading: 'おきる', vi: 'thức dậy', masu: '起きます', te: '起きて', ta: '起きた', nai: '起きない', potential: '起きられる', volitional: '起きよう', conditionalBa: '起きれば', passive: '起きられる', causative: '起きさせる', imperative: '起きろ' },
  { group: 'Nhóm 3 (Bất quy tắc)', dict: 'する', reading: 'する', vi: 'làm (勉強する...)', masu: 'します', te: 'して', ta: 'した', nai: 'しない', potential: 'できる', volitional: 'しよう', conditionalBa: 'すれば', passive: 'される', causative: 'させる', imperative: 'しろ' },
  { group: 'Nhóm 3 (Bất quy tắc)', dict: '来る', reading: 'くる', vi: 'đến', masu: '来ます (きます)', te: '来て (きて)', ta: '来た (きた)', nai: '来ない (こない)', potential: '来られる (こられる)', volitional: '来よう (こよう)', conditionalBa: '来れば (くれば)', passive: '来られる (こられる)', causative: '来させる (こさせる)', imperative: '来い (こい)' },
];

