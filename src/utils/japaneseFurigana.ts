/**
 * Gắn Furigana chuẩn `<ruby>漢字<rt>かんじ</rt></ruby>` lên từng cụm Kanji (`japaneseFurigana.ts` — Cụm J #67):
 * - Thay vì in cả dòng Hiragana tách biệt phía trên câu, tách các đoạn Kana neo trùng khớp giữa `text` và `reading`
 *   để gắn đúng phần đọc lên từng cụm Hán tự.
 */
import { escapeHtml } from './html';

const KANJI_RE = /[\u4E00-\u9FFF々ヶ]/;

function isKanjiChar(ch: string): boolean {
  return KANJI_RE.test(ch);
}

/** Chuyển Katakana sang Hiragana để so khớp neo đọc chính xác. */
function toHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function renderJapaneseRubyHtml(text: string, reading?: string): string {
  const cleanText = String(text ?? '');
  const cleanReading = String(reading ?? '').trim();
  if (!cleanText) return '';
  if (!cleanReading || cleanReading === cleanText || !KANJI_RE.test(cleanText)) {
    return escapeHtml(cleanText);
  }

  // Tách text thành chuỗi segment xen kẽ: Kanji-run vs non-Kanji-run (kana/dấu câu)
  const segments: Array<{ text: string; isKanji: boolean }> = [];
  for (const ch of Array.from(cleanText)) {
    const k = isKanjiChar(ch);
    const last = segments[segments.length - 1];
    if (last && last.isKanji === k) {
      last.text += ch;
    } else {
      segments.push({ text: ch, isKanji: k });
    }
  }

  const hiraReading = toHiragana(cleanReading);
  let rPos = 0;
  const htmlParts: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.isKanji) {
      const anchor = toHiragana(seg.text).replace(/[。、！？「」『』・（）(),.!?\s]/g, '');
      if (anchor) {
        const found = hiraReading.indexOf(anchor, rPos);
        if (found >= 0) {
          rPos = found + anchor.length;
        }
      }
      htmlParts.push(escapeHtml(seg.text));
      continue;
    }

    // Tìm neo non-Kanji tiếp theo để cắt đúng phần reading cho cụm Kanji này
    let nextAnchor = '';
    for (let j = i + 1; j < segments.length; j++) {
      if (!segments[j].isKanji) {
        const stripped = toHiragana(segments[j].text).replace(/[。、！？「」『』・（）(),.!?\s]/g, '');
        if (stripped) {
          nextAnchor = stripped;
          break;
        }
      }
    }

    let endPos = cleanReading.length;
    if (nextAnchor) {
      // Bắt đầu tìm sau ít nhất 1 ký tự để tránh khớp nhầm ký tự trùng ở đầu âm đọc Kanji
      const searchFrom = Math.min(cleanReading.length, rPos + 1);
      const found = hiraReading.indexOf(nextAnchor, searchFrom);
      if (found > rPos) {
        endPos = found;
      }
    }

    const rt = cleanReading.slice(rPos, endPos).replace(/[。、！？「」『』・（）(),.!?\s]/g, '').trim();
    rPos = endPos;
    if (rt && rt !== seg.text) {
      htmlParts.push(`<ruby>${escapeHtml(seg.text)}<rt>${escapeHtml(rt)}</rt></ruby>`);
    } else {
      htmlParts.push(escapeHtml(seg.text));
    }
  }

  return htmlParts.join('');
}
