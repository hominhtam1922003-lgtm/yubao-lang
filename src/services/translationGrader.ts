/**
 * Bộ Chấm Dịch Tự Do Thông Minh chuẩn Duolingo (`translationGrader.ts`):
 * - Chấm tiếng Việt linh hoạt: chấp nhận ~30 cụm đồng nghĩa tự nhiên (đại từ, động từ,
 *   lịch sự, tiểu từ cuối câu), chấp nhận đảo vị trí trạng ngữ thời gian hợp lệ trong tiếng Việt
 *   ("Hôm nay tôi đi học" ↔ "Tôi đi học hôm nay") và dung sai 1 lỗi gõ phím (Levenshtein ≤ 1).
 * - Chấm tiếng Trung 2 lớp chuẩn sư phạm (YL-007):
 *   + Giản thể / Phồn thể khớp trực tiếp.
 *   + Pinyin chấm tách 2 lớp: (1) lớp âm tiết cơ sở & (2) lớp thanh điệu bề mặt SAU biến điệu
 *     (3+3 → 2+3 vd 你好 = [2,3]; 不 trước T4 → T2; 一 trước T4 → T2, trước T1/2/3 → T4).
 *     Hỗ trợ cả Pinyin dấu thanh (`ní hǎo`) lẫn số thanh (`ni2 hao3`, `ni2hao3`).
 *     Sai thanh / bỏ dấu thanh (khi từ mang thanh 1–4) → CHẤM SAI (`ok: false`, `toneError: true`)
 *     kèm mã chẩn đoán `zh.write.tone.<exp>-><got>`!
 */

import type { DistractorRelationTag } from './distractorDiagnostics';
import { toSimplifiedHanzi } from '../utils/hanziScript';

export type ToneNumber = 1 | 2 | 3 | 4 | 5;

export interface ParsedPinyinSyllable {
  raw: string;
  base: string; // không dấu, v -> u, ü -> u
  tone: ToneNumber;
  hasExplicitTone: boolean;
}

export interface PinyinTwoLayerResult {
  ok: boolean;
  syllableOk: boolean;
  toneOk: boolean;
  toneError?: boolean;
  expectedSurfaceTones: ToneNumber[];
  userTones: ToneNumber[];
  mismatchIndex?: number;
  diagTag?: DistractorRelationTag;
  diagCode?: string;
  note?: string;
}

export function normalizeViAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePinyinInput(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'u')
    .replace(/v/g, 'u')
    .replace(/[1-5]/g, '')
    .replace(/[^a-z]/g, '');
}

const TONE_MARK_TO_NUM: Record<string, ToneNumber> = {
  ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
  á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
  ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
  à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
};

function stripToneMarksToBase(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'u')
    .replace(/v/g, 'u')
    .replace(/[1-5]/g, '')
    .replace(/[^a-z]/g, '');
}

function detectToneInToken(tok: string): { tone: ToneNumber; explicit: boolean } {
  const lower = tok.toLowerCase();
  const numMatch = /([1-5])$/.exec(lower);
  if (numMatch) {
    return { tone: Number(numMatch[1]) as ToneNumber, explicit: true };
  }
  for (const ch of lower) {
    const mapped = TONE_MARK_TO_NUM[ch];
    if (mapped) return { tone: mapped, explicit: true };
  }
  return { tone: 5, explicit: false };
}

