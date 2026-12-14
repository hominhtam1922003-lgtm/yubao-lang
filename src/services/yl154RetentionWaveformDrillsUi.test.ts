// @vitest-environment happy-dom
/**
 * Test DOM UI YL-154 mục (b), (c), (d) (`SPEC-VONG-HOC.md` Mục 3.2, 3.3, 3.4):
 * 1. Mục (b) Retention Check 14 ngày trên `ProfileScreen`: gieo `unitCompletedAt` quá 14 ngày → hiện banner
 *    `[data-pr-due-retention-banner]`, bấm thật làm trọn 5 câu không gợi ý → cập nhật `delayedRetentionPct` tách biệt.
 * 2. Mục (c) `ShadowingWaveformOverlay`: trích đủ 64 cột sóng âm mẫu & người học từ PCM thật (`stopWithPcm`),
 *    phóng to vùng 30% cuối từ (`[data-wf-tail-highlight="0.3"]`), đủ 2 nút nối tiếp/song song, 0 điểm `%` giả,
 *    0 gọi mạng / 0 ASR, và huỷ sạch PCM + `URL.revokeObjectURL` khi unmount (`D-13`).
 * 3. Mục (d) `LangLabScreen`:
 *    - EN Tab 5 "Giữ âm cuối": nghe chọn âm cuối → mở phản hồi + Shadowing Waveform tô sáng 30% cuối từ.
 *    - JA Tab 6 "Độ dài là nghĩa": ẩn nhịp phách mora trước khi chọn → mở `[data-ja-mora-pattern]` (●/—/◌) + Shadowing Waveform sau khi chọn.
 */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractWaveformPeaks64,
  mountShadowingWaveformOverlay,
  WAVEFORM_BAR_COUNT,
} from '../components/ShadowingWaveformOverlay';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import type { ShadowRecorder } from './recorder';
import { recordUnitCompletedAt } from './retentionCheck14Day';

function makeVoicePcm(durationSec = 0.4, sampleRate = 16_000): Float32Array {
  const n = Math.round(durationSec * sampleRate);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const env = Math.sin((Math.PI * i) / n);
    out[i] = env * 0.25 * Math.sin((2 * Math.PI * 210 * i) / sampleRate);
  }
  return out;
}

function makeMockRecorder(samples: Float32Array, url: string): ShadowRecorder {
  return {
    supported: true,
    lastError: null,
    lastQualityReport: null,
    activePipeline: 'worklet',
    getLastErrorMessage: () => '',
    start: vi.fn(async () => true),
    stop: vi.fn(async () => url),
    stopWithPcm: vi.fn(async () => ({ url, samples, sampleRate: 16_000 })),
  };
}

