/**
 * Bộ Phát Âm Thanh Lai (Hybrid MP3-First + Multi-Speaker Web Speech TTS) (`langSpeech.ts`):
 * 1. Nếu có file MP3 đóng gói (`public/audio/<lang>/manifest.json` hoặc `audioPath`), phát MP3 thật ngay.
 * 2. Nếu chưa có MP3 đóng gói, tự động rơi về Web Speech API của thiết bị và báo rõ nguồn phát cho UI (DT2-051).
 */
import { CONTENT_VAULT_VER } from '../config/releaseVersion';
import type { LangCode } from '../data/lang/langTypes';
import { audioService } from './audioPlayer';

export type AudioPlaybackSource = 'packaged-mp3' | 'dev-tts' | 'device-tts' | 'pending-manifest';

export interface AudioSourceBadge {
  source: AudioPlaybackSource;
  labelVi: string;
  shortLabelVi: string;
  isPackagedMp3: boolean;
}

export type EnglishAccent = 'en-US' | 'en-GB';
export type SpeakerRole = 'default' | 'female' | 'male' | 'narrator';

const EN_ACCENT_KEY = 'yubao-en-accent-v1';
const JA_FURI_KEY = 'yubao-ja-furigana-v1';

const FEMALE_NAMES = /sakura|lan|yuki|anna|emma|sarah|lisa|mai|linh|vy|nhi|thao|reception|host|staff|teacher|guide|girl|woman|mother|mom|sister/i;
const MALE_NAMES = /kenji|minh|huy|nam|bao|david|tom|john|mike|alex|boss|doctor|guard|tenin|driver|caster|interviewer|man|father|dad|brother/i;

const VOICE_SCORES: Record<string, Record<SpeakerRole, RegExp[]>> = {
  'en-us': {
    default: [/natural/i, /neural/i, /aria/i, /jenny/i, /google us english/i, /samantha/i],
    female: [/aria/i, /jenny/i, /ava/i, /michelle/i, /samantha/i, /zira/i, /google us english/i],
    male: [/guy/i, /andrew/i, /christopher/i, /eric/i, /roger/i, /david/i, /alex/i],
    narrator: [/aria/i, /andrew/i, /natural/i, /google us english/i],
  },
  'en-gb': {
    default: [/natural/i, /neural/i, /sonia/i, /libby/i, /google uk english/i, /daniel/i],
    female: [/sonia/i, /libby/i, /maisie/i, /hazel/i, /google uk english female/i],
    male: [/ryan/i, /thomas/i, /george/i, /daniel/i, /google uk english male/i],
    narrator: [/sonia/i, /ryan/i, /natural/i, /google uk english/i],
  },
  'ja-jp': {
    default: [/natural/i, /neural/i, /nanami/i, /google 日本語/i, /kyoko/i, /haruka/i],
    female: [/nanami/i, /mayu/i, /shiori/i, /kyoko/i, /haruka/i, /google 日本語/i],
    male: [/keita/i, /daichi/i, /naoki/i, /otoya/i, /ichiro/i],
    narrator: [/nanami/i, /keita/i, /natural/i, /google 日本語/i],
  },
};

const mp3ManifestCache = new Map<string, Record<string, string> | null>();
const mp3ManifestLowerCache = new Map<string, Map<string, string>>();
const mp3ManifestCompactCache = new Map<string, Map<string, string>>();
const mp3ManifestPending = new Map<string, Promise<Record<string, string> | null>>();
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let speechWatchdog: ReturnType<typeof setTimeout> | null = null;
let speakDelayTimer: ReturnType<typeof setTimeout> | null = null;
let speechSeq = 0;

function lookupManifestAudio(lang: string, clean: string): string | null {
  const mf = mp3ManifestCache.get(lang);
  if (!mf) return null;
  if (mf[clean]) return mf[clean];
  const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();
  if (stripped && mf[stripped]) return mf[stripped];
  const lowerMap = mp3ManifestLowerCache.get(lang);
  if (lowerMap) {
    const hit = lowerMap.get(clean.toLowerCase()) ?? (stripped ? lowerMap.get(stripped.toLowerCase()) ?? null : null);
    if (hit) return hit;
  }
  const compactMap = mp3ManifestCompactCache.get(lang);
  if (compactMap) {
    const compact = clean.replace(/\s+/g, '').toLowerCase();
    if (compact && compactMap.has(compact)) return compactMap.get(compact)!;
  }
  return null;
}

