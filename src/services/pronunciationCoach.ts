/**
 * Bộ Chấm Phát Âm Từng Từ / Âm Tiết (`pronunciationCoach.ts`):
 * - Đối chiếu câu mẫu với chuỗi ASR nhận diện ở mức từng từ (EN) hoặc từng âm tiết/chữ (JA/ZH).
 * - Chuẩn hóa công bằng cho ASR thực tế:
 *   + EN: bung viết tắt chuẩn (I'm ↔ I am, don't ↔ do not, it's ↔ it is), đổi số/giờ/tiền tệ ($5, 3:00, 20) sang chữ.
 *   + JA: đồng nhất Katakana ↔ Hiragana, đổi số Ả Rập sang chữ số Kanji, và đối chiếu cả câu hỗn hợp Kanji + Hiragana
 *     nhờ trích xuất bảng ánh xạ Kanji → Kana từ cặp `(expected, expectedReading)`.
 * - Đánh dấu xanh (chuẩn) · vàng (gần đúng) · đỏ (thiếu/nhầm) và chỉ ra lỗi phát âm điển hình của người Việt.
 */
import type { ActiveLanguage } from './db';
import { levenshtein } from './translationGrader';
import { escapeHtml } from '../utils/html';
import { convertArabicDigitsToChinese } from './speechScore';

export interface PronTokenResult {
  token: string;
  status: 'hit' | 'near' | 'miss';
  heard?: string;
}

export interface PronunciationReport {
  /** Kết luận định tính (YL-013 — bỏ hiển thị điểm % giả). */
  verdict: 'passed' | 'unclear';
  verdictLabelVi: string;
  /** @internal Tỉ lệ khớp nội bộ dùng để chọn alternative tốt nhất — KHÔNG hiển thị % ra UI (YL-013). */
  scorePct: number;
  tokens: PronTokenResult[];
  tipVi: string;
}

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function intToEnglishWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 20) return EN_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r ? `${EN_TENS[t]} ${EN_ONES[r]}` : EN_TENS[t];
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r ? `${EN_ONES[h]} hundred ${intToEnglishWords(r)}` : `${EN_ONES[h]} hundred`;
  }
  if (n < 10000) {
    const th = Math.floor(n / 1000);
    const r = n % 1000;
    return r ? `${EN_ONES[th]} thousand ${intToEnglishWords(r)}` : `${EN_ONES[th]} thousand`;
  }
  return String(n);
}

const EN_ORDINALS: Record<string, string> = {
  '1st': 'first',
  '2nd': 'second',
  '3rd': 'third',
  '4th': 'fourth',
  '5th': 'fifth',
  '6th': 'sixth',
  '7th': 'seventh',
  '8th': 'eighth',
  '9th': 'ninth',
  '10th': 'tenth',
  '11th': 'eleventh',
  '12th': 'twelfth',
  '20th': 'twentieth',
  '21st': 'twenty first',
  '30th': 'thirtieth',
};

