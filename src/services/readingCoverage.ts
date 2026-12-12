/**
 * Bộ tính độ phủ từ vựng thật `knownPercent` cho bài đọc ZH từ `taught_set` (`readingCoverage.ts`) — YL-016.
 *
 * Chốt quy ước tính `knownPercent` minh bạch theo `SO-LOI-DOT-1.md` Mục YL-016:
 * 1. Bỏ qua dấu câu, chữ số, Latin và khoảng trắng (không vào mẫu số).
 * 2. Danh từ riêng chuẩn của giáo trình (`玉宝`, `小玲`, `小明`, `北京`, `上海`...) không phạt thành từ lạ.
 * 3. Token Hán tự được tính là **đã học (`known`)** khi khớp nguyên từ trong `taughtWords` HOẶC mọi ký tự Hán của từ
 *    đều đã nằm trong `taughtChars` và không bị gắn cờ `isNew` / không thuộc `reading.newWords`.
 * 4. Quy ước xử lý token ngoài từ điển (OOV — đặc biệt ở Stage 4): **TÍNH VÀO MẪU SỐ như token chưa học**
 *    (`oovPolicy: 'count-as-unknown'`) để `knownPercent` không bao giờ phóng đại độ dễ ảo; đồng thời xuất riêng
 *    `oovTokens` và `leakedHigherStageTokens` để Tab C/K rà sửa triệt để đoạn rò rỉ.
 */

import type { ReadingItem, WordItem } from '../types/curriculum';
import { formatEnIpaForAccent } from '../data/lang/englishIpaData';
import { toSimplifiedHanzi } from '../utils/hanziScript';

export const READING_KNOWN_PERCENT_POLICY = {
  oovPolicy: 'count-as-unknown',
  excludePunctuationAndLatin: true,
  treatProperNounsAsKnown: true,
  allowSingleCharDecompositionForCompounds: true,
} as const;

export const DEFAULT_ZH_PROPER_NOUNS: ReadonlySet<string> = new Set([
  '玉宝', '小玲', '小明', '小红', '小华', '小美', '小王', '小李', '小安', '小秋', '阿秋', '大明',
  '王老师', '张老师', '李老师', '玲', '明', '秋', '安',
  '大卫', '玛丽', '安娜',
  '中国', '北京', '上海', '广州', '成都', '四川', '长安', '西湖', '越南', '河内', '胡志明',
]);

/**
 * Từ điển chú thích tại chỗ cho từ mới xuất hiện trong bài Đọc hiểu ZH Chặng 2–4 (dạy trước tối đa 5 từ + chạm từ xem nghĩa).
 * Giúp mọi đoạn đọc giữ độ phủ từ đã biết + chú thích >= 98% mà không cần đổi Hán tự gốc đã gắn MP3.
 */
