/**
 * Engine Nhận Dạng Giọng Nói Local 0 Đồng (`localAsrEngine.ts` — NC-MIC-01):
 * - Tầng 1: Vosk-browser khoá Grammar (`[target + cặp dễ nhầm/nhiễu + "[unk]"]`) cho từ đơn & cụm ngắn:
 *   EN ≤ 3 từ · ZH ≤ 4 chữ Hán · JA ≤ 6 mora.
 * - Tầng 2: Whisper WASM khoá ngôn ngữ (`en` / `zh` / `ja`) cho câu dài hơn.
 * - Tải lười on-demand theo ngôn ngữ đang học từ CDN công khai miễn phí (HuggingFace / GitHub Releases)
 *   và lưu cache bền trong `CacheStorage` (`yubao-asr-models-v1`) — 0 đồng, không đụng trần 20.000 tệp / 25 MiB của Cloudflare Pages.
 * - Chạy 100% cục bộ trên máy (bảo vệ quyền riêng tư trẻ em `DT2-007`). Chỉ rơi mềm sang Web Speech API khi:
 *   (a) model local chưa sẵn sàng/WASM lỗi VÀ (b) `isVoiceCloudAllowedForSettings(settings) === true`.
 */

import { isVoiceCloudAllowedForSettings } from './ageBandPolicy';
import type { ActiveLanguage, SettingsRecord } from './db';
import { splitJapaneseMora } from './phoneticScoringEngine';
import { getSpeechRecognitionCtor, recognizeOnce } from './speechScore';
import { toSimplifiedHanzi } from '../utils/hanziScript';

export type AsrRouteKind = 'vosk-grammar' | 'whisper-lang';
export type AsrEngineUsed = 'vosk' | 'whisper' | 'webspeech' | 'none';

export interface AsrAlternativeItem {
  text: string;
  confidence: number;
}

export interface AsrRecognitionResult {
  engine: AsrEngineUsed;
  route: AsrRouteKind;
  transcript: string;
  alternatives: AsrAlternativeItem[];
  confidence: number;
  latencyMs: number;
  hadUnknownToken: boolean;
  unavailableReasonVi?: string;
}

export interface LocalModelSpec {
  id: string;
  engine: 'vosk' | 'whisper';
  lang: ActiveLanguage | 'multi';
  labelVi: string;
  approxMb: number;
  archiveFormat?: 'tar.gz' | 'zip' | 'onnx';
  urls: string[];
}

export const ASR_MODEL_CACHE_NAME = 'yubao-asr-models-v1';

/**
 * Danh mục model công khai miễn phí tải lười on-demand (HuggingFace / AlphaCephei GitHub Releases),
 * lưu cache cục bộ trong CacheStorage để dùng offline những lần sau (0 đồng).
 */
export const LOCAL_ASR_MODEL_SPECS: Record<'vosk-en' | 'vosk-zh' | 'vosk-ja' | 'whisper-tiny', LocalModelSpec> = {
  'vosk-en': {
    id: 'vosk-model-small-en-us-0.15',
    engine: 'vosk',
    lang: 'en',
    labelVi: 'Bộ nghe từ đơn Tiếng Anh',
    approxMb: 40,
    archiveFormat: 'tar.gz',
    urls: [
      'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz',
    ],
  },
  'vosk-zh': {
    id: 'vosk-model-small-cn-0.3',
    engine: 'vosk',
    lang: 'zh',
    labelVi: 'Bộ nghe từ đơn Tiếng Trung',
    approxMb: 42,
    archiveFormat: 'tar.gz',
    urls: [
      'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-cn-0.3.tar.gz',
    ],
  },
  'vosk-ja': {
    id: 'vosk-model-small-ja-0.22',
    engine: 'vosk',
    lang: 'ja',
    labelVi: 'Bộ nghe từ đơn Tiếng Nhật',
    approxMb: 47,
    archiveFormat: 'zip',
    urls: [
      'https://huggingface.co/rhasspy/vosk-models/resolve/main/ja/vosk-model-small-ja-0.22.zip',
      'https://huggingface.co/localstack/vosk-models/resolve/main/vosk-model-small-ja-0.22.zip',
    ],
  },
  'whisper-tiny': {
    id: 'Xenova/whisper-tiny',
    engine: 'whisper',
    lang: 'multi',
    labelVi: 'Bộ nghe câu dài & đa ngữ',
    approxMb: 45,
    archiveFormat: 'onnx',
    urls: ['https://huggingface.co/Xenova/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx'],
  },
};

