// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm F — HIỂN THỊ & PHIẾU ÔN (4 lỗi bề mặt từ Sổ lỗi Gaia 10/12):
 * F1. Chế độ tối (`data-theme="dark"`): 0 thẻ chọn ngôn ngữ/tuổi, Bài 0.1 hay thẻ phụ huynh dùng nền trắng/pastel cứng gây chữ trắng trên nền trắng.
 * F2. Nút "Vào Bài 1 ngay" lúc disabled (chưa chọn tuổi) dùng lớp `btn-soft` xám mờ thay vì `btn-comm` xanh sáng.
 * F3. Splash trong `index.html` dùng SVG nội tuyến (0 thẻ `<img>` tải mạng gây ô trắng trống) và có CSS tối riêng cho `html[data-theme='dark']`.
 * F4. Phiếu ôn phụ huynh:
 *     - Mặc định lọc tách 1 ngôn ngữ trên ParentAreaScreen (không trộn 3 ngôn ngữ), và khi chọn "Tất cả" thì gom thành các mục ngôn ngữ riêng biệt.
 *     - `openPrintableWorksheetWindow` mở `window.open(blobUrl, '_blank')` + gán `win.opener = null` thay vì `'noopener,noreferrer'` (để không trả `null` và báo sai "bị chặn popup").
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { recordLangMistake } from './langProgressStore';
import { recordMistake } from './mistakeBank';
import {
  buildParentHomeWorksheet,
  openPrintableWorksheetWindow,
  renderPrintableWorksheetHtml,
} from './parentHomeWorksheet';
import { ensureFamilyRosterInitialized } from './parentProfileStore';
import { saveSettings } from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';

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

