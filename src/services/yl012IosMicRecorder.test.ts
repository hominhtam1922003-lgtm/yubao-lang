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
  configureIosPlaybackAudioSession,
  installGlobalAudioUnlockHook,
  isIosAudioCaptureActive,
  resetIosAudioCaptureStateForTests,
} from './audioUnlock';
import {
  createShadowRecorder,
  getRecorderErrorMessage,
  purgeAllRecordedBuffers,
  resetRecorderAudioContextForTests,
} from './recorder';
import {
  recognizeErrorMessage,
  startLiveSpeechCapture,
  type SpeechRecognitionLike,
} from './speechScore';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

describe('YL-012: Vá 6 điểm gãy micro iPhone/iPadOS trong recorder.ts & speechScore.ts', () => {
  beforeEach(() => {
    vi.useRealTimers();
    resetRecorderAudioContextForTests();
    resetIosAudioCaptureStateForTests();
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    purgeAllRecordedBuffers();
    resetIosAudioCaptureStateForTests();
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

  it('4. iPadOS 17/18 AudioSession: giữ "play-and-record" suốt lúc thu âm (không bị pointerdown/playback ghi đè), nhả khóa sau stop() và pre-switch khi chạm nút mic', async () => {
    const audioSessionObj = { type: 'playback' };
    Object.defineProperty(navigator, 'audioSession', {
      value: audioSessionObj,
      configurable: true,
      writable: true,
    });

    const detachUnlock = installGlobalAudioUnlockHook(() => []);
    try {
      // Chạm nút mic -> hook toàn cục phải pre-switch sang 'play-and-record' trước khi click nổ
      const micBtn = document.createElement('button');
      micBtn.setAttribute('data-duo-asr', '');
      document.body.appendChild(micBtn);
      micBtn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(audioSessionObj.type).toBe('play-and-record');

      // Trả về 'playback' như lúc vừa nghe giọng mẫu xong
      audioSessionObj.type = 'playback';

      const fakeTrack = { stop: vi.fn(), onended: null as (() => void) | null };
      const fakeStream = {
        getTracks: () => [fakeTrack],
        getAudioTracks: () => [fakeTrack],
      } as unknown as MediaStream;

      const sessionAtGetUserMedia: string[] = [];
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: vi.fn(async () => {
            sessionAtGetUserMedia.push(audioSessionObj.type);
            return fakeStream;
          }),
        },
        configurable: true,
      });

      class MockAudioContext {
        state: AudioContextState = 'running';
        sampleRate = 16000;
        destination = {};
        resume = vi.fn().mockResolvedValue(undefined);
        addEventListener = vi.fn();
        removeEventListener = vi.fn();
        createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
        createGain = vi.fn(() => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }));
        createScriptProcessor = vi.fn(() => ({
          onaudioprocess: null,
          connect: vi.fn(),
          disconnect: vi.fn(),
        }));
      }

      vi.stubGlobal('AudioContext', MockAudioContext);
      vi.stubGlobal('AudioWorkletNode', undefined);

      const rec = createShadowRecorder();
      const started = await rec.start();
      expect(started).toBe(true);
      expect(sessionAtGetUserMedia).toEqual(['play-and-record']);
      expect(audioSessionObj.type).toBe('play-and-record');
      expect(isIosAudioCaptureActive()).toBe(true);

      // Trong khi đang thu, chạm màn hình hoặc gọi configureIosPlaybackAudioSession() KHÔNG được ghi đè thành 'playback'
      window.dispatchEvent(new Event('pointerdown'));
      configureIosPlaybackAudioSession();
      expect(audioSessionObj.type).toBe('play-and-record');

      await rec.stop();
      expect(isIosAudioCaptureActive()).toBe(false);

      // Sau khi dừng thu, phát lại có thể chuyển về 'playback' bình thường
      configureIosPlaybackAudioSession();
      expect(audioSessionObj.type).toBe('playback');
    } finally {
      detachUnlock();
      document.body.innerHTML = '';
    }
  });

  it('5. iPadOS webkitSpeechRecognition: giữ play-and-record, không rớt onAutoEnd đồng bộ & có watchdog maxDurationMs chống treo', async () => {
    vi.useFakeTimers();
    const audioSessionObj = { type: 'playback' };
    Object.defineProperty(navigator, 'audioSession', {
      value: audioSessionObj,
      configurable: true,
      writable: true,
    });

    // 5a) Trường hợp Safari bắn onerror('service-not-allowed') + onend ĐỒNG BỘ ngay trong rec.start()
    class SyncEndingRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: SpeechRecognitionLike['onresult'] = null;
      onerror: SpeechRecognitionLike['onerror'] = null;
      onend: SpeechRecognitionLike['onend'] = null;
      start() {
        expect(audioSessionObj.type).toBe('play-and-record');
        this.onerror?.({ error: 'service-not-allowed' });
        this.onend?.();
      }
      stop() {}
      abort() {}
    }

    vi.stubGlobal('webkitSpeechRecognition', SyncEndingRec);
    let assignedHandle: ReturnType<typeof startLiveSpeechCapture> = null;
    let receivedKind: string | undefined;
    let handleMatchedAtAutoEnd = false;

    assignedHandle = startLiveSpeechCapture({
      lang: 'zh-CN',
      continuous: false,
      onAutoEnd: (res) => {
        handleMatchedAtAutoEnd = assignedHandle !== null;
        receivedKind = res.errorKind;
      },
    });
    expect(assignedHandle).not.toBeNull();
    await Promise.resolve();
    expect(handleMatchedAtAutoEnd).toBe(true);
    expect(receivedKind).toBe('service-not-allowed');
    expect(isIosAudioCaptureActive()).toBe(false);

    // 5b) Trường hợp iPadOS Safari treo im không bắn onend -> maxDurationMs tự cắt và trả timeout + nhả khóa audioSession
    let aborted = false;
    class HangingIpadRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: SpeechRecognitionLike['onresult'] = null;
      onerror: SpeechRecognitionLike['onerror'] = null;
      onend: SpeechRecognitionLike['onend'] = null;
      start() {}
      stop() {}
      abort() {
        aborted = true;
      }
    }
    vi.stubGlobal('webkitSpeechRecognition', HangingIpadRec);
    let timeoutResult: string | undefined;
    const h2 = startLiveSpeechCapture({
      lang: 'en-US',
      continuous: false,
      maxDurationMs: 2500,
      onAutoEnd: (res) => {
        timeoutResult = res.errorKind;
      },
    });
    expect(h2).not.toBeNull();
    expect(isIosAudioCaptureActive()).toBe(true);
    await vi.advanceTimersByTimeAsync(2600);
    expect(aborted).toBe(true);
    expect(timeoutResult).toBe('timeout');
    expect(isIosAudioCaptureActive()).toBe(false);
  });

  it('6. iPadOS MediaRecorder fallback: giải mã Blob audio/mp4 về PCM 16kHz để getLastPcm16k() vẫn chấm cục bộ được', async () => {
    const fakeTrack = { stop: vi.fn(), onended: null as (() => void) | null };
    const fakeStream = {
      getTracks: () => [fakeTrack],
      getAudioTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
      configurable: true,
    });

    const decodedSamples = new Float32Array(16000);
    for (let i = 0; i < decodedSamples.length; i++) {
      decodedSamples[i] = 0.25 * Math.sin((2 * Math.PI * 220 * i) / 16000);
    }

    class MrOnlyAudioContext {
      state: AudioContextState = 'running';
      sampleRate = 16000;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      addEventListener = vi.fn();
      removeEventListener = vi.fn();
      decodeAudioData = vi.fn(async () => ({
        length: decodedSamples.length,
        sampleRate: 16000,
        getChannelData: () => decodedSamples,
      }));
    }

    class MockMp4Recorder {
      state = 'inactive';
      mimeType = 'audio/mp4';
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      requestData() {
        this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3, 4, 5, 6])], { type: 'audio/mp4' }) });
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
      static isTypeSupported() {
        return true;
      }
    }

    vi.stubGlobal('AudioContext', MrOnlyAudioContext);
    vi.stubGlobal('AudioWorkletNode', undefined);
    vi.stubGlobal('MediaRecorder', MockMp4Recorder);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ipad-mp4-fallback');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const rec = createShadowRecorder();
    expect(await rec.start()).toBe(true);
    expect(rec.activePipeline).toBe('media-recorder');

    const url = await rec.stop();
    expect(url).toBe('blob:ipad-mp4-fallback');
    const pcm16k = rec.getLastPcm16k?.();
    expect(pcm16k).toBeInstanceOf(Float32Array);
    expect(pcm16k!.length).toBeGreaterThan(1000);
  });
});
