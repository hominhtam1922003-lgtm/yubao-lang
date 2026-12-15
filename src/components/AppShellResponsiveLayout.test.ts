// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearAllDbStores } from '../services/db';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { renderAppShell } from './AppShell';

const ORIGINAL_INNER_WIDTH = window.innerWidth;

function setWindowWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
}

describe('AppShell Responsive Layout & Feature Grouping (Calm Studio v21)', () => {
  beforeEach(async () => {
    await clearAllDbStores();
    document.body.innerHTML = '';
    setWindowWidth(1920);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    setWindowWidth(ORIGINAL_INNER_WIDTH);
  });

  it('renders clean 4 primary sidebar hubs + profile footer chip across zh/en/ja', async () => {
    await saveSettings({ ageBand: 'adult' });
    const progress = await ensureProgress();
    const settings = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);

    for (const lang of ['zh', 'en', 'ja'] as const) {
      renderAppShell({ root, lang, progress, settings });
      const primaryLinks = Array.from(
        root.querySelectorAll<HTMLAnchorElement>('.ac-nav-scroll .ac-nav-item:not(.yc-nav-profile-mobile-only)'),
      );
      expect(primaryLinks.length).toBe(4);
      expect(root.querySelector('.yc-sidebar-user')?.getAttribute('href')).toBe('#/profile');
      expect(root.querySelector('.yc-status-strip')).not.toBeNull();
    }
  });

  it('removes mobile quick-tools strip and hides theory labs for 4-6 preschool profiles', async () => {
    const progress = await ensureProgress();
    await saveSettings({ ageBand: 'adult' });
    const adultSettings = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);

    renderAppShell({ root, lang: 'zh', progress, settings: adultSettings });
    expect(root.querySelector('[data-mobile-tools-strip]')).toBeNull();
    expect(root.querySelector('a[href="#/dictionary"]')).not.toBeNull();

    await saveSettings({ ageBand: '4-6' });
    const kidsSettings = await ensureSettings();
    renderAppShell({ root, lang: 'en', progress, settings: kidsSettings });
    expect(root.querySelector('a[href="#/en/phonics"]')).toBeNull();
    expect(root.querySelector('[data-rail-block="preschool-calm"]')).not.toBeNull();
  });

  it('defines 4-device responsive breakpoints (Phone, iPad Portrait Rail, iPad Landscape, Laptop, PC 2K) in app.css', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('@media (max-width: 719px)');
    expect(css).toContain('@media (min-width: 720px) and (max-width: 959px)');
    expect(css).toContain('@media (min-width: 960px) and (max-width: 1179px)');
    expect(css).toContain('@media (min-width: 1536px)');
    expect(css).toContain('.yc-song-theater');
    expect(css).toContain('.yc-dict-grid');
  });
});
