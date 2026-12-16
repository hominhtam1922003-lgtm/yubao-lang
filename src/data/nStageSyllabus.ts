/**
 * Động Cơ N-Chặng Chuẩn Hóa 10 Bậc + Shared Mastery Graph (`nStageSyllabus.ts` — Đợt 4):
 * - Đối chiếu sát tiêu chuẩn khảo thí quốc tế bản 2025–2026 (300 → 500 → 1.000 → 2.000 → 3.600 → 5.400 → 11.000 → 12.000+ từ)
 *   cùng 6 tầng yêu cầu đầu ra: Từ vựng · Mặt chữ · Chữ viết tay · Ngữ pháp · Tốc độ nghe · Kỹ năng thi.
 * - Kết nối Shared Mastery Graph: từ vựng đã học ở Lộ trình Giao tiếp tự động cộng điểm phủ vào 10 Bậc.
 */
import type { SrsCardRecord } from '../services/db';

export type ProctoringTier = 1 | 2 | 3 | 4;

export interface MasteryBandSpec {
  band: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  group: 'elementary' | 'intermediate' | 'advanced';
  groupLabelVi: string;
  titleVi: string;
  subtitleVi: string;
  /** Số từ tích lũy chuẩn đầu ra. */
  cumulativeVocab: number;
  /** Số mặt chữ nhận diện. */
  recognitionChars: number;
  /** Định mức chữ viết tay bắt buộc. */
  handwritingQuota: number;
  /** Số điểm ngữ pháp chuẩn tích lũy. */
  grammarPoints: number;
  /** Tốc độ băng nghe chuẩn (âm tiết/phút). */
  listeningCpm: string;
  /** Số lượt phát băng nghe trong phòng thi (2 lần cho Bậc 1–3, 1 lần duy nhất từ Bậc 4–10). */
  listeningPlays: 1 | 2;
  /** Tắt Pinyin từ Bậc 3 trở lên. */
  pinyinPolicyVi: string;
  /** Danh sách kỹ năng kiểm định bắt buộc. */
  requiredSkillsVi: readonly string[];
  /** Thời lượng phòng thi tiêu chuẩn (phút). */
  examDurationMin: number;
  /** Phân tầng giám sát (Bậc 1–2: Tier 1; Bậc 3–4: Tier 2; Bậc 5–6: Tier 3 2 Camera; Bậc 7–10: Tier 4 Hội đồng 2 người). */
  proctoringTier: ProctoringTier;
  proctoringSummaryVi: string;
  /** Ánh xạ sang Chặng hiện có trong kho bài học (để người học bấm vào học ngay không bị trống). */
  mappedPathStage: 1 | 2 | 3 | 4;
  canDoVi: string;
}

