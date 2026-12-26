import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase28-20261226-04f40d4165c4';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '04f40d4165c429d387ac59e066eeea7eaedbb75d8ba7a23474c38cf502c785e2',
  'en': 'f8d0bf64f521e6147a4cde869887cdda0ab367eb9110ffdd301afde736d2e831',
  'en-AU': '467f142b8a56af3470759955042eed9cb6d12be48c4f3adbd5c1a5679eb909e1',
  'ja': '0dc37240b601abbbf8574ff989232719d1958252c8e04f58677569174832dc66',
  'ko': 'd91937e8d1068de0e0691c7a198bb324d69fd57c9a04102e0314002faded76ee',
  'th': 'b6883fb82ffe4860032e2ef4609cc1dbe23bb303d70f03499d3cd2437b4feb3d',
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