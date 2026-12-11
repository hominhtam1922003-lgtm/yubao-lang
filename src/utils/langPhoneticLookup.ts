/**
 * Tiện ích tra phiên âm hiển thị phía UI cho Tiếng Anh (IPA chuẩn Anh-Mỹ theo DT2-018)
 * và Tiếng Nhật (Kana/Furigana + Romaji Hepburn) dùng trong các dạng bài xếp thẻ (`listen-tap`,
 * `translate-to-target`), dịch câu (`translate-to-vi`), điền mẫu (`pattern-cloze`) và fallback trắc nghiệm.
 */
import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import { EN_SENTENCE_IPA_MAP } from '../data/lang/enSentenceIpaMap';
import { formatEnIpaForAccent, type IpaAccentSystem } from '../data/lang/englishIpaData';

const EN_COMMON_IPA: Record<string, string> = {
  i: '/aɪ/',
  "i'm": '/aɪm/',
  "i've": '/aɪv/',
  "i'll": '/aɪl/',
  "i'd": '/aɪd/',
  am: '/æm/',
  is: '/ɪz/',
  are: '/ɑːr/',
  was: '/wʌz/',
  were: '/wɜːr/',
  be: '/biː/',
  been: '/bɪn/',
  being: '/ˈbiːɪŋ/',
  a: '/ə/',
  an: '/æn/',
  the: '/ðə/',
  this: '/ðɪs/',
  that: '/ðæt/',
  "that's": '/ðæts/',
  these: '/ðiːz/',
  those: '/ðoʊz/',
  it: '/ɪt/',
  "it's": '/ɪts/',
  its: '/ɪts/',
  you: '/juː/',
  "you're": '/jʊr/',
  your: '/jʊr/',
  we: '/wiː/',
  "we're": '/wɪr/',
  our: '/aʊər/',
  us: '/ʌs/',
  they: '/ðeɪ/',
  "they're": '/ðer/',
  their: '/ðer/',
  them: '/ðem/',
  he: '/hiː/',
  "he's": '/hiːz/',
  his: '/hɪz/',
  him: '/hɪm/',
  she: '/ʃiː/',
  "she's": '/ʃiːz/',
  her: '/hɜːr/',
  my: '/maɪ/',
  me: '/miː/',
  to: '/tuː/',
  in: '/ɪn/',
  on: '/ɑːn/',
  at: '/æt/',
  of: '/ʌv/',
  for: '/fɔːr/',
  from: '/frʌm/',
  with: '/wɪð/',
  about: '/əˈbaʊt/',
  by: '/baɪ/',
  as: '/æz/',
  into: '/ˈɪntuː/',
  ofcourse: '/ʌv kɔːrs/',
  and: '/ænd/',
  but: '/bʌt/',
  or: '/ɔːr/',
  so: '/soʊ/',
  because: '/bɪˈkɔːz/',
  if: '/ɪf/',
  when: '/wen/',
  while: '/waɪl/',
  do: '/duː/',
  does: '/dʌz/',
  did: '/dɪd/',
  "don't": '/doʊnt/',
  "doesn't": '/ˈdʌzənt/',
  "didn't": '/ˈdɪdənt/',
  not: '/nɑːt/',
  no: '/noʊ/',
  yes: '/jes/',
  have: '/hæv/',
  has: '/hæz/',
  had: '/hæd/',
  can: '/kæn/',
  "can't": '/kænt/',
  could: '/kʊd/',
  will: '/wɪl/',
  "won't": '/woʊnt/',
  would: '/wʊd/',
  should: '/ʃʊd/',
  must: '/mʌst/',
  may: '/meɪ/',
  might: '/maɪt/',
  what: '/wʌt/',
  "what's": '/wʌts/',
  where: '/wer/',
  "where's": '/werz/',
  who: '/huː/',
  why: '/waɪ/',
  how: '/haʊ/',
  "how's": '/haʊz/',
  which: '/wɪtʃ/',
  there: '/ðer/',
  "there's": '/ðerz/',
  here: '/hɪr/',
  "here's": '/hɪrz/',
  very: '/ˈveri/',
  really: '/ˈriːəli/',
  too: '/tuː/',
  also: '/ˈɔːlsoʊ/',
  just: '/dʒʌst/',
  now: '/naʊ/',
  then: '/ðen/',
  today: '/təˈdeɪ/',
  tomorrow: '/təˈmɑːroʊ/',
  yesterday: '/ˈjestərdeɪ/',
  always: '/ˈɔːlweɪz/',
  often: '/ˈɔːfən/',
  sometimes: '/ˈsʌmtaɪmz/',
  never: '/ˈnevər/',
  every: '/ˈevri/',
  all: '/ɔːl/',
  some: '/sʌm/',
  any: '/ˈeni/',
  many: '/ˈmeni/',
  much: '/mʌtʃ/',
  more: '/mɔːr/',
  most: '/moʊst/',
  one: '/wʌn/',
  two: '/tuː/',
  three: '/θriː/',
  good: '/ɡʊd/',
  great: '/ɡreɪt/',
  nice: '/naɪs/',
  new: '/nuː/',
  old: '/oʊld/',
  big: '/bɪɡ/',
  small: '/smɔːl/',
  hello: '/həˈloʊ/',
  hi: '/haɪ/',
  please: '/pliːz/',
  thanks: '/θæŋks/',
  thank: '/θæŋk/',
  sorry: '/ˈsɑːri/',
  excuse: '/ɪkˈskjuːz/',
  welcome: '/ˈwelkəm/',
  name: '/neɪm/',
  go: '/ɡoʊ/',
  going: '/ˈɡoʊɪŋ/',
  come: '/kʌm/',
  see: '/siː/',
  look: '/lʊk/',
  want: '/wɑːnt/',
  like: '/laɪk/',
  love: '/lʌv/',
  need: '/niːd/',
  know: '/noʊ/',
  think: '/θɪŋk/',
  make: '/meɪk/',
  take: '/teɪk/',
  give: '/ɡɪv/',
  get: '/ɡet/',
  eat: '/iːt/',
  drink: '/drɪŋk/',
  speak: '/spiːk/',
  talk: '/tɔːk/',
  study: '/ˈstʌdi/',
  learn: '/lɜːrn/',
  work: '/wɜːrk/',
  live: '/lɪv/',
  meet: '/miːt/',
  help: '/help/',
  buy: '/baɪ/',
  pay: '/peɪ/',
  time: '/taɪm/',
  day: '/deɪ/',
  morning: '/ˈmɔːrnɪŋ/',
  afternoon: '/ˌæftərˈnuːn/',
  evening: '/ˈiːvnɪŋ/',
  night: '/naɪt/',
  water: '/ˈwɔːtər/',
  coffee: '/ˈkɔːfi/',
  tea: '/tiː/',
  food: '/fuːd/',
  friend: '/frend/',
  student: '/ˈstuːdənt/',
  teacher: '/ˈtiːtʃər/',
  english: '/ˈɪŋɡlɪʃ/',
  vietnam: '/ˌviːetˈnæm/',
  vietnamese: '/ˌviːetnəˈmiːz/',
};

