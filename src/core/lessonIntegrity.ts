import type { CompiledAtom, CompiledCorpus, CompiledLesson, LessonVisualStatus, LockMode } from './types';
import type { ProgressSnapshot } from './worldStore';
import { HISTORICAL_LESSON_MEMBERSHIPS } from './historicalLessonMemberships.ts';
import { topicProofsByAtom } from './topicPilot.ts';
import {DE_NEW_ID,germanAliasStatePresence} from './dePedagogicAlias.ts';

/** Historical raw IDs are useful for preserving records, never for unlocking. */
export function masteredAtoms(progress: Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms'>): Set<string> {
  const demoted = new Set(progress.demotedAtoms);
  return new Set(progress.verifiedAtoms.filter((id) => !demoted.has(id)));
}
export type StudyEvidence = Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms'> & Partial<Pick<ProgressSnapshot, 'provisionalAtoms' | 'completedLessonIds' | 'reassessedSenseKeys' | 'topicRecallProofs'>>;
export const pendingLexicalSense = (atom: CompiledAtom | undefined): boolean => !!atom && (atom.senseReview === 'needs-character-sense-verification' || atom.senseReview === 'needs-composition-sense-verification');
/** Exact lexical version, not a generic correctness assertion. Only a completed real
 * standard lesson records it. A later change to gloss or pronunciation invalidates it. */
export function correctedSenseKey(id: string, atom: CompiledAtom): string {
  return JSON.stringify([id, atom.v, atom.p]);
}
export function hasReassessedSense(id: string, atom: CompiledAtom, progress: StudyEvidence): boolean {
  return atom.senseReview !== 'corrected-meaning-needs-reassessment' || (progress.reassessedSenseKeys ?? []).includes(correctedSenseKey(id, atom));
}

export function exactComponents(corpus: CompiledCorpus, id: string): string[] | null {
  const atom = corpus.atoms[id];
  if (!atom) return null;
  if (atom.t === 1) return [];
  // Explicit metadata wins; an empty or malformed declared array is not silently
  // reconstructed. Only undeclared all-Han Chinese headwords use literal characters.
  const declared = atom.parts !== undefined ? atom.parts : (corpus.lang ?? 'zh') === 'zh' && /^\p{Script=Han}+$/u.test(id) ? Array.from(id) : [];
  if (!Array.isArray(declared) || declared.length < 2 || declared.includes(id) || declared.some(part => typeof part !== 'string' || !Object.hasOwn(corpus.atoms, part) || corpus.atoms[part].t >= atom.t || corpus.atoms[part].r > atom.r)) return null;
  return declared;
}

/** Structural dependency validation is independent of progress. A pending sense or
 * invalid component at any depth blocks only lessons actually depending on it. */
export function atomStructuralIssue(corpus: CompiledCorpus, id: string, memo = new Map<string, string | null>()): string | null {
  if (memo.has(id)) return memo.get(id)!;
  if (!Object.hasOwn(corpus.atoms, id)) return 'Thiếu đơn vị từ vựng trong dữ liệu.';
  const atom = corpus.atoms[id];
  if (pendingLexicalSense(atom)) {
    const reason = atom.senseReview === 'needs-character-sense-verification' ? 'Nghĩa của đơn vị đang chờ kiểm định.' : 'Nghĩa hoặc cấu thành của đơn vị đang chờ kiểm định.';
    memo.set(id, reason);return reason;
  }
  const parts = exactComponents(corpus, id);
  if (parts === null) { const reason = 'Cấu thành chưa đầy đủ hoặc không đúng thứ tự bậc.';memo.set(id, reason);return reason; }
  memo.set(id, 'Quan hệ cấu thành không hợp lệ.');
  for (const part of parts) if (atomStructuralIssue(corpus, part, memo)) { const reason = 'Một đơn vị nền tảng bắt buộc đang chờ kiểm định.';memo.set(id, reason);return reason; }
  memo.set(id, null);return null;
}
export function lessonStructuralIssue(corpus: CompiledCorpus, lesson: CompiledLesson, memo = new Map<string, string | null>()): string | null {
  if (!lesson.w.length || new Set(lesson.w).size !== lesson.w.length || lesson.w.some(id => !Object.hasOwn(corpus.atoms, id))) return 'Bài chưa đủ dữ liệu hợp lệ.';
  for (const id of lesson.w) {
    const a = corpus.atoms[id];
    if (a.t !== lesson.t || a.r !== lesson.r) return 'Bậc hoặc vòng của từ trong bài chưa được xác minh.';
    const issue = atomStructuralIssue(corpus, id, memo);
    if (issue) return issue;
  }
  return null;
}

