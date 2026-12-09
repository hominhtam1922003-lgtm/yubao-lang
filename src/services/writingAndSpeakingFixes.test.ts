import { describe, expect, it, vi } from 'vitest';
import { getCalibratedStrokeOptions } from '../utils/hanziWriterHelper';
import { evaluatePronunciation, pickBestPronunciationReport } from './pronunciationCoach';
import { isSilentPcmBuffer } from './recorder';
import {
  convertArabicDigitsToChinese,
  pickBestChinesePronunciationScore,
  RecognizeError,
  recognizeOnce,
  scorePronunciation,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
} from './speechScore';

describe('Writing calibration & Speaking scoring fixes', () => {
  it('calibrates HanziWriter stroke options so real strokes register while keeping direction & order strict', () => {
    const withOutline = getCalibratedStrokeOptions(true);
    expect(withOutline.leniency).toBeGreaterThanOrEqual(1.0);
    expect(withOutline.averageDistanceThreshold).toBe(350);
    expect(withOutline.acceptBackwardsStrokes).toBe(false);
    expect(withOutline.markStrokeCorrectAfterMisses).toBe(false);

    const memoryOnly = getCalibratedStrokeOptions(false);
    expect(memoryOnly.leniency).toBeGreaterThan(withOutline.leniency);
    expect(memoryOnly.acceptBackwardsStrokes).toBe(false);
  });

  it('scores Chinese homophones, Arabic digits, and Traditional chars accurately while catching tone errors', () => {
    expect(convertArabicDigitsToChinese('3点')).toBe('三点');
    expect(convertArabicDigitsToChinese('12')).toBe('十二');
    expect(convertArabicDigitsToChinese('2025年')).toBe('二零二五年');

    // Đồng âm chuẩn thanh điệu -> 100%
    expect(scorePronunciation('他', '她').scorePct).toBe(100);
    expect(scorePronunciation('在家做饭', '再家坐饭').scorePct).toBe(100);
    expect(scorePronunciation('喝茶', '呵茶').scorePct).toBe(100);

    // Số Ả Rập từ Web Speech API zh-CN -> 100%
    expect(scorePronunciation('三点', '3点').scorePct).toBe(100);
    expect(scorePronunciation('十二', '12').scorePct).toBe(100);
    expect(scorePronunciation('两个', '2个').scorePct).toBe(100);

    // Phồn thể -> 100%
    expect(scorePronunciation('学习中文', '學習中文').scorePct).toBe(100);

    // YL-013: Sai chữ khác âm (买 vs 卖) -> verdict = 'unclear', KHÔNG suy luận toneOnly từ ASR, KHÔNG chứa %
    const mismatchErr = scorePronunciation('买', '卖');
    expect(mismatchErr.verdict).toBe('unclear');
    expect(mismatchErr.chars[0]?.status).toBe('wrong');
    expect('toneOnly' in (mismatchErr.chars[0] ?? {})).toBe(false);
    expect(mismatchErr.reasonVi).not.toContain('%');
    expect(mismatchErr.reasonVi).not.toMatch(/thanh điệu|lệch thanh/i);

    // Sai hẳn chữ -> 0%
    expect(scorePronunciation('猫', '狗').scorePct).toBe(0);

    // Chọn phương án tốt nhất từ alternatives
    const bestZh = pickBestChinesePronunciationScore('五点', ['误点', '5点']);
    expect(bestZh.score.scorePct).toBe(100);
  });

  it('scores English contractions, numbers, times, currency and Japanese mixed Kanji/Kana accurately', () => {
    expect(evaluatePronunciation('en', 'I am a student.', "I'm a student").scorePct).toBe(100);
    expect(evaluatePronunciation('en', "How's it going?", 'How is it going').scorePct).toBe(100);
    expect(evaluatePronunciation('en', "It is three o'clock.", "It's 3:00").scorePct).toBe(100);
    expect(evaluatePronunciation('en', 'That costs five dollars.', 'That costs $5').scorePct).toBe(100);
    expect(evaluatePronunciation('en', 'I do not know.', "I don't know").scorePct).toBe(100);

    // Tiếng Nhật hỗn hợp Kanji + Hiragana + Katakana + số
    const jaMixed1 = evaluatePronunciation('ja', '学校に行きます', 'がっこうに行きます', 'がっこうにいきます');
    expect(jaMixed1.scorePct).toBe(100);
    const jaMixed2 = evaluatePronunciation('ja', '学校に行きます', '学校にいきます', 'がっこうにいきます');
    expect(jaMixed2.scorePct).toBe(100);
    expect(evaluatePronunciation('ja', 'コーヒー', 'こーひー').scorePct).toBe(100);
    expect(evaluatePronunciation('ja', '三時', '3時').scorePct).toBe(100);

    // Sai trợ từ Nhật vẫn phải bị trừ điểm
    const jaWrongParticle = evaluatePronunciation('ja', '学校に行きます', '学校を行きます', 'がっこうにいきます');
    expect(jaWrongParticle.scorePct).toBeLessThan(100);

    // Chọn best alternative qua nhiều ứng viên
    const bestJa = pickBestPronunciationReport('ja', '学校に行きます', ['がっこうをいきます', 'がっこうに行きます'], 'がっこうにいきます');
    expect(bestJa.report.scorePct).toBe(100);
  });

  it('gracefully stops and scores interim speech when stopSignal fires instead of aborting', async () => {
    const interimSeen: string[] = [];
    const stopCtrl = new AbortController();

    class InterimRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: ((ev: SpeechRecognitionEventLike) => void) | null = null;
      onerror = null;
      onend: (() => void) | null = null;
      start() {
        queueMicrotask(() => {
          this.onresult?.({
            resultIndex: 0,
            results: {
              length: 1,
              0: { isFinal: false, length: 1, 0: { transcript: '你好' } },
            },
          });
          stopCtrl.abort();
        });
      }
      stop() {
        queueMicrotask(() => this.onend?.());
      }
      abort() {}
    }

    const out = await recognizeOnce({
      ctor: InterimRec,
      target: '你好',
      lang: 'zh-CN',
      stopSignal: stopCtrl.signal,
      onInterim: (t) => interimSeen.push(t),
    });
    expect(interimSeen).toEqual(['你好']);
    expect(out.transcript).toBe('你好');

    // Hard abort via `signal` still rejects with RecognizeError('aborted')
    const abortCtrl = new AbortController();
    const abortSpy = vi.fn();
    class HangingRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult = null;
      onerror = null;
      onend = null;
      start() {
        queueMicrotask(() => abortCtrl.abort());
      }
      stop() {}
      abort() {
        abortSpy();
      }
    }
    await expect(recognizeOnce({ ctor: HangingRec, signal: abortCtrl.signal })).rejects.toMatchObject({
      kind: 'aborted',
    } satisfies Partial<RecognizeError>);
    expect(abortSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps short voiced speech inside long pauses valid and releases SpeechRecognition on final result', async () => {
    // 95% khoảng lặng + 5% giọng nói đỉnh 0.03 -> KHÔNG bị loại oan là im lặng
    const paddedVoice = new Float32Array(20000);
    for (let i = 9000; i < 9500; i++) paddedVoice[i] = Math.sin(i * 0.2) * 0.03;
    expect(isSilentPcmBuffer(paddedVoice)).toBe(false);

    const stopSpy = vi.fn();
    class FinalRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: ((ev: SpeechRecognitionEventLike) => void) | null = null;
      onerror = null;
      onend = null;
      start() {
        queueMicrotask(() => {
          this.onresult?.({
            resultIndex: 0,
            results: {
              length: 1,
              0: { isFinal: true, length: 1, 0: { transcript: '你好' } },
            },
          });
        });
      }
      stop() {
        stopSpy();
      }
      abort() {}
    }
    const res = await recognizeOnce({ ctor: FinalRec, target: '你好', lang: 'zh-CN' });
    expect(res.transcript).toBe('你好');
    expect(stopSpy).toHaveBeenCalledTimes(1);
  });
});
