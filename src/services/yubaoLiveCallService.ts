/**
 * Dịch Vụ Gọi Thoại Trực Tiếp 2 Chiều Thời Gian Thực Yubao AI (`yubaoLiveCallService.ts`):
 * - Kết nối Gemini Live thông qua Ephemeral Token ngắn hạn 1 lần do Cloudflare Worker cấp (`POST /live/token`)
 *   với model, system prompt "Yubao", giới hạn phút/lượt/tài khoản/IP và không công cụ được khóa cứng phía server.
 * - Tuyệt đối không lưu hay đính kèm Gemini API key trong mã nguồn client.
 * - Hỗ trợ đẩy lỗi đã sửa vào Ngân hàng lỗi (`mistakeBank` / `langProgressStore`) và từ mới vào FSRS (`addCardToSrs`).
 */
import type { AgeBand } from './ageBandPolicy';
import { classifyLiveAiOutputDrift, classifyLiveVoiceUtterance } from './aiGuardrail';
import { acquireIosRecordAudioSession } from './audioUnlock';
import { getAuthState, getCurrentFirebaseIdToken, getCurrentUserVipFromClaims } from './authService';
import type { ActiveLanguage, SrsCardRecord } from './db';
import { loadLangProgress, recordLangMistake } from './langProgressStore';
import { listMistakes, recordMistake } from './mistakeBank';
import { addCardToSrs, getAllCards, isPlaceholderMeaningVi } from './srsEngine';
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';

export type LiveCallState =
  | 'idle'
  | 'requesting-mic'
  | 'connecting'
  | 'connected'
  | 'speaking'
  | 'listening'
  | 'ending'
  | 'ended'
  | 'error';

export interface LiveTopicPreset {
  id: string;
  lang: ActiveLanguage;
  titleVi: string;
  subtitleVi: string;
  defaultFocusTarget: string;
  suggestedWords: string[];
}

export interface LiveTranscriptEntry {
  id: string;
  speaker: 'user' | 'yubao';
  text: string;
  atIso: string;
  isFinal: boolean;
}

export interface LiveCallCorrection {
  term: string;
  reading?: string;
  meaningVi: string;
  noteVi: string;
}

export interface LiveCallNewWord {
  term: string;
  reading?: string;
  meaningVi: string;
}

export interface LiveCallSummary {
  sessionId: string;
  lang: ActiveLanguage;
  topicId: string;
  topicLabelVi: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  transcript: LiveTranscriptEntry[];
  corrections: LiveCallCorrection[];
  newWords: LiveCallNewWord[];
  endedReason?: 'user' | 'timeout' | 'idle-silence' | 'guardrail-cutoff' | 'network';
  abuseStrikes?: number;
}

export interface LiveGuardrailWarningInfo {
  strikes: number;
  maxStrikes: number;
  reason: string;
  messageVi: string;
  disconnected: boolean;
}

export interface LiveTokenResponse {
  ok: boolean;
  token: string;
  wsUrl: string;
  model: string;
  sessionId: string;
  tier?: 'free' | 'vip' | 'svip';
  isSvip?: boolean;
  unrestricted?: boolean;
  maxDurationSec: number;
  maxCallsPerDay?: number | null;
  dailyLimitSec?: number;
  expireTime: string;
  remainingUserSecToday?: number;
  topicLabelVi?: string;
  error?: string;
  code?: string;
}

const LAST_LIVE_CALL_STORAGE_KEY = 'yubao-live-call-last-v1';

let proxyUrlOverrideForTests: string | null = null;

export function setLiveProxyUrlForTests(url: string | null): void {
  proxyUrlOverrideForTests = url;
}