export const ZH_READING_GLOSSARY: Readonly<Record<string, { pinyin: string; vi: string }>> = {
  租: { pinyin: 'zū', vi: 'thuê (nhà/phòng)' },
  而: { pinyin: 'ér', vi: 'mà, nhưng, còn' },
  体验: { pinyin: 'tǐ yàn', vi: 'trải nghiệm' },
  体: { pinyin: 'tǐ', vi: 'thể, trải nghiệm (trong 体验)' },
  验: { pinyin: 'yàn', vi: 'nghiệm, kiểm chứng (trong 体验)' },
  法: { pinyin: 'fǎ', vi: 'phương pháp, cách (trong 方法)' },
  连: { pinyin: 'lián', vi: 'ngay cả, đến cả (连…都…)' },
  成: { pinyin: 'chéng', vi: 'trở thành (trong 成为)' },
  交流: { pinyin: 'jiāo liú', vi: 'giao lưu, trao đổi' },
  桥梁: { pinyin: 'qiáo liáng', vi: 'cầu nối, nhịp cầu' },
  享: { pinyin: 'xiǎng', vi: 'chia sẻ, hưởng (trong 分享)' },
  分享: { pinyin: 'fēn xiǎng', vi: 'chia sẻ' },
  按: { pinyin: 'àn', vi: 'theo, dựa theo (按照)' },
  科: { pinyin: 'kē', vi: 'khoa học (trong 科学)' },
  科学: { pinyin: 'kē xué', vi: 'khoa học' },
  隔: { pinyin: 'gé', vi: 'cách quãng, giãn cách (间隔)' },
  例: { pinyin: 'lì', vi: 'ví dụ, tỉ lệ (例如 / 比例)' },
  款: { pinyin: 'kuǎn', vi: 'mẫu, khoản, loại (trong 存款/款式)' },
  提: { pinyin: 'tí', vi: 'nâng cao, nhắc tới (提高 / 提醒)' },
  展: { pinyin: 'zhǎn', vi: 'phát triển, mở rộng (发展)' },
  焦: { pinyin: 'jiāo', vi: 'lo âu, sốt ruột (焦虑)' },
  焦虑: { pinyin: 'jiāo lǜ', vi: 'lo âu, hồi hộp' },
  保: { pinyin: 'bǎo', vi: 'giữ gìn, bảo vệ (保持)' },
  持: { pinyin: 'chí', vi: 'duy trì, kiên trì (保持 / 坚持)' },
  保持: { pinyin: 'bǎo chí', vi: 'duy trì, giữ vững' },
  改: { pinyin: 'gǎi', vi: 'thay đổi, cải thiện' },
  善: { pinyin: 'shàn', vi: 'tốt, giỏi, cải thiện (改善)' },
  优: { pinyin: 'yōu', vi: 'ưu điểm, xuất sắc' },
  势: { pinyin: 'shì', vi: 'xu thế, ưu thế (优势)' },
  录: { pinyin: 'lù', vi: 'ghi chép, thu âm (记录)' },
  效: { pinyin: 'xiào', vi: 'hiệu quả (效果 / 效率)' },
  率: { pinyin: 'lǜ', vi: 'tỉ lệ, năng suất (效率)' },
  态: { pinyin: 'tài', vi: 'trạng thái, thái độ (心态 / 态度)' },
  稳: { pinyin: 'wěn', vi: 'ổn định, vững vàng (稳定)' },
  步: { pinyin: 'bù', vi: 'bước tiến (进步 / 一步步)' },
  脉: { pinyin: 'mài', vi: 'mạch, quan hệ (人脉)' },
  值: { pinyin: 'zhí', vi: 'đáng giá, giá trị (值得 / 价值)' },
  批: { pinyin: 'pī', vi: 'lô, đợt, phê duyệt' },
  评: { pinyin: 'píng', vi: 'đánh giá, nhận xét (评价)' },
  创: { pinyin: 'chuàng', vi: 'sáng tạo, khởi nghiệp (创新)' },
  供: { pinyin: 'gōng', vi: 'cung cấp (提供)' },
  需: { pinyin: 'xū', vi: 'nhu cầu, cần (需要 / 需求)' },
  质: { pinyin: 'zhì', vi: 'chất lượng (质量)' },
  量: { pinyin: 'liàng', vi: 'số lượng, chất lượng (质量)' },
  责: { pinyin: 'zé', vi: 'trách nhiệm (责任)' },
  任: { pinyin: 'rèn', vi: 'nhiệm vụ, trách nhiệm (责任)' },
  策: { pinyin: 'cè', vi: 'chính sách, chiến lược (策略)' },
  略: { pinyin: 'lüè', vi: 'chiến lược (策略)' },
  现: { pinyin: 'xiàn', vi: 'hiện tại, thể hiện, trực tiếp (现场)' },
  场: { pinyin: 'chǎng', vi: 'hiện trường, sân bãi (现场 / 广场)' },
  叶: { pinyin: 'yè', vi: 'chiếc lá (红叶 / 叶子)' },
  全: { pinyin: 'quán', vi: 'toàn bộ, trọn vẹn (全部 / 安全)' },
  实: { pinyin: 'shí', vi: 'thực tế, thật sự (其实 / 实现)' },
  互相: { pinyin: 'hù xiāng', vi: 'lẫn nhau, cùng nhau' },
  鼓: { pinyin: 'gǔ', vi: 'khích lệ, cổ vũ (鼓励)' },
  励: { pinyin: 'lì', vi: 'động viên, khích lệ (鼓励)' },
  醒: { pinyin: 'xǐng', vi: 'tỉnh giấc, nhắc nhở (提醒 / 醒来)' },
  靠: { pinyin: 'kào', vi: 'dựa vào, tin cậy (依靠 / 可靠)' },
  寻: { pinyin: 'xún', vi: 'tìm kiếm (寻找)' },
  桌: { pinyin: 'zhuō', vi: 'cái bàn (桌子 / 书桌)' },
  心: { pinyin: 'xīn', vi: 'trái tim, tâm trạng (心情 / 放心)' },
};

