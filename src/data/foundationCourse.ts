/**
 * Giáo trình Chặng 0 — Nhập Môn Nền Tảng Cho Cả 3 Ngôn Ngữ (`foundationCourse.ts`):
 * - Tiếng Trung (zh): Pinyin là gì & 6 nguyên âm -> 4 thanh điệu + quy tắc đặt dấu -> Ghép Thanh mẫu + Vận mẫu -> Nhóm âm khó & 3 Biến điệu.
 * - Tiếng Nhật (ja): 3 bảng chữ & 5 nguyên âm Hiragana -> Hàng か/さ/た/な & ghép từ -> Âm đục/âm ngắt/trường âm -> Katakana & Kanji Hán-Việt.
 * - Tiếng Anh (en): Phiên âm IPA & nguyên âm ngắn/dài -> Trọng âm & âm Schwa /ə/ -> 6 phụ âm tiếng Việt không có -> Âm cuối & nối âm.
 */

import type { ActiveLanguage } from '../services/db';

export interface FoundationCard {
  symbol: string;
  reading?: string;
  meaningVi?: string;
  tipVi: string;
  speakText: string;
  tone?: 1 | 2 | 3 | 4 | 5;
}

export interface FoundationSlide {
  badgeVi: string;
  titleVi: string;
  summaryVi: string;
  formulaVi?: string;
  cards: FoundationCard[];
  calloutVi?: string;
}

export type FoundationQuestionKind =
  | 'concept-pick'
  | 'sound-listen'
  | 'syllable-build'
  | 'match-pairs';

export interface FoundationOption {
  label: string;
  sub?: string;
  value: string;
  tone?: 1 | 2 | 3 | 4 | 5;
}

export interface FoundationQuestion {
  id: string;
  kind: FoundationQuestionKind;
  badgeVi: string;
  promptVi: string;
  displayBig?: string;
  displaySub?: string;
  speakText?: string;
  options?: FoundationOption[];
  /** Cho bài ghép mảnh đánh vần (`syllable-build`): các mảnh để chọn theo thứ tự */
  buildTiles?: { text: string; sub?: string }[];
  buildSlotsCount?: number;
  buildJoiner?: string;
  buildResultPreview?: string;
  /** Cho bài ghép cặp 4x2 (`match-pairs`) */
  pairs?: { id: string; left: string; leftSub?: string; right: string; speakText?: string }[];
  answer: string;
  explainVi: string;
}

export interface FoundationLesson {
  id: string;
  lessonNum: 1 | 2 | 3 | 4;
  lang: ActiveLanguage;
  titleVi: string;
  shortLabelVi: string;
  subtitleVi: string;
  durationMin: number;
  slides: FoundationSlide[];
  questions: FoundationQuestion[];
}

export interface FoundationCourseMeta {
  lang: ActiveLanguage;
  stageTitleVi: string;
  stageSubtitleVi: string;
  skipLabelVi: string;
  afterStageHref: string;
  afterStageLabelVi: string;
  lessons: FoundationLesson[];
}

