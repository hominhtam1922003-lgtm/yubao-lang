/**
 * Từ điển Trung–Việt toàn diện (`DictionaryScreen.ts` — `#/dictionary`):
 * - Kho 6.331 mục từ (1.587 từ giáo trình Yubao có nghĩa Việt, Hán–Việt, bạn giả, ví dụ, mẹo nhớ + 4.744 từ mở rộng phổ thông bậc 1–6)
 *   cùng bảng 10.848 chữ Hán đơn (âm Hán–Việt + Pinyin) cho phép phân tích mọi ký tự/câu người dùng dán vào.
 * - Tra 4 chiều tức thì: Hán tự Giản thể · Phồn thể · Pinyin (có dấu, không dấu, số thanh) · Nghĩa tiếng Việt · Âm Hán–Việt.
 * - Phát âm chuẩn 1,0× & chậm 0,75× giữ cao độ qua kho Speechify `nanxu` (R2 CDN + `zh/manifest.json`),
 *   bóc thanh điệu từng âm tiết (`openSentenceToneBreakdownModal`), xem thứ tự nét tương tác (`HanziWriter`),
 *   phân tích bộ thủ (`radicals.json`), từ ghép liên quan và Sổ tay từ đã lưu.
 */
import { renderAppShell } from '../components/AppShell';
import { renderZhDictHubNavHtml } from '../components/HubNav';
import {
  closeSentenceToneBreakdownModal,
  openSentenceToneBreakdownModal,
} from '../components/SentenceToneBreakdown';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { CONTENT_VAULT_VER } from '../config/releaseVersion';
import { getAgeBandPolicy, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { evaluateTextAgeGate } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import { loadRadicals } from '../services/contentLoader';
import { unsealContentBytesToJson } from '../services/contentVault';
import {
  preloadLangAudioManifest,
  resolvePackagedAudioPath,
  speakChineseTts,
  stopLangSpeech,
} from '../services/langSpeech';
import { addCardToSrs, ensureProgress, ensureSettings } from '../services/srsEngine';
import { renderArticulationCoachHtml } from '../services/zhArticulationCoach';
import { safeStorageGetItem, safeStorageSetItem } from '../services/storageGuard';
import { formatHanziForDisplay, safeRadicalGlyph, toSimplifiedHanzi } from '../utils/hanziScript';
import { createManagedHanziWriter, type ManagedHanziWriter } from '../utils/hanziWriterHelper';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { foldVietnameseForSearch, matchesAccentInsensitive } from '../utils/vietnameseSearch';

export interface ZhDictionaryExample {
  h: string;
  p: string;
  v: string;
  a?: string;
}

export interface ZhDictionaryAltReading {
  p: string;
  v: string;
}

export interface ZhDictionaryEntry {
  h: string;
  t?: string;
  p: string;
  v: string;
  en?: string;
  hv: string;
  alt?: ZhDictionaryAltReading[];
  pos?: string;
  lvl: string;
  hsk?: string;
  tr?: string;
  st?: number;
  a?: string;
  r?: string;
  cl?: string[];
  q?: number;
  mn?: string;
  ff?: number;
  ffn?: string;
  ex?: ZhDictionaryExample[];
  src: 'yubao' | 'hsk';
}

export interface ZhDictionaryPayload {
  version: number;
  stats: {
    totalWords: number;
    curatedZhVi: number;
    hskExtended: number;
    hanVietChars: number;
    withAudio: number;
  };
  words: ZhDictionaryEntry[];
  chars: Record<string, [string, string]>;
}

const SAVED_DICT_KEY = 'yubao-zh-dict-saved-v1';
const HISTORY_DICT_KEY = 'yubao-zh-dict-history-v1';

let cachedDictionary: ZhDictionaryPayload | null = null;
let inflightDictionary: Promise<ZhDictionaryPayload | null> | null = null;

async function loadZhDictionary(): Promise<ZhDictionaryPayload | null> {
  if (cachedDictionary) return cachedDictionary;
  if (inflightDictionary) return inflightDictionary;
  const base =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const vQuery = encodeURIComponent(CONTENT_VAULT_VER);
  const ybcUrl = `${cleanBase}data/zh-dictionary.ybc?v=${vQuery}`;
  const jsonUrl = `${cleanBase}data/zh-dictionary.json?v=${vQuery}`;
  inflightDictionary = (async (): Promise<ZhDictionaryPayload | null> => {
    try {
      const ybcRes = await fetch(ybcUrl);
      if (ybcRes.ok) {
        const bytes = new Uint8Array(await ybcRes.arrayBuffer());
        const jsonText = unsealContentBytesToJson('data/zh-dictionary.json', bytes);
        if (jsonText) {
          const data = JSON.parse(jsonText) as ZhDictionaryPayload;
          if (data && Array.isArray(data.words)) {
            cachedDictionary = data;
            return data;
          }
        }
      }
    } catch {
      // fallback sang JSON trong môi trường dev/test
    }
    try {
      const res = await fetch(jsonUrl);
      if (!res.ok) return null;
      const data = (await res.json()) as ZhDictionaryPayload;
      if (!data || !Array.isArray(data.words)) return null;
      cachedDictionary = data;
      return data;
    } catch {
      return null;
    }
  })().finally(() => {
    inflightDictionary = null;
  });
  return inflightDictionary;
}

function loadSavedSet(): Set<string> {
  try {
    const raw = safeStorageGetItem(SAVED_DICT_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function persistSavedSet(set: Set<string>): void {
  try {
    safeStorageSetItem(SAVED_DICT_KEY, JSON.stringify(Array.from(set).slice(0, 500)), 'dict:save');
  } catch {
    // ignore storage quota errors
  }
}

function loadHistoryList(): string[] {
  try {
    const raw = safeStorageGetItem(HISTORY_DICT_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string').slice(0, 16) : [];
  } catch {
    return [];
  }
}

function pushHistoryItem(hanzi: string): string[] {
  const prev = loadHistoryList().filter((x) => x !== hanzi);
  const next = [hanzi, ...prev].slice(0, 16);
  try {
    safeStorageSetItem(HISTORY_DICT_KEY, JSON.stringify(next), 'dict:history');
  } catch {
    // ignore
  }
  return next;
}

function normalizePinyinSearch(raw: string): string {
  return foldVietnameseForSearch(raw)
    .replace(/[1-5]/g, '')
    .replace(/[^a-z]/g, '');
}

function playDictAudio(audioPath?: string, hanzi?: string, rate = 1): void {
  stopLangSpeech();
  const resolved = (audioPath && audioPath.trim()) || (hanzi ? resolvePackagedAudioPath('zh', hanzi) : undefined);
  if (resolved) {
    void audioService.playDetailed(resolved, { rate }).then((res) => {
      if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked' && hanzi) {
        speakChineseTts(hanzi, rate);
      }
    });
    return;
  }
  if (hanzi) {
    speakChineseTts(hanzi, rate);
  }
}

type DictFilterKey = 'all' | 'yubao' | 'len1' | 'len2' | 'len3' | 'tier13' | 'tier46' | 'bct' | 'saved';

function formatDictLevelLabel(raw?: string): string {
  const s = (raw ?? '').trim();
  if (!s) return 'Phổ thông';
  const mNew = s.match(/3\.0-(\d)/);
  if (mNew) return `Bậc ${mNew[1]}`;
  const mNum = s.match(/^[^0-9]*([1-6])$/);
  if (mNum && !/^Chặng|^BCT|^Nâng cao/i.test(s)) return `Bậc ${mNum[1]}`;
  return s;
}

export async function renderDictionaryScreen(root: HTMLElement, initialQuery = ''): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, progress, settings, lang: 'zh' });
  const activeBand = resolveEffectiveAgeBand(settings);

  body.innerHTML = `
    <section class="clay-card" data-dict-loading role="status" aria-live="polite" style="padding:30px 22px;text-align:center;">
      <div style="font-size:16px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Đang mở Từ điển Trung–Việt Yubao…</div>
      <div style="font-size:13px;color:var(--ac-muted);">Đang nạp 11.533 mục từ, 10.848 chữ Hán–Việt &amp; dữ liệu phát âm chuẩn.</div>
    </section>
  `;

  let disposed = false;
  let activeWriter: ManagedHanziWriter | null = null;
  const destroyWriter = () => {
    if (activeWriter) {
      try {
        activeWriter.dispose();
      } catch {
        // ignore
      }
      activeWriter = null;
    }
  };

  type LoadedRadicals = Awaited<ReturnType<typeof loadRadicals>>;
  const [payload, radicalsBundle] = await Promise.all([
    loadZhDictionary(),
    loadRadicals().catch(() => null as LoadedRadicals | null),
    preloadLangAudioManifest('zh').catch(() => null),
  ]);

  if (disposed) return () => {};

  if (!payload) {
    body.innerHTML = `
      <section class="clay-card" style="padding:28px 22px;text-align:center;max-width:540px;margin:24px auto;">
        <div style="font-size:16px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Không tải được dữ liệu Từ điển</div>
        <div style="font-size:13.5px;color:var(--ac-muted);margin-bottom:16px;">Kiểm tra lại kết nối mạng rồi bấm thử lại nhé.</div>
        <a href="#/path" class="btn btn-comm">Quay về Lộ trình học</a>
      </section>
    `;
    return () => {};
  }

  // Lọc nội dung an toàn cho nhóm tuổi trẻ em (DT2-004)
  const safeWords: ZhDictionaryEntry[] =
    activeBand === 'adult'
      ? payload.words
      : payload.words.filter((w: ZhDictionaryEntry) => !evaluateTextAgeGate(`${w.h} ${w.v} ${w.en ?? ''}`, activeBand));

  // Tiền xử lý chỉ mục tìm kiếm siêu nhanh (< 5ms cho 6.331 từ)
  const searchIndex = safeWords.map((w) => ({
    entry: w,
    hSimp: w.h,
    hTrad: w.t ?? '',
    pyCompact: normalizePinyinSearch(w.p),
    pySpaced: foldVietnameseForSearch(w.p),
    viNorm: foldVietnameseForSearch(w.v),
    hvNorm: foldVietnameseForSearch(w.hv),
    enNorm: (w.en ?? '').toLowerCase(),
    charLen: Array.from(w.h.replace(/[^\u4e00-\u9fff]/g, '')).length,
  }));

  const byHanzi = new Map<string, ZhDictionaryEntry>();
  for (const w of safeWords) {
    if (!byHanzi.has(w.h)) byHanzi.set(w.h, w);
  }

  const radicalCharMap = radicalsBundle?.characters ?? {};
  const radicalMetaMap = radicalsBundle?.radicals ?? {};

  let query = initialQuery.trim();
  let filter: DictFilterKey = 'all';
  let savedSet = loadSavedSet();
  let historyList = loadHistoryList();
  let selectedEntry: ZhDictionaryEntry | null =
    (query && (byHanzi.get(query) ?? byHanzi.get(toSimplifiedHanzi(query)))) || safeWords[0] || null;
  let activeStrokeChar: string | null = null;
  let isComposing = false;

  const filterMatches = (item: (typeof searchIndex)[number]): boolean => {
    const w = item.entry;
    switch (filter) {
      case 'yubao':
        return w.src === 'yubao';
      case 'len1':
        return item.charLen === 1;
      case 'len2':
        return item.charLen === 2;
      case 'len3':
        return item.charLen >= 3;
      case 'tier13': {
        const tag = w.hsk ?? w.lvl;
        return /[123]$|Chặng [12]/.test(tag);
      }
      case 'tier46': {
        const tag = w.hsk ?? w.lvl;
        return /[456]$|Chặng [34]/.test(tag);
      }
      case 'bct':
        return w.tr === 'bct';
      case 'saved':
        return savedSet.has(w.h);
      default:
        return true;
    }
  };

  const runSearch = (rawQ: string): ZhDictionaryEntry[] => {
    const q = rawQ.trim();
    if (!q) {
      const out: ZhDictionaryEntry[] = [];
      for (const item of searchIndex) {
        if (!filterMatches(item)) continue;
        out.push(item.entry);
        if (out.length >= 60) break;
      }
      return out;
    }

    const qSimp = toSimplifiedHanzi(q);
    const qNorm = foldVietnameseForSearch(q);
    const qPyCompact = normalizePinyinSearch(q);
    const hasHanzi = /[\u4e00-\u9fff]/.test(qSimp);

    const scored: Array<{ entry: ZhDictionaryEntry; score: number }> = [];
    for (const item of searchIndex) {
      if (!filterMatches(item)) continue;
      let score = 0;
      if (item.hSimp === qSimp || item.hTrad === q) {
        score = 1000;
      } else if (hasHanzi && (item.hSimp.startsWith(qSimp) || item.hTrad.startsWith(q))) {
        score = 800 - item.charLen * 5;
      } else if (hasHanzi && (item.hSimp.includes(qSimp) || item.hTrad.includes(q))) {
        score = 600 - item.charLen * 5;
      } else if (!hasHanzi) {
        if (qPyCompact && item.pyCompact === qPyCompact) {
          score = 920 - item.charLen * 4;
        } else if (item.viNorm === qNorm || item.hvNorm === qNorm) {
          score = 900;
        } else if (qPyCompact && item.pyCompact.startsWith(qPyCompact)) {
          score = 720 - item.charLen * 4;
        } else if (item.viNorm.startsWith(qNorm) || item.hvNorm.startsWith(qNorm)) {
          score = 700;
        } else if (
          matchesAccentInsensitive(item.entry.v, q) ||
          matchesAccentInsensitive(item.entry.hv, q) ||
          item.pySpaced.includes(qNorm) ||
          (qPyCompact.length >= 2 && item.pyCompact.includes(qPyCompact)) ||
          (qNorm.length >= 2 && item.enNorm.includes(qNorm))
        ) {
          score = 500;
        }
      }
      if (score > 0) {
        if (item.entry.src === 'yubao') score += 40;
        if (item.entry.a || resolvePackagedAudioPath('zh', item.entry.h)) score += 15;
        scored.push({ entry: item.entry, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || (a.entry.q ?? 99999) - (b.entry.q ?? 99999));
    return scored.slice(0, 60).map((s) => s.entry);
  };

  const renderCharBreakdownHtml = (hanziText: string): string => {
    const chars = Array.from(new Set(Array.from(toSimplifiedHanzi(hanziText).replace(/[^\u4e00-\u9fff]/g, ''))));
    if (chars.length === 0) return '';
    return `
      <div style="margin-top:16px;">
        <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">
          Phân tích từng chữ Hán &amp; Nét viết (${chars.length} chữ)
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:8px;">
          ${chars
            .map((ch) => {
              const hvRow = payload.chars[ch];
              const hvStr = hvRow?.[0] ? hvRow[0].toUpperCase() : '';
              const pyStr = pinyinForHanzi(ch) || hvRow?.[1] || '';
              const radInfo = radicalCharMap[ch];
              const radMeta = radInfo ? radicalMetaMap[radInfo.radical] : undefined;
              const charEntry = byHanzi.get(ch);
              const hasMp3 = Boolean(charEntry?.a || resolvePackagedAudioPath('zh', ch));
              const isStrokeOpen = activeStrokeChar === ch;
              return `
                <div style="padding:10px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid ${isStrokeOpen ? 'var(--ac-brand)' : 'var(--ac-border)'};display:flex;flex-direction:column;gap:4px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span class="hanzi" lang="zh-Hans" style="font-size:28px;font-weight:800;color:var(--ac-ink);line-height:1.1;">${escapeHtml(formatHanziForDisplay(ch))}</span>
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="btn btn-sm btn-soft" data-dict-char-play="${escapeHtml(ch)}" title="${hasMp3 ? 'Nghe giọng mẫu chuẩn' : 'Nghe phát âm'}" style="padding:4px 7px;min-height:28px;">${UI_STROKE_ICONS.soundOn}</button>
                      <button type="button" class="btn btn-sm ${isStrokeOpen ? 'btn-comm' : 'btn-soft'}" data-dict-char-stroke="${escapeHtml(ch)}" title="Xem thứ tự nét viết" style="padding:4px 7px;min-height:28px;font-size:11px;">Nét</button>
                    </div>
                  </div>
                  ${pyStr ? `<div class="pinyin" style="font-size:13px;">${colorizeTonePinyin(pyStr)}</div>` : ''}
                  ${hvStr ? `<div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">Hán–Việt: ${escapeHtml(hvStr)}</div>` : ''}
                  ${charEntry?.v ? `<div style="font-size:12px;color:var(--ac-ink-2);">${escapeHtml(charEntry.v)}</div>` : ''}
                  ${radInfo ? `<div style="font-size:11px;color:var(--ac-muted);">Bộ ${escapeHtml(safeRadicalGlyph(radInfo.radical))}${radMeta?.meaning ? ` (${escapeHtml(radMeta.meaning)})` : ''}${radInfo.decomposition ? ` · ${escapeHtml(radInfo.decomposition)}` : ''}</div>` : ''}
                </div>
              `;
            })
            .join('')}
        </div>
        ${
          activeStrokeChar
            ? `<div data-dict-stroke-box style="margin-top:12px;padding:14px;border-radius:16px;background:var(--ac-surface);border:1.5px solid var(--ac-brand);display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
                <div data-dict-stroke-target class="ac-mizige" style="width:136px;height:136px;"></div>
                <div style="flex:1;min-width:180px;">
                  <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Thứ tự nét chữ “${escapeHtml(activeStrokeChar)}”</div>
                  <div style="font-size:12.5px;color:var(--ac-muted);margin-bottom:10px;">Bấm “Chạy nét mẫu” để xem chuẩn bút thuận hoặc “Tập tô” để tự viết trực tiếp.</div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-listen" data-dict-stroke-animate>Chạy nét mẫu</button>
                    <button type="button" class="btn btn-sm btn-soft" data-dict-stroke-quiz>Tập tô thử</button>
                    <button type="button" class="btn btn-sm btn-soft" data-dict-stroke-close>Đóng</button>
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>
    `;
  };

  const renderDetailHtml = (w: ZhDictionaryEntry | null, freeTextQuery: string): string => {
    if (!w) {
      const cleanFree = toSimplifiedHanzi(freeTextQuery.trim());
      if (/[\u4e00-\u9fff]/.test(cleanFree)) {
        const freePy = pinyinForHanzi(cleanFree);
        return `
          <div class="clay-card" style="padding:20px;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div>
                <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">PHÂN TÍCH TỪ / CÂU NHẬP TỰ DO</div>
                <div class="hanzi" lang="zh-Hans" style="font-size:34px;font-weight:800;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(cleanFree))}</div>
                ${freePy ? `<div class="pinyin" style="font-size:17px;margin-top:4px;">${colorizeTonePinyin(freePy)}</div>` : ''}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-listen" data-dict-play-free="${escapeHtml(cleanFree)}">${UI_STROKE_ICONS.soundOn} Nghe chuẩn</button>
                <button type="button" class="btn btn-sm btn-soft" data-dict-tone-free="${escapeHtml(cleanFree)}" data-dict-tone-py="${escapeHtml(freePy)}">Bóc thanh điệu</button>
              </div>
            </div>
            ${renderCharBreakdownHtml(cleanFree)}
          </div>
        `;
      }
      return `
        <div class="clay-card" style="padding:28px 20px;text-align:center;color:var(--ac-muted);">
          <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Chọn một từ bên trái hoặc gõ bất kỳ chữ Hán / Pinyin / nghĩa Việt nào</div>
          <div style="font-size:13px;">Từ điển hỗ trợ tra ${payload.stats.totalWords.toLocaleString('vi-VN')} từ vựng chuẩn &amp; phân tích ${payload.stats.hanVietChars.toLocaleString('vi-VN')} chữ Hán–Việt kèm phát âm và nét viết.</div>
        </div>
      `;
    }

    const resolvedAudio = w.a || resolvePackagedAudioPath('zh', w.h) || '';
    const isSaved = savedSet.has(w.h);
    const compounds = safeWords
      .filter((other) => other.h !== w.h && other.h.includes(w.h) && other.h.length <= w.h.length + 3)
      .slice(0, 8);

    return `
      <div class="clay-card" data-dict-detail="${escapeHtml(w.h)}" style="padding:20px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="yw-room-pill" style="font-size:11px;padding:2px 8px;">${escapeHtml(w.lvl)}</span>
              ${w.hsk && w.hsk !== w.lvl ? `<span class="yw-room-pill" style="font-size:11px;padding:2px 8px;background:var(--ac-bg-soft);color:var(--ac-ink-2);">${escapeHtml(formatDictLevelLabel(w.hsk))}</span>` : ''}
              ${w.pos ? `<span style="font-size:12px;font-weight:700;color:var(--ac-muted);">${escapeHtml(w.pos)}</span>` : ''}
              ${resolvedAudio ? `<span style="font-size:11px;font-weight:800;color:#059669;background:rgba(16,185,129,0.12);padding:2px 8px;border-radius:999px;">Giọng nữ chuẩn</span>` : ''}
            </div>
            <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;">
              <span class="hanzi" lang="zh-Hans" style="font-size:42px;font-weight:800;color:var(--ac-ink);line-height:1.15;">${escapeHtml(formatHanziForDisplay(w.h))}</span>
              ${w.t && w.t !== w.h ? `<span class="hanzi" lang="zh-Hant" style="font-size:22px;font-weight:600;color:var(--ac-muted);" title="Phồn thể">(${escapeHtml(w.t)})</span>` : ''}
            </div>
            <div class="pinyin" style="font-size:19px;margin-top:4px;">${colorizeTonePinyin(w.p)}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-listen" data-dict-play-normal="${escapeHtml(w.h)}" data-dict-audio="${escapeHtml(resolvedAudio)}">${UI_STROKE_ICONS.soundOn} Nghe 1,0×</button>
            <button type="button" class="btn btn-sm btn-soft" data-dict-play-slow="${escapeHtml(w.h)}" data-dict-audio="${escapeHtml(resolvedAudio)}">Chậm 0,75×</button>
            <button type="button" class="btn btn-sm btn-soft" data-dict-open-tone="${escapeHtml(w.h)}" data-dict-tone-py="${escapeHtml(w.p)}" data-dict-tone-vi="${escapeHtml(w.v || w.en || '')}" data-dict-audio="${escapeHtml(resolvedAudio)}">Bóc thanh</button>
            <button type="button" class="btn btn-sm ${isSaved ? 'btn-comm' : 'btn-soft'}" data-dict-toggle-save="${escapeHtml(w.h)}">${isSaved ? '★ Đã lưu' : '☆ Lưu từ'}</button>
            <button type="button" class="btn btn-sm btn-soft" data-dict-add-srs="${escapeHtml(w.h)}" data-dict-srs-py="${escapeHtml(w.p)}" data-dict-srs-vi="${escapeHtml(w.v || w.hv || w.en || '')}" data-dict-srs-audio="${escapeHtml(resolvedAudio)}" style="border-color:var(--ac-brand);color:var(--ac-brand-text);">+ Ôn hôm nay</button>
          </div>
        </div>

        <div style="margin-top:14px;padding:14px 16px;border-radius:14px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
          ${w.v ? `<div style="font-size:17px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">${escapeHtml(w.v)}</div>` : ''}
          ${
            w.alt && w.alt.length > 0
              ? `<div style="display:flex;flex-direction:column;gap:4px;margin:6px 0 8px;padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
                  <div style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.04em;">Cách đọc khác (đa âm)</div>
                  ${w.alt
                    .slice(0, 4)
                    .map(
                      (a) => `<div style="font-size:13px;color:var(--ac-ink-2);"><span class="pinyin" style="font-weight:800;margin-right:6px;">${colorizeTonePinyin(a.p)}</span>${escapeHtml(a.v)}</div>`,
                    )
                    .join('')}
                </div>`
              : ''
          }
          ${w.en ? `<div style="font-size:13px;color:var(--ac-muted);font-weight:600;">Nghĩa tham khảo (EN): ${escapeHtml(w.en)}</div>` : ''}
          <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:13px;color:var(--ac-ink-2);">
            ${w.hv ? `<span><strong>Âm Hán–Việt:</strong> <span style="color:var(--ac-brand-text);font-weight:800;">${escapeHtml(w.hv)}</span></span>` : ''}
            ${w.r ? `<span><strong>Bộ thủ chính:</strong> ${escapeHtml(safeRadicalGlyph(w.r))}</span>` : ''}
            ${w.cl && w.cl.length > 0 ? `<span><strong>Lượng từ:</strong> ${escapeHtml(w.cl.join(' · '))}</span>` : ''}
          </div>
          ${
            w.ff && w.ffn
              ? `<div style="margin-top:10px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);font-size:12.5px;color:#92400E;font-weight:600;">
                  ⚠ Lưu ý Hán–Việt khác nghĩa Việt: ${escapeHtml(w.ffn)}
                </div>`
              : ''
          }
          ${w.mn ? `<div style="margin-top:8px;font-size:12.5px;color:var(--ac-muted);">💡 Mẹo nhớ: ${escapeHtml(w.mn)}</div>` : ''}
        </div>

        ${renderArticulationCoachHtml(w.h, w.p)}

        ${
          w.ex && w.ex.length > 0
            ? `<div style="margin-top:16px;">
                <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">Câu ví dụ thực tế</div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  ${w.ex
                    .map(
                      (ex) => `
                    <div style="padding:11px 13px;border-radius:13px;background:var(--ac-surface);border:1px solid var(--ac-border);display:flex;align-items:center;justify-content:space-between;gap:10px;">
                      <div style="min-width:0;flex:1;">
                        <div class="hanzi" lang="zh-Hans" style="font-size:18px;font-weight:700;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(ex.h))}</div>
                        ${ex.p ? `<div class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(ex.p)}</div>` : ''}
                        <div style="font-size:13px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(ex.v)}</div>
                      </div>
                      <button type="button" class="btn btn-sm btn-soft" data-dict-ex-play="${escapeHtml(ex.h)}" data-dict-audio="${escapeHtml(ex.a ?? resolvePackagedAudioPath('zh', ex.h) ?? '')}" style="flex-shrink:0;">${UI_STROKE_ICONS.soundOn}</button>
                    </div>
                  `,
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }

        ${renderCharBreakdownHtml(w.h)}

        ${
          compounds.length > 0
            ? `<div style="margin-top:16px;">
                <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">Từ ghép liên quan chứa “${escapeHtml(w.h)}”</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${compounds
                    .map(
                      (cw) => `<button type="button" class="btn btn-sm btn-soft" data-dict-jump="${escapeHtml(cw.h)}" style="font-size:13px;">
                        <span class="hanzi" style="font-weight:800;">${escapeHtml(formatHanziForDisplay(cw.h))}</span>
                        <span style="color:var(--ac-muted);margin-left:4px;">${escapeHtml(cw.v || cw.hv || cw.en || '')}</span>
                      </button>`,
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>
    `;
  };

  const mountStrokeWriterIfNeeded = () => {
    destroyWriter();
    if (!activeStrokeChar) return;
    const target = body.querySelector<HTMLElement>('[data-dict-stroke-target]');
    if (!target) return;
    activeWriter = createManagedHanziWriter({
      targetEl: target,
      char: activeStrokeChar,
      size: 136,
      padding: 8,
      showOutline: true,
      autoStartQuiz: false,
    });
  };

  const renderResultsAndDetail = () => {
    const results = runSearch(query);
    if (selectedEntry && query.trim() && !results.some((r) => r.h === selectedEntry?.h)) {
      selectedEntry = results[0] ?? null;
    } else if (!selectedEntry && results.length > 0) {
      selectedEntry = results[0];
    }

    const listEl = body.querySelector<HTMLElement>('[data-dict-list]');
    const detailEl = body.querySelector<HTMLElement>('[data-dict-detail-host]');
    const countEl = body.querySelector<HTMLElement>('[data-dict-count]');
    if (countEl) {
      countEl.textContent = query.trim()
        ? `Tìm thấy ${results.length}${results.length >= 60 ? '+' : ''} kết quả cho “${query.trim()}”`
        : `Hiển thị ${results.length} / ${safeWords.length.toLocaleString('vi-VN')} mục từ`;
    }

    if (listEl) {
      if (results.length === 0) {
        listEl.innerHTML = `
          <div class="clay-card" style="padding:18px;text-align:center;color:var(--ac-muted);font-size:13.5px;">
            Không tìm thấy mục từ khớp “${escapeHtml(query.trim())}”.
            ${/[\u4e00-\u9fff]/.test(query) ? ' Xem phần phân tích từng chữ Hán bên phải nhé!' : ' Thử gõ Pinyin không dấu (vd: nihao), nghĩa Việt hoặc chữ Hán.'}
          </div>
        `;
      } else {
        listEl.innerHTML = results
          .map((w) => {
            const isSel = selectedEntry?.h === w.h;
            const hasMp3 = Boolean(w.a || resolvePackagedAudioPath('zh', w.h));
            return `
              <button type="button" class="yw-match-card" data-dict-select="${escapeHtml(w.h)}" style="width:100%;padding:10px 12px;text-align:left;align-items:flex-start;margin-bottom:6px;border-color:${isSel ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${isSel ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
                  <div style="display:flex;align-items:baseline;gap:8px;min-width:0;">
                    <span class="hanzi" lang="zh-Hans" style="font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(w.h))}</span>
                    <span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(w.p)}</span>
                  </div>
                  <span style="font-size:10.5px;font-weight:800;color:${hasMp3 ? '#059669' : 'var(--ac-muted)'};flex-shrink:0;">${escapeHtml(formatDictLevelLabel(w.hsk ?? w.lvl))}</span>
                </div>
                <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;">
                  ${escapeHtml(w.v || (w.hv ? `[${w.hv}] ${w.en ?? ''}` : w.en ?? ''))}
                </div>
              </button>
            `;
          })
          .join('');

        listEl.querySelectorAll<HTMLButtonElement>('[data-dict-select]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const hz = btn.dataset.dictSelect ?? '';
            const hit = byHanzi.get(hz);
            if (!hit) return;
            selectedEntry = hit;
            activeStrokeChar = null;
            historyList = pushHistoryItem(hit.h);
            renderResultsAndDetail();
            renderHistoryBar();
            playDictAudio(hit.a, hit.h, 1);
          });
        });
      }
    }

    if (detailEl) {
      detailEl.innerHTML = renderDetailHtml(selectedEntry, query);
      mountStrokeWriterIfNeeded();

      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-play-normal]').forEach((b) => {
        b.addEventListener('click', () => playDictAudio(b.dataset.dictAudio, b.dataset.dictPlayNormal, 1));
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-play-slow]').forEach((b) => {
        b.addEventListener('click', () => playDictAudio(b.dataset.dictAudio, b.dataset.dictPlaySlow, 0.75));
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-ex-play]').forEach((b) => {
        b.addEventListener('click', () => playDictAudio(b.dataset.dictAudio, b.dataset.dictExPlay, 0.96));
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-char-play]').forEach((b) => {
        b.addEventListener('click', () => {
          const ch = b.dataset.dictCharPlay ?? '';
          const charAud = byHanzi.get(ch)?.a;
          playDictAudio(charAud, ch, 0.95);
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-char-stroke]').forEach((b) => {
        b.addEventListener('click', () => {
          const ch = b.dataset.dictCharStroke ?? '';
          activeStrokeChar = activeStrokeChar === ch ? null : ch;
          renderResultsAndDetail();
        });
      });
      detailEl.querySelector('[data-dict-stroke-animate]')?.addEventListener('click', () => {
        activeWriter?.animateAndResume();
      });
      detailEl.querySelector('[data-dict-stroke-quiz]')?.addEventListener('click', () => {
        activeWriter?.startQuiz();
      });
      detailEl.querySelector('[data-dict-stroke-close]')?.addEventListener('click', () => {
        activeStrokeChar = null;
        renderResultsAndDetail();
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-open-tone]').forEach((b) => {
        b.addEventListener('click', () => {
          openSentenceToneBreakdownModal({
            hanzi: b.dataset.dictOpenTone ?? '',
            pinyin: b.dataset.dictTonePy ?? '',
            vi: b.dataset.dictToneVi ?? '',
            audio: b.dataset.dictAudio || undefined,
          });
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-toggle-save]').forEach((b) => {
        b.addEventListener('click', () => {
          const hz = b.dataset.dictToggleSave ?? '';
          if (!hz) return;
          if (savedSet.has(hz)) savedSet.delete(hz);
          else savedSet.add(hz);
          persistSavedSet(savedSet);
          renderResultsAndDetail();
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-add-srs]').forEach((b) => {
        b.addEventListener('click', async () => {
          const hz = b.dataset.dictAddSrs ?? '';
          const py = b.dataset.dictSrsPy ?? '';
          const vi = b.dataset.dictSrsVi ?? '';
          const aud = b.dataset.dictSrsAudio || undefined;
          if (!hz || !vi) return;
          b.disabled = true;
          try {
            await addCardToSrs({
              itemId: `dict-zh-${hz}`,
              facet: 'vocab',
              hanzi: hz,
              pinyin: py,
              meaningVi: vi,
              audio: aud,
              tags: ['zh', 'dictionary'],
            });
            b.textContent = '✓ Đã đưa vào Ôn hôm nay';
            b.classList.remove('btn-soft');
            b.classList.add('btn-comm');
          } catch {
            b.disabled = false;
            b.textContent = 'Chưa thêm được';
          }
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-artic-step-speak]').forEach((b) => {
        b.addEventListener('click', () => {
          const txt = b.dataset.articStepSpeak ?? '';
          const rate = Number(b.dataset.articStepRate) || 0.75;
          if (!txt) return;
          stopLangSpeech();
          const entryAudio = selectedEntry?.h === txt ? (selectedEntry.a || resolvePackagedAudioPath('zh', txt)) : undefined;
          if (entryAudio && rate >= 0.7) {
            playDictAudio(entryAudio, txt, rate);
          } else {
            speakChineseTts(txt, rate);
          }
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-jump]').forEach((b) => {
        b.addEventListener('click', () => {
          const hz = b.dataset.dictJump ?? '';
          const hit = byHanzi.get(hz);
          if (!hit) return;
          selectedEntry = hit;
          activeStrokeChar = null;
          historyList = pushHistoryItem(hit.h);
          renderResultsAndDetail();
          renderHistoryBar();
          playDictAudio(hit.a, hit.h, 1);
        });
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-play-free]').forEach((b) => {
        b.addEventListener('click', () => playDictAudio(undefined, b.dataset.dictPlayFree, 0.95));
      });
      detailEl.querySelectorAll<HTMLButtonElement>('[data-dict-tone-free]').forEach((b) => {
        b.addEventListener('click', () => {
          openSentenceToneBreakdownModal({
            hanzi: b.dataset.dictToneFree ?? '',
            pinyin: b.dataset.dictTonePy ?? '',
          });
        });
      });
    }
  };

  const renderHistoryBar = () => {
    const histEl = body.querySelector<HTMLElement>('[data-dict-history]');
    if (!histEl) return;
    if (historyList.length === 0) {
      histEl.innerHTML = '';
      return;
    }
    histEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <span style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">Gần đây:</span>
        ${historyList
          .slice(0, 10)
          .map(
            (hz) => `<button type="button" class="btn btn-sm btn-soft" data-dict-hist="${escapeHtml(hz)}" style="padding:2px 8px;min-height:26px;font-size:12px;">${escapeHtml(formatHanziForDisplay(hz))}</button>`,
          )
          .join('')}
      </div>
    `;
    histEl.querySelectorAll<HTMLButtonElement>('[data-dict-hist]').forEach((b) => {
      b.addEventListener('click', () => {
        const hz = b.dataset.dictHist ?? '';
        const hit = byHanzi.get(hz);
        if (hit) {
          selectedEntry = hit;
          activeStrokeChar = null;
          renderResultsAndDetail();
          playDictAudio(hit.a, hit.h, 1);
        }
      });
    });
  };

  const FILTER_TABS: Array<{ key: DictFilterKey; label: string }> = [
    { key: 'all', label: `Tất cả (${safeWords.length.toLocaleString('vi-VN')})` },
    { key: 'yubao', label: 'Chuẩn giáo trình (Việt đầy đủ)' },
    { key: 'len1', label: 'Chữ đơn (1 chữ)' },
    { key: 'len2', label: 'Từ 2 chữ' },
    { key: 'len3', label: 'Cụm 3+ chữ' },
    { key: 'tier13', label: 'Sơ cấp (Bậc 1–3)' },
    { key: 'tier46', label: 'Trung–Cao (Bậc 4–6)' },
    { key: 'bct', label: 'Thương mại BCT' },
    { key: 'saved', label: '★ Sổ tay đã lưu' },
  ];

  const allowTheoryLabs = getAgeBandPolicy(activeBand).allowTheoryLabs;
  body.innerHTML = `
    <div data-dictionary-screen style="max-width:1120px;margin:0 auto;">
      ${renderZhDictHubNavHtml('dictionary', { allowTheoryLabs })}
      <section class="clay-card" style="padding:16px 18px;margin-bottom:14px;">
        <div class="ac-search-wrap" style="max-width:100%;">
          <span class="ac-search-icon" aria-hidden="true">${UI_STROKE_ICONS.search}</span>
          <input type="search" data-dict-input class="ac-search-input" value="${escapeHtml(query)}" placeholder="Tra chữ Hán (你好 / 學習), Pinyin (nihao / ni3), nghĩa Việt (xin chào) hoặc Hán–Việt (hảo)…" autofocus />
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;" data-dict-filters>
          ${FILTER_TABS.map(
            (t) => `<button type="button" class="btn btn-sm ${filter === t.key ? 'btn-comm' : 'btn-soft'}" data-dict-filter="${t.key}" style="padding:4px 10px;min-height:30px;font-size:12px;">${escapeHtml(t.label)}</button>`,
          ).join('')}
        </div>
        <div data-dict-history></div>
        <div data-dict-count style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-top:8px;"></div>
      </section>

      <div class="yc-dict-grid">
        <div data-dict-list class="yc-dict-list"></div>
        <div data-dict-detail-host></div>
      </div>
    </div>
  `;

  const inputEl = body.querySelector<HTMLInputElement>('[data-dict-input]');
  inputEl?.addEventListener('compositionstart', () => {
    isComposing = true;
  });
  inputEl?.addEventListener('compositionend', (ev) => {
    isComposing = false;
    query = (ev.target as HTMLInputElement).value;
    activeStrokeChar = null;
    renderResultsAndDetail();
  });
  inputEl?.addEventListener('input', (ev) => {
    if (isComposing || (ev as InputEvent).isComposing) return;
    query = (ev.target as HTMLInputElement).value;
    activeStrokeChar = null;
    renderResultsAndDetail();
  });

  body.querySelectorAll<HTMLButtonElement>('[data-dict-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter = (btn.dataset.dictFilter as DictFilterKey) ?? 'all';
      body.querySelectorAll<HTMLButtonElement>('[data-dict-filter]').forEach((b) => {
        b.classList.toggle('btn-comm', b.dataset.dictFilter === filter);
        b.classList.toggle('btn-soft', b.dataset.dictFilter !== filter);
      });
      activeStrokeChar = null;
      renderResultsAndDetail();
    });
  });

  renderHistoryBar();
  renderResultsAndDetail();

  return () => {
    disposed = true;
    destroyWriter();
    closeSentenceToneBreakdownModal();
    audioService.stop();
    stopLangSpeech();
  };
}
