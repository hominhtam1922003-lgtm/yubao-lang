/**
 * Dịch vụ Tra Từ & Tách Đoạn Dùng Chung 3 Ngôn Ngữ (`dictionaryLookupService.ts`):
 * - Tái sử dụng trực tiếp kho `zh-dictionary.ybc` (6.331 từ + 10.848 chữ Hán–Việt) và `radicals.json`,
 *   cùng từ vựng giáo trình EN/JA (`loadLangCourse`), bảng Kanji đơn JA & IPA EN.
 * - Tách từ lai (`Intl.Segmenter` + Longest-Match FMM + bảo vệ tên riêng giáo trình) để tra cả đoạn bôi đen
 *   mà không băm nát tên riêng thành từng chữ vô nghĩa.
 * - Tự động nhận diện ngôn ngữ đoạn văn (Trung / Nhật / Anh) và luôn hiển thị nhãn cấp độ sạch bản quyền (`Chặng X` / `Bậc 1–6`).
 */
import { CONTENT_VAULT_VER } from '../config/releaseVersion';
import { JA_SINGLE_KANJI_READINGS } from '../data/lang/jaSingleKanjiReadings';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { AgeBand } from './ageBandPolicy';
import { evaluateTextAgeGate } from './ageContentGate';
import { loadRadicals } from './contentLoader';
import { unsealContentBytesToJson } from './contentVault';
import type { ActiveLanguage } from './db';
import { loadLangCourse } from './langCourseEngine';
import { resolvePackagedAudioPath } from './langSpeech';
import { toSimplifiedHanzi } from '../utils/hanziScript';
import { pinyinForHanzi } from '../utils/pinyinLookup';

export interface ZhDictPayloadLite {
  version: number;
  words: Array<{
    h: string;
    t?: string;
    p: string;
    v: string;
    hv: string;
    alt?: Array<{ p: string; v: string }>;
    pos?: string;
    lvl: string;
    hsk?: string;
    a?: string;
    r?: string;
    mn?: string;
    ex?: Array<{ h: string; p: string; v: string; a?: string }>;
    src?: 'yubao' | 'hsk';
  }>;
  chars: Record<string, [string, string]>;
}

export interface LookupCharBreakdown {
  char: string;
  phonetic: string;
  hanViet: string;
  meaningVi: string;
  radical?: string;
}

export interface QuickLookupEntry {
  term: string;
  traditional?: string;
  lang: ActiveLanguage;
  phonetic: string;
  hanViet?: string;
  meaningVi: string;
  altReadings?: Array<{ phonetic: string; meaningVi: string }>;
  levelLabel: string;
  pos?: string;
  audio?: string;
  example?: { target: string; phonetic?: string; vi: string; audio?: string };
  charBreakdown: LookupCharBreakdown[];
  inDictionary: boolean;
  ageBlocked?: boolean;
}

export interface PassageLookupResult {
  rawText: string;
  lang: ActiveLanguage;
  tokens: string[];
  activeToken: string;
  entry: QuickLookupEntry;
}

const ZH_PROTECTED_PROPER_NOUNS: Record<string, { pinyin: string; vi: string }> = {
  玉宝: { pinyin: 'Yù bǎo', vi: 'Ngọc Bảo (tên nhân vật)' },
  小玲: { pinyin: 'Xiǎo líng', vi: 'Tiểu Linh (tên nhân vật)' },
  小明: { pinyin: 'Xiǎo míng', vi: 'Tiểu Minh (tên nhân vật)' },
  小美: { pinyin: 'Xiǎo měi', vi: 'Tiểu Mỹ (tên nhân vật)' },
  小安: { pinyin: 'Xiǎo ān', vi: 'Tiểu An (tên nhân vật)' },
  小王: { pinyin: 'Xiǎo wáng', vi: 'Tiểu Vương (tên nhân vật)' },
  王老师: { pinyin: 'Wáng lǎo shī', vi: 'Thầy / Cô Vương' },
  越南: { pinyin: 'Yuè nán', vi: 'Việt Nam' },
  河内: { pinyin: 'Hé nèi', vi: 'Hà Nội' },
  胡志明市: { pinyin: 'Hú zhì míng shì', vi: 'Thành phố Hồ Chí Minh' },
  北京: { pinyin: 'Běi jīng', vi: 'Bắc Kinh' },
  上海: { pinyin: 'Shàng hǎi', vi: 'Thượng Hải' },
  中国: { pinyin: 'Zhōng guó', vi: 'Trung Quốc' },
};

