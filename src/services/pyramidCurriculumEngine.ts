/**
 * Động Cơ Kim Tự Tháp Toàn Cục & Theo Nhu Cầu (`pyramidCurriculumEngine.ts`):
 *
 * Giải quyết triệt để 3 bài toán cốt lõi trên kho đầy đủ 11.533 mục từ (`zh-dictionary.json`):
 * 1) **Tháp Cứng Toàn Cục (1 → 2 → 3 → 4+ chữ)**:
 *    - Chế độ `global`: học HẾT 100% 1.571 chữ đơn (Tầng 1) rồi mới mở 8.789 từ 2 chữ (Tầng 2) → 674 cụm 3 chữ (Tầng 3) → 499 cụm 4+ chữ (Tầng 4).
 *    - Chế độ `goal`: lọc theo đúng nhu cầu (`travel_crash`, `work_business`, `daily_life`, `taiwan_trad`, `study_abroad`, `kids`, `hsk_full`)
 *      nhưng **BẮT BUỘC bao đóng tiên quyết** — mọi chữ đơn gốc có trong kho 1.571 chữ để ghép thành từ 2/3/4+ chữ đều được kéo về Tầng 1.
 * 2) **Nối Cầu Bài Liên Tiếp (Bridge Chaining)**:
 *    - Trong Tầng 1: xây đồ thị đồng xuất hiện (các chữ đơn thường ghép chung thành từ ghép, vd `电↔话`, `车↔票`, `买↔卖`)
 *      để bài k+1 ưu tiên chữ liên quan trực tiếp đến bài k vừa học và chữ gốc sinh nhiều từ nhất (`rootProductivity`).
 *    - Trong Tầng 2/3/4+: **Phase A (0 chữ lạ — 100% ghép từ chữ đã học)** luôn xếp TRƯỚC Phase B (chữ phụ thuộc chưa có mục 1 chữ trong từ điển).
 *      Mỗi bài 5 từ kế tiếp ưu tiên từ tái sử dụng tối đa chữ của bài vừa học (`bridgeChars`).
 * 3) **Xử Lý Trình Độ (`level 1..5`, ví dụ "biết sơ sơ đi du lịch")**:
 *    - KHÔNG tự ý nhảy cóc bỏ sót chữ đơn nền tảng khi người học chưa xác nhận.
 *    - Tách riêng `assumedBasicCandidates` (các chữ siêu cơ bản theo trình độ) để người học làm bài kiểm tra nhanh 5 chữ
 *      hoặc xác nhận đã biết; chữ nào sai/chưa xác nhận vẫn nằm nguyên ở Tầng 1.
 */
import type { LearningGoalId } from './db';
import type { BandDictWord } from './tenBandCurriculumEngine';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';

export type PyramidScopeMode = 'goal' | 'global';
export type PyramidTier = 1 | 2 | 3 | 4;

export interface GoalPyramidProfile {
  id: LearningGoalId;
  labelVi: string;
  shortVi: string;
  descVi: string;
  targetCompoundBudget: number;
  maxHskBand: number;
  keywordsVi: readonly string[];
  seedChars: readonly string[];
  priorityTopicIds: readonly number[];
}

