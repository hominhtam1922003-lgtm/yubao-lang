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

export const VALID_CONTENT_STATUSES: Set<string>;
export const VALID_AGE_BANDS: Set<string>;

export function verifyWordAgeBandGate(
  word: Record<string, unknown>,
  opts?: { lang?: string; family?: string },
): { ok: boolean; errors: Array<{ code: string; category?: string; minAllowedBand?: string; reason: string }> };

export function getContentStatusBadge(status?: string | null): string | null;

export function verifyExerciseAlignment(question: {
  kind?: string;
  targetText?: string;
  sentenceTarget?: string;
  answer?: string;
  options?: Array<{ label?: string; value?: string }>;
  pairs?: Array<{ hanzi?: string; left?: string; text?: string; vi?: string; right?: string; meaning?: string }>;
  tiles?: string[];
}): { ok: boolean; errors: string[] };

export function verifyReadingQuestionAlignment(question: {
  id?: string;
  type?: string;
  options?: Array<string | { label?: string; value?: string }>;
  answer?: number;
}): { ok: boolean; errors: string[] };

export function verifyAsrTranscriptMatch(
  lang: 'zh' | 'en' | 'ja',
  expectedText: string,
  asrTranscript: string,
  maxCer?: number,
): { ok: boolean; cer: number; expectedNorm: string; gotNorm: string; regenerate: boolean };

export interface CourseCoreLangSummary {
  file: string;
  units: number;
  words: number;
  patterns: number;
  storyQuestions: number;
  roleplays: number;
  overlapWithStageWords: number;
  uniqueToCourse: number;
  manifestChecked: boolean;
}

export interface CourseCoreAuditResult {
  ok: boolean;
  langs: Record<string, CourseCoreLangSummary>;
  totals: { units: number; words: number; patterns: number; storyQuestions: number; roleplays: number };
  errors: Array<Record<string, unknown>>;
}

export function auditLangCourseCore(opts?: { repoRoot?: string }): CourseCoreAuditResult;

export function runRepoAudit(options?: {
  repoRoot?: string;
  strict?: boolean;
  updateBaseline?: boolean;
  silent?: boolean;
  baselinePath?: string | null;
  asrUrl?: string;
  asrCmd?: string;
  asrSample?: number;
}): Promise<{
  ok: boolean;
  zhWordsChecked: number;
  zhReadingErrors: Array<Record<string, unknown>>;
  zhAudioMissing: Array<Record<string, unknown>>;
  trackWordsChecked: number;
  trackReadingErrors: Array<Record<string, unknown>>;
  trackAudioMissing: Array<Record<string, unknown>>;
  enWordsChecked: number;
  enIpaErrors: Array<Record<string, unknown>>;
  jaWordsChecked: number;
  jaReadingErrors: Array<Record<string, unknown>>;
  trapsChecked: number;
  trapErrors: Array<Record<string, unknown>>;
  contentStatusSummary: { draft: number; pilot: number; verified: number; unmarked: number };
  contentStatusErrors: Array<Record<string, unknown>>;
  ageBandSummary: { '4-6': number; '7-11': number; '12+': number; adult: number; missing: number; invalid: number };
  ageBandErrors: Array<Record<string, unknown>>;
  coverage: {
    totalExamplesChecked: number;
    totalOutOfLevel: number;
    byFamily: Record<string, { checked: number; outOfLevel: number; kind: string }>;
    sampleErrors: Array<Record<string, unknown>>;
  };
  alignment: {
    exercisesChecked: number;
    readingQuestionsChecked: number;
    exerciseErrors: Array<{ id: string; family: string; stage: number; lessonId: string; kind: string; errors: string[] }>;
    readingQuestionErrors: Array<Record<string, unknown>>;
  };
  courseCore: CourseCoreAuditResult;
  asrBatch: { enabled: boolean; checked: number; failed: Array<Record<string, unknown>> };
  ratchetFailures: string[];
}>;
