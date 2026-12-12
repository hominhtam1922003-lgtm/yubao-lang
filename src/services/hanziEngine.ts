/**
 * Bộ máy Chiết Tự Hán Tự & Bộ Thủ 100% tiếng Việt (`hanziEngine.ts`).
 * Khai thác trọn vẹn 223 bộ thủ & 1.442 chữ Hán phân rã IDS trong `content/radicals.json`
 * (gồm 698 chữ Hình thanh tách rõ `semantic` + `phonetic`, 455 Hội ý, 126 Tượng hình)
 * mà KHÔNG rò rỉ chuỗi tiếng Anh từ nguồn gốc MakeMeAHanzi ra giao diện người học.
 */

import type { RadicalsBundle } from './contentLoader';
import type { WordItem } from '../types/curriculum';
import { pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

export interface RadicalThemeGroup {
  id: string;
  titleVi: string;
  icon: string;
  descVi: string;
  radicals: string[];
}

export const RADICAL_THEME_GROUPS: RadicalThemeGroup[] = [
  {
    id: 'people',
    titleVi: 'Con người & Gia đình',
    icon: '🧑',
    descVi: 'Nhận diện các chữ về người, phụ nữ, trẻ em, bạn bè',
    radicals: ['亻', '人', '女', '子', '大', '儿'],
  },
  {
    id: 'body',
    titleVi: 'Cơ thể & Hành động tay',
    icon: '🖐️',
    descVi: 'Miệng nói, tay cầm nắm, mắt nhìn, chân đi, trái tim',
    radicals: ['口', '扌', '手', '目', '足', '心', '忄'],
  },
  {
    id: 'nature',
    titleVi: 'Thiên nhiên & Thời tiết',
    icon: '🌊',
    descVi: 'Nước, lửa, mặt trời, mặt trăng, núi non, mưa gió',
    radicals: ['氵', '水', '火', '灬', '日', '月', '山', '雨'],
  },
  {
    id: 'speech',
    titleVi: 'Ngôn ngữ & Học tập',
    icon: '💬',
    descVi: 'Lời nói, văn chương, sách vở, tư duy',
    radicals: ['讠', '言', '文', '广', '页', '竹'],
  },
  {
    id: 'food',
    titleVi: 'Ẩm thực & Thực vật',
    icon: '🍵',
    descVi: 'Thức ăn, gạo, cây cỏ, gỗ và nông sản',
    radicals: ['饣', '食', '木', '艹', '禾', '米'],
  },
  {
    id: 'home',
    titleVi: 'Nhà cửa & Đời sống',
    icon: '🏠',
    descVi: 'Mái nhà, cửa ngõ, vải vóc, tiền bạc, kim loại',
    radicals: ['宀', '门', '户', '纟', '钅', '贝', '衤'],
  },
  {
    id: 'motion',
    titleVi: 'Di chuyển & Phương hướng',
    icon: '🚶',
    descVi: 'Bước đi, đường sá, xe cộ, lực đẩy',
    radicals: ['辶', '彳', '走', '车', '马', '力'],
  },
  {
    id: 'animals',
    titleVi: 'Động vật & Thế giới quanh ta',
    icon: '🐼',
    descVi: 'Thú cưng, chim cá, côn trùng, đất đá',
    radicals: ['犭', '鸟', '鱼', '虫', '土', '石'],
  },
];

export interface LookalikeGroup {
  id: string;
  titleVi: string;
  chars: { hanzi: string; pinyin: string; vi: string; tipVi: string }[];
}

export const LOOKALIKE_GROUPS: LookalikeGroup[] = [
  {
    id: 'mai-mai',
    titleVi: 'Mua vs Bán (chỉ khác chữ 十 trên đầu)',
    chars: [
      { hanzi: '买', pinyin: 'mǎi', vi: 'mua', tipVi: 'Không có mũ 十 ở trên → đi mua (thanh 3)' },
      { hanzi: '卖', pinyin: 'mài', vi: 'bán', tipVi: 'Có thêm 十 trên đầu (thêm lời) → bán (thanh 4)' },
    ],
  },
  {
    id: 'qing-family',
    titleVi: 'Họ chữ Hình thanh gốc 青 (qīng)',
    chars: [
      { hanzi: '请', pinyin: 'qǐng', vi: 'mời / xin', tipVi: 'Bộ 讠 (lời nói) → mở lời mời' },
      { hanzi: '清', pinyin: 'qīng', vi: 'trong sạch', tipVi: 'Bộ 氵 (nước) → nước trong' },
      { hanzi: '情', pinyin: 'qíng', vi: 'tình cảm', tipVi: 'Bộ 忄 (trái tim) → tình cảm' },
      { hanzi: '晴', pinyin: 'qíng', vi: 'trời nắng', tipVi: 'Bộ 日 (mặt trời) → trời quang nắng' },
    ],
  },
  {
    id: 'ta-family',
    titleVi: 'Anh ấy · Cô ấy · Nó · Trợ từ 地',
    chars: [
      { hanzi: '他', pinyin: 'tā', vi: 'anh ấy', tipVi: 'Bộ 亻 (người) → chỉ nam / chung' },
      { hanzi: '她', pinyin: 'tā', vi: 'cô ấy', tipVi: 'Bộ 女 (phụ nữ) → chỉ nữ' },
      { hanzi: '它', pinyin: 'tā', vi: 'nó (vật/con vật)', tipVi: 'Bộ 宀 → dùng cho đồ vật, thú cưng' },
      { hanzi: '地', pinyin: 'de / dì', vi: 'đất / trợ từ trạng ngữ', tipVi: 'Bộ 土 (đất) → mặt đất / trợ từ' },
    ],
  },
  {
    id: 'he-ke',
    titleVi: 'Uống vs Khát (chỉ khác bộ 口 / 氵)',
    chars: [
      { hanzi: '喝', pinyin: 'hē', vi: 'uống', tipVi: 'Bộ 口 (miệng) → dùng miệng để uống' },
      { hanzi: '渴', pinyin: 'kě', vi: 'khát nước', tipVi: 'Bộ 氵 (nước) → thiếu nước nên khát' },
    ],
  },
  {
    id: 'da-tai-tian',
    titleVi: 'To lớn · Quá · Bầu trời',
    chars: [
      { hanzi: '大', pinyin: 'dà', vi: 'to, lớn', tipVi: 'Người dang rộng tay chân' },
      { hanzi: '太', pinyin: 'tài', vi: 'quá, rất', tipVi: 'Chữ 大 thêm 1 chấm nhỏ bên dưới' },
      { hanzi: '天', pinyin: 'tiān', vi: 'trời, ngày', tipVi: 'Nét ngang trên đầu chữ 大 → bầu trời' },
    ],
  },
  {
    id: 'ren-ru-ba',
    titleVi: 'Người · Vào · Số 8',
    chars: [
      { hanzi: '人', pinyin: 'rén', vi: 'người', tipVi: 'Nét phẩy dài đỡ nét mác' },
      { hanzi: '入', pinyin: 'rù', vi: 'vào', tipVi: 'Nét mác cao phủ lên nét phẩy' },
      { hanzi: '八', pinyin: 'bā', vi: 'số 8', tipVi: 'Hai nét tách rời nhau' },
    ],
  },
  {
    id: 'ji-yi',
    titleVi: 'Bản thân vs Đã rồi',
    chars: [
      { hanzi: '己', pinyin: 'jǐ', vi: 'bản thân (自己)', tipVi: 'Miệng chữ mở hẳn, nét sổ không nhô lên' },
      { hanzi: '已', pinyin: 'yǐ', vi: 'đã (已经)', tipVi: 'Nét sổ nhô lên nửa miệng chữ' },
    ],
  },
  {
    id: 'wu-niu',
    titleVi: 'Buổi trưa vs Con bò',
    chars: [
      { hanzi: '午', pinyin: 'wǔ', vi: 'buổi trưa (中午)', tipVi: 'Nét sổ KHÔNG xuyên qua nét ngang trên' },
      { hanzi: '牛', pinyin: 'niú', vi: 'con bò (牛奶)', tipVi: 'Nét sổ XUYÊN lên trên như sừng bò' },
    ],
  },
  {
    id: 'ri-mu-bai',
    titleVi: 'Mặt trời · Con mắt · Màu trắng',
    chars: [
      { hanzi: '日', pinyin: 'rì', vi: 'mặt trời / ngày', tipVi: '1 nét ngang ở giữa' },
      { hanzi: '目', pinyin: 'mù', vi: 'con mắt', tipVi: '2 nét ngang ở giữa (như tròng mắt)' },
      { hanzi: '白', pinyin: 'bái', vi: 'màu trắng', tipVi: 'Chữ 日 thêm nét phẩy ngắn trên đỉnh' },
    ],
  },
  {
    id: 'ma-family',
    titleVi: 'Họ chữ gốc 马 (mǎ)',
    chars: [
      { hanzi: '马', pinyin: 'mǎ', vi: 'con ngựa', tipVi: 'Chữ gốc — gợi âm "ma"' },
      { hanzi: '妈', pinyin: 'mā', vi: 'mẹ', tipVi: 'Bộ 女 (phụ nữ) + 马 → mẹ' },
      { hanzi: '吗', pinyin: 'ma', vi: 'không? (hỏi)', tipVi: 'Bộ 口 (miệng) + 马 → trợ từ hỏi cuối câu' },
    ],
  },
  {
    id: 'wen-jian',
    titleVi: 'Hỏi thăm vs Khoảng không gian',
    chars: [
      { hanzi: '问', pinyin: 'wèn', vi: 'hỏi (请问)', tipVi: 'Miệng (口) đứng trong cửa (门) để hỏi' },
      { hanzi: '间', pinyin: 'jiān', vi: 'phòng / khoảng (房间)', tipVi: 'Ánh nắng (日) lọt qua khe cửa (门)' },
    ],
  },
  {
    id: 'xiu-ti',
    titleVi: 'Nghỉ ngơi vs Cơ thể',
    chars: [
      { hanzi: '休', pinyin: 'xiū', vi: 'nghỉ ngơi (休息)', tipVi: 'Người (亻) tựa gốc cây (木)' },
      { hanzi: '体', pinyin: 'tǐ', vi: 'cơ thể (身体)', tipVi: 'Người (亻) + gốc rễ (本)' },
    ],
  },
];

export interface ParsedIds {
  operator: string;
  structureVi: string;
  parts: string[];
}

const IDS_LABELS: Record<string, string> = {
  '⿰': 'Ghép Trái – Phải',
  '⿱': 'Ghép Trên – Dưới',
  '⿲': 'Ghép Trái – Giữa – Phải',
  '⿳': 'Ghép Trên – Giữa – Dưới',
  '⿴': 'Bao quanh kín',
  '⿵': 'Bao trên',
  '⿶': 'Bao dưới',
  '⿷': 'Bao trái',
  '⿸': 'Bao trên – trái',
  '⿹': 'Bao trên – phải',
  '⿺': 'Bao dưới – trái',
  '⿻': 'Chồng lồng nét',
};

export function parseIdsDecomposition(decomp?: string): ParsedIds | null {
  if (!decomp || decomp === '？') return null;
  const chars = Array.from(decomp);
  const op = chars[0];
  if (!IDS_LABELS[op]) return null;
  const parts = chars.slice(1).filter((c) => !IDS_LABELS[c] && c !== '？');
  if (parts.length < 2) return null;
  return {
    operator: op,
    structureVi: IDS_LABELS[op],
    parts: parts.slice(0, 3),
  };
}

export interface CharAnalysisVi {
  char: string;
  pinyin: string;
  meaningVi: string;
  radical: string;
  radicalMeaningVi: string;
  structureVi: string;
  typeVi: 'Hình thanh' | 'Hội ý' | 'Tượng hình' | 'Cơ bản';
  semanticPart?: string;
  phoneticPart?: string;
  parts: string[];
  explainVi: string;
  mnemonicVi?: string;
}

interface RawCharEntry {
  radical: string;
  decomposition: string;
  etymology?: { type?: string; hint?: string; semantic?: string; phonetic?: string };
  definition: string;
}

export function analyzeHanziVietnamese(
  char: string,
  bundle: RadicalsBundle,
  wordByHanzi?: Map<string, WordItem>,
): CharAnalysisVi {
  const entry = (bundle.characters as Record<string, RawCharEntry>)[char];
  const word = wordByHanzi?.get(char);
  const py = word?.pinyin || pinyinForHanzi(char) || '';
  const meaningVi = word?.meaningVi || '';
  const radical = entry?.radical || word?.radical || '';
  const radInfo = radical ? bundle.radicals[radical] : undefined;
  const radicalMeaningVi = radInfo?.meaning || 'bộ thủ cấu tạo chữ';
  const parsed = parseIdsDecomposition(entry?.decomposition);
  const ety = entry?.etymology;

  let typeVi: CharAnalysisVi['typeVi'] = 'Cơ bản';
  if (ety?.type === 'pictophonetic') typeVi = 'Hình thanh';
  else if (ety?.type === 'ideographic') typeVi = 'Hội ý';
  else if (ety?.type === 'pictographic') typeVi = 'Tượng hình';

  const semanticPart = ety?.semantic || (parsed && radical && parsed.parts.includes(radical) ? radical : undefined);
  const phoneticPart =
    ety?.phonetic ||
    (typeVi === 'Hình thanh' && parsed && semanticPart ? parsed.parts.find((p) => p !== semanticPart) : undefined);

  const isStrokeOnlyRadical = radical === '亅' || radical === '丨' || radical === '丿' || radical === '丶';
  const radicalLabelVi = isStrokeOnlyRadical ? 'nét chính' : 'bộ thủ';
  let explainVi = '';
  if (typeVi === 'Hình thanh' && semanticPart && phoneticPart) {
    const semMeaning = bundle.radicals[semanticPart]?.meaning || radicalMeaningVi;
    const phonPy = pinyinForHanzi(phoneticPart);
    explainVi = `Chữ Hình thanh: gồm bộ "${semanticPart}" (${semMeaning} — gợi nghĩa) ghép với "${phoneticPart}"${phonPy ? ` (${phonPy} — gợi âm đọc)` : ' (gợi âm đọc)'}.`;
  } else if (parsed && parsed.parts.length >= 2) {
    const partDescs = parsed.parts.map((p) => {
      const m = bundle.radicals[p]?.meaning || wordByHanzi?.get(p)?.meaningVi;
      return m ? `"${p}" (${m})` : `"${p}"`;
    });
    explainVi = `Cấu trúc ${parsed.structureVi}: ghép từ ${partDescs.join(' + ')}. ${isStrokeOnlyRadical ? 'Nét chính' : 'Bộ thủ chính'}: "${radical}" (${radicalMeaningVi}).`;
  } else if (radical) {
    explainVi = `Chữ ${typeVi.toLowerCase()} gắn với ${radicalLabelVi} "${radical}" (${radicalMeaningVi}).`;
  } else {
    explainVi = 'Chữ Hán đơn thể nền tảng cần nhớ mặt chữ và thứ tự nét.';
  }

  return {
    char,
    pinyin: py,
    meaningVi,
    radical,
    radicalMeaningVi,
    structureVi: parsed?.structureVi ?? 'Đơn thể',
    typeVi,
    semanticPart,
    phoneticPart,
    parts: parsed?.parts ?? (radical ? [radical] : [char]),
    explainVi,
    mnemonicVi: word?.mnemonic,
  };
}

export interface RadicalBuildChallenge {
  char: string;
  pinyin: string;
  meaningVi: string;
  radical: string;
  radicalMeaningVi: string;
  otherPart: string;
  /** 0 = bộ thủ ở bên trái/trên (`? + otherPart`), 1 = bộ thủ ở bên phải/dưới (`otherPart + ?`, vd 甜 = 舌 + 甘). */
  radicalPosition: 0 | 1;
  structureOp: string;
  structureVi: string;
  distractorRadicals: { sym: string; meaningVi: string }[];
  /** Cụm ví dụ trong suốt cùng bộ thủ để người học quan sát quy luật TRƯỚC khi chọn (không đoán mò!). */
  familyExamples?: { char: string; pinyin: string; meaningVi: string }[];
  explainVi: string;
}

/** Danh sách bộ thủ chỉ nghĩa THẬT SỰ trong suốt (cấm dạy suy nghĩa sai từ chữ Giản thể đục như 岁 = 山 + 夕 hay 四 = 囗 + 儿). */
export const TRANSPARENT_SEMANTIC_RADICALS = new Set([
  '氵', '木', '讠', '口', '火', '日', '女', '亻', '扌', '足',
  '艹', '饣', '钅', '雨', '心', '忄', '目', '门', '车', '鱼',
  '鸟', '虫', '米', '土', '石', '贝', '衤', '纟', '马', '犭', '甘', '至',
]);

/** Chữ Hội ý thật sự trong suốt cho phép dạy cấu tạo. */
const TRANSPARENT_IDEOGRAPHS = new Set(['休', '明', '好', '看', '林', '森', '男', '家', '鲜', '泪', '从', '众', '甜']);

/** Danh sách chữ Giản thể/đơn thể có cấu tạo đục hoặc biến dạng — TUYỆT ĐỐI không sinh câu ghép bộ thủ đoán nghĩa! */
const OPAQUE_RADICAL_BLACKLIST = new Set([
  '岁', '四', '个', '听', '这', '对', '欢', '难', '鸡', '汉', '灯', '时', '会', '为',
  '只', '叶', '发', '变', '开', '关', '国', '图', '团', '园', '因', '回', '么', '义',
  '乐', '习', '书', '买', '卖', '东', '两', '严', '万', '与', '年', '月', '天', '大',
  '小', '多', '少', '几', '十', '百', '千', '第', '些', '半',
]);

/** Cụm ví dụ cốt lõi trong suốt theo từng bộ thủ để luôn trình bày >= 3 ví dụ trước khi hỏi chữ mới cùng bộ. */
export const TRANSPARENT_RADICAL_FAMILY_SEEDS: Readonly<Record<string, { char: string; pinyin: string; meaningVi: string }[]>> = {
  '氵': [
    { char: '河', pinyin: 'hé', meaningVi: 'con sông' },
    { char: '海', pinyin: 'hǎi', meaningVi: 'biển' },
    { char: '洗', pinyin: 'xǐ', meaningVi: 'rửa' },
    { char: '游', pinyin: 'yóu', meaningVi: 'bơi lội' },
  ],
  '木': [
    { char: '树', pinyin: 'shù', meaningVi: 'cái cây' },
    { char: '桌', pinyin: 'zhuō', meaningVi: 'cái bàn' },
    { char: '杯', pinyin: 'bēi', meaningVi: 'cái cốc' },
    { char: '椅', pinyin: 'yǐ', meaningVi: 'cái ghế' },
  ],
  '讠': [
    { char: '说', pinyin: 'shuō', meaningVi: 'nói' },
    { char: '话', pinyin: 'huà', meaningVi: 'lời nói' },
    { char: '读', pinyin: 'dú', meaningVi: 'đọc' },
    { char: '请', pinyin: 'qǐng', meaningVi: 'mời / xin' },
  ],
  '口': [
    { char: '吃', pinyin: 'chī', meaningVi: 'ăn' },
    { char: '喝', pinyin: 'hē', meaningVi: 'uống' },
    { char: '叫', pinyin: 'jiào', meaningVi: 'gọi' },
    { char: '唱', pinyin: 'chàng', meaningVi: 'hát' },
  ],
  '火': [
    { char: '热', pinyin: 'rè', meaningVi: 'nóng' },
    { char: '烧', pinyin: 'shāo', meaningVi: 'đốt/nấu' },
    { char: '烤', pinyin: 'kǎo', meaningVi: 'nướng' },
    { char: '炒', pinyin: 'chǎo', meaningVi: 'xào' },
  ],
  '日': [
    { char: '早', pinyin: 'zǎo', meaningVi: 'buổi sáng' },
    { char: '晴', pinyin: 'qíng', meaningVi: 'trời nắng' },
    { char: '晚', pinyin: 'wǎn', meaningVi: 'buổi tối' },
    { char: '明', pinyin: 'míng', meaningVi: 'sáng sủa' },
  ],
  '女': [
    { char: '妈', pinyin: 'mā', meaningVi: 'mẹ' },
    { char: '姐', pinyin: 'jiě', meaningVi: 'chị gái' },
    { char: '妹', pinyin: 'mèi', meaningVi: 'em gái' },
    { char: '她', pinyin: 'tā', meaningVi: 'cô ấy' },
  ],
  '亻': [
    { char: '你', pinyin: 'nǐ', meaningVi: 'bạn' },
    { char: '他', pinyin: 'tā', meaningVi: 'anh ấy' },
    { char: '休', pinyin: 'xiū', meaningVi: 'nghỉ ngơi' },
    { char: '住', pinyin: 'zhù', meaningVi: 'cư trú / ở' },
  ],
  '扌': [
    { char: '打', pinyin: 'dǎ', meaningVi: 'đánh/gọi' },
    { char: '找', pinyin: 'zhǎo', meaningVi: 'tìm' },
    { char: '拉', pinyin: 'lā', meaningVi: 'kéo' },
    { char: '拿', pinyin: 'ná', meaningVi: 'cầm / lấy' },
  ],
  '足': [
    { char: '跑', pinyin: 'pǎo', meaningVi: 'chạy' },
    { char: '跳', pinyin: 'tiào', meaningVi: 'nhảy' },
    { char: '路', pinyin: 'lù', meaningVi: 'con đường' },
    { char: '踢', pinyin: 'tī', meaningVi: 'đá bóng' },
  ],
  '艹': [
    { char: '花', pinyin: 'huā', meaningVi: 'hoa' },
    { char: '茶', pinyin: 'chá', meaningVi: 'trà' },
    { char: '菜', pinyin: 'cài', meaningVi: 'rau/món ăn' },
    { char: '草', pinyin: 'cǎo', meaningVi: 'cỏ' },
  ],
  '饣': [
    { char: '饭', pinyin: 'fàn', meaningVi: 'cơm' },
    { char: '饿', pinyin: 'è', meaningVi: 'đói' },
    { char: '饮', pinyin: 'yǐn', meaningVi: 'đồ uống' },
    { char: '饱', pinyin: 'bǎo', meaningVi: 'no bụng' },
  ],
  '钅': [
    { char: '钱', pinyin: 'qián', meaningVi: 'tiền' },
    { char: '铁', pinyin: 'tiě', meaningVi: 'sắt' },
    { char: '钟', pinyin: 'zhōng', meaningVi: 'đồng hồ/chuông' },
    { char: '错', pinyin: 'cuò', meaningVi: 'sai / nhầm' },
  ],
  '雨': [
    { char: '雪', pinyin: 'xuě', meaningVi: 'tuyết' },
    { char: '雷', pinyin: 'léi', meaningVi: 'sấm' },
    { char: '雾', pinyin: 'wù', meaningVi: 'sương mù' },
    { char: '零', pinyin: 'líng', meaningVi: 'số không / giọt mưa' },
  ],
  '心': [
    { char: '想', pinyin: 'xiǎng', meaningVi: 'nghĩ/nhớ' },
    { char: '忘', pinyin: 'wàng', meaningVi: 'quên' },
    { char: '思', pinyin: 'sī', meaningVi: 'suy nghĩ' },
    { char: '急', pinyin: 'jí', meaningVi: 'vội / lo lắng' },
  ],
  '忄': [
    { char: '快', pinyin: 'kuài', meaningVi: 'vui/nhanh' },
    { char: '忙', pinyin: 'máng', meaningVi: 'bận' },
    { char: '怕', pinyin: 'pà', meaningVi: 'sợ' },
    { char: '情', pinyin: 'qíng', meaningVi: 'tình cảm' },
  ],
  '目': [
    { char: '看', pinyin: 'kàn', meaningVi: 'nhìn' },
    { char: '眼', pinyin: 'yǎn', meaningVi: 'mắt' },
    { char: '睡', pinyin: 'shuì', meaningVi: 'ngủ' },
    { char: '睛', pinyin: 'jīng', meaningVi: 'con ngươi / mắt' },
  ],
  '门': [
    { char: '问', pinyin: 'wèn', meaningVi: 'hỏi' },
    { char: '间', pinyin: 'jiān', meaningVi: 'gian phòng' },
    { char: '闻', pinyin: 'wén', meaningVi: 'ngửi/nghe' },
    { char: '闭', pinyin: 'bì', meaningVi: 'đóng cửa' },
  ],
  '车': [
    { char: '辆', pinyin: 'liàng', meaningVi: 'chiếc xe' },
    { char: '轻', pinyin: 'qīng', meaningVi: 'nhẹ' },
    { char: '转', pinyin: 'zhuǎn', meaningVi: 'rẽ/quay' },
    { char: '轮', pinyin: 'lún', meaningVi: 'bánh xe' },
  ],
  '鱼': [
    { char: '鲜', pinyin: 'xiān', meaningVi: 'tươi ngon' },
    { char: '鲤', pinyin: 'lǐ', meaningVi: 'cá chép' },
    { char: '鲨', pinyin: 'shā', meaningVi: 'cá mập' },
    { char: '鲸', pinyin: 'jīng', meaningVi: 'cá voi' },
  ],
  '鸟': [
    { char: '鸭', pinyin: 'yā', meaningVi: 'con vịt' },
    { char: '鹅', pinyin: 'é', meaningVi: 'con ngỗng' },
    { char: '鸽', pinyin: 'gē', meaningVi: 'chim bồ câu' },
    { char: '鹰', pinyin: 'yīng', meaningVi: 'chim ưng' },
  ],
  '土': [
    { char: '地', pinyin: 'dì', meaningVi: 'mặt đất' },
    { char: '城', pinyin: 'chéng', meaningVi: 'thành phố' },
    { char: '墙', pinyin: 'qiáng', meaningVi: 'bức tường' },
    { char: '块', pinyin: 'kuài', meaningVi: 'miếng / đồng' },
  ],
  '石': [
    { char: '碗', pinyin: 'wǎn', meaningVi: 'cái bát' },
    { char: '破', pinyin: 'pò', meaningVi: 'vỡ / rách' },
    { char: '硬', pinyin: 'yìng', meaningVi: 'cứng' },
    { char: '砖', pinyin: 'zhuān', meaningVi: 'viên gạch' },
  ],
  '贝': [
    { char: '贵', pinyin: 'guì', meaningVi: 'đắt tiền / quý' },
    { char: '货', pinyin: 'huò', meaningVi: 'hàng hóa' },
    { char: '贷', pinyin: 'dài', meaningVi: 'vay mượn' },
    { char: '财', pinyin: 'cái', meaningVi: 'tài sản / tiền bạc' },
  ],
  '衤': [
    { char: '衬', pinyin: 'chèn', meaningVi: 'áo sơ mi' },
    { char: '衫', pinyin: 'shān', meaningVi: 'áo ngắn' },
    { char: '裤', pinyin: 'kù', meaningVi: 'cái quần' },
    { char: '裙', pinyin: 'qún', meaningVi: 'cái váy' },
  ],
  '纟': [
    { char: '红', pinyin: 'hóng', meaningVi: 'màu đỏ' },
    { char: '绿', pinyin: 'lǜ', meaningVi: 'màu xanh lá' },
    { char: '纸', pinyin: 'zhǐ', meaningVi: 'tờ giấy' },
    { char: '线', pinyin: 'xiàn', meaningVi: 'sợi chỉ / đường dây' },
  ],
  '马': [
    { char: '骑', pinyin: 'qí', meaningVi: 'cưỡi / đi xe' },
    { char: '驾', pinyin: 'jià', meaningVi: 'lái xe' },
    { char: '驴', pinyin: 'lǘ', meaningVi: 'con lừa' },
    { char: '验', pinyin: 'yàn', meaningVi: 'kiểm nghiệm' },
  ],
  '犭': [
    { char: '狗', pinyin: 'gǒu', meaningVi: 'con chó' },
    { char: '猫', pinyin: 'māo', meaningVi: 'con mèo' },
    { char: '猪', pinyin: 'zhū', meaningVi: 'con lợn' },
    { char: '猴', pinyin: 'hóu', meaningVi: 'con khỉ' },
  ],
  '甘': [
    { char: '甜', pinyin: 'tián', meaningVi: 'vị ngọt' },
    { char: '甚', pinyin: 'shén', meaningVi: 'rất / thậm chí' },
    { char: '某', pinyin: 'mǒu', meaningVi: 'nào đó' },
    { char: '柑', pinyin: 'gān', meaningVi: 'quả cam quýt' },
  ],
  '至': [
    { char: '到', pinyin: 'dào', meaningVi: 'đến nơi' },
    { char: '致', pinyin: 'zhì', meaningVi: 'gửi đến / dẫn tới' },
    { char: '室', pinyin: 'shì', meaningVi: 'căn phòng' },
    { char: '屋', pinyin: 'wū', meaningVi: 'ngôi nhà' },
  ],
};

/** Nhóm chữ dễ nhầm hình/âm dùng cho Bước 3 chuỗi học Hán tự (phân biệt trong câu ngữ cảnh). */
export const CHAR_LOOKALIKE_NEIGHBORS: Readonly<Record<string, readonly string[]>> = {
  '岁': ['多', '名', '夕'],
  '四': ['西', '回', '因'],
  '买': ['卖', '实', '头'],
  '卖': ['买', '读', '续'],
  '大': ['太', '天', '夫'],
  '太': ['大', '天', '犬'],
  '天': ['大', '太', '夫'],
  '人': ['入', '八', '个'],
  '八': ['人', '入', '六'],
  '喝': ['渴', '唱', '吃'],
  '渴': ['喝', '汤', '海'],
  '己': ['已', '巴', '也'],
  '已': ['己', '巴', '包'],
  '日': ['目', '白', '田'],
  '月': ['用', '明', '日'],
  '年': ['午', '牛', '半'],
  '午': ['牛', '年', '千'],
  '千': ['十', '干', '午'],
  '百': ['白', '自', '日'],
  '他': ['她', '它', '地'],
  '她': ['他', '妈', '好'],
  '请': ['清', '情', '晴'],
  '今': ['令', '冷', '会'],
  '名': ['多', '岁', '各'],
};

/**
 * Tạo bài tập "Ghép Bộ Thủ / Chiết Tự" chuẩn tiếng Việt từ dữ liệu `radicals.json` + `words.json`.
 */
export function buildRadicalAssemblyChallenge(
  words: WordItem[],
  bundle: RadicalsBundle,
  seed: number,
  preferredRadical?: string,
): RadicalBuildChallenge | null {
  const wordByHanzi = new Map<string, WordItem>();
  for (const w of words) {
    wordByHanzi.set(w.hanzi, w);
  }
  const allSingleChars = new Set<string>();
  for (const w of words) {
    for (const ch of Array.from(w.hanzi)) {
      if (/[\u4e00-\u9fff]/.test(ch)) allSingleChars.add(ch);
    }
  }

  const candidates: RadicalBuildChallenge[] = [];
  const allRadKeys = Object.keys(bundle.radicals).filter((r) => Boolean(bundle.radicals[r]?.meaning));

  for (const ch of allSingleChars) {
    if (OPAQUE_RADICAL_BLACKLIST.has(ch)) continue;
    const analysis = analyzeHanziVietnamese(ch, bundle, wordByHanzi);
    if (preferredRadical && analysis.radical !== preferredRadical && analysis.semanticPart !== preferredRadical) continue;
    if (!analysis.radical || !bundle.radicals[analysis.radical]?.meaning) continue;
    const raw = (bundle.characters as Record<string, RawCharEntry>)[ch];
    const parsed = parseIdsDecomposition(raw?.decomposition);
    if (!parsed || parsed.parts.length < 2) continue;
    const radInParts = parsed.parts.includes(analysis.radical);
    // Chỉ cho phép ghép bộ thủ khi bộ thủ THẬT SỰ mang nghĩa trong suốt (Hình thanh có bộ gợi nghĩa hoặc Hội ý trong suốt đã duyệt)
    const pictoSemantic = raw?.etymology?.semantic || analysis.radical;
    const isTransparentPicto =
      raw?.etymology?.type === 'pictophonetic' &&
      Boolean(pictoSemantic) &&
      TRANSPARENT_SEMANTIC_RADICALS.has(pictoSemantic) &&
      parsed.parts.includes(pictoSemantic);
    const isTransparentIdeo =
      TRANSPARENT_IDEOGRAPHS.has(ch) &&
      TRANSPARENT_SEMANTIC_RADICALS.has(analysis.radical) &&
      radInParts;
    if (!isTransparentPicto && !isTransparentIdeo) continue;

    const semanticPart = isTransparentPicto ? pictoSemantic : analysis.radical;
    if (!semanticPart || !bundle.radicals[semanticPart]?.meaning) continue;
    const otherPart = parsed.parts.find((p) => p !== semanticPart);
    if (!otherPart || otherPart === ch || otherPart === '囗' || /[\u2E80-\u2FDF]/.test(otherPart)) continue;
    const radicalPosition: 0 | 1 = parsed.parts.indexOf(semanticPart) === 0 ? 0 : 1;

    const ownerWord = wordByHanzi.get(ch) ?? words.find((w) => w.hanzi.includes(ch));
    const maskedOwner = ownerWord ? ownerWord.hanzi.split(ch).join('___') : '';
    const rawMeaningVi = wordByHanzi.get(ch)?.meaningVi ?? (ownerWord ? `trong "${maskedOwner}" (${ownerWord.meaningVi})` : '');
    // Bug 155 + Wave 17 (#12): Không lộ chữ đích / mảnh đáp án và KHÔNG dùng ký tự ô vuông '□' dễ nhầm lỗi phông
    const meaningVi = rawMeaningVi
      .split(ch)
      .join('___')
      .split(semanticPart)
      .join('___');
    if (!meaningVi) continue;

    const distractors = shuffleWithSeed(
      allRadKeys.filter(
        (r) =>
          r !== semanticPart &&
          r !== otherPart &&
          r !== '囗' &&
          TRANSPARENT_SEMANTIC_RADICALS.has(r) &&
          bundle.radicals[r].chars.length >= 4,
      ),
      seed + ch.charCodeAt(0),
    )
      .slice(0, 3)
      .map((r) => ({ sym: r, meaningVi: bundle.radicals[r].meaning }));

    const familyExamples = (TRANSPARENT_RADICAL_FAMILY_SEEDS[semanticPart] ?? [])
      .filter((ex) => ex.char !== ch)
      .slice(0, 3);

    candidates.push({
      char: ch,
      pinyin: analysis.pinyin || pinyinForHanzi(ch) || '',
      meaningVi,
      radical: semanticPart,
      radicalMeaningVi: bundle.radicals[semanticPart].meaning,
      otherPart,
      radicalPosition,
      structureOp: parsed.operator,
      structureVi: parsed.structureVi,
      distractorRadicals: distractors,
      familyExamples: familyExamples.length > 0 ? familyExamples : undefined,
      explainVi: analysis.mnemonicVi || analysis.explainVi,
    });
  }

  if (candidates.length === 0) return null;
  return shuffleWithSeed(candidates, seed + 17)[0];
}