export interface LocalAsrRuntimeAdapter {
  isReady?(lang: ActiveLanguage, route: AsrRouteKind): boolean;
  preload?(lang: ActiveLanguage, route: AsrRouteKind, onProgress?: (pct: number) => void): Promise<boolean>;
  recognizeVoskGrammar(opts: {
    lang: ActiveLanguage;
    pcm16k: Float32Array;
    sampleRate: number;
    grammar: string[];
    onProgress?: (pct: number) => void;
  }): Promise<{ alternatives: AsrAlternativeItem[]; hadUnknownToken?: boolean }>;
  recognizeWhisperLang(opts: {
    lang: ActiveLanguage;
    pcm16k: Float32Array;
    sampleRate: number;
    onProgress?: (pct: number) => void;
  }): Promise<{ alternatives: AsrAlternativeItem[] }>;
}

let customRuntimeAdapter: LocalAsrRuntimeAdapter | null = null;

/** Đăng ký runtime ASR local (dùng cho trình duyệt hoặc benchmark/test). */
export function registerLocalAsrRuntime(adapter: LocalAsrRuntimeAdapter | null): void {
  customRuntimeAdapter = adapter;
}

export function resetLocalAsrRuntimeForTests(): void {
  customRuntimeAdapter = null;
}

/**
 * Chọn tuyến nhận dạng tối ưu theo độ dài phát ngôn (`NC-MIC-01`):
 * - EN ≤ 3 từ, ZH ≤ 4 chữ Hán, JA ≤ 6 mora → `'vosk-grammar'` (khoá tập từ + `[unk]`).
 * - Câu dài hơn → `'whisper-lang'` (khoá ngôn ngữ).
 */
export function selectAsrRoute(
  lang: ActiveLanguage,
  target: string,
  targetReading?: string,
): AsrRouteKind {
  const raw = (target ?? '').trim();
  if (lang === 'en') {
    const words = raw
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    return words.length <= 3 ? 'vosk-grammar' : 'whisper-lang';
  }
  if (lang === 'zh') {
    const hanziCount = [...toSimplifiedHanzi(raw)].filter((c) => /[\u4e00-\u9fff]/.test(c)).length;
    return hanziCount <= 4 ? 'vosk-grammar' : 'whisper-lang';
  }
  const kanaSource = (targetReading && targetReading.trim()) || raw;
  const moraCount = splitJapaneseMora(kanaSource).length;
  return moraCount <= 6 ? 'vosk-grammar' : 'whisper-lang';
}

const EN_MINIMAL_CONFUSERS: Record<string, string[]> = {
  from: ['form', 'front', 'frame', 'for', 'add'],
  ship: ['sheep', 'shop', 'slip', 'sip'],
  sheep: ['ship', 'cheap', 'sleep', 'sheet'],
  three: ['tree', 'free', 'thee'],
  tree: ['three', 'free', 'tea'],
  cat: ['cut', 'cap', 'hat', 'bat'],
  cut: ['cat', 'cup', 'gut'],
  sit: ['seat', 'set', 'bit'],
  seat: ['sit', 'seed', 'heat'],
  live: ['leave', 'life', 'love'],
  leave: ['live', 'leaf', 'lead'],
  bad: ['bed', 'bat', 'dad'],
  bed: ['bad', 'bet', 'red'],
  man: ['men', 'map', 'pan'],
  men: ['man', 'pen', 'ten'],
  rich: ['reach', 'ridge'],
  reach: ['rich', 'each'],
  cap: ['cup', 'cat', 'cab'],
  cup: ['cap', 'cut', 'cub'],
  thank: ['tank', 'sank'],
  thanks: ['tanks', 'thinks'],
  think: ['sink', 'thing'],
};

const DEFAULT_ZH_DISTRACTORS = [
  '不是', '没有', '请问', '谢谢', '再见', '知道', '今天', '可以', '朋友', '老师',
  '吃', '喝', '听', '看', '去', '来', '走', '买',
];
const DEFAULT_ZH_SINGLE_ATTRACTORS = ['吃', '喝', '听', '看', '去', '来', '走', '买'];
const DEFAULT_JA_DISTRACTORS = [
  'おはよう', 'ありがとう', 'すみません', 'さようなら', 'みず', 'がっこう', 'せんせい', 'ともだち', 'でんわ', 'たべる',
];
const DEFAULT_EN_DISTRACTORS = [
  'hello', 'morning', 'water', 'teacher', 'station', 'coffee', 'please', 'friend',
];

/**
 * Xây dựng từ vựng grammar bắt buộc cho Vosk-browser (`[target + nhiễu/cặp tối thiểu + "[unk]"]`):
 * Đảm bảo có ít nhất các cặp dễ nhầm và `"[unk]"` để từ ngoài tập bị đẩy sang `"[unk]"` (0% nhận nhầm).
 */
