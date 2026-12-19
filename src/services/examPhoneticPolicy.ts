import type { ActiveLanguage } from './db';
import type { ExamMode } from './examHallEngine';

/**
 * Quy chế phiên âm trong phòng thi (lệnh user 18/12/2026):
 * - Thi luyện tập bậc thấp (1–2): có phiên âm bấm hiện/bấm ẩn
 *   (Hoa: Pinyin, Nhật: Furigana, Anh: IPA), mặc định ẩn để tự đọc trước.
 * - Thi thực tế/chính thức mô phỏng: tắt hẳn phiên âm ở mọi bậc,
 *   đúng điều kiện thi thật (HSK/JLPT không có phiên âm trên đề).
 * - Ca chính thức bị hạ xuống luyện tập (3-strikes): theo quy chế luyện tập.
 */
export interface ExamPhoneticSupport {
  allowed: boolean;
  /** Nhãn nút phiên âm theo ngôn ngữ. */
  labelVi: string;
  /** Dòng ghi rõ chế độ đang thi để người học không nhầm luyện tập với thi thật. */
  modeNoteVi: string;
}

export function phoneticLabelForLang(lang: ActiveLanguage): string {
  if (lang === 'zh') return 'Pinyin';
  if (lang === 'ja') return 'Furigana';
  return 'IPA';
}

export function resolveExamPhoneticSupport(opts: {
  lang: ActiveLanguage;
  band: number;
  mode: ExamMode;
  downgradedToPractice?: boolean;
}): ExamPhoneticSupport {
  const labelVi = phoneticLabelForLang(opts.lang);
  const isPractice = opts.mode === 'practice' || opts.downgradedToPractice === true;
  if (!isPractice) {
    return {
      allowed: false,
      labelVi,
      modeNoteVi: `Thi thực tế mô phỏng — tắt hẳn ${labelVi} như phòng thi thật.`,
    };
  }
  if (opts.band <= 2) {
    return {
      allowed: true,
      labelVi,
      modeNoteVi: `Thi luyện tập có hỗ trợ — bấm nút ${labelVi} ở từng câu để hiện/ẩn phiên âm.`,
    };
  }
  return {
    allowed: false,
    labelVi,
    modeNoteVi: `Thi luyện tập bậc ${opts.band} — đã tắt ${labelVi} để luyện đọc mặt chữ như thi thật.`,
  };
}
