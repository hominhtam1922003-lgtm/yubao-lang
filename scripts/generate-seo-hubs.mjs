/**
 * Sinh 8 trang SEO tĩnh (Static HTML Landing Hubs) vào `public/<slug>/index.html`
 * và cập nhật `public/sitemap.xml` để Google Search & AI Search index trực tiếp các chủ đề cốt lõi của Yubao Lang.
 */
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const PUBLIC_DIR = path.join(REPO_ROOT, 'public');
const SITE = 'https://yubao.online';
const OG_IMAGE = `${SITE}/icons/og-yubao-lang.png?v=20261216`;

const HUBS = [
  {
    slug: 'hoc-tieng-trung-mien-phi',
    title: 'Tự Học Tiếng Trung Miễn Phí Từ Số 0 (Pinyin, Hán Tự, 4 Kỹ Năng) | Yubao Lang',
    desc: 'Lộ trình tự học Tiếng Trung miễn phí 100%, không quảng cáo cho người Việt trên Yubao Lang: Chặng 0 nhập môn Pinyin & 4 thanh điệu, viết nét Hán tự, ôn tập FSRS và luyện nói bằng micro.',
    keywords: 'tự học tiếng trung miễn phí, học tiếng trung cho người mới bắt đầu, web học tiếng trung online, yubao lang',
    badge: 'TIẾNG TRUNG · MIỄN PHÍ 100%',
    h1: 'Tự Học Tiếng Trung Miễn Phí Từ Con Số 0 Cho Người Việt',
    lead: 'Học ngay trên trình duyệt không cần tải app nặng máy: bắt đầu từ Chặng 0 Pinyin & thanh điệu, mở khóa 4 chặng giao tiếp thực tế, tập viết nét chữ Hán và ôn từ bằng thuật toán FSRS.',
    ctaLabel: 'Vào học Tiếng Trung miễn phí ngay →',
    ctaHref: '/#/path',
    secondaryLabel: 'Thử Bài 0.1 Nhập môn Pinyin →',
    secondaryHref: '/#/duo/foundation/1',
    highlights: [
      ['Chặng 0 Nhập môn Pinyin', 'Nắm trọn 6 nguyên âm (a, o, e, i, u, ü), 4 thanh điệu, âm bật hơi b/p/d/t/g/k và biến điệu thanh 3 trước khi vào chữ Hán.'],
      ['4 Chặng lộ trình thực tế', '302 bài học chia rõ 4 chặng Sinh tồn → Đời sống → Xã hội → Giao tiếp, có giọng đọc chuẩn Bắc Kinh và ví dụ song ngữ Việt–Trung.'],
      ['Viết nét & Bộ thủ trực quan', 'Tập vẽ đúng thứ tự nét chữ Hán (Giản thể & Phồn thể) ngay trên điện thoại, iPad hoặc máy tính.'],
      ['Ôn tập thông minh FSRS & 0 quảng cáo', 'Tự nhắc lại đúng từ sắp quên, lưu ngân hàng lỗi sai và đồng bộ tiến độ miễn phí giữa các thiết bị.'],
    ],
    tableTitle: 'Lộ trình tự học Tiếng Trung 4 chặng trên Yubao Lang',
    tableHeaders: ['Chặng học', 'Nội dung trọng tâm', 'Kết quả sau khi xong'],
    tableRows: [
      ['Chặng 0 · Nhập môn', 'Pinyin, 5 thanh điệu (4 thanh + thanh nhẹ), ghép vần & biến điệu', 'Đọc đúng phiên âm mọi từ mới, hết nhầm âm bật hơi & nguyên âm ü'],
      ['Chặng 1 · Sinh tồn', 'Chào hỏi, số đếm, gia đình, ăn uống, mua sắm cơ bản', 'Nghe hiểu và nói được câu ngắn sinh hoạt hằng ngày'],
      ['Chặng 2 · Đời sống', 'Di chuyển, công việc, lịch hẹn, thời tiết, cảm xúc', 'Tự tin hội thoại đa lượt, đọc hiểu đoạn ngắn không phụ thuộc Pinyin'],
      ['Chặng 3–4 · Xã hội & Giao tiếp', 'Thảo luận chủ đề đời sống, radio nhập vai, truyện tương tác & bài hát', 'Phản xạ nghe–nói tự nhiên, ghi nhớ bền vững hàng trăm Hán tự'],
    ],
    faqs: [
      ['Người chưa biết gì có tự học Tiếng Trung trên Yubao Lang được không?', 'Hoàn toàn được. Yubao Lang có sẵn Chặng 0 gồm 4 bài nền tảng dạy từ 6 nguyên âm, thanh điệu đến cách ghép vần Pinyin bằng tiếng Việt dễ hiểu trước khi học chữ Hán.'],
      ['Yubao Lang có thu phí hay chèn quảng cáo không?', 'Toàn bộ lộ trình 4 chặng, phòng Pinyin, tập viết Hán tự, ôn tập FSRS, học qua bài hát và chấm phát âm bằng micro đều miễn phí 100% và không có quảng cáo.'],
      ['Có dùng được trên điện thoại iPhone, Android và máy tính không?', 'Có. Bạn chỉ cần mở yubao.online trên Chrome hoặc Safari, có thể bấm "Cài ứng dụng" (PWA) ra màn hình chính để học mượt như app gốc.'],
    ],
  },
  {
    slug: 'bang-pinyin-tieng-trung',
    title: 'Bảng Phiên Âm Pinyin Đầy Đủ, 4 Thanh Điệu & Cách Đọc Nguyên Âm ü | Yubao Lang',
    desc: 'Hướng dẫn đọc bảng phiên âm Pinyin tiếng Trung chuẩn cho người Việt: 6 vận mẫu đơn a o e i u ü, 21 thanh mẫu, 4 thanh điệu + thanh nhẹ, kèm phòng luyện nghe & chấm mic miễn phí trên Yubao Lang.',
    keywords: 'bảng phiên âm pinyin, cách đọc pinyin tiếng trung, 4 thanh điệu tiếng trung, cách phát âm ü tiếng trung',
    badge: 'PHÒNG PINYIN & THANH ĐIỆU',
    h1: 'Bảng Phiên Âm Pinyin Tiếng Trung & 4 Thanh Điệu Chuẩn Khẩu Hình',
    lead: 'Hiểu rõ bản chất Pinyin trong 15 phút: phân biệt chính xác âm bật hơi tiếng Trung với tiếng Việt, làm chủ nguyên âm "ü" (như trong 女 nǚ) và 4 thanh điệu kèm âm thanh chuẩn Bắc Kinh.',
    ctaLabel: 'Mở Phòng Luyện Pinyin có âm thanh →',
    ctaHref: '/#/pinyin-lab',
    secondaryLabel: 'Học Bài 0.1 Nguyên âm & Khẩu hình →',
    secondaryHref: '/#/duo/foundation/1',
    highlights: [
      ['6 Vận mẫu đơn cốt lõi', 'a, o, e, i, u, ü — đặc biệt nguyên âm ü: chu tròn môi như chữ "u" nhưng đặt lưỡi phát ra tiếng "i" (ví dụ 女 nǚ — nữ).'],
      ['4 Thanh điệu + Thanh nhẹ', 'Thanh 1 (ngang cao 55), Thanh 2 (đi lên 35), Thanh 3 (xuống thấp rồi nhấc 214), Thanh 4 (rơi dứt khoát 51) và thanh nhẹ không dấu.'],
      ['3 Cặp bật hơi người Việt hay nhầm', 'b / p, d / t, g / k — đặt tờ giấy trước miệng để phân biệt âm không bật hơi và âm bật hơi mạnh.'],
      ['Biến điệu thanh 3 tự động', 'Khi 2 thanh 3 đứng liền nhau (ví dụ 你好 nǐ hǎo), chữ đầu đọc thành thanh 2 (ní hǎo).'],
    ],
    tableTitle: 'Tóm tắt 4 thanh điệu & 6 nguyên âm đơn tiếng Trung',
    tableHeaders: ['Nhóm âm', 'Ký hiệu Pinyin', 'Mẹo phát âm cho người Việt'],
    tableRows: [
      ['Nguyên âm đặc biệt ü', 'ü · Ví dụ: 女 (nǚ), 绿 (lǜ)', 'Chu tròn môi giống chữ "u", giữ nguyên môi nhưng lưỡi phát ra tiếng "i"'],
      ['Thanh 1 (ā)', 'mā (妈 — mẹ)', 'Đọc cao đều, kéo ngang như nốt nhạc giữ phẳng, không hạ giọng'],
      ['Thanh 2 (á)', 'má (麻 — gai/tê)', 'Đọc đi lên dứt khoát từ trung lên cao, gần giống dấu sắc tiếng Việt'],
      ['Thanh 3 (ǎ)', 'mǎ (马 — ngựa)', 'Hạ giọng thật trầm xuống đáy rồi mới nhấc nhẹ lên cuối âm'],
      ['Thanh 4 (à)', 'mà (骂 — mắng)', 'Rơi mạnh và ngắn từ cao xuống thấp, dứt khoát hơn dấu huyền tiếng Việt'],
    ],
    faqs: [
      ['Làm thế nào để phát âm chuẩn nguyên âm ü trong tiếng Trung?', 'Bước 1: Phát âm chữ "i" rõ ràng và giữ cố định vị trí đầu lưỡi. Bước 2: Từ từ chu tròn hai môi lại giống hệt khi đọc chữ "u" mà không rụt lưỡi về sau. Âm thoát ra chính là "ü".'],
      ['Tại sao "你好" viết là nǐ hǎo nhưng người Trung đọc giống ní hǎo?', 'Đó là quy tắc biến điệu thanh 3: khi hai âm tiết thanh 3 đứng cạnh nhau, âm tiết thứ nhất tự động chuyển sang đọc như thanh 2 để câu nói trôi chảy.'],
      ['Có nơi nào bấm từng ô Pinyin để nghe và chấm phát âm miễn phí không?', 'Có. Mở Phòng Pinyin & Thanh điệu trên Yubao Lang (yubao.online/#/pinyin-lab) để nghe từng âm chuẩn Bắc Kinh và luyện nói trực tiếp qua micro.'],
    ],
  },
  {
    slug: 'luyen-viet-han-tu',
    title: 'Tập Viết Chữ Hán Theo Thứ Tự Nét & 214 Bộ Thủ Online Miễn Phí | Yubao Lang',
    desc: 'Phòng tập viết Hán tự online miễn phí cho người Việt trên Yubao Lang: hướng dẫn từng nét viết chuẩn (Giản thể & Phồn thể), giải thích bộ thủ chiết tự giúp nhớ lâu mặt chữ.',
    keywords: 'tập viết chữ hán theo nét, luyện viết hán tự online, 214 bộ thủ tiếng trung, viết chữ trung quốc miễn phí',
    badge: 'HÁN TỰ & BỘ THỦ',
    h1: 'Tập Viết Chữ Hán Theo Thứ Tự Nét & Học Bộ Thủ Chiết Tự Miễn Phí',
    lead: 'Hết cảnh nhìn chữ Hán như "bức tranh khó nhớ": Yubao Lang tách từng chữ thành các bộ thủ có ý nghĩa và mô phỏng từng nét bút theo đúng quy tắc thư pháp ngay trên màn hình cảm ứng hoặc chuột.',
    ctaLabel: 'Mở Phòng Tập Viết Hán Tự ngay →',
    ctaHref: '/#/hanzi',
    secondaryLabel: 'Vào Lộ trình Tiếng Trung →',
    secondaryHref: '/#/path',
    highlights: [
      ['Chấm nét trực tiếp từng bước', 'Hiển thị hoạt ảnh thứ tự nét chuẩn, tô theo nét bằng ngón tay trên điện thoại/iPad hoặc chuột trên máy tính.'],
      ['Học qua Bộ thủ & Chiết tự', 'Hiểu cấu trúc từng chữ (ví dụ 好 = 女 nữ + 子 tử → tốt đẹp) để nhớ 1 biết 10 thay vì chép phạt máy móc.'],
      ['Chuyển đổi Giản thể ↔ Phồn thể 1 chạm', 'Phù hợp cho cả người học HSK (Trung Quốc đại lục) lẫn người học TOCFL (Đài Loan).'],
      ['Đồng bộ thẻ Ôn tập FSRS', 'Chữ Hán hay viết nhầm tự động lưu vào lịch ôn tập thông minh nhắc lại đúng thời điểm.'],
    ],
    tableTitle: '7 Quy tắc vàng thứ tự nét khi viết chữ Hán',
    tableHeaders: ['Quy tắc', 'Mô tả ngắn', 'Ví dụ dễ nhớ'],
    tableRows: [
      ['1. Ngang trước, sổ sau', 'Viết nét ngang (一) trước rồi mới kéo nét sổ (丨)', '十 (thập — 10), 干'],
      ['2. Phẩy trước, mác sau', 'Nét phẩy sang trái (丿) trước, nét mác sang phải (㇏) sau', '人 (nhân — người), 八'],
      ['3. Trên trước, dưới sau', 'Viết từ bộ phận phía trên xuống phía dưới', '三 (tam — 3), 言'],
      ['4. Trái trước, phải sau', 'Viết thành phần bên trái trước, bên phải sau', '好 (hảo — tốt), 你'],
      ['5. Ngoài trước, trong sau', 'Dựng khung bao quanh trước rồi điền nhân bên trong', '同, 月, 问'],
      ['6. Vào trước, đóng sau', 'Điền xong phần trong khung rồi mới gạch nét đáy đóng kín', '国 (quốc), 回, 日'],
      ['7. Giữa trước, hai bên sau', 'Với chữ đối xứng, kéo trục giữa trước rồi mới viết 2 cánh', '小 (tiểu), 水 (thủy)'],
    ],
    faqs: [
      ['Có cần mua giấy ô mễ hay cài app trả phí để tập viết chữ Hán không?', 'Không bắt buộc. Bạn có thể luyện viết trực tiếp trên lưới ô mễ cảm ứng tại Yubao Lang hoàn toàn miễn phí, sai nét hệ thống sẽ gợi ý ngay nét đúng.'],
      ['Nên học Giản thể hay Phồn thể trước?', 'Nếu bạn học để thi HSK, giao tiếp phổ thông hoặc làm việc với đối tác Trung Quốc đại lục, hãy chọn Giản thể (mặc định trên Yubao Lang). Nếu đi Đài Loan/Hồng Kông, bật nút Phồn thể ở góc dưới trái bất cứ lúc nào.'],
    ],
  },
  {
    slug: 'hoc-tieng-anh-ipa',
    title: 'Bảng Phiên Âm 44 Âm IPA Tiếng Anh & Luyện Phát Âm Miễn Phí | Yubao Lang',
    desc: 'Học đầy đủ 44 âm IPA tiếng Anh chuẩn giọng Anh-Mỹ (US) và Anh-Anh (UK) miễn phí trên Yubao Lang: phân biệt âm ngắn/dài, phụ âm khó /θ/ /ð/ /ʃ/, luyện nói chấm micro và lộ trình 4 chặng.',
    keywords: '44 âm ipa tiếng anh, bảng phiên âm tiếng anh ipa, luyện phát âm tiếng anh miễn phí, tự học tiếng anh từ mất gốc',
    badge: 'TIẾNG ANH · 44 ÂM IPA',
    h1: 'Bảng Phiên Âm 44 Âm IPA Tiếng Anh & Lộ Trình Cho Người Mất Gốc',
    lead: 'Đọc chuẩn bất kỳ từ tiếng Anh nào chỉ cần nhìn phiên âm IPA: nghe mẫu 2 giọng US / UK, xem hướng dẫn đặt môi lưỡi bằng tiếng Việt và luyện chấm phát âm trực tiếp qua micro miễn phí.',
    ctaLabel: 'Mở Phòng 44 Âm IPA Tiếng Anh →',
    ctaHref: '/#/en/lab',
    secondaryLabel: 'Vào Lộ trình Tiếng Anh 4 chặng →',
    secondaryHref: '/#/en/path',
    highlights: [
      ['Đủ 20 nguyên âm + 24 phụ âm IPA', 'Tách rõ nguyên âm đơn ngắn/dài (/ɪ/ vs /iː/, /ʊ/ vs /uː/), 8 nguyên âm đôi và các cặp phụ âm vô thanh/hữu thanh.'],
      ['Đổi giọng Mỹ (US) ↔ Anh (UK) tức thì', 'Bấm 1 nút để nghe sự khác biệt giữa phát âm Anh-Mỹ và Anh-Anh ngay trong bài học.'],
      ['Sửa lỗi "nuốt âm cuối" của người Việt', 'Tập trung rèn âm cuối /t/, /d/, /s/, /z/, /k/ và âm liên răng /θ/, /ð/ mà người Việt thường đọc sai thành "thờ/dờ".'],
      ['292 bài học giao tiếp + Học qua nhạc US-UK', 'Áp dụng IPA ngay vào hội thoại thực tế, bài hát nổi tiếng và kiểm tra phát âm bằng micro.'],
    ],
    tableTitle: '4 Nhóm âm IPA tiếng Anh người Việt cần sửa đầu tiên',
    tableHeaders: ['Cặp âm IPA', 'Ví dụ phân biệt', 'Mẹo khẩu hình dễ áp dụng'],
    tableRows: [
      ['/iː/ và /ɪ/', 'sheep (cừu) vs ship (tàu)', '/iː/ cười rộng kéo dài; /ɪ/ thả lỏng miệng, đọc ngắn dứt khoát giữa i và ê'],
      ['/θ/ và /ð/', 'think (nghĩ) vs this (này)', 'Đặt nhẹ đầu lưỡi giữa hai hàm răng rồi thổi hơi (/θ/ không rung cổ, /ð/ rung cổ)'],
      ['/s/ và /ʃ/', 'see (nhìn) vs she (cô ấy)', '/s/ cười nhẹ; /ʃ/ chu tròn môi đẩy luồng hơi dày như khi ra hiệu suỵt'],
      ['Âm cuối /t/ /d/ /k/', 'cat, good, back', 'Luôn bật nhẹ luồng hơi cuối từ để không bị nhầm nghĩa khi giao tiếp'],
    ],
    faqs: [
      ['Người mất gốc tiếng Anh có nên học 44 âm IPA trước không?', 'Có. Chỉ cần 1–2 tuần làm quen 44 âm IPA trên Yubao Lang, bạn sẽ tự tra từ điển và đọc đúng từ mới mà không phải "đọc bồi" kiểu tiếng Việt.'],
      ['Yubao Lang có hỗ trợ chấm phát âm tiếng Anh bằng micro miễn phí không?', 'Có. Toàn bộ bài học luyện nói, phòng IPA và phòng Học qua Nhạc đều có nút thu âm kiểm tra độ chính xác ngay trên trình duyệt.'],
    ],
  },
  {
    slug: 'bang-chu-cai-tieng-nhat',
    title: 'Bảng Chữ Cái Tiếng Nhật Hiragana, Katakana & Tự Học N5 Miễn Phí | Yubao Lang',
    desc: 'Tự học bảng chữ cái tiếng Nhật Hiragana, Katakana, trường âm, âm ngắt và Kanji cơ bản miễn phí 100% trên Yubao Lang — có giọng đọc bản xứ, bật/tắt Furigana và lộ trình 4 chặng cho người mới.',
    keywords: 'bảng chữ cái tiếng nhật hiragana katakana, tự học tiếng nhật miễn phí, học tiếng nhật n5 online, học kanji cơ bản',
    badge: 'TIẾNG NHẬT · KANA & KANJI',
    h1: 'Bảng Chữ Cái Tiếng Nhật Hiragana, Katakana & Tự Học Từ Số 0',
    lead: 'Chinh phục 46 chữ Hiragana, 46 chữ Katakana, quy tắc âm đục (dakuten), âm ghép, trường âm và 291 bài học tiếng Nhật giao tiếp miễn phí 100%, không quảng cáo.',
    ctaLabel: 'Mở Phòng Luyện Kana & Kanji →',
    ctaHref: '/#/ja/lab',
    secondaryLabel: 'Vào Lộ trình Tiếng Nhật 4 chặng →',
    secondaryHref: '/#/ja/path',
    highlights: [
      ['Bảng Hiragana & Katakana có âm thanh chuẩn', 'Bấm từng chữ để nghe phát âm bản xứ Tokyo, xem Romaji và mẹo ghi nhớ mặt chữ trực quan.'],
      ['Phân biệt trường âm & âm ngắt (っ)', 'Luyện đúng nhịp mora đặc trưng của tiếng Nhật để không nhầm nghĩa (vd: おばさん cô vs おばあさん bà).'],
      ['Bật / tắt Furigana linh hoạt', 'Người mới bật Furigana đọc dễ dàng; khi quen dần có thể tắt đi để luyện đọc Kanji thật.'],
      ['Học qua nhạc J-Pop & truyện tương tác', 'Luyện nghe-hát các bài nhạc Nhật kinh điển có Furigana từng chữ và ngữ cảnh giao tiếp đời thực.'],
    ],
    tableTitle: '5 Hàng đầu tiên của bảng Hiragana & Katakana',
    tableHeaders: ['Hàng', 'Hiragana (chữ mềm)', 'Katakana (chữ cứng)', 'Cách đọc Romaji'],
    tableRows: [
      ['Hàng A', 'あ い う え お', 'ア イ ウ エ オ', 'a · i · u · e · o'],
      ['Hàng KA', 'か き く け こ', 'カ キ ク ケ コ', 'ka · ki · ku · ke · ko'],
      ['Hàng SA', 'さ し す せ そ', 'サ シ ス セ ソ', 'sa · shi · su · se · so'],
      ['Hàng TA', 'た ち つ て と', 'タ チ ツ テ ト', 'ta · chi · tsu · te · to'],
      ['Hàng NA', 'な に ぬ ね の', 'ナ ニ NU ね の'.replace('NU ね の', 'ヌ ネ ノ'), 'na · ni · nu · ne · no'],
    ],
    faqs: [
      ['Học thuộc Hiragana và Katakana mất bao lâu?', 'Nếu mỗi ngày học 2 hàng (10 chữ) kết hợp bài tập ghép cặp và nghe chọn trên Yubao Lang, bạn chỉ mất khoảng 7–10 ngày để đọc thông thạo cả hai bảng chữ cái.'],
      ['Có thể học song song cả Tiếng Nhật và Tiếng Trung/Anh trên cùng tài khoản không?', 'Có. Yubao Lang tách riêng tiến độ 3 ngôn ngữ Hoa – Anh – Nhật trên cùng 1 tài khoản miễn phí, chuyển đổi chỉ bằng 1 chạm.'],
    ],
  },
  {
    slug: 'hoc-ngoai-ngu-qua-bai-hat',
    title: 'Học Tiếng Trung, Anh, Nhật Qua Bài Hát Có Pinyin, IPA & Furigana | Yubao Lang',
    desc: 'Phòng SingLab học ngoại ngữ qua bài hát miễn phí trên Yubao Lang: nhúng sẵn video nhạc gốc, tách từng từ kèm Pinyin/IPA/Furigana + nghĩa Việt, chế độ đọc chậm từng chữ, nhịp thở và điền từ karaoke.',
    keywords: 'học tiếng trung qua bài hát có pinyin, học tiếng anh qua bài hát, học tiếng nhật qua bài hát, singlab yubao lang',
    badge: 'SINGLAB · HỌC QUA NHẠC',
    h1: 'Học Tiếng Trung, Tiếng Anh & Tiếng Nhật Qua Bài Hát Có Pinyin Từng Chữ',
    lead: 'Biến giờ nghe nhạc thành giờ luyện phát âm cực vào đầu: xem video gốc, bấm chạm bất kỳ từ nào để nghe đọc chuẩn và lưu vào ôn tập, luyện hát 3 bước với bản đồ nhịp thở và đếm nhịp BPM.',
    ctaLabel: 'Mở Phòng Học Qua Nhạc (SingLab) →',
    ctaHref: '/#/songs',
    secondaryLabel: 'Thử ngay bài Super Idol (105°C) →',
    secondaryHref: '/#/songs/zh-re-ai-105',
    highlights: [
      ['12 Bài hát tuyển chọn 3 ngôn ngữ', 'Nhạc Hoa (Super Idol, Đồng Thoại, Ánh Trăng Nói Hộ Lòng Tôi, Tỏ Tình Khí Cầu), nhạc Anh (Counting Stars, Let It Be, Lemon Tree, Perfect), nhạc Nhật (Lemon, Sparkle, First Love, Sakura).'],
      ['Chế độ Dạy từng chữ & Đọc chậm 0.72x', 'Tách từng cụm chữ kèm Pinyin/IPA/Furigana và nghĩa tiếng Việt bên dưới, chỉ rõ vị trí lấy hơi (|) và ngân giọng (~).'],
      ['Vòng lặp câu A-B + Đếm nhịp BPM', 'Lặp đi lặp lại đúng đoạn điệp khúc khó hát với máy đếm nhịp Web Audio tích hợp sẵn.'],
      ['Bài tập Điền từ (LingoClip) & Chấm mic', 'Nghe nhạc điền từ bị ẩn để luyện phản xạ nghe thật và thu âm chấm phát âm câu hát.'],
    ],
    tableTitle: 'Danh sách bài hát nổi bật đang mở miễn phí trên SingLab',
    tableHeaders: ['Ngôn ngữ', 'Bài hát tiêu biểu', 'Kỹ năng luyện được'],
    tableRows: [
      ['Tiếng Trung', '热爱105°C的你 (Super Idol), 童话 (Đồng Thoại), 月亮代表我的心, 告白气球', 'Thanh điệu tự nhiên, nối âm nhanh, từ vựng cảm xúc kèm Pinyin đầy đủ'],
      ['Tiếng Anh', 'Counting Stars, Lemon Tree, Perfect, Let It Be', 'Nối âm (linking), nhịp nhấn trọng âm câu và âm cuối chuẩn bản xứ'],
      ['Tiếng Nhật', 'Lemon (Kenshi Yonezu), Sparkle, First Love, Sakura', 'Nhịp mora, trường âm và nhận diện Kanji nhanh qua Furigana'],
    ],
    faqs: [
      ['Nếu mạng chặn YouTube thì có học qua bài hát trên Yubao Lang được không?', 'Được. SingLab có sẵn chế độ "Đọc chuẩn từng chữ" (0.72x và 1x) cùng máy đếm nhịp BPM giúp bạn vẫn học phát âm và thuộc trọn vẹn lời bài hát ngay cả khi không tải được video.'],
      ['Có thể lưu từ mới trong lời bài hát vào mục Ôn tập không?', 'Có. Chỉ cần chạm vào bất kỳ ô từ nào trên dòng lời bài hát, Yubao Lang sẽ phát âm rõ từ đó và cho phép lưu ngay vào kho ôn tập FSRS.'],
    ],
  },
  {
    slug: 'cham-phat-am-ai-mien-phi',
    title: 'Web Kiểm Tra & Chấm Phát Âm Tiếng Trung, Anh, Nhật Miễn Phí Bằng Micro | Yubao Lang',
    desc: 'Luyện nói và chấm điểm phát âm tiếng Trung, tiếng Anh, tiếng Nhật miễn phí trực tiếp bằng micro trên trình duyệt tại Yubao Lang — nghe lại giọng của mình, phát hiện từ sai và sửa lỗi tức thì.',
    keywords: 'chấm phát âm tiếng anh miễn phí, kiểm tra phát âm tiếng trung online, luyện nói tiếng nhật bằng micro, gia sư ai phát âm',
    badge: 'CHẤM PHÁT ÂM & GIA SƯ AI',
    h1: 'Kiểm Tra & Sửa Lỗi Phát Âm Tiếng Trung, Anh, Nhật Miễn Phí Bằng Micro',
    lead: 'Thu âm trực tiếp trên Chrome/Safari (hỗ trợ cả iPhone, iPad, Android và máy tính), tự động so khớp âm từng chữ, chỉ rõ chỗ đọc thiếu âm cuối hoặc lệch thanh điệu để bạn sửa ngay.',
    ctaLabel: 'Vào Ôn Tập & Luyện Nói ngay →',
    ctaHref: '/#/review',
    secondaryLabel: 'Thử Radio & Nhập vai Hội thoại →',
    secondaryHref: '/#/radio',
    highlights: [
      ['Nhận diện giọng nói theo đúng câu đang học', 'So khớp trực tiếp câu bạn đọc với đáp án mẫu, chấm điểm minh bạch và bôi màu từ đọc đúng / cần sửa.'],
      ['Nghe lại chính giọng mình + so với giọng mẫu', 'Ghi âm tại chỗ giúp tai tự nhận ra khác biệt về thanh điệu (Trung), trọng âm (Anh) và trường âm (Nhật).'],
      ['Hoạt động mượt trên cả iPad & iPhone', 'Xử lý tương thích Safari/iOS WebAudio, nhắc cấp quyền micro rõ ràng và tự khôi phục phiên âm thanh.'],
      ['Chế độ Đêm dịu & Không quảng cáo', 'Luyện nói buổi tối thoải mái với nền than chì Đêm dịu không gây chói mắt.'],
    ],
    tableTitle: 'Quy trình 3 bước luyện phát âm hiệu quả trên Yubao Lang',
    tableHeaders: ['Bước', 'Thao tác trong app', 'Tác dụng'],
    tableRows: [
      ['1. Nghe mẫu chậm + chuẩn', 'Bấm nút Nghe chậm (0.72x) rồi Nghe mẫu (1x)', 'Não bộ nắm chính xác khẩu hình, thanh điệu và điểm nối âm'],
      ['2. Thu âm & Chấm điểm', 'Bấm nút Micro và đọc to trọn câu', 'Hệ thống nhận diện, chấm điểm phần trăm và chỉ rõ chữ còn lệch'],
      ['3. Tự sửa & Lưu ôn tập', 'Nghe lại bản thu của mình, đọc lại cho đến khi đạt xanh', 'Từ hay vấp tự động đẩy vào Ngân hàng lỗi để ôn nhắc lại sau 1–3 ngày'],
    ],
    faqs: [
      ['Chấm phát âm trên Yubao Lang có cần cài thêm phần mềm không?', 'Không. Chỉ cần mở yubao.online trên trình duyệt và cho phép quyền Micro là chấm phát âm được ngay.'],
      ['Dữ liệu giọng nói của tôi có bị lưu trữ trái phép không?', 'Không. Bản thu kiểm âm được xử lý cục bộ trên phiên học để bạn tự nghe lại và không bán dữ liệu cho bên thứ ba.'],
    ],
  },
  {
    slug: 'hoc-ngoai-ngu-cho-tre-em',
    title: 'Web Học Tiếng Anh, Tiếng Trung, Tiếng Nhật Cho Bé Không Quảng Cáo | Yubao Lang',
    desc: 'Không gian tự học ngoại ngữ an toàn cho trẻ em (4–6 tuổi, 7–11 tuổi, 12+) trên Yubao Lang: 100% không quảng cáo, có Cổng phụ huynh, giới hạn thời lượng học và in phiếu bài tập giấy ôn ở nhà.',
    keywords: 'web học tiếng anh cho bé không quảng cáo, app học tiếng trung cho trẻ em miễn phí, phiếu bài tập ngoại ngữ cho bé',
    badge: 'AN TOÀN CHO TRẺ EM & PHỤ HUYNH',
    h1: 'Không Gian Học Tiếng Anh, Trung, Nhật An Toàn Cho Bé — 0 Quảng Cáo',
    lead: 'Thiết kế riêng 3 chế độ theo lứa tuổi (Mầm non 4–6 · Tiểu học 7–11 · Thiếu niên 12+), có Cổng phụ huynh bảo vệ cài đặt, giới hạn phút xem màn hình và xuất phiếu ôn tập PDF để ba mẹ cùng học với con không cần màn hình.',
    ctaLabel: 'Mở Góc Phụ Huynh & Hồ Sơ Bé →',
    ctaHref: '/#/parents',
    secondaryLabel: 'Tìm hiểu Chính sách Bảo mật →',
    secondaryHref: '/privacy/',
    highlights: [
      ['100% Không quảng cáo & Không link rác', 'Bé tập trung học từ vựng, nghe hình ảnh và ghép thẻ mà không lo bấm nhầm quảng cáo độc hại.'],
      ['Tách riêng hồ sơ cho từng con trong gia đình', 'Ba mẹ tạo nhiều hồ sơ (ví dụ bé lớn 10 tuổi, bé nhỏ 5 tuổi) với lộ trình và độ khó hoàn toàn độc lập.'],
      ['Phiếu ôn tập in giấy A4 (kèm Trang Đáp Án riêng)', 'Tự động tạo phiếu bài tập từ chính các từ con hay quên hôm nay + gợi ý trò chơi 2 phút không màn hình cho ba mẹ.'],
      ['Cổng phụ huynh & Kiểm soát thời lượng', 'Chặn truy cập giọng nói đám mây đối với bé 4–6 tuổi và tự nhắc nghỉ mắt theo giới hạn phút ba mẹ đặt.'],
    ],
    tableTitle: 'So sánh 3 chế độ lứa tuổi trên Yubao Lang',
    tableHeaders: ['Nhóm tuổi', 'Giao diện & Nội dung', 'Bảo vệ phụ huynh'],
    tableRows: [
      ['Mầm non (4–6 tuổi)', 'Thẻ hình lớn, nghe chạm vui nhộn, bỏ bài gõ phím khó', 'Tắt hoàn toàn gọi AI ngoài, giới hạn phiên ngắn bảo vệ mắt'],
      ['Tiểu học (7–11 tuổi)', 'Lộ trình 4 chặng có thưởng Ngọc/Huy hiệu, tập viết nét & học qua nhạc', 'Cần Cổng phụ huynh xác nhận trước khi thay đổi cài đặt hoặc xuất dữ liệu'],
      ['Thiếu niên & Người lớn (12+)', 'Đầy đủ 4 kỹ năng, kiểm tra tổng hợp, truyện tương tác, radio & Đêm dịu', 'Tự chủ hoàn toàn mục tiêu ngày và đồng bộ đám mây'],
    ],
    faqs: [
      ['Phụ huynh không biết tiếng Trung hoặc tiếng Nhật có kèm con bằng Yubao Lang được không?', 'Có. Mỗi phiếu ôn in giấy đều có sẵn Trang 2 là Trang Đáp Án riêng kèm phiên âm dễ đọc và nghĩa tiếng Việt để ba mẹ dễ dàng đố vui cùng con.'],
      ['Mở web cho bé học trên iPad có bị quảng cáo bật lên giữa chừng không?', 'Tuyệt đối không. Yubao Lang không tích hợp bất kỳ mạng quảng cáo nào trên toàn bộ ứng dụng.'],
    ],
  },
];

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderHubHtml(hub) {
  const canonical = `${SITE}/${hub.slug}/`;
  const otherHubs = HUBS.filter((h) => h.slug !== hub.slug);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: hub.title,
        description: hub.desc,
        inLanguage: 'vi',
        isPartOf: { '@id': `${SITE}/#app` },
        publisher: { '@id': `${SITE}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Yubao Lang', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: hub.h1, item: canonical },
        ],
      },
      {
        '@type': 'Course',
        name: hub.h1,
        description: hub.desc,
        provider: {
          '@type': 'Organization',
          name: 'Yubao Lang',
          sameAs: SITE,
        },
        isAccessibleForFree: true,
        inLanguage: 'vi',
        url: canonical,
      },
      {
        '@type': 'FAQPage',
        mainEntity: hub.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(hub.title)}</title>
  <meta name="description" content="${esc(hub.desc)}" />
  <meta name="keywords" content="${esc(hub.keywords)}" />
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1" />
  <link rel="canonical" href="${canonical}" />
  <link rel="icon" href="/favicon.ico?v=20261216" sizes="any" />
  <link rel="icon" type="image/png" sizes="48x48" href="/icons/icon-48.png?v=20261216" />
  <link rel="icon" type="image/png" sizes="96x96" href="/icons/icon-96.png?v=20261216" />
  <link rel="icon" type="image/svg+xml" href="/icons/bao-icon.svg?v=20261216" />
  <link rel="apple-touch-icon" href="/icons/icon-180.png?v=20261216" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:site_name" content="Yubao Lang" />
  <meta property="og:title" content="${esc(hub.title)}" />
  <meta property="og:description" content="${esc(hub.desc)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${OG_IMAGE}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(hub.title)}" />
  <meta name="twitter:description" content="${esc(hub.desc)}" />
  <meta name="twitter:image" content="${OG_IMAGE}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <style>
    :root {
      --bg: #F4F7FA; --card: #FFFFFF; --ink: #0F172A; --ink2: #334155; --muted: #64748B;
      --border: rgba(15,23,42,0.09); --brand: #0E8A72; --brand2: #0284C7; --soft: #E9F7F3;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #16191F; --card: #21262F; --ink: #D9DEE7; --ink2: #AEB7C6; --muted: #848FA2;
        --border: rgba(217,222,231,0.10); --brand: #26927D; --brand2: #3C8EBF; --soft: rgba(38,146,125,0.16);
      }
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); line-height: 1.65; }
    .wrap { max-width: 920px; margin: 0 auto; padding: 20px 18px 64px; }
    header.top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 0 22px; border-bottom: 1px solid var(--border); margin-bottom: 24px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: var(--ink); font-weight: 800; font-size: 17px; }
    .brand-icon { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg, #2563EB, #0EA5E9 52%, #10B981); display: inline-flex; align-items: center; justify-content: center; color: #FFF; font-weight: 900; }
    .pill { display: inline-block; padding: 4px 11px; border-radius: 999px; background: var(--soft); color: var(--brand); font-size: 12px; font-weight: 800; letter-spacing: 0.04em; }
    .hero { background: var(--card); border: 1px solid var(--border); border-radius: 22px; padding: 28px 24px; margin-bottom: 22px; }
    h1 { margin: 12px 0 10px; font-size: clamp(24px, 4vw, 34px); line-height: 1.25; letter-spacing: -0.02em; }
    .lead { margin: 0 0 20px; font-size: 16px; color: var(--ink2); }
    .cta-row { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 20px; border-radius: 14px; font-weight: 800; font-size: 15px; text-decoration: none; transition: transform .12s ease; }
    .btn:hover { transform: translateY(-1px); }
    .btn-primary { background: linear-gradient(135deg, var(--brand), var(--brand2)); color: #FFFFFF; }
    .btn-soft { background: var(--soft); color: var(--brand); border: 1px solid var(--border); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 18px; padding: 18px; }
    .card h3 { margin: 0 0 6px; font-size: 16px; }
    .card p { margin: 0; font-size: 14px; color: var(--ink2); }
    h2 { font-size: 21px; margin: 26px 0 12px; }
    table { width: 100%; border-collapse: collapse; background: var(--card); border-radius: 16px; overflow: hidden; border: 1px solid var(--border); }
    th, td { padding: 12px 14px; text-align: left; border-bottom: 1px solid var(--border); font-size: 14.5px; }
    th { background: var(--soft); color: var(--ink); font-weight: 800; }
    tr:last-child td { border-bottom: none; }
    .faq { display: grid; gap: 12px; }
    .faq details { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; }
    .faq summary { font-weight: 800; cursor: pointer; font-size: 15px; }
    .faq p { margin: 8px 0 0; font-size: 14.5px; color: var(--ink2); }
    .hubs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .hub-link { padding: 7px 12px; border-radius: 999px; background: var(--card); border: 1px solid var(--border); color: var(--ink2); text-decoration: none; font-size: 13px; font-weight: 700; }
    .hub-link:hover { border-color: var(--brand); color: var(--brand); }
    footer { margin-top: 36px; padding-top: 18px; border-top: 1px solid var(--border); font-size: 13px; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
    footer a { color: var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="top">
      <a href="/" class="brand"><span class="brand-icon">Y</span><span>Yubao Lang</span></a>
      <a href="${hub.ctaHref}" class="btn btn-primary" style="padding:9px 15px;font-size:13.5px;">Mở ứng dụng miễn phí →</a>
    </header>

    <main>
      <section class="hero">
        <span class="pill">${esc(hub.badge)}</span>
        <h1>${esc(hub.h1)}</h1>
        <p class="lead">${esc(hub.lead)}</p>
        <div class="cta-row">
          <a href="${hub.ctaHref}" class="btn btn-primary">${esc(hub.ctaLabel)}</a>
          <a href="${hub.secondaryHref}" class="btn btn-soft">${esc(hub.secondaryLabel)}</a>
        </div>
      </section>

      <section class="grid" aria-label="Điểm nổi bật">
        ${hub.highlights
          .map(([t, d]) => `<article class="card"><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`)
          .join('\n        ')}
      </section>

      <section>
        <h2>${esc(hub.tableTitle)}</h2>
        <table>
          <thead><tr>${hub.tableHeaders.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${hub.tableRows
              .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
              .join('\n            ')}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Câu hỏi thường gặp</h2>
        <div class="faq">
          ${hub.faqs
            .map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`)
            .join('\n          ')}
        </div>
      </section>

      <section>
        <h2>Khám phá thêm trên Yubao Lang (Miễn phí 100%)</h2>
        <nav class="hubs" aria-label="Các chuyên mục tự học ngoại ngữ">
          ${otherHubs.map((o) => `<a class="hub-link" href="/${o.slug}/">${esc(o.badge.split('·')[0].trim())} · ${esc(o.h1.split('—')[0].slice(0, 44))}</a>`).join('\n          ')}
        </nav>
      </section>
    </main>

    <footer>
      <span>© Yubao Lang (yubao.online) — Nền tảng tự học Tiếng Trung · Tiếng Anh · Tiếng Nhật miễn phí, không quảng cáo.</span>
      <span><a href="/">Trang chủ</a> · <a href="/privacy/">Chính sách bảo mật</a> · <a href="/terms/">Điều khoản</a></span>
    </footer>
  </div>
</body>
</html>
`;
}

for (const hub of HUBS) {
  const dir = path.join(PUBLIC_DIR, hub.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), renderHubHtml(hub), 'utf8');
  console.log(`Generated public/${hub.slug}/index.html`);
}

const today = new Date().toISOString().slice(0, 10);
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
${HUBS.map(
  (h) => `  <url>
    <loc>${SITE}/${h.slug}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>`,
).join('\n')}
  <url>
    <loc>${SITE}/privacy/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
  <url>
    <loc>${SITE}/terms/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>
`;
fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(`Updated public/sitemap.xml (${HUBS.length + 3} URLs)`);
