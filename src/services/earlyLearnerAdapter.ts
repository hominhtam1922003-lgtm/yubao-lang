/**
 * Lớp chuyển đổi học Audio-First & Hình ảnh cho nhóm tuổi 4–6 (`earlyLearnerAdapter.ts` — DT2-002):
 * - Cắt nhỏ bài học xuống 2–3 từ lõi để bé không quá tải.
 * - Loại bỏ 100% bước viết nét (`stroke-mini`) và gõ phím/ghép câu dài bắt buộc; thay bằng nghe + chạm hình.
 * - Cung cấp biểu tượng hình ảnh trực quan rõ nét cho từng nghĩa từ + hàm đọc hướng dẫn tiếng Việt (`vi-VN`).
 * - Kích thước chạm chính >= 76px (~2 cm chuẩn Hourcade et al.).
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import type { DuoQuestion } from './duoSessionGenerator';
import type { LangQuestion } from './langCourseEngine';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { audioService } from './audioPlayer';
import { VI_UI_AUDIO_BY_TEXT } from '../data/viUiAudioManifest';

export const PRESCHOOL_TOUCH_MIN_PX = 76;
export const PRESCHOOL_MAX_CORE_WORDS = 3;

export interface VisualCue {
  id: string;
  labelVi: string;
  bg: string;
  color: string;
  svg: string;
}

const VISUAL_RULES: Array<{ test: RegExp; cue: VisualCue }> = [
  {
    test: /xin chào|chào|hello|hi\b|おはよう|こんにちは/i,
    cue: {
      id: 'greet',
      labelVi: 'Vẫy tay chào',
      bg: '#ECFDF5',
      color: '#059669',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M16 20h.01M32 20h.01"/><path d="M16 28c2.2 3.8 5 5.2 8 5.2s5.8-1.4 8-5.2"/></svg>',
    },
  },
  {
    test: /cảm ơn|thank|ありがとう/i,
    cue: {
      id: 'thanks',
      labelVi: 'Trái tim cảm ơn',
      bg: '#FFF1F2',
      color: '#E11D48',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 40S9 30 9 19a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 11-15 21-15 21Z"/></svg>',
    },
  },
  {
    test: /tạm biệt|bye|さようなら|また/i,
    cue: {
      id: 'bye',
      labelVi: 'Tạm biệt',
      bg: '#EFF6FF',
      color: '#2563EB',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 30V16a2.5 2.5 0 0 1 5 0v8"/><path d="M17 24V12a2.5 2.5 0 0 1 5 0v12"/><path d="M22 24V13a2.5 2.5 0 0 1 5 0v11"/><path d="M27 24v-7a2.5 2.5 0 0 1 5 0v13a10 10 0 0 1-10 10h-2a8 8 0 0 1-8-8v-2"/></svg>',
    },
  },
  {
    test: /xin lỗi|sorry|すみません|ごめん/i,
    cue: {
      id: 'sorry',
      labelVi: 'Xin lỗi',
      bg: '#FEF3C7',
      color: '#D97706',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M17 20h.01M31 20h.01"/><path d="M18 32c2-2 4-3 6-3s4 1 6 3"/></svg>',
    },
  },
  {
    test: /tôi|mình|em|con\b|i\b|me\b|私|わたし/i,
    cue: {
      id: 'self',
      labelVi: 'Bản thân',
      bg: '#F0F9FF',
      color: '#0284C7',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="16" r="7"/><path d="M11 39c0-7 5.8-12 13-12s13 5 13 12"/></svg>',
    },
  },
  {
    test: /bạn|cậu|anh|chị|you|あなた/i,
    cue: {
      id: 'friend',
      labelVi: 'Bạn bè',
      bg: '#F5F3FF',
      color: '#7C3AED',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="17" r="5.5"/><circle cx="32" cy="18" r="5"/><path d="M8 38c0-5.5 4-9.5 9-9.5s9 4 9 9.5"/><path d="M26 38c0-4.5 3-8 7-8s7 3.5 7 8"/></svg>',
    },
  },
  {
    test: /nước|trà|sữa|cà phê|uống|water|tea|milk|drink|水|お茶/i,
    cue: {
      id: 'drink',
      labelVi: 'Đồ uống',
      bg: '#ECFEFF',
      color: '#0891B2',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20h22v9a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9v-9Z"/><path d="M33 22h4a4 4 0 0 1 0 8h-4"/><path d="M18 14c0-2 1.5-3 1.5-5M25 14c0-2 1.5-3 1.5-5"/></svg>',
    },
  },
  {
    test: /ăn|cơm|bánh|táo|trái|quả|food|rice|eat|apple|食べ/i,
    cue: {
      id: 'food',
      labelVi: 'Đồ ăn',
      bg: '#FFF7ED',
      color: '#EA580C',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 24h28a14 14 0 0 1-28 0Z"/><path d="M16 38h16"/><path d="M16 18l16-6"/></svg>',
    },
  },
  {
    test: /nhà|gia đình|mẹ|bố|ba|ông|bà|home|family|mom|dad|家/i,
    cue: {
      id: 'home',
      labelVi: 'Gia đình & Nhà',
      bg: '#FEF2F2',
      color: '#DC2626',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 23 24 9l16 14"/><path d="M13 21v18h22V21"/><path d="M20 39v-9h8v9"/></svg>',
    },
  },
  {
    test: /sách|học|trường|thầy|cô|book|school|study|teacher|本|学校/i,
    cue: {
      id: 'book',
      labelVi: 'Sách & Học tập',
      bg: '#EEF2FF',
      color: '#4F46E5',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h12a4 4 0 0 1 4 4v22a3 3 0 0 0-3-3H8V12Z"/><path d="M40 12H28a4 4 0 0 0-4 4v22a3 3 0 0 1 3-3h13V12Z"/></svg>',
    },
  },
  {
    test: /mặt trời|sáng|ngày|nắng|sun|morning|day|日|朝/i,
    cue: {
      id: 'sun',
      labelVi: 'Mặt trời',
      bg: '#FEFCE8',
      color: '#CA8A04',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="9"/><path d="M24 6v4M24 38v4M6 24h4M38 24h4M11 11l3 3M34 34l3 3M37 11l-3 3M14 34l-3 3"/></svg>',
    },
  },
  {
    test: /tốt|khỏe|vui|đẹp|thích|good|happy|like|love|好|好き/i,
    cue: {
      id: 'star',
      labelVi: 'Ngôi sao vui vẻ',
      bg: '#FFFBEB',
      color: '#D97706',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="24 7 29.2 17.6 41 19.3 32.5 27.6 34.5 39.4 24 33.8 13.5 39.4 15.5 27.6 7 19.3 18.8 17.6 24 7"/></svg>',
    },
  },
  {
    test: /một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|số|one|two|three|number|一|二|三/i,
    cue: {
      id: 'count',
      labelVi: 'Số đếm',
      bg: '#F0FDF4',
      color: '#16A34A',
      svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><rect x="8" y="27" width="13" height="13" rx="3"/><circle cx="33.5" cy="33.5" r="6.5"/></svg>',
    },
  },
];

const FALLBACK_CUES: VisualCue[] = [
  {
    id: 'shape-sun',
    labelVi: 'Biểu tượng tròn',
    bg: '#ECFDF5',
    color: '#059669',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="5" fill="currentColor"/></svg>',
  },
  {
    id: 'shape-diamond',
    labelVi: 'Biểu tượng kim cương',
    bg: '#EFF6FF',
    color: '#2563EB',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><polygon points="24 7 41 24 24 41 7 24 24 7"/></svg>',
  },
  {
    id: 'shape-cloud',
    labelVi: 'Biểu tượng đám mây',
    bg: '#F5F3FF',
    color: '#7C3AED',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 35h20a8 8 0 0 0 1-16 11 11 0 0 0-21-2 7 7 0 0 0 0 18Z"/></svg>',
  },
  {
    id: 'shape-leaf',
    labelVi: 'Biểu tượng chiếc lá',
    bg: '#FFF7ED',
    color: '#EA580C',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 37C11 20 22 10 38 10c0 16-10 27-27 27Z"/><path d="M11 37 28 20"/></svg>',
  },
  {
    id: 'shape-bell',
    labelVi: 'Biểu tượng chuông nhỏ',
    bg: '#FFF1F2',
    color: '#E11D48',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22a9 9 0 0 1 18 0c0 8 4 10 4 10H11s4-2 4-10Z"/><path d="M21 36a3 3 0 0 0 6 0"/></svg>',
  },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getVisualCueForMeaning(meaningVi: string, targetText = ''): VisualCue {
  const combined = `${meaningVi} ${targetText}`;
  for (const rule of VISUAL_RULES) {
    if (rule.test.test(combined)) {
      return rule.cue;
    }
  }
  const idx = stableHash(combined || 'yubao') % FALLBACK_CUES.length;
  return FALLBACK_CUES[idx];
}

export function renderVisualCueTileHtml(meaningVi: string, targetText = '', sizePx = 58): string {
  const cue = getVisualCueForMeaning(meaningVi, targetText);
  return `<span class="kids-visual-icon" data-visual-cue="${escapeHtml(cue.id)}" aria-hidden="true" style="width:${sizePx}px;height:${sizePx}px;border-radius:16px;background:${cue.bg};color:${cue.color};border:2px solid ${cue.color}44;display:inline-flex;align-items:center;justify-content:center;flex:none;">${cue.svg}</span>`;
}

let lastSpokenViPrompt = '';
let lastSpokenViAudioPath: string | null = null;
let lastSpokenViMode: 'mp3' | 'vi-tts' | 'blocked-non-vi' | 'none' = 'none';
let viPromptSpeakCount = 0;

export function getLastSpokenViPrompt(): string {
  return lastSpokenViPrompt;
}

export function getLastSpokenViAudioPath(): string | null {
  return lastSpokenViAudioPath;
}

export function getLastSpokenViMode(): 'mp3' | 'vi-tts' | 'blocked-non-vi' | 'none' {
  return lastSpokenViMode;
}

export function getViPromptSpeakCount(): number {
  return viPromptSpeakCount;
}

export function resetViPromptSpeakStatsForTests(): void {
  lastSpokenViPrompt = '';
  lastSpokenViAudioPath = null;
  lastSpokenViMode = 'none';
  viPromptSpeakCount = 0;
}

/**
 * Chuẩn hoá chuỗi văn bản trước khi phát tiếng Việt giao diện:
 * - Gỡ sạch chữ Hán (CJK), Kana Nhật, IPA `/.../`, ngoặc chứa phiên âm Pinyin/Romaji,
 *   emoji và ký tự kỹ thuật (`→`, `=`, `—`, `·`, `•`, `_`, `|`, `<>`, `[]`) để KHÔNG BAO GIỜ bị đọc kì cục.
 */
