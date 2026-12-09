/**
 * Bộ cân bằng đáp án nhiễu chống rò 3 kênh (độ dài gloss VI, từ loại CoarsePos, chủ đề/hình dáng)
 * và xoay vòng tổ hợp top-6 theo seed (`YL-027` & `YL-099`, `SPEC-YL-099-CHONG-HOC-TU-NHIEU.md`).
 *
 * Luật bất biến:
 * - KHÔNG bao giờ mở rộng hay bốc ứng viên ngoài `allowedPool` (`taught_set` của `YL-001`/`YL-002`).
 * - Chỉ đóng vai trò tầng chấm điểm cân bằng + chuẩn hoá hiển thị nút chọn (giữ nguyên gloss gốc ở `explainVi`).
 */

import type { ActiveLanguage } from './db';

export type CoarsePos = 'verb' | 'noun' | 'adj' | 'adv' | 'phrase' | 'number' | 'particle' | 'other';

export interface DistractorBalanceInputItem {
  text: string;
  meaningVi: string;
  pos?: string;
  topicId?: number | string;
}

export interface DistractorBalanceScore {
  scoreDelta: number;
  lengthRatio: number;
  samePos: boolean;
  sameTopic: boolean;
  targetPos: CoarsePos;
  candidatePos: CoarsePos;
}

const normalizedGlossCache = new Map<string, string>();
const coarsePosCache = new Map<string, CoarsePos>();

/**
 * Chuẩn hoá nghĩa hiển thị trên nút trắc nghiệm (`YL-027` / `YL-099`):
 * - Tước phần chú thích ngoặc phụ dài > 10 ký tự khi chỉ làm lộ hình dáng đáp án đúng.
 * - Vẫn giữ nguyên trường gốc trong `explainVi` sau khi trả lời.
 */
export function normalizeOptionGlossForChoice(rawMeaningVi: string): string {
  const raw = (rawMeaningVi || '').trim();
  if (!raw) return '';
  const cached = normalizedGlossCache.get(raw);
  if (cached !== undefined) return cached;
  const stripped = raw
    .replace(/\s*\(([^()]{11,})\)/g, '')
    .replace(/\s*（([^（）]{11,})）/g, '')
    .replace(/\s*\[([^\[\]]{11,})\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,;/·:\-\s]+|[,;/·:\-\s]+$/g, '')
    .trim();
  const out = stripped.length >= 2 ? stripped : raw;
  if (normalizedGlossCache.size > 8000) normalizedGlossCache.clear();
  normalizedGlossCache.set(raw, out);
  return out;
}

const VI_VERB_CUES = new Set([
  'ăn', 'uống', 'đi', 'đến', 'tới', 'về', 'làm', 'nói', 'nghe', 'đọc', 'viết', 'xem', 'nhìn', 'thấy',
  'học', 'dạy', 'mua', 'bán', 'mở', 'đóng', 'ngồi', 'đứng', 'chạy', 'bước', 'nhảy', 'bơi', 'bay', 'lái',
  'ngủ', 'thức', 'dậy', 'nghỉ', 'sống', 'ở', 'thích', 'yêu', 'ghét', 'muốn', 'cần', 'biết', 'hiểu',
  'nhớ', 'quên', 'nghĩ', 'tìm', 'kiếm', 'hỏi', 'trả', 'giúp', 'đưa', 'cho', 'lấy', 'nhận', 'gửi', 'mang',
  'mặc', 'đeo', 'cởi', 'rửa', 'tắm', 'nấu', 'chơi', 'hát', 'cười', 'khóc', 'bắt', 'kết', 'tiếp', 'dừng',
  'chờ', 'đợi', 'gọi', 'gặp', 'thăm', 'mời', 'cảm', 'chuẩn', 'quyết', 'thay', 'dùng', 'sử', 'chọn',
  'kiểm', 'giải', 'giới', 'tham', 'hoàn', 'bảo', 'chăm', 'cố', 'đồng', 'từ', 'xin', 'chúc', 'chụp',
  'cắt', 'sửa', 'xây', 'trồng', 'nuôi', 'đặt', 'giữ', 'bỏ', 'mất', 'thắng', 'thua', 'vay', 'mượn',
  'đổi', 'tăng', 'giảm', 'vào', 'ra', 'lên', 'xuống', 'qua', 'sang', 'rời', 'đợi', 'trở', 'bán', 'đặt',
  'tạo', 'xóa', 'lưu', 'gõ', 'nhấn', 'bấm', 'kéo', 'đẩy', 'nâng', 'hạ', 'mở', 'tắt', 'bật', 'chia',
  'ghép', 'nối', 'tính', 'đếm', 'đo', 'cân', 'so', 'hứa', 'tin', 'nghi', 'sợ', 'lo', 'mong', 'hy',
  'phát', 'thu', 'nhập', 'xuất', 'chuyển', 'giao', 'đón', 'tiễn', 'dẫn', 'hướng', 'chỉ', 'khuyên',
  'nhắc', 'cấm', 'phép', 'cho', 'tặng', 'biếu', 'đốt', 'nướng', 'chiên', 'xào', 'luộc', 'pha', 'rót',
]);

