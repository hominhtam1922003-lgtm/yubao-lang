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
 * Tính dãy thanh điệu BỀ MẶT sau khi áp 3 quy tắc biến điệu tiếng Phổ thông (YL-007):
 * 1) 不 (bù) trước Thanh 4 → Thanh 2 (`bú`, vd 不是 → [2, 4])
 * 2) 一 (yī) trước Thanh 4 → Thanh 2 (`yí`, vd 一个 → [2, 4]); trước Thanh 1/2/3 → Thanh 4 (`yì`, vd 一起 → [4, 3])
 * 3) Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3 (vd 你好 `nǐ hǎo` → [2, 3]; 我很好 `wǒ hěn hǎo` → [2, 2, 3])
 */
export function computeSurfaceTones(hanzi: string, pinyin: string): ToneNumber[] {
  const syls = parsePinyinSyllables(pinyin);
  const tones: ToneNumber[] = syls.map((s) => s.tone);
  const chars = Array.from(toSimplifiedHanzi(hanzi).replace(/[^\u4e00-\u9fff]/g, ''));

  if (tones.length < 2) return tones;

  // Bước 1: Biến điệu 不 và 一 (nếu độ dài Hán tự khớp số âm tiết)
  if (chars.length === tones.length) {
    for (let i = 0; i < tones.length - 1; i++) {
      const ch = chars[i];
      const nextTone = tones[i + 1];
      if (ch === '不' && nextTone === 4) {
        tones[i] = 2;
      } else if (ch === '一' && tones[i] !== 5) {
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
): PinyinTwoLayerResult {
  const userSyls = parsePinyinSyllables(userRaw);
  const expSyls = parsePinyinSyllables(expectedPinyin);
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
  [/(?<!\p{L})(thưa thầy|thầy giáo)(?!\p{L})/gu, 'thầy'],
  [/(?<!\p{L})(thưa cô|cô giáo)(?!\p{L})/gu, 'cô'],
  [/(?<!\p{L})rất vui được gặp(?!\p{L})/gu, 'rất vui gặp'],
  [/(?<!\p{L})xin lỗi cho(?: tôi)? hỏi(?!\p{L})/gu, 'xin lỗi'],
  [/(?<!\p{L})xin hỏi(?!\p{L})/gu, 'cho hỏi'],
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

const VI_FILLER_TAIL = /(?:\s+(?:nhé|nha|ạ|ơi|nhỉ|đấy|vậy|thế|luôn))+$/gu;

export function canonicalVietnamese(s: string): string {
  let out = normalizeViAnswer(s);
  for (const [re, rep] of VI_SYNONYM_RULES) out = out.replace(re, rep);
  out = out.replace(VI_FILLER_TAIL, ' ');
  return out.replace(/\s+/g, ' ').trim();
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

/** Chỉ chấp nhận các biến thể trật tự ngữ pháp tiếng Việt hợp lệ (đảo trạng ngữ thời gian đầu↔cuối câu, hoặc "nhiều rất"↔"rất nhiều"). */
function matchesAllowedVietnameseReorder(a: string, b: string): boolean {
  const normAdv = (s: string) => s.replace(/\bnhiều rất\b/g, 'rất nhiều').replace(/\s+/g, ' ').trim();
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

/** Chấm câu dịch tiếng Việt thông minh (đồng nghĩa + tiểu từ + đảo trạng ngữ thời gian hợp lệ + dung sai 1 lỗi gõ). */
export function gradeVietnameseTranslation(
  userRaw: string,
  expectedRaw: string,
): { ok: boolean; typoNotice?: string } {
  const u = normalizeViAnswer(userRaw);
  const e = normalizeViAnswer(expectedRaw);
  if (!u) return { ok: false };
  if (u === e) return { ok: true };

  const cu = canonicalVietnamese(u);
  const ce = canonicalVietnamese(e);
  if (cu === ce) return { ok: true };

  // Chấp nhận đảo trạng ngữ thời gian hợp lệ ("Hôm nay tôi đi học" ↔ "Tôi đi học hôm nay") — TUYỆT ĐỐI không chấp nhận xếp từ lộn xộn ngược chủ-vị!
  if (matchesAllowedVietnameseReorder(cu, ce)) {
    return { ok: true };
  }

  // Dung sai 1 lỗi gõ phím cho câu ≥ 6 ký tự (chỉ khi cùng số từ để không bỏ qua mất/thêm từ)
  const cuWords = cu.split(' ').filter(Boolean);
  const ceWords = ce.split(' ').filter(Boolean);
  if (ce.length >= 6 && cuWords.length === ceWords.length && levenshtein(cu, ce) <= 1) {
    return { ok: true, typoNotice: `Gần chuẩn chính tả! Câu mẫu: “${expectedRaw}”` };
  }

  return { ok: false };
}

export interface ChineseGradeResult {
  ok: boolean;
  note?: string;
  syllableOk?: boolean;
  toneOk?: boolean;
  toneError?: boolean;
  expectedSurfaceTones?: ToneNumber[];
  userTones?: ToneNumber[];
  diagTag?: DistractorRelationTag;
  diagCode?: string;
}

/**
 * Chấm câu tiếng Trung (YL-007):
 * - Chấp nhận Giản thể, Phồn thể.
 * - Với Pinyin (dấu thanh hoặc số thanh): chấm 2 lớp theo thanh BỀ MẶT sau biến điệu (你好 = [2, 3]);
 *   sai thanh hoặc thiếu dấu thanh cho âm tiết có thanh 1–4 → trả `ok: false`, `toneError: true`, `diagCode: zh.write.tone.*`!
 */
export function gradeChineseAnswer(
  userRaw: string,
  expectedHanzi: string,
  expectedPinyin?: string,
): ChineseGradeResult {
  const cleanUserZh = toSimplifiedHanzi(userRaw).replace(/[，。！？、,.!?“”"'：:\s]/g, '').trim();
  const cleanExpZh = toSimplifiedHanzi(expectedHanzi).replace(/[，。！？、,.!?“”"'：:\s]/g, '').trim();
  if (!cleanUserZh) return { ok: false };
  if (cleanUserZh === cleanExpZh) {
    const usedTrad = userRaw.trim() !== toSimplifiedHanzi(userRaw).trim();
    return {
      ok: true,
      note: usedTrad ? `Chính xác (Phồn thể)! Dạng Giản thể: ${expectedHanzi}` : undefined,
    };
  }
  if (expectedPinyin) {
    const pyRes = gradePinyinTwoLayer(userRaw, expectedHanzi, expectedPinyin);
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
