/**
 * Kho Bài Đọc Báo Chí, Học Thuật & Văn Luận Dài Cho Bậc 5–10 (`zhBandReadings.ts`):
 * - Lấp trọn khoảng trống đọc hiểu chuyên sâu từ Bậc 5 (HSK 5) đến Bậc 10 (Bản xứ & Thành ngữ).
 * - 12 bài đọc đa đoạn chuẩn cấu trúc báo chí / kinh tế / công nghệ / xã hội học / văn luận,
 *   mỗi bài gồm 3 đoạn văn song ngữ, 6 thuật ngữ học thuật trọng tâm (kèm Hán–Việt) và 3 câu đọc hiểu chuẩn đề thi.
 * - Hỗ trợ chạm từng từ tra thẳng trên kho 11.533 từ + lưu FSRS + đọc thành tiếng 1.0× / 0.80×.
 */
import { safeScopedGetItem, safeScopedSetItem } from '../services/storageGuard';

export interface BandReadingParagraph {
  zh: string;
  vi: string;
}

export interface BandReadingTerm {
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaningVi: string;
}

export interface BandReadingQuestion {
  id: string;
  promptVi: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explainVi: string;
}

export interface BandReadingPassage {
  id: string;
  band: 5 | 6 | 7 | 8 | 9 | 10;
  genreVi: string;
  titleZh: string;
  titleVi: string;
  estimatedMinutes: number;
  paragraphs: BandReadingParagraph[];
  keyTerms: BandReadingTerm[];
  questions: BandReadingQuestion[];
}

const BAND_READINGS_DONE_KEY = 'yubao-band-readings-done-v1';

