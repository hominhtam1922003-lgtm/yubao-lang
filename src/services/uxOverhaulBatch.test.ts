// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountFreeProductionCard, buildFreeProductionPromptFromWord } from '../components/FreeProductionCard';
import { renderSpeakingMicPanelHtml } from '../components/SpeakingMicPanel';
import {
  closeWellnessBreakModal,
  openWellnessBreakModal,
  stopStudyWellnessMonitorForTests,
} from '../components/WellnessBreakModal';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import {
  consumePendingGuestSyncDecision,
  setAuthUserForTests,
  setCloudTransportForTests,
  setPendingGuestSyncDecision,
  syncCloudProgress,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { gradeFreeProductionLocal } from './freeProductionGrader';
import { startLiveSpeechCapture } from './speechScore';
import { ensureProgress, recordStudyActivity, saveSettings } from './srsEngine';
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
});