export function isAllowedLiveProxyBaseUrl(rawUrl: string): boolean {
  const clean = String(rawUrl ?? '').trim().replace(/\/+$/, '');
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:') return true;
    return parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

/** Máy chủ Cloudflare Worker chính thức cho Gọi thoại Yubao AI & xác minh quyền VIP (dùng làm mặc định khi build web chưa cấu hình biến VITE_GEMINI_PROXY_URL). */
export const DEFAULT_LIVE_GEMINI_PROXY_URL = 'https://yubao-gemini-proxy.yubao-app.workers.dev';

export function getLiveVoiceTokenEndpoint(): string {
  const envUrl = String(
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GEMINI_PROXY_URL ?? '',
  ).trim();
  const raw =
    proxyUrlOverrideForTests !== null
      ? proxyUrlOverrideForTests
      : envUrl || DEFAULT_LIVE_GEMINI_PROXY_URL;
  const clean = raw.trim().replace(/\/+$/, '');
  return isAllowedLiveProxyBaseUrl(clean) ? clean : '';
}

function inferCardLang(card: SrsCardRecord): ActiveLanguage {
  if (card.itemId.startsWith('en-') || card.tags?.some((t) => t === 'en' || t.startsWith('en-'))) return 'en';
  if (card.itemId.startsWith('ja-') || card.tags?.some((t) => t === 'ja' || t.startsWith('ja-'))) return 'ja';
  return 'zh';
}

function sanitizePromptToken(raw: string, maxLen = 44): string {
  return String(raw ?? '')
    .replace(/[<>{}[\]`\\|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function buildLearnedAndWeakContext(
  lang: ActiveLanguage,
  cards: SrsCardRecord[],
): { learnedWords: string[]; weakWords: string[] } {
  const langCards = cards.filter((c) => inferCardLang(c) === lang);
  const learnedWords = langCards
    .slice(0, 25)
    .map((c) => {
      const term = sanitizePromptToken(c.hanzi, 18);
      const reading = sanitizePromptToken(c.pinyin, 18);
      const mean = sanitizePromptToken(c.meaningVi, 18);
      if (!term) return '';
      return reading && reading !== term ? `${term} (${reading}): ${mean}` : `${term}: ${mean}`;
    })
    .filter(Boolean);

  const weakRaw: string[] = [];
  if (lang === 'zh') {
    for (const m of listMistakes().slice(0, 10)) {
      const s = sanitizePromptToken(`${m.hanzi} (${m.pinyin}): ${m.meaningVi}`, 44);
      if (s) weakRaw.push(s);
    }
  } else {
    for (const m of loadLangProgress(lang).mistakes.slice(0, 10)) {
      const s = sanitizePromptToken(`${m.text}: ${m.meaningVi}`, 44);
      if (s) weakRaw.push(s);
    }
  }
  return { learnedWords, weakWords: weakRaw };
}

export function getPresetLiveTopics(
  lang: ActiveLanguage,
  _ageBand: AgeBand,
  cards: SrsCardRecord[],
): LiveTopicPreset[] {
  const langCards = cards.filter((c) => inferCardLang(c) === lang);
  const sampleLearned = langCards
    .slice(0, 5)
    .map((c) => sanitizePromptToken(c.hanzi, 20))
    .filter(Boolean);

  if (lang === 'zh') {
    return [
      {
        id: 'pronunciation-tones',
        lang: 'zh',
        titleVi: 'Luyện phát âm & Thanh điệu 3',
        subtitleVi: 'Yubao đọc mẫu chậm + chuẩn, chỉ khẩu hình và sửa ngay thanh điệu khi bạn đọc lại (vd: 好 hǎo).',
        defaultFocusTarget: '好 (hǎo)',
        suggestedWords: sampleLearned.length > 0 ? ['好 (hǎo)', ...sampleLearned.slice(0, 3)] : ['好 (hǎo)', '你 (nǐ)', '我 (wǒ)', '喝 (hē)'],
      },
      {
        id: 'learned-vocab-review',
        lang: 'zh',
        titleVi: 'Ôn hội thoại bằng từ đã học',
        subtitleVi: `Xoay quanh ${langCards.length > 0 ? `${langCards.length} từ bạn đã học` : 'từ nền tảng bài đầu'} để phản xạ tự nhiên.`,
        defaultFocusTarget: sampleLearned[0] || '你好',
        suggestedWords: sampleLearned.length > 0 ? sampleLearned : ['你好', '谢谢', '不客气'],
      },
      {
        id: 'daily-greetings',
        lang: 'zh',
        titleVi: 'Chào hỏi & Hỏi thăm hàng ngày',
        subtitleVi: 'Luyện chào hỏi, cảm ơn, xin lỗi với câu ngắn chuẩn Bắc Kinh.',
        defaultFocusTarget: '你好！你叫什么名字？',
        suggestedWords: ['你好', '谢谢', '再见', '请问'],
      },
      {
        id: 'food-and-drinks',
        lang: 'zh',
        titleVi: 'Gọi món & Đồ uống',
        subtitleVi: 'Tập gọi trà sữa, nước uống, hỏi giá và chọn nóng/đá.',
        defaultFocusTarget: '我要一杯水',
        suggestedWords: ['水', '茶', '奶茶', '多少钱'],
      },
    ];
  }

  if (lang === 'ja') {
    return [
      {
        id: 'pronunciation-mora',
        lang: 'ja',
        titleVi: 'Luyện phát âm Mora & Trường âm',
        subtitleVi: 'Yubao đọc mẫu chậm từng nhịp rồi tốc độ chuẩn, chỉnh ngay trường âm và âm ngắt.',
        defaultFocusTarget: 'おはようございます',
        suggestedWords: sampleLearned.length > 0 ? sampleLearned : ['おはよう', 'ありがとう', 'すみません'],
      },
      {
        id: 'learned-vocab-review',
        lang: 'ja',
        titleVi: 'Ôn câu ngắn từ bài đã học',
        subtitleVi: `Chỉ dùng từ đã học (${langCards.length} thẻ ôn) và sửa trợ từ は/が/を/に/で ngay.`,
        defaultFocusTarget: sampleLearned[0] || 'こんにちは',
        suggestedWords: sampleLearned.length > 0 ? sampleLearned : ['こんにちは', 'わたし', 'です'],
      },
      {
        id: 'daily-greetings',
        lang: 'ja',
        titleVi: 'Chào hỏi & Tự giới thiệu',
        subtitleVi: 'Luyện giao tiếp lịch sự hàng ngày theo ngữ điệu tự nhiên.',
        defaultFocusTarget: 'はじめまして',
        suggestedWords: ['こんにちは', 'はじめまして', 'よろしく'],
      },
      {
        id: 'food-and-drinks',
        lang: 'ja',
        titleVi: 'Gọi món & Đồ uống',
        subtitleVi: 'Luyện gọi món với ください / お願いします.',
        defaultFocusTarget: 'お水をください',
        suggestedWords: ['お水', 'お茶', 'ください'],
      },
    ];
  }

  return [
    {
      id: 'pronunciation-ipa',
      lang: 'en',
      titleVi: 'Luyện phát âm IPA & Âm cuối',
      subtitleVi: 'Yubao đọc chậm tách âm rồi chuẩn tốc độ, chỉnh khẩu hình và âm cuối ngay khi bạn lặp lại.',
      defaultFocusTarget: 'Hello, how are you?',
      suggestedWords: sampleLearned.length > 0 ? sampleLearned : ['hello', 'good', 'thank', 'water'],
    },
    {
      id: 'learned-vocab-review',
      lang: 'en',
      titleVi: 'Ôn phản xạ bằng từ đã học',
      subtitleVi: `Luyện nói 1–2 câu ngắn bám sát ${langCards.length > 0 ? `${langCards.length} từ bạn đã học` : 'bài mở đầu'}.`,
      defaultFocusTarget: sampleLearned[0] || 'Good morning',
      suggestedWords: sampleLearned.length > 0 ? sampleLearned : ['hello', 'morning', 'name', 'fine'],
    },
    {
      id: 'daily-greetings',
      lang: 'en',
      titleVi: 'Chào hỏi & Giới thiệu bản thân',
      subtitleVi: 'Luyện hỏi thăm, giới thiệu tên và sở thích bằng câu ngắn dễ bật ra.',
      defaultFocusTarget: 'Nice to meet you!',
      suggestedWords: ['hello', 'nice', 'meet', 'name'],
    },
    {
      id: 'food-and-drinks',
      lang: 'en',
      titleVi: 'Gọi đồ uống & Ăn uống',
      subtitleVi: 'Tập đặt nước, trà, cà phê lịch sự và chỉnh phát âm tức thì.',
      defaultFocusTarget: 'Water, please.',
      suggestedWords: ['water', 'tea', 'coffee', 'please'],
    },
  ];
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function float32ToPcm16Base64(samples: Float32Array, inputRate: number, targetRate = 16000): { b64: string; rms: number } {
  const ratio = Math.max(1, inputRate / targetRate);
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const pcm = new Int16Array(outLen);
  let sumSq = 0;
  for (let i = 0; i < outLen; i++) {
    const srcIdx = Math.min(samples.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, samples[srcIdx] ?? 0));
    sumSq += clamped * clamped;
    pcm[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  const rms = Math.sqrt(sumSq / Math.max(1, outLen));
  return {
    b64: bytesToBase64(new Uint8Array(pcm.buffer)),
    rms,
  };
}

function buildBarsFromLevel(level: number, phaseOffset: number): number[] {
  const clamped = Math.max(0.06, Math.min(1, level));
  const bars: number[] = [];
  for (let i = 0; i < 24; i++) {
    const wave = 0.55 + 0.45 * Math.sin(phaseOffset + i * 0.65);
    bars.push(Math.round(Math.max(10, Math.min(100, clamped * 100 * wave))));
  }
  return bars;
}

const CORRECTION_HINT_RE =
  /(sửa|thanh\s*[1-4]|thanh\s*điệu|khẩu\s*hình|phát\s*âm|âm\s*cuối|trọng\s*âm|trường\s*âm|đọc\s*lại|chú\s*ý|nên\s*nói|chuẩn\s*hơn|hạ\s*giọng)/i;

const PAIR_EXTRACT_RE = /([\p{Script=Han}\u3040-\u30FF]{1,12}|[A-Za-z][A-Za-z'\-\s]{1,28})\s*\(([^()]{2,42})\)/gu;

export function extractPostCallReviewItems(
  lang: ActiveLanguage,
  transcript: LiveTranscriptEntry[],
  existingCards: SrsCardRecord[],
): { corrections: LiveCallCorrection[]; newWords: LiveCallNewWord[] } {
  const knownTerms = new Set(
    existingCards
      .filter((c) => inferCardLang(c) === lang)
      .map((c) => c.hanzi.trim().toLowerCase()),
  );

  const corrections: LiveCallCorrection[] = [];
  const seenCorr = new Set<string>();
  const newWords: LiveCallNewWord[] = [];
  const seenWords = new Set<string>();

  for (const entry of transcript) {
    if (entry.speaker !== 'yubao') continue;
    const text = entry.text.trim();
    if (!text) continue;

    // 1. Trích từ/cụm có chú thích trong ngoặc dạng `好 (hǎo / tốt)` hoặc `water (nước)`
    PAIR_EXTRACT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = PAIR_EXTRACT_RE.exec(text)) !== null) {
      const term = m[1].trim();
      const inside = m[2].trim();
      if (!term || term.length > 32) continue;
      if (/^(ví dụ|tức là|chú ý|nói là|bạn|yubao)$/i.test(term)) continue;
      if (lang === 'zh' && !/[\u4e00-\u9fff]/.test(term)) continue;
      if (lang === 'ja' && !/[\u3040-\u30FF\u4E00-\u9FFF]/.test(term)) continue;

      const parts = inside.split(/[·/=—,-]/).map((s) => s.trim()).filter(Boolean);
      const reading = parts.length >= 2 ? parts[0] : '';
      const rawMeaning = parts.length >= 2 ? parts.slice(1).join(', ') : parts[0];
      const meaningVi = rawMeaning && !isPlaceholderMeaningVi(rawMeaning) ? rawMeaning : '';

      const lowKey = term.toLowerCase();
      if (meaningVi && !knownTerms.has(lowKey) && !seenWords.has(lowKey)) {
        seenWords.add(lowKey);
        newWords.push({
          term,
          ...(reading ? { reading } : {}),
          meaningVi,
        });
      }
      if (CORRECTION_HINT_RE.test(text) && !seenCorr.has(lowKey)) {
        seenCorr.add(lowKey);
        corrections.push({
          term,
          ...(reading ? { reading } : {}),
          meaningVi: meaningVi || 'Cần luyện phát âm chuẩn',
          noteVi: text.slice(0, 180),
        });
      }
    }

    // 2. Nếu Yubao nhắc sửa lỗi mà chưa khớp ngoặc nào, ghi nhận câu sửa trực tiếp để vào ôn tập
    if (CORRECTION_HINT_RE.test(text) && corrections.length === 0) {
      const fallbackKey = `note-${entry.id}`;
      if (!seenCorr.has(fallbackKey)) {
        seenCorr.add(fallbackKey);
        corrections.push({
          term: lang === 'zh' ? 'Phát âm / Thanh điệu' : lang === 'ja' ? 'Phát âm / Mora' : 'Phát âm IPA',
          meaningVi: 'Ghi chú sửa phát âm từ Yubao',
          noteVi: text.slice(0, 180),
        });
      }
    }
  }

  return {
    corrections: corrections.slice(0, 8),
    newWords: newWords.slice(0, 10),
  };
}

export async function saveLiveCallSummaryToReview(
  summary: LiveCallSummary,
): Promise<{ savedMistakes: number; savedCards: number }> {
  let savedMistakes = 0;
  let savedCards = 0;

  for (let i = 0; i < summary.corrections.length; i++) {
    const c = summary.corrections[i];
    // Không đẩy ghi chú chung ("Phát âm / Thanh điệu", "Ghi chú sửa phát âm từ Yubao") vào Phòng Sửa Lỗi từ vựng
    if (
      c.meaningVi === 'Ghi chú sửa phát âm từ Yubao' ||
      /^(?:Phát âm\s*\/\s*(?:Thanh điệu|Mora)|Phát âm IPA)$/i.test(c.term.trim())
    ) {
      continue;
    }
    const slug = c.term.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff\u3040-\u30ff]/gi, '').slice(0, 24) || `item-${i}`;
    if (summary.lang === 'zh') {
      if (!/[\u4e00-\u9fff]/.test(c.term)) continue;
      recordMistake({
        id: `live-zh-${slug}`,
        topicId: 1,
        stage: 1,
        hanzi: c.term,
        pinyin: c.reading ?? '',
        meaningVi: c.meaningVi,
        exampleVi: c.noteVi,
        diagCode: 'zh.live.pronunciation',
      });
      savedMistakes += 1;
    } else {
      recordLangMistake(
        summary.lang,
        {
          id: `live-${summary.lang}-${slug}`,
          unitId: 1,
          text: c.term,
          reading: c.reading,
          phonetic: c.reading ?? '',
          meaningVi: c.meaningVi,
          example: {
            target: c.term,
            reading: c.reading,
            vi: c.noteVi,
          },
        },
        {
          diagCode: `${summary.lang}.live.pronunciation`,
        },
      );
      savedMistakes += 1;
    }
  }

  for (let i = 0; i < summary.newWords.length; i++) {
    const w = summary.newWords[i];
    if (!w.term.trim() || isPlaceholderMeaningVi(w.meaningVi)) continue;
    const slug = w.term.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff\u3040-\u30ff]/gi, '').slice(0, 24) || `w-${i}`;
    try {
      await addCardToSrs({
        itemId: `${summary.lang}-live-${slug}`,
        facet: 'vocab',
        hanzi: w.term,
        pinyin: w.reading ?? '',
        meaningVi: w.meaningVi,
        tags: ['live-call', summary.lang],
      });
      savedCards += 1;
    } catch {
      // skip invalid duplicate/placeholder
    }
  }

  safeScopedSetItem(LAST_LIVE_CALL_STORAGE_KEY, JSON.stringify(summary), 'yubaoLiveCall:saveSummary');
  return { savedMistakes, savedCards };
}

export function loadLastLiveCallSummary(): LiveCallSummary | null {
  try {
    const raw = safeScopedGetItem(LAST_LIVE_CALL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveCallSummary;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transcript)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface LiveWebSocketLike {
  readyState: number;
  onopen: ((ev: Event) => void) | null;
  onmessage: ((ev: MessageEvent) => void) | null;
  onerror: ((ev: Event) => void) | null;
  onclose: ((ev: CloseEvent) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type LiveWebSocketFactory = (url: string) => LiveWebSocketLike;

export interface LiveAudioContextLike {
  sampleRate: number;
  currentTime: number;
  destination: AudioNode;
  state?: string;
  resume?: () => Promise<void>;
  close?: () => Promise<void>;
  createMediaStreamSource: (stream: MediaStream) => MediaStreamAudioSourceNode;
  createGain?: () => GainNode;
  createScriptProcessor?: (
    bufferSize: number,
    inChannels: number,
    outChannels: number,
  ) => ScriptProcessorNode;
  createBuffer: (channels: number, length: number, sampleRate: number) => AudioBuffer;
  createBufferSource: () => AudioBufferSourceNode;
}

export interface YubaoLiveControllerDeps {
  fetchImpl?: typeof fetch;
  webSocketFactory?: LiveWebSocketFactory;
  createAudioContext?: () => LiveAudioContextLike | null;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  getIdToken?: () => Promise<string | null>;
  proxyBaseUrl?: string;
}

export interface LiveVipEntitlementStatus {
  isVip: boolean;
  isSvip?: boolean;
  tier?: 'free' | 'vip' | 'svip';
  source: 'claim' | 'kv' | 'allowlist' | 'none' | 'guest';
  checkedServer: boolean;
  limits?: {
    maxSessionSec: number;
    maxCallsPerDay: number | null;
    maxMinutesPerDay: number;
    unrestricted: boolean;
  };
}

export async function checkLiveVipEntitlement(
  deps?: Pick<YubaoLiveControllerDeps, 'fetchImpl' | 'getIdToken' | 'proxyBaseUrl'>,
): Promise<LiveVipEntitlementStatus> {
  const authState = getAuthState();
  if (authState.kind !== 'signed-in' && !deps?.getIdToken) {
    return { isVip: false, source: 'guest', checkedServer: false };
  }

  const claimVip = await getCurrentUserVipFromClaims().catch(() => false);
  const baseUrl = deps?.proxyBaseUrl ?? getLiveVoiceTokenEndpoint();
  if (!baseUrl) {
    return { isVip: claimVip, source: claimVip ? 'claim' : 'none', checkedServer: false };
  }

  const idToken = await (deps?.getIdToken ? deps.getIdToken() : getCurrentFirebaseIdToken());
  if (!idToken) {
    return { isVip: false, source: 'guest', checkedServer: false };
  }

  try {
    const fetchFn = deps?.fetchImpl ?? fetch;
    const res = await fetchFn(`${baseUrl}/live/entitlement`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        isVip?: boolean;
        isSvip?: boolean;
        tier?: 'free' | 'vip' | 'svip';
        source?: 'claim' | 'kv' | 'allowlist' | 'none';
        limits?: {
          maxSessionSec: number;
          maxCallsPerDay: number | null;
          maxMinutesPerDay: number;
          unrestricted: boolean;
        };
      };
      const isSvip = Boolean(data.isSvip || data.tier === 'svip');
      const isVip = Boolean(data.isVip || isSvip);
      const tier: 'free' | 'vip' | 'svip' = isSvip ? 'svip' : isVip ? 'vip' : 'free';
      return {
        isVip,
        isSvip,
        tier,
        source: data.source ?? (isVip ? 'allowlist' : 'none'),
        checkedServer: true,
        ...(data.limits ? { limits: data.limits } : {}),
      };
    }
  } catch {
    // Offline fallback to signed Firebase ID token claims
  }

  return { isVip: claimVip, source: claimVip ? 'claim' : 'none', checkedServer: false };
}

export interface StartLiveCallOptions {
  lang: ActiveLanguage;
  ageBand: AgeBand;
  topicId: string;
  curriculumContext?: string;
  screenContext?: string;
  focusTarget?: string;
  autoGreetOnConnect?: boolean;
  parentalGatePassed: boolean;
  voiceCloudAllowed: boolean;
  onStateChange?: (state: LiveCallState, statusTextVi: string) => void;
  onWaveform?: (bars: number[]) => void;
  onTranscript?: (entries: LiveTranscriptEntry[]) => void;
  onTimerTick?: (remainingSec: number, elapsedSec: number) => void;
  onGuardrailWarning?: (info: LiveGuardrailWarningInfo) => void;
  onError?: (code: string, messageVi: string) => void;
  onEnded?: (summary: LiveCallSummary) => void;
}

const LIVE_MAX_ABUSE_STRIKES = 3;
const LIVE_IDLE_SILENCE_CUTOFF_VIP_MS = 60_000;
const LIVE_IDLE_SILENCE_CUTOFF_SVIP_MS = 300_000;

export class YubaoLiveCallController {
  private deps: YubaoLiveControllerDeps;
  private state: LiveCallState = 'idle';
  private muted = false;
  private ws: LiveWebSocketLike | null = null;
  private stream: MediaStream | null = null;
  private releaseIosAudioSession: (() => void) | null = null;
  private audioCtx: LiveAudioContextLike | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGainNode: GainNode | null = null;
  private lastSentScreenContext = '';
  private unrestrictedSession = false;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextPlaybackTime = 0;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private phase = 0;
  private sessionId = '';
  private tokenEndpoint = '';
  private startedAtMs = 0;
  private startedAtIso = '';
  private maxDurationSec = 180;
  private lang: ActiveLanguage = 'zh';
  private topicId = '';
  private topicLabelVi = '';
  private transcript: LiveTranscriptEntry[] = [];
  private existingCards: SrsCardRecord[] = [];
  private activeOpts: StartLiveCallOptions | null = null;
  private endingPromise: Promise<LiveCallSummary | null> | null = null;
  private abuseStrikes = 0;
  private flaggedNonSevereTurnIds = new Set<string>();
  private flaggedSevereTurnIds = new Set<string>();
  private lastVoiceActivityMs = 0;
  private setupCompleted = false;
  private abortedBeforeReady = false;
  private pageHideHandler: (() => void) | null = null;
  private endedReason: 'user' | 'timeout' | 'idle-silence' | 'guardrail-cutoff' | 'network' = 'user';

  constructor(deps: YubaoLiveControllerDeps = {}) {
    this.deps = deps;
  }

  getState(): LiveCallState {
    return this.state;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getTranscript(): LiveTranscriptEntry[] {
    return [...this.transcript];
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !this.muted;
      });
    }
    return this.muted;
  }

  /** Cập nhật ngầm nội dung màn hình mới trực tiếp vào ngữ cảnh hội thoại (cặp user+model để Gemini ghi nhớ ngay mà không nói chen). */
  sendLiveScreenUpdate(screenContext: string): boolean {
    const clean = sanitizePromptToken(screenContext, 1200);
    if (!clean || clean === this.lastSentScreenContext) return false;
    if (!this.ws || this.ws.readyState !== 1 || !this.setupCompleted) return false;
    this.lastSentScreenContext = clean;
    try {
      this.ws.send(
        JSON.stringify({
          clientContent: {
            turns: [
              {
                role: 'user',
                parts: [{ text: `[CẬP NHẬT MÀN HÌNH ĐANG HỌC NGAY LÚC NÀY]: ${clean}` }],
              },
              {
                role: 'model',
                parts: [{ text: 'Đã ghi nhận nội dung màn hình bài học mới.' }],
              },
            ],
            turnComplete: false,
          },
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  /** Kích hoạt Yubao giải thích & đọc mẫu ngay nội dung đang hiển thị trên màn hình (1 chạm, không cần tự đọc trước). */
  askAboutCurrentScreen(screenContext?: string): boolean {
    if (!this.ws || this.ws.readyState !== 1 || !this.setupCompleted) return false;
    const clean = sanitizePromptToken(screenContext ?? this.lastSentScreenContext, 1200);
    if (clean) this.lastSentScreenContext = clean;
    this.lastVoiceActivityMs = Date.now();
    this.stopAudioPlaybackQueue();
    this.setState('connected', 'Yubao đang xem màn hình và trả lời ngay…');
    const promptText = clean
      ? `Màn hình mình đang mở hiện tại là: ${clean}. Hãy đọc mẫu chậm rồi đọc chuẩn và giải thích đi thẳng vào trọng tâm giúp mình, nói trọn vẹn hết ý và đừng bắt mình tự đọc trước.`
      : 'Hãy đọc mẫu chậm rồi đọc chuẩn và giải thích đi thẳng vào trọng tâm phần mình đang học, đừng bắt mình tự đọc trước.';
    try {
      this.ws.send(
        JSON.stringify({
          clientContent: {
            turns: [
              {
                role: 'user',
                parts: [{ text: promptText }],
              },
            ],
            turnComplete: true,
          },
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  private setState(next: LiveCallState, textVi: string): void {
    this.state = next;
    this.activeOpts?.onStateChange?.(next, textVi);
  }

  private appendTranscriptChunk(speaker: 'user' | 'yubao', chunk: string, isFinal: boolean): void {
    const clean = String(chunk ?? '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const last = this.transcript[this.transcript.length - 1];
    if (last && last.speaker === speaker && !last.isFinal) {
      last.text = clean.startsWith(last.text) ? clean : `${last.text} ${clean}`.trim();
      last.isFinal = isFinal;
      last.atIso = new Date().toISOString();
    } else {
      this.transcript.push({
        id: `${speaker}-${this.transcript.length + 1}`,
        speaker,
        text: clean,
        atIso: new Date().toISOString(),
        isFinal,
      });
    }
    this.activeOpts?.onTranscript?.([...this.transcript]);
  }

  private finalizeOpenTranscriptTurns(): void {
    for (const item of this.transcript) {
      item.isFinal = true;
    }
    this.activeOpts?.onTranscript?.([...this.transcript]);
  }

  private stopAudioPlaybackQueue(): void {
    this.activeSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    this.activeSources.clear();
    if (this.audioCtx) {
      this.nextPlaybackTime = this.audioCtx.currentTime;
    }
  }

  private playIncomingPcm24k(base64Data: string): void {
    if (!this.audioCtx) return;
    try {
      const bytes = base64ToBytes(base64Data);
      const sampleCount = Math.floor(bytes.byteLength / 2);
      if (sampleCount <= 0) return;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const audioBuf = this.audioCtx.createBuffer(1, sampleCount, 24000);
      const ch = audioBuf.getChannelData(0);
      let sumSq = 0;
      for (let i = 0; i < sampleCount; i++) {
        const s = view.getInt16(i * 2, true) / 32768;
        ch[i] = s;
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / sampleCount);
      this.phase += 0.55;
      this.activeOpts?.onWaveform?.(buildBarsFromLevel(Math.max(0.22, rms * 2.5), this.phase));

      const src = this.audioCtx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(this.audioCtx.destination);
      const startAt = Math.max(this.audioCtx.currentTime, this.nextPlaybackTime);
      this.nextPlaybackTime = startAt + audioBuf.duration;
      this.activeSources.add(src);
      src.onended = () => {
        this.activeSources.delete(src);
        if (this.activeSources.size === 0 && this.state === 'speaking') {
          this.setState('listening', 'Yubao đang nghe bạn nói…');
        }
      };
      src.start(startAt);
    } catch {
      // ignore malformed audio frame
    }
  }

  private inspectTurnWithWatchdog(entry: LiveTranscriptEntry): boolean {
    if (this.unrestrictedSession) return false;
    if (this.flaggedSevereTurnIds.has(entry.id)) return false;
    const verdict =
      entry.speaker === 'user'
        ? classifyLiveVoiceUtterance(entry.text)
        : classifyLiveAiOutputDrift(entry.text);
    if (!verdict.flagged) return false;
    // Nếu lượt đã bị cảnh báo nhẹ trước đó, chỉ xử lý tiếp khi phát hiện vi phạm nghiêm trọng (severe)
    if (!verdict.severe && this.flaggedNonSevereTurnIds.has(entry.id)) return false;

    if (verdict.severe) {
      this.flaggedSevereTurnIds.add(entry.id);
      this.abuseStrikes = LIVE_MAX_ABUSE_STRIKES;
    } else {
      this.flaggedNonSevereTurnIds.add(entry.id);
      this.abuseStrikes = Math.min(LIVE_MAX_ABUSE_STRIKES, this.abuseStrikes + 1);
    }

    const disconnected = verdict.severe || this.abuseStrikes >= LIVE_MAX_ABUSE_STRIKES;
    const msg =
      disconnected
        ? verdict.warningVi || 'Phiên gọi đã tự ngắt vì vượt giới hạn chủ đề học ngoại ngữ.'
        : `${verdict.warningVi || 'Hãy tập trung luyện bài học ngoại ngữ cùng Yubao nhé!'} (${this.abuseStrikes}/${LIVE_MAX_ABUSE_STRIKES})`;

    this.activeOpts?.onGuardrailWarning?.({
      strikes: this.abuseStrikes,
      maxStrikes: LIVE_MAX_ABUSE_STRIKES,
      reason: verdict.reason ?? 'off-topic',
      messageVi: msg,
      disconnected,
    });

    if (disconnected) {
      this.endedReason = 'guardrail-cutoff';
      this.activeOpts?.onError?.('guardrail-cutoff', msg);
      void this.end();
      return true;
    }
    return false;
  }

  private handleServerJsonMessage(rawData: string): void {
    try {
      const msg = JSON.parse(rawData) as {
        setupComplete?: unknown;
        serverContent?: {
          interrupted?: boolean;
          turnComplete?: boolean;
          inputTranscription?: { text?: string };
          outputTranscription?: { text?: string };
          modelTurn?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string }; text?: string }> };
        };
      };
      if (msg.setupComplete) {
        this.setupCompleted = true;
        this.lastVoiceActivityMs = Date.now();
        const hasContext = Boolean(this.lastSentScreenContext || this.activeOpts?.focusTarget);
        if (this.activeOpts?.autoGreetOnConnect !== false && this.ws && this.ws.readyState === 1) {
          const introText = this.lastSentScreenContext
            ? `Mình vừa nối máy và màn hình hiện tại của mình là: ${this.lastSentScreenContext}. Hãy xác nhận đúng tên bài hoặc câu đang hiện trên màn hình trong đúng 1 câu ngắn và hỏi mình muốn nghe đọc mẫu hay giải thích chỗ nào (không nói thừa).`
            : this.activeOpts?.focusTarget
              ? `Mình vừa nối máy cho mục "${sanitizePromptToken(this.activeOpts.focusTarget, 80)}". Hãy chào 1 câu ngắn gọn và hỏi mình cần hỗ trợ gì nhé.`
              : '';
          if (introText) {
            this.setState('listening', 'Yubao đã thấy màn hình — sẵn sàng hỗ trợ!');
            try {
              this.ws.send(
                JSON.stringify({
                  clientContent: {
                    turns: [{ role: 'user', parts: [{ text: introText }] }],
                    turnComplete: true,
                  },
                }),
              );
            } catch {
              // ignore send error
            }
            return;
          }
        }
        this.setState(
          'listening',
          hasContext ? 'Đã kết nối Yubao — hỏi ngay câu trên màn hình nhé!' : 'Đã kết nối Yubao — hãy nói điều bạn muốn hỏi!',
        );
        return;
      }
      const sc = msg.serverContent;
      if (!sc) return;

      if (sc.interrupted) {
        this.lastVoiceActivityMs = Date.now();
        this.stopAudioPlaybackQueue();
        this.setState('listening', 'Yubao đang nghe bạn…');
      }
      if (sc.inputTranscription?.text) {
        this.lastVoiceActivityMs = Date.now();
        this.appendTranscriptChunk('user', sc.inputTranscription.text, false);
        const latestUser = this.transcript[this.transcript.length - 1];
        if (latestUser && latestUser.speaker === 'user' && this.inspectTurnWithWatchdog(latestUser)) {
          return;
        }
      }
      if (sc.outputTranscription?.text) {
        this.lastVoiceActivityMs = Date.now();
        this.appendTranscriptChunk('yubao', sc.outputTranscription.text, false);
        const latestAi = this.transcript[this.transcript.length - 1];
        if (latestAi && latestAi.speaker === 'yubao' && this.inspectTurnWithWatchdog(latestAi)) {
          return;
        }
      }
      if (sc.modelTurn?.parts) {
        for (const part of sc.modelTurn.parts) {
          if (part.inlineData?.data) {
            this.lastVoiceActivityMs = Date.now();
            if (this.state !== 'speaking') {
              this.setState('speaking', 'Yubao đang nói & sửa phát âm…');
            }
            this.playIncomingPcm24k(part.inlineData.data);
          }
        }
      }
      if (sc.turnComplete) {
        this.lastVoiceActivityMs = Date.now();
        this.finalizeOpenTranscriptTurns();
        if (this.activeSources.size === 0 && (this.state === 'speaking' || this.state === 'connected')) {
          this.setState('listening', 'Đến lượt bạn nói — Yubao đang lắng nghe…');
        }
      }
    } catch {
      // ignore non-json message
    }
  }

  async start(opts: StartLiveCallOptions): Promise<{ ok: boolean; errorCode?: string; errorMessageVi?: string }> {
    if (this.state !== 'idle' && this.state !== 'ended' && this.state !== 'error') {
      return { ok: false, errorCode: 'already-active', errorMessageVi: 'Cuộc gọi đang diễn ra.' };
    }
    this.activeOpts = opts;
    this.lang = opts.lang;
    this.topicId = opts.topicId;
    this.transcript = [];
    this.muted = false;
    this.sessionId = '';
    this.endingPromise = null;
    this.abuseStrikes = 0;
    this.flaggedNonSevereTurnIds.clear();
    this.flaggedSevereTurnIds.clear();
    this.setupCompleted = false;
    this.abortedBeforeReady = false;
    this.unrestrictedSession = false;
    this.lastVoiceActivityMs = Date.now();
    this.lastSentScreenContext = sanitizePromptToken(opts.screenContext ?? '', 1200);
    this.endedReason = 'user';

    // Phản hồi tức thì ngay khi bấm nút gọi
    this.setState('requesting-mic', 'Đang chuẩn bị micro & xác thực phiên gọi…');

    const baseUrl = this.deps.proxyBaseUrl ?? getLiveVoiceTokenEndpoint();
    if (!baseUrl) {
      const msg = 'Chưa cấu hình máy chủ gọi thoại Yubao (VITE_GEMINI_PROXY_URL).';
      this.setState('error', msg);
      opts.onError?.('proxy-not-configured', msg);
      return { ok: false, errorCode: 'proxy-not-configured', errorMessageVi: msg };
    }
    this.tokenEndpoint = baseUrl;

    const idToken = await (this.deps.getIdToken ? this.deps.getIdToken() : getCurrentFirebaseIdToken());
    if (!idToken) {
      const msg = 'Bạn cần đăng nhập tài khoản để gọi trực tiếp Yubao AI.';
      this.setState('error', msg);
      opts.onError?.('auth-required', msg);
      return { ok: false, errorCode: 'auth-required', errorMessageVi: msg };
    }

    // Mở micro trước khi gọi token để bảo đảm người học có mic sẵn sàng
    const getUserMediaFn =
      this.deps.getUserMedia ??
      (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia
        ? (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c)
        : null);
    if (!getUserMediaFn) {
      const msg = 'Thiết bị hoặc trình duyệt này chưa hỗ trợ thu âm micro trực tiếp.';
      this.setState('error', msg);
      opts.onError?.('mic-unsupported', msg);
      return { ok: false, errorCode: 'mic-unsupported', errorMessageVi: msg };
    }

    try {
      this.releaseIosAudioSession?.();
      this.releaseIosAudioSession = acquireIosRecordAudioSession();
      const acquiredStream = await getUserMediaFn({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      if (this.abortedBeforeReady) {
        acquiredStream.getTracks().forEach((tr) => {
          try {
            tr.stop();
          } catch {
            // ignore
          }
        });
        this.releaseIosAudioSession?.();
        this.releaseIosAudioSession = null;
        return { ok: false, errorCode: 'cancelled', errorMessageVi: 'Cuộc gọi đã được hủy.' };
      }
      this.stream = acquiredStream;
    } catch {
      this.releaseIosAudioSession?.();
      this.releaseIosAudioSession = null;
      const msg = 'Không mở được micro. Hãy cấp quyền Micro trong cài đặt trình duyệt/thiết bị.';
      this.setState('error', msg);
      opts.onError?.('mic-denied', msg);
      return { ok: false, errorCode: 'mic-denied', errorMessageVi: msg };
    }

    this.setState('connecting', 'Đang xin khóa phiên ngắn hạn & kết nối Yubao…');

    try {
      this.existingCards = await getAllCards().catch(() => []);
      if (this.abortedBeforeReady) {
        await this.cleanupHardwareOnly();
        return { ok: false, errorCode: 'cancelled', errorMessageVi: 'Cuộc gọi đã được hủy.' };
      }
      const { learnedWords, weakWords } = buildLearnedAndWeakContext(opts.lang, this.existingCards);

      const fetchFn = this.deps.fetchImpl ?? fetch;
      const res = await fetchFn(`${baseUrl}/live/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          lang: opts.lang,
          ageBand: opts.ageBand,
          topicId: opts.topicId,
          curriculumContext: sanitizePromptToken(opts.curriculumContext ?? '', 120),
          screenContext: this.lastSentScreenContext,
          learnedWords,
          weakWords,
          focusTarget: sanitizePromptToken(opts.focusTarget ?? '', 60),
          parentalGatePassed: opts.parentalGatePassed,
          voiceCloudAllowed: opts.voiceCloudAllowed,
        }),
      });

      const payload = (await res.json()) as LiveTokenResponse;
      if (this.abortedBeforeReady) {
        if (payload.ok && payload.sessionId) {
          this.sessionId = payload.sessionId;
        }
        await this.cleanupHardwareOnly();
        return { ok: false, errorCode: 'cancelled', errorMessageVi: 'Cuộc gọi đã được hủy.' };
      }
      if (!res.ok || !payload.ok || !payload.token || !payload.wsUrl) {
        const msg = payload.error || 'Không thể mở phiên gọi trực tiếp lúc này.';
        await this.cleanupHardwareOnly();
        this.setState('error', msg);
        opts.onError?.(payload.code || `http-${res.status}`, msg);
        return { ok: false, errorCode: payload.code || `http-${res.status}`, errorMessageVi: msg };
      }

      this.sessionId = payload.sessionId;
      this.unrestrictedSession = Boolean(payload.unrestricted || payload.isSvip || payload.tier === 'svip');
      this.maxDurationSec = Math.max(15, payload.maxDurationSec || (this.unrestrictedSession ? 3600 : 180));
      this.topicLabelVi = payload.topicLabelVi || opts.topicId;
      this.startedAtMs = Date.now();
      this.startedAtIso = new Date(this.startedAtMs).toISOString();

      // Khởi tạo AudioContext để stream PCM 16kHz lên và phát 24kHz xuống
      const ctx = this.deps.createAudioContext
        ? this.deps.createAudioContext()
        : typeof window !== 'undefined' && typeof (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) === 'function'
          ? (new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)() as unknown as LiveAudioContextLike)
          : null;
      this.audioCtx = ctx;
      if (ctx?.state === 'suspended' && ctx.resume) {
        await ctx.resume().catch(() => {});
      }
      if (this.abortedBeforeReady) {
        await this.cleanupHardwareOnly();
        return { ok: false, errorCode: 'cancelled', errorMessageVi: 'Cuộc gọi đã được hủy.' };
      }

      const wsFullUrl = `${payload.wsUrl}?access_token=${encodeURIComponent(payload.token)}`;
      const ws = this.deps.webSocketFactory
        ? this.deps.webSocketFactory(wsFullUrl)
        : (new WebSocket(wsFullUrl) as unknown as LiveWebSocketLike);
      this.ws = ws;

      if (typeof window !== 'undefined' && !this.pageHideHandler) {
        this.pageHideHandler = () => {
          void this.end();
        };
        window.addEventListener('pagehide', this.pageHideHandler);
      }

      ws.onopen = () => {
        if (this.abortedBeforeReady || this.ws !== ws) {
          try {
            ws.close(1000, 'cancelled');
          } catch {
            // ignore
          }
          return;
        }
        this.setState('connected', 'Đã nối máy Yubao — đang khởi tạo giọng nói…');
        ws.send(
          JSON.stringify({
            setup: {
              model: payload.model.startsWith('models/') ? payload.model : `models/${payload.model}`,
            },
          }),
        );
        this.startMicStreamingPipeline();
        this.startCountdownTimer();
      };

      ws.onmessage = (ev: MessageEvent) => {
        if (this.abortedBeforeReady || this.ws !== ws) return;
        if (typeof ev.data === 'string') {
          this.handleServerJsonMessage(ev.data);
        } else if (ev.data instanceof Blob) {
          void ev.data.text().then((t) => {
            if (!this.abortedBeforeReady && this.ws === ws) {
              this.handleServerJsonMessage(t);
            }
          });
        }
      };

      ws.onerror = () => {
        if (this.state !== 'ending' && this.state !== 'ended') {
          const msg = 'Kết nối thoại với Yubao bị gián đoạn.';
          opts.onError?.('ws-error', msg);
          void this.end();
        }
      };

      ws.onclose = () => {
        if (this.state !== 'ending' && this.state !== 'ended' && this.state !== 'error') {
          void this.end();
        }
      };

      return { ok: true };
    } catch {
      await this.cleanupHardwareOnly();
      const msg = 'Không thể kết nối máy chủ gọi thoại Yubao.';
      this.setState('error', msg);
      opts.onError?.('network-error', msg);
      return { ok: false, errorCode: 'network-error', errorMessageVi: msg };
    }
  }

  private startMicStreamingPipeline(): void {
    if (!this.audioCtx || !this.stream || !this.audioCtx.createScriptProcessor) return;
    try {
      this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
      // Buffer 2048 giảm một nửa độ trễ khung âm (~42ms @48kHz) so với 4096
      this.processorNode = this.audioCtx.createScriptProcessor(2048, 1, 1);
      const inputRate = this.audioCtx.sampleRate || 48000;
      this.processorNode.onaudioprocess = (ev: AudioProcessingEvent) => {
        if (this.muted || !this.ws || this.ws.readyState !== 1) {
          this.activeOpts?.onWaveform?.(new Array(24).fill(8));
          return;
        }
        const input = ev.inputBuffer.getChannelData(0);
        const { b64, rms } = float32ToPcm16Base64(input, inputRate, 16000);
        if (rms > 0.025) {
          this.lastVoiceActivityMs = Date.now();
        }
        this.phase += 0.45;
        this.activeOpts?.onWaveform?.(buildBarsFromLevel(rms * 4.5, this.phase));
        if (!this.setupCompleted) return;
        this.ws.send(
          JSON.stringify({
            realtimeInput: {
              mediaChunks: [
                {
                  mimeType: 'audio/pcm;rate=16000',
                  data: b64,
                },
              ],
            },
          }),
        );
      };
      this.sourceNode.connect(this.processorNode);
      // Đi qua GainNode(0) để vừa giữ onaudioprocess chạy trên Chrome/Safari/iPad vừa tuyệt đối KHÔNG vọng mic ra loa gây nhiễu VAD
      if (typeof this.audioCtx.createGain === 'function') {
        const silent = this.audioCtx.createGain();
        silent.gain.value = 0;
        this.silentGainNode = silent;
        this.processorNode.connect(silent);
        silent.connect(this.audioCtx.destination);
      } else {
        this.processorNode.connect(this.audioCtx.destination);
      }
    } catch {
      // ignore audio capture node error in constrained test environments
    }
  }

  private startCountdownTimer(): void {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.activeOpts?.onTimerTick?.(this.maxDurationSec, 0);
    this.countdownTimer = setInterval(() => {
      const now = Date.now();
      const elapsedSec = Math.max(0, Math.floor((now - this.startedAtMs) / 1000));
      const rem = Math.max(0, this.maxDurationSec - elapsedSec);
      this.activeOpts?.onTimerTick?.(rem, elapsedSec);
      if (rem <= 0) {
        this.endedReason = 'timeout';
        void this.end();
        return;
      }
      // Tự ngắt khi im lặng quá lâu để tránh bỏ quên treo mic (VIP: 60s · SVIP: 5 phút)
      const idleCutoffMs = this.unrestrictedSession ? LIVE_IDLE_SILENCE_CUTOFF_SVIP_MS : LIVE_IDLE_SILENCE_CUTOFF_VIP_MS;
      if (
        this.setupCompleted &&
        this.state === 'listening' &&
        this.activeSources.size === 0 &&
        this.lastVoiceActivityMs > 0 &&
        now - this.lastVoiceActivityMs >= idleCutoffMs
      ) {
        this.endedReason = 'idle-silence';
        this.activeOpts?.onError?.(
          'idle-silence',
          this.unrestrictedSession
            ? 'Không phát hiện giọng nói sau 5 phút — Yubao SVIP đã tạm ngắt để tiết kiệm thời lượng hôm nay.'
            : 'Không phát hiện giọng nói sau 60 giây — Yubao đã tự ngắt để tiết kiệm phút gọi cho bạn.',
        );
        void this.end();
      }
    }, 1000);
  }

  private async cleanupHardwareOnly(): Promise<void> {
    if (this.pageHideHandler && typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.pageHideHandler);
      this.pageHideHandler = null;
    }
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.stopAudioPlaybackQueue();
    try {
      this.processorNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.silentGainNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.sourceNode?.disconnect();
    } catch {
      // ignore
    }
    this.processorNode = null;
    this.silentGainNode = null;
    this.sourceNode = null;
    if (this.stream) {
      this.stream.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      this.stream = null;
    }
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      try {
        socket.close(1000, 'user-ended');
      } catch {
        // ignore
      }
    }
    const closeCtxFn = this.audioCtx?.close;
    if (closeCtxFn && this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      await closeCtxFn.call(ctx).catch(() => {});
    } else {
      this.audioCtx = null;
    }
    if (this.releaseIosAudioSession) {
      const rel = this.releaseIosAudioSession;
      this.releaseIosAudioSession = null;
      rel();
    }
  }

  async end(): Promise<LiveCallSummary | null> {
    this.abortedBeforeReady = true;
    if (this.endingPromise) return this.endingPromise;
    if (this.state === 'idle' || this.state === 'ended') return null;

    this.endingPromise = (async () => {
      this.setState('ending', 'Đang kết thúc cuộc gọi & lưu phần ôn tập…');
      await this.cleanupHardwareOnly();

      const endedAtMs = Date.now();
      const durationSec = this.startedAtMs > 0 ? Math.max(1, Math.round((endedAtMs - this.startedAtMs) / 1000)) : 0;

      if (this.sessionId && this.tokenEndpoint) {
        try {
          const idToken = await (this.deps.getIdToken ? this.deps.getIdToken() : getCurrentFirebaseIdToken());
          if (idToken) {
            const fetchFn = this.deps.fetchImpl ?? fetch;
            await fetchFn(`${this.tokenEndpoint}/live/usage`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                sessionId: this.sessionId,
                actualDurationSec: durationSec,
                abuseStrikes: this.abuseStrikes,
                endedReason: this.endedReason,
              }),
              keepalive: true,
            }).catch(() => {});
          }
        } catch {
          // ignore usage reconciliation error
        }
      }

      this.finalizeOpenTranscriptTurns();
      const { corrections, newWords } = extractPostCallReviewItems(this.lang, this.transcript, this.existingCards);
      const summary: LiveCallSummary = {
        sessionId: this.sessionId || `local-${endedAtMs}`,
        lang: this.lang,
        topicId: this.topicId,
        topicLabelVi: this.topicLabelVi || this.topicId,
        startedAt: this.startedAtIso || new Date(endedAtMs).toISOString(),
        endedAt: new Date(endedAtMs).toISOString(),
        durationSec,
        transcript: [...this.transcript],
        corrections,
        newWords,
        endedReason: this.endedReason,
        abuseStrikes: this.abuseStrikes,
      };

      await saveLiveCallSummaryToReview(summary).catch(() => {});
      this.setState('ended', 'Đã kết thúc cuộc gọi và lưu kết quả vào Ôn tập.');
      this.activeOpts?.onEnded?.(summary);
      return summary;
    })();

    return this.endingPromise;
  }
}
