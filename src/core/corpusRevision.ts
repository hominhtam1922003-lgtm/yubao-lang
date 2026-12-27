import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase39-20261227-8632b94ce546';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '65ba41fcba74a47dcefb8fcf7a9d31199c6971a4a4ecc2102941389e8a80635e',
  'en': '028bc2d190568d21b8985114805414b3c17c76b4cde0bb7a77cc70174fc6da74',
  'en-AU': '27672e22cb4dff6cfafc4c8cb960dae200b5c9d5db6a8ff838302c19b9d24370',
  'ja': '17737dfca512c9dae83643632fb9cb44d9a3260d262797d40c8ff657cbe49d04',
  'ko': 'd91937e8d1068de0e0691c7a198bb324d69fd57c9a04102e0314002faded76ee',
  'th': 'a6d65609de3a40034569a1f7a9a61290b74551b5fabac5546c25ed73d50c116c',
  'de': '8632b94ce546256045e679b777223f0b36c4a1e1e91d4dc2df1b09855ab216b9',
  'fr': '4f05cc17bffbc35b486d439337d7e0f854ac2880454c090ac1a9ee2afcd0fa16',
};

// Generated count summary from exact checked-in public full corpora and manifest.
export const CORPUS_RELEASE_COUNTS: Readonly<Record<LangId, number>> = {
  "zh": 13345,
  "en": 4314,
  "en-AU": 1572,
  "ja": 2563,
  "ko": 2764,
  "th": 1853,
  "de": 2200,
  "fr": 1848
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}