// Separate browser speech-to-text feedback and local-only recording/replay.
// Recording owns getUserMedia exclusively; recognition owns the browser speech service.
// Neither mode grades pronunciation, awards XP, or overrides lesson gates.
// WebKit MediaRecorder: https://webkit.org/blog/11353/
// SpeechRecognition may use a remote service: https://developer.mozilla.org/docs/Web/API/SpeechRecognition

export type MicStatus =
  | 'idle'
  | 'listening'
  | 'matched'
  | 'near-match'
  | 'uncertain'
  | 'denied'
  | 'unsupported'
  | 'recorded';

/** V3 Section 25 explicit 7-state speaking outcome classification */
export type MicOutcomeCode =
  | 'CORRECT'
  | 'INCORRECT'
  | 'UNCERTAIN'
  | 'DEVICE_FAILURE'
  | 'PERMISSION_DENIED'
  | 'NETWORK_FAILURE'
  | 'UNSUPPORTED_LANGUAGE';

export interface MicResult {
  status: MicStatus;
  outcomeCode?: MicOutcomeCode;
  penaltyApplied?: false;
  canContinueWithoutMic?: true;
  transcript: string;
  similarity: number; // 0..1
  feedbackVi: string;
  playbackUrl?: string | null;
  mode?: 'recognition' | 'recording';
  pronunciationAssessment?: 'not-available';
  captureActive?: boolean;
  meterAvailable?: boolean;
}

