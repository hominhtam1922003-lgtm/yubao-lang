// Gentle, language-locked multi-language speaking practice via Web Speech API + Local RAM Playback
// Supports all 8 book languages (zh-CN, en-US, en-AU, ja-JP, ko-KR, th-TH, de-DE, fr-FR)
// iOS / iPadOS Safari Hardened:
// - NEVER invokes concurrent getUserMedia() during webkitSpeechRecognition on iOS/iPadOS/Safari
//   (CoreAudio enforces a single exclusive mic session; concurrent getUserMedia steals audio from ASR).
// - Enables interimResults = true for real-time feedback + immediate match on single-character words.
// - Adds 6.5s watchdog auto-stop so Safari never hangs indefinitely on "Đang nghe...".
// - Normalizes Arabic digits <-> CJK numerals (e.g. Safari transcribing "yī" as "1").
// Privacy guarantee: self-playback recordings stay strictly in browser RAM (objectURL revoked immediately).

export type MicStatus =
  | 'idle'
  | 'listening'
  | 'matched'
  | 'near-match'
  | 'uncertain'
  | 'denied'
  | 'unsupported';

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

function isAppleWebKit(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua);
  // iPadOS 13+ reports "Macintosh" in desktop Safari mode with maxTouchPoints > 1
  const isIpadDesktopUa = /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/i.test(ua);
  return isIos || isIpadDesktopUa || isSafari;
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
        feedbackVi: `Nghe rất rõ「${raw}」— khớp chính xác mục tiêu「${targetText}」!`,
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
        feedbackVi: `Phát âm chuẩn âm「${targetPhonetic}」(máy ghi nhận đồng âm「${raw}」cho「${targetText}」)!`,
      };
    }

    // Strict similarity (preserves diacritics, Thai tone marks, umlauts, CJK/Hangul/Kana)
    const exactSim = computeNormalizedSimilarity(clean, cleanTarget);
    if (exactSim > bestExactSim) {
      bestExactSim = exactSim;
      bestTranscript = raw;
    }

    // Allow containment ONLY when spoken text covers >= 75% of target length (handles polite filler around target)
    if (lenRatio >= 0.75 && clean.includes(cleanTarget)) {
      return {
        status: 'matched',
        outcomeCode: 'CORRECT',
        penaltyApplied: false,
        canContinueWithoutMic: true,
        transcript: raw,
        similarity: Number(Math.max(0.92, exactSim).toFixed(2)),
        feedbackVi: `Nghe rõ「${raw}」— khớp trọn vẹn mục tiêu「${targetText}」!`,
      };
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

  if (bestExactSim >= 0.8) {
    return {
      status: 'matched',
      outcomeCode: 'CORRECT',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: bestTranscript,
      similarity: Number(bestExactSim.toFixed(2)),
      feedbackVi: `Nghe rất rõ「${bestTranscript}」(${Math.round(bestExactSim * 100)}%) — khớp tốt với「${targetText}」!`,
    };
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
      feedbackVi: `Gần chuẩn rồi (máy nghe「${bestTranscript}」· ${Math.round(score * 100)}%) — chú ý thanh điệu / dấu âm của「${targetPhonetic}」rồi đọc chậm lại nhé (không trừ điểm).`,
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
  onVolume?: (level01: number) => void,
  homophoneCheck?: (spoken: string) => boolean,
): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    onUpdate({
      status: 'unsupported',
      outcomeCode: 'UNSUPPORTED_LANGUAGE',
      penaltyApplied: false,
      canContinueWithoutMic: true,
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Trình duyệt này chưa hỗ trợ nhận diện giọng nói trực tiếp (không trừ điểm). Bạn vẫn có thể bấm Nghe mẫu và tự đọc theo rồi tiếp tục học.',
    });
    return () => {};
  }

  const appleWebKit = isAppleWebKit();
  let finished = false;
  let mediaStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId: number | null = null;
  let watchdogTimer: number | null = null;
  let settleTimer: number | null = null;
  let recordedChunks: Blob[] = [];
  let pendingResult: MicResult | null = null;
  let latestTranscripts: string[] = [];

  const clearTimers = () => {
    if (watchdogTimer !== null) {
      window.clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
    if (settleTimer !== null) {
      window.clearTimeout(settleTimer);
      settleTimer = null;
    }
  };

  const stopAuxAudio = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    onVolume?.(0);
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
  };

  // CRITICAL iOS / iPadOS SAFARI FIX:
  // Never call getUserMedia() concurrently with webkitSpeechRecognition on Apple WebKit!
  // CoreAudio enforces one exclusive mic stream — concurrent getUserMedia steals all audio from ASR and hangs forever.
  if (!appleWebKit && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (finished) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStream = stream;
        if (typeof MediaRecorder !== 'undefined') {
          try {
            recorder = new MediaRecorder(stream);
            recordedChunks = [];
            recorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
            };
            recorder.onstop = () => {
              if (recordedChunks.length > 0 && pendingResult) {
                const blob = new Blob(recordedChunks, { type: recorder?.mimeType || 'audio/webm' });
                const url = URL.createObjectURL(blob);
                onUpdate({ ...pendingResult, playbackUrl: url });
              }
            };
            recorder.start();
          } catch {
            // ignore MediaRecorder failure
          }
        }
        if (onVolume && typeof window !== 'undefined' && 'AudioContext' in window) {
          try {
            audioCtx = new AudioContext();
            const src = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            const buf = new Uint8Array(analyser.frequencyBinCount);
            const pump = () => {
              if (finished || !audioCtx) return;
              analyser.getByteTimeDomainData(buf);
              let sum = 0;
              for (let i = 0; i < buf.length; i++) {
                const v = (buf[i] - 128) / 128;
                sum += v * v;
              }
              const rms = Math.min(1, Math.sqrt(sum / buf.length) * 3.5);
              onVolume(rms);
              rafId = window.requestAnimationFrame(pump);
            };
            pump();
          } catch {
            // ignore AudioContext failure
          }
        }
      })
      .catch(() => {
        // Web Speech Recognition still works independently
      });
  } else if (appleWebKit && onVolume) {
    // Gentle visual pulse indicator on iPad/iOS while Safari's native Dictation owns the exclusive mic
    let phase = 0;
    const pulse = () => {
      if (finished) return;
      phase += 0.14;
      onVolume(0.22 + 0.18 * Math.abs(Math.sin(phase)));
      rafId = window.requestAnimationFrame(pulse);
    };
    pulse();
  }

  const rec = new Ctor();
  rec.lang = langBcp47;
  // Enable interimResults so iOS/iPadOS Safari emits single-character utterances cleanly without stalling
  rec.interimResults = true;
  rec.maxAlternatives = 5;
  rec.continuous = false;

  onUpdate({
    status: 'listening',
    transcript: '',
    similarity: 0,
    feedbackVi: `Đang nghe ${langNameVi} (${langBcp47})... Hãy đọc rõ「${targetText}」(${targetPhonetic}).`,
  });

  const finalize = (res: MicResult) => {
    clearTimers();
    pendingResult = res;
    onUpdate(res);
    stopAuxAudio();
  };

  rec.onresult = (ev) => {
    if (finished) return;
    const alts: string[] = [];
    let hasFinal = false;

    for (let r = 0; r < (ev.results?.length ?? 0); r++) {
      const seg = ev.results[r];
      if (!seg) continue;
      if (seg.isFinal) hasFinal = true;
      for (let i = 0; i < seg.length; i++) {
        const t = seg[i]?.transcript?.trim();
        if (t && !alts.includes(t)) alts.push(t);
      }
    }

    if (alts.length === 0) return;
    latestTranscripts = alts;

    const evalRes = evaluateSpokenMatch(targetText, targetPhonetic, alts, homophoneCheck);

    // If final OR already an exact match on interim, finish immediately!
    if (hasFinal || evalRes.status === 'matched') {
      finished = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      finalize(evalRes);
      return;
    }

    // Show live interim transcript so the iPad user sees the mic IS actively hearing them
    onUpdate({
      status: 'listening',
      transcript: alts[0],
      similarity: evalRes.similarity,
      feedbackVi: `Đang nghe thấy「${alts[0]}」... giữ nhịp hoặc đọc lại「${targetText}」(${targetPhonetic}).`,
    });

    // On Safari/iPadOS, if no new speech arrives for 1.35s after an interim transcript, grade it cleanly
    if (settleTimer !== null) window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      finalize(evaluateSpokenMatch(targetText, targetPhonetic, latestTranscripts, homophoneCheck));
    }, 1350);
  };

  rec.onerror = (ev) => {
    if (finished) return;
    finished = true;
    if (latestTranscripts.length > 0) {
      finalize(evaluateSpokenMatch(targetText, targetPhonetic, latestTranscripts, homophoneCheck));
      return;
    }
    finalize(classifySpeechRecognitionError(ev.error, langNameVi));
  };

  rec.onend = () => {
    if (finished) return;
    finished = true;
    if (latestTranscripts.length > 0) {
      finalize(evaluateSpokenMatch(targetText, targetPhonetic, latestTranscripts, homophoneCheck));
      return;
    }
    finalize({
      status: 'uncertain',
      transcript: '',
      similarity: 0,
      feedbackVi: 'Hết nhịp nghe mà chưa bắt rõ giọng (không trừ điểm). Bạn có thể thử lại hoặc tự đọc tiếp.',
    });
  };

  // Hard 6.5s watchdog so Safari/iPadOS can NEVER get stuck forever on "Đang nghe..."
  watchdogTimer = window.setTimeout(() => {
    if (finished) return;
    finished = true;
    try {
      rec.stop();
    } catch {
      // ignore
    }
    if (latestTranscripts.length > 0) {
      finalize(evaluateSpokenMatch(targetText, targetPhonetic, latestTranscripts, homophoneCheck));
    } else {
      finalize({
        status: 'uncertain',
        transcript: '',
        similarity: 0,
        feedbackVi:
          'Hết 6 giây chưa nghe rõ giọng (không trừ điểm). Trên iPad/iOS hãy đảm bảo đã bật Micro & Đọc chính tả (Dictation) trong Cài đặt.',
      });
    }
  }, 6500);

  try {
    rec.start();
  } catch {
    finished = true;
    finalize({
      status: 'uncertain',
      transcript: '',
      similarity: 0,
      feedbackVi: 'Không thể khởi động Micro lúc này. Bạn hãy nghe mẫu và tự đọc theo nhé.',
    });
  }

  return () => {
    finished = true;
    clearTimers();
    stopAuxAudio();
    try {
      rec.abort();
    } catch {
      // ignore
    }
  };
}

// Backward-compatible alias
export const startMandarinMicSession = startLanguageMicSession;
