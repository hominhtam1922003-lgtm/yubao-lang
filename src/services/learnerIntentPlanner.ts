/**
 * LearnerIntentEngine & TimeBudgetPlanner (Đợt 2A — v3.0):
 * - Kết nối thực tế `dailyGoalMinutes (5..60)`, `learningGoal`, số thẻ FSRS đến hạn & lỗi sai
 *   thành Kế Hoạch Phiên Học Hôm Nay (Daily Session Plan) theo đơn vị module nguyên khối
 *   (tuyệt đối không cắt xẻ DAG micro-lesson để bảo toàn `prereq-map.json` & `qa:intro-sync`).
 * - Áp dụng Backlog Triage <= 35% quỹ thời gian mỗi ngày để chống sập tinh thần khi nợ nhiều thẻ.
 */
import type { ActiveLanguage, DailyGoalMinutes, LearningGoalId } from './db';
import { escapeHtml } from '../utils/html';

export interface DailyPlanBlock {
  id: 'review' | 'core' | 'practice';
  titleVi: string;
  subtitleVi: string;
  minutes: number;
  href: string;
  ctaVi: string;
  badgeVi: string;
}

export interface DailySessionPlan {
  totalMinutes: number;
  goalId: LearningGoalId;
  goalLabelVi: string;
  reviewTriageCount: number;
  deferredReviewCount: number;
  coreLessonCount: number;
  estimatedWords: number;
  estimatedXp: number;
  blocks: DailyPlanBlock[];
  peakEndHeadlineVi: string;
}

const GOAL_META: Record<LearningGoalId, { labelVi: string; practiceKind: 'radio' | 'songs' | 'stories' | 'exam' | 'hanzi' }> = {
  hsk_full: { labelVi: 'Trọn bộ chuẩn 4 kỹ năng', practiceKind: 'exam' },
  work_business: { labelVi: 'Công sở & Kinh doanh', practiceKind: 'exam' },
  travel_crash: { labelVi: 'Du lịch cấp tốc 14 ngày', practiceKind: 'radio' },
  daily_life: { labelVi: 'Giao tiếp đời sống & Nhạc', practiceKind: 'songs' },
  taiwan_trad: { labelVi: 'Phồn thể · Đài Loan', practiceKind: 'hanzi' },
  study_abroad: { labelVi: 'Du học & Học thuật', practiceKind: 'stories' },
  kids: { labelVi: 'Học vui cho bé', practiceKind: 'stories' },
};

export function normalizeLearningGoal(raw?: string, fallbackReason?: string): LearningGoalId {
  const v = (raw || fallbackReason || 'daily_life').trim();
  if (
    v === 'hsk_full' ||
    v === 'work_business' ||
    v === 'travel_crash' ||
    v === 'daily_life' ||
    v === 'taiwan_trad' ||
    v === 'study_abroad' ||
    v === 'kids'
  ) {
    return v;
  }
  if (v === 'career') return 'work_business';
  if (v === 'exam') return 'hsk_full';
  if (v === 'travel') return 'travel_crash';
  if (v === 'culture') return 'study_abroad';
  return 'daily_life';
}