export function classifySpeechRecognitionError(errorCode: string, langNameVi = 'ngôn ngữ này'): MicResult {
  if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
    return {
      status: 'denied',
      outcomeCode: 'PERMISSION_DENIED',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Quyền Micro hoặc Đọc chính tả đang tắt (không trừ điểm). Bật quyền Micro cho trình duyệt trong Cài đặt thiết bị, hoặc nghe mẫu tự đọc tiếp.',
    };
  }
  if (errorCode === 'audio-capture') {
    return {
      status: 'denied',
      outcomeCode: 'DEVICE_FAILURE',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Không tìm thấy thiết bị Micro hoặc Micro đang bận ứng dụng khác (không trừ điểm). Kiểm tra tai nghe/micro rồi thử lại hoặc nhập liệu thay thế.',
    };
  }
  if (errorCode === 'network') {
    return {
      status: 'uncertain',
      outcomeCode: 'NETWORK_FAILURE',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Mất kết nối mạng tới dịch vụ nhận diện giọng nói (không trừ điểm). Bạn vẫn có thể nghe mẫu offline và tự đọc theo.',
    };
  }
  if (errorCode === 'language-not-supported') {
    return {
      status: 'unsupported',
      outcomeCode: 'UNSUPPORTED_LANGUAGE',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: '',
      similarity: 0,
      feedbackVi: `Trình duyệt hiện tại chưa cài gói nhận diện giọng nói cho ${langNameVi} (không trừ điểm). Hãy nghe mẫu tự đọc hoặc dùng chế độ gõ phím.`,
    };
  }
  return {
    status: 'uncertain',
    outcomeCode: 'UNCERTAIN',
    penaltyApplied: false,
    canContinueWithoutMic: true,
    transcript: '',
    similarity: 0,
    feedbackVi:
      'Micro chưa nhận đủ âm thanh (không trừ điểm). Hãy nói gần micro hơn, chờ 0.5 giây rồi bấm Đọc thử lại.',
  };
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionAlternativeLike> {
  isFinal?: boolean;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechMicSupported(): boolean {
  return getSpeechCtor() !== null;
}

const DIGIT_TO_CJK: Record<string, string> = {
  '0': '零',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
  '10': '十',
};

function stripPunct(s: string): string {
  return s
    .normalize('NFC')
    .replace(/‿/g, '')
    .replace(/[\s，。！？、,.!?；;：:"'“”‘’()（）\-’]/g, '')
    .toLowerCase();
}

function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function expandDigitVariants(rawList: string[], targetText: string): string[] {
  const out = [...rawList];
  const hasCjk = /[\u4e00-\u9fff]/.test(targetText);
  if (!hasCjk) return out;
  for (const r of rawList) {
    const t = stripPunct(r);
    if (DIGIT_TO_CJK[t]) out.push(DIGIT_TO_CJK[t]);
    else if (/^\d+$/.test(t)) {
      const mapped = t
        .split('')
        .map((ch) => DIGIT_TO_CJK[ch] ?? ch)
        .join('');
      if (mapped !== t) out.push(mapped);
    }
  }
  return out;
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export function computeNormalizedSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  return Math.max(0, 1 - levenshteinDistance(a, b) / maxLen);
}

/**
 * Evaluates ASR transcripts against target text with strict anti-false-positive guards:
 * - Requires length ratio >= 0.55 for multi-character targets (prevents 1-letter substring cheating)
 * - Distinguishes exact match (diacritics/tones intact) from near-match (base letters right, tone/accent off)
 * - Handles Safari ASR numeric output ("1" for "一")
 * - Always returns constructive Vietnamese coaching and NEVER deducts score/XP.
 */
export function evaluateSpokenMatch(
  targetText: string,
  targetPhonetic: string,
  transcripts: string[],
  homophoneCheck?: (spoken: string) => boolean,
): MicResult {
  const cleanTarget = stripPunct(targetText);
  const cleanTargetAscii = stripDiacritics(cleanTarget);
  const cleanPhonetic = stripDiacritics(targetPhonetic)
    .replace(/[/\s·ˈˌː]/g, '')
    .toLowerCase();

  const expanded = expandDigitVariants(transcripts, targetText);

  let bestExactSim = 0;
  let bestLooseSim = 0;
  let bestTranscript = '';

  for (const raw of expanded) {
    const clean = stripPunct(raw);
    if (!clean) continue;

    // Anti-false-positive length ratio guard: saying 1 char for a 6-char word is NOT a match
    const lenRatio = Math.min(clean.length, cleanTarget.length) / Math.max(1, Math.max(clean.length, cleanTarget.length));

    // Exact text match
    if (clean === cleanTarget) {
      return {
        status: 'matched',
        outcomeCode: 'CORRECT',
        penaltyApplied: false,
        canContinueWithoutMic: true,
        transcript: raw,
        similarity: 1,
        feedbackVi: `Máy nhận dạng chữ「${raw}」khớp mục tiêu「${targetText}」. Đây không phải điểm phát âm.`,
      };
    }

    // Exact same-pronunciation homophone match (crucial for Mandarin/Japanese single chars on iOS Dictation!)
    if (homophoneCheck && homophoneCheck(raw.trim())) {
      return {
        status: 'matched',
        outcomeCode: 'CORRECT',
        penaltyApplied: false,
        canContinueWithoutMic: true,
        transcript: raw,
        similarity: 0.96,
        feedbackVi: `Máy nhận dạng từ đồng âm「${raw}」với「${targetText}」. Không xác nhận thanh điệu hay phát âm.`,
      };
    }

    // Strict similarity (preserves diacritics, Thai tone marks, umlauts, CJK/Hangul/Kana)
    const exactSim = computeNormalizedSimilarity(clean, cleanTarget);
    if (exactSim > bestExactSim) {
      bestExactSim = exactSim;
      bestTranscript = raw;
    }

    // Loose ASCII/diacritic-stripped similarity (detects right word with slightly off accent/tone)
    const cleanAscii = stripDiacritics(clean);
    const looseSim =
      cleanTargetAscii.length >= 2 && lenRatio >= 0.6
        ? computeNormalizedSimilarity(cleanAscii, cleanTargetAscii)
        : 0;
    const phonSim =
      cleanPhonetic.length >= 2 && cleanAscii.length >= 2
        ? computeNormalizedSimilarity(cleanAscii, cleanPhonetic)
        : 0;
    const combinedLoose = Math.max(looseSim, phonSim);
    if (combinedLoose > bestLooseSim) {
      bestLooseSim = combinedLoose;
      if (!bestTranscript) bestTranscript = raw;
    }
  }

  if (bestLooseSim >= 0.78 || bestExactSim >= 0.6) {
    const score = Math.max(bestExactSim, bestLooseSim);
    return {
      status: 'near-match',
      outcomeCode: 'UNCERTAIN',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: bestTranscript,
      similarity: Number(score.toFixed(2)),
      feedbackVi: `Máy nhận dạng「${bestTranscript}」gần với chữ mục tiêu (${Math.round(score * 100)}% độ giống văn bản). Nghe mẫu và thử lại; không phải điểm phát âm.`,
    };
  }

  const first = transcripts.find((t) => t.trim().length > 0) ?? '';
  const maxSim = Number(Math.max(bestExactSim, bestLooseSim).toFixed(2));
  const cleanFirst = stripPunct(first);
  const clearMismatch = cleanFirst.length >= 2 && cleanTarget.length >= 2 && maxSim < 0.35;
  return {
    status: 'uncertain',
    outcomeCode: clearMismatch ? 'INCORRECT' : 'UNCERTAIN',
    penaltyApplied: false,
    canContinueWithoutMic: true,
    transcript: first,
    similarity: maxSim,
    feedbackVi: first
      ? `Máy nghe ra「${first}」nên chưa khớp với「${targetText}」(không trừ điểm). Bạn có thể nghe mẫu rồi thử lại hoặc tự đọc tiếp.`
      : 'Micro chưa bắt rõ giọng đọc (không trừ điểm). Hãy nghe lại mẫu, đọc gần micro hơn hoặc chuyển tiếp.',
  };
}

export function startLanguageMicSession(
  targetText: string,
  targetPhonetic: string,
  onUpdate: (res: MicResult) => void,
  langBcp47 = 'zh-CN',
  langNameVi = 'Tiếng Trung',
  _onVolume?: (level01: number) => void,
  homophoneCheck?: (spoken: string) => boolean,
): () => void {
  const emit = (res: MicResult) => onUpdate({ ...res, mode: 'recognition', pronunciationAssessment: 'not-available' });
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    emit({ status: 'unsupported', outcomeCode: 'UNSUPPORTED_LANGUAGE', penaltyApplied: false,
      canContinueWithoutMic: true, transcript: '', similarity: 0,
      feedbackVi: 'Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Bạn có thể Ghi âm & nghe lại hoặc tự đọc tiếp (không trừ điểm).' });
    return () => {};
  }

  let rec: SpeechRecognitionLike;
  try { rec = new Ctor(); }
  catch { emit(classifySpeechRecognitionError('audio-capture', langNameVi)); return () => {}; }
  let finished = false;
  let timer: number | null = null;
  let interim = '';
  const clearTimer = () => { if (timer !== null) window.clearTimeout(timer); timer = null; };
  const detach = () => { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.onstart = null; rec.onspeechend = null; };
  const finish = (res: MicResult, abort = false) => {
    if (finished) return;
    finished = true; clearTimer(); detach();
    if (abort) { try { rec.abort(); } catch { /* already ended */ } }
    else { try { rec.stop(); } catch { /* already ended */ } }
    emit(res);
  };
  const uncertain = (feedbackVi: string): MicResult => ({
    status: 'uncertain', outcomeCode: 'UNCERTAIN', penaltyApplied: false,
    canContinueWithoutMic: true, transcript: interim, similarity: 0, feedbackVi,
  });
  const watchdog = (ms: number) => {
    clearTimer();
    timer = window.setTimeout(() => finish(uncertain('Chưa nhận được kết quả cuối cùng từ trình duyệt (không trừ điểm). Có thể ghi âm để tự nghe lại hoặc thử nhận dạng lần nữa.'), true), ms);
  };

  try {
    rec.lang = langBcp47;
    rec.interimResults = true;
    rec.maxAlternatives = 1; // Do not accept a speculative lower-ranked alternative.
    rec.continuous = false;
    rec.onstart = () => {
      if (finished) return;
      watchdog(12000);
      emit({ status: 'listening', transcript: '', similarity: 0,
        feedbackVi: `Trình duyệt đang nghe ${langNameVi}. Hãy đọc「${targetText}」(${targetPhonetic}).` });
    };
    rec.onresult = (ev) => {
      if (finished) return;
      const segments: string[] = [];
      let allFinal = true;
      for (let i = 0; i < (ev.results?.length ?? 0); i++) {
        const seg = ev.results[i];
        const text = seg?.[0]?.transcript?.trim();
        if (!text) { allFinal = false; continue; }
        segments.push(text);
        if (seg.isFinal !== true) allFinal = false;
      }
      if (!segments.length) return;
      interim = segments.join(' ');
      // A result list can contain final segments followed by unfinished ones. Only grade the complete final text.
      if (allFinal) {
        finish(evaluateSpokenMatch(targetText, targetPhonetic, [interim], homophoneCheck));
      } else {
        emit({ status: 'listening', transcript: interim, similarity: 0,
          feedbackVi: `Máy nghe tạm「${interim}」. Đợi kết quả cuối cùng, chưa đánh giá.` });
      }
    };
    rec.onerror = (ev) => { finish(classifySpeechRecognitionError(ev.error, langNameVi), true); };
    rec.onend = () => { finish(uncertain('Phiên nhận dạng kết thúc mà chưa có kết quả cuối (không trừ điểm). Hãy thử lại hoặc tự ghi âm.'), true); };
    emit({ status: 'listening', transcript: '', similarity: 0,
      feedbackVi: 'Đang chờ quyền Micro và dịch vụ nhận dạng của trình duyệt…' });
    watchdog(20000);
    rec.start(); // Called synchronously from explicit user gesture.
  } catch (e) {
    finish(classifySpeechRecognitionError((e as { name?: string })?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture', langNameVi), true);
  }
  return () => {
    if (finished) return;
    finished = true; clearTimer(); detach();
    try { rec.abort(); } catch { /* already ended */ }
  };
}

export interface LocalRecordingSession {
  stop: () => void;
  cancel: () => void;
}

export function isLocalRecordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof navigator !== 'undefined'
    && typeof navigator.mediaDevices?.getUserMedia === 'function'
    && typeof window !== 'undefined' && window.isSecureContext !== false;
}

/** Local recording only: no SpeechRecognition, network request, or persistent storage. */
export function startLocalRecordingSession(
  onUpdate: (res: MicResult) => void,
  onVolume?: (level01: number) => void,
): LocalRecordingSession {
  let disposed = false, stopping = false;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let audioCtx: AudioContext | null = null;
  let raf: number | null = null;
  let timer: number | null = null;
  const chunks: Blob[] = [];
  const emit = (res: Omit<MicResult, 'mode' | 'transcript' | 'similarity'>) =>
    onUpdate({ ...res, mode: 'recording', pronunciationAssessment: 'not-available', transcript: '', similarity: 0 });
  const clearTimer = () => { if (timer !== null) window.clearTimeout(timer); timer = null; };
  const release = () => {
    clearTimer();
    if (raf !== null) window.cancelAnimationFrame(raf);
    raf = null;
    if (audioCtx) { void audioCtx.close().catch(() => {}); audioCtx = null; }
    if (recorder) { recorder.ondataavailable = null; recorder.onstop = null; recorder.onerror = null; }
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
  };
  const fail = (status: MicStatus, feedbackVi: string, outcomeCode?: MicOutcomeCode) => {
    if (disposed) return;
    disposed = true;
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch { /* already stopped */ } }
    release(); chunks.length = 0;
    emit({ status, feedbackVi, outcomeCode, penaltyApplied: false, canContinueWithoutMic: true });
  };
  const cancel = () => {
    if (disposed) return;
    disposed = true;
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch { /* already stopped */ } }
    release(); chunks.length = 0;
  };
  const stop = () => {
    if (disposed || stopping) return;
    if (!recorder) { fail('uncertain', 'Đã dừng trước khi Micro được cấp quyền. Chưa lưu âm thanh.'); return; }
    stopping = true; clearTimer();
    try {
      if (recorder.state !== 'inactive') recorder.stop();
      if (!disposed) timer = window.setTimeout(() => fail('uncertain', 'Trình duyệt chưa trả bản ghi. Vui lòng thử lại hoặc tự đọc tiếp.'), 3000);
    } catch { fail('uncertain', 'Không thể kết thúc bản ghi. Vui lòng thử lại.'); }
  };
  if (!isLocalRecordingSupported()) {
    fail('unsupported', 'Trình duyệt không hỗ trợ ghi âm tại chỗ. Hãy dùng nhận dạng chữ hoặc tự đọc theo mẫu.');
    return { stop, cancel };
  }

  emit({ status: 'listening', captureActive: false, feedbackVi: 'Đang xin quyền Micro để ghi âm tại chỗ…' });
  timer = window.setTimeout(() => fail('uncertain', 'Chưa cấp được quyền Micro. Bạn có thể thử lại hoặc tự đọc tiếp.'), 20000);
  // Invoke synchronously inside the user gesture. Permission can resolve after cancel; release late streams.
  try {
    void navigator.mediaDevices.getUserMedia({ audio: true }).then(s => {
      if (disposed) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s;
      clearTimer();
      const formats = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
      // Safari versions differ; select only browser-declared formats, fallback to UA default.
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        for (const mimeType of formats) {
          try {
            if (MediaRecorder.isTypeSupported(mimeType)) { recorder = new MediaRecorder(s, { mimeType }); break; }
          } catch { /* try next declared supported format */ }
        }
      }
      if (!recorder) recorder = new MediaRecorder(s);
      const active = recorder;
      active.ondataavailable = e => { if (!disposed && e.data?.size) chunks.push(e.data); };
      active.onerror = () => fail('uncertain', 'Ghi âm gặp lỗi thiết bị. Hãy thử lại hoặc tự đọc tiếp.', 'DEVICE_FAILURE');
      active.onstop = () => {
        if (disposed) return;
        disposed = true; clearTimer();
        const type = active.mimeType || chunks.find(c => c.type)?.type || '';
        const blob = new Blob(chunks, { type }); chunks.length = 0; release();
        if (!blob.size) {
          emit({ status: 'uncertain', feedbackVi: 'Bản ghi trống. Hãy thử nói gần Micro hơn.', penaltyApplied: false, canContinueWithoutMic: true });
          return;
        }
        try {
          emit({ status: 'recorded', feedbackVi: 'Đã ghi âm tại chỗ. Nghe lại để tự so sánh với mẫu; không chấm điểm phát âm.', playbackUrl: URL.createObjectURL(blob), penaltyApplied: false, canContinueWithoutMic: true });
        } catch {
          emit({ status: 'uncertain', feedbackVi: 'Không phát được bản ghi trên trình duyệt này. Bạn có thể tự đọc tiếp.', penaltyApplied: false, canContinueWithoutMic: true });
        }
      };
      active.start();
      let meterAvailable = false;
      if (onVolume && typeof AudioContext !== 'undefined') {
        try {
          audioCtx = new AudioContext();
          if (audioCtx.state === 'running') {
            const analyser = audioCtx.createAnalyser(); analyser.fftSize = 256;
            audioCtx.createMediaStreamSource(s).connect(analyser);
            const buffer = new Uint8Array(analyser.fftSize);
            meterAvailable = true;
            const pump = () => {
              if (disposed || !audioCtx) return;
              analyser.getByteTimeDomainData(buffer);
              let sum = 0;
              for (const v of buffer) sum += ((v - 128) / 128) ** 2;
              onVolume(Math.min(1, Math.sqrt(sum / buffer.length) * 3.5));
              raf = window.requestAnimationFrame(pump);
            };
            pump();
          }
        } catch { /* No fabricated meter. Recording can continue. */ }
      }
      emit({ status: 'listening', captureActive: true, meterAvailable,
        feedbackVi: 'Đang ghi âm tại chỗ. Bấm Dừng & nghe lại khi đọc xong (tối đa 15 giây).' });
      timer = window.setTimeout(stop, 15000);
    }).catch(e => {
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      fail(denied ? 'denied' : 'uncertain', denied
        ? 'Micro chưa được cấp quyền. Kiểm tra Cài đặt trình duyệt hoặc tự đọc tiếp.'
        : 'Không thể mở Micro (thiết bị bận hoặc không hỗ trợ). Hãy thử lại hoặc tự đọc tiếp.',
        denied ? 'PERMISSION_DENIED' : 'DEVICE_FAILURE');
    });
  } catch { fail('uncertain', 'Không thể khởi động ghi âm. Hãy thử lại hoặc tự đọc tiếp.', 'DEVICE_FAILURE'); }
  return { stop, cancel };
}

// Backward-compatible alias
export const startMandarinMicSession = startLanguageMicSession;