const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
};

const KANA_SINGLE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゔ: 'vu',
};

function katakanaToHiragana(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += input[i];
    }
  }
  return out;
}

/**
 * Chuyển chuỗi Hiragana / Katakana sang Romaji Hepburn chuẩn.
 * Giữ trợ từ đứng riêng `は` -> `wa`, `へ` -> `e` khi dùng làm thẻ từ đơn.
 */
export function kanaToRomaji(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed === 'は') return 'wa';
  if (trimmed === 'へ') return 'e';
  if (trimmed === 'を') return 'o';

  const hira = katakanaToHiragana(trimmed);
  let out = '';
  let i = 0;
  while (i < hira.length) {
    const ch = hira[i];
    if (ch === 'っ') {
      const nextTwo = hira.slice(i + 1, i + 3);
      const nextRom = KANA_DIGRAPHS[nextTwo] ?? KANA_SINGLE[hira[i + 1]] ?? '';
      if (nextRom) out += nextRom[0];
      i += 1;
      continue;
    }
    if (ch === 'ー') {
      const lastVowel = out.match(/[aeiou]$/)?.[0];
      if (lastVowel) out += lastVowel;
      i += 1;
      continue;
    }
    const two = hira.slice(i, i + 2);
    if (KANA_DIGRAPHS[two]) {
      out += KANA_DIGRAPHS[two];
      i += 2;
      continue;
    }
    if (KANA_SINGLE[ch]) {
      out += KANA_SINGLE[ch];
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out.replace(/[。、？！,.!?]+$/g, '').trim();
}

function stripEdgePunct(token: string): string {
  return String(token ?? '')
    .trim()
    .replace(/^[“”"'(\[【「『¡¿—–]+|[“”"')\]】」』.,!?;:。、？！—–]+$/g, '')
    .replace(/\u2019/g, "'")
    .trim();
}

function appendIpaSuffix(baseIpa: string, suffixType: 's' | 'ed' | 'ing' | 'ly'): string {
  const inner = baseIpa.trim().replace(/^\/|\/$/g, '');
  if (!inner) return '';
  if (suffixType === 'ing') return `/${inner}ɪŋ/`;
  if (suffixType === 'ly') return `/${inner}li/`;
  if (suffixType === 's') {
    if (/(?:s|z|ʃ|ʒ|tʃ|dʒ)$/.test(inner)) return `/${inner}ɪz/`;
    if (/(?:p|t|k|f|θ)$/.test(inner)) return `/${inner}s/`;
    return `/${inner}z/`;
  }
  // ed
  if (/(?:t|d)$/.test(inner)) return `/${inner}ɪd/`;
  if (/(?:p|k|f|s|ʃ|tʃ|θ)$/.test(inner)) return `/${inner}t/`;
  return `/${inner}d/`;
}

function lookupEnBaseIpa(lower: string, wordIndex: Map<string, LangVocabItem>): string {
  const direct = wordIndex.get(lower);
  if (direct?.phonetic) return direct.phonetic;
  if (EN_COMMON_IPA[lower]) return EN_COMMON_IPA[lower];
  if (EN_SENTENCE_IPA_MAP[lower]) return EN_SENTENCE_IPA_MAP[lower];
  return '';
}

function lookupEnSingleWordIpa(
  rawWord: string,
  wordIndex: Map<string, LangVocabItem>,
  accent: IpaAccentSystem = 'en-US',
): string {
  const clean = stripEdgePunct(rawWord);
  if (!clean) return '';
  const lower = clean.toLowerCase();
  const fmt = (ipa: string, wText = lower) => (ipa ? formatEnIpaForAccent(ipa, accent, wText) : '');

  const direct = lookupEnBaseIpa(lower, wordIndex) || wordIndex.get(clean)?.phonetic || '';
  if (direct) return fmt(direct, lower);

  // Tách từ ghép nối gạch ngang / gạch chéo (vd: round-trip, check-out, A/B)
  if (/[-/—–]/.test(lower)) {
    const subParts = lower.split(/[-/—–]+/).filter(Boolean);
    if (subParts.length > 1) {
      const subMapped = subParts.map((p) => lookupEnSingleWordIpa(p, wordIndex, accent)).filter(Boolean);
      if (subMapped.length === subParts.length) return subMapped.join(' ');
    }
  }

  // Sở hữu cách 's / s'
  if (lower.endsWith("'s") && lower.length > 2) {
    const stem = lower.slice(0, -2);
    const stemIpa = lookupEnBaseIpa(stem, wordIndex);
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 's'), lower);
  }
  if (lower.endsWith("'") && lower.length > 2) {
    const stem = lower.slice(0, -1);
    const stemIpa = lookupEnBaseIpa(stem, wordIndex);
    if (stemIpa) return fmt(stemIpa, stem);
  }

  // Số tự nhiên (vd 12, 405, 10%)
  if (/^\d+%?$/.test(lower)) {
    if (EN_SENTENCE_IPA_MAP[lower]) return fmt(EN_SENTENCE_IPA_MAP[lower], lower);
    const digits = lower.replace('%', '').split('').map((d) => EN_SENTENCE_IPA_MAP[d] ?? '').filter(Boolean);
    if (digits.length > 0) {
      const joined = digits.join(' ') + (lower.endsWith('%') ? ' /pərˈsent/' : '');
      return fmt(joined);
    }
  }

  // Hậu tố hình thái phổ biến (-ies/-es/-s, -ied/-ed, -ing, -ly)
  if (lower.endsWith('ies') && lower.length > 4) {
    const stemIpa = lookupEnBaseIpa(lower.slice(0, -3) + 'y', wordIndex);
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 's'), lower);
  }
  if (lower.endsWith('es') && lower.length > 3) {
    const stemIpa = lookupEnBaseIpa(lower.slice(0, -2), wordIndex) || lookupEnBaseIpa(lower.slice(0, -1), wordIndex);
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 's'), lower);
  }
  if (lower.endsWith('s') && lower.length > 2) {
    const stemIpa = lookupEnBaseIpa(lower.slice(0, -1), wordIndex);
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 's'), lower);
  }
  if (lower.endsWith('ied') && lower.length > 4) {
    const stemIpa = lookupEnBaseIpa(lower.slice(0, -3) + 'y', wordIndex);
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 'ed'), lower);
  }
  if (lower.endsWith('ed') && lower.length > 3) {
    const b = lower.slice(0, -2);
    const stemIpa =
      lookupEnBaseIpa(b, wordIndex) ||
      lookupEnBaseIpa(b + 'e', wordIndex) ||
      (b.length > 2 && b[b.length - 1] === b[b.length - 2] ? lookupEnBaseIpa(b.slice(0, -1), wordIndex) : '');
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 'ed'), lower);
  }
  if (lower.endsWith('ing') && lower.length > 4) {
    const b = lower.slice(0, -3);
    const stemIpa =
      lookupEnBaseIpa(b, wordIndex) ||
      lookupEnBaseIpa(b + 'e', wordIndex) ||
      (b.length > 2 && b[b.length - 1] === b[b.length - 2] ? lookupEnBaseIpa(b.slice(0, -1), wordIndex) : '');
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 'ing'), lower);
  }
  if (lower.endsWith('ly') && lower.length > 4) {
    const b = lower.slice(0, -2);
    const stemIpa =
      lookupEnBaseIpa(b, wordIndex) ||
      lookupEnBaseIpa(b + 'e', wordIndex) ||
      (b.endsWith('i') ? lookupEnBaseIpa(b.slice(0, -1) + 'y', wordIndex) : '');
    if (stemIpa) return fmt(appendIpaSuffix(stemIpa, 'ly'), lower);
  }
  return '';
}

