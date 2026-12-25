import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase12-20261226-6101a7cdbbc8';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '65ba41fcba74a47dcefb8fcf7a9d31199c6971a4a4ecc2102941389e8a80635e',
  'en': '2e4e8c0f59859d1a17720550c200cf42eac1475a00d889461327933735ede192',
  'en-AU': '33340f54280a03e392b6be4f451abbb33e96f88fc98169ea104fbef669640517',
  'ja': '2b1a87b38a528003c23913337d3258c441b945671072da6a2be52423e167c427',
  'ko': 'd91937e8d1068de0e0691c7a198bb324d69fd57c9a04102e0314002faded76ee',
  'th': 'bba5a0e9aa267747de177a68128b6f7b10665f671747a9fa27458c8e12bd38e4',
  'de': '63f5d0f23d20ed4ff953ee1944691221b71fcf2b76aea19107849145f1d3e0df',
  'fr': '44f7bfc7c1c076a4c493c06b9abab7b305a628791706f5c0dd35c235a1666c76',
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}