export function buildGrammarVocabulary(
  lang: ActiveLanguage,
  target: string,
  lessonWords: string[] = [],
  targetReading?: string,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (tok: string) => {
    const cleaned = tok.trim();
    if (!cleaned || cleaned === '[unk]') return;
    const key = lang === 'en' ? cleaned.toLowerCase() : cleaned;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(lang === 'en' ? cleaned.toLowerCase() : cleaned);
  };

  if (lang === 'en') {
    const cleanTarget = target
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    add(cleanTarget);
    for (const w of cleanTarget.split(' ')) {
      add(w);
      for (const conf of EN_MINIMAL_CONFUSERS[w] ?? []) {
        add(conf);
      }
    }
  } else if (lang === 'zh') {
    const simp = toSimplifiedHanzi(target).replace(/[。、！？「」『』.,!?\s]/g, '');
    add(simp);
    add(target.replace(/[。、！？「」『』.,!?\s]/g, ''));
  } else {
    add(target.replace(/[。、！？「」『』.,!?\s]/g, ''));
    if (targetReading) add(targetReading.replace(/[。、！？「」『』.,!?\s]/g, ''));
  }

  for (const d of lessonWords.slice(0, 8)) {
    const cleanD =
      lang === 'en'
        ? d.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim()
        : d.replace(/[。、！？「」『』.,!?\s]/g, '');
    add(cleanD);
  }

  const fallbackPool =
    lang === 'zh' ? DEFAULT_ZH_DISTRACTORS : lang === 'ja' ? DEFAULT_JA_DISTRACTORS : DEFAULT_EN_DISTRACTORS;
  const maxBeforeUnk = lang === 'zh' ? 13 : 9;
  for (const fb of fallbackPool) {
    if (out.length >= maxBeforeUnk) break;
    if (lang === 'zh' && (fb.includes(out[0]) || out[0].includes(fb))) continue;
    add(fb);
  }
  if (lang === 'zh') {
    let singleCount = 0;
    for (const ch of DEFAULT_ZH_SINGLE_ATTRACTORS) {
      if (singleCount >= 4) break;
      if (out[0] && (ch.includes(out[0]) || out[0].includes(ch))) continue;
      if (!seen.has(ch)) add(ch);
      if (seen.has(ch)) singleCount++;
    }
  }

  // Luôn chốt `"[unk]"` ở cuối danh sách grammar để tiếng lạ không bị ép về từ đích
  out.push('[unk]');
  return out;
}

const VOSK_CDN_SCRIPT = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const TRANSFORMERS_CDN_ESM = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0/+esm';
const VOSK_SCRIPT_TIMEOUT_MS = 6000;
const VOSK_FETCH_TIMEOUT_MS = 15000;
const VOSK_CREATE_MODEL_TIMEOUT_MS = 12000;

const loadedVoskModels = new Map<string, Promise<unknown>>();
const readyVoskModels = new Set<string>();
const failedVoskModels = new Set<string>();
const inflightPreloads = new Map<string, Promise<boolean>>();
let voskScriptPromise: Promise<unknown> | null = null;
let loadedWhisperPipeline: Promise<unknown> | null = null;
let whisperReady = false;

function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, timeoutMs);
    promise.then(
      (val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      },
    );
  });
}

/** Kiểm tra đồng bộ xem bộ chấm âm cục bộ đã nạp sẵn trên RAM (chấm tức thì <1s) hay chưa. */
export function isLocalAsrRuntimeReady(lang: ActiveLanguage, route: AsrRouteKind): boolean {
  if (customRuntimeAdapter?.isReady?.(lang, route)) return true;
  if (route === 'vosk-grammar') {
    const spec = LOCAL_ASR_MODEL_SPECS[`vosk-${lang}`];
    return readyVoskModels.has(spec.id);
  }
  return whisperReady;
}

function loadVoskBrowserGlobal(): Promise<{ createModel?: (url: string) => Promise<unknown> } | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  const w = window as unknown as { Vosk?: { createModel?: (url: string) => Promise<unknown> } };
  if (w.Vosk?.createModel) return Promise.resolve(w.Vosk);
  if (!voskScriptPromise) {
    voskScriptPromise = raceWithTimeout(
      new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = VOSK_CDN_SCRIPT;
        s.async = true;
        s.crossOrigin = 'anonymous';
        s.onload = () => {
          const g = (window as unknown as { Vosk?: unknown }).Vosk ?? null;
          if (!g) voskScriptPromise = null;
          resolve(g);
        };
        s.onerror = () => {
          voskScriptPromise = null;
          resolve(null);
        };
        document.head.appendChild(s);
      }),
      VOSK_SCRIPT_TIMEOUT_MS,
      null,
    ).then((res) => {
      if (!res) voskScriptPromise = null;
      return res;
    });
  }
  return voskScriptPromise as Promise<{ createModel?: (url: string) => Promise<unknown> } | null>;
}

