/**
 * Module Drill Đích Danh Tiếng Anh cho L1 Người Việt — "Giữ âm cuối" (`enFinalConsonantDrill.ts`) — YL-154(d).
 *
 * Khai thác trực tiếp ~972 / 1.314 từ EN có phụ âm cuối trong `content/en/stage-{1..4}/words.json` (bộ sinh drill lọc cứng chỉ chọn từ có sẵn `audio` MP3 thật trong kho),
 * gom theo đúng 5 họ phụ âm cuối người Việt hay nuốt nhất (SPEC-VONG-HOC Mục 3.4.1):
 * 1) `stops-td`: /-t, -d/
 * 2) `stops-kg`: /-k, -g/
 * 3) `stops-pb`: /-p, -b/
 * 4) `sibilants`: /-s, -z, -ʃ, -tʃ/
 * 5) `fricatives`: /-f, -v, -θ/
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import { deduplicateEnWordsByConcept } from './enConceptCrossRef';

export type EnFinalConsonantFamily =
  | 'stops-td'
  | 'stops-kg'
  | 'stops-pb'
  | 'sibilants'
  | 'fricatives';

export interface EnFinalConsonantFamilyMeta {
  id: EnFinalConsonantFamily;
  labelVi: string;
  ipaLabel: string;
  tipVi: string;
}

export const EN_FINAL_CONSONANT_FAMILIES: Readonly<Record<EnFinalConsonantFamily, EnFinalConsonantFamilyMeta>> = {
  'stops-td': {
    id: 'stops-td',
    labelVi: 'Âm bật đầu lưỡi /-t, -d/',
    ipaLabel: '/-t, -d/',
    tipVi: 'Chạm đầu lưỡi vào nướu trên rồi thả nhẹ hơi cuối từ; nguyên âm trước /-d/ thường kéo dài hơn trước /-t/.',
  },
  'stops-kg': {
    id: 'stops-kg',
    labelVi: 'Âm bật cuống lưỡi /-k, -g/',
    ipaLabel: '/-k, -g/',
    tipVi: 'Khép nhẹ gốc lưỡi ở cuối từ; /-k/ bật gió rõ, còn /-g/ rung nhẹ thanh quản và kéo nguyên âm dài hơn.',
  },
  'stops-pb': {
    id: 'stops-pb',
    labelVi: 'Âm bật hai môi /-p, -b/',
    ipaLabel: '/-p, -b/',
    tipVi: 'Khép hẳn hai môi ở cuối từ rồi mở nhẹ; không nuốt mất âm đuôi làm "cap" nghe giống "ca".',
  },
  sibilants: {
    id: 'sibilants',
    labelVi: 'Âm xì / tắc-xát /-s, -z, -ʃ, -tʃ/',
    ipaLabel: '/-s, -z, -ʃ, -tʃ/',
    tipVi: 'Giữ luồng hơi xì rõ ở đuôi từ — thiếu âm cuối /-s, -z/ dễ đổi hẳn nghĩa từ hoặc số nhiều.',
  },
  fricatives: {
    id: 'fricatives',
    labelVi: 'Âm xát môi-răng / lưỡi-răng /-f, -v, -θ/',
    ipaLabel: '/-f, -v, -θ/',
    tipVi: 'Chạm nhẹ răng trên vào môi dưới cho /-f, -v/ (hoặc đầu lưỡi giữa hai hàm răng cho /-θ/) ở cuối từ.',
  },
};

export interface CuratedEnFinalConsonantSet {
  id: string;
  words: Array<{ text: string; ipa: string; meaningVi: string; family: EnFinalConsonantFamily }>;
}

/**
 * Bảng cặp tối thiểu tham khảo sư phạm theo `SPEC-VONG-HOC` Mục 3.4.1 (dùng để minh hoạ/hướng dẫn phân biệt âm cuối;
 * lưu ý một số từ minh hoạ như `cap`/`cab`/`back`/`leaf` không nằm trong kho MP3 Stage 1–4 nên KHÔNG đưa trực tiếp vào drill nghe —
 * `buildEnFinalConsonantDrill()` luôn sinh bài từ kho từ thật có lọc cứng tệp MP3 tồn tại).
 */
