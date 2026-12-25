import type { LangId } from '../core/types';

export interface RealmVisualSpec {
  realmNameVi: string;
  realmTagVi: string;
  poeticDescVi: string;
  primaryHex: string;
  secondaryHex: string;
  ringHex: string;
  glyphs: string[];
}

export const LANGUAGE_REALMS: Record<LangId, RealmVisualSpec> = {
  zh: {
    realmNameVi: 'Cõi Hán Tự Cửu Châu',
    realmTagVi: 'Ngọc Bích · Kim Sa',
    poeticDescVi: 'Đi từ nét gốc 1 chữ đến giao tiếp tinh thông — 13.345 mục từ có âm đọc, Hán-Việt rõ ràng và 16 chủ đề đời sống.',
    primaryHex: '#2f8f6f',
    secondaryHex: '#e6c57a',
    ringHex: '#d4b064',
    glyphs: ['書', '道', '光', '月', '山', '水', '心', '龍'],
  },
  en: {
    realmNameVi: 'Cõi Tinh Hải Anh Ngữ',
    realmTagVi: 'Lam Tinh Tú · La Bàn Cổ',
    poeticDescVi: 'Xây nền từ vựng cốt lõi đến cụm động từ thực dụng — 4.312 mục từ kèm phiên âm IPA và âm đọc chuẩn tốc độ học.',
    primaryHex: '#3b6ea8',
    secondaryHex: '#e8c780',
    ringHex: '#cfb06b',
    glyphs: ['A', 'W', 'S', 'E', 'Q', 'Ω', 'R', 'M'],
  },
  'en-AU': {
    realmNameVi: 'Cõi Nam Cực Quang Úc',
    realmTagVi: 'Hổ Phách · Nam Thập Tự',
    poeticDescVi: 'Làm chủ tiếng Anh Úc thực chiến cho du học, định cư và công việc — 1.572 từ, khẩu ngữ và văn hóa bản địa.',
    primaryHex: '#b86835',
    secondaryHex: '#ecd08d',
    ringHex: '#d9ae62',
    glyphs: ['S', 'U', 'N', 'A', 'O', 'E', 'C', 'W'],
  },
  ja: {
    realmNameVi: 'Cõi Nguyệt Hoa Nhật Ngữ',
    realmTagVi: 'Tử Đằng · Nguyệt Quang',
    poeticDescVi: 'Từ bảng Hiragana, Katakana đến Kanji theo ngữ cảnh — 2.563 từ trọn bộ JLPT N5 đến N2 theo lộ trình có kiểm định.',
    primaryHex: '#8458a8',
    secondaryHex: '#edd0b8',
    ringHex: '#d8b77e',
    glyphs: ['あ', '花', '月', '風', '夢', 'の', '光', '星'],
  },
  ko: {
    realmNameVi: 'Cõi Thanh Vân Hàn Ngữ',
    realmTagVi: 'Thanh Ngọc · Ngũ Hành',
    poeticDescVi: 'Ghép khối Hangul khoa học từ nguyên âm, phụ âm đến hội thoại — 2.764 từ trọn lộ trình TOPIK I & II.',
    primaryHex: '#3a8c84',
    secondaryHex: '#e9cf8a',
    ringHex: '#cfb774',
    glyphs: ['한', '글', '별', '빛', '꿈', '마', '음', '하'],
  },
  th: {
    realmNameVi: 'Cõi Kim Quang Thái Ngữ',
    realmTagVi: 'Hoàng Kim · Chùa Vàng',
    poeticDescVi: 'Nắm vững 3 nhóm phụ âm, 5 thanh điệu và giao tiếp hằng ngày — 1.853 từ kèm phiên âm rõ từng âm tiết.',
    primaryHex: '#b88628',
    secondaryHex: '#f0d896',
    ringHex: '#dfb75e',
    glyphs: ['ก', 'ข', 'ค', 'ง', 'จ', 'ด', 'ท', 'ส'],
  },
  de: {
    realmNameVi: 'Cõi Thiên Văn Đức Ngữ',
    realmTagVi: 'Lam Phổ · Đồng Hồ Cổ',
    poeticDescVi: 'Chinh phục giống danh từ der/die/das và cấu trúc câu chuẩn Goethe A1–B2 — 2.200 từ thực dụng.',
    primaryHex: '#3f689c',
    secondaryHex: '#e4c47d',
    ringHex: '#cba964',
    glyphs: ['Ä', 'Ö', 'Ü', 'ß', 'D', 'W', 'S', 'G'],
  },
  fr: {
    realmNameVi: 'Cõi Tinh Tú Pháp Ngữ',
    realmTagVi: 'Tím Oải Hương · Paris',
    poeticDescVi: 'Làm quen âm mũi, nối âm và ngữ điệu thanh lịch theo chuẩn DELF A1–B2 — 1.848 từ kèm ví dụ tự nhiên.',
    primaryHex: '#7d569e',
    secondaryHex: '#ebd08f',
    ringHex: '#d6b472',
    glyphs: ['É', 'È', 'Ê', 'Ç', 'Œ', 'L', 'A', 'R'],
  },
};
