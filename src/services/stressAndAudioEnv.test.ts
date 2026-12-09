/**
 * Bộ Giả Lập Stress-Test Toàn Diện & Đa Môi Trường (`stressAndAudioEnv.test.ts`):
 * - Giả lập 7 môi trường người dùng (Chrome Desktop, iOS/iPadOS Safari, Firefox, LAN HTTP không HTTPS,
 *   từ chối Micro, thiếu phần cứng Micro, Micro bị Zoom chiếm, Micro tắt tiếng / im lặng, mất mạng).
 * - Giả lập đầu vào đối kháng ngôn ngữ (dấu chấm, viết tắt, sai trợ từ Nhật を/が, macron ō/ū, XSS, emoji,
 *   lệch thanh điệu/phụ âm cuối, JSON localStorage hỏng, lỗi mạng 500/404, số điện thoại sai chuẩn).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { escapeHtml } from '../utils/html';
import { parseHashRoute } from '../router';
import {
  AI_SCENARIOS,
  explainAnswerWithAi,
  generateAiRoleplayTurn,
} from './aiTutorService';
import { normalizeVietnamPhoneE164 } from './authService';
import { gradeChineseInput, gradeVietnameseInput } from './duoSessionGenerator';
import { gradeLangTargetAnswer, loadLangStageWords } from './langCourseEngine';
import { loadLangProgress } from './langProgressStore';
import { getAudioEnvironmentDiagnostics, speakLangText } from './langSpeech';
import { evaluatePronunciation } from './pronunciationCoach';
import {
  classifyGetUserMediaError,
  encodeMonoWavBlob,
  getRecorderErrorMessage,
  isSilentPcmBuffer,
} from './recorder';
import {
  getSpeechRecognitionCtor,
  RecognizeError,
  recognizeErrorMessage,
  recognizeOnce,
  scorePronunciation,
  type SpeechRecognitionLike,
} from './speechScore';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('1. Giả lập toàn bộ lỗi Micro, Thu âm WAV & Nhận diện giọng nói (7 Môi trường)', () => {
  it('Môi trường iOS/Firefox: không có SpeechRecognition -> trả RecognizeError("not-supported") có thông điệp rơi về WAV', async () => {
    expect(getSpeechRecognitionCtor({})).toBeNull();
    await expect(recognizeOnce({ ctor: null, lang: 'en-US' })).rejects.toMatchObject({
      kind: 'not-supported',
    });
    expect(recognizeErrorMessage('not-supported')).toContain('chưa hỗ trợ');
  });

  it('Môi trường bị chặn quyền Mic / mất phần cứng / bị Zoom chiếm / mất mạng / im lặng không nói', async () => {
    // 1. Phân loại chính xác các DOMException của getUserMedia
    expect(classifyGetUserMediaError({ name: 'NotAllowedError' })).toBe('permission-denied');
    expect(classifyGetUserMediaError({ name: 'PermissionDeniedError' })).toBe('permission-denied');
    expect(classifyGetUserMediaError({ name: 'NotFoundError' })).toBe('no-device');
    expect(classifyGetUserMediaError({ name: 'NotReadableError' })).toBe('device-busy');
    expect(classifyGetUserMediaError({ name: 'TrackStartError' })).toBe('device-busy');
    expect(getRecorderErrorMessage('insecure-context')).toContain('HTTPS');
    expect(getRecorderErrorMessage('permission-denied')).toContain('ổ khóa');
    expect(getRecorderErrorMessage('device-busy')).toContain('Zoom');

    // 2. Phát hiện Micro bị tắt tiếng ở phần cứng (toàn mẫu 0 hoặc tiếng ồn nền cực nhỏ)
    expect(isSilentPcmBuffer(new Float32Array(4096))).toBe(true);
    expect(isSilentPcmBuffer(new Float32Array([0.0001, -0.0002, 0.0001]))).toBe(true);
    // Tín hiệu giọng nói thật (RMS > 0.002) -> KHÔNG bị coi là im lặng
    const realVoice = new Float32Array(2048);
    for (let i = 0; i < realVoice.length; i++) realVoice[i] = Math.sin(i * 0.1) * 0.15;
    expect(isSilentPcmBuffer(realVoice)).toBe(false);

    // 3. Đóng gói WAV 16-bit PCM chuẩn RIFF/WAVE (tương thích 100% iOS/iPadOS/Android/PC)
    const wav = encodeMonoWavBlob(realVoice, 44100);
    expect(wav.type).toBe('audio/wav');
    expect(wav.size).toBe(44 + realVoice.length * 2);

    // 4. Giả lập mọi mã lỗi SpeechRecognition (not-allowed, network, audio-capture, no-speech)
    for (const [rawErr, expectedKind] of [
      ['not-allowed', 'not-allowed'],
      ['service-not-allowed', 'service-not-allowed'],
      ['network', 'network'],
      ['audio-capture', 'audio-capture'],
      ['no-speech', 'no-speech'],
    ] as const) {
      class FailingRec implements SpeechRecognitionLike {
        lang = '';
        interimResults = false;
        continuous = false;
        maxAlternatives = 1;
        onresult = null;
        onerror: ((ev: { error: string }) => void) | null = null;
        onend = null;
        start() {
          queueMicrotask(() => this.onerror?.({ error: rawErr }));
        }
        stop() {}
        abort() {}
      }
      await expect(recognizeOnce({ ctor: FailingRec, lang: 'en-US' })).rejects.toMatchObject({
        kind: expectedKind,
      });
    }
  });

  it('ASR chọn phương án tốt nhất trong 3 alternatives cho CẢ 3 ngôn ngữ (Trung, Anh, Nhật Hiragana)', async () => {
    const makeMockRec = (alts: string[]) =>
      class MockRec implements SpeechRecognitionLike {
        lang = '';
        interimResults = false;
        continuous = false;
        maxAlternatives = 3;
        onresult: ((ev: { resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; length: number; [k: number]: { transcript: string } } } }) => void) | null = null;
        onerror = null;
        onend = null;
        start() {
          queueMicrotask(() => {
            const resObj: { isFinal: boolean; length: number; [k: number]: { transcript: string } } = {
              isFinal: true,
              length: alts.length,
            };
            alts.forEach((t, idx) => {
              resObj[idx] = { transcript: t };
            });
            this.onresult?.({ resultIndex: 0, results: { length: 1, 0: resObj } });
          });
        }
        stop() {}
        abort() {}
      };

    // Tiếng Anh: alternative 2 khớp chuẩn câu mẫu -> phải chọn alt 2 chứ không giữ mù alt 1
    const enOut = await recognizeOnce({
      ctor: makeMockRec(['good mourning everyone', 'good morning everyone', 'god morning']),
      target: 'Good morning, everyone!',
      lang: 'en-US',
    });
    expect(enOut.transcript).toBe('good morning everyone');

    // Tiếng Nhật thuần Hiragana: alternative 2 khớp chuẩn
    const jaOut = await recognizeOnce({
      ctor: makeMockRec(['こんばんわ', 'こんにちは']),
      target: 'こんにちは',
      lang: 'ja-JP',
    });
    expect(jaOut.transcript).toBe('こんにちは');

    // Tiếng Trung: alternative 2 khớp chuẩn chữ Hán
    const zhOut = await recognizeOnce({
      ctor: makeMockRec(['你好吗', '你好，谢谢']),
      target: '你好，谢谢！',
      lang: 'zh-CN',
    });
    expect(zhOut.transcript).toBe('你好，谢谢');
  });

  it('ASR timeout khi người dùng không nói gì & kết thúc êm không treo', async () => {
    class SilentHangRec implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult = null;
      onerror = null;
      onend = null;
      aborted = false;
      start() {}
      stop() {}
      abort() {
        this.aborted = true;
      }
    }
    await expect(recognizeOnce({ ctor: SilentHangRec, timeoutMs: 30 })).rejects.toBeInstanceOf(RecognizeError);
  });

  it('Chẩn đoán môi trường âm thanh & TTS an toàn khi trình duyệt không có speechSynthesis (Node/Headless)', () => {
    const diag = getAudioEnvironmentDiagnostics();
    expect(diag.hasSpeechSynthesis).toBe(false);
    expect(diag.warningsVi.length).toBeGreaterThan(0);

    // Gọi speakLangText khi không có window.speechSynthesis vẫn phải gọi onEnd sạch, không văng lỗi
    let ended = false;
    speakLangText('en', 'Hello world', 1, () => {
      ended = true;
    });
    expect(ended).toBe(true);
  });
});

describe('2. Giả lập đầu vào ngôn ngữ đối kháng (Dấu chấm, viết tắt, sai trợ từ, XSS, rỗng)', () => {
  it('Tiếng Anh: chấp nhận mọi viết tắt chuẩn, từ chối sai nghĩa phủ định, bỏ qua dấu câu/chữ hoa, chặn XSS/rỗng', () => {
    expect(gradeLangTargetAnswer('en', "You're welcome!", 'You are welcome.').ok).toBe(true);
    expect(gradeLangTargetAnswer('en', "We haven't finished yet", 'We have not finished yet.').ok).toBe(true);
    expect(gradeLangTargetAnswer('en', "I'll call you later", 'I will call you later.').ok).toBe(true);
    expect(gradeLangTargetAnswer('en', "She won't be late", 'She will not be late.').ok).toBe(true);
    expect(gradeLangTargetAnswer('en', 'They’re my classmates', 'They are my classmates.').ok).toBe(true);

    // TUYỆT ĐỐI từ chối sai phủ định / sai giới từ / sai từ ngắn
    expect(gradeLangTargetAnswer('en', 'I am not fine', 'I am fine').ok).toBe(false);
    expect(gradeLangTargetAnswer('en', 'I live on Hanoi', 'I live in Hanoi').ok).toBe(false);
    expect(gradeLangTargetAnswer('en', 'bat', 'cat').ok).toBe(false);
    expect(gradeLangTargetAnswer('en', '', 'Hello').ok).toBe(false);
    expect(gradeLangTargetAnswer('en', '   ... !!! 😀', 'Hello').ok).toBe(false);
    expect(gradeLangTargetAnswer('en', '<script>alert(1)</script>', 'Hello').ok).toBe(false);
  });

  it('Tiếng Nhật: chấp nhận Kanji/Hiragana/Romaji/Macron (ō, ū), TUYỆT ĐỐI từ chối sai trợ từ を thay が!', () => {
    expect(gradeLangTargetAnswer('ja', 'わたしは学生です', 'わたしは学生です。', 'わたしはがくせいです。', 'watashi wa gakusei desu').ok).toBe(true);
    expect(gradeLangTargetAnswer('ja', 'わたしはがくせいです', 'わたしは学生です。', 'わたしはがくせいです。', 'watashi wa gakusei desu').ok).toBe(true);
    expect(gradeLangTargetAnswer('ja', 'Arigatō gozaimasu', 'ありがとうございます。', 'ありがとうございます。', 'arigatou gozaimasu').ok).toBe(true);

    // Lỗi kinh điển: sai trợ từ を thay cho が -> BẮT BUỘC CHẤM SAI (không được lọt qua Levenshtein=1!)
    expect(gradeLangTargetAnswer('ja', 'アニメを好きです', 'アニメが好きです。', 'あにめがすきです。', 'anime ga suki desu').ok).toBe(false);
    expect(gradeLangTargetAnswer('ja', '電車に行きます', '電車で行きます。', 'でんしゃでいきます。', 'densha de ikimasu').ok).toBe(false);
    expect(gradeLangTargetAnswer('ja', '。。。', 'こんにちは', 'こんにちは', 'konnichiwa').ok).toBe(false);
  });

  it('Tiếng Trung & Tiếng Việt: chấp nhận Giản/Phồn/Pinyin dấu số, từ chối chuỗi rỗng/rác', () => {
    expect(gradeChineseInput('学习', '学习', 'xuéxí').ok).toBe(true);
    expect(gradeChineseInput('學習', '学习', 'xuéxí').ok).toBe(true);
    expect(gradeChineseInput('xue2xi2', '学习', 'xuéxí').ok).toBe(true);
    expect(gradeChineseInput('   ', '学习', 'xuéxí').ok).toBe(false);

    expect(gradeVietnameseInput('Tôi là học sinh', 'Tôi là học sinh.').ok).toBe(true);
    expect(gradeVietnameseInput('', 'Tôi là học sinh.').ok).toBe(false);

    // LCS pronunciation scoring tiếng Trung
    const zhPron = scorePronunciation('你好，我是学生。', '你好，我学生');
    expect(zhPron.correctCount).toBe(5);
    expect(zhPron.chars.some((c) => c.char === '是' && c.status === 'missing')).toBe(true);
  });

  it('Chấm phát âm phân tích đúng lỗi nuốt âm cuối / âm th tiếng Anh', () => {
    const thErr = evaluatePronunciation('en', 'I think this is good', 'I sink dis is good');
    expect(thErr.tipVi).toContain('th');
    const endErr = evaluatePronunciation('en', 'She works hard every week', 'She work hard every week');
    expect(endErr.tipVi).toContain('âm cuối');
  });
});

describe('3. Giả lập lỗi hệ thống: Mất mạng, Gemini 500, LocalStorage hỏng, XSS, SĐT & Route biên', () => {
  it('Lỗi mạng 500 / rớt mạng khi tải stage JSON hoặc gọi Gemini AI -> tự rơi về fallback mượt, 0 crash', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    // Stage chưa cache -> trả mảng rỗng an toàn
    const words = await loadLangStageWords('en', 4);
    expect(Array.isArray(words)).toBe(true);

    // Bộ giải thích & hội thoại hoạt động 100% cục bộ không cần mạng -> 0 crash
    const exp = await explainAnswerWithAi({
      lang: 'en',
      userRaw: 'Despite of rain',
      expectedTarget: 'Despite the rain',
    });
    expect(exp.viaGemini).toBe(false);
    expect(exp.bulletsVi.some((b) => b.includes('Despite'))).toBe(true);

    const chat = await generateAiRoleplayTurn({
      scenario: AI_SCENARIOS[0],
      turnIndex: 0,
      userMessage: '我要一杯奶茶',
      history: [],
      skipRateLimit: true,
    });
    expect(chat.viaGemini).toBe(false);
    expect(chat.npcTarget.length).toBeGreaterThan(3);
  });

  it('Chuẩn hóa SĐT Việt Nam, thoát HTML XSS, route kỳ dị & localStorage an toàn', () => {
    expect(normalizeVietnamPhoneE164('0912 345 678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneE164('+84-988-111-222')).toBe('+84988111222');
    expect(normalizeVietnamPhoneE164('84912345678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneE164('0123')).toBeNull();
    expect(normalizeVietnamPhoneE164('abc')).toBeNull();
    expect(normalizeVietnamPhoneE164('')).toBeNull();

    expect(escapeHtml('<img src=x onerror="alert(1)">')).not.toContain('<img');
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');

    const parsed = parseHashRoute('#/en/lesson/999/-5?foo=bar');
    expect(parsed.parts).toEqual(['en', 'lesson', '999', '-5']);
    expect(parsed.query.get('foo')).toBe('bar');

    // Khi không có localStorage (Node/Privacy mode chặn storage) vẫn trả store sạch không văng lỗi
    const st = loadLangProgress('ja');
    expect(st.completedSteps).toEqual([]);
  });
});
