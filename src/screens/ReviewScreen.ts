import { safeConfetti as confetti } from '../utils/safeConfetti';
import { State } from 'ts-fsrs';
import { renderAppShell } from '../components/AppShell';
import { renderLangFlagSvg } from '../components/uiFlags';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { mountWeaknessAdvisorCard } from '../components/WeaknessAdvisorCard';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { audioService } from '../services/audioPlayer';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { evaluateTextAgeGate } from '../services/ageContentGate';
import { renderConceptVisualBadgeHtml } from '../services/earlyLearnerAdapter';
import type { SrsCardRecord } from '../services/db';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { emitProgressMutated, safeScopedGetItem, safeScopedSetItem } from '../services/storageGuard';
import { getBookmarkedCardKeys, getStudyPrefs, isCardBookmarked, toggleBookmarkedCard } from '../services/studyPrefs';
import { getTrustedIsoDate } from '../services/trustedClock';
import {
  buyPracticePassWithGems,
  currentWeekKey,
  ensureProgress,
  ensureSettings,
  filterDueCards,
  getAllCards,
  getGems,
  getWeeklyPracticePassStatus,
  PRACTICE_PASS_GEM_PRICE,
  previewIntervals,
  restoreCardSnapshotForUndo,
  reviewCardAndAward,
} from '../services/srsEngine';
import type { ReviewRating } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

function cardLang(c: SrsCardRecord): 'zh' | 'en' | 'ja' {
  if (c.tags.some((t) => t.startsWith('en-'))) return 'en';
  if (c.tags.some((t) => t.startsWith('ja-'))) return 'ja';
  return 'zh';
}

const REVIEW_TODAY_COUNT_KEY = 'yubao-fsrs-reviewed-today-v1';

function loadReviewedTodayCount(): number {
  try {
    const raw = safeScopedGetItem(REVIEW_TODAY_COUNT_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed.date === getTrustedIsoDate() && typeof parsed.count === 'number' && parsed.count >= 0) {
      return Math.floor(parsed.count);
    }
  } catch {
    // ignore corrupted storage
  }
  return 0;
}

function saveReviewedTodayCount(count: number): void {
  safeScopedSetItem(
    REVIEW_TODAY_COUNT_KEY,
    JSON.stringify({ date: getTrustedIsoDate(), count: Math.max(0, Math.floor(count)) }),
    'ReviewScreen:saveReviewedToday',
  );
}

