// @vitest-environment happy-dom
/**
 * Bộ test tầng CI nhanh (không tải model mạng) cho Đợt 21:
 * 1. P0 tự hồi phục lỗi chunk (`Importing a module script failed`), chống vòng lặp 1 lần/60s, 0 lỗi tiếng Anh, SW không cache HTML cho JS.
 * 2. Engine ASR local (`selectAsrRoute`, `buildGrammarVocabulary` kèm `[unk]` + nhiễu, bảo vệ quyền riêng tư trẻ em `DT2-007`).
 * 3. Bộ chấm âm vị trọng số: 4 cặp `from/add` (`machine-uncertain`, 0 trừ tim, không đổ lỗi "chưa rõ ở from"),
 *    `ship/sheep`, `three/tree`, `cat/cut`, ngưỡng tuổi `0.50/0.60/0.65/0.75`, Trung 60%+40% F0, Nhật mora, pity 2 lần.
 * 4. `SpeakingMicPanel` 7 trạng thái SVG (0 emoji), sóng 24 cột, hướng dẫn 3 bước cho 5 OS, nút tự đọc luôn hiện, VAD 900ms.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  renderSpeakingMicPanelHtml,
  resolveSpeakingMicUiState,
  type SpeakingMicUiState,
} from '../components/SpeakingMicPanel';
import { SW_CACHE_NAME } from '../config/releaseVersion';
import {
  assessPcmRecordingQuality,
  MIC_WAVE_BAR_COUNT,
  updateWave24Dom,
} from './audioQualityAnalyzer';
import {
  attemptOneShotChunkReload,
  clearChunkReloadCooldown,
  formatFriendlyRouteErrorVi,
  isStaleChunkError,
} from './chunkRecovery';
import {
  buildGrammarVocabulary,
  convertZipToVoskTarGzBlob,
  recognizeLocalOrFallback,
  resetLocalAsrRuntimeForTests,
  selectAsrRoute,
} from './localAsrEngine';
import {
  evaluatePhoneticPronunciation,
  evaluatePityOutcome,
  getAgeEvaluationThresholds,
  renderPhoneticFeedbackHtml,
  splitJapaneseMora,
} from './phoneticScoringEngine';
import {
  createShadowRecorder,
  getMicPermissionRecoveryGuide,
  purgeAllRecordedBuffers,
} from './recorder';

function makeSweepPcm16k(fStart: number, fEnd: number, durationSec = 0.65, amp = 0.3): Float32Array {
  const sr = 16000;
  const n = Math.round(sr * durationSec);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const f = fStart + (fEnd - fStart) * t;
    phase += (2 * Math.PI * f) / sr;
    out[i] = amp * Math.sin(phase);
  }
  return out;
}

describe('Đợt 21: P0 Chunk Recovery & Hệ Mic/Chấm Phát Âm NC-MIC-01/02/03', () => {
  beforeEach(() => {
    vi.useRealTimers();
    resetLocalAsrRuntimeForTests();
    clearChunkReloadCooldown();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    purgeAllRecordedBuffers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('1) P0 Chunk Recovery: nhận diện lỗi Safari/Chrome chunk cũ, tải lại đúng 1 lần trong 60s, 0 tiếng Anh ra UI & SW chặn HTML', () => {
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleChunkError(new Error('Failed to fetch dynamically imported module: /assets/Foo-123.js'))).toBe(true);
    expect(isStaleChunkError(new Error('Loading chunk 42 failed'))).toBe(true);
    expect(isStaleChunkError(new Error('Normal validation error'))).toBe(false);

    const storeMap = new Map<string, string>();
    const memStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      },
    };
    const reloadSpy = vi.fn();
    // Lần 1 ở t = 1000 -> cho phép tải lại
    expect(attemptOneShotChunkReload({ nowMs: 1000, storage: memStorage, reloadFn: reloadSpy, activateWaitingSw: false })).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
    // Lần 2 ở t = 5000 (< 60s) -> CHẶN chống vòng lặp vô hạn
    expect(attemptOneShotChunkReload({ nowMs: 5000, storage: memStorage, reloadFn: reloadSpy, activateWaitingSw: false })).toBe(false);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
    // Sau 65s -> cho phép lại
    expect(attemptOneShotChunkReload({ nowMs: 66_000, storage: memStorage, reloadFn: reloadSpy, activateWaitingSw: false })).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(2);

    const friendly = formatFriendlyRouteErrorVi(new TypeError('Importing a module script failed.'));
    expect(friendly).not.toMatch(/Importing|module script|TypeError|Failed to fetch/i);
    expect(friendly).toContain('cập nhật');

    const swText = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(swText).toContain(`const CACHE_NAME = '${SW_CACHE_NAME}';`);
    expect(swText).toContain('isHtmlFallback');
  });

  it('2) NC-MIC-01: selectAsrRoute phân tuyến đúng 3 ngôn ngữ, buildGrammarVocabulary có [unk] + cặp tối thiểu, chặn Web Speech cho trẻ em', async () => {
    expect(selectAsrRoute('en', 'from')).toBe('vosk-grammar');
    expect(selectAsrRoute('en', 'Good morning everyone')).toBe('vosk-grammar');
    expect(selectAsrRoute('en', 'Welcome to our cozy apartment')).toBe('whisper-lang');
    expect(selectAsrRoute('zh', '你好')).toBe('vosk-grammar');
    expect(selectAsrRoute('zh', '请问小玲今天在家吗')).toBe('whisper-lang');
    expect(selectAsrRoute('ja', 'コーヒー')).toBe('vosk-grammar');
    expect(selectAsrRoute('ja', 'おやすみなさい、またあした')).toBe('whisper-lang');

    const fromGrammar = buildGrammarVocabulary('en', 'from', ['hello', 'name']);
    expect(fromGrammar[0]).toBe('from');
    expect(fromGrammar).toContain('add');
    expect(fromGrammar).toContain('form');
    expect(fromGrammar[fromGrammar.length - 1]).toBe('[unk]');

    // Khi không có WASM & là hồ sơ trẻ em 7-11 (DT2-007 tắt cloud) -> tuyệt đối không gọi SpeechRecognition
    const recCtorSpy = vi.fn();
    vi.stubGlobal('SpeechRecognition', recCtorSpy);
    const childOut = await recognizeLocalOrFallback({
      lang: 'en',
      target: 'from',
      settings: { ageBand: '7-11', voiceCloudAllowed: false },
      disableBrowserFallback: true,
    });
    expect(childOut.engine).toBe('none');
    expect(recCtorSpy).not.toHaveBeenCalled();
  });

  it('3) NC-MIC-02: 4 cặp from/add, ship/sheep, three/tree, cat/cut & ngưỡng tuổi 0.50/0.60/0.65/0.75', () => {
    expect(getAgeEvaluationThresholds('4-6').passScore).toBe(0.5);
    expect(getAgeEvaluationThresholds('7-11').passScore).toBe(0.6);
    expect(getAgeEvaluationThresholds('12+').passScore).toBe(0.65);
    expect(getAgeEvaluationThresholds('adult').passScore).toBe(0.75);

    // Ca lỗi máy thật: from -> add
    const fromAdd = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'from',
      transcript: 'add',
      confidence: 0.45,
      ageBand: 'adult',
    });
    expect(fromAdd.verdict).toBe('machine-uncertain');
    expect(fromAdd.isMachineUncertain).toBe(true);
    expect(fromAdd.deductHeart).toBe(false);
    expect(fromAdd.verdictLabelVi).toBe('Máy nghe chưa chắc');
    expect(fromAdd.reasonVi).not.toContain('chưa rõ ở: from');

    // Các cặp tối thiểu trên ngưỡng người lớn (0.75) phải nhận ra lệch âm
    const shipSheep = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'ship',
      transcript: 'sheep',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(shipSheep.verdict).toBe('try-again');
    expect(shipSheep.tipVi).toContain('/ɪ/');

    const threeTree = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'three',
      transcript: 'tree',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(threeTree.verdict).toBe('try-again');
    expect(threeTree.tipVi).toContain('th');

    const catCut = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'cat',
      transcript: 'cut',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(catCut.verdict).toBe('try-again');
    expect(catCut.tipVi).toContain('/æ/');

    // Đọc đúng from -> passed
    const fromPass = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'from',
      transcript: 'from',
      confidence: 0.95,
      ageBand: 'adult',
    });
    expect(fromPass.verdict).toBe('passed');
  });

  it('4) NC-MIC-02: Trung 60% âm tiết + 40% F0 thật (bảo toàn YL-013), Nhật Mora & UI phân tuổi + Pity 2 lần', () => {
    // Thanh 2 (国 guó): đi lên 170 -> 260 Hz vs đi xuống sai 260 -> 160 Hz
    const risingPcm = makeSweepPcm16k(170, 260, 0.55);
    const fallingPcm = makeSweepPcm16k(260, 160, 0.55);
    const zhRising = evaluatePhoneticPronunciation({
      lang: 'zh',
      expected: '国',
      transcript: '国',
      confidence: 0.95,
      ageBand: 'adult',
      pcm16k: risingPcm,
      sampleRate: 16000,
    });
    const zhFalling = evaluatePhoneticPronunciation({
      lang: 'zh',
      expected: '国',
      transcript: '国',
      confidence: 0.95,
      ageBand: 'adult',
      pcm16k: fallingPcm,
      sampleRate: 16000,
    });
    expect(zhRising.toneScore01).not.toBeNull();
    expect(zhFalling.toneScore01).not.toBeNull();
    expect(zhRising.toneScore01!).toBeGreaterThan(zhFalling.toneScore01!);
    expect(zhRising.score01).toBeGreaterThan(zhFalling.score01);

    // Nhật mora
    expect(splitJapaneseMora('コーヒー')).toEqual(['こ', 'ー', 'ひ', 'ー']);
    expect(splitJapaneseMora('がっこう')).toEqual(['が', 'っ', 'こ', 'う']);
    expect(splitJapaneseMora('きょう')).toEqual(['きょ', 'う']);

    const jaShortMiss = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: 'コーヒー',
      expectedReading: 'こーひー',
      transcript: 'こひ',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(jaShortMiss.verdict).toBe('try-again');
    expect(jaShortMiss.tipVi).toContain('mora');

    // Pity 2 lần: cả machine-uncertain và try-again đều tính vào bộ đếm
    const p1 = evaluatePityOutcome('machine-uncertain', 1);
    expect(p1.pityActivated).toBe(false);
    const p2 = evaluatePityOutcome('try-again', 2);
    expect(p2.pityActivated).toBe(true);
    expect(p2.verdict).toBe('pity-passed');

    // UI phân tuổi: adult hiện điểm x,x / 10 (không %), 4-6 ẩn điểm số
    const adultHtml = renderPhoneticFeedbackHtml(zhRising, 'zh', p1);
    expect(adultHtml).toContain('data-pron-score-10');
    expect(adultHtml).not.toContain('%');

    const kidRes = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'cat',
      transcript: 'cat',
      ageBand: '4-6',
    });
    const kidHtml = renderPhoneticFeedbackHtml(kidRes, 'en');
    expect(kidHtml).not.toContain('data-pron-score-10');
    expect(kidHtml).toContain('data-pron-kid-encourage');
  });

  it('5) NC-MIC-03: SpeakingMicPanel đủ 7 trạng thái SVG (0 emoji), sóng 24 cột, 3 bước OS, tự đọc luôn hiện, cảnh báo trước chấm & VAD 900ms', async () => {
    const states: SpeakingMicUiState[] = [
      'idle',
      'loading-model',
      'listening',
      'analyzing',
      'passed',
      'retry-or-uncertain',
      'blocked-or-error',
    ];
    for (const st of states) {
      const html = renderSpeakingMicPanelHtml({
        prefix: 'ls',
        lang: 'en',
        state: st,
        legacyMicState: st === 'blocked-or-error' ? 'denied' : 'ready',
        hasAsr: true,
        canRec: true,
        isRecording: st === 'listening',
        isListeningAsr: st === 'listening',
        hasFeedback: false,
        recordedUrl: st === 'passed' ? 'blob:test' : null,
        speakStatus: '',
        speakStatusIsErr: false,
        micPermissionDenied: st === 'blocked-or-error',
        unsupportedReasonVi: '',
        qualityReport: assessPcmRecordingQuality(new Float32Array(2000).fill(0.0005), 16000),
        phoneticScore: null,
        attemptCount: st === 'retry-or-uncertain' ? 1 : 0,
        modelProgressPct: 45,
      });
      const box = document.createElement('div');
      box.innerHTML = html;
      expect(box.querySelector(`[data-mic-panel-state="${st}"]`)).not.toBeNull();
      expect(box.querySelector(`[data-mic-status-badge="${st}"] svg`)).not.toBeNull();
      expect(box.querySelectorAll('[data-mic-wave-24] [data-wave-bar]').length).toBe(MIC_WAVE_BAR_COUNT);
      expect(box.querySelector('[data-ls-spdone]')).not.toBeNull();
      expect(html).not.toMatch(/[🎙🔊⏹▶👀⚠]/);
    }

    // Cập nhật sóng 24 cột
    const waveHost = document.createElement('div');
    waveHost.innerHTML = renderSpeakingMicPanelHtml({
      prefix: 'duo',
      lang: 'zh',
      state: 'listening',
      legacyMicState: 'granted',
      hasAsr: true,
      canRec: true,
      isRecording: true,
      isListeningAsr: true,
      hasFeedback: false,
      recordedUrl: null,
      speakStatus: '',
      speakStatusIsErr: false,
      micPermissionDenied: false,
      unsupportedReasonVi: '',
      qualityReport: null,
      phoneticScore: null,
      attemptCount: 0,
    });
    updateWave24Dom(waveHost, new Float32Array(24).fill(0.8));
    expect(waveHost.querySelector<HTMLElement>('[data-wave-bar="0"]')?.style.transform).toContain('scaleY(');

    // 5 nhánh OS đều có đúng 3 bước
    const uas = [
      { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', isStandalonePwa: false },
      { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', isStandalonePwa: true },
      { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile Safari/537.36' },
      { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36' },
      { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Mobile/15E148 Zalo/24.04' },
    ];
    for (const u of uas) {
      expect(getMicPermissionRecoveryGuide(u).stepsVi.length).toBe(3);
    }

    // Resolve UI state mapping
    expect(resolveSpeakingMicUiState({ micPermissionDenied: false, hasMicSupport: true, isLoadingModel: true, isListening: false, phoneticScore: null })).toBe('loading-model');
    expect(resolveSpeakingMicUiState({ micPermissionDenied: false, hasMicSupport: true, isListening: false, isAnalyzing: true, phoneticScore: null })).toBe('analyzing');

    // Kiểm VAD tự dừng 900ms sau khi có tiếng nói rồi im lặng
    vi.useFakeTimers();
    const createdProcs: Array<{ onaudioprocess: ((ev: { inputBuffer: { getChannelData: (c: number) => Float32Array } }) => void) | null }> = [];
    const fakeTrack = { stop: vi.fn(), onended: null };
    const fakeStream = { getTracks: () => [fakeTrack], getAudioTracks: () => [fakeTrack] } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    class MockAudioCtx {
      state = 'running';
      sampleRate = 16000;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      addEventListener = vi.fn();
      removeEventListener = vi.fn();
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
      createGain = vi.fn(() => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }));
      createScriptProcessor = vi.fn(() => {
        const proc = { onaudioprocess: null, connect: vi.fn(), disconnect: vi.fn() };
        createdProcs.push(proc);
        return proc;
      });
    }
    vi.stubGlobal('AudioContext', MockAudioCtx);
    const onAutoStop = vi.fn();
    const rec = createShadowRecorder({ vadAutoStopMs: 900, onAutoSilenceStop: onAutoStop });
    expect(await rec.start()).toBe(true);
    const speechChunk = makeSweepPcm16k(220, 240, 0.1, 0.25);
    createdProcs[0].onaudioprocess?.({ inputBuffer: { getChannelData: () => speechChunk } });
    expect(onAutoStop).not.toHaveBeenCalled();

    const silenceChunk = new Float32Array(1600);
    for (let step = 0; step < 12; step++) {
      vi.advanceTimersByTime(100);
      createdProcs[0].onaudioprocess?.({ inputBuffer: { getChannelData: () => silenceChunk } });
    }
    expect(onAutoStop).toHaveBeenCalledTimes(1);
  });

  it('6) convertZipToVoskTarGzBlob, khớp từ gốc IPA (introduce/age) & [unk] hơi thở trước từ chuẩn', async () => {
    // Tạo file ZIP không nén (stored method=0) tối thiểu gồm vosk-model-test/conf/mfcc.conf & README
    const enc = new TextEncoder();
    const entries = [
      { name: 'vosk-model-test/conf/mfcc.conf', data: enc.encode('--sample-frequency=16000\n') },
      { name: 'vosk-model-test/README', data: enc.encode('test-model\n') },
    ];
    const localParts: Uint8Array[] = [];
    const cdParts: Uint8Array[] = [];
    let offset = 0;
    for (const ent of entries) {
      const nameBytes = enc.encode(ent.name);
      const lfh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(8, 0, true); // stored
      lv.setUint32(18, ent.data.length, true);
      lv.setUint32(22, ent.data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lfh.set(nameBytes, 30);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(20, ent.data.length, true);
      cv.setUint32(24, ent.data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      localParts.push(lfh, ent.data);
      cdParts.push(cd);
      offset += lfh.length + ent.data.length;
    }
    const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    const zipBytes = new Uint8Array(offset + cdSize + eocd.length);
    let pos = 0;
    for (const p of [...localParts, ...cdParts, eocd]) {
      zipBytes.set(p, pos);
      pos += p.length;
    }

    const tarGzBlob = await convertZipToVoskTarGzBlob(zipBytes.buffer);
    const tarBuf = zlib.gunzipSync(Buffer.from(await tarGzBlob.arrayBuffer()));
    const tarEntries: Array<{ name: string; type: string; body: string }> = [];
    for (let p = 0; p + 512 <= tarBuf.length; ) {
      const hdr = tarBuf.subarray(p, p + 512);
      if (hdr.every((b) => b === 0)) break;
      const name = hdr.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
      const size = parseInt(hdr.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim() || '0', 8);
      const type = String.fromCharCode(hdr[156]);
      const body = tarBuf.subarray(p + 512, p + 512 + size).toString('utf8');
      tarEntries.push({ name, type, body });
      p += 512 + Math.ceil(size / 512) * 512;
    }
    expect(tarEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'model/', type: '5' }),
        expect.objectContaining({ name: 'model/conf/', type: '5' }),
        expect.objectContaining({ name: 'model/conf/mfcc.conf', type: '0', body: '--sample-frequency=16000\n' }),
        expect.objectContaining({ name: 'model/README', type: '0', body: 'test-model\n' }),
      ]),
    );

    // Khớp từ gốc EN ngay cả khi có expectedIpa (không tự đối chiếu IPA vs G2P thô của chính từ đó)
    const introPass = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'introduce',
      expectedIpa: '/ˌɪntrəˈdjuːs/',
      transcript: 'introduce',
      confidence: 0.92,
      ageBand: 'adult',
    });
    expect(introPass.score01).toBe(1);
    expect(introPass.verdict).toBe('passed');

    const agePass = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'age',
      expectedIpa: '/eɪdʒ/',
      transcript: 'age',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(agePass.score01).toBe(1);
    expect(agePass.verdict).toBe('passed');

    // [unk] hơi thở trước từ chuẩn ("おんな") vẫn đạt, còn [unk] rỗng phải là machine-uncertain
    const breathPrefixPass = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: '女',
      expectedReading: 'おんな',
      transcript: 'おんな',
      confidence: 0.88,
      hadUnknownToken: true,
      ageBand: 'adult',
    });
    expect(breathPrefixPass.verdict).toBe('passed');

    const pureUnk = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: '女',
      expectedReading: 'おんな',
      transcript: '',
      confidence: 0.2,
      hadUnknownToken: true,
      ageBand: 'adult',
    });
    expect(pureUnk.verdict).toBe('machine-uncertain');
  });

  it('7) Chẩn đoán lỗi phát âm chi tiết 3 ngôn ngữ (EN nuốt âm cuối/nguyên âm/DP câu · ZH thanh mẫu/vận mẫu/đa âm bài học/F0 từng chữ · JA DP mora/trường âm/âm ngắt/âm đục) & UI hiển thị rõ', () => {
    // EN: nuốt phụ âm cuối & cặp nguyên âm ngoài danh sách 3 từ cứng
    const enFinalDrop = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'good',
      transcript: 'goo',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(enFinalDrop.diagnostics.some((d) => d.category === 'en-final-consonant')).toBe(true);
    expect(enFinalDrop.diagnostics[0]?.adviceVi).toContain('/d/');

    const enVowelPair = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'sit',
      transcript: 'seat',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(enVowelPair.verdict).toBe('try-again');
    expect(enVowelPair.diagnostics[0]?.category).toBe('en-vowel-length');
    expect(enVowelPair.diagnostics[0]?.adviceVi).toContain('/ɪ/');

    // EN DP câu nhiều từ: bỏ sót 1 từ giữa câu KHÔNG làm lệch đỏ các từ phía sau
    const enSentenceSkip = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'good morning my friend',
      transcript: 'good my friend',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(enSentenceSkip.tokens.find((t) => t.token === 'morning')?.status).toBe('miss');
    expect(enSentenceSkip.tokens.find((t) => t.token === 'my')?.status).toBe('hit');
    expect(enSentenceSkip.tokens.find((t) => t.token === 'friend')?.status).toBe('hit');

    // ZH: chỉ đích danh lỗi cong lưỡi sh/s, âm mũi -ng/-n, dùng Pinyin đa âm của bài & chỉ đích danh chữ sai F0
    const zhRetroflex = evaluatePhoneticPronunciation({
      lang: 'zh',
      expected: '十',
      expectedReading: 'shí',
      transcript: '四',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(zhRetroflex.verdict).toBe('try-again');
    expect(zhRetroflex.diagnostics[0]?.category).toBe('zh-initial');
    expect(zhRetroflex.diagnostics[0]?.adviceVi).toContain('sh');

    const zhBackNasal = evaluatePhoneticPronunciation({
      lang: 'zh',
      expected: '请',
      expectedReading: 'qǐng',
      transcript: '亲',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(zhBackNasal.diagnostics[0]?.category).toBe('zh-final');
    expect(zhBackNasal.diagnostics[0]?.adviceVi).toContain('-ing');

    const fallingPcm = makeSweepPcm16k(260, 160, 0.55);
    const zhToneErr = evaluatePhoneticPronunciation({
      lang: 'zh',
      expected: '国',
      expectedReading: 'guó',
      transcript: '国',
      confidence: 0.95,
      ageBand: 'adult',
      pcm16k: fallingPcm,
      sampleRate: 16000,
    });
    expect(zhToneErr.diagnostics.some((d) => d.category === 'zh-tone-f0' && d.target === '国')).toBe(true);
    expect(zhToneErr.diagnostics.find((d) => d.category === 'zh-tone-f0')?.adviceVi).toContain('thanh 2');

    // JA: DP căn gióng mora (thiếu trường âm đầu KHÔNG làm đỏ dây chuyền ひ và ー sau), bắt sokuon & dakuten
    const jaLongSkip = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: 'コーヒー',
      expectedReading: 'こーひー',
      transcript: 'こひー',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(jaLongSkip.tokens.map((t) => `${t.token}:${t.status}`)).toEqual(['こ:hit', 'ー:miss', 'ひ:hit', 'ー:hit']);
    expect(jaLongSkip.diagnostics[0]?.category).toBe('ja-long-vowel');

    const jaSokuon = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: 'がっこう',
      expectedReading: 'がっこう',
      transcript: 'がこう',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(jaSokuon.diagnostics[0]?.category).toBe('ja-sokuon');

    const jaDakuten = evaluatePhoneticPronunciation({
      lang: 'ja',
      expected: 'がっこう',
      expectedReading: 'がっこう',
      transcript: 'かっこう',
      confidence: 0.9,
      ageBand: 'adult',
    });
    expect(jaDakuten.diagnostics[0]?.category).toBe('ja-dakuten');

    // UI hiển thị "Máy nghe được" + mũi tên lệch trên try-again, KHÔNG hiện % giả và KHÔNG đổ lỗi trên machine-uncertain
    const errHtml = renderPhoneticFeedbackHtml(enVowelPair, 'en');
    expect(errHtml).toContain('data-pron-heard');
    expect(errHtml).toContain('seat');
    expect(errHtml).not.toContain('%');

    const uncertain = evaluatePhoneticPronunciation({
      lang: 'en',
      expected: 'from',
      transcript: 'add',
      confidence: 0.4,
      ageBand: 'adult',
    });
    const uncHtml = renderPhoneticFeedbackHtml(uncertain, 'en');
    expect(uncHtml).not.toContain('data-pron-heard');
    expect(uncHtml).not.toContain('data-pron-diagnostics');
  });
});
