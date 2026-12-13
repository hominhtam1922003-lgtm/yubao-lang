import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderAppShell } from '../components/AppShell';
import { mountSentenceToneBreakdown } from '../components/SentenceToneBreakdown';
import { renderToneContourSvg } from '../components/ToneContourSvg';
import { audioService } from '../services/audioPlayer';
import {
  ALL_20_TONE_PAIRS,
  getWordSurfaceTonePair,
  pickConfusableTonePairDistractors,
  validatePinyinBreakdownInput,
} from '../services/toneBreakdown';
import { getAgeBandPolicy, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import {
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import { detectAllTones, detectSyllableTone } from '../services/duoSessionGenerator';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

interface ToneExampleGroup {
  base: string;
  items: { tone: 1 | 2 | 3 | 4 | 5; py: string; hanzi: string; vi: string }[];
}

const TONE_GROUPS: ToneExampleGroup[] = [
  {
    base: 'ma',
    items: [
      { tone: 1, py: 'mā', hanzi: '妈', vi: 'mẹ' },
      { tone: 2, py: 'má', hanzi: '麻', vi: 'tê / cây gai' },
      { tone: 3, py: 'mǎ', hanzi: '马', vi: 'con ngựa' },
      { tone: 4, py: 'mà', hanzi: '骂', vi: 'mắng' },
      { tone: 5, py: 'ma', hanzi: '吗', vi: 'không? (thanh nhẹ)' },
    ],
  },
  {
    base: 'ba',
    items: [
      { tone: 1, py: 'bā', hanzi: '八', vi: 'số 8' },
      { tone: 2, py: 'bá', hanzi: '拔', vi: 'nhổ lên' },
      { tone: 3, py: 'bǎ', hanzi: '把', vi: 'cầm / nắm' },
      { tone: 4, py: 'bà', hanzi: '爸', vi: 'bố / ba' },
      { tone: 5, py: 'ba', hanzi: '吧', vi: 'nhé / đi (thanh nhẹ)' },
    ],
  },
  {
    base: 'shi',
    items: [
      { tone: 1, py: 'shī', hanzi: '师', vi: 'thầy giáo' },
      { tone: 2, py: 'shí', hanzi: '十', vi: 'số 10' },
      { tone: 3, py: 'shǐ', hanzi: '史', vi: 'lịch sử' },
      { tone: 4, py: 'shì', hanzi: '是', vi: 'là' },
    ],
  },
  {
    base: 'yi',
    items: [
      { tone: 1, py: 'yī', hanzi: '一', vi: 'số 1' },
      { tone: 2, py: 'yí', hanzi: '姨', vi: 'dì / cô' },
      { tone: 3, py: 'yǐ', hanzi: '椅', vi: 'cái ghế' },
      { tone: 4, py: 'yì', hanzi: '亿', vi: 'một trăm triệu' },
    ],
  },
];

const SANDHI_RULES = [
  {
    title: '1. Biến điệu Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3',
    ruleVi: 'Hai thanh 3 đi liền nhau, âm đầu tự động nâng nhẹ lên thành Thanh 2 (nhưng khi viết Pinyin vẫn giữ nguyên dấu thanh 3).',
    examples: [
      { hanzi: '你好', written: 'nǐ hǎo', spoken: 'ní hǎo', approxVi: 'ní hảo', vi: 'xin chào' },
      { hanzi: '可以', written: 'kě yǐ', spoken: 'ké yǐ', approxVi: 'khớ ỷ', vi: 'có thể' },
      { hanzi: '很好', written: 'hěn hǎo', spoken: 'hén hǎo', approxVi: 'hấn hảo', vi: 'rất tốt' },
    ],
  },
  {
    title: '2. Biến điệu chữ “不” (bù → bú trước Thanh 4)',
    ruleVi: 'Chữ 不 vốn là thanh 4 (bù), nhưng đứng trước âm tiết Thanh 4 sẽ đọc thành Thanh 2 (bú) để đỡ nặng giọng.',
    examples: [
      { hanzi: '不是', written: 'bù shì', spoken: 'bú shì', approxVi: 'pú sừ', vi: 'không phải' },
      { hanzi: '不要', written: 'bù yào', spoken: 'bú yào', approxVi: 'pú iào', vi: 'không muốn / đừng' },
      { hanzi: '不错', written: 'bù cuò', spoken: 'bú cuò', approxVi: 'pú xuồ', vi: 'không tệ' },
    ],
  },
  {
    title: '3. Biến điệu chữ “一” (yī → yí trước T4 · yì trước T1/T2/T3)',
    ruleVi: 'Đứng một mình / đếm số (一、二、三) hay số thứ tự (第一) giữ yī; đứng trước thanh 4 đọc yí; đứng trước thanh 1, 2, 3 đọc yì.',
    examples: [
      { hanzi: '一个', written: 'yī gè', spoken: 'yí gè', approxVi: 'í cưa', vi: 'một cái' },
      { hanzi: '一天', written: 'yī tiān', spoken: 'yì tiān', approxVi: 'ì thiên', vi: 'một ngày' },
      { hanzi: '一起', written: 'yī qǐ', spoken: 'yì qǐ', approxVi: 'ì chỉ', vi: 'cùng nhau' },
    ],
  },
  {
    title: '4. Quy tắc Nửa thanh 3 (21 — chỉ hạ thấp, không hất đuôi lên)',
    ruleVi: 'Thanh 3 đứng trước Thanh 1, 2, 4 hoặc Thanh nhẹ chỉ cần hạ giọng xuống thấp ngắn (21), KHÔNG cần hất lên như thanh 3 đầy đủ (214) — đọc tự nhiên hơn hẳn!',
    examples: [
      { hanzi: '老师', written: 'lǎo shī (214+55)', spoken: 'lǎo(21) shī', approxVi: 'lảo(thấp) sư', vi: 'thầy / cô giáo' },
      { hanzi: '很忙', written: 'hěn máng (214+35)', spoken: 'hěn(21) máng', approxVi: 'hẩn(thấp) máng', vi: 'rất bận' },
      { hanzi: '喜欢', written: 'xǐ huan (214+•)', spoken: 'xǐ(21) huan', approxVi: 'xỉ(thấp) hoan', vi: 'thích' },
    ],
  },
];

const BREAKDOWN_PRESETS = [
  { hanzi: '你好！', pinyin: 'nǐ hǎo!', vi: 'Xin chào! (Biến điệu 3+3 → 2+3)' },
  { hanzi: '我很好。', pinyin: 'wǒ hěn hǎo.', vi: 'Tôi rất khỏe. (Chuỗi thanh 3 liên tiếp)' },
  { hanzi: '这不是我的。', pinyin: 'zhè bù shì wǒ de.', vi: 'Cái này không phải của tôi. (bù → bú)' },
  { hanzi: '一共有十个。', pinyin: 'yī gòng yǒu shí gè.', vi: 'Tổng cộng có 10 cái. (yī → yí)' },
  { hanzi: '老师很忙。', pinyin: 'lǎo shī hěn máng.', vi: 'Thầy/cô giáo rất bận. (Nửa thanh 3: 21)' },
  { hanzi: '这里有Wi-Fi吗？', pinyin: 'zhè lǐ yǒu Wi-Fi ma?', vi: 'Ở đây có Wi-Fi không? (Token Latin + 3+3)' },
  { hanzi: '我有一点儿累。', pinyin: 'wǒ yǒu yī diǎnr lèi.', vi: 'Tôi hơi mệt một chút. (Nhi hoá 儿 + 一)' },
];

interface SoundGroup {
  title: string;
  tipVi: string;
  items: { sym: string; sampleHanzi: string; samplePy: string; guideVi: string }[];
}

const INITIAL_GROUPS: SoundGroup[] = [
  {
    title: '1. Nhóm Âm Môi (b · p · m · f)',
    tipVi: 'b = "p" không bật hơi (KHÔNG rung cổ như b tiếng Việt); p = bật hơi mạnh làm bay tờ giấy!',
    items: [
      { sym: 'b', sampleHanzi: '爸', samplePy: 'bà', guideVi: '"p" không bật hơi' },
      { sym: 'p', sampleHanzi: '怕', samplePy: 'pà', guideVi: '"ph/p" bật hơi mạnh' },
      { sym: 'm', sampleHanzi: '妈', samplePy: 'mā', guideVi: 'như "m" tiếng Việt' },
      { sym: 'f', sampleHanzi: '饭', samplePy: 'fàn', guideVi: 'như "ph" tiếng Việt' },
    ],
  },
  {
    title: '2. Nhóm Đầu Lưỡi (d · t · n · l)',
    tipVi: 'd = "t" không bật hơi; t = "th" bật hơi rõ ràng.',
    items: [
      { sym: 'd', sampleHanzi: '大', samplePy: 'dà', guideVi: '"t" không bật hơi' },
      { sym: 't', sampleHanzi: '他', samplePy: 'tā', guideVi: '"th" bật hơi' },
      { sym: 'n', sampleHanzi: '你', samplePy: 'nǐ', guideVi: 'như "n" tiếng Việt' },
      { sym: 'l', sampleHanzi: '老', samplePy: 'lǎo', guideVi: 'như "l" tiếng Việt' },
    ],
  },
  {
    title: '3. Nhóm Cuống Lưỡi (g · k · h)',
    tipVi: 'g = "c/k" không bật hơi; k = "kh" bật hơi mạnh; h = hơi khàn nhẹ từ cuống họng.',
    items: [
      { sym: 'g', sampleHanzi: '哥', samplePy: 'gē', guideVi: '"c" không bật hơi' },
      { sym: 'k', sampleHanzi: '口', samplePy: 'kǒu', guideVi: '"kh" bật hơi mạnh' },
      { sym: 'h', sampleHanzi: '好', samplePy: 'hǎo', guideVi: 'giữa "h" và "kh"' },
    ],
  },
  {
    title: '4. Nhóm Mặt Lưỡi (j · q · x) — Miệng mỉm cười',
    tipVi: 'Đầu lưỡi tì sau răng dưới, miệng kéo ngang; sau j/q/x viết "u" nhưng ĐỌC LÀ "ü"!',
    items: [
      { sym: 'j', sampleHanzi: '家', samplePy: 'jiā', guideVi: '"ch" nhẹ không bật hơi' },
      { sym: 'q', sampleHanzi: '七', samplePy: 'qī', guideVi: '"ch" bật hơi mạnh' },
      { sym: 'x', sampleHanzi: '谢', samplePy: 'xiè', guideVi: '"x" nhẹ, đầu lưỡi phẳng' },
    ],
  },
  {
    title: '5. Nhóm Uốn Lưỡi (zh · ch · sh · r)',
    tipVi: 'Cong đầu lưỡi chạm vòm miệng trên (người Bắc chú ý không đọc dẹt thành z/c/s!).',
    items: [
      { sym: 'zh', sampleHanzi: '中', samplePy: 'zhōng', guideVi: '"tr" uốn lưỡi không bật hơi' },
      { sym: 'ch', sampleHanzi: '吃', samplePy: 'chī', guideVi: '"tr" uốn lưỡi bật hơi mạnh' },
      { sym: 'sh', sampleHanzi: '书', samplePy: 'shū', guideVi: '"s" cong lưỡi' },
      { sym: 'r', sampleHanzi: '人', samplePy: 'rén', guideVi: '"r/gi" cong lưỡi êm' },
    ],
  },
  {
    title: '6. Nhóm Đầu Răng (z · c · s)',
    tipVi: 'Đầu lưỡi thẳng chạm mặt sau răng cửa trên, KHÔNG uốn lưỡi.',
    items: [
      { sym: 'z', sampleHanzi: '早', samplePy: 'zǎo', guideVi: '"ch/tr" thẳng lưỡi' },
      { sym: 'c', sampleHanzi: '菜', samplePy: 'cài', guideVi: '"x/ch" bật hơi mạnh' },
      { sym: 's', sampleHanzi: '三', samplePy: 'sān', guideVi: '"x" sắc gọn' },
    ],
  },
];

// ĐỦ 35 VẬN MẪU + 16 ÂM TIẾT CHỈNH THỂ
const FINAL_GROUPS: SoundGroup[] = [
  {
    title: 'Vận mẫu đơn (6) & âm uốn lưỡi er',
    tipVi: 'Chú ý: "e" đọc gần như "ơ sâu"; "ü" tròn môi đọc chữ "i"; "i" sau zh/ch/sh/r/z/c/s đọc như "ư"!',
    items: [
      { sym: 'a', sampleHanzi: '啊', samplePy: 'ā', guideVi: 'a mở rộng' },
      { sym: 'o', sampleHanzi: '我', samplePy: 'wǒ', guideVi: 'ua / ô tròn môi' },
      { sym: 'e', sampleHanzi: '喝', samplePy: 'hē', guideVi: 'ơ sâu kéo nhẹ' },
      { sym: 'i', sampleHanzi: '一', samplePy: 'yī', guideVi: 'i (sau zh..s đọc ư)' },
      { sym: 'u', sampleHanzi: '五', samplePy: 'wǔ', guideVi: 'u tròn môi' },
      { sym: 'ü', sampleHanzi: '女', samplePy: 'nǚ', guideVi: 'tròn môi đọc "i"' },
      { sym: 'er', sampleHanzi: '二', samplePy: 'èr', guideVi: 'ơ cong lưỡi (nhi hóa)' },
    ],
  },
  {
    title: 'Vận mẫu kép phổ biến (13)',
    tipVi: 'Đọc lướt mượt từ nguyên âm trước sang nguyên âm sau.',
    items: [
      { sym: 'ai', sampleHanzi: '爱', samplePy: 'ài', guideVi: 'ai' },
      { sym: 'ei', sampleHanzi: '杯', samplePy: 'bēi', guideVi: 'ây' },
      { sym: 'ao', sampleHanzi: '好', samplePy: 'hǎo', guideVi: 'ao' },
      { sym: 'ou', sampleHanzi: '口', samplePy: 'kǒu', guideVi: 'âu' },
      { sym: 'ia', sampleHanzi: '家', samplePy: 'jiā', guideVi: 'i-a' },
      { sym: 'ie', sampleHanzi: '谢', samplePy: 'xiè', guideVi: 'i-ê' },
      { sym: 'iao', sampleHanzi: '小', samplePy: 'xiǎo', guideVi: 'i-ao' },
      { sym: 'iu', sampleHanzi: '六', samplePy: 'liù', guideVi: 'i-âu (viết tắt iou)' },
      { sym: 'ua', sampleHanzi: '花', samplePy: 'huā', guideVi: 'u-a' },
      { sym: 'uo', sampleHanzi: '国', samplePy: 'guó', guideVi: 'u-ô' },
      { sym: 'uai', sampleHanzi: '快', samplePy: 'kuài', guideVi: 'oai' },
      { sym: 'ui', sampleHanzi: '水', samplePy: 'shuǐ', guideVi: 'uây (viết tắt uei)' },
      { sym: 'üe', sampleHanzi: '月', samplePy: 'yuè', guideVi: 'uy-ê' },
    ],
  },
  {
    title: 'Vận mẫu mũi trước -n & mũi sau -ng (15)',
    tipVi: 'Đuôi -n đầu lưỡi chạm lợi trên (gọn); đuôi -ng mở cuống họng vang hơn.',
    items: [
      { sym: 'an', sampleHanzi: '看', samplePy: 'kàn', guideVi: 'an' },
      { sym: 'en', sampleHanzi: '门', samplePy: 'mén', guideVi: 'ân' },
      { sym: 'in', sampleHanzi: '新', samplePy: 'xīn', guideVi: 'in' },
      { sym: 'un', sampleHanzi: '春', samplePy: 'chūn', guideVi: 'uân (viết tắt uen)' },
      { sym: 'ün', sampleHanzi: '云', samplePy: 'yún', guideVi: 'uyn' },
      { sym: 'ian', sampleHanzi: '天', samplePy: 'tiān', guideVi: 'i-en (không đọc ian!)' },
      { sym: 'uan', sampleHanzi: '关', samplePy: 'guān', guideVi: 'oan' },
      { sym: 'üan', sampleHanzi: '远', samplePy: 'yuǎn', guideVi: 'uyên' },
      { sym: 'ang', sampleHanzi: '忙', samplePy: 'máng', guideVi: 'ang' },
      { sym: 'eng', sampleHanzi: '冷', samplePy: 'lěng', guideVi: 'âng' },
      { sym: 'ing', sampleHanzi: '听', samplePy: 'tīng', guideVi: 'ing' },
      { sym: 'ong', sampleHanzi: '东', samplePy: 'dōng', guideVi: 'ung' },
      { sym: 'iang', sampleHanzi: '想', samplePy: 'xiǎng', guideVi: 'i-ang' },
      { sym: 'uang', sampleHanzi: '黄', samplePy: 'huáng', guideVi: 'oang' },
      { sym: 'iong', sampleHanzi: '熊', samplePy: 'xióng', guideVi: 'i-ung' },
    ],
  },
];

const WHOLE_SYLLABLES = [
  { py: 'zhī', hanzi: '知', tip: 'i đọc ư, cong lưỡi' },
  { py: 'chī', hanzi: '吃', tip: 'bật hơi, cong lưỡi' },
  { py: 'shī', hanzi: '师', tip: 'cong lưỡi' },
  { py: 'rì', hanzi: '日', tip: 'cong lưỡi êm' },
  { py: 'zì', hanzi: '字', tip: 'thẳng lưỡi' },
  { py: 'cì', hanzi: '次', tip: 'bật hơi thẳng lưỡi' },
  { py: 'sì', hanzi: '四', tip: 'x sắc gọn' },
  { py: 'yī', hanzi: '一', tip: 'như i' },
  { py: 'wǔ', hanzi: '五', tip: 'như u' },
  { py: 'yú', hanzi: '鱼', tip: 'đọc là ü!' },
  { py: 'yè', hanzi: '夜', tip: 'i-ê' },
  { py: 'yuè', hanzi: '月', tip: 'uy-ê' },
  { py: 'yuán', hanzi: '元', tip: 'uyên' },
  { py: 'yīn', hanzi: '音', tip: 'in' },
  { py: 'yún', hanzi: '云', tip: 'uyn' },
  { py: 'yīng', hanzi: '英', tip: 'ing' },
];

// 8 BỘ CẶP ÂM TỐI THIỂU DỄ NHẦM NHẤT CHO NGƯỜI VIỆT
const VIET_MINIMAL_PAIRS = [
  {
    id: 'bp',
    title: 'b vs p (Không bật hơi / Bật hơi)',
    tipVi: 'Đưa tay trước miệng: "b" không có luồng gió, "p" có luồng gió thổi mạnh vào lòng bàn tay!',
    a: { py: 'bà', hanzi: '爸', vi: 'bố' },
    b: { py: 'pà', hanzi: '怕', vi: 'sợ' },
  },
  {
    id: 'dt',
    title: 'd vs t (Không bật hơi / Bật hơi)',
    tipVi: '"d" đọc như t nhẹ không gió; "t" đọc như th bật hơi mạnh.',
    a: { py: 'dà', hanzi: '大', vi: 'to lớn' },
    b: { py: 'tà', hanzi: '踏', vi: 'giẫm / bước' },
  },
  {
    id: 'gk',
    title: 'g vs k (Cuống lưỡi)',
    tipVi: '"g" giống c/k không bật hơi; "k" giống kh bật mạnh từ cổ họng.',
    a: { py: 'gē', hanzi: '哥', vi: 'anh trai' },
    b: { py: 'kē', hanzi: '科', vi: 'khoa học' },
  },
  {
    id: 'zhz',
    title: 'zh vs z (Cong lưỡi / Thẳng lưỡi)',
    tipVi: 'Lỗi số 1 của người miền Bắc: "zh" phải cong đầu lưỡi lên vòm miệng, "z" để lưỡi thẳng sau răng!',
    a: { py: 'zhī', hanzi: '知', vi: 'biết' },
    b: { py: 'zī', hanzi: '资', vi: 'tư liệu' },
  },
  {
    id: 'chc',
    title: 'ch vs c (Bật hơi cong / thẳng lưỡi)',
    tipVi: 'Cả hai đều bật hơi mạnh, chỉ khác vị trí cong đầu lưỡi (ch) vs thẳng lưỡi (c).',
    a: { py: 'chī', hanzi: '吃', vi: 'ăn' },
    b: { py: 'cī', hanzi: '疵', vi: 'khuyết điểm' },
  },
  {
    id: 'jq',
    title: 'j vs q (Mặt lưỡi không / có bật hơi)',
    tipVi: 'Miệng kéo ngang như cười: "j" êm không gió, "q" xì hơi bật mạnh.',
    a: { py: 'jī', hanzi: '鸡', vi: 'con gà' },
    b: { py: 'qī', hanzi: '七', vi: 'số 7' },
  },
  {
    id: 'xsh',
    title: 'x vs sh (Miệng cười / Cong lưỡi)',
    tipVi: '"x" đầu lưỡi đặt dưới răng cửa dưới, miệng cười; "sh" cong lưỡi lên trên.',
    a: { py: 'xī', hanzi: '西', vi: 'phía tây' },
    b: { py: 'shī', hanzi: '师', vi: 'thầy giáo' },
  },
  {
    id: 'u-v',
    title: 'u vs ü (Tròn môi sâu / Tròn môi đọc "i")',
    tipVi: 'Giữ nguyên khẩu hình chu môi chữ "u" nhưng phát ra tiếng "i" → bạn sẽ đọc chuẩn "ü"!',
    a: { py: 'lù', hanzi: '路', vi: 'con đường' },
    b: { py: 'lǜ', hanzi: '绿', vi: 'màu xanh lục' },
  },
];

export async function renderPinyinLabScreen(root: HTMLElement): Promise<() => void> {
  const loadErrors: ContentLoadFailure[] = [];
  const [progress, settings, w1, w2] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    withContentFallback('PinyinLabScreen', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
    withContentFallback('PinyinLabScreen', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
  ]);
  const allWords = [...w1, ...w2];
  const wordByHanzi = new Map(allWords.map((w) => [w.hanzi, w]));

  const playSample = (hanzi: string, rate = 0.92) => {
    stopLangSpeech();
    const found = wordByHanzi.get(hanzi);
    if (found?.audio) {
      void audioService.play(found.audio, rate).then((ok) => {
        if (!ok) speakChineseTts(hanzi, rate);
      });
      return;
    }
    speakChineseTts(hanzi, rate);
  };

  const body = renderAppShell({
    root,
    progress,
    settings,
  });

  // Lỗi 4: Khoá Lab lý thuyết "Pinyin & Thanh điệu" khỏi nhóm Mầm non 4–6 tuổi
  const agePolicy = getAgeBandPolicy(resolveEffectiveAgeBand(settings));
  if (!agePolicy.allowTheoryLabs) {
    body.innerHTML = `
      <section class="clay-card" data-preschool-lab-locked="pinyin-lab" style="padding:32px 24px;text-align:center;max-width:540px;margin:20px auto 0;">
        <div style="margin-bottom:10px;"><span class="yw-room-pill">Dành cho từ 7 tuổi trở lên</span></div>
        <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:var(--ac-ink);">Phòng Pinyin &amp; Thanh điệu đang tạm ẩn cho bé 4–6 tuổi</h1>
        <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
          Ở độ tuổi 4–6, bé học phát âm tự nhiên qua nghe tiếng và chạm hình lớn trên Lộ trình, chưa cần học bảng ghép vần Pinyin hay quy tắc biến điệu lý thuyết.
        </p>
        <a href="#/path" class="btn btn-comm">Quay về Lộ trình học của bé →</a>
      </section>
    `;
    return () => {
      stopLangSpeech();
      audioService.stop();
    };
  }

  let tab: 'tones' | 'chart' | 'minimal' | 'tone-pairs' | 'breakdown' | 'quiz' = 'tones';
  let toneGroupIdx = 0;
  let activeSymbol = 'b';
  let breakdownPresetIdx = 0;
  let breakdownError = '';
  let customHanzi = BREAKDOWN_PRESETS[0].hanzi;
  let customPinyin = BREAKDOWN_PRESETS[0].pinyin;
  let draftHanzi = customHanzi;
  let draftPinyin = customPinyin;
  let customVi = BREAKDOWN_PRESETS[0].vi;
  let breakdownCleanup: (() => void) | null = null;

  // Minimal Pairs quiz
  let mpQuiz: { pair: (typeof VIET_MINIMAL_PAIRS)[number]; pickTarget: 'a' | 'b' }[] = [];
  let mpIdx = 0;
  let mpScore = 0;
  let mpAnswered: { picked: 'a' | 'b'; ok: boolean } | null = null;
  let mpDone = false;

  // Tone Pairs quiz (2 âm tiết dùng 100% audio MP3 thật!)
  const twoSylEligible = allWords.filter((w) => w.audio && detectAllTones(w.pinyin).length === 2);
  let tpQuiz: { word: WordItem; pair: string; options: string[] }[] = [];
  let tpIdx = 0;
  let tpScore = 0;
  let tpAnswered: { picked: string; ok: boolean } | null = null;
  let tpDone = false;
  let tpXpAwarded = 0;
  let tpCoins = 0;

  // Single Tone quiz (10 câu, gồm cả thanh nhẹ!)
  const toneEligible = allWords.filter((w) => Boolean(w.audio) && Boolean(w.pinyin));
  let quizItems: { word: WordItem; tone: 1 | 2 | 3 | 4 | 5 }[] = [];
  let quizIdx = 0;
  let quizScore = 0;
  let quizAnswered: { picked: number; ok: boolean } | null = null;
  let quizDone = false;
  let quizCoins = 0;
  let quizXpAwarded = 0;
  let disposed = false;

  const scheduleAfter = (fn: () => void, ms: number) => {
    window.setTimeout(() => {
      if (!disposed) fn();
    }, ms);
  };

  const startMinimalQuiz = () => {
    const seed = Date.now() % 10000;
    mpQuiz = shuffleWithSeed(VIET_MINIMAL_PAIRS, seed).map((pair, i) => ({
      pair,
      pickTarget: (seed + i) % 2 === 0 ? 'a' : 'b',
    }));
    mpIdx = 0;
    mpScore = 0;
    mpAnswered = null;
    mpDone = false;
    render();
    const first = mpQuiz[0];
    if (first) scheduleAfter(() => playSample(first.pair[first.pickTarget].hanzi, 0.88), 220);
  };

  const startTonePairsQuiz = () => {
    const seed = Date.now() % 10000;
    tpQuiz = shuffleWithSeed(twoSylEligible, seed)
      .slice(0, 8)
      .map((w, i) => {
        const surfacePair = getWordSurfaceTonePair(w);
        const [a, b] = detectAllTones(w.pinyin);
        const fallbackPair = `${a}-${b}`;
        const pair =
          surfacePair && ALL_20_TONE_PAIRS.includes(surfacePair)
            ? surfacePair
            : ALL_20_TONE_PAIRS.includes(fallbackPair)
              ? fallbackPair
              : '2-3';
        const others = pickConfusableTonePairDistractors(pair, seed + i * 19);
        return { word: w, pair, options: shuffleWithSeed([pair, ...others], seed + i * 31) };
      });
    tpIdx = 0;
    tpScore = 0;
    tpAnswered = null;
    tpDone = false;
    tpXpAwarded = 0;
    tpCoins = 0;
    tab = 'tone-pairs';
    render();
    if (tpQuiz[0]) {
      scheduleAfter(() => {
        if (tpQuiz[0].word.audio) {
          void audioService.play(tpQuiz[0].word.audio, 0.95).then((ok) => {
            if (!ok && !disposed) speakChineseTts(tpQuiz[0].word.hanzi, 0.92);
          });
        } else {
          speakChineseTts(tpQuiz[0].word.hanzi, 0.92);
        }
      }, 220);
    }
  };

  const startQuiz = () => {
    quizItems = shuffleWithSeed(toneEligible, Date.now() % 100000)
      .slice(0, 10)
      .map((w) => {
        const firstTok = w.pinyin.trim().split(/\s+/)[0] ?? '';
        return { word: w, tone: detectSyllableTone(firstTok) };
      });
    quizIdx = 0;
    quizScore = 0;
    quizAnswered = null;
    quizDone = false;
    quizCoins = 0;
    quizXpAwarded = 0;
    tab = 'quiz';
    render();
    if (quizItems[0]) {
      scheduleAfter(() => {
        if (quizItems[0].word.audio) {
          void audioService.play(quizItems[0].word.audio, 0.95).then((ok) => {
            if (!ok && !disposed) speakChineseTts(quizItems[0].word.hanzi, 0.92);
          });
        } else {
          speakChineseTts(quizItems[0].word.hanzi, 0.92);
        }
      }, 220);
    }
  };

  const render = () => {
    const grp = TONE_GROUPS[toneGroupIdx] ?? TONE_GROUPS[0];
    const toneMeta: Record<1 | 2 | 3 | 4 | 5, { name: string; pitch: string; desc: string; svg: string; bg: string }> = {
      1: {
        name: 'Thanh 1 (ˉ)',
        pitch: 'Cao bằng · 5→5',
        desc: 'Đọc cao, đều, kéo dài ngang như nốt La cao.',
        bg: '#FFF1F2',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M8 9 L76 9" stroke="#E11D48" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      2: {
        name: 'Thanh 2 (ˊ)',
        pitch: 'Đi lên · 3→5',
        desc: 'Lên nhanh dứt khoát từ giữa giọng (gần dấu sắc).',
        bg: '#FEF3C7',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M10 26 L74 8" stroke="#D97706" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      3: {
        name: 'Thanh 3 (ˇ)',
        pitch: 'Trầm · 2→1(→4)',
        desc: 'Trong giao tiếp thực tế 80% đọc nửa thanh trầm thấp 21 gọn!',
        bg: '#ECFDF5',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M8 14 Q38 32 76 11" stroke="#059669" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      4: {
        name: 'Thanh 4 (ˋ)',
        pitch: 'Dốc xuống · 5→1',
        desc: 'Rơi mạnh, ngắn và dứt khoát từ cao xuống thấp.',
        bg: '#EFF6FF',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M10 8 L74 27" stroke="#2563EB" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      5: {
        name: 'Thanh nhẹ',
        pitch: 'Ngắn · Nhẹ · Không dấu',
        desc: 'Đọc thật nhẹ, ngắn nửa nhịp, không nhấn mạnh (吗, 吧, 的, 了).',
        bg: '#F1F5F9',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><circle cx="42" cy="17" r="6" fill="#64748B"/></svg>',
      },
    };

    const matchedWords = allWords
      .filter((w) => {
        const clean = w.pinyin
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/ü/g, 'v');
        const symNorm = activeSymbol === 'ü' ? 'v' : activeSymbol;
        return clean.split(/\s+/).some((tok) => tok.startsWith(symNorm) || tok.includes(symNorm));
      })
      .slice(0, 6);

    let mainHtml = '';

    if (tab === 'tones') {
      mainHtml = `
        <section class="clay-card" style="padding:20px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <div>
              <h2 style="margin:0;font-size:19px;">Sơ đồ 4 Thanh Điệu + Thanh Nhẹ Tiếng Trung</h2>
              <div style="font-size:13px;color:var(--ac-muted);">Bấm từng thẻ để nghe sự khác biệt cao độ và nghĩa khi đổi thanh điệu!</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${TONE_GROUPS.map(
                (g, i) => `
                  <button type="button" class="btn btn-sm ${toneGroupIdx === i ? 'btn-comm' : 'btn-soft'}" data-tone-grp="${i}">
                    Âm “${g.base}”
                  </button>
                `,
              ).join('')}
            </div>
          </div>

          <div class="yw-tone-grid" style="grid-template-columns:repeat(auto-fit,minmax(165px,1fr));">
            ${grp.items
              .map((it) => {
                const m = toneMeta[it.tone];
                return `
                  <button type="button" class="yw-tone-card" data-tone-hear="${escapeHtml(it.hanzi)}" style="background:${m.bg};">
                    ${m.svg}
                    <div style="font-size:12px;font-weight:900;">${m.name}</div>
                    <div style="font-size:11px;color:var(--ac-muted);font-weight:700;">${m.pitch}</div>
                    <div class="pinyin" style="font-size:20px;font-weight:900;">${colorizeTonePinyin(it.py)}</div>
                    <div class="hanzi" style="font-size:30px;font-weight:900;">${escapeHtml(it.hanzi)}</div>
                    <div style="font-size:12.5px;font-weight:800;">${escapeHtml(it.vi)}</div>
                    <div style="font-size:11px;color:var(--ac-muted);line-height:1.3;">${m.desc}</div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>

        <!-- 4 Quy tắc Biến điệu (Tone Sandhi) bắt buộc — gồm Nửa thanh 3 (YL-142) -->
        <section class="clay-card" style="padding:20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
            <h2 style="margin:0;font-size:19px;">4 Quy Tắc Biến Điệu Sống Còn (Tone Sandhi)</h2>
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ac-muted);font-weight:700;">
              Nửa thanh 3: ${renderToneContourSvg('21', { width: 38, height: 24, showColor: false })}
            </span>
          </div>
          <div style="font-size:13px;color:var(--ac-muted);margin-bottom:14px;">Người bản xứ luôn đọc biến điệu tự động — chạm từng ví dụ để nghe cách đọc chuẩn thực tế!</div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${SANDHI_RULES.map(
              (r) => `
              <div style="padding:14px 16px;border-radius:16px;background:#FFF9F0;border:2px solid #E5D5BE;">
                <div style="font-weight:900;font-size:15px;color:#9A3412;margin-bottom:4px;">${escapeHtml(r.title)}</div>
                <div style="font-size:13px;color:var(--ac-muted);margin-bottom:10px;">${escapeHtml(r.ruleVi)}</div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;">
                  ${r.examples
                    .map(
                      (ex) => `
                      <button type="button" class="yw-match-card" data-tone-hear="${escapeHtml(ex.hanzi)}" style="min-height:86px;padding:10px 12px;gap:3px;">
                        <span class="hanzi" style="font-size:24px;font-weight:700;">${escapeHtml(ex.hanzi)}</span>
                        <span style="font-size:12.5px;font-family:var(--ac-font-pinyin);"><span style="opacity:0.55;text-decoration:line-through;">${escapeHtml(ex.written)}</span> → <strong style="color:var(--ac-brand-deep);">${escapeHtml(ex.spoken)}</strong></span>
                        <span style="font-size:11.5px;font-weight:700;color:#0F766E;background:rgba(15,118,110,0.09);padding:2px 8px;border-radius:999px;">Đọc Việt: ${escapeHtml(ex.approxVi)}</span>
                        <span style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(ex.vi)}</span>
                      </button>
                    `,
                    )
                    .join('')}
                </div>
              </div>
            `,
            ).join('')}
          </div>
        </section>
      `;
    } else if (tab === 'chart') {
      const renderGroups = (groups: SoundGroup[]) =>
        groups
          .map(
            (g) => `
          <div style="margin-bottom:16px;">
            <div style="font-weight:900;font-size:15px;margin-bottom:3px;">${escapeHtml(g.title)}</div>
            <div style="font-size:12.5px;color:var(--ac-muted);margin-bottom:8px;">Mẹo: ${escapeHtml(g.tipVi)}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px;">
              ${g.items
                .map(
                  (it) => `
                  <button type="button" class="yw-match-card ${activeSymbol === it.sym ? 'is-selected' : ''}" data-py-sym="${escapeHtml(it.sym)}" data-py-hanzi="${escapeHtml(it.sampleHanzi)}" style="min-height:74px;padding:8px 10px;">
                    <span style="font-size:19px;font-weight:900;color:#1D4ED8;">${escapeHtml(it.sym)}</span>
                    <span class="hanzi" style="font-size:18px;">${escapeHtml(it.sampleHanzi)} <span class="pinyin" style="font-size:12px;">(${colorizeTonePinyin(it.samplePy)})</span></span>
                    <span style="font-size:11px;color:var(--ac-muted);line-height:1.25;">${escapeHtml(it.guideVi)}</span>
                  </button>
                `,
                )
                .join('')}
            </div>
          </div>
        `,
          )
          .join('');

      mainHtml = `
        <section class="clay-card" style="padding:20px;margin-bottom:16px;">
          <h2 style="margin:0 0 12px;font-size:19px;">21 Thanh Mẫu (Phụ âm đầu)</h2>
          ${renderGroups(INITIAL_GROUPS)}
          <h2 style="margin:18px 0 12px;font-size:19px;">Đủ 35 Vận Mẫu (Nguyên âm & Vần mũi)</h2>
          ${renderGroups(FINAL_GROUPS)}
          <h2 style="margin:18px 0 10px;font-size:19px;">16 Âm Tiết Chỉnh Thể (Đọc nguyên khối, không đánh vần)</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;">
            ${WHOLE_SYLLABLES.map(
              (ws) => `
              <button type="button" class="yw-match-card" data-tone-hear="${escapeHtml(ws.hanzi)}" style="min-height:66px;padding:6px;">
                <span class="pinyin" style="font-size:15px;font-weight:900;">${colorizeTonePinyin(ws.py)}</span>
                <span class="hanzi" style="font-size:20px;">${escapeHtml(ws.hanzi)}</span>
                <span style="font-size:10.5px;color:var(--ac-muted);">${escapeHtml(ws.tip)}</span>
              </button>
            `,
            ).join('')}
          </div>
        </section>

        ${
          matchedWords.length > 0
            ? `<section class="clay-card" style="padding:18px;">
                <h3 style="margin:0 0 10px;font-size:16px;">Từ mẫu trong giáo trình có âm “${escapeHtml(activeSymbol)}” (chạm để nghe):</h3>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;">
                  ${matchedWords
                    .map(
                      (w) => `
                      <button type="button" class="yw-match-card" data-tone-hear="${escapeHtml(w.hanzi)}" style="min-height:64px;padding:8px 10px;">
                        <span class="pinyin" style="font-size:13px;">${colorizeTonePinyin(w.pinyin)}</span>
                        <span class="hanzi" style="font-size:21px;">${escapeHtml(w.hanzi)}</span>
                        <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(w.meaningVi)}</span>
                      </button>
                    `,
                    )
                    .join('')}
                </div>
              </section>`
            : ''
        }
      `;
    } else if (tab === 'minimal') {
      const drillHtml =
        mpQuiz.length > 0
          ? mpDone
            ? `<div style="padding:18px;border-radius:16px;background:#ECFDF5;border:2px solid #16A34A;text-align:center;margin-bottom:16px;">
                <h3 style="margin:0 0 8px;">Hoàn thành Luyện Cặp Âm Việt! Đúng ${mpScore}/${mpQuiz.length} câu</h3>
                <button type="button" class="btn btn-sm btn-comm" data-py-start-mp>↻ Luyện lại 8 cặp âm</button>
              </div>`
            : (() => {
                const cur = mpQuiz[mpIdx];
                const target = cur.pair[cur.pickTarget];
                return `
                  <div style="padding:18px;border-radius:18px;background:#FEF3C7;border:2px solid #D97706;margin-bottom:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
                      <span class="yw-room-pill" style="background:#B45309;">CẶP ÂM ${mpIdx + 1}/${mpQuiz.length} · ${escapeHtml(cur.pair.title)}</span>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-weight:900;color:#92400E;">Đúng: ${mpScore}</span>
                        <button type="button" class="btn btn-sm btn-soft" data-py-exit-mp>Thoát luyện tai</button>
                      </div>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                      <button type="button" class="btn btn-listen" data-tone-hear="${escapeHtml(target.hanzi)}">${UI_STROKE_ICONS.soundOn} Nghe âm bí ẩn</button>
                      <button type="button" class="btn btn-soft" data-tone-hear-slow="${escapeHtml(target.hanzi)}">Nghe chậm</button>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
                      ${(['a', 'b'] as const)
                        .map((side) => {
                          const it = cur.pair[side];
                          return `
                            <button type="button" class="yw-match-card ${mpAnswered && side === cur.pickTarget ? 'is-selected' : mpAnswered && mpAnswered.picked === side && !mpAnswered.ok ? 'is-wrong' : ''}" data-py-mp-pick="${side}" ${mpAnswered ? 'disabled' : ''}>
                              <span class="pinyin" style="font-size:20px;font-weight:900;">${colorizeTonePinyin(it.py)}</span>
                              <span class="hanzi" style="font-size:26px;">${escapeHtml(it.hanzi)}</span>
                              <span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(it.vi)}</span>
                            </button>
                          `;
                        })
                        .join('')}
                    </div>
                    ${
                      mpAnswered
                        ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;font-weight:700;">
                            <span>${mpAnswered.ok ? 'Chuẩn tai!' : 'Mẹo phân biệt:'} ${escapeHtml(cur.pair.tipVi)}</span>
                            <button type="button" class="btn btn-sm btn-comm" data-py-mp-next>${mpIdx + 1 >= mpQuiz.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                          </div>`
                        : ''
                    }
                  </div>
                `;
              })()
          : `<div style="margin-bottom:14px;display:flex;justify-content:flex-end;">
              <button type="button" class="btn btn-comm" data-py-start-mp>${UI_STROKE_ICONS.soundOn} Bắt đầu 8 câu Luyện Tai Cặp Âm Việt →</button>
            </div>`;

      const isMpDrillActive = mpQuiz.length > 0 && !mpDone;
      mainHtml = `
        ${drillHtml}
        ${
          isMpDrillActive
            ? ''
            : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px;">
          ${VIET_MINIMAL_PAIRS.map(
            (p) => `
            <article class="clay-card" style="padding:14px 16px;">
              <h3 style="margin:0 0 6px;font-size:15px;color:#1E40AF;">${escapeHtml(p.title)}</h3>
              <p style="margin:0 0 10px;font-size:12.5px;color:var(--ac-muted);">${escapeHtml(p.tipVi)}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                ${[p.a, p.b]
                  .map(
                    (it) => `
                    <button type="button" class="yw-match-card" data-tone-hear="${escapeHtml(it.hanzi)}" style="min-height:66px;padding:6px;">
                      <span class="pinyin" style="font-size:16px;font-weight:900;">${colorizeTonePinyin(it.py)}</span>
                      <span class="hanzi" style="font-size:22px;">${escapeHtml(formatHanziForDisplay(it.hanzi))}</span>
                      <span style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(it.vi)}</span>
                    </button>
                  `,
                  )
                  .join('')}
              </div>
            </article>
          `,
          ).join('')}
        </div>`
        }
      `;
    } else if (tab === 'tone-pairs') {
      if (tpQuiz.length === 0) {
        mainHtml = `
          <section class="clay-card" style="padding:26px;text-align:center;">
            <h2 style="margin:0 0 8px;">Luyện 20 Cặp Thanh Điệu (2 Âm Tiết Thực Chiến)</h2>
            <p style="color:var(--ac-muted);margin:0 0 16px;">Dùng file MP3 luyện nghe từ giáo trình — luyện tai nghe tổ hợp 2 thanh điệu liên tiếp (T1+T2, T3+T4, Thanh nhẹ...).</p>
            <button type="button" class="btn btn-comm" data-py-start-tp>Bắt đầu 8 câu Cặp Thanh Điệu →</button>
          </section>
        `;
      } else if (tpDone) {
        mainHtml = `
          <section class="clay-card" style="padding:28px;text-align:center;max-width:540px;margin:0 auto;">
            <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành</span></div>
            <h2 style="margin:0 0 8px;font-size:21px;">Hoàn thành Luyện Cặp Thanh Điệu · Đúng ${tpScore}/${tpQuiz.length}</h2>
            <p data-lab-xp-summary style="font-size:15.5px;font-weight:700;color:var(--ac-ink-2);margin:0 0 14px;">+${tpXpAwarded} XP${tpCoins > 0 ? ` · +${tpCoins} Ngọc` : ''}</p>
            <button type="button" class="btn btn-comm" data-py-start-tp>Luyện thêm 8 cặp mới</button>
          </section>
        `;
      } else {
        const cur = tpQuiz[tpIdx];
        const toneLabel = (p: string) =>
          p
            .split('-')
            .map((n) => (n === '5' ? 'Nhẹ' : `T${n}`))
            .join(' + ');
        mainHtml = `
          <section class="clay-card" style="padding:22px;max-width:620px;margin:0 auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <span class="yw-room-pill" style="background:#0284C7;">CẶP THANH ${tpIdx + 1}/${tpQuiz.length}</span>
              <span style="font-weight:900;color:#15803D;">Đúng: ${tpScore}</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:16px;">
              <button type="button" class="btn btn-listen" data-tp-play="1">${UI_STROKE_ICONS.soundOn} Nghe chuẩn</button>
              <button type="button" class="btn btn-soft" data-tp-play="0.72">Nghe chậm</button>
              <div class="yw-transcript-box">
                ${tpAnswered ? `<div class="pinyin" style="font-size:15px;font-weight:800;">${colorizeTonePinyin(cur.word.pinyin)}</div>` : `<div data-tp-pinyin-hidden style="font-size:12.5px;font-weight:700;color:var(--ac-muted);">Nghe kỹ cặp thanh điệu (ẩn Pinyin trước khi chọn)</div>`}
                <div class="hanzi" style="font-size:28px;font-weight:900;">${escapeHtml(formatHanziForDisplay(cur.word.hanzi))}</div>
                <div style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(cur.word.meaningVi)}</div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
              ${cur.options
                .map(
                  (opt) => `
                  <button type="button" class="yw-match-card ${tpAnswered && opt === cur.pair ? 'is-selected' : tpAnswered && tpAnswered.picked === opt && !tpAnswered.ok ? 'is-wrong' : ''}" data-tp-pick="${escapeHtml(opt)}" ${tpAnswered ? 'disabled' : ''}>
                    <strong style="font-size:18px;">${escapeHtml(toneLabel(opt))}</strong>
                  </button>
                `,
                )
                .join('')}
            </div>
            ${
              tpAnswered
                ? `<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;font-weight:800;">
                    <span>${tpAnswered.ok ? 'Chuẩn xác!' : 'Đáp án:'} ${escapeHtml(cur.word.hanzi)} (${escapeHtml(cur.word.pinyin)}) = ${escapeHtml(toneLabel(cur.pair))}</span>
                    <button type="button" class="btn btn-sm btn-comm" data-tp-next>${tpIdx + 1 >= tpQuiz.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                  </div>`
                : ''
            }
          </section>
        `;
      }
    } else if (tab === 'breakdown') {
      mainHtml = `
        <section class="clay-card" style="padding:20px;">
          <div style="margin-bottom:12px;">
            <h2 style="margin:0 0 4px;font-size:19px;color:var(--ac-ink);">Bóc câu theo âm tiết & đường cao độ (5 bậc Triệu Nguyên Nhậm)</h2>
            <div style="font-size:13px;color:var(--ac-muted);">Chọn nhanh câu mẫu phủ đủ 4 quy tắc biến điệu (kể cả nửa thanh 3) hoặc nhập câu Hán tự bất kỳ để nghe chậm giữ cao độ.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            ${BREAKDOWN_PRESETS.map(
              (p, i) => `
              <button type="button" class="btn btn-sm ${breakdownPresetIdx === i ? 'btn-comm' : 'btn-soft'}" data-py-bd-preset="${i}" lang="zh-Hans">
                ${escapeHtml(p.hanzi)}
              </button>
            `,
            ).join('')}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-bottom:10px;">
            <input type="text" data-py-bd-hanzi value="${escapeHtml(draftHanzi)}" placeholder="Nhập câu Hán tự (vd: 老师很忙)" lang="zh-Hans" style="padding:8px 12px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;" />
            <input type="text" data-py-bd-pinyin value="${escapeHtml(draftPinyin)}" placeholder="Pinyin (để trống sẽ tự suy)" style="padding:8px 12px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;" />
            <button type="button" class="btn btn-sm btn-comm" data-py-bd-apply>Bóc câu</button>
          </div>
          ${
            breakdownError
              ? `<div data-py-bd-error role="alert" style="margin-bottom:12px;padding:9px 12px;border-radius:11px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;">${escapeHtml(breakdownError)}</div>`
              : ''
          }
          <div data-py-breakdown-host></div>
        </section>
      `;
    } else if (quizDone) {
      const pct = Math.round((quizScore / Math.max(1, quizItems.length)) * 100);
      mainHtml = `
        <section class="clay-card" style="padding:28px;text-align:center;max-width:560px;margin:0 auto;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành</span></div>
          <h2 style="margin:0 0 8px;font-size:22px;">Hoàn thành Thử thách Thanh điệu</h2>
          <p data-lab-xp-summary style="font-size:16px;font-weight:700;color:var(--ac-ink-2);margin:0 0 18px;">Đúng ${quizScore}/${quizItems.length} câu (${pct}%) · +${quizXpAwarded} XP ${quizCoins > 0 ? `· +${quizCoins} Ngọc` : ''}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-py-start-quiz>Chơi lại 10 câu mới</button>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
    } else {
      const item = quizItems[quizIdx];
      mainHtml = item
        ? `
        <section class="clay-card" style="padding:24px;max-width:620px;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <span class="yw-room-pill is-sky">Câu ${quizIdx + 1}/${quizItems.length}</span>
            <span style="font-weight:800;color:var(--ac-brand-text);">Đúng: ${quizScore}</span>
          </div>
          <h2 style="margin:0 0 14px;font-size:19px;">Nghe từ sau và chọn đúng thanh điệu của âm tiết đầu tiên:</h2>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;">
            <button type="button" class="btn btn-listen" data-quiz-play="1">Nghe chuẩn</button>
            <button type="button" class="btn btn-soft" data-quiz-play="0.72">Nghe chậm</button>
            <div class="yw-transcript-box">
              ${quizAnswered ? `<div class="pinyin" style="font-size:15.5px;">${colorizeTonePinyin(item.word.pinyin)}</div>` : ''}
              <div class="hanzi" style="font-size:30px;">${escapeHtml(formatHanziForDisplay(item.word.hanzi))}</div>
              <div style="font-size:13px;color:var(--ac-muted);">${escapeHtml(item.word.meaningVi)}</div>
            </div>
          </div>
          <div class="yw-tone-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));">
            ${([1, 2, 3, 4, 5] as const)
              .map((tn) => {
                const m = toneMeta[tn];
                const isRight = quizAnswered && item.tone === tn;
                const isWrong = quizAnswered && quizAnswered.picked === tn && !quizAnswered.ok;
                return `
                  <button type="button" class="yw-tone-card ${isRight ? 'is-selected' : isWrong ? 'is-wrong' : ''}" data-quiz-pick="${tn}" ${quizAnswered ? 'disabled' : ''}>
                    ${m.svg}
                    <strong>${m.name}</strong>
                    <span style="font-size:11.5px;color:var(--ac-muted);">${m.pitch}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          ${
            quizAnswered
              ? `<div style="margin-top:16px;padding:13px 16px;border-radius:14px;background:${quizAnswered.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${quizAnswered.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                  <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">
                    ${quizAnswered.ok ? 'Chuẩn xác!' : 'Đáp án đúng:'} ${escapeHtml(formatHanziForDisplay(item.word.hanzi))} (${escapeHtml(item.word.pinyin)}) — ${toneMeta[item.tone].name}
                  </div>
                  <button type="button" class="btn btn-sm btn-comm" data-quiz-next>${quizIdx + 1 >= quizItems.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                </div>`
              : ''
          }
        </section>
      `
        : '';
    }

    body.innerHTML = `
      ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải dữ liệu mẫu âm Pinyin')}
      <div style="margin-bottom:14px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <h1 style="margin:0 0 4px;font-size:22px;font-weight:800;color:var(--ac-ink);">Pinyin, Thanh Điệu & Biến Điệu</h1>
          <div style="font-size:14px;color:var(--ac-muted);">21 thanh mẫu · 35 vận mẫu · 5 thanh điệu · 4 quy tắc biến điệu (gồm nửa thanh 3) & bóc câu theo đường cao độ.</div>
        </div>
        <a href="#/duo/foundation/1" class="btn btn-sm btn-comm" style="white-space:nowrap;">Học Chặng 0 Pinyin tương tác (4 bài) →</a>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        <button type="button" class="btn btn-sm ${tab === 'tones' ? 'btn-comm' : 'btn-soft'}" data-py-tab="tones">1. 5 Thanh & 4 Biến điệu</button>
        <button type="button" class="btn btn-sm ${tab === 'chart' ? 'btn-comm' : 'btn-soft'}" data-py-tab="chart">2. Đủ 21×35 Pinyin</button>
        <button type="button" class="btn btn-sm ${tab === 'minimal' ? 'btn-comm' : 'btn-soft'}" data-py-tab="minimal">3. Cặp âm Việt</button>
        <button type="button" class="btn btn-sm ${tab === 'tone-pairs' ? 'btn-comm' : 'btn-soft'}" data-py-tab="tone-pairs">4. Cặp 2 thanh điệu</button>
        <button type="button" class="btn btn-sm ${tab === 'breakdown' ? 'btn-comm' : 'btn-soft'}" data-py-tab="breakdown">5. Bóc câu</button>
        <button type="button" class="btn btn-sm ${tab === 'quiz' ? 'btn-comm' : 'btn-soft'}" data-py-tab="quiz">6. Thử thách 10 câu</button>
      </div>

      ${mainHtml}
    `;

    breakdownCleanup?.();
    breakdownCleanup = null;
    if (tab === 'breakdown') {
      const bdHost = body.querySelector<HTMLElement>('[data-py-breakdown-host]');
      if (bdHost && !breakdownError) {
        breakdownCleanup = mountSentenceToneBreakdown(bdHost, {
          hanzi: customHanzi,
          pinyin: customPinyin,
          vi: customVi || undefined,
        });
      }
      body.querySelectorAll<HTMLElement>('[data-py-bd-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.pyBdPreset) || 0;
          const preset = BREAKDOWN_PRESETS[i];
          if (!preset) return;
          breakdownPresetIdx = i;
          breakdownError = '';
          customHanzi = preset.hanzi;
          customPinyin = preset.pinyin;
          draftHanzi = preset.hanzi;
          draftPinyin = preset.pinyin;
          customVi = preset.vi;
          render();
        });
      });
      body.querySelector('[data-py-bd-apply]')?.addEventListener('click', () => {
        const hIn = body.querySelector<HTMLInputElement>('[data-py-bd-hanzi]');
        const pIn = body.querySelector<HTMLInputElement>('[data-py-bd-pinyin]');
        const nextH = (hIn?.value ?? '').trim();
        const nextP = (pIn?.value ?? '').trim();
        draftHanzi = nextH;
        draftPinyin = nextP;
        // Lỗi 11 + Cụm N (76): Kiểm định dạng Hán tự & từng âm tiết Pinyin chuẩn — chặn mọi chuỗi rác ("xyz123 rác", số, tiếng Việt)
        const check = validatePinyinBreakdownInput(nextH, nextP);
        if (!check.ok) {
          breakdownError = check.errorVi;
          render();
          return;
        }
        breakdownError = '';
        breakdownPresetIdx = -1;
        customHanzi = nextH;
        customPinyin = nextP;
        customVi = '';
        render();
      });
    }

    body.querySelectorAll<HTMLElement>('[data-py-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.dataset.pyTab as typeof tab;
        if (next === 'quiz') {
          startQuiz();
          return;
        }
        if (next === 'tone-pairs' && tpQuiz.length === 0) {
          startTonePairsQuiz();
          return;
        }
        tab = next;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-tone-grp]').forEach((b) => {
      b.addEventListener('click', () => {
        toneGroupIdx = Number(b.dataset.toneGrp) || 0;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-tone-hear]').forEach((b) => {
      b.addEventListener('click', () => playSample(b.dataset.toneHear ?? ''));
    });

    body.querySelectorAll<HTMLElement>('[data-tone-hear-slow]').forEach((b) => {
      b.addEventListener('click', () => playSample(b.dataset.toneHearSlow ?? '', 0.7));
    });

    body.querySelectorAll<HTMLElement>('[data-py-sym]').forEach((b) => {
      b.addEventListener('click', () => {
        activeSymbol = b.dataset.pySym ?? 'b';
        playSample(b.dataset.pyHanzi ?? '');
        render();
      });
    });

    // Minimal pairs events
    body.querySelector('[data-py-start-mp]')?.addEventListener('click', startMinimalQuiz);
    body.querySelector('[data-py-exit-mp]')?.addEventListener('click', () => {
      mpQuiz = [];
      mpAnswered = null;
      mpDone = false;
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-py-mp-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (mpAnswered) return;
        const picked = b.dataset.pyMpPick as 'a' | 'b';
        const ok = picked === mpQuiz[mpIdx].pickTarget;
        if (ok) {
          mpScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        mpAnswered = { picked, ok };
        render();
      });
    });
    body.querySelector('[data-py-mp-next]')?.addEventListener('click', () => {
      if (mpIdx + 1 >= mpQuiz.length) {
        mpDone = true;
        audioService.playSfx('cheer');
        render();
        return;
      }
      mpIdx += 1;
      mpAnswered = null;
      render();
      const next = mpQuiz[mpIdx];
      if (next) scheduleAfter(() => playSample(next.pair[next.pickTarget].hanzi, 0.88), 200);
    });

    // Tone pairs events
    body.querySelector('[data-py-start-tp]')?.addEventListener('click', startTonePairsQuiz);
    body.querySelectorAll<HTMLElement>('[data-tp-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const cur = tpQuiz[tpIdx];
        const rate = Number(b.dataset.tpPlay) || 1;
        if (cur?.word.audio) {
          void audioService.play(cur.word.audio, rate).then((ok) => {
            if (!ok) speakChineseTts(cur.word.hanzi, rate);
          });
        } else if (cur?.word.hanzi) {
          speakChineseTts(cur.word.hanzi, rate);
        }
      });
    });
    body.querySelectorAll<HTMLElement>('[data-tp-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (tpAnswered) return;
        const picked = b.dataset.tpPick ?? '';
        const ok = picked === tpQuiz[tpIdx].pair;
        if (ok) {
          tpScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        tpAnswered = { picked, ok };
        render();
      });
    });
    body.querySelector('[data-tp-next]')?.addEventListener('click', async () => {
      if (tpIdx + 1 >= tpQuiz.length) {
        tpDone = true;
        if (tpScore > 0) confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
        const beforeTp = await ensureProgress();
        const afterTp = await recordStudyActivity({
          xpEarned: tpScore > 0 ? Math.max(15, tpScore * 6) : 0,
          gemsEarned: tpScore > 0 ? undefined : 0,
          skill: 'nghe',
          source: 'lab',
          activityKey: 'lab:pinyin-tonepair',
        }).catch(() => beforeTp);
        tpXpAwarded = Math.max(0, afterTp.xp - beforeTp.xp);
        tpCoins = Math.max(0, getGems(afterTp) - getGems(beforeTp));
        if (tpScore > 0) {
          const acc = tpQuiz.length > 0 ? Math.round((tpScore / tpQuiz.length) * 100) : 0;
          recordDailyQuestProgress({ symbols: tpScore, highAcc: acc >= 90 ? 1 : 0 });
        }
        render();
        return;
      }
      tpIdx += 1;
      tpAnswered = null;
      render();
      const next = tpQuiz[tpIdx];
      if (next) {
        scheduleAfter(() => {
          if (next.word.audio) {
            void audioService.play(next.word.audio, 0.95).then((ok) => {
              if (!ok && !disposed) speakChineseTts(next.word.hanzi, 0.92);
            });
          } else {
            speakChineseTts(next.word.hanzi, 0.92);
          }
        }, 200);
      }
    });

    // Single tone quiz events
    body.querySelector('[data-py-start-quiz]')?.addEventListener('click', startQuiz);
    body.querySelectorAll<HTMLElement>('[data-quiz-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const cur = quizItems[quizIdx];
        const rate = Number(b.dataset.quizPlay) || 1;
        if (cur?.word.audio) {
          void audioService.play(cur.word.audio, rate).then((ok) => {
            if (!ok) speakChineseTts(cur.word.hanzi, rate);
          });
        } else if (cur?.word.hanzi) {
          speakChineseTts(cur.word.hanzi, rate);
        }
      });
    });
    body.querySelectorAll<HTMLElement>('[data-quiz-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (quizAnswered) return;
        const picked = Number(b.dataset.quizPick);
        const cur = quizItems[quizIdx];
        const ok = picked === cur.tone;
        if (ok) {
          quizScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        quizAnswered = { picked, ok };
        render();
      });
    });
    body.querySelector('[data-quiz-next]')?.addEventListener('click', async () => {
      if (quizIdx + 1 >= quizItems.length) {
        quizDone = true;
        if (quizScore > 0) confetti({ particleCount: 60, spread: 65, origin: { y: 0.65 } });
        const before = await ensureProgress();
        const after = await recordStudyActivity({
          xpEarned: quizScore > 0 ? Math.max(15, quizScore * 5) : 0,
          gemsEarned: quizScore > 0 ? undefined : 0,
          source: 'lab',
          activityKey: 'lab:pinyin-tonequiz',
        });
        if (quizScore > 0) {
          const acc = quizItems.length > 0 ? Math.round((quizScore / quizItems.length) * 100) : 0;
          recordDailyQuestProgress({ symbols: quizScore, highAcc: acc >= 90 ? 1 : 0 });
        }
        quizXpAwarded = Math.max(0, after.xp - before.xp);
        quizCoins = Math.max(0, getGems(after) - getGems(before));
        render();
        return;
      }
      quizIdx += 1;
      quizAnswered = null;
      render();
      const next = quizItems[quizIdx];
      if (next) {
        scheduleAfter(() => {
          if (next.word.audio) {
            void audioService.play(next.word.audio, 0.95).then((ok) => {
              if (!ok && !disposed) speakChineseTts(next.word.hanzi, 0.92);
            });
          } else {
            speakChineseTts(next.word.hanzi, 0.92);
          }
        }, 200);
      }
    });
  };

  render();
  return () => {
    disposed = true;
    breakdownCleanup?.();
    breakdownCleanup = null;
    stopLangSpeech();
    audioService.stop();
  };
}
