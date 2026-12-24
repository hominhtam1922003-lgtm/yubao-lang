// Single-channel multi-language audio player for Tủ Sách Mộc Thư:
// - Overlap prevention (one active utterance/clip at a time)
// - Decoupled from any external third-party bucket: uses configured VITE_AUDIO_BASE_URL
//   or verified Mộc Thư Speechify audio-manifest.json when deployed; falls back cleanly to BCP-47 SpeechSynthesis.
// - Never fires broken third-party 404 requests when custom CDN audio is not yet provisioned.

import { withBase } from './assetUrl';

export type AudioPlayState = 'idle' | 'playing';
type StateListener = (state: AudioPlayState, activeKey: string | null) => void;

const CONFIGURED_AUDIO_BASE: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_AUDIO_BASE_URL) ||
  '';

let activeAudio: HTMLAudioElement | null = null;
let activeKey: string | null = null;
const listeners = new Set<StateListener>();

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

export function stopHanziAudio(): void {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio = null;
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
  // Block leftover unverified third-party buckets from being probed blindly
  return false;
}

export function playHanziAudio(
  text: string,
  audioRelPath?: string,
  audioBaseUrl = CONFIGURED_AUDIO_BASE,
  rate = 1.0,
  keyOverride?: string,
  langBcp47 = 'zh-CN',
): void {
  const cleanSpeakText = String(text || '').replace(/‿/g, ' ').trim();
  const playKey = keyOverride ?? `${langBcp47}:${cleanSpeakText}@${rate}`;

  // Clicking the exact currently playing button toggles cleanly to stop
  if (activeKey === playKey) {
    stopHanziAudio();
    return;
  }

  stopHanziAudio();
  emit('playing', playKey);

  const speakFallback = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !cleanSpeakText) {
      emit('idle', null);
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(cleanSpeakText);
      u.lang = langBcp47;
      const voice = pickBestVoice(langBcp47);
      if (voice) u.voice = voice;
      u.rate = Math.max(0.62, Math.min(1.25, rate));
      u.onend = () => {
        if (activeKey === playKey) emit('idle', null);
      };
      u.onerror = () => {
        if (activeKey === playKey) emit('idle', null);
      };
      window.speechSynthesis.speak(u);
    } catch {
      emit('idle', null);
    }
  };

  const effectiveBase = CONFIGURED_AUDIO_BASE || audioBaseUrl;
  const isLocalMocThuAudio = Boolean(audioRelPath && audioRelPath.startsWith('/audio/'));
  if (audioRelPath && (isLocalMocThuAudio || isApprovedAudioOrigin(effectiveBase))) {
    const url = CONFIGURED_AUDIO_BASE
      ? `${CONFIGURED_AUDIO_BASE.replace(/\/$/, '')}/${audioRelPath.replace(/^\//, '')}`
      : isLocalMocThuAudio
        ? withBase(audioRelPath)
        : audioRelPath.startsWith('http')
          ? audioRelPath
          : `${effectiveBase.replace(/\/$/, '')}/${audioRelPath.replace(/^\//, '')}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.62, Math.min(1.25, rate));
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        emit('idle', null);
      }
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        speakFallback();
      }
    };
    audio.play().catch(() => {
      if (activeAudio === audio) {
        activeAudio = null;
        speakFallback();
      }
    });
    return;
  }

  speakFallback();
}
