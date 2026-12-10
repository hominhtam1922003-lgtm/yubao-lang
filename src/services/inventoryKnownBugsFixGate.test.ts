// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCard } from 'ts-fsrs';
import { renderAppShell } from '../components/AppShell';
import {
  mountShadowingWaveformOverlay,
  WAVEFORM_BAR_COUNT,
} from '../components/ShadowingWaveformOverlay';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { audioService } from './audioPlayer';
import { clearAllDbStores, getDb, resetDbHandle, type SrsCardRecord } from './db';
import { setLangAudioManifestForTest } from './langSpeech';
import {
  loadReferencePeaks64,
  resetReferencePeaksCacheForTests,
} from './referencePeaksLoader';
import { recordUnitCompletedAt } from './retentionCheck14Day';
import {
  buyPracticePassWithGems,
  currentWeekKey,
  ensureProgress,
  ensureSettings,
  hasActiveWeeklyPracticePass,
  recordStudyActivity,
  reviewCardAndAward,
  WEEKLY_PASS_REVIEW_BONUS_XP,
} from './srsEngine';

const ROOT_DIR = resolve(__dirname, '../..');

function readJson(relPath: string): unknown {
  return JSON.parse(readFileSync(resolve(ROOT_DIR, relPath), 'utf8'));
}