export const GOAL_PYRAMID_PROFILES: Record<LearningGoalId, GoalPyramidProfile> = {
  travel_crash: {
    id: 'travel_crash',
    labelVi: 'Du lịch cấp tốc',
    shortVi: 'Du lịch',
    descVi: 'Đi lại, vé, khách sạn, ăn uống, mua sắm, hỏi đường & tình huống khẩn cấp.',
    targetCompoundBudget: 280,
    maxHskBand: 4,
    keywordsVi: [
      'du lịch', 'xe buýt', 'xe lửa', 'xe hơi', 'taxi', 'tàu điện', 'tàu thủy', 'máy bay', 'vé',
      'đường', 'khách sạn', 'nhà nghỉ', 'sân bay', 'nhà ga', 'ga tàu', 'trạm xe', 'bản đồ',
      'phòng', 'giường', 'vệ sinh', 'hộ chiếu', 'hành lý', 'hải quan', 'visa', 'thị thực',
      'ăn uống', 'bữa ăn', 'nhà hàng', 'quán ăn', 'thực đơn', 'gọi món', 'cơm', 'trà', 'cà phê',
      'nước uống', 'ngon', 'cay', 'mua sắm', 'tiền mặt', 'tiền lẻ', 'bao nhiêu tiền', 'rút tiền', 'giá tiền', 'đắt', 'rẻ', 'giảm giá',
      'thanh toán', 'trả tiền', 'hóa đơn', 'thẻ ngân hàng', 'đổi tiền', 'hỏi đường', 'chỉ đường',
      'giúp đỡ', 'xin lỗi', 'cảm ơn', 'chào', 'tạm biệt', 'bao nhiêu', 'ở đâu', 'mấy giờ',
      'bên trái', 'bên phải', 'đi thẳng', 'bệnh viện', 'thuốc', 'cảnh sát', 'khẩn cấp', 'lạc đường',
      'chụp ảnh', 'điện thoại', 'sạc pin', 'biển', 'công viên', 'chuyến bay', 'đến nơi', 'đặt phòng',
      'cửa hàng', 'siêu thị', 'chợ', 'điểm tham quan', 'cổng', 'đóng cửa', 'mở cửa', 'rẽ trái', 'rẽ phải',
    ],
    seedChars: [
      '你', '我', '他', '好', '不', '是', '在', '有', '去', '来', '要', '想', '能', '可', '请', '问', '买', '卖', '吃', '喝',
      '住', '走', '坐', '到', '回', '进', '出', '开', '关', '找', '看', '听', '说', '给', '换', '拿', '带', '等', '帮',
      '车', '票', '路', '门', '店', '饭', '菜', '水', '茶', '钱', '块', '元', '贵', '多', '少', '几', '大', '小', '远', '近',
      '左', '右', '前', '后', '上', '下', '里', '外', '中', '东', '西', '南', '北', '快', '慢', '早', '晚', '热', '冷', '痛',
      '人', '房', '间', '床', '包', '城', '站', '场', '机', '飞', '船', '海', '山', '街', '桥', '楼', '图', '药', '医', '院',
      '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '百', '千', '两', '点', '分', '天', '日', '月', '年', '号',
      '这', '那', '哪', '谁', '吗', '呢', '吧', '的', '了', '和', '很', '太', '真', '都', '也', '没', '谢', '对', '再', '见',
    ],
    priorityTopicIds: [1, 3, 5, 6, 7, 8, 13, 21, 28],
  },
  work_business: {
    id: 'work_business',
    labelVi: 'Công sở & Kinh doanh',
    shortVi: 'Công sở',
    descVi: 'Họp hành, email, hợp đồng, khách hàng, tài chính, lịch trình & đàm phán.',
    targetCompoundBudget: 360,
    maxHskBand: 5,
    keywordsVi: [
      'công ty', 'công việc', 'làm việc', 'cuộc họp', 'họp', 'dự án', 'kế hoạch', 'báo cáo',
      'email', 'hợp đồng', 'khách hàng', 'đối tác', 'sếp', 'giám đốc', 'nhân viên', 'đồng nghiệp',
      'lương', 'ngân hàng', 'tài chính', 'kinh doanh', 'kinh tế', 'thương mại', 'thị trường',
      'sản phẩm', 'chất lượng', 'giao hàng', 'đơn hàng', 'hóa đơn', 'thuế', 'ký kết', 'xác nhận',
      'giải quyết', 'vấn đề', 'mục tiêu', 'kết quả', 'văn phòng', 'máy tính', 'điện thoại',
      'liên hệ', 'lịch trình', 'chuyên nghiệp', 'thành công', 'cơ hội', 'rủi ro', 'đầu tư',
      'lợi nhuận', 'chi phí', 'hợp tác', 'tư vấn', 'phỏng vấn', 'tuyển dụng', 'doanh nghiệp',
      'bán hàng', 'quản lý', 'kinh nghiệm', 'chức vụ', 'giấy tờ', 'tài liệu', 'kế toán', 'thanh toán',
    ],
    seedChars: [
      '我', '你', '他', '们', '是', '不', '有', '在', '做', '工', '作', '司', '公', '会', '议', '问', '题', '说', '谈', '签',
      '买', '卖', '钱', '价', '贵', '元', '费', '交', '货', '单', '客', '户', '合', '同', '信', '电', '话', '网', '发', '收',
      '报', '告', '计', '划', '目', '标', '成', '功', '结', '果', '高', '低', '多', '少', '快', '慢', '早', '晚', '新', '旧',
      '市', '场', '产', '品', '质', '量', '好', '坏', '对', '错', '要', '能', '可', '请', '谢', '帮', '找', '看', '写', '读',
      '时', '间', '年', '月', '日', '天', '周', '点', '分', '今', '明', '昨', '先', '后', '重', '主', '最', '更', '还', '也',
    ],
    priorityTopicIds: [1, 2, 3, 5, 12, 15, 25, 26, 27, 28],
  },
  daily_life: {
    id: 'daily_life',
    labelVi: 'Giao tiếp đời sống',
    shortVi: 'Đời sống',
    descVi: 'Sinh hoạt hằng ngày, gia đình, bạn bè, ăn uống, mua sắm, giải trí & cảm xúc.',
    targetCompoundBudget: 360,
    maxHskBand: 4,
    keywordsVi: [
      'chào', 'gia đình', 'bố mẹ', 'anh trai', 'chị gái', 'em trai', 'em gái', 'bạn bè', 'nhà',
      'phòng', 'ăn cơm', 'uống nước', 'đi ngủ', 'thức dậy', 'mua sắm', 'quần áo', 'giày',
      'thời tiết', 'trời mưa', 'trời nắng', 'nóng', 'lạnh', 'xem phim', 'nghe nhạc', 'đọc sách',
      'thể thao', 'chạy bộ', 'điện thoại', 'mạng', 'hẹn gặp', 'quà tặng', 'sinh nhật', 'thích',
      'vui vẻ', 'buồn', 'mệt mỏi', 'khỏe', 'đẹp', 'bếp', 'chợ', 'cà phê', 'trà sữa', 'tivi',
      'chụp ảnh', 'du lịch', 'nghỉ ngơi', 'cuối tuần', 'hôm nay', 'ngày mai', 'hôm qua', 'yêu thương',
    ],
    seedChars: [
      '你', '我', '他', '她', '们', '好', '吗', '呢', '吧', '啊', '的', '了', '是', '不', '有', '没', '在', '去', '来', '回',
      '吃', '喝', '睡', '住', '走', '坐', '跑', '玩', '看', '听', '说', '读', '写', '学', '做', '买', '卖', '穿', '洗', '开',
      '家', '人', '爸', '妈', '哥', '姐', '弟', '妹', '朋', '友', '男', '女', '老', '小', '大', '多', '少', '高', '矮', '新',
      '爱', '想', '喜', '欢', '乐', '笑', '哭', '忙', '累', '饿', '渴', '冷', '热', '病', '早', '晚', '天', '雨', '风', '雪',
      '饭', '菜', '水', '茶', '果', '肉', '鱼', '米', '面', '衣', '服', '鞋', '车', '路', '门', '床', '书', '画', '歌', '影',
    ],
    priorityTopicIds: [1, 2, 3, 4, 5, 6, 7, 9, 10, 14, 15, 16, 17, 18, 19, 23],
  },
  taiwan_trad: {
    id: 'taiwan_trad',
    labelVi: 'Phồn thể · Đài Loan',
    shortVi: 'Đài Loan',
    descVi: 'Giao tiếp đời sống, trà sữa, MRT, chợ đêm & văn hóa hiển thị chữ Phồn thể.',
    targetCompoundBudget: 340,
    maxHskBand: 4,
    keywordsVi: [
      'du lịch', 'trà sữa', 'chợ đêm', 'tàu điện', 'xe buýt', 'nhà ga', 'ăn uống', 'quán ăn',
      'khách sạn', 'mua sắm', 'tiền', 'giá tiền', 'xin chào', 'cảm ơn', 'xin lỗi', 'bạn bè',
      'học tập', 'trường học', 'điện thoại', 'thời tiết', 'đường phố', 'sân bay', 'bệnh viện',
      'cà phê', 'phim', 'âm nhạc', 'đồ ăn', 'nước uống', 'ngọt', 'đá lạnh', 'trà', 'hỏi đường',
    ],
    seedChars: [
      '你', '我', '他', '好', '不', '是', '在', '有', '去', '来', '要', '想', '请', '问', '买', '卖', '吃', '喝', '住', '走',
      '车', '票', '路', '门', '店', '饭', '菜', '水', '茶', '奶', '糖', '冰', '热', '甜', '钱', '块', '贵', '多', '少', '大',
      '小', '早', '晚', '快', '慢', '左', '右', '站', '场', '夜', '市', '街', '书', '学', '朋', '友', '家', '人', '爱', '谢',
    ],
    priorityTopicIds: [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 21, 22],
  },
  study_abroad: {
    id: 'study_abroad',
    labelVi: 'Du học & Học thuật',
    shortVi: 'Du học',
    descVi: 'Trường lớp, nghiên cứu, đọc sâu, viết luận, bày tỏ ý kiến & hội nhập văn hóa.',
    targetCompoundBudget: 380,
    maxHskBand: 5,
    keywordsVi: [
      'học tập', 'trường học', 'đại học', 'lớp học', 'giáo viên', 'sinh viên', 'học sinh', 'sách',
      'bài học', 'kỳ thi', 'thi cử', 'điểm số', 'nghiên cứu', 'luận văn', 'phân tích', 'giải thích',
      'ý kiến', 'quan điểm', 'vấn đề', 'phương pháp', 'kết quả', 'lý thuyết', 'thực tế', 'khoa học',
      'công nghệ', 'văn hóa', 'lịch sử', 'xã hội', 'ngôn ngữ', 'từ vựng', 'ngữ pháp', 'câu hỏi',
      'thư viện', 'ký túc xá', 'học bổng', 'tốt nghiệp', 'kinh nghiệm', 'mục đích', 'ảnh hưởng',
      'so sánh', 'chuyên ngành', 'tài liệu', 'trình bày', 'thảo luận', 'bài tập', 'du học',
    ],
    seedChars: [
      '学', '校', '生', '老', '师', '课', '书', '本', '笔', '字', '词', '句', '文', '读', '写', '听', '说', '问', '答', '懂',
      '记', '想', '思', '考', '试', '分', '数', '题', '难', '易', '对', '错', '知', '道', '会', '能', '要', '应', '该', '必',
      '因', '为', '所', '以', '但', '虽', '然', '如', '果', '还', '也', '都', '最', '更', '很', '常', '经', '法', '方', '式',
      '历', '史', '社', '会', '化', '国', '际', '科', '技', '数', '据', '网', '络', '发', '展', '变', '重', '主', '意', '见',
    ],
    priorityTopicIds: [1, 2, 3, 11, 17, 21, 22, 24, 25, 26, 27],
  },
  hsk_full: {
    id: 'hsk_full',
    labelVi: 'Trọn bộ chuẩn HSK',
    shortVi: 'HSK chuẩn',
    descVi: 'Bao phủ toàn bộ 11.533 mục từ từ 1.571 chữ đơn đến 8.789 từ 2 chữ, 674 cụm 3 chữ & 499 cụm 4+ chữ.',
    targetCompoundBudget: 99999,
    maxHskBand: 7,
    keywordsVi: [],
    seedChars: [],
    priorityTopicIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },
  kids: {
    id: 'kids',
    labelVi: 'Học vui cho bé',
    shortVi: 'Trẻ em',
    descVi: 'Chữ đơn cụ thể, gia đình, số đếm, đồ ăn, con vật & thiên nhiên dễ nhớ.',
    targetCompoundBudget: 110,
    maxHskBand: 2,
    keywordsVi: [
      'mẹ', 'bố', 'bà', 'ông', 'em bé', 'bạn bè', 'con chó', 'con mèo', 'con cá', 'con chim',
      'bông hoa', 'cái cây', 'mặt trời', 'mặt trăng', 'ngôi sao', 'nước', 'ăn cơm', 'uống sữa',
      'đi ngủ', 'vui chơi', 'cười', 'hát', 'màu đỏ', 'màu xanh', 'màu vàng', 'màu trắng', 'màu đen',
      'quả táo', 'trái cây', 'cơm', 'bánh', 'sữa', 'nhà', 'trường học', 'quyển sách', 'bút',
      'bàn tay', 'đôi mắt', 'tai', 'miệng', 'mưa', 'hoa quả', 'động vật',
    ],
    seedChars: [
      '你', '我', '他', '爸', '妈', '哥', '姐', '弟', '妹', '人', '口', '手', '足', '目', '耳', '心', '大', '小', '多', '少',
      '上', '下', '左', '右', '中', '日', '月', '水', '火', '木', '山', '石', '风', '雨', '云', '花', '草', '树', '鸟', '鱼',
      '猫', '狗', '牛', '羊', '马', '米', '饭', '菜', '茶', '果', '甜', '吃', '喝', '睡', '玩', '笑', '爱', '好', '看', '听',
      '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '白', '黑', '红', '黄', '蓝', '绿', '家', '门', '车', '书',
    ],
    priorityTopicIds: [1, 3, 4, 6, 10],
  },
};

