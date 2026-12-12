/**
 * Gắn Furigana chuẩn `<ruby>漢<rt>かん</rt></ruby><ruby>字<rt>じ</rt></ruby>` lên từng chữ Kanji (`japaneseFurigana.ts`):
 * - Tách neo Kana trùng khớp giữa `text` và `reading` để định vị từng cụm Kanji.
 * - Với cụm nhiều chữ Kanji (ví dụ `注文` → `注/ちゅう` + `文/もん`, `手紙` → `手/て` + `紙/がみ`),
 *   khớp đệ quy từng chữ Kanji theo bảng âm đọc (có hỗ trợ biến âm rendaku & âm ngắt っ) để gắn `<ruby>`
 *   lên từng chữ Kanji riêng biệt thay vì kéo giãn cả cụm.
 * - Với từ đọc ghép bất quy tắc (jukujikun như `今日/きょう`, `大人/おとな`), giữ gọn 1 `<ruby>` cho cả cụm.
 */
import { JA_SINGLE_KANJI_READINGS } from '../data/lang/jaSingleKanjiReadings';
import { escapeHtml } from './html';

const KANJI_RE = /[\u4E00-\u9FFF々ヶ]/;

function isKanjiChar(ch: string): boolean {
  return KANJI_RE.test(ch);
}

/** Chuyển Katakana sang Hiragana để so khớp neo đọc chính xác. */
function toHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

const RENDAKU_MAP: Record<string, string[]> = {
  か: ['が'],
  き: ['ぎ'],
  く: ['ぐ'],
  け: ['げ'],
  こ: ['ご'],
  さ: ['ざ'],
  し: ['じ'],
  す: ['ず'],
  せ: ['ぜ'],
  そ: ['ぞ'],
  た: ['だ'],
  ち: ['ぢ', 'じ'],
  つ: ['づ', 'ず'],
  て: ['で'],
  と: ['ど'],
  は: ['ば', 'ぱ'],
  ひ: ['び', 'ぴ'],
  ふ: ['ぶ', 'ぷ'],
  へ: ['べ', 'ぺ'],
  ほ: ['ぼ', 'ぽ'],
};

function expandKanjiCandidateReadings(baseReadings: readonly string[], isNonInitial: boolean): string[] {
  const out = new Set<string>();
  const addWithSokuon = (r: string) => {
    out.add(r);
    if (r.length >= 2 && /[くきちつ]$/.test(r)) {
      out.add(`${r.slice(0, -1)}っ`);
    }
  };
  for (const r of baseReadings) {
    addWithSokuon(r);
    if (isNonInitial && r.length > 0) {
      const variants = RENDAKU_MAP[r[0]];
      if (variants) {
        const tail = r.slice(1);
        for (const v of variants) {
          addWithSokuon(`${v}${tail}`);
        }
      }
    }
  }
  return Array.from(out).sort((a, b) => b.length - a.length);
}

/**
 * Thử tách cụm nhiều chữ Kanji + phần đọc tương ứng thành từng cặp `[kanji, rt]`.
 * Trả về `null` nếu không tìm được phân hoạch khớp 100% (ví dụ jukujikun `今日=きょう`).
 */
