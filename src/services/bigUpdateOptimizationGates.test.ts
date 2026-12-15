// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_R2_AUDIO_CDN_ORIGIN, getAudioCdnOrigin } from '../config/audioCdn';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { hasPossibleSavedAuthSession } from './authService';
import {
  buildDailyReminderIcsContent,
  getBookmarkedCardKeys,
  getStudyPrefs,
  isCardBookmarked,
  recordManualBackdropChoice,
  syncAutoNightBackdropIfEnabled,
  toggleBookmarkedCard,
  updateStudyPrefs,
} from './studyPrefs';
import { applyBackdropEverywhere, getActiveBackdrop } from './themeSync';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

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
}

describe('Big Update Gates — R2 CDN, studyPrefs, Auto Night, Bookmarks, ICS & 4-Zone Profile', () => {
  beforeEach(() => {
    installCleanStorage();
    document.body.innerHTML = '';
    document.documentElement.dataset.backdrop = 'mist';
  });

  it('1) R2 CDN config exposes valid HTTPS origin and keeps local relative paths in test/dev', () => {
    expect(DEFAULT_R2_AUDIO_CDN_ORIGIN).toMatch(/^https:\/\/[a-z0-9.-]+\.r2\.dev$/i);
    // In Vitest (PROD === false), getAudioCdnOrigin stays empty so unit tests & dev use local public/audio/
    expect(getAudioCdnOrigin()).toBe('');
  });

  it('2) studyPrefs persists defaults, updates, bookmarks, and generates valid RFC 5545 .ics reminder', () => {
    const def = getStudyPrefs();
    expect(def.defaultAudioRate).toBe(1);
    expect(def.autoPlayQuestionAudio).toBe(true);
    expect(def.hapticsEnabled).toBe(true);
    expect(def.showFloatingAiOrb).toBe(false);

    updateStudyPrefs({
      defaultAudioRate: 0.8,
      autoPlayQuestionAudio: false,
      hapticsEnabled: false,
      showFloatingAiOrb: true,
      reminderTimeHHMM: '21:30',
    });
    const updated = getStudyPrefs();
    expect(updated.defaultAudioRate).toBe(0.8);
    expect(updated.autoPlayQuestionAudio).toBe(false);
    expect(updated.hapticsEnabled).toBe(false);
    expect(updated.showFloatingAiOrb).toBe(true);
    expect(updated.reminderTimeHHMM).toBe('21:30');

    expect(toggleBookmarkedCard('zh:w1:rec')).toBe(true);
    expect(isCardBookmarked('zh:w1:rec')).toBe(true);
    expect(getBookmarkedCardKeys()).toEqual(['zh:w1:rec']);
    expect(toggleBookmarkedCard('zh:w1:rec')).toBe(false);
    expect(isCardBookmarked('zh:w1:rec')).toBe(false);

    const ics = buildDailyReminderIcsContent('21:30', 'Tâm', new Date(2026, 11, 14, 10, 0, 0));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('DTSTART:20261214T213000');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('3) Auto Night Mode switches to night at 21:00, restores light at 09:00, and respects manual override', () => {
    applyBackdropEverywhere('jade');
    updateStudyPrefs({ autoNightMode: true, preferredLightBackdrop: 'jade', manualBackdropOverrideDate: '' });

    const nightResult = syncAutoNightBackdropIfEnabled(new Date(2026, 11, 14, 21, 15, 0));
    expect(nightResult).toBe('night');
    expect(getActiveBackdrop()).toBe('night');

    // User manually picks light backdrop at night -> Auto Night must NOT overwrite on the same day
    applyBackdropEverywhere('mist');
    recordManualBackdropChoice('mist', new Date(2026, 11, 14, 21, 20, 0));
    const afterManual = syncAutoNightBackdropIfEnabled(new Date(2026, 11, 14, 22, 0, 0));
    expect(afterManual).toBe('mist');

    // Next morning (new date) -> Auto Night resumes cleanly using preferred light backdrop
    const nextMorning = syncAutoNightBackdropIfEnabled(new Date(2026, 11, 15, 9, 0, 0));
    expect(nextMorning).toBe('mist');
  });

  it('4) ProfileScreen renders 3 clean Calm Studio tabs (overview/study/system), 7-day rhythm card, and preserves all DOM nodes across tab filters', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      expect(root.querySelectorAll('[data-pr-zone-tab]').length).toBe(3);
      expect(root.querySelector('[data-pr-rhythm-card]')).not.toBeNull();
      expect(root.querySelector('[data-pr-study-prefs-card]')).not.toBeNull();
      expect(root.querySelector('[data-pr-details-diag]')).not.toBeNull();
      expect(root.querySelector('[data-pr-details-backup]')).not.toBeNull();
      expect(root.querySelector('[data-pr-details-danger]')).not.toBeNull();

      // Default tab is 'overview'
      expect(root.querySelector<HTMLElement>('[data-pr-zone="overview"]')?.hidden).toBe(false);
      expect(root.querySelector<HTMLElement>('[data-pr-zone="study"]')?.hidden).toBe(true);

      // Switch to 'study' tab -> hides other zones via `hidden`, keeps DOM selectors intact
      const studyTab = root.querySelector<HTMLButtonElement>('[data-pr-zone-tab="study"]');
      studyTab?.click();
      expect(root.querySelector<HTMLElement>('[data-pr-zone="study"]')?.hidden).toBe(false);
      expect(root.querySelector<HTMLElement>('[data-pr-zone="system"]')?.hidden).toBe(true);
      expect(root.querySelector('[data-pr-reset-all]')).not.toBeNull();
      expect(root.querySelector('[data-pr-age-band="adult"]')).not.toBeNull();
    } finally {
      cleanup();
    }
  });

  it('5) hasPossibleSavedAuthSession safely guards returning users', async () => {
    // In happy-dom without Firebase config configured, returns false cleanly; does not throw
    const res = await hasPossibleSavedAuthSession();
    expect(typeof res).toBe('boolean');
  });
});
