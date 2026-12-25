import type { CompiledAtom, CompiledCorpus, CompiledLesson, LessonVisualStatus, LockMode } from './types';
import type { ProgressSnapshot } from './worldStore';

/** Only mastery evidence, never completed IDs, provisional, bookmark or corpus order. */
export function masteredAtoms(progress: Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms'>): Set<string> {
  const demoted = new Set(progress.demotedAtoms);
  return new Set(progress.verifiedAtoms.filter((id) => !demoted.has(id)));
}

export function exactComponents(corpus: CompiledCorpus, id: string): string[] | null {
  const atom = corpus.atoms[id];
  if (!atom) return null;
  if (atom.t === 1) return [];
  // Keep the declared sequence (including repeated roots). Never silently drop invalid references.
  const declared = atom.parts?.length ? atom.parts : (corpus.lang ?? 'zh') === 'zh' && /^\p{Script=Han}+$/u.test(id) ? Array.from(id) : [];
  if (declared.length < 2 || declared.includes(id) || declared.some((part) => !corpus.atoms[part] || corpus.atoms[part].t >= atom.t)) return null;
  return declared;
}

/** Return a human-facing reason, or null when content is eligible for study. */
export function lessonPrerequisiteIssue(
  corpus: CompiledCorpus, lesson: CompiledLesson, learned: ReadonlySet<string>,
): string | null {
  if (!lesson.w.length || lesson.w.some((id) => !corpus.atoms[id])) return 'Bài chưa đủ dữ liệu hợp lệ.';
  for (const id of lesson.w) {
    if (corpus.atoms[id].t !== lesson.t) return 'Bậc của từ trong bài chưa được xác minh.';
    const parts = exactComponents(corpus, id);
    if (parts === null) return 'Bài đang chờ xác minh cấu thành; chưa thể giao bài.';
    if (parts.some((p) => !learned.has(p))) return 'Cần học và xác thực đủ các đơn vị gốc trước khi mở bài ghép.';
  }
  return null;
}

export function studyOrder(corpus: CompiledCorpus, mode: LockMode): CompiledLesson[] {
  return mode === 'full-tree'
    ? [...corpus.lessons].sort((a, b) => a.t - b.t || a.r - b.r || a.tu - b.tu)
    : corpus.lessons;
}

export function studyGate(
  corpus: CompiledCorpus, lesson: CompiledLesson, learned: ReadonlySet<string>,
  statuses: ReadonlyMap<string, LessonVisualStatus>,
): string | null {
  if (!corpus.lessons.some((l) => l.id === lesson.id)) return 'Bài không thuộc sách đang mở.';
  const status = statuses.get(lesson.id);
  if (!status || status === 'locked' || status === 'upcoming') return 'Bài chưa được mở khóa. Hãy hoàn tất nền tảng trước.';
  const structureIssue = lessonPrerequisiteIssue(corpus, lesson, learned);
  if (structureIssue) return structureIssue;
  // A corrupted/imported "completed" flag must not permit this lesson to bypass its actual roots.
  return null;
}

export interface ThemePlan {
  starterLesson: CompiledLesson | null;
  foundationLesson: CompiledLesson | null;
  matchingLessons: CompiledLesson[];
  matchCount: number;
  reviewOnly: boolean;
}

/** Topic is a goal, not an exemption from the common lesson gate. */
export function planThemeLessons(
  corpus: CompiledCorpus, themeId: string, learned: ReadonlySet<string>,
  statuses: ReadonlyMap<string, LessonVisualStatus>, mode: LockMode, tierFilter = 0,
): ThemePlan {
  const ordered = studyOrder(corpus, mode);
  const matchingLessons = ordered.filter((l) => (!tierFilter || l.t === tierFilter) &&
    l.w.length > 0 && l.w.every((id) => corpus.atoms[id]?.th?.includes(themeId)));
  const matchCount = ordered.reduce((n, l) => n + ((!tierFilter || l.t === tierFilter) ?
    l.w.filter((id) => corpus.atoms[id]?.th?.includes(themeId)).length : 0), 0);
  const match = matchingLessons.find((l) => l.w.some((id) => !learned.has(id)) && !studyGate(corpus, l, learned, statuses));
  const review = matchingLessons.find((l) => l.w.every((id) => learned.has(id)) && !studyGate(corpus, l, learned, statuses));
  const foundation = ordered.find((l) => l.w.some((id) => !learned.has(id)) && !studyGate(corpus, l, learned, statuses));
  return { starterLesson: match ?? (!foundation ? review ?? null : null), foundationLesson: foundation ?? null,
    matchingLessons, matchCount, reviewOnly: Boolean(!match && !foundation && review) };
}

