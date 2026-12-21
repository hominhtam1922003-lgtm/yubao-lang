import { renderAppShell } from '../components/AppShell';
import { renderLangFlagSvg, UI_STROKE_ICONS } from '../components/uiFlags';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { mountWeaknessAdvisorCard } from '../components/WeaknessAdvisorCard';
import { openParentGateModal } from '../components/ParentGateModal';
import { getFoundationCourse } from '../data/foundationCourse';
import {
  evaluateTopicSequenceLock,
  getPassedTestOutTopics,
  getStageUnlockStatus,
  markTopicTestOutPassed,
  showViewportLockedToast,
} from '../services/stageUnlockPolicy';
import {
  getAccessibilityPrefs,
  getSilentModeRemainingMin,
  isSilentModeActive,
  setFontScale,
  toggleSilentMode30Min,
} from '../services/accessibilityPrefs';
import { buildDailySessionPlan, renderDailyPlanCardHtml } from '../services/learnerIntentPlanner';
import { getMistakeCount } from '../services/mistakeBank';
import { filterDueCards } from '../services/srsEngine';
import { switchAgeBandSafely } from '../services/parentProfileStore';
import { audioService } from '../services/audioPlayer';
import { isGuestMode, triggerBackgroundSync } from '../services/authService';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import {
  getCompletedFoundationNumbers,
  getFoundationGateState,
  getFoundationRoute,
  skipFoundationStage,
} from '../services/foundationProgress';
import { speakChineseTts } from '../services/langSpeech';
import {
  currentTrack,
  loadCurriculum,
  loadStageLessons,
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import {
  getAgeBandPolicy,
  getAllAgeBandPolicies,
  getAllowedTracksForSettings,
  getEffectiveSessionLimitMinutes,
  normalizeAgeBand,
  resolveEffectiveAgeBand,
  resolveSafeTrackForSettings,
} from '../services/ageBandPolicy';
import { evaluateTextAgeGate, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import {
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  renderLearnMoreDetailsHtml,
} from '../services/childCopyAdapter';
import {
  renderConceptVisualBadgeHtml,
  renderVisualCueTileHtml,
} from '../services/earlyLearnerAdapter';
import { CURRENT_ONBOARDING_VERSION, resetDbHandle, type ActiveLanguage, type CurriculumTrack } from '../services/db';
import { safeSessionSetItem } from '../services/storageGuard';
import { buildTopicMicroLessons, type TopicMicroLesson } from '../services/duoSessionGenerator';
import {
  activateXpBoost,
  getDuoCompletedNodeKeys,
  getDuoCompletedUnitIds,
  getDuoLegendaryKeys,
  getXpBoostRemainingSec,
  tryClaimPathChest,
} from '../services/mistakeBank';
import {
  earnGems,
  ensureProgress,
  ensureSettings,
  getAllCards,
  saveSettings,
} from '../services/srsEngine';
import type { LessonItem, TopicMeta, WordItem } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { findFuzzySuggestions, matchesAccentInsensitive } from '../utils/vietnameseSearch';

const NODE_SVG = {
  lesson: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  dialogue: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  expand: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  components: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M12 4v3"/><path d="M7 11c0 4.5 2.5 8 9 9"/><path d="M17 11c-1 4-4 7.5-10 9"/></svg>',
  check: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  story: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  radio: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
  chest: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8v12"/><path d="M3 12h18"/><path d="M7 8a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0"/></svg>',
  crown: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20L20 7l-4.5 4.5L12 5l-3.5 6.5L4 7 2 18z"/></svg>',
  trophy: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  speaker: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  sound: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
};

interface PathNodeSpec {
  key: string;
  iconSvg: string;
  label: string;
  sub?: string;
  href?: string;
  chestKey?: string;
  chestUnlocked?: boolean;
  done: boolean;
  stepsDone?: number;
  stepsTotal?: number;
  isDuo?: boolean;
  isLegendary?: boolean;
}

const TRACK_LABELS: { id: CurriculumTrack; title: string }[] = [
  { id: 'co-ban', title: 'Giao Tiếp Chuẩn' },
  { id: 'bct', title: 'Công Sở BCT' },
  { id: 'nang-cao', title: 'Nâng Cao' },
];

const SHORT_STAGE_TITLES: Record<number, string> = {
  1: 'Chặng 1 · Sinh tồn',
  2: 'Chặng 2 · Đời sống',
  3: 'Chặng 3 · Xã hội',
  4: 'Chặng 4 · Giao tiếp',
};

function renderMilestoneRing(fraction: number, color: string): string {
  const r = 24;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0.06, Math.min(1, fraction));
  const dashOffset = circ * (1 - clamped);
  return `
    <svg class="yb-ring-svg" viewBox="0 0 54 54" aria-hidden="true">
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--ac-border)" stroke-width="3.5" />
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" />
    </svg>
  `;
}

export async function renderLearningPathScreen(root: HTMLElement): Promise<() => void> {
  let [curriculum, progress, settings, rawTrack, learnedCardsInit] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    currentTrack(),
    getAllCards().catch(() => []),
  ]);
  const allowedTracks = getAllowedTracksForSettings(settings);
  let track: CurriculumTrack = resolveSafeTrackForSettings(rawTrack, settings);
  if (track !== rawTrack) {
    await saveSettings({ track }).catch(() => {});
    curriculum = await loadCurriculum();
  }
  const activeBand = resolveEffectiveAgeBand(settings);
  const bandPolicy = getAgeBandPolicy(activeBand);
  const sessionLimitMin = getEffectiveSessionLimitMinutes(settings);

  let activeStageId = 1;
  let stageWordsCache = new Map<number, WordItem[]>();
  let stageLessonsCache = new Map<number, LessonItem[]>();
  let stageLoadErrors: ContentLoadFailure[] = [];
  let guidebookModalEl: HTMLElement | null = null;
  let cleanupAdvisorCard: (() => void) | null = null;
  let disposed = false;
  let guidebookSeq = 0;
  let toastMsg = '';

  const ensureStageData = async (stageNum: number, trackOverride?: CurriculumTrack) => {
    const activeTrackForLoad = trackOverride ?? track;
    if (!stageWordsCache.has(stageNum) || !stageLessonsCache.has(stageNum)) {
      const errs: ContentLoadFailure[] = [];
      const [rawWs, ls] = await Promise.all([
        withContentFallback(
          'LearningPathScreen',
          `stage-${stageNum}/words.json`,
          loadStageWords(stageNum, activeTrackForLoad),
          [] as WordItem[],
          errs,
        ),
        withContentFallback(
          'LearningPathScreen',
          `stage-${stageNum}/lessons.json`,
          loadStageLessons(stageNum, activeTrackForLoad),
          [] as LessonItem[],
          errs,
        ),
      ]);
      const ws = filterZhWordsForAgeBand(rawWs, activeBand);
      stageLoadErrors = errs;
      if (errs.length === 0) {
        stageWordsCache.set(stageNum, ws);
        stageLessonsCache.set(stageNum, ls);
      } else {
        return { words: ws, lessons: ls };
      }
    }
    return {
      words: stageWordsCache.get(stageNum) ?? [],
      lessons: stageLessonsCache.get(stageNum) ?? [],
    };
  };
  let trackSwitchSeq = 0;

  const completedSet = new Set(progress.completedLessons);
  const duoDoneSet = new Set(getDuoCompletedUnitIds());
  const lv = settings.startingLevel ?? 1;
  const preferredStageFromLevel = lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : 1;
  const allTopicsInit = curriculum.stages.flatMap((s) => s.topics);
  const firstUnfinishedTopic =
    allTopicsInit.find(
      (t) => t.stage >= preferredStageFromLevel && (!duoDoneSet.has(t.id) || t.lessonIds.some((id) => !completedSet.has(id))),
    ) ??
    allTopicsInit.find((t) => !duoDoneSet.has(t.id) || t.lessonIds.some((id) => !completedSet.has(id))) ??
    allTopicsInit[0];
  const initUnlock = getStageUnlockStatus('zh', settings, progress);
  const stageSessionKey = (tr: CurriculumTrack) => `yubao-zh-active-stage-v1:${tr}`;
  let rememberedStage = 0;
  try {
    rememberedStage = Number(window.sessionStorage?.getItem(stageSessionKey(track)) ?? 0);
  } catch {
    rememberedStage = 0;
  }
  activeStageId =
    activeBand === '4-6'
      ? 1
      : rememberedStage >= 1 && rememberedStage <= 4
        ? rememberedStage
        : duoDoneSet.size === 0 && completedSet.size === 0
          ? preferredStageFromLevel
          : (firstUnfinishedTopic?.stage ?? preferredStageFromLevel);
  if (!initUnlock.isStageUnlocked(activeStageId as 1 | 2 | 3 | 4)) {
    activeStageId = initUnlock.maxUnlockedStage;
  }
  // Wave 15 (#8): Đảm bảo chặng khởi tạo luôn có ít nhất 1 chủ đề hợp lệ với nhóm tuổi hiện tại
  const hasVisibleInStage = (stId: number) =>
    (curriculum.stages.find((s) => s.id === stId)?.topics ?? []).some((t) =>
      isUnitAllowedForAgeBand('zh', stId, t.id, activeBand),
    );
  if (!hasVisibleInStage(activeStageId)) {
    const firstValid = curriculum.stages.find(
      (s) => initUnlock.isStageUnlocked(s.id as 1 | 2 | 3 | 4) && hasVisibleInStage(s.id),
    );
    activeStageId = firstValid?.id ?? 1;
  }
  let searchQuery = '';
  let isComposingSearch = false;
  let filtersOpen = false;
  const eligibleChestKeys = new Set<string>();

  await ensureStageData(activeStageId);

  let guidebookEscHandler: ((e: KeyboardEvent) => void) | null = null;
  const closeGuidebook = () => {
    if (guidebookEscHandler) {
      document.removeEventListener('keydown', guidebookEscHandler);
      guidebookEscHandler = null;
    }
    guidebookModalEl?.remove();
    guidebookModalEl = null;
  };

  const openGuidebook = async (
    topic: TopicMeta,
    microLessons: TopicMicroLesson[],
    isTopicLocked = false,
    displayTopicSeq?: number,
    uniqueTopicWords?: WordItem[],
  ) => {
    closeGuidebook();
    const seqNum = displayTopicSeq ?? topic.id;
    const fmtZh = (s: string) => escapeHtml(formatHanziForDisplay(s));
    if (isTopicLocked) {
      const modal = document.createElement('div');
      modal.className = 'yw-guidebook-modal';
      modal.innerHTML = `
        <div class="yw-guidebook-card" data-gb-locked-preview style="max-width:480px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Sổ tay đang khoá theo tiến độ</div>
              <h2 style="margin:4px 0 0;font-size:20px;color:var(--ac-ink);">${escapeHtml(topic.title)}</h2>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(topic.subtitle)}</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-gb-close>Đóng</button>
          </div>
          <div style="padding:12px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13.5px;line-height:1.55;display:flex;align-items:flex-start;gap:9px;">
            <span style="color:var(--ac-gold-deep);flex:none;margin-top:2px;">${NODE_SVG.lock}</span>
            <span>Danh sách từ vựng và nghĩa chi tiết của chủ đề này sẽ mở sau khi bạn hoàn thành Chặng 0 (hoặc mở khoá chủ đề) để bài nghe và trắc nghiệm không bị lộ đáp án trước khi học.</span>
          </div>
        </div>
      `;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeGuidebook();
      });
      guidebookEscHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeGuidebook();
        }
      };
      document.addEventListener('keydown', guidebookEscHandler);
      modal.querySelector('[data-gb-close]')?.addEventListener('click', closeGuidebook);
      document.body.appendChild(modal);
      guidebookModalEl = modal;
      return;
    }
    const myGuidebookSeq = ++guidebookSeq;
    const { lessons: stageLessons } = await ensureStageData(topic.stage);
    if (disposed || myGuidebookSeq !== guidebookSeq) return;
    const topicLessons = stageLessons.filter((l) => l.topicId === topic.id);
    const lessonCoreIds = new Set<string>(topicLessons.flatMap((l) => l.newWords ?? []));
    const words: WordItem[] = [];
    if (uniqueTopicWords && uniqueTopicWords.length > 0) {
      words.push(...uniqueTopicWords);
    } else {
      const seenW = new Set<string>();
      for (const ml of microLessons) {
        for (const w of ml.words) {
          if (!seenW.has(w.id)) {
            seenW.add(w.id);
            words.push(w);
          }
        }
      }
    }
    const coreTopicWords =
      lessonCoreIds.size > 0
        ? words.filter((w) => lessonCoreIds.has(w.id) || /^w\d+-c\d+/i.test(w.id))
        : words;
    const coreIdSet = new Set(coreTopicWords.map((w) => w.id));
    const supplementalStageWords =
      coreTopicWords.length > 0 ? words.filter((w) => !coreIdSet.has(w.id)) : [];
    const displayCoreWords = coreTopicWords.length > 0 ? coreTopicWords : words;
    const grammars =
      activeBand === '4-6'
        ? []
        : topicLessons
            .map((l) => l.grammarSpotlight)
            .filter((g): g is NonNullable<LessonItem['grammarSpotlight']> => Boolean(g));
    const cultureTips =
      activeBand === '4-6'
        ? []
        : topicLessons
            .map((l) => l.cultureTipVi)
            .filter((c): c is string => Boolean(c));
    const showGuidePinyin = activeBand === '4-6' || settings.pinyinMode !== 'off';
    const renderZhWordBtn = (w: WordItem) => {
      const visualHtml =
        activeBand === '4-6'
          ? renderVisualCueTileHtml(w.meaningVi, w.hanzi, 46)
          : renderConceptVisualBadgeHtml(w.meaningVi, w.hanzi, 38, w.partOfSpeech ?? '');
      return `
              <button type="button" class="yw-match-card" data-gb-audio="${escapeHtml(w.audio ?? '')}" data-gb-hanzi="${escapeHtml(w.hanzi)}" data-gb-pinyin="${escapeHtml(showGuidePinyin ? w.pinyin : '')}" data-gb-vi="${escapeHtml(w.meaningVi)}" aria-pressed="false" style="min-height:84px;padding:10px 12px;text-align:left;align-items:flex-start;">
                <div style="display:flex;align-items:center;gap:10px;width:100%;">
                  ${visualHtml}
                  <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                    ${showGuidePinyin ? `<span class="pinyin" style="font-size:13px;">${colorizeTonePinyin(w.pinyin)}</span>` : ''}
                    <span class="hanzi" style="font-size:23px;">${fmtZh(w.hanzi)}</span>
                  </div>
                  <span data-card-speaker aria-hidden="true" style="width:26px;height:26px;border-radius:8px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:var(--ac-brand-soft);color:var(--ac-brand-text);">${NODE_SVG.speaker}</span>
                </div>
                <span style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:4px;">${fmtZh(w.meaningVi)}</span>
                ${w.literalVi ? `<span style="font-size:12px;color:var(--ac-warn);">${fmtZh(w.literalVi)}</span>` : ''}
              </button>
            `;
    };

    const modal = document.createElement('div');
    modal.className = 'yw-guidebook-modal';
    modal.innerHTML = `
      <div class="yw-guidebook-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:18px;padding-bottom:14px;border-bottom:1.5px solid var(--ac-border);">
          <div>
            <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Sổ tay Chủ đề ${seqNum}</div>
            <h2 style="margin:0;font-size:22px;color:var(--ac-ink);">${fmtZh(topic.title)}</h2>
            <div style="font-size:14px;color:var(--ac-muted);margin-top:2px;">${fmtZh(topic.subtitle)}</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-gb-close>Đóng</button>
        </div>

        ${
          grammars.length > 0
            ? `<div style="margin-bottom:20px;">
                <h3 style="margin:0 0 10px;font-size:16px;color:var(--ac-ink);">${activeBand === 'adult' ? 'Ngữ pháp trọng tâm & So sánh Việt–Trung' : 'Mẹo nói câu hay & So sánh Việt–Trung'}</h3>
                ${grammars
                  .map((g) => {
                    const gTitle = adaptExplanationForAgeBand(g.title, activeBand);
                    const gExplain = adaptExplanationForAgeBand(g.explainVi, activeBand);
                    const gVs = g.vsVietnameseVi ? adaptExplanationForAgeBand(g.vsVietnameseVi, activeBand) : null;
                    const gMistake = g.commonMistakeVi ? adaptExplanationForAgeBand(g.commonMistakeVi, activeBand) : null;
                    const deeper = gExplain.deeperVi ?? gMistake?.deeperVi ?? gVs?.deeperVi;
                    return `
                    <div style="padding:16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;">
                      <div style="font-weight:800;font-size:15.5px;color:var(--ac-ink);">${fmtZh(gTitle.simpleVi)}</div>
                      <div style="font-weight:700;font-size:14.5px;margin:6px 0;color:var(--ac-sky-deep);">${fmtZh(g.formula)}</div>
                      <div style="font-size:14.5px;line-height:1.55;color:var(--ac-ink-2);">${fmtZh(gExplain.simpleVi)}</div>
                      ${
                        gVs
                          ? `<div style="margin-top:10px;padding:10px 12px;border-radius:11px;background:var(--ac-surface);border-left:3.5px solid var(--ac-sky);font-size:13.5px;color:var(--ac-ink-2);">
                              <strong>So sánh với tiếng Việt:</strong> ${fmtZh(gVs.simpleVi)}
                            </div>`
                          : ''
                      }
                      ${
                        gMistake
                          ? `<div style="margin-top:8px;padding:10px 12px;border-radius:11px;background:var(--ac-err-soft);border-left:3.5px solid var(--ac-err);font-size:13.5px;color:var(--ac-ink-2);">
                              <strong>Lỗi hay nhầm:</strong> ${fmtZh(gMistake.simpleVi)}
                            </div>`
                          : ''
                      }
                      ${renderLearnMoreDetailsHtml(deeper ? formatHanziForDisplay(deeper) : undefined, activeBand, escapeHtml)}
                      ${
                        g.examples?.[0]
                          ? `<div style="margin-top:10px;padding:10px 14px;border-radius:11px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
                              ${showGuidePinyin ? `<div class="pinyin" style="font-size:14.5px;">${colorizeTonePinyin(g.examples[0].pinyin)}</div>` : ''}
                              <div class="hanzi" style="font-size:22px;margin:2px 0;">${fmtZh(g.examples[0].hanzi)}</div>
                              <div style="font-size:13.5px;color:var(--ac-muted);">${fmtZh(g.examples[0].vi)}</div>
                            </div>`
                          : ''
                      }
                    </div>
                  `;
                  })
                  .join('')}
              </div>`
            : ''
        }

        ${
          cultureTips.length > 0
            ? (() => {
                const adaptedCulture = adaptExplanationForAgeBand(cultureTips[0], activeBand);
                return `<div style="margin-bottom:18px;padding:12px 14px;border-radius:13px;background:var(--ac-brand-soft);border-left:3.5px solid var(--ac-brand);font-size:14px;color:var(--ac-ink-2);">
                <strong>Ghi chú văn hóa:</strong> ${fmtZh(adaptedCulture.simpleVi)}
                ${renderLearnMoreDetailsHtml(adaptedCulture.deeperVi ? formatHanziForDisplay(adaptedCulture.deeperVi) : undefined, activeBand, escapeHtml)}
              </div>`;
              })()
            : ''
        }

        <h3 style="margin:0 0 10px;font-size:16px;color:var(--ac-ink);">Từ vựng trọng tâm Chủ đề (${displayCoreWords.length} từ${supplementalStageWords.length > 0 ? ` · tổng ${words.length} từ gồm ôn mở rộng` : ''} — chạm để nghe)</h3>
        <div data-vocab-status role="status" style="display:none;margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:700;"></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:10px;margin-bottom:${supplementalStageWords.length > 0 ? '14px' : '20px'};">
          ${displayCoreWords.map(renderZhWordBtn).join('')}
        </div>
        ${
          supplementalStageWords.length > 0
            ? `<details data-gb-stage-supplemental style="margin-bottom:20px;padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                 <summary style="cursor:pointer;font-size:14px;font-weight:800;color:var(--ac-ink);">Từ mở rộng & ôn tập Chặng ${topic.stage} (${supplementalStageWords.length} từ — tách riêng khỏi chủ đề chính)</summary>
                 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:10px;margin-top:12px;">
                   ${supplementalStageWords.map(renderZhWordBtn).join('')}
                 </div>
               </details>`
            : ''
        }

        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
          <a href="#/duo/unit/${topic.id}/1" class="btn btn-comm">Bắt đầu học →</a>
          ${activeBand === '4-6' ? '' : `<a href="#/duo/components/${topic.id}" class="btn btn-soft">${escapeHtml(adaptInstructionForAgeBand('Cấu tạo Hán tự', activeBand))}</a>`}
          ${activeBand === '4-6' ? '' : `<a href="#/duo/legendary/${topic.id}" class="btn btn-write">Thử Huyền Thoại</a>`}
        </div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeGuidebook();
    });
    guidebookEscHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeGuidebook();
      }
    };
    document.addEventListener('keydown', guidebookEscHandler);
    modal.querySelector('[data-gb-close]')?.addEventListener('click', closeGuidebook);
    const gbStatus = modal.querySelector<HTMLElement>('[data-vocab-status]');
    const gbCards = Array.from(modal.querySelectorAll<HTMLElement>('[data-gb-audio]'));
    gbCards.forEach((btn) => {
      btn.addEventListener('click', () => {
        gbCards.forEach((other) => {
          other.classList.remove('is-selected');
          other.setAttribute('aria-pressed', 'false');
          other.removeAttribute('data-vocab-active');
        });
        btn.classList.add('is-selected');
        btn.setAttribute('aria-pressed', 'true');
        btn.setAttribute('data-vocab-active', '1');
        const a = btn.dataset.gbAudio;
        const hz = btn.dataset.gbHanzi ?? '';
        const py = btn.dataset.gbPinyin ?? '';
        const vi = btn.dataset.gbVi ?? '';
        if (gbStatus) {
          gbStatus.style.display = 'block';
          gbStatus.textContent = `Đang nghe: ${formatHanziForDisplay(hz)}${py ? ` (${py})` : ''}${vi ? ` — ${vi}` : ''}`;
        }
        if (a) {
          void audioService.play(a, 0.95).then((ok) => {
            if (!ok && hz) speakChineseTts(hz, 0.92);
          });
        } else if (hz) {
          speakChineseTts(hz, 0.92);
        }
      });
    });
    document.body.appendChild(modal);
    guidebookModalEl = modal;
  };

  const body = renderAppShell({
    root,
    lang: 'zh',
    progress,
    settings,
  });

  const render = () => {
    const stageUnlock = getStageUnlockStatus('zh', settings, progress);
    if (activeBand === '4-6') activeStageId = 1;
    if (!stageUnlock.isStageUnlocked(activeStageId as 1 | 2 | 3 | 4)) {
      activeStageId = stageUnlock.maxUnlockedStage;
    }
    const stage = curriculum.stages.find((s) => s.id === activeStageId) ?? curriculum.stages[0];
    const stageWords = stageWordsCache.get(stage.id) ?? [];
    const stageLessons = stageLessonsCache.get(stage.id) ?? [];
    const doneLessonSet = new Set(progress.completedLessons);
    const doneNodeSet = new Set(getDuoCompletedNodeKeys());
    const legendarySet = new Set(getDuoLegendaryKeys());
    const microByTopic = new Map<number, TopicMicroLesson[]>();
    eligibleChestKeys.clear();
    // Wave 15+16 (#19): Một nguồn sự thật duy nhất — mỗi từ trong Chặng chỉ gán vào đúng 1 chủ đề đầu tiên chứa nó
    // (loại bỏ lệch +2 do w-009/w-019 xuất hiện ở cả Chủ đề 1 & 2) để tổng thẻ chủ đề === tổng Chặng === ô tra nhanh!
    const visibleTopicEntries: { topic: TopicMeta; microLessons: TopicMicroLesson[]; uniqueWords: WordItem[] }[] = [];
    const stageUniqueWordMap = new Map<string, WordItem>();
    for (const t of stage.topics) {
      if (!isUnitAllowedForAgeBand('zh', stage.id, t.id, activeBand)) continue;
      const microLessons = buildTopicMicroLessons(t.id, stage.topics, stageWords, stageLessons);
      const uMap = new Map<string, WordItem>();
      let hasAnyWordInTopic = false;
      for (const m of microLessons) {
        for (const w of m.words) {
          hasAnyWordInTopic = true;
          if (!stageUniqueWordMap.has(w.id)) {
            stageUniqueWordMap.set(w.id, w);
            uMap.set(w.id, w);
          }
        }
      }
      if (!hasAnyWordInTopic) continue;
      microByTopic.set(t.id, microLessons);
      visibleTopicEntries.push({ topic: t, microLessons, uniqueWords: Array.from(uMap.values()) });
    }
    const stageVisibleWords = Array.from(stageUniqueWordMap.values());
    const f0Course = getFoundationCourse('zh');
    // Cụm H (47): Không tính bài Chặng 0 (`foundation:`) hay bài EN/JA làm tiến độ Chặng 1 ZH
    const realZhMainLessonsCount = progress.completedLessons.filter(
      (k) => !k.startsWith('foundation:') && !k.startsWith('en:') && !k.startsWith('ja:') && !k.startsWith('exam:') && !k.startsWith('lab:') && !k.startsWith('review'),
    ).length;
    const f0Gate = getFoundationGateState('zh', settings.startingLevel ?? 1, realZhMainLessonsCount);
    const f0DoneSet = new Set(getCompletedFoundationNumbers('zh'));
    let assignedCurrent = track === 'co-ban' && activeBand !== '4-6' && stage.id === 1 && !f0Gate.mainPathUnlocked;

    const f0Pct = Math.round((f0Gate.doneCount / Math.max(1, f0Gate.totalCount)) * 100);
    const f0SectionHtml =
      track === 'co-ban' && stage.id === 1
        ? `
          <section class="yw-path-unit" data-stage0-section>
            <div class="yw-path-unit-header is-hero-f0" style="background:linear-gradient(135deg,#0284C7,#0F766E);border-bottom-color:#115E59;">
              <div style="flex:1;min-width:220px;">
                <div style="font-size:12px;font-weight:800;opacity:0.94;letter-spacing:0.05em;text-transform:uppercase;">
                  Chặng 0 · Nền tảng · ${f0Gate.doneCount}/${f0Gate.totalCount} bài ${f0Gate.allDone ? '· Hoàn thành' : f0Gate.skipped ? '· Mở tự do để ôn lại' : ''}
                </div>
                <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(f0Course.stageTitleVi)}</h2>
                <div style="font-size:13.5px;opacity:0.92;">${escapeHtml(f0Course.stageSubtitleVi)}</div>
                <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:var(--ac-bg-soft,#E2E8F0);overflow:hidden;">
                  <div data-f0-progress-bar data-f0-pct="${f0Pct}" style="height:100%;width:${f0Pct}%;background:var(--ac-brand,#0F766E);border-radius:999px;transition:width 0.3s ease;"></div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${
                  !f0Gate.mainPathUnlocked
                    ? `<button type="button" class="ac-guidebook-btn" data-zh-skip-f0 style="background:rgba(255,255,255,0.18);color:#FFFFFF;border-color:rgba(255,255,255,0.45);">
                        <span>Tôi đã biết Pinyin · Bỏ qua →</span>
                      </button>`
                    : `<a href="#/pinyin-lab" class="ac-guidebook-btn"><span>Bảng tra Pinyin</span></a>`
                }
              </div>
            </div>

            <div class="yb-milestone-grid is-cols-2">
              ${f0Course.lessons
                .map((fl) => {
                  const isDone = f0DoneSet.has(fl.lessonNum);
                  const isUnlocked = f0Gate.isLessonUnlocked(fl.lessonNum);
                  const isCurrentF0 = !isDone && isUnlocked && f0Gate.nextLessonNum === fl.lessonNum;
                  const stateCls = isCurrentF0 ? 'is-current' : isDone ? 'is-done' : '';
                  const glyph = isDone ? NODE_SVG.check : isUnlocked ? NODE_SVG.sound : NODE_SVG.lock;
                  const badgeText = isDone
                    ? 'XONG'
                    : f0Gate.skipped
                      ? 'ÔN TỰ DO'
                      : isCurrentF0
                        ? 'BẮT ĐẦU'
                        : !isUnlocked
                          ? 'KHÓA'
                          : '';
                  const inner = `
                    <div class="yb-milestone-ring-wrap">
                      ${renderMilestoneRing(isDone ? 1 : isCurrentF0 ? 0.25 : 0.06, isUnlocked ? '#0284C7' : '#94A3B8')}
                      <div class="yb-milestone-icon">${glyph}</div>
                    </div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">Bài 0.${fl.lessonNum} · ${escapeHtml(fl.shortLabelVi)}</span>
                        ${badgeText ? `<span class="yw-room-pill ${isCurrentF0 ? 'is-active-badge' : ''}" style="padding:1px 7px;font-size:10px;${!isUnlocked ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                      </div>
                      <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(fl.subtitleVi)}</div>
                    </div>
                    <span class="yb-milestone-arrow">${isUnlocked ? UI_STROKE_ICONS.chevronRight : ''}</span>
                  `;
                  return isUnlocked
                    ? `<a href="${escapeHtml(getFoundationRoute('zh', fl.lessonNum))}" class="yb-milestone-card ${stateCls}">${inner}</a>`
                    : `<button type="button" class="yb-milestone-card is-locked" data-zh-locked-msg="Hoàn thành Bài 0.${fl.lessonNum - 1} trước (hoặc bấm 'Tôi đã biết Pinyin · Bỏ qua' ở trên) để mở Bài 0.${fl.lessonNum}." style="text-align:left;">${inner}</button>`;
                })
                .join('')}
            </div>
          </section>
        `
        : '';

    body.innerHTML = `
      ${renderContentLoadErrorBanner(stageLoadErrors, 'Lỗi tải nội dung lộ trình')}
      <!-- Thanh điều khiển Lộ trình tối giản: 4 Chặng + Thanh tìm kiếm & Bộ lọc thu gọn -->
      <div class="ac-path-controls">
        <div class="ac-stage-bar" role="tablist" aria-label="Chọn Chặng học">
          ${curriculum.stages
            .filter((st) => activeBand !== '4-6' || st.id === 1)
            .map((st) => {
              const stNum = st.id as 1 | 2 | 3 | 4;
              const unlocked = stageUnlock.isStageUnlocked(stNum);
              return `
              <button type="button" role="tab" aria-selected="${st.id === stage.id}" aria-disabled="${!unlocked}" ${!unlocked ? 'data-stage-locked="1"' : ''} class="ac-stage-tab ${st.id === stage.id ? 'is-active' : ''}" data-path-stage="${st.id}" style="${!unlocked ? 'opacity:0.65;' : ''}">
                <span>${escapeHtml(SHORT_STAGE_TITLES[st.id] ?? `Chặng ${st.id}`)}</span>${!unlocked ? UI_STROKE_ICONS.lock : ''}
              </button>
            `;
            })
            .join('')}
          ${
            activeBand === '12+' || activeBand === 'adult'
              ? `<a href="#/mastery-path" class="ac-stage-tab is-pro-link"><span>Trọn bộ 10 Bậc</span></a>
                 <a href="#/genz-lab" class="ac-stage-tab is-pro-link"><span>Gen Z · Hot Mạng</span></a>
                 <a href="#/exam-hall" class="ac-stage-tab is-pro-link is-exam-accent"><span>Phòng Thi Thực Tế</span></a>`
              : ''
          }
        </div>

        <div class="ac-path-toolbar">
          <div class="ac-search-wrap">
            <span class="ac-search-icon" aria-hidden="true">${UI_STROKE_ICONS.search}</span>
            <input type="search" data-zh-search class="ac-search-input" value="${escapeHtml(searchQuery)}" placeholder="Tra nhanh Chặng ${stage.id}: Hán tự, Pinyin, nghĩa…" />
          </div>
          <a href="#/dictionary${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ''}" class="btn btn-sm btn-soft" data-open-full-dict style="white-space:nowrap;">Từ điển đầy đủ</a>
          ${
            activeBand !== '4-6'
              ? (() => {
                  const silentOn = isSilentModeActive();
                  const remMin = silentOn ? getSilentModeRemainingMin() : 0;
                  return `<button type="button" class="yc-silent-pill ${silentOn ? 'is-active' : ''}" data-toggle-silent-30m aria-pressed="${silentOn ? 'true' : 'false'}" title="Tắt câu nghe loa to & nói micro trong 30 phút (văn phòng / xe buýt / đêm khuya)">
                    <span>${silentOn ? `Im lặng · ${remMin}p` : 'Im lặng 30p'}</span>
                  </button>`;
                })()
              : ''
          }
          <button type="button" class="btn btn-sm btn-soft ac-filter-toggle-btn" data-path-filters-toggle aria-expanded="${filtersOpen ? 'true' : 'false'}">
            ${UI_STROKE_ICONS.sliders}
            <span>${escapeHtml(bandPolicy.shortLabelVi)} · ${activeBand === 'adult' ? `${settings.dailyGoalMinutes || sessionLimitMin}p/ngày` : `${sessionLimitMin}p`}</span>
            <span class="ac-rail-chevron">${UI_STROKE_ICONS.chevronDown}</span>
          </button>
        </div>

        <div class="ac-path-filters-panel ${filtersOpen ? '' : 'is-collapsed'}" data-path-filters-panel>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div class="ac-segment" role="tablist" aria-label="Đổi ngôn ngữ học" data-path-lang-switcher>
              <button type="button" role="tab" aria-selected="true" class="ac-segment-btn is-active" data-path-switch-lang="zh">${renderLangFlagSvg('zh')}<span>Hoa</span></button>
              <button type="button" role="tab" aria-selected="false" class="ac-segment-btn" data-path-switch-lang="en">${renderLangFlagSvg('en')}<span>Anh</span></button>
              <button type="button" role="tab" aria-selected="false" class="ac-segment-btn" data-path-switch-lang="ja">${renderLangFlagSvg('ja')}<span>Nhật</span></button>
            </div>
            <div class="ac-segment" role="tablist" aria-label="Đổi nhóm tuổi" data-path-age-switcher>
              ${getAllAgeBandPolicies()
                .map(
                  (p) => `
                <button type="button" role="tab" aria-selected="${activeBand === p.band}" class="ac-segment-btn ${activeBand === p.band ? 'is-active' : ''}" data-path-switch-age="${p.band}">
                  ${escapeHtml(p.shortLabelVi)}
                </button>
              `,
                )
                .join('')}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div class="ac-segment" role="tablist" aria-label="Chọn khóa học" data-track-tablist>
              ${TRACK_LABELS.filter((tr) => allowedTracks.includes(tr.id)).map(
                (tr) => `
                <button type="button" role="tab" aria-selected="${track === tr.id}" class="ac-segment-btn ${track === tr.id ? 'is-active' : ''}" data-switch-track="${tr.id}">
                  ${escapeHtml(tr.title)}
                </button>
              `,
              ).join('')}
            </div>
            <span style="font-size:12.5px;font-weight:700;color:var(--ac-muted);" data-path-band-meta>
              ${escapeHtml(bandPolicy.shortLabelVi)} · Phiên ${sessionLimitMin}p · ${visibleTopicEntries.length} chủ đề · ${stageVisibleWords.length} từ phù hợp độ tuổi (100% có audio)
            </span>
          </div>

          ${(() => {
            const lv = settings.startingLevel ?? 1;
            // Cụm J (62) + Lỗi 131 + A12: Banner hiển thị đúng nhịp số từ/bài thực tế theo nhóm tuổi & chặng đang xem
            const lvName =
              activeBand === '4-6'
                ? 'Mầm non (2–3 từ/bài · Nghe & chạm hình)'
                : stage.id >= 3
                  ? `Chặng ${stage.id} (5–6 từ/bài · Nâng cao dần theo tiến độ)`
                  : stage.id === 2
                    ? 'Chặng 2 · Cơ bản (5–6 từ/bài · Bật Pinyin)'
                    : lv <= 1
                      ? 'Nhập môn (5–6 từ/bài · Bật Pinyin)'
                      : lv === 2
                        ? 'Cơ bản (5–6 từ/bài · Bật Pinyin)'
                        : lv === 3
                          ? 'Giao tiếp (Đủ dạng bài)'
                          : lv === 4
                            ? 'Đọc hiểu (Pinyin từ mới)'
                            : 'Chuyên sâu (Ẩn Pinyin mặc định)';
            const reasonMeta: Record<string, { label: string; cta: string; href: string }> = {
              hsk_full: { label: 'Trọn bộ chuẩn HSK · Kim Tự Tháp Toàn Kho', cta: 'Tháp Toàn kho →', href: '#/pyramid?mode=global&goal=hsk_full' },
              work_business: { label: 'Công sở & kinh doanh · Kim Tự Tháp 1→2→3→4+', cta: 'Tháp Công sở →', href: `#/pyramid?mode=goal&goal=work_business&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              travel_crash: { label: 'Du lịch cấp tốc · Kim Tự Tháp 1→2→3→4+ chữ', cta: 'Tháp Du lịch →', href: `#/pyramid?mode=goal&goal=travel_crash&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              daily_life: { label: 'Giao tiếp đời sống · Kim Tự Tháp 1→2→3→4+', cta: 'Tháp Đời sống →', href: `#/pyramid?mode=goal&goal=daily_life&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              taiwan_trad: { label: 'Phồn thể · Đài Loan (TOCFL) · Kim Tự Tháp', cta: 'Tháp Đài Loan →', href: `#/pyramid?mode=goal&goal=taiwan_trad&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              study_abroad: { label: 'Du học & học thuật · Kim Tự Tháp 1→2→3→4+', cta: 'Tháp Du học →', href: `#/pyramid?mode=goal&goal=study_abroad&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              career: { label: 'Công sở & kinh doanh · Kim Tự Tháp 1→2→3→4+', cta: 'Tháp Công sở →', href: `#/pyramid?mode=goal&goal=work_business&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              exam: { label: 'Ôn đều 4 kỹ năng', cta: 'Kiểm tra →', href: '#/mock-test' },
              travel: { label: 'Du lịch cấp tốc · Kim Tự Tháp 1→2→3→4+ chữ', cta: 'Tháp Du lịch →', href: `#/pyramid?mode=goal&goal=travel_crash&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}` },
              culture: { label: 'Ưu tiên đọc hiểu', cta: 'Truyện →', href: '#/stories' },
              brain: { label: 'Ôn tập nhẹ nhàng mỗi ngày', cta: 'Ôn tập →', href: '#/review' },
            };
            const goalKey = settings.learningGoal ?? settings.reason ?? 'brain';
            const r = activeBand === '4-6'
              ? { label: 'Học qua hình ảnh và âm thanh mỗi ngày', cta: 'Truyện tranh →', href: '#/stories' }
              : (reasonMeta[goalKey] ?? reasonMeta.brain);
            const a11yLarge = getAccessibilityPrefs().fontScale === 'large';
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);font-size:12.5px;">
              <div><strong style="color:var(--ac-brand-text);">${escapeHtml(lvName)}</strong> <span style="color:var(--ac-muted);">· ${escapeHtml(adaptInstructionForAgeBand(r.label, activeBand))}</span></div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${
                  activeBand !== '4-6'
                    ? `<button type="button" class="btn btn-sm ${a11yLarge ? 'btn-comm' : 'btn-soft'}" data-toggle-large-font aria-pressed="${a11yLarge ? 'true' : 'false'}" style="padding:4px 10px;font-size:11.5px;min-height:28px;">${a11yLarge ? 'Chữ lớn 55+: BẬT' : 'Chữ lớn 55+'}</button>`
                    : ''
                }
                <a href="${r.href}" style="font-weight:800;color:var(--ac-brand-text);text-decoration:none;white-space:nowrap;">${escapeHtml(r.cta)}</a>
              </div>
            </div>`;
          })()}
        </div>

        <div data-zh-search-results></div>
      </div>

      ${
        toastMsg
          ? `<div style="padding:11px 15px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid rgba(16,185,129,0.35);color:var(--ac-brand-text);font-weight:700;font-size:13.5px;margin-bottom:16px;">${escapeHtml(toastMsg)}</div>`
          : ''
      }

      <!-- Thẻ Điểm bắt đầu / Tiếp tục & Bảo vệ tiến độ Khách -->
      ${(() => {
        const needsF0 = activeBand !== '4-6' && track === 'co-ban' && stage.id === 1 && !f0Gate.mainPathUnlocked;
        const f0Next = f0Gate.nextLessonNum ?? 1;
        let nextTitle = `Chặng 0 · Bài 0.${f0Next} Nhập môn Pinyin & Thanh điệu`;
        let nextSub = 'Bắt đầu từ nền tảng 5 thanh điệu và ghép vần trước khi vào chữ Hán.';
        let nextHref = getFoundationRoute('zh', f0Next);
        const hasAnyProgress = doneNodeSet.size > 0 || duoDoneSet.size > 0;
        if (!needsF0) {
          let foundNext = false;
          for (const entry of visibleTopicEntries) {
            const nextMl = entry.microLessons.find(
              (m) =>
                !doneNodeSet.has(`${track}:t${entry.topic.id}:l${m.lessonIndex}`) &&
                !(track === 'co-ban' && m.lessonIndex === 1 && duoDoneSet.has(entry.topic.id)),
            );
            if (nextMl) {
              nextTitle = `Chủ đề ${entry.topic.id}: ${entry.topic.title} · Phần ${nextMl.lessonIndex}/${entry.microLessons.length}`;
              nextSub = hasAnyProgress
                ? `Tiếp tục ngay từ ${nextMl.labelVi} (${nextMl.words.length} từ trọng tâm).`
                : `Điểm bắt đầu phù hợp trình độ bạn đã chọn (${nextMl.words.length} từ đầu tiên).`;
              nextHref = `#/duo/unit/${entry.topic.id}/${nextMl.lessonIndex}`;
              foundNext = true;
              break;
            }
          }
          if (!foundNext) {
            const firstTopic = visibleTopicEntries[0]?.topic;
            if (activeBand === '4-6') {
              nextTitle = firstTopic ? `Ôn vui Chủ đề ${firstTopic.id}: ${firstTopic.title}` : 'Ôn tập nghe - chạm vui';
              nextSub = 'Bé đã hoàn thành hết các bài của chặng này — có thể chơi lại bài vui hoặc xem truyện ngắn.';
              nextHref = firstTopic ? `#/duo/unit/${firstTopic.id}/1` : '#/stories';
            } else {
              nextTitle = `Bạn đã hoàn thành Chặng ${stage.id}!`;
              nextSub = 'Hãy ôn thẻ SRS đến hạn hoặc thử bài kiểm tra tổng hợp để giữ vững trí nhớ.';
              nextHref = '#/review';
            }
          }
        }
        const guestBanner =
          isGuestMode() && hasAnyProgress && activeBand !== '4-6'
            ? `<div data-path-guest-warning class="yc-guest-strip">
                <span>Đang học chế độ Khách — đăng nhập để đồng bộ tiến độ giữa Điện thoại, iPad &amp; PC.</span>
                <button type="button" class="btn btn-sm btn-soft" data-path-guest-login style="white-space:nowrap;border-color:var(--ac-brand);color:var(--ac-brand-text);padding:4px 12px;min-height:30px;">Đăng nhập</button>
              </div>`
            : '';
        const dailyPlanHtml =
          activeBand !== '4-6'
            ? renderDailyPlanCardHtml(
                buildDailySessionPlan({
                  lang: 'zh',
                  dailyGoalMinutes: settings.dailyGoalMinutes ?? 10,
                  learningGoal: settings.learningGoal,
                  reason: settings.reason,
                  dueCardsCount: filterDueCards(learnedCardsInit, 'due').length,
                  mistakeCount: getMistakeCount(),
                  nextLessonTitle: nextTitle,
                  nextLessonHref: nextHref,
                  isSilentMode: isSilentModeActive(),
                  isPreschool: false,
                }),
              )
            : '';
        const bigUpdateStripHtml =
          activeBand === '12+' || activeBand === 'adult'
            ? `<section class="yc-big-hub-strip" data-big-update-hub aria-label="Hệ sinh thái Nâng cao Yubao">
                <a href="#/pyramid?mode=goal&goal=${encodeURIComponent(settings.learningGoal && settings.learningGoal !== 'kids' ? settings.learningGoal : 'travel_crash')}&level=${Math.max(1, Math.min(5, settings.startingLevel ?? 1))}" class="yc-big-hub-card is-accent">
                  <div class="yc-big-hub-kicker">Mới · 1→2→3→4+ Nối Cầu</div>
                  <div class="yc-big-hub-title">Kim Tự Tháp Theo Nhu Cầu</div>
                  <div class="yc-big-hub-sub">Học hết 1 chữ gốc (1.571 chữ) trước khi lên 2–3–4+ chữ</div>
                </a>
                <a href="#/mastery-path" class="yc-big-hub-card">
                  <div class="yc-big-hub-kicker">N-Chặng · Shared Mastery</div>
                  <div class="yc-big-hub-title">Trọn bộ 10 Bậc</div>
                  <div class="yc-big-hub-sub">300 → 12.000+ từ · tự cộng dồn tiến độ đã học</div>
                </a>
                <a href="#/genz-lab" class="yc-big-hub-card">
                  <div class="yc-big-hub-kicker">60 từ lóng · Mini Quiz</div>
                  <div class="yc-big-hub-title">Gen Z · Hot Mạng Trung</div>
                  <div class="yc-big-hub-sub">Nguồn gốc meme, cảnh báo ngữ cảnh &amp; từ chuẩn</div>
                </a>
                <a href="#/exam-hall" class="yc-big-hub-card">
                  <div class="yc-big-hub-kicker">Tier 1–4 · 2 Camera DET · Ed25519</div>
                  <div class="yc-big-hub-title">Phòng Thi Thực Tế</div>
                  <div class="yc-big-hub-sub">Khóa đồng hồ 4 kỹ năng, Sandbox IME &amp; Hồ Sơ Số</div>
                </a>
              </section>`
            : '';
        return `<section class="clay-card yc-hero-card" data-path-next-action-card>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div style="flex:1;min-width:210px;">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">${hasAnyProgress ? 'Tiếp tục lộ trình' : 'Bắt đầu ngay'}</div>
              <div style="font-size:16.5px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${escapeHtml(nextTitle)}</div>
              <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(nextSub)}</div>
            </div>
            <a href="${escapeHtml(nextHref)}" class="btn btn-comm" data-path-resume-cta style="padding:10px 20px;font-size:14px;">${hasAnyProgress ? 'Tiếp tục học →' : 'Bắt đầu học →'}</a>
          </div>
          ${guestBanner}
        </section>${bigUpdateStripHtml}${dailyPlanHtml}`;
      })()}

      <!-- Lộ trình học Calm Studio -->
      <div>
        ${activeBand === '4-6' ? '' : f0SectionHtml}
        ${visibleTopicEntries
          .map(({ topic: t, microLessons, uniqueWords }, topicIdx) => {
            const displayTopicNum = activeBand === '4-6' || activeBand === '7-11' || t.id >= 100 ? topicIdx + 1 : t.id;
            const totalUnitWords = uniqueWords.length;

            const nodes: PathNodeSpec[] = [];

            // Gom các micro-lesson 5–6 từ thành 2–3 Node chính có Vòng tròn tiến độ (0/N -> N/N)
            const groupOrder: ('core' | 'dialogue' | 'expand')[] = ['core', 'dialogue', 'expand'];
            const addGroupNode = (gKey: 'core' | 'dialogue' | 'expand') => {
              const items = microLessons.filter((m) => m.groupKey === gKey);
              if (items.length === 0) return;
              const isLegacyCoBanFirstDone = (m: TopicMicroLesson) =>
                track === 'co-ban' && m.lessonIndex === 1 && duoDoneSet.has(t.id);
              const doneSteps = items.filter(
                (m) => doneNodeSet.has(`${track}:t${t.id}:l${m.lessonIndex}`) || isLegacyCoBanFirstDone(m),
              ).length;
              const nextSub =
                items.find(
                  (m) => !doneNodeSet.has(`${track}:t${t.id}:l${m.lessonIndex}`) && !isLegacyCoBanFirstDone(m),
                ) ?? items[0];
              const avgWords = Math.round(items.reduce((s, x) => s + x.words.length, 0) / items.length);
              const allDone = doneSteps >= items.length;
              const firstIdx = items[0]?.lessonIndex ?? 1;
              const lastIdx = items[items.length - 1]?.lessonIndex ?? firstIdx;
              nodes.push({
                key: `${track}:t${t.id}:grp:${gKey}`,
                iconSvg: gKey === 'core' ? NODE_SVG.lesson : gKey === 'dialogue' ? NODE_SVG.dialogue : NODE_SVG.expand,
                label: gKey === 'expand' ? `${items[0].groupTitleVi} (Tùy chọn)` : items[0].groupTitleVi,
                // Lỗi 145: Thống nhất mẫu số Phần A–B / tổng N phần giữa Lộ trình và màn hoàn thành
                sub: allDone
                  ? `Xong Phần ${firstIdx}–${lastIdx}/${microLessons.length}`
                  : gKey === 'expand'
                    ? `Nâng cao tùy chọn · Phần ${firstIdx}–${lastIdx}/${microLessons.length} (${doneSteps}/${items.length})`
                    : `Phần ${firstIdx}–${lastIdx}/${microLessons.length} · đã xong ${doneSteps}/${items.length} · ~${avgWords} từ/bài`,
                href: `#/duo/unit/${t.id}/${nextSub.lessonIndex}`,
                done: allDone,
                stepsDone: doneSteps,
                stepsTotal: items.length,
                isDuo: true,
              });
            };

            addGroupNode('core');
            addGroupNode('dialogue');

            // Node Cấu tạo Hán tự (Component Session) — ẩn khỏi mầm non 4–6 tuổi (GỐC 2)
            if (activeBand !== '4-6') {
              const compKey = `${track}:t${t.id}:comp`;
              nodes.push({
                key: compKey,
                iconSvg: NODE_SVG.components,
                label: adaptInstructionForAgeBand('Cấu tạo Hán tự', activeBand),
                sub: activeBand === 'adult' ? 'Bộ thủ & Viết nét' : 'Ghép mảnh & Tập viết',
                href: `#/duo/components/${t.id}`,
                done: doneNodeSet.has(compKey),
                isDuo: true,
              });
            }

            if (groupOrder.includes('expand')) {
              addGroupNode('expand');
            }

            const storyKey = `${track}:t${t.id}:story`;
            nodes.push({
              key: storyKey,
              iconSvg: NODE_SVG.story,
              label: 'Truyện tương tác',
              sub: 'Đọc & chạm tra từ',
              href: `#/stories/${t.id}`,
              done: doneNodeSet.has(storyKey) || doneLessonSet.has(t.readingId ?? `r-t${t.id}`),
            });

            const radioKey = `${track}:t${t.id}:radio`;
            nodes.push({
              key: radioKey,
              iconSvg: NODE_SVG.radio,
              label: 'Radio & Nhập vai',
              sub: 'Luyện tai 2 tốc độ',
              href: `#/radio/${t.id}`,
              done: doneNodeSet.has(radioKey),
            });

            if (activeBand !== '4-6') {
              const legKey = `${track}:t${t.id}`;
              nodes.push({
                key: `leg-${t.id}`,
                iconSvg: NODE_SVG.crown,
                label: 'Huyền Thoại',
                sub: 'Ẩn 100% Pinyin',
                href: `#/duo/legendary/${t.id}`,
                done: legendarySet.has(legKey),
                isLegendary: true,
              });
            }

            const doneCount = nodes.filter((n) => n.done).length;
            const unitPct = Math.round((doneCount / Math.max(1, nodes.length)) * 100);
            const isLegendaryDone = legendarySet.has(`${track}:t${t.id}`);
            const isUnitLockedByF0 = track === 'co-ban' && activeBand !== '4-6' && stage.id === 1 && !f0Gate.mainPathUnlocked;
            const prevTopicEntry = topicIdx > 0 ? visibleTopicEntries[topicIdx - 1] : null;
            const prevCoreMicros = prevTopicEntry
              ? prevTopicEntry.microLessons.filter((m) => m.groupKey === 'core' || m.groupKey === 'dialogue')
              : [];
            const prevCoreDoneCount = prevTopicEntry
              ? prevCoreMicros.filter(
                  (m) =>
                    doneNodeSet.has(`${track}:t${prevTopicEntry.topic.id}:l${m.lessonIndex}`) ||
                    (track === 'co-ban' && m.lessonIndex === 1 && duoDoneSet.has(prevTopicEntry.topic.id)),
                ).length
              : 0;
            const passedTestOutSet = getPassedTestOutTopics('zh');
            const seqLock = evaluateTopicSequenceLock({
              lang: 'zh',
              topicId: t.id,
              topicIdx,
              displayTopicNum,
              prevCoreDone: prevCoreDoneCount,
              prevCoreTotal: Math.max(1, prevCoreMicros.length),
              currentDoneCount: doneCount,
              startingLevel: settings.startingLevel ?? 1,
              isPreschool: activeBand === '4-6',
              isLockedByF0: isUnitLockedByF0,
              passedTestOutSet,
            });
            const showSeqTip = seqLock.locked;

            // Tách rõ 2 tầng: Lưới học chính (tự khớp 1/2/3 cột — 0 lỗ trống) & Khu Luyện tập 1 hàng 3 cột đều tăm tắp
            const coreNodes = nodes.filter((n) => n.isDuo);
            const practiceNodes = nodes.filter((n) => !n.isDuo);
            const coreColsCls = coreNodes.length <= 1 ? 'is-cols-1' : coreNodes.length === 3 ? 'is-cols-3' : 'is-cols-2';
            const dockColsCls = practiceNodes.length <= 1 ? 'is-dock-1' : practiceNodes.length === 2 ? 'is-dock-2' : '';

            const renderNodeCard = (n: PathNodeSpec) => {
              let isCurrent = false;
              if (!assignedCurrent && !seqLock.locked && !n.done && !n.chestKey && !n.isLegendary) {
                isCurrent = true;
                assignedCurrent = true;
              }
              const stateCls = isCurrent
                ? 'is-current'
                : n.done
                  ? 'is-done'
                  : n.isLegendary
                    ? 'is-boss'
                    : '';
              const isHardLocked = isUnitLockedByF0;
              const isSoftLocked = !isUnitLockedByF0 && seqLock.locked;
              const glyph = isHardLocked || isSoftLocked
                ? NODE_SVG.lock
                : n.isLegendary
                  ? NODE_SVG.crown
                  : n.iconSvg;
              const doneBadgeHtml =
                n.done && !isHardLocked
                  ? `<span class="yw-path-node-done-badge" data-node-done-badge aria-hidden="true">${NODE_SVG.check}</span>`
                  : '';
              const ringFrac = isHardLocked || isSoftLocked
                ? 0.04
                : n.done
                  ? 1
                  : typeof n.stepsTotal === 'number' && n.stepsTotal > 0
                    ? (n.stepsDone ?? 0) / n.stepsTotal
                    : isCurrent
                      ? 0.16
                      : 0.06;
              const ringColor = isHardLocked || isSoftLocked ? '#94A3B8' : 'var(--ac-brand)';

              const unitAllDone = doneCount >= nodes.length && nodes.length > 0;
              const badgeText = isHardLocked
                ? 'SAU CHẶNG 0'
                : isSoftLocked
                  ? 'THEO LỘ TRÌNH'
                  : isCurrent
                    ? typeof n.stepsTotal === 'number' && (n.stepsDone ?? 0) > 0
                      ? `TIẾP · ${n.stepsDone}/${n.stepsTotal}`
                      : 'ĐANG HỌC'
                    : n.chestUnlocked
                      ? 'MỞ RƯƠNG'
                      : n.done
                        ? unitAllDone
                          ? 'XONG'
                          : 'ĐÃ HỌC'
                        : '';

              const inner = `
                <div class="yb-milestone-ring-wrap">
                  ${renderMilestoneRing(ringFrac, ringColor)}
                  <div class="yb-milestone-icon">${glyph}</div>
                  ${doneBadgeHtml}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(n.label)}</span>
                    ${badgeText ? `<span class="yw-room-pill ${n.isLegendary ? 'is-legendary' : ''}" style="padding:1px 7px;font-size:10px;${isHardLocked || isSoftLocked ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                  </div>
                  ${n.sub ? `<div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(n.sub)}</div>` : ''}
                </div>
                <span class="yb-milestone-arrow">${isHardLocked ? '' : UI_STROKE_ICONS.chevronRight}</span>
              `;

              if (isHardLocked) {
                return `<button type="button" class="yb-milestone-card is-locked" data-zh-locked-msg="Hoàn thành Chặng 0 Pinyin ở trên (hoặc bấm 'Tôi đã biết Pinyin · Bỏ qua') để mở khóa Chủ đề ${t.id}!" style="text-align:left;">${inner}</button>`;
              }
              if (isSoftLocked) {
                return `<button type="button" class="yb-milestone-card is-seq-locked" data-zh-locked-msg="${escapeHtml(seqLock.reasonVi)}" data-seq-topic-id="${t.id}" style="text-align:left;">${inner}</button>`;
              }
              return n.chestKey
                ? `<button type="button" class="yb-milestone-card ${n.chestUnlocked ? 'is-current' : n.done ? 'is-done' : ''}" data-claim-chest="${escapeHtml(n.chestKey)}" ${n.chestUnlocked ? '' : 'disabled'}>${inner}</button>`
                : `<a href="${escapeHtml(n.href ?? '#/path')}" class="yb-milestone-card ${stateCls}">${inner}</a>`;
            };

            return `
              <section class="yw-path-unit" data-topic-section="${t.id}">
                <div class="yw-path-unit-header stage-${stage.id} ${isUnitLockedByF0 ? 'is-locked-unit' : ''}">
                  <div style="flex:1;min-width:220px;">
                    <div style="font-size:12px;font-weight:800;opacity:0.92;letter-spacing:0.05em;text-transform:uppercase;">
                      Chặng ${stage.id} · Chủ đề ${displayTopicNum} · ${totalUnitWords} từ · ${doneCount}/${nodes.length} ${isLegendaryDone ? '· Huyền Thoại' : ''}${seqLock.passedTestOut ? ' · Đã vượt cấp' : ''}
                    </div>
                    <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(t.title)}</h2>
                    <div style="font-size:13.5px;opacity:0.94;">${escapeHtml(t.subtitle)}</div>
                    <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:var(--ac-bg-soft,#E2E8F0);overflow:hidden;">
                      <div style="height:100%;width:${unitPct}%;background:var(--ac-brand,#0F766E);border-radius:999px;transition:width 0.3s ease;"></div>
                    </div>
                  </div>
                  <button type="button" class="ac-guidebook-btn" data-open-guidebook="${t.id}" data-open-guidebook-seq="${displayTopicNum}">
                    ${NODE_SVG.book}
                    <span>Sổ tay</span>
                  </button>
                </div>

                ${
                  showSeqTip
                    ? `<div class="yc-seq-lock-bar" data-seq-lock-bar="${t.id}">
                        <span>🔒 <strong>Học tuần tự:</strong> ${escapeHtml(seqLock.reasonVi)}</span>
                        <button type="button" class="btn btn-sm btn-soft" data-topic-testout="${t.id}" data-topic-testout-title="${escapeHtml(t.title)}" style="white-space:nowrap;border-color:var(--ac-brand);color:var(--ac-brand-text);padding:4px 11px;min-height:30px;">Thi vượt cấp (Test Out) →</button>
                      </div>`
                    : ''
                }

                <div class="yb-milestone-grid ${coreColsCls}">
                  ${coreNodes.map(renderNodeCard).join('')}
                </div>

                ${
                  practiceNodes.length > 0
                    ? `<div class="yb-practice-section">
                        <div class="yb-practice-label">
                          <span>Luyện tập &amp; Ứng dụng</span>
                          <span>${practiceNodes.filter((p) => p.done).length}/${practiceNodes.length} hoàn thành</span>
                        </div>
                        <div class="yb-practice-dock ${dockColsCls}">
                          ${practiceNodes.map(renderNodeCard).join('')}
                        </div>
                      </div>`
                    : ''
                }
              </section>
            `;
          })
          .join('')}

        ${
          stage.topics.filter((t) => isUnitAllowedForAgeBand('zh', stage.id, t.id, activeBand)).length === 0
            ? `<section class="clay-card" data-path-empty-stage style="padding:22px;text-align:center;margin-bottom:18px;">
                <h3 style="margin:0 0 6px;font-size:17px;color:var(--ac-ink);">Chặng ${stage.id} chưa có bài phù hợp nhóm tuổi này</h3>
                <p style="margin:0 0 12px;font-size:13.5px;color:var(--ac-muted);">Hãy quay về Chặng 1 để tiếp tục các bài học phù hợp độ tuổi của bạn.</p>
                <button type="button" class="btn btn-sm btn-comm" data-path-stage="1">Về Chặng 1 →</button>
              </section>`
            : ''
        }

        ${
          activeBand === '4-6'
            ? ''
            : `<div class="clay-card" style="padding:20px 22px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:24px;border-color:var(--ac-purple);">
          <div style="display:flex;align-items:center;gap:14px;">
            <div style="width:48px;height:48px;border-radius:14px;background:var(--ac-purple);color:#FFF;display:flex;align-items:center;justify-content:center;flex:none;">${NODE_SVG.trophy}</div>
            <div>
              <div style="font-weight:800;font-size:16px;color:var(--ac-ink);">Kiểm tra tổng hợp · Chặng ${stage.id}</div>
              <div style="font-size:13px;color:var(--ac-muted);">Tổng ôn 4 kỹ năng Chặng ${stage.id}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              activeBand === '12+' || activeBand === 'adult'
                ? `<a href="#/mastery-path" class="btn btn-sm btn-soft">Trọn bộ 10 Bậc</a>
                   <a href="#/genz-lab" class="btn btn-sm btn-soft">Gen Z Hot Mạng</a>
                   <a href="#/exam-hall" class="btn btn-sm btn-comm">Phòng Thi Thực Tế →</a>`
                : ''
            }
            <a href="#/mock-test" class="btn btn-sm btn-write">Vào phòng thi thử →</a>
          </div>
        </div>`
        }
      </div>
    `;

    body.querySelector<HTMLButtonElement>('[data-path-filters-toggle]')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const panel = body.querySelector<HTMLElement>('[data-path-filters-panel]');
      if (!panel) return;
      filtersOpen = !filtersOpen;
      panel.classList.toggle('is-collapsed', !filtersOpen);
      btn.setAttribute('aria-expanded', filtersOpen ? 'true' : 'false');
    });

    body.querySelector<HTMLButtonElement>('[data-toggle-silent-30m]')?.addEventListener('click', () => {
      toggleSilentMode30Min();
      toastMsg = isSilentModeActive()
        ? 'Đã bật Chế độ Im lặng 30 phút — tạm bỏ qua bài bắt nói micro & nghe mù loa to.'
        : 'Đã tắt Chế độ Im lặng — mở lại đầy đủ bài nghe & nói micro.';
      render();
    });

    body.querySelector<HTMLButtonElement>('[data-toggle-large-font]')?.addEventListener('click', () => {
      const cur = getAccessibilityPrefs().fontScale;
      const next = setFontScale(cur === 'large' ? 'normal' : 'large');
      toastMsg = next.fontScale === 'large'
        ? 'Đã bật Chế độ Chữ lớn 55+ (cỡ chữ & vùng chạm mở rộng).'
        : 'Đã đưa cỡ chữ về chuẩn mặc định.';
      render();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-topic-testout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = Number(btn.dataset.topicTestout);
        const title = btn.dataset.topicTestoutTitle || `Chủ đề ${tid}`;
        if (!Number.isInteger(tid) || tid <= 0) return;
        openConfirmActionModal({
          modalKey: `zh-testout-${tid}`,
          titleVi: `Mở khóa vượt cấp: ${title}?`,
          bodyVi:
            'Nếu bạn đã vững kiến thức chủ đề trước, hãy xác nhận mở khóa Chủ đề này để vào học hoặc thử thách Huyền Thoại ngay.',
          confirmLabelVi: 'Mở khóa & Vào học ngay',
          cancelLabelVi: 'Học tiếp theo thứ tự',
          onConfirm: () => {
            markTopicTestOutPassed('zh', tid);
            toastMsg = `Đã mở khóa vượt cấp ${title}.`;
            render();
          },
        });
      });
    });

    const zhSearchBox = body.querySelector<HTMLInputElement>('[data-zh-search]');
    const zhSearchResultsEl = body.querySelector<HTMLElement>('[data-zh-search-results]');
    let zhExtraSearchCache: WordItem[] | null = null;
    let zhExtraSearchLoading = false;
    const matchZhWord = (w: WordItem, q: string) =>
      matchesAccentInsensitive(w.hanzi, q) ||
      matchesAccentInsensitive(formatHanziForDisplay(w.hanzi), q) ||
      matchesAccentInsensitive(w.pinyin, q) ||
      matchesAccentInsensitive(w.meaningVi, q);

    const ensureZhExtraSearchWords = () => {
      if (zhExtraSearchCache !== null || zhExtraSearchLoading) return;
      zhExtraSearchLoading = true;
      const stagesToLoad = activeBand === '4-6' ? [] : [1, 2, 3, 4].filter((s) => s !== stage.id);
      const promises: Array<Promise<WordItem[]>> = stagesToLoad.map((s) =>
        withContentFallback(
          'LearningPathScreen:extraSearch',
          `stage-${s}/words.json`,
          loadStageWords(s),
          [] as WordItem[],
        ),
      );
      // Với hồ sơ 12+/adult, nạp đủ toàn bộ kho BCT & Nâng cao (4 chặng) để tra được mọi từ như qiye -> 企业 ở bất kỳ chặng/khoá nào
      if (activeBand === '12+' || activeBand === 'adult') {
        for (const extraTrack of ['bct', 'nang-cao'] as const) {
          for (const st of [1, 2, 3, 4] as const) {
            if (track === extraTrack && st === stage.id) continue;
            promises.push(
              withContentFallback(
                'LearningPathScreen:extraSearch',
                `${extraTrack}/stage-${st}/words.json`,
                loadStageWords(st, extraTrack),
                [] as WordItem[],
              ),
            );
          }
        }
      }
      void Promise.all(promises).then((chunks) => {
        const seen = new Set(stageVisibleWords.map((w) => w.id));
        const extra: WordItem[] = [];
        for (const list of chunks) {
          // Với hồ sơ 12+, cho phép tra từ điển toàn kho (kể cả từ kinh tế trung tính như 企业 trong BCT) miễn không vi phạm nội dung nhạy cảm;
          // 4-6 và 7-11 không bao giờ nạp BCT nên tuyệt đối sạch từ doanh nghiệp.
          const safeList =
            activeBand === '12+'
              ? list.filter((w) => !evaluateTextAgeGate(`${w.hanzi} ${w.meaningVi}`, '12+'))
              : filterZhWordsForAgeBand(list, activeBand);
          for (const w of safeList) {
            if (!seen.has(w.id)) {
              seen.add(w.id);
              extra.push(w);
            }
          }
        }
        zhExtraSearchCache = extra;
        zhExtraSearchLoading = false;
        if (searchQuery.trim().length >= 1) renderZhSearchResults();
      });
    };

    const renderZhSearchResults = () => {
      if (!zhSearchResultsEl) return;
      const trimmed = searchQuery.trim();
      if (trimmed.length < 1) {
        zhSearchResultsEl.innerHTML = '';
        return;
      }
      const allowedWords = stageVisibleWords;
      let hits = allowedWords.filter((w) => matchZhWord(w, trimmed)).slice(0, 12);
      if (hits.length === 0 && trimmed.length >= 2) {
        if (zhExtraSearchCache) {
          hits = zhExtraSearchCache.filter((w) => matchZhWord(w, trimmed)).slice(0, 12);
        } else {
          ensureZhExtraSearchWords();
          zhSearchResultsEl.innerHTML = `<div class="clay-card" data-zh-search-loading style="margin-top:8px;padding:12px;font-size:13px;color:var(--ac-muted);">Đang tìm “${escapeHtml(trimmed)}” trên toàn bộ các chặng &amp; chuyên đề…</div>`;
          return;
        }
      }
      // Tôn trọng công tắc tắt Pinyin (Wave 15 #11), đồng thời cung cấp nút bật lại Pinyin 1 chạm khi đang tắt
      const showPy = activeBand === '4-6' || settings.pinyinMode !== 'off';
      if (hits.length === 0) {
        const fuzzyPool = zhExtraSearchCache ? [...allowedWords, ...zhExtraSearchCache] : allowedWords;
        const fuzzy = findFuzzySuggestions(trimmed, fuzzyPool, (w) => [w.hanzi, w.pinyin, w.meaningVi], 4);
        const scopeDesc =
          activeBand === '4-6'
            ? `Chặng ${stage.id} (nhóm 4–6 tuổi)`
            : 'toàn bộ các chặng & khoá phù hợp độ tuổi';
        zhSearchResultsEl.innerHTML = `<div class="clay-card" data-zh-search-empty style="margin-top:8px;padding:12px;font-size:13px;color:var(--ac-muted);">
          <div>Không tìm thấy từ khớp “${escapeHtml(trimmed)}” trong ${scopeDesc}. Thử gõ nghĩa Việt ngắn hơn hoặc chữ Hán khác nhé.</div>
          ${
            fuzzy.length > 0
              ? `<div data-search-fuzzy-box style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                   <span style="font-size:12px;font-weight:800;color:var(--ac-ink);">Có phải bạn muốn tìm:</span>
                   ${fuzzy
                     .map(
                       (w) => `<button type="button" class="btn btn-sm btn-soft" data-zh-search-suggest="${escapeHtml(w.meaningVi)}" style="padding:3px 9px;font-size:12px;">${escapeHtml(formatHanziForDisplay(w.hanzi))} · ${escapeHtml(w.meaningVi)}</button>`,
                     )
                     .join('')}
                 </div>`
              : ''
          }
        </div>`;
        zhSearchResultsEl.querySelectorAll<HTMLButtonElement>('[data-zh-search-suggest]').forEach((sb) => {
          sb.addEventListener('click', () => {
            searchQuery = sb.dataset.zhSearchSuggest ?? '';
            if (zhSearchBox) zhSearchBox.value = searchQuery;
            renderZhSearchResults();
          });
        });
        return;
      }
      zhSearchResultsEl.innerHTML = `
        <div class="clay-card" style="margin-top:8px;padding:12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Tìm thấy ${hits.length} kết quả (chạm để nghe phát âm):</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <a href="#/dictionary?q=${encodeURIComponent(trimmed)}" class="btn btn-sm btn-soft" style="padding:3px 9px;font-size:11.5px;">Xem chi tiết trong Từ điển →</a>
              ${!showPy ? `<button type="button" class="btn btn-sm btn-soft" data-zh-search-enable-py style="padding:3px 9px;font-size:11.5px;">Đang ẩn Pinyin · Bật Pinyin</button>` : ''}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;">
            ${hits
              .map((w) => {
                const visualHtml =
                  activeBand === '4-6'
                    ? renderVisualCueTileHtml(w.meaningVi, w.hanzi, 40)
                    : renderConceptVisualBadgeHtml(w.meaningVi, w.hanzi, 34, w.partOfSpeech ?? '');
                return `
              <button type="button" class="yw-match-card" data-zh-search-speak="${escapeHtml(w.hanzi)}" data-zh-search-audio="${escapeHtml(w.audio ?? '')}" style="min-height:72px;padding:8px 10px;align-items:flex-start;text-align:left;">
                <div style="display:flex;align-items:center;gap:8px;width:100%;">
                  ${visualHtml}
                  <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                    <span class="hanzi" style="font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(w.hanzi))}</span>
                    ${showPy ? `<span class="pinyin" style="font-size:12px;">${colorizeTonePinyin(w.pinyin)}</span>` : ''}
                  </div>
                  <span data-card-speaker aria-hidden="true" style="width:24px;height:24px;border-radius:7px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:var(--ac-brand-soft);color:var(--ac-brand-text);">${NODE_SVG.speaker}</span>
                </div>
                <span style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;margin-top:3px;">${escapeHtml(w.meaningVi)}</span>
              </button>
            `;
              })
              .join('')}
          </div>
        </div>`;
      zhSearchResultsEl.querySelector<HTMLButtonElement>('[data-zh-search-enable-py]')?.addEventListener('click', () => {
        settings.pinyinMode = 'all';
        void saveSettings({ pinyinMode: 'all' });
        renderZhSearchResults();
      });
      zhSearchResultsEl.querySelectorAll<HTMLElement>('[data-zh-search-speak]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = btn.dataset.zhSearchAudio;
          const hz = btn.dataset.zhSearchSpeak ?? '';
          if (a) {
            void audioService.play(a, 0.95).then((ok) => {
              if (!ok && hz) speakChineseTts(hz, 0.92);
            });
          } else if (hz) {
            speakChineseTts(hz, 0.92);
          }
        });
      });
    };
    renderZhSearchResults();
    zhSearchBox?.addEventListener('compositionstart', () => {
      isComposingSearch = true;
    });
    zhSearchBox?.addEventListener('compositionend', (e) => {
      isComposingSearch = false;
      searchQuery = (e.target as HTMLInputElement).value;
      renderZhSearchResults();
    });
    zhSearchBox?.addEventListener('input', (e) => {
      if (isComposingSearch || (e as InputEvent).isComposing) return;
      searchQuery = (e.target as HTMLInputElement).value;
      renderZhSearchResults();
    });

    body.querySelectorAll<HTMLElement>('[data-path-switch-lang]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextLang = b.dataset.pathSwitchLang as ActiveLanguage | undefined;
        if (!nextLang || nextLang === 'zh') return;
        const targetHref = `#/${nextLang}/path`;
        safeSessionSetItem('yubao-explicit-school-switch', '1');
        const liveSettings = await ensureSettings().catch(() => settings);
        const patch: Partial<typeof settings> = { activeLang: nextLang };
        if (!liveSettings.onboardingDone || (liveSettings.onboardingVersion ?? 0) < CURRENT_ONBOARDING_VERSION) {
          patch.onboardingDone = true;
          patch.onboardingVersion = CURRENT_ONBOARDING_VERSION;
        }
        await saveSettings(patch, { isNavigation: true }).catch(() => {});
        void triggerBackgroundSync(`LearningPath:switchLang:${nextLang}`);
        if (window.location.hash !== targetHref) {
          window.location.hash = targetHref;
        } else {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      });
    });

    body.querySelectorAll<HTMLElement>('[data-path-switch-age]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextBand = normalizeAgeBand(b.dataset.pathSwitchAge);
        if (!nextBand || nextBand === activeBand) return;
        openParentGateModal({
          actionLabelVi: `đổi nhóm tuổi hồ sơ sang "${getAgeBandPolicy(nextBand).labelVi}"`,
          requireFresh: true,
          onPass: async () => {
            await switchAgeBandSafely(nextBand).catch(() => {});
            void triggerBackgroundSync(`LearningPath:switchAge:${nextBand}`);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          },
        });
      });
    });

    body.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((list) => {
      list.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
        const curIdx = tabs.indexOf(document.activeElement as HTMLElement);
        if (curIdx < 0 || tabs.length < 2) return;
        ev.preventDefault();
        const nextIdx = (curIdx + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIdx]?.focus();
        tabs[nextIdx]?.click();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-path-stage]').forEach((b) => {
      b.addEventListener('click', async () => {
        const targetStage = (Number(b.dataset.pathStage) || 1) as 1 | 2 | 3 | 4;
        if (!stageUnlock.isStageUnlocked(targetStage)) {
          const msg = stageUnlock.lockReasonVi(targetStage);
          toastMsg = msg;
          showViewportLockedToast(msg, b);
          return;
        }
        activeStageId = targetStage;
        try {
          window.sessionStorage?.setItem(stageSessionKey(track), String(activeStageId));
        } catch {
          // ignore
        }
        await ensureStageData(activeStageId);
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-switch-track]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextTrack = b.dataset.switchTrack as CurriculumTrack;
        if (!nextTrack || nextTrack === track) return;
        const mySeq = ++trackSwitchSeq;
        const prevTrack = track;
        const applySwitch = async () => {
          await saveSettings({ track: nextTrack });
          const nextCur = await loadCurriculum(nextTrack);
          const nextStage = nextCur.stages[0]?.id ?? 1;
          track = nextTrack;
          curriculum = nextCur;
          stageWordsCache = new Map();
          stageLessonsCache = new Map();
          activeStageId = nextStage;
          try {
            window.sessionStorage?.setItem(stageSessionKey(nextTrack), String(nextStage));
          } catch {
            // ignore
          }
          await ensureStageData(activeStageId, nextTrack);
        };
        try {
          await applySwitch();
          if (mySeq !== trackSwitchSeq) return;
          toastMsg = `Đã chuyển khóa học sang ${TRACK_LABELS.find((x) => x.id === track)?.title ?? track}.`;
        } catch {
          // D1: Nếu bộ nhớ trình duyệt vừa đóng kết nối IDB giữa lúc đổi lộ trình Trung,
          // đặt lại kết nối và thử lại đúng 1 lần trước khi hiện thông báo nhẹ (0 văng lỗi trắng màn hình).
          resetDbHandle();
          try {
            await applySwitch();
            if (mySeq !== trackSwitchSeq) return;
            toastMsg = `Đã chuyển khóa học sang ${TRACK_LABELS.find((x) => x.id === track)?.title ?? track}.`;
          } catch {
            if (mySeq !== trackSwitchSeq) return;
            track = prevTrack;
            toastMsg = 'Chưa đổi được khóa học lúc này do bộ nhớ trình duyệt tạm gián đoạn — bạn thử bấm lại nhé.';
          }
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-open-guidebook]').forEach((b) => {
      b.addEventListener('click', () => {
        const tid = Number(b.dataset.openGuidebook);
        const seq = Number(b.dataset.openGuidebookSeq) || tid;
        const entry = visibleTopicEntries.find((x) => x.topic.id === tid);
        const topic = entry?.topic ?? stage.topics.find((x) => x.id === tid);
        const lockedByF0 = activeBand !== '4-6' && track === 'co-ban' && stage.id === 1 && !f0Gate.mainPathUnlocked;
        if (topic) void openGuidebook(topic, entry?.microLessons ?? microByTopic.get(tid) ?? [], lockedByF0, seq, entry?.uniqueWords);
      });
    });

    body.querySelector('[data-zh-skip-f0]')?.addEventListener('click', () => {
      // Cụm L (101): Xác nhận trước khi bỏ qua Chặng 0 tránh chạm nhầm nhảy Chặng 1
      openConfirmActionModal({
        modalKey: 'skip-f0',
        titleVi: 'Bỏ qua Chặng 0 Pinyin và mở ngay Chặng 1?',
        bodyVi:
          'Toàn bộ Chặng 1 sẽ mở khóa ngay. Các bài Chặng 0 chưa làm sẽ chuyển sang trạng thái "Ôn tự do" để bạn quay lại học bất cứ lúc nào.',
        confirmLabelVi: 'Xác nhận bỏ qua',
        cancelLabelVi: 'Ở lại Chặng 0',
        onConfirm: () => {
          skipFoundationStage('zh');
          void triggerBackgroundSync('LearningPath:zh:skipF0');
          toastMsg = 'Đã bỏ qua Chặng 0 Pinyin — Toàn bộ Chặng 1 đã mở khóa! Các bài Chặng 0 vẫn mở tự do để ôn lại.';
          render();
        },
      });
    });

    body.querySelectorAll<HTMLElement>('[data-zh-locked-msg]').forEach((b) => {
      b.addEventListener('click', () => {
        const msg = b.dataset.zhLockedMsg ?? 'Hoàn thành Chặng 0 trước hoặc bấm Bỏ qua để mở khóa.';
        toastMsg = msg;
        showViewportLockedToast(msg, b);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-claim-chest]').forEach((b) => {
      b.addEventListener('click', () => {
        const cKey = b.dataset.claimChest;
        if (!cKey) return;
        if (!eligibleChestKeys.has(cKey)) {
          toastMsg = 'Hoàn thành chặng từ nền tảng của chủ đề để mở rương nhé.';
          render();
          return;
        }
        // Part 4: Xác nhận trước khi mở Rương thưởng
        openConfirmActionModal({
          modalKey: `open-chest-${cKey}`,
          titleVi: 'Mở Rương Ngọc & Boost ×2?',
          bodyVi: 'Bạn sẽ nhận ngay +25 Ngọc học tập và kích hoạt XP Boost ×2 trong 15 phút cho tài khoản này.',
          confirmLabelVi: 'Mở rương ngay (+25 Ngọc)',
          cancelLabelVi: 'Để sau',
          onConfirm: async () => {
            // Kiểm tra tươi & chốt nhận rương nguyên tử (chống nhận trùng từ tab thứ 2 / render cũ — DT2-073 H200/H201)
            if (!tryClaimPathChest(cKey)) {
              toastMsg = 'Rương thưởng này đã được nhận rồi.';
              render();
              return;
            }
            const boostBefore = getXpBoostRemainingSec();
            activateXpBoost(15, { source: 'legendary' });
            const boostAfter = getXpBoostRemainingSec();
            progress = await earnGems(25);
            void triggerBackgroundSync('LearningPath:claimChest');
            audioService.playSfx('coin');
            toastMsg =
              boostAfter > 0
                ? boostBefore > 0
                  ? `Đã mở Rương Thưởng: +25 Ngọc và gia hạn XP Boost ×2 (còn ${Math.ceil(boostAfter / 60)} phút).`
                  : 'Đã mở Rương Thưởng: +25 Ngọc và kích hoạt XP Boost ×2 trong 15 phút.'
                : 'Đã mở Rương Thưởng: +25 Ngọc (XP Boost ×2 hôm nay đã dùng hết giới hạn).';
            render();
          },
        });
      });
    });

    body.querySelector('[data-path-guest-login]')?.addEventListener('click', () => {
      openAuthModalWithComplianceGate(settings, {
        initialTab: 'google',
        titleVi: 'Đăng nhập & đồng bộ tiến độ học',
        subtitleVi: 'Giữ an toàn toàn bộ tiến trình trên Điện thoại · iPad · Laptop.',
        onSuccess: () => {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        },
      });
    });

    // Mount thẻ Phân tích điểm yếu & Gợi ý học (chỉ lấy từ đã hoàn thành làm bể drill; bổ sung từ FSRS khi đang xem Chặng 2+)
    cleanupAdvisorCard?.();
    cleanupAdvisorCard = null;
    const advSlot = body.querySelector<HTMLElement>('[data-weakness-advisor-slot]');
    if (advSlot && activeBand !== '4-6') {
      const taughtZhForAdvisor: WordItem[] = [];
      const seenAdv = new Set<string>();
      for (const entry of visibleTopicEntries) {
        for (const ml of entry.microLessons) {
          const doneKey = `${track}:t${entry.topic.id}:l${ml.lessonIndex}`;
          if (doneNodeSet.has(doneKey) || (track === 'co-ban' && ml.lessonIndex === 1 && duoDoneSet.has(entry.topic.id))) {
            for (const w of ml.words) {
              if (!seenAdv.has(w.id)) {
                seenAdv.add(w.id);
                taughtZhForAdvisor.push(w);
              }
            }
          }
        }
      }
      if (taughtZhForAdvisor.length < 4 && learnedCardsInit.length > 0) {
        for (const c of learnedCardsInit) {
          if (c.tags.some((t) => t.startsWith('en-') || t.startsWith('ja-'))) continue;
          if (!c.hanzi || !c.meaningVi || seenAdv.has(c.itemId)) continue;
          seenAdv.add(c.itemId);
          taughtZhForAdvisor.push({
            id: c.itemId,
            hanzi: c.hanzi,
            pinyin: c.pinyin,
            meaningVi: c.meaningVi,
            radical: '',
            level: 1,
            audio: c.audio,
            examples: c.example ? [c.example] : [],
          });
        }
      }
      cleanupAdvisorCard = mountWeaknessAdvisorCard(advSlot, {
        lang: 'zh',
        ageBand: activeBand,
        variant: 'compact',
        taughtZhWords: taughtZhForAdvisor,
      });
    }
  };

  render();

  return () => {
    disposed = true;
    guidebookSeq += 1;
    cleanupAdvisorCard?.();
    closeGuidebook();
    audioService.stop();
  };
}
