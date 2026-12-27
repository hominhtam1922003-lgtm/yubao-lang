import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, Clock, Moon, Orbit, RotateCcw, RotateCw, Sun, Volume2, VolumeX } from 'lucide-react';
import { type LangId } from '../core/types';
import type { LearnerProfile } from '../core/profileStore';
import { playPageFlipSound } from '../core/pageSound';
import { withBase } from '../core/assetUrl';
import { LANGUAGE_REGISTRY } from '../core/languageRegistry';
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
  const [rotation, setRotation] = useState({ yaw: -24, pitch: 5 });
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null);
  const dragEndedAt = useRef(0);
  const touchIntent = useRef<{ id: number; key: string; x: number; y: number; moved?: boolean } | null>(null);
  const rotationClickFence = useRef(new Map<string, number>());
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
  const preview = (lang: LangId) => {
    if (!busy.current && lang !== selectedLang) {
      setSelectedLang(lang);
      setRotation({ yaw: -24, pitch: 5 });
      playPageFlipSound('select');
    }
  };
  const dragStart = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dimensional || busy.current || e.button !== 0 || e.isPrimary === false || drag.current) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ...rotation, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const dragMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      d.moved = true;
      setIsDragging(true);
      setRotation({ yaw: d.yaw + dx * 0.75, pitch: Math.max(-32, Math.min(32, d.pitch - dy * .35)) });
    }
  };
  const dragStop = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    if (drag.current.moved) dragEndedAt.current = Date.now();
    drag.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const beginTouch = (e: ReactPointerEvent<HTMLButtonElement>, key: string) => {
    if (e.pointerType === 'touch' && e.isPrimary !== false) touchIntent.current = { id: e.pointerId, key, x: e.clientX, y: e.clientY };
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
  // Some touch engines suppress the compatibility click after a book drag.
  // Act on the verified primary tap itself, then fence the same touch's click.
  // Keyboard/AT activation (detail=0) and new physical mouse/pen input stay native.
  const rotationControl = (key: string, action: () => void) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.isPrimary === false) return;
      if (e.pointerType === 'touch') {
        rotationClickFence.current.set(key, Date.now() + 1000);
        beginTouch(e, key);
      } else rotationClickFence.current.delete(key);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const d = touchIntent.current;
      if (d?.id === e.pointerId && d.key === key &&
          Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) >= 12) d.moved = true;
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== 'touch' || e.isPrimary === false || touchIntent.current?.id !== e.pointerId || touchIntent.current.key !== key) return;
      rotationClickFence.current.set(key, Date.now() + 1000);
      endTouch(e, key, action);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (touchIntent.current?.id === e.pointerId && touchIntent.current.key === key) {
        rotationClickFence.current.set(key, Date.now() + 1000);
        cancelTouch(e);
      }
    },
    onLostPointerCapture: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (touchIntent.current?.id === e.pointerId && touchIntent.current.key === key) {
        rotationClickFence.current.set(key, Date.now() + 1000);
        cancelTouch(e);
      }
    },
    onClick: (e: ReactMouseEvent<HTMLButtonElement>) => {
      const native = e.nativeEvent as MouseEvent & { pointerType?: string; sourceCapabilities?: { firesTouchEvents?: boolean } };
      if (e.detail !== 0 && (native.pointerType === 'touch' || native.sourceCapabilities?.firesTouchEvents ||
          Date.now() <= (rotationClickFence.current.get(key) ?? 0))) return;
      action();
    },
  });
  const rotate = (delta: number) => setRotation((v) => ({ ...v, yaw: v.yaw + delta }));
  const cta = activeStats?.due
    ? `Ôn ${activeStats.due} thẻ · ${activeBook.titleVi}`
    : activeStats?.lessons
      ? `Đọc tiếp ${activeBook.titleVi}`
      : `Mở sách ${activeBook.titleVi}`;

  return (
    <main className={`mt-library ${dimensional ? 'is-dimensional' : 'is-flat'} ${pickingLang ? 'is-opening' : ''}`}
      data-testid="library-intro" aria-label="Tủ Sách Mộc Thư – Bộ sưu tập ngôn ngữ"
      style={{ '--mt-book-color': activeBook.spineColor, '--mt-book-foil': activeBook.foilColor } as CSSProperties}>
      <div className="mt-shell">
        <header className="mt-header">
          <div className="mt-wordmark">
            <span className="mt-mark" aria-hidden="true"><BookOpen size={23} strokeWidth={1.6} /></span>
            <div><strong>Mộc Thư<span>.</span></strong><small>THƯ VIỆN NGÔN NGỮ</small></div>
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

        <section className="mt-hero" aria-label="Quyển sách nổi bật">
          <div className="mt-hero-copy" data-testid="shelf-focus-card">
            <div className="mt-overline"><span/> MỘT CỔ THƯ · MUÔN THẾ GIỚI</div>
            <h1>{activeBook.bookNameVi}<span>.</span></h1>
            <p className="mt-intro">Tám ngôn ngữ, một thư viện để đọc, nghe, luyện tập và tiến bộ từng ngày.</p>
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
            <button type="button" className="mt-primary" data-testid="btn-take-book" disabled={Boolean(pickingLang)} onPointerDown={(e) => beginTouch(e, 'open')} onPointerUp={(e) => endTouch(e, 'open', () => openBook(activeBook.id))} onPointerCancel={cancelTouch} onClick={() => openBook(activeBook.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(activeBook.id); } }}>
              <BookOpen size={17}/><span>{pickingLang ? 'Đang mở sách…' : cta}</span><ArrowRight size={19}/>
            </button>
          </div>
          <div className={`mt-showcase ${isDragging ? "is-dragging" : ""}`} style={{ '--mt-hero-art': `url("${activeBook.coverImg}")` } as CSSProperties}>
            <span className="mt-showcase-number" aria-hidden="true">TẬP {String(activeIndex + 1).padStart(2, '0')}</span>
            <div className="mt-plate" aria-hidden="true"><i/><i/><i/></div>
            <span className="mt-stage-name" aria-hidden="true">{activeBook.scriptBadge}</span>
            <button className="mt-tome" type="button" data-testid={dimensional ? 'hero-tome-btn' : 'fallback-tome-btn'}
              disabled={Boolean(pickingLang)}
              onClick={(e) => { if (e.detail === 0) openBook(activeBook.id); }}
              onDoubleClick={(e) => { if (acceptsBookDoubleClick(e, 'hero') && Date.now() - dragEndedAt.current > 350) openBook(activeBook.id); }}
              onPointerDown={(e) => {markBookPointer(e, 'hero', true); dragStart(e);}} onPointerMove={dragMove}
              onPointerUp={(e) => {markBookPointer(e, 'hero', false); dragStop(e);}}
              onPointerCancel={(e) => {markBookPointer(e, 'hero', false); dragStop(e);}}
              onLostPointerCapture={(e) => {markBookPointer(e, 'hero', false); dragStop(e);}}
              onKeyDown={(e) => { if (dimensional && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); rotate(e.key === 'ArrowRight' ? 25 : -25); } }}
              aria-label={`Xem bìa sách ${activeBook.titleVi}. ${dimensional ? 'Kéo để xoay hoặc dùng phím mũi tên. ' : ''}Nhấp đúp bằng chuột, dùng Enter hoặc Space, hoặc nút Mở sách để đọc.`}
              style={{ '--mt-yaw': `${rotation.yaw}deg`, '--mt-pitch': `${rotation.pitch}deg` } as CSSProperties}>
              <span className="mt-tome-shadow" aria-hidden="true"/>
              <span className="mt-tome-model">
                <span className="mt-tome-back" aria-hidden="true"><img src={activeBook.coverImg.replace('.jpg', '-back.jpg')} alt="" draggable={false}/></span><span className="mt-tome-pages" aria-hidden="true"/>
                <span className="mt-tome-top" aria-hidden="true"/><span className="mt-tome-bottom" aria-hidden="true"/><span className="mt-tome-spine" aria-hidden="true"><img src={activeBook.coverImg.replace('.jpg', '-spine.jpg')} alt="" draggable={false}/></span>
                <span className="mt-tome-first-page" aria-hidden="true"><BookOpen size={24} strokeWidth={1}/><small>MỘC THƯ · EX LIBRIS</small><strong>{activeBook.titleVi}</strong><span>Trang đầu tiên</span></span>
                <span className="mt-tome-hinge">
                  <span className="mt-tome-front"><img key={activeBook.id} src={activeBook.coverImg} alt="" width={720} height={960} draggable={false}/></span>
                  <span className="mt-tome-inside" aria-hidden="true"><span>MỘC THƯ</span></span>
                </span>
              </span>
            </button>
            <div className="mt-stage-caption">
              <span>{dimensional ? 'KÉO ĐỂ XOAY · NHẤP ĐÚP ĐỂ MỞ' : 'NHẤP ĐÚP HOẶC CHỌN MỞ SÁCH'}</span>
              {dimensional && <div className="mt-rotate-tools">
                <button type="button" {...rotationControl('rotate-left', () => rotate(-35))} disabled={Boolean(pickingLang)} aria-label="Xoay sách sang trái" title="Xoay trái"><RotateCcw size={16}/></button>
                <button type="button" {...rotationControl('rotate-reset', () => setRotation((v) => ({ yaw: Math.round((v.yaw + 24) / 360) * 360 - 24, pitch: 5 })))} disabled={Boolean(pickingLang)} aria-label="Đưa sách về góc nhìn ban đầu" title="Góc ban đầu">↺</button>
                <button type="button" {...rotationControl('rotate-right', () => rotate(35))} disabled={Boolean(pickingLang)} aria-label="Xoay sách sang phải" title="Xoay phải"><RotateCw size={16}/></button>
              </div>}
            </div>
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
                data-testid={`shelf-book-${book.id}`} disabled={Boolean(pickingLang)} onClick={() => preview(book.id)}
                onPointerDown={(e) => {markBookPointer(e, book.id, true); beginTouch(e, book.id);}}
                onPointerUp={(e) => {markBookPointer(e, book.id, false); endTouch(e, book.id, () => preview(book.id));}}
                onPointerCancel={(e) => {markBookPointer(e, book.id, false); cancelTouch(e);}}
                onLostPointerCapture={(e) => {markBookPointer(e, book.id, false); cancelTouch(e);}}
                onDoubleClick={(e) => {if(acceptsBookDoubleClick(e, book.id)) openBook(book.id);}} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); preview(book.id); } }}
                aria-pressed={featured} aria-label={`Chọn xem sách ${book.titleVi} – ${details}. Nhấp đúp bằng chuột hoặc dùng nút Mở sách để đọc.`}
                style={{ '--mt-volume-color': book.spineColor } as CSSProperties}>
                <span className="mt-card-top"><span>{String(index + 1).padStart(2, '0')}</span><ArrowUpRight size={14}/></span>
                <span className="mt-mini-book">
                  <span className="mt-mini-spine" aria-hidden="true"/>
                  <img src={book.coverImg} alt="" width={720} height={960} draggable={false} decoding="async"/>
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
