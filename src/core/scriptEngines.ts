/**
 * Algorithmic Script Calculators & 8-Language Interactive Script Atlas (`src/core/scriptEngines.ts`)
 * Zero external bloat — 100% mathematically exact engines:
 *   1. Thai Tone Rule Calculator (Kra-Dai 3 Consonant Classes × Live/Dead × Vowel Length × 4 Tone Marks)
 *   2. Korean Hangul Syllable Block Assembler (Unicode 0xAC00 + (L*21 + V)*28 + T + Batchim Neutralization)
 *   3. German Gender Suffix Predictor (der/die/das + Right-to-Left Komposita rule)
 *   4. Complete 8-Language Interactive Script & Phonology Atlas data
 */
import type { LangId } from './types';

// =========================================================================
// 1. ALGORITHMIC THAI TONE CALCULATOR (18-Case Official Matrix)
// =========================================================================
export type ThaiConsonantClass = 'mid' | 'high' | 'low';
export type ThaiSyllableType = 'live' | 'dead-short' | 'dead-long';
export type ThaiToneMark = 'none' | 'ek' | 'tho' | 'tri' | 'jattawa';
export type ThaiToneResultId = 'mid' | 'low' | 'falling' | 'high' | 'rising';

export interface ThaiToneOutput {
  tone: ThaiToneResultId;
  labelVi: string;
  thaiName: string;
  pitchPath: string;
  ruleVi: string;
  example: string;
}

const THAI_TONE_META: Record<ThaiToneResultId, { labelVi: string; thaiName: string; pitchPath: string }> = {
  mid: { labelVi: 'Thanh ngang (Mid 33)', thaiName: 'สามัญ', pitchPath: 'M 2 9 L 22 9' },
  low: { labelVi: 'Thanh huyền (Low 21)', thaiName: 'เอก', pitchPath: 'M 2 11 L 22 15' },
  falling: { labelVi: 'Thanh rơi (Falling 41)', thaiName: 'โท', pitchPath: 'M 2 4 Q 11 2 22 15' },
  high: { labelVi: 'Thanh cao (High 45)', thaiName: 'ตรี', pitchPath: 'M 2 7 Q 13 5 22 2' },
  rising: { labelVi: 'Thanh hỏi (Rising 214)', thaiName: 'จัตวา', pitchPath: 'M 2 10 Q 10 16 22 4' },
};

