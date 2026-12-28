import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, Clock, Moon, Orbit, Sun, Volume2, VolumeX } from 'lucide-react';
import { type LangId } from '../core/types';
import type { LearnerProfile } from '../core/profileStore';
import { playPageFlipSound } from '../core/pageSound';
import { withBase } from '../core/assetUrl';
import { LANGUAGE_REGISTRY } from '../core/languageRegistry';
import { ANTIQUE_ARCHIVE, ANTIQUE_ARTWORK, AntiqueSeam, AntiqueSpineDecor, fallbackArtwork, showArtwork, type AntiqueBinding } from './antiqueArtwork';
import { touchDragIntent, nearestReadableTouchYaw } from './shelfTouchGesture';
import './mocThuExperience.css';

export interface ShelfBookMeta {
  id: LangId;
  volumeLabel: string;
  scriptBadge: string;
  titleVi: string;
  bookNameVi: string;
  shortSubtitleVi: string;
  editionTag: string;
  coverImg: string;
  legacyCoverImg: string;
  backImg: string;
  rearImg: string;
  spineImg: string;
  thumbImg: string;
  titleLabel: string;
  lore: string;
  binding: AntiqueBinding;
  cord: string;
  titleInk: string;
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
  coverImg: withBase(ANTIQUE_ARTWORK[l.id].front),
  legacyCoverImg: withBase(l.coverImg),
  backImg: withBase(ANTIQUE_ARTWORK[l.id].back),
  rearImg: withBase(ANTIQUE_ARTWORK[l.id].rear),
  spineImg: withBase(ANTIQUE_ARTWORK[l.id].spine),
  thumbImg: withBase(ANTIQUE_ARTWORK[l.id].thumb),
  titleLabel: ANTIQUE_ARTWORK[l.id].titleLabel,
  lore: ANTIQUE_ARTWORK[l.id].lore,
  binding: ANTIQUE_ARTWORK[l.id].binding,
  cord: ANTIQUE_ARTWORK[l.id].cord,
  titleInk: ANTIQUE_ARTWORK[l.id].titleInk,
  spineColor: ANTIQUE_ARTWORK[l.id].color,
  boardGradient: l.boardGradient,
  foilColor: l.foilColor,
  accentHex: l.accentHex,
  live: l.status === 'live',
}));
const descriptions: Record<LangId, string> = {
  zh: 'Từ nét chữ đầu tiên đến đọc hiểu ngữ cảnh, khám phá cấu trúc chữ Hán và liên kết các tầng kiến thức.',
  en: 'Xây từ gốc, phát âm và cụm từ để chuyển kiến thức thành những cuộc đối thoại tự nhiên.',
  'en-AU': 'Khám phá cách diễn đạt và sắc thái tiếng Anh trong nhịp sống thường ngày của người Úc.',
  ja: 'Đi từng bước từ Kana đến Kanji, học cách đọc và dùng từ qua những ngữ cảnh cụ thể.',
  ko: 'Bắt đầu với hệ chữ Hangul, kết nối cách phát âm, gốc từ và những mẫu câu giao tiếp.',
  th: 'Khám phá chữ viết và năm thanh điệu, luyện nghe, phát âm và giao tiếp theo ngữ cảnh.',
  de: 'Học từ gốc, cách ghép từ, giống danh từ và cấu trúc cho những tình huống đời thường.',
  fr: 'Làm quen với âm và nhịp câu, xây vốn từ và lưu giữ những mẫu diễn đạt trong cuộc sống.',
};

interface LibraryBookshelfIntroProps {
  profile: LearnerProfile;
  progressByLang: Record<LangId, { lessons: number; xp: number; due: number; validated: boolean }>;
  onToggleFoley: () => void;
  onTogglePortal3d: () => void;
  onToggleAmbiance: () => void;
  onPrefetchBook?: (lang: LangId) => void;
  onPickBook: (lang: LangId) => void;
}

