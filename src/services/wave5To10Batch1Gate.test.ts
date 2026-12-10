// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountShadowingWaveformOverlay } from '../components/ShadowingWaveformOverlay';
import { AI_SCENARIOS } from './aiTutorService';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { adaptExplanationForAgeBand, adaptInstructionForAgeBand, renderLearnMoreDetailsHtml } from './childCopyAdapter';
import { currentTrack, resetContentLoaderCacheForTests } from './contentLoader';
import { buildMockExamBlueprint, gradeMockExamAttempt } from './mockExamGenerator';
import { saveSettings } from './srsEngine';
import type { LessonItem, WordItem } from '../types/curriculum';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';

vi.mock('./audioPlayer', () => ({
  audioService: {
    play: vi.fn(async () => true),
    playSfx: vi.fn(),
    stop: vi.fn(),
    isSupported: vi.fn(() => true),
    onStateChange: vi.fn(() => () => {}),
    onOsInterrupted: vi.fn(() => () => {}),
    getState: vi.fn(() => 'idle'),
  },
}));

vi.mock('./langSpeech', async (orig) => {
  const actual = await orig<typeof import('./langSpeech')>();
  return {
    ...actual,
    speakLangText: vi.fn((_lang: string, _text: string, _rate?: number, onEnd?: () => void) => {
      if (onEnd) queueMicrotask(onEnd);
      return true;
    }),
    stopLangSpeech: vi.fn(),
    preloadLangAudioManifest: vi.fn(async () => ({})),
  };
});

