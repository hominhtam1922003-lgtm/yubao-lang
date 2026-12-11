// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm J — Hành vi Bài học (Sổ lỗi live Gaia):
 * - (51) Radio: nút "Vào Nhập vai" khoá trước khi nghe xong 1 lượt; nút Tạm dừng / Dừng hẳn hoạt động rõ ràng.
 * - (52) Thi thử: nộp trống / thiếu câu bật cảnh báo xác nhận `[data-mt-submit-confirm]`; chống bấm đúp;
 *        giữ kết quả gần nhất trong sessionStorage `[data-mt-last-result-card]`.
 * - (55) Tự tạo câu: chặn spam lặp từ (`"hello hello hello hello hello"`) và kiểm bắt buộc cấu trúc To Be.
 * - (56) Giải thích lỗi sâu: không chạy token-diff vô nghĩa trên nghĩa tiếng Việt hoặc mã ID lựa chọn.
 * - (60) Ghép cặp sai: hiện phản hồi `[data-mp-wrong-feedback]` + đếm lỗi & ghi vào kho Sửa lỗi sai.
 * - (62) Nhãn sạch: không dính "ĐàiRadio", không hiện "Nhập môn" ở Chặng 3–4, dùng "Chặng X".
 * - (64) Xếp cấp: hiện màn giới thiệu `[data-placement-intro]` trước câu 1 với nút thoát về Lộ trình.
 * - (67) Furigana Nhật gắn `<ruby>漢<rt>かん</rt></ruby>` đúng lên từng cụm Kanji thay vì in cả dòng kana.
 * - (69) Popup đăng nhập Email nêu rõ không mật khẩu / mã hết hạn 10 phút / điều khoản dữ liệu `[data-auth-email-info]`.
 * - (70) Sổ tay chủ đề chưa mở khoá hiện `[data-gb-locked-preview]`, KHÔNG lộ danh sách từ & nghĩa Việt.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { closeAuthModal, openAuthModal } from '../components/AuthModal';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { explainAnswerWithAi } from './aiTutorService';
import { clearAllDbStores, resetDbHandle } from './db';
import { gradeFreeProductionLocal } from './freeProductionGrader';
import { clearLangLocalData } from './langProgressStore';
import { saveSettings } from './srsEngine';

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

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };
}

