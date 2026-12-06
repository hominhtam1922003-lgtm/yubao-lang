/**
 * Bộ Chấm Dịch Tự Do Thông Minh chuẩn Duolingo (`translationGrader.ts`):
 * - Chấm tiếng Việt linh hoạt: chấp nhận ~30 cụm đồng nghĩa tự nhiên (đại từ, động từ,
 *   lịch sự, tiểu từ cuối câu), chấp nhận đảo vị trí trạng ngữ thời gian hợp lệ trong tiếng Việt
 *   ("Hôm nay tôi đi học" ↔ "Tôi đi học hôm nay") và dung sai 1 lỗi gõ phím (Levenshtein ≤ 1).
 * - Chấm tiếng Trung linh hoạt: chấp nhận cả Giản thể, Phồn thể, Pinyin có dấu thanh,
 *   Pinyin đánh số thanh (`wo3 ai4 zhong1 guo2`) hoặc Pinyin không dấu (`wo ai zhongguo`).
 */

import { toSimplifiedHanzi } from '../utils/hanziScript';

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
  [/(?<!\p{L})(thưa thầy|thầy)(?!\p{L})/gu, 'thầy giáo'],
  [/(?<!\p{L})(thưa cô|cô)(?!\p{L})/gu, 'cô giáo'],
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

/** Chấm câu tiếng Trung (chấp nhận Giản thể, Phồn thể, Pinyin dấu thanh / số thanh / không dấu). */
export function gradeChineseAnswer(
  userRaw: string,
  expectedHanzi: string,
  expectedPinyin?: string,
): { ok: boolean; note?: string } {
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
    const up = normalizePinyinInput(userRaw);
    const ep = normalizePinyinInput(expectedPinyin);
    if (up && ep && up === ep) {
      return { ok: true, note: `Đúng Pinyin! Mặt chữ Hán chuẩn: ${expectedHanzi}` };
    }
  }
  return { ok: false };
}
