// @vitest-environment happy-dom
/**
 * Bộ kiểm định Đợt 22 — Đóng gói Windows EXE (Tauri 2) + Android APK (Capacitor) + CI Phát hành:
 * 1. Nhận diện runtime (`windows-tauri`, `android-capacitor`, `web`) & không chặn Android WebView (`; wv)`).
 * 2. Tải lười MP3 từ `https://yubao.online/audio/...` ở bản gốc trong khi web giữ đường dẫn gốc và lõi `.ybc`/nét Hán chạy offline.
 * 3. Đăng nhập Google gốc: Tauri mở trình duyệt + deep link `yubao://auth/callback` (khoá nonce CSRF `state`);
 *    Android gọi Credential Manager `YubaoGoogleAuth`.
 * 4. Tự cập nhật Windows (`nativeUpdater`): hoãn khi đang trong bài học, chỉ hiện banner khi thoát bài.
 * 5. Trang tải `#/download` (link EXE/APK/SHA256SUMS + hướng dẫn SmartScreen `More info → Run anyway`, 0 emoji)
 *    & cầu nối `#/native-auth`.
 * 6. Đối soát cấu hình tĩnh `src-tauri/`, `android/`, `release-native.yml`, `.gitignore`, icon & phiên bản đồng bộ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppInstallCardHtml } from '../components/AppInstallPrompt';
import { renderDownloadAppScreen } from '../screens/DownloadAppScreen';
import {
  buildYubaoAuthCallbackDeepLink,
  renderNativeAuthBridgeScreen,
} from '../screens/NativeAuthBridgeScreen';
import { audioService } from './audioPlayer';
import {
  setGoogleAuthDriverForTests,
  signInWithGoogle,
  type AuthUserView,
} from './authService';
import {
  ANDROID_APK_DOWNLOAD_URL,
  SHA256SUMS_DOWNLOAD_URL,
  WINDOWS_EXE_DOWNLOAD_URL,
  parseNativeAuthCallbackUrl,
  setAndroidGoogleAuthDriverForTests,
  setNativeRuntimeOverrideForTests,
  setTauriGoogleOAuthDriverForTests,
} from './nativeShell';
import {
  compareSemver,
  getDeferredNativeUpdateForTests,
  isInActiveLessonRoute,
  resetNativeUpdaterForTests,
  showNativeUpdateBanner,
} from './nativeUpdater';
import { detectInAppBrowser } from './platformEnv';

const ROOT = path.resolve(__dirname, '../..');

describe('Đợt 22: Đóng gói Windows EXE (Tauri 2) + Android APK (Capacitor 7) & CI Phát hành', () => {
  beforeEach(() => {
    setNativeRuntimeOverrideForTests(null);
    setAndroidGoogleAuthDriverForTests(null);
    setTauriGoogleOAuthDriverForTests(null);
    setGoogleAuthDriverForTests(null);
    resetNativeUpdaterForTests();
    document.body.innerHTML = '';
    window.location.hash = '#/path';
  });

  afterEach(() => {
    setNativeRuntimeOverrideForTests(null);
    setAndroidGoogleAuthDriverForTests(null);
    setTauriGoogleOAuthDriverForTests(null);
    setGoogleAuthDriverForTests(null);
    resetNativeUpdaterForTests();
    vi.restoreAllMocks();
  });

  it('1) Runtime Detection & WebView Guard: nhận diện đúng 3 nền tảng, không chặn Android Capacitor WebView', () => {
    // WebView bên thứ 3 trên trình duyệt thường vẫn bị cảnh báo (chuẩn UA Android `; wv)`)
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 Chrome/124.0')).toEqual({
      isInApp: true,
      appName: 'WebView',
    });

    // Nhưng khi chạy bên trong app Capacitor Android của chính Yubao -> không bao giờ bị chặn In-App!
    setNativeRuntimeOverrideForTests('android-capacitor');
    expect(detectInAppBrowser()).toEqual({ isInApp: false, appName: null });

    // Card trạng thái AppInstallPrompt hiển thị đúng trạng thái native
    const androidCard = document.createElement('div');
    androidCard.innerHTML = renderAppInstallCardHtml();
    expect(androidCard.textContent).toContain('Ứng dụng Android (.apk)');

    setNativeRuntimeOverrideForTests('windows-tauri');
    const winCard = document.createElement('div');
    winCard.innerHTML = renderAppInstallCardHtml();
    expect(winCard.textContent).toContain('Ứng dụng Windows (.exe)');
  });

  it('2) Hybrid Lazy Audio: bản EXE/APK tải lười MP3 từ https://yubao.online, còn lõi offline & bản Web giữ nguyên', () => {
    setNativeRuntimeOverrideForTests('web');
    expect(audioService.resolveUrl('audio/en/hello.mp3')).not.toMatch(/^https:\/\//);

    setNativeRuntimeOverrideForTests('android-capacitor');
    expect(audioService.resolveUrl('audio/en/hello.mp3')).toBe('https://yubao.online/audio/en/hello.mp3');
    // Nội dung lõi .ybc & nét chữ .json vẫn trỏ vào gói nội bộ trên máy (offline)
    expect(audioService.resolveUrl('content/stage-1/words.ybc')).not.toMatch(/^https:\/\//);
    expect(audioService.resolveUrl('strokes/你.json')).not.toMatch(/^https:\/\//);
  });

  it('3) Google Sign-In Native: Tauri deep-link yubao:// + CSRF state guard & Android Credential Manager', async () => {
    const mockUser: AuthUserView = {
      uid: 'uid-native-1',
      displayName: 'Yubao Native',
      email: 'native@yubao.online',
      phoneNumber: null,
      photoURL: null,
      provider: 'google',
    };

    const credSpy = vi.fn(async () => ({ user: mockUser }));
    setGoogleAuthDriverForTests({
      signInWithPopup: vi.fn(),
      signInWithRedirect: vi.fn(),
      getRedirectResult: vi.fn(async () => null),
      signInWithCredential: credSpy,
    });

    // Tauri Windows: deep link khớp state -> thành công
    setNativeRuntimeOverrideForTests('windows-tauri');
    setTauriGoogleOAuthDriverForTests(async (state) =>
      buildYubaoAuthCallbackDeepLink({ state, idToken: 'fake-google-id-token' }),
    );
    const tauriRes = await signInWithGoogle();
    expect(tauriRes.ok).toBe(true);
    expect(credSpy).toHaveBeenCalledWith({ idToken: 'fake-google-id-token', accessToken: undefined });

    // Tauri Windows: deep link giả mạo state -> từ chối
    setTauriGoogleOAuthDriverForTests(async () =>
      buildYubaoAuthCallbackDeepLink({ state: 'tampered_state_999999', idToken: 'evil-token' }),
    );
    const badRes = await signInWithGoogle();
    expect(badRes.ok).toBe(false);

    // Parse query & fragment callback
    const parsed = parseNativeAuthCallbackUrl('yubao://auth/callback#id_token=abc&state=xyz');
    expect(parsed).toEqual({ idToken: 'abc', accessToken: undefined, state: 'xyz', error: undefined });

    // Android Capacitor: Credential Manager -> Firebase Credential
    credSpy.mockClear();
    setNativeRuntimeOverrideForTests('android-capacitor');
    setAndroidGoogleAuthDriverForTests(async () => 'android-cred-id-token');
    const androidRes = await signInWithGoogle();
    expect(androidRes.ok).toBe(true);
    expect(credSpy).toHaveBeenCalledWith({ idToken: 'android-cred-id-token' });
  });

  it('4) Tauri Auto-Updater: không ép tải lại giữa bài học, chỉ hiện banner khi thoát ra ngoài', () => {
    expect(compareSemver('1.1.0', '1.0.0')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(isInActiveLessonRoute('#/duo/unit/1/1')).toBe(true);
    expect(isInActiveLessonRoute('#/en/lesson/1/1?autostart=1')).toBe(true);
    expect(isInActiveLessonRoute('#/path')).toBe(false);

    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const whileInLesson = showNativeUpdateBanner({ version: '1.2.0' });
    expect(whileInLesson).toBeNull();
    expect(getDeferredNativeUpdateForTests()?.version).toBe('1.2.0');
    expect(document.querySelector('[data-native-update-banner]')).toBeNull();

    // Khi thoát bài về #/path -> tự hiện banner nhẹ, không ép reload
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    const banner = document.querySelector('[data-native-update-banner]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('v1.2.0');
  });

  it('5) DownloadAppScreen (#/download) & NativeAuthBridgeScreen (#/native-auth): đầy đủ link, SmartScreen & kiểm nonce', async () => {
    const dlHost = document.createElement('div');
    await renderDownloadAppScreen(dlHost);
    const exeBtn = dlHost.querySelector<HTMLAnchorElement>('[data-dl-exe-btn]');
    const apkBtn = dlHost.querySelector<HTMLAnchorElement>('[data-dl-apk-btn]');
    const shaBtn = dlHost.querySelector<HTMLAnchorElement>('[data-dl-sha256-btn]');
    expect(exeBtn?.getAttribute('href')).toBe(WINDOWS_EXE_DOWNLOAD_URL);
    expect(apkBtn?.getAttribute('href')).toBe(ANDROID_APK_DOWNLOAD_URL);
    expect(shaBtn?.getAttribute('href')).toBe(SHA256SUMS_DOWNLOAD_URL);
    expect(dlHost.querySelector('[data-smartscreen-notice]')?.textContent).toContain('More info');
    expect(dlHost.querySelector('[data-smartscreen-notice]')?.textContent).toContain('Run anyway');
    expect(dlHost.innerHTML).not.toMatch(/[⚠📦📱💻✅]/);

    // Bridge từ chối state rỗng/yếu
    window.location.hash = '#/native-auth?platform=tauri&state=short';
    const badBridge = document.createElement('div');
    await renderNativeAuthBridgeScreen(badBridge);
    expect(badBridge.querySelector('[data-native-auth-invalid]')).not.toBeNull();

    // Bridge chấp nhận state hợp lệ >= 16 ký tự
    window.location.hash = '#/native-auth?platform=tauri&state=validStateToken_1234567890';
    const okBridge = document.createElement('div');
    await renderNativeAuthBridgeScreen(okBridge);
    expect(okBridge.querySelector('[data-native-auth-google]')).not.toBeNull();
  });

  it('6) Tauri 2 + Capacitor Android + CI Release Config: cấu hình chuẩn, 0 lộ key, đủ icon & version khớp 100%', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8')) as {
      version: string;
      identifier: string;
      plugins: { deep_link?: unknown; 'deep-link'?: { desktop?: { schemes?: string[] } } };
    };
    const cargoToml = fs.readFileSync(path.join(ROOT, 'src-tauri/Cargo.toml'), 'utf8');
    const tauriLib = fs.readFileSync(path.join(ROOT, 'src-tauri/src/lib.rs'), 'utf8');
    const buildGradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
    const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    const mainActivity = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/online/yubao/lang/MainActivity.java'), 'utf8');
    const googlePlugin = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/online/yubao/lang/YubaoGoogleAuthPlugin.java'), 'utf8');
    const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    const releaseYml = fs.readFileSync(path.join(ROOT, '.github/workflows/release-native.yml'), 'utf8');

    expect(tauriConf.version).toBe(pkg.version);
    expect(tauriConf.identifier).toBe('online.yubao.lang');
    expect(tauriConf.plugins['deep-link']?.desktop?.schemes).toContain('yubao');
    expect(cargoToml).toContain(`version = "${pkg.version}"`);
    expect(tauriLib).toContain('yubao://');

    expect(buildGradle).toContain('applicationId "online.yubao.lang"');
    expect(buildGradle).toContain(`versionName "${pkg.version}"`);
    expect(buildGradle).toContain('ANDROID_KEYSTORE_PATH');
    expect(manifest).toContain('android.permission.RECORD_AUDIO');
    expect(mainActivity).toContain('registerPlugin(YubaoGoogleAuthPlugin.class)');
    expect(mainActivity).toContain('RESOURCE_AUDIO_CAPTURE');
    expect(googlePlugin).toContain('CredentialManager');

    expect(fs.existsSync(path.join(ROOT, 'src-tauri/icons/icon.ico'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src-tauri/icons/128x128@2x.png'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png'))).toBe(true);

    expect(gitignore).toContain('*.keystore');
    expect(gitignore).toContain('dist-app/');
    expect(releaseYml).toContain('Yubao-Lang-Setup.exe');
    expect(releaseYml).toContain('Yubao-Lang.apk');
    expect(releaseYml).toContain('SHA256SUMS.txt');
    expect(releaseYml).not.toContain('android-actions/setup-android');
    expect(releaseYml).toContain('platforms;android-35');
    expect(releaseYml).toContain('build-tools;35.0.0');
    expect(releaseYml).toContain('always()');
    expect(releaseYml).toContain("needs.build-windows-exe.result == 'success' || needs.build-android-apk.result == 'success'");
    expect(releaseYml).toContain('if [ -f release-assets/yubao-android-apk/SHA256SUMS-android.txt ]');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const headersTxt = fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8');
    expect(indexHtml).toMatch(/media-src[^;]*https:\/\/yubao\.online/);
    expect(indexHtml).toMatch(/connect-src[^;]*https:\/\/yubao\.online/);
    expect(indexHtml).toMatch(/connect-src[^;]*https:\/\/api\.github\.com/);
    expect(indexHtml).toMatch(/connect-src[^;]*https:\/\/huggingface\.co/);
    expect(headersTxt).toContain('Access-Control-Allow-Origin: *');
  });
});
