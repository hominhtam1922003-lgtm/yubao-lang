/**
 * Bộ đánh giá độ phủ từ vựng cho Nghe / Đọc Mở Rộng (`extensiveListeningCoverage.ts` — YL-154(a)):
 * - Tính `knownCoveragePct` dựa trên `taught_set` thực tế của người học (từ đã hoàn thành trong lộ trình + thẻ FSRS đã ôn).
 * - Phân loại đúng 3 ngưỡng của `SPEC-VONG-HOC.md` §3.1:
 *   1. `>= 95%` -> `extensive-ready`: gắn huy hiệu `"Phù hợp nghe mở rộng (≥ 95% từ đã học)"` và đẩy lên đầu danh sách gợi ý.
 *   2. `85%..94%` -> `moderate`: hiển thị tỉ lệ thực tế `"X% từ đã học"`.
 *   3. `< 85%` -> `needs-prereq`: gắn nhãn `"Nên học thêm từ ở Chủ đề X trước"`.
 */

import type { ActiveLanguage } from './db';
import { escapeHtml } from '../utils/html';

export type ExtensiveListeningTier = 'extensive-ready' | 'moderate' | 'needs-prereq';

export interface ExtensiveListeningEval {
  knownCoveragePct: number;
  knownUnits: number;
  totalUnits: number;
  tier: ExtensiveListeningTier;
  badgeVi: string;
  prereqTopicId?: number;
}

const EN_BASIC_FUNCTION_WORDS = new Set([
  'a', 'an', 'the', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'my', 'your',
  'his', 'her', 'our', 'their', 'is', 'am', 'are', 'was', 'were', 'be', 'to', 'in',
  'on', 'at', 'of', 'for', 'and', 'or', 'but', 'with', 'from', 'this', 'that', 'not',
  'no', 'yes', 'do', 'does', 'did', 'have', 'has', 'had', 'can', 'will',
]);

const CJK_CHAR_RE = /[\u4e00-\u9fff]/g;
const EN_WORD_RE = /[a-z]+(?:'[a-z]+)?/gi;
const JA_CONTENT_CHAR_RE = /[\u4e00-\u9fff\u30a0-\u30ff]/g;
const JA_HIRA_CHAR_RE = /[\u3040-\u309f]/g;

/** Tạo tập đơn vị nhận diện đã học từ danh sách từ vựng trong `taught_set`. */
export function buildKnownTokenSet(lang: ActiveLanguage, knownSurfaceTexts: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const raw of knownSurfaceTexts) {
    const s = String(raw ?? '').trim();
    if (!s) continue;
    if (lang === 'zh') {
      const chars = s.match(CJK_CHAR_RE) ?? [];
      for (const ch of chars) out.add(ch);
    } else if (lang === 'en') {
      const words = s.toLowerCase().match(EN_WORD_RE) ?? [];
      for (const w of words) {
        out.add(w);
        if (w.endsWith('s') && w.length > 3) out.add(w.slice(0, -1));
      }
    } else {
      const chars = s.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) ?? [];
      for (const ch of chars) out.add(ch);
    }
  }
  return out;
}

