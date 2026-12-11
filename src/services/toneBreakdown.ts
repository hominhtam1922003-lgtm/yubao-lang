/**
 * Lõi bóc câu theo âm tiết, 4 quy tắc biến điệu (gồm nửa thanh 3) & ma trận cặp thanh 4×4 (`toneBreakdown.ts`) — YL-142.
 *
 * Tuân thủ nghiêm ngặt `SPEC-THANH-DIEU.md` Mục 2 & Mục 6.1:
 * - Xử lý trọn vẹn 4 mẫu ngoại lệ toàn kho 1.585 câu ZH:
 *   (1) Token Latin/số (`Wi-Fi`, `Yubao`, `Bill`, `HSK1`, số Ả Rập),
 *   (2) Âm cuốn lưỡi 儿 hoá (`哪儿 → nǎr`, `一点儿 → yì diǎnr`),
 *   (3) Dấu ngoặc kép / chấm lửng đứng tách khoảng trắng (`“`, `”`, `……`),
 *   (4) Dữ liệu bất quy tắc rơi về fallback `pinyin-pro` (`aligned = false`, không bao giờ crash).
 * - Đủ 4 quy tắc biến điệu bề mặt: `tone3-pair`, `bu-before-t4`, `yi-sandhi` (trừ đếm số `一、二、三` & thứ tự `第一`),
 *   và `half-third` (nửa thanh 3, contour `'21'`).
 * - Bộ chọn cặp thanh 20 cặp trọng số 4×4 (ưu tiên `2-3`/`3-2` ×4.0, lọc sạch denylist `YL-046`).
 * - Cấm tuyệt đối dùng ASR (`speechScore`, `SpeechRecognition`) để suy thanh điệu (`D-07`).
 */

import { pinyin as pinyinPro } from 'pinyin-pro';
import zhTone3Catalog from '../data/zhTone3Catalog.json';
import type { WordItem } from '../types/curriculum';
import { toSimplifiedHanzi } from '../utils/hanziScript';
import { shuffleWithSeed } from '../utils/shuffle';
import { detectZhPhoneticRelation } from './distractorDiagnostics';

export type ToneDigit = 1 | 2 | 3 | 4 | 5; // 5 = thanh nhẹ (neutral)
export type ToneContourShape = '55' | '35' | '214' | '21' | '51' | 'dot' | 'none';
export type SandhiRuleId = 'tone3-pair' | 'bu-before-t4' | 'yi-sandhi' | 'half-third';

export interface SentenceSyllableSlot {
  index: number;
  /** Ký tự hiển thị (1 chữ Hán, hoặc 2 chữ nhi hoá vd '哪儿', hoặc token Latin vd 'Wi-Fi', hoặc dấu câu). */
  text: string;
  /** Pinyin hiển thị chuẩn chính tả (thanh gốc, vd 'nǐ'). Rỗng nếu là dấu câu. */
  citationPinyin: string;
  /** Pinyin lớp "đọc thật" sau biến điệu (chỉ hiện ở màn luyện nói/bóc câu, vd 'ní'). */
  surfacePinyin: string;
  citationTone: ToneDigit | null;
  surfaceTone: ToneDigit | null;
  /** Hình dáng contour SVG chuẩn Triệu Nguyên Nhậm ('21' cho vị trí nửa thanh 3). */
  contourShape: ToneContourShape;
  sandhiRule?: SandhiRuleId;
  isNonHanzi?: boolean;
  syllableAudio?: string;
}

export interface SentenceToneBreakdown {
  hanzi: string;
  pinyin: string;
  vi?: string;
  audio?: string;
  audioSlow?: string;
  slots: SentenceSyllableSlot[];
  sandhiRulesPresent: SandhiRuleId[];
  /** true nếu khớp 100% mọi âm tiết Hán trong câu từ chuỗi Pinyin gốc; false nếu phải fallback pinyin-pro. */
  aligned: boolean;
}

export interface SandhiEvent {
  index: number;
  hanzi: string;
  rule: SandhiRuleId;
  fromTone: ToneDigit;
  toTone: ToneDigit;
  explainVi: string;
}

export interface SurfaceTonePlan {
  baseTones: ToneDigit[];
  surfaceTones: ToneDigit[];
  halfThirdIndices: number[];
  sandhiEvents: SandhiEvent[];
}

export interface ToneExerciseMeta {
  pair: string;
  surfaceTones: ToneDigit[];
  speakerId?: string;
  suppressToneColorBeforeAnswer: true;
  hidePinyinBeforeAnswer: true;
}

const TONE3_DEEP_SET = new Set<string>(zhTone3Catalog.deepWordIds);
const TONE3_REJECTED_SET = new Set<string>(zhTone3Catalog.rejectedWordIds);

const TONE_MARK_TO_BASE_AND_TONE: Record<string, { base: string; tone: ToneDigit }> = {
  ā: { base: 'a', tone: 1 }, á: { base: 'a', tone: 2 }, ǎ: { base: 'a', tone: 3 }, à: { base: 'a', tone: 4 },
  ē: { base: 'e', tone: 1 }, é: { base: 'e', tone: 2 }, ě: { base: 'e', tone: 3 }, è: { base: 'e', tone: 4 },
  ī: { base: 'i', tone: 1 }, í: { base: 'i', tone: 2 }, ǐ: { base: 'i', tone: 3 }, ì: { base: 'i', tone: 4 },
  ō: { base: 'o', tone: 1 }, ó: { base: 'o', tone: 2 }, ǒ: { base: 'o', tone: 3 }, ò: { base: 'o', tone: 4 },
  ū: { base: 'u', tone: 1 }, ú: { base: 'u', tone: 2 }, ǔ: { base: 'u', tone: 3 }, ù: { base: 'u', tone: 4 },
  ǖ: { base: 'ü', tone: 1 }, ǘ: { base: 'ü', tone: 2 }, ǚ: { base: 'ü', tone: 3 }, ǜ: { base: 'ü', tone: 4 },
  Ā: { base: 'A', tone: 1 }, Á: { base: 'A', tone: 2 }, Ǎ: { base: 'A', tone: 3 }, À: { base: 'A', tone: 4 },
  Ē: { base: 'E', tone: 1 }, É: { base: 'E', tone: 2 }, Ě: { base: 'E', tone: 3 }, È: { base: 'E', tone: 4 },
  Ī: { base: 'I', tone: 1 }, Í: { base: 'I', tone: 2 }, Ǐ: { base: 'I', tone: 3 }, Ì: { base: 'I', tone: 4 },
  Ō: { base: 'O', tone: 1 }, Ó: { base: 'O', tone: 2 }, Ǒ: { base: 'O', tone: 3 }, Ò: { base: 'O', tone: 4 },
  Ū: { base: 'U', tone: 1 }, Ú: { base: 'U', tone: 2 }, Ǔ: { base: 'U', tone: 3 }, Ù: { base: 'U', tone: 4 },
};

