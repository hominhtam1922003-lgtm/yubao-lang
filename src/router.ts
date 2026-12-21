import { isFeatureEnabled, type RemoteFeatureFlagKey } from './config/featureFlags';
import { openParentGateModal } from './components/ParentGateModal';
import { closeWellnessBreakModal } from './components/WellnessBreakModal';
import {
  installYubaoAssistiveCallButton,
  syncYubaoAssistiveCallButton,
} from './components/YubaoAssistiveCallButton';
import { applyAccessibilityDocumentClasses } from './services/accessibilityPrefs';
import { isChildAgeBand, isTopicAllowedForPreschool, resolveEffectiveAgeBand } from './services/ageBandPolicy';
import { isUnitAllowedForAgeBand } from './services/ageContentGate';
import { audioService } from './services/audioPlayer';
import {
  attemptOneShotChunkReload,
  clearChunkReloadCooldown,
  formatFriendlyRouteErrorVi,
  isStaleChunkError,
} from './services/chunkRecovery';
import { CURRENT_ONBOARDING_VERSION, resetDbHandle } from './services/db';
import { stopLangSpeech } from './services/langSpeech';
import { loadFamilyRoster } from './services/parentProfileStore';
import { ensureProgress, ensureSettings, saveSettings } from './services/srsEngine';
import { getStageUnlockStatus } from './services/stageUnlockPolicy';
import {
  safeSessionGetItem,
  safeSessionRemoveItem,
  safeSessionSetItem,
  safeStorageGetItem,
  safeStorageSetItem,
} from './services/storageGuard';
import { escapeHtml } from './utils/html';

const prefetchedRoutes = new Set<string>();

/** PHẦN 3: Nạp trước mã nguồn màn kế tiếp khi người học rê chuột/focus vào liên kết hoặc lúc rảnh. */
export function prefetchRouteModule(hash: string): void {
  const { parts } = parseHashRoute(hash);
  const p0 = parts[0] ?? '';
  const p1 = parts[1] ?? '';
  const key = p0 === 'en' || p0 === 'ja' ? `${p0}/${p1 || 'path'}` : p0 || 'path';
  if (prefetchedRoutes.has(key)) return;
  prefetchedRoutes.add(key);
  const noop = () => {};
  if (p0 === 'path' || p0 === '') {
    void import('./screens/LearningPathScreen').catch(noop);
  } else if (p0 === 'dictionary') {
    void import('./screens/DictionaryScreen').catch(noop);
  } else if (p0 === 'hanzi-lab') {
    void import('./screens/HanziLabScreen').catch(noop);
  } else if (p0 === 'pinyin-lab') {
    void import('./screens/PinyinLabScreen').catch(noop);
  } else if (p0 === 'duo') {
    if (p1 === 'foundation') void import('./screens/FoundationLessonScreen').catch(noop);
    else void import('./screens/DuoLessonScreen').catch(noop);
  } else if (p0 === 'stories') {
    void import('./screens/StoriesScreen').catch(noop);
  } else if (p0 === 'radio') {
    void import('./screens/RadioScreen').catch(noop);
  } else if (p0 === 'songs') {
    void import('./screens/SongLabScreen').catch(noop);
  } else if (p0 === 'mock-test') {
    void import('./screens/MockTestScreen').catch(noop);
  } else if (p0 === 'mastery-path' || p0 === 'mastery' || p0 === 'genz-lab' || p0 === 'band-readings') {
    void import('./screens/MasteryAndGenZScreen').catch(noop);
  } else if (p0 === 'pyramid' || p0 === 'pyramid-lesson') {
    void import('./screens/PyramidPathScreen').catch(noop);
  } else if (p0 === 'band-lesson') {
    void import('./screens/BandLessonScreen').catch(noop);
  } else if (p0 === 'exam-hall') {
    void import('./screens/ExamHallScreen').catch(noop);
  } else if (p0 === 'cam') {
    void import('./screens/CompanionCameraScreen').catch(noop);
  } else if (p0 === 'verify') {
    void import('./screens/CertificateVerifyScreen').catch(noop);
  } else if (p0 === 'leaderboard') {
    void import('./screens/LeaderboardScreen').catch(noop);
  } else if (p0 === 'ai-tutor') {
    void import('./screens/AiTutorScreen').catch(noop);
  } else if (p0 === 'review') {
    void import('./screens/ReviewScreen').catch(noop);
  } else if (p0 === 'profile') {
    void import('./screens/ProfileScreen').catch(noop);
  } else if (p0 === 'download') {
    void import('./screens/DownloadAppScreen').catch(noop);
  } else if (p0 === 'native-auth') {
    void import('./screens/NativeAuthBridgeScreen').catch(noop);
  } else if (p0 === 'en' || p0 === 'ja') {
    if (p1 === 'foundation') void import('./screens/FoundationLessonScreen').catch(noop);
    else if (p1 === 'lesson' || p1 === 'legendary' || p1 === 'mistakes' || p1 === 'recover-heart') {
      void import('./screens/LangLessonScreen').catch(noop);
    } else if (p1 === 'phonics' || p1 === 'kana' || p1 === 'kanji' || p1 === 'lab') {
      void import('./screens/LangLabScreen').catch(noop);
    } else if (p1 === 'stories') {
      void import('./screens/LangStoriesScreen').catch(noop);
    } else if (p1 === 'radio') {
      void import('./screens/LangRadioScreen').catch(noop);
    } else if (p1 === 'songs') {
      void import('./screens/SongLabScreen').catch(noop);
    } else if (p1 === 'mock-test') {
      void import('./screens/MockTestScreen').catch(noop);
    } else if (p1 === 'ai-tutor') {
      void import('./screens/AiTutorScreen').catch(noop);
    } else {
      void import('./screens/LangPathScreen').catch(noop);
    }
  }
}

function renderDisabledFeatureCard(root: HTMLElement, flagKey: RemoteFeatureFlagKey, featureLabelVi: string, backHref: string): void {
  root.innerHTML = `
    <div class="yw-study-stage" style="min-height:100vh;padding:24px 16px;background:var(--ac-bg);">
      <div data-feature-disabled-notice="${escapeHtml(flagKey)}" style="max-width:520px;margin:32px auto;padding:28px 24px;text-align:center;" class="clay-card">
        <div class="yw-room-pill" style="margin-bottom:10px;">Tạm bảo trì</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(featureLabelVi)} đang tạm dừng</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Tính năng này đang được tạm ngưng để kiểm tra kỹ thuật. Các bài học chính trên Lộ trình vẫn hoạt động bình thường và tiến độ của bạn luôn được giữ an toàn.
        </p>
        <a href="${escapeHtml(backHref)}" class="btn btn-comm">Quay về Lộ trình học</a>
      </div>
    </div>
  `;
}

