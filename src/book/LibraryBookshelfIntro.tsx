import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Layers,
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
import { MagneticButton, SpotlightSurface } from './LuxuryMotionFX';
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

interface InteractiveShelfVolumeProps {
  book: ShelfBookMeta;
  realmPrimary: string;
  isSelected: boolean;
  isPicking: boolean;
  isDimmed: boolean;
  doneLessons: number;
  dueCards: number;
  onClickBook: () => void;
}

function InteractiveShelfVolume({
  book,
  realmPrimary,
  isSelected,
  isPicking,
  isDimmed,
  doneLessons,
  dueCards,
  onClickBook,
}: InteractiveShelfVolumeProps) {
  return (
    <div className="lib-volume-slot" role="listitem">
      <button
        type="button"
        data-testid={`shelf-book-${book.id}`}
        className={`lib-hardcover is-live ${isSelected ? 'is-selected' : ''} ${isPicking ? 'is-picking' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
        style={{ ['--book-aura' as string]: realmPrimary } as CSSProperties}
        onMouseEnter={() => playPageFlipSound('hover')}
        onClick={onClickBook}
        aria-pressed={isSelected}
      >
        <span className="lib-hc-spine" style={{ background: book.spineColor }} aria-hidden="true">
          <span className="lib-hc-rib" />
          <span className="lib-hc-rib" />
          <span className="lib-hc-rib" />
          <span className="lib-hc-rib" />
        </span>
        <span className="lib-hc-front">
          <img
            src={book.coverImg}
            alt=""
            width={300}
            height={400}
            decoding="async"
            className="lib-hc-art"
            draggable={false}
          />
          <span className="lib-hc-scrim" aria-hidden="true" />
          <span className="lib-hc-safe">
            <span className="lib-hc-badge" data-live="true">
              {dueCards > 0 ? `${dueCards} thẻ ôn` : doneLessons > 0 ? `${doneLessons} bài` : book.editionTag}
            </span>
            <span className="lib-hc-cartouche">
              <span className="lib-hc-vol" style={{ color: book.foilColor }}>
                {book.volumeLabel}
              </span>
              <strong className="lib-hc-lang">{book.titleVi}</strong>
            </span>
          </span>
        </span>
        <span className="lib-hc-pages" aria-hidden="true" />
      </button>
    </div>
  );
}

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

  const totalLibraryWords = FOREST_LANGUAGES.reduce((s, l) => s + l.wordCountHint, 0);
  const totalUserLessons = Object.values(progressByLang).reduce((s, v) => s + v.lessons, 0);
  const totalUserXp = Object.values(progressByLang).reduce((s, v) => s + v.xp, 0);
  const totalDueCards = Object.values(progressByLang).reduce((s, v) => s + v.due, 0);

  const upperRow = SHELF_BOOKS.slice(0, 4);
  const lowerRow = SHELF_BOOKS.slice(4, 8);

  // Full keyboard navigation across the 2x4 collector shelf (Arrow keys + Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pickingLang) return;
      const idx = SHELF_BOOKS.findIndex((b) => b.id === selectedLang);
      if (idx < 0) return;
      let nextIdx = idx;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % SHELF_BOOKS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + SHELF_BOOKS.length) % SHELF_BOOKS.length;
      else if (e.key === 'ArrowDown') nextIdx = (idx + 4) % SHELF_BOOKS.length;
      else if (e.key === 'ArrowUp') nextIdx = (idx - 4 + SHELF_BOOKS.length) % SHELF_BOOKS.length;
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        handlePickVolume(selectedLang);
        return;
      } else {
        return;
      }
      e.preventDefault();
      playPageFlipSound('hover');
      const nextLang = SHELF_BOOKS[nextIdx].id;
      setSelectedLang(nextLang);
      onPrefetchBook?.(nextLang);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLang, pickingLang]);

  const handlePickVolume = (lang: LangId) => {
    if (pickingLang) return;
    setSelectedLang(lang);
    onPrefetchBook?.(lang);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !profile.portal3dEnabled) {
      onPickBook(lang);
      return;
    }
    setPickingLang(lang);
    window.setTimeout(() => onPickBook(lang), 440);
  };

  const handleBookClick = (lang: LangId) => {
    if (pickingLang) return;
    if (selectedLang !== lang) {
      playPageFlipSound('hover');
      setSelectedLang(lang);
      onPrefetchBook?.(lang);
      return;
    }
    handlePickVolume(lang);
  };

  const stageStyle = {
    ['--realm-primary' as string]: activeRealm.primaryHex,
    ['--realm-secondary' as string]: activeRealm.secondaryHex,
  } as CSSProperties;

  return (
    <main
      className={`lib-stage is-arcane ${pickingLang ? 'is-warping-portal' : ''}`}
      style={stageStyle}
      data-testid="library-intro"
      aria-label="Tủ Sách Mộc Thư — Thư viện xuyên không 8 thế giới ngôn ngữ"
    >
      <div className="lib-bg-photo" aria-hidden="true" />
      <div className="lib-bg-vignette" aria-hidden="true" />
      <div className="lib-realm-nebula" aria-hidden="true" />

      {profile.portal3dEnabled && (
        <Suspense fallback={null}>
          <ArcanePortalCanvas
            activeLang={activeBook.id}
            mode={profile.deskAmbiance}
            warping={pickingLang !== null}
          />
        </Suspense>
      )}

      {/* Golden Portal Warp Iris overlay during the 440ms Xuyên Không transition */}
      <div className={`lib-warp-iris ${pickingLang ? 'is-active' : ''}`} aria-hidden="true" />

      <div className="lib-layout">
        <header className="lib-topbar">
          <div className="lib-brand">
            <span className="lib-brand-mark" aria-hidden="true">書</span>
            <div>
              <strong>TỦ SÁCH MỘC THƯ</strong>
              <span>Thư viện xuyên không · 8 thế giới ngôn ngữ</span>
            </div>
          </div>

          <div className="lib-stat-pills">
            <span className="lib-stat-pill">
              <Compass size={13} /> 8 thế giới ngôn ngữ
            </span>
            <span className="lib-stat-pill">
              <Layers size={13} /> {totalLibraryWords.toLocaleString('vi-VN')} từ · 100% âm thanh
            </span>
            {totalDueCards > 0 && (
              <span className="lib-stat-pill is-gold">
                <Sparkles size={13} /> {totalDueCards} thẻ đến hạn ôn
              </span>
            )}
            {totalUserLessons > 0 && (
              <span className="lib-stat-pill is-gold">
                <Check size={13} /> {totalUserLessons} bài · {totalUserXp} XP
              </span>
            )}
            <button
              type="button"
              className={`lib-sound-btn ${profile.portal3dEnabled ? 'is-active-3d' : ''}`}
              data-testid="btn-toggle-portal3d"
              onClick={onTogglePortal3d}
              title={profile.portal3dEnabled ? 'Tắt cổng không gian 3D (chế độ siêu nhẹ)' : 'Bật cổng không gian 3D Three.js'}
              aria-label={profile.portal3dEnabled ? 'Tắt cổng không gian 3D' : 'Bật cổng không gian 3D'}
              aria-pressed={profile.portal3dEnabled}
            >
              <Orbit size={15} />
            </button>
            <button
              type="button"
              className="lib-sound-btn"
              data-testid="btn-toggle-ambiance"
              onClick={onToggleAmbiance}
              title={profile.deskAmbiance === 'evening' ? 'Đổi sang ánh nắng sớm thư phòng' : 'Đổi sang ánh đèn bàn tối ấm'}
              aria-label={profile.deskAmbiance === 'evening' ? 'Đổi sang ánh nắng sớm thư phòng' : 'Đổi sang ánh đèn bàn tối ấm'}
            >
              {profile.deskAmbiance === 'evening' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="lib-sound-btn"
              data-testid="btn-toggle-foley"
              onClick={onToggleFoley}
              title={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
              aria-label={profile.foleyEnabled ? 'Tắt tiếng lật giấy' : 'Bật tiếng lật giấy'}
            >
              {profile.foleyEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>
        </header>

        <div className="lib-hero-grid is-eight-books">
          <section className="lib-shelf-zone" aria-label="Kệ sách 8 ngôn ngữ chính thức">
            <div className="lib-headline">
              <div className="lib-kicker">
                <Sparkles size={13} /> {activeRealm.realmNameVi.toUpperCase()} · {activeRealm.realmTagVi.toUpperCase()}
              </div>
              <h1 className="lib-h1">Chạm một cuốn sách, xuyên không vào thế giới ngôn ngữ</h1>
            </div>

            <div className="lib-two-tier-case">
              {/* UPPER OAK SHELF: Trung · Anh · Anh Úc · Nhật */}
              <div className="lib-floating-shelf is-compact">
                <div className="lib-shelf-glow" aria-hidden="true" />
                <div className="lib-volumes-stage is-row4" role="list" aria-label="Kệ trên: Trung, Anh, Anh Úc, Nhật">
                  {upperRow.map((book) => (
                    <InteractiveShelfVolume
                      key={book.id}
                      book={book}
                      realmPrimary={(LANGUAGE_REALMS[book.id] ?? LANGUAGE_REALMS.zh).primaryHex}
                      isSelected={activeBook.id === book.id}
                      isPicking={pickingLang === book.id}
                      isDimmed={pickingLang !== null && pickingLang !== book.id}
                      doneLessons={progressByLang[book.id]?.lessons ?? 0}
                      dueCards={progressByLang[book.id]?.due ?? 0}
                      onClickBook={() => handleBookClick(book.id)}
                    />
                  ))}
                </div>
                <div className="lib-shelf-ledge" aria-hidden="true" />
              </div>

              {/* LOWER OAK SHELF: Hàn · Thái · Đức · Pháp */}
              <div className="lib-floating-shelf is-compact">
                <div className="lib-shelf-glow" aria-hidden="true" />
                <div className="lib-volumes-stage is-row4" role="list" aria-label="Kệ dưới: Hàn, Thái, Đức, Pháp">
                  {lowerRow.map((book) => (
                    <InteractiveShelfVolume
                      key={book.id}
                      book={book}
                      realmPrimary={(LANGUAGE_REALMS[book.id] ?? LANGUAGE_REALMS.zh).primaryHex}
                      isSelected={activeBook.id === book.id}
                      isPicking={pickingLang === book.id}
                      isDimmed={pickingLang !== null && pickingLang !== book.id}
                      doneLessons={progressByLang[book.id]?.lessons ?? 0}
                      dueCards={progressByLang[book.id]?.due ?? 0}
                      onClickBook={() => handleBookClick(book.id)}
                    />
                  ))}
                </div>
                <div className="lib-shelf-ledge" aria-hidden="true" />
              </div>
            </div>

            <SpotlightSurface variant="gold" className="lib-action-dock is-arcane-dock" data-testid="shelf-focus-card">
              <div className="lib-dock-info">
                <div className="lib-dock-title">
                  <strong>{activeBook.bookNameVi}</strong>
                  <span className="lib-dock-pill is-live">
                    {activeRealm.realmNameVi}
                  </span>
                  <span className="lib-dock-pill">
                    Nghe · Nói · Đọc · Viết
                  </span>
                </div>
                <p>
                  {activeSpec.subtitleVi} · {activeSpec.tiersVi.join(' → ')}.
                </p>
              </div>

              <MagneticButton
                type="button"
                className="lib-dock-cta is-portal-cta"
                data-testid="btn-take-book"
                disabled={pickingLang !== null}
                onClick={() => handlePickVolume(activeBook.id)}
              >
                <BookOpen size={17} />
                <span>
                  {pickingLang ? 'Đang mở cổng xuyên không...' : `Xuyên không vào ${activeBook.titleVi}`}
                </span>
                <ArrowRight size={17} />
              </MagneticButton>
            </SpotlightSurface>
          </section>

          <div className="lib-photo-window" aria-hidden="true" />
        </div>
      </div>
    </main>
  );
}
