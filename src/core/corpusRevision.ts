import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase5-20261225-717e4df7507a';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': 'e391ee82a2f71d1eea31420822d35d2a847cd49c7e4f7ec92d0b657f93e57dbe',
  'en': '944c5cc6f0b466b79cad157a2b680feeefd0f60855fc7ff5c052db96b240ee94',
  'en-AU': '7ad96698af3d2ebbf2d8b5b91e44e39530f3f11846d7d858c0c880cfa057527c',
  'ja': 'c7f2871108ce1b91b201e671a4939854903b86bc0eb595adc28a9085ea7b92db',
  'ko': '6db4b32da8332eeee7e22d688620716d6d8db3691e4ace2fbdf64d85fd56910c',
  'th': '17344df4c912a5f9f81c987cd42238dd2b735ff7f709f47b2e7918c2c88e3946',
  'de': 'c121e18ea3fe351470a9362a342fabea5b0f3c7f1b35f57fc498c3e278456457',
  'fr': '0a2f1130f2e0a5bed141ebde8d4843f96156c172a8d00b0a6458d56b17035f65',
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}