describe('YL-154 (b/c/d): Retention 14d UI, ShadowingWaveformOverlay & EN/JA L1 Drills (Tab B)', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('YL-154(c): ShadowingWaveformOverlay draws 64 mirrored bars, 30% tail highlight, 0% fake score, 0 ASR/network & D-13 RAM purge', async () => {
    const src = readFileSync(resolve(process.cwd(), 'src/components/ShadowingWaveformOverlay.ts'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/speechScore|SpeechRecognition|\bfetch\s*\(|XMLHttpRequest/);

    const pcm = makeVoicePcm(0.45);
    const extracted = extractWaveformPeaks64(pcm);
    expect(extracted.isSilent).toBe(false);
    expect(extracted.peaks.length).toBe(WAVEFORM_BAR_COUNT);

    const host = document.getElementById('app')!;
    const blobUrl = 'blob:yl154c-wf-test';
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const cleanup = mountShadowingWaveformOverlay(host, {
      lang: 'en',
      targetText: 'right',
      referencePeaks64: extracted.peaks,
      highlightTailFraction: 0.3,
      recorderFactory: () => makeMockRecorder(pcm, blobUrl),
    });

    expect(host.querySelectorAll('[data-wf-ref-bar]').length).toBe(64);
    expect(host.querySelector('[data-wf-tail-highlight="0.3"]')).toBeTruthy();

    // Thu âm & vẽ 64 cột sóng giọng người học
    host.querySelector<HTMLButtonElement>('[data-wf-rec-btn]')!.click();
    await vi.waitFor(() => {
      expect(host.querySelector<HTMLButtonElement>('[data-wf-rec-btn]')?.textContent).toBeTruthy();
    }, { timeout: 2000, interval: 15 });
    host.querySelector<HTMLButtonElement>('[data-wf-rec-btn]')!.click();
    await vi.waitFor(() => {
      expect(host.querySelectorAll('[data-wf-learner-bar]').length).toBe(64);
    }, { timeout: 2000, interval: 15 });
    expect(host.querySelector('[data-wf-play-seq]')).toBeTruthy();
    expect(host.querySelector('[data-wf-play-sync]')).toBeTruthy();
    // 0 điểm % giả (chỉ có "0 điểm % giả" và "30% cuối từ", không có điểm chấm kiểu "85%" / "92%")
    expect(host.textContent).not.toMatch(/Điểm:\s*\d+%|\b[5-9]\d%\b/);

    cleanup();
    expect(revokeSpy).toHaveBeenCalledWith(blobUrl);
    expect(pcm.every((v) => v === 0)).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('YL-154(b): ProfileScreen shows due 14-day Retention Check, completes 5 no-hint questions & displays delayedRetentionPct', async () => {
    await recordUnitCompletedAt('en:u1', '2026-11-01');
    const root = document.getElementById('app')!;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      expect(root.querySelector('[data-pr-delayed-retention]')).toBeTruthy();
      expect(root.querySelector('[data-pr-due-retention-banner]')).toBeTruthy();
      const startBtn = root.querySelector<HTMLButtonElement>('[data-pr-start-retention-check="en:u1"]');
      expect(startBtn).toBeTruthy();
      startBtn!.click();
      await vi.waitFor(() => {
        expect(root.querySelector('[data-pr-retention-runner]')).toBeTruthy();
      }, { timeout: 4000, interval: 20 });

      for (let i = 0; i < 5; i++) {
        const pick = root.querySelector<HTMLButtonElement>('[data-pr-ret-pick]');
        if (pick) {
          pick.click();
        } else {
          const inp = root.querySelector<HTMLInputElement>('[data-pr-ret-input]');
          if (inp) {
            inp.value = 'hello';
            inp.dispatchEvent(new Event('input'));
          }
          root.querySelector<HTMLButtonElement>('[data-pr-ret-submit]')!.click();
        }
        if (i < 4) {
          await vi.waitFor(() => {
            expect(root.querySelector('[data-pr-retention-runner]')?.textContent).toContain(`Câu ${i + 2}/`);
          }, { timeout: 2000, interval: 15 });
        }
      }

      await vi.waitFor(() => {
        expect(root.querySelector('[data-pr-retention-done]')).toBeTruthy();
      }, { timeout: 4000, interval: 20 });
      const valText = root.querySelector('[data-pr-delayed-retention-value]')?.textContent ?? '';
      expect(valText).toMatch(/\d+%/);
      expect(valText).toContain('1 chủ đề đã kiểm chứng');
    } finally {
      cleanup();
    }
  });

  it('YL-154(d): LangLabScreen mounts EN "Giữ âm cuối" (30% tail waveform) and JA "Độ dài là nghĩa" (mora rhythm + waveform)', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/phonics';
    const cleanEn = await renderLangLabScreen(root, 'en-phonics');
    try {
      root.querySelector<HTMLButtonElement>('[data-ipa-tab="final-consonants"]')!.click();
      expect(root.querySelector('[data-en-final-consonant-drill]')).toBeTruthy();
      // Chưa chọn -> chưa hiện waveform bước 2
      expect(root.querySelector('[data-shadowing-waveform-overlay]')).toBeNull();
      root.querySelector<HTMLButtonElement>('[data-en-fc-pick]')!.click();
      expect(root.querySelector('[data-en-fc-feedback]')).toBeTruthy();
      expect(root.querySelector('[data-shadowing-waveform-overlay]')).toBeTruthy();
      expect(root.querySelector('[data-wf-tail-highlight="0.3"]')).toBeTruthy();
    } finally {
      cleanEn();
    }

    window.location.hash = '#/ja/kana';
    const cleanJa = await renderLangLabScreen(root, 'ja-kana');
    try {
      root.querySelector<HTMLButtonElement>('[data-k-tab="duration"]')!.click();
      expect(root.querySelector('[data-ja-duration-drill]')).toBeTruthy();
      // Ẩn nhịp phách mora trước khi trả lời
      expect(root.querySelector('[data-ja-mora-pattern]')).toBeNull();
      root.querySelector<HTMLButtonElement>('[data-ja-dur-pick]')!.click();
      expect(root.querySelector('[data-ja-mora-pattern]')).toBeTruthy();
      expect(root.querySelector('[data-ja-target-mora]')?.textContent).toMatch(/[●—◌]/);
      expect(root.querySelector('[data-shadowing-waveform-overlay]')).toBeTruthy();
    } finally {
      cleanJa();
    }
  });
});