let zhPayloadCache: ZhDictPayloadLite | null = null;
let zhByHanziCache: Map<string, ZhDictPayloadLite['words'][number]> | null = null;
let zhInflight: Promise<ZhDictPayloadLite | null> | null = null;
let radicalsCache: Awaited<ReturnType<typeof loadRadicals>> | null = null;

const langWordMapCache = new Map<'en' | 'ja', Map<string, LangVocabItem & { stage: number }>>();

/** Chuẩn hóa nhãn cấp độ (không dùng trực tiếp nhãn HSK để sạch bản quyền, nhất quán với DictionaryScreen). */
export function formatCleanLevelLabel(rawLvl?: string, rawHsk?: string): string {
  const s = (rawHsk || rawLvl || '').trim();
  if (!s) return 'Phổ thông';
  const mNew = s.match(/3\.0-(\d)/);
  if (mNew) return `Bậc ${mNew[1]}`;
  const mNum = s.match(/^[^0-9]*([1-6])$/);
  if (mNum && !/^Chặng|^BCT|^Nâng cao/i.test(s)) return `Bậc ${mNum[1]}`;
  return rawLvl?.trim() || s;
}

/** Tự nhận diện ngôn ngữ đoạn chữ được bôi đen. */
export function detectLookupLanguage(text: string, hint?: ActiveLanguage): ActiveLanguage {
  const clean = text.trim();
  if (!clean) return hint ?? 'zh';
  // Có Hiragana hoặc Katakana -> chắc chắn Tiếng Nhật
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(clean)) return 'ja';
  // Có Hán tự -> nếu đang ở màn JA và không có chữ giản thể đặc trưng thì giữ JA, còn lại ZH
  if (/[\u4e00-\u9fff]/.test(clean)) {
    return hint === 'ja' ? 'ja' : 'zh';
  }
  if (/[a-zA-Z]/.test(clean)) return 'en';
  return hint ?? 'zh';
}

