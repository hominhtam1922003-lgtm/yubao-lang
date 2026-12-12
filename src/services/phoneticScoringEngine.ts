/**
 * Bộ Chấm Phát Âm Âm Vị Trọng Số, Thanh Điệu F0 (40%), Mora Nhật & Pity (`phoneticScoringEngine.ts` — NC-MIC-02):
 * - Tiếng Anh: edit distance âm vị có trọng số (IPA / G2P nhẹ), phân biệt cặp tối thiểu (ship/sheep, three/tree, cat/cut)
 *   nhưng vẫn khoan dung nhẹ ở từ dài và phát hiện chính xác lỗi nhận dạng máy (vd: from → add).
 * - Tiếng Trung: 60% âm vị/âm tiết Pinyin (không phụ thuộc thanh điệu ASR) + 40% thanh điệu đo từ F0 âm học thật (`toneF0Core.ts`)
 *   — bảo toàn tuyệt đối quy tắc YL-013 (cấm suy lỗi thanh điệu từ chữ ASR, cấm hiện % giả).
 * - Tiếng Nhật: tách & chấm chuẩn theo từng mora (giữ riêng âm ngắt `っ` và trường âm `ー`).
 * - Ngưỡng theo nhóm tuổi: 4–6 (`0.50`), 7–11 (`0.60`), 12+ (`0.65`), Người lớn (`0.75`).
 * - Phân biệt `machine-uncertain` (`score < 0.35 && conf < 0.60` hoặc từ lệch hẳn không giao âm vị / `[unk]`) → 0 trừ tim.
 * - Luật pity 2 lần: cả `machine-uncertain` và `try-again` đều cộng bộ đếm pity → lần 2 cho qua không trừ tim.
 */

import { pinyin } from 'pinyin-pro';
import type { AgeBand } from './ageBandPolicy';
import type { ActiveLanguage } from './db';
import { extractNormalizedF0Contour, type NormalizedF0Contour } from './toneF0Core';
import { toSimplifiedHanzi } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';

export type PhoneticVerdict = 'passed' | 'try-again' | 'machine-uncertain' | 'pity-passed';
export type VisualMatchLevel = 'unclear' | 'near' | 'clear';

export interface PhoneticTokenFeedback {
  token: string;
  status: 'hit' | 'near' | 'miss';
  heard?: string;
}

export interface AgeEvaluationThresholds {
  ageBand: AgeBand;
  passScore: number;
  showNumericScore: boolean;
}

export interface WeightedPhoneticScore {
  verdict: PhoneticVerdict;
  verdictLabelVi: string;
  visualLevel: VisualMatchLevel;
  visualLevelLabelVi: string;
  /** Điểm chuẩn hoá nội bộ [0..1]; KHÔNG hiện % thô ra UI (YL-013). */
  score01: number;
  /** Điểm quy đổi thang 10 (chỉ hiển thị cho 12+ và Người lớn). */
  scoreOutOf10: number;
  ageThreshold: number;
  confidence: number;
  segmentScore01: number;
  toneScore01: number | null;
  f0Contour: NormalizedF0Contour | null;
  deductHeart: false;
  isMachineUncertain: boolean;
  reasonVi: string;
  tipVi: string;
  tokens: PhoneticTokenFeedback[];
  heardTranscript: string;
  showNumericScore: boolean;
}

export interface EvaluatePhoneticInput {
  lang: ActiveLanguage;
  expected: string;
  expectedReading?: string;
  expectedIpa?: string;
  transcript: string;
  alternatives?: Array<{ text: string; confidence?: number }>;
  confidence?: number;
  hadUnknownToken?: boolean;
  ageBand?: AgeBand;
  pcm16k?: Float32Array;
  sampleRate?: number;
}

export interface PityEvaluationState {
  attemptCount: number;
  verdict: PhoneticVerdict;
  pityActivated: boolean;
  remainingBeforePity: number;
  messageVi: string;
}

const AGE_PASS_THRESHOLD: Record<AgeBand, number> = {
  '4-6': 0.5,
  '7-11': 0.6,
  '12+': 0.65,
  adult: 0.75,
};

export function getAgeEvaluationThresholds(ageBand: AgeBand = 'adult'): AgeEvaluationThresholds {
  const passScore = AGE_PASS_THRESHOLD[ageBand] ?? 0.75;
  return {
    ageBand,
    passScore,
    showNumericScore: ageBand === '12+' || ageBand === 'adult',
  };
}

// ===========================================================================
// 1. TIẾNG ANH — IPA / G2P + Weighted Phoneme Levenshtein
// ===========================================================================

