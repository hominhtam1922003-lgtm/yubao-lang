import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase14-20261226-2983ed8879dd';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '65ba41fcba74a47dcefb8fcf7a9d31199c6971a4a4ecc2102941389e8a80635e',
  'en': 'd7f289c106781e61acf17f1e9c92b9e2239125b3c138240587322b93561e5b35',
  'en-AU': '81e09a7179edae631f38b06d235efcc865c0bfaed3d004ea39759ec4e115fbfa',
  'ja': '2b1a87b38a528003c23913337d3258c441b945671072da6a2be52423e167c427',
  'ko': 'd91937e8d1068de0e0691c7a198bb324d69fd57c9a04102e0314002faded76ee',
  'th': '88d00144e8e78e4109a7aa58a61feaeb428d4146081358d79a2a0781b413f4f0',
  'de': '63f5d0f23d20ed4ff953ee1944691221b71fcf2b76aea19107849145f1d3e0df',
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