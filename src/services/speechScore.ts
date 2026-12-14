/**
 * Chấm điểm phát âm cho Luyện nói (shadowing có chấm):
 * - Nhận dạng giọng nói bằng Web Speech API (SpeechRecognition / webkitSpeechRecognition).
 * - Hỗ trợ `interimResults` (hiển thị chữ nghe được trực tiếp), dừng nhẹ có chấm điểm (`stopSignal`),
 *   và lấy tối đa 5 phương án thay thế (`maxAlternatives = 5`).
 * - Với Tiếng Trung: chuẩn hóa số Ả Rập -> chữ Hán, Phồn thể -> Giản thể, và đối chiếu đồng âm
 *   qua `pinyin-pro` (tránh phạt oan các chữ phát âm giống hệt nhau như 他/她/它, 在/再, 做/坐, 3/三).
 * - YL-013: Cấm tuyệt đối suy luận lỗi thanh điệu từ ASR (ASR tự sửa thanh 42–65%) và cấm hiển thị % phát âm giả;
 *   chỉ trả kết luận định tính `verdict: 'passed' | 'unclear'` cùng lý do từ bản máy nghe được.
 */
import { pinyin } from 'pinyin-pro';
import { toSimplifiedHanzi } from '../utils/hanziScript';
import { acquireIosRecordAudioSession } from './audioUnlock';

export type ScoredCharStatus = 'correct' | 'wrong' | 'missing';
export type SpeakingVerdict = 'passed' | 'unclear';

export interface ScoredChar {
  /** Ký tự chữ Hán trong câu mẫu. */
  char: string;
  status: ScoredCharStatus;
  /** Ký tự máy nghe được ở vị trí tương ứng (khi bị thay thế). */
  heard?: string;
}

export interface PronunciationScore {
  /** Kết luận định tính duy nhất cho phản hồi người học (YL-013 — không hiển thị % giả). */
  verdict: SpeakingVerdict;
  verdictLabelVi: string;
  /** Lý do nghe được bằng tiếng Việt (không chứa % và không suy thanh điệu từ ASR). */
  reasonVi: string;
  /** @internal Tỉ lệ khớp nội bộ dùng để chọn alternative tốt nhất — TUYỆT ĐỐI KHÔNG hiển thị % ra UI (YL-013). */
  scorePct: number;
  correctCount: number;
  targetChars: string[];
  heardChars: string[];
  /** Căn chỉnh theo từng ký tự của câu mẫu. */
  chars: ScoredChar[];
  /** Ký tự máy nghe thừa (không có trong câu mẫu ở vị trí đó). */
  extra: string[];
}

const HANZI_RE = /[一-鿿㐀-䶿]/;
const ZH_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const PINYIN_VARIANTS_CACHE = new Map<string, string[]>();

/** Đổi số nguyên 0..9999 sang chữ số tiếng Trung chuẩn đọc nói. */
function intToChineseNumeral(num: number): string {
  if (num < 0 || !Number.isFinite(num)) return '';
  if (num < 10) return ZH_DIGITS[num];
  if (num < 20) return num === 10 ? '十' : `十${ZH_DIGITS[num % 10]}`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    return `${ZH_DIGITS[tens]}十${ones > 0 ? ZH_DIGITS[ones] : ''}`;
  }
  if (num < 1000) {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    if (rem === 0) return `${ZH_DIGITS[h]}百`;
    if (rem < 10) return `${ZH_DIGITS[h]}百零${ZH_DIGITS[rem]}`;
    const tens = Math.floor(rem / 10);
    const ones = rem % 10;
    return `${ZH_DIGITS[h]}百${ZH_DIGITS[tens]}十${ones > 0 ? ZH_DIGITS[ones] : ''}`;
  }
  if (num < 10000) {
    const th = Math.floor(num / 1000);
    const rem = num % 1000;
    if (rem === 0) return `${ZH_DIGITS[th]}千`;
    if (rem < 100) return `${ZH_DIGITS[th]}千零${intToChineseNumeral(rem)}`;
    return `${ZH_DIGITS[th]}千${intToChineseNumeral(rem)}`;
  }
  return Array.from(String(num))
    .map((d) => ZH_DIGITS[Number(d)] ?? '')
    .join('');
}

/**
 * Chuẩn hóa số Ả Rập mà Web Speech API `zh-CN` thường xuất ra (vd: "3点", "12", "2025年")
 * về chữ Hán tương ứng để chấm khớp công bằng.
 */
export function convertArabicDigitsToChinese(text: string): string {
  if (!text) return '';
  // Năm 4 chữ số trước 年 (vd: 2025年 -> 二零二五年)
  let out = text.replace(/\b([12]\d{3})(?=年)/g, (_, yr: string) =>
    Array.from(yr)
      .map((d) => ZH_DIGITS[Number(d)] ?? d)
      .join(''),
  );
  // Giờ dạng 3:30 / 8:00
  out = out.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, hStr: string, mStr: string) => {
    const h = Number(hStr);
    const m = Number(mStr);
    if (m === 0) return `${intToChineseNumeral(h)}点`;
    if (m === 30) return `${intToChineseNumeral(h)}点半`;
    return `${intToChineseNumeral(h)}点${intToChineseNumeral(m)}分`;
  });
  // Số nguyên thông thường
  out = out.replace(/\d+/g, (digits) => {
    if (digits.length > 4 || (digits.length > 1 && digits.startsWith('0'))) {
      return Array.from(digits)
        .map((d) => ZH_DIGITS[Number(d)] ?? '')
        .join('');
    }
    return intToChineseNumeral(Number(digits));
  });
  return out;
}

