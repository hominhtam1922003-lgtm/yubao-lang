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

export type SensitiveCategory =
  | 'alcohol-smoking'
  | 'dating-romance'
  | 'marriage-divorce'
  | 'business-adult'
  | 'explicit-age-band'
  | 'missing-age-band';

export const VALID_CONTENT_AGE_BANDS: readonly AgeBand[] = ['4-6', '7-11', '12+', 'adult'];

export function isValidContentAgeBand(val: unknown): val is AgeBand {
  return typeof val === 'string' && (VALID_CONTENT_AGE_BANDS as readonly string[]).includes(val);
}

export interface ContentIngestionItem {
  id: string;
  lang?: 'zh' | 'en' | 'ja';
  text: string;
  meaningVi: string;
  /** Trường nhãn nhóm tuổi BẮT BUỘC khi nhập nội dung mới vào kho (DT2-004). */
  ageBand?: AgeBand | string | null;
  examples?: Array<{
    text?: string;
    hanzi?: string;
    target?: string;
    vi?: string;
    ageBand?: AgeBand | string | null;
  }>;
}

export interface ContentIngestionViolation {
  code: 'missing-age-band' | 'invalid-age-band' | 'sensitive-topic-exceeds-age-band';
  category?: SensitiveCategory;
  declaredBand?: string | null;
  minAllowedBand?: AgeBand;
  reasonVi: string;
}

export interface ContentIngestionCheckResult {
  ok: boolean;
  id: string;
  inferredMinBand: AgeBand;
  violations: ContentIngestionViolation[];
}

export interface ContentIngestionBatchResult {
  ok: boolean;
  totalChecked: number;
  passedCount: number;
  rejected: ContentIngestionCheckResult[];
}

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
    reasonVi: 'Nội dung công sở, tài chính, thuế, đàm phán hoặc phỏng vấn người lớn (chặn ở nhóm 4–6 và 7–11 tuổi)',
    pattern:
      /信用卡|负债|合同|订单|报价|发票|预算|利润|名片|加班|工资|辞职|面试|老板|经理|同事|公司|会议|办公室|护照|签证|契約|見積もり|残業|昇進|転職|履歴書|消費税|領収書|為替|請求書|会社員|出張|名刺|会議|通訳|パスポート|税関|\bclient(s)?\b|\bmilestone(s)?\b|\bbudget(s)?\b|\bpriority\b|\bproposal(s)?\b|\bcompromise(s)?\b|\bnegotiate(s|d|ing)?\b|\bpassport(s)?\b|\bvisa(s)?\b|\bcontract(s)?\b|\bagenda\b|\binternship\b|\bdeadline\b|\bsalary\b|\bretire\b|\bresign\b|\brecruiter\b|\bovertime\b|\bmerger\b|\bsubsidiary\b|\bmonetize\b|\binvoice\b|\binflation\b|\baudit\b|\brevenue\b|\bprofit\b|\bsustainable\b|hợp đồng lao động|điều khoản hợp đồng|bảng báo giá|thẻ tín dụng|quy định rõ trong hợp đồng|nghỉ hưu|từ chức|sáp nhập doanh nghiệp|khách hàng doanh nghiệp/iu,
  },
  {
    category: 'business-adult',
    minAllowedBand: '7-11',
    reasonVi: 'Nội dung thương mại, mua bán, giá cả, quán cà phê/ramen chưa phù hợp trẻ mầm non 4–6 tuổi',
    pattern:
      /确实|多少钱|便宜|付钱|奶茶|咖啡|ラーメン|すし|カフェ|店員|お会計|値段|割引|レシート|コンビニ|いくら|お金|レジ|\bprice\b|\bdiscount\b|\breceipt\b|\bwaiter\b|\bcoffee\b|\bcafe\b|\bexcuse me\b|\bcheap\b|\bexpensive\b|\bcash\b|\bbill\b|\bmenu\b/iu,
  },
];

export function isBandAtLeast(band: AgeBand, minAllowedBand: AgeBand): boolean {
  return BAND_RANK[band] >= BAND_RANK[minAllowedBand];
}

/**
 * Suy luận band tuổi tối thiểu an toàn từ nội dung văn bản (từ + nghĩa + câu ví dụ).
 * Dùng cho cổng kiểm định khi nhập nội dung (DT2-004).
 */
export function inferSafeMinAgeBandForText(text: string): AgeBand {
  if (!text) return '4-6';
  let minBand: AgeBand = '4-6';
  for (const rule of GATE_RULES) {
    if (rule.pattern.test(text) && BAND_RANK[rule.minAllowedBand] > BAND_RANK[minBand]) {
      minBand = rule.minAllowedBand;
    }
  }
  return minBand;
}