export function calculateThaiTone(params: {
  consonantClass: ThaiConsonantClass;
  syllableType: ThaiSyllableType;
  toneMark: ThaiToneMark;
}): ThaiToneOutput {
  const { consonantClass: cls, syllableType: syl, toneMark: mark } = params;
  let tone: ThaiToneResultId = 'mid';
  let ruleVi = '';
  let example = '';

  if (mark !== 'none') {
    if (cls === 'mid') {
      const map: Record<Exclude<ThaiToneMark, 'none'>, [ThaiToneResultId, string]> = {
        ek: ['low', 'ก่า (gàa)'],
        tho: ['falling', 'ก้า (gâa)'],
        tri: ['high', 'ก๊า (gáa)'],
        jattawa: ['rising', 'ก๋า (gǎa)'],
      };
      [tone, example] = map[mark];
      ruleVi = 'Lớp Trung (ก จ ด ต บ ป อ) đi với 4 dấu thanh cho ra đúng tên thanh tương ứng.';
    } else if (cls === 'high') {
      if (mark === 'ek') {
        tone = 'low';
        example = 'ข่า (khàa · củ riềng)';
        ruleVi = 'Lớp Cao + dấu ่ (Mai Ek) → Thanh huyền.';
      } else {
        tone = 'falling';
        example = 'ข้าว (khâao · cơm)';
        ruleVi = 'Lớp Cao + dấu ้ (Mai Tho) → Thanh rơi (dấu ๊/๋ không dùng cho Lớp Cao).';
      }
    } else {
      // Low class: tone marks shift ONE step higher! (Mai Tri / Jattawa are Mid-Class only)
      if (mark === 'ek') {
        tone = 'falling';
        example = 'ไม่ (mâi · không) / ค่า (khâa · giá trị)';
        ruleVi = 'Quy tắc vàng Lớp Thấp: dấu ่ (Mai Ek) dịch lên 1 bậc thành THANH RƠI!';
      } else if (mark === 'tho') {
        tone = 'high';
        example = 'น้ำ (náam · nước) / ม้า (máa · ngựa)';
        ruleVi = 'Quy tắc vàng Lớp Thấp: dấu ้ (Mai Tho) dịch lên 1 bậc thành THANH CAO!';
      } else {
        tone = 'high';
        example = 'น้ำ (náam · nước) / ม้า (máa · ngựa)';
        ruleVi = 'Lưu ý: dấu ๊ (Mai Tri) và ๋ (Jattawa) chỉ dùng cho Lớp Trung — với Lớp Thấp hãy dùng dấu ้ (Mai Tho) để tạo Thanh cao.';
      }
    }
  } else {
    // Unmarked syllable matrix
    if (cls === 'mid') {
      if (syl === 'live') {
        tone = 'mid';
        example = 'กา (gaa · ấm trà) / ดี (dii · tốt)';
        ruleVi = 'Lớp Trung + Âm sống (nguyên âm dài / đuôi ม น ง ย ว) → Thanh ngang.';
      } else {
        tone = 'low';
        example = 'บาท (bàat · Baht) / ตก (tòk · rơi)';
        ruleVi = 'Lớp Trung + Âm chết (nguyên âm ngắn / đuôi ก บ ด) → Thanh huyền.';
      }
    } else if (cls === 'high') {
      if (syl === 'live') {
        tone = 'rising';
        example = 'ขา (khǎa · chân) / หวาน (wǎan · ngọt)';
        ruleVi = 'Lớp Cao + Âm sống không dấu → luôn đọc THANH HỎI!';
      } else {
        tone = 'low';
        example = 'ผัด (phàt · xào) / ถูก (thùuk · rẻ)';
        ruleVi = 'Lớp Cao + Âm chết không dấu → luôn đọc THANH HUYỀN!';
      }
    } else {
      if (syl === 'live') {
        tone = 'mid';
        example = 'มา (maa · đến) / คน (khon · người)';
        ruleVi = 'Lớp Thấp + Âm sống không dấu → Thanh ngang.';
      } else if (syl === 'dead-short') {
        tone = 'high';
        example = 'รถ (rót · xe) / รัก (rák · yêu)';
        ruleVi = 'Lớp Thấp + Âm chết nguyên âm NGẮN → không kịp hạ giọng nên thành THANH CAO!';
      } else {
        tone = 'falling';
        example = 'มาก (mâak · rất) / พูด (phûut · nói)';
        ruleVi = 'Lớp Thấp + Âm chết nguyên âm DÀI → đủ độ dài để hạ giọng thành THANH RƠI!';
      }
    }
  }

  return {
    tone,
    ...THAI_TONE_META[tone],
    ruleVi,
    example,
  };
}

// =========================================================================
// 2. ALGORITHMIC KOREAN HANGUL UNICODE BLOCK ASSEMBLER (0xAC00)
// =========================================================================
export const HANGUL_INITIALS = [
  { ch: 'ㄱ', rom: 'g', idx: 0, note: 'g/k nhẹ' },
  { ch: 'ㄴ', rom: 'n', idx: 2, note: 'n' },
  { ch: 'ㄷ', rom: 'd', idx: 3, note: 'd/t nhẹ' },
  { ch: 'ㄹ', rom: 'r', idx: 5, note: 'r/l' },
  { ch: 'ㅁ', rom: 'm', idx: 6, note: 'm' },
  { ch: 'ㅂ', rom: 'b', idx: 7, note: 'b/p nhẹ' },
  { ch: 'ㅅ', rom: 's', idx: 9, note: 's/sh' },
  { ch: 'ㅇ', rom: '', idx: 11, note: 'âm câm đầu' },
  { ch: 'ㅈ', rom: 'j', idx: 12, note: 'j/ch' },
  { ch: 'ㅊ', rom: 'ch', idx: 14, note: 'ch bật hơi' },
  { ch: 'ㅋ', rom: 'k', idx: 15, note: 'k bật hơi' },
  { ch: 'ㅌ', rom: 't', idx: 16, note: 't bật hơi' },
  { ch: 'ㅍ', rom: 'p', idx: 17, note: 'p bật hơi' },
  { ch: 'ㅎ', rom: 'h', idx: 18, note: 'h' },
] as const;