function writeAscii(buf: Uint8Array, offset: number, str: string, maxLen: number): void {
  const bytes = new TextEncoder().encode(str);
  const len = Math.min(bytes.length, maxLen);
  buf.set(bytes.subarray(0, len), offset);
}

function buildTarHeader(entryName: string, size: number, isDir = false): Uint8Array {
  const header = new Uint8Array(512);
  let name = entryName;
  let prefix = '';
  if (new TextEncoder().encode(name).length > 100) {
    const slash = name.lastIndexOf('/');
    if (slash > 0) {
      prefix = name.slice(0, slash);
      name = name.slice(slash + 1);
    }
  }
  writeAscii(header, 0, name, 100);
  writeAscii(header, 100, isDir ? '0000755\0' : '0000644\0', 8);
  writeAscii(header, 108, '0000000\0', 8);
  writeAscii(header, 116, '0000000\0', 8);
  writeAscii(header, 124, `${size.toString(8).padStart(11, '0')}\0`, 12);
  writeAscii(header, 136, `${Math.floor(Date.now() / 1000).toString(8).padStart(11, '0')}\0`, 12);
  header.fill(0x20, 148, 156); // placeholder checksum
  header[156] = isDir ? 0x35 : 0x30; // '5' directory or '0' regular file
  writeAscii(header, 257, 'ustar\0', 6);
  writeAscii(header, 263, '00', 2);
  if (prefix) writeAscii(header, 345, prefix, 155);

  let sum = 0;
  for (let i = 0; i < 512; i++) sum += header[i];
  writeAscii(header, 148, `${sum.toString(8).padStart(6, '0')}\0 `, 8);
  return header;
}

async function decompressDeflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream unsupported');
  }
  const ds = new DecompressionStream('deflate-raw');
  const ab = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Chuyển đổi file model Vosk `.zip` (ví dụ `vosk-model-small-ja-0.22.zip` từ HuggingFace)
 * sang định dạng `.tar.gz` có thư mục gốc `model/` mà `vosk-browser` yêu cầu — thuần trình duyệt 0 dependency!
 */
export async function convertZipToVoskTarGzBlob(zipBuffer: ArrayBuffer): Promise<Blob> {
  const bytes = new Uint8Array(zipBuffer);
  const view = new DataView(zipBuffer);
  const minOff = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minOff; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Invalid ZIP: EOCD not found');

  const totalEntries = view.getUint16(eocd + 10, true);
  let cdPtr = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder('utf-8');
  const tarParts: Uint8Array[] = [];
  const emittedDirs = new Set<string>();
  const ensureDir = (dirPath: string) => {
    const cleanDir = dirPath.endsWith('/') ? dirPath : `${dirPath}/`;
    if (emittedDirs.has(cleanDir)) return;
    emittedDirs.add(cleanDir);
    tarParts.push(buildTarHeader(cleanDir, 0, true));
  };
  ensureDir('model/');

  for (let idx = 0; idx < totalEntries; idx++) {
    if (view.getUint32(cdPtr, true) !== 0x02014b50) break;
    const method = view.getUint16(cdPtr + 10, true);
    const compSize = view.getUint32(cdPtr + 20, true);
    const nameLen = view.getUint16(cdPtr + 28, true);
    const extraLen = view.getUint16(cdPtr + 30, true);
    const commentLen = view.getUint16(cdPtr + 32, true);
    const localHeaderOff = view.getUint32(cdPtr + 42, true);
    const rawName = decoder.decode(bytes.subarray(cdPtr + 46, cdPtr + 46 + nameLen));
    cdPtr += 46 + nameLen + extraLen + commentLen;

    if (!rawName || rawName.endsWith('/')) continue;
    if (view.getUint32(localHeaderOff, true) !== 0x04034b50) continue;
    const locNameLen = view.getUint16(localHeaderOff + 26, true);
    const locExtraLen = view.getUint16(localHeaderOff + 28, true);
    const dataStart = localHeaderOff + 30 + locNameLen + locExtraLen;
    const compBytes = bytes.subarray(dataStart, dataStart + compSize);

    let fileBytes: Uint8Array;
    if (method === 0) {
      fileBytes = compBytes;
    } else if (method === 8) {
      fileBytes = await decompressDeflateRaw(compBytes);
    } else {
      continue;
    }

    const slashIdx = rawName.indexOf('/');
    const relInside = slashIdx >= 0 ? rawName.slice(slashIdx + 1) : rawName;
    if (!relInside) continue;
    const tarName = `model/${relInside}`;
    const segs = tarName.split('/');
    let accDir = '';
    for (let d = 0; d < segs.length - 1; d++) {
      accDir += `${segs[d]}/`;
      ensureDir(accDir);
    }

    tarParts.push(buildTarHeader(tarName, fileBytes.length, false));
    tarParts.push(fileBytes);
    const rem = fileBytes.length % 512;
    if (rem !== 0) {
      tarParts.push(new Uint8Array(512 - rem));
    }
  }
  tarParts.push(new Uint8Array(1024)); // EOF TAR blocks

  const tarBlob = new Blob(tarParts as BlobPart[]);
  if (typeof CompressionStream === 'undefined') {
    throw new Error('CompressionStream gzip unsupported');
  }
  const gzStream = tarBlob.stream().pipeThrough(new CompressionStream('gzip'));
  const gzBuf = await new Response(gzStream).arrayBuffer();
  return new Blob([gzBuf], { type: 'application/gzip' });
}