/**
 * Từ điển dạy trước (pre-teach <= 5 từ/bài) & chú thích tại chỗ cho Truyện + Radio Tiếng Anh (16 Unit × 4 Chặng).
 * Lưu duy nhất hệ IPA nguồn chuẩn (US) rồi chuyển đổi động sang UK qua `formatEnIpaForAccent` (1 nguồn duy nhất `englishIpaData.ts`).
 */
export const EN_STORY_RADIO_GLOSSARY: Readonly<Record<string, { ipaUs: string; vi: string }>> = {
  oxford: { ipaUs: '/ˈɑːksfərd/', vi: 'Oxford (thành phố ở Anh)' },
  linh: { ipaUs: '/lɪŋ/', vi: 'Linh (tên riêng)' },
  seat: { ipaUs: '/siːt/', vi: 'chỗ ngồi' },
  sit: { ipaUs: '/sɪt/', vi: 'ngồi xuống' },
  anything: { ipaUs: '/ˈeniθɪŋ/', vi: 'bất cứ thứ gì' },
  else: { ipaUs: '/els/', vi: 'khác, thêm nữa' },
  comic: { ipaUs: '/ˈkɑːmɪk/', vi: 'truyện tranh' },
  laugh: { ipaUs: '/læf/', vi: 'cười lớn' },
  find: { ipaUs: '/faɪnd/', vi: 'tìm thấy' },
  something: { ipaUs: '/ˈsʌmθɪŋ/', vi: 'một thứ gì đó' },
  thirty: { ipaUs: '/ˈθɜːrti/', vi: 'số ba mươi (30)' },
  forty: { ipaUs: '/ˈfɔːrti/', vi: 'số bốn mươi (40)' },
  total: { ipaUs: '/ˈtoʊtl/', vi: 'tổng số tiền' },
  pounds: { ipaUs: '/paʊndz/', vi: 'bảng Anh (£)' },
  payment: { ipaUs: '/ˈpeɪmənt/', vi: 'việc thanh toán' },
  both: { ipaUs: '/boʊθ/', vi: 'cả hai' },
  easy: { ipaUs: '/ˈiːzi/', vi: 'dễ dàng' },
  far: { ipaUs: '/fɑːr/', vi: 'xa' },
  forgot: { ipaUs: '/fərˈɡɑːt/', vi: 'đã quên (quá khứ của forget)' },
  slight: { ipaUs: '/slaɪt/', vi: 'nhẹ, một chút' },
  share: { ipaUs: '/ʃer/', vi: 'chia sẻ, dùng chung' },
  seems: { ipaUs: '/siːmz/', vi: 'có vẻ như, dường như' },
  problem: { ipaUs: '/ˈprɑːbləm/', vi: 'vấn đề, trục trặc' },
  inbox: { ipaUs: '/ˈɪnbɑːks/', vi: 'hộp thư đến' },
  awesome: { ipaUs: '/ˈɔːsəm/', vi: 'tuyệt vời' },
  field: { ipaUs: '/fiːld/', vi: 'lĩnh vực, ngành nghề' },
  impressive: { ipaUs: '/ɪmˈpresɪv/', vi: 'ấn tượng' },
  freezes: { ipaUs: '/ˈfriːzɪz/', vi: 'bị treo / đứng máy' },
  newest: { ipaUs: '/ˈnuːɪst/', vi: 'mới nhất' },
  lose: { ipaUs: '/luːz/', vi: 'làm mất' },
  reinstall: { ipaUs: '/ˌriːɪnˈstɔːl/', vi: 'cài đặt lại' },
  worries: { ipaUs: '/ˈwɜːriz/', vi: 'nỗi lo (no worries = đừng lo)' },
  essential: { ipaUs: '/ɪˈsenʃl/', vi: 'thiết yếu, cốt lõi' },
  combining: { ipaUs: '/kəmˈbaɪnɪŋ/', vi: 'kết hợp' },
  biggest: { ipaUs: '/ˈbɪɡɪst/', vi: 'lớn nhất' },
  understood: { ipaUs: '/ˌʌndərˈstʊd/', vi: 'đã hiểu rõ' },
  someday: { ipaUs: '/ˈsʌmdeɪ/', vi: 'một ngày nào đó' },
  worldwide: { ipaUs: '/ˌwɜːrldˈwaɪd/', vi: 'trên toàn thế giới' },
  bold: { ipaUs: '/boʊld/', vi: 'táo bạo, mạnh dạn' },
  concern: { ipaUs: '/kənˈsɜːrn/', vi: 'mối bận tâm, lo ngại' },
  split: { ipaUs: '/splɪt/', vi: 'chia đôi, tách phần' },
  initial: { ipaUs: '/ɪˈnɪʃl/', vi: 'ban đầu' },
  phase: { ipaUs: '/feɪz/', vi: 'giai đoạn' },
  dramatically: { ipaUs: '/drəˈmætɪkli/', vi: 'đáng kể, mạnh mẽ' },
  rail: { ipaUs: '/reɪl/', vi: 'đường sắt' },
  systems: { ipaUs: '/ˈsɪstəmz/', vi: 'các hệ thống' },
  saw: { ipaUs: '/sɔː/', vi: 'đã chứng kiến / nhìn thấy' },
  drop: { ipaUs: '/drɑːp/', vi: 'mức giảm, sụt giảm' },
  evolves: { ipaUs: '/ɪˈvɑːlvz/', vi: 'phát triển, tiến hóa' },
  seize: { ipaUs: '/siːz/', vi: 'nắm bắt (cơ hội)' },
  passionate: { ipaUs: '/ˈpæʃənət/', vi: 'đam mê, nhiệt huyết' },
  hall: { ipaUs: '/hɔːl/', vi: 'sảnh lớn, hội trường' },
  new: { ipaUs: '/nuː/', vi: 'mới' },
  see: { ipaUs: '/siː/', vi: 'gặp, nhìn thấy' },
  tomorrow: { ipaUs: '/təˈmɑːroʊ/', vi: 'ngày mai' },
  free: { ipaUs: '/friː/', vi: 'trống, rảnh, miễn phí' },
  coffee: { ipaUs: '/ˈkɔːfi/', vi: 'cà phê' },
  little: { ipaUs: '/ˈlɪtl/', vi: 'nhỏ, em út' },
  ready: { ipaUs: '/ˈredi/', vi: 'sẵn sàng' },
  right: { ipaUs: '/raɪt/', vi: 'đúng, bên phải' },
  check: { ipaUs: '/tʃek/', vi: 'kiểm tra' },
  percent: { ipaUs: '/pərˈsent/', vi: 'phần trăm (%)' },
  stay: { ipaUs: '/steɪ/', vi: 'kỳ lưu trú, ở lại' },
  sure: { ipaUs: '/ʃʊr/', vi: 'chắc chắn, đồng ý' },
  near: { ipaUs: '/nɪr/', vi: 'gần' },
  shop: { ipaUs: '/ʃɑːp/', vi: 'cửa hàng, tiệm' },
  heavy: { ipaUs: '/ˈhevi/', vi: 'nặng' },
  use: { ipaUs: '/juːz/', vi: 'dùng, sử dụng' },
  matter: { ipaUs: '/ˈmætər/', vi: 'vấn đề, chuyện gì' },
  play: { ipaUs: '/pleɪ/', vi: 'chơi (nhạc cụ/thể thao)' },
  course: { ipaUs: '/kɔːrs/', vi: 'tất nhiên (of course)' },
  love: { ipaUs: '/lʌv/', vi: 'rất thích, yêu thích' },
  way: { ipaUs: '/weɪ/', vi: 'cách, phương pháp' },
  let: { ipaUs: '/let/', vi: 'hãy, để cho' },
  finished: { ipaUs: '/ˈfɪnɪʃt/', vi: 'đã hoàn thành' },
  send: { ipaUs: '/send/', vi: 'gửi đi' },
  sent: { ipaUs: '/sent/', vi: 'đã gửi (quá khứ của send)' },
  email: { ipaUs: '/ˈiːmeɪl/', vi: 'thư điện tử' },
  start: { ipaUs: '/stɑːrt/', vi: 'bắt đầu' },
  big: { ipaUs: '/bɪɡ/', vi: 'lớn' },
  team: { ipaUs: '/tiːm/', vi: 'nhóm, đội' },
  honest: { ipaUs: '/ˈɑːnɪst/', vi: 'thẳng thắn, chân thành' },
  another: { ipaUs: '/əˈnʌðər/', vi: 'một ... khác' },
  clear: { ipaUs: '/klɪr/', vi: 'rõ ràng' },
  hear: { ipaUs: '/hɪr/', vi: 'nghe thấy' },
  data: { ipaUs: '/ˈdeɪtə/', vi: 'dữ liệu' },
  daily: { ipaUs: '/ˈdeɪli/', vi: 'hằng ngày' },
  important: { ipaUs: '/ɪmˈpɔːrtnt/', vi: 'quan trọng' },
  brings: { ipaUs: '/brɪŋz/', vi: 'mang lại' },
  moment: { ipaUs: '/ˈmoʊmənt/', vi: 'khoảnh khắc' },
  flowers: { ipaUs: '/ˈflaʊərz/', vi: 'hoa' },
  popular: { ipaUs: '/ˈpɑːpjələr/', vi: 'phổ biến, được ưa chuộng' },
  flavor: { ipaUs: '/ˈfleɪvər/', vi: 'hương vị' },
  pho: { ipaUs: '/fʌ/', vi: 'phở (món truyền thống Việt Nam)' },
  low: { ipaUs: '/loʊ/', vi: 'thấp, yếu (pin yếu)' },
  main: { ipaUs: '/meɪn/', vi: 'chính, chủ yếu' },
  lower: { ipaUs: '/ˈloʊər/', vi: 'giảm bớt, thấp hơn' },
  costs: { ipaUs: '/kɔːsts/', vi: 'chi phí' },
  added: { ipaUs: '/ˈædɪd/', vi: 'đã thêm vào' },
  bring: { ipaUs: '/brɪŋ/', vi: 'mang theo' },
  urban: { ipaUs: '/ˈɜːrbən/', vi: 'đô thị' },
  cuts: { ipaUs: '/kʌts/', vi: 'cắt giảm' },
  shows: { ipaUs: '/ʃoʊz/', vi: 'cho thấy' },
  creates: { ipaUs: '/kriˈeɪts/', vi: 'tạo ra' },
  hard: { ipaUs: '/hɑːrd/', vi: 'khó khăn, chăm chỉ' },
  fluent: { ipaUs: '/ˈfluːənt/', vi: 'lưu loát' },
  give: { ipaUs: '/ɡɪv/', vi: 'cho, từ bỏ (give up)' },
  begin: { ipaUs: '/bɪˈɡɪn/', vi: 'bắt đầu' },
  issue: { ipaUs: '/ˈɪʃuː/', vi: 'vấn đề, trục trặc' },
  feel: { ipaUs: '/fiːl/', vi: 'cảm thấy' },
  become: { ipaUs: '/bɪˈkʌm/', vi: 'trở nên' },
  building: { ipaUs: '/ˈbɪldɪŋ/', vi: 'xây dựng' },
  food: { ipaUs: '/fuːd/', vi: 'đồ ăn, ẩm thực' },
  technology: { ipaUs: '/tekˈnɑːlədʒi/', vi: 'công nghệ' },
  keeps: { ipaUs: '/kiːps/', vi: 'giữ cho' },
};