export const HANGUL_VOWELS = [
  { ch: 'ㅏ', rom: 'a', idx: 0, dir: 'dọc (phải)' },
  { ch: 'ㅓ', rom: 'eo', idx: 4, dir: 'dọc (phải)' },
  { ch: 'ㅗ', rom: 'o', idx: 8, dir: 'ngang (dưới)' },
  { ch: 'ㅜ', rom: 'u', idx: 13, dir: 'ngang (dưới)' },
  { ch: 'ㅡ', rom: 'eu', idx: 18, dir: 'ngang (dưới)' },
  { ch: 'ㅣ', rom: 'i', idx: 20, dir: 'dọc (phải)' },
  { ch: 'ㅐ', rom: 'ae', idx: 1, dir: 'dọc (phải)' },
  { ch: 'ㅔ', rom: 'e', idx: 5, dir: 'dọc (phải)' },
  { ch: 'ㅛ', rom: 'yo', idx: 12, dir: 'ngang (dưới)' },
  { ch: 'ㅕ', rom: 'yeo', idx: 6, dir: 'dọc (phải)' },
] as const;

export const HANGUL_FINALS = [
  { ch: '—', rom: '', idx: 0, sound: 'Không đáy (âm mở)' },
  { ch: 'ㄱ', rom: 'k', idx: 1, sound: 'Đáy tắc [k̚]' },
  { ch: 'ㄴ', rom: 'n', idx: 4, sound: 'Đáy mũi [n]' },
  { ch: 'ㄷ', rom: 't', idx: 7, sound: 'Đáy tắc [t̚]' },
  { ch: 'ㄹ', rom: 'l', idx: 8, sound: 'Đáy uốn lưỡi [l]' },
  { ch: 'ㅁ', rom: 'm', idx: 16, sound: 'Đáy môi [m]' },
  { ch: 'ㅂ', rom: 'p', idx: 17, sound: 'Đáy môi tắc [p̚]' },
  { ch: 'ㅇ', rom: 'ng', idx: 21, sound: 'Đáy mũi [ŋ]' },
] as const;

export function assembleHangulSyllable(lIdx: number, vIdx: number, tIdx: number): {
  syllable: string;
  romanization: string;
  formula: string;
} {
  const init = HANGUL_INITIALS.find((x) => x.idx === lIdx) ?? HANGUL_INITIALS[0];
  const vow = HANGUL_VOWELS.find((x) => x.idx === vIdx) ?? HANGUL_VOWELS[0];
  const fin = HANGUL_FINALS.find((x) => x.idx === tIdx) ?? HANGUL_FINALS[0];
  const code = 0xac00 + (init.idx * 21 + vow.idx) * 28 + fin.idx;
  const syllable = String.fromCharCode(code);
  const romanization = `${init.rom}${vow.rom}${fin.rom}`;
  const formula = fin.idx > 0 ? `${init.ch} + ${vow.ch} + ${fin.ch}` : `${init.ch} + ${vow.ch}`;
  return { syllable, romanization, formula };
}

// =========================================================================
// 3. GERMAN GENDER SUFFIX PREDICTOR
// =========================================================================
export function predictGermanGenderBySuffix(nounRaw: string): {
  article: 'der' | 'die' | 'das' | 'unknown';
  confidence: string;
  ruleVi: string;
} {
  const clean = nounRaw.replace(/^(der|die|das)\s+/i, '').trim().toLowerCase();
  if (/(ung|heit|keit|schaft|tät|ion|ik|ei|anz|enz)$/.test(clean)) {
    return {
      article: 'die',
      confidence: '100% quy tắc hậu tố',
      ruleVi: 'Danh từ kết thúc bằng -ung, -heit, -keit, -schaft, -tät, -ion, -ei luôn mang giống CÁI (die).',
    };
  }
  if (/(chen|lein|ment|um|tum)$/.test(clean)) {
    return {
      article: 'das',
      confidence: '99% quy tắc hậu tố',
      ruleVi: 'Danh từ kết thúc bằng -chen, -lein, -ment, -um mang giống TRUNG (das).',
    };
  }
  if (/(ismus|ling|rer|ler|ner|iker|ist|ig|ich|or)$/.test(clean)) {
    return {
      article: 'der',
      confidence: '95% quy tắc hậu tố',
      ruleVi: 'Danh từ kết thúc bằng -ismus, -ling, -rer, -ler, -ner, -or, -ig thường mang giống ĐỰC (der).',
    };
  }
  return {
    article: 'unknown',
    confidence: 'Học kèm mạo từ gốc',
    ruleVi: 'Từ gốc ngắn không theo hậu tố cố định — luôn học liền cả cụm mạo từ (der/die/das + danh từ).',
  };
}