const EN_CONTRACTIONS: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bhe's\b/g, 'he is'],
  [/\bshe's\b/g, 'she is'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bhow's\b/g, 'how is'],
  [/\bwhere's\b/g, 'where is'],
  [/\bwho's\b/g, 'who is'],
  [/\blet's\b/g, 'let us'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bi've\b/g, 'i have'],
  [/\byou've\b/g, 'you have'],
  [/\bwe've\b/g, 'we have'],
  [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bhe'll\b/g, 'he will'],
  [/\bshe'll\b/g, 'she will'],
  [/\bit'll\b/g, 'it will'],
  [/\bwe'll\b/g, 'we will'],
  [/\bthey'll\b/g, 'they will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou'd\b/g, 'you would'],
  [/\bhe'd\b/g, 'he would'],
  [/\bshe'd\b/g, 'she would'],
  [/\bwe'd\b/g, 'we would'],
  [/\bthey'd\b/g, 'they would'],
  [/\bo'clock\b/g, 'o clock'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
  [/\bok\b/g, 'okay'],
  [/\bmr\b/g, 'mister'],
  [/\bmrs\b/g, 'missus'],
  [/\bdr\b/g, 'doctor'],
  [/\bcolour\b/g, 'color'],
  [/\bfavourite\b/g, 'favorite'],
  [/\bcentre\b/g, 'center'],
  [/\btravelling\b/g, 'traveling'],
];

function normalizeEnglishForSpeech(text: string): string[] {
  let s = (text ?? '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[-—–]/g, ' ');
  // Tiền tệ $5 -> five dollars
  s = s.replace(/\$(\d+)\b/g, (_, nStr: string) => {
    const n = Number(nStr);
    return `${intToEnglishWords(n)} ${n === 1 ? 'dollar' : 'dollars'}`;
  });
  // Giờ 3:00 -> three o clock, 3:30 -> three thirty
  s = s.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, hStr: string, mStr: string) => {
    const h = Number(hStr);
    const m = Number(mStr);
    if (m === 0) return `${intToEnglishWords(h)} o clock`;
    if (m < 10) return `${intToEnglishWords(h)} oh ${intToEnglishWords(m)}`;
    return `${intToEnglishWords(h)} ${intToEnglishWords(m)}`;
  });
  // Số thứ tự 1st, 2nd, 3rd...
  s = s.replace(/\b(\d+(?:st|nd|rd|th))\b/g, (tok) => EN_ORDINALS[tok] ?? tok);
  // Số nguyên 0..9999
  s = s.replace(/\b(\d{1,4})\b/g, (_, nStr: string) => intToEnglishWords(Number(nStr)));
  // Bung viết tắt & chuẩn hóa biến thể chính tả ASR
  for (const [re, rep] of EN_CONTRACTIONS) {
    s = s.replace(re, rep);
  }
  return s
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function katakanaToHiragana(s: string): string {
  return (s ?? '').replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function cleanJaString(s: string): string {
  return katakanaToHiragana(convertArabicDigitsToChinese(s ?? ''))
    .replace(/[。、！？「」『』・.,!?~～\s\u3000]/g, '');
}

/**
 * Từ cặp `(expected, expectedReading)` tiếng Nhật (vd: `学校に行きます` + `がっこうにいきます`),
 * trích xuất bảng ánh xạ từng khối Kanji -> Hiragana để chấm khớp chính xác mọi kết quả ASR
 * dù máy trả về toàn Kanji, toàn Hiragana, hay trộn nửa Kanji nửa Hiragana!
 */
function buildJaKanjiToKanaMap(expected: string, expectedReading?: string): Array<[string, string]> {
  if (!expectedReading) return [];
  const exp = cleanJaString(expected);
  const read = cleanJaString(expectedReading);
  if (!exp || !read || exp === read || !/[\u4e00-\u9fff]/.test(exp)) return [];

  // Tách `exp` thành các đoạn Kanji xen kẽ các đoạn Kana (neo cố định)
  const parts = exp.match(/[\u4e00-\u9fff々]+|[^\u4e00-\u9fff々]+/g);
  if (!parts) return [];

  const map: Array<[string, string]> = [];
  let rPos = 0;

  for (let idx = 0; idx < parts.length; idx++) {
    const seg = parts[idx];
    const isKanjiSeg = /[\u4e00-\u9fff々]/.test(seg);
    if (!isKanjiSeg) {
      const found = read.indexOf(seg, rPos);
      if (found < 0) return map;
      rPos = found + seg.length;
      continue;
    }
    // Tìm neo Kana tiếp theo trong `read` để cắt đúng phần đọc của khối Kanji này
    const nextKana = parts.slice(idx + 1).find((p) => !/[\u4e00-\u9fff々]/.test(p));
    if (!nextKana) {
      const kanaSlice = read.slice(rPos);
      if (kanaSlice) map.push([seg, kanaSlice]);
      rPos = read.length;
    } else {
      const nextPos = read.indexOf(nextKana, rPos + 1);
      if (nextPos < 0) return map;
      const kanaSlice = read.slice(rPos, nextPos);
      if (kanaSlice) map.push([seg, kanaSlice]);
      rPos = nextPos;
    }
  }
  return map.sort((a, b) => b[0].length - a[0].length);
}

function applyJaKanjiMap(text: string, map: Array<[string, string]>): string {
  let out = cleanJaString(text);
  for (const [kanji, kana] of map) {
    if (kanji && kana) out = out.split(kanji).join(kana);
  }
  return out;
}

function tokenizeForPron(lang: ActiveLanguage, text: string): string[] {
  if (lang === 'en') {
    return normalizeEnglishForSpeech(text);
  }
  if (lang === 'ja') {
    return Array.from(cleanJaString(text));
  }
  const clean = text.replace(/[。、！？「」『』・.,!?\s]/g, '');
  return Array.from(clean);
}

export function evaluatePronunciation(
  lang: ActiveLanguage,
  expected: string,
  transcript: string,
  expectedReading?: string,
): PronunciationReport {
  let expToks: string[];
  let gotToks: string[];

  if (lang === 'ja' && expectedReading) {
    const kjMap = buildJaKanjiToKanaMap(expected, expectedReading);
    if (kjMap.length > 0) {
      expToks = Array.from(applyJaKanjiMap(expected, kjMap));
      gotToks = Array.from(applyJaKanjiMap(transcript, kjMap));
    } else {
      expToks = tokenizeForPron('ja', expected);
      gotToks = tokenizeForPron('ja', transcript);
    }
  } else {
    expToks = tokenizeForPron(lang, expected);
    gotToks = tokenizeForPron(lang, transcript);
  }

  if (expToks.length === 0) {
    return { verdict: 'passed', verdictLabelVi: 'Đạt', scorePct: 100, tokens: [], tipVi: 'Máy nghe rõ ràng.' };
  }
  if (gotToks.length === 0) {
    return {
      verdict: 'unclear',
      verdictLabelVi: 'Chưa rõ',
      scorePct: 0,
      tokens: expToks.map((token) => ({ token, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe được tiếng rõ ràng. Hãy bấm micro và đọc to, chậm hơn.',
    };
  }

  // Căn chỉnh tuần tự bằng LCS (tôn trọng đúng thứ tự từ/âm tiết, KHÔNG chấm đếm túi từ lộn xộn!)
  const n = expToks.length;
  const m = gotToks.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        expToks[i] === gotToks[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const matchedExpToGot = new Map<number, number>();
  const usedGot = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (expToks[i] === gotToks[j]) {
      matchedExpToGot.set(i, j);
      usedGot.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const results: PronTokenResult[] = [];
  let points = 0;

  for (let idx = 0; idx < n; idx++) {
    const tok = expToks[idx];
    const hitGotIdx = matchedExpToGot.get(idx);
    if (hitGotIdx !== undefined) {
      points += 1;
      results.push({ token: tok, status: 'hit', heard: gotToks[hitGotIdx] });
      continue;
    }
    // Gần đúng (sai 1 âm/chữ cái gần vị trí tương ứng cho từ tiếng Anh dài >= 4)
    if (lang === 'en' && tok.length >= 4) {
      const nearIdx = gotToks.findIndex(
        (g, gIdx) => !usedGot.has(gIdx) && Math.abs(gIdx - idx) <= 1 && levenshtein(g, tok) <= 1,
      );
      if (nearIdx >= 0) {
        usedGot.add(nearIdx);
        points += 0.6;
        results.push({ token: tok, status: 'near', heard: gotToks[nearIdx] });
        continue;
      }
    }
    results.push({ token: tok, status: 'miss' });
  }

  // Phạt từ đọc thừa để tránh đọc bừa một câu dài vẫn đạt
  const denom = Math.max(n, m);
  const scorePct = Math.round((points / denom) * 100);
  const verdict: 'passed' | 'unclear' = scorePct >= 70 ? 'passed' : 'unclear';
  const verdictLabelVi = verdict === 'passed' ? 'Đạt' : 'Chưa rõ';
  const missed = results.filter((r) => r.status !== 'hit').map((r) => r.token);

  let tipVi = 'Máy nghe rõ và khớp với câu mẫu.';
  if (scorePct < 100) {
    if (lang === 'en') {
      const hasTh = missed.some((w) => w.includes('th'));
      const hasEnding = missed.some((w) => /(s|ed|t|d|k)$/.test(w));
      if (hasTh) {
        tipVi = 'Chú ý đặt nhẹ đầu lưỡi giữa hai răng cho âm "th" (/θ/ hoặc /ð/) ở các từ tô màu.';
      } else if (hasEnding) {
        tipVi = 'Người Việt hay nuốt phụ âm cuối (-s, -ed, -t, -d). Hãy bật rõ âm đuôi các từ tô đỏ/vàng nhé.';
      } else {
        tipVi = `Máy nghe chưa rõ ở: ${missed.slice(0, 3).join(', ')}. Thử đọc chậm và nhấn rõ từng từ nhé.`;
      }
    } else if (lang === 'ja') {
      tipVi = 'Máy nghe chưa khớp hết — chú ý đọc đều nhịp từng âm tiết (mora), giữ rõ trường âm và trợ từ (は · が · を · に · で).';
    } else {
      // YL-013: Cấm suy luận lỗi thanh điệu tiếng Trung từ ASR
      tipVi = `Máy nghe chưa khớp rõ ở: ${missed.slice(0, 3).join(' · ')}. Nghe lại mẫu và đọc rõ từng chữ (nhận dạng giọng nói không đánh giá thanh điệu độc lập).`;
    }
  }

  return { verdict, verdictLabelVi, scorePct, tokens: results, tipVi };
}

/** Chấm tất cả alternatives từ Web Speech API và chọn bản khớp cao nhất (hỗ trợ cả Kanji/Kana Nhật). */
export function pickBestPronunciationReport(
  lang: ActiveLanguage,
  expected: string,
  alternatives: string[],
  expectedReading?: string,
): { transcript: string; report: PronunciationReport } {
  const candidates = alternatives.filter((s) => s.trim().length > 0);
  if (candidates.length === 0) {
    return { transcript: '', report: evaluatePronunciation(lang, expected, '', expectedReading) };
  }

  let bestTranscript = candidates[0];
  let bestReport: PronunciationReport | null = null;

  for (const cand of candidates) {
    const primary = evaluatePronunciation(lang, expected, cand);
    const mapped =
      lang === 'ja' && expectedReading && expectedReading !== expected
        ? evaluatePronunciation('ja', expected, cand, expectedReading)
        : null;
    const pureReading =
      lang === 'ja' && expectedReading && expectedReading !== expected
        ? evaluatePronunciation('ja', expectedReading, cand)
        : null;

    let candBest = primary;
    if (mapped && mapped.scorePct > candBest.scorePct) candBest = mapped;
    if (pureReading && pureReading.scorePct > candBest.scorePct) candBest = pureReading;

    if (!bestReport || candBest.scorePct > bestReport.scorePct) {
      bestReport = candBest;
      bestTranscript = cand;
    }
  }

  return {
    transcript: bestTranscript,
    report: bestReport ?? evaluatePronunciation(lang, expected, candidates[0], expectedReading),
  };
}

export function renderPronunciationReportHtml(report: PronunciationReport, lang: ActiveLanguage): string {
  const pills = report.tokens
    .map((t) => {
      const style =
        t.status === 'hit'
          ? 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border:1px solid var(--ac-brand);'
          : t.status === 'near'
            ? 'background:var(--ac-gold-soft);color:var(--ac-gold-deep);border:1px solid var(--ac-gold);'
            : 'background:var(--ac-err-soft);color:var(--ac-err-deep);border:1px solid var(--ac-err);';
      return `<span style="display:inline-block;padding:3px 8px;border-radius:8px;font-size:14px;font-weight:800;${style}" title="${t.heard ? `Máy nghe: ${escapeHtml(t.heard)}` : 'Chưa rõ âm này'}">${escapeHtml(t.token)}</span>`;
    })
    .join(lang === 'en' ? ' ' : '');

  return `
    <div style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;text-align:left;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">Đối chiếu lời máy nghe được</span>
        <span class="yw-room-pill" data-pron-verdict="${report.verdict}" style="padding:2px 9px;font-size:11.5px;">${escapeHtml(report.verdictLabelVi)}</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">${pills}</div>
      <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;">${escapeHtml(report.tipVi)}</div>
    </div>
  `;
}
