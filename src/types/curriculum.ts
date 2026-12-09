export type CardFacet = 'vocab' | 'sentence' | 'writing';

export type ReviewRating = 'Again' | 'Hard' | 'Good' | 'Easy';

export interface ExampleSentence {
  hanzi: string;
  pinyin: string;
  vi: string;
  audio?: string;
  /** Nhãn nhóm tuổi riêng cho câu ví dụ (nếu nhạy cảm hơn từ gốc — DT2-004). */
  ageBand?: '4-6' | '7-11' | '12+' | 'adult';
}

export type FalseFriendLevel = 0 | 1 | 2;

export interface WordItem {
  id: string;
  topicId?: number;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  radical: string;
  level: number;
  frequency?: number;
  mnemonic?: string;
  literalVi?: string;
  usageNoteVi?: string;
  partOfSpeech?: string;
  /** Âm Hán-Việt viết hoa chữ cái đầu từng âm tiết, khớp số chữ Hán (YL-105 / YL-150). */
  hanViet?: string;
  /** Cấp độ giả bạn bè Hán–Việt (0 = cùng nghĩa · 1 = lệch sắc thái · 2 = giả bạn bè nặng — YL-150). */
  falseFriendLevel?: FalseFriendLevel;
  /** Cảnh báo ngắn <= 25 từ chỉ rõ khác biệt nghĩa với tiếng Việt khi falseFriendLevel >= 1 (YL-150). */
  falseFriendNoteVi?: string;
  /** Nhãn nhóm tuổi tối thiểu phù hợp của nội dung (DT2-004). */
  ageBand?: '4-6' | '7-11' | '12+' | 'adult';
  audio?: string;
  examples: ExampleSentence[];
}

export interface GrammarSpotlight {
  /** Mã điểm ngữ pháp chuẩn (YL-152 — nối Bot YL-145 & cổng phủ 19 chuyên đề P2-COV-04). */
  grammarId?: string;
  title: string;
  formula: string;
  explainVi: string;
  vsVietnameseVi?: string;
  commonMistakeVi?: string;
  /** Bậc sản sinh theo Processability Theory (1 = nhận diện, 2 = điền khung, 3 = tự tạo câu YL-153). */
  processabilityStage?: 1 | 2 | 3;
  /** YL-152 / YL-153: đề bài tự tạo câu ứng dụng điểm ngữ pháp và mẫu regex kiểm chứng tối thiểu. */
  productionPromptVi?: string;
  grammarMustMatchRe?: string;
  examples: ExampleSentence[];
}

export interface PatternItem {
  id: string;
  frame: string;
  pinyin: string;
  meaningVi: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleVi: string;
  audio?: string;
  slots: {
    promptVi: string;
    choices: { hanzi: string; pinyin: string; vi: string }[];
    answerHanzi: string;
  };
}

export interface DialogueTurn {
  speaker: string;
  voiceRole?: 'female' | 'male' | 'formal';
  hanzi: string;
  pinyin: string;
  vi: string;
  audio?: string;
  mode?: 'npc' | 'choice' | 'tiles' | 'pinyin' | 'shadow';
  goalLabel?: string;
  choices?: { hanzi: string; pinyin: string; vi: string; correct: boolean }[];
  tilePrompt?: string[];
  acceptedPinyin?: string[];
}

export interface ExerciseItem {
  id: string;
  kind:
    | 'meaning-choice'
    | 'hanzi-choice'
    | 'sentence-tiles'
    | 'match-pairs'
    | 'fill-blank'
    | 'listen-meaning'
    | 'listen-hanzi'
    | 'listen-tiles'
    | 'listen-blank'
    | 'listen-dialogue'
    | 'dictation';
  promptVi: string;
  audioText?: string;
  audio?: string;
  audioSlow?: string;
  hanziPrompt?: string;
  pinyinPrompt?: string;
  options?: { label: string; sub?: string; value: string }[];
  pairs?: { hanzi: string; pinyin: string; vi: string }[];
  tiles?: string[];
  answer: string;
  explainVi?: string;
}

export interface RoleplayTurn {
  npcHanzi: string;
  npcPinyin: string;
  npcVi: string;
  npcAudio?: string;
  promptVi: string;
  options: { hanzi: string; pinyin: string; vi: string; correct: boolean }[];
  expectedHanzi: string;
  replyAudio?: string;
}

export interface WritingCharSpec {
  char: string;
  pinyin: string;
  meaningVi: string;
  radical: string;
  radicalNoteVi: string;
  lookalikes: { hanzi: string; pinyin: string; vi: string }[];
}

export interface StageTestItem {
  id: string;
  skill: 'giao-tiep' | 'doc' | 'nghe' | 'viet';
  promptVi: string;
  passageHanzi?: string;
  passagePinyin?: string;
  passageVi?: string;
  audioText?: string;
  audio?: string;
  audioSlow?: string;
  writingChar?: WritingCharSpec;
  options?: { label: string; value: string }[];
  answer: string;
  explainVi?: string;
}

export interface LessonItem {
  id: string;
  stage: number;
  topicId: number;
  title: string;
  type: 'giao-tiep' | 'doc' | 'nghe' | 'viet' | 'stage-test';
  xp: number;
  coinReward?: number;
  storyContextVi?: string;
  bridgeFromPrevVi?: string;
  bridgeToNextVi?: string;
  recapWordIds?: string[];
  grammarSpotlight?: GrammarSpotlight;
  cultureTipVi?: string;
  newWords: string[];
  patterns?: PatternItem[];
  dialogue?: DialogueTurn[];
  exercises?: ExerciseItem[];
  roleplay?: RoleplayTurn[];
  listeningTracks?: { id: string; speaker: string; hanzi: string; pinyin: string; vi: string; audio?: string; audioSlow?: string; voiceRole?: string }[];
  writingChars?: WritingCharSpec[];
  stageTestItems?: StageTestItem[];
  readingId?: string;
}

export interface ReadingToken {
  w: string;
  pinyin: string;
  isNew?: boolean;
}

export interface ReadingParagraph {
  hanzi: string;
  vi: string;
  audio?: string;
  tokens: ReadingToken[];
}

export interface ReadingQuestion {
  id: string;
  type: 'mcq' | 'tf' | 'detail';
  q: string;
  options: string[];
  answer: number;
  explainVi: string;
}

export interface ReadingItem {
  id: string;
  stage: number;
  topicId: number;
  title: string;
  mode: 'fluent' | 'study';
  knownPercent: number;
  paragraphs: ReadingParagraph[];
  newWords: string[];
  questions: ReadingQuestion[];
  audioFull?: string;
  audioSentences?: string[];
  isStoryChapter?: boolean;
  chapterNumber?: number;
  cliffhangerVi?: string;
}

export interface TopicMeta {
  id: number;
  stage: number;
  title: string;
  subtitle: string;
  storyTagVi?: string;
  connectsFromVi?: string;
  ready: boolean;
  lessonIds: string[];
  readingId?: string;
}

export interface StageMeta {
  id: number;
  title: string;
  subtitle: string;
  colorToken: string;
  grammarNotes: { title: string; pattern: string; explainVi: string; exampleHanzi: string; exampleVi: string }[];
  storyChapter: { title: string; teaserVi: string; readingId?: string };
  stageTestId?: string;
  topics: TopicMeta[];
}

export interface CurriculumMeta {
  stages: StageMeta[];
}
