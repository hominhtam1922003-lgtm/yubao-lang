import type { WordItem } from '../types/curriculum';
import { splitPinyinWordIfJoined } from '../services/toneBreakdown';
import { resolveDisplayPinyin } from './pinyinEngine';
import { escapeHtml } from './html';

/** Vài nhãn lựa chọn chữ Hán không nằm trong kho từ vựng của chặng (tên riêng, phương án sai cố ý…). */
const FALLBACK_PINYIN: Record<string, string> = {
  小玲: 'xiǎo líng',
  不有: 'bù yǒu',
  几岁: 'jǐ suì',
  不是: 'bú shì',
  不叫: 'bú jiào',
  不懂: 'bù dǒng',
  热奶茶: 'rè nǎi chá',
};

export function buildPinyinMap(words: WordItem[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const w of words) {
    if (w.hanzi && w.pinyin && !map.has(w.hanzi)) map.set(w.hanzi, w.pinyin);
  }
  return map;
}

export function hasHanzi(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

const pinyinMemo = new Map<string, string>();

/**
 * Tra Pinyin chuẩn cho bất kỳ chữ Hán / cụm từ / câu hoàn chỉnh nào (có bộ nhớ đệm tức thì tránh lag khi render nhiều thẻ):
 * 1) Ưu tiên từ điển của chặng học (`map`) & bảng ngoại lệ (`FALLBACK_PINYIN`).
 * 2) Nếu là câu ghép dài (VD: `老师早上好`) hoặc thẻ từ chưa khớp nguyên cụm → tự động sinh Pinyin chuẩn qua `pinyin-pro` (`resolveDisplayPinyin`).
 */
export function pinyinForHanzi(label: string, map?: Map<string, string>): string | undefined {
  const clean = (label ?? '').trim();
  if (!clean || !hasHanzi(clean)) return undefined;
  const direct = map?.get(clean) ?? FALLBACK_PINYIN[clean];
  if (direct) return direct;
  const cached = pinyinMemo.get(clean);
  if (cached !== undefined) return cached || undefined;
  const generated = resolveDisplayPinyin(clean) || '';
  if (pinyinMemo.size > 4000) pinyinMemo.clear();
  pinyinMemo.set(clean, generated);
  return generated || undefined;
}

/** Chuẩn hóa khoảng trắng, tách âm tiết Pinyin dính liền (vd "wǒhěnhǎo" -> "wǒ hěn hǎo"), nhi hóa (-r) & dấu câu Pinyin. */
export function formatPinyinDisplay(py: string): string {
  const normalizedPunct = String(py ?? '')
    .replace(/([a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])\s+r(?=$|[\s.,!?;:。？！，、])/gi, '$1r')
    .replace(/\s+([。？！，、：；,.!?;:])/g, '$1')
    .replace(/。/g, '.')
    .replace(/？/g, '?')
    .replace(/！/g, '!')
    .replace(/，/g, ',')
    .replace(/、/g, ',')
    .replace(/([,;:!?])([^\s"”’)\]])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  // Tách tự động mọi token Pinyin bị viết dính liền (>= 2 nguyên âm mang dấu thanh) mà không đụng tên/từ Latin thuần
  return normalizedPunct.replace(/[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]{4,}/gi, (tok) => {
    const toneCount = (tok.match(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/gi) || []).length;
    if (toneCount < 2) return tok;
    const parts = splitPinyinWordIfJoined(tok);
    return parts.length > 1 ? parts.join(' ') : tok;
  });
}

/** Tô màu 4 thanh điệu + thanh nhẹ cho chuỗi Pinyin để dễ nhận diện dấu khi học. */
export function colorizeTonePinyin(py: string): string {
  const clean = formatPinyinDisplay(py);
  if (!clean) return '';
  return clean
    .split(/\s+/)
    .map((tok) => {
      let cls = 'tone-5';
      if (/[āēīōūǖ]/.test(tok)) cls = 'tone-1';
      else if (/[áéíóúǘ]/.test(tok)) cls = 'tone-2';
      else if (/[ǎěǐǒǔǚ]/.test(tok)) cls = 'tone-3';
      else if (/[àèìòùǜ]/.test(tok)) cls = 'tone-4';
      return `<span class="${cls}">${escapeHtml(tok)}</span>`;
    })
    .join(' ');
}