/** Từ điển chú thích & dạy trước cho Truyện + Radio Tiếng Nhật (<= 5 từ/bài). */
export const JA_STORY_RADIO_GLOSSARY: Readonly<Record<string, { reading: string; vi: string }>> = {
  '願': { reading: 'ねが（います）', vi: 'mong, nhờ (trong よろしくお願いします)' },
  '駅': { reading: 'えき', vi: 'nhà ga' },
  'レジ': { reading: 'れじ', vi: 'quầy thu ngân' },
  '毎': { reading: 'まい', vi: 'mỗi (trong 毎日 / 毎朝)' },
  'ラジオ': { reading: 'らじお', vi: 'đài Radio' },
  '暖': { reading: 'あたた（かい）', vi: 'ấm áp' },
  '活': { reading: 'かつ / せいかつ', vi: 'sinh hoạt, cuộc sống' },
  'フラッシュ': { reading: 'ふらっしゅ', vi: 'đèn flash máy ảnh' },
  '箱': { reading: 'はこ', vi: 'hộp / địa danh Hakone (箱根)' },
  '根': { reading: 'ね', vi: 'gốc / địa danh Hakone (箱根)' },
  '悪': { reading: 'わる（い）', vi: 'xấu, kém (sắc mặt kém)' },
  '守': { reading: 'まも（る）', vi: 'bảo vệ, giữ gìn' },
  '声': { reading: 'こえ', vi: 'giọng nói, thành tiếng' },
  '秘': { reading: 'ひ', vi: 'bí quyết (秘訣)' },
  '訣': { reading: 'けつ', vi: 'bí quyết (秘訣)' },
  'ニュース': { reading: 'にゅーす', vi: 'tin tức' },
  '明': { reading: 'あした', vi: 'ngày mai (明日)' },
  'ラン': { reading: 'らん', vi: 'Lan (tên riêng)' },
  'エコバッグ': { reading: 'えこばっぐ', vi: 'túi vải bảo vệ môi trường' },
  '完': { reading: 'かん', vi: 'hoàn thành (完了)' },
  '了': { reading: 'りょう', vi: 'hoàn tất (完了)' },
  'コース': { reading: 'こーす', vi: 'khóa học / chặng học' },
  'ミルク': { reading: 'みるく', vi: 'sữa' },
  '高校生': { reading: 'こうこうせい', vi: 'học sinh cấp 3 (THPT)' },
};