// =========================================================================
// 4. COMPLETE 8-LANGUAGE INTERACTIVE SCRIPT & RULES ATLAS DATA
// =========================================================================
export interface AtlasCell {
  glyph: string;
  speakText?: string;
  sub: string;
  tag?: string;
  tone?: 'jade' | 'blue' | 'red' | 'amber';
}

export interface AtlasSection {
  titleVi: string;
  descVi: string;
  cells: AtlasCell[];
}

export interface LanguageAtlasData {
  headlineVi: string;
  leadVi: string;
  interactiveWidget?: 'thai-tone' | 'hangul-builder' | 'german-gender';
  sections: AtlasSection[];
}

const JA_HIRAGANA: AtlasCell[] = [
  ['あ','a'],['い','i'],['う','u'],['え','e'],['お','o'],
  ['か','ka'],['き','ki'],['く','ku'],['け','ke'],['こ','ko'],
  ['さ','sa'],['し','shi'],['す','su'],['せ','se'],['そ','so'],
  ['た','ta'],['ち','chi'],['つ','tsu'],['て','te'],['と','to'],
  ['な','na'],['に','ni'],['ぬ','nu'],['ね','ne'],['の','no'],
  ['は','ha'],['ひ','hi'],['ふ','fu'],['へ','he'],['ほ','ho'],
  ['ま','ma'],['み','mi'],['む','mu'],['め','me'],['も','mo'],
  ['や','ya'],['ゆ','yu'],['よ','yo'],
  ['ら','ra'],['り','ri'],['る','ru'],['れ','re'],['ろ','ro'],
  ['わ','wa'],['を','wo'],['ん','n'],
].map(([glyph, sub]) => ({ glyph, sub, tone: 'jade' }));

const JA_KATAKANA: AtlasCell[] = [
  ['ア','a'],['イ','i'],['ウ','u'],['エ','e'],['オ','o'],
  ['カ','ka'],['キ','ki'],['ク','ku'],['ケ','ke'],['コ','ko'],
  ['サ','sa'],['シ','shi'],['ス','su'],['セ','se'],['ソ','so'],
  ['タ','ta'],['チ','chi'],['ツ','tsu'],['テ','te'],['ト','to'],
  ['ナ','na'],['ニ','ni'],['ヌ','nu'],['ネ','ne'],['ノ','no'],
  ['ハ','ha'],['ヒ','hi'],['フ','fu'],['ヘ','he'],['ホ','ho'],
  ['マ','ma'],['ミ','mi'],['ム','mu'],['メ','me'],['モ','mo'],
  ['ヤ','ya'],['ユ','yu'],['ヨ','yo'],
  ['ラ','ra'],['リ','ri'],['ル','ru'],['レ','re'],['ロ','ro'],
  ['ワ','wa'],['ヲ','wo'],['ン','n'],
].map(([glyph, sub]) => ({ glyph, sub, tone: 'amber' }));

