import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Clock,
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
  buildBlitzProbe,
  cleanShortGloss,
  computeStudyStreak,
  getLocalDateKey,
  type EvaluatedTreeState,
  type ProgressSnapshot,
  type ReviewGrade,
} from '../core/worldStore';
import { playHanziAudio } from '../core/audio';
import { type AuthSessionState } from '../core/authClient';
import {
  computeMemoryTelemetry,
  getCardRetrievability,
  previewFsrs5Intervals,
} from '../core/fsrsEngine';
import { buildSmartFsrsQueue, getTopConfusedPairs } from '../core/adaptiveEngine';
import { MagneticButton } from './LuxuryMotionFX';
import { ScriptAtlasPanel } from './ScriptAtlasPanel';
import { ExamCertPanel } from './ExamCertPanel';
import { ErrorRepairRoom, FamilyAndBadgesSection } from './ErrorRepairAndFamily';

export type TocPanel = 'chapters' | 'themes' | 'atlas' | 'review' | 'exam' | 'search' | 'blitz' | 'audit' | 'profile';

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
  onImportBackup: (file: File) => void;
  onPromoteAtom: (atomId: string) => void;
  onRecordConfusion: (expectedId: string, wrongId: string) => void;
  onAuthSuccess: (session: AuthSessionState) => void;
  onLogout: () => Promise<void>;
  onOpenLesson: (lesson: CompiledLesson) => void;
  onBlitzPass: (ring: WorldRing, verifiedIds: string[]) => void;
  onReviewGrade: (atomId: string, grade: ReviewGrade) => void;
  onResetProgress: () => void;
  onEraseAllData: () => void;
  onCloseBook: () => void;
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
  onImportBackup,
  onPromoteAtom,
  onRecordConfusion,
  onLogout,
  onOpenLesson,
  onBlitzPass,
  onReviewGrade,
  onResetProgress,
  onEraseAllData,
  onCloseBook,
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
  const [lockedNotice, setLockedNotice] = useState<{ lesson: CompiledLesson; reason: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [themeTierFilter, setThemeTierFilter] = useState<0 | WorldTier>(0);
  const [themeVisibleCount, setThemeVisibleCount] = useState(32);

  // Blitz inline state (lazy-built only when Blitz panel is open)
  const [blitzRing, setBlitzRing] = useState<WorldRing>(profile.activeRing);
  const blitzItems = useMemo(
    () => (activePanel === 'blitz' ? buildBlitzProbe(corpus, blitzRing, 20) : []),
    [corpus, blitzRing, activePanel],
  );
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzPassed, setBlitzPassed] = useState<string[]>([]);
  const [blitzFailedId, setBlitzFailedId] = useState<string | null>(null);
  const [blitzDone, setBlitzDone] = useState(false);

  // Review FSRS inline state
  const [reviewShowAnswer, setReviewShowAnswer] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);

  // Profile inline form
  const [editName, setEditName] = useState(profile.name);
  const [editEmail, setEditEmail] = useState(profile.email);
  const [confirmReset, setConfirmReset] = useState(false);

  const activeLangSpec = FOREST_LANGUAGES.find((l) => l.id === profile.lang) ?? FOREST_LANGUAGES[0];
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const ageSpec = getAgeGroupSpec(profile.ageGroup);
  const nextLesson = evalState.nextActiveLesson;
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
    const qLower = q.toLowerCase();
    const out: { atomId: string; lesson: CompiledLesson }[] = [];
    for (const l of corpus.lessons) {
      for (const id of l.w) {
        const a = corpus.atoms[id];
        if (!a) continue;
        if (
          id.toLowerCase().includes(qLower) ||
          a.p.toLowerCase().includes(qLower) ||
          a.v.toLowerCase().includes(qLower) ||
          a.hv.toLowerCase().includes(qLower)
        ) {
          out.push({ atomId: id, lesson: l });
          if (out.length >= 16) return out;
        }
      }
    }
    return out;
  }, [corpus, searchQuery]);

  // Interference-Aware Smart FSRS-5 Review Queue & Live Memory Telemetry (lazy-computed only when needed)
  const needsReviewData = activePanel === 'review';
  const reviewQueue = useMemo(
    () =>
      needsReviewData
        ? buildSmartFsrsQueue(progress, corpus)
        : { items: [], dueCount: evalState.dueCount, isInterferenceOrdered: false },
    [needsReviewData, progress, corpus, evalState.dueCount],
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

  const currentReviewId = reviewQueue.items[reviewIdx % Math.max(1, reviewQueue.items.length)] ?? null;
  const currentReviewAtom = currentReviewId ? corpus.atoms[currentReviewId] : null;
  const currentReviewCard = currentReviewId ? progress.fsrsCardsByAtom?.[currentReviewId] : undefined;
  const currentReviewDue = currentReviewId ? progress.fsrsDueByAtom[currentReviewId] : undefined;
  const currentReviewR = useMemo(
    () => (currentReviewId ? Math.round(getCardRetrievability(currentReviewCard, currentReviewDue) * 100) : 100),
    [currentReviewId, currentReviewCard, currentReviewDue],
  );
  const currentReviewIntervals = useMemo(
    () => (currentReviewId ? previewFsrs5Intervals(currentReviewCard, currentReviewDue) : null),
    [currentReviewId, currentReviewCard, currentReviewDue],
  );

  const themesList = corpus.themes ?? [];
  const activeTheme = useMemo(
    () => themesList.find((t) => t.id === selectedThemeId) ?? null,
    [themesList, selectedThemeId],
  );
  const themeMatches = useMemo(() => {
    if (!selectedThemeId) return { all: [] as { atomId: string; lesson: CompiledLesson }[], starterLesson: null as CompiledLesson | null };
    const all: { atomId: string; lesson: CompiledLesson }[] = [];
    let starterLesson: CompiledLesson | null = null;
    const completedSet = new Set(progress.completedLessonIds);

    for (const l of corpus.lessons) {
      if (themeTierFilter !== 0 && l.t !== themeTierFilter) continue;
      for (const id of l.w) {
        const a = corpus.atoms[id];
        if (a?.th?.includes(selectedThemeId)) {
          all.push({ atomId: id, lesson: l });
          if (!starterLesson && !completedSet.has(l.id)) {
            starterLesson = l;
          }
          if (all.length >= 160) break;
        }
      }
      if (all.length >= 160) break;
    }
    if (!starterLesson && all.length > 0) starterLesson = all[0].lesson;
    return { all, starterLesson };
  }, [corpus, selectedThemeId, themeTierFilter, progress.completedLessonIds]);
  const themeSampleWords = themeMatches.all.slice(0, themeVisibleCount);

  const handleLessonRowClick = (lesson: CompiledLesson) => {
    const status = evalState.statusByLesson.get(lesson.id) ?? 'locked';
    const reason = evalState.lockReasonByLesson.get(lesson.id);
    if (status === 'locked') {
      const msg =
        reason ||
        `Bài #${lesson.tu} chưa mở khóa. Hãy hoàn thành bài hiện tại (${nextLesson ? `Bài #${nextLesson.tu}` : 'trước đó'}) để giữ mạch nối chữ.`;
      setLockedNotice({ lesson, reason: msg });
      onNotify(msg);
      return;
    }
    setLockedNotice(null);
    onOpenLesson(lesson);
  };

  const resetBlitz = (ring: WorldRing) => {
    setBlitzRing(ring);
    setBlitzIdx(0);
    setBlitzPassed([]);
    setBlitzFailedId(null);
    setBlitzDone(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editName.trim();
    const cleanEmail = editEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('Email chưa đúng định dạng.');
      return;
    }
    onUpdateProfile({
      authMode: cleanName ? 'account' : 'trial',
      name: cleanName || 'Khách học thử',
      email: cleanEmail,
    });
    onNotify('Đã lưu hồ sơ người học.');
  };

  const handleSelectAge = (age: AgeGroup) => {
    const spec = getAgeGroupSpec(age);
    onUpdateProfile({ ageGroup: age, audioRate: spec.defaultRate });
    onNotify(`Đã chuyển chế độ ${spec.labelVi} (tốc độ đọc ${spec.defaultRate}x).`);
  };

  const handleExportData = () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        profile,
        progress,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mocthu-backup-${getLocalDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Đã tải về bản sao lưu JSON hồ sơ & tiến độ học.');
    } catch {
      onNotify('Không thể xuất file lúc này.');
    }
  };

  // Clean Printed Book Table of Contents (5 editorial chapters)
  const bookIndexChapters: { id: TocPanel; roman: string; label: string; meta: string; badge?: string }[] = [
    {
      id: 'chapters',
      roman: 'I',
      label: 'Lộ trình 1→2→3→4+ chữ',
      meta: `${corpus.lessons.length.toLocaleString('vi-VN')} trang`,
    },
    {
      id: 'themes',
      roman: 'II',
      label: `${themesList.length || 10} Chủ đề thực tế`,
      meta: `${corpus.audit.closedTotal.toLocaleString('vi-VN')} từ`,
    },
    {
      id: 'atlas',
      roman: 'III',
      label: 'Hệ chữ, âm & quy tắc',
      meta: meta.phoneticLabel,
    },
    {
      id: 'review',
      roman: 'IV',
      label: 'Ôn tập thông minh FSRS-5',
      meta:
        memoryTelemetry.trackedCount > 0
          ? `Nhớ ${memoryTelemetry.avgRetrievabilityPct}%`
          : 'Đúng lịch',
      badge: reviewQueue.dueCount > 0 ? String(reviewQueue.dueCount) : undefined,
    },
    {
      id: 'profile',
      roman: 'V',
      label: 'Hồ sơ & Cài đặt',
      meta: profile.authMode === 'account' ? 'Đã bảo vệ' : 'Học thử',
    },
  ];

  return (
    <div className="bk-spread" data-testid="toc-spread">
      {/* LEFT PAGE: Clean, breathing, simplified overview — 1 primary CTA, 3 clear tabs, instant search */}
      <section className="bk-page bk-page-left" aria-label="Tổng quan và mục lục chính">
        <div className="bk-page-head">
          <span className="bk-running-head bk-running-brand">
            <span className="bk-chop-mini" aria-hidden="true">木</span>
            MỘC THƯ · {activeLangSpec.nameVi.toUpperCase()}
          </span>
          <div className="bk-head-actions">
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
            <button
              type="button"
              className="bk-icon-btn"
              data-testid="btn-toc-ambiance"
              onClick={onToggleAmbiance}
              title={profile.deskAmbiance === 'evening' ? 'Ánh nắng sớm thư phòng' : 'Ánh đèn bàn tối ấm'}
              aria-label={profile.deskAmbiance === 'evening' ? 'Ánh nắng sớm thư phòng' : 'Ánh đèn bàn tối ấm'}
            >
              {profile.deskAmbiance === 'evening' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              type="button"
              className="bk-icon-btn"
              onClick={onToggleFoley}
              title={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
              aria-label={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
            >
              {profile.foleyEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button
              type="button"
              className="bk-link-btn"
              data-testid="btn-close-book"
              onClick={onCloseBook}
              title="Gấp sách lại về trang bìa"
            >
              <LogOut size={14} /> Gấp bìa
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
              {profile.name || 'Khách học thử'}
              <span className="bk-tag-soft">
                {profile.authMode === 'account' ? 'Hồ sơ' : 'Học thử'}
              </span>
            </div>
            <div className="bk-learner-meta" data-testid="learner-meta">
              {activeLangSpec.nameVi} · {ageSpec.labelVi} · {profile.audioRate}x
            </div>
          </div>
          <button
            type="button"
            className="bk-mini-btn"
            data-testid="btn-edit-profile-quick"
            onClick={() => onSelectPanel('profile')}
          >
            Cài đặt
          </button>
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
                {totalDone > 0 ? `Học tiếp · Bài #${nextLesson.tu}` : 'Bắt đầu học trang đầu tiên'}
              </strong>
              <small>
                {meta.ringNames[nextLesson.r - 1] ?? `Vòng ${nextLesson.r}`} · {meta.tierLabels[nextLesson.t - 1]} ·{' '}
                {nextLesson.w.join(' · ')}
              </small>
            </span>
            <ArrowRight size={18} />
          </MagneticButton>
        ) : (
          <div className="bk-done-banner">
            <CheckCircle2 size={18} /> Bạn đã hoàn thành toàn bộ quyển sách {activeLangSpec.nameVi}!
          </div>
        )}

        {/* Instant unified search input right in the TOC */}
        <div className="bk-quick-search">
          <Search size={15} />
          <input
            id="toc-quick-search"
            name="quickSearch"
            type="search"
            value={searchQuery}
            data-testid="search-input"
            placeholder={`Tra nhanh trong ${corpus.audit.closedTotal.toLocaleString('vi-VN')} từ (${meta.phoneticLabel}, tiếng Việt)...`}
            onFocus={() => activePanel !== 'search' && searchQuery.trim() && onSelectPanel('search')}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim()) onSelectPanel('search');
              else if (activePanel === 'search') onSelectPanel('chapters');
            }}
          />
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
                className={`bk-index-row ${active ? 'is-active' : ''}`}
                onClick={() => onSelectPanel(ch.id)}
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

        <div className="bk-page-foot">
          <span>Trang i</span>
          <span>Mục lục</span>
        </div>
      </section>

      {/* CENTER BOOK SPINE / GUTTER */}
      <div className="bk-gutter" aria-hidden="true" />

      {/* RIGHT PAGE: Active View */}
      <section className="bk-page bk-page-right" aria-label="Nội dung đang chọn">
        {activePanel === 'chapters' && (
          <div className="bk-panel" data-testid="panel-chapters">
            <div className="bk-page-head">
              <span className="bk-running-head">CHƯƠNG & BÀI HỌC</span>
              <div className="bk-mode-switch" role="group" aria-label="Chế độ mở khóa">
                <button
                  type="button"
                  className={profile.lockMode === 'ring-wave' ? 'is-active' : ''}
                  onClick={() => {
                    onUpdateProfile({ lockMode: 'ring-wave' as LockMode });
                    setListPage(0);
                  }}
                >
                  {meta.ringLabel} {meta.ringNames[0]}–{meta.ringNames[meta.ringNames.length - 1]}
                </button>
                <button
                  type="button"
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

            {profile.lockMode === 'ring-wave' && (
              <div className="bk-ring-pills" role="group" aria-label={`Chọn cấp ${meta.ringLabel}`}>
                {meta.rings.map((r, idx) => {
                  const active = effectiveRing === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      data-testid={`ring-btn-${r}`}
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

            <div className="bk-tier-tabs" role="tablist">
              {([1, 2, 3, 4] as WorldTier[]).map((t) => {
                const active = selectedTier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={active}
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
              <div className="bk-lock-banner" role="alert" data-testid="locked-banner">
                <Lock size={15} />
                <div className="bk-lock-copy">
                  <strong>Bài #{lockedNotice.lesson.tu} đang khóa</strong>
                  <span>{lockedNotice.reason}</span>
                </div>
                {lockedNotice.lesson.t >= 2 && (
                  <button
                    type="button"
                    className="bk-mini-btn is-accent"
                    onClick={() => {
                      resetBlitz(lockedNotice.lesson.r);
                      onSelectPanel('blitz');
                    }}
                  >
                    Mở Blitz
                  </button>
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
                  const isUpcoming = st === 'upcoming';
                  const isLocked = st === 'locked';
                  const themeName = themesList.find((th) => th.id === lesson.th)?.nameVi;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      data-testid={`lesson-row-${lesson.id}`}
                      data-status={st}
                      className={`bk-lesson-row is-${st}`}
                      onClick={() => handleLessonRowClick(lesson)}
                    >
                      <span className="bk-lesson-num">#{lesson.tu}</span>
                      <span className="bk-lesson-main">
                        <span className="bk-lesson-words" lang={meta.bcp47}>
                          {lesson.w.join(' · ')}
                        </span>
                        <span className="bk-lesson-gloss">
                          {lesson.w
                            .map((wid) => {
                              const a = corpus.atoms[wid];
                              if (!a) return '';
                              const gv = cleanShortGloss(a.v, 28);
                              return a.p ? `${a.p} (${gv})` : gv;
                            })
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        {themeName && <span className="bk-lesson-theme">{themeName}</span>}
                      </span>
                      <span className="bk-lesson-status">
                        {isDone && (
                          <>
                            <CheckCircle2 size={14} /> {st === 'due' ? 'Cần ôn' : 'Đã học'}
                          </>
                        )}
                        {isActive && (
                          <>
                            <BookMarked size={14} /> Đang học
                          </>
                        )}
                        {isUpcoming && 'Mở sẵn'}
                        {isLocked && (
                          <>
                            <Lock size={13} /> Khóa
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
                disabled={safeListPage <= 0}
                onClick={() => setListPage((p) => Math.max(0, p - 1))}
              >
                Trang trước
              </button>
              <span>
                Mục {safeListPage + 1} / {totalListPages} ({filteredLessons.length} bài)
              </span>
              <button
                type="button"
                className="bk-mini-btn"
                disabled={safeListPage + 1 >= totalListPages}
                onClick={() => setListPage((p) => Math.min(totalListPages - 1, p + 1))}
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
                  onClick={() => setSelectedThemeId(null)}
                >
                  Tất cả chủ đề
                </button>
              ) : (
                <span className="bk-pill-muted">{corpus.audit.closedTotal.toLocaleString('vi-VN')} từ</span>
              )}
            </div>

            {!activeTheme ? (
              <div className="bk-theme-grid" data-testid="theme-grid">
                {themesList.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    data-testid={`theme-card-${th.id}`}
                    className="bk-theme-card"
                    onClick={() => {
                      setSelectedThemeId(th.id);
                      setThemeTierFilter(0);
                      setThemeVisibleCount(32);
                    }}
                  >
                    <div className="bk-theme-top">
                      <strong>{th.nameVi}</strong>
                      <span className="bk-pill-muted">{th.wordCount.toLocaleString('vi-VN')} từ</span>
                    </div>
                    <p>{th.descVi}</p>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="bk-audit-summary">
                  <strong>{activeTheme.nameVi}</strong>: {activeTheme.descVi} ({activeTheme.wordCount.toLocaleString('vi-VN')} từ · mở học tự do theo chủ đề).
                </div>

                {themeMatches.starterLesson && (
                  <button
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-theme-start-study"
                    onClick={() => onOpenLesson(themeMatches.starterLesson!)}
                  >
                    <Play size={15} />
                    <span>
                      Bắt đầu học chủ đề {activeTheme.nameVi} (Bài #{themeMatches.starterLesson.tu} · Tầng {themeMatches.starterLesson.t})
                    </span>
                    <ArrowRight size={15} />
                  </button>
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
                        setThemeTierFilter(tierVal);
                        setThemeVisibleCount(32);
                      }}
                    >
                      {tierVal === 0 ? 'Tất cả' : meta.tierLabels[tierVal - 1]}
                    </button>
                  ))}
                </div>

                <div className="bk-search-results">
                  {themeSampleWords.map(({ atomId, lesson }) => {
                    const a = corpus.atoms[atomId];
                    const st = evalState.statusByLesson.get(lesson.id) ?? 'locked';
                    const isDone = st === 'verified' || st === 'provisional' || st === 'due';
                    return (
                      <div key={`${lesson.id}-${atomId}`} className="bk-search-row">
                        <div className="bk-search-hz">{atomId}</div>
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
                          onClick={() => playHanziAudio(atomId, a.a, corpus.audioBaseUrl, profile.audioRate, undefined, meta.bcp47)}
                        >
                          <Volume2 size={15} />
                        </button>
                        <button
                          type="button"
                          className={`bk-mini-btn ${isDone ? '' : 'is-accent'}`}
                          data-testid={`btn-theme-study-${lesson.id}`}
                          onClick={() => onOpenLesson(lesson)}
                        >
                          {isDone ? 'Ôn bài' : 'Học ngay'}
                        </button>
                      </div>
                    );
                  })}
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
                <div className="bk-empty">Không tìm thấy từ khớp với「{searchQuery}」.</div>
              ) : (
                searchResults.map(({ atomId, lesson }) => {
                  const a = corpus.atoms[atomId];
                  const st = evalState.statusByLesson.get(lesson.id) ?? 'locked';
                  return (
                    <div key={`${lesson.id}-${atomId}`} className="bk-search-row">
                      <div className="bk-search-hz">{atomId}</div>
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
                        onClick={() => playHanziAudio(atomId, a.a, corpus.audioBaseUrl, profile.audioRate, undefined, meta.bcp47)}
                      >
                        <Volume2 size={15} />
                      </button>
                      <button
                        type="button"
                        className="bk-mini-btn"
                        onClick={() => handleLessonRowClick(lesson)}
                      >
                        {st === 'locked' ? 'Xem khóa' : 'Mở bài'}
                      </button>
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
              <span className="bk-running-head">ÔN TẬP THÔNG MINH FSRS-5</span>
              <span className="bk-pill-muted">{reviewQueue.items.length} thẻ</span>
            </div>

            {memoryTelemetry.trackedCount > 0 && (
              <div className="bk-fsrs-telemetry" data-testid="fsrs-telemetry">
                <div className="bk-fsrs-stat">
                  <span>Độ nhớ R(t)</span>
                  <strong>{memoryTelemetry.avgRetrievabilityPct}%</strong>
                </div>
                <div className="bk-fsrs-stat">
                  <span>Ổn định TB</span>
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

            {!currentReviewId || !currentReviewAtom ? (
              <div className="bk-empty-card">
                <Clock size={26} />
                <h3>Chưa có thẻ ôn tập FSRS-5</h3>
                <p>Hoàn thành trang bài đầu tiên để thuật toán FSRS-5 tự theo dõi độ ổn định trí nhớ và lên lịch tối ưu.</p>
                {nextLesson && (
                  <button type="button" className="bk-primary-cta" onClick={() => onOpenLesson(nextLesson)}>
                    <Play size={15} fill="currentColor" /> Mở Bài #{nextLesson.tu} ngay
                  </button>
                )}
              </div>
            ) : (
              <div className="bk-review-card">
                <div className="bk-review-meta">
                  <span>
                    Thẻ {(reviewIdx % reviewQueue.items.length) + 1}/{reviewQueue.items.length}
                  </span>
                  <span data-testid="review-card-health">
                    Nhớ {currentReviewR}% · S={((currentReviewCard?.stability ?? 2.3)).toFixed(1)}d
                  </span>
                </div>

                <div className="bk-review-hanzi" lang={meta.bcp47}>{currentReviewId}</div>
                <button
                  type="button"
                  className="bk-mini-btn"
                  onClick={() =>
                    playHanziAudio(currentReviewId, currentReviewAtom.a, corpus.audioBaseUrl, profile.audioRate, undefined, meta.bcp47)
                  }
                >
                  <Volume2 size={14} /> Nghe phát âm
                </button>

                {!reviewShowAnswer ? (
                  <button
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-review-reveal"
                    onClick={() => setReviewShowAnswer(true)}
                  >
                    Lật xem nghĩa & phiên âm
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
                      ).map(([g, label]) => (
                        <button
                          key={g}
                          type="button"
                          data-testid={`review-grade-${g}`}
                          className={`bk-grade-btn is-${g}`}
                          onClick={() => {
                            onReviewGrade(currentReviewId, g);
                            setReviewShowAnswer(false);
                            setReviewIdx((i) => i + 1);
                          }}
                        >
                          <span>{label}</span>
                          {currentReviewIntervals && (
                            <small className="bk-grade-ivl">{currentReviewIntervals[g]}</small>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {topConfusions.length > 0 && (
                  <div className="bk-confusion-box" data-testid="confusion-alerts">
                    <div className="bk-section-kicker">CẶP TỪ BẠN HAY NHẦM (MA TRẬN PHÂN BIỆT)</div>
                    <div className="bk-confusion-list">
                      {topConfusions.map((cp) => (
                        <span key={`${cp.expectedId}-${cp.confusedWithId}`} className="bk-confusion-pill">
                          <strong lang={meta.bcp47}>{cp.expectedId}</strong> ↔{' '}
                          <strong lang={meta.bcp47}>{cp.confusedWithId}</strong> ({cp.count}×)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <ErrorRepairRoom
                  corpus={corpus}
                  progress={progress}
                  audioRate={profile.audioRate}
                  onPromoteAtom={onPromoteAtom}
                  onRecordConfusion={onRecordConfusion}
                />
              </div>
            )}

            <div className="bk-page-foot">
              <span>Trang v</span>
              <span>Ôn tập FSRS-5</span>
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
          />
        )}

        {activePanel === 'blitz' && (
          <div className="bk-panel" data-testid="panel-blitz">
            <div className="bk-page-head">
              <span className="bk-running-head">KIỂM CHỨNG NHANH · CỔNG BLITZ 20 CÂU</span>
              <span className="bk-pill-muted">Vòng {blitzRing}</span>
            </div>

            <div className="bk-ring-pills" role="group" aria-label="Chọn vòng kiểm chứng">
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

            {!blitzDone && blitzItems[blitzIdx] ? (
              <div className="bk-blitz-body">
                <div className="bk-blitz-head">
                  <span>
                    Câu {blitzIdx + 1}/{blitzItems.length} · Đúng 100% để mở khóa Tầng 2 Vòng {blitzRing}
                  </span>
                </div>
                <div className="bk-blitz-hero">
                  <div className="bk-review-hanzi" lang={meta.bcp47}>{blitzItems[blitzIdx].atomId}</div>
                  <button
                    type="button"
                    className="bk-mini-btn"
                    onClick={() =>
                      playHanziAudio(
                        blitzItems[blitzIdx].atomId,
                        blitzItems[blitzIdx].atom.a,
                        corpus.audioBaseUrl,
                        profile.audioRate,
                        undefined,
                        meta.bcp47,
                      )
                    }
                  >
                    <Volume2 size={14} /> Nghe phát âm
                  </button>
                </div>
                <div className="bk-blitz-grid">
                  {blitzItems[blitzIdx].options.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className="bk-choice-btn"
                      onClick={() => {
                        const cur = blitzItems[blitzIdx];
                        if (!opt.correct) {
                          setBlitzFailedId(cur.atomId);
                          setBlitzDone(true);
                          return;
                        }
                        const nextPassed = [...blitzPassed, cur.atomId];
                        setBlitzPassed(nextPassed);
                        if (blitzIdx + 1 >= blitzItems.length) {
                          onBlitzPass(blitzRing, nextPassed);
                          setBlitzDone(true);
                        } else {
                          setBlitzIdx((i) => i + 1);
                        }
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bk-empty-card">
                <h3>{blitzFailedId ? `Dừng tại chữ「${blitzFailedId}」` : `Vượt Cổng Blitz Vòng ${blitzRing}!`}</h3>
                <p>
                  {blitzFailedId
                    ? `Chữ ${blitzFailedId} (${corpus.atoms[blitzFailedId]?.p} = ${corpus.atoms[blitzFailedId]?.v}) chưa chính xác.`
                    : `Đạt ${blitzPassed.length}/${blitzItems.length} chữ — Tầng 2 Vòng ${blitzRing} đã mở khóa!`}
                </p>
                <button type="button" className="bk-mini-btn is-accent" onClick={() => resetBlitz(blitzRing)}>
                  Thử lại Cổng Blitz
                </button>
              </div>
            )}

            <div className="bk-page-foot">
              <span>Trang vi</span>
              <span>Kiểm chứng nhanh</span>
            </div>
          </div>
        )}

        {activePanel === 'audit' && (
          <div className="bk-panel" data-testid="panel-audit">
            <div className="bk-page-head">
              <span className="bk-running-head">KIỂM TOÁN KHO TỪ & THUẬT TOÁN</span>
              <span className="bk-pill-muted">Zero-Leak 0,00%</span>
            </div>

            <div className="bk-audit-summary">
              Bao đóng 100%: <strong>{corpus.audit.rawWords.toLocaleString('vi-VN')}</strong> từ gốc →{' '}
              <strong>{corpus.audit.closedTotal.toLocaleString('vi-VN')}</strong> mục trong{' '}
              <strong>{corpus.lessons.length.toLocaleString('vi-VN')}</strong> trang bài học ({themesList.length} chủ đề).
            </div>

            <div className="bk-audit-grid">
              <div className="bk-audit-cell">
                <span>Chữ đơn gốc + Tự bao đóng</span>
                <strong>
                  {corpus.audit.rawSingles} + {corpus.audit.autoClosedSingles} = {corpus.audit.totalSingles}
                </strong>
              </div>
              <div className="bk-audit-cell">
                <span>Tầng 2 / Tầng 3 / Tầng 4+</span>
                <strong>
                  {corpus.audit.t2Count} · {corpus.audit.t3Count} · {corpus.audit.t4Count}
                </strong>
              </div>
              <div className="bk-audit-cell">
                <span>Cầu nối Warnsdorff (T1–T4)</span>
                <strong>
                  {corpus.audit.t1BridgePct}% · {corpus.audit.t2BridgePct}% · {corpus.audit.t3BridgePct}% ·{' '}
                  {corpus.audit.t4BridgePct}%
                </strong>
              </div>
              <div className="bk-audit-cell">
                <span>Tỷ lệ rò chữ chưa học</span>
                <strong>0,00% trên toàn bộ kho</strong>
              </div>
            </div>

            <div className="bk-page-foot">
              <span>Trang vii</span>
              <span>Kiểm toán kho từ</span>
            </div>
          </div>
        )}

        {activePanel === 'profile' && (
          <div className="bk-panel" data-testid="panel-profile">
            <div className="bk-page-head">
              <span className="bk-running-head">TÀI KHOẢN, BẢO MẬT & TIỆN ÍCH</span>
              <span className="bk-pill-muted">{authSession.user ? 'Đã xác thực' : 'Học thử'}</span>
            </div>

            <div className="bk-auth-status-card" data-testid="profile-auth-status">
              <ShieldCheck size={18} className="bk-auth-shield" />
              <div className="bk-auth-status-copy">
                <strong>
                  {authSession.user
                    ? `${authSession.user.name} · ${authSession.user.email}`
                    : 'Đang dùng chế độ Học thử (chưa đăng nhập tài khoản)'}
                </strong>
                <small>
                  {authSession.user
                    ? authSession.mode === 'server-httponly'
                      ? 'Phiên bảo mật máy chủ HttpOnly · Mật khẩu băm PBKDF2-SHA256 (100.000 vòng).'
                      : 'Kho bảo mật trên máy · Mật khẩu băm PBKDF2-SHA256 (100.000 vòng + muối ngẫu nhiên).'
                    : 'Gấp bìa sách để đăng ký hoặc đăng nhập tài khoản bảo mật PBKDF2.'}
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
                <button type="button" className="bk-mini-btn is-accent" onClick={onCloseBook}>
                  Đăng nhập / Tạo TK
                </button>
              )}
            </div>

            <div className="bk-setting-group">
              <div className="bk-section-kicker">TIỆN ÍCH HỌC TẬP & THI THỬ</div>
              <div className="bk-privacy-actions">
                <button
                  type="button"
                  data-testid="toc-nav-exam"
                  className="bk-mini-btn is-accent"
                  onClick={() => onSelectPanel('exam')}
                >
                  <Award size={13} /> Thi thử & Chứng nhận nội bộ
                </button>
                <button
                  type="button"
                  data-testid="toc-nav-blitz"
                  className="bk-mini-btn"
                  onClick={() => onSelectPanel('blitz')}
                >
                  <Zap size={13} /> Kiểm chứng nhảy cóc (Blitz)
                </button>
                <button
                  type="button"
                  data-testid="toc-nav-audit"
                  className="bk-mini-btn"
                  onClick={() => onSelectPanel('audit')}
                >
                  <BarChart3 size={13} /> Kiểm toán {corpus.audit.closedTotal.toLocaleString('vi-VN')} từ
                </button>
              </div>
            </div>

            <FamilyAndBadgesSection
              activeProfileId={profile.profileId || 'default'}
              familyProfiles={familyProfiles}
              progress={progress}
              onSwitchProfile={onSwitchFamilyProfile}
              onAddProfile={onAddFamilyProfile}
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
                <label className="bk-field-paper">
                  <span>Email (tùy chọn)</span>
                  <input
                    id="profile-email-opt"
                    name="profileEmailOpt"
                    type="email"
                    value={editEmail}
                    data-testid="profile-input-email"
                    placeholder="email@example.com"
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </label>
              </div>
              <button type="submit" className="bk-mini-btn is-accent" data-testid="btn-save-profile">
                Lưu hồ sơ
              </button>
            </form>

            <div className="bk-setting-group">
              <div className="bk-section-kicker">HỘ CHIẾU 8 THẾ GIỚI NGÔN NGỮ (ĐỔI SÁCH NHANH)</div>
              <div className="bk-passport-grid" data-testid="polyglot-passport">
                {FOREST_LANGUAGES.map((lang) => {
                  const st = progressByLang?.[lang.id] ?? { lessons: 0, xp: 0, due: 0 };
                  const isCur = profile.lang === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      data-testid={`passport-lang-${lang.id}`}
                      className={`bk-passport-card ${isCur ? 'is-current' : ''}`}
                      onClick={() => {
                        if (!isCur && onSwitchBookLang) onSwitchBookLang(lang.id);
                      }}
                    >
                      <div className="bk-passport-top">
                        <strong>{lang.nameVi}</strong>
                        <span>{isCur ? 'Đang mở' : `${st.lessons} bài`}</span>
                      </div>
                      <small>
                        {lang.wordCountHint.toLocaleString('vi-VN')} từ · {st.xp} XP
                        {st.due > 0 ? ` · ${st.due} ôn` : ''}
                      </small>
                    </button>
                  );
                })}
              </div>
              <div className="bk-rate-row">
                <span>
                  Đang đọc: <strong>{activeLangSpec.treeNameVi}</strong>
                </span>
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="profile-return-shelf"
                  onClick={onReturnToShelf}
                >
                  Về Kệ Sách 3D
                </button>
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
                    className={`bk-paper-chip ${profile.ageGroup === a.id ? 'is-active' : ''}`}
                    onClick={() => handleSelectAge(a.id)}
                  >
                    {a.labelVi} ({a.rangeVi})
                  </button>
                ))}
              </div>
              <div className="bk-rate-row">
                <span>
                  Tốc độ phát âm: <strong>{profile.audioRate.toFixed(2)}x</strong>
                </span>
                <div className="bk-rate-btns">
                  {[0.58, 0.68, 0.7, 0.85, 1.0].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`bk-mini-btn ${Math.abs(profile.audioRate - r) < 0.015 ? 'is-accent' : ''}`}
                      onClick={() => onUpdateProfile({ audioRate: r })}
                    >
                      {r.toFixed(2)}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bk-setting-group">
              <div className="bk-section-kicker">QUYỀN DỮ LIỆU CÁ NHÂN</div>
              <div className="bk-privacy-actions">
                <button
                  type="button"
                  className="bk-mini-btn"
                  data-testid="btn-export-data"
                  onClick={handleExportData}
                >
                  <Download size={14} /> Sao lưu JSON
                </button>
                {!confirmReset ? (
                  <button type="button" className="bk-mini-btn" onClick={() => setConfirmReset(true)}>
                    <RotateCcw size={14} /> Đặt lại tiến độ
                  </button>
                ) : (
                  <div className="bk-confirm-row">
                    <span>Chọn mức xóa:</span>
                    <button
                      type="button"
                      className="bk-mini-btn is-danger"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                    >
                      Xóa tiến độ học
                    </button>
                    <button
                      type="button"
                      className="bk-mini-btn is-danger"
                      data-testid="btn-erase-all"
                      onClick={() => {
                        onEraseAllData();
                        setConfirmReset(false);
                      }}
                    >
                      <Trash2 size={13} /> Xóa sạch cả hồ sơ
                    </button>
                    <button type="button" className="bk-mini-btn" onClick={() => setConfirmReset(false)}>
                      Hủy
                    </button>
                  </div>
                )}
              </div>
              <p className="bk-privacy-note">
                Hồ sơ và tiến độ chỉ lưu cục bộ trên trình duyệt của bạn, không gửi ra máy chủ bên ngoài.
              </p>
            </div>

            <div className="bk-page-foot">
              <span>Trang viii</span>
              <span>Hồ sơ & Cài đặt</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
