// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm E — HÀNH VI BÀI HỌC (11 lỗi bề mặt từ Sổ lỗi Gaia 10/12):
 * E1. "Nghe mù" (blind listening & mầm non 4–6) ẩn chữ + Pinyin trước khi trả lời.
 * E2. Tra từ (Tap-to-Peek) luôn hiện Pinyin khi bấm tra (trừ Huyền thoại) và KHÔNG lộ đáp án nghĩa đúng trước khi trả lời.
 * E3. Nút Quay lại (✕) trong bài Trung/Anh/Nhật về đúng Lộ trình (#/path, #/en/path, #/ja/path) thay vì Hồ sơ, và hỏi xác nhận khi đang làm dở bài.
 * E4. Bài Anh/Nhật (cả Chặng 0 Foundation & LangLessonScreen) trả lời sai lần 1 ở MCQ đánh dấu sai (.is-wrong) + cho thử lại, chưa lộ đáp án.
 * E5. "Xem lại lý thuyết" trong FoundationLessonScreen giữ nguyên tiến độ câu đang làm (không reset về câu 1).
 * E6. "Hiện không nghe được (bỏ qua)" tự bù 1 câu đọc mặt chữ cho đúng từ vừa bỏ.
 * E7 + E9. Thông báo lỗi micro không lặp nguyên văn 2 lần, và `getRecorderErrorMessage('permission-denied')` không trỏ tới nút không tồn tại.
 * E8. "Tìm hiểu thêm (cho ba mẹ)" không render khi rỗng/whitespace và dùng nền tương phản cao (không trắng trên trắng).
 * E10. Thống nhất chữ "5 thanh điệu (4 thanh có dấu + thanh nhẹ)" — không mâu thuẫn "4 dấu thanh điệu" cạnh "5 thanh điệu".
 * E11. Onboarding bỏ câu "Chỉ 2 chạm là vào học" gây sai lệch với số chạm thực tế.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderFocusShell } from '../components/AppShell';
import { getFoundationCourse } from '../data/foundationCourse';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderLearnMoreDetailsHtml } from './childCopyAdapter';
import { clearAllDbStores, resetDbHandle } from './db';
import { getRecorderErrorMessage } from './recorder';
import { saveSettings } from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import { escapeHtml } from '../utils/html';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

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

function installDiskFetch() {
  const origFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const rel = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/i, '').split('?')[0]).replace(/^\/+/, '');
    for (const abs of [path.join(REPO_ROOT, rel), path.join(REPO_ROOT, 'public', rel)]) {
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        return new Response(fs.readFileSync(abs, 'utf8'), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
    return new Response('Not Found', { status: 404 });
  });
  return () => {
    globalThis.fetch = origFetch;
  };
}

