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
  audio?: string;
  example?: { target?: string; reading?: string; vi?: string; hanzi?: string; pinyin?: string };
  examples?: ReadonlyArray<{ target?: string; reading?: string; vi?: string; hanzi?: string; pinyin?: string; audio?: string }>;
}

export interface TaughtLexicon {
  lang: GateLang;
  /** Tập các từ/cụm đã dạy (EN lowercased tokens + stems; ZH words & chars; JA words/readings/stems). */
  taughtTokens: ReadonlySet<string>;
  /** Tập từ khung ngữ pháp tối thiểu của chính bài/chặng (articles, pronouns, to be, particles...). */
  grammarGlueTokens: ReadonlySet<string>;
  /** Riêng ZH: tập từng chữ Hán đã học qua `allowedWords` (không dùng cheat list 70 chữ!). */
  taughtHanziChars: ReadonlySet<string>;
  /** Riêng JA: tập ký tự/từ kana-kanji đã dạy. */
  taughtJaUnits: ReadonlySet<string>;
}

/**
 * Từ khung ngữ pháp TIẾNG ANH tối thiểu mức cấu trúc câu (Unit 1 đại từ + to be + mạo từ + liên từ/giới từ đơn giản).
 * TUYỆT ĐỐI KHÔNG chứa nội dung từ vựng (curious, classmate, birthday, market, today, tomorrow, coffee, station...).
 */
const EN_STRUCTURAL_GLUE = new Set([
  'a', 'an', 'the',
  'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'its', 'our', 'their',
  'am', 'is', 'are', 'be',
  'and', 'or', 'not', 'no', 'yes',
  'to', 'in', 'on', 'at', 'of', 'for', 'with', 'about',
  'here', 'there', 'this', 'that', 'these', 'those',
  'what', 'where', 'who', 'how', 'when', 'why', 'which',
  'too', 'very',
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

const JA_STRUCTURAL_GLUE = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ', 'や',
  'から', 'まで', 'より', 'だけ', 'ほど', 'など',
  'です', 'ます', 'ません', 'でした', 'ました', 'ましたか', 'ましょう', 'ですか', 'ですね', 'ですよ',
  'だ', 'である', 'ない', 'なかった', 'ありません', 'じゃありません', 'ではありません',
  'て', 'た', 'ください', 'たい', 'たく', 'くない', 'かった',
]);

/** Trợ từ / hư từ cấu trúc tối thiểu trong câu ZH khi đã học xong cụm khởi đầu. */
const ZH_MINIMAL_GRAMMAR_CHARS = Array.from('的一是在不了有和也都很就吗呢吧啊着过得地');

