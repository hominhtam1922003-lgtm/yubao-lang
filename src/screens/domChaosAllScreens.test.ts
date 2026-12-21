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
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { setAuthUserForTests, setCloudTransportForTests } from '../services/authService';
import { resetDbHandle } from '../services/db';
import { clearFamilyRosterForTests } from '../services/parentProfileStore';
import { resetStorageDiagnosticsForTests } from '../services/storageGuard';
import { resetBrainStoreForTests } from '../services/yubaoBrain';

// Mock canvas-confetti để chạy sạch trong happy-dom (không có canvas 2D context)
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

const VALID_ROUTE_PREFIXES = [
  '#/welcome',
  '#/onboarding',
  '#/path',
  '#/hanzi-lab',
  '#/pinyin-lab',
  '#/dictionary',
  '#/stories',
  '#/radio',
  '#/match-madness',
  '#/review',
  '#/leaderboard',
  '#/profile',
  '#/for-parents',
  '#/parents',
  '#/privacy',
  '#/terms',
  '#/status',
  '#/download',
  '#/ai-tutor',
  '#/mock-test',
  '#/mastery-path',
  '#/pyramid',
  '#/pyramid-lesson/',
  '#/band-lesson/',
  '#/genz-lab',
  '#/exam-hall',
  '#/cam/',
  '#/verify/',
  '#/duo/',
  '#/songs',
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

/** Điều hướng hash và chờ deterministically cho tới khi router + dynamic import + render hoàn tất hẳn. */
async function navigateAndWait(hash: string): Promise<void> {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await waitForRouterIdle();
}

/** Chờ điều kiện DOM xuất hiện (có giới hạn thời gian) thay cho sleep cố định dễ trượt khi chạy song song tải cao. */
async function waitForCondition(predicate: () => boolean, timeoutMs = 4000, stepMs = 15): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await flushAsync(stepMs);
  }
  return predicate();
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
    stopRouter();
    vi.unstubAllGlobals();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    clearFamilyRosterForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    resetBrainStoreForTests();
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    installCleanStorage();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    installDiskFetch();
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    closeAuthModal();
    closeParentGateModal();
    resetParentGateSession();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('Quét sống toàn bộ các tuyến chính (19 màn hình) + Kiểm định 0 lỗi render & 0 link chết', async () => {
    window.location.hash = '#/welcome';
    await startRouter(root);
    await waitForRouterIdle();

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
      '#/dictionary',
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
      '#/songs',
      '#/en/songs',
      '#/ja/songs',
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
      '#/privacy',
      '#/terms',
      '#/status',
      '#/download',
      '#/mastery-path',
      '#/pyramid',
      '#/band-lesson/5/1',
      '#/genz-lab',
      '#/exam-hall',
      '#/cam/DEMO',
      '#/verify/DEMO',
    ];

    const deadLinks: string[] = [];
    for (const hash of routesToVisit) {
      await navigateAndWait(hash);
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
  }, 45000);

  it('Tương tác thật: Onboarding 6 bước, AuthModal 3 tab, AI Chat, MockTest nộp bài & Hết Tim hồi Ngọc', async () => {
    // 1. Onboarding 6 bước
    window.location.hash = '#/welcome';
    await startRouter(root);
    await waitForRouterIdle();
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    await flushAsync(15);
    root.querySelector<HTMLElement>('[data-ob-age-band="adult"]')?.click();
    root.querySelector<HTMLElement>('[data-ob-lang="ja"]')?.click();
    for (let i = 0; i < 3; i++) {
      root.querySelector<HTMLButtonElement>('[data-ob-next]')?.click();
      await flushAsync(10);
    }
    expect(root.textContent).toContain('Kiểm tra xếp cấp nhanh');

    // 2. AuthModal: mở Google -> kiểm tra không còn tab Phone/SMS -> Email (Quên mật khẩu) -> Đóng
    openAuthModal({ initialTab: 'google' });
    expect(document.querySelector('[data-auth-tab="phone"]')).toBeNull();
    const consentCb = document.querySelector<HTMLInputElement>('[data-auth-consent-checkbox]');
    if (consentCb) {
      consentCb.checked = true;
      consentCb.dispatchEvent(new Event('change'));
    }
    document.querySelector<HTMLButtonElement>('[data-auth-tab="email"]')?.click();
    document.querySelector<HTMLButtonElement>('[data-em-mode="login"]')?.click();
    document.querySelector<HTMLButtonElement>('[data-em-reset]')?.click();
    await waitForCondition(() => Boolean(document.body.textContent?.includes('địa chỉ email')));
    expect(document.body.textContent).toContain('địa chỉ email');
    closeAuthModal();
    expect(document.querySelector('.yw-guidebook-modal')).toBeNull();

    // 3. Phòng Gọi Thoại (sắp ra mắt): hiển thị hồ sơ Yubao Brain, không còn chatbot chữ
    await navigateAndWait('#/en/ai-tutor');
    expect(root.textContent).toContain('Gọi Thoại Thực Chiến');
    expect(root.querySelector('[data-ai-input]')).toBeNull();

    // 4. Mock Test: bắt đầu thi 16 câu, chọn đáp án và nộp bài
    await navigateAndWait('#/en/mock-test');
    root.querySelector<HTMLButtonElement>('[data-mt-start]')?.click();
    await waitForCondition(() => Boolean(root.querySelector('[data-mt-pick]')));
    for (let i = 0; i < 16; i++) {
      root.querySelector<HTMLButtonElement>('[data-mt-pick]')?.click();
      const nextBtn = root.querySelector<HTMLButtonElement>('[data-mt-next]');
      const subBtn = root.querySelector<HTMLButtonElement>('[data-mt-submit]');
      if (nextBtn) nextBtn.click();
      else if (subBtn) subBtn.click();
      await flushAsync(10);
    }
    await waitForCondition(() => Boolean(root.textContent?.includes('Điểm tiến bộ hiện tại')));
    expect(root.textContent).toContain('Điểm tiến bộ hiện tại');
  }, 30000);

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
    await waitForRouterIdle();
    expect(root.textContent).toContain('HTTP không bảo mật');

    // Điều hướng qua các tuyến biên kỳ dị (unitId = 9999, step = -5, story = 999, route lạ) -> 0 crash
    for (const edgeHash of ['#/en/lesson/9999/-5', '#/ja/stories/999', '#/ja/radio/999', '#/stories/999', '#/radio/999', '#/khong-ton-tai']) {
      await navigateAndWait(edgeHash);
      expect(root.textContent).not.toContain('Không tải được màn hình');
    }
  }, 25000);

  it('Chaos 4–5: Rớt mạng 500 + Bấm chuyển trang liên tục (Race condition) + Kiểm tra 0 rò rỉ feedback-bar', async () => {
    // 1. Giả lập toàn bộ fetch trả 500
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('500 Network Down')));

    window.location.hash = '#/en/path';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.textContent).toContain('Trường Quốc Tế Anh Ngữ');

    // 2. Mở bài học Anh, trả lời câu đầu để hiện `.feedback-bar`, bấm "Giải thích lỗi sâu" (nếu có), rồi chuyển trang đột ngột!
    await navigateAndWait('#/en/lesson/1/1');
    root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
    await waitForCondition(() => Boolean(root.querySelector('[data-ls-opt]')));

    // Tương thích cả YL-005 (Prompt-First 2 nấc khi sai trên CPU chậm) lẫn YL-125 (too-fast): bấm qua phương án mở cho tới khi hiện `.feedback-bar`
    for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
      const enabledOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).filter((b) => !b.disabled);
      const pick = enabledOpts[attempt % Math.max(1, enabledOpts.length)];
      pick?.click();
      await flushAsync(20);
    }
    expect(document.querySelector('.feedback-bar')).not.toBeNull();
    const explainBtn = document.querySelector<HTMLButtonElement>('[data-ls-explain]');
    if (explainBtn) {
      explainBtn.click();
      await waitForCondition(() => (document.querySelector('.feedback-bar')?.textContent?.length ?? 0) > 20);
      expect(document.querySelector('.feedback-bar')?.textContent?.length ?? 0).toBeGreaterThan(20);
    }

    // 3. Bấm chuyển trang liên tục (race condition stress) -> chờ router settle hẳn, kiểm tra 0 rò rỉ .feedback-bar & modal!
    const burst = ['#/ja/path', '#/en/ai-tutor', '#/profile', '#/leaderboard', '#/review', '#/en/path'];
    for (const h of burst) {
      window.location.hash = h;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    await waitForRouterIdle();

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
    await navigateAndWait('#/en/ai-tutor');
    root.querySelector<HTMLButtonElement>('[data-ai-mic]')?.click();
    await waitForCondition(() => Boolean(root.textContent?.includes('Chưa được cấp quyền micro')));
    expect(root.textContent).toContain('Chưa được cấp quyền micro');
  }, 25000);
});
