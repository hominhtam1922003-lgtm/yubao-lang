import { isAtomAudioPending, isPendingAudioPlayback } from '../core/audioReviewPolicy';
import { getStorageOwnerRevision } from '../core/storageOwner';
import { captureResetIntent, resetIntentIsCurrent, resetIntentWarning, type ResetContext, type ResetScope, type ResetIntent } from '../core/dataResetConfirmation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Flame,
  Lock,
  LogOut,
  Moon,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  FOREST_LANGUAGES,
  getCorpusMeta,
  type CompiledCorpus,
  type CompiledLesson,
  type LangId,
  type LockMode,
  type WorldRing,
  type WorldTier,
} from '../core/types';
import {
  AGE_GROUPS,
  getAgeGroupSpec,
  PAPER_TONES,
  type AgeGroup,
  type FamilyProfileSlot,
  type LearnerProfile,
  type PaperTone,
} from '../core/profileStore';
import {
  BLITZ_REVIEW_SIZE,
  planBlitzReview,
  cleanShortGloss,
  computeStudyStreak,
  getLocalDateKey,
  getActiveProgressProfileId,
  type EvaluatedTreeState,
  type ProgressSnapshot,
  type ReviewGrade,
} from '../core/worldStore';
import { playHanziAudio } from '../core/audio';
import { playBookChime, playPageFlipSound } from '../core/pageSound';
import { startReviewPass, inspectReviewPass, rateReviewPass, type ReviewPass, lessonMatchesTheme, verifiedStudyAtoms, planThemeLessons, studyGate, themeCoverage, topicReviewMasteredAtoms, verifiedThemeReviewIds, reviewEligibility } from '../core/lessonIntegrity';
import { planTopicTargets, readTopicResume, validateTopicResume } from '../core/topicTargetRuntime';
import { planTopicPathway, type TopicPathwayRequest, type TopicPathwayTier } from '../core/topicPathway';
import { TopicTargetPanel } from './TopicTargetPanel';
import { PlacementPanel } from './PlacementPanel';
import {resolveLastOpenLesson} from '../core/resumeStore';
import { describeCurriculumStatus } from '../core/progressionPresentation';
import { describeAuthStorage, type AuthSessionState } from '../core/authClient';
import {
  computeMemoryTelemetry,
  getCardRetrievability,
  previewFsrs5Intervals,
} from '../core/fsrsEngine';
import { buildSmartFsrsQueue, getTopConfusedPairs } from '../core/adaptiveEngine';
import { reviewDeadlines, subscribeReviewClock } from '../core/reviewClock';
import { MagneticButton } from './LuxuryMotionFX';
import { ScriptAtlasPanel } from './ScriptAtlasPanel';
import { ExamCertPanel } from './ExamCertPanel';
import { ErrorRepairRoom, FamilyAndBadgesSection } from './ErrorRepairAndFamily';
import { StudyAudioPlayer, type StudyAudioPlayerHandle } from './StudyAudioPlayer';
import { AudioRateSelect } from './AudioRateSelect';
import { CatalogAudioNotice } from './CatalogAudioNotice';
import { MAX_PROGRESS_BACKUP_BYTES, type captureProgressBackup } from '../core/backupImport';
import { LocalRecoveryPanel } from './LocalRecoveryPanel';

export type TocPanel = 'chapters' | 'themes' | 'atlas' | 'review' | 'exam' | 'search' | 'blitz' | 'audit' | 'profile' | 'placement';

interface TableOfContentsSpreadProps {
  corpus: CompiledCorpus;
  evalState: EvaluatedTreeState;
  progress: ProgressSnapshot;
  profile: LearnerProfile;
  familyProfiles: FamilyProfileSlot[];
  authSession: AuthSessionState;
  boardGradient: string;
  activePanel: TocPanel;
  onSelectPanel: (panel: TocPanel) => void;
  onUpdateProfile: (patch: Partial<LearnerProfile>) => void;
  onSwitchFamilyProfile: (slot: FamilyProfileSlot) => void;
  onAddFamilyProfile: (label: string, ageGroup: AgeGroup) => void;
  onRemoveFamilyProfile?: (slotId: string) => void;
  onImportBackup: (file: File) => void;
  onCaptureBackup: () => ReturnType<typeof captureProgressBackup>;
  onRepairAnswer: (atomId: string, pickedId: string) => boolean;
  onRecordConfusion: (expectedId: string, wrongId: string) => void;
  onToggleBookmark?: (atomId: string) => void;
  onAuthSuccess: (session: AuthSessionState) => void;
  onLogout: () => Promise<void>;
  onOpenLesson: (lesson: CompiledLesson, theme?: { id: string; tier: number }, wordId?: string) => void;
  initialPathwayTheme?: {themeId:string; tier:TopicPathwayTier}|null;
  onLeavePathwayTheme?:()=>void;
  onOpenPathwayLesson:(request:TopicPathwayRequest)=>void;
  onStartFromBeginning: () => void;
  onReviewGrade: (atomId: string, grade: ReviewGrade) => boolean;
  onTopicProgress: (progress:ProgressSnapshot)=>void;
  onResetProgress: () => void;
  onEraseAllData: () => void;
  onCloseBook: () => void;
  onOpenAccount?: () => void;
  onReturnToShelf: () => void;
  onToggleFoley: () => void;
  onToggleAmbiance: () => void;
  onSelectPaperTone: (tone: PaperTone) => void;
  progressByLang?: Record<LangId, { lessons: number; xp: number; due: number }>;
  onSwitchBookLang?: (lang: LangId) => void;
  onNotify: (msg: string) => void;
}

const PAGE_SIZE = 8;

