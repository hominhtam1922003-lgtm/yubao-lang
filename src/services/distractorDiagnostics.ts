/**
 * Bộ phân loại quan hệ đáp án nhiễu & mã lỗi chẩn đoán 4 tầng (`distractorDiagnostics.ts`)
 * Phục vụ YL-003 (chặn đồng âm tuyệt đối), YL-004 (gắn diagTag / relationTags cho mọi nhiễu),
 * và nền dữ liệu cho bot theo dõi lỗi (YL-145).
 *
 * Luật bất biến:
 * - Sai do mục chưa dạy (`untaught` / `untaught-distractor`) KHÔNG BAO GIỜ tính là lỗi người học.
 * - Mọi đáp án nhiễu trong phiên mô phỏng phải mang >= 1 `diagTag` hợp lệ.
 */

import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { normalizePinyinInput } from './translationGrader';

export type DistractorRelationTag =
  | 'untaught-distractor'
  | 'homophone'
  | 'tone-only'
  | 'initial-only'
  | 'final-only'
  | 'lookalike-char'
  | 'keigo-register'
  | 'antonym'
  | 'near-synonym'
  | 'grammar-form'
  | 'same-radical'
  | 'same-topic'
  | 'same-pos'
  | 'same-length'
  | 'same-stage';

export const VALID_DIAG_TAGS: ReadonlySet<DistractorRelationTag> = new Set<DistractorRelationTag>([
  'untaught-distractor',
  'homophone',
  'tone-only',
  'initial-only',
  'final-only',
  'lookalike-char',
  'keigo-register',
  'antonym',
  'near-synonym',
  'grammar-form',
  'same-radical',
  'same-topic',
  'same-pos',
  'same-length',
  'same-stage',
]);

export interface DistractorRelationInfo {
  primary: DistractorRelationTag;
  tags: DistractorRelationTag[];
  score: number;
  untaught?: boolean;
  detail?: string;
}

/** Chuẩn hóa Pinyin giữ nguyên thanh điệu để phát hiện đồng âm tuyệt đối (vd: 他/她/它 -> tā). */
export function normalizeExactPinyinKey(pinyin: string): string {
  return (pinyin || '')
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()—–，。！？、]/g, '')
    .replace(/\s+/g, '');
}

/** Nhận diện thanh điệu 1..5 của 1 âm tiết Pinyin. */
function syllableTone(syl: string): 1 | 2 | 3 | 4 | 5 {
  const s = syl.trim().toLowerCase();
  if (/[āēīōūǖ]/.test(s)) return 1;
  if (/[áéíóúǘ]/.test(s)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(s)) return 3;
  if (/[àèìòùǜ]/.test(s)) return 4;
  return 5;
}

const PINYIN_INITIALS = [
  'zh', 'ch', 'sh',
  'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w',
];

export interface ParsedPinyinSyllable {
  raw: string;
  base: string;
  initial: string;
  final: string;
  tone: 1 | 2 | 3 | 4 | 5;
}

const parsedPinyinCache = new Map<string, ParsedPinyinSyllable[]>();

