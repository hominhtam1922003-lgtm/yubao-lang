import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Moon,
  Orbit,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FOREST_LANGUAGES, type CompiledCorpus, type LangId } from '../core/types';
import type { LearnerProfile } from '../core/profileStore';
import { playPageFlipSound } from '../core/pageSound';
import { MagneticButton } from './LuxuryMotionFX';
import { withBase } from '../core/assetUrl';
import { LANGUAGE_REGISTRY } from '../core/languageRegistry';
import { LANGUAGE_REALMS } from './realmSpecs';

const ArcanePortalCanvas = lazy(() => import('./ArcanePortalCanvas'));

export interface ShelfBookMeta {
  id: LangId;
  volumeLabel: string;
  scriptBadge: string;
  titleVi: string;
  bookNameVi: string;
  shortSubtitleVi: string;
  editionTag: string;
  coverImg: string;
  spineColor: string;
  boardGradient: string;
  foilColor: string;
  accentHex: string;
  live: boolean;
}

export const SHELF_BOOKS: readonly ShelfBookMeta[] = LANGUAGE_REGISTRY.map((l) => ({
  id: l.id,
  volumeLabel: l.volumeLabel,
  scriptBadge: l.scriptBadge,
  titleVi: l.nameVi,
  bookNameVi: l.bookNameVi,
  shortSubtitleVi: l.shortSubtitleVi,
  editionTag: l.editionTag,
  coverImg: withBase(l.coverImg),
  spineColor: l.spineColor,
  boardGradient: l.boardGradient,
  foilColor: l.foilColor,
  accentHex: l.accentHex,
  live: l.status === 'live',
}));

interface LibraryBookshelfIntroProps {
  corpus: CompiledCorpus;
  profile: LearnerProfile;
  progressByLang: Record<LangId, { lessons: number; xp: number; due: number }>;
  onToggleFoley: () => void;
  onTogglePortal3d: () => void;
  onToggleAmbiance: () => void;
  onPrefetchBook?: (lang: LangId) => void;
  onPickBook: (lang: LangId) => void;
}

