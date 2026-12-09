// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-071 (Thanh mức âm lượng trực tiếp, phát hiện câm sớm 400ms & kiểm định ồn nền/rè micro):
 * 1. Đạt 5/5 phân loại tín hiệu PCM tổng hợp: `silent-zero-stream`, `too-quiet`, `clipped`, `noisy-background`, `good`.
 * 2. Watchdog câm sớm 400ms: `ScriptProcessorNode` bơm toàn 0 trong 450ms -> tự chuyển sang `MediaRecorder.start(250)` và gọi `onFallbackSwitched('early-zero-pcm')`.
 * 3. `captureMode: 'tone-f0'` tắt `autoGainControl` & `noiseSuppression`; `onLevel` trả giá trị trong `[0, 1]`; không chứa ngôn ngữ đổ lỗi người học (`"bạn bấm Dừng quá sớm"`, `"tắt tiếng"`).
 * 4. Thanh level meter `[data-mic-level-meter]` & hộp gợi ý `[data-mic-quality-advice]` hoạt động mượt mà trong DOM.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assessPcmRecordingQuality,
  renderLiveMicMeterHtml,
  renderMicQualityAdviceHtml,
  updateLiveMicMeterDom,
} from './audioQualityAnalyzer';
import { createShadowRecorder, getRecorderErrorMessage, purgeAllRecordedBuffers } from './recorder';

function makeSine(length: number, amplitude: number, freqHz = 220, sr = 44100, clamp = false): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let v = amplitude * Math.sin((2 * Math.PI * freqHz * i) / sr);
    if (clamp) {
      if (v > 1) v = 1;
      if (v < -1) v = -1;
    }
    out[i] = v;
  }
  return out;
}