function hydrateManifestCache(lang: string, data: Record<string, string> | null): void {
  mp3ManifestCache.set(lang, data);
  if (!data) {
    mp3ManifestLowerCache.delete(lang);
    mp3ManifestCompactCache.delete(lang);
    return;
  }
  const lower = new Map<string, string>();
  const compact = new Map<string, string>();
  for (const [k, v] of Object.entries(data)) {
    const lk = k.trim().toLowerCase();
    if (!lower.has(lk)) lower.set(lk, v);
    const stripped = lk.replace(/[.!?。！？]+$/g, '').trim();
    if (stripped && !lower.has(stripped)) lower.set(stripped, v);
    const ck = lk.replace(/\s+/g, '');
    if (ck && !compact.has(ck)) compact.set(ck, v);
  }
  mp3ManifestLowerCache.set(lang, lower);
  mp3ManifestCompactCache.set(lang, compact);
}

/**
 * Nạp trước manifest audio của ngôn ngữ để màn hình hiển thị đúng nguồn âm thanh (DT2-051).
 */
export function preloadLangAudioManifest(lang: LangCode | 'zh'): Promise<Record<string, string> | null> {
  return ensureMp3Manifest(lang);
}

/** Tra đường dẫn MP3 đóng gói (`audio/{lang}/...mp3`) từ manifest đã nạp trong RAM (nếu có). */
export function resolvePackagedAudioPath(lang: LangCode | 'zh', text: string): string | undefined {
  const clean = text.trim();
  if (!clean) return undefined;
  return lookupManifestAudio(lang, clean) ?? undefined;
}

/**
 * Chỉ dùng cho unit test nhằm nạp/xóa nhanh manifest trong bộ nhớ.
 */
export function setLangAudioManifestForTest(lang: string, data: Record<string, string> | null | undefined): void {
  if (data === undefined) {
    mp3ManifestCache.delete(lang);
    mp3ManifestLowerCache.delete(lang);
    return;
  }
  hydrateManifestCache(lang, data);
}

/**
 * Xác định trung thực nguồn phát thực tế của một chuỗi văn bản theo manifest đã nạp (DT2-051):
 * - `'packaged-mp3'`: có file MP3 đóng gói (`explicitAudioPath` hoặc trúng `manifest.json`).
 * - `'device-tts'`: không có MP3 đóng gói → rơi xuống giọng máy Web Speech của thiết bị.
 * - `'pending-manifest'`: manifest chưa nạp xong.
 */
export function resolveLangAudioSource(
  lang: LangCode | 'zh',
  text: string,
  explicitAudioPath?: string,
): AudioPlaybackSource {
  if (explicitAudioPath && explicitAudioPath.trim()) return 'packaged-mp3';
  const clean = text.trim();
  if (!clean) return 'device-tts';
  if (!mp3ManifestCache.has(lang)) return 'pending-manifest';
  return lookupManifestAudio(lang, clean) ? 'packaged-mp3' : 'device-tts';
}

export function getAudioSourceBadge(source: AudioPlaybackSource): AudioSourceBadge {
  if (source === 'packaged-mp3') {
    return {
      source,
      labelVi: 'Nguồn âm thanh: Giọng mẫu chuẩn',
      shortLabelVi: 'Giọng mẫu chuẩn',
      isPackagedMp3: true,
    };
  }
  if (source === 'dev-tts') {
    return {
      source,
      labelVi: 'Nguồn âm thanh: Giọng thử nghiệm (Dev)',
      shortLabelVi: 'Dev TTS',
      isPackagedMp3: false,
    };
  }
  if (source === 'pending-manifest') {
    return {
      source,
      labelVi: 'Âm thanh luyện nghe',
      shortLabelVi: 'Âm thanh mẫu',
      isPackagedMp3: false,
    };
  }
  return {
    source: 'device-tts',
    labelVi: 'Nguồn âm thanh: Giọng đọc thiết bị (TTS)',
    shortLabelVi: 'Giọng thiết bị (TTS)',
    isPackagedMp3: false,
  };
}

