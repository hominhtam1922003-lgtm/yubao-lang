import { safeConfetti as confetti } from '../utils/safeConfetti';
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
import {
  closeSentenceToneBreakdownModal,
  openSentenceToneBreakdownModal,
} from '../components/SentenceToneBreakdown';
import { mountSessionDiagnosticSummary } from '../components/SessionDiagnosticSummary';
import {
  renderToneContourSvg,
  renderTonePairContourSvg,
  toneDigitToContourShape,
} from '../components/ToneContourSvg';
import { requestVoiceCloudGate } from '../components/VoiceConsentModal';
import { parseHashRoute } from '../router';
import { getAccessibilityPrefs } from '../services/accessibilityPrefs';
import { getStudyPrefs } from '../services/studyPrefs';
import {
  getAgeBandPolicy,
  isChildAgeBand,
  isVoiceCloudAllowedForSettings,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import { evaluateTextAgeGate, filterDuoQuestionsForAgeBand, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import {
  adaptDuoLessonForPreschool,
  areOptionVisualsDistinct,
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
  currentTrack,
  loadCurriculum,
  loadPrereqMap,
  loadRadicals,
  loadStageWords,
  renderContentLoadErrorBanner,
  resolveStageForTopic,
  withContentFallback,
  type ContentLoadFailure,
  type RadicalsBundle,
} from '../services/contentLoader';
import { loadTopicScopedStageBundle } from '../services/stageChunkLoader';
import { classifyDiagnosticCode, type DistractorRelationTag } from '../services/distractorDiagnostics';
import { getTaughtSet, resolveTaughtWordPool } from '../services/prereqGraph';
import { listWeaknessProfiles } from '../services/weaknessProfile';
import { renderTileDiffFeedbackHtml } from '../utils/tileDiff';
import {
  resolveNextHeartsAfterWrongAnswer,
  resolvePracticeSessionMode,
  shouldDeductHeartOnWrongAnswer,
} from '../services/learningPenaltyPolicy';
import { recordUnitCompletedAt } from '../services/retentionCheck14Day';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildPlacementTestSession,
  buildScaffoldedDuoSession,
  buildSmartMistakeCoach,
  buildTopicMicroLessons,
  buildVariedMistakeSession,
  gradeChineseInput,
  gradeVietnameseInput,
  mapFsrsCardsToWordItems,
  shouldShowPinyinForStage,
  splitSentenceTokens,
  type DuoQuestion,
} from '../services/duoSessionGenerator';
import { buildMorphemeBreakdown } from '../services/staircaseCurriculumCompiler';
import { SessionGamingDetector } from '../services/antiGuessingGuard';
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
  activateXpBoost,
  getDuoCompletedNodeKeys,
  getDuoCompletedUnitIds,
  getXpBoostMultiplier,
  getXpBoostRemainingSec,
  listMistakes,
  markDuoLegendaryCompleted,
  markDuoNodeCompleted,
  markDuoUnitCompleted,
  markHanziMastered,
  markMistakePracticed,
  recordMistake,
} from '../services/mistakeBank';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { preloadLangAudioManifest, resolvePackagedAudioPath, speakChineseTts, stopLangSpeech } from '../services/langSpeech';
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
  getGems,
  getTodayXp,
  getUnifiedDueCardsForSession,
  recordMistakeInFsrs,
  recordRetentionCheckAttempt,
  recordStudyActivity,
  resolveMistakeInFsrs,
  saveSettings,
} from '../services/srsEngine';
import {
  getAdaptiveSessionPlan,
  initBrainFromPlacement,
  recordBrainAttempt,
} from '../services/yubaoBrain';
import { filterBlindListeningQuestions } from '../services/accessibilityPrefs';
import {
  adaptBadgeForAgeBand,
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  renderLearnMoreDetailsHtml,
} from '../services/childCopyAdapter';
import type { GrammarSpotlight, PatternItem, WordItem } from '../types/curriculum';
import { formatHanziForDisplay, safeRadicalGlyph } from '../utils/hanziScript';
import { createManagedHanziWriter, type ManagedHanziWriter } from '../utils/hanziWriterHelper';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleDeranged, shuffleWithSeed } from '../utils/shuffle';

export type DuoLessonMode =
  | { mode: 'unit'; topicId: number; lessonIndex?: number }
  | { mode: 'components'; topicId: number }
  | { mode: 'legendary'; topicId: number }
  | { mode: 'mistakes' }
  | { mode: 'recover-heart' }
  | { mode: 'placement' };

const UI_SVG = {
  speaker: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  slow: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
  heartFull: '<svg width="16" height="16" viewBox="0 0 24 24" fill="#EF4444" stroke="#EF4444" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  heartEmpty: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  mic: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>',
  keyboard: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>',
  checkCircle: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="16 9 10.5 15 8 12.5"/></svg>',
  xCircle: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  trophy: '<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55-.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
};

function speakFallbackZh(text: string, rate = 1): void {
  speakChineseTts(text, rate);
}

function playWordAudio(
  audio?: string,
  fallbackHanzi?: string,
  rate = 1,
  onAutoplayBlocked?: () => void,
  autoPlay = false,
): void {
  stopLangSpeech();
  const resolvedAudio = audio || (fallbackHanzi ? resolvePackagedAudioPath('zh', fallbackHanzi) : undefined);
  if (resolvedAudio) {
    void audioService.playDetailed(resolvedAudio, { rate, autoPlay }).then((res) => {
      if (res.ok) return;
      if (res.reason === 'autoplay-blocked') {
        // YL-064: Trình duyệt chặn tự phát không phải thiếu file -> tuyệt đối không nhảy sang TTS giọng robot
        onAutoplayBlocked?.();
        return;
      }
      if (res.reason !== 'superseded' && fallbackHanzi) {
        speakChineseTts(fallbackHanzi, rate);
      }
    });
    return;
  }
  if (fallbackHanzi) {
    speakChineseTts(fallbackHanzi, rate);
  }
}