describe('YL-071: Thanh mức âm lượng trực tiếp, câm sớm 400ms & phân tích chất lượng SNR/rè', () => {
  beforeEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    purgeAllRecordedBuffers();
    vi.restoreAllMocks();
  });

  it('1. Phân loại chính xác 5/5 tín hiệu PCM tổng hợp (silent-zero-stream, too-quiet, clipped, noisy-background, good)', () => {
    const sr = 44100;

    // 1a. Mảng toàn 0 -> silent-zero-stream
    const zeros = new Float32Array(sr);
    const rZero = assessPcmRecordingQuality(zeros, sr);
    expect(rZero.verdict).toBe('silent-zero-stream');
    expect(rZero.adviceVi).toBeTruthy();

    // 1b. Sóng sin biên độ 0.001 -> too-quiet
    const quiet = makeSine(sr, 0.001, 220, sr);
    const rQuiet = assessPcmRecordingQuality(quiet, sr);
    expect(rQuiet.verdict).toBe('too-quiet');
    expect(rQuiet.adviceVi).toBeTruthy();

    // 1c. Sóng sin biên độ 1.2 kẹp tại ±1.0 (>= 5% mẫu chạm 0.98) -> clipped
    const clipped = makeSine(sr, 1.2, 220, sr, true);
    const rClip = assessPcmRecordingQuality(clipped, sr);
    expect(rClip.verdict).toBe('clipped');
    expect(rClip.clipRatio).toBeGreaterThanOrEqual(0.02);
    expect(rClip.adviceVi).toBeTruthy();

    // 1d. Nhiễu trắng phẳng biên độ 0.15 đều suốt 2 giây -> noisy-background (SNR < 6 dB)
    const noisy = new Float32Array(sr * 2);
    let seed = 1337;
    for (let i = 0; i < noisy.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noisy[i] = ((seed / 0xffffffff) * 2 - 1) * 0.15;
    }
    const rNoisy = assessPcmRecordingQuality(noisy, sr);
    expect(rNoisy.verdict).toBe('noisy-background');
    expect(rNoisy.estimatedSnrDb).toBeLessThan(6);
    expect(rNoisy.adviceVi).toBeTruthy();

    // 1e. Nền nhỏ 0.004 + đoạn giọng nói 0.25 xen kẽ -> good (SNR >= 15 dB, adviceVi === null)
    const good = new Float32Array(sr * 2);
    for (let i = 0; i < good.length; i++) {
      const inSpeech = i >= sr * 0.6 && i < sr * 1.4;
      const amp = inSpeech ? 0.25 : 0.004;
      good[i] = amp * Math.sin((2 * Math.PI * 240 * i) / sr);
    }
    const rGood = assessPcmRecordingQuality(good, sr);
    expect(rGood.verdict).toBe('good');
    expect(rGood.estimatedSnrDb).toBeGreaterThanOrEqual(15);
    expect(rGood.adviceVi).toBeNull();

    // Toàn bộ adviceVi không chứa ngôn ngữ đổ lỗi
    for (const rep of [rZero, rQuiet, rClip, rNoisy]) {
      expect(rep.adviceVi ?? '').not.toContain('bạn bấm Dừng quá sớm');
      expect(rep.adviceVi ?? '').not.toContain('tắt tiếng');
    }
  });

  it('2. Watchdog câm sớm 400ms: ScriptProcessor bơm toàn 0 trong 450ms -> tự chuyển MediaRecorder.start(250) & gọi onFallbackSwitched("early-zero-pcm")', async () => {
    vi.useFakeTimers();

    const mrStartSpy = vi.fn();
    const mrStopSpy = vi.fn();
    const createdProcs: Array<{
      onaudioprocess: ((ev: { inputBuffer: { getChannelData: (c: number) => Float32Array } }) => void) | null;
    }> = [];

    class MockMediaRecorder {
      state = 'inactive';
      mimeType = 'audio/mp4';
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor(_stream: MediaStream, _opts?: MediaRecorderOptions) {}
      start(timeslice?: number) {
        this.state = 'recording';
        mrStartSpy(timeslice);
      }
      requestData() {
        this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mp4' }) });
      }
      stop() {
        this.state = 'inactive';
        mrStopSpy();
        this.onstop?.();
      }
      static isTypeSupported() {
        return true;
      }
    }

    const fakeTrack = { stop: vi.fn(), onended: null as (() => void) | null };
    const fakeStream = {
      getTracks: () => [fakeTrack],
      getAudioTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    const getUserMediaMock = vi.fn().mockResolvedValue(fakeStream);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: getUserMediaMock },
      configurable: true,
    });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    vi.stubGlobal('MediaRecorder', MockMediaRecorder);

    class MockAudioContext {
      state = 'running';
      sampleRate = 44100;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createAnalyser = vi.fn(() => ({
        fftSize: 512,
        connect: vi.fn(),
        disconnect: vi.fn(),
        getFloatTimeDomainData: (arr: Float32Array) => arr.fill(0),
      }));
      createGain = vi.fn(() => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }));
      createScriptProcessor = vi.fn(() => {
        const proc = {
          onaudioprocess: null as ((ev: { inputBuffer: { getChannelData: (c: number) => Float32Array } }) => void) | null,
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        createdProcs.push(proc);
        return proc;
      });
    }
    vi.stubGlobal('AudioContext', MockAudioContext);

    const onFallback = vi.fn();
    const levels: number[] = [];
    const rec = createShadowRecorder({
      captureMode: 'tone-f0',
      onLevel: (lv) => levels.push(lv),
      onFallbackSwitched: onFallback,
    });

    const started = await rec.start();
    expect(started).toBe(true);

    // Xác nhận captureMode: 'tone-f0' tắt AGC & noiseSuppression
    expect(getUserMediaMock).toHaveBeenCalledWith({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    // Bơm luồng toàn 0 qua ScriptProcessor trong 450ms
    const zeroChunk = new Float32Array(4096);
    createdProcs[createdProcs.length - 1]?.onaudioprocess?.({ inputBuffer: { getChannelData: () => zeroChunk } });
    await vi.advanceTimersByTimeAsync(450);

    expect(onFallback).toHaveBeenCalledWith('early-zero-pcm');
    expect(mrStartSpy).toHaveBeenCalledWith(250);
    expect(levels.length).toBeGreaterThan(0);
    for (const lv of levels) {
      expect(lv).toBeGreaterThanOrEqual(0);
      expect(lv).toBeLessThanOrEqual(1);
    }

    const blobUrl = await rec.stop();
    expect(blobUrl).toBeTruthy();
    expect(mrStopSpy).toHaveBeenCalled();
  });

  it('3. Thông báo lỗi empty-or-silent không đổ lỗi người dùng & DOM level meter + quality advice render chuẩn', () => {
    const msg = getRecorderErrorMessage('empty-or-silent');
    expect(msg).not.toContain('bạn bấm Dừng quá sớm');
    expect(msg).not.toContain('tắt tiếng');
    expect(msg.length).toBeGreaterThan(15);

    document.body.innerHTML = `
      <div>${renderLiveMicMeterHtml(0.1)}</div>
      <div>${renderMicQualityAdviceHtml({
        verdict: 'clipped',
        rms: 0.5,
        peak: 1,
        clipRatio: 0.08,
        estimatedSnrDb: 20,
        frameCount: 50,
        adviceVi: 'Tiếng thu hơi bị rè do micro quá sát miệng — thử giữ máy cách khoảng 15–20 cm nhé.',
      })}</div>
    `;

    expect(document.querySelector('[data-mic-level-meter]')).not.toBeNull();
    expect(document.querySelectorAll('[data-mic-meter-bar]').length).toBe(5);
    updateLiveMicMeterDom(document.body, 0.9);
    const middleBar = document.querySelector<HTMLElement>('[data-mic-meter-bar="2"]')!;
    expect(middleBar.style.transform).toContain('scaleY(');
    expect(document.querySelector('[data-mic-quality-advice="clipped"]')).not.toBeNull();
  });
});
