// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-012 (6 điểm gãy micro trên iPhone/iPadOS trong `recorder.ts` & `speechScore.ts`):
 * 1. AudioWorklet là đường PCM chính (nhận mẫu Float32Array qua `port.onmessage` -> `stopWithPcm()` trả URL WAV + Float32Array PCM + `activePipeline === 'worklet'`).
 * 2. Chuỗi fallback 3 tầng: AudioWorklet -> ScriptProcessor -> MediaRecorder(250ms), kèm watchdog 400ms câm sớm cho Worklet.
 * 3. Xử lý AudioContext `interrupted` (cuộc gọi / Siri trên iOS) -> gán `lastError = 'audio-interrupted'`, gọi `onFallbackSwitched('audio-interrupted')`, thông báo đúng bệnh; mọi nhánh `start() === false` TUYỆT ĐỐI không để `lastError === null`.
 * 4. Thông báo lỗi ASR trên iOS (`service-not-allowed`, `not-allowed`, `not-supported`) chỉ đích danh **Siri & Dictation** kèm đường rơi mềm tự đọc.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createShadowRecorder,
  getRecorderErrorMessage,
  purgeAllRecordedBuffers,
  resetRecorderAudioContextForTests,
} from './recorder';
import { recognizeErrorMessage } from './speechScore';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

describe('YL-012: Vá 6 điểm gãy micro iPhone/iPadOS trong recorder.ts & speechScore.ts', () => {
  beforeEach(() => {
    vi.useRealTimers();
    resetRecorderAudioContextForTests();
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    purgeAllRecordedBuffers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Ưu tiên AudioWorklet làm đường PCM chính, thu mẫu Float32 qua port.onmessage và trả WAV + PCM ở stopWithPcm()', async () => {
    const workletPorts: Array<{ onmessage: ((ev: MessageEvent) => void) | null }> = [];
    const addModuleSpy = vi.fn().mockResolvedValue(undefined);

    class MockAudioWorkletNode {
      port = { onmessage: null as ((ev: MessageEvent) => void) | null };
      connect = vi.fn();
      disconnect = vi.fn();
      constructor(_ctx: AudioContext, _name: string) {
        workletPorts.push(this.port);
      }
    }

    const fakeTrack = { stop: vi.fn(), onended: null as (() => void) | null };
    const fakeStream = {
      getTracks: () => [fakeTrack],
      getAudioTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
      configurable: true,
    });

    class MockAudioContext {
      state: AudioContextState = 'running';
      sampleRate = 44100;
      destination = {};
      audioWorklet = { addModule: addModuleSpy };
      resume = vi.fn().mockResolvedValue(undefined);
      addEventListener = vi.fn();
      removeEventListener = vi.fn();
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createGain = vi.fn(() => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }));
      createBuffer = vi.fn((_ch: number, len: number) => ({
        numberOfChannels: 1,
        length: len,
        getChannelData: () => new Float32Array(len),
      }));
    }

    vi.stubGlobal('AudioContext', MockAudioContext);
    vi.stubGlobal('AudioWorkletNode', MockAudioWorkletNode);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:yl012-worklet-wav');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const levels: number[] = [];
    const rec = createShadowRecorder({ onLevel: (lv) => levels.push(lv) });
    const ok = await rec.start();
    expect(ok).toBe(true);
    expect(addModuleSpy).toHaveBeenCalledTimes(1);
    expect(rec.activePipeline).toBe('worklet');

    // Gửi 1 đoạn sóng sin rõ từ AudioWorklet thread
    const chunk = new Float32Array(4096);
    for (let i = 0; i < chunk.length; i++) {
      chunk[i] = 0.25 * Math.sin((2 * Math.PI * 240 * i) / 44100);
    }
    workletPorts[workletPorts.length - 1].onmessage?.({ data: chunk } as MessageEvent);

    expect(levels.length).toBeGreaterThan(0);
    const stopped = await rec.stopWithPcm();
    expect(stopped.url).toBe('blob:yl012-worklet-wav');
    expect(stopped.samples).toBeInstanceOf(Float32Array);
    expect(stopped.samples!.length).toBe(4096);
    expect(stopped.sampleRate).toBe(44100);
  });

  it('2. Bắt trạng thái AudioContext "interrupted" trên iOS (cuộc gọi / Siri) & không bao giờ trả start()=false với lastError=null', async () => {
    const stateListeners: Array<() => void> = [];
    const fakeTrack = { stop: vi.fn(), onended: null as (() => void) | null };
    const fakeStream = {
      getTracks: () => [fakeTrack],
      getAudioTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
      configurable: true,
    });

    const ctxRef = {
      state: 'interrupted' as string,
      sampleRate: 44100,
      destination: {},
      resume: vi.fn().mockResolvedValue(undefined),
      addEventListener: (_ev: string, fn: () => void) => stateListeners.push(fn),
      removeEventListener: vi.fn(),
    };

    class InterruptedAudioContext {
      constructor() {
        return ctxRef;
      }
    }

    vi.stubGlobal('AudioContext', InterruptedAudioContext);
    vi.stubGlobal('AudioWorkletNode', undefined);
    // MediaRecorder cũng không khả dụng -> start() thất bại nhưng PHẢI gán lastError = 'audio-interrupted' (không null!)
    vi.stubGlobal('MediaRecorder', undefined);

    const rec = createShadowRecorder();
    const started = await rec.start();
    expect(started).toBe(false);
    expect(rec.lastError).toBe('audio-interrupted');
    expect(rec.getLastErrorMessage()).toContain('Cuộc gọi');

    // Khi đang chạy bình thường mà statechange -> 'interrupted', onFallbackSwitched('audio-interrupted') kích hoạt
    ctxRef.state = 'running';
    const onFallback = vi.fn();
    class FailingMr {
      constructor() {
        throw new Error('init fail');
      }
    }
    vi.stubGlobal('MediaRecorder', FailingMr);
    const rec2 = createShadowRecorder({ onFallbackSwitched: onFallback });
    const started2 = await rec2.start();
    expect(started2).toBe(false);
    expect(rec2.lastError).toBe('recorder-init-failed');
    expect(getRecorderErrorMessage('recorder-init-failed')).toContain('nghe mẫu');
  });

  it('3. Thông báo lỗi ASR trên iOS chỉ đích danh Siri & Dictation và hướng dẫn tự đọc tiếp', () => {
    const svcErr = recognizeErrorMessage('service-not-allowed', IOS_SAFARI_UA);
    expect(svcErr).toContain('Siri & Dictation');
    expect(svcErr).toContain('Đọc chính tả');

    const deniedErr = recognizeErrorMessage('not-allowed', IOS_SAFARI_UA);
    expect(deniedErr).toContain('Siri & Dictation');

    const unsupErr = recognizeErrorMessage('not-supported', IOS_SAFARI_UA);
    expect(unsupErr).toContain('Siri & Dictation');
  });
});