/** Chỉ giữ các ký tự chữ Hán (bỏ dấu câu, khoảng trắng, latin, số). */
export function extractHanzi(text: string): string[] {
  return [...(text ?? '')].filter((ch) => HANZI_RE.test(ch));
}

function getRawPinyinVariants(ch: string): string[] {
  const cached = PINYIN_VARIANTS_CACHE.get(ch);
  if (cached) return cached;
  try {
    const raw = pinyin(ch, { toneType: 'num', multiple: true, type: 'array', nonZh: 'removed' });
    const set = new Set<string>();
    for (const item of raw) {
      const cleaned = item.trim().toLowerCase().replace(/ü/g, 'v');
      if (cleaned) set.add(cleaned);
    }
    // Biến điệu phổ biến của 不 (bù/bú) và 一 (yī/yí/yì)
    if (ch === '不') {
      set.add('bu4');
      set.add('bu2');
    } else if (ch === '一') {
      set.add('yi1');
      set.add('yi2');
      set.add('yi4');
    }
    const list = Array.from(set);
    PINYIN_VARIANTS_CACHE.set(ch, list);
    return list;
  } catch {
    return [];
  }
}

function getContextPinyinVariants(chars: string[], idx: number): string[] {
  const ch = chars[idx];
  const base = getRawPinyinVariants(ch);
  // Biến điệu 2 thanh 3 liên tiếp: âm đầu đọc thành thanh 2 (vd: 你好 -> ní hǎo)
  if (idx + 1 < chars.length) {
    const nextVars = getRawPinyinVariants(chars[idx + 1]);
    const nextHasTone3 = nextVars.some((v) => v.endsWith('3'));
    if (nextHasTone3 && base.some((v) => v.endsWith('3'))) {
      const out = new Set(base);
      for (const v of base) {
        if (v.endsWith('3')) out.add(`${v.slice(0, -1)}2`);
      }
      return Array.from(out);
    }
  }
  return base;
}

function isPhoneticExactMatch(
  chA: string,
  varsA: string[],
  chB: string,
  varsB: string[],
  allowTwoLiang: boolean,
): boolean {
  if (chA === chB) return true;
  if (allowTwoLiang && ((chA === '两' && chB === '二') || (chA === '二' && chB === '两'))) {
    return true;
  }
  if (varsA.length === 0 || varsB.length === 0) return false;
  for (const va of varsA) {
    if (varsB.includes(va)) return true;
  }
  return false;
}

/**
 * Căn chỉnh câu nghe được với câu mẫu bằng LCS rồi phân loại từng ký tự mẫu:
 * - khớp đúng chữ hoặc đồng âm chuẩn thanh điệu (vd: 他↔她, 做↔坐, 3↔三) → correct
 * - khác âm ở giữa hai mốc khớp → wrong (đánh dấu `toneOnly: true` & cộng 0.5 điểm nếu đúng âm chỉ lệch thanh)
 * - không còn ký tự nghe để ghép → missing
 * Ký tự nghe không ghép được với ký tự mẫu nào → extra.
 */