export const TEN_BAND_SYLLABUS: readonly MasteryBandSpec[] = [
  {
    band: 1,
    group: 'elementary',
    groupLabelVi: 'Sơ cấp (Bậc 1–3)',
    titleVi: 'Bậc 1 · Nền tảng Sinh tồn',
    subtitleVi: '300 từ cốt lõi · 70 điểm ngữ pháp · 100% Pinyin',
    cumulativeVocab: 300,
    recognitionChars: 246,
    handwritingQuota: 0,
    grammarPoints: 70,
    listeningCpm: '120–140 chữ/phút',
    listeningPlays: 2,
    pinyinPolicyVi: 'Hiển thị 100% Pinyin',
    requiredSkillsVi: ['Nghe hiểu (2 lần)', 'Đọc hiểu'],
    examDurationMin: 35,
    proctoringTier: 1,
    proctoringSummaryVi: 'Tier 1 · Phòng thi Kiosk + Loa/Mic + Chấm AI tức thì',
    mappedPathStage: 1,
    canDoVi: 'Chào hỏi, tự giới thiệu, hỏi giá, gọi món và hiểu câu ngắn tốc độ chậm.',
  },
  {
    band: 2,
    group: 'elementary',
    groupLabelVi: 'Sơ cấp (Bậc 1–3)',
    titleVi: 'Bậc 2 · Giao tiếp Đời sống',
    subtitleVi: '500 từ tích lũy · 100 chữ viết tay · 148 ngữ pháp',
    cumulativeVocab: 500,
    recognitionChars: 371,
    handwritingQuota: 100,
    grammarPoints: 148,
    listeningCpm: '140–160 chữ/phút',
    listeningPlays: 2,
    pinyinPolicyVi: 'Ẩn Pinyin ở ô điền từ',
    requiredSkillsVi: ['Nghe hiểu (2 lần)', 'Đọc hiểu', 'Viết tay 100 chữ'],
    examDurationMin: 55,
    proctoringTier: 1,
    proctoringSummaryVi: 'Tier 1 · Kiosk + Canvas viết tay không nét mờ + Chấm AI',
    mappedPathStage: 2,
    canDoVi: 'Hỏi đường, đi lại, mua sắm, đặt lịch hẹn và viết tay thành thạo 100 chữ căn bản.',
  },
  {
    band: 3,
    group: 'elementary',
    groupLabelVi: 'Sơ cấp (Bậc 1–3)',
    titleVi: 'Bậc 3 · Tự lập 4 Kỹ năng',
    subtitleVi: '1.000 từ · 250 chữ viết tay · Bắt buộc Nói & tắt Pinyin',
    cumulativeVocab: 1000,
    recognitionChars: 655,
    handwritingQuota: 250,
    grammarPoints: 244,
    listeningCpm: '160–180 chữ/phút',
    listeningPlays: 2,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe hiểu (2 lần)', 'Đọc hiểu', 'Viết & Viết tay', 'Nói bắt buộc'],
    examDurationMin: 95,
    proctoringTier: 2,
    proctoringSummaryVi: 'Tier 2 · 1 Camera trước + Quét bàn (tùy chọn 2 Camera)',
    mappedPathStage: 3,
    canDoVi: 'Tự tin du lịch, xử lý hầu hết tình huống sinh hoạt & đọc trực tiếp chữ Hán không cần Pinyin.',
  },
  {
    band: 4,
    group: 'intermediate',
    groupLabelVi: 'Trung cấp (Bậc 4–6)',
    titleVi: 'Bậc 4 · Công sở & Thảo luận',
    subtitleVi: '2.000 từ · 400 chữ viết tay · Nghe 1 lần duy nhất',
    cumulativeVocab: 2000,
    recognitionChars: 1096,
    handwritingQuota: 400,
    grammarPoints: 339,
    listeningCpm: '180–200 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe 1 lần', 'Đọc hiểu', 'Viết đoạn văn', 'Nói bắt buộc'],
    examDurationMin: 115,
    proctoringTier: 2,
    proctoringSummaryVi: 'Tier 2 · 1 Camera + Keystroke (tùy chọn 2 Camera Gold)',
    mappedPathStage: 4,
    canDoVi: 'Thảo luận trôi chảy chủ đề công việc, học tập, phỏng vấn & viết đoạn văn mạch lạc.',
  },
  {
    band: 5,
    group: 'intermediate',
    groupLabelVi: 'Trung cấp (Bậc 4–6)',
    titleVi: 'Bậc 5 · Đọc Báo & Chuyên môn',
    subtitleVi: '3.600 từ · 550 chữ viết tay · Bắt buộc 2 Camera & Người chấm',
    cumulativeVocab: 3600,
    recognitionChars: 1527,
    handwritingQuota: 550,
    grammarPoints: 409,
    listeningCpm: '200–220 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe 1 lần', 'Đọc báo chí', 'Viết 2 bài luận', 'Nói phản xạ'],
    examDurationMin: 137,
    proctoringTier: 3,
    proctoringSummaryVi: 'Tier 3 · Bắt buộc 2 Camera + Quét phòng 360° + Máy chấm trước, Người duyệt sau',
    mappedPathStage: 4,
    canDoVi: 'Đọc báo chí, xem phim không phụ đề, viết báo cáo công việc & phát biểu trọn bài.',
  },
  {
    band: 6,
    group: 'intermediate',
    groupLabelVi: 'Trung cấp (Bậc 4–6)',
    titleVi: 'Bậc 6 · Diễn đạt Tinh tế',
    subtitleVi: '5.400 từ · 700 chữ viết tay · Tóm tắt 1.000 chữ ẩn đề sau 10p',
    cumulativeVocab: 5400,
    recognitionChars: 1940,
    handwritingQuota: 700,
    grammarPoints: 459,
    listeningCpm: '210–230 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe 1 lần', 'Đọc sâu & Sửa câu bệnh', 'Tóm tắt ẩn đề 10p', 'Nói chuyên sâu'],
    examDurationMin: 155,
    proctoringTier: 3,
    proctoringSummaryVi: 'Tier 3 · Bắt buộc 2 Camera + Quét phòng 360° + Máy chấm trước, Người duyệt sau',
    mappedPathStage: 4,
    canDoVi: 'Hiểu sâu sắc thái văn bản, phát hiện lỗi ngữ pháp tinh vi và tóm tắt bài viết dài từ trí nhớ.',
  },
  {
    band: 7,
    group: 'advanced',
    groupLabelVi: 'Cao cấp & Bản xứ (Bậc 7–10)',
    titleVi: 'Bậc 7 · Học thuật & Kinh tế',
    subtitleVi: '7.200+ từ · 900 chữ viết tay · Thêm kỹ năng Dịch Viết/Nói',
    cumulativeVocab: 7200,
    recognitionChars: 2350,
    handwritingQuota: 900,
    grammarPoints: 510,
    listeningCpm: '220–245 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe học thuật', 'Đọc nghiên cứu', 'Viết biểu đồ & luận', 'Dịch Viết/Nói', 'Phỏng vấn Live AI'],
    examDurationMin: 180,
    proctoringTier: 4,
    proctoringSummaryVi: 'Tier 4 · 2 Camera + Quét 360° + Hội đồng 2 Giám khảo độc lập',
    mappedPathStage: 4,
    canDoVi: 'Tham gia hội thảo, đọc tài liệu chuyên ngành và biên-phiên dịch thương mại cơ bản.',
  },
  {
    band: 8,
    group: 'advanced',
    groupLabelVi: 'Cao cấp & Bản xứ (Bậc 7–10)',
    titleVi: 'Bậc 8 · Văn hóa & Tranh luận',
    subtitleVi: '9.000+ từ · 1.050 chữ viết tay · 5 Kỹ năng toàn diện',
    cumulativeVocab: 9000,
    recognitionChars: 2720,
    handwritingQuota: 1050,
    grammarPoints: 555,
    listeningCpm: '230–255 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe tốc độ cao', 'Đọc đa lĩnh vực', 'Luận phản biện', 'Dịch chuyên sâu', 'Tranh biện Live'],
    examDurationMin: 195,
    proctoringTier: 4,
    proctoringSummaryVi: 'Tier 4 · 2 Camera + Quét 360° + Hội đồng 2 Giám khảo độc lập',
    mappedPathStage: 4,
    canDoVi: 'Đàm phán hợp đồng, tranh biện logic trước hội đồng và xử lý tốt văn phong trang trọng.',
  },
  {
    band: 9,
    group: 'advanced',
    groupLabelVi: 'Cao cấp & Bản xứ (Bậc 7–10)',
    titleVi: 'Bậc 9 · Đỉnh cao Học thuật',
    subtitleVi: '11.000 từ · 1.200 chữ viết tay · 593 điểm ngữ pháp',
    cumulativeVocab: 11000,
    recognitionChars: 3088,
    handwritingQuota: 1200,
    grammarPoints: 593,
    listeningCpm: '240–260 chữ/phút',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe học thuật & thời sự', 'Đọc chuyên sâu', 'Viết nghiên cứu', 'Biên/Phiên dịch', 'Tranh biện Live'],
    examDurationMin: 210,
    proctoringTier: 4,
    proctoringSummaryVi: 'Tier 4 · 2 Camera + Quét 360° + Hội đồng 2 Giám khảo độc lập',
    mappedPathStage: 4,
    canDoVi: 'Nghiên cứu bậc sau đại học, phiên dịch hội nghị và sử dụng tiếng Trung như ngôn ngữ làm việc chính.',
  },
  {
    band: 10,
    group: 'advanced',
    groupLabelVi: 'Cao cấp & Bản xứ (Bậc 7–10)',
    titleVi: 'Bậc 10 · Yubao Mastery Bản xứ',
    subtitleVi: '12.000+ từ · Thành ngữ 4 chữ · Nhiễu nền bản xứ & Tranh biện',
    cumulativeVocab: 12000,
    recognitionChars: 3500,
    handwritingQuota: 1500,
    grammarPoints: 650,
    listeningCpm: '250+ chữ/phút + nhiễu thực tế',
    listeningPlays: 1,
    pinyinPolicyVi: 'Tắt 100% Pinyin',
    requiredSkillsVi: ['Nghe bản xứ + nhiễu nền', 'Văn ngôn & Thành ngữ', 'Luận phản biện 600 chữ', 'Dịch đuổi', 'Tranh biện Live AI'],
    examDurationMin: 145,
    proctoringTier: 4,
    proctoringSummaryVi: 'Tier 4 · 2 Camera + Quét 360° + Hội đồng 2 Giám khảo (Executive Seal)',
    mappedPathStage: 4,
    canDoVi: 'Làm chủ thành ngữ 4 chữ, ngữ điệu vùng miền, phản biện trực tiếp tự nhiên như người bản xứ.',
  },
];