/** Tính độ phủ từ vựng thực tế cho 1 bài đọc / tập nghe theo `SPEC-VONG-HOC.md` §3.1. */
export function evaluateExtensiveListeningCoverage(opts: {
  lang: ActiveLanguage;
  texts: readonly string[];
  knownTokens: ReadonlySet<string>;
  /** Nếu người học đã hoàn tất chủ đề/bài này (hoặc toàn bộ chủ đề <= topicId), có thể truyền thêm cờ ưu tiên. */
  topicCompleted?: boolean;
  prereqTopicId?: number;
}): ExtensiveListeningEval {
  const joined = opts.texts.filter(Boolean).join(' ');
  let totalUnits = 0;
  let knownUnits = 0;

  if (opts.lang === 'zh') {
    const chars = joined.match(CJK_CHAR_RE) ?? [];
    totalUnits = chars.length;
    for (const ch of chars) {
      if (opts.knownTokens.has(ch)) knownUnits += 1;
    }
  } else if (opts.lang === 'en') {
    const words = joined.toLowerCase().match(EN_WORD_RE) ?? [];
    totalUnits = words.length;
    for (const w of words) {
      if (
        opts.knownTokens.has(w) ||
        (w.endsWith('s') && w.length > 3 && opts.knownTokens.has(w.slice(0, -1))) ||
        (opts.knownTokens.size > 0 && EN_BASIC_FUNCTION_WORDS.has(w))
      ) {
        knownUnits += 1;
      }
    }
  } else {
    // Tiếng Nhật: tính ưu tiên trên Kanji + Katakana; nếu câu thuần Hiragana thì tính trên Hiragana
    const contentChars = joined.match(JA_CONTENT_CHAR_RE) ?? [];
    const targetChars = contentChars.length > 0 ? contentChars : (joined.match(JA_HIRA_CHAR_RE) ?? []);
    totalUnits = targetChars.length;
    for (const ch of targetChars) {
      if (opts.knownTokens.has(ch)) knownUnits += 1;
    }
  }

  let pct = totalUnits > 0 ? Math.round((knownUnits / totalUnits) * 100) : opts.topicCompleted ? 100 : 0;
  if (opts.topicCompleted && totalUnits === 0) pct = 100;

  if (pct >= 95) {
    return {
      knownCoveragePct: pct,
      knownUnits,
      totalUnits,
      tier: 'extensive-ready',
      badgeVi: 'Phù hợp nghe mở rộng (≥ 95% từ đã học)',
    };
  }
  if (pct < 85) {
    const badgeVi =
      opts.prereqTopicId && opts.prereqTopicId < 100
        ? `Nên học thêm từ ở Chủ đề ${opts.prereqTopicId} trước (${pct}%)`
        : `Nên học thêm từ ở các bài học trước (${pct}%)`;
    return {
      knownCoveragePct: pct,
      knownUnits,
      totalUnits,
      tier: 'needs-prereq',
      badgeVi,
      prereqTopicId: opts.prereqTopicId,
    };
  }
  return {
    knownCoveragePct: pct,
    knownUnits,
    totalUnits,
    tier: 'moderate',
    badgeVi: `${pct}% từ đã học`,
  };
}

/** Đẩy các bài đạt chuẩn nghe mở rộng (`>= 95%`) lên đầu danh sách, giữ thứ tự tự nhiên trong cùng nhóm. */
export function sortForExtensiveListening<T>(
  items: readonly T[],
  getEval: (item: T) => ExtensiveListeningEval,
): T[] {
  const rank = (tier: ExtensiveListeningTier): number =>
    tier === 'extensive-ready' ? 0 : tier === 'moderate' ? 1 : 2;
  return [...items].sort((a, b) => {
    const ea = getEval(a);
    const eb = getEval(b);
    const rDiff = rank(ea.tier) - rank(eb.tier);
    if (rDiff !== 0) return rDiff;
    return eb.knownCoveragePct - ea.knownCoveragePct;
  });
}

/** Dựng huy hiệu HTML độ phủ từ vựng Extensive Listening (YL-154(a)). */
export function renderExtensiveBadgeHtml(ev: ExtensiveListeningEval): string {
  const style =
    ev.tier === 'extensive-ready'
      ? 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border:1px solid var(--ac-brand);'
      : ev.tier === 'needs-prereq'
        ? 'background:var(--ac-gold-soft);color:var(--ac-ink-2);border:1px solid rgba(245,158,11,0.45);'
        : 'background:var(--ac-bg-soft);color:var(--ac-muted);border:1px solid var(--ac-border);';
  return `<div data-extensive-badge="${ev.tier}" data-coverage-pct="${ev.knownCoveragePct}" style="display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:800;width:fit-content;${style}">${escapeHtml(ev.badgeVi)}</div>`;
}
