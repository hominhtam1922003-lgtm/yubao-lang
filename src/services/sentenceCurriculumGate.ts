/**
 * Cổng Giáo Trình Xếp Câu & Kiểm Định Từ Đã Dạy (`sentenceCurriculumGate.ts`):
 *
 * Bảo đảm 100% câu trong mọi bài xếp thẻ / nghe câu / ghép câu / điền khuyết (`listen-tap`,
 * `word-bank`, `translate-to-target`, `translate-to-vi`, `translate-zh-vi`, `pattern-cloze`,
 * `cloze-blank`, `quick-speak`) xuyên 3 ngôn ngữ ZH / EN / JA:
 *   1. CHỈ sử dụng từ + chữ + ngữ pháp ĐÃ ĐƯỢC DẠY tính tới đúng bài đang học (`taught_set`).
 *   2. 100% thẻ nhiễu (`bankTiles` / `options`) cũng phải thuộc tập đã dạy (`taught_set`).
 *   3. Câu ví dụ phải liên quan trực tiếp chủ đề/từ trọng tâm của bài học hiện tại.
 *   4. Dùng chung 1 logic duy nhất giữa runtime (`langCourseEngine.ts`, `duoSessionGenerator.ts`)
 *      và cổng CI (`scripts/verify-curriculum-sentence-gate.mjs`).
 */

export type GateLang = 'zh' | 'en' | 'ja';

export interface LexiconWordInput {
  id?: string;
  text?: string;
  hanzi?: string;
  pinyin?: string;
  reading?: string;
  meaningVi?: string;
  partOfSpeech?: string;
  pos?: string;
  audio?: string;
  example?: { target?: string; reading?: string; vi?: string; hanzi?: string; pinyin?: string };
  examples?: ReadonlyArray<{ target?: string; reading?: string; vi?: string; hanzi?: string; pinyin?: string; audio?: string }>;
}

export interface TaughtLexicon {
  lang: GateLang;
  stage?: number;
  unitOrTopicId?: number;
  /** Tập các từ/cụm đã dạy (EN lowercased tokens + stems; ZH words & chars; JA words/readings/stems). */
  taughtTokens: ReadonlySet<string>;
  /** Tập từ khung ngữ pháp tối thiểu của chính bài/chặng (articles, pronouns, to be, particles...). */
  grammarGlueTokens: ReadonlySet<string>;
  /** Riêng ZH: tập từng chữ Hán đã học qua `allowedWords` (không dùng cheat list 70 chữ!). */
  taughtHanziChars: ReadonlySet<string>;
  /** Riêng JA: tập ký tự/từ kana-kanji đã dạy. */
  taughtJaUnits: ReadonlySet<string>;
}

/** Khung ngữ pháp tối thiểu cho Tiếng Anh Chặng 1 Unit 1 (không mở sẵn từ nâng cao khi chưa dạy). */
const EN_STAGE1_MINIMAL_GLUE = new Set([
  'a', 'an', 'the',
  'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'my', 'your',
  'am', 'is', 'are', 'be',
  'and', 'not', 'no', 'yes',
  'to', 'in', 'at', 'for', 'from',
  'here', 'this', 'that',
  'what', 'where', 'how', 'very',
]);

/**
 * Từ khung ngữ pháp TIẾNG ANH đầy đủ cho Unit >= 2 / Chặng >= 2.
 * TUYỆT ĐỐI KHÔNG chứa nội dung từ vựng (curious, classmate, birthday, market, today, tomorrow, coffee, station...).
 */
const EN_STRUCTURAL_GLUE = new Set([
  ...EN_STAGE1_MINIMAL_GLUE,
  'me', 'him', 'her', 'us', 'them',
  'his', 'its', 'our', 'their',
  'or', 'on', 'of', 'with', 'about',
  'there', 'these', 'those',
  'who', 'when', 'why', 'which',
  'too',
]);

/** Chỉ mở khóa các trợ động từ/thì này khi đã có mặt trong `allowedWords` hoặc ngữ pháp của bài/chặng đang học. */
const EN_CONDITIONAL_GRAMMAR_TOKENS = new Set([
  'do', 'does', 'did',
  'was', 'were', 'been', 'being',
  'have', 'has', 'had',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'than', 'more', 'most', 'less', 'some', 'any', 'but', 'so', 'if', 'because', 'while', 'from',
  'really', 'already', 'often', 'always', 'usually', 'every', 'much', 'many', 'all', 'also',
]);

const EN_BASE_IRREGULAR_MAP: Readonly<Record<string, readonly string[]>> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  man: ['men'],
  woman: ['women'],
  child: ['children'],
  person: ['people'],
  foot: ['feet'],
  tooth: ['teeth'],
  eat: ['ate', 'eaten'],
  drink: ['drank', 'drunk'],
  go: ['goes', 'went', 'gone'],
  come: ['came'],
  see: ['saw', 'seen'],
  buy: ['bought'],
  take: ['took', 'taken'],
  make: ['made'],
  give: ['gave', 'given'],
  write: ['wrote', 'written'],
  speak: ['spoke', 'spoken'],
  meet: ['met'],
  have: ['has', 'had'],
  do: ['does', 'did', 'done'],
  run: ['ran'],
  swim: ['swam', 'swum'],
  sleep: ['slept'],
  wake: ['woke', 'woken'],
  understand: ['understood'],
  know: ['knew', 'known'],
  think: ['thought'],
  feel: ['felt'],
  leave: ['left'],
  lose: ['lost'],
  pay: ['paid'],
  say: ['said'],
  tell: ['told'],
  find: ['found'],
  send: ['sent'],
  hear: ['heard'],
  teach: ['taught'],
  learn: ['learned', 'learnt'],
  get: ['got', 'gotten'],
  fly: ['flew', 'flown'],
  drive: ['drove', 'driven'],
  ride: ['rode', 'ridden'],
  sit: ['sat'],
  stand: ['stood'],
  choose: ['chose', 'chosen'],
  break: ['broke', 'broken'],
  bring: ['brought'],
  spend: ['spent'],
  forget: ['forgot', 'forgotten'],
  begin: ['began', 'begun'],
  good: ['better', 'best'],
  bad: ['worse', 'worst'],
};

/** Trợ từ / đuôi lịch sự N5 tối thiểu cho Chặng 1 Unit 1–2 (không mở sẵn ngữ pháp N4 như より/ほど/たい/だ/である). */
const JA_STAGE1_BASIC_GLUE = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ', 'から', 'まで',
  'です', 'ですか', 'ですね', 'ですよ', 'でした',
  'ます', 'ました', 'ません', 'ますか', 'ませんか', 'ましたか', 'ましょう',
  'ください', 'じゃありません', 'ではありません', 'ありません',
]);

const JA_STRUCTURAL_GLUE = new Set([
  ...JA_STAGE1_BASIC_GLUE,
  'や', 'より', 'だけ', 'ほど', 'など',
  'だ', 'である', 'ない', 'なかった',
  'て', 'た', 'たい', 'たく', 'くない', 'かった',
]);

/** Trợ từ cấu trúc cực cơ bản Chặng 1 (KHÔNG tự mở 都/就/着/过/得/地/吧/啊 trước khi dạy!). */
const ZH_STAGE1_BASIC_CHARS = Array.from('的一是在不了有和也很吗呢');

/** Trợ từ / hư từ cấu trúc đầy đủ cho Chặng >= 2 sau khi đã học hết nền Chặng 1. */
const ZH_MINIMAL_GRAMMAR_CHARS = Array.from('的一是在不了有和也都很就吗呢吧啊着过得地');

/** Danh sách từ đuôi -ly nhưng mang nghĩa tính từ phái sinh khác hẳn danh từ gốc (không tự mở khóa ở Chặng 1 từ danh từ!). */
const EN_BLOCKED_LY_DERIVATIVES = new Set(['friendly', 'lovely', 'lively', 'lonely', 'daily', 'weekly', 'monthly', 'yearly', 'elderly', 'costly', 'likely']);

function stemEnglishToken(tok: string, allowLyDerivation = true): string[] {
  const cands = [tok];
  if (tok.endsWith('ies') && tok.length > 4) cands.push(`${tok.slice(0, -3)}y`);
  if (tok.endsWith('es') && tok.length > 3) cands.push(tok.slice(0, -2));
  if (tok.endsWith('s') && tok.length > 3) cands.push(tok.slice(0, -1));
  if (tok.endsWith('ied') && tok.length > 4) cands.push(`${tok.slice(0, -3)}y`);
  if (tok.endsWith('ed') && tok.length > 4) {
    cands.push(tok.slice(0, -2));
    cands.push(tok.slice(0, -1));
  }
  if (tok.endsWith('ing') && tok.length > 5) {
    cands.push(tok.slice(0, -3));
    cands.push(`${tok.slice(0, -3)}e`);
  }
  if (tok.endsWith('er') && tok.length > 4) {
    cands.push(tok.slice(0, -2));
    cands.push(tok.slice(0, -1));
  }
  if (allowLyDerivation && tok.endsWith('ly') && tok.length > 4 && !EN_BLOCKED_LY_DERIVATIVES.has(tok)) {
    cands.push(tok.slice(0, -2));
  }
  return cands;
}

export function expandJapaneseInflections(word: string, out: Set<string>): void {
  const clean = word.trim();
  if (!clean) return;
  out.add(clean);

  const addPoliteAndTe = (masuStem: string, teForm?: string) => {
    out.add(masuStem);
    for (const s of ['ます', 'ました', 'ません', 'ますか', 'ませんか', 'ましたか', 'ましょう', 'たい', 'たいです']) {
      out.add(masuStem + s);
    }
    if (teForm) {
      out.add(teForm);
      for (const ts of ['いる', 'います', 'いました', 'いますか', 'ください', 'みる', 'みます']) {
        out.add(teForm + ts);
      }
    }
  };

  // Động từ する
  if (clean.endsWith('する') && clean.length >= 3) {
    const stem = clean.slice(0, -2);
    addPoliteAndTe(`${stem}し`, `${stem}して`);
    for (const suf of ['した', 'しない', 'できる', 'できます', 'できました']) {
      out.add(stem + suf);
    }
    return;
  }

  // Động từ Bất quy tắc cơ bản
  if (clean === '行く' || clean === 'いく') {
    for (const f of [
      '行きます', '行きました', '行きません', '行きますか', '行きませんか', '行きましょう',
      '行って', '行っています', '行っていました', '行ってください', '行った', '行かない', '行きたい', '行けます',
      'いきます', 'いきました', 'いきません', 'いきましょう', 'いって', 'いっています', 'いってください', 'いった',
    ]) {
      out.add(f);
    }
  } else if (clean === '来る' || clean === 'くる') {
    for (const f of [
      '来ます', '来ました', '来ません', '来ますか', '来ませんか', '来ましょう',
      '来て', '来ています', '来てください', '来た', '来ない', '来たい', '来られます',
      'きます', 'きました', 'きません', 'きましょう', 'きて', 'きています', 'きてください', 'きた',
    ]) {
      out.add(f);
    }
  }

  // Động từ Ichidan (e/i + る)
  if (/[えけせてねへめれげぜでべぺいきしちにひみりぎじぢびぴ]る$/.test(clean) && clean.length >= 2) {
    const stem = clean.slice(0, -1);
    addPoliteAndTe(stem, `${stem}て`);
    for (const suf of ['た', 'ない', 'られる', 'られます', 'ないです']) {
      out.add(stem + suf);
    }
  }

  // Động từ Godan (u-row ending)
  const last = clean.slice(-1);
  const stem = clean.slice(0, -1);
  if (stem.length >= 1) {
    const godan: Record<string, { i: string; a: string; te: string[]; e: string }> = {
      う: { i: 'い', a: 'わ', te: ['って', 'った'], e: 'え' },
      つ: { i: 'ち', a: 'た', te: ['って', 'った'], e: 'て' },
      る: { i: 'り', a: 'ら', te: ['って', 'った'], e: 'れ' },
      ぶ: { i: 'び', a: 'ば', te: ['んで', 'んだ'], e: 'べ' },
      む: { i: 'み', a: 'ま', te: ['んで', 'んだ'], e: 'め' },
      ぬ: { i: 'に', a: 'な', te: ['んで', 'んだ'], e: 'ね' },
      く: { i: 'き', a: 'か', te: ['いて', 'いた'], e: 'け' },
      ぐ: { i: 'ぎ', a: 'が', te: ['いで', 'いだ'], e: 'げ' },
      す: { i: 'し', a: 'さ', te: ['して', 'した'], e: 'せ' },
    };
    const row = godan[last];
    if (row) {
      addPoliteAndTe(stem + row.i, stem + row.te[0]);
      out.add(stem + row.a + 'ない');
      for (const tf of row.te) out.add(stem + tf);
      out.add(stem + row.e + 'ます');
      out.add(stem + row.e + 'る');
    }
  }

  // Tính từ đuôi い
  if (clean.endsWith('い') && clean.length >= 2 && /[\u4e00-\u9fff\u3040-\u309f]い$/.test(clean)) {
    const aStem = clean.slice(0, -1);
    for (const suf of ['く', 'くない', 'かった', 'くて', 'くありません', 'いです', 'くなります']) out.add(aStem + suf);
  }
}

