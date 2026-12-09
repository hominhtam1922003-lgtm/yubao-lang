/**
 * Bảng tham chiếu chéo & hợp nhất khái niệm giữa 2 kho từ Tiếng Anh (`enConceptCrossRef.ts`) — DT2-042.
 *
 * Theo `SO-LOI-DOT-2.md` Mục DT2-042 (đính chính kiểm chứng vòng 8):
 * - 13 cặp xác nhận cứng giữa `src/data/lang/englishCourse.ts` và `content/en/stage-{1..4}/words.json`:
 *   + 5 cặp đồng nghĩa thật: `fine↔okay`, `reservation↔book`, `across from↔opposite`, `consequently↔therefore`, `perspective↔viewpoint`
 *   + 8 cặp họ từ tách đôi: `exciting↔excited`, `relax↔relaxing`, `manager↔manage`, `promote↔promotion`,
 *     `celebrate↔celebration`, `delayed↔delay`, `achieve↔achievement`, `accomplish↔accomplishment`
 * - Dùng chung một `conceptId` chuẩn để:
 *   (1) Bài tập & ôn tập FSRS không còn bốc 2 từ của cùng 1 khái niệm như 2 mục độc lập hoặc làm đáp án nhiễu của nhau,
 *   (2) Cổng QA cảnh báo ngay khi thêm từ mới trùng khái niệm với kho còn lại.
 */

import type { LangVocabItem } from '../data/lang/langTypes';

export type EnConceptRelation = 'true-synonym' | 'word-family';

export interface EnConceptCrossRefEntry {
  conceptId: string;
  relation: EnConceptRelation;
  /** Cặp headword chuẩn hóa chữ thường thuộc cùng khái niệm giữa course lõi và stage/words.json. */
  terms: readonly [string, string];
  noteVi: string;
}

/** 13 cặp khái niệm EN xác nhận cứng theo kiểm chứng vòng 8 (`SO-LOI-DOT-2.md` DT2-042). */
export const EN_CONCEPT_CROSS_REFS: readonly EnConceptCrossRefEntry[] = [
  // 5 cặp đồng nghĩa thật
  {
    conceptId: 'en-concept:fine-okay',
    relation: 'true-synonym',
    terms: ['fine', 'okay'],
    noteVi: 'Cùng nghĩa ổn / được trong giao tiếp hàng ngày.',
  },
  {
    conceptId: 'en-concept:reservation-book',
    relation: 'true-synonym',
    terms: ['reservation', 'book'],
    noteVi: 'Cùng khái niệm đặt bàn / đặt chỗ trước.',
  },
  {
    conceptId: 'en-concept:across-from-opposite',
    relation: 'true-synonym',
    terms: ['across from', 'opposite'],
    noteVi: 'Cùng chỉ vị trí đối diện bên kia đường.',
  },
  {
    conceptId: 'en-concept:consequently-therefore',
    relation: 'true-synonym',
    terms: ['consequently', 'therefore'],
    noteVi: 'Cùng là liên từ kết quả "vì vậy / do đó".',
  },
  {
    conceptId: 'en-concept:perspective-viewpoint',
    relation: 'true-synonym',
    terms: ['perspective', 'viewpoint'],
    noteVi: 'Cùng nghĩa "quan điểm / góc nhìn".',
  },
  // 8 cặp họ từ tách đôi
  {
    conceptId: 'en-concept:exciting-excited',
    relation: 'word-family',
    terms: ['exciting', 'excited'],
    noteVi: 'Cùng gốc excite (gây hứng thú vs cảm thấy hào hứng).',
  },
  {
    conceptId: 'en-concept:relax-relaxing',
    relation: 'word-family',
    terms: ['relax', 'relaxing'],
    noteVi: 'Cùng gốc relax (thư giãn — động từ vs tính từ).',
  },
  {
    conceptId: 'en-concept:manager-manage',
    relation: 'word-family',
    terms: ['manager', 'manage'],
    noteVi: 'Cùng gốc manage (người quản lý vs hành động quản lý).',
  },
  {
    conceptId: 'en-concept:promote-promotion',
    relation: 'word-family',
    terms: ['promote', 'promotion'],
    noteVi: 'Cùng gốc promote (thăng chức/quảng bá — động từ vs danh từ).',
  },
  {
    conceptId: 'en-concept:celebrate-celebration',
    relation: 'word-family',
    terms: ['celebrate', 'celebration'],
    noteVi: 'Cùng gốc celebrate (ăn mừng — động từ vs danh từ).',
  },
  {
    conceptId: 'en-concept:delayed-delay',
    relation: 'word-family',
    terms: ['delayed', 'delay'],
    noteVi: 'Cùng gốc delay (bị trì hoãn vs sự trì hoãn/trì hoãn).',
  },
  {
    conceptId: 'en-concept:achieve-achievement',
    relation: 'word-family',
    terms: ['achieve', 'achievement'],
    noteVi: 'Cùng gốc achieve (đạt được vs thành tựu).',
  },
  {
    conceptId: 'en-concept:accomplish-accomplishment',
    relation: 'word-family',
    terms: ['accomplish', 'accomplishment'],
    noteVi: 'Cùng gốc accomplish (hoàn thành xuất sắc vs thành quả).',
  },
];