/** Independent completion + same verified ID, with explicit historical membership
 * compatibility for audited lesson splits. Completion alone never grants mastery. */
export function hasRecordedLessonEvidence(corpus: CompiledCorpus, progress: StudyEvidence): Set<string> {
  const completed = new Set(progress.completedLessonIds ?? []);
  const membership = new Set<string>();
  const current = new Set<string>();
  for (const lesson of corpus.lessons) for (const id of lesson.w) {
    const a = corpus.atoms[id];
    if (!a || a.r !== lesson.r || a.t !== lesson.t) continue;
    current.add(id);
    if (completed.has(lesson.id)) membership.add(id);
  }
  const historical = HISTORICAL_LESSON_MEMBERSHIPS[corpus.lang ?? 'zh'] ?? {};
  for (const [id, oldIds] of Object.entries(historical)) if (current.has(id) && oldIds.some(old => completed.has(old))) membership.add(id);
  return membership;
}
/** Study closure accepts exact topic text proofs only as independent units.
 * The standard-only closure below never accepts them as formal assessment evidence. */
export function verifiedStudyAtoms(corpus: CompiledCorpus, progress: StudyEvidence, includeTopic=true): Set<string> {
  const recorded = hasRecordedLessonEvidence(corpus, progress);
  const verified = new Set(progress.verifiedAtoms ?? []);
  const provisional = new Set(progress.provisionalAtoms ?? []);
  const demoted = new Set(progress.demotedAtoms ?? []);
  const senses = new Set(progress.reassessedSenseKeys ?? []);
  const topic=includeTopic?topicProofsByAtom(corpus,progress.topicRecallProofs):new Map<string,never>();
  const pendingAlias=corpus.lang==='de'&&germanAliasStatePresence(progress).old;
  const memo = new Map<string, boolean>();
  const qualifies = (id: string): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    memo.set(id, false);
    if ((pendingAlias&&id===DE_NEW_ID)||!Object.hasOwn(corpus.atoms,id)||provisional.has(id)||demoted.has(id))return false;
    const standard=recorded.has(id)&&verified.has(id),topicEvidence=topic.get(id);
    if(!standard&&!topicEvidence)return false;
    const atom=corpus.atoms[id];
    if(pendingLexicalSense(atom))return false;
    if(atom.senseReview==='corrected-meaning-needs-reassessment'&&!senses.has(correctedSenseKey(id,atom)))return false;
    const parts=exactComponents(corpus,id);
    const ok=parts!==null&&parts.every(qualifies)&&(standard||!!topicEvidence&&topicEvidence.anchor.prefix.every(qualifies));
    memo.set(id,ok);return ok;
  };
  return new Set([...new Set([...verified,...topic.keys()])].filter(qualifies));
}

/** Full lesson / exam / FSRS evidence is never inferred from a topic unit proof.
 * Recorded standard atoms can depend on a genuinely learned topic unit for study,
 * but formal mock deliberately uses the stricter recursive standard-only set. */
export function verifiedStandardStudyAtoms(corpus:CompiledCorpus,progress:StudyEvidence):Set<string>{
  return verifiedStudyAtoms(corpus,progress,false);
}
export function standardRecordedStudyAtoms(corpus:CompiledCorpus,progress:StudyEvidence,known:ReadonlySet<string>=verifiedStudyAtoms(corpus,progress)):Set<string>{
  const recorded=hasRecordedLessonEvidence(corpus,progress),raw=new Set(progress.verifiedAtoms??[]);
  return new Set([...known].filter(id=>raw.has(id)&&recorded.has(id)));
}
export function verifiedFullLessonIds(corpus:CompiledCorpus,progress:StudyEvidence,known:ReadonlySet<string>=verifiedStudyAtoms(corpus,progress)):Set<string>{
  const standard=standardRecordedStudyAtoms(corpus,progress,known),memo=new Map<string,string|null>();
  return new Set(corpus.lessons.filter(l=>l.w.length>0&&l.w.every(id=>standard.has(id))&&!lessonPrerequisiteIssue(corpus,l,known,memo)).map(l=>l.id));
}

