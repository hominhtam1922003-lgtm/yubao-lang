import { ownerStorageKey } from './storageOwner';
import type { CompiledLesson, LangId } from './types';

export type LearningDraft = {
  selectedIdx: number;
  lockedWords: Record<string, boolean>;
  phase: 'learn' | 'ready';
};
const draftPrefix = 'moc-thu-study-draft-v1:';
const prefPrefix = 'moc-thu-study-phonetics-v1:';
const contextKey = (profileId: string, lang: LangId) => encodeURIComponent(profileId || 'default') + ':' + lang;
const draftKey = (profileId: string, lang: LangId, lesson: CompiledLesson) =>
  ownerStorageKey(draftPrefix + contextKey(profileId, lang) + ':' + encodeURIComponent(lesson.id));

/**
 * Navigation-only state. No verified atoms, completion, XP, quiz result, or FSRS state
 * is read from or written to this draft. A changed lesson membership invalidates it.
 */
export function readLearningDraft(profileId: string, lang: LangId, lesson: CompiledLesson, mastered: ReadonlySet<string>): LearningDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(profileId, lang, lesson));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!Array.isArray(data.words) || JSON.stringify(data.words) !== JSON.stringify(lesson.w) ||
        !Array.isArray(data.locked) || !Number.isInteger(data.selectedIdx) ||
        (data.phase !== 'learn' && data.phase !== 'ready')) return null;
    const checked = new Set(data.locked);
    const lockedWords: Record<string, boolean> = {};
    for (const id of lesson.w) {
      // Only a contiguous series of taught/previously-mastered words is trusted.
      if (checked.has(id)) lockedWords[id] = true;
      else if (!mastered.has(id)) break;
    }
    const ready = data.phase === 'ready' && lesson.w.every(id => lockedWords[id] || mastered.has(id));
    const maxIdx = lesson.w.findIndex(id => !lockedWords[id] && !mastered.has(id));
    const selectedIdx = Math.max(0, Math.min(data.selectedIdx, lesson.w.length - 1,
      ready || maxIdx < 0 ? lesson.w.length - 1 : maxIdx));
    return { selectedIdx, lockedWords, phase: ready ? 'ready' : 'learn' };
  } catch { return null; }
}
export function saveLearningDraft(profileId: string, lang: LangId, lesson: CompiledLesson, draft: LearningDraft): void {
  try {
    localStorage.setItem(draftKey(profileId, lang, lesson), JSON.stringify({
      words: lesson.w, selectedIdx: draft.selectedIdx, phase: draft.phase,
      locked: lesson.w.filter(id => draft.lockedWords[id] === true),
    }));
  } catch { /* unavailable storage never grants progress */ }
}
export function clearLearningDraft(profileId: string, lang: LangId, lesson: CompiledLesson): void {
  try { localStorage.removeItem(draftKey(profileId, lang, lesson)); } catch { /* unavailable */ }
}
export function clearLearningDrafts(profileId: string, lang: LangId): void {
  try {
    const prefix = ownerStorageKey(draftPrefix + contextKey(profileId, lang) + ':');
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch { /* unavailable */ }
}
export function readStudyPhonetics(profileId: string, lang: LangId): boolean {
  try { return localStorage.getItem(ownerStorageKey(prefPrefix + contextKey(profileId, lang))) !== 'hidden'; } catch { return true; }
}
export function saveStudyPhonetics(profileId: string, lang: LangId, shown: boolean): void {
  try { localStorage.setItem(ownerStorageKey(prefPrefix + contextKey(profileId, lang)), shown ? 'shown' : 'hidden'); } catch { /* unavailable */ }
}
export function clearStudyPhonetics(profileId: string, lang: LangId): void {
  try { localStorage.removeItem(ownerStorageKey(prefPrefix + contextKey(profileId, lang))); } catch { /* unavailable */ }
}
export const AUDIO_RATE_OPTIONS = [0.58, 0.7, 0.85, 1] as const;
export function audioRateOptions(current: number): number[] {
  // Preserve a valid older/custom profile rate rather than pretending a different preset is selected.
  const rate = Number(current.toFixed(2));
  return [...new Set<number>([...AUDIO_RATE_OPTIONS, rate])].sort((a, b) => a - b);
}

export function initialStudyIndex(lesson: CompiledLesson, targetWord: string | null,
  draft: LearningDraft | null, mastered: ReadonlySet<string>, forceTeaching = false): number {
  if (forceTeaching) return 0;
  const target = targetWord ? lesson.w.indexOf(targetWord) : -1;
  if (target >= 0 && lesson.w.slice(0, target).every(id => mastered.has(id) || draft?.lockedWords[id])) return target;
  return draft?.selectedIdx ?? 0;
}
