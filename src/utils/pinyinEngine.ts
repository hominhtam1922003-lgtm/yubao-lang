import { addDict, customPinyin, pinyin } from 'pinyin-pro';

/**
 * Bộ máy sinh & kiểm chuẩn Pinyin cho toàn bộ Yubao World 2D (`pinyinEngine.ts`).
 * - Dùng `pinyin-pro` kèm từ điển danh từ riêng, từ nhẹ giọng và quy tắc biến điệu `一 / 不`.
 * - Cấm tuyệt đối tình trạng viết tay Pinyin thiếu vế hoặc sai dấu thanh điệu.
 */

customPinyin({
  长安: 'cháng ān',
  玉宝: 'yù bǎo',
  西湖: 'xī hú',
  汉服: 'hàn fú',
  汉字: 'hàn zì',
  中国: 'zhōng guó',
  中文: 'zhōng wén',
  上海: 'shàng hǎi',
  成都: 'chéng dū',
  四川: 'sì chuān',
  北京: 'běi jīng',
  琵琶: 'pí pa',
  糖葫芦: 'táng hú lu',
  灯笼: 'dēng long',
  衣服: 'yī fu',
  漂亮: 'piào liang',
  喜欢: 'xǐ huan',
  认识: 'rèn shi',
  朋友: 'péng you',
  一起: 'yì qǐ',
  一下: 'yí xià',
  一杯: 'yì bēi',
  一套: 'yí tào',
  一站: 'yí zhàn',
  一比: 'yì bǐ',
  一尝: 'yì cháng',
  一听: 'yì tīng',
  一让: 'yí ràng',
  一个: 'yí gè',
  一点: 'yì diǎn',
  不错: 'bú cuò',
  不会: 'bú huì',
  不是: 'bú shì',
  不要: 'bú yào',
  哦: 'o',
  吧: 'ba',
  吗: 'ma',
  呢: 'ne',
  啦: 'la',
  呀: 'ya',
  的: 'de',
  了: 'le',
  西边: 'xī biān',
  东边: 'dōng biān',
  南边: 'nán biān',
  北边: 'běi biān',
  上面: 'shàng miàn',
  外面: 'wài miàn',
  冲鸭: 'chōng ya',
  认得: 'rèn de',
  好玩: 'hǎo wán',
  好看: 'hǎo kàn',
  好吃: 'hǎo chī',
  好喝: 'hǎo hē',
});

// Đảm bảo addDict tồn tại hợp lệ (tránh tree-shake lỗi import nếu cần mở rộng thêm)
void addDict;

const PROPER_NOUN_PATTERNS: [string, string][] = [
  ['zhōng guó', 'Zhōng guó'],
  ['zhōng wén', 'Zhōng wén'],
  ['xī hú', 'Xī Hú'],
  ['hàn fú', 'Hàn fú'],
  ['hàn zì', 'Hàn zì'],
  ['yù bǎo', 'Yù bǎo'],
  ['shàng hǎi', 'Shàng hǎi'],
  ['cháng ān', 'Cháng ān'],
  ['chéng dū', 'Chéng dū'],
  ['sì chuān', 'Sì chuān'],
  ['běi jīng', 'Běi jīng'],
];

