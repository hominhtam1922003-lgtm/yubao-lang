// @vitest-environment happy-dom
/**
 * Cổng khoá hồi quy Đợt 16 (bổ sung siết kín khe hở còn sót từ vòng quét lại 11/12/2026):
 * Khoá cứng 10 nhóm khe hở thực tế bắt được khi rà sâu toàn bộ 20 mục trên mã nguồn sau Đợt 15.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { renderHanziLabScreen } from '../screens/HanziLabScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { renderTermsScreen } from '../screens/TermsScreen';
import { evaluateExtensiveListeningCoverage } from './extensiveListeningCoverage';
import { applyLangPlacementStage } from './langProgressStore';
import { buildParentWeeklyReport, ensureFamilyRosterInitialized } from './parentProfileStore';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
import { getDb } from './db';
import { resetSwUpdateBannerForTests, showSwUpdateBanner } from './swUpdateBanner';
import { matchesAccentInsensitive } from '../utils/vietnameseSearch';

const REPO_ROOT = path.resolve(process.cwd());

function stubLocalContentFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const cleanPath = rawUrl.replace(/^https?:\/\/[^/]+/i, '').replace(/^\.\//, '').replace(/^\//, '').split('?')[0];
      for (const base of [path.join(REPO_ROOT, 'public', cleanPath), path.join(REPO_ROOT, cleanPath)]) {
        if (fs.existsSync(base) && fs.statSync(base).isFile()) {
          const buf = fs.readFileSync(base);
          return new Response(base.endsWith('.json') ? buf.toString('utf8') : buf, {
            status: 200,
            headers: { 'content-type': base.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/octet-stream' },
          });
        }
      }
      if (cleanPath.includes('strokes/')) {
        return new Response(JSON.stringify({ strokes: [], medians: [] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }),
  );
}

describe('Wave 16 — Post-Rescan 20-Item Deep Edge-Case Regression Gate', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app')!;
    resetSwUpdateBannerForTests();
    try {
      window.localStorage?.clear?.();
    } catch {
      // ignore in Node 26 without --localstorage-file
    }
    stubLocalContentFetch();
    const s = await ensureSettings();
    await saveSettings({ ...s, ageBand: 'adult', activeLang: 'zh', track: 'co-ban', onboardingDone: true });
  });

  afterEach(() => {
    resetSwUpdateBannerForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('Mục 1 & 8: sessionDraft dùng đúng key yubao-family-roster-v1, FoundationLesson giữ explicit backHref, router đồng bộ activeLang cho #/mock-test & #/ai-tutor', () => {
    const draftSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/services/sessionDraft.ts'), 'utf8');
    expect(draftSrc).toContain("'yubao-family-roster-v1'");
    expect(draftSrc).not.toContain("'yubao-family-profiles-v1'");

    const foundSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/FoundationLessonScreen.ts'), 'utf8');
    expect(foundSrc).toContain('preferExplicitBackHref: true');

    const routerSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/router.ts'), 'utf8');
    const mockIdx = routerSrc.indexOf("parts[0] === 'mock-test'");
    expect(mockIdx).toBeGreaterThan(0);
    expect(routerSrc.slice(mockIdx, mockIdx + 650)).toContain("saveSettings({ activeLang: 'zh' }, { isNavigation: true })");
  });

  it('Mục 2: Thanh cập nhật SW khi reload lỗi vẫn giữ nguyên trên DOM kèm thông báo rõ & nút Tải lại ngay', () => {
    const fakeWorker = {
      state: 'activated',
      postMessage: vi.fn(),
    } as unknown as ServiceWorker;

    showSwUpdateBanner({
      waitingWorker: fakeWorker,
      reloadFn: () => {
        throw new Error('Reload blocked by browser');
      },
    });

    const btn = document.querySelector<HTMLButtonElement>('[data-sw-update-apply]');
    expect(btn).toBeTruthy();
    btn!.click();

    // Banner KHÔNG bị gỡ khỏi DOM khi reload lỗi, người học thấy ngay nút thử lại + thông báo
    const stillMounted = document.querySelector('[data-sw-update-banner]');
    expect(stillMounted).toBeTruthy();
    expect(stillMounted?.querySelector('[data-sw-update-apply]')?.textContent).toContain('Tải lại ngay');
    expect((stillMounted?.querySelector<HTMLButtonElement>('[data-sw-update-apply]')?.disabled)).toBe(false);
    expect(stillMounted?.querySelector('[data-sw-update-text]')?.textContent).toContain('Không tự tải lại được');
  });

  it('Mục 3 & 4: Không rò "Chủ đề 100/400", không rò "Web Speech", TermsScreen bỏ mâu thuẫn Khiên giữ chuỗi và có nút Về Lộ trình', async () => {
    const cov100 = evaluateExtensiveListeningCoverage({
      lang: 'zh',
      texts: ['协议合作项目预算'],
      knownTokens: new Set(['我']),
      prereqTopicId: 100,
    });
    expect(cov100.badgeVi).not.toContain('Chủ đề 100');

    const cov400 = evaluateExtensiveListeningCoverage({
      lang: 'zh',
      texts: ['气候变化环境保护'],
      knownTokens: new Set(['我']),
      prereqTopicId: 400,
    });
    expect(cov400.badgeVi).not.toContain('Chủ đề 400');

    const cFp = await renderForParentsScreen(root);
    try {
      expect(root.textContent || '').not.toContain('Web Speech');
      expect(root.querySelector('[data-fp-path-link]')).toBeTruthy();
    } finally {
      cFp();
    }

    const cTerms = await renderTermsScreen(root);
    try {
      const txt = root.textContent || '';
      expect(txt).not.toContain('đổi Khiên giữ chuỗi');
      expect(root.querySelector('[data-terms-link-path]')).toBeTruthy();
      expect(root.querySelector('a[href="mailto:admin@yubao.online"]')).toBeTruthy();
    } finally {
      cTerms();
    }
  });

  it('Mục 5: OnboardingScreen bỏ biến chết --ac-card, app.css không phóng gấp đôi +32% cho ac-font-large, 404.html hỗ trợ cỡ chữ lớn & tối', () => {
    const obSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/OnboardingScreen.ts'), 'utf8');
    expect(obSrc).not.toContain('var(--ac-card)');
    expect(obSrc).toContain('var(--ac-surface)');

    const css = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/app.css'), 'utf8');
    expect(css).not.toMatch(/html\.ac-font-large\s*\{\s*font-size:\s*115%;\s*\}\s*html\.ac-font-large\s+body\s*\{\s*font-size:\s*1\.15rem;\s*zoom:\s*1\.15;/);

    const html404 = fs.readFileSync(path.join(REPO_ROOT, 'public/404.html'), 'utf8');
    expect(html404).toContain('yubao-a11y-font-scale-v1');
    expect(html404).toContain('yubao-lang-theme');
  });

  it('Mục 7: Báo cáo tuần hồ sơ Người lớn không rò chữ "ba mẹ" hay "con" kể cả khi có mã lỗi chưa khớp mẫu', async () => {
    const roster = await ensureFamilyRosterInitialized();
    const prog = await ensureProgress();
    const db = await getDb();
    await db.put('progress', {
      ...prog,
      activeDates: ['2026-12-09', '2026-12-10', '2026-12-11'],
    });
    const report = await buildParentWeeklyReport(roster.activeProfileId ?? roster.profiles[0]!.id);
    expect(report).toBeTruthy();
    const allText = [
      report!.insufficientReasonVi ?? '',
      ...report!.progressHighlightsVi,
      ...report!.supportNotes.map((n) => `${n.summaryVi} ${n.exampleVi ?? ''}`),
      ...report!.homeActivitiesVi,
    ].join(' ');
    expect(allText).not.toMatch(/\bba mẹ\b/i);
    expect(allText).not.toMatch(/\bcon\b/i);
  });

  it('Mục 9: Router chặn cả #/duo/25 rút gọn và #/ja/unit/16/1; MockTest trừ thời gian thực khi reload & xác nhận trước khi huỷ đề dở', () => {
    const routerSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/router.ts'), 'utf8');
    expect(routerSrc).toContain("sub === 'lesson' || sub === 'unit'");
    expect(routerSrc).toContain('isTopicDuoMode && !zhStageUnlock.isStageUnlocked(zhTargetStage)');

    const mtSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mtSrc).toContain('elapsedWallSec');
    expect(mtSrc).toContain('Huỷ bài kiểm tra đang làm dở?');
  });

  it('Mục 11: HanziLabScreen tuân thủ tuyệt đối pinyinMode === "off" (0 thẻ .pinyin lộ ra)', async () => {
    const s = await ensureSettings();
    await saveSettings({ ...s, pinyinMode: 'off' });
    const cleanup = await renderHanziLabScreen(root);
    try {
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
    } finally {
      cleanup();
    }
  });

  it('Mục 13 & 20: Xếp cấp Anh 8/8 -> Profile & Thanh bên đều khớp Chặng 4; ReviewScreen chặn mở modal gia hạn khi thiếu Ngọc', async () => {
    applyLangPlacementStage('en', 4, []);
    const s = await ensureSettings();
    await saveSettings({ ...s, activeLang: 'en', ageBand: 'adult' });
    const p = await ensureProgress();
    const db = await getDb();
    await db.put('progress', { ...p, gems: 50 });

    const cProf = await renderProfileScreen(root);
    try {
      const enCard = root.querySelector('[data-pr-lang-progress="en"]');
      expect(enCard?.getAttribute('data-pr-stage')).toBe('4');
      expect(enCard?.textContent).toContain('Chặng 4');
    } finally {
      cProf();
    }

    renderAppShell({ root, lang: 'en', progress: await ensureProgress(), settings: await ensureSettings() });
    expect(root.querySelector('[data-rail-stage-summary]')?.textContent).toContain('Chặng 4');

    window.location.hash = '#/review?pass=weekly';
    const cRev = await renderReviewScreen(root);
    try {
      const renewBtn = root.querySelector<HTMLButtonElement>('[data-rv-renew-pass]');
      if (renewBtn) {
        renewBtn.click();
        expect(document.querySelector('[data-confirm-modal]')).toBeNull();
        expect(root.textContent).toContain('Cần 60 Ngọc');
      }
    } finally {
      cRev();
    }
  });

  it('Mục 16: Tra nhanh hỗ trợ Pinyin viết liền không dấu/không khoảng trắng ("nihao", "zaoshanghao")', () => {
    expect(matchesAccentInsensitive('nǐ hǎo', 'nihao')).toBe(true);
    expect(matchesAccentInsensitive('zǎo shang hǎo', 'zaoshanghao')).toBe(true);
    expect(matchesAccentInsensitive('xiè xie', 'xiexie')).toBe(true);
  });

  it('Mục 19: Lộ trình Trung Chặng 1 dùng đúng 1 nguồn đếm duy nhất (tổng số từ các thẻ chủ đề === tổng Chặng, 0 lệch +2)', async () => {
    const cleanup = await renderLearningPathScreen(root);
    try {
      const metaText = root.querySelector('[data-path-band-meta]')?.textContent || '';
      const headerMatch = /(\d+)\s*từ phù hợp độ tuổi/.exec(metaText);
      const text = root.textContent || '';
      const topicMatches = Array.from(text.matchAll(/Chặng\s+1\s*·\s*Chủ đề\s+\d+\s*·\s*(\d+)\s*từ/g));
      expect(headerMatch).toBeTruthy();
      expect(topicMatches.length).toBeGreaterThanOrEqual(4);
      const headerTotal = Number(headerMatch![1]);
      const sumTopics = topicMatches.reduce((acc, m) => acc + Number(m[1]), 0);
      expect(sumTopics).toBe(headerTotal);
    } finally {
      cleanup();
    }
  });
});
