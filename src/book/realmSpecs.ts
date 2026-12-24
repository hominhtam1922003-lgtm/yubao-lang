import type { LangId } from '../core/types';

export interface RealmVisualSpec {
  realmNameVi: string;
  realmTagVi: string;
  primaryHex: string;
  secondaryHex: string;
  ringHex: string;
  glyphs: string[];
}

export const LANGUAGE_REALMS: Record<LangId, RealmVisualSpec> = {
  zh: {
    realmNameVi: 'Cõi Hán Tự Cửu Châu',
    realmTagVi: 'Ngọc Bích · Kim Sa',
    primaryHex: '#2dd4a0',
    secondaryHex: '#f5cf7a',
    ringHex: '#e6be6c',
    glyphs: ['書', '道', '光', '月', '山', '水', '心', '龍'],
  },
  en: {
    realmNameVi: 'Cõi Tinh Hải Anh Ngữ',
    realmTagVi: 'Lam Tinh Tú · La Bàn Cổ',
    primaryHex: '#4da8ff',
    secondaryHex: '#ffd27a',
    ringHex: '#d9b974',
    glyphs: ['A', 'W', 'S', '★', 'E', 'Q', 'Ω', '✦'],
  },
  'en-AU': {
    realmNameVi: 'Cõi Nam Cực Quang Úc',
    realmTagVi: 'Hổ Phách · Nam Thập Tự',
    primaryHex: '#f2934b',
    secondaryHex: '#ffe099',
    ringHex: '#e6b868',
    glyphs: ['✦', 'S', 'U', 'N', '★', 'A', 'O', '✧'],
  },
  ja: {
    realmNameVi: 'Cõi Nguyệt Hoa Nhật Ngữ',
    realmTagVi: 'Tử Đằng · Nguyệt Quang',
    primaryHex: '#b983ff',
    secondaryHex: '#ffccd8',
    ringHex: '#e8c488',
    glyphs: ['あ', '花', '月', '風', '夢', 'の', '光', '星'],
  },
  ko: {
    realmNameVi: 'Cõi Thanh Vân Hàn Ngữ',
    realmTagVi: 'Thanh Ngọc · Ngũ Hành',
    primaryHex: '#4cdbc4',
    secondaryHex: '#f3d991',
    ringHex: '#d9c27e',
    glyphs: ['한', '글', '별', '빛', '꿈', '마', '음', '하'],
  },
  th: {
    realmNameVi: 'Cõi Kim Quang Thái Ngữ',
    realmTagVi: 'Hoàng Kim · Chùa Vàng',
    primaryHex: '#f7b731',
    secondaryHex: '#ffe8a8',
    ringHex: '#f0c563',
    glyphs: ['ก', 'ข', 'ค', 'ง', 'จ', 'ด', 'ท', 'ส'],
  },
  de: {
    realmNameVi: 'Cõi Thiên Văn Đức Ngữ',
    realmTagVi: 'Lam Phổ · Đồng Hồ Cổ',
    primaryHex: '#63a4ff',
    secondaryHex: '#e8c578',
    ringHex: '#d4b46c',
    glyphs: ['Ä', 'Ö', 'Ü', 'ß', 'D', 'W', '✦', '★'],
  },
  fr: {
    realmNameVi: 'Cõi Tinh Tú Pháp Ngữ',
    realmTagVi: 'Tím Oải Hương · Paris',
    primaryHex: '#c68cff',
    secondaryHex: '#fae09e',
    ringHex: '#e3c07c',
    glyphs: ['É', 'È', 'Ê', 'Ç', 'Œ', 'L', '✦', '★'],
  },
};
