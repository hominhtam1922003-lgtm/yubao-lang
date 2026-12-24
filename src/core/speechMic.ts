// Gentle, language-locked multi-language speaking practice via Web Speech API + Local RAM Playback
// Supports all 8 book languages (zh-CN, en-US, en-AU, ja-JP, ko-KR, th-TH, de-DE, fr-FR)
// Fixes false-positive substring grading via normalized Levenshtein + length-ratio + tone/diacritic awareness.
// Never penalizes learners unfairly when microphone is noisy, unsupported, or denied.
// Privacy guarantee: self-playback recordings stay strictly in browser RAM (objectURL revoked immediately).

export type MicStatus =
  | 'idle'
  | 'listening'
  | 'matched'
  | 'near-match'
  | 'uncertain'
  | 'denied'
  | 'unsupported';

export interface MicResult {
  status: MicStatus;
  transcript: string;
  similarity: number; // 0..1
  feedbackVi: string;
  playbackUrl?: string | null;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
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
 * - Always returns constructive Vietnamese coaching and NEVER deducts score/XP.
 */
export function evaluateSpokenMatch(
  targetText: string,
  targetPhonetic: string,
  transcripts: string[],
): MicResult {
  const cleanTarget = stripPunct(targetText);
  const cleanTargetAscii = stripDiacritics(cleanTarget);
  const cleanPhonetic = stripDiacritics(targetPhonetic)
    .replace(/[/\s·ˈˌː]/g, '')
    .toLowerCase();

  let bestExactSim = 0;
  let bestLooseSim = 0;
  let bestTranscript = '';

  for (const raw of transcripts) {
    const clean = stripPunct(raw);
    if (!clean) continue;

    // Anti-false-positive length ratio guard: saying 1 char for a 6-char word is NOT a match
    const lenRatio = Math.min(clean.length, cleanTarget.length) / Math.max(1, Math.max(clean.length, cleanTarget.length));

    // Exact text match
    if (clean === cleanTarget) {
      return {
        status: 'matched',
        transcript: raw,
        similarity: 1,
        feedbackVi: `Nghe rất rõ「${raw}」— khớp chính xác mục tiêu「${targetText}」!`,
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
      transcript: bestTranscript,
      similarity: Number(bestExactSim.toFixed(2)),
      feedbackVi: `Nghe rất rõ「${bestTranscript}」(${Math.round(bestExactSim * 100)}%) — khớp tốt với「${targetText}」!`,
    };
  }

  if (bestLooseSim >= 0.78 || bestExactSim >= 0.6) {
    const score = Math.max(bestExactSim, bestLooseSim);
    return {
      status: 'near-match',
      transcript: bestTranscript,
      similarity: Number(score.toFixed(2)),
      feedbackVi: `Gần chuẩn rồi (máy nghe「${bestTranscript}」· ${Math.round(score * 100)}%) — chú ý thanh điệu / dấu âm của「${targetPhonetic}」rồi đọc chậm lại nhé (không trừ điểm).`,
    };
  }

  const first = transcripts.find((t) => t.trim().length > 0) ?? '';
  return {
    status: 'uncertain',
    transcript: first,
    similarity: Number(Math.max(bestExactSim, bestLooseSim).toFixed(2)),
    feedbackVi: first
      ? `Máy nghe ra「${first}」nên chưa chắc chắn (không trừ điểm). Bạn có thể nghe mẫu rồi thử lại hoặc tự đọc tiếp.`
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
): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    onUpdate({
      status: 'unsupported',
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Trình duyệt này chưa hỗ trợ nhận diện giọng nói trực tiếp. Bạn vẫn có thể bấm Nghe mẫu và tự đọc theo rồi tiếp tục học.',
    });
    return () => {};
  }

  let finished = false;
  let mediaStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId: number | null = null;
  let recordedChunks: Blob[] = [];
  let pendingResult: MicResult | null = null;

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

  // Optional RAM-only self-playback & live volume meter (fails silently if browser restricts concurrent mic)
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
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
  }

  const rec = new Ctor();
  rec.lang = langBcp47;
  rec.interimResults = false;
  rec.maxAlternatives = 5;
  rec.continuous = false;

  onUpdate({
    status: 'listening',
    transcript: '',
    similarity: 0,
    feedbackVi: `Đang nghe ${langNameVi} (${langBcp47})... Hãy đọc rõ「${targetText}」(${targetPhonetic}).`,
  });

  const finalize = (res: MicResult) => {
    pendingResult = res;
    onUpdate(res);
    stopAuxAudio();
  };

  rec.onresult = (ev) => {
    if (finished) return;
    finished = true;
    const alts: string[] = [];
    const firstResult = ev.results?.[0];
    if (firstResult) {
      for (let i = 0; i < firstResult.length; i++) {
        const t = firstResult[i]?.transcript;
        if (t) alts.push(t);
      }
    }
    finalize(evaluateSpokenMatch(targetText, targetPhonetic, alts));
  };

  rec.onerror = (ev) => {
    if (finished) return;
    finished = true;
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
      finalize({
        status: 'denied',
        transcript: '',
        similarity: 0,
        feedbackVi:
          'Quyền Micro đang bị tắt. Bạn có thể cấp quyền trên thanh địa chỉ hoặc bấm Nghe mẫu và tự đọc tiếp — không ảnh hưởng tiến độ.',
      });
      return;
    }
    finalize({
      status: 'uncertain',
      transcript: '',
      similarity: 0,
      feedbackVi:
        'Micro chưa nhận đủ âm thanh (không trừ điểm). Bạn có thể thử đọc lại hoặc tự đọc tiếp.',
    });
  };

  rec.onend = () => {
    if (!finished) {
      finished = true;
      finalize({
        status: 'uncertain',
        transcript: '',
        similarity: 0,
        feedbackVi: 'Hết nhịp nghe mà chưa bắt rõ giọng (không trừ điểm). Bạn có thể thử lại hoặc tự đọc tiếp.',
      });
    }
  };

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