const EN_PHONEME_LEXICON: Record<string, string[]> = {
  from: ['F', 'R', 'AH', 'M'],
  add: ['AE', 'D'],
  ship: ['SH', 'IH', 'P'],
  sheep: ['SH', 'IY', 'P'],
  three: ['TH', 'R', 'IY'],
  tree: ['T', 'R', 'IY'],
  free: ['F', 'R', 'IY'],
  cat: ['K', 'AE', 'T'],
  cut: ['K', 'AH', 'T'],
  cap: ['K', 'AE', 'P'],
  cup: ['K', 'AH', 'P'],
  hat: ['HH', 'AE', 'T'],
  form: ['F', 'AO', 'R', 'M'],
  front: ['F', 'R', 'AH', 'N', 'T'],
  frame: ['F', 'R', 'EY', 'M'],
  hello: ['HH', 'AH', 'L', 'OW'],
  hi: ['HH', 'AY'],
  thanks: ['TH', 'AE', 'NG', 'K', 'S'],
  thank: ['TH', 'AE', 'NG', 'K'],
  you: ['Y', 'UW'],
  good: ['G', 'UH', 'D'],
  morning: ['M', 'AO', 'R', 'N', 'IH', 'NG'],
  water: ['W', 'AO', 'T', 'ER'],
  coffee: ['K', 'AO', 'F', 'IY'],
  tea: ['T', 'IY'],
  please: ['P', 'L', 'IY', 'Z'],
  sorry: ['S', 'AO', 'R', 'IY'],
  name: ['N', 'EY', 'M'],
  the: ['DH', 'AH'],
  this: ['DH', 'IH', 'S'],
  that: ['DH', 'AE', 'T'],
  think: ['TH', 'IH', 'NG', 'K'],
  eat: ['IY', 'T'],
  it: ['IH', 'T'],
  sit: ['S', 'IH', 'T'],
  seat: ['S', 'IY', 'T'],
  live: ['L', 'IH', 'V'],
  leave: ['L', 'IY', 'V'],
  rich: ['R', 'IH', 'CH'],
  reach: ['R', 'IY', 'CH'],
  bad: ['B', 'AE', 'D'],
  bed: ['B', 'EH', 'D'],
  man: ['M', 'AE', 'N'],
  men: ['M', 'EH', 'N'],
  apple: ['AE', 'P', 'AH', 'L'],
  book: ['B', 'UH', 'K'],
  school: ['S', 'K', 'UW', 'L'],
  friend: ['F', 'R', 'EH', 'N', 'D'],
  family: ['F', 'AE', 'M', 'AH', 'L', 'IY'],
  teacher: ['T', 'IY', 'CH', 'ER'],
  student: ['S', 'T', 'UW', 'D', 'AH', 'N', 'T'],
  one: ['W', 'AH', 'N'],
  two: ['T', 'UW'],
  four: ['F', 'AO', 'R'],
  five: ['F', 'AY', 'V'],
  six: ['S', 'IH', 'K', 'S'],
  seven: ['S', 'EH', 'V', 'AH', 'N'],
  eight: ['EY', 'T'],
  nine: ['N', 'AY', 'N'],
  ten: ['T', 'EH', 'N'],
  red: ['R', 'EH', 'D'],
  blue: ['B', 'L', 'UW'],
  green: ['G', 'R', 'IY', 'N'],
  yes: ['Y', 'EH', 'S'],
  no: ['N', 'OW'],
};

const IPA_TOKEN_PAIRS: Array<[RegExp, string]> = [
  [/^tʃ/, 'CH'],
  [/^dʒ/, 'JH'],
  [/^iː/, 'IY'],
  [/^uː/, 'UW'],
  [/^ɑː/, 'AA'],
  [/^ɔː/, 'AO'],
  [/^ɜː/, 'ER'],
  [/^eɪ/, 'EY'],
  [/^aɪ/, 'AY'],
  [/^ɔɪ/, 'OY'],
  [/^aʊ/, 'AW'],
  [/^oʊ/, 'OW'],
  [/^əʊ/, 'OW'],
  [/^ɪ/, 'IH'],
  [/^i/, 'IY'],
  [/^ɛ/, 'EH'],
  [/^e/, 'EH'],
  [/^æ/, 'AE'],
  [/^ʌ/, 'AH'],
  [/^ə/, 'AH'],
  [/^ʊ/, 'UH'],
  [/^u/, 'UW'],
  [/^ɑ/, 'AA'],
  [/^\u0252/, 'AA'],
  [/^ɔ/, 'AO'],
  [/^ʃ/, 'SH'],
  [/^ʒ/, 'ZH'],
  [/^θ/, 'TH'],
  [/^ð/, 'DH'],
  [/^ŋ/, 'NG'],
  [/^ɡ/, 'G'],
  [/^g/, 'G'],
  [/^ɹ/, 'R'],
  [/^r/, 'R'],
  [/^j/, 'Y'],
  [/^h/, 'HH'],
  [/^p/, 'P'],
  [/^b/, 'B'],
  [/^t/, 'T'],
  [/^d/, 'D'],
  [/^k/, 'K'],
  [/^f/, 'F'],
  [/^v/, 'V'],
  [/^s/, 'S'],
  [/^z/, 'Z'],
  [/^m/, 'M'],
  [/^n/, 'N'],
  [/^l/, 'L'],
  [/^w/, 'W'],
];

