// Single-channel multi-language audio player for Tủ Sách Mộc Thư:
// - Default clear learning pace: 0.68–0.70x with natural pitch preservation (preservesPitch = true)
// - True Zero-Clip PCM Padding Engine:
//   * Decodes short MP3 clips into an in-memory 16-bit PCM WAV Blob (48-entry LRU) with
//     160ms digital silence lead-in + 280ms silence tail + micro anti-click fades.
//   * Eliminates iOS/iPadOS AVAudioSession & Bluetooth cold-start consonant clipping
//     and prevents abrupt tail cutoffs on tonal contours (Mandarin, Thai, etc.).
//   * Re-locks playbackRate across loadedmetadata/canplay/playing to fix Safari 1.0x rate reset.
// - Supports both instant one-shot play (`playHanziAudio`) and sequential shadowing (`playHanziAudioAsync`).

import { withBase } from './assetUrl';
import { isPendingAudioPath, isPendingAudioPlayback, getHumanLearningClip, isHumanLearningFallbackForbidden } from './audioReviewPolicy';

export type AudioPlayState = 'idle' | 'playing';
type StateListener = (state: AudioPlayState, activeKey: string | null) => void;

const CONFIGURED_AUDIO_BASE: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_AUDIO_BASE_URL) ||
  '';

export const DEFAULT_CLEAR_RATE = 0.7;
const LEAD_IN_SEC = 0.16;
const TAIL_PAD_SEC = 0.28;
const MS70_LEAD_IN_SEC = 0.06;
const MS70_TAIL_PAD_SEC = 0.12;
const MAX_WAV_CACHE = 48;
const SILENT_UNLOCK_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudio: HTMLAudioElement | null = null;
let audioElementUnlocked = false;
let decodeCtx: AudioContext | null = null;
let activePlayToken = 0;
let activeKey: string | null = null;
let pendingResolve: ((completed: boolean) => void) | null = null;
const listeners = new Set<StateListener>();

const paddedWavCache = new Map<string, string>();
const inflightPads = new Map<string, Promise<string>>();
// Only a strict listening retry may bypass a previously hung pad job and
// play the same approved original clip directly. Ordinary study never uses
// this bounded in-memory set; it is not a voice fallback or persisted proof.
const strictTimedOutPads = new Set<string>();

function emit(state: AudioPlayState, key: string | null): void {
  activeKey = state === 'playing' ? key : null;
  for (const fn of listeners) {
    try {
      fn(state, activeKey);
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeAudioState(listener: StateListener): () => void {
  listeners.add(listener);
  listener(activeKey ? 'playing' : 'idle', activeKey);
  return () => {
    listeners.delete(listener);
  };
}

export function isCustomAudioCdnConfigured(): boolean {
  return Boolean(CONFIGURED_AUDIO_BASE.trim());
}

function getDecodeContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!decodeCtx) {
    try {
      decodeCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (decodeCtx.state === 'suspended') {
    void decodeCtx.resume().catch(() => {});
  }
  return decodeCtx;
}

/**
 * Encodes a mono/multi-channel AudioBuffer with 160ms silence lead-in + 280ms silence tail
 * and gentle 8ms/12ms cosine edge fades into a standard 16-bit PCM WAV Blob.
 */
function encodePaddedWavBlob(buffer: AudioBuffer, leadSec = LEAD_IN_SEC, tailSec = TAIL_PAD_SEC): Blob {
  const sampleRate = buffer.sampleRate;
  const srcLen = buffer.length;
  const leadSamples = Math.round(sampleRate * leadSec);
  const tailSamples = Math.round(sampleRate * tailSec);
  const totalSamples = leadSamples + srcLen + tailSamples;
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const bytesPerSample = 2;
  const dataBytes = totalSamples * numChannels * bytesPerSample;

  const wav = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(wav);
  const writeAscii = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  const fadeInSamples = Math.min(Math.round(sampleRate * 0.008), Math.floor(srcLen / 4));
  const fadeOutSamples = Math.min(Math.round(sampleRate * 0.012), Math.floor(srcLen / 4));

  let byteOffset = 44 + leadSamples * numChannels * bytesPerSample;
  for (let i = 0; i < srcLen; i++) {
    let env = 1;
    if (i < fadeInSamples) {
      env = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeInSamples);
    } else if (i >= srcLen - fadeOutSamples) {
      const rem = srcLen - 1 - i;
      env = 0.5 - 0.5 * Math.cos((Math.PI * rem) / fadeOutSamples);
    }
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i] * env));
      view.setInt16(byteOffset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      byteOffset += 2;
    }
  }

  return new Blob([wav], { type: 'audio/wav' });
}