describe('Cụm E — Hành vi bài học chuẩn xác & đồng nhất 3 ngôn ngữ', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    await clearAllDbStores();
    root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(root);
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('E3: renderFocusShell tôn trọng backHref Lộ trình (không lạc về #/profile) & bật hộp xác nhận khi đang làm dở bài', () => {
    window.location.hash = '#/profile';
    let inProgress = true;
    renderFocusShell({
      root,
      progressPct: 40,
      accentVar: '#10B981',
      backHref: '#/path',
      confirmExitIf: () => inProgress,
    });

    const exitBtn = root.querySelector<HTMLAnchorElement>('[data-focus-exit]');
    expect(exitBtn?.getAttribute('href')).toBe('#/path');

    window.location.hash = '#/duo/unit/1/1';
    exitBtn!.click();
    const modal = document.querySelector<HTMLElement>('[data-exit-lesson-confirm]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('XP');
    // Bấm "Ở lại học tiếp" -> đóng modal, vẫn ở bài học
    modal?.querySelector<HTMLButtonElement>('[data-exit-stay]')?.click();
    expect(document.querySelector('[data-exit-lesson-confirm]')).toBeNull();
    expect(window.location.hash).toBe('#/duo/unit/1/1');

    // Bấm lại ✕ rồi chọn "Thoát về Lộ trình" -> chuyển về #/path
    exitBtn!.click();
    document.querySelector<HTMLButtonElement>('[data-exit-leave]')?.click();
    expect(window.location.hash).toBe('#/path');
    inProgress = false;
  });

  it('E4 + E5: FoundationLessonScreen (EN 0.1): sai lần 1 đánh dấu .is-wrong + cho thử lại (chưa lộ đáp án), và "Xem lại lý thuyết" giữ nguyên câu đang làm', async () => {
    window.location.hash = '#/foundation/en/1';
    const cleanup = await renderFoundationLessonScreen(root, 'en', 1);
    try {
      // Đi hết các slide lý thuyết sang pha thực hành (tôn trọng chống bấm đúp 160ms của Cụm H #65)
      for (let i = 0; i < 6; i++) {
        const nextBtn = root.querySelector<HTMLButtonElement>('[data-f0-next-slide]');
        if (!nextBtn) break;
        nextBtn.click();
        await new Promise((r) => setTimeout(r, 175));
      }
      // Đang ở Câu 1/N
      expect(root.querySelector('[data-focus-label]')?.textContent).toContain('1/');

      // E4: Tìm 1 phương án sai trong Câu 1 MCQ và bấm thử lần 1
      const course = getFoundationCourse('en');
      const q1 = course.lessons[0].questions[0];
      const optBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-opt]'));
      if (optBtns.length >= 3) {
        const wrongBtn = optBtns.find((b) => b.dataset.f0Opt !== q1.answer)!;
        wrongBtn.click();
        // Chưa hiện feedback-bar khoá bài; phương án vừa chọn bị đánh dấu .is-wrong + disabled; các phương án khác vẫn bấm được!
        expect(document.querySelector('.feedback-bar')).toBeNull();
        expect(root.querySelector('[data-f0-retry-hint]')).not.toBeNull();
        const markedWrong = root.querySelector<HTMLButtonElement>(`[data-f0-opt="${wrongBtn.dataset.f0Opt}"]`);
        expect(markedWrong?.classList.contains('is-wrong')).toBe(true);
        expect(markedWrong?.disabled).toBe(true);
        const rightBtn = root.querySelector<HTMLButtonElement>(`[data-f0-opt="${q1.answer}"]`);
        expect(rightBtn?.disabled).toBe(false);
        rightBtn!.click();
        document.querySelector<HTMLButtonElement>('[data-f0-continue]')?.click();
      }

      // Đã sang Câu 2/N -> bấm "Xem lại lý thuyết" -> quay lại vẫn phải giữ nguyên Câu 2 (KHÔNG tụt về Câu 1!)
      const labelBefore = root.querySelector('[data-focus-label]')?.textContent ?? '';
      expect(labelBefore).toContain('2/');
      root.querySelector<HTMLButtonElement>('[data-f0-review-guide]')?.click();
      const resumeBtn = root.querySelector<HTMLButtonElement>('[data-f0-resume-practice]');
      expect(resumeBtn).not.toBeNull();
      expect(resumeBtn?.textContent).toContain('2/');
      resumeBtn!.click();
      expect(root.querySelector('[data-focus-label]')?.textContent).toContain('2/');
    } finally {
      cleanup();
    }
  });

  it('E1: Mầm non 4–6 vào bài Nghe-Nghĩa (ZH & EN) ẩn chữ + Pinyin trước khi trả lời', async () => {
    const restoreFetch = installDiskFetch();
    try {
      await saveSettings({ ageBand: '4-6', onboardingDone: true });
      window.location.hash = '#/duo/unit/1/1?autostart=1';
      const cleanupZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
      try {
        expect(root.querySelector('[data-blind-listen-notice]')).not.toBeNull();
        expect(root.querySelector('[data-peek-hanzi]')).toBeNull();
      } finally {
        cleanupZh();
      }

      window.location.hash = '#/en/lesson/1/1?autostart=1';
      const cleanupEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
      try {
        expect(root.querySelector('[data-blind-listen-notice]')).not.toBeNull();
      } finally {
        cleanupEn();
      }
    } finally {
      restoreFetch();
    }
  });

  it('E2 + E6 + E7 + E8 + E9 + E10 + E11: Khóa tra từ không lộ đáp án, bù câu đọc khi bỏ nghe, lỗi mic không lặp, Tìm hiểu thêm tương phản cao, 5 thanh điệu & Onboarding trung thực', async () => {
    // E7 + E9: getRecorderErrorMessage('permission-denied') giữ hướng dẫn ổ khóa nhưng không trỏ nút giả khi chưa render recovery box
    const micErr = getRecorderErrorMessage('permission-denied');
    expect(micErr).toContain('ổ khóa');
    expect(micErr).not.toContain('Tôi đã bật Micro — Thử lại');

    // E8: renderLearnMoreDetailsHtml bỏ qua chuỗi trắng & dùng nền var(--ac-surface) tương phản cao
    expect(renderLearnMoreDetailsHtml('   ', '7-11', escapeHtml)).toBe('');
    const detailsHtml = renderLearnMoreDetailsHtml('Giải thích mở rộng cho ba mẹ', '7-11', escapeHtml);
    expect(detailsHtml).toContain('data-child-learn-more-body');
    expect(detailsHtml).toContain('Giải thích mở rộng cho ba mẹ');
    expect(detailsHtml).not.toContain('rgba(255,255,255,0.65)');

    // E10: Không còn mâu thuẫn "4 dấu thanh điệu" cạnh "5 thanh điệu"
    const zhF0 = getFoundationCourse('zh');
    expect(zhF0.stageSubtitleVi).toContain('5 thanh điệu');
    expect(zhF0.lessons[1].shortLabelVi).toContain('5 thanh điệu');
    expect(zhF0.lessons[1].subtitleVi).toContain('5 thanh điệu');

    // E11: Onboarding không còn ghi "Chỉ 2 chạm là vào học"
    const cleanupOb = await renderOnboardingScreen(root);
    try {
      expect(root.textContent).not.toContain('Chỉ 2 chạm là vào học');
    } finally {
      cleanupOb();
    }

    // E2 + E6: Kiểm tra nguồn DuoLessonScreen có mặt nạ tra từ + bù câu đọc khi bỏ nghe + chặn lặp speakStatus khi micPermissionDenied
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('data-peek-meaning-masked');
    expect(duoSrc).toContain('data-peek-pinyin');
    expect(duoSrc).toContain('-visual-fallback');
    expect(duoSrc).toContain('!(micPermissionDenied && !feedback && speakStatusIsErr)');
  });
});
