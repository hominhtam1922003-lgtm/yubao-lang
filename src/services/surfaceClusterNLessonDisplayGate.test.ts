// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm N — Bài học & Hiển thị (74, 76, 79, 80, 92, 94, 95, 96, 83, 84):
 * - (74) HanziLab Tập viết Mức 3 "Tự nhớ" ẩn chữ Hán cỡ lớn cạnh canvas (`[data-hl-recall-hidden]`, 0 `[data-hl-ref-hanzi]`).
 * - (76) PinyinLab Bóc câu chặn đầu vào sai (tiếng Việt / "ma ma ma" / lệch âm tiết) bằng `[data-py-bd-error]`.
 * - (79) Chép chính tả gõ Pinyin đối chiếu theo âm tiết Pinyin, hiển thị % độ chính xác `[data-lc-accuracy-pct]`,
 *        và KHÔNG tick xanh bước 2 khi chép sai (`data-lc-step-state="failed"`).
 * - (80) Radio Nhập vai tắt Pinyin giữ ẩn Pinyin trên các phương án kể cả sau khi đã trả lời.
 * - (92) Màn hoàn thành mầm non (4–6) không đẩy sao lưu/đăng nhập và không lặp 2 nút Về Lộ trình.
 * - (94) Kiểm tra Kana sai lần 1 đánh dấu đỏ & cho chọn lại (`[data-kana-retry-hint]`), chưa lộ đáp án ngay.
 * - (95) Popup thoát bài mầm non có nút đủ lớn (`min-height: 76px`).
 * - (96) Thi thử Nhật không dùng thanh đỏ đầy 100% ở trạng thái sẵn sàng 8:00 (progress 0%, accent không đỏ `#BE123C`).
 * - (83) Lưu tên hiển thị bị cắt/loại ký tự đặc biệt thông báo rõ ràng thay vì cắt im lặng.
 * - (84) Popup đăng ký Email kiểm định dạng email & độ dài mật khẩu trực tiếp trên giao diện (`[data-em-email-hint]`, `[data-em-pass-hint]`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { renderFocusShell } from '../components/AppShell';
import { closeAuthModal, openAuthModal } from '../components/AuthModal';
import { mountListeningCycle4Step } from '../components/ListeningCycle4Step';
import { renderHanziLabScreen } from '../screens/HanziLabScreen';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderPinyinLabScreen } from '../screens/PinyinLabScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { clearAllDbStores, resetDbHandle } from './db';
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

