/**
 * Phòng Kiểm Tra Tổng Hợp Nội Bộ Tính Giờ (`MockTestScreen.ts` — YL-100 + YL-042 + YL-078):
 * - Gọi trực tiếp `buildMockExamBlueprint` & `gradeMockExamAttempt` từ `mockExamGenerator.ts`:
 *   + 16 câu cân bằng 4×4: Nghe hiểu · Từ vựng · Ngữ pháp · Đọc hiểu (8 phút).
 *   + Lọc an toàn độ tuổi (`DT2-004`), sạch đồng âm, sạch khung mẫu template, không lặp từ giữa các phần.
 *   + Chấm điểm CHỈ trên `taught_set` (tách riêng câu chưa mở khóa trong bài, không phạt và không bơm điểm giả).
 * - Màn kết quả có `[data-mt-disclaimer]`, thống kê 4 kỹ năng, nút ôn kỹ năng yếu nhất (`< 75%`) và nút xem chi tiết đáp án.
 */
import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderFocusShell } from '../components/AppShell';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { getAccessibilityPrefs } from '../services/accessibilityPrefs';
import { getStudyPrefs } from '../services/studyPrefs';
import { getTrustedNowMs } from '../services/trustedClock';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterLangWordsForAgeBand, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import {
  loadStageLessons,
  loadStageReadings,
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import type { ActiveLanguage } from '../services/db';
import type { LessonItem, ReadingItem, WordItem } from '../types/curriculum';
import {
  loadLangCourse,
  loadLangProgress,
  loadLangStageWords,
  recordLangMistake,
} from '../services/langCourseEngine';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds, recordMistake } from '../services/mistakeBank';
import {
  buildMockExamBlueprint,
  gradeMockExamAttempt,
  MOCK_EXAM_DISCLAIMER_VI,
  MOCK_EXAM_DURATION_SEC,
  type MockExamBlueprint,
  type MockExamGradeResult,
  type MockExamQuestion,
} from '../services/mockExamGenerator';
import {
  clearSessionDraft,
  loadValidSessionDraft,
  renderSessionDraftBannerHtml,
  saveSessionDraft,
  type MockTestSessionDraft,
} from '../services/sessionDraft';
import { ensureProgress, ensureSettings, getAllCards, recordStudyActivity } from '../services/srsEngine';
import { phoneticLabelForLang } from '../services/examPhoneticPolicy';
import { getYubaoScore, saveMockBestScore } from '../services/yubaoScore';
import { getStageUnlockStatus } from '../services/stageUnlockPolicy';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { escapeHtml } from '../utils/html';

async function loadTaughtWordIdsForMock(
  lang: ActiveLanguage,
  stageWordsZh?: WordItem[],
): Promise<Set<string> | undefined> {
  const taught = new Set<string>();
  const cards = await getAllCards().catch(() => []);
  for (const c of cards) {
    if (c.card.reps > 0) taught.add(c.itemId);
  }

  if (lang === 'zh') {
    const completedTopicIds = new Set<number>(getDuoCompletedUnitIds());
    for (const key of getDuoCompletedNodeKeys()) {
      const m = key.match(/:t(\d+):/);
      if (m) completedTopicIds.add(Number(m[1]));
    }
    if (stageWordsZh) {
      for (const w of stageWordsZh) {
        if (typeof w.topicId === 'number' && completedTopicIds.has(w.topicId)) {
          taught.add(w.id);
        }
      }
    }
  } else {
    const lp = loadLangProgress(lang);
    const completedUnitIds = new Set<number>();
    for (const stepKey of lp.completedSteps) {
      const m = stepKey.match(/^u(\d+):/);
      if (m) completedUnitIds.add(Number(m[1]));
    }
    if (completedUnitIds.size > 0) {
      const course = await loadLangCourse(lang);
      for (const u of course.units) {
        if (!completedUnitIds.has(u.id)) continue;
        for (const w of u.words) taught.add(w.id);
      }
    }
  }

  // Lỗi 108: Nếu người học chọn thi một Chặng đã mở khoá (vd Chặng 2) mà chưa học câu nào riêng trong Chặng đó,
  // trả về undefined để chấm đủ 16 câu của Chặng đích (không báo 0/0 = 0% khi làm đúng 16/16!).
  if (stageWordsZh && stageWordsZh.length > 0) {
    const stageOverlap = stageWordsZh.some((w) => taught.has(w.id));
    if (!stageOverlap) return undefined;
  }
  return taught.size > 0 ? taught : undefined;
}

