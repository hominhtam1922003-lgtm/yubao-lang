/**
 * Kiến trúc dữ liệu thống nhất cho Học Viện Đa Ngôn Ngữ (Tiếng Anh CEFR A1–B2 & Tiếng Nhật JLPT N5–N3).
 */

export type LangCode = 'en' | 'ja';

export interface LangExample {
  target: string;
  reading?: string; // Hiragana / Furigana cho tiếng Nhật
  phonetic?: string; // IPA cho tiếng Anh · Romaji cho tiếng Nhật
  vi: string;
  /** Nhãn nhóm tuổi riêng cho câu ví dụ (nếu nhạy cảm hơn từ gốc — DT2-004). */
  ageBand?: '4-6' | '7-11' | '12+' | 'adult';
}

export interface LangVocabItem {
  id: string;
  unitId: number;
  text: string;
  reading?: string; // Furigana cho tiếng Nhật
  phonetic: string; // IPA (EN) hoặc Romaji (JA)
  hanViet?: string; // Âm Hán-Việt cho từ có Kanji (siêu lợi thế cho người Việt!)
  meaningVi: string;
  pos?: string;
  noteVi?: string;
  /** Nhãn nhóm tuổi tối thiểu phù hợp của nội dung (DT2-004). */
  ageBand?: '4-6' | '7-11' | '12+' | 'adult';
  audio?: string; // Đường dẫn MP3 đóng gói tùy chọn (ưu tiên phát trước TTS thiết bị)
  example: LangExample;
  examples?: LangExample[]; // Câu ví dụ mở rộng đa ngữ cảnh tránh học vẹt
}

export interface LangPatternItem {
  id: string;
  frame: string;
  promptVi: string;
  choices: { text: string; sub?: string; vi: string }[];
  answer: string;
  exampleTarget: string;
  exampleReading?: string;
  exampleVi: string;
}

export interface LangGrammarSpotlight {
  /** Mã điểm ngữ pháp chuẩn (YL-152 — cổng phủ 19 chuyên đề P2-COV-04). */
  grammarId?: string;
  title: string;
  formula: string;
  explainVi: string;
  vsVietnameseVi: string;
  commonMistakeVi: string;
  /** Bậc sản sinh theo Processability Theory (1 = nhận diện, 2 = điền khung, 3 = tự tạo câu YL-153). */
  processabilityStage?: 1 | 2 | 3;
  /** YL-152 / YL-153: đề bài tự tạo câu ứng dụng điểm ngữ pháp và mẫu regex kiểm chứng tối thiểu. */
  productionPromptVi?: string;
  grammarMustMatchRe?: string;
  example: LangExample;
  examples?: LangExample[];
}

export interface LangStoryLine {
  speaker: string;
  target: string;
  reading?: string;
  phonetic?: string;
  vi: string;
}

export interface LangStoryQuestion {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explainVi: string;
}

export interface LangStory {
  unitId: number;
  title: string;
  subtitleVi: string;
  lines: LangStoryLine[];
  questions: LangStoryQuestion[];
}

export interface LangRoleplayTurn {
  npcTarget: string;
  npcReading?: string;
  npcPhonetic?: string;
  npcVi: string;
  promptVi: string;
  options: {
    target: string;
    reading?: string;
    phonetic?: string;
    vi: string;
    correct: boolean;
  }[];
}

export interface LangRadioEpisode {
  unitId: number;
  title: string;
  subtitleVi: string;
  tracks: LangStoryLine[];
  roleplay: LangRoleplayTurn[];
}

export interface LangUnit {
  id: number;
  stage: 1 | 2 | 3 | 4;
  levelBadge: string;
  title: string;
  subtitle: string;
  grammar: LangGrammarSpotlight;
  /** Chuyên đề ngữ pháp bổ sung của unit (YL-152 — phủ đủ 4 chuyên đề EN & 3 chuyên đề JA thiếu). */
  extraGrammars?: LangGrammarSpotlight[];
  patterns: LangPatternItem[];
  words: LangVocabItem[];
  story: LangStory;
  radio: LangRadioEpisode;
}

export interface LangStageMeta {
  id: 1 | 2 | 3 | 4;
  shortLabel: string;
  title: string;
  levelRange: string;
}

export interface LangCourseBundle {
  lang: LangCode;
  schoolNameVi: string;
  schoolSubVi: string;
  accentColor: string;
  accentDeep: string;
  accentSoft: string;
  accentText: string;
  stages: LangStageMeta[];
  units: LangUnit[];
}
