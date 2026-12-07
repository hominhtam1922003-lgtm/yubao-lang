/**
 * Bộ Phát Âm Thanh Lai (Hybrid MP3-First + Multi-Speaker Neural TTS) (`langSpeech.ts`):
 * 1. Nếu có file MP3 bản xứ (`public/audio/<lang>/manifest.json` hoặc `audioPath`), phát MP3 thật ngay.
 * 2. Nếu phát qua Neural TTS trình duyệt: tự động xếp hạng giọng Natural/Neural tốt nhất VÀ tách giọng
 *    Nam / Nữ / Dẫn chuyện theo tên nhân vật trong Truyện & Radio để hội thoại nghe sống động như 2 người nói!
 */
import type { LangCode } from '../data/lang/langTypes';
import { audioService } from './audioPlayer';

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
const mp3ManifestPending = new Map<string, Promise<Record<string, string> | null>>();
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let speechWatchdog: ReturnType<typeof setTimeout> | null = null;
let speakDelayTimer: ReturnType<typeof setTimeout> | null = null;

function lookupManifestAudio(lang: string, clean: string): string | null {
  const mf = mp3ManifestCache.get(lang);
  if (!mf) return null;
  if (mf[clean]) return mf[clean];
  const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();
  if (stripped && mf[stripped]) return mf[stripped];
  const lowerMap = mp3ManifestLowerCache.get(lang);
  if (lowerMap) {
    return lowerMap.get(clean.toLowerCase()) ?? (stripped ? lowerMap.get(stripped.toLowerCase()) ?? null : null);
  }
  return null;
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
      const res = await fetch(`${base}audio/${lang}/manifest.json`, { cache: 'no-cache' });
      if (!res.ok) {
        mp3ManifestCache.set(lang, null);
        return null;
      }
      const data = (await res.json()) as Record<string, string>;
      mp3ManifestCache.set(lang, data);
      const lower = new Map<string, string>();
      for (const [k, v] of Object.entries(data)) {
        const lk = k.trim().toLowerCase();
        if (!lower.has(lk)) lower.set(lk, v);
        const stripped = lk.replace(/[.!?。！？]+$/g, '').trim();
        if (stripped && !lower.has(stripped)) lower.set(stripped, v);
      }
      mp3ManifestLowerCache.set(lang, lower);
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
  const v = pickBestNeuralVoice(lang, 'default');
  if (!v) return lang === 'en' ? `Mặc định trình duyệt (${getEnglishAccent()})` : 'Mặc định trình duyệt (ja-JP)';
  return `${v.name} (${v.lang})`;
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
  audioService.stop();
  if (speakDelayTimer !== null) {
    clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (speechWatchdog !== null) {
    clearTimeout(speechWatchdog);
    speechWatchdog = null;
  }
  activeUtteranceRef = null;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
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

  // 1. Ưu tiên phát MP3 bản xứ nếu đã có file audio đóng gói (kèm fallback nếu file lỗi)
  if (explicitAudioPath) {
    void audioService.play(explicitAudioPath, rate, onEnd).then((ok) => {
      if (!ok) void playLiveDevTtsOrFallback(lang, clean, rate, onEnd, speakerName);
    });
    return;
  }
  const hitRel = lookupManifestAudio(lang, clean);
  if (hitRel) {
    void audioService.play(hitRel, rate, onEnd).then((ok) => {
      if (!ok) void playLiveDevTtsOrFallback(lang, clean, rate, onEnd, speakerName);
    });
    return;
  }
  if (!mp3ManifestCache.has(lang) && typeof Audio !== 'undefined' && typeof fetch === 'function') {
    void ensureMp3Manifest(lang).then(() => {
      const loadedRel = lookupManifestAudio(lang, clean);
      if (loadedRel) {
        void audioService.play(loadedRel, rate, onEnd).then((ok) => {
          if (!ok) void playLiveDevTtsOrFallback(lang, clean, rate, onEnd, speakerName);
        });
      } else {
        void playLiveDevTtsOrFallback(lang, clean, rate, onEnd, speakerName);
      }
    });
    return;
  }
  void playLiveDevTtsOrFallback(lang, clean, rate, onEnd, speakerName);
}

async function playLiveDevTtsOrFallback(
  lang: LangCode,
  clean: string,
  rate: number,
  onEnd?: () => void,
  speakerName?: string,
): Promise<void> {
  if (import.meta.env?.DEV && typeof Audio !== 'undefined' && typeof window !== 'undefined') {
    const devUrl = `/api/tts?lang=${lang}&text=${encodeURIComponent(clean)}`;
    const ok = await audioService.play(devUrl, rate, onEnd);
    if (ok) return;
  }
  speakLangViaWebSpeech(lang, clean, rate, onEnd, speakerName);
}

function speakLangViaWebSpeech(
  lang: LangCode,
  clean: string,
  rate: number,
  onEnd?: () => void,
  speakerName?: string,
): void {

  // 2. Fallback thông minh: Multi-Speaker Neural Web Speech API (kèm chống GC & watchdog chống treo Chrome)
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
    if (wasBusy) {
      window.speechSynthesis.cancel();
    }
    if (window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
    const bcp47 = lang === 'en' ? getEnglishAccent() : 'ja-JP';
    const role = inferSpeakerRole(speakerName);
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = bcp47;
    u.rate = Math.max(0.55, Math.min(1.25, rate));
    // Điều chỉnh cao độ nhẹ tạo cảm giác 2–3 nhân vật khác nhau tự nhiên trong Truyện/Radio
    u.pitch = role === 'male' ? 0.91 : role === 'female' ? 1.06 : 1.0;
    const best = pickBestNeuralVoice(lang, role);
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
      onEnd?.();
    };
    u.onend = done;
    u.onerror = done;
    if (onEnd) {
      // Watchdog ngăn lỗi treo onend trên Chrome/WebView — nhân theo 1/rate để đọc chậm 0.72x không bao giờ bị cắt giữa câu
      const safeRate = Math.max(0.55, Math.min(1.25, rate));
      speechWatchdog = setTimeout(done, Math.max(8500, Math.min(45000, Math.round((clean.length * 420) / safeRate))));
    }
    // Tránh lỗi Chrome nuốt câu nói khi gọi cancel() + speak() trong cùng 1 tick
    if (wasBusy) {
      speakDelayTimer = setTimeout(() => {
        speakDelayTimer = null;
        if (!ended && activeUtteranceRef === u) {
          window.speechSynthesis.speak(u);
        }
      }, 40);
    } else {
      window.speechSynthesis.speak(u);
    }
  } catch {
    onEnd?.();
  }
}

