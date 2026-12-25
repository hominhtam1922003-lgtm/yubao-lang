import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase10-20261225-479cef8f0bc5';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '65ba41fcba74a47dcefb8fcf7a9d31199c6971a4a4ecc2102941389e8a80635e',
  'en': '584adb0229c2895d2e30d4133165ccae07fb369171a1f067a3aee690ee88cb83',
  'en-AU': '28d75d20454c241c10517cfdf5c49eeb0ec3fac963123348b29a7cb0ba3f4c61',
  'ja': '01e8fd39dbb3e875ea3eafefcfb11b9fe9655582d0d3f7bfc28377fa4450d3de',
  'ko': '1d5496e75f5f6d595b06cd993c9ddc115cd62256776d778a1af68e72c920e2aa',
  'th': '717b8e0f4481d346ce5f825a212cb670f4fb2f905e5ef1f83fbb516fd3f24bba',
  'de': '109aa2fc64f6323d35b8d379b19f268ddb7f2ede39218612f10ceea5099268cb',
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