export async function renderReviewScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings, rawAllCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);
  const activeBand = resolveEffectiveAgeBand(settings);
  // B1: Lọc hàng đợi FSRS theo nhóm tuổi để không cho từ doanh nghiệp/BCT/người lớn lọt vào hồ sơ trẻ em
  const allCards =
    activeBand === 'adult'
      ? rawAllCards
      : rawAllCards.filter((c) => {
          if (/^w-bc-/i.test(c.itemId)) return false;
          const probe = `${c.hanzi ?? ''} ${c.meaningVi ?? ''} ${c.example?.hanzi ?? ''} ${c.example?.vi ?? ''}`;
          return !evaluateTextAgeGate(probe, activeBand);
        });
  const activeLang = settings.activeLang ?? 'zh';
  // Wave 15 (#10): Giữ nguyên trường ngôn ngữ đang học khi vào Ôn tập thông minh
  const body = renderAppShell({ root, lang: activeLang, progress, settings });
  let focusedWeeklyPass = false;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('yubao-review-focus') === 'weekly-pass') {
      focusedWeeklyPass = true;
      sessionStorage.removeItem('yubao-review-focus');
    }
  } catch {
    // ignore private mode
  }
  const hasCardsForActive = allCards.some((c) => cardLang(c) === activeLang);
  let langFilter: 'all' | 'zh' | 'en' | 'ja' = hasCardsForActive ? activeLang : 'all';
  let filter: 'due' | 'weak' | 'bookmarked' | 'all' = 'due';
  let queue: SrsCardRecord[] = [];
  let idx = 0;
  let flipped = false;
  let reviewed = 0;
  // Cụm M (99): Lưu bền bộ đếm "Đã ôn" theo ngày để tải lại trang không bị reset về 0
  let totalReviewedInVisit = loadReviewedTodayCount();
  let sessionXpEarned = 0;
  let questCreditedForQueue = false;
  // Lỗi 144: Lưu snapshot thẻ vừa chấm gần nhất để hỗ trợ Hoàn tác (Undo)
  let lastUndo: {
    cardBefore: SrsCardRecord;
    prevIdx: number;
    wasRemovedFromQueue: boolean;
    wasEarlyPractice: boolean;
    xpAwarded: number;
    gemsAwarded: number;
    wasDue: boolean;
  } | null = null;
  let undoNotice = '';
  let queueGeneration = 0;
  let ratingBusy = false;
  let disposed = false;
  let commuteActive = false;
  let commutePhase: 'slow' | 'meaning' | 'normal' | 'recall' = 'slow';
  let commuteTimer: number | null = null;
  let showFrontPhonetic = settings.pinyinMode !== 'off';
  let cleanupAdvisorCard: (() => void) | null = null;
  let advisorHostEl: HTMLDivElement | null = null;
  let mountedAdvisorLang: 'zh' | 'en' | 'ja' | null = null;

  const getLangFiltered = () =>
    langFilter === 'all' ? allCards : allCards.filter((c) => cardLang(c) === langFilter);

  const stopCommuteMode = () => {
    commuteActive = false;
    commutePhase = 'slow';
    if (commuteTimer !== null) {
      window.clearTimeout(commuteTimer);
      commuteTimer = null;
    }
  };

  const runCommuteStep = () => {
    if (disposed || !commuteActive || queue.length === 0) {
      stopCommuteMode();
      return;
    }
    if (idx >= queue.length) idx = 0;
    if (commuteTimer !== null) {
      window.clearTimeout(commuteTimer);
      commuteTimer = null;
    }
    if (commutePhase === 'slow') {
      flipped = false;
      render();
      playCard(0.76);
      commuteTimer = window.setTimeout(() => {
        commutePhase = 'meaning';
        runCommuteStep();
      }, 2400);
    } else if (commutePhase === 'meaning') {
      flipped = true;
      render();
      commuteTimer = window.setTimeout(() => {
        commutePhase = 'normal';
        runCommuteStep();
      }, 1400);
    } else if (commutePhase === 'normal') {
      render();
      playCard(0.98);
      commuteTimer = window.setTimeout(() => {
        commutePhase = 'recall';
        runCommuteStep();
      }, 2400);
    } else {
      render();
      commuteTimer = window.setTimeout(() => {
        if (disposed || !commuteActive || queue.length === 0) return;
        idx = (idx + 1) % queue.length;
        commutePhase = 'slow';
        runCommuteStep();
      }, 2600);
    }
  };

  const startCommuteMode = () => {
    if (queue.length === 0) return;
    stopCommuteMode();
    commuteActive = true;
    commutePhase = 'slow';
    runCommuteStep();
  };

  const rebuildQueue = (allowAutoQuickReview = false) => {
    stopCommuteMode();
    const scoped = getLangFiltered();
    if (filter === 'bookmarked') {
      const bmSet = new Set(getBookmarkedCardKeys());
      queue = scoped.filter((c) => bmSet.has(c.key));
    } else {
      queue = filterDueCards(scoped, filter);
    }
    // Nếu vừa học xong chưa có thẻ đến hạn, tự động chuyển sang ôn nhanh các thẻ đã học thay vì hiện màn hình trống!
    if (allowAutoQuickReview && filter === 'due' && queue.length === 0 && scoped.length > 0) {
      filter = 'all';
      queue = filterDueCards(scoped, 'all');
    }
    queueGeneration += 1;
    idx = 0;
    flipped = false;
    // Reset bộ đếm phiên khi đổi bộ lọc/queue (DT2-068 H202: không dồn reviewed từ queue trước)
    reviewed = 0;
    sessionXpEarned = 0;
    questCreditedForQueue = false;
  };
  rebuildQueue(true);

  const playCard = (rate?: number) => {
    const cur = queue[idx];
    if (!cur) return;
    const effRate = rate ?? getStudyPrefs().defaultAudioRate;
    stopLangSpeech();
    const cl = cardLang(cur);
    if (cur.audio) {
      void audioService.play(cur.audio, effRate).then((ok) => {
        if (!ok) {
          if (cl === 'zh') speakChineseTts(cur.hanzi, effRate);
          else speakLangText(cl, cur.hanzi, effRate);
        }
      });
    } else if (cl === 'en' || cl === 'ja') {
      speakLangText(cl, cur.hanzi, effRate);
    } else {
      speakChineseTts(cur.hanzi, effRate);
    }
  };

  const rateCurrent = async (rating: ReviewRating) => {
    stopCommuteMode();
    const cur = queue[idx];
    if (!cur || !flipped || ratingBusy) return;
    ratingBusy = true;
    const myGen = queueGeneration;
    try {
      const cardBefore: SrsCardRecord = JSON.parse(JSON.stringify(cur)) as SrsCardRecord;
      const isCardDue = filterDueCards([cur], 'due').length > 0;
      undoNotice = '';
      // Cụm M (99): Ở lọc "Tất cả", thẻ CHƯA ĐẾN HẠN chỉ cho ôn xem lại nhanh — KHÔNG chấm lại FSRS / KHÔNG cộng XP vô hạn!
      if (!isCardDue && filter === 'all') {
        audioService.playSfx(rating === 'Again' ? 'err' : 'ok');
        if (myGen !== queueGeneration) return;
        lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: true, xpAwarded: 0, gemsAwarded: 0, wasDue: false };
        reviewed += 1;
        totalReviewedInVisit += 1;
        saveReviewedTodayCount(totalReviewedInVisit);
        if (idx + 1 >= queue.length) {
          confetti({ particleCount: 50, spread: 65, origin: { y: 0.65 } });
        }
        idx += 1;
        flipped = false;
        return;
      }

      // Ghi XP ngay theo từng thẻ cùng giao dịch ôn FSRS (DT2-068: thoát giữa chừng không mất XP, đổi lọc không trả trùng!)
      const res = await reviewCardAndAward(cur, rating, 6);
      const pos = allCards.findIndex((c) => c.key === res.card.key);
      if (pos >= 0) allCards[pos] = res.card;
      audioService.playSfx(rating === 'Again' ? 'err' : 'ok');

      // Nếu người dùng đã đổi bộ lọc trong lúc ghi (bảo vệ thêm tầng generation token — DT2-068 H198)
      if (myGen !== queueGeneration) return;

      reviewed += 1;
      totalReviewedInVisit += 1;
      saveReviewedTodayCount(totalReviewedInVisit);
      sessionXpEarned += res.xpAwarded;
      if (!questCreditedForQueue && (res.wasDue || reviewed >= 3)) {
        questCreditedForQueue = true;
        // Nối phiên ôn FSRS vào Daily Quest Bài học (DT2-067)
        recordDailyQuestProgress({ lessons: 1 });
      }
      // Cụm M (99): Phát tín hiệu cập nhật XP/mục tiêu/nhiệm vụ ở cột phải tức thì ngay khi chấm thẻ
      emitProgressMutated('review:rate');
      if (filter === 'due') {
        const stillDue = filterDueCards([res.card], 'due').length > 0;
        if (!stillDue) {
          lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: true, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue };
          queue.splice(idx, 1);
          if (queue.length === 0) {
            confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          }
          if (idx >= queue.length) idx = queue.length;
        } else {
          lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue };
          queue[idx] = res.card;
          if (idx + 1 >= queue.length) {
            confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          }
          idx += 1;
        }
      } else {
        lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue };
        if (idx + 1 >= queue.length) {
          confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
        }
        idx += 1;
      }
      flipped = false;
    } finally {
      ratingBusy = false;
      if (!disposed) render();
    }
  };

  const undoLastRating = async () => {
    if (!lastUndo || ratingBusy) return;
    ratingBusy = true;
    try {
      const snap = lastUndo;
      lastUndo = null;
      if (!snap.wasEarlyPractice) {
        await restoreCardSnapshotForUndo(snap.cardBefore, {
          xpAwarded: snap.xpAwarded,
          gemsAwarded: snap.gemsAwarded,
          wasDue: snap.wasDue,
        });
        sessionXpEarned = Math.max(0, sessionXpEarned - snap.xpAwarded);
        const pos = allCards.findIndex((c) => c.key === snap.cardBefore.key);
        if (pos >= 0) allCards[pos] = snap.cardBefore;
      }
      if (snap.wasRemovedFromQueue) {
        queue.splice(Math.min(snap.prevIdx, queue.length), 0, snap.cardBefore);
      } else if (queue[snap.prevIdx]) {
        queue[snap.prevIdx] = snap.cardBefore;
      }
      idx = Math.max(0, Math.min(snap.prevIdx, Math.max(0, queue.length - 1)));
      reviewed = Math.max(0, reviewed - 1);
      totalReviewedInVisit = Math.max(0, totalReviewedInVisit - 1);
      saveReviewedTodayCount(totalReviewedInVisit);
      flipped = true;
      undoNotice = `Đã hoàn tác chấm thẻ "${snap.cardBefore.hanzi}" — bạn có thể chấm lại ngay.`;
      scheduleNoticeExpiry();
    } finally {
      ratingBusy = false;
      if (!disposed) render();
    }
  };

  let liveProgress = progress;
  let passRenewNotice = '';
  let passRenewErr = false;
  let noticeExpireTimer: number | null = null;
  const scheduleNoticeExpiry = () => {
    if (noticeExpireTimer !== null) window.clearTimeout(noticeExpireTimer);
    noticeExpireTimer = window.setTimeout(() => {
      noticeExpireTimer = null;
      if (disposed) return;
      if (undoNotice || passRenewNotice) {
        undoNotice = '';
        passRenewNotice = '';
        render();
      }
    }, 5000);
  };

  const render = () => {
    const passStatus = getWeeklyPracticePassStatus(liveProgress);
    const requestedWeeklyPass = typeof window !== 'undefined' && window.location.hash.includes('pass=weekly');
    const langScoped = getLangFiltered();
    const dueCount = filterDueCards(langScoped, 'due').length;
    const weakCount = filterDueCards(langScoped, 'weak').length;
    const bmKeySet = new Set(getBookmarkedCardKeys());
    const bookmarkedCount = langScoped.filter((c) => bmKeySet.has(c.key)).length;
    const zhCount = allCards.filter((c) => cardLang(c) === 'zh').length;
    const enCount = allCards.filter((c) => cardLang(c) === 'en').length;
    const jaCount = allCards.filter((c) => cardLang(c) === 'ja').length;
    // Cụm I (53): Chấm Dễ 1 lần (reps === 1) chỉ là "Đang củng cố", cần >= 2 lần ôn đạt & stability >= 7 ngày mới tính "Thành thạo"
    const masteredCount = langScoped.filter(
      (c) => c.card.state === State.Review && c.card.stability >= 7 && (c.card.reps ?? 0) >= 2,
    ).length;
    const learningCount = langScoped.filter(
      (c) =>
        c.card.state === State.Learning ||
        c.card.state === State.Relearning ||
        (c.card.state === State.Review && (c.card.stability < 7 || (c.card.reps ?? 0) < 2)),
    ).length;
    const newCount = Math.max(0, langScoped.length - masteredCount - learningCount);
    const cur = queue[idx];

    const weeklyPassBannerHtml =
      passStatus.state === 'active'
        ? `<div id="weekly-pass-section" data-rv-weekly-pass-section data-rv-pass-active style="margin-bottom:14px;padding:12px 14px;border-radius:12px;background:var(--ac-brand-soft);border:${focusedWeeklyPass ? '2.5px' : '1.5px'} solid var(--ac-brand);font-size:13px;font-weight:700;color:var(--ac-brand-text);${focusedWeeklyPass ? 'box-shadow:0 0 0 3px var(--ac-brand-ring);' : ''}">
             ✓ Gói Luyện Tuần đang bật (+50% XP mỗi thẻ đến hạn · áp dụng cả 3 ngôn ngữ) · Hạn dùng: hết Chủ nhật (${escapeHtml(passStatus.expiryDateIso)}).
           </div>`
        : passStatus.state === 'expired' || requestedWeeklyPass || focusedWeeklyPass
          ? `<div id="weekly-pass-section" data-rv-weekly-pass-section data-rv-pass-expired style="margin-bottom:14px;padding:12px 14px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);font-size:13px;color:var(--ac-ink);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
               <div>
                 <div style="font-weight:800;color:var(--ac-err-deep);">Gói Luyện Tuần đã hết hạn${passStatus.lastExpiredDateIso ? ` (hết ngày ${escapeHtml(passStatus.lastExpiredDateIso)})` : ''}</div>
                 <div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:2px;">Quyền lợi +50% XP ôn thẻ đã tạm khoá. Gia hạn cho tuần mới (hạn hết Chủ nhật ${escapeHtml(passStatus.expiryDateIso)}) để tiếp tục nhận thưởng.</div>
               </div>
               <button type="button" class="btn btn-sm btn-comm" data-rv-renew-pass>Gia hạn ngay · ${PRACTICE_PASS_GEM_PRICE} Ngọc</button>
             </div>`
          : '';

    const headerHtml = `
      <div style="margin-bottom:16px;">
        <h1 style="margin:0 0 4px;font-size:23px;font-weight:800;color:var(--ac-ink);">Ôn tập Thông minh</h1>
        <div style="font-size:14px;color:var(--ac-muted);">Tự động nhắc ôn đúng lúc cho cả 3 ngôn ngữ Trung · Anh · Nhật. Phím tắt: <strong>Space</strong> lật · <strong>1–4</strong> chấm · <strong>R</strong> nghe lại · <strong>P</strong> bật/tắt Pinyin.</div>
      </div>
      ${weeklyPassBannerHtml}
      ${passRenewNotice ? `<div data-rv-pass-notice role="status" style="margin-bottom:12px;padding:9px 12px;border-radius:10px;background:${passRenewErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};border:1px solid ${passRenewErr ? 'var(--ac-err)' : 'var(--ac-brand)'};font-size:12.5px;font-weight:700;color:${passRenewErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(passRenewNotice)}</div>` : ''}

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px;">
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;">Thẻ mới</div>
          <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">${newCount}</div>
        </div>
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-gold-deep);text-transform:uppercase;">Đang củng cố</div>
          <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">${learningCount}</div>
        </div>
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Thành thạo (≥7 ngày)</div>
          <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">${masteredCount}</div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <span data-rv-scope-label style="font-size:12px;font-weight:800;color:var(--ac-muted);margin-right:2px;">Phạm vi ngôn ngữ:</span>
        ${(
          [
            ['all', `Tất cả 3 ngôn ngữ (${allCards.length})`],
            ['zh', `${renderLangFlagSvg('zh')}<span>Hoa (${zhCount})</span>`],
            ['en', `${renderLangFlagSvg('en')}<span>Anh (${enCount})</span>`],
            ['ja', `${renderLangFlagSvg('ja')}<span>Nhật (${jaCount})</span>`],
          ] as const
        )
          .map(
            ([id, lbl]) => `
          <button type="button" class="btn btn-sm ${langFilter === id ? 'btn-comm' : 'btn-soft'}" data-rv-lang="${id}">${lbl}</button>
        `,
          )
          .join('')}
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
        <span data-rv-status-label style="font-size:12px;font-weight:800;color:var(--ac-muted);margin-right:2px;">Trạng thái (${langFilter === 'all' ? 'cả 3 ngôn ngữ' : langFilter === 'zh' ? 'Tiếng Trung' : langFilter === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}):</span>
        <button type="button" class="btn btn-sm ${filter === 'due' ? 'btn-listen' : 'btn-soft'}" data-rv-f="due">Đến hạn (${dueCount})</button>
        <button type="button" class="btn btn-sm ${filter === 'weak' ? 'btn-listen' : 'btn-soft'}" data-rv-f="weak">Thẻ yếu (${weakCount})</button>
        <button type="button" class="btn btn-sm ${filter === 'bookmarked' ? 'btn-listen' : 'btn-soft'}" data-rv-f="bookmarked">Đánh dấu ★ (${bookmarkedCount})</button>
        <button type="button" class="btn btn-sm ${filter === 'all' ? 'btn-listen' : 'btn-soft'}" data-rv-f="all">Tất cả trong phạm vi (${langScoped.length})</button>
        ${queue.length > 0 ? `<button type="button" class="btn btn-sm ${commuteActive ? 'btn-comm' : 'btn-soft'}" data-rv-commute-btn>${commuteActive ? '⏹ Dừng nghe rảnh tay' : '🎧 Nghe rảnh tay'}</button>` : ''}
        ${lastUndo ? `<button type="button" class="btn btn-sm btn-soft" data-rv-undo style="margin-left:auto;">↩ Hoàn tác thẻ vừa chấm</button>` : ''}
      </div>
      <div data-rv-advisor-slot></div>
      ${undoNotice ? `<div data-rv-undo-notice role="status" style="margin-bottom:12px;padding:8px 12px;border-radius:10px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(undoNotice)}</div>` : ''}
    `;

    const bindFilters = () => {
      body.querySelectorAll<HTMLElement>('[data-rv-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          if (ratingBusy) return; // Chặn đua đổi bộ lọc khi đang ghi thẻ (DT2-068 H198)
          langFilter = b.dataset.rvLang as typeof langFilter;
          filter = 'due';
          rebuildQueue(true);
          render();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-rv-f]').forEach((b) => {
        b.addEventListener('click', () => {
          if (ratingBusy) return;
          filter = b.dataset.rvF as typeof filter;
          rebuildQueue();
          render();
        });
      });
      body.querySelector('[data-rv-undo]')?.addEventListener('click', () => {
        void undoLastRating();
      });
      body.querySelector('[data-rv-commute-btn]')?.addEventListener('click', () => {
        audioService.playSfx('toggle');
        if (commuteActive) {
          stopCommuteMode();
          audioService.stop();
          stopLangSpeech();
          render();
        } else {
          startCommuteMode();
        }
      });
      body.querySelectorAll('[data-rv-renew-pass]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const curGems = getGems(liveProgress);
          if (curGems < PRACTICE_PASS_GEM_PRICE) {
            passRenewErr = true;
            passRenewNotice = `Cần ${PRACTICE_PASS_GEM_PRICE} Ngọc để mở Gói Luyện Tuần (bạn hiện có ${curGems} Ngọc).`;
            scheduleNoticeExpiry();
            render();
            return;
          }
          openConfirmActionModal({
            modalKey: 'review-renew-practice-pass',
            titleVi: 'Xác nhận gia hạn Gói Luyện Tuần?',
            bodyVi: `Bạn sẽ dùng ${PRACTICE_PASS_GEM_PRICE} Ngọc để mở Gói Luyện Tuần (+50% XP ôn thẻ, hạn dùng: hết Chủ nhật ${passStatus.expiryDateIso}).`,
            confirmLabelVi: `Gia hạn (${PRACTICE_PASS_GEM_PRICE} Ngọc)`,
            onConfirm: async () => {
              const res = await buyPracticePassWithGems(`weekly-drill:${currentWeekKey()}`, PRACTICE_PASS_GEM_PRICE);
              if (res.ok && res.progress) {
                liveProgress = res.progress;
                passRenewErr = false;
                passRenewNotice = 'Đã gia hạn Gói Luyện Tuần thành công (+50% XP ôn thẻ đến hạn)!';
              } else {
                passRenewErr = true;
                passRenewNotice = res.error ?? 'Không thể gia hạn Gói Luyện Tuần lúc này.';
              }
              scheduleNoticeExpiry();
              render();
            },
          });
        });
      });
    };

    const mountAdvisorSlot = () => {
      const advSlot = body.querySelector<HTMLElement>('[data-rv-advisor-slot]');
      if (!advSlot || activeBand === '4-6') {
        cleanupAdvisorCard?.();
        cleanupAdvisorCard = null;
        return;
      }
      const advisorLang: 'zh' | 'en' | 'ja' = langFilter === 'all' ? activeLang : langFilter;
      if (advisorHostEl && mountedAdvisorLang === advisorLang) {
        advSlot.innerHTML = '';
        advSlot.appendChild(advisorHostEl);
        return;
      }
      cleanupAdvisorCard?.();
      cleanupAdvisorCard = null;
      mountedAdvisorLang = advisorLang;
      advisorHostEl = document.createElement('div');
      advSlot.innerHTML = '';
      advSlot.appendChild(advisorHostEl);
      const studiedForLang = allCards.filter((c) => cardLang(c) === advisorLang);
      const taughtZhWords: WordItem[] =
        advisorLang === 'zh'
          ? studiedForLang.map((c) => ({
              id: c.itemId,
              hanzi: c.hanzi,
              pinyin: c.pinyin,
              meaningVi: c.meaningVi,
              radical: '',
              level: 1,
              audio: c.audio,
              examples: c.example ? [c.example] : [],
            }))
          : [];
      const taughtLangWords: LangVocabItem[] =
        advisorLang !== 'zh'
          ? studiedForLang.map((c) => ({
              id: c.itemId,
              unitId: 1,
              text: c.hanzi,
              phonetic: c.pinyin,
              meaningVi: c.meaningVi,
              example: c.example
                ? { target: c.example.hanzi, reading: c.example.pinyin, vi: c.example.vi }
                : { target: c.hanzi, vi: c.meaningVi },
            }))
          : [];
      cleanupAdvisorCard = mountWeaknessAdvisorCard(advisorHostEl, {
        lang: advisorLang,
        ageBand: activeBand,
        variant: 'full',
        taughtZhWords,
        taughtLangWords,
      });
    };

    if (requestedWeeklyPass && passStatus.state !== 'active') {
      body.innerHTML = `
        ${headerHtml}
        <section class="clay-card" data-rv-weekly-pass-locked style="padding:32px 24px;text-align:center;">
          <h2 style="margin:0 0 8px;font-size:21px;color:var(--ac-ink);">Gói Luyện Tuần đã hết hạn</h2>
          <p style="margin:0 0 18px;font-size:14.5px;color:var(--ac-muted);">
            Gói Luyện Tuần của tuần trước đã kết thúc nên không thể tiếp tục vào chế độ thưởng +50% XP. Bạn có thể gia hạn gói tuần mới ở nút phía trên hoặc ôn thẻ thường miễn phí.
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-rv-renew-pass>Gia hạn Gói Luyện Tuần (${PRACTICE_PASS_GEM_PRICE} Ngọc)</button>
            <a href="#/review" class="btn btn-soft">Mở Ôn tập thường miễn phí</a>
          </div>
        </section>
      `;
      bindFilters();
      mountAdvisorSlot();
      return;
    }

    if (!cur) {
      const emptyHeading =
        reviewed > 0
          ? `Xuất sắc! Đã ôn xong ${reviewed} thẻ${sessionXpEarned > 0 ? ` (+${sessionXpEarned} XP)` : ''}`
          : langScoped.length === 0
            ? 'Chưa có thẻ nào trong mục này'
            : filter === 'weak'
              ? 'Hiện chưa có thẻ yếu nào'
              : 'Bạn đã hoàn thành toàn bộ thẻ đến hạn!';
      const emptyDesc =
        langScoped.length === 0
          ? 'Hoàn thành Bài 1 ở bất kỳ ngôn ngữ nào để tự động nạp thẻ vào kho ôn tập.'
          : filter === 'weak' && reviewed === 0
            ? 'Tuyệt vời — chưa có thẻ nào bị trả lời sai hoặc đánh dấu khó trong mục này. Chuyển sang "Đến hạn" hoặc "Tất cả" để tiếp tục ôn.'
            : 'Chuyển sang tab "Tất cả" để ôn sớm hoặc tiếp tục Lộ trình học.';
      body.innerHTML = `
        ${headerHtml}
        <section class="clay-card" style="padding:36px 26px;text-align:center;">
          <h2 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);" data-rv-empty-heading>
            ${emptyHeading}
          </h2>
          <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);" data-rv-empty-desc>
            ${emptyDesc}
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            ${langScoped.length > 0 ? `<button type="button" class="btn btn-listen" data-rv-quick-all>Ôn nhanh toàn bộ ${langScoped.length} thẻ đã học</button>` : ''}
            <a href="${settings.activeLang === 'zh' ? '#/path' : `#/${settings.activeLang}/path`}" class="btn btn-comm">Về Lộ trình học →</a>
          </div>
        </section>
      `;
      bindFilters();
      mountAdvisorSlot();
      body.querySelector('[data-rv-quick-all]')?.addEventListener('click', () => {
        filter = 'all';
        rebuildQueue(false);
        render();
      });
      return;
    }

    const intervals = previewIntervals(cur);
    const isCurDue = filterDueCards([cur], 'due').length > 0;
    const cl = cardLang(cur);
    const displayFront = cl === 'zh' ? formatHanziForDisplay(cur.hanzi) : cur.hanzi;
    const langTag = cl === 'zh' ? '中 Hoa Ngữ' : cl === 'en' ? 'EN Anh Ngữ' : '日 Nhật Ngữ';

    const commutePhaseLabel =
      commutePhase === 'slow'
        ? '1/4 · Đang đọc chậm 0.76× để nghe rõ âm'
        : commutePhase === 'meaning'
          ? '2/4 · Hiện nghĩa tiếng Việt'
          : commutePhase === 'normal'
            ? '3/4 · Đọc tốc độ tự nhiên 0.98×'
            : '4/4 · Nghỉ 2.6 giây để bạn đọc nhẩm theo…';

    body.innerHTML = `
      ${headerHtml}
      <section class="clay-card" data-rv-card style="padding:32px 24px;text-align:center;min-height:310px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px;touch-action:pan-y;transition:transform 140ms ease,border-color 140ms ease;position:relative;">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;color:var(--ac-muted);margin-bottom:6px;">
          <span data-rv-queue-counter>${filter === 'due' ? `Thẻ ${idx + 1}/${queue.length} (còn ${Math.max(0, queue.length - idx)} đến hạn)` : `Thẻ ${idx + 1}/${queue.length}`}</span>
          <span class="yw-room-pill" style="padding:2px 9px;font-size:11px;">${langTag}</span>
          <span data-rv-reviewed-counter>Đã ôn: ${totalReviewedInVisit}</span>
        </div>
        ${
          commuteActive
            ? `<div data-rv-commute-banner style="width:100%;max-width:540px;padding:9px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;text-align:left;">
                 <div style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">🎧 Nghe rảnh tay · ${escapeHtml(commutePhaseLabel)}</div>
                 <div style="display:flex;gap:6px;">
                   <button type="button" class="btn btn-sm btn-soft" data-rv-commute-next style="padding:3px 9px;font-size:11.5px;">Câu tiếp →</button>
                   <button type="button" class="btn btn-sm btn-soft" data-rv-commute-stop style="padding:3px 9px;font-size:11.5px;">Dừng</button>
                 </div>
               </div>`
            : ''
        }
        <div data-rv-swipe-hint hidden style="position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:4px 12px;border-radius:999px;font-size:12px;font-weight:800;pointer-events:none;"></div>
        ${
          !isCurDue && filter === 'all'
            ? `<div data-rv-early-practice-note style="width:100%;max-width:520px;padding:8px 12px;border-radius:11px;background:var(--ac-gold-soft);border:1px solid var(--ac-gold);color:var(--ac-ink);font-size:12.5px;font-weight:700;">
                 Thẻ này chưa đến hạn ôn — chế độ xem lại nhanh (0 XP, không làm thay đổi lịch ôn).
               </div>`
            : ''
        }

        <div style="display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;">
          ${renderConceptVisualBadgeHtml(cur.meaningVi, cur.hanzi, 54)}
          <div lang="${cl === 'zh' ? 'zh-Hans' : cl}" class="${cl === 'zh' ? 'hanzi' : cl === 'ja' ? 'ja-text' : ''}" style="font-size:44px;font-weight:800;color:var(--ac-ink);">${
            cl === 'ja' && (flipped || showFrontPhonetic) && /[\u4E00-\u9FFF]/.test(cur.hanzi)
              ? renderJapaneseRubyHtml(cur.hanzi, cur.pinyin.split(' · ')[0] ?? cur.pinyin)
              : escapeHtml(displayFront)
          }</div>
        </div>
        ${
          showFrontPhonetic && cur.pinyin
            ? `<div data-rv-front-phonetic class="${cl === 'zh' ? 'pinyin' : cl === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:20px;font-weight:700;color:var(--ac-brand-text);margin-top:-4px;">${
                cl === 'zh'
                  ? colorizeTonePinyin(cur.pinyin)
                  : escapeHtml(
                      cl === 'ja' && cur.pinyin.includes(' · ')
                        ? cur.pinyin.split(' · ').slice(1).join(' · ')
                        : cur.pinyin,
                    )
              }</div>`
            : ''
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-sm btn-listen" data-rv-play="default">Nghe phát âm (R)</button>
          <button type="button" class="btn btn-sm btn-soft" data-rv-play="0.72">Nghe chậm</button>
          ${cur.pinyin ? `<button type="button" class="btn btn-sm ${showFrontPhonetic ? 'btn-comm' : 'btn-soft'}" data-rv-toggle-phonetic aria-pressed="${showFrontPhonetic ? 'true' : 'false'}">${cl === 'zh' ? 'Pinyin' : cl === 'en' ? 'IPA' : 'Phiên âm'}: ${showFrontPhonetic ? 'Bật' : 'Tắt'}</button>` : ''}
          <button type="button" class="btn btn-sm ${isCardBookmarked(cur.key) ? 'btn-comm' : 'btn-soft'}" data-rv-bookmark aria-pressed="${isCardBookmarked(cur.key) ? 'true' : 'false'}">${isCardBookmarked(cur.key) ? '★ Đã đánh dấu' : '☆ Đánh dấu'}</button>
        </div>

        ${
          flipped
            ? `<div style="margin-top:8px;padding:16px 20px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);width:100%;max-width:480px;">
                 <div class="${cl === 'zh' ? 'pinyin' : cl === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:17px;color:var(--ac-brand-text);margin-bottom:4px;">${
                   cl === 'zh'
                     ? colorizeTonePinyin(cur.pinyin)
                     : escapeHtml(
                         cl === 'ja' && cur.pinyin.includes(' · ')
                           ? cur.pinyin.split(' · ').slice(1).join(' · ')
                           : cur.pinyin,
                       )
                 }</div>
                 <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">${escapeHtml(cur.meaningVi)}</div>
                 ${cur.example ? `<div style="font-size:13.5px;color:var(--ac-muted);margin-top:8px;">${escapeHtml(cl === 'zh' ? formatHanziForDisplay(cur.example.hanzi) : cur.example.hanzi)} — ${escapeHtml(cur.example.vi)}</div>` : ''}
               </div>
               <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%;max-width:540px;margin-top:12px;">
                 ${(
                   [
                     ['Again', '1 · Quên', 'btn-soft'],
                     ['Hard', '2 · Khó', 'btn-soft'],
                     ['Good', '3 · Nhớ tốt', 'btn-comm'],
                     ['Easy', '4 · Rất dễ', 'btn-listen'],
                   ] as [ReviewRating, string, string][]
                 )
                   .map(
                     ([r, lbl, cls]) => `
                   <button type="button" class="btn btn-sm ${cls}" data-rv-rate="${r}" style="flex-direction:column;gap:2px;padding:10px 6px;">
                     <span>${lbl}</span>
                     ${!isCurDue && filter === 'all' ? '<span style="font-size:11px;opacity:0.85;">Giữ lịch cũ</span>' : `<span style="font-size:11px;opacity:0.85;">${intervals[r]}</span>`}
                   </button>
                 `,
                   )
                   .join('')}
                </div>
                <div style="font-size:11.5px;color:var(--ac-muted);margin-top:2px;">Mẹo chạm/quẹt: vuốt phải = Nhớ tốt · vuốt trái = Quên (ôn lại)</div>`
            : `<button type="button" class="btn btn-comm" data-rv-flip style="min-width:220px;margin-top:12px;">Lật xem đáp án (Space)</button>`
        }
      </section>
    `;

    bindFilters();
    body.querySelector('[data-rv-commute-next]')?.addEventListener('click', () => {
      if (!commuteActive || queue.length === 0) return;
      idx = (idx + 1) % queue.length;
      commutePhase = 'slow';
      runCommuteStep();
    });
    body.querySelector('[data-rv-commute-stop]')?.addEventListener('click', () => {
      stopCommuteMode();
      audioService.stop();
      stopLangSpeech();
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-rv-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const raw = b.dataset.rvPlay;
        playCard(raw === 'default' ? undefined : Number(raw) || undefined);
      });
    });
    body.querySelector('[data-rv-toggle-phonetic]')?.addEventListener('click', () => {
      showFrontPhonetic = !showFrontPhonetic;
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-rv-bookmark]')?.addEventListener('click', () => {
      if (!cur) return;
      toggleBookmarkedCard(cur.key);
      audioService.playSfx('toggle');
      if (filter === 'bookmarked' && !isCardBookmarked(cur.key)) {
        queue.splice(idx, 1);
        if (idx >= queue.length) idx = Math.max(0, queue.length - 1);
      }
      render();
    });
    body.querySelector('[data-rv-flip]')?.addEventListener('click', () => {
      stopCommuteMode();
      flipped = true;
      playCard(0.96);
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-rv-rate]').forEach((b) => {
      b.addEventListener('click', () => void rateCurrent(b.dataset.rvRate as ReviewRating));
    });

    // Chế độ Quẹt nhanh Flashcard (vuốt phải = Nhớ tốt, vuốt trái = Quên; chưa lật thì vuốt nhẹ để lật)
    const cardEl = body.querySelector<HTMLElement>('[data-rv-card]');
    const swipeHintEl = body.querySelector<HTMLElement>('[data-rv-swipe-hint]');
    if (cardEl) {
      let dragStartX = 0;
      let dragStartY = 0;
      let dragging = false;
      let lastDx = 0;
      cardEl.addEventListener('pointerdown', (ev) => {
        if ((ev.target as HTMLElement)?.closest('button, a, input, textarea')) return;
        dragging = true;
        dragStartX = ev.clientX;
        dragStartY = ev.clientY;
        lastDx = 0;
        cardEl.style.transition = 'none';
      });
      cardEl.addEventListener('pointermove', (ev) => {
        if (!dragging) return;
        const dx = ev.clientX - dragStartX;
        const dy = ev.clientY - dragStartY;
        if (Math.abs(dy) > Math.abs(dx) + 18 && Math.abs(dx) < 25) return;
        lastDx = dx;
        const clamped = Math.max(-110, Math.min(110, dx));
        cardEl.style.transform = `translateX(${clamped * 0.45}px) rotate(${(clamped / 110) * 2.2}deg)`;
        if (swipeHintEl && Math.abs(dx) > 28) {
          swipeHintEl.hidden = false;
          if (!flipped) {
            swipeHintEl.textContent = 'Thả tay để lật đáp án';
            swipeHintEl.style.background = 'var(--ac-brand-soft)';
            swipeHintEl.style.color = 'var(--ac-brand-text)';
          } else if (dx > 0) {
            swipeHintEl.textContent = '→ Quẹt phải: Nhớ tốt';
            swipeHintEl.style.background = 'var(--ac-brand-soft)';
            swipeHintEl.style.color = 'var(--ac-brand-text)';
          } else {
            swipeHintEl.textContent = '← Quẹt trái: Quên (Ôn lại)';
            swipeHintEl.style.background = 'var(--ac-err-soft)';
            swipeHintEl.style.color = 'var(--ac-err-deep)';
          }
        }
      });
      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        cardEl.style.transition = 'transform 140ms ease, border-color 140ms ease';
        cardEl.style.transform = '';
        if (swipeHintEl) swipeHintEl.hidden = true;
        if (!flipped && Math.abs(lastDx) >= 58) {
          stopCommuteMode();
          flipped = true;
          playCard(0.96);
          render();
        } else if (flipped && lastDx >= 78) {
          void rateCurrent('Good');
        } else if (flipped && lastDx <= -78) {
          void rateCurrent('Again');
        }
        lastDx = 0;
      };
      cardEl.addEventListener('pointerup', endDrag);
      cardEl.addEventListener('pointercancel', endDrag);
      cardEl.addEventListener('pointerleave', endDrag);
    }

    mountAdvisorSlot();
  };

  const onKey = (e: KeyboardEvent) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!queue[idx]) return;
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      playCard(0.96);
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      showFrontPhonetic = !showFrontPhonetic;
      render();
      return;
    }
    if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      flipped = true;
      playCard(0.96);
      render();
      return;
    }
    if (flipped) {
      if (e.key === '1') {
        e.preventDefault();
        void rateCurrent('Again');
      } else if (e.key === '2') {
        e.preventDefault();
        void rateCurrent('Hard');
      } else if (e.key === '3') {
        e.preventDefault();
        void rateCurrent('Good');
      } else if (e.key === '4') {
        e.preventDefault();
        void rateCurrent('Easy');
      }
    }
  };
  window.addEventListener('keydown', onKey);

  render();
  return () => {
    disposed = true;
    stopCommuteMode();
    cleanupAdvisorCard?.();
    if (noticeExpireTimer !== null) {
      window.clearTimeout(noticeExpireTimer);
      noticeExpireTimer = null;
    }
    window.removeEventListener('keydown', onKey);
    audioService.stop();
    stopLangSpeech();
  };
}
