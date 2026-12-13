// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountFreeProductionCard, buildFreeProductionPromptFromWord } from '../components/FreeProductionCard';
import { renderSpeakingMicPanelHtml } from '../components/SpeakingMicPanel';
import {
  closeWellnessBreakModal,
  openWellnessBreakModal,
  startStudyWellnessMonitor,
  stopStudyWellnessMonitorForTests,
} from '../components/WellnessBreakModal';
import { computeAssistiveSheetPosition } from '../components/YubaoAssistiveCallButton';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { resolveLabLinkForDiagCode } from './learningAdvisor';
import { loadLangProgress, markLangStepDone } from './langProgressStore';
import { loadStudyWellnessState } from './studyWellnessService';
import { computeTileDiff } from '../utils/tileDiff';
import {
  consumePendingGuestSyncDecision,
  setAuthUserForTests,
  setCloudTransportForTests,
  setPendingGuestSyncDecision,
  signOutAccountSafely,
  syncCloudProgress,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { gradeFreeProductionLocal } from './freeProductionGrader';
import { isAppleTouchDevice, recognizeErrorMessage, startLiveSpeechCapture } from './speechScore';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
import {
  advanceStudyWellnessSeconds,
  markWellnessBreakCompleted,
  resetStudyWellnessForTests,
  snoozeWellnessBreak,
  WELLNESS_INTERVAL_SEC,
} from './studyWellnessService';

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: store, configurable: true, writable: true });
}