function normalizeEnTokens(raw: string): string[] {
  const expanded = String(raw ?? '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\b(i|you|we|they|he|she|it|that|there|what|who)'(m|re|ve|ll|d|s)\b/g, '$1')
    .replace(/\b(don|doesn|didn|can|couldn|won|wouldn|shouldn|isn|aren|wasn|weren|haven|hasn|hadn)'t\b/g, '$1 not')
    .replace(/'s\b/g, '')
    .replace(/[^a-z\s]/g, ' ');
  return expanded.split(/\s+/).filter(Boolean);
}

export function buildUnitGrammarLexiconText(grammar?: {
  title?: string;
  formula?: string;
  explainVi?: string;
  vsVietnameseVi?: string;
  commonMistakeVi?: string;
  example?: { target?: string };
}): string {
  if (!grammar) return '';
  return [
    grammar.title,
    grammar.formula,
    grammar.explainVi,
    grammar.vsVietnameseVi,
    grammar.commonMistakeVi,
    grammar.example?.target ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Xây dựng từ điển kiểm chứng cứng từ tập từ ĐÃ DẠY (`allowedWords`) + ngữ pháp tối thiểu tới bài đó.
 */
export function buildTaughtLexicon(params: {
  lang: GateLang;
  allowedWords: ReadonlyArray<LexiconWordInput>;
  grammarText?: string;
  unitOrTopicId?: number;
  stage?: number;
}): TaughtLexicon {
  const { lang, allowedWords, grammarText = '', unitOrTopicId = 1, stage = 1 } = params;
  const taughtTokens = new Set<string>();
  const grammarGlueTokens = new Set<string>();
  const taughtHanziChars = new Set<string>();
  const taughtJaUnits = new Set<string>();

  if (lang === 'en') {
    const baseGlue = stage === 1 && unitOrTopicId <= 1 ? EN_STAGE1_MINIMAL_GLUE : EN_STRUCTURAL_GLUE;
    for (const g of baseGlue) grammarGlueTokens.add(g);

    // Mở khóa trợ động từ / từ ngữ pháp chỉ khi có trong ngữ pháp bài/chặng hiện tại (hoặc Chặng >= 2)
    const lowerGrammar = grammarText.toLowerCase();
    for (const tok of EN_CONDITIONAL_GRAMMAR_TOKENS) {
      if (stage >= 2 || new RegExp(`\\b${tok}\\b`, 'i').test(lowerGrammar)) {
        grammarGlueTokens.add(tok);
      }
    }
    if (unitOrTopicId >= 2 || /\bwould like\b/i.test(lowerGrammar)) {
      grammarGlueTokens.add('would');
      grammarGlueTokens.add('like');
    }
    if (unitOrTopicId >= 3 || /\bdo\b|\bdoes\b/i.test(lowerGrammar)) {
      grammarGlueTokens.add('do');
      grammarGlueTokens.add('does');
    }

    for (const w of allowedWords) {
      const text = String(w.text ?? '').trim();
      if (!text) continue;
      const toks = normalizeEnTokens(text);
      for (const tok of toks) {
        taughtTokens.add(tok);
        const irr = EN_BASE_IRREGULAR_MAP[tok];
        if (irr) {
          // Chặng 1 Unit 1 không tự mở khóa 'better'/'best' từ 'good' (trong Good morning) khi chưa dạy so sánh!
          if (stage === 1 && unitOrTopicId <= 1 && (tok === 'good' || tok === 'bad')) continue;
          for (const f of irr) taughtTokens.add(f);
        }
      }
    }
    return { lang, stage, unitOrTopicId, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
  }

  if (lang === 'zh') {
    for (const w of allowedWords) {
      const h = String(w.hanzi ?? w.text ?? '').trim();
      if (!h) continue;
      taughtTokens.add(h);
      for (const ch of Array.from(h.replace(/[^\u4e00-\u9fff]/g, ''))) {
        taughtHanziChars.add(ch);
      }
    }
    // Chữ cấu trúc ngữ pháp trong grammarText của bài hiện tại
    for (const ch of Array.from(grammarText.replace(/[^\u4e00-\u9fff]/g, ''))) {
      if (ZH_MINIMAL_GRAMMAR_CHARS.includes(ch)) grammarGlueTokens.add(ch);
    }
    // Chặng 1 từ Chủ đề 2 chỉ mở trợ từ siêu cơ bản (KHÔNG mở 都/就/着/过/得/地/吧/啊 trước khi dạy!); Chặng >= 2 mở đủ.
    if (stage >= 2) {
      for (const ch of ZH_MINIMAL_GRAMMAR_CHARS) grammarGlueTokens.add(ch);
    } else if (unitOrTopicId >= 2) {
      for (const ch of ZH_STAGE1_BASIC_CHARS) grammarGlueTokens.add(ch);
    }
    return { lang, stage, unitOrTopicId, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
  }

  // JA: Chặng 1 Unit 1–2 chỉ mở trợ từ N5 cơ bản; từ Unit 3 / Chặng 2 mở đầy đủ khung ngữ pháp
  const jaGlue = stage === 1 && unitOrTopicId <= 2 ? JA_STAGE1_BASIC_GLUE : JA_STRUCTURAL_GLUE;
  for (const p of jaGlue) {
    grammarGlueTokens.add(p);
    taughtJaUnits.add(p);
  }
  for (const w of allowedWords) {
    const t = String(w.text ?? '').trim();
    const r = String(w.reading ?? '').trim();
    if (t) {
      taughtTokens.add(t);
      for (const part of t.split(/\s*[/／]\s*/).map((s) => s.trim()).filter(Boolean)) {
        taughtTokens.add(part);
        expandJapaneseInflections(part, taughtJaUnits);
      }
    }
    if (r) {
      taughtTokens.add(r);
      for (const part of r.split(/\s*[/／]\s*/).map((s) => s.trim()).filter(Boolean)) {
        taughtTokens.add(part);
        expandJapaneseInflections(part, taughtJaUnits);
      }
    }
  }
  // Chỉ trích tên riêng Katakana từ grammarText ở Chặng >= 2 để không làm lọt Katakana chưa dạy (ベトナム/マネー/リスト) ở Chặng 1
  if (stage >= 2) {
    const kataMatches = grammarText.match(/[\u30A1-\u30FA\u30FC]{2,}/g) ?? [];
    for (const km of kataMatches) {
      grammarGlueTokens.add(km);
      taughtJaUnits.add(km);
    }
  }
  return { lang, stage, unitOrTopicId, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
}

/**
 * Kiểm tra 1 câu bất kỳ xem có lọt từ/chữ CHƯA ĐƯỢC DẠY hay không.
 */
export function validateSentenceAgainstTaught(
  lang: GateLang,
  sentence: string,
  lexicon: TaughtLexicon,
): { ok: boolean; unknownTokens: string[]; matchedWords: string[] } {
  const clean = String(sentence ?? '').trim();
  if (!clean) return { ok: false, unknownTokens: ['<empty>'], matchedWords: [] };

  if (lang === 'en') {
    const tokens = normalizeEnTokens(clean);
    if (tokens.length === 0) return { ok: false, unknownTokens: ['<empty>'], matchedWords: [] };
    const unknown: string[] = [];
    const matched: string[] = [];
    for (const tok of tokens) {
      if (lexicon.taughtTokens.has(tok)) {
        matched.push(tok);
        continue;
      }
      if (lexicon.grammarGlueTokens.has(tok)) continue;
      const stems = stemEnglishToken(tok, (lexicon.stage ?? 1) >= 2);
      const hitStem = stems.find((s) => lexicon.taughtTokens.has(s) || lexicon.grammarGlueTokens.has(s));
      if (hitStem) {
        if (lexicon.taughtTokens.has(hitStem)) matched.push(hitStem);
        continue;
      }
      unknown.push(tok);
    }
    return {
      ok: unknown.length === 0,
      unknownTokens: Array.from(new Set(unknown)),
      matchedWords: Array.from(new Set(matched)),
    };
  }

  if (lang === 'zh') {
    const hanziOnly = clean.replace(/[^\u4e00-\u9fff]/g, '');
    if (!hanziOnly) {
      if (/^[0-9]+$/.test(clean)) return { ok: true, unknownTokens: [], matchedWords: [] };
      return { ok: false, unknownTokens: ['<empty>'], matchedWords: [] };
    }
    const unknown: string[] = [];
    const matched: string[] = [];
    let i = 0;
    while (i < hanziOnly.length) {
      let matchedWord = '';
      for (let len = Math.min(4, hanziOnly.length - i); len >= 1; len--) {
        const sub = hanziOnly.slice(i, i + len);
        if (lexicon.taughtTokens.has(sub)) {
          matchedWord = sub;
          break;
        }
      }
      if (matchedWord) {
        matched.push(matchedWord);
        i += matchedWord.length;
        continue;
      }
      const ch = hanziOnly[i];
      if (lexicon.taughtHanziChars.has(ch) || lexicon.grammarGlueTokens.has(ch)) {
        if (lexicon.taughtHanziChars.has(ch)) matched.push(ch);
      } else {
        unknown.push(ch);
      }
      i += 1;
    }
    return {
      ok: unknown.length === 0,
      unknownTokens: Array.from(new Set(unknown)),
      matchedWords: Array.from(new Set(matched)),
    };
  }

  // JA: Khớp longest-match trên toàn bộ chữ/Kana/Kanji — cấm cả Kanji lạ lẫn từ Katakana/Hiragana nội dung chưa dạy!
  const jaClean = clean.replace(/[。、！？「」『』・.,!?/／\s\u30000-9０-９]/g, '');
  if (!jaClean) return { ok: false, unknownTokens: ['<empty>'], matchedWords: [] };
  const unknown: string[] = [];
  const matched: string[] = [];
  let i = 0;
  let unmappedHira = '';
  const flushUnmappedHira = () => {
    if (!unmappedHira) return;
    // Cho phép liên kết kana ngắn 1 ký tự (nhưng từ kana >= 2 ký tự chưa dạy mà không nằm trong glue -> bắt!)
    if (unmappedHira.length >= 2 && !lexicon.taughtJaUnits.has(unmappedHira)) {
      unknown.push(unmappedHira);
    }
    unmappedHira = '';
  };

  while (i < jaClean.length) {
    let hit = '';
    for (let len = Math.min(10, jaClean.length - i); len >= 1; len--) {
      const sub = jaClean.slice(i, i + len);
      if (lexicon.taughtJaUnits.has(sub)) {
        hit = sub;
        break;
      }
    }
    if (hit) {
      flushUnmappedHira();
      if (!JA_STRUCTURAL_GLUE.has(hit)) matched.push(hit);
      i += hit.length;
      continue;
    }
    const ch = jaClean[i];
    if (/[\u4e00-\u9fff々]/.test(ch)) {
      flushUnmappedHira();
      unknown.push(ch);
      i += 1;
      continue;
    }
    if (/[\u30A1-\u30FA\u30FC]/.test(ch)) {
      flushUnmappedHira();
      const kataRun = /^[\u30A1-\u30FA\u30FC]+/.exec(jaClean.slice(i))?.[0] ?? ch;
      if (!lexicon.taughtJaUnits.has(kataRun)) unknown.push(kataRun);
      i += kataRun.length;
      continue;
    }
    const jaAllowedGlue = lexicon.grammarGlueTokens;
    if (jaAllowedGlue.has(ch)) {
      flushUnmappedHira();
      i += 1;
      continue;
    }
    unmappedHira += ch;
    i += 1;
  }
  flushUnmappedHira();

  return {
    ok: unknown.length === 0,
    unknownTokens: Array.from(new Set(unknown)),
    matchedWords: Array.from(new Set(matched)),
  };
}

/**
 * Kiểm tra câu có gắn với từ trọng tâm / chủ đề của bài hiện tại hay không.
 */
export function validateSentenceTopicRelevance(
  lang: GateLang,
  sentence: string,
  focusWords: ReadonlyArray<LexiconWordInput>,
  unitTaughtWords: ReadonlyArray<LexiconWordInput> = [],
): boolean {
  const clean = String(sentence ?? '').trim();
  if (!clean) return false;
  const checkPool = (words: ReadonlyArray<LexiconWordInput>): boolean => {
    if (lang === 'en') {
      const sentTokens = new Set(normalizeEnTokens(clean));
      const sentStems = new Set<string>(sentTokens);
      for (const tok of sentTokens) {
        for (const s of stemEnglishToken(tok)) sentStems.add(s);
      }
      return words.some((w) => {
        const wToks = normalizeEnTokens(String(w.text ?? ''));
        return wToks.length > 0 && wToks.some((wt) => sentStems.has(wt));
      });
    }
    if (lang === 'zh') {
      return words.some((w) => {
        const h = String(w.hanzi ?? w.text ?? '').trim();
        return h.length > 0 && clean.includes(h);
      });
    }
    return words.some((w) => {
      const t = String(w.text ?? '').trim();
      const r = String(w.reading ?? '').trim();
      if (t && clean.includes(t)) return true;
      if (r && clean.includes(r)) return true;
      // Kiểm tra gốc động từ/tính từ (ví dụ 行く -> 行, 食べる -> 食べ)
      if (t.length >= 2 && clean.includes(t.slice(0, -1))) return true;
      return false;
    });
  };
  if (checkPool(focusWords)) return true;
  if (unitTaughtWords.length > 0 && checkPool(unitTaughtWords)) return true;
  return false;
}

/**
 * Kiểm tra MỌI thẻ trong `bankTiles` (gồm cả đáp án & thẻ nhiễu) đều thuộc `taught_set`.
 */
export function validateBankTilesAgainstTaught(
  lang: GateLang,
  bankTiles: readonly string[],
  lexicon: TaughtLexicon,
): { ok: boolean; unknownTiles: string[] } {
  const unknownTiles: string[] = [];
  for (const rawTile of bankTiles) {
    const tile = String(rawTile ?? '').trim();
    if (!tile) continue;
    const res = validateSentenceAgainstTaught(lang, tile, lexicon);
    if (!res.ok) {
      unknownTiles.push(`${tile}(${res.unknownTokens.join(',')})`);
    }
  }
  return { ok: unknownTiles.length === 0, unknownTiles };
}

/**
 * Rút thẻ nhiễu tiếng Việt CHỈ TỪ `meaningVi` của các từ ĐÃ DẠY trong `allowedWords` (cấm danh sách cứng ngoài bài).
 */
export function buildTaughtViDistractors(
  allowedWords: ReadonlyArray<{ meaningVi?: string }>,
  excludeViTokens: ReadonlySet<string>,
  seed: number,
  count = 3,
): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();
  for (const w of allowedWords) {
    const raw = String(w.meaningVi ?? '').trim();
    if (!raw) continue;
    const primary = raw.split('(')[0].split(/[,/;]/)[0]?.trim() ?? '';
    if (!primary) continue;
    const toks = primary
      .toLowerCase()
      .replace(/[.,!?;:"'“”‘’()—–]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
    for (const t of toks) {
      if (excludeViTokens.has(t) || seen.has(t)) continue;
      seen.add(t);
      candidates.push(t);
    }
  }
  if (candidates.length <= count) return candidates;
  const out: string[] = [];
  let s = Math.abs(seed) || 1;
  const pool = [...candidates];
  while (out.length < count && pool.length > 0) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const idx = s % pool.length;
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export interface CurriculumSentenceCandidate {
  target: string;
  reading?: string;
  pinyin?: string;
  vi: string;
  audio?: string;
  sourceWord?: LexiconWordInput;
  tier: 1 | 2 | 3;
}

function splitCandidateTokenCount(lang: GateLang, s: string): number {
  if (lang === 'en') return s.replace(/[.,!?;:"“”]/g, '').trim().split(/\s+/).filter(Boolean).length;
  return s.replace(/[。、！？「」『』・.,!?\s\u3000]/g, '').length;
}

type InferredPos = 'pronoun' | 'greeting' | 'verb' | 'adj' | 'adv' | 'person' | 'time' | 'uncountable' | 'phrase' | 'noun';

function cleanPrimaryMeaningVi(raw?: string): string {
  return String(raw ?? '')
    .split('(')[0]
    .split(/[;；]/)[0]
    .split(/[,/]/)[0]
    .trim();
}

function capitalizeEn(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function enArticleFor(noun: string): 'a' | 'an' {
  const low = noun.trim().toLowerCase();
  if (/^(honest|hour|heir|honor|honour)/.test(low)) return 'an';
  if (/^(uni|use|eur|one|once)/.test(low)) return 'a';
  return /^[aeiou]/.test(low) ? 'an' : 'a';
}

const EN_PRONOUN_WORDS = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'themselves',
  'nobody', 'no one', 'someone', 'somebody', 'everyone', 'everybody', 'anyone', 'anybody',
  'nothing', 'something', 'everything', 'anything', 'both', 'each', 'either', 'neither', 'none', 'all', 'others', 'another',
]);

const EN_GREETING_PHRASES = new Set([
  'hello', 'hi', 'hey', 'goodbye', 'bye', 'good morning', 'good afternoon', 'good evening', 'good night',
  'thank you', 'thanks', 'sorry', 'excuse me', 'please', 'welcome', 'you are welcome',
  'nice to meet you', 'how are you', 'see you', 'see you later', 'see you soon', 'take care',
  'no problem', 'of course', 'cheers', 'congratulations', 'bless you', 'pardon me',
]);

const EN_PERSON_NOUNS = new Set([
  'friend', 'neighbor', 'neighbour', 'teacher', 'student', 'doctor', 'nurse', 'driver', 'chef', 'waiter',
  'boss', 'manager', 'colleague', 'coworker', 'partner', 'customer', 'client', 'guest', 'host', 'tourist',
  'guide', 'mother', 'father', 'mom', 'dad', 'sister', 'brother', 'child', 'kid', 'baby', 'son', 'daughter',
  'husband', 'wife', 'parent', 'grandma', 'grandpa', 'person', 'man', 'woman', 'boy', 'girl', 'member',
  'speaker', 'leader', 'stakeholder', 'expert', 'clerk', 'passenger', 'patient', 'citizen', 'artist', 'author',
  'engineer', 'designer', 'developer', 'scientist', 'researcher', 'volunteer', 'worker', 'employee', 'mentor',
  'coach', 'tutor', 'intern', 'director', 'founder', 'owner', 'buyer', 'seller', 'visitor', 'stranger', 'roommate',
  'classmate', 'teammate', 'relative', 'cousin', 'uncle', 'aunt', 'dentist', 'pharmacist', 'officer', 'pilot',
  'singer', 'actor', 'writer', 'reporter', 'lawyer', 'accountant', 'architect', 'chef', 'barista', 'cashier',
]);

const EN_UNCOUNTABLE_NOUNS = new Set([
  'water', 'tea', 'coffee', 'milk', 'juice', 'rice', 'bread', 'food', 'fruit', 'meat', 'fish', 'soup',
  'sugar', 'salt', 'butter', 'cheese', 'honey', 'oil', 'money', 'cash', 'time', 'work', 'music', 'news',
  'weather', 'rain', 'snow', 'wind', 'air', 'sunshine', 'traffic', 'luggage', 'baggage', 'information',
  'advice', 'help', 'feedback', 'data', 'research', 'evidence', 'experience', 'knowledge', 'health',
  'safety', 'energy', 'power', 'progress', 'growth', 'success', 'peace', 'love', 'fun', 'luck', 'space',
  'paper', 'glass', 'wood', 'plastic', 'metal', 'equipment', 'furniture', 'software', 'hardware', 'homework',
  'practice', 'etiquette', 'privacy', 'security', 'trust', 'support', 'service', 'quality', 'value', 'stress',
  'sleep', 'rest', 'exercise', 'breakfast', 'lunch', 'dinner', 'culture', 'history', 'art', 'science',
  'nature', 'environment', 'climate', 'pollution', 'waste', 'electricity', 'internet', 'wifi', 'access',
  'attention', 'patience', 'confidence', 'respect', 'kindness', 'honesty', 'courage', 'freedom', 'justice',
  'beauty', 'innovation', 'sustainability', 'communication', 'collaboration', 'leadership', 'creativity',
  'efficiency', 'productivity', 'flexibility', 'diversity', 'empathy', 'integrity', 'clarity', 'focus',
  'balance', 'comfort', 'convenience', 'hospitality', 'transport', 'transportation', 'accommodation',
  'english', 'chinese', 'japanese', 'vietnamese', 'grammar', 'vocabulary', 'pronunciation', 'fluency',
]);

const EN_ADV_WORDS = new Set([
  'here', 'there', 'now', 'today', 'tomorrow', 'yesterday', 'always', 'often', 'sometimes', 'never',
  'soon', 'early', 'late', 'already', 'still', 'again', 'together', 'well', 'slowly', 'carefully',
  'quickly', 'quietly', 'loudly', 'clearly', 'really', 'very', 'too', 'also', 'just', 'only', 'maybe',
  'perhaps', 'actually', 'especially', 'finally', 'usually', 'recently', 'immediately', 'directly',
  'politely', 'honestly', 'simply', 'easily', 'safely', 'happily', 'smoothly', 'regularly', 'daily',
  'weekly', 'monthly', 'yearly', 'abroad', 'nearby', 'inside', 'outside', 'upstairs', 'downstairs',
  'forward', 'backward', 'ahead', 'away', 'back', 'ever', 'forever', 'almost', 'nearly', 'quite', 'rather',
]);

const EN_COMMON_VERBS = new Set([
  'speak', 'talk', 'say', 'tell', 'eat', 'drink', 'go', 'come', 'walk', 'run', 'read', 'write', 'study',
  'learn', 'work', 'listen', 'watch', 'look', 'see', 'hear', 'buy', 'sell', 'open', 'close', 'send', 'call',
  'help', 'know', 'understand', 'think', 'like', 'want', 'need', 'use', 'choose', 'keep', 'find', 'ask',
  'answer', 'wait', 'sleep', 'wake', 'cook', 'wash', 'clean', 'smile', 'laugh', 'cry', 'sing', 'dance',
  'swim', 'fly', 'drive', 'book', 'order', 'pay', 'borrow', 'lend', 'give', 'take', 'start', 'begin',
  'finish', 'end', 'stop', 'continue', 'change', 'improve', 'explain', 'clarify', 'agree', 'disagree',
  'negotiate', 'compromise', 'check', 'confirm', 'prepare', 'join', 'organize', 'register', 'cancel',
  'move', 'bring', 'carry', 'visit', 'live', 'stay', 'sit', 'stand', 'wear', 'leave', 'enter', 'forget',
  'remember', 'love', 'hope', 'invite', 'meet', 'greet', 'rest', 'exercise', 'share', 'save', 'spend',
  'plan', 'decide', 'compare', 'recommend', 'suggest', 'apologize', 'appreciate', 'try', 'play', 'make',
  'get', 'put', 'turn', 'hold', 'pass', 'show', 'teach', 'practice', 'review', 'repeat', 'translate',
  'pronounce', 'spell', 'count', 'measure', 'build', 'create', 'design', 'develop', 'test', 'fix', 'solve',
  'manage', 'lead', 'support', 'protect', 'reduce', 'increase', 'grow', 'adapt', 'connect', 'communicate',
  'collaborate', 'present', 'discuss', 'debate', 'summarize', 'analyze', 'evaluate', 'verify', 'update',
  'schedule', 'reschedule', 'deliver', 'ship', 'return', 'exchange', 'refund', 'reserve', 'check in',
  'check out', 'turn left', 'turn right', 'go straight', 'wake up', 'get up', 'sit down', 'stand up',
  'come in', 'go out', 'look up', 'pick up', 'give up', 'find out', 'carry on', 'sign up', 'log in',
]);

const EN_COMMON_ADJS = new Set([
  'delicious', 'hungry', 'thirsty', 'sunny', 'rainy', 'cloudy', 'windy', 'cold', 'hot', 'warm', 'cool',
  'healthy', 'happy', 'sad', 'tired', 'busy', 'ready', 'nice', 'fine', 'good', 'bad', 'great', 'wonderful',
  'amazing', 'awesome', 'excellent', 'perfect', 'big', 'small', 'large', 'little', 'tall', 'short', 'long',
  'wide', 'narrow', 'new', 'old', 'young', 'fresh', 'clean', 'dirty', 'quiet', 'loud', 'noisy', 'safe',
  'dangerous', 'cheap', 'expensive', 'free', 'fast', 'quick', 'slow', 'easy', 'hard', 'difficult', 'simple',
  'complex', 'clear', 'important', 'useful', 'helpful', 'friendly', 'kind', 'polite', 'rude', 'honest',
  'curious', 'sincere', 'careful', 'proud', 'nervous', 'calm', 'excited', 'worried', 'glad', 'sorry', 'sick',
  'strong', 'weak', 'light', 'heavy', 'sweet', 'spicy', 'salty', 'sour', 'bitter', 'bright', 'dark', 'soft',
  'smooth', 'rough', 'dry', 'wet', 'full', 'empty', 'open', 'closed', 'near', 'far', 'close', 'early', 'late',
  'sure', 'true', 'false', 'right', 'wrong', 'fair', 'equal', 'real', 'local', 'global', 'modern', 'ancient',
  'traditional', 'popular', 'common', 'rare', 'special', 'unique', 'main', 'major', 'minor', 'direct',
  'public', 'private', 'digital', 'online', 'offline', 'remote', 'flexible', 'stable', 'reliable', 'accurate',
  'efficient', 'effective', 'practical', 'logical', 'reasonable', 'comfortable', 'convenient', 'memorable',
  'sustainable', 'renewable', 'straight', 'beautiful', 'lovely', 'pretty', 'handsome', 'cute', 'smart',
  'clever', 'brave', 'patient', 'active', 'creative', 'positive', 'negative', 'professional', 'natural',
  'normal', 'usual', 'regular', 'similar', 'different', 'same', 'familiar', 'available', 'possible', 'necessary',
  'essential', 'crucial', 'relevant', 'appropriate', 'specific', 'general', 'global', 'cultural', 'social',
  'economic', 'financial', 'technical', 'scientific', 'environmental', 'medical', 'legal', 'formal', 'informal',
]);

const VI_VERB_PREFIX_RE =
  /^(?:đi|đến|tới|về|ăn|uống|xem|nhìn|nghe|nói|đọc|viết|học|làm|mua|bán|mở|đóng|gửi|gọi|giúp|biết|hiểu|nghĩ|thích|muốn|cần|dùng|sử dụng|chọn|giữ|tìm|hỏi|trả lời|chờ|đợi|ngủ|thức|tắm|nấu|rửa|dọn|cười|khóc|hát|nhảy|bơi|bay|lái|đặt|giao|trả|mượn|cho|nhận|bắt đầu|kết thúc|tiếp tục|dừng|thay đổi|cải thiện|tiến bộ|thành lập|giải thích|làm rõ|đồng ý|phản đối|thảo luận|thương lượng|đàm phán|cân nhắc|kiểm tra|xác nhận|chuẩn bị|tham gia|tổ chức|đăng ký|hủy|đổi|chuyển|mang|đem|đưa|kéo|đẩy|cắt|xây|tạo|thăm|sống|ở|ngồi|đứng|nằm|mặc|đeo|cởi|rời|vào|ra|lên|xuống|quên|nhớ|yêu|ghét|sợ|lo|tin|hy vọng|chúc|mời|gặp|nghỉ|chia sẻ|tiết kiệm|chi tiêu|lên kế hoạch|quyết định|so sánh|giới thiệu|đề xuất|phát triển|tăng|giảm|đạt|hoàn thành|thực hiện|quản lý|hợp tác|liên hệ|báo cáo|phân tích|đánh giá|xử lý|giải quyết|duy trì|nâng cao|thúc đẩy|hỗ trợ|bảo vệ|đảm bảo|cung cấp|áp dụng|tuân thủ|kiểm soát|điều chỉnh|tối ưu|nghiên cứu|phát hiện|chứng minh|biểu thị|thể hiện|phản ánh|nhấn mạnh|đề cập|thông báo|chấp nhận|từ chối|đề nghị|yêu cầu|cho phép|cấm|tránh|tận dụng|phát huy|tiếp thu|tổng kết|triển khai|vận hành|phối hợp|kết nối|trao đổi|giao tiếp|ký|thanh toán|đầu tư|xuất khẩu|nhập khẩu|sản xuất|tiêu thụ|cạnh tranh|tuyển dụng|đào tạo|tăng ca|công tác|báo giá|vận chuyển|bảo hành|khiếu nại|bồi thường|rẽ|quẹo|bật|tắt|chụp|quay|vẽ|chơi|tập|luyện|ôn|dịch|phát âm|đếm|đo|tính|sửa|chữa|vá|dán|gấp|cầm|nắm|bỏ|để|lấy|xin|thuê|trả lại|gửi lại|nhắc|khuyên|khen|chê|trách|bảo|kể|tả|chỉ|dạy|hướng dẫn|tư vấn|phỏng vấn|thuyết trình|đứng dậy|ngồi xuống|đi bộ|chạy bộ)(?:\s|$)/i;

const VI_ADJ_PREFIX_RE =
  /^(?:vui|buồn|tốt|xấu|đẹp|xinh|to|lớn|nhỏ|bé|nhiều|ít|cao|thấp|dài|ngắn|nhanh|chậm|nóng|lạnh|ấm|mát|ngon|ngọt|cay|mặn|nhạt|chua|đắng|thanh đạm|đắt|rẻ|gần|xa|mới|cũ|bận|rảnh|mệt|khỏe|đói|khát|sạch|bẩn|yên tĩnh|ồn|an toàn|nguy hiểm|dễ|khó|quan trọng|chủ yếu|chính|rõ ràng|đơn giản|phức tạp|tuyệt|hay|giỏi|thông minh|chăm chỉ|nhiệt tình|thân thiện|lịch sự|trung thực|chân thành|cẩn thận|tự tin|lo lắng|căng thẳng|thoải mái|thuận tiện|tiện lợi|phổ biến|đặc biệt|công bằng|hợp lý|ổn định|hiệu quả|chính xác|kịp thời|tích cực|tiêu cực|chuyên nghiệp|tự nhiên|tươi|sáng|tối|đỏ|trắng|đen|xanh|vàng|tím|hồng|nâu|xám|nhẹ|nặng|cứng|mềm|khô|ướt|đầy|trống|rộng|hẹp|sâu|nông|dày|mỏng|trẻ|già|mạnh|yếu|đúng|sai|thật|giả|hài lòng|thú vị|nhàm chán|đáng nhớ|bền vững|tái tạo|thẳng|quen thuộc|có sẵn|cần thiết|phù hợp|tương tự|khác nhau|giống nhau|nghiêm túc|nghiêm ngặt|linh hoạt|minh bạch|đầy đủ|nổi bật|rõ rệt|then chốt|cơ bản|bình thường|ổn|sẵn sàng|may mắn|hạnh phúc|bình an|tự hào|ngại|xấu hổ|tò mò|kiên nhẫn|năng động|sáng tạo|lạc quan|thực tế|chính thức|thân mật)(?:\s|$)/i;

function inferWordPos(lang: GateLang, w: LexiconWordInput): InferredPos {
  const rawPos = String(w.partOfSpeech ?? w.pos ?? '').trim().toLowerCase();
  const rawText = String(lang === 'zh' ? w.hanzi ?? w.text ?? '' : w.text ?? '').trim();
  const lowText = rawText.toLowerCase();
  const vi = cleanPrimaryMeaningVi(w.meaningVi).toLowerCase();

  if (lang === 'en') {
    if (EN_GREETING_PHRASES.has(lowText)) return 'greeting';
    if (EN_PRONOUN_WORDS.has(lowText)) return 'pronoun';
    if (rawPos === 'pronoun' || rawPos === 'pron') return 'pronoun';
    if (/^(?:住院|打针|退货|改签|预订|报名|包装|确认|发货|收货|签收|付款|退款|换货|维修|投诉|反馈|咨询|预约|挂号|体检|复查|吃药|手术|出院|转机|登机|值机|托运|安检|通关|换乘|买票|检票|取票|点菜|结账|打包|外卖|排队|拼单|砍价|打折|促销|签约|洽谈|报价|询价|采购|验收|交付|结算|报销|审批|汇报|总结|复盘|培训|招聘|面试|入职|离职|调岗|晋升|加班|请假|出差|开会|讨论|协商|合作|沟通|联系|通知|安排|计划|执行|落实|推进|跟进|协调|配合|支持|解决|处理|优化|改进|提升|扩大|缩小|增加|减少|降低|提高|控制|管理|监督|评估|分析|统计|预测|规划|设计|开发|测试|上线|维护|升级|更新|备份|恢复|导出|导入|登录|注册|注销|绑定|解绑|验证|授权|加密|解密|同步|分享|转发|评论|点赞|收藏|关注|取消|搜索|筛选|排序|对比|选择|提交|保存|删除|修改|编辑|撤销|重做|打印|扫描|复印|拍照|录像|录音|播放|暂停|停止|快进|倒退|静音|调大|调小)$/.test(rawText)) {
      return 'verb';
    }
    if (rawPos === 'verb' || rawPos === 'v') return 'verb';
    if (rawPos === 'adj' || rawPos === 'adjective') return 'adj';
    if (rawPos === 'adv' || rawPos === 'adverb') return 'adv';
    if (rawPos === 'phrase' || rawPos === 'interj' || rawPos === 'expression') return 'phrase';
    if (EN_ADV_WORDS.has(lowText)) return 'adv';
    if (EN_COMMON_VERBS.has(lowText)) return 'verb';
    if (EN_COMMON_ADJS.has(lowText)) return 'adj';
    if (EN_PERSON_NOUNS.has(lowText)) return 'person';
    if (EN_UNCOUNTABLE_NOUNS.has(lowText)) return 'uncountable';
    if (lowText.includes(' ')) {
      if (/^(?:good|thank|excuse|nice|see|how|no|of|take|you)\b/.test(lowText)) return 'greeting';
      if (VI_VERB_PREFIX_RE.test(vi)) return 'verb';
      if (VI_ADJ_PREFIX_RE.test(vi)) return 'adj';
      return 'phrase';
    }
    if (VI_VERB_PREFIX_RE.test(vi)) return 'verb';
    if (VI_ADJ_PREFIX_RE.test(vi)) return 'adj';
    if (/(?:ful|less|ous|ive|able|ible|ic)$/.test(lowText) && !/(?:topic|music|clinic|public|picnic|traffic|plastic|magic|fabric|garlic|tunic|attic|critic|comic|table|cable|apple|vegetable|example|sample|couple|people|article|vehicle|circle|bicycle|bottle|kettle|title|castle|whistle|muscle|puzzle|noodle|needle|candle|handle|bundle|saddle|paddle|riddle|middle)$/.test(lowText)) {
      return 'adj';
    }
    return 'noun';
  }

  if (lang === 'zh') {
    if (/^(?:我|你|您|他|她|它|我们|你们|他们|她们|大家|自己|别人|人家|各位|咱们)$/.test(rawText)) return 'pronoun';
    if (/^(?:你好|您好|谢谢|不客气|对不起|没关系|再见|早安|晚安|早上好|下午好|晚上好|请进|请坐|欢迎|好的|当然|太好了|辛苦了|拜托|打扰了|不好意思|加油|保重|恭喜)$/.test(rawText)) {
      return 'greeting';
    }
    if (/^(?:今天|明天|昨天|上午|下午|晚上|早上|中午|现在|刚才|以前|以后|时候|时间|星期|周末|今年|去年|明年|每天|每年|月份|小时|分钟|清晨|傍晚|深夜|平时|最近|目前|将来|未来)$/.test(rawText)) {
      return 'time';
    }
    if (/^(?:老师|学生|朋友|同学|同事|家人|爸爸|妈妈|哥哥|姐姐|弟弟|妹妹|儿子|女儿|丈夫|妻子|医生|护士|司机|老板|经理|客户|客人|邻居|中国人|越南人|外国人|员工|领导|专家|顾问|代表|律师|记者|工程师|设计师|程序员|教授|校长|服务员|导游|乘客|病人|伙伴|团队|家长|孩子|小朋友|老人|先生|小姐|女士|师傅|大夫|主任|总裁|总监|主管|助理|秘书|实习生|志愿者|房东|租客|顾客|消费者|供应商|合作伙伴)$/.test(rawText)) {
      return 'person';
    }
    if (rawPos === 'pronoun' || rawPos === 'pron') return 'pronoun';
    if (/^(?:住院|打针|退货|改签|预订|报名|包装|确认|发货|收货|签收|付款|退款|换货|维修|投诉|反馈|咨询|预约|挂号|体检|复查|吃药|手术|出院|转机|登机|值机|托运|安检|通关|换乘|买票|检票|取票|点菜|结账|打包|外卖|排队|拼单|砍价|打折|促销|签约|洽谈|报价|询价|采购|验收|交付|结算|报销|审批|汇报|总结|复盘|培训|招聘|面试|入职|离职|调岗|晋升|加班|请假|出差|开会|讨论|协商|合作|沟通|联系|通知|安排|计划|执行|落实|推进|跟进|协调|配合|支持|解决|处理|优化|改进|提升|扩大|缩小|增加|减少|降低|提高|控制|管理|监督|评估|分析|统计|预测|规划|设计|开发|测试|上线|维护|升级|更新|备份|恢复|导出|导入|登录|注册|注销|绑定|解绑|验证|授权|加密|解密|同步|分享|转发|评论|点赞|收藏|关注|取消|搜索|筛选|排序|对比|选择|提交|保存|删除|修改|编辑|撤销|重做|打印|扫描|复印|拍照|录像|录音|播放|暂停|停止|快进|倒退|静音|调大|调小)$/.test(rawText)) {
      return 'verb';
    }
    if (rawPos === 'verb' || rawPos === 'v') return 'verb';
    if (rawPos === 'adj' || rawPos === 'adjective') return 'adj';
    if (rawPos === 'adv' || rawPos === 'adverb') return 'adv';
    if (/^(?:高兴|开心|快乐|漂亮|好吃|好喝|好看|好听|舒服|方便|容易|简单|困难|重要|主要|清淡|便宜|贵|忙|累|饿|渴|冷|热|大|小|多|少|高|矮|长|短|快|慢|新|旧|远|近|早|晚|好|坏|对|错|真|假|甜|辣|酸|咸|苦|新鲜|干净|安静|安全|聪明|认真|热情|友好|礼貌|客气|满意|担心|紧张|清楚|明白|熟悉|合适|正常|稳定|顺利|有效|准确|专业|积极|主动|优秀|丰富|复杂|严格|谨慎|灵活|透明|公平|合理|完整|充分|突出|明显|显著|关键|基本|一般|普通|特别|特殊|相同|不同|一致|相似|相反|彻底|全面|深入|广泛|轻松|愉快|幸福|健康|平安|幸运|精彩|有趣|无聊|可惜|难过|生气|害怕|惊讶|好奇|温暖|凉快|暖和|热闹|安静|整洁|宽敞|明亮|柔和|清新|美味|香|脆|嫩|软|硬|轻|重|满|空|干|湿|胖|瘦|美|丑|棒|厉害|耐心|细心|粗心|诚实|勇敢|谦虚|骄傲|自信|独立|坚强|乐观|善良|温柔|大方|热情|害羞|孤单|寂寞|着急|失望|后悔|感动|激动|兴奋|骄傲|遗憾|抱歉|客气|麻烦|危险|紧急|珍贵|昂贵|划算|实用|耐用|环保|节能|高效|便捷|舒适|温馨|浪漫|经典|时尚|流行|传统|现代|正式|随便|自由|平等|公正|客观|主观|具体|抽象|明确|模糊|合理|合法|合规|及时|按时|提前|推迟)$/.test(rawText)) {
      return 'adj';
    }
    if (VI_VERB_PREFIX_RE.test(vi)) return 'verb';
    if (VI_ADJ_PREFIX_RE.test(vi)) return 'adj';
    if (/(?:人|师|员|生|长|家|者|手|工|友|客|主|哥|姐|弟|妹|爸|妈|爷|奶|叔|姨)$/.test(rawText) && rawText.length <= 4 && !/(?:国家|大家|天气|时间|空间|地方|东西|公司|问题|方法|结果|工作|生活|历史|文化|经济|社会|科学|技术|艺术|音乐|电影|电视|电脑|手机|网络|语言|文字|文章|句子|词语|汉字|拼音|声调|声母|韵母|语法|标准|流程|系统|平台|资源|数据|信息|资料|文件|合同|协议|方案|计划|项目|产品|服务|市场|价格|成本|利润|预算|资金|投资|风险|机会|优势|效率|质量|安全|健康|环境|气候|交通|旅游|酒店|餐厅|超市|医院|学校|银行|机场|车站|地铁|公交|出租车|图书馆|博物馆|公园|广场|办公室|会议室|客厅|卧室|厨房|洗手间|阳台上|手表|手套|手机|手工|手提包)$/.test(rawText)) {
      return 'person';
    }
    return 'noun';
  }

  // JA
  if (/^(?:おはよう|おはようございます|こんにちは|こんばんは|ありがとう|ありがとうございます|すみません|さようなら|はじめまして|よろしく|よろしくお願いします|いただきます|ごちそうさまでした|おやすみ|おやすみなさい|失礼します|お疲れ様|お疲れ様です|お元気ですか|ただいま|おかえり|いってきます|いってらっしゃい|どういたしまして|ごめんなさい)$/.test(rawText)) {
    return 'greeting';
  }
  if (/^(?:わたし|私|あなた|かれ|彼|かのじょ|彼女|わたしたち|私たち|みなさん|皆さん|ぼく|僕|じぶん|自分)$/.test(rawText)) {
    return 'pronoun';
  }
  if (/^(?:先生|学生|友達|ともだち|家族|かぞく|父|母|兄|姉|弟|妹|医者|いしゃ|看護師|運転手|店員|お客さん|上司|部下|同僚|社長|部長|課長|社員|担当者|通訳者|案内人|ガイド|日本人|ベトナム人|外国人|人|ひと|子ども|子供|大人|男の人|女の人|彼氏|彼女|夫|妻|両親|祖父|祖母)$/.test(rawText)) {
    return 'person';
  }
  if (rawPos === 'verb' || rawPos === 'v') return 'verb';
  if (rawPos === 'adj' || rawPos === 'adjective') return 'adj';
  if (rawPos === 'adv' || rawPos === 'adverb') return 'adv';
  if (rawText.endsWith('する') || rawText.endsWith('ます') || rawText.endsWith('ません')) return 'verb';
  if (VI_VERB_PREFIX_RE.test(vi) && /[うくぐすつぬぶむる]$/.test(rawText)) return 'verb';
  if (VI_ADJ_PREFIX_RE.test(vi)) return 'adj';
  if (/い$/.test(rawText) && rawText.length >= 2 && !/(?:きれい|嫌い|きらい|有名|ゆうめい|たい|かい|さい|ない|まい|らい|わい|はい|ばい|ぱい|がい|ざい|だい|あい|おい|えい|うい)$/.test(rawText)) {
    return 'adj';
  }
  return 'noun';
}

function conjugateJaPolite(text: string, reading: string): { text: string; reading: string } | null {
  if (text.endsWith('ます') || text.endsWith('ません')) return { text, reading };
  if (text.endsWith('する')) {
    return {
      text: `${text.slice(0, -2)}します`,
      reading: reading.endsWith('する') ? `${reading.slice(0, -2)}します` : `${reading}します`,
    };
  }
  if (text === '行く' || text === 'いく') return { text: text.slice(0, -1) + 'きます', reading: 'いきます' };
  if (text === '来る' || text === 'くる') return { text: text === '来る' ? '来ます' : 'きます', reading: 'きます' };
  if (text === '帰る' || text === 'かえる') return { text: text.slice(0, -1) + 'ります', reading: 'かえります' };
  // Ichidan common endings (-える / -いる / -せる / -める / -ける / -べる / -ねる / -てる / -でる / -れる / -みる)
  if (/[えけせてねへめれげぜでべぺいきしちにひみりぎじぢびぴ]る$/.test(reading)) {
    return {
      text: `${text.slice(0, -1)}ます`,
      reading: reading.endsWith('る') ? `${reading.slice(0, -1)}ます` : reading,
    };
  }
  const godanMap: Record<string, string> = {
    'う': 'い', 'く': 'き', 'ぐ': 'ぎ', 'す': 'し', 'つ': 'ち', 'ぬ': 'に', 'ぶ': 'び', 'む': 'み', 'る': 'り',
  };
  const lastT = text.slice(-1);
  const lastR = reading.slice(-1);
  if (godanMap[lastT]) {
    return {
      text: `${text.slice(0, -1)}${godanMap[lastT]}ます`,
      reading: godanMap[lastR] ? `${reading.slice(0, -1)}${godanMap[lastR]}ます` : reading,
    };
  }
  return null;
}

/**
 * Tầng 3: Tự ghép 1 câu tự nhiên, đúng ngữ pháp theo TỪ LOẠI (POS-aware), gắn sát chủ đề bài
 * từ 100% từ ĐÃ DẠY khi Tầng 1 và Tầng 2 chưa có câu sẵn nào vượt qua bộ lọc từ chưa dạy.
 */
function composeSafeCurriculumSentence(params: {
  lang: GateLang;
  focusWords: ReadonlyArray<LexiconWordInput>;
  allowedWords: ReadonlyArray<LexiconWordInput>;
  lexicon: TaughtLexicon;
  excludeTargets: ReadonlySet<string>;
  maxTokens: number;
  seed: number;
}): CurriculumSentenceCandidate | null {
  const { lang, focusWords, allowedWords, lexicon, excludeTargets, maxTokens, seed } = params;
  const candidates: CurriculumSentenceCandidate[] = [];
  const primaryFocus = focusWords.filter(Boolean);
  const allPool = [...primaryFocus, ...allowedWords];
  const focusTextSet = new Set(
    primaryFocus
      .map((w) => String(w.text ?? w.hanzi ?? '').trim().toLowerCase())
      .filter(Boolean),
  );

  const tryPush = (target: string, vi: string, reading?: string, pinyin?: string, sourceWord?: LexiconWordInput) => {
    const cleanTarget = target.trim();
    if (!cleanTarget || excludeTargets.has(cleanTarget.toLowerCase())) return;
    const tokCount = splitCandidateTokenCount(lang, cleanTarget);
    if (tokCount < 2 || tokCount > maxTokens) return;
    const chk = validateSentenceAgainstTaught(lang, cleanTarget, lexicon);
    if (!chk.ok) return;
    // Bắt buộc câu tự ghép Tầng 3 phải gắn trực tiếp với từ trọng tâm của bước hiện tại (`primaryFocus`)
    if (!validateSentenceTopicRelevance(lang, cleanTarget, primaryFocus, [])) return;
    candidates.push({ target: cleanTarget, vi, reading, pinyin, sourceWord, tier: 3 });
  };

  if (lang === 'en') {
    const byText = new Map<string, LexiconWordInput>();
    for (const w of allPool) {
      const k = String(w.text ?? '').trim().toLowerCase();
      if (k && !byText.has(k)) byText.set(k, w);
    }
    const findWord = (list: string[]) => list.map((k) => byText.get(k)).find(Boolean);

    // 1. Mẫu ghép chào hỏi / giao tiếp trực tiếp
    const greetPairs: Array<[string[], string, string]> = [
      [['good morning', 'thank you'], 'Good morning, thank you!', 'Chào buổi sáng, cảm ơn bạn!'],
      [['good evening', 'thank you'], 'Good evening, thank you!', 'Chào buổi tối, cảm ơn bạn!'],
      [['hello', 'good morning'], 'Hello, good morning!', 'Xin chào, chào buổi sáng!'],
      [['excuse me', 'goodbye'], 'Excuse me, goodbye!', 'Xin lỗi, tạm biệt!'],
      [['hello', 'goodbye'], 'Hello and goodbye!', 'Xin chào và tạm biệt!'],
      [['thank you', 'goodbye'], 'Thank you, goodbye!', 'Cảm ơn bạn, tạm biệt!'],
      [['hello', 'thank you'], 'Hello, thank you!', 'Xin chào, cảm ơn bạn!'],
      [['please', 'thank you'], 'Please and thank you!', 'Vui lòng và cảm ơn!'],
    ];
    for (const [keys, en, vi] of greetPairs) {
      if (keys.some((k) => focusTextSet.has(k)) && keys.every((k) => byText.has(k))) {
        const anchor = keys.map((k) => byText.get(k)).find((w) => w && focusTextSet.has(String(w.text ?? '').trim().toLowerCase())) ?? byText.get(keys[0]);
        tryPush(en, vi, undefined, undefined, anchor);
      }
    }

    const drinkOrFood = findWord(['coffee', 'tea', 'water', 'bread', 'rice', 'noodles', 'milk']);

    for (const fw of primaryFocus) {
      const t = String(fw.text ?? '').trim();
      if (!t) continue;
      const m = cleanPrimaryMeaningVi(fw.meaningVi).toLowerCase() || t;
      const pos = inferWordPos('en', fw);
      const lowT = t.toLowerCase();

      if (pos === 'greeting') {
        tryPush(`Hello, ${lowT}!`, `Xin chào, ${m}!`, undefined, undefined, fw);
        tryPush(`${capitalizeEn(t)}, please.`, `${capitalizeEn(m)}, làm ơn.`, undefined, undefined, fw);
        tryPush(`${capitalizeEn(t)}, thank you!`, `${capitalizeEn(m)}, cảm ơn bạn!`, undefined, undefined, fw);
        tryPush(`${capitalizeEn(t)}!`, `${capitalizeEn(m)}!`, undefined, undefined, fw);
        continue;
      }

      if (pos === 'pronoun') {
        if (/^(?:nobody|no one|someone|somebody|everyone|everybody|anyone|anybody)$/i.test(lowT)) {
          tryPush(`${capitalizeEn(t)} is here.`, `${capitalizeEn(m)} đang ở đây.`, undefined, undefined, fw);
          tryPush(`Is ${lowT} here?`, `Có ${m} ở đây không?`, undefined, undefined, fw);
        } else if (/^(?:nothing|something|everything|anything)$/i.test(lowT)) {
          tryPush(`${capitalizeEn(t)} is here.`, `${capitalizeEn(m)} ở đây.`, undefined, undefined, fw);
          tryPush(`We have ${lowT}.`, `Chúng tôi có ${m}.`, undefined, undefined, fw);
        } else if (lowT === 'i') {
          tryPush('I am here.', 'Tôi ở đây.', undefined, undefined, fw);
        } else if (lowT === 'you' || lowT === 'we' || lowT === 'they') {
          tryPush(`${capitalizeEn(t)} are here.`, `${capitalizeEn(m)} ở đây.`, undefined, undefined, fw);
        } else if (lowT === 'he' || lowT === 'she' || lowT === 'it') {
          tryPush(`${capitalizeEn(t)} is here.`, `${capitalizeEn(m)} ở đây.`, undefined, undefined, fw);
        } else {
          tryPush(`It is for ${lowT}.`, `Cái này dành cho ${m}.`, undefined, undefined, fw);
        }
        continue;
      }

      if (pos === 'adj') {
        const isHumanState =
          /^(?:hungry|thirsty|happy|sad|tired|busy|ready|fine|healthy|friendly|kind|polite|honest|curious|sincere|careful|proud|nervous|calm|excited|worried|glad|sorry|sick|patient|brave|active|positive|confident)$/i.test(
            lowT,
          );
        if (isHumanState) {
          tryPush(`I am ${lowT}.`, `Tôi ${m}.`, undefined, undefined, fw);
          tryPush(`I am very ${lowT}.`, `Tôi rất ${m}.`, undefined, undefined, fw);
          tryPush(`Are you ${lowT}?`, `Bạn có ${m} không?`, undefined, undefined, fw);
          tryPush(`She is ${lowT}.`, `Cô ấy ${m}.`, undefined, undefined, fw);
        } else {
          tryPush(`It is ${lowT}.`, `Nó ${m}.`, undefined, undefined, fw);
          tryPush(`It is very ${lowT}.`, `Nó rất ${m}.`, undefined, undefined, fw);
          tryPush(`This is ${lowT}.`, `Cái này ${m}.`, undefined, undefined, fw);
          tryPush(`Is it ${lowT}?`, `Nó có ${m} không?`, undefined, undefined, fw);
        }
        continue;
      }

      if (pos === 'verb') {
        tryPush(`Please ${lowT}.`, `Vui lòng ${m}.`, undefined, undefined, fw);
        tryPush(`We ${lowT} here.`, `Chúng tôi ${m} ở đây.`, undefined, undefined, fw);
        tryPush(`I ${lowT} here.`, `Tôi ${m} ở đây.`, undefined, undefined, fw);
        tryPush(`Can you ${lowT}?`, `Bạn có thể ${m} không?`, undefined, undefined, fw);
        tryPush(`Do you ${lowT}?`, `Bạn có ${m} không?`, undefined, undefined, fw);
        tryPush(`Let us ${lowT}.`, `Chúng ta hãy ${m}.`, undefined, undefined, fw);
        continue;
      }

      if (pos === 'adv') {
        if (/^(?:today|tomorrow|yesterday|soon|now|early|late)$/i.test(lowT)) {
          tryPush(`See you ${lowT}.`, `Hẹn gặp bạn ${m}.`, undefined, undefined, fw);
          tryPush(`We are ready ${lowT}.`, `Chúng tôi sẵn sàng ${m}.`, undefined, undefined, fw);
          tryPush(`It is ${lowT}.`, `Đó là ${m}.`, undefined, undefined, fw);
        } else if (/^(?:here|there|together|inside|outside|nearby|abroad)$/i.test(lowT)) {
          tryPush(`We are ${lowT}.`, `Chúng tôi ở ${m}.`, undefined, undefined, fw);
          tryPush(`Come ${lowT}, please.`, `Mời đến ${m}.`, undefined, undefined, fw);
        } else {
          tryPush(`Please go ${lowT}.`, `Xin hãy đi ${m}.`, undefined, undefined, fw);
          tryPush(`We work ${lowT}.`, `Chúng tôi làm việc ${m}.`, undefined, undefined, fw);
          tryPush(`It is ${lowT} good.`, `Nó ${m} tốt.`, undefined, undefined, fw);
        }
        continue;
      }

      if (pos === 'person') {
        tryPush(`She is my ${lowT}.`, `Cô ấy là ${m} của tôi.`, undefined, undefined, fw);
        tryPush(`He is my ${lowT}.`, `Anh ấy là ${m} của tôi.`, undefined, undefined, fw);
        tryPush(`This is my ${lowT}.`, `Đây là ${m} của tôi.`, undefined, undefined, fw);
        tryPush(`Where is the ${lowT}?`, `${capitalizeEn(m)} đang ở đâu?`, undefined, undefined, fw);
        continue;
      }

      if (pos === 'uncountable') {
        tryPush(`Here is ${lowT}.`, `Đây là ${m}.`, undefined, undefined, fw);
        tryPush(`I like ${lowT}.`, `Tôi thích ${m}.`, undefined, undefined, fw);
        tryPush(`We need ${lowT}.`, `Chúng tôi cần ${m}.`, undefined, undefined, fw);
        tryPush(`Where is the ${lowT}?`, `${capitalizeEn(m)} ở đâu vậy?`, undefined, undefined, fw);
        tryPush(`This is ${lowT}.`, `Đây là ${m}.`, undefined, undefined, fw);
        if (drinkOrFood && String(drinkOrFood.text ?? '').toLowerCase() !== lowT) {
          const dm = cleanPrimaryMeaningVi(drinkOrFood.meaningVi).toLowerCase();
          tryPush(`Here is ${drinkOrFood.text} and ${lowT}.`, `Đây là ${dm} và ${m}.`, undefined, undefined, fw);
        }
        continue;
      }

      if (pos === 'phrase') {
        tryPush(`Here is the ${lowT}.`, `Đây là ${m}.`, undefined, undefined, fw);
        tryPush(`We have ${lowT}.`, `Chúng tôi có ${m}.`, undefined, undefined, fw);
        tryPush(`I need ${lowT}.`, `Tôi cần ${m}.`, undefined, undefined, fw);
        continue;
      }

      // Countable noun (luôn có mạo từ a/an/my/the, tuyệt đối không viết "This is ticket.")
      const art = enArticleFor(lowT);
      const isPlural = /s$/.test(lowT) && !/(?:ss|us|is|news|bus|gas|plus|focus|status|campus|bonus|menu|glass|class|dress|address|business|progress|process|access|success|stress)$/.test(lowT);
      if (isPlural) {
        tryPush(`These are my ${lowT}.`, `Đây là ${m} của tôi.`, undefined, undefined, fw);
        tryPush(`Here are the ${lowT}.`, `Đây là ${m}.`, undefined, undefined, fw);
        tryPush(`I like ${lowT}.`, `Tôi thích ${m}.`, undefined, undefined, fw);
      } else {
        tryPush(`This is ${art} ${lowT}.`, `Đây là một ${m}.`, undefined, undefined, fw);
        tryPush(`Here is my ${lowT}.`, `Đây là ${m} của tôi.`, undefined, undefined, fw);
        tryPush(`Where is the ${lowT}?`, `${capitalizeEn(m)} ở đâu vậy?`, undefined, undefined, fw);
        tryPush(`I have ${art} ${lowT}.`, `Tôi có một ${m}.`, undefined, undefined, fw);
        tryPush(`This is my ${lowT}.`, `Đây là ${m} của tôi.`, undefined, undefined, fw);
      }
    }
  } else if (lang === 'ja') {
    const byText = new Map<string, LexiconWordInput>();
    for (const w of allPool) {
      const k = String(w.text ?? '').trim();
      if (k && !byText.has(k)) byText.set(k, w);
    }
    const nounPrior = allPool.find((w) => ['本', '日本語', '駅', '学校', '電車', '新幹線', '水', 'お茶'].includes(String(w.text ?? '').trim()));
    for (const fw of primaryFocus) {
      const t = String(fw.text ?? '').trim();
      if (!t) continue;
      const m = cleanPrimaryMeaningVi(fw.meaningVi).toLowerCase() || t;
      const r = String(fw.reading ?? t).trim();
      const pos = inferWordPos('ja', fw);

      if (pos === 'greeting') {
        tryPush(`${t}。`, `${capitalizeEn(m)}.`, `${r}。`, undefined, fw);
        tryPush(`はい、${t}。`, `Vâng, ${m}.`, `はい、${r}。`, undefined, fw);
        continue;
      }

      if (pos === 'pronoun') {
        tryPush(`${t}です。`, `Là ${m}.`, `${r}です。`, undefined, fw);
        tryPush(`${t}ですか。`, `Có phải ${m} không?`, `${r}ですか。`, undefined, fw);
        continue;
      }

      if (pos === 'verb') {
        if (t === '行く' || t === '来る' || t === '帰る') {
          const place = byText.get('駅') ?? nounPrior;
          const pT = String(place?.text ?? '').trim();
          const pR = String(place?.reading ?? pT).trim();
          const pM = cleanPrimaryMeaningVi(place?.meaningVi).toLowerCase();
          const stem = t === '行く' ? '行き' : t === '来る' ? '来' : '帰り';
          const rStem = t === '行く' ? 'いき' : t === '来る' ? 'き' : 'かえり';
          if (pT) {
            tryPush(`${pT}へ${stem}ます。`, `${capitalizeEn(m)} ${pM}.`, `${pR}へ${rStem}ます。`, undefined, fw);
          }
        }
        const conj = conjugateJaPolite(t, r);
        if (conj) {
          if (t === '読む' || t === '書く' || t === '勉強する') {
            const obj = byText.get('日本語') ?? byText.get('本') ?? nounPrior;
            if (obj?.text) {
              const oM = cleanPrimaryMeaningVi(obj.meaningVi).toLowerCase();
              tryPush(`${obj.text}を${conj.text}。`, `${capitalizeEn(m)} ${oM}.`, `${obj.reading ?? obj.text}を${conj.reading}。`, undefined, fw);
            }
          }
          tryPush(`${conj.text}。`, `${capitalizeEn(m)}.`, `${conj.reading}。`, undefined, fw);
          tryPush(`${conj.text}か。`, `Bạn có ${m} không?`, `${conj.reading}か。`, undefined, fw);
          tryPush(`わたしは${conj.text}。`, `Tôi ${m}.`, `わたしは${conj.reading}。`, undefined, fw);
        }
        continue;
      }

      if (pos === 'adj') {
        const cleanAdj = t.endsWith('な') && t.length > 2 ? t.slice(0, -1) : t;
        const cleanR = r.endsWith('な') && r.length > 2 ? r.slice(0, -1) : r;
        tryPush(`${cleanAdj}です。`, `Rất ${m}.`, `${cleanR}です。`, undefined, fw);
        tryPush(`${cleanAdj}ですか。`, `Có ${m} không?`, `${cleanR}ですか。`, undefined, fw);
        tryPush(`これは${cleanAdj}です。`, `Cái này ${m}.`, `これは${cleanR}です。`, undefined, fw);
        continue;
      }

      if (pos === 'person') {
        tryPush(`${t}ですか。`, `Có phải ${m} không?`, `${r}ですか。`, undefined, fw);
        tryPush(`${t}です。`, `Là ${m}.`, `${r}です。`, undefined, fw);
        tryPush(`わたしは${t}です。`, `Tôi là ${m}.`, `わたしは${r}です。`, undefined, fw);
        continue;
      }

      // Noun
      tryPush(`これは${t}です。`, `Đây là ${m}.`, `これは${r}です。`, undefined, fw);
      tryPush(`${t}ですか。`, `Có phải ${m} không?`, `${r}ですか。`, undefined, fw);
      tryPush(`${t}はどれですか。`, `${capitalizeEn(m)} là cái nào?`, `${r}はどれですか。`, undefined, fw);
    }
  } else {
    // ZH Tier 3: ghép câu tự nhiên đúng ngữ pháp theo TỪ LOẠI (tuyệt đối không còn "不是高兴", "不是大家", "是听到吗", "有成立吗")
    const hasZh = (ch: string) => lexicon.taughtHanziChars.has(ch) || lexicon.grammarGlueTokens.has(ch);
    const hasAllZh = (s: string) => Array.from(s).every((ch) => hasZh(ch));
    const ZH_FUNCTION_WORDS = new Set([
      '的', '了', '吗', '呢', '吧', '啊', '得', '地', '着', '过', '们',
      '很', '太', '更', '最', '真', '非常', '挺', '特别', '极其',
      '不', '没', '没有', '别', '是', '有', '在', '叫', '姓',
      '这', '那', '这里', '那里', '这儿', '那儿', '这些', '那些',
      '什么', '谁', '哪', '哪儿', '哪里', '几', '多少', '怎么', '怎么样', '为什么',
      '也', '都', '还', '再', '又', '就', '才', '只', '已经', '正在', '一起', '一共', '一定', '常常', '经常', '总是', '马上', '立刻', '刚', '刚才', '其实', '当然', '可能', '大概', '也许', '肯定', '几乎', '大约', '左右',
      '和', '跟', '与', '或', '或者', '还是', '但是', '可是', '不过', '因为', '所以', '如果', '要是', '虽然', '而且', '并且', '不仅', '然后', '接着', '于是', '因此', '然而', '否则', '无论', '不管', '只要', '只有', '即使', '既然',
      '对', '给', '从', '往', '向', '离', '把', '被', '比', '让', '替', '为', '为了', '关于', '按照', '通过', '根据', '除了', '连', '按', '照', '朝', '沿', '顺',
      '个', '本', '张', '位', '块', '件', '条', '只', '杯', '瓶', '碗', '双', '次', '遍', '下', '种', '套', '辆', '架', '台', '部', '支', '门', '首', '篇', '封', '棵', '朵', '座', '间', '层', '排', '行', '页', '段', '句', '些', '点儿', '一点儿', '一下', '毛', '分', '元', '斤', '公斤', '米', '公里',
    ]);

    for (const fw of primaryFocus) {
      const h = String(fw.hanzi ?? fw.text ?? '').trim();
      const py = String(fw.pinyin ?? '').trim();
      const m = cleanPrimaryMeaningVi(fw.meaningVi);
      if (!h) continue;

      if (ZH_FUNCTION_WORDS.has(h)) {
        if (h === '也' && hasZh('我') && hasZh('很') && hasZh('好')) {
          tryPush('我也很好。', 'Tôi cũng rất khỏe.', undefined, 'wǒ yě hěn hǎo.', fw);
        }
        if (h === '也' && hasZh('我') && hasZh('是')) {
          tryPush('我也是。', 'Tôi cũng vậy.', undefined, 'wǒ yě shì.', fw);
        }
        if (h === '们' && hasZh('我') && hasZh('很') && hasZh('好')) {
          tryPush('我们很好。', 'Chúng tôi rất khỏe.', undefined, 'wǒ men hěn hǎo.', fw);
        }
        if (h === '和' && hasZh('我') && hasZh('你')) {
          tryPush('我和你。', 'Tôi và bạn.', undefined, 'wǒ hé nǐ.', fw);
        }
        if (h === '都' && hasZh('我') && hasZh('们') && hasZh('很') && hasZh('好')) {
          tryPush('我们都很好。', 'Chúng tôi đều rất khỏe.', undefined, 'wǒ men dōu hěn hǎo.', fw);
        }
        if (h === '什么' && lexicon.taughtHanziChars.has('我') && lexicon.taughtHanziChars.has('叫')) {
          tryPush('我叫什么？', 'Tôi tên là gì?', undefined, 'wǒ jiào shén me?', fw);
        }
        if (h === '什么' && lexicon.taughtHanziChars.has('你') && lexicon.taughtHanziChars.has('叫')) {
          tryPush('你叫什么？', 'Bạn tên là gì?', undefined, 'nǐ jiào shén me?', fw);
        }
        if (h === '什么' && hasZh('是')) {
          tryPush('是什么？', 'Là cái gì?', undefined, 'shì shén me?', fw);
        }
        if (h === '什么' && hasZh('有')) {
          tryPush('有什么？', 'Có cái gì?', undefined, 'yǒu shén me?', fw);
        }
        if (h === '叫' && lexicon.taughtHanziChars.has('我') && lexicon.taughtHanziChars.has('什么')) {
          tryPush('我叫什么？', 'Tôi tên là gì?', undefined, 'wǒ jiào shén me?', fw);
        }
        if ((h === '是' || h === '的') && hasZh('我') && hasZh('是') && hasZh('的')) {
          tryPush('是我的。', 'Là của tôi.', undefined, 'shì wǒ de.', fw);
          if (hasZh('不')) tryPush('不是我的。', 'Không phải của tôi.', undefined, 'bú shì wǒ de.', fw);
          if (hasZh('吗')) tryPush('是我的吗？', 'Có phải của tôi không?', undefined, 'shì wǒ de ma?', fw);
        }
        continue;
      }

      const pos = inferWordPos('zh', fw);

      if (pos === 'pronoun') {
        if (h === '大家' || h === '各位') {
          if (hasZh('好')) tryPush(`${h}好！`, `Xin chào ${m.toLowerCase()}!`, undefined, `${py} hǎo!`, fw);
          if (hasZh('很') && hasZh('好')) tryPush(`${h}很好。`, `${m} rất khỏe.`, undefined, `${py} hěn hǎo.`, fw);
          if (hasAllZh('谢谢')) tryPush(`谢谢${h}！`, `Cảm ơn ${m.toLowerCase()}!`, undefined, `xiè xie ${py}!`, fw);
          if (hasZh('好') && hasZh('吗')) tryPush(`${h}好吗？`, `${m} khỏe không?`, undefined, `${py} hǎo ma?`, fw);
        } else {
          if (hasZh('很') && hasZh('好')) {
            tryPush(`${h}很好。`, `${m} rất khỏe.`, undefined, `${py} hěn hǎo.`, fw);
          }
          if (h === '我' && hasZh('是') && hasZh('的')) {
            tryPush('是我的。', 'Là của tôi.', undefined, 'shì wǒ de.', fw);
            if (hasZh('不')) tryPush('不是我的。', 'Không phải của tôi.', undefined, 'bú shì wǒ de.', fw);
            if (hasZh('吗')) tryPush('是我的吗？', 'Có phải của tôi không?', undefined, 'shì wǒ de ma?', fw);
          }
          if (lexicon.taughtHanziChars.has('谢') && h !== '我' && h !== '我们') {
            tryPush(`谢谢${h}！`, `Cảm ơn ${m.toLowerCase()}!`, undefined, `xiè xie ${py}!`, fw);
          }
          if (hasZh('好') && hasZh('吗') && (h === '你' || h === '您' || h === '你们')) {
            tryPush(`${h}好吗？`, `${m} khỏe không?`, undefined, `${py} hǎo ma?`, fw);
          }
        }
        continue;
      }

      if (pos === 'greeting') {
        if (h === '谢谢' && hasZh('你')) {
          tryPush('谢谢你！', 'Cảm ơn bạn!', undefined, 'xiè xie nǐ!', fw);
        }
        if (h === '你好' && hasZh('吗')) {
          tryPush('你好吗？', 'Bạn khỏe không?', undefined, 'nǐ hǎo ma?', fw);
        }
        if (hasAllZh('你好') && h !== '你好') {
          tryPush(`你好，${h}！`, `Xin chào, ${m.toLowerCase()}!`, undefined, `nǐ hǎo, ${py}!`, fw);
        }
        if (hasAllZh('谢谢') && h !== '谢谢') {
          tryPush(`${h}，谢谢！`, `${m}, cảm ơn!`, undefined, `${py}, xiè xie!`, fw);
        }
        tryPush(`${h}！`, `${m}!`, undefined, `${py}!`, fw);
        continue;
      }

      if (pos === 'adj') {
        const isPersonFeeling = /^(?:高兴|开心|快乐|忙|累|饿|渴|满意|担心|紧张|舒服|健康|友好|认真|客气|冷静|自信|勇敢|乐观|难过|生气|害怕|好奇|热情|耐心|礼貌)$/.test(h);
        const isSuperlative = /^(?:最|极其|非常|绝对|完全)/.test(h);
        if (isPersonFeeling && hasZh('我') && hasZh('很') && !isSuperlative) {
          tryPush(`我很${h}。`, `Tôi rất ${m.toLowerCase()}.`, undefined, `wǒ hěn ${py}.`, fw);
        }
        if (hasZh('很') && !isSuperlative) {
          tryPush(`很${h}。`, `Rất ${m.toLowerCase()}.`, undefined, `hěn ${py}.`, fw);
        }
        if (hasZh('很') && hasZh('吗') && !isSuperlative) {
          tryPush(`很${h}吗？`, `Có rất ${m.toLowerCase()} không?`, undefined, `hěn ${py} ma?`, fw);
        }
        if (hasZh('是') && hasZh('吗') && isSuperlative) {
          tryPush(`是${h}吗？`, `Có phải ${m.toLowerCase()} không?`, undefined, `shì ${py} ma?`, fw);
        }
        if (hasZh('不')) {
          tryPush(`不${h}。`, `Không ${m.toLowerCase()}.`, undefined, `bù ${py}.`, fw);
        }
        if (hasZh('吗')) {
          tryPush(`${h}吗？`, `Có ${m.toLowerCase()} không?`, undefined, `${py} ma?`, fw);
        }
        if (hasAllZh('这很')) {
          tryPush(`这很${h}。`, `Cái này rất ${m.toLowerCase()}.`, undefined, `zhè hěn ${py}.`, fw);
        }
        continue;
      }

      if (pos === 'verb') {
        if (hasZh('我')) {
          tryPush(`我${h}。`, `Tôi ${m.toLowerCase()}.`, undefined, `wǒ ${py}.`, fw);
        }
        if (hasAllZh('我们')) {
          tryPush(`我们${h}。`, `Chúng tôi ${m.toLowerCase()}.`, undefined, `wǒ men ${py}.`, fw);
        }
        if (hasZh('你') && hasZh('吗')) {
          tryPush(`你${h}吗？`, `Bạn có ${m.toLowerCase()} không?`, undefined, `nǐ ${py} ma?`, fw);
        }
        if (hasZh('请')) {
          tryPush(`请${h}。`, `Xin hãy ${m.toLowerCase()}.`, undefined, `qǐng ${py}.`, fw);
        }
        if (hasZh('我') && hasZh('不')) {
          tryPush(`我不${h}。`, `Tôi không ${m.toLowerCase()}.`, undefined, `wǒ bù ${py}.`, fw);
        }
        if (hasZh('要') && hasZh('吗')) {
          tryPush(`要${h}吗？`, `Có muốn ${m.toLowerCase()} không?`, undefined, `yào ${py} ma?`, fw);
        }
        if (hasZh('不')) {
          tryPush(`不${h}。`, `Không ${m.toLowerCase()}.`, undefined, `bù ${py}.`, fw);
        }
        if (hasZh('吗')) {
          tryPush(`${h}吗？`, `Có ${m.toLowerCase()} không?`, undefined, `${py} ma?`, fw);
        }
        continue;
      }

      if (pos === 'person') {
        if (hasZh('我') && hasZh('是')) {
          tryPush(`我是${h}。`, `Tôi là ${m.toLowerCase()}.`, undefined, `wǒ shì ${py}.`, fw);
        }
        if (hasAllZh('你好')) {
          tryPush(`你好，${h}！`, `Xin chào, ${m.toLowerCase()}!`, undefined, `nǐ hǎo, ${py}!`, fw);
        }
        if (hasAllZh('谢谢')) {
          tryPush(`谢谢${h}！`, `Cảm ơn ${m.toLowerCase()}!`, undefined, `xiè xie ${py}!`, fw);
        }
        if (hasZh('很') && hasZh('好')) {
          tryPush(`${h}很好。`, `${m} rất tốt.`, undefined, `${py} hěn hǎo.`, fw);
        }
        if (hasZh('是') && hasZh('吗')) {
          tryPush(`是${h}吗？`, `Là ${m.toLowerCase()} phải không?`, undefined, `shì ${py} ma?`, fw);
        }
        continue;
      }

      if (pos === 'time') {
        if (hasZh('很') && hasZh('好')) {
          tryPush(`${h}很好。`, `${m} rất tốt.`, undefined, `${py} hěn hǎo.`, fw);
        }
        if (hasZh('是') && hasZh('吗')) {
          tryPush(`是${h}吗？`, `Là ${m.toLowerCase()} phải không?`, undefined, `shì ${py} ma?`, fw);
        }
        if (hasZh('有') && hasZh('吗')) {
          tryPush(`${h}有吗？`, `${m} có không?`, undefined, `${py} yǒu ma?`, fw);
        }
        continue;
      }

      // General / object / business noun
      if (hasZh('这') && hasZh('是')) {
        tryPush(`这是${h}。`, `Đây là ${m.toLowerCase()}.`, undefined, `zhè shì ${py}.`, fw);
      }
      if (hasZh('这') && hasZh('是') && hasZh('吗')) {
        tryPush(`这是${h}吗？`, `Đây có phải ${m.toLowerCase()} không?`, undefined, `zhè shì ${py} ma?`, fw);
      }
      if (hasZh('有') && hasZh('吗')) {
        tryPush(`有${h}吗？`, `Có ${m.toLowerCase()} không?`, undefined, `yǒu ${py} ma?`, fw);
      }
      if (hasZh('我') && hasZh('有')) {
        tryPush(`我有${h}。`, `Tôi có ${m.toLowerCase()}.`, undefined, `wǒ yǒu ${py}.`, fw);
      }
      if (hasZh('很') && hasZh('好')) {
        tryPush(`${h}很好。`, `${m} rất tốt.`, undefined, `${py} hěn hǎo.`, fw);
      }
      if (hasZh('是') && hasZh('吗')) {
        tryPush(`是${h}吗？`, `Là ${m.toLowerCase()} phải không?`, undefined, `shì ${py} ma?`, fw);
      }
      if (hasZh('不') && hasZh('是')) {
        tryPush(`不是${h}。`, `Không phải ${m.toLowerCase()}.`, undefined, `bú shì ${py}.`, fw);
      }
    }
  }

  if (candidates.length === 0) return null;
  return candidates[Math.abs(seed) % candidates.length];
}

function resolveStageMaxTokens(lang: GateLang, stage?: number, startingLevel?: number): number {
  const effectiveStage = stage ?? 1;
  const effectiveLevel = startingLevel ?? 1;
  if (effectiveStage <= 1 && effectiveLevel <= 1) {
    if (lang === 'en') return 6;
    if (lang === 'zh') return 7;
    return 12;
  }
  if (effectiveStage <= 2) {
    if (lang === 'en') return 9;
    if (lang === 'zh') return 11;
    return 16;
  }
  if (lang === 'en') return 12;
  if (lang === 'zh') return 16;
  return 20;
}

/**
 * Bộ chọn 3 tầng bảo đảm 100% câu được phát hành chỉ chứa từ + ngữ pháp đã dạy, sát chủ đề bài học,
 * và tôn trọng độ dài câu theo Chặng (Stage 1 sơ cấp tối đa 6 từ EN / 7 chữ ZH / 12 ký tự JA).
 */
export function selectOrComposeCurriculumSentence(params: {
  lang: GateLang;
  focusWords: ReadonlyArray<LexiconWordInput>;
  unitTaughtWords: ReadonlyArray<LexiconWordInput>;
  allowedWords: ReadonlyArray<LexiconWordInput>;
  lexicon: TaughtLexicon;
  extraUnitCandidates?: ReadonlyArray<{ target: string; reading?: string; pinyin?: string; vi: string; audio?: string }>;
  excludeTargets?: ReadonlySet<string>;
  preferWithAudio?: boolean;
  stage?: number;
  startingLevel?: number;
  recapWords?: ReadonlyArray<LexiconWordInput>;
  seed?: number;
}): CurriculumSentenceCandidate | null {
  const {
    lang,
    focusWords,
    unitTaughtWords,
    allowedWords,
    lexicon,
    extraUnitCandidates = [],
    excludeTargets = new Set<string>(),
    preferWithAudio = false,
    stage = lexicon.stage,
    startingLevel = 1,
    recapWords = [],
    seed = 1,
  } = params;

  const maxTokens = resolveStageMaxTokens(lang, stage, startingLevel);
  const recapMarkers = recapWords
    .map((w) => String(lang === 'zh' ? w.hanzi ?? w.text ?? '' : w.text ?? '').trim().toLowerCase())
    .filter((s) => s.length >= (lang === 'en' ? 2 : 1));

  const isNaturalTarget = (t: string) =>
    !/Understanding "|You will often hear "|helps you communicate naturally/.test(t);

  const pickBestCandidate = (list: CurriculumSentenceCandidate[]): CurriculumSentenceCandidate => {
    const audioPool = preferWithAudio ? list.filter((c) => Boolean(c.audio)) : [];
    const base = audioPool.length > 0 ? audioPool : list;
    // Ưu tiên câu có nhắc lại từ cũ (spiral recap) và gọn nhẹ ở Chặng 1
    const scored = base.map((c) => {
      const low = c.target.toLowerCase();
      const hasRecap = recapMarkers.some((m) => low.includes(m)) ? 1 : 0;
      const len = splitCandidateTokenCount(lang, c.target);
      return { c, hasRecap, len };
    });
    const withRecap = scored.filter((s) => s.hasRecap > 0);
    const preferred = withRecap.length > 0 ? withRecap : scored;
    preferred.sort((a, b) => a.len - b.len);
    const topSlice = preferred.slice(0, Math.min(3, preferred.length));
    return topSlice[Math.abs(seed) % topSlice.length].c;
  };

  const collectExamples = (words: ReadonlyArray<LexiconWordInput>, tier: 1 | 2): CurriculumSentenceCandidate[] => {
    const out: CurriculumSentenceCandidate[] = [];
    for (const w of words) {
      const rawList = [
        ...(w.examples ?? []),
        ...(w.example?.target ? [{ target: w.example.target, reading: w.example.reading, vi: w.example.vi }] : []),
      ];
      for (const ex of rawList) {
        const target = String((ex as { hanzi?: string; target?: string }).hanzi ?? ex.target ?? '').trim();
        const vi = String(ex.vi ?? '').trim();
        if (!target || !vi || excludeTargets.has(target.toLowerCase()) || !isNaturalTarget(target)) continue;
        const tokCount = splitCandidateTokenCount(lang, target);
        if (tokCount < 2 || tokCount > maxTokens) continue;
        if (!validateSentenceAgainstTaught(lang, target, lexicon).ok) continue;
        if (!validateSentenceTopicRelevance(lang, target, focusWords, unitTaughtWords)) continue;
        out.push({
          target,
          reading: ex.reading,
          pinyin: (ex as { pinyin?: string }).pinyin,
          vi,
          audio: (ex as { audio?: string }).audio,
          sourceWord: w,
          tier,
        });
      }
    }
    return out;
  };

  // Tầng 1: Câu ví dụ sẵn của chính từ trọng tâm bài hiện tại (`focusWords`) đạt chuẩn 100% từ đã dạy
  const tier1 = collectExamples(focusWords, 1);
  if (tier1.length > 0) {
    return pickBestCandidate(tier1);
  }

  // Tầng 2: Câu ví dụ sẵn của các từ đã học trước đó trong cùng Chủ đề/Unit hoặc câu mẫu ngữ pháp/truyện của Unit
  const tier2 = collectExamples(unitTaughtWords, 2);
  for (const ex of extraUnitCandidates) {
    const t = String(ex.target ?? '').trim();
    if (!t || !ex.vi || excludeTargets.has(t.toLowerCase()) || !isNaturalTarget(t)) continue;
    const tokCount = splitCandidateTokenCount(lang, t);
    if (tokCount < 2 || tokCount > maxTokens) continue;
    if (!validateSentenceAgainstTaught(lang, t, lexicon).ok) continue;
    if (!validateSentenceTopicRelevance(lang, t, focusWords, unitTaughtWords)) continue;
    tier2.push({
      target: t,
      reading: ex.reading,
      pinyin: ex.pinyin,
      vi: ex.vi,
      audio: ex.audio,
      sourceWord: focusWords[0] ?? unitTaughtWords[0],
      tier: 2,
    });
  }
  if (tier2.length > 0) {
    return pickBestCandidate(tier2);
  }

  // Tầng 3: Tự ghép 1 câu ngắn tự nhiên 100% nằm trong vốn từ đã học của đúng bài/chặng
  return composeSafeCurriculumSentence({
    lang,
    focusWords,
    allowedWords,
    lexicon,
    excludeTargets,
    maxTokens,
    seed,
  });
}
