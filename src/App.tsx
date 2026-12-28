import { useEffect, useMemo, useRef, useState } from 'react';
import {initializeStorageOwner,setStorageOwner,getStorageOwnerRevision} from './core/storageOwner';
import { BookOpen } from 'lucide-react';
import { getLanguageBook } from './core/languageRegistry';
import {
  ALL_LANG_IDS,
  FOREST_LANGUAGES,
  getCorpusMeta,
  type CompiledCorpus,
  type CompiledLesson,
  type LangId,
  type WorldRing,
} from './core/types';
import {
  evaluateLessons,
  getSavedProgressSummaryByLang,
  type ShelfProgress,
  loadProgress,
  resetProgress,
  type ProgressSnapshot,
  type ReviewGrade,
} from './core/worldStore';
import {
  addFamilyProfile,
  createDefaultProfile,
  getAgeGroupSpec,
  loadFamilyProfiles,
  readFamilyReadingPreference,
  loadLearnerProfile,
  PAPER_TONES,
  saveLearnerProfile,
  type AgeGroup,
  type FamilyProfileSlot,
  type LearnerProfile,
  type PaperTone,
} from './core/profileStore';
import {
  applySyncedMultiLangProgress,
  restoreLocalVaultProgress,
  checkAuthSession,
  logoutAccount,
  syncProgressToAccount,
  accountSyncFailureMessage,
  type AuthSessionState,
} from './core/authClient';
import { setActiveProgressProfileId, getActiveProgressProfileId, storageKeyForLang, saveProgress, isCanonicalEnglishCorpus, confirmCanonicalEnglishCorpus, confirmCanonicalGermanCorpus,quizDonorReadinessForProgress,QUIZ_DONOR_REQUIRED } from './core/worldStore';
import { registerCorpusAudioReview } from './core/audioReviewPolicy';
import { stopHanziAudio } from './core/audio';
import { CORPUS_REVISION, decodeReleaseCorpus } from './core/corpusRevision';
import { playPageFlipSound, setFoleyEnabled } from './core/pageSound';
import { withBase } from './core/assetUrl';
import { verifiedStudyAtoms, standardRecordedStudyAtoms, planThemeLessons, studyGate } from './core/lessonIntegrity';
import {readTopicResume,clearTopicResume} from './core/topicTargetRuntime';
import {resolveTopicPathwayRequest, type TopicPathwayRequest} from './core/topicPathway';
import {clearTopicRoute,rememberTopicRoute,resolveTopicRouteResume} from './core/topicRouteResume';
import {readLastOpenLesson,rememberLastOpenLesson,clearLastOpenLesson,resolveLastOpenLesson,completePersistedLesson,reviewPersistedGrade} from './core/resumeStore';
// Public production contains complete independent corpora; do not require a private delta overlay.
async function fetchLanguageCorpus(lang: LangId, cache: Map<LangId, CompiledCorpus>, signal?: AbortSignal): Promise<CompiledCorpus> {
  const cached = cache.get(lang);
  if (cached) return cached;
  const res = await fetch(withBase(`/data/${lang}-world-compiled.json?v=${CORPUS_REVISION}`), { signal, cache: 'no-cache' });

  const data = await decodeReleaseCorpus(lang, res);
  // The migration is paired with the canonical corpus; reject an old CDN/offline EN payload.
  if (lang === 'en' && !isCanonicalEnglishCorpus(data)) {
    throw new Error('Phiên bản dữ liệu Anh ngữ chưa cập nhật. Vui lòng kết nối mạng và tải lại.');
  }
  if (!signal?.aborted) { registerCorpusAudioReview(data); cache.set(lang, data); }
  return data;
}
import { createCorpusRequestPool } from './core/corpusRequestPool';
import { clearLearningDraft, clearLearningDrafts, readLearningDraft } from './core/studySession';
import { parseProgressBackup, applyScopedBackup, captureProgressBackup, MAX_PROGRESS_BACKUP_BYTES } from './core/backupImport';
import { eraseScopedLearnerData } from './core/scopedDataErase';
import { mutatePersistedProgress } from './core/progressMutation';
import { recordPersistedConfusion } from './core/progressFieldCommit';
import { LibraryBookshelfIntro, SHELF_BOOKS } from './book/LibraryBookshelfIntro';
import { BookCover } from './book/BookCover';
import { TableOfContentsSpread, type TocPanel } from './book/TableOfContentsSpread';
import { LessonSpread } from './book/LessonSpread';
import { AmbientDustCanvas } from './book/LuxuryMotionFX';
import { installGlobalPaperTexture } from './book/paperTextureEngine';

type AppView = 'shelf' | 'cover' | 'toc' | 'lesson';
type TurnAnim = 'idle' | 'turn-next' | 'turn-prev' | 'open-in';

// Authenticate first, then mount a fully isolated study UI. Switching identity remounts
// every child (review queue, audio, modal, drafts) so no prior account state survives.
export default function App() {
  const [context,setContext]=useState<{session:AuthSessionState;generation:number}|null>(null);
  const generation=useRef(0);
  const selectSession=(session:AuthSessionState,requestedLang?:LangId)=>{
    stopHanziAudio();
    setStorageOwner(session.user?{mode:session.mode,id:session.user.id}:null);
    setActiveProgressProfileId('default');
    let next=loadLearnerProfile();
    const savedProfileId=next.profileId;
    setActiveProgressProfileId('default');
    if(session.user){
      if(session.syncedProgressByLang||session.syncedProgress){
        if(session.mode==='local-pbkdf2')restoreLocalVaultProgress(session.syncedProgressByLang,session.syncedProgress);
        else applySyncedMultiLangProgress(session.syncedProgressByLang,session.syncedProgress);
      }
      next={...next,authMode:'account',email:session.user.email,
        name:savedProfileId==='default'?session.user.name:next.name};
      if(requestedLang){
        const id=readLastOpenLesson('default',requestedLang);
        next={...next,profileId:'default',name:session.user.name,lang:requestedLang,
          activeRing:1,lastLessonId:id,bookOpened:true,resumeOnReload:Boolean(id)};
      }
    }else{
      // Guest account never carries a previous authenticated name or email.
      next={...next,email:'',authMode:next.authMode==='account'?'guest':next.authMode};
    }
    saveLearnerProfile(next);
    setContext({session,generation:++generation.current});
  };
  useEffect(()=>{
    initializeStorageOwner();
    let cancelled=false,attempt=0;
    const hydrate=()=>{const ticket=++attempt;void checkAuthSession().then(st=>{if(!cancelled&&ticket===attempt)selectSession(st);});};
    hydrate();
    const onStorage=(event:StorageEvent)=>{if(event.key==='moc-thu-auth-active-v1'||event.key===null)hydrate();};
    window.addEventListener('storage',onStorage);
    return ()=>{cancelled=true;window.removeEventListener('storage',onStorage);};
  },[]);
  if(!context)return <div className="bk-loading" role="status" aria-live="polite"><BookOpen size={26}/>Đang kiểm tra phiên học...</div>;
  return <StudyApp key={context.generation} initialSession={context.session} onSessionChange={selectSession}/>;
}