/**
 * Cổng kiểm định nội dung LÚC NHẬP DỮ KIỆN (DT2-004):
 * 1. BẮT BUỘC có trường `ageBand` hợp lệ (`4-6` | `7-11` | `12+` | `adult`). Thiếu hoặc sai giá trị -> CHẶN.
 * 2. Quét từ + nghĩa + toàn bộ câu ví dụ theo danh sách chủ đề nhạy cảm 3 ngôn ngữ:
 *    nếu nội dung chứa chủ đề cần band lớn hơn `ageBand` đã khai -> CHẶN (không cho lọt vào kho hồ sơ trẻ).
 */
export function validateContentItemForIngestion(item: ContentIngestionItem): ContentIngestionCheckResult {
  const violations: ContentIngestionViolation[] = [];
  const headText = `${item.text ?? ''} ${item.meaningVi ?? ''}`.trim();
  const exList = item.examples ?? [];
  const exTextAll = exList
    .map((e) => `${e.text ?? ''} ${e.hanzi ?? ''} ${e.target ?? ''} ${e.vi ?? ''}`)
    .join(' ');
  const fullText = `${headText} ${exTextAll}`.trim();
  const inferredMinBand = inferSafeMinAgeBandForText(fullText);

  if (item.ageBand === undefined || item.ageBand === null || String(item.ageBand).trim() === '') {
    violations.push({
      code: 'missing-age-band',
      category: 'missing-age-band',
      declaredBand: null,
      minAllowedBand: inferredMinBand,
      reasonVi: `Mục "${item.id}" thiếu trường bắt buộc ageBand (cần khai 1 trong 4 mức: 4-6, 7-11, 12+, adult; mức tối thiểu an toàn suy luận: ${inferredMinBand}).`,
    });
  } else if (!isValidContentAgeBand(item.ageBand)) {
    violations.push({
      code: 'invalid-age-band',
      category: 'missing-age-band',
      declaredBand: String(item.ageBand),
      minAllowedBand: inferredMinBand,
      reasonVi: `Mục "${item.id}" khai ageBand="${String(item.ageBand)}" không hợp lệ (chỉ chấp nhận 4-6, 7-11, 12+, adult).`,
    });
  } else {
    // Có ageBand hợp lệ -> kiểm chéo từ gốc + câu ví dụ với bộ quét chủ đề nhạy cảm 3 ngôn ngữ
    for (const rule of GATE_RULES) {
      if (!isBandAtLeast(item.ageBand, rule.minAllowedBand) && rule.pattern.test(headText)) {
        violations.push({
          code: 'sensitive-topic-exceeds-age-band',
          category: rule.category,
          declaredBand: item.ageBand,
          minAllowedBand: rule.minAllowedBand,
          reasonVi: `Mục "${item.id}" gắn nhãn ageBand="${item.ageBand}" nhưng chứa nội dung "${rule.category}" yêu cầu tối thiểu "${rule.minAllowedBand}": ${rule.reasonVi}`,
        });
      }
    }
    for (const ex of exList) {
      const exStr = `${ex.text ?? ''} ${ex.hanzi ?? ''} ${ex.target ?? ''} ${ex.vi ?? ''}`.trim();
      if (!exStr) continue;
      let effectiveExBand: AgeBand = item.ageBand;
      if (ex.ageBand !== undefined && ex.ageBand !== null && String(ex.ageBand).trim() !== '') {
        if (!isValidContentAgeBand(ex.ageBand)) {
          violations.push({
            code: 'invalid-age-band',
            category: 'missing-age-band',
            declaredBand: String(ex.ageBand),
            minAllowedBand: inferSafeMinAgeBandForText(exStr),
            reasonVi: `Câu ví dụ trong "${item.id}" khai ageBand="${String(ex.ageBand)}" không hợp lệ.`,
          });
          continue;
        }
        effectiveExBand = ex.ageBand;
      }
      for (const rule of GATE_RULES) {
        if (!isBandAtLeast(effectiveExBand, rule.minAllowedBand) && rule.pattern.test(exStr)) {
          violations.push({
            code: 'sensitive-topic-exceeds-age-band',
            category: rule.category,
            declaredBand: effectiveExBand,
            minAllowedBand: rule.minAllowedBand,
            reasonVi: `Câu ví dụ trong "${item.id}" (ageBand="${effectiveExBand}") chứa nội dung "${rule.category}" yêu cầu tối thiểu "${rule.minAllowedBand}": ${rule.reasonVi}`,
          });
        }
      }
    }
  }

  return {
    ok: violations.length === 0,
    id: item.id,
    inferredMinBand,
    violations,
  };
}

