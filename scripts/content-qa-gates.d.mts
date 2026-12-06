export function checkOutOfLevelSentence(
  lang: 'zh' | 'en' | 'ja',
  sentence: string,
  allowedWordsSet: Set<string>,
): { ok: boolean; unknownTokens: string[] };

export function verifyReadingAgainstDictionary(opts: {
  lang: 'zh' | 'en' | 'ja';
  text: string;
  reading: string;
  cedictMap?: Map<string, string[]>;
  jmdictMap?: Map<string, string[]>;
}): { ok: boolean; reason?: string };

export function verifyWordInDictionary(opts: {
  lang: 'zh' | 'en' | 'ja';
  word: string;
  meaningHint?: string;
  dictSet?: Set<string>;
  meaningMap?: Map<string, string[]>;
}): { ok: boolean; reason?: string };

export function verifyExerciseAlignment(question: {
  kind?: string;
  targetText?: string;
  sentenceTarget?: string;
  answer?: string;
  options?: Array<{ label?: string; value?: string }>;
}): { ok: boolean; errors: string[] };

export function verifyAsrTranscriptMatch(
  lang: 'zh' | 'en' | 'ja',
  expectedText: string,
  asrTranscript: string,
  maxCer?: number,
): { ok: boolean; cer: number; expectedNorm: string; gotNorm: string; regenerate: boolean };
