/**
 * Bộ Phát Hiện Trả Lời Ngẫu Nhiên / Quá Nhanh (Anti-Guessing Guard — YL-125):
 * - Chặn hành vi bấm bừa đoán mò (gaming) để IRT không tưởng nhầm người học đã giỏi
 *   và không tính đạt giả cho các lượt bấm nhanh phi tự nhiên.
 * - Miễn trừ band 4–6 (DT2-002): trẻ mầm non chưa biết đọc, học bằng nghe + chạm hình lớn
 *   trong phiên ngắn 2–3 từ lõi và không chịu cơ chế phạt/đẩy câu làm lại hay thông báo hành chính.
 * - Hai lớp kiểm tra bổ trợ nhau cho band 7–11, 12+ và người lớn:
 *   1) Ngưỡng phản xạ tối thiểu theo từng dạng câu hỏi (`getMinHumanResponseMs`):
 *      - Dạng nghe/thanh điệu: tối thiểu 550 ms (chưa đủ nghe hết âm tiết đã bấm).
 *      - Dạng trắc nghiệm đọc: tối thiểu 450 ms.
 *      - Dạng sản xuất/xếp câu/gõ: tối thiểu 800 ms.
 *   2) Cửa sổ theo dõi chuỗi hành vi trong phiên (`SessionGamingDetector`):
 *      - Bấm liên hoàn quá nhanh (`rapid-burst`: ≥3 câu liên tiếp < 900 ms).
 *      - Spam cùng 1 vị trí đáp án (`same-slot-spam`: ≥4 câu MCQ liên tiếp chọn đúng 1 ô với tốc độ < 1.400 ms).
 *      - Đánh bừa ngẫu nhiên (`random-guessing`: ≥5 câu gần nhất trung vị < 1.100 ms & tỉ lệ đúng ≤ 40%).
 */

import { getAgeBandPolicy, type AgeBand } from './ageBandPolicy';
import { onDbCleared } from './db';
import { onAccountScopeChange } from './storageGuard';

export type SuspiciousGuessReason = 'too-fast' | 'rapid-burst' | 'same-slot-spam' | 'random-guessing';

export interface GuessEvaluationInput {
  kind: string;
  responseMs?: number;
  ok: boolean;
  /** Chỉ số vị trí phương án trắc nghiệm (0..3) nếu là câu MCQ. */
  optionIndex?: number;
  /** Band tuổi tường minh (nếu bỏ trống sẽ lấy theo band đang hoạt động của hồ sơ). */
  ageBand?: AgeBand;
}

export interface GuessEvaluationResult {
  suspicious: boolean;
  reason?: SuspiciousGuessReason;
  minExpectedMs: number;
  noticeVi?: string;
  /** True khi lượt này được miễn chống bấm bừa theo chính sách band tuổi (band 4–6 — DT2-002). */
  exemptByAgeBand?: boolean;
}

let activeAgeBandHint: AgeBand | undefined;

onAccountScopeChange(() => {
  activeAgeBandHint = undefined;
});

onDbCleared(() => {
  activeAgeBandHint = undefined;
});

/** Đồng bộ band tuổi đang hoạt động từ tầng settings (`srsEngine.ts`) cho toàn bộ guard chống bấm bừa. */
export function setActiveAntiGuessingAgeBand(band?: AgeBand): void {
  activeAgeBandHint = band;
}

export function getActiveAntiGuessingAgeBand(): AgeBand | undefined {
  return activeAgeBandHint;
}

/** Band 4–6 được miễn cơ chế chống bấm bừa / đẩy câu làm lại theo đặc tả DT2-002. */
export function isAgeBandExemptFromAntiGuessing(band?: AgeBand): boolean {
  if (!band) return false;
  return getAgeBandPolicy(band).exemptFromAntiGuessing;
}

const LISTEN_KINDS = new Set([
  'listen-meaning',
  'listen-hanzi',
  'listen-target',
  'tone-identify',
  'tone-pair',
  'listen-tap',
]);

const PRODUCTION_KINDS = new Set([
  'word-bank',
  'translate-zh-vi',
  'translate-to-vi',
  'translate-to-target',
]);

/** Ngưỡng thời gian phản hồi tối thiểu có thể xảy ra ở người học thật (ms) theo dạng câu hỏi. */
export function getMinHumanResponseMs(kind: string): number {
  if (PRODUCTION_KINDS.has(kind)) return 800;
  if (LISTEN_KINDS.has(kind)) return 550;
  if (kind === 'quick-speak' || kind === 'stroke-mini' || kind === 'match-pairs') return 500;
  return 450;
}

