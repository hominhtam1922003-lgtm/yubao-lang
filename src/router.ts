import { CURRENT_ONBOARDING_VERSION } from './services/db';
import { ensureSettings, saveSettings } from './services/srsEngine';
import { escapeHtml } from './utils/html';

let currentCleanup: (() => void) | null = null;
let teardownActiveRouter: (() => void) | null = null;
let activeNavPromise: Promise<void> | null = null;
let navSeq = 0;

/** Gỡ toàn bộ listener của router hiện tại và dọn màn hình đang mở (dùng khi khởi tạo lại hoặc teardown test). */
export function stopRouter(): void {
  navSeq += 1;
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
        if (sessionStorage.getItem(key) !== '1') {
          sessionStorage.setItem(key, '1');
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

  const settings = await ensureSettings();
  document.documentElement.dataset.theme = settings.theme;

  let activeNavHash: string | null = null;

  const navigate = async () => {
    const seq = ++navSeq;
    activeNavHash = window.location.hash;
    const run = (async () => {
      if (currentCleanup) {
        try {
          currentCleanup();
        } catch {
          // ignore cleanup error
        }
        currentCleanup = null;
      }
      // Quét sạch mọi thanh phản hồi / modal rò rỉ khi người dùng bấm nút Back trình duyệt
      if (typeof document !== 'undefined') {
        document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
      }

      const { parts } = parseHashRoute(window.location.hash);

      try {
        let cleanup: (() => void) | void = undefined;
        const curSettings = await ensureSettings();
        if (seq !== navSeq) return;

        const needsOnboarding =
          !curSettings.onboardingDone || (curSettings.onboardingVersion ?? 0) < CURRENT_ONBOARDING_VERSION;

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
          const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderOnboardingScreen(root);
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
        } else if (parts[0] === 'parents') {
          const { renderParentAreaScreen } = await safeDynamicImport(() => import('./screens/ParentAreaScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderParentAreaScreen(root);
        } else if (parts[0] === 'status') {
          const { renderStatusScreen } = await safeDynamicImport(() => import('./screens/StatusScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderStatusScreen(root);
        } else if (parts[0] === 'review') {
          const { renderReviewScreen } = await safeDynamicImport(() => import('./screens/ReviewScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderReviewScreen(root);
        } else if (parts[0] === 'ai-tutor') {
          const { renderAiTutorScreen } = await safeDynamicImport(() => import('./screens/AiTutorScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderAiTutorScreen(root, 'zh');
        } else if (parts[0] === 'mock-test') {
          const { renderMockTestScreen } = await safeDynamicImport(() => import('./screens/MockTestScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderMockTestScreen(root, 'zh');
        } else if (parts[0] === 'en' || parts[0] === 'ja') {
          const lang = parts[0];
          if (curSettings.activeLang !== lang) await saveSettings({ activeLang: lang }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const sub = parts[1] ?? 'path';
          if (sub === 'path') {
            const { renderLangPathScreen } = await safeDynamicImport(() => import('./screens/LangPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangPathScreen(root, lang);
          } else if (sub === 'foundation') {
            const { renderFoundationLessonScreen } = await safeDynamicImport(() => import('./screens/FoundationLessonScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderFoundationLessonScreen(root, lang, Number(parts[2]) || 1);
          } else if (sub === 'lesson' || sub === 'legendary' || sub === 'mistakes' || sub === 'placement' || sub === 'recover-heart') {
            const { renderLangLessonScreen } = await safeDynamicImport(() => import('./screens/LangLessonScreen'));
            if (seq !== navSeq) return;
            if (sub === 'mistakes') cleanup = await renderLangLessonScreen(root, { lang, mode: 'mistakes' });
            else if (sub === 'recover-heart') cleanup = await renderLangLessonScreen(root, { lang, mode: 'recover-heart' });
            else if (sub === 'placement') cleanup = await renderLangLessonScreen(root, { lang, mode: 'placement' });
            else if (sub === 'legendary') cleanup = await renderLangLessonScreen(root, { lang, mode: 'legendary', unitId: Number(parts[2]) || 1 });
            else cleanup = await renderLangLessonScreen(root, { lang, mode: 'unit', unitId: Number(parts[2]) || 1, stepIndex: Number(parts[3]) || 1 });
          } else if (sub === 'match-madness') {
            const { renderLangMatchMadnessScreen } = await safeDynamicImport(() => import('./screens/LangMatchMadnessScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangMatchMadnessScreen(root, lang);
          } else if (sub === 'phonics' || sub === 'kana' || sub === 'kanji' || sub === 'lab') {
            const { renderLangLabScreen } = await safeDynamicImport(() => import('./screens/LangLabScreen'));
            if (seq !== navSeq) return;
            const mode = sub === 'lab' ? (lang === 'en' ? 'en-phonics' : 'ja-kana') : sub === 'phonics' ? 'en-phonics' : sub === 'kana' ? 'ja-kana' : 'ja-kanji';
            cleanup = await renderLangLabScreen(root, mode);
          } else if (sub === 'stories') {
            const { renderLangStoriesScreen } = await safeDynamicImport(() => import('./screens/LangStoriesScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangStoriesScreen(root, lang, parts[2] ? Number(parts[2]) || undefined : undefined);
          } else if (sub === 'radio') {
            const { renderLangRadioScreen } = await safeDynamicImport(() => import('./screens/LangRadioScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangRadioScreen(root, lang, parts[2] ? Number(parts[2]) || undefined : undefined);
          } else if (sub === 'ai-tutor') {
            const { renderAiTutorScreen } = await safeDynamicImport(() => import('./screens/AiTutorScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderAiTutorScreen(root, lang);
          } else if (sub === 'mock-test') {
            const { renderMockTestScreen } = await safeDynamicImport(() => import('./screens/MockTestScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderMockTestScreen(root, lang);
          } else {
            const { renderLangPathScreen } = await safeDynamicImport(() => import('./screens/LangPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLangPathScreen(root, lang);
          }
        } else if (parts[0] === 'path') {
          // Chặn trình duyệt tự điền #/path từ lịch sử cũ bỏ qua màn hình chào & phễu 6 bước
          if (needsOnboarding) {
            const { renderOnboardingScreen } = await safeDynamicImport(() => import('./screens/OnboardingScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderOnboardingScreen(root);
          } else {
            if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
            if (seq !== navSeq) return;
            const { renderLearningPathScreen } = await safeDynamicImport(() => import('./screens/LearningPathScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderLearningPathScreen(root);
          }
        } else if (parts[0] === 'duo') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          if (parts[1] === 'foundation') {
            const { renderFoundationLessonScreen } = await safeDynamicImport(() => import('./screens/FoundationLessonScreen'));
            if (seq !== navSeq) return;
            cleanup = await renderFoundationLessonScreen(root, 'zh', Number(parts[2]) || 1);
          } else {
            const { renderDuoLessonScreen } = await safeDynamicImport(() => import('./screens/DuoLessonScreen'));
            if (seq !== navSeq) return;
            if (parts[1] === 'mistakes') cleanup = await renderDuoLessonScreen(root, { mode: 'mistakes' });
            else if (parts[1] === 'recover-heart') cleanup = await renderDuoLessonScreen(root, { mode: 'recover-heart' });
            else if (parts[1] === 'placement') cleanup = await renderDuoLessonScreen(root, { mode: 'placement' });
            else if (parts[1] === 'legendary') cleanup = await renderDuoLessonScreen(root, { mode: 'legendary', topicId: Number(parts[2]) || 1 });
            else if (parts[1] === 'components') cleanup = await renderDuoLessonScreen(root, { mode: 'components', topicId: Number(parts[2]) || 1 });
            else cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: Number(parts[2] ?? parts[1]) || 1, lessonIndex: Number(parts[3]) || 1 });
          }
        } else if (parts[0] === 'hanzi-lab') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const { renderHanziLabScreen } = await safeDynamicImport(() => import('./screens/HanziLabScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderHanziLabScreen(root);
        } else if (parts[0] === 'pinyin-lab') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const { renderPinyinLabScreen } = await safeDynamicImport(() => import('./screens/PinyinLabScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderPinyinLabScreen(root);
        } else if (parts[0] === 'stories') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const { renderStoriesScreen } = await safeDynamicImport(() => import('./screens/StoriesScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderStoriesScreen(root, parts[1] ? Number(parts[1]) || undefined : undefined);
        } else if (parts[0] === 'radio') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const { renderRadioScreen } = await safeDynamicImport(() => import('./screens/RadioScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderRadioScreen(root, parts[1] ? Number(parts[1]) || undefined : undefined);
        } else if (parts[0] === 'match-madness') {
          if (curSettings.activeLang !== 'zh') await saveSettings({ activeLang: 'zh' }, { isNavigation: true }).catch(() => {});
          if (seq !== navSeq) return;
          const { renderMatchMadnessScreen } = await safeDynamicImport(() => import('./screens/MatchMadnessScreen'));
          if (seq !== navSeq) return;
          cleanup = await renderMatchMadnessScreen(root);
        } else {
          window.location.hash = !needsOnboarding ? '#/path' : '#/welcome';
          return;
        }

        if (seq !== navSeq) {
          if (typeof cleanup === 'function') cleanup();
          return;
        }
        currentCleanup = typeof cleanup === 'function' ? cleanup : null;
        root.dataset.route = window.location.hash || '#/';
      } catch (err) {
        if (seq !== navSeq) return;
        root.innerHTML = `
          <div style="max-width:520px;margin:48px auto;padding:24px;" class="clay-card">
            <h2 style="margin:0 0 8px;">Không tải được màn hình</h2>
            <p style="color:var(--ac-muted);margin:0 0 16px;">${escapeHtml(err instanceof Error ? err.message : 'Lỗi không xác định')}</p>
            <a href="#/path" class="btn btn-comm">Về Lộ trình học</a>
          </div>
        `;
      }
    })();

    activeNavPromise = run;
    try {
      await run;
    } finally {
      if (activeNavPromise === run) {
        activeNavPromise = null;
        activeNavHash = null;
      }
    }
  };

  const onHashChange = () => {
    // Bỏ qua sự kiện hashchange trễ trùng đúng hash đang điều hướng dở (tránh tự huỷ navSeq giữa chừng trong happy-dom & trình duyệt)
    if (activeNavPromise && window.location.hash === activeNavHash) return;
    void navigate();
  };

  const onSameHashClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href && href === window.location.hash) {
      ev.preventDefault();
      void navigate();
    }
  };

  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('popstate', onHashChange);
  document.addEventListener('click', onSameHashClick);
  teardownActiveRouter = () => {
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener('popstate', onHashChange);
    document.removeEventListener('click', onSameHashClick);
  };
  await navigate();
}
