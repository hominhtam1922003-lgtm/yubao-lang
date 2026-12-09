// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI cho YL-132 (Tab B: UI YL-153 Free Production + Vòng nghe chuẩn 4 bước YL-154):
 * 1. UI YL-153 (`FreeProductionCard`):
 *    - Chặn sao chép câu ví dụ (>= 85% -> `[data-fp-feedback="err"]`, `copied-example`) & câu quá ngắn / thiếu từ đích.
 *    - Câu tự tạo hợp lệ -> ĐẠT (`[data-fp-feedback="ok"]`) và ghi nhận mốc `freeProductionPassedCount >= 1` vào thẻ FSRS.
 *    - Hồ sơ trẻ em (`7-11`) khoá tắt Tầng 2 AI (`aiVerifier` được gọi 0 lần).
 * 2. UI YL-154 (`ListeningCycle4Step` + `RadioScreen`):
 *    - Bước 1–2 (`blind` -> `dictation`): 0 ký tự transcript/pinyin/đáp án trong DOM (trừ ngoại lệ trợ năng nghe kém `deafAssistMode = true`).
 *    - Bước 3 (`diff`): mở bản chép lời muộn + tô đúng 3 trạng thái (`ok` / `wrong` / `missing`) cho cả ZH (`diffHanziByChar`) và EN/JA (LCS).
 *    - Bước 4 (`replay`): nút `[data-lc-continue]` khoá `disabled` cho tới khi bấm `[data-lc-replay-1x]` nghe lại 1,0×.
 *    - `RadioScreen`: ban đầu khoá nút bản chép lời `[data-rd-toggle-tr]` (`disabled === true`), 0 chữ transcript trong DOM,
 *      và 0 fallback tự động sang `speakChineseTts` khi MP3 lỗi mạng (hiện `[data-rd-audio-error]`).
 */
import 'fake-indexeddb/auto';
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
            hanzi: '你好，很高兴认识你！',
            pinyin: 'nǐ hǎo, hěn gāoxìng rènshi nǐ!',
            vi: 'Xin chào, rất vui được làm quen với bạn!',
            audio: 'audio/zh/t1/track-1.mp3',
          },
        ],
      },
    ],
    currentTrack: async () => 'hsk',
    resolveStageForTopic: () => 1,
  };
});

import {
  buildFreeProductionPromptFromWord,
  mountFreeProductionCard,
} from '../components/FreeProductionCard';
import {
  canRevealListeningTranscript,
  computeListeningDiff,
  mountListeningCycle4Step,
} from '../components/ListeningCycle4Step';
import { renderRadioScreen } from '../screens/RadioScreen';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { audioService } from './audioPlayer';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { addCardToSrs } from './srsEngine';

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

