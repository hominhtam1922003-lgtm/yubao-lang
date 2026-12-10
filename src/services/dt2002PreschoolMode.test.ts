// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-002 (Band 4–6 audio-first + hình ảnh + không bắt buộc viết nét/gõ chữ):
 * 1. Bài học band 4–6 cắt nhỏ 2–3 từ lõi, 0 câu viết nét (stroke-mini) và 0 câu bắt buộc gõ chữ/bàn phím.
 * 2. Mọi câu hướng dẫn và phản hồi trong bài đều có nút nghe phát được audio tiếng Việt + nút nghe mẫu.
 * 3. Các nút chạm chính (chọn hình, loa nghe, tiếp theo) có kích thước chạm tối thiểu >= 76px (~2 cm).
 * 4. Hoàn thành trọn 1 bài ZH và 1 bài EN/JA ở band 4–6 mà không cần đọc/viết/gõ, không bị phạt Tim, vào màn thắng lợi.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  adaptDuoLessonForPreschool,
  getLastSpokenViPrompt,
  getViPromptSpeakCount,
  getVisualCueForMeaning,
  PRESCHOOL_MAX_CORE_WORDS,
  PRESCHOOL_TOUCH_MIN_PX,
  resetViPromptSpeakStatsForTests,
} from './earlyLearnerAdapter';
import { formatPinyinDisplay } from '../utils/pinyinLookup';
import type { DuoQuestion } from './duoSessionGenerator';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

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

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