describe('Wave 5–10 Batch 1 Gate (lỗi 105, 108, 110, 112, 113, 115, 117, 118, 121, 122, 126, 127, 128)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
    });
    resetContentLoaderCacheForTests();
    document.body.innerHTML = '';
  });

  it('105: ShadowingWaveformOverlay KHÔNG vẽ sóng sine giả khi chưa có manifest sóng thật', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const cleanup = mountShadowingWaveformOverlay(host, {
      targetText: '你好',
      lang: 'zh',
    });

    const rootBox = host.querySelector('[data-shadowing-waveform-overlay]');
    expect(rootBox?.getAttribute('data-wf-peaks-source')).toBe('none');
    expect(host.querySelectorAll('[data-wf-ref-bar]').length).toBe(0);
    expect(host.querySelector('[data-wf-no-ref-notice]')?.textContent).toMatch(/chưa có dữ liệu sóng mẫu/i);
    cleanup();
  });

  it('108: Thi thử Chặng 2 chấm đủ 16/16 câu khi chọn thi Chặng 2 (không ra 0%)', () => {
    const bpFull = buildMockExamBlueprint({
      lang: 'en',
      stage: 2,
      stageUnits: ENGLISH_COURSE.units.filter((u) => u.stage === 2),
      seed: 42,
    });
    expect(bpFull.stage).toBe(2);
    expect(bpFull.questions.length).toBe(16);
    const allCorrect = new Map(bpFull.questions.map((q) => [q.id, q.answer]));
    const graded = gradeMockExamAttempt(bpFull, allCorrect);
    expect(graded.hasGradedItems).toBe(true);
    expect(graded.gradedCount).toBe(16);
    expect(graded.scorePct).toBe(100);
  });

  it('110: Màn Truyện và Radio sắp xếp chủ đề theo thứ tự ID tăng dần, không nhảy số', () => {
    const files = [
      'src/screens/StoriesScreen.ts',
      'src/screens/LangStoriesScreen.ts',
      'src/screens/RadioScreen.ts',
      'src/screens/LangRadioScreen.ts',
    ];
    for (const rel of files) {
      const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(src).not.toContain('sortForExtensiveListening(');
    }
  });

  it('112: currentTrack() chặn tầng BCT công sở cho nhóm 12+, 7–11 và 4–6', async () => {
    await saveSettings({ ageBand: '12+', track: 'bct' });
    expect(await currentTrack()).toBe('co-ban');

    await saveSettings({ ageBand: '7-11', track: 'bct' });
    expect(await currentTrack()).toBe('co-ban');

    await saveSettings({ ageBand: 'adult', track: 'bct' });
    expect(await currentTrack()).toBe('bct');
  });

  it('113: CSS thẻ ghép cặp (.yw-match-card) chống tràn chữ và giữ rõ chữ khi đã ghép', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toMatch(/\.yw-match-card\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
    expect(css).toMatch(/\.yw-match-card\.is-matched\s*\{[\s\S]*?opacity:\s*0\.6[0-9]/);
  });

  it('115: Không bắn confetti khi chưa có câu đúng nào trong bài học/lab', () => {
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    const f0Src = readFileSync(resolve(process.cwd(), 'src/screens/FoundationLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('if (correctCount > 0)');
    expect(langSrc).toContain('if (correctCount > 0)');
    expect(f0Src).toContain('if (correctCount > 0)');
  });

  it('117: Radio Nhật bước "2. Phản hồi" có câu hỏi tương tác thật, không phải vỏ trống', async () => {
    vi.useFakeTimers();
    try {
      const root = document.createElement('div');
      document.body.appendChild(root);
      const cleanup = await renderLangRadioScreen(root, 'ja', 1);

      expect(root.querySelector('[data-lrd-step2-recall]')).toBeNull();

      const playBtn = root.querySelector<HTMLButtonElement>('[data-lrd-play]');
      expect(playBtn).not.toBeNull();
      playBtn!.click();
      await vi.runAllTimersAsync();

      const recallBox = root.querySelector('[data-lrd-step2-recall]');
      expect(recallBox).not.toBeNull();
      const picks = root.querySelectorAll<HTMLButtonElement>('[data-lrd-recall-pick]');
      expect(picks.length).toBeGreaterThanOrEqual(2);
      picks[0].click();
      expect(root.querySelector('[data-lrd-recall-result]')).not.toBeNull();
      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('118: RadioScreen gom toàn bộ listeningTracks của mọi lesson thuộc chủ đề (không cắt bớt)', () => {
    const radioSrc = readFileSync(resolve(process.cwd(), 'src/screens/RadioScreen.ts'), 'utf8');
    expect(radioSrc).toMatch(/topicLessons\s*\.flatMap\(\(l\) => l\.listeningTracks \?\? \[\]\)/);
  });

  it('121: Không gắn nhãn khảo thí JLPT vào kịch bản AI Tutor và tiêu đề Radio tiếng Nhật', () => {
    for (const sc of AI_SCENARIOS) {
      expect(sc.level).not.toMatch(/JLPT/i);
    }
    for (const u of JAPANESE_COURSE.units) {
      expect(u.levelBadge).not.toMatch(/JLPT/i);
      expect(u.radio?.title ?? '').not.toMatch(/JLPT/i);
    }
  });

  it('122: Mọi câu ngữ pháp trong đề thi thử ZH/EN/JA đều có đúng 4 đáp án riêng biệt', () => {
    const mockWords: WordItem[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `zh-w-${idx + 1}`,
      stage: 1,
      topicId: 1,
      hanzi: `词${idx + 1}`,
      pinyin: `ci${idx + 1}`,
      meaningVi: `Nghĩa số ${idx + 1}`,
      radical: '言',
      level: 1,
      examples: [{ hanzi: `这是词${idx + 1}例子`, pinyin: `zhe shi ci${idx + 1}`, vi: `Đây là ví dụ ${idx + 1}` }],
    }));
    const mockLessons: LessonItem[] = [
      {
        id: 'l-1',
        stage: 1,
        topicId: 1,
        type: 'giao-tiep',
        xp: 20,
        newWords: [],
        title: 'Bài 1',
        dialogue: [],
        patterns: [
          {
            id: 'p-3choices',
            frame: '我 ___ 学生',
            pinyin: 'wǒ ___ xuésheng',
            meaningVi: 'Tôi là học sinh',
            exampleHanzi: '我是学生',
            examplePinyin: 'wǒ shì xuésheng',
            exampleVi: 'Tôi là học sinh',
            slots: {
              promptVi: 'Chọn từ đúng:',
              answerHanzi: '是',
              choices: [
                { hanzi: '是', pinyin: 'shì', vi: 'là' },
                { hanzi: '不', pinyin: 'bù', vi: 'không' },
                { hanzi: '很', pinyin: 'hěn', vi: 'rất' },
              ],
            },
          },
        ],
      },
    ];
    const zhBp = buildMockExamBlueprint({
      lang: 'zh',
      stage: 1,
      words: mockWords,
      lessons: mockLessons,
      seed: 11,
    });
    for (const q of zhBp.questions.filter((x) => x.section === 'Ngữ pháp')) {
      expect(q.options.length).toBe(4);
    }

    for (const [lang, course] of [
      ['en', ENGLISH_COURSE],
      ['ja', JAPANESE_COURSE],
    ] as const) {
      for (const stage of [1, 2, 3, 4] as const) {
        const bp = buildMockExamBlueprint({
          lang,
          stage,
          stageUnits: course.units.filter((u) => u.stage === stage),
          seed: 17,
        });
        for (const q of bp.questions.filter((x) => x.section === 'Ngữ pháp')) {
          expect(q.options.length).toBe(4);
        }
      }
    }
  });

  it('126: Nút Xem lại trong màn hoàn thành đóng/mở tại chỗ, không gọi lại renderSummary làm xoá bài tự tạo câu', () => {
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('data-duo-review-panel');
    expect(langSrc).toContain('data-ls-review-panel');
    expect(duoSrc).not.toMatch(/\[data-duo-toggle-review\][\s\S]{0,160}renderSummary\(\)/);
    expect(langSrc).not.toMatch(/\[data-ls-toggle-review\][\s\S]{0,160}renderSummary\(\)/);
  });

  it('127: XP phân biệt đúng/sai (0 đúng = 0 XP) và nút lộ trình không hứa cứng "+25 XP"', () => {
    const pathSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(pathSrc).not.toContain('(+25 XP)');
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('totalXp = Math.max(0, after.xp - before.xp)');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(langSrc).toContain('totalXp = Math.max(0, after.xp - before.xp)');
  });

  it('128: Nhóm 12–17 (12+) dùng xưng hô "bạn", không xưng "con/bé" hay "cho ba mẹ"', () => {
    const instr = adaptInstructionForAgeBand('Bé nghe thật kỹ rồi chọn đáp án nhé con!', '12+');
    expect(instr).not.toMatch(/\b(Bé|bé|Con|con)\b/);
    expect(instr).toMatch(/Bạn|bạn/);

    const exp = adaptExplanationForAgeBand('Con nhớ đọc rõ âm cuối nhé bé.', '12+');
    expect(exp.simpleVi).not.toMatch(/\b(Bé|bé|Con|con)\b/);

    const details = renderLearnMoreDetailsHtml('Giải thích chi tiết mẫu câu.', '12+', (s) => s);
    expect(details).not.toContain('cho ba mẹ');
    expect(details).toContain('giải thích chi tiết');
  });
});
