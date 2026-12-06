/**
 * Chấm điểm phát âm cho Luyện nói (shadowing có chấm):
 * - Nhận dạng giọng nói bằng Web Speech API (SpeechRecognition / webkitSpeechRecognition, zh-CN).
 * - So khớp TỪNG KÝ TỰ chữ Hán giữa câu máy nghe được và câu mẫu bằng căn chỉnh LCS:
 *   chữ khớp = đúng, chữ bị thay = sai, chữ thiếu trong câu nghe = thiếu, chữ dư = thừa.
 * - Mọi trình duyệt không có recognition (đặc biệt Safari iPhone) phải rơi về
 *   chế độ nghe-lại-so-sánh: kiểm tra bằng feature-detect, không đoán user-agent.
 */

export type ScoredCharStatus = 'correct' | 'wrong' | 'missing';

export interface ScoredChar {
  /** Ký tự chữ Hán trong câu mẫu. */
  char: string;
  status: ScoredCharStatus;
  /** Ký tự máy nghe được ở vị trí tương ứng (khi bị thay thế). */
  heard?: string;
}

export interface PronunciationScore {
  /** Điểm 0–100: tỉ lệ ký tự đúng trên tổng ký tự câu mẫu. */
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

/** Chỉ giữ các ký tự chữ Hán (bỏ dấu câu, khoảng trắng, latin, số). */
export function extractHanzi(text: string): string[] {
  return [...(text ?? '')].filter((ch) => HANZI_RE.test(ch));
}

/**
 * Căn chỉnh câu nghe được với câu mẫu bằng LCS rồi phân loại từng ký tự mẫu:
 * - nằm trong dãy khớp LCS → correct
 * - nằm giữa hai mốc khớp, ghép cặp với ký tự nghe còn dư → wrong (ghi ký tự nghe)
 * - không còn ký tự nghe để ghép → missing
 * Ký tự nghe không ghép được với ký tự mẫu nào → extra.
 */
export function scorePronunciation(target: string, heard: string): PronunciationScore {
  const a = extractHanzi(target);
  const b = extractHanzi(heard);
  const n = a.length;
  const m = b.length;

  // Bảng LCS.
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  // Truy vết các cặp khớp (chỉ số trong a ↔ chỉ số trong b).
  const matchA = new Map<number, number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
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
        chars.push({ char: segA[k], status: 'wrong', heard: segB[k] });
      } else {
        chars.push({ char: segA[k], status: 'missing' });
      }
    }
    for (let k = pairs; k < segB.length; k++) extra.push(segB[k]);
    if (ai < n) {
      chars.push({ char: a[ai], status: 'correct' });
      correctCount += 1;
    }
    prevA = ai;
    prevB = bi;
  }

  // Tính điểm có phạt chữ đọc thừa để tránh đọc bừa một tràng dài vẫn đạt 100%
  const denom = Math.max(n, m);
  const scorePct = denom === 0 ? 0 : Math.round((correctCount / denom) * 100);
  return { scorePct, correctCount, targetChars: a, heardChars: b, chars, extra };
}