/** Verification is conservative: unrecognized lexical tokens are not a pass.
 * No replacement sentences are fabricated. For scripts with complex morphology,
 * exact token matching can withhold valid examples pending curated lexical annotations.
 */
/** Quarantined examples are never displayed, spoken or tested. For old cached corpora, also reject known bad shape. */
export function isUsableExample(id: string, atom: CompiledAtom | undefined): boolean {
  if (!atom?.ex?.[0] || !atom.ex[1] || !atom.ex[2] || atom.exReview) return false;
  // A complete standalone expression may differ only by sentence punctuation/case.
  // Still quarantine any actual added lexical material carrying only the target IPA.
  const phrase = (value: string) => value.normalize('NFC').trim().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '').toLocaleLowerCase();
  return !(phrase(atom.ex[0]) !== phrase(id) && atom.ex[1] === atom.p);
}
const fold = (value: string) => value.normalize('NFC').toLocaleLowerCase();
const indexCache = new WeakMap<CompiledCorpus, Map<string, string[]>>();
const segmenters = new Map<string, Intl.Segmenter>();
function segmenter(lang: string): Intl.Segmenter {
  let value = segmenters.get(lang);
  if (!value) { value = new Intl.Segmenter(lang, { granularity: 'word' }); segmenters.set(lang, value); }
  return value;
}
export function inspectSentence(corpus: CompiledCorpus, sentence: string, allowed: ReadonlySet<string>) {
  let index = indexCache.get(corpus);
  if (!index) {
    index = new Map();
    for (const id of Object.keys(corpus.atoms)) {
      const key = fold(id);
      const ids = index.get(key) ?? [];
      ids.push(id);
      index.set(key, ids);
    }
    indexCache.set(corpus, index);
  }
  const lang = corpus.lang ?? 'zh';
  const normalized = sentence.normalize('NFC');
  // A complete current/learned lexical headword can be written as a standalone
  // confirmation or short reply. ICU may split a known kana word internally.
  // Match the whole canonical atom only, never remove internal unknown text.
  const standalone = fold(normalized.trim().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, ''));
  if (standalone && index.get(standalone)?.some(id => allowed.has(id))) return { safe: true, unknown: [], unlearned: [] };
  const tokens = Array.from(segmenter(lang).segment(normalized)).filter((x) => x.isWordLike && /[\p{L}\p{N}]/u.test(x.segment)).map((x) => x.segment);
  const unknown: string[] = [];
  const unlearned: string[] = [];
  for (let i = 0; i < tokens.length;) {
    let consumed = 0;
    // Space-separated compounds already in the curriculum may be treated as one known lexical unit.
    for (let n = Math.min(6, tokens.length - i); n >= 1; n--) {
      const candidate = fold(tokens.slice(i, i + n).join(' '));
      if (index.get(candidate)?.some((id) => allowed.has(id))) { consumed = n; break; }
    }
    if (consumed) { i += consumed; continue; }
    const token = tokens[i++];
    if (index.has(fold(token))) unlearned.push(token);
    else unknown.push(token);
  }
  return { safe: tokens.length > 0 && unknown.length === 0 && unlearned.length === 0, unknown, unlearned };
}

/** Only check explicitly foreign-script snippets in Vietnamese explanations. Latin
 * text requires authored lexical IDs / language annotation, cannot be reliably separated here. */
export function safeAnnotation(corpus: CompiledCorpus, value: string, allowed: ReadonlySet<string>): boolean {
  const lang = corpus.lang ?? 'zh';
  const re = lang === 'zh' ? /\p{Script=Han}+/gu
    : lang === 'ja' ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu
    : lang === 'ko' ? /\p{Script=Hangul}+/gu
    : lang === 'th' ? /\p{Script=Thai}+/gu : null;
  return !re || [...value.matchAll(re)].every((m) => inspectSentence(corpus, m[0], allowed).safe);
}