const VOWEL_TONE_TABLE: Record<string, [string, string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à', 'a'],
  e: ['ē', 'é', 'ě', 'è', 'e'],
  i: ['ī', 'í', 'ǐ', 'ì', 'i'],
  o: ['ō', 'ó', 'ǒ', 'ò', 'o'],
  u: ['ū', 'ú', 'ǔ', 'ù', 'u'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
  A: ['Ā', 'Á', 'Ǎ', 'À', 'A'],
  E: ['Ē', 'É', 'Ě', 'È', 'E'],
  I: ['Ī', 'Í', 'Ǐ', 'Ì', 'I'],
  O: ['Ō', 'Ó', 'Ǒ', 'Ò', 'O'],
  U: ['Ū', 'Ú', 'Ǔ', 'Ù', 'U'],
};

const PINYIN_VALID_SYLLABLE_RE =
  /^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|ian|uan|van|üan|uai|uei|iou|ia|ie|ua|uo|ue|ve|üe|ai|ei|ao|ou|an|en|in|un|vn|ün|ui|iu|er|a|e|i|o|u|v|ü)r?$/i;

const VI_NON_PINYIN_CHAR_RE = /[ăâđêôơưĂÂĐÊÔƠƯạảãằắặẳẵầấậẩẫẹẻẽềếệểễịỉĩọỏõồốộổỗờớợởỡụủũừứựửữỳýỵỷỹ]/;

/**
 * Kiểm tra nghiêm ngặt một âm tiết Pinyin tiếng Trung chuẩn (chặn rác như `xyz123`, `rác`, số thừa, chữ tiếng Việt).
 * Hỗ trợ dấu thanh Unicode (`nǐ`, `lǚ`) và thanh số (`ni3`, `lv3`, `ma5`).
 */