export function LibraryBookshelfIntro({
  profile, progressByLang, onToggleFoley, onTogglePortal3d, onToggleAmbiance,
  onPrefetchBook, onPickBook,
}: LibraryBookshelfIntroProps) {
  const [selectedLang, setSelectedLang] = useState<LangId>(profile.lang || 'zh');
  const [pickingLang, setPickingLang] = useState<LangId | null>(null);
  const [rearRequestedFor, setRearRequestedFor] = useState<LangId | null>(null);
  const [rotation, setRotation] = useState({ yaw: -24, pitch: 5 });
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean; touch: boolean } | null>(null);
  const dragEndedAt = useRef(0);
  const touchIntent = useRef<{ id: number; key: string; x: number; y: number; moved?: boolean } | null>(null);
  const bookDoubleTouch = useRef(new Map<string, { id: number; until: number }>());
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  const timer = useRef<number | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    media.addEventListener?.('change', change);
    return () => {
      media.removeEventListener?.('change', change);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);
  const saveData = typeof navigator !== 'undefined' && Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const dimensional = profile.portal3dEnabled && !reduced && !saveData;
  const activeBook = SHELF_BOOKS.find((b) => b.id === (pickingLang ?? selectedLang)) ?? SHELF_BOOKS[0];
  // The selected board is the material texture for front and back. Ask for the
  // separate illustrated exterior rear only when the reader starts turning
  // toward it (well before the 90° edge); keep it mounted for this selection.
  const yawFromFront = Math.abs(((rotation.yaw + 180) % 360 + 360) % 360 - 180);
  const showRearArtwork = dimensional && (rearRequestedFor === activeBook.id || yawFromFront >= 45);
  useEffect(() => {
    if (showRearArtwork && rearRequestedFor !== activeBook.id) setRearRequestedFor(activeBook.id);
  }, [showRearArtwork, rearRequestedFor, activeBook.id]);
  const rearFaceSrc = showRearArtwork ? activeBook.rearImg : activeBook.backImg;
  const activeMeta = LANGUAGE_REGISTRY.find((l) => l.id === activeBook.id) ?? LANGUAGE_REGISTRY[0];
  const activeStats = progressByLang[activeBook.id];
  const totalWords = LANGUAGE_REGISTRY.reduce((s, l) => s + l.wordCountHint, 0);
  const totalLessons = Object.values(progressByLang).reduce((s, v) => s + (v.validated?v.lessons:0), 0);
  const totalDue = Object.values(progressByLang).reduce((s, v) => s + v.due, 0);
  const activeIndex = SHELF_BOOKS.indexOf(activeBook);

  const openBook = (lang: LangId) => {
    if (busy.current) return;
    busy.current = true;
    setSelectedLang(lang);
    onPrefetchBook?.(lang);
    playPageFlipSound('pick');
    if (!dimensional) { onPickBook(lang); return; }
    setPickingLang(lang);
    // The explicit Open action and deliberate double-click share one transition.
    timer.current = window.setTimeout(() => onPickBook(lang), 320);
  };
  const resetRotation = () => setRotation((v) => ({ yaw: Math.round((v.yaw + 24) / 360) * 360 - 24, pitch: 5 }));
  const preview = (lang: LangId) => {
    if (busy.current) return;
    if (lang === selectedLang) { resetRotation(); return; }
    setRearRequestedFor(null);
    setSelectedLang(lang);
    setRotation({ yaw: -24, pitch: 5 });
    playPageFlipSound('select');
  };
  const dragStart = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dimensional || busy.current || e.button !== 0 || e.isPrimary === false || drag.current) return;
    const touch = e.pointerType === 'touch';
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ...rotation, moved: false, touch };
    // Touch begins without explicit capture: vertical scrolling stays native.
    // Mouse retains free rotation and its existing immediate capture.
    if (!touch) e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const dragMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!dimensional || busy.current || !d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.touch) {
      if (!d.moved) {
        const intent = touchDragIntent(dx, dy);
        if (intent === 'vertical') { drag.current = null; dragEndedAt.current = Date.now(); return; }
        if (intent !== 'horizontal') return;
        d.moved = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }
      // A phone swipe must not tilt the book out of its readable geometry.
      setIsDragging(true);
      setRotation({ yaw: d.yaw + dx * .75, pitch: 5 });
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      d.moved = true;
      setIsDragging(true);
      setRotation({ yaw: d.yaw + dx * 0.75, pitch: Math.max(-32, Math.min(32, d.pitch - dy * .35)) });
    }
  };
  const dragStop = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const d = drag.current;
    if (d.moved) dragEndedAt.current = Date.now();
    drag.current = null;
    setIsDragging(false);
    // Do not leave a touch user facing only a narrow edge; show the nearest
    // readable outer cover. Desktop free rotation is deliberately unchanged.
    if (d.touch && d.moved) setRotation(v => ({ yaw: nearestReadableTouchYaw(v.yaw), pitch: 5 }));
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const beginTouch = (e: ReactPointerEvent<HTMLButtonElement>, key: string) => {
    if (e.pointerType === 'touch' && e.isPrimary !== false) touchIntent.current = { id: e.pointerId, key, x: e.clientX, y: e.clientY };
  };
  const moveTouch = (e: ReactPointerEvent<HTMLButtonElement>, key: string) => {
    const d = touchIntent.current;
    if (d?.id === e.pointerId && d.key === key &&
        Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) >= 12) d.moved = true;
  };
  const endTouch = (e: ReactPointerEvent<HTMLButtonElement>, key: string, action: () => void) => {
    const d = touchIntent.current;
    if (!d || d.id !== e.pointerId || d.key !== key) return;
    touchIntent.current = null;
    if (e.pointerType === 'touch' && e.isPrimary !== false && !d.moved &&
        Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 12) action();
  };
  const cancelTouch = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (touchIntent.current?.id === e.pointerId) touchIntent.current = null;
  };
  // Native mobile compatibility events can report detail=2/dblclick after
  // only one touch. Mobile selection never opens; use the explicit Open CTA.
  // Keep genuine mouse/pen double-clicks and keyboard/AT activation.
  const markBookPointer = (e: ReactPointerEvent<HTMLButtonElement>, key: string, start: boolean) => {
    if (e.isPrimary === false) return;
    if (start) {
      if (e.pointerType === 'touch') bookDoubleTouch.current.set(key, { id: e.pointerId, until: Date.now() + 1000 });
      else if (e.pointerType === 'mouse' || e.pointerType === 'pen') bookDoubleTouch.current.delete(key);
    } else if (e.pointerType === 'touch' && bookDoubleTouch.current.get(key)?.id === e.pointerId) {
      bookDoubleTouch.current.set(key, { id: e.pointerId, until: Date.now() + 1000 });
    }
  };
  const acceptsBookDoubleClick = (e: ReactMouseEvent<HTMLButtonElement>, key: string) => {
    const native = e.nativeEvent as MouseEvent & { pointerType?: string; sourceCapabilities?: { firesTouchEvents?: boolean } };
    if (native.pointerType === 'touch' || native.sourceCapabilities?.firesTouchEvents === true) return false;
    if (native.pointerType === 'mouse' || native.pointerType === 'pen' || native.sourceCapabilities?.firesTouchEvents === false) return true;
    // Older engines omit event provenance; fence only the matching control's
    // recent primary touch. A new physical mouse/pen pointerdown clears it.
    return Date.now() > (bookDoubleTouch.current.get(key)?.until ?? 0);
  };
  // A valid pointer tap has already selected/recentered the edition or opened
  // the CTA. Do not replay a canceled/moved touch as a compatibility click.
  // Engines without PointerEvents still have their native click fallback.
  const acceptsBookSingleClick = (e: ReactMouseEvent<HTMLButtonElement>, key: string) => {
    if (e.detail === 0) return true;
    const native = e.nativeEvent as MouseEvent & { pointerType?: string; sourceCapabilities?: { firesTouchEvents?: boolean } };
    if (native.pointerType === 'touch' || native.sourceCapabilities?.firesTouchEvents === true) return !bookDoubleTouch.current.has(key);
    return acceptsBookDoubleClick(e, key);
  };
  const rotate = (delta: number) => setRotation((v) => ({ ...v, yaw: v.yaw + delta }));
  const cta = activeStats?.due
    ? `Ôn ${activeStats.due} thẻ · ${activeBook.titleVi}`
    : activeStats?.lessons
      ? `Đọc tiếp ${activeBook.titleVi}`
      : `Mở sách ${activeBook.titleVi}`;

  return (
    <main className={`mt-library mt-antique-library ${dimensional ? 'is-dimensional' : 'is-flat'} ${pickingLang ? 'is-opening' : ''}`}
      data-testid="library-intro" aria-label="Tủ Sách Mộc Thư – Bộ sưu tập ngôn ngữ"
      style={{ '--mt-book-color': activeBook.spineColor, '--mt-book-foil': activeBook.foilColor, '--mt-antique-cord': activeBook.cord, '--mt-antique-ink': activeBook.titleInk, '--mt-antique-board': `url("${activeBook.backImg}")`, '--mt-antique-archive': `url("${withBase(ANTIQUE_ARCHIVE)}")` } as CSSProperties}>
      <div className="mt-shell">
        <header className="mt-header">
          <div className="mt-wordmark">
            <span className="mt-mark" aria-hidden="true"><BookOpen size={23} strokeWidth={1.6} /></span>
            <div><strong>Mộc Thư<span>.</span></strong><small>TÀNG THƯ CÁC</small></div>
          </div>
          <a className="mt-header-nav" href="#mt-collection">Bộ sưu tập <ArrowDown size={13}/></a>
          <div className="mt-header-tools">
            {totalDue > 0 && <span className="mt-personal"><Clock size={14}/> {totalDue} thẻ ôn</span>}
            {totalLessons > 0 && <span className="mt-personal"><Check size={14}/> {totalLessons} bài</span>}
            <button className="mt-tool" type="button" data-testid="btn-toggle-portal3d" onClick={onTogglePortal3d}
              aria-label={profile.portal3dEnabled ? 'Tắt hiệu ứng sách 3D' : 'Bật hiệu ứng sách 3D'} aria-pressed={profile.portal3dEnabled} title="Hiệu ứng sách 3D"><Orbit size={18}/></button>
            <button className="mt-tool" type="button" data-testid="btn-toggle-ambiance" onClick={onToggleAmbiance}
              aria-label={profile.deskAmbiance === 'evening' ? 'Ánh sáng ban ngày' : 'Ánh sáng ban đêm'} aria-pressed={profile.deskAmbiance === 'morning'} title="Đổi ánh sáng">
              {profile.deskAmbiance === 'evening' ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
            <button className="mt-tool" type="button" data-testid="btn-toggle-foley" onClick={onToggleFoley} aria-label={profile.foleyEnabled ? 'Tắt âm thanh lật giấy' : 'Bật âm thanh lật giấy'} aria-pressed={profile.foleyEnabled} title="Âm thanh lật giấy">
              {profile.foleyEnabled ? <Volume2 size={18}/> : <VolumeX size={18}/>}
            </button>
          </div>
        </header>

        {/* The mobile library must allow entry to every book without a swipe,
            a 3D gesture, or a scroll to the collection below the showcase. */}
        <nav className="mt-quick-shelf" aria-label="Mở trực tiếp một trong tám sách" data-testid="mobile-quick-shelf">
          <h2>Chọn sách ngôn ngữ <small>8 ấn bản</small></h2>
          <div className="mt-quick-books">
            {SHELF_BOOKS.map(book => (
              <button key={book.id} type="button" data-testid={`mobile-open-${book.id}`}
                className="mt-quick-book" disabled={Boolean(pickingLang)}
                onClick={() => openBook(book.id)} aria-label={`Mở sách ${book.titleVi}`}>
                <span className="mt-quick-cover" aria-hidden="true"
                  style={{ backgroundImage: `url("${book.thumbImg}")`, backgroundColor: book.spineColor }}/>
                <span>{book.titleVi}</span>
              </button>
            ))}
          </div>
        </nav>

        <section className="mt-hero" aria-label="Quyển sách nổi bật">
          <div className={`mt-showcase ${isDragging ? "is-dragging" : ""}`}>
            <span className="mt-showcase-number" aria-hidden="true">TẬP {String(activeIndex + 1).padStart(2, '0')}</span>
            <div className="mt-antique-plinth" aria-hidden="true"/>
            <button className="mt-tome" type="button" data-binding={activeBook.binding} data-testid={dimensional ? 'hero-tome-btn' : 'fallback-tome-btn'}
              disabled={Boolean(pickingLang)}
              onClick={(e) => { if (e.detail === 0) openBook(activeBook.id); }}
              onDoubleClick={(e) => { if (acceptsBookDoubleClick(e, 'hero') && Date.now() - dragEndedAt.current > 350) openBook(activeBook.id); }}
              onPointerDown={(e) => {markBookPointer(e, 'hero', true); dragStart(e);}} onPointerMove={dragMove}
              onPointerUp={(e) => {markBookPointer(e, 'hero', false); dragStop(e);}}
              onPointerCancel={(e) => {markBookPointer(e, 'hero', false); dragStop(e);}}
              onLostPointerCapture={(e) => {if (e.target !== e.currentTarget) return; markBookPointer(e, 'hero', false); dragStop(e);}}
              onKeyDown={(e) => {
                if (!dimensional) return;
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); rotate(e.key === 'ArrowRight' ? 25 : -25); }
                else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setRotation((v) => ({ ...v, pitch: Math.max(-32, Math.min(32, v.pitch + (e.key === 'ArrowDown' ? 5 : -5))) })); }
                else if (e.key === 'Home') { e.preventDefault(); resetRotation(); }
              }}
              aria-label={`Xem bìa sách ${activeBook.titleVi}. ${dimensional ? 'Kéo hoặc phím mũi tên để xoay; Home về mặt trước. Chạm lại sách đang chọn để về mặt trước. ' : ''}Nhấp đúp bằng chuột, dùng Enter hoặc Space, hoặc nút Mở sách để đọc.`}
              style={{ '--mt-yaw': `${rotation.yaw}deg`, '--mt-pitch': `${rotation.pitch}deg` } as CSSProperties}>
              <span className="mt-tome-shadow" aria-hidden="true"/>
              <span className="mt-tome-model" data-binding={activeBook.binding} aria-hidden="true">
                <span className="mt-tome-back"><img src={rearFaceSrc} alt="" width={720} height={960} draggable={false} onLoad={showArtwork}
                  onError={(e) => {
                    const image = e.currentTarget;
                    if (image.getAttribute('src') === activeBook.rearImg) image.src = activeBook.backImg;
                    else fallbackArtwork(e, activeBook.legacyCoverImg.replace('.jpg', '-back.jpg'));
                  }}/><AntiqueSeam/></span><span className="mt-tome-pages"/>
                <span className="mt-tome-top"/><span className="mt-tome-bottom"/><span className="mt-tome-spine"><img src={activeBook.spineImg} alt="" width={280} height={153} draggable={false} onLoad={showArtwork} onError={(e) => fallbackArtwork(e, activeBook.legacyCoverImg.replace('.jpg', '-spine.jpg'))}/><AntiqueSpineDecor title={activeBook.titleLabel}/></span>
                <span className="mt-tome-first-page"><BookOpen size={24} strokeWidth={1}/><small>MỘC THƯ · EX LIBRIS</small><strong>{activeBook.titleVi}</strong><span>Trang đầu tiên</span></span>
                <span className="mt-tome-hinge">
                  <span className="mt-tome-front"><AntiqueSeam/><span className="mt-antique-title">{activeBook.titleLabel}</span><span className="mt-antique-plate"><img key={activeBook.id} src={activeBook.coverImg} alt="" width={720} height={960} draggable={false} onLoad={showArtwork} onError={(e) => fallbackArtwork(e, activeBook.legacyCoverImg)}/></span><span className="mt-antique-series">MỘC THƯ · {String(activeIndex + 1).padStart(2, '0')}</span></span>
                  <span className="mt-tome-inside"><span>MỘC THƯ</span></span>
                </span>
              </span>
            </button>
            <div className="mt-stage-caption">
              <span>{dimensional ? 'Kéo để xoay · chọn Mở sách' : 'Chọn Mở sách'}</span>
            </div>
          </div>
          <div className="mt-hero-copy" data-testid="shelf-focus-card">
            <div className="mt-overline"><span/> TÀNG THƯ CÁC · CỔ THƯ BÍ NGỮ</div>
            <h1>{activeBook.bookNameVi}<span>.</span></h1>
            <p className="mt-intro">Tám ngôn ngữ, một thư viện để đọc, nghe, luyện tập và tiến bộ từng ngày.</p>
            <div className="mt-antique-lore"><span>CẢM HỨNG HUYỀN TÍCH</span><strong>{activeBook.lore}</strong></div>
            <div className="mt-feature" id="mt-feature">
              <div className="mt-feature-label"><span>ẤN BẢN ĐANG CHỌN</span><span>{String(activeIndex + 1).padStart(2, '0')} / 08</span></div>
              <h2>{activeBook.titleVi}</h2>
              <p>{descriptions[activeBook.id]}</p>
              <dl className="mt-hero-stats">
                <div><dt>Mục từ</dt><dd>{activeMeta.wordCountHint.toLocaleString('vi-VN')}</dd></div>
                <div><dt>Bài học</dt><dd>{activeMeta.lessonCountHint.toLocaleString('vi-VN')}</dd></div>
                <div><dt>Khung tham khảo</dt><dd title="Tham khảo, không phải chương trình hay chứng chỉ chính thức">{activeMeta.examSystemLabel}</dd></div>
              </dl>
            </div>
            <button type="button" className="mt-primary" data-testid="btn-take-book" disabled={Boolean(pickingLang)} onPointerDown={(e) => {markBookPointer(e, 'open', true); beginTouch(e, 'open');}} onPointerMove={(e) => moveTouch(e, 'open')} onPointerUp={(e) => {markBookPointer(e, 'open', false); endTouch(e, 'open', () => openBook(activeBook.id));}} onPointerCancel={(e) => {markBookPointer(e, 'open', false); cancelTouch(e);}} onLostPointerCapture={(e) => {markBookPointer(e, 'open', false); cancelTouch(e);}} onClick={(e) => {if(acceptsBookSingleClick(e, 'open')) openBook(activeBook.id);}} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(activeBook.id); } }}>
              <BookOpen size={17}/><span>{pickingLang ? 'Đang mở sách…' : cta}</span><ArrowRight size={19}/>
            </button>
          </div>
        </section>

        <section id="mt-collection" className="mt-collection" aria-labelledby="mt-collection-title">
          <div className="mt-collection-head">
            <div><div className="mt-overline"><span/> MỘC THƯ · ẤN BẢN 01–08</div><h2 id="mt-collection-title">Tủ sách của bạn<span>.</span></h2></div>
            <p>{SHELF_BOOKS.length} ngôn ngữ · {totalWords.toLocaleString('vi-VN')} mục từ<br/><small>Nhấp hoặc chạm để chọn · nhấp đúp bằng chuột để mở.</small></p>
          </div>
          <nav className="mt-books" aria-label="Chọn quyển sách ngôn ngữ">
            {SHELF_BOOKS.map((book, index) => {
              const stats = progressByLang[book.id];
              const featured = activeBook.id === book.id;
              const details = stats?.due ? `${stats.due} thẻ ôn` : stats?.lessons ? `${stats.lessons} bài ${stats.validated?"đã xác thực":"đã ghi nhận"}` : book.editionTag;
              return <button key={book.id} className={`mt-shelf-card ${featured ? 'is-featured' : ''}`} type="button"
                data-testid={`shelf-book-${book.id}`} disabled={Boolean(pickingLang)} onClick={(e) => {if(acceptsBookSingleClick(e, book.id)) preview(book.id);}}
                onPointerDown={(e) => {markBookPointer(e, book.id, true); beginTouch(e, book.id);}}
                onPointerMove={(e) => moveTouch(e, book.id)}
                onPointerUp={(e) => {markBookPointer(e, book.id, false); endTouch(e, book.id, () => preview(book.id));}}
                onPointerCancel={(e) => {markBookPointer(e, book.id, false); cancelTouch(e);}}
                onLostPointerCapture={(e) => {markBookPointer(e, book.id, false); cancelTouch(e);}}
                onDoubleClick={(e) => {if(acceptsBookDoubleClick(e, book.id)) openBook(book.id);}} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); preview(book.id); } }}
                aria-pressed={featured} aria-label={`Chọn xem sách ${book.titleVi} – ${details}. Nhấp đúp bằng chuột hoặc dùng nút Mở sách để đọc.`}
                style={{ '--mt-volume-color': book.spineColor } as CSSProperties}>
                <span className="mt-card-top"><span>{String(index + 1).padStart(2, '0')}</span><ArrowUpRight size={14}/></span>
                <span className="mt-mini-book">
                  <span className="mt-mini-spine" aria-hidden="true"><span>{book.titleLabel}</span></span>
                  <img src={book.thumbImg} alt="" width={240} height={320} draggable={false} decoding="async" onLoad={showArtwork} onError={(e) => fallbackArtwork(e, book.legacyCoverImg)}/>
                  <span className="mt-mini-pages" aria-hidden="true"/>
                  {stats?.lessons > 0 && <span className={`sanctum-mini-ribbon ${stats.due > 0 ? 'has-due' : ''}`} aria-hidden="true"/>}
                </span>
                <span className="mt-card-label"><strong>{book.titleVi}</strong><small>{details}</small></span>
              </button>
            })}
          </nav>
        </section>
        <footer className="mt-footer"><span>MỘC THƯ · NƠI MỖI HÀNH TRÌNH BẮT ĐẦU BẰNG MỘT TRANG SÁCH</span><span>08 ẤN BẢN / 01 THƯ VIỆN</span></footer>
      </div>
    </main>
  );
}