function renderPreschoolBlockedCard(root: HTMLElement, code: string, labelVi: string, backHref: string): void {
  root.innerHTML = `
    <div class="yw-study-stage" style="min-height:100vh;padding:24px 16px;background:var(--ac-bg);">
      <div data-preschool-lab-locked="${escapeHtml(code)}" style="max-width:520px;margin:32px auto;padding:28px 24px;text-align:center;" class="clay-card">
        <div class="yw-room-pill" style="margin-bottom:10px;">Chế độ Mầm non 4–6 tuổi</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(labelVi)} dành cho nhóm tuổi lớn hơn</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Hồ sơ hiện đang ở chế độ Mầm non 4–6 tuổi nên phần nội dung nâng cao này được khoá an toàn. Bé hãy quay về Lộ trình Mầm non để nghe &amp; chạm hình nhé!
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="${escapeHtml(backHref)}" class="btn btn-comm">Về Lộ trình học</a>
          <a href="#/parents" class="btn btn-soft">Khu vực phụ huynh</a>
        </div>
      </div>
    </div>
  `;
}

function renderStageLockedCard(root: HTMLElement, stage: number, reasonVi: string, backHref: string): void {
  root.innerHTML = `
    <div class="yw-study-stage" style="min-height:100vh;padding:24px 16px;background:var(--ac-bg);">
      <div data-stage-deeplink-locked="${stage}" style="max-width:520px;margin:32px auto;padding:28px 24px;text-align:center;" class="clay-card">
        <div class="yw-room-pill" style="margin-bottom:10px;">Chặng ${stage} đang khoá</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">Bài học này chưa mở khoá</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">${escapeHtml(reasonVi)}</p>
        <a href="${escapeHtml(backHref)}" class="btn btn-comm">Về Lộ trình học</a>
      </div>
    </div>
  `;
}

function showRouteLoadingIndicator(root?: HTMLElement): () => void {
  if (typeof document === 'undefined' || !document.body) return () => {};
  let bar: HTMLElement | null = null;
  let card: HTMLElement | null = null;
  const barTimer = window.setTimeout(() => {
    if (!document.querySelector('[data-route-loading-bar]')) {
      bar = document.createElement('div');
      bar.className = 'yb-route-loading-bar';
      bar.setAttribute('data-route-loading-bar', '1');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', 'Đang tải màn hình');
      document.body.appendChild(bar);
    }
  }, 160);
  const cardTimer = window.setTimeout(() => {
    // Chỉ thay nội dung khung chính khi màn kế tiếp thực sự tải lâu (>360ms), tránh chớp giật khi chuyển màn nhanh
    const mainSlot = root?.querySelector<HTMLElement>('[data-shell-body]');
    if (mainSlot && !mainSlot.querySelector('[data-route-loading-card]')) {
      card = document.createElement('div');
      card.setAttribute('data-route-loading-card', '1');
      card.setAttribute('role', 'status');
      card.setAttribute('aria-live', 'polite');
      card.className = 'clay-card';
      card.style.cssText =
        'padding:24px 20px;text-align:center;margin-bottom:14px;background:var(--ac-surface);border:1.5px solid var(--ac-brand);color:var(--ac-ink);';
      card.innerHTML =
        '<div style="font-size:15px;font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">Đang mở nội dung…</div><div style="font-size:12.5px;color:var(--ac-muted);">Vui lòng chờ trong giây lát.</div>';
      mainSlot.replaceChildren(card);
    }
  }, 360);
  return () => {
    window.clearTimeout(barTimer);
    window.clearTimeout(cardTimer);
    if (bar) {
      bar.remove();
      bar = null;
    } else {
      document.querySelector('[data-route-loading-bar]')?.remove();
    }
    if (card) {
      card.remove();
      card = null;
    }
  };
}

/**
 * MỚI-12H: Dừng triệt để mọi âm thanh MP3, Web Speech API (`speechSynthesis`) và thẻ `<audio>` rời
 * mỗi khi chuyển màn hình hoặc dừng router để tiếng màn cũ không bao giờ lẫn sang màn mới.
 */
export function stopAllRouteAudio(): void {
  try {
    audioService.stop();
  } catch {
    // ignore audio stop error
  }
  try {
    stopLangSpeech();
  } catch {
    // ignore speech stop error
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speechSynthesis cancel error
    }
  }
  if (typeof document !== 'undefined') {
    document.querySelectorAll('audio').forEach((el) => {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore stray audio element error
      }
    });
  }
}

function isRecoverableDbError(err: unknown): boolean {
  if (!err) return false;
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err);
  return /InvalidStateError|TransactionInactiveError|AbortError|VersionError|UnknownError|DataError|NotFoundError/i.test(name) ||
    /indexeddb|idb|database|object store|transaction|closing|connection/i.test(msg);
}

let currentCleanup: (() => void) | null = null;
let teardownActiveRouter: (() => void) | null = null;
let activeNavPromise: Promise<void> | null = null;
let navSeq = 0;
let lastReturnableRouteHash: string | null = null;
let activeFocusBackHref: string | null = null;

function isReturnableAppRoute(hash: string): boolean {
  const { parts } = parseHashRoute(hash);
  if (parts.length === 0) return false;
  const p0 = parts[0];
  if (
    p0 === 'path' ||
    p0 === 'dictionary' ||
    p0 === 'review' ||
    p0 === 'profile' ||
    p0 === 'leaderboard' ||
    p0 === 'hanzi-lab' ||
    p0 === 'pinyin-lab' ||
    p0 === 'parents' ||
    p0 === 'for-parents' ||
    p0 === 'privacy' ||
    p0 === 'terms' ||
    p0 === 'status' ||
    p0 === 'download' ||
    p0 === 'ai-tutor' ||
    p0 === 'mastery-path' ||
    p0 === 'mastery' ||
    p0 === 'band-readings' ||
    p0 === 'genz-lab' ||
    p0 === 'pyramid' ||
    p0 === 'exam-hall'
  ) {
    return true;
  }
  if ((p0 === 'stories' || p0 === 'radio' || p0 === 'songs') && parts.length === 1) {
    return true;
  }
  if (p0 === 'en' || p0 === 'ja') {
    const p1 = parts[1] ?? 'path';
    if (p1 === 'path' || p1 === 'phonics' || p1 === 'kana' || p1 === 'kanji' || p1 === 'lab' || p1 === 'ai-tutor' || p1 === 'songs') {
      return true;
    }
    if ((p1 === 'stories' || p1 === 'radio') && parts.length === 2) {
      return true;
    }
  }
  return false;
}

/**
 * D12: Trả về đúng màn hình điều hướng mà người học vừa đứng trước khi mở màn hình bài tập/chi tiết (`renderFocusShell`).
 * Nếu vào thẳng qua deep-link (không có lịch sử trước đó), rơi về `defaultFallback`.
 */
export function getFocusBackHref(defaultFallback: string): string {
  const curHash = typeof window !== 'undefined' ? window.location.hash : '';
  if (activeFocusBackHref && activeFocusBackHref.startsWith('#/') && activeFocusBackHref !== curHash) {
    return activeFocusBackHref;
  }
  return defaultFallback;
}