const VI_ADJ_CUES = new Set([
  'to', 'lớn', 'nhỏ', 'bé', 'cao', 'thấp', 'dài', 'ngắn', 'rộng', 'hẹp', 'dày', 'mỏng', 'nặng', 'nhẹ',
  'nhanh', 'chậm', 'sớm', 'muộn', 'trễ', 'mới', 'cũ', 'trẻ', 'già', 'tốt', 'xấu', 'đẹp', 'xinh', 'ngon',
  'dở', 'nóng', 'lạnh', 'ấm', 'mát', 'khô', 'ướt', 'sạch', 'bẩn', 'sáng', 'tối', 'rõ', 'mờ', 'cứng',
  'mềm', 'ngọt', 'chua', 'cay', 'mặn', 'đắng', 'nhạt', 'vui', 'buồn', 'giận', 'mệt', 'khỏe', 'bận',
  'rảnh', 'dễ', 'khó', 'đắt', 'rẻ', 'giàu', 'nghèo', 'mạnh', 'yếu', 'thông', 'chăm', 'lười', 'lịch',
  'thân', 'quan', 'đặc', 'phổ', 'nổi', 'tiện', 'an', 'nguy', 'yên', 'ồn', 'đầy', 'trống', 'đúng', 'sai',
  'thật', 'giả', 'giống', 'khác', 'đỏ', 'xanh', 'vàng', 'trắng', 'đen', 'tím', 'hồng', 'nâu', 'xám',
  'tươi', 'héo', 'chín', 'sống', 'đói', 'no', 'khát', 'đau', 'ốm', 'bệnh', 'bình', 'thường', 'tuyệt',
  'hữu', 'ích', 'thú', 'vị', 'nhàm', 'chán', 'bận', 'rộn', 'tự', 'hào', 'xấu', 'hổ', 'ngại', 'thoải',
]);

const VI_ADV_CUES = new Set([
  'rất', 'quá', 'lắm', 'cực', 'luôn', 'thường', 'thỉnh', 'hiếm', 'đã', 'đang', 'sẽ', 'sắp', 'vừa',
  'ngay', 'lập', 'đột', 'tình', 'thực', 'hầu', 'khoảng', 'chắc', 'có', 'nhất', 'cùng', 'riêng', 'chỉ',
  'cũng', 'đều', 'vẫn', 'lại', 'nữa', 'dần', 'từ', 'khá', 'hơi', 'tương', 'hoàn', 'tuyệt', 'mãi',
]);

const VI_NUMBER_RE =
  /^(?:số\s+)?(?:không|một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười|mươi|trăm|nghìn|ngàn|vạn|triệu|tỷ|thứ\s+\S+|\d+)(?:\b|$)/i;

const VI_GREETING_PHRASE_RE =
  /^(?:xin chào|chào\b|cảm ơn|xin lỗi|tạm biệt|chúc\b|không có gì|không sao|đừng khách sáo|rất vui|làm ơn|hẹn gặp|ngon miệng|chào buổi)/i;

const ZH_PARTICLES = new Set([
  '的', '得', '地', '了', '过', '着', '吗', '呢', '吧', '啊', '呀', '哦', '嘛',
  '在', '和', '跟', '与', '比', '把', '被', '给', '从', '向', '往', '对', '为', '为了',
  '因为', '所以', '虽然', '但是', '可是', '如果', '要是', '还是', '或者', '而且', '不但', '只要', '只有',
  '个', '只', '条', '本', '张', '杯', '件', '位', '双', '辆', '块', '元', '岁', '次', '些',
]);