/** Kiểm tra đơn lẻ 1 lượt trả lời có nhanh phi tự nhiên hay không (dùng được ở cả tầng engine `recordBrainAttempt`). */
export function isImplausiblyFastResponse(kind: string, responseMs?: number, ageBand?: AgeBand): boolean {
  const effectiveBand = ageBand ?? activeAgeBandHint;
  if (isAgeBandExemptFromAntiGuessing(effectiveBand)) {
    return false;
  }
  if (typeof responseMs !== 'number' || !Number.isFinite(responseMs) || responseMs < 0) {
    return false;
  }
  return responseMs < getMinHumanResponseMs(kind);
}

interface RecordedSessionTap {
  kind: string;
  responseMs: number;
  ok: boolean;
  optionIndex?: number;
}

export class SessionGamingDetector {
  private history: RecordedSessionTap[] = [];
  private flaggedCount = 0;
  private readonly explicitAgeBand?: AgeBand;

  constructor(opts?: { ageBand?: AgeBand }) {
    this.explicitAgeBand = opts?.ageBand;
  }

  evaluate(input: GuessEvaluationInput): GuessEvaluationResult {
    const minExpectedMs = getMinHumanResponseMs(input.kind);
    const effectiveBand = input.ageBand ?? this.explicitAgeBand ?? activeAgeBandHint;
    if (isAgeBandExemptFromAntiGuessing(effectiveBand)) {
      return { suspicious: false, minExpectedMs, exemptByAgeBand: true };
    }
    const hasRt = typeof input.responseMs === 'number' && Number.isFinite(input.responseMs) && input.responseMs >= 0;

    if (!hasRt) {
      return { suspicious: false, minExpectedMs };
    }

    const rt = input.responseMs!;
    this.history.push({
      kind: input.kind,
      responseMs: rt,
      ok: input.ok,
      optionIndex: input.optionIndex,
    });
    if (this.history.length > 12) {
      this.history.shift();
    }

    // Luật 1: Bấm nhanh hơn ngưỡng sinh lý tối thiểu cho dạng bài này
    if (rt < minExpectedMs) {
      this.flaggedCount += 1;
      return {
        suspicious: true,
        reason: 'too-fast',
        minExpectedMs,
        noticeVi: 'Bạn bấm quá nhanh trước khi kịp đọc/nghe câu hỏi — lượt này không tính đạt và không cập nhật năng lực.',
      };
    }

    // Luật 2: Bấm liên hoàn quá nhanh (≥ 3 câu liên tiếp đều < 900 ms)
    if (this.history.length >= 3) {
      const last3 = this.history.slice(-3);
      if (last3.every((h) => h.responseMs < 900)) {
        this.flaggedCount += 1;
        return {
          suspicious: true,
          reason: 'rapid-burst',
          minExpectedMs,
          noticeVi: 'Phát hiện chuỗi bấm liên hoàn quá nhanh — hãy chậm lại đọc kỹ câu hỏi (lượt này không tính đạt).',
        };
      }
    }

    // Luật 3: Spam cùng 1 ô đáp án liên tục (≥ 4 câu MCQ liên tiếp cùng optionIndex & trung bình < 1400 ms)
    const mcqRecent = this.history.filter((h) => typeof h.optionIndex === 'number').slice(-4);
    if (mcqRecent.length === 4) {
      const firstSlot = mcqRecent[0].optionIndex;
      const allSameSlot = mcqRecent.every((h) => h.optionIndex === firstSlot);
      const avgRt = mcqRecent.reduce((s, h) => s + h.responseMs, 0) / 4;
      if (allSameSlot && avgRt < 1400) {
        this.flaggedCount += 1;
        return {
          suspicious: true,
          reason: 'same-slot-spam',
          minExpectedMs,
          noticeVi: 'Phát hiện bấm lặp cùng một vị trí đáp án liên tục — lượt này không tính đạt.',
        };
      }
    }

    // Luật 4: Đoán mò ngẫu nhiên (≥ 5 câu gần nhất trung vị < 1100 ms & tỉ lệ đúng ≤ 40%)
    if (this.history.length >= 5) {
      const last5 = this.history.slice(-5);
      const sortedRts = last5.map((h) => h.responseMs).sort((a, b) => a - b);
      const medianRt = sortedRts[2];
      const passRate = last5.filter((h) => h.ok).length / 5;
      if (medianRt < 1100 && passRate <= 0.4) {
        this.flaggedCount += 1;
        return {
          suspicious: true,
          reason: 'random-guessing',
          minExpectedMs,
          noticeVi: 'Phát hiện nhịp đoán mò ngẫu nhiên — lượt này được loại khỏi điểm đạt và năng lực IRT.',
        };
      }
    }

    return { suspicious: false, minExpectedMs };
  }

  getFlaggedCount(): number {
    return this.flaggedCount;
  }

  reset(): void {
    this.history = [];
    this.flaggedCount = 0;
  }
}