export interface PyramidUnit {
  unitIndex: number; // 1-based globally across the pyramid
  tier: PyramidTier;
  tierUnitIndex: number; // 1-based inside its tier
  tierTotalUnits: number;
  phase: 'pure' | 'bound-morpheme'; // pure = 100% chars taught beforehand; bound-morpheme = missing 1-char entry in dict
  words: BandDictWord[];
  /** Các chữ Hán nối trực tiếp từ bài liền trước (tạo cầu "bài sau liên quan bài vừa học"). */
  bridgeChars: string[];
  bridgeFromUnitIndex: number | null;
  /** Các chữ Hán mới lần đầu xuất hiện trong bài này (Tầng 1 = chính các chữ đơn; Tầng 2+ = chỉ khác rỗng ở Phase B). */
  novelChars: string[];
  /** Đúng nếu 100% chữ đơn nền tảng đã nằm trong `assumedBasicSet` (để user "biết sơ sơ" có thể lọc nhanh). */
  isBasicCandidateUnit: boolean;
  titleVi: string;
}

export interface PyramidTierSummary {
  tier: PyramidTier;
  labelVi: string;
  shortLabelVi: string;
  wordCount: number;
  unitCount: number;
  startUnitIndex: number;
  endUnitIndex: number;
  pureWordCount: number;
  boundWordCount: number;
}

export interface CompiledPyramidPlan {
  mode: PyramidScopeMode;
  goalId: LearningGoalId;
  goalLabelVi: string;
  level: number;
  totalWords: number;
  totalUnits: number;
  tiers: PyramidTierSummary[];
  units: PyramidUnit[];
  /** Danh sách chữ đơn siêu cơ bản gợi ý cho người `level >= 2` xác nhận nhanh thay vì bỏ qua mù. */
  assumedBasicCandidates: BandDictWord[];
  /** Số từ 2+ chữ kéo thêm được 100% chữ đơn gốc từ kho 1.571 chữ đơn. */
  prerequisiteClosedCount: number;
  /** Số từ 2+ chữ vẫn có ít nhất 1 chữ phụ thuộc không tồn tại mục 1 chữ trong từ điển 11.533 từ. */
  boundMorphemeWordCount: number;
}

export interface PyramidTierLockState {
  tier: PyramidTier;
  locked: boolean;
  prevTier: PyramidTier | null;
  prevDoneUnits: number;
  prevTotalUnits: number;
  remainingPrevWords: number;
  reasonVi: string;
}

const CJK_RE = /[\u4e00-\u9fff]/g;
const WORDS_PER_PYRAMID_UNIT = 5;
const MASTERED_WORDS_KEY = 'yubao-pyramid-mastered-words-v1';
const VERIFIED_KNOWN_CHARS_KEY = 'yubao-pyramid-verified-chars-v1';
const UNLOCKED_TIERS_KEY = 'yubao-pyramid-unlocked-tiers-v1';

function extractHanzi(text: string): string[] {
  return String(text || '').match(CJK_RE) ?? [];
}

function wordTier(w: BandDictWord): PyramidTier {
  const len = extractHanzi(w.h).length || String(w.h || '').trim().length;
  if (len <= 1) return 1;
  if (len === 2) return 2;
  if (len === 3) return 3;
  return 4;
}

const KIDS_BLOCKED_VI_RE =
  /(rượu|bia|thuốc lá|ma túy|giết|chết|tự sát|chiến tranh|khủng bố|bạo lực|tình dục|đánh bạc|phá sản|tội phạm|ngục|kinh hãi|tử hình)/i;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hskBandRank(w: Pick<BandDictWord, 'hsk'>): number {
  const tag = (w.hsk || '').trim();
  if (tag === 'HSK 1' || tag === 'HSK 3.0-1') return 1;
  if (tag === 'HSK 2' || tag === 'HSK 3.0-2') return 2;
  if (tag === 'HSK 3' || tag === 'HSK 3.0-3') return 3;
  if (tag === 'HSK 4' || tag === 'HSK 3.0-4') return 4;
  if (tag === 'HSK 5' || tag === 'HSK 3.0-5') return 5;
  if (tag === 'HSK 6' || tag === 'HSK 3.0-6') return 6;
  return 7;
}

function scoreGoalRelevance(w: BandDictWord, profile: GoalPyramidProfile, seedSet: ReadonlySet<string>): number {
  if (profile.id === 'hsk_full') return 0;
  const band = hskBandRank(w);
  // Chặn cứng từ nhạy cảm / vượt quá trần HSK của chế độ trẻ em
  if (profile.id === 'kids' && (band > profile.maxHskBand || KIDS_BLOCKED_VI_RE.test(w.v))) {
    return -100;
  }
  if (band > profile.maxHskBand) {
    return -10;
  }
  let score = 0;
  // Khớp GIỮ NGUYÊN DẤU tiếng Việt để không bao giờ lẫn "ăn" với "an toàn", "mua" với "mùa thu", "đến" với "đen"!
  const meaningLower = String(w.v || '').toLowerCase();
  let kwScore = 0;
  for (const kw of profile.keywordsVi) {
    if (!kw) continue;
    const kwLower = kw.toLowerCase();
    const rx = new RegExp(`(^|[^\\p{L}])${escapeRegex(kwLower)}([^\\p{L}]|$)`, 'u');
    if (rx.test(meaningLower)) {
      kwScore += kwLower.includes(' ') ? 7 : 5;
    }
  }
  score += kwScore;
  const chars = extractHanzi(w.h);
  const uniqChars = new Set(chars);
  let seedHits = 0;
  for (const ch of uniqChars) {
    if (seedSet.has(ch)) seedHits += 1;
  }
  if (chars.length === 1) {
    if (seedHits > 0) score += 12;
  } else {
    // Từ ghép 2+ chữ CHỈ được cộng điểm vào mục tiêu khi: khớp từ khóa Việt có dấu HOẶC 100% chữ đều thuộc seed của mục tiêu
    // (chặn từ kiểu 冬天 lọt vào Công sở chỉ nhờ 1 chữ 天 + HSK 2!)
    if (kwScore === 0 && seedHits < uniqChars.size) {
      return 0;
    }
    if (seedHits === uniqChars.size) score += 7;
    else if (seedHits > 0) score += seedHits * 2.5;
  }

  if (band <= 2) score += 3;
  else if (band <= 3) score += 2;
  else if (band === 4) score += 1;
  return score;
}

function computeRootProductivity(words: readonly BandDictWord[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const w of words) {
    const cs = extractHanzi(w.h);
    if (cs.length < 2) continue;
    for (const ch of new Set(cs)) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
  }
  return counts;
}