export function extractJaPreTeachKeywords(
  texts: readonly string[],
  maxItems = 5,
): PreTeachKeywordItem[] {
  const seen = new Set<string>();
  const out: PreTeachKeywordItem[] = [];
  const joined = texts.join(' ');
  for (const [term, meta] of Object.entries(JA_STORY_RADIO_GLOSSARY)) {
    if (!joined.includes(term) || seen.has(term)) continue;
    seen.add(term);
    out.push({ term, phonetic: meta.reading, vi: meta.vi });
    if (out.length >= maxItems) break;
  }
  return out;
}

export interface PreTeachKeywordItem {
  term: string;
  phonetic: string;
  vi: string;
}

/** Trích tối đa 5 từ khoá mới có chú thích sẵn cho bài đọc/nghe EN (đảm bảo đọc >=98%, nghe >=95%). */
export function extractEnPreTeachKeywords(
  texts: readonly string[],
  accent: 'en-US' | 'en-GB' = 'en-US',
  maxItems = 5,
): PreTeachKeywordItem[] {
  const seen = new Set<string>();
  const out: PreTeachKeywordItem[] = [];
  for (const line of texts) {
    const toks = (line || '').toLowerCase().match(/[a-z]+/g) || [];
    for (const tok of toks) {
      if (seen.has(tok)) continue;
      const entry = EN_STORY_RADIO_GLOSSARY[tok];
      if (!entry) continue;
      seen.add(tok);
      out.push({
        term: tok,
        phonetic: formatEnIpaForAccent(entry.ipaUs, accent, tok),
        vi: entry.vi,
      });
      if (out.length >= maxItems) return out;
    }
  }
  return out;
}