export function getScriptAtlasForLang(lang: LangId): LanguageAtlasData {
  switch (lang) {
    case 'zh':
      return {
        headlineVi: 'Hệ thống 4 Thanh điệu, Biến điệu & Bộ thủ cốt lõi',
        leadVi: 'Bấm vào các ô có âm mẫu để nghe tham khảo cách đọc tiếng Trung (zh-CN). Âm mẫu chưa được chứng nhận giọng bản ngữ; ô đang chờ xác minh không phát âm.',
        sections: [
          {
            titleVi: '4 Thanh điệu + Thanh nhẹ',
            descVi: 'Cao độ chuẩn (55 · 35 · 214 · 51) — nền tảng phân biệt nghĩa của toàn bộ Hán ngữ.',
            cells: [
              { glyph: 'mā · 妈', speakText: '妈', sub: 'Thanh 1 · Ngang 55 (mẹ)', tone: 'jade' },
              { glyph: 'má · 麻', speakText: '麻', sub: 'Thanh 2 · Lên 35 (gai/tê)', tone: 'blue' },
              { glyph: 'mǎ · 马', speakText: '马', sub: 'Thanh 3 · Vòng 214 (ngựa)', tone: 'amber' },
              { glyph: 'mà · 骂', speakText: '骂', sub: 'Thanh 4 · Xuống 51 (mắng)', tone: 'red' },
              { glyph: 'ma · 吗', speakText: '吗', sub: 'Thanh nhẹ · ngắn gọn', tone: 'jade' },
            ],
          },
          {
            titleVi: '10 Bộ thủ siêu năng suất (Mở khóa hàng nghìn chữ)',
            descVi: 'Nhớ 10 bộ thủ gốc này giúp đoán ngay nhóm nghĩa của hơn 35% kho 3.047 chữ đơn.',
            cells: [
              { glyph: '亻', speakText: '人', sub: 'Nhân (người): 你 他 们', tone: 'jade' },
              { glyph: '氵', speakText: '水', sub: 'Thủy (nước): 河 海 汽', tone: 'blue' },
              { glyph: '口', speakText: '口', sub: 'Khẩu (miệng): 吃 喝 问', tone: 'amber' },
              { glyph: '木', speakText: '木', sub: 'Mộc (cây gỗ): 林 森 桌', tone: 'jade' },
              { glyph: '讠', speakText: '言', sub: 'Ngôn (lời nói): 说 语 谢', tone: 'blue' },
              { glyph: '心 / 忄', speakText: '心', sub: 'Tâm (cảm xúc): 想 忙 快', tone: 'red' },
              { glyph: '扌', speakText: '手', sub: 'Thủ (bàn tay): 打 找 拿', tone: 'amber' },
              { glyph: '女', speakText: '女', sub: 'Nữ (phụ nữ): 好 妈 姐', tone: 'red' },
              { glyph: '日', speakText: '日', sub: 'Nhật (mặt trời): 明 时 早', tone: 'amber' },
              { glyph: '钅', speakText: '金', sub: 'Kim (kim loại): 钱 银 铁', tone: 'jade' },
            ],
          },
        ],
      };

    case 'ja':
      return {
        headlineVi: 'Bảng đầy đủ 46 Hiragana & 46 Katakana (Bấm để nghe)',
        leadVi: 'Nắm trọn 92 ký tự Kana làm bàn đạp trước khi chinh phục 924 Kanji đóng kín 100% của cuốn sách.',
        sections: [
          {
            titleVi: '46 Chữ Mềm Hiragana (ひらがな — Ngữ pháp & Từ thuần Nhật)',
            descVi: 'Bấm vào bất kỳ ký tự nào để nghe phát âm tiếng Nhật (ja-JP).',
            cells: JA_HIRAGANA,
          },
          {
            titleVi: '46 Chữ Cứng Katakana (カタカナ — Từ ngoại lai & Tên riêng)',
            descVi: 'Lưu ý các cặp hay nhầm: シ(shi)/ツ(tsu) và ソ(so)/ン(n)!',
            cells: JA_KATAKANA,
          },
        ],
      };

    case 'ko':
      return {
        headlineVi: 'Xưởng Ghép Khối Hangul & Quy Tắc Batchim',
        leadVi: 'Hangul là bảng chữ cái khoa học nhất thế giới: ghép 1 Phụ âm đầu + 1 Nguyên âm (+ 1 Phụ âm đáy) tạo ngay âm tiết vuông!',
        interactiveWidget: 'hangul-builder',
        sections: [
          {
            titleVi: '7 Âm đáy Batchim chuẩn (Quy tắc trung hòa cuối âm tiết)',
            descVi: 'Mọi phụ âm khi nằm ở đáy khối vuông (받침) chỉ phát ra đúng 7 âm tắc/mũi duy nhất:',
            cells: [
              { glyph: 'ㄱ ㅋ ㄲ', speakText: '악', sub: 'Đọc thành [k̚] · ví dụ 책', tone: 'blue' },
              { glyph: 'ㄴ', speakText: '안', sub: 'Đọc thành [n] · ví dụ 산', tone: 'jade' },
              { glyph: 'ㄷ ㅅ ㅈ ㅊ ㅌ', speakText: '옷', sub: 'Đều thành [t̚] · ví dụ 옷, 꽃', tone: 'red' },
              { glyph: 'ㄹ', speakText: '물', sub: 'Đọc thành [l] · ví dụ 물, 말', tone: 'amber' },
              { glyph: 'ㅁ', speakText: '감', sub: 'Đọc thành [m] · ví dụ 감, 심', tone: 'jade' },
              { glyph: 'ㅂ ㅍ', speakText: '밥', sub: 'Đọc thành [p̚] · ví dụ 밥, 집', tone: 'blue' },
              { glyph: 'ㅇ', speakText: '강', sub: 'Đọc thành [ŋ] · ví dụ 강, 방', tone: 'amber' },
            ],
          },
        ],
      };

    case 'th':
      return {
        headlineVi: 'Máy Tính Thanh Điệu Thái & 3 Lớp Phụ Âm (ไตรยางศ์)',
        leadVi: 'Không cần học vẹt thanh điệu từng từ: nắm 3 lớp phụ âm + âm sống/chết là tự giải mã được thanh điệu của mọi từ tiếng Thái!',
        interactiveWidget: 'thai-tone',
        sections: [
          {
            titleVi: 'Lớp Trung (9 chữ — Câu nhớ: ไก่จิกเด็กตายบนปากโอ่ง)',
            descVi: 'Linh hoạt nhất: phát được cả 5 thanh điệu với 4 dấu thanh.',
            cells: ['ก','จ','ฎ','ฏ','ด','ต','บ','ป','อ'].map((g) => ({ glyph: g, sub: 'Lớp Trung', tone: 'jade' })),
          },
          {
            titleVi: 'Lớp Cao (11 chữ — Câu nhớ: ผีฝากถุงข้าวสารให้ฉัน)',
            descVi: 'Âm sống không dấu mặc định đọc THANH HỎI! Chữ ห dùng làm ห นำ.',
            cells: ['ข','ฃ','ฉ','ฐ','ถ','ผ','ฝ','ศ','ษ','ส','ห'].map((g) => ({ glyph: g, sub: 'Lớp Cao', tone: 'amber' })),
          },
          {
            titleVi: 'Lớp Thấp (14 chữ thông dụng nhất — Dấu thanh dịch lên 1 bậc!)',
            descVi: 'Chú ý: dấu ่ thành Thanh rơi, dấu ้ thành Thanh cao!',
            cells: ['ค','ง','ช','ซ','ท','น','พ','ฟ','ม','ย','ร','ล','ว','ฮ'].map((g) => ({ glyph: g, sub: 'Lớp Thấp', tone: 'blue' })),
          },
        ],
      };

    case 'de':
      return {
        headlineVi: 'Hệ Thống Giống Từ der / die / das & Luật Komposita',
        leadVi: 'Trong tiếng Đức, danh từ đứng CUỐI quyết định giống của cả từ ghép dài (ví dụ: krank + das Haus → das Krankenhaus).',
        interactiveWidget: 'german-gender',
        sections: [
          {
            titleVi: 'Quy tắc màu giống từ theo hậu tố (Goethe A1–B2)',
            descVi: 'Nhận diện nhanh giống từ bằng màu chuẩn quốc tế: Xanh dương (der) · Đỏ gạch (die) · Xanh ngọc (das).',
            cells: [
              { glyph: 'der · -er / -ismus / -or', speakText: 'der Lehrer', sub: 'Giống đực · ngày, tháng, đồ uống nóng', tone: 'blue' },
              { glyph: 'die · -ung / -heit / -keit', speakText: 'die Prüfung', sub: 'Giống cái · 100% chắc chắn!', tone: 'red' },
              { glyph: 'die · -schaft / -tät / -ion', speakText: 'die Freundschaft', sub: 'Giống cái · 100% chắc chắn!', tone: 'red' },
              { glyph: 'das · -chen / -lein / -ment', speakText: 'das Zimmer', sub: 'Giống trung · động từ viết hoa (das Essen)', tone: 'jade' },
            ],
          },
          {
            titleVi: '6 Tiền tố Động từ tách (Trennbare Verben)',
            descVi: 'Khi chia câu hiện tại, tiền tố bay ra CUỐI CÂU (Ich stehe um 7 Uhr auf).',
            cells: [
              { glyph: 'auf-', speakText: 'aufstehen', sub: 'mở / dậy: aufstehen, aufmachen', tone: 'jade' },
              { glyph: 'zu-', speakText: 'zumachen', sub: 'đóng lại: zumachen, zuhören', tone: 'amber' },
              { glyph: 'ein-', speakText: 'einkaufen', sub: 'vào trong: einkaufen, einsteigen', tone: 'blue' },
              { glyph: 'aus-', speakText: 'aussteigen', sub: 'ra ngoài: aussteigen, ausgehen', tone: 'red' },
              { glyph: 'an-', speakText: 'ankommen', sub: 'tới / gọi: ankommen, anrufen', tone: 'jade' },
              { glyph: 'ab-', speakText: 'abfahren', sub: 'rời bến: abfahren, abfliegen', tone: 'amber' },
            ],
          },
        ],
      };

    case 'fr':
      return {
        headlineVi: '5 Dấu Tiếng Pháp, Giống le/la & Luật Nối Âm Liaison',
        leadVi: 'Tiếng Pháp đọc rất đều quy tắc khi bạn nắm 5 dấu âm, phụ âm cuối câm và các cầu nối Liaison.',
        sections: [
          {
            titleVi: '5 Dấu Diacritics thay đổi hoàn toàn cách đọc',
            descVi: 'Bấm từng mẫu để nghe âm chuẩn Pháp (fr-FR).',
            cells: [
              { glyph: 'é · accent aigu', speakText: 'le café', sub: 'Đọc khép /e/ rõ: café, école', tone: 'jade' },
              { glyph: 'è · accent grave', speakText: 'la mère', sub: 'Đọc mở /ɛ/: mère, père, où', tone: 'blue' },
              { glyph: 'ê ô â · circonflexe', speakText: 'l’hôtel', sub: 'Thay chữ s cổ: hôtel, hôpital, rêve', tone: 'amber' },
              { glyph: 'ç · cédille', speakText: 'le français', sub: 'Làm mềm c → /s/: français, garçon', tone: 'red' },
              { glyph: 'œ · chữ ghép', speakText: 'le cœur', sub: 'Đọc tròn môi /œ/: cœur, sœur', tone: 'jade' },
            ],
          },
          {
            titleVi: 'Nối âm bắt buộc (Liaison) & Bẫy nghĩa (Faux amis)',
            descVi: 'Phụ âm cuối câm sống dậy khi từ kế tiếp mở đầu bằng nguyên âm hoặc h câm.',
            cells: [
              { glyph: 'les‿amis', speakText: 'les amis', sub: 's → /z/: /lez‿ami/', tone: 'jade' },
              { glyph: 'vous‿avez', speakText: 'vous avez', sub: 's → /z/: /vuz‿ave/', tone: 'jade' },
              { glyph: 'petit‿ami', speakText: 'petit ami', sub: 't → /t/: /pətit‿ami/', tone: 'blue' },
              { glyph: 'la librairie', speakText: 'la librairie', sub: '⚠️ Hiệu sách (không phải thư viện!)', tone: 'red' },
              { glyph: 'actuellement', speakText: 'actuellement', sub: '⚠️ Hiện tại (không phải "actually"!)', tone: 'red' },
            ],
          },
        ],
      };

    case 'en-AU':
      return {
        headlineVi: 'Cẩm Nang Giọng Úc, Quy Tắc -ie/-o & Bẫy Nghĩa US/UK',
        leadVi: 'Nắm 3 đặc trưng lớn của Tiếng Anh Úc để nghe hiểu dân bản xứ Sydney, Melbourne, Brisbane ngay tuần đầu tiên.',
        sections: [
          {
            titleVi: '3 Luật Vàng Nghe Hiểu Giọng Úc (en-AU)',
            descVi: 'Bấm để nghe phát âm giọng Úc.',
            cells: [
              { glyph: 'Non-rhotic (Bỏ /r/ cuối)', speakText: 'carpark', sub: 'car /kɑː/, arvo /ˈɑːvəʊ/, later /ˈlæɪtə/', tone: 'amber' },
              { glyph: 'Đuôi rút gọn -ie / -o', speakText: 'brekkie', sub: 'brekkie, barbie, arvo, servo, bottle-o', tone: 'jade' },
              { glyph: 'Nguyên âm /eɪ/ → /æɪ/', speakText: 'G’day mate', sub: 'mate, day, takeaway nghe mở sáng', tone: 'blue' },
            ],
          },
          {
            titleVi: '8 Bẫy Nghĩa Úc vs Mỹ/Anh Dễ Hiểu Nhầm Nhất',
            descVi: 'Biết trước 8 bẫy này giúp bạn tránh hoàn toàn tình huống dở khóc dở cười tại Úc!',
            cells: [
              { glyph: 'thongs', speakText: 'thongs', sub: 'AU: dép tông đi biển (≠ đồ lót US/UK!)', tone: 'red' },
              { glyph: 'bring a plate', speakText: 'bring a plate', sub: 'AU: mang 1 đĩa đồ ăn góp tiệc!', tone: 'red' },
              { glyph: 'my shout', speakText: 'my shout', sub: 'AU: để tôi mời/trả tiền (≠ hét lên)', tone: 'amber' },
              { glyph: 'How ya going?', speakText: 'How ya going?', sub: 'AU: Bạn khỏe không? (≠ đi bằng gì)', tone: 'amber' },
              { glyph: 'feeling crook', speakText: 'feeling crook', sub: 'AU: thấy bị ốm (≠ kẻ gian)', tone: 'blue' },
              { glyph: 'suburb', speakText: 'suburb', sub: 'AU: quận/khu phố (kể cả sát trung tâm)', tone: 'jade' },
              { glyph: 'jumper', speakText: 'jumper', sub: 'AU: áo len dài tay (US: sweater)', tone: 'jade' },
              { glyph: 'capsicum / coriander', speakText: 'capsicum', sub: 'AU: ớt chuông / rau mùi (đi chợ!)', tone: 'jade' },
            ],
          },
        ],
      };

    case 'en':
    default:
      return {
        headlineVi: 'Bảng Âm IPA Cốt Lõi & Cặp Từ Người Việt Hay Nhầm',
        leadVi: 'Luyện đúng các âm không có trong tiếng Việt và phân biệt dứt điểm những cặp từ dễ mất điểm nhất.',
        sections: [
          {
            titleVi: '8 Âm IPA Người Việt Cần Làm Chủ Sớm',
            descVi: 'Bấm vào từng thẻ để nghe chuẩn phát âm en-US.',
            cells: [
              { glyph: '/θ/ · think', speakText: 'think', sub: 'Đặt đầu lưỡi giữa 2 hàm răng, thổi hơi', tone: 'jade' },
              { glyph: '/ð/ · this', speakText: 'this', sub: 'Như /θ/ nhưng rung dây thanh quản', tone: 'jade' },
              { glyph: '/ʃ/ · she', speakText: 'she', sub: 'Chu môi đẩy hơi rộng: ship, shine', tone: 'blue' },
              { glyph: '/tʃ/ · check', speakText: 'check', sub: 'Bật hơi dứt khoát: chair, watch', tone: 'blue' },
              { glyph: '/dʒ/ · job', speakText: 'job', sub: 'Rung thanh: page, language, bridge', tone: 'amber' },
              { glyph: '/ɪ/ vs /iː/', speakText: 'ship and sheep', sub: 'Ngắn thả lỏng (ship) ≠ Dài căng (sheep)', tone: 'red' },
              { glyph: '/æ/ vs /e/', speakText: 'bad and bed', sub: 'Mở rộng hàm (bad) ≠ Hẹp (bed)', tone: 'red' },
              { glyph: 'Âm cuối -s / -ed', speakText: 'books worked', sub: 'Không bao giờ nuốt phụ âm cuối!', tone: 'amber' },
            ],
          },
          {
            titleVi: 'Cặp Từ Kinh Điển Hay Nhầm (Contrastive Traps)',
            descVi: 'Hiểu đúng bản chất 1 lần là không bao giờ nhầm lại.',
            cells: [
              { glyph: 'borrow ↔ lend', speakText: 'borrow and lend', sub: 'borrow = đi mượn · lend = cho mượn', tone: 'red' },
              { glyph: 'affect ↔ effect', speakText: 'affect and effect', sub: 'Affect = Action (v) · Effect = End (n)', tone: 'amber' },
              { glyph: 'sensible ↔ sensitive', speakText: 'sensible and sensitive', sub: 'sensible = sáng suốt · sensitive = nhạy cảm', tone: 'blue' },
              { glyph: 'wake up ↔ get up', speakText: 'wake up and get up', sub: 'wake up = tỉnh mắt · get up = rời giường', tone: 'jade' },
            ],
          },
        ],
      };
  }
}