function stemEnglishToken(tok: string): string[] {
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
  if (tok.endsWith('ly') && tok.length > 4) cands.push(tok.slice(0, -2));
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
    for (const g of EN_STRUCTURAL_GLUE) grammarGlueTokens.add(g);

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
          for (const f of irr) taughtTokens.add(f);
        }
      }
    }
    return { lang, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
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
    // Từ chủ đề 2 hoặc sau khi học đủ chữ cốt lõi ở Chặng 1, các trợ từ cấu trúc cơ bản (的/了/吗/在/和...) được phép nối câu
    if (stage >= 2 || unitOrTopicId >= 2) {
      for (const ch of ZH_MINIMAL_GRAMMAR_CHARS) grammarGlueTokens.add(ch);
    }
    return { lang, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
  }

  // JA
  for (const p of JA_STRUCTURAL_GLUE) {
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
  // Trích tên nhân vật nếu ngữ pháp/hội thoại bài có dùng cố định (ví dụ ミン, ケンジ, さくら...)
  const kataMatches = grammarText.match(/[\u30A1-\u30FA\u30FC]{2,}/g) ?? [];
  for (const km of kataMatches) {
    grammarGlueTokens.add(km);
    taughtJaUnits.add(km);
  }
  return { lang, taughtTokens, grammarGlueTokens, taughtHanziChars, taughtJaUnits };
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
      const stems = stemEnglishToken(tok);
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
    if (JA_STRUCTURAL_GLUE.has(ch)) {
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

/**
 * Tầng 3: Tự ghép 1 câu tự nhiên, đúng ngữ pháp, gắn sát chủ đề bài từ 100% từ ĐÃ DẠY
 * khi Tầng 1 và Tầng 2 chưa có câu sẵn nào vượt qua bộ lọc từ chưa dạy (ví dụ ~17 bài đầu Chặng 1).
 */
function composeSafeCurriculumSentence(params: {
  lang: GateLang;
  focusWords: ReadonlyArray<LexiconWordInput>;
  allowedWords: ReadonlyArray<LexiconWordInput>;
  lexicon: TaughtLexicon;
  excludeTargets: ReadonlySet<string>;
  seed: number;
}): CurriculumSentenceCandidate | null {
  const { lang, focusWords, allowedWords, lexicon, excludeTargets, seed } = params;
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

    // 1. Mẫu ghép chào hỏi / giao tiếp trực tiếp (chỉ kích hoạt khi ít nhất 1 cụm thuộc `primaryFocus` bước hiện tại!)
    const greetPairs: Array<[string[], string, string]> = [
      [['good morning', 'thank you'], 'Good morning, thank you!', 'Chào buổi sáng, cảm ơn bạn!'],
      [['good evening', 'thank you'], 'Good evening, thank you!', 'Chào buổi tối, cảm ơn bạn!'],
      [['hello', 'good morning'], 'Hello, good morning!', 'Xin chào, chào buổi sáng!'],
      [['excuse me', 'goodbye'], 'Excuse me, goodbye!', 'Xin lỗi, tạm biệt!'],
      [['hello', 'goodbye'], 'Hello and goodbye!', 'Xin chào và tạm biệt!'],
      [['thank you', 'goodbye'], 'Thank you, goodbye!', 'Cảm ơn bạn, tạm biệt!'],
    ];
    for (const [keys, en, vi] of greetPairs) {
      if (keys.some((k) => focusTextSet.has(k)) && keys.every((k) => byText.has(k))) {
        const anchor = keys.map((k) => byText.get(k)).find((w) => w && focusTextSet.has(String(w.text ?? '').trim().toLowerCase())) ?? byText.get(keys[0]);
        tryPush(en, vi, undefined, undefined, anchor);
      }
    }

    // 2. Ghép từ theo loại từ/nghĩa với khung ngữ pháp đã học (I/You/He/She + am/is/are; This/Here + is + the/my + N; adj -> I am / It is + adj)
    const adjWords = primaryFocus.filter((w) =>
      /delicious|hungry|thirsty|sunny|rainy|cold|healthy|happy|nice|fine|memorable|sustainable|renewable|straight|fair|honest|curious|friendly|kind/i.test(
        String(w.text ?? ''),
      ),
    );
    for (const adj of adjWords) {
      const t = String(adj.text ?? '').trim();
      const m = String(adj.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
      if (/hungry|thirsty|happy|fine|healthy|friendly|kind/i.test(t)) {
        tryPush(`I am very ${t}.`, `Tôi rất ${m}.`, undefined, undefined, adj);
        tryPush(`Are you ${t}?`, `Bạn có ${m} không?`, undefined, undefined, adj);
      } else {
        tryPush(`It is ${t} here.`, `Ở đây ${m}.`, undefined, undefined, adj);
        tryPush(`This is very ${t}.`, `Cái này rất ${m}.`, undefined, undefined, adj);
      }
    }

    // 3. Ghép câu với danh từ / động từ trọng tâm trong `focusWords`
    const drinkOrFood = findWord(['coffee', 'tea', 'water', 'bread', 'rice', 'noodles', 'milk']);
    for (const fw of primaryFocus) {
      const t = String(fw.text ?? '').trim();
      if (!t) continue;
      const m = String(fw.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
      const wordsInT = t.split(/\s+/).length;
      if (wordsInT === 1 && !adjWords.includes(fw)) {
        if (/^(turn left|turn right|agree|disagree|negotiate|compromise|rest|exercise)$/i.test(t)) {
          tryPush(`We ${t} here.`, `Chúng tôi ${m} ở đây.`, undefined, undefined, fw);
        } else if (/^(coffee|tea|water|bread|rice|noodles|milk|menu|breakfast|passport|ticket|boarding pass|luggage|gate|flight|corner|subway|bus stop|bridge|museum|map|traffic|headache|fever|medicine|doctor|umbrella|temperature|deadline|colleague|meeting|project|schedule|interview|opinion|proposal|budget|strategy|stakeholder|impact|evidence|innovation)$/i.test(t)) {
          if (/doctor|colleague|stakeholder/i.test(t)) {
            tryPush(`She is my ${t}.`, `Cô ấy là ${m} của tôi.`, undefined, undefined, fw);
            tryPush(`Where is the ${t}?`, `${m} đang ở đâu?`, undefined, undefined, fw);
          } else {
            tryPush(`Here is my ${t}.`, `Đây là ${m} của tôi.`, undefined, undefined, fw);
            tryPush(`Where is the ${t}?`, `${m} ở đâu vậy?`, undefined, undefined, fw);
            if (drinkOrFood && drinkOrFood.text !== t) {
              const dm = String(drinkOrFood.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
              tryPush(`Here is ${drinkOrFood.text} and ${t}.`, `Đây là ${dm} và ${m}.`, undefined, undefined, fw);
            }
          }
        } else if (/^turn left|turn right$/i.test(t)) {
          tryPush(`Please ${t} here.`, `Vui lòng ${m} ở đây.`, undefined, undefined, fw);
        }
      } else if (wordsInT >= 2) {
        tryPush(`Here is the ${t}.`, `Đây là ${m}.`, undefined, undefined, fw);
        tryPush(`Please ${t} here.`, `Xin mời ${m} ở đây.`, undefined, undefined, fw);
      }
      // Mẫu chung cuối cùng cho mọi từ đơn/cụm tiếng Anh (bảo đảm không bao giờ trả rỗng)
      tryPush(`This is ${t}.`, `Đây là ${m}.`, undefined, undefined, fw);
      tryPush(`What is ${t}?`, `${m} là gì vậy?`, undefined, undefined, fw);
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
      const m = String(fw.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
      const r = String(fw.reading ?? t).trim();
      if (t === '行く' || t === '来る' || t === '帰る') {
        const place = byText.get('駅') ?? nounPrior;
        const pT = String(place?.text ?? '').trim();
        const pR = String(place?.reading ?? pT).trim();
        const pM = String(place?.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
        const stem = t === '行く' ? '行き' : t === '来る' ? '来' : '帰り';
        const rStem = t === '行く' ? 'いき' : t === '来る' ? 'き' : 'かえり';
        if (pT) {
          tryPush(`${pT}へ${stem}ます。`, `${m} ${pM}.`, `${pR}へ${rStem}ます。`, undefined, fw);
        }
      } else if (t === '読む' || t === '書く' || t === '勉強する') {
        const obj = byText.get('日本語') ?? byText.get('本') ?? nounPrior;
        const oT = String(obj?.text ?? '').trim();
        const oR = String(obj?.reading ?? oT).trim();
        const oM = String(obj?.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim().toLowerCase();
        const masu = t === '読む' ? '読みます' : t === '書く' ? '書きます' : '勉強します';
        const rMasu = t === '読む' ? 'よみます' : t === '書く' ? 'かきます' : 'べんきょうします';
        if (oT) {
          tryPush(`${oT}を${masu}。`, `${m} ${oM}.`, `${oR}を${rMasu}。`, undefined, fw);
        }
      } else if (t.endsWith('せる') || t.endsWith('める') || t.endsWith('ける')) {
        const masu = `${t.slice(0, -1)}ます`;
        const rMasu = r.endsWith('る') ? `${r.slice(0, -1)}ます` : r;
        const obj = byText.get('日本語') ?? byText.get('漢字') ?? nounPrior;
        if (obj?.text) {
          tryPush(`${obj.text}が${masu}。`, `${m} ${String(obj.meaningVi ?? '').split(/[,/]/)[0].trim().toLowerCase()}.`, `${obj.reading ?? obj.text}が${rMasu}。`, undefined, fw);
        }
      } else {
        tryPush(`${t}はどれですか。`, `${m} là cái nào?`, `${r}はどれですか。`, undefined, fw);
        tryPush(`これは${t}です。`, `Đây là ${m}.`, `これは${r}です。`, undefined, fw);
        tryPush(`${t}ですか。`, `Có phải ${m} không?`, `${r}ですか。`, undefined, fw);
      }
    }
  } else {
    // ZH Tier 3: ghép câu tự nhiên đúng ngữ pháp từ chữ/từ Hán ĐÃ DẠY (tách riêng đại từ, hư từ/trợ từ và thực từ)
    const hasZh = (ch: string) => lexicon.taughtHanziChars.has(ch) || lexicon.grammarGlueTokens.has(ch);
    const ZH_PRONOUNS = new Set(['我', '你', '您', '他', '她', '它', '我们', '你们', '他们', '她们']);
    const ZH_FUNCTION_WORDS = new Set([
      '的', '了', '吗', '呢', '吧', '啊', '得', '地', '着', '过',
      '很', '太', '更', '最', '不', '没', '没有', '是', '有',
      '叫', '姓', '这', '那', '什么', '谁', '哪', '哪儿', '哪里', '几', '多少', '怎么', '怎么样', '为什么',
    ]);
    for (const fw of primaryFocus) {
      const h = String(fw.hanzi ?? fw.text ?? '').trim();
      const py = String(fw.pinyin ?? '').trim();
      const m = String(fw.meaningVi ?? '').split('(')[0].split(/[,/]/)[0].trim();
      if (!h) continue;
      if (ZH_PRONOUNS.has(h)) {
        if (hasZh('很') && hasZh('好')) {
          tryPush(`${h}很好。`, `${m} rất khỏe.`, undefined, `${py} hěn hǎo.`, fw);
        }
        if (h === '我' && hasZh('是') && hasZh('的')) {
          tryPush('是我的。', 'Là của tôi.', undefined, 'shì wǒ de.', fw);
          if (hasZh('不')) tryPush('不是我的。', 'Không phải của tôi.', undefined, 'bú shì wǒ de.', fw);
          if (hasZh('吗')) tryPush('是我的吗？', 'Có phải của tôi không?', undefined, 'shì wǒ de ma?', fw);
        }
        if (lexicon.taughtHanziChars.has('谢') && h !== '我' && h !== '我们') {
          tryPush(`谢谢${h}！`, `Cảm ơn ${m}!`, undefined, `xiè xie ${py}!`, fw);
        }
        if (hasZh('好') && hasZh('吗') && (h === '你' || h === '您' || h === '你们')) {
          tryPush(`${h}好吗？`, `${m} khỏe không?`, undefined, `${py} hǎo ma?`, fw);
        }
        continue;
      }
      if (ZH_FUNCTION_WORDS.has(h)) {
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
        if ((h === '是' || h === '的') && lexicon.taughtHanziChars.has('我') && hasZh('是') && hasZh('的')) {
          tryPush('是我的。', 'Là của tôi.', undefined, 'shì wǒ de.', fw);
          if (hasZh('不')) tryPush('不是我的。', 'Không phải của tôi.', undefined, 'bú shì wǒ de.', fw);
          if (hasZh('吗')) tryPush('是我的吗？', 'Có phải của tôi không?', undefined, 'shì wǒ de ma?', fw);
        }
        continue;
      }
      if (hasZh('很') && hasZh('好')) {
        tryPush(`${h}很好。`, `${m} rất tốt.`, undefined, `${py} hěn hǎo.`, fw);
      }
      if (lexicon.taughtHanziChars.has('你') && lexicon.taughtHanziChars.has('好')) {
        tryPush(`你好，${h}！`, `Xin chào, ${m}!`, undefined, `nǐ hǎo, ${py}!`, fw);
      }
      if (lexicon.taughtHanziChars.has('我') && hasZh('是')) {
        tryPush(`我是${h}。`, `Tôi là ${m}.`, undefined, `wǒ shì ${py}.`, fw);
      }
      if (lexicon.taughtHanziChars.has('谢')) {
        tryPush(`谢谢${h}！`, `Cảm ơn ${m}!`, undefined, `xiè xie ${py}!`, fw);
      }
      if (hasZh('是') && hasZh('吗')) {
        tryPush(`是${h}吗？`, `Là ${m} phải không?`, undefined, `shì ${py} ma?`, fw);
      }
      if (hasZh('有') && hasZh('吗')) {
        tryPush(`有${h}吗？`, `Có ${m} không?`, undefined, `yǒu ${py} ma?`, fw);
      }
      if (hasZh('不') && hasZh('是')) {
        tryPush(`不是${h}。`, `Không phải ${m}.`, undefined, `bú shì ${py}.`, fw);
      }
    }
  }

  if (candidates.length === 0) return null;
  return candidates[Math.abs(seed) % candidates.length];
}

/**
 * Bộ chọn 3 tầng bảo đảm 100% câu được phát hành chỉ chứa từ + ngữ pháp đã dạy và sát chủ đề bài học.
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
    seed = 1,
  } = params;

  const isNaturalTarget = (t: string) =>
    !/Understanding "|You will often hear "|helps you communicate naturally/.test(t);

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
        if (lang === 'en' ? tokCount < 2 || tokCount > 10 : tokCount < 2 || tokCount > 16) continue;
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
    const filtered = preferWithAudio ? tier1.filter((c) => Boolean(c.audio)) : [];
    const pool = filtered.length > 0 ? filtered : tier1;
    return pool[Math.abs(seed) % pool.length];
  }

  // Tầng 2: Câu ví dụ sẵn của các từ đã học trước đó trong cùng Chủ đề/Unit hoặc câu mẫu ngữ pháp/truyện của Unit
  const tier2 = collectExamples(unitTaughtWords, 2);
  for (const ex of extraUnitCandidates) {
    const t = String(ex.target ?? '').trim();
    if (!t || !ex.vi || excludeTargets.has(t.toLowerCase()) || !isNaturalTarget(t)) continue;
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
    const filtered = preferWithAudio ? tier2.filter((c) => Boolean(c.audio)) : [];
    const pool = filtered.length > 0 ? filtered : tier2;
    return pool[Math.abs(seed) % pool.length];
  }

  // Tầng 3: Tự ghép 1 câu ngắn tự nhiên 100% nằm trong vốn từ đã học của đúng bài/chặng
  return composeSafeCurriculumSentence({
    lang,
    focusWords,
    allowedWords,
    lexicon,
    excludeTargets,
    seed,
  });
}