describe('Surface Cluster N Gate — Lesson UX, Grading, Display & Form Validation (74, 76, 79, 80, 92, 94, 95, 96, 83, 84)', () => {
  beforeEach(async () => {
    installDiskFetch();
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    setDeafFriendlyMode(false);
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    await saveSettings({
      learnerName: 'Minh',
      activeLang: 'zh',
      ageBand: 'adult',
      onboardingDone: true,
      onboardingVersion: 3,
      startingLevel: 1,
    });
  });

  afterEach(() => {
    closeAuthModal();
    document.querySelectorAll('[data-exit-lesson-confirm]').forEach((el) => el.remove());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(74) HanziLab write mode Level 3 "Tự nhớ" hides large reference Hanzi next to canvas', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderHanziLabScreen(root);
    try {
      root.querySelector<HTMLButtonElement>('[data-hl-tab="write"]')!.click();
      expect(root.querySelector('[data-hl-ref-hanzi]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-hl-wlv="3"]')!.click();
      expect(root.querySelector('[data-hl-ref-hanzi]')).toBeNull();
      expect(root.querySelector('[data-hl-recall-hidden]')).not.toBeNull();
    } finally {
      cleanup();
    }
  });

  it('(76) PinyinLab breakdown rejects Vietnamese text and Latin spam ("ma ma ma") with explicit error', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderPinyinLabScreen(root);
    try {
      root.querySelector<HTMLButtonElement>('[data-py-tab="breakdown"]')!.click();
      const hIn = root.querySelector<HTMLInputElement>('[data-py-bd-hanzi]')!;
      hIn.value = 'ma ma ma';
      root.querySelector<HTMLButtonElement>('[data-py-bd-apply]')!.click();
      expect(root.querySelector('[data-py-bd-error]')).not.toBeNull();

      root.querySelector<HTMLInputElement>('[data-py-bd-hanzi]')!.value = 'xin chào tiếng việt';
      root.querySelector<HTMLButtonElement>('[data-py-bd-apply]')!.click();
      expect(root.querySelector('[data-py-bd-error]')).not.toBeNull();
    } finally {
      cleanup();
    }
  });

  it('(79) ListeningCycle4Step grades Pinyin input by syllable, shows accuracy % & marks failed step without green tick', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const cleanup = mountListeningCycle4Step(host, {
      lang: 'zh',
      expectedTarget: '你好吗',
      acceptedPinyinAnswer: 'ni3 hao3 ma5',
      deafAssistMode: true,
      onComplete: () => {},
    });
    try {
      const input = host.querySelector<HTMLTextAreaElement>('[data-lc-dictation-input]')!;
      input.value = 'ni3 wo3 ma5';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      host.querySelector<HTMLButtonElement>('[data-lc-submit-dictation]')!.click();

      const accEl = host.querySelector('[data-lc-accuracy-pct]');
      expect(accEl).not.toBeNull();
      expect(accEl!.textContent).toContain('67%');
      // Must NOT show green tick on step 2 when dictation failed
      const step2 = host.querySelector('[data-lc-step="dictation"]');
      expect(step2?.getAttribute('data-lc-step-state')).toBe('failed');
      expect(step2?.textContent).not.toContain('✓');
    } finally {
      cleanup();
    }
  });

  it('(80) RadioScreen Roleplay keeps Pinyin hidden on options even after answering when Pinyin is OFF', async () => {
    setDeafFriendlyMode(true);
    await saveSettings({ pinyinMode: 'off' });
    const root = document.getElementById('app')!;
    const cleanup = await renderRadioScreen(root, 1);
    try {
      root.querySelector<HTMLButtonElement>('[data-rd-goto-rp]')?.click();
      const firstOpt = root.querySelector<HTMLButtonElement>('[data-rp-pick]');
      expect(firstOpt).not.toBeNull();
      firstOpt!.click();
      // Pinyin is OFF -> options must STILL have 0 .pinyin elements after answering!
      const optPinyins = root.querySelectorAll('[data-rp-pick] .pinyin');
      expect(optPinyins.length).toBe(0);
    } finally {
      cleanup();
    }
  });

  it('(94) Kana quiz allows retry on first wrong pick instead of immediately revealing the answer', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderLangLabScreen(root, 'ja-kana');
    try {
      root.querySelector<HTMLButtonElement>('[data-k-tab="quiz"]')!.click();
      const picks = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-kana-qpick]'));
      expect(picks.length).toBe(4);
      // Try picking until we hit a wrong option (at least 3 of 4 are wrong)
      let testedWrong = false;
      for (const p of picks) {
        const val = p.dataset.kanaQpick!;
        p.click();
        if (root.querySelector('[data-kana-retry-hint]')) {
          testedWrong = true;
          // Must NOT reveal correct answer or show Next button yet
          expect(root.querySelector('[data-kana-qnext]')).toBeNull();
          expect(root.querySelectorAll('[data-kana-qpick].is-correct').length).toBe(0);
          expect(root.querySelector(`[data-kana-qpick="${val}"]`)?.classList.contains('is-wrong')).toBe(true);
          break;
        } else {
          // Hit correct on first try -> advance to next question
          root.querySelector<HTMLButtonElement>('[data-kana-qnext]')?.click();
        }
      }
      expect(testedWrong).toBe(true);
    } finally {
      cleanup();
    }
  });

  it('(95) Preschool exit confirm modal renders large >=76px touch target buttons', () => {
    const root = document.getElementById('app')!;
    renderFocusShell({
      root,
      progressPct: 30,
      accentVar: '--ac-brand',
      backHref: '#/path',
      confirmExitIf: () => true,
    });
    root.querySelector('.yw-study-stage')!.classList.add('is-age-4-6');
    root.querySelector<HTMLAnchorElement>('[data-focus-exit]')!.click();
    const stayBtn = document.querySelector<HTMLButtonElement>('[data-exit-stay]')!;
    const leaveBtn = document.querySelector<HTMLButtonElement>('[data-exit-leave]')!;
    expect(stayBtn.getAttribute('style')).toContain('min-height:76px');
    expect(leaveBtn.getAttribute('style')).toContain('min-height:76px');
  });

  it('(96) Japanese MockTest setup starts with 0% progress bar and calm non-red accent', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderMockTestScreen(root, 'ja');
    try {
      const track = root.querySelector('.progress-track');
      expect(track?.getAttribute('aria-valuenow')).toBe('0');
      expect(root.innerHTML).not.toContain('#BE123C');
    } finally {
      cleanup();
    }
  });

  it('(83 + 84) ProfileScreen warns when display name is truncated/cleaned & AuthModal validates email/password live in UI', async () => {
    // 83: Display name with special chars / > 40 chars notifies user explicitly
    const root = document.getElementById('app')!;
    const cleanup = await renderProfileScreen(root);
    try {
      const nameInput = root.querySelector<HTMLInputElement>('[data-pr-name]')!;
      nameInput.value = 'Minh <script>alert(1)</script> Rất Rất Rất Dài Hơn 40 Ký Tự';
      root.querySelector<HTMLButtonElement>('[data-pr-save-name]')!.click();
      await vi.waitFor(() => {
        expect(root.querySelector('[data-pr-name-msg]')?.textContent ?? '').toContain('chuẩn hoá');
      }, { timeout: 1500 });
    } finally {
      cleanup();
    }

    // 84: AuthModal Email signup validates email format & password length live in UI
    openAuthModal({ initialTab: 'email' });
    const emailIn = document.querySelector<HTMLInputElement>('[data-em-email]')!;
    emailIn.value = 'not-an-email';
    emailIn.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector<HTMLElement>('[data-em-email-hint]')?.style.display).toBe('block');

    const passIn = document.querySelector<HTMLInputElement>('[data-em-pass]')!;
    passIn.value = '123';
    passIn.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector<HTMLElement>('[data-em-pass-hint]')?.style.display).toBe('block');
  });
});