/**
 * Quét cả lô nội dung lúc nhập dữ kiện (ZH / EN / JA) — chặn mọi mục thiếu `ageBand` hoặc gắn nhãn thấp hơn độ tuổi chủ đề nhạy cảm.
 */
export function validateContentBatchForIngestion(items: ContentIngestionItem[]): ContentIngestionBatchResult {
  const rejected: ContentIngestionCheckResult[] = [];
  for (const item of items) {
    const res = validateContentItemForIngestion(item);
    if (!res.ok) rejected.push(res);
  }
  return {
    ok: rejected.length === 0,
    totalChecked: items.length,
    passedCount: items.length - rejected.length,
    rejected,
  };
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

/**
 * Cổng chủ đề/Unit theo nhóm tuổi Mầm non 4–6 (88/89/90/91) và Tiểu học 7–11 (Bug 138):
 * - Nhóm `4-6`: chỉ mở Chặng 1 với các chủ đề trẻ thơ (ZH T1–T5, EN U1/U3/U4, JA U1/U2/U3).
 * - Nhóm `7-11`: ẩn các chủ đề công sở, phỏng vấn, đàm phán, thuế/thuê nhà, kính ngữ doanh nghiệp & khách sạn–sân bay người lớn:
 *   + ZH: ẩn T12 (Công việc/nghề nghiệp), T14 (Thuê nhà), T16 (Mua sắm online & thẻ), T26 (Mục tiêu nghề nghiệp).
 *   + EN: ẩn U5 (Sân bay & Khách sạn), U9 (Công việc & Văn phòng), U10 (Làm việc từ xa), U13 (Đàm phán & Thương mại), U16 (Phỏng vấn).
 *   + JA: ẩn U12 (Công việc & Công sở Nhật), U14 (Kính ngữ Keigo doanh nghiệp), U16 (Phỏng vấn Nhật Bản).
 * - Các nhóm `12+`, `adult` giữ nguyên 100%.
 */
export function isUnitAllowedForAgeBand(
  lang: 'zh' | 'en' | 'ja',
  stage: number,
  unitOrTopicId: number,
  band: AgeBand,
): boolean {
  if (band === '12+' || band === 'adult') return true;
  if (band === '7-11') {
    if (lang === 'zh') return ![6, 7, 12, 14, 16, 26].includes(unitOrTopicId);
    if (lang === 'en') return ![5, 9, 10, 13, 16].includes(unitOrTopicId);
    return ![12, 14, 16].includes(unitOrTopicId);
  }
  if (stage !== 1) return false;
  if (lang === 'zh') return unitOrTopicId >= 1 && unitOrTopicId <= 5;
  if (lang === 'en') return unitOrTopicId >= 1 && unitOrTopicId <= 4;
  return unitOrTopicId === 1 || unitOrTopicId === 2 || unitOrTopicId === 3;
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
  opts?: { requireExplicitAgeBand?: boolean },
): { allowed: WordItem[]; blocked: AuditedBlockedItem[]; strippedExamplesCount: number } {
  if (band === 'adult') {
    return { allowed: words, blocked: [], strippedExamplesCount: 0 };
  }
  const allowed: WordItem[] = [];
  const blocked: AuditedBlockedItem[] = [];
  let strippedExamplesCount = 0;

  for (const w of words) {
    // 1. Kiểm trường ageBand tường minh (DT2-004): nếu thiếu ở chế độ strict hoặc gắn nhãn cao hơn band hiện tại -> chặn!
    if (opts?.requireExplicitAgeBand && !isValidContentAgeBand(w.ageBand)) {
      blocked.push({
        id: w.id,
        label: w.hanzi,
        meaningVi: w.meaningVi,
        category: 'missing-age-band',
        minAllowedBand: 'adult',
        reasonVi: 'Thiếu trường nhãn nhóm tuổi ageBand (không cho vào kho hồ sơ trẻ).',
      });
      continue;
    }
    if (isValidContentAgeBand(w.ageBand) && !isBandAtLeast(band, w.ageBand)) {
      blocked.push({
        id: w.id,
        label: w.hanzi,
        meaningVi: w.meaningVi,
        category: 'explicit-age-band',
        minAllowedBand: w.ageBand,
        reasonVi: `Mục được gắn nhãn dành riêng cho nhóm tuổi từ "${w.ageBand}" trở lên.`,
      });
      continue;
    }

    // 2. Kiểm tra bản thân từ + nghĩa theo bộ quét chủ đề nhạy cảm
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
      if (isValidContentAgeBand(ex.ageBand) && !isBandAtLeast(band, ex.ageBand)) {
        strippedExamplesCount += 1;
        return false;
      }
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

const zhAgeFilterMemo = new WeakMap<WordItem[], Map<AgeBand, WordItem[]>>();
const langAgeFilterMemo = new WeakMap<LangVocabItem[], Map<AgeBand, LangVocabItem[]>>();

export function filterZhWordsForAgeBand(words: WordItem[], band: AgeBand): WordItem[] {
  if (band === 'adult' || words.length === 0) return words;
  let byBand = zhAgeFilterMemo.get(words);
  const hit = byBand?.get(band);
  if (hit) return hit;
  const res = auditZhWordsForAgeBand(words, band).allowed;
  if (!byBand) {
    byBand = new Map();
    zhAgeFilterMemo.set(words, byBand);
  }
  byBand.set(band, res);
  return res;
}

export function auditLangWordsForAgeBand(
  words: LangVocabItem[],
  band: AgeBand,
  opts?: { requireExplicitAgeBand?: boolean },
): { allowed: LangVocabItem[]; blocked: AuditedBlockedItem[] } {
  if (band === 'adult') {
    return { allowed: words, blocked: [] };
  }
  const allowed: LangVocabItem[] = [];
  const blocked: AuditedBlockedItem[] = [];

  for (const w of words) {
    if (opts?.requireExplicitAgeBand && !isValidContentAgeBand(w.ageBand)) {
      blocked.push({
        id: w.id,
        label: w.text,
        meaningVi: w.meaningVi,
        category: 'missing-age-band',
        minAllowedBand: 'adult',
        reasonVi: 'Thiếu trường nhãn nhóm tuổi ageBand (không cho vào kho hồ sơ trẻ).',
      });
      continue;
    }
    if (isValidContentAgeBand(w.ageBand) && !isBandAtLeast(band, w.ageBand)) {
      blocked.push({
        id: w.id,
        label: w.text,
        meaningVi: w.meaningVi,
        category: 'explicit-age-band',
        minAllowedBand: w.ageBand,
        reasonVi: `Mục được gắn nhãn dành riêng cho nhóm tuổi từ "${w.ageBand}" trở lên.`,
      });
      continue;
    }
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
    if (
      w.example &&
      ((isValidContentAgeBand(w.example.ageBand) && !isBandAtLeast(band, w.example.ageBand)) ||
        evaluateTextAgeGate(`${w.example.target} ${w.example.vi}`, band))
    ) {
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
  if (band === 'adult' || words.length === 0) return words;
  let byBand = langAgeFilterMemo.get(words);
  const hit = byBand?.get(band);
  if (hit) return hit;
  const res = auditLangWordsForAgeBand(words, band).allowed;
  if (!byBand) {
    byBand = new Map();
    langAgeFilterMemo.set(words, byBand);
  }
  byBand.set(band, res);
  return res;
}

export function filterDuoQuestionsForAgeBand<T extends DuoQuestion>(questions: T[], band: AgeBand): T[] {
  if (band === 'adult') return questions;
  return questions
    .filter((q) => {
      if (isValidContentAgeBand(q.sourceWord?.ageBand) && !isBandAtLeast(band, q.sourceWord.ageBand)) {
        return false;
      }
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
    })
    .flatMap((q) => {
      if (!q.options || q.options.length === 0) return [q];
      const safeOpts = q.options.filter((o) => {
        if (o.value === q.answer) return true;
        return !evaluateTextAgeGate(`${o.label} ${o.sub ?? ''} ${o.value}`, band);
      });
      if (safeOpts.length < 2) return [];
      return safeOpts.length !== q.options.length ? [{ ...q, options: safeOpts }] : [q];
    });
}

export function filterLangQuestionsForAgeBand<T extends LangQuestion>(questions: T[], band: AgeBand): T[] {
  if (band === 'adult') return questions;
  return questions
    .filter((q) => {
      if (isValidContentAgeBand(q.sourceWord?.ageBand) && !isBandAtLeast(band, q.sourceWord.ageBand)) {
        return false;
      }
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
    })
    .flatMap((q) => {
      if (!q.options || q.options.length === 0) return [q];
      const safeOpts = q.options.filter((o) => {
        if (o.value === q.answer) return true;
        return !evaluateTextAgeGate(`${o.label} ${o.sub ?? ''} ${o.value}`, band);
      });
      if (safeOpts.length < 2) return [];
      return safeOpts.length !== q.options.length ? [{ ...q, options: safeOpts }] : [q];
    });
}