async function buildMockBlueprintFromRepo(
  lang: ActiveLanguage,
  targetStage: 1 | 2 | 3 | 4,
  ageBand: ReturnType<typeof resolveEffectiveAgeBand>,
  errorBucket?: ContentLoadFailure[],
): Promise<MockExamBlueprint> {
  const seed = (Date.now() % 9999) + targetStage * 131;

  if (lang === 'zh') {
    const [words, lessons, readings] = await Promise.all([
      withContentFallback(
        'MockTestScreen',
        `stage-${targetStage}/words.json`,
        loadStageWords(targetStage),
        [] as WordItem[],
        errorBucket,
      ),
      withContentFallback(
        'MockTestScreen',
        `stage-${targetStage}/lessons.json`,
        loadStageLessons(targetStage),
        [] as LessonItem[],
        errorBucket,
      ),
      withContentFallback(
        'MockTestScreen',
        `stage-${targetStage}/readings.json`,
        loadStageReadings(targetStage),
        [] as ReadingItem[],
        errorBucket,
      ),
    ]);
    const safeWords = filterZhWordsForAgeBand(
      words.filter((w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', targetStage, w.topicId, ageBand)),
      ageBand,
    );
    const safeLessons = lessons.filter((l) => isUnitAllowedForAgeBand('zh', targetStage, l.topicId, ageBand));
    const safeReadings = readings.filter((r) => r.topicId >= 100 || isUnitAllowedForAgeBand('zh', targetStage, r.topicId, ageBand));
    const taughtWordIds = await loadTaughtWordIdsForMock('zh', safeWords);
    return buildMockExamBlueprint({
      lang: 'zh',
      stage: targetStage,
      words: safeWords,
      lessons: safeLessons,
      readings: safeReadings,
      taughtWordIds,
      ageBand,
      seed,
    });
  }

  const [course, extraStageWords, rawTaughtWordIds] = await Promise.all([
    loadLangCourse(lang),
    loadLangStageWords(lang, targetStage),
    loadTaughtWordIdsForMock(lang),
  ]);
  const stageUnits = course.units
    .filter((u) => u.stage === targetStage && isUnitAllowedForAgeBand(lang, targetStage, u.id, ageBand))
    .map((u) => ({ ...u, words: filterLangWordsForAgeBand(u.words, ageBand) }));
  const allowedUnitIds = new Set(stageUnits.map((u) => u.id));
  const safeExtraStageWords = filterLangWordsForAgeBand(
    extraStageWords.filter((w) => !w.unitId || allowedUnitIds.has(w.unitId)),
    ageBand,
  );
  // Lỗi 108: Nếu Chặng đích chưa có từ nào trong taughtWordIds (vd người học chủ động chọn Chặng 2), chấm đủ 16 câu Chặng đích
  let taughtWordIds = rawTaughtWordIds;
  if (rawTaughtWordIds) {
    const stageWordIds = new Set<string>([
      ...stageUnits.flatMap((u) => u.words.map((w) => w.id)),
      ...safeExtraStageWords.map((w) => w.id),
    ]);
    const hasStageOverlap = Array.from(rawTaughtWordIds).some((id) => stageWordIds.has(id));
    if (!hasStageOverlap) taughtWordIds = undefined;
  }
  return buildMockExamBlueprint({
    lang,
    stage: targetStage,
    stageUnits,
    extraStageWords: safeExtraStageWords,
    taughtWordIds,
    ageBand,
    seed,
  });
}

function hydrateBlueprintFromDraft(draft: MockTestSessionDraft): MockExamBlueprint {
  const questions: MockExamQuestion[] = draft.questionSnapshot.map((q, idx) => ({
    ...q,
    sourceItemId: `draft:${idx}:${q.id}`,
    inTaughtSet: true,
  }));
  return {
    lang: draft.lang,
    stage: draft.stage,
    scopeLabelVi: `Kiểm Tra Tổng Hợp · ${draft.lang === 'zh' ? 'Tiếng Trung' : draft.lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'} · Chặng ${draft.stage}/4`,
    disclaimerVi: MOCK_EXAM_DISCLAIMER_VI,
    durationSec: MOCK_EXAM_DURATION_SEC,
    questions,
    uniqueSourceCount: questions.length,
    taughtQuestionCount: questions.length,
    untaughtQuestionCount: 0,
  };
}

export async function renderMockTestScreen(root: HTMLElement, forcedLang?: ActiveLanguage): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const lang: ActiveLanguage = forcedLang ?? settings.activeLang ?? 'zh';
  const ageBand = resolveEffectiveAgeBand(settings);
  const backHref = lang === 'zh' ? '#/path' : `#/${lang}/path`;
  // Hệ thiết kế 1 màu nhấn duy nhất #0E7C66 (chỉ chuyển đỏ khi sắp hết giờ <= 60s)
  const accent = '#0E7C66';
  let stageUnlock = getStageUnlockStatus(lang, settings, progress);
  let phase: 'setup' | 'exam' | 'result' = 'setup';
  // Cụm L (82) + Wave 14 (GỐC 5): Thoát phòng thi luôn về đúng Lộ trình nguồn (không rơi vào Radio/Truyện); khi đang thi hỏi xác nhận & tự lưu nháp
  const shell = renderFocusShell({
    root,
    progressPct: 0,
    accentVar: accent,
    backHref,
    preferExplicitBackHref: true,
    labelRight: 'Kiểm tra',
    confirmExitIf: () => phase === 'exam',
    confirmExitMessageVi:
      'Bạn đang làm dở bài kiểm tra — tiến độ tạm đã được lưu lại để bạn tiếp tục sau. Bạn muốn thoát ra lúc này?',
  });
  const initLv = settings.startingLevel ?? 1;
  const preferredStage: 1 | 2 | 3 | 4 =
    lang === 'zh'
      ? (initLv >= 5 ? 4 : initLv === 4 ? 3 : initLv === 3 ? 2 : 1)
      : (Math.max(1, Math.min(4, loadLangProgress(lang).placedStage ?? 1)) as 1 | 2 | 3 | 4);
  let stage: 1 | 2 | 3 | 4 = stageUnlock.isStageUnlocked(preferredStage) ? preferredStage : stageUnlock.maxUnlockedStage;
  // Wave 14 (GỐC 5): Nếu có bài thi làm dở ở bất kỳ chặng đã mở nào, tự chọn chặng đó để hiện thẻ tiếp tục ngay
  for (const stCandidate of ([1, 2, 3, 4] as const)) {
    if (!stageUnlock.isStageUnlocked(stCandidate)) continue;
    const d = loadValidSessionDraft(`mock:${lang}:st${stCandidate}`, undefined, ageBand);
    if (d && d.kind === 'mock-test') {
      stage = stCandidate;
      break;
    }
  }
  let stageLockNotice = '';
  let activeBlueprint: MockExamBlueprint | null = null;
  let questions: MockExamQuestion[] = [];
  let qIdx = 0;
  let answers = new Map<string, string>();
  let secLeft = MOCK_EXAM_DURATION_SEC;
  let timerId: number | null = null;
  let isNewBest = false;
  let lastGradeResult: MockExamGradeResult | null = null;
  let showAnswerReview = false;
  let examLoadErrors: ContentLoadFailure[] = [];
  let submittingExam = false;
  let pendingSubmitConfirm = false;
  let pendingSkipWarn = false;
  let showMockPinyin = false;
  let skipWarnAcknowledgedOnce = false;
  let examMode: 'taught' | 'stage' = 'stage';

  const lastResultStorageKey = (st: 1 | 2 | 3 | 4 = stage) => `yubao-mock-last-result-v1:${lang}:st${st}`;
  const loadSavedLastResult = (st: 1 | 2 | 3 | 4 = stage): { scorePct: number; correctCount: number; gradedCount: number; totalQuestions: number; at: string } | null => {
    try {
      const raw = window.sessionStorage?.getItem(lastResultStorageKey(st));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const draftRouteKey = (st: 1 | 2 | 3 | 4 = stage) => `mock:${lang}:st${st}`;

  const persistMockDraft = () => {
    // Wave 15 (#9): Lưu ngay từ giây đầu vào đề (kể cả chưa trả lời câu 1) để tải lại trang KHÔNG thể reset đồng hồ hay đổi bộ câu hỏi
    if (phase !== 'exam' || secLeft <= 0 || questions.length === 0) return;
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'mock-test',
      routeKey: draftRouteKey(stage),
      ageBand,
      lang,
      stage,
      savedAtMs: 0,
      qIdx,
      secLeft,
      answers: Array.from(answers.entries()),
      questionSnapshot: questions,
    });
  };

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const startCountdownTimer = () => {
    stopTimer();
    timerId = window.setInterval(() => {
      secLeft -= 1;
      const m = Math.floor(secLeft / 60);
      const s = String(secLeft % 60).padStart(2, '0');
      shell.setProgress(Math.round(((qIdx + 1) / Math.max(1, questions.length)) * 100), `${m}:${s}`);
      if (secLeft > 0 && secLeft % 5 === 0) {
        persistMockDraft();
      }
      if (secLeft <= 0) void finishExam();
    }, 1000);
  };

  const playStimulus = (q: MockExamQuestion) => {
    stopLangSpeech();
    if (q.audioPath) {
      void audioService.play(q.audioPath, 0.96).then((ok) => {
        if (!ok && q.speakText) {
          speakChineseTts(q.speakText, 0.92);
        }
      });
    } else if (q.speakText) {
      if (lang === 'en' || lang === 'ja') {
        speakLangText(lang, q.speakText, 0.95);
      } else {
        speakChineseTts(q.speakText, 0.92);
      }
    }
  };

  const finishExam = async () => {
    if (phase !== 'exam' || !activeBlueprint || submittingExam) return;
    submittingExam = true;
    pendingSubmitConfirm = false;
    stopTimer();
    clearSessionDraft(draftRouteKey(stage));
    phase = 'result';
    showAnswerReview = false;

    const graded = gradeMockExamAttempt(activeBlueprint, answers);
    lastGradeResult = graded;
    // Cụm J (52): Lưu kỷ lục ngay khi có câu chấm điểm (`graded.hasGradedItems`) và giữ kết quả phiên trong sessionStorage chống mất khi bấm Back
    isNewBest = (graded.shouldRecordVerifiedStage || graded.hasGradedItems)
      ? saveMockBestScore(lang, graded.scorePct, stage)
      : false;
    try {
      window.sessionStorage?.setItem(
        lastResultStorageKey(stage),
        JSON.stringify({
          scorePct: graded.scorePct,
          correctCount: graded.correctCount,
          gradedCount: graded.gradedCount,
          totalQuestions: graded.totalQuestions,
          at: new Date().toISOString(),
        }),
      );
    } catch {
      // ignore storage restrictions
    }

    // Cụm I (54): Ghi câu trả lời sai trong đề thi thử vào kho Sửa lỗi sai để ôn lại đúng điểm vấp
    const qLookup = new Map(questions.map((q) => [q.id, q]));
    for (const item of graded.questionResults) {
      if (item.isRightRaw || item.chosen === null) continue;
      const qObj = qLookup.get(item.questionId);
      if (!qObj) continue;
      const correctLabel = qObj.options.find((o) => o.value === qObj.answer)?.label ?? qObj.answer;
      const term = (qObj.speakText || correctLabel || qObj.promptVi).slice(0, 60);
      if (lang === 'zh') {
        recordMistake({
          id: qObj.sourceItemId || qObj.id,
          hanzi: term,
          pinyin: '',
          meaningVi: correctLabel || qObj.explainVi,
          topicId: 1,
          audio: qObj.audioPath,
        });
      } else {
        recordLangMistake(lang, {
          id: qObj.sourceItemId || qObj.id,
          unitId: 1,
          text: term,
          phonetic: '',
          meaningVi: correctLabel || qObj.explainVi,
          example: { target: term, vi: qObj.explainVi },
        });
      }
    }

    if (graded.hasGradedItems && graded.scorePct >= 70) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
      audioService.playSfx('cheer');
    }
    // Nộp bài trắng (0 câu đúng) không nhận XP/Ngọc; giới hạn 2 lượt nhận thưởng/ngày (DT2-066 H59)
    const rewardXp = graded.correctCount > 0 ? Math.max(15, graded.correctCount * 5) : 0;
    await recordStudyActivity({
      xpEarned: rewardXp,
      gemsEarned: rewardXp > 0 ? undefined : 0,
      source: 'exam',
      activityKey: `exam:${lang}:st${stage}`,
    });
    if (graded.correctCount > 0) {
      recordDailyQuestProgress({ lessons: 1, highAcc: graded.scorePct >= 90 ? 1 : 0 });
    }
    submittingExam = false;
    render();
  };

  const startExam = async () => {
    examLoadErrors = [];
    const bp = await buildMockBlueprintFromRepo(lang, stage, ageBand, examLoadErrors);
    if (examMode === 'taught') {
      const onlyTaught = bp.questions.filter((q) => q.inTaughtSet);
      if (onlyTaught.length >= 4) {
        bp.questions = onlyTaught.slice(0, 12);
        bp.taughtQuestionCount = bp.questions.length;
        bp.untaughtQuestionCount = 0;
        bp.durationSec = 300;
      }
    }
    activeBlueprint = bp;
    questions = bp.questions;
    if (questions.length === 0 && examLoadErrors.length > 0) {
      render();
      return;
    }
    clearSessionDraft(draftRouteKey(stage));
    answers = new Map();
    lastGradeResult = null;
    showAnswerReview = false;
    qIdx = 0;
    secLeft = bp.durationSec || MOCK_EXAM_DURATION_SEC;
    phase = 'exam';
    // Wave 15 (#9): Khoá đề & đồng hồ vào nháp ngay khi bắt đầu thi
    persistMockDraft();
    render();
    startCountdownTimer();
    if (questions[0]?.section === 'Nghe hiểu') playStimulus(questions[0]);
  };

  const resumeExamFromDraft = (draft: MockTestSessionDraft) => {
    examLoadErrors = [];
    stage = draft.stage;
    activeBlueprint = hydrateBlueprintFromDraft(draft);
    questions = activeBlueprint.questions;
    answers = new Map(draft.answers);
    lastGradeResult = null;
    showAnswerReview = false;
    qIdx = Math.max(0, Math.min(draft.qIdx, Math.max(0, questions.length - 1)));
    // Mục 9: Trừ đúng số giây thực tế đã trôi qua khi reload để F5 không thể đóng băng đồng hồ gian lận
    const elapsedWallSec = Math.max(0, Math.floor((getTrustedNowMs() - draft.savedAtMs) / 1000));
    secLeft = Math.max(1, Math.round(draft.secLeft) - elapsedWallSec);
    phase = 'exam';
    render();
    startCountdownTimer();
  };

  const render = () => {
    if (phase === 'setup') {
      stageUnlock = getStageUnlockStatus(lang, settings, progress);
      const scoreInfo = getYubaoScore(lang);
      const savedDraftRaw = loadValidSessionDraft(draftRouteKey(stage), undefined, ageBand);
      const savedDraft = savedDraftRaw && savedDraftRaw.kind === 'mock-test' ? savedDraftRaw : null;
      const lastRes = loadSavedLastResult(stage);
      const lastResultBannerHtml = lastRes
        ? `<div data-mt-last-result-card style="margin-bottom:14px;padding:10px 13px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);font-size:13px;color:var(--ac-ink);text-align:left;">
             <strong>Kết quả thi Chặng ${stage} gần nhất trong phiên:</strong> ${lastRes.correctCount}/${lastRes.gradedCount} câu đạt (${lastRes.scorePct}%) · tổng ${lastRes.totalQuestions} câu.
           </div>`
        : '';
      const draftBannerHtml = savedDraft
        ? renderSessionDraftBannerHtml({
            summaryVi: `Phát hiện bài kiểm tra đang làm dở (câu ${Math.min(savedDraft.qIdx + 1, savedDraft.questionSnapshot.length)}/${savedDraft.questionSnapshot.length})`,
            detailVi: `Đã trả lời ${savedDraft.answers.length}/${savedDraft.questionSnapshot.length} câu · còn ${Math.floor(savedDraft.secLeft / 60)}:${String(savedDraft.secLeft % 60).padStart(2, '0')} (giữ nguyên đồng hồ còn lại).`,
          })
        : '';
      const lockedStages = ([1, 2, 3, 4] as const).filter((st) => !stageUnlock.isStageUnlocked(st));
      shell.setProgress(0, '8:00');
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:30px 26px;max-width:600px;margin:12px auto 0;text-align:center;">
          ${draftBannerHtml}
          ${lastResultBannerHtml}
          ${renderContentLoadErrorBanner(examLoadErrors, 'Lỗi tải đề kiểm tra')}
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Kiểm Tra Năng Lực · ${lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">Kiểm Tra 4&nbsp;Kỹ&nbsp;Năng</h1>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:14px;text-align:left;">
            <button type="button" class="yw-match-card ${examMode === 'taught' ? 'is-selected' : ''}" data-mt-mode="taught" style="padding:12px 14px;align-items:flex-start;">
              <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Ôn kiểm tra bài đã học</div>
              <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">5 phút · chỉ lấy câu thuộc từ đã học, không dính từ lạ · Chặng 1–2 có phiên âm bấm hiện</div>
            </button>
            <button type="button" class="yw-match-card ${examMode === 'stage' ? 'is-selected' : ''}" data-mt-mode="stage" style="padding:12px 14px;align-items:flex-start;">
              <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Thi vượt Chặng ${stage}</div>
              <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">8 phút · 16 câu cân bằng 4×4 · đạt ≥70% mở chặng tiếp · Chặng 3+ tắt phiên âm như thi thật</div>
            </button>
          </div>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--ac-muted);line-height:1.5;">
            Đã học qua: <strong>${scoreInfo.coverage.coveragePct}%</strong> · Điểm cao nhất: <strong>${scoreInfo.verified.mockBestPct}%</strong>
          </p>
          <div data-mt-disclaimer style="margin:0 0 14px;padding:9px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-muted);line-height:1.45;text-align:left;">
            ${escapeHtml(MOCK_EXAM_DISCLAIMER_VI)} (Bài tự đánh giá trong ứng dụng — không thay thế kỳ thi chứng chỉ quốc tế.)
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;margin-bottom:${stageLockNotice || lockedStages.length > 0 ? '10px' : '20px'};">
            ${([1, 2, 3, 4] as const)
              .map((st) => {
                const unlocked = stageUnlock.isStageUnlocked(st);
                const reason = unlocked ? '' : stageUnlock.lockReasonVi(st);
                return `
              <button type="button" class="btn btn-sm ${stage === st ? 'btn-comm' : 'btn-soft'}" data-mt-st="${st}" ${!unlocked ? `data-stage-locked="1" aria-disabled="true" title="${escapeHtml(reason)}" style="opacity:0.62;white-space:nowrap;"` : 'style="white-space:nowrap;"'}>
                Chặng ${st}
              </button>
            `;
              })
              .join('')}
          </div>
          ${
            stageLockNotice
              ? `<div data-mt-lock-notice role="status" style="margin-bottom:16px;padding:9px 12px;border-radius:11px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:12.5px;font-weight:700;text-align:left;">${escapeHtml(stageLockNotice)}</div>`
              : lockedStages.length > 0
                ? `<div data-mt-lock-caption style="margin-bottom:16px;font-size:12px;color:var(--ac-muted);text-align:left;">${escapeHtml(stageUnlock.lockReasonVi(lockedStages[0]))}</div>`
                : ''
          }
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            ${
              savedDraft
                ? `<button type="button" class="btn btn-comm" data-mt-resume-primary style="padding:13px 28px;font-size:15.5px;">Tiếp tục bài thi đang dở →</button>`
                : `<button type="button" class="btn btn-comm" data-mt-start style="padding:13px 28px;font-size:15.5px;">Bắt đầu làm đề →</button>`
            }
            <a href="${backHref}" class="btn btn-soft">Về Lộ trình</a>
          </div>
          ${
            savedDraft
              ? `<div data-mt-anticheat-note style="margin-top:10px;font-size:12px;color:var(--ac-muted);">Để giữ công bằng thời gian làm bài, bạn cần tiếp tục bài đang dở hoặc bấm “Làm lại từ đầu” ở thẻ nhắc phía trên để bỏ bài cũ.</div>`
              : ''
          }
        </section>
      `;
      shell.body.querySelectorAll<HTMLElement>('[data-mt-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          examMode = b.dataset.mtMode === 'taught' ? 'taught' : 'stage';
          render();
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-mt-st]').forEach((b) => {
        b.addEventListener('click', () => {
          const nextSt = (Number(b.dataset.mtSt) || 1) as 1 | 2 | 3 | 4;
          if (!stageUnlock.isStageUnlocked(nextSt)) {
            stageLockNotice = stageUnlock.lockReasonVi(nextSt);
            render();
            return;
          }
          stageLockNotice = '';
          stage = nextSt;
          render();
        });
      });
      shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
        if (savedDraft) resumeExamFromDraft(savedDraft);
      });
      shell.body.querySelector('[data-mt-resume-primary]')?.addEventListener('click', () => {
        if (savedDraft) resumeExamFromDraft(savedDraft);
      });
      shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
        openConfirmActionModal({
          modalKey: 'mocktest-restart-draft',
          titleVi: 'Huỷ bài kiểm tra đang làm dở?',
          bodyVi: 'Toàn bộ câu đã chọn và thời gian còn lại của bài kiểm tra dở này sẽ bị xoá để bắt đầu đề mới.',
          confirmLabelVi: 'Huỷ bài cũ & làm đề mới',
          cancelLabelVi: 'Tiếp tục giữ bài cũ',
          danger: true,
          onConfirm: () => {
            clearSessionDraft(draftRouteKey(stage));
            render();
          },
        });
      });
      shell.body.querySelector('[data-mt-start]')?.addEventListener('click', () => void startExam());
      return;
    }

    if (phase === 'result' && activeBlueprint) {
      const graded = lastGradeResult ?? gradeMockExamAttempt(activeBlueprint, answers);
      const passed = graded.hasGradedItems && graded.scorePct >= 70;
      const scoreInfo = getYubaoScore(lang);
      const qById = new Map(questions.map((q) => [q.id, q]));

      shell.setProgress(graded.scorePct, `${graded.scorePct}%`);
      shell.body.innerHTML = `
        <section class="clay-card" data-mt-result-screen style="padding:30px 26px;max-width:660px;margin:12px auto 0;text-align:center;">
          <div style="margin-bottom:10px;">
            <span class="yw-room-pill ${passed ? '' : 'is-legendary'}">
              ${!graded.hasGradedItems ? 'CHƯA ĐỦ DỮ KIỆN TRONG PHẠM VI ĐÃ HỌC' : passed ? 'ĐẠT MỐC KIỂM TRA' : 'CẦN ÔN THÊM'} ${isNewBest ? '· KỶ LỤC MỚI' : ''}
            </span>
          </div>
          <h1 style="margin:0 0 6px;font-size:26px;color:var(--ac-ink);">
            Kết quả Chặng ${activeBlueprint.stage}: ${graded.correctCount}/${graded.gradedCount} câu đã chấm (${graded.scorePct}%)
          </h1>
          <p style="margin:0 0 12px;font-size:14.5px;color:var(--ac-muted);">
            Điểm tiến bộ hiện tại: <strong style="color:var(--ac-brand-text);">${scoreInfo.score}/120 (${escapeHtml(scoreInfo.certLabel.replace(/Tiến độ nội bộ\s*·\s*/i, ''))})</strong> · Đã học qua: <strong>${scoreInfo.coverage.coveragePct}%</strong> · ${
              passed
                ? `Mốc giao tiếp đạt được: <strong>${scoreInfo.canDo.unlockedCount}/4</strong>`
                : `Đợt kiểm tra này <strong>chưa đạt mốc 70%</strong> <span style="font-size:12.5px;">(mốc bài đã học trước đó: ${scoreInfo.canDo.unlockedCount}/4)</span>`
            }
          </p>
          ${
            graded.untaughtExcludedCount > 0
              ? `<div data-mt-untaught-summary style="margin:0 0 12px;padding:10px 13px;border-radius:11px;background:var(--ac-sky-soft, #E0F2FE);border:1px solid var(--ac-sky, #0284C7);font-size:12.5px;color:var(--ac-ink);text-align:left;line-height:1.5;">
                  <strong>Tách riêng câu có từ chưa mở:</strong> Có <strong>${graded.untaughtExcludedCount}/${graded.totalQuestions}</strong> câu chứa từ/mẫu bạn chưa học qua (làm đúng ${graded.untaughtCorrectCount}/${graded.untaughtExcludedCount}). Những câu này <strong>không bị trừ điểm</strong> và cũng không bơm điểm kiểm chứng.
                </div>`
              : ''
          }
          <div data-mt-disclaimer style="margin:0 0 16px;padding:9px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-muted);">
            ${escapeHtml(activeBlueprint.disclaimerVi)}
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;text-align:left;margin-bottom:16px;">
            ${graded.sectionStats
              .map((st) => {
                const sp = st.pct ?? 0;
                const badgeText =
                  st.gradedTotal > 0
                    ? `${st.correct}/${st.gradedTotal} đã chấm (${sp}%)${st.untaughtExcluded > 0 ? ` · +${st.untaughtExcluded} câu chưa mở (${st.gradedTotal + st.untaughtExcluded}/4)` : ''}`
                    : `0/0 đã chấm (${st.untaughtExcluded}/4 câu chưa mở)`;
                return `
                  <div data-mt-sec-stat="${escapeHtml(st.section)}" style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                    <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;margin-bottom:6px;gap:6px;">
                      <span>${escapeHtml(st.section)}</span>
                      <span style="color:${st.pct !== null && st.pct >= 75 ? 'var(--ac-brand-text)' : 'var(--ac-err)'};">${escapeHtml(badgeText)}</span>
                    </div>
                    <div class="progress-track" style="height:7px;"><div class="progress-fill" style="--p:${sp / 100};background:${st.pct !== null && st.pct >= 75 ? 'var(--ac-brand)' : 'var(--ac-gold)'};"></div></div>
                    ${st.untaughtExcluded > 0 && st.gradedTotal > 0 ? `<div style="margin-top:4px;font-size:11px;color:var(--ac-muted);">Tách riêng ${st.untaughtExcluded} câu chưa học</div>` : ''}
                  </div>
                `;
              })
              .join('')}
          </div>

          ${
            graded.weakestSection
              ? `<div data-mt-weakest-box style="margin:0 0 18px;padding:12px 14px;border-radius:13px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;text-align:left;">
                  <div style="font-size:13px;color:var(--ac-ink);line-height:1.45;">
                    <strong>Kỹ năng cần ôn trước:</strong> ${escapeHtml(graded.weakestSection.section)} (${graded.weakestSection.pct}%)
                  </div>
                  <a href="${escapeHtml(graded.weakestSection.recommendedRoute)}" class="btn btn-sm btn-comm" data-mt-weakest-drill>${escapeHtml(graded.weakestSection.recommendedLabelVi.replace(/\s*FSRS\b/gi, ''))} →</a>
                </div>`
              : ''
          }

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            ${
              graded.gradedCount > graded.correctCount
                ? `<a href="${lang === 'zh' ? '#/duo/mistakes' : `#/${lang}/mistakes`}" class="btn btn-comm" data-mt-drill-mistakes>Luyện ngay ${graded.gradedCount - graded.correctCount} câu vừa sai →</a>`
                : ''
            }
            <button type="button" class="btn btn-soft" data-mt-review-answers>
              ${showAnswerReview ? 'Ẩn chi tiết đáp án' : `Xem chi tiết kết quả (${graded.totalQuestions} câu)`}
            </button>
            <button type="button" class="btn ${graded.gradedCount > graded.correctCount ? 'btn-soft' : 'btn-comm'}" data-mt-retry>Làm đề mới</button>
            <a href="#/profile" class="btn btn-listen" data-mt-view-profile>Xem Hồ sơ Tiến độ</a>
            <a href="${backHref}" class="btn btn-soft">Về Lộ trình</a>
          </div>

          ${
            showAnswerReview
              ? `<div data-mt-answer-review-list style="margin-top:18px;text-align:left;display:grid;gap:9px;">
                  ${graded.questionResults
                    .map((qr, idx) => {
                      const qObj = qById.get(qr.questionId);
                      const chosenOpt = qObj?.options.find((o) => o.value === qr.chosen)?.label ?? '(Chưa chọn)';
                      const expectedOpt = qObj?.options.find((o) => o.value === qr.expected)?.label ?? qr.expected;
                      const badge = !qr.countedInScore
                        ? 'Câu chưa mở (không tính điểm)'
                        : qr.isRightRaw
                          ? 'Đúng ✓'
                          : 'Cần ôn lại ✕';
                      const bg = !qr.countedInScore
                        ? 'var(--ac-bg-soft)'
                        : qr.isRightRaw
                          ? 'var(--ac-brand-soft)'
                          : 'var(--ac-err-soft)';
                      return `
                        <div data-mt-review-item="${idx + 1}" style="padding:11px 13px;border-radius:12px;background:${bg};border:1px solid var(--ac-border);font-size:13px;line-height:1.5;">
                          <div style="display:flex;justify-content:space-between;gap:8px;font-weight:800;color:var(--ac-ink);">
                            <span>Câu ${idx + 1} · ${escapeHtml(qr.section)}</span>
                            <span>${escapeHtml(badge)}</span>
                          </div>
                          ${qObj?.stimulus ? `<div style="font-weight:700;color:var(--ac-ink);margin-top:2px;">${escapeHtml(qObj.stimulus)}</div>` : ''}
                          <div style="color:var(--ac-ink-2);">Bạn chọn: <strong>${escapeHtml(chosenOpt)}</strong> · Đáp án đúng: <strong>${escapeHtml(expectedOpt)}</strong></div>
                          ${qObj?.explainVi ? `<div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(qObj.explainVi)}</div>` : ''}
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : ''
          }
        </section>
      `;
      shell.body.querySelector('[data-mt-review-answers]')?.addEventListener('click', () => {
        showAnswerReview = !showAnswerReview;
        render();
      });
      shell.body.querySelector('[data-mt-retry]')?.addEventListener('click', () => {
        phase = 'setup';
        render();
      });
      return;
    }

    const q = questions[qIdx];
    const picked = answers.get(q.id);
    const deafMode = getAccessibilityPrefs().deafFriendlyMode;
    const m = Math.floor(secLeft / 60);
    const s = String(secLeft % 60).padStart(2, '0');
    shell.setProgress(Math.round(((qIdx + 1) / Math.max(1, questions.length)) * 100), `${m}:${s}`);

    shell.body.innerHTML = `
      <div class="ac-question-stage">
        ${
          deafMode
            ? `<div data-deaf-mode-banner style="margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-sky-soft, #E0F2FE);border:1px solid var(--ac-sky, #0284C7);font-size:12.5px;font-weight:700;color:var(--ac-ink);">Chế độ hỗ trợ nghe kém đang bật — câu Nghe hiểu hiển thị sẵn văn bản gợi ý thay cho nghe thuần.</div>`
            : ''
        }
        <div class="yc-qnav-bar" role="navigation" aria-label="Điều hướng nhanh câu hỏi">
          ${questions
            .map((qq, idx) => {
              const isCur = idx === qIdx;
              const isAns = answers.has(qq.id);
              return `<button type="button" class="yc-qnav-pill ${isCur ? 'is-current' : isAns ? 'is-answered' : ''}" data-mt-jump="${idx}" aria-label="Câu ${idx + 1}">${idx + 1}</button>`;
            })
            .join('')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap;">
          <span class="yw-room-pill">${escapeHtml(q.skillTagVi || q.section)} · Câu ${qIdx + 1}/${questions.length}</span>
          ${q.stimulusPinyin && stage <= 2 ? `<button type="button" class="btn btn-sm ${showMockPinyin ? 'btn-comm' : 'btn-soft'}" data-mt-toggle-py aria-pressed="${showMockPinyin ? 'true' : 'false'}">${phoneticLabelForLang(lang)}: ${showMockPinyin ? 'Đang hiện — bấm để ẩn' : 'Bấm để hiện'}</button>` : ''}
          <span style="font-size:13px;font-weight:800;color:var(--ac-muted);">Đã làm ${answers.size}/${questions.length}</span>
        </div>
        <h2 style="margin:0 0 14px;font-size:21px;color:var(--ac-ink);">${escapeHtml(q.promptVi)}</h2>

        <div class="clay-card" style="padding:20px;margin-bottom:16px;">
          ${q.subStimulus ? `<div style="font-size:13.5px;color:var(--ac-brand-text);font-weight:700;margin-bottom:4px;">${escapeHtml(q.subStimulus)}</div>` : ''}
          ${q.stimulus ? `<div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${q.stimulus.includes('\n') ? '17.5px;line-height:1.65;white-space:pre-line;' : '25px;'}font-weight:800;color:var(--ac-ink);margin-bottom:8px;">${escapeHtml(q.stimulus)}</div>` : ''}
          ${showMockPinyin && stage <= 2 && q.stimulusPinyin ? `<div data-mt-stimulus-py style="font-size:13.5px;line-height:1.6;color:var(--ac-brand-text);font-weight:600;white-space:pre-line;margin-bottom:8px;">${escapeHtml(q.stimulusPinyin)}</div>` : ''}
          ${
            q.stimulusGlossary && q.stimulusGlossary.length > 0
              ? `<div data-mt-glossary style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12.5px;color:var(--ac-ink-2);display:flex;flex-wrap:wrap;gap:6px 12px;">
                   <strong style="color:var(--ac-ink);">Chú thích từ khoá:</strong>
                   ${q.stimulusGlossary.map((g) => `<span><strong class="hanzi">${escapeHtml(g.term)}</strong> (${escapeHtml(g.phonetic)}): ${escapeHtml(g.vi)}</span>`).join('')}
                 </div>`
              : ''
          }
          ${deafMode && q.section === 'Nghe hiểu' && (q.speakText || q.stimulus) ? `<div data-mt-deaf-transcript style="margin-bottom:8px;padding:9px 12px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:16px;font-weight:800;color:var(--ac-ink);">Nội dung đọc: ${escapeHtml(q.speakText || q.stimulus)}</div>` : ''}
          ${q.audioPath || q.speakText ? `<button type="button" class="btn btn-sm btn-listen" data-mt-play>Nghe âm thanh</button>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:18px;">
          ${q.options
            .map(
              (o) => `
            <button type="button" class="yw-match-card ${picked === o.value ? 'is-selected' : ''}" data-mt-pick="${escapeHtml(o.value)}">
              <span style="font-size:16.5px;font-weight:700;">${escapeHtml(o.label)}</span>
            </button>
          `,
            )
            .join('')}
        </div>

        ${
          pendingSubmitConfirm
            ? `<div data-mt-submit-confirm role="alert" style="margin-bottom:14px;padding:12px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <span>${answers.size === 0 ? 'Bạn chưa trả lời câu nào (nộp trống sẽ 0 điểm & 0 XP).' : `Bạn còn ${questions.length - answers.size}/${questions.length} câu chưa trả lời.`} Bạn vẫn muốn nộp bài chứ?</span>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-sm btn-soft" data-mt-cancel-submit>Quay lại làm tiếp</button>
                  <button type="button" class="btn btn-sm btn-comm" data-mt-confirm-submit>Vẫn nộp bài</button>
                </div>
              </div>`
            : ''
        }

        ${
          pendingSkipWarn
            ? `<div data-mt-skip-warn role="alert" style="margin-bottom:12px;padding:10px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13px;font-weight:700;">
                Bạn chưa chọn đáp án cho Câu ${qIdx + 1}. Chọn một đáp án ở trên hoặc bấm <strong>"Vẫn bỏ qua →"</strong> để sang câu tiếp.
              </div>`
            : ''
        }

        <div style="display:flex;justify-content:space-between;gap:10px;">
          <button type="button" class="btn btn-soft" data-mt-prev ${qIdx === 0 ? 'disabled' : ''}>← Câu trước</button>
          ${
            qIdx + 1 < questions.length
              ? `<button type="button" class="btn btn-comm" data-mt-next>${pendingSkipWarn ? 'Vẫn bỏ qua →' : 'Câu tiếp →'}</button>`
              : `<button type="button" class="btn btn-comm" data-mt-submit ${submittingExam ? 'disabled' : ''}>Nộp bài chấm điểm</button>`
          }
        </div>
      </div>
    `;

    shell.body.querySelectorAll<HTMLElement>('[data-mt-jump]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = Number(b.dataset.mtJump);
        if (Number.isNaN(target) || target < 0 || target >= questions.length) return;
        stopLangSpeech();
        pendingSkipWarn = false;
        qIdx = target;
        persistMockDraft();
        render();
      });
    });
    shell.body.querySelector('[data-mt-toggle-py]')?.addEventListener('click', () => {
      showMockPinyin = !showMockPinyin;
      render();
    });
    shell.body.querySelector('[data-mt-play]')?.addEventListener('click', () => playStimulus(q));
    shell.body.querySelectorAll<HTMLElement>('[data-mt-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        answers.set(q.id, b.dataset.mtPick ?? '');
        pendingSkipWarn = false;
        persistMockDraft();
        audioService.playSfx('pop');
        render();
      });
    });
    shell.body.querySelector('[data-mt-prev]')?.addEventListener('click', () => {
      stopLangSpeech();
      pendingSkipWarn = false;
      qIdx = Math.max(0, qIdx - 1);
      persistMockDraft();
      render();
    });
    shell.body.querySelector('[data-mt-next]')?.addEventListener('click', () => {
      // Wave 14 (GỐC 4): Bỏ qua câu chưa trả lời phải cảnh báo trước khi bỏ qua câu đầu tiên
      if (!answers.has(q.id) && !pendingSkipWarn && !skipWarnAcknowledgedOnce) {
        pendingSkipWarn = true;
        render();
        return;
      }
      if (!answers.has(q.id) && pendingSkipWarn) {
        skipWarnAcknowledgedOnce = true;
      }
      pendingSkipWarn = false;
      stopLangSpeech();
      qIdx = Math.min(questions.length - 1, qIdx + 1);
      persistMockDraft();
      render();
      if (questions[qIdx]?.section === 'Nghe hiểu' && getStudyPrefs().autoPlayQuestionAudio !== false) playStimulus(questions[qIdx]);
    });
    shell.body.querySelector<HTMLButtonElement>('[data-mt-submit]')?.addEventListener('click', (e) => {
      if (submittingExam) return;
      const btn = e.currentTarget as HTMLButtonElement | null;
      // Cụm J (52): Cảnh báo rõ khi nộp trống hoặc còn câu bỏ trống; khoá nút chống bấm đúp văng sang Xem hồ sơ
      if (answers.size < questions.length && !pendingSubmitConfirm) {
        pendingSubmitConfirm = true;
        render();
        return;
      }
      if (btn) btn.disabled = true;
      stopLangSpeech();
      void finishExam();
    });
    shell.body.querySelector('[data-mt-cancel-submit]')?.addEventListener('click', () => {
      pendingSubmitConfirm = false;
      render();
    });
    shell.body.querySelector<HTMLButtonElement>('[data-mt-confirm-submit]')?.addEventListener('click', (e) => {
      if (submittingExam) return;
      const btn = e.currentTarget as HTMLButtonElement | null;
      if (btn) btn.disabled = true;
      stopLangSpeech();
      void finishExam();
    });
  };

  const onPageHide = () => persistMockDraft();
  const onVisChange = () => {
    if (document.visibilityState === 'hidden') persistMockDraft();
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisChange);

  render();
  return () => {
    const existing = loadValidSessionDraft(draftRouteKey(stage), undefined, ageBand);
    const shouldPersistOnCleanup =
      phase === 'exam' &&
      !(existing && existing.kind === 'mock-test' && existing.secLeft < secLeft);
    if (shouldPersistOnCleanup) persistMockDraft();
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisChange);
    stopTimer();
    audioService.stop();
    stopLangSpeech();
  };
}