export const CURATED_EN_FINAL_CONSONANT_SETS: readonly CuratedEnFinalConsonantSet[] = [
  {
    id: 'cat-cap-cab',
    words: [
      { text: 'cat', ipa: '/kæt/', meaningVi: 'con mèo', family: 'stops-td' },
      { text: 'cap', ipa: '/kæp/', meaningVi: 'mũ lưỡi trai', family: 'stops-pb' },
      { text: 'cab', ipa: '/kæb/', meaningVi: 'xe taxi', family: 'stops-pb' },
    ],
  },
  {
    id: 'right-ride-rice',
    words: [
      { text: 'right', ipa: '/raɪt/', meaningVi: 'đúng / bên phải', family: 'stops-td' },
      { text: 'ride', ipa: '/raɪd/', meaningVi: 'lái xe / đi xe', family: 'stops-td' },
      { text: 'rice', ipa: '/raɪs/', meaningVi: 'cơm / gạo', family: 'sibilants' },
    ],
  },
  {
    id: 'back-bag',
    words: [
      { text: 'back', ipa: '/bæk/', meaningVi: 'lưng / quay lại', family: 'stops-kg' },
      { text: 'bag', ipa: '/bæɡ/', meaningVi: 'cái túi', family: 'stops-kg' },
    ],
  },
  {
    id: 'leaf-leave',
    words: [
      { text: 'leaf', ipa: '/liːf/', meaningVi: 'chiếc lá', family: 'fricatives' },
      { text: 'leave', ipa: '/liːv/', meaningVi: 'rời đi', family: 'fricatives' },
    ],
  },
  {
    id: 'hat-had-has',
    words: [
      { text: 'hat', ipa: '/hæt/', meaningVi: 'cái mũ', family: 'stops-td' },
      { text: 'had', ipa: '/hæd/', meaningVi: 'đã có', family: 'stops-td' },
      { text: 'has', ipa: '/hæz/', meaningVi: 'có (ngôi 3 số ít)', family: 'sibilants' },
    ],
  },
];

export interface EnFinalConsonantClassification {
  family: EnFinalConsonantFamily;
  finalPhoneme: string;
}

/**
 * Trích họ phụ âm cuối IPA của 1 từ tiếng Anh trong 5 họ mục tiêu của người Việt.
 * Trả `null` nếu từ kết thúc bằng nguyên âm hoặc phụ âm mũi/lỏng không thuộc 5 họ này.
 */
