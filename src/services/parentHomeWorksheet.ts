/**
 * Hoạt Động Ôn Ở Nhà & Phiếu Bài Tập In Được Cho Phụ Huynh (`parentHomeWorksheet.ts` — DT2-010 / KP-10):
 * - Đọc 100% từ dữ kiện học thật của hồ sơ con:
 *   + Ngân hàng lỗi sai (`mistakeBank.ts` cho ZH + `langProgressStore.ts` cho EN/JA),
 *   + Thẻ FSRS đang đến hạn (`due <= now`) hoặc gắn tag `'mistake'` / có `lapses > 0` (`srsEngine.ts`),
 *   + Hỗ trợ đọc trực tiếp snapshot cô lập của từng hồ sơ con trong `parentProfileStore.ts` (DT2-006)
 *     hoặc dữ kiện live hiện tại — TUYỆT ĐỐI không bịa thêm từ chưa học!
 * - Xuất phiếu bài tập in được sạch đẹp (`@media print`):
 *   + Trang 1: Hoạt động ôn không màn hình ở nhà + bài tập cho con (chỉ từ/câu đã học, để trống chỗ điền).
 *   + Trang 2 (ngắt trang riêng `page-break-before: always`): Trang Đáp Án dành riêng cho phụ huynh.
 * - Khi hồ sơ chưa có từ yếu hay thẻ FSRS đến hạn: trả trạng thái trống sạch `"Chưa có từ cần ôn"`, 0 lỗi.
 */
import { State } from 'ts-fsrs';
import { resolveEffectiveAgeBand, type AgeBand } from './ageBandPolicy';
import { evaluateTextAgeGate } from './ageContentGate';
import type { ActiveLanguage, SrsCardRecord } from './db';
import { loadLangProgress, type LangMistakeEntry } from './langProgressStore';
import { listMistakes, type MistakeItem } from './mistakeBank';
import { loadFamilyRoster, loadProfileSnapshot } from './parentProfileStore';
import { ensureSettings, getAllCards, isPlaceholderMeaningVi } from './srsEngine';
import { getTrustedIsoDate, getTrustedNowIso, getTrustedNowMs } from './trustedClock';
import { escapeHtml } from '../utils/html';
import { kanaToRomaji, resolveLangTokenPhonetic } from '../utils/langPhoneticLookup';
import { pinyinForHanzi } from '../utils/pinyinLookup';

export type WorksheetItemSource = 'mistake-bank' | 'fsrs-due' | 'both';

export interface WorksheetItem {
  id: string;
  lang: ActiveLanguage;
  term: string;
  readingOrPhonetic: string;
  meaningVi: string;
  exampleTarget?: string;
  exampleVi?: string;
  source: WorksheetItemSource;
  misses: number;
  /** Câu hỏi gợi nhớ cho con (Trang 1 — không lộ đáp án từ đích). */
  promptForChildVi: string;
  /** Đáp án đầy đủ dành riêng cho phụ huynh (Trang 2). */
  answerForParentVi: string;
}

export interface ParentHomeActivity {
  titleVi: string;
  stepsVi: string;
  targetTerms: string[];
}

export interface ParentHomeWorksheet {
  profileId: string;
  profileName: string;
  ageBand: AgeBand;
  requestedLangFilter?: ActiveLanguage | 'all';
  generatedAtIso: string;
  dateLabelVi: string;
  isEmpty: boolean;
  emptyMessageVi?: string;
  items: WorksheetItem[];
  homeActivities: ParentHomeActivity[];
  sourceSummary: {
    fromMistakeBank: number;
    fromFsrsDue: number;
    overlapBoth: number;
  };
}

export interface BuildWorksheetOptions {
  /** Nếu truyền `profileId`, lấy đúng dữ kiện từ snapshot của hồ sơ con đó (hoặc live nếu đang active). */
  profileId?: string;
  /** Lọc theo ngôn ngữ cụ thể hoặc `'all'` (mặc định gộp cả ZH/EN/JA con đang học). */
  lang?: ActiveLanguage | 'all';
  /** Số từ tối đa trên 1 phiếu in (mặc định 12, gọn vừa 1 trang A4). */
  maxItems?: number;
  nowMs?: number;
}

function inferCardLang(rec: SrsCardRecord): ActiveLanguage {
  const tags = rec.tags ?? [];
  if (rec.itemId.startsWith('en-') || tags.some((t) => t === 'lang:en' || t.startsWith('en-'))) {
    return 'en';
  }
  if (rec.itemId.startsWith('ja-') || tags.some((t) => t === 'lang:ja' || t.startsWith('ja-'))) {
    return 'ja';
  }
  return 'zh';
}

function langLabelVi(lang: ActiveLanguage): string {
  if (lang === 'en') return 'Tiếng Anh';
  if (lang === 'ja') return 'Tiếng Nhật';
  return 'Tiếng Trung';
}

