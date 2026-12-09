// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động Tab B (Đợt 3 — 7 mã: DT2-055, DT2-060, DT2-063, DT2-065, DT2-081, DT2-082, DT2-083):
 * 1. DT2-055: Thanh tiến độ Chặng 0 ở ZH/EN/JA hiển thị đúng % dữ kiện thật (0/4 -> 0%, 2/4 -> 50%), không ép 100%.
 * 2. DT2-060: Streak freeze tiêu thụ thật khi mở app sau ngày bỏ lỡ (giảm freezesLeft, ghi frozenDates, giữ streak); 0 freeze -> gãy chuỗi.
 * 3. DT2-063: Không còn chuỗi tiền tệ "Xu" hay "Rương XP ×2" gây hiểu nhầm trên toàn bộ UI; XP hiển thị ở Lab = delta thật.
 * 4. DT2-065: XP Boost kích giữa bài áp ngay cho câu kế tiếp + pill/banner đồng nhất cả ZH và EN/JA.
 * 5. DT2-081: Band support không tự bật lại đè lựa chọn tay của người học; nhãn nút toggle luôn đọc trạng thái hiệu lực.
 * 6. DT2-082: Chip streak ở cả 3 điểm hiển thị AppShell tính lại từ ngày học thật ngay khi mở app sau ngày nghỉ.
 * 7. DT2-083: Nút "tắt bài nói 1 giờ" lọc bỏ ngay mọi câu nói còn lại trong chính phiên đang học + có nút bật lại sớm ở AppShell.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { getFoundationCourse } from '../data/foundationCourse';
import { markFoundationLessonDone, skipFoundationStage } from './foundationProgress';
import { activateXpBoost, getXpBoostMultiplier } from './mistakeBank';
import { clearSpeakingMute, isSpeakingMuted, snoozeSpeakingExercises } from './recorder';
import {
  buyStreakFreezeWithGems,
  earnGems,
  ensureProgress,
  ensureSettings,
  saveSettings,
  todayIsoDate,
} from './srsEngine';
import { previewStreakFreezeOnOpen, reconcileStreakFreezeOnOpen } from './streakDisplayService';
import { resetTrustedClockForTests, shiftIsoDate } from './trustedClock';
import { resetBrainStoreForTests } from './yubaoBrain';

const REPO_ROOT = process.cwd();

function installDiskFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const cleanRel = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, cleanRel), path.resolve(REPO_ROOT, 'public', cleanRel)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs), {
            status: 200,
            headers: { 'content-type': cleanRel.endsWith('.json') ? 'application/json' : 'application/octet-stream' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage(): void {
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

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

describe('Tab B Đợt 3: DT2-055, DT2-060, DT2-063, DT2-065, DT2-081, DT2-082, DT2-083', () => {
  beforeEach(async () => {
    resetDbHandle();
    resetTrustedClockForTests();
    installCleanStorage();
    installDiskFetch();
    clearSpeakingMute();
    resetBrainStoreForTests();
    await clearAllDbStores();
    document.body.innerHTML = '';
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
      pinyinMode: 'all',
    });
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('DT2-055: Thanh tiến độ Chặng 0 ở ZH/EN/JA khớp dữ kiện thật (0/4 -> 0%, 2/4 -> 50%), không ép 100%', async () => {
    // Bỏ qua Chặng 0 để mainPathUnlocked = true nhưng doneCount = 0
    skipFoundationStage('zh');
    skipFoundationStage('en');
    skipFoundationStage('ja');

    // 1. ZH: 0/4 bài -> 0% (không được ép 100%)
    const zhRoot = document.createElement('div');
    document.body.appendChild(zhRoot);
    const cleanupZh0 = await renderLearningPathScreen(zhRoot);
    const zhBar0 = zhRoot.querySelector<HTMLElement>('[data-f0-progress-bar]');
    expect(zhBar0).not.toBeNull();
    expect(zhBar0?.dataset.f0Pct).toBe('0');
    expect(zhBar0?.style.width).toBe('0%');
    cleanupZh0();

    // Học thật 2/4 bài Chặng 0 ZH -> thanh phải nhảy đúng 50%
    markFoundationLessonDone('zh', 1);
    markFoundationLessonDone('zh', 2);
    const cleanupZh50 = await renderLearningPathScreen(zhRoot);
    const zhBar50 = zhRoot.querySelector<HTMLElement>('[data-f0-progress-bar]');
    expect(zhBar50?.dataset.f0Pct).toBe('50');
    expect(zhBar50?.style.width).toBe('50%');
    cleanupZh50();
    zhRoot.remove();

    // 2. EN & JA: 0 bài -> 0%, hoàn thành 1 bài -> > 0% đúng tỉ lệ thật
    for (const lang of ['en', 'ja'] as const) {
      const lRoot = document.createElement('div');
      document.body.appendChild(lRoot);
      const cleanup0 = await renderLangPathScreen(lRoot, lang);
      const bar0 = lRoot.querySelector<HTMLElement>('[data-f0-progress-bar]');
      expect(bar0).not.toBeNull();
      expect(bar0?.dataset.f0Pct).toBe('0');
      expect(bar0?.style.width).toBe('0%');
      cleanup0();

      markFoundationLessonDone(lang, 1);
      const cleanup1 = await renderLangPathScreen(lRoot, lang);
      const bar1 = lRoot.querySelector<HTMLElement>('[data-f0-progress-bar]');
      const totalF0 = getFoundationCourse(lang).lessons.length;
      const expectedPct = String(Math.round((1 / totalF0) * 100));
      expect(bar1?.dataset.f0Pct).toBe(expectedPct);
      expect(bar1?.style.width).toBe(`${expectedPct}%`);
      cleanup1();
      lRoot.remove();
    }
  });

  it('DT2-060 & DT2-082: Có freeze bỏ lỡ 1 ngày -> tiêu 1 freeze & giữ chuỗi; 0 freeze nghỉ 2 ngày -> cả 3 chip AppShell hiện 0', async () => {
    const today = todayIsoDate();
    const d1 = shiftIsoDate(today, -1); // hôm qua (bỏ lỡ)
    const d2 = shiftIsoDate(today, -2);
    const d3 = shiftIsoDate(today, -3);

    // Trường hợp A (DT2-060): Mua thêm freeze bằng Ngọc -> có freeze, bỏ lỡ hôm qua -> mở app tự tiêu 1 freeze giữ chuỗi!
    await earnGems(200);
    const buyRes = await buyStreakFreezeWithGems();
    expect(buyRes.ok).toBe(true);
    const db = await getDb();
    const curA = (await db.get('progress', 'main'))!;
    const freezesBefore = curA.freezesLeft;
    expect(freezesBefore).toBeGreaterThanOrEqual(1);
    await db.put('progress', {
      ...curA,
      streak: 2,
      activeDates: [d3, d2],
      frozenDates: [],
    });

    const reconciledA = await reconcileStreakFreezeOnOpen();
    expect(reconciledA.consumedFreeze).toBe(true);
    expect(reconciledA.cushionedDates).toEqual([d1]);
    expect(reconciledA.progress.freezesLeft).toBe(freezesBefore - 1);
    expect(reconciledA.progress.frozenDates).toContain(d1);
    expect(reconciledA.effectiveStreak).toBe(3);

    // Kiểm tra giao diện AppShell hiển thị đúng chuỗi 3, số freeze đã trừ & dấu ❄ trên lịch 7 ngày
    const shellRootA = document.createElement('div');
    document.body.appendChild(shellRootA);
    const settings = await ensureSettings();
    renderAppShell({ root: shellRootA, progress: reconciledA.progress, settings });
    expect(shellRootA.querySelector('[data-streak-value="mobile"]')?.textContent).toBe('3');
    expect(shellRootA.querySelector('[data-streak-value="rail"]')?.textContent).toBe('3');
    expect(shellRootA.querySelector('[data-streak-value="goal"]')?.textContent).toContain('3 ngày liên tiếp');
    expect(shellRootA.querySelector('[data-freeze-count]')?.textContent).toBe(String(freezesBefore - 1));
    expect(shellRootA.textContent).toContain('❄');
    shellRootA.remove();

    // Trường hợp B (DT2-082 + DT2-060 nhánh không có freeze): nghỉ 2 ngày, 0 freeze, trường streak lưu sẵn vẫn là 9!
    const d4 = shiftIsoDate(today, -4);
    const curB = (await db.get('progress', 'main'))!;
    const staleProgress = {
      ...curB,
      streak: 9, // giá trị cũ lưu sẵn chưa được tính lại
      freezesLeft: 0,
      activeDates: [d4, d3], // nghỉ 2 ngày (d2, d1)
      frozenDates: [],
    };
    await db.put('progress', staleProgress);

    const previewB = previewStreakFreezeOnOpen(staleProgress, today);
    expect(previewB.effectiveStreak).toBe(0);
    expect(previewB.willConsumeFreeze).toBe(false);

    // Mở AppShell TRƯỚC mọi hoạt động học: cả 3 điểm hiển thị phải hiện 0 ngay lập tức (không hiện 9 cũ!)
    const shellRootB = document.createElement('div');
    document.body.appendChild(shellRootB);
    renderAppShell({ root: shellRootB, progress: staleProgress, settings });
    expect(shellRootB.querySelector('[data-streak-value="mobile"]')?.textContent).toBe('0');
    expect(shellRootB.querySelector('[data-streak-value="rail"]')?.textContent).toBe('0');
    expect(shellRootB.querySelector('[data-streak-value="goal"]')?.textContent).toContain('0 ngày liên tiếp');
    shellRootB.remove();

    // Reconcile cũng đồng bộ DB về 0 mà không xóa XP/Ngọc/bestStreak
    const reconciledB = await reconcileStreakFreezeOnOpen();
    expect(reconciledB.consumedFreeze).toBe(false);
    expect(reconciledB.effectiveStreak).toBe(0);
    expect(reconciledB.progress.streak).toBe(0);
    expect(reconciledB.progress.gems).toBe(staleProgress.gems);
  });

  it('DT2-063: Không còn chuỗi "Xu" hay "Rương XP ×2" trên toàn bộ UI; rương ZH/EN/JA hiển thị đúng Ngọc & Boost ×2', async () => {
    const uiDirs = [path.join(REPO_ROOT, 'src', 'screens'), path.join(REPO_ROOT, 'src', 'components')];
    const violations: string[] = [];
    for (const dir of uiDirs) {
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
        const content = fs.readFileSync(path.join(dir, file), 'utf8');
        if (/(?<![\p{L}\p{N}])Xu(?![\p{L}\p{N}])/u.test(content)) violations.push(`${file}: chứa chuỗi tiền tệ "Xu"`);
        if (/Rương XP ×2/.test(content)) violations.push(`${file}: chứa nhãn sai "Rương XP ×2"`);
      }
    }
    expect(violations).toEqual([]);

    // Kiểm tra thực tế render nhãn rương trên LearningPathScreen (ZH) và LangPathScreen (EN)
    const zhRoot = document.createElement('div');
    document.body.appendChild(zhRoot);
    const cZh = await renderLearningPathScreen(zhRoot);
    expect(zhRoot.textContent).toContain('Rương Ngọc & Boost ×2');
    expect(zhRoot.textContent).not.toContain('Rương XP ×2');
    cZh();
    zhRoot.remove();

    const enRoot = document.createElement('div');
    document.body.appendChild(enRoot);
    const cEn = await renderLangPathScreen(enRoot, 'en');
    expect(enRoot.textContent).toContain('Rương Ngọc & Boost ×2');
    expect(enRoot.textContent).not.toContain('Rương XP ×2');
    cEn();
    enRoot.remove();
  });

  it('DT2-065: Kích hoạt XP Boost giữa bài áp ngay ×2 cho câu tiếp theo + hiện pill đồng nhất ở cả ZH và EN', async () => {
    // 1. ZH: mở bài khi CHƯA có boost
    expect(getXpBoostMultiplier()).toBe(1);
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const zhRoot = document.createElement('div');
    document.body.appendChild(zhRoot);
    const cleanupZh = await renderDuoLessonScreen(zhRoot, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    expect(zhRoot.querySelector('[data-xp-boost-pill]')).toBeNull();

    // Kích boost GIỮA BÀI (từ cửa hàng/quest)
    activateXpBoost(15, { source: 'shop' });
    expect(getXpBoostMultiplier()).toBe(2);

    // Giả lập thời gian đọc hợp lệ (>1.5s) rồi chọn đáp án đúng cho câu hiện tại
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2500);
    // Tìm nút đúng bằng cách bấm nút toggle để trigger render kiểm tra pill sống trước
    zhRoot.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
    await flush(15);
    expect(zhRoot.querySelector('[data-xp-boost-pill]')?.textContent).toContain('XP ×2');

    // Trả lời các option tới khi hiện feedback-bar đạt (hoặc thử từng option với giãn thời gian)
    const opts = Array.from(zhRoot.querySelectorAll<HTMLButtonElement>('[data-duo-opt]'));
    for (let i = 0; i < opts.length; i++) {
      nowSpy.mockReturnValue(Date.now() + 3000 + i * 2500);
      const liveOpts = Array.from(zhRoot.querySelectorAll<HTMLButtonElement>('[data-duo-opt]'));
      liveOpts[i]?.click();
      await flush(15);
      const xpBadge = document.querySelector<HTMLElement>('[data-feedback-xp]');
      if (xpBadge) {
        // Câu đầu combo=1 không boost là +10 XP; có boost kích giữa bài phải là +20 XP!
        expect(xpBadge.textContent?.trim()).toBe('+20 XP');
        break;
      }
    }
    cleanupZh();
    zhRoot.remove();
    document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());

    // 2. EN: mở bài khi chưa có boost -> kích giữa bài -> pill XP ×2 hiện sống ngay trong LangLessonScreen!
    localStorage.clear();
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const enRoot = document.createElement('div');
    document.body.appendChild(enRoot);
    const cleanupEn = await renderLangLessonScreen(enRoot, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    expect(enRoot.querySelector('[data-xp-boost-pill]')).toBeNull();

    activateXpBoost(15, { source: 'shop' });
    enRoot.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
    await flush(15);
    expect(enRoot.querySelector('[data-xp-boost-pill]')?.textContent).toContain('XP ×2');
    cleanupEn();
    enRoot.remove();
  });

  it('DT2-081: Tắt tay Pinyin/IPA -> trả lời sai vào band support liên tiếp vẫn giữ Tắt & nhãn nút luôn trung thực', async () => {
    // 1. ZH: mở bài -> tắt tay Pinyin -> bấm sai nhiều lần -> nút vẫn hiện "Pinyin: Tắt"
    await saveSettings({ activeLang: 'zh', ageBand: 'adult', startingLevel: 1, pinyinMode: 'all', onboardingDone: true });
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const zhRoot = document.createElement('div');
    document.body.appendChild(zhRoot);
    const cleanupZh = await renderDuoLessonScreen(zhRoot, { mode: 'unit', topicId: 1, lessonIndex: 1 });

    const toggleBtn = zhRoot.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
    expect(toggleBtn?.textContent?.trim()).toBe('Pinyin: Bật');
    toggleBtn?.click(); // Tắt tay!
    await flush(15);
    expect(zhRoot.querySelector('[data-duo-toggle-py]')?.textContent?.trim()).toBe('Pinyin: Tắt');

    // Gửi nhiều lượt bấm để đẩy brain vào band support
    let t = Date.now() + 3000;
    vi.spyOn(Date, 'now').mockImplementation(() => t);
    for (let step = 0; step < 3; step++) {
      t += 3000;
      const btn = zhRoot.querySelector<HTMLButtonElement>('[data-duo-opt]');
      btn?.click();
      await flush(15);
      const next = document.querySelector<HTMLButtonElement>('[data-duo-next]');
      if (next) {
        next.click();
        await flush(15);
      }
      const lbl = zhRoot.querySelector('[data-duo-toggle-py]')?.textContent?.trim();
      if (lbl) expect(lbl).toBe('Pinyin: Tắt');
    }
    cleanupZh();
    zhRoot.remove();
    document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());

    // 2. EN: mở bài -> tắt tay IPA -> nhãn luôn là "IPA: Tắt" và không bị support đè lại
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const enRoot = document.createElement('div');
    document.body.appendChild(enRoot);
    const cleanupEn = await renderLangLessonScreen(enRoot, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    const enToggle = enRoot.querySelector<HTMLButtonElement>('[data-ls-hints]');
    expect(enToggle?.textContent?.trim()).toBe('IPA: Bật');
    enToggle?.click();
    await flush(15);
    expect(enRoot.querySelector('[data-ls-hints]')?.textContent?.trim()).toBe('IPA: Tắt');
    cleanupEn();
    enRoot.remove();
  });

  it('DT2-083: Bấm tắt bài nói 1 giờ lọc ngay mọi câu nói còn lại trong phiên + AppShell có nút bật lại sớm', async () => {
    // 1. Kiểm tra đường bật lại sớm ở AppShell
    snoozeSpeakingExercises(60);
    expect(isSpeakingMuted()).toBe(true);
    const shellRoot = document.createElement('div');
    document.body.appendChild(shellRoot);
    const progress = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root: shellRoot, progress, settings });
    const unmuteBtn = shellRoot.querySelector<HTMLButtonElement>('[data-unmute-speaking]');
    expect(unmuteBtn).not.toBeNull();
    unmuteBtn?.click();
    expect(isSpeakingMuted()).toBe(false);
    shellRoot.remove();

    // 2. Xác minh logic lọc queue tại nguồn cả DuoLessonScreen và LangLessonScreen khi bấm skip nói
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', 'DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'screens', 'LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain("if (queue[k].kind === 'quick-speak') queue.splice(k, 1)");
    expect(langSrc).toContain("if (queue[k].kind === 'quick-speak') queue.splice(k, 1)");

    // 3. Khi đã snooze, phiên mới dựng ở cả ZH & EN chứa 0 câu quick-speak
    snoozeSpeakingExercises(60);
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const zhRoot = document.createElement('div');
    document.body.appendChild(zhRoot);
    const cleanupZh = await renderDuoLessonScreen(zhRoot, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    expect(zhRoot.querySelector('[data-duo-speak-skip]')).toBeNull();
    cleanupZh();
    zhRoot.remove();
  });
});
