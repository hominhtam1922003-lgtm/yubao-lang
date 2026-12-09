// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho SPEC-YL-054 (Quyền Micro bị từ chối vĩnh viễn & hướng dẫn 5 nhánh OS):
 * 1. Đủ 5 nhánh hướng dẫn OS (`ios-safari`, `ios-pwa`, `android-chrome`, `desktop`, `in-app-webview`),
 *    iOS Safari chứa `aA` / `Cài đặt trang web` và KHÔNG chứa `"ổ khóa"`, tương thích 100% YL-052.
 * 2. `queryMicrophonePermissionState()` xử lý đủ 4 trạng thái (`granted`, `denied`, `prompt`, `unknown` khi thiếu API/ném lỗi).
 * 3. `renderMicPermissionRecoveryHtml()` hiển thị `[data-mic-permission-guide]` với nút `[data-mic-retry]` & `[data-skip-speak-snooze]`.
 * 4. `ProfileScreen` hiển thị chip `[data-pr-mic-perm="denied"]` kèm hướng dẫn `[data-pr-mic-guide]` theo OS.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  getMicPermissionRecoveryGuide,
  getRecorderErrorMessage,
  queryMicrophonePermissionState,
  renderMicPermissionRecoveryHtml,
} from './recorder';

const UA_IOS_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const UA_ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const UA_DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const UA_ZALO_IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo/24.04.01';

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

describe('SPEC-YL-054: Quyền Micro bị từ chối vĩnh viễn & hướng dẫn khôi phục theo 5 nhánh OS', () => {
  const origPerms = (navigator as Navigator & { permissions?: unknown }).permissions;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'permissions', { value: origPerms, configurable: true, writable: true });
    vi.restoreAllMocks();
  });

  it('1) Đủ 5 nhánh hướng dẫn OS & tuyệt đối không nhắc "ổ khóa" trên iOS Safari / iOS PWA', () => {
    const iosSafari = getMicPermissionRecoveryGuide({ userAgent: UA_IOS_SAFARI, isStandalonePwa: false });
    expect(iosSafari.osLabel).toBe('ios-safari');
    expect(iosSafari.stepsVi.join(' ')).toContain('aA');
    expect(iosSafari.stepsVi.join(' ')).toContain('Cài đặt trang web');
    expect(iosSafari.stepsVi.join(' ')).not.toContain('ổ khóa');

    const iosPwa = getMicPermissionRecoveryGuide({ userAgent: UA_IOS_SAFARI, isStandalonePwa: true });
    expect(iosPwa.osLabel).toBe('ios-pwa');
    expect(iosPwa.stepsVi.join(' ')).toContain('Cài đặt');
    expect(iosPwa.stepsVi.join(' ')).not.toContain('ổ khóa');

    const android = getMicPermissionRecoveryGuide({ userAgent: UA_ANDROID_CHROME });
    expect(android.osLabel).toBe('android-chrome');
    expect(android.stepsVi.join(' ')).toContain('Quyền');
    expect(android.stepsVi.join(' ')).toContain('Micro');

    const desktop = getMicPermissionRecoveryGuide({ userAgent: UA_DESKTOP_CHROME });
    expect(desktop.osLabel).toBe('desktop');

    const zalo = getMicPermissionRecoveryGuide({ userAgent: UA_ZALO_IOS });
    expect(zalo.osLabel).toBe('in-app-webview');
    const zaloErr = getRecorderErrorMessage('permission-denied', UA_ZALO_IOS);
    expect(zaloErr).toContain('Zalo');
    expect(zaloErr).not.toContain('ổ khóa');

    const iosErr = getRecorderErrorMessage('permission-denied', UA_IOS_SAFARI);
    expect(iosErr).toContain('aA');
    expect(iosErr).not.toContain('ổ khóa');
  });

  it('2) queryMicrophonePermissionState() xử lý đủ 4 trạng thái & không bao giờ crash trên trình duyệt thiếu API', async () => {
    expect(await queryMicrophonePermissionState({ permissionsApi: { query: async () => ({ state: 'granted' }) } })).toBe('granted');
    expect(await queryMicrophonePermissionState({ permissionsApi: { query: async () => ({ state: 'denied' }) } })).toBe('denied');
    expect(await queryMicrophonePermissionState({ permissionsApi: { query: async () => ({ state: 'prompt' }) } })).toBe('prompt');
    expect(await queryMicrophonePermissionState({ permissionsApi: null })).toBe('unknown');
    expect(
      await queryMicrophonePermissionState({
        permissionsApi: {
          query: async () => {
            throw new TypeError('microphone permission query unsupported');
          },
        },
      }),
    ).toBe('unknown');
  });

  it('3) Thẻ khôi phục [data-mic-permission-guide] & ProfileScreen [data-pr-mic-perm="denied"] hiển thị lối thoát rõ ràng', async () => {
    const html = renderMicPermissionRecoveryHtml(getMicPermissionRecoveryGuide({ userAgent: UA_IOS_SAFARI }));
    const box = document.createElement('div');
    box.innerHTML = html;
    expect(box.querySelector('[data-mic-permission-guide="ios-safari"]')).toBeTruthy();
    expect(box.querySelector('[data-mic-retry]')).toBeTruthy();
    expect(box.querySelector('[data-skip-speak-snooze]')).toBeTruthy();

    // ProfileScreen với quyền Micro bị denied -> hiện chip Đang bị chặn + hướng dẫn mở lại
    Object.defineProperty(navigator, 'permissions', {
      value: { query: async () => ({ state: 'denied' }) },
      configurable: true,
      writable: true,
    });
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderProfileScreen(root);
    const chip = root.querySelector<HTMLElement>('[data-pr-mic-perm="denied"]');
    expect(chip).toBeTruthy();
    expect(chip!.textContent).toContain('Đang bị chặn');
    expect(root.querySelector('[data-pr-mic-guide]')).toBeTruthy();
    cleanup();
  });
});