export function parsePinyinSyllables(pinyin: string): ParsedPinyinSyllable[] {
  const cached = parsedPinyinCache.get(pinyin);
  if (cached) return cached;
  const tokens = (pinyin || '')
    .replace(/[.,!?;:"'“”‘’()—–，。！？、]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => /[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(tok));

  const parsed = tokens.map((tok) => {
    const tone = syllableTone(tok);
    const base = normalizePinyinInput(tok);
    let initial = '';
    for (const init of PINYIN_INITIALS) {
      if (base.startsWith(init)) {
        initial = init;
        break;
      }
    }
    const final = base.slice(initial.length);
    return { raw: tok.toLowerCase(), base, initial, final, tone };
  });
  if (parsedPinyinCache.size > 4000) parsedPinyinCache.clear();
  parsedPinyinCache.set(pinyin, parsed);
  return parsed;
}

const CONFUSABLE_INITIAL_PAIRS = new Set<string>([
  'zh-ch', 'ch-zh', 'z-c', 'c-z', 'sh-s', 's-sh', 'zh-z', 'z-zh', 'ch-c', 'c-ch',
  'n-l', 'l-n', 'r-l', 'l-r', 'j-q', 'q-j', 'q-x', 'x-q', 'j-x', 'x-j',
  'b-p', 'p-b', 'd-t', 't-d', 'g-k', 'k-g', 'f-h', 'h-f', 'zh-j', 'j-zh', 'ch-q', 'q-ch', 'sh-x', 'x-sh',
]);

const CONFUSABLE_FINAL_PAIRS = new Set<string>([
  'an-ang', 'ang-an', 'en-eng', 'eng-en', 'in-ing', 'ing-in',
  'ian-iang', 'iang-ian', 'uan-uang', 'uang-uan',
  'u-v', 'v-u', 'u-iu', 'iu-u', 'ao-ou', 'ou-ao', 'ai-ei', 'ei-ai', 'uo-ou', 'ou-uo',
]);

export function detectZhPhoneticRelation(
  targetPinyin: string,
  candPinyin: string,
): { tag: 'homophone' | 'tone-only' | 'initial-only' | 'final-only'; detail?: string } | null {
  const tKey = normalizeExactPinyinKey(targetPinyin);
  const cKey = normalizeExactPinyinKey(candPinyin);
  if (!tKey || !cKey) return null;

  if (tKey === cKey) {
    return { tag: 'homophone', detail: tKey };
  }

  const tSyls = parsePinyinSyllables(targetPinyin);
  const cSyls = parsePinyinSyllables(candPinyin);
  if (tSyls.length === 0 || cSyls.length === 0) return null;

  // 1. Cùng toàn bộ âm tiết không thanh, chỉ khác thanh điệu -> tone-only
  if (tSyls.length === cSyls.length && tSyls.every((s, i) => s.base === cSyls[i].base)) {
    const diffIdx = tSyls.findIndex((s, i) => s.tone !== cSyls[i].tone);
    const detail = diffIdx >= 0 ? `${tSyls[diffIdx].tone}->${cSyls[diffIdx].tone}` : 'tone';
    return { tag: 'tone-only', detail };
  }

  // Nếu từ ghép có ít nhất 1 âm tiết trùng base khác thanh ở cùng vị trí và độ dài bằng nhau
  if (tSyls.length === cSyls.length && tSyls[0].base === cSyls[0].base && tSyls[0].tone !== cSyls[0].tone) {
    return { tag: 'tone-only', detail: `${tSyls[0].tone}->${cSyls[0].tone}` };
  }

  const t0 = tSyls[0];
  const c0 = cSyls[0];

  // 2. Cùng vần, khác âm đầu -> initial-only
  if (t0.final && t0.final === c0.final && t0.initial !== c0.initial) {
    const pair = `${t0.initial || '0'}-${c0.initial || '0'}`;
    if (CONFUSABLE_INITIAL_PAIRS.has(pair) || t0.tone === c0.tone || tSyls.length === 1) {
      return { tag: 'initial-only', detail: pair };
    }
  }

  // 3. Cùng âm đầu, khác vần -> final-only
  if (t0.initial === c0.initial && t0.final !== c0.final) {
    const pair = `${t0.final}-${c0.final}`;
    if (CONFUSABLE_FINAL_PAIRS.has(pair) || (t0.initial && t0.tone === c0.tone && tSyls.length === 1)) {
      return { tag: 'final-only', detail: pair };
    }
  }

  return null;
}

const VI_STOP_TOKENS = new Set([
  'cái', 'con', 'người', 'một', 'sự', 'việc', 'của', 'cho', 'với', 'để', 'trong', 'ngoài',
  'là', 'có', 'và', 'hoặc', 'hay', 'được', 'bị', 'rất', 'lắm', 'quá', 'khi', 'từ', 'đến',
  'làm', 'ra', 'vào', 'lên', 'xuống', 'đi', 'lại', 'theo', 'về', 'ở', 'tại', 'như', 'cách',
]);

const meaningSenseCache = new Map<string, { phrases: Set<string>; tokens: Set<string> }>();

function extractMeaningSenses(meaningVi: string): { phrases: Set<string>; tokens: Set<string> } {
  const cached = meaningSenseCache.get(meaningVi);
  if (cached) return cached;
  const clean = (meaningVi || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .trim();
  const phrases = new Set(
    clean
      .split(/[,;/·]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2),
  );
  const tokens = new Set<string>();
  for (const ph of phrases) {
    for (const tok of ph.split(/\s+/)) {
      const t = tok.replace(/[^\p{L}\p{N}]/gu, '');
      if (t.length >= 2 && !VI_STOP_TOKENS.has(t)) {
        tokens.add(t);
      }
    }
  }
  const result = { phrases, tokens };
  if (meaningSenseCache.size > 4000) meaningSenseCache.clear();
  meaningSenseCache.set(meaningVi, result);
  return result;
}

/** Phát hiện chồng lấn nghĩa / từ gần nghĩa tiếng Việt (YL-004 / YL-026). */
export function detectSenseOverlap(meaningA: string, meaningB: string): boolean {
  const a = extractMeaningSenses(meaningA);
  const b = extractMeaningSenses(meaningB);
  for (const p of a.phrases) {
    if (b.phrases.has(p)) return true;
  }
  let sharedTokens = 0;
  for (const t of a.tokens) {
    if (b.tokens.has(t)) sharedTokens += 1;
  }
  const minSize = Math.min(a.tokens.size, b.tokens.size);
  if (minSize === 0) return false;
  return (minSize === 1 && sharedTokens === 1) || sharedTokens >= 2;
}

const ZH_ANTONYM_PAIRS: [string, string][] = [
  ['大', '小'], ['好', '坏'], ['来', '去'], ['多', '少'], ['高', '矮'],
  ['热', '冷'], ['快', '慢'], ['早', '晚'], ['开', '关'], ['买', '卖'],
  ['男', '女'], ['上', '下'], ['左', '右'], ['前', '后'], ['新', '旧'],
  ['长', '短'], ['远', '近'], ['对', '错'], ['黑', '白'], ['轻', '重'],
  ['容易', '难'], ['便宜', '贵'], ['高兴', '难过'], ['喜欢', '讨厌'],
  ['开始', '结束'], ['进', '出'], ['问', '答'], ['哭', '笑'], ['真', '假'],
  ['胖', '瘦'], ['忙', '闲'], ['里面', '外面'], ['早上', '晚上'], ['白天', '晚上'],
];

const EN_ANTONYM_PAIRS: [string, string][] = [
  ['big', 'small'], ['large', 'small'], ['hot', 'cold'], ['warm', 'cool'],
  ['good', 'bad'], ['fast', 'slow'], ['quick', 'slow'], ['early', 'late'],
  ['open', 'close'], ['buy', 'sell'], ['happy', 'sad'], ['new', 'old'],
  ['young', 'old'], ['high', 'low'], ['tall', 'short'], ['long', 'short'],
  ['easy', 'hard'], ['easy', 'difficult'], ['cheap', 'expensive'], ['right', 'wrong'],
  ['right', 'left'], ['yes', 'no'], ['up', 'down'], ['in', 'out'],
  ['come', 'go'], ['give', 'take'], ['start', 'finish'], ['begin', 'end'],
  ['light', 'dark'], ['heavy', 'light'], ['rich', 'poor'], ['strong', 'weak'],
  ['clean', 'dirty'], ['full', 'empty'], ['near', 'far'], ['love', 'hate'],
];

const JA_ANTONYM_PAIRS: [string, string][] = [
  ['大きい', '小さい'], ['暑い', '寒い'], ['熱い', '冷たい'], ['高い', '安い'],
  ['高い', '低い'], ['新しい', '古い'], ['早い', '遅い'], ['速い', '遅い'],
  ['多い', '少ない'], ['長い', '短い'], ['いい', '悪い'], ['良い', '悪い'],
  ['来る', '行く'], ['開ける', '閉める'], ['買う', '売る'], ['近い', '遠い'],
  ['難しい', '易しい'], ['難しい', '簡単'], ['上', '下'], ['前', '後ろ'],
  ['右', '左'], ['男', '女'], ['朝', '夜'], ['白', '黒'],
  ['明るい', '暗い'], ['重い', '軽い'], ['強い', '弱い'], ['好き', '嫌い'],
];

function buildBidirectionalSet(pairs: [string, string][]): Set<string> {
  const s = new Set<string>();
  for (const [a, b] of pairs) {
    const la = a.toLowerCase();
    const lb = b.toLowerCase();
    s.add(`${la}|${lb}`);
    s.add(`${lb}|${la}`);
  }
  return s;
}

const ANTONYM_SETS = {
  zh: buildBidirectionalSet(ZH_ANTONYM_PAIRS),
  en: buildBidirectionalSet(EN_ANTONYM_PAIRS),
  ja: buildBidirectionalSet(JA_ANTONYM_PAIRS),
};

export function detectAntonym(lang: 'zh' | 'en' | 'ja', textA: string, textB: string): boolean {
  const key = `${textA.trim().toLowerCase()}|${textB.trim().toLowerCase()}`;
  return ANTONYM_SETS[lang].has(key);
}

const ZH_LOOKALIKE_GROUPS: string[][] = [
  ['人', '入', '八'], ['大', '太', '天', '夫'], ['日', '目', '白', '百', '自'],
  ['木', '本', '体', '休', '禾'], ['买', '卖'], ['己', '已', '巳'],
  ['土', '士'], ['未', '末'], ['午', '牛'], ['问', '间', '闻'],
  ['请', '清', '晴', '情', '睛'], ['吗', '妈', '马', '骂'],
  ['他', '她', '它', '地'], ['在', '再'], ['做', '坐', '座'],
  ['喝', '渴'], ['找', '我', '钱'], ['看', '着'], ['千', '干', '于'],
  ['王', '玉', '主', '住'], ['今', '令', '冷'], ['两', '雨'],
  ['几', '儿'], ['见', '贝'], ['气', '汽'], ['字', '学'],
  ['明', '朋'], ['早', '草'], ['话', '活'], ['说', '读'],
  ['走', '足'], ['听', '近'], ['远', '运'], ['快', '块'],
  ['洗', '先'], ['候', '后'], ['左', '右'], ['外', '处'],
];

const BUILTIN_ZH_LOOKALIKES = (() => {
  const map = new Map<string, Set<string>>();
  for (const grp of ZH_LOOKALIKE_GROUPS) {
    for (const c of grp) {
      let set = map.get(c);
      if (!set) {
        set = new Set<string>();
        map.set(c, set);
      }
      for (const other of grp) {
        if (other !== c) set.add(other);
      }
    }
  }
  return map;
})();

export function detectZhLookalike(
  hanziA: string,
  hanziB: string,
  extraIndex?: Map<string, Set<string>>,
): boolean {
  if (!hanziA || !hanziB || hanziA === hanziB) return false;
  const charsA = Array.from(hanziA.replace(/[^\u4e00-\u9fff]/g, ''));
  const charsB = Array.from(hanziB.replace(/[^\u4e00-\u9fff]/g, ''));
  if (charsA.length === 0 || charsB.length === 0) return false;

  // Từ 2+ chữ chia sẻ chung ít nhất 1 chữ Hán (vd 老师 / 老板, 早上 / 晚上)
  if ((charsA.length >= 2 || charsB.length >= 2) && charsA.some((c) => charsB.includes(c))) {
    return true;
  }

  for (const ca of charsA) {
    const builtin = BUILTIN_ZH_LOOKALIKES.get(ca);
    const custom = extraIndex?.get(ca);
    for (const cb of charsB) {
      if (ca === cb) continue;
      if (builtin?.has(cb) || custom?.has(cb)) return true;
    }
  }
  return false;
}

const ZH_GRAMMAR_WORDS = new Set([
  '的', '得', '地', '了', '过', '着', '吗', '呢', '吧', '啊', '呀',
  '不', '没', '没有', '别', '把', '被', '比', '跟', '和', '与',
  '在', '正在', '就', '才', '都', '也', '还', '又', '再', '很', '太', '最', '更',
  '个', '只', '条', '本', '张', '杯', '件', '位', '双', '辆', '块', '元', '岁', '次',
  '因为', '所以', '虽然', '但是', '如果', '还是', '或者', '一边', '不但', '而且',
]);

const ZH_GRAMMAR_POS = /trợ từ|lượng từ|giới từ|liên từ|phó từ|đại từ/i;

const EN_GRAMMAR_WORDS = new Set([
  'a', 'an', 'the', 'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall', 'should',
  'can', 'could', 'may', 'might', 'must',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about', 'into', 'between', 'under', 'over',
  'this', 'that', 'these', 'those', 'some', 'any', 'much', 'many', 'few', 'little',
  'and', 'or', 'but', 'so', 'because', 'although', 'despite', 'if', 'unless', 'while', 'when',
]);

const JA_GRAMMAR_WORDS = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ',
  'から', 'まで', 'より', 'ので', 'のに', 'けれど', 'でも', 'そして', 'だから',
  'これ', 'それ', 'あれ', 'どれ', 'ここ', 'そこ', 'あそこ', 'どこ',
  'この', 'その', 'あの', 'どの', 'です', 'ます', 'だ', 'ない', 'ください',
]);

const JA_KEIGO_MARKERS = [
  'ございます', 'いらっしゃ', '召し上が', 'いただ', 'くださ', 'おっしゃ',
  '申し', '拝見', 'ご覧', 'なさ', 'いたし', 'ご存じ', '存じ', '参り', '参る',
  'わたくし', 'お元気', 'お名前', 'お疲れ', 'すみません', '申し訳',
];

function detectJaKeigoRegister(a: LangVocabItem, b: LangVocabItem): boolean {
  const ta = a.text.trim();
  const tb = b.text.trim();
  const aPolite = JA_KEIGO_MARKERS.some((m) => ta.includes(m)) || /(ます|です)$/.test(ta) || /^[おご][\u4e00-\u9fff]/.test(ta);
  const bPolite = JA_KEIGO_MARKERS.some((m) => tb.includes(m)) || /(ます|です)$/.test(tb) || /^[おご][\u4e00-\u9fff]/.test(tb);
  if (aPolite !== bPolite) {
    // Khác bậc lịch sự nhưng cùng ngữ nghĩa hoặc chia sẻ gốc (vd ありがとう vs ありがとうございます, 行く vs 行きます)
    if (detectSenseOverlap(a.meaningVi, b.meaningVi)) return true;
    const minPrefix = Math.min(ta.length, tb.length);
    if (minPrefix >= 2 && (ta.startsWith(tb.slice(0, minPrefix)) || tb.startsWith(ta.slice(0, minPrefix)))) {
      return true;
    }
    if (aPolite && ta.includes(tb) && tb.length >= 2) return true;
    if (bPolite && tb.includes(ta) && ta.length >= 2) return true;
  }
  return false;
}

function simpleEditDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

const ZH_PRIORITY: DistractorRelationTag[] = [
  'untaught-distractor',
  'homophone',
  'tone-only',
  'initial-only',
  'final-only',
  'lookalike-char',
  'antonym',
  'near-synonym',
  'grammar-form',
  'same-radical',
  'same-topic',
  'same-pos',
  'same-length',
  'same-stage',
];

const LANG_PRIORITY: DistractorRelationTag[] = [
  'untaught-distractor',
  'homophone',
  'keigo-register',
  'antonym',
  'near-synonym',
  'grammar-form',
  'lookalike-char',
  'same-topic',
  'same-pos',
  'same-length',
  'same-stage',
];

/**
 * Phân tích đầy đủ quan hệ chẩn đoán + điểm ưu tiên giữa từ đích và ứng viên nhiễu (ZH).
 */
export function analyzeZhDistractorRelation(
  target: WordItem,
  cand: WordItem,
  opts: {
    topicSet?: Set<string>;
    preferPhonetic?: boolean;
    lookalikeIndex?: Map<string, Set<string>>;
    untaught?: boolean;
  } = {},
): DistractorRelationInfo {
  const tags = new Set<DistractorRelationTag>();
  let score = 0;
  let detail: string | undefined;

  if (opts.untaught) {
    tags.add('untaught-distractor');
  }

  const phon = detectZhPhoneticRelation(target.pinyin, cand.pinyin);
  if (phon) {
    tags.add(phon.tag);
    detail = phon.detail;
    if (opts.preferPhonetic) {
      if (phon.tag === 'tone-only') score += 48;
      else if (phon.tag === 'initial-only') score += 32;
      else if (phon.tag === 'final-only') score += 28;
      else if (phon.tag === 'homophone') score += 20;
    } else {
      if (phon.tag === 'tone-only') score += 16;
      else if (phon.tag === 'homophone') score += 18;
    }
  } else if (opts.preferPhonetic) {
    const targetFirstPy = normalizePinyinInput(target.pinyin.split(/\s+/)[0] ?? '');
    const candFirstPy = normalizePinyinInput(cand.pinyin.split(/\s+/)[0] ?? '');
    const targetInit = targetFirstPy.slice(0, 2);
    if (candFirstPy && candFirstPy === targetFirstPy) score += 40;
    else if (targetInit && candFirstPy.startsWith(targetInit)) score += 22;
  }

  if (detectZhLookalike(target.hanzi, cand.hanzi, opts.lookalikeIndex)) {
    tags.add('lookalike-char');
    score += 24;
  }

  if (detectAntonym('zh', target.hanzi, cand.hanzi)) {
    tags.add('antonym');
    score += 22;
  }

  if (detectSenseOverlap(target.meaningVi, cand.meaningVi)) {
    tags.add('near-synonym');
    score += 10;
  }

  if (
    (ZH_GRAMMAR_WORDS.has(target.hanzi.trim()) && ZH_GRAMMAR_WORDS.has(cand.hanzi.trim())) ||
    (target.partOfSpeech &&
      cand.partOfSpeech &&
      ZH_GRAMMAR_POS.test(target.partOfSpeech) &&
      ZH_GRAMMAR_POS.test(cand.partOfSpeech))
  ) {
    tags.add('grammar-form');
    score += 18;
  }

  if (cand.radical && target.radical && cand.radical === target.radical) {
    tags.add('same-radical');
    score += 26;
  }

  if (opts.topicSet?.has(cand.id) || (typeof cand.topicId === 'number' && cand.topicId === target.topicId)) {
    tags.add('same-topic');
    score += 30;
  }

  if (cand.partOfSpeech && target.partOfSpeech && cand.partOfSpeech === target.partOfSpeech) {
    tags.add('same-pos');
    score += 14;
  }

  if (cand.hanzi.length === target.hanzi.length) {
    tags.add('same-length');
    score += 12;
  }

  if (tags.size === 0 || (tags.size === 1 && tags.has('untaught-distractor'))) {
    tags.add('same-stage');
  }

  const orderedTags = ZH_PRIORITY.filter((t) => tags.has(t));
  const primary = orderedTags[0] ?? 'same-stage';
  return {
    primary,
    tags: orderedTags,
    score,
    untaught: opts.untaught || undefined,
    detail,
  };
}

/**
 * Phân tích đầy đủ quan hệ chẩn đoán + điểm ưu tiên giữa từ đích và ứng viên nhiễu (EN / JA).
 */
export function analyzeLangDistractorRelation(
  lang: LangCode,
  target: LangVocabItem,
  cand: LangVocabItem,
  opts: {
    preferredIds?: Set<string>;
    untaught?: boolean;
  } = {},
): DistractorRelationInfo {
  const tags = new Set<DistractorRelationTag>();
  let score = 0;
  let detail: string | undefined;

  if (opts.untaught) {
    tags.add('untaught-distractor');
  }

  const tp = (target.phonetic || '').trim().toLowerCase();
  const cp = (cand.phonetic || '').trim().toLowerCase();
  const tr = (target.reading || '').trim().toLowerCase();
  const cr = (cand.reading || '').trim().toLowerCase();
  if ((tp && tp === cp) || (tr && cr && tr === cr)) {
    tags.add('homophone');
    detail = tr || tp;
    score += 20;
  }

  if (lang === 'ja' && detectJaKeigoRegister(target, cand)) {
    tags.add('keigo-register');
    score += 28;
  }

  if (detectAntonym(lang, target.text, cand.text)) {
    tags.add('antonym');
    score += 22;
  }

  if (detectSenseOverlap(target.meaningVi, cand.meaningVi)) {
    tags.add('near-synonym');
    score += 10;
  }

  if (lang === 'en') {
    const lt = target.text.trim().toLowerCase();
    const lc = cand.text.trim().toLowerCase();
    if (EN_GRAMMAR_WORDS.has(lt) && EN_GRAMMAR_WORDS.has(lc)) {
      tags.add('grammar-form');
      score += 18;
    }
    if (
      lt.length >= 3 &&
      lc.length >= 3 &&
      Math.abs(lt.length - lc.length) <= 2 &&
      (lt[0] === lc[0] || lt[lt.length - 1] === lc[lc.length - 1]) &&
      simpleEditDistance(lt, lc) <= 2
    ) {
      tags.add('lookalike-char');
      score += 18;
    }
  } else {
    if (JA_GRAMMAR_WORDS.has(target.text.trim()) && JA_GRAMMAR_WORDS.has(cand.text.trim())) {
      tags.add('grammar-form');
      score += 18;
    }
    const tKanji = Array.from(target.text.replace(/[^\u4e00-\u9fff]/g, ''));
    const cKanji = Array.from(cand.text.replace(/[^\u4e00-\u9fff]/g, ''));
    if (tKanji.length > 0 && cKanji.length > 0 && tKanji.some((k) => cKanji.includes(k))) {
      tags.add('lookalike-char');
      score += 20;
    }
  }

  if (opts.preferredIds?.has(cand.id)) {
    score += 45;
  }

  const targetStage = Math.ceil(target.unitId / 4);
  if (cand.unitId === target.unitId) {
    tags.add('same-topic');
    score += 35;
  } else if (Math.ceil(cand.unitId / 4) === targetStage) {
    tags.add('same-stage');
    score += 18;
  }

  if (cand.pos && target.pos && cand.pos === target.pos) {
    tags.add('same-pos');
    score += 16;
  }

  if (Math.abs(cand.text.length - target.text.length) <= 3) {
    tags.add('same-length');
    score += 8;
  }

  if (tags.size === 0 || (tags.size === 1 && tags.has('untaught-distractor'))) {
    tags.add('same-stage');
  }

  const orderedTags = LANG_PRIORITY.filter((t) => tags.has(t));
  const primary = orderedTags[0] ?? 'same-stage';
  return {
    primary,
    tags: orderedTags,
    score,
    untaught: opts.untaught || undefined,
    detail,
  };
}

/**
 * Suy thẻ chẩn đoán ngược tại runtime cho các câu hỏi/mẫu câu tiền biên soạn (ZH) từ words.json (YL-004).
 */
export function inferPrebakedZhOptionDiag(
  answerHanzi: string,
  optionHanzi: string,
  optionPinyin: string | undefined,
  optionMeaningVi: string | undefined,
  wordsByHanzi: Map<string, WordItem>,
  defaultTag: DistractorRelationTag = 'grammar-form',
): { diagTag: DistractorRelationTag; relationTags: DistractorRelationTag[]; diagDetail?: string } {
  const targetWord = wordsByHanzi.get(answerHanzi.trim());
  const candWord = wordsByHanzi.get(optionHanzi.trim());
  if (targetWord && candWord && targetWord.id !== candWord.id) {
    const rel = analyzeZhDistractorRelation(targetWord, candWord, { preferPhonetic: true });
    const tags = rel.tags.includes(defaultTag) ? rel.tags : [...rel.tags, defaultTag];
    return { diagTag: rel.primary, relationTags: tags, diagDetail: rel.detail };
  }
  if (targetWord && optionPinyin) {
    const phon = detectZhPhoneticRelation(targetWord.pinyin, optionPinyin);
    if (phon) {
      return { diagTag: phon.tag, relationTags: [phon.tag, defaultTag], diagDetail: phon.detail };
    }
  }
  if (targetWord && optionMeaningVi && detectSenseOverlap(targetWord.meaningVi, optionMeaningVi)) {
    return { diagTag: 'near-synonym', relationTags: ['near-synonym', defaultTag] };
  }
  if (detectZhLookalike(answerHanzi, optionHanzi)) {
    return { diagTag: 'lookalike-char', relationTags: ['lookalike-char', defaultTag] };
  }
  return { diagTag: defaultTag, relationTags: [defaultTag] };
}

/**
 * Suy thẻ chẩn đoán ngược tại runtime cho câu tiền biên soạn EN/JA từ kho từ khóa học (YL-004).
 */
export function inferPrebakedLangOptionDiag(
  lang: LangCode,
  answerText: string,
  optionText: string,
  wordsByText: Map<string, LangVocabItem>,
  defaultTag: DistractorRelationTag = 'grammar-form',
): { diagTag: DistractorRelationTag; relationTags: DistractorRelationTag[]; diagDetail?: string } {
  const targetWord = wordsByText.get(answerText.trim().toLowerCase());
  const candWord = wordsByText.get(optionText.trim().toLowerCase());
  if (targetWord && candWord && targetWord.id !== candWord.id) {
    const rel = analyzeLangDistractorRelation(lang, targetWord, candWord);
    const tags = rel.tags.includes(defaultTag) ? rel.tags : [...rel.tags, defaultTag];
    return { diagTag: rel.primary, relationTags: tags, diagDetail: rel.detail };
  }
  if (detectAntonym(lang, answerText, optionText)) {
    return { diagTag: 'antonym', relationTags: ['antonym', defaultTag] };
  }
  return { diagTag: defaultTag, relationTags: [defaultTag] };
}

/** Suy kỹ năng (tầng 2 của mã chẩn đoán 4 tầng) từ dạng câu hỏi. */
function skillFromQuestionKind(kind: string): 'listen' | 'read' | 'write' | 'speak' {
  if (
    kind === 'listen-hanzi' ||
    kind === 'listen-meaning' ||
    kind === 'listen-target' ||
    kind === 'listen-tap' ||
    kind === 'tone-identify' ||
    kind === 'tone-pair'
  ) {
    return 'listen';
  }
  if (kind === 'quick-speak') return 'speak';
  if (kind === 'word-bank' || kind === 'translate-to-target' || kind === 'stroke-mini') return 'write';
  return 'read';
}

/**
 * Bộ suy mã lỗi chẩn đoán 4 tầng: `ngôn ngữ.kỹ năng.nhóm.chi tiết` (YL-004 / YL-145).
 * VD: nhiễu `tone-only` ở câu nghe ZH -> `zh.listen.tone.3->2` (khớp `zh.listen.tone.*`).
 * Nếu `untaught = true` hoặc `diagTag === 'untaught-distractor'` -> `system.curriculum.untaught.distractor`.
 */
export function classifyDiagnosticCode(opts: {
  lang: 'zh' | 'en' | 'ja';
  kind: string;
  diagTag?: DistractorRelationTag;
  detail?: string;
  untaught?: boolean;
}): string {
  if (opts.untaught || opts.diagTag === 'untaught-distractor') {
    return 'system.curriculum.untaught.distractor';
  }

  const skill = skillFromQuestionKind(opts.kind);
  const tag = opts.diagTag ?? 'same-stage';
  const cleanDetail = (opts.detail || '').trim().replace(/\s+/g, '_');

  switch (tag) {
    case 'tone-only':
      return `${opts.lang}.${skill}.tone.${cleanDetail || 'confusion'}`;
    case 'initial-only':
      return `${opts.lang}.${skill}.initial.${cleanDetail || 'confusion'}`;
    case 'final-only':
      return `${opts.lang}.${skill}.final.${cleanDetail || 'confusion'}`;
    case 'homophone':
      return `${opts.lang}.${skill}.homophone.${cleanDetail || 'confusion'}`;
    case 'lookalike-char':
      return `${opts.lang}.${skill}.char.lookalike`;
    case 'same-radical':
      return `${opts.lang}.${skill}.char.radical`;
    case 'keigo-register':
      return `${opts.lang}.${skill}.register.keigo`;
    case 'grammar-form':
      return `${opts.lang}.${skill}.grammar.form`;
    case 'antonym':
      return `${opts.lang}.${skill}.vocab.antonym`;
    case 'near-synonym':
      return `${opts.lang}.${skill}.vocab.near-synonym`;
    case 'same-topic':
    case 'same-pos':
    case 'same-length':
    case 'same-stage':
    default:
      return `${opts.lang}.${skill}.vocab.${tag}`;
  }
}
