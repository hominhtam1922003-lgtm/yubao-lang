/**
 * DT2-008: Bộ chuyển đổi & chuẩn hóa tiếng Việt cho band trẻ (4–6 và 7–11 tuổi).
 *
 * Chuẩn viết cho trẻ (theo Sổ lỗi đợt 2 · DT2-008):
 * - 1 ý 1 câu; câu hướng dẫn trong bài <= 10 từ với band 4–6, <= 14 từ với band 7–11.
 * - Cấm dùng trần thuật ngữ ngôn ngữ học / văn hành chính ở giao diện trẻ em:
 *   biến điệu, thanh nhẹ, phủ định, giới từ, bổ ngữ, trạng ngữ, to-infinitive,
 *   trợ từ, lượng từ, tính từ, động từ, danh từ, đại từ, phó từ, liên từ,
 *   khẩu ngữ, nghi vấn, hư từ, chủ ngữ, vị ngữ, tân ngữ, mệnh đề, định ngữ,
 *   ly hợp, nguyên mẫu, âm tiết, đường cao độ, chẩn đoán, Hán tự, bộ thủ, Mễ Tự Cách...
 * - Hai tầng văn bản:
 *   + Tầng 1 (`simpleVi`): câu ngắn đời thường kèm ví dụ hiển thị ngay trong bài cho trẻ.
 *   + Tầng 2 (`deeperVi`): giải thích ngữ pháp đầy đủ nằm gọn trong hộp "Tìm hiểu thêm"
 *     (dành cho band 7–11/12+ muốn xem sâu hoặc ba mẹ xem cùng con).
 * - Band `adult` giữ nguyên 100% văn bản gốc, không bị đơn giản hóa oan.
 */

import type { AgeBand } from './db';

export const CHILD_SENTENCE_MAX_WORDS: Readonly<Record<'4-6' | '7-11', number>> = {
  '4-6': 10,
  '7-11': 14,
};

/**
 * Danh sách thuật ngữ ngôn ngữ học & văn hành chính bị cấm xuất hiện trần
 * trong chuỗi hướng dẫn và giải thích hiển thị trực tiếp cho trẻ (4–6, 7–11).
 */