// Tập âm tiết Pinyin cơ sở (chuẩn không thanh, v/ü quy về u) để tách chuỗi viết liền như `xuéxí`, `nǐhǎo`
const VALID_PINYIN_SYLLABLES = new Set([
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er',
  'ba', 'bo', 'bai', 'bei', 'bao', 'ban', 'ben', 'bang', 'beng', 'bi', 'bie', 'biao', 'bian', 'bin', 'bing', 'bu',
  'pa', 'po', 'pai', 'pei', 'pao', 'pou', 'pan', 'pen', 'pang', 'peng', 'pi', 'pie', 'piao', 'pian', 'pin', 'ping', 'pu',
  'ma', 'mo', 'me', 'mai', 'mei', 'mao', 'mou', 'man', 'men', 'mang', 'meng', 'mi', 'mie', 'miao', 'miu', 'mian', 'min', 'ming', 'mu',
  'fa', 'fo', 'fei', 'fou', 'fan', 'fen', 'fang', 'feng', 'fu',
  'da', 'de', 'dai', 'dei', 'dao', 'dou', 'dan', 'den', 'dang', 'deng', 'dong', 'di', 'dia', 'die', 'diao', 'diu', 'dian', 'ding', 'du', 'duo', 'dui', 'duan', 'dun',
  'ta', 'te', 'tai', 'tei', 'tao', 'tou', 'tan', 'tang', 'teng', 'tong', 'ti', 'tie', 'tiao', 'tian', 'ting', 'tu', 'tuo', 'tui', 'tuan', 'tun',
  'na', 'ne', 'nai', 'nei', 'nao', 'nou', 'nan', 'nen', 'nang', 'neng', 'nong', 'ni', 'nie', 'niao', 'niu', 'nian', 'nin', 'niang', 'ning', 'nu', 'nuo', 'nuan', 'nue',
  'la', 'lo', 'le', 'lai', 'lei', 'lao', 'lou', 'lan', 'lang', 'leng', 'long', 'li', 'lia', 'lie', 'liao', 'liu', 'lian', 'lin', 'liang', 'ling', 'lu', 'luo', 'luan', 'lun', 'lue',
  'ga', 'ge', 'gai', 'gei', 'gao', 'gou', 'gan', 'gen', 'gang', 'geng', 'gong', 'gu', 'gua', 'guo', 'guai', 'gui', 'guan', 'gun', 'guang',
  'ka', 'ke', 'kai', 'kei', 'kao', 'kou', 'kan', 'ken', 'kang', 'keng', 'kong', 'ku', 'kua', 'kuo', 'kuai', 'kui', 'kuan', 'kun', 'kuang',
  'ha', 'he', 'hai', 'hei', 'hao', 'hou', 'han', 'hen', 'hang', 'heng', 'hong', 'hu', 'hua', 'huo', 'huai', 'hui', 'huan', 'hun', 'huang',
  'ji', 'jia', 'jie', 'jiao', 'jiu', 'jian', 'jin', 'jiang', 'jing', 'jiong', 'ju', 'jue', 'juan', 'jun',
  'qi', 'qia', 'qie', 'qiao', 'qiu', 'qian', 'qin', 'qiang', 'qing', 'qiong', 'qu', 'que', 'quan', 'qun',
  'xi', 'xia', 'xie', 'xiao', 'xiu', 'xian', 'xin', 'xiang', 'xing', 'xiong', 'xu', 'xue', 'xuan', 'xun',
  'zha', 'zhe', 'zhi', 'zhai', 'zhei', 'zhao', 'zhou', 'zhan', 'zhen', 'zhang', 'zheng', 'zhong', 'zhu', 'zhua', 'zhuo', 'zhuai', 'zhui', 'zhuan', 'zhun', 'zhuang',
  'cha', 'che', 'chi', 'chai', 'chao', 'chou', 'chan', 'chen', 'chang', 'cheng', 'chong', 'chu', 'chua', 'chuo', 'chuai', 'chui', 'chuan', 'chun', 'chuang',
  'sha', 'she', 'shi', 'shai', 'shei', 'shao', 'shou', 'shan', 'shen', 'shang', 'sheng', 'shu', 'shua', 'shuo', 'shuai', 'shui', 'shuan', 'shun', 'shuang',
  're', 'ri', 'rao', 'rou', 'ran', 'ren', 'rang', 'reng', 'rong', 'ru', 'rua', 'ruo', 'rui', 'ruan', 'run',
  'za', 'ze', 'zi', 'zai', 'zei', 'zao', 'zou', 'zan', 'zen', 'zang', 'zeng', 'zong', 'zu', 'zuo', 'zui', 'zuan', 'zun',
  'ca', 'ce', 'ci', 'cai', 'cao', 'cou', 'can', 'cen', 'cang', 'ceng', 'cong', 'cu', 'cuo', 'cui', 'cuan', 'cun',
  'sa', 'se', 'si', 'sai', 'sao', 'sou', 'san', 'sen', 'sang', 'seng', 'song', 'su', 'suo', 'sui', 'suan', 'sun',
  'ya', 'yo', 'ye', 'yai', 'yao', 'you', 'yan', 'yin', 'yang', 'ying', 'yong', 'yu', 'yue', 'yuan', 'yun',
  'wa', 'wo', 'wai', 'wei', 'wan', 'wen', 'wang', 'weng', 'wu',
]);

