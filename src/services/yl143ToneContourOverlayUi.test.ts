// @vitest-environment happy-dom
/**
 * Test DOM UI YL-143 — Biểu đồ chồng đường cao độ F0 mẫu & giọng người học (`ToneContourOverlay.ts` — SPEC-THANH-DIEU Mục 3.3 & 6.2):
 * 1. Kiểm tĩnh `D-07` & `D-13`: `ToneContourOverlay.ts` chứa 0 tham chiếu ASR (`speechScore`/`SpeechRecognition`) và 0 gọi mạng (`fetch`/`XMLHttpRequest`).
 * 2. Thu tín hiệu sin sweep thật (Thanh 2: 190 Hz → 270 Hz) qua `stopWithPcm()` → vẽ cả `[data-overlay-ref-path]` và
 *    `[data-overlay-learner-path]`, sinh gợi ý quan sát `[data-overlay-visual-hint]` KHÔNG điểm `%` & KHÔNG phán Đúng/Sai.
 * 3. Thu tín hiệu câm (`Float32Array` toàn 0) → KHÔNG vẽ `[data-overlay-learner-path]`, hiển thị hộp `[data-overlay-unmeasurable="too-quiet"]`.
 * 4. Vòng đời RAM `D-13`: khi unmount hoặc xoá bản thu → `URL.revokeObjectURL` được gọi ngay, mảng PCM bị xoá trắng về 0,
 *    và spy `fetch` xác nhận 0 request mạng chứa audio/PCM.
 * 5. Tích hợp vào `SentenceToneBreakdown`: bấm `[data-stb-toggle-overlay]` mở & đóng sạch `[data-tone-contour-overlay]`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearF0ManifestCacheForTests,
  mountSentenceToneBreakdown,
} from '../components/SentenceToneBreakdown';
import { mountToneContourOverlay } from '../components/ToneContourOverlay';
import type { ShadowRecorder } from './recorder';

function generateSineSweepPcm(
  fStartHz: number,
  fEndHz: number,
  durationSec: number,
  sampleRate = 16_000,
  amplitude = 0.28,
): Float32Array {
  const padSamples = Math.round(0.06 * sampleRate);
  const voiceSamples = Math.round(durationSec * sampleRate);
  const out = new Float32Array(padSamples * 2 + voiceSamples);
  let phase = 0;
  for (let i = 0; i < voiceSamples; i++) {
    const t = i / Math.max(1, voiceSamples - 1);
    const freq = fStartHz + (fEndHz - fStartHz) * t;
    phase += (2 * Math.PI * freq) / sampleRate;
    out[padSamples + i] = amplitude * Math.sin(phase);
  }
  return out;
}

function createMockRecorder(samples: Float32Array, url: string, sampleRate = 16_000): ShadowRecorder {
  return {
    supported: true,
    lastError: null,
    lastQualityReport: null,
    activePipeline: 'worklet',
    getLastErrorMessage: () => '',
    start: vi.fn(async () => true),
    stop: vi.fn(async () => url),
    stopWithPcm: vi.fn(async () => ({ url, samples, sampleRate })),
  };
}

describe('YL-143: ToneContourOverlay DOM UI & D-13 RAM lifecycle (Tab B)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('D-07 & D-13 static guard: ToneContourOverlay.ts has 0 ASR and 0 network calls', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/components/ToneContourOverlay.ts'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/speechScore|pronunciationCoach|SpeechRecognition|webkitSpeechRecognition/);
    expect(code).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon/);
  });

  it('draws both reference and learner F0 paths for real sine-sweep PCM, shows observation-only hint (0% score), and purges RAM on unmount', async () => {
    const host = document.getElementById('app')!;
    const pcm = generateSineSweepPcm(190, 275, 0.42, 16_000);
    const blobUrl = 'blob:yl143-learner-test';
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const cleanup = mountToneContourOverlay(host, {
      hanzi: '麻',
      pinyin: 'má',
      recorderFactory: () => createMockRecorder(pcm, blobUrl, 16_000),
    });

    // Trước khi thu: đã có đường mẫu tham chiếu, chưa có đường người học
    expect(host.querySelector('[data-overlay-ref-path]')).toBeTruthy();
    expect(host.querySelector('[data-overlay-learner-path]')).toBeNull();

    // Bấm 1: bắt đầu thu -> Bấm 2: dừng & trích F0 thật qua stopWithPcm()
    host.querySelector<HTMLButtonElement>('[data-overlay-rec-btn]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    host.querySelector<HTMLButtonElement>('[data-overlay-rec-btn]')!.click();
    await new Promise((r) => setTimeout(r, 25));

    expect(host.querySelector('[data-overlay-learner-path]')).toBeTruthy();
    expect(host.querySelector('[data-overlay-unmeasurable]')).toBeNull();
    const hint = host.querySelector('[data-overlay-visual-hint]')?.textContent ?? '';
    expect(hint.length).toBeGreaterThan(10);
    // Cấm điểm % và phán Đúng/Sai khẳng định ở GĐ2
    expect(hint).not.toMatch(/\d+\s*%|ĐẠT|KHÔNG ĐẠT/i);

    // D-13: unmount giải phóng tức thì Blob URL + xoá trắng mảng PCM về 0 + 0 gọi mạng
    cleanup();
    expect(revokeSpy).toHaveBeenCalledWith(blobUrl);
    expect(pcm.every((v) => v === 0)).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('never draws learner contour for silent PCM and shows [data-overlay-unmeasurable="too-quiet"]', async () => {
    const host = document.getElementById('app')!;
    const silentPcm = new Float32Array(16_000 * 0.4);
    const cleanup = mountToneContourOverlay(host, {
      hanzi: '好',
      pinyin: 'hǎo',
      recorderFactory: () => createMockRecorder(silentPcm, 'blob:yl143-silent', 16_000),
    });

    try {
      host.querySelector<HTMLButtonElement>('[data-overlay-rec-btn]')!.click();
      await new Promise((r) => setTimeout(r, 15));
      host.querySelector<HTMLButtonElement>('[data-overlay-rec-btn]')!.click();
      await new Promise((r) => setTimeout(r, 25));

      expect(host.querySelector('[data-overlay-learner-path]')).toBeNull();
      const box = host.querySelector('[data-overlay-unmeasurable="too-quiet"]');
      expect(box).toBeTruthy();
      expect(box?.textContent).toContain('Chưa đo được đường cao độ');
    } finally {
      cleanup();
    }
  });

  it('mounts cleanly inside SentenceToneBreakdown when toggling [data-stb-toggle-overlay]', () => {
    const host = document.getElementById('app')!;
    const cleanup = mountSentenceToneBreakdown(host, {
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      vi: 'xin chào',
    });
    try {
      expect(host.querySelector('[data-tone-contour-overlay]')).toBeNull();
      host.querySelector<HTMLButtonElement>('[data-stb-toggle-overlay]')!.click();
      expect(host.querySelector('[data-tone-contour-overlay]')).toBeTruthy();
      host.querySelector<HTMLButtonElement>('[data-stb-toggle-overlay]')!.click();
      expect(host.querySelector('[data-tone-contour-overlay]')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('loads real referenceContour from public/audio/zh/f0-contours-s1.json into ToneContourOverlay (YL-143)', async () => {
    clearF0ManifestCacheForTests();
    const manifestPath = path.resolve(process.cwd(), 'public/audio/zh/f0-contours-s1.json');
    const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
    const parsed = JSON.parse(manifestRaw) as Record<string, { durSec: number; medianHz: number; st: Array<number | null> }>;
    const sampleAudioKey = Object.keys(parsed)[0];
    expect(sampleAudioKey).toBeTruthy();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('f0-contours-s1.json')) {
          return new Response(manifestRaw, { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response('Not Found', { status: 404 });
      }),
    );

    const host = document.getElementById('app')!;
    const cleanup = mountSentenceToneBreakdown(host, {
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      vi: 'xin chào',
      audio: sampleAudioKey,
    });
    try {
      host.querySelector<HTMLButtonElement>('[data-stb-toggle-overlay]')!.click();
      await new Promise((r) => setTimeout(r, 40));
      const ov = host.querySelector('[data-tone-contour-overlay]');
      expect(ov).toBeTruthy();
      expect(ov?.getAttribute('data-overlay-ref-source')).toBe('manifest');
      expect(host.querySelector('[data-overlay-ref-path]')?.getAttribute('d')).toBeTruthy();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      clearF0ManifestCacheForTests();
    }
  });
});