export async function loadSharedZhDictionary(): Promise<ZhDictPayloadLite | null> {
  if (zhPayloadCache) return zhPayloadCache;
  if (zhInflight) return zhInflight;
  const base =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const vQuery = encodeURIComponent(CONTENT_VAULT_VER);
  const ybcUrl = `${cleanBase}data/zh-dictionary.ybc?v=${vQuery}`;
  const jsonUrl = `${cleanBase}data/zh-dictionary.json?v=${vQuery}`;

  zhInflight = (async () => {
    try {
      const ybcRes = await fetch(ybcUrl);
      if (ybcRes.ok) {
        const bytes = new Uint8Array(await ybcRes.arrayBuffer());
        const txt = unsealContentBytesToJson('data/zh-dictionary.json', bytes);
        if (txt) {
          const parsed = JSON.parse(txt) as ZhDictPayloadLite;
          if (parsed && Array.isArray(parsed.words)) {
            hydrateZhCache(parsed);
            return parsed;
          }
        }
      }
    } catch {
      // Fallback sang JSON trong dev/test
    }
    try {
      const res = await fetch(jsonUrl);
      if (!res.ok) return null;
      const parsed = (await res.json()) as ZhDictPayloadLite;
      if (parsed && Array.isArray(parsed.words)) {
        hydrateZhCache(parsed);
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  })().finally(() => {
    zhInflight = null;
  });
  return zhInflight;
}

function hydrateZhCache(payload: ZhDictPayloadLite): void {
  zhPayloadCache = payload;
  const map = new Map<string, ZhDictPayloadLite['words'][number]>();
  for (const w of payload.words) {
    if (!map.has(w.h)) map.set(w.h, w);
    if (w.t && !map.has(w.t)) map.set(w.t, w);
  }
  zhByHanziCache = map;
}

/** Dùng trong unit test để nạp sẵn từ điển mà không cần fetch mạng. */
export function setSharedZhDictionaryForTest(payload: ZhDictPayloadLite | null): void {
  if (!payload) {
    zhPayloadCache = null;
    zhByHanziCache = null;
    return;
  }
  hydrateZhCache(payload);
}

async function ensureLangWordMap(lang: 'en' | 'ja'): Promise<Map<string, LangVocabItem & { stage: number }>> {
  const cached = langWordMapCache.get(lang);
  if (cached) return cached;
  const map = new Map<string, LangVocabItem & { stage: number }>();
  try {
    const course = await loadLangCourse(lang);
    for (const u of course.units) {
      for (const w of u.words) {
        const key = w.text.trim().toLowerCase();
        if (key && !map.has(key)) {
          map.set(key, { ...w, stage: u.stage });
        }
      }
    }
  } catch {
    // ignore
  }
  langWordMapCache.set(lang, map);
  return map;
}

/**
 * Tách một đoạn văn thành danh sách các từ có nghĩa (chip chọn từ) cho ZH / JA / EN.
 * - ZH: Kết hợp bảo vệ tên riêng + `Intl.Segmenter('zh')` + Longest-Match (FMM) trên 6.331 từ từ điển.
 * - JA: `Intl.Segmenter('ja')` + Longest-Match từ giáo trình.
 * - EN: Tách từ Latin sạch dấu câu, giữ cụm từ điển nếu khớp.
 */
export function segmentLookupPassage(
  rawText: string,
  lang: ActiveLanguage,
  knownLexicon?: ReadonlySet<string>,
): string[] {
  const clean = rawText.trim().slice(0, 120);
  if (!clean) return [];

  if (lang === 'en') {
    const words = clean
      .replace(/[“”"'()[\]{},.!?;:]/g, ' ')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter((s) => /[a-zA-Z]/.test(s));
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const w of words) {
      const k = w.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        unique.push(w);
      }
    }
    return unique.slice(0, 24);
  }

  const dictKeys = knownLexicon ?? new Set<string>(zhByHanziCache ? zhByHanziCache.keys() : []);
  const properKeys = Object.keys(ZH_PROTECTED_PROPER_NOUNS);

  // Thử tách bằng Longest-Match FMM ưu tiên tên riêng + từ điển (tránh lỗi tách rời tên riêng / từ ghép chuẩn)
  const chars = Array.from(lang === 'zh' ? toSimplifiedHanzi(clean) : clean);
  const fmmTokens: string[] = [];
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    const isTargetChar =
      lang === 'zh' ? /[\u4e00-\u9fff]/.test(ch) : /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff]/.test(ch);
    if (!isTargetChar) {
      i += 1;
      continue;
    }

    let matched = '';
    const maxLen = Math.min(4, chars.length - i);
    for (let len = maxLen; len >= 2; len--) {
      const slice = chars.slice(i, i + len).join('');
      if (properKeys.includes(slice) || dictKeys.has(slice)) {
        matched = slice;
        break;
      }
    }
    if (matched) {
      fmmTokens.push(matched);
      i += Array.from(matched).length;
      continue;
    }

    // Nếu FMM không khớp cụm >= 2 chữ, nhờ Intl.Segmenter bản địa của trình duyệt/WebView cắt từ tự nhiên hơn
    let segMatched = '';
    try {
      const IntlAny = Intl as unknown as {
        Segmenter?: new (
          locale: string,
          opts: { granularity: 'word' },
        ) => { segment: (s: string) => Iterable<{ segment: string; isWordLike?: boolean }> };
      };
      if (typeof IntlAny.Segmenter === 'function') {
        const tail = chars.slice(i, i + 8).join('');
        const seg = new IntlAny.Segmenter(lang === 'ja' ? 'ja' : 'zh-Hans', { granularity: 'word' });
        for (const part of seg.segment(tail)) {
          if (part.isWordLike && part.segment.length >= 2) {
            segMatched = part.segment;
          }
          break;
        }
      }
    } catch {
      // ignore
    }

    if (segMatched) {
      fmmTokens.push(segMatched);
      i += Array.from(segMatched).length;
    } else {
      fmmTokens.push(ch);
      i += 1;
    }
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of fmmTokens) {
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  }
  return out.slice(0, 24);
}