function buildCharCooccurrenceNeighbors(words: readonly BandDictWord[]): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const w of words) {
    const cs = Array.from(new Set(extractHanzi(w.h)));
    if (cs.length < 2) continue;
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i];
        const b = cs[j];
        let setA = adj.get(a);
        if (!setA) {
          setA = new Set();
          adj.set(a, setA);
        }
        setA.add(b);
        let setB = adj.get(b);
        if (!setB) {
          setB = new Set();
          adj.set(b, setB);
        }
        setB.add(a);
      }
    }
  }
  return adj;
}

const FOUNDATIONAL_OPENERS = [
  '你', '我', '好', '吗', '是', '不', '他', '她', '很', '在', '有', '这', '那', '请', '问', '谢', '再', '见', '人', '们',
];

function buildTier1BridgeUnits(
  singles: readonly BandDictWord[],
  allContextWords: readonly BandDictWord[],
  rootCounts: ReadonlyMap<string, number>,
  goalScores: ReadonlyMap<string, number>,
  assumedBasicSet: ReadonlySet<string>,
): { words: BandDictWord[]; bridgeChars: string[]; bridgeFromIdx: number | null; isBasicCandidateUnit: boolean }[] {
  if (singles.length === 0) return [];
  const neighbors = buildCharCooccurrenceNeighbors(allContextWords);
  const openerRank = new Map<string, number>(FOUNDATIONAL_OPENERS.map((ch, i) => [ch, i]));
  const maxProd = Math.max(1, ...Array.from(rootCounts.values(), (v) => v));

  // Tách thành 2 mảng để tối ưu O(N^2) nhẹ (<= 1.571 chữ -> ~15ms): ưu tiên nhóm nền tảng trước rồi nối cầu liên tục
  const remaining = [...singles];
  remaining.sort((a, b) => {
    const oa = openerRank.get(a.h) ?? 999;
    const ob = openerRank.get(b.h) ?? 999;
    if (oa !== ob) return oa - ob;
    const ba = hskBandRank(a);
    const bb = hskBandRank(b);
    if (ba !== bb) return ba - bb;
    const pa = rootCounts.get(a.h) ?? 0;
    const pb = rootCounts.get(b.h) ?? 0;
    if (pa !== pb) return pb - pa;
    return (goalScores.get(b.h) ?? 0) - (goalScores.get(a.h) ?? 0);
  });

  const chunks: { words: BandDictWord[]; bridgeChars: string[]; bridgeFromIdx: number | null; isBasicCandidateUnit: boolean }[] = [];
  let prevLessonChars = new Set<string>();
  let prevLessonNeighbors = new Set<string>();
  const pickedCount = new Uint8Array(remaining.length);
  let left = remaining.length;

  while (left > 0) {
    const unitSize =
      left <= WORDS_PER_PYRAMID_UNIT
        ? left
        : left % WORDS_PER_PYRAMID_UNIT > 0 && left % WORDS_PER_PYRAMID_UNIT < 3 && left <= WORDS_PER_PYRAMID_UNIT + 2
          ? Math.ceil(left / 2)
          : WORDS_PER_PYRAMID_UNIT;

    const unitWords: BandDictWord[] = [];
    const curUnitChars = new Set<string>();
    const curUnitNeighbors = new Set<string>();
    const bridgeSet = new Set<string>();

    // Giới hạn cửa sổ ứng viên để giữ tốc độ tức thì trên 1.571 chữ đơn
    const candidateLimit = Math.min(remaining.length, 260);
    for (let slot = 0; slot < unitSize; slot++) {
      let bestIdx = -1;
      let bestScore = -1e9;
      let scanned = 0;
      const firstUnpickedBand = (() => {
        for (let i = 0; i < remaining.length; i++) {
          if (!pickedCount[i]) return hskBandRank(remaining[i]);
        }
        return 7;
      })();

      for (let i = 0; i < remaining.length; i++) {
        if (pickedCount[i]) continue;
        scanned += 1;
        const w = remaining[i];
        const band = hskBandRank(w);
        // Khóa nền HSK trước để không nhảy thẳng chữ hiếm khi chưa học chữ cơ bản
        if (band > firstUnpickedBand + 1 && scanned > 60) break;

        let score = 0;
        const ch = w.h;
        const op = openerRank.get(ch);
        if (op !== undefined && chunks.length < 4) {
          score += 50 - op;
        }
        // Liên kết cầu với bài liền trước (cùng chữ ghép trong từ điển)
        if (prevLessonNeighbors.has(ch)) score += 9;
        // Liên kết ngay trong bài hiện tại
        if (curUnitNeighbors.has(ch)) score += 7;
        // Độ sinh từ ghép
        score += ((rootCounts.get(ch) ?? 0) / maxProd) * 8;
        // Mức độ bám sát mục tiêu
        score += Math.min(20, goalScores.get(ch) ?? 0) * 0.45;
        // Ưu tiên tầng HSK thấp hơn
        score -= (band - 1) * 4.5;
        // Nhẹ cho chữ nằm trong assumedBasicSet ở đầu
        if (chunks.length < 10 && assumedBasicSet.has(ch)) score += 2.5;

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
        if (scanned >= candidateLimit && bestIdx >= 0) break;
      }

      if (bestIdx < 0) break;
      pickedCount[bestIdx] = 1;
      left -= 1;
      const chosen = remaining[bestIdx];
      unitWords.push(chosen);
      curUnitChars.add(chosen.h);
      if (prevLessonNeighbors.has(chosen.h)) bridgeSet.add(chosen.h);
      const adj = neighbors.get(chosen.h);
      if (adj) {
        adj.forEach((n) => curUnitNeighbors.add(n));
      }
    }

    const isBasicCandidateUnit =
      assumedBasicSet.size > 0 && unitWords.length > 0 && unitWords.every((w) => assumedBasicSet.has(w.h));
    chunks.push({
      words: unitWords,
      bridgeChars: Array.from(bridgeSet).slice(0, 4),
      bridgeFromIdx: bridgeSet.size > 0 && chunks.length > 0 ? chunks.length : null,
      isBasicCandidateUnit,
    });
    prevLessonChars = curUnitChars;
    prevLessonNeighbors = new Set<string>();
    prevLessonChars.forEach((ch) => {
      const adj = neighbors.get(ch);
      if (adj) adj.forEach((n) => prevLessonNeighbors.add(n));
    });
  }

  return chunks;
}

/**
 * Xây các bài 5 từ cho Tầng 2/3/4+ bằng hàng đợi ưu tiên:
 * - BẮT BUỘC vét sạch 100% từ `novel === 0` (Phase A: 0 chữ lạ) TRƯỚC KHI chạm tới bất kỳ từ nào có chữ phụ thuộc (`novel >= 1`, Phase B).
 * - Trong cùng `novel`, ưu tiên tối đa từ nối cầu với bài vừa học (`prevLessonChars`) và chữ trong cùng bài (`curLessonChars`).
 */
