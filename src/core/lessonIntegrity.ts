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

/** Empty or pending theme metadata does not remove a word from ordinary lessons. */
export function atomMatchesTheme(corpus: CompiledCorpus, atomId: string, themeId: string): boolean {
  if (!themeId || (corpus.themes?.length && !corpus.themes.some(theme => theme.id === themeId))) return false;
  const atom = corpus.atoms[atomId];
  return Boolean(atom && !atom.themeReview && atom.th?.includes(themeId));
}

/** A theme may guide a lesson only when every word belongs to that theme. */
export function lessonMatchesTheme(corpus: CompiledCorpus, lesson: CompiledLesson, themeId: string): boolean {
  return lesson.w.length > 0 && lesson.w.every(id => atomMatchesTheme(corpus, id, themeId));
}

export function themeCoverage(corpus: CompiledCorpus) {
  const valid = new Set((corpus.themes ?? []).map(t => t.id));
  let classified = 0, pendingVerification = 0;
  for (const atom of Object.values(corpus.atoms)) {
    if (atom.themeReview) pendingVerification++;
    else if (atom.th?.some(t => valid.has(t))) classified++;
  }
  return { classified, unclassified: Object.keys(corpus.atoms).length - classified, pendingVerification };
}

/** Historical Blitz grants alone are not proof for a new topic review session. */
export function topicReviewMasteredAtoms(corpus: CompiledCorpus, progress: Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms' | 'provisionalAtoms' | 'blitzRings' | 'completedLessonIds'>): Set<string> {
  const learned = masteredAtoms(progress);
  const provisional = new Set(progress.provisionalAtoms);
  const oldBlitz = new Set(progress.blitzRings);
  const completed = new Set(progress.completedLessonIds);
  const confirmed = new Set(corpus.lessons.filter(l => completed.has(l.id)).flatMap(l => l.w));
  return new Set([...learned].filter(id => corpus.atoms[id] && !provisional.has(id) && (!oldBlitz.has(corpus.atoms[id].r) || confirmed.has(id))));
}
/** Word-only review must not open a mixed lesson, teach unknown siblings, or count as mastery. */
export function verifiedThemeReviewIds(corpus: CompiledCorpus, themeId: string, learned: ReadonlySet<string>, tierFilter = 0): string[] {
  return Object.keys(corpus.atoms).filter(id => {
    const a = corpus.atoms[id];
    if (!learned.has(id) || !atomMatchesTheme(corpus, id, themeId) || (tierFilter && a.t !== tierFilter)) return false;
    const parts = exactComponents(corpus, id);
    return parts !== null && parts.every(p => learned.has(p));
  });
}

/** Finite pass shared by all flashcard decks. Never automatically loop the final card. */
export interface ReviewPass {
  ids: string[];
  rated: string[];
  missed: string[];
}
export function startReviewPass(ids: readonly string[]): ReviewPass {
  return { ids: [...new Set(ids)], rated: [], missed: [] };
}
export function inspectReviewPass(pass: ReviewPass, eligible: readonly string[]) {
  const allowed = new Set(eligible);
  const rated = new Set(pass.rated);
  const pending = pass.ids.filter(id => allowed.has(id) && !rated.has(id));
  const skipped = pass.ids.filter(id => !allowed.has(id) && !rated.has(id)).length;
  return { currentId: pending[0] ?? null, position: pending.length ? pass.ids.indexOf(pending[0]) : pass.ids.length, total: pass.ids.length, skipped, complete: pending.length === 0 };
}
export function rateReviewPass(pass: ReviewPass, eligible: readonly string[], current: string, again: boolean): ReviewPass {
  if (inspectReviewPass(pass, eligible).currentId !== current) return pass;
  return { ...pass, rated: [...pass.rated, current], missed: again ? [...pass.missed, current] : pass.missed };
}

export interface ThemePlan {
  starterLesson: CompiledLesson | null;
  foundationLesson: CompiledLesson | null;
  matchingLessons: CompiledLesson[];
  matchCount: number;
  reviewedWordCount: number;
  mixedTaggedCount: number;
  completedMatchingLessons: number;
  pendingMatchingLessons: number;
  structuralPendingLessons: number;
  reviewOnly: boolean;
}