async function getPaddedAudioUrl(rawUrl: string): Promise<string> {
  const cached = paddedWavCache.get(rawUrl);
  if (cached) {
    // Refresh LRU order
    paddedWavCache.delete(rawUrl);
    paddedWavCache.set(rawUrl, cached);
    return cached;
  }
  const existing = inflightPads.get(rawUrl);
  if (existing) return existing;

  const job = (async () => {
    try {
      const ctx = getDecodeContext();
      if (!ctx || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        return rawUrl;
      }
      const res = await fetch(rawUrl);
      if (!res.ok) return rawUrl;
      const arrBuf = await res.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrBuf.slice(0));
      const isMs70 = rawUrl.includes('v=ms70');
      const human = getHumanLearningClip(rawUrl);
      const wavBlob = encodePaddedWavBlob(
        audioBuf,
        human?.addLead ?? (isMs70 ? MS70_LEAD_IN_SEC : LEAD_IN_SEC),
        human?.addTail ?? (isMs70 ? MS70_TAIL_PAD_SEC : TAIL_PAD_SEC),
      );
      const blobUrl = URL.createObjectURL(wavBlob);

      if (paddedWavCache.size >= MAX_WAV_CACHE) {
        const oldestKey = paddedWavCache.keys().next().value;
        if (oldestKey) {
          const oldestUrl = paddedWavCache.get(oldestKey);
          paddedWavCache.delete(oldestKey);
          if (oldestUrl && oldestUrl.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(oldestUrl);
            } catch {
              // ignore
            }
          }
        }
      }
      paddedWavCache.set(rawUrl, blobUrl);
      return blobUrl;
    } catch {
      return rawUrl;
    } finally {
      inflightPads.delete(rawUrl);
    }
  })();

  inflightPads.set(rawUrl, job);
  return job;
}

function resolveRawAudioUrl(audioRelPath?: string, audioBaseUrl = CONFIGURED_AUDIO_BASE): string | null {
  if (!audioRelPath) return null;
  const effectiveBase = CONFIGURED_AUDIO_BASE || audioBaseUrl;
  const isLocalMocThuAudio = audioRelPath.startsWith('/audio/');
  if (!isLocalMocThuAudio && !isApprovedAudioOrigin(effectiveBase)) return null;
  return isLocalMocThuAudio
    ? withBase(audioRelPath)
    : audioRelPath.startsWith('http')
      ? audioRelPath
      : `${effectiveBase.replace(/\/$/, '')}/${audioRelPath.replace(/^\//, '')}`;
}

/**
 * Pre-fetches and pre-pads lesson MP3s silently so the very first click plays with
 * 0ms network delay, 160ms silence lead-in, and 280ms silence tail.
 */
export function preloadPaddedAudio(relPaths: readonly (string | undefined)[], audioBaseUrl = CONFIGURED_AUDIO_BASE): void {
  if (typeof window === 'undefined') return;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  for (const rel of relPaths) {
    if (isPendingAudioPath(rel)) continue;
    const url = resolveRawAudioUrl(rel, audioBaseUrl);
    if (url && !paddedWavCache.has(url)) {
      void getPaddedAudioUrl(url);
    }
  }
}

function getSharedAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