const ZH_ADVERBS = new Set([
  '很', '太', '最', '更', '非常', '真', '都', '也', '还', '就', '才', '又', '再', '不', '没', '别',
  '正在', '已经', '马上', '立刻', '常常', '经常', '总是', '一直', '一起', '一共', '一定', '可能', '大概', '几乎', '其实', '突然', '终于', '刚才', '先', '然后',
]);

const EN_PARTICLES = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about', 'into', 'over',
  'under', 'between', 'through', 'during', 'before', 'after', 'without', 'within', 'and', 'or', 'but',
  'so', 'because', 'although', 'though', 'despite', 'if', 'unless', 'while', 'when', 'as', 'than',
  'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
]);

const EN_NUMBERS = new Set([
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'million',
  'first', 'second', 'third', 'fourth', 'fifth',
]);

const JA_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ', 'や',
  'から', 'まで', 'より', 'ので', 'のに', 'けれど', 'けれども', 'でも', 'しかし', 'そして', 'だから',
  'です', 'ます', 'だ', 'ない', 'ください',
]);

function mapExplicitPos(explicitPos?: string): CoarsePos | null {
  const p = (explicitPos || '').trim().toLowerCase();
  if (!p) return null;
  if (/phrase|idiom|expr|greeting|cụm|thành ngữ|câu giao tiếp|biểu đạt/.test(p)) return 'phrase';
  if (/number|numeral|counter|số từ|lượng từ|số đếm/.test(p)) return 'number';
  if (/particle|prep|conj|interj|aux|trợ từ|giới từ|liên từ|thán từ|mạo từ/.test(p)) return 'particle';
  if (/^adv\b|adverb|phó từ|trạng từ/.test(p)) return 'adv';
  if (/^adj\b|adjective|tính từ/.test(p)) return 'adj';
  if (/^v\b|^v\.|verb|động từ/.test(p)) return 'verb';
  if (/^n\b|^n\.|noun|pron|danh từ|đại từ/.test(p)) return 'noun';
  return null;
}

function inferPosFromViGloss(meaningVi: string): CoarsePos | null {
  const clean = normalizeOptionGlossForChoice(meaningVi).toLowerCase();
  if (!clean) return null;
  const primary = clean.split(/[,;/·]/)[0].trim();
  if (!primary) return null;

  if (/[?!]/.test(primary) || VI_GREETING_PHRASE_RE.test(primary)) return 'phrase';
  if (VI_NUMBER_RE.test(primary)) return 'number';

  const words = primary.split(/\s+/).filter(Boolean);
  if (words.length >= 5) return 'phrase';

  const first = words[0];
  if (first === 'sự' || first === 'việc' || first === 'cái' || first === 'con' || first === 'chiếc' || first === 'người' || first === 'nỗi' || first === 'niềm') {
    return 'noun';
  }
  if (VI_ADV_CUES.has(first) && (words.length <= 3 || first === 'rất' || first === 'luôn' || first === 'thường')) {
    if (first === 'có' && words[1] !== 'lẽ') {
      return 'verb';
    }
    return 'adv';
  }
  if (VI_VERB_CUES.has(first)) return 'verb';
  if (VI_ADJ_CUES.has(first)) return 'adj';
  return null;
}

/**
 * Suy luận từ loại thô (`CoarsePos`) — dùng `explicitPos` nếu có, fallback tức thì khi `partOfSpeech` trống
 * (đặc biệt giải quyết 83% ZH và 100% JA trước khi hoàn tất backfill `YL-151`).
 */
export function inferCoarsePos(opts: {
  lang: ActiveLanguage;
  explicitPos?: string;
  targetText: string;
  meaningVi: string;
}): CoarsePos {
  const cacheKey = `${opts.lang}|${opts.explicitPos ?? ''}|${opts.targetText}|${opts.meaningVi}`;
  const cached = coarsePosCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const result = computeCoarsePosUncached(opts);
  if (coarsePosCache.size > 8000) coarsePosCache.clear();
  coarsePosCache.set(cacheKey, result);
  return result;
}

