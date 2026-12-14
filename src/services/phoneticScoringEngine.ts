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

export type PronunciationDiagnosticCategory =
  | 'en-final-consonant'
  | 'en-vowel-length'
  | 'en-th-dental'
  | 'en-sibilant'
  | 'en-r-l'
  | 'en-word-miss'
  | 'zh-initial'
  | 'zh-final'
  | 'zh-tone-f0'
  | 'zh-syllable-miss'
  | 'ja-long-vowel'
  | 'ja-sokuon'
  | 'ja-dakuten'
  | 'ja-mora-miss';

export interface PronunciationDiagnosticItem {
  target: string;
  heard?: string;
  category: PronunciationDiagnosticCategory;
  adviceVi: string;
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
  diagnostics: PronunciationDiagnosticItem[];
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

interface SequenceAlignmentOp<T> {
  kind: 'match' | 'sub' | 'del' | 'ins';
  expected?: T;
  heard?: T;
  expectedIdx?: number;
  heardIdx?: number;
  cost: number;
}

/**
 * Căn gióng chuỗi bằng Quy hoạch động + truy vết (Needleman-Wunsch / Levenshtein backtrace):
 * Tránh lệch chỉ số dây chuyền khi người học bỏ sót hoặc chèn thêm 1 âm tiết/từ/mora giữa câu.
 */
function alignWeightedSequence<T>(
  a: readonly T[],
  b: readonly T[],
  subCost: (x: T, y: T) => number,
  delCost = 1.0,
  insCost = 1.0,
): { distance: number; ops: SequenceAlignmentOp<T>[] } {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const bt: Uint8Array[] = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1=diag, 2=up(del), 3=left(ins)
  for (let i = 1; i <= n; i++) {
    dp[i][0] = i * delCost;
    bt[i][0] = 2;
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = j * insCost;
    bt[0][j] = 3;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sc = subCost(a[i - 1], b[j - 1]);
      const s = dp[i - 1][j - 1] + sc;
      const d = dp[i - 1][j] + delCost;
      const ins = dp[i][j - 1] + insCost;
      if (s <= d && s <= ins) {
        dp[i][j] = s;
        bt[i][j] = 1;
      } else if (d <= ins) {
        dp[i][j] = d;
        bt[i][j] = 2;
      } else {
        dp[i][j] = ins;
        bt[i][j] = 3;
      }
    }
  }
  const ops: SequenceAlignmentOp<T>[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const move = bt[i][j];
    if (move === 1 && i > 0 && j > 0) {
      const c = subCost(a[i - 1], b[j - 1]);
      ops.push({
        kind: c === 0 ? 'match' : 'sub',
        expected: a[i - 1],
        heard: b[j - 1],
        expectedIdx: i - 1,
        heardIdx: j - 1,
        cost: c,
      });
      i -= 1;
      j -= 1;
    } else if (move === 2 && i > 0) {
      ops.push({ kind: 'del', expected: a[i - 1], expectedIdx: i - 1, cost: delCost });
      i -= 1;
    } else {
      ops.push({ kind: 'ins', heard: b[j - 1], heardIdx: j - 1, cost: insCost });
      j -= 1;
    }
  }
  ops.reverse();
  return { distance: dp[n][m], ops };
}

const EN_FINAL_CONSONANT_LABEL: Record<string, string> = {
  T: '/t/',
  D: '/d/',
  K: '/k/',
  G: '/g/',
  P: '/p/',
  B: '/b/',
  S: '/s/',
  Z: '/z/',
  F: '/f/',
  V: '/v/',
  SH: '/ʃ/',
  CH: '/tʃ/',
  TH: '/θ/',
  DH: '/ð/',
  N: '/n/',
  NG: '/ŋ/',
  L: '/l/',
};