describe('YL-132 (Tab B UI): YL-153 Free Production Card & YL-154 Vòng Nghe Chuẩn 4 Bước', () => {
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

  it('1) YL-153 UI (FreeProductionCard): chặn sao chép câu ví dụ, chấm đạt câu tự tạo & cộng mốc FSRS freeProductionPassedCount', async () => {
    await addCardToSrs({
      itemId: 'w-fp-ui-1',
      facet: 'vocab',
      hanzi: '方便',
      pinyin: 'fāngbiàn',
      meaningVi: 'thuận tiện',
    });

    const aiSpy = vi.fn();
    const onPassed = vi.fn();
    const host = document.createElement('div');
    document.body.appendChild(host);

    const prompt = buildFreeProductionPromptFromWord({
      id: 'fp-zh-fangbian',
      lang: 'zh',
      targetWord: '方便',
      targetPinyinOrReading: 'fāngbiàn',
      forbiddenExampleSentences: ['这里坐地铁非常方便。'],
    });

    const cleanup = mountFreeProductionCard(host, {
      prompt,
      itemIdForSrs: 'w-fp-ui-1',
      ageBand: '7-11',
      online: true,
      aiVerifier: aiSpy,
      onPassed,
    });

    const input = () => host.querySelector<HTMLTextAreaElement>('[data-fp-input]')!;
    const submit = () => host.querySelector<HTMLButtonElement>('[data-fp-submit]')!;

    // Nhập nguyên văn câu ví dụ -> bị TỪ CHỐI với copied-example
    input().value = '这里坐地铁非常方便。';
    input().dispatchEvent(new Event('input'));
    submit().click();
    await new Promise((r) => setTimeout(r, 20));

    const errBox = host.querySelector<HTMLElement>('[data-fp-feedback="err"]');
    expect(errBox).toBeTruthy();
    expect(errBox!.dataset.fpReasons).toContain('copied-example');
    expect(onPassed).toHaveBeenCalledTimes(0);

    // Tự tạo câu mới hợp lệ -> ĐẠT & cập nhật freeProductionPassedCount = 1 trong IndexedDB, 0 lần gọi AI vì ageBand=7-11!
    input().value = '我家旁边的小超市买水果很方便。';
    input().dispatchEvent(new Event('input'));
    submit().click();
    await new Promise((r) => setTimeout(r, 30));

    expect(host.querySelector('[data-fp-feedback="ok"]')).toBeTruthy();
    expect(onPassed).toHaveBeenCalledTimes(1);
    expect(aiSpy).toHaveBeenCalledTimes(0);

    const db = await getDb();
    const card = await db.get('cards', 'w-fp-ui-1:vocab');
    expect(card?.freeProductionPassedCount).toBe(1);

    cleanup();
  });

  it('2) YL-154 UI (ListeningCycle4Step): 0 ký tự transcript ở Bước 1–2, tô 3 màu diff ở Bước 3, khoá Tiếp tục tới khi nghe lại 1,0× ở Bước 4', async () => {
    const enDiff = computeListeningDiff('en', 'I go school today', 'I go to school today');
    expect(enDiff.ok).toBe(false);
    expect(enDiff.missingCount).toBe(1);
    expect(enDiff.okCount).toBe(4);

    const playRates: number[] = [];
    const onComplete = vi.fn();
    const host = document.createElement('div');
    document.body.appendChild(host);

    const cleanup = mountListeningCycle4Step(host, {
      lang: 'zh',
      expectedTarget: '我今天去书店买书。',
      readingOrPinyin: 'Wǒ jīntiān qù shūdiàn mǎi shū.',
      meaningVi: 'Hôm nay tôi đi hiệu sách mua sách.',
      onPlayAudio: (rate) => {
        playRates.push(rate);
        return true;
      },
      onComplete,
    });

    // Bước 1 (blind): 0 ký tự transcript / pinyin / nghĩa tồn tại trong DOM!
    expect(host.textContent).not.toContain('我今天去书店买书');
    expect(host.textContent).not.toContain('shūdiàn');
    expect(host.textContent).not.toContain('hiệu sách');
    expect(host.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')!.disabled).toBe(true);

    // Nghe mù 1 lượt -> mở nút sang Bước 2
    host.querySelector<HTMLButtonElement>('[data-lc-play-1x]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    expect(playRates).toEqual([1]);

    const gotoStep2 = host.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')!;
    expect(gotoStep2.disabled).toBe(false);
    gotoStep2.click();

    // Bước 2 (dictation): vẫn 0 ký tự transcript trong DOM!
    expect(host.textContent).not.toContain('我今天去书店买书');
    const dictInput = host.querySelector<HTMLTextAreaElement>('[data-lc-dictation-input]')!;
    dictInput.value = '我今天去商店买书';
    dictInput.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('[data-lc-submit-dictation]')!.click();

    // Bước 3 (diff) + Bước 4 (replay): bản chép lời mở ra, có token xanh & đỏ, nút Tiếp tục còn KHOÁ trước khi nghe lại 1,0×
    expect(host.querySelector('[data-lc-transcript-panel]')).toBeTruthy();
    expect(host.textContent).toContain('我今天去书店买书');
    expect(host.querySelector('[data-diff-status="ok"]')).toBeTruthy();
    expect(host.querySelector('[data-diff-status="wrong"]')).toBeTruthy();
    expect(host.querySelector<HTMLButtonElement>('[data-lc-continue]')!.disabled).toBe(true);

    // Bấm Bước 4 nghe lại 1,0× -> mở khoá nút Hoàn thành vòng nghe
    host.querySelector<HTMLButtonElement>('[data-lc-replay-1x]')!.click();
    await new Promise((r) => setTimeout(r, 15));
    const continueBtn = host.querySelector<HTMLButtonElement>('[data-lc-continue]')!;
    expect(continueBtn.disabled).toBe(false);
    continueBtn.click();
    expect(onComplete).toHaveBeenCalledTimes(1);

    cleanup();
  });

  it('3) RadioScreen vòng nghe mù & ngoại lệ trợ năng nghe kém (YL-130): khoá bản chép lời lúc đầu, 0 fallback TTS khi lỗi mạng MP3', async () => {
    expect(
      canRevealListeningTranscript({ step: 'blind', blindListenCount: 0, replayCompleted: false, deafAssistMode: false }),
    ).toBe(false);
    expect(
      canRevealListeningTranscript({ step: 'blind', blindListenCount: 0, replayCompleted: false, deafAssistMode: true }),
    ).toBe(true);

    vi.spyOn(audioService, 'play').mockResolvedValue(false);
    vi.spyOn(audioService, 'getLastFailureReason').mockReturnValue('network-or-decode');

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderRadioScreen(root, 1);

    // Ban đầu chưa nghe lượt nào: DOM sạch 0 ký tự transcript và nút bản chép lời đang khoá disabled
    expect(root.textContent).not.toContain('很高兴认识你');
    const trBtn = root.querySelector<HTMLButtonElement>('[data-rd-toggle-tr]')!;
    expect(trBtn.disabled).toBe(true);

    // Bấm phát khi MP3 lỗi mạng -> 0 lần gọi speakChineseTts, hiện hộp lỗi MP3 [data-rd-audio-error]
    root.querySelector<HTMLButtonElement>('[data-rd-play-all]')!.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(speakChineseTtsMock).toHaveBeenCalledTimes(0);
    expect(root.querySelector('[data-rd-audio-error]')).toBeTruthy();
    cleanup();
  });
});
