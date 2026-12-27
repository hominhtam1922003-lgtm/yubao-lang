import { getCorpusMeta, type CompiledAtom, type CompiledCorpus } from './types';
import {getHumanLearningClip,isHumanLearningAudioPath,isRetiredHumanAudioPath,humanText,getTtsPolicyEntry,isExactPolicyTts,isArchivedHumanAudioPath,isTtsPolicyLearningOnlyPath,isUntrustedPolicyTtsPath} from './humanLearningAudio.ts';
export {getHumanLearningClip,isHumanLearningAudioPath,isHumanLearningFallbackForbidden} from './humanLearningAudio.ts';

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
    const h=getHumanLearningClip(atom.a);
    if(h&&h.id===id&&h.locale===locale&&atom.audioVerification==='human-recorded-text-verified-needs-native-review'&&h.retired&&atom.retiredAudioPaths?.includes(h.retired)) paths.add(h.retired);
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
  // Exact retired article clip is denied even before a verified book is loaded.
  try { if(new URL(path??'','https://local.invalid/').pathname.toLowerCase().endsWith('/audio/v1/de/words/7a3fb45ad9fa40180d98.mp3'))return true; } catch { /* ordinary policy below */ }
  return Boolean(key && (isArchivedHumanAudioPath(path)||isUntrustedPolicyTtsPath(path)||isRetiredHumanAudioPath(path)||[...byLocale.values()].some(policy => policy.paths.has(key))));
}

/** Never fall back to TTS for an uncertain standalone reading or reviewed MP3. */
export function isPendingAudioPlayback(text: string, path: string | undefined, locale: string): boolean {
  if(normalizeLocale(locale)==='de-de'&&['die mitglied','das mitglied'].includes(normalizeText(text)))return true;
  const policy=getTtsPolicyEntry(text,locale);
  if(policy){if(!isExactPolicyTts(text,path,locale))return true;return isPendingAudioPath(path)||Boolean(byLocale.get(normalizeLocale(locale))?.texts.has(normalizeText(text)));}
  if(isTtsPolicyLearningOnlyPath(path))return true;
  const expected=humanText(text,locale);const human=getHumanLearningClip(path);
  if(expected||isHumanLearningAudioPath(path)){if(!expected||human!==expected)return true;}
  return isPendingAudioPath(path) || Boolean(byLocale.get(normalizeLocale(locale))?.texts.has(normalizeText(text)));
}