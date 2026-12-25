import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase18-20261226-f8d0bf64f521';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '65ba41fcba74a47dcefb8fcf7a9d31199c6971a4a4ecc2102941389e8a80635e',
  'en': 'f8d0bf64f521e6147a4cde869887cdda0ab367eb9110ffdd301afde736d2e831',
  'en-AU': '430a9d8db979544b0b6fa31f12b8c6a58cd7b1d4c81117a8966017cae956bc89',
  'ja': '0dc37240b601abbbf8574ff989232719d1958252c8e04f58677569174832dc66',
  'ko': 'd91937e8d1068de0e0691c7a198bb324d69fd57c9a04102e0314002faded76ee',
  'th': '88d00144e8e78e4109a7aa58a61feaeb428d4146081358d79a2a0781b413f4f0',
  'de': 'aaf9cefb59414a9c5efbbb1c017ed0fec64bddd5749dd938a5dac63d60e3af1d',
  'fr': '4f05cc17bffbc35b486d439337d7e0f854ac2880454c090ac1a9ee2afcd0fa16',
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}