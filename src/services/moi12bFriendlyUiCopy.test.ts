// @vitest-environment happy-dom
/**
 * Test DOM + cổng quét tĩnh cho phần UI của MỚI-12B (văn hành chính / thuật ngữ kỹ thuật — Tab B):
 * 1. Quét tĩnh 3 tệp UI (`ProfileScreen.ts`, `SignOutConfirmModal.ts`, `ParentGateModal.ts`, trừ comment):
 *    0 chuỗi hành chính/quy lỗi/kỹ thuật (`vui lòng`, `không hợp lệ`, `bị từ chối`, `524.288 ký tự`, `UTF-8`,
 *    `kẹp biên`, `mã kiểm tra toàn vẹn`, `Firestore Rules`, `Firebase Console`, `reCAPTCHA`, `mốc xóa chống hồi sinh`, `IRT về dải mặc định`).
 * 2. Ca gieo lỗi thử răng: nếu gieo lại "Vui lòng thử lại" hoặc "524.288 ký tự" -> cổng quét báo FAIL.
 * 3. DOM thật trên cả 3 màn hình/modal (`ParentGateModal`, `SignOutConfirmModal`, `ProfileScreen`):
 *    xác nhận thông báo hiển thị đời thường, rõ bước tiếp theo, giữ nguyên đầy đủ điều kiện & luồng hoạt động.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeParentGateModal,
  openParentGateModal,
  resetParentGateSession,
} from '../components/ParentGateModal';
import { closeSignOutConfirmModal, openSignOutConfirmModal } from '../components/SignOutConfirmModal';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

const FORBIDDEN_UI_COPY_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'vui lòng', re: /vui lòng/i },
  { label: 'không hợp lệ', re: /không hợp lệ/i },
  { label: 'bị từ chối', re: /bị từ chối/i },
  { label: '524.288 ký tự', re: /524\.288\s*ký tự/i },
  { label: 'UTF-8', re: /\bUTF-8\b/i },
  { label: 'kẹp biên', re: /kẹp biên/i },
  { label: 'mã kiểm tra toàn vẹn', re: /mã kiểm tra toàn vẹn/i },
  { label: 'Firestore Rules', re: /Firestore Rules/i },
  { label: 'Firebase Console', re: /Firebase Console/i },
  { label: 'reCAPTCHA', re: /reCAPTCHA/i },
  { label: 'mốc xóa chống hồi sinh', re: /mốc xóa chống hồi sinh/i },
  { label: 'IRT về dải mặc định', re: /IRT về dải mặc định/i },
  { label: 'điều kiện trạng thái', re: /điều kiện trạng thái/i },
];

function stripTsComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function scanUiCopyViolations(src: string): string[] {
  const codeOnly = stripTsComments(src);
  const hits: string[] = [];
  for (const rule of FORBIDDEN_UI_COPY_PATTERNS) {
    if (rule.re.test(codeOnly)) hits.push(rule.label);
  }
  return hits;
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

describe('MỚI-12B (phần UI Tab B): Xoá văn hành chính & thuật ngữ kỹ thuật trên ProfileScreen, SignOutConfirmModal, ParentGateModal', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    closeParentGateModal();
    closeSignOutConfirmModal();
    resetParentGateSession();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    closeParentGateModal();
    closeSignOutConfirmModal();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Quét tĩnh 3 tệp UI: 0 cụm hành chính/kỹ thuật + ca gieo lỗi thử răng cổng', () => {
    const uiFiles = [
      'src/screens/ProfileScreen.ts',
      'src/components/SignOutConfirmModal.ts',
      'src/components/ParentGateModal.ts',
    ];
    for (const rel of uiFiles) {
      const src = fs.readFileSync(path.resolve(REPO_ROOT, rel), 'utf8');
      expect(scanUiCopyViolations(src), `${rel} still contains bureaucratic/technical copy`).toEqual([]);
    }

    // Thử răng cổng với chuỗi gieo lỗi
    expect(scanUiCopyViolations(`const msg = 'Vui lòng thử lại sau — 524.288 ký tự bị từ chối';`)).toEqual([
      'vui lòng',
      'bị từ chối',
      '524.288 ký tự',
    ]);
  });

  it('2. DOM thật ParentGateModal & SignOutConfirmModal: thông báo thân thiện đời thường, giữ nguyên hành vi', async () => {
    // ParentGateModal: mô tả & lỗi nhập sai thân thiện
    openParentGateModal({
      actionLabelVi: 'đổi cài đặt nhóm tuổi',
      challengeSeed: 0,
      onPass: vi.fn(),
    });
    const pgModal = document.querySelector<HTMLElement>('[data-parent-gate-modal="1"]');
    expect(pgModal).not.toBeNull();
    expect(pgModal?.textContent).toContain('phụ huynh giải giúp phép tính nhỏ');
    expect(pgModal?.textContent?.toLowerCase()).not.toContain('vui lòng');

    const input = pgModal!.querySelector<HTMLInputElement>('[data-pg-input]')!;
    input.value = '9999';
    pgModal!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const pgErr = document.querySelector<HTMLElement>('[data-pg-error]');
    expect(pgErr?.textContent).toContain('Đáp án chưa khớp');
    expect(pgErr?.textContent?.toLowerCase()).not.toContain('vui lòng');
    closeParentGateModal();

    // SignOutConfirmModal: nhánh lỗi mạng/đồng bộ hiện câu thân thiện 3 phần + giữ nguyên 3 nút thoát an toàn
    openSignOutConfirmModal({
      syncBeforeSignOut: async () => {
        throw new Error('network down');
      },
      performSignOut: async () => {},
    });
    document.querySelector<HTMLButtonElement>('[data-so-confirm]')!.click();
    await new Promise((r) => setTimeout(r, 30));

    const warn = document.querySelector<HTMLElement>('[data-so-unsynced-warn]');
    expect(warn).not.toBeNull();
    expect(warn?.textContent).toContain('Chưa kịp lưu bài học mới nhất lên mây');
    expect(warn?.textContent).toContain('còn nguyên trên máy');
    expect(warn?.textContent?.toLowerCase()).not.toContain('vui lòng');
    expect(document.querySelector('[data-so-export-json]')).not.toBeNull();
    expect(document.querySelector('[data-so-retry]')).not.toBeNull();
    expect(document.querySelector('[data-so-force]')).not.toBeNull();
  });

  it('3. DOM thật ProfileScreen: chọn tệp sao lưu quá 512 KB hiện câu thân thiện, không lộ "524.288 ký tự" hay "bị từ chối"', async () => {
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      const fileInput = root.querySelector<HTMLInputElement>('[data-pr-import]');
      expect(fileInput).not.toBeNull();
      const oversized = new File(['x'.repeat(600_000)], 'huge.json', { type: 'application/json' });
      Object.defineProperty(fileInput!, 'files', { value: [oversized], configurable: true });
      fileInput!.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));

      expect(root.textContent).toContain('tối đa 512 KB');
      expect(root.textContent).not.toContain('524.288');
      expect(root.textContent?.toLowerCase()).not.toContain('bị từ chối');
    } finally {
      cleanup();
    }
  });
});