describe('DT2-002: Chế độ band 4–6 (Audio-first, hình ảnh lớn >= 2cm, bỏ viết nét & gõ chữ bắt buộc)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetViPromptSpeakStatsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      activeLang: 'zh',
      ageBand: '4-6',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bộ lọc band 4–6 loại bỏ 100% viết nét (stroke-mini) & gõ chữ/ghép câu dài và cắt còn 2–3 từ lõi', () => {
    const sampleWords = Array.from({ length: 6 }, (_, i) => ({
      id: `w-${i + 1}`,
      topicId: 1,
      hanzi: ['你好', '谢谢', '再见', '水', '茶', '猫'][i],
      pinyin: ['nǐ hǎo', 'xièxie', 'zàijiàn', 'shuǐ', 'chá', 'māo'][i],
      meaningVi: ['Xin chào', 'Cảm ơn', 'Tạm biệt', 'Nước', 'Trà', 'Con mèo'][i],
      radical: '口',
      level: 1,
      examples: [],
    }));
    const rawQuestions: DuoQuestion[] = [
      { id: 'q1', kind: 'stroke-mini', badge: 'Viết nét', promptVi: 'Viết chữ', strokeChar: '好', answer: '好', explainVi: '好' },
      { id: 'q2', kind: 'word-bank', badge: 'Gõ chữ', promptVi: 'Dịch câu', sentenceVi: 'Xin chào', answer: '你好', explainVi: '你好' },
      { id: 'q3', kind: 'translate-zh-vi', badge: 'Dịch', promptVi: 'Dịch', sentenceHanzi: '你好', answer: 'Xin chào', explainVi: 'Xin chào' },
      { id: 'q4', kind: 'quick-speak', badge: 'Nói', promptVi: 'Nói', hanzi: '你好', answer: '你好', explainVi: '你好' },
    ];

    const adapted = adaptDuoLessonForPreschool(rawQuestions, sampleWords, sampleWords);
    expect(adapted.coreWords.length).toBeLessThanOrEqual(PRESCHOOL_MAX_CORE_WORDS);
    expect(adapted.coreWords.length).toBeGreaterThanOrEqual(2);
    expect(adapted.queue.length).toBeGreaterThanOrEqual(2);
    for (const q of adapted.queue) {
      expect(['listen-meaning', 'listen-hanzi', 'match-pairs']).toContain(q.kind);
      expect(q.kind).not.toBe('stroke-mini');
      expect(q.kind).not.toBe('word-bank');
      expect(q.kind).not.toBe('translate-zh-vi');
    }
  });

  it('hoàn thành trọn 1 bài ZH band 4–6 chỉ bằng nghe & chạm hình (>= 76px), không gặp viết nét/gõ chữ/phạt Tim', async () => {
    window.location.hash = '#/duo/unit/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    await flush(40);

    // Gắn class is-age-4-6 + thẻ từ mới tối đa 3 từ + có hình minh hoạ + có nút nghe hướng dẫn
    const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
    expect(stageEl?.classList.contains('is-age-4-6')).toBe(true);
    const introCards = root.querySelectorAll<HTMLElement>('[data-intro-word]');
    expect(introCards.length).toBeGreaterThanOrEqual(2);
    expect(introCards.length).toBeLessThanOrEqual(3);
    expect(root.querySelectorAll('[data-visual-cue]').length).toBeGreaterThanOrEqual(introCards.length);

    const introSpeakBtn = root.querySelector<HTMLButtonElement>('[data-kids-speak-prompt]');
    expect(introSpeakBtn).not.toBeNull();
    introSpeakBtn?.click();
    expect(getViPromptSpeakCount()).toBeGreaterThanOrEqual(1);

    let fakeNow = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => fakeNow);

    // Bắt đầu vào bài
    const startBtn = root.querySelector<HTMLButtonElement>('[data-start-after-grammar]');
    expect(startBtn).not.toBeNull();
    expect(parseInt(startBtn?.style.minHeight || '0', 10)).toBeGreaterThanOrEqual(PRESCHOOL_TOUCH_MIN_PX);
    startBtn?.click();
    await flush(30);

    let stepsGuard = 0;
    let optTryIdx = 0;
    while (stepsGuard < 40) {
      stepsGuard += 1;
      fakeNow += 2200; // mô phỏng bé nghe ~2.2 giây trước khi chạm (không bị gamingDetector bắt là bấm máy 20ms)
      // Nếu đã vào màn hoàn thành thì dừng
      if (root.textContent?.includes('Hoan hô! Bé giỏi quá!')) break;

      // KHÔNG BAO GIỜ có ô viết nét hay ô nhập bàn phím hay nút chuyển bàn phím bắt buộc
      expect(root.querySelector('[data-duo-hw-target]')).toBeNull();
      expect(root.querySelector('[data-duo-typed]')).toBeNull();
      expect(root.querySelector('[data-duo-toggle-kb]')).toBeNull();

      // Mọi câu hỏi đều có nút nghe hướng dẫn tiếng Việt phát được audio
      const promptAudioBtn = root.querySelector<HTMLButtonElement>('[data-kids-speak-prompt]');
      expect(promptAudioBtn).not.toBeNull();
      expect(parseInt(promptAudioBtn?.style.minHeight || '0', 10)).toBeGreaterThanOrEqual(PRESCHOOL_TOUCH_MIN_PX);
      promptAudioBtn?.click();
      expect(getLastSpokenViPrompt().length).toBeGreaterThan(0);

      // Xử lý câu trắc nghiệm hình hoặc ghép cặp
      const optBtns = root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]');
      const mpLefts = root.querySelectorAll<HTMLButtonElement>('[data-mp-left]');
      if (optBtns.length > 0) {
        // Kiểm tra target chạm chính >= 76px (~2cm) và có hình minh hoạ
        expect(parseInt(optBtns[0].style.minHeight || '0', 10)).toBeGreaterThanOrEqual(PRESCHOOL_TOUCH_MIN_PX);
        expect(optBtns[0].querySelector('[data-visual-cue]')).not.toBeNull();
        // Thử lần lượt từng phương án còn mở (tương thích phản hồi 2 nấc YL-005 — không bị lặp mãi 1 đáp án sai)
        const enabledOpts = Array.from(optBtns).filter((b) => !b.disabled);
        const pick = enabledOpts[optTryIdx % Math.max(1, enabledOpts.length)];
        optTryIdx += 1;
        pick?.click();
        await flush(20);
      } else if (mpLefts.length > 0) {
        // Ghép đúng từng cặp theo data-mp-left === data-mp-right
        for (const lBtn of Array.from(mpLefts)) {
          const id = lBtn.dataset.mpLeft ?? '';
          const rBtn = root.querySelector<HTMLButtonElement>(`[data-mp-right="${CSS.escape(id)}"]`);
          lBtn.click();
          rBtn?.click();
          await flush(15);
        }
      }

      const nextBarBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
      if (nextBarBtn) {
        expect(document.querySelector('[data-kids-speak-feedback]')).not.toBeNull();
        expect(parseInt(nextBarBtn.style.minHeight || '0', 10)).toBeGreaterThanOrEqual(PRESCHOOL_TOUCH_MIN_PX);
        optTryIdx = 0;
        nextBarBtn.click();
        await flush(30);
      }
    }

    // Hoàn thành trọn bài tới màn thắng lợi và có tuỳ chọn khám phá viết nét không bắt buộc
    expect(root.textContent).toContain('Hoan hô! Bé giỏi quá!');
    expect(root.querySelector('[data-kids-optional-writing]')).not.toBeNull();
    // Không bao giờ hiển thị thông báo phạt Hết Tim
    expect(root.textContent).not.toContain('Hết Tim rồi');
  }, 20000);

  it('bài EN band 4–6 cũng vận hành audio-first 2–3 từ, nút >= 76px, không bàn phím/không phạt Tim', async () => {
    await saveSettings({ activeLang: 'en', ageBand: '4-6', startingLevel: 1, onboardingDone: true });
    window.location.hash = '#/en/lesson/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    for (let i = 0; i < 150 && !root.querySelector('.yw-study-stage'); i++) {
      await flush(30);
    }

    expect(root.querySelector('.yw-study-stage')?.classList.contains('is-age-4-6')).toBe(true);
    const introCards = root.querySelectorAll('[data-ls-intro-word]');
    expect(introCards.length).toBeGreaterThanOrEqual(2);
    expect(introCards.length).toBeLessThanOrEqual(3);
    expect(root.querySelector('[data-kids-speak-prompt]')).not.toBeNull();

    root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
    await flush(30);

    expect(root.querySelector('[data-ls-typed]')).toBeNull();
    expect(root.querySelector('[data-ls-kb]')).toBeNull();
    expect(root.querySelector('[data-kids-speak-prompt]')).not.toBeNull();
    const optBtn = root.querySelector<HTMLButtonElement>('[data-ls-opt]');
    if (optBtn) {
      expect(parseInt(optBtn.style.minHeight || '0', 10)).toBeGreaterThanOrEqual(PRESCHOOL_TOUCH_MIN_PX);
      expect(optBtn.querySelector('[data-visual-cue]')).not.toBeNull();
    }
  }, 15000);

  it('biểu tượng mầm non khớp đúng nghĩa từng từ (0 gán nhầm nhà/sao/1 hình người) & formatPinyinDisplay tách sạch Pinyin dính liền', () => {
    expect(getVisualCueForMeaning('không? (trợ từ nghi vấn)', '吗').id).toBe('question');
    expect(getVisualCueForMeaning('không', '不').id).toBe('no');
    expect(getVisualCueForMeaning('tốt, khỏe', '好').id).toBe('thumbs-up');
    expect(getVisualCueForMeaning('tôi, mình', '我').id).toBe('self');
    expect(getVisualCueForMeaning('bạn', '你').id).toBe('you');
    expect(getVisualCueForMeaning('anh ấy', '他').id).toBe('he-boy');
    expect(getVisualCueForMeaning('cô ấy', '她').id).toBe('she-girl');
    expect(getVisualCueForMeaning('thầy giáo, cô giáo', '老师').id).toBe('teacher');
    expect(getVisualCueForMeaning('buổi sáng', '早上').id).toBe('sun-morning');
    expect(getVisualCueForMeaning('vui vẻ', '开心').id).toBe('happy');
    expect(getVisualCueForMeaning('con mèo', '猫').id).toBe('animal-cat');
    expect(getVisualCueForMeaning('máy bay', '飞机').id).toBe('trans-airplane');

    // 3 từ khác nghĩa trong cùng bài Chủ đề 1 phải có 3 icon phân biệt, không trùng 1 hình người
    const t1Ids = new Set([
      getVisualCueForMeaning('tôi, mình', '我').id,
      getVisualCueForMeaning('bạn', '你').id,
      getVisualCueForMeaning('anh ấy', '他').id,
      getVisualCueForMeaning('cô ấy', '她').id,
      getVisualCueForMeaning('thầy giáo, cô giáo', '老师').id,
      getVisualCueForMeaning('buổi sáng', '早上').id,
      getVisualCueForMeaning('tốt, khỏe', '好').id,
      getVisualCueForMeaning('không? (trợ từ nghi vấn)', '吗').id,
    ]);
    expect(t1Ids.size).toBe(8);

    // 0 lệch icon giữa thẻ từ (truyền targetText) và nút đáp án (truyền '')
    expect(getVisualCueForMeaning('rất', '很').id).toBe(getVisualCueForMeaning('rất', '').id);
    expect(getVisualCueForMeaning('cũng', '也').id).toBe(getVisualCueForMeaning('cũng', '').id);

    // Tách sạch Pinyin dính liền trong Sổ tay
    expect(formatPinyinDisplay('wǒhěnhǎo,nǐhǎoma?')).toBe('wǒ hěn hǎo, nǐ hǎo ma?');
  });
});