export function renderAudioSourceChipHtml(
  lang: LangCode | 'zh',
  text: string,
  explicitAudioPath?: string,
): string {
  const source = resolveLangAudioSource(lang, text, explicitAudioPath);
  const badge = getAudioSourceBadge(source);
  const bg = badge.isPackagedMp3 ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)';
  const color = badge.isPackagedMp3 ? 'var(--ac-brand-text)' : 'var(--ac-muted)';
  const border = badge.isPackagedMp3 ? 'var(--ac-brand)' : 'var(--ac-border)';
  return `<span data-audio-source="${badge.source}" title="${badge.labelVi}" style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;background:${bg};color:${color};border:1px solid ${border};">${badge.shortLabelVi}</span>`;
}

export interface AudioEnvDiagnostics {
  hasSpeechSynthesis: boolean;
  hasVoicesEn: boolean;
  hasVoicesJa: boolean;
  hasSpeechRecognition: boolean;
  hasMicrophoneApi: boolean;
  isSecureContext: boolean;
  warningsVi: string[];
}

export function getAudioEnvironmentDiagnostics(): AudioEnvDiagnostics {
  const hasWin = typeof window !== 'undefined';
  const hasSpeechSynthesis = hasWin && 'speechSynthesis' in window;
  const voices = hasSpeechSynthesis ? window.speechSynthesis.getVoices() : [];
  const hasVoicesEn = voices.some((v) => v.lang.toLowerCase().startsWith('en'));
  const hasVoicesJa = voices.some((v) => v.lang.toLowerCase().startsWith('ja'));
  const hasSpeechRecognition =
    hasWin &&
    (typeof (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition === 'function' ||
      typeof (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition === 'function');
  const isSecureContext = hasWin ? window.isSecureContext !== false : true;
  const hasMicrophoneApi = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  const warningsVi: string[] = [];
  if (!isSecureContext) {
    warningsVi.push('Trang đang chạy HTTP không bảo mật — trình duyệt sẽ chặn Micro cho tới khi mở bằng HTTPS hoặc localhost.');
  }
  if (!hasMicrophoneApi) {
    warningsVi.push('Trình duyệt không cung cấp API Micro (getUserMedia). Bạn vẫn có thể học nghe/đọc/viết bình thường.');
  }
  if (!hasSpeechRecognition) {
    warningsVi.push('Trình duyệt này chưa có nhận dạng giọng nói tự động (như Safari/Firefox) — chế độ Thu WAV tự nghe so sánh sẽ thay thế.');
  }
  if (!hasSpeechSynthesis) {
    warningsVi.push('Trình duyệt không có bộ đọc TTS cục bộ — hãy dùng Chrome/Edge/Safari bản mới để nghe phát âm Anh & Nhật.');
  }

  return {
    hasSpeechSynthesis,
    hasVoicesEn,
    hasVoicesJa,
    hasSpeechRecognition,
    hasMicrophoneApi,
    isSecureContext,
    warningsVi,
  };
}

async function ensureMp3Manifest(lang: string): Promise<Record<string, string> | null> {
  if (mp3ManifestCache.has(lang)) return mp3ManifestCache.get(lang) ?? null;
  const inflight = mp3ManifestPending.get(lang);
  if (inflight) return inflight;
  if (typeof fetch !== 'function') {
    mp3ManifestCache.set(lang, null);
    return null;
  }
  const p = (async () => {
    try {
      const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
      const res = await fetch(`${base}audio/${lang}/manifest.json?v=${encodeURIComponent(CONTENT_VAULT_VER)}`);
      if (!res.ok) {
        mp3ManifestCache.set(lang, null);
        return null;
      }
      const data = (await res.json()) as Record<string, string>;
      hydrateManifestCache(lang, data);
      return data;
    } catch {
      mp3ManifestCache.set(lang, null);
      return null;
    } finally {
      mp3ManifestPending.delete(lang);
    }
  })();
  mp3ManifestPending.set(lang, p);
  return p;
}

export function inferSpeakerRole(speaker?: string): SpeakerRole {
  if (!speaker) return 'default';
  if (FEMALE_NAMES.test(speaker)) return 'female';
  if (MALE_NAMES.test(speaker)) return 'male';
  // Phân tách ổn định theo mã tên nếu không nằm trong danh sách tên quen thuộc
  let h = 0;
  for (let i = 0; i < speaker.length; i++) h = (h * 31 + speaker.charCodeAt(i)) % 97;
  return h % 2 === 0 ? 'female' : 'male';
}

function scoreVoice(v: SpeechSynthesisVoice, bcp47: string, lang: LangCode, role: SpeakerRole): number {
  const vLang = v.lang.toLowerCase().replace('_', '-');
  const target = bcp47.toLowerCase();
  if (!vLang.startsWith(lang)) return -1;

  let score = vLang === target ? 100 : 40;
  const patterns = VOICE_SCORES[target]?.[role] ?? VOICE_SCORES[target]?.default ?? [];
  patterns.forEach((rx, idx) => {
    if (rx.test(v.name)) score += 70 - idx * 7;
  });
  if (/natural|neural/i.test(v.name)) score += 24;
  if (/online/i.test(v.name)) score += 14;
  return score;
}

export function pickBestNeuralVoice(lang: LangCode, role: SpeakerRole = 'default'): SpeechSynthesisVoice | null {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const bcp47 = lang === 'en' ? getEnglishAccent() : 'ja-JP';
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -1;
    for (const v of voices) {
      const s = scoreVoice(v, bcp47, lang, role);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  } catch {
    return null;
  }
}

export function getActiveVoiceLabel(lang: LangCode): string {
  const accentLabel = getEnglishAccent() === 'en-GB' ? 'Anh–Anh' : 'Anh–Mỹ';
  const v = pickBestNeuralVoice(lang, 'default');
  if (!v) {
    return lang === 'en'
      ? `Giọng mặc định trình duyệt (${accentLabel})`
      : 'Giọng mặc định trình duyệt (Tiếng Nhật)';
  }
  const cleanName = v.name
    .replace(/\s*\(?\b(?:en[-_](?:US|GB)|ja[-_]JP)\b\)?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const displayName = cleanName || (lang === 'en' ? 'Giọng đọc mẫu' : 'Giọng đọc tiếng Nhật');
  return lang === 'en' ? `${displayName} (${accentLabel})` : `${displayName} (Tiếng Nhật)`;
}

export function getEnglishAccent(): EnglishAccent {
  try {
    return localStorage.getItem(EN_ACCENT_KEY) === 'en-GB' ? 'en-GB' : 'en-US';
  } catch {
    return 'en-US';
  }
}

export function setEnglishAccent(accent: EnglishAccent): void {
  try {
    localStorage.setItem(EN_ACCENT_KEY, accent);
  } catch {
    // ignore
  }
}

export function getJapaneseFuriganaEnabled(): boolean {
  try {
    return localStorage.getItem(JA_FURI_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setJapaneseFuriganaEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(JA_FURI_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function stopLangSpeech(): void {
  speechSeq += 1;
  audioService.stop();
  if (speakDelayTimer !== null) {
    clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (speechWatchdog !== null) {
    clearTimeout(speechWatchdog);
    speechWatchdog = null;
  }
  if (activeUtteranceRef) {
    try {
      activeUtteranceRef.onend = null;
      activeUtteranceRef.onerror = null;
    } catch {
      // ignore
    }
    activeUtteranceRef = null;
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause?.();
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function speakLangText(
  lang: LangCode,
  text: string,
  rate = 1,
  onEnd?: () => void,
  speakerName?: string,
  explicitAudioPath?: string,
): void {
  const clean = text.trim();
  if (!clean) {
    onEnd?.();
    return;
  }

  // Cụm C (P0): Cắt sạch toàn bộ clip/hàng đợi cũ ngay khi phát mục mới, gắn token speechSeq chống rơi TTS từ clip cũ
  stopLangSpeech();
  const mySeq = speechSeq;

  const playOrFallback = (relPath: string) => {
    void audioService.playDetailed(relPath, { rate, onEnd, callOnEndOnFailure: false }).then((res) => {
      if (mySeq !== speechSeq) return;
      if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
        void playLiveDevTtsOrFallback(lang, clean, rate, mySeq, onEnd, speakerName);
      }
    });
  };

  if (explicitAudioPath) {
    playOrFallback(explicitAudioPath);
    return;
  }
  const hitRel = lookupManifestAudio(lang, clean);
  if (hitRel) {
    playOrFallback(hitRel);
    return;
  }
  if (!mp3ManifestCache.has(lang) && typeof Audio !== 'undefined' && typeof fetch === 'function') {
    void ensureMp3Manifest(lang).then(() => {
      if (mySeq !== speechSeq) return;
      const loadedRel = lookupManifestAudio(lang, clean);
      if (loadedRel) {
        playOrFallback(loadedRel);
      } else {
        void playLiveDevTtsOrFallback(lang, clean, rate, mySeq, onEnd, speakerName);
      }
    });
    return;
  }
  void playLiveDevTtsOrFallback(lang, clean, rate, mySeq, onEnd, speakerName);
}

async function playLiveDevTtsOrFallback(
  lang: LangCode,
  clean: string,
  rate: number,
  mySeq: number,
  onEnd?: () => void,
  speakerName?: string,
): Promise<void> {
  if (mySeq !== speechSeq) return;
  if (import.meta.env?.DEV && typeof Audio !== 'undefined' && typeof window !== 'undefined') {
    const devUrl = `/api/tts?lang=${lang}&text=${encodeURIComponent(clean)}`;
    const res = await audioService.playDetailed(devUrl, { rate, onEnd, callOnEndOnFailure: false });
    if (mySeq !== speechSeq || res.ok || res.reason === 'superseded' || res.reason === 'autoplay-blocked') return;
  }
  speakLangViaWebSpeech(lang, clean, rate, mySeq, onEnd, speakerName);
}

function speakLangViaWebSpeech(
  lang: LangCode,
  clean: string,
  rate: number,
  mySeq: number,
  onEnd?: () => void,
  speakerName?: string,
): void {
  if (mySeq !== speechSeq) return;
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    audioService.stop();
    if (speakDelayTimer !== null) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
    if (speechWatchdog !== null) {
      clearTimeout(speechWatchdog);
      speechWatchdog = null;
    }
    const wasBusy = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
    const bcp47 = lang === 'en' ? getEnglishAccent() : 'ja-JP';
    const role = inferSpeakerRole(speakerName);
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const best = pickBestNeuralVoice(lang, role);
    if (voices.length > 0 && !best) {
      // B3: Không để giọng hệ điều hành sai ngôn ngữ (vd tiếng Anh) đọc văn bản tiếng Nhật/Anh lệch hệ
      if (mySeq === speechSeq) onEnd?.();
      return;
    }
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = bcp47;
    u.rate = Math.max(0.55, Math.min(1.25, rate));
    u.pitch = role === 'male' ? 0.91 : role === 'female' ? 1.06 : 1.0;
    if (best) u.voice = best;
    activeUtteranceRef = u;

    let ended = false;
    const done = () => {
      if (ended) return;
      ended = true;
      if (speechWatchdog !== null) {
        clearTimeout(speechWatchdog);
        speechWatchdog = null;
      }
      if (activeUtteranceRef === u) activeUtteranceRef = null;
      if (mySeq === speechSeq) onEnd?.();
    };
    u.onend = done;
    u.onerror = done;
    if (onEnd) {
      const safeRate = Math.max(0.55, Math.min(1.25, rate));
      speechWatchdog = setTimeout(done, Math.max(8500, Math.min(45000, Math.round((clean.length * 420) / safeRate))));
    }
    if (wasBusy) {
      speakDelayTimer = setTimeout(() => {
        speakDelayTimer = null;
        if (!ended && mySeq === speechSeq && activeUtteranceRef === u) {
          window.speechSynthesis.speak(u);
        }
      }, 40);
    } else {
      window.speechSynthesis.speak(u);
    }
  } catch {
    if (mySeq === speechSeq) onEnd?.();
  }
}

export function speakChineseTts(text: string, rate = 1, onEnd?: () => void): void {
  const clean = text.trim();
  if (!clean) {
    onEnd?.();
    return;
  }
  stopLangSpeech();
  const mySeq = speechSeq;

  const playZhOrFallback = (relPath: string) => {
    void audioService.playDetailed(relPath, { rate, onEnd, callOnEndOnFailure: false }).then((res) => {
      if (mySeq !== speechSeq) return;
      if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
        void playLiveZhDevTtsOrFallback(clean, rate, mySeq, onEnd);
      }
    });
  };

  const hitZh = lookupManifestAudio('zh', clean);
  if (hitZh) {
    playZhOrFallback(hitZh);
    return;
  }
  if (!mp3ManifestCache.has('zh') && typeof Audio !== 'undefined' && typeof fetch === 'function') {
    void ensureMp3Manifest('zh').then(() => {
      if (mySeq !== speechSeq) return;
      const loadedZh = lookupManifestAudio('zh', clean);
      if (loadedZh) {
        playZhOrFallback(loadedZh);
      } else {
        void playLiveZhDevTtsOrFallback(clean, rate, mySeq, onEnd);
      }
    });
    return;
  }
  void playLiveZhDevTtsOrFallback(clean, rate, mySeq, onEnd);
}

async function playLiveZhDevTtsOrFallback(
  clean: string,
  rate: number,
  mySeq: number,
  onEnd?: () => void,
): Promise<void> {
  if (mySeq !== speechSeq) return;
  if (import.meta.env?.DEV && typeof Audio !== 'undefined' && typeof window !== 'undefined') {
    const devUrl = `/api/tts?lang=zh&text=${encodeURIComponent(clean)}`;
    const res = await audioService.playDetailed(devUrl, { rate, onEnd, callOnEndOnFailure: false });
    if (mySeq !== speechSeq || res.ok || res.reason === 'superseded' || res.reason === 'autoplay-blocked') return;
  }
  speakChineseViaWebSpeech(clean, rate, mySeq, onEnd);
}

function speakChineseViaWebSpeech(clean: string, rate = 1, mySeq: number, onEnd?: () => void): void {
  if (mySeq !== speechSeq) return;
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    audioService.stop();
    if (speakDelayTimer !== null) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
    if (speechWatchdog !== null) {
      clearTimeout(speechWatchdog);
      speechWatchdog = null;
    }
    const synth = window.speechSynthesis;
    const wasBusy = Boolean(synth.speaking || synth.pending);
    synth.cancel();
    if (synth.paused) {
      try {
        synth.resume();
      } catch {
        // ignore
      }
    }
    const safeRate = Math.max(0.55, Math.min(1.25, rate));
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'zh-CN';
    u.rate = safeRate;
    const voices = synth.getVoices ? synth.getVoices() : [];
    const zhVoice =
      voices.find((v) => /zh[-_]?CN/i.test(v.lang) && /Ting|Xiaoxiao|Google|Meijia|Sinji|Natural|Online/i.test(v.name)) ??
      voices.find((v) => /zh[-_]?CN/i.test(v.lang)) ??
      voices.find((v) => /^zh/i.test(v.lang));
    if (voices.length > 0 && !zhVoice) {
      // B3: Không để giọng tiếng Anh đọc chữ Hán khi thiết bị thiếu gói giọng zh-CN
      if (mySeq === speechSeq) onEnd?.();
      return;
    }
    if (zhVoice) u.voice = zhVoice;
    activeUtteranceRef = u;

    let ended = false;
    const done = () => {
      if (ended) return;
      ended = true;
      if (speechWatchdog !== null) {
        clearTimeout(speechWatchdog);
        speechWatchdog = null;
      }
      if (activeUtteranceRef === u) activeUtteranceRef = null;
      if (mySeq === speechSeq) onEnd?.();
    };
    u.onend = done;
    u.onerror = done;
    if (onEnd) {
      speechWatchdog = setTimeout(done, Math.max(7500, Math.min(40000, Math.round((clean.length * 460) / safeRate))));
    }
    if (wasBusy) {
      speakDelayTimer = setTimeout(() => {
        speakDelayTimer = null;
        if (!ended && mySeq === speechSeq && activeUtteranceRef === u) {
          synth.speak(u);
        }
      }, 40);
    } else {
      synth.speak(u);
    }
  } catch {
    if (mySeq === speechSeq) onEnd?.();
  }
}
