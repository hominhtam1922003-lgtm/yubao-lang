// @vitest-environment happy-dom
/**
 * Test DOM UI YL-011 — Chính sách 0 phạt thống nhất cho cả 3 ngôn ngữ ZH / EN / JA & mọi nhóm tuổi (kể cả `adult`):
 * 1. `DuoLessonScreen` (ZH, `adult`): hiện `[data-no-hearts-penalty]` ("Không trừ Tim"), không bao giờ trừ Tim hay hiện `[data-duo-refill-hearts]`.
 * 2. `LangLessonScreen` (EN & JA, `adult`): hiện `[data-no-hearts-penalty]` ("Không trừ Tim"), dù trả lời sai nhiều lần
 *    liên tiếp vẫn KHÔNG hiện màn chặn "Hết Tim rồi!" hay nút `[data-ls-refill-gems]` (50 Ngọc).
 * 3. `AppShell`: liên kết chế độ ôn nhanh hiển thị `Ôn củng cố từ vựng miễn phí` (không còn chữ "hồi Tim").
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

function installDiskFetch() {
  const repoRoot = process.cwd();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const rel = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(repoRoot, rel), path.resolve(repoRoot, 'public', rel)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), { status: 200 });
        }
      }
      return new Response('[]', { status: 404 });
    }),
  );
}

describe('YL-011: Zero-Penalty Hearts UI across ZH, EN, JA (Tab B)', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllDbStores();
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    installDiskFetch();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('AppShell replaces "Ôn 5 câu hồi Tim" with free review label and removes Streak Freeze gem purchase UI & tooltip upsell', async () => {
    const root = document.getElementById('app')!;
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    progress.freezesLeft = 0;
    progress.gems = 500;
    renderAppShell({ root, lang: 'en', progress, settings });
    const link = root.querySelector('[data-free-review-link]');
    expect(link).toBeTruthy();
    expect(link?.textContent).toContain('Ôn củng cố từ vựng miễn phí');
    expect(link?.textContent).not.toContain('hồi Tim');
    // YL-011 (Gaia Lượt 11): tuyệt đối không bán Bảo vệ chuỗi bằng Ngọc & tooltip không rủ mua
    expect(root.querySelector('[data-buy-freeze]')).toBeNull();
    expect(root.textContent).not.toContain('Mua Bảo vệ chuỗi');
    expect(root.querySelector('[data-free-streak-cushion]')).toBeTruthy();
    const freezeTitle = root.querySelector('[data-freeze-chip]')?.getAttribute('title') ?? '';
    expect(freezeTitle).not.toContain('có thể mua bằng Ngọc');
  });

  it('DuoLessonScreen (ZH, adult) displays [data-no-hearts-penalty] and never blocks or demands refill', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      const badge = root.querySelector('[data-no-hearts-penalty]');
      expect(badge).toBeTruthy();
      expect(badge?.textContent).toContain('Không trừ Tim');
      expect(root.querySelector('[data-duo-refill-hearts]')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('LangLessonScreen (EN & JA, adult) displays [data-no-hearts-penalty] and never renders zero-heart blocker or 50-gem refill', async () => {
    for (const lang of ['en', 'ja'] as const) {
      const root = document.getElementById('app')!;
      window.location.hash = `#/${lang}/lesson/1/1`;
      const cleanup = await renderLangLessonScreen(root, { lang, mode: 'unit', unitId: 1, stepIndex: 1 });
      try {
        // Bấm nút bắt đầu từ màn intro vào câu hỏi thật
        root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
        const badge = root.querySelector('[data-no-hearts-penalty]');
        expect(badge).toBeTruthy();
        expect(badge?.textContent).toContain('Không trừ Tim');
        expect(root.querySelector('[data-ls-refill-gems]')).toBeNull();
        expect(root.textContent).not.toContain('Hết Tim rồi!');
      } finally {
        cleanup();
      }
    }
  });

  it('removes dead zero-heart refill UI blocks and Streak Freeze gem purchase UI from production screens', () => {
    const duoSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    const shellSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AppShell.ts'), 'utf8');
    expect(duoSrc).not.toContain('heartEmptyPrompt');
    expect(duoSrc).not.toContain('data-duo-refill-hearts');
    expect(langSrc).not.toContain('Hết Tim rồi!');
    expect(langSrc).not.toContain('data-ls-refill-gems');
    expect(langSrc).not.toContain('HEART_REFILL_GEM_PRICE');
    expect(shellSrc).not.toContain('buyStreakFreezeWithGems');
    expect(shellSrc).not.toContain('data-buy-freeze');
    expect(shellSrc).not.toContain('Mua Bảo vệ chuỗi');
  });
});