// =========================================================================
// 1. TIẾNG TRUNG — CHẶNG 0: NHẬP MÔN PINYIN & THANH ĐIỆU
// =========================================================================
const ZH_FOUNDATION: FoundationCourseMeta = {
  lang: 'zh',
  stageTitleVi: 'Chặng 0 · Nhập môn Pinyin & Thanh điệu',
  stageSubtitleVi: 'Hiểu bản chất Pinyin, 4 dấu thanh điệu, cách đánh vần ghép âm & 3 biến điệu trước khi học chữ Hán',
  skipLabelVi: 'Tôi đã biết Pinyin — Bỏ qua Chặng 0',
  afterStageHref: '#/duo/unit/1/1',
  afterStageLabelVi: 'Vào Chủ đề 1 · Chữ Hán đầu tiên →',
  lessons: [
    {
      id: 'zh-f0-1',
      lessonNum: 1,
      lang: 'zh',
      titleVi: 'Pinyin là gì? Cấu tạo âm tiết & 6 Nguyên âm đơn',
      shortLabelVi: 'Pinyin là gì & 6 nguyên âm',
      subtitleVi: 'Hiểu công thức Thanh mẫu + Vận mẫu + Dấu và phát âm chuẩn a, o, e, i, u, ü',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Kiến thức cốt lõi 1/2',
          titleVi: 'Pinyin là gì và 1 âm tiết ghép như thế nào?',
          summaryVi:
            'Chữ Hán (như 你, 好) là chữ tượng hình — nhìn nét chữ sẽ không tự đánh vần được như tiếng Việt. Vì vậy người ta tạo ra Pinyin (phiên âm bằng chữ cái Latin) để giúp bạn đọc chuẩn mọi chữ Hán và gõ tiếng Trung trên điện thoại.',
          formulaVi: '1 âm tiết Pinyin = Thanh mẫu (phụ âm đầu) + Vận mẫu (vần) + Thanh điệu (dấu)',
          cards: [
            { symbol: 'n + ǐ → nǐ', reading: '你', meaningVi: 'bạn', tipVi: 'Thanh mẫu n + Vận mẫu i + Thanh 3 (ˇ)', speakText: '你' },
            { symbol: 'h + ǎo → hǎo', reading: '好', meaningVi: 'tốt / khỏe', tipVi: 'Thanh mẫu h + Vận mẫu ao + Thanh 3 (ˇ)', speakText: '好' },
            { symbol: 'm + ā → mā', reading: '妈', meaningVi: 'mẹ', tipVi: 'Thanh mẫu m + Vận mẫu a + Thanh 1 (ˉ)', speakText: '妈' },
            { symbol: 'b + à → bà', reading: '爸', meaningVi: 'bố / ba', tipVi: 'Thanh mẫu b + Vận mẫu a + Thanh 4 (ˋ)', speakText: '爸' },
          ],
          calloutVi:
            'Mẹo dễ nhớ: Ghép Pinyin giống hệt đánh vần tiếng Việt! Ví dụ tiếng Việt ghép "m + e + nặng = mẹ", tiếng Trung ghép "m + a + thanh 1 = mā (妈)".',
        },
        {
          badgeVi: 'Kiến thức cốt lõi 2/2',
          titleVi: '6 Nguyên âm đơn (Vận mẫu gốc) — Chạm từng thẻ để nghe',
          summaryVi:
            'Mọi vần tiếng Trung đều sinh ra từ 6 nguyên âm gốc này. Có 4 âm khá giống tiếng Việt, và 2 âm ĐẶC BIỆT người Việt cần chú ý ngay từ đầu là "e" và "ü":',
          cards: [
            { symbol: 'a', reading: 'ā (啊)', meaningVi: 'như "a" mở rộng', tipVi: 'Mở to miệng: 啊 (ā)', speakText: '啊', tone: 1 },
            { symbol: 'o', reading: 'wǒ (我)', meaningVi: 'như "ô / ua" tròn môi', tipVi: 'Tròn môi nhẹ: 我 (wǒ — tôi)', speakText: '我', tone: 3 },
            { symbol: 'e', reading: 'è (饿)', meaningVi: 'đọc là "ơ" sâu!', tipVi: 'KHÔNG đọc là "e" tiếng Việt! Nghe thử: 饿 (è — đói)', speakText: '饿', tone: 4 },
            { symbol: 'i', reading: 'yī (一)', meaningVi: 'như "i" kéo ngang', tipVi: 'Miệng mỉm cười: 一 (yī — số 1)', speakText: '一', tone: 1 },
            { symbol: 'u', reading: 'wǔ (五)', meaningVi: 'như "u" chu môi', tipVi: 'Chu tròn môi: 五 (wǔ — số 5)', speakText: '五', tone: 3 },
            { symbol: 'ü', reading: 'nǚ (女)', meaningVi: 'chu môi "u" nhưng đọc "i"!', tipVi: 'Giữ khẩu hình chữ u, phát âm chữ i: 女 (nǚ — nữ)', speakText: '女', tone: 3 },
          ],
          calloutVi:
            'Lưu ý vàng: Trong Pinyin, chữ "e" đứng một mình đọc là "ơ" (ví dụ 喝 hē đọc gần "hơ", 很 hěn đọc gần "hân"), KHÔNG đọc là "he/hen"!',
        },
      ],
      questions: [
        {
          id: 'zh-f0-1-q1',
          kind: 'concept-pick',
          badgeVi: 'Hiểu bản chất Pinyin',
          promptVi: 'Một âm tiết Pinyin hoàn chỉnh (như "nǐ" hoặc "hǎo") được ghép từ 3 thành phần nào?',
          displayBig: 'n + i + ˇ → nǐ',
          displaySub: 'Ví dụ chữ 你 (bạn)',
          speakText: '你',
          options: [
            { label: 'Thanh mẫu + Vận mẫu + Thanh điệu', sub: 'Phụ âm đầu + Vần + Dấu', value: 'correct' },
            { label: 'Chữ Hán + Bộ thủ + Số nét', sub: 'Cấu tạo chữ viết', value: 'wrong1' },
            { label: 'Chỉ gồm phụ âm, không có dấu', sub: 'Giống tiếng Anh', value: 'wrong2' },
          ],
          answer: 'correct',
          explainVi: 'Chuẩn xác! Giống đánh vần tiếng Việt, 1 âm tiết Pinyin gồm Thanh mẫu (đầu) + Vận mẫu (vần) + Thanh điệu (dấu).',
        },
        {
          id: 'zh-f0-1-q2',
          kind: 'concept-pick',
          badgeVi: 'Bẫy nguyên âm người Việt',
          promptVi: 'Nguyên âm đơn "e" trong Pinyin (ví dụ trong 喝 hē — uống) phát âm gần giống âm nào của tiếng Việt?',
          displayBig: 'e',
          displaySub: 'Ví dụ: 喝 (hē)',
          speakText: '喝',
          options: [
            { label: 'Gần như âm "ơ" sâu trong cổ họng', sub: 'hē đọc gần "hơ"', value: 'o-deep' },
            { label: 'Giống hệt chữ "e" trong "em bé"', sub: 'hē đọc là "he"', value: 'e-vi' },
            { label: 'Giống chữ "ê" trong "bê"', sub: 'hē đọc là "hê"', value: 'ee-vi' },
          ],
          answer: 'o-deep',
          explainVi: 'Đúng rồi! Chữ "e" đơn trong Pinyin đọc gần như "ơ" kéo sâu — nhớ kỹ để sau này đọc chuẩn 喝 (hē — hơ), 饿 (è — ờ), 哥 (gē — cơ), 很 (hěn — hẩn)!',
        },
        {
          id: 'zh-f0-1-q3',
          kind: 'concept-pick',
          badgeVi: 'Khẩu hình âm đặc biệt',
          promptVi: 'Làm thế nào để phát âm chuẩn nguyên âm "ü" (có 2 chấm trên đầu, như trong 女 nǚ)?',
          displayBig: 'ü',
          displaySub: 'Ví dụ: 女 (nǚ — nữ)',
          speakText: '女',
          options: [
            { label: 'Chu tròn môi như chữ "u", nhưng phát ra tiếng "i"', sub: 'Môi "u" + lưỡi "i"', value: 'round-i' },
            { label: 'Đọc giống hệt chữ "u" tiếng Việt', sub: 'Không khác gì chữ u', value: 'plain-u' },
            { label: 'Đọc là "ư" kéo dài', sub: 'Miệng mở ngang', value: 'plain-uw' },
          ],
          answer: 'round-i',
          explainVi: 'Rất tốt! Mẹo thực hành: nói chữ "i" trước rồi giữ nguyên lưỡi và chu tròn môi lại như đang huýt sáo → bạn sẽ ra âm "ü" chuẩn bản xứ!',
        },
        {
          id: 'zh-f0-1-q4',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Nguyên âm đơn',
          promptVi: 'Nghe phát âm và chọn đúng nguyên âm bạn vừa nghe:',
          speakText: '一',
          options: [
            { label: 'i (yī)', sub: 'như "i" kéo ngang', value: 'i' },
            { label: 'u (wǔ)', sub: 'chu tròn môi', value: 'u' },
            { label: 'a (ā)', sub: 'mở rộng miệng', value: 'a' },
            { label: 'e (ē)', sub: 'âm "ơ" sâu', value: 'e' },
          ],
          answer: 'i',
          explainVi: 'Âm vừa phát là "yī" (一 — số 1), mang nguyên âm "i" kéo ngang rõ nét.',
        },
        {
          id: 'zh-f0-1-q5',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Nguyên âm đơn',
          promptVi: 'Nghe phát âm sau và chọn đúng âm đọc (chú ý khẩu hình tròn môi "ü"):',
          speakText: '女',
          options: [
            { label: 'nǚ (có âm ü)', sub: 'chu môi đọc "i" · 女', value: 'nv' },
            { label: 'nà (có âm a)', sub: 'mở rộng miệng · 那', value: 'na' },
            { label: 'nǐ (có âm i)', sub: 'miệng cười ngang · 你', value: 'ni' },
            { label: 'nǔ (có âm u)', sub: 'đọc "u" thường · 努', value: 'nu' },
          ],
          answer: 'nv',
          explainVi: 'Chuẩn xác! 女 đọc là nǚ — có âm "ü" tròn môi khác hẳn nǔ (u) và nǐ (i).',
        },
        {
          id: 'zh-f0-1-q6',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp củng cố',
          promptVi: 'Nối 4 nguyên âm Pinyin bên trái với cách phát âm đúng bên phải:',
          pairs: [
            { id: 'p-a', left: 'a', leftSub: '啊 (ā)', right: 'Mở to miệng như "a"', speakText: '啊' },
            { id: 'p-e', left: 'e', leftSub: '喝 (hē)', right: 'Đọc gần như "ơ" sâu', speakText: '喝' },
            { id: 'p-i', left: 'i', leftSub: '一 (yī)', right: 'Miệng cười như "i"', speakText: '一' },
            { id: 'p-v', left: 'ü', leftSub: '女 (nǚ)', right: 'Chu môi "u" đọc tiếng "i"', speakText: '女' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Xuất sắc! Bạn đã nắm chắc bản chất Pinyin và 6 nguyên âm đơn gốc.',
        },
      ],
    },
    {
      id: 'zh-f0-2',
      lessonNum: 2,
      lang: 'zh',
      titleVi: '4 Thanh điệu + Thanh nhẹ & Quy tắc đặt dấu Pinyin',
      shortLabelVi: '4 dấu thanh điệu & đặt dấu',
      subtitleVi: 'Nhận biết 5 thanh điệu đổi nghĩa hoàn toàn & biết dấu thanh đặt lên chữ cái nào',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Thanh điệu là linh hồn tiếng Trung 1/2',
          titleVi: 'Cùng âm "ma" — Đổi dấu là đổi hẳn nghĩa!',
          summaryVi:
            'Tiếng Việt có 6 thanh điệu (ngang, huyền, sắc, hỏi, ngã, nặng). Tiếng Trung đơn giản hơn: chỉ có 4 thanh chính + 1 thanh nhẹ (không dấu). Chạm từng thẻ để nghe cùng âm "ma" ở 5 thanh:',
          cards: [
            { symbol: 'mā', reading: 'Thanh 1 (ˉ)', meaningVi: '妈 = mẹ', tipVi: 'Cao, ngang, kéo đều (cao hơn thanh ngang tiếng Việt)', speakText: '妈', tone: 1 },
            { symbol: 'má', reading: 'Thanh 2 (ˊ)', meaningVi: '麻 = tê / gai', tipVi: 'Đi lên dứt khoát từ giữa giọng (gần dấu sắc)', speakText: '麻', tone: 2 },
            { symbol: 'mǎ', reading: 'Thanh 3 (ˇ)', meaningVi: '马 = con ngựa', tipVi: 'Hạ giọng trầm xuống thấp rồi nhích nhẹ lên (gần dấu hỏi)', speakText: '马', tone: 3 },
            { symbol: 'mà', reading: 'Thanh 4 (ˋ)', meaningVi: '骂 = mắng', tipVi: 'Rơi mạnh, ngắn, dứt khoát từ cao xuống thấp!', speakText: '骂', tone: 4 },
            { symbol: 'ma', reading: 'Thanh nhẹ', meaningVi: '吗 = không? (hỏi)', tipVi: 'KHÔNG dấu, đọc rất nhẹ và ngắn nửa nhịp', speakText: '吗', tone: 5 },
          ],
          calloutVi:
            'Cẩn thận! Nếu gọi mẹ (mā — thanh 1) mà đọc nhầm thành thanh 3 (mǎ) là thành "con ngựa" (马) đó! Nên luyện tai phân biệt 4 dấu ngay từ đầu cực kỳ quan trọng.',
        },
        {
          badgeVi: 'Quy tắc đặt dấu Pinyin 2/2',
          titleVi: 'Khi vần có 2–3 nguyên âm (như ao, iu, ui), đặt dấu lên chữ nào?',
          summaryVi:
            'Chỉ cần thuộc đúng 1 câu thần chú thứ tự ưu tiên nguyên âm, bạn sẽ đọc và gõ chuẩn 100% mọi dấu Pinyin:',
          formulaVi: 'Thứ tự đặt dấu:  a  →  o  →  e  →  i / u / ü   (Riêng "iu" và "ui" đặt lên chữ ĐỨNG SAU)',
          cards: [
            { symbol: 'hǎo', reading: '好 (tốt)', meaningVi: 'Có "a" → đặt trên a', tipVi: 'Viết hǎo (KHÔNG viết haǒ)', speakText: '好', tone: 3 },
            { symbol: 'liù', reading: '六 (số 6)', meaningVi: 'Cặp "iu" → đặt chữ sau (u)', tipVi: 'Viết liù (KHÔNG viết lìu)', speakText: '六', tone: 4 },
            { symbol: 'shuǐ', reading: '水 (nước)', meaningVi: 'Cặp "ui" → đặt chữ sau (i)', tipVi: 'Viết shuǐ — bỏ dấu chấm trên i!', speakText: '水', tone: 3 },
            { symbol: 'nǐ', reading: '你 (bạn)', meaningVi: 'Đặt dấu lên "i" → bỏ chấm', tipVi: 'Chữ i khi mang dấu trở thành ī, í, ǐ, ì', speakText: '你', tone: 3 },
          ],
          calloutVi:
            'Mẹo nhớ nhanh: "Có a tìm a; không a tìm o, e; thấy i và u đi cặp nhau thì đặt dấu lên chữ đứng sau!"',
        },
      ],
      questions: [
        {
          id: 'zh-f0-2-q1',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Thanh 1 vs 2 vs 3 vs 4',
          promptVi: 'Nghe âm thanh sau (nghĩa là "mẹ" — 妈) và chọn đúng thanh điệu:',
          speakText: '妈',
          options: [
            { label: 'Thanh 1 (mā ˉ)', sub: 'Cao ngang, kéo đều', value: '1', tone: 1 },
            { label: 'Thanh 2 (má ˊ)', sub: 'Đi lên như dấu sắc', value: '2', tone: 2 },
            { label: 'Thanh 3 (mǎ ˇ)', sub: 'Trầm xuống rồi lên', value: '3', tone: 3 },
            { label: 'Thanh 4 (mà ˋ)', sub: 'Rơi mạnh dứt khoát', value: '4', tone: 4 },
          ],
          answer: '1',
          explainVi: 'Chính xác! 妈 (mā — mẹ) mang Thanh 1: đọc cao, ngang và đều hơi.',
        },
        {
          id: 'zh-f0-2-q2',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Phân biệt dấu',
          promptVi: 'Nghe âm thanh sau (nghĩa là "bố / ba" — 爸) và chọn đúng Pinyin có dấu:',
          speakText: '爸',
          options: [
            { label: 'bà (Thanh 4 ˋ)', sub: 'Rơi mạnh dứt khoát · 爸', value: '4', tone: 4 },
            { label: 'bā (Thanh 1 ˉ)', sub: 'Cao ngang · 八 (số 8)', value: '1', tone: 1 },
            { label: 'bá (Thanh 2 ˊ)', sub: 'Đi lên · 拔', value: '2', tone: 2 },
            { label: 'bǎ (Thanh 3 ˇ)', sub: 'Trầm thấp · 把', value: '3', tone: 3 },
          ],
          answer: '4',
          explainVi: 'Đúng rồi! 爸 (bà — bố) mang Thanh 4 rơi mạnh, khác hoàn toàn với 八 (bā — số 8, Thanh 1).',
        },
        {
          id: 'zh-f0-2-q3',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Thanh 3',
          promptVi: 'Nghe từ quen thuộc "好" (tốt / khỏe) và chọn đúng thanh điệu:',
          speakText: '好',
          options: [
            { label: 'Thanh 3 (hǎo ˇ)', sub: 'Trầm xuống rồi nhích lên', value: '3', tone: 3 },
            { label: 'Thanh 1 (hāo ˉ)', sub: 'Cao ngang đều', value: '1', tone: 1 },
            { label: 'Thanh 2 (háo ˊ)', sub: 'Đi lên như dấu sắc', value: '2', tone: 2 },
            { label: 'Thanh 4 (hào ˋ)', sub: 'Xuống mạnh dứt khoát', value: '4', tone: 4 },
          ],
          answer: '3',
          explainVi: 'Chính xác! 好 đọc là hǎo (Thanh 3).',
        },
        {
          id: 'zh-f0-2-q4',
          kind: 'concept-pick',
          badgeVi: 'Quy tắc đặt dấu Pinyin',
          promptVi: 'Theo thứ tự ưu tiên "a → o → e → i/u/ü", cách viết dấu nào ĐÚNG cho âm "hao" mang Thanh 3?',
          displayBig: 'h + ao + ˇ = ?',
          options: [
            { label: 'hǎo', sub: 'Ưu tiên đặt dấu trên chữ "a"', value: 'hao-a' },
            { label: 'haǒ', sub: 'Đặt dấu trên chữ "o"', value: 'hao-o' },
            { label: 'hǎǒ', sub: 'Đặt dấu cả hai chữ', value: 'hao-both' },
          ],
          answer: 'hao-a',
          explainVi: 'Tuyệt vời! Hễ trong vần có chữ "a" thì dấu thanh LUÔN đặt trên "a" → hǎo!',
        },
        {
          id: 'zh-f0-2-q5',
          kind: 'concept-pick',
          badgeVi: 'Quy tắc cặp "iu" và "ui"',
          promptVi: 'Với cặp nguyên âm "iu" (như số 6 — 六, Thanh 4), dấu thanh đặt lên chữ nào?',
          displayBig: 'l + iu + ˋ = ?',
          speakText: '六',
          options: [
            { label: 'liù (đặt lên chữ đứng sau là "u")', sub: 'Quy tắc riêng cho iu / ui', value: 'liu-u' },
            { label: 'lìu (đặt lên chữ "i")', sub: 'Đặt lên nguyên âm đứng trước', value: 'liu-i' },
          ],
          answer: 'liu-u',
          explainVi: 'Chuẩn không cần chỉnh! Cặp "iu" và "ui" luôn đặt dấu trên chữ ĐỨNG SAU: liù (六), shuǐ (水).',
        },
        {
          id: 'zh-f0-2-q6',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp 4 Thanh điệu',
          promptVi: 'Nối ký hiệu 4 thanh điệu với đường cao độ tương ứng:',
          pairs: [
            { id: 't1', left: 'Thanh 1 (ā)', leftSub: 'mā · 妈', right: 'Cao bằng ngang đều (5→5)', speakText: '妈' },
            { id: 't2', left: 'Thanh 2 (á)', leftSub: 'má · 麻', right: 'Đi lên giống dấu sắc (3→5)', speakText: '麻' },
            { id: 't3', left: 'Thanh 3 (ǎ)', leftSub: 'mǎ · 马', right: 'Hạ trầm xuống rồi lên (2→1→4)', speakText: '马' },
            { id: 't4', left: 'Thanh 4 (à)', leftSub: 'mà · 骂', right: 'Rơi mạnh dứt khoát (5→1)', speakText: '骂' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Tuyệt vời! Bạn đã phân biệt được 4 thanh điệu và quy tắc đặt dấu Pinyin.',
        },
      ],
    },
    {
      id: 'zh-f0-3',
      lessonNum: 3,
      lang: 'zh',
      titleVi: 'Cách ghép Pinyin: Thanh mẫu + Vận mẫu cơ bản',
      shortLabelVi: 'Ghép âm b/p/m/f · d/t/n/l · g/k/h',
      subtitleVi: 'Thực hành đánh vần ghép từng mảnh Pinyin và tránh 3 cặp bật hơi người Việt hay đọc sai',
      durationMin: 4,
      slides: [
        {
          badgeVi: 'Bí quyết đánh vần Pinyin 1/2',
          titleVi: '3 Cặp Âm Bật Hơi / Không Bật Hơi (Khác hẳn tiếng Việt!)',
          summaryVi:
            'Sai lầm lớn nhất của người Việt là đọc Pinyin như đọc chữ tiếng Việt (đọc "bà" thành "bà" hay "dà" thành "da"). Thực tế tiếng Trung chia cặp KHÔNG bật hơi ↔ BẬT HƠI mạnh:',
          cards: [
            { symbol: 'b vs p', reading: 'bà (爸) · pà (怕)', meaningVi: 'b = "p" không gió · p = "ph/p" bật hơi mạnh!', tipVi: 'Đưa tay trước miệng: đọc pà phải thấy luồng gió thổi vào tay!', speakText: '爸，怕' },
            { symbol: 'd vs t', reading: 'dà (大) · tā (他)', meaningVi: 'd = "t" không gió · t = "th" bật hơi mạnh!', tipVi: '大 (dà) đọc gần "ta" thanh 4, KHÔNG đọc "đa"!', speakText: '大，他' },
            { symbol: 'g vs k', reading: 'gē (哥) · kǒu (口)', meaningVi: 'g = "c/k" không gió · k = "kh" bật hơi mạnh!', tipVi: '哥 (gē) đọc gần "cơ" thanh 1, KHÔNG đọc "gơ"!', speakText: '哥，口' },
            { symbol: 'm · f · n · l · h', reading: 'mā (妈) · fàn (饭) · nǐ (你) · lǎo (老) · hǎo (好)', meaningVi: 'Nhóm đọc rất gần tiếng Việt', tipVi: 'm=m, f=ph, n=n, l=l, h=h hơi khàn nhẹ', speakText: '妈，饭，你，老，好' },
          ],
          calloutVi:
            'Chỉ cần nhớ công thức đổi chữ: b→p, d→t, g→c (không bật hơi); còn p, t, k là bật luồng hơi thật rõ!',
        },
        {
          badgeVi: 'Thực hành ghép vần 2/2',
          titleVi: 'Ghép 1 Thanh mẫu + 1 Vận mẫu có dấu = Đọc ngay chữ Hán!',
          summaryVi:
            'Bấm từng thẻ để nghe cách ghép vần từ những chữ Hán đầu tiên bạn sắp học ngay ở Chủ đề 1:',
          formulaVi: 'Ví dụ:  n + ǐ = nǐ (你)  ·  h + ǎo = hǎo (好)  ·  h + ěn = hěn (很)  ·  b + ù = bù (不)',
          cards: [
            { symbol: 'n + ǐ', reading: 'nǐ (你)', meaningVi: 'bạn', tipVi: 'n + i + thanh 3', speakText: '你', tone: 3 },
            { symbol: 'h + ǎo', reading: 'hǎo (好)', meaningVi: 'tốt, khỏe', tipVi: 'h + ao + thanh 3', speakText: '好', tone: 3 },
            { symbol: 't + ā', reading: 'tā (他)', meaningVi: 'anh ấy', tipVi: 't (th bật hơi) + a + thanh 1', speakText: '他', tone: 1 },
            { symbol: 'b + ù', reading: 'bù (不)', meaningVi: 'không', tipVi: 'b (p không gió) + u + thanh 4', speakText: '不', tone: 4 },
            { symbol: 'h + ěn', reading: 'hěn (很)', meaningVi: 'rất', tipVi: 'h + en ("ân") + thanh 3', speakText: '很', tone: 3 },
            { symbol: 'w + ǒ', reading: 'wǒ (我)', meaningVi: 'tôi, mình', tipVi: 'w + o ("ua/ô") + thanh 3', speakText: '我', tone: 3 },
          ],
        },
      ],
      questions: [
        {
          id: 'zh-f0-3-q1',
          kind: 'syllable-build',
          badgeVi: 'Đánh vần Pinyin · Ghép mảnh',
          promptVi: 'Nghe âm đọc "nǐ" (你 — bạn), rồi chạm lần lượt [Thanh mẫu] + [Vận mẫu có dấu] để ghép:',
          displaySub: 'Chữ 你 = bạn',
          speakText: '你',
          buildTiles: [
            { text: 'n', sub: 'thanh mẫu' },
            { text: 'ǐ', sub: 'vận mẫu + T3' },
            { text: 'm', sub: 'thanh mẫu' },
            { text: 'ǎo', sub: 'vận mẫu + T3' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'nǐ',
          answer: 'nǐ',
          explainVi: 'Chuẩn xác! n + ǐ → nǐ (你 — bạn).',
        },
        {
          id: 'zh-f0-3-q2',
          kind: 'syllable-build',
          badgeVi: 'Đánh vần Pinyin · Ghép mảnh',
          promptVi: 'Nghe âm đọc "hǎo" (好 — tốt, khỏe) và ghép đúng Thanh mẫu + Vận mẫu:',
          displaySub: 'Chữ 好 = tốt, khỏe',
          speakText: '好',
          buildTiles: [
            { text: 'h', sub: 'thanh mẫu' },
            { text: 'ǎo', sub: 'vận mẫu + T3' },
            { text: 'b', sub: 'thanh mẫu' },
            { text: 'ù', sub: 'vận mẫu + T4' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'hǎo',
          answer: 'hǎo',
          explainVi: 'Quá chuẩn! h + ǎo → hǎo (好). Bạn đã vừa tự đánh vần được chữ "你" và "好" rồi!',
        },
        {
          id: 'zh-f0-3-q3',
          kind: 'concept-pick',
          badgeVi: 'Bẫy phát âm người Việt',
          promptVi: 'Chữ "b" trong Pinyin (như 爸 bà, 不 bù) và chữ "d" (như 大 dà) đọc như thế nào mới chuẩn?',
          displayBig: 'bà · dà',
          speakText: '爸，大',
          options: [
            { label: 'b đọc như "p" không gió · d đọc như "t" không gió', sub: 'Không rung dây thanh như tiếng Việt', value: 'unasp' },
            { label: 'Đọc y hệt "bà" và "da/đa" tiếng Việt', sub: 'Rung cổ họng mạnh', value: 'vi-voiced' },
            { label: 'Cả hai đều thổi luồng hơi mạnh ra ngoài', sub: 'Bật hơi mạnh', value: 'asp' },
          ],
          answer: 'unasp',
          explainVi: 'Đúng rồi! b = "p" không bật hơi, d = "t" không bật hơi, g = "c" không bật hơi.',
        },
        {
          id: 'zh-f0-3-q4',
          kind: 'syllable-build',
          badgeVi: 'Đánh vần Pinyin · Ghép mảnh',
          promptVi: 'Nghe âm "bù" (不 — không) rồi ghép đúng 2 mảnh Thanh mẫu + Vận mẫu:',
          displaySub: 'Chữ 不 = không',
          speakText: '不',
          buildTiles: [
            { text: 'b', sub: '"p" không gió' },
            { text: 'ù', sub: 'u + Thanh 4' },
            { text: 'p', sub: '"ph" bật hơi' },
            { text: 'ā', sub: 'a + Thanh 1' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'bù',
          answer: 'bù',
          explainVi: 'Chuẩn xác! b + ù → bù (不 — không).',
        },
        {
          id: 'zh-f0-3-q5',
          kind: 'syllable-build',
          badgeVi: 'Đánh vần Pinyin · Ghép mảnh',
          promptVi: 'Nghe âm "tā" (他 — anh ấy, chú ý "t" bật hơi như "th") rồi ghép Pinyin:',
          displaySub: 'Chữ 他 = anh ấy',
          speakText: '他',
          buildTiles: [
            { text: 't', sub: '"th" bật hơi' },
            { text: 'ā', sub: 'a + Thanh 1' },
            { text: 'd', sub: '"t" không gió' },
            { text: 'à', sub: 'a + Thanh 4' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'tā',
          answer: 'tā',
          explainVi: 'Rất tốt! t + ā → tā (他 — anh ấy).',
        },
        {
          id: 'zh-f0-3-q6',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Bật hơi vs Không bật hơi',
          promptVi: 'Nghe kỹ và chọn đúng âm bạn nghe được (chú ý âm "h + en" đọc gần "hân"):',
          speakText: '很',
          options: [
            { label: 'hěn (很 — rất)', sub: 'h + en ("ân") + Thanh 3', value: 'hen', tone: 3 },
            { label: 'hǎo (好 — tốt)', sub: 'h + ao + Thanh 3', value: 'hao', tone: 3 },
            { label: 'bù (不 — không)', sub: 'b + u + Thanh 4', value: 'bu', tone: 4 },
            { label: 'wǒ (我 — tôi)', sub: 'w + o + Thanh 3', value: 'wo', tone: 3 },
          ],
          answer: 'hen',
          explainVi: 'Chuẩn xác! 很 đọc là hěn ("hân" thanh 3) — nhớ vận mẫu "en" đọc như "ân" chứ không phải "en"!',
        },
      ],
    },
    {
      id: 'zh-f0-4',
      lessonNum: 4,
      lang: 'zh',
      titleVi: 'Nhóm âm đặc biệt (j/q/x · zh/ch/sh · z/c/s) & 3 Biến điệu',
      shortLabelVi: 'Âm đặc biệt & 3 Biến điệu',
      subtitleVi: 'Hoàn tất mảnh ghép Pinyin cuối cùng để đọc chuẩn 100% câu "你好" (ní hǎo) và "不是" (bú shì)',
      durationMin: 4,
      slides: [
        {
          badgeVi: '3 Nhóm âm đặc trưng 1/2',
          titleVi: 'Miệng cười (j·q·x), Cong lưỡi (zh·ch·sh·r) & Thẳng lưỡi (z·c·s)',
          summaryVi:
            'Chỉ cần nhớ 3 tư thế lưỡi + 2 quy tắc đọc ngắn gọn dưới đây là bạn làm chủ toàn bộ bảng Pinyin:',
          cards: [
            { symbol: 'j · q · x', reading: 'jiā (家) · qǐng (请) · xiè (谢)', meaningVi: 'Miệng mỉm cười', tipVi: 'j="ch" nhẹ, q="ch" bật hơi, x="x" nhẹ. Đi với ü BỎ 2 chấm (qù đọc là qǜ!)', speakText: '家，请，谢' },
            { symbol: 'zh · ch · sh · r', reading: 'zhōng (中) · chī (吃) · shì (是) · rén (人)', meaningVi: 'Cong đầu lưỡi lên vòm miệng', tipVi: 'Sau zh/ch/sh/r, chữ "i" đọc như "ư"! Ví dụ 是 (shì) đọc gần "sư" T4.', speakText: '中，吃，是，人' },
            { symbol: 'z · c · s', reading: 'zài (再) · cài (菜) · sān (三)', meaningVi: 'Đầu lưỡi thẳng sau răng cửa', tipVi: 'KHÔNG cong lưỡi! Sau z/c/s, chữ "i" cũng đọc như "ư" (sì 四).', speakText: '再，菜，三' },
            { symbol: '-n vs -ng', reading: 'rén (人) · qǐng (请)', meaningVi: 'Vần mũi trước -n & mũi sau -ng', tipVi: '-n kết gọn đầu lưỡi; -ng mở vang cuống họng.', speakText: '人，请' },
          ],
          calloutVi:
            'Quy tắc đặc biệt hay gặp ngay bài 1: Chữ 是 (shì = là) có "i" sau "sh" nên đọc gần như "sư" thanh 4, KHÔNG đọc là "si"!',
        },
        {
          badgeVi: '3 Quy tắc Biến điệu sống còn 2/2',
          titleVi: 'Tại sao "你好" viết nǐ hǎo nhưng người Trung đọc "ní hǎo"?',
          summaryVi:
            'Khi nói liên tiếp, người bản xứ tự động đổi nhẹ thanh điệu ở 3 trường hợp siêu phổ biến để dễ phát âm hơn (nhưng chữ Pinyin trên sách vẫn giữ nguyên dấu gốc):',
          formulaVi: '1) Thanh 3 + Thanh 3 → đọc Thanh 2 + Thanh 3   ·   2) 不 trước T4 → bú   ·   3) 一 trước T4 → yí',
          cards: [
            { symbol: '你好', reading: 'nǐ hǎo → biến điệu: ní hǎo', meaningVi: 'xin chào · Đọc kiểu Việt: "ní hảo"', tipVi: 'Hai thanh 3 đi liền → âm đầu nâng thành sắc nhẹ!', speakText: '你好' },
            { symbol: '很好', reading: 'hěn hǎo → biến điệu: hén hǎo', meaningVi: 'rất khỏe · Đọc kiểu Việt: "hấn hảo"', tipVi: 'Vần "en" đọc như "ân" + biến điệu thanh 3 → "hấn hảo" (KHÔNG đọc "hén")!', speakText: '很好' },
            { symbol: '不要', reading: 'bù yào → biến điệu: bú yào', meaningVi: 'đừng / không muốn · Đọc kiểu Việt: "pú iào"', tipVi: 'b là "p" không gió + 不 trước Thanh 4 đổi thành bú → đọc "pú iào" (KHÔNG đọc "bú dao")!', speakText: '不要' },
            { symbol: '一共', reading: 'yī gòng → biến điệu: yí gòng', meaningVi: 'tổng cộng · Đọc kiểu Việt: "í cùng"', tipVi: 'g là "c" không gió, ong như "ung" + 一 trước Thanh 4 đổi yí → đọc "í cùng"!', speakText: '一共' },
          ],
        },
      ],
      questions: [
        {
          id: 'zh-f0-4-q1',
          kind: 'syllable-build',
          badgeVi: 'Ghép âm cong lưỡi',
          promptVi: 'Nghe từ "是" (shì — là) và ghép đúng Thanh mẫu cong lưỡi + Vận mẫu:',
          displaySub: 'Chữ 是 = là (nhớ: "i" sau sh đọc như "ư")',
          speakText: '是',
          buildTiles: [
            { text: 'sh', sub: 'cong lưỡi' },
            { text: 'ì', sub: 'đọc như "ư" + T4' },
            { text: 'x', sub: 'miệng cười' },
            { text: 'ǎo', sub: 'vận mẫu + T3' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'shì',
          answer: 'shì',
          explainVi: 'Chuẩn xác! sh + ì → shì (是 — là).',
        },
        {
          id: 'zh-f0-4-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép âm miệng cười',
          promptVi: 'Nghe từ "请" (qǐng — xin mời) và ghép Thanh mẫu + Vận mẫu mũi -ng:',
          displaySub: 'Chữ 请 = xin mời',
          speakText: '请',
          buildTiles: [
            { text: 'q', sub: '"ch" bật hơi' },
            { text: 'ǐng', sub: 'vần mũi sau + T3' },
            { text: 'j', sub: '"ch" không gió' },
            { text: 'ìn', sub: 'vần mũi trước + T4' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'qǐng',
          answer: 'qǐng',
          explainVi: 'Tuyệt vời! q + ǐng → qǐng (请 — xin mời).',
        },
        {
          id: 'zh-f0-4-q3',
          kind: 'concept-pick',
          badgeVi: 'Biến điệu Thanh 3 + Thanh 3',
          promptVi: 'Từ "你好" (xin chào) viết Pinyin là "nǐ hǎo" (hai thanh 3 liền nhau). Khi nói tự nhiên, người Trung đọc thế nào?',
          displayBig: '你好 (nǐ + hǎo)',
          speakText: '你好',
          options: [
            { label: 'Đọc là "ní hǎo" (Thanh 2 + Thanh 3)', sub: 'Âm đầu nâng nhẹ lên Thanh 2', value: 'ni2-hao3' },
            { label: 'Đọc nặng cả hai thành Thanh 4 (nì hào)', sub: 'Rơi mạnh cả 2 âm tiết', value: 'ni4-hao4' },
            { label: 'Đọc thành Thanh 1 ngang (nī hāo)', sub: 'Đọc cao ngang cả 2 âm tiết', value: 'ni1-hao1' },
          ],
          answer: 'ni2-hao3',
          explainVi: 'Chính xác 100%! Hai Thanh 3 đi liền → âm đầu đổi thành Thanh 2: nǐ hǎo → ní hǎo!',
        },
        {
          id: 'zh-f0-4-q4',
          kind: 'concept-pick',
          badgeVi: 'Biến điệu chữ 不',
          promptVi: 'Chữ 不 (bù — Thanh 4) đứng trước chữ 是 (shì — cũng là Thanh 4) trong "不是" (không phải) sẽ đọc thành gì?',
          displayBig: '不是 (bù + shì)',
          speakText: '不是',
          options: [
            { label: 'bú shì (Thanh 2 + Thanh 4)', sub: '不 đổi thành Thanh 2 trước Thanh 4', value: 'bu2-shi4' },
            { label: 'bǔ shì (Thanh 3 + Thanh 4)', sub: 'Hạ trầm âm đầu xuống Thanh 3', value: 'bu3-shi4' },
            { label: 'bū shì (Thanh 1 + Thanh 4)', sub: 'Giữ cao ngang âm đầu ở Thanh 1', value: 'bu1-shi4' },
          ],
          answer: 'bu2-shi4',
          explainVi: 'Chuẩn xác! 不 đứng trước Thanh 4 luôn đọc thành bú (Thanh 2): 不是 (bú shì), 不客气 (bú kè qi)!',
        },
        {
          id: 'zh-f0-4-q5',
          kind: 'concept-pick',
          badgeVi: 'Quy tắc bỏ 2 chấm của ü',
          promptVi: 'Trong từ "去" (qù — đi), chữ "u" đứng sau "q" thực chất phát âm là nguyên âm nào?',
          displayBig: 'qù (去 — đi)',
          speakText: '去',
          options: [
            { label: 'Phát âm là "ü" (chu môi đọc i), chỉ viết bỏ 2 chấm', sub: 'j/q/x/y + ü luôn bỏ 2 chấm', value: 'is-v' },
            { label: 'Phát âm là "u" thường như "cú"', sub: 'Chu môi phát âm "u"', value: 'is-u' },
          ],
          answer: 'is-v',
          explainVi: 'Xuất sắc! j, q, x, y KHÔNG BAO GIỜ đi với "u" thường — nên hễ thấy ju/qu/xu/yu thì 100% đọc là âm "ü"!',
        },
        {
          id: 'zh-f0-4-q6',
          kind: 'match-pairs',
          badgeVi: 'Chốt tốt nghiệp Chặng 0 Pinyin',
          promptVi: 'Ghép 4 âm/quy tắc cốt lõi để hoàn tất Chặng 0 và mở khóa Chữ Hán đầu tiên:',
          pairs: [
            { id: 'f4-1', left: '你好', leftSub: 'nǐ hǎo', right: 'Đọc biến điệu "ní hǎo"', speakText: '你好' },
            { id: 'f4-2', left: '不是', leftSub: 'bù shì', right: 'Đọc biến điệu "bú shì"', speakText: '不是' },
            { id: 'f4-3', left: '是', leftSub: 'shì', right: 'Cong lưỡi + "i" đọc như "ư"', speakText: '是' },
            { id: 'f4-4', left: '谢谢', leftSub: 'xiè xie', right: 'Âm x miệng cười + thanh nhẹ', speakText: '谢谢' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Chúc mừng bạn tốt nghiệp Chặng 0 Pinyin! Giờ bạn đã sẵn sàng đọc chuẩn mọi chữ Hán ở Chủ đề 1!',
        },
      ],
    },
  ],
};

// =========================================================================
// 2. TIẾNG NHẬT — CHẶNG 0: NHẬP MÔN HIRAGANA, KATAKANA & GHÉP ÂM
// =========================================================================
const JA_FOUNDATION: FoundationCourseMeta = {
  lang: 'ja',
  stageTitleVi: 'Chặng 0 · Nhập môn Hiragana, Katakana & Cách ghép âm',
  stageSubtitleVi: 'Hiểu 3 hệ chữ tiếng Nhật, học 5 nguyên âm, ghép từ Kana cơ bản, âm đục/ngắt trước khi vào JLPT N5',
  skipLabelVi: 'Tôi đã thuộc Hiragana & Katakana — Bỏ qua Chặng 0',
  afterStageHref: '#/ja/lesson/1/1',
  afterStageLabelVi: 'Vào Chủ đề 1 · JLPT N5 →',
  lessons: [
    {
      id: 'ja-f0-1',
      lessonNum: 1,
      lang: 'ja',
      titleVi: '5 Nguyên âm Hiragana gốc (あ い う え お) & Ghép từ 2 chữ đầu tiên',
      shortLabelVi: '5 nguyên âm & ghép từ 2 chữ',
      subtitleVi: 'Học từng chữ cái Hiragana từ 1 chữ → ghép ngay 4 từ thật 2 chữ (あい, いえ, うえ, あお)',
      durationMin: 3,
      slides: [
        {
          badgeVi: '5 Chữ cái đầu tiên 1/2',
          titleVi: '5 Nguyên âm cốt lõi: あ (a) · い (i) · う (u) · え (e) · お (o)',
          summaryVi:
            'Toàn bộ bảng chữ tiếng Nhật đều xây trên đúng 5 nguyên âm này. Học chắc mặt chữ và âm đọc từng chữ đơn trước khi ghép từ:',
          formulaVi: 'あ (a)  ·  い (i)  ·  う (u)  ·  え (e)  ·  お (o)',
          cards: [
            { symbol: 'あ', reading: 'a', meaningVi: 'như "a" gọn', tipVi: 'Mẹo nhớ: giống chữ A có vòng xoắn', speakText: 'あ' },
            { symbol: 'い', reading: 'i', meaningVi: 'như "i" gọn', tipVi: 'Hai nét song song như chữ "ii"', speakText: 'い' },
            { symbol: 'う', reading: 'u', meaningVi: 'như "u" thả lỏng môi', tipVi: 'Không chu môi gắt, không đọc thành "ư"', speakText: 'う' },
            { symbol: 'え', reading: 'e', meaningVi: 'như "ê" nhẹ gọn', tipVi: 'Giống hình người đang bước đi', speakText: 'え' },
            { symbol: 'お', reading: 'o', meaningVi: 'như "ô" tròn gọn', tipVi: 'Có thêm 1 chấm nhỏ bên phải', speakText: 'お' },
          ],
        },
        {
          badgeVi: 'Từ 1 chữ lên 2 chữ 2/2',
          titleVi: 'Ghép 2 chữ Hiragana = Đọc ngay 4 từ tiếng Nhật thật!',
          summaryVi:
            'Giống hệt ghép chữ từng bậc bên tiếng Trung: chỉ cần ghép 2 nguyên âm vừa học là bạn đã đọc được ngay 4 từ đời sống:',
          formulaVi: 'あ + い = あい (tình yêu)  ·  い + え = いえ (ngôi nhà)  ·  う + え = うえ (phía trên)  ·  あ + お = あお (xanh dương)',
          cards: [
            { symbol: 'あ + い → あい', reading: 'ai', meaningVi: 'tình yêu', tipVi: 'Đọc nối 2 nhịp đều: a-i', speakText: 'あい' },
            { symbol: 'い + え → いえ', reading: 'ie', meaningVi: 'ngôi nhà', tipVi: 'い (i) + え (e) → i-ê', speakText: 'いえ' },
            { symbol: 'う + え → うえ', reading: 'ue', meaningVi: 'phía trên', tipVi: 'う (u) + え (e) → u-ê', speakText: 'うえ' },
            { symbol: 'あ + お → あお', reading: 'ao', meaningVi: 'màu xanh dương', tipVi: 'あ (a) + お (o) → a-ô', speakText: 'あお' },
          ],
          calloutVi:
            'Mẹo nhớ nhanh: Tiếng Nhật đọc đều từng nhịp chữ cái — thấy chữ nào đọc đúng chữ đó, không nuốt âm như tiếng Anh!',
        },
      ],
      questions: [
        {
          id: 'ja-f0-1-q1',
          kind: 'sound-listen',
          badgeVi: 'Nhận mặt 1 chữ · Nguyên âm',
          promptVi: 'Nghe âm đọc và chọn đúng chữ Hiragana tương ứng:',
          speakText: 'あ',
          options: [
            { label: 'あ', sub: 'a', value: 'あ' },
            { label: 'い', sub: 'i', value: 'い' },
            { label: 'う', sub: 'u', value: 'う' },
            { label: 'お', sub: 'o', value: 'お' },
          ],
          answer: 'あ',
          explainVi: 'Chữ あ đọc là "a" (gọn, rõ).',
        },
        {
          id: 'ja-f0-1-q2',
          kind: 'sound-listen',
          badgeVi: 'Nhận mặt 1 chữ · Nguyên âm',
          promptVi: 'Nghe âm đọc và chọn đúng chữ Hiragana tương ứng:',
          speakText: 'い',
          options: [
            { label: 'い', sub: 'i', value: 'い' },
            { label: 'あ', sub: 'a', value: 'あ' },
            { label: 'え', sub: 'e', value: 'え' },
            { label: 'お', sub: 'o', value: 'お' },
          ],
          answer: 'い',
          explainVi: 'Chữ い gồm 2 nét song song, đọc là "i".',
        },
        {
          id: 'ja-f0-1-q3',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ 2 chữ · Hiragana',
          promptVi: 'Ghép 2 chữ Hiragana để tạo từ "あい" (ai — tình yêu):',
          displaySub: 'a + i → ai (tình yêu)',
          speakText: 'あい',
          buildTiles: [
            { text: 'あ', sub: 'a' },
            { text: 'い', sub: 'i' },
            { text: 'う', sub: 'u' },
            { text: 'お', sub: 'o' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'あい',
          answer: 'あい',
          explainVi: 'あ (a) + い (i) = あい (ai — tình yêu).',
        },
        {
          id: 'ja-f0-1-q4',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ 2 chữ · Hiragana',
          promptVi: 'Ghép 2 chữ Hiragana để tạo từ "いえ" (ie — ngôi nhà):',
          displaySub: 'i + e → ie (ngôi nhà)',
          speakText: 'いえ',
          buildTiles: [
            { text: 'い', sub: 'i' },
            { text: 'え', sub: 'e' },
            { text: 'あ', sub: 'a' },
            { text: 'お', sub: 'o' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'いえ',
          answer: 'いえ',
          explainVi: 'い (i) + え (e) = いえ (ie — ngôi nhà).',
        },
        {
          id: 'ja-f0-1-q5',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ 2 chữ · Hiragana',
          promptVi: 'Ghép 2 chữ Hiragana để tạo từ "うえ" (ue — phía trên):',
          displaySub: 'u + e → ue (phía trên)',
          speakText: 'うえ',
          buildTiles: [
            { text: 'う', sub: 'u' },
            { text: 'え', sub: 'e' },
            { text: 'い', sub: 'i' },
            { text: 'あ', sub: 'a' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'うえ',
          answer: 'うえ',
          explainVi: 'う (u) + え (e) = うえ (ue — phía trên).',
        },
        {
          id: 'ja-f0-1-q6',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp củng cố',
          promptVi: 'Nối 4 chữ Hiragana với âm đọc đúng:',
          pairs: [
            { id: 'ja-a', left: 'あ', right: 'a', speakText: 'あ' },
            { id: 'ja-i', left: 'い', right: 'i', speakText: 'い' },
            { id: 'ja-u', left: 'う', right: 'u', speakText: 'う' },
            { id: 'ja-e', left: 'え', right: 'e (ê nhẹ)', speakText: 'え' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Bạn đã thuộc 5 nguyên âm gốc và ghép được 4 từ 2 chữ đầu tiên của tiếng Nhật!',
        },
      ],
    },
    {
      id: 'ja-f0-2',
      lessonNum: 2,
      lang: 'ja',
      titleVi: 'Ghép phụ âm Hiragana (Hàng か・さ・た・な) thành từ 2 chữ',
      shortLabelVi: 'Hàng か・さ・た・な & ghép từ',
      subtitleVi: 'Cách bảng 50 âm ghép phụ âm + 5 nguyên âm và tự đọc すし (sushi), ねこ (mèo), いぬ (chó)',
      durationMin: 4,
      slides: [
        {
          badgeVi: 'Quy luật bảng 50 âm 1/2',
          titleVi: 'Cứ lấy 1 Phụ âm × 5 Nguyên âm (a-i-u-e-o) là ra nguyên 1 hàng!',
          summaryVi:
            'Bảng Hiragana cực kỳ có quy luật: chỉ có vài chữ biến âm nhẹ cần nhớ là し (shi), ち (chi), つ (tsu). Bấm nghe các chữ hay gặp nhất:',
          cards: [
            { symbol: 'か・き・く・け・こ', reading: 'ka · ki · ku · ke · ko', meaningVi: 'Hàng K', tipVi: 'Đều đặn đúng công thức k + a/i/u/e/o', speakText: 'かきくけこ' },
            { symbol: 'さ・し・す・せ・そ', reading: 'sa · shi · su · se · so', meaningVi: 'Hàng S', tipVi: 'Chú ý: し đọc là "shi" (không đọc "si")!', speakText: 'さしすせそ' },
            { symbol: 'た・ち・つ・て・と', reading: 'ta · chi · tsu · te · to', meaningVi: 'Hàng T', tipVi: 'Chú ý: ち = "chi", つ = "tsu"!', speakText: 'たちつてと' },
            { symbol: 'な・に・ぬ・ね・の', reading: 'na · ni · nu · ne · no', meaningVi: 'Hàng N', tipVi: 'Chữ の (no) nghĩa là "của" cực hay gặp!', speakText: 'なにぬねの' },
          ],
        },
        {
          badgeVi: 'Đọc ngay từ thật 2/2',
          titleVi: 'Ghép 2 chữ Hiragana = Đọc ngay từ vựng đời sống!',
          summaryVi: 'Chạm từng thẻ để nghe và thấy mình đã bắt đầu đọc được tiếng Nhật thật sự:',
          cards: [
            { symbol: 'すし', reading: 'su + shi', meaningVi: 'món sushi', tipVi: 'す (su) + し (shi)', speakText: 'すし' },
            { symbol: 'ねこ', reading: 'ne + ko', meaningVi: 'con mèo', tipVi: 'ね (ne) + こ (ko)', speakText: 'ねこ' },
            { symbol: 'いぬ', reading: 'i + nu', meaningVi: 'con chó', tipVi: 'い (i) + ぬ (nu)', speakText: 'いぬ' },
            { symbol: 'かさ', reading: 'ka + sa', meaningVi: 'cái ô / dù', tipVi: 'か (ka) + さ (sa)', speakText: 'かさ' },
          ],
        },
      ],
      questions: [
        {
          id: 'ja-f0-2-q1',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ Hiragana',
          promptVi: 'Nghe từ "すし" (sushi) và chạm 2 chữ Hiragana theo đúng thứ tự:',
          displaySub: 'su + shi = sushi',
          speakText: 'すし',
          buildTiles: [
            { text: 'す', sub: 'su' },
            { text: 'し', sub: 'shi' },
            { text: 'さ', sub: 'sa' },
            { text: 'こ', sub: 'ko' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'すし',
          answer: 'すし',
          explainVi: 'Chuẩn xác! す (su) + し (shi) = すし (sushi)!',
        },
        {
          id: 'ja-f0-2-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ Hiragana',
          promptVi: 'Nghe từ "ねこ" (neko — con mèo) rồi ghép đúng 2 chữ:',
          displaySub: 'ne + ko = con mèo',
          speakText: 'ねこ',
          buildTiles: [
            { text: 'ね', sub: 'ne' },
            { text: 'こ', sub: 'ko' },
            { text: 'ぬ', sub: 'nu' },
            { text: 'か', sub: 'ka' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'ねこ',
          answer: 'ねこ',
          explainVi: 'Rất tốt! ね (ne) + こ (ko) = ねこ (con mèo).',
        },
        {
          id: 'ja-f0-2-q3',
          kind: 'concept-pick',
          badgeVi: 'Chữ đặc biệt hàng T',
          promptVi: 'Hai chữ ち và つ thuộc hàng T có cách đọc đặc biệt nào?',
          displayBig: 'ち · つ',
          speakText: 'ちつ',
          options: [
            { label: 'ち đọc là "chi" · つ đọc là "tsu"', sub: 'Không đọc "ti / tu"', value: 'chi-tsu' },
            { label: 'ち đọc là "ti" · つ đọc là "tu"', sub: 'Ghép t + i / u theo kiểu thẳng', value: 'ti-tu' },
            { label: 'ち đọc là "si" · つ đọc là "su"', sub: 'Đọc giống hàng S', value: 'si-su' },
          ],
          answer: 'chi-tsu',
          explainVi: 'Đúng rồi! Trong tiếng Nhật chuẩn không có âm "ti / tu" thuần mà đọc thành ち (chi) và つ (tsu).',
        },
        {
          id: 'ja-f0-2-q4',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ Hiragana',
          promptVi: 'Ghép 2 chữ tạo từ "いぬ" (inu — con chó):',
          displaySub: 'i + nu = con chó',
          speakText: 'いぬ',
          buildTiles: [
            { text: 'い', sub: 'i' },
            { text: 'ぬ', sub: 'nu' },
            { text: 'ね', sub: 'ne' },
            { text: 'あ', sub: 'a' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'いぬ',
          answer: 'いぬ',
          explainVi: 'Chính xác! い (i) + ぬ (nu) = いぬ (con chó).',
        },
        {
          id: 'ja-f0-2-q5',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp củng cố',
          promptVi: 'Nối 4 từ Hiragana 2 chữ với nghĩa tiếng Việt đúng:',
          pairs: [
            { id: 'j2-1', left: 'すし', leftSub: 'sushi', right: 'Món sushi', speakText: 'すし' },
            { id: 'j2-2', left: 'ねこ', leftSub: 'neko', right: 'Con mèo', speakText: 'ねこ' },
            { id: 'j2-3', left: 'いぬ', leftSub: 'inu', right: 'Con chó', speakText: 'いぬ' },
            { id: 'j2-4', left: 'かさ', leftSub: 'kasa', right: 'Cái ô / dù', speakText: 'かさ' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Tuyệt vời! Bạn đã tự đọc và ghép được 4 từ tiếng Nhật hoàn toàn bằng Hiragana!',
        },
      ],
    },
    {
      id: 'ja-f0-3',
      lessonNum: 3,
      lang: 'ja',
      titleVi: 'Âm đục (゛), Âm bán đục (゜), Âm ngắt (っ) & Trợ từ は',
      shortLabelVi: 'Âm đục ゛ · Âm ngắt っ · は',
      subtitleVi: 'Giải mã dấu hai phẩy trên đầu chữ Nhật và lý do こんにちは kết thúc bằng は đọc là "wa"',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Biến âm thông minh 1/2',
          titleVi: 'Chỉ cần thêm dấu ゛ (ten-ten) hoặc ゜ (maru) là đổi âm!',
          summaryVi:
            'Bạn không cần học thêm chữ mới! Chỉ cần gắn 2 nét nhỏ ゛ (âm đục) hoặc vòng tròn ゜ (âm bán đục) vào góc trên bên phải chữ có sẵn:',
          formulaVi: 'K (か) + ゛ → G (が)  ·  S (さ) + ゛ → Z (ざ)  ·  T (た) + ゛ → D (だ)  ·  H (は) + ゛/゜ → B (ば) / P (ぱ)',
          cards: [
            { symbol: 'か → が', reading: 'ka → ga', meaningVi: 'ありがとう (arigatou)', tipVi: 'Chữ が trong ありがとう = cảm ơn!', speakText: 'ありがとう' },
            { symbol: 'す → ず', reading: 'su → zu', meaningVi: 'みず (mizu = nước)', tipVi: 'み (mi) + ず (zu) = nước lọc', speakText: 'みず' },
            { symbol: 'は → ば / ぱ', reading: 'ha → ba / pa', meaningVi: 'こんばんは (chào buổi tối)', tipVi: '゛ thành ba, ゜ thành pa', speakText: 'こんばんは' },
            { symbol: 'っ (nhỏ)', reading: 'Âm ngắt nghỉ 1 nhịp', meaningVi: 'きって (kitte = con tem)', tipVi: 'Thấy chữ っ viết NHỎ → ngắt nhẹ 1 nhịp trước phụ âm sau!', speakText: 'きって' },
          ],
        },
        {
          badgeVi: 'Quy tắc sống còn Unit 1 2/2',
          titleVi: 'Trợ từ は viết "ha" nhưng đọc là "wa" · Trường âm kéo dài',
          summaryVi:
            'Hiểu ngay 2 quy tắc này để khi vào Chủ đề 1 không bị bối rối trước こんにちは và おはよう:',
          cards: [
            { symbol: 'は → "wa"', reading: 'こんにちは (konnichiwa)', meaningVi: 'xin chào (ban ngày)', tipVi: 'Khi làm trợ từ hoặc cuối câu chào, は đọc là "wa"!', speakText: 'こんにちは' },
            { symbol: 'おう → "ō"', reading: 'おはよう (ohayō)', meaningVi: 'chào buổi sáng', tipVi: 'Chữ う đứng sau hàng O sẽ kéo dài âm ô (trường âm)!', speakText: 'おはよう' },
          ],
        },
      ],
      questions: [
        {
          id: 'ja-f0-3-q1',
          kind: 'concept-pick',
          badgeVi: 'Quy tắc dấu âm đục ゛',
          promptVi: 'Thêm dấu 2 phẩy ゛ (Dakuten) vào chữ か (ka) sẽ tạo thành chữ が đọc là gì?',
          displayBig: 'か + ゛ = が',
          speakText: 'が',
          options: [
            { label: 'ga (như trong ありがとう — cảm ơn)', sub: 'K + ゛ → G', value: 'ga' },
            { label: 'pa', sub: 'H + ゜ → P', value: 'pa' },
            { label: 'za', sub: 'S + ゛ → Z', value: 'za' },
          ],
          answer: 'ga',
          explainVi: 'Chuẩn xác! Hàng K thêm ゛ đổi thành hàng G: か→が (ga), き→ぎ (gi), く→ぐ (gu)...',
        },
        {
          id: 'ja-f0-3-q2',
          kind: 'concept-pick',
          badgeVi: 'Trợ từ đặc biệt は',
          promptVi: 'Trong câu "わたし は がくせい です" và lời chào "こんにちは", chữ は đọc là gì?',
          displayBig: 'わたし は …',
          speakText: 'こんにちは',
          options: [
            { label: 'Đọc là "wa"', sub: 'Khi là trợ từ chủ đề / lời chào', value: 'wa' },
            { label: 'Đọc là "ha"', sub: 'Chỉ dùng khi ở trong từ bình thường', value: 'ha' },
            { label: 'Đọc là "ba"', sub: 'Phải có dấu ゛ (ば) mới đọc ba', value: 'ba' },
          ],
          answer: 'wa',
          explainVi: 'Chính xác! Đây là quy tắc quan trọng bậc nhất của tiếng Nhật sơ cấp.',
        },
        {
          id: 'ja-f0-3-q3',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ có âm đục',
          promptVi: 'Nghe từ "みず" (mizu — nước lọc) và ghép 2 chữ đúng:',
          displaySub: 'mi + zu = nước',
          speakText: 'みず',
          buildTiles: [
            { text: 'み', sub: 'mi' },
            { text: 'ず', sub: 'zu (す+゛)' },
            { text: 'す', sub: 'su' },
            { text: 'か', sub: 'ka' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'みず',
          answer: 'みず',
          explainVi: 'Đúng rồi! み (mi) + ず (zu) = みず (nước).',
        },
        {
          id: 'ja-f0-3-q4',
          kind: 'concept-pick',
          badgeVi: 'Âm ngắt っ nhỏ',
          promptVi: 'Chữ "っ" viết nhỏ hơn bình thường (như trong きって kitte) báo hiệu điều gì khi phát âm?',
          displayBig: 'きって (ki-tte)',
          speakText: 'きって',
          options: [
            { label: 'Ngắt nhẹ 1 nhịp rồi nhấn mạnh phụ âm phía sau', sub: 'Gấp đôi phụ âm trong Romaji (tt)', value: 'pause' },
            { label: 'Đọc bình thường là "tsu"', sub: 'Chỉ khi viết to つ mới đọc tsu', value: 'tsu' },
            { label: 'Bỏ qua không đọc chữ phía sau', sub: 'Lược bỏ âm tiết đứng sau', value: 'skip' },
          ],
          answer: 'pause',
          explainVi: 'Chuẩn xác! Chữ っ nhỏ tạo 1 nhịp dừng rất đặc trưng của tiếng Nhật.',
        },
        {
          id: 'ja-f0-3-q5',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp củng cố',
          promptVi: 'Nối 4 ký hiệu/từ với quy tắc tương ứng:',
          pairs: [
            { id: 'j3-1', left: 'が', leftSub: 'か + ゛', right: 'Âm đục "ga"', speakText: 'が' },
            { id: 'j3-2', left: 'ぱ', leftSub: 'は + ゜', right: 'Âm bán đục "pa"', speakText: 'ぱ' },
            { id: 'j3-3', left: 'みず', leftSub: 'mizu', right: 'Nước lọc', speakText: 'みず' },
            { id: 'j3-4', left: 'こんにちは', leftSub: 'は → wa', right: 'Xin chào (ban ngày)', speakText: 'こんにちは' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Xuất sắc! Bạn đã nắm gọn hệ thống biến âm Hiragana.',
        },
      ],
    },
    {
      id: 'ja-f0-4',
      lessonNum: 4,
      lang: 'ja',
      titleVi: 'Làm quen Katakana (Từ mượn) & Mẹo Kanji Hán–Việt',
      shortLabelVi: 'Katakana & Cầu nối Kanji',
      subtitleVi: 'Đọc ngay thực đơn tiếng Nhật (コーヒー, ラーメン, パン) & tận dụng siêu năng lực Hán–Việt',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Katakana siêu thực dụng 1/2',
          titleVi: 'Đọc ngay biển hiệu & thực đơn Nhật Bản bằng Katakana',
          summaryVi:
            'Trong Katakana, dấu gạch ngang "ー" rất dễ nhận biết: nó chỉ đơn giản là KÉO DÀI nguyên âm ngay trước nó ra gấp đôi!',
          cards: [
            { symbol: 'コーヒー', reading: 'kōhī', meaningVi: 'cà phê (coffee)', tipVi: 'Dấu ー kéo dài âm ô và âm i', speakText: 'コーヒー' },
            { symbol: 'ラーメン', reading: 'rāmen', meaningVi: 'mì Ramen', tipVi: 'ラ(ra) + ー + メ(me) + ン(n)', speakText: 'ラーメン' },
            { symbol: 'パン', reading: 'pan', meaningVi: 'bánh mì', tipVi: 'パ(pa) + ン(n) — mượn từ tiếng Bồ Đào Nha', speakText: 'パン' },
            { symbol: 'ベトナム', reading: 'Betonamu', meaningVi: 'Việt Nam', tipVi: 'ベ(be) ト(to) ナ(na) ム(mu)', speakText: 'ベトナム' },
          ],
        },
        {
          badgeVi: 'Siêu năng lực của người Việt 2/2',
          titleVi: 'Cách học Kanji nhàn gấp 3 lần nhờ âm Hán–Việt & Furigana',
          summaryVi:
            'Người phương Tây phải học vẹt từng chữ Kanji, còn người Việt nhìn là đoán ra nghĩa ngay nhờ âm Hán–Việt — và ở Yubao, người mới luôn có chữ nhỏ Furigana trên đầu hỗ trợ đọc:',
          cards: [
            { symbol: '日本', reading: 'にほん · Hán–Việt: Nhật Bản', meaningVi: 'Nước Nhật Bản', tipVi: '日 (Nhật) + 本 (Bản)', speakText: 'にほん' },
            { symbol: '学生', reading: 'がくせい · Hán–Việt: Học Sinh', meaningVi: 'Học sinh / sinh viên', tipVi: '学 (Học) + 生 (Sinh)', speakText: 'がくせい' },
            { symbol: '先生', reading: 'せんせい · Hán–Việt: Tiên Sinh', meaningVi: 'Thầy cô giáo', tipVi: '先 (Tiên) + 生 (Sinh)', speakText: 'せんせい' },
            { symbol: '水', reading: 'みず · Hán–Việt: Thủy', meaningVi: 'Nước', tipVi: '1 chữ đơn giản chỉ nước!', speakText: 'みず' },
          ],
        },
      ],
      questions: [
        {
          id: 'ja-f0-4-q1',
          kind: 'concept-pick',
          badgeVi: 'Dấu trường âm Katakana',
          promptVi: 'Trong từ Katakana "コーヒー" (kōhī — cà phê) và "ラーメン" (rāmen), dấu gạch ngang "ー" có tác dụng gì?',
          displayBig: 'コーヒー · ラーメン',
          speakText: 'コーヒー',
          options: [
            { label: 'Kéo dài nguyên âm đứng ngay trước nó', sub: 'ko-o-hi-i, ra-a-me-n', value: 'lengthen' },
            { label: 'Là dấu trừ hoặc dấu gạch nối giữa 2 từ', sub: 'Chỉ dùng để tách từ', value: 'hyphen' },
            { label: 'Đọc là chữ "i"', sub: 'Đọc thêm 1 âm "i" ngắn', value: 'letter-i' },
          ],
          answer: 'lengthen',
          explainVi: 'Chuẩn xác! Trong Katakana, hễ thấy "ー" là kéo dài nguyên âm ngay trước đó ra 2 phách.',
        },
        {
          id: 'ja-f0-4-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép từ Katakana',
          promptVi: 'Nghe từ "パン" (pan — bánh mì) và ghép 2 mảnh Katakana:',
          displaySub: 'pa + n = bánh mì',
          speakText: 'パン',
          buildTiles: [
            { text: 'パ', sub: 'pa' },
            { text: 'ン', sub: 'n' },
            { text: 'ラ', sub: 'ra' },
            { text: 'コ', sub: 'ko' },
          ],
          buildSlotsCount: 2,
          buildJoiner: '',
          buildResultPreview: 'パン',
          answer: 'パン',
          explainVi: 'Quá chuẩn! パ (pa) + ン (n) = パン (bánh mì).',
        },
        {
          id: 'ja-f0-4-q3',
          kind: 'sound-listen',
          badgeVi: 'Nghe thực đơn Katakana',
          promptVi: 'Nghe phát âm món ăn nổi tiếng và chọn đúng chữ Katakana:',
          speakText: 'ラーメン',
          options: [
            { label: 'ラーメン (rāmen)', sub: 'Mì Ramen', value: 'ramen' },
            { label: 'コーヒー (kōhī)', sub: 'Cà phê', value: 'coffee' },
            { label: 'パン (pan)', sub: 'Bánh mì', value: 'pan' },
            { label: 'ベトナム (Betonamu)', sub: 'Việt Nam', value: 'vn' },
          ],
          answer: 'ramen',
          explainVi: 'Đúng rồi! ラーメン đọc là rāmen (mì Ramen).',
        },
        {
          id: 'ja-f0-4-q4',
          kind: 'match-pairs',
          badgeVi: 'Tốt nghiệp Chặng 0 Tiếng Nhật',
          promptVi: 'Ghép 4 từ Katakana & Kanji Hán–Việt để mở khóa Chủ đề 1 JLPT N5:',
          pairs: [
            { id: 'j4-1', left: 'ベトナム', leftSub: 'Betonamu', right: 'Việt Nam', speakText: 'ベトナム' },
            { id: 'j4-2', left: 'コーヒー', leftSub: 'kōhī', right: 'Cà phê', speakText: 'コーヒー' },
            { id: 'j4-3', left: '学生', leftSub: 'Học Sinh · がくせい', right: 'Học sinh / sinh viên', speakText: 'がくせい' },
            { id: 'j4-4', left: '先生', leftSub: 'Tiên Sinh · せんせい', right: 'Thầy cô giáo', speakText: 'せんせい' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Chúc mừng bạn hoàn thành Chặng 0 Tiếng Nhật! Giờ vào Chủ đề 1 JLPT N5 sẽ cực kỳ nhẹ nhàng!',
        },
      ],
    },
  ],
};

// =========================================================================
// 3. TIẾNG ANH — CHẶNG 0: NHẬP MÔN PHÁT ÂM, ĐÁNH VẦN & 44 ÂM IPA
// =========================================================================
const EN_FOUNDATION: FoundationCourseMeta = {
  lang: 'en',
  stageTitleVi: 'Chặng 0 · Nhập môn Tiếng Anh từ 1 từ → 2 từ → 3 từ',
  stageSubtitleVi: 'Làm chủ phát âm cơ bản và ghép dần từ 1 từ đơn → cụm 2 từ → câu 3–4 từ giao tiếp trước khi vào CEFR A1',
  skipLabelVi: 'Tôi đã biết cơ bản — Bỏ qua Chặng 0',
  afterStageHref: '#/en/lesson/1/1',
  afterStageLabelVi: 'Vào Chủ đề 1 · CEFR A1 →',
  lessons: [
    {
      id: 'en-f0-1',
      lessonNum: 1,
      lang: 'en',
      titleVi: 'Bậc 1: 6 Từ đơn cốt lõi & Cách đọc chuẩn ngay từ đầu',
      shortLabelVi: 'Bậc 1 · 6 từ đơn cốt lõi',
      subtitleVi: 'Nghe, nhớ mặt chữ và phát âm chuẩn 6 từ đơn dùng nhiều nhất mỗi ngày (hello, yes, no, good, water, coffee)',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Bắt đầu từ 1 từ đơn 1/2',
          titleVi: '6 Từ đơn cơ bản nhất — Chạm từng thẻ để nghe và đọc theo',
          summaryVi:
            'Tiếng Anh viết một đằng đọc một nẻo, nên ta luôn học từng từ đơn kèm âm thanh thật + trọng âm (dấu ˈ đứng trước âm nhấn mạnh):',
          formulaVi: 'Mẹo đầu tiên: Luôn đọc rõ trọng âm (IN HOA) và bật nhẹ âm cuối!',
          cards: [
            { symbol: 'hello', reading: '/həˈloʊ/', meaningVi: 'xin chào', tipVi: 'Nhấn âm 2: hơ-LÂU (không đọc "hé lô")', speakText: 'hello' },
            { symbol: 'good', reading: '/ɡʊd/', meaningVi: 'tốt / khỏe', tipVi: 'Bật nhẹ âm /d/ ở cuối', speakText: 'good' },
            { symbol: 'yes', reading: '/jes/', meaningVi: 'vâng / có', tipVi: 'Xì nhẹ âm /s/ ở cuối', speakText: 'yes' },
            { symbol: 'no', reading: '/noʊ/', meaningVi: 'không', tipVi: 'Tròn môi nhẹ cuối âm "nâu"', speakText: 'no' },
            { symbol: 'water', reading: '/ˈwɔːtər/', meaningVi: 'nước lọc', tipVi: 'Nhấn âm 1: OÓ-tờ', speakText: 'water' },
            { symbol: 'coffee', reading: '/ˈkɔːfi/', meaningVi: 'cà phê', tipVi: 'Nhấn âm 1: COÓ-phi', speakText: 'coffee' },
          ],
        },
        {
          badgeVi: '2 Quy tắc vàng khi đọc từ 2/2',
          titleVi: 'Trọng âm & Âm cuối: Chỉ cần nhớ 2 điểm này là nói tự nhiên ngay',
          summaryVi:
            'Khác tiếng Việt đọc đều nhau từng tiếng, tiếng Anh nhấn rõ 1 âm chính và bật nhẹ phụ âm cuối để phân biệt nghĩa:',
          formulaVi: 'like (/k/) ≠ light (/t/) ≠ life (/f/)  ·  ship (/ɪ/ ngắn) ≠ sheep (/iː/ dài)',
          cards: [
            { symbol: 'like', reading: '/laɪk/', meaningVi: 'thích', tipVi: 'Bật nhẹ âm /k/ ở cuối', speakText: 'like' },
            { symbol: 'thank', reading: '/θæŋk/', meaningVi: 'cảm ơn', tipVi: 'Đặt đầu lưỡi giữa 2 răng thổi gió nhẹ', speakText: 'thank' },
            { symbol: 'ship vs sheep', reading: '/ʃɪp/ · /ʃiːp/', meaningVi: 'con tàu vs con cừu', tipVi: 'ship đọc gọn ngắn; sheep kéo dài âm "i"', speakText: 'ship, sheep' },
            { symbol: 'today', reading: '/təˈdeɪ/', meaningVi: 'hôm nay', tipVi: 'Âm đầu lướt nhẹ "tơ", nhấn âm 2 ĐÂY', speakText: 'today' },
          ],
        },
      ],
      questions: [
        {
          id: 'en-f0-1-q1',
          kind: 'sound-listen',
          badgeVi: 'Nghe & nhận mặt 1 từ',
          promptVi: 'Nghe phát âm và chọn đúng từ tiếng Anh:',
          speakText: 'hello',
          options: [
            { label: 'hello', sub: 'xin chào · /həˈloʊ/', value: 'hello' },
            { label: 'water', sub: 'nước · /ˈwɔːtər/', value: 'water' },
            { label: 'coffee', sub: 'cà phê · /ˈkɔːfi/', value: 'coffee' },
            { label: 'good', sub: 'tốt · /ɡʊd/', value: 'good' },
          ],
          answer: 'hello',
          explainVi: '"hello" (/həˈloʊ/ — hơ-LÂU) nghĩa là xin chào.',
        },
        {
          id: 'en-f0-1-q2',
          kind: 'sound-listen',
          badgeVi: 'Nghe & nhận mặt 1 từ',
          promptVi: 'Nghe phát âm và chọn đúng từ tiếng Anh:',
          speakText: 'coffee',
          options: [
            { label: 'coffee', sub: 'cà phê · /ˈkɔːfi/', value: 'coffee' },
            { label: 'water', sub: 'nước · /ˈwɔːtər/', value: 'water' },
            { label: 'today', sub: 'hôm nay · /təˈdeɪ/', value: 'today' },
            { label: 'like', sub: 'thích · /laɪk/', value: 'like' },
          ],
          answer: 'coffee',
          explainVi: '"coffee" (/ˈkɔːfi/ — COÓ-phi) nghĩa là cà phê.',
        },
        {
          id: 'en-f0-1-q3',
          kind: 'sound-listen',
          badgeVi: 'Luyện tai · Âm ngắn vs dài',
          promptVi: 'Nghe kỹ độ dài nguyên âm và chọn đúng từ:',
          speakText: 'sheep',
          options: [
            { label: 'sheep /ʃiːp/', sub: 'con cừu (/iː/ kéo dài)', value: 'sheep' },
            { label: 'ship /ʃɪp/', sub: 'con tàu (/ɪ/ ngắn gọn)', value: 'ship' },
            { label: 'shop /ʃɑːp/', sub: 'cửa hàng (/ɑː/)', value: 'shop' },
          ],
          answer: 'sheep',
          explainVi: '"sheep" dùng nguyên âm dài /iː/, kéo dài rõ hơn "ship" (/ɪ/).',
        },
        {
          id: 'en-f0-1-q4',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp 4 từ đơn',
          promptVi: 'Nối 4 từ tiếng Anh đơn với nghĩa tiếng Việt đúng:',
          pairs: [
            { id: 'e1-1', left: 'hello', leftSub: '/həˈloʊ/', right: 'xin chào', speakText: 'hello' },
            { id: 'e1-2', left: 'water', leftSub: '/ˈwɔːtər/', right: 'nước lọc', speakText: 'water' },
            { id: 'e1-3', left: 'coffee', leftSub: '/ˈkɔːfi/', right: 'cà phê', speakText: 'coffee' },
            { id: 'e1-4', left: 'good', leftSub: '/ɡʊd/', right: 'tốt / khỏe', speakText: 'good' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Bạn đã nắm chắc 6 từ đơn nền tảng đầu tiên của tiếng Anh!',
        },
      ],
    },
    {
      id: 'en-f0-2',
      lessonNum: 2,
      lang: 'en',
      titleVi: 'Bậc 2: Ghép 2 từ thành cụm giao tiếp dùng ngay',
      shortLabelVi: 'Bậc 2 · Ghép cụm 2 từ',
      subtitleVi: 'Ghép 2 từ đơn thành 4 cụm cửa miệng nói được ngay: Good morning, Thank you, Excuse me, Good night',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Từ 1 từ lên cụm 2 từ 1/1',
          titleVi: 'Chỉ ghép 2 từ đơn = Nói ngay 4 câu giao tiếp lịch sự!',
          summaryVi:
            'Chạm từng thẻ để nghe cách người bản xứ nối 2 từ liền mạch với nhau:',
          formulaVi: 'Good + morning  ·  Thank + you  ·  Excuse + me  ·  Good + night',
          cards: [
            { symbol: 'Good morning', reading: '/ɡʊd ˈmɔːrnɪŋ/', meaningVi: 'Chào buổi sáng', tipVi: 'Good (tốt) + morning (buổi sáng)', speakText: 'Good morning' },
            { symbol: 'Thank you', reading: '/θæŋk juː/', meaningVi: 'Cảm ơn bạn', tipVi: 'Đặt lưỡi giữa 2 răng cho "th", nối nhẹ sang "you"', speakText: 'Thank you' },
            { symbol: 'Excuse me', reading: '/ɪkˈskjuːz miː/', meaningVi: 'Xin lỗi / cho tôi hỏi nhờ', tipVi: 'Dùng khi gọi phục vụ hoặc hỏi đường', speakText: 'Excuse me' },
            { symbol: 'Good night', reading: '/ɡʊd naɪt/', meaningVi: 'Chúc ngủ ngon', tipVi: 'Nhớ bật nhẹ âm /t/ cuối chữ night', speakText: 'Good night' },
          ],
        },
      ],
      questions: [
        {
          id: 'en-f0-2-q1',
          kind: 'syllable-build',
          badgeVi: 'Ghép cụm 2 từ',
          promptVi: 'Nghe và ghép 2 từ để nói "Chào buổi sáng":',
          displaySub: 'Chào buổi sáng',
          speakText: 'Good morning',
          buildTiles: [
            { text: 'Good', sub: 'tốt' },
            { text: 'morning', sub: 'buổi sáng' },
            { text: 'night', sub: 'buổi tối' },
            { text: 'you', sub: 'bạn' },
          ],
          buildSlotsCount: 2,
          buildJoiner: ' ',
          buildResultPreview: 'Good morning',
          answer: 'Good morning',
          explainVi: 'Good + morning = Good morning (Chào buổi sáng).',
        },
        {
          id: 'en-f0-2-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép cụm 2 từ',
          promptVi: 'Nghe và ghép 2 từ để nói "Cảm ơn bạn":',
          displaySub: 'Cảm ơn bạn',
          speakText: 'Thank you',
          buildTiles: [
            { text: 'Thank', sub: 'cảm ơn' },
            { text: 'you', sub: 'bạn' },
            { text: 'me', sub: 'tôi' },
            { text: 'Good', sub: 'tốt' },
          ],
          buildSlotsCount: 2,
          buildJoiner: ' ',
          buildResultPreview: 'Thank you',
          answer: 'Thank you',
          explainVi: 'Thank + you = Thank you (Cảm ơn bạn).',
        },
        {
          id: 'en-f0-2-q3',
          kind: 'syllable-build',
          badgeVi: 'Ghép cụm 2 từ',
          promptVi: 'Nghe và ghép 2 từ để nói "Xin lỗi / cho tôi hỏi nhờ":',
          displaySub: 'Xin lỗi / cho tôi hỏi nhờ',
          speakText: 'Excuse me',
          buildTiles: [
            { text: 'Excuse', sub: 'xin phép' },
            { text: 'me', sub: 'tôi' },
            { text: 'you', sub: 'bạn' },
            { text: 'morning', sub: 'buổi sáng' },
          ],
          buildSlotsCount: 2,
          buildJoiner: ' ',
          buildResultPreview: 'Excuse me',
          answer: 'Excuse me',
          explainVi: 'Excuse + me = Excuse me (Xin lỗi / cho tôi hỏi nhờ).',
        },
        {
          id: 'en-f0-2-q4',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp 4 cụm 2 từ',
          promptVi: 'Nối 4 cụm tiếng Anh với nghĩa tiếng Việt đúng:',
          pairs: [
            { id: 'e2-1', left: 'Good morning', right: 'Chào buổi sáng', speakText: 'Good morning' },
            { id: 'e2-2', left: 'Thank you', right: 'Cảm ơn bạn', speakText: 'Thank you' },
            { id: 'e2-3', left: 'Excuse me', right: 'Xin lỗi / hỏi nhờ', speakText: 'Excuse me' },
            { id: 'e2-4', left: 'Good night', right: 'Chúc ngủ ngon', speakText: 'Good night' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Bạn đã tự ghép và nói trọn vẹn 4 cụm 2 từ giao tiếp phổ biến nhất!',
        },
      ],
    },
    {
      id: 'en-f0-3',
      lessonNum: 3,
      lang: 'en',
      titleVi: 'Bậc 3: Ghép câu 3 từ đầu tiên (Chủ ngữ + Động từ + Tân ngữ)',
      shortLabelVi: 'Bậc 3 · Ghép câu 3 từ',
      subtitleVi: 'Tự ghép câu hoàn chỉnh 3 từ: I am good, How are you?, I like coffee, See you soon',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Lên bậc câu 3 từ 1/1',
          titleVi: 'Công thức vàng câu tiếng Anh: [Tôi / Bạn] + [Động từ] + [Thông tin]',
          summaryVi:
            'Khác tiếng Việt nói "Tôi khỏe" (không cần "là"), tiếng Anh luôn có động từ ở giữa ("I am good"). Chạm từng thẻ để nghe 4 câu 3 từ mẫu:',
          formulaVi: 'I + am + good  ·  How + are + you?  ·  I + like + coffee  ·  See + you + soon',
          cards: [
            { symbol: 'I am good', reading: '/aɪ æm ɡʊd/', meaningVi: 'Tôi khỏe / Tôi ổn', tipVi: 'Nhớ có "am" giữa I và good!', speakText: 'I am good' },
            { symbol: 'How are you?', reading: '/haʊ ɑːr juː/', meaningVi: 'Bạn có khỏe không?', tipVi: 'Câu hỏi chào hỏi quen thuộc nhất', speakText: 'How are you?' },
            { symbol: 'I like coffee', reading: '/aɪ laɪk ˈkɔːfi/', meaningVi: 'Tôi thích cà phê', tipVi: 'Bật nhẹ âm /k/ ở chữ like', speakText: 'I like coffee' },
            { symbol: 'See you soon', reading: '/siː juː suːn/', meaningVi: 'Hẹn sớm gặp lại', tipVi: 'See (gặp) + you (bạn) + soon (sớm)', speakText: 'See you soon' },
          ],
        },
      ],
      questions: [
        {
          id: 'en-f0-3-q1',
          kind: 'syllable-build',
          badgeVi: 'Ghép câu 3 từ',
          promptVi: 'Nghe và ghép 3 từ thành câu "Tôi khỏe / Tôi ổn":',
          displaySub: 'Tôi khỏe (nhớ có động từ "am"!)',
          speakText: 'I am good',
          buildTiles: [
            { text: 'I', sub: 'tôi' },
            { text: 'am', sub: 'thì / là' },
            { text: 'good', sub: 'khỏe / tốt' },
            { text: 'coffee', sub: 'cà phê' },
          ],
          buildSlotsCount: 3,
          buildJoiner: ' ',
          buildResultPreview: 'I am good',
          answer: 'I am good',
          explainVi: 'I + am + good = I am good (Tôi khỏe).',
        },
        {
          id: 'en-f0-3-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép câu 3 từ',
          promptVi: 'Nghe và ghép 3 từ thành câu hỏi "Bạn có khỏe không?":',
          displaySub: 'Bạn có khỏe không?',
          speakText: 'How are you?',
          buildTiles: [
            { text: 'How', sub: 'như thế nào' },
            { text: 'are', sub: 'động từ to-be' },
            { text: 'you?', sub: 'bạn' },
            { text: 'am', sub: 'đi với I' },
          ],
          buildSlotsCount: 3,
          buildJoiner: ' ',
          buildResultPreview: 'How are you?',
          answer: 'How are you?',
          explainVi: 'How + are + you? = How are you? (Bạn có khỏe không?).',
        },
        {
          id: 'en-f0-3-q3',
          kind: 'syllable-build',
          badgeVi: 'Ghép câu 3 từ',
          promptVi: 'Nghe và ghép 3 từ thành câu "Tôi thích cà phê":',
          displaySub: 'Tôi thích cà phê',
          speakText: 'I like coffee',
          buildTiles: [
            { text: 'I', sub: 'tôi' },
            { text: 'like', sub: 'thích' },
            { text: 'coffee', sub: 'cà phê' },
            { text: 'water', sub: 'nước' },
          ],
          buildSlotsCount: 3,
          buildJoiner: ' ',
          buildResultPreview: 'I like coffee',
          answer: 'I like coffee',
          explainVi: 'I + like + coffee = I like coffee (Tôi thích cà phê).',
        },
        {
          id: 'en-f0-3-q4',
          kind: 'match-pairs',
          badgeVi: 'Ghép cặp 4 câu 3 từ',
          promptVi: 'Nối 4 câu 3 từ tiếng Anh với nghĩa tiếng Việt đúng:',
          pairs: [
            { id: 'e3-1', left: 'I am good', right: 'Tôi khỏe', speakText: 'I am good' },
            { id: 'e3-2', left: 'How are you?', right: 'Bạn có khỏe không?', speakText: 'How are you?' },
            { id: 'e3-3', left: 'I like coffee', right: 'Tôi thích cà phê', speakText: 'I like coffee' },
            { id: 'e3-4', left: 'See you soon', right: 'Hẹn sớm gặp lại', speakText: 'See you soon' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Bạn đã tự ghép được trọn vẹn các câu tiếng Anh 3 từ đầu tiên!',
        },
      ],
    },
    {
      id: 'en-f0-4',
      lessonNum: 4,
      lang: 'en',
      titleVi: 'Bậc 4: Câu giao tiếp 4 từ & Nối âm tự nhiên',
      shortLabelVi: 'Bậc 4 · Câu giao tiếp 4 từ',
      subtitleVi: 'Hoàn tất Chặng 0 với 4 câu giao tiếp thực chiến: Nice to meet you, I am from Vietnam, How much is it?, I want a coffee',
      durationMin: 3,
      slides: [
        {
          badgeVi: 'Giao tiếp thực chiến 4 từ 1/1',
          titleVi: '4 Câu 4 từ dùng ngay khi gặp người nước ngoài hoặc đi du lịch',
          summaryVi:
            'Khi nói nhanh, người bản xứ nối phụ âm cuối sang nguyên âm đầu (ví dụ "is it" đọc nối thành "i-zit"). Chạm từng câu để nghe chuẩn:',
          formulaVi: 'Nice to meet you  ·  I am from Vietnam  ·  How much is it?  ·  I want a coffee',
          cards: [
            { symbol: 'Nice to meet you', reading: '/naɪs tə miːt juː/', meaningVi: 'Rất vui được gặp bạn', tipVi: 'Bật nhẹ /s/ ở nice và /t/ ở meet', speakText: 'Nice to meet you' },
            { symbol: 'I am from Vietnam', reading: '/aɪ æm frʌm ˌvjetˈnæm/', meaningVi: 'Tôi đến từ Việt Nam', tipVi: 'Câu giới thiệu quê hương cực chuẩn', speakText: 'I am from Vietnam' },
            { symbol: 'How much is it?', reading: '/haʊ mʌtʃ ɪz ɪt/', meaningVi: 'Cái này bao nhiêu tiền?', tipVi: 'Nối âm "is it" đọc liền như "i-zit"', speakText: 'How much is it?' },
            { symbol: 'I want a coffee', reading: '/aɪ wɑːnt ə ˈkɔːfi/', meaningVi: 'Tôi muốn một ly cà phê', tipVi: 'Nối "want a" đọc mượt như "OÁN-nơ"', speakText: 'I want a coffee' },
          ],
        },
      ],
      questions: [
        {
          id: 'en-f0-4-q1',
          kind: 'syllable-build',
          badgeVi: 'Ghép câu 4 từ',
          promptVi: 'Nghe và ghép câu "Rất vui được gặp bạn":',
          displaySub: 'Rất vui được gặp bạn',
          speakText: 'Nice to meet you',
          buildTiles: [
            { text: 'Nice', sub: 'vui / tốt đẹp' },
            { text: 'to', sub: 'để' },
            { text: 'meet', sub: 'gặp' },
            { text: 'you', sub: 'bạn' },
          ],
          buildSlotsCount: 4,
          buildJoiner: ' ',
          buildResultPreview: 'Nice to meet you',
          answer: 'Nice to meet you',
          explainVi: 'Nice + to + meet + you = Nice to meet you (Rất vui được gặp bạn).',
        },
        {
          id: 'en-f0-4-q2',
          kind: 'syllable-build',
          badgeVi: 'Ghép câu 4 từ',
          promptVi: 'Nghe và ghép câu "Tôi đến từ Việt Nam":',
          displaySub: 'Tôi đến từ Việt Nam',
          speakText: 'I am from Vietnam',
          buildTiles: [
            { text: 'I', sub: 'tôi' },
            { text: 'am', sub: 'là' },
            { text: 'from', sub: 'đến từ' },
            { text: 'Vietnam', sub: 'Việt Nam' },
          ],
          buildSlotsCount: 4,
          buildJoiner: ' ',
          buildResultPreview: 'I am from Vietnam',
          answer: 'I am from Vietnam',
          explainVi: 'I + am + from + Vietnam = I am from Vietnam (Tôi đến từ Việt Nam).',
        },
        {
          id: 'en-f0-4-q3',
          kind: 'sound-listen',
          badgeVi: 'Nghe hiểu câu thực chiến',
          promptVi: 'Nghe câu hỏi sau và chọn đúng nghĩa tiếng Việt:',
          speakText: 'How much is it?',
          options: [
            { label: 'Cái này bao nhiêu tiền?', sub: 'How much is it?', value: 'price' },
            { label: 'Bạn tên là gì?', sub: 'What is your name?', value: 'name' },
            { label: 'Nhà ga ở đâu?', sub: 'Where is the station?', value: 'where' },
          ],
          answer: 'price',
          explainVi: '"How much is it?" dùng để hỏi giá tiền (nối âm is-it → i-zit).',
        },
        {
          id: 'en-f0-4-q4',
          kind: 'match-pairs',
          badgeVi: 'Tốt nghiệp Chặng 0 Tiếng Anh',
          promptVi: 'Nối 4 câu giao tiếp thực chiến với nghĩa đúng để mở khóa Chủ đề 1 CEFR A1:',
          pairs: [
            { id: 'e4-1', left: 'Nice to meet you', right: 'Rất vui được gặp bạn', speakText: 'Nice to meet you' },
            { id: 'e4-2', left: 'I am from Vietnam', right: 'Tôi đến từ Việt Nam', speakText: 'I am from Vietnam' },
            { id: 'e4-3', left: 'How much is it?', right: 'Cái này bao nhiêu tiền?', speakText: 'How much is it?' },
            { id: 'e4-4', left: 'I want a coffee', right: 'Tôi muốn một ly cà phê', speakText: 'I want a coffee' },
          ],
          answer: 'ALL_MATCHED',
          explainVi: 'Chúc mừng bạn tốt nghiệp Chặng 0 Tiếng Anh! Bạn đã đi trọn bậc thang 1 từ → 2 từ → 3 từ → 4 từ và sẵn sàng vào CEFR A1!',
        },
      ],
    },
  ],
};

export const FOUNDATION_COURSES: Record<ActiveLanguage, FoundationCourseMeta> = {
  zh: ZH_FOUNDATION,
  ja: JA_FOUNDATION,
  en: EN_FOUNDATION,
};

export function getFoundationCourse(lang: ActiveLanguage): FoundationCourseMeta {
  return FOUNDATION_COURSES[lang] ?? ZH_FOUNDATION;
}

export function getFoundationLesson(lang: ActiveLanguage, lessonNum: number): FoundationLesson {
  const course = getFoundationCourse(lang);
  const clamped = Math.max(1, Math.min(course.lessons.length, Math.floor(lessonNum) || 1));
  return course.lessons[clamped - 1] ?? course.lessons[0];
}
