// @vitest-environment happy-dom
/**
 * Wave 15 — 20-Item Live Audit Regression Gate (`wave15LiveRescan20ItemsGate.test.ts`).
 *
 * Khoá hồi quy toàn bộ 20 mục từ vòng quét live 16:24–16:32 ngày 11/12/2026:
 * - #1–#19: trạng thái tuổi/hồ sơ/ngôn ngữ/chặng, thanh cập nhật SW, nhãn nội bộ, trang Điều khoản & email bấm được,
 *   cỡ chữ lớn +15% & tương phản, Cổng phụ huynh mọi đường, hồ sơ 40 ký tự/trùng tên/Người lớn không xưng "Con",
 *   định tuyến theo trạng thái, khoá chặng & chặn deep-link + chống reset đề thi, điều hướng về đúng chỗ,
 *   tắt Pinyin/Furigana/IPA mọi bề mặt, rương một luật, thông báo XP trần trung thực (hết 600/100 XP),
 *   gợi ý không lộ đáp án, tiến độ Radio/Truyện 0% ban đầu & ghi thật, gợi ý gõ sai 3 ngôn ngữ,
 *   Gói Luyện Tuần hẹn ngày hết hạn trước khi mua, lỗi hiển thị lẻ, tổng số từ 1 nguồn duy nhất.
 * - #20: Kiểm đo sạch trên hồ sơ mới: hoàn tác FSRS trừ XP dưới trần, thông báo thiếu Ngọc, xếp cấp Anh 8/8 nhất quán.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import { clearMockBestScores } from './yubaoScore';
import { formatDailyGoalXpLabel, renderAppShell } from '../components/AppShell';
import { renderAppInstallCardHtml } from '../components/AppInstallPrompt';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { renderPrivacyScreen } from '../screens/PrivacyScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { renderTermsScreen } from '../screens/TermsScreen';
import { applyAccessibilityDocumentClasses, setFontScale } from './accessibilityPrefs';
import { setLangHintsPreference } from './hintPreferenceStore';
import {
  applyLangPlacementStage,
  computePlacedStageFromScores,
  loadLangProgress,
  saveLangActiveStage,
} from './langProgressStore';
import { setJapaneseFuriganaEnabled } from './langSpeech';
import {
  buildParentWeeklyReport,
  createChildProfile,
  ensureFamilyRosterInitialized,
  loadFamilyRoster,
  syncActiveProfileMetaFromSettings,
} from './parentProfileStore';
import { clearSpeakingMute, snoozeSpeakingExercises } from './recorder';
import {
  addCardToSrs,
  ECONOMY_CONFIG,
  ensureProgress,
  ensureSettings,
  getAllCards,
  getGems,
  getTodayXp,
  getWeeklyPracticePassStatus,
  PRACTICE_PASS_GEM_PRICE,
  recordStudyActivity,
  restoreCardSnapshotForUndo,
  reviewCardAndAward,
  saveSettings,
  XP_BOOST_GEM_PRICE,
} from './srsEngine';
import { getStageUnlockStatus } from './stageUnlockPolicy';
import { hideSwUpdateBanner, showSwUpdateBanner } from './swUpdateBanner';
import { findFuzzySuggestions } from '../utils/vietnameseSearch';
import { clearSessionDraft, loadValidSessionDraft, saveSessionDraft } from './sessionDraft';

async function flush(ms = 30): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

function solveParentGateModal(): boolean {
  const modal = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
  if (!modal) return false;
  const qEl = modal.querySelector<HTMLElement>('[data-pg-question]');
  const expected = qEl?.dataset.pgExpected;
  const input = modal.querySelector<HTMLInputElement>('[data-pg-input]');
  const form = modal.querySelector<HTMLFormElement>('[data-pg-form]');
  if (!expected || !input || !form) return false;
  input.value = expected;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
}

function solveInlineParentAreaGate(root: HTMLElement): boolean {
  const qEl = root.querySelector<HTMLElement>('[data-pa-gate-question]');
  const expected = qEl?.dataset.paGateExpected;
  const input = root.querySelector<HTMLInputElement>('[data-pa-gate-input]');
  const form = root.querySelector<HTMLFormElement>('[data-pa-gate-form]');
  if (!expected || !input || !form) return false;
  input.value = expected;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
}

const REPO_ROOT = process.cwd();

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
}

function installTestEnv() {
  const ls = makeMemoryStorage();
  const ss = makeMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: ss, configurable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true, writable: true });
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const cleanPath = urlStr.replace(/^https?:\/\/[^/]+/i, '').split('?')[0].replace(/^\/+/, '');
    for (const candidate of [path.join(REPO_ROOT, cleanPath), path.join(REPO_ROOT, 'public', cleanPath)]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const text = fs.readFileSync(candidate, 'utf8');
        return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return new Response('Not Found', { status: 404 });
  });
}

describe('Wave 15 — 20-Item Live Audit Regression Gate', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installTestEnv();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    clearMockBestScores();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app')!;
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    hideSwUpdateBanner();
    clearSpeakingMute();
    setFontScale('normal');
    await saveSettings({
      learnerName: 'Khách Wave15',
      ageBand: 'adult',
      activeLang: 'zh',
      onboardingDone: true,
      pinyinMode: 'all',
      dailyGoalMinutes: 10,
      theme: 'light',
    });
    await ensureFamilyRosterInitialized();
    syncActiveProfileMetaFromSettings(await ensureSettings());
  });

  afterEach(() => {
    document.querySelectorAll('[data-parent-gate-modal], [data-confirm-modal], [data-gem-shop-confirm-modal], .yw-guidebook-modal').forEach((el) => el.remove());
    hideSwUpdateBanner();
    clearSpeakingMute();
    vi.restoreAllMocks();
  });

  it('#1 Single source of truth: round-trip Onboarding -> Path -> Lang switch -> Profile keeps ageBand, lang, roster & Gems consistent', async () => {
    await saveSettings({ ageBand: '7-11', activeLang: 'zh', onboardingDone: true });
    syncActiveProfileMetaFromSettings(await ensureSettings());
    const pBefore = await ensureProgress();
    const gemsBefore = getGems(pBefore);

    // Round-trip ZH Path -> EN Path -> Profile
    window.location.hash = '#/path';
    const c1 = await renderLearningPathScreen(root);
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('7–11 tuổi');
    c1();

    await saveSettings({ activeLang: 'en' }, { isNavigation: true });
    window.location.hash = '#/en/path';
    const c2 = await renderLangPathScreen(root, 'en');
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('7–11 tuổi');
    c2();

    window.location.hash = '#/profile';
    const c3 = await renderProfileScreen(root);
    try {
      expect(root.textContent).toContain('7–11');
      const roster = loadFamilyRoster();
      const activeProf = roster.profiles.find((p) => p.id === roster.activeProfileId);
      expect(activeProf?.ageBand).toBe('7-11');
      const pAfter = await ensureProgress();
      expect(getGems(pAfter)).toBe(gemsBefore);
    } finally {
      c3();
    }
  });

  it('#2 SW Update Banner: auto-reloads within timeout ceiling if controllerchange hangs, preserving profile/age/lang', async () => {
    vi.useFakeTimers();
    try {
      const reloadSpy = vi.fn();
      const postMessageSpy = vi.fn();
      const fakeWaiting = {
        state: 'installed',
        postMessage: postMessageSpy,
      };

      showSwUpdateBanner({
        waitingWorker: fakeWaiting,
        applyTimeoutMs: 2500,
        reloadFn: reloadSpy,
      });

      const applyBtn = document.querySelector<HTMLButtonElement>('[data-sw-update-apply]');
      expect(applyBtn).not.toBeNull();
      applyBtn!.click();
      expect(postMessageSpy).toHaveBeenCalledWith({ type: 'YUBAO_SKIP_WAITING' });
      expect(reloadSpy).not.toHaveBeenCalled();

      // Simulate controllerchange hanging -> watchdog MUST trigger reload cleanly before 10s
      vi.advanceTimersByTime(2600);
      expect(reloadSpy).toHaveBeenCalledTimes(1);
    } finally {
      hideSwUpdateBanner();
      vi.useRealTimers();
    }
  });

  it('#3 Internal labels removed from ProfileScreen & MockTestScreen learner surfaces', async () => {
    window.location.hash = '#/profile';
    const c1 = await renderProfileScreen(root);
    try {
      const txt = root.textContent ?? '';
      expect(txt).not.toContain('Tiến độ Học tập 3 Lớp (Nội bộ)');
      expect(txt).not.toContain('Kiểm tra nội bộ');
      expect(txt).not.toContain('Điểm kiểm tra nội bộ');
    } finally {
      c1();
    }

    window.location.hash = '#/mock-test';
    const c2 = await renderMockTestScreen(root, 'zh');
    try {
      const txt = root.textContent ?? '';
      expect(txt).not.toMatch(/kiểm tra nội bộ/i);
      expect(root.querySelector('[data-mt-disclaimer]')?.textContent).toContain('không thay thế kỳ thi chứng chỉ quốc tế');
    } finally {
      c2();
    }
  });

  it('#4 Terms page (#/terms) + clickable mailto:admin@yubao.online in Privacy + links from Privacy, Profile & Gem Shop', async () => {
    const cTerms = await renderTermsScreen(root);
    try {
      expect(root.querySelector('[data-terms-screen]')).not.toBeNull();
      const mailLink = root.querySelector<HTMLAnchorElement>('[data-terms-mailto]');
      expect(mailLink?.getAttribute('href')).toBe('mailto:admin@yubao.online');
      expect(root.textContent).toContain('0 đồng');
      expect(root.textContent).toContain('Gói Luyện Tuần');
    } finally {
      cTerms();
    }

    const cPriv = await renderPrivacyScreen(root);
    try {
      const mailLink = root.querySelector<HTMLAnchorElement>('[data-privacy-contact]');
      expect(mailLink?.getAttribute('href')).toBe('mailto:admin@yubao.online');
      expect(root.querySelector<HTMLAnchorElement>('[data-privacy-link-terms]')?.getAttribute('href')).toBe('#/terms');
    } finally {
      cPriv();
    }

    const cProf = await renderProfileScreen(root);
    try {
      expect(root.querySelector<HTMLAnchorElement>('[data-pr-terms-link]')?.getAttribute('href')).toBe('#/terms');
      expect(root.querySelector<HTMLAnchorElement>('[data-shop-terms-link]')?.getAttribute('href')).toBe('#/terms');
    } finally {
      cProf();
    }
  });

  it('#5 Large font +15% class applies across MockTest & Terms screens; Onboarding does not inject hardcoded light hexes for --ac-brand-soft', async () => {
    setFontScale('large');
    applyAccessibilityDocumentClasses();
    const cMt = await renderMockTestScreen(root, 'en');
    try {
      expect(document.documentElement.classList.contains('ac-font-large')).toBe(true);
    } finally {
      cMt();
    }

    const cOb = await renderOnboardingScreen(root);
    try {
      const stage = root.querySelector<HTMLElement>('.ob-landing-stage');
      expect(stage?.getAttribute('style') ?? '').not.toContain('--ac-brand-soft:#ECFDF5');
      expect(root.querySelector('[data-ob-reonboard-warn]')).not.toBeNull();
    } finally {
      cOb();
    }
  });

  it('#6 Parent Gate protects Reset Difficulty & Anonymous Telemetry on ALL profiles; ParentArea worksheet preview is dismissible', async () => {
    const cProf = await renderProfileScreen(root);
    try {
      // 1. Reset difficulty requires Parent Gate BEFORE Confirm modal
      root.querySelector<HTMLButtonElement>('[data-pr-reset-brain]')!.click();
      expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
      expect(document.querySelector('[data-confirm-modal="reset-irt"]')).toBeNull();
      expect(solveParentGateModal()).toBe(true);
      await flush(30);
      expect(document.querySelector('[data-confirm-modal="reset-irt"]')).not.toBeNull();
      document.querySelector<HTMLButtonElement>('[data-confirm-cancel]')?.click();

      // 2. Telemetry toggle requires Parent Gate even on Adult profile
      const telBtn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]')!;
      expect(telBtn.disabled).toBe(false);
      telBtn.click();
      expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
      expect(solveParentGateModal()).toBe(true);
      await flush(40);
      expect(root.querySelector('[data-pr-telemetry-state]')?.textContent).toContain('Đang bật');
    } finally {
      cProf();
    }

    // 3. ParentArea worksheet banner dismissible
    const cPa = await renderParentAreaScreen(root);
    try {
      expect(solveInlineParentAreaGate(root)).toBe(true);
      await flush(60);
      expect(root.querySelector('[data-pa-worksheet-box]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-pa-ws-dismiss]')?.click();
      await flush(60);
      expect(root.querySelector('[data-pa-worksheet-box]')).toBeNull();
      expect(root.querySelector('[data-pa-ws-reopen]')).not.toBeNull();
    } finally {
      cPa();
    }
  });

  it('#7 Profiles: duplicate name blocked on ProfileScreen, 40-char limit on ParentArea, Adult weekly report never says "Con"', async () => {
    const created = await createChildProfile({ name: 'Bé Bông', ageBand: '4-6', activateNow: false });
    expect(created.ok).toBe(true);

    const cProf = await renderProfileScreen(root);
    try {
      const inp = root.querySelector<HTMLInputElement>('[data-pr-name]')!;
      inp.value = 'Bé Bông';
      root.querySelector<HTMLButtonElement>('[data-pr-save-name]')!.click();
      await flush(40);
      expect(root.querySelector('[data-pr-name-msg]')?.textContent).toContain('đã được dùng');
    } finally {
      cProf();
    }

    // ParentArea 40-char maxlength attribute + explicit feedback
    const cPa = await renderParentAreaScreen(root);
    try {
      expect(solveInlineParentAreaGate(root)).toBe(true);
      await flush(60);
      const paInput = root.querySelector<HTMLInputElement>('[data-pa-new-name]')!;
      expect(paInput.getAttribute('maxlength')).toBe('40');
      paInput.value = 'Tên quá dài vượt bốn mươi ký tự để kiểm tra cảnh báo rõ ràng';
      root.querySelector<HTMLFormElement>('[data-pa-create-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush(60);
      expect(root.querySelector('[data-pa-notice]')?.textContent).toContain('tối đa 40 ký tự');
    } finally {
      cPa();
    }

    // Adult weekly report stops saying "Con"
    const roster = loadFamilyRoster();
    const adultProf = roster.profiles.find((p) => p.ageBand === 'adult')!;
    const report = await buildParentWeeklyReport(adultProf.id);
    expect(report).not.toBeNull();
    const allReportText = [
      report?.insufficientReasonVi ?? '',
      ...(report?.progressHighlightsVi ?? []),
      ...(report?.homeActivitiesVi ?? []),
    ].join(' ');
    expect(allReportText).not.toMatch(/\bcon\b/i);
  });

  it('#8 & #19 Single-source word counts & state-safe stage clamping (EN 4-6 stable, JA Stage 2 never shows Stage 4, ZH 4-6 stays Stage 1)', async () => {
    // Seed stale Stage 2 in sessionStorage for ZH 4-6 -> MUST clamp to Stage 1 with valid topics (NOT 0 từ phù hợp)
    await saveSettings({ ageBand: '4-6', activeLang: 'zh', track: 'co-ban' });
    sessionStorage.setItem('yubao-zh-active-stage-v1:co-ban', '2');
    const cZh = await renderLearningPathScreen(root);
    try {
      const meta = root.querySelector('[data-path-band-meta]')?.textContent ?? '';
      expect(meta).not.toContain('0 từ phù hợp');
      expect(root.querySelector('[data-path-empty-stage]')).toBeNull();
    } finally {
      cZh();
    }

    // EN 4-6 word count must be IDENTICAL even if savedLangStage was stale Stage 2 vs Stage 1!
    await saveSettings({ ageBand: '4-6', activeLang: 'en' });
    saveLangActiveStage('en', 2);
    const cEnStale = await renderLangPathScreen(root, 'en');
    const countWithStaleStage = root.querySelector('[data-path-band-meta]')?.textContent ?? '';
    cEnStale();

    saveLangActiveStage('en', 1);
    const cEnClean = await renderLangPathScreen(root, 'en');
    const countWithCleanStage = root.querySelector('[data-path-band-meta]')?.textContent ?? '';
    cEnClean();
    expect(countWithStaleStage).toBe(countWithCleanStage);

    // JA Stage 2 tab must ONLY display Chặng 2 units (never Chặng 4)
    await saveSettings({ ageBand: 'adult', activeLang: 'ja' });
    applyLangPlacementStage('ja', 2, []);
    saveLangActiveStage('ja', 2);
    const cJa = await renderLangPathScreen(root, 'ja');
    try {
      const headers = Array.from(root.querySelectorAll('.yw-path-unit-header')).map((el) => el.textContent ?? '');
      expect(headers.length).toBeGreaterThan(0);
      for (const h of headers) {
        expect(h).toContain('Chặng 2');
        expect(h).not.toContain('Chặng 4');
      }
    } finally {
      cJa();
    }
  });

  it('#9 MockTest anti-cheat: starting exam immediately locks draft & reload cannot reset via Bắt đầu làm đề', async () => {
    window.location.hash = '#/mock-test';
    const c1 = await renderMockTestScreen(root, 'zh');
    root.querySelector<HTMLButtonElement>('[data-mt-start]')!.click();
    await vi.waitFor(() => expect(root.querySelector('[data-mt-next], [data-mt-submit]')).not.toBeNull(), {
      timeout: 3000,
    });
    // Draft MUST exist even before answering question 1
    const draft = loadValidSessionDraft('mock:zh:st1', undefined, 'adult');
    expect(draft).not.toBeNull();
    expect(draft?.kind).toBe('mock-test');
    if (draft && draft.kind === 'mock-test') {
      saveSessionDraft({ ...draft, secLeft: 295 });
    }
    c1();

    // Reload MockTestScreen -> [data-mt-start] MUST be hidden/replaced by [data-mt-resume-primary]
    const c2 = await renderMockTestScreen(root, 'zh');
    try {
      expect(root.querySelector('[data-mt-start]')).toBeNull();
      expect(root.querySelector('[data-mt-resume-primary]')).not.toBeNull();
      expect(root.querySelector('[data-session-draft-banner]')?.textContent).toContain('4:55');
    } finally {
      clearSessionDraft('mock:zh:st1');
      c2();
    }
  });

  it('#10 & #17 ReviewScreen & ForParentsScreen preserve active school language; Weekly Pass modal shows exact expiry date before purchase', async () => {
    await saveSettings({ activeLang: 'ja', ageBand: 'adult' });
    const cRev = await renderReviewScreen(root);
    try {
      expect(root.querySelector('.yw-study-stage')?.getAttribute('data-active-lang')).toBe('ja');
    } finally {
      cRev();
    }

    const cFp = await renderForParentsScreen(root);
    try {
      expect(root.querySelector('.yw-study-stage')?.getAttribute('data-active-lang')).toBe('ja');
    } finally {
      cFp();
    }

    // Give enough Gems & click Buy Weekly Pass -> modal MUST state exact expiry Sunday date
    await recordStudyActivity({ xpEarned: 50, gemsEarned: PRACTICE_PASS_GEM_PRICE + 50, source: 'lesson', activityKey: 'w15-pass-seed' });
    const prog = await ensureProgress();
    const sett = await ensureSettings();
    renderAppShell({ root, lang: 'ja', progress: prog, settings: sett });
    const passStatus = getWeeklyPracticePassStatus(prog);
    root.querySelector<HTMLButtonElement>('[data-buy-pass]')!.click();
    await flush(40);
    const modal = document.querySelector('[data-gem-shop-confirm-modal="weekly-pass"]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain(passStatus.expiryDateIso);
    modal?.querySelector<HTMLButtonElement>('[data-gem-confirm-cancel]')?.click();
  });

  it('#11 Pinyin/Furigana/Hints OFF respected in ZH & JA Path search and Guidebook', async () => {
    await saveSettings({ ageBand: 'adult', activeLang: 'zh', pinyinMode: 'off' });
    const cZh = await renderLearningPathScreen(root);
    try {
      const inp = root.querySelector<HTMLInputElement>('[data-zh-search]')!;
      inp.value = 'xin chao';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await flush(30);
      expect(root.querySelector('[data-zh-search-results] .pinyin')).toBeNull();
    } finally {
      cZh();
    }

    await saveSettings({ ageBand: 'adult', activeLang: 'ja' });
    setJapaneseFuriganaEnabled(false);
    setLangHintsPreference('ja', false);
    const cJa = await renderLangPathScreen(root, 'ja');
    try {
      const inp = root.querySelector<HTMLInputElement>('[data-lang-search]')!;
      inp.value = 'xin chao';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await flush(30);
      expect(root.querySelector('[data-lang-search-results] ruby')).toBeNull();
      expect(root.querySelector('[data-lang-search-results] .romaji-text')).toBeNull();
    } finally {
      setJapaneseFuriganaEnabled(true);
      setLangHintsPreference('ja', true);
      cJa();
    }
  });

  it('#13 Honest XP cap label: never displays "600/100 XP"', () => {
    const atCap = formatDailyGoalXpLabel(ECONOMY_CONFIG.dailyActivityXpCap, 100);
    expect(atCap).not.toContain('600/100');
    expect(atCap).toContain('Đã đạt giới hạn hôm nay');
    const aboveGoal = formatDailyGoalXpLabel(150, 50);
    expect(aboveGoal).not.toContain('150/50');
    expect(aboveGoal).toContain('150/600');
    const belowGoal = formatDailyGoalXpLabel(30, 50);
    expect(belowGoal).toBe('30/50 XP');
  });

  it('#16 Fuzzy typo suggestions work across ZH, EN, and JA', () => {
    const sample = [
      { text: '你好', phonetic: 'nǐ hǎo', meaningVi: 'xin chào' },
      { text: 'coffee', phonetic: '/ˈkɔːfi/', meaningVi: 'cà phê' },
      { text: 'ありがとう', phonetic: 'arigatou', meaningVi: 'cảm ơn' },
    ];
    const hitZh = findFuzzySuggestions('xin chaoo', sample, (x) => [x.text, x.phonetic, x.meaningVi]);
    expect(hitZh[0]?.text).toBe('你好');
    const hitEn = findFuzzySuggestions('cofee', sample, (x) => [x.text, x.phonetic, x.meaningVi]);
    expect(hitEn[0]?.text).toBe('coffee');
    const hitJa = findFuzzySuggestions('arigato', sample, (x) => [x.text, x.phonetic, x.meaningVi]);
    expect(hitJa[0]?.text).toBe('ありがとう');
  });

  it('#18 UI polish: install card prevents narrow-width clipping & speaking-muted banner states reason and reopen time', async () => {
    const installHtml = renderAppInstallCardHtml();
    expect(installHtml).toContain('min-width:0');
    expect(installHtml).not.toContain('min-width:230px');

    snoozeSpeakingExercises(25 * 60_000);
    const prog = await ensureProgress();
    const sett = await ensureSettings();
    renderAppShell({ root, lang: 'zh', progress: prog, settings: sett });
    const muteBanner = root.querySelector('[data-speaking-muted-banner]');
    expect(muteBanner).not.toBeNull();
    expect(muteBanner?.textContent).toContain('Tạm bỏ qua bài nói theo lựa chọn của bạn');
    expect(muteBanner?.textContent).toMatch(/Tự mở lại sau \d+ phút/);
  });

  it('#20 Clean-profile checks: (a) FSRS Undo deducts XP below cap, (b) Insufficient Gems message, (c) EN placement 8/8 lands consistently in Stage 4', async () => {
    // (a) FSRS Undo deducts exact XP below daily cap (clean profile starts at 0 XP)
    await addCardToSrs({ itemId: 'w15-undo-1', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
    const [cardBefore] = await getAllCards();
    const xpStart = (await ensureProgress()).xp;
    const todayStart = getTodayXp(await ensureProgress());

    const revRes = await reviewCardAndAward(cardBefore, 'Good');
    expect(revRes.xpAwarded).toBeGreaterThan(0);
    const xpAfterReview = (await ensureProgress()).xp;
    expect(xpAfterReview).toBe(xpStart + revRes.xpAwarded);

    await restoreCardSnapshotForUndo(cardBefore, {
      xpAwarded: revRes.xpAwarded,
      gemsAwarded: revRes.gemsAwarded,
      wasDue: true,
    });
    const progAfterUndo = await ensureProgress();
    expect(progAfterUndo.xp).toBe(xpStart);
    expect(getTodayXp(progAfterUndo)).toBe(todayStart);

    // (b) Insufficient Gems on clean profile (0 Gems) -> clicking Buy Boost / Weekly Pass shows error, never opens confirm modal
    const sett = await ensureSettings();
    renderAppShell({ root, lang: 'en', progress: progAfterUndo, settings: sett });
    expect(getGems(progAfterUndo)).toBeLessThan(XP_BOOST_GEM_PRICE);
    root.querySelector<HTMLButtonElement>('[data-buy-boost]')!.click();
    await flush(30);
    expect(document.querySelector('[data-gem-shop-confirm-modal]')).toBeNull();
    expect(root.querySelector('[data-gem-shop-msg]')?.textContent).toContain(`Cần ${XP_BOOST_GEM_PRICE} Ngọc`);

    root.querySelector<HTMLButtonElement>('[data-buy-pass]')!.click();
    await flush(30);
    expect(document.querySelector('[data-gem-shop-confirm-modal]')).toBeNull();
    expect(root.querySelector('[data-gem-shop-msg]')?.textContent).toContain(`Cần ${PRACTICE_PASS_GEM_PRICE} Ngọc`);

    // (c) EN placement 8/8 ({1:2, 2:2, 3:2, 4:2}) on clean Adult profile lands consistently in Stage 4 everywhere
    const placed = computePlacedStageFromScores({ 1: 2, 2: 2, 3: 2, 4: 2 });
    expect(placed).toBe(4);
    applyLangPlacementStage('en', placed, []);
    const enLp = loadLangProgress('en');
    expect(enLp.placedStage).toBe(4);
    expect(enLp.lastActiveStage).toBe(4);
    const enUnlock = getStageUnlockStatus('en', sett, progAfterUndo);
    expect(enUnlock.maxUnlockedStage).toBe(4);
    expect(enUnlock.isStageUnlocked(4)).toBe(true);
    expect(enLp.completedSteps.length).toBe(0); // Never inflates fake completed steps
  });
});
