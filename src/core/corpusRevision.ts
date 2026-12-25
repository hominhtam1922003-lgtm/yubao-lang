import type { CompiledCorpus, LangId } from './types';

// This release pins the actual full corpus payload, not just its URL or atom count.
// Refresh these hashes alongside library-manifest.json for every intentional corpus release.
export const CORPUS_REVISION = 'phase23-20261225';
export const CORPUS_RELEASE_SHA256: Readonly<Record<LangId, string>> = {
  'zh': '777b389bfdb97b3d8e1caa64c9c2fbc9aea7f973ef7d325c93ec5dec091a1bdf',
  'en': 'a69df6b00d099b3b4af07385508932849cf7b405947dd25e4d2ca8860f26b10d',
  'en-AU': '776c03487c46832ed94c3bf8f644723abbcd88348290aad9be6cdeba03849cbf',
  'ja': '25293088040a5b536d6775e55d2567896fa4eeae1155fbe4db2d3f6d25d52236',
  'ko': 'c66e053e711b9bac661f939dce4d64ce8f763289b6a5107c0118659688348594',
  'th': '17344df4c912a5f9f81c987cd42238dd2b735ff7f709f47b2e7918c2c88e3946',
  'de': '537daddc189c37ba17ccaadf2578e641f8c29c2a178e8561e03edd09cfefcb0c',
  'fr': '43234495fa630c3d27de6fd457f231a0d7cc0eef8cd24a5aa09c580275005df0',
};

export async function decodeReleaseCorpus(lang: LangId, response: Response): Promise<CompiledCorpus> {
  if (!response.ok) throw new Error(`Corpus unavailable: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== CORPUS_RELEASE_SHA256[lang]) throw new Error('Corpus release mismatch; reconnect and retry.');
  return JSON.parse(new TextDecoder().decode(bytes)) as CompiledCorpus;
}