import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderAppShell } from '../components/AppShell';
import { renderReviewHubNavHtml } from '../components/HubNav';
import { audioService } from '../services/audioPlayer';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { evaluateTextAgeGate } from '../services/ageContentGate';
import { renderConceptVisualBadgeHtml } from '../services/earlyLearnerAdapter';
import type { SrsCardRecord } from '../services/db';
import { loadLangProgress, recordDailyQuestProgress } from '../services/langProgressStore';
import { resolvePackagedAudioPath, speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { getMistakeCount } from '../services/mistakeBank';
import {
  applyRatingToDoneKeys,
  computeReviewCounts,
  dueTodayCards,
} from '../services/reviewCounts';
import { emitProgressMutated, safeScopedGetItem, safeScopedSetItem } from '../services/storageGuard';
import { getBookmarkedCardKeys, getStudyPrefs, isCardBookmarked, toggleBookmarkedCard } from '../services/studyPrefs';
import { getTrustedIsoDate, getTrustedNowMs } from '../services/trustedClock';
import {
  createVisibilityPausedTimer,
  shouldFadePinyinForCard,
  triageReviewQueue,
} from '../services/smartReviewEngine';
import {
  ensureProgress,
  ensureSettings,
  filterDueCards,
  getAllCards,
  previewIntervals,
  restoreCardSnapshotForUndo,
  reviewCardAndAward,
} from '../services/srsEngine';
import type { ReviewRating } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

function cardLang(c: SrsCardRecord): 'zh' | 'en' | 'ja' {
  if (c.key.startsWith('en:') || c.tags.includes('en') || c.tags.some((t) => t.startsWith('en-'))) return 'en';
  if (c.key.startsWith('ja:') || c.tags.includes('ja') || c.tags.some((t) => t.startsWith('ja-'))) return 'ja';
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

const REVIEW_DONE_TODAY_KEY = 'yubao-fsrs-done-today-v1';

function loadDoneTodayKeys(): Set<string> {
  try {
    const raw = safeScopedGetItem(REVIEW_DONE_TODAY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; keys?: unknown };
    if (parsed.date === getTrustedIsoDate() && Array.isArray(parsed.keys)) {
      return new Set(parsed.keys.filter((k): k is string => typeof k === 'string'));
    }
  } catch {
    // ignore corrupted storage
  }
  return new Set();
}

function saveDoneTodayKeys(keys: ReadonlySet<string>): void {
  safeScopedSetItem(
    REVIEW_DONE_TODAY_KEY,
    JSON.stringify({ date: getTrustedIsoDate(), keys: Array.from(keys) }),
    'ReviewScreen:saveDoneToday',
  );
}

function saveReviewedTodayCount(count: number): void {
  safeScopedSetItem(
    REVIEW_TODAY_COUNT_KEY,
    JSON.stringify({ date: getTrustedIsoDate(), count: Math.max(0, Math.floor(count)) }),
    'ReviewScreen:saveReviewedToday',
  );
}

interface RecallQuestion {
  card: SrsCardRecord;
  options: string[];
  picked: string | null;
  ok: boolean | null;
}

export async function renderReviewScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings, rawAllCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);
  const activeBand = resolveEffectiveAgeBand(settings);
  // B1: Lọc hàng đợi FSRS theo nhóm tuổi để không cho từ doanh nghiệp/người lớn lọt vào hồ sơ trẻ em
  const allCards =
    activeBand === 'adult'
      ? rawAllCards
      : rawAllCards.filter((c) => {
          if (/^w-bc-/i.test(c.itemId)) return false;
          const probe = `${c.hanzi ?? ''} ${c.meaningVi ?? ''} ${c.example?.hanzi ?? ''} ${c.example?.vi ?? ''}`;
          return !evaluateTextAgeGate(probe, activeBand);
        });
  const activeLang = settings.activeLang ?? 'zh';
  const body = renderAppShell({ root, lang: activeLang, progress, settings });

  const hasCardsForActive = allCards.some((c) => cardLang(c) === activeLang);
  const autoFallbackToAll = !hasCardsForActive && allCards.length > 0;
  let langFilter: 'all' | 'zh' | 'en' | 'ja' = hasCardsForActive ? activeLang : 'all';
  let reviewMode: 'flashcard' | 'recall' = 'flashcard';
  let filter: 'due' | 'weak' | 'bookmarked' | 'all' = 'due';
  let queue: SrsCardRecord[] = [];
  let idx = 0;
  let flipped = false;
  let reviewed = 0;
  let totalReviewedInVisit = loadReviewedTodayCount();
  let sessionXpEarned = 0;
  let questCreditedForQueue = false;
  let lastUndo: {
    cardBefore: SrsCardRecord;
    prevIdx: number;
    wasRemovedFromQueue: boolean;
    wasEarlyPractice: boolean;
    xpAwarded: number;
    gemsAwarded: number;
    wasDue: boolean;
    prevQueue: SrsCardRecord[];
    prevDoneKeys: Set<string>;
  } | null = null;
  let undoNotice = '';
  let queueGeneration = 0;
  let ratingBusy = false;
  let disposed = false;
  let commuteActive = false;
  let commutePhase: 'slow' | 'meaning' | 'normal' | 'recall' = 'slow';
  let commuteTimer: number | null = null;
  let showFrontPhonetic = settings.pinyinMode !== 'off';
  let userToggledPhonetic = false;
  let forceAllDueCards = false;
  let deferredBacklogCount = 0;
  // Thẻ đã chấm xong hôm nay trong phiên (Hard/Good/Easy) — nguồn trừ dần số đến hạn.
  let doneTodayKeys = loadDoneTodayKeys();
  const responseTimer = createVisibilityPausedTimer();

  const updateNativeBadgesAndMedia = (curCard?: SrsCardRecord | null) => {
    try {
      const navAny = navigator as unknown as {
        setAppBadge?: (n: number) => Promise<void>;
        clearAppBadge?: () => Promise<void>;
        mediaSession?: {
          metadata: unknown;
          playbackState?: string;
          setActionHandler?: (action: string, handler: (() => void) | null) => void;
        };
      };
      const dueTotal = computeReviewCounts(allCards, doneTodayKeys, getTrustedNowMs()).dueRemaining;
      if (dueTotal > 0 && typeof navAny.setAppBadge === 'function') {
        void navAny.setAppBadge(dueTotal).catch(() => {});
      } else if (dueTotal === 0 && typeof navAny.clearAppBadge === 'function') {
        void navAny.clearAppBadge().catch(() => {});
      }
      if (navAny.mediaSession && commuteActive && curCard) {
        const MediaMetadataCtor = (globalThis as unknown as { MediaMetadata?: new (init: { title: string; artist: string; album: string }) => unknown }).MediaMetadata;
        if (MediaMetadataCtor) {
          navAny.mediaSession.metadata = new MediaMetadataCtor({
            title: `${curCard.hanzi} — ${curCard.meaningVi}`,
            artist: 'Yubao Lang · Nghe rảnh tay',
            album: 'Ôn tập thông minh',
          });
        }
        navAny.mediaSession.playbackState = 'playing';
      } else if (navAny.mediaSession && !commuteActive) {
        navAny.mediaSession.playbackState = 'none';
      }
    } catch {
      // Trình duyệt không hỗ trợ App Badging hoặc Media Session API
    }
  };

  // Chế độ Ôn Phản Xạ (Active Recall 6 câu chấm thẳng vào FSRS)
  let recallQuestions: RecallQuestion[] = [];
  let recallIdx = 0;
  let recallDone = false;
  let recallScore = 0;

  const getLangFiltered = () =>
    langFilter === 'all' ? allCards : allCards.filter((c) => cardLang(c) === langFilter);

  const playCardAudio = (card: SrsCardRecord, rate?: number, onDone?: () => void) => {
    const effRate = rate ?? getStudyPrefs().defaultAudioRate;
    stopLangSpeech();
    const cl = cardLang(card);
    const resolved = card.audio || resolvePackagedAudioPath(cl, card.hanzi);
    if (resolved) {
      void audioService.playDetailed(resolved, { rate: effRate, onEnd: onDone }).then((res) => {
        if (!res.ok && res.reason !== 'superseded') {
          if (cl === 'zh') speakChineseTts(card.hanzi, effRate, onDone);
          else speakLangText(cl, card.hanzi, effRate, onDone);
        }
      });
      return;
    }
    if (cl === 'en' || cl === 'ja') {
      speakLangText(cl, card.hanzi, effRate, onDone);
    } else {
      speakChineseTts(card.hanzi, effRate, onDone);
    }
  };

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
    const curCard = queue[idx];
    if (!curCard) {
      stopCommuteMode();
      return;
    }
    if (commuteTimer !== null) {
      window.clearTimeout(commuteTimer);
      commuteTimer = null;
    }
    const advanceAfter = (nextPhase: typeof commutePhase, ms: number) => {
      if (commuteTimer !== null) window.clearTimeout(commuteTimer);
      commuteTimer = window.setTimeout(() => {
        if (disposed || !commuteActive) return;
        commutePhase = nextPhase;
        runCommuteStep();
      }, ms);
    };
    if (commutePhase === 'slow') {
      flipped = false;
      render();
      let settled = false;
      const done = () => {
        if (settled || disposed || !commuteActive) return;
        settled = true;
        advanceAfter('meaning', 950);
      };
      // Chờ đọc xong thật (tối đa 5.5s phòng fallback) thay vì cắt ngang sau 2.4s!
      commuteTimer = window.setTimeout(done, 5500);
      playCardAudio(curCard, 0.78, done);
    } else if (commutePhase === 'meaning') {
      flipped = true;
      render();
      advanceAfter('normal', 1500);
    } else if (commutePhase === 'normal') {
      render();
      let settled = false;
      const done = () => {
        if (settled || disposed || !commuteActive) return;
        settled = true;
        advanceAfter('recall', 950);
      };
      commuteTimer = window.setTimeout(done, 4800);
      playCardAudio(curCard, 0.98, done);
    } else {
      render();
      commuteTimer = window.setTimeout(() => {
        if (disposed || !commuteActive || queue.length === 0) return;
        idx = (idx + 1) % queue.length;
        commutePhase = 'slow';
        runCommuteStep();
      }, 2200);
    }
  };

  const startCommuteMode = () => {
    if (queue.length === 0) return;
    stopCommuteMode();
    commuteActive = true;
    commutePhase = 'slow';
    runCommuteStep();
  };

  const buildRecallSession = () => {
    const scoped = getLangFiltered();
    const due = filterDueCards(scoped, 'due');
    const weak = filterDueCards(scoped, 'weak');
    const seen = new Set<string>();
    const ordered: SrsCardRecord[] = [];
    for (const c of [...weak, ...due, ...scoped]) {
      if (!seen.has(c.key) && c.meaningVi.trim()) {
        seen.add(c.key);
        ordered.push(c);
      }
      if (ordered.length >= 8) break;
    }
    const allMeanings = Array.from(new Set(scoped.map((c) => c.meaningVi.trim()).filter(Boolean)));
    const seed = Date.now() % 10000;
    recallQuestions = ordered.map((card, i) => {
      const distractors = shuffleWithSeed(
        allMeanings.filter((m) => m !== card.meaningVi.trim()),
        seed + i * 29,
      ).slice(0, 3);
      return {
        card,
        options: shuffleWithSeed([card.meaningVi.trim(), ...distractors], seed + i * 41),
        picked: null,
        ok: null,
      };
    });
    recallIdx = 0;
    recallScore = 0;
    recallDone = recallQuestions.length === 0;
  };

  const rebuildQueue = (allowAutoQuickReview = false) => {
    stopCommuteMode();
    const scoped = getLangFiltered();
    deferredBacklogCount = 0;
    if (filter === 'bookmarked') {
      const bmSet = new Set(getBookmarkedCardKeys());
      queue = scoped.filter((c) => bmSet.has(c.key));
    } else if (filter === 'due') {
      // Đến hạn hôm nay = hạn <= cuối ngày hôm nay, trừ thẻ đã ôn xong trong phiên.
      const rawDue = dueTodayCards(scoped, getTrustedNowMs()).filter((c) => !doneTodayKeys.has(c.key));
      const triaged = triageReviewQueue(rawDue, {
        dailyGoalMinutes: settings.dailyGoalMinutes ?? 10,
        forceAll: forceAllDueCards,
      });
      queue = triaged.selected;
      deferredBacklogCount = triaged.deferredCount;
    } else {
      queue = filterDueCards(scoped, filter);
    }
    if (allowAutoQuickReview && filter === 'due' && queue.length === 0 && scoped.length > 0) {
      filter = 'all';
      queue = filterDueCards(scoped, 'all');
    }
    queueGeneration += 1;
    idx = 0;
    flipped = false;
    userToggledPhonetic = false;
    responseTimer.reset();
    reviewed = 0;
    sessionXpEarned = 0;
    questCreditedForQueue = false;
  };
  rebuildQueue(true);

  const playCard = (rate?: number) => {
    const cur = queue[idx];
    if (!cur) return;
    playCardAudio(cur, rate);
  };

  let noticeExpireTimer: number | null = null;
  const scheduleNoticeExpiry = () => {
    if (noticeExpireTimer !== null) window.clearTimeout(noticeExpireTimer);
    noticeExpireTimer = window.setTimeout(() => {
      noticeExpireTimer = null;
      if (disposed) return;
      if (undoNotice) {
        undoNotice = '';
        render();
      }
    }, 5000);
  };

  const rateCurrent = async (rating: ReviewRating) => {
    stopCommuteMode();
    const cur = queue[idx];
    if (!cur || !flipped || ratingBusy) return;
    ratingBusy = true;
    const myGen = queueGeneration;
    try {
      const cardBefore: SrsCardRecord = JSON.parse(JSON.stringify(cur)) as SrsCardRecord;
      const prevQueue = [...queue];
      const prevDoneKeys = new Set(doneTodayKeys);
      const isCardDue = dueTodayCards([cur], getTrustedNowMs()).length > 0 && !doneTodayKeys.has(cur.key);
      undoNotice = '';
      if (!isCardDue && filter === 'all') {
        audioService.playSfx(rating === 'Again' ? 'err' : 'ok');
        if (myGen !== queueGeneration) return;
        lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: true, xpAwarded: 0, gemsAwarded: 0, wasDue: false, prevQueue, prevDoneKeys };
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

      const res = await reviewCardAndAward(cur, rating, 6);
      const pos = allCards.findIndex((c) => c.key === res.card.key);
      if (pos >= 0) allCards[pos] = res.card;
      audioService.playSfx(rating === 'Again' ? 'err' : 'ok');

      if (myGen !== queueGeneration) return;

      reviewed += 1;
      totalReviewedInVisit += 1;
      saveReviewedTodayCount(totalReviewedInVisit);
      sessionXpEarned += res.xpAwarded;
      if (!questCreditedForQueue && (res.wasDue || reviewed >= 3)) {
        questCreditedForQueue = true;
        recordDailyQuestProgress({ lessons: 1 });
      }
      emitProgressMutated('review:rate');
      // Số đến hạn trừ dần: Hard/Good/Easy = xong hôm nay (trừ ngay kể cả khi
      // FSRS xếp bước học tiếp sau ít phút); Again = chưa xong, quay lại cuối hàng đợi.
      doneTodayKeys = applyRatingToDoneKeys(doneTodayKeys, res.card.key, rating);
      saveDoneTodayKeys(doneTodayKeys);
      if (filter === 'due') {
        if (rating === 'Again') {
          lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue, prevQueue, prevDoneKeys };
          queue.splice(idx, 1);
          queue.push(res.card);
          if (idx >= queue.length) idx = 0;
        } else {
          lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: true, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue, prevQueue, prevDoneKeys };
          queue.splice(idx, 1);
          if (queue.length === 0) {
            confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          }
          if (idx >= queue.length) idx = queue.length;
        }
      } else {
        lastUndo = { cardBefore, prevIdx: idx, wasRemovedFromQueue: false, wasEarlyPractice: false, xpAwarded: res.xpAwarded, gemsAwarded: res.gemsAwarded, wasDue: res.wasDue, prevQueue, prevDoneKeys };
        queue[idx] = res.card;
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
      queue = [...snap.prevQueue];
      doneTodayKeys = new Set(snap.prevDoneKeys);
      saveDoneTodayKeys(doneTodayKeys);
      if (queue[snap.prevIdx]) queue[snap.prevIdx] = snap.cardBefore;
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

  const renderInner = () => {
    const langScoped = getLangFiltered();
    const reviewCounts = computeReviewCounts(langScoped, doneTodayKeys, getTrustedNowMs());
    const dueCount = reviewCounts.dueRemaining;
    const weakCount = filterDueCards(langScoped, 'weak').length;
    const bmKeySet = new Set(getBookmarkedCardKeys());
    const bookmarkedCount = langScoped.filter((c) => bmKeySet.has(c.key)).length;
    const mistakeCount = activeLang === 'zh' ? getMistakeCount() : loadLangProgress(activeLang).mistakes.length;
    const mistakesHref = activeLang === 'zh' ? '#/duo/mistakes' : `#/${activeLang}/mistakes`;
    const masteredCount = reviewCounts.masteredCount;
    const learningCount = reviewCounts.learningCount;
    const newCount = reviewCounts.newDueRemaining;
    const hasMultiLangCards =
      new Set(allCards.map((c) => cardLang(c))).size > 1;
    const cur = queue[idx];

    const headerHtml = `
      ${renderReviewHubNavHtml(activeLang, 'review', {
        rightHtml: mistakeCount > 0
          ? `<a href="${mistakesHref}" class="btn btn-sm btn-comm">Sửa ${mistakeCount} lỗi sai →</a>`
          : '',
      })}

      <div class="yc-kpi-grid" style="margin-bottom:14px;">
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;">Đến hạn hôm nay</div>
          <div style="font-size:21px;font-weight:900;color:var(--ac-ink);">${dueCount} <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">(${newCount} mới)</span></div>
        </div>
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-gold-deep);text-transform:uppercase;">Đang củng cố</div>
          <div style="font-size:21px;font-weight:900;color:var(--ac-ink);">${learningCount}</div>
        </div>
        <div class="clay-card" style="padding:12px 14px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Nhớ chắc (≥7 ngày)</div>
          <div style="font-size:21px;font-weight:900;color:var(--ac-ink);">${masteredCount}</div>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-sm ${reviewMode === 'flashcard' ? 'btn-comm' : 'btn-soft'}" data-rv-mode="flashcard">Lật thẻ nhanh</button>
          <button type="button" class="btn btn-sm ${reviewMode === 'recall' ? 'btn-comm' : 'btn-soft'}" data-rv-mode="recall">Ôn phản xạ (Trắc nghiệm)</button>
          ${
            hasMultiLangCards
              ? `<button type="button" class="btn btn-sm ${langFilter === 'all' ? 'btn-listen' : 'btn-soft'}" data-rv-lang="${langFilter === 'all' ? activeLang : 'all'}">${langFilter === 'all' ? 'Đang gộp 3 ngôn ngữ' : 'Gộp cả 3 ngôn ngữ'}</button>`
              : ''
          }
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${reviewMode === 'flashcard' && queue.length > 0 ? `<button type="button" class="btn btn-sm ${commuteActive ? 'btn-comm' : 'btn-soft'}" data-rv-commute-btn>${commuteActive ? '⏹ Dừng nghe rảnh tay' : '🎧 Nghe rảnh tay'}</button>` : ''}
          ${lastUndo ? `<button type="button" class="btn btn-sm btn-soft" data-rv-undo>↩ Hoàn tác</button>` : ''}
        </div>
      </div>

      ${
        reviewMode === 'flashcard'
          ? `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:16px;">
              <button type="button" class="btn btn-sm ${filter === 'due' ? 'btn-listen' : 'btn-soft'}" data-rv-f="due">Đến hạn (${dueCount})</button>
              <button type="button" class="btn btn-sm ${filter === 'weak' ? 'btn-listen' : 'btn-soft'}" data-rv-f="weak">Thẻ yếu (${weakCount})</button>
              <button type="button" class="btn btn-sm ${filter === 'bookmarked' ? 'btn-listen' : 'btn-soft'}" data-rv-f="bookmarked">Đã lưu ★ (${bookmarkedCount})</button>
              <button type="button" class="btn btn-sm ${filter === 'all' ? 'btn-listen' : 'btn-soft'}" data-rv-f="all">Tất cả (${langScoped.length})</button>
            </div>`
          : ''
      }
      ${undoNotice ? `<div data-rv-undo-notice role="status" style="margin-bottom:12px;padding:8px 12px;border-radius:10px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(undoNotice)}</div>` : ''}
    `;

    const bindFilters = () => {
      body.querySelectorAll<HTMLElement>('[data-rv-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          const nextMode = b.dataset.rvMode as typeof reviewMode;
          if (!nextMode || nextMode === reviewMode) return;
          stopCommuteMode();
          reviewMode = nextMode;
          if (reviewMode === 'recall') {
            buildRecallSession();
            if (recallQuestions[0]) playCardAudio(recallQuestions[0].card);
          }
          render();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-rv-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          if (ratingBusy) return;
          langFilter = b.dataset.rvLang as typeof langFilter;
          filter = 'due';
          rebuildQueue(true);
          if (reviewMode === 'recall') buildRecallSession();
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
    };

    // CHẾ ĐỘ 2: ÔN PHẢN XẠ (ACTIVE RECALL)
    if (reviewMode === 'recall') {
      if (recallQuestions.length === 0 || recallDone) {
        body.innerHTML = `
          ${headerHtml}
          <section class="clay-card" data-rv-recall-done style="padding:32px 24px;text-align:center;">
            <h2 style="margin:0 0 8px;font-size:21px;color:var(--ac-ink);">
              ${recallQuestions.length === 0 ? 'Chưa đủ thẻ để ôn phản xạ' : `Hoàn thành Ôn phản xạ: ${recallScore}/${recallQuestions.length} câu đúng!`}
            </h2>
            <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);">
              ${recallQuestions.length === 0 ? 'Học xong ít nhất 2 bài trên Lộ trình để mở kho ôn phản xạ tự động.' : 'Mỗi câu đúng/sai đã tự động cập nhật lịch nhắc nhớ tiếp theo cho bạn.'}
            </p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              ${langScoped.length >= 2 ? `<button type="button" class="btn btn-comm" data-rv-recall-restart>Ôn thêm 1 lượt nữa</button>` : ''}
              <a href="${activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`}" class="btn btn-soft">Về Lộ trình học</a>
            </div>
          </section>
        `;
        bindFilters();
        body.querySelector('[data-rv-recall-restart]')?.addEventListener('click', () => {
          buildRecallSession();
          if (recallQuestions[0]) playCardAudio(recallQuestions[0].card);
          render();
        });
        return;
      }

      const rq = recallQuestions[recallIdx];
      const rcl = cardLang(rq.card);
      const rFront = rcl === 'zh' ? formatHanziForDisplay(rq.card.hanzi) : rq.card.hanzi;
      body.innerHTML = `
        ${headerHtml}
        <section class="clay-card" data-rv-recall-card style="padding:26px 22px;text-align:center;overflow-anchor:none;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;color:var(--ac-muted);margin-bottom:12px;">
            <span>Câu ${recallIdx + 1}/${recallQuestions.length}</span>
            <span>Đúng: ${recallScore}</span>
          </div>
          <div lang="${rcl === 'zh' ? 'zh-Hans' : rcl}" class="${rcl === 'zh' ? 'hanzi' : rcl === 'ja' ? 'ja-text' : ''}" style="font-size:38px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">
            ${escapeHtml(rFront)}
          </div>
          <div style="min-height:32px;margin-bottom:8px;">
            ${
              rq.picked && rq.card.pinyin
                ? `<div class="${rcl === 'zh' ? 'pinyin' : ''}" style="font-size:17px;">${rcl === 'zh' ? colorizeTonePinyin(rq.card.pinyin) : escapeHtml(rq.card.pinyin)}</div>`
                : ''
            }
          </div>
          <div style="margin-bottom:16px;">
            <button type="button" class="btn btn-sm btn-listen" data-rv-recall-play>Nghe phát âm</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;max-width:560px;margin:0 auto;">
            ${rq.options
              .map((opt) => {
                const isRight = opt === rq.card.meaningVi.trim();
                const isPicked = rq.picked === opt;
                let extra = '';
                if (rq.picked) {
                  if (isRight) extra = 'border-color:var(--ac-brand);background:var(--ac-brand-soft);color:var(--ac-brand-text);';
                  else if (isPicked) extra = 'border-color:var(--ac-err);background:var(--ac-err-soft);color:var(--ac-err-deep);';
                }
                return `<button type="button" class="yw-match-card" data-rv-recall-opt="${escapeHtml(opt)}" ${rq.picked ? 'disabled' : ''} style="padding:12px 14px;font-size:15px;font-weight:700;${extra}">${escapeHtml(opt)}</button>`;
              })
              .join('')}
          </div>
          ${
            rq.picked
              ? `<div style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;max-width:560px;margin-inline:auto;padding:10px 14px;border-radius:12px;background:${rq.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                  <span style="font-size:13.5px;font-weight:800;color:${rq.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">
                    ${rq.ok ? 'Chính xác!' : `Đáp án đúng: ${escapeHtml(rq.card.meaningVi)}`}
                  </span>
                  <button type="button" class="btn btn-sm btn-comm" data-rv-recall-next>${recallIdx + 1 >= recallQuestions.length ? 'Xem kết quả →' : 'Câu tiếp →'}</button>
                </div>`
              : ''
          }
        </section>
      `;
      bindFilters();
      body.querySelector('[data-rv-recall-play]')?.addEventListener('click', () => playCardAudio(rq.card));
      body.querySelectorAll<HTMLButtonElement>('[data-rv-recall-opt]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (rq.picked) return;
          const ans = btn.dataset.rvRecallOpt ?? '';
          const ok = ans === rq.card.meaningVi.trim();
          rq.picked = ans;
          rq.ok = ok;
          if (ok) recallScore += 1;
          audioService.playSfx(ok ? 'ok' : 'err');
          const res = await reviewCardAndAward(rq.card, ok ? 'Good' : 'Again', 6).catch(() => null);
          if (res) {
            const pos = allCards.findIndex((c) => c.key === res.card.key);
            if (pos >= 0) allCards[pos] = res.card;
            doneTodayKeys = applyRatingToDoneKeys(doneTodayKeys, res.card.key, ok ? 'Good' : 'Again');
            saveDoneTodayKeys(doneTodayKeys);
            totalReviewedInVisit += 1;
            saveReviewedTodayCount(totalReviewedInVisit);
            emitProgressMutated('review:recall');
          }
          render();
        });
      });
      body.querySelector('[data-rv-recall-next]')?.addEventListener('click', () => {
        if (recallIdx + 1 >= recallQuestions.length) {
          recallDone = true;
          confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
        } else {
          recallIdx += 1;
          if (recallQuestions[recallIdx]) playCardAudio(recallQuestions[recallIdx].card);
        }
        render();
      });
      return;
    }

    // CHẾ ĐỘ 1: LẬT THẺ NHANH (FLASHCARD 3 NÚT)
    if (!cur) {
      const emptyHeading =
        reviewed > 0
          ? `Xuất sắc! Đã ôn xong ${reviewed} thẻ${sessionXpEarned > 0 ? ` (+${sessionXpEarned} XP)` : ''}`
          : langScoped.length === 0
            ? 'Chưa có thẻ nào trong mục này'
            : filter === 'weak'
              ? 'Hiện chưa có thẻ yếu nào'
              : filter === 'bookmarked'
                ? 'Chưa có thẻ đánh dấu ★ nào'
                : 'Bạn đã hoàn thành toàn bộ thẻ đến hạn!';
      const emptyDesc =
        langScoped.length === 0
          ? 'Hoàn thành Bài 1 trên Lộ trình để tự động nạp thẻ vào kho ôn tập.'
          : 'Chuyển sang tab "Tất cả" để ôn sớm hoặc làm nhanh 1 bài kiểm tra năng lực.';
      body.innerHTML = `
        ${headerHtml}
        <section class="clay-card" style="padding:32px 24px;text-align:center;">
          <h2 style="margin:0 0 8px;font-size:21px;color:var(--ac-ink);" data-rv-empty-heading>${emptyHeading}</h2>
          <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);" data-rv-empty-desc>${emptyDesc}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            ${langScoped.length > 0 ? `<button type="button" class="btn btn-listen" data-rv-quick-all>Ôn nhanh toàn bộ ${langScoped.length} thẻ</button>` : ''}
            <a href="${activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`}" class="btn btn-comm">Về Lộ trình học →</a>
          </div>
        </section>
      `;
      bindFilters();
      body.querySelector('[data-rv-quick-all]')?.addEventListener('click', () => {
        filter = 'all';
        rebuildQueue(false);
        render();
      });
      return;
    }

    const intervals = previewIntervals(cur);
    const isCurDue = dueTodayCards([cur], getTrustedNowMs()).length > 0 && !doneTodayKeys.has(cur.key);
    const cl = cardLang(cur);
    const displayFront = cl === 'zh' ? formatHanziForDisplay(cur.hanzi) : cur.hanzi;
    const langTag = cl === 'zh' ? '中 Hoa Ngữ' : cl === 'en' ? 'EN Anh Ngữ' : '日 Nhật Ngữ';

    const commutePhaseLabel =
      commutePhase === 'slow'
        ? '1/4 · Đang đọc chậm 0.78×'
        : commutePhase === 'meaning'
          ? '2/4 · Hiện nghĩa tiếng Việt'
          : commutePhase === 'normal'
            ? '3/4 · Đọc tốc độ tự nhiên'
            : '4/4 · Nghỉ 2 giây để bạn nhẩm theo…';

    body.innerHTML = `
      ${headerHtml}
      <section class="clay-card" data-rv-card style="padding:28px 22px;text-align:center;min-height:520px;display:flex;flex-direction:column;justify-content:flex-start;align-items:center;gap:12px;touch-action:pan-y;transition:transform 140ms ease,border-color 140ms ease;position:relative;overflow-anchor:none;">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">
          <span data-rv-queue-counter>${filter === 'due' ? `Thẻ ${idx + 1}/${queue.length} (còn ${dueCount} đến hạn hôm nay)` : `Thẻ ${idx + 1}/${queue.length}`}</span>
          <span class="yw-room-pill" style="padding:2px 9px;font-size:11px;">${langTag}</span>
          <span data-rv-reviewed-counter>Đã ôn: ${totalReviewedInVisit}</span>
        </div>
        ${
          commuteActive
            ? (() => {
                updateNativeBadgesAndMedia(cur);
                return `<div data-rv-commute-banner style="width:100%;max-width:520px;padding:9px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;text-align:left;">
                 <div style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">🎧 Nghe rảnh tay · ${escapeHtml(commutePhaseLabel)}</div>
                 <div style="display:flex;gap:6px;">
                   <button type="button" class="btn btn-sm btn-soft" data-rv-commute-next style="padding:3px 9px;font-size:11.5px;">Câu tiếp →</button>
                   <button type="button" class="btn btn-sm btn-soft" data-rv-commute-stop style="padding:3px 9px;font-size:11.5px;">Dừng</button>
                 </div>
               </div>`;
              })()
            : (() => {
                updateNativeBadgesAndMedia(null);
                return '';
              })()
        }
        <div data-rv-swipe-hint hidden style="position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:4px 12px;border-radius:999px;font-size:12px;font-weight:800;pointer-events:none;"></div>
        ${
          autoFallbackToAll && langFilter === 'all'
            ? `<div data-rv-lang-fallback-note style="width:100%;max-width:520px;padding:7px 12px;border-radius:10px;background:var(--ac-sky-soft,#E0F2FE);border:1px solid rgba(2,132,199,0.35);color:var(--ac-ink);font-size:12px;font-weight:700;">
                 ${activeLang === 'zh' ? 'Tiếng Trung' : activeLang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'} chưa có thẻ ôn — đang hiển thị tạm thẻ của ngôn ngữ khác bạn đã học.
               </div>`
            : ''
        }
        ${
          deferredBacklogCount > 0 && filter === 'due'
            ? `<div data-rv-backlog-triage style="width:100%;max-width:520px;padding:8px 12px;border-radius:10px;background:var(--ac-sky-soft);border:1px solid var(--ac-sky);color:var(--ac-ink);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                 <span>Backlog Triage: đang ôn gọn ${queue.length} thẻ ưu tiên · tạm hoãn ${deferredBacklogCount} thẻ sang mai để tránh quá tải.</span>
                 <button type="button" class="btn btn-sm btn-soft" data-rv-show-all-backlog style="padding:3px 9px;min-height:26px;font-size:11.5px;">Ôn hết tất cả</button>
               </div>`
            : ''
        }
        ${
          !isCurDue && filter === 'all'
            ? `<div data-rv-early-practice-note style="width:100%;max-width:500px;padding:7px 12px;border-radius:10px;background:var(--ac-gold-soft);border:1px solid var(--ac-gold);color:var(--ac-ink);font-size:12px;font-weight:700;">
                 Thẻ chưa đến hạn — chế độ xem lại nhanh (0 XP, không đổi lịch ôn).
               </div>`
            : ''
        }

        <div style="display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;">
          ${renderConceptVisualBadgeHtml(cur.meaningVi, cur.hanzi, 52)}
          <div lang="${cl === 'zh' ? 'zh-Hans' : cl}" class="${cl === 'zh' ? 'hanzi' : cl === 'ja' ? 'ja-text' : ''}" style="font-size:44px;font-weight:800;color:var(--ac-ink);">${
            cl === 'ja' && (flipped || showFrontPhonetic) && /[\u4E00-\u9FFF]/.test(cur.hanzi)
              ? renderJapaneseRubyHtml(cur.hanzi, cur.pinyin.split(' · ')[0] ?? cur.pinyin)
              : escapeHtml(displayFront)
          }</div>
        </div>
        ${(() => {
          const autoFaded = cl === 'zh' && !userToggledPhonetic && shouldFadePinyinForCard(cur);
          const effectiveShowFront = autoFaded ? false : showFrontPhonetic;
          if (autoFaded && !flipped && cur.pinyin) {
            return `<div data-rv-pinyin-faded style="font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-top:-2px;">Đã ẩn Pinyin tự động (độ bền nhớ ≥ 14 ngày · bấm Pinyin để xem lại)</div>`;
          }
          if (!effectiveShowFront || !cur.pinyin) return '';
          return `<div data-rv-front-phonetic class="${cl === 'zh' ? 'pinyin' : cl === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:19px;font-weight:700;color:var(--ac-brand-text);margin-top:-4px;">${
            cl === 'zh'
              ? colorizeTonePinyin(cur.pinyin)
              : escapeHtml(
                  cl === 'ja' && cur.pinyin.includes(' · ')
                    ? cur.pinyin.split(' · ').slice(1).join(' · ')
                    : cur.pinyin,
                )
          }</div>`;
        })()}
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-sm btn-listen" data-rv-play="default">Nghe phát âm (R)</button>
          <button type="button" class="btn btn-sm btn-soft" data-rv-play="0.72">Nghe chậm</button>
          ${cur.pinyin ? `<button type="button" class="btn btn-sm ${showFrontPhonetic ? 'btn-comm' : 'btn-soft'}" data-rv-toggle-phonetic aria-pressed="${showFrontPhonetic ? 'true' : 'false'}">${cl === 'zh' ? 'Pinyin' : cl === 'en' ? 'IPA' : 'Phiên âm'}: ${showFrontPhonetic ? 'Bật' : 'Tắt'}</button>` : ''}
          <button type="button" class="btn btn-sm ${isCardBookmarked(cur.key) ? 'btn-comm' : 'btn-soft'}" data-rv-bookmark aria-pressed="${isCardBookmarked(cur.key) ? 'true' : 'false'}">${isCardBookmarked(cur.key) ? '★ Đã lưu' : '☆ Lưu thẻ'}</button>
        </div>

        ${
          flipped
            ? `<div data-rv-answer style="margin-top:6px;padding:14px 18px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);width:100%;max-width:480px;min-height:132px;box-sizing:border-box;">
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
               <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;max-width:500px;margin-top:10px;min-height:76px;align-content:start;">
                 ${(
                   [
                     ['Again', '1 · Quên', 'btn-soft'],
                     ['Hard', '2 · Ngập ngừng', 'btn-soft'],
                     ['Good', '3 · Nhớ chắc', 'btn-comm'],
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
                <div style="font-size:11.5px;color:var(--ac-muted);margin-top:2px;">Phím tắt: Space lật · 1 Quên · 2 Ngập ngừng · 3 Nhớ chắc · Vuốt phải/trái trên màn hình cảm ứng</div>`
            : `<div data-rv-answer-placeholder aria-hidden="true" style="margin-top:6px;min-height:132px;width:100%;max-width:480px;visibility:hidden;"></div>
               <div style="min-height:76px;display:flex;align-items:flex-start;justify-content:center;width:100%;max-width:500px;">
                 <button type="button" class="btn btn-comm" data-rv-flip style="min-width:220px;margin-top:10px;">Lật xem đáp án (Space)</button>
               </div>`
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
    body.querySelector('[data-rv-show-all-backlog]')?.addEventListener('click', () => {
      forceAllDueCards = true;
      rebuildQueue(false);
      render();
    });
    body.querySelector('[data-rv-toggle-phonetic]')?.addEventListener('click', () => {
      userToggledPhonetic = true;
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
            swipeHintEl.textContent = '→ Quẹt phải: Nhớ chắc';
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
  };

  // Chống nhảy cuộn (iPad Safari): blur nút đang focus trước khi thay DOM
  // (nút bị xoá khỏi DOM khiến Safari tự nhảy cuộn), giữ nguyên scrollY sau render.
  const render = () => {
    const scrollY = window.scrollY;
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && typeof active.blur === 'function') active.blur();
    renderInner();
    if (scrollY > 0 && window.scrollY !== scrollY) window.scrollTo(0, scrollY);
  };

  const onKey = (e: KeyboardEvent) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (reviewMode !== 'flashcard' || !queue[idx]) return;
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
      } else if (e.key === '3' || e.key === '4') {
        e.preventDefault();
        void rateCurrent('Good');
      }
    }
  };
  window.addEventListener('keydown', onKey);

  render();
  return () => {
    disposed = true;
    stopCommuteMode();
    if (noticeExpireTimer !== null) {
      window.clearTimeout(noticeExpireTimer);
      noticeExpireTimer = null;
    }
    window.removeEventListener('keydown', onKey);
    responseTimer.dispose();
    audioService.stop();
    stopLangSpeech();
  };
}