/**
 * Bộ đọc TTS Tiếng Trung chuẩn chống nuốt âm/cắt câu trên iPadOS Safari & Chrome:
 * - Chọn đúng voice zh-CN tự nhiên tốt nhất
 * - Chống GC thu hồi utterance giữa chừng + trễ 40ms sau cancel()
 * - Hỗ trợ callback onEnd kèm watchdog an toàn theo tốc độ đọc.
 */
export function speakChineseTts(text: string, rate = 1, onEnd?: () => void): void {
  const clean = text.trim();
  if (!clean) {
    onEnd?.();
    return;
  }
  const hitZh = lookupManifestAudio('zh', clean);
  if (hitZh) {
    void audioService.play(hitZh, rate, onEnd).then((ok) => {
      if (!ok) void playLiveZhDevTtsOrFallback(clean, rate, onEnd);
    });
    return;
  }
  if (!mp3ManifestCache.has('zh') && typeof Audio !== 'undefined' && typeof fetch === 'function') {
    void ensureMp3Manifest('zh').then(() => {
      const loadedZh = lookupManifestAudio('zh', clean);
      if (loadedZh) {
        void audioService.play(loadedZh, rate, onEnd).then((ok) => {
          if (!ok) void playLiveZhDevTtsOrFallback(clean, rate, onEnd);
        });
      } else {
        void playLiveZhDevTtsOrFallback(clean, rate, onEnd);
      }
    });
    return;
  }
  void playLiveZhDevTtsOrFallback(clean, rate, onEnd);
}

async function playLiveZhDevTtsOrFallback(clean: string, rate: number, onEnd?: () => void): Promise<void> {
  if (import.meta.env?.DEV && typeof Audio !== 'undefined' && typeof window !== 'undefined') {
    const devUrl = `/api/tts?lang=zh&text=${encodeURIComponent(clean)}`;
    const ok = await audioService.play(devUrl, rate, onEnd);
    if (ok) return;
  }
  speakChineseViaWebSpeech(clean, rate, onEnd);
}

function speakChineseViaWebSpeech(clean: string, rate = 1, onEnd?: () => void): void {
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
    if (wasBusy) synth.cancel();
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
      onEnd?.();
    };
    u.onend = done;
    u.onerror = done;
    if (onEnd) {
      speechWatchdog = setTimeout(done, Math.max(7500, Math.min(40000, Math.round((clean.length * 460) / safeRate))));
    }
    if (wasBusy) {
      speakDelayTimer = setTimeout(() => {
        speakDelayTimer = null;
        if (!ended && activeUtteranceRef === u) {
          synth.speak(u);
        }
      }, 40);
    } else {
      synth.speak(u);
    }
  } catch {
    onEnd?.();
  }
}
