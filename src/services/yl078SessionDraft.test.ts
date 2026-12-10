// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho SPEC-YL-078 (+ YL-057, YL-059) — Phần Tab B:
 * 1. Lưu checkpoint ngay sau MỖI câu trả lời (không chờ `pagehide`) ở DuoLessonScreen, LangLessonScreen & MockTestScreen.
 * 2. Khôi phục trọn vẹn sau khi tab bị kill (unmount -> mount lại): hiện `[data-session-draft-banner]`,
 *    bấm `[data-draft-resume]` đưa về đúng câu đang dở & bảo toàn `secLeft` của MockTestScreen (không reset về 8:00).
 * 3. Hoàn thành bài hoặc bấm `[data-draft-restart]` xóa sạch nháp (`loadValidSessionDraft === null`).
 * 4. Chịu JSON hỏng / cắt cụt (0 exception, tự dọn sạch) & hết hạn TTL 2 giờ bằng đồng hồ tin cậy `trustedClock`.
 * 5. Cô lập tuyệt đối theo tài khoản (`setActiveAccountScope('user-A')` vs `'user-B'` / Guest — DT2-075).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  loadValidSessionDraft,
  saveSessionDraft,
  SESSION_DRAFT_KEY,
  SESSION_DRAFT_TTL_MS,
} from './sessionDraft';
import { saveSettings } from './srsEngine';
import { safeScopedSetItem, setActiveAccountScope } from './storageGuard';
import { advanceTrustedMonotonicMsForTests, resetTrustedClockForTests } from './trustedClock';

const REPO_ROOT = process.cwd();

function installDiskFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const cleanRel = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, cleanRel), path.resolve(REPO_ROOT, 'public', cleanRel)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs), {
            status: 200,
            headers: { 'content-type': cleanRel.endsWith('.json') ? 'application/json' : 'application/octet-stream' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage(): void {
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

describe('YL-078 (+ YL-057, YL-059): Lưu nháp phiên học bền bỉ & khôi phục sau crash / kill tab', () => {
  beforeEach(async () => {
    resetDbHandle();
    resetTrustedClockForTests();
    installCleanStorage();
    installDiskFetch();
    setActiveAccountScope(null);
    await clearAllDbStores();
    document.body.innerHTML = '';
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
      pinyinMode: 'all',
    });
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    setActiveAccountScope(null);
    vi.restoreAllMocks();
  });

  it('Chịu JSON cắt cụt/hỏng, hết hạn TTL 2 giờ (trustedClock) và cô lập tuyệt đối giữa các tài khoản (DT2-075)', () => {
    // 1. JSON cắt cụt -> 0 exception, tự dọn sạch & trả null
    safeScopedSetItem(SESSION_DRAFT_KEY, '{"schemaVersion":1,"kind":"duo"', 'test:corrupt');
    expect(() => loadValidSessionDraft('zh:unit:t1:l1')).not.toThrow();
    expect(loadValidSessionDraft('zh:unit:t1:l1')).toBeNull();

    // 2. Hết hạn TTL 2 giờ theo đồng hồ tin cậy
    expect(
      saveSessionDraft({
        schemaVersion: 1,
        kind: 'duo',
        routeKey: 'zh:unit:t1:l1',
        lang: 'zh',
        savedAtMs: 0,
        totalQuestions: 10,
        currentIdx: 3,
        questionIds: ['q1', 'q2', 'q3', 'q4'],
        stats: {
          attemptCount: 3,
          correctCount: 3,
          firstTryCorrectCount: 3,
          afterHintCorrectCount: 0,
          seenAnswerRetryCount: 0,
          skippedCount: 0,
          combo: 3,
          maxCombo: 3,
          hearts: 5,
          xpRunning: 35,
        },
      }),
    ).toBe(true);
    expect(loadValidSessionDraft('zh:unit:t1:l1')?.kind).toBe('duo');

    advanceTrustedMonotonicMsForTests(SESSION_DRAFT_TTL_MS + 60_000);
    expect(loadValidSessionDraft('zh:unit:t1:l1')).toBeNull();

    // 3. Cô lập tài khoản (user-A vs user-B vs Guest)
    resetTrustedClockForTests();
    setActiveAccountScope('user-A');
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'lang',
      routeKey: 'en:unit:u1:s1',
      lang: 'en',
      savedAtMs: 0,
      totalQuestions: 8,
      currentIdx: 2,
      questionIds: ['a', 'b', 'c'],
      stats: {
        attemptCount: 2,
        correctCount: 2,
        firstTryCorrectCount: 2,
        afterHintCorrectCount: 0,
        seenAnswerRetryCount: 0,
        skippedCount: 0,
        combo: 2,
        maxCombo: 2,
        hearts: 5,
        xpRunning: 20,
      },
    });
    expect(loadValidSessionDraft('en:unit:u1:s1')).not.toBeNull();

    setActiveAccountScope('user-B');
    expect(loadValidSessionDraft('en:unit:u1:s1')).toBeNull();

    setActiveAccountScope(null);
    expect(loadValidSessionDraft('en:unit:u1:s1')).toBeNull();

    setActiveAccountScope('user-A');
    expect(loadValidSessionDraft('en:unit:u1:s1')).not.toBeNull();
  });

  it('DuoLessonScreen (ZH): lưu checkpoint ngay sau từng câu (không cần pagehide) & khôi phục đúng câu khi mở lại', async () => {
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const root1 = document.createElement('div');
    document.body.appendChild(root1);
    const cleanup1 = await renderDuoLessonScreen(root1, { mode: 'unit', topicId: 1, lessonIndex: 1 });

    // Trả lời 2 câu (giãn thời gian >2s để không bị gamingDetector gắn cờ)
    let fakeNow = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => fakeNow);
    for (let step = 0; step < 2; step++) {
      for (let attempt = 0; attempt < 4; attempt++) {
        fakeNow += 2500;
        const opt = root1.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')[attempt];
        if (!opt) break;
        opt.click();
        await flush(15);
        const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
        if (nextBtn) {
          nextBtn.click();
          await flush(20);
          break;
        }
      }
    }

    // KHÔNG bắn pagehide -> kiểm tra localStorage đã có nháp hợp lệ ngay sau mỗi câu!
    const saved = loadValidSessionDraft('zh:unit:t1:l1');
    expect(saved).not.toBeNull();
    expect(saved?.kind).toBe('duo');
    if (saved && saved.kind === 'duo') {
      expect(saved.currentIdx).toBeGreaterThanOrEqual(2);
    }

    // Mô phỏng tab bị kill (unmount) rồi mở lại đúng bài
    cleanup1();
    root1.remove();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    const cleanup2 = await renderDuoLessonScreen(root2, { mode: 'unit', topicId: 1, lessonIndex: 1 });

    const banner = root2.querySelector('[data-session-draft-banner]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Phát hiện bài học đang làm dở');

    // Bấm "Tiếp tục làm tiếp ->" -> nhảy thẳng vào câu đang dở và ẩn banner
    root2.querySelector<HTMLButtonElement>('[data-draft-resume]')?.click();
    await flush(20);
    expect(root2.querySelector('[data-session-draft-banner]')).toBeNull();
    expect(root2.querySelector('[data-focus-label]')?.textContent).toMatch(/^[3-9]\//);

    cleanup2();
    root2.remove();
  });

  it('LangLessonScreen (EN): lưu checkpoint ngay sau câu trả lời & cho phép Làm lại từ đầu xóa sạch nháp', async () => {
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const root1 = document.createElement('div');
    document.body.appendChild(root1);
    const cleanup1 = await renderLangLessonScreen(root1, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });

    let fakeNow = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => fakeNow);
    for (let attempt = 0; attempt < 4; attempt++) {
      fakeNow += 2500;
      const opt = root1.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')[attempt];
      if (!opt) break;
      opt.click();
      await flush(15);
      const nextBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
      if (nextBtn) {
        nextBtn.click();
        await flush(20);
        break;
      }
    }

    const saved = loadValidSessionDraft('en:unit:u1:s1');
    expect(saved).not.toBeNull();
    expect(saved?.kind).toBe('lang');

    // Kill tab -> mở lại -> bấm "Làm lại từ đầu" -> xóa sạch nháp
    cleanup1();
    root1.remove();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    const cleanup2 = await renderLangLessonScreen(root2, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    expect(root2.querySelector('[data-session-draft-banner]')).not.toBeNull();

    root2.querySelector<HTMLButtonElement>('[data-draft-restart]')?.click();
    await flush(15);
    expect(loadValidSessionDraft('en:unit:u1:s1')).toBeNull();
    expect(root2.querySelector('[data-session-draft-banner]')).toBeNull();

    cleanup2();
    root2.remove();
  });

  it('MockTestScreen: lưu nháp sau mỗi câu + bảo toàn đồng hồ còn lại secLeft khi khôi phục (không reset về 8:00) & xóa sạch khi nộp bài', async () => {
    const root1 = document.createElement('div');
    document.body.appendChild(root1);
    const cleanup1 = await renderMockTestScreen(root1, 'zh');

    // Bắt đầu làm đề
    root1.querySelector<HTMLButtonElement>('[data-mt-start]')?.click();
    for (let i = 0; i < 20 && !root1.querySelector('[data-mt-pick]'); i++) {
      await flush(25);
    }

    // Trả lời 3 câu và chuyển câu
    for (let i = 0; i < 3; i++) {
      root1.querySelector<HTMLButtonElement>('[data-mt-pick]')?.click();
      await flush(15);
      if (i < 2) {
        root1.querySelector<HTMLButtonElement>('[data-mt-next]')?.click();
        await flush(15);
      }
    }

    // Kiểm tra nháp đã lưu ngay (không cần pagehide)
    const rawDraft = loadValidSessionDraft('mock:zh:st1');
    expect(rawDraft).not.toBeNull();
    expect(rawDraft?.kind).toBe('mock-test');
    if (rawDraft && rawDraft.kind === 'mock-test') {
      expect(rawDraft.answers.length).toBe(3);
      // Giả lập đồng hồ đã trôi xuống còn 5 phút 12 giây (312s) rồi lưu lại
      saveSessionDraft({ ...rawDraft, secLeft: 312, qIdx: 3 });
    }

    // Unmount (tab bị kill) -> mount lại MockTestScreen
    cleanup1();
    root1.remove();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    const cleanup2 = await renderMockTestScreen(root2, 'zh');

    const banner = root2.querySelector('[data-session-draft-banner]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('5:12');

    // Bấm Tiếp tục -> vào thẳng câu 4/16 với đồng hồ 5:12 (KHÔNG reset 8:00!)
    root2.querySelector<HTMLButtonElement>('[data-draft-resume]')?.click();
    await flush(20);
    expect(root2.querySelector('[data-focus-label]')?.textContent?.trim()).toBe('5:12');
    expect(root2.textContent).toContain('Đã làm 3/');

    // Dọn nháp qua clearSessionDraft khi nộp bài -> đi tới cuối & nộp
    for (let step = 0; step < 16; step++) {
      const submitBtn = root2.querySelector<HTMLButtonElement>('[data-mt-submit]');
      if (submitBtn) {
        submitBtn.click();
        await flush(40);
        // Cụm J (52) + Lỗi 141: Khi còn câu bỏ trống, hộp xác nhận nộp bài hiện ra -> bấm xác nhận "Vẫn nộp bài"
        const confirmBtn = root2.querySelector<HTMLButtonElement>('[data-mt-confirm-submit]');
        if (confirmBtn) {
          confirmBtn.click();
          await flush(40);
        }
        break;
      }
      root2.querySelector<HTMLButtonElement>('[data-mt-next]')?.click();
      await flush(10);
    }
    expect(loadValidSessionDraft('mock:zh:st1')).toBeNull();

    cleanup2();
    root2.remove();
  });
});
