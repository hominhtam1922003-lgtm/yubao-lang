export type WorldTier = 1 | 2 | 3 | 4;
export type WorldRing = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type LockMode = 'ring-wave' | 'full-tree';
export type LangId = 'zh' | 'en' | 'en-AU' | 'ja' | 'ko' | 'th' | 'de' | 'fr';
export type ScriptMode = 'cjk' | 'ja' | 'ko' | 'th' | 'latin';

export const ALL_LANG_IDS: readonly LangId[] = ['zh', 'en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];

export interface CompiledAtom {
  t: WorldTier;
  r: WorldRing;
  p: string;   // pinyin / IPA / Kana-Romaji / Romaja / RTGS
  v: string;   // clean safe Vietnamese meaning
  hv: string;  // Hán-Việt / POS / Gender / Thai tone class / US-UK diff
  rad: string; // radical / structural composition note
  a: string;   // audio relative path (optional, falls back to BCP-47 speech engine)
  mc: 'free' | 'bound' | 'paired' | 'redup';
  prod: number;
  up: string[]; // preview compound words unlocked by this root
  th?: string[]; // reviewed thematic topic IDs; [] means unclassified
  themeReview?: 'needs-theme-verification'; // unclassified or uncertain; never a learner-facing topic
  mn?: string;   // visual/component/cultural memory note in Vietnamese
  parts?: string[]; // explicit Tier 1 constituent roots for non-CJK & compositional languages
  studyDistractors?: string[]; // contextual distractors, still restricted to mastered IDs
  audioVerification?: 'machine-text-verified-needs-human-review' | 'human-recorded-text-verified-needs-native-review'; // educational playback only; do not score listening/pronunciation
  retiredAudioPaths?: string[]; // exact unsafe historic media paths; preserved bytes must never be played
  readingReview?: 'official-context' | 'official-reading-list' | 'special-compound'; // kanji reading reference, not a standalone spoken-answer key
  senseReview?: 'needs-character-sense-verification' | 'corrected-meaning-needs-reassessment' | 'needs-composition-sense-verification'; // not formal assessed lexical sense until reviewed or reassessed
  audioReview?: 'needs-phonetic-verification'; // Existing clip retained, but never assessed until reviewed against corrected phonetics
  exReview?: 'template' | 'phonetics-mismatch' | 'prerequisite-pending'; // raw example retained for editorial review, never learner-facing
  ex?: [string, string, string, string]; // [targetSentence, phonetic, vi, audioPath]
}

export interface CompiledLesson {
  id: string;
  u: number;   // 1-based global unit index
  tu: number;  // 1-based tier unit index
  r: WorldRing;
  t: WorldTier;
  w: string[]; // atom IDs (2-4 items)
  bt: 'root' | 'coocc' | 'rad' | 'shared' | 'anchor';
  br: string[]; // bridge items from previous lesson
  th?: string; // primary theme ID
}

export interface CorpusTheme {
  id: string;
  nameVi: string;
  descVi: string;
  wordCount: number;
  lessonCount: number;
}

export interface CorpusAudit {
  rawWords: number;
  closedTotal: number;
  rawSingles: number;
  autoClosedSingles: number;
  totalSingles: number;
  t2Count: number;
  t3Count: number;
  t4Count: number;
  pairedLoanPairs: number;
  cleanedTrunc: number;
  scrubbedSens: number;
  compileMs: number;
  t1BridgePct: number;
  t2BridgePct: number;
  t3BridgePct: number;
  t4BridgePct: number;
  themeCount?: number;
}

export interface CompiledCorpus {
  version: number;
  lang?: LangId;
  bcp47?: string;
  scriptMode?: ScriptMode;
  supportsStrokeWriter?: boolean;
  ringLabel?: string;
  ringNames?: string[];
  tierLabels?: [string, string, string, string];
  phoneticLabel?: string;
  cognateLabel?: string;
  structLabel?: string;
  audioBaseUrl: string;
  audit: CorpusAudit;
  themes?: CorpusTheme[];
  radMeanings?: Record<string, string>;
  lessons: CompiledLesson[];
  atoms: Record<string, CompiledAtom>;
}

export interface ResolvedCorpusMeta {
  lang: LangId;
  bcp47: string;
  scriptMode: ScriptMode;
  supportsStrokeWriter: boolean;
  ringLabel: string;
  ringNames: string[];
  rings: WorldRing[];
  tierLabels: [string, string, string, string];
  phoneticLabel: string;
  cognateLabel: string;
  structLabel: string;
}

export function getCorpusMeta(corpus: CompiledCorpus): ResolvedCorpusMeta {
  const lang: LangId = corpus.lang ?? 'zh';
  const maxRing = corpus.lessons.reduce((m, l) => Math.max(m, l.r), 1);
  const rings: WorldRing[] = [];
  for (let r = 1; r <= maxRing; r++) rings.push(r as WorldRing);
  const ringLabel = corpus.ringLabel ?? 'HSK';
  const ringNames =
    corpus.ringNames && corpus.ringNames.length >= maxRing
      ? corpus.ringNames.slice(0, maxRing)
      : rings.map((r) => `${ringLabel} ${r}`);

  return {
    lang,
    bcp47: corpus.bcp47 ?? 'zh-CN',
    scriptMode: corpus.scriptMode ?? 'cjk',
    supportsStrokeWriter: corpus.supportsStrokeWriter ?? lang === 'zh',
    ringLabel,
    ringNames,
    rings,
    tierLabels: corpus.tierLabels ?? ['1 chữ', '2 chữ', '3 chữ', '4+ chữ'],
    phoneticLabel: corpus.phoneticLabel ?? 'Pinyin',
    cognateLabel: corpus.cognateLabel ?? 'Âm Hán-Việt',
    structLabel: corpus.structLabel ?? 'Bộ thủ',
  };
}

export type LessonVisualStatus = 'locked' | 'upcoming' | 'active' | 'available' | 'provisional' | 'verified' | 'due';

import { LANGUAGE_REGISTRY } from './languageRegistry';

export interface ForestLanguageSpec {
  id: LangId;
  bcp47: string;
  nameVi: string;
  treeNameVi: string;
  subtitleVi: string;
  wordCountHint: number;
  lessonCountHint: number;
  status: 'live' | 'preview';
  accentHex: string;
  tiersVi: [string, string, string, string];
}

/**
 * Single-source-of-truth view derived from LANGUAGE_REGISTRY (dead 3D fields removed).
 */
export const FOREST_LANGUAGES: readonly ForestLanguageSpec[] = LANGUAGE_REGISTRY.map((l) => ({
  id: l.id,
  bcp47: l.bcp47,
  nameVi: l.nameVi,
  treeNameVi: l.bookNameVi,
  subtitleVi: l.subtitleVi,
  wordCountHint: l.wordCountHint,
  lessonCountHint: l.lessonCountHint,
  status: l.status,
  accentHex: l.accentHex,
  tiersVi: l.tiersVi,
}));