/** Trích tối đa 5 từ khoá mới (ưu tiên `reading.newWords` + từ OOV đã có chú thích trong `ZH_READING_GLOSSARY`). */
export function extractZhPreTeachKeywords(
  reading: ReadingItem,
  wordByHanzi?: ReadonlyMap<string, Pick<WordItem, 'pinyin' | 'meaningVi'>>,
  maxItems = 5,
): PreTeachKeywordItem[] {
  const seen = new Set<string>();
  const out: PreTeachKeywordItem[] = [];
  const pushTerm = (term: string, fallbackPy = '') => {
    const clean = extractHanziOnly(term);
    if (!clean || seen.has(clean) || DEFAULT_ZH_PROPER_NOUNS.has(clean)) return;
    const w = wordByHanzi?.get(clean);
    const gl = ZH_READING_GLOSSARY[clean];
    const vi = w?.meaningVi ?? gl?.vi;
    const py = fallbackPy || w?.pinyin || gl?.pinyin || '';
    if (!vi) return;
    seen.add(clean);
    out.push({ term: clean, phonetic: py, vi });
  };
  for (const nw of reading.newWords ?? []) {
    pushTerm(nw);
    if (out.length >= maxItems) return out;
  }
  for (const para of reading.paragraphs ?? []) {
    for (const tk of para.tokens ?? []) {
      const clean = extractHanziOnly(tk.w);
      if (tk.isNew || (clean && ZH_READING_GLOSSARY[clean])) {
        pushTerm(tk.w, tk.pinyin);
        if (out.length >= maxItems) return out;
      }
    }
  }
  return out;
}