export const BANNED_CHILD_JARGON_LIST: readonly string[] = [
  'biến điệu',
  'thanh nhẹ',
  'phủ định',
  'giới từ',
  'bổ ngữ',
  'trạng ngữ',
  'to-infinitive',
  'trợ từ',
  'lượng từ',
  'tính từ',
  'động từ',
  'danh từ',
  'đại từ',
  'phó từ',
  'liên từ',
  'khẩu ngữ',
  'nghi vấn',
  'hư từ',
  'cấu trúc ngữ pháp',
  'đường cao độ',
  'chủ ngữ',
  'vị ngữ',
  'tân ngữ',
  'mệnh đề',
  'định ngữ',
  'ly hợp',
  'nguyên mẫu',
  'âm tiết',
  'chẩn đoán',
  'khảo sát đầu vào',
  'đồng bộ hóa',
  'điều kiện tiên quyết',
  'lộ trình cá nhân hóa',
  'hán tự',
  'mễ tự cách',
  'bộ thủ',
  'thì tiếp diễn',
  'thì hiện tại',
  'thì quá khứ',
  'thiếu asr',
  'không cập nhật năng lực',
  'ghi nhận riêng, không tính đạt lần đầu',
  'ngoại động từ',
  'số từ',
  'thể lịch sự',
  'khẳng định',
  'vô tri',
  'bổ nghĩa',
  'đối tượng chịu tác động',
  'đối tượng cảm xúc',
  'tương ứng',
  'trọng tâm',
  'củng cố',
  'thực chiến',
  'phản xạ',
  'đối chiếu',
  'chủ động',
  'bị động',
  'so sánh kép',
  'từ vựng cốt lõi',
  'tối giản gợi ý',
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BANNED_JARGON_MATCHERS: ReadonlyArray<{ term: string; rx: RegExp }> = BANNED_CHILD_JARGON_LIST.map((term) => ({
  term,
  // Sử dụng ranh giới chữ Unicode để tránh bắt nhầm 1 phần của từ khác
  rx: new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(term)}(?![\\p{L}\\p{N}])`, 'iu'),
}));

/**
 * Kiểm tra một chuỗi văn bản còn chứa thuật ngữ ngôn ngữ học / văn hành chính trần nào không.
 */
export function hasBareLinguisticJargon(text: string): string[] {
  if (!text) return [];
  const hits: string[] = [];
  for (const { term, rx } of BANNED_JARGON_MATCHERS) {
    if (rx.test(text)) hits.push(term);
  }
  return hits;
}

/**
 * Đếm số từ tiếng Việt trong 1 câu (bỏ emoji, ký tự dấu câu, ngoặc).
 */
export function countWordsVi(sentence: string): number {
  const cleaned = sentence
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[.,!?;:()[\]{}"'“”‘’«»「」『』—–·•/\\|→←↔+*=~`^<>…]+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Trả về độ dài từ lớn nhất của các câu/vế trong một chuỗi hướng dẫn.
 */
export function maxSentenceWordsVi(text: string): number {
  if (!text.trim()) return 0;
  const parts = text
    .split(/[.!?;\n—]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return countWordsVi(text);
  return Math.max(...parts.map(countWordsVi));
}

export interface ChildUiCopyRewrite {
  id: string;
  location: string;
  before: string;
  after46: string;
  after711: string;
  /** Biểu thức khớp nếu chuỗi gốc có phần động (vd tên chữ/số). */
  matchRegex?: RegExp;
  /** Hàm dựng chuỗi thay thế khi dùng matchRegex. */
  formatDynamic?: (match: RegExpMatchArray, band: '4-6' | '7-11') => string;
}

/**
 * Bảng đối chiếu đầy đủ các chuỗi hướng dẫn & phản hồi UI đã viết lại cho band trẻ (DT2-008).
 * - Mỗi câu trong `after46` <= 10 từ, 0 thuật ngữ cấm.
 * - Mỗi câu trong `after711` <= 14 từ, 0 thuật ngữ cấm.
 */
export const CHILD_UI_COPY_REWRITES: readonly ChildUiCopyRewrite[] = [
  {
    id: 'UI-01',
    location: 'DuoLessonScreen · Nghe chọn chữ',
    before: 'Nghe âm thanh và chọn đúng chữ Hán tương ứng:',
    after46: 'Nghe rồi chạm đúng chữ nhé!',
    after711: 'Nghe rồi chọn đúng chữ vừa đọc nhé!',
  },
  {
    id: 'UI-02',
    location: 'DuoLessonScreen / LangLessonScreen · Nghe chọn nghĩa',
    before: 'Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất:',
    after46: 'Nghe rồi chạm nghĩa đúng nhé!',
    after711: 'Nghe từ rồi chọn nghĩa tiếng Việt đúng nhé!',
  },
  {
    id: 'UI-03',
    location: 'DuoLessonScreen · Ghép cặp 4x2',
    before: 'Chạm từng thẻ Hán tự bên trái rồi nối đúng nghĩa tiếng Việt bên phải:',
    after46: 'Chạm chữ bên trái. Nối nghĩa bên phải!',
    after711: 'Chạm chữ bên trái rồi nối với nghĩa bên phải nhé!',
  },
  {
    id: 'UI-04',
    location: 'LangLessonScreen · Ghép cặp 4x2',
    before: 'Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng nghĩa bên phải:',
    after46: 'Chạm thẻ bên trái. Nối nghĩa bên phải!',
    after711: 'Chạm thẻ bên trái để nghe rồi nối nghĩa bên phải nhé!',
  },
  {
    id: 'UI-05',
    location: 'DuoLessonScreen · Nghe thuần chọn chữ',
    before: 'Nghe kỹ phát âm (tốc độ chuẩn hoặc chậm) và chọn đúng chữ Hán:',
    after46: 'Nghe kỹ nhé. Chạm đúng chữ vừa nghe!',
    after711: 'Nghe kỹ rồi chọn đúng chữ vừa đọc nhé!',
  },
  {
    id: 'UI-06',
    location: 'LangLessonScreen · Nghe thuần chọn từ',
    before: 'Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa nghe:',
    after46: 'Nghe kỹ nhé. Chạm đúng từ vừa nghe!',
    after711: 'Nghe kỹ rồi chọn đúng từ vừa đọc nhé!',
  },
  {
    id: 'UI-07',
    location: 'DuoLessonScreen · Ghép Lego 1 chữ lên 2-3 chữ',
    before: 'Ghép chính những chữ đơn bạn vừa học để tạo cụm tiếng Trung:',
    after46: 'Ghép các chữ vừa học thành từ nhé!',
    after711: 'Ghép các chữ vừa học thành cụm từ đúng nhé!',
  },
  {
    id: 'UI-08',
    location: 'DuoLessonScreen · Nghĩa Việt chọn từ Trung',
    before: 'Chọn từ tiếng Trung đúng với nghĩa tiếng Việt sau:',
    after46: 'Chạm từ tiếng Trung đúng nghĩa nhé!',
    after711: 'Chọn từ tiếng Trung đúng với nghĩa bên dưới nhé!',
  },
  {
    id: 'UI-09',
    location: 'DuoLessonScreen · Nghe câu xếp thẻ',
    before: 'Nghe câu tiếng Trung rồi chạm thẻ ghép lại đúng câu vừa nghe:',
    after46: 'Nghe câu rồi chạm thẻ ghép lại nhé!',
    after711: 'Nghe câu mẫu rồi chạm thẻ ghép lại cho đúng nhé!',
  },
  {
    id: 'UI-10',
    location: 'LangLessonScreen · Nghe câu xếp thẻ',
    before: 'Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đúng câu vừa nghe:',
    after46: 'Nghe câu rồi chạm thẻ ghép lại nhé!',
    after711: 'Nghe câu mẫu rồi chạm từng thẻ để ghép lại nhé!',
  },
  {
    id: 'UI-11',
    location: 'DuoLessonScreen · Dịch sang tiếng Việt',
    before: 'Đọc hoặc nghe câu tiếng Trung và dịch sang tiếng Việt:',
    after46: 'Nghe câu rồi chọn nghĩa tiếng Việt nhé!',
    after711: 'Nghe hoặc đọc câu rồi ghép nghĩa tiếng Việt nhé!',
  },
  {
    id: 'UI-12',
    location: 'LangLessonScreen · Dịch sang tiếng Việt',
    before: 'Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ để soi nghĩa):',
    after46: 'Nghe câu rồi ghép nghĩa tiếng Việt nhé!',
    after711: 'Nghe câu rồi ghép nghĩa tiếng Việt. Chạm từng từ để xem nghĩa!',
  },
  {
    id: 'UI-13',
    location: 'DuoLessonScreen · Dịch sang tiếng Trung',
    before: 'Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc chuyển sang gõ phím):',
    after46: 'Chạm thẻ để nói câu này nhé!',
    after711: 'Chạm các thẻ từ để ghép thành câu tiếng Trung nhé!',
  },
  {
    id: 'UI-14',
    location: 'LangLessonScreen · Dịch sang EN/JA',
    before: 'Dịch câu tiếng Việt sang tiếng Anh (chạm thẻ từ hoặc gõ phím):',
    after46: 'Chạm thẻ để nói câu này nhé!',
    after711: 'Chạm các thẻ từ để ghép thành câu tiếng Anh nhé!',
    matchRegex: /^Dịch câu tiếng Việt sang (tiếng Anh|tiếng Nhật) \(chạm thẻ từ hoặc gõ phím\):?$/i,
    formatDynamic: (m, band) =>
      band === '4-6'
        ? 'Chạm thẻ để nói câu này nhé!'
        : `Chạm các thẻ từ để ghép thành câu ${m[1]} nhé!`,
  },
  {
    id: 'UI-15',
    location: 'DuoLessonScreen · Đọc to chấm điểm',
    before: 'Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán:',
    after46: 'Nghe mẫu rồi đọc to theo nhé!',
    after711: 'Nghe mẫu rồi bấm micro đọc to theo nhé!',
  },
  {
    id: 'UI-16',
    location: 'LangLessonScreen · Đọc to chấm điểm',
    before: 'Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm:',
    after46: 'Nghe mẫu rồi đọc to theo nhé!',
    after711: 'Nghe mẫu rồi bấm micro đọc to để nghe lại giọng nhé!',
  },
  {
    id: 'UI-17',
    location: 'DuoLessonScreen · Khung câu chọn mảnh',
    before: 'Chọn mảnh ngữ pháp đúng để hoàn thành khung câu:',
    after46: 'Chạm mảnh đúng để nối câu nhé!',
    after711: 'Chọn mảnh còn thiếu để hoàn thành câu nhé!',
  },
  {
    id: 'UI-18',
    location: 'DuoLessonScreen · Ôn lại từ nhầm',
    before: 'Nghe âm thanh và chọn đúng chữ Hán bạn từng nhầm:',
    after46: 'Nghe lại rồi chạm đúng chữ nhé!',
    after711: 'Nghe lại và chọn đúng chữ lần này nhé!',
  },
  {
    id: 'UI-19',
    location: 'DuoLessonScreen · Chốt ghép cặp ôn lỗi',
    before: 'Ghép chuẩn toàn bộ các từ vừa ôn để chốt trí nhớ:',
    after46: 'Nối các cặp từ vừa học nhé!',
    after711: 'Nối đúng các cặp từ vừa ôn để nhớ lâu hơn nhé!',
  },
  {
    id: 'UI-20',
    location: 'DuoLessonScreen · Thanh điệu (hướng dẫn nghe)',
    before: 'Nghe kỹ đường cao độ thanh điệu',
    after46: 'Nghe xem giọng lên hay xuống nhé!',
    after711: 'Nghe kỹ xem giọng đọc đi ngang, lên hay xuống nhé!',
  },
  {
    id: 'UI-21',
    location: 'DuoLessonScreen · Cặp thanh điệu 2 âm tiết',
    before: 'Nghe từ 2 âm tiết "你好" và chọn đúng cặp thanh điệu (thanh đọc thực tế):',
    after46: 'Nghe rồi chọn giọng lên xuống nhé!',
    after711: 'Nghe từ "你好" rồi chọn đúng cặp giọng đọc nhé!',
    matchRegex: /^Nghe từ 2 âm tiết "([^"]+)" và chọn đúng cặp thanh điệu.*$/i,
    formatDynamic: (m, band) =>
      band === '4-6'
        ? `Nghe "${m[1]}" rồi chọn giọng nhé!`
        : `Nghe từ "${m[1]}" rồi chọn đúng cặp giọng đọc nhé!`,
  },
  {
    id: 'UI-22',
    location: 'DuoLessonScreen · Thanh điệu đơn',
    before: 'Nghe và chọn đúng thanh điệu của "你":',
    after46: 'Nghe "你" rồi chọn dấu giọng nhé!',
    after711: 'Nghe chữ "你" rồi chọn đúng dấu giọng nhé!',
    matchRegex: /^Nghe và chọn đúng thanh điệu của "([^"]+)":?$/i,
    formatDynamic: (m, band) =>
      band === '4-6'
        ? `Nghe "${m[1]}" rồi chọn dấu giọng nhé!`
        : `Nghe chữ "${m[1]}" rồi chọn đúng dấu giọng nhé!`,
  },
  {
    id: 'UI-23',
    location: 'DuoLessonScreen · Ghép bộ thủ',
    before: 'Chọn bộ thủ chỉ nghĩa ghép với "青" để tạo chữ "清" (trong trẻo):',
    after46: 'Chạm mảnh chữ ghép thành "清" nhé!',
    after711: 'Chọn mảnh gợi nghĩa ghép với "青" thành chữ "清" nhé!',
    matchRegex: /^Chọn bộ thủ chỉ nghĩa ghép với "([^"]+)" để tạo chữ "([^"]+)" \(([^)]+)\):?$/i,
    formatDynamic: (m, band) =>
      band === '4-6'
        ? `Chạm mảnh chữ ghép thành "${m[2]}" nhé!`
        : `Chọn mảnh gợi nghĩa ghép với "${m[1]}" thành "${m[2]}" (${m[3]}) nhé!`,
  },
  {
    id: 'UI-24',
    location: 'DuoLessonScreen · Viết nét chữ trên ô Mễ Tự Cách',
    before: 'Tô đúng thứ tự nét chữ "你" trên ô Mễ Tự Cách:',
    after46: 'Tô theo nét mờ chữ "你" nhé!',
    after711: 'Tô đúng thứ tự nét chữ "你" trong ô vuông nhé!',
    matchRegex: /^Tô (?:đúng|chuẩn) thứ tự nét chữ "([^"]+)"(?: trên ô Mễ Tự Cách)?(.*):?$/i,
    formatDynamic: (m, band) =>
      band === '4-6'
        ? `Tô theo nét mờ chữ "${m[1]}" nhé!`
        : `Tô đúng thứ tự nét chữ "${m[1]}" trong ô vuông nhé!`,
  },
  {
    id: 'UI-25',
    location: 'DuoLessonScreen · Mở đầu bài chữ đơn',
    before: 'Học chắc từng chữ đơn 1 âm tiết trước — cuối bài bạn sẽ tự ghép ngay chúng thành từ 2–3 chữ!',
    after46: 'Chạm từng thẻ để nghe nhé!',
    after711: 'Chạm từng chữ để nghe trước. Cuối bài con sẽ ghép thành từ nhé!',
  },
  {
    id: 'UI-26',
    location: 'DuoLessonScreen · Mở đầu làm quen từ mới',
    before: 'Xem mặt chữ, Pinyin và cách ghép từng chữ rồi chạm từng thẻ để nghe phát âm chuẩn:',
    after46: 'Chạm từng hình để nghe từ mới nhé!',
    after711: 'Chạm từng thẻ bên dưới để nghe trước khi làm bài nhé!',
  },
  {
    id: 'UI-27',
    location: 'LangLessonScreen · Mẹo IPA người mới (EN)',
    before: 'Chạm từng thẻ để nghe phát âm mẫu; phần trong dấu /.../ là ký hiệu IPA giúp đọc chuẩn từng âm.',
    after46: 'Chạm từng thẻ để nghe đọc mẫu nhé!',
    after711: 'Chạm từng thẻ để nghe đọc mẫu và xem nghĩa nhé!',
  },
  {
    id: 'UI-28',
    location: 'DuoLessonScreen / LangLessonScreen · Phản hồi bấm nhanh',
    before: 'Bạn bấm quá nhanh — lượt này không tính đạt và không cập nhật năng lực.',
    after46: 'Nghe chậm một chút rồi chọn lại nhé!',
    after711: 'Con bấm hơi nhanh rồi. Nghe kỹ thêm một chút nhé!',
  },
  {
    id: 'UI-29',
    location: 'DuoLessonScreen / LangLessonScreen · Ghi nhận sau xem đáp án',
    before: 'Đã ôn lại sau khi xem đáp án (ghi nhận riêng, không tính đạt lần đầu).',
    after46: 'Tốt lắm! Con vừa nhớ thêm từ mới!',
    after711: 'Con đã xem và ôn lại từ này rồi. Lần sau sẽ nhớ ngay!',
  },
  {
    id: 'UI-30',
    location: 'DuoLessonScreen / LangLessonScreen · Không có ASR',
    before: 'Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (thiếu ASR — không tính là ĐẠT).',
    after46: 'Con đã đọc to rồi. Giỏi lắm!',
    after711: 'Con đã luyện đọc to. Bấm nghe lại giọng mình để tự kiểm tra nhé!',
  },
  {
    id: 'UI-31',
    location: 'DuoLessonScreen · Mẹo bộ thủ',
    before: 'Bộ thủ là phần gợi ý nghĩa của chữ Hán (ví dụ: 氵 liên quan tới nước, 亻 liên quan tới người, 口 liên quan tới miệng/lời nói).',
    after46: 'Mảnh nhỏ gợi nghĩa của chữ đó con!',
    after711: 'Mảnh chữ nhỏ giúp đoán nghĩa. Ví dụ 氵 là nước, 口 là miệng!',
  },
  {
    id: 'UI-32',
    location: 'LangLessonScreen · Nghe kỹ âm thanh mẫu',
    before: 'Nghe kỹ âm thanh mẫu rồi chọn đúng từ tương ứng.',
    after46: 'Nghe rồi chạm đúng từ nhé!',
    after711: 'Nghe kỹ rồi chọn đúng từ vừa đọc nhé!',
  },
  {
    id: 'UI-33',
    location: 'LearningPathScreen · Mục tiêu Du lịch & Phim ảnh',
    before: 'Mục tiêu Du lịch · Ưu tiên nghe nói thực chiến',
    after46: 'Cùng nghe nói khi đi chơi nhé!',
    after711: 'Luyện nghe nói các câu dùng khi đi chơi nhé!',
  },
  {
    id: 'UI-34',
    location: 'LearningPathScreen · Nút Cấu tạo Hán tự',
    before: 'Cấu tạo Hán tự',
    after46: 'Ghép hình chữ',
    after711: 'Ghép mảnh tạo chữ',
  },
];