/** Topic is a goal, not an exemption from the common lesson gate. */
export function planThemeLessons(
  corpus: CompiledCorpus, themeId: string, learned: ReadonlySet<string>,
  statuses: ReadonlyMap<string, LessonVisualStatus>, mode: LockMode, tierFilter = 0, reviewLearned: ReadonlySet<string> = learned,
): ThemePlan {
  const ordered = studyOrder(corpus, mode);
  const matchingLessons = ordered.filter(l => (!tierFilter || l.t === tierFilter) && lessonMatchesTheme(corpus, l, themeId));
  const taggedIds = Object.keys(corpus.atoms).filter(id => (!tierFilter || corpus.atoms[id].t === tierFilter) && atomMatchesTheme(corpus, id, themeId));
  const fullyThemedIds = new Set(matchingLessons.flatMap(l => l.w));
  const eligible = (l: CompiledLesson) => !studyGate(corpus, l, learned, statuses);
  const structurallyValid = (l: CompiledLesson) => l.w.every(id => corpus.atoms[id]?.t === l.t && exactComponents(corpus, id) !== null);
  const reviewIds = new Set(verifiedThemeReviewIds(corpus, themeId, reviewLearned, tierFilter));
  const completed = matchingLessons.filter(l => l.w.every(id => reviewIds.has(id)) && eligible(l));
  const structuralPendingLessons = matchingLessons.filter(l => !structurallyValid(l)).length;
  const pendingMatchingLessons = matchingLessons.length - completed.length;
  const unfinishedValid = matchingLessons.filter(l => structurallyValid(l) && l.w.some(id => !learned.has(id)));
  const match = unfinishedValid.find(eligible);
  const reviewOnly = matchingLessons.length > 0 && pendingMatchingLessons === 0;
  // No homogeneous lesson is not a learner lock. Do not invent a themed foundation or route to arbitrary content.
  // Once every complete themed lesson is verified, offer explicit review instead of unrelated continued study.
  const foundation = !match && unfinishedValid.length > 0
    ? ordered.find(l => l.w.some(id => !learned.has(id)) && eligible(l)) ?? null : null;
  return {
    starterLesson: match ?? null, foundationLesson: foundation,
    matchingLessons, matchCount: taggedIds.length,
    reviewedWordCount: reviewIds.size,
    mixedTaggedCount: taggedIds.filter(id => !fullyThemedIds.has(id)).length,
    completedMatchingLessons: completed.length, pendingMatchingLessons, structuralPendingLessons, reviewOnly,
  };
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

/** A bookmark, old Blitz/provisional grant or self-rating is not evidence of study.
 * Keep historical progress intact, but require the independently recorded lesson
 * completion and verified ID before awarding anything from a review path.
 */
export function reviewEligibility(corpus: CompiledCorpus, progress: Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms' | 'provisionalAtoms' | 'completedLessonIds'>) {
  const completed = new Set(progress.completedLessonIds);
  const taught = new Set(corpus.lessons.filter(l => completed.has(l.id)).flatMap(l => l.w.filter(id => corpus.atoms[id]?.t === l.t)));
  const verified = new Set(progress.verifiedAtoms);
  const provisional = new Set(progress.provisionalAtoms);
  const demoted = new Set(progress.demotedAtoms);
  const known = new Set<string>();
  const recoverable = new Set<string>();
  const candidate = (id: string) => Boolean(corpus.atoms[id] && taught.has(id) && verified.has(id) && !provisional.has(id) && !corpus.atoms[id].senseReview);
  const memo = new Map<string, boolean>();
  const isKnown = (id: string): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    memo.set(id, false);
    if (!candidate(id) || demoted.has(id)) return false;
    const parts = exactComponents(corpus, id);
    const valid = parts !== null && parts.every(isKnown);
    memo.set(id, valid);
    return valid;
  };
  for (const id of verified) if (isKnown(id)) known.add(id);
  for (const id of demoted) {
    if (!candidate(id)) continue;
    const parts = exactComponents(corpus, id);
    if (parts !== null && parts.every(isKnown)) recoverable.add(id);
  }
  return { known, recoverable };
}

export interface RepairChoice { label: string; value: string; correct: boolean }
/** Use distinct, actually studied meanings only; no arbitrary unseen fillers. */
export function buildRepairChoices(corpus: CompiledCorpus, progress: ProgressSnapshot, targetId: string, eligibility = reviewEligibility(corpus, progress)): RepairChoice[] {
  const target = corpus.atoms[targetId];
  if (!target || (!eligibility.known.has(targetId) && !eligibility.recoverable.has(targetId))) return [];
  const gloss = (value: string) => value.split(/[;,]/)[0].trim();
  const correct = gloss(target.v);
  if (!correct) return [];
  const seen = new Set([correct.normalize('NFC').toLocaleLowerCase()]);
  const topics = new Set(target.themeReview ? [] : target.th ?? []);
  const pool = [...eligibility.known].filter(id => id !== targetId && corpus.atoms[id].r <= target.r && corpus.atoms[id].t <= target.t)
    .sort((a, b) => {
      const match = (id: string) => corpus.atoms[id].themeReview ? 0 : (corpus.atoms[id].th ?? []).filter(t => topics.has(t)).length;
      return match(b) - match(a) || corpus.atoms[b].t - corpus.atoms[a].t || corpus.atoms[b].r - corpus.atoms[a].r || a.localeCompare(b);
    });
  const options: RepairChoice[] = [{ label: correct, value: targetId, correct: true }];
  for (const id of pool) {
    const label = gloss(corpus.atoms[id].v);
    const key = label.normalize('NFC').toLocaleLowerCase();
    if (!key || seen.has(key)) continue;
    // Avoid obvious overlapping alternatives within a polysemous gloss.
    const senses = (value: string) => value.split(/[;,]/).map(x => x.trim().normalize('NFC').toLocaleLowerCase());
    if (senses(target.v).includes(key) || senses(corpus.atoms[id].v).includes(correct.normalize('NFC').toLocaleLowerCase())) continue;
    seen.add(key);
    options.push({ label, value: id, correct: false });
    if (options.length === 3) break;
  }
  if (options.length !== 3) return [];
  const rot = Array.from(targetId).reduce((sum, ch) => sum + (ch.codePointAt(0) ?? 0), 0) % options.length;
  return [...options.slice(rot), ...options.slice(0, rot)];
}