async function fetchModelBlobWithCache(
  spec: LocalModelSpec,
  onProgress?: (pct: number) => void,
): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const cacheUrl = `https://yubao-local-asr.cache/${spec.id}`;
  try {
    if ('caches' in window) {
      const cache = await caches.open(ASR_MODEL_CACHE_NAME);
      const hit = await cache.match(cacheUrl);
      if (hit) {
        onProgress?.(100);
        const blob = await hit.blob();
        return URL.createObjectURL(blob);
      }
    }
  } catch {
    // tiếp tục tải mạng nếu CacheStorage không sẵn
  }

  for (const url of spec.urls) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const fetchTimer = ctrl ? setTimeout(() => ctrl.abort(), VOSK_FETCH_TIMEOUT_MS) : null;
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (fetchTimer) clearTimeout(fetchTimer);
      if (!res.ok) continue;
      const total = Number(res.headers.get('content-length') || 0);
      let rawBlob: Blob;
      if (!res.body || !total) {
        rawBlob = await res.blob();
      } else {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            onProgress?.(Math.min(95, Math.round((received / total) * 95)));
          }
        }
        rawBlob = new Blob(chunks as BlobPart[]);
      }

      const finalBlob =
        spec.archiveFormat === 'zip'
          ? await convertZipToVoskTarGzBlob(await rawBlob.arrayBuffer())
          : rawBlob;

      if ('caches' in window) {
        try {
          const cache = await caches.open(ASR_MODEL_CACHE_NAME);
          await cache.put(cacheUrl, new Response(finalBlob, { status: 200 }));
        } catch {
          // bỏ qua lỗi đầy quota cache
        }
      }
      onProgress?.(100);
      return URL.createObjectURL(finalBlob);
    } catch {
      if (fetchTimer) clearTimeout(fetchTimer);
      // thử mirror kế tiếp
    }
  }
  return null;
}