export function isValidPinyinSyllable(raw: string): boolean {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/^['’"“”‘’([{\s]+|['’"“”‘’)\]}.,!?;:，。？！；：、\s]+$/g, '');
  if (!cleaned || VI_NON_PINYIN_CHAR_RE.test(cleaned)) return false;

  // Chỉ cho phép tối đa 1 chữ số thanh điệu 1..5 ở cuối (chặn xyz123, ma12, 123)
  let body = cleaned;
  const trailingDigit = body.match(/([0-9]+)$/);
  if (trailingDigit) {
    if (trailingDigit[1].length !== 1 || !/^[1-5]$/.test(trailingDigit[1])) return false;
    body = body.slice(0, -1);
  }
  if (!body || /[0-9]/.test(body)) return false;

  // Quy đổi các nguyên âm mang dấu thanh Pinyin về chữ gốc (tối đa 1 dấu thanh trong 1 âm tiết)
  let toneMarks = 0;
  let plain = '';
  for (const ch of Array.from(body)) {
    const mapped = TONE_MARK_TO_BASE_AND_TONE[ch];
    if (mapped) {
      toneMarks += 1;
      plain += mapped.base;
    } else {
      plain += ch;
    }
  }
  if (toneMarks > 1) return false;
  if (toneMarks === 1 && trailingDigit) return false;
  if (!/^[a-zü]+$/i.test(plain)) return false;

  const lower = plain.toLowerCase();
  if (lower.includes('v') && !/^[ln]v/.test(lower)) return false;
  return PINYIN_VALID_SYLLABLE_RE.test(lower);
}

export function validatePinyinBreakdownInput(
  rawHanzi: string,
  rawPinyin: string,
): { ok: true; hanziChars: string[]; pinyinTokens: string[] } | { ok: false; errorVi: string } {
  const nextH = String(rawHanzi ?? '').trim();
  const nextP = String(rawPinyin ?? '').trim();
  const hanziChars = nextH.match(/[\u4E00-\u9FFF]/g) ?? [];
  if (!nextH) {
    return {
      ok: false,
      errorVi: 'Bạn hãy nhập một câu chữ Hán (ví dụ: 老师很忙) hoặc chọn một câu mẫu ở trên nhé.',
    };
  }
  if (VI_NON_PINYIN_CHAR_RE.test(nextH) || hanziChars.length === 0 || /[A-Za-z0-9]/.test(nextH)) {
    return {
      ok: false,
      errorVi:
        'Ô Hán tự chỉ nhận chữ Hán tiếng Trung và dấu câu (ví dụ: 你好吗, 老师很忙) — không nhập chữ Latin, số hay tiếng Việt vào ô này nhé.',
    };
  }
  if (!nextP) {
    return { ok: true, hanziChars, pinyinTokens: [] };
  }
  if (VI_NON_PINYIN_CHAR_RE.test(nextP)) {
    return {
      ok: false,
      errorVi:
        'Ô Pinyin có ký tự tiếng Việt không hợp lệ — hãy nhập Pinyin chuẩn (ví dụ: lǎo shī hěn máng) hoặc để trống để hệ thống tự suy.',
    };
  }
  const pyTokens = nextP
    .split(/[\s']+/)
    .map((t) => t.replace(/^[.,!?;:，。？！；：、]+|[.,!?;:，。？！；：、]+$/g, ''))
    .filter(Boolean);
  const invalidTokens = pyTokens.filter((t) => !isValidPinyinSyllable(t));
  if (invalidTokens.length > 0) {
    return {
      ok: false,
      errorVi: `Âm tiết Pinyin không hợp lệ: "${invalidTokens.slice(0, 3).join(', ')}" — hãy nhập Pinyin tiếng Trung chuẩn (ví dụ: nǐ hǎo, lǎo shī) hoặc để trống để hệ thống tự suy.`,
    };
  }
  if (pyTokens.length !== hanziChars.length) {
    return {
      ok: false,
      errorVi: `Số âm tiết Pinyin (${pyTokens.length}) chưa khớp số chữ Hán (${hanziChars.length}) — hãy kiểm tra lại hoặc để trống ô Pinyin để tự suy nhé.`,
    };
  }
  return { ok: true, hanziChars, pinyinTokens: pyTokens };
}

const CLAUSE_BREAK_RE = /[，。？！；：、,.!?;:—–…]/;
const CHINESE_DIGIT_CHARS = new Set(['零', '〇', '一', '二', '两', '三', '四', '五', '六', '七', '八', '九', '十', '百', '千', '万']);

export function detectToneFromSyllable(syl: string): ToneDigit {
  const s = (syl || '').trim();
  const numMatch = s.match(/([1-5])$/);
  if (numMatch) return Number(numMatch[1]) as ToneDigit;
  for (const ch of s) {
    const info = TONE_MARK_TO_BASE_AND_TONE[ch];
    if (info) return info.tone;
  }
  return 5;
}

export function stripToneFromPinyin(syl: string): string {
  let out = '';
  for (const ch of syl.replace(/[1-5]$/, '')) {
    out += TONE_MARK_TO_BASE_AND_TONE[ch]?.base ?? ch;
  }
  return out;
}

/** Đặt dấu thanh Pinyin chuẩn quốc tế lên 1 âm tiết (hỗ trợ cả âm cuốn lưỡi `-r`, giữ nguyên hoa/thường chữ đầu). */
export function applyToneMarkToSyllable(rawSyllable: string, targetTone: ToneDigit): string {
  const plain = stripToneFromPinyin(rawSyllable.trim());
  if (!plain) return rawSyllable;
  if (targetTone === 5) return plain;

  const lower = plain.toLowerCase();
  let markIdx = -1;
  const idxA = lower.indexOf('a');
  const idxE = lower.indexOf('e');
  const idxOu = lower.indexOf('ou');
  if (idxA >= 0) markIdx = idxA;
  else if (idxE >= 0) markIdx = idxE;
  else if (idxOu >= 0) markIdx = idxOu;
  else {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ('iouü'.includes(lower[i])) {
        markIdx = i;
        break;
      }
    }
  }
  if (markIdx < 0) return plain;
  const ch = plain[markIdx];
  const table = VOWEL_TONE_TABLE[ch];
  if (!table) return plain;
  return plain.slice(0, markIdx) + table[targetTone - 1] + plain.slice(markIdx + 1);
}

export function contourShapeForTone(tone: ToneDigit | null, isHalfThird = false): ToneContourShape {
  if (tone === null) return 'none';
  if (tone === 1) return '55';
  if (tone === 2) return '35';
  if (tone === 3) return isHalfThird ? '21' : '214';
  if (tone === 4) return '51';
  return 'dot';
}

/** Tách token Pinyin dính liền không dấu cách (vd `Zhōngguó` -> `['Zhōng', 'guó']`, `nǐhǎo` -> `['nǐ', 'hǎo']`). */
export function splitPinyinWordIfJoined(tok: string): string[] {
  const clean = tok.trim();
  if (!clean) return [];
  const plain = stripToneFromPinyin(clean).toLowerCase();
  if (PINYIN_VALID_SYLLABLE_RE.test(plain)) return [clean];

  // Quy hoạch động tách âm tiết Pinyin dài nhất hợp lệ từ trái sang phải (giữ nguyên dấu thanh)
  const chars = Array.from(clean);
  const plains = chars.map((c) => (TONE_MARK_TO_BASE_AND_TONE[c]?.base ?? c).toLowerCase());
  const n = chars.length;
  const memo = new Map<number, string[] | null>();

  const dfs = (pos: number): string[] | null => {
    if (pos === n) return [];
    if (memo.has(pos)) return memo.get(pos)!;
    const maxLen = Math.min(7, n - pos);
    for (let len = maxLen; len >= 1; len--) {
      const segPlain = plains.slice(pos, pos + len).join('');
      if (!PINYIN_VALID_SYLLABLE_RE.test(segPlain)) continue;
      // Tránh tách chữ `n`/`g`/`r` cô lập khi phía trước cần ghép vần
      const rest = dfs(pos + len);
      if (rest !== null) {
        const res = [chars.slice(pos, pos + len).join(''), ...rest];
        memo.set(pos, res);
        return res;
      }
    }
    memo.set(pos, null);
    return null;
  };

  return dfs(0) ?? [clean];
}

interface RawHanziUnit {
  kind: 'hanzi' | 'latin' | 'punct';
  text: string;
}

function tokenizeHanziSentence(hanzi: string): RawHanziUnit[] {
  const s = toSimplifiedHanzi(hanzi || '');
  const units: RawHanziUnit[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[\u4e00-\u9fff]/.test(ch)) {
      units.push({ kind: 'hanzi', text: ch });
      i += 1;
      continue;
    }
    if (/[A-Za-z0-9]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9\-'.:]/.test(s[j])) {
        // Không nuốt dấu chấm/hai chấm đứng cuối câu
        if (/[.:]/.test(s[j]) && (j + 1 >= s.length || !/[A-Za-z0-9]/.test(s[j + 1]))) break;
        j += 1;
      }
      units.push({ kind: 'latin', text: s.slice(i, j) });
      i = j;
      continue;
    }
    units.push({ kind: 'punct', text: ch });
    i += 1;
  }
  return units;
}