function splitKanjiRunPerChar(kanjiRun: string, rtOriginal: string): Array<{ ch: string; rt: string }> | null {
  const chars = Array.from(kanjiRun);
  if (chars.length <= 1) return null;
  const rtHira = toHiragana(rtOriginal);
  const n = chars.length;

  const candidateLists: string[][] = chars.map((ch, idx) => {
    const effectiveChar = ch === '々' && idx > 0 ? chars[idx - 1] : ch;
    const base = JA_SINGLE_KANJI_READINGS[effectiveChar];
    if (!base || base.length === 0) return [];
    return expandKanjiCandidateReadings(base, idx > 0);
  });

  // Nếu mọi chữ đều có trong từ điển, thử khớp chính xác trước
  const memoExact = new Map<string, Array<{ ch: string; rt: string }> | null>();
  const solveExact = (ci: number, pos: number): Array<{ ch: string; rt: string }> | null => {
    if (ci === n) return pos === rtHira.length ? [] : null;
    const key = `${ci}:${pos}`;
    if (memoExact.has(key)) return memoExact.get(key)!;
    const cands = candidateLists[ci];
    for (const cand of cands) {
      if (cand.length > 0 && rtHira.startsWith(cand, pos)) {
        const rest = solveExact(ci + 1, pos + cand.length);
        if (rest) {
          const sliceRt = rtOriginal.slice(pos, pos + cand.length);
          const ans = [{ ch: chars[ci], rt: sliceRt }, ...rest];
          memoExact.set(key, ans);
          return ans;
        }
      }
    }
    memoExact.set(key, null);
    return null;
  };

  if (candidateLists.every((c) => c.length > 0)) {
    const exact = solveExact(0, 0);
    if (exact) return exact;
  }

  // Fallback mềm khi đúng 1 chữ trong cụm chưa có đọc tương ứng nhưng các chữ còn lại khớp rõ rệt
  const knownCount = candidateLists.filter((c) => c.length > 0).length;
  if (knownCount >= n - 1 && knownCount >= 1) {
    const memoWild = new Map<string, Array<{ ch: string; rt: string }> | null>();
    const solveWithOneWildcard = (
      ci: number,
      pos: number,
      wildUsed: boolean,
    ): Array<{ ch: string; rt: string }> | null => {
      if (ci === n) return pos === rtHira.length ? [] : null;
      const key = `${ci}:${pos}:${wildUsed ? 1 : 0}`;
      if (memoWild.has(key)) return memoWild.get(key)!;
      const cands = candidateLists[ci];
      for (const cand of cands) {
        if (cand.length > 0 && rtHira.startsWith(cand, pos)) {
          const rest = solveWithOneWildcard(ci + 1, pos + cand.length, wildUsed);
          if (rest) {
            const ans = [{ ch: chars[ci], rt: rtOriginal.slice(pos, pos + cand.length) }, ...rest];
            memoWild.set(key, ans);
            return ans;
          }
        }
      }
      if (!wildUsed && cands.length === 0) {
        const minRemain = n - ci - 1;
        for (let len = 1; len <= 4 && pos + len + minRemain <= rtHira.length; len++) {
          const rest = solveWithOneWildcard(ci + 1, pos + len, true);
          if (rest) {
            const ans = [{ ch: chars[ci], rt: rtOriginal.slice(pos, pos + len) }, ...rest];
            memoWild.set(key, ans);
            return ans;
          }
        }
      }
      memoWild.set(key, null);
      return null;
    };
    const soft = solveWithOneWildcard(0, 0, false);
    if (soft) return soft;
  }

  return null;
}

