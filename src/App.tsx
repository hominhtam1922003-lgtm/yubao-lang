import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen } from 'lucide-react';
import {
  FOREST_LANGUAGES,
  getCorpusMeta,
  type CompiledCorpus,
  type CompiledLesson,
  type LangId,
  type WorldRing,
} from './core/types';
import {
  applyRingBlitzPass,
  completeLesson,
  demoteAtom,
  evaluateLessons,
  getSavedProgressSummaryByLang,
  loadProgress,
  promoteAtom,
  recordConfusionPair,
  resetAllLanguagesProgress,
  resetProgress,
  reviewAtomFsrs,
  toggleBookmarkAtom,
  type ProgressSnapshot,
  type ReviewGrade,
} from './core/worldStore';
import {
  addFamilyProfile,
  createDefaultProfile,
  getAgeGroupSpec,
  loadFamilyProfiles,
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
  checkAuthSession,
  eraseLocalAuthVault,
  logoutAccount,
  syncProgressToAccount,
  type AuthSessionState,
} from './core/authClient';
import { setActiveProgressProfileId, saveProgress } from './core/worldStore';
import { playPageFlipSound, setFoleyEnabled } from './core/pageSound';
import { withBase } from './core/assetUrl';
import { LibraryBookshelfIntro, SHELF_BOOKS } from './book/LibraryBookshelfIntro';
import { BookCover } from './book/BookCover';
import { TableOfContentsSpread, type TocPanel } from './book/TableOfContentsSpread';
import { LessonSpread } from './book/LessonSpread';
import { AmbientDustCanvas } from './book/LuxuryMotionFX';
import { installGlobalPaperTexture } from './book/paperTextureEngine';

type AppView = 'shelf' | 'cover' | 'toc' | 'lesson';
type TurnAnim = 'idle' | 'turn-next' | 'turn-prev' | 'open-in';