export interface SharedMasterySnapshot {
  band: number;
  learnedUniqueCount: number;
  longTermRetainedCount: number; // stability >= 14 ngày
  coveragePct: number;
  retentionPct: number;
  examGateReady: boolean;
}

/**
 * Shared Mastery Graph: tính độ phủ & độ bền trí nhớ dài hạn cho từng Bậc 1–10
 * dựa trên tập thẻ FSRS thực tế người học đã tích lũy (không phải học lại 2 lần!).
 */
export function computeSharedMasteryForBand(
  spec: MasteryBandSpec,
  allCards: readonly SrsCardRecord[],
): SharedMasterySnapshot {
  const zhCards = allCards.filter((c) => {
    const k = c.key ?? '';
    const tags = Array.isArray(c.tags) ? c.tags : [];
    return !k.startsWith('en:') && !k.startsWith('ja:') && !tags.includes('en') && !tags.includes('ja');
  });
  const uniqueLearned = new Set<string>();
  const uniqueRetained = new Set<string>();
  for (const c of zhCards) {
    const term = (c.hanzi || '').trim();
    if (!term) continue;
    if ((c.card.reps ?? 0) > 0) uniqueLearned.add(term);
    if ((c.card.stability ?? 0) >= 14 && (c.card.reps ?? 0) >= 3) uniqueRetained.add(term);
  }
  const learnedUniqueCount = uniqueLearned.size;
  const longTermRetainedCount = uniqueRetained.size;
  const coveragePct = Math.min(100, Math.round((learnedUniqueCount / Math.max(1, spec.cumulativeVocab)) * 100));
  const retentionPct =
    learnedUniqueCount > 0 ? Math.min(100, Math.round((longTermRetainedCount / learnedUniqueCount) * 100)) : 0;
  // Cổng sẵn sàng thi chứng nhận: phủ >= 80% hoặc đã có nền vững cho thi vượt cấp
  const examGateReady = coveragePct >= 80 && retentionPct >= 60;
  return {
    band: spec.band,
    learnedUniqueCount,
    longTermRetainedCount,
    coveragePct,
    retentionPct,
    examGateReady,
  };
}
