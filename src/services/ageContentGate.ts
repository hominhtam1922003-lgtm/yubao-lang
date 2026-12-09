/**
 * Cổng Nội Dung Theo Nhóm Tuổi (`ageContentGate.ts` — DT2-004):
 * - Chặn nội dung người lớn (hẹn hò/yêu đương, rượu/bia/thuốc lá, kết hôn/ly hôn, công sở BCT/hợp đồng/nợ tín dụng)
 *   theo đúng band tuổi đã khai (`4-6` / `7-11` / `12+` / `adult`).
 * - Nhóm `adult` KHÔNG bị chặn oan (0 mục bị chặn).
 * - Từ vô hại nhưng có câu ví dụ nhạy cảm (vd `包` có ví dụ hút thuốc lá, `离` có ví dụ ly hôn) -> giữ từ, lọc sạch câu ví dụ nhạy cảm!
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import type { AgeBand, CurriculumTrack } from './db';
import type { DuoQuestion } from './duoSessionGenerator';
import type { LangQuestion } from './langCourseEngine';
import type { WordItem } from '../types/curriculum';

export type SensitiveCategory = 'alcohol-smoking' | 'dating-romance' | 'marriage-divorce' | 'business-adult';

export interface ContentGateMatch {
  category: SensitiveCategory;
  minAllowedBand: AgeBand;
  reasonVi: string;
}

const BAND_RANK: Record<AgeBand, number> = {
  '4-6': 0,
  '7-11': 1,
  '12+': 2,
  adult: 3,
};

interface GateRule {
  category: SensitiveCategory;
  minAllowedBand: AgeBand;
  reasonVi: string;
  pattern: RegExp;
}

const GATE_RULES: GateRule[] = [
  {
    category: 'alcohol-smoking',
    minAllowedBand: 'adult',
    reasonVi: 'Nội dung rượu bia, quán nhậu hoặc thuốc lá (chỉ dành cho Người lớn 18+)',
    pattern:
      /啤酒|红酒|白酒|喝酒|酒吧|(?<!酒)酒(?!店)|quán rượu|quán nhậu|quán bar|香烟|抽烟|吸烟|一包烟|お酒|ビール|ワイン|飲み会|居酒屋|禁煙|タバコ|喫煙|\balcohol\b|\bbeer\b|\bwine\b|\bwhiskey\b|\bvodka\b|\bcocktail\b|\bdrunk\b|\bcigarette\b|\bsmoking\b|rượu|(?<![\p{L}])bia(?![\p{L}])|thuốc lá|hút thuốc/iu,
  },
  {
    category: 'dating-romance',
    minAllowedBand: '12+',
    reasonVi: 'Nội dung hẹn hò / yêu đương (chặn ở nhóm 4–6 và 7–11 tuổi)',
    pattern:
      /女朋友|男朋友|谈恋爱|恋爱|约会|分手|彼氏|彼女|デート|\bgirlfriend\b|\bboyfriend\b|\bdating\b|bạn gái|bạn trai|hẹn hò|yêu đương/iu,
  },
  {
    category: 'marriage-divorce',
    minAllowedBand: '12+',
    reasonVi: 'Nội dung kết hôn / ly hôn (chặn ở nhóm 4–6 và 7–11 tuổi)',
    pattern: /结婚|离婚|有夫之妇|結婚|離婚|\bmarry\b|\bmarriage\b|\bdivorce\b|kết hôn|ly hôn/iu,
  },
  {
    category: 'business-adult',
    minAllowedBand: '12+',
    reasonVi: 'Nội dung hợp đồng lao động / báo giá / nợ tín dụng công sở (chặn ở nhóm 4–6 và 7–11 tuổi)',
    pattern:
      /信用卡|负债|合同|报价|契約|見積もり|hợp đồng lao động|điều khoản hợp đồng|bảng báo giá|thẻ tín dụng|quy định rõ trong hợp đồng/iu,
  },
];

export function isBandAtLeast(band: AgeBand, minAllowedBand: AgeBand): boolean {
  return BAND_RANK[band] >= BAND_RANK[minAllowedBand];
}

/**
 * Kiểm tra một đoạn văn bản (từ + nghĩa) xem có thuộc chủ đề nhạy cảm cần cổng tuổi hay không.
 * Nếu `band === 'adult'` luôn trả `null` (không bao giờ chặn oan người lớn).
 */
export function evaluateTextAgeGate(text: string, band: AgeBand): ContentGateMatch | null {
  if (band === 'adult' || !text) return null;
  for (const rule of GATE_RULES) {
    if (!isBandAtLeast(band, rule.minAllowedBand) && rule.pattern.test(text)) {
      return {
        category: rule.category,
        minAllowedBand: rule.minAllowedBand,
        reasonVi: rule.reasonVi,
      };
    }
  }
  return null;
}

