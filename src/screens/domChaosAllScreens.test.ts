// @vitest-environment happy-dom
/**
 * Bộ Kiểm Thử Chaos DOM Thực Tế Cho Toàn Bộ 19 Màn Hình & 5 Môi Trường Lỗi (`domChaosAllScreens.test.ts`):
 * - Render DOM thật từ file JSON đĩa (0 dữ liệu giả), bấm nút thật, kiểm tra 0 crash, 0 link chết,
 *   0 modal/feedback-bar rò rỉ dưới 5 kịch bản phá hoại khắc nghiệt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openAuthModal, closeAuthModal } from '../components/AuthModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { resetDbHandle } from '../services/db';

// Mock canvas-confetti để chạy sạch trong happy-dom (không có canvas 2D context)
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

const VALID_ROUTE_PREFIXES = [
  '#/welcome',
  '#/onboarding',
  '#/path',
  '#/hanzi-lab',
  '#/pinyin-lab',
  '#/stories',
  '#/radio',
  '#/match-madness',
  '#/review',
  '#/leaderboard',
  '#/profile',
  '#/for-parents',
  '#/parents',
  '#/ai-tutor',
  '#/mock-test',
  '#/duo/',
  '#/en/',
  '#/ja/',
];

function isValidInternalHash(href: string): boolean {
  if (!href.startsWith('#/')) return true;
  if (href === '#/') return true;
  return VALID_ROUTE_PREFIXES.some((p) => href === p || href.startsWith(p));
}

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      const candidates = [
        path.resolve(REPO_ROOT, urlPath),
        path.resolve(REPO_ROOT, 'public', urlPath),
      ];
      for (const abs of candidates) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          const text = fs.readFileSync(abs, 'utf8');
          return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

async function flushAsync(ms = 40) {
  await new Promise((r) => setTimeout(r, ms));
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
  return store;
}

describe('DOM Chaos E2E — Render thật toàn bộ 19 màn hình & 5 môi trường lỗi', () => {
  let root: HTMLElement;

  beforeEach(() => {
    resetDbHandle();
    installCleanStorage();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    installDiskFetch();
  });

  afterEach(() => {
    stopRouter();
    closeAuthModal();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
  });

  it('Quét sống toàn bộ các tuyến chính (19 màn hình) + Kiểm định 0 lỗi render & 0 link chết', async () => {
    window.location.hash = '#/welcome';
    await startRouter(root);

    const routesToVisit = [
      '#/welcome',
      '#/path',
      '#/en/path',
      '#/ja/path',
      '#/duo/foundation/1',
      '#/en/foundation/1',
      '#/ja/foundation/1',
      '#/duo/unit/1/1',
      '#/duo/legendary/1',
      '#/duo/placement',
      '#/duo/recover-heart',
      '#/duo/mistakes',
      '#/duo/components/1',
      '#/en/lesson/1/1',
      '#/ja/lesson/1/1',
      '#/en/placement',
      '#/ja/placement',
      '#/en/recover-heart',
      '#/en/legendary/1',
      '#/ja/mistakes',
      '#/hanzi-lab',
      '#/pinyin-lab',
      '#/en/phonics',
      '#/ja/kana',
      '#/ja/kanji',
      '#/stories',
      '#/stories/1',
      '#/en/stories',
      '#/en/stories/1',
      '#/ja/stories',
      '#/ja/stories/1',
      '#/radio',
      '#/radio/1',
      '#/en/radio',
      '#/en/radio/1',
      '#/ja/radio',
      '#/ja/radio/1',
      '#/match-madness',
      '#/en/match-madness',
      '#/ja/match-madness',
      '#/ai-tutor',
      '#/en/ai-tutor',
      '#/ja/ai-tutor',
      '#/mock-test',
      '#/en/mock-test',
      '#/ja/mock-test',
      '#/review',
      '#/leaderboard',
      '#/profile',
      '#/for-parents',
      '#/parents',
    ];

    const deadLinks: string[] = [];
    for (const hash of routesToVisit) {
      window.location.hash = hash;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await waitForRouterIdle();
      expect(root.innerHTML.trim().length, `Màn hình rỗng tại ${hash}`).toBeGreaterThan(80);
      expect(root.textContent, `Lỗi màn hình tại ${hash}`).not.toContain('Không tải được màn hình');

      // Kiểm định toàn bộ link nội bộ render ra trên DOM
      root.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
        const href = a.getAttribute('href') ?? '';
        if (!isValidInternalHash(href)) {
          deadLinks.push(`${hash} -> ${href}`);
        }
      });
    }
    expect(deadLinks, `Phát hiện link chết: ${deadLinks.join(', ')}`).toEqual([]);
  }, 30000);

  it('Tương tác thật: Onboarding 6 bước, AuthModal 3 tab, AI Chat, MockTest nộp bài & Hết Tim hồi Ngọc', async () => {
    // 1. Onboarding 6 bước
    window.location.hash = '#/welcome';
    await startRouter(root);
    await flushAsync(30);
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    await flushAsync(15);
    root.querySelector<HTMLElement>('[data-ob-age-band="adult"]')?.click();
    root.querySelector<HTMLElement>('[data-ob-lang="ja"]')?.click();
    for (let i = 0; i < 3; i++) {
      root.querySelector<HTMLButtonElement>('[data-ob-next]')?.click();
      await flushAsync(10);
    }
    expect(root.textContent).toContain('Kiểm tra xếp cấp nhanh');

    // 2. AuthModal: mở 3 tab Google -> Phone (nhập SĐT sai -> báo lỗi) -> Email (Quên mật khẩu) -> Đóng
    openAuthModal({ initialTab: 'phone' });
    const phoneIn = document.querySelector<HTMLInputElement>('[data-phone-input]');
    if (phoneIn) phoneIn.value = '0123';
    document.querySelector<HTMLButtonElement>('[data-send-sms]')?.click();
    await flushAsync(30);
    expect(document.body.textContent).toContain('Số điện thoại không hợp lệ');
    document.querySelector<HTMLButtonElement>('[data-auth-tab="email"]')?.click();
    document.querySelector<HTMLButtonElement>('[data-em-mode="login"]')?.click();
    document.querySelector<HTMLButtonElement>('[data-em-reset]')?.click();
    await flushAsync(30);
    expect(document.body.textContent).toContain('email hợp lệ');
    closeAuthModal();
    expect(document.querySelector('.yw-guidebook-modal')).toBeNull();

    // 3. Phòng Gọi Thoại (sắp ra mắt): hiển thị hồ sơ Yubao Brain, không còn chatbot chữ
    window.location.hash = '#/en/ai-tutor';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.textContent).toContain('Gọi Thoại Thực Chiến');
    expect(root.querySelector('[data-ai-input]')).toBeNull();

    // 4. Mock Test: bắt đầu thi 16 câu, chọn đáp án và nộp bài
    window.location.hash = '#/en/mock-test';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    root.querySelector<HTMLButtonElement>('[data-mt-start]')?.click();
    await flushAsync(45);
    for (let i = 0; i < 16; i++) {
      root.querySelector<HTMLButtonElement>('[data-mt-pick]')?.click();
      const nextBtn = root.querySelector<HTMLButtonElement>('[data-mt-next]');
      const subBtn = root.querySelector<HTMLButtonElement>('[data-mt-submit]');
      if (nextBtn) nextBtn.click();
      else if (subBtn) subBtn.click();
      await flushAsync(10);
    }
    await flushAsync(40);
    expect(root.textContent).toContain('Yubao Score hiện tại');
  }, 20000);

  it('Chaos 1–3: Safari ẩn danh (IndexedDB mất + localStorage QuotaExceeded + JSON hỏng + HTTP không bảo mật)', async () => {
    // Đổ dữ liệu rác hỏng vào tất cả khóa localStorage
    localStorage.setItem('yubao-lang-progress-en-v1', '{BROKEN_JSON');
    localStorage.setItem('yubao-lang-progress-ja-v1', 'null');
    localStorage.setItem('yubao-academy-daily-quests-v1', '{"lessonsDone":"bad"}');
    localStorage.setItem('yubao-mock-best-v1', 'NOT_JSON');

    // Khóa localStorage.setItem giả lập Safari Private / đầy bộ nhớ
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    });

    // Khóa IndexedDB & giả lập HTTP LAN không bảo mật (isSecureContext = false)
    vi.stubGlobal('indexedDB', undefined);
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    resetDbHandle();

    window.location.hash = '#/profile';
    await startRouter(root);
    await flushAsync(50);
    expect(root.textContent).toContain('HTTP không bảo mật');

    // Điều hướng qua các tuyến biên kỳ dị (unitId = 9999, step = -5, story = 999, route lạ) -> 0 crash
    for (const edgeHash of ['#/en/lesson/9999/-5', '#/ja/stories/999', '#/ja/radio/999', '#/stories/999', '#/radio/999', '#/khong-ton-tai']) {
      window.location.hash = edgeHash;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await flushAsync(35);
      expect(root.textContent).not.toContain('Không tải được màn hình');
    }
  }, 15000);

  it('Chaos 4–5: Rớt mạng 500 + Bấm chuyển trang liên tục (Race condition) + Kiểm tra 0 rò rỉ feedback-bar', async () => {
    // 1. Giả lập toàn bộ fetch trả 500
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('500 Network Down')));

    window.location.hash = '#/en/path';
    await startRouter(root);
    await flushAsync(40);
    expect(root.textContent).toContain('Trường Quốc Tế Anh Ngữ');

    // 2. Mở bài học Anh, trả lời sai để hiện `.feedback-bar`, bấm "Giải thích lỗi sâu", rồi chuyển trang đột ngột!
    window.location.hash = '#/en/lesson/1/1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushAsync(40);
    root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
    await flushAsync(20);

    // Trả lời 1 câu để hiện feedback-bar (nếu sai thì bấm luôn Giải thích lỗi sâu)
    root.querySelector<HTMLButtonElement>('[data-ls-opt]')?.click();
    await flushAsync(20);
    expect(document.querySelector('.feedback-bar')).not.toBeNull();
    const explainBtn = document.querySelector<HTMLButtonElement>('[data-ls-explain]');
    if (explainBtn) {
      explainBtn.click();
      await flushAsync(25);
      expect(document.querySelector('.feedback-bar')?.textContent?.length ?? 0).toBeGreaterThan(20);
    }

    // 3. Bấm chuyển trang liên tục (race condition stress) -> 0 rò rỉ .feedback-bar & modal!
    const burst = ['#/ja/path', '#/en/ai-tutor', '#/profile', '#/leaderboard', '#/review', '#/en/path'];
    for (const h of burst) {
      window.location.hash = h;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    await flushAsync(80);

    expect(document.querySelector('.feedback-bar')).toBeNull();
    expect(document.querySelector('.yw-guidebook-modal')).toBeNull();
    expect(root.textContent).toContain('Trường Quốc Tế Anh Ngữ');

    // 4. Giả lập Mic bị chặn quyền ngay trên màn hình AI Chat (DOM thật) -> hiện đúng cảnh báo tiếng Việt
    class DeniedMicRec {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 3;
      onresult = null;
      onerror: ((ev: { error: string }) => void) | null = null;
      onend = null;
      start() {
        queueMicrotask(() => this.onerror?.({ error: 'not-allowed' }));
      }
      stop() {}
      abort() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: DeniedMicRec, configurable: true, writable: true });
    window.location.hash = '#/en/ai-tutor';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushAsync(45);
    root.querySelector<HTMLButtonElement>('[data-ai-mic]')?.click();
    await flushAsync(35);
    expect(root.textContent).toContain('Chưa được cấp quyền micro');
  }, 15000);
});