const JA_COMMON_KANJI_READINGS: Record<string, string> = {
  学生: 'がくせい',
  電車: 'でんしゃ',
  学校: 'がっこう',
  七時: 'しちじ',
  三時: 'さんじ',
  昨日: 'きのう',
  公園: 'こうえん',
  会議: 'かいぎ',
  漢字: 'かんじ',
  飲み: 'のみ',
  飲ん: 'のん',
  行き: 'いき',
  起き: 'おき',
  話し: 'はなし',
  食べ: 'たべ',
  戻り: 'もどり',
  高い: 'たかい',
  好き: 'すき',
  静か: 'しずか',
  少し: 'すこし',
  本: 'ほん',
  暑: 'あつ',
  薬: 'くすり',
  私: 'わたし',
  少々: 'しょうしょう',
  待ち: 'まち',
  便利: 'べんり',
  思い: 'おもい',
  夢: 'ゆめ',
  叶: 'かな',
  毎日: 'まいにち',
  勉強: 'べんきょう',
};

/**
 * Tra phiên âm hiển thị cho 1 thẻ từ hoặc đáp án trong bài học EN (IPA) / JA (Kana · Romaji).
 */
export function resolveLangTokenPhonetic(
  lang: LangCode,
  rawToken: string,
  wordIndex: Map<string, LangVocabItem>,
  enAccent: IpaAccentSystem = 'en-US',
): string {
  const clean = stripEdgePunct(rawToken);
  if (!clean) return '';

  if (lang === 'en') {
    const direct = lookupEnSingleWordIpa(clean, wordIndex, enAccent);
    if (direct) return direct;
    const parts = clean.split(/[\s—–]+/).filter(Boolean);
    if (parts.length > 1) {
      const mapped = parts.map((p) => lookupEnSingleWordIpa(p, wordIndex, enAccent)).filter(Boolean);
      if (mapped.length > 0) return mapped.join(' ');
    }
    return '';
  }

  // Tiếng Nhật (JA): ưu tiên kho từ thật (`reading` + `phonetic`), fallback chuyển Kana -> Romaji Hepburn
  const found = wordIndex.get(clean) ?? wordIndex.get(clean.toLowerCase());
  const hasKanji = /[\u4E00-\u9FFF]/.test(clean);
  if (found) {
    const rd = found.reading && found.reading !== clean ? found.reading : '';
    const rom = found.phonetic || (rd ? kanaToRomaji(rd) : !hasKanji ? kanaToRomaji(clean) : '');
    if (hasKanji && rd && rom) return `${rd} · ${rom}`;
    if (hasKanji && rd) return rd;
    if (rom) return rom;
  }

  if (!hasKanji && /[\u3040-\u30FF]/.test(clean)) {
    return kanaToRomaji(clean);
  }

  // Cụm hỗn hợp Kanji + Kana (vd: 食べます, 行きます, 学生です): tách chuỗi theo từ khớp trong wordIndex / bảng Kanji phổ biến + kanaToRomaji phần còn lại
  if (hasKanji) {
    let readingOut = '';
    let pos = 0;
    let matchedAny = false;
    while (pos < clean.length) {
      let matched = false;
      const maxLen = Math.min(6, clean.length - pos);
      for (let len = maxLen; len >= 1; len--) {
        const sub = clean.slice(pos, pos + len);
        const w = wordIndex.get(sub);
        const rd = w?.reading || JA_COMMON_KANJI_READINGS[sub];
        if (rd) {
          readingOut += rd;
          pos += len;
          matched = true;
          matchedAny = true;
          break;
        }
      }
      if (!matched) {
        readingOut += clean[pos];
        pos += 1;
      }
    }
    if (matchedAny && !/[\u4E00-\u9FFF]/.test(readingOut)) {
      const rom = kanaToRomaji(readingOut);
      return rom ? `${readingOut} · ${rom}` : readingOut;
    }
  }

  return '';
}