/** Tách pinyin có dấu thành từng âm tiết (theo khoảng trắng/dấu '). */
export function splitPinyinSyllables(pinyin: string): string[] {
  return (pinyin ?? '')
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
  | 'no-speech'
  | 'network'
  | 'audio-capture'
  | 'aborted'
  | 'unknown';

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
    typeof window !== 'undefined' ? (window as never) : undefined
): SpeechRecognitionCtor | null {
  if (!win) return null;
  const ctor = (win as { SpeechRecognition?: unknown }).SpeechRecognition ??
    (win as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionCtor) : null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const ERROR_KIND_MAP: Record<string, RecognizeErrorKind> = {
  'not-allowed': 'not-allowed',
  'service-not-allowed': 'not-allowed',
  'no-speech': 'no-speech',
  network: 'network',
  'audio-capture': 'audio-capture',
  aborted: 'aborted',
};

export interface RecognizeOutcome {
  /** Câu được chọn (phương án khớp câu mẫu nhất nếu có target, không thì phương án đầu). */
  transcript: string;
  alternatives: string[];
}

/**
 * Nghe một lượt nói và trả câu nhận dạng. Có `target` thì chọn trong các
 * phương án thay thế của recognition phương án chấm được điểm cao nhất.
 * Ném RecognizeError với kind rõ ràng để giao diện rơi về chế độ so sánh tay.
 */
export function recognizeOnce(opts: {
  target?: string;
  lang?: string;
  timeoutMs?: number;
  ctor?: SpeechRecognitionCtor | null;
  signal?: AbortSignal;
}): Promise<RecognizeOutcome> {
  const ctor = opts.ctor !== undefined ? opts.ctor : getSpeechRecognitionCtor();
  if (!ctor) return Promise.reject(new RecognizeError('not-supported'));
  if (opts.signal?.aborted) return Promise.reject(new RecognizeError('aborted'));
  const timeoutMs = opts.timeoutMs ?? 20000;

  return new Promise<RecognizeOutcome>((resolve, reject) => {
    let settled = false;
    let rec: SpeechRecognitionLike;
    try {
      rec = new ctor();
    } catch {
      reject(new RecognizeError('not-supported'));
      return;
    }
    rec.lang = opts.lang ?? 'zh-CN';
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 3;

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        rec.abort();
      } catch {
        /* bỏ qua */
      }
      reject(new RecognizeError('aborted', 'aborted-by-caller'));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      opts.signal?.removeEventListener('abort', onAbort);
      try {
        rec.abort();
      } catch {
        /* bỏ qua */
      }
      reject(new RecognizeError('no-speech', 'timeout'));
    }, timeoutMs);

    if (opts.signal) {
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      fn();
    };

    rec.onresult = (ev) => {
      const alts: string[] = [];
      for (let r = 0; r < ev.results.length; r++) {
        const res = ev.results[r];
        for (let k = 0; k < res.length; k++) {
          const t = (res[k]?.transcript ?? '').trim();
          if (t) alts.push(t);
        }
      }
      finish(() => {
        if (alts.length === 0) {
          reject(new RecognizeError('no-speech'));
          return;
        }
        let best = alts[0];
        if (opts.target) {
          let bestScore = -1;
          const isZh = !opts.lang || opts.lang.toLowerCase().startsWith('zh');
          const normGeneric = (s: string) =>
            s
              .toLowerCase()
              .replace(/[。、！？「」『』・.,!?\u3000\s]/g, '');
          for (const alt of alts) {
            let s = 0;
            if (isZh && extractHanzi(opts.target).length > 0) {
              s = scorePronunciation(opts.target, alt).scorePct;
            } else {
              const tToks = opts.target.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
              if (opts.lang?.toLowerCase().startsWith('en') && tToks.length > 0) {
                const aSet = new Set(alt.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean));
                s = Math.round((tToks.filter((w) => aSet.has(w)).length / tToks.length) * 100);
              } else {
                const aStr = normGeneric(opts.target);
                const bStr = normGeneric(alt);
                const bSet = new Set(Array.from(bStr));
                const arrA = Array.from(aStr);
                s = arrA.length ? Math.round((arrA.filter((c) => bSet.has(c)).length / arrA.length) * 100) : 0;
              }
            }
            if (s > bestScore) {
              bestScore = s;
              best = alt;
            }
          }
        }
        resolve({ transcript: best, alternatives: alts });
      });
    };
    rec.onerror = (ev) => {
      finish(() => reject(new RecognizeError(ERROR_KIND_MAP[ev.error] ?? 'unknown', ev.error)));
    };
    rec.onend = () => {
      finish(() => reject(new RecognizeError('no-speech', 'ended-without-result')));
    };
    try {
      rec.start();
    } catch {
      finish(() => reject(new RecognizeError('unknown', 'start-failed')));
    }
  });
}

/** Thông điệp thân thiện theo loại lỗi nhận dạng (để hiện kèm đường rơi về so sánh tay). */
export function recognizeErrorMessage(kind: RecognizeErrorKind): string {
  switch (kind) {
    case 'not-allowed':
      return 'Chưa được cấp quyền micro nên chưa chấm tự động được.';
    case 'no-speech':
      return 'Chưa nghe rõ bạn nói — thử nói lại chậm và rõ hơn nhé.';
    case 'network':
      return 'Mất mạng nên máy chưa nhận dạng được câu nói.';
    case 'audio-capture':
      return 'Không mở được micro để nghe bạn nói.';
    case 'not-supported':
      return 'Máy này chưa hỗ trợ chấm tự động.';
    default:
      return 'Chưa nhận dạng được câu nói lần này.';
  }
}
