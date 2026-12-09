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
import { mapFirebaseError } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { validateAndSanitizeBackup } from './securityGuard';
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
  { label: 'reCAPTCHA', re: /\breCAPTCHA\b/ },
  { label: 'mốc xóa chống hồi sinh', re: /mốc xóa chống hồi sinh/i },
  { label: 'IRT về dải mặc định', re: /IRT về dải mặc định/i },
  { label: 'điều kiện trạng thái', re: /điều kiện trạng thái/i },
  { label: 'gói Blaze', re: /gói Blaze/i },
  { label: 'Authorized domains', re: /Authorized domains/i },
  { label: 'Prototype Pollution', re: /Prototype Pollution/i },
  { label: 'thao tác hơi nhanh', re: /thao tác hơi nhanh/i },
  { label: 'không còn hiệu lực', re: /không còn hiệu lực/i },
  { label: 'trường lạ/thiếu', re: /trường lạ\/thiếu/i },
];

/** Các cụm cấm cho tầng dịch vụ (ngoại trừ 3 cụm `mã kiểm tra toàn vẹn` đang được Block K assert trực tiếp trong `securityGuard.ts`). */
const FORBIDDEN_SERVICE_COPY_PATTERNS = FORBIDDEN_UI_COPY_PATTERNS.filter(
  (r) => r.label !== 'mã kiểm tra toàn vẹn',
);

function scanServiceCopyViolations(src: string): string[] {
  // Bỏ comment và các chuỗi lỗi tiếng Anh nội bộ (chỉ dùng cho log chẩn đoán / withBoundedTimeout, không hiện lên UI)
  const codeOnly = stripTsComments(src)
    .replace(/new Error\('reCAPTCHA[^']*'\)/g, "new Error('')")
    .replace(/'reCAPTCHA render'/g, "''");
  const hits: string[] = [];
  for (const rule of FORBIDDEN_SERVICE_COPY_PATTERNS) {
    if (rule.re.test(codeOnly)) hits.push(rule.label);
  }
  return hits;
}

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

  it('4. MỚI-12B (tầng dịch vụ): quét tĩnh authService.ts & securityGuard.ts sạch văn hành chính/kỹ thuật', () => {
    for (const rel of ['src/services/authService.ts', 'src/services/securityGuard.ts']) {
      const src = fs.readFileSync(path.resolve(REPO_ROOT, rel), 'utf8');
      expect(scanServiceCopyViolations(src), `${rel} still contains bureaucratic/technical copy`).toEqual([]);
    }
    // Thử răng cổng dịch vụ với chuỗi gieo lỗi
    expect(scanServiceCopyViolations(`return 'Lỗi reCAPTCHA trên Firebase Console (gói Blaze)';`)).toEqual([
      'Firebase Console',
      'reCAPTCHA',
      'gói Blaze',
    ]);
  });

  it('5. MỚI-12B (tầng dịch vụ): mapFirebaseError & validateAndSanitizeBackup trả tiếng Việt đời thường, không lộ mã nội bộ', () => {
    const authCodes = [
      'permission-denied',
      'unauthenticated',
      'unavailable',
      'deadline-exceeded',
      'resource-exhausted',
      'invalid-argument',
      'failed-precondition',
      'aborted',
      'auth/invalid-verification-code',
      'auth/code-expired',
      'auth/too-many-requests',
      'auth/quota-exceeded',
      'auth/operation-not-allowed',
      'auth/billing-not-enabled',
      'auth/unauthorized-domain',
      'auth/captcha-check-failed',
      'auth/network-request-failed',
      'auth/internal-error',
      'auth/redirect-operation-pending',
      'auth/invalid-action-code',
      'auth/missing-password',
      'auth/user-disabled',
      'auth/requires-recent-login',
    ];
    for (const code of authCodes) {
      const msg = mapFirebaseError({ code });
      expect(scanServiceCopyViolations(msg), `mapFirebaseError(${code}) => "${msg}"`).toEqual([]);
      expect(msg.length).toBeGreaterThan(15);
    }

    // Nhánh default không lộ mã gốc (auth/weird-code) hay chuỗi tiếng Anh Firebase
    const fallbackMsg = mapFirebaseError({ code: 'auth/weird-code', message: 'Firebase: Error (auth/weird-code).' });
    expect(fallbackMsg).not.toContain('auth/weird-code');
    expect(fallbackMsg).not.toContain('Firebase:');
    expect(scanServiceCopyViolations(fallbackMsg)).toEqual([]);

    // Nhánh requested action is invalid trên di động giữ hướng dẫn Safari/Chrome nhưng bỏ "không hợp lệ" & "Vui lòng"
    const mobileErr = mapFirebaseError(new Error('The requested action is invalid.'));
    expect(mobileErr).toContain('Safari/Chrome');
    expect(scanServiceCopyViolations(mobileErr)).toEqual([]);

    // securityGuard: các nhánh lỗi đều trả tiếng Việt đời thường, giữ nguyên mã `code`
    const emptyRes = validateAndSanitizeBackup('', true);
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.code).toBe('empty');
    expect(scanServiceCopyViolations(emptyRes.error ?? '')).toEqual([]);

    const bigRes = validateAndSanitizeBackup('x'.repeat(600_000), true);
    expect(bigRes.ok).toBe(false);
    expect(bigRes.code).toBe('payload-too-large');
    expect(scanServiceCopyViolations(bigRes.error ?? '')).toEqual([]);

    const protoRes = validateAndSanitizeBackup('{"__proto__":{"polluted":true}}', true);
    expect(protoRes.ok).toBe(false);
    expect(protoRes.code).toBe('prototype-pollution');
    expect(scanServiceCopyViolations(protoRes.error ?? '')).toEqual([]);

    const futureRes = validateAndSanitizeBackup(JSON.stringify({ version: 99, progress: {}, settings: {} }), false);
    expect(futureRes.ok).toBe(false);
    expect(futureRes.code).toBe('schema-version-unsupported');
    expect(scanServiceCopyViolations(futureRes.error ?? '')).toEqual([]);
  });
});