export function classifyEnFinalConsonant(
  word: Pick<LangVocabItem, 'text' | 'phonetic'>,
): EnFinalConsonantClassification | null {
  // Chỉ xét từ đơn (hoặc lấy âm cuối của từ cuối trong cụm ngắn)
  const ipaRaw = (word.phonetic || '').trim();
  const ipaClean = ipaRaw
    .replace(/[/[\]()ˈˌ.\s]/g, '')
    .replace(/ː/g, '')
    .toLowerCase();

  if (ipaClean.length >= 2) {
    if (ipaClean.endsWith('tʃ') || ipaClean.endsWith('ʧ')) {
      return { family: 'sibilants', finalPhoneme: '/-tʃ/' };
    }
    const last = ipaClean[ipaClean.length - 1];
    if (last === 't' || last === 'd') return { family: 'stops-td', finalPhoneme: `/-${last}/` };
    if (last === 'k' || last === 'g' || last === 'ɡ') return { family: 'stops-kg', finalPhoneme: last === 'k' ? '/-k/' : '/-g/' };
    if (last === 'p' || last === 'b') return { family: 'stops-pb', finalPhoneme: `/-${last}/` };
    if (last === 's' || last === 'z' || last === 'ʃ' || last === 'ʒ') {
      return { family: 'sibilants', finalPhoneme: `/-${last}/` };
    }
    if (last === 'f' || last === 'v' || last === 'θ' || last === 'ð') {
      return { family: 'fricatives', finalPhoneme: `/-${last}/` };
    }
  }

  // Fallback nhẹ theo chính tả nếu từ thiếu IPA
  const txt = (word.text || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!txt) return null;
  if (txt.endsWith('ch') || txt.endsWith('sh') || txt.endsWith('ce') || txt.endsWith('se') || txt.endsWith('s') || txt.endsWith('z') || txt.endsWith('x')) {
    return { family: 'sibilants', finalPhoneme: '/-s/' };
  }
  if (txt.endsWith('th') || txt.endsWith('f') || txt.endsWith('fe') || txt.endsWith('ve') || txt.endsWith('v')) {
    return { family: 'fricatives', finalPhoneme: '/-f/' };
  }
  if (txt.endsWith('t') || txt.endsWith('te') || txt.endsWith('d') || txt.endsWith('de')) {
    return { family: 'stops-td', finalPhoneme: '/-t/' };
  }
  if (txt.endsWith('k') || txt.endsWith('ke') || txt.endsWith('ck') || txt.endsWith('g')) {
    return { family: 'stops-kg', finalPhoneme: '/-k/' };
  }
  if (txt.endsWith('p') || txt.endsWith('pe') || txt.endsWith('b')) {
    return { family: 'stops-pb', finalPhoneme: '/-p/' };
  }
  return null;
}

export interface EnFinalConsonantDrillOption {
  wordId: string;
  text: string;
  phonetic: string;
  meaningVi: string;
  finalPhoneme: string;
  family: EnFinalConsonantFamily;
  audio?: string;
  isCorrect: boolean;
}

export interface EnFinalConsonantDrillQuestion {
  id: string;
  family: EnFinalConsonantFamily;
  familyLabelVi: string;
  tipVi: string;
  target: EnFinalConsonantDrillOption;
  options: EnFinalConsonantDrillOption[];
  /** Phóng to 30% cuối từ trên waveform bước 2 shadowing (SPEC-VONG-HOC Mục 3.4.1). */
  tailHighlightFraction: 0.3;
  hideTextBeforeAnswer: true;
}

function lookupManifestMp3(text: string, manifest?: Record<string, string>): string | undefined {
  if (!manifest) return undefined;
  const clean = text.trim();
  if (manifest[clean]) return manifest[clean];
  const low = clean.toLowerCase();
  if (manifest[low]) return manifest[low];
  const cap = low.charAt(0).toUpperCase() + low.slice(1);
  if (manifest[cap]) return manifest[cap];
  return undefined;
}

function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** Chấm độ tương đồng phần đầu từ (cùng âm đầu + nguyên âm, chỉ khác phụ âm cuối -> cặp đối lập âm cuối tối ưu). */
function stemSimilarityScore(a: string, b: string): number {
  const sa = a.trim().toLowerCase().replace(/[^a-z]/g, '');
  const sb = b.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!sa || !sb || sa === sb) return -1;
  let prefix = 0;
  const minLen = Math.min(sa.length, sb.length);
  while (prefix < minLen && sa[prefix] === sb[prefix]) prefix += 1;
  const lenDiff = Math.abs(sa.length - sb.length);
  if (prefix >= 2 && lenDiff <= 2) return prefix * 10 - lenDiff * 3;
  if (prefix >= 1 && lenDiff <= 1) return prefix * 5;
  return 0;
}

/**
 * Sinh bài Drill "Giữ âm cuối" Tiếng Anh từ kho `taughtWords` (hoặc kho EN stage 1–4) + manifest MP3:
 * - Chỉ chọn từ thuộc 5 họ phụ âm cuối đích danh người Việt.
 * - Nếu truyền `audioManifest`, đảm bảo 100% từ đích & đáp án nhiễu có đường dẫn MP3 hợp lệ!
 * - Ưu tiên ghép cặp có cùng thân từ khác phụ âm cuối (vd `right`/`ride`, `back`/`bag`, `cat`/`cap`).
 */