function renderKanjiSegmentRuby(segText: string, rt: string): string {
  const split = splitKanjiRunPerChar(segText, rt);
  if (split) {
    return split
      .map((item) => `<ruby class="yb-ruby">${escapeHtml(item.ch)}<rt>${escapeHtml(item.rt)}</rt></ruby>`)
      .join('');
  }
  return `<ruby class="yb-ruby">${escapeHtml(segText)}<rt>${escapeHtml(rt)}</rt></ruby>`;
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

  const PUNCT_RE = /[。、！？「」『』・（）(),.!?\s]/;
  const rawReading = toHiragana(cleanReading);
  const hiraChars = Array.from(rawReading);
  const normChars: string[] = [];
  const normToRawStart: number[] = [];
  const normToRawEnd: number[] = [];
  const rawToNorm: number[] = [];
  let rawCursor = 0;
  for (const ch of hiraChars) {
    const chLen = ch.length;
    const curNormIdx = normChars.length;
    for (let k = 0; k < chLen; k++) rawToNorm.push(curNormIdx);
    if (!PUNCT_RE.test(ch)) {
      normChars.push(ch);
      normToRawStart.push(rawCursor);
      normToRawEnd.push(rawCursor + chLen);
    }
    rawCursor += chLen;
  }
  rawToNorm.push(normChars.length);
  const normReading = normChars.join('');

  let rPos = 0;
  const htmlParts: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.isKanji) {
      const segHira = toHiragana(seg.text);
      const exactIdx = rawReading.indexOf(segHira, rPos);
      if (exactIdx >= 0) {
        rPos = exactIdx + segHira.length;
      } else {
        const anchor = segHira.replace(/[。、！？「」『』・（）(),.!?\s]/g, '');
        if (anchor) {
          const nStart = rawToNorm[Math.min(rPos, rawToNorm.length - 1)] ?? 0;
          const found = normReading.indexOf(anchor, nStart);
          if (found >= 0) {
            const endNorm = found + anchor.length;
            rPos = endNorm > 0 && endNorm - 1 < normToRawEnd.length ? normToRawEnd[endNorm - 1] : rawReading.length;
          }
        }
      }
      htmlParts.push(escapeHtml(seg.text));
      continue;
    }

    // Tìm tất cả vị trí khớp anchor kana tiếp theo và ưu tiên vị trí có phần đọc khớp đúng chữ Kanji
    // (tránh lỗi như 音楽が: indexOf('が') đầu tiên bắt nhầm chữ が bên trong おんがく thay vì trợ từ が).
    let endRawPos = rawReading.length;
    const nextSeg = segments[i + 1];
    if (nextSeg && !nextSeg.isKanji) {
      const nextRaw = toHiragana(nextSeg.text);
      const searchStart = Math.min(rawReading.length, rPos + 1);
      const candPositions: number[] = [];
      if (nextRaw) {
        let fromIdx = searchStart;
        while (fromIdx <= rawReading.length) {
          const idx = rawReading.indexOf(nextRaw, fromIdx);
          if (idx < 0) break;
          if (idx > rPos) candPositions.push(idx);
          fromIdx = idx + 1;
        }
      }
      if (candPositions.length === 0) {
        const nextAnchor = nextRaw.replace(/[。、！？「」『』・（）(),.!?\s]/g, '');
        if (nextAnchor) {
          let nStart = Math.min(normReading.length, (rawToNorm[Math.min(rPos, rawToNorm.length - 1)] ?? 0) + 1);
          while (nStart <= normReading.length) {
            const found = normReading.indexOf(nextAnchor, nStart);
            if (found < 0) break;
            if (found < normToRawStart.length) candPositions.push(normToRawStart[found]);
            nStart = found + 1;
          }
        }
      }
      if (candPositions.length > 0) {
        const kanjiChars = Array.from(seg.text);
        const matchesKanjiReading = (candRt: string): boolean => {
          const cleanRt = toHiragana(candRt.replace(/[。、！？「」『』・（）(),.!?\s]/g, '').trim());
          if (!cleanRt) return false;
          if (kanjiChars.length > 1) {
            return splitKanjiRunPerChar(seg.text, cleanRt) !== null;
          }
          const singleList = JA_SINGLE_KANJI_READINGS[kanjiChars[0] ?? ''];
          if (!singleList || singleList.length === 0) return cleanRt.length >= 1;
          return expandKanjiCandidateReadings(singleList, false).includes(cleanRt);
        };
        const matchedPos = candPositions.find((pos) => {
          const candRt = cleanReading.slice(rPos, pos);
          return candRt.length <= 12 && matchesKanjiReading(candRt);
        });
        endRawPos = matchedPos ?? candPositions[0];
      }
    }

    const rt = cleanReading.slice(rPos, endRawPos).replace(/[。、！？「」『』・（）(),.!?\s]/g, '').trim();
    rPos = endRawPos;
    if (rt && rt !== seg.text) {
      htmlParts.push(renderKanjiSegmentRuby(seg.text, rt));
    } else {
      htmlParts.push(escapeHtml(seg.text));
    }
  }

  return htmlParts.join('');
}

/**
 * Chuyển các chuỗi dạng ngoặc kiểu `手紙（てがみ）` hoặc `手紙 (てがみ)` thành `<ruby>` chuẩn không còn ngoặc.
 */
export function convertParentheticalFuriganaToRubyHtml(raw: string, showFurigana = true): string {
  const clean = String(raw ?? '');
  if (!clean) return '';
  const rx = /([\u4E00-\u9FFF々ヶ][\u4E00-\u9FFF々ヶ\u3040-\u309F\u30A0-\u30FF]*)\s*[（(]([\u3040-\u309F\u30A0-\u30FFー]+)[）)]/g;
  let lastIdx = 0;
  let out = '';
  let m: RegExpExecArray | null;
  while ((m = rx.exec(clean)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(clean.slice(lastIdx, m.index));
    }
    const word = m[1];
    const reading = m[2];
    out += showFurigana ? renderJapaneseRubyHtml(word, reading) : escapeHtml(word);
    lastIdx = rx.lastIndex;
  }
  if (lastIdx < clean.length) {
    out += escapeHtml(clean.slice(lastIdx));
  }
  return out;
}