/** Kiểm tra quyền mở khóa track theo cổng tuổi (track BCT thương mại chỉ mở cho Người lớn). */
export function isTrackAllowedByAgeGate(track: CurriculumTrack, band: AgeBand): boolean {
  if (band === 'adult') return true;
  if (track === 'bct') return false;
  if (track === 'nang-cao') return band === '12+';
  return true;
}

export interface AuditedBlockedItem {
  id: string;
  label: string;
  meaningVi: string;
  category: SensitiveCategory;
  minAllowedBand: AgeBand;
  reasonVi: string;
}

export function auditZhWordsForAgeBand(
  words: WordItem[],
  band: AgeBand,
): { allowed: WordItem[]; blocked: AuditedBlockedItem[]; strippedExamplesCount: number } {
  if (band === 'adult') {
    return { allowed: words, blocked: [], strippedExamplesCount: 0 };
  }
  const allowed: WordItem[] = [];
  const blocked: AuditedBlockedItem[] = [];
  let strippedExamplesCount = 0;

  for (const w of words) {
    // Kiểm tra bản thân từ + nghĩa trước (trừ khách sạn đơn thuần không có "quán rượu")
    const headText = `${w.hanzi} ${w.meaningVi}`;
    const headMatch = evaluateTextAgeGate(headText, band);
    if (headMatch) {
      blocked.push({
        id: w.id,
        label: w.hanzi,
        meaningVi: w.meaningVi,
        category: headMatch.category,
        minAllowedBand: headMatch.minAllowedBand,
        reasonVi: headMatch.reasonVi,
      });
      continue;
    }

    // Từ vô hại -> lọc riêng câu ví dụ nhạy cảm (vd: 包 hút thuốc, 离 ly hôn, 必须 ngưng hút thuốc)
    const origExamples = w.examples ?? [];
    const safeExamples = origExamples.filter((ex) => {
      const m = evaluateTextAgeGate(`${ex.hanzi} ${ex.vi}`, band);
      if (m) strippedExamplesCount += 1;
      return !m;
    });

    allowed.push(
      safeExamples.length === origExamples.length ? w : { ...w, examples: safeExamples },
    );
  }
  return { allowed, blocked, strippedExamplesCount };
}

export function filterZhWordsForAgeBand(words: WordItem[], band: AgeBand): WordItem[] {
  return auditZhWordsForAgeBand(words, band).allowed;
}

export function auditLangWordsForAgeBand(
  words: LangVocabItem[],
  band: AgeBand,
): { allowed: LangVocabItem[]; blocked: AuditedBlockedItem[] } {
  if (band === 'adult') {
    return { allowed: words, blocked: [] };
  }
  const allowed: LangVocabItem[] = [];
  const blocked: AuditedBlockedItem[] = [];

  for (const w of words) {
    const headMatch = evaluateTextAgeGate(`${w.text} ${w.meaningVi}`, band);
    if (headMatch) {
      blocked.push({
        id: w.id,
        label: w.text,
        meaningVi: w.meaningVi,
        category: headMatch.category,
        minAllowedBand: headMatch.minAllowedBand,
        reasonVi: headMatch.reasonVi,
      });
      continue;
    }
    if (w.example && evaluateTextAgeGate(`${w.example.target} ${w.example.vi}`, band)) {
      allowed.push({
        ...w,
        example: { target: w.text, reading: w.reading, vi: w.meaningVi },
      });
      continue;
    }
    allowed.push(w);
  }
  return { allowed, blocked };
}

export function filterLangWordsForAgeBand(words: LangVocabItem[], band: AgeBand): LangVocabItem[] {
  return auditLangWordsForAgeBand(words, band).allowed;
}

export function filterDuoQuestionsForAgeBand<T extends DuoQuestion>(questions: T[], band: AgeBand): T[] {
  if (band === 'adult') return questions;
  return questions.filter((q) => {
    const probe = [
      q.hanzi ?? '',
      q.meaningVi ?? '',
      q.sentenceHanzi ?? '',
      q.sentenceVi ?? '',
      q.explainVi ?? '',
      q.sourceWord?.hanzi ?? '',
      q.sourceWord?.meaningVi ?? '',
    ].join(' ');
    if (evaluateTextAgeGate(probe, band)) return false;
    if (q.pairs && q.pairs.some((p) => evaluateTextAgeGate(`${p.hanzi} ${p.vi}`, band))) return false;
    return true;
  });
}

export function filterLangQuestionsForAgeBand<T extends LangQuestion>(questions: T[], band: AgeBand): T[] {
  if (band === 'adult') return questions;
  return questions.filter((q) => {
    const probe = [
      q.targetText ?? '',
      q.meaningVi ?? '',
      q.sentenceTarget ?? '',
      q.sentenceVi ?? '',
      q.explainVi ?? '',
      q.sourceWord?.text ?? '',
      q.sourceWord?.meaningVi ?? '',
    ].join(' ');
    if (evaluateTextAgeGate(probe, band)) return false;
    if (q.pairs && q.pairs.some((p) => evaluateTextAgeGate(`${p.target} ${p.vi}`, band))) return false;
    return true;
  });
}