export async function renderDuoLessonScreen(root: HTMLElement, opts: DuoLessonMode): Promise<() => void> {
  const loadErrors: ContentLoadFailure[] = [];
  const [curriculum, progress, settings, track, radicalsBundle, prereqMap] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    currentTrack(),
    withContentFallback('DuoLessonScreen', 'content/radicals.json', loadRadicals(), null as RadicalsBundle | null, loadErrors),
    withContentFallback('DuoLessonScreen', 'content/prereq-map.json', loadPrereqMap(), null, loadErrors),
  ]);
  void preloadLangAudioManifest('zh');
  void progress;
  const zhPrereqNodes = prereqMap?.tracks?.zh?.[track] ?? [];
  const completedNodeKeys = getDuoCompletedNodeKeys();
  const completedUnitIds = getDuoCompletedUnitIds();

  const isLegendary = opts.mode === 'legendary';
  const isComponents = opts.mode === 'components';
  const ageBand = resolveEffectiveAgeBand(settings);
  const agePolicy = getAgeBandPolicy(ageBand);
  const isPreschool = ageBand === '4-6';
  const isChildProfile = isChildAgeBand(ageBand);
  const maxHearts = isLegendary ? 3 : 5;
  let titleLabel = 'Luyện tập 3 phút';
  let subtitleLabel = '';
  let topicId = opts.mode === 'unit' || opts.mode === 'legendary' || opts.mode === 'components' ? opts.topicId : 1;
  let lessonIndex = opts.mode === 'unit' ? Math.max(1, opts.lessonIndex ?? 1) : 1;
  let totalSubLessons = 1;
  let stageId = resolveStageForTopic(topicId);
  let questions: (DuoQuestion & { stageLevel?: number })[] = [];
  let lessonWords: WordItem[] = [];
  let stageWordIndex = new Map<string, WordItem>();
  const stageWordById = new Map<string, WordItem>();
  let stageWordsPool: WordItem[] = [];
  let taughtZhPoolForDrill: WordItem[] = [];
  let topicGrammar: GrammarSpotlight | undefined;
  const attemptSessionId = `zh-${opts.mode}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const sessionAttemptEvents: AttemptLogRecord[] = [];
  let placementStageCorrect: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  if (opts.mode === 'unit' || opts.mode === 'legendary' || opts.mode === 'components') {
    const stageMeta = curriculum.stages.find((s) => s.topics.some((t) => t.id === topicId)) ?? curriculum.stages[0];
    const topicMeta = stageMeta?.topics.find((t) => t.id === topicId);
    stageId = topicMeta?.stage ?? resolveStageForTopic(topicId);

    const topicBundle = await loadTopicScopedStageBundle(stageId, topicId, { track });
    const rawStageWords = topicBundle.words;
    const stageLessons = topicBundle.lessons;
    const stageWords = filterZhWordsForAgeBand(rawStageWords, ageBand);
    stageWordsPool = stageWords;
    for (const w of stageWords) {
      if (!stageWordIndex.has(w.hanzi)) stageWordIndex.set(w.hanzi, w);
      if (!stageWordById.has(w.id)) stageWordById.set(w.id, w);
    }
    const wordById = new Map(stageWords.map((w) => [w.id, w]));
    const topicLessons = stageLessons.filter((l) => l.topicId === topicId);
    topicGrammar = topicLessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
    const topicPatterns: PatternItem[] = topicLessons.flatMap((l) => l.patterns ?? []);

    const microLessons = buildTopicMicroLessons(topicId, stageMeta?.topics ?? [{ id: topicId }], stageWords, stageLessons);
    totalSubLessons = Math.max(1, microLessons.length);
    subtitleLabel = topicMeta ? topicMeta.title : `Chủ đề ${topicId}`;

    // Chỉ cho phép recapWords thuộc bài/chủ đề đã hoàn thành hoặc bước trước đó (0 lọt từ tương lai!)
    const completedNodeSet = new Set(completedNodeKeys);
    const completedUnitSet = new Set(completedUnitIds);
    const placedStageNum = Math.min(4, Math.max(1, settings.startingLevel ?? 1));
    const includeAncestorsForPlacement = placedStageNum >= 2 && stageId <= placedStageNum;
    const priorWordIds = new Set<string>();
    for (const node of zhPrereqNodes) {
      const isBeforeCurrent =
        node.topicId < topicId || (node.topicId === topicId && node.lessonIndex < lessonIndex);
      const isCompletedNode = completedNodeSet.has(node.id) || completedUnitSet.has(node.topicId);
      // Khóa cứng: CHỈ đưa vào từ bài trước khi người học THỰC SỰ đã hoàn thành bài/chủ đề đó hoặc được xếp cấp qua chặng (không rò bài 1–3 khi nhảy thẳng vào bài 4!)
      if (isBeforeCurrent && (isCompletedNode || includeAncestorsForPlacement)) {
        for (const wid of node.newWordIds) priorWordIds.add(wid);
      }
    }
    const wordCharTier = (w: WordItem): 1 | 2 | 3 => {
      const len = w.hanzi.replace(/[^\u4e00-\u9fff]/g, '').length || w.hanzi.trim().length;
      if (len <= 1) return 1;
      if (len === 2) return 2;
      return 3;
    };
    const chosenUnitSub =
      opts.mode === 'unit'
        ? microLessons[Math.min(microLessons.length - 1, Math.max(0, lessonIndex - 1))] ?? microLessons[0]
        : undefined;
    const maxLessonCharTier: 1 | 2 | 3 =
      opts.mode === 'unit' && chosenUnitSub && chosenUnitSub.words.length > 0
        ? (Math.max(...chosenUnitSub.words.map(wordCharTier)) as 1 | 2 | 3)
        : 3;

    const recapWords: WordItem[] = [];
    const seenRecap = new Set<string>();
    for (const l of topicLessons) {
      for (const rid of l.recapWordIds ?? []) {
        if (!priorWordIds.has(rid) || seenRecap.has(rid)) continue;
        const found = wordById.get(rid);
        if (found && (isLegendary || wordCharTier(found) <= maxLessonCharTier)) {
          seenRecap.add(rid);
          recapWords.push(found);
        }
      }
    }
    if (recapWords.length < 4 && priorWordIds.size > 0) {
      for (const pid of Array.from(priorWordIds).reverse()) {
        if (recapWords.length >= 6) break;
        if (seenRecap.has(pid)) continue;
        const found = wordById.get(pid);
        if (found && (isLegendary || wordCharTier(found) <= maxLessonCharTier)) {
          seenRecap.add(pid);
          recapWords.push(found);
        }
      }
    }

    if (opts.mode === 'components') {
      const topicWords = microLessons.flatMap((m) => m.words);
      lessonWords = topicWords.slice(0, 10);
      titleLabel = `Cấu tạo Hán tự · Chủ đề ${topicId}`;
      const taughtIds = getTaughtSet({
        prereqNodes: zhPrereqNodes,
        track,
        completedNodeKeys,
        completedUnitIds,
        currentTopicId: topicId,
        currentLessonIndex: microLessons.length,
        currentLessonWords: topicWords,
        recapWords,
      });
      const allowedPool = resolveTaughtWordPool(stageWords, taughtIds, topicWords);
      taughtZhPoolForDrill = allowedPool;
      questions = buildComponentSession({
        topicId,
        topicWords,
        stagePool: stageWords,
        allowedPool,
        radicalsBundle,
      });
      const usedCompWords = new Map<string, WordItem>();
      for (const q of questions) {
        if (q.sourceWord && !usedCompWords.has(q.sourceWord.id)) {
          usedCompWords.set(q.sourceWord.id, q.sourceWord);
        }
        if (q.pairs) {
          for (const p of q.pairs) {
            const matched = wordById.get(p.id);
            if (matched && !usedCompWords.has(matched.id)) usedCompWords.set(matched.id, matched);
          }
        }
      }
      if (usedCompWords.size > 0) {
        lessonWords = Array.from(usedCompWords.values());
      }
    } else {
      const chosenSub = isLegendary
        ? {
            lessonIndex: 0,
            labelVi: 'Thử thách Huyền Thoại',
            words: microLessons.flatMap((m) => m.words).slice(0, 12),
            isCore: true,
          }
        : microLessons[Math.min(microLessons.length - 1, Math.max(0, lessonIndex - 1))] ?? microLessons[0];

      lessonWords = chosenSub?.words ?? stageWords.slice(0, 6);
      titleLabel = isLegendary
        ? `Huyền Thoại · Chủ đề ${topicId}`
        : `Chủ đề ${topicId} · ${chosenSub?.labelVi ?? `Phần ${lessonIndex}`}`;

      const futureTopicWordIds = new Set<string>(
        isLegendary
          ? []
          : microLessons.slice(lessonIndex).flatMap((m) => m.words.map((w) => w.id)),
      );

      // YL-050: Nạp tối đa 3 thẻ FSRS đang đến hạn thuộc phạm vi chủ đề đã qua (topicId <= currentTopicId)
      // và TUYỆT ĐỐI loại bỏ từ thuộc bài nhỏ tương lai của chính chủ đề hiện tại (vd 没关系/对不起 ở bài 6 không được lọt vào bài 1!).
      let fsrsDueWords: WordItem[] = [];
      if (!isLegendary) {
        try {
          const dueCards = await getUnifiedDueCardsForSession({
            lang: 'zh',
            limit: 3,
            excludeItemIds: new Set([...lessonWords.map((w) => w.id), ...futureTopicWordIds]),
            preferMistakes: true,
          });
          const allowedStageWordIds = new Set(stageWords.map((w) => w.id));
          fsrsDueWords = filterZhWordsForAgeBand(
            mapFsrsCardsToWordItems(dueCards, stageWords, stageId).filter((w) => {
              // B1 & Zero-Leak: Khởi động CHỈ kéo từ thực sự thuộc các bài trước MÀ NGƯỜI HỌC ĐÃ HOÀN THÀNH (`priorWordIds`)
              // Tuyệt đối chặn thẻ lạ từ từ điển/truyện/bài chưa hoàn thành lọt vào "Khởi động · Ôn nhanh từ cũ"!
              if (!priorWordIds.has(w.id)) return false;
              if (futureTopicWordIds.has(w.id)) return false;
              if (wordCharTier(w) > maxLessonCharTier) return false;
              if (ageBand !== 'adult' && !allowedStageWordIds.has(w.id)) return false;
              if (ageBand !== 'adult' && /^w-bc-/i.test(w.id)) return false;
              if (typeof w.topicId === 'number') {
                if (w.topicId > topicId) return false;
                if (!isUnitAllowedForAgeBand('zh', stageId, w.topicId, ageBand)) return false;
              }
              return true;
            }),
            ageBand,
          );
        } catch {
          fsrsDueWords = [];
        }
      }

      const taughtIds = getTaughtSet({
        prereqNodes: zhPrereqNodes,
        track,
        completedNodeKeys,
        completedUnitIds,
        currentTopicId: topicId,
        currentLessonIndex: isLegendary ? microLessons.length : lessonIndex,
        currentLessonWords: lessonWords,
        recapWords: [...fsrsDueWords, ...recapWords],
        includePrerequisiteAncestors: includeAncestorsForPlacement,
      });
      // Khi đang học 1 bài nhỏ cụ thể (mode='unit'), khóa cứng không cho từ của các bài nhỏ tương lai cùng chủ đề
      // (hoặc chủ đề tương lai) lọt vào taughtIds kể cả khi user từng mở khóa trước đó.
      if (!isLegendary) {
        for (const fid of futureTopicWordIds) taughtIds.delete(fid);
      }
      const allowedPool = resolveTaughtWordPool(stageWords, taughtIds, [...lessonWords, ...fsrsDueWords, ...recapWords]).filter(
        (w) => isLegendary || (!futureTopicWordIds.has(w.id) && (typeof w.topicId !== 'number' || w.topicId <= topicId)),
      );
      taughtZhPoolForDrill = allowedPool;

      let activeWeakDiagCodes: string[] = [];
      try {
        const weakProfiles = await listWeaknessProfiles({ lang: 'zh' });
        activeWeakDiagCodes = weakProfiles.filter((p) => p.status !== 'resolved').slice(0, 5).map((p) => p.diagCode);
      } catch {
        activeWeakDiagCodes = [];
      }

      questions = buildScaffoldedDuoSession({
        topicId,
        stage: stageId,
        lessonWords,
        recapWords,
        fsrsDueWords,
        maxFsrsDueOpening: 3,
        stagePool: stageWords,
        allowedPool,
        grammar: topicGrammar,
        patterns: topicPatterns,
        radicalsBundle,
        isLegendary,
        startingLevel: settings.startingLevel ?? 1,
        lessonIndex,
        weakDiagCodes: activeWeakDiagCodes,
      });
    }
  } else if (opts.mode === 'mistakes') {
    titleLabel = 'Phòng Sửa Lỗi Sai';
    subtitleLabel = 'Đúng 2 lần mỗi từ để xóa khỏi danh sách hay nhầm';
    const [w1, w2, w3, w4] = await Promise.all([
      withContentFallback('DuoLessonScreen:mistakes', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:mistakes', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:mistakes', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:mistakes', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], loadErrors),
    ]);
    stageWordsPool = filterZhWordsForAgeBand(
      [...w1, ...w2, ...w3, ...w4].filter(
        (w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', Number(w.level) || resolveStageForTopic(w.topicId), w.topicId, ageBand),
      ),
      ageBand,
    );
    for (const w of stageWordsPool) {
      if (!stageWordIndex.has(w.hanzi)) stageWordIndex.set(w.hanzi, w);
      if (!stageWordById.has(w.id)) stageWordById.set(w.id, w);
    }
    const mistakeList = listMistakes()
      .filter((m) => /[\u4e00-\u9fff]/.test(m.hanzi))
      .map((m) => {
        const matched = stageWordById.get(m.id) ?? stageWordIndex.get(m.hanzi.trim());
        return {
          ...m,
          audio: m.audio || matched?.audio,
          pinyin: m.pinyin || matched?.pinyin || '',
        };
      })
      .filter((m) => {
        if (ageBand === 'adult') return true;
        if (/^w-bc-/i.test(m.id)) return false;
        if (typeof m.topicId === 'number' && !isUnitAllowedForAgeBand('zh', resolveStageForTopic(m.topicId), m.topicId, ageBand)) return false;
        return !evaluateTextAgeGate(`${m.hanzi} ${m.meaningVi} ${m.exampleHanzi ?? ''} ${m.exampleVi ?? ''}`, ageBand);
      });
    const taughtIds = getTaughtSet({
      prereqNodes: zhPrereqNodes,
      track,
      completedNodeKeys,
      completedUnitIds,
    });
    for (const m of mistakeList) taughtIds.add(m.id);
    const allowedPool = resolveTaughtWordPool(stageWordsPool, taughtIds);
    const mistakeLookupPool = allowedPool.length > 0 ? [...allowedPool, ...stageWordsPool] : stageWordsPool;
    questions = mistakeList.length > 0 && allowedPool.length > 0
      ? buildVariedMistakeSession(mistakeList, mistakeLookupPool, allowedPool)
      : [];
  } else if (opts.mode === 'recover-heart') {
    titleLabel = resolvePracticeSessionMode(opts.mode).labelVi;
    subtitleLabel = 'Hoàn thành 5 câu nhanh từ các từ đã học để củng cố kiến thức';
    const [w1, w2, w3, w4] = await Promise.all([
      withContentFallback('DuoLessonScreen:recover-heart', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:recover-heart', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:recover-heart', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:recover-heart', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], loadErrors),
    ]);
    stageWordsPool = filterZhWordsForAgeBand(
      [...w1, ...w2, ...w3, ...w4].filter(
        (w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', Number(w.level) || resolveStageForTopic(w.topicId), w.topicId, ageBand),
      ),
      ageBand,
    );
    for (const w of stageWordsPool) {
      if (!stageWordIndex.has(w.hanzi)) stageWordIndex.set(w.hanzi, w);
      if (!stageWordById.has(w.id)) stageWordById.set(w.id, w);
    }
    const mistakeList = listMistakes().filter((m) => {
      if (ageBand === 'adult') return true;
      if (/^w-bc-/i.test(m.id)) return false;
      if (typeof m.topicId === 'number' && !isUnitAllowedForAgeBand('zh', resolveStageForTopic(m.topicId), m.topicId, ageBand)) return false;
      return !evaluateTextAgeGate(`${m.hanzi} ${m.meaningVi} ${m.exampleHanzi ?? ''} ${m.exampleVi ?? ''}`, ageBand);
    });
    const taughtIds = getTaughtSet({
      prereqNodes: zhPrereqNodes,
      track,
      completedNodeKeys,
      completedUnitIds,
    });
    const allowedPool = resolveTaughtWordPool(stageWordsPool, taughtIds);
    const taughtMistakes = mistakeList.filter((m) => taughtIds.has(m.id));
    questions = allowedPool.length > 0
      ? buildHeartRecoverySession(taughtMistakes, allowedPool, allowedPool)
      : [];
  } else {
    titleLabel = 'Kiểm tra xếp trình độ';
    subtitleLabel = '12 câu trải đều 4 cấp độ — vượt cấp nào mở khóa ngay cấp đó';
    const [w1, w2, w3, w4] = await Promise.all([
      withContentFallback('DuoLessonScreen:placement', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:placement', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:placement', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], loadErrors),
      withContentFallback('DuoLessonScreen:placement', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], loadErrors),
    ]);
    const safeW1 = filterZhWordsForAgeBand(w1.filter((w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', 1, w.topicId, ageBand)), ageBand);
    const safeW2 = filterZhWordsForAgeBand(w2.filter((w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', 2, w.topicId, ageBand)), ageBand);
    const safeW3 = filterZhWordsForAgeBand(w3.filter((w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', 3, w.topicId, ageBand)), ageBand);
    const safeW4 = filterZhWordsForAgeBand(w4.filter((w) => typeof w.topicId !== 'number' || isUnitAllowedForAgeBand('zh', 4, w.topicId, ageBand)), ageBand);
    stageWordsPool = [...safeW1, ...safeW2, ...safeW3, ...safeW4];
    for (const w of stageWordsPool) {
      if (!stageWordIndex.has(w.hanzi)) stageWordIndex.set(w.hanzi, w);
      if (!stageWordById.has(w.id)) stageWordById.set(w.id, w);
    }
    questions = buildPlacementTestSession([safeW1, safeW2, safeW3, safeW4], curriculum).questions;
  }

  let exitGuardEnabled = false;
  const shell = renderFocusShell({
    root,
    progressPct: 6,
    accentVar: isLegendary ? 'var(--ac-purple)' : isComponents || opts.mode === 'placement' ? 'var(--ac-sky)' : 'var(--ac-brand)',
    backHref: '#/path',
    preferExplicitBackHref: opts.mode === 'unit' || opts.mode === 'components' || opts.mode === 'legendary',
    confirmExitIf: () => exitGuardEnabled && !done && (qIdx > 0 || attemptCount > 0 || earnedXp > 0),
  });
  exitGuardEnabled = true;
  void titleLabel;
  const stageRootEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageRootEl) {
    stageRootEl.dataset.ageBand = ageBand;
    if (isPreschool) {
      stageRootEl.classList.add('is-age-4-6');
    }
  }

  // DT2-004: Cổng nội dung theo tuổi — chặn 100% câu hỏi/từ nhạy cảm không phù hợp nhóm tuổi đã khai
  questions = filterDuoQuestionsForAgeBand(questions, ageBand);

  // Chế độ 4–6 tuổi (DT2-002): cắt bài xuống 2–3 từ lõi, bỏ bắt buộc viết nét/gõ chữ, thay bằng nghe & chạm hình
  if (isPreschool && opts.mode !== 'placement') {
    const adapted = adaptDuoLessonForPreschool(questions, lessonWords, stageWordsPool);
    lessonWords = adapted.coreWords;
    questions = adapted.queue;
  }

  // Tự động tải nền bộ chấm âm cục bộ ngay khi mở bài (nếu bài có câu nói) để tới câu đọc to là sẵn sàng tức thì, không kẹt chờ tải 42MB!
  const isVitestMode = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'test';
  let asrPreloadTimer: number | null = null;
  if (!isVitestMode && typeof window !== 'undefined' && questions.some((item) => item.kind === 'quick-speak')) {
    asrPreloadTimer = window.setTimeout(() => {
      asrPreloadTimer = null;
      if (typeof document !== 'undefined' && !document.hidden) {
        void preloadLocalAsrModel('zh', 'vosk-grammar').catch(() => {});
      }
    }, 900);
  }

  if (questions.length === 0) {
    if (loadErrors.length > 0) {
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;max-width:560px;margin:24px auto 0;">
          ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải nội dung bài học')}
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px;">
            <a href="#/path" class="btn btn-comm">Về Lộ trình học</a>
          </div>
        </section>
      `;
      return () => {};
    }
    const emptyTitle =
      opts.mode === 'recover-heart'
        ? 'Chưa có từ đã học để luyện nhanh'
        : opts.mode === 'mistakes'
          ? 'Kho lỗi sai đang trống sạch'
          : opts.mode === 'components'
            ? 'Chủ đề này chưa có bài ghép hình chữ phù hợp'
            : 'Chủ đề này chưa có câu hỏi phù hợp độ tuổi';
    const emptyDesc =
      opts.mode === 'recover-heart'
        ? 'Hồ sơ hiện tại chưa hoàn thành bài học nào. Luyện nhanh chỉ lấy các từ bạn đã học để không gặp từ lạ — hãy bắt đầu Bài 1 trên Lộ trình trước nhé!'
        : opts.mode === 'mistakes'
          ? 'Bạn chưa có câu sai nào cần ôn lại. Hãy tiếp tục Lộ trình học hoặc thử thách Ghép cặp 60 giây.'
          : 'Các từ trong chủ đề này đã được lọc theo nhóm tuổi hiện tại. Bạn hãy quay về Lộ trình học để chọn chủ đề phù hợp nhé.';
    shell.body.innerHTML = `
      <section class="clay-card" data-duo-empty-mode="${escapeHtml(opts.mode)}" ${opts.mode === 'recover-heart' ? 'data-quick-practice-empty="1"' : ''} style="padding:36px 28px;text-align:center;max-width:540px;margin:24px auto 0;">
        <div style="width:60px;height:60px;border-radius:18px;background:var(--ac-brand-soft);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px;">
          ${UI_SVG.checkCircle}
        </div>
        <h2 style="margin:0 0 8px;font-size:22px;">${escapeHtml(emptyTitle)}</h2>
        <p style="color:var(--ac-muted);margin:0 0 22px;font-size:14.5px;">${escapeHtml(emptyDesc)}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/path" class="btn btn-comm">${opts.mode === 'recover-heart' ? 'Bắt đầu học trên Lộ trình →' : 'Mở Lộ trình học'}</a>
          ${opts.mode === 'mistakes' ? '<a href="#/match-madness" class="btn btn-listen">Ghép cặp 60 giây</a>' : ''}
        </div>
      </section>
    `;
    return () => {};
  }

  const mutedFiltered = isSpeakingMuted()
    ? questions.filter((q) => q.kind !== 'quick-speak')
    : [...questions];
  const queue: (DuoQuestion & { stageLevel?: number })[] = filterBlindListeningQuestions(mutedFiltered);
  const plannedQuestionCount = Math.max(1, queue.length);
  const draftTrackPrefix = track === 'co-ban' ? '' : `${track}:`;
  const draftRouteKey =
    opts.mode === 'unit'
      ? `zh:${draftTrackPrefix}unit:t${topicId}:l${lessonIndex}`
      : opts.mode === 'legendary'
        ? `zh:${draftTrackPrefix}legendary:t${topicId}`
        : opts.mode === 'components'
          ? `zh:${draftTrackPrefix}components:t${topicId}`
          : `zh:${opts.mode}`;
  const rawLoadedDraft = loadValidSessionDraft(draftRouteKey, undefined, ageBand);
  let pendingDraft: LessonSessionDraft | null =
    rawLoadedDraft && rawLoadedDraft.kind === 'duo' ? rawLoadedDraft : null;
  let qIdx = 0;
  let hearts = maxHearts;
  let combo = 0;
  let maxCombo = 0;
  let correctCount = 0;
  let attemptCount = 0;
  let skippedCount = 0;
  let earnedXp = 0;
  const initialTodayXp = getTodayXp(progress);
  // YL-014: Người mới / Chặng 1 mặc định BẬT Pinyin; nếu người học đã chủ động tắt tay (`pinyinMode === 'off'`),
  // ghi nhớ tuyệt đối lựa chọn đó và KHÔNG tự bật lại đè kể cả khi vào vùng support!
  const isPlacement = opts.mode === 'placement';
  const learnerLevel = settings.startingLevel ?? 1;
  let userManuallyDisabledPinyin = settings.pinyinMode === 'off';
  let showPinyin = isPlacement
    ? true
    : isLegendary
      ? false
      : userManuallyDisabledPinyin
        ? false
        : stageId === 1 && learnerLevel <= 2
          ? true
          : shouldShowPinyinForStage(stageId, settings.pinyinMode, isLegendary);
  let userPinnedPinyin: boolean | null = userManuallyDisabledPinyin ? false : null;
  /** Lựa chọn gạt Pinyin tức thì trên chính câu Nghe thuần (`hidePinyinBeforeAnswer`) — tự reset về mặc định Tắt khi sang câu mới. */
  let questionPinyinOverride: boolean | null = null;
  let feedback: {
    ok: boolean;
    msg: string;
    coach?: string;
    userRaw?: string;
    deepExplain?: string[];
    ungraded?: boolean;
    seenRetry?: boolean;
  } | null = null;
  let activeIntroWordIdx: number | null = null;
  let introWordNotice = '';
  let introPlayAllTimers: number[] = [];
  const cancelIntroPlayAll = () => {
    for (const id of introPlayAllTimers) window.clearTimeout(id);
    introPlayAllTimers = [];
  };
  const sessionOutcome = new SessionOutcomeTracker();
  const gamingDetector = new SessionGamingDetector();
  let qShownAtMs = Date.now();
  let promptState: PromptFirstItemState = createPromptFirstItemState({
    kind: queue[0]?.kind ?? 'listen-meaning',
    isSeenAnswerRetryItem: Boolean(queue[0]?.seenAnswer || queue[0]?.isRetry),
  });
  let activePromptHint: { tier: 1 | 2; label: string; text: string } | null = null;
  let autoplayBlockedHint = false;
  let duoExplainBusy = false;
  let done = false;
  let summaryStarted = false;
  let sessionRestReached = false;
  let sessionRestSavedXp = 0;
  let sessionRestStreak = progress.streak;
  let recordedSummary = false;
  let resolvedMistakesCount = 0;
  const autoStartLesson =
    typeof window !== 'undefined' && parseHashRoute(window.location.hash).query.get('autostart') === '1';
  let showGrammarIntro = opts.mode === 'unit' && lessonWords.length > 0 && !autoStartLesson;
  let showPlacementIntro = opts.mode === 'placement' && !autoStartLesson;
  let peekToken: { hanzi: string; pinyin: string; vi: string; audio?: string } | null = null;
  const sessionTracker = createStudySessionTracker(settings);
  let supportAutoPinyin = false;
  const initialBoostMult = getXpBoostMultiplier();
  const getEffectiveBoostMult = (): number => Math.max(initialBoostMult, getXpBoostMultiplier());
  let lastQuestionXp = 0;

  // State cho match-pairs
  let mpLeftOrder: { id: string; hanzi: string; pinyin: string; audio?: string }[] = [];
  let mpRightOrder: { id: string; vi: string }[] = [];
  let mpSelectedLeft: string | null = null;
  let mpSelectedRight: string | null = null;
  let mpMatchedIds = new Set<string>();
  let mpWrongPair: { left?: string; right?: string } | null = null;
  let mpWrongCount = 0;
  let mpWrongFeedback = '';

  // State cho word-bank / translate-zh-vi / listen-tap
  let wbChosen: { idx: number; text: string }[] = [];
  let wbPool: { idx: number; text: string }[] = [];
  let useKeyboardMode = false;
  let typedAnswer = '';
  let showLessonReview = false;
  const reviewLog: { badge: string; title: string; answer: string; ok: boolean }[] = [];

  // State cho quick-speak (NC-MIC-01/02/03)
  let onVadAutoStop: (() => void) | null = null;
  const recorder: ShadowRecorder = createShadowRecorder({
    captureMode: 'tone-f0',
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
  let autoPlayTimerId: number | null = null;
  const clearAutoPlayTimer = () => {
    if (autoPlayTimerId !== null) {
      window.clearTimeout(autoPlayTimerId);
      autoPlayTimerId = null;
    }
  };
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

  // State cho stroke-mini
  let activeWriter: ManagedHanziWriter | null = null;
  let strokeDone = false;
  let isFlashingRecallHint = false;
  let strokeHint = 'Tô theo thứ tự nét để hoàn thành chữ Hán';

  const destroyWriter = () => {
    activeWriter?.dispose();
    activeWriter = null;
    isFlashingRecallHint = false;
  };

  /** Tạo dãy từ Hán có thể chạm soi Pinyin + Nghĩa (Tap-to-Peek chuẩn Duolingo). */
  const renderPeekableSentence = (sentence: string, fontSizePx = 30): string => {
    const tokens = splitSentenceTokens(sentence, stageWordsPool);
    if (tokens.length === 0) {
      return `<span class="hanzi" style="font-size:${fontSizePx}px;">${escapeHtml(formatHanziForDisplay(sentence))}</span>`;
    }
    return `<div class="ac-peek-wrap hanzi" style="font-size:${fontSizePx}px;">
      ${tokens
        .map((tok) => {
          const isOpen = peekToken?.hanzi === tok;
          return `<button type="button" class="ac-peek-token ${isOpen ? 'is-open' : ''}" data-peek-hanzi="${escapeHtml(tok)}" title="Chạm để tra Pinyin & nghĩa">${escapeHtml(formatHanziForDisplay(tok))}</button>`;
        })
        .join('')}
    </div>`;
  };

  const renderPeekPopoverHtml = (_showPinyin: boolean, curQ?: DuoQuestion): string => {
    if (!peekToken) return '';
    // Cụm E: Tra từ luôn hiện Pinyin (đúng nhãn "Chạm để tra Pinyin & nghĩa", trừ chế độ Huyền thoại),
    // và KHÔNG lộ nguyên đáp án nghĩa tiếng Việt trước khi người học trả lời câu hỏi chọn/dịch nghĩa!
    const normVi = peekToken.vi.trim().toLowerCase();
    const normAns = (curQ?.answer ?? '').trim().toLowerCase();
    const isSpoilerBeforeAnswer =
      !feedback &&
      Boolean(
        curQ &&
          (curQ.kind === 'listen-meaning' || curQ.kind === 'translate-zh-vi') &&
          (peekToken.hanzi === curQ.hanzi || (normAns.length > 0 && normVi === normAns)),
      );
    const displayMeaning = isSpoilerBeforeAnswer
      ? 'Nghe phát âm & xem Pinyin — chọn nghĩa đúng bên dưới để xem đáp án đầy đủ.'
      : peekToken.vi;
    return `
      <div class="ac-peek-popover" ${isSpoilerBeforeAnswer ? 'data-peek-meaning-masked="1"' : ''}>
        <div>
          <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
            <span class="hanzi" style="font-size:22px;">${escapeHtml(formatHanziForDisplay(peekToken.hanzi))}</span>
            ${!isLegendary && peekToken.pinyin ? `<span class="pinyin" data-peek-pinyin style="font-size:15px;">${colorizeTonePinyin(peekToken.pinyin)}</span>` : ''}
          </div>
          <div data-peek-meaning style="font-size:13.5px;color:var(--ac-ink-2);font-weight:600;margin-top:2px;">${escapeHtml(displayMeaning)}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm btn-listen" data-peek-play>${UI_SVG.speaker} Nghe</button>
          <button type="button" class="btn btn-sm btn-soft" data-peek-close>Đóng</button>
        </div>
      </div>
    `;
  };

  const initQuestionState = (q: DuoQuestion) => {
    questionToken += 1;
    stopAllMicCapture();
    destroyWriter();
    feedback = null;
    activePromptHint = null;
    autoplayBlockedHint = false;
    qShownAtMs = Date.now();
    promptState = createPromptFirstItemState({
      kind: q.kind,
      isSeenAnswerRetryItem: Boolean(q.seenAnswer || q.isRetry),
    });
    peekToken = null;
    mpSelectedLeft = null;
    mpSelectedRight = null;
    mpMatchedIds = new Set<string>();
    mpWrongPair = null;
    mpWrongCount = 0;
    mpWrongFeedback = '';
    wbChosen = [];
    wbPool = [];
    useKeyboardMode = false;
    typedAnswer = '';
    isRecording = false;
    isListeningAsr = false;
    isAnalyzingSpeech = false;
    isLoadingAsrModel = false;
    modelProgressPct = 0;
    asrFailedOnce = false;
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
    strokeDone = false;
    isFlashingRecallHint = false;
    strokeHint = (q as { hideOutline?: boolean }).hideOutline
      ? 'Tự viết lại từ trí nhớ không nét mờ (nếu viết sai sẽ chiếu nhanh nét mẫu).'
      : 'Tô theo thứ tự nét trên ô Mễ Tự Cách';
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
    if (q.kind === 'match-pairs' && q.pairs) {
      const salt = Math.floor(Math.random() * 100000);
      mpLeftOrder = shuffleWithSeed(
        q.pairs.map((p) => ({ id: p.id, hanzi: p.hanzi, pinyin: p.pinyin, audio: p.audio })),
        salt + qIdx * 19 + 3,
      );
      mpRightOrder = shuffleDeranged(
        q.pairs.map((p) => ({ id: p.id, vi: p.vi })),
        mpLeftOrder.map((p) => p.id),
        salt + qIdx * 29 + 11,
      );
    }
    if ((q.kind === 'word-bank' || q.kind === 'translate-zh-vi' || q.kind === 'listen-tap') && q.bankTiles) {
      wbPool = q.bankTiles.map((text, i) => ({ idx: i, text }));
    }
  };

  initQuestionState(queue[0]);

  const finishQuestion = (
    ok: boolean,
    q: DuoQuestion & { stageLevel?: number },
    extraMsg?: string,
    userAnswerRaw?: string,
    metaOpts?: {
      selfConfirmed?: boolean;
      ungraded?: boolean;
      diagTag?: DistractorRelationTag;
      diagCode?: string;
      toneError?: boolean;
      toneNoteVi?: string;
      charDiffHintVi?: string;
    },
  ) => {
    if (feedback) return;
    const responseMs = Math.max(0, Date.now() - qShownAtMs);

    // YL-008: Luyện nói không có ASR -> ghi trạng thái riêng "chưa chấm được" (KHÔNG tính ĐẠT, KHÔNG cộng correctCount/combo/theta.speak!)
    if (metaOpts?.ungraded) {
      sessionOutcome.recordSpeaking('ungraded');
      recordBrainAttempt({
        lang: 'zh',
        questionKind: q.kind,
        ok: false,
        itemId: q.sourceWord?.id ?? q.id,
        isPlacement,
        ungraded: true,
        selfConfirmed: true,
      });
      reviewLog.push({
        badge: `${q.badge} · Chưa chấm được`,
        title: formatHanziForDisplay(q.sentenceHanzi ?? q.hanzi ?? q.promptVi),
        answer: 'Chưa chấm được (trình duyệt không hỗ trợ nhận dạng giọng nói — tự luyện thu âm)',
        ok: false,
      });
      feedback = {
        ok: false,
        ungraded: true,
        msg: extraMsg ?? 'Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (trình duyệt không hỗ trợ nhận dạng giọng nói — không tính là ĐẠT).',
      };
      render();
      return;
    }

    // YL-125: Phát hiện bấm quá nhanh / đoán mò ngẫu nhiên -> không cập nhật theta & không tính ĐẠT
    if (
      !isPlacement &&
      !q.seenAnswer &&
      !q.isRetry &&
      q.kind !== 'match-pairs' &&
      q.kind !== 'stroke-mini' &&
      q.kind !== 'quick-speak'
    ) {
      const optIdx = userAnswerRaw && q.options ? q.options.findIndex((o) => o.value === userAnswerRaw) : -1;
      const guessCheck = gamingDetector.evaluate({
        kind: q.kind,
        responseMs,
        ok,
        optionIndex: optIdx >= 0 ? optIdx : undefined,
      });
      if (guessCheck.suspicious) {
        recordBrainAttempt({
          lang: 'zh',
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

    const chosenOpt = !ok && userAnswerRaw && q.options ? q.options.find((o) => o.value === userAnswerRaw) : undefined;
    const isUntaughtError =
      !ok &&
      Boolean(
        chosenOpt?.untaught ||
          chosenOpt?.diagTag === 'untaught-distractor' ||
          (q.hasUntaughtDistractor && chosenOpt && chosenOpt.untaught),
      );
    const diagTag = metaOpts?.diagTag ?? chosenOpt?.diagTag;
    const diagCode = !ok
      ? metaOpts?.diagCode ??
        classifyDiagnosticCode({
          lang: 'zh',
          kind: q.kind,
          diagTag,
          detail: chosenOpt?.diagDetail,
          untaught: isUntaughtError,
        })
      : undefined;

    // YL-005: Phản hồi 3 nấc Prompt-First khi sai — nấc 1–2 tuyệt đối không lộ đáp án đúng, cho người học tự sửa tiếp
    if (!ok && !isUntaughtError && !isPlacement && !q.seenAnswer && !q.isRetry) {
      const dynamicCoachForHint =
        buildSmartMistakeCoach({
          kind: q.kind,
          userAnswer: userAnswerRaw,
          targetHanzi: q.sentenceHanzi ?? q.hanzi,
          targetPinyin: q.sentencePinyin ?? q.pinyin,
          word: q.sourceWord,
          grammar: topicGrammar,
        }) ?? q.coachTipVi;
      const expectedTarget =
        q.kind === 'translate-zh-vi'
          ? (q.sentenceVi ?? q.answer)
          : (q.sentenceHanzi ?? q.hanzi ?? q.answer);
      const promptRes = evaluateWrongAttemptPrompt({
        state: promptState,
        kind: q.kind,
        userRaw: userAnswerRaw,
        expectedAnswer: expectedTarget,
        expectedPinyin: q.sentencePinyin ?? q.pinyin,
        coachTipVi: dynamicCoachForHint,
        explainVi: q.explainVi,
        toneError: metaOpts?.toneError,
        toneNoteVi: metaOpts?.toneNoteVi,
        charDiffHintVi: metaOpts?.charDiffHintVi,
        chosenOptionValue: userAnswerRaw,
        isPlacement,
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
      lang: 'zh',
      itemId: q.sourceWord?.id ?? q.id,
      wordId: q.sourceWord?.id,
      kind: q.kind,
      chosen: userAnswerRaw ?? (ok ? q.answer : ''),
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
      promptPreview: q.sentenceHanzi ?? q.hanzi ?? q.promptVi,
    })
      .then((rec) => {
        sessionAttemptEvents.push(rec);
      })
      .catch(() => {});

    const brainRes = recordBrainAttempt({
      lang: 'zh',
      questionKind: q.kind,
      ok,
      responseMs,
      isHardVariant: Boolean(q.hidePinyinBeforeAnswer || isLegendary),
      itemId: q.sourceWord?.id ?? q.id,
      diagTag,
      diagCode,
      untaught: isUntaughtError,
      seenAnswerRetry: isSeenAnswerRetry,
      isPlacement,
      selfConfirmed: metaOpts?.selfConfirmed,
    });
    // YL-102: Ghi nhận retention check trì hoãn cho mục từ thật (không tính "đã thuộc" ngay khi mới đạt lần đầu)
    if (q.sourceWord?.id && !isUntaughtError && !isPlacement) {
      recordRetentionCheckAttempt(q.sourceWord.id, ok, {
        seenAnswerRetry: isSeenAnswerRetry,
      });
    }
    // Chỉ tự hỗ trợ bật Pinyin khi người học CHƯA ghim lựa chọn tay (YL-014 + DT2-081)
    // Không chốt cứng `showPinyin = true` tới hết phiên — khi rời band support sẽ tự trả lại trạng thái ban đầu!
    supportAutoPinyin = brainRes.band === 'support' && !isLegendary && userPinnedPinyin === null;
    reviewLog.push({
      badge: isSeenAnswerRetry ? `${q.badge} · Đã xem đáp án` : q.badge,
      title: formatHanziForDisplay(q.sentenceHanzi ?? q.hanzi ?? q.promptVi),
      answer: q.explainVi,
      ok: ok && !isSeenRetryPass,
    });
    if (ok) {
      activePromptHint = null;
      sessionOutcome.recordQuestionOutcome(correctCategory ?? 'first-try-correct', true);
      if (isSeenRetryPass) {
        // YL-005: Retry sau khi đã xem đáp án KHÔNG tính vào đúng lần đầu, không kéo giãn FSRS, không thưởng XP/combo
        audioService.playSfx('ok');
        feedback = {
          ok: true,
          seenRetry: true,
          msg: `Đã ôn lại sau khi xem đáp án (ghi nhận riêng, không tính đạt lần đầu). ${extraMsg ?? q.explainVi}`,
        };
      } else {
        correctCount += 1;
        if (opts.mode === 'placement' && q.stageLevel) {
          placementStageCorrect[q.stageLevel] = (placementStageCorrect[q.stageLevel] ?? 0) + 1;
        }
        combo += 1;
        maxCombo = Math.max(maxCombo, combo);
        const basePts = combo >= 3 ? 15 : 10;
        const rawPts = basePts * (isLegendary ? 2 : 1) * getEffectiveBoostMult();
        // Wave 15 (#13): Chạm trần 600 XP/ngày thì không bao giờ hiện "+20 XP" giả
        const remainingCap = Math.max(0, ECONOMY_CONFIG.dailyActivityXpCap - (initialTodayXp + earnedXp));
        const pts = Math.min(rawPts, remainingCap);
        lastQuestionXp = pts;
        earnedXp += pts;
        audioService.playSfx(combo >= 3 ? 'combo' : 'ok', Math.max(0, combo - 3));
        const fsrsTargetId = q.mistakeId ?? q.sourceWord?.id;
        if (fsrsTargetId && (q.mistakeId || q.isFsrsDue)) {
          // YL-050: Đồng bộ giải lỗi trực tiếp qua lịch FSRS duy nhất (không xóa bằng luật tách biệt)
          void resolveMistakeInFsrs(fsrsTargetId, true).then((res) => {
            if (res.resolved) resolvedMistakesCount += 1;
          });
          if (q.mistakeId) {
            markMistakePracticed(q.mistakeId, true, { fsrsControlled: true });
          }
        }
        if (q.kind === 'stroke-mini' && q.strokeChar) {
          markHanziMastered(q.strokeChar);
        }
        const hintTag = correctCategory === 'hint-assisted-correct' ? ' (tự sửa đúng sau gợi ý)' : '';
        feedback = { ok: true, msg: `${extraMsg ?? q.explainVi}${hintTag}` };
      }
    } else {
      activePromptHint = null;
      sessionOutcome.recordQuestionOutcome(isSeenAnswerRetry ? 'seen-answer-retry' : 'incorrect', false);
      combo = 0;
      // YL-011: Chính sách 0 phạt thống nhất ZH/EN/JA & mọi nhóm tuổi (không trừ Tim khi sai)
      const allowHeartDeduction: boolean = shouldDeductHeartOnWrongAnswer('zh', ageBand);
      if (allowHeartDeduction && !isUntaughtError && !isChildProfile && !agePolicy.disableHeartsPenalty && opts.mode !== 'placement' && opts.mode !== 'recover-heart') {
        hearts = Math.max(0, hearts - 1);
      } else {
        hearts = resolveNextHeartsAfterWrongAnswer(hearts, maxHearts);
      }
      audioService.playSfx('err');
      if (!isUntaughtError) {
        if (q.mistakeId) {
          markMistakePracticed(q.mistakeId, false, { fsrsControlled: true });
          void resolveMistakeInFsrs(q.mistakeId, false);
        } else if (q.sourceWord) {
          recordMistake({
            id: q.sourceWord.id,
            topicId,
            stage: stageId,
            hanzi: q.sourceWord.hanzi,
            pinyin: q.sourceWord.pinyin,
            meaningVi: q.sourceWord.meaningVi,
            audio: q.sourceWord.audio,
            exampleHanzi: q.sourceWord.examples?.[0]?.hanzi,
            examplePinyin: q.sourceWord.examples?.[0]?.pinyin,
            exampleVi: q.sourceWord.examples?.[0]?.vi,
            diagTag,
            diagCode,
            chosenValue: userAnswerRaw,
            untaught: isUntaughtError,
          });
          // YL-050: Đồng bộ lỗi sai thực sự vào thẻ FSRS duy nhất gắn tag 'mistake'
          void recordMistakeInFsrs({
            itemId: q.sourceWord.id,
            lang: 'zh',
            hanzi: q.sourceWord.hanzi,
            pinyin: q.sourceWord.pinyin,
            meaningVi: q.sourceWord.meaningVi,
            audio: q.sourceWord.audio,
            example: q.sourceWord.examples?.[0],
            tags: [`topic-${topicId}`],
            untaught: isUntaughtError,
            diagTag,
          });
        }
      }
      if (!q.isRetry && opts.mode !== 'placement' && !(q.kind === 'quick-speak' && isSpeakingMuted())) {
        queue.push({
          ...q,
          id: `${q.id}-retry`,
          badge: 'Ôn lại (đã xem đáp án)',
          isRetry: true,
          seenAnswer: true,
        });
      }
      const dynamicCoach =
        buildSmartMistakeCoach({
          kind: q.kind,
          userAnswer: userAnswerRaw,
          targetHanzi: q.sentenceHanzi ?? q.hanzi,
          targetPinyin: q.sentencePinyin ?? q.pinyin,
          word: q.sourceWord,
          grammar: topicGrammar,
        }) ?? q.coachTipVi;
      feedback = {
        ok: false,
        msg: extraMsg ?? q.explainVi,
        coach: isPreschool ? undefined : dynamicCoach,
        userRaw: userAnswerRaw,
      };
    }
    if (isPreschool && feedback) {
      speakVietnamesePrompt(feedback.ok ? 'Giỏi lắm! Con làm đúng rồi!' : 'Thử nghe lại nhé, con sắp làm được rồi!');
    }
    pendingDraft = null;
    persistDuoDraft(qIdx + 1);
    render();
  };

  const persistDuoDraft = (checkpointIdx = qIdx) => {
    if (done || sessionRestReached || checkpointIdx <= 0 || checkpointIdx >= queue.length) return;
    const sum = sessionOutcome.getSummary();
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'duo',
      routeKey: draftRouteKey,
      ageBand,
      lang: 'zh',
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

  const applyPendingDuoDraft = () => {
    if (!pendingDraft) return;
    const d = pendingDraft;
    pendingDraft = null;
    // Tái khớp thứ tự câu hỏi theo questionIds nếu khớp được
    if (d.questionIds.length > 0) {
      const byId = new Map(queue.map((item) => [item.id, item]));
      const reordered: (DuoQuestion & { stageLevel?: number })[] = [];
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
    initQuestionState(queue[qIdx]);
    render();
  };

  const triggerSessionRest = async () => {
    if (sessionRestReached || done || disposed) return;
    sessionRestReached = true;
    clearSessionDraft(draftRouteKey);
    stopAllMicCapture();
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
    stopRecordedPlayback();
    destroyWriter();
    // Lưu trọn tiến độ đã học được trước khi nghỉ (0 mất tiến độ, 0 phạt, 0 trừ streak/gem — DT2-003)
    const xpToSave = Math.max(earnedXp, correctCount > 0 ? 10 : 0);
    if (!recordedSummary && (xpToSave > 0 || attemptCount > 0)) {
      recordedSummary = true;
      const savedProg = await recordStudyActivity({
        xpEarned: xpToSave,
        source: 'lesson',
        activityKey: `zh:session-rest:${track}:t${topicId}:l${lessonIndex}:${Math.floor(sessionTracker.startedAtMs / 60_000)}`,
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

  const goNext = () => {
    questionToken += 1;
    clearAutoPlayTimer();
    stopAllMicCapture();
    closeSentenceToneBreakdownModal();
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
    stopRecordedPlayback();
    destroyWriter();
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
    questionPinyinOverride = null;
    persistDuoDraft(qIdx);
    initQuestionState(queue[qIdx]);
    render();
    const nextQ = queue[qIdx];
    const lookaheadAudio = queue[qIdx + 1]?.audio;
    if (lookaheadAudio) audioService.prefetch(lookaheadAudio);
    const scheduledTok = questionToken;
    const studyPrefsNow = getStudyPrefs();
    if (
      studyPrefsNow.autoPlayQuestionAudio !== false &&
      (nextQ?.audio || nextQ?.sentenceHanzi || nextQ?.hanzi) &&
      (nextQ.kind === 'listen-hanzi' ||
        nextQ.kind === 'listen-tap' ||
        nextQ.kind === 'listen-meaning' ||
        nextQ.kind === 'tone-pair' ||
        nextQ.kind === 'tone-identify')
    ) {
      autoPlayTimerId = window.setTimeout(() => {
        autoPlayTimerId = null;
        if (disposed || scheduledTok !== questionToken) return;
        playWordAudio(
          nextQ.sourceWord?.audio && nextQ.audio === nextQ.sourceWord.audio && nextQ.sentenceHanzi && nextQ.sentenceHanzi !== nextQ.sourceWord.hanzi ? undefined : nextQ.audio,
          nextQ.sentenceHanzi ?? nextQ.hanzi,
          studyPrefsNow.defaultAudioRate ?? 1,
          () => {
            if (!disposed && scheduledTok === questionToken && !feedback) {
              autoplayBlockedHint = true;
              render();
            }
          },
          true,
        );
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
    // Lỗi 127 + Wave 14 (GỐC 4): XP phân biệt đúng/sai — 0 câu đúng = 0 XP; thưởng hoàn hảo chỉ khi đúng ngay lần đầu 100%.
    const plannedXp =
      correctCount > 0
        ? earnedXp + (displayAcc === 100 && skippedCount === 0 && attemptCount > 0 ? 20 * finalBoostMult : 0)
        : 0;
    let totalXp = plannedXp;
    let xpDailyCapHit = false;

    let placementUnlockedStage = 1;
    let boostUnlocked = false;
    let coinsDelta = 0;

    if (!recordedSummary) {
      recordedSummary = true;
      // Lỗi 115: Chỉ bắn confetti khi người học thực sự làm và trả lời đúng ít nhất 1 câu.
      if (correctCount > 0) {
        confetti({ particleCount: isLegendary ? 110 : 75, spread: 75, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
      }

      const validTopicInCurriculum = curriculum.stages.some((s) => s.topics.some((t) => t.id === topicId));
      const safeLessonIdx = Math.max(1, Math.min(Math.max(1, totalSubLessons), lessonIndex));
      // Khai thác adaptivePlan cho ZH (DT2-080)
      const zhBrainPlan = getAdaptiveSessionPlan('zh');
      void zhBrainPlan.band;
      void zhBrainPlan.overallTheta;
      void zhBrainPlan.labelVi;

      if (opts.mode === 'unit') {
        if (validTopicInCurriculum && correctCount > 0) {
          markDuoNodeCompleted(`${track}:t${topicId}:l${safeLessonIdx}`);
          if (safeLessonIdx === 1) markDuoUnitCompleted(topicId);
          void recordUnitCompletedAt(`zh:${track}:t${topicId}`).catch(() => {});
        }
        if (correctCount > 0 && safeLessonIdx >= totalSubLessons && getXpBoostRemainingSec() === 0) {
          const until = activateXpBoost(15, { source: 'legendary' });
          boostUnlocked = Boolean(until);
        }
        for (const w of lessonWords.slice(0, 8)) {
          await addCardToSrs({
            itemId: w.id,
            facet: 'vocab',
            hanzi: w.hanzi,
            pinyin: w.pinyin,
            meaningVi: w.meaningVi,
            example: w.examples?.[0],
            audio: w.audio,
            tags: [`topic-${topicId}`],
          }).catch(() => {});
        }
      } else if (opts.mode === 'components') {
        if (validTopicInCurriculum && correctCount > 0) {
          markDuoNodeCompleted(`${track}:t${topicId}:comp`);
        }
      } else if (opts.mode === 'legendary') {
        if (validTopicInCurriculum && correctCount > 0) {
          markDuoUnitCompleted(topicId);
          markDuoLegendaryCompleted(`${track}:t${topicId}`);
        }
        if (correctCount > 0 && getXpBoostRemainingSec() === 0) {
          const until = activateXpBoost(15, { source: 'legendary' });
          boostUnlocked = Boolean(until);
        }
      } else if (opts.mode === 'placement') {
        if ((placementStageCorrect[1] ?? 0) >= 2) placementUnlockedStage = 2;
        if (placementUnlockedStage === 2 && (placementStageCorrect[2] ?? 0) >= 2) placementUnlockedStage = 3;
        if (placementUnlockedStage === 3 && (placementStageCorrect[3] ?? 0) >= 2) placementUnlockedStage = 4;
        // Lỗi 151: Kẹp chặng xếp cấp theo nhóm tuổi (4-6 tối đa Chặng 1; 7-11 tối đa Chặng 2; 12+ tối đa Chặng 3)
        const maxStageForBand = ageBand === '4-6' ? 1 : ageBand === '7-11' ? 2 : ageBand === '12+' ? 3 : 4;
        placementUnlockedStage = Math.min(placementUnlockedStage, maxStageForBand);
        // Lỗi 151: Xếp cấp CHỈ đặt vị trí chặng bắt đầu (startingLevel), TUYỆT ĐỐI không ghi hoàn thành giả cho các bài chưa học!
        const nextStartingLevel =
          placementUnlockedStage === 1 ? 1 : placementUnlockedStage === 2 ? 3 : placementUnlockedStage === 3 ? 4 : 5;
        await saveSettings({ startingLevel: nextStartingLevel }).catch(() => {});
        // Khởi tạo vòng đời theta IRT sạch từ kết quả xếp lớp (DT2-064)
        initBrainFromPlacement('zh', placementUnlockedStage as 1 | 2 | 3 | 4);
      }

      const before = await ensureProgress();
      const source =
        opts.mode === 'recover-heart'
          ? 'recover-heart'
          : opts.mode === 'placement'
            ? 'placement'
            : opts.mode === 'legendary'
              ? 'legendary'
              : opts.mode === 'components'
                ? 'components'
                : 'lesson';
      const activityKey =
        opts.mode === 'placement'
          ? 'placement:zh'
          : opts.mode === 'recover-heart'
            ? `recover-heart:zh`
            : `zh:${opts.mode}:${track}:t${topicId}:l${lessonIndex}`;
      const rewardXp =
        opts.mode === 'placement'
          ? (correctCount > 0 ? totalXp : 0)
          : opts.mode === 'recover-heart'
            ? Math.min(10, totalXp)
            : totalXp;
      const completedLessonIdForRecord =
        correctCount <= 0
          ? undefined
          : opts.mode === 'unit' && validTopicInCurriculum
            ? `${track}:t${topicId}:l${safeLessonIdx}`
            : opts.mode === 'components' && validTopicInCurriculum
              ? `${track}:t${topicId}:comp`
              : opts.mode === 'legendary' && validTopicInCurriculum
                ? `${track}:t${topicId}:legendary`
                : undefined;
      const after = await recordStudyActivity({
        xpEarned: rewardXp,
        gemsEarned:
          opts.mode === 'recover-heart' || opts.mode === 'placement' || rewardXp <= 0 ? 0 : undefined,
        completedLessonId: completedLessonIdForRecord,
        source,
        activityKey,
      });
      totalXp = Math.max(0, after.xp - before.xp);
      xpDailyCapHit = rewardXp > 0 && totalXp < rewardXp;
      if (opts.mode !== 'recover-heart' && opts.mode !== 'placement') {
        recordDailyQuestProgress({ lessons: 1, highAcc: acc >= 90 ? 1 : 0 });
      }
      coinsDelta = Math.max(0, getGems(after) - getGems(before));
    }

    const nextSubHref =
      opts.mode === 'unit' && lessonIndex < totalSubLessons
        ? `#/duo/unit/${topicId}/${lessonIndex + 1}`
        : opts.mode === 'unit'
          ? `#/duo/components/${topicId}`
          : `#/path`;
    const nextSubLabel =
      opts.mode === 'unit' && lessonIndex < totalSubLessons
        ? `Sang Phần ${lessonIndex + 1}/${totalSubLessons} →`
        : opts.mode === 'unit'
          ? `Luyện Cấu tạo Hán tự Chủ đề ${topicId} →`
          : `Về Lộ trình học`;

    const headline =
      isPreschool
        ? 'Hoan hô! Bé giỏi quá!'
        : opts.mode === 'legendary'
        ? `Đạt Huyền Thoại Chủ đề ${topicId}`
        : opts.mode === 'components'
          ? `Hoàn thành Cấu tạo Hán tự Chủ đề ${topicId}`
          : opts.mode === 'recover-heart'
            ? 'Hoàn thành phiên ôn củng cố miễn phí'
            : opts.mode === 'placement'
              ? `Trình độ gợi ý: Chặng ${placementUnlockedStage}`
              : opts.mode === 'unit'
                ? `Hoàn thành Chủ đề ${topicId} · Phần ${lessonIndex}/${totalSubLessons}`
                : 'Đã khắc phục danh sách lỗi sai';

    shell.body.innerHTML = `
      <section class="clay-card" style="padding:32px 26px;max-width:600px;margin:16px auto 0;text-align:center;">
        <div style="width:76px;height:76px;border-radius:22px;background:${isLegendary ? 'var(--ac-purple-soft)' : 'var(--ac-gold-soft)'};color:${isLegendary ? 'var(--ac-purple-deep)' : 'var(--ac-gold-deep)'};display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px;">
          ${UI_SVG.trophy}
        </div>
        <div style="margin-bottom:10px;">
          <span class="yw-room-pill ${isLegendary ? 'is-legendary' : ''}">
            ${isLegendary ? 'Huy chương Huyền Thoại' : 'Hoàn thành bài học'}
          </span>
        </div>
        <h1 style="margin:0 0 8px;font-size:25px;font-weight:800;color:var(--ac-ink);">${escapeHtml(headline)}</h1>
        <p style="margin:0 0 20px;color:var(--ac-muted);font-size:14.5px;">
          ${
            opts.mode === 'placement'
              ? `Kết quả: Chặng 1 (${placementStageCorrect[1]}/3) · Chặng 2 (${placementStageCorrect[2]}/3) · Chặng 3 (${placementStageCorrect[3]}/3) · Chặng 4 (${placementStageCorrect[4]}/3).`
              : opts.mode === 'unit'
                ? `${escapeHtml(subtitleLabel)} · ${lessonWords.length} từ đã được đưa vào lịch ôn tập.`
                : opts.mode === 'mistakes'
                  ? `Đã xử lý hoàn chỉnh ${resolvedMistakesCount} từ hay nhầm.`
                  : 'Tiến độ đã được lưu lại an toàn, sẵn sàng bước tiếp chặng mới.'
          }
        </p>

        ${
          boostUnlocked
            ? `<div style="padding:12px 16px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);font-weight:800;font-size:13.5px;color:var(--ac-gold-deep);margin-bottom:18px;">Kích hoạt XP Boost ×2 trong 15 phút — tiếp tục học ngay để nhân đôi điểm thưởng.</div>`
            : ''
        }

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px;">
          <div style="padding:16px 10px;border-radius:16px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-gold-deep);text-transform:uppercase;">Tổng XP ${finalBoostMult > 1 ? '(×2)' : ''}</div>
            <div data-summary-xp style="font-size:26px;font-weight:800;color:var(--ac-ink);margin-top:2px;">+${totalXp}</div>
            ${xpDailyCapHit ? `<div data-summary-xp-cap-note style="font-size:10.5px;font-weight:700;color:var(--ac-muted);margin-top:2px;">Đã chạm trần XP hôm nay</div>` : ''}
          </div>
          <div style="padding:16px 10px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid rgba(16,185,129,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Chính xác</div>
            <div data-summary-accuracy style="font-size:26px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${unifiedMetrics.gradedCount > 0 ? `${displayAcc}%` : '—'}</div>
            ${
              unifiedMetrics.skippedCount > 0
                ? `<div data-summary-skip-note style="font-size:11px;font-weight:700;color:var(--ac-muted);margin-top:2px;">${unifiedMetrics.gradedCount > 0 ? `${unifiedMetrics.solvedCount}/${unifiedMetrics.gradedCount} câu đã chấm · ` : ''}bỏ qua ${unifiedMetrics.skippedCount}</div>`
                : displayAcc < acc
                  ? `<div style="font-size:11px;font-weight:700;color:var(--ac-muted);margin-top:2px;">Hoàn thành sau gợi ý: ${acc}%</div>`
                  : ''
            }
          </div>
          <div style="padding:16px 10px;border-radius:16px;background:var(--ac-sky-soft);border:1.5px solid rgba(14,165,233,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-sky-deep);text-transform:uppercase;">Thời gian</div>
            <div style="font-size:26px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${minStr}</div>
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
          ${
            isPreschool
              ? `<button type="button" class="btn btn-listen" data-kids-speak-prompt="Hoan hô! Bé đã hoàn thành bài học rất xuất sắc!" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">${UI_SVG.speaker} Nghe lời khen</button>
                 <a href="#/hanzi-lab" class="btn btn-soft" data-kids-optional-writing>Khám phá tô nét vui (không bắt buộc)</a>`
              : ''
          }
          <a href="${escapeHtml(nextSubHref)}" class="btn btn-comm" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;display:inline-flex;align-items:center;"` : ''}>${escapeHtml(nextSubLabel)}</a>
          ${
            nextSubHref !== '#/path'
              ? `<a href="#/path" class="btn btn-soft" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;display:inline-flex;align-items:center;"` : ''}>Về Lộ trình</a>`
              : ''
          }
          ${
            !isPreschool
              ? `<button type="button" class="btn btn-soft" data-duo-toggle-review>
                  ${showLessonReview ? 'Ẩn bảng xem lại' : `Xem lại (${reviewLog.length}/${queue.length} câu đã làm)`}
                </button>`
              : ''
          }
        </div>

        <div data-yl145-diagnostic-summary></div>

        ${
          opts.mode === 'unit' && !isPreschool && lessonWords.length > 0
            ? `<div data-yl153-free-prod-host></div>`
            : ''
        }

        ${
          reviewLog.length > 0
            ? `<div data-duo-review-panel style="margin-top:14px;text-align:left;display:${showLessonReview ? 'grid' : 'none'};grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;">
                ${reviewLog
                  .map(
                    (r, i) => `
                    <div style="padding:12px 14px;border-radius:14px;border:1.5px solid ${r.ok ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'};background:${r.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                      <div style="font-size:11.5px;font-weight:800;color:${r.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">Câu ${i + 1} · ${r.ok ? 'Đúng' : 'Cần ôn'}</div>
                      <div class="hanzi" style="font-size:16px;margin-top:2px;">${escapeHtml(r.title)}</div>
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

    shell.body.querySelector('[data-duo-guest-auth]')?.addEventListener('click', () => {
      openAuthModalWithComplianceGate(settings, {
        onSuccess: () => {
          window.location.hash = '#/path';
        },
      });
    });
    shell.body.querySelector('[data-post-lesson-sync-dismiss]')?.addEventListener('click', () => {
      shell.body.querySelector('[data-post-lesson-safari-sync]')?.remove();
    });

    const diagHost = shell.body.querySelector<HTMLElement>('[data-yl145-diagnostic-summary]');
    if (diagHost) {
      const historical = await listAttemptEventsForScope({ lang: 'zh' }).catch(() => [] as AttemptLogRecord[]);
      const summary = buildSessionDiagnosticSummary(sessionAttemptEvents, historical);
      mountSessionDiagnosticSummary(diagHost, {
        summary,
        taughtZhWords: taughtZhPoolForDrill.length > 0 ? taughtZhPoolForDrill : lessonWords,
        isPreschool,
      });
    }

    const freeProdHost = shell.body.querySelector<HTMLElement>('[data-yl153-free-prod-host]');
    if (freeProdHost && opts.mode === 'unit' && !isPreschool && lessonWords.length > 0) {
      const targetW = lessonWords[0];
      const fpPrompt = buildFreeProductionPromptFromWord({
        id: `zh-fp-${targetW.id}`,
        lang: 'zh',
        targetWord: targetW.hanzi,
        targetPinyinOrReading: targetW.pinyin,
        grammarId: topicGrammar ? `zh-t${topicId}-grammar` : undefined,
        grammarMustMatchRe: topicGrammar?.grammarMustMatchRe,
        promptVi: topicGrammar?.productionPromptVi,
        forbiddenExampleSentences: [
          ...(targetW.examples ?? []).map((e) => e.hanzi),
          ...(topicGrammar?.examples ?? []).map((e) => e.hanzi),
        ],
      });
      const freshCompletedNodeKeys = getDuoCompletedNodeKeys();
      const isEarlyBeginnerFp =
        stageId === 1 &&
        (settings.startingLevel ?? 1) <= 1 &&
        ((topicId === 1 && lessonIndex <= 2) || freshCompletedNodeKeys.length < 2);
      const chipPool = (taughtZhPoolForDrill.length > 0 ? taughtZhPoolForDrill : lessonWords).slice(0, 8);
      cleanupFreeProdCard?.();
      cleanupFreeProdCard = mountFreeProductionCard(freeProdHost, {
        prompt: fpPrompt,
        itemIdForSrs: targetW.id,
        ageBand,
        grammarTitle: topicGrammar?.title,
        grammarFormula: topicGrammar?.formula,
        requireGrammarCompleteButton: Boolean(topicGrammar),
        suggestedChips: chipPool.map((w) => ({ text: w.hanzi, sub: w.pinyin })),
        collapsedBeginnerMode: isEarlyBeginnerFp,
      });
    }

    shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        speakVietnamesePrompt(btn.dataset.kidsSpeakPrompt ?? 'Hoan hô! Bé giỏi quá!');
      });
    });

    // Lỗi 126: Đóng/mở bảng Xem lại tại chỗ — KHÔNG gọi lại renderSummary() làm mất bài tự tạo câu vừa hoàn thành!
    shell.body.querySelector<HTMLButtonElement>('[data-duo-toggle-review]')?.addEventListener('click', (ev) => {
      showLessonReview = !showLessonReview;
      const btn = ev.currentTarget as HTMLButtonElement | null;
      if (btn) {
        btn.textContent = showLessonReview ? 'Ẩn bảng xem lại' : `Xem lại (${reviewLog.length}/${queue.length} câu đã làm)`;
      }
      const panel = shell.body.querySelector<HTMLElement>('[data-duo-review-panel]');
      if (panel) panel.style.display = showLessonReview ? 'grid' : 'none';
    });
  };

  const render = () => {
    if (sessionRestReached) {
      document.querySelector('.feedback-bar')?.remove();
      shell.setProgress(100, 'Nghỉ ngơi');
      shell.body.innerHTML = renderSessionRestScreenHtml({
        ageBand,
        limitMinutes: sessionTracker.limitMinutes,
        answeredCount: attemptCount,
        savedXp: sessionRestSavedXp,
        streak: sessionRestStreak,
        backHref: '#/path',
      });
      shell.body.querySelector('[data-intro-enable-py]')?.addEventListener('click', () => {
        settings.pinyinMode = 'all';
        userManuallyDisabledPinyin = false;
        userPinnedPinyin = true;
        showPinyin = true;
        void saveSettings({ pinyinMode: 'all' });
        render();
      });
      shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
        applyPendingDuoDraft();
      });
      shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
        pendingDraft = null;
        clearSessionDraft(draftRouteKey);
        render();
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

    // BẬC 0 (P0 BẬC THANG NGƯỜI MỚI): THẺ GIỚI THIỆU TỪ MỚI (KHỚP 1-1 TOÀN BỘ 100% TỪ TRONG BÀI — KHÔNG CẮT SÓT TỪ NÀO!)
    if (showPlacementIntro) {
      shell.setProgress(6, 'Xếp cấp');
      shell.body.innerHTML = `
        <section class="clay-card" data-placement-intro style="padding:28px 24px;max-width:560px;margin:16px auto 0;text-align:center;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Kiểm tra xếp cấp · Tiếng Trung</span></div>
          <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Xác định điểm bắt đầu phù hợp (~3 phút)</h1>
          <p style="margin:0 0 14px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
            Bài xếp cấp gồm <strong>${queue.length} câu ngắn</strong> tăng dần độ khó để mở thẳng chặng phù hợp trình độ hiện tại của bạn. Nếu làm chưa xong và thoát ra, tiến độ cũ trên lộ trình vẫn được giữ nguyên.
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-placement-start>Bắt đầu xếp cấp →</button>
            <a href="#/path" class="btn btn-soft">← Về Lộ trình</a>
          </div>
        </section>
      `;
      shell.body.querySelector('[data-placement-start]')?.addEventListener('click', () => {
        showPlacementIntro = false;
        render();
      });
      return;
    }

    if (showGrammarIntro) {
      const introWords = lessonWords.slice(0, isPreschool ? 3 : 6);
      const introIdSet = new Set(introWords.map((w) => w.id));
      const reviewIntroMap = new Map<string, WordItem>();
      if (!isPreschool) {
        for (const qItem of queue) {
          if (qItem.sourceWord && !introIdSet.has(qItem.sourceWord.id) && !reviewIntroMap.has(qItem.sourceWord.id)) {
            reviewIntroMap.set(qItem.sourceWord.id, qItem.sourceWord);
          }
          if (qItem.pairs) {
            for (const pr of qItem.pairs) {
              if (!introIdSet.has(pr.id) && !reviewIntroMap.has(pr.id)) {
                const found = stageWordById.get(pr.id) ?? taughtZhPoolForDrill.find((w) => w.id === pr.id);
                if (found) reviewIntroMap.set(found.id, found);
              }
            }
          }
        }
      }
      const reviewIntroWords = Array.from(reviewIntroMap.values());
      const morphemeLookup = new Map<string, { pinyin?: string; meaningVi?: string; hanViet?: string }>();
      const taughtSingleChars = new Set<string>();
      for (const sw of [...stageWordById.values(), ...taughtZhPoolForDrill, ...introWords]) {
        if (sw.hanzi.length === 1 && !morphemeLookup.has(sw.hanzi)) {
          morphemeLookup.set(sw.hanzi, { pinyin: sw.pinyin, meaningVi: sw.meaningVi, hanViet: sw.hanViet });
        }
      }
      for (const tw of taughtZhPoolForDrill) {
        if (tw.hanzi.length === 1) taughtSingleChars.add(tw.hanzi);
      }
      const isSingleCharLesson = introWords.length > 0 && introWords.every((w) => w.hanzi.length === 1);
      const introAudioInstruction = 'Bé chạm từng hình để nghe từ mới nhé!';
      shell.setProgress(4, 'Từ mới');
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:26px 24px;max-width:660px;margin:12px auto 0;">
          ${
            pendingDraft
              ? renderSessionDraftBannerHtml({
                  summaryVi: `Phát hiện bài học đang làm dở (câu ${Math.min(pendingDraft.currentIdx + 1, Math.max(pendingDraft.totalQuestions, queue.length))}/${Math.max(pendingDraft.totalQuestions, queue.length)})`,
                  detailVi: `Đã trả lời ${pendingDraft.stats.attemptCount} câu (${pendingDraft.stats.correctCount} đúng) — tiến độ được tự động giữ lại.`,
                })
              : ''
          }
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <span class="yw-room-pill is-sky">${isPreschool ? 'Nghe & Chạm hình (4–6 tuổi)' : isSingleCharLesson ? 'Bậc 1 · Chữ đơn 1 chữ' : 'Làm quen từ mới · Chạm để nghe'}</span>
            <span style="font-size:13px;font-weight:700;color:var(--ac-muted);">${escapeHtml(subtitleLabel)}</span>
          </div>
          ${
            isPreschool
              ? `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
                  <button type="button" class="btn btn-listen" data-kids-speak-prompt="${escapeHtml(introAudioInstruction)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">
                    ${UI_SVG.speaker} Nghe hướng dẫn
                  </button>
                  <div style="font-size:15px;font-weight:700;color:var(--ac-ink);flex:1;min-width:180px;">${escapeHtml(introAudioInstruction)}</div>
                </div>`
              : `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                   <h2 style="margin:0;font-size:21px;font-weight:800;color:var(--ac-ink);">Từ vựng trong bài (${introWords.length} từ)</h2>
                   <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                     <button type="button" class="btn btn-sm btn-listen" data-intro-play-all>${UI_SVG.speaker} Nghe lượt ${introWords.length} từ</button>
                     ${userManuallyDisabledPinyin ? `<button type="button" class="btn btn-sm btn-soft" data-intro-enable-py>Hiện Pinyin</button>` : ''}
                   </div>
                 </div>
                 <div style="font-size:13.5px;color:var(--ac-muted);margin-bottom:12px;">
                   ${escapeHtml(
                     adaptInstructionForAgeBand(
                       isSingleCharLesson
                         ? 'Học chắc toàn bộ chữ đơn 1 âm tiết ở Bậc 1 trước — xong Bậc 1 bạn sẽ ghép lên từ 2 chữ và 3 chữ!'
                         : userManuallyDisabledPinyin
                           ? 'Xem mặt chữ và cách ghép từng chữ rồi chạm từng thẻ để nghe phát âm chuẩn (đang tắt Pinyin — bấm "Hiện Pinyin" ở trên để bật lại):'
                           : 'Xem mặt chữ, Pinyin và cách ghép từng chữ rồi chạm từng thẻ để nghe phát âm chuẩn:',
                       ageBand,
                     ),
                   )}
                 </div>`
          }
          ${
            !isPreschool && topicId === 1 && lessonIndex === 1
              ? `<div style="padding:11px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:700;">Chưa rõ cách ghép Pinyin hay 5 thanh điệu (4 thanh có dấu + thanh nhẹ)?</div>
                  <a href="#/duo/foundation/1" class="btn btn-sm btn-soft" style="white-space:nowrap;">Học Chặng 0 Pinyin →</a>
                </div>`
              : ''
          }
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${isPreschool ? '185px' : '210px'},1fr));gap:12px;margin-bottom:14px;">
            ${introWords
              .map(
                (w, idx) =>
                  isPreschool
                    ? `<button type="button" class="yw-match-card kids-option-card ${activeIntroWordIdx === idx ? 'is-selected' : ''}" data-intro-word="${idx}" aria-pressed="${activeIntroWordIdx === idx ? 'true' : 'false'}" ${activeIntroWordIdx === idx ? 'data-vocab-active="1"' : ''} style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;padding:14px 12px;position:relative;">
                        <span data-card-speaker aria-hidden="true" style="position:absolute;top:8px;right:8px;width:24px;height:24px;border-radius:999px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;">${UI_SVG.speaker}</span>
                        ${renderVisualCueTileHtml(w.meaningVi, w.hanzi, 60)}
                        <span class="hanzi" style="font-size:26px;">${escapeHtml(formatHanziForDisplay(w.hanzi))}</span>
                        ${!userManuallyDisabledPinyin ? `<span class="pinyin" style="font-size:13px;">${colorizeTonePinyin(w.pinyin)}</span>` : ''}
                        <span style="font-size:12.5px;color:var(--ac-muted);font-weight:700;">${escapeHtml(w.meaningVi)}</span>
                      </button>`
                    : `<button type="button" class="yw-match-card ${activeIntroWordIdx === idx ? 'is-selected' : ''}" data-intro-word="${idx}" aria-pressed="${activeIntroWordIdx === idx ? 'true' : 'false'}" ${activeIntroWordIdx === idx ? 'data-vocab-active="1"' : ''} style="min-height:86px;padding:11px 13px;text-align:left;align-items:flex-start;">
                        <div style="display:flex;align-items:center;gap:10px;width:100%;">
                          ${renderConceptVisualBadgeHtml(w.meaningVi, w.hanzi, 40, w.partOfSpeech ?? '')}
                          <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                            ${!userManuallyDisabledPinyin ? `<span class="pinyin" style="font-size:13.5px;">${colorizeTonePinyin(w.pinyin)}</span>` : ''}
                            <span class="hanzi" style="font-size:25px;">${escapeHtml(formatHanziForDisplay(w.hanzi))}</span>
                          </div>
                          <span data-card-speaker aria-hidden="true" style="width:26px;height:26px;border-radius:999px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;flex:none;">${UI_SVG.speaker}</span>
                        </div>
                        <span style="font-size:13px;color:var(--ac-ink-2);font-weight:700;">${escapeHtml(w.meaningVi)}</span>
                        ${
                          w.hanzi.length >= 2
                            ? (() => {
                                const chips = buildMorphemeBreakdown(w.hanzi, morphemeLookup, taughtSingleChars, w.literalVi);
                                if (chips.length < 2) return '';
                                return `<div data-intro-morphemes style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;">
                                  ${chips
                                    .map(
                                      (c) =>
                                        `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:7px;font-size:11px;font-weight:700;background:${c.isTaughtSingle ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};border:1px solid ${c.isTaughtSingle ? 'var(--ac-brand)' : 'var(--ac-border)'};color:${c.isTaughtSingle ? 'var(--ac-brand-text)' : 'var(--ac-ink-2)'};"><span class="hanzi" style="font-size:12.5px;">${escapeHtml(formatHanziForDisplay(c.char))}</span><span>${escapeHtml(c.meaningVi)}</span></span>`,
                                    )
                                    .join('')}
                                </div>`;
                              })()
                            : ''
                        }
                        ${w.hanzi.length >= 2 && w.literalVi ? `<span style="font-size:11.5px;color:var(--ac-warn);font-weight:600;margin-top:3px;">${escapeHtml(formatHanziForDisplay(w.literalVi))}</span>` : ''}
                      </button>`,
              )
              .join('')}
          </div>
          ${introWordNotice ? `<div data-vocab-status role="status" style="margin-bottom:14px;padding:8px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:700;">${escapeHtml(introWordNotice)}</div>` : ''}
          ${
            !isPreschool && reviewIntroWords.length > 0
              ? `<div data-intro-review-strip style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;">
                  <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:8px;">Ôn kèm từ bài trước (${reviewIntroWords.length} từ đã học — chạm để nghe lại)</div>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    ${reviewIntroWords
                      .map(
                        (rw, rIdx) => `<button type="button" class="btn btn-sm btn-soft" data-intro-review-word="${rIdx}" style="display:inline-flex;align-items:center;gap:6px;">
                          <span class="hanzi" style="font-size:16px;font-weight:800;">${escapeHtml(formatHanziForDisplay(rw.hanzi))}</span>
                          ${!userManuallyDisabledPinyin && rw.pinyin ? `<span class="pinyin" style="font-size:12px;">${colorizeTonePinyin(rw.pinyin)}</span>` : ''}
                          <span style="font-size:12px;color:var(--ac-muted);">· ${escapeHtml(rw.meaningVi)}</span>
                        </button>`,
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
          ${
            !isPreschool && lessonIndex === 1 && topicGrammar && learnerLevel >= 2
              ? (() => {
                  const adaptedGTitle = adaptExplanationForAgeBand(topicGrammar.title, ageBand);
                  const adaptedGExplain = adaptExplanationForAgeBand(topicGrammar.explainVi, ageBand);
                  return `<div style="padding:14px 16px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:18px;">
                  <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep);text-transform:uppercase;margin-bottom:4px;">${isChildProfile ? 'Mẹo nói câu hay' : 'Ghi chú ngữ pháp nhanh'}</div>
                  <div style="font-weight:800;font-size:16px;color:var(--ac-ink);margin-bottom:6px;">${escapeHtml(adaptedGTitle.simpleVi)}</div>
                  <div style="padding:8px 12px;border-radius:10px;background:var(--ac-sky-soft);font-weight:800;font-size:14px;color:var(--ac-sky-deep);margin-bottom:8px;">${escapeHtml(topicGrammar.formula)}</div>
                  <div style="font-size:14px;line-height:1.55;color:var(--ac-ink-2);">${escapeHtml(adaptedGExplain.simpleVi)}</div>
                  ${renderLearnMoreDetailsHtml(adaptedGExplain.deeperVi, ageBand, escapeHtml)}
                  ${(() => {
                    const taughtIntroChars = new Set<string>();
                    for (const tw of [...taughtZhPoolForDrill, ...introWords]) {
                      for (const ch of Array.from(tw.hanzi.replace(/[^\u4e00-\u9fff]/g, ''))) taughtIntroChars.add(ch);
                    }
                    const safeGrammarEx = (topicGrammar.examples ?? []).find((ex) => {
                      const cs = Array.from((ex.hanzi ?? '').replace(/[^\u4e00-\u9fff]/g, ''));
                      return cs.length > 0 && cs.every((c) => taughtIntroChars.has(c));
                    });
                    return safeGrammarEx
                      ? `<div style="margin-top:10px;padding:10px 12px;border-radius:11px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
                          ${!userManuallyDisabledPinyin ? `<div class="pinyin" style="font-size:14px;">${colorizeTonePinyin(safeGrammarEx.pinyin)}</div>` : ''}
                          <div class="hanzi" style="font-size:22px;margin:2px 0;">${escapeHtml(formatHanziForDisplay(safeGrammarEx.hanzi))}</div>
                          <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(safeGrammarEx.vi)}</div>
                        </div>`
                      : '';
                  })()}
                </div>`;
                })()
              : ''
          }
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="btn btn-comm" data-start-after-grammar style="width:100%;${isPreschool ? `min-height:${PRESCHOOL_TOUCH_MIN_PX}px;font-size:18px;` : ''}">${isPreschool ? `Bắt đầu chơi & nghe (${introWords.length} từ) →` : reviewIntroWords.length > 0 ? `Bắt đầu luyện tập (${introWords.length} từ mới + ${reviewIntroWords.length} từ ôn lại) →` : `Bắt đầu luyện tập (${introWords.length} từ mới) →`}</button>
          </div>
        </section>
      `;
      shell.body.querySelector('[data-intro-enable-py]')?.addEventListener('click', () => {
        settings.pinyinMode = 'all';
        userManuallyDisabledPinyin = false;
        userPinnedPinyin = true;
        showPinyin = true;
        void saveSettings({ pinyinMode: 'all' });
        render();
      });
      shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
        applyPendingDuoDraft();
      });
      shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
        pendingDraft = null;
        clearSessionDraft(draftRouteKey);
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          speakVietnamesePrompt(btn.dataset.kidsSpeakPrompt ?? introAudioInstruction);
        });
      });
      shell.body.querySelector('[data-intro-play-all]')?.addEventListener('click', () => {
        cancelIntroPlayAll();
        introWords.forEach((w, idx) => {
          const tId = window.setTimeout(() => {
            if (disposed || !showGrammarIntro) return;
            activeIntroWordIdx = idx;
            introWordNotice = `Đang nghe (${idx + 1}/${introWords.length}): ${formatHanziForDisplay(w.hanzi)}${!userManuallyDisabledPinyin && w.pinyin ? ` (${w.pinyin})` : ''} — ${w.meaningVi}`;
            render();
            playWordAudio(w.audio, w.hanzi, 0.96);
          }, idx * 1250);
          introPlayAllTimers.push(tId);
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-intro-word]').forEach((b) => {
        b.addEventListener('click', () => {
          cancelIntroPlayAll();
          const idx = Number(b.dataset.introWord);
          const w = introWords[idx];
          if (!w) return;
          activeIntroWordIdx = idx;
          introWordNotice = `Đang nghe: ${formatHanziForDisplay(w.hanzi)}${!userManuallyDisabledPinyin && w.pinyin ? ` (${w.pinyin})` : ''} — ${w.meaningVi}`;
          render();
          playWordAudio(w.audio, w.hanzi, 1);
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-intro-review-word]').forEach((b) => {
        b.addEventListener('click', () => {
          cancelIntroPlayAll();
          const idx = Number(b.dataset.introReviewWord);
          const rw = reviewIntroWords[idx];
          if (!rw) return;
          introWordNotice = `Ôn lại: ${formatHanziForDisplay(rw.hanzi)}${!userManuallyDisabledPinyin && rw.pinyin ? ` (${rw.pinyin})` : ''} — ${rw.meaningVi}`;
          render();
          playWordAudio(rw.audio, rw.hanzi, 1);
        });
      });
      shell.body.querySelector('[data-start-after-grammar]')?.addEventListener('click', () => {
        cancelIntroPlayAll();
        showGrammarIntro = false;
        render();
        const q0 = queue[0];
        if (
          q0 &&
          (q0.audio || q0.hanzi || q0.sentenceHanzi) &&
          (q0.kind === 'listen-hanzi' ||
            q0.kind === 'listen-tap' ||
            q0.kind === 'listen-meaning' ||
            q0.kind === 'tone-pair' ||
            q0.kind === 'tone-identify')
        ) {
          window.setTimeout(() => {
            if (disposed) return;
            playWordAudio(q0.sourceWord?.audio && q0.audio === q0.sourceWord.audio && q0.sentenceHanzi && q0.sentenceHanzi !== q0.sourceWord.hanzi ? undefined : q0.audio, q0.sentenceHanzi ?? q0.hanzi, 1);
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
      minPct: 5,
      maxPct: 98,
    });
    shell.setProgress(progressDisplay.pct, progressDisplay.label);
    const fillEl = root.querySelector<HTMLElement>('[data-focus-fill]');
    if (fillEl) {
      fillEl.style.background = isLegendary
        ? 'var(--ac-purple)'
        : combo >= 4
          ? 'var(--ac-gold)'
          : isComponents
            ? 'var(--ac-sky)'
            : 'var(--ac-brand)';
    }

    const noHeartPenaltyUi =
      !shouldDeductHeartOnWrongAnswer('zh', ageBand) ||
      isChildProfile ||
      agePolicy.disableHeartsPenalty ||
      opts.mode === 'placement' ||
      opts.mode === 'recover-heart';
    const heartsHtml =
      noHeartPenaltyUi
        ? `<span data-no-hearts-penalty style="color:var(--ac-brand-text);font-weight:800;">${isPreschool ? '★ Học vui không phạt' : 'Học thoải mái · Không trừ Tim'}</span>`
        : Array.from({ length: maxHearts }, (_, i) => (i < hearts ? UI_SVG.heartFull : UI_SVG.heartEmpty)).join('');

    const isToneQuiz = q.kind === 'tone-identify' || q.kind === 'tone-pair';
    const resolveEffectiveTogglePy = (targetQ: DuoQuestion): boolean => {
      if (isLegendary) return false;
      if (targetQ.kind === 'tone-identify' || targetQ.kind === 'tone-pair') return false;
      // Chế độ Nghe thuần (`hidePinyinBeforeAnswer`): mặc định Tắt, nhưng bấm nút gạt/phím P áp hiệu lực TỨC THÌ ngay trong câu!
      if (targetQ.hidePinyinBeforeAnswer) {
        return questionPinyinOverride !== null ? questionPinyinOverride : false;
      }
      if (userPinnedPinyin !== null) return userPinnedPinyin;
      if (supportAutoPinyin) return true;
      const hideByNew =
        settings.pinyinMode === 'new' &&
        !targetQ.isNewWord &&
        targetQ.kind !== 'listen-meaning' &&
        targetQ.kind !== 'meaning-to-hanzi';
      return showPinyin && !hideByNew;
    };
    const effectiveTogglePy = resolveEffectiveTogglePy(q);
    // D2: Tôn trọng công tắc Pinyin ở cả trước lẫn sau khi trả lời (kể cả khung phản hồi & tra cứu chạm chữ).
    // Riêng Huyền Thoại luôn ẩn Pinyin đúng như thẻ "Ẩn Pinyin · Huyền Thoại"; xếp lớp/thanh điệu tự mở sau khi chấm.
    const effectiveShowPy = isLegendary
      ? false
      : isPlacement
        ? Boolean(feedback || !q.hidePinyinBeforeAnswer)
        : isToneQuiz
          ? Boolean(feedback)
          : effectiveTogglePy;
    const isDeafMode = getAccessibilityPrefs().deafFriendlyMode;
    const isBlindListenQuestion =
      (q.kind === 'listen-meaning' || q.kind === 'listen-hanzi' || q.kind === 'listen-tap') &&
      (Boolean(q.hidePinyinBeforeAnswer) || isPreschool || isLegendary);
    const isBlindListenActive =
      isBlindListenQuestion &&
      !feedback &&
      !isDeafMode &&
      (isLegendary || isPreschool || questionPinyinOverride !== true);
    const retryBanner = q.isRetry
      ? `<div style="padding:10px 14px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.4);font-size:13.5px;font-weight:700;color:var(--ac-gold-deep);margin-bottom:14px;">Ôn lại câu vừa nhầm — hoàn thành đúng để ghi nhớ chắc chắn.</div>`
      : '';

    let bodyHtml = '';

    if (q.kind === 'listen-meaning') {
      const py = q.pinyin || (q.hanzi ? pinyinForHanzi(q.hanzi) : '');
      const isBlindListen = isBlindListenActive;
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:16px 0 22px;">
          <div style="display:flex;flex-direction:column;gap:12px;flex:1;min-width:220px;">
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-listen" data-duo-play="1" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;font-size:17px;"` : ''}>${UI_SVG.speaker} Nghe mẫu</button>
              <button type="button" class="btn btn-soft" data-duo-play="0.72" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>${UI_SVG.slow} Nghe chậm</button>
            </div>
            ${
              isBlindListen
                ? `<div class="yw-transcript-box" data-blind-listen-notice style="align-self:flex-start;font-size:14px;font-weight:700;color:var(--ac-muted);">
                    ${isPreschool ? 'Bấm loa để nghe rồi chạm đúng hình nhé!' : 'Chế độ Nghe mù — nghe kỹ âm thanh rồi chọn nghĩa đúng bên dưới (chữ, Pinyin và giải thích sẽ hiện sau khi trả lời).'}
                  </div>`
                : q.hanzi
                  ? `<div class="yw-transcript-box" style="align-self:flex-start;">
                      ${effectiveShowPy && py ? `<div class="pinyin" style="font-size:17.5px;">${colorizeTonePinyin(py)}</div>` : ''}
                      ${renderPeekableSentence(q.hanzi, 38)}
                      ${!isPreschool && q.isNewWord && q.sourceWord?.literalVi ? `<div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(formatHanziForDisplay(q.sourceWord.literalVi))}</div>` : ''}
                    </div>`
                  : ''
            }
            ${isBlindListen ? '' : renderPeekPopoverHtml(effectiveShowPy, q)}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${isPreschool ? '180px' : '220px'},1fr));gap:12px;">
          ${(() => {
            const opts = q.options ?? [];
            const showChildBadges =
              !isPreschool &&
              ageBand === '7-11' &&
              areOptionVisualsDistinct(
                opts.map((o) => {
                  const wMatch = stageWordById.get(o.value);
                  return { meaningVi: o.label, target: wMatch?.hanzi ?? o.sub ?? '' };
                }),
              );
            return opts
              .map((opt) => {
                const isRight = feedback && opt.value === q.answer;
                const wMatch = stageWordById.get(opt.value);
                const optTarget = wMatch?.hanzi ?? opt.sub ?? '';
                return `
                  <button type="button" class="yw-match-card ${isPreschool ? 'kids-option-card' : ''} ${isRight ? 'is-correct' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${feedback ? 'disabled' : ''}>
                    ${isPreschool ? renderVisualCueTileHtml(opt.label, optTarget, 60) : showChildBadges ? renderConceptVisualBadgeHtml(opt.label, optTarget, 36, wMatch?.partOfSpeech ?? '') : ''}
                    <span style="font-size:${isPreschool ? '14px' : '16px'};${isPreschool ? 'color:var(--ac-muted);font-weight:700;' : ''}">${escapeHtml(opt.label)}</span>
                  </button>
                `;
              })
              .join('');
          })()}
        </div>
        ${!feedback && !isPreschool ? `<div style="margin-top:14px;text-align:right;"><button type="button" class="btn btn-sm btn-soft" data-duo-cant-listen>Hiện không nghe được (bỏ qua)</button></div>` : ''}
      `;
    } else if (q.kind === 'meaning-to-hanzi') {
      bodyHtml = `
        <div style="padding:22px 24px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:16px 0 22px;text-align:center;">
          <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Nghĩa tiếng Việt</div>
          <div style="font-size:26px;font-weight:800;color:var(--ac-ink);">“${escapeHtml(q.meaningVi ?? '')}”</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;">
          ${(q.options ?? [])
            .map((opt) => {
              const isRight = feedback && opt.value === q.answer;
              const optPy = opt.sub || stageWordIndex.get(opt.label)?.pinyin || pinyinForHanzi(opt.label);
              return `
                <button type="button" class="yw-match-card ${isRight ? 'is-correct' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                  <span class="hanzi" style="font-size:32px;">${escapeHtml(formatHanziForDisplay(opt.label))}</span>
                  ${effectiveShowPy && optPy ? `<span class="pinyin" data-tile-phonetic style="font-size:14.5px;">${colorizeTonePinyin(optPy)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (q.kind === 'listen-hanzi') {
      bodyHtml = `
        <div style="padding:20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:16px 0 22px;">
          <div style="font-size:14px;font-weight:600;color:var(--ac-muted);margin-bottom:12px;">${isPreschool ? 'Bấm loa để nghe rồi chạm vào thẻ đúng nhé!' : effectiveShowPy ? 'Nghe kỹ âm thanh rồi chọn đúng từ tương ứng bên dưới.' : 'Nghe kỹ âm thanh — Pinyin được ẩn để luyện nhận diện mặt chữ Hán thật.'}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-listen" data-duo-play="1" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;font-size:17px;"` : ''}>${UI_SVG.speaker} Nghe âm thanh</button>
            <button type="button" class="btn btn-soft" data-duo-play="0.72" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''}>${UI_SVG.slow} Nghe chậm</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;">
          ${(() => {
            const opts = q.options ?? [];
            const showChildBadges =
              !isPreschool &&
              ageBand === '7-11' &&
              areOptionVisualsDistinct(
                opts.map((o) => ({ meaningVi: stageWordIndex.get(o.label)?.meaningVi ?? o.label, target: o.label })),
              );
            return opts
              .map((opt) => {
                const isRight = feedback && opt.value === q.answer;
                const matchW = stageWordIndex.get(opt.label);
                const optPy = opt.sub || matchW?.pinyin || pinyinForHanzi(opt.label);
                return `
                  <button type="button" class="yw-match-card ${isPreschool ? 'kids-option-card' : ''} ${isRight ? 'is-correct' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${feedback ? 'disabled' : ''}>
                    ${isPreschool ? renderVisualCueTileHtml(matchW?.meaningVi ?? opt.label, opt.label, 54) : showChildBadges ? renderConceptVisualBadgeHtml(matchW?.meaningVi ?? opt.label, opt.label, 34, matchW?.partOfSpeech ?? '') : ''}
                    <span class="hanzi" style="font-size:34px;">${escapeHtml(formatHanziForDisplay(opt.label))}</span>
                    ${effectiveShowPy && optPy ? `<span class="pinyin" data-tile-phonetic style="font-size:14.5px;">${colorizeTonePinyin(optPy)}</span>` : ''}
                  </button>
                `;
              })
              .join('');
          })()}
        </div>
        ${!feedback && !isPreschool ? `<div style="margin-top:14px;text-align:right;"><button type="button" class="btn btn-sm btn-soft" data-duo-cant-listen>Hiện không nghe được (bỏ qua)</button></div>` : ''}
      `;
    } else if (q.kind === 'listen-tap') {
      // GỐC 3: Câu nghe xếp thẻ luôn ẩn nghĩa gợi ý trước khi trả lời (trừ chế độ hỗ trợ nghe kém) để không lộ đáp án
      const hideListenTapMeaning = !feedback && !isDeafMode;
      bodyHtml = `
        <div style="padding:18px 20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:16px 0 20px;">
          ${
            hideListenTapMeaning
              ? `<div data-blind-listen-notice style="font-size:14px;font-weight:700;color:var(--ac-muted);margin-bottom:10px;">Chế độ Nghe mù — nghe kỹ cả câu rồi xếp thẻ theo đúng thứ tự (nghĩa tiếng Việt sẽ hiện sau khi trả lời).</div>`
              : `<div style="font-size:14px;font-weight:600;color:var(--ac-muted);margin-bottom:10px;">Nghĩa gợi ý: “${escapeHtml(q.sentenceVi ?? '')}”</div>`
          }
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-listen" data-duo-play="1">${UI_SVG.speaker} Nghe cả câu</button>
            <button type="button" class="btn btn-soft" data-duo-play="0.72">${UI_SVG.slow} Đọc chậm</button>
          </div>
        </div>
        ${renderWordBankBlock(true)}
      `;
    } else if (q.kind === 'translate-zh-vi') {
      const py = q.sentencePinyin || (q.sentenceHanzi ? pinyinForHanzi(q.sentenceHanzi) : '');
      bodyHtml = `
        <div style="margin:14px 0 18px;">
          <div class="yw-transcript-box" style="width:100%;box-sizing:border-box;">
            ${effectiveShowPy && py ? `<div class="pinyin" style="font-size:17px;">${colorizeTonePinyin(py)}</div>` : ''}
            ${renderPeekableSentence(q.sentenceHanzi ?? '', 32)}
            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Chạm từng từ gạch chấm để tra Pinyin & nghĩa nhanh</div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-duo-play="1">${UI_SVG.speaker} Nghe chuẩn</button>
              <button type="button" class="btn btn-sm btn-soft" data-duo-play="0.72">${UI_SVG.slow} Đọc chậm</button>
            </div>
          </div>
          ${renderPeekPopoverHtml(effectiveShowPy, q)}
        </div>
        ${renderWordBankBlock(false)}
      `;
    } else if (q.kind === 'word-bank') {
      bodyHtml = `
        <div style="padding:18px 20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 18px;">
          <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Dịch sang tiếng Trung</div>
          <div style="font-size:20px;font-weight:800;color:var(--ac-ink);">“${escapeHtml(q.sentenceVi ?? '')}”</div>
          ${feedback ? `<button type="button" class="btn btn-sm btn-soft" data-duo-play="1" style="margin-top:10px;">${UI_SVG.speaker} Nghe câu đáp án</button>` : ''}
        </div>
        ${renderWordBankBlock(true)}
      `;
    } else if (q.kind === 'match-pairs') {
      bodyHtml = `
        ${
          mpWrongFeedback
            ? `<div data-mp-wrong-feedback role="status" style="margin-bottom:10px;padding:9px 12px;border-radius:11px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;">${escapeHtml(mpWrongFeedback)}</div>`
            : ''
        }
        <div class="yw-match-grid">
          <div class="yw-match-col">
            ${mpLeftOrder
              .map((item) => {
                const matched = mpMatchedIds.has(item.id);
                const selected = mpSelectedLeft === item.id;
                const wrong = mpWrongPair?.left === item.id;
                const cls = matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : '';
                const itemPy = item.pinyin || stageWordIndex.get(item.hanzi)?.pinyin || pinyinForHanzi(item.hanzi);
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mp-left="${escapeHtml(item.id)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${matched || feedback ? 'disabled' : ''}>
                    <span class="hanzi" style="font-size:23px;">${escapeHtml(formatHanziForDisplay(item.hanzi))}</span>
                    ${effectiveShowPy && itemPy ? `<span class="pinyin" data-tile-phonetic style="font-size:13px;">${colorizeTonePinyin(itemPy)}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="yw-match-col">
            ${mpRightOrder
              .map((item) => {
                const matched = mpMatchedIds.has(item.id);
                const selected = mpSelectedRight === item.id;
                const wrong = mpWrongPair?.right === item.id;
                const cls = matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : '';
                return `
                  <button type="button" class="yw-match-card ${isPreschool ? 'kids-option-card' : ''} ${cls}" data-mp-right="${escapeHtml(item.id)}" ${isPreschool ? `style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;"` : ''} ${matched || feedback ? 'disabled' : ''}>
                    ${isPreschool ? renderVisualCueTileHtml(item.vi, mpLeftOrder.find((l) => l.id === item.id)?.hanzi ?? '', 48) : ''}
                    <span style="font-size:${isPreschool ? '13px' : '15.5px'};">${escapeHtml(item.vi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    } else if (q.kind === 'tone-identify' || q.kind === 'tone-pair') {
      const py = q.pinyin || '';
      // D-07: Đường cao độ (pitch contour) là tín hiệu thị giác chính; tắt tô màu thanh trước khi trả lời để tránh dư thừa / rò đáp án
      bodyHtml = `
        <div data-tone-contour-legend style="padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin:0 0 12px;font-size:12.5px;color:var(--ac-ink-2);display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <strong style="color:var(--ac-ink);">Đường cao độ 5 bậc:</strong>
          <span>${renderToneContourSvg('55', { width: 28, height: 18 })} T1 ngang</span>
          <span>· ${renderToneContourSvg('35', { width: 28, height: 18 })} T2 lên</span>
          <span>· ${renderToneContourSvg('214', { width: 28, height: 18 })} T3 võng</span>
          <span>· ${renderToneContourSvg('51', { width: 28, height: 18 })} T4 rơi</span>
          <span>· ${renderToneContourSvg('dot', { width: 28, height: 18 })} Nhẹ</span>
        </div>
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:12px 0 18px;">
          <div class="yw-transcript-box" style="flex:1;min-width:220px;">
            ${feedback && py ? `<div class="pinyin" style="font-size:16px;">${escapeHtml(py)}</div>` : `<div style="font-size:13px;font-weight:700;color:var(--ac-muted);">${escapeHtml(adaptInstructionForAgeBand('Nghe kỹ đường cao độ thanh điệu', ageBand))}</div>`}
            <div class="hanzi" lang="zh-Hans" style="font-size:32px;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(q.hanzi ?? ''))}</div>
            <div style="font-size:14px;color:var(--ac-muted);">${escapeHtml(q.meaningVi ?? '')}</div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-duo-play="1">${UI_SVG.speaker} Nghe thanh điệu</button>
              <button type="button" class="btn btn-sm btn-soft" data-duo-play="0.72">${UI_SVG.slow} Nghe chậm</button>
            </div>
          </div>
        </div>
        <div class="yw-tone-grid">
          ${(q.options ?? [])
            .map((opt) => {
              const contourHtml =
                q.kind === 'tone-pair'
                  ? renderTonePairContourSvg(opt.value, { showColor: false })
                  : renderToneContourSvg(toneDigitToContourShape((Number(opt.value) || 5) as 1 | 2 | 3 | 4 | 5), {
                      width: 48,
                      height: 32,
                      showColor: false,
                    });
              return `
              <button type="button" class="yw-tone-card ${feedback && opt.value === q.answer ? 'is-selected' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                ${contourHtml}
                <strong style="font-size:15px;">${escapeHtml(opt.label)}</strong>
                ${q.kind === 'tone-identify' ? `<span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(opt.sub ?? '')}</span>` : ''}
              </button>
            `;
            })
            .join('')}
        </div>
      `;
    } else if (q.kind === 'radical-build' && q.radicalChallenge) {
      const rc = q.radicalChallenge;
      const rcPy = rc.pinyin || pinyinForHanzi(rc.char) || '';
      const isTopBottom = rc.structureOp === '⿱';
      bodyHtml = `
        <div style="padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin:0 0 12px;font-size:12.5px;color:var(--ac-ink-2);font-weight:600;">
          ${
            isChildProfile
              ? `Phần gợi nghĩa giúp nhận diện họ chữ (ví dụ: <span class="hanzi">氵</span> liên quan tới nước, <span class="hanzi">亻</span> liên quan tới người, <span class="hanzi">口</span> liên quan tới miệng/lời nói).`
              : `<strong>Cụm bộ thủ trong suốt</strong> (ví dụ: <span class="hanzi">氵</span> liên quan tới nước, <span class="hanzi">亻</span> liên quan tới người, <span class="hanzi">口</span> liên quan tới miệng/lời nói).`
          }
        </div>
        ${(() => {
          const rcFamilyExamples = (rc as { familyExamples?: Array<{ char: string; pinyin: string; meaningVi: string }> }).familyExamples;
          return rcFamilyExamples && rcFamilyExamples.length > 0
            ? `<div data-duo-radical-examples style="padding:10px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);margin:0 0 12px;font-size:13px;color:var(--ac-ink);">
                <div style="font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">Xem cụm ví dụ cùng bộ gợi nghĩa “${escapeHtml(rc.radicalMeaningVi)}” trước:</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${rcFamilyExamples
                    .map(
                      (ex) =>
                        `<span style="padding:3px 9px;border-radius:8px;background:var(--ac-surface);border:1px solid var(--ac-border);font-weight:700;"><span class="hanzi">${escapeHtml(formatHanziForDisplay(ex.char))}</span> ${effectiveShowPy ? `(${escapeHtml(ex.pinyin)}) ` : ''}— ${escapeHtml(ex.meaningVi)}</span>`,
                    )
                    .join('')}
                </div>
              </div>`
            : '';
        })()}
        <div style="display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;margin:12px 0 20px;padding:20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);">
          <div style="display:flex;flex-direction:${isTopBottom ? 'column' : 'row'};align-items:center;gap:10px;">
            ${
              rc.radicalPosition === 1
                ? `<div style="width:68px;height:68px;border-radius:16px;border:2px solid var(--ac-border-strong);background:var(--ac-bg-soft);display:flex;align-items:center;justify-content:center;font-size:34px;" class="hanzi">
                    ${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(rc.otherPart)))}
                  </div>
                  <span style="font-size:20px;font-weight:800;color:var(--ac-muted);">+</span>
                  <div style="width:68px;height:68px;border-radius:16px;border:2px dashed var(--ac-brand);background:var(--ac-brand-soft);display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800;color:var(--ac-brand-text);" class="hanzi">
                    ${feedback ? escapeHtml(safeRadicalGlyph(formatHanziForDisplay(rc.radical))) : '?'}
                  </div>`
                : `<div style="width:68px;height:68px;border-radius:16px;border:2px dashed var(--ac-brand);background:var(--ac-brand-soft);display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800;color:var(--ac-brand-text);" class="hanzi">
                    ${feedback ? escapeHtml(safeRadicalGlyph(formatHanziForDisplay(rc.radical))) : '?'}
                  </div>
                  <span style="font-size:20px;font-weight:800;color:var(--ac-muted);">+</span>
                  <div style="width:68px;height:68px;border-radius:16px;border:2px solid var(--ac-border-strong);background:var(--ac-bg-soft);display:flex;align-items:center;justify-content:center;font-size:34px;" class="hanzi">
                    ${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(rc.otherPart)))}
                  </div>`
            }
          </div>
          <span style="font-size:22px;font-weight:800;color:var(--ac-muted);">=</span>
          <div style="text-align:center;padding:12px 20px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
            <div style="font-size:12px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(rc.structureVi)}</div>
            <div class="hanzi" style="font-size:38px;margin:2px 0;">${feedback ? escapeHtml(formatHanziForDisplay(rc.char)) : '？'}</div>
            ${effectiveShowPy && rcPy ? `<div class="pinyin" style="font-size:15px;">${colorizeTonePinyin(rcPy)}</div>` : ''}
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(rc.meaningVi)}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;">
          ${(q.options ?? [])
            .map(
              (opt) => `
              <button type="button" class="yw-match-card ${feedback && opt.value === q.answer ? 'is-correct' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                <span class="hanzi" style="font-size:32px;">${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(opt.label)))}</span>
                <span style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(opt.sub ?? '')}</span>
              </button>
            `,
            )
            .join('')}
        </div>
      `;
    } else if (q.kind === 'cloze-blank') {
      const clozePy = q.pinyin || (q.hanzi ? pinyinForHanzi(q.hanzi.replace(/[＿_]+/g, ' ')) : '');
      bodyHtml = `
        <div style="padding:20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 20px;">
          ${effectiveShowPy && clozePy ? `<div class="pinyin" style="font-size:16.5px;margin-bottom:4px;">${colorizeTonePinyin(clozePy)}</div>` : ''}
          <div class="hanzi" style="font-size:32px;margin-bottom:8px;">${escapeHtml(formatHanziForDisplay(q.hanzi ?? ''))}</div>
          ${feedback && q.sentenceVi ? `<div style="font-size:15px;color:var(--ac-muted);font-weight:600;">Nghĩa: ${escapeHtml(q.sentenceVi)}</div>` : ''}
          ${feedback && (q.audio || q.sentenceHanzi) ? `<button type="button" class="btn btn-sm btn-listen" data-duo-play="1" style="margin-top:10px;">${UI_SVG.speaker} Nghe câu mẫu</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px;">
          ${(q.options ?? [])
            .map((opt) => {
              const optPy = opt.sub || stageWordIndex.get(opt.label)?.pinyin || pinyinForHanzi(opt.label);
              return `
              <button type="button" class="yw-match-card ${feedback && opt.value === q.answer ? 'is-correct' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                <span class="hanzi" style="font-size:28px;">${escapeHtml(formatHanziForDisplay(opt.label))}</span>
                ${effectiveShowPy && optPy ? `<span class="pinyin" data-tile-phonetic style="font-size:13.5px;color:var(--ac-muted);">${colorizeTonePinyin(optPy)}</span>` : ''}
              </button>
            `;
            })
            .join('')}
        </div>
      `;
    } else if (q.kind === 'stroke-mini') {
      const strokePy = q.pinyin || (q.hanzi ? stageWordIndex.get(q.hanzi)?.pinyin || pinyinForHanzi(q.hanzi) : '');
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;gap:24px;flex-wrap:wrap;margin:16px 0 18px;padding:22px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);">
          <div data-duo-hw-target class="ac-mizige"></div>
          <div style="max-width:270px;display:flex;flex-direction:column;gap:8px;">
            ${effectiveShowPy && strokePy ? `<div class="pinyin" style="font-size:19px;">${colorizeTonePinyin(strokePy)}</div>` : ''}
            <div style="font-size:16px;font-weight:700;color:var(--ac-ink);">Nghĩa: ${escapeHtml(q.meaningVi ?? '')}</div>
            <div style="font-size:13.5px;color:var(--ac-brand-text);font-weight:700;" data-duo-hw-hint>${escapeHtml(strokeHint)}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-duo-play="1">${UI_SVG.speaker} Nghe âm</button>
              <button type="button" class="btn btn-sm btn-soft" data-duo-hw-animate>Xem nét mẫu</button>
              ${!feedback ? `<button type="button" class="btn btn-sm btn-soft" data-duo-stroke-skip>Bỏ qua viết lúc này</button>` : ''}
            </div>
          </div>
        </div>
      `;
    } else if (q.kind === 'quick-speak') {
      const py = q.pinyin || (q.hanzi ? pinyinForHanzi(q.hanzi) : '');
      const canRec = recorder.supported;
      const micState = !hasAsr && !canRec
        ? 'unsupported'
        : micPermissionDenied
          ? 'denied'
          : isRecording || isListeningAsr || Boolean(recordedUrl) || Boolean(phoneticScore)
            ? 'granted'
            : 'ready';
      const unsupportedReasonVi = !hasAsr && !canRec
        ? 'Trình duyệt hoặc thiết bị hiện tại chưa hỗ trợ micro và nhận dạng giọng nói (hoặc trang chưa mở qua HTTPS). Bạn bấm "Nghe mẫu" rồi tự đọc theo, sau đó bấm "Mình đã tự đọc theo mẫu → Tiếp tục" nhé.'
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
        <div style="margin:14px 0 18px;">
          <div class="yw-transcript-box" style="width:100%;box-sizing:border-box;">
            ${effectiveShowPy && py ? `<div class="pinyin" style="font-size:17px;">${colorizeTonePinyin(py)}</div>` : ''}
            ${renderPeekableSentence(q.hanzi ?? '', 34)}
            <div style="font-size:14.5px;color:var(--ac-muted);">${escapeHtml(q.meaningVi ?? '')}</div>
          </div>
          ${renderPeekPopoverHtml(effectiveShowPy, q)}
        </div>
        ${renderSpeakingMicPanelHtml({
          prefix: 'duo',
          lang: 'zh',
          state: panelState,
          legacyMicState: micState,
          hasAsr,
          canRec,
          isRecording,
          isListeningAsr,
          hasFeedback: Boolean(feedback),
          recordedUrl,
          speakStatus:
            !(micPermissionDenied && !feedback && speakStatusIsErr) || speakStatus.includes('đang chặn quyền micro')
              ? speakStatus
              : '',
          speakStatusIsErr,
          micPermissionDenied,
          unsupportedReasonVi,
          qualityReport: recorder.lastQualityReport,
          phoneticScore,
          attemptCount: speakAttemptCount,
          modelProgressPct,
          liveHeardText,
        })}
      `;
    }

    function renderWordBankBlock(isChineseTiles: boolean): string {
      const tilePhoneticMap = (q as { bankTilePhonetics?: Record<string, string> }).bankTilePhonetics;
      const resolveZhTilePy = (rawText: string): string =>
        tilePhoneticMap?.[rawText] ||
        tilePhoneticMap?.[rawText.trim()] ||
        stageWordIndex.get(rawText.trim())?.pinyin ||
        pinyinForHanzi(rawText) ||
        '';
      return `
        ${
          useKeyboardMode
            ? `<div style="margin-bottom:14px;">
                <textarea data-duo-typed rows="2" placeholder="${isChineseTiles ? 'Nhập câu tiếng Trung giản thể, phồn thể hoặc Pinyin...' : 'Nhập câu dịch tiếng Việt của bạn...'}" style="width:100%;box-sizing:border-box;padding:14px 16px;border-radius:16px;border:2px solid var(--ac-border-strong);font-size:${isChineseTiles ? '20px' : '16px'};font-weight:600;background:var(--ac-surface);color:var(--ac-ink);font-family:var(--ac-font-ui);" ${feedback ? 'disabled' : ''}>${escapeHtml(typedAnswer)}</textarea>
              </div>`
            : `<div style="min-height:72px;padding:12px 14px;border-radius:16px;border:2px dashed var(--ac-border-strong);background:var(--ac-surface);display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:16px;">
                ${
                  wbChosen.length === 0
                    ? `<span style="color:var(--ac-muted);font-size:14px;font-weight:600;">Chạm các thẻ từ bên dưới để xếp thành câu hoàn chỉnh…</span>`
                    : wbChosen
                        .map((t) => {
                          const py = isChineseTiles ? resolveZhTilePy(t.text) : '';
                          return `
                            <button type="button" class="btn btn-soft ${isChineseTiles ? 'yw-hanzi-tile' : ''}" data-wb-remove="${t.idx}" ${feedback ? 'disabled' : ''}>
                              <span class="${isChineseTiles ? 'hanzi' : ''}" style="font-size:${isChineseTiles ? '21px' : '15px'};">${escapeHtml(isChineseTiles ? formatHanziForDisplay(t.text) : t.text)}</span>
                              ${isChineseTiles && effectiveShowPy && py ? `<span class="pinyin" data-tile-phonetic style="font-size:12px;">${colorizeTonePinyin(py)}</span>` : ''}
                            </button>
                          `;
                        })
                        .join('')
                }
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:9px;margin-bottom:16px;">
                ${wbPool
                  .map((t) => {
                    const py = isChineseTiles ? resolveZhTilePy(t.text) : '';
                    return `
                      <button type="button" class="btn btn-soft ${isChineseTiles ? 'yw-hanzi-tile' : ''}" data-wb-pick="${t.idx}" ${feedback ? 'disabled' : ''}>
                        <span class="${isChineseTiles ? 'hanzi' : ''}" style="font-size:${isChineseTiles ? '21px' : '15px'};">${escapeHtml(isChineseTiles ? formatHanziForDisplay(t.text) : t.text)}</span>
                        ${isChineseTiles && effectiveShowPy && py ? `<span class="pinyin" data-tile-phonetic style="font-size:12px;">${colorizeTonePinyin(py)}</span>` : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>`
        }
        ${
          !feedback
            ? `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-comm" data-wb-check ${(!useKeyboardMode && wbChosen.length === 0) || (useKeyboardMode && !typedAnswer.trim()) ? 'disabled' : ''}>Kiểm tra đáp án</button>
                  ${!useKeyboardMode ? `<button type="button" class="btn btn-soft" data-wb-clear ${wbChosen.length === 0 ? 'disabled' : ''}>Xếp lại</button>` : ''}
                </div>
                ${
                  !isPreschool
                    ? `<button type="button" class="btn btn-sm btn-soft" data-duo-toggle-kb>
                        ${UI_SVG.keyboard} ${useKeyboardMode ? 'Dùng thẻ từ' : 'Dùng bàn phím'}
                      </button>`
                    : ''
                }
              </div>`
            : ''
        }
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
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="yw-hearts-pill" title="Tim luyện tập">${heartsHtml}</span>
            <span class="yw-room-pill" data-session-limit-chip data-session-timer-pill title="Giới hạn phiên học mềm theo nhóm tuổi">⏱ Giới hạn phiên: còn ${remMin}/${sessionTracker.limitMinutes}p</span>
            ${effBoostMult > 1 ? `<span class="yw-combo-pill" data-xp-boost-pill>XP ×2${boostSec > 0 ? ` · ${Math.ceil(boostSec / 60)}p` : ' · phiên này'}</span>` : ''}
            ${combo >= 2 ? `<span class="yw-combo-pill">Combo ×${combo}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${
              !isLegendary && !isPlacement && !isToneQuiz
                ? `<button type="button" class="btn btn-sm ${effectiveTogglePy ? 'btn-comm' : 'btn-soft'}" data-duo-toggle-py>
                    Pinyin: ${effectiveTogglePy ? 'Bật' : 'Tắt'}
                  </button>`
                : isToneQuiz
                  ? `<span class="yw-room-pill" data-tone-py-locked>Ẩn Pinyin · Luyện thanh điệu</span>`
                  : isPlacement
                    ? `<span class="yw-room-pill is-sky">Xếp cấp · Chấm chuẩn</span>`
                    : `<span class="yw-room-pill is-legendary">Ẩn Pinyin · Huyền Thoại</span>`
            }
          </div>
        </div>

        ${retryBanner}

        <div style="margin-bottom:10px;">
          ${(() => {
            const rawBadge = adaptBadgeForAgeBand(q.badge, ageBand);
            const truthfulBadge = effectiveShowPy
              ? rawBadge.replace(/Không Pinyin|Ẩn Pinyin/gi, 'Đang bật Pinyin')
              : rawBadge;
            return `<span class="yw-room-pill ${isLegendary ? 'is-legendary' : isComponents ? 'is-sky' : ''}">${escapeHtml(truthfulBadge)}</span>`;
          })()}
        </div>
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
                ? `<button type="button" class="btn btn-listen" data-kids-speak-prompt="${escapeHtml(displayPrompt)}" aria-label="Nghe câu hướng dẫn" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">
                  ${UI_SVG.speaker} Nghe hướng dẫn
                </button>`
                : ''
            }
          <h2 data-lesson-prompt style="margin:0;font-size:${isPreschool ? '19px' : '22px'};font-weight:800;line-height:1.38;color:var(--ac-ink);flex:1;min-width:180px;">${escapeHtml(displayPrompt)}</h2>`;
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
        ${
          autoplayBlockedHint && !feedback
            ? `<div data-audio-autoplay-prompt style="padding:10px 14px;border-radius:14px;background:var(--ac-sky-soft, #E0F2FE);border:1.5px solid var(--ac-sky, #0284C7);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <span style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">Trình duyệt tạm chặn tự phát âm thanh — chạm nút loa để nghe giọng bản xứ.</span>
                <button type="button" class="btn btn-sm btn-listen" data-duo-play="1">${UI_SVG.speaker} Chạm để nghe</button>
              </div>`
            : ''
        }
        ${bodyHtml}
      </div>
    `;

    // Mount HanziWriter trên ô Mễ Tự Cách cho câu `stroke-mini`
    destroyWriter();
    if (q.kind === 'stroke-mini' && q.strokeChar) {
      const isRecallBlank = Boolean((q as { hideOutline?: boolean }).hideOutline);
      const targetEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-target]');
      if (targetEl) {
        const renderStrokeFallback = () => {
          targetEl.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;"><span class="hanzi" style="font-size:112px;line-height:1;color:var(--ac-ink);">${isRecallBlank && !feedback ? '？' : escapeHtml(formatHanziForDisplay(q.strokeChar ?? ''))}</span></div>`;
          const hintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
          if (hintEl) hintEl.textContent = 'Không tải được dữ liệu nét viết — hãy bấm "Bỏ qua viết lúc này" để tiếp tục.';
        };
        try {
          activeWriter = createManagedHanziWriter({
            targetEl,
            char: q.strokeChar,
            size: 244,
            padding: 18,
            showOutline: !isRecallBlank,
            strokeColor: '#0F172A',
            radicalColor: '#10B981',
            outlineColor: '#CBD5E1',
            highlightColor: '#10B981',
            drawingColor: '#0EA5E9',
            autoStartQuiz: !feedback && !strokeDone,
            onMistake: (st) => {
              audioService.playSfx('err');
              const hintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
              if (isRecallBlank) {
                if (!isFlashingRecallHint && activeWriter && !strokeDone) {
                  isFlashingRecallHint = true;
                  strokeHint = 'Chưa đúng nét — xem nhanh nét mẫu rồi viết lại từ trí nhớ!';
                  if (hintEl) hintEl.textContent = strokeHint;
                  activeWriter.animateAndResume(
                    () => {
                      const curHintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
                      if (curHintEl) curHintEl.textContent = 'Đang chiếu nhanh nét mẫu… hãy ghi nhớ!';
                    },
                    () => {
                      isFlashingRecallHint = false;
                      const curHintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
                      if (curHintEl && !strokeDone) curHintEl.textContent = 'Đến lượt bạn viết lại từ trí nhớ!';
                    },
                  );
                } else if (hintEl) {
                  hintEl.textContent = `✕ Sai nét hoặc sai hướng (lỗi ${st.mistakesOnStroke}) — viết lại từ trí nhớ!`;
                }
                return;
              }
              if (hintEl) {
                hintEl.textContent = `✕ Sai nét hoặc sai hướng (lỗi ${st.mistakesOnStroke}) — vẽ lại đúng nét mờ!`;
              }
            },
            onCorrectStroke: (st) => {
              const hintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
              if (hintEl) hintEl.textContent = `✓ Chuẩn xác! Còn ${st.strokesRemaining} nét nữa.`;
            },
            onComplete: () => {
              strokeDone = true;
              finishQuestion(true, q, `Hoàn chỉnh thứ tự nét chữ "${q.strokeChar}"!`);
            },
            onLoadError: () => {
              destroyWriter();
              renderStrokeFallback();
            },
          });
        } catch {
          // Fallback nếu môi trường test không hỗ trợ SVG HanziWriter
        }
      }
      shell.body.querySelector('[data-duo-hw-animate]')?.addEventListener('click', () => {
        activeWriter?.animateAndResume(
          () => {
            const hintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
            if (hintEl) {
              hintEl.textContent = isRecallBlank && !feedback
                ? 'Đang chiếu thứ tự nét mẫu… hãy ghi nhớ!'
                : `Đang chiếu thứ tự nét mẫu chữ "${q.strokeChar}"…`;
            }
          },
          () => {
            const hintEl = shell.body.querySelector<HTMLElement>('[data-duo-hw-hint]');
            if (hintEl && !strokeDone) {
              hintEl.textContent = isRecallBlank ? 'Đến lượt bạn viết lại từ trí nhớ!' : 'Đến lượt bạn tô theo nét mờ!';
            }
          },
        );
      });
      shell.body.querySelector('[data-duo-stroke-skip]')?.addEventListener('click', () => {
        skippedCount += 1;
        goNext();
      });
    }

    // Thanh phản hồi cố định đáy chuẩn Duolingo
    document.querySelector('.feedback-bar')?.remove();
    if (feedback) {
      const stripPinyinIfHidden = (raw: string): string => {
        if (effectiveShowPy) return raw;
        let out = raw;
        const candidates = [
          q.pinyin,
          q.sentencePinyin,
          q.sourceWord?.pinyin,
          q.radicalChallenge?.pinyin,
        ]
          .map((s) => s?.trim())
          .filter((s): s is string => Boolean(s));
        for (const py of candidates) {
          const escaped = py.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          out = out.replace(new RegExp(`\\s*\\(${escaped}\\)`, 'gi'), '');
        }
        // Gỡ thêm mọi cụm ngoặc đơn mang dấu thanh Pinyin ngay sau Hán tự (kể cả sau dấu câu cuối câu như "。", "？", "！"),
        // nhưng không gỡ nhầm chú thích tiếng Việt thuần có ký tự Việt đặc trưng (ă, â, đ, ê, ô, ơ, ư...)
        out = out.replace(
          /([\u4e00-\u9fff][。？！，、；：…—""'”’\.?!]*)\s*\(([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*)\)/gi,
          (full, hz: string, inner: string) =>
            /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(inner) ? full : hz,
        );
        return out.replace(/\s{2,}/g, ' ').trim();
      };
      const bar = document.createElement('div');
      bar.className = `feedback-bar ${feedback.ungraded ? 'is-neutral' : feedback.ok ? 'is-ok' : 'is-err'} ${isPreschool ? 'is-age-4-6' : ''}`;
      const adaptedFeedbackMsg = adaptExplanationForAgeBand(stripPinyinIfHidden(feedback.msg), ageBand);
      const adaptedCoach = feedback.coach
        ? adaptExplanationForAgeBand(stripPinyinIfHidden(feedback.coach), ageBand)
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
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              ${feedback.ok ? UI_SVG.checkCircle : UI_SVG.xCircle}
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
                        : combo >= 3
                          ? `Combo ×${combo} · Xuất sắc!`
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
              (q.kind === 'word-bank' || q.kind === 'listen-tap' || q.kind === 'translate-zh-vi')
                ? renderTileDiffFeedbackHtml({
                    lang: q.kind === 'translate-zh-vi' ? 'vi' : 'zh',
                    userRaw: feedback.userRaw,
                    expected: q.kind === 'translate-zh-vi' ? (q.sentenceVi ?? q.answer) : (q.sentenceHanzi ?? q.answer),
                  })
                : ''
            }
            ${
              adaptedCoach
                ? `<div data-feedback-coach style="margin-top:8px;padding:8px 12px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);color:var(--ac-ink);font-size:13px;font-weight:600;">
                    ${escapeHtml(adaptedCoach.simpleVi)}
                  </div>`
                : ''
            }
            ${renderLearnMoreDetailsHtml(deeperNote, ageBand, escapeHtml)}
            ${
              feedback.deepExplain && feedback.deepExplain.length > 0
                ? `<ul data-deep-explain-panel style="margin:8px 0 0;padding:8px 14px 8px 26px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);color:var(--ac-ink);font-size:12.5px;font-weight:600;">${feedback.deepExplain
                    .map((b) => `<li style="margin:2px 0;">${escapeHtml(adaptExplanationForAgeBand(stripPinyinIfHidden(b), ageBand).simpleVi)}</li>`)
                    .join('')}</ul>`
                : ''
            }
          </div>
          <div class="feedback-bar-actions">
            ${
              isPreschool
                ? `<button type="button" class="btn btn-listen" data-kids-speak-feedback="${escapeHtml(feedbackSpeech)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">${UI_SVG.speaker} Nghe</button>`
                : ''
            }
            ${
              q.kind === 'listen-meaning' || q.kind === 'listen-hanzi' || q.kind === 'listen-tap'
                ? `<button type="button" class="btn btn-sm btn-listen" data-lc-replay-1x>${UI_SVG.speaker} Nghe lại 1,0×</button>`
                : ''
            }
            ${
              !isPreschool && (q.sentenceHanzi || q.hanzi) && /[\u4e00-\u9fff]/.test(q.sentenceHanzi ?? q.hanzi ?? '')
                ? `<button type="button" class="btn btn-sm btn-soft" data-open-tone-breakdown>Bóc thanh câu này</button>`
                : ''
            }
            ${
              !isPreschool && !feedback.ok && !feedback.deepExplain
                ? `<button type="button" class="btn btn-sm btn-soft" data-duo-explain ${duoExplainBusy ? 'disabled' : ''}>${duoExplainBusy ? 'Đang phân tích…' : 'Giải thích lỗi sâu'}</button>`
                : ''
            }
            <button type="button" class="btn ${feedback.ok ? 'btn-comm' : 'btn-danger'}" data-duo-next style="min-width:150px;${isPreschool ? `min-height:${PRESCHOOL_TOUCH_MIN_PX}px;` : ''}">${isPreschool ? 'Tiếp theo →' : 'Tiếp tục (Enter)'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(bar);
      bar.querySelector('[data-kids-speak-feedback]')?.addEventListener('click', (e) => {
        const el = e.currentTarget as HTMLElement;
        speakVietnamesePrompt(el.dataset.kidsSpeakFeedback ?? feedbackSpeech);
      });
      bar.querySelector('[data-lc-replay-1x]')?.addEventListener('click', () => {
        playWordAudio(
          q.sourceWord?.audio && q.audio === q.sourceWord.audio && q.sentenceHanzi && q.sentenceHanzi !== q.sourceWord.hanzi ? undefined : q.audio,
          q.sentenceHanzi ?? q.hanzi,
          1,
        );
      });
      bar.querySelector('[data-duo-next]')?.addEventListener('click', goNext);
      bar.querySelector('[data-open-tone-breakdown]')?.addEventListener('click', () => {
        const hz = q.sentenceHanzi ?? q.hanzi ?? '';
        const py = q.sentencePinyin ?? q.pinyin ?? '';
        if (!hz) return;
        openSentenceToneBreakdownModal({
          hanzi: hz,
          pinyin: py,
          vi: q.sentenceVi ?? q.meaningVi,
          audio: q.audio,
        });
      });
      bar.querySelector('[data-duo-explain]')?.addEventListener('click', async () => {
        if (!feedback || duoExplainBusy) return;
        duoExplainBusy = true;
        render();
        const pickedRaw = feedback.userRaw || typedAnswer || wbChosen.map((x) => x.text).join('');
        const pickedOpt = q.options?.find((o) => o.value === pickedRaw || o.label === pickedRaw);
        const pickedWord =
          stageWordIndex.get(pickedRaw) ??
          Array.from(stageWordIndex.values()).find(
            (w) => w.id === pickedRaw || w.hanzi === pickedRaw || w.meaningVi === pickedRaw,
          );
        const expectedTarget = q.sentenceHanzi ?? q.hanzi ?? q.answer;
        const meaningVi = q.sentenceVi ?? q.meaningVi;
        let bullets: string[] = [];
        try {
          const res = await explainAnswerWithAi({
            lang: 'zh',
            userRaw: pickedWord?.hanzi ?? pickedOpt?.label ?? pickedRaw,
            expectedTarget,
            meaningVi,
            pickedMeaningVi: pickedWord?.meaningVi,
            pickedPhonetic: effectiveShowPy ? (pickedWord?.pinyin ?? pickedOpt?.sub) : undefined,
            expectedPhonetic: effectiveShowPy ? (q.sentencePinyin ?? q.pinyin ?? q.sourceWord?.pinyin) : undefined,
            expectedExample: (() => {
              const taughtChars = new Set<string>();
              for (const tw of taughtZhPoolForDrill) {
                for (const ch of Array.from(tw.hanzi.replace(/[^\u4e00-\u9fff]/g, ''))) taughtChars.add(ch);
              }
              const safeEx = (q.sourceWord?.examples ?? []).find((ex) => {
                const cs = Array.from((ex.hanzi ?? '').replace(/[^\u4e00-\u9fff]/g, ''));
                return cs.length > 0 && cs.every((c) => taughtChars.has(c));
              });
              return safeEx ? { target: safeEx.hanzi, vi: safeEx.vi } : undefined;
            })(),
          });
          bullets = (res.bulletsVi ?? []).filter((b) => Boolean(b?.trim()));
        } catch {
          bullets = [];
        } finally {
          duoExplainBusy = false;
        }
        if (disposed) return;
        if (bullets.length === 0) {
          bullets = [
            `Đáp án đúng là "${expectedTarget}"${meaningVi ? ` — nghĩa là "${meaningVi}"` : ''}.`,
            'Mẹo nhớ: bấm nghe mẫu 2 lần, chú ý thanh điệu và bộ thủ chính để phân biệt các chữ gần âm.',
          ];
        }
        if (feedback) feedback.deepExplain = bullets;
        render();
      });
    }

    // Tap-to-Peek bindings
    shell.body.querySelectorAll<HTMLElement>('[data-peek-hanzi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tok = btn.dataset.peekHanzi ?? '';
        if (!tok) return;
        if (peekToken?.hanzi === tok) {
          peekToken = null;
          render();
          return;
        }
        const found = stageWordIndex.get(tok);
        const py = found?.pinyin || pinyinForHanzi(tok) || '';
        const vi = found?.meaningVi || (q.sourceWord?.hanzi === tok ? q.sourceWord.meaningVi : 'Từ trong câu mẫu');
        peekToken = { hanzi: tok, pinyin: py, vi, audio: found?.audio };
        playWordAudio(found?.audio, tok, 0.95);
        render();
      });
    });

    shell.body.querySelector('[data-peek-play]')?.addEventListener('click', () => {
      if (peekToken) playWordAudio(peekToken.audio, peekToken.hanzi, 0.92);
    });
    shell.body.querySelector('[data-peek-close]')?.addEventListener('click', () => {
      peekToken = null;
      render();
    });

    // Core Bindings
    shell.body.querySelector('[data-draft-resume]')?.addEventListener('click', () => {
      applyPendingDuoDraft();
    });
    shell.body.querySelector('[data-draft-restart]')?.addEventListener('click', () => {
      pendingDraft = null;
      clearSessionDraft(draftRouteKey);
      render();
    });
    shell.body.querySelector('[data-duo-toggle-py]')?.addEventListener('click', () => {
      audioService.playSfx('toggle');
      const nextVal = !effectiveTogglePy;
      if (q.hidePinyinBeforeAnswer) {
        questionPinyinOverride = nextVal;
      } else {
        showPinyin = nextVal;
        userPinnedPinyin = nextVal;
        supportAutoPinyin = false;
        void saveSettings({ pinyinMode: nextVal ? 'all' : 'off' });
      }
      render();
    });

    shell.body.querySelectorAll<HTMLElement>('[data-kids-speak-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        speakVietnamesePrompt(btn.dataset.kidsSpeakPrompt ?? q.promptVi);
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-duo-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        // Wave 15 (#14): Chặn phát nguyên câu đáp án trên câu ghép câu / điền chỗ trống / nghĩa->chữ trước khi trả lời
        if (!feedback && (q.kind === 'word-bank' || q.kind === 'meaning-to-hanzi' || q.kind === 'cloze-blank')) {
          return;
        }
        if (autoplayBlockedHint) {
          autoplayBlockedHint = false;
          shell.body.querySelector('[data-audio-autoplay-prompt]')?.remove();
        }
        shell.body.querySelectorAll<HTMLElement>('[data-audio-playing]').forEach((el) => {
          el.removeAttribute('data-audio-playing');
        });
        btn.setAttribute('data-audio-playing', '1');
        const rate = Number(btn.dataset.duoPlay) || 1;
        const clearPlayFlag = () => btn.removeAttribute('data-audio-playing');
        const fallbackTimer = window.setTimeout(clearPlayFlag, rate < 0.9 ? 3200 : 2100);
        playWordAudio(
          q.sourceWord?.audio && q.audio === q.sourceWord.audio && q.sentenceHanzi && q.sentenceHanzi !== q.sourceWord.hanzi ? undefined : q.audio,
          q.sentenceHanzi ?? q.hanzi,
          rate,
        );
        void Promise.resolve().then(() => {
          if (disposed) window.clearTimeout(fallbackTimer);
        });
      });
    });

    shell.body.querySelectorAll<HTMLButtonElement>('[data-duo-opt]').forEach((btn) => {
      const val = btn.dataset.duoOpt ?? '';
      if (promptState.eliminatedOptionValues.includes(val) || (feedback && !feedback.ok && feedback.userRaw === val)) {
        btn.classList.add('is-wrong');
      }
      if (!feedback && promptState.eliminatedOptionValues.includes(val)) {
        btn.disabled = true;
        btn.style.opacity = '0.52';
        btn.style.textDecoration = 'line-through';
        btn.dataset.eliminated = '1';
      }
      btn.addEventListener('click', () => {
        if (btn.disabled || promptState.eliminatedOptionValues.includes(val)) return;
        finishQuestion(val === q.answer, q, undefined, val);
      });
    });

    // Match Pairs
    const checkMatchPair = () => {
      if (!mpSelectedLeft || !mpSelectedRight) return;
      if (mpSelectedLeft === mpSelectedRight) {
        mpMatchedIds.add(mpSelectedLeft);
        mpSelectedLeft = null;
        mpSelectedRight = null;
        mpWrongPair = null;
        audioService.playSfx('ok');
        if (q.pairs && mpMatchedIds.size >= q.pairs.length) {
          finishQuestion(true, q);
          return;
        }
        render();
      } else {
        mpWrongCount += 1;
        mpWrongPair = { left: mpSelectedLeft, right: mpSelectedRight };
        mpWrongFeedback = `Chưa khớp (nhầm ${mpWrongCount} lần) — hãy so kỹ mặt chữ và nghĩa tiếng Việt nhé!`;
        const wrongItem = mpLeftOrder.find((x) => x.id === mpSelectedLeft);
        if (wrongItem) {
          const wObj = stageWordIndex.get(wrongItem.hanzi);
          recordMistake({
            id: wObj?.id ?? wrongItem.id,
            hanzi: wrongItem.hanzi,
            pinyin: wrongItem.pinyin || wObj?.pinyin || '',
            meaningVi: wObj?.meaningVi ?? mpRightOrder.find((r) => r.id === wrongItem.id)?.vi ?? '',
            topicId: wObj?.topicId ?? topicId ?? 1,
            audio: wrongItem.audio ?? wObj?.audio,
          });
        }
        audioService.playSfx('err');
        render();
        const myTok = questionToken;
        window.setTimeout(() => {
          if (disposed || myTok !== questionToken) return;
          mpWrongPair = null;
          mpSelectedLeft = null;
          mpSelectedRight = null;
          render();
        }, 650);
      }
    };

    shell.body.querySelectorAll<HTMLElement>('[data-mp-left]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (feedback || mpWrongPair) return;
        const id = btn.dataset.mpLeft ?? '';
        mpSelectedLeft = id;
        const p = mpLeftOrder.find((x) => x.id === id);
        if (p) playWordAudio(p.audio, p.hanzi, 1);
        checkMatchPair();
        if (!feedback && !mpWrongPair) render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-mp-right]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (feedback || mpWrongPair) return;
        mpSelectedRight = btn.dataset.mpRight ?? '';
        checkMatchPair();
        if (!feedback && !mpWrongPair) render();
      });
    });

    // Word bank
    shell.body.querySelectorAll<HTMLElement>('[data-wb-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.wbPick);
        const found = wbPool.findIndex((t) => t.idx === idx);
        if (found < 0) return;
        const [item] = wbPool.splice(found, 1);
        wbChosen.push(item);
        audioService.playSfx('select', wbChosen.length - 1);
        if (q.kind === 'word-bank' || q.kind === 'listen-tap') {
          speakFallbackZh(item.text, 1.05);
        }
        render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-wb-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.wbRemove);
        const found = wbChosen.findIndex((t) => t.idx === idx);
        if (found < 0) return;
        const [item] = wbChosen.splice(found, 1);
        wbPool.push(item);
        audioService.playSfx('deselect');
        render();
      });
    });

    shell.body.querySelector('[data-wb-clear]')?.addEventListener('click', () => {
      audioService.playSfx('deselect');
      wbPool = [...wbPool, ...wbChosen];
      wbChosen = [];
      render();
    });

    const submitWordBank = () => {
      if (q.kind === 'translate-zh-vi') {
        const raw = useKeyboardMode ? typedAnswer : wbChosen.map((t) => t.text).join(' ');
        const graded = gradeVietnameseInput(raw, q.sentenceVi ?? q.answer);
        finishQuestion(graded.ok, q, graded.typoNotice ?? q.explainVi, raw);
      } else {
        const raw = useKeyboardMode ? typedAnswer : wbChosen.map((t) => t.text).join('');
        const graded = gradeChineseInput(raw, q.answer, q.sentencePinyin, { acceptCitationTones: true });
        finishQuestion(graded.ok, q, graded.note ?? q.explainVi, raw, {
          diagTag: graded.diagTag,
          diagCode: graded.diagCode,
          toneError: graded.toneError,
          toneNoteVi: graded.note,
          charDiffHintVi: graded.hanziDiff?.feedbackVi,
        });
      }
    };

    shell.body.querySelector('[data-wb-check]')?.addEventListener('click', submitWordBank);
    shell.body.querySelector('[data-duo-toggle-kb]')?.addEventListener('click', () => {
      useKeyboardMode = !useKeyboardMode;
      render();
    });

    shell.body.querySelector<HTMLTextAreaElement>('[data-duo-typed]')?.addEventListener('input', (e) => {
      typedAnswer = (e.target as HTMLTextAreaElement).value;
      const checkBtn = shell.body.querySelector<HTMLButtonElement>('[data-wb-check]');
      if (checkBtn) checkBtn.disabled = !typedAnswer.trim();
    });

    shell.body.querySelector('[data-duo-cant-listen]')?.addEventListener('click', () => {
      skippedCount += 1;
      // Cụm E: Khi bỏ qua câu nghe, tự bù 1 câu đọc mặt chữ cho đúng từ vừa bỏ để người học không bị hụt từ!
      const sw = q.sourceWord;
      const fallbackId = `${q.id}-visual-fallback`;
      if (sw && !queue.some((item) => item.id === fallbackId)) {
        const distractorWords = stageWordsPool
          .filter((w) => w.hanzi !== sw.hanzi && w.meaningVi !== sw.meaningVi)
          .slice(0, 3);
        if (distractorWords.length >= 2) {
          const optsVisual = [
            { label: sw.hanzi, value: sw.hanzi, sub: sw.pinyin },
            ...distractorWords.map((dw) => ({ label: dw.hanzi, value: dw.hanzi, sub: dw.pinyin })),
          ];
          // Xáo đơn giản xác định để không luôn đứng đầu
          const rot = (qIdx + sw.hanzi.length) % optsVisual.length;
          const rotated = [...optsVisual.slice(rot), ...optsVisual.slice(0, rot)];
          queue.push({
            id: fallbackId,
            kind: 'meaning-to-hanzi',
            badge: 'Đọc mặt chữ (thay câu nghe vừa bỏ)',
            promptVi: `Chọn đúng chữ Hán cho nghĩa “${sw.meaningVi}”`,
            hanzi: sw.hanzi,
            pinyin: sw.pinyin,
            meaningVi: sw.meaningVi,
            audio: sw.audio,
            options: rotated,
            answer: sw.hanzi,
            explainVi: `${sw.hanzi} (${sw.pinyin}) = ${sw.meaningVi}.`,
            sourceWord: sw,
            isRetry: false,
          });
        }
      }
      goNext();
    });

    // ASR + WAV Speaking (NC-MIC-01/02/03)
    const applyDuoPhoneticOutcome = (res: {
      transcript: string;
      alternatives: Array<{ text: string; confidence?: number }>;
      confidence?: number;
      hadUnknownToken?: boolean;
      pcm16k?: Float32Array;
    }) => {
      const evaluated = evaluatePhoneticPronunciation({
        lang: 'zh',
        expected: q.hanzi ?? '',
        expectedReading: q.pinyin,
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
      if (pity.verdict === 'passed' || pity.pityActivated) {
        sessionOutcome.recordSpeaking('asr-passed');
        speakStatusIsErr = false;
        speakStatus = pity.pityActivated
          ? pity.messageVi
          : `Đạt — ${evaluated.reasonVi} Bấm "Tiếp tục" bên dưới để sang câu tiếp theo.`;
        finishQuestion(true, q, speakStatus);
      } else {
        sessionOutcome.recordSpeaking('asr-below-threshold');
        recordBrainAttempt({
          lang: 'zh',
          questionKind: 'quick-speak',
          ok: false,
          itemId: q.sourceWord?.id ?? q.id,
          isPlacement,
        });
        speakStatusIsErr = !evaluated.isMachineUncertain;
        speakStatus = pity.messageVi;
        render();
      }
    };

    const finishSmartDuoMicStop = async () => {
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
          applyDuoPhoneticOutcome({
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
        // Nếu Web Speech trên Chrome desktop đã chạy trực tiếp mà trả rỗng và model cục bộ chưa nạp sẵn trong RAM ->
        // không bắt người dùng treo chờ tải 42MB ngay lúc đang chấm; kích tải nền âm thầm & báo gọn ngay lập tức!
        const routeNow = selectAsrRoute('zh', q.hanzi ?? '');
        if (liveHandle && !isLocalAsrRuntimeReady('zh', routeNow)) {
          void preloadLocalAsrModel('zh', routeNow).catch(() => {});
          isLoadingAsrModel = false;
          isAnalyzingSpeech = false;
          asrFailedOnce = true;
          speakStatusIsErr = false;
          speakStatus =
            'Chưa bắt được rõ lời đọc — hãy giữ nút lâu hơn một chút, đọc to rõ gần mic rồi thả tay (hoặc nghe lại giọng mình rồi bấm tiếp tục).';
          render();
          return;
        }
        const lessonWords = queue.map((item) => item.hanzi ?? '').filter(Boolean);
        let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
        const armScoringWatchdog = (rejectFn: (e: Error) => void) => {
          if (watchdogTimer) clearTimeout(watchdogTimer);
          watchdogTimer = setTimeout(() => rejectFn(new RecognizeError('timeout')), 14000);
        };
        const recognized = await new Promise<Awaited<ReturnType<typeof recognizeLocalOrFallback>>>((resolveRec, rejectRec) => {
          armScoringWatchdog(rejectRec);
          void recognizeLocalOrFallback({
            lang: 'zh',
            target: q.hanzi ?? '',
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
        applyDuoPhoneticOutcome({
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

    shell.body.querySelector('[data-duo-asr-stop]')?.addEventListener('click', () => {
      if (activeAsrStop) {
        const stopToken = questionToken;
        const stopAbortRef = activeAsrAbort;
        speakStatusIsErr = false;
        speakStatus = 'Đang chấm điểm phần bạn vừa đọc…';
        const stEl = shell.body.querySelector<HTMLElement>('[data-duo-speak-status]');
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
        void finishSmartDuoMicStop();
        return;
      }
      stopAllMicCapture();
      speakStatusIsErr = false;
      speakStatus = 'Đã dừng lắng nghe — bấm "Nói để chấm điểm" khi bạn sẵn sàng đọc lại.';
      render();
    });

    const beginDuoSmartCapture = (fromHoldGesture: boolean) => {
      if (isStartingMic || isListeningAsr || isAnalyzingSpeech || feedback) return;
      const appleTouch = isAppleTouchDevice();
      const cloudAllowed = isVoiceCloudAllowedForSettings(settings);

      // Trên iPadOS/iOS WebKit: chạy ĐƠN LUỒNG webkitSpeechRecognition (continuous=false) đồng bộ ngay trong sự kiện click,
      // TUYỆT ĐỐI không mở song song getUserMedia/recorder.start() để tránh xung đột AVAudioSession làm tịt mic & sóng phẳng 0!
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
          lang: 'zh-CN',
          continuous: false,
          maxDurationMs: 14000,
          onInterim: (heard) => {
            if (myToken !== questionToken || !isListeningAsr) return;
            liveHeardText = heard;
            const liveEl = shell.body.querySelector<HTMLElement>('[data-mic-live-heard]');
            if (liveEl) {
              liveEl.textContent = `Đang nghe được: “${heard}”`;
            } else {
              const stEl = shell.body.querySelector<HTMLElement>('[data-duo-speak-status]');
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
              applyDuoPhoneticOutcome({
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
          speakStatus = 'Đang nghe trên iPad/iPhone… đọc to rõ câu tiếng Trung, máy tự chấm khi bạn ngừng đọc!';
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
              void finishSmartDuoMicStop();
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
          // Mở Web Speech sau khi recorder đã ổn định luồng mic để tránh tranh chấp thiết bị trên Windows Chrome
          let liveHandle: LiveSpeechCaptureHandle | null = null;
          if (!appleTouch && cloudAllowed && getSpeechRecognitionCtor()) {
            liveHandle = startLiveSpeechCapture({
              lang: 'zh-CN',
              onInterim: (heard) => {
                if (myToken !== questionToken || (!isListeningAsr && !isStartingMic)) return;
                liveHeardText = heard;
                const liveEl = shell.body.querySelector<HTMLElement>('[data-mic-live-heard]');
                if (liveEl) {
                  liveEl.textContent = `Đang nghe được: “${heard}”`;
                } else {
                  const stEl = shell.body.querySelector<HTMLElement>('[data-duo-speak-status]');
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
              : 'Đang thu… đọc rõ câu tiếng Trung rồi bấm dừng để chấm.';
            if (!liveHandle) {
              void preloadLocalAsrModel('zh', selectAsrRoute('zh', q.hanzi ?? '')).catch(() => {});
            }
            if (pttReleasedDuringStart) {
              pttReleasedDuringStart = false;
              isHoldingPtt = false;
              void finishSmartDuoMicStop();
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
        speakStatus = 'Đang nghe… hãy đọc rõ câu tiếng Trung rồi dừng hoặc bấm "Dừng & chấm".';
        const recognitionPromise = recognizeOnce({
          target: q.hanzi,
          lang: 'zh-CN',
          timeoutMs: 12000,
          stopTimeoutMs: 2500,
          signal: controller.signal,
          stopSignal: stopController.signal,
          voiceCloudPolicy: { allowed: isVoiceCloudAllowedForSettings(settings) },
          onInterim: (liveText) => {
            if (myToken !== questionToken || !isListeningAsr) return;
            speakStatus = `Đang nghe: “${liveText}” — đọc xong bấm "Dừng & chấm".`;
            const stEl = shell.body.querySelector<HTMLElement>('[data-duo-speak-status]');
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
          applyDuoPhoneticOutcome({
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
              : `${recognizeErrorMessage(kind)} Bạn có thể thử nói lại hoặc bấm qua bài không bị phạt.`;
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
          speakStatus = 'Đang giữ tắt gửi giọng tới Apple/Google — bé có thể bấm "Thu âm tự nghe" ngay trên máy.';
          render();
        },
      });
    };

    shell.body.querySelector<HTMLButtonElement>('[data-duo-asr-stop]')?.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
    });
    const duoAsrBtn = shell.body.querySelector<HTMLButtonElement>('[data-duo-asr]');
    if (duoAsrBtn) {
      duoAsrBtn.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
      });
      duoAsrBtn.addEventListener('pointerdown', (ev) => {
        // Trên iPadOS/iOS WebKit: bỏ pointerdown để dùng sự kiện click gốc (Safari yêu cầu user-activation từ click cho webkitSpeechRecognition)
        if (isAppleTouchDevice()) return;
        if (!ev.isPrimary || ev.button !== 0 || isStartingMic || isListeningAsr || isAnalyzingSpeech || feedback) return;
        const downAt = Date.now();
        pttStartedFromPointerDown = true;
        beginDuoSmartCapture(true);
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
              void finishSmartDuoMicStop();
            }
          }
        };
        window.addEventListener('pointerup', onUp, { once: true });
        window.addEventListener('pointercancel', onUp, { once: true });
      });
      duoAsrBtn.addEventListener('click', () => {
        if (pttStartedFromPointerDown) {
          pttStartedFromPointerDown = false;
          return;
        }
        beginDuoSmartCapture(false);
      });
    }

    shell.body.querySelector('[data-duo-rec]')?.addEventListener('click', async () => {
      if (feedback) return;
      const myToken = questionToken;
      if (isRecording) {
        try {
          const url = await recorder.stop();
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
                ? 'Đã thu xong — bấm "Nghe lại giọng mình" để tự kiểm tra, sau đó bấm "Xác nhận đã thu âm luyện nói".'
                : 'Đã thu xong — bấm "Nghe lại giọng mình" để đối chiếu, rồi bấm "Nói để chấm điểm" để máy chấm điểm từng chữ.';
          } else {
            speakStatusIsErr = true;
            speakStatus = recorder.getLastErrorMessage();
          }
        } catch {
          isRecording = false;
          speakStatusIsErr = true;
          speakStatus = 'Không lưu được bản thu — bạn thử bấm thu lại.';
        }
        render();
        return;
      }
      stopAllMicCapture();
      audioService.stop();
      stopRecordedPlayback();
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
      if (myToken !== questionToken || queue[qIdx]?.id !== q.id) {
        if (okStart) void recorder.stop().catch(() => null);
        return;
      }
      if (okStart) {
        isRecording = true;
        micPermissionDenied = false;
        speakStatusIsErr = false;
        speakStatus = 'Đang thu âm… đọc to câu mẫu rồi bấm "Dừng thu WAV".';
      } else {
        isRecording = false;
        speakStatusIsErr = true;
        if (recorder.lastError === 'permission-denied') {
          micPermissionDenied = true;
        }
        speakStatus =
          recorder.getLastErrorMessage() ||
          'Chưa mở được micro trên thiết bị này — bạn kiểm tra quyền micro của trình duyệt hoặc tự đọc theo mẫu rồi bấm tiếp tục nhé.';
      }
      render();
    });

    shell.body.querySelector('[data-duo-mic-unavailable]')?.addEventListener('click', () => {
      speakStatusIsErr = true;
      speakStatus =
        'Trình duyệt hoặc thiết bị này chưa hỗ trợ micro/thu âm (hoặc trang chưa chạy qua HTTPS). Bạn nghe mẫu rồi tự đọc theo và bấm "Mình đã tự đọc theo mẫu → Tiếp tục" nhé.';
      render();
    });

    shell.body.querySelector('[data-mic-retry]')?.addEventListener('click', async () => {
      const st = await queryMicrophonePermissionState();
      if (st !== 'denied') {
        micPermissionDenied = false;
        speakStatusIsErr = false;
        speakStatus = '';
        render();
        shell.body.querySelector<HTMLButtonElement>('[data-duo-rec]')?.click();
      } else {
        micPermissionDenied = true;
        speakStatusIsErr = true;
        speakStatus = `Trình duyệt vẫn đang chặn quyền micro — ${getRecorderErrorMessage('permission-denied')}`;
        render();
      }
    });

    shell.body.querySelector('[data-skip-speak-snooze]')?.addEventListener('click', () => {
      skippedCount += 1;
      snoozeSpeakingExercises(60);
      for (let k = queue.length - 1; k > qIdx; k--) {
        if (queue[k].kind === 'quick-speak') queue.splice(k, 1);
      }
      goNext();
    });

    shell.body.querySelector('[data-duo-play-rec]')?.addEventListener('click', async () => {
      if (!recordedUrl) return;
      const ok = await playRecordedAudio(recordedUrl);
      if (!ok) {
        speakStatus = 'Không phát được bản thu — bạn thử thu lại.';
        render();
      }
    });

    shell.body.querySelector('[data-duo-speak-done]')?.addEventListener('click', () => {
      stopAllMicCapture();
      // YL-008: Bỏ đường tự xác nhận tính ĐẠT 100%; ghi nhận riêng trạng thái "chưa chấm được"
      finishQuestion(false, q, 'Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (không có nhận dạng giọng nói — không tính là ĐẠT).', undefined, {
        ungraded: true,
        selfConfirmed: true,
      });
    });

    shell.body.querySelector('[data-duo-speak-skip]')?.addEventListener('click', () => {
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
    if (done || sessionRestReached) return;
    if (showPlacementIntro) {
      if (e.key === 'Enter') {
        e.preventDefault();
        showPlacementIntro = false;
        render();
      }
      return;
    }

    if (showGrammarIntro) {
      if (e.key === 'Enter') {
        e.preventDefault();
        showGrammarIntro = false;
        render();
      }
      return;
    }
    const tag = document.activeElement?.tagName;
    const typingInField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (!typingInField && !isLegendary && !isPlacement && (e.key === 'p' || e.key === 'P')) {
      const curQ = queue[qIdx];
      if (!curQ || curQ.kind === 'tone-identify' || curQ.kind === 'tone-pair') return;
      if (curQ.hidePinyinBeforeAnswer) {
        const curEffective = questionPinyinOverride !== null ? questionPinyinOverride : false;
        questionPinyinOverride = !curEffective;
      } else {
        const hideByNew =
          settings.pinyinMode === 'new' &&
          !curQ.isNewWord &&
          curQ.kind !== 'listen-meaning' &&
          curQ.kind !== 'meaning-to-hanzi';
        const curEffective =
          userPinnedPinyin !== null
            ? userPinnedPinyin
            : supportAutoPinyin
              ? true
              : showPinyin && !hideByNew;
        const nextVal = !curEffective;
        showPinyin = nextVal;
        userPinnedPinyin = nextVal;
        supportAutoPinyin = false;
        void saveSettings({ pinyinMode: nextVal ? 'all' : 'off' });
      }
      render();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      if (feedback) {
        e.preventDefault();
        goNext();
        return;
      }
      const q = queue[qIdx];
      if (q.kind === 'translate-zh-vi' || q.kind === 'word-bank' || q.kind === 'listen-tap') {
        const raw = useKeyboardMode ? typedAnswer : wbChosen.map((t) => t.text).join(q.kind === 'translate-zh-vi' ? ' ' : '');
        if (raw.trim()) {
          e.preventDefault();
          if (q.kind === 'translate-zh-vi') {
            const g = gradeVietnameseInput(raw, q.sentenceVi ?? q.answer);
            finishQuestion(g.ok, q, g.typoNotice ?? q.explainVi, raw);
          } else {
            const g = gradeChineseInput(raw, q.answer, q.sentencePinyin, { acceptCitationTones: true });
            finishQuestion(g.ok, q, g.note ?? q.explainVi, raw, {
              diagTag: g.diagTag,
              diagCode: g.diagCode,
              toneError: g.toneError,
              toneNoteVi: g.note,
              charDiffHintVi: g.hanziDiff?.feedbackVi,
            });
          }
        }
        return;
      }
      return;
    }
    if (typingInField) return;
    const q = queue[qIdx];
    const mcqKinds = ['listen-meaning', 'meaning-to-hanzi', 'listen-hanzi', 'tone-identify', 'tone-pair', 'cloze-blank', 'radical-build'];
    if (!feedback && mcqKinds.includes(q.kind) && q.options) {
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) {
        const chosen = q.options[n - 1].value;
        finishQuestion(chosen === q.answer, q, undefined, chosen);
      }
    }
  };

  const onPageHide = () => persistDuoDraft(feedback ? qIdx + 1 : qIdx);
  const onVisChange = () => {
    if (document.visibilityState === 'hidden') persistDuoDraft(feedback ? qIdx + 1 : qIdx);
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisChange);
  document.addEventListener('keydown', onKey);
  render();
  const initStudyPrefs = getStudyPrefs();
  if (
    initStudyPrefs.autoPlayQuestionAudio !== false &&
    !showGrammarIntro &&
    queue[0]?.audio &&
    (queue[0].kind === 'listen-hanzi' ||
      queue[0].kind === 'listen-tap' ||
      queue[0].kind === 'listen-meaning' ||
      queue[0].kind === 'tone-pair' ||
      queue[0].kind === 'tone-identify')
  ) {
    const initTok = questionToken;
    autoPlayTimerId = window.setTimeout(() => {
      autoPlayTimerId = null;
      if (disposed || initTok !== questionToken) return;
      playWordAudio(
        queue[0].sourceWord?.audio && queue[0].audio === queue[0].sourceWord.audio && queue[0].sentenceHanzi && queue[0].sentenceHanzi !== queue[0].sourceWord.hanzi ? undefined : queue[0].audio,
        queue[0].sentenceHanzi ?? queue[0].hanzi,
        initStudyPrefs.defaultAudioRate ?? 1,
        () => {
          if (!disposed && initTok === questionToken && !feedback) {
            autoplayBlockedHint = true;
            render();
          }
        },
        true,
      );
    }, 220);
  }

  return () => {
    disposed = true;
    if (asrPreloadTimer !== null) window.clearTimeout(asrPreloadTimer);
    cleanupFreeProdCard?.();
    cleanupFreeProdCard = null;
    cancelIntroPlayAll();
    clearAutoPlayTimer();
    if (sessionCheckTimer !== null) window.clearInterval(sessionCheckTimer);
    questionToken += 1;
    stopAllMicCapture();
    destroyWriter();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisChange);
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
    stopRecordedPlayback();
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
    purgeAllRecordedBuffers();
  };
}