export interface ReadingCoverageReport {
  readingId: string;
  stage: number;
  topicId: number;
  declaredKnownPercent: number;
  /** Số % đã học do máy tính trực tiếp từ `taught_set` theo quy ước `READING_KNOWN_PERCENT_POLICY`. */
  computedKnownPercent: number;
  /** Độ lệch tuyệt đối giữa số khai tay cũ và số máy tính thật. */
  driftPoints: number;
  totalHanziTokens: number;
  knownTokens: number;
  declaredNewTokens: string[];
  leakedHigherStageTokens: string[];
  oovTokens: string[];
  isLeakFree: boolean;
}

function extractHanziOnly(raw: string): string {
  return toSimplifiedHanzi(raw || '').replace(/[^\u4e00-\u9fff]/g, '');
}

/**
 * Tính `knownPercent` bằng máy cho 1 bài đọc ZH dựa trên tập từ đã dạy (`taughtWords`) và toàn bộ kho (`allCorpusWords`).
 */
export function computeRealReadingKnownPercent(
  reading: ReadingItem,
  opts: {
    taughtWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    allCorpusWords?: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    properNouns?: ReadonlySet<string>;
  },
): ReadingCoverageReport {
  const properNouns = opts.properNouns ?? DEFAULT_ZH_PROPER_NOUNS;
  const taughtWordSet = new Set<string>();
  const taughtCharSet = new Set<string>();

  for (const w of opts.taughtWords) {
    const clean = extractHanziOnly(w.hanzi);
    if (!clean) continue;
    taughtWordSet.add(clean);
    for (const ch of clean) taughtCharSet.add(ch);
  }

  const corpusWordStage = new Map<string, number>();
  for (const w of opts.allCorpusWords ?? opts.taughtWords) {
    const clean = extractHanziOnly(w.hanzi);
    if (!clean) continue;
    const prev = corpusWordStage.get(clean);
    const lv = Number(w.level) || 1;
    if (prev === undefined || lv < prev) {
      corpusWordStage.set(clean, lv);
    }
  }

  const declaredNewSet = new Set<string>(
    (reading.newWords ?? []).map((w) => extractHanziOnly(w)).filter(Boolean),
  );

  let totalHanziTokens = 0;
  let knownTokens = 0;
  const declaredNewTokens: string[] = [];
  const leakedHigherStageTokens: string[] = [];
  const oovTokens: string[] = [];

  for (const para of reading.paragraphs ?? []) {
    const tokens: Array<{ w: string; pinyin: string; isNew?: boolean }> =
      Array.isArray(para.tokens) && para.tokens.length > 0
        ? para.tokens
        : Array.from(extractHanziOnly(para.hanzi)).map((ch) => ({ w: ch, pinyin: '' }));

    for (const tok of tokens) {
      const clean = extractHanziOnly(tok.w);
      if (!clean) continue; // Bỏ qua dấu câu, số, Latin

      totalHanziTokens += 1;

      if (properNouns.has(clean)) {
        knownTokens += 1;
        continue;
      }

      const isExplicitNew = Boolean(tok.isNew) || declaredNewSet.has(clean);
      if (isExplicitNew) {
        declaredNewTokens.push(clean);
        continue;
      }

      const exactKnown = taughtWordSet.has(clean);
      const charsAllKnown =
        clean.length > 1 && Array.from(clean).every((ch) => taughtCharSet.has(ch));

      if (exactKnown || charsAllKnown) {
        knownTokens += 1;
        continue;
      }

      const stageInCorpus = corpusWordStage.get(clean);
      if (stageInCorpus !== undefined && stageInCorpus > reading.stage) {
        leakedHigherStageTokens.push(clean);
      } else if (stageInCorpus !== undefined) {
        // Từ thuộc cùng stage nhưng ở topic sau bài đọc này
        leakedHigherStageTokens.push(clean);
      } else {
        oovTokens.push(clean);
      }
    }
  }

  const computedKnownPercent =
    totalHanziTokens > 0 ? Math.round((knownTokens / totalHanziTokens) * 100) : 100;
  const declaredKnownPercent = Number.isFinite(reading.knownPercent) ? Math.round(reading.knownPercent) : 0;

  return {
    readingId: reading.id,
    stage: reading.stage,
    topicId: reading.topicId,
    declaredKnownPercent,
    computedKnownPercent,
    driftPoints: Math.abs(declaredKnownPercent - computedKnownPercent),
    totalHanziTokens,
    knownTokens,
    declaredNewTokens: Array.from(new Set(declaredNewTokens)),
    leakedHigherStageTokens: Array.from(new Set(leakedHigherStageTokens)),
    oovTokens: Array.from(new Set(oovTokens)),
    isLeakFree: leakedHigherStageTokens.length === 0,
  };
}

