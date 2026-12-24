import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Layers,
  LogIn,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
} from 'lucide-react';
import { FOREST_LANGUAGES, type CompiledCorpus } from '../core/types';
import {
  AGE_GROUPS,
  getAgeGroupSpec,
  type AgeGroup,
  type AuthMode,
  type LearnerProfile,
} from '../core/profileStore';
import {
  loginAccount,
  registerAccount,
  type AuthSessionState,
} from '../core/authClient';
import { SHELF_BOOKS } from './LibraryBookshelfIntro';
import { AmbientDustCanvas, MagneticButton, SpotlightSurface } from './LuxuryMotionFX';

interface BookCoverProps {
  corpus: CompiledCorpus;
  profile: LearnerProfile;
  authSession: AuthSessionState;
  completedCount: number;
  verifiedAtomsCount: number;
  xp: number;
  isOpening: boolean;
  onUpdateProfile: (patch: Partial<LearnerProfile>) => void;
  onAuthSuccess: (session: AuthSessionState) => void;
  onToggleAmbiance: () => void;
  onBackToShelf: () => void;
  onOpenBook: () => void;
}

export function BookCover({
  corpus,
  profile,
  authSession,
  completedCount,
  verifiedAtomsCount,
  xp,
  isOpening,
  onUpdateProfile,
  onAuthSuccess,
  onToggleAmbiance,
  onBackToShelf,
  onOpenBook,
}: BookCoverProps) {
  const [authTab, setAuthTab] = useState<'trial' | 'account'>(
    authSession.user || profile.authMode === 'account' ? 'account' : 'trial',
  );
  const [accountAction, setAccountAction] = useState<'login' | 'register'>('register');
  const [nameInput, setNameInput] = useState(authSession.user?.name || profile.name);
  const [emailInput, setEmailInput] = useState(authSession.user?.email || profile.email);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedLang = FOREST_LANGUAGES.find((l) => l.id === profile.lang) ?? FOREST_LANGUAGES[0];
  const bookMeta = SHELF_BOOKS.find((b) => b.id === profile.lang) ?? SHELF_BOOKS[0];
  const ageSpec = getAgeGroupSpec(profile.ageGroup);
  const themeCount = corpus.themes?.length ?? 16;

  const handleSelectAge = (age: AgeGroup) => {
    const spec = getAgeGroupSpec(age);
    onUpdateProfile({ ageGroup: age, audioRate: spec.defaultRate });
  };

  const handleOpen = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (authBusy) return;
    setFormError('');

    if (authTab === 'account') {
      // Already authenticated session: open book directly
      if (authSession.user) {
        onUpdateProfile({
          authMode: 'account' as AuthMode,
          name: authSession.user.name,
          email: authSession.user.email,
          bookOpened: true,
        });
        onOpenBook();
        return;
      }

      setAuthBusy(true);
      try {
        const res =
          accountAction === 'register'
            ? await registerAccount({
                name: nameInput,
                email: emailInput,
                password: passwordInput,
              })
            : await loginAccount({
                email: emailInput,
                password: passwordInput,
              });

        if (!res.ok) {
          setFormError(res.error);
          return;
        }
        onAuthSuccess(res.session);
        onUpdateProfile({
          authMode: 'account' as AuthMode,
          name: res.session.user?.name || nameInput.trim(),
          email: res.session.user?.email || emailInput.trim().toLowerCase(),
          bookOpened: true,
        });
        setPasswordInput('');
        onOpenBook();
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    onUpdateProfile({
      authMode: 'trial' as AuthMode,
      name: nameInput.trim() || profile.name || 'Khách học thử',
      bookOpened: true,
    });
    onOpenBook();
  };

  return (
    <main className="bk-desk is-cover-desk" aria-label={`Bìa cuốn sách ${bookMeta.bookNameVi} đặt trên bàn`}>
      <AmbientDustCanvas mode={profile.deskAmbiance} />
      <header className="bk-desk-topbar">
        <button
          type="button"
          className="bk-desk-back-btn"
          data-testid="btn-back-shelf"
          onClick={onBackToShelf}
        >
          <ArrowLeft size={15} /> Trả về kệ sách
        </button>

        <div className="bk-desk-brand" aria-hidden="true">
          <span className="bk-chop-mini">木</span>
          <span>TỦ SÁCH MỘC THƯ</span>
        </div>

        <button
          type="button"
          className="bk-desk-ambiance-btn"
          data-testid="btn-desk-ambiance"
          onClick={onToggleAmbiance}
          title={profile.deskAmbiance === 'evening' ? 'Chuyển sang ánh nắng sớm thư phòng' : 'Chuyển sang ánh đèn bàn tối ấm'}
        >
          {profile.deskAmbiance === 'evening' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{profile.deskAmbiance === 'evening' ? 'Nắng sớm' : 'Đèn bàn'}</span>
        </button>
      </header>

      <motion.div
        className={`bk-desk-pairing ${isOpening ? 'is-opening' : ''}`}
        initial={{ opacity: 0, y: 12 }}
        animate={
          isOpening
            ? { opacity: 0.12, scale: 1.03, transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] } }
            : { opacity: 1, y: 0, scale: 1, transition: { duration: 0.36, ease: [0.16, 1, 0.3, 1] } }
        }
      >
        {/* COLLECTOR FOLIO SOCIETY CLOTHBOUND HARDCOVER — rock-solid under cursor, majestic 3D swing open on click */}
        <div
          className="bk-tome-wrap"
          data-testid="book-cover"
          onClick={() => authTab === 'trial' && handleOpen()}
          role="button"
          tabIndex={0}
          aria-label={`Mở cuốn sách ${bookMeta.bookNameVi}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleOpen();
            }
          }}
        >
          <div className="bk-tome-spine" style={{ background: bookMeta.spineColor }} aria-hidden="true">
            <span className="bk-tome-spine-line" />
            <span className="bk-tome-spine-rib" />
            <span className="bk-tome-spine-text">MỘC THƯ · {bookMeta.volumeLabel}</span>
            <span className="bk-tome-spine-rib" />
            <span className="bk-tome-spine-line" />
          </div>

          <div className="bk-tome-stage3d">
            {/* Inner cream endpaper revealed when cover swings open */}
            <div className="bk-tome-endpaper" aria-hidden="true">
              <div className="bk-endpaper-frame">
                <span className="bk-endpaper-chop">木書</span>
                <span className="bk-endpaper-kicker">MỤC LỤC · EX LIBRIS</span>
                <strong>{bookMeta.bookNameVi}</strong>
                <small>
                  {bookMeta.live
                    ? `${corpus.audit.closedTotal.toLocaleString('vi-VN')} từ · ${themeCount} chủ đề`
                    : selectedLang.subtitleVi}
                </small>
              </div>
            </div>

            {/* Hinged Clothbound Front Cover — seamless emerald-to-gold-foil bookplate (zero black sticker box!) */}
            <motion.div
              className="bk-tome-cover"
              animate={
                isOpening
                  ? { rotateY: -152, transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1] } }
                  : { rotateY: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] } }
              }
            >
              <img src={bookMeta.coverImg} alt="" className="bk-tome-art" draggable={false} />
              <div className="bk-tome-scrim" aria-hidden="true" />

              {/* Safe inner editorial typography comfortably inside the ornamental gold-foil border */}
              <div className="bk-tome-safe">
                <div className="bk-tome-top-meta">
                  <span className="bk-tome-vol" style={{ color: bookMeta.foilColor }}>
                    {bookMeta.volumeLabel}
                  </span>
                  {completedCount > 0 && (
                    <span className="bk-tome-badge">
                      <Check size={12} /> {completedCount} bài · {xp} XP
                    </span>
                  )}
                </div>

                <div className="bk-tome-title-plate">
                  <span className="bk-tome-ornament" aria-hidden="true" />
                  <div className="bk-tome-lang-label" style={{ color: bookMeta.foilColor }}>
                    MỘC THƯ · {bookMeta.titleVi}
                  </div>
                  <h1 className="bk-tome-title">{bookMeta.bookNameVi}</h1>
                  <p className="bk-tome-sub">
                    {`${corpus.audit.closedTotal.toLocaleString('vi-VN')} từ · ${themeCount} chủ đề · ${corpus.lessons.length.toLocaleString('vi-VN')} trang`}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          <div className="bk-tome-pages" aria-hidden="true" />
          <div className="bk-tome-ribbon" aria-hidden="true" />
        </div>

        {/* CLASSIC LIBRARY BORROWER CARD (EX LIBRIS) WITH VERMILION SEAL & SPOTLIGHT */}
        <SpotlightSurface variant="paper" className="bk-exlibris-card">
          <form
            style={{ ['--book-accent' as string]: bookMeta.accentHex } as React.CSSProperties}
            onSubmit={handleOpen}
            noValidate
          >
            <div className="bk-exlibris-inner">
              <div className="bk-exlibris-head">
                <div className="bk-exlibris-brand-row">
                  <span className="bk-chop-seal" aria-hidden="true">木書</span>
                  <span className="bk-exlibris-kicker">THẺ ĐỌC SÁCH · EX LIBRIS</span>
                </div>
                <span className="bk-exlibris-vol">{bookMeta.titleVi}</span>
              </div>

            <h2 className="bk-exlibris-title">{bookMeta.bookNameVi}</h2>

            <div className="bk-ex-highlights">
              <span>
                <Layers size={13} /> {corpus.audit.closedTotal.toLocaleString('vi-VN')} từ (1→2→3→4+)
              </span>
              <span>
                <Compass size={13} /> {themeCount} chủ đề thực tế
              </span>
              {verifiedAtomsCount > 0 && (
                <span>
                  <Check size={13} /> Đã lưu {verifiedAtomsCount} từ
                </span>
              )}
            </div>

            {bookMeta.live ? (
              <>
                <div className="bk-exlibris-block">
                  <div className="bk-exlibris-label">1. Chế độ đọc</div>
                  <div className="bk-ex-seg" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'trial'}
                      data-testid="tab-trial"
                      className={authTab === 'trial' ? 'is-active' : ''}
                      onClick={() => {
                        setAuthTab('trial');
                        setFormError('');
                      }}
                    >
                      <Sparkles size={15} /> Học thử ngay
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'account'}
                      data-testid="tab-account"
                      className={authTab === 'account' ? 'is-active' : ''}
                      onClick={() => {
                        setAuthTab('account');
                        setFormError('');
                      }}
                    >
                      <LogIn size={15} /> Đăng nhập hồ sơ
                    </button>
                  </div>

                  {authTab === 'account' ? (
                    authSession.user ? (
                      <div className="bk-auth-signed-banner" data-testid="cover-signed-in">
                        <ShieldCheck size={16} />
                        <div>
                          <strong>{authSession.user.name}</strong> ({authSession.user.email})
                          <small>
                            {authSession.mode === 'server-httponly'
                              ? 'Phiên bảo mật máy chủ HttpOnly · PBKDF2-SHA256'
                              : 'Kho bảo mật trên máy · Mã hóa PBKDF2-SHA256'}
                          </small>
                        </div>
                      </div>
                    ) : (
                      <div className="bk-auth-form-wrap">
                        <div className="bk-auth-subtabs">
                          <button
                            type="button"
                            className={accountAction === 'register' ? 'is-active' : ''}
                            data-testid="subtab-register"
                            onClick={() => {
                              setAccountAction('register');
                              setFormError('');
                            }}
                          >
                            Tạo tài khoản mới
                          </button>
                          <button
                            type="button"
                            className={accountAction === 'login' ? 'is-active' : ''}
                            data-testid="subtab-login"
                            onClick={() => {
                              setAccountAction('login');
                              setFormError('');
                            }}
                          >
                            Đăng nhập
                          </button>
                        </div>

                        <div className="bk-ex-fields">
                          {accountAction === 'register' && (
                            <label className="bk-field-paper">
                              <span>Tên người học *</span>
                              <input
                                type="text"
                                autoComplete="name"
                                value={nameInput}
                                data-testid="input-name"
                                placeholder="Ví dụ: Minh Anh"
                                onChange={(e) => {
                                  setNameInput(e.target.value);
                                  if (formError) setFormError('');
                                }}
                              />
                            </label>
                          )}
                          <label className="bk-field-paper">
                            <span>Email *</span>
                            <input
                              type="email"
                              autoComplete="email"
                              value={emailInput}
                              data-testid="input-email"
                              placeholder="minhanh@example.com"
                              onChange={(e) => {
                                setEmailInput(e.target.value);
                                if (formError) setFormError('');
                              }}
                            />
                          </label>
                          <label className={`bk-field-paper ${accountAction === 'register' ? 'is-full' : ''}`}>
                            <span>Mật khẩu * (tối thiểu 8 ký tự, gồm chữ & số)</span>
                            <div className="bk-pw-wrap">
                              <input
                                type={showPassword ? 'text' : 'password'}
                                autoComplete={accountAction === 'register' ? 'new-password' : 'current-password'}
                                value={passwordInput}
                                data-testid="input-password"
                                placeholder="••••••••"
                                onChange={(e) => {
                                  setPasswordInput(e.target.value);
                                  if (formError) setFormError('');
                                }}
                              />
                              <button
                                type="button"
                                className="bk-pw-toggle"
                                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                onClick={() => setShowPassword((v) => !v)}
                              >
                                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            </div>
                          </label>
                        </div>
                        <div className="bk-auth-sec-note">
                          <ShieldCheck size={13} /> Mật khẩu được băm PBKDF2-SHA256 (100.000 vòng + muối ngẫu nhiên), không bao giờ lưu dạng trần.
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="bk-ex-trial-note">
                      <UserRound size={15} />
                      <span>Vào học ngay không cần tài khoản — tiến độ và lịch FSRS tự lưu an toàn trên máy này.</span>
                    </div>
                  )}

                  {formError && (
                    <div className="bk-ex-error" role="alert" data-testid="cover-error">
                      {formError}
                    </div>
                  )}
                </div>

                <div className="bk-exlibris-block">
                  <div className="bk-exlibris-label">2. Độ tuổi & tốc độ đọc</div>
                  <div className="bk-ex-ages" role="radiogroup" aria-label="Chọn độ tuổi">
                    {AGE_GROUPS.map((age) => {
                      const active = profile.ageGroup === age.id;
                      return (
                        <button
                          key={age.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`age-${age.id}`}
                          className={`bk-ex-age ${active ? 'is-active' : ''}`}
                          onClick={() => handleSelectAge(age.id)}
                        >
                          <strong>{age.labelVi}</strong>
                          <span>{age.rangeVi}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="bk-ex-hint">{ageSpec.hintVi}</div>
                </div>

                <MagneticButton
                  type="submit"
                  className="bk-ex-open-cta"
                  data-testid="btn-open-book"
                  disabled={authBusy}
                >
                  <BookOpen size={18} />
                  <span>
                    {authBusy
                      ? 'Đang mã hóa & xác thực...'
                      : completedCount > 0
                        ? 'Lật mở sách tiếp tục học'
                        : authTab === 'account' && !authSession.user
                          ? accountAction === 'register'
                            ? 'Đăng ký bảo mật & Mở sách'
                            : 'Đăng nhập & Mở sách'
                          : 'Lật mở quyển sách'}
                  </span>
                  <ArrowRight size={18} />
                </MagneticButton>
              </>
            ) : (
              <div className="bk-ex-preview-actions">
                <MagneticButton type="submit" className="bk-ex-open-cta" data-testid="btn-open-book">
                  <BookOpen size={18} />
                  <span>Xem khung giáo trình {bookMeta.titleVi}</span>
                  <ArrowRight size={18} />
                </MagneticButton>
                <button
                  type="button"
                  className="bk-mini-btn"
                  onClick={onBackToShelf}
                >
                  <ArrowLeft size={14} /> Trả về kệ để lấy cuốn Tiếng Trung
                </button>
              </div>
            )}
            </div>
          </form>
        </SpotlightSurface>
      </motion.div>
    </main>
  );
}
