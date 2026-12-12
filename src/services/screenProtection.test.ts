// @vitest-environment happy-dom
/**
 * Kiểm định chống chụp / quay màn hình đa nền tảng (`screenProtection.test.ts`):
 * 1. Android (.apk): MainActivity.java bật `WindowManager.LayoutParams.FLAG_SECURE`.
 * 2. Windows (.exe Tauri 2): lib.rs gọi `set_content_protected(true)`, tauri.conf.json bật `"contentProtected": true`,
 *    capabilities/default.json cấp quyền `core:window:allow-set-content-protected`.
 * 3. Web / PWA: `getScreenProtectionStatus` công bố trung thực giới hạn từng nền tảng (không hứa chặn tuyệt đối web);
 *    bắt PrintScreen / Ctrl+P / Ctrl+S (giữ quyền in ở chế độ Phiếu phụ huynh `data-allow-print="1"`);
 *    PrivacyScreen & DownloadAppScreen công khai rõ giới hạn từng nền tảng.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderDownloadAppScreen } from '../screens/DownloadAppScreen';
import { renderPrivacyScreen } from '../screens/PrivacyScreen';
import { setNativeRuntimeOverrideForTests } from './nativeShell';
import {
  getScreenProtectionStatus,
  initScreenProtection,
  resetScreenProtectionForTests,
} from './screenProtection';

const ROOT = path.resolve(__dirname, '../..');

describe('Bảo vệ chống chụp / quay màn hình đa nền tảng (Android / Windows / Web)', () => {
  beforeEach(() => {
    setNativeRuntimeOverrideForTests(null);
    resetScreenProtectionForTests();
    document.body.innerHTML = '';
    delete document.body.dataset.allowPrint;
  });

  afterEach(() => {
    resetScreenProtectionForTests();
    setNativeRuntimeOverrideForTests(null);
    delete document.body.dataset.allowPrint;
  });

  it('1) Android APK & Windows Desktop EXE: khóa cứng cờ bảo vệ tầng hệ điều hành trong mã nguồn gốc', () => {
    const mainActivity = fs.readFileSync(
      path.join(ROOT, 'android/app/src/main/java/online/yubao/lang/MainActivity.java'),
      'utf8',
    );
    expect(mainActivity).toContain('WindowManager.LayoutParams.FLAG_SECURE');
    expect(mainActivity).toContain('getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE)');

    const tauriLib = fs.readFileSync(path.join(ROOT, 'src-tauri/src/lib.rs'), 'utf8');
    const tauriConf = fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8');
    const tauriCap = fs.readFileSync(path.join(ROOT, 'src-tauri/capabilities/default.json'), 'utf8');
    expect(tauriLib).toContain('set_content_protected(true)');
    expect(tauriConf).toContain('"contentProtected": true');
    expect(tauriCap).toContain('core:window:allow-set-content-protected');
  });

  it('2) Báo cáo trạng thái & giới hạn trung thực theo từng nền tảng (không hứa chặn tuyệt đối trên Web)', () => {
    const androidStatus = getScreenProtectionStatus('android-capacitor');
    expect(androidStatus.blocksOsScreenshots).toBe(true);
    expect(androidStatus.blocksOsScreenRecording).toBe(true);
    expect(androidStatus.summaryVi).toContain('FLAG_SECURE');

    const winStatus = getScreenProtectionStatus('windows-tauri');
    expect(winStatus.blocksOsScreenshots).toBe(true);
    expect(winStatus.blocksOsScreenRecording).toBe(true);
    expect(winStatus.summaryVi).toContain('SetWindowDisplayAffinity');

    const webStatus = getScreenProtectionStatus('web');
    expect(webStatus.blocksOsScreenshots).toBe(false);
    expect(webStatus.blocksOsScreenRecording).toBe(false);
    expect(webStatus.limitationsVi.join(' ')).toContain('KHÔNG thể ngăn hoàn toàn');
  });

  it('3) Runtime Web: bắt PrintScreen che màn tạm, chặn Ctrl+P mặc định và giữ quyền in ở Phiếu phụ huynh', () => {
    initScreenProtection();
    expect(document.documentElement.classList.contains('yb-screen-protected')).toBe(true);
    expect(document.documentElement.dataset.screenProtection).toBe('browser-best-effort');

    const prtEv = new KeyboardEvent('keydown', { key: 'PrintScreen', code: 'PrintScreen', bubbles: true, cancelable: true });
    window.dispatchEvent(prtEv);
    const veil = document.querySelector('[data-screen-protection-veil]');
    expect(veil).not.toBeNull();
    expect(veil?.textContent).toContain('PrintScreen');

    resetScreenProtectionForTests();
    initScreenProtection();

    const printBlocked = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(printBlocked);
    expect(printBlocked.defaultPrevented).toBe(true);
    expect(document.querySelector('[data-screen-protection-veil]')).not.toBeNull();

    // Khi mở Phiếu bài tập phụ huynh (`data-allow-print="1"`) -> không chặn Ctrl+P
    resetScreenProtectionForTests();
    initScreenProtection();
    document.body.dataset.allowPrint = '1';
    const printAllowed = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(printAllowed);
    expect(printAllowed.defaultPrevented).toBe(false);
  });

  it('4) PrivacyScreen (#/privacy), DownloadAppScreen (#/download) & static privacy HTML ghi rõ giới hạn từng nền tảng', async () => {
    const pRoot = document.createElement('div');
    await renderPrivacyScreen(pRoot);
    const pText = pRoot.textContent || '';
    expect(pText).toContain('FLAG_SECURE');
    expect(pText).toContain('SetWindowDisplayAffinity');
    expect(pText).toContain('không thể ngăn hoàn toàn');

    const dRoot = document.createElement('div');
    await renderDownloadAppScreen(dRoot);
    const dText = dRoot.textContent || '';
    expect(dText).toContain('FLAG_SECURE');
    expect(dText).toContain('SetWindowDisplayAffinity');
    expect(dText).toContain('không thể ngăn hoàn toàn');

    const staticPrivacy = fs.readFileSync(path.join(ROOT, 'public/privacy/index.html'), 'utf8');
    expect(staticPrivacy).toContain('FLAG_SECURE');
    expect(staticPrivacy).toContain('SetWindowDisplayAffinity');
    expect(staticPrivacy).toContain('không thể ngăn hoàn toàn');
  });
});