function applyAgeGateToLookupEntry(entry: QuickLookupEntry, ageBand?: AgeBand): QuickLookupEntry {
  if (!ageBand || ageBand === 'adult') return entry;
  const probe = [
    entry.term,
    entry.meaningVi,
    entry.example?.target ?? '',
    entry.example?.vi ?? '',
    ...(entry.altReadings ?? []).map((a) => a.meaningVi),
  ].join(' ');
  if (!evaluateTextAgeGate(probe, ageBand)) return entry;
  return {
    term: entry.term,
    lang: entry.lang,
    phonetic: '',
    meaningVi: 'Từ này thuộc nội dung nhóm tuổi lớn hơn (đã ẩn an toàn cho hồ sơ hiện tại).',
    levelLabel: 'Đã lọc theo tuổi',
    charBreakdown: [],
    inDictionary: false,
    ageBlocked: true,
  };
}

export async function lookupSingleTerm(
  term: string,
  langHint?: ActiveLanguage,
  ageBand?: AgeBand,
): Promise<QuickLookupEntry> {
  const entry = await lookupSingleTermRaw(term, langHint);
  return applyAgeGateToLookupEntry(entry, ageBand);
}

async function lookupSingleTermRaw(term: string, langHint?: ActiveLanguage): Promise<QuickLookupEntry> {
  const clean = term.trim();
  const lang = detectLookupLanguage(clean, langHint);

  if (lang === 'zh') {
    const [payload, radicals] = await Promise.all([
      loadSharedZhDictionary(),
      radicalsCache ? Promise.resolve(radicalsCache) : loadRadicals().catch(() => null),
    ]);
    if (radicals && !radicalsCache) radicalsCache = radicals;

    const simp = toSimplifiedHanzi(clean);
    const dictHit = zhByHanziCache?.get(simp) ?? zhByHanziCache?.get(clean);
    const properHit = ZH_PROTECTED_PROPER_NOUNS[simp];

    const hanChars = Array.from(new Set(Array.from(simp.replace(/[^\u4e00-\u9fff]/g, ''))));
    const charBreakdown: LookupCharBreakdown[] = hanChars.map((ch) => {
      const hvRow = payload?.chars?.[ch];
      const singleHit = zhByHanziCache?.get(ch);
      const radInfo = radicalsCache?.characters?.[ch];
      const radMeta = radInfo ? radicalsCache?.radicals?.[radInfo.radical] : undefined;
      return {
        char: ch,
        phonetic: singleHit?.p || pinyinForHanzi(ch) || hvRow?.[1] || '',
        hanViet: singleHit?.hv || (hvRow?.[0] ? hvRow[0].toUpperCase() : ''),
        meaningVi: singleHit?.v || '',
        radical: radInfo ? `${radInfo.radical}${radMeta?.meaning ? ` (${radMeta.meaning})` : ''}` : undefined,
      };
    });

    if (dictHit) {
      const firstEx = dictHit.ex?.[0];
      return {
        term: dictHit.h,
        traditional: dictHit.t,
        lang: 'zh',
        phonetic: dictHit.p,
        hanViet: dictHit.hv,
        meaningVi: dictHit.v,
        altReadings: dictHit.alt?.map((a) => ({ phonetic: a.p, meaningVi: a.v })),
        levelLabel: formatCleanLevelLabel(dictHit.lvl, dictHit.hsk),
        pos: dictHit.pos,
        audio: dictHit.a || resolvePackagedAudioPath('zh', dictHit.h),
        example: firstEx ? { target: firstEx.h, phonetic: firstEx.p, vi: firstEx.v, audio: firstEx.a } : undefined,
        charBreakdown,
        inDictionary: true,
      };
    }

    if (properHit) {
      const hvJoined = charBreakdown
        .map((c) => c.hanViet)
        .filter(Boolean)
        .join(' ');
      return {
        term: simp,
        lang: 'zh',
        phonetic: properHit.pinyin,
        hanViet: hvJoined || undefined,
        meaningVi: properHit.vi,
        levelLabel: 'Tên riêng',
        audio: resolvePackagedAudioPath('zh', simp),
        charBreakdown,
        inDictionary: true,
      };
    }

    const fallbackPy = pinyinForHanzi(simp);
    const hvJoined = charBreakdown
      .map((c) => c.hanViet)
      .filter(Boolean)
      .join(' ');
    const guessVi =
      charBreakdown
        .map((c) => (c.meaningVi ? `${c.char}: ${c.meaningVi}` : ''))
        .filter(Boolean)
        .join(' · ') || 'Chưa có trong từ điển cốt lõi — xem phân tích từng chữ bên dưới.';
    return {
      term: simp,
      lang: 'zh',
      phonetic: fallbackPy ?? '',
      hanViet: hvJoined || undefined,
      meaningVi: guessVi,
      levelLabel: 'Mở rộng',
      audio: resolvePackagedAudioPath('zh', simp),
      charBreakdown,
      inDictionary: false,
    };
  }

  if (lang === 'ja') {
    const map = await ensureLangWordMap('ja');
    const hit = map.get(clean.toLowerCase());
    const kanjiChars = Array.from(new Set(Array.from(clean.replace(/[^\u4e00-\u9fff]/g, ''))));
    const charBreakdown: LookupCharBreakdown[] = kanjiChars.map((ch) => {
      const readings = JA_SINGLE_KANJI_READINGS[ch];
      const readingText = Array.isArray(readings) ? readings.join(' · ') : '';
      return {
        char: ch,
        phonetic: readingText,
        hanViet: '',
        meaningVi: '',
      };
    });
    if (hit) {
      return {
        term: hit.text,
        lang: 'ja',
        phonetic: hit.reading ? `${hit.reading} (${hit.phonetic})` : hit.phonetic,
        hanViet: hit.hanViet,
        meaningVi: hit.meaningVi,
        levelLabel: `Chặng ${hit.stage}`,
        pos: hit.pos,
        audio: hit.audio || resolvePackagedAudioPath('ja', hit.text),
        example: hit.example
          ? { target: hit.example.target, phonetic: hit.example.phonetic, vi: hit.example.vi }
          : undefined,
        charBreakdown,
        inDictionary: true,
      };
    }
    return {
      term: clean,
      lang: 'ja',
      phonetic: kanjiChars
        .map((ch) => {
          const r = JA_SINGLE_KANJI_READINGS[ch];
          return Array.isArray(r) && r.length > 0 ? r[0] : ch;
        })
        .join(' '),
      meaningVi: 'Từ ngoài giáo trình Tiếng Nhật cơ bản — bấm Nghe để luyện phát âm chuẩn.',
      levelLabel: 'Mở rộng',
      audio: resolvePackagedAudioPath('ja', clean),
      charBreakdown,
      inDictionary: false,
    };
  }

  // English
  const enMap = await ensureLangWordMap('en');
  const normKey = clean.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
  const enHit =
    enMap.get(normKey) ||
    enMap.get(normKey.replace(/s$/, '')) ||
    enMap.get(normKey.replace(/ed$/, '')) ||
    enMap.get(normKey.replace(/ing$/, ''));
  if (enHit) {
    return {
      term: enHit.text,
      lang: 'en',
      phonetic: enHit.phonetic,
      meaningVi: enHit.meaningVi,
      levelLabel: `Chặng ${enHit.stage}`,
      pos: enHit.pos,
      audio: enHit.audio || resolvePackagedAudioPath('en', enHit.text),
      example: enHit.example
        ? {
            target: enHit.example.target,
            phonetic: enHit.example.phonetic,
            vi: enHit.example.vi,
          }
        : undefined,
      charBreakdown: [],
      inDictionary: true,
    };
  }
  return {
    term: clean,
    lang: 'en',
    phonetic: '',
    meaningVi: 'Từ ngoài giáo trình Tiếng Anh cốt lõi — bấm Nghe để nghe phát âm chuẩn.',
    levelLabel: 'Mở rộng',
    audio: resolvePackagedAudioPath('en', clean),
    charBreakdown: [],
    inDictionary: false,
  };
}

export async function lookupHighlightedPassage(
  rawText: string,
  langHint?: ActiveLanguage,
  preferredToken?: string,
  ageBand?: AgeBand,
): Promise<PassageLookupResult | null> {
  const clean = rawText.trim();
  if (!clean) return null;
  const lang = detectLookupLanguage(clean, langHint);
  if (lang === 'zh') {
    await loadSharedZhDictionary();
  }
  const tokens = segmentLookupPassage(clean, lang);
  const firstToken = (preferredToken && tokens.includes(preferredToken) ? preferredToken : tokens[0]) || clean;
  const entry = await lookupSingleTerm(firstToken, lang, ageBand);
  return {
    rawText: clean,
    lang,
    tokens: tokens.length > 0 ? tokens : [firstToken],
    activeToken: firstToken,
    entry,
  };
}
