// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho SPEC-YL-043 (Vòng nghe mù chuẩn 4 bước & bỏ fallback TTS tự động trên Radio):
 * 1. DOM sạch transcript trước lượt nghe mù trên cả RadioScreen (ZH) và LangRadioScreen (EN/JA):
 *    - 0 ký tự transcript trong DOM, nút bản chép lời `disabled === true`, nút Nhập vai Radio ZH khoá `disabled === true`.
 *    - Sau khi hoàn thành 1 lượt phát mù (`ended` track cuối) -> mở khoá bản chép lời + Nhập vai + nút Nghe lại 1,0×.
 * 2. Ngoại lệ trợ năng nghe kém (YL-130): `deafFriendlyMode === true` mở thẳng bản chép lời từ đầu.
 * 3. 0 fallback tự động sang `speakChineseTts` khi MP3 tồn tại và lỗi tải -> hiện `[data-rd-audio-error]` + `[data-rd-retry-mp3]`.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { speakChineseTtsMock } = vi.hoisted(() => ({
  speakChineseTtsMock: vi.fn(),
}));

vi.mock('./langSpeech', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./langSpeech')>();
  return {
    ...actual,
    speakChineseTts: speakChineseTtsMock,
  };
});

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
          topics: [{ id: 1, title: 'Chào hỏi', subtitle: 'Gặp gỡ lần đầu' }],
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
            speaker: 'Lan',
            hanzi: '你好，请问你叫什么名字？',
            pinyin: 'nǐ hǎo, qǐngwèn nǐ jiào shénme míngzi?',
            vi: 'Xin chào, xin hỏi bạn tên là gì?',
            audio: 'audio/zh/t1/radio-1.mp3',
          },
        ],
        roleplay: [
          {
            npcSpeaker: 'Lan',
            npcHanzi: '你好！',
            npcPinyin: 'nǐ hǎo!',
            npcVi: 'Xin chào!',
            npcAudio: 'audio/zh/t1/rp-1.mp3',
            promptVi: 'Hãy chào lại',
            expectedHanzi: '你好！',
            options: [{ hanzi: '你好！', pinyin: 'nǐ hǎo!', vi: 'Xin chào!', correct: true }],
          },
        ],
      },
    ],
    currentTrack: async () => 'hsk',
    resolveStageForTopic: () => 1,
  };
});

import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { audioService } from './audioPlayer';
import { clearAllDbStores, resetDbHandle } from './db';

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('SPEC-YL-043: Vòng nghe mù chuẩn 4 bước & 0 fallback TTS tự động trên Radio', () => {
  beforeEach(async () => {
    installMemoryStorage();
    setDeafFriendlyMode(false);
    speakChineseTtsMock.mockReset();
    audioService.stop();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    audioService.stop();
    setDeafFriendlyMode(false);
    vi.restoreAllMocks();
  });

  it('1) RadioScreen ZH: khoá bản chép lời & Nhập vai trước lượt nghe mù; mở khoá sau khi nghe xong 1 lượt mù', async () => {
    vi.spyOn(audioService, 'play').mockImplementation(async (_src, _rate, onEnd) => {
      window.setTimeout(() => onEnd?.(), 10);
      return true;
    });

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderRadioScreen(root, 1);

    // Trước khi nghe mù: 0 chữ transcript trong DOM, nút transcript và Nhập vai bị khoá disabled
    expect(root.textContent).not.toContain('请问你叫什么名字');
    expect(root.querySelector<HTMLButtonElement>('[data-rd-toggle-tr]')!.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-rd-goto-rp]')!.disabled).toBe(true);

    // Phát hết 1 lượt nghe mù (10ms + 350ms chuyển tiếp)
    root.querySelector<HTMLButtonElement>('[data-rd-play-all]')!.click();
    await new Promise((r) => setTimeout(r, 420));

    // Sau 1 lượt nghe mù -> mở khoá bản chép lời & Nhập vai
    const trBtn = root.querySelector<HTMLButtonElement>('[data-rd-toggle-tr]')!;
    expect(trBtn.disabled).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('[data-rd-goto-rp]')!.disabled).toBe(false);

    // Mở bản chép lời -> hiện nội dung + nút Bước 4 Nghe lại 1,0×
    trBtn.click();
    expect(root.textContent).toContain('请问你叫什么名字');
    expect(root.querySelector('[data-rd-replay-1x]')).toBeTruthy();
    cleanup();
  });

  it('2) Ngoại lệ trợ năng nghe kém (YL-130) mở khoá ngay bản chép lời trên Radio ZH & LangRadio EN', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // LangRadio EN ở chế độ bình thường: khoá [data-lrd-tr] lúc đầu
    const cleanEnLocked = await renderLangRadioScreen(root, 'en', 1);
    expect(root.querySelector<HTMLButtonElement>('[data-lrd-tr]')!.disabled).toBe(true);
    cleanEnLocked();

    // Bật chế độ hỗ trợ nghe kém (YL-130) -> mở ngay bản chép lời ở cả Radio ZH và LangRadio EN
    setDeafFriendlyMode(true);
    const cleanZhDeaf = await renderRadioScreen(root, 1);
    expect(root.querySelector<HTMLButtonElement>('[data-rd-toggle-tr]')!.disabled).toBe(false);
    cleanZhDeaf();

    const cleanEnDeaf = await renderLangRadioScreen(root, 'en', 1);
    expect(root.querySelector<HTMLButtonElement>('[data-lrd-tr]')!.disabled).toBe(false);
    cleanEnDeaf();
  });

  it('3) 0 fallback tự động sang speakChineseTts khi MP3 lỗi tải trên RadioScreen ZH', async () => {
    vi.spyOn(audioService, 'play').mockResolvedValue(false);
    vi.spyOn(audioService, 'getLastFailureReason').mockReturnValue('network-or-decode');

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderRadioScreen(root, 1);

    root.querySelector<HTMLButtonElement>('[data-rd-play-all]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(speakChineseTtsMock).toHaveBeenCalledTimes(0);
    expect(root.querySelector('[data-rd-audio-error]')).toBeTruthy();
    expect(root.querySelector('[data-rd-retry-mp3]')).toBeTruthy();
    cleanup();
  });
});