/**
 * Bộ quy tắc thay thế thuật ngữ ngôn ngữ học -> từ đời thường dễ hiểu cho trẻ.
 * Thứ tự rất quan trọng: cụm dài trước, cụm ngắn sau.
 */
const JARGON_TO_EVERYDAY_RULES: ReadonlyArray<{ rx: RegExp; replace: string }> = [
  // Cụm biến điệu & thanh điệu
  {
    rx: /Biến điệu thanh 3\s*:\s*/gi,
    replace: 'Mẹo đọc nhẹ giọng: ',
  },
  {
    rx: /Biến điệu của 不\s*:\s*/gi,
    replace: 'Mẹo đọc chữ 不: ',
  },
  {
    rx: /Biến điệu chữ "?不"?\s*:\s*/gi,
    replace: 'Mẹo đọc chữ 不: ',
  },
  {
    rx: /Biến điệu chữ "?一"?\s*:\s*/gi,
    replace: 'Mẹo đọc chữ 一: ',
  },
  {
    rx: /đọc biến điệu/gi,
    replace: 'đọc đổi giọng cho êm',
  },
  {
    rx: /biến điệu/gi,
    replace: 'đổi giọng cho êm miệng',
  },
  {
    rx: /đọc thanh nhẹ/gi,
    replace: 'đọc thật nhẹ và ngắn',
  },
  {
    rx: /thanh nhẹ/gi,
    replace: 'giọng đọc thật nhẹ',
  },
  {
    rx: /đường cao độ thanh điệu/gi,
    replace: 'giọng lên hay xuống',
  },
  {
    rx: /đường cao độ/gi,
    replace: 'giọng lên hay xuống',
  },

  // Phủ định & khẳng định & nghi vấn
  {
    rx: /Phủ định của\s+/g,
    replace: 'Muốn nói "không" với ',
  },
  {
    rx: /phủ định của\s+/gi,
    replace: 'cách nói "không" của ',
  },
  {
    rx: /Phủ định một tính từ/gi,
    replace: 'Muốn nói ngược lại (ví dụ: không tốt)',
  },
  {
    rx: /khi phủ định/gi,
    replace: 'khi nói "không"',
  },
  {
    rx: /luôn phủ định bằng/gi,
    replace: 'luôn nói "không" bằng',
  },
  {
    rx: /Phủ định\s*:/gi,
    replace: 'Nói "không":',
  },
  {
    rx: /phủ định/gi,
    replace: 'nói "không"',
  },
  {
    rx: /câu khẳng định/gi,
    replace: 'câu kể bình thường',
  },
  {
    rx: /khẳng định/gi,
    replace: 'câu kể bình thường',
  },
  {
    rx: /trợ từ nghi vấn/gi,
    replace: 'chữ đặt cuối câu để hỏi',
  },
  {
    rx: /nghi vấn/gi,
    replace: 'để hỏi',
  },

  // Lượng từ / trợ từ / giới từ / to-infinitive
  {
    rx: /\(không phải to-infinitive\)/gi,
    replace: '(không phải mẫu "to + việc làm")',
  },
  {
    rx: /to-infinitive/gi,
    replace: 'mẫu "to + việc làm"',
  },
  {
    rx: /Bẫy giới từ\s*:\s*/gi,
    replace: 'Mẹo dùng từ nối: ',
  },
  {
    rx: /không có giới từ/gi,
    replace: 'không thêm từ nối',
  },
  {
    rx: /giới từ/gi,
    replace: 'từ nối nhỏ (như on, to, in)',
  },
  {
    rx: /Lượng từ cho\s+/g,
    replace: 'Từ đếm đi cùng ',
  },
  {
    rx: /Lượng từ là\s+/g,
    replace: 'Khi đếm dùng kèm chữ ',
  },
  {
    rx: /bằng lượng từ\s+/gi,
    replace: 'dùng kèm chữ đếm ',
  },
  {
    rx: /trước lượng từ/gi,
    replace: 'trước chữ đếm đi kèm',
  },
  {
    rx: /Quên lượng từ\s+/gi,
    replace: 'Đừng quên chữ đếm ',
  },
  {
    rx: /dùng lượng từ\s+/gi,
    replace: 'dùng kèm chữ đếm ',
  },
  {
    rx: /chèn lượng từ/gi,
    replace: 'thêm chữ đếm ở giữa',
  },
  {
    rx: /BẮT BUỘC có Lượng từ/gi,
    replace: 'phải có chữ đếm ở giữa',
  },
  {
    rx: /Lượng từ đồ uống/gi,
    replace: 'Chữ đếm đồ uống',
  },
  {
    rx: /lượng từ/gi,
    replace: 'chữ đếm đi kèm',
  },
  {
    rx: /trợ từ định ngữ\/sở hữu/gi,
    replace: 'chữ nối "của"',
  },
  {
    rx: /trợ từ hỏi/gi,
    replace: 'chữ đặt cuối câu để hỏi',
  },
  {
    rx: /trợ từ địa điểm \/ phương tiện/gi,
    replace: 'chữ chỉ nơi chốn và cách đi lại',
  },
  {
    rx: /Bẫy trợ từ tiếng Nhật\s*:\s*/gi,
    replace: 'Mẹo nối câu tiếng Nhật: ',
  },
  {
    rx: /Phân biệt trợ từ\s*:\s*/gi,
    replace: 'Phân biệt chữ nối: ',
  },
  // Cụm ngữ pháp tiếng Nhật & cụm ghép "trợ động từ" (phải đặt TRƯỚC luật /trợ từ/ và /động từ/ — 93)
  {
    rx: /trợ động từ lịch sự\s*です/gi,
    replace: 'đuôi câu lịch sự です',
  },
  {
    rx: /trợ động từ\/động từ kết câu/gi,
    replace: 'đuôi câu lịch sự / từ kết câu',
  },
  {
    rx: /trợ động từ lịch sự/gi,
    replace: 'đuôi câu lịch sự',
  },
  {
    rx: /trợ động từ\s+(has\s*\/\s*have|have\s*\/\s*has|do\s*\/\s*does|did|will|would|can|could)/gi,
    replace: 'từ đi kèm $1',
  },
  {
    rx: /trợ động từ/gi,
    replace: 'từ đi kèm động từ',
  },
  {
    rx: /trợ từ\s+は/gi,
    replace: 'từ đánh dấu chủ đề は',
  },
  {
    rx: /trợ từ\s+を/gi,
    replace: 'từ nối đối tượng を',
  },
  {
    rx: /trợ từ\s+か/gi,
    replace: 'chữ hỏi cuối câu か',
  },
  {
    rx: /trợ từ\s+に/gi,
    replace: 'từ chỉ thời điểm/nơi chốn に',
  },
  {
    rx: /trợ từ\s+で/gi,
    replace: 'từ chỉ nơi chốn/phương tiện で',
  },
  {
    rx: /trợ từ\s+が/gi,
    replace: 'từ chỉ chủ thể が',
  },
  {
    rx: /trợ từ\s+の/gi,
    replace: 'từ nối sở hữu の',
  },
  {
    rx: /trợ từ\s+も/gi,
    replace: 'từ nghĩa "cũng" も',
  },
  {
    rx: /trợ từ\s+へ/gi,
    replace: 'từ chỉ hướng đi へ',
  },
  {
    rx: /trợ từ\s+と/gi,
    replace: 'từ nối "và / cùng" と',
  },
  {
    rx: /trợ từ\s+から/gi,
    replace: 'từ chỉ "từ / vì" から',
  },
  {
    rx: /trợ từ\s+まで/gi,
    replace: 'từ chỉ "đến" まで',
  },
  {
    rx: /trợ từ\s+ね/gi,
    replace: 'từ cuối câu thân thiện ね',
  },
  {
    rx: /trợ từ\s+よ/gi,
    replace: 'từ cuối câu nhấn mạnh よ',
  },
  {
    rx: /trợ từ/gi,
    replace: 'từ ngữ pháp',
  },

  // Từ loại & thành phần câu
  {
    rx: /Vừa là động từ \(去运动\), vừa là danh từ \(做运动\)\.?/gi,
    replace: 'Vừa dùng nói hành động (去运动 = đi tập), vừa gọi tên hoạt động (做运动 = tập thể dục).',
  },
  {
    rx: /KHÔNG cần động từ 是/gi,
    replace: 'KHÔNG cần chữ 是',
  },
  {
    rx: /Động từ ly hợp\s*:\s*nói\s+/gi,
    replace: 'Từ 2 chữ tách đôi được: nói ',
  },
  {
    rx: /Động từ ly hợp\s*:\s*/gi,
    replace: 'Từ 2 chữ có thể tách đôi khi nói: ',
  },
  {
    rx: /ly hợp/gi,
    replace: 'tách đôi khi nói',
  },
  {
    rx: /ngoại động từ/gi,
    replace: 'từ chỉ việc làm',
  },
  {
    rx: /động từ tồn tại/gi,
    replace: 'từ nói "có ai / có vật gì"',
  },
  {
    rx: /động từ\s+to[\s-]be\s*\(am\s*\/\s*is\s*\/\s*are\)/gi,
    replace: 'từ nối "be" (am / is / are)',
  },
  {
    rx: /động từ\s+to[\s-]be/gi,
    replace: 'từ nối am / is / are',
  },
  {
    rx: /động từ\s+["“']?be["”']?/gi,
    replace: 'từ nối "be"',
  },
  {
    rx: /động từ năng lực/gi,
    replace: 'từ "có thể"',
  },
  {
    rx: /động từ/gi,
    replace: 'từ chỉ việc làm',
  },
  {
    rx: /Tính từ đuôi な/gi,
    replace: 'Từ tả đặc điểm có đuôi な',
  },
  {
    rx: /tính từ đơn/gi,
    replace: 'từ tả đặc điểm',
  },
  {
    rx: /tính từ làm vị ngữ/gi,
    replace: 'từ tả đặc điểm',
  },
  {
    rx: /Tính từ ngắn/gi,
    replace: 'Từ tả ngắn',
  },
  {
    rx: /tính từ/gi,
    replace: 'từ tả đặc điểm',
  },
  {
    rx: /Danh từ cái cốc gọi là/gi,
    replace: 'Cái cốc nói là',
  },
  {
    rx: /danh\/tính từ/gi,
    replace: 'từ gọi tên hoặc từ tả',
  },
  {
    rx: /Số từ và Danh từ/gi,
    replace: 'số đếm và tên đồ vật/người',
  },
  {
    rx: /số từ/gi,
    replace: 'số đếm',
  },
  {
    rx: /danh từ chính/gi,
    replace: 'tên đồ vật hay người được nhắc tới',
  },
  {
    rx: /danh từ/gi,
    replace: 'tên người hoặc đồ vật',
  },
  {
    rx: /đại từ/gi,
    replace: 'từ gọi người (như tôi, bạn)',
  },
  {
    rx: /phó từ/gi,
    replace: 'từ thêm ý',
  },
  {
    rx: /liên từ/gi,
    replace: 'từ nối câu',
  },
  {
    rx: /hư từ/gi,
    replace: 'từ nối nhỏ',
  },
  {
    rx: /mệnh đề/gi,
    replace: 'cả một câu ngắn',
  },
  {
    rx: /trạng ngữ thời gian/gi,
    replace: 'từ chỉ thời gian',
  },
  {
    rx: /trạng ngữ/gi,
    replace: 'phần chỉ lúc hoặc nơi',
  },
  {
    rx: /Trật tự bổ ngữ của/gi,
    replace: 'Thứ tự chữ trước sau của',
  },
  {
    rx: /bổ ngữ/gi,
    replace: 'phần nói rõ thêm',
  },
  {
    rx: /bổ nghĩa cho/gi,
    replace: 'tả cho',
  },
  {
    rx: /bổ nghĩa/gi,
    replace: 'tả thêm',
  },
  {
    rx: /Định ngữ/gi,
    replace: 'Phần tả thêm',
  },
  {
    rx: /Mẫu câu 2 tân ngữ\s*:\s*/gi,
    replace: 'Cách nói có 2 phần đi sau: ',
  },
  {
    rx: /Tân ngữ trực tiếp của/gi,
    replace: 'Đồ vật đi kèm sau',
  },
  {
    rx: /Tân ngữ/gi,
    replace: 'đồ vật hay người nhận việc',
  },
  {
    rx: /chủ ngữ/gi,
    replace: 'người nói hoặc làm (như tôi, bạn)',
  },
  {
    rx: /vị ngữ/gi,
    replace: 'phần nói về người đó',
  },
  {
    rx: /V\(nguyên mẫu\)/gi,
    replace: 'từ chỉ việc làm giữ nguyên',
  },
  {
    rx: /nguyên mẫu/gi,
    replace: 'giữ nguyên không đổi',
  },
  {
    rx: /Thì Hiện tại hoàn thành/gi,
    replace: 'Cách nói việc đã làm xong đến nay',
  },
  {
    rx: /Hiện tại hoàn thành/gi,
    replace: 'cách nói việc đã làm xong đến nay',
  },
  {
    rx: /Thì Hiện tại tiếp diễn/gi,
    replace: 'Cách nói việc đang diễn ra',
  },
  {
    rx: /Thì Hiện tại đơn/gi,
    replace: 'Cách nói thói quen hằng ngày',
  },
  {
    rx: /Thì Quá khứ hoàn thành/gi,
    replace: 'Cách nói việc đã xong trước đó',
  },
  {
    rx: /Thì Quá khứ tiếp diễn/gi,
    replace: 'Cách nói việc đang diễn ra lúc trước',
  },
  {
    rx: /Thì Quá khứ đơn/gi,
    replace: 'Cách nói việc đã xảy ra',
  },
  {
    rx: /Thì Tương lai gần/gi,
    replace: 'Cách nói kế hoạch sắp làm',
  },
  {
    rx: /Thì Tương lai đơn/gi,
    replace: 'Cách nói việc sẽ làm',
  },
  {
    rx: /Thì tiếp diễn/gi,
    replace: 'Cách nói "đang làm gì"',
  },
  {
    rx: /thì hiện tại/gi,
    replace: 'việc lúc này',
  },
  {
    rx: /thì quá khứ/gi,
    replace: 'việc đã qua',
  },

  // Các thuật ngữ hình thức / hành chính khác
  {
    rx: /—\s*khẩu ngữ vui/gi,
    replace: '— cách nói vui hằng ngày',
  },
  {
    rx: /trong khẩu ngữ/gi,
    replace: 'khi nói chuyện hằng ngày',
  },
  {
    rx: /khẩu ngữ/gi,
    replace: 'cách nói hằng ngày',
  },
  {
    rx: /cấu trúc ngữ pháp/gi,
    replace: 'cách ghép câu',
  },
  {
    rx: /1 âm tiết/gi,
    replace: '1 tiếng',
  },
  {
    rx: /2 âm tiết/gi,
    replace: '2 tiếng',
  },
  {
    rx: /âm tiết/gi,
    replace: 'tiếng đọc',
  },
  {
    rx: /chữ Hán/gi,
    replace: 'chữ Trung',
  },
  {
    rx: /Hán tự/gi,
    replace: 'chữ Trung',
  },
  {
    rx: /ô Mễ Tự Cách/gi,
    replace: 'ô vuông luyện viết',
  },
  {
    rx: /Mễ Tự Cách/gi,
    replace: 'ô vuông luyện viết',
  },
  {
    rx: /bộ thủ chỉ nghĩa/gi,
    replace: 'mảnh chữ gợi nghĩa',
  },
  {
    rx: /bộ thủ/gi,
    replace: 'mảnh chữ gợi nghĩa',
  },
  {
    rx: /thể lịch sự/gi,
    replace: 'cách nói lễ phép',
  },
  {
    rx: /vật vô tri/gi,
    replace: 'đồ vật không tự đi lại',
  },
  {
    rx: /vô tri/gi,
    replace: 'không tự đi lại',
  },
  {
    rx: /đối tượng chịu tác động/gi,
    replace: 'đồ vật được làm tới',
  },
  {
    rx: /đối tượng cảm xúc\/năng lực/gi,
    replace: 'thứ mình thích, ghét hoặc giỏi',
  },
  {
    rx: /đối tượng cảm xúc/gi,
    replace: 'thứ mình thích hoặc ghét',
  },
  {
    rx: /Bẫy so sánh kép\s*:\s*/gi,
    replace: 'Mẹo so sánh: ',
  },
  {
    rx: /so sánh kép/gi,
    replace: 'so sánh lặp',
  },
  {
    rx: /Chủ động\s*:/gi,
    replace: 'Khi nói "cưới ai":',
  },
  {
    rx: /Bị động\/trạng thái\s*:/gi,
    replace: 'Khi nói "đã kết hôn với ai":',
  },
  {
    rx: /chủ động/gi,
    replace: 'tự làm',
  },
  {
    rx: /bị động/gi,
    replace: 'được làm',
  },
  {
    rx: /chẩn đoán/gi,
    replace: 'kiểm tra',
  },
  {
    rx: /khảo sát đầu vào/gi,
    replace: 'chọn mức phù hợp',
  },
  {
    rx: /đồng bộ hóa/gi,
    replace: 'lưu sang máy khác',
  },
  {
    rx: /điều kiện tiên quyết/gi,
    replace: 'bài cần học trước',
  },
  {
    rx: /lộ trình cá nhân hóa/gi,
    replace: 'bài học riêng cho con',
  },
  {
    rx: /từ vựng cốt lõi/gi,
    replace: 'từ quen thuộc',
  },
  {
    rx: /tối giản gợi ý/gi,
    replace: 'ít gợi ý hơn',
  },
  {
    rx: /nghe nói thực chiến/gi,
    replace: 'nghe nói hằng ngày',
  },
  {
    rx: /thực chiến/gi,
    replace: 'hằng ngày',
  },
  {
    rx: /phản xạ/gi,
    replace: 'trả lời nhanh',
  },
  {
    rx: /đối chiếu/gi,
    replace: 'so lại',
  },
  {
    rx: /tương ứng/gi,
    replace: 'đúng với âm vừa nghe',
  },
  {
    rx: /trọng tâm/gi,
    replace: 'chính',
  },
  {
    rx: /củng cố/gi,
    replace: 'ôn nhớ lâu',
  },
  {
    rx: /thiếu ASR/gi,
    replace: 'máy chưa có tự chấm giọng',
  },
  {
    rx: /không cập nhật năng lực/gi,
    replace: 'thử lại chậm hơn nhé',
  },
  {
    rx: /ghi nhận riêng, không tính đạt lần đầu/gi,
    replace: 'lần sau con sẽ nhớ ngay',
  },
];

function applyEverydayJargonRewrite(text: string): string {
  let out = text;
  for (const rule of JARGON_TO_EVERYDAY_RULES) {
    out = out.replace(rule.rx, rule.replace);
  }
  // Dọn khoảng trắng dư & viết hoa chữ cái đầu nếu bị lệch
  out = out.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?:;])/g, '$1').trim();
  // Khôi phục chữ hoa đầu câu & sau dấu ngắt câu (chặn tuyệt đối lỗi câu thường ở đầu câu — 93)
  out = out.replace(/^\s*([\p{L}])/u, (_, ch: string) => ch.toUpperCase());
  out = out.replace(/([.!?]\s+)([\p{L}])/gu, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
  return out;
}