const STANDALONE_GRAMMAR_PARTICLES = new Set([
  'を', 'は', 'が', 'に', 'で', 'へ', 'の', 'も', 'か', 'と', 'や', 'ね', 'よ',
  '的', '了', '吗', '呢', '吧', '着', '过', '地', '得',
]);

function normalizeWorksheetTermKey(lang: ActiveLanguage, term: string): string {
  const clean = term.trim();
  if (lang === 'en') {
    return clean.toLowerCase().replace(/[.,!?;:'"()[\]\s]+/g, ' ').trim();
  }
  return clean.replace(/[。、！？，；：“”‘’.,!?;:\s]+/g, '').toLowerCase();
}

function isStandaloneParticleEntry(term: string, meaningVi: string): boolean {
  const cleanTerm = term.trim();
  if (STANDALONE_GRAMMAR_PARTICLES.has(cleanTerm)) return true;
  if (cleanTerm.length <= 2 && /^trợ từ\b/i.test(meaningVi.trim())) return true;
  return false;
}

function isMeaningRepeatingTerm(lang: ActiveLanguage, term: string, meaningVi: string): boolean {
  const a = normalizeWorksheetTermKey(lang, term);
  const b = normalizeWorksheetTermKey(lang, meaningVi);
  if (!a || !b) return true;
  return a === b;
}

const JA_WORKSHEET_KANJI_READINGS: Readonly<Record<string, string>> = {
  '先生': 'せんせい · sensei',
  '学生': 'がくせい · gakusei',
  '日本': 'にほん · nihon',
  '日本語': 'にほんご · nihongo',
  '友達': 'ともだち · tomodachi',
  '家族': 'かぞく · kazoku',
  '名前': 'なまえ · namae',
  '元気': 'げんき · genki',
  '水': 'みず · mizu',
  '本': 'ほん · hon',
  '今日': 'きょう · kyou',
  '明日': 'あした · ashita',
  '昨日': 'きのう · kinou',
  '毎日': 'まいにち · mainichi',
  '時間': 'じかん · jikan',
  '天気': 'てんき · tenki',
  '学校': 'がっこう · gakkou',
  '電車': 'でんしゃ · densha',
  '駅': 'えき · eki',
  '病院': 'びょういん · byouin',
  '図書館': 'としょかん · toshokan',
  '公園': 'こうえん · kouen',
  '野菜': 'やさい · yasai',
  '果物': 'くだもの · kudamono',
  '牛乳': 'ぎゅうにゅう · gyuunyuu',
  '卵': 'たまご · tamago',
  '魚': 'さかな · sakana',
  '肉': 'にく · niku',
  '料理': 'りょうり · ryouri',
  '写真': 'しゃしん · shashin',
  '音楽': 'おんがく · ongaku',
  '映画': 'えいが · eiga',
  '運動': 'うんどう · undou',
  '勉強': 'べんきょう · benkyou',
  '練習': 'れんしゅう · renshuu',
  '電話': 'でんわ · denwa',
  '手紙': 'てがみ · tegami',
  '部屋': 'へや · heya',
  '時計': 'とけい · tokei',
  '机': 'つくえ · tsukue',
  '鉛筆': 'えんぴつ · enpitsu',
  '誕生日': 'たんじょうび · tanjoubi',
  '一': 'いち · ichi',
  '二': 'に · ni',
  '三': 'さん · san',
  '四': 'よん · yon',
  '五': 'ご · go',
  '六': 'ろく · roku',
  '七': 'なな · nana',
  '八': 'はち · hachi',
  '九': 'きゅう · kyuu',
  '十': 'じゅう · juu',
  '私': 'わたし · watashi',
  '私達': 'わたしたち · watashitachi',
};

function isValidWorksheetExamplePair(
  lang: ActiveLanguage,
  exampleTarget?: string,
  exampleVi?: string,
): boolean {
  const tgt = (exampleTarget ?? '').trim();
  const vi = (exampleVi ?? '').trim();
  if (!tgt || !vi) return false;
  // Chặn bản dịch tiếng Anh lọt vào cột nghĩa Việt (vd "nice weather today" bị ghép vào câu Nhật こんばんは!)
  const hasViDiacritic = /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(vi);
  const looksPureEnglish =
    !hasViDiacritic &&
    /^[a-z0-9\s.,!?'"’\-:;()]+$/i.test(vi) &&
    /\b(the|is|are|am|you|we|they|today|weather|nice|good|morning|evening|hello|please|thank|this|that|have|has|was|were)\b/i.test(vi);
  if (looksPureEnglish) return false;
  if (lang === 'zh' && !/[\u4E00-\u9FFF]/.test(tgt)) return false;
  if (lang === 'ja' && !/[\u3040-\u30FF\u4E00-\u9FFF]/.test(tgt)) return false;
  if (lang === 'en' && !/[a-zA-Z]/.test(tgt)) return false;
  return true;
}

function resolveWorksheetPhonetic(lang: ActiveLanguage, term: string, rawReading: string): string {
  const clean = rawReading.trim();
  if (clean && clean !== '—' && clean !== '-') return clean;
  if (lang === 'zh') {
    const py = pinyinForHanzi(term);
    if (py) return py;
  } else if (lang === 'ja') {
    if (JA_WORKSHEET_KANJI_READINGS[term]) return JA_WORKSHEET_KANJI_READINGS[term];
    if (/^[\u3040-\u30FFー・\s]+$/.test(term)) {
      const rom = kanaToRomaji(term);
      if (rom) return rom;
    }
    const rom = resolveLangTokenPhonetic('ja', term, new Map());
    if (rom) return rom;
  } else if (lang === 'en') {
    const ipa = resolveLangTokenPhonetic('en', term, new Map());
    if (ipa) return ipa;
  }
  return '';
}

function formatDateVi(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function buildHomeActivitiesFromItems(items: WorksheetItem[], profileName: string, ageBand: AgeBand): ParentHomeActivity[] {
  if (items.length === 0) return [];
  const langOrder: ActiveLanguage[] = ['zh', 'en', 'ja'];
  const presentLangs = langOrder.filter((l) => items.some((it) => it.lang === l));

  // #6: Nếu phiếu có nhiều ngôn ngữ, tạo hoạt động phủ đều từng ngôn ngữ thay vì chỉ lấy 3 từ đầu (tránh chỉ có tiếng Anh!)
  const representative: WorksheetItem[] = [];
  if (presentLangs.length > 1) {
    for (const l of presentLangs) {
      const firstOfLang = items.find((it) => it.lang === l);
      if (firstOfLang) representative.push(firstOfLang);
    }
  } else {
    representative.push(...items.slice(0, 3));
  }

  const first = representative[0] ?? items[0];
  const langSummarySteps =
    presentLangs.length > 1
      ? presentLangs
          .map((l) => {
            const sub = items.filter((it) => it.lang === l).slice(0, 2);
            return `${langLabelVi(l)}: ${sub.map((x) => `“${x.meaningVi}” → ${x.term}${x.readingOrPhonetic ? ` (${x.readingOrPhonetic})` : ''}`).join(', ')}`;
          })
          .join(' · ')
      : '';

  const activities: ParentHomeActivity[] = [
    {
      titleVi: '1. Đố vui 2 phút không màn hình (giờ ăn / trên đường đi học)',
      stepsVi:
        presentLangs.length > 1
          ? `Ba mẹ đọc nghĩa tiếng Việt lần lượt theo từng ngôn ngữ để ${profileName} bật ra từ tương ứng: ${langSummarySteps}.`
          : ageBand === '4-6'
            ? `Ba mẹ nói nghĩa tiếng Việt “${first.meaningVi}” và gợi ý bằng cử chỉ vui, để ${profileName} bật ra từ ${langLabelVi(first.lang)} “${first.term}” (${first.readingOrPhonetic || 'xem trang đáp án'}). Khen ngay khi bé nhớ được!`
            : `Ba mẹ đọc nghĩa tiếng Việt của ${representative.length} từ (${representative.map((x) => `“${x.meaningVi}”`).join(', ')}), để ${profileName} nói lại bằng ${langLabelVi(first.lang)} rồi tự kiểm tra bằng trang đáp án.`,
      targetTerms: representative.map((x) => x.term),
    },
  ];

  if (items.length >= 2) {
    // Lấy thẻ giấy cân bằng across presentLangs
    const sample: WorksheetItem[] = [];
    const seen = new Set<string>();
    for (let round = 0; round < 4 && sample.length < Math.min(4, items.length); round++) {
      for (const l of presentLangs) {
        const list = items.filter((it) => it.lang === l);
        if (list[round] && !seen.has(list[round].id) && sample.length < Math.min(4, items.length)) {
          seen.add(list[round].id);
          sample.push(list[round]);
        }
      }
    }
    activities.push({
      titleVi: '2. Trò chơi bốc thẻ giấy ôn trí nhớ',
      stepsVi: `Cắt ${sample.length} mảnh giấy nhỏ ghi mặt nghĩa tiếng Việt của: ${sample.map((x) => `“${x.meaningVi}” (${langLabelVi(x.lang)})`).join(' · ')}. Úp xuống bàn để ${profileName} bốc ngẫu nhiên, đọc to và đặt 1 câu ngắn cùng ba mẹ.`,
      targetTerms: sample.map((x) => x.term),
    });
  }
  return activities;
}

/**
 * Dựng dữ liệu Phiếu Ôn Tập Ở Nhà & Hoạt Động Phụ Huynh từ đúng nguồn engine thật (DT2-010):
 * - Ngân hàng lỗi sai ZH (`listMistakes`) + EN/JA (`loadLangProgress().mistakes`)
 * - Thẻ FSRS đến hạn (`due <= now` hoặc tag `'mistake'` / `lapses > 0` / `State.Relearning`)
 * - 0 từ bịa mới; hồ sơ trống trả `isEmpty: true` với thông báo rõ ràng.
 */
export async function buildParentHomeWorksheet(opts: BuildWorksheetOptions = {}): Promise<ParentHomeWorksheet> {
  const nowMs = opts.nowMs ?? getTrustedNowMs();
  const maxItems = Math.max(1, Math.min(24, Math.round(opts.maxItems ?? 12)));
  const langFilter = opts.lang ?? 'all';

  let profileId = opts.profileId ?? 'active';
  let profileName = 'Con yêu';
  let ageBand: AgeBand = '7-11';

  let zhMistakes: MistakeItem[] = [];
  let enMistakes: LangMistakeEntry[] = [];
  let jaMistakes: LangMistakeEntry[] = [];
  let cards: SrsCardRecord[] = [];

  const roster = loadFamilyRoster();
  const targetProfile = opts.profileId
    ? roster.profiles.find((p) => p.id === opts.profileId)
    : roster.profiles.find((p) => p.id === roster.activeProfileId);

  const shouldUseSnapshot = Boolean(
    opts.profileId && targetProfile && roster.activeProfileId && opts.profileId !== roster.activeProfileId,
  );

  if (shouldUseSnapshot && opts.profileId) {
    const snap = loadProfileSnapshot(opts.profileId);
    profileId = targetProfile!.id;
    profileName = targetProfile!.name;
    ageBand = targetProfile!.ageBand;
    if (snap) {
      zhMistakes = Array.isArray(snap.duoState?.mistakes) ? snap.duoState.mistakes : [];
      enMistakes = Array.isArray(snap.langState?.en?.mistakes) ? snap.langState.en.mistakes : [];
      jaMistakes = Array.isArray(snap.langState?.ja?.mistakes) ? snap.langState.ja.mistakes : [];
      cards = Array.isArray(snap.cards) ? snap.cards : [];
    }
  } else {
    const liveSettings = await ensureSettings();
    profileId = targetProfile?.id ?? 'active';
    profileName = targetProfile?.name ?? (liveSettings.learnerName || 'Con yêu');
    ageBand = targetProfile?.ageBand ?? resolveEffectiveAgeBand(liveSettings);
    zhMistakes = listMistakes();
    enMistakes = loadLangProgress('en').mistakes ?? [];
    jaMistakes = loadLangProgress('ja').mistakes ?? [];
    cards = await getAllCards();
  }

  interface Candidate {
    key: string;
    id: string;
    lang: ActiveLanguage;
    term: string;
    readingOrPhonetic: string;
    meaningVi: string;
    exampleTarget?: string;
    exampleVi?: string;
    fromMistake: boolean;
    fromFsrsDue: boolean;
    misses: number;
    dueMs: number;
  }

  const map = new Map<string, Candidate>();
  const matchesLang = (lang: ActiveLanguage) => langFilter === 'all' || langFilter === lang;

  const upsert = (c: Omit<Candidate, 'key'>) => {
    const cleanTerm = c.term.trim();
    const cleanMeaning = c.meaningVi.trim();
    if (!cleanTerm || !cleanMeaning) return;
    // B6: Loại bỏ trợ từ ngữ pháp đứng rời (vd を), nghĩa giữ chỗ hoặc đáp án lặp nguyên từ đích
    if (isStandaloneParticleEntry(cleanTerm, cleanMeaning)) return;
    if (isPlaceholderMeaningVi(cleanMeaning) || isMeaningRepeatingTerm(c.lang, cleanTerm, cleanMeaning)) return;
    // B1 & B6: Lọc cứng theo nhóm tuổi — không cho từ doanh nghiệp/người lớn lọt vào phiếu trẻ 4–6 & 7–11
    const ageProbe = `${cleanTerm} ${cleanMeaning} ${c.exampleTarget ?? ''} ${c.exampleVi ?? ''}`;
    if (evaluateTextAgeGate(ageProbe, ageBand)) return;
    if (c.lang === 'zh' && /^w-bc-/i.test(c.id) && ageBand !== 'adult') return;

    const validEx = isValidWorksheetExamplePair(c.lang, c.exampleTarget, c.exampleVi);
    const safeExTarget = validEx ? c.exampleTarget?.trim() : undefined;
    const safeExVi = validEx ? c.exampleVi?.trim() : undefined;
    const resolvedReading = resolveWorksheetPhonetic(c.lang, cleanTerm, c.readingOrPhonetic);
    // B6: Khử trùng theo (ngôn ngữ + mặt từ đã chuẩn hóa) để không bao giờ lặp こんにちは ×2 khi khác ID!
    const normTermKey = normalizeWorksheetTermKey(c.lang, cleanTerm);
    const key = `${c.lang}:${normTermKey || c.id}`;
    const existing = map.get(key);
    if (existing) {
      existing.fromMistake = existing.fromMistake || c.fromMistake;
      existing.fromFsrsDue = existing.fromFsrsDue || c.fromFsrsDue;
      existing.misses = Math.max(existing.misses, c.misses);
      existing.dueMs = Math.min(existing.dueMs, c.dueMs);
      if (!existing.readingOrPhonetic && resolvedReading) existing.readingOrPhonetic = resolvedReading;
      if (!existing.exampleTarget && safeExTarget && safeExVi) {
        existing.exampleTarget = safeExTarget;
        existing.exampleVi = safeExVi;
      }
    } else {
      map.set(key, {
        ...c,
        term: cleanTerm,
        meaningVi: cleanMeaning,
        readingOrPhonetic: resolvedReading,
        exampleTarget: safeExTarget,
        exampleVi: safeExVi,
        key,
      });
    }
  };

  // 1) Ngân hàng lỗi sai ZH
  if (matchesLang('zh')) {
    for (const m of zhMistakes) {
      upsert({
        id: m.id,
        lang: 'zh',
        term: m.hanzi,
        readingOrPhonetic: m.pinyin || '',
        meaningVi: m.meaningVi,
        exampleTarget: m.exampleHanzi,
        exampleVi: m.exampleVi,
        fromMistake: true,
        fromFsrsDue: false,
        misses: Math.max(1, Number(m.misses) || 1),
        dueMs: Number.POSITIVE_INFINITY,
      });
    }
  }

  // 2) Ngân hàng lỗi sai EN & JA
  for (const [lang, list] of [
    ['en', enMistakes],
    ['ja', jaMistakes],
  ] as const) {
    if (!matchesLang(lang)) continue;
    for (const m of list) {
      const readingStr =
        m.reading && m.reading !== m.text && m.phonetic
          ? `${m.reading} · ${m.phonetic}`
          : (m.reading || m.phonetic || '');
      upsert({
        id: m.id,
        lang,
        term: m.text,
        readingOrPhonetic: readingStr,
        meaningVi: m.meaningVi,
        fromMistake: true,
        fromFsrsDue: false,
        misses: Math.max(1, Number(m.misses) || 1),
        dueMs: Number.POSITIVE_INFINITY,
      });
    }
  }

  // 3) Thẻ FSRS đang đến hạn (`due <= nowMs`) hoặc gắn tag `'mistake'` / `lapses > 0` / `State.Relearning`
  for (const rec of cards) {
    const cLang = inferCardLang(rec);
    if (!matchesLang(cLang)) continue;
    const dueMs = new Date(rec.card?.due ?? 0).getTime();
    const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
    const isWeakCard =
      Boolean(rec.tags?.includes('mistake')) ||
      Number(rec.card?.lapses ?? 0) > 0 ||
      rec.card?.state === State.Relearning;
    if (!isDue && !isWeakCard) continue;

    upsert({
      id: rec.itemId,
      lang: cLang,
      term: rec.hanzi,
      readingOrPhonetic: rec.pinyin || '',
      meaningVi: rec.meaningVi,
      exampleTarget: rec.example?.hanzi,
      exampleVi: rec.example?.vi,
      fromMistake: Boolean(rec.tags?.includes('mistake')),
      fromFsrsDue: isDue || isWeakCard,
      misses: Math.max(0, Number(rec.card?.lapses ?? 0)),
      dueMs: Number.isFinite(dueMs) ? dueMs : nowMs,
    });
  }

  // Sắp xếp ưu tiên: vừa sai nhiều vừa đến hạn -> số lần nhầm giảm dần -> quá hạn lâu nhất
  const allSorted = Array.from(map.values()).sort((a, b) => {
    const aBoth = a.fromMistake && a.fromFsrsDue ? 0 : 1;
    const bBoth = b.fromMistake && b.fromFsrsDue ? 0 : 1;
    if (aBoth !== bBoth) return aBoth - bBoth;
    if (b.misses !== a.misses) return b.misses - a.misses;
    return a.dueMs - b.dueMs;
  });

  // Wave 14 (GỐC 7): Khi chọn "Tất cả (tách mục)", phân bổ vòng tròn qua cả Trung/Anh/Nhật để Tiếng Trung không bị đẩy mất
  let sorted: Candidate[];
  if (langFilter === 'all') {
    const byLang: Record<ActiveLanguage, Candidate[]> = { zh: [], en: [], ja: [] };
    for (const c of allSorted) byLang[c.lang].push(c);
    const activeLangs = (['zh', 'en', 'ja'] as const).filter((l) => byLang[l].length > 0);
    sorted = [];
    const cursor: Record<ActiveLanguage, number> = { zh: 0, en: 0, ja: 0 };
    while (sorted.length < maxItems) {
      let progressed = false;
      for (const l of activeLangs) {
        if (sorted.length >= maxItems) break;
        const idx = cursor[l];
        if (idx < byLang[l].length) {
          sorted.push(byLang[l][idx]);
          cursor[l] = idx + 1;
          progressed = true;
        }
      }
      if (!progressed) break;
    }
  } else {
    sorted = allSorted.slice(0, maxItems);
  }

  const items: WorksheetItem[] = sorted.map((c) => {
    const source: WorksheetItemSource =
      c.fromMistake && c.fromFsrsDue ? 'both' : c.fromMistake ? 'mistake-bank' : 'fsrs-due';
    const readingPart = c.readingOrPhonetic ? ` (${c.readingOrPhonetic})` : '';
    return {
      id: c.id,
      lang: c.lang,
      term: c.term,
      readingOrPhonetic: c.readingOrPhonetic,
      meaningVi: c.meaningVi,
      exampleTarget: c.exampleTarget,
      exampleVi: c.exampleVi,
      source,
      misses: c.misses,
      promptForChildVi: `Nói và viết lại từ ${langLabelVi(c.lang)} có nghĩa: “${c.meaningVi}”`,
      answerForParentVi: `${c.term}${readingPart} — ${c.meaningVi}`,
    };
  });

  const fromMistakeBank = items.filter((i) => i.source === 'mistake-bank' || i.source === 'both').length;
  const fromFsrsDue = items.filter((i) => i.source === 'fsrs-due' || i.source === 'both').length;
  const overlapBoth = items.filter((i) => i.source === 'both').length;
  const isEmpty = items.length === 0;

  return {
    profileId,
    profileName,
    ageBand,
    requestedLangFilter: langFilter,
    generatedAtIso: getTrustedNowIso(),
    dateLabelVi: formatDateVi(getTrustedIsoDate()),
    isEmpty,
    emptyMessageVi: isEmpty
      ? 'Chưa có từ cần ôn — hồ sơ hiện chưa có từ yếu hoặc thẻ đến hạn ôn.'
      : undefined,
    items,
    homeActivities: buildHomeActivitiesFromItems(items, profileName, ageBand),
    sourceSummary: {
      fromMistakeBank,
      fromFsrsDue,
      overlapBoth,
    },
  };
}

/**
 * Tạo trang HTML in được sạch đẹp (`@media print`) cho phụ huynh (DT2-010):
 * - Khi trống: hiện rõ thông báo "Chưa có từ cần ôn", không sinh bài tập giả.
 * - Khi có từ yếu / FSRS đến hạn:
 *   + Trang 1: Hoạt động ôn ở nhà không màn hình + phiếu bài tập cho con (KHÔNG lộ đáp án).
 *   + Trang 2 (ngắt trang in riêng): Trang Đáp Án dành riêng cho phụ huynh.
 */
export function renderPrintableWorksheetHtml(ws: ParentHomeWorksheet): string {
  const safeName = escapeHtml(ws.profileName);
  const safeDate = escapeHtml(ws.dateLabelVi);

  if (ws.isEmpty) {
    return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Phiếu ôn ở nhà · ${safeName}</title>
  <style>
    body { font-family: "Be Vietnam Pro", system-ui, sans-serif; color: #0F172A; margin: 28px auto; max-width: 760px; padding: 0 20px; }
    .ws-empty { border: 2px dashed #CBD5E1; border-radius: 16px; padding: 32px 24px; text-align: center; background: #F8FAFC; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    p { font-size: 15px; color: #475569; margin: 0; line-height: 1.6; }
  </style>
</head>
<body>
  <section class="ws-empty" data-worksheet-empty="1">
    <h1>Phiếu ôn ở nhà · ${safeName}</h1>
    <p style="font-weight:700;color:#0F172A;margin-bottom:8px;">Chưa có từ cần ôn</p>
    <p>${escapeHtml(ws.emptyMessageVi ?? 'Hồ sơ hiện chưa có từ yếu hoặc thẻ đến hạn ôn.')}</p>
  </section>
</body>
</html>`;
  }

  // Cụm F + Wave 14 (GỐC 7): Khi chọn "Tất cả (tách mục)" hoặc có nhiều ngôn ngữ, luôn tách rõ từng mục kèm tiêu đề ngôn ngữ!
  const langOrder: ActiveLanguage[] = ['zh', 'en', 'ja'];
  const presentLangs = langOrder.filter((l) => ws.items.some((it) => it.lang === l));
  const multiLang = presentLangs.length > 1 || ws.requestedLangFilter === 'all';

  const renderExerciseTable = (itemsList: WorksheetItem[], startIdx: number): string => {
    const rows = itemsList
      .map(
        (item, offset) => `
        <tr data-worksheet-item-id="${escapeHtml(item.id)}" data-worksheet-lang="${item.lang}">
          <td style="width:36px;text-align:center;font-weight:700;">${startIdx + offset + 1}</td>
          <td>
            <div style="font-weight:700;font-size:15px;">${escapeHtml(item.meaningVi)}</div>
            <div style="font-size:12px;color:#475569;">${escapeHtml(langLabelVi(item.lang))}</div>
          </td>
          <td style="width:46%;">
            <div class="ws-blank-line" aria-label="Ô viết đáp án của con"></div>
          </td>
          <td style="width:68px;text-align:center;font-size:18px;">☐</td>
        </tr>
      `,
      )
      .join('');
    return `<table>
        <thead>
          <tr>
            <th>#</th>
            <th>Nghĩa tiếng Việt</th>
            <th>Con viết hoặc đánh dấu sau khi nói to</th>
            <th>Đã nhớ</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>`;
  };

  let exerciseCounter = 0;
  const exerciseSectionsHtml = multiLang
    ? presentLangs
        .map((l) => {
          const groupItems = ws.items.filter((it) => it.lang === l);
          const html = `<div data-worksheet-lang-section="${l}" style="margin-top:12px;">
              <h3 style="font-size:14.5px;margin:0 0 6px;color:#0F766E;">${escapeHtml(langLabelVi(l))} (${groupItems.length} từ)</h3>
              ${renderExerciseTable(groupItems, exerciseCounter)}
            </div>`;
          exerciseCounter += groupItems.length;
          return html;
        })
        .join('')
    : renderExerciseTable(ws.items, 0);

  const renderAnswerTable = (itemsList: WorksheetItem[], startIdx: number): string => {
    const rows = itemsList
      .map((item, offset) => {
        const sourceLabel =
          item.source === 'both'
            ? `Hay nhầm (${item.misses} lần) + Đến hạn ôn`
            : item.source === 'mistake-bank'
              ? `Hay nhầm (${item.misses} lần)`
              : 'Thẻ đến hạn ôn';
        return `
          <tr data-worksheet-answer-id="${escapeHtml(item.id)}">
            <td style="width:36px;text-align:center;font-weight:700;">${startIdx + offset + 1}</td>
            <td style="font-size:17px;font-weight:800;">${escapeHtml(item.term)}</td>
            <td style="font-size:13.5px;color:#0F766E;font-weight:700;">${escapeHtml(item.readingOrPhonetic || '—')}</td>
            <td style="font-size:14px;">${escapeHtml(item.meaningVi)}</td>
            <td style="font-size:12px;color:#475569;">${escapeHtml(sourceLabel)}</td>
          </tr>
        `;
      })
      .join('');
    return `<table>
        <thead>
          <tr>
            <th>#</th>
            <th>Từ đích</th>
            <th>Phiên âm / Cách đọc</th>
            <th>Nghĩa tiếng Việt</th>
            <th>Nguồn ôn</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>`;
  };

  let answerCounter = 0;
  const answerSectionsHtml = multiLang
    ? presentLangs
        .map((l) => {
          const groupItems = ws.items.filter((it) => it.lang === l);
          const html = `<div data-worksheet-answer-lang-section="${l}" style="margin-top:12px;">
              <h3 style="font-size:14.5px;margin:0 0 6px;color:#0F766E;">${escapeHtml(langLabelVi(l))} (${groupItems.length} từ)</h3>
              ${renderAnswerTable(groupItems, answerCounter)}
            </div>`;
          answerCounter += groupItems.length;
          return html;
        })
        .join('')
    : renderAnswerTable(ws.items, 0);

  // #6: Lấy câu ôn vòng tròn theo từng ngôn ngữ có mặt (không chỉ lấy 4 câu đầu dễ thành chỉ tiếng Anh!)
  const sentenceItems: WorksheetItem[] = [];
  const sentenceByLang = presentLangs.map((l) =>
    ws.items.filter((i) => i.lang === l && isValidWorksheetExamplePair(i.lang, i.exampleTarget, i.exampleVi)),
  );
  for (let round = 0; round < 4 && sentenceItems.length < 6; round++) {
    for (const bucket of sentenceByLang) {
      if (bucket[round] && sentenceItems.length < 6) {
        sentenceItems.push(bucket[round]);
      }
    }
  }
  const sentenceSection =
    sentenceItems.length > 0
      ? `<section style="margin-top:20px;">
          <h2 style="font-size:16px;margin:0 0 8px;">Phần B · Ôn trong câu đã học</h2>
          <ol style="margin:0;padding-left:20px;line-height:1.9;">
            ${sentenceItems
              .map((item) => {
                const masked = item.exampleTarget!.includes(item.term)
                  ? item.exampleTarget!.replace(item.term, ' ______ ')
                  : '______';
                return `<li data-worksheet-sentence-lang="${item.lang}"><span style="font-size:11.5px;font-weight:700;color:#0F766E;">[${escapeHtml(langLabelVi(item.lang))}]</span> <strong>${escapeHtml(masked)}</strong> <span style="color:#475569;">(${escapeHtml(item.exampleVi!)})</span></li>`;
              })
              .join('')}
          </ol>
        </section>`
      : '';

  const activitiesHtml = ws.homeActivities
    .map(
      (act) => `
      <div style="padding:10px 12px;border-radius:10px;border:1px solid #CBD5E1;background:#F8FAFC;margin-bottom:8px;">
        <div style="font-weight:800;font-size:13.5px;margin-bottom:3px;">${escapeHtml(act.titleVi)}</div>
        <div style="font-size:13px;color:#334155;line-height:1.5;">${escapeHtml(act.stepsVi)}</div>
      </div>
    `,
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Phiếu ôn ở nhà · ${safeName} (${safeDate})</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Be Vietnam Pro", "Noto Sans SC", system-ui, sans-serif; color: #0F172A; margin: 20px auto; max-width: 780px; padding: 0 20px; }
    .ws-header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #0F172A; padding-bottom: 10px; margin-bottom: 14px; }
    h1 { font-size: 21px; margin: 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; text-align: left; vertical-align: middle; }
    th { background: #F1F5F9; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.03em; }
    .ws-blank-line { border-bottom: 1.5px dashed #64748B; height: 24px; width: 100%; }
    .ws-answer-page { page-break-before: always; break-before: page; margin-top: 32px; padding-top: 16px; border-top: 2px dashed #94A3B8; }
    .no-print { margin-bottom: 14px; }
    @media print {
      body { margin: 0; max-width: none; padding: 12mm; }
      .no-print { display: none !important; }
      .ws-answer-page { border-top: none; margin-top: 0; padding-top: 0; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" onclick="window.print()" style="padding:8px 14px;border-radius:10px;border:1px solid #0F172A;background:#0F172A;color:#FFF;font-weight:700;cursor:pointer;">In phiếu / Lưu PDF</button>
  </div>

  <main data-worksheet-student-page="1">
    <div class="ws-header">
      <div>
        <h1>Phiếu ôn tập ở nhà · ${safeName}</h1>
        <div style="font-size:13px;color:#475569;margin-top:3px;">Tổng hợp từ chính từ yếu & thẻ đến hạn ôn của con (0 từ mới chưa học)</div>
      </div>
      <div style="font-size:13px;font-weight:700;">Ngày: ${safeDate}</div>
    </div>

    <section data-worksheet-home-activities style="margin-bottom:16px;">
      <h2 style="font-size:15.5px;margin:0 0 8px;">Gợi ý hoạt động không màn hình cho ba mẹ</h2>
      ${activitiesHtml}
    </section>

    <section>
      <h2 style="font-size:16px;margin:0 0 6px;">Phần A · Con tự nhớ lại và viết / đọc to (${ws.items.length} từ${presentLangs.length === 1 ? ` · ${escapeHtml(langLabelVi(presentLangs[0]))}` : ''})</h2>
      ${exerciseSectionsHtml}
    </section>

    ${sentenceSection}
    <footer style="margin-top:20px;padding-top:10px;border-top:1px solid #CBD5E1;font-size:11.5px;color:#475569;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <span>Tạo miễn phí từ <strong>Yubao Lang (https://yubao.online)</strong> — Tự học Tiếng Trung · Anh · Nhật an toàn cho bé, 0 quảng cáo.</span>
      <span>yubao.online</span>
    </footer>
  </main>

  <section class="ws-answer-page" data-worksheet-answer-page="1">
    <div class="ws-header">
      <div>
        <h1>Trang đáp án dành riêng cho phụ huynh</h1>
        <div style="font-size:13px;color:#475569;margin-top:3px;">Tách trang riêng để con tự thử nhớ trước rồi ba mẹ đối chiếu · Hồ sơ: ${safeName}</div>
      </div>
      <div style="font-size:13px;font-weight:700;">${ws.items.length} mục</div>
    </div>
    ${answerSectionsHtml}
    <footer style="margin-top:20px;padding-top:10px;border-top:1px solid #CBD5E1;font-size:11.5px;color:#475569;">
      Yubao Lang (https://yubao.online) · Miễn phí 100%, không quảng cáo.
    </footer>
  </section>
</body>
</html>`;
}

/** Mở cửa sổ in sạch trên trình duyệt bằng Blob URL (không dùng `document.write` — tuân thủ cổng XSS YL-136) cho phụ huynh in hoặc lưu PDF (DT2-010). */
export function openPrintableWorksheetWindow(ws: ParentHomeWorksheet): boolean {
  if (typeof window === 'undefined' || typeof window.open !== 'function' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  const html = renderPrintableWorksheetHtml(ws);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  // Cụm F: KHÔNG truyền 'noopener,noreferrer' vào window.open vì theo chuẩn WHATWG HTML,
  // trình duyệt BẮT BUỘC trả `null` ngay cả khi tab phiếu ôn đã mở thành công (gây báo sai "bị chặn popup").
  // Thay vào đó mở tab cùng nguồn blob: rồi ngắt `win.opener = null` ngay sau khi kiểm tra mở thành công.
  const win = window.open(blobUrl, '_blank');
  if (win) {
    try {
      win.opener = null;
    } catch {
      // ignore
    }
  }
  window.setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // ignore
    }
  }, 60_000);
  return Boolean(win);
}