function computeCoarsePosUncached(opts: {
  lang: ActiveLanguage;
  explicitPos?: string;
  targetText: string;
  meaningVi: string;
}): CoarsePos {
  const mapped = mapExplicitPos(opts.explicitPos);
  if (mapped) return mapped;

  const text = (opts.targetText || '').trim();
  const gloss = normalizeOptionGlossForChoice(opts.meaningVi || '');
  const viHint = inferPosFromViGloss(gloss);

  if (/[?!。？！]/.test(text)) return 'phrase';

  if (opts.lang === 'ja') {
    if (JA_PARTICLES.has(text)) return 'particle';
    if (/^[一二三四五六七八九十百千万零０-９0-9]+[つ個人枚本冊台階時分年月日円歳]?$/.test(text)) return 'number';
    if (/(?:します|する|ます|ません|ください)$/.test(text)) {
      return text.length >= 7 && viHint === 'phrase' ? 'phrase' : 'verb';
    }
    if (viHint === 'phrase') return 'phrase';
    if (viHint === 'number') return 'number';
    if (/[うくぐすつぬぶむる]$/.test(text) && text.length >= 2 && !/^[\u30A0-\u30FF\u30FC]+$/.test(text)) {
      if (viHint === 'verb') return 'verb';
      if (!viHint && /[\u4e00-\u9fff]/.test(text)) return 'verb';
    }
    if (/い$/.test(text) && text.length >= 2 && text !== 'はい' && !/^[\u30A0-\u30FF\u30FC]+$/.test(text)) {
      if (viHint === 'adj' || !viHint) return 'adj';
    }
    if (viHint) return viHint;
    // Katakana hoặc cụm Kanji đơn thuần đa số là danh từ
    if (/^[\u30A0-\u30FF\u30FC\u4E00-\u9FFF]+$/.test(text)) return 'noun';
    return 'noun';
  }

  if (opts.lang === 'en') {
    const low = text.toLowerCase();
    const tokens = low.split(/\s+/).filter(Boolean);
    if (tokens.length >= 3 && tokens[0] !== 'to') return 'phrase';
    if (tokens[0] === 'to' && tokens.length === 2) return 'verb';
    if (EN_PARTICLES.has(low)) return 'particle';
    if (EN_NUMBERS.has(low) || /^\d+$/.test(low)) return 'number';
    if (viHint === 'phrase' || viHint === 'number') return viHint;
    if (tokens.length === 1) {
      if (low.length >= 5 && low.endsWith('ly') && !['family', 'only', 'early', 'friendly', 'lovely', 'lonely', 'daily', 'belly', 'reply', 'supply', 'apply'].includes(low)) {
        return 'adv';
      }
      if (/(?:tion|sion|ment|ness|ity|ship|ism|ist|ance|ence|ology)$/.test(low)) return 'noun';
      if (/(?:ful|less|ous|ive|able|ible|ish)$/.test(low)) return 'adj';
    }
    if (viHint) return viHint;
    return tokens.length >= 2 ? 'phrase' : 'noun';
  }

  // Tiếng Trung (ZH)
  if (ZH_PARTICLES.has(text)) return 'particle';
  if (ZH_ADVERBS.has(text)) return 'adv';
  if (/^[零〇一二两三四五六七八九十百千万亿第0-9]+$/.test(text)) return 'number';
  if (viHint) return viHint;
  if (text.length >= 4) return 'phrase';
  return 'noun';
}

function isStronglyContrastingPos(a: CoarsePos, b: CoarsePos): boolean {
  if (a === b || a === 'other' || b === 'other') return false;
  if (a === 'number' || b === 'number') return true;
  if (a === 'phrase' || b === 'phrase') return true;
  if (a === 'particle' || b === 'particle') return true;
  return false;
}

/**
 * Tính điểm cân bằng chống lộ mẹo giữa từ đích và 1 ứng viên nhiễu (giới hạn trong `[-40, +35]` theo SPEC-YL-099):
 * 1) Độ dài gloss VI sau `normalizeOptionGlossForChoice`:
 *    - `ratio <= 1.35` -> `+18`
 *    - `ratio <= 1.75` -> `+6`
 *    - `ratio > 2.2`   -> `-25`
 * 2) Hình dáng dấu `/` & độ dài từ đích (`hanzi.length` / số từ): `+10`
 * 3) Từ loại `CoarsePos` (`explicitPos` hoặc `inferCoarsePos`): cùng loại `+15`, khác hẳn loại dễ lộ `-15`
 * 4) Chủ đề (`topicId` / `unitId`): cùng chủ đề `+12`
 */