/** Gỡ toàn bộ listener của router hiện tại và dọn màn hình đang mở (dùng khi khởi tạo lại hoặc teardown test). */
export function stopRouter(): void {
  navSeq += 1;
  lastReturnableRouteHash = null;
  activeFocusBackHref = null;
  if (teardownActiveRouter) {
    try {
      teardownActiveRouter();
    } catch {
      // ignore teardown error
    }
    teardownActiveRouter = null;
  }
  if (currentCleanup) {
    try {
      currentCleanup();
    } catch {
      // ignore cleanup error
    }
    currentCleanup = null;
  }
  stopAllRouteAudio();
  activeNavPromise = null;
}

/**
 * Chờ deterministically cho tới khi lượt điều hướng hiện tại (gồm `ensureSettings`, `safeDynamicImport`,
 * hàm `render*Screen` và mọi redirect đổi hash phát sinh trong lúc điều hướng) hoàn tất hẳn.
 */
export async function waitForRouterIdle(): Promise<void> {
  // Nhường 1 tick để các sự kiện `hashchange` nội sinh (vd. happy-dom / browser) kịp kích hoạt `navigate()`.
  await new Promise((r) => setTimeout(r, 0));
  while (activeNavPromise) {
    const pending = activeNavPromise;
    await pending;
    await new Promise((r) => setTimeout(r, 0));
  }
}

