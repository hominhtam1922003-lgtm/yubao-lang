/**
 * Single-Source-of-Truth Extensible Language Registry (`src/core/languageRegistry.ts`)
 * Decouples book metadata, visual theme, script configuration, and Speechify voice defaults
 * from UI components so adding a 9th+ language requires only a pack entry + compiled JSON.
 */
import type { LangId, ScriptMode } from './types';

export interface LanguageBookDescriptor {
  id: LangId;
  bcp47: string;
  scriptMode: ScriptMode;
  rtl: boolean;
  volumeLabel: string;
  scriptBadge: string;
  nameVi: string;
  bookNameVi: string;
  shortSubtitleVi: string;
  subtitleVi: string;
  editionTag: string;
  wordCountHint: number;
  lessonCountHint: number;
  status: 'live' | 'preview';
  coverImg: string;
  spineColor: string;
  boardGradient: string;
  foilColor: string;
  accentHex: string;
  tiersVi: [string, string, string, string];
  speechifyVoicePrimary: string;
  speechifyVoiceSecondary: string;
  speechifyModel: 'simba-3.5';
  examSystemLabel: string;
}

export const LANGUAGE_REGISTRY: readonly LanguageBookDescriptor[] = [
  {
    id: 'zh',
    bcp47: 'zh-CN',
    scriptMode: 'cjk',
    rtl: false,
    volumeLabel: 'TẬP I · HÁN NGỮ',
    scriptBadge: '漢',
    nameVi: 'Tiếng Trung',
    bookNameVi: 'Hán Ngữ Nhập Môn Đến Tinh Thông',
    shortSubtitleVi: '13.345 từ · 16 chủ đề thực tế · HSK V1–V7',
    subtitleVi: '13.345 mục học · 16 chủ đề thực tế · HSK V1–V7 (1→2→3→4+ chữ)',
    editionTag: '13.345 từ',
    wordCountHint: 13345,
    lessonCountHint: 4458,
    status: 'live',
    coverImg: '/images/cover-zh.jpg',
    spineColor: '#12382c',
    boardGradient: 'linear-gradient(180deg, #1d4437 0%, #102820 100%)',
    foilColor: '#eccb84',
    accentHex: '#1d5b47',
    tiersVi: ['1 chữ đơn (3.047)', 'Từ ghép 2 chữ (8.910)', 'Cụm 3 chữ (805)', 'Thành ngữ 4+ chữ (583)'],
    speechifyVoicePrimary: 'nanxu',
    speechifyVoiceSecondary: 'xubai',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'HSK 3.0',
  },
  {
    id: 'en',
    bcp47: 'en-US',
    scriptMode: 'latin',
    rtl: false,
    volumeLabel: 'TẬP II · ANH NGỮ',
    scriptBadge: 'Aa',
    nameVi: 'Tiếng Anh',
    bookNameVi: 'Anh Ngữ Gốc Từ & Giao Tiếp',
    shortSubtitleVi: '4.311 từ · CEFR A1–C1 · 1.165 từ ghép & Phrasal Verbs',
    subtitleVi: '4.311 mục CEFR A1–C1 · IPA tham khảo · 1.165 Ghép & Phrasal · 212 Cụm 3 · 59 Thành ngữ',
    editionTag: '4.311 từ',
    wordCountHint: 4311,
    lessonCountHint: 1448,
    status: 'live',
    coverImg: '/images/cover-en.jpg',
    spineColor: '#12233d',
    boardGradient: 'linear-gradient(180deg, #1b3459 0%, #0f1e36 100%)',
    foilColor: '#e5c88b',
    accentHex: '#1f3e6b',
    tiersVi: ['Từ gốc & IPA (2.875)', 'Ghép & Phrasal (1.165)', 'Collocation 3 từ (212)', 'Thành ngữ thực dụng (59)'],
    speechifyVoicePrimary: 'carly',
    speechifyVoiceSecondary: 'alfonso',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'CEFR / IELTS',
  },
  {
    id: 'en-AU',
    bcp47: 'en-AU',
    scriptMode: 'latin',
    rtl: false,
    volumeLabel: 'TẬP III · ANH ÚC',
    scriptBadge: 'AU',
    nameVi: 'Tiếng Anh Úc',
    bookNameVi: 'Anh Ngữ Úc & Đời Sống Bản Xứ',
    shortSubtitleVi: '1.569 mục chuẩn Úc · 383 cụm & Bẫy nghĩa US/UK',
    subtitleVi: '1.569 mục chuẩn Úc · 1.120 gốc · 383 Cụm & Bẫy nghĩa · 52 Cụm 3 · 14 Thành ngữ Úc',
    editionTag: '1.569 từ Úc',
    wordCountHint: 1569,
    lessonCountHint: 524,
    status: 'live',
    coverImg: '/images/cover-au.jpg',
    spineColor: '#5c2d17',
    boardGradient: 'linear-gradient(180deg, #743b20 0%, #431f10 100%)',
    foilColor: '#f3d499',
    accentHex: '#8d4827',
    tiersVi: ['Từ Úc & -ie/-o (1.120)', 'Cụm & Bẫy nghĩa (383)', 'Đời sống 3 từ (52)', 'Thành ngữ Úc (14)'],
    speechifyVoicePrimary: 'kim',
    speechifyVoiceSecondary: 'linda',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'PTE / Úc',
  },
  {
    id: 'ja',
    bcp47: 'ja-JP',
    scriptMode: 'ja',
    rtl: false,
    volumeLabel: 'TẬP IV · NHẬT NGỮ',
    scriptBadge: '和',
    nameVi: 'Tiếng Nhật',
    bookNameVi: 'Nhật Ngữ Từ Kana Đến Kanji',
    shortSubtitleVi: '2.563 từ · JLPT N5–N2 · 917 mục tầng 2 · Kana/Kanji theo ngữ cảnh',
    subtitleVi: '2.563 mục JLPT N5–N2 · 1.372 đơn vị Kana/Kanji · 917 mục tầng 2 · 198 Cụm 3 · 76 Tứ tự',
    editionTag: '2.563 từ',
    wordCountHint: 2563,
    lessonCountHint: 864,
    status: 'live',
    coverImg: '/images/cover-ja.jpg',
    spineColor: '#3f1524',
    boardGradient: 'linear-gradient(180deg, #521d31 0%, #2f0f1b 100%)',
    foilColor: '#efcda4',
    accentHex: '#7c2440',
    tiersVi: ['Kana & Kanji nền tảng (1.372)', 'Mục tầng 2 (917)', 'Cụm 3 thành phần (198)', 'Yojijukugo & Câu (76)'],
    speechifyVoicePrimary: 'akari',
    speechifyVoiceSecondary: 'daiki',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'JLPT N5–N2',
  },
  {
    id: 'ko',
    bcp47: 'ko-KR',
    scriptMode: 'ko',
    rtl: false,
    volumeLabel: 'TẬP V · HÀN NGỮ',
    scriptBadge: '한',
    nameVi: 'Tiếng Hàn',
    bookNameVi: 'Hàn Ngữ Từ Hangul Đến Hán-Hàn',
    shortSubtitleVi: '2.764 từ · TOPIK I–II · 768 từ ghép 2 âm & 240 cụm 3 âm',
    subtitleVi: '2.764 mục TOPIK I–II · 1.673 gốc Hangul · 768 Ghép 2 âm · 240 Cụm 3 · 83 Idiom',
    editionTag: '2.764 từ',
    wordCountHint: 2764,
    lessonCountHint: 922,
    status: 'live',
    coverImg: '/images/cover-ko.jpg',
    spineColor: '#564731',
    boardGradient: 'linear-gradient(180deg, #68563c 0%, #3d3121 100%)',
    foilColor: '#f0d6a0',
    accentHex: '#6e5838',
    tiersVi: ['Hangul & Gốc Hán-Hàn (1.673)', 'Từ ghép 2 âm (768)', 'Cụm 3 âm (240)', 'Kính ngữ & Tục ngữ (83)'],
    speechifyVoicePrimary: 'ah-reum',
    speechifyVoiceSecondary: 'dae-hyun',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'TOPIK I–II',
  },
  {
    id: 'th',
    bcp47: 'th-TH',
    scriptMode: 'th',
    rtl: false,
    volumeLabel: 'TẬP VI · THÁI NGỮ',
    scriptBadge: 'ไท',
    nameVi: 'Tiếng Thái',
    bookNameVi: 'Thái Ngữ Thanh Điệu & Giao Tiếp',
    shortSubtitleVi: '1.852 từ · 306 từ ghép Thái · Máy tính 5 thanh điệu',
    subtitleVi: '1.852 mục · 1.487 gốc Thái · 306 Từ ghép 2 · 47 Cụm 3 · 12 Giao tiếp & Tục ngữ',
    editionTag: '1.852 từ',
    wordCountHint: 1852,
    lessonCountHint: 618,
    status: 'live',
    coverImg: '/images/cover-th.jpg',
    spineColor: '#5b3a12',
    boardGradient: 'linear-gradient(180deg, #744c18 0%, #442b0c 100%)',
    foilColor: '#f2d38a',
    accentHex: '#8d5d1a',
    tiersVi: ['Phụ âm & Thanh điệu (1.487)', 'Từ ghép 2 thành phần (306)', 'Cụm 3 tiếng (47)', 'Giao tiếp & Tục ngữ (12)'],
    speechifyVoicePrimary: 'kanya',
    speechifyVoiceSecondary: 'kittisak',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'Thái Chuẩn',
  },
  {
    id: 'de',
    bcp47: 'de-DE',
    scriptMode: 'latin',
    rtl: false,
    volumeLabel: 'TẬP VII · ĐỨC NGỮ',
    scriptBadge: 'De',
    nameVi: 'Tiếng Đức',
    bookNameVi: 'Đức Ngữ Giống Từ & Komposita',
    shortSubtitleVi: '2.199 từ · Goethe A1–C1 · 632 Komposita & der/die/das',
    subtitleVi: '2.199 mục Goethe A1–C1 · 1.513 gốc · 632 Komposita · 42 Cụm 3 · 12 Thành ngữ Đức',
    editionTag: '2.199 từ',
    wordCountHint: 2199,
    lessonCountHint: 732,
    status: 'live',
    coverImg: '/images/cover-de.jpg',
    spineColor: '#1c2b3a',
    boardGradient: 'linear-gradient(180deg, #273c50 0%, #15212d 100%)',
    foilColor: '#e4c78a',
    accentHex: '#2c4257',
    tiersVi: ['Từ gốc & der/die/das (1.513)', 'Từ ghép Komposita (632)', 'Động từ tách & 3 gốc (42)', 'Giao tiếp & Tục ngữ (12)'],
    speechifyVoicePrimary: 'amalia',
    speechifyVoiceSecondary: 'anton',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'Goethe A1–B2',
  },
  {
    id: 'fr',
    bcp47: 'fr-FR',
    scriptMode: 'latin',
    rtl: false,
    volumeLabel: 'TẬP VIII · PHÁP NGỮ',
    scriptBadge: 'Fr',
    nameVi: 'Tiếng Pháp',
    bookNameVi: 'Pháp Ngữ Dấu Âm & Thanh Nhã',
    shortSubtitleVi: '1.847 từ · DELF A1–C1 · 113 từ ghép · le/la & Liaison',
    subtitleVi: '1.847 mục DELF A1–C1 · 1.698 gốc le/la · 113 Từ ghép · 24 Cụm 3 · 12 Thành ngữ Pháp',
    editionTag: '1.847 từ',
    wordCountHint: 1847,
    lessonCountHint: 615,
    status: 'live',
    coverImg: '/images/cover-fr.jpg',
    spineColor: '#361a44',
    boardGradient: 'linear-gradient(180deg, #4b255d 0%, #271232 100%)',
    foilColor: '#edd099',
    accentHex: '#4b285c',
    tiersVi: ['Gốc & Mạo từ le/la (1.698)', 'Từ ghép & Họ từ (113)', 'Liaison & Cụm 3 từ (24)', 'Giao tiếp & Tục ngữ (12)'],
    speechifyVoicePrimary: 'adeline',
    speechifyVoiceSecondary: 'alexandre',
    speechifyModel: 'simba-3.5',
    examSystemLabel: 'DELF A1–B2',
  },
];

export function getLanguageBook(id: LangId): LanguageBookDescriptor {
  return LANGUAGE_REGISTRY.find((l) => l.id === id) ?? LANGUAGE_REGISTRY[0];
}

export function getTotalLibraryAtoms(): number {
  return LANGUAGE_REGISTRY.reduce((sum, l) => sum + l.wordCountHint, 0);
}

export function getTotalLibraryLessons(): number {
  return LANGUAGE_REGISTRY.reduce((sum, l) => sum + l.lessonCountHint, 0);
}
