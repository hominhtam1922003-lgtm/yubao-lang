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
  explainVi: string;
}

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
    const analysis = analyzeHanziVietnamese(ch, bundle, wordByHanzi);
    if (preferredRadical && analysis.radical !== preferredRadical) continue;
    if (!analysis.radical || !bundle.radicals[analysis.radical]?.meaning) continue;
    const raw = (bundle.characters as Record<string, RawCharEntry>)[ch];
    const parsed = parseIdsDecomposition(raw?.decomposition);
    if (!parsed || parsed.parts.length < 2) continue;
    const radInParts = parsed.parts.includes(analysis.radical);
    // Ưu tiên mảnh gợi nghĩa thật (`etymology.semantic`) nếu nó thuộc bảng bộ thủ & có trong `parsed.parts`
    // (sửa tận gốc các chữ Hình thanh có bộ Khang Hy nằm ở phần gợi âm như 到/问/闻/知/否/可),
    // sau đó mới lấy bộ thủ Khang Hy (`analysis.radical`, vd 甜 = ⿰舌甘 -> bộ 甘 ở vị trí phải).
    const trueSem =
      analysis.semanticPart &&
      parsed.parts.includes(analysis.semanticPart) &&
      bundle.radicals[analysis.semanticPart]?.meaning
        ? analysis.semanticPart
        : undefined;
    const semanticPart = trueSem ?? (radInParts ? analysis.radical : analysis.semanticPart);
    if (!semanticPart || !bundle.radicals[semanticPart]?.meaning) continue;
    const otherPart = parsed.parts.find((p) => p !== semanticPart);
    if (!otherPart || otherPart === ch) continue;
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
      allRadKeys.filter((r) => r !== semanticPart && r !== otherPart && bundle.radicals[r].chars.length >= 4),
      seed + ch.charCodeAt(0),
    )
      .slice(0, 3)
      .map((r) => ({ sym: r, meaningVi: bundle.radicals[r].meaning }));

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
      explainVi: analysis.mnemonicVi || analysis.explainVi,
    });
  }

  if (candidates.length === 0) return null;
  return shuffleWithSeed(candidates, seed + 17)[0];
}