export function buildEnFinalConsonantDrill(opts: {
  words: readonly LangVocabItem[];
  audioManifest?: Record<string, string>;
  family?: EnFinalConsonantFamily;
  questionCount?: number;
  seed?: number;
}): EnFinalConsonantDrillQuestion[] {
  const desired = Math.max(3, Math.min(10, Math.round(opts.questionCount ?? 6)));
  const seed = opts.seed ?? 20261209;

  interface EnClassified {
    word: LangVocabItem;
    family: EnFinalConsonantFamily;
    finalPhoneme: string;
    audio?: string;
  }

  const classified: EnClassified[] = [];
  const conceptDedupedWords = deduplicateEnWordsByConcept(opts.words);
  for (const w of conceptDedupedWords) {
    if (!w || !w.id || !w.text || !w.meaningVi) continue;
    // Ưu tiên từ đơn (không phải câu dài) để luyện âm cuối sắc nét
    if (w.text.trim().includes(' ')) continue;
    const cls = classifyEnFinalConsonant(w);
    if (!cls) continue;
    const resolvedAudio = w.audio || lookupManifestMp3(w.text, opts.audioManifest);
    if (opts.audioManifest && !resolvedAudio) continue;
    classified.push({ word: w, family: cls.family, finalPhoneme: cls.finalPhoneme, audio: resolvedAudio });
  }

  const targetPool = opts.family ? classified.filter((c) => c.family === opts.family) : classified;
  if (targetPool.length < 2) return [];

  const pickedTargets = seededShuffle(targetPool, seed).slice(0, desired);
  const questions: EnFinalConsonantDrillQuestion[] = [];

  for (let i = 0; i < pickedTargets.length; i++) {
    const t = pickedTargets[i];
    const others = classified.filter(
      (o) => o.word.id !== t.word.id && o.word.text.toLowerCase() !== t.word.text.toLowerCase(),
    );

    // Xếp hạng nhiễu: ưu tiên đối lập âm cuối sát thân từ nhất (khác finalPhoneme là điểm cộng!)
    const rankedDistractors = seededShuffle(others, seed + i * 41).sort((a, b) => {
      const scoreA =
        stemSimilarityScore(t.word.text, a.word.text) + (a.finalPhoneme !== t.finalPhoneme ? 4 : 0);
      const scoreB =
        stemSimilarityScore(t.word.text, b.word.text) + (b.finalPhoneme !== t.finalPhoneme ? 4 : 0);
      return scoreB - scoreA;
    });

    const distractors = rankedDistractors.slice(0, 2);
    if (distractors.length === 0) continue;

    const targetOpt: EnFinalConsonantDrillOption = {
      wordId: t.word.id,
      text: t.word.text,
      phonetic: t.word.phonetic,
      meaningVi: t.word.meaningVi,
      finalPhoneme: t.finalPhoneme,
      family: t.family,
      audio: t.audio,
      isCorrect: true,
    };

    const options = seededShuffle<EnFinalConsonantDrillOption>(
      [
        targetOpt,
        ...distractors.map((d) => ({
          wordId: d.word.id,
          text: d.word.text,
          phonetic: d.word.phonetic,
          meaningVi: d.word.meaningVi,
          finalPhoneme: d.finalPhoneme,
          family: d.family,
          audio: d.audio,
          isCorrect: false,
        })),
      ],
      seed + i * 73,
    );

    const meta = EN_FINAL_CONSONANT_FAMILIES[t.family];
    questions.push({
      id: `en_fc_${i + 1}_${t.word.id}`,
      family: t.family,
      familyLabelVi: meta.labelVi,
      tipVi: meta.tipVi,
      target: targetOpt,
      options,
      tailHighlightFraction: 0.3,
      hideTextBeforeAnswer: true,
    });
  }

  return questions;
}