function buildCompoundBridgeUnits(
  compounds: readonly BandDictWord[],
  knownChars: Set<string>,
  goalScores: ReadonlyMap<string, number>,
  initialPrevChars: ReadonlySet<string>,
): {
  words: BandDictWord[];
  phase: 'pure' | 'bound-morpheme';
  bridgeChars: string[];
  bridgeFromIdx: number | null;
  novelChars: string[];
  pureCount: number;
  boundCount: number;
}[] {
  if (compounds.length === 0) return [];

  const n = compounds.length;
  const charList: string[][] = new Array(n);
  const uniqChars: string[][] = new Array(n);
  const bandRanks = new Uint8Array(n);
  const gScores = new Float32Array(n);
  const picked = new Uint8Array(n);
  const novelCount = new Int16Array(n);
  const charToIdx = new Map<string, number[]>();

  // Lưu trạng thái "0 chữ lạ ngay khi vào tầng" để phân rõ Phase A vs Phase B
  const initiallyPure = new Uint8Array(n);
  let pureCount = 0;
  let boundCount = 0;

  for (let i = 0; i < n; i++) {
    const w = compounds[i];
    const cs = extractHanzi(w.h);
    const uniq = Array.from(new Set(cs));
    charList[i] = cs;
    uniqChars[i] = uniq;
    bandRanks[i] = hskBandRank(w);
    gScores[i] = goalScores.get(w.h) ?? 0;

    let unk = 0;
    for (const ch of uniq) {
      if (!knownChars.has(ch)) {
        unk += 1;
        const arr = charToIdx.get(ch);
        if (arr) arr.push(i);
        else charToIdx.set(ch, [i]);
      }
    }
    novelCount[i] = unk;
    if (unk === 0) {
      initiallyPure[i] = 1;
      pureCount += 1;
    } else {
      boundCount += 1;
    }
  }

  // Buckets theo novelCount hiện tại để tìm min novel trong O(1)
  const pureQueue: number[] = [];
  const boundQueue: number[] = [];
  for (let i = 0; i < n; i++) {
    if (initiallyPure[i]) pureQueue.push(i);
    else boundQueue.push(i);
  }
  // Ổn định theo band -> goalScore trước khi quét cửa sổ nối cầu
  const cmp = (a: number, b: number) => {
    if (bandRanks[a] !== bandRanks[b]) return bandRanks[a] - bandRanks[b];
    if (gScores[a] !== gScores[b]) return gScores[b] - gScores[a];
    return a - b;
  };
  pureQueue.sort(cmp);
  boundQueue.sort((a, b) => {
    if (novelCount[a] !== novelCount[b]) return novelCount[a] - novelCount[b];
    return cmp(a, b);
  });

  const chunks: {
    words: BandDictWord[];
    phase: 'pure' | 'bound-morpheme';
    bridgeChars: string[];
    bridgeFromIdx: number | null;
    novelChars: string[];
    pureCount: number;
    boundCount: number;
  }[] = [];

  let prevChars = new Set<string>(initialPrevChars);
  let pureCursor = 0;
  let boundCursor = 0;
  const WINDOW = 420;

  const packPhase = (queue: number[], isPurePhase: boolean) => {
    let remainingInPhase = queue.length;
    while (remainingInPhase > 0) {
      const unitSize =
        remainingInPhase <= WORDS_PER_PYRAMID_UNIT
          ? remainingInPhase
          : remainingInPhase % WORDS_PER_PYRAMID_UNIT > 0 &&
              remainingInPhase % WORDS_PER_PYRAMID_UNIT < 3 &&
              remainingInPhase <= WORDS_PER_PYRAMID_UNIT + 2
            ? Math.ceil(remainingInPhase / 2)
            : WORDS_PER_PYRAMID_UNIT;

      const unitWords: BandDictWord[] = [];
      const curChars = new Set<string>();
      const curMeanings = new Set<string>();
      const curPrimaryGlosses = new Set<string>();
      const bridgeSet = new Set<string>();
      const novelSet = new Set<string>();

      for (let slot = 0; slot < unitSize; slot++) {
        // Bắt đầu từ con trỏ chưa chọn đầu tiên
        let start = isPurePhase ? pureCursor : boundCursor;
        while (start < queue.length && picked[queue[start]]) start += 1;
        if (isPurePhase) pureCursor = start;
        else boundCursor = start;
        if (start >= queue.length) break;

        let bestIdx = -1;
        let bestNovel = 999;
        let bestScore = -1e9;
        let scanned = 0;

        for (let qi = start; qi < queue.length && scanned < WINDOW; qi++) {
          const idx = queue[qi];
          if (picked[idx]) continue;
          scanned += 1;
          const nv = novelCount[idx];
          if (nv > bestNovel) continue;

          const uniq = uniqChars[idx];
          let prevHits = 0;
          let curHits = 0;
          for (const ch of uniq) {
            if (prevChars.has(ch)) prevHits += 1;
            if (curChars.has(ch)) curHits += 1;
          }
          const mNorm = compounds[idx].v.trim().toLowerCase();
          const primaryGloss = mNorm.split(/[;,]/)[0].trim();
          const dupPenalty = curMeanings.has(mNorm) ? 300 : primaryGloss && curPrimaryGlosses.has(primaryGloss) ? 160 : 0;
          const score = prevHits * 11 + curHits * 6 + gScores[idx] * 0.4 - (bandRanks[idx] - 1) * 2.0 - dupPenalty;
          if (nv < bestNovel || (nv === bestNovel && score > bestScore)) {
            bestNovel = nv;
            bestScore = score;
            bestIdx = idx;
          }
        }

        if (bestIdx < 0) break;
        picked[bestIdx] = 1;
        remainingInPhase -= 1;

        const w = compounds[bestIdx];
        unitWords.push(w);
        const wMeanNorm = w.v.trim().toLowerCase();
        curMeanings.add(wMeanNorm);
        const wPrimary = wMeanNorm.split(/[;,]/)[0].trim();
        if (wPrimary) curPrimaryGlosses.add(wPrimary);
        for (const ch of uniqChars[bestIdx]) {
          if (prevChars.has(ch)) bridgeSet.add(ch);
          if (!knownChars.has(ch)) {
            novelSet.add(ch);
            knownChars.add(ch);
            const affected = charToIdx.get(ch);
            if (affected) {
              for (const ai of affected) {
                if (!picked[ai] && novelCount[ai] > 0) novelCount[ai] -= 1;
              }
              charToIdx.delete(ch);
            }
          }
          curChars.add(ch);
        }
      }

      if (unitWords.length > 0) {
        chunks.push({
          words: unitWords,
          phase: isPurePhase ? 'pure' : 'bound-morpheme',
          bridgeChars: Array.from(bridgeSet).slice(0, 5),
          bridgeFromIdx: bridgeSet.size > 0 && chunks.length > 0 ? chunks.length : null,
          novelChars: Array.from(novelSet),
          pureCount,
          boundCount,
        });
        prevChars = curChars;
      }
    }
  };

  packPhase(pureQueue, true);
  packPhase(boundQueue, false);

  // Cân lại bài lẻ Phase B quá nhỏ (1–2 từ, vd 高速公路) bằng cách chuyển 1–2 từ cuối từ bài trước (5+1 -> 3+3, 5+2 -> 4+3)
  // để 0 còn bài cụt 1–2 từ mà vẫn giữ nguyên bất biến pure -> bound!
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (last.words.length < 3) {
      if (prev.words.length >= 4) {
        const take = Math.min(3 - last.words.length, prev.words.length - 3);
        if (take > 0) {
          const tailWords = prev.words.splice(prev.words.length - take, take);
          last.words.unshift(...tailWords);
        }
      } else if (last.words.length + prev.words.length <= WORDS_PER_PYRAMID_UNIT + 2) {
        prev.words.push(...last.words);
        prev.novelChars = Array.from(new Set([...prev.novelChars, ...last.novelChars]));
        if (last.phase === 'bound-morpheme') prev.phase = 'bound-morpheme';
        chunks.pop();
      }
    }
  }

  // Đính tổng số thuần / phụ thuộc vào phần tử đầu (để caller đọc nhanh)
  if (chunks.length > 0) {
    chunks[0].pureCount = pureCount;
    chunks[0].boundCount = boundCount;
  }
  return chunks;
}

const pyramidMemo = new WeakMap<readonly BandDictWord[], Map<string, CompiledPyramidPlan>>();

export function getAssumedBasicCharsForLevel(
  allWords: readonly BandDictWord[],
  level: number,
): BandDictWord[] {
  const safeLevel = Math.max(1, Math.min(5, Math.round(level || 1)));
  if (safeLevel <= 1) return [];
  const maxBand = safeLevel === 2 ? 1 : safeLevel === 3 ? 1 : safeLevel === 4 ? 2 : 3;
  const maxCount = safeLevel === 2 ? 35 : safeLevel === 3 ? 90 : safeLevel === 4 ? 180 : 280;
  const out: BandDictWord[] = [];
  const seen = new Set<string>();
  const openerRank = new Map<string, number>(FOUNDATIONAL_OPENERS.map((ch, i) => [ch, i]));
  const singles = allWords.filter((w) => w && w.h && w.p && w.v && wordTier(w) === 1);
  singles.sort((a, b) => {
    const oa = openerRank.get(a.h) ?? 999;
    const ob = openerRank.get(b.h) ?? 999;
    if (oa !== ob) return oa - ob;
    return hskBandRank(a) - hskBandRank(b);
  });
  for (const w of singles) {
    if (hskBandRank(w) > maxBand) continue;
    if (seen.has(w.h)) continue;
    seen.add(w.h);
    out.push(w);
    if (out.length >= maxCount) break;
  }
  return out;
}