export default function App() {
  const [profile, setProfile] = useState<LearnerProfile>(() => loadLearnerProfile());
  const [familyProfiles, setFamilyProfiles] = useState<FamilyProfileSlot[]>(() => loadFamilyProfiles());
  const [corpus, setCorpus] = useState<CompiledCorpus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [progress, setProgress] = useState<ProgressSnapshot>(() => loadProgress(profile.lang));
  const [progressByLang, setProgressByLang] = useState<Record<LangId, { lessons: number; xp: number; due: number }>>(
    () => getSavedProgressSummaryByLang(),
  );
  const [authSession, setAuthSession] = useState<AuthSessionState>({
    user: null,
    mode: 'local-pbkdf2',
  });

  const corpusCacheRef = useRef<Map<LangId, CompiledCorpus>>(new Map());
  const prefetchCorpus = (lang: LangId) => {
    if (corpusCacheRef.current.has(lang)) return;
    void fetch(withBase(`/data/${lang}-world-compiled.json`))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CompiledCorpus | null) => {
        if (data) corpusCacheRef.current.set(lang, data);
      })
      .catch(() => {
        // ignore prefetch failure
      });
  };

  useEffect(() => {
    installGlobalPaperTexture();
  }, []);

  useEffect(() => {
    void checkAuthSession().then((st) => {
      setAuthSession(st);
      if (st.user) {
        setProfile((prev) => {
          const next: LearnerProfile = {
            ...prev,
            authMode: 'account',
            name: st.user!.name,
            email: st.user!.email,
          };
          saveLearnerProfile(next);
          return next;
        });
        if (st.syncedProgressByLang || st.syncedProgress) {
          applySyncedMultiLangProgress(st.syncedProgressByLang, st.syncedProgress);
          setProgress(loadProgress(profile.lang));
          setProgressByLang(getSavedProgressSummaryByLang());
        }
      }
    });
  }, []);

  const [view, setView] = useState<AppView>(() => (profile.bookOpened ? 'toc' : 'shelf'));
  const [tocPanel, setTocPanel] = useState<TocPanel>('chapters');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(profile.lastLessonId);
  const [isOpeningCover, setIsOpeningCover] = useState(false);
  const [turnAnim, setTurnAnim] = useState<TurnAnim>('idle');
  const [toast, setToast] = useState('');

  const toastTimer = useRef<number | null>(null);
  const turnTimer = useRef<number | null>(null);

  // Dynamically load the selected language's compiled book corpus with instant in-memory cache
  useEffect(() => {
    const lang = profile.lang;
    const cached = corpusCacheRef.current.get(lang);
    if (cached) {
      setCorpus(cached);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setError(null);
    fetch(withBase(`/data/${lang}-world-compiled.json`), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
        return res.json();
      })
      .then((data: CompiledCorpus) => {
        corpusCacheRef.current.set(lang, data);
        setCorpus(data);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(`Chưa tải được dữ liệu cuốn sách (${lang}). Kiểm tra kết nối rồi bấm Thử lại.`);
      });
    return () => controller.abort();
  }, [profile.lang, reloadTick]);

  // Reload isolated progress whenever switching to another book language
  useEffect(() => {
    const loaded = loadProgress(profile.lang);
    setProgress(loaded);
    setProgressByLang(getSavedProgressSummaryByLang());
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
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveLearnerProfile(next);
      return next;
    });
  };

  const refreshShelfSummaries = () => {
    setProgressByLang(getSavedProgressSummaryByLang());
  };

  const evalState = useMemo(() => {
    if (!corpus) return null;
    return evaluateLessons(corpus, progress, profile.lockMode);
  }, [corpus, progress, profile.lockMode]);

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

  const { prevLesson, nextLesson } = useMemo(() => {
    if (!activeLesson || orderedLessons.length === 0) {
      return { prevLesson: null, nextLesson: null };
    }
    const idx = orderedLessons.findIndex((l) => l.id === activeLesson.id);
    return {
      prevLesson: idx > 0 ? orderedLessons[idx - 1] : null,
      nextLesson: idx >= 0 && idx + 1 < orderedLessons.length ? orderedLessons[idx + 1] : null,
    };
  }, [activeLesson, orderedLessons]);

  const ageSpec = getAgeGroupSpec(profile.ageGroup);

  const handlePickBookFromShelf = (lang: LangId) => {
    playPageFlipSound('pick');
    setActiveLessonId(null);
    updateProfile({ lang, activeRing: 1, lastLessonId: null });
    setView('cover');
  };

  const handleBackToShelf = () => {
    refreshShelfSummaries();
    updateProfile({ bookOpened: false });
    setView('shelf');
  };

  const handleOpenBookFromCover = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    playPageFlipSound('turn');

    if (prefersReduced) {
      setView('toc');
      setTocPanel('chapters');
      return;
    }

    setIsOpeningCover(true);
    window.setTimeout(() => {
      setIsOpeningCover(false);
      setView('toc');
      setTocPanel('chapters');
      triggerTurn('open-in');
    }, 520);
  };

  const handleCloseBook = () => {
    refreshShelfSummaries();
    updateProfile({ bookOpened: false });
    setView('cover');
  };

  const handleOpenLesson = (lesson: CompiledLesson, dir: 'next' | 'prev' = 'next') => {
    setActiveLessonId(lesson.id);
    updateProfile({ activeRing: lesson.r, lastLessonId: lesson.id, bookOpened: true });
    setView('lesson');
    triggerTurn(dir === 'next' ? 'turn-next' : 'turn-prev');
  };

  const handleBackToToc = () => {
    setView('toc');
    triggerTurn('turn-prev');
  };

  const handleReviewGrade = (atomId: string, grade: ReviewGrade) => {
    const res = reviewAtomFsrs(progress, atomId, grade, profile.lang);
    setProgress(res.next);
    refreshShelfSummaries();
    void syncProgressToAccount(res.next, authSession.mode, authSession.user?.email ?? null);
    flashToast(
      grade === 'again'
        ? `Đã đưa「${atomId}」vào danh sách ôn lại ngay (lịch kế: ${res.intervalLabelVi}).`
        : `FSRS-5 đã cập nhật「${atomId}」· hẹn ôn sau ${res.intervalLabelVi} (S = ${res.stability.toFixed(1)} ngày).`,
    );
  };

  const handleBlitzPass = (ring: WorldRing, verifiedIds: string[]) => {
    setProgress((prev) => {
      const next = applyRingBlitzPass(prev, corpus!, ring, verifiedIds, profile.lang);
      refreshShelfSummaries();
      void syncProgressToAccount(next, authSession.mode, authSession.user?.email ?? null);
      return next;
    });
    flashToast(`Đã vượt Cổng Blitz Vòng ${ring} — mở khóa Tầng 2!`);
  };

  const handleAuthSuccess = (session: AuthSessionState) => {
    setAuthSession(session);
    if (session.syncedProgressByLang || session.syncedProgress) {
      applySyncedMultiLangProgress(session.syncedProgressByLang, session.syncedProgress);
      setProgress(loadProgress(profile.lang));
      refreshShelfSummaries();
    }
    if (session.user) {
      void syncProgressToAccount(loadProgress(profile.lang), session.mode, session.user.email);
    }
    flashToast(
      session.mode === 'server-httponly'
        ? `Đã xác thực phiên bảo mật cho ${session.user?.name || 'tài khoản'} (đồng bộ 8 ngôn ngữ).`
        : `Đã mở kho bảo mật PBKDF2 cho ${session.user?.name || 'tài khoản'} (đồng bộ 8 ngôn ngữ).`,
    );
  };

  const handleSwitchFamilyProfile = (slot: FamilyProfileSlot) => {
    setActiveProgressProfileId(slot.id);
    const spec = getAgeGroupSpec(slot.ageGroup);
    updateProfile({
      profileId: slot.id,
      name: slot.label,
      ageGroup: slot.ageGroup,
      audioRate: spec.defaultRate,
      lastLessonId: null,
    });
    setProgress(loadProgress(profile.lang));
    refreshShelfSummaries();
    flashToast(`Đã chuyển sang hồ sơ「${slot.label}」(${spec.labelVi}).`);
  };

  const handleAddFamilyProfile = (label: string, ageGroup: AgeGroup) => {
    const updated = addFamilyProfile(label, ageGroup);
    setFamilyProfiles(updated);
    const created = updated[updated.length - 1];
    if (created) handleSwitchFamilyProfile(created);
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as {
          progress?: ProgressSnapshot;
          progressByLang?: Partial<Record<LangId, ProgressSnapshot>>;
        };
        if (parsed.progressByLang) {
          applySyncedMultiLangProgress(parsed.progressByLang, parsed.progress ?? null);
        } else if (parsed.progress && Array.isArray(parsed.progress.completedLessonIds)) {
          saveProgress(parsed.progress, profile.lang);
        } else {
          flashToast('File JSON sao lưu không đúng định dạng Mộc Thư.');
          return;
        }
        setProgress(loadProgress(profile.lang));
        refreshShelfSummaries();
        flashToast('Đã khôi phục tiến độ từ file sao lưu JSON thành công.');
      } catch {
        flashToast('Không đọc được file sao lưu JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleLogout = async () => {
    await logoutAccount();
    setAuthSession((prev) => ({ user: null, mode: prev.mode }));
    updateProfile({ authMode: 'trial' });
    flashToast('Đã đăng xuất an toàn — bạn vẫn có thể học ở chế độ Học thử.');
  };

  const handleToggleFoley = () => {
    const next = !profile.foleyEnabled;
    setFoleyEnabled(next);
    updateProfile({ foleyEnabled: next });
    flashToast(next ? 'Đã bật âm thanh lật trang giấy.' : 'Đã tắt âm thanh lật trang giấy.');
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
    setProgress(resetProgress(profile.lang));
    refreshShelfSummaries();
    setActiveLessonId(null);
    updateProfile({ lastLessonId: null });
    const langName = FOREST_LANGUAGES.find((l) => l.id === profile.lang)?.nameVi ?? 'sách này';
    flashToast(`Đã đặt lại toàn bộ tiến độ học của cuốn ${langName}.`);
  };

  const handleEraseAllData = () => {
    resetAllLanguagesProgress();
    setProgress(loadProgress('zh'));
    refreshShelfSummaries();
    eraseLocalAuthVault();
    setAuthSession((prev) => ({ user: null, mode: prev.mode }));
    const fresh = createDefaultProfile();
    saveLearnerProfile(fresh);
    setProfile(fresh);
    setActiveLessonId(null);
    setView('shelf');
    flashToast('Đã xóa sạch tài khoản, hồ sơ và tiến độ lưu trên máy này.');
  };

  if (error) {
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

  if (!corpus || !evalState) {
    return (
      <div className="bk-loading">
        <BookOpen size={26} />
        <span>Đang chuẩn bị tủ sách 8 ngôn ngữ...</span>
      </div>
    );
  }

  const totalDoneLessons =
    evalState.tierDone[1] + evalState.tierDone[2] + evalState.tierDone[3] + evalState.tierDone[4];

  const activeBookMeta = SHELF_BOOKS.find((b) => b.id === profile.lang) ?? SHELF_BOOKS[0];
  const themeCount = corpus.themes?.length ?? 10;

  const rootStyle = {
    ['--bk-font-scale' as string]: String(ageSpec.fontScale),
    ['--bk-accent' as string]: activeBookMeta.accentHex,
    ['--bk-bg-library' as string]: `url('${withBase('/images/library-faceless.jpg')}')`,
    ['--bk-bg-desk' as string]: `url('${withBase('/images/oak-desk.jpg')}')`,
  } as React.CSSProperties;

  const sideTabs: { id: TocPanel; label: string; short: string; color: string }[] = [
    { id: 'chapters', label: 'Mục lục bài học', short: 'Bài học', color: activeBookMeta.accentHex },
    { id: 'themes', label: `${themeCount} Chủ đề học`, short: 'Chủ đề', color: '#8f4f1c' },
    { id: 'atlas', label: 'Bảng chữ, âm & quy tắc', short: 'Hệ chữ', color: '#6b472a' },
    { id: 'review', label: 'Ôn tập FSRS-5', short: 'Ôn FSRS', color: '#334d6e' },
    { id: 'profile', label: 'Hồ sơ & Cài đặt', short: 'Hồ sơ', color: '#53473a' },
  ];

  return (
    <div
      className="bk-app"
      style={rootStyle}
      data-age={profile.ageGroup}
      data-ambiance={profile.deskAmbiance}
      data-paper={profile.paperTone}
      data-lang={profile.lang}
    >
      <svg className="bk-svg-defs" aria-hidden="true">
        <defs>
          <filter id="bk-paper-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" result="noise" />
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.038 0"
              result="grain"
            />
          </filter>
        </defs>
      </svg>
      <a href="#main-book-content" className="bk-skip-link">
        Bỏ qua tới nội dung chính
      </a>
      {!isOnline && (
        <div className="bk-offline-bar" role="status" aria-live="polite">
          Bạn đang ngoại tuyến — vẫn học và lưu tiến độ trên máy bình thường; âm thanh phát qua giọng đọc trình duyệt.
        </div>
      )}
      <div id="main-book-content" className="bk-app-main">
        <AnimatePresence mode="wait">
          {view === 'shelf' ? (
            <motion.div
              key="scene-shelf"
              className="bk-scene-wrap"
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.975 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <LibraryBookshelfIntro
                corpus={corpus}
                profile={profile}
                progressByLang={progressByLang}
                onToggleFoley={handleToggleFoley}
                onToggleAmbiance={handleToggleAmbiance}
                onPrefetchBook={prefetchCorpus}
                onPickBook={handlePickBookFromShelf}
              />
            </motion.div>
          ) : view === 'cover' ? (
            <motion.div
              key={`scene-cover-${profile.lang}`}
              className="bk-scene-wrap"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            >
              <BookCover
                corpus={corpus}
                profile={profile}
                authSession={authSession}
                completedCount={totalDoneLessons}
                verifiedAtomsCount={progress.verifiedAtoms.length}
                xp={progress.xp}
                isOpening={isOpeningCover}
                onUpdateProfile={updateProfile}
                onAuthSuccess={handleAuthSuccess}
                onToggleAmbiance={handleToggleAmbiance}
                onBackToShelf={handleBackToShelf}
                onOpenBook={handleOpenBookFromCover}
              />
            </motion.div>
          ) : (
            <motion.main
              key={`scene-open-book-${profile.lang}`}
              className="bk-desk is-open"
              aria-label={`Quyển sách ${activeBookMeta.bookNameVi} đang mở trên bàn`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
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
                    {sideTabs.map((t) => {
                      const isCurrent = view === 'toc' && tocPanel === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          data-testid={`edge-tab-${t.id}`}
                          className={`bk-edge-tab ${isCurrent ? 'is-active' : ''}`}
                          style={{ ['--tab-color' as string]: t.color } as React.CSSProperties}
                          title={t.label}
                          onClick={() => {
                            setTocPanel(t.id);
                            if (view !== 'toc') {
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
                        corpus={corpus}
                        evalState={evalState}
                        progress={progress}
                        profile={profile}
                        familyProfiles={familyProfiles}
                        authSession={authSession}
                        boardGradient={activeBookMeta.boardGradient}
                        activePanel={tocPanel}
                        onSelectPanel={setTocPanel}
                        onUpdateProfile={updateProfile}
                        onSwitchFamilyProfile={handleSwitchFamilyProfile}
                        onAddFamilyProfile={handleAddFamilyProfile}
                        onImportBackup={handleImportBackup}
                        onPromoteAtom={(id) => {
                          setProgress((prev) => promoteAtom(prev, id, profile.lang));
                          refreshShelfSummaries();
                          flashToast(`Đã phục hồi「${id}」từ Phòng Sửa Lỗi.`);
                        }}
                        onRecordConfusion={(expectedId, wrongId) => {
                          setProgress((prev) => recordConfusionPair(prev, expectedId, wrongId, profile.lang));
                        }}
                        onAuthSuccess={handleAuthSuccess}
                        onLogout={handleLogout}
                        onOpenLesson={(l) => handleOpenLesson(l, 'next')}
                        onBlitzPass={handleBlitzPass}
                        onReviewGrade={handleReviewGrade}
                        onResetProgress={handleResetProgress}
                        onEraseAllData={handleEraseAllData}
                        onCloseBook={handleCloseBook}
                        onReturnToShelf={handleBackToShelf}
                        onToggleFoley={handleToggleFoley}
                        onToggleAmbiance={handleToggleAmbiance}
                        onSelectPaperTone={handleSelectPaperTone}
                        onNotify={flashToast}
                      />
                    ) : (
                      <LessonSpread
                        corpus={corpus}
                        lesson={activeLesson}
                        lessonStatus={evalState.statusByLesson.get(activeLesson.id) ?? 'active'}
                        progress={progress}
                        profile={profile}
                        prevLesson={prevLesson}
                        nextLesson={nextLesson}
                        nextLessonUnlocked={
                          nextLesson
                            ? (evalState.statusByLesson.get(nextLesson.id) ?? 'locked') !== 'locked'
                            : false
                        }
                        onComplete={(l) => {
                          setProgress((prev) => {
                            const next = completeLesson(prev, l, profile.lang);
                            refreshShelfSummaries();
                            void syncProgressToAccount(next, authSession.mode, authSession.user?.email ?? null);
                            return next;
                          });
                          flashToast(`Hoàn thành Bài #${l.tu} (${l.w.join(' · ')}) · +30 XP`);
                        }}
                        onPromoteAtom={(id) => {
                          setProgress((prev) => promoteAtom(prev, id, profile.lang));
                          flashToast(`Đã xác thực vĩnh viễn「${id}」.`);
                        }}
                        onDemoteAtom={(id) => {
                          setProgress((prev) => demoteAtom(prev, id, profile.lang));
                          flashToast(`Đã đưa「${id}」về hàng đợi ôn Tầng 1.`);
                        }}
                        onRecordConfusion={(expectedId, wrongId) => {
                          setProgress((prev) => recordConfusionPair(prev, expectedId, wrongId, profile.lang));
                        }}
                        onToggleBookmark={(id) => {
                          setProgress((prev) => {
                            const res = toggleBookmarkAtom(prev, id, profile.lang);
                            void syncProgressToAccount(res.next, authSession.mode, authSession.user?.email ?? null);
                            flashToast(
                              res.saved
                                ? `Đã đánh dấu「${id}」vào sổ từ khó (xem trong Ôn tập FSRS).`
                                : `Đã bỏ đánh dấu từ「${id}」.`,
                            );
                            return res.next;
                          });
                        }}
                        onBackToToc={handleBackToToc}
                        onSelectPaperTone={handleSelectPaperTone}
                        onTurnToLesson={(target, dir) => handleOpenLesson(target, dir)}
                      />
                    )}
                  </div>
                </div>
              </div>
            </motion.main>
          )}
        </AnimatePresence>
      </div>

      {toast && (
        <div className="bk-toast" role="status" aria-live="polite" data-testid="book-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
