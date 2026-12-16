import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { renderFocusShell } from '../components/AppShell';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import {
  buildFreeProductionPromptFromWord,
  mountFreeProductionCard,
} from '../components/FreeProductionCard';
import { renderListeningCycleStepperHtml } from '../components/ListeningCycle4Step';
import {
  renderSpeakingMicPanelHtml,
  resolveSpeakingMicUiState,
} from '../components/SpeakingMicPanel';
import { mountSessionDiagnosticSummary } from '../components/SessionDiagnosticSummary';
import { requestVoiceCloudGate } from '../components/VoiceConsentModal';
import { parseHashRoute } from '../router';
import { getDisplayUnitMeta } from './LangPathScreen';
import { getAccessibilityPrefs } from '../services/accessibilityPrefs';
import { getStudyPrefs } from '../services/studyPrefs';
import type { LangCode, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import { formatEnIpaForAccent } from '../data/lang/englishIpaData';
import {
  getAgeBandPolicy,
  isChildAgeBand,
  isVoiceCloudAllowedForSettings,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import { evaluateTextAgeGate, filterLangQuestionsForAgeBand, filterLangWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import {
  adaptLangLessonForPreschool,
  areOptionVisualsDistinct,
  getVisualCueForMeaning,
  PRESCHOOL_TOUCH_MIN_PX,
  renderConceptVisualBadgeHtml,
  renderVisualCueTileHtml,
  speakVietnamesePrompt,
} from '../services/earlyLearnerAdapter';
import {
  createStudySessionTracker,
  renderSessionRestScreenHtml,
} from '../services/sessionTimerService';
import { explainAnswerWithAi } from '../services/aiTutorService';
import {
  appendAttemptEvent,
  buildSessionDiagnosticSummary,
  listAttemptEventsForScope,
} from '../services/attemptLogService';
import { audioService } from '../services/audioPlayer';
import type { AttemptLogRecord } from '../services/db';
import {
  updateLiveMicMeterDom,
  updateWave24Dom,
} from '../services/audioQualityAnalyzer';
import {
  isLocalAsrRuntimeReady,
  preloadLocalAsrModel,
  recognizeLocalOrFallback,
  selectAsrRoute,
} from '../services/localAsrEngine';
import {
  evaluatePhoneticPronunciation,
  evaluatePityOutcome,
  type WeightedPhoneticScore,
} from '../services/phoneticScoringEngine';
import {
  resolveNextHeartsAfterWrongAnswer,
  resolvePracticeSessionMode,
  shouldDeductHeartOnWrongAnswer,
} from '../services/learningPenaltyPolicy';
import { recordUnitCompletedAt } from '../services/retentionCheck14Day';
import { loadPrereqMap, withContentFallback } from '../services/contentLoader';
import { classifyDiagnosticCode } from '../services/distractorDiagnostics';
import { getLangTaughtSet, resolveLangTaughtWordPool } from '../services/prereqGraph';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  buildLangMistakeCoach,
  buildLangPlacementSession,
  gradeLangTargetAnswer,
  gradeLangViAnswer,
  loadLangCourse,
  loadLangProgress,
  loadLangStageWords,
  markLangLegendaryDone,
  markLangStepDone,
  pickSmartLangDistractors,
  recordLangMistake,
  resolveLangMistake,
  splitLangTargetTiles,
  type LangOption,
  type LangQuestion,
} from '../services/langCourseEngine';
import {
  applyLangPlacementStage,
  computePlacedStageFromScores,
  recordDailyQuestProgress,
  saveLangActiveStage,
} from '../services/langProgressStore';
import { filterBlindListeningQuestions } from '../services/accessibilityPrefs';
import {
  adaptBadgeForAgeBand,
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  renderLearnMoreDetailsHtml,
} from '../services/childCopyAdapter';
import { JA_STORY_RADIO_GLOSSARY } from '../services/readingCoverage';
import {
  getLangHintsPreference,
  setLangHintsPreference,
} from '../services/hintPreferenceStore';
import {
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  preloadLangAudioManifest,
  renderAudioSourceChipHtml,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import { activateXpBoost, getXpBoostMultiplier, getXpBoostRemainingSec } from '../services/mistakeBank';
import {
  createShadowRecorder,
  getRecorderErrorMessage,
  isSpeakingMuted,
  playRecordedAudio,
  purgeAllRecordedBuffers,
  queryMicrophonePermissionState,
  revokeRecordedAudio,
  snoozeSpeakingExercises,
  stopRecordedPlayback,
  type ShadowRecorder,
} from '../services/recorder';
import {
  getSpeechRecognitionCtor,
  isAppleTouchDevice,
  RecognizeError,
  recognizeErrorMessage,
  recognizeOnce,
  startLiveSpeechCapture,
  type LiveSpeechCaptureHandle,
} from '../services/speechScore';
import { SessionGamingDetector } from '../services/antiGuessingGuard';
import {
  clearSessionDraft,
  loadValidSessionDraft,
  renderSessionDraftBannerHtml,
  saveSessionDraft,
  type LessonSessionDraft,
} from '../services/sessionDraft';
import {
  addCardToSrs,
  ECONOMY_CONFIG,
  ensureProgress,
  ensureSettings,
  getAllCards,
  getGems,
  getTodayXp,
  recordMistakeInFsrs,
  recordRetentionCheckAttempt,
  recordStudyActivity,
  resolveMistakeInFsrs,
} from '../services/srsEngine';
import {
  classifyCorrectOutcome,
  computeUnifiedSessionMetrics,
  createPromptFirstItemState,
  evaluateWrongAttemptPrompt,
  formatSessionProgressLabel,
  SessionOutcomeTracker,
  type PromptFirstItemState,
} from '../services/promptFirstFeedback';
import {
  getAdaptiveSessionPlan,
  initBrainFromPlacement,
  pickCardsAtRiskOfForgetting,
  recordBrainAttempt,
} from '../services/yubaoBrain';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { listWeaknessProfiles } from '../services/weaknessProfile';
import { escapeHtml } from '../utils/html';
import { renderTileDiffFeedbackHtml } from '../utils/tileDiff';
import {
  formatJapaneseSentenceRomaji,
  resolveJaTokenKanaReading,
  resolveLangSentencePhonetic,
  resolveLangTokenPhonetic,
} from '../utils/langPhoneticLookup';
import { shuffleDeranged, shuffleWithSeed } from '../utils/shuffle';

export type LangLessonRouteOpts =
  | { lang: LangCode; mode: 'unit'; unitId: number; stepIndex: number }
  | { lang: LangCode; mode: 'legendary'; unitId: number }
  | { lang: LangCode; mode: 'mistakes' }
  | { lang: LangCode; mode: 'recover-heart' }
  | { lang: LangCode; mode: 'placement' };

const LS_SPEAKER_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;

export async function renderLangLessonScreen(root: HTMLElement, opts: LangLessonRouteOpts): Promise<() => void> {
  const { lang } = opts;
  const [course, settings, prereqMap, progress] = await Promise.all([
    loadLangCourse(lang),
    ensureSettings(),
    withContentFallback('LangLessonScreen', 'content/prereq-map.json', loadPrereqMap(), null),
    ensureProgress(),
    preloadLangAudioManifest(lang),
  ]);
  const langPrereqNodes = prereqMap?.tracks?.[lang] ?? [];
  const langProg = loadLangProgress(lang);
  const ageBand = resolveEffectiveAgeBand(settings);
  const agePolicy = getAgeBandPolicy(ageBand);
  const isPreschool = ageBand === '4-6';
  const isChildProfile = isChildAgeBand(ageBand);
  const activeEnAccent = getEnglishAccent();
  const formatDisplayPhonetic = (ph: string | undefined, refText?: string): string => {
    const clean = String(ph ?? '').trim();
    if (!clean) return '';
    return lang === 'en' ? formatEnIpaForAccent(clean, activeEnAccent, refText) : clean;
  };
  const formatExplainForActiveAccent = (raw: string | undefined, refText?: string): string => {
    const clean = String(raw ?? '');
    if (!clean || lang !== 'en') return clean;
    return clean.replace(/\/[^/\n]+\//g, (ipaSpan) => formatEnIpaForAccent(ipaSpan, activeEnAccent, refText));
  };
  let unit: LangUnit = course.units[0];
  let stageExtraWords: LangVocabItem[] = [];
  if (opts.mode === 'unit' || opts.mode === 'legendary') {
    unit = course.units.find((u) => u.id === opts.unitId) ?? course.units[0];
    stageExtraWords = filterLangWordsForAgeBand(await loadLangStageWords(lang, unit.stage), ageBand);
  }
  const allowedCourseUnits = course.units.filter((u) => isUnitAllowedForAgeBand(lang, u.stage, u.id, ageBand));
  const allowedUnitIds = new Set(allowedCourseUnits.map((u) => u.id));
  const allWords = filterLangWordsForAgeBand(
    [
      ...allowedCourseUnits.flatMap((u) => u.words),
      ...stageExtraWords.filter((w) => !w.unitId || allowedUnitIds.has(w.unitId)),
    ],
    ageBand,
  );
  const wordIndex = new Map<string, LangVocabItem>();
  const wordById = new Map<string, LangVocabItem>();
  for (const w of allWords) {
    wordIndex.set(w.text.toLowerCase(), w);
    wordById.set(w.id, w);
    if (w.reading) wordIndex.set(w.reading, w);
  }
  const isLegendary = opts.mode === 'legendary';
  const maxHearts = isLegendary ? 3 : 5;

  let stepIndex = 1;
  let totalSteps = 1;
  let introWords: LangVocabItem[] = [];
  let questions: LangQuestion[] = [];
  let taughtLangPoolForDrill: LangVocabItem[] = [];
  const attemptSessionId = `${lang}-${opts.mode}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const sessionAttemptEvents: AttemptLogRecord[] = [];

  const filteredUnit: LangUnit =
    opts.mode === 'unit' || opts.mode === 'legendary'
      ? { ...unit, words: filterLangWordsForAgeBand(unit.words, ageBand) }
      : unit;
  const brainPlan = getAdaptiveSessionPlan(lang);
  if (opts.mode === 'unit' || opts.mode === 'legendary') {
    const micros = buildLangMicroLessons(filteredUnit, stageExtraWords, lang, { ageBand });
    totalSteps = Math.max(1, micros.length);
    stepIndex = opts.mode === 'unit' ? Math.max(1, Math.min(totalSteps, opts.stepIndex)) : 1;
    const rawIntroWords =
      opts.mode === 'unit'
        ? (micros[Math.min(micros.length - 1, Math.max(0, stepIndex - 1))]?.words ?? filteredUnit.words.slice(0, isPreschool ? 3 : 5))
        : [];
    introWords = rawIntroWords.slice(0, isPreschool ? 3 : 6);
    const effectivePlacedStage = Math.max(langProg.placedStage ?? 1, Math.min(4, settings.startingLevel ?? 1));
    const includeAncestorsForPlacement = effectivePlacedStage >= 2 && filteredUnit.stage <= effectivePlacedStage;
    const completedStepSet = new Set(langProg.completedSteps);
    const currentStepWords = isLegendary
      ? micros.flatMap((m) => m.words)
      : (micros[Math.min(micros.length - 1, Math.max(0, stepIndex - 1))]?.words ?? introWords);
    // Khóa cứng: CHỈ đưa các bước trước trong cùng unit vào `allowedPool` nếu người học THỰC SỰ đã hoàn thành hoặc được xếp cấp (0 rò khi nhảy bước!)
    const completedUnitPriorWords = isLegendary
      ? micros.flatMap((m) => m.words)
      : micros
          .slice(0, Math.max(0, stepIndex - 1))
          .filter((m) => completedStepSet.has(`u${filteredUnit.id}:s${m.stepIndex}`) || includeAncestorsForPlacement)
          .flatMap((m) => m.words);
    const currentUnitPriorWords = isLegendary ? micros.flatMap((m) => m.words) : [...completedUnitPriorWords, ...currentStepWords];
    const futureUnitWordIds = new Set<string>(
      isLegendary
        ? []
        : micros.slice(stepIndex).flatMap((m) => m.words.map((w) => w.id)),
    );
    const taughtIds = getLangTaughtSet({
      lang,
      prereqNodes: langPrereqNodes,
      completedSteps: langProg.completedSteps,
      completedLegendaryUnits: langProg.legendaryUnits,
      currentUnitId: filteredUnit.id,
      currentStepIndex: isLegendary ? totalSteps : stepIndex,
      currentStepWords: currentUnitPriorWords,
      includePrerequisiteAncestors: includeAncestorsForPlacement,
    });
    // Khóa cứng không cho từ của bước tương lai trong cùng unit hoặc unit tương lai lọt vào allowedPool khi học mode='unit'
    if (!isLegendary) {
      for (const fid of futureUnitWordIds) taughtIds.delete(fid);
    }
    const allowedPool = resolveLangTaughtWordPool(allWords, taughtIds, currentUnitPriorWords).filter(
      (w) => isLegendary || (!futureUnitWordIds.has(w.id) && (typeof w.unitId !== 'number' || w.unitId <= filteredUnit.id)),
    );
    taughtLangPoolForDrill = allowedPool;
    const introIdSet = new Set(introWords.map((w) => w.id));
    const spiralRecapWords = allowedPool.filter((w) => !introIdSet.has(w.id)).slice(-10);
    let activeWeakDiagCodes: string[] = [];
    try {
      const weakProfiles = await listWeaknessProfiles({ lang });
      activeWeakDiagCodes = weakProfiles.filter((p) => p.status !== 'resolved').slice(0, 5).map((p) => p.diagCode);
    } catch {
      activeWeakDiagCodes = [];
    }
    questions = buildLangLessonSession({
      lang,
      unit: filteredUnit,
      stepIndex,
      allCourseWords: allWords,
      extraStageWords: stageExtraWords,
      allowedPool,
      recapWords: spiralRecapWords,
      weakDiagCodes: activeWeakDiagCodes,
      isLegendary,
      startingLevel: langProg.placedStage ?? 1,
      ageBand,
    });
    // Yubao Brain (FSRS-5 R(t)): tự tiêm 1–2 thẻ sắp quên đúng cửa sổ R ∈ [0.50, 0.86] vào bài học mới
    if (opts.mode === 'unit') {
      try {
        const srsCards = await getAllCards();
        const inSessionIds = new Set(questions.map((q) => q.sourceWord?.id).filter((x): x is string => Boolean(x)));
        const atRisk = pickCardsAtRiskOfForgetting(srsCards, {
          lang,
          excludeIds: inSessionIds,
          limit: brainPlan.injectReviewCount,
        });
        const allowedPoolIds = new Set(allowedPool.map((x) => x.id));
        for (const item of atRisk) {
          // B1: Chỉ tiêm thẻ FSRS thuộc tập đã dạy hợp lệ theo tuổi (allowedPool) — không bao giờ chèn từ doanh nghiệp/unit bị ẩn!
          if (!allowedPoolIds.has(item.card.itemId)) continue;
          const w = allowedPool.find((x) => x.id === item.card.itemId);
          if (!w) continue;
          const fsrsAllowed = allowedPool.some((x) => x.id === w.id) ? allowedPool : [w, ...allowedPool];
          const dist = pickSmartLangDistractors(
            w,
            introWords,
            fsrsAllowed,
            3,
            w.id.length * 37 + stepIndex,
            brainPlan.promoteHardProduction,
            fsrsAllowed,
            { lang, allowUntaughtFallback: false },
          );
          const pct = Math.round(item.retrievability * 100);
          questions.splice(Math.min(2, questions.length), 0, {
            id: `${lang}-brain-fsrs-${w.id}`,
            kind: brainPlan.promoteHardProduction ? 'listen-target' : 'listen-meaning',
            badge: `Yubao Brain · Sắp quên (${pct}% trí nhớ)`,
            promptVi: brainPlan.promoteHardProduction
              ? 'Từ bạn sắp quên — nghe kỹ và chọn đúng từ tương ứng:'
              : 'Ôn đúng lúc sắp quên — nghe và chọn đúng nghĩa tiếng Việt:',
            targetText: w.text,
            reading: w.reading,
            phonetic: w.phonetic,
            meaningVi: w.meaningVi,
            options: shuffleWithSeed<LangOption>(
              brainPlan.promoteHardProduction
                ? [
                    {
                      label: w.text,
                      sub: w.reading && w.reading !== w.text && w.phonetic ? `${w.reading} · ${w.phonetic}` : (w.reading || w.phonetic),
                      value: w.text,
                    },
                    ...dist.map((x) => ({
                      label: x.text,
                      sub: x.reading && x.reading !== x.text && x.phonetic ? `${x.reading} · ${x.phonetic}` : (x.reading || x.phonetic),
                      value: x.text,
                      diagTag: x.relation.primary,
                      relationTags: x.relation.tags,
                      diagDetail: x.relation.detail,
                      untaught: x.relation.untaught,
                    })),
                  ]
                : [
                    { label: w.meaningVi, value: w.id },
                    ...dist.map((x) => ({
                      label: x.meaningVi,
                      value: x.id,
                      diagTag: x.relation.primary,
                      relationTags: x.relation.tags,
                      diagDetail: x.relation.detail,
                      untaught: x.relation.untaught,
                    })),
                  ],
              stepIndex * 19 + pct,
            ),
            answer: brainPlan.promoteHardProduction ? w.text : w.id,
            explainVi: `${w.text} (${w.phonetic}) = ${w.meaningVi}`,
            sourceWord: w,
            isFsrsDue: true,
            hideHintsBeforeAnswer: brainPlan.hideHintsByDefault,
          });
        }
      } catch {
        // Bỏ qua nếu IndexedDB không khả dụng
      }
    }
  } else if (opts.mode === 'placement') {
    const safeCourse =
      ageBand === 'adult'
        ? course
        : {
            ...course,
            units: allowedCourseUnits.map((u) => ({ ...u, words: filterLangWordsForAgeBand(u.words, ageBand) })),
          };
    questions = buildLangPlacementSession(safeCourse);
  } else if (opts.mode === 'recover-heart') {
    const taughtIds = getLangTaughtSet({
      lang,
      prereqNodes: langPrereqNodes,
      completedSteps: langProg.completedSteps,
      completedLegendaryUnits: langProg.legendaryUnits,
    });
    const allowedPool = resolveLangTaughtWordPool(allWords, taughtIds);
    questions = allowedPool.length > 0 ? buildLangHeartRecoverySession(course, allowedPool) : [];
  } else {
    const lp = langProg;
    const safeMistakes = lp.mistakes
      .map((m) => {
        const matched = allWords.find((w) => w.id === m.id || w.text.trim().toLowerCase() === m.text.trim().toLowerCase());
        const resolvedMeaning =
          matched?.meaningVi && matched.meaningVi.trim().toLowerCase() !== m.text.trim().toLowerCase()
            ? matched.meaningVi
            : m.meaningVi;
        return { ...m, meaningVi: resolvedMeaning };
      })
      .filter((m) => {
        if (!m.meaningVi || m.meaningVi.trim().toLowerCase() === m.text.trim().toLowerCase()) return false;
        if (ageBand === 'adult') return true;
        if (m.unitId && !allowedUnitIds.has(m.unitId)) return false;
        return !evaluateTextAgeGate(`${m.text} ${m.meaningVi}`, ageBand);
      });
    const mistakeWords: LangVocabItem[] = safeMistakes.map(
      (m) =>
        allWords.find((w) => w.id === m.id) ?? {
          id: m.id,
          unitId: m.unitId || 1,
          text: m.text,
          reading: m.reading,
          phonetic: m.phonetic,
          meaningVi: m.meaningVi,
          example: { target: m.text, vi: m.meaningVi },
        },
    );
    const taughtIds = getLangTaughtSet({
      lang,
      prereqNodes: langPrereqNodes,
      completedSteps: lp.completedSteps,
      completedLegendaryUnits: lp.legendaryUnits,
      currentStepWords: mistakeWords,
    });
    const allowedPool = resolveLangTaughtWordPool(allWords, taughtIds, mistakeWords);

    questions = safeMistakes.slice(0, 6).map((m, idx) => {
      const mWord = mistakeWords[idx];
      const others = pickSmartLangDistractors(mWord, [], allowedPool, 3, idx * 23 + 7, true, allowedPool, {
        lang,
        allowUntaughtFallback: false,
      });
      return {
        id: `${lang}-mist-${m.id}`,
        kind: 'listen-meaning',
        badge: `Sửa lỗi sai · Nhầm ${m.misses} lần`,
        promptVi: 'Nghe phát âm và chọn nghĩa tiếng Việt đúng:',
        targetText: m.text,
        reading: m.reading,
        phonetic: m.phonetic,
        meaningVi: m.meaningVi,
        options: shuffleWithSeed(
          [
            { label: m.meaningVi, value: m.id },
            ...others.map((o) => ({
              label: o.meaningVi,
              value: o.id,
              diagTag: o.relation.primary,
              relationTags: o.relation.tags,
              diagDetail: o.relation.detail,
              untaught: o.relation.untaught,
            })),
          ],
          idx * 31 + 11,
        ),
        answer: m.id,
        explainVi: `${m.text} (${m.phonetic}) = ${m.meaningVi}`,
        sourceWord: mWord,
      };
    });
  }

  let exitGuardEnabled = false;
  const shell = renderFocusShell({
    root,
    progressPct: 6,
    accentVar: isLegendary ? '#8B5CF6' : course.accentColor,
    backHref: `#/${lang}/path`,
    preferExplicitBackHref: opts.mode === 'unit' || opts.mode === 'legendary',
    confirmExitIf: () => exitGuardEnabled && !done && (qIdx > 0 || attemptCount > 0 || earnedXp > 0),
  });
  exitGuardEnabled = true;

  const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageEl) {
    stageEl.style.setProperty('--ac-brand', course.accentColor);
    stageEl.style.setProperty('--ac-brand-deep', course.accentDeep);
    stageEl.style.setProperty('--ac-brand-soft', course.accentSoft);
    stageEl.style.setProperty('--ac-brand-text', course.accentText);
    stageEl.dataset.ageBand = ageBand;
    if (isPreschool) {
      stageEl.classList.add('is-age-4-6');
    }
  }

  // DT2-004: Cổng nội dung theo tuổi — lọc câu hỏi nhạy cảm theo nhóm tuổi đã khai
  questions = filterLangQuestionsForAgeBand(questions, ageBand);
  introWords = filterLangWordsForAgeBand(introWords, ageBand);

  // Chế độ 4–6 tuổi (DT2-002): 2–3 từ lõi, 100% nghe + chạm hình, bỏ gõ phím / viết bắt buộc
  if (isPreschool && opts.mode !== 'placement') {
    const adapted = adaptLangLessonForPreschool(questions, introWords, allWords);
    introWords = adapted.coreWords;
    questions = adapted.queue;
  }

  // Tự động tải nền bộ chấm âm cục bộ ngay khi mở bài (nếu bài có câu nói) để tránh chờ tải 40MB khi bấm mic
  const isVitestMode = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'test';
  let asrPreloadTimer: number | null = null;
  if (!isVitestMode && typeof window !== 'undefined' && questions.some((item) => item.kind === 'quick-speak')) {
    asrPreloadTimer = window.setTimeout(() => {
      asrPreloadTimer = null;
      if (typeof document !== 'undefined' && !document.hidden) {
        void preloadLocalAsrModel(lang, 'vosk-grammar').catch(() => {});
      }
    }, 900);
  }

  if (questions.length === 0) {
    const isRecoverHeartEmpty = opts.mode === 'recover-heart';
    shell.body.innerHTML = `
      <section class="clay-card" ${isRecoverHeartEmpty ? 'data-quick-practice-empty="1"' : ''} style="padding:34px 26px;text-align:center;max-width:540px;margin:20px auto 0;">
        <h2 style="margin:0 0 8px;font-size:22px;">${isRecoverHeartEmpty ? 'Chưa có từ đã học để luyện nhanh' : 'Kho lỗi sai đang trống sạch'}</h2>
        <p style="color:var(--ac-muted);margin:0 0 20px;">${isRecoverHeartEmpty ? 'Hồ sơ hiện tại chưa hoàn thành bài học nào. Luyện nhanh chỉ lấy các từ bạn đã học để tránh gặp từ lạ — hãy bắt đầu Bài 1 trên Lộ trình trước nhé!' : 'Bạn chưa có lỗi nào cần sửa. Quay lại Lộ trình hoặc thử thách Ghép cặp 60 giây nhé.'}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/${lang}/path" class="btn btn-comm">${isRecoverHeartEmpty ? 'Bắt đầu học trên Lộ trình →' : 'Về Lộ trình'}</a>
          ${isRecoverHeartEmpty ? '' : `<a href="#/${lang}/match-madness" class="btn btn-listen">Ghép cặp 60 giây</a>`}
        </div>
      </section>
    `;
    return () => stopLangSpeech();
  }

  const mutedFiltered = isSpeakingMuted()
    ? questions.filter((q) => q.kind !== 'quick-speak')
    : [...questions];
  const queue: LangQuestion[] = filterBlindListeningQuestions(mutedFiltered);
  const plannedQuestionCount = Math.max(1, queue.length);
  const draftRouteKey =
    opts.mode === 'unit'
      ? `${lang}:unit:u${unit.id}:s${stepIndex}`
      : opts.mode === 'legendary'
        ? `${lang}:legendary:u${unit.id}`
        : `${lang}:${opts.mode}`;
  const rawLoadedDraft = loadValidSessionDraft(draftRouteKey, undefined, ageBand);
  let pendingDraft: LessonSessionDraft | null =
    rawLoadedDraft && rawLoadedDraft.kind === 'lang' ? rawLoadedDraft : null;
  let qIdx = 0;
  let hearts = maxHearts;
  let combo = 0;
  let maxCombo = 0;
  let correctCount = 0;
  let attemptCount = 0;
  let skippedCount = 0;
  let earnedXp = 0;
  const initialTodayXp = getTodayXp(progress);
  const isPlacement = opts.mode === 'placement';
  const savedLangHintPref = getLangHintsPreference(lang);
  const langPlacedStage = loadLangProgress(lang).placedStage ?? 1;
  let showHints = isPlacement
    ? true
    : isLegendary
      ? false
      : savedLangHintPref !== null
        ? savedLangHintPref
        : unit.stage === 1 && langPlacedStage <= 1
          ? true
          : !brainPlan.hideHintsByDefault && (lang === 'en' ? true : getJapaneseFuriganaEnabled());
  let userPinnedHints: boolean | null = savedLangHintPref !== null ? savedLangHintPref : null;
  /** Lựa chọn gạt gợi ý tức thì trên câu Nghe thuần (`hideHintsBeforeAnswer`) — tự reset về mặc định Tắt khi sang câu mới. */
  let questionHintsOverride: boolean | null = null;
  let qStartedAt = Date.now();
  const autoStartLesson =
    typeof window !== 'undefined' && parseHashRoute(window.location.hash).query.get('autostart') === '1';
  let showGrammarIntro = opts.mode === 'unit' && (stepIndex === 1 || introWords.length > 0) && !autoStartLesson;
  let peekWord: { text: string; sub: string; vi: string } | null = null;
  let feedback: {
    ok: boolean;
    msg: string;
    coach?: string;
    userRaw?: string;
    deepExplain?: string[];
    ungraded?: boolean;
    seenRetry?: boolean;
  } | null = null;
  const sessionOutcome = new SessionOutcomeTracker();
  const gamingDetector = new SessionGamingDetector();
  let promptState: PromptFirstItemState = createPromptFirstItemState({
    kind: queue[0]?.kind ?? 'listen-meaning',
    isSeenAnswerRetryItem: Boolean(queue[0]?.seenAnswer || queue[0]?.isRetry),
  });
  let activePromptHint: { tier: 1 | 2; label: string; text: string } | null = null;
  let explainingBusy = false;
  let activeLsIntroWordIdx: number | null = null;
  let lsIntroPlayAllTimers: number[] = [];
  const cancelLsIntroPlayAll = () => {
    for (const id of lsIntroPlayAllTimers) window.clearTimeout(id);
    lsIntroPlayAllTimers = [];
  };
  let lsIntroWordNotice = '';
  let done = false;
  let summaryStarted = false;
  let sessionRestReached = false;
  let sessionRestSavedXp = 0;
  let sessionRestStreak = 0;
  let recordedSummary = false;
  let showLessonReview = false;
  let placedStageResult: 1 | 2 | 3 | 4 = 1;
  const placementStageCorrect: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const reviewLog: Array<{ ok: boolean; title: string; answer: string }> = [];
  const sessionTracker = createStudySessionTracker(settings);
  let supportAutoHints = false;
  const initialBoostMult = getXpBoostMultiplier();
  const getEffectiveBoostMult = (): number => Math.max(initialBoostMult, getXpBoostMultiplier());
  let boostUnlocked = false;
  let lastQuestionXp = 0;

  let mpLeft: { id: string; target: string; reading?: string; phonetic?: string }[] = [];
  let mpRight: { id: string; vi: string }[] = [];
  let mpSelL: string | null = null;
  let mpSelR: string | null = null;
  let mpMatched = new Set<string>();
  let mpWrong: { l?: string; r?: string } | null = null;
  let mpWrongFeedback = '';

  let wbChosen: { idx: number; text: string }[] = [];
  let wbPool: { idx: number; text: string }[] = [];
  let useKeyboard = false;
  let typedAnswer = '';

  let onVadAutoStop: (() => void) | null = null;
  const recorder: ShadowRecorder = createShadowRecorder({
    captureMode: 'speech',
    vadAutoStopMs: 900,
    onAutoSilenceStop: () => {
      onVadAutoStop?.();
    },
    onLevel: (level01) => {
      updateLiveMicMeterDom(shell.body, level01);
    },
    onSpectrum24: (bars) => {
      updateWave24Dom(shell.body, bars);
    },
  });
  const hasAsr = Boolean(getSpeechRecognitionCtor());
  let isRecording = false;
  let isListeningAsr = false;
  let isStartingMic = false;
  let isAnalyzingSpeech = false;
  let isLoadingAsrModel = false;
  let modelProgressPct = 0;
  let asrFailedOnce = false;
  let activeAsrAbort: AbortController | null = null;
  let activeAsrStop: AbortController | null = null;
  let activeLiveSpeech: LiveSpeechCaptureHandle | null = null;
  let smartMicUsesRecorder = false;
  let preferLocalRecorderOnApple = false;
  let liveHeardText = '';
  let isHoldingPtt = false;
  let pttReleasedDuringStart = false;
  let pttStartSeq = 0;
  let pttStartedFromPointerDown = false;
  let cleanupFreeProdCard: (() => void) | null = null;
  let asrScoringWatchdog: ReturnType<typeof setTimeout> | null = null;
  const clearAsrScoringWatchdog = () => {
    if (asrScoringWatchdog !== null) {
      clearTimeout(asrScoringWatchdog);
      asrScoringWatchdog = null;
    }
  };
  let questionToken = 0;
  let disposed = false;
  let recordedUrl: string | null = null;
  let speakStatus = '';
  let speakStatusIsErr = false;
  let micPermissionDenied = false;
  let phoneticScore: WeightedPhoneticScore | null = null;
  let speakAttemptCount = 0;

  const stopAllMicCapture = () => {
    const wasCapturing = isRecording || isListeningAsr || isStartingMic || recorder.activePipeline !== 'none';
    clearAsrScoringWatchdog();
    onVadAutoStop = null;
    isHoldingPtt = false;
    pttReleasedDuringStart = false;
    pttStartSeq += 1;
    pttStartedFromPointerDown = false;
    activeAsrStop = null;
    if (activeLiveSpeech) {
      try {
        activeLiveSpeech.abort();
      } catch {
        // ignore
      }
      activeLiveSpeech = null;
    }
    smartMicUsesRecorder = false;
    liveHeardText = '';
    if (activeAsrAbort) {
      try {
        activeAsrAbort.abort();
      } catch {
        // ignore
      }
      activeAsrAbort = null;
    }
    isStartingMic = false;
    isListeningAsr = false;
    isAnalyzingSpeech = false;
    isLoadingAsrModel = false;
    isRecording = false;
    if (wasCapturing) {
      void recorder
        .stop()
        .then((u) => {
          if (u) revokeRecordedAudio(u);
        })
        .catch(() => null);
    }
  };

  const renderPeekableTarget = (sentence: string, fontSizePx = 24): string => {
    const tokens = splitLangTargetTiles(lang, sentence, allWords);
    return `<div class="ac-peek-wrap" style="font-size:${fontSizePx}px;font-weight:800;">
      ${tokens
        .map((tok) => {
          const isOpen = peekWord?.text === tok;
          return `<button type="button" class="ac-peek-token ${isOpen ? 'is-open' : ''}" data-lpeek="${escapeHtml(tok)}" title="Chạm để nghe & xem nghĩa">${escapeHtml(tok)}</button>`;
        })
        .join(lang === 'en' ? ' ' : '')}
    </div>`;
  };

  const renderPeekHtml = (showHints: boolean): string => {
    if (!peekWord) return '';
    return `
      <div class="ac-peek-popover">
        <div>
          <div style="font-size:19px;font-weight:800;color:var(--ac-ink);">${escapeHtml(peekWord.text)} ${showHints && peekWord.sub ? `<span data-tile-phonetic style="font-size:13.5px;color:var(--ac-brand-text);font-weight:700;">${escapeHtml(peekWord.sub)}</span>` : ''}</div>
          <div style="font-size:13.5px;color:var(--ac-ink-2);font-weight:600;margin-top:2px;">${escapeHtml(peekWord.vi)}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm btn-listen" data-lpeek-play>Nghe</button>
          <button type="button" class="btn btn-sm btn-soft" data-lpeek-close>Đóng</button>
        </div>
      </div>
    `;
  };

  const initQ = (q: LangQuestion) => {
    questionToken += 1;
    stopAllMicCapture();
    feedback = null;
    activePromptHint = null;
    promptState = createPromptFirstItemState({
      kind: q.kind,
      isSeenAnswerRetryItem: Boolean(q.seenAnswer || q.isRetry),
    });
    peekWord = null;
    mpSelL = null;
    mpSelR = null;
    mpMatched = new Set();
    mpWrong = null;
    mpWrongFeedback = '';
    wbChosen = [];
    wbPool = (q.bankTiles ?? []).map((text, idx) => ({ idx, text }));
    useKeyboard = false;
    typedAnswer = '';
    asrFailedOnce = false;
    isAnalyzingSpeech = false;
    isLoadingAsrModel = false;
    modelProgressPct = 0;
    speakStatus = '';
    speakStatusIsErr = false;
    micPermissionDenied = false;
    phoneticScore = null;
    speakAttemptCount = 0;
    if (q.kind === 'quick-speak') {
      const tok = questionToken;
      void queryMicrophonePermissionState().then((st) => {
        if (!disposed && tok === questionToken && st === 'denied' && !feedback) {
          micPermissionDenied = true;
          render();
        }
      });
    }
    explainingBusy = false;
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
    if (q.kind === 'match-pairs' && q.pairs) {
      const salt = Math.floor(Math.random() * 100000);
      mpLeft = shuffleWithSeed(
        q.pairs.map((p) => ({ id: p.id, target: p.target, reading: p.reading, phonetic: p.phonetic })),
        salt + qIdx * 17 + 3,
      );
      mpRight = shuffleDeranged(
        q.pairs.map((p) => ({ id: p.id, vi: p.vi })),
        mpLeft.map((p) => p.id),
        salt + qIdx * 23 + 7,
      );
    }
  };

  initQ(queue[0]);

  const finishQ = (
    ok: boolean,
    q: LangQuestion,
    msg?: string,
    userRaw?: string,
    metaOpts?: { selfConfirmed?: boolean; ungraded?: boolean },
  ) => {
    if (feedback) return;

    // YL-008: Luyện nói không có ASR -> ghi trạng thái riêng "chưa chấm được" (KHÔNG tính ĐẠT, KHÔNG cộng correctCount/combo/theta.speak!)
    if (metaOpts?.ungraded) {
      sessionOutcome.recordSpeaking('ungraded');
      recordBrainAttempt({
        lang,
        questionKind: q.kind,
        ok: false,
        itemId: q.sourceWord?.id ?? q.id,
        isPlacement: opts.mode === 'placement',
        ungraded: true,
        selfConfirmed: true,
      });
      reviewLog.push({
        ok: false,
        title: q.sentenceTarget ?? q.targetText ?? q.badge,
        answer: 'Chưa chấm được (trình duyệt không hỗ trợ nhận dạng giọng nói — tự luyện thu âm)',
      });
      feedback = {
        ok: false,
        ungraded: true,
        msg: msg ?? 'Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (trình duyệt không hỗ trợ nhận dạng giọng nói — không tính là ĐẠT).',
      };
      render();
      return;
    }

    // YL-125: Phát hiện bấm quá nhanh / đoán mò ngẫu nhiên -> không cập nhật theta & không tính ĐẠT
    const responseMs = Math.max(0, Date.now() - qStartedAt);
    if (
      opts.mode !== 'placement' &&
      !q.seenAnswer &&
      !q.isRetry &&
      q.kind !== 'match-pairs' &&
      q.kind !== 'quick-speak'
    ) {
      const optIdx = userRaw && q.options ? q.options.findIndex((o) => o.value === userRaw) : -1;
      const guessCheck = gamingDetector.evaluate({
        kind: q.kind,
        responseMs,
        ok,
        optionIndex: optIdx >= 0 ? optIdx : undefined,
      });
      if (guessCheck.suspicious) {
        recordBrainAttempt({
          lang,
          questionKind: q.kind,
          ok,
          responseMs,
          itemId: q.sourceWord?.id ?? q.id,
          suspiciousGuess: true,
        });
        audioService.playSfx('err');
        feedback = {
          ok: false,
          ungraded: true,
          msg: guessCheck.noticeVi ?? 'Bạn bấm quá nhanh — lượt này không tính đạt và không cập nhật năng lực.',
        };
        if (!q.isRetry) {
          queue.push({ ...q, id: `${q.id}-recheck`, badge: 'Làm lại cẩn thận hơn', isRetry: false });
        }
        render();
        return;
      }
    }

    const chosenOpt = !ok && userRaw && q.options ? q.options.find((o) => o.value === userRaw) : undefined;
    const isUntaughtError =
      !ok &&
      Boolean(
        chosenOpt?.untaught ||
          chosenOpt?.diagTag === 'untaught-distractor' ||
          (q.hasUntaughtDistractor && chosenOpt && chosenOpt.untaught),
      );
    const diagTag = chosenOpt?.diagTag;
    const diagCode = !ok
      ? classifyDiagnosticCode({
          lang,
          kind: q.kind,
          diagTag,
          detail: chosenOpt?.diagDetail,
          untaught: isUntaughtError,
        })
      : undefined;

    // YL-005: Phản hồi 3 nấc Prompt-First khi sai — nấc 1–2 tuyệt đối không lộ đáp án đúng
    if (!ok && !isUntaughtError && opts.mode !== 'placement' && !q.seenAnswer && !q.isRetry) {
      const coachForHint = buildLangMistakeCoach({
        lang,
        userRaw,
        expectedTarget: q.sentenceTarget ?? q.targetText,
        fallbackTip: q.coachTipVi,
      });
      const expectedTarget =
        q.kind === 'translate-to-vi'
          ? (q.sentenceVi ?? q.answer)
          : (q.sentenceTarget ?? q.targetText ?? q.answer);
      const promptRes = evaluateWrongAttemptPrompt({
        state: promptState,
        kind: q.kind,
        userRaw,
        expectedAnswer: expectedTarget,
        expectedPinyin: q.phonetic,
        coachTipVi: coachForHint,
        explainVi: q.explainVi,
        chosenOptionValue: userRaw,
        isPlacement: false,
      });
      promptState = promptRes.nextState;
      if (!promptRes.revealsAnswer) {
        audioService.playSfx('err');
        activePromptHint = {
          tier: promptRes.tier as 1 | 2,
          label: promptRes.tierLabelVi,
          text: promptRes.hintVi,
        };
        if (isPreschool) {
          speakVietnamesePrompt('Thử chọn lại một lần nữa nhé, con sắp làm được rồi!');
        }
        render();
        return;
      }
    }

    const isSeenAnswerRetry = Boolean(q.seenAnswer || q.isRetry || promptState.isSeenAnswerRetryItem);
    const correctCategory = ok ? classifyCorrectOutcome(promptState) : null;
    const isSeenRetryPass = Boolean(ok && correctCategory === 'seen-answer-retry');

    if (!isSeenAnswerRetry) {
      attemptCount += 1;
    }

    // YL-145: Ghi sự kiện vào IndexedDB attemptLog TRƯỚC khi cập nhật theta để bảo toàn predictedP gốc
    void appendAttemptEvent({
      sessionId: attemptSessionId,
      lang,
      itemId: q.sourceWord?.id ?? q.id,
      wordId: q.sourceWord?.id,
      kind: q.kind,
      chosen: userRaw ?? (ok ? q.answer : ''),
      expected: q.answer,
      correct: ok,
      responseMs,
      diagTag,
      diagCode,
      detail: chosenOpt?.diagDetail,
      untaught: isUntaughtError,
      seenAnswerRetry: isSeenAnswerRetry,
      hintAssisted: correctCategory === 'hint-assisted-correct',
      confidenceTier: q.kind === 'quick-speak' ? 'low-asr-unverified' : 'verified',
      promptPreview: q.sentenceTarget ?? q.targetText ?? q.promptVi,
    })
      .then((rec) => {
        sessionAttemptEvents.push(rec);
      })
      .catch(() => {});

    const brainRes = recordBrainAttempt({
      lang,
      questionKind: q.kind,
      ok,
      responseMs,
      isHardVariant: Boolean(q.hideHintsBeforeAnswer || isLegendary),
      itemId: q.sourceWord?.id ?? q.id,
      diagTag,
      diagCode,
      untaught: isUntaughtError,
      seenAnswerRetry: isSeenAnswerRetry,
      isPlacement: opts.mode === 'placement',
      selfConfirmed: metaOpts?.selfConfirmed,
    });
    // YL-102: Ghi nhận retention check trì hoãn cho mục từ EN/JA thật
    if (q.sourceWord?.id && !isUntaughtError && opts.mode !== 'placement') {
      recordRetentionCheckAttempt(q.sourceWord.id, ok, {
        seenAnswerRetry: isSeenAnswerRetry,
      });
    }
    // Chỉ tự hỗ trợ bật gợi ý khi người học CHƯA ghim lựa chọn tay (YL-014 + DT2-081)
    // Không chốt cứng `showHints = true` tới hết phiên — khi rời band support sẽ tự trả lại trạng thái ban đầu!
    supportAutoHints = brainRes.band === 'support' && !isLegendary && userPinnedHints === null;
    const isHardBirdbrain = combo >= 4 || brainRes.band === 'challenge';
    if (ok) {
      activePromptHint = null;
      sessionOutcome.recordQuestionOutcome(correctCategory ?? 'first-try-correct', true);
      if (isSeenRetryPass) {
        // YL-005: Retry sau khi đã xem đáp án KHÔNG tính vào đạt lần đầu, không kéo giãn FSRS, không thưởng XP/combo
        audioService.playSfx('ok');
        feedback = {
          ok: true,
          seenRetry: true,
          msg: `Đã ôn lại sau khi xem đáp án (ghi nhận riêng, không tính đạt lần đầu). ${msg ?? q.explainVi}`,
        };
      } else {
        correctCount += 1;
        combo += 1;
        maxCombo = Math.max(maxCombo, combo);
        if (opts.mode === 'placement' && q.stageLevel) {
          placementStageCorrect[q.stageLevel] = (placementStageCorrect[q.stageLevel] ?? 0) + 1;
        }
        const rawPts = (isHardBirdbrain ? 20 : combo >= 3 ? 15 : 10) * (isLegendary ? 2 : 1) * getEffectiveBoostMult();
        // Wave 15 (#13): Chạm trần 600 XP/ngày thì không hiện "+20 XP" giả
        const remainingCap = Math.max(0, ECONOMY_CONFIG.dailyActivityXpCap - (initialTodayXp + earnedXp));
        const pts = Math.min(rawPts, remainingCap);
        lastQuestionXp = pts;
        earnedXp += pts;
        audioService.playSfx(combo >= 3 ? 'combo' : 'ok', Math.max(0, combo - 3));
        const fsrsTargetId = q.sourceWord?.id ?? q.answer;
        if (opts.mode === 'mistakes' && fsrsTargetId) {
          void resolveMistakeInFsrs(fsrsTargetId, true).then((res) => {
            if (res.resolved) resolveLangMistake(lang, fsrsTargetId);
          });
        } else if (q.isFsrsDue && q.sourceWord?.id) {
          void resolveMistakeInFsrs(q.sourceWord.id, true);
        }
        const hintTag = correctCategory === 'hint-assisted-correct' ? ' (tự sửa đúng sau gợi ý)' : '';
        feedback = { ok: true, msg: `${formatExplainForActiveAccent(msg ?? q.explainVi, q.targetText ?? q.sentenceTarget)}${hintTag}` };
      }
    } else {
      activePromptHint = null;
      sessionOutcome.recordQuestionOutcome(isSeenAnswerRetry ? 'seen-answer-retry' : 'incorrect', false);
      combo = 0;
      // YL-011: Chính sách 0 phạt thống nhất ZH/EN/JA & mọi nhóm tuổi (không trừ Tim khi sai)
      const allowHeartDeduction: boolean = shouldDeductHeartOnWrongAnswer(lang, ageBand);
      if (allowHeartDeduction && !isUntaughtError && !isChildProfile && !agePolicy.disableHeartsPenalty && opts.mode !== 'placement' && opts.mode !== 'recover-heart') {
        hearts = Math.max(0, hearts - 1);
      } else {
        hearts = resolveNextHeartsAfterWrongAnswer(hearts, maxHearts);
      }
      audioService.playSfx('err');
      if (!isUntaughtError && q.sourceWord) {
        recordLangMistake(lang, q.sourceWord, {
          diagTag,
          diagCode,
          chosenValue: userRaw,
          untaught: isUntaughtError,
        });
        // YL-050: Đồng bộ lỗi sai EN/JA vào thẻ FSRS duy nhất gắn tag 'mistake'
        void recordMistakeInFsrs({
          itemId: q.sourceWord.id,
          lang,
          hanzi: q.sourceWord.text,
          pinyin:
            q.sourceWord.reading && q.sourceWord.reading !== q.sourceWord.text
              ? `${q.sourceWord.reading} · ${q.sourceWord.phonetic}`
              : q.sourceWord.phonetic,
          meaningVi: q.sourceWord.meaningVi,
          example: q.sourceWord.example
            ? { hanzi: q.sourceWord.example.target, pinyin: q.sourceWord.example.reading ?? '', vi: q.sourceWord.example.vi }
            : undefined,
          tags: [`${lang}-u${q.sourceWord.unitId ?? unit.id}`],
          untaught: isUntaughtError,
          diagTag,
        });
      }
      if (!q.isRetry && opts.mode !== 'placement' && !(q.kind === 'quick-speak' && isSpeakingMuted())) {
        queue.push({ ...q, id: `${q.id}-retry`, badge: 'Ôn lại (đã xem đáp án)', isRetry: true, seenAnswer: true });
      }
      const coach = buildLangMistakeCoach({
        lang,
        userRaw,
        expectedTarget: q.sentenceTarget ?? q.targetText,
        fallbackTip: q.coachTipVi,
      });
      feedback = {
        ok: false,
        msg: formatExplainForActiveAccent(msg ?? q.explainVi, q.targetText ?? q.sentenceTarget),
        coach: isPreschool ? undefined : coach,
        userRaw,
      };
    }
    if (isPreschool && feedback) {
      speakVietnamesePrompt(feedback.ok ? 'Giỏi lắm! Con làm đúng rồi!' : 'Thử nghe lại nhé, con sắp làm được rồi!');
    }
    if (!q.isRetry) {
      reviewLog.push({
        ok: ok && !isSeenRetryPass,
        title: q.sentenceTarget ?? q.targetText ?? q.badge,
        answer: formatExplainForActiveAccent(q.explainVi, q.targetText ?? q.sentenceTarget),
      });
    }
    pendingDraft = null;
    persistLangDraft(qIdx + 1);
    render();
  };

  const persistLangDraft = (checkpointIdx = qIdx) => {
    if (done || sessionRestReached || checkpointIdx <= 0 || checkpointIdx >= queue.length) return;
    const sum = sessionOutcome.getSummary();
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'lang',
      routeKey: draftRouteKey,
      ageBand,
      lang,
      savedAtMs: 0,
      totalQuestions: queue.length,
      currentIdx: checkpointIdx,
      questionIds: queue.map((item) => item.id),
      stats: {
        attemptCount,
        correctCount,
        firstTryCorrectCount: sum.firstTryCorrect,
        afterHintCorrectCount: sum.hintAssistedCorrect,
        seenAnswerRetryCount: sum.seenAnswerRetryCorrect,
        skippedCount,
        combo,
        maxCombo,
        hearts,
        xpRunning: earnedXp,
      },
    });
  };

  const applyPendingLangDraft = () => {
    if (!pendingDraft) return;
    const d = pendingDraft;
    pendingDraft = null;
    if (d.questionIds.length > 0) {
      const byId = new Map(queue.map((item) => [item.id, item]));
      const reordered: LangQuestion[] = [];
      const used = new Set<string>();
      for (const id of d.questionIds) {
        const found = byId.get(id);
        if (found && !used.has(id)) {
          reordered.push(found);
          used.add(id);
        }
      }
      for (const item of queue) {
        if (!used.has(item.id)) reordered.push(item);
      }
      if (reordered.length > 0) {
        queue.splice(0, queue.length, ...reordered);
      }
    }
    qIdx = Math.max(0, Math.min(d.currentIdx, Math.max(0, queue.length - 1)));
    attemptCount = Math.max(0, d.stats.attemptCount || 0);
    correctCount = Math.max(0, d.stats.correctCount || 0);
    skippedCount = Math.max(0, d.stats.skippedCount || 0);
    combo = Math.max(0, d.stats.combo || 0);
    maxCombo = Math.max(combo, d.stats.maxCombo || 0);
    hearts = Math.max(1, Math.min(maxHearts, d.stats.hearts || maxHearts));
    earnedXp = Math.max(0, d.stats.xpRunning || 0);
    showGrammarIntro = false;
    qStartedAt = Date.now();
    initQ(queue[qIdx]);
    render();
  };

  const triggerSessionRest = async () => {
    if (sessionRestReached || done || disposed) return;
    sessionRestReached = true;
    clearSessionDraft(draftRouteKey);
    stopAllMicCapture();
    document.querySelector('.feedback-bar')?.remove();
    stopLangSpeech();
    stopRecordedPlayback();
    // Lưu trọn tiến độ đã làm trước khi nghỉ (0 mất tiến độ, 0 phạt, 0 trừ chuỗi ngày/Ngọc — DT2-003)
    const xpToSave = Math.max(earnedXp, correctCount > 0 ? 10 : 0);
    if (!recordedSummary && (xpToSave > 0 || attemptCount > 0)) {
      recordedSummary = true;
      const savedProg = await recordStudyActivity({
        xpEarned: xpToSave,
        source: 'lesson',
        activityKey: `${lang}:session-rest:u${unit.id}:s${stepIndex}:${Math.floor(sessionTracker.startedAtMs / 60_000)}`,
      });
      sessionRestSavedXp = xpToSave;
      sessionRestStreak = savedProg.streak;
    } else {
      const latestProg = await ensureProgress();
      sessionRestSavedXp = xpToSave;
      sessionRestStreak = latestProg.streak;
    }
    if (isPreschool) {
      speakVietnamesePrompt(`Hoan hô! Bé đã học rất chăm chỉ suốt ${sessionTracker.limitMinutes} phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!`);
    }
    render();
  };

  const sessionCheckTimer =
    opts.mode !== 'placement'
      ? window.setInterval(() => {
          if (!disposed && !done && !sessionRestReached && sessionTracker.hasReachedLimit()) {
            void triggerSessionRest();
          }
        }, 15_000)
      : null;

  let autoPlayTimerId: number | null = null;
  const clearAutoPlayTimer = () => {
    if (autoPlayTimerId !== null) {
      window.clearTimeout(autoPlayTimerId);
      autoPlayTimerId = null;
    }
  };

  const goNext = () => {
    questionToken += 1;
    clearAutoPlayTimer();
    stopAllMicCapture();
    document.querySelector('.feedback-bar')?.remove();
    stopLangSpeech();
    stopRecordedPlayback();
    if (opts.mode !== 'placement' && sessionTracker.hasReachedLimit()) {
      void triggerSessionRest();
      return;
    }
    if (qIdx + 1 >= queue.length) {
      done = true;
      render();
      return;
    }
    qIdx += 1;
    questionHintsOverride = null;
    persistLangDraft(qIdx);
    qStartedAt = Date.now();
    initQ(queue[qIdx]);
    render();
    const nq = queue[qIdx];
    const speakSample = nq?.sentenceTarget ?? nq?.targetText;
    const scheduledTok = questionToken;
    const studyPrefsNow = getStudyPrefs();
    if (
      studyPrefsNow.autoPlayQuestionAudio !== false &&
      speakSample &&
      (nq.kind === 'listen-meaning' || nq.kind === 'listen-target' || nq.kind === 'listen-tap')
    ) {
      autoPlayTimerId = window.setTimeout(() => {
        autoPlayTimerId = null;
        if (!disposed && scheduledTok === questionToken) speakLangText(lang, speakSample, studyPrefsNow.defaultAudioRate ?? 0.96);
      }, 200);
    }
  };

  const renderSummary = async () => {
    clearSessionDraft(draftRouteKey);
    document.querySelector('.feedback-bar')?.remove();
    shell.setProgress(100, '100%');
    const unifiedMetrics = computeUnifiedSessionMetrics(sessionOutcome.getSummary(), {
      skippedCount,
      fallbackAttempts: attemptCount,
      fallbackCorrect: correctCount,
    });
    const acc = unifiedMetrics.accuracyPct;
    const displayAcc = unifiedMetrics.firstTryAccuracyPct;
    // Lỗi 145: Dùng chung một đồng hồ `sessionTracker` duy nhất cho cả phiên & thời gian làm bài
    const elapsedSec = Math.max(5, Math.round(sessionTracker.getElapsedMs() / 1000));
    const minStr = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const finalBoostMult = getEffectiveBoostMult();
    // Lỗi 127 + Wave 14 (GỐC 4): XP phân biệt rõ đúng/sai — 0 câu đúng = 0 XP; thưởng hoàn hảo chỉ khi đúng ngay lần đầu 100%.
    const plannedXp =
      correctCount > 0
        ? earnedXp + (displayAcc === 100 && skippedCount === 0 && attemptCount > 0 ? 15 * finalBoostMult : 0)
        : 0;
    let totalXp = plannedXp;
    let xpDailyCapHit = false;
    let coinsDelta = 0;

    if (!recordedSummary) {
      recordedSummary = true;
      // Lỗi 115: Chỉ bắn confetti khi người học thực sự làm và trả lời đúng ít nhất 1 câu.
      if (correctCount > 0) {
        confetti({ particleCount: 75, spread: 75, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
      }
      if (opts.mode === 'unit') {
        if (correctCount > 0) {
          markLangStepDone(lang, `u${unit.id}:s${stepIndex}`);
          void recordUnitCompletedAt(`${lang}:u${unit.id}`).catch(() => {});
          saveLangActiveStage(lang, unit.stage);
          if (displayAcc >= 90) recordDailyQuestProgress({ highAcc: 1 });
          if (stepIndex >= totalSteps && getXpBoostRemainingSec() === 0) {
            const until = activateXpBoost(15, { source: 'legendary' });
            if (until) boostUnlocked = true;
          }
        }
        for (const w of buildLangMicroLessons(filteredUnit, stageExtraWords, lang, { ageBand })[stepIndex - 1]?.words ?? []) {
          await addCardToSrs({
            itemId: w.id,
            facet: 'vocab',
            hanzi: w.text,
            pinyin: w.reading && w.reading !== w.text ? `${w.reading} · ${w.phonetic}` : w.phonetic,
            meaningVi: w.meaningVi,
            example: w.example ? { hanzi: w.example.target, pinyin: w.example.reading ?? '', vi: w.example.vi } : undefined,
            tags: [`${lang}-u${unit.id}`],
          }).catch(() => {});
        }
      } else if (opts.mode === 'legendary') {
        if (correctCount > 0) {
          markLangLegendaryDone(lang, unit.id, { highAcc: displayAcc >= 90 });
          saveLangActiveStage(lang, unit.stage);
          if (getXpBoostRemainingSec() === 0) {
            const until = activateXpBoost(15, { source: 'legendary' });
            if (until) boostUnlocked = true;
          }
        }
      } else if (opts.mode === 'placement') {
        const rawPlaced = computePlacedStageFromScores(placementStageCorrect);
        // Lỗi 151: Kẹp chặng xếp cấp theo nhóm tuổi (4-6 tối đa Chặng 1; 7-11 tối đa Chặng 2; 12+ tối đa Chặng 3)
        const maxStageForBand: 1 | 2 | 3 | 4 = ageBand === '4-6' ? 1 : ageBand === '7-11' ? 2 : ageBand === '12+' ? 3 : 4;
        placedStageResult = Math.min(rawPlaced, maxStageForBand) as 1 | 2 | 3 | 4;
        // Lỗi 151: Xếp cấp CHỈ đặt điểm bắt đầu (`placedStage`), TUYỆT ĐỐI không bơm 161+ bước hoàn thành giả cho các bài chưa học!
        applyLangPlacementStage(lang, placedStageResult, []);
        // Khởi tạo vòng đời theta IRT sạch từ kết quả xếp lớp (DT2-064)
        initBrainFromPlacement(lang, placedStageResult);
      } else if (opts.mode !== 'recover-heart') {
        recordDailyQuestProgress({ lessons: 1, highAcc: acc >= 90 ? 1 : 0 });
      }
      const before = await ensureProgress();
      const source =
        opts.mode === 'recover-heart'
          ? 'recover-heart'
          : opts.mode === 'placement'
            ? 'placement'
            : opts.mode === 'legendary'
              ? 'legendary'
              : 'lesson';
      const activityKey =
        opts.mode === 'placement'
          ? `placement:${lang}`
          : opts.mode === 'recover-heart'
            ? `recover-heart:${lang}`
            : `${lang}:${opts.mode}:u${unit.id}:s${stepIndex}`;
      const rewardXp =
        opts.mode === 'placement'
          ? (correctCount > 0 ? totalXp : 0)
          : opts.mode === 'recover-heart'
            ? Math.min(10, totalXp)
            : totalXp;
      const after = await recordStudyActivity({
        xpEarned: rewardXp,
        gemsEarned:
          opts.mode === 'recover-heart' || opts.mode === 'placement' || rewardXp <= 0 ? 0 : undefined,
        source,
        activityKey,
      });
      totalXp = Math.max(0, after.xp - before.xp);
      xpDailyCapHit = rewardXp > 0 && totalXp < rewardXp;
      coinsDelta = Math.max(0, getGems(after) - getGems(before));
    }

    if (disposed) return;

    const nextHref =
      opts.mode === 'unit' && stepIndex < totalSteps
        ? `#/${lang}/lesson/${unit.id}/${stepIndex + 1}`
        : `#/${lang}/path`;
    const nextLabel =
      opts.mode === 'unit' && stepIndex < totalSteps
        ? `Sang Phần ${stepIndex + 1}/${totalSteps} →`
        : `Về Lộ trình ${lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}`;

    const placedMeta = course.stages.find((s) => s.id === placedStageResult) ?? course.stages[0];

    shell.body.innerHTML = `
      <section class="clay-card" style="padding:32px 26px;max-width:600px;margin:16px auto 0;text-align:center;">
        <div style="margin-bottom:10px;"><span class="yw-room-pill ${isLegendary ? 'is-legendary' : ''}">${isLegendary ? 'Huy chương Huyền Thoại' : opts.mode === 'placement' ? `Xếp thẳng vào ${escapeHtml(placedMeta.shortLabel)}` : opts.mode === 'recover-heart' ? escapeHtml(resolvePracticeSessionMode(opts.mode).labelVi) : 'Hoàn thành chặng học'}</span></div>
        <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">
          ${opts.mode === 'placement' ? `Chúc mừng! Bạn bắt đầu từ ${escapeHtml(placedMeta.title)}` : opts.mode === 'recover-heart' ? 'Hoàn thành phiên ôn củng cố miễn phí' : `${escapeHtml(unit.title)} · Phần ${stepIndex}/${totalSteps}`}
        </h1>
        <p style="margin:0 0 20px;color:var(--ac-muted);font-size:14.5px;">
          ${
            opts.mode === 'placement'
              ? `Kết quả từng cấp: C1 (${placementStageCorrect[1]}/2) · C2 (${placementStageCorrect[2]}/2) · C3 (${placementStageCorrect[3]}/2) · C4 (${placementStageCorrect[4]}/2). ${placedStageResult > 1 ? `Đã đặt vị trí bắt đầu tại Chặng ${placedStageResult} (các bài chặng trước được giữ nguyên chưa học để bạn ôn bất kỳ lúc nào).` : 'Bắt đầu vững chắc từ Chặng 1.'}`
              : 'Từ mới đã tự động đưa vào lịch ôn tập để nhắc lại đúng lúc.'
          }
        </p>

        ${
          boostUnlocked
            ? `<div data-xp-boost-banner style="padding:12px 16px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);font-weight:800;font-size:13.5px;color:var(--ac-gold-deep);margin-bottom:18px;">Kích hoạt XP Boost ×2 trong 15 phút — tiếp tục học ngay để nhân đôi điểm thưởng.</div>`
            : ''
        }

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px;">
          <div style="padding:15px 10px;border-radius:16px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-gold-deep);">TỔNG XP ${finalBoostMult > 1 ? '(×2)' : ''}</div>
            <div data-summary-xp style="font-size:25px;font-weight:800;color:var(--ac-ink);">+${totalXp}</div>
            ${xpDailyCapHit ? `<div data-summary-xp-cap-note style="font-size:10.5px;font-weight:700;color:var(--ac-muted);margin-top:2px;">Đã chạm trần XP hôm nay</div>` : ''}
          </div>
          <div style="padding:15px 10px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">CHÍNH XÁC</div>
            <div data-summary-accuracy style="font-size:25px;font-weight:800;color:var(--ac-ink);">${unifiedMetrics.gradedCount > 0 ? `${displayAcc}%` : '—'}</div>
            ${
              unifiedMetrics.skippedCount > 0
                ? `<div data-summary-skip-note style="font-size:11px;font-weight:700;color:var(--ac-muted);margin-top:2px;">${unifiedMetrics.gradedCount > 0 ? `${unifiedMetrics.solvedCount}/${unifiedMetrics.gradedCount} câu đã chấm · ` : ''}bỏ qua ${unifiedMetrics.skippedCount}</div>`
                : displayAcc < acc
                  ? `<div style="font-size:11px;font-weight:700;color:var(--ac-muted);margin-top:2px;">Hoàn thành sau gợi ý: ${acc}%</div>`
                  : ''
            }
          </div>
          <div style="padding:15px 10px;border-radius:16px;background:var(--ac-sky-soft);border:1.5px solid rgba(14,165,233,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-sky-deep);">THỜI GIAN LÀM BÀI</div>
            <div style="font-size:25px;font-weight:800;color:var(--ac-ink);">${minStr}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:20px;">
          <span class="yw-combo-pill">Combo tối đa ×${maxCombo}</span>
          ${coinsDelta > 0 ? `<span class="yw-room-pill">+${coinsDelta} Ngọc</span>` : ''}
          ${(() => {
            const sum = sessionOutcome.getSummary();
            const pills: string[] = [];
            if (sum.gradedFirstPassCount > 0) {
              pills.push(
                `<span class="yw-room-pill" data-yl005-summary>Đúng lần đầu: ${sum.firstTryCorrect} · Sau gợi ý: ${sum.hintAssistedCorrect}${sum.seenAnswerRetryCorrect > 0 ? ` · Đã xem đáp án: ${sum.seenAnswerRetryCorrect}` : ''}</span>`,
              );
            }
            const totalSpk = sum.speaking.asrPassed + sum.speaking.asrBelowThreshold + sum.speaking.ungraded;
            if (totalSpk > 0) {
              pills.push(
                `<span class="yw-room-pill" data-yl008-speaking-summary>Luyện nói: đạt ${sum.speaking.asrPassed} · cần luyện thêm ${sum.speaking.asrBelowThreshold} · chưa chấm được ${sum.speaking.ungraded} (${sum.ungradedSpeakingPct}%)</span>`,
              );
            }
            return pills.join('');
          })()}
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:14px;">
          <a href="${escapeHtml(nextHref)}" class="btn btn-comm">${escapeHtml(opts.mode === 'placement' ? `Vào ngay ${placedMeta.shortLabel} →` : nextLabel)}</a>
          <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
          ${
            reviewLog.length > 0
              ? `<button type="button" class="btn btn-soft" data-ls-toggle-review>${showLessonReview ? 'Ẩn xem lại' : `Xem lại (${reviewLog.length}/${queue.length} câu đã làm)`}</button>`
              : ''
          }
        </div>

        <div data-yl145-diagnostic-summary></div>

        ${
          opts.mode === 'unit' && !isPreschool
            ? `<div data-yl153-free-prod-host></div>`
            : ''
        }

        ${
          reviewLog.length > 0
            ? `<div data-ls-review-panel style="margin-top:14px;text-align:left;display:${showLessonReview ? 'grid' : 'none'};grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;">
                ${reviewLog
                  .map(
                    (r, i) => `
                    <div style="padding:12px 14px;border-radius:14px;border:1.5px solid ${r.ok ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'};background:${r.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                      <div style="font-size:11.5px;font-weight:800;color:${r.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">Câu ${i + 1} · ${r.ok ? 'Đúng' : 'Cần ôn'}</div>
                      <div style="font-size:15.5px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${escapeHtml(r.title)}</div>
                      <div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:2px;">${escapeHtml(r.answer)}</div>
                    </div>
                  `,
                  )
                  .join('')}
              </div>`
            : ''
        }
      </section>
    `;
    // Lỗi 126: Đóng/mở bảng Xem lại tại chỗ — KHÔNG gọi lại renderSummary() làm mất bài tự tạo câu vừa hoàn thành!
    shell.body.querySelector<HTMLButtonElement>('[data-ls-toggle-review]')?.addEventListener('click', (ev) => {
      showLessonReview = !showLessonReview;
      const btn = ev.currentTarget as HTMLButtonElement | null;
      if (btn) {
        btn.textContent = showLessonReview ? 'Ẩn xem lại' : `Xem lại (${reviewLog.length}/${queue.length} câu đã làm)`;
      }
      const panel = shell.body.querySelector<HTMLElement>('[data-ls-review-panel]');
      if (panel) panel.style.display = showLessonReview ? 'grid' : 'none';
    });
    shell.body.querySelector('[data-ls-guest-auth]')?.addEventListener('click', () => {
      openAuthModalWithComplianceGate(settings, {
        onSuccess: () => {
          window.location.hash = `#/${lang}/path`;
        },
      });
    });
    shell.body.querySelector('[data-post-lesson-sync-dismiss]')?.addEventListener('click', () => {
      shell.body.querySelector('[data-post-lesson-safari-sync]')?.remove();
    });

    const diagHost = shell.body.querySelector<HTMLElement>('[data-yl145-diagnostic-summary]');
    if (diagHost) {
      const historical = await listAttemptEventsForScope({ lang }).catch(() => [] as AttemptLogRecord[]);
      const summary = buildSessionDiagnosticSummary(sessionAttemptEvents, historical);
      mountSessionDiagnosticSummary(diagHost, {
        summary,
        taughtLangWords: taughtLangPoolForDrill.length > 0 ? taughtLangPoolForDrill : introWords,
        isPreschool,
      });
    }

    const freeProdHost = shell.body.querySelector<HTMLElement>('[data-yl153-free-prod-host]');
    if (freeProdHost && opts.mode === 'unit' && !isPreschool) {
      const microWords = buildLangMicroLessons(filteredUnit, stageExtraWords, lang, { ageBand })[stepIndex - 1]?.words ?? filteredUnit.words;
      const targetW = microWords[0];
      if (targetW) {
        const fpPrompt = buildFreeProductionPromptFromWord({
          id: `${lang}-fp-${targetW.id}`,
          lang,
          targetWord: targetW.text,
          targetPinyinOrReading: targetW.reading && targetW.reading !== targetW.text ? targetW.reading : targetW.phonetic,
          grammarId: unit.grammar ? `${lang}-u${unit.id}-grammar` : undefined,
          grammarMustMatchRe: unit.grammar?.grammarMustMatchRe,
          promptVi: unit.grammar?.productionPromptVi,
          forbiddenExampleSentences: [
            ...(targetW.example ? [targetW.example.target] : []),
            ...(targetW.examples ?? []).map((e) => e.target),
            ...(unit.grammar?.example ? [unit.grammar.example.target] : []),
          ],
        });
        const freshLangProg = loadLangProgress(lang);
        const isEarlyBeginnerFp =
          unit.stage === 1 &&
          (freshLangProg.placedStage ?? 1) <= 1 &&
          ((unit.id === 1 && stepIndex <= 2) || freshLangProg.completedSteps.length < 2);
        const chipPool = (taughtLangPoolForDrill.length > 0 ? taughtLangPoolForDrill : introWords).slice(0, 8);
        cleanupFreeProdCard?.();
        cleanupFreeProdCard = mountFreeProductionCard(freeProdHost, {
          prompt: fpPrompt,
          itemIdForSrs: targetW.id,
          ageBand,
          grammarTitle: unit.grammar?.title,
          grammarFormula: unit.grammar?.formula,
          requireGrammarCompleteButton: Boolean(unit.grammar),
          suggestedChips: chipPool.map((w) => ({
            text: w.text,
            sub: lang === 'ja' ? (w.reading && w.reading !== w.text ? w.reading : w.phonetic) : undefined,
          })),
          collapsedBeginnerMode: isEarlyBeginnerFp,
        });
      }
    }
  };

  const render = () => {
    if (disposed) return;
    if (sessionRestReached) {
      document.querySelector('.feedback-bar')?.remove();
      shell.setProgress(100, 'Nghỉ ngơi');
      shell.body.innerHTML = renderSessionRestScreenHtml({
        ageBand,
        limitMinutes: sessionTracker.limitMinutes,
        answeredCount: attemptCount,
        savedXp: sessionRestSavedXp,
        streak: sessionRestStreak,
        backHref: `#/${lang}/path`,
      });
      shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          speakVietnamesePrompt(btn.dataset.kidsSpeakPrompt ?? 'Hoan hô! Bé giỏi quá!');
        });
      });
      shell.body.querySelector('[data-rest-extend-5]')?.addEventListener('click', () => {
        sessionTracker.extendMinutes(5);
        sessionRestReached = false;
        recordedSummary = false;
        render();
      });
      return;
    }

    if (done) {
      if (!summaryStarted) {
        summaryStarted = true;
        shell.body.innerHTML = `<div data-lesson-finishing style="padding:36px 20px;text-align:center;color:var(--ac-muted);font-weight:700;">Đang tổng kết bài học…</div>`;
        void renderSummary();
      }
      return;
    }

    if (showGrammarIntro) {
      const g = unit.grammar;
      const introAudioInstruction = 'Bé chạm từng hình để nghe từ mới nhé!';
      const introIdSet = new Set(introWords.map((w) => w.id));
      const reviewIntroMap = new Map<string, LangVocabItem>();
      if (!isPreschool) {
        for (const qItem of queue) {
          if (qItem.sourceWord && !introIdSet.has(qItem.sourceWord.id) && !reviewIntroMap.has(qItem.sourceWord.id)) {
            reviewIntroMap.set(qItem.sourceWord.id, qItem.sourceWord);
          }
          if (qItem.pairs) {
            for (const pr of qItem.pairs) {
              if (!introIdSet.has(pr.id) && !reviewIntroMap.has(pr.id)) {
                const found = wordById.get(pr.id) ?? taughtLangPoolForDrill.find((w) => w.id === pr.id);
                if (found) reviewIntroMap.set(found.id, found);
              }
            }
          }
        }
      }
      const reviewIntroWords = Array.from(reviewIntroMap.values());
      shell.setProgress(4, 'Từ mới');
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:26px 24px;max-width:650px;margin:12px auto 0;">
          ${
            pendingDraft
              ? renderSessionDraftBannerHtml({
                  summaryVi: `Phát hiện bài học đang làm dở (câu ${Math.min(pendingDraft.currentIdx + 1, Math.max(pendingDraft.totalQuestions, queue.length))}/${Math.max(pendingDraft.totalQuestions, queue.length)})`,
                  detailVi: `Đã trả lời ${pendingDraft.stats.attemptCount} câu (${pendingDraft.stats.correctCount} đúng) — tiến độ được tự động giữ lại.`,
                })
              : ''
          }
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="yw-room-pill">${isPreschool ? 'Nghe & Chạm hình (4–6 tuổi)' : 'Làm quen từ mới · Chạm để nghe'}</span>
            <span style="font-size:13px;font-weight:700;color:var(--ac-muted);">${escapeHtml(unit.levelBadge)} · ${escapeHtml(getDisplayUnitMeta(lang, unit, ageBand).title)}</span>
          </div>
          ${
            isPreschool
              ? `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
                  <button type="button" class="btn btn-listen" data-kids-speak-prompt="${escapeHtml(introAudioInstruction)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">Nghe hướng dẫn</button>
                  <div style="font-size:15px;font-weight:700;color:var(--ac-ink);flex:1;min-width:180px;">${escapeHtml(introAudioInstruction)}</div>
                </div>`
              : unit.id === 1 && stepIndex === 1
                ? `<div style="padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;font-size:12.5px;color:var(--ac-ink-2);font-weight:600;">
                    ${
                      isChildProfile
                        ? `<strong>Mẹo nhỏ:</strong> ${escapeHtml(
                            adaptInstructionForAgeBand(
                              lang === 'en'
                                ? 'Chạm từng thẻ để nghe phát âm mẫu; phần trong dấu /.../ là ký hiệu IPA giúp đọc chuẩn từng âm.'
                                : 'Bài đầu bắt đầu bằng chữ mềm Hiragana dễ nhớ kèm cách đọc Rōmaji bên dưới — chạm từng thẻ để nghe phát âm mẫu.',
                              ageBand,
                            ),
                          )}`
                        : lang === 'en'
                          ? '<strong>Mẹo cho người mới:</strong> Chạm từng thẻ để nghe phát âm mẫu; phần trong dấu <code>/.../</code> là ký hiệu IPA giúp đọc chuẩn từng âm.'
                          : '<strong>Mẹo cho người mới:</strong> Bài đầu bắt đầu bằng chữ mềm Hiragana dễ nhớ kèm cách đọc Rōmaji bên dưới — chạm từng thẻ để nghe phát âm mẫu.'
                    }
                  </div>`
                : ''
          }
          ${
            introWords.length > 0
              ? `${!isPreschool ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                    <span style="font-size:13.5px;font-weight:700;color:var(--ac-muted);">Chạm từng thẻ hoặc bấm nghe nhanh toàn bộ từ mới:</span>
                    <button type="button" class="btn btn-sm btn-listen" data-ls-intro-play-all>${LS_SPEAKER_ICON_SVG} Nghe lượt ${introWords.length} từ</button>
                  </div>` : ''}
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${isPreschool ? '185px' : '210px'},1fr));gap:10px;margin-bottom:12px;">
                  ${introWords
                    .map((w, idx) =>
                      isPreschool
                        ? `<button type="button" class="yw-match-card kids-option-card ${activeLsIntroWordIdx === idx ? 'is-selected' : ''}" data-ls-intro-word="${idx}" aria-pressed="${activeLsIntroWordIdx === idx ? 'true' : 'false'}" ${activeLsIntroWordIdx === idx ? 'data-vocab-active="1"' : ''} style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;padding:12px;position:relative;">
                            <span data-card-speaker aria-hidden="true" style="position:absolute;top:8px;right:8px;width:24px;height:24px;border-radius:999px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;">${LS_SPEAKER_ICON_SVG}</span>
                            ${renderVisualCueTileHtml(w.meaningVi, w.text, 58)}
                            <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:20px;font-weight:800;color:var(--ac-ink);">${escapeHtml(w.text)}</span>
                            <span style="font-size:12.5px;color:var(--ac-muted);font-weight:700;">${escapeHtml(w.meaningVi)}</span>
                          </button>`
                        : `<button type="button" class="yw-match-card ${activeLsIntroWordIdx === idx ? 'is-selected' : ''}" data-ls-intro-word="${idx}" aria-pressed="${activeLsIntroWordIdx === idx ? 'true' : 'false'}" ${activeLsIntroWordIdx === idx ? 'data-vocab-active="1"' : ''} style="min-height:80px;padding:10px 12px;text-align:left;align-items:flex-start;">
                            <div style="display:flex;align-items:center;gap:10px;width:100%;">
                              ${renderConceptVisualBadgeHtml(w.meaningVi, w.text, 40, w.pos ?? '')}
                              <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                                <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:19px;font-weight:800;color:var(--ac-ink);">${lang === 'ja' && getJapaneseFuriganaEnabled() && w.reading && /[\u4E00-\u9FFF]/.test(w.text) ? renderJapaneseRubyHtml(w.text, w.reading) : escapeHtml(w.text)}</span>
                                ${getLangHintsPreference(lang) ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:12px;color:var(--ac-brand-text);font-weight:600;">${escapeHtml(formatDisplayPhonetic(w.phonetic, w.text))}</span>` : ''}
                              </div>
                              <span data-card-speaker aria-hidden="true" style="width:26px;height:26px;border-radius:999px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;flex:none;">${LS_SPEAKER_ICON_SVG}</span>
                            </div>
                            <span style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(w.meaningVi)}</span>
                          </button>`,
                    )
                    .join('')}
                </div>
                ${lsIntroWordNotice ? `<div data-vocab-status role="status" style="margin-bottom:14px;padding:8px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:700;">${escapeHtml(lsIntroWordNotice)}</div>` : ''}
                ${
                  !isPreschool && reviewIntroWords.length > 0
                    ? `<div data-ls-intro-review-strip style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;">
                        <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:8px;">Ôn kèm từ bài trước (${reviewIntroWords.length} từ đã học — chạm để nghe lại)</div>
                        <div style="display:flex;flex-wrap:wrap;gap:8px;">
                          ${reviewIntroWords
                            .map(
                              (rw, rIdx) => `<button type="button" class="btn btn-sm btn-soft" data-ls-intro-review-word="${rIdx}" style="display:inline-flex;align-items:center;gap:6px;">
                                <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-weight:800;">${escapeHtml(rw.text)}</span>
                                <span style="font-size:12px;color:var(--ac-muted);">· ${escapeHtml(rw.meaningVi)}</span>
                              </button>`,
                            )
                            .join('')}
                        </div>
                      </div>`
                    : ''
                }`
              : ''
          }
          ${
            !isPreschool && stepIndex === 1 && (settings.startingLevel ?? 1) >= 2
              ? `<div style="padding:14px 16px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:18px;">
                  <div style="font-weight:800;font-size:17px;color:var(--ac-ink);margin-bottom:6px;">${escapeHtml(g.title)}</div>
                  <div style="padding:9px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);font-weight:800;font-size:14px;color:var(--ac-brand-text);margin-bottom:10px;">
                    ${escapeHtml(g.formula)}
                  </div>
                  <p style="margin:0 0 8px;font-size:14px;line-height:1.55;color:var(--ac-ink-2);">${escapeHtml(g.explainVi)}</p>
                  <div style="padding:9px 12px;border-radius:10px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
                    <div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:19px;font-weight:800;color:var(--ac-ink);margin:2px 0;">${lang === 'ja' && getJapaneseFuriganaEnabled() && g.example.reading && /[\u4E00-\u9FFF]/.test(g.example.target) ? renderJapaneseRubyHtml(g.example.target, g.example.reading) : escapeHtml(g.example.target)}</div>
                    <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(g.example.vi)}</div>
                  </div>
                </div>`
              : ''
          }
          <button type="button" class="btn btn-comm" data-lang-start style="width:100%;${isPreschool ? `min-height:${PRESCHOOL_TOUCH_MIN_PX}px;font-size:18px;` : ''}">${isPreschool ? `Bắt đầu chơi & nghe (${introWords.length} từ) →` : reviewIntroWords.length > 0 ? `Bắt đầu luyện tập (${introWords.length} từ mới + ${reviewIntroWords.length} từ ôn lại) →` : `Bắt đầu luyện tập (${introWords.length} từ mới) →`}</button>
        </section>
      `;
      shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((b) => {
        b.addEventListener('click', () => {
          speakVietnamesePrompt(b.dataset.kidsSpeakPrompt ?? introAudioInstruction);
        });
      });
      shell.body.querySelector('[data-ls-intro-play-all]')?.addEventListener('click', () => {
        cancelLsIntroPlayAll();
        introWords.forEach((w, idx) => {
          const tId = window.setTimeout(() => {
            if (disposed || !showGrammarIntro) return;
            activeLsIntroWordIdx = idx;
            const ph = getLangHintsPreference(lang) ? formatDisplayPhonetic(w.phonetic, w.text) : '';
            const dupPh = ph && ph.toLowerCase() === w.meaningVi.trim().toLowerCase();
            lsIntroWordNotice = `Đang nghe (${idx + 1}/${introWords.length}): ${w.text}${ph && !dupPh ? ` (${ph})` : ''} — ${w.meaningVi}`;
            render();
            speakLangText(lang, w.text, 0.96);
          }, idx * 1250);
          lsIntroPlayAllTimers.push(tId);
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-ls-intro-word]').forEach((b) => {
        b.addEventListener('click', () => {
          cancelLsIntroPlayAll();
          const idx = Number(b.dataset.lsIntroWord);
          const w = introWords[idx];
          if (!w) return;
          activeLsIntroWordIdx = idx;
          const ph = getLangHintsPreference(lang) ? formatDisplayPhonetic(w.phonetic, w.text) : '';
          const dupPh = ph && ph.toLowerCase() === w.meaningVi.trim().toLowerCase();
          lsIntroWordNotice = `Đang nghe: ${w.text}${ph && !dupPh ? ` (${ph})` : ''} — ${w.meaningVi}`;
          render();
          speakLangText(lang, w.text, 0.96);
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-ls-intro-review-word]').forEach((b) => {
        b.addEventListener('click', () => {
          cancelLsIntroPlayAll();
          const idx = Number(b.dataset.lsIntroReviewWord);
          const rw = reviewIntroWords[idx];
          if (!rw) return;
          const ph = getLangHintsPreference(lang) ? formatDisplayPhonetic(rw.phonetic, rw.text) : '';
          const dupPh = ph && ph.toLowerCase() === rw.meaningVi.trim().toLowerCase();
          lsIntroWordNotice = `Ôn lại: ${rw.text}${ph && !dupPh ? ` (${ph})` : ''} — ${rw.meaningVi}`;
          render();
          speakLangText(lang, rw.text, 0.96);
        });
      });
      shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
        applyPendingLangDraft();
      });
      shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
        pendingDraft = null;
        clearSessionDraft(draftRouteKey);
        render();
      });
      shell.body.querySelector('[data-lang-start]')?.addEventListener('click', () => {
        cancelLsIntroPlayAll();
        showGrammarIntro = false;
        render();
        const q0 = queue[0];
        const firstText = q0?.sentenceTarget ?? q0?.targetText;
        if (firstText && (q0.kind === 'listen-meaning' || q0.kind === 'listen-target' || q0.kind === 'listen-tap')) {
          window.setTimeout(() => {
            if (!disposed) speakLangText(lang, firstText, 0.96);
          }, 180);
        }
      });
      return;
    }

    const q = queue[qIdx];
    const progressDisplay = formatSessionProgressLabel({
      currentIndex: qIdx,
      plannedTotal: plannedQuestionCount,
      queueLength: queue.length,
      answeredCurrent: Boolean(feedback),
      minPct: 6,
      maxPct: 98,
    });
    shell.setProgress(progressDisplay.pct, progressDisplay.label);
    // Mini-Birdbrain Adaptive Hard Mode: chỉ ẩn gợi ý ở cấp >= 2 để người mới Cấp 1 luôn giữ Pinyin/Furigana/IPA
    const isHardBirdbrain = combo >= 4 && !q.isRetry && unit.stage >= 2 && userPinnedHints !== true;
    const effectiveToggleHints = isLegendary
      ? false
      : q.hideHintsBeforeAnswer
        ? questionHintsOverride !== null
          ? questionHintsOverride
          : false
        : userPinnedHints !== null
          ? userPinnedHints
          : supportAutoHints
            ? true
            : showHints && !isHardBirdbrain;
    // D2: Giữ đúng trạng thái công tắc IPA/Phiên âm ngay cả sau khi trả lời (kể cả khung phản hồi & tra cứu chạm chữ).
    const effHints = isLegendary
      ? false
      : isPlacement
        ? Boolean(feedback || !q.hideHintsBeforeAnswer)
        : effectiveToggleHints;
    const isDeafMode = getAccessibilityPrefs().deafFriendlyMode;
    const isBlindListenQuestion =
      (q.kind === 'listen-meaning' || q.kind === 'listen-target' || q.kind === 'listen-tap') &&
      (Boolean(q.hideHintsBeforeAnswer) || isPreschool || isLegendary);
    const isBlindListenActive =
      isBlindListenQuestion &&
      !feedback &&
      !isDeafMode &&
      (isLegendary || isPreschool || questionHintsOverride !== true);

    let bodyHtml = '';

    if (q.kind === 'listen-meaning') {
      const lmPhonetic =
        formatDisplayPhonetic(q.phonetic, q.targetText) ||
        resolveLangTokenPhonetic(lang, q.targetText ?? '', wordIndex, activeEnAccent);
      const isBlindListen = isBlindListenActive;
      const meaningCue = !isBlindListen
        ? getVisualCueForMeaning(q.meaningVi ?? q.sourceWord?.meaningVi ?? '', q.targetText ?? '')
        : null;
      const meaningCueHtml = meaningCue && meaningCue.id !== 'word-card'
        ? `<div class="yw-unit-visual" style="width:52px;height:52px;border-radius:14px;background:${meaningCue.bg};color:${meaningCue.color};border:1.5px solid ${meaningCue.color}33;display:flex;align-items:center;justify-content:center;flex-shrink:0;" aria-hidden="true">${meaningCue.svg}</div>`
        : '';
      const lmTargetHtml =
        lang === 'ja' && effHints && q.reading && q.reading !== q.targetText && /[\u4E00-\u9FFF]/.test(q.targetText ?? '')
          ? `<span data-sentence-phonetic>${renderJapaneseRubyHtml(q.targetText ?? '', q.reading)}</span>`
          : escapeHtml(q.targetText ?? '');
      bodyHtml = `
        <div style="margin:14px 0 20px;">
          <div class="yw-transcript-box" style="width:100%;box-sizing:border-box;flex-direction:row;align-items:center;gap:16px;flex-wrap:wrap;">
            ${meaningCueHtml}
            <div style="flex:1;min-width:190px;">
              ${
                isBlindListen
                  ? `<div data-blind-listen-notice style="font-size:14px;font-weight:700;color:var(--ac-muted);">${isPreschool ? 'Bấm loa để nghe rồi chạm đúng hình nhé!' : 'Chế độ Nghe mù — nghe âm thanh trước rồi chọn nghĩa đúng bên dưới (chữ & phiên âm sẽ hiện sau khi trả lời).'}</div>`
                  : `<div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:32px;font-weight:800;color:var(--ac-ink);">${lmTargetHtml}</div>
                     ${effHints && lmPhonetic ? `<div class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-sentence-phonetic style="font-size:14.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(lmPhonetic)}${feedback && q.hanViet ? ` · Hán–Việt: ${escapeHtml(q.hanViet)}` : ''}</div>` : ''}`
              }
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
                <button type="button" class="btn ${isPreschool ? 'btn-listen' : 'btn-sm btn-listen'}" data-ls-play="1" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>Nghe mẫu${isPreschool ? '' : ' (R)'}</button>
                <button type="button" class="btn ${isPreschool ? 'btn-soft' : 'btn-sm btn-soft'}" data-ls-play="0.72" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>Nghe chậm</button>
                ${!isPreschool ? renderAudioSourceChipHtml(lang, q.targetText ?? '', q.sourceWord?.audio) : ''}
              </div>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:${isPreschool ? 'repeat(auto-fit,minmax(175px,1fr))' : (q.options ?? []).length === 4 ? 'repeat(2,minmax(0,1fr))' : 'repeat(auto-fit,minmax(220px,1fr))'};gap:12px;">
          ${(() => {
            const opts = q.options ?? [];
            const showChildBadges =
              !isPreschool &&
              ageBand === '7-11' &&
              areOptionVisualsDistinct(
                opts.map((o) => ({ meaningVi: o.label, target: wordById.get(o.value)?.text ?? o.sub ?? '' })),
              );
            return opts
              .map(
                (o) => {
                  const wOpt = wordById.get(o.value);
                  const optTarget = wOpt?.text ?? o.sub ?? '';
                  return `
                <button type="button" class="yw-match-card ${isPreschool ? 'kids-option-card' : ''} ${feedback && o.value === q.answer ? 'is-correct' : ''}" data-ls-opt="${escapeHtml(o.value)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${feedback ? 'disabled' : ''}>
                  ${isPreschool ? renderVisualCueTileHtml(o.label, optTarget, 58) : showChildBadges ? renderConceptVisualBadgeHtml(o.label, optTarget, 36, wOpt?.pos ?? '') : ''}
                  <span style="font-size:${isPreschool ? '14px' : '16px'};${isPreschool ? 'color:var(--ac-muted);font-weight:700;' : ''}">${escapeHtml(o.label)}</span>
                </button>
              `;
                },
              )
              .join('');
          })()}
        </div>
      `;
    } else if (q.kind === 'meaning-to-target') {
      bodyHtml = `
        <div style="padding:22px 24px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 20px;text-align:center;">
          <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Nghĩa tiếng Việt</div>
          <div style="font-size:25px;font-weight:800;color:var(--ac-ink);">“${escapeHtml(q.meaningVi ?? '')}”</div>
        </div>
        <div style="display:grid;grid-template-columns:${(q.options ?? []).length === 4 ? 'repeat(2,minmax(0,1fr))' : 'repeat(auto-fit,minmax(180px,1fr))'};gap:12px;">
          ${(q.options ?? [])
            .map((o) => {
              const optPh =
                formatDisplayPhonetic(o.sub, o.label) ||
                resolveLangTokenPhonetic(lang, o.label, wordIndex, activeEnAccent);
              return `
              <button type="button" class="yw-match-card ${feedback && o.value === q.answer ? 'is-correct' : ''}" data-ls-opt="${escapeHtml(o.value)}" ${feedback ? 'disabled' : ''}>
                <span style="font-size:21px;font-weight:800;">${escapeHtml(o.label)}</span>
                ${effHints && optPh ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-tile-phonetic style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(optPh)}</span>` : ''}
              </button>
            `;
            })
            .join('')}
        </div>
      `;
    } else if (q.kind === 'listen-target') {
      bodyHtml = `
        <div style="padding:20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <div style="font-size:14px;color:var(--ac-muted);font-weight:600;">${escapeHtml(adaptInstructionForAgeBand('Nghe kỹ âm thanh mẫu rồi chọn đúng từ tương ứng.', ageBand))}</div>
            ${renderAudioSourceChipHtml(lang, q.targetText ?? '', q.sourceWord?.audio)}
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-listen" data-ls-play="1" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>Nghe âm thanh</button>
            <button type="button" class="btn btn-soft" data-ls-play="0.72" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>Nghe chậm</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:${isPreschool ? 'repeat(auto-fit,minmax(175px,1fr))' : (q.options ?? []).length === 4 ? 'repeat(2,minmax(0,1fr))' : 'repeat(auto-fit,minmax(180px,1fr))'};gap:12px;">
          ${(() => {
            const opts = q.options ?? [];
            const showChildBadges =
              !isPreschool &&
              ageBand === '7-11' &&
              areOptionVisualsDistinct(
                opts.map((o) => {
                  const foundW = wordIndex.get(o.label.toLowerCase()) ?? wordIndex.get(o.label);
                  return { meaningVi: foundW?.meaningVi ?? o.label, target: o.label };
                }),
              );
            return opts
              .map((o) => {
                const foundW = wordIndex.get(o.label.toLowerCase()) ?? wordIndex.get(o.label);
                const optPh =
                  formatDisplayPhonetic(o.sub, o.label) ||
                  resolveLangTokenPhonetic(lang, o.label, wordIndex, activeEnAccent);
                return `
                <button type="button" class="yw-match-card ${isPreschool ? 'kids-option-card' : ''} ${feedback && o.value === q.answer ? 'is-correct' : ''}" data-ls-opt="${escapeHtml(o.value)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${feedback ? 'disabled' : ''}>
                  ${isPreschool ? renderVisualCueTileHtml(foundW?.meaningVi ?? o.label, o.label, 54) : showChildBadges ? renderConceptVisualBadgeHtml(foundW?.meaningVi ?? o.label, o.label, 34, foundW?.pos ?? '') : ''}
                  <span style="font-size:21px;font-weight:800;">${escapeHtml(o.label)}</span>
                  ${effHints && optPh ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-tile-phonetic style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(optPh)}</span>` : ''}
                </button>
              `;
              })
              .join('');
          })()}
        </div>
      `;
    } else if (q.kind === 'pattern-cloze') {
      const clozePromptPh =
        (lang === 'ja' && q.reading
          ? q.reading
              .split(/[_＿]{2,}/)
              .map((seg) => formatJapaneseSentenceRomaji(seg, seg, wordIndex))
              .join(' ___ ')
              .replace(/\s{2,}/g, ' ')
              .trim()
          : '') || resolveLangSentencePhonetic(lang, q.targetText, wordIndex, activeEnAccent);
      bodyHtml = `
        <div style="padding:20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 20px;">
          <div style="font-size:28px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">${escapeHtml(q.targetText ?? '')}</div>
          ${effHints && clozePromptPh ? `<div class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-sentence-phonetic style="font-size:13.5px;color:var(--ac-brand-text);font-weight:600;margin-bottom:4px;">${escapeHtml(clozePromptPh)}</div>` : ''}
          ${feedback && q.sentenceVi ? `<div style="font-size:14.5px;color:var(--ac-muted);font-weight:600;">Nghĩa: ${escapeHtml(q.sentenceVi)}</div>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px;">
          ${(q.options ?? [])
            .map((o) => {
              const optPh =
                formatDisplayPhonetic(o.sub, o.label) ||
                resolveLangTokenPhonetic(lang, o.label, wordIndex, activeEnAccent);
              return `
              <button type="button" class="yw-match-card ${feedback && o.value === q.answer ? 'is-correct' : ''}" data-ls-opt="${escapeHtml(o.value)}" ${feedback ? 'disabled' : ''}>
                <span style="font-size:22px;font-weight:800;">${escapeHtml(o.label)}</span>
                ${effHints && optPh ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-tile-phonetic style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(optPh)}</span>` : ''}
              </button>
            `;
            })
            .join('')}
        </div>
      `;
    } else if (q.kind === 'match-pairs') {
      bodyHtml = `
        <div class="yw-match-grid">
          <div class="yw-match-col">
            ${mpLeft
              .map((it) => {
                const m = mpMatched.has(it.id);
                const cls = m ? 'is-matched' : mpWrong?.l === it.id ? 'is-wrong' : mpSelL === it.id ? 'is-selected' : '';
                const mpPh =
                  formatDisplayPhonetic(it.phonetic, it.target) ||
                  resolveLangTokenPhonetic(lang, it.target, wordIndex, activeEnAccent);
                return `
                  <button type="button" class="yw-match-card ${cls}" data-lmp-l="${escapeHtml(it.id)}" ${m || feedback ? 'disabled' : ''}>
                    <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:19px;font-weight:800;">${lang === 'ja' && effHints && it.reading && it.reading !== it.target && /[\u4E00-\u9FFF]/.test(it.target) ? `<span data-tile-phonetic>${renderJapaneseRubyHtml(it.target, it.reading)}</span>` : escapeHtml(it.target)}</span>
                    ${effHints && mpPh ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-tile-phonetic style="font-size:11.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(mpPh)}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="yw-match-col">
            ${mpRight
              .map((it) => {
                const m = mpMatched.has(it.id);
                const cls = m ? 'is-matched' : mpWrong?.r === it.id ? 'is-wrong' : mpSelR === it.id ? 'is-selected' : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-lmp-r="${escapeHtml(it.id)}" ${m || feedback ? 'disabled' : ''}>
                    <span style="font-size:15px;">${escapeHtml(it.vi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        ${mpWrongFeedback ? `<div data-mp-wrong-feedback role="alert" style="margin-top:10px;padding:9px 12px;border-radius:11px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13.5px;font-weight:700;text-align:center;">${escapeHtml(mpWrongFeedback)}</div>` : ''}
      `;
    } else if (q.kind === 'translate-to-vi' || q.kind === 'translate-to-target' || q.kind === 'listen-tap') {
      const toVi = q.kind === 'translate-to-vi';
      const isListenTap = q.kind === 'listen-tap';
      const toViSentencePh = toVi
        ? lang === 'en'
          ? formatDisplayPhonetic(q.phonetic, q.sentenceTarget) ||
            resolveLangSentencePhonetic('en', q.sentenceTarget, wordIndex, activeEnAccent)
          : (q.sentenceReading && q.sentenceReading !== q.sentenceTarget
              ? `${q.sentenceReading} · ${formatJapaneseSentenceRomaji(q.sentenceTarget, q.sentenceReading, wordIndex)}`
              : formatJapaneseSentenceRomaji(q.sentenceTarget, q.sentenceReading, wordIndex) ||
                resolveLangSentencePhonetic('ja', q.sentenceTarget, wordIndex))
        : '';
      const tilePhoneticMap = (q as { bankTilePhonetics?: Record<string, string> }).bankTilePhonetics;
      const renderTileContent = (text: string): string => {
        if (toVi) return escapeHtml(text);
        const tilePh =
          formatDisplayPhonetic(tilePhoneticMap?.[text] || tilePhoneticMap?.[text.trim()], text) ||
          resolveLangTokenPhonetic(lang, text, wordIndex, activeEnAccent);
        const jaTileKana =
          lang === 'ja' && effHints && /[\u4E00-\u9FFF]/.test(text)
            ? (tilePh.split('·')[0]?.trim() && /^[\u3040-\u30FFー・]+$/.test(tilePh.split('·')[0].trim())
                ? tilePh.split('·')[0].trim()
                : resolveJaTokenKanaReading(text, wordIndex))
            : '';
        const jaTileDisplay = jaTileKana ? renderJapaneseRubyHtml(text, jaTileKana) : escapeHtml(text);
        const jaTileSub =
          lang === 'ja' && jaTileKana && tilePh.includes('·')
            ? tilePh.split('·').slice(1).join('·').trim()
            : tilePh;
        return `
          <span style="display:flex;flex-direction:column;align-items:center;line-height:1.35;">
            <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:16px;font-weight:800;">${jaTileDisplay}</span>
            ${effHints && jaTileSub ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-tile-phonetic style="font-size:11.5px;font-weight:600;color:var(--ac-muted);margin-top:2px;">${escapeHtml(jaTileSub)}</span>` : ''}
          </span>
        `;
      };
      bodyHtml = `
        <div style="margin:14px 0 18px;">
          <div class="yw-transcript-box" style="width:100%;box-sizing:border-box;">
            ${
              isListenTap
                ? `${
                    !feedback && !isDeafMode
                      ? `<div data-blind-listen-notice style="font-size:13.5px;font-weight:700;color:var(--ac-muted);">Chế độ Nghe mù — nghe kỹ cả câu rồi xếp thẻ theo đúng thứ tự (nghĩa tiếng Việt sẽ hiện sau khi trả lời).</div>`
                      : `<div style="font-size:13.5px;font-weight:700;color:var(--ac-muted);">Nghe kỹ cả câu (Nghĩa: “${escapeHtml(q.sentenceVi ?? '')}”)</div>`
                  }
                   <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
                     <button type="button" class="btn btn-sm btn-listen" data-ls-play="1">Nghe cả câu</button>
                     <button type="button" class="btn btn-sm btn-soft" data-ls-play="0.72">Nghe chậm</button>
                     ${renderAudioSourceChipHtml(lang, q.sentenceTarget ?? '')}
                   </div>`
                : toVi
                  ? `${effHints && toViSentencePh ? `<div class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-sentence-phonetic style="font-size:14px;font-weight:700;color:var(--ac-brand-text);margin-bottom:2px;">${escapeHtml(toViSentencePh)}</div>` : ''}
                     ${renderPeekableTarget(q.sentenceTarget ?? '', 24)}
                     <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Chạm từng từ gạch chấm để nghe & tra nghĩa nhanh</div>
                     <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
                       <button type="button" class="btn btn-sm btn-listen" data-ls-play="1">Nghe mẫu</button>
                       <button type="button" class="btn btn-sm btn-soft" data-ls-play="0.72">Nghe chậm</button>
                       ${renderAudioSourceChipHtml(lang, q.sentenceTarget ?? '')}
                     </div>`
                  : `<div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;">Dịch sang ${lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}</div>
                     <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">“${escapeHtml(q.sentenceVi ?? '')}”</div>
                     ${feedback ? `<button type="button" class="btn btn-sm btn-soft" data-ls-play="1" style="margin-top:8px;">Nghe câu đáp án</button>` : ''}`
            }
          </div>
          ${toVi ? renderPeekHtml(effHints) : ''}
        </div>
        ${
          useKeyboard
            ? `<textarea data-ls-typed rows="2" placeholder="${toVi ? 'Nhập câu dịch tiếng Việt...' : lang === 'en' ? 'Nhập câu tiếng Anh...' : 'Nhập Kanji, Hiragana hoặc Romaji...'}" style="width:100%;box-sizing:border-box;padding:14px 16px;border-radius:16px;border:2px solid var(--ac-border-strong);font-size:18px;font-weight:600;background:var(--ac-surface);color:var(--ac-ink);margin-bottom:14px;" ${feedback ? 'disabled' : ''}>${escapeHtml(typedAnswer)}</textarea>`
            : `<div style="min-height:70px;padding:12px 14px;border-radius:16px;border:2px dashed var(--ac-border-strong);background:var(--ac-surface);display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
                ${
                  wbChosen.length === 0
                    ? `<span style="color:var(--ac-muted);font-size:14px;">Chạm các thẻ bên dưới để xếp thành câu…</span>`
                    : wbChosen.map((t) => `<button type="button" class="btn btn-soft ${!toVi ? 'yw-hanzi-tile' : ''}" data-lwb-rm="${t.idx}" ${feedback ? 'disabled' : ''}>${renderTileContent(t.text)}</button>`).join('')
                }
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:9px;margin-bottom:16px;">
                ${wbPool.map((t) => `<button type="button" class="btn btn-soft ${!toVi ? 'yw-hanzi-tile' : ''}" data-lwb-add="${t.idx}" ${feedback ? 'disabled' : ''}>${renderTileContent(t.text)}</button>`).join('')}
              </div>`
        }
        ${
          !feedback
            ? `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-comm" data-lwb-check ${(!useKeyboard && wbChosen.length === 0) || (useKeyboard && !typedAnswer.trim()) ? 'disabled' : ''}>Kiểm tra đáp án</button>
                  ${!useKeyboard ? `<button type="button" class="btn btn-soft" data-lwb-clear ${wbChosen.length === 0 ? 'disabled' : ''}>Xếp lại</button>` : ''}
                </div>
                ${!isPreschool ? `<button type="button" class="btn btn-sm btn-soft" data-ls-kb>${useKeyboard ? 'Dùng thẻ từ' : 'Dùng bàn phím'}</button>` : ''}
              </div>`
            : ''
        }
      `;
    } else if (q.kind === 'quick-speak') {
      const speakFallbackPh =
        formatDisplayPhonetic(q.phonetic, q.targetText) ||
        resolveLangSentencePhonetic(lang, q.targetText, wordIndex, activeEnAccent);
      const canRec = recorder.supported;
      const micState = !hasAsr && !canRec
        ? 'unsupported'
        : micPermissionDenied
          ? 'denied'
          : isRecording || isListeningAsr || Boolean(recordedUrl) || Boolean(phoneticScore)
            ? 'granted'
            : 'ready';
      const unsupportedReasonVi = !hasAsr && !canRec
        ? 'Trình duyệt hoặc thiết bị hiện tại chưa hỗ trợ micro và nhận dạng giọng nói (hoặc trang chưa mở qua HTTPS). Bạn bấm "Nghe mẫu" rồi tự đọc theo, sau chọn "Mình đã tự đọc theo mẫu → Tiếp tục" nhé.'
        : '';
      const panelState = resolveSpeakingMicUiState({
        micPermissionDenied,
        hasMicSupport: hasAsr || canRec,
        isLoadingModel: isLoadingAsrModel,
        isListening: isListeningAsr || isRecording,
        isAnalyzing: isAnalyzingSpeech,
        phoneticScore,
        qualityReport: recorder.lastQualityReport,
        hasError: speakStatusIsErr,
      });
      bodyHtml = `
        <div class="yw-transcript-box" style="width:100%;box-sizing:border-box;margin:14px 0 18px;">
          <div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:26px;font-weight:800;color:var(--ac-ink);">${lang === 'ja' && effHints && q.reading && q.reading !== q.targetText && /[\u4E00-\u9FFF]/.test(q.targetText ?? '') ? `<span data-sentence-phonetic>${renderJapaneseRubyHtml(q.targetText ?? '', q.reading)}</span>` : escapeHtml(q.targetText ?? '')}</div>
          ${effHints && speakFallbackPh ? `<div class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" data-sentence-phonetic style="font-size:14px;color:var(--ac-brand-text);font-weight:600;">${escapeHtml(speakFallbackPh)}</div>` : ''}
          <div style="font-size:14.5px;color:var(--ac-muted);">${escapeHtml(q.meaningVi ?? '')}</div>
        </div>
        ${renderSpeakingMicPanelHtml({
          prefix: 'ls',
          lang,
          state: panelState,
          legacyMicState: micState,
          hasAsr,
          canRec,
          isRecording,
          isListeningAsr,
          hasFeedback: Boolean(feedback),
          recordedUrl,
          speakStatus,
          speakStatusIsErr,
          micPermissionDenied,
          unsupportedReasonVi,
          qualityReport: recorder.lastQualityReport,
          phoneticScore,
          attemptCount: speakAttemptCount,
          modelProgressPct,
          liveHeardText,
          extraAudioControlsHtml: renderAudioSourceChipHtml(lang, q.targetText ?? '', q.sourceWord?.audio),
        })}
      `;
    }

    const boostSec = getXpBoostRemainingSec();
    const effBoostMult = getEffectiveBoostMult();
    const deafMode = getAccessibilityPrefs().deafFriendlyMode;
    const remMin = sessionTracker.getRemainingMinutes();
    const showSoonWarn = isChildProfile && remMin <= 2 && remMin > 0;
    shell.body.innerHTML = `
      <div class="ac-question-stage">
        ${
          deafMode
            ? `<div data-deaf-mode-banner style="margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-sky-soft, #E0F2FE);border:1px solid var(--ac-sky, #0284C7);font-size:12.5px;font-weight:700;color:var(--ac-ink);">Chế độ hỗ trợ nghe kém đang bật — câu nghe thuần được bỏ qua và luôn hiện chữ gợi ý.</div>`
            : ''
        }
        ${
          showSoonWarn
            ? `<div data-session-soon-warning role="status" style="margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);font-size:12.5px;font-weight:700;color:var(--ac-ink);">⏱ Còn khoảng ${remMin} phút nữa là đến giờ nghỉ mắt của phiên ${sessionTracker.limitMinutes}p nhé!</div>`
            : ''
        }
        ${
          pendingDraft
            ? renderSessionDraftBannerHtml({
                summaryVi: `Phát hiện bài học đang làm dở (câu ${Math.min(pendingDraft.currentIdx + 1, Math.max(pendingDraft.totalQuestions, queue.length))}/${Math.max(pendingDraft.totalQuestions, queue.length)})`,
                detailVi: `Đã trả lời ${pendingDraft.stats.attemptCount} câu (${pendingDraft.stats.correctCount} đúng) — tiến độ được tự động giữ lại.`,
              })
            : ''
        }
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="yw-hearts-pill" data-no-hearts-penalty>${!shouldDeductHeartOnWrongAnswer(lang, ageBand) || isChildProfile || agePolicy.disableHeartsPenalty || opts.mode === 'placement' || opts.mode === 'recover-heart' ? (isPreschool ? '★ Học vui không phạt' : 'Không trừ Tim') : `${hearts}/${maxHearts} Tim`}</span>
            <span class="yw-room-pill" data-session-limit-chip data-session-timer-pill>⏱ Giới hạn phiên: còn ${remMin}/${sessionTracker.limitMinutes}p</span>
            ${effBoostMult > 1 ? `<span class="yw-combo-pill" data-xp-boost-pill>XP ×2${boostSec > 0 ? ` · ${Math.ceil(boostSec / 60)}p` : ' · phiên này'}</span>` : ''}
            ${combo >= 2 ? `<span class="yw-combo-pill">Combo ×${combo}</span>` : ''}
            ${isHardBirdbrain ? `<span class="yw-room-pill is-legendary">Thử thách nâng cao ×2 XP</span>` : ''}
          </div>
          ${
            !isLegendary && !isPlacement
              ? `<button type="button" class="btn btn-sm ${effectiveToggleHints ? 'btn-comm' : 'btn-soft'}" data-ls-hints>
                  ${lang === 'en' ? 'IPA' : 'Phiên âm'}: ${effectiveToggleHints ? 'Bật' : 'Tắt'}
                </button>`
              : isPlacement
                ? `<span class="yw-room-pill is-sky">Xếp cấp · Chấm chuẩn</span>`
                : `<span class="yw-room-pill is-legendary">Huyền Thoại</span>`
          }
        </div>
        <div style="margin-bottom:10px;"><span class="yw-room-pill ${isLegendary ? 'is-legendary' : ''}">${escapeHtml(adaptBadgeForAgeBand(q.badge, ageBand))}</span></div>
        ${
          isBlindListenQuestion
            ? renderListeningCycleStepperHtml({
                step: feedback ? 'replay' : 'blind',
                blindListenCount: feedback ? 1 : 0,
                replayCompleted: false,
                deafAssistMode: isDeafMode,
              })
            : ''
        }
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 14px;">
          ${(() => {
            const displayPrompt = adaptInstructionForAgeBand(q.promptVi, ageBand);
            return `${
              isPreschool
                ? `<button type="button" class="btn btn-listen" data-kids-speak-prompt="${escapeHtml(displayPrompt)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">Nghe hướng dẫn</button>`
                : ''
            }
          <h2 data-lesson-prompt style="margin:0;font-size:${isPreschool ? '19px' : '22px'};font-weight:800;color:var(--ac-ink);flex:1;min-width:180px;">${escapeHtml(displayPrompt)}</h2>`;
          })()}
        </div>
        ${
          activePromptHint && !feedback
            ? `<div data-prompt-first-hint="${activePromptHint.tier}" style="padding:12px 15px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);margin-bottom:14px;">
                <div style="font-size:12px;font-weight:800;color:var(--ac-gold-deep);margin-bottom:3px;">${escapeHtml(activePromptHint.label)}</div>
                <div style="font-size:14px;font-weight:600;color:var(--ac-ink);">${escapeHtml(adaptExplanationForAgeBand(activePromptHint.text, ageBand).simpleVi)}</div>
              </div>`
            : ''
        }
        ${bodyHtml}
      </div>
    `;

    document.querySelector('.feedback-bar')?.remove();
    if (feedback) {
      const stripPhoneticIfHidden = (raw: string): string => {
        if (effHints) return raw;
        let out = raw;
        const candidates = [q.phonetic, q.sourceWord?.phonetic, q.reading, q.sentenceReading]
          .map((s) => s?.trim())
          .filter((s): s is string => Boolean(s && s !== q.targetText && s !== q.sentenceTarget));
        for (const ph of candidates) {
          const escaped = ph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          out = out.replace(new RegExp(`\\s*\\(${escaped}\\)`, 'gi'), '');
          if (ph.startsWith('/') && ph.endsWith('/')) {
            out = out.replace(new RegExp(`\\s*${escaped}`, 'g'), '');
          }
        }
        // Gỡ thêm IPA dạng (/.../) hoặc /.../ còn sót trong giải thích EN khi nút IPA đang Tắt
        if (lang === 'en') {
          out = out.replace(/\s*\(\/[^/]+\/\)/g, '').replace(/\s*\/[^/\s][^/]*\//g, '');
        }
        return out.replace(/\s{2,}/g, ' ').trim();
      };
      const bar = document.createElement('div');
      bar.className = `feedback-bar ${feedback.ungraded ? 'is-neutral' : feedback.ok ? 'is-ok' : 'is-err'} ${isPreschool ? 'is-age-4-6' : ''}`;
      const adaptedFeedbackMsg = adaptExplanationForAgeBand(stripPhoneticIfHidden(feedback.msg), ageBand);
      const adaptedCoach = feedback.coach
        ? adaptExplanationForAgeBand(stripPhoneticIfHidden(feedback.coach), ageBand)
        : null;
      const deeperNote = adaptedCoach?.deeperVi ?? adaptedFeedbackMsg.deeperVi;
      const feedbackSpeech = feedback.ungraded
        ? q.kind === 'quick-speak'
          ? 'Con đã đọc to rồi. Giỏi lắm!'
          : 'Mình đọc chậm lại một chút rồi thử lại nhé!'
        : feedback.seenRetry
          ? 'Tốt lắm! Con vừa nhớ thêm từ mới!'
          : feedback.ok
            ? q.kind === 'match-pairs'
              ? 'Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!'
              : 'Giỏi lắm! Con làm đúng rồi!'
            : 'Thử nghe lại nhé, con sắp làm được rồi!';
      bar.innerHTML = `
        <div class="feedback-bar-inner">
          <div class="feedback-bar-body">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px;">
              <strong style="font-size:17px;">${
                feedback.ungraded
                  ? q.kind === 'quick-speak'
                    ? isChildProfile
                      ? 'Con đã luyện đọc to!'
                      : 'Chưa chấm được (thiếu nhận dạng giọng nói)'
                    : isChildProfile
                      ? 'Chậm lại chút nhé!'
                      : 'Nhịp bấm quá nhanh — chưa tính lượt này'
                  : feedback.seenRetry
                    ? isChildProfile
                      ? 'Con vừa ôn lại rồi!'
                      : 'Đã ôn lại (đã xem đáp án)'
                    : feedback.ok
                      ? isPreschool
                        ? 'Giỏi lắm!'
                        : isHardBirdbrain
                          ? 'Xuất sắc · Thử thách ×2 XP!'
                          : 'Chính xác!'
                      : isPreschool
                        ? 'Thử nghe lại nhé!'
                        : 'Xem lại đáp án nhé'
              }</strong>
              ${feedback.ok && !feedback.seenRetry && !isPreschool ? `<span data-feedback-xp class="feedback-bar-xp-pill">${lastQuestionXp > 0 ? `+${lastQuestionXp} XP` : 'Đủ mốc XP hôm nay'}</span>` : ''}
            </div>
            <div data-feedback-msg style="font-size:14px;font-weight:600;line-height:1.45;">${escapeHtml(adaptedFeedbackMsg.simpleVi)}</div>
            ${
              !feedback.ok &&
              !isPreschool &&
              feedback.userRaw &&
              (q.kind === 'translate-to-target' || q.kind === 'translate-to-vi' || q.kind === 'listen-tap')
                ? renderTileDiffFeedbackHtml({
                    lang: q.kind === 'translate-to-vi' ? 'vi' : lang,
                    userRaw: feedback.userRaw,
                    expected: q.kind === 'translate-to-vi' ? (q.sentenceVi ?? q.answer) : (q.sentenceTarget ?? q.answer),
                    expectedTokens:
                      q.kind === 'translate-to-vi'
                        ? undefined
                        : splitLangTargetTiles(lang, q.sentenceTarget ?? q.answer, taughtLangPoolForDrill),
                    userTokens:
                      q.kind === 'translate-to-vi'
                        ? undefined
                        : useKeyboard
                          ? splitLangTargetTiles(lang, feedback.userRaw, taughtLangPoolForDrill)
                          : wbChosen.length > 0
                            ? wbChosen.map((t) => t.text)
                            : undefined,
                  })
                : ''
            }
            ${adaptedCoach ? `<div data-feedback-coach style="margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);color:var(--ac-ink);font-size:13px;font-weight:600;">${escapeHtml(adaptedCoach.simpleVi)}</div>` : ''}
            ${renderLearnMoreDetailsHtml(deeperNote, ageBand, escapeHtml)}
            ${
              feedback.deepExplain && feedback.deepExplain.length > 0
                ? `<ul data-deep-explain-panel style="margin:8px 0 0;padding:8px 14px 8px 26px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);color:var(--ac-ink);font-size:12.5px;font-weight:600;">${feedback.deepExplain
                    .map((b) => `<li style="margin:2px 0;">${escapeHtml(adaptExplanationForAgeBand(stripPhoneticIfHidden(b), ageBand).simpleVi)}</li>`)
                    .join('')}</ul>`
                : ''
            }
          </div>
          <div class="feedback-bar-actions">
            ${
              isPreschool
                ? `<button type="button" class="btn btn-listen" data-kids-speak-feedback="${escapeHtml(feedbackSpeech)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">Nghe</button>`
                : ''
            }
            ${
              !isPreschool && !feedback.ok && !feedback.deepExplain
                ? `<button type="button" class="btn btn-sm btn-soft" data-ls-explain ${explainingBusy ? 'disabled' : ''}>${explainingBusy ? 'Đang phân tích…' : 'Giải thích lỗi sâu'}</button>`
                : ''
            }
            <button type="button" class="btn ${feedback.ok ? 'btn-comm' : 'btn-danger'}" data-ls-next style="min-width:150px;${isPreschool ? `min-height:${PRESCHOOL_TOUCH_MIN_PX}px;` : ''}">${isPreschool ? 'Tiếp theo →' : 'Tiếp tục (Enter)'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(bar);
      bar.querySelector('[data-kids-speak-feedback]')?.addEventListener('click', (e) => {
        const el = e.currentTarget as HTMLElement;
        speakVietnamesePrompt(el.dataset.kidsSpeakFeedback ?? feedbackSpeech);
      });
      bar.querySelector('[data-ls-next]')?.addEventListener('click', goNext);
      bar.querySelector('[data-ls-explain]')?.addEventListener('click', async () => {
        if (!feedback || explainingBusy) return;
        explainingBusy = true;
        render();
        const pickedRaw = feedback.userRaw ?? '';
        const pickedWord = wordIndex.get(pickedRaw.toLowerCase()) ?? wordIndex.get(pickedRaw) ?? allWords.find((w) => w.id === pickedRaw);
        const expWord = q.sourceWord ?? wordIndex.get((q.targetText ?? q.answer).toLowerCase());
        const expectedTarget = q.sentenceTarget ?? q.targetText ?? q.answer;
        const meaningVi = q.sentenceVi ?? q.meaningVi;
        let bullets: string[] = [];
        try {
          const res = await explainAnswerWithAi({
            lang,
            userRaw: pickedWord?.text ?? pickedRaw,
            expectedTarget,
            meaningVi,
            pickedMeaningVi: pickedWord?.meaningVi,
            pickedPhonetic: effHints ? pickedWord?.phonetic : undefined,
            expectedReading: effHints ? (expWord?.reading ?? q.reading) : undefined,
            expectedPhonetic: effHints ? (expWord?.phonetic ?? q.phonetic) : undefined,
            expectedHanViet: expWord?.hanViet ?? q.hanViet,
            expectedExample: expWord?.example ? { target: expWord.example.target, vi: expWord.example.vi } : undefined,
          });
          bullets = (res.bulletsVi ?? []).filter((b) => Boolean(b?.trim()));
        } catch {
          bullets = [];
        } finally {
          explainingBusy = false;
        }
        if (disposed) return;
        if (bullets.length === 0) {
          bullets = [
            `Đáp án đúng là "${expectedTarget}"${meaningVi ? ` — nghĩa là "${meaningVi}"` : ''}.`,
            lang === 'ja'
              ? 'Mẹo nhớ: nghe mẫu 2 lần và đọc to từng nhịp để nhớ mặt chữ và trợ từ.'
              : 'Mẹo nhớ: nghe mẫu 2 lần, chú ý trọng âm và âm cuối để nhớ chính xác.',
          ];
        }
        if (feedback) feedback.deepExplain = bullets;
        render();
      });
    }

    // Tap-to-Peek bindings
    shell.body.querySelectorAll<HTMLElement>('[data-lpeek]').forEach((b) => {
      b.addEventListener('click', () => {
        const tok = b.dataset.lpeek ?? '';
        if (peekWord?.text === tok) {
          peekWord = null;
          render();
          return;
        }
        const found = wordIndex.get(tok.toLowerCase()) ?? wordIndex.get(tok);
        const jaGloss = !found && lang === 'ja' ? JA_STORY_RADIO_GLOSSARY[tok] : undefined;
        peekWord = {
          text: tok,
          sub: found
            ? found.reading && found.reading !== found.text
              ? `${found.reading} · ${found.phonetic}`
              : found.phonetic
            : jaGloss?.reading ?? '',
          vi: found?.meaningVi ?? jaGloss?.vi ?? 'Từ trong câu mẫu',
        };
        speakLangText(lang, tok, 0.92);
        render();
      });
    });
    shell.body.querySelector('[data-lpeek-play]')?.addEventListener('click', () => {
      if (peekWord) speakLangText(lang, peekWord.text, 0.9);
    });
    shell.body.querySelector('[data-lpeek-close]')?.addEventListener('click', () => {
      peekWord = null;
      render();
    });

    shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
      applyPendingLangDraft();
    });
    shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
      pendingDraft = null;
      clearSessionDraft(draftRouteKey);
      render();
    });
    shell.body.querySelector('[data-ls-hints]')?.addEventListener('click', () => {
      const nextVal = !effectiveToggleHints;
      if (q.hideHintsBeforeAnswer) {
        questionHintsOverride = nextVal;
      } else {
        showHints = nextVal;
        userPinnedHints = nextVal;
        supportAutoHints = false;
        setLangHintsPreference(lang, nextVal);
      }
      audioService.playSfx('toggle');
      render();
    });
    shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((b) => {
      b.addEventListener('click', () => {
        speakVietnamesePrompt(b.dataset.kidsSpeakPrompt ?? q.promptVi);
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-ls-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const txt = q.sentenceTarget ?? q.targetText ?? '';
        const rate = Number(b.dataset.lsPlay) || 1;
        shell.body.querySelectorAll<HTMLElement>('[data-audio-playing]').forEach((el) => {
          el.removeAttribute('data-audio-playing');
        });
        b.setAttribute('data-audio-playing', '1');
        const clearPlayFlag = () => b.removeAttribute('data-audio-playing');
        const fallbackTimer = window.setTimeout(clearPlayFlag, rate < 0.9 ? 3200 : 2100);
        speakLangText(lang, txt, rate, () => {
          window.clearTimeout(fallbackTimer);
          clearPlayFlag();
        });
      });
    });
    shell.body.querySelectorAll<HTMLButtonElement>('[data-ls-opt]').forEach((b) => {
      const val = b.dataset.lsOpt ?? '';
      if (promptState.eliminatedOptionValues.includes(val) || (feedback && !feedback.ok && feedback.userRaw === val)) {
        b.classList.add('is-wrong');
      }
      if (!feedback && promptState.eliminatedOptionValues.includes(val)) {
        b.disabled = true;
        b.style.opacity = '0.52';
        b.style.textDecoration = 'line-through';
        b.dataset.eliminated = '1';
      }
      b.addEventListener('click', () => {
        if (b.disabled || promptState.eliminatedOptionValues.includes(val)) return;
        finishQ(val === q.answer, q, undefined, val);
      });
    });

    const checkPair = () => {
      if (!mpSelL || !mpSelR) return;
      if (mpSelL === mpSelR) {
        mpMatched.add(mpSelL);
        mpSelL = null;
        mpSelR = null;
        mpWrong = null;
        mpWrongFeedback = '';
        audioService.playSfx('ok');
        if (q.pairs && mpMatched.size >= q.pairs.length) {
          finishQ(true, q);
          return;
        }
        render();
      } else {
        mpWrong = { l: mpSelL, r: mpSelR };
        mpWrongFeedback = 'Chưa khớp rồi — hãy nhìn lại cặp từ và thử ghép lại nhé!';
        audioService.playSfx('err');
        const wrongWord = allWords.find((w) => w.id === mpSelL);
        if (wrongWord) recordLangMistake(lang, wrongWord);
        render();
        const myTok = questionToken;
        window.setTimeout(() => {
          if (disposed || myTok !== questionToken) return;
          mpWrong = null;
          mpSelL = null;
          mpSelR = null;
          render();
        }, 460);
      }
    };
    shell.body.querySelectorAll<HTMLElement>('[data-lmp-l]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback || mpWrong) return;
        mpSelL = b.dataset.lmpL ?? '';
        const found = mpLeft.find((x) => x.id === mpSelL);
        if (found) speakLangText(lang, found.target, 0.96);
        checkPair();
        if (!feedback && !mpWrong) render();
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lmp-r]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback || mpWrong) return;
        mpSelR = b.dataset.lmpR ?? '';
        checkPair();
        if (!feedback && !mpWrong) render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-lwb-add]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.lwbAdd);
        const pos = wbPool.findIndex((x) => x.idx === idx);
        if (pos < 0) return;
        const [item] = wbPool.splice(pos, 1);
        wbChosen.push(item);
        audioService.playSfx('select', wbChosen.length - 1);
        if (q.kind !== 'translate-to-vi') speakLangText(lang, item.text, 1.05);
        render();
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lwb-rm]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.lwbRm);
        const pos = wbChosen.findIndex((x) => x.idx === idx);
        if (pos < 0) return;
        const [item] = wbChosen.splice(pos, 1);
        wbPool.push(item);
        audioService.playSfx('deselect');
        render();
      });
    });
    shell.body.querySelector('[data-lwb-clear]')?.addEventListener('click', () => {
      audioService.playSfx('deselect');
      wbPool = [...wbPool, ...wbChosen];
      wbChosen = [];
      render();
    });
    shell.body.querySelector('[data-ls-kb]')?.addEventListener('click', () => {
      audioService.playSfx('toggle');
      useKeyboard = !useKeyboard;
      render();
    });
    shell.body.querySelector<HTMLTextAreaElement>('[data-ls-typed]')?.addEventListener('input', (e) => {
      typedAnswer = (e.target as HTMLTextAreaElement).value;
      const btn = shell.body.querySelector<HTMLButtonElement>('[data-lwb-check]');
      if (btn) btn.disabled = !typedAnswer.trim();
    });
    shell.body.querySelector('[data-lwb-check]')?.addEventListener('click', () => {
      if (q.kind === 'translate-to-vi') {
        const raw = useKeyboard ? typedAnswer : wbChosen.map((x) => x.text).join(' ');
        const g = gradeLangViAnswer(raw, q.sentenceVi ?? q.answer);
        finishQ(g.ok, q, g.typoNotice ?? q.explainVi, raw);
      } else {
        const joiner = lang === 'en' ? ' ' : '';
        const raw = useKeyboard ? typedAnswer : wbChosen.map((x) => x.text).join(joiner);
        const g = gradeLangTargetAnswer(lang, raw, q.sentenceTarget ?? q.answer, q.sentenceReading, q.phonetic);
        finishQ(g.ok, q, g.note ?? q.explainVi, raw);
      }
    });

    const applyLangPhoneticOutcome = (res: {
      transcript: string;
      alternatives: Array<{ text: string; confidence?: number }>;
      confidence?: number;
      hadUnknownToken?: boolean;
      pcm16k?: Float32Array;
    }) => {
      const evaluated = evaluatePhoneticPronunciation({
        lang,
        expected: q.targetText ?? '',
        expectedReading: q.reading,
        expectedIpa: q.sourceWord?.phonetic ?? q.phonetic,
        transcript: res.transcript,
        alternatives: res.alternatives,
        confidence: res.confidence,
        hadUnknownToken: res.hadUnknownToken,
        ageBand: settings.ageBand,
        pcm16k: res.pcm16k,
      });
      if (evaluated.verdict !== 'passed') {
        speakAttemptCount += 1;
      }
      const pity = evaluatePityOutcome(evaluated.verdict, speakAttemptCount);
      phoneticScore = pity.pityActivated ? { ...evaluated, verdict: 'pity-passed', verdictLabelVi: 'Đã qua' } : evaluated;
      const g = gradeLangTargetAnswer(lang, evaluated.heardTranscript || res.transcript, q.targetText ?? '', q.reading, q.phonetic);
      if (pity.verdict === 'passed' || pity.pityActivated || (g.ok && !evaluated.isMachineUncertain)) {
        sessionOutcome.recordSpeaking('asr-passed');
        speakStatusIsErr = false;
        speakStatus = pity.pityActivated
          ? pity.messageVi
          : `Đạt — ${evaluated.reasonVi}`;
        finishQ(true, q, speakStatus);
      } else {
        sessionOutcome.recordSpeaking('asr-below-threshold');
        recordBrainAttempt({
          lang,
          questionKind: 'quick-speak',
          ok: false,
          itemId: q.sourceWord?.id ?? q.id,
          isPlacement: opts.mode === 'placement',
        });
        speakStatusIsErr = !evaluated.isMachineUncertain;
        speakStatus = pity.messageVi;
        render();
      }
    };

    const finishSmartLangMicStop = async () => {
      if (disposed || feedback || !isListeningAsr) return;
      const myToken = questionToken;
      onVadAutoStop = null;
      isHoldingPtt = false;
      isListeningAsr = false;
      isAnalyzingSpeech = true;
      speakStatusIsErr = false;
      speakStatus = 'Đang đối chiếu phát âm của bạn…';
      const liveHandle = activeLiveSpeech;
      const usedRecorder = smartMicUsesRecorder;
      activeLiveSpeech = null;
      smartMicUsesRecorder = false;
      render();
      try {
        const [liveRes, url] = await Promise.all([
          liveHandle ? liveHandle.stopAndFlush(2000) : Promise.resolve(null),
          usedRecorder && recorder.supported ? recorder.stop().catch(() => null) : Promise.resolve(null),
        ]);
        liveHeardText = '';
        if (myToken !== questionToken || queue[qIdx]?.id !== q.id || feedback) {
          if (url) revokeRecordedAudio(url);
          return;
        }
        if (url) {
          if (recordedUrl) revokeRecordedAudio(recordedUrl);
          recordedUrl = url;
        }
        const pcm16k = usedRecorder ? recorder.getLastPcm16k?.() ?? undefined : undefined;

        if (liveRes && liveRes.transcript.trim()) {
          isLoadingAsrModel = false;
          isAnalyzingSpeech = false;
          applyLangPhoneticOutcome({
            transcript: liveRes.transcript,
            alternatives: liveRes.alternatives,
            confidence: liveRes.alternatives[0]?.confidence ?? 0.72,
            pcm16k,
          });
          return;
        }

        if (
          liveRes?.errorKind &&
          (liveRes.errorKind === 'not-allowed' ||
            liveRes.errorKind === 'service-not-allowed' ||
            liveRes.errorKind === 'audio-capture' ||
            liveRes.errorKind === 'timeout')
        ) {
          isLoadingAsrModel = false;
          isAnalyzingSpeech = false;
          asrFailedOnce = true;
          speakStatusIsErr = true;
          if (liveRes.errorKind === 'not-allowed') micPermissionDenied = true;
          const switchedAppleLocal =
            !usedRecorder &&
            isAppleTouchDevice() &&
            recorder.supported &&
            (liveRes.errorKind === 'service-not-allowed' ||
              liveRes.errorKind === 'audio-capture' ||
              liveRes.errorKind === 'timeout');
          if (switchedAppleLocal) {
            preferLocalRecorderOnApple = true;
            speakStatus =
              'Safari chưa trả kết quả Đọc chính tả — đã tự chuyển sang chế độ thu âm trực tiếp trên máy; chạm lại nút micro để thu & chấm ngay!';
          } else {
            speakStatus = `${recognizeErrorMessage(liveRes.errorKind)}${usedRecorder ? ' Bạn có thể thử nói lại hoặc bấm "Nghe lại giọng mình" để tự luyện.' : ''}`;
          }
          render();
          return;
        }

        if (!usedRecorder) {
          isLoadingAsrModel = false;
          isAnalyzingSpeech = false;
          asrFailedOnce = true;
          speakStatusIsErr = false;
          speakStatus = recognizeErrorMessage(liveRes?.errorKind ?? 'no-speech');
          render();
          return;
        }

        const quality = recorder.lastQualityReport;
        if (quality && quality.verdict !== 'good') {
          isAnalyzingSpeech = false;
          speakStatusIsErr = quality.verdict === 'silent-zero-stream';
          if (recorder.lastError === 'permission-denied') micPermissionDenied = true;
          speakStatus = quality.adviceVi ?? recorder.getLastErrorMessage();
          render();
          return;
        }
        const routeNow = selectAsrRoute(lang, q.targetText ?? '', q.reading);
        if (liveHandle && !isLocalAsrRuntimeReady(lang, routeNow)) {
          void preloadLocalAsrModel(lang, routeNow).catch(() => {});
          isLoadingAsrModel = false;
          isAnalyzingSpeech = false;
          asrFailedOnce = true;
          speakStatusIsErr = false;
          speakStatus =
            'Chưa bắt được rõ lời đọc — hãy giữ nút lâu hơn một chút, đọc to rõ gần mic rồi thả tay (hoặc nghe lại giọng mình rồi bấm tiếp tục).';
          render();
          return;
        }
        const lessonWords = queue.map((item) => item.targetText ?? '').filter(Boolean);
        let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
        const armScoringWatchdog = (rejectFn: (e: Error) => void) => {
          if (watchdogTimer) clearTimeout(watchdogTimer);
          watchdogTimer = setTimeout(() => rejectFn(new RecognizeError('timeout')), 14000);
        };
        const recognized = await new Promise<Awaited<ReturnType<typeof recognizeLocalOrFallback>>>((resolveRec, rejectRec) => {
          armScoringWatchdog(rejectRec);
          void recognizeLocalOrFallback({
            lang,
            target: q.targetText ?? '',
            targetReading: q.reading,
            lessonWords,
            pcm16k,
            settings,
            // Đã thu xong PCM cục bộ -> không mở ngược phiên Web Speech mới sau khi người dùng đã dừng nói
            skipCloudWebSpeech: true,
            onModelProgress: (pct) => {
              if (myToken !== questionToken || disposed) return;
              const prevLoading = isLoadingAsrModel;
              isLoadingAsrModel = pct < 100;
              modelProgressPct = pct;
              armScoringWatchdog(rejectRec);
              const progEl = shell.body.querySelector<HTMLElement>('[data-mic-model-progress]');
              if (progEl) {
                progEl.textContent = `Đang tải bộ chấm âm cục bộ… ${Math.min(100, Math.max(0, Math.round(pct)))}%`;
              } else if (!prevLoading && isLoadingAsrModel) {
                render();
              }
            },
          })
            .then((res) => {
              if (watchdogTimer) clearTimeout(watchdogTimer);
              resolveRec(res);
            })
            .catch((err) => {
              if (watchdogTimer) clearTimeout(watchdogTimer);
              rejectRec(err);
            });
        });
        isLoadingAsrModel = false;
        isAnalyzingSpeech = false;
        if (myToken !== questionToken || queue[qIdx]?.id !== q.id || feedback) return;
        if (recognized.engine === 'none' && recognized.unavailableReasonVi) {
          asrFailedOnce = true;
          speakStatusIsErr = false;
          speakStatus = recognized.unavailableReasonVi;
          render();
          return;
        }
        applyLangPhoneticOutcome({
          transcript: recognized.transcript,
          alternatives: recognized.alternatives,
          confidence: recognized.confidence,
          hadUnknownToken: recognized.hadUnknownToken,
          pcm16k,
        });
      } catch (err) {
        isLoadingAsrModel = false;
        isAnalyzingSpeech = false;
        if (myToken !== questionToken || queue[qIdx]?.id !== q.id || feedback) return;
        const kind = err instanceof RecognizeError ? err.kind : 'unknown';
        asrFailedOnce = true;
        speakStatusIsErr = true;
        if (kind === 'not-allowed') micPermissionDenied = true;
        speakStatus = `${recognizeErrorMessage(kind)} Bạn có thể nghe lại bản thu hoặc bấm tiếp tục không trừ tim.`;
        render();
      }
    };

    shell.body.querySelector('[data-ls-asr-stop]')?.addEventListener('click', () => {
      if (activeAsrStop) {
        const stopToken = questionToken;
        const stopAbortRef = activeAsrAbort;
        speakStatusIsErr = false;
        speakStatus = 'Đang chấm điểm phần bạn vừa đọc…';
        const stEl = shell.body.querySelector<HTMLElement>('[data-ls-speak-status]');
        if (stEl) stEl.textContent = speakStatus;
        clearAsrScoringWatchdog();
        asrScoringWatchdog = setTimeout(() => {
          asrScoringWatchdog = null;
          if (disposed || stopToken !== questionToken || !isListeningAsr) return;
          try {
            stopAbortRef?.abort();
          } catch {
            // ignore
          }
          if (activeAsrAbort === stopAbortRef) activeAsrAbort = null;
          activeAsrStop = null;
          isListeningAsr = false;
          asrFailedOnce = true;
          speakStatusIsErr = true;
          speakStatus = recognizeErrorMessage('timeout');
          render();
        }, 3500);
        activeAsrStop.abort();
        activeAsrStop = null;
        return;
      }
      if (isListeningAsr && (recorder.supported || activeLiveSpeech)) {
        void finishSmartLangMicStop();
        return;
      }
      stopAllMicCapture();
      speakStatusIsErr = false;
      speakStatus = 'Đã dừng lắng nghe — bấm "Nói để chấm điểm" khi bạn sẵn sàng đọc lại.';
      render();
    });

    const beginLangSmartCapture = (fromHoldGesture: boolean) => {
      if (isStartingMic || isListeningAsr || isAnalyzingSpeech || feedback) return;
      const appleTouch = isAppleTouchDevice();
      const cloudAllowed = isVoiceCloudAllowedForSettings(settings);

      // Trên iPadOS/iOS WebKit: chạy ĐƠN LUỒNG webkitSpeechRecognition (continuous=false) đồng bộ ngay trong sự kiện click,
      // không mở song song getUserMedia/recorder.start() để tránh xung đột AVAudioSession!
      // Nếu Apple Dictation bị tắt/treo/lỗi ở lần trước (`preferLocalRecorderOnApple`), tự chuyển xuống thu âm cục bộ + chấm local ASR.
      if (appleTouch && !preferLocalRecorderOnApple && cloudAllowed && getSpeechRecognitionCtor()) {
        stopAllMicCapture();
        audioService.stop();
        stopLangSpeech();
        stopRecordedPlayback();
        const myToken = questionToken;
        liveHeardText = '';
        smartMicUsesRecorder = false;
        let appleHandle: LiveSpeechCaptureHandle | null = null;
        appleHandle = startLiveSpeechCapture({
          lang: lang === 'en' ? getEnglishAccent() : 'ja-JP',
          continuous: false,
          maxDurationMs: 14000,
          onInterim: (heard) => {
            if (myToken !== questionToken || !isListeningAsr) return;
            liveHeardText = heard;
            const liveEl = shell.body.querySelector<HTMLElement>('[data-mic-live-heard]');
            if (liveEl) {
              liveEl.textContent = `Đang nghe được: “${heard}”`;
            } else {
              const stEl = shell.body.querySelector<HTMLElement>('[data-ls-speak-status]');
              if (stEl) stEl.textContent = `Đang nghe được: “${heard}” — đọc xong máy tự chấm ngay.`;
            }
          },
          onAutoEnd: (liveRes) => {
            if (disposed || feedback || myToken !== questionToken || queue[qIdx]?.id !== q.id || activeLiveSpeech !== appleHandle) {
              return;
            }
            activeLiveSpeech = null;
            smartMicUsesRecorder = false;
            isListeningAsr = false;
            isAnalyzingSpeech = false;
            liveHeardText = '';
            if (liveRes.transcript.trim()) {
              applyLangPhoneticOutcome({
                transcript: liveRes.transcript,
                alternatives: liveRes.alternatives,
                confidence: liveRes.alternatives[0]?.confidence ?? 0.72,
              });
              return;
            }
            asrFailedOnce = true;
            const errKind = liveRes.errorKind;
            if (
              recorder.supported &&
              (errKind === 'service-not-allowed' ||
                errKind === 'not-supported' ||
                errKind === 'audio-capture' ||
                errKind === 'timeout')
            ) {
              preferLocalRecorderOnApple = true;
              speakStatusIsErr = false;
              speakStatus =
                'Safari trên iPad chưa trả kết quả Đọc chính tả — đã tự chuyển sang chế độ thu âm trực tiếp trên máy. Chạm lại nút micro để thu & chấm ngay!';
            } else if (errKind === 'not-allowed' || errKind === 'service-not-allowed' || errKind === 'audio-capture' || errKind === 'timeout') {
              speakStatusIsErr = true;
              if (errKind === 'not-allowed') micPermissionDenied = true;
              speakStatus = recognizeErrorMessage(errKind);
            } else {
              speakStatusIsErr = false;
              speakStatus = recognizeErrorMessage('no-speech');
            }
            render();
          },
        });
        if (appleHandle) {
          activeLiveSpeech = appleHandle;
          isListeningAsr = true;
          micPermissionDenied = false;
          speakStatusIsErr = false;
          speakStatus = 'Đang nghe trên iPad/iPhone… đọc to rõ câu mẫu, máy tự chấm khi bạn ngừng đọc!';
          render();
          return;
        }
      }

      if (recorder.supported) {
        void (async () => {
          stopAllMicCapture();
          audioService.stop();
          stopLangSpeech();
          stopRecordedPlayback();
          const myToken = questionToken;
          const myStartSeq = ++pttStartSeq;
          isStartingMic = true;
          pttReleasedDuringStart = false;
          isHoldingPtt = fromHoldGesture;
          liveHeardText = '';
          onVadAutoStop = () => {
            if (isHoldingPtt) return;
            if (myToken === questionToken && isListeningAsr) {
              void finishSmartLangMicStop();
            }
          };

          let okStart = false;
          try {
            okStart = await recorder.start();
          } catch (err) {
            okStart = false;
            const errName = err instanceof Error ? err.name : '';
            if (/NotAllowedError|PermissionDeniedError/i.test(errName)) {
              micPermissionDenied = true;
            }
          }
          if (disposed || feedback || myToken !== questionToken || myStartSeq !== pttStartSeq || queue[qIdx]?.id !== q.id) {
            isStartingMic = false;
            if (okStart) {
              void recorder
                .stop()
                .then((u) => {
                  if (u) revokeRecordedAudio(u);
                })
                .catch(() => null);
            }
            return;
          }
          let liveHandle: LiveSpeechCaptureHandle | null = null;
          if (!appleTouch && cloudAllowed && getSpeechRecognitionCtor()) {
            liveHandle = startLiveSpeechCapture({
              lang: lang === 'en' ? getEnglishAccent() : 'ja-JP',
              onInterim: (heard) => {
                if (myToken !== questionToken || (!isListeningAsr && !isStartingMic)) return;
                liveHeardText = heard;
                const liveEl = shell.body.querySelector<HTMLElement>('[data-mic-live-heard]');
                if (liveEl) {
                  liveEl.textContent = `Đang nghe được: “${heard}”`;
                } else {
                  const stEl = shell.body.querySelector<HTMLElement>('[data-ls-speak-status]');
                  if (stEl) stEl.textContent = `Đang nghe được: “${heard}” — thả tay hoặc bấm dừng để chấm.`;
                }
              },
            });
            activeLiveSpeech = liveHandle;
          }
          isStartingMic = false;
          if (okStart || liveHandle) {
            activeLiveSpeech = liveHandle;
            smartMicUsesRecorder = okStart;
            isListeningAsr = true;
            micPermissionDenied = false;
            speakStatusIsErr = false;
            speakStatus = fromHoldGesture
              ? 'Đang thu… hãy đọc rõ rồi thả tay ra để chấm ngay!'
              : 'Đang thu… đọc rõ rồi bấm dừng để chấm.';
            if (!liveHandle) {
              void preloadLocalAsrModel(lang, selectAsrRoute(lang, q.targetText ?? '', q.reading)).catch(() => {});
            }
            if (pttReleasedDuringStart) {
              pttReleasedDuringStart = false;
              isHoldingPtt = false;
              void finishSmartLangMicStop();
              return;
            }
          } else {
            onVadAutoStop = null;
            isHoldingPtt = false;
            pttReleasedDuringStart = false;
            isListeningAsr = false;
            speakStatusIsErr = true;
            if (recorder.lastError === 'permission-denied') micPermissionDenied = true;
            speakStatus = recorder.getLastErrorMessage();
          }
          render();
        })();
        return;
      }

      // Fallback Web Speech trực tiếp khi trình duyệt không hỗ trợ AudioContext/MediaRecorder
      const startAsr = async () => {
        stopAllMicCapture();
        audioService.stop();
        stopLangSpeech();
        stopRecordedPlayback();
        const myToken = questionToken;
        const controller = new AbortController();
        const stopController = new AbortController();
        activeAsrAbort = controller;
        activeAsrStop = stopController;
        isListeningAsr = true;
        speakStatusIsErr = false;
        speakStatus = 'Đang nghe… hãy đọc rõ rồi dừng hoặc bấm "Dừng & chấm".';
        const recognitionPromise = recognizeOnce({
          target: q.targetText,
          lang: lang === 'en' ? getEnglishAccent() : 'ja-JP',
          timeoutMs: 12000,
          stopTimeoutMs: 2500,
          signal: controller.signal,
          stopSignal: stopController.signal,
          voiceCloudPolicy: { allowed: isVoiceCloudAllowedForSettings(settings) },
          onInterim: (liveText) => {
            if (myToken !== questionToken || !isListeningAsr) return;
            speakStatus = `Đang nghe: “${liveText}” — đọc xong bấm "Dừng & chấm".`;
            const stEl = shell.body.querySelector<HTMLElement>('[data-ls-speak-status]');
            if (stEl) stEl.textContent = speakStatus;
          },
        });
        render();
        try {
          const res = await recognitionPromise;
          clearAsrScoringWatchdog();
          if (activeAsrAbort === controller) activeAsrAbort = null;
          if (activeAsrStop === stopController) activeAsrStop = null;
          if (myToken !== questionToken || queue[qIdx]?.id !== q.id || feedback) return;
          isListeningAsr = false;
          const alts =
            res.alternativeConfidences && res.alternativeConfidences.length > 0
              ? res.alternativeConfidences.map((a) => ({ text: a.transcript, confidence: a.confidence }))
              : res.alternatives.map((t) => ({ text: t, confidence: 0.65 }));
          applyLangPhoneticOutcome({
            transcript: res.transcript,
            alternatives: alts,
            confidence: alts[0]?.confidence ?? 0.65,
          });
        } catch (err) {
          clearAsrScoringWatchdog();
          if (activeAsrAbort === controller) activeAsrAbort = null;
          if (activeAsrStop === stopController) activeAsrStop = null;
          if (myToken !== questionToken || queue[qIdx]?.id !== q.id) return;
          isListeningAsr = false;
          const kind = err instanceof RecognizeError ? err.kind : 'unknown';
          if (kind === 'aborted' && controller.signal.aborted && !stopController.signal.aborted) {
            render();
            return;
          }
          asrFailedOnce = true;
          speakStatusIsErr = true;
          if (kind === 'not-allowed') micPermissionDenied = true;
          speakStatus =
            kind === 'timeout'
              ? recognizeErrorMessage('timeout')
              : err instanceof RecognizeError
                ? `${recognizeErrorMessage(err.kind)} Bạn hãy thử lại hoặc bấm qua bài không bị phạt.`
                : 'Chưa nhận diện được giọng — hãy thử lại hoặc bấm qua bài không bị phạt.';
          render();
        }
      };
      requestVoiceCloudGate({
        settings,
        onAllowed: startAsr,
        onParentApproved: () => {
          speakStatusIsErr = false;
          speakStatus = 'Phụ huynh đã bật nhận dạng giọng nói Web Speech — bấm "Nói để chấm điểm" lần nữa để bắt đầu.';
          render();
        },
        onDeclined: () => {
          speakStatusIsErr = false;
          speakStatus = 'Đang giữ tắt gửi giọng tới Apple/Google — con có thể dùng nút "Thu âm tự nghe" ngay trên máy.';
          render();
        },
      });
    };

    shell.body.querySelector<HTMLButtonElement>('[data-ls-asr-stop]')?.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
    });
    const lsAsrBtn = shell.body.querySelector<HTMLButtonElement>('[data-ls-asr]');
    if (lsAsrBtn) {
      lsAsrBtn.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
      });
      lsAsrBtn.addEventListener('pointerdown', (ev) => {
        // Trên iPadOS/iOS WebKit: bỏ pointerdown để dùng sự kiện click gốc cho webkitSpeechRecognition
        if (isAppleTouchDevice()) return;
        if (!ev.isPrimary || ev.button !== 0 || isStartingMic || isListeningAsr || isAnalyzingSpeech || feedback) return;
        const downAt = Date.now();
        pttStartedFromPointerDown = true;
        beginLangSmartCapture(true);
        const onUp = () => {
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          const heldMs = Date.now() - downAt;
          isHoldingPtt = false;
          setTimeout(() => {
            pttStartedFromPointerDown = false;
          }, 0);
          if (heldMs >= 260) {
            if (isStartingMic) {
              pttReleasedDuringStart = true;
            } else if (activeAsrStop) {
              const stopper = activeAsrStop;
              activeAsrStop = null;
              stopper.abort();
            } else if (isListeningAsr) {
              void finishSmartLangMicStop();
            }
          }
        };
        window.addEventListener('pointerup', onUp, { once: true });
        window.addEventListener('pointercancel', onUp, { once: true });
      });
      lsAsrBtn.addEventListener('click', () => {
        if (pttStartedFromPointerDown) {
          pttStartedFromPointerDown = false;
          return;
        }
        beginLangSmartCapture(false);
      });
    }
    shell.body.querySelector('[data-ls-rec]')?.addEventListener('click', async () => {
      if (feedback) return;
      const myToken = questionToken;
      if (isRecording) {
        const url = await recorder.stop().catch(() => null);
        isRecording = false;
        if (myToken !== questionToken || queue[qIdx]?.id !== q.id) {
          if (url) revokeRecordedAudio(url);
          return;
        }
        if (url) {
          if (recordedUrl) revokeRecordedAudio(recordedUrl);
          recordedUrl = url;
          speakStatusIsErr = false;
          speakStatus =
            !hasAsr || asrFailedOnce
              ? 'Đã thu xong — bấm "Nghe lại giọng mình" để tự kiểm tra, rồi bấm "Xác nhận đã thu âm luyện nói".'
              : 'Đã thu xong — bấm "Nghe lại giọng mình" để đối chiếu, rồi bấm "Nói để chấm điểm" để chấm tự động.';
        } else {
          speakStatusIsErr = true;
          if (recorder.lastError === 'permission-denied') {
            micPermissionDenied = true;
          }
          speakStatus = recorder.getLastErrorMessage();
        }
        render();
        return;
      }
      stopAllMicCapture();
      audioService.stop();
      stopLangSpeech();
      stopRecordedPlayback();
      let ok = false;
      try {
        ok = await recorder.start();
      } catch (err) {
        ok = false;
        const errName = err instanceof Error ? err.name : '';
        if (/NotAllowedError|PermissionDeniedError/i.test(errName)) {
          micPermissionDenied = true;
        }
      }
      if (myToken !== questionToken || queue[qIdx]?.id !== q.id) {
        if (ok) void recorder.stop().catch(() => null);
        return;
      }
      isRecording = ok;
      speakStatusIsErr = !ok;
      if (ok) {
        micPermissionDenied = false;
        speakStatus = 'Đang thu âm… đọc to rồi bấm "Dừng thu WAV".';
      } else {
        if (recorder.lastError === 'permission-denied') {
          micPermissionDenied = true;
        }
        speakStatus =
          recorder.getLastErrorMessage() ||
          'Chưa mở được micro trên thiết bị này — bạn kiểm tra quyền micro của trình duyệt hoặc tự đọc theo mẫu rồi bấm tiếp tục nhé.';
      }
      render();
    });
    shell.body.querySelector('[data-ls-mic-unavailable]')?.addEventListener('click', () => {
      speakStatusIsErr = true;
      speakStatus =
        'Trình duyệt hoặc thiết bị này chưa hỗ trợ micro/thu âm (hoặc trang chưa chạy qua HTTPS). Bạn nghe mẫu rồi tự đọc theo và bấm "Mình đã tự đọc theo mẫu → Tiếp tục" nhé.';
      render();
    });
    shell.body.querySelector('[data-ls-playrec]')?.addEventListener('click', async () => {
      if (!recordedUrl) return;
      const ok = await playRecordedAudio(recordedUrl);
      if (!ok) {
        speakStatusIsErr = true;
        speakStatus = 'Không phát được bản thu — bạn thử thu lại hoặc bấm "Mình đã tự đọc theo mẫu → Tiếp tục".';
        render();
      }
    });
    shell.body.querySelector('[data-ls-spdone]')?.addEventListener('click', () => {
      stopAllMicCapture();
      // YL-008: Bỏ đường tự xác nhận tính ĐẠT 100%; ghi nhận riêng trạng thái "chưa chấm được"
      finishQ(false, q, 'Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (không có nhận dạng giọng nói — không tính là ĐẠT).', undefined, {
        ungraded: true,
        selfConfirmed: true,
      });
    });
    shell.body.querySelector('[data-mic-retry]')?.addEventListener('click', async () => {
      const st = await queryMicrophonePermissionState();
      if (st !== 'denied') {
        micPermissionDenied = false;
        speakStatusIsErr = false;
        speakStatus = '';
        render();
        shell.body.querySelector<HTMLButtonElement>('[data-ls-rec]')?.click();
      } else {
        micPermissionDenied = true;
        speakStatusIsErr = true;
        speakStatus = `Trình duyệt vẫn đang chặn quyền micro — ${getRecorderErrorMessage('permission-denied')}`;
        render();
      }
    });
    shell.body.querySelector('[data-skip-speak-snooze]')?.addEventListener('click', () => {
      stopAllMicCapture();
      skippedCount += 1;
      snoozeSpeakingExercises(60);
      for (let k = queue.length - 1; k > qIdx; k--) {
        if (queue[k].kind === 'quick-speak') queue.splice(k, 1);
      }
      goNext();
    });
    shell.body.querySelector('[data-ls-spskip]')?.addEventListener('click', () => {
      stopAllMicCapture();
      skippedCount += 1;
      snoozeSpeakingExercises(60);
      // DT2-083: lọc bỏ ngay toàn bộ câu nói còn lại trong chính phiên đang chạy!
      for (let k = queue.length - 1; k > qIdx; k--) {
        if (queue[k].kind === 'quick-speak') queue.splice(k, 1);
      }
      goNext();
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (done) return;
    if (showGrammarIntro && e.key === 'Enter') {
      e.preventDefault();
      showGrammarIntro = false;
      render();
      return;
    }
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';
    if (!typing && (e.key === 'r' || e.key === 'R')) {
      const curQ = queue[qIdx];
      // GỐC 3: Chặn phím tắt R đọc nguyên câu đáp án trước khi trả lời ở câu điền chỗ trống / dịch sang ngoại ngữ
      if (!feedback && (curQ?.kind === 'pattern-cloze' || curQ?.kind === 'translate-to-target')) {
        return;
      }
      const q = queue[qIdx];
      const txt = q?.sentenceTarget ?? q?.targetText;
      if (txt) {
        e.preventDefault();
        speakLangText(lang, txt, 0.95);
      }
      return;
    }
    if (!typing && !isLegendary && !isPlacement && (e.key === 'p' || e.key === 'P')) {
      const curQ = queue[qIdx];
      if (!curQ) return;
      if (curQ.hideHintsBeforeAnswer) {
        const curEffective = questionHintsOverride !== null ? questionHintsOverride : false;
        questionHintsOverride = !curEffective;
      } else {
        const isHardNow = combo >= 4 && !curQ.isRetry && unit.stage >= 2 && userPinnedHints !== true;
        const curEffective =
          userPinnedHints !== null
            ? userPinnedHints
            : supportAutoHints
              ? true
              : showHints && !isHardNow;
        const nextVal = !curEffective;
        showHints = nextVal;
        userPinnedHints = nextVal;
        supportAutoHints = false;
        setLangHintsPreference(lang, nextVal);
      }
      render();
      return;
    }
    if (e.key === 'Enter' && feedback) {
      e.preventDefault();
      goNext();
      return;
    }
    if (!typing && !feedback) {
      const q = queue[qIdx];
      if ((q.kind === 'listen-meaning' || q.kind === 'meaning-to-target' || q.kind === 'listen-target' || q.kind === 'pattern-cloze') && q.options) {
        const n = Number(e.key);
        if (n >= 1 && n <= q.options.length) {
          const val = q.options[n - 1].value;
          finishQ(val === q.answer, q, undefined, val);
        }
      }
    }
  };
  const onPageHide = () => persistLangDraft(feedback ? qIdx + 1 : qIdx);
  const onVisChange = () => {
    if (document.visibilityState === 'hidden') persistLangDraft(feedback ? qIdx + 1 : qIdx);
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisChange);
  document.addEventListener('keydown', onKey);
  render();

  return () => {
    disposed = true;
    if (asrPreloadTimer !== null) window.clearTimeout(asrPreloadTimer);
    cleanupFreeProdCard?.();
    cleanupFreeProdCard = null;
    cancelLsIntroPlayAll();
    if (sessionCheckTimer !== null) window.clearInterval(sessionCheckTimer);
    questionToken += 1;
    stopAllMicCapture();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisChange);
    clearAutoPlayTimer();
    document.querySelector('.feedback-bar')?.remove();
    stopLangSpeech();
    stopRecordedPlayback();
    if (recordedUrl) revokeRecordedAudio(recordedUrl);
    purgeAllRecordedBuffers();
  };
}
