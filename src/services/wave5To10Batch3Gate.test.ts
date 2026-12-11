// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { createManagedHanziWriter } from '../utils/hanziWriterHelper';
import { ECONOMY_CONFIG, ensureProgress, ensureSettings, recordStudyActivity } from './srsEngine';

vi.mock('../utils/safeConfetti', () => ({
  safeConfetti: vi.fn(() => false),
  isReducedMotionPreferred: vi.fn(() => true),
}));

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
    speakLangText: vi.fn(() => true),
    speakChineseTts: vi.fn(() => true),
    stopLangSpeech: vi.fn(),
    preloadLangAudioManifest: vi.fn(async () => ({})),
  };
});

describe('Wave 5–10 Batch 3 Gate (lỗi 145, 147, 149, 151, 152)', () => {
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
    document.body.innerHTML = '';
  });

  it('145: Thống nhất mẫu số Phần X/tổng giữa Lộ trình và màn hoàn thành + khoá tuần tự + chung 1 đồng hồ sessionTracker', () => {
    const langPath = readFileSync(resolve(process.cwd(), 'src/screens/LangPathScreen.ts'), 'utf8');
    const zhPath = readFileSync(resolve(process.cwd(), 'src/screens/LearningPathScreen.ts'), 'utf8');
    const duoLesson = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langLesson = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');

    expect(langPath).toContain('Phần ${firstStep}–${lastStep}/${micros.length}');
    expect(langPath).toContain('Phần ${chosenMicro.stepIndex}/${unitTotalDenom}');
    expect(langPath).toContain('isSequentialLocked');
    expect(zhPath).toContain('Phần ${firstIdx}–${lastIdx}/${microLessons.length}');
    expect(duoLesson).toContain('sessionTracker.getElapsedMs() / 1000');
    expect(langLesson).toContain('sessionTracker.getElapsedMs() / 1000');
  });

  it('147: XP hiển thị khớp tuyệt đối với XP thực cộng và nêu rõ mốc trần ngày 600 XP khi chạm trần', async () => {
    // Nạp đạt trần ngày 600 XP
    for (let i = 0; i < 12; i += 1) {
      await recordStudyActivity({ xpEarned: 60, source: 'lesson', activityKey: `cap-test-${i}` });
    }
    const prog = await ensureProgress();
    const sett = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);
    renderAppShell({ root, progress: prog, settings: sett });
    const todayXpEl = root.querySelector('[data-rail-today-xp]')?.textContent ?? '';
    expect(todayXpEl).toContain(`Đã đạt giới hạn hôm nay (${ECONOMY_CONFIG.dailyActivityXpCap} XP)`);

    const storiesSrc = readFileSync(resolve(process.cwd(), 'src/screens/StoriesScreen.ts'), 'utf8');
    const radioSrc = readFileSync(resolve(process.cwd(), 'src/screens/RadioScreen.ts'), 'utf8');
    expect(storiesSrc).toContain('actualXpDelta = Math.max(0, after.xp - before.xp)');
    expect(radioSrc).toContain('actualXpDelta = Math.max(0, after.xp - before.xp)');
  });

  it('149: Bảng Hiragana/Katakana xếp đúng chuẩn Gojūon 5 cột (a·i·u·e·o) kèm ô trống chuẩn ở hàng ya/wa', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderLangLabScreen(root, 'ja-kana');
    const grid = root.querySelector<HTMLElement>('[data-gojuon-grid="5"]');
    expect(grid).not.toBeNull();
    expect(grid?.style.gridTemplateColumns).toContain('repeat(5');
    expect(root.querySelector('[data-gojuon-headers]')?.textContent?.trim()).toBe('aiueo');
    // Hàng ya (2 ô trống) + hàng wa (3 ô trống) = 5 ô spacer
    expect(root.querySelectorAll('[data-gojuon-spacer]').length).toBe(5);
    cleanup();
  });

  it('151: Xếp cấp CHỈ đặt điểm bắt đầu & kẹp theo nhóm tuổi (7–11 tối đa Chặng 2), TUYỆT ĐỐI không bơm bài hoàn thành giả', () => {
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');

    expect(langSrc).toContain('applyLangPlacementStage(lang, placedStageResult, [])');
    expect(langSrc).not.toContain('for (let s = 1; s <= 14; s++) unlockKeys.push');
    expect(duoSrc).not.toContain('markDuoNodeCompleted(`${track}:t${t.id}:l1`)');
    expect(duoSrc).toContain("ageBand === '7-11' ? 2");
    expect(langSrc).toContain("ageBand === '7-11' ? 2");
  });

  it('152: Ô tập viết Kanji luôn có nét mờ để tô ngay khi hiển thị (không bao giờ trắng trơn)', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))); // treo fetch mô phỏng tải chậm
    const inst = createManagedHanziWriter({
      targetEl: target,
      char: '日',
      showOutline: true,
      autoStartQuiz: false,
    });
    const ghost = target.querySelector<HTMLElement>('[data-hw-ghost-outline="日"]');
    expect(ghost).not.toBeNull();
    expect(ghost?.textContent).toBe('日');
    expect(Number(ghost?.style.opacity)).toBeGreaterThan(0);
    inst.dispose();
  });
});