function splitJoinedPinyinToken(token: string): string[] {
  const clean = token.trim();
  if (!clean) return [];
  // Nếu chứa số thanh nối liền (vd `xue2xi2`, `ni2hao3`), tách trực tiếp sau mỗi chữ số 1-5
  if (/[1-5]/.test(clean)) {
    const numParts = clean.match(/[a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+[1-5]?/g);
    if (numParts && numParts.length > 0) return numParts;
  }

  // Nếu token chỉ có 1 âm tiết hợp lệ hoặc không thể tách sâu hơn
  const baseAll = stripToneMarksToBase(clean);
  if (VALID_PINYIN_SYLLABLES.has(baseAll)) return [clean];

  // Tách tham lam (backtracking DP) cho chuỗi Pinyin viết liền (vd `xuéxí` -> `['xué', 'xí']`, `zhōngguó` -> `['zhōng', 'guó']`)
  const chars = Array.from(clean);
  const memo = new Map<number, string[] | null>();
  const solve = (idx: number): string[] | null => {
    if (idx === chars.length) return [];
    if (memo.has(idx)) return memo.get(idx)!;
    const maxLen = Math.min(7, chars.length - idx);
    for (let len = maxLen; len >= 1; len--) {
      const piece = chars.slice(idx, idx + len).join('');
      const base = stripToneMarksToBase(piece);
      if (VALID_PINYIN_SYLLABLES.has(base)) {
        const rest = solve(idx + len);
        if (rest !== null) {
          const ans = [piece, ...rest];
          memo.set(idx, ans);
          return ans;
        }
      }
    }
    memo.set(idx, null);
    return null;
  };
  return solve(0) ?? [clean];
}

/** Tách chuỗi Pinyin (có khoảng trắng, dấu nháy ', viết liền hoặc đánh số thanh) thành danh sách âm tiết kèm thanh điệu. */
export function parsePinyinSyllables(pinyin: string): ParsedPinyinSyllable[] {
  const roughTokens = pinyin
    .replace(/[.,!?;:"“”‘’()—–，。！？、\-]/g, ' ')
    .replace(/'/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => /[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(tok));

  const out: ParsedPinyinSyllable[] = [];
  for (const tok of roughTokens) {
    const pieces = splitJoinedPinyinToken(tok);
    for (const piece of pieces) {
      const base = stripToneMarksToBase(piece);
      if (!base) continue;
      const { tone, explicit } = detectToneInToken(piece);
      out.push({ raw: piece, base, tone, hasExplicitTone: explicit });
    }
  }
  return out;
}

/**
 * Tính dãy thanh điệu BỀ MẶT sau khi áp quy tắc biến điệu tiếng Phổ thông (YL-007 / YL-142):
 * 1) 不 (bù) trước Thanh 4 → Thanh 2 (`bú`, vd 不是 → [2, 4])
 * 2) 一 (yī) trước Thanh 4 → Thanh 2 (`yí`, vd 一个 → [2, 4]); trước Thanh 1/2/3 → Thanh 4 (`yì`, vd 一起 → [4, 3]),
 *    NGOẠI TRỪ chuỗi đếm số (`一、二、三`) hoặc số thứ tự (`第一`) giữ nguyên Thanh 1!
 * 3) Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3 (vd 你好 `nǐ hǎo` → [2, 3]; 我很好 `wǒ hěn hǎo` → [2, 2, 3])
 */
export function computeSurfaceTones(hanzi: string, pinyin: string): ToneNumber[] {
  const syls = parsePinyinSyllables(pinyin);
  const tones: ToneNumber[] = syls.map((s) => s.tone);
  const simplifiedRaw = toSimplifiedHanzi(hanzi);
  const chars = Array.from(simplifiedRaw.replace(/[^\u4e00-\u9fff]/g, ''));

  if (tones.length < 2) return tones;

  const isYiCountingOrOrdinalAt = (charIdx: number): boolean => {
    if (charIdx >= chars.length - 1) return true;
    const prev = charIdx > 0 ? chars[charIdx - 1] : '';
    const next = chars[charIdx + 1] ?? '';
    if (prev === '第' || /[零〇一二两三四五六七八九十百千万]/.test(prev)) return true;
    if (next === '二' || next === '零' || next === '〇') return true;
    // Kiểm tra nếu ngay sau chữ `一` trong chuỗi gốc là dấu ngắt vế/liệt kê (vd `一、二、三`)
    let seenHanzi = -1;
    for (let k = 0; k < simplifiedRaw.length; k++) {
      if (/[\u4e00-\u9fff]/.test(simplifiedRaw[k])) {
        seenHanzi += 1;
        if (seenHanzi === charIdx) {
          const after = simplifiedRaw[k + 1] ?? '';
          if (/[、，。！？；：,.!?;:]/.test(after)) return true;
          break;
        }
      }
    }
    return false;
  };

  // Bước 1: Biến điệu 不 và 一 (nếu độ dài Hán tự khớp số âm tiết)
  if (chars.length === tones.length) {
    for (let i = 0; i < tones.length - 1; i++) {
      const ch = chars[i];
      const nextTone = tones[i + 1];
      if (ch === '不' && nextTone === 4) {
        tones[i] = 2;
      } else if (ch === '一' && tones[i] !== 5 && !isYiCountingOrOrdinalAt(i)) {
        if (nextTone === 4) tones[i] = 2;
        else if (nextTone === 1 || nextTone === 2 || nextTone === 3) tones[i] = 4;
      }
    }
  }

  // Bước 2: Biến điệu Thanh 3 liên tiếp (từ trái sang phải: mỗi T3 đứng trước T3 chuyển sang T2 -> 你好 = [2, 3])
  for (let i = 0; i < tones.length - 1; i++) {
    if (tones[i] === 3 && tones[i + 1] === 3) {
      tones[i] = 2;
    }
  }

  return tones;
}

/**
 * Chấm Pinyin 2 lớp chuẩn sư phạm (YL-007):
 * - Lớp 1: âm tiết cơ sở không thanh (`base`).
 * - Lớp 2: thanh điệu bề mặt sau biến điệu (`computeSurfaceTones`, vd 你好 = [2, 3]).
 * - Sai thanh hoặc bỏ dấu thanh (khi đáp án mang thanh 1–4) → `ok: false`, `toneError: true`,
 *   kèm mã chẩn đoán `zh.write.tone.<exp>-><got>` để nuôi bot theo dõi lỗi!
 */
export function gradePinyinTwoLayer(
  userRaw: string,
  expectedHanzi: string,
  expectedPinyin: string,
  opts?: { acceptCitationTones?: boolean },
): PinyinTwoLayerResult {
  const userSyls = parsePinyinSyllables(userRaw);
  const expSyls = parsePinyinSyllables(expectedPinyin);
  const expectedCitationTones: ToneNumber[] = expSyls.map((s) => s.tone);
  const expectedSurfaceTones = computeSurfaceTones(expectedHanzi, expectedPinyin);
  const userTones = userSyls.map((s) => s.tone);

  const userBaseJoined = userSyls.map((s) => s.base).join('');
  const expBaseJoined = expSyls.map((s) => s.base).join('');

  if (!userBaseJoined || !expBaseJoined || userBaseJoined !== expBaseJoined || userSyls.length !== expSyls.length) {
    return {
      ok: false,
      syllableOk: false,
      toneOk: false,
      expectedSurfaceTones,
      userTones,
    };
  }

  // (98) Ở các bài học nhập môn / bài dạy thanh gốc (`acceptCitationTones: true`), chấp nhận CẢ thanh gốc theo chính tả
  // bài dạy (vd `nǐ hǎo`, `bù shì`, `yī gè`) lẫn thanh bề mặt sau biến điệu (vd `ní hǎo`, `bú shì`, `yí gè`),
  // đồng thời vẫn bắt cứng lỗi bỏ dấu thanh (`ni hao`) hoặc sai thanh (`ni1 hao4`)!
  const matchesSurface = expectedSurfaceTones.every((t, idx) => userSyls[idx].tone === t);
  const matchesCitation = expectedCitationTones.every((t, idx) => userSyls[idx].tone === t);

  if (matchesSurface) {
    return {
      ok: true,
      syllableOk: true,
      toneOk: true,
      expectedSurfaceTones,
      userTones,
      note: `Đúng Pinyin & chuẩn thanh bề mặt! Mặt chữ Hán chuẩn: ${expectedHanzi}`,
    };
  }

  if (opts?.acceptCitationTones && matchesCitation) {
    return {
      ok: true,
      syllableOk: true,
      toneOk: true,
      expectedSurfaceTones,
      userTones,
      note: `Đúng Pinyin thanh gốc (${expectedPinyin})! Mẹo đọc tự nhiên: khi nói nhanh đọc biến điệu thanh ${expectedSurfaceTones.join('-')} · Hán tự: ${expectedHanzi}`,
    };
  }

  // So sánh từng âm tiết theo thanh bề mặt sau biến điệu (vd 你好 -> [2, 3])
  for (let i = 0; i < expectedSurfaceTones.length; i++) {
    const expTone = expectedSurfaceTones[i];
    const gotTone = userSyls[i].tone;
    if (gotTone !== expTone) {
      const toneLabel = (t: ToneNumber) => (t === 5 ? 'Thanh nhẹ' : `Thanh ${t}`);
      return {
        ok: false,
        syllableOk: true,
        toneOk: false,
        toneError: true,
        expectedSurfaceTones,
        userTones,
        mismatchIndex: i,
        diagTag: 'tone-only',
        diagCode: `zh.write.tone.${expTone}->${gotTone}`,
        note: `Đúng âm tiết nhưng sai thanh điệu ở âm tiết thứ ${i + 1} (cần ${toneLabel(expTone)}, bạn gõ ${toneLabel(gotTone)}).`,
      };
    }
  }

  return {
    ok: true,
    syllableOk: true,
    toneOk: true,
    expectedSurfaceTones,
    userTones,
    note: `Đúng Pinyin & chuẩn thanh bề mặt! Mặt chữ Hán chuẩn: ${expectedHanzi}`,
  };
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

export function normalizeSoftText(raw: string): string {
  return (raw ?? '')
    .normalize('NFC')
    .replace(/[’‘`´]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[\u3000\s]+/g, ' ')
    .trim();
}

/** Chuẩn hóa chung cho ghép âm tiết / từ ở Foundation (YL-034 — không còn `joined === q.answer` trần). */
export function normalizeSyllableAnswer(raw: string): string {
  return normalizeSoftText(raw)
    .toLowerCase()
    .replace(/[.,!?;:()[\]{}"“”'、。！？，：；·\-\s]+/g, '');
}

const VI_NEGATION_WORDS = new Set(['không', 'chưa', 'chẳng', 'đừng', 'chớ', 'phi']);

const VI_SYNONYM_RULES: [RegExp, string][] = [
  // Đại từ nhân xưng linh hoạt (dùng biên chữ Unicode \p{L} chuẩn tiếng Việt!)
  [/(?<!\p{L})(mình|tớ|em)(?!\p{L})/gu, 'tôi'],
  [/(?<!\p{L})(cậu|bồ)(?!\p{L})/gu, 'bạn'],
  [/(?<!\p{L})(chúng mình|bọn mình|bọn tôi)(?!\p{L})/gu, 'chúng tôi'],
  [/(?<!\p{L})(anh ấy|ông ấy|cậu ấy|bạn ấy)(?!\p{L})/gu, 'anh ấy'],
  [/(?<!\p{L})(cô ấy|chị ấy|bà ấy)(?!\p{L})/gu, 'cô ấy'],
  [/(?<!\p{L})(bọn họ|các bạn ấy)(?!\p{L})/gu, 'họ'],
  // Gia đình & giao tiếp
  [/(?<!\p{L})(ba|cha)(?!\p{L})/gu, 'bố'],
  [/(?<!\p{L})má(?!\p{L})/gu, 'mẹ'],
  [/(?<!\p{L})cám ơn(?!\p{L})/gu, 'cảm ơn'],
  [/(?<!\p{L})(đừng khách sáo|không có chi|không sao đâu|không có gì đâu)(?!\p{L})/gu, 'không có gì'],
  [/(?<!\p{L})(chào tạm biệt)(?!\p{L})/gu, 'tạm biệt'],
  [/(?<!\p{L})(chào bạn|xin chào bạn)(?!\p{L})/gu, 'xin chào'],
  [/(?<!\p{L})(buổi sáng tốt lành)(?!\p{L})/gu, 'chào buổi sáng'],
  [/(?<!\p{L})(thưa thầy|thầy giáo)(?!\p{L})/gu, 'thầy'],
  [/(?<!\p{L})(thưa cô|cô giáo)(?!\p{L})/gu, 'cô'],
  [/(?<!\p{L})rất vui được gặp(?!\p{L})/gu, 'rất vui gặp'],
  [/(?<!\p{L})xin lỗi cho(?: tôi)? hỏi(?!\p{L})/gu, 'xin lỗi'],
  [/(?<!\p{L})xin hỏi(?!\p{L})/gu, 'cho hỏi'],
  // Ngôn ngữ & thời gian
  [/(?<!\p{L})(tiếng hoa|hoa ngữ|trung văn)(?!\p{L})/gu, 'tiếng trung'],
  [/(?<!\p{L})(anh ngữ)(?!\p{L})/gu, 'tiếng anh'],
  [/(?<!\p{L})(nhật ngữ)(?!\p{L})/gu, 'tiếng nhật'],
  [/(?<!\p{L})(hiện tại|lúc này)(?!\p{L})/gu, 'bây giờ'],
  // Động từ & tính từ phổ biến
  [/(?<!\p{L})(quá|lắm)(?!\p{L})/gu, 'rất'],
  [/(?<!\p{L})yêu thích(?!\p{L})/gu, 'thích'],
  [/(?<!\p{L})(tới|đến)(?!\p{L})/gu, 'đi'],
  [/(?<!\p{L})tại(?!\p{L})/gu, 'ở'],
  [/(?<!\p{L})mắc(?!\p{L})/gu, 'đắt'],
  [/(?<!\p{L})(xinh đẹp|xinh)(?!\p{L})/gu, 'đẹp'],
  [/(?<!\p{L})thơm ngon(?!\p{L})/gu, 'ngon'],
  [/(?<!\p{L})coi(?!\p{L})/gu, 'xem'],
  [/(?<!\p{L})nước lọc(?!\p{L})/gu, 'nước'],
  [/(?<!\p{L})học tập(?!\p{L})/gu, 'học'],
  [/(?<!\p{L})mua sắm(?!\p{L})/gu, 'mua'],
];

const VI_FILLER_TAIL = /(?:\s+(?:nhé|nha|ạ|ơi|nhỉ|đấy|vậy|thế|luôn|nhé bạn|đi))+$/gu;
const VI_POLITE_HEAD = /^(?:xin hãy|vui lòng|làm ơn)\s+/gu;

export function canonicalVietnamese(s: string): string {
  let out = normalizeViAnswer(normalizeSoftText(s));
  out = out.replace(VI_POLITE_HEAD, '');
  for (const [re, rep] of VI_SYNONYM_RULES) out = out.replace(re, rep);
  out = out.replace(VI_FILLER_TAIL, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

function normalizeNoAccentViSynonyms(noAccent: string): string {
  return noAccent
    .replace(/(^|\s)(thua thay|thay giao)(?=\s|$)/g, '$1thay')
    .replace(/(^|\s)(thua co|co giao)(?=\s|$)/g, '$1co')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandSoftExpectedVariants(expectedRaw: string): string[] {
  const base = normalizeSoftText(expectedRaw);
  const out = new Set<string>([base]);
  // Bỏ phần giải thích trong ngoặc đơn (vd: "Xin chào (lịch sự)" -> chấp nhận "Xin chào")
  const noParen = base.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (noParen) out.add(noParen);
  // Tách các nhánh phân cách bằng "/" (vd: "tốt / khỏe" -> chấp nhận "tốt" hoặc "khỏe")
  for (const src of [base, noParen]) {
    if (src.includes('/')) {
      for (const part of src.split('/')) {
        const clean = part.trim();
        if (clean) out.add(clean);
      }
    }
  }
  for (const v of Array.from(out)) {
    if (/(?<!\p{L})giáo viên(?!\p{L})/iu.test(v)) {
      out.add(v.replace(/(?<!\p{L})giáo viên(?!\p{L})/giu, 'thầy giáo'));
      out.add(v.replace(/(?<!\p{L})giáo viên(?!\p{L})/giu, 'cô giáo'));
    }
    if (/(?<!\p{L})(thầy giáo|cô giáo)(?!\p{L})/iu.test(v)) {
      out.add(v.replace(/(?<!\p{L})(thầy giáo|cô giáo)(?!\p{L})/giu, 'giáo viên'));
    }
  }
  return Array.from(out);
}

const VI_TIME_ADVERBS = [
  'hôm nay',
  'ngày mai',
  'hôm qua',
  'bây giờ',
  'buổi sáng',
  'buổi trưa',
  'buổi chiều',
  'buổi tối',
  'mỗi ngày',
  'cuối tuần',
];

/** Chỉ chấp nhận các biến thể trật tự ngữ pháp tiếng Việt hợp lệ (đảo trạng ngữ thời gian, "Tên tôi là"↔"Tôi tên là", "nhiều rất"↔"rất nhiều"). */
function matchesAllowedVietnameseReorder(a: string, b: string): boolean {
  const normAdv = (s: string) =>
    ` ${s} `
      .replace(/(?<= )nhiều rất(?= )/g, 'rất nhiều')
      .replace(/(?<= )tên tôi là(?= )/g, 'tôi tên là')
      .replace(/(?<= )tên của tôi là(?= )/g, 'tôi tên là')
      .replace(/(?<= )tên bạn là gì(?= )/g, 'bạn tên là gì')
      .replace(/(?<= )tên của bạn là gì(?= )/g, 'bạn tên là gì')
      .replace(/(?<= )bạn tên gì(?= )/g, 'bạn tên là gì')
      .replace(/(?<= )chúng ta cùng(?= )/g, 'chúng mình cùng')
      .replace(/\s+/g, ' ')
      .trim();
  const na = normAdv(a);
  const nb = normAdv(b);
  if (na === nb) return true;

  for (const adv of VI_TIME_ADVERBS) {
    const startRe = new RegExp(`^${adv}\\s+(.+)$`);
    const endRe = new RegExp(`^(.+)\\s+${adv}$`);
    const aStart = startRe.exec(na);
    const bEnd = endRe.exec(nb);
    if (aStart && bEnd && aStart[1] === bEnd[1]) return true;
    const aEnd = endRe.exec(na);
    const bStart = startRe.exec(nb);
    if (aEnd && bStart && aEnd[1] === bStart[1]) return true;
  }
  return false;
}

// Lưu ý: KHÔNG đưa hệ từ 'là' vào danh sách bỏ qua — tránh câu sai trật tự như "Bạn tên gì là" bị rút gọn thành "Bạn tên gì" rồi chấm đúng!
const VI_OPTIONAL_POLITE_TOKENS = new Set([
  'ạ', 'nhé', 'nha', 'ơi', 'xin', 'vui', 'lòng', 'rất', 'của', 'thì',
  'có', 'vẫn', 'đang', 'nhỉ', 'chứ', 'à', 'thế', 'vậy', 'đấy', 'luôn',
]);

function isOrderedSubsequence(needle: readonly string[], haystack: readonly string[]): boolean {
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) ni += 1;
  }
  return ni === needle.length;
}

function stripVietnameseDiacritics(s: string): string {
  return s
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
}

function normalizeViOptionalQuestionParticles(s: string): string {
  // "bạn có khỏe không" ↔ "bạn khỏe không"; "hôm nay bạn có bận không" ↔ "hôm nay bạn bận không"
  // "thật là đẹp" ↔ "thật đẹp" (nhưng KHÔNG nuốt "là" ở vị trí sai trật tự kiểu "bạn tên gì là"!)
  return s
    .replace(/(?<!\p{L})có\s+((?:\p{L}+\s+){0,2}\p{L}+)\s+không(?!\p{L})/gu, '$1 không')
    .replace(/(?<!\p{L})(thật|rất|quá)\s+là(?!\p{L})/gu, '$1')
    .replace(/(?<!\p{L})chào\s+bạn(?!\p{L})/gu, 'xin chào')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripOptionalViTokens(s: string): string {
  const toks = s.split(/\s+/).filter(Boolean);
  const core = toks.filter((t) => !VI_OPTIONAL_POLITE_TOKENS.has(t));
  return core.length >= 2 ? core.join(' ') : s;
}

function hasVietnameseNegation(normalizedVi: string): boolean {
  // Bỏ tiểu từ nghi vấn cuối câu ("... không?", "... chưa?", "... phải không ạ?") để không nhận nhầm câu hỏi khẳng định thành phủ định!
  const noAccent = stripVietnameseDiacritics(normalizedVi)
    .replace(/\s+(?:khong|chua|phai khong|dung khong|duoc khong)(?:\s+(?:a|nhi|nhe|nha|vay|the|chu|sao|ha|da|oi))*$/i, '')
    .trim();
  if (!noAccent) return false;
  return /(?:^|\s)(?:khong|chang|cha|dung|cho|chua)(?:\s|$)/.test(noAccent);
}

/** Chấm câu dịch tiếng Việt bằng chuẩn hóa mềm (YL-034 + Tab 2 #5: chấp nhận biến thể đúng nghĩa, có/không dấu, thừa/thiếu từ đệm không đổi nghĩa, bảo vệ từ phủ định). */
export function gradeVietnameseTranslation(
  userRaw: string,
  expectedRaw: string,
): { ok: boolean; typoNotice?: string } {
  const u = normalizeViAnswer(normalizeSoftText(userRaw));
  if (!u) return { ok: false };
  const cu = normalizeViOptionalQuestionParticles(canonicalVietnamese(u));
  const cuWords = cu.split(' ').filter(Boolean);
  const cuStripped = stripOptionalViTokens(cu);
  const cuNoAccent = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(cu));
  const cuStrippedNoAccent = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(cuStripped));
  const hasNegU = hasVietnameseNegation(cu);

  const expectedVariants = expandSoftExpectedVariants(expectedRaw);
  for (const variant of expectedVariants) {
    const e = normalizeViAnswer(variant);
    if (!e) continue;
    if (u === e) return { ok: true };
    const ce = normalizeViOptionalQuestionParticles(canonicalVietnamese(e));
    if (cu === ce) return { ok: true };
    if (matchesAllowedVietnameseReorder(cu, ce)) return { ok: true };

    const ceStripped = stripOptionalViTokens(ce);
    const ceNoAccent = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(ce));
    const ceStrippedNoAccent = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(ceStripped));
    const hasNegE = hasVietnameseNegation(ce);

    // Chấp nhận thêm/bớt hư từ đệm (vd "có", "ạ", "nhé", "của", "xin") miễn không đổi cực phủ định
    if (hasNegU === hasNegE && (cuStripped === ceStripped || matchesAllowedVietnameseReorder(cuStripped, ceStripped))) {
      return { ok: true };
    }

    // Chấp nhận gõ không dấu tiếng Việt khi khớp trọn nghĩa & không đổi cực phủ định (báo nhẹ nhắc gõ dấu)
    if (hasNegU === hasNegE) {
      if (
        cuNoAccent === ceNoAccent ||
        cuStrippedNoAccent === ceStrippedNoAccent ||
        matchesAllowedVietnameseReorder(cuNoAccent, ceNoAccent) ||
        matchesAllowedVietnameseReorder(cuStrippedNoAccent, ceStrippedNoAccent)
      ) {
        return { ok: true, typoNotice: `Đúng nghĩa! Lần sau nhớ gõ đủ dấu tiếng Việt nhé. Câu mẫu: “${expectedRaw}”` };
      }
    }
  }

  // Dung sai lỗi gõ phím mềm (1 ký tự cho câu >= 6 ký tự; tối đa 2 ký tự cho câu dài >= 16 ký tự)
  // và kiểm khớp theo ý (tập từ nội dung khớp >= 85% với chênh lệch <= 1 từ đệm) luôn bảo vệ từ phủ định!
  for (const variant of expectedVariants) {
    const ce = normalizeViOptionalQuestionParticles(canonicalVietnamese(variant));
    const ceWords = ce.split(' ').filter(Boolean);
    const ceNoAccent = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(ce));
    const hasNegE = hasVietnameseNegation(ce);
    if (hasNegU !== hasNegE) continue;

    if (ce.length >= 6 && cuWords.length === ceWords.length) {
      const negationChanged = ceWords.some(
        (ew, idx) => (VI_NEGATION_WORDS.has(ew) || VI_NEGATION_WORDS.has(cuWords[idx])) && ew !== cuWords[idx],
      );
      if (!negationChanged) {
        const maxDist = ce.length >= 16 ? 2 : 1;
        if (levenshtein(cu, ce) <= maxDist || levenshtein(cuNoAccent, ceNoAccent) <= maxDist) {
          return { ok: true, typoNotice: `Gần chuẩn chính tả! Câu mẫu: “${expectedRaw}”` };
        }
      }
    }

    // Khớp theo ý cho câu >= 4 từ lõi (không dấu): toàn bộ từ lõi của đáp án phải xuất hiện ĐÚNG TRẬT TỰ (subsequence) và chỉ thừa tối đa 1 từ đệm — chặn tuyệt đối đảo chữ sai ngữ pháp!
    const coreE = normalizeNoAccentViSynonyms(stripVietnameseDiacritics(stripOptionalViTokens(ce))).split(' ').filter(Boolean);
    const coreU = cuStrippedNoAccent.split(' ').filter(Boolean);
    if (coreE.length >= 4 && Math.abs(coreU.length - coreE.length) <= 1) {
      const orderedMatch = isOrderedSubsequence(coreE, coreU) || isOrderedSubsequence(coreU, coreE);
      if (orderedMatch) {
        const accentExact = stripOptionalViTokens(cu) === stripOptionalViTokens(ce);
        return {
          ok: true,
          typoNotice: accentExact ? undefined : `Đúng ý! Câu mẫu tham khảo: “${expectedRaw}”`,
        };
      }
    }
  }

  return { ok: false };
}

export type HanziDiffStatus = 'correct' | 'wrong' | 'missing' | 'extra';

export interface HanziCharDiffItem {
  index: number;
  expected?: string;
  got?: string;
  status: HanziDiffStatus;
}

export interface HanziCharDiffResult {
  items: HanziCharDiffItem[];
  correctCount: number;
  expectedLength: number;
  wrongCount: number;
  missingCount: number;
  extraCount: number;
  /** Mẫu che kín chữ sai/thiếu (vd: "我今天去学□") dùng cho Prompt-First không lộ đáp án (YL-005 + YL-033). */
  maskedSummary: string;
  /** Giải thích chi tiết vị trí sai (không lộ chữ đúng) cho phản hồi ngay. */
  feedbackVi: string;
  /** Cờ true khi chỉ lệch 1 chữ trên câu >= 4 chữ — ghi nhận đúng từng ký tự thay vì "không biết gì" (YL-033). */
  partialCredit: boolean;
  charAccuracyRatio: number;
}

/**
 * Căn chỉnh từng ký tự Hán bằng LCS (YL-033):
 * Chỉ rõ vị trí đúng / sai / thiếu / thừa từng ký tự — sai 1 chữ trong câu 6 chữ
 * vẫn ghi nhận 5/6 chữ đúng và chỉ đích danh đúng vị trí chữ sai!
 */
export function diffHanziByChar(userHanzi: string, expectedHanzi: string): HanziCharDiffResult {
  const a = Array.from(toSimplifiedHanzi(expectedHanzi).replace(/[，。！？、,.!?“”"'：:\s]/g, ''));
  const b = Array.from(toSimplifiedHanzi(userHanzi).replace(/[，。！？、,.!?“”"'：:\s]/g, ''));
  const n = a.length;
  const m = b.length;

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const anchors: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      anchors.push([i, j]);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  anchors.push([n, m]);

  const items: HanziCharDiffItem[] = [];
  const maskChars: string[] = [];
  let correctCount = 0;
  let wrongCount = 0;
  let missingCount = 0;
  let extraCount = 0;
  let prevA = -1;
  let prevB = -1;

  for (const [ai, bi] of anchors) {
    const segA = a.slice(prevA + 1, ai);
    const segB = b.slice(prevB + 1, bi);
    const pairs = Math.min(segA.length, segB.length);
    for (let k = 0; k < segA.length; k++) {
      const pos = prevA + 1 + k;
      if (k < pairs) {
        wrongCount += 1;
        items.push({ index: pos, expected: segA[k], got: segB[k], status: 'wrong' });
        maskChars.push('□');
      } else {
        missingCount += 1;
        items.push({ index: pos, expected: segA[k], status: 'missing' });
        maskChars.push('□');
      }
    }
    for (let k = pairs; k < segB.length; k++) {
      extraCount += 1;
      items.push({ index: prevA + 1 + segA.length, got: segB[k], status: 'extra' });
    }
    if (ai < n) {
      correctCount += 1;
      items.push({ index: ai, expected: a[ai], got: b[bi], status: 'correct' });
      maskChars.push(a[ai]);
    }
    prevA = ai;
    prevB = bi;
  }

  const expectedLength = Math.max(1, n);
  const maskedSummary = maskChars.join('');
  const errorTotal = wrongCount + missingCount + extraCount;
  const charAccuracyRatio = Number((correctCount / Math.max(expectedLength, m)).toFixed(4));
  const partialCredit = n >= 4 && errorTotal === 1 && correctCount === n - (missingCount + wrongCount);

  const wrongNotes = items
    .filter((it) => it.status !== 'correct')
    .slice(0, 3)
    .map((it) => {
      if (it.status === 'wrong') return `sai chữ thứ ${it.index + 1} (bạn gõ “${it.got}”)`;
      if (it.status === 'missing') return `thiếu chữ ở vị trí thứ ${it.index + 1}`;
      return `thừa chữ “${it.got}”`;
    });
  const feedbackVi =
    errorTotal === 0
      ? `Chính xác hoàn toàn (${correctCount}/${expectedLength} chữ).`
      : `Đúng ${correctCount}/${expectedLength} chữ (${maskedSummary}) — ${wrongNotes.join(', ')}.`;

  return {
    items,
    correctCount,
    expectedLength: n,
    wrongCount,
    missingCount,
    extraCount,
    maskedSummary,
    feedbackVi,
    partialCredit,
    charAccuracyRatio,
  };
}

/** Các biến thể chuẩn được duyệt (erhua Bắc Kinh ↔ phổ thông miền Nam — YL-033 + Bug 114). */
const APPROVED_ZH_EQUIVALENTS: ReadonlyArray<[RegExp, string]> = [
  [/哪儿/g, '哪里'],
  [/这儿/g, '这里'],
  [/那儿/g, '那里'],
  [/有一点儿/g, '有一点'],
  [/一点儿/g, '一点'],
  [/有点儿/g, '有点'],
  [/快点儿/g, '快点'],
  [/一块儿/g, '一块'],
  [/好玩儿/g, '好玩'],
  [/玩儿/g, '玩'],
  [/有空儿/g, '有空'],
  [/空儿/g, '空'],
  [/没事儿/g, '没事'],
  [/面条儿/g, '面条'],
  [/一下儿/g, '一下'],
  [/一会儿/g, '一会'],
  [/那会儿/g, '那会'],
  [/不一会儿/g, '不一会'],
  [/男孩儿/g, '男孩'],
  [/女孩儿/g, '女孩'],
  [/小孩儿/g, '小孩'],
  [/笑话儿/g, '笑话'],
  [/聊天儿/g, '聊天'],
  [/画儿/g, '画'],
];

function canonicalApprovedZh(s: string): string {
  let out = toSimplifiedHanzi(s).replace(/[，。！？、,.!?“”"'：:\s]/g, '').trim();
  for (const [re, rep] of APPROVED_ZH_EQUIVALENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

export interface ChineseGradeResult {
  ok: boolean;
  note?: string;
  syllableOk?: boolean;
  toneOk?: boolean;
  toneError?: boolean;
  expectedSurfaceTones?: ToneNumber[];
  userTones?: ToneNumber[];
  /** Kết quả diff từng ký tự Hán khi gõ chữ Hán (YL-033). */
  hanziDiff?: HanziCharDiffResult;
  /** Cờ ghi nhận đúng gần hết (chỉ sai 1 ký tự trên câu >= 4 chữ — YL-033). */
  partialCredit?: boolean;
  diagTag?: DistractorRelationTag;
  diagCode?: string;
}

/**
 * Chấm câu tiếng Trung (YL-007 + YL-033):
 * - Chấp nhận Giản thể, Phồn thể và các biến thể tương đương đã duyệt (哪儿↔哪里, 这儿↔这里, 一点儿↔一点...).
 * - Khi gõ chữ Hán có sai sót: trả `hanziDiff` chi tiết từng ký tự (`correct`/`wrong`/`missing`/`extra`)
 *   chỉ rõ đúng vị trí ký tự sai thay vì hủy mù toàn câu!
 * - Với Pinyin (dấu thanh hoặc số thanh): chấm 2 lớp theo thanh BỀ MẶT sau biến điệu (你好 = [2, 3]);
 *   sai thanh hoặc thiếu dấu thanh cho âm tiết có thanh 1–4 → trả `ok: false`, `toneError: true`, `diagCode: zh.write.tone.*`!
 */
export function gradeChineseAnswer(
  userRaw: string,
  expectedHanzi: string,
  expectedPinyin?: string,
  opts?: { acceptCitationTones?: boolean },
): ChineseGradeResult {
  const cleanUserZh = toSimplifiedHanzi(userRaw).replace(/[，。！？、,.!?“”"'：:\s]/g, '').trim();
  const cleanExpZh = toSimplifiedHanzi(expectedHanzi).replace(/[，。！？、,.!?“”"'：:\s]/g, '').trim();
  if (!cleanUserZh) return { ok: false };

  const hasHanziChars = /[\u4E00-\u9FFF]/.test(cleanUserZh);
  if (cleanUserZh === cleanExpZh) {
    const usedTrad = userRaw.trim() !== toSimplifiedHanzi(userRaw).trim();
    const diff = diffHanziByChar(cleanUserZh, cleanExpZh);
    return {
      ok: true,
      hanziDiff: diff,
      note: usedTrad ? `Chính xác (Phồn thể)! Dạng Giản thể: ${expectedHanzi}` : undefined,
    };
  }
  // Tương đương đã duyệt (vd 哪儿 ↔ 哪里, 一点儿 ↔ 一点) & đảo trạng ngữ thời gian tự nhiên (今天我... ↔ 我今天...)
  const normalizeZhTimeOrder = (s: string) =>
    canonicalApprovedZh(s).replace(/^(今天|明天|昨天|现在|早上|晚上|上午|下午)(我|你|他|她|我们|你们|他们)/, '$2$1');
  if (
    hasHanziChars &&
    (canonicalApprovedZh(cleanUserZh) === canonicalApprovedZh(cleanExpZh) ||
      normalizeZhTimeOrder(cleanUserZh) === normalizeZhTimeOrder(cleanExpZh))
  ) {
    const diff = diffHanziByChar(canonicalApprovedZh(cleanUserZh), canonicalApprovedZh(cleanExpZh));
    return {
      ok: true,
      hanziDiff: diff,
      note: `Chính xác (biến thể tương đương được chấp nhận)! Câu mẫu: ${expectedHanzi}`,
    };
  }
  if (hasHanziChars) {
    const diff = diffHanziByChar(cleanUserZh, cleanExpZh);
    return {
      ok: false,
      hanziDiff: diff,
      partialCredit: diff.partialCredit,
      note: diff.feedbackVi,
      diagCode: 'zh.write.char.mismatch',
    };
  }
  if (expectedPinyin) {
    const pyRes = gradePinyinTwoLayer(userRaw, expectedHanzi, expectedPinyin, opts);
    return {
      ok: pyRes.ok,
      note: pyRes.note,
      syllableOk: pyRes.syllableOk,
      toneOk: pyRes.toneOk,
      toneError: pyRes.toneError,
      expectedSurfaceTones: pyRes.expectedSurfaceTones,
      userTones: pyRes.userTones,
      diagTag: pyRes.diagTag,
      diagCode: pyRes.diagCode,
    };
  }
  return { ok: false };
}