/**
 * Trích phần đọc Kana thuần cho 1 thẻ từ tiếng Nhật chứa Kanji (dùng gắn Furigana `<ruby>` lên thẻ ghép câu — #7).
 */
export function resolveJaTokenKanaReading(
  rawToken: string,
  wordIndex: Map<string, LangVocabItem>,
): string {
  const clean = stripEdgePunct(rawToken);
  if (!clean || !/[\u4E00-\u9FFF]/.test(clean)) return '';
  const found = wordIndex.get(clean) ?? wordIndex.get(clean.toLowerCase());
  if (found?.reading && found.reading !== clean && !/[\u4E00-\u9FFF]/.test(found.reading)) {
    return found.reading;
  }
  const ph = resolveLangTokenPhonetic('ja', clean, wordIndex);
  const firstPart = ph.split('·')[0]?.trim() ?? '';
  if (firstPart && /[\u3040-\u30FF]/.test(firstPart) && !/[\u4E00-\u9FFF]/.test(firstPart)) {
    return firstPart;
  }
  return '';
}

/**
 * Chuyển cả câu tiếng Nhật (từ chuỗi Kanji+Kana hoặc Kana thuần) sang Romaji Hepburn có tách từ rõ ràng
 * (xử lý trợ từ は→wa, を→o, へ→e và tách sau trợ từ / đuôi câu lịch sự để không dính liền thành 1 chuỗi dài — #7).
 */
