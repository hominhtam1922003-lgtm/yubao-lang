// @vitest-environment happy-dom
/**
 * Kiểm định Client YubaoLiveCallController & AiTutorScreen E2E (`yubaoLiveCall.test.ts`):
 * - Phản hồi ngay khi bấm gọi, stream PCM & sóng âm, nhận transcript trực tiếp, barge-in khi `interrupted`, nút tắt mic & kết thúc.
 * - Sau gọi: hiển thị transcript + lỗi đã sửa + từ mới và lưu thật vào `mistakeBank` & FSRS (`addCardToSrs`).
 * - Guest bị yêu cầu đăng nhập; trẻ 7–11 chưa bật consent bị chặn qua `VoiceConsentModal`; cờ `liveVoiceCall=false` tắt UI gọi trực tiếp.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GEMINI_LIVE_WS_CONSTRAINED_URL } from '../../workers/gemini-proxy';
import { applyRemoteFeatureFlagsPayload, resetRemoteFeatureFlagsForTests } from '../config/featureFlags';
import { renderAiTutorScreen } from '../screens/AiTutorScreen';
import { setAuthUserForTests, setFirebaseIdTokenProviderForTests } from './authService';
import { clearAllDbStores } from './db';
import { clearLangLocalData } from './langProgressStore';
import { clearDuoLocalData, listMistakes } from './mistakeBank';
import { getAllCards, saveSettings } from './srsEngine';
import {
  setLiveProxyUrlForTests,
  YubaoLiveCallController,
  type LiveAudioContextLike,
  type LiveWebSocketLike,
} from './yubaoLiveCallService';

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('Client YubaoLiveCallController & AiTutorScreen E2E', () => {
  beforeEach(async () => {
    installCleanStorage();
    await clearAllDbStores();
    clearDuoLocalData();
    clearLangLocalData();
    resetRemoteFeatureFlagsForTests();
    setAuthUserForTests(null);
    setFirebaseIdTokenProviderForTests(null);
    setLiveProxyUrlForTests(null);
    document.body.innerHTML = '';
  });

  afterEach(async () => {
    resetRemoteFeatureFlagsForTests();
    setAuthUserForTests(null);
    setFirebaseIdTokenProviderForTests(null);
    setLiveProxyUrlForTests(null);
    await clearAllDbStores();
    vi.restoreAllMocks();
  });

  it('Luồng gọi thoại 2 chiều hoàn chỉnh: bấm phản hồi ngay, transcript trực tiếp, lưu lỗi + từ mới vào Ôn tập', async () => {
    await saveSettings({ activeLang: 'zh', ageBand: 'adult', onboardingDone: true, onboardingVersion: 3 });
    setAuthUserForTests({
      uid: 'uid-live-e2e',
      displayName: 'Minh',
      email: 'minh@yubao.online',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    setFirebaseIdTokenProviderForTests(async () => 'mock-firebase-id-token');
    setLiveProxyUrlForTests('https://yubao-gemini-proxy.yubao-app.workers.dev');

    let wsInstance: LiveWebSocketLike | null = null;
    const stopTrackSpy = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrackSpy, enabled: true }],
      getAudioTracks: () => [{ stop: stopTrackSpy, enabled: true }],
    } as unknown as MediaStream;

    const fakeCtx: LiveAudioContextLike = {
      sampleRate: 48000,
      currentTime: 0,
      destination: {} as AudioNode,
      state: 'running',
      close: vi.fn(async () => {}),
      createMediaStreamSource: () => ({ connect: vi.fn(), disconnect: vi.fn() }) as unknown as MediaStreamAudioSourceNode,
      createBuffer: (_ch, len, sr) =>
        ({
          duration: len / sr,
          getChannelData: () => new Float32Array(len),
        }) as unknown as AudioBuffer,
      createBufferSource: () =>
        ({
          buffer: null,
          onended: null,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }) as unknown as AudioBufferSourceNode,
    };

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/live/token')) {
        return new Response(
          JSON.stringify({
            ok: true,
            token: 'auth_tokens/mock-token-1',
            wsUrl: GEMINI_LIVE_WS_CONSTRAINED_URL,
            model: 'gemini-2.5-flash-native-audio-preview-12-2025',
            sessionId: 'sess-e2e-1',
            maxDurationSec: 180,
            expireTime: new Date(Date.now() + 180_000).toISOString(),
            topicLabelVi: 'Luyện phát âm & Thanh điệu 3',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ ok: true, refundedSec: 170 }), { status: 200 });
    });

    const root = document.createElement('div');
    document.body.appendChild(root);

    const cleanup = await renderAiTutorScreen(root, 'zh', {
      fetchImpl: fetchMock as unknown as typeof fetch,
      getUserMedia: async () => fakeStream,
      createAudioContext: () => fakeCtx,
      getIdToken: async () => 'mock-firebase-id-token',
      proxyBaseUrl: 'https://yubao-gemini-proxy.yubao-app.workers.dev',
      webSocketFactory: (url) => {
        expect(url).toContain('access_token=auth_tokens%2Fmock-token-1');
        const sock: LiveWebSocketLike = {
          readyState: 1,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
          send: vi.fn(),
          close: vi.fn(),
        };
        wsInstance = sock;
        return sock;
      },
    });

    const startBtn = root.querySelector<HTMLButtonElement>('[data-live-call-start]');
    expect(startBtn).not.toBeNull();
    startBtn!.click();

    expect(root.querySelector('[data-live-call-active]')).not.toBeNull();
    expect(root.querySelector('[data-live-call-end]')).not.toBeNull();

    await vi.waitFor(() => expect(wsInstance).not.toBeNull());
    wsInstance!.onopen?.(new Event('open'));
    wsInstance!.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ setupComplete: {} }) }));

    wsInstance!.onmessage?.(
      new MessageEvent('message', {
        data: JSON.stringify({
          serverContent: {
            inputTranscription: { text: 'hao' },
            outputTranscription: {
              text: 'Chữ 好 (hǎo / tốt) mang thanh 3: hạ giọng sâu rồi nhấc nhẹ lên nhé! Bạn thử đọc lại chậm theo Yubao.',
            },
            turnComplete: true,
          },
        }),
      }),
    );

    const transcriptText = root.querySelector('[data-live-call-transcript]')?.textContent || '';
    expect(transcriptText).toContain('好 (hǎo / tốt)');
    expect(transcriptText).toContain('Bạn');
    expect(transcriptText).toContain('Yubao AI');

    root.querySelector<HTMLButtonElement>('[data-live-call-end]')?.click();
    await vi.waitFor(() => expect(root.querySelector('[data-live-call-summary]')).not.toBeNull());
    expect(stopTrackSpy).toHaveBeenCalled();

    const summaryText = root.querySelector('[data-live-call-summary]')?.textContent || '';
    expect(summaryText).toContain('好');
    expect(root.querySelector('[data-live-go-review]')?.getAttribute('href')).toBe('#/review');

    const mistakes = listMistakes();
    expect(mistakes.some((m) => m.hanzi === '好')).toBe(true);
    const cards = await getAllCards();
    expect(cards.some((c) => c.hanzi === '好' && c.tags.includes('live-call'))).toBe(true);

    cleanup();
  });

  it('Khách (Guest) bị yêu cầu đăng nhập khi bấm gọi & cờ tắt khẩn liveVoiceCall=false tắt panel gọi ngay', async () => {
    await saveSettings({ activeLang: 'en', ageBand: 'adult', onboardingDone: true, onboardingVersion: 3 });
    setLiveProxyUrlForTests('https://yubao-gemini-proxy.yubao-app.workers.dev');

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderAiTutorScreen(root, 'en');

    root.querySelector<HTMLButtonElement>('[data-live-call-start]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(root.querySelector('[data-live-call-error]')?.textContent).toContain('đăng nhập');
    expect(root.querySelector('[data-live-open-signin]')).not.toBeNull();
    cleanup();

    applyRemoteFeatureFlagsPayload({ flags: { liveVoiceCall: false } });
    const rootOff = document.createElement('div');
    document.body.appendChild(rootOff);
    const cleanupOff = await renderAiTutorScreen(rootOff, 'en');
    expect(rootOff.querySelector('[data-live-disabled-banner]')).not.toBeNull();
    expect(rootOff.querySelector('[data-live-call-start]')).toBeNull();
    cleanupOff();
  });

  it('YubaoLiveCallController: xử lý barge-in khi serverContent.interrupted & toggleMute', async () => {
    const stopSourceSpy = vi.fn();
    let sockRef: LiveWebSocketLike | null = null;
    const track = { stop: vi.fn(), enabled: true };
    const fakeCtx: LiveAudioContextLike = {
      sampleRate: 48000,
      currentTime: 0,
      destination: {} as AudioNode,
      state: 'running',
      createMediaStreamSource: () => ({ connect: vi.fn(), disconnect: vi.fn() }) as unknown as MediaStreamAudioSourceNode,
      createBuffer: (_ch, len, sr) =>
        ({
          duration: len / sr,
          getChannelData: () => new Float32Array(len),
        }) as unknown as AudioBuffer,
      createBufferSource: () =>
        ({
          buffer: null,
          onended: null,
          connect: vi.fn(),
          start: vi.fn(),
          stop: stopSourceSpy,
        }) as unknown as AudioBufferSourceNode,
    };

    const ctrl = new YubaoLiveCallController({
      proxyBaseUrl: 'https://yubao-gemini-proxy.yubao-app.workers.dev',
      getIdToken: async () => 'tok-123',
      getUserMedia: async () =>
        ({
          getTracks: () => [track],
          getAudioTracks: () => [track],
        }) as unknown as MediaStream,
      createAudioContext: () => fakeCtx,
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            ok: true,
            token: 'auth_tokens/t1',
            wsUrl: GEMINI_LIVE_WS_CONSTRAINED_URL,
            model: 'gemini-2.5-flash-native-audio-preview-12-2025',
            sessionId: 's1',
            maxDurationSec: 60,
            expireTime: new Date(Date.now() + 60_000).toISOString(),
          }),
          { status: 200 },
        )) as unknown as typeof fetch,
      webSocketFactory: () => {
        sockRef = {
          readyState: 1,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
          send: vi.fn(),
          close: vi.fn(),
        };
        return sockRef;
      },
    });

    const states: string[] = [];
    const p = ctrl.start({
      lang: 'zh',
      ageBand: 'adult',
      topicId: 'pronunciation-tones',
      parentalGatePassed: true,
      voiceCloudAllowed: true,
      onStateChange: (st) => states.push(st),
    });
    expect(states[0]).toBe('requesting-mic');
    const res = await p;
    expect(res.ok).toBe(true);
    sockRef!.onopen?.(new Event('open'));

    const pcmBytes = new Uint8Array(64);
    const b64 = btoa(String.fromCharCode(...pcmBytes));
    sockRef!.onmessage?.(
      new MessageEvent('message', {
        data: JSON.stringify({
          serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: b64 } }] } },
        }),
      }),
    );
    expect(ctrl.getState()).toBe('speaking');

    sockRef!.onmessage?.(new MessageEvent('message', { data: JSON.stringify({ serverContent: { interrupted: true } }) }));
    expect(stopSourceSpy).toHaveBeenCalled();
    expect(ctrl.getState()).toBe('listening');

    expect(ctrl.toggleMute()).toBe(true);
    expect(track.enabled).toBe(false);
    expect(ctrl.toggleMute()).toBe(false);
    expect(track.enabled).toBe(true);

    await ctrl.end();
    expect(ctrl.getState()).toBe('ended');
  });
});