export function LibraryBookshelfIntro({
  profile,
  progressByLang,
  onToggleFoley,
  onTogglePortal3d,
  onToggleAmbiance,
  onPrefetchBook,
  onPickBook,
}: LibraryBookshelfIntroProps) {
  const [selectedLang, setSelectedLang] = useState<LangId>(profile.lang || 'zh');
  const [pickingLang, setPickingLang] = useState<LangId | null>(null);

  const activeBook = SHELF_BOOKS.find((b) => b.id === (pickingLang ?? selectedLang)) ?? SHELF_BOOKS[0];
  const activeSpec = FOREST_LANGUAGES.find((l) => l.id === activeBook.id) ?? FOREST_LANGUAGES[0];
  const activeRealm = LANGUAGE_REALMS[activeBook.id] ?? LANGUAGE_REALMS.zh;
  const activeDesc = LANGUAGE_REGISTRY.find((l) => l.id === activeBook.id) ?? LANGUAGE_REGISTRY[0];

  const totalLibraryWords = FOREST_LANGUAGES.reduce((s, l) => s + l.wordCountHint, 0);
  const totalUserLessons = Object.values(progressByLang).reduce((s, v) => s + v.lessons, 0);
  const totalUserXp = Object.values(progressByLang).reduce((s, v) => s + v.xp, 0);
  const totalDueCards = Object.values(progressByLang).reduce((s, v) => s + v.due, 0);

  const handlePickVolume = (lang: LangId) => {
    if (pickingLang) return;
    setSelectedLang(lang);
    onPrefetchBook?.(lang);
    playPageFlipSound('pick');
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !profile.portal3dEnabled) {
      onPickBook(lang);
      return;
    }
    setPickingLang(lang);
    window.setTimeout(() => onPickBook(lang), 480);
  };

  const handleRailClick = (lang: LangId) => {
    if (pickingLang) return;
    if (selectedLang !== lang) {
      playPageFlipSound('hover');
      setSelectedLang(lang);
      onPrefetchBook?.(lang);
      return;
    }
    handlePickVolume(lang);
  };

  // Smooth horizontal keyboard navigation across all 8 volumes + Enter to open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pickingLang) return;
      const idx = SHELF_BOOKS.findIndex((b) => b.id === selectedLang);
      if (idx < 0) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        playPageFlipSound('hover');
        const nextLang = SHELF_BOOKS[(idx + 1) % SHELF_BOOKS.length].id;
        setSelectedLang(nextLang);
        onPrefetchBook?.(nextLang);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        playPageFlipSound('hover');
        const nextLang = SHELF_BOOKS[(idx - 1 + SHELF_BOOKS.length) % SHELF_BOOKS.length].id;
        setSelectedLang(nextLang);
        onPrefetchBook?.(nextLang);
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        handlePickVolume(selectedLang);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLang, pickingLang]);

  const stageStyle = {
    ['--realm-primary' as string]: activeRealm.primaryHex,
    ['--realm-secondary' as string]: activeRealm.secondaryHex,
    ['--book-spine' as string]: activeBook.spineColor,
  } as CSSProperties;

  return (
    <main
      className={`sanctum-stage ${pickingLang ? 'is-diving' : ''}`}
      style={stageStyle}
      data-testid="library-intro"
      aria-label="Tủ Sách Mộc Thư — Bộ sưu tập 8 quyển sách học ngôn ngữ"
    >
      {/* Unified luxury architectural chamber atmosphere (zero colliding stock photo or neon circles) */}
      <div className="sanctum-backdrop" aria-hidden="true" />
      <div className="sanctum-ambient-glow" aria-hidden="true" />

      {/* Full-viewport interactive Three.js PBR 3D Hardcover Tome + Antique Brass Orrery */}
      {profile.portal3dEnabled && (
        <Suspense fallback={null}>
          <ArcanePortalCanvas
            activeLang={activeBook.id}
            mode={profile.deskAmbiance}
            warping={pickingLang !== null}
            onClickHeroBook={() => handlePickVolume(activeBook.id)}
          />
        </Suspense>
      )}

      {/* Subtle warm golden veil as the 3D cover swings open */}
      <div className={`sanctum-dive-veil ${pickingLang ? 'is-active' : ''}`} aria-hidden="true" />

      <div className="sanctum-shell">
        {/* TOP BAR — quiet, minimal, wide breathing space */}
        <header className="sanctum-topbar">
          <div className="sanctum-brand">
            <span className="sanctum-seal" aria-hidden="true">書</span>
            <div className="sanctum-brand-copy">
              <strong>TỦ SÁCH MỘC THƯ</strong>
              <span>Thư viện 8 ngôn ngữ bản xứ</span>
            </div>
          </div>

          <div className="sanctum-controls">
            <span className="sanctum-meta-chip">
              8 tập sách · {totalLibraryWords.toLocaleString('vi-VN')} từ
            </span>
            {totalDueCards > 0 && (
              <span className="sanctum-meta-chip is-accent">
                <Sparkles size={12} /> {totalDueCards} thẻ ôn
              </span>
            )}
            {totalUserLessons > 0 && (
              <span className="sanctum-meta-chip is-accent">
                <Check size={12} /> {totalUserLessons} bài · {totalUserXp} XP
              </span>
            )}
            <button
              type="button"
              className={`sanctum-icon-btn ${profile.portal3dEnabled ? 'is-on' : ''}`}
              data-testid="btn-toggle-portal3d"
              onClick={onTogglePortal3d}
              title={profile.portal3dEnabled ? 'Chuyển sang sách 2D tối giản' : 'Bật sách 3D tương tác'}
              aria-label={profile.portal3dEnabled ? 'Chuyển sang sách 2D tối giản' : 'Bật sách 3D tương tác'}
              aria-pressed={profile.portal3dEnabled}
            >
              <Orbit size={15} />
            </button>
            <button
              type="button"
              className="sanctum-icon-btn"
              data-testid="btn-toggle-ambiance"
              onClick={onToggleAmbiance}
              title={profile.deskAmbiance === 'evening' ? 'Chuyển sang ánh sáng ban ngày' : 'Chuyển sang ánh đèn thư phòng'}
              aria-label={profile.deskAmbiance === 'evening' ? 'Chuyển sang ánh sáng ban ngày' : 'Chuyển sang ánh đèn thư phòng'}
            >
              {profile.deskAmbiance === 'evening' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="sanctum-icon-btn"
              data-testid="btn-toggle-foley"
              onClick={onToggleFoley}
              title={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
              aria-label={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
            >
              {profile.foleyEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>
        </header>

        {/* CENTER STAGE — Clean Editorial Left + Open 3D Tome Showcase Right */}
        <section className="sanctum-hero" aria-label="Giới thiệu quyển sách đang chọn">
          <div className="sanctum-editorial" data-testid="shelf-focus-card">
            <div className="sanctum-eyebrow">
              <span>{activeBook.volumeLabel}</span>
              <span className="sanctum-dot" aria-hidden="true" />
              <span>{activeRealm.realmNameVi}</span>
            </div>

            <h1 className="sanctum-title">{activeBook.bookNameVi}</h1>

            <p className="sanctum-desc">{activeRealm.poeticDescVi}</p>

            <dl className="sanctum-specs" aria-label="Thông số quyển sách">
              <div>
                <dt>Từ vựng bản xứ</dt>
                <dd>{activeSpec.wordCountHint.toLocaleString('vi-VN')}</dd>
              </div>
              <div>
                <dt>Trang bài học</dt>
                <dd>{activeDesc.lessonCountHint.toLocaleString('vi-VN')}</dd>
              </div>
              <div>
                <dt>Chuẩn đầu ra</dt>
                <dd>{activeDesc.examSystemLabel}</dd>
              </div>
            </dl>

            <div className="sanctum-cta-row">
              <MagneticButton
                type="button"
                className="sanctum-cta"
                data-testid="btn-take-book"
                disabled={pickingLang !== null}
                onClick={() => handlePickVolume(activeBook.id)}
              >
                <BookOpen size={17} />
                <span>
                  {pickingLang ? 'Đang mở trang sách...' : `Mở quyển ${activeBook.titleVi}`}
                </span>
                <ArrowRight size={17} />
              </MagneticButton>
            </div>

            <p className="sanctum-hint">
              {profile.portal3dEnabled
                ? 'Kéo quyển sách bên phải để xoay 3D · bấm vào sách hoặc chọn tập ở kệ dưới'
                : 'Chọn một trong 8 tập sách ở kệ dưới rồi bấm Mở quyển sách'}
            </p>
          </div>

          {/* Right Stage: transparent open window for the 3D WebGL Tome, OR crisp CSS 3D fallback when 3D is off */}
          <div className="sanctum-tome-window">
            {!profile.portal3dEnabled && (
              <button
                type="button"
                className="sanctum-fallback-tome"
                onClick={() => handlePickVolume(activeBook.id)}
                aria-label={`Mở quyển ${activeBook.bookNameVi}`}
              >
                <span className="sanctum-fb-spine" style={{ background: activeBook.spineColor }} aria-hidden="true" />
                <img
                  src={activeBook.coverImg}
                  alt={activeBook.bookNameVi}
                  width={360}
                  height={480}
                  className="sanctum-fb-cover"
                  draggable={false}
                />
                <span className="sanctum-fb-pages" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* BOTTOM MUSEUM GALLERY RAIL — All 8 real clothbound books cleanly lined up */}
        <nav className="sanctum-rail-wrap" aria-label="Chọn 1 trong 8 tập sách ngôn ngữ">
          <div className="sanctum-rail-line" aria-hidden="true" />
          <div className="sanctum-rail" role="list">
            {SHELF_BOOKS.map((book) => {
              const isSelected = activeBook.id === book.id;
              const stats = progressByLang[book.id];
              const subMeta =
                stats && stats.due > 0
                  ? `${stats.due} thẻ ôn`
                  : stats && stats.lessons > 0
                    ? `${stats.lessons} bài`
                    : book.editionTag;

              return (
                <div key={book.id} className="sanctum-rail-item" role="listitem">
                  <button
                    type="button"
                    data-testid={`shelf-book-${book.id}`}
                    className={`sanctum-mini-book ${isSelected ? 'is-selected' : ''}`}
                    onMouseEnter={() => playPageFlipSound('hover')}
                    onClick={() => handleRailClick(book.id)}
                    aria-pressed={isSelected}
                  >
                    <span className="sanctum-mini-vol">
                      <span
                        className="sanctum-mini-spine"
                        style={{ background: book.spineColor }}
                        aria-hidden="true"
                      />
                      <img
                        src={book.coverImg}
                        alt=""
                        width={120}
                        height={160}
                        decoding="async"
                        className="sanctum-mini-art"
                        draggable={false}
                      />
                      <span className="sanctum-mini-pages" aria-hidden="true" />
                    </span>
                    <span className="sanctum-mini-label">
                      <strong>{book.titleVi}</strong>
                      <small>{subMeta}</small>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </nav>
      </div>
    </main>
  );
}
