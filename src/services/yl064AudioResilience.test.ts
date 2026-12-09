// @vitest-environment happy-dom
/**
 * SPEC-YL-064 (+ YL-063, YL-066, YL-070): Kiểm thử tự động xử lý AudioContext 'interrupted',
 * chặn autoplay (NotAllowedError không fallback TTS), retry mạng + watchdog stalled,
 * gián đoạn hệ điều hành (OS pause trên Radio), và phát bản thu iOS Safari (audioSession + playsinline).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { speakChineseTtsMock } = vi.hoisted(() => ({
  speakChineseTtsMock: vi.fn(),
}));

vi.mock('./langSpeech', () => ({
  speakChineseTts: speakChineseTtsMock,
  stopLangSpeech: vi.fn(),
  speakVietnamesePrompt: vi.fn(),
  speakLangText: vi.fn(),
}));

vi.mock('./contentLoader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./contentLoader')>();
  return {
    ...actual,
    loadCurriculum: async () => ({
      stages: [
        {
          id: 1,
          title: 'Chặng 1',
          subtitle: 'Khởi đầu',
          topics: [{ id: 1, title: 'Chào hỏi cơ bản', subtitle: 'Gặp gỡ lần đầu' }],
        },
      ],
    }),
    loadStageLessons: async () => [
      {
        id: 't1-nghe',
        topicId: 1,
        type: 'nghe',
        title: 'Nghe chào hỏi',
        listeningTracks: [
          {
            speaker: 'Tiểu Minh',
            hanzi: '你好！',
            pinyin: 'nǐ hǎo!',
            vi: 'Xin chào!',
            audio: 'audio/zh/t1/track-1.mp3',
          },
          {
            speaker: 'Lan',
            hanzi: '很高兴认识你。',
            pinyin: 'hěn gāoxìng rènshi nǐ.',
            vi: 'Rất vui được gặp bạn.',
            audio: 'audio/zh/t1/track-2.mp3',
          },
        ],
      },
    ],
    currentTrack: async () => 'hsk',
    resolveStageForTopic: () => 1,
  };
});

import { renderRadioScreen } from '../screens/RadioScreen';
import { audioService } from './audioPlayer';
import {
  configureIosPlaybackAudioSession,
  ensureAudioContextRunning,
  installGlobalAudioUnlockHook,
} from './audioUnlock';
import { playRecordedAudio, stopRecordedPlayback } from './recorder';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return mockStorage;
}

class FakeHtmlAudio extends EventTarget {
  src: string;
  preload = '';
  playbackRate = 1;
  currentTime = 0;
  ended = false;
  attrs = new Map<string, string>();
  playImpl: () => Promise<void>;
  pauseSpy = vi.fn();
  loadSpy = vi.fn();

  constructor(src = '', playImpl?: () => Promise<void>) {
    super();
    this.src = src;
    this.playImpl = playImpl ?? (() => Promise.resolve());
  }

  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }

  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }

  load() {
    this.loadSpy();
  }

  pause() {
    this.pauseSpy();
    this.dispatchEvent(new Event('pause'));
  }

  play(): Promise<void> {
    return this.playImpl();
  }
}

function makeFakeAudioContext(initialState: 'suspended' | 'interrupted' | 'running') {
  const ctx = {
    state: initialState as string,
    currentTime: 0,
    destination: {},
    onstatechange: null as (() => void) | null,
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    createOscillator: vi.fn(() => ({
      type: 'sine',
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createGain: vi.fn(() => ({
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    })),
  };
  return ctx as unknown as AudioContext & {
    state: string;
    resume: ReturnType<typeof vi.fn>;
  };
}

describe('SPEC-YL-064 (+ YL-063, YL-066, YL-070): Audio resilience & iOS Safari unlock', () => {
  const origAudio = globalThis.Audio;

  beforeEach(() => {
    installMemoryStorage();
    speakChineseTtsMock.mockReset();
    audioService.stop();
    audioService.setAudioContextForTests(null);
    stopRecordedPlayback();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    audioService.stop();
    audioService.setAudioContextForTests(null);
    stopRecordedPlayback();
    globalThis.Audio = origAudio;
    vi.restoreAllMocks();
  });

  it('1) đánh thức AudioContext ở trạng thái "interrupted" qua ensureAudioContextRunning, playSfx và global unlock hook', async () => {
    const interruptedCtx = makeFakeAudioContext('interrupted');
    const ok = await ensureAudioContextRunning(interruptedCtx);
    expect(ok).toBe(true);
    expect(interruptedCtx.resume).toHaveBeenCalledTimes(1);
    expect(interruptedCtx.state).toBe('running');

    // playSfx cũng gọi resume() khi AudioContext bị iOS đưa về 'interrupted'
    const sfxCtx = makeFakeAudioContext('interrupted');
    audioService.setAudioContextForTests(sfxCtx);
    audioService.playSfx('ok');
    expect(sfxCtx.resume).toHaveBeenCalledTimes(1);

    // installGlobalAudioUnlockHook tự đánh thức trên cử chỉ pointerdown đầu tiên
    const hookCtx = makeFakeAudioContext('interrupted');
    const detach = installGlobalAudioUnlockHook(() => [hookCtx]);
    window.dispatchEvent(new Event('pointerdown'));
    expect(hookCtx.resume).toHaveBeenCalledTimes(1);
    detach();
  });

  it('2) chặn Autoplay (NotAllowedError): 0 lần retry, RadioScreen KHÔNG fallback sang TTS và hiện nhắc chạm để nghe', async () => {
    const playCalls: string[] = [];
    const FakeAudioCtor = vi.fn((src?: string) => {
      return new FakeHtmlAudio(src ?? '', () => {
        playCalls.push(src ?? '');
        const err = new DOMException('The request is not allowed by the user agent', 'NotAllowedError');
        return Promise.reject(err);
      });
    });
    globalThis.Audio = FakeAudioCtor as unknown as typeof Audio;

    const res = await audioService.playDetailed('audio/zh/t1/hello.mp3');
    expect(res).toEqual({ ok: false, reason: 'autoplay-blocked', retried: false });
    expect(playCalls).toHaveLength(1);

    // Kiểm tra tích hợp trên RadioScreen
    playCalls.length = 0;
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderRadioScreen(root, 1);

    const playBtn = root.querySelector<HTMLButtonElement>('[data-rd-play-all]');
    expect(playBtn).toBeTruthy();
    playBtn!.click();

    await new Promise((r) => setTimeout(r, 20));

    expect(speakChineseTtsMock).toHaveBeenCalledTimes(0);
    expect(root.querySelector('[data-audio-autoplay-prompt]')).toBeTruthy();
    expect(root.querySelector('[data-radio-resume-interrupted]')?.textContent).toContain('Tiếp tục từ câu 1/2');
    cleanup();
  });

  it('3) YL-066: lỗi mạng lần 1 tự retry 1 lần thành công; audio treo vượt watchdog timeoutMs được giải phóng an toàn', async () => {
    const requestedUrls: string[] = [];
    let attempt = 0;
    const RetryAudioCtor = vi.fn((src?: string) => {
      attempt += 1;
      const currentAttempt = attempt;
      requestedUrls.push(src ?? '');
      return new FakeHtmlAudio(src ?? '', () => {
        if (currentAttempt === 1) {
          return Promise.reject(new Error('NetworkError when fetching audio'));
        }
        return Promise.resolve();
      });
    });
    globalThis.Audio = RetryAudioCtor as unknown as typeof Audio;

    const retryRes = await audioService.playDetailed('audio/zh/t1/retry-ok.mp3', { maxRetries: 1 });
    expect(retryRes).toEqual({ ok: true, reason: 'none', retried: true });
    expect(requestedUrls).toHaveLength(2);
    expect(requestedUrls[1]).toContain('retry=1');

    // Trường hợp treo vĩnh viễn không resolve/reject -> watchdog cắt đúng timeoutMs
    const createdStalled: FakeHtmlAudio[] = [];
    const StalledAudioCtor = vi.fn((src?: string) => {
      const a = new FakeHtmlAudio(src ?? '', () => new Promise<void>(() => {}));
      createdStalled.push(a);
      return a;
    });
    globalThis.Audio = StalledAudioCtor as unknown as typeof Audio;

    const stalledRes = await audioService.playDetailed('audio/zh/t1/hang.mp3', {
      timeoutMs: 40,
      maxRetries: 0,
    });
    expect(stalledRes).toEqual({ ok: false, reason: 'stalled-timeout', retried: false });
    expect(createdStalled[0].pauseSpy).toHaveBeenCalledTimes(1);
  });

  it('4) YL-070: hệ điều hành bắn pause giữa chừng -> RadioScreen thoát "Đang phát" và hiện nút tiếp tục đúng vị trí câu', async () => {
    const created: FakeHtmlAudio[] = [];
    const OkAudioCtor = vi.fn((src?: string) => {
      const a = new FakeHtmlAudio(src ?? '', () => Promise.resolve());
      created.push(a);
      return a;
    });
    globalThis.Audio = OkAudioCtor as unknown as typeof Audio;

    const interruptSpy = vi.fn();
    const off = audioService.onOsInterrupted(interruptSpy);

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderRadioScreen(root, 1);

    root.querySelector<HTMLButtonElement>('[data-rd-play-all]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(root.textContent).toContain('Đang phát lượt 1/2');
    expect(created.length).toBeGreaterThanOrEqual(1);

    // Giả lập iOS cuộc gọi / Siri bắn pause trực tiếp lên thẻ <audio> (không qua audioService.stop())
    created[0].dispatchEvent(new Event('pause'));
    await new Promise((r) => setTimeout(r, 10));

    expect(interruptSpy).toHaveBeenCalledTimes(1);
    expect(root.textContent).not.toContain('Đang phát lượt 1/2');
    const resumeBtn = root.querySelector<HTMLButtonElement>('[data-radio-resume-interrupted]');
    expect(resumeBtn).toBeTruthy();
    expect(resumeBtn!.textContent).toContain('Tiếp tục từ câu 1/2');

    off();
    cleanup();
  });

  it('5) YL-063 + YL-069: playRecordedAudio dừng audio mẫu, đặt audioSession = "playback" và ưu tiên <audio playsinline>', async () => {
    const audioSessionObj = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', {
      value: audioSessionObj,
      configurable: true,
      writable: true,
    });

    const created: FakeHtmlAudio[] = [];
    const RecAudioCtor = vi.fn((src?: string) => {
      const a = new FakeHtmlAudio(src ?? '', () => Promise.resolve());
      created.push(a);
      return a;
    });
    globalThis.Audio = RecAudioCtor as unknown as typeof Audio;

    const stopSpy = vi.spyOn(audioService, 'stop');
    const configured = configureIosPlaybackAudioSession();
    expect(configured).toBe(true);
    expect(audioSessionObj.type).toBe('playback');

    // Reset lại để chắc chắn playRecordedAudio tự thiết lập lại
    audioSessionObj.type = 'ambient';
    const played = await playRecordedAudio('blob:mock-user-recording');
    expect(played).toBe(true);
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(audioSessionObj.type).toBe('playback');
    expect(created).toHaveLength(1);
    expect(created[0].getAttribute('playsinline')).toBe('');
    expect(created[0].src).toBe('blob:mock-user-recording');
  });
});
