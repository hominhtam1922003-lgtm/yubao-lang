import { getCorpusMeta, type CompiledAtom, type CompiledCorpus } from './types';

export const isAtomAudioPending = (atom?: CompiledAtom): boolean => Boolean(atom?.audioReview || atom?.readingReview);
const byLocale = new Map<string, { texts: Set<string>; paths: Set<string> }>();
const normalizeText = (text: string) => String(text || '').normalize('NFC').trim().toLowerCase();
const normalizeLocale = (locale: string) => locale.trim().toLowerCase();
function mediaPath(value?: string): string {
  if (!value) return '';
  try {
    const path = new URL(value, 'https://local.invalid/').pathname;
    const at = path.indexOf('/audio/v1/');
    return at >= 0 ? path.slice(at) : '';
  } catch { return ''; }
}

/** Install from a verified, full release corpus before any learner-facing access. */
export function registerCorpusAudioReview(corpus: CompiledCorpus): void {
  const locale = normalizeLocale(getCorpusMeta(corpus).bcp47);
  const texts = new Set<string>(), paths = new Set<string>();
  for (const [id, atom] of Object.entries(corpus.atoms)) {
    if (!isAtomAudioPending(atom)) continue;
    texts.add(normalizeText(id));
    const path = mediaPath(atom.a);
    if (path) paths.add(path);
  }
  // Replacing a verified corpus replaces its review inventory; corrected media can become available.
  byLocale.set(locale, {texts, paths});
}

export function isPendingAudioPath(path?: string): boolean {
  const key = mediaPath(path);
  return Boolean(key && [...byLocale.values()].some(policy => policy.paths.has(key)));
}

/** Never fall back to TTS for an uncertain standalone reading or reviewed MP3. */
export function isPendingAudioPlayback(text: string, path: string | undefined, locale: string): boolean {
  return isPendingAudioPath(path) || Boolean(byLocale.get(normalizeLocale(locale))?.texts.has(normalizeText(text)));
}