export function formatJapaneseSentenceRomaji(
  sentenceTarget: string | undefined,
  sentenceReading: string | undefined,
  wordIndex: Map<string, LangVocabItem>,
): string {
  const target = String(sentenceTarget ?? '').trim();
  const reading = String(sentenceReading ?? '').trim();
  if (!target && !reading) return '';

  // Nếu có target chứa Kanji/Kana và reading, tách theo cụm từ từ `target` khi khớp được hoặc chèn dấu cách thông minh trên reading
  const srcKana = reading && !/[\u4E00-\u9FFF]/.test(reading) ? reading : (!/[\u4E00-\u9FFF]/.test(target) ? target : '');
  if (!srcKana) {
    return resolveLangSentencePhonetic('ja', target, wordIndex);
  }
  if (/\s/.test(srcKana)) {
    return srcKana
      .split(/\s+/)
      .filter(Boolean)
      .map((tok) => (tok === 'は' ? 'wa' : tok === 'を' ? 'o' : tok === 'へ' ? 'e' : kanaToRomaji(tok)))
      .join(' ');
  }

  // Tách ranh giới từ tiếng Nhật thông minh (từ vựng trong wordIndex + đuôi câu lịch sự + trợ từ)
  const boundaryTokens: string[] = [];
  const kanaSource = srcKana;
  const knownKanas = new Set<string>([
    'おはようございます', 'ありがとうございます', 'おやすみなさい', 'すみませんでした', 'はじめまして',
    'こんにちは', 'こんばんは', 'さようなら', 'ありがとう', 'すみません', 'ごめんなさい', 'いらっしゃいませ',
    'わたし', 'あなた', 'わたしたち', 'がくせい', 'せんせい', 'ともだち', 'かぞく', 'なまえ', 'げんき',
    'にほんご', 'にほん', 'べとなむ', 'きょう', 'あした', 'きのう', 'まいにち', 'いま', 'てんき', 'じかん',
    'がっこう', 'かいしゃ', 'でんしゃ', 'えき', 'みず', 'ごはん', 'りんご', 'みかん', 'ばなな', 'おちゃ',
    'おいしい', 'おおきい', 'ちいさい', 'あたらしい', 'ふるい', 'たかい', 'やすい', 'たのしい', 'きれい',
    'ください', 'ています', 'ていました', 'たいです', 'ましょう', 'でしょう', 'ませんでした', 'ました', 'ません', 'でした', 'ですか', 'ますか', 'です', 'ます',
  ]);
  for (const w of wordIndex.values()) {
    const r = (w.reading || w.text || '').trim();
    if (r.length >= 2 && /^[\u3040-\u30FFー]+$/.test(r)) knownKanas.add(r);
  }
  const sortedKanas = Array.from(knownKanas).sort((a, b) => b.length - a.length);
  const PARTICLES = new Set(['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ']);
  const PUNCT = /^[。、！？,.!?「」『』・]$/;

  let pos = 0;
  let buf = '';
  const flushBuf = () => {
    if (buf) {
      boundaryTokens.push(buf);
      buf = '';
    }
  };
  while (pos < kanaSource.length) {
    const ch = kanaSource[pos];
    if (PUNCT.test(ch)) {
      flushBuf();
      boundaryTokens.push(ch);
      pos += 1;
      continue;
    }
    let matchedWord = '';
    for (const kw of sortedKanas) {
      if (kanaSource.startsWith(kw, pos)) {
        matchedWord = kw;
        break;
      }
    }
    if (matchedWord) {
      flushBuf();
      boundaryTokens.push(matchedWord);
      pos += matchedWord.length;
      continue;
    }
    if (PARTICLES.has(ch) && (buf.length > 0 || boundaryTokens.length > 0)) {
      flushBuf();
      boundaryTokens.push(ch);
      pos += 1;
      continue;
    }
    buf += ch;
    pos += 1;
  }
  flushBuf();

  const out: string[] = [];
  for (const tok of boundaryTokens) {
    if (PUNCT.test(tok)) {
      const asciiPunct = tok === '。' ? '.' : tok === '、' ? ',' : tok === '！' ? '!' : tok === '？' ? '?' : tok;
      if (out.length > 0) out[out.length - 1] += asciiPunct;
      else out.push(asciiPunct);
    } else if (tok === 'は' && out.length > 0) {
      out.push('wa');
    } else if (tok === 'を') {
      out.push('o');
    } else if (tok === 'へ' && out.length > 0) {
      out.push('e');
    } else {
      out.push(kanaToRomaji(tok));
    }
  }
  return out.join(' ').replace(/\s+([.,!?])/g, '$1').trim();
}