export function buildDailySessionPlan(opts: {
  lang: ActiveLanguage;
  dailyGoalMinutes: DailyGoalMinutes | number;
  learningGoal?: LearningGoalId;
  reason?: string;
  dueCardsCount: number;
  mistakeCount: number;
  nextLessonTitle: string;
  nextLessonHref: string;
  isSilentMode?: boolean;
  isPreschool?: boolean;
}): DailySessionPlan {
  const totalMin = Math.max(5, Math.min(60, Math.round(Number(opts.dailyGoalMinutes) || 10)));
  const goalId: LearningGoalId = opts.isPreschool
    ? 'kids'
    : normalizeLearningGoal(opts.learningGoal, opts.reason);
  const meta = GOAL_META[goalId];

  // Backlog Triage: dành tối đa 35% quỹ thời gian cho ôn thẻ FSRS (~4 thẻ/phút), tránh quá tải nợ thẻ
  const maxReviewMin = opts.dueCardsCount > 0 ? Math.max(2, Math.floor(totalMin * 0.35)) : 0;
  const maxReviewCardsByBudget = maxReviewMin * 4;
  const reviewTriageCount = opts.dueCardsCount > 0 ? Math.min(opts.dueCardsCount, Math.max(4, maxReviewCardsByBudget)) : 0;
  const deferredReviewCount = Math.max(0, opts.dueCardsCount - reviewTriageCount);
  const actualReviewMin = reviewTriageCount > 0 ? Math.max(2, Math.min(maxReviewMin, Math.ceil(reviewTriageCount / 4))) : 0;

  // Quỹ còn lại chia cho Bài học cốt lõi (mỗi micro-lesson ~4 phút, tối thiểu 1 bài) + Luyện tập ứng dụng
  const remainingAfterReview = Math.max(3, totalMin - actualReviewMin);
  const hasPracticeRoom = remainingAfterReview >= 7;
  const practiceMin = hasPracticeRoom ? Math.max(3, Math.round(remainingAfterReview * 0.32)) : 0;
  const coreMin = Math.max(3, remainingAfterReview - practiceMin);
  const coreLessonCount = Math.max(1, Math.min(5, Math.round(coreMin / 4)));

  const blocks: DailyPlanBlock[] = [];

  if (reviewTriageCount > 0) {
    blocks.push({
      id: 'review',
      titleVi: `Ôn nóng ${reviewTriageCount} thẻ đến hạn`,
      subtitleVi:
        deferredReviewCount > 0
          ? `Backlog Triage ≤35% · tạm hoãn ${deferredReviewCount} thẻ sang mai để không quá tải`
          : 'Củng cố trí nhớ dài hạn FSRS trước khi nạp từ mới',
      minutes: actualReviewMin,
      href: '#/review',
      ctaVi: 'Ôn ngay',
      badgeVi: `${actualReviewMin}p`,
    });
  }

  blocks.push({
    id: 'core',
    titleVi: `${coreLessonCount} bài cốt lõi theo thứ tự`,
    subtitleVi: opts.nextLessonTitle,
    minutes: coreMin,
    href: opts.nextLessonHref,
    ctaVi: 'Vào học',
    badgeVi: `${coreMin}p`,
  });

  if (practiceMin > 0) {
    const langPrefix = opts.lang === 'zh' ? '#' : `#/${opts.lang}`;
    let pTitle = 'Đọc truyện tương tác';
    let pSub = 'Đọc ngữ cảnh thực tế & chạm tra từ nhanh';
    let pHref = `${langPrefix}/stories`;

    if (opts.isSilentMode) {
      pTitle = opts.lang === 'zh' ? 'Viết nét & Bộ thủ (Im lặng)' : 'Đọc truyện tương tác (Im lặng)';
      pSub = 'Phù hợp Chế độ Im lặng 30p — không cần bật loa hay micro';
      pHref = opts.lang === 'zh' ? '#/hanzi' : `${langPrefix}/stories`;
    } else if (meta.practiceKind === 'radio') {
      pTitle = 'Radio & Phản xạ nghe nói';
      pSub = 'Luyện tai 2 tốc độ & hội thoại tình huống nhanh';
      pHref = `${langPrefix}/radio`;
    } else if (meta.practiceKind === 'songs') {
      pTitle = 'SingLab · Học qua bài hát';
      pSub = 'Luyện nhịp phát âm tự nhiên theo lời đồng bộ';
      pHref = '#/songs';
    } else if (meta.practiceKind === 'hanzi' && opts.lang === 'zh') {
      pTitle = 'Tập viết nét & Bộ thủ';
      pSub = 'Luyện mặt chữ Phồn thể / Giản thể chuẩn thứ tự nét';
      pHref = '#/hanzi';
    } else if (meta.practiceKind === 'exam') {
      pTitle = opts.mistakeCount > 0 ? `Vá ${opts.mistakeCount} lỗi sai & Kiểm tra` : 'Kiểm tra tổng hợp 4 kỹ năng';
      pSub = 'Đo độ chắc kiến thức trong khung giờ chuẩn';
      pHref = opts.lang === 'zh' ? '#/exam-hall' : `#/${opts.lang}/mock-test`;
    }

    blocks.push({
      id: 'practice',
      titleVi: pTitle,
      subtitleVi: pSub,
      minutes: practiceMin,
      href: pHref,
      ctaVi: 'Luyện',
      badgeVi: `${practiceMin}p`,
    });
  }

  const estimatedWords = coreLessonCount * (opts.isPreschool ? 3 : 5) + Math.min(reviewTriageCount, 12);
  const estimatedXp = coreLessonCount * 20 + reviewTriageCount * 2 + (practiceMin > 0 ? 15 : 0);

  return {
    totalMinutes: totalMin,
    goalId,
    goalLabelVi: meta.labelVi,
    reviewTriageCount,
    deferredReviewCount,
    coreLessonCount,
    estimatedWords,
    estimatedXp,
    blocks,
    peakEndHeadlineVi: `Hoàn tất gói ${totalMin} phút hôm nay: nắm chắc ~${estimatedWords} từ & nhận khoảng +${estimatedXp} XP.`,
  };
}

export function renderDailyPlanCardHtml(plan: DailySessionPlan): string {
  const colsCls = plan.blocks.length === 3 ? 'is-plan-3' : plan.blocks.length === 2 ? 'is-plan-2' : 'is-plan-1';
  return `
    <section class="clay-card yc-daily-plan-card" data-daily-plan-card>
      <div class="yc-daily-plan-head">
        <div>
          <span class="yc-daily-plan-kicker">Kế hoạch hôm nay · ${plan.totalMinutes} phút · ${escapeHtml(plan.goalLabelVi)}</span>
          <div class="yc-daily-plan-sub">${escapeHtml(plan.peakEndHeadlineVi)}</div>
        </div>
      </div>
      <div class="yc-daily-plan-grid ${colsCls}">
        ${plan.blocks
          .map(
            (b, i) => `
          <a href="${escapeHtml(b.href)}" class="yc-plan-step" data-daily-plan-block="${b.id}">
            <div class="yc-plan-step-top">
              <span class="yc-plan-step-idx">Bước ${i + 1}</span>
              <span class="yc-plan-step-min">${escapeHtml(b.badgeVi)}</span>
            </div>
            <div class="yc-plan-step-title">${escapeHtml(b.titleVi)}</div>
            <div class="yc-plan-step-sub">${escapeHtml(b.subtitleVi)}</div>
          </a>
        `,
          )
          .join('')}
      </div>
    </section>
  `;
}