/** Returns all direct, relevant prerequisite IDs not yet established. */
export function missingLessonComponents(corpus: CompiledCorpus, lesson: CompiledLesson, learned: ReadonlySet<string>): string[] {
  return [...new Set(lesson.w.flatMap(id => exactComponents(corpus,id) ?? []).filter(id => !learned.has(id)))];
}
export function lessonPrerequisiteIssue(corpus: CompiledCorpus, lesson: CompiledLesson, learned: ReadonlySet<string>, structuralMemo = new Map<string,string|null>()): string | null {
  const issue = lessonStructuralIssue(corpus, lesson, structuralMemo);
  if (issue) return issue;
  const missing = missingLessonComponents(corpus, lesson, learned);
  return missing.length ? `Cần xác thực ${missing.length} đơn vị nền tảng trực tiếp của bài này trước khi học.` : null;
}
export function studyOrder(corpus: CompiledCorpus, mode: LockMode): CompiledLesson[] {
  return mode === 'full-tree' ? [...corpus.lessons].sort((a, b) => a.t - b.t || a.r - b.r || a.tu - b.tu) : corpus.lessons;
}
export function studyGate(corpus: CompiledCorpus, lesson: CompiledLesson, learned: ReadonlySet<string>, statuses: ReadonlyMap<string, LessonVisualStatus>): string | null {
  const actual = corpus.lessons.find(l => l.id === lesson.id);
  if (!actual || actual.r !== lesson.r || actual.t !== lesson.t || actual.w.length !== lesson.w.length || actual.w.some((id,i) => id !== lesson.w[i])) return 'Bài không thuộc sách đang mở hoặc dữ liệu khác phiên bản.';
  const structureIssue = lessonPrerequisiteIssue(corpus, actual, learned);
  if (structureIssue) return structureIssue;
  const status = statuses.get(actual.id);
  if (!status || !['active','available','verified','due'].includes(status)) return 'Bài chưa đủ điều kiện học theo tiến độ hiện tại.';
  return null;
}

/** Actual missing component lessons, including their unavoidable lesson siblings.
 * Never route the learner to an unrelated global-order lesson. */
export function prerequisiteFoundation(corpus: CompiledCorpus, targets: readonly CompiledLesson[], learned: ReadonlySet<string>, statuses: ReadonlyMap<string, LessonVisualStatus>, mode: LockMode): CompiledLesson | null {
  const byAtom = new Map<string, CompiledLesson>();
  for (const l of corpus.lessons) for (const id of l.w) byAtom.set(id, l);
  const needed = new Set<string>();
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (learned.has(id) || seen.has(id)) return;seen.add(id);
    const lesson = byAtom.get(id);
    if (!lesson || lessonStructuralIssue(corpus, lesson)) return;
    needed.add(lesson.id);
    for (const part of missingLessonComponents(corpus, lesson, learned)) visit(part);
  };
  for (const target of targets) for (const id of missingLessonComponents(corpus,target,learned)) visit(id);
  return studyOrder(corpus, mode).find(l => needed.has(l.id) && l.w.some(id=>!learned.has(id)) && !studyGate(corpus,l,learned,statuses)) ?? null;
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

