// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm C — Hàng đợi âm thanh (P0):
 * 1. Khi người học bấm nghe liên tiếp từ A -> B -> C (hoặc chuyển câu/chuyển màn), clip cũ bị cắt (`superseded`)
 *    TUYỆT ĐỐI KHÔNG rơi sang Web Speech TTS gây hàng đợi đọc nối đuôi 25–50 giây.
 * 2. Chỉ clip mục tiêu cuối cùng được phát; `audioService.stop()` & `stopLangSpeech()` luôn cắt sạch cả Audio lẫn `speechSynthesis`.
 * 3. Lời gọi `speakLangText` đang chờ manifest async bị vô hiệu ngay lập tức nếu đã chuyển mục/chuyển màn (`stopLangSpeech()`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stopAllRouteAudio } from '../router';
import { audioService } from './audioPlayer';
import {
  setLangAudioManifestForTest,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from './langSpeech';

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

class ControlledAudio extends EventTarget {
  static instances: ControlledAudio[] = [];
  src: string;
  playbackRate = 1;
  currentTime = 0;
  ended = false;
  paused = false;
  resolvePlay!: () => void;

  constructor(src = '') {
    super();
    this.src = src;
    ControlledAudio.instances.push(this);
  }
  setAttribute() {}
  pause() {
    this.paused = true;
  }
  play(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.resolvePlay = resolve;
    });
  }
}

describe('Cụm C (P0) — Hàng đợi âm thanh: cắt sạch clip cũ, không rơi TTS dồn hàng đợi', () => {
  const origAudio = globalThis.Audio;

  beforeEach(() => {
    ControlledAudio.instances = [];
    vi.stubGlobal('Audio', ControlledAudio);
    setLangAudioManifestForTest('en', {
      'old sentence one': 'audio/en/old-1.mp3',
      'old sentence two': 'audio/en/old-2.mp3',
      'target word': 'audio/en/target.mp3',
    });
    setLangAudioManifestForTest('zh', {
      '你好': 'audio/zh/nihao.mp3',
      '谢谢': 'audio/zh/xiexie.mp3',
    });
  });

  afterEach(() => {
    stopLangSpeech();
    vi.stubGlobal('Audio', origAudio);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('C1. Bấm nghe liên tiếp 3 mục EN: 2 clip cũ bị cắt (superseded) KHÔNG rơi sang Web Speech TTS, chỉ phát clip cuối', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtt {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtt);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speaking: false, pending: false, paused: false, getVoices: () => [], speak: speakMock, cancel: cancelMock },
    });

    speakLangText('en', 'old sentence one');
    speakLangText('en', 'old sentence two');
    speakLangText('en', 'target word');

    // Cho cả 3 Audio resolve (2 cái đầu đã bị supersede)
    for (const a of ControlledAudio.instances) {
      a.resolvePlay();
    }
    await flush(60);

    // 2 clip cũ bị pause ngay, clip cuối vẫn đang chạy và 0 lời gọi fallback speechSynthesis.speak()
    expect(ControlledAudio.instances.length).toBe(3);
    expect(ControlledAudio.instances[0].paused).toBe(true);
    expect(ControlledAudio.instances[1].paused).toBe(true);
    expect(ControlledAudio.instances[2].src).toContain('audio/en/target.mp3');
    expect(ControlledAudio.instances[2].paused).toBe(false);
    expect(speakMock).not.toHaveBeenCalled();
    expect(cancelMock).toHaveBeenCalled();
  });

  it('C2. audioService.play() khi bị cắt chủ đích bởi clip mới trả true (không kích hoạt nhánh fallback TTS của màn hình)', async () => {
    const p1 = audioService.play('audio/zh/nihao.mp3');
    const p2 = audioService.play('audio/zh/xiexie.mp3');
    for (const a of ControlledAudio.instances) a.resolvePlay();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(true);
    expect(r2).toBe(true);
  });

  it('C3. Chuyển màn (stopAllRouteAudio) huỷ sạch cả TTS trễ 40ms lẫn audio ZH đang chờ', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtt {
      text: string;
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtt);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speaking: true, pending: true, paused: false, getVoices: () => [], speak: speakMock, cancel: cancelMock },
    });

    speakChineseTts('这句话没有本地音频');
    stopAllRouteAudio();
    await flush(80);

    expect(speakMock).not.toHaveBeenCalled();
    expect(cancelMock).toHaveBeenCalled();
  });
});