function lockPlaybackRate(audio: HTMLAudioElement, rate: number): void {
  const ext = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  ext.preservesPitch = true;
  ext.webkitPreservesPitch = true;
  ext.mozPreservesPitch = true;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

export function stopHanziAudio(): void {
  activePlayToken++;
  if (pendingResolve) {
    const r = pendingResolve;
    pendingResolve = null;
    r(false);
  }
  if (sharedAudio) {
    sharedAudio.onended = null;
    sharedAudio.onerror = null;
    sharedAudio.onloadedmetadata = null;
    sharedAudio.oncanplay = null;
    sharedAudio.onplaying = null;
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  emit('idle', null);
}

function pickBestVoice(langBcp47: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const target = langBcp47.toLowerCase();
  const base = target.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === target && v.localService) ??
    voices.find((v) => v.lang.toLowerCase() === target) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${target}-`)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

function isApprovedAudioOrigin(baseUrl: string): boolean {
  const trimmed = baseUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (CONFIGURED_AUDIO_BASE && trimmed.startsWith(CONFIGURED_AUDIO_BASE)) return true;
  return false;
}

/**
 * Plays a single word/sentence at clear pitch-preserved speed (default 0.68–0.70x)
 * using zero-clip padded PCM WAV audio, resolving `true` when playback naturally finishes
 * or `false` if interrupted.
 */
export function playHanziAudioAsync(
  text: string,
  audioRelPath?: string,
  audioBaseUrl = CONFIGURED_AUDIO_BASE,
  rate = DEFAULT_CLEAR_RATE,
  keyOverride?: string,
  langBcp47 = 'zh-CN',
  toggleIfSame = false,
  allowVoiceFallback = true,
): Promise<boolean> {
  if (isPendingAudioPlayback(text, audioRelPath, langBcp47)) return Promise.resolve(false);
  const cleanSpeakText = String(text || '').replace(/‿/g, ' ').trim();
  const clampedRate = Math.max(0.5, Math.min(1.25, Number.isFinite(rate) ? rate : DEFAULT_CLEAR_RATE));
  const playKey = keyOverride ?? `${langBcp47}:${cleanSpeakText}@${clampedRate}`;

  if (toggleIfSame && activeKey === playKey) {
    stopHanziAudio();
    return Promise.resolve(false);
  }

  stopHanziAudio();
  const myToken = ++activePlayToken;
  emit('playing', playKey);

  return new Promise<boolean>((resolve) => {
    let fallbackWatchdog: number | null = null;
    let strictPadPendingUrl: string | null = null;
    const finish = (completed: boolean) => {
      if (fallbackWatchdog !== null) {
        window.clearTimeout(fallbackWatchdog);
        fallbackWatchdog = null;
      }
      if (pendingResolve === finish) pendingResolve = null;
      if (myToken === activePlayToken && activeKey === playKey) {
        emit('idle', null);
      }
      resolve(completed);
    };
    pendingResolve = finish;
    if (!allowVoiceFallback) {
      // Strict word listening cannot stay permanently disabled while a pad
      // fetch/decode hangs. The token is invalidated before any late result can
      // start audio or emit a successful receipt. Ordinary study is unchanged.
      fallbackWatchdog = window.setTimeout(() => {
        if (myToken !== activePlayToken) return;
        if (strictPadPendingUrl) {
          if (strictTimedOutPads.size >= MAX_WAV_CACHE) {
            const oldest = strictTimedOutPads.values().next().value;
            if (oldest !== undefined) strictTimedOutPads.delete(oldest);
          }
          strictTimedOutPads.add(strictPadPendingUrl);
        }
        stopHanziAudio();
      }, 15_000);
    }

    const speakFallback = () => {
      if (myToken !== activePlayToken) return;
      // Scored listening requires the selected catalog clip to finish. A
      // browser-generated reading is useful for ordinary study, not evidence
      // that this exact prompt was successfully heard.
      if (!allowVoiceFallback) { finish(false); return; }
      if (isHumanLearningFallbackForbidden(text,audioRelPath,langBcp47)) {finish(false);return;}
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !cleanSpeakText) {
        finish(false);
        return;
      }
      try {
        const u = new SpeechSynthesisUtterance(cleanSpeakText);
        u.lang = langBcp47;
        const voice = pickBestVoice(langBcp47);
        if (voice) u.voice = voice;
        u.rate = clampedRate;
        u.onend = () => finish(true);
        u.onerror = () => finish(false);
        fallbackWatchdog = window.setTimeout(() => {
          if (myToken === activePlayToken) finish(false);
        }, 12_000);
        window.speechSynthesis.speak(u);
      } catch {
        finish(false);
      }
    };

    const rawUrl = resolveRawAudioUrl(audioRelPath, audioBaseUrl);
    if (!rawUrl) {
      speakFallback();
      return;
    }

    // Wake AudioContext & unlock reusable HTMLAudioElement synchronously inside the user gesture
    // so iOS/iPadOS Safari allows async padded WAV & sequential shadowing playback without NotAllowedError
    getDecodeContext();
    if (!audioElementUnlocked) {
      audioElementUnlocked = true;
      const unlockEl = getSharedAudio();
      unlockEl.src = SILENT_UNLOCK_WAV;
      void unlockEl.play().catch(() => {});
    }

    // Tier 1 Microsoft Neural TTS clips (?v=ms70) are natively synthesized at 0.70x studio pace;
    // scale relative to 0.70x so default 0.70x plays at pure unaltered 1.00x studio quality!
    const isNativeMs70 = rawUrl.includes('v=ms70');
    const playbackRateForElement = (isNativeMs70 || Boolean(getHumanLearningClip(rawUrl)))
      ? Math.max(0.75, Math.min(1.45, Number((clampedRate / 0.7).toFixed(3))))
      : clampedRate;

    const directStrictRetry = !allowVoiceFallback && strictTimedOutPads.has(rawUrl);
    if (!allowVoiceFallback && !directStrictRetry) strictPadPendingUrl = rawUrl;
    const playable = directStrictRetry ? Promise.resolve(rawUrl) : getPaddedAudioUrl(rawUrl);
    void playable.then((playableUrl) => {
      strictPadPendingUrl = null;
      if (myToken !== activePlayToken) return;
      const audio = getSharedAudio();
      audio.src = playableUrl;
      const exactAssignedSrc = audio.src;
      let recordedStarted = false;
      lockPlaybackRate(audio, playbackRateForElement);

      // Re-lock playbackRate across lifecycle events so iOS/iPadOS Safari never resets to 1.0x
      audio.onloadedmetadata = () => {
        if (myToken === activePlayToken) lockPlaybackRate(audio, playbackRateForElement);
      };
      audio.oncanplay = () => {
        if (myToken === activePlayToken) lockPlaybackRate(audio, playbackRateForElement);
      };
      audio.onplaying = () => {
        if (myToken === activePlayToken) {
          recordedStarted = true;
          lockPlaybackRate(audio, playbackRateForElement);
        }
      };
      audio.onended = () => {
        if (myToken !== activePlayToken) return;
        if (allowVoiceFallback) { finish(true); return; }
        // A shared element can receive a queued end event from its prior
        // source after reassignment. Only its current actual media terminal
        // state for this started source can certify natural completion.
        const duration = audio.duration, position = audio.currentTime;
        if (recordedStarted && audio.ended === true && audio.currentSrc === exactAssignedSrc &&
            audio.src === exactAssignedSrc && Number.isFinite(duration) && duration > 0 &&
            Number.isFinite(position) && Math.abs(duration - position) <= 0.15) finish(true);
      };
      audio.onerror = () => {
        if (myToken !== activePlayToken) return;
        speakFallback();
      };

      // Guard against hung HTMLAudioElement streams on flaky mobile networks (never leave UI stuck on "Đang phát...")
      if (allowVoiceFallback) fallbackWatchdog = window.setTimeout(() => {
        if (myToken === activePlayToken) finish(false);
      }, 15_000);

      audio.play().then(
        () => {
          if (myToken === activePlayToken) {
            recordedStarted = true;
            lockPlaybackRate(audio, playbackRateForElement);
          }
        },
        () => {
          if (myToken === activePlayToken) speakFallback();
        },
      );
    });
  });
}

export function playHanziAudio(
  text: string,
  audioRelPath?: string,
  audioBaseUrl = CONFIGURED_AUDIO_BASE,
  rate = DEFAULT_CLEAR_RATE,
  keyOverride?: string,
  langBcp47 = 'zh-CN',
): void {
  void playHanziAudioAsync(text, audioRelPath, audioBaseUrl, rate, keyOverride, langBcp47, true);
}