/**
 * Biên dịch trọn vẹn Kim Tự Tháp 1 → 2 → 3 → 4+ chữ theo chế độ (`goal` | `global`), mục tiêu (`goalId`) và trình độ (`level`).
 * - Memoized trên `allWords` theo `(mode, goalId, level)` nên chuyển mục tiêu gần như tức thì.
 */
export function compilePyramidCurriculum(
  allWords: readonly BandDictWord[],
  opts?: {
    mode?: PyramidScopeMode;
    goalId?: LearningGoalId;
    level?: number;
  },
): CompiledPyramidPlan {
  const goalId: LearningGoalId = opts?.goalId ?? 'daily_life';
  const mode: PyramidScopeMode = opts?.mode ?? (goalId === 'hsk_full' ? 'global' : 'goal');
  const level = Math.max(1, Math.min(5, Math.round(opts?.level ?? 1)));
  const cacheKey = `${mode}:${goalId}:${level}`;

  let byKey = pyramidMemo.get(allWords);
  if (byKey?.has(cacheKey)) return byKey.get(cacheKey)!;

  const profile = GOAL_PYRAMID_PROFILES[goalId] ?? GOAL_PYRAMID_PROFILES.daily_life;
  const seedSet = new Set<string>(profile.seedChars);
  const valid = allWords.filter((w) => w && w.h && w.p && w.v && w.v.trim().length > 0);

  // Khử trùng theo `h` giữ bản HSK thấp nhất
  const dedupByHanzi = new Map<string, BandDictWord>();
  for (const w of valid) {
    const key = w.h.trim();
    const prev = dedupByHanzi.get(key);
    if (!prev || hskBandRank(w) < hskBandRank(prev)) {
      dedupByHanzi.set(key, w);
    }
  }
  const uniqueWords = Array.from(dedupByHanzi.values());

  const singleDictMap = new Map<string, BandDictWord>();
  for (const w of uniqueWords) {
    if (wordTier(w) === 1 && !singleDictMap.has(w.h)) {
      singleDictMap.set(w.h, w);
    }
  }

  const goalScores = new Map<string, number>();
  for (const w of uniqueWords) {
    goalScores.set(w.h, scoreGoalRelevance(w, profile, seedSet));
  }

  let selectedSingles: BandDictWord[];
  let selectedCompounds2: BandDictWord[];
  let selectedCompounds3: BandDictWord[];
  let selectedCompounds4: BandDictWord[];

  if (mode === 'global' || goalId === 'hsk_full') {
    selectedSingles = uniqueWords.filter((w) => wordTier(w) === 1);
    selectedCompounds2 = uniqueWords.filter((w) => wordTier(w) === 2);
    selectedCompounds3 = uniqueWords.filter((w) => wordTier(w) === 3);
    selectedCompounds4 = uniqueWords.filter((w) => wordTier(w) === 4);
  } else {
    // 1. Chọn tập từ ghép (2/3/4+ chữ) bám sát mục tiêu
    const allCompounds = uniqueWords.filter((w) => wordTier(w) >= 2);
    allCompounds.sort((a, b) => {
      const sa = goalScores.get(a.h) ?? 0;
      const sb = goalScores.get(b.h) ?? 0;
      if (sa !== sb) return sb - sa;
      const ba = hskBandRank(a);
      const bb = hskBandRank(b);
      if (ba !== bb) return ba - bb;
      return wordTier(a) - wordTier(b);
    });
    const budget = profile.targetCompoundBudget;
    const eligibleCompounds = allCompounds.filter((w) => {
      const band = hskBandRank(w);
      if (band > profile.maxHskBand) return false;
      if (goalId === 'kids' && KIDS_BLOCKED_VI_RE.test(w.v)) return false;
      return true;
    });
    const pickedCompounds = eligibleCompounds.filter((w) => (goalScores.get(w.h) ?? 0) >= 3).slice(0, budget);
    if (pickedCompounds.length < Math.min(80, budget)) {
      const seenC = new Set(pickedCompounds.map((w) => w.h));
      for (const w of eligibleCompounds) {
        if (seenC.has(w.h)) continue;
        pickedCompounds.push(w);
        seenC.add(w.h);
        if (pickedCompounds.length >= Math.min(budget, 180)) break;
      }
    }

    selectedCompounds2 = pickedCompounds.filter((w) => wordTier(w) === 2);
    selectedCompounds3 = pickedCompounds.filter((w) => wordTier(w) === 3);
    selectedCompounds4 = pickedCompounds.filter((w) => wordTier(w) === 4);

    // 2. BAO ĐÓNG TIÊN QUYẾT: Kéo TOÀN BỘ chữ đơn (trong kho 1.571 chữ đơn) có mặt trong các từ ghép vừa chọn về Tầng 1!
    const requiredSingleMap = new Map<string, BandDictWord>();
    for (const w of pickedCompounds) {
      for (const ch of extractHanzi(w.h)) {
        const s = singleDictMap.get(ch);
        if (s && !requiredSingleMap.has(ch)) {
          if (goalId === 'kids' && (hskBandRank(s) > 3 || KIDS_BLOCKED_VI_RE.test(s.v))) continue;
          requiredSingleMap.set(ch, s);
        }
      }
    }
    // Bổ sung chữ gốc seed của mục tiêu + chữ đơn HSK 1 nền tảng (nếu không phải kids thì luôn kèm nền tảng giao tiếp)
    for (const ch of profile.seedChars) {
      const s = singleDictMap.get(ch);
      if (s && !requiredSingleMap.has(ch)) {
        if (goalId === 'kids' && (hskBandRank(s) > 3 || KIDS_BLOCKED_VI_RE.test(s.v))) continue;
        requiredSingleMap.set(ch, s);
      }
    }
    if (goalId !== 'kids') {
      for (const s of singleDictMap.values()) {
        if (hskBandRank(s) === 1 && !requiredSingleMap.has(s.h)) {
          requiredSingleMap.set(s.h, s);
        }
      }
    }
    selectedSingles = Array.from(requiredSingleMap.values());
  }

  const allSelectedWords = [...selectedSingles, ...selectedCompounds2, ...selectedCompounds3, ...selectedCompounds4];
  const rootCounts = computeRootProductivity(allSelectedWords);
  const assumedBasicCandidates = getAssumedBasicCharsForLevel(uniqueWords, level).filter((w) =>
    selectedSingles.some((s) => s.h === w.h),
  );
  const assumedBasicSet = new Set<string>(assumedBasicCandidates.map((w) => w.h));

  // Build từng tầng đơn điệu cứng 1 → 2 → 3 → 4+
  const tier1Raw = buildTier1BridgeUnits(selectedSingles, allSelectedWords, rootCounts, goalScores, assumedBasicSet);
  const knownChars = new Set<string>();
  for (const s of selectedSingles) knownChars.add(s.h);

  const lastT1Chars = new Set<string>(
    tier1Raw.slice(-3).flatMap((u) => u.words.map((w) => w.h)),
  );
  const tier2Raw = buildCompoundBridgeUnits(selectedCompounds2, knownChars, goalScores, lastT1Chars);

  const lastT2Chars = new Set<string>();
  for (const u of tier2Raw.slice(-2)) {
    for (const w of u.words) {
      for (const ch of extractHanzi(w.h)) lastT2Chars.add(ch);
    }
  }
  const tier3Raw = buildCompoundBridgeUnits(selectedCompounds3, knownChars, goalScores, lastT2Chars);

  const lastT3Chars = new Set<string>();
  for (const u of tier3Raw.slice(-2)) {
    for (const w of u.words) {
      for (const ch of extractHanzi(w.h)) lastT3Chars.add(ch);
    }
  }
  const tier4Raw = buildCompoundBridgeUnits(selectedCompounds4, knownChars, goalScores, lastT3Chars);

  const units: PyramidUnit[] = [];
  const tiers: PyramidTierSummary[] = [];
  let prerequisiteClosedCount = 0;
  let boundMorphemeWordCount = 0;

  const pushTier = (
    tier: PyramidTier,
    labelVi: string,
    shortLabelVi: string,
    rawChunks: {
      words: BandDictWord[];
      phase?: 'pure' | 'bound-morpheme';
      bridgeChars: string[];
      bridgeFromIdx: number | null;
      novelChars?: string[];
      isBasicCandidateUnit?: boolean;
      pureCount?: number;
      boundCount?: number;
    }[],
  ) => {
    if (rawChunks.length === 0) return;
    const startIdx = units.length + 1;
    let wordCount = 0;
    let pureWC = 0;
    let boundWC = 0;
    for (let i = 0; i < rawChunks.length; i++) {
      const ch = rawChunks[i];
      const phase = ch.phase ?? 'pure';
      wordCount += ch.words.length;
      if (tier >= 2) {
        if (phase === 'pure') pureWC += ch.words.length;
        else boundWC += ch.words.length;
      } else {
        pureWC += ch.words.length;
      }
      const prevGlobalIdx =
        ch.bridgeFromIdx !== null ? startIdx + ch.bridgeFromIdx - 1 : i > 0 ? units.length : null;
      units.push({
        unitIndex: units.length + 1,
        tier,
        tierUnitIndex: i + 1,
        tierTotalUnits: rawChunks.length,
        phase,
        words: ch.words,
        bridgeChars: ch.bridgeChars,
        bridgeFromUnitIndex: ch.bridgeChars.length > 0 ? prevGlobalIdx : null,
        novelChars: ch.novelChars ?? (tier === 1 ? ch.words.map((w) => w.h) : []),
        isBasicCandidateUnit: Boolean(ch.isBasicCandidateUnit),
        titleVi: `Tầng ${tier} · Bài ${i + 1}/${rawChunks.length} (${ch.words.map((w) => w.h).slice(0, 3).join(' · ')})`,
      });
    }
    if (tier >= 2) {
      prerequisiteClosedCount += pureWC;
      boundMorphemeWordCount += boundWC;
    }
    tiers.push({
      tier,
      labelVi,
      shortLabelVi,
      wordCount,
      unitCount: rawChunks.length,
      startUnitIndex: startIdx,
      endUnitIndex: units.length,
      pureWordCount: pureWC,
      boundWordCount: boundWC,
    });
  };

  pushTier(1, 'Tầng 1 · Đáy kim tự tháp (100% Chữ đơn 1 chữ)', '1 chữ', tier1Raw);
  pushTier(2, 'Tầng 2 · Ghép từ 2 chữ (từ chữ vừa học)', '2 chữ', tier2Raw);
  pushTier(3, 'Tầng 3 · Cụm từ 3 chữ', '3 chữ', tier3Raw);
  pushTier(4, 'Tầng 4 · Cụm & Thành ngữ 4+ chữ', '4+ chữ', tier4Raw);

  const plan: CompiledPyramidPlan = {
    mode,
    goalId,
    goalLabelVi: mode === 'global' ? 'Toàn kho 11.533 từ (Kim tự tháp cứng)' : profile.labelVi,
    level,
    totalWords: allSelectedWords.length,
    totalUnits: units.length,
    tiers,
    units,
    assumedBasicCandidates,
    prerequisiteClosedCount,
    boundMorphemeWordCount,
  };

  if (!byKey) {
    byKey = new Map();
    pyramidMemo.set(allWords, byKey);
  }
  byKey.set(cacheKey, plan);
  return plan;
}

