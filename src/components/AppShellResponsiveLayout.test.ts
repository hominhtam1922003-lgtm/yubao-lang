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

describe('AppShell Responsive Layout & Feature Grouping', () => {
  beforeEach(async () => {
    await clearAllDbStores();
    document.body.innerHTML = '';
    setWindowWidth(1920);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    setWindowWidth(ORIGINAL_INNER_WIDTH);
  });

  it('organizes sidebar navigation into 3 clear groups and preserves 2 rail blocks across zh/en/ja', async () => {
    await saveSettings({ ageBand: 'adult' });
    const progress = await ensureProgress();
    const settings = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);

    for (const lang of ['zh', 'en', 'ja'] as const) {
      renderAppShell({ root, lang, progress, settings });
      const groups = Array.from(root.querySelectorAll('.ac-nav-group')).map((el) =>
        el.getAttribute('data-nav-group'),
      );
      expect(groups).toEqual(['core', 'practice', 'personal']);
      const labels = Array.from(root.querySelectorAll('.ac-nav-group-label')).map((el) =>
        el.textContent?.trim(),
      );
      expect(labels).toEqual(['Học chính', 'Phòng luyện', 'Cá nhân']);
      expect(root.querySelectorAll('.ac-rail [data-rail-block]').length).toBe(2);
    }
  });

  it('populates mobile quick-tools strip with non-core tools for adult (without removed AI tab) and hides restricted items for 4-6', async () => {
    const progress = await ensureProgress();
    await saveSettings({ ageBand: 'adult' });
    const adultSettings = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);

    renderAppShell({ root, lang: 'zh', progress, settings: adultSettings });
    const adultHrefs = Array.from(root.querySelectorAll('[data-mobile-tools-strip] .ac-mobile-tool-pill')).map(
      (el) => el.getAttribute('href'),
    );
    expect(adultHrefs).toEqual(['#/hanzi-lab', '#/pinyin-lab', '#/stories', '#/radio', '#/songs']);

    await saveSettings({ ageBand: '4-6' });
    const kidsSettings = await ensureSettings();
    renderAppShell({ root, lang: 'zh', progress, settings: kidsSettings });
    const kidsHrefs = Array.from(root.querySelectorAll('[data-mobile-tools-strip] .ac-mobile-tool-pill')).map(
      (el) => el.getAttribute('href'),
    );
    expect(kidsHrefs).not.toContain('#/hanzi-lab');
    expect(kidsHrefs).not.toContain('#/pinyin-lab');
    expect(kidsHrefs).not.toContain('#/ai-tutor');
    expect(kidsHrefs).toEqual(['#/stories', '#/radio']);
  });

  it('keeps top status rail drawers compact/collapsed by default and expands smoothly on click across PC and Laptop', async () => {
    await saveSettings({ ageBand: 'adult' });
    const progress = await ensureProgress();
    const settings = await ensureSettings();
    const root = document.createElement('div');
    document.body.appendChild(root);

    setWindowWidth(1920);
    renderAppShell({ root, lang: 'zh', progress, settings });
    const pcToggle = root.querySelector<HTMLButtonElement>('[data-rail-toggle="progress"]')!;
    const pcBody = root.querySelector<HTMLElement>('[data-rail-drawer-body="progress"]')!;
    expect(pcToggle.getAttribute('aria-expanded')).toBe('false');
    expect(pcBody.classList.contains('is-collapsed')).toBe(true);

    pcToggle.click();
    expect(pcToggle.getAttribute('aria-expanded')).toBe('true');
    expect(pcBody.classList.contains('is-collapsed')).toBe(false);

    pcToggle.click();
    expect(pcToggle.getAttribute('aria-expanded')).toBe('false');
    expect(pcBody.classList.contains('is-collapsed')).toBe(true);

    setWindowWidth(1100);
    renderAppShell({ root, lang: 'zh', progress, settings });
    const laptopToggle = root.querySelector<HTMLButtonElement>('[data-rail-toggle="practice"]')!;
    const laptopBody = root.querySelector<HTMLElement>('[data-rail-drawer-body="practice"]')!;
    expect(laptopToggle.getAttribute('aria-expanded')).toBe('false');
    expect(laptopBody.classList.contains('is-collapsed')).toBe(true);

    laptopToggle.click();
    expect(laptopToggle.getAttribute('aria-expanded')).toBe('true');
    expect(laptopBody.classList.contains('is-collapsed')).toBe(false);
  });

  it('defines responsive grid breakpoints for PC, Ultrawide, iPad (with readable labels), and Mobile in app.css', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('grid-template-columns: 232px minmax(0, 1fr);');
    expect(css).toContain('@media (min-width: 1280px)');
    expect(css).toContain('@media (min-width: 1680px)');
    expect(css).toContain('@media (max-width: 1023px)');
    expect(css).toContain('grid-template-columns: 196px minmax(0, 1fr);');
    expect(css).toContain('@media (max-width: 780px)');
    expect(css).toContain('.ac-mobile-tools-strip');
    expect(css).toContain('.ac-nav-group-label');
  });
});