export function ipaToPhonemes(ipa: string): string[] {
  let s = (ipa ?? '').replace(/[/[\]ˈˌ.:\s]/g, '').trim();
  const out: string[] = [];
  while (s.length > 0) {
    let matched = false;
    for (const [rx, sym] of IPA_TOKEN_PAIRS) {
      const m = rx.exec(s);
      if (m) {
        out.push(sym);
        s = s.slice(m[0].length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      s = s.slice(1);
    }
  }
  return out;
}

export function englishWordToPhonemes(word: string, explicitIpa?: string): string[] {
  const clean = word.toLowerCase().replace(/[^a-z']/g, '').trim();
  if (!clean) return [];
  if (explicitIpa) {
    const parsed = ipaToPhonemes(explicitIpa);
    if (parsed.length > 0) return parsed;
  }
  if (EN_PHONEME_LEXICON[clean]) {
    return [...EN_PHONEME_LEXICON[clean]];
  }

  // Fallback Grapheme-to-Phoneme nhẹ phủ các cụm chính tả tiếng Anh phổ biến
  const rules: Array<[RegExp, string[]]> = [
    [/^tion/, ['SH', 'AH', 'N']],
    [/^sion/, ['ZH', 'AH', 'N']],
    [/^igh/, ['AY']],
    [/^th/, ['TH']],
    [/^sh/, ['SH']],
    [/^ch/, ['CH']],
    [/^ph/, ['F']],
    [/^wh/, ['W']],
    [/^ng/, ['NG']],
    [/^qu/, ['K', 'W']],
    [/^ck/, ['K']],
    [/^ee/, ['IY']],
    [/^ea/, ['IY']],
    [/^oo/, ['UW']],
    [/^ou/, ['AW']],
    [/^ow/, ['OW']],
    [/^ai/, ['EY']],
    [/^ay/, ['EY']],
    [/^oa/, ['OW']],
    [/^ar/, ['AA', 'R']],
    [/^er/, ['ER']],
    [/^ir/, ['ER']],
    [/^ur/, ['ER']],
    [/^or/, ['AO', 'R']],
    [/^a/, ['AE']],
    [/^e/, ['EH']],
    [/^i/, ['IH']],
    [/^o/, ['AA']],
    [/^u/, ['AH']],
    [/^y/, ['Y']],
    [/^b/, ['B']],
    [/^c/, ['K']],
    [/^d/, ['D']],
    [/^f/, ['F']],
    [/^g/, ['G']],
    [/^h/, ['HH']],
    [/^j/, ['JH']],
    [/^k/, ['K']],
    [/^l/, ['L']],
    [/^m/, ['M']],
    [/^n/, ['N']],
    [/^p/, ['P']],
    [/^r/, ['R']],
    [/^s/, ['S']],
    [/^t/, ['T']],
    [/^v/, ['V']],
    [/^w/, ['W']],
    [/^x/, ['K', 'S']],
    [/^z/, ['Z']],
  ];

  // Bỏ `e` câm ở cuối từ dài >= 3 (trừ he/she/we/me/be)
  let rest = clean.length >= 4 && clean.endsWith('e') && !/(ee|le)$/.test(clean) ? clean.slice(0, -1) : clean;
  const out: string[] = [];
  while (rest.length > 0) {
    let hit = false;
    for (const [rx, ph] of rules) {
      const m = rx.exec(rest);
      if (m) {
        for (const p of ph) {
          if (out[out.length - 1] !== p) out.push(p);
        }
        rest = rest.slice(m[0].length);
        hit = true;
        break;
      }
    }
    if (!hit) rest = rest.slice(1);
  }
  return out;
}

const EN_PAIR_COST = new Map<string, number>();
function addEnSymCost(a: string, b: string, cost: number): void {
  EN_PAIR_COST.set(`${a}|${b}`, cost);
  EN_PAIR_COST.set(`${b}|${a}`, cost);
}
// Cặp nguyên âm tối thiểu quan trọng — phạt đủ mạnh để nhận ra lệch nghĩa trên từ ngắn
addEnSymCost('IH', 'IY', 1.05); // ship vs sheep
addEnSymCost('AE', 'AH', 1.05); // cat vs cut
addEnSymCost('UH', 'UW', 1.0); // pull vs pool
addEnSymCost('AE', 'EH', 0.9); // bad vs bed
// Lỗi phụ âm phổ biến của người Việt
addEnSymCost('TH', 'T', 1.05); // three vs tree
addEnSymCost('TH', 'S', 0.8);
addEnSymCost('TH', 'F', 0.8);
addEnSymCost('DH', 'D', 0.8);
addEnSymCost('DH', 'Z', 0.75);
// Vô thanh / hữu thanh gần nhau ở câu dài (khoan dung nhẹ)
addEnSymCost('P', 'B', 0.55);
addEnSymCost('T', 'D', 0.55);
addEnSymCost('K', 'G', 0.55);
addEnSymCost('S', 'Z', 0.55);
addEnSymCost('F', 'V', 0.55);
addEnSymCost('SH', 'ZH', 0.55);
addEnSymCost('SH', 'S', 0.7);
addEnSymCost('R', 'L', 0.65);
addEnSymCost('N', 'NG', 0.5);
addEnSymCost('AH', 'ER', 0.5);
addEnSymCost('AA', 'AO', 0.45);

function enPhonemeSubCost(a: string, b: string): number {
  if (a === b) return 0;
  return EN_PAIR_COST.get(`${a}|${b}`) ?? 1.0;
}

function weightedEditDistance(
  a: readonly string[],
  b: readonly string[],
  subCost: (x: string, y: string) => number,
  delCost = 1.0,
  insCost = 1.0,
): number {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) dp[i][0] = i * delCost;
  for (let j = 1; j <= m; j++) dp[0][j] = j * insCost;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = dp[i - 1][j - 1] + subCost(a[i - 1], b[j - 1]);
      const d = dp[i - 1][j] + delCost;
      const ins = dp[i][j - 1] + insCost;
      dp[i][j] = Math.min(s, d, ins);
    }
  }
  return dp[n][m];
}

function normalizeEnTokens(text: string): string[] {
  return (text ?? '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function scoreEnglishUtterance(
  expected: string,
  transcript: string,
  expectedIpa?: string,
): { score01: number; tokens: PhoneticTokenFeedback[]; tipVi: string } {
  const expWords = normalizeEnTokens(expected);
  const gotWords = normalizeEnTokens(transcript);
  if (expWords.length === 0) {
    return { score01: 1, tokens: [], tipVi: 'Phát âm rõ ràng.' };
  }
  if (gotWords.length === 0) {
    return {
      score01: 0,
      tokens: expWords.map((w) => ({ token: w, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe rõ tiếng nói — hãy đưa mic gần hơn và đọc to rõ nhé.',
    };
  }

  // Trường hợp từ đơn hoặc cụm rất ngắn: kiểm khớp từ vựng chuẩn hoá trước khi so âm vị
  if (expWords.length === 1) {
    if (gotWords.length === 1 && gotWords[0] === expWords[0]) {
      return {
        score01: 1,
        tokens: [{ token: expWords[0], status: 'hit', heard: gotWords[0] }],
        tipVi: 'Phát âm rõ ràng và khớp từ mẫu.',
      };
    }
    const gotSingle = gotWords.length === 1 ? gotWords[0] : '';
    const useExplicitIpa = Boolean(gotSingle && EN_PHONEME_LEXICON[gotSingle]);
    const expPh = englishWordToPhonemes(expWords[0], useExplicitIpa ? expectedIpa : undefined);
    const gotPh = gotWords.flatMap((w) => englishWordToPhonemes(w));
    const dist = weightedEditDistance(expPh, gotPh, enPhonemeSubCost);
    const denom = Math.max(expPh.length, gotPh.length, 1);
    const score01 = Math.max(0, Math.min(1, 1 - dist / denom));
    const status = score01 >= 0.75 ? 'hit' : score01 >= 0.45 ? 'near' : 'miss';
    let tipVi = 'Phát âm rõ ràng và khớp từ mẫu.';
    if (status !== 'hit') {
      const expStr = expWords[0];
      const gotStr = gotWords.join(' ');
      if ((expStr === 'ship' && gotStr === 'sheep') || (expStr === 'sheep' && gotStr === 'ship')) {
        tipVi = 'Chú ý phân biệt nguyên âm ngắn /ɪ/ (ship) và nguyên âm dài /iː/ (sheep).';
      } else if ((expStr === 'three' && gotStr === 'tree') || (expStr === 'tree' && gotStr === 'three')) {
        tipVi = 'Với âm "th" (/θ/), đặt nhẹ đầu lưỡi giữa hai răng trước khi thổi hơi ra nhẹ.';
      } else if ((expStr === 'cat' && gotStr === 'cut') || (expStr === 'cut' && gotStr === 'cat')) {
        tipVi = 'Mở rộng miệng hơn cho /æ/ (cat) và thả lỏng ngắn gọn cho /ʌ/ (cut).';
      } else if (expStr.includes('th')) {
        tipVi = 'Đặt nhẹ đầu lưỡi giữa hai răng cho âm "th" (/θ/ hoặc /ð/).';
      } else {
        tipVi = 'Nghe lại giọng mẫu và nhấn rõ âm đầu + âm cuối của từ nhé.';
      }
    }
    return {
      score01,
      tokens: [{ token: expWords[0], status, heard: gotWords.join(' ') }],
      tipVi,
    };
  }

  // Câu nhiều từ: ghép từng từ với cửa sổ lân cận bằng độ tương đồng âm vị
  let total = 0;
  const used = new Set<number>();
  const tokens: PhoneticTokenFeedback[] = [];
  for (let i = 0; i < expWords.length; i++) {
    const ew = expWords[i];
    const ePh = englishWordToPhonemes(ew);
    let bestWordScore = 0;
    let bestGotIdx = -1;
    for (let j = 0; j < gotWords.length; j++) {
      if (used.has(j) || Math.abs(j - i) > 2) continue;
      if (gotWords[j] === ew) {
        bestWordScore = 1;
        bestGotIdx = j;
        break;
      }
      const gPh = englishWordToPhonemes(gotWords[j]);
      const dist = weightedEditDistance(ePh, gPh, enPhonemeSubCost);
      const s = Math.max(0, 1 - dist / Math.max(ePh.length, gPh.length, 1));
      if (s > bestWordScore) {
        bestWordScore = s;
        bestGotIdx = j;
      }
    }
    if (bestGotIdx >= 0 && bestWordScore >= 0.45) {
      used.add(bestGotIdx);
      total += bestWordScore;
      tokens.push({
        token: ew,
        status: bestWordScore >= 0.78 ? 'hit' : 'near',
        heard: gotWords[bestGotIdx],
      });
    } else {
      tokens.push({ token: ew, status: 'miss' });
    }
  }
  const extraPenalty = Math.max(0, gotWords.length - expWords.length) * 0.25;
  const score01 = Math.max(0, Math.min(1, total / (expWords.length + extraPenalty)));
  const missed = tokens.filter((t) => t.status !== 'hit').map((t) => t.token);
  const tipVi =
    missed.length === 0
      ? 'Máy nghe rõ và khớp nhịp câu mẫu.'
      : missed.some((w) => w.includes('th'))
        ? 'Chú ý âm "th" ở các từ đánh dấu và nối câu tự nhiên.'
        : `Hãy đọc rõ lại ở: ${missed.slice(0, 3).join(', ')}.`;
  return { score01, tokens, tipVi };
}

// ===========================================================================
// 2. TIẾNG TRUNG — 60% Âm tiết Pinyin (không thanh điệu ASR) + 40% F0 Âm học
// ===========================================================================

const ZH_INITIALS = [
  'zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w',
];

function splitPinyinSyllable(raw: string): { initial: string; final: string; tone: number } {
  const s = raw.toLowerCase().trim().replace(/ü/g, 'v');
  const toneMatch = /([1-5])$/.exec(s);
  const tone = toneMatch ? Number(toneMatch[1]) : 5;
  const base = toneMatch ? s.slice(0, -1) : s;
  for (const ini of ZH_INITIALS) {
    if (base.startsWith(ini)) {
      return { initial: ini, final: base.slice(ini.length), tone };
    }
  }
  return { initial: '', final: base, tone };
}

function zhSyllableSegmentSimilarity(sylA: string, sylB: string): number {
  const a = splitPinyinSyllable(sylA);
  const b = splitPinyinSyllable(sylB);
  if (a.initial === b.initial && a.final === b.final) return 1.0;

  let iniScore = 0;
  if (a.initial === b.initial) {
    iniScore = 1;
  } else {
    const pair = [a.initial, b.initial].sort().join('|');
    if (pair === 'z|zh' || pair === 'c|ch' || pair === 's|sh') iniScore = 0.6;
    else if (pair === 'l|n') iniScore = 0.55;
    else if (pair === 'l|r' || pair === 'h|f') iniScore = 0.45;
  }

  let finScore = 0;
  if (a.final === b.final) {
    finScore = 1;
  } else {
    const pair = [a.final, b.final].sort().join('|');
    if (pair === 'in|ing' || pair === 'en|eng' || pair === 'an|ang') finScore = 0.65;
    else if (pair === 'u|v' || pair === 'uo|o') finScore = 0.55;
  }

  return 0.45 * iniScore + 0.55 * finScore;
}

function scoreSingleToneAgainstF0(
  toneDigit: number,
  isHalfThird: boolean,
  segPoints: ReadonlyArray<{ st: number | null }>,
): number {
  const voiced = segPoints.map((p) => p.st).filter((v): v is number => typeof v === 'number');
  if (voiced.length < 3) return 0.65; // không đủ khung hữu thanh cục bộ -> trung tính nhẹ
  const mean = voiced.reduce((a, b) => a + b, 0) / voiced.length;
  const firstThird = voiced.slice(0, Math.max(1, Math.floor(voiced.length / 3)));
  const lastThird = voiced.slice(Math.max(0, voiced.length - Math.max(1, Math.floor(voiced.length / 3))));
  const startMean = firstThird.reduce((a, b) => a + b, 0) / firstThird.length;
  const endMean = lastThird.reduce((a, b) => a + b, 0) / lastThird.length;
  const slope = endMean - startMean;
  const minSt = Math.min(...voiced);

  if (toneDigit === 1) {
    // 55: phẳng và cao
    const flatScore = Math.max(0, 1 - Math.abs(slope) / 4.5);
    const heightScore = mean >= -1.0 ? 1 : Math.max(0.25, 1 + (mean + 1) / 5);
    return 0.55 * flatScore + 0.45 * heightScore;
  }
  if (toneDigit === 2) {
    // 35: đi lên rõ rệt
    if (slope >= 1.4) return 1;
    if (slope >= 0.4) return 0.72;
    if (slope >= -0.4) return 0.45;
    return 0.25;
  }
  if (toneDigit === 3) {
    // 214 / nửa thanh 3 (21): xuống thấp
    if (isHalfThird) {
      return mean <= -0.5 || minSt <= -1.2 ? 0.95 : slope <= 0 ? 0.7 : 0.4;
    }
    const dipped = minSt <= -1.0 || mean <= -0.6;
    const roseAtEnd = endMean > minSt + 0.6;
    if (dipped && roseAtEnd) return 1;
    if (dipped) return 0.8;
    return 0.38;
  }
  if (toneDigit === 4) {
    // 51: rơi dứt khoát
    if (slope <= -1.4) return 1;
    if (slope <= -0.4) return 0.72;
    if (slope <= 0.4) return 0.42;
    return 0.25;
  }
  return 0.85;
}

function getMandarinTargetTones(hanziChars: string[]): Array<{ tone: number; halfThird: boolean }> {
  const raw = pinyin(hanziChars.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });
  const tones = raw.map((syl, idx) => {
    const ch = hanziChars[idx];
    let t = splitPinyinSyllable(syl).tone;
    if (ch === '不' && idx + 1 < raw.length && splitPinyinSyllable(raw[idx + 1]).tone === 4) t = 2;
    if (ch === '一' && idx + 1 < raw.length) {
      const nextT = splitPinyinSyllable(raw[idx + 1]).tone;
      t = nextT === 4 ? 2 : 4;
    }
    return t;
  });
  return tones.map((t, idx) => {
    const nextT = tones[idx + 1];
    // Biến điệu 2 thanh 3 liền nhau -> thanh đầu thành thanh 2; thanh 3 đứng trước 1/2/4 -> nửa thanh 3
    if (t === 3 && nextT === 3) return { tone: 2, halfThird: false };
    if (t === 3 && nextT !== undefined && nextT !== 3) return { tone: 3, halfThird: true };
    return { tone: t, halfThird: false };
  });
}

function scoreChineseUtterance(
  expected: string,
  transcript: string,
  pcm16k?: Float32Array,
  sampleRate = 16000,
): {
  segmentScore01: number;
  toneScore01: number | null;
  f0Contour: NormalizedF0Contour | null;
  score01: number;
  tokens: PhoneticTokenFeedback[];
  tipVi: string;
} {
  const expHanzi = [...toSimplifiedHanzi(expected)].filter((ch) => /[\u4e00-\u9fff]/.test(ch));
  const gotHanzi = [...toSimplifiedHanzi(transcript)].filter((ch) => /[\u4e00-\u9fff]/.test(ch));
  if (expHanzi.length === 0) {
    return {
      segmentScore01: 1,
      toneScore01: null,
      f0Contour: null,
      score01: 1,
      tokens: [],
      tipVi: 'Phát âm rõ ràng.',
    };
  }

  const expPinyin = pinyin(expHanzi.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });
  const gotPinyin = pinyin(gotHanzi.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });

  let segSum = 0;
  const tokens: PhoneticTokenFeedback[] = [];
  for (let i = 0; i < expHanzi.length; i++) {
    const ep = expPinyin[i] ?? '';
    let best = 0;
    let bestHeard: string | undefined;
    for (let j = Math.max(0, i - 1); j <= Math.min(gotPinyin.length - 1, i + 1); j++) {
      const s = zhSyllableSegmentSimilarity(ep, gotPinyin[j] ?? '');
      if (s > best) {
        best = s;
        bestHeard = gotHanzi[j];
      }
    }
    segSum += best;
    tokens.push({
      token: expHanzi[i],
      status: best >= 0.8 ? 'hit' : best >= 0.45 ? 'near' : 'miss',
      heard: bestHeard,
    });
  }
  const extraPenalty = Math.max(0, gotHanzi.length - expHanzi.length) * 0.25;
  const segmentScore01 = Math.max(0, Math.min(1, segSum / (expHanzi.length + extraPenalty)));

  // 40% thanh điệu từ F0 âm học thật (tuyệt đối KHÔNG suy thanh điệu từ chữ ASR — YL-013)
  let f0Contour: NormalizedF0Contour | null = null;
  let toneScore01: number | null = null;
  if (pcm16k && pcm16k.length >= 320) {
    f0Contour = extractNormalizedF0Contour(pcm16k, sampleRate, { syllableCount: expHanzi.length });
    if (f0Contour.status === 'ok' && f0Contour.points.length >= 4) {
      const targetTones = getMandarinTargetTones(expHanzi);
      const pts = f0Contour.points;
      let tSum = 0;
      for (let k = 0; k < targetTones.length; k++) {
        const startIdx = Math.floor((k / targetTones.length) * pts.length);
        const endIdx = Math.max(startIdx + 1, Math.floor(((k + 1) / targetTones.length) * pts.length));
        tSum += scoreSingleToneAgainstF0(
          targetTones[k].tone,
          targetTones[k].halfThird,
          pts.slice(startIdx, endIdx),
        );
      }
      toneScore01 = Number((tSum / targetTones.length).toFixed(4));
    }
  }

  const score01 =
    toneScore01 !== null
      ? Number((0.6 * segmentScore01 + 0.4 * toneScore01).toFixed(4))
      : segmentScore01;

  const missed = tokens.filter((t) => t.status !== 'hit').map((t) => t.token);
  let tipVi = 'Phát âm và độ cao thanh điệu rất tốt.';
  if (toneScore01 !== null && toneScore01 < 0.65 && segmentScore01 >= 0.7) {
    tipVi = 'Âm tiết rõ rồi — thử giữ độ cao lên/xuống của thanh điệu rõ nét hơn theo đường cao độ nhé.';
  } else if (missed.length > 0) {
    tipVi = `Hãy nghe mẫu và đọc rõ lại phần âm đầu/vần của: ${missed.slice(0, 3).join(' · ')}.`;
  }

  return { segmentScore01, toneScore01, f0Contour, score01, tokens, tipVi };
}

// ===========================================================================
// 3. TIẾNG NHẬT — Tách & Chấm theo Mora
// ===========================================================================

const SMALL_YOON_RE = /^[ゃゅょぁぃぅぇぉャュョァィゥェォ]$/;
const PROLONGED_MARK = 'ー';

function kataToHira(text: string): string {
  return (text ?? '').replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function splitJapaneseMora(text: string): string[] {
  const cleaned = kataToHira(text).replace(/[。、！？「」『』・.,!?~\s\u3000]/g, '');
  const moras: string[] = [];
  for (const ch of cleaned) {
    if (SMALL_YOON_RE.test(ch) && moras.length > 0) {
      moras[moras.length - 1] += ch;
    } else if (ch === PROLONGED_MARK) {
      moras.push(PROLONGED_MARK);
    } else {
      moras.push(ch);
    }
  }
  return moras;
}

const JA_DAKUTEN_GROUPS = [
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご',
  'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つづ', 'てで', 'とど',
  'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ',
];

function jaMoraSubCost(a: string, b: string): number {
  if (a === b) return 0;
  for (const grp of JA_DAKUTEN_GROUPS) {
    if (grp.includes(a[0]) && grp.includes(b[0]) && a.slice(1) === b.slice(1)) {
      return 0.5;
    }
  }
  if (a === PROLONGED_MARK || b === PROLONGED_MARK || a === 'っ' || b === 'っ') {
    return 0.85;
  }
  return 1.0;
}

function applyJaExpectedReadingToTranscript(
  expected: string,
  transcript: string,
  expectedReading?: string,
): string {
  const tr = kataToHira(transcript).replace(/[。、！？「」『』・.,!?~\s\u3000]/g, '');
  if (!expectedReading || !expectedReading.trim()) return tr;
  const exp = kataToHira(expected).replace(/[。、！？「」『』・.,!?~\s\u3000]/g, '');
  const read = kataToHira(expectedReading).replace(/[。、！？「」『』・.,!?~\s\u3000]/g, '');
  if (!exp || !read || exp === read) return tr;

  // Nếu máy trả nguyên chuỗi chứa Kanji khớp câu mẫu -> đổi trực tiếp sang reading chuẩn
  let out = tr.split(exp).join(read);
  // Tách các đoạn Kanji xen kẽ neo Kana để thay thế từng khối Kanji -> Kana
  const parts = exp.match(/[\u4e00-\u9fff々]+|[^\u4e00-\u9fff々]+/g);
  if (!parts) return out;
  let rPos = 0;
  const pairs: Array<[string, string]> = [];
  for (let idx = 0; idx < parts.length; idx++) {
    const seg = parts[idx];
    if (!/[\u4e00-\u9fff々]/.test(seg)) {
      const found = read.indexOf(seg, rPos);
      if (found < 0) break;
      rPos = found + seg.length;
      continue;
    }
    const nextKana = parts.slice(idx + 1).find((p) => !/[\u4e00-\u9fff々]/.test(p));
    if (!nextKana) {
      const sl = read.slice(rPos);
      if (sl) pairs.push([seg, sl]);
      rPos = read.length;
    } else {
      const nextPos = read.indexOf(nextKana, rPos + 1);
      if (nextPos < 0) break;
      const sl = read.slice(rPos, nextPos);
      if (sl) pairs.push([seg, sl]);
      rPos = nextPos;
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  for (const [k, kana] of pairs) {
    out = out.split(k).join(kana);
  }
  return out;
}

function scoreJapaneseUtterance(
  expected: string,
  transcript: string,
  expectedReading?: string,
): { score01: number; tokens: PhoneticTokenFeedback[]; tipVi: string } {
  const targetKana = expectedReading && expectedReading.trim() ? expectedReading : expected;
  const expMora = splitJapaneseMora(targetKana);
  const mappedTranscript = applyJaExpectedReadingToTranscript(expected, transcript, expectedReading);
  const gotMora = splitJapaneseMora(mappedTranscript);
  if (expMora.length === 0) {
    return { score01: 1, tokens: [], tipVi: 'Phát âm rõ ràng.' };
  }
  if (gotMora.length === 0) {
    return {
      score01: 0,
      tokens: expMora.map((m) => ({ token: m, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe rõ tiếng — hãy đọc đều từng nhịp (mora) nhé.',
    };
  }
  const dist = weightedEditDistance(expMora, gotMora, jaMoraSubCost, 0.9, 0.9);
  const denom = Math.max(expMora.length, gotMora.length, 1);
  const score01 = Math.max(0, Math.min(1, 1 - dist / denom));

  const tokens: PhoneticTokenFeedback[] = expMora.map((m, i) => {
    const g = gotMora[i];
    if (g === m) return { token: m, status: 'hit', heard: g };
    if (g && jaMoraSubCost(m, g) <= 0.5) return { token: m, status: 'near', heard: g };
    return { token: m, status: gotMora.includes(m) ? 'near' : 'miss', heard: g };
  });

  const hasLengthOrSokuon = expMora.some((m) => m === PROLONGED_MARK || m === 'っ');
  const tipVi =
    score01 >= 0.75
      ? 'Nhịp âm tiết (mora) tự nhiên và rõ ràng.'
      : hasLengthOrSokuon
        ? 'Giữ đều nhịp từng mora, chú ý kéo đủ trường âm (ー) và ngắt nhịp rõ ở âm ngắt (っ).'
        : 'Đọc đều từng âm tiết (mora), phát âm rõ âm đục và trợ từ nhé.';

  return { score01, tokens, tipVi };
}

// ===========================================================================
// 4. ĐÁNH GIÁ TỔNG HỢP + PHÂN BIỆT LỖI MÁY + LUẬT PITY 2 LẦN
// ===========================================================================

export function evaluatePhoneticPronunciation(input: EvaluatePhoneticInput): WeightedPhoneticScore {
  const thresholds = getAgeEvaluationThresholds(input.ageBand ?? 'adult');
  const candidates: Array<{ text: string; confidence: number }> = [
    ...(input.alternatives ?? []).map((a) => ({
      text: a.text,
      confidence: typeof a.confidence === 'number' ? a.confidence : input.confidence ?? 0.8,
    })),
  ];
  if (input.transcript.trim()) {
    candidates.unshift({
      text: input.transcript.trim(),
      confidence: input.confidence ?? 0.8,
    });
  }

  let bestScore01 = 0;
  let bestSegment01 = 0;
  let bestTone01: number | null = null;
  let bestF0: NormalizedF0Contour | null = null;
  let bestTokens: PhoneticTokenFeedback[] = [];
  let bestTip = '';
  let bestTranscript = input.transcript;
  let bestConf = input.confidence ?? 0.8;

  const isSingleShortWord =
    (input.lang === 'en' && normalizeEnTokens(input.expected).length <= 2) ||
    (input.lang === 'zh' && [...toSimplifiedHanzi(input.expected)].filter((c) => /[\u4e00-\u9fff]/.test(c)).length <= 2) ||
    (input.lang === 'ja' && splitJapaneseMora(input.expectedReading || input.expected).length <= 4);

  if (candidates.length === 0) {
    bestTranscript = '';
  } else {
    for (const cand of candidates) {
      if (!cand.text || cand.text === '[unk]') continue;
      let seg = 0;
      let tone: number | null = null;
      let f0: NormalizedF0Contour | null = null;
      let s = 0;
      let toks: PhoneticTokenFeedback[] = [];
      let tip = '';
      if (input.lang === 'en') {
        const res = scoreEnglishUtterance(input.expected, cand.text, input.expectedIpa);
        seg = res.score01;
        s = res.score01;
        toks = res.tokens;
        tip = res.tipVi;
      } else if (input.lang === 'zh') {
        const res = scoreChineseUtterance(input.expected, cand.text, input.pcm16k, input.sampleRate);
        seg = res.segmentScore01;
        tone = res.toneScore01;
        f0 = res.f0Contour;
        s = res.score01;
        toks = res.tokens;
        tip = res.tipVi;
      } else {
        const res = scoreJapaneseUtterance(input.expected, cand.text, input.expectedReading);
        seg = res.score01;
        s = res.score01;
        toks = res.tokens;
        tip = res.tipVi;
      }

      if (s > bestScore01 || bestTokens.length === 0) {
        bestScore01 = s;
        bestSegment01 = seg;
        bestTone01 = tone;
        bestF0 = f0;
        bestTokens = toks;
        bestTip = tip;
        bestTranscript = cand.text;
        bestConf = cand.confidence;
      }
    }
  }

  // Kiểm tra lỗi nhận dạng máy (`machine-uncertain`):
  // 1) score < 0.35 && confidence < 0.60
  // 2) Vosk chỉ trả `[unk]` / không có phương án hợp lệ, hoặc kèm `[unk]` mà điểm dưới ngưỡng đạt
  //    (tránh phạt nhầm tiếng lấy hơi `[unk]` ở đầu câu khi phần từ đích đọc chuẩn, vd `[unk] おんな`)
  // 3) Từ đơn ngắn mà transcript bị nhận sang một từ khác hẳn không giao âm vị (vd: from -> add)
  const isUnrelatedShortWord = isSingleShortWord && bestScore01 < 0.25 && bestTranscript.trim().length > 0;
  const isMachineUncertain =
    (Boolean(input.hadUnknownToken) && bestScore01 < thresholds.passScore) ||
    bestTranscript.trim().length === 0 ||
    (bestScore01 < 0.35 && bestConf < 0.6) ||
    isUnrelatedShortWord;

  let verdict: PhoneticVerdict;
  let verdictLabelVi: string;
  let visualLevel: VisualMatchLevel;
  let visualLevelLabelVi: string;
  let reasonVi: string;

  if (bestScore01 >= thresholds.passScore && !isMachineUncertain) {
    verdict = 'passed';
    verdictLabelVi = 'Đạt';
    visualLevel = 'clear';
    visualLevelLabelVi = 'Chuẩn';
    reasonVi = 'Máy nghe rõ và khớp với mẫu phát âm.';
  } else if (isMachineUncertain) {
    verdict = 'machine-uncertain';
    verdictLabelVi = 'Máy nghe chưa chắc';
    visualLevel = 'unclear';
    visualLevelLabelVi = 'Chưa rõ';
    reasonVi =
      'Máy nghe chưa chắc lần này (không phải lỗi của bạn và không trừ tim). Bạn có thể thử đọc lại gần mic hơn hoặc bấm tiếp tục nhé.';
    bestTip = 'Hãy giữ máy cách miệng 15–20 cm và nói dứt khoát một nhịp để máy nhận rõ hơn.';
  } else {
    verdict = 'try-again';
    verdictLabelVi = 'Thử đọc lại';
    visualLevel = bestScore01 >= thresholds.passScore * 0.72 ? 'near' : 'unclear';
    visualLevelLabelVi = visualLevel === 'near' ? 'Gần chuẩn' : 'Chưa rõ';
    reasonVi = bestTip;
  }

  return {
    verdict,
    verdictLabelVi,
    visualLevel,
    visualLevelLabelVi,
    score01: Number(bestScore01.toFixed(4)),
    scoreOutOf10: Number((bestScore01 * 10).toFixed(1)),
    ageThreshold: thresholds.passScore,
    confidence: Number(bestConf.toFixed(3)),
    segmentScore01: Number(bestSegment01.toFixed(4)),
    toneScore01: bestTone01,
    f0Contour: bestF0,
    deductHeart: false,
    isMachineUncertain,
    reasonVi,
    tipVi: bestTip,
    tokens: bestTokens,
    heardTranscript: bestTranscript,
    showNumericScore: thresholds.showNumericScore,
  };
}

/**
 * Luật Pity 2 lần (`NC-MIC-02`):
 * Cả `machine-uncertain` và `try-again` đều tăng lượt thử; chạm lần 2 (`attemptCount >= 2`) tự cho qua không trừ tim.
 */
export function evaluatePityOutcome(
  rawVerdict: PhoneticVerdict,
  attemptCount: number,
  maxAttempts = 2,
): PityEvaluationState {
  if (rawVerdict === 'passed') {
    return {
      attemptCount,
      verdict: 'passed',
      pityActivated: false,
      remainingBeforePity: 0,
      messageVi: 'Tuyệt vời! Bạn đã đọc chuẩn rồi.',
    };
  }
  if (attemptCount >= maxAttempts) {
    return {
      attemptCount,
      verdict: 'pity-passed',
      pityActivated: true,
      remainingBeforePity: 0,
      messageVi: 'Bạn đã luyện đọc đủ 2 lượt — hệ thống ghi nhận hoàn thành câu này (không trừ tim).',
    };
  }
  return {
    attemptCount,
    verdict: rawVerdict,
    pityActivated: false,
    remainingBeforePity: Math.max(0, maxAttempts - attemptCount),
    messageVi:
      rawVerdict === 'machine-uncertain'
        ? `Máy nghe chưa chắc (${attemptCount}/${maxAttempts}) — thử lại 1 lần nữa hoặc bấm tự đọc để tiếp tục.`
        : `Thử đọc lại (${attemptCount}/${maxAttempts}) — ở lượt sau sẽ tự cho qua không trừ tim.`,
  };
}

/**
 * Hiển thị phản hồi phân tuổi (`NC-MIC-02` + `YL-013`):
 * - Thanh 3 mức trực quan (`Chưa rõ · Gần chuẩn · Chuẩn`) cho mọi nhóm tuổi.
 * - `12+` và `adult` hiện thêm điểm thang 10 (`x,x / 10`, không dùng `%` giả).
 * - `4-6` và `7-11` chỉ hiện nhãn khuyến khích tích cực.
 */
export function renderPhoneticFeedbackHtml(
  res: WeightedPhoneticScore,
  lang: ActiveLanguage,
  pity?: PityEvaluationState,
): string {
  const levels: Array<{ id: VisualMatchLevel; label: string }> = [
    { id: 'unclear', label: 'Chưa rõ' },
    { id: 'near', label: 'Gần chuẩn' },
    { id: 'clear', label: 'Chuẩn' },
  ];
  const activeIdx = res.visualLevel === 'clear' ? 2 : res.visualLevel === 'near' ? 1 : 0;

  const meterHtml = `
    <div data-pron-level-meter="${res.visualLevel}" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0;">
      ${levels
        .map((lv, idx) => {
          const on = idx <= activeIdx;
          const color =
            activeIdx === 2
              ? 'var(--ac-brand)'
              : activeIdx === 1
                ? 'var(--ac-gold)'
                : 'var(--ac-err)';
          return `
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div style="height:6px;border-radius:999px;background:${on ? color : 'var(--ac-border)'};"></div>
              <span style="font-size:11px;font-weight:${idx === activeIdx ? '800' : '600'};color:${idx === activeIdx ? 'var(--ac-ink)' : 'var(--ac-muted)'};text-align:center;">${lv.label}</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  const pillsHtml = res.tokens
    .map((t) => {
      const style =
        t.status === 'hit'
          ? 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border:1px solid var(--ac-brand);'
          : t.status === 'near'
            ? 'background:var(--ac-gold-soft);color:var(--ac-gold-deep);border:1px solid var(--ac-gold);'
            : 'background:var(--ac-err-soft);color:var(--ac-err-deep);border:1px solid var(--ac-err);';
      return `<span style="display:inline-block;padding:3px 8px;border-radius:8px;font-size:14px;font-weight:800;${style}">${escapeHtml(t.token)}</span>`;
    })
    .join(lang === 'en' ? ' ' : '');

  const scoreTag = res.showNumericScore
    ? `<span data-pron-score-10 style="font-size:12px;font-weight:800;color:var(--ac-ink);padding:2px 8px;border-radius:999px;background:var(--ac-surface);border:1px solid var(--ac-border);">${res.scoreOutOf10.toFixed(1).replace('.', ',')} / 10</span>`
    : `<span data-pron-kid-encourage style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${res.verdict === 'passed' ? 'Rất giỏi!' : 'Cố lên nhé!'}</span>`;

  const toneNote =
    lang === 'zh' && res.toneScore01 !== null
      ? `<div data-pron-tone-f0-note style="font-size:11.5px;color:var(--ac-muted);margin-top:4px;font-weight:700;">Thanh điệu (đo cao độ thật): ${res.toneScore01 >= 0.72 ? 'Đúng dáng thanh điệu' : 'Cần nhấn rõ độ lên xuống hơn'}</div>`
      : '';

  const pityLine = pity && pity.verdict !== 'passed'
    ? `<div data-pron-pity-status style="font-size:12px;font-weight:700;color:${pity.pityActivated ? 'var(--ac-brand-text)' : 'var(--ac-ink-2)'};margin-top:6px;">${escapeHtml(pity.messageVi)}</div>`
    : '';

  return `
    <div data-phonetic-feedback="${pity?.verdict ?? res.verdict}" style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:10px;text-align:left;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
        <span class="yw-room-pill" data-pron-verdict="${res.verdict}" style="padding:2px 9px;font-size:11.5px;">${escapeHtml(res.verdictLabelVi)}</span>
        ${scoreTag}
      </div>
      ${meterHtml}
      ${pillsHtml ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:6px 0;">${pillsHtml}</div>` : ''}
      <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;line-height:1.45;">${escapeHtml(res.reasonVi)}</div>
      ${toneNote}
      ${pityLine}
    </div>
  `;
}