async function safeDynamicImport<T>(loader: () => Promise<T>): Promise<T> {
  try {
    return await loader();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg)) {
      try {
        const key = 'yubao-chunk-reload-v1';
        if (safeSessionGetItem(key) !== '1') {
          safeSessionSetItem(key, '1');
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
    throw err;
  }
}

export function parseHashRoute(hash: string): { parts: string[]; query: URLSearchParams } {
  const raw = (hash || '#/').replace(/^#/, '');
  const qIdx = raw.indexOf('?');
  const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
  return {
    parts: pathPart.split('/').filter(Boolean),
    query: new URLSearchParams(queryPart),
  };
}

export async function startRouter(root: HTMLElement): Promise<void> {
  // Gỡ sạch listener cũ (nếu startRouter được gọi lại) để tránh rò rỉ listener & tranh chấp navSeq
  stopRouter();

  try {
    await ensureSettings();
    document.documentElement.dataset.theme = 'light';
  } catch {
    resetDbHandle();
    try {
      await ensureSettings();
    } catch {
      // ignore
    }
    document.documentElement.dataset.theme = 'light';
  }

  let activeNavHash: string | null = null;
  const teardownAssistive = installYubaoAssistiveCallButton();

  const navigate = async (allowDbRetry = true) => {
    const seq = ++navSeq;
    const navTargetHash = window.location.hash;
    activeNavHash = navTargetHash;
    const run = (async () => {
      if (currentCleanup) {
        try {
          currentCleanup();
        } catch {
          // ignore cleanup error
        }
        currentCleanup = null;
      }
      // MỚI-12H: Dừng sạch mọi luồng phát âm thanh & Web Speech của màn hình cũ trước khi dựng màn mới
      stopAllRouteAudio();
      // Quét sạch mọi thanh phản hồi / modal rò rỉ khi chuyển sang trang khác
      // (GIỮ LẠI AuthModal báo lỗi Google Redirect và GIỮ LẠI ParentGateModal nếu chỉ re-render cùng route).
      if (typeof document !== 'undefined') {
        const isSameRouteRerender = Boolean(root.dataset.route && root.dataset.route === (navTargetHash || '#/'));
        if (!isSameRouteRerender) {
          closeWellnessBreakModal();
        }
        const modalSelector = isSameRouteRerender
          ? '.feedback-bar, .yw-guidebook-modal:not([data-auth-redirect-error="1"]):not([data-parent-gate-modal="1"]):not([data-wellness-break-modal="1"])'
          : '.feedback-bar, .yw-guidebook-modal:not([data-auth-redirect-error="1"])';
        document.querySelectorAll(modalSelector).forEach((el) => el.remove());
      }

      const curHashForHistory = window.location.hash || '#/';
      const { parts } = parseHashRoute(curHashForHistory);
      if (isReturnableAppRoute(curHashForHistory)) {
        activeFocusBackHref = null;
      } else if (lastReturnableRouteHash && lastReturnableRouteHash !== curHashForHistory) {
        activeFocusBackHref = lastReturnableRouteHash;
      }

      const stopLoadingBar = showRouteLoadingIndicator(root);
      try {
        let cleanup: (() => void) | void = undefined;
        const curSettings = await ensureSettings();
        if (seq !== navSeq) return;
        // V4 Light Frosted Backdrops: luôn đồng bộ dataset.theme = 'light' để tránh tài khoản cũ có theme='dark' bị chữ nhạt trên nền trắng ở Chặng 0
        const storedTheme = safeStorageGetItem('yubao-lang-theme');
        document.documentElement.dataset.theme = 'light';
        if (storedTheme !== 'light') {
          safeStorageSetItem('yubao-lang-theme', 'light', 'router:syncTheme');
        }
        // Wave 15 (Mục 5): Áp cỡ chữ lớn +15% & trợ năng xuyên suốt MỌI màn hình gồm cả thi thử, 404 và thẻ khoá
        applyAccessibilityDocumentClasses();
        void syncYubaoAssistiveCallButton({ hash: curHashForHistory, settings: curSettings }).catch(() => {});

        const effectiveAgeBand = resolveEffectiveAgeBand(curSettings);
        const isPreschoolProfile = effectiveAgeBand === '4-6';
        const rosterSnap = loadFamilyRoster();
        const hasExistingProfile = Boolean(curSettings.ageBand);
        const hasChildInRoster = rosterSnap.profiles.some((p) => isChildAgeBand(p.ageBand));
        const needsOnboarding = !curSettings.onboardingDone && !hasExistingProfile;

        if (parts.length === 0) {
          if (needsOnboarding) {
            const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderOnboardingScreen(root);
          } else if (curSettings.activeLang === 'en' || curSettings.activeLang === 'ja') {
            window.location.hash = `#/${curSettings.activeLang}/path`;
            return;
          } else {
            window.location.hash = '#/path';
            return;
          }
        } else if (parts[0] === 'welcome' || parts[0] === 'onboarding') {
          // GỐC 1 & 2: Chặn trẻ em (4–6 / 7–11) tự mở #/welcome hoặc bấm Back để nhảy sang nhóm tuổi 12+/Người lớn không qua Cổng phụ huynh!
          const bypassFromGate = safeSessionGetItem('yubao-re-onboard-verified') === '1';
          if (bypassFromGate) {
            safeSessionRemoveItem('yubao-re-onboard-verified');
          }
          if (!needsOnboarding && (isChildAgeBand(effectiveAgeBand) || hasChildInRoster) && !bypassFromGate) {
            const backHref =
              curSettings.activeLang === 'en' || curSettings.activeLang === 'ja'
                ? `#/${curSettings.activeLang}/path`
                : '#/path';
            root.innerHTML = `
              <div class="yw-study-stage" style="min-height:100vh;padding:24px 16px;background:var(--ac-bg);">
                <div data-welcome-parent-gate-locked="1" style="max-width:520px;margin:32px auto;padding:28px 24px;text-align:center;" class="clay-card">
                  <div class="yw-room-pill" style="margin-bottom:10px;">Cổng xác minh phụ huynh</div>
                  <h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">Cần phụ huynh xác nhận để đổi nhóm tuổi</h1>
                  <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
                    Thiết bị đang có hồ sơ trẻ em nên không thể tự mở trang chọn lại nhóm tuổi. Phụ huynh hãy xác minh phép tính để mở lại nhé.
                  </p>
                  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                    <button type="button" class="btn btn-comm" data-welcome-unlock-gate>Xác minh phụ huynh</button>
                    <a href="${escapeHtml(backHref)}" class="btn btn-soft">Quay về Lộ trình</a>
                  </div>
                </div>
              </div>
            `;
            let innerOnboardingCleanup: (() => void) | null = null;
            cleanup = () => {
              innerOnboardingCleanup?.();
              innerOnboardingCleanup = null;
            };
            root.querySelector('[data-welcome-unlock-gate]')?.addEventListener('click', () => {
              openParentGateModal({
                actionLabelVi: 'mở lại màn hình chọn nhóm tuổi & ngôn ngữ',
                requireFresh: true,
                onPass: async () => {
                  const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
                  if (seq !== navSeq) return;
                  innerOnboardingCleanup?.();
                  innerOnboardingCleanup = await renderOnboardingScreen(root);
                },
              });
            });
          } else {
            const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderOnboardingScreen(root);
          }
        } else if (parts[0] === 'leaderboard') {
          const { renderLeaderboardScreen } = await safeDynamicImport(() => import('./screens/LeaderboardScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderLeaderboardScreen(root);
        } else if (parts[0] === 'profile') {
          const { renderProfileScreen } = await safeDynamicImport(() => import('./screens/ProfileScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderProfileScreen(root);
        } else if (parts[0] === 'for-parents') {
          const { renderForParentsScreen } = await safeDynamicImport(() => import('./screens/ForParentsScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderForParentsScreen(root);
        } else if (parts[0] === 'privacy') {
          const { renderPrivacyScreen } = await safeDynamicImport(() => import('./screens/PrivacyScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderPrivacyScreen(root);
        } else if (parts[0] === 'terms') {
          const { renderTermsScreen } = await safeDynamicImport(() => import('./screens/TermsScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderTermsScreen(root);
        } else if (parts[0] === 'parents') {
          const { renderParentAreaScreen } = await safeDynamicImport(() => import('./screens/ParentAreaScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderParentAreaScreen(root);
        } else if (parts[0] === 'status') {
          const { renderStatusScreen } = await safeDynamicImport(() => import('./screens/StatusScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderStatusScreen(root);
        } else if (parts[0] === 'download') {
          const { renderDownloadAppScreen } = await safeDynamicImport(() => import('./screens/DownloadAppScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderDownloadAppScreen(root);
        } else if (parts[0] === 'native-auth') {
          const { renderNativeAuthBridgeScreen } = await safeDynamicImport(() => import('./screens/NativeAuthBridgeScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderNativeAuthBridgeScreen(root);
        } else if (parts[0] === 'dictionary') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const qIdx = curHashForHistory.indexOf('?');
          const initialQ = qIdx >= 0 ? new URLSearchParams(curHashForHistory.slice(qIdx + 1)).get('q') ?? '' : '';
          const { renderDictionaryScreen } = await safeDynamicImport(() => import('./screens/DictionaryScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderDictionaryScreen(root, initialQ);
        } else if (parts[0] === 'review') {
          const { renderReviewScreen } = await safeDynamicImport(() => import('./screens/ReviewScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderReviewScreen(root);
        } else if (parts[0] === 'ai-tutor') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'ai-tutor', 'Trợ lý luyện hội thoại', '#/path');
          } else if (!isFeatureEnabled('aiTutor')) {
            renderDisabledFeatureCard(root, 'aiTutor', 'Trợ lý luyện hội thoại', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderAiTutorScreen } = await safeDynamicImport(() => import('./screens/AiTutorScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderAiTutorScreen(root, 'zh');
          }
        } else if (parts[0] === 'mock-test') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'mock-test', 'Kiểm tra tổng hợp', '#/path');
          } else if (!isFeatureEnabled('mockTest')) {
            renderDisabledFeatureCard(root, 'mockTest', 'Kiểm tra tổng hợp', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderMockTestScreen } = await safeDynamicImport(() => import('./screens/MockTestScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderMockTestScreen(root, 'zh');
          }
        } else if (parts[0] === 'mastery-path' || parts[0] === 'mastery' || parts[0] === 'genz-lab' || parts[0] === 'band-readings') {
          if (isPreschoolProfile || (parts[0] === 'genz-lab' && isChildAgeBand(effectiveAgeBand))) {
            renderPreschoolBlockedCard(
              root,
              parts[0],
              parts[0] === 'genz-lab' ? 'Chặng Gen Z / Hot mạng Trung' : 'Lộ trình 10 Bậc',
              '#/path',
            );
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderMasteryAndGenZScreen } = await safeDynamicImport(() => import('./screens/MasteryAndGenZScreen'));
            if (seq !== navSeq) return;
            const initialTab = parts[0] === 'genz-lab' ? 'genz' : parts[0] === 'band-readings' ? 'readings' : 'mastery';
            const bandArg = parts[0] === 'band-readings' && parts[1] ? Number(parts[1]) : undefined;
            cleanup = await renderMasteryAndGenZScreen(root, initialTab, bandArg);
          }
        } else if (parts[0] === 'pyramid') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'pyramid', 'Kim Tự Tháp 1→2→3→4+ chữ', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderPyramidPathScreen } = await safeDynamicImport(() => import('./screens/PyramidPathScreen'));
            if (seq !== navSeq) return;
            const qIdx = curHashForHistory.indexOf('?');
            const qParams = qIdx >= 0 ? new URLSearchParams(curHashForHistory.slice(qIdx + 1)) : undefined;
            cleanup = await renderPyramidPathScreen(root, qParams);
          }
        } else if (parts[0] === 'pyramid-lesson') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'pyramid-lesson', 'Bài học Kim Tự Tháp', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const modeArg = parts[1] || 'goal';
            const goalArg = parts[2] || 'travel_crash';
            const unitArg = Number(parts[3]) || 1;
            const qIdx = curHashForHistory.indexOf('?');
            const qParams = qIdx >= 0 ? new URLSearchParams(curHashForHistory.slice(qIdx + 1)) : undefined;
            const { renderPyramidLessonScreen } = await safeDynamicImport(() => import('./screens/PyramidPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderPyramidLessonScreen(root, modeArg, goalArg, unitArg, qParams);
          }
        } else if (parts[0] === 'band-lesson') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'band-lesson', 'Bài học Lộ trình 10 Bậc', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const bNum = Number(parts[1]) || 1;
            const uNum = Number(parts[2]) || 1;
            const { renderBandLessonScreen } = await safeDynamicImport(() => import('./screens/BandLessonScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderBandLessonScreen(root, bNum, uNum);
          }
        } else if (parts[0] === 'exam-hall') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'exam-hall', 'Phòng Thi Thực Tế Yubao', '#/path');
          } else {
            const rawLang = parts[1];
            const examLang = rawLang === 'en' || rawLang === 'ja' || rawLang === 'zh' ? rawLang : (curSettings.activeLang ?? 'zh');
            const examBand = Number(parts[2] ?? parts[1]) || 1;
            const { renderExamHallScreen } = await safeDynamicImport(() => import('./screens/ExamHallScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderExamHallScreen(root, examLang, examBand);
          }
        } else if (parts[0] === 'cam') {
          const { renderCompanionCameraScreen } = await safeDynamicImport(() => import('./screens/CompanionCameraScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderCompanionCameraScreen(root, parts[1] ?? 'DEMO');
        } else if (parts[0] === 'verify') {
          const { renderCertificateVerifyScreen } = await safeDynamicImport(() => import('./screens/CertificateVerifyScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderCertificateVerifyScreen(root, parts[1] ?? 'DEMO');
        } else if (parts[0] === 'en' || parts[0] === 'ja') {
          const lang = parts[0];
          // GỐC 1: Luôn await đồng bộ activeLang trước khi dựng màn để tiêu đề trường, thanh bên & route dùng chung (#/review, #/profile) luôn khớp 100%
          if (curSettings.activeLang !== lang) await saveSettings({ activeLang: lang }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const sub = parts[1] ?? 'path';
          const langHome = `#/${lang}/path`;
          if (sub === 'path') {
            const { renderLangPathScreen } = await safeDynamicImport(() => import('./screens/LangPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangPathScreen(root, lang);
          } else if (sub === 'foundation') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, `${lang}-foundation`, 'Chặng nền tảng chữ viết', langHome);
            } else {
              const { renderFoundationLessonScreen } = await safeDynamicImport(() => import('./screens/FoundationLessonScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderFoundationLessonScreen(root, lang, Number(parts[2]) || 1);
            }
          } else if (sub === 'lesson' || sub === 'unit' || sub === 'legendary' || sub === 'mistakes' || sub === 'placement' || sub === 'recover-heart') {
            const targetUnitId = Number(parts[2]) || 1;
            const targetStage = (targetUnitId <= 4 ? 1 : targetUnitId <= 8 ? 2 : targetUnitId <= 12 ? 3 : 4) as 1 | 2 | 3 | 4;
            const curProgress = await ensureProgress().catch(() => ({ completedLessons: [] as string[] }));
            const langStageUnlock = getStageUnlockStatus(lang, curSettings, curProgress);
            const isUnitRoute = sub === 'lesson' || sub === 'unit';
            if (
              isPreschoolProfile &&
              (sub === 'placement' ||
                sub === 'legendary' ||
                (isUnitRoute && (!isTopicAllowedForPreschool(lang, targetUnitId, 'lesson') || !isUnitAllowedForAgeBand(lang, targetStage, targetUnitId, effectiveAgeBand))))
            ) {
              renderPreschoolBlockedCard(
                root,
                `${lang}-${sub}`,
                sub === 'placement' ? 'Kiểm tra xếp cấp' : sub === 'legendary' ? 'Thử thách Huyền Thoại' : `Chủ đề ${targetUnitId}`,
                langHome,
              );
            } else if ((isUnitRoute || sub === 'legendary') && !langStageUnlock.isStageUnlocked(targetStage)) {
              // Wave 15+16 (Mục 9): Chặn đi thẳng URL vào bài thuộc Chặng đang khoá (vd #/ja/lesson/16/1 hoặc #/ja/unit/16/1)
              renderStageLockedCard(root, targetStage, langStageUnlock.lockReasonVi(targetStage), langHome);
            } else {
              const { renderLangLessonScreen } = await safeDynamicImport(() => import('./screens/LangLessonScreen'));
              if (seq !== navSeq) return;
              if (sub === 'mistakes') cleanup = await renderLangLessonScreen(root, { lang, mode: 'mistakes' });
              else if (sub === 'recover-heart') cleanup = await renderLangLessonScreen(root, { lang, mode: 'recover-heart' });
              else if (sub === 'placement') cleanup = await renderLangLessonScreen(root, { lang, mode: 'placement' });
              else if (sub === 'legendary') cleanup = await renderLangLessonScreen(root, { lang, mode: 'legendary', unitId: targetUnitId });
              else cleanup = await renderLangLessonScreen(root, { lang, mode: 'unit', unitId: targetUnitId, stepIndex: Number(parts[3]) || 1 });
            }
          } else if (sub === 'match-madness') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, `${lang}-match-madness`, 'Ghép cặp 60 giây', langHome);
            } else if (!isFeatureEnabled('matchMadness')) {
              renderDisabledFeatureCard(root, 'matchMadness', 'Ghép cặp 60 giây', langHome);
            } else {
              const { renderLangMatchMadnessScreen } = await safeDynamicImport(() => import('./screens/LangMatchMadnessScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderLangMatchMadnessScreen(root, lang);
            }
          } else if (sub === 'phonics' || sub === 'kana' || sub === 'kanji' || sub === 'lab') {
            const mode = sub === 'lab' ? (lang === 'en' ? 'en-phonics' : 'ja-kana') : sub === 'phonics' ? 'en-phonics' : sub === 'kana' ? 'ja-kana' : 'ja-kanji';
            if (isPreschoolProfile && (mode === 'en-phonics' || mode === 'ja-kanji' || mode === 'ja-kana')) {
              renderPreschoolBlockedCard(
                root,
                mode,
                mode === 'en-phonics' ? 'Phòng 44 Âm IPA & Thì' : mode === 'ja-kanji' ? 'Phòng luyện Kanji' : 'Bảng chữ Kana & Chia thể',
                langHome,
              );
            } else {
              const { renderLangLabScreen } = await safeDynamicImport(() => import('./screens/LangLabScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderLangLabScreen(root, mode);
            }
          } else if (sub === 'stories') {
            const targetId = parts[2] ? Number(parts[2]) || undefined : undefined;
            const targetStage = targetId ? ((targetId <= 4 ? 1 : targetId <= 8 ? 2 : targetId <= 12 ? 3 : 4) as 1 | 2 | 3 | 4) : 1;
            const curProgressSt = targetId ? await ensureProgress().catch(() => ({ completedLessons: [] as string[] })) : null;
            const stUnlock = curProgressSt ? getStageUnlockStatus(lang, curSettings, curProgressSt) : null;
            if (isPreschoolProfile && targetId && !isTopicAllowedForPreschool(lang, targetId, 'story')) {
              renderPreschoolBlockedCard(root, `${lang}-story-${targetId}`, `Truyện Chủ đề ${targetId}`, `#/${lang}/stories`);
            } else if (targetId && stUnlock && !stUnlock.isStageUnlocked(targetStage)) {
              renderStageLockedCard(root, targetStage, stUnlock.lockReasonVi(targetStage), `#/${lang}/stories`);
            } else if (!isFeatureEnabled('stories')) {
              renderDisabledFeatureCard(root, 'stories', 'Truyện tương tác', langHome);
            } else {
              const { renderLangStoriesScreen } = await safeDynamicImport(() => import('./screens/LangStoriesScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderLangStoriesScreen(root, lang, targetId);
            }
          } else if (sub === 'radio') {
            const targetId = parts[2] ? Number(parts[2]) || undefined : undefined;
            const targetStage = targetId ? ((targetId <= 4 ? 1 : targetId <= 8 ? 2 : targetId <= 12 ? 3 : 4) as 1 | 2 | 3 | 4) : 1;
            const curProgressRd = targetId ? await ensureProgress().catch(() => ({ completedLessons: [] as string[] })) : null;
            const rdUnlock = curProgressRd ? getStageUnlockStatus(lang, curSettings, curProgressRd) : null;
            if (isPreschoolProfile && targetId && !isTopicAllowedForPreschool(lang, targetId, 'radio')) {
              renderPreschoolBlockedCard(root, `${lang}-radio-${targetId}`, `Radio Chủ đề ${targetId}`, `#/${lang}/radio`);
            } else if (targetId && rdUnlock && !rdUnlock.isStageUnlocked(targetStage)) {
              renderStageLockedCard(root, targetStage, rdUnlock.lockReasonVi(targetStage), `#/${lang}/radio`);
            } else if (!isFeatureEnabled('radio')) {
              renderDisabledFeatureCard(root, 'radio', 'Radio & Nhập vai', langHome);
            } else {
              const { renderLangRadioScreen } = await safeDynamicImport(() => import('./screens/LangRadioScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderLangRadioScreen(root, lang, targetId);
            }
          } else if (sub === 'songs') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, `${lang}-songs`, 'Học qua lời bài hát', langHome);
            } else {
              const { renderSongLabScreen } = await safeDynamicImport(() => import('./screens/SongLabScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderSongLabScreen(root, lang, parts[2] || undefined);
            }
          } else if (sub === 'ai-tutor') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, `${lang}-ai-tutor`, 'Trợ lý luyện hội thoại', langHome);
            } else if (!isFeatureEnabled('aiTutor')) {
              renderDisabledFeatureCard(root, 'aiTutor', 'Trợ lý luyện hội thoại', langHome);
            } else {
              const { renderAiTutorScreen } = await safeDynamicImport(() => import('./screens/AiTutorScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderAiTutorScreen(root, lang);
            }
          } else if (sub === 'mock-test') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, `${lang}-mock-test`, 'Kiểm tra tổng hợp', langHome);
            } else if (!isFeatureEnabled('mockTest')) {
              renderDisabledFeatureCard(root, 'mockTest', 'Kiểm tra tổng hợp', langHome);
            } else {
              const { renderMockTestScreen } = await safeDynamicImport(() => import('./screens/MockTestScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderMockTestScreen(root, lang);
            }
          } else {
            const { renderLangPathScreen } = await safeDynamicImport(() => import('./screens/LangPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangPathScreen(root, lang);
          }
        } else if (parts[0] === 'path') {
          const explicitSchoolSwitch = safeSessionGetItem('yubao-explicit-school-switch') === '1';
          if (explicitSchoolSwitch) {
            safeSessionRemoveItem('yubao-explicit-school-switch');
          }
          const isLegalOnlyOrigin = Boolean(
            lastReturnableRouteHash && /^#\/(for-parents|privacy|terms)(\/|\?|$)/i.test(lastReturnableRouteHash),
          );
          // Chặn người dùng mới tinh tự điền #/path hoặc đi vòng qua trang pháp lý/phụ huynh bỏ qua Onboarding; nhưng nếu đã có hồ sơ/độ tuổi hoặc bấm chuyển ngôn ngữ (vd "Hoa") thì vào thẳng lộ trình giữ nguyên tuổi & hồ sơ.
          if (needsOnboarding && !explicitSchoolSwitch && (!lastReturnableRouteHash || isLegalOnlyOrigin)) {
            const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderOnboardingScreen(root);
          } else {
            const patch: Partial<typeof curSettings> = {};
            if (curSettings.activeLang !== 'zh') patch.activeLang = 'zh';
            if (!curSettings.onboardingDone || (curSettings.onboardingVersion ?? 0) < CURRENT_ONBOARDING_VERSION) {
              patch.onboardingDone = true;
              patch.onboardingVersion = CURRENT_ONBOARDING_VERSION;
            }
            if (Object.keys(patch).length > 0) {
              await saveSettings(patch, { isNavigation: true }).catch(() => {});
            }
            if (seq !== navSeq) return;
            const { renderLearningPathScreen } = await safeDynamicImport(() => import('./screens/LearningPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLearningPathScreen(root);
          }
        } else if (parts[0] === 'duo') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          if (parts[1] === 'foundation') {
            if (isPreschoolProfile) {
              renderPreschoolBlockedCard(root, 'zh-foundation', 'Chặng nền tảng chữ viết', '#/path');
            } else {
              const { renderFoundationLessonScreen } = await safeDynamicImport(() => import('./screens/FoundationLessonScreen'));
              if (seq !== navSeq) return;
              cleanup = await renderFoundationLessonScreen(root, 'zh', Number(parts[2]) || 1);
            }
          } else {
            const isSpecialDuoMode =
              parts[1] === 'mistakes' || parts[1] === 'recover-heart' || parts[1] === 'placement';
            const isTopicDuoMode = !isSpecialDuoMode;
            const topicNum = Number(parts[2] ?? parts[1]) || 1;
            const zhTargetStage = (topicNum <= 8 ? 1 : topicNum <= 16 ? 2 : topicNum <= 24 ? 3 : 4) as 1 | 2 | 3 | 4;
            const curProgressZh = await ensureProgress().catch(() => ({ completedLessons: [] as string[] }));
            const zhStageUnlock = getStageUnlockStatus('zh', curSettings, curProgressZh);
            if (
              isPreschoolProfile &&
              (parts[1] === 'placement' ||
                parts[1] === 'legendary' ||
                parts[1] === 'components' ||
                (isTopicDuoMode && (!isTopicAllowedForPreschool('zh', topicNum, 'lesson') || !isUnitAllowedForAgeBand('zh', zhTargetStage, topicNum, effectiveAgeBand))))
            ) {
              renderPreschoolBlockedCard(
                root,
                `zh-${parts[1] || 'unit'}`,
                parts[1] === 'placement'
                  ? 'Kiểm tra xếp cấp'
                  : parts[1] === 'legendary'
                    ? 'Thử thách Huyền Thoại'
                    : parts[1] === 'components'
                      ? 'Cấu tạo chữ Hán'
                      : topicNum < 100
                        ? `Chủ đề ${topicNum}`
                        : 'Bài học nâng cao',
                '#/path',
              );
            } else if (isTopicDuoMode && !zhStageUnlock.isStageUnlocked(zhTargetStage)) {
              // Wave 15+16 (Mục 9): Chặn đi thẳng URL vào bài Trung thuộc Chặng đang khoá (kể cả dạng rút gọn #/duo/25)
              renderStageLockedCard(root, zhTargetStage, zhStageUnlock.lockReasonVi(zhTargetStage), '#/path');
            } else {
              const { renderDuoLessonScreen } = await safeDynamicImport(() => import('./screens/DuoLessonScreen'));
              if (seq !== navSeq) return;
              if (parts[1] === 'mistakes') cleanup = await renderDuoLessonScreen(root, { mode: 'mistakes' });
              else if (parts[1] === 'recover-heart') cleanup = await renderDuoLessonScreen(root, { mode: 'recover-heart' });
              else if (parts[1] === 'placement') cleanup = await renderDuoLessonScreen(root, { mode: 'placement' });
              else if (parts[1] === 'legendary') cleanup = await renderDuoLessonScreen(root, { mode: 'legendary', topicId: Number(parts[2]) || 1 });
              else if (parts[1] === 'components') cleanup = await renderDuoLessonScreen(root, { mode: 'components', topicId: Number(parts[2]) || 1 });
              else cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: topicNum, lessonIndex: Number(parts[3]) || 1 });
            }
          }
        } else if (parts[0] === 'hanzi-lab') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'hanzi-lab', 'Xưởng Hán tự & Bộ thủ', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderHanziLabScreen } = await safeDynamicImport(() => import('./screens/HanziLabScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderHanziLabScreen(root);
          }
        } else if (parts[0] === 'pinyin-lab') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'pinyin-lab', 'Phòng Pinyin & Thanh điệu', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderPinyinLabScreen } = await safeDynamicImport(() => import('./screens/PinyinLabScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderPinyinLabScreen(root);
          }
        } else if (parts[0] === 'songs') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'zh-songs', 'Học qua lời bài hát', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderSongLabScreen } = await safeDynamicImport(() => import('./screens/SongLabScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderSongLabScreen(root, 'zh', parts[1] || undefined);
          }
        } else if (parts[0] === 'stories') {
          const targetId = parts[1] ? Number(parts[1]) || undefined : undefined;
          const zhSt = targetId && targetId < 100 ? ((targetId <= 8 ? 1 : targetId <= 16 ? 2 : targetId <= 24 ? 3 : 4) as 1 | 2 | 3 | 4) : 1;
          const curProgressZhSt = targetId && targetId < 100 ? await ensureProgress().catch(() => ({ completedLessons: [] as string[] })) : null;
          const zhStUnlock = curProgressZhSt ? getStageUnlockStatus('zh', curSettings, curProgressZhSt) : null;
          if (isPreschoolProfile && targetId && !isTopicAllowedForPreschool('zh', targetId, 'story')) {
            renderPreschoolBlockedCard(root, `zh-story-${targetId}`, `Truyện Chủ đề ${targetId}`, '#/stories');
          } else if (targetId && targetId < 100 && zhStUnlock && !zhStUnlock.isStageUnlocked(zhSt)) {
            renderStageLockedCard(root, zhSt, zhStUnlock.lockReasonVi(zhSt), '#/path');
          } else if (!isFeatureEnabled('stories')) {
            renderDisabledFeatureCard(root, 'stories', 'Truyện tương tác', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderStoriesScreen } = await safeDynamicImport(() => import('./screens/StoriesScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderStoriesScreen(root, targetId);
          }
        } else if (parts[0] === 'radio') {
          const targetId = parts[1] ? Number(parts[1]) || undefined : undefined;
          const zhRd = targetId && targetId < 100 ? ((targetId <= 8 ? 1 : targetId <= 16 ? 2 : targetId <= 24 ? 3 : 4) as 1 | 2 | 3 | 4) : 1;
          const curProgressZhRd = targetId && targetId < 100 ? await ensureProgress().catch(() => ({ completedLessons: [] as string[] })) : null;
          const zhRdUnlock = curProgressZhRd ? getStageUnlockStatus('zh', curSettings, curProgressZhRd) : null;
          if (isPreschoolProfile && targetId && !isTopicAllowedForPreschool('zh', targetId, 'radio')) {
            renderPreschoolBlockedCard(root, `zh-radio-${targetId}`, `Radio Chủ đề ${targetId}`, '#/radio');
          } else if (targetId && targetId < 100 && zhRdUnlock && !zhRdUnlock.isStageUnlocked(zhRd)) {
            renderStageLockedCard(root, zhRd, zhRdUnlock.lockReasonVi(zhRd), '#/path');
          } else if (!isFeatureEnabled('radio')) {
            renderDisabledFeatureCard(root, 'radio', 'Radio & Nhập vai', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderRadioScreen } = await safeDynamicImport(() => import('./screens/RadioScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderRadioScreen(root, targetId);
          }
        } else if (parts[0] === 'match-madness') {
          if (isPreschoolProfile) {
            renderPreschoolBlockedCard(root, 'match-madness', 'Ghép cặp 60 giây', '#/path');
          } else if (!isFeatureEnabled('matchMadness')) {
            renderDisabledFeatureCard(root, 'matchMadness', 'Ghép cặp 60 giây', '#/path');
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderMatchMadnessScreen } = await safeDynamicImport(() => import('./screens/MatchMadnessScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderMatchMadnessScreen(root);
          }
        } else {
          // Cụm A (P0): Không âm thầm đổi hash về #/path gây bẫy kẹt nút Back trình duyệt!
          // Hiển thị màn 404 rõ ràng kèm nút Quay lại và nút về Lộ trình học.
          const homeHref = needsOnboarding
            ? '#/welcome'
            : curSettings.activeLang === 'en' || curSettings.activeLang === 'ja'
              ? `#/${curSettings.activeLang}/path`
              : '#/path';
          root.dataset.route = `not-found:${curHashForHistory}`;
          root.innerHTML = `
            <div class="yw-study-stage" style="min-height:100vh;padding:24px 16px;background:var(--ac-bg);">
              <div data-router-not-found style="max-width:520px;margin:32px auto;padding:28px 24px;text-align:center;" class="clay-card">
                <div class="yw-room-pill" style="margin-bottom:10px;">404 · Không tìm thấy trang</div>
                <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:var(--ac-ink);">Đường dẫn này không tồn tại</h1>
                <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
                  Không tìm thấy trang <code>${escapeHtml(curHashForHistory)}</code> trên Yubao Lang. Bạn có thể quay lại trang trước hoặc về Lộ trình học.
                </p>
                <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                  <button type="button" class="btn btn-soft" data-not-found-back>← Quay lại trang trước</button>
                  <a href="${escapeHtml(homeHref)}" class="btn btn-comm" data-not-found-home>Về Lộ trình học</a>
                </div>
              </div>
            </div>
          `;
          root.querySelector('[data-not-found-back]')?.addEventListener('click', () => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              window.location.hash = homeHref;
            }
          });
          return;
        }

        if (seq !== navSeq) {
          if (typeof cleanup === 'function') cleanup();
          stopAllRouteAudio();
          return;
        }
        currentCleanup = typeof cleanup === 'function' ? cleanup : null;
        const settledHash = window.location.hash || '#/';
        const didChangeRoute = !root.dataset.route || root.dataset.route !== settledHash;
        root.dataset.route = settledHash;
        void syncYubaoAssistiveCallButton({ hash: settledHash, settings: curSettings }).catch(() => {});
        if (isReturnableAppRoute(settledHash)) {
          lastReturnableRouteHash = settledHash;
        }
        // PHẦN 3: Chuyển cảnh mượt CSS thuần ~280ms (tôn trọng prefers-reduced-motion) & cuộn về đầu trang
        if (didChangeRoute && typeof window !== 'undefined') {
          const animTarget =
            root.querySelector<HTMLElement>('[data-shell-body]') ??
            (root.firstElementChild as HTMLElement | null);
          if (animTarget) {
            animTarget.classList.remove('yb-screen-enter');
            animTarget.classList.add('yb-screen-enter');
          }
          try {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
          } catch {
            try {
              window.scrollTo(0, 0);
            } catch {
              // ignore in non-browser DOM mocks
            }
          }
          if (typeof document !== 'undefined') {
            if (document.documentElement) document.documentElement.scrollTop = 0;
            if (document.body) document.body.scrollTop = 0;
            document.querySelectorAll<HTMLElement>('.ac-main, .yw-study-stage').forEach((el) => {
              el.scrollTop = 0;
            });
          }
        }
      } catch (err) {
        if (seq !== navSeq) return;
        // D1: Nếu gặp lỗi kết nối IndexedDB (vd. connection is closing khi đổi sang lộ trình Trung),
        // tự đặt lại kết nối DB và thử nạp lại 1 lần trong im lặng trước khi hiện màn hình lỗi.
        if (allowDbRetry && isRecoverableDbError(err)) {
          resetDbHandle();
          activeNavPromise = null;
          activeNavHash = null;
          await navigate(false);
          return;
        }
        // P0: Bản cũ giữ link chunk đã xoá sau deploy -> tự tải lại ĐÚNG 1 LẦN lấy bản mới (không lặp, không hiện lỗi tiếng Anh)
        if (isStaleChunkError(err) && attemptOneShotChunkReload()) {
          return;
        }
        const errText = formatFriendlyRouteErrorVi(err);
        const curHash = window.location.hash || '#/path';
        const fallbackHome = curHash.startsWith('#/en')
          ? '#/en/path'
          : curHash.startsWith('#/ja')
            ? '#/ja/path'
            : '#/path';
        root.dataset.route = `error:${curHash}`;
        root.innerHTML = `
          <div data-router-error-card style="max-width:540px;margin:48px auto;padding:24px;" class="clay-card">
            <h2 style="margin:0 0 8px;">Không tải được màn hình</h2>
            <p style="color:var(--ac-muted);margin:0 0 16px;line-height:1.5;">${escapeHtml(errText)}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <a href="${fallbackHome}" class="btn btn-comm" data-router-recover-home>Về Lộ trình học</a>
              <button type="button" class="btn btn-soft" data-router-retry>Thử tải lại</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:12px;border-top:1px solid var(--ac-border);font-size:12.5px;">
              <span style="color:var(--ac-muted);font-weight:600;align-self:center;">Hoặc chuyển nhanh:</span>
              <a href="#/path" class="btn btn-sm btn-soft" data-router-escape="zh">Lộ trình Trung</a>
              <a href="#/en/path" class="btn btn-sm btn-soft" data-router-escape="en">Lộ trình Anh</a>
              <a href="#/ja/path" class="btn btn-sm btn-soft" data-router-escape="ja">Lộ trình Nhật</a>
            </div>
          </div>
        `;
        const recoverTo = (targetHash: string) => {
          resetDbHandle();
          if (window.location.hash === targetHash) {
            void navigate(true);
          } else {
            window.location.hash = targetHash;
            void navigate(true);
          }
        };
        root.querySelector<HTMLAnchorElement>('[data-router-recover-home]')?.addEventListener('click', (ev) => {
          ev.preventDefault();
          recoverTo(fallbackHome);
        });
        root.querySelector<HTMLButtonElement>('[data-router-retry]')?.addEventListener('click', () => {
          resetDbHandle();
          if (isStaleChunkError(err)) {
            clearChunkReloadCooldown();
            if (attemptOneShotChunkReload()) return;
          }
          void navigate(true);
        });
        root.querySelectorAll<HTMLAnchorElement>('[data-router-escape]').forEach((link) => {
          link.addEventListener('click', (ev) => {
            const href = link.getAttribute('href');
            if (!href) return;
            ev.preventDefault();
            recoverTo(href);
          });
        });
      } finally {
        stopLoadingBar();
      }
    })();

    activeNavPromise = run;
    try {
      await run;
    } finally {
      if (activeNavPromise === run) {
        activeNavPromise = null;
        activeNavHash = null;
        // Nếu URL hash đã đổi trong lúc màn cũ đang nạp dở -> lập tức điều hướng tới hash mới nhất (không bỏ rơi)
        if (typeof window !== 'undefined' && window.location.hash !== navTargetHash && seq === navSeq) {
          void navigate();
        }
      }
    }
  };

  const onHashChange = () => {
    // Bỏ qua sự kiện hashchange trễ trùng đúng hash đang điều hướng dở (tránh tự huỷ navSeq giữa chừng trong happy-dom & trình duyệt)
    if (activeNavPromise && window.location.hash === activeNavHash) return;
    // Wave 19: Cắt âm thanh tức thì ngay khi đổi hash trước cả bước dựng màn kế tiếp
    stopAllRouteAudio();
    void navigate();
  };

  const onSameHashClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
    if (!anchor) return;
    if (anchor.hasAttribute('data-router-recover-home') || anchor.hasAttribute('data-router-escape')) return;
    const href = anchor.getAttribute('href');
    if (href && href === window.location.hash) {
      ev.preventDefault();
      if (root.querySelector('[data-router-error-card]') || /Không tải được màn hình|Lỗi tải nội dung/.test(root.textContent ?? '')) {
        resetDbHandle();
      }
      void navigate(true);
    }
  };

  const onLinkIntent = (ev: Event) => {
    const target = ev.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    const anchor = target.tagName === 'A' ? (target as HTMLAnchorElement) : (target.closest('a[href^="#/"]') as HTMLAnchorElement | null);
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href && href.startsWith('#/')) prefetchRouteModule(href);
  };

  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('popstate', onHashChange);
  document.addEventListener('click', onSameHashClick);
  document.addEventListener('mouseover', onLinkIntent, { passive: true });
  document.addEventListener('focusin', onLinkIntent, true);
  teardownActiveRouter = () => {
    teardownAssistive();
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener('popstate', onHashChange);
    document.removeEventListener('click', onSameHashClick);
    document.removeEventListener('mouseover', onLinkIntent);
    document.removeEventListener('focusin', onLinkIntent, true);
  };
  await navigate();
}