/**
 * Dựng dòng phiên âm cho cả câu (dùng cho `translate-to-vi` EN, `pattern-cloze` và `quick-speak` fallback).
 * Bảo toàn vị trí ô trống (`___` / `＿＿`) để câu đề `pattern-cloze` đọc được trọn vẹn mà không lộ đáp án.
 */
export function resolveLangSentencePhonetic(
  lang: LangCode,
  sentence: string | undefined,
  wordIndex: Map<string, LangVocabItem>,
  enAccent: IpaAccentSystem = 'en-US',
): string {
  const clean = String(sentence ?? '').trim();
  if (!clean) return '';

  // Bảo toàn ô trống dạng ___ hoặc ＿＿ trong khung pattern-cloze
  if (/[_＿]{2,}/.test(clean)) {
    const segments = clean.split(/[_＿]{2,}/);
    const rendered = segments.map((seg) => resolveLangSentencePhonetic(lang, seg, wordIndex, enAccent));
    if (rendered.some((s) => s.length > 0)) {
      return rendered
        .map((s) => s.trim())
        .join(' ___ ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
    return '';
  }

  if (lang === 'en') {
    const tokens = clean.split(/[\s—–]+/).filter(Boolean);
    const out = tokens
      .map((tok) => {
        const hit = lookupEnSingleWordIpa(tok, wordIndex, enAccent);
        if (hit) return hit;
        const stripped = stripEdgePunct(tok);
        return stripped ? `[${stripped}]` : '';
      })
      .filter(Boolean);
    return out.join(' ');
  }
  // JA
  if (!/[\u4E00-\u9FFF]/.test(clean) && /[\u3040-\u30FF]/.test(clean)) {
    return kanaToRomaji(clean);
  }
  const direct = resolveLangTokenPhonetic('ja', clean, wordIndex);
  if (direct) return direct;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    const mapped = parts.map((p) => resolveLangTokenPhonetic('ja', p, wordIndex)).filter(Boolean);
    if (mapped.length > 0) return mapped.join(' ');
  }
  return '';
}