export async function isLocalAsrModelCached(lang: ActiveLanguage, route: AsrRouteKind): Promise<boolean> {
  if (customRuntimeAdapter?.isReady?.(lang, route)) return true;
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  const spec = route === 'vosk-grammar' ? LOCAL_ASR_MODEL_SPECS[`vosk-${lang}`] : LOCAL_ASR_MODEL_SPECS['whisper-tiny'];
  try {
    const cache = await caches.open(ASR_MODEL_CACHE_NAME);
    const hit = await cache.match(`https://yubao-local-asr.cache/${spec.id}`);
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function preloadLocalAsrModel(
  lang: ActiveLanguage,
  route: AsrRouteKind,
  onProgress?: (pct: number) => void,
): Promise<boolean> {
  if (customRuntimeAdapter?.preload) {
    return customRuntimeAdapter.preload(lang, route, onProgress);
  }
  const spec = route === 'vosk-grammar' ? LOCAL_ASR_MODEL_SPECS[`vosk-${lang}`] : LOCAL_ASR_MODEL_SPECS['whisper-tiny'];
  const key = `${route}:${spec.id}`;
  const existing = inflightPreloads.get(key);
  if (existing) return existing;

  const task = (async () => {
    const blobUrl = await fetchModelBlobWithCache(spec, onProgress);
    if (!blobUrl) return false;
    // Với Vosk: chủ động làm nóng sẵn worker/WASM trên nền ngay khi mở bài (có timeout cứng chống treo 96%)
    if (route === 'vosk-grammar' && !readyVoskModels.has(spec.id) && !failedVoskModels.has(spec.id)) {
      try {
        const voskGlobal = await loadVoskBrowserGlobal();
        const createModel = voskGlobal?.createModel;
        if (createModel && !loadedVoskModels.has(spec.id)) {
          const initPromise = raceWithTimeout(
            createModel(blobUrl).catch(() => null),
            VOSK_CREATE_MODEL_TIMEOUT_MS,
            null,
          ).then((created) => {
            if (created) {
              readyVoskModels.add(spec.id);
            } else {
              failedVoskModels.add(spec.id);
              loadedVoskModels.delete(spec.id);
            }
            if (blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
            return created;
          });
          loadedVoskModels.set(spec.id, initPromise);
          const created = await initPromise;
          return Boolean(created);
        }
      } catch {
        // giữ nguyên file đã cache trong CacheStorage
      }
    }
    if (blobUrl.startsWith('blob:')) {
      URL.revokeObjectURL(blobUrl);
    }
    return true;
  })().finally(() => {
    inflightPreloads.delete(key);
  });
  inflightPreloads.set(key, task);
  return task;
}

async function runBrowserVoskGrammar(opts: {
  lang: ActiveLanguage;
  pcm16k: Float32Array;
  sampleRate: number;
  grammar: string[];
  onProgress?: (pct: number) => void;
}): Promise<{ alternatives: AsrAlternativeItem[]; hadUnknownToken: boolean } | null> {
  try {
    const spec = LOCAL_ASR_MODEL_SPECS[`vosk-${opts.lang}`];
    if (!spec.urls.length) return null;
    const modKey = spec.id;
    // Nếu worker vosk-browser đã treo/lỗi trong phiên này -> bỏ qua ngay, không đứng im 96% nữa
    if (failedVoskModels.has(modKey)) return null;
    let modelPromise = loadedVoskModels.get(modKey);
    if (!modelPromise) {
      modelPromise = (async () => {
        const voskGlobal = await loadVoskBrowserGlobal();
        const createModel = voskGlobal?.createModel;
        if (!createModel) return null;
        const blobUrl = await fetchModelBlobWithCache(spec, opts.onProgress);
        if (!blobUrl) return null;
        try {
          opts.onProgress?.(96);
          const created = await raceWithTimeout(
            createModel(blobUrl).catch(() => null),
            VOSK_CREATE_MODEL_TIMEOUT_MS,
            null,
          );
          if (!created) {
            failedVoskModels.add(modKey);
            loadedVoskModels.delete(modKey);
          } else {
            readyVoskModels.add(modKey);
            opts.onProgress?.(100);
          }
          return created;
        } catch (err) {
          failedVoskModels.add(modKey);
          loadedVoskModels.delete(modKey);
          throw err;
        } finally {
          if (blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
          }
        }
      })().then((res) => {
        if (!res) loadedVoskModels.delete(modKey);
        return res;
      });
      loadedVoskModels.set(modKey, modelPromise);
    }

    const model = (await modelPromise) as {
      KaldiRecognizer?: new (sr: number, grammarJson?: string) => {
        setWords?: (v: boolean) => void;
        acceptWaveformFloat?: (buf: Float32Array, sr: number) => void;
        retrieveFinalResult?: () => void;
        on?: (ev: string, cb: (msg: { result?: { text?: string; result?: Array<{ conf?: number }> } }) => void) => void;
        remove?: () => void;
      };
    } | null;
    if (!model?.KaldiRecognizer) return null;

    const rec = new model.KaldiRecognizer(opts.sampleRate, JSON.stringify(opts.grammar));
    rec.setWords?.(true);
    return await new Promise((resolve) => {
      let resolved = false;
      const done = (val: { alternatives: AsrAlternativeItem[]; hadUnknownToken: boolean } | null) => {
        if (resolved) return;
        resolved = true;
        try {
          rec.remove?.();
        } catch {}
        resolve(val);
      };
      const timer = setTimeout(() => done(null), 3500);
      rec.on?.('result', (msg) => {
        clearTimeout(timer);
        const text = (msg?.result?.text ?? '').trim();
        const words = msg?.result?.result ?? [];
        const avgConf =
          words.length > 0
            ? words.reduce((sum, w) => sum + (typeof w.conf === 'number' ? w.conf : 0.75), 0) / words.length
            : text === '[unk]' || !text
              ? 0.2
              : 0.78;
        const hadUnknownToken = text === '[unk]' || text.split(/\s+/).includes('[unk]');
        const cleaned = text.replace(/\[unk\]/g, '').trim();
        done({
          alternatives: cleaned ? [{ text: cleaned, confidence: avgConf }] : [],
          hadUnknownToken,
        });
      });
      rec.acceptWaveformFloat?.(opts.pcm16k, opts.sampleRate);
      rec.retrieveFinalResult?.();
    });
  } catch {
    return null;
  }
}

async function runBrowserWhisperLang(opts: {
  lang: ActiveLanguage;
  pcm16k: Float32Array;
  onProgress?: (pct: number) => void;
}): Promise<{ alternatives: AsrAlternativeItem[] } | null> {
  try {
    if (!loadedWhisperPipeline) {
      loadedWhisperPipeline = (async () => {
        try {
          const tf = (await import(/* @vite-ignore */ TRANSFORMERS_CDN_ESM)) as {
            pipeline?: (task: string, model: string, cfg?: Record<string, unknown>) => Promise<unknown>;
          };
          if (!tf.pipeline) {
            loadedWhisperPipeline = null;
            return null;
          }
          const pipe = await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
            dtype: 'q8',
            progress_callback: (p: { progress?: number }) => {
              if (typeof p?.progress === 'number') opts.onProgress?.(Math.round(p.progress));
            },
          });
          if (!pipe) loadedWhisperPipeline = null;
          else whisperReady = true;
          return pipe;
        } catch {
          loadedWhisperPipeline = null;
          return null;
        }
      })();
    }
    const pipe = (await loadedWhisperPipeline) as
      | ((audio: Float32Array, cfg: Record<string, unknown>) => Promise<{ text?: string }>)
      | null;
    if (!pipe) return null;
    const langName = opts.lang === 'zh' ? 'chinese' : opts.lang === 'ja' ? 'japanese' : 'english';
    const out = await pipe(opts.pcm16k, { language: langName, task: 'transcribe' });
    const text = (out?.text ?? '').trim();
    return { alternatives: text ? [{ text, confidence: 0.8 }] : [] };
  } catch {
    return null;
  }
}

/**
 * Thực thi nhận dạng giọng nói theo kiến trúc 2 tầng + rơi mềm an toàn (`NC-MIC-01`):
 * 1) Ưu tiên tuyệt đối `customRuntimeAdapter` hoặc Vosk-browser (khoá grammar) / Whisper WASM (khoá ngôn ngữ).
 * 2) Nếu WASM local không sẵn sàng: kiểm tra nghiêm ngặt `isVoiceCloudAllowedForSettings(settings)` (`DT2-007`)
 *    trước khi fallback sang Web Speech API. Trẻ em chưa bật công tắc phụ huynh KHÔNG bao giờ bị gửi giọng ra ngoài!
 */
export async function recognizeLocalOrFallback(opts: {
  lang: ActiveLanguage;
  target: string;
  targetReading?: string;
  lessonWords?: string[];
  pcm16k?: Float32Array;
  sampleRate?: number;
  settings?: Partial<SettingsRecord> | null;
  signal?: AbortSignal;
  stopSignal?: AbortSignal;
  onInterim?: (text: string) => void;
  onModelProgress?: (pct: number) => void;
  disableBrowserFallback?: boolean;
  /** Khi Web Speech đã chạy trực tiếp song song trong lúc người dùng giữ/nói, không mở thêm phiên Web Speech sau khi đã dừng thu. */
  skipCloudWebSpeech?: boolean;
}): Promise<AsrRecognitionResult> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const route = selectAsrRoute(opts.lang, opts.target, opts.targetReading);
  const sr = opts.sampleRate ?? 16000;
  const grammar = route === 'vosk-grammar' ? buildGrammarVocabulary(opts.lang, opts.target, opts.lessonWords, opts.targetReading) : [];

  const elapsed = () =>
    Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt));

  // 1) Runtime local được đăng ký hoặc Vosk/Whisper trên trình duyệt khi đã có PCM 16k
  if (opts.pcm16k && opts.pcm16k.length >= 256) {
    if (customRuntimeAdapter) {
      try {
        if (route === 'vosk-grammar') {
          const res = await customRuntimeAdapter.recognizeVoskGrammar({
            lang: opts.lang,
            pcm16k: opts.pcm16k,
            sampleRate: sr,
            grammar,
            onProgress: opts.onModelProgress,
          });
          const best = res.alternatives[0];
          return {
            engine: 'vosk',
            route,
            transcript: best?.text ?? '',
            alternatives: res.alternatives,
            confidence: best?.confidence ?? 0,
            latencyMs: elapsed(),
            hadUnknownToken: Boolean(res.hadUnknownToken),
          };
        }
        const res = await customRuntimeAdapter.recognizeWhisperLang({
          lang: opts.lang,
          pcm16k: opts.pcm16k,
          sampleRate: sr,
          onProgress: opts.onModelProgress,
        });
        const best = res.alternatives[0];
        return {
          engine: 'whisper',
          route,
          transcript: best?.text ?? '',
          alternatives: res.alternatives,
          confidence: best?.confidence ?? 0,
          latencyMs: elapsed(),
          hadUnknownToken: false,
        };
      } catch {
        // rơi mềm xuống tầng kế
      }
    }

    if (!opts.disableBrowserFallback) {
      if (route === 'vosk-grammar') {
        const voskOut = await runBrowserVoskGrammar({
          lang: opts.lang,
          pcm16k: opts.pcm16k,
          sampleRate: sr,
          grammar,
          onProgress: opts.onModelProgress,
        });
        if (voskOut) {
          const best = voskOut.alternatives[0];
          return {
            engine: 'vosk',
            route,
            transcript: best?.text ?? '',
            alternatives: voskOut.alternatives,
            confidence: best?.confidence ?? 0,
            latencyMs: elapsed(),
            hadUnknownToken: voskOut.hadUnknownToken,
          };
        }
      }
      const whisperOut = await runBrowserWhisperLang({
        lang: opts.lang,
        pcm16k: opts.pcm16k,
        onProgress: opts.onModelProgress,
      });
      if (whisperOut) {
        const best = whisperOut.alternatives[0];
        return {
          engine: 'whisper',
          route: route === 'vosk-grammar' && !LOCAL_ASR_MODEL_SPECS[`vosk-${opts.lang}`].urls.length ? 'whisper-lang' : route,
          transcript: best?.text ?? '',
          alternatives: whisperOut.alternatives,
          confidence: best?.confidence ?? 0,
          latencyMs: elapsed(),
          hadUnknownToken: false,
        };
      }
    }
  }

  // 2) Rơi mềm sang Web Speech API — CHỈ khi DT2-007 cho phép & chưa chạy live capture song song
  if (opts.skipCloudWebSpeech) {
    return {
      engine: 'none',
      route,
      transcript: '',
      alternatives: [],
      confidence: 0,
      latencyMs: elapsed(),
      hadUnknownToken: false,
      unavailableReasonVi:
        'Chưa bắt được lời đọc rõ — bạn thử giữ nút micro lâu hơn một chút, đọc to gần mic hơn, hoặc nghe lại bản thu rồi bấm tiếp tục nhé.',
    };
  }
  const cloudAllowed = isVoiceCloudAllowedForSettings(opts.settings ?? { ageBand: 'adult' });
  if (!cloudAllowed) {
    return {
      engine: 'none',
      route,
      transcript: '',
      alternatives: [],
      confidence: 0,
      latencyMs: elapsed(),
      hadUnknownToken: false,
      unavailableReasonVi:
        'Chế độ riêng tư trẻ em đang giữ giọng nói 100% trên thiết bị. Bạn có thể thu âm tự nghe lại hoặc bấm tự xác nhận đã đọc.',
    };
  }

  if (!getSpeechRecognitionCtor()) {
    return {
      engine: 'none',
      route,
      transcript: '',
      alternatives: [],
      confidence: 0,
      latencyMs: elapsed(),
      hadUnknownToken: false,
      unavailableReasonVi:
        'Thiết bị chưa bật bộ nhận dạng tự động lúc này. Bạn hãy nghe lại bản thu của mình rồi bấm tiếp tục nhé.',
    };
  }

  const speechLang = opts.lang === 'en' ? 'en-US' : opts.lang === 'ja' ? 'ja-JP' : 'zh-CN';
  const outcome = await recognizeOnce({
    target: opts.target,
    lang: speechLang,
    signal: opts.signal,
    stopSignal: opts.stopSignal,
    onInterim: opts.onInterim,
    voiceCloudPolicy: { allowed: true },
  });

  const alts: AsrAlternativeItem[] =
    outcome.alternativeConfidences && outcome.alternativeConfidences.length > 0
      ? outcome.alternativeConfidences.map((a) => ({ text: a.transcript, confidence: a.confidence }))
      : outcome.alternatives.map((t) => ({ text: t, confidence: 0.65 }));

  const topAlt = alts.find((a) => a.text === outcome.transcript) ?? alts[0];
  return {
    engine: 'webspeech',
    route,
    transcript: outcome.transcript,
    alternatives: alts,
    confidence: topAlt?.confidence ?? 0.65,
    latencyMs: elapsed(),
    hadUnknownToken: false,
  };
}
