// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShadowRecorder } from './recorder';
import {
  RecognizeError,
  recognizeErrorMessage,
  recognizeOnce,
  type SpeechRecognitionLike,
} from './speechScore';

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

describe('Lỗi 156 (iPhone Safari): Chấm nói ASR không kẹt "Đang chấm điểm..." + timeout + báo lỗi rõ + qua bài 0 phạt + kiểm Thu âm tự nghe', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('1) Khi bấm "Dừng & chấm" mà iOS Safari treo im (không bắn onresult/onend/onerror), recognizeOnce thoát bằng RecognizeError(timeout) đúng hạn', async () => {
    let abortCalled = false;
    class HangingSafariRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: SpeechRecognitionLike['onresult'] = null;
      onerror: SpeechRecognitionLike['onerror'] = null;
      onend: SpeechRecognitionLike['onend'] = null;
      start() {
        // Treo im không trả kết quả
      }
      stop() {
        // Treo im sau stop() giống WebKit iOS Safari
      }
      abort() {
        abortCalled = true;
      }
    }

    const stopCtrl = new AbortController();
    const p = recognizeOnce({
      target: '你好',
      lang: 'zh-CN',
      timeoutMs: 12000,
      stopTimeoutMs: 2500,
      stopSignal: stopCtrl.signal,
      ctor: HangingSafariRec,
      voiceCloudPolicy: { allowed: true },
    });

    // Người dùng bấm "Dừng & chấm" sau 1s
    vi.advanceTimersByTime(1000);
    stopCtrl.abort();

    // Sau đúng 2.5s phải thoát timeout, không kẹt vô hạn
    const caught = p.catch((e) => e);
    await vi.advanceTimersByTimeAsync(2600);
    const err = await caught;
    expect(err).toBeInstanceOf(RecognizeError);
    expect((err as RecognizeError).kind).toBe('timeout');
    expect(abortCalled).toBe(true);

    const iosMsg = recognizeErrorMessage('timeout', IPHONE_SAFARI_UA);
    expect(iosMsg).toContain('iPhone/Safari');
    expect(iosMsg).toContain('Đọc chính tả');
    expect(iosMsg).toContain('Thu âm tự nghe');
    expect(iosMsg).toContain('không bị phạt');
  });

  it('2) Khi iOS Safari bắn onerror("aborted") lúc bấm "Dừng & chấm" nhưng đã có interim, cứu và chấm ngay interim thay vì vứt bỏ', async () => {
    let instance: SpeechRecognitionLike | null = null;
    class AbortingWithInterimRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: SpeechRecognitionLike['onresult'] = null;
      onerror: SpeechRecognitionLike['onerror'] = null;
      onend: SpeechRecognitionLike['onend'] = null;
      constructor() {
        instance = this;
      }
      start() {
        // Bắn interim ngay khi người dùng đọc "你好"
        queueMicrotask(() => {
          this.onresult?.({
            resultIndex: 0,
            results: {
              length: 1,
              0: {
                length: 1,
                isFinal: false,
                0: { transcript: '你好' },
              },
            },
          });
        });
      }
      stop() {
        // WebKit bug: stop() kích hoạt onerror('aborted')
        this.onerror?.({ error: 'aborted' });
      }
      abort() {
        /* noop */
      }
    }

    const stopCtrl = new AbortController();
    const p = recognizeOnce({
      target: '你好',
      lang: 'zh-CN',
      stopSignal: stopCtrl.signal,
      ctor: AbortingWithInterimRec,
      voiceCloudPolicy: { allowed: true },
    });

    await Promise.resolve();
    expect(instance).not.toBeNull();
    stopCtrl.abort();

    const outcome = await p;
    expect(outcome.transcript).toBe('你好');
  });

  it('3) Khi iOS Safari bắn onerror("aborted") lúc bấm "Dừng & chấm" mà chưa có interim, trả RecognizeError(timeout) — KHÔNG bị UI nuốt im', async () => {
    class AbortingEmptyRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: SpeechRecognitionLike['onresult'] = null;
      onerror: SpeechRecognitionLike['onerror'] = null;
      onend: SpeechRecognitionLike['onend'] = null;
      start() {
        /* silent */
      }
      stop() {
        this.onerror?.({ error: 'aborted' });
      }
      abort() {
        /* noop */
      }
    }

    const stopCtrl = new AbortController();
    const p = recognizeOnce({
      target: '你好',
      lang: 'zh-CN',
      stopSignal: stopCtrl.signal,
      ctor: AbortingEmptyRec,
      voiceCloudPolicy: { allowed: true },
    });
    const caught = p.catch((e) => e);
    stopCtrl.abort();
    const err = await caught;
    expect(err).toBeInstanceOf(RecognizeError);
    expect((err as RecognizeError).kind).toBe('timeout');
  });

  it('4) DuoLessonScreen & LangLessonScreen đều có watchdog 3.5s chống kẹt "Đang chấm điểm..." và KHÔNG nuốt lỗi khi stopController đã abort', () => {
    for (const rel of ['src/screens/DuoLessonScreen.ts', 'src/screens/LangLessonScreen.ts']) {
      const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(src).toContain('asrScoringWatchdog');
      expect(src).toContain('stopTimeoutMs: 2500');
      expect(src).toContain('controller.signal.aborted && !stopController.signal.aborted');
      expect(src).not.toContain('controller.signal.aborted || stopController.signal.aborted');
      // Nút qua bài không phạt luôn mở ngay khi asrFailedOnce = true hoặc speakStatusIsErr = true
      expect(src).toContain('Mình đã tự đọc theo mẫu → Tiếp tục');
    }
  });

  it('5) Đường "Thu âm tự nghe" (createShadowRecorder): không treo vô hạn nếu getUserMedia kẹt trên iOS Safari', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn(() => new Promise(() => {})), // treo vô hạn
      },
    });
    const rec = createShadowRecorder();
    const startP = rec.start();
    await vi.advanceTimersByTimeAsync(8500);
    const ok = await startP;
    expect(ok).toBe(false);
    expect(rec.lastError).toBeTruthy();
    expect(rec.getLastErrorMessage().length).toBeGreaterThan(10);
  });
});