/**
 * Tách câu dài thành các câu ngắn (mỗi câu 1 ý) khi hiển thị cho trẻ.
 */
function shortenInstructionForBand(text: string, band: '4-6' | '7-11'): string {
  const maxWords = CHILD_SENTENCE_MAX_WORDS[band];
  if (maxSentenceWordsVi(text) <= maxWords) return text;

  // Tách ở dấu ngoặc đơn giải thích phụ hoặc dấu phẩy/dấu nối dài
  let out = text
    .replace(/\s*\([^)]{15,}\)/g, '')
    .replace(/\s*—\s*/g, '. ')
    .replace(/\s*;\s*/g, '. ')
    .trim();

  if (maxSentenceWordsVi(out) <= maxWords) return out;

  // Nếu vẫn còn câu vượt chuẩn, tách nhẹ tại dấu phẩy hoặc từ nối tự nhiên
  out = out.replace(/,\s+/g, '. ');
  out = out.replace(/\s+(rồi|nhưng|nên|hoặc|để)\s+/gi, '. $1 ');
  // Viết hoa đầu mỗi câu sau dấu chấm
  out = out.replace(/\.\s+([\p{L}])/gu, (_, ch: string) => `. ${ch.toUpperCase()}`);

  // Nếu band trẻ vẫn còn câu vượt quá ngưỡng từ, rút gọn theo cụm và tránh cụt vào hư từ ("sai sẽ", "mỗi")
  if (maxSentenceWordsVi(out) > maxWords) {
    const danglingEnd = new Set(['sẽ', 'mỗi', 'của', 'và', 'để', 'là', 'có', 'khi', 'nếu', 'cho', 'với', 'từ', 'bị', 'được', 'rất', 'hơi']);
    const clauses = out
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((clause) => {
        const words = clause.split(/\s+/);
        if (words.length <= maxWords) return clause;
        const sliced = words.slice(0, maxWords);
        while (sliced.length > 3 && danglingEnd.has(sliced[sliced.length - 1].toLowerCase().replace(/[,:]+$/, ''))) {
          sliced.pop();
        }
        return sliced.join(' ');
      });
    out = clauses.join('. ') + (/[!?:]$/.test(text.trim()) ? text.trim().slice(-1) : '!');
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Chuyển đổi câu hướng dẫn trong bài học theo band tuổi.
 * - `adult`: trả nguyên gốc.
 * - `12+`: giữ câu rõ ràng, chỉ bỏ câu thông báo hệ thống khô cứng.
 * - `4-6` & `7-11`: áp bảng viết lại chuẩn (<= 10 từ cho 4-6, <= 14 từ cho 7-11) + lọc sạch thuật ngữ cấm.
 */
/**
 * Lỗi 128: Nhóm tuổi 12–17 (`12+`) dùng xưng hô trung tính "Bạn/bạn" thay vì xưng hô trẻ nhỏ "Con/Bé".
 */
function normalizeTeenPronouns(text: string): string {
  return text
    .replace(/\bBé\b/g, 'Bạn')
    .replace(/\bbé\b/g, 'bạn')
    .replace(/\bCon\b/g, 'Bạn')
    .replace(/\bcon\b/g, 'bạn')
    .replace(/\bnhé bé\b/gi, 'nhé bạn');
}

export function adaptInstructionForAgeBand(raw: string, band: AgeBand): string {
  if (!raw) return raw;
  if (band === 'adult') return raw;

  if (band === '12+') {
    // 12+ chỉ làm mềm các câu hệ thống khô cứng (bấm nhanh / thiếu ASR / ghi nhận riêng) và chuẩn hóa xưng hô "bạn" (lỗi 128)
    const sysMatch = CHILD_UI_COPY_REWRITES.find(
      (r) =>
        (r.id === 'UI-28' || r.id === 'UI-29' || r.id === 'UI-30') &&
        r.before.trim().toLowerCase() === raw.trim().toLowerCase(),
    );
    return normalizeTeenPronouns(sysMatch ? sysMatch.after711 : raw);
  }

  const trimmed = raw.trim();

  // 1. Khớp chính xác hoặc khớp mẫu động trong bảng viết lại chuẩn
  for (const item of CHILD_UI_COPY_REWRITES) {
    if (item.before.trim().toLowerCase() === trimmed.toLowerCase()) {
      return band === '4-6' ? item.after46 : item.after711;
    }
    if (item.matchRegex && item.formatDynamic) {
      const m = trimmed.match(item.matchRegex);
      if (m) return item.formatDynamic(m, band);
    }
  }

  // 2. Xử lý các câu ghép từ phần cố định + phần động (vd "Đã ôn lại sau khi xem đáp án (...). ...")
  let working = trimmed;
  for (const item of CHILD_UI_COPY_REWRITES) {
    if (working.startsWith(item.before)) {
      const rest = working.slice(item.before.length).trim();
      const head = band === '4-6' ? item.after46 : item.after711;
      working = rest ? `${head} ${applyEverydayJargonRewrite(rest)}` : head;
      break;
    }
  }

  // 3. Quy đổi thuật ngữ ngôn ngữ học -> từ đời thường + rút gọn đúng chuẩn độ dài
  const everyday = applyEverydayJargonRewrite(working);
  return shortenInstructionForBand(everyday, band);
}

/**
 * Chuyển đổi nhãn huy hiệu bài tập (`q.badge`) cho band trẻ.
 */
export function adaptBadgeForAgeBand(raw: string, band: AgeBand): string {
  if (!raw || band === 'adult') return raw;
  if (band === '4-6') {
    if (/nghe/i.test(raw)) return 'Nghe & Chạm hình';
    if (/ghép/i.test(raw)) return 'Nối cặp vui';
    if (/đọc|nói/i.test(raw)) return 'Đọc to cùng bạn';
    if (/thanh điệu/i.test(raw)) return 'Nghe giọng lên xuống';
    return 'Học từ vui';
  }
  if (band === '7-11') {
    let out = raw
      .replace(/Hán tự/gi, 'chữ Trung')
      .replace(/Nhận diện âm & nghĩa/gi, 'Nghe & chọn nghĩa')
      .replace(/Nhận diện nhanh/gi, 'Chọn nhanh')
      .replace(/Củng cố lỗi sai/gi, 'Ôn lại cho nhớ')
      .replace(/Ghép cặp củng cố/gi, 'Nối cặp nhớ lâu')
      .replace(/Cấu tạo chữ · Ghép bộ thủ/gi, 'Ghép mảnh tạo chữ')
      .replace(/Nghe thuần · Không Pinyin/gi, 'Luyện nghe tinh tai')
      .replace(/Nghe thuần · Luyện tai/gi, 'Luyện nghe tinh tai')
      .replace(/Đọc to · Chấm điểm từng chữ/gi, 'Luyện đọc to')
      .replace(/\(Listen & Tap\)/gi, '')
      .replace(/củng cố/gi, 'ôn nhớ lâu')
      .trim();
    out = applyEverydayJargonRewrite(out);
    return out;
  }
  return raw;
}

export interface AdaptedExplanation {
  /** Tầng 1: câu giải thích ngắn, đời thường, không thuật ngữ trần — hiển thị ngay cho trẻ. */
  simpleVi: string;
  /** Tầng 2: bản giải thích chuyên sâu gốc (chỉ trả về khi khác `simpleVi`, dùng cho "Tìm hiểu thêm"). */
  deeperVi?: string;
  wasSimplified: boolean;
}

/**
 * Hai tầng văn bản cho ghi chú/giải thích (`usageNoteVi`, `explainVi`, `coach`, `vi-traps`, `grammarSpotlight`):
 * - `adult`: trả nguyên gốc (`wasSimplified: false`).
 * - `4-6`, `7-11`, `12+`: chuyển thuật ngữ ngôn ngữ học sang lời đời thường kèm ví dụ;
 *   giữ nguyên bản chuyên sâu vào `deeperVi` để hiển thị trong hộp "Tìm hiểu thêm" cho band lớn & ba mẹ.
 */
export function adaptExplanationForAgeBand(raw: string, band: AgeBand): AdaptedExplanation {
  if (!raw) return { simpleVi: raw, wasSimplified: false };
  if (band === 'adult') return { simpleVi: raw, wasSimplified: false };

  const trimmed = raw.trim();
  const hadJargon = hasBareLinguisticJargon(trimmed).length > 0;

  let simple = trimmed;
  // Khớp trước các chuỗi hệ thống cố định nếu có
  for (const item of CHILD_UI_COPY_REWRITES) {
    if (simple.startsWith(item.before)) {
      const rest = simple.slice(item.before.length).trim();
      const head = band === '4-6' ? item.after46 : item.after711;
      simple = rest ? `${head} ${rest}` : head;
      break;
    }
  }

  simple = applyEverydayJargonRewrite(simple);

  // Với band 4-6, giữ nguyên câu cốt lõi đầu tiên hoàn chỉnh (không cắt ngang giữa câu thành câu cụt — 93)
  if (band === '4-6') {
    const firstSentence = simple.split(/(?<=[.!?])\s+/)[0] ?? simple;
    simple = firstSentence.replace(/\s*;\s*/g, '. ').trim();
    simple = simple.replace(/^\s*([\p{L}])/u, (_, ch: string) => ch.toUpperCase());
    if (simple && !/[.!?…]$/.test(simple)) simple += '.';
  } else if (band === '7-11') {
    // Với band 7-11: tách câu quá dài ở dấu ; thành 2 câu ngắn dễ đọc (giữ nguyên ví dụ & viết hoa đầu câu!)
    simple = simple
      .replace(/\s*;\s*/g, '. ')
      .replace(/^\s*([\p{L}])/u, (_, ch: string) => ch.toUpperCase())
      .replace(/([.!?]\s+)([\p{L}])/gu, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`)
      .trim();
  } else if (band === '12+') {
    simple = normalizeTeenPronouns(simple);
  }

  const changed = simple !== trimmed || hadJargon;
  return {
    simpleVi: simple,
    deeperVi: changed && band !== '4-6' ? trimmed : undefined,
    wasSimplified: changed,
  };
}

/**
 * Dựng khối tầng 2 "Tìm hiểu thêm" dạng thu gọn cho trẻ lớn (7–11 / 12+) và ba mẹ.
 * Band 4–6 không hiển thị khối chữ dài để tránh quá tải màn hình mầm non.
 */
export function renderLearnMoreDetailsHtml(
  deeperVi: string | undefined,
  band: AgeBand,
  escapeHtmlFn: (s: string) => string,
): string {
  const clean = (deeperVi ?? '').trim();
  if (!clean || band === '4-6' || band === 'adult') return '';
  const summaryLabel = band === '12+' ? '📖 Tìm hiểu thêm (giải thích chi tiết)' : '📖 Tìm hiểu thêm (cho ba mẹ &amp; anh chị lớn)';
  return `<details data-child-learn-more style="margin-top:8px;font-size:12.5px;color:var(--ac-ink);background:var(--ac-surface);border:1.5px solid var(--ac-border);border-radius:10px;padding:7px 11px;text-align:left;">
    <summary style="cursor:pointer;font-weight:700;color:var(--ac-ink);">${summaryLabel}</summary>
    <div data-child-learn-more-body style="margin-top:6px;line-height:1.55;color:var(--ac-ink);font-weight:500;">${escapeHtmlFn(clean)}</div>
  </details>`;
}