export function computeDistractorBalanceScore(opts: {
  lang: ActiveLanguage;
  target: DistractorBalanceInputItem;
  candidate: DistractorBalanceInputItem;
}): DistractorBalanceScore {
  const tGloss = normalizeOptionGlossForChoice(opts.target.meaningVi);
  const cGloss = normalizeOptionGlossForChoice(opts.candidate.meaningVi);
  const lenA = Math.max(1, tGloss.length);
  const lenB = Math.max(1, cGloss.length);
  const lengthRatio = Math.max(lenA, lenB) / Math.min(lenA, lenB);

  let delta = 0;

  // 1. Kênh độ dài gloss VI
  if (lengthRatio <= 1.35) delta += 18;
  else if (lengthRatio <= 1.75) delta += 6;
  else if (lengthRatio > 2.2) delta -= 25;
  else delta -= 8;

  // 2. Kênh hình dáng dấu `/` hoặc cấu trúc độ dài từ đích
  const tHasSlash = tGloss.includes('/');
  const cHasSlash = cGloss.includes('/');
  const tText = (opts.target.text || '').trim();
  const cText = (opts.candidate.text || '').trim();
  const sameTextShape =
    opts.lang === 'zh'
      ? tText.length === cText.length
      : opts.lang === 'en'
        ? tText.split(/\s+/).length === cText.split(/\s+/).length && Math.abs(tText.length - cText.length) <= 4
        : Math.abs(tText.length - cText.length) <= 2;
  if (tHasSlash === cHasSlash && sameTextShape) {
    delta += 10;
  } else if (tHasSlash !== cHasSlash && lengthRatio > 1.75) {
    delta -= 5;
  }

  // 3. Kênh từ loại (POS)
  const targetPos = inferCoarsePos({
    lang: opts.lang,
    explicitPos: opts.target.pos,
    targetText: tText,
    meaningVi: opts.target.meaningVi,
  });
  const candidatePos = inferCoarsePos({
    lang: opts.lang,
    explicitPos: opts.candidate.pos,
    targetText: cText,
    meaningVi: opts.candidate.meaningVi,
  });
  const samePos = targetPos === candidatePos;
  if (samePos) {
    delta += 15;
  } else if (isStronglyContrastingPos(targetPos, candidatePos)) {
    delta -= 15;
  } else {
    delta -= 10;
  }

  // 4. Kênh chủ đề (`topicId` / `unitId`)
  const sameTopic =
    opts.target.topicId !== undefined &&
    opts.candidate.topicId !== undefined &&
    opts.target.topicId === opts.candidate.topicId;
  if (sameTopic) {
    delta += 12;
  }

  const clamped = Math.max(-40, Math.min(35, delta));
  return {
    scoreDelta: clamped,
    lengthRatio,
    samePos,
    sameTopic,
    targetPos,
    candidatePos,
  };
}

/**
 * Xoay vòng có trọng số trong nhóm top-K (mặc định top-6) ứng viên tốt nhất theo `seed` (`YL-099`),
 * giúp mỗi lần ôn lại cùng 1 từ sẽ đổi mới tự nhiên tổ hợp 3 nhiễu (chống học thuộc bộ 3 đáp án sai),
 * đồng thời giữ nguyên mọi lọc cứng `allowedPool` đã áp trước đó.
 */
export function selectRotatedTopWindow<T>(
  rankedItems: readonly T[],
  needed: number,
  seed: number,
  windowSize = 6,
): T[] {
  if (needed <= 0 || rankedItems.length === 0) return [];
  const cap = Math.min(rankedItems.length, Math.max(needed, windowSize));
  if (cap <= needed) return rankedItems.slice(0, needed);

  // Tách 2 phần: top window (tối đa 6 ứng viên tốt nhất) xoay theo seed có trọng số; phần đuôi làm dự phòng lọc trùng
  const topPool = rankedItems.slice(0, cap);
  let state = (Math.abs(Math.trunc(seed)) * 1664525 + 1013904223) >>> 0;
  const nextRand = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 0) / 4294967296;
  };

  // Weighted sampling without replacement trong top-6: hạng càng cao trọng số càng lớn (6, 5, 4, 3, 2, 1.5)
  const remaining = topPool.map((item, idx) => ({
    item,
    weight: Math.max(1.5, cap - idx + 0.5),
  }));
  const rotated: T[] = [];
  while (remaining.length > 0) {
    const totalW = remaining.reduce((s, r) => s + r.weight, 0);
    let pick = nextRand() * totalW;
    let chosenIdx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      pick -= remaining[i].weight;
      if (pick <= 0) {
        chosenIdx = i;
        break;
      }
    }
    rotated.push(remaining[chosenIdx].item);
    remaining.splice(chosenIdx, 1);
  }

  return [...rotated, ...rankedItems.slice(cap)];
}