export function getMasteredPyramidWords(): Set<string> {
  try {
    const raw = safeScopedGetItem(MASTERED_WORDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markPyramidWordsMastered(hanziList: readonly string[]): string[] {
  const cur = getMasteredPyramidWords();
  for (const h of hanziList) {
    if (h && h.trim()) cur.add(h.trim());
  }
  const arr = Array.from(cur);
  safeScopedSetItem(MASTERED_WORDS_KEY, JSON.stringify(arr), 'pyramid:masteredWords');
  return arr;
}

export function getVerifiedKnownChars(): Set<string> {
  try {
    const raw = safeScopedGetItem(VERIFIED_KNOWN_CHARS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markVerifiedKnownChars(chars: readonly string[]): string[] {
  const cur = getVerifiedKnownChars();
  for (const c of chars) {
    if (c && c.trim().length === 1) cur.add(c.trim());
  }
  const arr = Array.from(cur);
  safeScopedSetItem(VERIFIED_KNOWN_CHARS_KEY, JSON.stringify(arr), 'pyramid:verifiedChars');
  return arr;
}

export function getUnlockedPyramidTiers(): Set<PyramidTier> {
  try {
    const raw = safeScopedGetItem(UNLOCKED_TIERS_KEY);
    if (!raw) return new Set([1]);
    const parsed = JSON.parse(raw) as unknown;
    const s = new Set<PyramidTier>([1]);
    if (Array.isArray(parsed)) {
      for (const n of parsed) {
        if (n === 1 || n === 2 || n === 3 || n === 4) s.add(n);
      }
    }
    return s;
  } catch {
    return new Set([1]);
  }
}

export function unlockPyramidTierByDiagnostic(tier: PyramidTier): void {
  const cur = getUnlockedPyramidTiers();
  for (let t = 1; t <= tier; t++) cur.add(t as PyramidTier);
  safeScopedSetItem(UNLOCKED_TIERS_KEY, JSON.stringify(Array.from(cur)), `pyramid:unlockTier(${tier})`);
}

export interface PyramidCloudSnapshot {
  masteredWords: string[];
  verifiedChars: string[];
  unlockedTiers: PyramidTier[];
}

export function exportPyramidCloudSnapshot(): PyramidCloudSnapshot {
  return {
    masteredWords: Array.from(getMasteredPyramidWords()).slice(0, 6000),
    verifiedChars: Array.from(getVerifiedKnownChars()).slice(0, 2000),
    unlockedTiers: Array.from(getUnlockedPyramidTiers()).sort(),
  };
}

export function mergePyramidCloudSnapshots(
  a?: Partial<PyramidCloudSnapshot>,
  b?: Partial<PyramidCloudSnapshot>,
): PyramidCloudSnapshot {
  const mw = new Set<string>([...(a?.masteredWords ?? []), ...(b?.masteredWords ?? [])]);
  const vc = new Set<string>([...(a?.verifiedChars ?? []), ...(b?.verifiedChars ?? [])]);
  const ut = new Set<PyramidTier>([1, ...(a?.unlockedTiers ?? []), ...(b?.unlockedTiers ?? [])]);
  return {
    masteredWords: Array.from(mw).filter((s) => typeof s === 'string' && s.trim()).slice(0, 6000),
    verifiedChars: Array.from(vc).filter((s) => typeof s === 'string' && s.trim().length === 1).slice(0, 2000),
    unlockedTiers: Array.from(ut).filter((n): n is PyramidTier => n === 1 || n === 2 || n === 3 || n === 4).sort(),
  };
}

export function importPyramidCloudSnapshot(
  snap?: Partial<PyramidCloudSnapshot>,
  opts?: { replace?: boolean },
): void {
  if (opts?.replace) {
    safeScopedSetItem(MASTERED_WORDS_KEY, JSON.stringify((snap?.masteredWords ?? []).slice(0, 6000)), 'pyramid:importReplace');
    safeScopedSetItem(VERIFIED_KNOWN_CHARS_KEY, JSON.stringify((snap?.verifiedChars ?? []).slice(0, 2000)), 'pyramid:importReplace');
    const tiers = new Set<PyramidTier>([1, ...(snap?.unlockedTiers ?? [])]);
    safeScopedSetItem(UNLOCKED_TIERS_KEY, JSON.stringify(Array.from(tiers).sort()), 'pyramid:importReplace');
    return;
  }
  if (!snap) return;
  const merged = mergePyramidCloudSnapshots(exportPyramidCloudSnapshot(), snap);
  safeScopedSetItem(MASTERED_WORDS_KEY, JSON.stringify(merged.masteredWords), 'pyramid:importMerge');
  safeScopedSetItem(VERIFIED_KNOWN_CHARS_KEY, JSON.stringify(merged.verifiedChars), 'pyramid:importMerge');
  safeScopedSetItem(UNLOCKED_TIERS_KEY, JSON.stringify(merged.unlockedTiers), 'pyramid:importMerge');
}

export function clearPyramidLocalData(): void {
  safeScopedRemoveItem(MASTERED_WORDS_KEY, 'pyramid:clear');
  safeScopedRemoveItem(VERIFIED_KNOWN_CHARS_KEY, 'pyramid:clear');
  safeScopedRemoveItem(UNLOCKED_TIERS_KEY, 'pyramid:clear');
}

export function isPyramidUnitDone(
  unit: PyramidUnit,
  masteredWords: ReadonlySet<string>,
  verifiedChars: ReadonlySet<string>,
): boolean {
  if (unit.words.length === 0) return true;
  return unit.words.every(
    (w) => masteredWords.has(w.h) || (unit.tier === 1 && verifiedChars.has(w.h)),
  );
}

/**
 * Khóa tầng cứng Kim Tự Tháp:
 * - Tầng 1 luôn mở.
 * - Tầng T (2/3/4) chỉ mở khi 100% bài Tầng T-1 đã xong HOẶC người học đã vượt bài kiểm tra mở tầng (`unlockedTiers`).
 */
export function evaluatePyramidTierLocks(
  plan: CompiledPyramidPlan,
  masteredWords: ReadonlySet<string>,
  verifiedChars: ReadonlySet<string>,
  unlockedTiers: ReadonlySet<PyramidTier> = new Set([1]),
): Record<PyramidTier, PyramidTierLockState> {
  const byTier = new Map<PyramidTier, PyramidUnit[]>();
  for (const u of plan.units) {
    const list = byTier.get(u.tier) ?? [];
    list.push(u);
    byTier.set(u.tier, list);
  }

  const out = {} as Record<PyramidTier, PyramidTierLockState>;
  let prevTier: PyramidTier | null = null;
  for (const t of [1, 2, 3, 4] as PyramidTier[]) {
    const curUnits = byTier.get(t) ?? [];
    if (curUnits.length === 0) {
      out[t] = { tier: t, locked: false, prevTier, prevDoneUnits: 0, prevTotalUnits: 0, remainingPrevWords: 0, reasonVi: '' };
      continue;
    }
    if (prevTier === null || unlockedTiers.has(t)) {
      out[t] = { tier: t, locked: false, prevTier, prevDoneUnits: 0, prevTotalUnits: 0, remainingPrevWords: 0, reasonVi: '' };
      prevTier = t;
      continue;
    }
    const prevUnits = byTier.get(prevTier) ?? [];
    const prevDone = prevUnits.filter((u) => isPyramidUnitDone(u, masteredWords, verifiedChars)).length;
    let remainingPrevWords = 0;
    for (const u of prevUnits) {
      for (const w of u.words) {
        if (!masteredWords.has(w.h) && !(prevTier === 1 && verifiedChars.has(w.h))) {
          remainingPrevWords += 1;
        }
      }
    }
    const locked = prevDone < prevUnits.length;
    out[t] = {
      tier: t,
      locked,
      prevTier,
      prevDoneUnits: prevDone,
      prevTotalUnits: prevUnits.length,
      remainingPrevWords,
      reasonVi: locked
        ? `Cần hoàn thành hết ${remainingPrevWords} từ còn lại của Tầng ${prevTier} (${prevDone}/${prevUnits.length} bài) để mở khóa Tầng ${t} — hoặc làm Kiểm tra vượt tầng.`
        : '',
    };
    prevTier = t;
  }
  return out;
}

/**
 * Lấy đúng tập từ & chữ Hán ĐÃ DẠY lũy tiến trong Kim Tự Tháp tính đến `unitIndex` (đảm bảo 0 rò chữ lạ/từ tương lai!).
 */
export function getCumulativeTaughtPyramidContext(
  plan: CompiledPyramidPlan,
  unitIndex: number,
  extraMasteredWords: ReadonlySet<string> = new Set(),
  extraVerifiedChars: ReadonlySet<string> = new Set(),
  allSingleLookup?: ReadonlyMap<string, BandDictWord>,
): { taughtWords: BandDictWord[]; taughtChars: Set<string> } {
  const safeIdx = Math.max(1, Math.min(plan.units.length, Math.round(unitIndex || 1)));
  const taughtWords: BandDictWord[] = [];
  const seenW = new Set<string>();
  const taughtChars = new Set<string>();

  for (let i = 0; i < safeIdx; i++) {
    for (const w of plan.units[i].words) {
      if (!seenW.has(w.h)) {
        seenW.add(w.h);
        taughtWords.push(w);
      }
      for (const ch of extractHanzi(w.h)) taughtChars.add(ch);
    }
  }
  for (const ch of extraVerifiedChars) {
    taughtChars.add(ch);
    const s = allSingleLookup?.get(ch);
    if (s && !seenW.has(s.h)) {
      seenW.add(s.h);
      taughtWords.push(s);
    }
  }
  for (const h of extraMasteredWords) {
    for (const ch of extractHanzi(h)) taughtChars.add(ch);
  }
  return { taughtWords, taughtChars };
}

/** Tìm bài tiếp theo chưa học trong Kim Tự Tháp (ưu tiên bài đầu tiên thuộc tầng đang mở). */
export function findNextPyramidUnit(
  plan: CompiledPyramidPlan,
  masteredWords: ReadonlySet<string>,
  verifiedChars: ReadonlySet<string>,
): PyramidUnit | null {
  for (const u of plan.units) {
    if (!isPyramidUnitDone(u, masteredWords, verifiedChars)) {
      return u;
    }
  }
  return plan.units[0] ?? null;
}

/** Kiểm định cứng các bất biến Kim Tự Tháp (1→2→3→4+, không trộn độ dài, 0 đảo ngược chữ gốc có trong kho 1 chữ). */
export function validatePyramidPlanInvariants(plan: CompiledPyramidPlan): string[] {
  const errors: string[] = [];
  const singlePos = new Map<string, number>();
  for (let i = 0; i < plan.units.length; i++) {
    for (const w of plan.units[i].words) {
      if (wordTier(w) === 1 && !singlePos.has(w.h)) {
        singlePos.set(w.h, i);
      }
    }
  }

  let prevTier = 0;
  let seenBoundInTier: Partial<Record<PyramidTier, boolean>> = {};
  for (let i = 0; i < plan.units.length; i++) {
    const u = plan.units[i];
    if (u.words.length === 0) {
      errors.push(`U${u.unitIndex}: empty unit`);
      continue;
    }
    const tiers = new Set(u.words.map(wordTier));
    if (tiers.size > 1) {
      errors.push(`U${u.unitIndex}: mixed tiers [${Array.from(tiers).join(',')}]`);
    }
    if (u.tier < prevTier) {
      errors.push(`U${u.unitIndex}: tier inversion (${u.tier} < ${prevTier})`);
    }
    prevTier = u.tier;

    if (u.tier >= 2) {
      if (u.phase === 'bound-morpheme') {
        seenBoundInTier[u.tier] = true;
      } else if (seenBoundInTier[u.tier]) {
        errors.push(`U${u.unitIndex}: pure unit scheduled AFTER bound-morpheme unit in Tier ${u.tier}`);
      }
      for (const w of u.words) {
        for (const ch of extractHanzi(w.h)) {
          const sp = singlePos.get(ch);
          if (sp !== undefined && sp > i) {
            errors.push(`U${u.unitIndex}: compound "${w.h}" appears BEFORE 1-char root "${ch}" at U${sp + 1}`);
          }
        }
      }
    }
  }
  return errors;
}