describe('Inventory Known Bugs Fix Gate — YL-154(b), YL-154(d), YL-011', () => {
  beforeEach(async () => {
    try {
      window.localStorage?.clear?.();
      window.sessionStorage?.clear?.();
    } catch {
      // ignore in restricted environments
    }
    resetReferencePeaksCacheForTests();
    setLangAudioManifestForTest('en', undefined);
    setLangAudioManifestForTest('ja', undefined);
    resetDbHandle();
    await clearAllDbStores();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('YL-154(b): ProfileScreen 14-day retention listen-recall question renders working audio buttons (1x & 0.72x)', async () => {
    const enManifest = readJson('public/audio/en/manifest.json') as Record<string, string>;
    setLangAudioManifestForTest('en', enManifest);
    const playDetailedSpy = vi
      .spyOn(audioService, 'playDetailed')
      .mockResolvedValue({ ok: true, reason: 'none', retried: false });

    // Seed an EN unit completed > 14 days ago so it is due for 14-day retention check
    await recordUnitCompletedAt('en:u1', '2026-11-01');

    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);

    try {
      const startBtn = root.querySelector<HTMLButtonElement>('[data-pr-start-retention-check="en:u1"]');
      expect(startBtn).not.toBeNull();
      startBtn!.click();

      // Wait for async loadLangCourse + render
      for (let i = 0; i < 40 && !root.querySelector('[data-pr-retention-runner]'); i++) {
        await new Promise((r) => setTimeout(r, 25));
      }

      const runner = root.querySelector('[data-pr-retention-runner]');
      expect(runner).not.toBeNull();

      const play1x = runner!.querySelector<HTMLButtonElement>('[data-pr-ret-play="1"]');
      const playSlow = runner!.querySelector<HTMLButtonElement>('[data-pr-ret-play="0.72"]');
      expect(play1x).not.toBeNull();
      expect(playSlow).not.toBeNull();
      expect(runner!.querySelectorAll('[data-pr-ret-pick]').length).toBeGreaterThanOrEqual(2);

      play1x!.click();
      playSlow!.click();
      await new Promise((r) => setTimeout(r, 20));

      expect(playDetailedSpy).toHaveBeenCalledTimes(2);
      expect(playDetailedSpy.mock.calls[0][1]?.rate).toBe(1);
      expect(playDetailedSpy.mock.calls[1][1]?.rate).toBe(0.72);
      expect(String(playDetailedSpy.mock.calls[0][0])).toMatch(/^audio\/en\/.+\.mp3$/);
    } finally {
      cleanup();
    }
  });

  it('YL-154(d): ShadowingWaveformOverlay & LangLabScreen load real 64-bar peaks from public/audio/{en,ja}/peaks-s*.json', async () => {
    const enPeaks1 = readJson('public/audio/en/peaks-s1.json') as { items: Record<string, number[]> };
    const jaPeaks1 = readJson('public/audio/ja/peaks-s1.json') as { items: Record<string, number[]> };
    const [enSampleAudio, enExpectedPeaks] = Object.entries(enPeaks1.items)[0];
    const [jaSampleAudio, jaExpectedPeaks] = Object.entries(jaPeaks1.items)[0];

    expect(enExpectedPeaks).toHaveLength(WAVEFORM_BAR_COUNT);
    expect(jaExpectedPeaks).toHaveLength(WAVEFORM_BAR_COUNT);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const mAudio = url.match(/audio\/(en|ja|zh)\/(peaks-s[1-4]\.json|manifest\.json)(?:\?|$)/);
      if (mAudio) {
        const data = readJson(`public/audio/${mAudio[1]}/${mAudio[2]}`);
        return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      const mContent = url.match(/content\/(en|ja)\/stage-([1-4])\/words\.json(?:\?|$)/);
      if (mContent) {
        const data = readJson(`content/${mContent[1]}/stage-${mContent[2]}/words.json`);
        return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not found', { status: 404 });
    });

    const loadedEn = await loadReferencePeaks64('en', enSampleAudio);
    const loadedJa = await loadReferencePeaks64('ja', `/${jaSampleAudio}`);
    expect(loadedEn).toEqual(enExpectedPeaks);
    expect(loadedJa).toEqual(jaExpectedPeaks);

    // 1. Direct mount verification (EN + JA)
    const hostEn = document.createElement('div');
    const hostJa = document.createElement('div');
    document.body.append(hostEn, hostJa);

    const stopEn = mountShadowingWaveformOverlay(hostEn, {
      lang: 'en',
      targetText: 'cat',
      audio: enSampleAudio,
      highlightTailFraction: 0.3,
    });
    const stopJa = mountShadowingWaveformOverlay(hostJa, {
      lang: 'ja',
      targetText: 'おばあさん',
      audio: jaSampleAudio,
    });

    await new Promise((r) => setTimeout(r, 30));

    const secEn = hostEn.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]');
    const secJa = hostJa.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]');
    expect(secEn?.dataset.wfPeaksSource).toBe('manifest');
    expect(secJa?.dataset.wfPeaksSource).toBe('manifest');
    expect(hostEn.querySelectorAll('[data-wf-ref-bar]').length).toBe(WAVEFORM_BAR_COUNT);
    expect(hostJa.querySelectorAll('[data-wf-ref-bar]').length).toBe(WAVEFORM_BAR_COUNT);

    const expectedBar0H = String(Math.max(2, Math.round((enExpectedPeaks[0] / 100) * 48)));
    expect(hostEn.querySelector('[data-wf-ref-bar="0"]')?.getAttribute('height')).toBe(expectedBar0H);

    stopEn();
    stopJa();

    // 2. End-to-end LangLabScreen verification (#/en/phonics & #/ja/kana drills)
    const root = document.createElement('div');
    document.body.appendChild(root);

    window.location.hash = '#/en/phonics';
    const cleanEnLab = await renderLangLabScreen(root, 'en-phonics');
    try {
      root.querySelector<HTMLButtonElement>('[data-ipa-tab="final-consonants"]')!.click();
      root.querySelector<HTMLButtonElement>('[data-en-fc-pick]')!.click();
      for (let i = 0; i < 20; i++) {
        if (root.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]')?.dataset.wfPeaksSource === 'manifest') {
          break;
        }
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(
        root.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]')?.dataset.wfPeaksSource,
      ).toBe('manifest');
    } finally {
      cleanEnLab();
    }

    window.location.hash = '#/ja/kana';
    const cleanJaLab = await renderLangLabScreen(root, 'ja-kana');
    try {
      root.querySelector<HTMLButtonElement>('[data-k-tab="duration"]')!.click();
      root.querySelector<HTMLButtonElement>('[data-ja-dur-pick]')!.click();
      for (let i = 0; i < 20; i++) {
        if (root.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]')?.dataset.wfPeaksSource === 'manifest') {
          break;
        }
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(
        root.querySelector<HTMLElement>('[data-shadowing-waveform-overlay]')?.dataset.wfPeaksSource,
      ).toBe('manifest');
    } finally {
      cleanJaLab();
    }
  });

  it('YL-011: Weekly Practice Pass (60 Gems) actively boosts FSRS due-card review XP (+50%) and updates AppShell UI', async () => {
    await recordStudyActivity({ xpEarned: 10, gemsEarned: 100, source: 'lesson', activityKey: 'seed:gems' });

    const pastDue = new Date(Date.now() - 3600_000);
    const createdIso = new Date(Date.now() - 86_400_000).toISOString();
    const makeDueCard = (id: string): SrsCardRecord => ({
      key: `zh:${id}:vocab`,
      itemId: id,
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['zh', 'stage-1'],
      card: { ...createEmptyCard(), due: pastDue },
      createdAt: createdIso,
      updatedAt: createdIso,
    });
    const card1 = makeDueCard('test-card-1');
    const card2 = makeDueCard('test-card-2');
    const db = await getDb();
    await db.put('cards', card1);
    await db.put('cards', card2);

    // Without weekly pass: due card awards baseline 6 XP
    const beforePass = await ensureProgress();
    expect(hasActiveWeeklyPracticePass(beforePass)).toBe(false);
    const resWithoutPass = await reviewCardAndAward(card1, 'Good', 6);
    expect(resWithoutPass.wasDue).toBe(true);
    expect(resWithoutPass.xpAwarded).toBe(6);

    // Buy weekly pass for current week (60 Gems)
    const weekId = `weekly-drill:${currentWeekKey()}`;
    const buy = await buyPracticePassWithGems(weekId, 60);
    expect(buy.ok).toBe(true);
    expect(buy.progress).toBeDefined();
    expect(hasActiveWeeklyPracticePass(buy.progress!)).toBe(true);

    // With weekly pass active: due card awards 6 + WEEKLY_PASS_REVIEW_BONUS_XP (9 XP)
    const resWithPass = await reviewCardAndAward(card2, 'Good', 6);
    expect(resWithPass.wasDue).toBe(true);
    expect(resWithPass.xpAwarded).toBe(6 + WEEKLY_PASS_REVIEW_BONUS_XP);

    // AppShell reflects active weekly pass benefit clearly
    const root = document.createElement('div');
    document.body.appendChild(root);
    const latestProgress = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root, progress: latestProgress, settings });
    const activeEl = root.querySelector('[data-practice-pass-active]');
    expect(activeEl?.textContent).toContain('+50% XP ôn FSRS');
  });
});