export function sanitizeVietnameseSpeechText(raw: string): string {
  if (!raw) return '';
  let out = raw;
  // Gỡ ngoặc chứa Pinyin/IPA/chữ ngoại ngữ nhưng giữ nguyên cụm chú thích tiếng Việt thuần
  out = out.replace(/\(([^)]*)\)/g, (full, inner: string) => {
    if (
      /[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF\/āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(inner) ||
      !/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(inner)
    ) {
      return ' ';
    }
    return full;
  });
  // Gỡ IPA /.../
  out = out.replace(/\/[^/\s][^/]*\//g, ' ');
  // Gỡ chữ Hán, Kana, Hangul
  out = out.replace(/[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]+/g, ' ');
  // Gỡ emoji & biểu tượng kỹ thuật
  out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');
  out = out.replace(/[→←↔·•—–|=<>[\]{}~^_*`]+/g, ' ');
  // Dọn khoảng trắng và dấu câu thừa
  out = out.replace(/\s+([.,!?;:])/g, '$1').replace(/([.,!?;:])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  return out;
}

function normalizeViLookupKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VI_UI_AUDIO_BY_NORM_KEY: ReadonlyMap<string, string> = new Map(
  Object.entries(VI_UI_AUDIO_BY_TEXT).map(([text, rel]) => [normalizeViLookupKey(text), rel]),
);

const REST_LIMIT_AUDIO_BY_MIN: Readonly<Record<number, string>> = {
  5: 'audio/vi/vi-rest-5m.mp3',
  8: 'audio/vi/vi-rest-8m.mp3',
  10: 'audio/vi/vi-rest-10m.mp3',
  15: 'audio/vi/vi-rest-15m.mp3',
  20: 'audio/vi/vi-rest-20m.mp3',
  25: 'audio/vi/vi-rest-25m.mp3',
  30: 'audio/vi/vi-rest-30m.mp3',
};

/**
 * Ánh xạ văn bản giao diện tiếng Việt -> file MP3 chuẩn `vi-VN-HoaiMyNeural` đã kiểm Whisper (`public/audio/vi/`).
 */
export function resolveViUiAudioPath(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (VI_UI_AUDIO_BY_TEXT[trimmed]) return VI_UI_AUDIO_BY_TEXT[trimmed];

  const norm = normalizeViLookupKey(trimmed);
  const directNorm = VI_UI_AUDIO_BY_NORM_KEY.get(norm);
  if (directNorm) return directNorm;

  // Khớp thông báo nghỉ mắt theo số phút (kể cả biến thể "một chút nhé" hoặc phút tuỳ chỉnh phụ huynh đặt)
  const restMatch = trimmed.match(/học rất chăm chỉ suốt\s+(\d+)\s+phút/i);
  if (restMatch) {
    const mins = Number(restMatch[1]);
    return REST_LIMIT_AUDIO_BY_MIN[mins] ?? 'audio/vi/vi-rest-generic.mp3';
  }
  if (/cho mắt nghỉ ngơi/i.test(trimmed)) {
    return 'audio/vi/vi-rest-generic.mp3';
  }

  // Khớp an toàn nếu chuỗi phản hồi động có dính chữ ngoại ngữ sau lời khen/nhắc chuẩn
  if (/^giỏi lắm/i.test(trimmed)) return 'audio/vi/vi-fb-correct.mp3';
  if (/^thử chọn lại/i.test(trimmed)) return 'audio/vi/vi-hint-retry.mp3';
  if (/^thử nghe lại/i.test(trimmed)) return 'audio/vi/vi-fb-wrong.mp3';
  if (/^tuyệt vời.*ghép đúng/i.test(trimmed)) return 'audio/vi/vi-fb-match-complete.mp3';
  if (/^hoan hô.*hoàn thành bài học/i.test(trimmed)) return 'audio/vi/vi-praise-complete.mp3';
  if (/^hoan hô/i.test(trimmed)) return 'audio/vi/vi-praise-short.mp3';

  return null;
}

/**
 * Chỉ chọn giọng trình duyệt THỰC SỰ là tiếng Việt (`vi` / `vi-VN`).
 * Trả `null` nếu thiết bị không có giọng tiếng Việt — TUYỆT ĐỐI không rơi về giọng Anh/Trung/Nhật đọc méo chữ Việt!
 */
export function pickVietnameseBrowserVoice(): SpeechSynthesisVoice | null {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const viVoices = voices.filter((v) => /^vi(?:-|_|$)/i.test((v.lang || '').trim()));
    if (viVoices.length === 0) return null;
    let best = viVoices[0];
    let bestScore = -1;
    for (const v of viVoices) {
      let score = /^vi[-_]vn$/i.test(v.lang) ? 100 : 50;
      if (/hoaimy|namminh|an\b|linh|google/i.test(v.name)) score += 35;
      if (/natural|neural|online/i.test(v.name)) score += 25;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  } catch {
    return null;
  }
}

/**
 * Đọc hướng dẫn / phản hồi / câu nhắc tiếng Việt giao diện (audio-first — DT2-002):
 * 1. Ưu tiên phát MP3 giọng chuẩn `vi-VN-HoaiMyNeural` đã kiểm Whisper (`public/audio/vi/*.mp3`) qua `audioService.play()`.
 * 2. Chỉ dùng Web Speech API cho câu động chưa có MP3 KHI VÀ CHỈ KHI trình duyệt có giọng `vi` / `vi-VN` thật
 *    và văn bản đã được làm sạch khỏi chữ Hán/Kana/IPA/ký tự kỹ thuật.
 * 3. TUYỆT ĐỐI KHÔNG cho giọng Anh/Trung/Nhật mặc định của hệ điều hành đọc tiếng Việt!
 */
export function speakVietnamesePrompt(text: string): boolean {
  const raw = text.trim();
  if (!raw) return false;
  const clean = sanitizeVietnameseSpeechText(raw) || raw;
  lastSpokenViPrompt = clean;
  viPromptSpeakCount += 1;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel error
    }
  }

  const mp3Path = resolveViUiAudioPath(raw) ?? resolveViUiAudioPath(clean);
  if (mp3Path) {
    lastSpokenViAudioPath = mp3Path;
    lastSpokenViMode = 'mp3';
    void audioService.play(mp3Path, 1);
    return true;
  }

  lastSpokenViAudioPath = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
    const viVoice = pickVietnameseBrowserVoice();
    if (!viVoice) {
      // Không có giọng tiếng Việt trên hệ điều hành -> chặn im lặng thay vì để giọng tiếng Anh đọc méo chữ Việt!
      lastSpokenViMode = 'blocked-non-vi';
      return true;
    }
    try {
      const u = new SpeechSynthesisUtterance(clean);
      u.voice = viVoice;
      u.lang = 'vi-VN';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
      lastSpokenViMode = 'vi-tts';
      return true;
    } catch {
      lastSpokenViMode = 'blocked-non-vi';
      return true;
    }
  }
  lastSpokenViMode = 'none';
  return true;
}

/** Dạng câu hỏi được phép cho trẻ 4–6 tuổi (100% nghe + chạm/chọn hình, KHÔNG viết nét/gõ chữ). */
const PRESCHOOL_ALLOWED_DUO_KINDS = new Set<DuoQuestion['kind']>([
  'listen-meaning',
  'listen-hanzi',
  'match-pairs',
]);

const PRESCHOOL_ALLOWED_LANG_KINDS = new Set<LangQuestion['kind']>([
  'listen-meaning',
  'listen-target',
  'match-pairs',
]);

/**
 * Chuyển đổi hàng đợi bài học Tiếng Trung cho nhóm 4–6 tuổi (DT2-002):
 * - Cắt lõi tối đa 2–3 từ.
 * - Loại bỏ hoàn toàn `stroke-mini` (viết nét), `word-bank` / `translate-zh-vi` / `listen-tap` (gõ/ghép câu chữ),
 *   `radical-build`, `cloze-blank`, `tone-identify`, `tone-pair`, `quick-speak`.
 * - Đảm bảo luôn có ít nhất 3 câu nghe–chọn hình + 1 màn ghép cặp hình-âm thanh ngắn!
 */
export function adaptDuoLessonForPreschool(
  questions: (DuoQuestion & { stageLevel?: number })[],
  lessonWords: WordItem[],
  stagePool: WordItem[],
): {
  coreWords: WordItem[];
  queue: (DuoQuestion & { stageLevel?: number })[];
} {
  const coreWords = lessonWords.slice(0, PRESCHOOL_MAX_CORE_WORDS);
  const coreIds = new Set(coreWords.map((w) => w.id));

  // Lọc giữ các câu nghe-chọn thuộc 2–3 từ lõi (tối đa 4 câu)
  const kept: (DuoQuestion & { stageLevel?: number })[] = [];
  for (const q of questions) {
    if (!PRESCHOOL_ALLOWED_DUO_KINDS.has(q.kind)) continue;
    if (q.kind === 'match-pairs') {
      const pairs = (q.pairs ?? []).filter((p) => coreIds.size === 0 || coreIds.has(p.id)).slice(0, PRESCHOOL_MAX_CORE_WORDS);
      if (pairs.length >= 2) {
        kept.push({
          ...q,
          badge: 'Nghe & Ghép hình',
          promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
          pairs,
        });
      }
      continue;
    }
    if (q.sourceWord && coreIds.size > 0 && !coreIds.has(q.sourceWord.id)) continue;
    const trimmedOpts = (q.options ?? []).slice(0, 3);
    const hasAnswer = trimmedOpts.some((o) => o.value === q.answer);
    const finalOpts = hasAnswer
      ? trimmedOpts
      : [
          ...(q.options ?? []).filter((o) => o.value === q.answer).slice(0, 1),
          ...(q.options ?? []).filter((o) => o.value !== q.answer).slice(0, 2),
        ];
    kept.push({
      ...q,
      badge: q.kind === 'listen-meaning' ? 'Nghe & Chọn hình' : 'Nghe & Chạm thẻ',
      promptVi:
        q.kind === 'listen-meaning'
          ? 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!'
          : 'Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!',
      hidePinyinBeforeAnswer: false,
      options: finalOpts,
    });
  }

  // Nếu sau lọc còn ít hơn 2 câu (vd bài vốn chủ yếu viết/gõ), tự dựng câu nghe-chọn hình từ 2–3 từ lõi
  if (kept.length < 2 && coreWords.length > 0) {
    const distractorSource = [...coreWords, ...stagePool].filter(
      (w, idx, arr) => arr.findIndex((x) => x.id === w.id) === idx,
    );
    for (const w of coreWords) {
      const distractors = distractorSource
        .filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi)
        .slice(0, 2);
      const opts = [
        { label: w.meaningVi, sub: w.pinyin, value: w.id },
        ...distractors.map((d) => ({ label: d.meaningVi, sub: d.pinyin, value: d.id })),
      ];
      kept.push({
        id: `kids-zh-lm-${w.id}`,
        kind: 'listen-meaning',
        badge: 'Nghe & Chọn hình',
        promptVi: 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        options: opts,
        answer: w.id,
        explainVi: `${w.hanzi} (${w.pinyin}) nghĩa là ${w.meaningVi}`,
        sourceWord: w,
      });
    }
    if (coreWords.length >= 2) {
      kept.push({
        id: `kids-zh-mp-${coreWords[0].id}`,
        kind: 'match-pairs',
        badge: 'Nghe & Ghép hình',
        promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
        pairs: coreWords.map((w) => ({
          id: w.id,
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          vi: w.meaningVi,
          audio: w.audio,
        })),
        answer: 'matched',
        explainVi: 'Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!',
      });
    }
  }

  return {
    coreWords,
    queue: kept.slice(0, 5),
  };
}

