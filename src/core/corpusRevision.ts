import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase6-20261225-c7c14d091874';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': 'e391ee82a2f71d1eea31420822d35d2a847cd49c7e4f7ec92d0b657f93e57dbe',
  'en': '26770a109caf5402ce1dd33f9f86cb915b88f14957a827dec6c588e3053c833a',
  'en-AU': 'db4d4319d7cb0cd0a6d0416f1fd8014e8bf18bea90c207591ecc85489cce199f',
  'ja': '6f54bc7df20accc78a13017be9a5cac2b4554a4175289d560b1ac87275e407de',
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