function applyProperNouns(text: string): string {
  let out = text;
  for (const [needle, rep] of PROPER_NOUN_PATTERNS) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[\\s,.:;!?])(${escaped})(?=$|[\\s,.:;!?])`, 'gi');
    out = out.replace(re, (_m, lead: string) => `${lead}${rep}`);
  }
  return out;
}

const PUNCT_MAP: Record<string, string> = {
  '！': '!',
  '？': '?',
  '，': ',',
  '。': '.',
  '：': ':',
  '；': ';',
  '、': ',',
  '“': '"',
  '”': '"',
  '《': '"',
  '》': '"',
};

const HANZI_RE = /[\u4e00-\u9fff]/;

function capitalizeFirstLetter(token: string): string {
  if (!token) return token;
  const chars = Array.from(token);
  chars[0] = chars[0].toLocaleUpperCase('en-US');
  return chars.join('');
}

/**
 * Sinh chuỗi Pinyin có dấu thanh điệu chuẩn từ câu chữ Hán (hỗ trợ cả số & dấu câu).
 */
export function generatePinyin(zh: string): string {
  const trimmed = zh.trim();
  if (!trimmed) return '';

  const rawTokens = pinyin(trimmed, {
    type: 'array',
    toneType: 'symbol',
    nonZh: 'consecutive',
    v: false,
  });

  const out: string[] = [];
  let capNext = true;

  for (const raw of rawTokens) {
    const t = raw.trim();
    if (!t) continue;

    // Tách các ký tự dấu câu liền nhau khỏi phần chữ/số
    const parts = t.match(/[！?？，。：；、“”《》!,.?:;"]+|[^！?？，。：；、“”《》!,.?:;"\s]+/g) ?? [t];
    for (const part of parts) {
      if (/^[！?？，。：；、“”《》!,.?:;"]+$/.test(part)) {
        const mapped = Array.from(part)
          .map((c) => PUNCT_MAP[c] ?? c)
          .join('');
        if (out.length > 0 && mapped !== '"') {
          out[out.length - 1] += mapped;
        } else if (mapped !== '"') {
          out.push(mapped);
        }
        if (/[!?.]/.test(mapped)) capNext = true;
      } else {
        const val = capNext ? capitalizeFirstLetter(part) : part;
        out.push(val);
        capNext = false;
      }
    }
  }

  const result = out.join(' ').replace(/\s+([,!?.:;])/g, '$1').trim();
  return applyProperNouns(result);
}

/** Đếm số chữ Hán thực sự trong câu (không tính số/dấu câu). */
export function countHanziChars(zh: string): number {
  let n = 0;
  for (const ch of zh) {
    if (HANZI_RE.test(ch)) n++;
  }
  return n;
}

/** Đếm số âm tiết Pinyin chữ cái (bỏ qua số nguyên và dấu câu). */
export function countPinyinSyllables(py: string): number {
  const cleaned = py
    .replace(/[0-9]+/g, ' ')
    .replace(/[!?,.:;'"“”《》()（）—\-…]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Kiểm tra xem chuỗi Pinyin `py` có đầy đủ âm tiết tương ứng với câu Hán tự `zh` hay không.
 * Hỗ trợ cả số Ả Rập trong câu Hán tự (VD: `第10课` có thể đọc là `dì 10 kè` hoặc `dì shí kè`).
 */
export function validateZhPinyin(
  zh: string,
  py: string,
): { ok: boolean; hanziCount: number; pinyinCount: number; generated: string; reason?: string } {
  const generated = generatePinyin(zh);
  const hanziCount = countHanziChars(zh);
  const pinyinCount = countPinyinSyllables(py);

  if (hanziCount === 0) {
    return { ok: true, hanziCount, pinyinCount, generated };
  }

  if (!py || !py.trim()) {
    return { ok: false, hanziCount, pinyinCount: 0, generated, reason: 'Thiếu hoàn toàn Pinyin' };
  }

  // Cho phép chênh nhẹ đúng số lượng nhóm chữ số được đọc thành chữ (VD: 10 -> shí)
  const digitGroups = (zh.match(/\d+/g) ?? []).length;
  const maxAllowed = hanziCount + digitGroups * 3;
  if (pinyinCount < hanziCount || pinyinCount > maxAllowed) {
    return {
      ok: false,
      hanziCount,
      pinyinCount,
      generated,
      reason: `Số âm tiết Pinyin (${pinyinCount}) không khớp số chữ Hán (${hanziCount}). Gợi ý: "${generated}"`,
    };
  }

  return { ok: true, hanziCount, pinyinCount, generated };
}

/**
 * Tạo đối tượng thoại chuẩn (luôn sinh Pinyin tự động từ Hán tự, không còn viết tay dễ thiếu vế).
 */
export function makeZhPhrase(zh: string, vi: string): { zh: string; py: string; vi: string } {
  return { zh, py: generatePinyin(zh), vi };
}

/**
 * Lớp bảo vệ lúc hiển thị (runtime safety net):
 * Nếu bất kỳ câu nào truyền `py` bị rỗng hoặc thiếu âm tiết so với `zh`, tự động sửa bằng `generatePinyin(zh)`.
 */
export function resolveDisplayPinyin(zh: string, py?: string): string {
  if (!zh || countHanziChars(zh) === 0) return py ?? '';
  if (py && validateZhPinyin(zh, py).ok) return py;
  return generatePinyin(zh);
}
