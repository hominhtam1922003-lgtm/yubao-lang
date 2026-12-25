import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase4-20261225-01a068b6cf66';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': 'e391ee82a2f71d1eea31420822d35d2a847cd49c7e4f7ec92d0b657f93e57dbe',
  'en': 'a69df6b00d099b3b4af07385508932849cf7b405947dd25e4d2ca8860f26b10d',
  'en-AU': '70fcfd1a1866550147475290f405b038b688710ad89e4eed8effd254effc7e6b',
  'ja': '25293088040a5b536d6775e55d2567896fa4eeae1155fbe4db2d3f6d25d52236',
  'ko': 'c66e053e711b9bac661f939dce4d64ce8f763289b6a5107c0118659688348594',
  'th': '17344df4c912a5f9f81c987cd42238dd2b735ff7f709f47b2e7918c2c88e3946',
  'de': 'c121e18ea3fe351470a9362a342fabea5b0f3c7f1b35f57fc498c3e278456457',
  'fr': '978b26236c0660b447add0d3130ccfe39b91a68454fa2bbffe5eca9742405aa5',
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}