export const ZH_BAND_READINGS: readonly BandReadingPassage[] = [
  // =========================================================================
  // BẬC 5 · HSK 5 (BÁO CHÍ & CÔNG SỞ)
  // =========================================================================
  {
    id: 'br-5-1',
    band: 5,
    genreVi: 'Công sở & Hiệu suất',
    titleZh: '远程办公时代的时间管理',
    titleVi: 'Quản lý thời gian trong kỷ nguyên làm việc từ xa',
    estimatedMinutes: 4,
    paragraphs: [
      {
        zh: '近年来，随着互联网技术的普及，越来越多公司开始推行混合办公或远程办公模式。员工不必每天花两个小时挤地铁，这不仅节省了通勤成本，也让大家有了更多自由安排生活的空间。',
        vi: 'Những năm gần đây, cùng với sự phổ biến của công nghệ Internet, ngày càng nhiều công ty bắt đầu triển khai mô hình làm việc kết hợp hoặc làm việc từ xa. Nhân viên không phải mỗi ngày tốn hai tiếng chen tàu điện ngầm, điều này không chỉ tiết kiệm chi phí đi lại mà còn giúp mọi người có thêm không gian tự do sắp xếp cuộc sống.',
      },
      {
        zh: '然而，在家办公并不意味着工作更轻松。如果没有明确的作息计划，很多人容易被手机消息和家务打断，结果白天效率不高，晚上却不得不加班到深夜，工作和生活的界限变得越来越模糊。',
        vi: 'Tuy nhiên, làm việc tại nhà không có nghĩa là công việc nhẹ nhàng hơn. Nếu không có kế hoạch sinh hoạt rõ ràng, rất nhiều người dễ bị tin nhắn điện thoại và việc nhà làm gián đoạn, kết quả là ban ngày hiệu suất không cao, buổi tối lại buộc phải tăng ca tới khuya, ranh giới giữa công việc và cuộc sống ngày càng mờ nhạt.',
      },
      {
        zh: '专家建议，远程办公者每天早上可以列出三项最核心的任务，采用“专注四十五分钟、休息十分钟”的节奏，并在下班后及时关闭工作群提醒。只有建立起自律的习惯，弹性办公才能真正带来高效率。',
        vi: 'Chuyên gia khuyên người làm việc từ xa mỗi sáng nên liệt kê ba nhiệm vụ cốt lõi nhất, áp dụng nhịp điệu “tập trung 45 phút, nghỉ 10 phút”, và kịp thời tắt thông báo nhóm công việc sau giờ tan làm. Chỉ khi xây dựng được thói quen tự giác, làm việc linh hoạt mới thực sự mang lại hiệu suất cao.',
      },
    ],
    keyTerms: [
      { hanzi: '远程办公', pinyin: 'yuǎn chéng bàn gōng', hanViet: 'viễn trình biện công', meaningVi: 'làm việc từ xa' },
      { hanzi: '通勤', pinyin: 'tōng qín', hanViet: 'thông cần', meaningVi: 'đi làm hàng ngày (di chuyển nhà–công ty)' },
      { hanzi: '界限', pinyin: 'jiè xiàn', hanViet: 'giới hạn', meaningVi: 'ranh giới, giới hạn' },
      { hanzi: '模糊', pinyin: 'mó hu', hanViet: 'mô hồ', meaningVi: 'mờ nhạt, không rõ ràng' },
      { hanzi: '自律', pinyin: 'zì lǜ', hanViet: 'tự luật', meaningVi: 'tự giác, tự kỷ luật' },
      { hanzi: '弹性', pinyin: 'tán xìng', hanViet: 'đàn tính', meaningVi: 'linh hoạt, co giãn' },
    ],
    questions: [
      {
        id: 'br-5-1-q1',
        promptVi: 'Theo đoạn 1, lợi ích trực tiếp nhất của làm việc từ xa là gì?',
        options: [
          'Tiết kiệm thời gian đi lại và có thêm quyền chủ động sắp xếp cuộc sống',
          'Được công ty tăng gấp đôi tiền lương hàng tháng',
          'Không cần sử dụng Internet hay nhóm chat công việc',
          'Hoàn toàn không bao giờ phải làm thêm giờ nữa',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 nêu rõ: không phải tốn 2 tiếng chen tàu điện ngầm → tiết kiệm chi phí đi lại (节省通勤成本) và có thêm không gian sắp xếp cuộc sống.',
      },
      {
        id: 'br-5-1-q2',
        promptVi: 'Vì sao nhiều người làm việc ở nhà lại phải tăng ca tới khuya?',
        options: [
          'Vì công ty cố tình giao nhiều việc gấp đôi bình thường',
          'Vì thiếu lịch sinh hoạt rõ ràng và dễ bị điện thoại, việc nhà cắt ngang ban ngày',
          'Vì mạng ở nhà quá chậm không thể mở tài liệu vào ban ngày',
          'Vì chuyên gia khuyên nên làm việc vào buổi tối',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 2 chỉ ra nguyên nhân: thiếu kế hoạch作息, dễ bị tin nhắn điện thoại và việc nhà làm gián đoạn (被打断) khiến ban ngày kém hiệu quả.',
      },
      {
        id: 'br-5-1-q3',
        promptVi: 'Chuyên gia đề xuất thói quen nào sau giờ tan làm?',
        options: [
          'Đọc thêm toàn bộ tin nhắn nhóm trước khi đi ngủ',
          'Tắt thông báo nhóm công việc kịp thời để tách bạch giờ nghỉ',
          'Liệt kê thêm mười nhiệm vụ cho ngày hôm sau ngay lập tức',
          'Chuyển sang đi làm ở văn phòng cả 7 ngày trong tuần',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 nêu rõ: “并在下班后及时关闭工作群提醒” — tắt kịp thời thông báo nhóm công việc sau giờ tan làm.',
      },
    ],
  },
  {
    id: 'br-5-2',
    band: 5,
    genreVi: 'Xã hội & Môi trường',
    titleZh: '城市公共交通与绿色出行',
    titleVi: 'Giao thông công cộng đô thị & di chuyển xanh',
    estimatedMinutes: 4,
    paragraphs: [
      {
        zh: '随着城市人口不断增加，上下班高峰期的交通拥堵成了许多大都市最头疼的难题。过去，不少人觉得买一辆私家车才算方便，但如今停车难、油费高反而带来了不少负担。',
        vi: 'Cùng với dân số đô thị không ngừng tăng, ùn tắc giao thông giờ cao điểm đi làm và tan tầm trở thành bài toán đau đầu nhất ở nhiều siêu đô thị. Trước đây nhiều người cho rằng mua một chiếc xe riêng mới tiện, nhưng ngày nay khó đỗ xe và giá xăng cao lại mang đến không ít gánh nặng.',
      },
      {
        zh: '为了鼓励市民选择绿色出行，各地政府持续完善地铁线路，并在地铁口投放了大量共享单车。从家门口骑车十分钟到地铁站，再换乘准时的轨道交通，既环保又不用担心堵车迟到。',
        vi: 'Để khuyến khích người dân chọn di chuyển xanh, chính quyền các địa phương liên tục hoàn thiện tuyến tàu điện ngầm và bố trí lượng lớn xe đạp dùng chung ngay cửa ga. Đạp xe 10 phút từ cửa nhà tới ga rồi chuyển sang tàu điện đúng giờ vừa thân thiện môi trường vừa không lo tắc đường đi muộn.',
      },
      {
        zh: '统计显示，一座城市如果能把公共交通分担率提高百分之十，空气质量和居民通勤满意度都会显著上升。绿色出行不再只是一句口号，而正在成为现代都市人的日常选择。',
        vi: 'Thống kê cho thấy nếu một thành phố nâng tỷ lệ sử dụng giao thông công cộng thêm 10%, chất lượng không khí và mức độ hài lòng khi đi làm của cư dân đều tăng rõ rệt. Di chuyển xanh không còn chỉ là khẩu hiệu mà đang trở thành lựa chọn thường ngày của cư dân đô thị hiện đại.',
      },
    ],
    keyTerms: [
      { hanzi: '高峰期', pinyin: 'gāo fēng qī', hanViet: 'cao phong kỳ', meaningVi: 'giờ cao điểm' },
      { hanzi: '拥堵', pinyin: 'yōng dǔ', hanViet: 'ủng đổ', meaningVi: 'ùn tắc, kẹt xe' },
      { hanzi: '私家车', pinyin: 'sī jiā chē', hanViet: 'tư gia xa', meaningVi: 'xe ô tô cá nhân' },
      { hanzi: '共享单车', pinyin: 'gòng xiǎng dān chē', hanViet: 'cộng hưởng đơn xa', meaningVi: 'xe đạp dùng chung' },
      { hanzi: '换乘', pinyin: 'huàn chéng', hanViet: 'hoán thừa', meaningVi: 'chuyển tuyến, đổi chuyến' },
      { hanzi: '显著', pinyin: 'xiǎn zhù', hanViet: 'hiển trứ', meaningVi: 'rõ rệt, nổi bật' },
    ],
    questions: [
      {
        id: 'br-5-2-q1',
        promptVi: 'Điểm bất tiện của việc đi xe cá nhân được nhắc trong đoạn 1 là gì?',
        options: [
          'Khó tìm chỗ đỗ xe và chi phí xăng dầu cao',
          'Không được phép chạy trong nội thành vào ban ngày',
          'Xe cá nhân không thể đi qua hầm chui',
          'Thời gian bảo hành xe quá ngắn',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 nêu: “停车难、油费高反而带来了不少负担” — khó đỗ xe và tiền xăng cao.',
      },
      {
        id: 'br-5-2-q2',
        promptVi: 'Mô hình kết hợp nào giúp giải quyết chặng ngắn từ nhà tới ga tàu điện?',
        options: [
          'Đặt taxi công nghệ đường dài',
          'Đạp xe đạp dùng chung (共享单车) ngay cửa ga',
          'Chờ xe buýt du lịch hai tầng',
          'Đi bộ hơn một tiếng đồng hồ',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 2 mô tả: đặt lượng lớn 共享单车 ở cửa ga, đạp 10 phút rồi chuyển tuyến (换乘) tàu điện.',
      },
      {
        id: 'br-5-2-q3',
        promptVi: 'Kết luận chính của đoạn 3 là gì?',
        options: [
          'Di chuyển xanh chỉ là khẩu hiệu tuyên truyền khó thực hiện',
          'Tăng tỷ lệ giao thông công cộng giúp cải thiện rõ cả không khí lẫn sự hài lòng của người dân',
          'Mọi thành phố sẽ cấm hoàn toàn xe hơi trong năm tới',
          'Đạp xe chỉ phù hợp với sinh viên đại học',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 nêu rõ: nâng tỷ lệ giao thông công cộng lên 10% giúp chất lượng không khí và mức hài lòng tăng rõ rệt (显著上升).',
      },
    ],
  },

  // =========================================================================
  // BẬC 6 · HSK 6 (DIỄN ĐẠT TINH TẾ & PHÂN TÍCH XÃ HỘI)
  // =========================================================================
  {
    id: 'br-6-1',
    band: 6,
    genreVi: 'Truyền thông & Tâm lý',
    titleZh: '短视频热潮下的深度阅读',
    titleVi: 'Đọc sách chuyên sâu giữa cơn sốt video ngắn',
    estimatedMinutes: 5,
    paragraphs: [
      {
        zh: '短短十五秒到一分钟的短视频，凭借强烈的视听刺激和精准的兴趣推送，迅速占据了当代人的碎片时间。轻轻向上一滑，笑话、美食、科普轮番登场，让人不知不觉就耗掉整个夜晚。',
        vi: 'Những video ngắn chỉ từ 15 giây đến 1 phút, nhờ kích thích nghe nhìn mạnh và thuật toán gợi ý đúng sở thích, đã nhanh chóng chiếm trọn thời gian vụn vặt của người hiện đại. Chỉ cần lướt nhẹ lên, chuyện cười, ẩm thực, kiến thức phổ thông lần lượt xuất hiện khiến người xem vô thức tiêu tốn cả buổi tối.',
      },
      {
        zh: '碎片化信息虽然来得痛快，却容易让人习惯“即时反馈”，逐渐失去耐心去读完一本逻辑严密的专著。许多读者坦言，如今捧起纸质书往往翻不到五页就想掏出手机看看有没有新消息。',
        vi: 'Thông tin mảnh vụn tuy mang lại cảm giác sảng khoái tức thì, nhưng rất dễ khiến người ta quen với “phản hồi tức khắc”, dần mất kiên nhẫn để đọc hết một cuốn chuyên khảo có lập luận chặt chẽ. Nhiều độc giả thừa nhận giờ cầm sách giấy lên chưa lật nổi năm trang đã muốn rút điện thoại xem có tin nhắn mới không.',
      },
      {
        zh: '其实，短视频与深度阅读并非水火不容。短视频可以当作打开视野的窗口，但真正决定思维深度的，依然是系统化的阅读与独立思考。每天留出半小时“无屏阅读时间”，或许正是对抗注意力分散的最佳良方。',
        vi: 'Thực ra video ngắn và đọc sâu không phải nước với lửa. Video ngắn có thể đóng vai trò cánh cửa mở rộng tầm nhìn, nhưng thứ thực sự quyết định chiều sâu tư duy vẫn là việc đọc có hệ thống và tư duy độc lập. Dành ra nửa tiếng mỗi ngày làm “giờ đọc không màn hình” có lẽ chính là phương thuốc tốt nhất chống lại sự phân tán chú ý.',
      },
    ],
    keyTerms: [
      { hanzi: '碎片时间', pinyin: 'suì piàn shí jiān', hanViet: 'toái phiến thời gian', meaningVi: 'thời gian vụn vặt, tranh thủ' },
      { hanzi: '即时反馈', pinyin: 'jí shí fǎn kuì', hanViet: 'tức thời phản quỹ', meaningVi: 'phản hồi tức thì' },
      { hanzi: '逻辑严密', pinyin: 'luó jí yán mì', hanViet: 'lô-gích nghiêm mật', meaningVi: 'lập luận chặt chẽ' },
      { hanzi: '水火不容', pinyin: 'shuǐ huǒ bù róng', hanViet: 'thủy hỏa bất dung', meaningVi: 'như nước với lửa, không đội trời chung' },
      { hanzi: '独立思考', pinyin: 'dú lì sī kǎo', hanViet: 'độc lập tư khảo', meaningVi: 'tư duy độc lập' },
      { hanzi: '良方', pinyin: 'liáng fāng', hanViet: 'lương phương', meaningVi: 'phương thuốc hay, giải pháp tối ưu' },
    ],
    questions: [
      {
        id: 'br-6-1-q1',
        promptVi: 'Tác hại tâm lý chính của thông tin mảnh vụn được nêu trong đoạn 2 là gì?',
        options: [
          'Gây nghiện phản hồi tức thì và làm giảm kiên nhẫn với việc đọc chuyên sâu',
          'Làm giảm tốc độ truy cập mạng di động của người dùng',
          'Khiến giá sách giấy tăng cao bất thường',
          'Xóa bỏ hoàn toàn các nội dung khoa học phổ thông',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 chỉ rõ: quen với 即时反馈 khiến người đọc mất kiên nhẫn (失去耐心) với sách chuyên khảo lập luận chặt chẽ.',
      },
      {
        id: 'br-6-1-q2',
        promptVi: 'Quan điểm của tác giả về mối quan hệ giữa video ngắn và đọc sâu là gì?',
        options: [
          'Cần cấm tuyệt đối video ngắn để cứu ngành xuất bản',
          'Hai hình thức không đối lập tuyệt đối: video mở tầm nhìn, còn đọc có hệ thống tạo chiều sâu tư duy',
          'Video ngắn hoàn toàn có thể thay thế sách chuyên khảo',
          'Đọc sách giấy đã lỗi thời trong thời đại số',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 dùng thành ngữ 并非水火不容 (không phải nước với lửa): video là cửa sổ mở rộng tầm nhìn, đọc hệ thống quyết định chiều sâu tư duy.',
      },
      {
        id: 'br-6-1-q3',
        promptVi: 'Từ “良方” ở câu cuối có nghĩa gần nhất với phương án nào?',
        options: ['Bài thuốc hay / giải pháp hiệu quả', 'Phương hướng địa lý', 'Góc vuông trong hình học', 'Món ăn bổ dưỡng'],
        correctIndex: 0,
        explainVi: '良方 (lương phương) nghĩa bóng chỉ giải pháp rất hiệu quả để trị một vấn đề (ở đây là sự phân tán chú ý).',
      },
    ],
  },
  {
    id: 'br-6-2',
    band: 6,
    genreVi: 'Kinh tế & Đời sống',
    titleZh: '从“慢生活”看现代人的消费观',
    titleVi: 'Nhìn quan điểm tiêu dùng hiện đại qua trào lưu “sống chậm”',
    estimatedMinutes: 5,
    paragraphs: [
      {
        zh: '过去十年，高速运转的都市节奏让“效率至上”成为共识，连旅游都流行一天打卡八个景点的“特种兵式行程”。不过近来，“慢生活”与“理性消费”悄然升温，越来越多年轻人开始审视自己究竟为何花钱。',
        vi: 'Mười năm qua, nhịp sống đô thị vận hành tốc độ cao khiến “hiệu suất trên hết” trở thành mặc định, ngay cả du lịch cũng thịnh hành kiểu “hành trình đặc công” check-in tám điểm một ngày. Tuy nhiên gần đây, “sống chậm” và “tiêu dùng lý trí” lặng lẽ lên ngôi, ngày càng nhiều người trẻ xem xét lại rốt cuộc mình tiêu tiền vì điều gì.',
      },
      {
        zh: '他们不再盲目追逐昂贵的品牌标志，而是更看重物品的耐用性与情绪价值：比如一杯亲手冲泡的手冲咖啡、一双经久耐穿的通勤鞋，或是一次周末去郊外徒步的宁静体验。',
        vi: 'Họ không còn mù quáng chạy theo logo thương hiệu đắt đỏ, mà coi trọng hơn độ bền của món đồ và giá trị cảm xúc: chẳng hạn một tách cà phê tự pha thủ công, một đôi giày đi làm bền bỉ, hay trải nghiệm cuối tuần đi bộ đường dài yên tĩnh ở ngoại ô.',
      },
      {
        zh: '消费学者指出，这种转向并非意味着消费降级，而是消费成熟的体现。当人们学会把有限的预算投入真正提升幸福感的事物，生活反而变得更加从容丰盈。',
        vi: 'Các học giả tiêu dùng chỉ ra rằng sự chuyển hướng này không có nghĩa là hạ cấp tiêu dùng, mà là biểu hiện của sự trưởng thành trong tiêu dùng. Khi con người biết đặt ngân sách hữu hạn vào những điều thực sự nâng cao hạnh phúc, cuộc sống lại trở nên ung dung và phong phú hơn.',
      },
    ],
    keyTerms: [
      { hanzi: '效率至上', pinyin: 'xiào lǜ zhì shàng', hanViet: 'hiệu suất chí thượng', meaningVi: 'đặt hiệu suất lên trên hết' },
      { hanzi: '审视', pinyin: 'shěn shì', hanViet: 'thẩm thị', meaningVi: 'xem xét kỹ lưỡng, soi xét lại' },
      { hanzi: '盲目', pinyin: 'máng mù', hanViet: 'manh mục', meaningVi: 'mù quáng' },
      { hanzi: '情绪价值', pinyin: 'qíng xù jià zhí', hanViet: 'tình tự giá trị', meaningVi: 'giá trị cảm xúc' },
      { hanzi: '消费降级', pinyin: 'xiāo fèi jiàng jí', hanViet: 'tiêu phí giáng cấp', meaningVi: 'hạ cấp tiêu dùng' },
      { hanzi: '从容', pinyin: 'cóng róng', hanViet: 'thung dung', meaningVi: 'ung dung, điềm tĩnh' },
    ],
    questions: [
      {
        id: 'br-6-2-q1',
        promptVi: 'Tiêu chí mua sắm mới của người trẻ theo đoạn 2 là gì?',
        options: [
          'Ưu tiên đồ bền bỉ và mang lại giá trị cảm xúc thực chất',
          'Chỉ mua sản phẩm có logo thương hiệu xa xỉ nhất',
          'Ngừng hoàn toàn mọi hoạt động du lịch cuối tuần',
          'Mua càng nhiều đồ giảm giá càng tốt',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 nêu: “更看重物品的耐用性与情绪价值” — coi trọng độ bền và giá trị cảm xúc.',
      },
      {
        id: 'br-6-2-q2',
        promptVi: 'Học giả tiêu dùng đánh giá xu hướng này như thế nào?',
        options: [
          'Là dấu hiệu suy thoái không thể đảo ngược',
          'Là sự trưởng thành trong tiêu dùng chứ không phải hạ cấp tiêu dùng',
          'Chỉ là trào lưu nhất thời trong giới lớn tuổi',
          'Làm giảm chất lượng cuộc sống đô thị',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 khẳng định: “并非意味着消费降级，而是消费成熟的体现”.',
      },
      {
        id: 'br-6-2-q3',
        promptVi: 'Hình ảnh “特种兵式行程” trong đoạn 1 dùng để minh họa điều gì?',
        options: [
          'Kiểu du lịch dày đặc, vội vã theo tâm lý hiệu suất trên hết trước đây',
          'Khóa huấn luyện quân sự bắt buộc cho sinh viên',
          'Hành trình đi bộ thư giãn ở vùng ngoại ô',
          'Chuyến công tác kéo dài một tháng',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 đưa ví dụ 1 ngày check-in 8 điểm để minh họa nhịp sống vội vã “效率至上”.',
      },
    ],
  },

  // =========================================================================
  // BẬC 7 · HSK 7 (HỌC THUẬT & KINH TẾ SỐ)
  // =========================================================================
  {
    id: 'br-7-1',
    band: 7,
    genreVi: 'Công nghệ & Giáo dục',
    titleZh: '人工智能如何重塑语言教育格局',
    titleVi: 'Trí tuệ nhân tạo tái định hình cục diện giáo dục ngoại ngữ',
    estimatedMinutes: 5,
    paragraphs: [
      {
        zh: '随着大语言模型与语音评测算法的迭代升级，人工智能正从辅助工具演变为语言学习中的全天候陪练。借助声调基频追踪与错因诊断系统，学习者在开口数秒内即可获得颗粒度极细的纠音反馈。',
        vi: 'Cùng với sự nâng cấp lặp lại của mô hình ngôn ngữ lớn và thuật toán chấm phát âm, AI đang chuyển mình từ công cụ phụ trợ thành bạn luyện tập 24/7 trong việc học ngoại ngữ. Nhờ theo dõi tần số cơ bản thanh điệu và hệ thống chẩn đoán lỗi sai, người học chỉ trong vài giây mở miệng đã nhận được phản hồi sửa âm cực kỳ chi tiết.',
      },
      {
        zh: '与此同时，自适应记忆曲线模型能够根据每位学习者的遗忘速率动态排程，将有限精力精准聚焦于薄弱词素与易混近义词，从而打破传统课堂“千人一面”的进度局限。',
        vi: 'Đồng thời, mô hình đường cong trí nhớ thích ứng có thể lên lịch động theo tốc độ quên của từng người học, tập trung chính xác nguồn lực hữu hạn vào hình vị yếu và từ cận nghĩa dễ nhầm, qua đó phá vỡ giới hạn tiến độ “nghìn người như một” của lớp học truyền thống.',
      },
      {
        zh: '尽管如此，教育界普遍认为技术无法替代人类的情感共鸣与文化语境引导。理想的语言教育应当实现“人机协同”：让算法承担高频重复训练与客观测评，让教师专注于启发思辨与跨文化交流能力。',
        vi: 'Dẫu vậy, giới giáo dục nhìn chung cho rằng công nghệ không thể thay thế sự đồng cảm cảm xúc và dẫn dắt ngữ cảnh văn hóa của con người. Giáo dục ngoại ngữ lý tưởng cần đạt “hiệp đồng người–máy”: để thuật toán gánh vác luyện tập lặp tần suất cao và chấm điểm khách quan, còn giáo viên tập trung khơi gợi tư duy phản biện và năng lực giao lưu liên văn hóa.',
      },
    ],
    keyTerms: [
      { hanzi: '迭代', pinyin: 'dié dài', hanViet: 'điệt đại', meaningVi: 'lặp lại và nâng cấp từng thế hệ' },
      { hanzi: '颗粒度', pinyin: 'kē lì dù', hanViet: 'khỏa lạp độ', meaningVi: 'độ chi tiết, độ mịn (granularity)' },
      { hanzi: '自适应', pinyin: 'zì shì yìng', hanViet: 'tự thích ứng', meaningVi: 'tự thích ứng (adaptive)' },
      { hanzi: '千人一面', pinyin: 'qiān rén yī miàn', hanViet: 'thiên nhân nhất diện', meaningVi: 'nghìn người như một, rập khuôn' },
      { hanzi: '人机协同', pinyin: 'rén jī xié tóng', hanViet: 'nhân cơ hiệp đồng', meaningVi: 'phối hợp cộng sinh giữa người và máy' },
      { hanzi: '思辨', pinyin: 'sī biàn', hanViet: 'tư biện', meaningVi: 'tư duy phản biện, biện luận' },
    ],
    questions: [
      {
        id: 'br-7-1-q1',
        promptVi: 'Mô hình đường cong trí nhớ thích ứng khắc phục điểm yếu nào của lớp học truyền thống?',
        options: [
          'Khắc phục tiến độ rập khuôn “nghìn người như một” bằng cách tối ưu riêng theo tốc độ quên từng người',
          'Giảm học phí đại học xuống bằng không',
          'Loại bỏ hoàn toàn nhu cầu luyện nghe nói',
          'Chỉ áp dụng cho môn toán và lập trình',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 chỉ rõ: phá vỡ giới hạn “千人一面” (nghìn người như một) nhờ lập lịch động theo tốc độ quên cá nhân.',
      },
      {
        id: 'br-7-1-q2',
        promptVi: 'Trong mô hình “人机协同”, vai trò cốt lõi của giáo viên là gì?',
        options: [
          'Chấm trắc nghiệm lặp đi lặp lại hàng nghìn bài mỗi ngày',
          'Khơi gợi tư duy phản biện, đồng cảm cảm xúc và dẫn dắt giao lưu liên văn hóa',
          'Viết mã nguồn cho mô hình ngôn ngữ lớn',
          'Giám sát học sinh không được dùng ứng dụng học tập',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 nêu rõ phân công: thuật toán lo luyện lặp & chấm khách quan, giáo viên lo đồng cảm, dẫn dắt văn hóa và khơi gợi tư biện (思辨).',
      },
      {
        id: 'br-7-1-q3',
        promptVi: 'Thuật ngữ “颗粒度极细” trong đoạn 1 mô tả đặc điểm nào của phản hồi sửa phát âm?',
        options: [
          'Độ chi tiết, bóc tách cực kỳ tinh vi tới từng thanh điệu và lỗi sai',
          'Âm thanh phát ra có nhiều tạp âm hạt nhỏ',
          'Thời gian chờ phản hồi kéo dài nhiều ngày',
          'Chỉ đưa ra điểm tổng mà không giải thích',
        ],
        correctIndex: 0,
        explainVi: '颗粒度 (granularity) trong văn phong học thuật/công nghệ Trung Quốc chỉ mức độ chi tiết, phân giải cao của phân tích.',
      },
    ],
  },
  {
    id: 'br-7-2',
    band: 7,
    genreVi: 'Kinh tế số & Chuỗi cung ứng',
    titleZh: '跨境电商与供应链数字化转型',
    titleVi: 'Thương mại điện tử xuyên biên giới & chuyển đổi số chuỗi cung ứng',
    estimatedMinutes: 5,
    paragraphs: [
      {
        zh: '在传统国际贸易体系中，中小制造企业往往需经多层中间商才能触达海外消费者，不仅利润空间被大幅压缩，也难以第一时间捕捉终端市场的审美与需求变化。',
        vi: 'Trong hệ thống thương mại quốc tế truyền thống, doanh nghiệp sản xuất vừa và nhỏ thường phải qua nhiều tầng trung gian mới tiếp cận được người tiêu dùng nước ngoài, không chỉ bị nén mạnh biên lợi nhuận mà còn khó nắm bắt kịp thời thay đổi thị hiếu và nhu cầu ở thị trường cuối.',
      },
      {
        zh: '跨境电商平台与海外仓网络的兴起改变了这一局面。通过将销售数据实时回传至生产端，工厂得以推行“小单快反”模式——先小批量试销，再依据转化率迅速补货，显著降低了库存积压风险。',
        vi: 'Sự trỗi dậy của sàn thương mại điện tử xuyên biên giới và mạng lưới kho ngoại quan đã thay đổi cục diện này. Nhờ truyền ngược dữ liệu bán hàng theo thời gian thực về xưởng sản xuất, nhà máy có thể triển khai mô hình “đơn nhỏ phản ứng nhanh” — bán thử lô nhỏ trước rồi căn cứ tỷ lệ chuyển đổi để bổ sung hàng nhanh, giảm rõ rệt rủi ro tồn kho ứ đọng.',
      },
      {
        zh: '然而，合规经营已成为下一阶段竞争的分水岭。无论是关税申报、知识产权保护，还是本地化售后服务，唯有完成数字化与品牌化双重升级的企业，方能在全球市场行稳致远。',
        vi: 'Tuy nhiên, kinh doanh tuân thủ pháp lý đã trở thành ranh giới phân định trong giai đoạn cạnh tranh tiếp theo. Dù là khai báo thuế quan, bảo hộ sở hữu trí tuệ hay dịch vụ hậu mãi bản địa hóa, chỉ những doanh nghiệp hoàn thành nâng cấp kép về số hóa và thương hiệu mới có thể đi vững và tiến xa trên thị trường toàn cầu.',
      },
    ],
    keyTerms: [
      { hanzi: '终端市场', pinyin: 'zhōng duān shì chǎng', hanViet: 'chung đoan thị trường', meaningVi: 'thị trường đầu cuối (người tiêu dùng cuối)' },
      { hanzi: '小单快反', pinyin: 'xiǎo dān kuài fǎn', hanViet: 'tiểu đơn khoái phản', meaningVi: 'đơn hàng nhỏ, sản xuất phản ứng nhanh' },
      { hanzi: '转化率', pinyin: 'zhuǎn huà lǜ', hanViet: 'chuyển hóa suất', meaningVi: 'tỷ lệ chuyển đổi' },
      { hanzi: '库存积压', pinyin: 'kù cún jī yā', hanViet: 'khố tồn tích áp', meaningVi: 'tồn kho ứ đọng' },
      { hanzi: '分水岭', pinyin: 'fēn shuǐ lǐng', hanViet: 'phân thủy lĩnh', meaningVi: 'bước ngoặt, đường ranh giới phân định' },
      { hanzi: '行稳致远', pinyin: 'xíng wěn zhì yuǎn', hanViet: 'hành ổn trí viễn', meaningVi: 'đi vững chắc để tiến tới xa' },
    ],
    questions: [
      {
        id: 'br-7-2-q1',
        promptVi: 'Cơ chế vận hành của mô hình “小单快反” ở đoạn 2 là gì?',
        options: [
          'Sản xuất hàng triệu sản phẩm một lần để hạ giá thành tối đa',
          'Bán thử lô nhỏ, dựa trên dữ liệu chuyển đổi thực tế để bổ sung hàng nhanh nhằm giảm tồn kho',
          'Chỉ bán hàng trực tiếp tại hội chợ triển lãm truyền thống',
          'Ngừng sử dụng kho hàng ở nước ngoài',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 2 giải thích rõ: “先小批量试销，再依据转化率迅速补货，显著降低了库存积压风险”.',
      },
      {
        id: 'br-7-2-q2',
        promptVi: 'Yếu tố nào được xem là “đường ranh giới phân định” (分水岭) ở giai đoạn cạnh tranh kế tiếp?',
        options: [
          'Bán phá giá thấp hơn đối thủ bằng mọi giá',
          'Kinh doanh tuân thủ (thuế quan, sở hữu trí tuệ, hậu mãi bản địa) cùng nâng cấp số hóa & thương hiệu',
          'Tăng số lượng tầng trung gian phân phối',
          'Cắt giảm toàn bộ ngân sách chăm sóc khách hàng',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 3 nêu rõ 合规经营 (kinh doanh tuân thủ) + nâng cấp kép số hóa & thương hiệu.',
      },
      {
        id: 'br-7-2-q3',
        promptVi: 'Nhược điểm của chuỗi thương mại truyền thống đối với doanh nghiệp nhỏ là gì?',
        options: [
          'Qua nhiều trung gian làm nén lợi nhuận và chậm nắm bắt thị hiếu người tiêu dùng cuối',
          'Không có container vận tải đường biển',
          'Khách hàng quốc tế chỉ thích mua đồ cũ',
          'Ngân hàng từ chối thanh toán quốc tế',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 nêu 2 điểm yếu: lợi nhuận bị nén (利润空间被大幅压缩) và khó bắt kịp nhu cầu thị trường cuối.',
      },
    ],
  },

  // =========================================================================
  // BẬC 8 · HSK 8 (VĂN HÓA & TRANH LUẬN XÃ HỘI)
  // =========================================================================
  {
    id: 'br-8-1',
    band: 8,
    genreVi: 'Xã hội học & Tâm lý số',
    titleZh: '数字原住民的社交焦虑与线下回归',
    titleVi: 'Lo âu xã hội của thế hệ số & xu hướng quay về kết nối đời thực',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '成长于智能手机普及之后的“数字原住民”，习惯用表情包与文字消息维持高频互动，却常常在面对面交谈时感到局促不安。文字沟通允许反复斟酌与撤回，而真实对话中的停顿、眼神与语气变化，反而让习惯可控环境的年轻人产生隐性压力。',
        vi: '“Thế hệ bản địa số” lớn lên sau khi điện thoại thông minh phổ biến vốn quen dùng sticker và tin nhắn chữ để duy trì tương tác tần suất cao, nhưng lại thường thấy lúng túng khi trò chuyện mặt đối mặt. Giao tiếp bằng chữ cho phép cân nhắc lặp lại và thu hồi, trong khi khoảng lặng, ánh mắt và sắc thái giọng nói trong hội thoại thật lại tạo áp lực ngầm cho những người trẻ quen với môi trường có thể kiểm soát.',
      },
      {
        zh: '心理学研究把这种现象称为“低摩擦社交依赖”：当线上点赞可以轻易带来被认可的错觉，人们便倾向于回避需要倾听与磨合的深层关系。久而久之，联系人列表越拉越长，内心的孤独感却不降反升。',
        vi: 'Nghiên cứu tâm lý gọi hiện tượng này là “phụ thuộc giao tiếp ít ma sát”: khi lượt thích trực tuyến dễ dàng tạo ảo giác được công nhận, con người có xu hướng né tránh những mối quan hệ sâu sắc đòi hỏi lắng nghe và dung hòa. Lâu dần, danh bạ càng kéo càng dài, nhưng cảm giác cô đơn trong lòng chẳng giảm mà còn tăng.',
      },
      {
        zh: '令人欣慰的是，近两年城市里涌现出大量读书会、夜跑团、手工坊等“轻线下社群”。它们不强求过度寒暄，而是以共同兴趣为纽带，为年轻人重建安全、真诚的现实联结提供了缓冲地带。',
        vi: 'Điều đáng mừng là hai năm gần đây trong thành phố nở rộ rất nhiều câu lạc bộ đọc sách, nhóm chạy bộ đêm, xưởng thủ công — những “cộng đồng đời thực nhẹ nhàng”. Chúng không ép buộc xã giao gượng gạo, mà lấy sở thích chung làm sợi dây gắn kết, tạo vùng đệm an toàn để người trẻ xây dựng lại kết nối chân thành ngoài đời thực.',
      },
    ],
    keyTerms: [
      { hanzi: '数字原住民', pinyin: 'shù zì yuán zhù mín', hanViet: 'số tự nguyên trú dân', meaningVi: 'thế hệ bản địa số (digital natives)' },
      { hanzi: '局促不安', pinyin: 'jú cù bù ān', hanViet: 'cục xúc bất an', meaningVi: 'lúng túng, bồn chồn không yên' },
      { hanzi: '斟酌', pinyin: 'zhēn zhuó', hanViet: 'châm chước', meaningVi: 'cân nhắc kỹ từng câu chữ' },
      { hanzi: '磨合', pinyin: 'mó hé', hanViet: 'ma hợp', meaningVi: 'va chạm để dung hòa, ăn khớp dần' },
      { hanzi: '寒暄', pinyin: 'hán xuān', hanViet: 'hàn huyên', meaningVi: 'xã giao, hỏi thăm khách sáo' },
      { hanzi: '纽带', pinyin: 'niǔ dài', hanViet: 'nữu đái', meaningVi: 'sợi dây gắn kết, cầu nối' },
    ],
    questions: [
      {
        id: 'br-8-1-q1',
        promptVi: 'Vì sao giao tiếp mặt đối mặt lại gây áp lực ngầm với một bộ phận người trẻ quen nhắn tin?',
        options: [
          'Vì hội thoại thật có khoảng lặng, ánh mắt, ngữ khí không thể sửa hay thu hồi như tin nhắn chữ',
          'Vì họ không biết ngôn ngữ mẹ đẻ',
          'Vì các quán cà phê không còn không gian ngồi trò chuyện',
          'Vì tin nhắn chữ tốn nhiều tiền cước hơn gặp trực tiếp',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 đối chiếu: tin nhắn cho phép cân nhắc & thu hồi (反复斟酌与撤回), còn đối thoại thật không kiểm soát được từng phản ứng tức thời.',
      },
      {
        id: 'br-8-1-q2',
        promptVi: 'Nghịch lý của “低摩擦社交依赖” (phụ thuộc giao tiếp ít ma sát) ở đoạn 2 là gì?',
        options: [
          'Danh bạ bạn bè ngày càng dài nhưng cảm giác cô đơn lại tăng lên',
          'Càng ít dùng mạng xã hội thì càng có nhiều lượt thích',
          'Người lớn tuổi dùng sticker nhiều hơn giới trẻ',
          'Kết nối trực tuyến hoàn toàn xóa bỏ nhu cầu gặp mặt',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 viết: “联系人列表越拉越长，内心的孤独感却不降反升”.',
      },
      {
        id: 'br-8-1-q3',
        promptVi: 'Ưu điểm của các “轻线下社群” (cộng đồng đời thực nhẹ nhàng) là gì?',
        options: [
          'Lấy sở thích chung làm cầu nối, không ép xã giao khách sáo, tạo vùng đệm kết nối tự nhiên',
          'Bắt buộc thành viên đóng hội phí rất cao mỗi tháng',
          'Cấm mọi người trao đổi thông tin liên lạc',
          'Chỉ tổ chức trực tuyến qua video call',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 3 nêu rõ: 不强求过度寒暄 (không ép xã giao quá mức), lấy sở thích chung làm 纽带 (sợi dây kết nối).',
      },
    ],
  },
  {
    id: 'br-8-2',
    band: 8,
    genreVi: 'Văn hóa học & Di sản',
    titleZh: '非物质文化遗产的活态传承之路',
    titleVi: 'Con đường kế thừa sống động của di sản văn hóa phi vật thể',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '长期以来，谈及刺绣、皮影戏、传统木版年画等非物质文化遗产，人们往往联想到博物馆玻璃柜中静静陈列的展品。然而，若脱离了当代人的日常生活与审美需求，再精湛的技艺也难逃“标本化”的命运。',
        vi: 'Từ lâu, khi nhắc đến di sản văn hóa phi vật thể như thêu tay, múa rối bóng hay tranh Tết khắc gỗ truyền thống, người ta thường liên tưởng tới những hiện vật lặng lẽ nằm sau tủ kính bảo tàng. Tuy nhiên, nếu tách rời khỏi đời sống thường nhật và thị hiếu đương đại, tay nghề tinh xảo đến mấy cũng khó thoát số phận bị “tiêu bản hóa”.',
      },
      {
        zh: '近年来，一批青年设计师与老手艺人展开跨界合作，将传统纹样融入现代服饰、文创日用品乃至游戏场景之中。这种“守正创新”的尝试，既保留了核心工艺的魂魄，又赋予古老美学以鲜活的时代生命力。',
        vi: 'Những năm gần đây, một lớp nhà thiết kế trẻ đã hợp tác xuyên ngành với nghệ nhân cao tuổi, đưa hoa văn truyền thống vào trang phục hiện đại, đồ gia dụng văn hóa sáng tạo cho tới bối cảnh trò chơi điện tử. Phép thử “giữ gốc đổi mới” này vừa giữ được hồn cốt kỹ nghệ lõi, vừa thổi sức sống thời đại tươi mới cho mỹ học cổ xưa.',
      },
      {
        zh: '归根结底，非遗保护的最高境界并非将其封存起来供人瞻仰，而是让它重新走进市井烟火。当年轻人发自内心地觉得“传统很酷”并愿意为之买单时，文化传承便获得了源源不断的内生动力。',
        vi: 'Suy cho cùng, cảnh giới cao nhất của bảo tồn di sản phi vật thể không phải niêm phong cất giữ để người ta chiêm ngưỡng, mà là đưa nó bước trở lại nhịp sống đời thường. Khi người trẻ tự đáy lòng thấy “truyền thống thật chất” và sẵn sàng chi trả cho nó, sự kế thừa văn hóa sẽ có được động lực nội sinh dồi dào bất tận.',
      },
    ],
    keyTerms: [
      { hanzi: '非物质文化遗产', pinyin: 'fēi wù zhì wén huà yí chǎn', hanViet: 'phi vật chất văn hóa di sản', meaningVi: 'di sản văn hóa phi vật thể' },
      { hanzi: '标本化', pinyin: 'biāo běn huà', hanViet: 'tiêu bản hóa', meaningVi: 'biến thành mẫu vật chết trong tủ kính' },
      { hanzi: '跨界合作', pinyin: 'kuà jiè hé zuò', hanViet: 'khóa giới hợp tác', meaningVi: 'hợp tác liên ngành, xuyên lĩnh vực' },
      { hanzi: '守正创新', pinyin: 'shǒu zhèng chuàng xīn', hanViet: 'thủ chính sáng tân', meaningVi: 'giữ vững giá trị cốt lõi đồng thời đổi mới' },
      { hanzi: '市井烟火', pinyin: 'shì jǐng yān huǒ', hanViet: 'thị tỉnh yên hỏa', meaningVi: 'nhịp sống đời thường gần gũi của phố thị' },
      { hanzi: '内生动力', pinyin: 'nèi shēng dòng lì', hanViet: 'nội sinh động lực', meaningVi: 'động lực tự thân từ bên trong' },
    ],
    questions: [
      {
        id: 'br-8-2-q1',
        promptVi: 'Cảnh báo “标本化” (tiêu bản hóa) ở đoạn 1 nói về nguy cơ nào?',
        options: [
          'Di sản bị tách khỏi đời sống hiện đại và chỉ còn là vật trưng bày tĩnh không ai dùng',
          'Bảo tàng thiếu không gian lắp đặt tủ kính mới',
          'Nghệ nhân sản xuất quá nhiều đồ công nghiệp giá rẻ',
          'Du khách chụp ảnh quá nhiều trong viện bảo tàng',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 nhấn mạnh nếu rời khỏi đời sống & thẩm mỹ đương đại, kỹ nghệ tinh xảo mấy cũng trở thành mẫu vật chết (标本化).',
      },
      {
        id: 'br-8-2-q2',
        promptVi: 'Bản chất của cách làm “守正创新” trong đoạn 2 là gì?',
        options: [
          'Bỏ hoàn toàn kỹ thuật thủ công để in công nghiệp 100%',
          'Giữ nguyên hồn cốt kỹ nghệ lõi nhưng kết hợp thiết kế đương đại để tạo sức sống mới',
          'Chỉ cho phép nghệ nhân trên 60 tuổi thiết kế mẫu mới',
          'Đóng cửa các xưởng thủ công truyền thống',
        ],
        correctIndex: 1,
        explainVi: 'Đoạn 2 giải thích: “既保留了核心工艺的魂魄，又赋予古老美学以鲜活的时代生命力”.',
      },
      {
        id: 'br-8-2-q3',
        promptVi: 'Theo đoạn 3, điều gì tạo ra động lực nội sinh bền vững nhất cho kế thừa văn hóa?',
        options: [
          'Đưa di sản trở lại đời thường để người trẻ thực sự yêu thích và tự nguyện ủng hộ',
          'Niêm phong kỹ nghệ trong kho lưu trữ quốc gia',
          'Cấm xuất khẩu sản phẩm thủ công mỹ nghệ',
          'Chỉ dạy lý thuyết lịch sử trong sách giáo khoa',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 3 nêu rõ: bước vào 市井烟火, người trẻ thấy “truyền thống rất chất” và sẵn sàng chi trả → sinh ra 内生动力.',
      },
    ],
  },

  // =========================================================================
  // BẬC 9 · HSK 9 (CHUẨN HSK 3.0 CAO NHẤT — CHÍNH SÁCH & TRIẾT HỌC CÔNG NGHỆ)
  // =========================================================================
  {
    id: 'br-9-1',
    band: 9,
    genreVi: 'Chính sách & Khoa học năng lượng',
    titleZh: '碳中和目标下的能源结构重构',
    titleVi: 'Tái cấu trúc cơ cấu năng lượng dưới mục tiêu trung hòa carbon',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '全球气候治理正迈入深水区，实现“碳达峰、碳中和”已不再局限于环保议题，而是深刻重塑各国产业竞争力与能源安全的核心战略。过去依赖化石能源的粗放增长模式，正面临资源约束与碳关税壁垒的双重倒逼。',
        vi: 'Quản trị khí hậu toàn cầu đang bước vào vùng nước sâu; thực hiện “đạt đỉnh carbon và trung hòa carbon” không còn gói gọn trong chủ đề môi trường mà đã trở thành chiến lược cốt lõi tái định hình sức cạnh tranh công nghiệp và an ninh năng lượng của mỗi quốc gia. Mô hình tăng trưởng theo chiều rộng dựa vào năng lượng hóa thạch trước đây đang chịu sức ép kép từ giới hạn tài nguyên và hàng rào thuế carbon.',
      },
      {
        zh: '风电与光伏的度电成本虽已大幅下降，但其间歇性与波动性对电网稳定性提出了前所未有的挑战。因此，构建新型电力系统的关键不仅在于扩大装机规模，更在于同步攻克大规模储能技术与跨区域智能调度难题。',
        vi: 'Chi phí mỗi kWh của điện gió và điện mặt trời tuy đã giảm mạnh, nhưng tính gián đoạn và dao động của chúng lại đặt ra thách thức chưa từng có cho độ ổn định lưới điện. Do đó, chìa khóa xây dựng hệ thống điện mới không chỉ nằm ở mở rộng công suất lắp đặt, mà quan trọng hơn là đồng bộ giải quyết công nghệ lưu trữ năng lượng quy mô lớn và bài toán điều độ thông minh liên vùng.',
      },
      {
        zh: '能源转型绝非一蹴而就的替代工程，而是一场贯穿工业制造、建筑交通与消费习惯的系统性变革。唯有多维度协同推进技术创新与制度激励，方能在保障经济平稳运行的同时，如期兑现绿色承诺。',
        vi: 'Chuyển dịch năng lượng tuyệt đối không phải công trình thay thế làm xong trong một sớm một chiều, mà là cuộc cải cách mang tính hệ thống xuyên suốt từ sản xuất công nghiệp, xây dựng giao thông tới thói quen tiêu dùng. Chỉ khi phối hợp đa chiều thúc đẩy đổi mới công nghệ và cơ chế khuyến khích thể chế mới có thể vừa bảo đảm kinh tế vận hành ổn định, vừa hoàn thành đúng hạn cam kết xanh.',
      },
    ],
    keyTerms: [
      { hanzi: '碳中和', pinyin: 'tàn zhōng hé', hanViet: 'thán trung hòa', meaningVi: 'trung hòa carbon (net-zero)' },
      { hanzi: '粗放增长', pinyin: 'cū fàng zēng zhǎng', hanViet: 'thô phóng tăng trưởng', meaningVi: 'tăng trưởng theo chiều rộng (tốn tài nguyên)' },
      { hanzi: '倒逼', pinyin: 'dào bī', hanViet: 'đảo bức', meaningVi: 'tạo áp lực ngược buộc phải cải cách' },
      { hanzi: '间歇性', pinyin: 'jiàn xiē xìng', hanViet: 'gián hiết tính', meaningVi: 'tính gián đoạn (phụ thuộc thời tiết)' },
      { hanzi: '储能', pinyin: 'chǔ néng', hanViet: 'trữ năng', meaningVi: 'lưu trữ năng lượng' },
      { hanzi: '一蹴而就', pinyin: 'yī cù ér jiù', hanViet: 'nhất xúc nhi tựu', meaningVi: 'một bước là thành công ngay (thường dùng phủ định)' },
    ],
    questions: [
      {
        id: 'br-9-1-q1',
        promptVi: 'Nút thắt kỹ thuật lớn nhất của điện gió và điện mặt trời ở đoạn 2 là gì?',
        options: [
          'Tính gián đoạn và dao động gây áp lực lên độ ổn định lưới điện, đòi hỏi lưu trữ và điều độ thông minh',
          'Chi phí phát điện ngày càng đắt hơn năng lượng hóa thạch gấp mười lần',
          'Không thể lắp đặt ở các khu vực ven biển hoặc cao nguyên',
          'Bị các hiệp định thương mại quốc tế đánh thuế carbon cao',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 chỉ rõ 间歇性与波动性 (gián đoạn & dao động) đòi hỏi 储能 (lưu trữ năng lượng) và 智能调度 (điều độ thông minh).',
      },
      {
        id: 'br-9-1-q2',
        promptVi: 'Hai áp lực “đảo bức” (倒逼) mô hình tăng trưởng dựa vào năng lượng hóa thạch ở đoạn 1 là gì?',
        options: [
          'Giới hạn tài nguyên và hàng rào thuế carbon',
          'Thiếu nhân lực trẻ và thiếu đường cao tốc',
          'Lạm phát lương thực và tỷ giá ngoại tệ',
          'Nhu cầu tiêu dùng giảm xuống mức tối thiểu',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 nêu chính xác: “资源约束与碳关税壁垒的双重倒逼”.',
      },
      {
        id: 'br-9-1-q3',
        promptVi: 'Ý nghĩa của câu “能源转型绝非一蹴而就的替代工程” là gì?',
        options: [
          'Chuyển dịch năng lượng không thể làm xong ngay lập tức mà là cải cách hệ thống toàn diện',
          'Chuyển dịch năng lượng chỉ cần một bước thay thế duy nhất',
          'Không cần thay đổi thói quen tiêu dùng khi chuyển sang năng lượng sạch',
          'Chuyển dịch năng lượng nên tạm dừng để ưu tiên điện than',
        ],
        correctIndex: 0,
        explainVi: '绝非一蹴而就 = tuyệt đối không thể một bước là xong ngay, cần cải cách hệ thống đa chiều.',
      },
    ],
  },
  {
    id: 'br-9-2',
    band: 9,
    genreVi: 'Triết học công nghệ & Đạo đức AI',
    titleZh: '算法推荐与信息茧房的伦理思辨',
    titleVi: 'Thuật toán đề xuất & suy ngẫm đạo đức về “kén thông tin”',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '在信息过载的时代，个性化推荐算法犹如一位极其殷勤的向导：它不断记录用户的停留时长、点赞偏好与检索轨迹，将最契合既有立场的观点源源不断地呈现在屏幕中央。',
        vi: 'Trong kỷ nguyên quá tải thông tin, thuật toán đề xuất cá nhân hóa giống như một hướng dẫn viên vô cùng ân cần: nó liên tục ghi nhận thời gian dừng mắt, sở thích nhấn thích và dấu vết tìm kiếm, rồi đưa dồn dập lên giữa màn hình những quan điểm khớp nhất với lập trường sẵn có của người dùng.',
      },
      {
        zh: '表面看来，算法极大降低了获取信息的成本；但深究其社会效应，过度迎合偏好的推送机制往往会织就一层密不透风的“信息茧房”。当群体只听见自身回声时，公共讨论便容易滑向情绪极化与认知撕裂。',
        vi: 'Thoạt nhìn, thuật toán giảm mạnh chi phí tiếp cận thông tin; nhưng xét sâu hiệu ứng xã hội, cơ chế đẩy tin chiều theo thiên kiến quá mức thường dệt nên một lớp “kén thông tin” kín bưng. Khi các nhóm chỉ nghe thấy tiếng vọng của chính mình, thảo luận công cộng rất dễ trượt sang cực đoan cảm xúc và rạn nứt nhận thức.',
      },
      {
        zh: '破除茧房需要平台治理与个人素养双向发力：一方面，平台应在算法目标函数中引入内容多样性权重，避免唯点击率马首是瞻；另一方面，公众亦须保持批判性思维，主动接触异质视角，把认知主权牢牢握在自己手中。',
        vi: 'Phá vỡ kén thông tin đòi hỏi nỗ lực hai chiều từ quản trị nền tảng và năng lực công dân: một mặt, nền tảng cần đưa trọng số đa dạng nội dung vào hàm mục tiêu thuật toán, tránh chỉ chạy theo tỷ lệ nhấp chuột; mặt khác, công chúng cũng phải giữ tư duy phản biện, chủ động tiếp xúc góc nhìn khác biệt để nắm chắc chủ quyền nhận thức trong tay mình.',
      },
    ],
    keyTerms: [
      { hanzi: '信息茧房', pinyin: 'xìn xī jiǎn fáng', hanViet: 'tín tức kiển phòng', meaningVi: 'kén thông tin (echo chamber / filter bubble)' },
      { hanzi: '既有立场', pinyin: 'jì yǒu lì chǎng', hanViet: 'ký hữu lập trường', meaningVi: 'lập trường sẵn có' },
      { hanzi: '情绪极化', pinyin: 'qíng xù jí huà', hanViet: 'tình tự cực hóa', meaningVi: 'cực đoan hóa cảm xúc' },
      { hanzi: '马首是瞻', pinyin: 'mǎ shǒu shì zhān', hanViet: 'mã thủ thị chiêm', meaningVi: 'nhất nhất chạy theo, lấy làm chuẩn duy nhất' },
      { hanzi: '异质视角', pinyin: 'yì zhì shì jiǎo', hanViet: 'dị chất thị giác', meaningVi: 'góc nhìn khác biệt, đa chiều' },
      { hanzi: '认知主权', pinyin: 'rèn zhī zhǔ quán', hanViet: 'nhận tri chủ quyền', meaningVi: 'quyền tự chủ nhận thức' },
    ],
    questions: [
      {
        id: 'br-9-2-q1',
        promptVi: 'Hệ quả xã hội nguy hiểm của “信息茧房” được nêu ở đoạn 2 là gì?',
        options: [
          'Nhóm người dùng chỉ nghe tiếng vọng của mình, dẫn tới cực đoan cảm xúc và rạn nứt nhận thức',
          'Thuật toán ngừng hoạt động khi người dùng không nhấn thích',
          'Chi phí lưu trữ máy chủ tăng quá cao',
          'Người dùng không thể tìm thấy tin tức giải trí nữa',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 chỉ rõ: “当群体只听见自身回声时，公共讨论便容易滑向情绪极化与认知撕裂”.',
      },
      {
        id: 'br-9-2-q2',
        promptVi: 'Giải pháp kỹ thuật dành cho nền tảng ở đoạn 3 là gì?',
        options: [
          'Đưa trọng số đa dạng nội dung vào hàm mục tiêu thuật toán thay vì chỉ chạy theo tỷ lệ click',
          'Xóa bỏ toàn bộ tính năng tìm kiếm trên ứng dụng',
          'Chỉ hiển thị tin tức dài hơn năm nghìn chữ',
          'Khóa tài khoản người dùng nếu đọc cùng một chủ đề hai lần',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 3 nêu: “在算法目标函数中引入内容多样性权重，避免唯点击率马首是瞻”.',
      },
      {
        id: 'br-9-2-q3',
        promptVi: 'Cụm “把认知主权牢牢握在自己手中” khuyên người đọc điều gì?',
        options: [
          'Chủ động tư duy phản biện và tiếp nhận góc nhìn đa chiều thay vì phó mặc cho thuật toán dẫn dắt',
          'Không bao giờ đọc tin tức trên Internet nữa',
          'Chỉ tin vào ý kiến của bạn bè thân thiết nhất',
          'Tự lập trình hệ điều hành riêng cho điện thoại',
        ],
        correctIndex: 0,
        explainVi: 'Giữ chủ quyền nhận thức nghĩa là chủ động giữ tư duy phản biện (批判性思维) và tiếp xúc góc nhìn khác biệt (异质视角).',
      },
    ],
  },

  // =========================================================================
  // BẬC 10 · THỰC CHIẾN BẢN XỨ & THÀNH NGỮ / VĂN LUẬN ĐỈNH CAO
  // =========================================================================
  {
    id: 'br-10-1',
    band: 10,
    genreVi: 'Ngôn ngữ & Thành ngữ văn luận',
    titleZh: '古今汉语中的成语智慧：从“守株待兔”到“未雨绸缪”',
    titleVi: 'Trí tuệ thành ngữ trong tiếng Trung cổ kim: từ “ôm cây đợi thỏ” đến “lo trước khi mưa”',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '四字成语堪称汉语表达的“浓缩胶囊”，往往寥寥数语便能道尽世事规律与历史典故。在母语者的深度写作与高层演讲中，恰如其分地化用成语，不仅能让行文凝练铿锵，更能在瞬间拉近听众的文化共鸣。',
        vi: 'Thành ngữ bốn chữ xứng đáng là “viên nang cô đọng” của diễn đạt tiếng Trung, thường chỉ vài chữ ngắn ngủi đã nói trọn quy luật nhân sinh và điển cố lịch sử. Trong văn viết chuyên sâu và diễn thuyết cấp cao của người bản xứ, vận dụng thành ngữ đúng chỗ không chỉ giúp hành văn cô đọng, hùng hồn mà còn lập tức tạo cộng hưởng văn hóa với người nghe.',
      },
      {
        zh: '例如，警示决策者不可把偶然红利误作常态，一句“切忌守株待兔”便胜过长篇大论；而倡导企业在顺境中提前布局风险防线，“未雨绸缪、居安思危”八字即可勾勒出远见卓识。二者一破一立，构成极具张力的修辞对照。',
        vi: 'Chẳng hạn, để cảnh báo người ra quyết định không được nhầm lẫn vận may nhất thời thành quy luật thường trực, một câu “chớ ôm cây đợi thỏ” đã thắng cả bài luận dài; còn để cổ vũ doanh nghiệp chủ động dựng tuyến phòng thủ rủi ro ngay lúc thuận lợi, tám chữ “lo sửa nhà trước khi mưa, ở yên vẫn nghĩ tới nguy” đã phác họa trọn vẹn tầm nhìn xa trông rộng. Hai vế một phá một lập, tạo thành thế đối chiếu tu từ giàu sức căng.',
      },
      {
        zh: '然而，高级表达切忌生搬硬套或望文生义。诸如把“万人空巷”误解为街道冷清，或将“差强人意”误用作令人极度失望，皆是进阶者常踩的误区。唯有多读典籍、体会语境褒贬，方能真正驾驭成语的千钧之力。',
        vi: 'Tuy nhiên, diễn đạt cao cấp tối kỵ việc lắp ghép khiên cưỡng hoặc nhìn mặt chữ đoán bừa nghĩa. Chẳng hạn hiểu nhầm “vạn nhân không hạng” (cả phố đổ ra xem náo nhiệt) thành đường phố vắng tanh, hay dùng nhầm “sai cường nhân ý” (tạm chấp nhận được) thành gây thất vọng tột độ, đều là cái bẫy người học nâng cao hay vấp phải. Chỉ khi đọc nhiều điển tịch, cảm nhận sắc thái khen chê theo ngữ cảnh mới thực sự làm chủ được sức nặng ngàn cân của thành ngữ.',
      },
    ],
    keyTerms: [
      { hanzi: '恰如其分', pinyin: 'qià rú qí fèn', hanViet: 'kháp như kỳ phận', meaningVi: 'vừa vặn, đúng mực, đúng chỗ' },
      { hanzi: '未雨绸缪', pinyin: 'wèi yǔ chóu móu', hanViet: 'vị vũ trù mâu', meaningVi: 'chuẩn bị phòng xa trước khi có biến cố' },
      { hanzi: '居安思危', pinyin: 'jū ān sī wēi', hanViet: 'cư an tư nguy', meaningVi: 'ở lúc bình yên vẫn nghĩ tới hiểm nguy' },
      { hanzi: '望文生义', pinyin: 'wàng wén shēng yì', hanViet: 'vọng văn sinh nghĩa', meaningVi: 'nhìn mặt chữ đoán nghĩa bừa bãi' },
      { hanzi: '万人空巷', pinyin: 'wàn rén kōng xiàng', hanViet: 'vạn nhân không hạng', meaningVi: 'mọi người đổ hết ra đường xem (cực kỳ náo nhiệt)' },
      { hanzi: '差强人意', pinyin: 'chā qiáng rén yì', hanViet: 'sai cường nhân ý', meaningVi: 'tạm ổn, miễn cưỡng làm hài lòng người ta' },
    ],
    questions: [
      {
        id: 'br-10-1-q1',
        promptVi: 'Nghĩa đúng của thành ngữ “万人空巷” theo đoạn 3 là gì?',
        options: [
          'Mọi người từ trong ngõ đều đổ ra đường xem đông nghịt, cực kỳ náo nhiệt',
          'Đường phố hoang vắng không một bóng người vì dịch bệnh',
          'Một con ngõ có đúng mười nghìn hộ dân sinh sống',
          'Người dân đóng kín cửa không ra khỏi nhà',
        ],
        correctIndex: 0,
        explainVi: '万人空巷 thường bị đoán nhầm (望文生义) là vắng tanh, nhưng nghĩa thật là mọi người rời nhà đổ hết ra ngoài tạo cảnh tưng bừng.',
      },
      {
        id: 'br-10-1-q2',
        promptVi: 'Thành ngữ “差强人意” hay bị người học nâng cao dùng sai như thế nào?',
        options: [
          'Hiểu nhầm là “cực kỳ thất vọng”, trong khi nghĩa đúng là “tạm ổn, tạm chấp nhận được”',
          'Hiểu nhầm là “xuất sắc tuyệt đối không tì vết”',
          'Dùng để chỉ khoảng cách địa lý giữa hai thành phố',
          'Dùng để khen thời tiết mát mẻ',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 3 chỉ rõ: nhầm 差强人意 thành 令人极度失望 (thất vọng tột độ) là lỗi phổ biến — chữ 差 ở đây đọc chā nghĩa là “tạm, khá”.',
      },
      {
        id: 'br-10-1-q3',
        promptVi: 'Cách dùng cặp “守株待兔” và “未雨绸缪” trong đoạn 2 thể hiện thủ pháp gì?',
        options: [
          'Một vế bác bỏ sự thụ động chờ may rủi, một vế khẳng định tầm nhìn chủ động phòng xa',
          'Cả hai đều có nghĩa đồng nhất là nên nghỉ ngơi chờ thời',
          'Chỉ dùng trong truyện cổ tích cho trẻ em',
          'Dùng để mô tả thời tiết mưa nắng thất thường',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 nhận xét “二者一破一立” — một phá (chống thụ động), một lập (chủ động phòng xa).',
      },
    ],
  },
  {
    id: 'br-10-2',
    band: 10,
    genreVi: 'Quản trị & Đàm phán liên văn hóa',
    titleZh: '全球化变局中的跨文化谈判策略',
    titleVi: 'Chiến lược đàm phán liên văn hóa trong cục diện toàn cầu hóa biến động',
    estimatedMinutes: 6,
    paragraphs: [
      {
        zh: '在跨国商业合作中，决定一场谈判成败的，往往不只是报价单上的数字，更是双方对“沟通语境”的理解深度。西方商业文化普遍倾向低语境表达，偏好开门见山、条款明晰；而东亚商务礼仪则重视高语境默契，讲究留有余地与顾全大局。',
        vi: 'Trong hợp tác thương mại xuyên quốc gia, thứ quyết định thành bại của một cuộc đàm phán thường không chỉ là con số trên bảng báo giá, mà còn là độ sâu hiểu biết của hai bên về “ngữ cảnh giao tiếp”. Văn hóa kinh doanh phương Tây nhìn chung thiên về diễn đạt ngữ cảnh thấp, thích đi thẳng vào vấn đề và điều khoản rõ ràng; còn lễ nghi thương vụ Đông Á coi trọng sự ăn ý ngữ cảnh cao, chú trọng chừa đường lui và giữ thể diện đại cục.',
      },
      {
        zh: '当一方把委婉的“我们再研究一下”误读为积极信号，或将直率的反对意见视为缺乏尊重时，原本互利共赢的合作方案就可能因误判而搁浅。因此，成熟的谈判者不仅精通双语词汇，更善于解码言外之意与非语言线索。',
        vi: 'Khi một bên đọc nhầm câu nói uyển chuyển “để chúng tôi nghiên cứu thêm” thành tín hiệu tích cực, hoặc coi lời phản biện thẳng thắn là thiếu tôn trọng, phương án hợp tác vốn đôi bên cùng có lợi có thể bị mắc cạn chỉ vì phán đoán sai. Do đó, nhà đàm phán chín chắn không chỉ tinh thông từ vựng song ngữ mà còn giỏi giải mã hàm ý ngoài lời và tín hiệu phi ngôn ngữ.',
      },
      {
        zh: '面对多变的国际经贸格局，真正高效的跨文化谈判应当超越非黑即白的博弈思维，秉持“求同存异、底线清晰、路径灵活”的原则：在核心利益上寸步不让，在合作方式上善用创造性折中，从而把分歧转化为长期互信的基石。',
        vi: 'Trước cục diện kinh tế thương mại quốc tế nhiều biến động, đàm phán liên văn hóa thực sự hiệu quả cần vượt qua tư duy trò chơi trắng–đen, kiên trì nguyên tắc “tìm điểm chung gác bất đồng, ranh giới cốt lõi rõ ràng, lộ trình linh hoạt”: kiên định ở lợi ích cốt lõi, khéo léo thỏa hiệp sáng tạo ở phương thức hợp tác, qua đó biến bất đồng thành nền tảng của lòng tin lâu dài.',
      },
    ],
    keyTerms: [
      { hanzi: '高语境', pinyin: 'gāo yǔ jìng', hanViet: 'cao ngữ cảnh', meaningVi: 'văn hóa ngữ cảnh cao (giàu hàm ý, ẩn ý)' },
      { hanzi: '留有余地', pinyin: 'liú yǒu yú dì', hanViet: 'lưu hữu dư địa', meaningVi: 'chừa đường lui, để khoảng trống linh hoạt' },
      { hanzi: '搁浅', pinyin: 'gē qiǎn', hanViet: 'các thiển', meaningVi: 'mắc cạn, bị đình trệ giữa chừng' },
      { hanzi: '言外之意', pinyin: 'yán wài zhī yì', hanViet: 'ngôn ngoại chi ý', meaningVi: 'hàm ý ngoài lời nói' },
      { hanzi: '求同存异', pinyin: 'qiú tóng cún yì', hanViet: 'cầu đồng tồn dị', meaningVi: 'tìm điểm tương đồng, giữ lại khác biệt' },
      { hanzi: '博弈', pinyin: 'bó yì', hanViet: 'bác dịch', meaningVi: 'trò chơi chiến lược / đấu trí (game theory)' },
    ],
    questions: [
      {
        id: 'br-10-2-q1',
        promptVi: 'Sự khác biệt giữa văn hóa đàm phán “ngữ cảnh thấp” và “ngữ cảnh cao” ở đoạn 1 là gì?',
        options: [
          'Ngữ cảnh thấp thích thẳng thắn, điều khoản minh bạch; ngữ cảnh cao coi trọng hàm ý, chừa đường lui và giữ đại cục',
          'Ngữ cảnh thấp không bao giờ ký hợp đồng bằng văn bản',
          'Ngữ cảnh cao chỉ đàm phán qua email, không gặp mặt',
          'Hai bên hoàn toàn không khác nhau về cách diễn đạt',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 1 đối lập rõ 低语境 (开门见山、条款明晰) với 高语境 (默契、留有余地、顾全大局).',
      },
      {
        id: 'br-10-2-q2',
        promptVi: 'Vì sao ví dụ câu “我们再研究一下” trong đoạn 2 dễ gây mắc cạn đàm phán?',
        options: [
          'Vì đối tác có thể hiểu nhầm lời từ chối uyển chuyển thành tín hiệu đồng ý tích cực',
          'Vì cụm từ này quá khó dịch sang tiếng Anh',
          'Vì nó thể hiện sự đồng ý ký ngay lập tức',
          'Vì luật thương mại cấm dùng cụm từ này',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 2 chỉ ra: hiểu nhầm câu uyển chuyển thành tín hiệu tích cực (误读为积极信号) gây phán đoán sai.',
      },
      {
        id: 'br-10-2-q3',
        promptVi: 'Nguyên tắc đàm phán cốt lõi được đề xuất ở đoạn 3 là gì?',
        options: [
          'Rõ ranh giới lợi ích cốt lõi nhưng linh hoạt thỏa hiệp sáng tạo về phương thức hợp tác',
          'Nhượng bộ toàn bộ lợi ích cốt lõi để ký nhanh hợp đồng',
          'Giữ tư duy thắng–thua tuyệt đối trắng đen trong mọi điều khoản',
          'Tránh mọi cuộc hợp tác xuyên biên giới',
        ],
        correctIndex: 0,
        explainVi: 'Đoạn 3 nêu rõ: “求同存异、底线清晰、路径灵活” — cứng rắn ở lợi ích lõi, linh hoạt sáng tạo ở cách làm.',
      },
    ],
  },
];

export function getBandReadingsByBand(band?: number): BandReadingPassage[] {
  if (!band) return [...ZH_BAND_READINGS];
  return ZH_BAND_READINGS.filter((r) => r.band === band);
}

export function getCompletedBandReadingIds(): string[] {
  try {
    const raw = safeScopedGetItem(BAND_READINGS_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markBandReadingCompleted(id: string): string[] {
  const cur = new Set(getCompletedBandReadingIds());
  cur.add(id);
  const arr = Array.from(cur);
  safeScopedSetItem(BAND_READINGS_DONE_KEY, JSON.stringify(arr), 'bandReadings:done');
  return arr;
}