const termToEntryMap = new Map<string, EnConceptCrossRefEntry>();
for (const entry of EN_CONCEPT_CROSS_REFS) {
  for (const term of entry.terms) {
    termToEntryMap.set(term.trim().toLowerCase(), entry);
  }
}

function normalizeEnTerm(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Tra bản ghi tham chiếu chéo khái niệm của 1 từ tiếng Anh (trả `null` nếu từ độc lập). */
export function lookupEnConceptCrossRef(wordText: string): EnConceptCrossRefEntry | null {
  return termToEntryMap.get(normalizeEnTerm(wordText)) ?? null;
}

/** Trả `conceptId` chuẩn thống nhất cho FSRS / tiến độ (nếu thuộc cặp liên kết dùng chung 1 `conceptId`, ngược lại `en-word:<term>`). */
export function getCanonicalEnConceptId(wordText: string): string {
  const norm = normalizeEnTerm(wordText);
  const ref = termToEntryMap.get(norm);
  return ref ? ref.conceptId : `en-word:${norm}`;
}

/** Trả `true` nếu 2 từ tiếng Anh thuộc cùng một khái niệm liên kết giữa 2 kho (`DT2-042`). */
export function areEnWordsSameConcept(wordA: string, wordB: string): boolean {
  const normA = normalizeEnTerm(wordA);
  const normB = normalizeEnTerm(wordB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  const refA = termToEntryMap.get(normA);
  const refB = termToEntryMap.get(normB);
  return Boolean(refA && refB && refA.conceptId === refB.conceptId);
}

/**
 * Loại trùng khái niệm khi tạo hàng đợi học/ôn tiếng Anh kết hợp từ cả 2 kho (`englishCourse.ts` + `stage/words.json`):
 * mỗi `conceptId` chỉ lấy tối đa 1 đại diện trong cùng 1 phiên để người học không bị học/ôn lặp cùng 1 khái niệm 2 lần.
 */
export function deduplicateEnWordsByConcept<T extends Pick<LangVocabItem, 'id' | 'text'>>(
  words: readonly T[],
): T[] {
  const seenConcepts = new Set<string>();
  const out: T[] = [];
  for (const w of words) {
    if (!w || !w.text) continue;
    const cid = getCanonicalEnConceptId(w.text);
    if (seenConcepts.has(cid)) continue;
    seenConcepts.add(cid);
    out.push(w);
  }
  return out;
}

/**
 * Kiểm tra cảnh báo khi thêm từ mới vào kho EN: phát hiện trùng khái niệm với kho còn lại (phục vụ cổng nội dung DT2-042).
 */
export function auditEnCrossRepoConceptLinks(
  courseCoreWords: readonly Pick<LangVocabItem, 'id' | 'text'>[],
  stageWords: readonly Pick<LangVocabItem, 'id' | 'text'>[],
): {
  linkedPairsResolved: Array<{
    conceptId: string;
    relation: EnConceptRelation;
    courseIds: string[];
    stageIds: string[];
  }>;
  unresolvedConceptIds: string[];
} {
  const courseByTerm = new Map<string, string[]>();
  for (const w of courseCoreWords) {
    const k = normalizeEnTerm(w.text);
    const arr = courseByTerm.get(k) ?? [];
    arr.push(w.id);
    courseByTerm.set(k, arr);
  }
  const stageByTerm = new Map<string, string[]>();
  for (const w of stageWords) {
    const k = normalizeEnTerm(w.text);
    const arr = stageByTerm.get(k) ?? [];
    arr.push(w.id);
    stageByTerm.set(k, arr);
  }

  const linkedPairsResolved: Array<{
    conceptId: string;
    relation: EnConceptRelation;
    courseIds: string[];
    stageIds: string[];
  }> = [];
  const unresolvedConceptIds: string[] = [];

  for (const entry of EN_CONCEPT_CROSS_REFS) {
    const cIds = entry.terms.flatMap((t) => courseByTerm.get(t) ?? []);
    const sIds = entry.terms.flatMap((t) => stageByTerm.get(t) ?? []);
    if (cIds.length > 0 && sIds.length > 0) {
      linkedPairsResolved.push({
        conceptId: entry.conceptId,
        relation: entry.relation,
        courseIds: cIds,
        stageIds: sIds,
      });
    } else {
      unresolvedConceptIds.push(entry.conceptId);
    }
  }

  return { linkedPairsResolved, unresolvedConceptIds };
}
