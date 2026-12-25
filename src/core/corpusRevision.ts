import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase8-20261225-059034a3a108';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': 'e391ee82a2f71d1eea31420822d35d2a847cd49c7e4f7ec92d0b657f93e57dbe',
  'en': '71cdd2efe66e6a29ac056d04f28e5606dcff1b8990f441f5c0ac758b906982d6',
  'en-AU': '9b2942813cf9d37ead8e25e68187b558e5c9e6bd5d75393af9bcfbe021929f5b',
  'ja': '64f10a30c454b14a250c3e402d3867ff88a8a0504dc8747c874a7dc2bdf16936',
  'ko': '72c347d00f98fec48bb99c38fa47acccbe76f370e38a839cf4e0d83bbed01b32',
  'th': '17344df4c912a5f9f81c987cd42238dd2b735ff7f709f47b2e7918c2c88e3946',
  'de': '5d4095da0143ec76dc1870db9aa4c158b8da73740514b2e575218c5c09fc9cf5',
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