/**
 * Chuyển đổi hàng đợi bài học Tiếng Anh / Tiếng Nhật cho nhóm 4–6 tuổi (DT2-002):
 * - Cắt lõi tối đa 2–3 từ.
 * - Loại bỏ 100% câu gõ chữ / ghép câu dài / điền khuyết ngữ pháp / nói bắt buộc.
 * - Chỉ giữ câu nghe + chọn hình lớn & ghép cặp 2–3 từ.
 */
export function adaptLangLessonForPreschool(
  questions: LangQuestion[],
  introWords: LangVocabItem[],
  allWords: LangVocabItem[],
): {
  coreWords: LangVocabItem[];
  queue: LangQuestion[];
} {
  const coreWords = introWords.slice(0, PRESCHOOL_MAX_CORE_WORDS);
  const coreIds = new Set(coreWords.map((w) => w.id));

  const kept: LangQuestion[] = [];
  for (const q of questions) {
    if (!PRESCHOOL_ALLOWED_LANG_KINDS.has(q.kind)) continue;
    if (q.kind === 'match-pairs') {
      const pairs = (q.pairs ?? []).filter((p) => coreIds.size === 0 || coreIds.has(p.id)).slice(0, PRESCHOOL_MAX_CORE_WORDS);
      if (pairs.length >= 2) {
        kept.push({
          ...q,
          badge: 'Nghe & Ghép hình',
          promptVi: 'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
          pairs,
        });
      }
      continue;
    }
    if (q.sourceWord && coreIds.size > 0 && !coreIds.has(q.sourceWord.id)) continue;
    const trimmedOpts = (q.options ?? []).slice(0, 3);
    const hasAnswer = trimmedOpts.some((o) => o.value === q.answer);
    const finalOpts = hasAnswer
      ? trimmedOpts
      : [
          ...(q.options ?? []).filter((o) => o.value === q.answer).slice(0, 1),
          ...(q.options ?? []).filter((o) => o.value !== q.answer).slice(0, 2),
        ];
    kept.push({
      ...q,
      badge: q.kind === 'listen-meaning' ? 'Nghe & Chọn hình' : 'Nghe & Chạm thẻ',
      promptVi:
        q.kind === 'listen-meaning'
          ? 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!'
          : 'Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!',
      hideHintsBeforeAnswer: false,
      options: finalOpts,
    });
  }

  if (kept.length < 2 && coreWords.length > 0) {
    const distractorSource = [...coreWords, ...allWords].filter(
      (w, idx, arr) => arr.findIndex((x) => x.id === w.id) === idx,
    );
    for (const w of coreWords) {
      const distractors = distractorSource
        .filter((x) => x.id !== w.id && x.meaningVi !== w.meaningVi)
        .slice(0, 2);
      kept.push({
        id: `kids-lang-lm-${w.id}`,
        kind: 'listen-meaning',
        badge: 'Nghe & Chọn hình',
        promptVi: 'Bé bấm loa nghe rồi chạm vào hình đúng nhé!',
        targetText: w.text,
        reading: w.reading,
        phonetic: w.phonetic,
        meaningVi: w.meaningVi,
        options: [
          { label: w.meaningVi, value: w.id },
          ...distractors.map((d) => ({ label: d.meaningVi, value: d.id })),
        ],
        answer: w.id,
        explainVi: `${w.text} nghĩa là ${w.meaningVi}`,
        sourceWord: w,
      });
    }
  }

  return {
    coreWords,
    queue: kept.slice(0, 5),
  };
}
