import { useRef, useState } from 'react';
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
  accountRegistrationAvailable,
  REGISTRATION_UNAVAILABLE,
  describeAuthStorage,
  type AuthSessionState,
} from '../core/authClient';
import { SHELF_BOOKS } from './LibraryBookshelfIntro';
import { AntiqueSeam, AntiqueSpineDecor, fallbackArtwork, showArtwork } from './antiqueArtwork';
import { playPageFlipSound } from '../core/pageSound';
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
  openAccount?: boolean;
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
  openAccount = false,
}: BookCoverProps) {
  const [authTab, setAuthTab] = useState<'trial' | 'account'>(
    openAccount || authSession.user || profile.authMode === 'account' ? 'account' : 'trial',
  );
  const [accountAction, setAccountAction] = useState<'login' | 'register'>('login');
  const registrationAvailable = accountRegistrationAvailable();
  // A signed-in session is always account-scoped, even if an old rendered tab state says trial.
  const effectiveAuthTab=authSession.user?'account':authTab;
  const accountActionPending=effectiveAuthTab==='account'&&!authSession.user;
  const [nameInput, setNameInput] = useState(authSession.user?.name || profile.name);
  const [emailInput, setEmailInput] = useState(authSession.user?.email || '');
  const [passwordInput, setPasswordInput] = useState('');
  const [migrateGuestProgress,setMigrateGuestProgress]=useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [errorField, setErrorField] = useState<'name' | 'email' | 'password' | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const selectedLang = FOREST_LANGUAGES.find((l) => l.id === profile.lang) ?? FOREST_LANGUAGES[0];
  const bookMeta = SHELF_BOOKS.find((b) => b.id === profile.lang) ?? SHELF_BOOKS[0];
  const ageSpec = getAgeGroupSpec(profile.ageGroup);
  const themeCount = corpus.themes?.length ?? 16;
  const authStorage=describeAuthStorage(authSession.mode,Boolean(authSession.user));

  const handleSelectAge = (age: AgeGroup) => {
    if (age === profile.ageGroup) return;
    const spec = getAgeGroupSpec(age);
    onUpdateProfile({ ageGroup: age, audioRate: spec.defaultRate });
  };

  const handleOpen = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (authBusy || isOpening) return;
    setFormError('');

    if (effectiveAuthTab === 'account') {
      // Already authenticated session: open book directly
      if (authSession.user) {
        onUpdateProfile({
          authMode: 'account' as AuthMode,
          name: profile.profileId==='default'?authSession.user.name:profile.name,
          email: authSession.user.email,
          bookOpened: true,
        });
        onOpenBook();
        return;
      }

      // A missing password never reaches auth or falls back to guest mode.
      if (accountAction === 'register' && !registrationAvailable) {
        setFormError(REGISTRATION_UNAVAILABLE);
        return;
      }
      if (!passwordInput.trim()) {
        setFormError('Vui lòng nhập mật khẩu để đăng nhập tài khoản.');
        setErrorField('password');
        passwordRef.current?.focus();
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
                migrateGuestProgress,
              })
            : await loginAccount({
                email: emailInput,
                password: passwordInput,
              });

        if (!res.ok) {
          setFormError(res.error);
          const lower = res.error.toLowerCase();
          if (lower.includes('tên')) {
            setErrorField('name');
            nameRef.current?.focus();
          } else if (lower.includes('email')) {
            setErrorField('email');
            emailRef.current?.focus();
          } else if (lower.includes('mật khẩu')) {
            setErrorField('password');
            passwordRef.current?.focus();
          } else {
            setErrorField(null);
          }
          return;
        }
        setErrorField(null);
        setPasswordInput('');
        // Parent remounts under the authenticated owner, loading only its own progress.
        onAuthSuccess(res.session);
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    onUpdateProfile({
      authMode: 'trial' as AuthMode,
      name: nameInput.trim() || profile.name || 'Độc giả',
      bookOpened: true,
    });
    onOpenBook();
  };

  const handleArtworkOpen=()=>{
    if(authBusy||isOpening)return;
    // An illustration labelled as opening a book must never submit a new login or registration.
    if(accountActionPending){
      (accountAction==='register'?nameRef.current:emailRef.current)?.focus();
      return;
    }
    void handleOpen();
  };

  return (
    <main className="bk-desk is-cover-desk mt-antique-cover-desk" aria-label={`Bìa cuốn sách ${bookMeta.bookNameVi} đặt trên bàn`}>
      <AmbientDustCanvas mode={profile.deskAmbiance} />
      <header className="bk-desk-topbar">
        <button
          type="button"
          className="bk-desk-back-btn"
          data-testid="btn-back-shelf"
          disabled={authBusy}
          onClick={() => { playPageFlipSound('close'); onBackToShelf(); }}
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
          aria-pressed={profile.deskAmbiance === 'morning'}
          onClick={onToggleAmbiance}
          title={profile.deskAmbiance === 'evening' ? 'Chuyển sang ánh nắng sớm thư phòng' : 'Chuyển sang ánh đèn bàn tối ấm'}
        >
          {profile.deskAmbiance === 'evening' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{profile.deskAmbiance === 'evening' ? 'Nắng sớm' : 'Đèn bàn'}</span>
        </button>
      </header>

      <div className={`bk-desk-pairing bk-anim-fade ${isOpening ? 'is-opening' : ''}`}>
        {/* COLLECTOR FOLIO SOCIETY CLOTHBOUND HARDCOVER — rock-solid under cursor, majestic 3D swing open on click */}
        <div
          className="bk-tome-wrap"
          data-binding={bookMeta.binding}
          style={{ '--mt-book-color': bookMeta.spineColor, '--mt-antique-cord': bookMeta.cord, '--mt-antique-ink': bookMeta.titleInk, '--mt-antique-board': 'url("' + bookMeta.backImg + '")' } as React.CSSProperties}
          data-testid="book-cover"
          onClick={handleArtworkOpen}
          role="button"
          tabIndex={0}
          aria-disabled={authBusy||isOpening}
          aria-label={accountActionPending?(accountAction==='register'?'Đi tới biểu mẫu tạo tài khoản':'Đi tới biểu mẫu đăng nhập'):`Mở cuốn sách ${bookMeta.bookNameVi}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleArtworkOpen();
            }
          }}
        >
          <div className="bk-tome-spine" style={{ background: bookMeta.spineColor }} aria-hidden="true">
            <img src={bookMeta.spineImg} alt="" className="mt-cover-spine-art" width={280} height={153} draggable={false} onLoad={showArtwork} onError={(e) => fallbackArtwork(e, bookMeta.legacyCoverImg.replace('.jpg', '-spine.jpg'))}/><AntiqueSpineDecor title={bookMeta.titleLabel}/>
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
            <div className={`bk-tome-cover ${isOpening ? 'is-opening' : ''}`}>
              <div className="bk-tome-cover-front">
                <AntiqueSeam/>
                <span className="mt-antique-title" aria-hidden="true">{bookMeta.titleLabel}</span>
                <span className="mt-antique-plate"><img src={bookMeta.coverImg} alt="" className="bk-tome-art" width={720} height={960} draggable={false} onLoad={showArtwork} onError={(e) => fallbackArtwork(e, bookMeta.legacyCoverImg)}/></span>
                <span className="mt-antique-series" aria-hidden="true">MỘC THƯ · CỔ THƯ BÍ NGỮ</span>
                <div className="bk-tome-scrim" aria-hidden="true" />

                {/* The original jacket contains its complete typography. Live progress is layered separately. */}
                <h1 className="mt-visually-hidden">{bookMeta.bookNameVi}</h1>
                {completedCount > 0 && (
                  <div className="bk-tome-safe">
                    <div className="bk-tome-top-meta">
                      <span className="bk-tome-badge"><Check size={12} /> {completedCount} bài · {xp} XP</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="bk-tome-cover-inside" aria-hidden="true">
                <span>木書</span>
              </div>
            </div>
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
                <Layers size={13} /> {corpus.audit.closedTotal.toLocaleString('vi-VN')} từ
              </span>
              <span>
                <Compass size={13} /> {themeCount} chủ đề
              </span>
              {verifiedAtomsCount > 0 && (
                <span>
                  <Check size={13} /> Đã học {verifiedAtomsCount} từ
                </span>
              )}
            </div>

            {bookMeta.live ? (
              <>
                <div className="bk-exlibris-block">
                  <div className="bk-exlibris-label">1. Phiếu mượn</div>
                  {!authSession.user&&<div className="bk-ex-seg" role="tablist" aria-label="Chọn cách đọc sách">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'trial'}
                      data-testid="tab-trial"
                      className={authTab === 'trial' ? 'is-active' : ''}
                      onClick={() => {
                        setAuthTab('trial');
                        setPasswordInput('');
                        setFormError('');
                        setErrorField(null);
                      }}
                    >
                      <BookOpen size={15} /> Đọc không đăng nhập
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'account'}
                      data-testid="tab-account"
                      className={authTab === 'account' ? 'is-active' : ''}
                      onClick={() => {
                        setAuthTab('account');
                        setAccountAction('login');
                        setFormError('');
                        setErrorField(null);
                      }}
                    >
                      <LogIn size={15} /> Tài khoản
                    </button>
                  </div>}

                  {effectiveAuthTab === 'account' ? (
                    authSession.user ? (
                      <div className="bk-auth-signed-banner" data-testid="cover-signed-in">
                        <ShieldCheck size={16} />
                        <div>
                          <strong>{authSession.user.name}</strong> ({authSession.user.email})
                          <small>{authStorage.title}. {authStorage.detail}</small>
                          <small>Muốn đọc không cần tài khoản, hãy đăng xuất trong Hồ sơ &amp; Cài đặt sau khi mở sách.</small>
                        </div>
                      </div>
                    ) : (
                      <div className="bk-auth-form-wrap">
                        <div className="bk-auth-subtabs" role="tablist" aria-label="Chọn đăng ký hoặc đăng nhập">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={accountAction === 'register'}
                            className={accountAction === 'register' ? 'is-active' : ''}
                            data-testid="subtab-register"
                            disabled={!registrationAvailable}
                            aria-describedby={!registrationAvailable ? 'registration-unavailable' : undefined}
                            onClick={() => {
                              if(!registrationAvailable)return;
                              setAccountAction('register');
                              setFormError('');
                              setErrorField(null);
                            }}
                          >
                            Tạo tài khoản mới
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={accountAction === 'login'}
                            className={accountAction === 'login' ? 'is-active' : ''}
                            data-testid="subtab-login"
                            onClick={() => {
                              setAccountAction('login');
                              setFormError('');
                              setErrorField(null);
                            }}
                          >
                            Đăng nhập
                          </button>
                        </div>

                        {!registrationAvailable && (
                          <p id="registration-unavailable" className="bk-privacy-note" data-testid="registration-unavailable">
                            {REGISTRATION_UNAVAILABLE}{' '}<a href="#khoi-phuc">Khôi phục tài khoản từ web cũ</a>
                          </p>
                        )}
                        {authSession.mode==='local-pbkdf2' && (
                          <p className="bk-privacy-note">Đăng nhập bằng email và mật khẩu Mộc Thư đã đặt trên chính trình duyệt này, không phải mật khẩu Gmail hoặc đăng nhập Google. Không đồng bộ sang máy khác.</p>
                        )}
                        <div
                          className="bk-ex-fields"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
                              e.preventDefault();
                              void handleOpen();
                            }
                          }}
                        >
                          {accountAction === 'register' && (
                            <label className="bk-field-paper">
                              <span>Tên người học *</span>
                              <input
                                ref={nameRef}
                                id="cover-learner-name"
                                name="learnerName"
                                type="text"
                                autoComplete="name"
                                value={nameInput}
                                data-testid="input-name"
                                aria-invalid={errorField === 'name'}
                                aria-describedby={errorField === 'name' ? 'cover-form-error' : undefined}
                                placeholder="Ví dụ: Minh Anh"
                                onChange={(e) => {
                                  setNameInput(e.target.value);
                                  if (formError) {
                                    setFormError('');
                                    setErrorField(null);
                                  }
                                }}
                              />
                            </label>
                          )}
                          <label className="bk-field-paper">
                            <span>Email *</span>
                            <input
                              ref={emailRef}
                              id="cover-learner-email"
                              name="email"
                              type="email"
                              required
                              autoComplete="username"
                              value={emailInput}
                              data-testid="input-email"
                              aria-invalid={errorField === 'email'}
                              aria-describedby={errorField === 'email' ? 'cover-form-error' : undefined}
                              placeholder="tenban@example.com"
                              onChange={(e) => {
                                setEmailInput(e.target.value);
                                if (formError) {
                                  setFormError('');
                                  setErrorField(null);
                                }
                              }}
                            />
                          </label>
                          <label className={`bk-field-paper ${accountAction === 'register' ? 'is-full' : ''}`}>
                            <span>Mật khẩu * (tối thiểu 8 ký tự, gồm chữ & số)</span>
                            <div className="bk-pw-wrap">
                              <input
                                ref={passwordRef}
                                id="cover-learner-password"
                                name="password"
                                required
                                type={showPassword ? 'text' : 'password'}
                                autoComplete={accountAction === 'register' ? 'new-password' : 'current-password'}
                                value={passwordInput}
                                data-testid="input-password"
                                aria-invalid={errorField === 'password'}
                                aria-describedby={errorField === 'password' ? 'cover-form-error' : undefined}
                                placeholder="••••••••"
                                onChange={(e) => {
                                  setPasswordInput(e.target.value);
                                  if (formError) {
                                    setFormError('');
                                    setErrorField(null);
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="bk-pw-toggle"
                                aria-pressed={showPassword}
                                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                onClick={() => setShowPassword((v) => !v)}
                              >
                                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            </div>
                          </label>
                          {accountAction==='register'&&<label className="bk-field-paper is-full">
                            <span><input type="checkbox" data-testid="migrate-guest-progress" checked={migrateGuestProgress}
                              onChange={e=>setMigrateGuestProgress(e.target.checked)} /> Chuyển tiến độ học thử của tôi vào tài khoản mới (tùy chọn; nếu bỏ chọn, tài khoản bắt đầu từ 0, tiến độ học thử vẫn lưu riêng)</span>
                          </label>}
                        </div>
                        <div className="bk-auth-sec-note">
                          <ShieldCheck size={13} /> {authStorage.passwordNote}
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="bk-ex-trial-note">
                      <UserRound size={15} />
                      <span>Không đăng nhập tài khoản. Tiến độ học thử lưu riêng trên trình duyệt này; không đồng bộ sang thiết bị khác.</span>
                    </div>
                  )}

                  {formError && (
                    <div id="cover-form-error" className="bk-ex-error" role="alert" data-testid="cover-error">
                      {formError}
                    </div>
                  )}
                </div>

                <div className="bk-exlibris-block">
                  <div className="bk-exlibris-label">2. Nhịp đọc</div>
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
                  <div className="bk-ex-hint"><span data-testid="cover-audio-rate">Nhịp học hiện tại: {profile.audioRate.toFixed(2)}x</span> <span>(mặc định theo tuổi: {ageSpec.defaultRate.toFixed(2)}x)</span></div>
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
                      ? 'Đang xác thực...'
                      : accountActionPending
                        ? accountAction === 'register'
                          ? 'Tạo tài khoản & Mở sách'
                          : 'Đăng nhập & Mở sách'
                        : completedCount > 0
                          ? 'Lật mở sách tiếp tục học'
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
                  onClick={() => { playPageFlipSound('close'); onBackToShelf(); }}
                >
                  <ArrowLeft size={14} /> Trả về kệ để lấy cuốn Tiếng Trung
                </button>
              </div>
            )}
            </div>
          </form>
        </SpotlightSurface>
      </div>
    </main>
  );
}