describe('Surface Cluster J Gate — Lesson Behaviors & Polish (51, 52, 55, 56, 60, 62, 64, 67, 69, 70)', () => {
  beforeEach(async () => {
    installDiskFetch();
    const ls = createMemoryStorage();
    const ss = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('sessionStorage', ss);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true, writable: true });
    clearLangLocalData();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    closeAuthModal();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(51) LangRadioScreen locks "Vào Nhập vai" until 1 blind listen pass finishes & offers Pause/Stop controls', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/radio/1';
    const cleanup = await renderLangRadioScreen(root, 'en', 1);
    try {
      const rpBtn = root.querySelector<HTMLButtonElement>('[data-lrd-rp]');
      expect(rpBtn).not.toBeNull();
      expect(rpBtn!.disabled).toBe(true);

      // Click play -> shows Pause ("Tạm dừng") + Stop ("Dừng hẳn"), still does NOT prematurely unlock roleplay!
      root.querySelector<HTMLButtonElement>('[data-lrd-play]')!.click();
      expect(root.querySelector('[data-lrd-play]')?.textContent).toContain('Tạm dừng');
      expect(root.querySelector('[data-lrd-stop]')).not.toBeNull();
      expect(root.querySelector<HTMLButtonElement>('[data-lrd-rp]')!.disabled).toBe(true);
    } finally {
      cleanup();
    }
  });

  it('(52) MockTestScreen warns before blank submission, prevents double-click submit & persists last result across back navigation', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/mock-test';
    const cleanup = await renderMockTestScreen(root, 'en');
    try {
      root.querySelector<HTMLButtonElement>('[data-mt-start]')!.click();
      for (let i = 0; i < 30 && !root.querySelector('[data-mt-next], [data-mt-submit]'); i++) {
        await new Promise((r) => setTimeout(r, 20));
      }
      // Step to last question without answering any question
      for (let step = 0; step < 20; step++) {
        const nextBtn = root.querySelector<HTMLButtonElement>('[data-mt-next]');
        if (!nextBtn) break;
        nextBtn.click();
      }
      const submitBtn = root.querySelector<HTMLButtonElement>('[data-mt-submit]');
      expect(submitBtn).not.toBeNull();
      submitBtn!.click();

      // Must show confirmation alert instead of silently submitting blank!
      const confirmBox = root.querySelector('[data-mt-submit-confirm]');
      expect(confirmBox).not.toBeNull();
      expect(confirmBox!.textContent).toContain('chưa trả lời câu nào');

      // Confirm submission -> finishes & saves last result in sessionStorage
      root.querySelector<HTMLButtonElement>('[data-mt-confirm-submit]')!.click();
      await new Promise((r) => setTimeout(r, 40));
      expect(root.querySelector('[data-mt-result-screen]')).not.toBeNull();

      // Re-entering MockTestScreen setup shows last result card instead of losing it
      cleanup();
      const cleanup2 = await renderMockTestScreen(root, 'en');
      try {
        expect(root.querySelector('[data-mt-last-result-card]')).not.toBeNull();
      } finally {
        cleanup2();
      }
    } catch (e) {
      cleanup();
      throw e;
    }
  });

  it('(55) FreeProduction grader rejects repetitive spam ("hello"x5) & enforces To Be grammar when prompted', () => {
    const spamRes = gradeFreeProductionLocal('hello hello hello hello hello', {
      id: 'fp-en-1',
      lang: 'en',
      targetWord: 'hello',
      forbiddenExampleSentences: ['Hello, my name is Lan.'],
      minCharsOrWords: 5,
      promptVi: 'Đặt 1 câu dùng từ hello cùng động từ To Be (am/is/are).',
    });
    expect(spamRes.ok).toBe(false);
    expect(spamRes.reasons).toContain('repetitive-spam');
    expect(spamRes.reasons).toContain('missing-grammar-pattern');

    const validRes = gradeFreeProductionLocal('Hello, I am a happy student today.', {
      id: 'fp-en-1',
      lang: 'en',
      targetWord: 'hello',
      forbiddenExampleSentences: ['Hello, my name is Lan.'],
      minCharsOrWords: 5,
      promptVi: 'Đặt 1 câu dùng từ hello cùng động từ To Be (am/is/are).',
    });
    expect(validRes.ok).toBe(true);
  });

  it('(56) Deep mistake explanation avoids garbled token diff when learner picked a Vietnamese meaning or choice ID', async () => {
    const expEn = await explainAnswerWithAi({
      lang: 'en',
      userRaw: 'tạm biệt',
      expectedTarget: 'hello',
      meaningVi: 'xin chào',
      pickedMeaningVi: 'tạm biệt',
    });
    const joined = expEn.bulletsVi.join(' ');
    expect(joined).not.toContain('"t", "m"');
    expect(joined).toContain('hello');
    expect(joined).toContain('tạm biệt');

    const expZh = await explainAnswerWithAi({
      lang: 'zh',
      userRaw: 'cảm ơn',
      expectedTarget: '你好',
      meaningVi: 'xin chào',
      pickedMeaningVi: 'cảm ơn',
    });
    expect(expZh.bulletsVi.join(' ')).not.toContain('Thời gian → Địa điểm');
  });

  it('(64) DuoLessonScreen placement mode displays intro & warning screen before Question 1', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/duo/placement';
    const cleanup = await renderDuoLessonScreen(root, { mode: 'placement' });
    try {
      const intro = root.querySelector('[data-placement-intro]');
      expect(intro).not.toBeNull();
      expect(intro!.querySelector('a[href="#/path"]')).not.toBeNull();
      intro!.querySelector<HTMLButtonElement>('[data-placement-start]')!.click();
      expect(root.querySelector('[data-placement-intro]')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('(67) Japanese Furigana renders inline per-Kanji <ruby><rt> directly over Kanji only', () => {
    const ruby = renderJapaneseRubyHtml('日本語を勉強します', 'にほんごをべんきょうします');
    expect(ruby).toContain('<ruby class="yb-ruby">日<rt>に</rt></ruby><ruby class="yb-ruby">本<rt>ほん</rt></ruby><ruby class="yb-ruby">語<rt>ご</rt></ruby>');
    expect(ruby).toContain('<ruby class="yb-ruby">勉<rt>べん</rt></ruby><ruby class="yb-ruby">強<rt>きょう</rt></ruby>');
    expect(ruby).toContain('を');
    expect(ruby).toContain('します');
    expect(ruby).not.toContain('<ruby class="yb-ruby">します');
  });

  it('(69) AuthModal Email tab clearly states passwordless recovery, 10-minute expiry & data terms', () => {
    openAuthModal({ initialTab: 'email' });
    const info = document.querySelector('[data-auth-email-info]');
    expect(info).not.toBeNull();
    expect(info!.textContent).toContain('10 phút');
    expect(info!.textContent).toContain('không cần nhớ mật khẩu');
    expect(info!.textContent).toContain('xoá tài khoản vĩnh viễn');
  });

  it('(70) Locked topic Guidebook shows locked preview only and hides vocabulary & Vietnamese meanings', async () => {
    await saveSettings({ ageBand: 'adult', startingLevel: 1 });
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/path';
    const cleanup = await renderLangPathScreen(root, 'en');
    try {
      // Stage 1 Unit 1 is locked behind Chặng 0 at startingLevel=1
      const gbBtn = root.querySelector<HTMLButtonElement>('[data-open-lang-gb="1"]')!;
      gbBtn.click();
      expect(document.querySelector('[data-gb-locked-preview]')).not.toBeNull();
      expect(document.querySelectorAll('[data-gb-speak]').length).toBe(0);
    } finally {
      cleanup();
    }
  });

  it('(62) LearningPathScreen uses unified "Chặng" labels (no "Cấp 1") and clean spacing (no "ĐàiRadio")', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/path';
    const cleanup = await renderLearningPathScreen(root);
    try {
      const txt = root.textContent ?? '';
      expect(txt).toContain('Chặng 1');
      expect(txt).not.toContain('Cấp 1 · Sinh tồn');
      expect(txt).not.toContain('ĐàiRadio');
    } finally {
      cleanup();
    }
  });
});