function tokenizePinyinRawTokens(
  pinyinStr: string,
  latinWordsInHanzi: ReadonlySet<string>,
  hanziCount: number,
): string[] {
  // Xoá dấu ngoặc kép/chấm lửng/dấu câu nhưng GIỮ token Latin (Wi-Fi, HSK1, 30, ...) và âm tiết Pinyin
  const cleaned = (pinyinStr || '')
    .replace(/[“”‘’"()（）《》【】\[\]—–…·、，。！？；：,!?;:]/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .replace(/([a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])'([a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])/gi, '$1 $2')
    .trim();

  if (!cleaned) return [];
  const rough = cleaned.split(/\s+/).filter((t) => /[A-Za-z0-9üāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(t));

  // Nếu số token tách bằng khoảng trắng đã khớp (hoặc >=) số chữ Hán + token Latin, không tách cưỡng ép các âm tiết đơn hợp lệ
  const nonLatinRough = rough.filter((t) => !latinWordsInHanzi.has(t.toLowerCase()));
  const needsJoinedSplit = nonLatinRough.length < hanziCount;
  if (!needsJoinedSplit) {
    return rough;
  }

  const out: string[] = [];
  for (const tok of rough) {
    const low = tok.toLowerCase();
    // Giữ nguyên token Latin/số xuất hiện trong câu Hán (vd Wi-Fi, Yubao, Bill, 30)
    if (latinWordsInHanzi.has(low) || /^\d/.test(tok) || tok.includes('-')) {
      out.push(tok);
      continue;
    }
    // Hỗ trợ tách âm tiết Pinyin ghép dính (vd `nǐhǎo` -> `nǐ`, `hǎo`)
    const pieces = splitPinyinWordIfJoined(tok);
    for (const p of pieces) out.push(p);
  }
  return out;
}

function isStandaloneErSyllable(py: string): boolean {
  const plain = stripToneFromPinyin(py).toLowerCase();
  return plain === 'er';
}

function isErhuaPinyinToken(py: string): boolean {
  const plain = stripToneFromPinyin(py).toLowerCase();
  return plain.length >= 2 && plain.endsWith('r') && !isStandaloneErSyllable(py);
}

/**
 * Xác định chữ `一` tại vị trí `slotIdx` có thuộc ngoại lệ đếm số / số thứ tự hay không (SPEC-THANH-DIEU Mục 2.1):
 * - Đứng sau `第` (`第一`),
 * - Đứng trước dấu ngắt/dấu liệt kê (`一、二、三`),
 * - Đứng trong dãy đếm số (`一二三`, `十一`, `二十一`, `二零二一`),
 * - Đứng cuối vế/cuối câu.
 */
function isYiCountingOrOrdinal(
  hanziSlots: Array<{ text: string; clauseAfter: boolean; clauseBefore: boolean }>,
  idx: number,
): boolean {
  const cur = hanziSlots[idx];
  if (!cur || !cur.text.startsWith('一')) return false;
  if (cur.clauseAfter || idx >= hanziSlots.length - 1) return true;

  const prev = idx > 0 && !cur.clauseBefore ? hanziSlots[idx - 1] : null;
  const next = idx + 1 < hanziSlots.length && !cur.clauseAfter ? hanziSlots[idx + 1] : null;

  if (prev && prev.text === '第') return true;
  if (prev && CHINESE_DIGIT_CHARS.has(prev.text)) return true;
  if (next && (next.text === '二' || next.text === '零' || next.text === '〇')) return true;
  return false;
}

/**
 * Áp đủ 4 quy tắc biến điệu lên danh sách âm tiết Hán của câu (SPEC-THANH-DIEU Mục 2.1):
 * 1) `bu-before-t4`: `不` đứng trước Thanh 4 (trong cùng vế) -> Thanh 2 (`bú`)
 * 2) `yi-sandhi`: `一` (trừ đếm số/thứ tự) đứng trước Thanh 4 -> Thanh 2 (`yí`), trước Thanh 1/2/3 -> Thanh 4 (`yì`)
 * 3) `tone3-pair`: chuỗi Thanh 3 liên tiếp trong cùng vế -> Thanh 3 đứng trước Thanh 3 đổi sang Thanh 2
 * 4) `half-third`: âm tiết mang `surfaceTone === 3` đứng ngay trước Thanh 1/2/4/5 trong cùng vế -> nửa thanh 3 (`'21'`)
 */
function applyFourSandhiRulesOnUnits(
  units: Array<{ text: string; baseTone: ToneDigit; clauseBefore: boolean; clauseAfter: boolean }>,
): SurfaceTonePlan {
  const baseTones: ToneDigit[] = units.map((u) => u.baseTone);
  const surfaceTones: ToneDigit[] = [...baseTones];
  const sandhiEvents: SandhiEvent[] = [];

  // Bước 1 & 2: 不 và 一 (trong cùng vế, tôn trọng ngoại lệ đếm số & số thứ tự)
  for (let i = 0; i < units.length - 1; i++) {
    if (units[i].clauseAfter) continue;
    const ch = units[i].text;
    const nextTone = surfaceTones[i + 1];

    if (ch === '不' && baseTones[i] !== 5 && nextTone === 4) {
      surfaceTones[i] = 2;
      sandhiEvents.push({
        index: i,
        hanzi: ch,
        rule: 'bu-before-t4',
        fromTone: baseTones[i],
        toTone: 2,
        explainVi: `Chữ "不" đứng trước Thanh 4 ("${units[i + 1].text}") đọc đổi thành "bú" (Thanh 2).`,
      });
    } else if (ch === '一' && baseTones[i] !== 5 && !isYiCountingOrOrdinal(units, i)) {
      if (nextTone === 4) {
        surfaceTones[i] = 2;
        sandhiEvents.push({
          index: i,
          hanzi: ch,
          rule: 'yi-sandhi',
          fromTone: baseTones[i],
          toTone: 2,
          explainVi: `Chữ "一" đứng trước Thanh 4 ("${units[i + 1].text}") đọc đổi thành "yí" (Thanh 2).`,
        });
      } else if (nextTone === 1 || nextTone === 2 || nextTone === 3) {
        surfaceTones[i] = 4;
        sandhiEvents.push({
          index: i,
          hanzi: ch,
          rule: 'yi-sandhi',
          fromTone: baseTones[i],
          toTone: 4,
          explainVi: `Chữ "一" đứng trước Thanh ${nextTone} ("${units[i + 1].text}") đọc đổi thành "yì" (Thanh 4).`,
        });
      }
    }
  }

  // Bước 3: Biến điệu Thanh 3 + Thanh 3 (không băng qua dấu ngắt vế)
  for (let i = 0; i < units.length - 1; i++) {
    if (units[i].clauseAfter) continue;
    if (surfaceTones[i] === 3 && surfaceTones[i + 1] === 3) {
      surfaceTones[i] = 2;
      sandhiEvents.push({
        index: i,
        hanzi: units[i].text,
        rule: 'tone3-pair',
        fromTone: 3,
        toTone: 2,
        explainVi: `Hai Thanh 3 liền nhau ("${units[i].text}${units[i + 1].text}") → âm đầu đọc vút lên như Thanh 2.`,
      });
    }
  }

  // Bước 4: Quy tắc 4 — Nửa thanh 3 (contour '21'): Thanh 3 bề mặt đứng ngay trước Thanh 1/2/4/5 trong cùng vế
  const halfThirdIndices: number[] = [];
  for (let i = 0; i < units.length - 1; i++) {
    if (units[i].clauseAfter) continue;
    const nextTone = surfaceTones[i + 1];
    if (surfaceTones[i] === 3 && (nextTone === 1 || nextTone === 2 || nextTone === 4 || nextTone === 5)) {
      halfThirdIndices.push(i);
      sandhiEvents.push({
        index: i,
        hanzi: units[i].text,
        rule: 'half-third',
        fromTone: 3,
        toTone: 3,
        explainVi: `Nửa Thanh 3 (21): "${units[i].text}" đứng trước Thanh ${nextTone === 5 ? 'nhẹ' : nextTone} chỉ hạ thấp gọn, không hất lên.`,
      });
    }
  }

  return { baseTones, surfaceTones, halfThirdIndices, sandhiEvents };
}

/**
 * Hợp nhất 1 hàm thuần chuẩn tính kế hoạch thanh bề mặt (4 quy tắc gồm nửa thanh 3 + ngoại lệ đếm số `一`) — YL-142.
 */
export function computeZhSurfaceTonePlan(hanzi: string, pinyinStr: string): SurfaceTonePlan {
  const breakdown = alignSentenceSyllables(hanzi, pinyinStr);
  const hanziSlots = breakdown.slots.filter((s) => !s.isNonHanzi && s.citationTone !== null);
  const baseTones: ToneDigit[] = hanziSlots.map((s) => s.citationTone!);
  const surfaceTones: ToneDigit[] = hanziSlots.map((s) => s.surfaceTone!);
  const halfThirdIndices: number[] = [];
  const sandhiEvents: SandhiEvent[] = [];

  hanziSlots.forEach((slot, idx) => {
    if (slot.contourShape === '21') halfThirdIndices.push(idx);
    if (slot.sandhiRule) {
      sandhiEvents.push({
        index: idx,
        hanzi: slot.text,
        rule: slot.sandhiRule,
        fromTone: slot.citationTone!,
        toTone: slot.surfaceTone!,
        explainVi:
          slot.sandhiRule === 'half-third'
            ? `Nửa Thanh 3 (21): "${slot.text}" chỉ hạ giọng thấp gọn.`
            : `"${slot.text}" đổi từ Thanh ${slot.citationTone} sang Thanh ${slot.surfaceTone} (${slot.surfacePinyin}).`,
      });
    }
  });

  return { baseTones, surfaceTones, halfThirdIndices, sandhiEvents };
}

/**
 * Thuật toán `alignSentenceSyllables(hanzi, pinyin)` — xử lý triệt để 100% 4 mẫu ngoại lệ của kho ZH (1.585 câu):
 * 1) Token Latin/số (`Wi-Fi`, `Yubao`, `Bill`, `30`...)
 * 2) Âm cuốn lưỡi 儿 hoá (`哪儿 → nǎr`, `一点儿 → yì diǎnr`, `有点儿 → yǒu diǎnr`)
 * 3) Dấu ngoặc kép/chấm lửng đứng tách khoảng trắng (`“`, `”`, `……`)
 * 4) Fallback `pinyin-pro` cho câu thiếu dấu cách/dữ liệu lạ (`aligned: false`, 0 crash)
 */
export function alignSentenceSyllables(
  hanzi: string,
  pinyinStr: string,
  opts?: {
    vi?: string;
    audio?: string;
    audioSlow?: string;
    syllableAudioMap?: Record<string, string>;
  },
): SentenceToneBreakdown {
  const rawUnits = tokenizeHanziSentence(hanzi);
  const latinWords = new Set(
    rawUnits.filter((u) => u.kind === 'latin').map((u) => u.text.toLowerCase()),
  );
  const hanziCount = rawUnits.filter((u) => u.kind === 'hanzi').length;
  const pyTokens = tokenizePinyinRawTokens(pinyinStr, latinWords, hanziCount);

  // Thử khớp tuyến tính có hỗ trợ gộp X+儿 và bỏ qua/khớp token Latin/số
  interface DraftSlot {
    text: string;
    citationPinyin: string;
    isNonHanzi: boolean;
    isClauseBreak: boolean;
  }

  const draft: DraftSlot[] = [];
  let uIdx = 0;
  let pIdx = 0;
  let aligned = true;

  while (uIdx < rawUnits.length) {
    const u = rawUnits[uIdx];

    if (u.kind === 'punct') {
      draft.push({
        text: u.text,
        citationPinyin: '',
        isNonHanzi: true,
        isClauseBreak: CLAUSE_BREAK_RE.test(u.text),
      });
      uIdx += 1;
      continue;
    }

    if (u.kind === 'latin') {
      const expectedLow = u.text.toLowerCase();
      // Nếu pIdx khớp token Latin hoặc số tương ứng thì ăn token đó
      if (pIdx < pyTokens.length && pyTokens[pIdx].toLowerCase() === expectedLow) {
        draft.push({
          text: u.text,
          citationPinyin: pyTokens[pIdx],
          isNonHanzi: true,
          isClauseBreak: false,
        });
        pIdx += 1;
      } else if (/^\d+$/.test(u.text) && pIdx < pyTokens.length && /^\d+$/.test(pyTokens[pIdx])) {
        draft.push({
          text: u.text,
          citationPinyin: pyTokens[pIdx],
          isNonHanzi: true,
          isClauseBreak: false,
        });
        pIdx += 1;
      } else {
        // Ví dụ số Ả Rập trong Hán nhưng Pinyin viết bằng chữ hoặc bỏ qua -> vẫn giữ đơn vị hiển thị sạch
        draft.push({
          text: u.text,
          citationPinyin: u.text,
          isNonHanzi: true,
          isClauseBreak: false,
        });
      }
      uIdx += 1;
      continue;
    }

    // u.kind === 'hanzi'
    // Nếu còn token Latin thừa ở pIdx không khớp chữ Hán nào, trượt qua nếu trùng chữ số/Latin
    while (pIdx < pyTokens.length && latinWords.has(pyTokens[pIdx].toLowerCase())) {
      pIdx += 1;
    }

    // Kiểm tra gộp âm cuốn lưỡi 儿 hoá: `X` + `儿` khớp với 1 token Pinyin đuôi `-r` (vd `哪儿` ↔ `nǎr`, `点儿` ↔ `diǎnr`)
    const nextUnit = uIdx + 1 < rawUnits.length ? rawUnits[uIdx + 1] : null;
    if (
      nextUnit &&
      nextUnit.kind === 'hanzi' &&
      nextUnit.text === '儿' &&
      pIdx < pyTokens.length &&
      isErhuaPinyinToken(pyTokens[pIdx])
    ) {
      draft.push({
        text: `${u.text}儿`,
        citationPinyin: pyTokens[pIdx],
        isNonHanzi: false,
        isClauseBreak: false,
      });
      uIdx += 2;
      pIdx += 1;
      continue;
    }

    if (pIdx < pyTokens.length) {
      draft.push({
        text: u.text,
        citationPinyin: pyTokens[pIdx],
        isNonHanzi: false,
        isClauseBreak: false,
      });
      uIdx += 1;
      pIdx += 1;
    } else {
      aligned = false;
      break;
    }
  }

  // Nếu vẫn dư token Pinyin không phải Latin/số -> đánh dấu lệch để fallback an toàn
  while (pIdx < pyTokens.length && latinWords.has(pyTokens[pIdx].toLowerCase())) {
    pIdx += 1;
  }
  if (pIdx < pyTokens.length) {
    aligned = false;
  }

  // Nếu không khớp hoàn hảo 1-1: fallback `pinyin-pro` từng chữ Hán để 100% câu vẫn bóc được không bao giờ crash!
  let finalDraft = draft;
  if (!aligned) {
    finalDraft = [];
    const hanziCharsOnly = rawUnits.filter((u) => u.kind === 'hanzi').map((u) => u.text).join('');
    const fallbackArr = hanziCharsOnly
      ? (pinyinPro(hanziCharsOnly, { type: 'array', toneType: 'symbol' }) as string[])
      : [];
    let fbIdx = 0;
    for (const u of rawUnits) {
      if (u.kind === 'punct') {
        finalDraft.push({
          text: u.text,
          citationPinyin: '',
          isNonHanzi: true,
          isClauseBreak: CLAUSE_BREAK_RE.test(u.text),
        });
      } else if (u.kind === 'latin') {
        finalDraft.push({
          text: u.text,
          citationPinyin: u.text,
          isNonHanzi: true,
          isClauseBreak: false,
        });
      } else {
        finalDraft.push({
          text: u.text,
          citationPinyin: fallbackArr[fbIdx] ?? '',
          isNonHanzi: false,
          isClauseBreak: false,
        });
        fbIdx += 1;
      }
    }
  }

  // Trích riêng các ô Hán tự kèm ranh giới vế để áp 4 quy tắc biến điệu
  const hanziIndicesInDraft: number[] = [];
  const hanziSandhiInput: Array<{ text: string; baseTone: ToneDigit; clauseBefore: boolean; clauseAfter: boolean }> = [];

  for (let i = 0; i < finalDraft.length; i++) {
    const item = finalDraft[i];
    if (item.isNonHanzi) continue;
    const prevBreak = i > 0 && finalDraft[i - 1].isClauseBreak;
    const nextBreak = i + 1 < finalDraft.length && finalDraft[i + 1].isClauseBreak;
    hanziIndicesInDraft.push(i);
    hanziSandhiInput.push({
      text: item.text,
      baseTone: detectToneFromSyllable(item.citationPinyin),
      clauseBefore: prevBreak,
      clauseAfter: nextBreak,
    });
  }

  const plan = applyFourSandhiRulesOnUnits(hanziSandhiInput);
  const halfThirdSet = new Set(plan.halfThirdIndices);
  const ruleByHanziIdx = new Map<number, SandhiRuleId>();
  for (const ev of plan.sandhiEvents) {
    // Ưu tiên quy tắc đổi thanh thật (`bu-before-t4`, `yi-sandhi`, `tone3-pair`) nếu cùng vị trí
    if (!ruleByHanziIdx.has(ev.index) || ev.rule !== 'half-third') {
      ruleByHanziIdx.set(ev.index, ev.rule);
    }
  }

  const draftIdxToHanziPos = new Map<number, number>();
  hanziIndicesInDraft.forEach((dIdx, hPos) => draftIdxToHanziPos.set(dIdx, hPos));

  const slots: SentenceSyllableSlot[] = finalDraft.map((item, idx) => {
    const hPos = draftIdxToHanziPos.get(idx);
    if (item.isNonHanzi || hPos === undefined) {
      return {
        index: idx,
        text: item.text,
        citationPinyin: item.citationPinyin,
        surfacePinyin: item.citationPinyin,
        citationTone: null,
        surfaceTone: null,
        contourShape: 'none',
        isNonHanzi: true,
      };
    }

    const citationTone = plan.baseTones[hPos];
    const surfaceTone = plan.surfaceTones[hPos];
    const isHalfThird = halfThirdSet.has(hPos);
    const sandhiRule = ruleByHanziIdx.get(hPos);
    const surfacePinyin =
      surfaceTone !== citationTone
        ? applyToneMarkToSyllable(item.citationPinyin, surfaceTone)
        : item.citationPinyin;
    const audioKey = surfacePinyin.toLowerCase();

    return {
      index: idx,
      text: item.text,
      citationPinyin: item.citationPinyin,
      surfacePinyin,
      citationTone,
      surfaceTone,
      contourShape: contourShapeForTone(surfaceTone, isHalfThird),
      sandhiRule,
      isNonHanzi: false,
      syllableAudio: opts?.syllableAudioMap?.[audioKey],
    };
  });

  const sandhiRulesPresent = Array.from(new Set(plan.sandhiEvents.map((e) => e.rule)));

  return {
    hanzi,
    pinyin: pinyinStr,
    vi: opts?.vi,
    audio: opts?.audio,
    audioSlow: opts?.audioSlow,
    slots,
    sandhiRulesPresent,
    aligned,
  };
}

// =========================================================================
// MA TRẬN CẶP THANH 4×4 (ĐỦ 20 CẶP) & BỘ CHỌN TRỌNG SỐ CHO NGƯỜI VIỆT (YL-142)
// =========================================================================

/** Đủ 20 cặp thanh điệu (16 cặp 1..4 × 1..4 + 4 cặp thanh nhẹ 1..4 × 5). */
export const ALL_20_TONE_PAIRS: readonly string[] = [
  '1-1', '1-2', '1-3', '1-4',
  '2-1', '2-2', '2-3', '2-4',
  '3-1', '3-2', '3-3', '3-4',
  '4-1', '4-2', '4-3', '4-4',
  '1-5', '2-5', '3-5', '4-5',
] as const;

/** Bảng trọng số ưu tiên theo bản đồ lỗi người học Việt Nam (SPEC-THANH-DIEU Mục 2.3). */
export const TONE_PAIR_WEIGHTS: Readonly<Record<string, number>> = {
  // Nhóm ưu tiên 1 (×4.0): cặp nhầm số 1 của người Việt
  '2-3': 4.0,
  '3-2': 4.0,
  // Nhóm ưu tiên 2 (×2.5): biến điệu & các cặp hay trượt
  '3-3': 2.5,
  '2-2': 2.5,
  '3-1': 2.5,
  '3-4': 2.5,
  '1-4': 2.5,
  '4-1': 2.5,
  // Nhóm còn lại (×1.0)
  '1-1': 1.0,
  '1-2': 1.0,
  '1-3': 1.0,
  '2-1': 1.0,
  '2-4': 1.0,
  '4-2': 1.0,
  '4-3': 1.0,
  '4-4': 1.0,
  '1-5': 1.0,
  '2-5': 1.0,
  '3-5': 1.0,
  '4-5': 1.0,
};

export function getTonePairWeight(pair: string): number {
  return TONE_PAIR_WEIGHTS[pair] ?? 1.0;
}

const wordSurfaceTonePairMemo = new Map<string, string | null>();

/** Tính cặp thanh BỀ MẶT của từ 2 âm tiết (vd `你好` -> `'2-3'`, `不是` -> `'2-4'`), có memo hóa O(1). */
export function getWordSurfaceTonePair(word: Pick<WordItem, 'hanzi' | 'pinyin'>): string | null {
  const key = `${word.hanzi}\t${word.pinyin}`;
  if (wordSurfaceTonePairMemo.has(key)) return wordSurfaceTonePairMemo.get(key)!;
  const plan = computeZhSurfaceTonePlan(word.hanzi, word.pinyin);
  const res = plan.surfaceTones.length === 2 ? `${plan.surfaceTones[0]}-${plan.surfaceTones[1]}` : null;
  if (wordSurfaceTonePairMemo.size > 4000) wordSurfaceTonePairMemo.clear();
  wordSurfaceTonePairMemo.set(key, res);
  return res;
}

function nextSeededUnit(seed: number): number {
  let x = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}

/**
 * Bộ chọn từ 2 âm tiết theo trọng số ma trận 4×4 (`selectWeightedTonePairWord` — YL-142):
 * - Cấm tuyệt đối mọi từ thuộc `rejectedWordIds` của `YL-046` (`zhTone3Catalog.json`).
 * - Lấy mẫu 2 tầng theo ô cặp thanh:
 *   Tầng 1: chọn ô cặp thanh có sẵn theo trọng số `TONE_PAIR_WEIGHTS` (nên `2-3`/`3-2` LUÔN có mật độ cao nhất dù số từ gốc ít hơn `4-4`!).
 *   Tầng 2: chọn từ trong ô đó (ưu tiên từ thuộc nhóm `deepWordIds` của `YL-046`).
 */
export function selectWeightedTonePairWord(
  words: readonly WordItem[],
  seed: number,
  opts?: { weaknessBoostPairs?: readonly string[] },
): { word: WordItem; pair: string } | null {
  const buckets = new Map<string, WordItem[]>();

  for (const w of words) {
    if (!w || !w.id || !w.hanzi || !w.pinyin) continue;
    if (TONE3_REJECTED_SET.has(w.id)) continue;
    const pair = getWordSurfaceTonePair(w);
    if (!pair || !(pair in TONE_PAIR_WEIGHTS)) continue;
    const arr = buckets.get(pair) ?? [];
    arr.push(w);
    buckets.set(pair, arr);
  }

  if (buckets.size === 0) return null;

  const boostSet = new Set(opts?.weaknessBoostPairs ?? []);
  const availablePairs = Array.from(buckets.keys()).sort();
  let totalWeight = 0;
  const weighted = availablePairs.map((pair) => {
    const baseW = getTonePairWeight(pair);
    const effectiveW = boostSet.has(pair) ? baseW * 1.6 : baseW;
    totalWeight += effectiveW;
    return { pair, weight: effectiveW };
  });

  let roll = nextSeededUnit(seed) * totalWeight;
  let pickedPair = weighted[0].pair;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) {
      pickedPair = entry.pair;
      break;
    }
  }

  const candidates = buckets.get(pickedPair) ?? [];
  const deepCandidates = candidates.filter((w) => TONE3_DEEP_SET.has(w.id));
  const pool = deepCandidates.length > 0 ? deepCandidates : candidates;
  const pickIdx = Math.floor(nextSeededUnit(seed + 7919) * pool.length) % pool.length;
  return { word: pool[pickIdx], pair: pickedPair };
}

/** Chọn 3 cặp thanh nhiễu gần nhất với `correctPair` từ đủ 20 cặp `ALL_20_TONE_PAIRS`. */
export function pickConfusableTonePairDistractors(correctPair: string, seed: number): string[] {
  const [c1, c2] = correctPair.split('-');
  const priority: string[] = [];

  // 1) Đảo ngược cặp (vd 2-3 <-> 3-2) — cực giá trị cho luyện tai!
  const reversed = `${c2}-${c1}`;
  if (reversed !== correctPair && ALL_20_TONE_PAIRS.includes(reversed)) {
    priority.push(reversed);
  }

  // 2) Cặp chỉ lệch 1 thanh ở vị trí 1 hoặc 2 (đặc biệt hoán đổi 2 <-> 3 và 1 <-> 4)
  const swapTone = (t: string): string[] => {
    if (t === '2') return ['3', '1', '4'];
    if (t === '3') return ['2', '4', '1'];
    if (t === '1') return ['4', '2', '3'];
    if (t === '4') return ['1', '3', '2'];
    return ['3', '1', '2'];
  };
  for (const alt1 of swapTone(c1)) {
    const p = `${alt1}-${c2}`;
    if (p !== correctPair && !priority.includes(p) && ALL_20_TONE_PAIRS.includes(p)) {
      priority.push(p);
    }
  }
  for (const alt2 of swapTone(c2)) {
    const p = `${c1}-${alt2}`;
    if (p !== correctPair && !priority.includes(p) && ALL_20_TONE_PAIRS.includes(p)) {
      priority.push(p);
    }
  }

  const remaining = shuffleWithSeed(
    ALL_20_TONE_PAIRS.filter((p) => p !== correctPair && !priority.includes(p)),
    seed + 19,
  );
  const topPool = [...priority.slice(0, 4), ...remaining];
  const chosen: string[] = [];
  if (priority.length > 0) chosen.push(priority[0]);
  for (const p of shuffleWithSeed(topPool.slice(1, 7), seed + 37)) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  for (const p of remaining) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  return chosen.slice(0, 3);
}

export interface ToneMinimalPairChoice {
  wordId: string;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  isCorrect: boolean;
  diagTag?: 'tone-only';
  diagDetail?: string;
}

export interface ToneMinimalPairQuestion {
  id: string;
  kind: 'tone-minimal-pair';
  targetWord: WordItem;
  contrastWord: WordItem;
  options: ToneMinimalPairChoice[];
  hidePinyinBeforeAnswer: true;
  suppressToneColorBeforeAnswer: true;
  verifiedInTaughtSet: true;
}

/**
 * Sinh bài cặp tối thiểu khác thanh cùng vần (`tone-minimal-pair`, vd `买 mǎi` vs `卖 mài`) 100% trong `taught_set`,
 * lọc sạch denylist `YL-046` và ẩn Pinyin + màu thanh trước khi trả lời (`D-07`).
 */
export function buildToneMinimalPairQuestion(
  taughtWords: readonly WordItem[],
  seed: number,
): ToneMinimalPairQuestion | null {
  const eligible = taughtWords.filter((w) => w && w.id && w.hanzi && w.pinyin && !TONE3_REJECTED_SET.has(w.id));
  const pairs: Array<{ a: WordItem; b: WordItem; detail: string }> = [];

  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i];
      const b = eligible[j];
      if (a.hanzi === b.hanzi) continue;
      const rel = detectZhPhoneticRelation(a.pinyin, b.pinyin);
      if (rel?.tag === 'tone-only') {
        pairs.push({ a, b, detail: rel.detail || 'tone' });
      }
    }
  }

  if (pairs.length === 0) return null;
  const idx = Math.floor(nextSeededUnit(seed + 101) * pairs.length) % pairs.length;
  const chosen = pairs[idx];
  const flip = nextSeededUnit(seed + 211) >= 0.5;
  const target = flip ? chosen.b : chosen.a;
  const contrast = flip ? chosen.a : chosen.b;
  const rel = detectZhPhoneticRelation(target.pinyin, contrast.pinyin);

  const options = shuffleWithSeed<ToneMinimalPairChoice>(
    [
      {
        wordId: target.id,
        hanzi: target.hanzi,
        pinyin: target.pinyin,
        meaningVi: target.meaningVi,
        isCorrect: true,
      },
      {
        wordId: contrast.id,
        hanzi: contrast.hanzi,
        pinyin: contrast.pinyin,
        meaningVi: contrast.meaningVi,
        isCorrect: false,
        diagTag: 'tone-only',
        diagDetail: rel?.detail || chosen.detail,
      },
    ],
    seed + 307,
  );

  return {
    id: `tone-min-${target.id}-${contrast.id}`,
    kind: 'tone-minimal-pair',
    targetWord: target,
    contrastWord: contrast,
    options,
    hidePinyinBeforeAnswer: true,
    suppressToneColorBeforeAnswer: true,
    verifiedInTaughtSet: true,
  };
}