export function TableOfContentsSpread({
  corpus,
  evalState,
  progress,
  profile,
  familyProfiles,
  authSession,
  activePanel,
  onSelectPanel,
  onUpdateProfile,
  onSwitchFamilyProfile,
  onAddFamilyProfile,
  onRemoveFamilyProfile,
  onImportBackup,
  onCaptureBackup,
  onRepairAnswer,
  onRecordConfusion,
  onToggleBookmark,
  onLogout,
  onOpenLesson,
  initialPathwayTheme,
  onLeavePathwayTheme,
  onOpenPathwayLesson,
  onStartFromBeginning,
  onReviewGrade,
  onTopicProgress,
  onResetProgress,
  onEraseAllData,
  onCloseBook,
  onOpenAccount = onCloseBook,
  onReturnToShelf,
  onToggleFoley,
  onToggleAmbiance,
  onSelectPaperTone,
  progressByLang,
  onSwitchBookLang,
  onNotify,
}: TableOfContentsSpreadProps) {
  const [selectedTier, setSelectedTier] = useState<WorldTier>(1);
  const [listPage, setListPage] = useState(0);
  const [lockedNotice, setLockedNotice] = useState<{ lesson: CompiledLesson; reason: string; kind: 'review-required' | 'prerequisite' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const topicContext=`${profile.profileId}:${profile.lang}`;
  const initialTopic=()=>readTopicResume(profile.profileId,profile.lang);
  const [selectedThemeId,setSelectedThemeId]=useState<string|null>(()=>initialPathwayTheme?.themeId??initialTopic()?.themeId??null);
  const [topicSelection,setTopicSelection]=useState<{context:string;key:string}|null>(()=>{
    const marker=validateTopicResume(corpus,profile.profileId,profile.lang,progress);
    return !initialPathwayTheme&&activePanel==='themes'&&marker&&!marker.reason?{context:topicContext,key:marker.marker.anchorKey}:null;
  });
  const activeTopicKey=topicSelection?.context===topicContext?topicSelection.key:null;
  const setActiveTopicKey=(key:string|null)=>setTopicSelection(key?{context:topicContext,key}:null);
  const [themeTierFilter, setThemeTierFilter] = useState<0 | WorldTier>(initialPathwayTheme?.tier??0);
  const [themeVisibleCount, setThemeVisibleCount] = useState(32);
  const [activePodcastAtomId, setActivePodcastAtomId] = useState<string | null>(null);
  const topicPodcastRef=useRef<StudyAudioPlayerHandle | null>(null);

  // Review-only Blitz: no skipped tier, XP, or mastery grants.
  const [blitzRing, setBlitzRing] = useState<WorldRing>(profile.activeRing);
  const blitzPlan = useMemo(
    () => (activePanel === 'blitz' ? planBlitzReview(corpus, blitzRing, progress) : null),
    [corpus, blitzRing, activePanel, progress],
  );
  const blitzItems = blitzPlan?.items ?? [];
  const blitzAnswerLock = useRef<string | null>(null);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzPassed, setBlitzPassed] = useState<string[]>([]);
  const [blitzFailedId, setBlitzFailedId] = useState<string | null>(null);
  const [blitzDone, setBlitzDone] = useState(false);
  // Profile synchronization or a changed pool invalidates the in-flight review.
  useEffect(() => {
    blitzAnswerLock.current = null;
    setBlitzIdx(0);
    setBlitzPassed([]);
    setBlitzFailedId(null);
    setBlitzDone(false);
  }, [blitzPlan]);

  // Review queue inline state (tracks reviewed IDs in this pass so grading never skips shifted items)
  const [revealedReviewId, setRevealedReviewId] = useState<string | null>(null);
  const [reviewDeckMode, setReviewDeckMode] = useState<'due' | 'learned' | 'bookmarked' | 'verified' | 'topic-verified'>('due');
  const [topicReview, setTopicReview] = useState<{ themeId: string; ids: string[] } | null>(null);
  const [reviewPass, setReviewPass] = useState<ReviewPass | null>(null);
  const reviewPassRef = useRef<ReviewPass | null>(null);
  const reviewPassContextRef = useRef<string | null>(null);
  const reviewContext = `${profile.profileId}:${profile.lang}:${reviewDeckMode}`;
  const beginReviewPass = (ids?: readonly string[], mode = reviewDeckMode) => {
    const next = ids ? startReviewPass(ids) : null;
    reviewPassRef.current = next;
    reviewPassContextRef.current = ids ? `${profile.profileId}:${profile.lang}:${mode}` : null;
    setReviewPass(next);
    setRevealedReviewId(null);
  };

  // Profile inline form & mobile right-page scroll target
  const [editName, setEditName] = useState(profile.name);
  const [confirmReset, setConfirmReset] = useState<'choose' | ResetIntent | null>(null);
  const [profileSection, setProfileSection] = useState<'summary' | 'settings'>('summary');
  const rightPageRef = useRef<HTMLElement | null>(null);

  // Sync profile edit fields whenever active family profile or auth session changes
  useEffect(() => {
    setEditName(profile.name);
  }, [profile.profileId, profile.name]);

  // Reset book-scoped UI state cleanly whenever switching to another language book
  useEffect(() => {
    const marker=readTopicResume(profile.profileId,profile.lang);
    setSelectedThemeId(initialPathwayTheme?.themeId??marker?.themeId??null);
    const validated=validateTopicResume(corpus,profile.profileId,profile.lang,progress);
    setActiveTopicKey(!initialPathwayTheme&&activePanel==='themes'&&validated&&!validated.reason?validated.marker.anchorKey:null);
    setThemeTierFilter(initialPathwayTheme?.tier??0);
    setThemeVisibleCount(32);
    beginReviewPass();
    setReviewDeckMode('due');
    setTopicReview(null);
    setLockedNotice(null);
    setListPage(0);
    setSearchQuery('');
    setBlitzIdx(0);
    setBlitzPassed([]);
    setBlitzFailedId(null);
    setBlitzDone(false);
  }, [profile.lang, profile.profileId]);

  useEffect(()=>{if(activePanel!=='themes')setTopicSelection(null);},[activePanel]);

  const navigatePanel = (panel: TocPanel) => {
    onSelectPanel(panel);
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.requestAnimationFrame(() => {
        rightPageRef.current?.focus({ preventScroll: true });
        rightPageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      });
    }
  };

  const activeLangSpec = FOREST_LANGUAGES.find((l) => l.id === profile.lang) ?? FOREST_LANGUAGES[0];
  const currentResetContext = (): ResetContext => ({
    ownerRevision: getStorageOwnerRevision(),
    profileId: profile.profileId || 'default',
    activeProfileId: getActiveProgressProfileId(),
    lang: profile.lang,
    learnerLabel: profile.name || familyProfiles.find(s=>s.id===(profile.profileId||'default'))?.label || 'Hồ sơ chính',
    bookLabel: activeLangSpec.nameVi,
    familyIds: familyProfiles.map(s=>s.id),
    accountMode: authSession.user ? authSession.mode : 'guest',
  });
  const resetSettingsOpen = activePanel==='profile' && profileSection==='settings';
  const resetOwnerRevision = getStorageOwnerRevision();
  useEffect(()=>{setConfirmReset(null);},[profile.profileId,profile.lang,activePanel,profileSection,resetOwnerRevision]);
  const selectResetScope = (scope:ResetScope) => {
    const intent=resetSettingsOpen ? captureResetIntent(currentResetContext(),scope) : null;
    setConfirmReset(intent);
    if(!intent)onNotify('Hồ sơ hoặc sách đã thay đổi. Hãy mở lại cài đặt rồi thử lại.');
  };
  const confirmSelectedReset = (intent:ResetIntent) => {
    if(!resetIntentIsCurrent(intent,currentResetContext(),resetSettingsOpen)){
      setConfirmReset(null);
      onNotify('Hồ sơ hoặc sách đã thay đổi. Chưa xóa dữ liệu.');
      return;
    }
    setConfirmReset(null);
    if(intent.scope==='book')onResetProgress();
    else onEraseAllData();
  };
  const authStorage=describeAuthStorage(authSession.mode,Boolean(authSession.user));
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const playTocSample=(atomId:string,audioRelPath?:string)=>{
    if(isAtomAudioPending(corpus.atoms[atomId])||isPendingAudioPlayback(atomId,audioRelPath,meta.bcp47))return;
    // A direct user sample takes priority over any delayed topic podcast
    // continuation. The scoped handle leaves unrelated/idle audio alone.
    topicPodcastRef.current?.stop();
    playHanziAudio(atomId,audioRelPath,corpus.audioBaseUrl,profile.audioRate,undefined,meta.bcp47);
  };
  const ageSpec = getAgeGroupSpec(profile.ageGroup);
  const curriculumStatus = useMemo(() => describeCurriculumStatus(corpus, progress, evalState, profile.lockMode), [corpus, progress, evalState, profile.lockMode]);
  const savedResume=resolveLastOpenLesson(corpus,progress,evalState,profile.lastLessonId);
  const resumeNotice=curriculumStatus.resumeNotice(savedResume.blocked);
  const lockedFoundation=lockedNotice?curriculumStatus.foundationFor(lockedNotice.lesson):null;
  const nextLesson = savedResume.lesson ?? resumeNotice?.foundation ?? curriculumStatus.nextSafe;
  const effectiveRing = Math.min(profile.activeRing, meta.rings[meta.rings.length - 1] ?? 1) as WorldRing;

  const totalDone =
    evalState.tierDone[1] + evalState.tierDone[2] + evalState.tierDone[3] + evalState.tierDone[4];
  const totalLessons = corpus.lessons.length;
  const rawPct = (totalDone / Math.max(1, totalLessons)) * 100;
  const pctLabel = totalDone === 0 ? '0%' : rawPct < 0.1 ? '<0,1%' : `${rawPct.toFixed(1).replace('.', ',')}%`;
  const studyStreak = useMemo(() => computeStudyStreak(progress.activeDates ?? []), [progress.activeDates]);
  const todayLessonsDone = progress.todayDate === getLocalDateKey() ? progress.todayLessons : 0;
  const dailyGoal = profile.ageGroup === 'kid' ? 2 : 3;

  const filteredLessons = useMemo(() => {
    return corpus.lessons.filter((l) => {
      if (l.t !== selectedTier) return false;
      if (profile.lockMode === 'ring-wave' && l.r !== effectiveRing) return false;
      return true;
    });
  }, [corpus.lessons, selectedTier, profile.lockMode, effectiveRing]);

  const totalListPages = Math.max(1, Math.ceil(filteredLessons.length / PAGE_SIZE));
  const safeListPage = Math.min(listPage, totalListPages - 1);
  const visibleLessons = filteredLessons.slice(safeListPage * PAGE_SIZE, (safeListPage + 1) * PAGE_SIZE);

  // Instant search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const qLower = q.normalize('NFC').toLowerCase();
    const foldPinyin = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const matches = new Map<string, { atomId: string; lesson: CompiledLesson; rank: number }>();
    for (const l of corpus.lessons) {
      for (const id of l.w) {
        const a = corpus.atoms[id];
        if (!a) continue;
        const head = id.normalize('NFC').toLowerCase(), p = a.p.normalize('NFC').toLowerCase();
        const meaning = a.v.normalize('NFC').toLowerCase();
        const rank = head === qLower ? 0 : p === qLower ? 1 : meaning === qLower ? 2
          : foldPinyin(p) === foldPinyin(qLower) ? 3
          : head.startsWith(qLower) ? 4
          : [head,p,meaning,a.hv.toLowerCase()].some(value => value.includes(qLower)) ? 5 : 99;
        if (rank === 99) continue;
        const previous = matches.get(id);
        if (!previous || rank < previous.rank) matches.set(id, { atomId: id, lesson: l, rank });
      }
    }
    return [...matches.values()].sort((a,b) => a.rank-b.rank).slice(0,16);

  }, [corpus, searchQuery]);

  // Interference-Aware Smart FSRS-5 Review Queue & Live Memory Telemetry (lazy-computed only when needed)
  const needsReviewData = activePanel === 'review';
  const eligibleReview = useMemo(() => needsReviewData ? reviewEligibility(corpus, progress) : null, [needsReviewData, corpus, progress]);
  const dueDeadlines = useMemo(() => eligibleReview
    ? reviewDeadlines(eligibleReview.known, progress.fsrsCardsByAtom, progress.fsrsDueByAtom)
    : [], [eligibleReview, progress.fsrsCardsByAtom, progress.fsrsDueByAtom]);
  const [reviewClockNow, setReviewClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (!needsReviewData) return;
    return subscribeReviewClock({
      now: () => Date.now(),
      visible: () => document.visibilityState === 'visible',
      arm: (fn, delay) => window.setTimeout(fn, delay),
      disarm: id => window.clearTimeout(id),
      listenVisibility: fn => {
        document.addEventListener('visibilitychange', fn);
        return () => document.removeEventListener('visibilitychange', fn);
      },
      listenFocus: fn => {
        window.addEventListener('focus', fn);
        return () => window.removeEventListener('focus', fn);
      },
    }, dueDeadlines, setReviewClockNow);
  }, [needsReviewData, dueDeadlines, reviewContext]);
  const reviewQueue = useMemo(
    () =>
      needsReviewData
        ? buildSmartFsrsQueue(progress, corpus)
        : { items: [], dueCount: evalState.dueCount, isInterferenceOrdered: false },
    [needsReviewData, progress, corpus, evalState.dueCount, reviewClockNow],
  );
  const memoryTelemetry = useMemo(
    () =>
      activePanel === 'review' || activePanel === 'profile'
        ? computeMemoryTelemetry(progress.fsrsCardsByAtom, progress.fsrsDueByAtom)
        : {
            trackedCount: 0,
            learningCount: 0,
            consolidatingCount: 0,
            durableCount: 0,
            fadingCount: 0,
            avgRetrievabilityPct: 100,
            avgStabilityDays: 0,
          },
    [activePanel, progress.fsrsCardsByAtom, progress.fsrsDueByAtom],
  );
  const topConfusions = useMemo(
    () => (needsReviewData ? getTopConfusedPairs(progress, corpus, 4) : []),
    [needsReviewData, progress, corpus],
  );

  const learnedPoolIds = useMemo(() => eligibleReview ? [...eligibleReview.known] : [], [eligibleReview]);
  const bookmarkedPoolIds = useMemo(() => needsReviewData ? (progress.bookmarkedAtoms ?? []).filter(id => eligibleReview?.known.has(id)) : [], [needsReviewData, progress.bookmarkedAtoms, eligibleReview]);
  const previewBookmarkIds = useMemo(() => needsReviewData ? (progress.bookmarkedAtoms ?? []).filter(id => Boolean(corpus.atoms[id]) && !eligibleReview?.known.has(id)) : [], [needsReviewData, progress.bookmarkedAtoms, eligibleReview, corpus]);

  const activeReviewItems = useMemo(() => {
    if (reviewDeckMode === 'topic-verified') {
      if (!topicReview) return [];
      const safe = new Set(verifiedThemeReviewIds(corpus, topicReview.themeId, topicReviewMasteredAtoms(corpus, progress)));
      return topicReview.ids.filter(id => safe.has(id));
    }
    if (reviewDeckMode === 'verified') return curriculumStatus.verifiedReviewIds.filter(id => eligibleReview?.known.has(id));
    if (reviewDeckMode === 'learned') return learnedPoolIds;
    if (reviewDeckMode === 'bookmarked') return bookmarkedPoolIds;
    return reviewQueue.items;
  }, [reviewDeckMode, reviewQueue.items, learnedPoolIds, bookmarkedPoolIds, curriculumStatus.verifiedReviewIds, topicReview, corpus, progress, eligibleReview]);

  const bookmarkedSet = useMemo(() => new Set(progress.bookmarkedAtoms ?? []), [progress.bookmarkedAtoms]);

  const last28Days = useMemo(() => {
    if (activePanel !== 'profile') return [] as { iso: string; active: boolean; isToday: boolean; label: string }[];
    const activeSet = new Set(progress.activeDates ?? []);
    const today = new Date();
    const out: { iso: string; active: boolean; isToday: boolean; label: string }[] = [];
    for (let offset = 27; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push({
        iso,
        active: activeSet.has(iso),
        isToday: offset === 0,
        label: `${d.getDate()}/${d.getMonth() + 1}`,
      });
    }
    return out;
  }, [activePanel, progress.activeDates]);

  // Snapshot the ordered IDs once per pass. A due card may disappear after scheduling,
  // but a newly eligible card or changed array order must not restart the pass.
  useEffect(() => {
    if (activePanel === 'review' && (!reviewPassRef.current || reviewPassContextRef.current !== reviewContext) && activeReviewItems.length > 0) beginReviewPass(activeReviewItems);
  }, [activePanel, activeReviewItems, reviewContext]);
  const pass = reviewPass && reviewPassContextRef.current === reviewContext ? reviewPass : startReviewPass(activeReviewItems);
  const passState = inspectReviewPass(pass, activeReviewItems);
  const currentReviewId = passState.currentId;
  const reviewShowAnswer = Boolean(currentReviewId && revealedReviewId === currentReviewId);
  const missedEligible = pass.missed.filter(id => reviewDeckMode === 'topic-verified' ? activeReviewItems.includes(id) : eligibleReview?.known.has(id));
  const retryMissed = () => {
    if (!missedEligible.length) return;
    // Again schedules its due card normally. Explicit retry is now read-only/not-due
    // practice against the same known IDs, rather than an automatic XP loop.
    const mode = reviewDeckMode === 'due' ? 'learned' : reviewDeckMode;
    if (mode !== reviewDeckMode) setReviewDeckMode(mode);
    beginReviewPass(missedEligible, mode);
  };
  const currentReviewAtom = currentReviewId ? corpus.atoms[currentReviewId] : null;
  const currentReviewCard = currentReviewId ? progress.fsrsCardsByAtom?.[currentReviewId] : undefined;
  const currentReviewDue = currentReviewId ? progress.fsrsDueByAtom[currentReviewId] : undefined;
  const reviewDueNow = Boolean(currentReviewId && Date.parse(currentReviewCard?.due ?? currentReviewDue ?? '') <= Date.now());
  const currentReviewR = useMemo(
    () => (currentReviewId ? Math.round(getCardRetrievability(currentReviewCard, currentReviewDue) * 100) : 100),
    [currentReviewId, currentReviewCard, currentReviewDue, reviewClockNow],
  );
  const currentReviewIntervals = useMemo(
    () => (currentReviewId && reviewDueNow && reviewDeckMode !== 'topic-verified' ? previewFsrs5Intervals(currentReviewCard, currentReviewDue) : null),
    [currentReviewId, currentReviewCard, currentReviewDue, reviewDueNow, reviewDeckMode, reviewClockNow],
  );

  const handleGradeReviewCard = (atomId: string, grade: ReviewGrade) => {
    if (atomId !== currentReviewId || !reviewShowAnswer || !activeReviewItems.includes(atomId)) return;
    if (reviewDeckMode !== 'topic-verified' && !eligibleReview?.known.has(atomId)) return;
    const previous = reviewPassContextRef.current === reviewContext ? reviewPassRef.current ?? pass : pass;
    const next = rateReviewPass(previous, activeReviewItems, atomId, grade === 'again');
    if (next === previous) return;
    // A due review advances only after the parent confirms durable storage.
    if (reviewDeckMode !== 'topic-verified' && !onReviewGrade(atomId, grade)) return;
    // Synchronous ref prevents repeated keyboard/click events before React renders.
    reviewPassRef.current = next;
    reviewPassContextRef.current = reviewContext;
    setReviewPass(next);
    setRevealedReviewId(null);

  };

  // Keyboard shortcuts inside Sổ Ôn Chữ: Space/Enter reveals answer, 1-4 grades Again/Hard/Good/Easy
  useEffect(() => {
    if (activePanel !== 'review' || !currentReviewId) return;
    const grades: ReviewGrade[] = ['again', 'hard', 'good', 'easy'];
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (!reviewShowAnswer && (e.key === ' ' || e.key === 'Enter')) {
        if (e.target instanceof HTMLElement && e.target.closest('button, a, [role="button"]')) {
          return;
        }
        e.preventDefault();
        setRevealedReviewId(currentReviewId);
        return;
      }
      if (reviewShowAnswer && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleGradeReviewCard(currentReviewId, grades[Number(e.key) - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePanel, currentReviewId, reviewShowAnswer, reviewQueue.items, reviewDeckMode, activeReviewItems, reviewPass, onReviewGrade, eligibleReview]);

  const themesList = corpus.themes ?? [];
  const activeTheme = useMemo(
    () => themesList.find((t) => t.id === selectedThemeId) ?? null,
    [themesList, selectedThemeId],
  );
  const learned = useMemo(() => verifiedStudyAtoms(corpus,progress), [corpus,progress]);
  const topicLearned = useMemo(() => topicReviewMasteredAtoms(corpus, progress), [corpus, progress]);
  const coverage = useMemo(() => themeCoverage(corpus), [corpus]);
  const themeWordCounts = useMemo(() => {
    const valid = new Set((corpus.themes ?? []).map(t => t.id));
    const counts = new Map<string, number>();
    for (const a of Object.values(corpus.atoms)) {
      if (a.themeReview) continue;
      for (const t of new Set(a.th ?? [])) if (valid.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return counts;
  }, [corpus]);
  const themeMatches = useMemo(() => {
    const all: { atomId: string; lesson: CompiledLesson }[] = [];
    const themeId = selectedThemeId ?? '';
    const plan = planThemeLessons(corpus, themeId, learned, evalState.statusByLesson, profile.lockMode, themeTierFilter, topicLearned);
    const safe = new Set(verifiedThemeReviewIds(corpus, themeId, topicLearned, themeTierFilter));
    const seen = new Set<string>();
    for (const l of corpus.lessons) {
      if (themeTierFilter !== 0 && l.t !== themeTierFilter) continue;
      for (const id of l.w) if (safe.has(id) && !seen.has(id)) { all.push({ atomId: id, lesson: l }); seen.add(id); }
    }
    const donorTarget=!plan.starterLesson&&!plan.foundationLesson?plan.matchingLessons.find(l=>!['verified','due'].includes(evalState.statusByLesson.get(l.id)??'locked')&&curriculumStatus.donorIssue(l)&&curriculumStatus.foundationFor(l)):null;
    const donorRoute=donorTarget?curriculumStatus.foundationFor(donorTarget):null;
    return { ...plan, all, donorRoute };
  }, [corpus, selectedThemeId, themeTierFilter, learned, topicLearned, evalState.statusByLesson, profile.lockMode,curriculumStatus]);
  const themeSampleWords = themeMatches.all.slice(0, themeVisibleCount);
  const topicPathway=useMemo(()=>activePanel==='themes'&&activeTheme&&themeMatches.matchingLessons.length===0
    ?planTopicPathway(corpus,activeTheme.id,themeTierFilter,progress,profile.lockMode,{known:learned,standard:topicLearned,statuses:evalState.statusByLesson,full:themeMatches})
    :null,[activePanel,activeTheme,themeMatches,corpus,themeTierFilter,progress,profile.lockMode,learned,topicLearned,evalState.statusByLesson]);
  const pathwayLesson=topicPathway&&(topicPathway.kind==='canonical-foundation'||topicPathway.kind==='mixed-canonical-study')
    ?corpus.lessons.find(l=>l.id===topicPathway.lessonId)??null:null;
  const themePilotPlan=useMemo(()=>planTopicTargets(corpus,selectedThemeId??"",themeTierFilter,progress),[corpus,selectedThemeId,themeTierFilter,progress]);
  const topicMarker=validateTopicResume(corpus,profile.profileId,profile.lang,progress);
  const startTopicReview = (ids: string[]) => {
    if (!selectedThemeId || !ids.length) return;
    setTopicReview({ themeId: selectedThemeId, ids });
    setReviewDeckMode('topic-verified');
    beginReviewPass();
    navigatePanel('review');
  };

  const handleLessonRowClick = (lesson: CompiledLesson) => {
    const kind = curriculumStatus.classify(lesson);
    if (kind !== 'available') {
      const msg = curriculumStatus.lockMessage(lesson);
      setLockedNotice({ lesson, reason: msg, kind });
      onNotify(msg);
      return;
    }
    setLockedNotice(null);
    onOpenLesson(lesson);
  };

  const resetBlitz = (ring: WorldRing) => {
    blitzAnswerLock.current = null;
    setBlitzRing(ring);
    setBlitzIdx(0);
    setBlitzPassed([]);
    setBlitzFailedId(null);
    setBlitzDone(false);
  };

  const answerBlitz = useCallback((idx: number) => {
    const cur = blitzItems[blitzIdx], opt = cur?.options[idx];
    const key = `${blitzRing}:${blitzIdx}`;
    if (blitzDone || !cur || !opt || blitzAnswerLock.current === key) return;
    blitzAnswerLock.current = key;
    if (!opt.correct) {
      playBookChime('incorrect');
      setBlitzFailedId(cur.atomId);
      setBlitzDone(true);
      return;
    }
    playBookChime('lock');
    setBlitzPassed(prev => [...prev, cur.atomId]);
    if (blitzIdx + 1 >= blitzItems.length) setBlitzDone(true);
    else setBlitzIdx(i => i + 1);
  }, [blitzDone, blitzItems, blitzIdx, blitzRing]);

  // Keyboard shortcuts 1-4 during the review-only quick quiz.
  useEffect(() => {
    if (activePanel !== 'blitz' || blitzDone || !blitzItems[blitzIdx]) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.repeat || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx < 0) return;
      e.preventDefault();
      answerBlitz(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePanel, blitzDone, blitzItems, blitzIdx, answerBlitz]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      onNotify('Tên hiển thị cần ít nhất 2 ký tự.');
      return;
    }
    // Only display name is editable; email belongs to the authenticated identity.
    onUpdateProfile({ name: cleanName });
    onNotify('Đã lưu hồ sơ người học.');
  };

  const handleSelectAge = (age: AgeGroup) => {
    if (age === profile.ageGroup) return;
    const spec = getAgeGroupSpec(age);
    onUpdateProfile({ ageGroup: age, audioRate: spec.defaultRate });
    onNotify(`Đã chuyển chế độ ${spec.labelVi} (tốc độ đọc ${spec.defaultRate}x).`);
  };

  const handleExportData = () => {
    try {
      const payload=onCaptureBackup();
      if(!payload){onNotify('Không thể xác minh tiến độ đã lưu của hồ sơ và sách đang mở. Hãy thử lại.');return false;}
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      if (blob.size > MAX_PROGRESS_BACKUP_BYTES) {
        onNotify('Bản sao lưu vượt quá giới hạn khôi phục 32 MiB. Tiến độ trên máy vẫn giữ nguyên.'); return false;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mocthu-backup-${payload.lang}-${getLocalDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify(`Đã tải bản sao lưu tiến độ sách ${activeLangSpec.nameVi} của hồ sơ đang chọn.`);
      return true;
    } catch {
      onNotify('Không thể xuất file lúc này.');return false;
    }
  };

  // Clean Printed Book Table of Contents (5 editorial chapters)
  const bookIndexChapters: { id: TocPanel; roman: string; label: string; meta: string; badge?: string }[] = [
    {
      id: 'chapters',
      roman: 'I',
      label: 'Mục lục tầng chữ',
      meta: `${corpus.lessons.length.toLocaleString('vi-VN')} trang`,
    },
    {
      id: 'themes',
      roman: 'II',
      label: `${themesList.length} Chủ đề đời sống`,
      meta: `${coverage.classified.toLocaleString('vi-VN')} mục`,
    },
    {
      id: 'atlas',
      roman: 'III',
      label: 'Bảng chữ & âm',
      meta: meta.phoneticLabel,
    },
    {
      id: 'review',
      roman: 'IV',
      label: 'Sổ Ôn Chữ',
      meta:
        memoryTelemetry.trackedCount > 0
          ? `Nhớ ${memoryTelemetry.avgRetrievabilityPct}%`
          : 'Đúng lịch',
      badge: reviewQueue.dueCount > 0 ? String(reviewQueue.dueCount) : undefined,
    },
    {
      id: 'profile',
      roman: 'V',
      label: 'Hồ sơ',
      meta: authSession.user ? 'Đã đăng nhập' : 'Đọc trên máy',
    },
  ];

  return (
    <div className="bk-spread" data-testid="toc-spread">
      {/* LEFT PAGE: Clean, breathing, simplified overview — 1 primary CTA, 3 clear tabs, instant search */}
      <section className="bk-page bk-page-left" aria-label="Tổng quan và mục lục chính">
        <div className="bk-page-head">
          <span className="bk-running-head bk-running-brand" title={`Mộc Thư · ${activeLangSpec.nameVi}`}>
            <span className="bk-chop-mini" aria-hidden="true">木</span>
            {activeLangSpec.nameVi.toUpperCase()}
          </span>
          <div className="bk-head-actions">
            <button
              type="button"
              className="bk-link-btn"
              data-testid="btn-close-book"
              onClick={() => { playPageFlipSound('close'); onReturnToShelf(); }}
              title="Trở về thư viện để chọn sách"
            >
              <LogOut size={14} /> Về thư viện
            </button>
          </div>
        </div>

        {/* Clean single-line Learner & Progress strip */}
        <div className="bk-learner-card">
          <div className="bk-learner-avatar" aria-hidden="true">
            <UserRound size={19} />
          </div>
          <div className="bk-learner-info">
            <div className="bk-learner-name" data-testid="learner-display-name">
              {profile.name || 'Độc giả'}
              <span className="bk-tag-soft">
                {authSession.user ? 'Hồ sơ' : 'Đọc ngay'}
              </span>
            </div>
            <div className="bk-learner-meta" data-testid="learner-meta">
              {activeLangSpec.nameVi} · {ageSpec.labelVi} · {profile.audioRate}x
            </div>
          </div>
          {activePanel !== 'profile' && (
            <button type="button" className="bk-mini-btn" data-testid="btn-edit-profile-quick"
              onClick={() => { setProfileSection('settings'); navigatePanel('profile'); }}>
              Cài đặt
            </button>
          )}

        </div>

        {/* Slim progress bar + honest non-toxic daily goal & streak */}
        <div className="bk-progress-box">
          <div className="bk-progress-top">
            <span>Tiến độ quyển sách</span>
            <strong data-testid="progress-summary">
              {totalDone}/{totalLessons} bài ({pctLabel}) · {progress.xp} XP
            </strong>
          </div>
          <div className="bk-bar-track" aria-hidden="true">
            <div
              className="bk-bar-fill"
              style={{ width: `${Math.min(100, Math.max(totalDone > 0 ? 2 : 0, rawPct))}%` }}
            />
          </div>
          <div className="bk-rhythm-row" data-testid="study-rhythm">
            <span>
              Hôm nay: <strong>{todayLessonsDone}/{dailyGoal} bài</strong>
            </span>
            <span className="bk-streak-chip">
              <Flame size={13} />{' '}
              {studyStreak > 0 ? `Nhịp học ${studyStreak} ngày` : 'Bắt đầu nhịp học hôm nay'}
            </span>
          </div>
        </div>

        {/* #1 HERO ACTION — impossible to miss */}
        {resumeNotice && (
          <div className="bk-lock-banner" role="status" data-testid="resume-foundation-required" data-kind={resumeNotice.kind}>
            <Lock size={18}/><div className="bk-lock-copy"><strong>{resumeNotice.heading}</strong>
              <span>Tiến độ đã lưu được giữ nguyên. {resumeNotice.reason} {resumeNotice.route}</span>
            </div>
          </div>
        )}
        {nextLesson ? (
          <MagneticButton
            type="button"
            className="bk-primary-cta is-hero"
            data-testid="btn-continue-learning"
            onClick={() => onOpenLesson(nextLesson)}
          >
            <Play size={18} fill="currentColor" />
            <span className="bk-cta-text">
              <strong>
                {savedResume.lesson ? 'Tiếp tục Bài #'+nextLesson.tu+' đang học' : resumeNotice?.foundation ? `Học nền tảng · Bài #${nextLesson.tu}` : resumeNotice ? `Học bài khác theo đề xuất · Bài #${nextLesson.tu}` : totalDone > 0 ? `Học tiếp · Bài #${nextLesson.tu}` : 'Bắt đầu học trang đầu tiên'}
              </strong>
              <small>
                {meta.ringNames[nextLesson.r - 1] ?? `Vòng ${nextLesson.r}`} · {meta.tierLabels[nextLesson.t - 1]} ·{' '}
                {nextLesson.w.length} từ trong bài
              </small>
            </span>
            <ArrowRight size={18} />
          </MagneticButton>
        ) : curriculumStatus.kind === 'complete' ? (
          <div className="bk-done-banner" role="status" data-testid="curriculum-complete">
            <CheckCircle2 size={18} /> Bạn đã hoàn thành toàn bộ quyển sách {activeLangSpec.nameVi}!
          </div>
        ) : (
          <div className="bk-lock-banner" role="status" data-testid="curriculum-waiting" data-kind={curriculumStatus.kind}>
            <Lock size={18} />
            <div className="bk-lock-copy">
              <strong>{curriculumStatus.kind === 'review-required' ? 'Đang chờ kiểm định nội dung' : 'Cần xác thực nền tảng trực tiếp'}</strong>
              <span>{curriculumStatus.kind === 'review-required'
                ? `${curriculumStatus.structuralCount} bài cần kiểm định; những bài phụ thuộc tạm khóa. Tiến độ đã xác thực được giữ nguyên.`
                : 'Chưa hoàn tất sách. Chỉ những bài phụ thuộc vào nền tảng chưa xác thực mới bị khóa.'}</span>
            </div>
            {curriculumStatus.verifiedReviewIds.length > 0 && <button type="button" className="bk-mini-btn is-accent" data-testid="btn-waiting-review" onClick={() => { setReviewDeckMode('verified'); beginReviewPass(); navigatePanel('review'); }}>Ôn từ đã xác thực</button>}
            <button type="button" className="bk-mini-btn" onClick={onReturnToShelf}>Về tủ sách</button>
          </div>
        )}

        <button type="button" className="bk-paper-btn bk-placement-entry" data-testid="toc-nav-placement"
          aria-current={activePanel === 'placement' ? 'page' : undefined} onClick={() => navigatePanel('placement')}>
          <Compass size={17} /> <span><strong>Chọn trình độ</strong><small>Đã biết ngôn ngữ? Tìm bài phù hợp với nền tảng.</small></span><ArrowRight size={16} />
        </button>

        {(totalDone > 0 || Boolean(savedResume.lesson || resumeNotice || profile.lastLessonId)) && (
          <button type="button" className="bk-paper-btn bk-replay-book" data-testid="btn-study-from-beginning" onClick={onStartFromBeginning}>
            <RotateCcw size={15} /> Học lại từ đầu
            <small>Giữ nguyên tiến độ đã lưu</small>
          </button>
        )}

        {/* Instant unified search input right in the TOC */}
        <div className="bk-quick-search">
          <Search size={15} />
          <input
            id="toc-quick-search"
            name="quickSearch"
            type="search"
            aria-label="Tra cứu từ vựng"
            value={searchQuery}
            data-testid="search-input"
            placeholder={`Tra nhanh ${corpus.audit.closedTotal.toLocaleString('vi-VN')} từ...`}
            onFocus={() => activePanel !== 'search' && searchQuery.trim() && onSelectPanel('search')}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                setSearchQuery('');
                if (activePanel === 'search') onSelectPanel('chapters');
              }
            }}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim()) onSelectPanel('search');
              else if (activePanel === 'search') onSelectPanel('chapters');
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="bk-search-clear-btn"
              data-testid="btn-clear-search"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => {
                setSearchQuery('');
                if (activePanel === 'search') onSelectPanel('chapters');
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Printed-Book Editorial Table of Contents (4 clean hairline chapters, zero stacked card clutter) */}
        <nav className="bk-index-list" aria-label="Mục lục quyển sách">
          {bookIndexChapters.map((ch) => {
            const active = activePanel === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                data-testid={`toc-nav-${ch.id}`}
                aria-current={active ? 'page' : undefined}
                className={`bk-index-row ${active ? 'is-active' : ''}`}
                onClick={() => { if (ch.id === 'profile') setProfileSection('summary'); navigatePanel(ch.id); }}
              >
                <span className="bk-index-roman">{ch.roman}.</span>
                <strong className="bk-index-label">{ch.label}</strong>
                <span className="bk-index-dots" aria-hidden="true" />
                {ch.badge ? (
                  <span className="bk-nav-badge">{ch.badge}</span>
                ) : (
                  <span className="bk-index-meta">{ch.meta}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="mt-learning-actions" aria-label="Công cụ luyện tập">
          <span>LUYỆN TẬP & KIỂM TRA</span>
          <button type="button" data-testid="toc-nav-exam" className={`bk-mini-btn ${activePanel === 'exam' ? 'is-accent' : ''}`} onClick={() => navigatePanel('exam')}>
            <Award size={15}/> Đề thi thử
          </button>
          <button type="button" data-testid="toc-nav-blitz" className={`bk-mini-btn ${activePanel === 'blitz' ? 'is-accent' : ''}`} onClick={() => navigatePanel('blitz')}>
            <Zap size={15}/> Ôn nhanh
          </button>
        </div>


        <div className="bk-page-foot">
          <span>Trang i</span>
          <span>Mục lục</span>
        </div>
      </section>

      {/* CENTER BOOK SPINE / GUTTER */}
      <div className="bk-gutter" aria-hidden="true" />

      {/* RIGHT PAGE: Active View */}
      <section ref={rightPageRef} className="bk-page bk-page-right" tabIndex={-1} aria-describedby="catalog-audio-disclosure"
        aria-label={`Nội dung: ${bookIndexChapters.find(ch => ch.id === activePanel)?.label ?? ({ exam: 'Đề thi thử', search: 'Tra cứu từ vựng', blitz: 'Ôn nhanh', audit: 'Thống kê kho học liệu', placement: 'Chọn trình độ' } as Partial<Record<TocPanel, string>>)[activePanel] ?? 'Mục lục'}`}>
        <CatalogAudioNotice />
        {activePanel === 'chapters' && (
          <div className="bk-panel" data-testid="panel-chapters">
            <div className="bk-page-head">
              <span className="bk-running-head">CHƯƠNG & BÀI HỌC</span>
              <div className="bk-mode-switch" role="group" aria-label="Thứ tự đề xuất bài học">
                <button
                  type="button"
                  aria-pressed={profile.lockMode === 'ring-wave'}
                  className={profile.lockMode === 'ring-wave' ? 'is-active' : ''}
                  onClick={() => {
                    onUpdateProfile({ lockMode: 'ring-wave' as LockMode });
                    setListPage(0);
                  }}
                >
                  {meta.ringNames[0]?.startsWith(meta.ringLabel)
                    ? `${meta.ringNames[0]}–${meta.ringNames[meta.ringNames.length - 1]}`
                    : `${meta.ringLabel} ${meta.ringNames[0]}–${meta.ringNames[meta.ringNames.length - 1]}`}
                </button>
                <button
                  type="button"
                  aria-pressed={profile.lockMode === 'full-tree'}
                  className={profile.lockMode === 'full-tree' ? 'is-active' : ''}
                  onClick={() => {
                    onUpdateProfile({ lockMode: 'full-tree' as LockMode });
                    setListPage(0);
                  }}
                >
                  Toàn kho
                </button>
              </div>
            </div>

            <p className="bk-quiz-note" data-testid="component-gate-policy">Vòng và tầng là thứ tự gợi ý. Mỗi bài mở khi đủ đúng đơn vị nền tảng đã xác thực; bài không liên quan không khóa đường học.</p>

            {profile.lockMode === 'ring-wave' && (
              <div className="bk-ring-pills" role="group" aria-label={`Chọn cấp ${meta.ringLabel}`}>
                {meta.rings.map((r, idx) => {
                  const active = effectiveRing === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      data-testid={`ring-btn-${r}`}
                      aria-pressed={active}
                      className={`bk-ring-pill ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        onUpdateProfile({ activeRing: r });
                        setListPage(0);
                        setLockedNotice(null);
                      }}
                    >
                      {active && <span className="fx-pill-bg is-emerald" aria-hidden="true" />}
                      <span className="fx-pill-label">{meta.ringNames[idx] ?? `${meta.ringLabel} ${r}`}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="bk-tier-tabs" role="group" aria-label="Lọc theo tầng bài học">
              {([1, 2, 3, 4] as WorldTier[]).map((t) => {
                const active = selectedTier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    data-testid={`tier-tab-${t}`}
                    className={`bk-tier-tab ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedTier(t);
                      setListPage(0);
                      setLockedNotice(null);
                    }}
                  >
                    {active && <span className="fx-pill-bg is-jade-soft" aria-hidden="true" />}
                    <span className="fx-pill-label">{meta.tierLabels[t - 1]}</span>
                  </button>
                );
              })}
            </div>

            {lockedNotice && (
              <div className="bk-lock-banner" role="alert" data-testid="locked-banner" data-kind={lockedNotice.kind}>
                <Lock size={15} />
                <div className="bk-lock-copy">
                  <strong>Bài #{lockedNotice.lesson.tu} {lockedNotice.kind === 'review-required' ? 'chờ kiểm định' : 'đang khóa'}</strong>
                  <span>{lockedNotice.reason}</span>
                </div>
                {lockedNotice.kind === 'prerequisite' && lockedFoundation && (
                  <button type="button" className="bk-mini-btn is-accent" data-testid="btn-lock-foundation" onClick={() => onOpenLesson(lockedFoundation)}>{curriculumStatus.routeLabel(lockedNotice.lesson)}</button>
                )}
                {lockedNotice.kind === 'review-required' && curriculumStatus.verifiedReviewIds.length > 0 && (
                  <button type="button" className="bk-mini-btn is-accent" data-testid="btn-lock-review" onClick={() => { setReviewDeckMode('verified'); beginReviewPass(); navigatePanel('review'); }}>Ôn từ đã xác thực</button>
                )}
              </div>
            )}

            <div className="bk-lesson-list" data-testid="lesson-list">
              {visibleLessons.length === 0 ? (
                <div className="bk-empty">
                  Không có bài ở {meta.tierLabels[selectedTier - 1]} trong {meta.ringNames[effectiveRing - 1] ?? `Vòng ${effectiveRing}`}.
                </div>
              ) : (
                visibleLessons.map((lesson) => {
                  const st = evalState.statusByLesson.get(lesson.id) ?? 'locked';
                  const isDone = st === 'verified' || st === 'provisional' || st === 'due';
                  const isActive = st === 'active';
                  const hasSavedResume = savedResume.lesson?.id === lesson.id;
                  const isUpcoming = st === 'upcoming';
                  const isAvailable = st === 'available';
                  const isLocked = st === 'locked';
                  const lockKind = curriculumStatus.classify(lesson);
                  const hasHiddenReason = lockKind === 'review-required' || lockKind === 'prerequisite';
                  const exposeVocabulary = lesson.w.every(id => learned.has(id)) && (lockKind === 'available'||isDone&&curriculumStatus.donorIssue(lesson));
                  const themeName = lesson.th && lessonMatchesTheme(corpus, lesson, lesson.th) ? themesList.find(th => th.id === lesson.th)?.nameVi : undefined;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      data-testid={`lesson-row-${lesson.id}`}
                      data-status={st}
                      data-lock-kind={lockKind}
                      className={`bk-lesson-row is-${st}`}
                      onClick={() => handleLessonRowClick(lesson)}
                    >
                      <span className="bk-lesson-num">#{lesson.tu}</span>
                      <span className="bk-lesson-main">
                        <span className="bk-lesson-words" lang={exposeVocabulary ? meta.bcp47 : 'vi'}>
                          {exposeVocabulary ? lesson.w.join(' · ') : `${meta.tierLabels[lesson.t - 1] ?? 'Từ vựng'} · ${lesson.w.length} từ`}
                        </span>
                        {(exposeVocabulary || hasHiddenReason) && <span className="bk-lesson-gloss">
                          {exposeVocabulary ? lesson.w
                            .map((wid) => {
                              const a = corpus.atoms[wid];
                              if (!a) return '';
                              const gv = cleanShortGloss(a.v, 28);
                              return a.p ? `${a.p} (${gv})` : gv;
                            })
                            .filter(Boolean)
                            .join(' · ') : lockKind === 'review-required' ? 'Nội dung chờ kiểm định' : curriculumStatus.donorIssue(lesson) ? 'Cần thêm từ liên quan đã học' : 'Cần đúng nền tảng của bài'}
                        </span>}
                        {themeName && exposeVocabulary && <span className="bk-lesson-theme">{themeName}</span>}
                      </span>
                      <span className="bk-lesson-status">
                        {isDone && (
                          <>
                            <CheckCircle2 size={14} /> {st === 'due' ? 'Cần ôn' : 'Đã học'}
                          </>
                        )}
                        {(isActive || (isAvailable && hasSavedResume)) && (
                          <>
                            {hasSavedResume ? <><BookMarked size={14} /> Tiếp tục</> : <><Play size={14} /> Bắt đầu</>}
                          </>
                        )}
                        {isAvailable && !hasSavedResume && 'Có thể học'}
                        {isUpcoming && 'Chưa đủ nền tảng'}
                        {isLocked && (
                          <>
                            <Lock size={13} /> {lockKind === 'review-required' ? 'Chờ kiểm định' : 'Khóa'}
                          </>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="bk-pager">
              <button
                type="button"
                className="bk-mini-btn"
                aria-label={`Trang trước (mục ${Math.max(1, safeListPage)} trên ${totalListPages})`}
                disabled={safeListPage <= 0}
                onClick={() => {
                  setListPage((p) => Math.max(0, p - 1));
                  if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                    rightPageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
                  }
                }}
              >
                Trang trước
              </button>
              <span aria-live="polite" aria-atomic="true">
                Mục {safeListPage + 1} / {totalListPages} ({filteredLessons.length} bài)
              </span>
              <button
                type="button"
                className="bk-mini-btn"
                aria-label={`Trang sau (mục ${Math.min(totalListPages, safeListPage + 2)} trên ${totalListPages})`}
                disabled={safeListPage + 1 >= totalListPages}
                onClick={() => {
                  setListPage((p) => Math.min(totalListPages - 1, p + 1));
                  if (typeof window !== 'undefined' && window.innerWidth <= 900) {
                    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                    rightPageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
                  }
                }}
              >
                Trang sau
              </button>
            </div>

            <div className="bk-page-foot">
              <span>Trang ii</span>
              <span>Danh sách bài học</span>
            </div>
          </div>
        )}

        {activePanel === 'placement' && (
          <PlacementPanel key={profile.profileId + ':' + profile.lang} corpus={corpus} progress={progress}
            profileId={profile.profileId} lang={profile.lang} statuses={evalState.statusByLesson}
            onOpenLesson={lesson => onOpenLesson(lesson)} onBack={() => navigatePanel('chapters')} />
        )}

        {activePanel === 'themes' && (
          <div className="bk-panel" data-testid="panel-themes">
            <div className="bk-page-head">
              <span className="bk-running-head">
                {activeTheme ? `CHỦ ĐỀ · ${activeTheme.nameVi.toUpperCase()}` : `${themesList.length} CHỦ ĐỀ THỰC TẾ`}
              </span>
              {activeTheme ? (
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-themes-back"
                  onClick={() => {onLeavePathwayTheme?.();setActiveTopicKey(null);setSelectedThemeId(null);}}
                >
                  Tất cả chủ đề
                </button>
              ) : (
                <span className="bk-pill-muted">{coverage.classified.toLocaleString('vi-VN')} mục đã phân loại</span>
              )}
            </div>

            {!activeTheme ? (
              <>
                <div className="bk-audit-summary" role="status" data-testid="theme-library-coverage">
                  {coverage.classified.toLocaleString('vi-VN')} mục đã phân loại · {coverage.unclassified.toLocaleString('vi-VN')} mục chưa phân loại; vẫn học theo lộ trình chung.
                  {coverage.pendingVerification > 0 && <span> {coverage.pendingVerification.toLocaleString('vi-VN')} mục đang chờ kiểm định chủ đề.</span>}
                </div>
              <div className="bk-theme-grid" data-testid="theme-grid">
                {themesList.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    data-testid={`theme-card-${th.id}`}
                    className="bk-theme-card"
                    onClick={() => {
                      onLeavePathwayTheme?.();setActiveTopicKey(null);setSelectedThemeId(th.id);
                      setThemeTierFilter(0);
                      setThemeVisibleCount(32);
                    }}
                  >
                    <div className="bk-theme-top">
                      <strong>{th.nameVi}</strong>
                      <span className="bk-pill-muted">{(themeWordCounts.get(th.id) ?? 0).toLocaleString('vi-VN')} mục</span>
                    </div>
                    <p>{th.descVi}</p>
                  </button>
                ))}
              </div>
              </>
            ) : activeTopicKey ? (
              <TopicTargetPanel key={`${profile.profileId}:${profile.lang}:${activeTopicKey}`} corpus={corpus} anchorKey={activeTopicKey}
                profileId={profile.profileId} lang={profile.lang} onProgress={onTopicProgress} onClose={()=>setActiveTopicKey(null)}/>
            ) : (
              <>
                <div className="bk-audit-summary" data-testid="theme-coverage">
                  <strong>{activeTheme.nameVi}</strong>: {activeTheme.descVi}
                  <p>{themeMatches.matchCount.toLocaleString('vi-VN')} mục đã phân loại · {themeMatches.reviewedWordCount.toLocaleString('vi-VN')} đã xác thực để ôn · {themeMatches.matchingLessons.length.toLocaleString('vi-VN')} bài trọn chủ đề.</p>
                  {themeMatches.mixedTaggedCount > 0 && <p>{themeMatches.mixedTaggedCount.toLocaleString('vi-VN')} mục thuộc chủ đề nằm trong bài hỗn hợp; mục đủ điều kiện có thể học riêng, các mục khác theo lộ trình chung, không bỏ qua các từ nền tảng.</p>}
                </div>
                {themePilotPlan.total>0&&<div className="bk-audit-summary" data-testid="topic-pilot-coverage">
                  <strong>Học từng từ theo chủ đề · Thử nghiệm đã đối chiếu nguồn</strong>
                  <p>{themePilotPlan.total} mục trong nhóm học riêng · {themePilotPlan.known} đã biết · {themePilotPlan.ready} đủ điều kiện học · {themePilotPlan.pending} chờ xác minh/nền tảng. Không phải toàn bộ chủ đề.</p>
                  {topicMarker?.marker.themeId===activeTheme.id&&!topicMarker.reason&&<button type="button" className="bk-mini-btn is-accent" data-testid="btn-topic-resume" onClick={()=>{onLeavePathwayTheme?.();setActiveTopicKey(topicMarker.marker.anchorKey);}}>Tiếp tục mục đang lưu</button>}
                  {topicMarker?.marker.themeId===activeTheme.id&&topicMarker.reason&&<p role="status">{topicMarker.reason}</p>}
                  {themePilotPlan.nextKey&&<button type="button" className="bk-primary-cta" data-testid="btn-topic-start-target" onClick={()=>{onLeavePathwayTheme?.();onUpdateProfile({resumeOnReload:false});setActiveTopicKey(themePilotPlan.nextKey);}}>Học một từ chủ đề <ArrowRight size={15}/></button>}
                  {!themePilotPlan.nextKey&&themePilotPlan.pending>0&&<p>{themePilotPlan.reason??'Chưa có mục đủ điều kiện học riêng.'} Không tự chuyển sang mục khác.</p>}
                </div>}
                {themeMatches.matchingLessons.length === 0 && (
                  <div className="bk-audit-summary" role="status" data-testid="theme-no-full-lesson">
                    {themeMatches.matchCount ? 'Chưa có bài trọn chủ đề ở lựa chọn này. Các mục đủ điều kiện có thể học riêng; các mục khác theo lộ trình chung.' : 'Chưa có mục được phân loại vào chủ đề ở lựa chọn này. Mục chưa phân loại vẫn nằm trong lộ trình chung.'}
                  </div>
                )}
                {topicPathway&&topicPathway.kind!=='delegate-existing-full-topic-plan'&&(
                  <div className="bk-audit-summary" data-testid="theme-safe-pathway" data-kind={topicPathway.kind}>
                    <strong>Đường học theo mục tiêu</strong>
                    {topicPathway.kind==='admitted-topic-learning'&&<p>Luyện từng từ đã qua kiểm định. Không tính hoàn thành bài chính hoặc XP. Dùng nút học từ ở trên.</p>}
                    {topicPathway.kind==='canonical-foundation'&&pathwayLesson&&<>
                      <p>Cần {topicPathway.missingCount} đơn vị nền tảng. Bài #{pathwayLesson.tu} · Tầng {pathwayLesson.t} trong sách chính có thể chứa mục ngoài chủ đề.</p>
                      <p>{topicPathway.reason}</p>
                      {!topicPathway.sourceAdmitted&&<p>Mục học riêng chủ đề đang chờ đối chiếu nguồn; học nền không tự mở mục học riêng.</p>}
                      <button type="button" className="bk-primary-cta" data-testid="btn-theme-pathway-foundation"
                        onClick={()=>onOpenPathwayLesson({themeId:activeTheme.id,tier:themeTierFilter,kind:topicPathway.kind,lessonId:pathwayLesson.id})}>
                        Học bài nền tảng #{pathwayLesson.tu} <ArrowRight size={15}/>
                      </button>
                    </>}
                    {topicPathway.kind==='mixed-canonical-study'&&pathwayLesson&&<>
                      <p>Các điều kiện nền đã đủ. Bài #{pathwayLesson.tu} · Tầng {pathwayLesson.t} là bài chính hỗn hợp, không phải bài trọn chủ đề. Tiến độ tính theo bài chính, không cộng điểm chủ đề.</p>
                      <button type="button" className="bk-primary-cta" data-testid="btn-theme-pathway-canonical"
                        onClick={()=>onOpenPathwayLesson({themeId:activeTheme.id,tier:themeTierFilter,kind:topicPathway.kind,lessonId:pathwayLesson.id})}>
                        Mở bài hỗn hợp #{pathwayLesson.tu} <ArrowRight size={15}/>
                      </button>
                    </>}
                    {topicPathway.kind==='verified-topic-review'&&<p>Ôn {topicPathway.actualReviewCount} từ đã học trong chủ đề bằng nút ôn bên dưới; không tính hoàn thành bài mới.</p>}
                    {topicPathway.kind==='source-review-hold'&&<p>Chưa có mục học riêng qua kiểm định nguồn. Không tự mở bài; lộ trình chung vẫn giữ nguyên.</p>}
                  </div>
                )}
                {themeMatches.reviewOnly && <div className="bk-audit-summary" role="status" data-testid="theme-full-lessons-verified">Đã xác thực toàn bộ {themeMatches.completedMatchingLessons} bài trọn chủ đề ở lựa chọn này. Không có nghĩa đã học hết chủ đề: mục đủ điều kiện có thể học riêng; các mục khác vẫn học theo lộ trình chung.</div>}
                {themeMatches.all.length > 0 && <button type="button" className="bk-mini-btn is-accent" data-testid="btn-theme-review-verified" onClick={() => startTopicReview(themeMatches.all.map(x => x.atomId))}>Ôn {themeMatches.all.length} từ đã xác thực</button>}

                {!themeMatches.starterLesson && themeMatches.foundationLesson && (
                  <div className="bk-audit-summary" role="status">
                    Chưa có bài hoàn toàn đúng chủ đề được mở khóa. Hoàn thành bài nền tảng này trước; mục tiêu {activeTheme.nameVi} vẫn được giữ.
                    <button type="button" className="bk-primary-cta" data-testid="btn-theme-foundation"
                      onClick={() => onOpenLesson(themeMatches.foundationLesson!, { id: activeTheme.id, tier: themeTierFilter })}>
                      Học nền tảng (Bài #{themeMatches.foundationLesson.tu}) <ArrowRight size={15}/>
                    </button>
                  </div>
                )}
                {!themeMatches.starterLesson&&!themeMatches.foundationLesson&&themeMatches.donorRoute&&<div className="bk-audit-summary" role="status" data-testid="theme-donor-readiness">
                  Cần học thêm từ liên quan để đủ lựa chọn luyện tập. Bài liên quan này có thể không thuộc chủ đề; mục tiêu {activeTheme.nameVi} vẫn được giữ.
                  <button type="button" className="bk-primary-cta" data-testid="btn-theme-donor" onClick={()=>onOpenLesson(themeMatches.donorRoute!,{id:activeTheme.id,tier:themeTierFilter})}>Học bài liên quan #{themeMatches.donorRoute.tu} <ArrowRight size={15}/></button>
                </div>}
                {!themeMatches.starterLesson && !themeMatches.foundationLesson && !themeMatches.donorRoute&&themeMatches.pendingMatchingLessons > 0 && (
                  <div className="bk-audit-summary" role="status" data-testid="theme-waiting" data-kind={curriculumStatus.kind}>
                    {themeMatches.structuralPendingLessons > 0 ? `${themeMatches.structuralPendingLessons} bài trọn chủ đề chờ kiểm định cấu thành. Các từ đã xác thực vẫn có thể ôn tập.` : 'Các bài trọn chủ đề chưa đủ điều kiện. Hãy học hoặc ôn nền tảng theo thứ tự.'}
                  </div>
                )}
                {!themeMatches.reviewOnly && themeMatches.starterLesson && (
                  <button
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-theme-start-study"
                    onClick={() => onOpenLesson(themeMatches.starterLesson!, { id: activeTheme.id, tier: themeTierFilter })}
                  >
                    <Play size={15} />
                    <span>
                      Tiếp tục học chủ đề {activeTheme.nameVi} (Bài #{themeMatches.starterLesson.tu} · Tầng {themeMatches.starterLesson.t})
                    </span>
                    <ArrowRight size={15} />
                  </button>
                )}

                {themeSampleWords.length > 0 && (
                  <StudyAudioPlayer
                    ref={topicPodcastRef}
                    title={activeTheme.nameVi}
                    tracks={themeSampleWords
                      .map(({ atomId }) => ({ id: atomId, atom: corpus.atoms[atomId] }))
                      .filter((t) => Boolean(t.atom))}
                    audioBaseUrl={corpus.audioBaseUrl}
                    bcp47={meta.bcp47}
                    audioRate={profile.audioRate}
                    onActiveTrackChange={setActivePodcastAtomId}
                  />
                )}

                <div className="bk-tier-tabs" role="tablist" aria-label="Lọc tầng từ trong chủ đề">
                  {([0, 1, 2, 3, 4] as const).map((tierVal) => (
                    <button
                      key={tierVal}
                      type="button"
                      role="tab"
                      aria-selected={themeTierFilter === tierVal}
                      className={`bk-tier-tab ${themeTierFilter === tierVal ? 'is-active' : ''}`}
                      onClick={() => {
                        if(tierVal!==themeTierFilter)onLeavePathwayTheme?.();
                        setThemeTierFilter(tierVal);
                        setThemeVisibleCount(32);
                      }}
                    >
                      {tierVal === 0 ? 'Tất cả' : meta.tierLabels[tierVal - 1]}
                    </button>
                  ))}
                </div>

                <div className="bk-search-results">
                  {themeSampleWords.length === 0 ? (
                    <div className="bk-empty-card" data-testid="theme-tier-empty">
                      <BookOpen size={22} />
                      <h3>Chưa có từ đã xác thực để ôn trong lựa chọn này</h3>
                      <p>{themeMatches.matchCount > 0 ? `${themeMatches.matchCount} mục đã phân loại ở lựa chọn này; học theo lộ trình để xác thực trước khi ôn.` : 'Mục chưa phân loại vẫn được học theo lộ trình chung, không đưa vào một chủ đề chưa xác minh.'}</p>
                      <button
                        type="button"
                        className="bk-mini-btn is-accent"
                        data-testid="btn-reset-theme-tier"
                        onClick={() => {
                          if(themeTierFilter!==0)onLeavePathwayTheme?.();
                          setThemeTierFilter(0);
                          setThemeVisibleCount(32);
                        }}
                      >
                        Xem tất cả các tầng
                      </button>
                    </div>
                  ) : (
                    themeSampleWords.map(({ atomId, lesson }) => {
                      const a = corpus.atoms[atomId];
                      const st = evalState.statusByLesson.get(lesson.id) ?? 'locked';
                      const isDone = st === 'verified' || st === 'provisional' || st === 'due';
                      const canStudyThemed = lessonMatchesTheme(corpus, lesson, activeTheme.id) && !studyGate(corpus, lesson, learned, evalState.statusByLesson) && !['verified','due'].includes(evalState.statusByLesson.get(lesson.id)??'locked');
                      return (
                        <div
                          key={`${lesson.id}-${atomId}`}
                          className={`bk-search-row bk-topic-row ${activePodcastAtomId === atomId ? 'is-podcast-active' : ''}`}
                        >
                          <div className="bk-search-hz" lang={meta.bcp47}>{atomId}</div>
                        <div className="bk-search-info">
                          <div>
                            <strong>{a.p}</strong> {a.hv && <span>· {a.hv}</span>}
                          </div>
                          <div className="bk-search-v">{a.v}</div>
                          <small>
                            Vòng {lesson.r} · Tầng {lesson.t} · Bài #{lesson.tu}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="bk-icon-btn"
                          aria-label={`Nghe phát âm ${atomId}`}
                          aria-describedby="catalog-audio-disclosure"
                          disabled={isAtomAudioPending(a)}
                          title={isAtomAudioPending(a) ? "Âm thanh đang chờ xác minh" : undefined}
                          onClick={() => playTocSample(atomId, a.a)}
                        >
                          <Volume2 size={15} />
                        </button>
                        {onToggleBookmark && (
                          <button
                            type="button"
                            className={`bk-icon-btn ${bookmarkedSet.has(atomId) ? 'is-bookmarked' : ''}`}
                            aria-pressed={bookmarkedSet.has(atomId)}
                            aria-label={bookmarkedSet.has(atomId) ? `Bỏ lưu ${atomId}` : `Lưu từ khó ${atomId}`}
                            title={bookmarkedSet.has(atomId) ? 'Bỏ khỏi từ đã lưu' : 'Lưu vào từ khó'}
                            onClick={() => onToggleBookmark(atomId)}
                          >
                            <Bookmark size={14} fill={bookmarkedSet.has(atomId) ? 'currentColor' : 'none'} />
                          </button>
                        )}
                        {canStudyThemed ? (
                          <button type="button" className="bk-mini-btn is-accent" data-testid={`btn-theme-study-${lesson.id}`} onClick={() => onOpenLesson(lesson, { id: activeTheme.id, tier: themeTierFilter })}>
                            Học bài trọn chủ đề
                          </button>
                        ) : (
                          <button type="button" className="bk-mini-btn is-accent" data-testid={`btn-theme-review-${atomId}`} onClick={() => startTopicReview([atomId])}>Ôn từ này</button>
                        )}
                      </div>
                    );
                  })
                  )}
                  {themeMatches.all.length > themeVisibleCount && (
                    <button
                      type="button"
                      className="bk-mini-btn"
                      onClick={() => setThemeVisibleCount((c) => c + 32)}
                    >
                      Xem thêm từ trong chủ đề ({themeVisibleCount}/{themeMatches.all.length})
                    </button>
                  )}
                </div>
              </>
            )}

            <div className="bk-page-foot">
              <span>Trang iii</span>
              <span>Chủ đề học</span>
            </div>
          </div>
        )}

        {activePanel === 'search' && (
          <div className="bk-panel" data-testid="panel-search">
            <div className="bk-page-head">
              <span className="bk-running-head">KẾT QUẢ TRA CỨU · 「{searchQuery}」</span>
              <button
                type="button"
                className="bk-mini-btn"
                onClick={() => {
                  setSearchQuery('');
                  onSelectPanel('chapters');
                }}
              >
                Xóa lọc
              </button>
            </div>

            <div className="bk-search-results">
              {searchResults.length === 0 ? (
                <div className="bk-empty-card" data-testid="search-empty-state">
                  <Search size={22} />
                  <h3>Không thấy từ khớp「{searchQuery}」</h3>
                  <p>Thử gõ từ gốc, phiên âm không dấu hoặc nghĩa tiếng Việt ngắn gọn.</p>
                  <button
                    type="button"
                    className="bk-mini-btn is-accent"
                    onClick={() => {
                      setSearchQuery('');
                      onSelectPanel('chapters');
                    }}
                  >
                    Quay lại mục lục
                  </button>
                </div>
              ) : (
                searchResults.map(({ atomId, lesson }) => {
                  const a = corpus.atoms[atomId];
                  const lockKind = curriculumStatus.classify(lesson);
                  const foundation = lockKind === 'prerequisite' ? curriculumStatus.foundationFor(lesson) : null;
                  return (
                    <div key={`${lesson.id}-${atomId}`} className="bk-search-row" data-testid="search-result" data-lock-kind={lockKind}>
                      <div className="bk-search-hz" lang={meta.bcp47}>{atomId}</div>
                      <div className="bk-search-info">
                        <div>
                          <strong>{a.p}</strong> {a.hv && <span>· {a.hv}</span>}
                        </div>
                        <div className="bk-search-v">{a.v}</div>
                        <small>
                          Vòng {lesson.r} · Tầng {lesson.t} · Bài #{lesson.tu}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="bk-icon-btn"
                        aria-label={`Nghe phát âm ${atomId}`}
                          aria-describedby="catalog-audio-disclosure"
                        disabled={isAtomAudioPending(a)}
                        title={isAtomAudioPending(a) ? "Âm thanh đang chờ xác minh" : undefined}
                        onClick={() => playTocSample(atomId, a.a)}
                      >
                        <Volume2 size={15} />
                      </button>
                      {onToggleBookmark && (
                        <button
                          type="button"
                          className={`bk-icon-btn ${bookmarkedSet.has(atomId) ? 'is-bookmarked' : ''}`}
                          aria-pressed={bookmarkedSet.has(atomId)}
                          aria-label={bookmarkedSet.has(atomId) ? `Bỏ lưu ${atomId}` : `Lưu từ khó ${atomId}`}
                          title={bookmarkedSet.has(atomId) ? 'Bỏ khỏi từ đã lưu' : 'Lưu vào từ khó'}
                          onClick={() => onToggleBookmark(atomId)}
                        >
                          <Bookmark size={14} fill={bookmarkedSet.has(atomId) ? 'currentColor' : 'none'} />
                        </button>
                      )}
                      {lockKind === 'available' ? <button
                        type="button" className="bk-mini-btn is-accent"
                        onClick={() => onOpenLesson(lesson, undefined, atomId)}>
                        Học ngay
                      </button> : <div className="bk-search-gate">
                        <span role="status">{curriculumStatus.lockMessage(lesson)}</span>
                        {foundation ? <button type="button" className="bk-mini-btn is-accent"
                          onClick={() => onOpenLesson(foundation)}>{curriculumStatus.routeLabel(lesson)} #{foundation.tu}</button>
                          : <span className="bk-pill-done">{lockKind === 'review-required' ? 'Chờ kiểm định' : 'Cần nền tảng'}</span>}
                      </div>}
                    </div>
                  );
                })
              )}
            </div>

            <div className="bk-page-foot">
              <span>Trang iv</span>
              <span>Tra cứu từ điển</span>
            </div>
          </div>
        )}

        {activePanel === 'atlas' && (
          <ScriptAtlasPanel meta={meta} audioRate={profile.audioRate} />
        )}

        {activePanel === 'review' && (
          <div className="bk-panel" data-testid="panel-review">
            <div className="bk-page-head">
              <span className="bk-running-head">SỔ ÔN CHỮ THÔNG MINH</span>
              <span className="bk-pill-muted">{activeReviewItems.length} thẻ</span>
            </div>

            <div className="bk-review-deck-tabs" role="tablist" aria-label="Chọn bộ thẻ ôn tập" data-testid="review-deck-tabs">
              <button
                type="button"
                role="tab"
                aria-selected={reviewDeckMode === 'due'}
                data-testid="review-tab-due"
                className={`bk-tier-tab ${reviewDeckMode === 'due' ? 'is-active' : ''}`}
                onClick={() => {
                  setReviewDeckMode('due');
                  beginReviewPass();
                }}
              >
                Đến hạn ({reviewQueue.items.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reviewDeckMode === 'learned' || reviewDeckMode === 'verified' || reviewDeckMode === 'topic-verified'}
                data-testid="review-tab-learned"
                className={`bk-tier-tab ${reviewDeckMode === 'learned' || reviewDeckMode === 'verified' || reviewDeckMode === 'topic-verified' ? 'is-active' : ''}`}
                onClick={() => {
                  setReviewDeckMode('learned');
                  beginReviewPass();
                }}
              >
                {reviewDeckMode === 'topic-verified' ? `Ôn chủ đề (${activeReviewItems.length})` : reviewDeckMode === 'verified' ? `Đã xác thực (${activeReviewItems.length})` : `Đã học (${learnedPoolIds.length})`}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reviewDeckMode === 'bookmarked'}
                data-testid="review-tab-bookmarked"
                className={`bk-tier-tab ${reviewDeckMode === 'bookmarked' ? 'is-active' : ''}`}
                onClick={() => {
                  setReviewDeckMode('bookmarked');
                  beginReviewPass();
                }}
              >
                Từ đã lưu ({bookmarkedPoolIds.length + previewBookmarkIds.length})
              </button>
            </div>

            {reviewDeckMode === 'bookmarked' && previewBookmarkIds.length > 0 && (
              <section className="bk-empty-card" data-testid="review-bookmark-preview">
                <h3>Từ đã lưu chưa đủ điều kiện ôn ({previewBookmarkIds.length})</h3>
                <p>Chỉ xem nghĩa, không phải bài kiểm tra. Học và xác thực trong lộ trình trước khi được ôn theo lịch, chữa lỗi hay nhận XP.</p>
                <div className="bk-search-results">
                  {previewBookmarkIds.map(id => {
                    const atom = corpus.atoms[id];
                    const lesson = corpus.lessons.find(l => l.w.includes(id));
                    return <div key={id} className="bk-search-row" data-testid="review-preview-row">
                      <div className="bk-search-info"><strong lang={meta.bcp47}>{id}</strong><div>{atom.p} · {atom.v}</div></div>
                      {lesson && <button type="button" className="bk-mini-btn" disabled={Boolean(studyGate(corpus, lesson, learned, evalState.statusByLesson))} onClick={() => onOpenLesson(lesson)}>Học theo lộ trình</button>}
                      {onToggleBookmark && <button type="button" className="bk-icon-btn" aria-label={`Bỏ lưu ${id}`} onClick={() => onToggleBookmark(id)}><Bookmark size={14} fill="currentColor" /></button>}
                    </div>;
                  })}
                </div>
              </section>
            )}

            {reviewDeckMode !== 'topic-verified' && memoryTelemetry.trackedCount > 0 && (
              <div className="bk-fsrs-telemetry" data-testid="fsrs-telemetry">
                <div className="bk-fsrs-stat">
                  <span>Độ nhớ hiện tại</span>
                  <strong>{memoryTelemetry.avgRetrievabilityPct}%</strong>
                </div>
                <div className="bk-fsrs-stat">
                  <span>Nhịp bền nhớ</span>
                  <strong>{memoryTelemetry.avgStabilityDays} ngày</strong>
                </div>
                <div className="bk-fsrs-stat">
                  <span>Mới / Củng cố / Bền</span>
                  <strong>
                    {memoryTelemetry.learningCount} · {memoryTelemetry.consolidatingCount} · {memoryTelemetry.durableCount}
                  </strong>
                </div>
              </div>
            )}

            {!currentReviewId && passState.complete && pass.ids.length > 0 ? (
              <section className="bk-empty-card" data-testid="review-pass-complete">
                <CheckCircle2 size={26} />
                <h3>Đã hoàn thành lượt ôn</h3>
                <p>Đã tự đánh giá {pass.rated.length}/{passState.total} thẻ{passState.skipped ? ` · ${passState.skipped} thẻ không còn đủ điều kiện` : ''}{pass.missed.length ? ` · ${pass.missed.length} từ đã quên` : ''}. Không tự lặp lại thẻ vừa ôn.</p>
                <div className="bk-grade-row">
                  {missedEligible.length > 0 && <button type="button" className="bk-mini-btn is-accent" data-testid="btn-review-missed" onClick={retryMissed}>Ôn lại {missedEligible.length} từ đã quên</button>}
                  {activeReviewItems.length > 0 && <button type="button" className="bk-mini-btn" data-testid={reviewDeckMode === 'topic-verified' ? 'btn-repeat-topic-review' : 'btn-repeat-review-pass'} onClick={() => beginReviewPass(activeReviewItems)}>Bắt đầu lượt mới</button>}
                  {reviewDeckMode === 'due' && learnedPoolIds.length > 0 && <button type="button" className="bk-mini-btn" data-testid="btn-practice-learned-now" onClick={() => { setReviewDeckMode('learned'); beginReviewPass(); }}>Luyện nhanh từ đã học</button>}
                  {reviewDeckMode === 'topic-verified' && <button type="button" className="bk-mini-btn" data-testid="btn-return-theme-review" onClick={() => navigatePanel('themes')}>Trở lại chủ đề</button>}
                </div>
              </section>
            ) : !currentReviewId || !currentReviewAtom ? (
              <div className="bk-empty-card" data-testid="review-empty-card">
                <Clock size={26} />
                <h3>
                  {reviewDeckMode === 'topic-verified' ? (activeReviewItems.length ? 'Đã xem hết thẻ trong lựa chọn này' : 'Không còn từ đủ điều kiện ôn trong lựa chọn này') : reviewDeckMode === 'bookmarked'
                    ? 'Chưa có từ đã lưu đủ điều kiện ôn'
                    : (reviewDeckMode === 'learned' || reviewDeckMode === 'verified')
                      ? 'Chưa có từ nào đã học'
                      : 'Chưa có thẻ đến hạn ôn'}
                </h3>
                <p>
                  {reviewDeckMode === 'topic-verified' ? 'Đây là phiên ôn nhanh, không cấp XP, không thay đổi mức xác thực, lịch ôn tập hoặc mở khóa bài mới.' : reviewDeckMode === 'due' && learnedPoolIds.length > 0
                    ? `Bạn đang đúng lịch hoàn hảo — có thể luyện nhanh ${learnedPoolIds.length} từ đã học ngay bây giờ.`
                    : reviewDeckMode === 'bookmarked'
                      ? 'Bấm biểu tượng đánh dấu ở bài học, chủ đề hoặc tra từ để lưu từ khó cần ôn riêng.'
                      : 'Học xong bài đầu tiên để mở lịch ôn tự động.'}
                </p>
                {reviewDeckMode === 'topic-verified' ? (
                  <div className="bk-grade-row">
                    {activeReviewItems.length > 0 && <button type="button" className="bk-mini-btn" data-testid="btn-repeat-topic-review" onClick={() => beginReviewPass(activeReviewItems)}>Ôn lại lựa chọn này</button>}
                    <button type="button" className="bk-mini-btn is-accent" data-testid="btn-return-theme-review" onClick={() => navigatePanel('themes')}>Trở lại chủ đề</button>
                  </div>
                ) : reviewDeckMode === 'due' && learnedPoolIds.length > 0 ? (
                  <button
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-practice-learned-now"
                    onClick={() => {
                      setReviewDeckMode('learned');
                      beginReviewPass();
                    }}
                  >
                    <Play size={15} fill="currentColor" /> Luyện nhanh {learnedPoolIds.length} từ đã học
                  </button>
                ) : nextLesson ? (
                  <button type="button" className="bk-primary-cta" onClick={() => onOpenLesson(nextLesson)}>
                    <Play size={15} fill="currentColor" /> Mở Bài #{nextLesson.tu}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="bk-review-card">
                {reviewDeckMode === 'topic-verified' && <div className="bk-audit-summary" role="status" data-testid="topic-review-no-progress">Ôn nhanh từ đã xác thực · không cấp XP, không đổi tiến độ hay lịch ôn.</div>}
                {reviewDeckMode !== 'topic-verified' && <div className="bk-audit-summary" data-testid="review-schedule-policy">{reviewDueNow ? 'Ôn đến hạn: tự đánh giá chỉ đặt lịch ôn, không cấp xác thực mới.' : 'Luyện xem lại: không thay đổi lịch ôn, xác thực hay XP.'}</div>}
                <div className="bk-review-meta">
                  <span>
                    Thẻ {Math.min(passState.position + 1, passState.total)}/{passState.total}
                  </span>
                  {reviewDeckMode !== 'topic-verified' && <span data-testid="review-card-health">
                    Độ nhớ {currentReviewR}% · bền {((currentReviewCard?.stability ?? 2.3)).toFixed(1)} ngày
                  </span>}
                </div>
                {reviewDeckMode !== 'topic-verified' && (
                <div className="bk-mem-meter" aria-hidden="true">
                  <div
                    className={`bk-mem-meter-fill ${
                      currentReviewR >= 75 ? 'is-strong' : currentReviewR >= 40 ? 'is-mid' : 'is-low'
                    }`}
                    style={{ width: `${Math.max(6, Math.min(100, currentReviewR))}%` }}
                  />
                </div>
                )}

                <div className="bk-review-hanzi" lang={meta.bcp47} data-testid="review-current-id">{currentReviewId}</div>
                <button
                  type="button"
                  className="bk-mini-btn"
                  aria-describedby="catalog-audio-disclosure"
                  disabled={isAtomAudioPending(currentReviewAtom)}
                  onClick={() =>
                    playTocSample(currentReviewId, currentReviewAtom.a)
                  }
                >
                  <Volume2 size={14} /> Nghe phát âm
                </button>

                {!reviewShowAnswer ? (
                  <button
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-review-reveal"
                    onClick={() => setRevealedReviewId(currentReviewId)}
                  >
                    Lật xem nghĩa & phiên âm (Space)
                  </button>
                ) : (
                  <div className="bk-review-answer">
                    <div className="bk-review-py">
                      {currentReviewAtom.p} {currentReviewAtom.hv && <span>· {currentReviewAtom.hv}</span>}
                    </div>
                    <div className="bk-review-meaning">{currentReviewAtom.v}</div>
                    <div className="bk-grade-row">
                      {(
                        [
                          ['again', 'Quên'],
                          ['hard', 'Khó'],
                          ['good', 'Nhớ'],
                          ['easy', 'Rất dễ'],
                        ] as [ReviewGrade, string][]
                      ).map(([g, label], gIdx) => (
                        <button
                          key={g}
                          type="button"
                          data-testid={`review-grade-${g}`}
                          className={`bk-grade-btn is-${g}`}
                          onClick={() => handleGradeReviewCard(currentReviewId, g)}
                        >
                          <span>{gIdx + 1}. {label}</span>
                          {reviewDeckMode !== 'topic-verified' && reviewDueNow && currentReviewIntervals && (
                            <small className="bk-grade-ivl">{currentReviewIntervals[g]}</small>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {topConfusions.some(cp => eligibleReview?.known.has(cp.expectedId) && eligibleReview?.known.has(cp.confusedWithId)) && (
                  <div className="bk-confusion-box" data-testid="confusion-alerts">
                    <div className="bk-section-kicker">CẶP TỪ BẠN HAY NHẦM (MA TRẬN PHÂN BIỆT)</div>
                    <div className="bk-confusion-list">
                      {topConfusions.filter(cp => eligibleReview?.known.has(cp.expectedId) && eligibleReview?.known.has(cp.confusedWithId)).map((cp) => (
                        <span key={`${cp.expectedId}-${cp.confusedWithId}`} className="bk-confusion-pill">
                          <strong lang={meta.bcp47}>{cp.expectedId}</strong> ↔{' '}
                          <strong lang={meta.bcp47}>{cp.confusedWithId}</strong> ({cp.count}×)
                        </span>
                      ))}
                    </div>
                  </div>
                )}


              </div>
            )}

            {reviewDeckMode !== 'topic-verified' && (
                <ErrorRepairRoom
                  key={profile.profileId + ":" + profile.lang}
                  corpus={corpus}
                  progress={progress}
                  audioRate={profile.audioRate}
                  onRepairAnswer={onRepairAnswer}
                  onRecordConfusion={onRecordConfusion}
                />
            )}

            <div className="bk-page-foot">
              <span>Trang v</span>
              <span>Sổ Ôn Chữ</span>
            </div>
          </div>
        )}

        {activePanel === 'exam' && (
          <ExamCertPanel
            corpus={corpus}
            progress={progress}
            learnerName={profile.name || authSession.user?.name || 'Học viên Mộc Thư'}
            audioRate={profile.audioRate}
            initialRing={effectiveRing}
            onNotify={onNotify}
            onBack={() => navigatePanel('chapters')}
          />
        )}

        {activePanel === 'blitz' && (
          <div className="bk-panel" data-testid="panel-blitz">
            <div className="bk-page-head">
              <span className="bk-running-head">ÔN NHANH · 20 CÂU</span>
              <div className="bk-head-actions">
                <span className="bk-pill-muted">Vòng {blitzRing}</span>
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-exit-blitz"
                  onClick={() => onSelectPanel('chapters')}
                >
                  Quay lại
                </button>
              </div>
            </div>

            <div className="bk-ring-pills" role="group" aria-label="Chọn vòng ôn tập">
              {meta.rings.map((r, idx) => (
                <button
                  key={r}
                  type="button"
                  className={`bk-ring-pill ${blitzRing === r ? 'is-active' : ''}`}
                  onClick={() => resetBlitz(r)}
                >
                  {meta.ringNames[idx] ?? `V${r}`}
                </button>
              ))}
            </div>

            {blitzPlan?.legacyUnconfirmed ? (
              <div className="bk-hint-banner" data-testid="blitz-legacy-notice">Một số từ của kỳ xếp tầng cũ chưa có bài hoàn thành để đối chiếu ({blitzPlan.legacyUnconfirmed}). Lịch sử được giữ nguyên; hãy học lại các bài tương ứng trước khi ôn nhanh.</div>
            ) : null}
            {!blitzItems.length ? (
              <div className="bk-empty-card" data-testid="blitz-insufficient">
                <h3>{blitzPlan?.reason === 'insufficient-distinct-choices' ? 'Chưa đủ lựa chọn khác nghĩa để ôn' : 'Chưa đủ từ đã học để ôn nhanh'}</h3>
                <p>Có {blitzPlan?.eligible ?? 0} từ gốc đủ điều kiện trong vòng này; cần ít nhất {BLITZ_REVIEW_SIZE} từ và các lựa chọn khác nghĩa. Chỉ ôn các từ đã học và đã xác thực, không dùng từ mới. Ôn nhanh không cấp XP, không mở tầng hay đổi tiến độ.</p>
                <button type="button" className="bk-mini-btn is-accent" onClick={() => onSelectPanel('chapters')}>Quay lại học</button>
              </div>
            ) : !blitzDone && blitzItems[blitzIdx] ? (
              <div className="bk-blitz-body">
                <div className="bk-blitz-head">
                  <span>
                    Câu {blitzIdx + 1}/{blitzItems.length} · Ôn từ đã học, không đổi tiến độ
                  </span>
                </div>
                <div className="bk-blitz-hero">
                  <div className="bk-review-hanzi" lang={meta.bcp47}>{blitzItems[blitzIdx].atomId}</div>
                  <button
                    type="button"
                    className="bk-mini-btn"
                    disabled={isAtomAudioPending(blitzItems[blitzIdx].atom)}
                    onClick={() =>
                      playTocSample(blitzItems[blitzIdx].atomId, blitzItems[blitzIdx].atom.a)
                    }
                  >
                    <Volume2 size={14} /> Nghe phát âm
                  </button>
                </div>
                <div className="bk-blitz-grid">
                  {blitzItems[blitzIdx].options.map((opt, idx) => (
                    <button
                      key={opt.label}
                      type="button"
                      className="bk-choice-btn"
                      data-testid={`blitz-opt-${idx}`}
                      onClick={() => answerBlitz(idx)}
                    >
                      <span className="bk-choice-key">{idx + 1}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bk-empty-card" data-testid="blitz-review-result">
                <h3>{blitzFailedId ? `Dừng tại từ “${blitzFailedId}”` : `Hoàn thành lượt ôn Vòng ${blitzRing}!`}</h3>
                <p>
                  {blitzFailedId
                    ? `Chữ ${blitzFailedId} (${corpus.atoms[blitzFailedId]?.p} = ${corpus.atoms[blitzFailedId]?.v}) chưa chính xác.`
                    : `Đúng ${blitzPassed.length}/${blitzItems.length} câu. Kết quả chỉ để ôn, không cấp XP hay mở tầng.`}
                </p>
                <button type="button" className="bk-mini-btn is-accent" onClick={() => resetBlitz(blitzRing)}>
                  Ôn lại
                </button>
              </div>
            )}

            <div className="bk-page-foot">
              <span>Trang vi</span>
              <span>Ôn tập nhanh</span>
            </div>
          </div>
        )}

        {activePanel === 'audit' && (
          <div className="bk-panel" data-testid="panel-audit">
            <div className="bk-page-head">
              <span className="bk-running-head">THỐNG KÊ KHO TỪ</span>
              <div className="bk-head-actions">
                <span className="bk-pill-muted">{themesList.length} chủ đề</span>
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-exit-audit"
                  onClick={() => navigatePanel('profile')}
                >
                  Quay lại
                </button>
              </div>
            </div>

            <div className="bk-audit-summary">
              <strong>{corpus.audit.closedTotal.toLocaleString('vi-VN')}</strong> mục từ trong{' '}
              <strong>{corpus.lessons.length.toLocaleString('vi-VN')}</strong> trang bài học ({themesList.length} chủ đề).
            </div>

            <div className="bk-audit-grid">
              <div className="bk-audit-cell">
                <span>Mục nền tảng</span>
                <strong>{corpus.audit.totalSingles.toLocaleString('vi-VN')} mục</strong>
              </div>
              <div className="bk-audit-cell">
                <span>Mục học tầng 2 / 3 / 4+</span>
                <strong>
                  {corpus.audit.t2Count} · {corpus.audit.t3Count} · {corpus.audit.t4Count}
                </strong>
              </div>
              <div className="bk-audit-cell">
                <span>Đã phân loại chủ đề</span>
                <strong>{coverage.classified.toLocaleString('vi-VN')} mục</strong>
              </div>
              <div className="bk-audit-cell">
                <span>Chưa phân loại chủ đề</span>
                <strong>{coverage.unclassified.toLocaleString('vi-VN')} mục</strong>
              </div>
            </div>

            <div className="bk-page-foot">
              <span>Trang vii</span>
              <span>Thống kê kho từ</span>
            </div>
          </div>
        )}

        {activePanel === 'profile' && (
          <div className="bk-panel" data-testid="panel-profile">
            <div className="bk-page-head">
              <span className="bk-running-head">{profileSection === 'summary' ? 'HỒ SƠ NGƯỜI HỌC' : 'CÀI ĐẶT'}</span>
              <span className="bk-pill-muted">{authSession.user ? 'Đã đăng nhập' : 'Đọc trên máy'}</span>
            </div>

            <nav className="mt-profile-tabs" aria-label="Hồ sơ và cài đặt">
              <button type="button" data-testid="profile-section-summary" aria-pressed={profileSection === 'summary'} onClick={() => setProfileSection('summary')}>Hồ sơ & tiến độ</button>
              <button type="button" data-testid="profile-section-settings" aria-pressed={profileSection === 'settings'} onClick={() => setProfileSection('settings')}>Cài đặt</button>
            </nav>
            {profileSection === 'summary' ? (
              <>
            <div className="bk-setting-group" data-testid="profile-momentum-panel">
              <div className="bk-section-kicker">LỊCH ĐỌC 28 NGÀY & TIẾN ĐỘ 4 TẦNG CHỮ</div>
              <div className="bk-heatmap-28" role="list" aria-label="Lịch đọc 28 ngày gần nhất">
                {last28Days.map((day) => (
                  <span
                    key={day.iso}
                    role="listitem"
                    title={`${day.label}${day.active ? ' · Đã học' : ''}`}
                    className={`bk-heat-cell ${day.active ? 'is-active' : ''} ${day.isToday ? 'is-today' : ''}`}
                  />
                ))}
              </div>
              <div className="bk-tier-bars">
                {([1, 2, 3, 4] as const).map((tier) => {
                  const done = evalState.tierDone[tier] ?? 0;
                  const total = evalState.tierTotal[tier] ?? 0;
                  const pct = total > 0 ? Math.round((done * 100) / total) : 0;
                  return (
                    <div key={tier} className="bk-tier-bar-row">
                      <span className="bk-tier-bar-label">{meta.tierLabels[tier - 1]}</span>
                      <div className="bk-tier-bar-track" aria-hidden="true">
                        <div className="bk-tier-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="bk-tier-bar-num">
                        {done}/{total}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button type="button" className="bk-mini-btn" data-testid="toc-nav-audit" onClick={() => navigatePanel('audit')}>
              <BarChart3 size={15}/> Thống kê kho học liệu
            </button>
            <FamilyAndBadgesSection
              section="identity"
              corpus={corpus}
              activeProfileId={profile.profileId || 'default'}
              familyProfiles={familyProfiles}
              progress={progress}
              onSwitchProfile={onSwitchFamilyProfile}
              onAddProfile={onAddFamilyProfile}
              onRemoveProfile={onRemoveFamilyProfile}
              onImportBackup={onImportBackup}
            />

            <form className="bk-profile-form" onSubmit={handleSaveProfile} noValidate>
              <div className="bk-two-col">
                <label className="bk-field-paper">
                  <span>Tên hiển thị</span>
                  <input
                    id="profile-display-name"
                    name="profileDisplayName"
                    type="text"
                    value={editName}
                    data-testid="profile-input-name"
                    placeholder="Nhập tên của bạn"
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </label>
                {authSession.user ? (
                  <div data-testid="profile-account-email" className="bk-field-paper">
                    <span>Email tài khoản (không chỉnh sửa)</span>
                    <strong>{authSession.user.email}</strong>
                  </div>
                ) : (
                  <div className="bk-privacy-note" data-testid="guest-profile-identity">
                    Đang đọc không đăng nhập. Lưu tên hiển thị không tạo tài khoản.
                    <button type="button" className="bk-mini-btn" data-testid="profile-open-account" onClick={onOpenAccount}>Đăng nhập bằng email và mật khẩu</button>
                  </div>
                )}
              </div>
              <button type="submit" className="bk-mini-btn is-accent" data-testid="btn-save-profile">
                Lưu hồ sơ
              </button>
            </form>

              </>
            ) : (
              <>
            <div className="bk-auth-status-card" data-testid="profile-auth-status">
              <ShieldCheck size={18} className="bk-auth-shield" />
              <div className="bk-auth-status-copy">
                <strong>
                  {authSession.user
                    ? `${authSession.user.name} · ${authSession.user.email}`
                    : 'Đang đọc không cần tài khoản'}
                </strong>
                <small>
                  {authStorage.title}. {authStorage.detail}
                </small>
              </div>
              {authSession.user ? (
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-logout-account"
                  onClick={() => void onLogout()}
                >
                  Đăng xuất
                </button>
              ) : (
                <button type="button" className="bk-mini-btn is-accent" onClick={onOpenAccount}>
                  Đăng nhập bằng email và mật khẩu
                </button>
              )}
            </div>

            <div className="bk-setting-group">
              <div className="bk-section-kicker">GIAO DIỆN & ÂM THANH</div>
              <div className="mt-preference-row">
                <span>Màu giấy đọc</span>
            <div className="bk-paper-swatches" role="radiogroup" aria-label="Chọn màu giấy chống mỏi mắt">
              {PAPER_TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={profile.paperTone === t.id}
                  data-testid={`paper-tone-${t.id}`}
                  className={`bk-paper-dot ${profile.paperTone === t.id ? 'is-active' : ''}`}
                  style={{ ['--dot-swatch' as string]: t.swatch } as React.CSSProperties}
                  title={`${t.labelVi}: ${t.hintVi}`}
                  aria-label={`Chế độ ${t.labelVi}`}
                  onClick={() => onSelectPaperTone(t.id)}
                />
              ))}
            </div>
              </div>
              <div className="mt-preference-row">
                <span>Ánh sáng và tiếng lật giấy</span>
                <div className="bk-head-actions">

            <button
              type="button"
              className="bk-icon-btn"
              data-testid="btn-toc-ambiance"
              aria-pressed={profile.deskAmbiance === 'morning'}
              onClick={onToggleAmbiance}
              title={profile.deskAmbiance === 'evening' ? 'Ánh nắng sớm thư phòng' : 'Ánh đèn bàn tối ấm'}
              aria-label={profile.deskAmbiance === 'evening' ? 'Ánh nắng sớm thư phòng' : 'Ánh đèn bàn tối ấm'}
            >
              {profile.deskAmbiance === 'evening' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              type="button"
              className="bk-icon-btn"
              data-testid="btn-toc-foley"
              aria-pressed={profile.foleyEnabled}
              onClick={onToggleFoley}
              title={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
              aria-label={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
            >
              {profile.foleyEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

                </div>
              </div>
            </div>
            <div className="bk-setting-group">
              <div className="bk-section-kicker">ĐỘ TUỔI & TỐC ĐỘ ĐỌC</div>
              <div className="bk-lang-inline">
                {AGE_GROUPS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    data-testid={`profile-age-${a.id}`}
                    aria-pressed={profile.ageGroup === a.id}
                    className={`bk-paper-chip ${profile.ageGroup === a.id ? 'is-active' : ''}`}
                    onClick={() => handleSelectAge(a.id)}
                  >
                    {a.labelVi} ({a.rangeVi})
                  </button>
                ))}
              </div>
              <AudioRateSelect rate={profile.audioRate} onChange={rate=>onUpdateProfile({audioRate:rate})} testId="profile-audio-rate" />
            </div>

            <div className="bk-setting-group">
              <div className="bk-section-kicker">QUYỀN DỮ LIỆU CÁ NHÂN</div>
              <LocalRecoveryPanel session={authSession} profileId={profile.profileId} lang={profile.lang}/>
              <div className="bk-privacy-actions">
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-export-data"
                  onClick={handleExportData}
                >
                  <Download size={14} /> Sao lưu JSON
                </button>
                {confirmReset === null ? (
                  <button type="button" className="bk-mini-btn" onClick={() => setConfirmReset('choose')}>
                    <RotateCcw size={14} /> Đặt lại tiến độ
                  </button>
                ) : confirmReset === 'choose' ? (
                  <div className="bk-confirm-row" role="group" aria-label="Chọn phạm vi đặt lại">
                    <span>Chọn phạm vi xóa; chưa có dữ liệu nào bị xóa.</span>
                    <button type="button" className="bk-mini-btn" data-testid="reset-select-book" onClick={()=>selectResetScope('book')}>Chỉ tiến độ sách đang mở</button>
                    <button type="button" className="bk-mini-btn" data-testid="reset-select-all" onClick={()=>selectResetScope('all-local')}>Toàn bộ dữ liệu học của phiên hiện tại</button>
                    <button type="button" className="bk-mini-btn" onClick={()=>setConfirmReset(null)}>Hủy</button>
                  </div>
                ) : (
                  <div className="bk-confirm-row" role="group" aria-label="Xác nhận xóa dữ liệu đã chọn" aria-describedby="reset-scope-warning">
                    <p id="reset-scope-warning" role="alert" className="bk-privacy-note">{resetIntentWarning(confirmReset)}</p>
                    <button type="button" className="bk-mini-btn" data-testid="reset-cancel" onClick={()=>setConfirmReset(null)}>Hủy, giữ dữ liệu</button>
                    <button type="button" className="bk-mini-btn" onClick={()=>{if(handleExportData())setConfirmReset(null);}}>Sao lưu sách đang mở trước</button>
                    <button type="button" className="bk-mini-btn is-danger" data-testid={confirmReset.scope==='book'?'reset-confirm-book':'btn-erase-all'} onClick={()=>confirmSelectedReset(confirmReset)}>
                      {confirmReset.scope==='book'?'Xác nhận xóa tiến độ sách này':'Xác nhận xóa toàn bộ dữ liệu học cục bộ'}
                    </button>
                  </div>
                )}
              </div>
              <p className="bk-privacy-note">Sao lưu chỉ chứa tiến độ cuốn sách đang mở trong hồ sơ này. Khi khôi phục, kiểm tra đúng sách và hồ sơ trước khi xác nhận.</p>
              <p className="bk-privacy-note" data-testid="profile-privacy-note">
                {authStorage.privacyNote}
              </p>
            </div>

            <FamilyAndBadgesSection section="data" corpus={corpus} activeProfileId={profile.profileId || 'default'}
              familyProfiles={familyProfiles} progress={progress} onSwitchProfile={onSwitchFamilyProfile}
              onAddProfile={onAddFamilyProfile} onRemoveProfile={onRemoveFamilyProfile} onImportBackup={onImportBackup}/>
              </>
            )}
            <div className="bk-page-foot">
              <span>Trang viii</span>
              <span>{profileSection === 'summary' ? 'Hồ sơ' : 'Cài đặt'}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