describe('Cụm F — Hiển thị chế độ tối, nút disabled, splash và phiếu ôn phụ huynh', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    await clearAllDbStores();
    document.documentElement.dataset.theme = 'dark';
    root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(root);
  });

  afterEach(() => {
    delete document.documentElement.dataset.theme;
    vi.restoreAllMocks();
  });

  it('F1 + F2: Onboarding ở chế độ tối không dùng nền pastel trắng cho thẻ chọn tuổi/ngôn ngữ, và nút "Vào Bài 1 ngay" khi disabled dùng btn-soft', async () => {
    const cleanup = await renderOnboardingScreen(root);
    try {
      const nextBtnBefore = root.querySelector<HTMLButtonElement>('[data-ob-next]');
      const startBtnBefore = root.querySelector<HTMLButtonElement>('[data-ob-start]');
      expect(nextBtnBefore?.disabled).toBe(true);
      expect(nextBtnBefore?.classList.contains('btn-comm')).toBe(false);
      expect(nextBtnBefore?.classList.contains('btn-soft')).toBe(true);
      expect(startBtnBefore?.disabled).toBe(true);

      // Chọn nhóm tuổi Người lớn -> nút chính Tiếp tục · Chọn trình độ sáng xanh btn-comm, thẻ chọn không dùng nền pastel sáng #ECFDF5/#EFF6FF
      root.querySelector<HTMLButtonElement>('[data-ob-age-band="adult"]')?.click();
      const nextBtnAfter = root.querySelector<HTMLButtonElement>('[data-ob-next]');
      const startBtnAfter = root.querySelector<HTMLButtonElement>('[data-ob-start]');
      expect(nextBtnAfter?.disabled).toBe(false);
      expect(nextBtnAfter?.classList.contains('btn-comm')).toBe(true);
      expect(startBtnAfter?.disabled).toBe(false);

      const selectedAgeCard = root.querySelector<HTMLElement>('[data-ob-age-band="adult"]');
      const selectedLangCard = root.querySelector<HTMLElement>('[data-ob-lang="zh"]');
      expect(selectedAgeCard?.getAttribute('style') ?? '').not.toMatch(/#ECFDF5|#EFF6FF|#FFF7ED|#FFF1F2/i);
      expect(selectedLangCard?.getAttribute('style') ?? '').not.toMatch(/#ECFDF5|#EFF6FF|#FFF7ED|#FFF1F2/i);
    } finally {
      cleanup();
    }
  });

  it('F1: Bài 0.1 ở chế độ tối dùng nền tối rgba (không đè --ac-brand-soft thành #F0FDFA/#EFF6FF/#FFF1F2)', async () => {
    const cleanup = await renderFoundationLessonScreen(root, 'en', 1);
    try {
      const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
      const softVar = stageEl?.style.getPropertyValue('--ac-brand-soft') ?? '';
      expect(softVar).not.toMatch(/#F0FDFA|#EFF6FF|#FFF1F2/i);
      expect(softVar).toContain('rgba(');
    } finally {
      cleanup();
    }
  });

  it('F3: index.html dùng SVG nội tuyến cho splash (0 ô trắng tải ảnh mạng) và nạp sẵn nền không khí sáng dịu ngay trước khi JS chạy', () => {
    const html = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    const splashChunk = html.slice(html.indexOf('data-app-splash'));
    expect(splashChunk).toContain('<svg');
    expect(splashChunk).not.toContain('<img');
    expect(html).toContain('yubao-lang-backdrop');
    expect(html).toContain("dataset.theme = 'light'");
  });

  it('F4: Phiếu ôn phụ huynh tách ngôn ngữ (mặc định 1 ngôn ngữ trên ParentArea, tách mục khi in "all") & không báo sai chặn popup', async () => {
    await saveSettings({ activeLang: 'zh', ageBand: '7-11', onboardingDone: true });
    await ensureFamilyRosterInitialized();
    recordMistake({ id: 'zh-f4-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
    recordLangMistake('en', {
      id: 'en-f4-1',
      unitId: 1,
      text: 'hello',
      phonetic: '/həˈloʊ/',
      meaningVi: 'xin chào (Anh)',
      example: { target: 'Hello!', vi: 'Xin chào!' },
    });
    recordLangMistake('ja', {
      id: 'ja-f4-1',
      unitId: 1,
      text: 'こんにちは',
      phonetic: 'konnichiwa',
      meaningVi: 'xin chào (Nhật)',
      example: { target: 'こんにちは！', vi: 'Xin chào!' },
    });

    // 1) In chế độ all -> HTML tự gom thành 3 khu vực ngôn ngữ riêng biệt thay vì trộn lẫn
    const wsAll = await buildParentHomeWorksheet({ lang: 'all' });
    const htmlAll = renderPrintableWorksheetHtml(wsAll);
    expect(htmlAll).toContain('data-worksheet-lang-section="zh"');
    expect(htmlAll).toContain('data-worksheet-lang-section="en"');
    expect(htmlAll).toContain('data-worksheet-lang-section="ja"');

    // 2) openPrintableWorksheetWindow không truyền 'noopener,noreferrer' và gán opener = null -> trả true khi cửa sổ mở thật!
    const fakeWin = { closed: false, opener: window } as unknown as Window;
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWin);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cluster-f-ws');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const opened = openPrintableWorksheetWindow(wsAll);
    expect(opened).toBe(true);
    expect(openSpy).toHaveBeenCalledWith('blob:cluster-f-ws', '_blank');
    expect((fakeWin as unknown as { opener: unknown }).opener).toBeNull();

    // 3) ParentAreaScreen mặc định lọc 1 ngôn ngữ (zh) thay vì trộn 3 ngôn ngữ vào 1 phiếu
    const cleanup = await renderParentAreaScreen(root);
    try {
      const expectedAns = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
      const gateInput = root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
      gateInput.value = expectedAns;
      root.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
      await new Promise((r) => setTimeout(r, 60));

      const wsBox = root.querySelector<HTMLElement>('[data-pa-worksheet-box]');
      expect(wsBox?.dataset.worksheetLang).toBe('zh');
      expect(wsBox?.dataset.worksheetCount).toBe('1');
      expect(root.querySelector('[data-pa-worksheet-preview]')?.textContent).toContain('你好');
      expect(root.querySelector('[data-pa-worksheet-preview]')?.textContent).not.toContain('hello');
    } finally {
      cleanup();
    }
  });
});