export function scorePronunciation(target: string, heard: string): PronunciationScore {
  const hadDigitTwo = /\b2\b|2(?=[个点块岁本张只杯件位天年])/.test(heard ?? '');
  const normTarget = toSimplifiedHanzi(convertArabicDigitsToChinese(target ?? ''));
  const normHeard = toSimplifiedHanzi(convertArabicDigitsToChinese(heard ?? ''));

  const a = extractHanzi(normTarget);
  const b = extractHanzi(normHeard);
  const n = a.length;
  const m = b.length;

  const varsA = a.map((_, idx) => getContextPinyinVariants(a, idx));
  const varsB = b.map((_, idx) => getContextPinyinVariants(b, idx));

  // Bảng LCS (khớp chữ Giản thể HOẶC đồng âm chuẩn thanh điệu)
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = isPhoneticExactMatch(a[i], varsA[i], b[j], varsB[j], hadDigitTwo)
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  // Truy vết các cặp khớp (chỉ số trong a ↔ chỉ số trong b).
  const matchA = new Map<number, number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (isPhoneticExactMatch(a[i], varsA[i], b[j], varsB[j], hadDigitTwo)) {
      matchA.set(i, j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const chars: ScoredChar[] = [];
  const extra: string[] = [];
  let correctCount = 0;
  let prevA = -1;
  let prevB = -1;
  const anchors: Array<[number, number]> = [...matchA.entries()].sort((x, y) => x[0] - y[0]);
  anchors.push([n, m]); // mốc cuối ảo để xử lý đoạn đuôi

  for (const [ai, bi] of anchors) {
    const segA = a.slice(prevA + 1, ai);
    const segB = b.slice(prevB + 1, bi);
    const pairs = Math.min(segA.length, segB.length);
    for (let k = 0; k < segA.length; k++) {
      if (k < pairs) {
        // YL-013: CẤM tuyệt đối suy luận lỗi thanh điệu (`toneOnly`) từ kết quả ASR!
        chars.push({ char: segA[k], status: 'wrong', heard: segB[k] });
      } else {
        chars.push({ char: segA[k], status: 'missing' });
      }
    }
    for (let k = pairs; k < segB.length; k++) extra.push(segB[k]);
    if (ai < n) {
      const heardCh = b[bi];
      chars.push({
        char: a[ai],
        status: 'correct',
        ...(heardCh && heardCh !== a[ai] ? { heard: heardCh } : {}),
      });
      correctCount += 1;
    }
    prevA = ai;
    prevB = bi;
  }

  // Tính tỉ lệ khớp nội bộ (có phạt chữ đọc thừa) chỉ để xếp hạng alternative & kết luận Đạt / Chưa rõ — KHÔNG hiển thị % (YL-013)
  const denom = Math.max(n, m);
  const scorePct = denom === 0 ? 0 : Math.round((correctCount / denom) * 100);
  const passed = n > 0 && scorePct >= 70;
  const verdict: SpeakingVerdict = passed ? 'passed' : 'unclear';
  const verdictLabelVi = passed ? 'Đạt' : 'Chưa rõ';
  const heardDisplay = (heard ?? '').trim();
  const wrongChars = chars.filter((c) => c.status !== 'correct');
  let reasonVi: string;
  if (passed) {
    reasonVi = heardDisplay
      ? `Máy nghe ra thành “${heardDisplay}”, khớp các chữ chính của câu mẫu.`
      : 'Máy nghe rõ và khớp câu mẫu.';
  } else if (!heardDisplay || m === 0) {
    reasonVi = 'Máy chưa nghe rõ tiếng. Hãy đọc to, chậm và gần micro hơn.';
  } else {
    const mismatchList = wrongChars
      .slice(0, 3)
      .map((c) => (c.heard ? `“${c.char}” (máy nghe ra “${c.heard}”)` : `“${c.char}” (chưa nghe rõ)`))
      .join(', ');
    reasonVi = mismatchList
      ? `Máy nghe ra thành “${heardDisplay}” — chưa khớp ở: ${mismatchList}.`
      : `Máy nghe ra thành “${heardDisplay}” — khác với câu mẫu, hãy nghe lại mẫu và đọc rõ từng chữ.`;
  }

  return { verdict, verdictLabelVi, reasonVi, scorePct, correctCount, targetChars: a, heardChars: b, chars, extra };
}

/** Chọn phương án ASR có điểm phát âm tiếng Trung cao nhất từ danh sách alternatives. */
export function pickBestChinesePronunciationScore(
  target: string,
  alternatives: string[],
): { transcript: string; score: PronunciationScore } {
  const candidates = alternatives.filter((s) => s.trim().length > 0);
  if (candidates.length === 0) {
    return { transcript: '', score: scorePronunciation(target, '') };
  }
  let bestTranscript = candidates[0];
  let bestScore = scorePronunciation(target, candidates[0]);
  for (let i = 1; i < candidates.length; i++) {
    const sc = scorePronunciation(target, candidates[i]);
    if (sc.scorePct > bestScore.scorePct || (sc.scorePct === bestScore.scorePct && sc.correctCount > bestScore.correctCount)) {
      bestTranscript = candidates[i];
      bestScore = sc;
    }
  }
  return { transcript: bestTranscript, score: bestScore };
}

/** Tách pinyin có dấu thành từng âm tiết (theo khoảng trắng/dấu '). */
export function splitPinyinSyllables(pinyinStr: string): string[] {
  return (pinyinStr ?? '')
    .split(/[\s'’]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Pinyin theo từng ký tự Hán của câu: chỉ suy ra được khi số âm tiết pinyin
 * bằng đúng số chữ Hán (trường hợp phổ biến); lệch thì trả mảng undefined
 * để giao diện chỉ hiện pinyin cả câu thay vì đoán bừa.
 */
export function charPinyins(hanzi: string, sentencePinyin: string): (string | undefined)[] {
  const chars = extractHanzi(hanzi);
  const syllables = splitPinyinSyllables(sentencePinyin);
  if (chars.length === 0) return [];
  if (syllables.length !== chars.length) return chars.map(() => undefined);
  return syllables;
}

/**
 * Ghép pinyin cho một câu bất kỳ bằng cách tham lam theo kho từ vựng
 * (khớp từ dài nhất trước). Trả undefined nếu có đoạn không tra được —
 * khi đó giao diện không hiện pinyin của câu nghe được.
 */
export function segmentPinyin(text: string, pinyinByHanzi: Map<string, string>): string | undefined {
  const chars = extractHanzi(text);
  if (chars.length === 0) return undefined;
  const keys = [...pinyinByHanzi.keys()].filter((k) => k.length > 0).sort((x, y) => y.length - x.length);
  const maxLen = keys.length ? keys[0].length : 0;
  if (maxLen === 0) return undefined;
  const joined = chars.join('');
  const out: string[] = [];
  let pos = 0;
  while (pos < joined.length) {
    let hit: string | undefined;
    for (let len = Math.min(maxLen, joined.length - pos); len >= 1; len--) {
      const cand = joined.slice(pos, pos + len);
      const py = pinyinByHanzi.get(cand);
      if (py) {
        hit = py;
        pos += len;
        break;
      }
    }
    if (!hit) return undefined;
    out.push(hit);
  }
  return out.join(' ');
}

// ---------------------------------------------------------------------------
// Web Speech API — lớp bọc mỏng, feature-detect, cho phép tiêm bản giả khi test.
// ---------------------------------------------------------------------------

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}
export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
export interface SpeechRecognitionErrorEventLike {
  error: string;
}
export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type RecognizeErrorKind =
  | 'not-supported'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'policy-blocked'
  | 'no-speech'
  | 'network'
  | 'audio-capture'
  | 'timeout'
  | 'aborted'
  | 'unknown';

export interface VoiceCloudPolicyCheck {
  allowed: boolean;
  reason?: string;
}

let globalVoiceCloudPolicyGuard: (() => VoiceCloudPolicyCheck) | null = null;

/** Đăng ký chốt kiểm chính sách quyền riêng tư giọng nói toàn cục (SPEC-YL-135). */
export function registerVoiceCloudPolicyGuard(fn: (() => VoiceCloudPolicyCheck) | null): void {
  globalVoiceCloudPolicyGuard = fn;
}

export class RecognizeError extends Error {
  kind: RecognizeErrorKind;
  constructor(kind: RecognizeErrorKind, message?: string) {
    super(message ?? kind);
    this.kind = kind;
  }
}

/** Lấy constructor SpeechRecognition nếu trình duyệt có (feature-detect thuần). */
export function getSpeechRecognitionCtor(
  win: { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown } | undefined =
    typeof window !== 'undefined' ? (window as never) : undefined,
): SpeechRecognitionCtor | null {
  if (!win) return null;
  const ctor =
    (win as { SpeechRecognition?: unknown }).SpeechRecognition ??
    (win as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionCtor) : null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const ERROR_KIND_MAP: Record<string, RecognizeErrorKind> = {
  'not-allowed': 'not-allowed',
  'service-not-allowed': 'service-not-allowed',
  'no-speech': 'no-speech',
  network: 'network',
  'audio-capture': 'audio-capture',
  aborted: 'aborted',
};

export interface RecognizeAlternativeConfidence {
  transcript: string;
  confidence: number;
}

export interface RecognizeOutcome {
  /** Câu được chọn (phương án khớp câu mẫu nhất nếu có target, không thì phương án đầu). */
  transcript: string;
  alternatives: string[];
  /** Độ tin cậy từng phương án do trình duyệt trả về (0..1; mặc định 0.65 nếu trình duyệt không cung cấp). */
  alternativeConfidences?: RecognizeAlternativeConfidence[];
}

function selectBestAlternative(alts: string[], target?: string, lang?: string): string {
  const unique = Array.from(new Set(alts.map((s) => s.trim()).filter(Boolean)));
  if (unique.length === 0) return '';
  if (!target) return unique[0];

  let best = unique[0];
  let bestScore = -1;
  const isZh = !lang || lang.toLowerCase().startsWith('zh');
  const isEn = Boolean(lang?.toLowerCase().startsWith('en'));
  const normGeneric = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/[。、！？「」『』・.,!?\u3000\s]/g, '');

  for (const alt of unique) {
    let s = 0;
    if (isZh && extractHanzi(target).length > 0) {
      s = scorePronunciation(target, alt).scorePct;
    } else if (isEn) {
      const tToks = target.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
      const aSet = new Set(alt.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean));
      s = tToks.length > 0 ? Math.round((tToks.filter((w) => aSet.has(w)).length / tToks.length) * 100) : 0;
    } else {
      const aStr = normGeneric(target);
      const bStr = normGeneric(alt);
      const bSet = new Set(Array.from(bStr));
      const arrA = Array.from(aStr);
      s = arrA.length ? Math.round((arrA.filter((c) => bSet.has(c)).length / arrA.length) * 100) : 0;
    }
    if (s > bestScore) {
      bestScore = s;
      best = alt;
    }
  }
  return best;
}

/**
 * Nghe một lượt nói và trả câu nhận dạng:
 * - `interimResults = true` + `onInterim` giúp người học thấy chữ đang được thu trực tiếp.
 * - `stopSignal`: dừng nhẹ bằng `rec.stop()` rồi chấm luôn phần đã nói (KHÔNG hủy mất lời nói!).
 * - `signal`: hủy cứng bằng `rec.abort()` khi rời màn hình / chuyển câu.
 */
export function recognizeOnce(opts: {
  target?: string;
  lang?: string;
  timeoutMs?: number;
  stopTimeoutMs?: number;
  ctor?: SpeechRecognitionCtor | null;
  signal?: AbortSignal;
  stopSignal?: AbortSignal;
  onInterim?: (text: string) => void;
  voiceCloudPolicy?: VoiceCloudPolicyCheck;
}): Promise<RecognizeOutcome> {
  // SPEC-YL-135: Phòng thủ chiều sâu — chặn tuyệt đối trước khi khởi tạo new SpeechRecognition() nếu chính sách không cho phép!
  const policyRes = opts.voiceCloudPolicy ?? globalVoiceCloudPolicyGuard?.();
  if (policyRes && policyRes.allowed === false) {
    return Promise.reject(
      new RecognizeError(
        'policy-blocked',
        policyRes.reason ??
          'Tính năng gửi giọng nói tới Apple/Google đang tắt để bảo vệ quyền riêng tư của trẻ em.',
      ),
    );
  }
  const ctor = opts.ctor !== undefined ? opts.ctor : getSpeechRecognitionCtor();
  if (!ctor) return Promise.reject(new RecognizeError('not-supported'));
  if (opts.signal?.aborted) return Promise.reject(new RecognizeError('aborted'));
  const timeoutMs = opts.timeoutMs ?? 12000;
  const stopTimeoutMs = opts.stopTimeoutMs ?? 2500;

  return new Promise<RecognizeOutcome>((resolve, reject) => {
    let settled = false;
    let stopRequested = false;
    let rec: SpeechRecognitionLike;
    try {
      rec = new ctor();
    } catch {
      reject(new RecognizeError('not-supported'));
      return;
    }
    rec.lang = opts.lang ?? 'zh-CN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 5;

    let latestAlts: string[] = [];
    const latestConfidenceMap = new Map<string, number>();
    let stopFallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const releaseIosSession = acquireIosRecordAudioSession();

    const cleanupListeners = () => {
      clearTimeout(timer);
      if (stopFallbackTimer) {
        clearTimeout(stopFallbackTimer);
        stopFallbackTimer = null;
      }
      opts.signal?.removeEventListener('abort', onAbort);
      opts.stopSignal?.removeEventListener('abort', onGracefulStop);
      releaseIosSession();
    };

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanupListeners();
      fn();
    };

    const resolveWithAlts = (alts: string[], shouldStopRec = false) => {
      const unique = Array.from(new Set(alts.map((s) => s.trim()).filter(Boolean)));
      if (unique.length === 0) {
        finish(() => {
          if (shouldStopRec) {
            try {
              rec.stop();
            } catch {
              /* bỏ qua */
            }
          }
          reject(new RecognizeError('no-speech'));
        });
        return;
      }
      const best = selectBestAlternative(unique, opts.target, opts.lang);
      finish(() => {
        if (shouldStopRec) {
          try {
            rec.stop();
          } catch {
            /* bỏ qua */
          }
        }
        resolve({
          transcript: best,
          alternatives: unique,
          alternativeConfidences: unique.map((t) => ({
            transcript: t,
            confidence: latestConfidenceMap.get(t) ?? 0.65,
          })),
        });
      });
    };

    const onAbort = () => {
      if (settled) return;
      finish(() => {
        try {
          rec.abort();
        } catch {
          /* bỏ qua */
        }
        reject(new RecognizeError('aborted', 'aborted-by-caller'));
      });
    };

    const onGracefulStop = () => {
      if (settled) return;
      stopRequested = true;
      try {
        rec.stop();
      } catch {
        // Nếu stop() lỗi, chấm ngay bằng interim đã thu
        if (latestAlts.length > 0) {
          resolveWithAlts(latestAlts);
        } else {
          finish(() => reject(new RecognizeError('timeout', 'stopped-empty')));
        }
        return;
      }
      // Lỗi 156 (iOS Safari): Chờ trình duyệt xả final result tối đa stopTimeoutMs (mặc định 2.5s);
      // nếu Safari không trả final/onend thì chấm bằng interim đã thu hoặc báo lỗi timeout rõ ràng (không kẹt mãi!).
      if (stopFallbackTimer) clearTimeout(stopFallbackTimer);
      stopFallbackTimer = setTimeout(() => {
        if (settled) return;
        try {
          rec.abort();
        } catch {
          /* bỏ qua */
        }
        if (latestAlts.length > 0) {
          resolveWithAlts(latestAlts);
        } else {
          finish(() => reject(new RecognizeError('timeout', 'stop-timeout')));
        }
      }, stopTimeoutMs);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      try {
        rec.abort();
      } catch {
        /* bỏ qua */
      }
      if (latestAlts.length > 0) {
        resolveWithAlts(latestAlts);
      } else {
        finish(() => reject(new RecognizeError('timeout', 'listen-timeout')));
      }
    }, timeoutMs);

    if (opts.signal) {
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    if (opts.stopSignal) {
      opts.stopSignal.addEventListener('abort', onGracefulStop, { once: true });
    }

    rec.onresult = (ev) => {
      const joiner = opts.lang?.toLowerCase().startsWith('en') ? ' ' : '';
      const finalSegments: string[][] = [];
      const allSegments: string[][] = [];
      let hasFinal = false;

      for (let r = 0; r < ev.results.length; r++) {
        const res = ev.results[r];
        const segAlts: string[] = [];
        for (let k = 0; k < res.length; k++) {
          const t = (res[k]?.transcript ?? '').trim();
          if (t) {
            segAlts.push(t);
            const rawConf = res[k]?.confidence;
            if (typeof rawConf === 'number' && Number.isFinite(rawConf) && rawConf > 0) {
              latestConfidenceMap.set(t, Math.max(latestConfidenceMap.get(t) ?? 0, Math.min(1, rawConf)));
            }
          }
        }
        if (segAlts.length > 0) {
          allSegments.push(segAlts);
          if (res.isFinal) {
            hasFinal = true;
            finalSegments.push(segAlts);
          }
        }
      }

      const combineSegments = (segs: string[][]): string[] => {
        if (segs.length === 0) return [];
        if (segs.length === 1) return segs[0];
        // Ghép phương án tốt nhất của các đoạn trước + toàn bộ alternatives của đoạn cuối
        const prefix = segs
          .slice(0, -1)
          .map((s) => s[0])
          .join(joiner);
        const last = segs[segs.length - 1];
        return last.map((tail) => (prefix ? `${prefix}${joiner}${tail}` : tail));
      };

      const combinedAll = combineSegments(allSegments);
      if (combinedAll.length > 0) {
        latestAlts = combinedAll;
        if (!hasFinal) {
          opts.onInterim?.(combinedAll[0]);
        }
      }

      if (hasFinal) {
        const finalAlts = combineSegments(finalSegments);
        resolveWithAlts(finalAlts.length > 0 ? finalAlts : combinedAll, true);
      }
    };

    rec.onerror = (ev) => {
      // Lỗi 156: Trên iOS Safari, bấm "Dừng & chấm" (rec.stop()) hay phát onerror('aborted') ngay cả khi đã có interim!
      if ((ev.error === 'no-speech' || (stopRequested && ev.error === 'aborted')) && latestAlts.length > 0) {
        resolveWithAlts(latestAlts);
        return;
      }
      if (stopRequested && ev.error === 'aborted') {
        finish(() => reject(new RecognizeError('timeout', 'ios-stop-aborted-empty')));
        return;
      }
      finish(() => reject(new RecognizeError(ERROR_KIND_MAP[ev.error] ?? 'unknown', ev.error)));
    };

    rec.onend = () => {
      if (latestAlts.length > 0) {
        resolveWithAlts(latestAlts);
        return;
      }
      finish(() => reject(new RecognizeError('no-speech', 'ended-without-result')));
    };

    try {
      rec.start();
    } catch {
      finish(() => reject(new RecognizeError('unknown', 'start-failed')));
    }
  });
}

export interface LiveSpeechCaptureResult {
  transcript: string;
  alternatives: Array<{ text: string; confidence: number }>;
  errorKind?: RecognizeErrorKind;
}

export interface LiveSpeechCaptureHandle {
  stopAndFlush: (timeoutMs?: number) => Promise<LiveSpeechCaptureResult>;
  abort: () => void;
}

/**
 * Phát hiện thiết bị cảm ứng Apple (iPhone / iPad / iPod, bao gồm iPadOS 13+ gửi UA `Macintosh` kèm `maxTouchPoints > 1`).
 * Trên WebKit iOS/iPadOS: `webkitSpeechRecognition` và `getUserMedia` xung đột `AVAudioSession`,
 * `continuous = true` không ổn định, và `rec.start()` bắt buộc gọi đồng bộ trong sự kiện `click` (không dùng `pointerdown`).
 */
export function isAppleTouchDevice(userAgent?: string, maxTouchPoints?: number): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  const mtp =
    maxTouchPoints !== undefined
      ? maxTouchPoints
      : userAgent !== undefined
        ? 0
        : typeof navigator !== 'undefined'
          ? navigator.maxTouchPoints ?? 0
          : 0;
  return /Macintosh/i.test(ua) && mtp > 1;
}

/**
 * Phiên nhận dạng giọng nói TRỰC TIẾP chạy song song khi người dùng đang giữ/nói vào micro (`Push-to-Talk`),
 * hoặc chạy đơn luồng (`continuous = false`) trên iPadOS/iOS để tránh xung đột `AVAudioSession`:
 * - Ghi nhận liên tục cả kết quả tạm (`interimResults`) và kết quả chốt (`isFinal`), trả `onInterim` theo thời gian thực.
 * - Khi người dùng thả tay (`stopAndFlush`), gọi `rec.stop()` và chờ tối đa `timeoutMs` (mặc định 1100ms) để xả kết quả cuối.
 * - Khi trình duyệt tự kết thúc trước lúc gọi `stopAndFlush` (điển hình trên iPad/iPhone với `continuous = false`),
 *   gọi `onAutoEnd(result)` để UI chấm điểm hoặc báo lỗi tức thì thay vì đứng chờ vô hạn.
 */
export function startLiveSpeechCapture(opts: {
  lang: string;
  onInterim?: (text: string) => void;
  onAutoEnd?: (result: LiveSpeechCaptureResult) => void;
  continuous?: boolean;
  /** Thời hạn tối đa của 1 phiên nghe đơn luồng (ms); mặc định 14000ms trên iPadOS/iOS để chống treo vô hạn. */
  maxDurationMs?: number;
}): LiveSpeechCaptureHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = opts.lang;
  const appleTouch = isAppleTouchDevice();
  rec.continuous = opts.continuous ?? !appleTouch;
  rec.interimResults = true;
  rec.maxAlternatives = 5;

  let ended = false;
  let aborted = false;
  let manualStopRequested = false;
  let startReturned = false;
  let autoEndNotified = false;
  let errorKind: RecognizeErrorKind | undefined;
  let bestFinal: Array<{ text: string; confidence: number }> = [];
  let latestInterim: Array<{ text: string; confidence: number }> = [];
  const endWaiters: Array<() => void> = [];
  let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;
  const releaseIosSession = acquireIosRecordAudioSession();

  const clearMaxTimer = () => {
    if (maxDurationTimer) {
      clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
  };

  const resolveEndWaiters = () => {
    ended = true;
    clearMaxTimer();
    releaseIosSession();
    while (endWaiters.length > 0) {
      endWaiters.shift()?.();
    }
  };

  const notifyAutoEndOnce = () => {
    if (autoEndNotified || aborted || manualStopRequested || !opts.onAutoEnd) return;
    autoEndNotified = true;
    const result = buildResult();
    if (!startReturned) {
      queueMicrotask(() => {
        if (!aborted && !manualStopRequested) {
          opts.onAutoEnd?.(result);
        }
      });
      return;
    }
    opts.onAutoEnd(result);
  };

  const buildResult = (): LiveSpeechCaptureResult => {
    const alts = bestFinal.length > 0 ? bestFinal : latestInterim;
    return {
      transcript: alts[0]?.text ?? '',
      alternatives: alts,
      errorKind,
    };
  };

  const joiner = opts.lang.toLowerCase().startsWith('en') ? ' ' : '';

  rec.onresult = (ev) => {
    if (aborted) return;
    const finalChunks: string[] = [];
    const finalConfs: number[] = [];
    const allChunks: string[] = [];
    const allConfs: number[] = [];
    const altMap = new Map<string, number>();

    for (let i = 0; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (!r || !r[0]) continue;
      const t0 = String(r[0].transcript ?? '').trim();
      const c0 = typeof r[0].confidence === 'number' && r[0].confidence > 0 ? r[0].confidence : r.isFinal ? 0.8 : 0.72;
      if (t0) {
        allChunks.push(t0);
        allConfs.push(c0);
      }
      if (r.isFinal) {
        if (t0) {
          finalChunks.push(t0);
          finalConfs.push(c0);
        }
        // Chỉ đưa phương án rời vào altMap khi chỉ có 1 đoạn, tránh mảnh rời đè mất câu ghép đầy đủ
        if (ev.results.length === 1) {
          for (let k = 0; k < r.length; k++) {
            const item = r[k];
            const txt = String(item?.transcript ?? '').trim();
            if (!txt) continue;
            const conf = typeof item.confidence === 'number' && item.confidence > 0 ? item.confidence : 0.72;
            const prev = altMap.get(txt) ?? 0;
            if (conf > prev) altMap.set(txt, conf);
          }
        }
      } else if (ev.results.length === 1) {
        for (let k = 0; k < r.length; k++) {
          const item = r[k];
          const txt = String(item?.transcript ?? '').trim();
          if (!txt) continue;
          const conf = typeof item.confidence === 'number' && item.confidence > 0 ? item.confidence : 0.65;
          const prev = altMap.get(txt) ?? 0;
          if (conf > prev) altMap.set(txt, conf);
        }
      }
    }

    const liveJoined = allChunks.join(joiner).trim();
    const joinedFinal = finalChunks.join(joiner).trim();
    const avgAllConf = allConfs.length > 0 ? allConfs.reduce((a, b) => a + b, 0) / allConfs.length : 0.74;
    const avgFinalConf = finalConfs.length > 0 ? finalConfs.reduce((a, b) => a + b, 0) / finalConfs.length : 0.8;

    if (allChunks.length > 0) {
      const ordered: Array<{ text: string; confidence: number }> = [];
      const seen = new Set<string>();
      // Ưu tiên chuỗi đầy đủ (gồm cả phần cuối đang interim khi thả tay Push-to-Talk) để không bao giờ cắt cụt nửa sau câu
      if (liveJoined && liveJoined !== joinedFinal) {
        seen.add(liveJoined);
        ordered.push({ text: liveJoined, confidence: Math.max(0.82, avgAllConf) });
      }
      if (joinedFinal && !seen.has(joinedFinal)) {
        seen.add(joinedFinal);
        ordered.push({ text: joinedFinal, confidence: Math.max(0.8, avgFinalConf) });
      }
      const extraAlts = Array.from(altMap.entries())
        .filter(([txt]) => !seen.has(txt))
        .map(([text, confidence]) => ({ text, confidence }))
        .sort((a, b) => b.confidence - a.confidence);
      for (const item of extraAlts) {
        seen.add(item.text);
        ordered.push(item);
      }
      if (finalChunks.length > 0) {
        bestFinal = ordered;
      } else {
        latestInterim = ordered;
      }
    }

    if (liveJoined) {
      opts.onInterim?.(liveJoined);
    }
  };

  rec.onerror = (ev) => {
    const code = String(ev?.error ?? 'unknown');
    if (code === 'aborted') {
      // Nếu WebKit iPadOS tự ngắt phiên bất ngờ khi người dùng chưa bấm dừng và chưa nghe được chữ nào -> gắn audio-capture để rơi mềm
      if (!aborted && !manualStopRequested && !errorKind && bestFinal.length === 0 && latestInterim.length === 0) {
        errorKind = 'audio-capture';
      }
      return;
    }
    if (code === 'no-speech') {
      if (!errorKind && bestFinal.length === 0 && latestInterim.length === 0) {
        errorKind = 'no-speech';
      }
      return;
    }
    errorKind = ERROR_KIND_MAP[code] ?? 'unknown';
  };

  rec.onend = () => {
    resolveEndWaiters();
    notifyAutoEndOnce();
  };

  try {
    rec.start();
  } catch {
    clearMaxTimer();
    releaseIosSession();
    return null;
  }

  const effectiveMaxMs = opts.maxDurationMs ?? (!rec.continuous && appleTouch ? 14000 : 0);
  if (effectiveMaxMs > 0 && !ended) {
    maxDurationTimer = setTimeout(() => {
      if (ended || aborted || manualStopRequested) return;
      if (!errorKind && bestFinal.length === 0 && latestInterim.length === 0) {
        errorKind = 'timeout';
      }
      try {
        rec.abort();
      } catch {
        // ignore
      }
      resolveEndWaiters();
      notifyAutoEndOnce();
    }, Math.max(1500, effectiveMaxMs));
  }

  startReturned = true;

  return {
    stopAndFlush(timeoutMs = 1100): Promise<LiveSpeechCaptureResult> {
      manualStopRequested = true;
      if (ended || aborted) {
        return Promise.resolve(buildResult());
      }
      return new Promise<LiveSpeechCaptureResult>((resolve) => {
        const timer = setTimeout(() => {
          try {
            rec.abort();
          } catch {
            // ignore
          }
          resolveEndWaiters();
          resolve(buildResult());
        }, Math.max(250, timeoutMs));

        endWaiters.push(() => {
          clearTimeout(timer);
          resolve(buildResult());
        });

        try {
          rec.stop();
        } catch {
          clearTimeout(timer);
          resolveEndWaiters();
          resolve(buildResult());
        }
      });
    },
    abort() {
      aborted = true;
      try {
        rec.abort();
      } catch {
        // ignore
      }
      resolveEndWaiters();
    },
  };
}

/** Thông điệp thân thiện theo loại lỗi nhận dạng (YL-012: chỉ đích danh Siri & Dictation trên iPhone/iPad + đường rơi mềm tự đọc). */
export function recognizeErrorMessage(kind: RecognizeErrorKind, userAgent?: string): string {
  const isIos = isAppleTouchDevice(userAgent);
  switch (kind) {
    case 'policy-blocked':
      return 'Tính năng gửi giọng nói tới Apple/Google đang tắt để bảo vệ quyền riêng tư của trẻ em.';
    case 'service-not-allowed':
      return isIos
        ? 'Chấm nói trên iPhone/iPad cần bật Siri & Đọc chính tả (Siri & Dictation): vào Cài đặt → Cài đặt chung → Bàn phím → Bật Đọc chính tả. Nếu đang gọi Google Meet/Zoom, hãy tắt mic cuộc gọi rồi thử lại.'
        : 'Dịch vụ nhận dạng giọng nói của trình duyệt đang tắt (trên iOS cần bật Siri & Dictation). Bạn vẫn có thể nghe mẫu và tự đọc tiếp bình thường.';
    case 'not-allowed':
      return isIos
        ? 'Chưa được cấp quyền Micro hoặc Siri & Đọc chính tả (Siri & Dictation) đang tắt trong Cài đặt iPhone/iPad (hoặc ứng dụng gọi video như Google Meet/Zoom đang giữ micro). Bạn vẫn có thể nghe mẫu, tự đọc theo rồi bấm Tiếp tục.'
        : 'Chưa được cấp quyền micro nên chưa chấm tự động được. Bạn vẫn có thể nghe mẫu, tự đọc theo rồi bấm Tiếp tục.';
    case 'no-speech':
      return isIos
        ? 'Chưa nghe rõ trên iPhone/iPad — hãy đọc to rõ ngay sau khi chạm nút (nếu đang gọi Google Meet/Zoom/chia sẻ màn hình, hãy tắt mic cuộc gọi hoặc dùng nút "Thu âm tự nghe").'
        : 'Chưa nghe rõ câu nói — thử nói lại chậm và rõ hơn, hoặc nghe mẫu rồi tự đọc tiếp nhé.';
    case 'network':
      return 'Mất mạng nên máy chưa nhận dạng được câu nói — bạn vẫn có thể nghe mẫu và tự đọc tiếp.';
    case 'audio-capture':
      return isIos
        ? 'Micro iPhone/iPad đang bận (thường do Google Meet/Zoom/cuộc gọi hoặc chia sẻ màn hình đang giữ micro). Hãy tắt mic cuộc gọi rồi thử lại, hoặc bấm "Thu âm tự nghe".'
        : 'Không mở được micro lúc này — bạn vẫn có thể nghe mẫu, tự đọc theo rồi bấm Tiếp tục nhé.';
    case 'timeout':
      return isIos
        ? 'Hết thời gian chờ chấm nói trên iPhone/Safari (trình duyệt không trả kết quả nhận dạng). Hãy kiểm tra Cài đặt → Cài đặt chung → Bàn phím → Bật Đọc chính tả, dùng "Thu âm tự nghe", hoặc bấm "Mình đã tự đọc theo mẫu → Tiếp tục" (không bị phạt).'
        : 'Hết thời gian chờ chấm điểm giọng nói — trình duyệt không trả về kết quả nhận dạng. Bạn có thể thử nói lại, dùng "Thu âm tự nghe", hoặc bấm "Mình đã tự đọc theo mẫu → Tiếp tục" (không bị phạt).';
    case 'not-supported':
      return isIos
        ? 'Trình duyệt trên máy chưa mở chấm nói tự động (kiểm tra Siri & Đọc chính tả — Siri & Dictation trong Cài đặt iOS). Bạn có thể nghe mẫu và tự xác nhận đã đọc.'
        : 'Máy này chưa hỗ trợ chấm tự động — bạn có thể nghe mẫu, tự đọc theo và bấm Tiếp tục.';
    default:
      return 'Chưa nhận dạng được câu nói lần này — bạn vẫn có thể nghe mẫu, tự đọc theo rồi bấm Tiếp tục.';
  }
}