/** Topic review shares the exact independently documented prerequisite closure. */
export function topicReviewMasteredAtoms(corpus: CompiledCorpus, progress: StudyEvidence): Set<string> {
  return standardRecordedStudyAtoms(corpus, progress);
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
  const memo = new Map<string,string|null>();
  const structurallyValid = (l: CompiledLesson) => !lessonStructuralIssue(corpus,l,memo);
  const reviewIds = new Set(verifiedThemeReviewIds(corpus, themeId, reviewLearned, tierFilter));
  const completed = matchingLessons.filter(l => ['verified','due'].includes(statuses.get(l.id)??'locked') && l.w.every(id => reviewIds.has(id)) && eligible(l));
  const structuralPendingLessons = matchingLessons.filter(l => !structurallyValid(l)).length;
  const pendingMatchingLessons = matchingLessons.length - completed.length;
  const unfinishedValid = matchingLessons.filter(l => structurallyValid(l) && !['verified','due'].includes(statuses.get(l.id)??'locked'));
  const match = unfinishedValid.find(eligible);
  const reviewOnly = matchingLessons.length > 0 && pendingMatchingLessons === 0;
  // No homogeneous lesson is not a learner lock. Do not invent a themed foundation or route to arbitrary content.
  // Once every complete themed lesson is verified, offer explicit review instead of unrelated continued study.
  const foundation = !match && unfinishedValid.length > 0
    ? prerequisiteFoundation(corpus, unfinishedValid, learned, statuses, mode) : null;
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
    : lang === 'ja' ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30FC\uFF70]+/gu
    : lang === 'ko' ? /\p{Script=Hangul}+/gu
    : lang === 'th' ? /\p{Script=Thai}+/gu : null;
  return !re || [...value.matchAll(re)].every((m) => inspectSentence(corpus, m[0], allowed).safe);
}

/** Render-facing metadata is stricter than example/gloss annotation: Latin-language
 * free text cannot be reliably separated from Vietnamese explanations. Keep only
 * exact reviewed grammatical labels or text that is entirely made of exposed atoms.
 * A source attribution prefix is allowed only with one exact reviewed label. */
const STUDY_METADATA_LABELS = new Set([
  'Danh từ', 'Danh từ (n)', 'Động từ', 'Động từ (v)', 'Tính từ', 'Tính từ (adj)',
  'Trạng từ', 'Trạng từ (adv)', 'Thán từ', 'Giới từ', 'Đại từ', 'Liên từ', 'Số từ',
  'Mạo từ', 'Mạo từ bất định', 'Mạo từ xác định', 'Từ hạn định', 'Trợ từ',
  'Thành ngữ', 'Cụm từ', 'Từ vựng', 'Từ gốc đơn', 'Từ phái sinh / Ghép',
  'Cụm 2 từ', 'Cụm 3 từ', 'Cụm 4 từ', 'Cụm 5 từ', 'Cụm 6 từ',
  'Giống đực', 'Giống cái', 'Giống trung', 'Động từ gốc', 'Danh từ gốc',
  'Danh từ; đơn vị từ vựng độc lập',
]);
const STUDY_METADATA_GENDER_LABELS = new Map([
  ['Giống đực (der)', 'Giống đực'], ['Giống cái (die)', 'Giống cái'],
  ['Giống trung (das)', 'Giống trung'], ['Giống đực (le)', 'Giống đực'],
  ['Giống cái (la)', 'Giống cái'],
]);
export function safeStudyMetadata(corpus: CompiledCorpus, value: string | undefined, allowed: ReadonlySet<string>): string | null {
  if (!value?.trim()) return null;
  const normalized = value.normalize('NFC').trim();
  const lang = corpus.lang ?? 'zh';
  if (!['en', 'en-AU', 'de', 'fr'].includes(lang)) return safeAnnotation(corpus, normalized, allowed) ? normalized : null;
  if (STUDY_METADATA_LABELS.has(normalized)) return normalized;
  const genderLabel = STUDY_METADATA_GENDER_LABELS.get(normalized);
  if (genderLabel) return genderLabel;
  const sourcePrefix = 'Wiktionary CC-BY-SA · ';
  if (normalized.startsWith(sourcePrefix) && STUDY_METADATA_LABELS.has(normalized.slice(sourcePrefix.length))) return normalized;
  return inspectSentence(corpus, normalized, allowed).safe ? normalized : null;
}

export function studyWordMetadata(corpus: CompiledCorpus, atom: CompiledAtom | undefined, allowed: ReadonlySet<string>) {
  const cognate = safeStudyMetadata(corpus, atom?.hv, allowed);
  const structure = safeStudyMetadata(corpus, atom?.rad, allowed);
  const structureMeaning = structure && atom?.rad
    ? safeStudyMetadata(corpus, corpus.radMeanings?.[atom.rad], allowed) : null;
  return { cognate, structure, structureMeaning, mnemonic: safeStudyMetadata(corpus, atom?.mn, allowed) };
}

/** The graph preview is render-only. Never fall back to spelling guesses or
 * expose unrelated components merely because an item occurs in a future lesson. */