function diagnoseEnglishWordPhonemes(
  expWord: string,
  gotWord: string,
  expPh: readonly string[],
  gotPh: readonly string[],
): PronunciationDiagnosticItem | null {
  if (!expWord || expWord === gotWord) return null;
  if (!gotWord) {
    return {
      target: expWord,
      category: 'en-word-miss',
      adviceVi: `Bỏ sót từ “${expWord}” — hãy đọc rõ đủ từ này trong câu.`,
    };
  }
  const { ops } = alignWeightedSequence(expPh, gotPh, enPhonemeSubCost);

  // 1) Nuốt phụ âm cuối (lỗi phổ biến nhất của người học Việt Nam — ưu tiên bắt trước khi so lệch nguyên âm)
  const lastOp = ops[ops.length - 1];
  const lastExp = expPh[expPh.length - 1];
  const lastGot = gotPh[gotPh.length - 1];
  const droppedFinal =
    Boolean(lastExp && EN_FINAL_CONSONANT_LABEL[lastExp]) &&
    ((lastOp?.kind === 'del' && lastOp.expected === lastExp) ||
      (expPh.length > gotPh.length && lastGot !== lastExp && expWord.startsWith(gotWord)));
  if (droppedFinal && lastExp) {
    return {
      target: expWord,
      heard: gotWord,
      category: 'en-final-consonant',
      adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): bị nuốt âm cuối ${EN_FINAL_CONSONANT_LABEL[lastExp]} — bật rõ hơi cuối từ nhé.`,
    };
  }

  // 2) Kiểm tra cặp nguyên âm tối thiểu & phụ âm đặc trưng tiếng Anh
  for (const op of ops) {
    if (op.kind === 'sub' && op.expected && op.heard) {
      const pair = [op.expected, op.heard].sort().join('|');
      if (pair === 'IH|IY') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-vowel-length',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): chú ý phân biệt nguyên âm ngắn /ɪ/ và nguyên âm dài /iː/.`,
        };
      }
      if (pair === 'UH|UW') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-vowel-length',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): phân biệt nguyên âm ngắn /ʊ/ và nguyên âm tròn môi dài /uː/.`,
        };
      }
      if (pair === 'AE|AH') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-vowel-length',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): mở rộng miệng hơn cho /æ/ và thả lỏng ngắn gọn cho /ʌ/.`,
        };
      }
      if (pair === 'AE|EH') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-vowel-length',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): hạ hàm rộng hơn cho /æ/ so với /e/.`,
        };
      }
      if (op.expected === 'TH' || op.expected === 'DH') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-th-dental',
          adviceVi: `Với âm “th” trong “${expWord}” (nghe như “${gotWord}”), đặt nhẹ đầu lưỡi giữa hai răng trước khi thổi hơi.`,
        };
      }
      if ((op.expected === 'SH' || op.expected === 'CH') && (op.heard === 'S' || op.heard === 'T' || op.heard === 'Z')) {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-sibilant',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): chu nhẹ môi đẩy hơi rộng cho âm ${op.expected === 'SH' ? '/ʃ/' : '/tʃ/'}, tránh đọc bẹt thành /s/.`,
        };
      }
      if (pair === 'L|R') {
        return {
          target: expWord,
          heard: gotWord,
          category: 'en-r-l',
          adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): phân biệt /r/ (cuộn lưỡi không chạm vòm) và /l/ (đầu lưỡi chạm chân răng trên).`,
        };
      }
    }
  }

  // 3) Còn lại: chỉ rõ từ mẫu vs từ máy nghe được
  if (expWord.includes('th')) {
    return {
      target: expWord,
      heard: gotWord,
      category: 'en-th-dental',
      adviceVi: `Từ “${expWord}” (nghe như “${gotWord}”): đặt nhẹ đầu lưỡi giữa hai răng cho âm “th” (/θ/ hoặc /ð/).`,
    };
  }
  return {
    target: expWord,
    heard: gotWord,
    category: 'en-word-miss',
    adviceVi: `Từ “${expWord}” máy nghe giống “${gotWord}” — nghe lại mẫu và nhấn rõ âm đầu + âm cuối nhé.`,
  };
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
): { score01: number; tokens: PhoneticTokenFeedback[]; tipVi: string; diagnostics: PronunciationDiagnosticItem[] } {
  const expWords = normalizeEnTokens(expected);
  const gotWords = normalizeEnTokens(transcript);
  if (expWords.length === 0) {
    return { score01: 1, tokens: [], tipVi: 'Phát âm rõ ràng.', diagnostics: [] };
  }
  if (gotWords.length === 0) {
    return {
      score01: 0,
      tokens: expWords.map((w) => ({ token: w, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe rõ tiếng nói — hãy đưa mic gần hơn và đọc to rõ nhé.',
      diagnostics: [],
    };
  }

  // Trường hợp từ đơn hoặc cụm rất ngắn: kiểm khớp từ vựng chuẩn hoá trước khi so âm vị
  if (expWords.length === 1) {
    if (gotWords.length === 1 && gotWords[0] === expWords[0]) {
      return {
        score01: 1,
        tokens: [{ token: expWords[0], status: 'hit', heard: gotWords[0] }],
        tipVi: 'Phát âm rõ ràng và khớp từ mẫu.',
        diagnostics: [],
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
    const diag = status !== 'hit' ? diagnoseEnglishWordPhonemes(expWords[0], gotWords.join(' '), expPh, gotPh) : null;
    const diagnostics = diag ? [diag] : [];
    const tipVi = status === 'hit' ? 'Phát âm rõ ràng và khớp từ mẫu.' : diag?.adviceVi ?? 'Nghe lại giọng mẫu và nhấn rõ âm đầu + âm cuối của từ nhé.';
    return {
      score01,
      tokens: [{ token: expWords[0], status, heard: gotWords.join(' ') }],
      tipVi,
      diagnostics,
    };
  }

  // Câu nhiều từ: căn gióng chuỗi bằng DP theo độ tương đồng âm vị để không lệch dây chuyền khi rớt 1 từ giữa câu
  const expPhList = expWords.map((w) => englishWordToPhonemes(w));
  const gotPhList = gotWords.map((w) => englishWordToPhonemes(w));
  const wordSubCost = (ei: number, gi: number): number => {
    if (expWords[ei] === gotWords[gi]) return 0;
    const ePh = expPhList[ei];
    const gPh = gotPhList[gi];
    const d = weightedEditDistance(ePh, gPh, enPhonemeSubCost);
    return Math.min(1.0, d / Math.max(ePh.length, gPh.length, 1));
  };
  const expIdxArr = expWords.map((_, idx) => idx);
  const gotIdxArr = gotWords.map((_, idx) => idx);
  const { ops } = alignWeightedSequence(expIdxArr, gotIdxArr, wordSubCost, 0.95, 0.95);

  let total = 0;
  const tokens: PhoneticTokenFeedback[] = [];
  const diagnostics: PronunciationDiagnosticItem[] = [];
  for (const op of ops) {
    if (op.kind === 'ins' || op.expected === undefined) continue;
    const ei = op.expected;
    const ew = expWords[ei];
    if (op.kind === 'del' || op.heard === undefined) {
      tokens.push({ token: ew, status: 'miss' });
      diagnostics.push({
        target: ew,
        category: 'en-word-miss',
        adviceVi: `Bỏ sót từ “${ew}” — hãy đọc đủ từ này trong câu.`,
      });
      continue;
    }
    const gi = op.heard;
    const gw = gotWords[gi];
    const wordScore = Math.max(0, 1 - op.cost);
    if (wordScore >= 0.45) {
      total += wordScore;
      const status = wordScore >= 0.78 ? 'hit' : 'near';
      tokens.push({ token: ew, status, heard: gw });
      if (status !== 'hit') {
        const d = diagnoseEnglishWordPhonemes(ew, gw, expPhList[ei], gotPhList[gi]);
        if (d) diagnostics.push(d);
      }
    } else {
      tokens.push({ token: ew, status: 'miss', heard: gw });
      const d = diagnoseEnglishWordPhonemes(ew, gw, expPhList[ei], gotPhList[gi]);
      if (d) diagnostics.push(d);
    }
  }
  const extraPenalty = Math.max(0, gotWords.length - expWords.length) * 0.25;
  const score01 = Math.max(0, Math.min(1, total / (expWords.length + extraPenalty)));
  const missed = tokens.filter((t) => t.status !== 'hit').map((t) => t.token);
  const tipVi =
    missed.length === 0
      ? 'Máy nghe rõ và khớp nhịp câu mẫu.'
      : diagnostics[0]?.adviceVi ?? `Hãy đọc rõ lại ở: ${missed.slice(0, 3).join(', ')}.`;
  return { score01, tokens, tipVi, diagnostics: diagnostics.slice(0, 3) };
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
    // Phân biệt âm cong lưỡi (zh/ch/sh) vs thẳng lưỡi (z/c/s) đủ chặt cho người lớn (>=0.75) nhưng vẫn khoan dung cho trẻ em
    if (pair === 'z|zh' || pair === 'c|ch' || pair === 's|sh') iniScore = 0.4;
    else if (pair === 'l|n') iniScore = 0.4;
    else if (pair === 'l|r' || pair === 'h|f') iniScore = 0.35;
  }

  let finScore = 0;
  if (a.final === b.final) {
    finScore = 1;
  } else {
    const pair = [a.final, b.final].sort().join('|');
    if (pair === 'in|ing' || pair === 'en|eng' || pair === 'an|ang') finScore = 0.5;
    else if (pair === 'u|v' || pair === 'uo|o') finScore = 0.45;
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

const PINYIN_DIACRITIC_MAP: Record<string, [string, number]> = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4],
};

/** Chuyển Pinyin có dấu thanh của bài học (vd "nǐ hǎo" / "cháng jiāng") thành mảng Pinyin số chuẩn hoá từng âm tiết. */
function parseLessonPinyinToNumArray(rawPinyin?: string): string[] {
  if (!rawPinyin || !rawPinyin.trim()) return [];
  const tokens = rawPinyin
    .toLowerCase()
    .replace(/[.,!?;:。，！？、；：“”‘’"'()（）\[\]—–-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const out: string[] = [];
  for (const tok of tokens) {
    let tone = 5;
    let plain = '';
    for (const ch of tok) {
      const mapped = PINYIN_DIACRITIC_MAP[ch];
      if (mapped) {
        plain += mapped[0];
        tone = mapped[1];
      } else if (ch === 'ü') {
        plain += 'v';
      } else if (/[a-z1-5]/.test(ch)) {
        plain += ch;
      }
    }
    if (!plain) continue;
    if (/[1-5]$/.test(plain)) {
      out.push(plain);
    } else if (/^[a-z]+$/.test(plain)) {
      out.push(`${plain}${tone}`);
    }
  }
  return out;
}

function getMandarinTargetTones(
  hanziChars: string[],
  resolvedNumPinyin?: readonly string[],
): Array<{ tone: number; halfThird: boolean }> {
  const raw =
    resolvedNumPinyin && resolvedNumPinyin.length === hanziChars.length
      ? resolvedNumPinyin
      : pinyin(hanziChars.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });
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

function diagnoseChineseSegmentError(
  hanzi: string,
  expSylNum: string,
  gotHanzi: string | undefined,
  gotSylNum: string | undefined,
): PronunciationDiagnosticItem {
  const exp = splitPinyinSyllable(expSylNum);
  const expPlain = `${exp.initial}${exp.final.replace(/v/g, 'ü')}`;
  if (!gotHanzi || !gotSylNum) {
    return {
      target: hanzi,
      category: 'zh-syllable-miss',
      adviceVi: `Bỏ sót chữ “${hanzi}” (${expPlain}) — đọc chậm rõ đủ từng âm tiết nhé.`,
    };
  }
  const got = splitPinyinSyllable(gotSylNum);
  const gotPlain = `${got.initial}${got.final.replace(/v/g, 'ü')}`;

  if (exp.initial !== got.initial) {
    const pair = [exp.initial, got.initial].sort().join('|');
    if (pair === 'z|zh' || pair === 'c|ch' || pair === 's|sh') {
      const needsCurl = exp.initial.endsWith('h');
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-initial',
        adviceVi: needsCurl
          ? `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): cong đầu lưỡi lên vòm cứng cho âm “${exp.initial}”, tránh đọc bẹt thành “${got.initial}”.`
          : `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): thẳng đầu lưỡi áp mặt sau răng cho âm “${exp.initial}”, không uốn lưỡi.`,
      };
    }
    if (pair === 'l|n') {
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-initial',
        adviceVi: `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): phân biệt thanh mẫu mũi “n” và thanh mẫu “l”.`,
      };
    }
    if (pair === 'b|p' || pair === 'd|t' || pair === 'g|k' || pair === 'j|q' || pair === 'z|c' || pair === 'zh|ch') {
      const aspirated = ['p', 't', 'k', 'q', 'c', 'ch'].includes(exp.initial);
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-initial',
        adviceVi: aspirated
          ? `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): cần bật luồng hơi mạnh cho âm “${exp.initial}”.`
          : `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): giữ nhẹ, không bật hơi mạnh ở âm “${exp.initial}”.`,
      };
    }
    if (exp.initial === 'j' || exp.initial === 'q' || exp.initial === 'x') {
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-initial',
        adviceVi: `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): áp mặt lưỡi sát vòm trước cho âm “${exp.initial}”.`,
      };
    }
  }

  if (exp.final !== got.final) {
    const fPair = [exp.final, got.final].sort().join('|');
    if (fPair === 'in|ing' || fPair === 'en|eng' || fPair === 'an|ang') {
      const backNasal = exp.final.endsWith('ng');
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-final',
        adviceVi: backNasal
          ? `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): ngân vang âm mũi sau “-${exp.final}” ở cuống lưỡi, tránh gọn thành “-${got.final}”.`
          : `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): khép đầu lưỡi gọn cho vần mũi trước “-${exp.final}”.`,
      };
    }
    if (fPair === 'u|v') {
      return {
        target: hanzi,
        heard: gotHanzi,
        category: 'zh-final',
        adviceVi: `Chữ “${hanzi}” (${expPlain}, nghe như “${gotPlain}”): chúm tròn môi chặt hơn cho vần “ü”.`,
      };
    }
  }

  return {
    target: hanzi,
    heard: gotHanzi,
    category: 'zh-syllable-miss',
    adviceVi: `Chữ “${hanzi}” (${expPlain}) máy nghe gần “${gotPlain}” — nghe mẫu và đọc rõ thanh mẫu + vận mẫu nhé.`,
  };
}

function diagnoseChineseToneF0Error(hanzi: string, tone: number, halfThird: boolean): PronunciationDiagnosticItem {
  if (tone === 1) {
    return {
      target: hanzi,
      category: 'zh-tone-f0',
      adviceVi: `Thanh điệu chữ “${hanzi}” (thanh 1): giữ cao độ thật phẳng và cao (55), tránh trượt giọng xuống.`,
    };
  }
  if (tone === 2) {
    return {
      target: hanzi,
      category: 'zh-tone-f0',
      adviceVi: `Thanh điệu chữ “${hanzi}” (thanh 2): kéo cao độ đi lên rõ rệt từ giữa lên cao (35).`,
    };
  }
  if (tone === 3) {
    return {
      target: hanzi,
      category: 'zh-tone-f0',
      adviceVi: halfThird
        ? `Thanh điệu chữ “${hanzi}” (nửa thanh 3): hạ giọng xuống trầm ngắn gọn (21) trước chữ kế tiếp.`
        : `Thanh điệu chữ “${hanzi}” (thanh 3): hạ giọng xuống thật trầm rồi mới hơi nhấc lên (214).`,
    };
  }
  return {
    target: hanzi,
    category: 'zh-tone-f0',
    adviceVi: `Thanh điệu chữ “${hanzi}” (thanh 4): rơi giọng nhanh và dứt khoát từ cao xuống thấp (51).`,
  };
}

function scoreChineseUtterance(
  expected: string,
  transcript: string,
  pcm16k?: Float32Array,
  sampleRate = 16000,
  expectedPinyin?: string,
): {
  segmentScore01: number;
  toneScore01: number | null;
  f0Contour: NormalizedF0Contour | null;
  score01: number;
  tokens: PhoneticTokenFeedback[];
  tipVi: string;
  diagnostics: PronunciationDiagnosticItem[];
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
      diagnostics: [],
    };
  }

  const lessonPinyinNum = parseLessonPinyinToNumArray(expectedPinyin);
  const expPinyin =
    lessonPinyinNum.length === expHanzi.length
      ? lessonPinyinNum
      : pinyin(expHanzi.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });
  const gotPinyin = pinyin(gotHanzi.join(''), { toneType: 'num', type: 'array', nonZh: 'removed' });

  const expIdxArr = expHanzi.map((_, idx) => idx);
  const gotIdxArr = gotHanzi.map((_, idx) => idx);
  const { ops } = alignWeightedSequence(
    expIdxArr,
    gotIdxArr,
    (ei, gi) => 1 - zhSyllableSegmentSimilarity(expPinyin[ei] ?? '', gotPinyin[gi] ?? ''),
    0.95,
    0.95,
  );

  let segSum = 0;
  const tokens: PhoneticTokenFeedback[] = [];
  const diagnostics: PronunciationDiagnosticItem[] = [];
  for (const op of ops) {
    if (op.kind === 'ins' || op.expected === undefined) continue;
    const ei = op.expected;
    const hz = expHanzi[ei];
    if (op.kind === 'del' || op.heard === undefined) {
      tokens.push({ token: hz, status: 'miss' });
      diagnostics.push(diagnoseChineseSegmentError(hz, expPinyin[ei] ?? '', undefined, undefined));
      continue;
    }
    const gi = op.heard;
    const sim = Math.max(0, 1 - op.cost);
    segSum += sim;
    const status = sim >= 0.8 ? 'hit' : sim >= 0.45 ? 'near' : 'miss';
    tokens.push({
      token: hz,
      status,
      heard: gotHanzi[gi],
    });
    if (status !== 'hit') {
      diagnostics.push(diagnoseChineseSegmentError(hz, expPinyin[ei] ?? '', gotHanzi[gi], gotPinyin[gi]));
    }
  }
  const extraPenalty = Math.max(0, gotHanzi.length - expHanzi.length) * 0.25;
  const segmentScore01 = Math.max(0, Math.min(1, segSum / (expHanzi.length + extraPenalty)));

  // 40% thanh điệu từ F0 âm học thật (tuyệt đối KHÔNG suy thanh điệu từ chữ ASR — YL-013)
  let f0Contour: NormalizedF0Contour | null = null;
  let toneScore01: number | null = null;
  const toneDiagnostics: PronunciationDiagnosticItem[] = [];
  if (pcm16k && pcm16k.length >= 320) {
    f0Contour = extractNormalizedF0Contour(pcm16k, sampleRate, { syllableCount: expHanzi.length });
    if (f0Contour.status === 'ok' && f0Contour.points.length >= 4) {
      const targetTones = getMandarinTargetTones(expHanzi, expPinyin);
      const pts = f0Contour.points;
      let tSum = 0;
      for (let k = 0; k < targetTones.length; k++) {
        const startIdx = Math.floor((k / targetTones.length) * pts.length);
        const endIdx = Math.max(startIdx + 1, Math.floor(((k + 1) / targetTones.length) * pts.length));
        const sylToneScore = scoreSingleToneAgainstF0(
          targetTones[k].tone,
          targetTones[k].halfThird,
          pts.slice(startIdx, endIdx),
        );
        tSum += sylToneScore;
        if (sylToneScore < 0.62 && targetTones[k].tone >= 1 && targetTones[k].tone <= 4) {
          toneDiagnostics.push(diagnoseChineseToneF0Error(expHanzi[k], targetTones[k].tone, targetTones[k].halfThird));
        }
      }
      toneScore01 = Number((tSum / targetTones.length).toFixed(4));
    }
  }

  const score01 =
    toneScore01 !== null
      ? Number((0.6 * segmentScore01 + 0.4 * toneScore01).toFixed(4))
      : segmentScore01;

  const combinedDiagnostics =
    toneScore01 !== null && toneScore01 < 0.65 && segmentScore01 >= 0.7
      ? [...toneDiagnostics, ...diagnostics].slice(0, 3)
      : [...diagnostics, ...toneDiagnostics].slice(0, 3);

  const missed = tokens.filter((t) => t.status !== 'hit').map((t) => t.token);
  let tipVi = 'Phát âm và độ cao thanh điệu rất tốt.';
  if (toneScore01 !== null && toneScore01 < 0.65 && segmentScore01 >= 0.7) {
    tipVi =
      toneDiagnostics[0]?.adviceVi ??
      'Âm tiết rõ rồi — thử giữ độ cao lên/xuống của thanh điệu rõ nét hơn theo đường cao độ nhé.';
  } else if (missed.length > 0) {
    tipVi =
      diagnostics[0]?.adviceVi ??
      `Hãy nghe mẫu và đọc rõ lại phần âm đầu/vần của: ${missed.slice(0, 3).join(' · ')}.`;
  }

  return { segmentScore01, toneScore01, f0Contour, score01, tokens, tipVi, diagnostics: combinedDiagnostics };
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
): { score01: number; tokens: PhoneticTokenFeedback[]; tipVi: string; diagnostics: PronunciationDiagnosticItem[] } {
  const targetKana = expectedReading && expectedReading.trim() ? expectedReading : expected;
  const expMora = splitJapaneseMora(targetKana);
  const mappedTranscript = applyJaExpectedReadingToTranscript(expected, transcript, expectedReading);
  const gotMora = splitJapaneseMora(mappedTranscript);
  if (expMora.length === 0) {
    return { score01: 1, tokens: [], tipVi: 'Phát âm rõ ràng.', diagnostics: [] };
  }
  if (gotMora.length === 0) {
    return {
      score01: 0,
      tokens: expMora.map((m) => ({ token: m, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe rõ tiếng — hãy đọc đều từng nhịp (mora) nhé.',
      diagnostics: [],
    };
  }
  const { distance: dist, ops } = alignWeightedSequence(expMora, gotMora, jaMoraSubCost, 0.9, 0.9);
  const denom = Math.max(expMora.length, gotMora.length, 1);
  const score01 = Math.max(0, Math.min(1, 1 - dist / denom));

  const tokens: PhoneticTokenFeedback[] = [];
  const diagnostics: PronunciationDiagnosticItem[] = [];
  let prevMora = '';
  for (const op of ops) {
    if (op.kind === 'ins' || !op.expected) continue;
    const m = op.expected;
    if (op.kind === 'match') {
      tokens.push({ token: m, status: 'hit', heard: op.heard });
    } else if (op.kind === 'del') {
      tokens.push({ token: m, status: 'miss' });
      if (m === PROLONGED_MARK) {
        diagnostics.push({
          target: m,
          category: 'ja-long-vowel',
          adviceVi: prevMora
            ? `Thiếu trường âm “ー” sau “${prevMora}” — kéo dài gấp đôi 1 nhịp mora nhé.`
            : 'Thiếu trường âm “ー” — giữ nguyên âm dài đủ 2 nhịp mora nhé.',
        });
      } else if (m === 'っ') {
        diagnostics.push({
          target: m,
          category: 'ja-sokuon',
          adviceVi: 'Thiếu âm ngắt “っ” — dừng nín hơi đúng 1 nhịp mora trước khi bật âm kế tiếp.',
        });
      } else {
        diagnostics.push({
          target: m,
          category: 'ja-mora-miss',
          adviceVi: `Bỏ sót nhịp mora “${m}” — đọc đều từng nhịp không nuốt âm nhé.`,
        });
      }
    } else {
      const g = op.heard;
      const isNear = Boolean(g && jaMoraSubCost(m, g) <= 0.5);
      tokens.push({ token: m, status: isNear ? 'near' : 'miss', heard: g });
      if (isNear && g) {
        diagnostics.push({
          target: m,
          heard: g,
          category: 'ja-dakuten',
          adviceVi: `Nhầm âm đục/tròn ở mora “${m}” (nghe như “${g}”) — chú ý bật/rung dây thanh rõ hơn.`,
        });
      } else if (m === PROLONGED_MARK) {
        diagnostics.push({
          target: m,
          heard: g,
          category: 'ja-long-vowel',
          adviceVi: prevMora
            ? `Lệch trường âm “ー” sau “${prevMora}” — kéo dài đều đúng 2 nhịp mora nhé.`
            : 'Lệch trường âm “ー” — giữ nguyên âm dài đủ 2 nhịp mora nhé.',
        });
      } else if (m === 'っ') {
        diagnostics.push({
          target: m,
          heard: g,
          category: 'ja-sokuon',
          adviceVi: 'Chưa rõ âm ngắt “っ” — nín hơi 1 nhịp mora rõ ràng trước phụ âm sau.',
        });
      } else {
        diagnostics.push({
          target: m,
          heard: g,
          category: 'ja-mora-miss',
          adviceVi: g
            ? `Mora “${m}” nghe giống “${g}” — nghe mẫu và đọc rõ từng nhịp mora nhé.`
            : `Đọc rõ lại nhịp mora “${m}” nhé.`,
        });
      }
    }
    prevMora = m;
  }

  const hasLengthOrSokuon = expMora.some((m) => m === PROLONGED_MARK || m === 'っ');
  const tipVi =
    score01 >= 0.75
      ? 'Nhịp âm tiết (mora) tự nhiên và rõ ràng.'
      : diagnostics[0]?.adviceVi ??
        (hasLengthOrSokuon
          ? 'Giữ đều nhịp từng mora, chú ý kéo đủ trường âm (ー) và ngắt nhịp rõ ở âm ngắt (っ).'
          : 'Đọc đều từng âm tiết (mora), phát âm rõ âm đục và trợ từ nhé.');

  return { score01, tokens, tipVi, diagnostics: diagnostics.slice(0, 3) };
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
  let bestDiagnostics: PronunciationDiagnosticItem[] = [];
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
      let diags: PronunciationDiagnosticItem[] = [];
      let tip = '';
      if (input.lang === 'en') {
        const res = scoreEnglishUtterance(input.expected, cand.text, input.expectedIpa);
        seg = res.score01;
        s = res.score01;
        toks = res.tokens;
        diags = res.diagnostics;
        tip = res.tipVi;
      } else if (input.lang === 'zh') {
        const res = scoreChineseUtterance(input.expected, cand.text, input.pcm16k, input.sampleRate, input.expectedReading);
        seg = res.segmentScore01;
        tone = res.toneScore01;
        f0 = res.f0Contour;
        s = res.score01;
        toks = res.tokens;
        diags = res.diagnostics;
        tip = res.tipVi;
      } else {
        const res = scoreJapaneseUtterance(input.expected, cand.text, input.expectedReading);
        seg = res.score01;
        s = res.score01;
        toks = res.tokens;
        diags = res.diagnostics;
        tip = res.tipVi;
      }

      if (s > bestScore01 || bestTokens.length === 0) {
        bestScore01 = s;
        bestSegment01 = seg;
        bestTone01 = tone;
        bestF0 = f0;
        bestTokens = toks;
        bestDiagnostics = diags;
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
    diagnostics: isMachineUncertain ? [] : bestDiagnostics,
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
      const showHeardDrift =
        !res.isMachineUncertain &&
        t.status !== 'hit' &&
        Boolean(t.heard) &&
        t.heard!.toLowerCase() !== t.token.toLowerCase();
      const heardBadge = showHeardDrift
        ? `<span style="font-size:11px;font-weight:700;opacity:0.85;margin-left:4px;">→ ${escapeHtml(t.heard!)}</span>`
        : '';
      return `<span data-pron-token="${t.status}" style="display:inline-flex;align-items:center;padding:3px 8px;border-radius:8px;font-size:14px;font-weight:800;${style}">${escapeHtml(t.token)}${heardBadge}</span>`;
    })
    .join(lang === 'en' ? ' ' : '');

  const heardLine =
    !res.isMachineUncertain && res.heardTranscript.trim()
      ? `<div data-pron-heard style="font-size:12px;color:var(--ac-muted);font-weight:700;margin:4px 0;">Máy nghe được: “${escapeHtml(res.heardTranscript.trim())}”</div>`
      : '';

  const extraDiagnostics =
    !res.isMachineUncertain && res.diagnostics && res.verdict !== 'passed'
      ? res.diagnostics.filter((d) => d.adviceVi !== res.reasonVi).slice(0, 3)
      : [];

  const diagnosticsHtml =
    extraDiagnostics.length > 0
      ? `<ul data-pron-diagnostics style="margin:6px 0 2px;padding-left:18px;display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--ac-ink-2);font-weight:600;line-height:1.45;">
          ${extraDiagnostics
            .map((d) => `<li data-pron-diag="${d.category}">${escapeHtml(d.adviceVi)}</li>`)
            .join('')}
        </ul>`
      : '';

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
      ${heardLine}
      <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;line-height:1.45;">${escapeHtml(res.reasonVi)}</div>
      ${diagnosticsHtml}
      ${toneNote}
      ${pityLine}
    </div>
  `;
}