type TopicPathwayContext = TopicPathwayRequest & { ownerRevision:number; profileId:string; lang:LangId };

function StudyApp({initialSession,onSessionChange}:{initialSession:AuthSessionState;onSessionChange:(st:AuthSessionState,lang?:LangId)=>void}) {
  const ownerRevision=useRef(getStorageOwnerRevision()).current;
  const isOwnerCurrent=()=>ownerRevision===getStorageOwnerRevision();
  const logoutBusyRef=useRef(false);
  const [profile, setProfile] = useState<LearnerProfile>(() => loadLearnerProfile());
  const liveProfileRef=useRef(profile);
  liveProfileRef.current=profile;
  const backupContextRef=useRef({profileId:profile.profileId,lang:profile.lang,revision:0});
  if (backupContextRef.current.profileId!==profile.profileId || backupContextRef.current.lang!==profile.lang) {
    backupContextRef.current={profileId:profile.profileId,lang:profile.lang,revision:backupContextRef.current.revision+1};
  }
  const [familyProfiles, setFamilyProfiles] = useState<FamilyProfileSlot[]>(() => loadFamilyProfiles());
  const [corpus, setCorpus] = useState<CompiledCorpus | null>(null);
  const [corpusLoading, setCorpusLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [progress, setProgress] = useState<ProgressSnapshot>(() => loadProgress(profile.lang));
  const [progressByLang, setProgressByLang] = useState<Record<LangId, ShelfProgress>>(
    () => getSavedProgressSummaryByLang(),
  );
  const authSession=initialSession;
  const liveAuthSessionRef=useRef(authSession);
  liveAuthSessionRef.current=authSession;
  const syncWarningRef=useRef<string|null>(null);

  const corpusCacheRef = useRef<Map<LangId, CompiledCorpus>>(new Map());
  const requestCorpusRef = useRef<((lang: LangId) => Promise<CompiledCorpus>) | null>(null);
  if (!requestCorpusRef.current) {
    requestCorpusRef.current = createCorpusRequestPool(corpusCacheRef.current, lang => fetchLanguageCorpus(lang, corpusCacheRef.current));
  }
  const requestCorpus = requestCorpusRef.current;
  const prefetchCorpus = (lang: LangId) => {
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    // Only an explicit Open action requests this warm-up. The cover effect joins
    // the same promise; prefetch itself never installs a corpus or mutates UI.
    void requestCorpus(lang).catch(() => { /* selected book can retry on open */ });
  };

  useEffect(() => {
    installGlobalPaperTexture();
  }, []);

  const [view, setView] = useState<AppView>(() => (profile.bookOpened ? profile.resumeOnReload&&profile.lastLessonId?'lesson':'toc' : 'shelf'));
  const [coverAuthRequested,setCoverAuthRequested]=useState(false);
  const liveViewRef = useRef(view);
  liveViewRef.current = view;
  const [tocPanel, setTocPanel] = useState<TocPanel>(()=>profile.bookOpened&&!profile.resumeOnReload&&readTopicResume(profile.profileId,profile.lang)?'themes':'chapters');
  const [topicGoal, setTopicGoal] = useState<{ id: string; tier: number } | null>(null);
  // Ordinary canonical pathway is a navigation goal, never a topic proof or stored course completion.
  const [pathwayContext,setPathwayContext]=useState<TopicPathwayContext|null>(null);
  const currentPathway=pathwayContext?.ownerRevision===ownerRevision&&isOwnerCurrent()&&
    pathwayContext.profileId===profile.profileId&&pathwayContext.lang===profile.lang?pathwayContext:null;
  useEffect(()=>{setPathwayContext(null);},[ownerRevision,profile.profileId,profile.lang]);
  const [replayMode, setReplayMode] = useState(false);
  const [forceTeaching, setForceTeaching] = useState(false);
  const [lessonAttempt, setLessonAttempt] = useState(0);
  const [requestedWordId, setRequestedWordId] = useState<string | null>(null);
  const resumePendingRef=useRef(Boolean(profile.bookOpened&&profile.resumeOnReload&&profile.lastLessonId));
  // Mount-only restore for an explicitly open book already on its TOC.
  // Wait for the pinned corpus before mounting that TOC's selection state.
  const initialTocRoute=useRef({profileId:profile.profileId,lang:profile.lang,lastId:profile.lastLessonId});
  const [tocRouteRestorePending,setTocRouteRestorePending]=useState(Boolean(profile.bookOpened&&!profile.resumeOnReload&&profile.lastLessonId));
  const [activeLessonId, setActiveLessonId] = useState<string | null>(profile.lastLessonId);
  const liveLessonIdRef=useRef(activeLessonId);
  liveLessonIdRef.current=activeLessonId;
  const lastFocusedBookRoute = useRef<string | null>(null);
  const [isOpeningCover, setIsOpeningCover] = useState(false);
  const [turnAnim, setTurnAnim] = useState<TurnAnim>('idle');
  const [toast, setToast] = useState('');

  const toastTimer = useRef<number | null>(null);
  const turnTimer = useRef<number | null>(null);

  // A preview on the shelf needs no full book data. Load only after an
  // explicit open or when restoring an already-open book/lesson.
  useEffect(() => {
    if (view === 'shelf') {
      setCorpusLoading(false);
      setError(null);
      return;
    }
    const lang = profile.lang;
    const progressProfileId = getActiveProgressProfileId();
    let subscribed = true;
    const isCurrent = () => isOwnerCurrent() && subscribed && liveViewRef.current !== 'shelf' &&
      liveProfileRef.current.lang === lang && liveProfileRef.current.profileId === profile.profileId &&
      getActiveProgressProfileId() === progressProfileId;
    const installCorpus = (data: CompiledCorpus) => {
      if (!isCurrent()) return;
      registerCorpusAudioReview(data);
      if (lang === 'en' && confirmCanonicalEnglishCorpus(data)) {
        setProgress(loadProgress('en'));
      }
      if (lang === 'de' && confirmCanonicalGermanCorpus(data)) setProgress(loadProgress('de'));
      setCorpus(data);
      setProgressByLang(getSavedProgressSummaryByLang(corpusCacheRef.current));
    };
    const cached = corpusCacheRef.current.get(lang);
    if (cached) {
      installCorpus(cached);
      setCorpusLoading(false);
      setError(null);
      return;
    }
    setCorpusLoading(true);
    setError(null);
    void requestCorpus(lang).then(data => {
      if (!isCurrent()) return;
      installCorpus(data);
      setCorpusLoading(false);
    }).catch(err => {
      if (!isCurrent() || err?.name === 'AbortError') return;
      setCorpusLoading(false);
      setError('Chưa tải được cuốn sách này. Kiểm tra mạng rồi bấm Thử lại.');
    });
    // A shared immutable fetch may complete for the cache after a consumer
    // leaves. Only the current profile/lang/view is allowed to install it.
    return () => { subscribed = false; };
  }, [profile.lang, profile.profileId, reloadTick, view, requestCorpus]);

  // Reload isolated progress whenever switching to another book language
  useEffect(() => {
    const loaded = loadProgress(profile.lang);
    setProgress(loaded);
    setProgressByLang(getSavedProgressSummaryByLang(corpusCacheRef.current));
  }, [profile.lang]);

  // Clamp activeRing cleanly whenever switching to a book with fewer rings (e.g. ZH 7 rings -> KO 4 rings)
  useEffect(() => {
    if (!corpus) return;
    const meta = getCorpusMeta(corpus);
    const maxRing = meta.rings[meta.rings.length - 1] ?? 1;
    if (profile.activeRing > maxRing) {
      updateProfile({ activeRing: 1 });
    }
  }, [corpus]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    setFoleyEnabled(profile.foleyEnabled);
  }, [profile.foleyEnabled]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (turnTimer.current) window.clearTimeout(turnTimer.current);
    };
  }, []);

  const flashToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  };

  const triggerTurn = (anim: TurnAnim) => {
    if (turnTimer.current) window.clearTimeout(turnTimer.current);
    playPageFlipSound('turn');
    setTurnAnim('idle');
    window.requestAnimationFrame(() => {
      setTurnAnim(anim);
      turnTimer.current = window.setTimeout(() => setTurnAnim('idle'), 560);
    });
  };

  const updateProfile = (patch: Partial<LearnerProfile>) => {
    if(!isOwnerCurrent())return;
    setProfile((prev) => {
      if(!isOwnerCurrent())return prev;
      const next = { ...prev, ...patch };
      saveLearnerProfile(next);
      return next;
    });
  };

  useEffect(() => { setFamilyProfiles(loadFamilyProfiles()); }, [profile.ageGroup, profile.audioRate]);

  const refreshShelfSummaries = (verified?:Partial<Record<LangId,ProgressSnapshot>>) => {
    if(!verified){setProgressByLang(getSavedProgressSummaryByLang(corpusCacheRef.current));return;}
    // An import already verified these exact bytes. Do not replace their shelf
    // summaries with tolerant fallback reads; unrelated shelves are unchanged.
    const updates:Partial<Record<LangId,ShelfProgress>>={};
    for(const id of ALL_LANG_IDS){
      const p=verified[id];if(!p)continue;
      const c=corpusCacheRef.current.get(id);
      if(c){
        const e=evaluateLessons(c,p,'ring-wave');
        updates[id]={lessons:Object.values(e.tierDone).reduce((sum,n)=>sum+n,0),xp:p.xp,due:e.dueCount,validated:true};
      }else updates[id]={lessons:p.completedLessonIds.length,xp:p.xp,due:0,validated:false};
    }
    setProgressByLang(prev=>({...prev,...updates}));
  };

  const evalState = useMemo(() => {
    if (!corpus) return null;
    return evaluateLessons(corpus, progress, profile.lockMode);
  }, [corpus, progress, profile.lockMode]);

  const learned = useMemo(() => corpus ? verifiedStudyAtoms(corpus,progress) : new Set<string>(), [corpus,progress]);
  const orderedLessons = useMemo(() => {
    if (!corpus) return [];
    return profile.lockMode === 'full-tree'
      ? [...corpus.lessons].sort((a, b) => a.t - b.t || a.r - b.r || a.tu - b.tu)
      : corpus.lessons;
  }, [corpus, profile.lockMode]);

  const activeLesson = useMemo(() => {
    if (!corpus || !activeLessonId) return null;
    return corpus.lessons.find((l) => l.id === activeLessonId) ?? null;
  }, [corpus, activeLessonId]);

  // Reload resumes only the same still-eligible unfinished lesson.
  useEffect(()=>{
    if(!resumePendingRef.current||!corpus||!evalState||getCorpusMeta(corpus).lang!==profile.lang)return;
    resumePendingRef.current=false;
    const route=resolveTopicRouteResume(corpus,progress,profile.lockMode,profile.profileId,profile.lang,ownerRevision,profile.lastLessonId);
    if(route){
      setPathwayContext({...route.request,ownerRevision,profileId:profile.profileId,lang:profile.lang});
      if(route.kind==='themes'){setTocPanel('themes');setView('toc');updateProfile({resumeOnReload:false});}
      return;
    }
    const candidate=resolveLastOpenLesson(corpus,progress,evalState,profile.lastLessonId);
    if(!candidate.lesson){setView('toc');updateProfile({resumeOnReload:false});}
  },[corpus,evalState,profile.lang,profile.lastLessonId,progress]);

  // A second reload after returning to Themes restores only navigation.
  // Never auto-open a lesson when resumeOnReload was explicitly cleared.
  useEffect(()=>{
    if(!tocRouteRestorePending||!corpus||!evalState||getCorpusMeta(corpus).lang!==profile.lang)return;
    setTocRouteRestorePending(false);
    const initial=initialTocRoute.current;
    if(!isOwnerCurrent()||liveViewRef.current!=='toc'||!profile.bookOpened||profile.resumeOnReload||
      initial.profileId!==profile.profileId||initial.lang!==profile.lang||initial.lastId!==profile.lastLessonId)return;
    const route=resolveTopicRouteResume(corpus,progress,profile.lockMode,profile.profileId,profile.lang,ownerRevision,profile.lastLessonId);
    if(route){
      setPathwayContext({...route.request,ownerRevision,profileId:profile.profileId,lang:profile.lang});
      setTocPanel('themes');
    }
  },[tocRouteRestorePending,corpus,evalState,profile.lang,profile.profileId,profile.lastLessonId,profile.bookOpened,profile.resumeOnReload,profile.lockMode,progress]);

  // Reconcile view cleanly if activeLessonId is missing from the active language corpus
  useEffect(() => {
    if (view === 'lesson' && corpus && getCorpusMeta(corpus).lang === profile.lang && !activeLesson) {
      setView('toc');
    }
  }, [view, corpus, profile.lang, activeLesson]);

  const { prevLesson, nextLesson } = useMemo(() => {
    if (!activeLesson || !corpus || !evalState) return { prevLesson: null, nextLesson: null };
    const eligible = (l: CompiledLesson) => !studyGate(corpus, l, learned, evalState.statusByLesson)&&quizDonorReadinessForProgress(corpus,l,progress).ready;
    const idx = orderedLessons.findIndex((l) => l.id === activeLesson.id);
    if (currentPathway?.lessonId===activeLesson.id) return { prevLesson:null, nextLesson:null };
    if (replayMode) {
      // Replay follows the book's order, never the first unfinished lesson elsewhere.
      const prevLesson = orderedLessons.slice(0, idx).reverse().find(eligible) ?? null;
      const nextLesson = orderedLessons.slice(idx + 1).find(eligible) ?? null;
      return { prevLesson, nextLesson };
    }
    if (topicGoal) {
      const plan = planThemeLessons(corpus, topicGoal.id, learned, evalState.statusByLesson, profile.lockMode, topicGoal.tier);
      const done = ['verified','due'].includes(evalState.statusByLesson.get(activeLesson.id)??'locked');
      const candidate = done && !plan.reviewOnly ? plan.starterLesson ?? plan.foundationLesson : null;
      return { prevLesson: null, nextLesson: candidate && candidate.id !== activeLesson.id ? candidate : null };
    }
    const prev = idx > 0 ? orderedLessons.slice(0,idx).reverse().find(l=>['verified','due'].includes(evalState.statusByLesson.get(l.id)??'locked')&&eligible(l))??null : null;
    const currentDone = ['verified','due'].includes(evalState.statusByLesson.get(activeLesson.id)??'locked');
    const next = currentDone ? orderedLessons.find(l=>l.id!==activeLesson.id&&!['verified','due'].includes(evalState.statusByLesson.get(l.id)??'locked')&&eligible(l))??null : null;
    return { prevLesson: prev, nextLesson: next };
  }, [activeLesson, orderedLessons, corpus, evalState, learned, progress,topicGoal, profile.lockMode, replayMode, currentPathway]);

  useEffect(() => {
    if (view === 'lesson' && corpus && getCorpusMeta(corpus).lang===profile.lang && evalState && activeLesson &&
        studyGate(corpus, activeLesson, learned, evalState.statusByLesson)) {
      setView('toc');
      updateProfile({resumeOnReload:false});
    }
  }, [view, corpus, evalState, activeLesson, learned, profile.lang]);

  const ageSpec = getAgeGroupSpec(profile.ageGroup);

  const handlePickBookFromShelf = (lang: LangId) => {
    setCoverAuthRequested(false);
    setReplayMode(false);
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    setTopicGoal(null);setPathwayContext(null);
    stopHanziAudio();
    playPageFlipSound('pick');
    setActiveLessonId(null);
    updateProfile({ lang, activeRing: 1, lastLessonId: readLastOpenLesson(profile.profileId,lang), resumeOnReload:false });
    setView('cover');
  };

  const handleBackToShelf = () => {
    setCoverAuthRequested(false);
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    setTopicGoal(null);setPathwayContext(null);
    stopHanziAudio();
    refreshShelfSummaries();
    updateProfile({ bookOpened: false,resumeOnReload:false });
    setView('shelf');
  };

  const handleOpenBookFromCover = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    playPageFlipSound('turn');
    const freshProgress=loadProgress(profile.lang);
    const candidate=corpus&&getCorpusMeta(corpus).lang===profile.lang ? resolveLastOpenLesson(corpus,freshProgress,evaluateLessons(corpus,freshProgress,profile.lockMode),profile.lastLessonId).lesson:null;
    const enter=()=>{
      if(!isOwnerCurrent())return;
      if(candidate)handleOpenLesson(candidate,'next',null);
      else {setView('toc');setTocPanel('chapters');updateProfile({bookOpened:true,resumeOnReload:false});}
    };

    if (prefersReduced) {
      enter();
      return;
    }

    setIsOpeningCover(true);
    window.setTimeout(() => {
      setIsOpeningCover(false);
      enter();
      triggerTurn('open-in');
    }, 240);
  };

  const handleCloseBook = () => {
    setCoverAuthRequested(false);
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    setTopicGoal(null);setPathwayContext(null);
    stopHanziAudio();
    refreshShelfSummaries();
    updateProfile({ bookOpened: false,resumeOnReload:false });
    setView('cover');
  };

  const handleOpenAccount = () => {
    handleCloseBook();
    setCoverAuthRequested(true);
  };

  const handleOpenLesson = (lesson: CompiledLesson, dir: 'next' | 'prev' = 'next', goal = topicGoal, replay = false, wordId: string | null = null, restartTeaching = false, pathway:TopicPathwayContext|null=null) => {
    if (!isOwnerCurrent()||!corpus || !evalState || getCorpusMeta(corpus).lang!==profile.lang || getActiveProgressProfileId()!==profile.profileId || liveProfileRef.current.lang!==profile.lang) return;
    const freshProgress=loadProgress(profile.lang);
    const freshEval = evaluateLessons(corpus,freshProgress,profile.lockMode);
    const issue = studyGate(corpus,lesson,verifiedStudyAtoms(corpus,freshProgress),freshEval.statusByLesson)??(!quizDonorReadinessForProgress(corpus,lesson,freshProgress).ready?QUIZ_DONOR_REQUIRED:null);
    if (issue) {
      flashToast(freshEval.lockReasonByLesson.get(lesson.id)??issue);
      return;
    }
    const isCompleted = ['verified', 'due'].includes(freshEval.statusByLesson.get(lesson.id) ?? 'locked');
    const isReplay = replay && isCompleted;
    setReplayMode(isReplay);
    setForceTeaching(isReplay || restartTeaching);
    setRequestedWordId(wordId);
    setLessonAttempt(n => n + 1);
    // Keep only independently validated pathway navigation. On storage failure,
    // this live session remains usable, but reload falls back to ordinary resume.
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    if(pathway&&!isReplay)rememberTopicRoute(corpus,pathway,freshProgress,profile.lockMode,profile.profileId,profile.lang,ownerRevision);
    setTopicGoal(goal);
    setPathwayContext(pathway);
    setActiveLessonId(lesson.id);
    if (isReplay) {
      // Keep the saved unfinished lesson and durable progress intact.
      updateProfile({ activeRing: lesson.r, bookOpened: true, resumeOnReload: false });
    } else {
      rememberLastOpenLesson(profile.profileId,profile.lang,lesson.id);
      updateProfile({ activeRing: lesson.r, lastLessonId: lesson.id, bookOpened: true,resumeOnReload:true });
    }
    setView('lesson');
    triggerTurn(dir === 'next' ? 'turn-next' : 'turn-prev');
  };

  const handleOpenPathwayLesson = (request:TopicPathwayRequest) => {
    if(!isOwnerCurrent()||!corpus||getCorpusMeta(corpus).lang!==profile.lang||
      getActiveProgressProfileId()!==profile.profileId||liveProfileRef.current.profileId!==profile.profileId||liveProfileRef.current.lang!==profile.lang)return;
    const lesson=resolveTopicPathwayRequest(corpus,request,loadProgress(profile.lang),profile.lockMode);
    if(!lesson){flashToast('Đường học đã đổi, hãy chọn lại.');return;}
    handleOpenLesson(lesson,'next',null,false,null,false,{...request,ownerRevision,profileId:profile.profileId,lang:profile.lang});
  };

  const handleStartFromBeginning = () => {
    const first = orderedLessons[0];
    if (!first || !corpus) return;
    if (!['verified', 'due'].includes(evalState?.statusByLesson.get(first.id) ?? 'locked')) {
      const draft = readLearningDraft(profile.profileId, profile.lang, first, learned);
      if (draft && Object.values(draft.lockedWords).some(Boolean) &&
          !window.confirm('Bắt đầu lại bước học của bài đầu tiên? Tiến độ đã hoàn thành không bị xoá.')) return;
      clearLearningDraft(profile.profileId, profile.lang, first);
    }
    handleOpenLesson(first, 'next', null, true, null, true);
  };

  const handleRestartCurrentLesson = () => {
    if (!activeLesson) return;
    if (!['verified', 'due'].includes(evalState?.statusByLesson.get(activeLesson.id) ?? 'locked')) {
      clearLearningDraft(profile.profileId, profile.lang, activeLesson);
    }
    handleOpenLesson(activeLesson, 'next', topicGoal, true, null, true,currentPathway?.lessonId===activeLesson.id?currentPathway:null);
  };

  const handleBackToToc = () => {
    stopHanziAudio();
    setReplayMode(false);
    updateProfile({resumeOnReload:false});
    if(currentPathway&&currentPathway.lessonId===activeLesson?.id)setTocPanel('themes');
    setView('toc');
    triggerTurn('turn-prev');
  };

  const syncWithWarning=(snap:ProgressSnapshot,session=authSession)=>{
    if(!isOwnerCurrent()||!session.user||getActiveProgressProfileId()!=='default')return;
    const email=session.user.email,mode=session.mode;
    const warningKey=mode+':'+email;
    void syncProgressToAccount(snap,mode,email,session.user.id).then(ok=>{
      if(!isOwnerCurrent()||getActiveProgressProfileId()!=='default'||liveAuthSessionRef.current.user?.email!==email||liveAuthSessionRef.current.mode!==mode)return;
      if(ok){if(syncWarningRef.current===warningKey)syncWarningRef.current=null;return;}
      if(syncWarningRef.current!==warningKey){syncWarningRef.current=warningKey;flashToast(accountSyncFailureMessage(mode));}
    }).catch(()=>{
      if(isOwnerCurrent()&&getActiveProgressProfileId()==='default'&&liveAuthSessionRef.current.user?.email===email&&liveAuthSessionRef.current.mode===mode&&syncWarningRef.current!==warningKey){
        syncWarningRef.current=warningKey;flashToast(accountSyncFailureMessage(mode));
      }
    });
  };

  const mutateStudyMarker = (mutation: Parameters<typeof mutatePersistedProgress>[1]): boolean => {
    if(!corpus||!isOwnerCurrent())return false;
    const current=()=>isOwnerCurrent()&&liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang;
    const result=mutatePersistedProgress(corpus,mutation,{ownerRevision,profileId:profile.profileId,lang:profile.lang,isCurrent:current});
    if(!result.ok){flashToast(result.reason);return false;}
    setProgress(result.progress);
    if(result.changed){
      refreshShelfSummaries();
      syncWithWarning(result.progress);
      if(mutation.kind==='bookmark')flashToast(result.saved ? `Đã lưu「${mutation.atomId}」vào danh sách từ khó.` : `Đã bỏ lưu「${mutation.atomId}」.`);
      else flashToast(`Đã phục hồi xác thực trước đây「${mutation.atomId}」.`);
    }
    return true;
  };

  const handleToggleBookmark=(atomId:string)=>{mutateStudyMarker({kind:'bookmark',atomId});};
  const handleRepairAnswer=(atomId:string,pickedId:string)=>mutateStudyMarker({kind:'repair',atomId,pickedId});

  const handleRecordConfusion=(expectedId:string,wrongId:string,lessonId?:string)=>{
    if(!corpus||!isOwnerCurrent()||(lessonId&&replayMode))return;
    const current=()=>isOwnerCurrent()&&liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang&&
      (lessonId?liveViewRef.current==='lesson'&&liveLessonIdRef.current===lessonId:liveViewRef.current==='toc');
    const next=recordPersistedConfusion(corpus,expectedId,wrongId,{profileId:profile.profileId,lang:profile.lang,ownerRevision,isCurrent:current,observed:progress,lessonId,mode:profile.lockMode});
    if(next)setProgress(next);
  };

  const handleReviewGrade = (atomId: string, grade: ReviewGrade): boolean => {
    if(!isOwnerCurrent()||!corpus||liveProfileRef.current.profileId!==profile.profileId||liveProfileRef.current.lang!==profile.lang)return false;
    const result=reviewPersistedGrade(corpus,atomId,grade,ownerRevision,profile.profileId,profile.lang);
    if(!result.ok){flashToast(result.reason);return false;}
    setProgress(result.progress);
    if(!result.changed){
      flashToast('Luyện xem lại: không thay đổi xác thực, lịch ôn hoặc XP.');
      return true;
    }
    refreshShelfSummaries();
    syncWithWarning(result.progress);
    flashToast(`Đã lưu lịch ôn「${atomId}」· ${result.intervalLabelVi}.`);
    return true;
  };


  const handleAuthSuccess = (session: AuthSessionState) => {
    if(!isOwnerCurrent()||!session.user)return;
    onSessionChange(session,profile.lang);
  };

  const handleSwitchFamilyProfile = (slot: FamilyProfileSlot) => {
    if(!isOwnerCurrent())return;
    stopHanziAudio();
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    setActiveProgressProfileId(slot.id);
    const reading = readFamilyReadingPreference(slot);
    const spec = getAgeGroupSpec(reading.ageGroup);
    updateProfile({
      profileId: slot.id,
      name: slot.label,
      ...reading,
      lastLessonId: readLastOpenLesson(slot.id,profile.lang),
      resumeOnReload:false,
    });
    setActiveLessonId(null);setView('toc');setTopicGoal(null);setPathwayContext(null);setReplayMode(false);setForceTeaching(false);setRequestedWordId(null);
    setProgress(loadProgress(profile.lang));
    refreshShelfSummaries();
    flashToast(`Đã chuyển sang hồ sơ「${slot.label}」(${spec.labelVi}).`);
  };

  const handleAddFamilyProfile = (label: string, ageGroup: AgeGroup) => {
    if(!isOwnerCurrent())return;
    const prevLen = familyProfiles.length;
    const updated = addFamilyProfile(label, ageGroup);
    setFamilyProfiles(updated);
    if (updated.length === prevLen) {
      flashToast('Đã đạt giới hạn 6 hồ sơ gia đình.');
      return;
    }
    const created = updated[updated.length - 1];
    if (created) handleSwitchFamilyProfile(created);
  };

  const handleRemoveFamilyProfile = (slotId: string) => {
    if(!isOwnerCurrent()||slotId==='default')return;
    const current=()=>isOwnerCurrent()&&liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang;
    const result=eraseScopedLearnerData({scope:{kind:'family',slotId},profile,family:familyProfiles,ownerRevision,auth:authSession},current);
    if(!result.ok){flashToast(result.reason);return;}
    stopHanziAudio();
    setFamilyProfiles(result.family);
    if(result.nextProfile){
      const next=result.nextProfile;
      setActiveProgressProfileId(next.profileId);
      setProfile(next);
      setActiveLessonId(null);setView('toc');setTopicGoal(null);setPathwayContext(null);setReplayMode(false);setForceTeaching(false);setRequestedWordId(null);
      setProgress(loadProgress(next.lang));
    }
    refreshShelfSummaries();
    flashToast('Đã xóa hồ sơ gia đình khỏi máy này.');
  };

  const handleCaptureBackup = () => {
    const context={...backupContextRef.current};
    const current=()=>isOwnerCurrent()&&backupContextRef.current.revision===context.revision&&
      liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang&&
      context.profileId===profile.profileId&&context.lang===profile.lang&&getActiveProgressProfileId()===context.profileId;
    return captureProgressBackup(context,liveProfileRef.current.name,current,progress);
  };

  const handleImportBackup = (file: File) => {
    if (file.size > MAX_PROGRESS_BACKUP_BYTES) {
      flashToast('File sao lưu vượt quá 32 MiB — vui lòng chọn file JSON hợp lệ.');
      return;
    }
    const context={...backupContextRef.current};
    const isCurrent=()=>isOwnerCurrent()&&backupContextRef.current.revision===context.revision &&
      liveProfileRef.current.profileId===context.profileId && liveProfileRef.current.lang===context.lang &&
      getActiveProgressProfileId()===context.profileId;
    if (!isCurrent()) { flashToast('Hồ sơ đang thay đổi. Hãy thử lại.'); return; }
    const reader = new FileReader();
    reader.onerror = () => flashToast('Không thể đọc file sao lưu từ thiết bị.');
    reader.onload = () => {
      if (!isCurrent()) { flashToast('Hồ sơ hoặc sách đã thay đổi. Hãy chọn lại tệp sao lưu.'); return; }
      try {
        const plan=parseProgressBackup(JSON.parse(String(reader.result || '')),context);
        const names=plan.languages.map(lang=>FOREST_LANGUAGES.find(x=>x.id===lang)?.nameVi??lang).join(', ');
        const target=liveProfileRef.current.name || familyProfiles.find(x=>x.id===context.profileId)?.label || context.profileId;
        const fromOther=plan.sourceProfileId && plan.sourceProfileId!==context.profileId;
        const source=fromOther ? `\nLưu ý: bản sao thuộc hồ sơ khác (${plan.sourceProfileName||plan.sourceProfileId}).` : '';
        const mode=plan.mode==='replace-book' ? 'Thay thế tiến độ hiện tại của cuốn sách được nêu. Các sách khác không bị thay đổi.' : 'Gộp tiến độ các cuốn sách được nêu vào hồ sơ hiện tại. Các sách khác không bị thay đổi.';
        const sync=authSession.user && context.profileId==='default'
          ? authSession.mode==='local-pbkdf2' ? '\nỨng dụng sẽ thử lưu bản sao tài khoản trên trình duyệt này.' : '\nỨng dụng sẽ thử đồng bộ với tài khoản máy chủ đang đăng nhập.' : '';
        if (!window.confirm(`Khôi phục JSON vào hồ sơ ${target}?\nSách: ${names}\n${mode}${source}${sync}`)) {
          flashToast('Đã hủy khôi phục. Tiến độ giữ nguyên.'); return;
        }
        const result=applyScopedBackup(plan,context,isCurrent);
        if (!result.ok) { flashToast(result.reason);return; }
        if (!isCurrent())return; // UI may already represent a different profile.
        for(const lang of plan.languages)clearTopicRoute(context.profileId,lang,ownerRevision);
        setPathwayContext(null);
        const restored=result.progress;
        setProgress(restored);
        refreshShelfSummaries(result.verifiedByLang);
        flashToast('Đã khôi phục tiến độ vào đúng hồ sơ và sách đã xác nhận.');
        syncWithWarning(restored);
      } catch (error) {
        flashToast(error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'Không đọc được file sao lưu JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleLogout = async () => {
    if(!isOwnerCurrent()||logoutBusyRef.current)return;
    logoutBusyRef.current=true;
    try{
      if(!await logoutAccount(authSession.mode)){
        flashToast('Chưa đăng xuất được. Hãy thử lại.');
        return;
      }
      if(isOwnerCurrent())onSessionChange({user:null,mode:authSession.mode});
    }finally{logoutBusyRef.current=false;}
  };

  const handleToggleFoley = () => {
    const next = !profile.foleyEnabled;
    setFoleyEnabled(next);
    updateProfile({ foleyEnabled: next });
    flashToast(next ? 'Đã bật âm thanh lật trang giấy.' : 'Đã tắt âm thanh lật trang giấy.');
  };

  const handleTogglePortal3d = () => {
    const next = !profile.portal3dEnabled;
    updateProfile({ portal3dEnabled: next });
    flashToast(next ? 'Đã bật sách 3D tương tác.' : 'Đã chuyển sang chế độ sách 2D tối giản.');
  };

  const handleToggleAmbiance = () => {
    const next = profile.deskAmbiance === 'evening' ? 'morning' : 'evening';
    updateProfile({ deskAmbiance: next });
    flashToast(next === 'morning' ? 'Đã chuyển sang ánh nắng sớm thư phòng.' : 'Đã chuyển sang ánh đèn bàn tối ấm.');
  };

  const handleSelectPaperTone = (tone: PaperTone) => {
    updateProfile({ paperTone: tone });
    const meta = PAPER_TONES.find((t) => t.id === tone);
    if (meta) flashToast(`Chế độ giấy: ${meta.labelVi} — ${meta.hintVi}`);
  };

  const handleResetProgress = () => {
    if(!isOwnerCurrent())return;
    stopHanziAudio();
    const reset=resetProgress(profile.lang);
    try{if(localStorage.getItem(storageKeyForLang(profile.lang,profile.profileId))!==JSON.stringify(reset))throw Error('storage');}
    catch{flashToast('Không lưu được thao tác đặt lại. Tiến độ cũ chưa bị xóa.');return;}
    setProgress(reset);
    setPathwayContext(null);
    setReplayMode(false);
    setTocPanel('chapters');
    setView('toc');
    syncWithWarning(reset);
    refreshShelfSummaries();
    setActiveLessonId(null);
    clearLastOpenLesson(profile.profileId,profile.lang);
    clearLearningDrafts(profile.profileId, profile.lang);
    clearTopicResume(profile.profileId,profile.lang);
    clearTopicRoute(profile.profileId,profile.lang,ownerRevision);
    updateProfile({ lastLessonId: null,resumeOnReload:false });
    const langName = FOREST_LANGUAGES.find((l) => l.id === profile.lang)?.nameVi ?? 'sách này';
    flashToast(`Đã đặt lại toàn bộ tiến độ học của cuốn ${langName}.`);
  };

  const handleEraseAllData = () => {
    if(!isOwnerCurrent())return;
    const current=()=>isOwnerCurrent()&&liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang;
    const result=eraseScopedLearnerData({scope:{kind:'all-local'},profile,family:familyProfiles,ownerRevision,auth:authSession},current);
    if(!result.ok){flashToast(result.reason);return;}
    stopHanziAudio();
    // Only after verified deletion, reset the active namespace before loading progress.
    setActiveProgressProfileId('default');
    const fresh=createDefaultProfile();
    setFamilyProfiles(loadFamilyProfiles());
    setPathwayContext(null);setTopicGoal(null);setReplayMode(false);setForceTeaching(false);setRequestedWordId(null);
    setProgress(loadProgress('zh'));
    refreshShelfSummaries();
    setProfile(fresh);
    setActiveLessonId(null);
    setView('shelf');
    if(authSession.user)onSessionChange({user:null,mode:authSession.mode});
    else flashToast('Đã xóa hồ sơ và tiến độ của phiên học hiện tại.');
  };

  if (error && view !== 'shelf') {
    return (
      <div className="bk-loading" role="alert">
        <BookOpen size={30} />
        <span>{error}</span>
        <button
          type="button"
          className="bk-open-cta"
          data-testid="btn-retry-load"
          onClick={() => setReloadTick((t) => t + 1)}
        >
          Thử tải lại sách
        </button>
      </div>
    );
  }

  const isCorpusMatched = Boolean(corpus && getCorpusMeta(corpus).lang === profile.lang);

  if (view !== 'shelf' && (!corpus || !evalState || !isCorpusMatched || corpusLoading || tocRouteRestorePending)) {
    const loadingBook = SHELF_BOOKS.find((b) => b.id === profile.lang) ?? SHELF_BOOKS[0];
    return (
      <div className="bk-loading" role="status" aria-live="polite">
        <BookOpen size={26} />
        <span>Đang mở {loadingBook.bookNameVi}...</span>
      </div>
    );
  }

  const totalDoneLessons = evalState
    ? evalState.tierDone[1] + evalState.tierDone[2] + evalState.tierDone[3] + evalState.tierDone[4]
    : 0;

  const activeBookMeta = SHELF_BOOKS.find((b) => b.id === profile.lang) ?? SHELF_BOOKS[0];
  const themeCount = corpus?.themes?.length ?? 10;

  const rootStyle = {
    ['--bk-font-scale' as string]: String(ageSpec.fontScale),
    ['--bk-accent' as string]: activeBookMeta.accentHex,
    ['--bk-bg-desk' as string]: `url('${withBase('/images/oak-desk.jpg')}')`,
  } as React.CSSProperties;

  const sideTabs: { id: TocPanel; label: string; short: string; color: string }[] = [
    { id: 'chapters', label: 'Mục lục tầng chữ', short: 'Mục lục', color: activeBookMeta.accentHex },
    { id: 'themes', label: `${themeCount} Chủ đề`, short: 'Chủ đề', color: '#8f4f1c' },
    { id: 'atlas', label: 'Bảng chữ & âm', short: 'Hệ chữ', color: '#6b472a' },
    { id: 'review', label: 'Sổ Ôn Chữ', short: 'Ôn chữ', color: '#334d6e' },
    { id: 'profile', label: 'Hồ sơ & Cài đặt', short: 'Hồ sơ', color: '#53473a' },
  ];

  // Move keyboard/screen-reader context on actual book route changes, not on
  // every progress/profile render. The callback also waits for the loaded view.
  const focusView = view === 'lesson' && !activeLesson ? 'toc' : view;
  const routeFocusKey = focusView + ':' + profile.lang + (focusView === 'lesson' ? ':' + activeLesson?.id : '');
  const routeFocusLabel = focusView === 'shelf' ? 'Tủ sách ngôn ngữ'
    : focusView === 'cover' ? 'Bìa sách ' + activeBookMeta.bookNameVi
      : focusView === 'toc' ? 'Mục lục ' + activeBookMeta.bookNameVi
        : 'Bài học ' + activeBookMeta.bookNameVi + ' · Bài #' + activeLesson?.tu;
  const focusBookRoute = (node: HTMLDivElement | null) => {
    if (!node) return;
    const previous = lastFocusedBookRoute.current;
    lastFocusedBookRoute.current = routeFocusKey;
    if (previous !== null && previous !== routeFocusKey) node.focus();
  };

  return (
    <div
      className="bk-app"
      style={rootStyle}
      dir={getLanguageBook(profile.lang).rtl ? 'rtl' : 'ltr'}
      data-age={profile.ageGroup}
      data-ambiance={profile.deskAmbiance}
      data-paper={profile.paperTone}
      data-lang={profile.lang}
    >
      <a href="#main-book-content" className="bk-skip-link">
        Bỏ qua tới nội dung chính
      </a>
      {!isOnline && (
        <div className="bk-offline-bar" role="status" aria-live="polite">
          Đang ngoại tuyến · tiến độ vẫn lưu trên máy này.
        </div>
      )}
      <div id="main-book-content" className="bk-app-main" ref={focusBookRoute} tabIndex={-1} role="region" aria-label={routeFocusLabel}>
          {view === 'shelf' ? (
            <div key="scene-shelf" className="bk-scene-wrap bk-anim-fade">
              <LibraryBookshelfIntro
                profile={profile}
                progressByLang={progressByLang}
                onToggleFoley={handleToggleFoley}
                onTogglePortal3d={handleTogglePortal3d}
                onToggleAmbiance={handleToggleAmbiance}
                onPrefetchBook={prefetchCorpus}
                onPickBook={handlePickBookFromShelf}
              />
            </div>
          ) : view === 'cover' ? (
            <div key={`scene-cover-${profile.lang}`} className="bk-scene-wrap bk-anim-fade">
              <BookCover
                corpus={corpus!}
                profile={profile}
                authSession={authSession}
                completedCount={totalDoneLessons}
                verifiedAtomsCount={corpus?standardRecordedStudyAtoms(corpus,progress,learned).size:0}
                xp={progress.xp}
                isOpening={isOpeningCover}
                onUpdateProfile={updateProfile}
                onAuthSuccess={handleAuthSuccess}
                onToggleAmbiance={handleToggleAmbiance}
                onBackToShelf={handleBackToShelf}
                onOpenBook={handleOpenBookFromCover}
                openAccount={coverAuthRequested}
              />
            </div>
          ) : (
            <main
              key={`scene-open-book-${profile.lang}`}
              className="bk-desk is-open bk-anim-fade"
              aria-label={`Quyển sách ${activeBookMeta.bookNameVi} đang mở trên bàn`}
            >
              <AmbientDustCanvas mode={profile.deskAmbiance} />
              <div className="bk-book-wrapper">
                <div className="bk-book-board" style={{ background: activeBookMeta.boardGradient }}>
                  <div className="bk-stack-edge is-left" aria-hidden="true" />
                  <div className="bk-stack-edge is-right" aria-hidden="true" />
                  <div className="bk-endband is-top" aria-hidden="true" />
                  <div className="bk-endband is-bottom" aria-hidden="true" />
                  <div className={`bk-open-ribbon ${turnAnim !== 'idle' ? 'is-swaying' : ''}`} aria-hidden="true" />

                  {/* Die-cut archival index tabs for ALL 8 official books */}
                  <nav className="bk-edge-tabs" aria-label="Thẻ chỉ mục mép sách">
                    {sideTabs.filter((t) => view !== 'lesson' || t.id !== 'chapters').map((t) => {
                      const isCurrent = view === 'toc' && tocPanel === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          data-testid={`edge-tab-${t.id}`}
                          aria-current={isCurrent ? 'page' : undefined}
                          className={`bk-edge-tab ${isCurrent ? 'is-active' : ''}`}
                          style={{ ['--tab-color' as string]: t.color } as React.CSSProperties}
                          title={t.label}
                          onClick={() => {
                            stopHanziAudio();
                            setTocPanel(t.id);
                            if(t.id!=='themes'){clearTopicRoute(profile.profileId,profile.lang,ownerRevision);setPathwayContext(null);}
                            if (view !== 'toc') {
                              updateProfile({resumeOnReload:false});
                              setView('toc');
                              triggerTurn('turn-prev');
                            } else {
                              playPageFlipSound('hover');
                            }
                          }}
                        >
                          {t.short}
                        </button>
                      );
                    })}
                  </nav>

                  <div className={`bk-book-sheets is-${turnAnim}`}>
                    {(turnAnim === 'turn-next' || turnAnim === 'turn-prev') && (
                      <>
                        <div
                          className={`bk-flip-shadow-sweep ${turnAnim === 'turn-next' ? 'is-next' : 'is-prev'}`}
                          aria-hidden="true"
                        />
                        <div
                          className={`bk-flip-leaf ${turnAnim === 'turn-next' ? 'is-next' : 'is-prev'}`}
                          aria-hidden="true"
                        >
                          <div className="bk-flip-leaf-face is-front" />
                          <div className="bk-flip-leaf-face is-back" />
                        </div>
                      </>
                    )}

                    {view === 'toc' || !activeLesson ? (
                      <TableOfContentsSpread
                        corpus={corpus!}
                        evalState={evalState!}
                        progress={progress}
                        profile={profile}
                        familyProfiles={familyProfiles}
                        authSession={authSession}
                        boardGradient={activeBookMeta.boardGradient}
                        activePanel={tocPanel}
                        onSelectPanel={panel=>{setTocPanel(panel);if(panel!=='themes'){clearTopicRoute(profile.profileId,profile.lang,ownerRevision);setPathwayContext(null);}}}
                        initialPathwayTheme={currentPathway?{themeId:currentPathway.themeId,tier:currentPathway.tier}:null}
                        onLeavePathwayTheme={()=>{clearTopicRoute(profile.profileId,profile.lang,ownerRevision);setPathwayContext(null);}}
                        onOpenPathwayLesson={handleOpenPathwayLesson}
                        onUpdateProfile={updateProfile}
                        onSwitchFamilyProfile={handleSwitchFamilyProfile}
                        onAddFamilyProfile={handleAddFamilyProfile}
                        onRemoveFamilyProfile={handleRemoveFamilyProfile}
                        onImportBackup={handleImportBackup}
                        onCaptureBackup={handleCaptureBackup}
                        onRepairAnswer={handleRepairAnswer}
                        onRecordConfusion={handleRecordConfusion}
                        onToggleBookmark={handleToggleBookmark}
                        onAuthSuccess={handleAuthSuccess}
                        onLogout={handleLogout}
                        onOpenLesson={(l, theme, wordId) => handleOpenLesson(l, 'next', theme ?? null, false, wordId ?? null)}
                        onStartFromBeginning={handleStartFromBeginning}
                        onReviewGrade={handleReviewGrade}
                        onTopicProgress={(next)=>{if(!isOwnerCurrent()||getActiveProgressProfileId()!==profile.profileId||liveProfileRef.current.lang!==profile.lang)return;setProgress(next);refreshShelfSummaries();syncWithWarning(next);}}
                        onResetProgress={handleResetProgress}
                        onEraseAllData={handleEraseAllData}
                        onCloseBook={handleCloseBook}
                        onOpenAccount={handleOpenAccount}
                        onReturnToShelf={handleBackToShelf}
                        onToggleFoley={handleToggleFoley}
                        onToggleAmbiance={handleToggleAmbiance}
                        onSelectPaperTone={handleSelectPaperTone}
                        progressByLang={progressByLang}
                        onSwitchBookLang={(lang) => {
                          stopHanziAudio();
                          setActiveLessonId(null);
                          updateProfile({ lang, activeRing: 1, lastLessonId: readLastOpenLesson(profile.profileId,lang), bookOpened: true,resumeOnReload:false });
                          setTocPanel('chapters');
                          flashToast(`Đã mở sách ${FOREST_LANGUAGES.find((l) => l.id === lang)?.nameVi ?? lang}.`);
                        }}
                        onNotify={flashToast}
                      />
                    ) : (
                      <LessonSpread
                        key={profile.profileId + ':' + profile.lang + ':' + activeLesson.id + ':' + lessonAttempt}
                        replayMode={replayMode}
                        forceTeaching={forceTeaching}
                        requestedWordId={requestedWordId}
                        onRestartLesson={handleRestartCurrentLesson}
                        corpus={corpus!}
                        lesson={activeLesson}
                        lessonStatus={evalState!.statusByLesson.get(activeLesson.id) ?? 'locked'}
                        progress={progress}
                        profile={profile}
                        prevLesson={prevLesson}
                        nextLesson={nextLesson}
                        nextLessonUnlocked={
                          nextLesson
                            ? !studyGate(corpus!, nextLesson, learned, evalState!.statusByLesson)
                            : false
                        }
                        onComplete={(l) => {
                          const current=()=>isOwnerCurrent()&&liveViewRef.current==='lesson'&&liveProfileRef.current.profileId===profile.profileId&&liveProfileRef.current.lang===profile.lang&&liveLessonIdRef.current===l.id&&getActiveProgressProfileId()===profile.profileId&&getCorpusMeta(corpus!).lang===profile.lang;
                          if(!current()||l.id!==activeLessonId)return false;
                          if (replayMode) {
                            const saved = loadProgress(profile.lang);
                            const freshEval = evaluateLessons(corpus!, saved, profile.lockMode);
                            if (!['verified', 'due'].includes(freshEval.statusByLesson.get(l.id) ?? 'locked') || studyGate(corpus!,l,verifiedStudyAtoms(corpus!,saved),freshEval.statusByLesson)) {
                              flashToast('Bài cần xác thực lại theo tiến độ hiện tại. Hãy trở về mục lục.'); return false;
                            }
                            flashToast('Đã học lại bài. Tiến độ, XP và lịch ôn cũ được giữ nguyên.');
                            return 0;
                          }
                          const result=completePersistedLesson(corpus!,l,profile.lockMode,profile.profileId,profile.lang,{ownerRevision,isCurrent:current});
                          if(!result.ok){flashToast(result.reason);return false;}
                          clearLearningDraft(profile.profileId, profile.lang, l);
                          setProgress(result.progress);
                          refreshShelfSummaries();
                          syncWithWarning(result.progress);
                          flashToast('Hoàn thành Bài #'+l.tu+' · +'+result.xp+' XP');
                          return result.xp;
                        }}
                        onRecordConfusion={(expectedId, wrongId)=>handleRecordConfusion(expectedId,wrongId,activeLesson.id)}
                        onToggleBookmark={handleToggleBookmark}
                        onBackToToc={handleBackToToc}
                        returnToTopic={currentPathway?.lessonId===activeLesson.id}
                        onSelectPaperTone={handleSelectPaperTone}
                        onChangeAudioRate={(rate) => {
                          updateProfile({ audioRate: rate });
                          flashToast(`Đã đổi tốc độ đọc sang ${rate.toFixed(2)}x.`);
                        }}
                        onTurnToLesson={(target, dir) => handleOpenLesson(target, dir, topicGoal, replayMode)}
                      />
                    )}
                  </div>
                </div>
              </div>
            </main>
          )}
      </div>

      {toast && (
        <div className="bk-toast" role="status" aria-live="polite" data-testid="book-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