describe('UX & Pedagogy Overhaul Batch (Onboarding, Push-to-Talk, Free Production, Guest Sync, 2h Wellness)', () => {
  beforeEach(async () => {
    resetDbHandle();
    installCleanStorage();
    await clearAllDbStores();
    resetStudyWellnessForTests();
  });

  afterEach(() => {
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    stopStudyWellnessMonitorForTests();
    closeWellnessBreakModal();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('1. Onboarding Step 1 -> Step 2 shows level selection, Login vs Guest risk notice, and enters Home Path', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderOnboardingScreen(root);
    try {
      // Step 1: zero CJK glyphs, has Login button & primary "Tiếp tục · Chọn trình độ →"
      expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();
      expect(/[\u4E00-\u9FFF\u3040-\u30FF]/.test(root.textContent ?? '')).toBe(false);
      expect(root.querySelector('[data-ob-login]')).not.toBeNull();

      root.querySelector<HTMLButtonElement>('[data-ob-age-band="adult"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-ob-next]')?.click();

      // Step 2: level selector + account/guest choice + primary Home Path CTA
      expect(root.querySelector('[data-ob-screen="2"]')).not.toBeNull();
      expect(root.querySelector('[data-ob-account-choice]')).not.toBeNull();
      expect(root.textContent).toContain('có thể bị mất');
      expect(root.querySelector('[data-ob-skip-path]')?.textContent).toContain('Màn hình chính');
    } finally {
      cleanup();
    }
  });

  it('2. SpeakingMicPanel renders Push-to-Talk button, live heard text, and never shows stuck listening when hasFeedback=true', () => {
    const idleHtml = renderSpeakingMicPanelHtml({
      prefix: 'duo',
      lang: 'zh',
      state: 'idle',
      legacyMicState: 'ready',
      hasAsr: true,
      canRec: true,
      isRecording: false,
      isListeningAsr: false,
      hasFeedback: false,
      recordedUrl: null,
      speakStatus: '',
      speakStatusIsErr: false,
      micPermissionDenied: false,
      unsupportedReasonVi: '',
      qualityReport: null,
      phoneticScore: null,
      attemptCount: 0,
    });
    expect(idleHtml).toContain('data-ptt-trigger="1"');
    expect(idleHtml).toContain('Giữ để nói');

    const stuckSafeHtml = renderSpeakingMicPanelHtml({
      prefix: 'duo',
      lang: 'zh',
      state: 'listening',
      legacyMicState: 'granted',
      hasAsr: true,
      canRec: true,
      isRecording: false,
      isListeningAsr: true,
      hasFeedback: true,
      recordedUrl: null,
      speakStatus: '',
      speakStatusIsErr: false,
      micPermissionDenied: false,
      unsupportedReasonVi: '',
      qualityReport: null,
      phoneticScore: null,
      attemptCount: 1,
    });
    expect(stuckSafeHtml).not.toContain('data-ptt-active="1"');
  });

  it('3. startLiveSpeechCapture streams interim transcript and flushes immediately on release', async () => {
    let fakeInstance: {
      onresult?: (ev: unknown) => void;
      onend?: () => void;
      stop: () => void;
      abort: () => void;
      start: () => void;
    } | null = null;
    class FakeSpeechRec {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult?: (ev: unknown) => void;
      onerror?: (ev: unknown) => void;
      onend?: () => void;
      start() {
        fakeInstance = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: FakeSpeechRec, configurable: true, writable: true });

    const interimSeen: string[] = [];
    const handle = startLiveSpeechCapture({
      lang: 'zh-CN',
      onInterim: (t) => interimSeen.push(t),
    });
    expect(handle).not.toBeNull();
    fakeInstance!.onresult?.({
      results: [{ isFinal: true, length: 1, 0: { transcript: '你好', confidence: 0.91 } }],
    });
    expect(interimSeen).toEqual(['你好']);
    const flushed = await handle!.stopAndFlush(500);
    expect(flushed.transcript).toBe('你好');
    expect(flushed.alternatives[0].confidence).toBeCloseTo(0.91, 2);
  });

  it('4. FreeProduction accepts Pinyin for ZH beginners, collapses in beginner mode, and inserts word chips on click', () => {
    const prompt = buildFreeProductionPromptFromWord({
      id: 'fp-nihao',
      lang: 'zh',
      targetWord: '你好',
      targetPinyinOrReading: 'nǐ hǎo',
      forbiddenExampleSentences: [],
    });
    const resPinyin = gradeFreeProductionLocal('ni hao, zao shang hao', prompt);
    expect(resPinyin.ok).toBe(true);

    const host = document.createElement('div');
    document.body.appendChild(host);
    const cleanup = mountFreeProductionCard(host, {
      prompt,
      collapsedBeginnerMode: true,
      suggestedChips: [
        { text: '你好', sub: 'nǐ hǎo' },
        { text: '早上好', sub: 'zǎo shang hǎo' },
      ],
    });
    // Day-1 beginner starts collapsed (not an intimidating forced writing box)
    expect(host.querySelector('[data-fp-beginner-collapsed="1"]')).not.toBeNull();
    host.querySelector<HTMLButtonElement>('[data-fp-expand-beginner]')?.click();
    expect(host.querySelector('[data-fp-word-chips]')).not.toBeNull();
    host.querySelector<HTMLButtonElement>('[data-fp-chip="你好"]')?.click();
    expect(host.querySelector<HTMLTextAreaElement>('[data-fp-input]')?.value).toBe('你好');
    cleanup();
  });

  it('5. Guest-to-Account sync honors explicit cloud-only vs merge decision without silent data confusion', async () => {
    await saveSettings({ activeLang: 'zh', ageBand: 'adult', onboardingDone: true });
    await recordStudyActivity({ xpEarned: 120, source: 'lesson', activityKey: 'guest:batch:1' });
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(120);

    // User explicitly chooses "cloud-only" (do NOT carry guest progress into signed-in account)
    setPendingGuestSyncDecision('cloud-only');
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
    setAuthUserForTests({
      uid: 'u-cloud-only-test',
      displayName: 'Tài khoản sạch',
      email: 'clean@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    const res = await syncCloudProgress();
    expect(res.ok).toBe(true);
    expect((await ensureProgress()).xp).toBe(0);
    // Consumed back to safe default 'merge'
    expect(consumePendingGuestSyncDecision()).toBe('merge');
  });

  it('6. 2-hour Wellness Break service triggers at 120m, supports 30m snooze, and opens interactive Eye/Stretch modal', () => {
    // Accumulate 119 minutes -> should NOT trigger yet
    for (let i = 0; i < 23; i++) {
      advanceStudyWellnessSeconds(300);
    }
    let step = advanceStudyWellnessSeconds(240);
    expect(step.state.activeSeconds).toBe(119 * 60);
    expect(step.shouldRemind).toBe(false);

    // 1 more minute -> hits 120 minutes (2 hours) -> triggers!
    step = advanceStudyWellnessSeconds(60);
    expect(step.state.activeSeconds).toBe(WELLNESS_INTERVAL_SEC);
    expect(step.shouldRemind).toBe(true);

    // Snooze 30m pushes next trigger forward
    const snoozed = snoozeWellnessBreak();
    expect(snoozed.nextRemindAtSec).toBe(WELLNESS_INTERVAL_SEC + 30 * 60);

    // Open modal & verify eye massage + stretch + 60s guided timer
    openWellnessBreakModal({ totalMinutesToday: 120 });
    const modal = document.querySelector('[data-wellness-break-modal]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Massage');
    expect(modal?.textContent).toContain('Giãn cơ');

    modal?.querySelector<HTMLButtonElement>('[data-wellness-start-timer]')?.click();
    expect(document.querySelector('[data-wellness-countdown]')?.textContent).toBe('60s');

    modal?.querySelector<HTMLButtonElement>('[data-wellness-done]')?.click();
    expect(document.querySelector('[data-wellness-break-modal]')).toBeNull();
    const afterDone = markWellnessBreakCompleted();
    expect(afterDone.nextRemindAtSec).toBeGreaterThanOrEqual(WELLNESS_INTERVAL_SEC * 2);
  });

  it('7. Audit Bug Fixes: Guest merge preserves EN/JA scoped steps & cloud-only preserves new-account settings', async () => {
    // 7a: Guest completes EN step -> signs in with merge -> EN step MUST survive under u:uid
    await saveSettings({ activeLang: 'en', ageBand: '7-11', onboardingDone: true });
    markLangStepDone('en', 'u1:s1');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');

    setPendingGuestSyncDecision('merge');
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {},
    });
    setAuthUserForTests({
      uid: 'u-merge-scoped-test',
      displayName: 'Bé An',
      email: 'an@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    const mergeRes = await syncCloudProgress();
    expect(mergeRes.ok).toBe(true);
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');

    // 7b: Brand-new cloud account + cloud-only MUST preserve ageBand & onboardingDone
    await signOutAccountSafely({ forceWithoutSync: true });
    await saveSettings({ activeLang: 'ja', ageBand: '7-11', onboardingDone: true, startingLevel: 2 });
    await recordStudyActivity({ xpEarned: 50, source: 'lesson', activityKey: 'guest:preserve-settings:1' });
    setPendingGuestSyncDecision('cloud-only');
    setAuthUserForTests({
      uid: 'u-fresh-cloud-only',
      displayName: 'New User',
      email: 'new@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    const res2 = await syncCloudProgress();
    expect(res2.ok).toBe(true);
    expect((await ensureProgress()).xp).toBe(0);
    const preserved = await ensureSettings();
    expect(preserved.ageBand).toBe('7-11');
    expect(preserved.activeLang).toBe('ja');
    expect(preserved.onboardingDone).toBe(true);
  });

  it('8. Audit Bug Fixes: Multi-segment speech keeps full phrase, Pinyin ü/v + tone digits + mixed Hanzi pass, tileDiff preserves contractions & JA word tiles, advisor links & narrow-phone orb', async () => {
    // 8a: Multi-segment live speech keeps full "good morning" instead of partial "good"
    let fakeRec: { onresult?: (ev: unknown) => void; onend?: () => void; stop: () => void; abort: () => void } | null = null;
    class MultiSegSpeech {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult?: (ev: unknown) => void;
      onerror?: (ev: unknown) => void;
      onend?: () => void;
      start() {
        fakeRec = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: MultiSegSpeech, configurable: true, writable: true });
    const h = startLiveSpeechCapture({ lang: 'en-US' });
    fakeRec!.onresult?.({
      results: [
        { isFinal: true, length: 1, 0: { transcript: 'good', confidence: 0.96 } },
        { isFinal: false, length: 1, 0: { transcript: 'morning', confidence: 0.88 } },
      ],
    });
    const res = await h!.stopAndFlush(400);
    expect(res.transcript).toBe('good morning');

    // 8b: Pinyin ü/v (nv er), tone digits (ni3 hao3), and mixed Hanzi + Pinyin pass
    const nvPrompt = buildFreeProductionPromptFromWord({
      id: 'fp-nver',
      lang: 'zh',
      targetWord: '女儿',
      targetPinyinOrReading: "nǚ'ér",
      forbiddenExampleSentences: [],
    });
    expect(gradeFreeProductionLocal('wo de nv er hen ke ai', nvPrompt).ok).toBe(true);

    const nhPrompt = buildFreeProductionPromptFromWord({
      id: 'fp-nh2',
      lang: 'zh',
      targetWord: '你好',
      targetPinyinOrReading: 'nǐ hǎo',
      forbiddenExampleSentences: [],
    });
    expect(gradeFreeProductionLocal('ni3 hao3, wo3 jiao4 Minh', nhPrompt).ok).toBe(true);
    expect(gradeFreeProductionLocal('你好 wo hen gao xing', nhPrompt).ok).toBe(true);

    // 8c: tileDiff keeps English contractions ("I'm") and JA multi-char word tiles
    const enDiff = computeTileDiff({
      lang: 'en',
      userRaw: "I'm a teacher",
      expected: "I'm a student",
      expectedTokens: ["I'm", 'a', 'student'],
    });
    expect(enDiff.userItems[0]).toEqual({ token: "I'm", matched: true });
    expect(enDiff.userItems[2]).toEqual({ token: 'teacher', matched: false });

    const jaDiff = computeTileDiff({
      lang: 'ja',
      userRaw: 'わたしは先生です',
      expected: 'わたしは学生です',
      userTokens: ['わたし', 'は', '先生', 'です'],
      expectedTokens: ['わたし', 'は', '学生', 'です'],
    });
    expect(jaDiff.userItems[0].matched).toBe(true);
    expect(jaDiff.userItems[1].matched).toBe(true);
    expect(jaDiff.userItems[2].matched).toBe(false);
    expect(jaDiff.userItems[3].matched).toBe(true);

    // 8d: learningAdvisor routes ZH .hanzi -> #/hanzi-lab and JA .kana -> #/ja/kana
    expect(resolveLabLinkForDiagCode('zh', 'zh.read.hanzi.lookalike')?.href).toBe('#/hanzi-lab');
    expect(resolveLabLinkForDiagCode('ja', 'ja.read.katakana')?.href).toBe('#/ja/kana');

    // 8e: Wellness monitor flushes visible elapsed time on visibilitychange -> hidden (no longer discarded)
    const nowSpy = vi.spyOn(Date, 'now');
    let t = 1_700_000_000_000;
    nowSpy.mockImplementation(() => t);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    startStudyWellnessMonitor();
    t += 120_000; // 2 minutes visible study
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(loadStudyWellnessState().activeSeconds).toBeGreaterThanOrEqual(120);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    // 8f: Narrow phone AssistiveTouch sheet opens cleanly without pushing off-screen
    const pos = computeAssistiveSheetPosition(322, 300, 'right', 375, 667, 296, 300, 56);
    expect(pos.top).toBeGreaterThanOrEqual(12);
  });

  it('9. iPadOS/iOS WebKit mic fix: detects iPadOS 13+, uses continuous=false + onAutoEnd, and adapts SpeakingMicPanel', () => {
    const ipadUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const winUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';

    expect(isAppleTouchDevice(ipadUa, 5)).toBe(true);
    expect(isAppleTouchDevice(iphoneUa, 5)).toBe(true);
    expect(isAppleTouchDevice(ipadUa, 0)).toBe(false); // Desktop macOS
    expect(isAppleTouchDevice(winUa, 0)).toBe(false);

    // Mock navigator as iPadOS 18 (Macintosh UA + 5 touch points)
    const origUa = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
    const origMtp = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints');
    Object.defineProperty(navigator, 'userAgent', { value: ipadUa, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });

    class MockIpadSR {
      lang = '';
      continuous = true;
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        recHolder.current = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }
    const recHolder: { current: MockIpadSR | null } = { current: null };
    const prevStdSr = (window as unknown as Record<string, unknown>).SpeechRecognition;
    const prevSr = (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    (window as unknown as Record<string, unknown>).SpeechRecognition = MockIpadSR;
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = MockIpadSR;

    try {
      // SpeakingMicPanel switches to iPad/iPhone tap-to-speak UX
      const ipadHtml = renderSpeakingMicPanelHtml({
        prefix: 'duo',
        lang: 'zh',
        state: 'idle',
        legacyMicState: 'ready',
        hasAsr: true,
        canRec: true,
        isRecording: false,
        isListeningAsr: false,
        hasFeedback: false,
        recordedUrl: null,
        speakStatus: '',
        speakStatusIsErr: false,
        micPermissionDenied: false,
        unsupportedReasonVi: '',
        qualityReport: null,
        phoneticScore: null,
        attemptCount: 0,
      });
      expect(ipadHtml).toContain('Chạm để nói (tự chấm)');
      expect(ipadHtml).toContain('Meet/Zoom');

      // startLiveSpeechCapture defaults continuous=false on iPadOS & fires onAutoEnd when recognition ends naturally
      let autoEndedTranscript = '';
      const handle = startLiveSpeechCapture({
        lang: 'zh-CN',
        onAutoEnd: (res) => {
          autoEndedTranscript = res.transcript;
        },
      });
      expect(handle).not.toBeNull();
      expect(recHolder.current?.continuous).toBe(false);
      expect(recHolder.current?.interimResults).toBe(true);

      const mockRow = Object.assign([{ transcript: '现在八点十分', confidence: 0.9 }], { isFinal: true });
      recHolder.current?.onresult?.({ results: [mockRow] });
      recHolder.current?.onend?.();
      expect(autoEndedTranscript).toBe('现在八点十分');

      // Diagnostic message on iPad explains Meet/Zoom mic contention
      expect(recognizeErrorMessage('audio-capture')).toContain('Google Meet');
    } finally {
      if (prevStdSr === undefined) delete (window as unknown as Record<string, unknown>).SpeechRecognition;
      else (window as unknown as Record<string, unknown>).SpeechRecognition = prevStdSr;
      if (prevSr === undefined) delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
      else (window as unknown as Record<string, unknown>).webkitSpeechRecognition = prevSr;
      if (origUa) Object.defineProperty(navigator, 'userAgent', origUa);
      else delete (navigator as unknown as Record<string, unknown>).userAgent;
      if (origMtp) Object.defineProperty(navigator, 'maxTouchPoints', origMtp);
      else delete (navigator as unknown as Record<string, unknown>).maxTouchPoints;
    }
  });
});
