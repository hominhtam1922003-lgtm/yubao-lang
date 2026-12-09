// @vitest-environment happy-dom
/**
 * Bộ kiểm thử UI đóng gói Store (SPEC-DONG-GOI-STORE.md & SPEC-ANH-STORE.md — Tab B):
 * 1. Manifest PWABuilder/TWA chuẩn 10 trường + tách 3 mục icon (không gộp "any maskable") + theme/background đồng bộ.
 * 2. Icon PNG thật trên đĩa (`icon-512-maskable.png` 512×512 & `icon-180.png` 180×180) đúng PNG RGB 24-bit (colorType=2, 0 alpha).
 * 3. `index.html` có theme-color `#0F766E`, apple-touch-icon `180x180` và màn hình chờ khởi động `[data-app-splash]`.
 * 4. Trải nghiệm cài đặt app trên `AppShell` & `ProfileScreen`: bắt `beforeinstallprompt`, ẩn ở band 4–6, bấm Cài → chuyển trạng thái Đã cài, nhận diện Android TWA & Standalone PWA.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAppInstallState,
  renderAppInstallBannerHtml,
  renderAppInstallCardHtml,
  resetAppInstallStateForTests,
} from '../components/AppInstallPrompt';
import { renderAppShell } from '../components/AppShell';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';

const REPO_ROOT = process.cwd();

function readPngHeader(relPath: string): { width: number; height: number; bitDepth: number; colorType: number } {
  const buf = fs.readFileSync(path.resolve(REPO_ROOT, relPath));
  expect(buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
  };
}

function createMockInstallPromptEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const promptMock = vi.fn(async () => {});
  const ev = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  };
  ev.prompt = promptMock;
  ev.userChoice = Promise.resolve({ outcome, platform: 'web' });
  return { ev, promptMock };
}

describe('SPEC-DONG-GOI-STORE: Manifest, Icons, Splash & App Install UI (Tab B)', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllDbStores();
    resetAppInstallStateForTests();
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    resetAppInstallStateForTests();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. public/manifest.webmanifest & index.html đạt đủ chuẩn SPEC-DONG-GOI-STORE.md + có splash & icon RGB thật', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'public/manifest.webmanifest'), 'utf8'),
    ) as {
      id: string;
      scope: string;
      start_url: string;
      lang: string;
      dir: string;
      display: string;
      orientation: string;
      background_color: string;
      theme_color: string;
      categories: string[];
      prefer_related_applications: boolean;
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
    };

    expect(manifest.id).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.start_url).toBe('/');
    expect(manifest.lang).toBe('vi');
    expect(manifest.dir).toBe('ltr');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('portrait-primary');
    expect(manifest.background_color).toBe('#F6F5F0');
    expect(manifest.theme_color).toBe('#0F766E');
    expect(manifest.categories).toContain('education');
    expect(manifest.prefer_related_applications).toBe(false);

    // 3 mục icon tách biệt, tuyệt đối không gộp "any maskable"
    expect(manifest.icons).toHaveLength(3);
    expect(manifest.icons.some((i) => i.purpose === 'any maskable')).toBe(false);
    expect(manifest.icons.find((i) => i.sizes === '192x192')?.purpose).toBe('any');
    expect(manifest.icons.find((i) => i.src === 'icons/icon-512.png')?.purpose).toBe('any');
    expect(manifest.icons.find((i) => i.src === 'icons/icon-512-maskable.png')?.purpose).toBe('maskable');

    // Kiểm tra PNG thật trên đĩa: 512×512 maskable + 180×180 iOS (đều 24-bit RGB không alpha)
    const maskable = readPngHeader('public/icons/icon-512-maskable.png');
    expect(maskable).toEqual({ width: 512, height: 512, bitDepth: 8, colorType: 2 });
    const ios180 = readPngHeader('public/icons/icon-180.png');
    expect(ios180).toEqual({ width: 180, height: 180, bitDepth: 8, colorType: 2 });

    // Kiểm tra index.html: theme-color đồng bộ, apple-touch-icon 180x180, và màn hình chờ splash
    const html = fs.readFileSync(path.resolve(REPO_ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<meta name="theme-color" content="#0F766E" />');
    expect(html).toContain('sizes="180x180" href="%BASE_URL%icons/icon-180.png"');
    expect(html).toContain('data-app-splash');
  });

  it('2. AppShell & ProfileScreen bắt beforeinstallprompt, ẩn ở band 4-6, bấm Cài gọi prompt() và chuyển sang Đã cài đặt', async () => {
    const root = document.getElementById('app')!;
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

    // Mount AppShell cho người lớn trước khi có sự kiện install
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('[data-app-install-banner]')).toBeNull();

    // Trình duyệt phát beforeinstallprompt -> AppShell tự hiện banner lời mời cài
    const { ev, promptMock } = createMockInstallPromptEvent('accepted');
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(root.querySelector('[data-app-install-banner]')).not.toBeNull();

    // Band 4-6 không hiển thị lời mời cài đặt để tránh bé chạm lạc
    expect(renderAppInstallBannerHtml({ ageBand: '4-6' })).toBe('');

    // Bấm nút Cài ứng dụng trên AppShell -> gọi prompt() thật -> chuyển sang installed-pwa -> tự ẩn banner
    root.querySelector<HTMLButtonElement>('[data-install-app-btn]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(getAppInstallState()).toBe('installed-pwa');
    expect(root.querySelector('[data-app-install-banner]')).toBeNull();

    // Mở ProfileScreen -> hiện rõ trạng thái Đã cài đặt (Chế độ ứng dụng độc lập), không hiện nút cài thừa
    const cleanup = await renderProfileScreen(root);
    try {
      const card = root.querySelector('[data-pr-install-card]');
      expect(card).not.toBeNull();
      expect(card?.getAttribute('data-install-status')).toBe('installed-pwa');
      expect(card?.textContent).toContain('Đã cài đặt');
      expect(card?.querySelector('[data-install-app-btn]')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('3. Nhận diện đúng trạng thái Android TWA (Google Play), nút Để sau (dismiss) và hướng dẫn iOS Safari', async () => {
    // Trạng thái Android TWA từ Google Play
    const twaCardHtml = renderAppInstallCardHtml({ referrer: 'android-app://online.yubao.lang' });
    expect(twaCardHtml).toContain('data-install-status="installed-twa"');
    expect(twaCardHtml).toContain('Ứng dụng Android (Google Play)');
    expect(renderAppInstallBannerHtml({ referrer: 'android-app://online.yubao.lang' })).toBe('');

    // Hướng dẫn iOS Safari khi chưa cài Home Screen
    const iosCardHtml = renderAppInstallCardHtml({
      env: {
        isIos: true,
        isIosSafari: true,
        isStandalonePwa: false,
        isInAppBrowser: false,
        isIosSafariTab: true,
        supportsPersistApi: false,
      },
      referrer: '',
    });
    expect(iosCardHtml).toContain('data-install-status="ios-guide"');
    expect(iosCardHtml).toContain('Thêm vào Màn hình chính');

    // Nút Để sau ẩn banner và ghi nhớ trạng thái
    const root = document.getElementById('app')!;
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    const { ev } = createMockInstallPromptEvent('dismissed');
    window.dispatchEvent(ev);
    renderAppShell({ root, lang: 'en', progress, settings });
    expect(root.querySelector('[data-app-install-banner]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-install-dismiss-btn]')?.click();
    expect(root.querySelector('[data-app-install-banner]')).toBeNull();
    expect(renderAppInstallBannerHtml({ ageBand: 'adult' })).toBe('');
  });
});