export function exposedStudyComponents(corpus: CompiledCorpus, id: string, allowed: ReadonlySet<string>): string[] {
  if (!allowed.has(id) || atomStructuralIssue(corpus, id)) return [];
  const parts = exactComponents(corpus, id);
  return parts && parts.length >= 2 && parts.every(part => allowed.has(part)) ? parts : [];
}

/** Explicit Vietnamese-only labels for the already reviewed English opening
 * root/compound examples. Do not infer Vietnamese from accents (French also
 * uses them), and never accept arbitrary mixed gloss text as metadata. */
const STUDY_VI_PREVIEW_LABELS = new Set(['không khí', 'bến cảng', 'mặt trời', 'sân bay']);
export function safeStudyPreviewGloss(corpus: CompiledCorpus, atom: CompiledAtom | undefined, allowed: ReadonlySet<string>): string | null {
  const value = atom?.v?.split(/[;,]/)[0].normalize('NFC').trim();
  if (!value) return null;
  return STUDY_VI_PREVIEW_LABELS.has(value) ? value : safeStudyMetadata(corpus, value, allowed);
}

export function safeStudyRetryHint(
  corpus: CompiledCorpus, atom: CompiledAtom, allowed: ReadonlySet<string>,
  showPhonetics: boolean, labels: { phoneticLabel: string; cognateLabel: string; structLabel: string },
): string {
  const visible = studyWordMetadata(corpus, atom, allowed);
  if (visible.mnemonic) return `${visible.mnemonic}${showPhonetics && atom.p ? ` (đọc là ${atom.p})` : ''}`;
  const clues = [
    showPhonetics && atom.p ? `${labels.phoneticLabel}: ${atom.p}` : '',
    visible.cognate ? `${labels.cognateLabel}: ${visible.cognate}` : '',
    visible.structure
      ? `${labels.structLabel}: ${visible.structure}${visible.structureMeaning ? ` (${visible.structureMeaning})` : ''}` : '',
  ].filter(Boolean);
  return clues.join(' · ') || 'Xem lại phần từ đang học rồi thử một lần nữa.';
}

/** For a Korean syllable's authored gloss, its exact compatibility-jamo spelling
 * is an orthographic annotation of that exposed syllable, not an unseen word. */
export function safeKoreanStudyGloss(corpus: CompiledCorpus, id: string, allowed: ReadonlySet<string>): string | null {
  if (corpus.lang !== 'ko' || !allowed.has(id) || !/^[\uAC00-\uD7A3]$/u.test(id)) return null;
  const atom = corpus.atoms[id];
  if (!atom || pendingLexicalSense(atom)) return null;
  const code = id.charCodeAt(0) - 0xac00;
  const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const vowels = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const finals = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const formula = [initials[Math.floor(code/588)], vowels[Math.floor((code%588)/28)], ...(code%28 ? [finals[code%28]] : [])].join('+');
  const authored = atom.v.split(';').map(part => part.trim());
  const safe = authored.filter(part => {
    if (!part) return false;
    if (safeAnnotation(corpus,part,allowed)) return true;
    // Exact authored syllable label only. No unrelated foreign text or invented sense.
    return part.replace(/\s+/g,'') === `âmtiết${id}(${formula})`;
  });
  return safe.length ? safe.join('; ') : null;
}

/** A bookmark, old Blitz/provisional grant or self-rating is not evidence of study.
 * Keep historical progress intact, but require the independently recorded lesson
 * completion and verified ID before awarding anything from a review path.
 */
export function reviewEligibility(corpus: CompiledCorpus, progress: StudyEvidence) {
  const known = standardRecordedStudyAtoms(corpus, progress);
  const taught = hasRecordedLessonEvidence(corpus, progress);
  const verified = new Set(progress.verifiedAtoms);
  const provisional = new Set(progress.provisionalAtoms ?? []);
  const recoverable = new Set<string>();
  for (const id of progress.demotedAtoms ?? []) {
    const atom = corpus.atoms[id];
    if (!atom || pendingLexicalSense(atom) || !taught.has(id) || !verified.has(id) || provisional.has(id) || !hasReassessedSense(id, atom, progress)) continue;
    const parts = exactComponents(corpus,id);
    if(parts !== null && parts.every(p=>known.has(p))) recoverable.add(id);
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