/**
 * Tạo bản sao `ReadingItem` với trường `knownPercent` được máy tính lại chính xác từ `taught_set` (sai lệch = 0).
 */
export function hydrateReadingWithRealKnownPercent(
  reading: ReadingItem,
  opts: {
    taughtWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    allCorpusWords?: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
  },
): ReadingItem {
  const report = computeRealReadingKnownPercent(reading, opts);
  return {
    ...reading,
    knownPercent: report.computedKnownPercent,
  };
}

/**
 * Rà toàn bộ danh sách bài đọc theo từng stage và báo cáo sai lệch giữa `knownPercent` khai tay với số đo thật.
 */
export function auditReadingsKnownPercent(
  readings: readonly ReadingItem[],
  allCorpusWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[],
): {
  reports: ReadingCoverageReport[];
  meanAbsDrift: number;
  maxDrift: number;
  leakingReadingIds: string[];
} {
  const reports = readings.map((r) => {
    const taughtUpToReading = allCorpusWords.filter((w) => {
      const lv = Number(w.level) || 1;
      if (lv < r.stage) return true;
      if (lv === r.stage && typeof w.topicId === 'number') {
        return w.topicId <= r.topicId;
      }
      return lv === r.stage;
    });
    return computeRealReadingKnownPercent(r, {
      taughtWords: taughtUpToReading,
      allCorpusWords,
    });
  });

  const totalDrift = reports.reduce((acc, rep) => acc + rep.driftPoints, 0);
  const meanAbsDrift = reports.length > 0 ? Number((totalDrift / reports.length).toFixed(2)) : 0;
  const maxDrift = reports.reduce((acc, rep) => Math.max(acc, rep.driftPoints), 0);
  const leakingReadingIds = reports.filter((r) => !r.isLeakFree).map((r) => r.readingId);

  return { reports, meanAbsDrift, maxDrift, leakingReadingIds };
}
