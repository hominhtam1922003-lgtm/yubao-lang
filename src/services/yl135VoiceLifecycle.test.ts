// @vitest-environment happy-dom
/**
 * SPEC-YL-135 (D-13): Kiểm thử tự động vòng đời bản thu giọng nói người học / trẻ em:
 * 1. Vá triệt để lỗ hổng AiTutorScreen: hồ sơ trẻ 7-11 (voiceCloudAllowed=false) bấm mọi nút -> 0 lần gọi SpeechRecognition.
 * 2. Phòng thủ chiều sâu ở speechScore.ts: recognizeOnce với policy blocked -> RecognizeError('policy-blocked') & 0 lần new SpeechRecognition().
 * 3. Cưỡng chế vòng đời RAM trong recorder.ts:
 *    - Trần maxLiveRamRecordings = 1 (tạo 3 bản thu liên tiếp -> luôn <= 1, bản cũ bị zero-fill + revokeObjectURL).
 *    - Tự huỷ + zero-fill khi pagehide / visibilitychange('hidden') / đổi tài khoản / purgeAllRecordedBuffers().
 *    - Tự huỷ sau TTL 5 phút (VOICE_RECORDING_POLICY.maxRamTtlMs).
 * 4. Công bố minh bạch 4 điểm D-13 trên ForParentsScreen.
 * 5. Cổng kiểm tĩnh CI trên toàn bộ src/: 100% điểm gọi Web Speech có kiểm isVoiceCloudAllowedForSettings và 0 đường rò rỉ bản thu ra mạng/storage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAiTutorScreen } from '../screens/AiTutorScreen';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  getLiveRecordedCountForTests,
  installVoiceLifecyclePurgeHooks,
  purgeAllRecordedBuffers,
  registerRecordedBufferForTests,
  VOICE_RECORDING_POLICY,
} from './recorder';
import {
  RecognizeError,
  recognizeOnce,
  registerVoiceCloudPolicyGuard,
  type SpeechRecognitionCtor,
} from './speechScore';
import { saveSettings } from './srsEngine';
import { setActiveAccountScope } from './storageGuard';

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

function makeFakeAudioBuffer(fillValue: number, channels = 2, length = 64) {
  const channelArrays = Array.from({ length: channels }, () => new Float32Array(length).fill(fillValue));
  const ab = {
    numberOfChannels: channels,
    length,
    sampleRate: 44100,
    getChannelData: (ch: number) => channelArrays[ch],
  } as unknown as AudioBuffer;
  return { ab, channelArrays };
}

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

describe('SPEC-YL-135 (D-13): Vòng đời bản thu giọng nói & phòng thủ chống rò rỉ Web Speech', () => {
  const origSpeechRec = (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  const origWebkitSpeechRec = (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    setActiveAccountScope(null);
    registerVoiceCloudPolicyGuard(null);
    purgeAllRecordedBuffers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    registerVoiceCloudPolicyGuard(null);
    purgeAllRecordedBuffers();
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = origSpeechRec;
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = origWebkitSpeechRec;
    vi.restoreAllMocks();
  });

  it('1) AiTutorScreen với hồ sơ trẻ 7–11 (voiceCloudAllowed=false): bấm mọi nút -> 0 lần khởi tạo SpeechRecognition', async () => {
    const startSpy = vi.fn();
    const ctorSpy = vi.fn().mockImplementation(function MockRec() {
      return {
        lang: '',
        interimResults: false,
        continuous: false,
        maxAlternatives: 1,
        onresult: null,
        onerror: null,
        onend: null,
        start: startSpy,
        stop: vi.fn(),
        abort: vi.fn(),
      };
    });
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = ctorSpy;

    await saveSettings({
      ageBand: '7-11',
      learnerName: 'Bé An',
      voiceCloudAllowed: false,
    });

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderAiTutorScreen(root, 'zh');

    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
    expect(buttons.length).toBeGreaterThan(0);
    for (const btn of buttons) {
      btn.click();
    }
    await new Promise((r) => setTimeout(r, 20));

    expect(ctorSpy).toHaveBeenCalledTimes(0);
    expect(startSpy).toHaveBeenCalledTimes(0);
    // Hộp thoại đồng ý phụ huynh phải bật lên thay vì mở mic gửi Apple/Google
    expect(document.querySelector('[data-voice-consent-modal]')).toBeTruthy();

    document.querySelector<HTMLButtonElement>('[data-vc-decline]')?.click();
    cleanup();
  });

  it('2) Phòng thủ chiều sâu ở speechScore.ts: recognizeOnce bị chặn bằng RecognizeError("policy-blocked") & 0 lần new SpeechRecognition()', async () => {
    const ctorSpy = vi.fn() as unknown as SpeechRecognitionCtor;

    await expect(
      recognizeOnce({
        target: '你好',
        lang: 'zh-CN',
        ctor: ctorSpy,
        voiceCloudPolicy: { allowed: false },
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof RecognizeError && err.kind === 'policy-blocked');
    expect(ctorSpy).toHaveBeenCalledTimes(0);

    // Kiểm tra thêm chốt chính sách toàn cục registerVoiceCloudPolicyGuard
    registerVoiceCloudPolicyGuard(() => ({ allowed: false, reason: 'Tắt toàn cục cho hồ sơ trẻ em' }));
    await expect(
      recognizeOnce({
        target: '你好',
        lang: 'zh-CN',
        ctor: ctorSpy,
      }),
    ).rejects.toSatisfy((err: unknown) => err instanceof RecognizeError && err.kind === 'policy-blocked');
    expect(ctorSpy).toHaveBeenCalledTimes(0);
  });

  it('3) recorder.ts: cưỡng chế trần 1 bản thu, zero-fill AudioBuffer, revokeObjectURL, pagehide/visibilitychange/account-switch & TTL 5 phút', () => {
    expect(VOICE_RECORDING_POLICY.serverRetentionSeconds).toBe(0);
    expect(VOICE_RECORDING_POLICY.maxLiveRamRecordings).toBe(1);
    expect(VOICE_RECORDING_POLICY.maxRamTtlMs).toBe(5 * 60_000);
    expect(VOICE_RECORDING_POLICY.allowPersistentClientStorage).toBe(false);

    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    // Tạo liên tiếp 3 bản thu -> tại mọi thời điểm chỉ sống tối đa 1 bản, bản cũ lập tức bị zero-fill + revoke
    const b1 = makeFakeAudioBuffer(0.55);
    const b2 = makeFakeAudioBuffer(-0.42);
    const b3 = makeFakeAudioBuffer(0.81);

    registerRecordedBufferForTests('blob:rec-1', b1.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);

    registerRecordedBufferForTests('blob:rec-2', b2.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);
    expect(b1.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-1');

    registerRecordedBufferForTests('blob:rec-3', b3.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);
    expect(b2.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-2');

    // Gắn hook vòng đời và bắn pagehide -> tự huỷ sạch về 0 + zero-fill
    const detach = installVoiceLifecyclePurgeHooks();
    window.dispatchEvent(new Event('pagehide'));
    expect(getLiveRecordedCountForTests()).toBe(0);
    expect(b3.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-3');

    // Bắn visibilitychange ('hidden') -> tự huỷ sạch về 0
    const b4 = makeFakeAudioBuffer(0.33);
    registerRecordedBufferForTests('blob:rec-4', b4.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(getLiveRecordedCountForTests()).toBe(0);
    expect(b4.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-4');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    // Đổi tài khoản (onAccountScopeChange) -> tự huỷ sạch về 0
    const b5 = makeFakeAudioBuffer(0.25);
    registerRecordedBufferForTests('blob:rec-5', b5.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);
    setActiveAccountScope('parent-uid-2');
    expect(getLiveRecordedCountForTests()).toBe(0);
    expect(b5.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-5');

    detach();

    // Kiểm tra TTL tự huỷ 5 phút bằng fake timers
    vi.useFakeTimers();
    const b6 = makeFakeAudioBuffer(0.77);
    registerRecordedBufferForTests('blob:rec-6', b6.ab);
    expect(getLiveRecordedCountForTests()).toBe(1);
    vi.advanceTimersByTime(VOICE_RECORDING_POLICY.maxRamTtlMs + 1000);
    expect(getLiveRecordedCountForTests()).toBe(0);
    expect(b6.channelArrays.every((ch) => ch.every((v) => v === 0))).toBe(true);
    expect(revokeSpy).toHaveBeenCalledWith('blob:rec-6');
  });

  it('4) ForParentsScreen công bố đầy đủ bảng 4 câu hỏi vòng đời giọng nói D-13', async () => {
    await saveSettings({ ageBand: '7-11', learnerName: 'Bé Minh' });
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderForParentsScreen(root);

    const table = root.querySelector('[data-voice-lifecycle-table]');
    expect(table).toBeTruthy();
    const text = table!.textContent ?? '';
    expect(text).toContain('Lưu ở đâu?');
    expect(text).toContain('trên máy của con');
    expect(text).toContain('Lưu bao lâu?');
    expect(text).toContain('5 phút');
    expect(text).toContain('Ai nghe được?');
    expect(text).toContain('tắt mặc định');
    expect(text).toContain('Xoá thế nào?');
    expect(text).toContain('Tự xoá sạch tức thì');
    cleanup();
  });

  it('5) Cổng kiểm tĩnh CI trên src/: 100% màn hình gọi Web Speech đều kiểm isVoiceCloudAllowedForSettings và 0 đường rò bản thu ra mạng/storage', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = walkTsFiles(srcDir);
    expect(files.length).toBeGreaterThan(20);

    const webSpeechViolations: string[] = [];
    const leakViolations: string[] = [];
    const leakRe =
      /\b(fetch|sendBeacon|XMLHttpRequest|setDoc|localStorage\.setItem|safeStorageSetItem|safeScopedSetItem|db\.put)\s*\([^;\n]*\b(recordedBufferCache|wavBlob|pcmChunks|recordedUrl)\b/;

    for (const file of files) {
      const rel = path.relative(srcDir, file).replace(/\\/g, '/');
      const content = fs.readFileSync(file, 'utf8');

      // 1) Mọi file gọi recognizeOnce( hoặc getSpeechRecognitionCtor( (trừ chính speechScore.ts) bắt buộc kiểm isVoiceCloudAllowedForSettings
      if (rel !== 'services/speechScore.ts' && /\b(recognizeOnce|getSpeechRecognitionCtor)\s*\(/.test(content)) {
        if (!content.includes('isVoiceCloudAllowedForSettings')) {
          webSpeechViolations.push(rel);
        }
      }

      // 2) Cấm tuyệt đối truyền bản thu thô ra mạng hoặc bộ nhớ bền
      if (leakRe.test(content)) {
        leakViolations.push(rel);
      }
    }

    expect(webSpeechViolations).toEqual([]);
    expect(leakViolations).toEqual([]);
  });
});
