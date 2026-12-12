// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { recordDailyQuestProgress, getDailyAcademyQuests } from './langProgressStore';
import { createChildProfile, switchActiveChildProfile } from './parentProfileStore';
import { addCardToSrs, currentWeekKey, ensureProgress, ensureSettings, getAllCards, getGems, recordStudyActivity, saveSettings } from './srsEngine';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';

vi.mock('../utils/safeConfetti', () => ({
  safeConfetti: vi.fn(() => false),
  isReducedMotionPreferred: vi.fn(() => true),
}));

vi.mock('./audioPlayer', () => ({
  audioService: {
    play: vi.fn(async () => true),
    playSfx: vi.fn(),
    stop: vi.fn(),
    isSupported: vi.fn(() => true),
    onStateChange: vi.fn(() => () => {}),
    onOsInterrupted: vi.fn(() => () => {}),
    getState: vi.fn(() => 'idle'),
  },
}));

vi.mock('./langSpeech', async (orig) => {
  const actual = await orig<typeof import('./langSpeech')>();
  return {
    ...actual,
    speakLangText: vi.fn(() => true),
    speakChineseTts: vi.fn(() => true),
    stopLangSpeech: vi.fn(),
    preloadLangAudioManifest: vi.fn(async () => ({})),
  };
});

describe('Wave 5–10 Batch 2 Gate (lỗi 131, 134, 135, 136, 137, 141, 142, 143, 144)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
    });
    document.body.innerHTML = '';
    setDeafFriendlyMode(false);
  });

  it('131: Banner Chặng 3–4 hiển thị "5–6 từ/bài" thay vì "4 từ/bài"', () => {
    const zhPath = readFileSync(resolve(process.cwd(), 'src/screens/LearningPathScreen.ts'), 'utf8');
    const langPath = readFileSync(resolve(process.cwd(), 'src/screens/LangPathScreen.ts'), 'utf8');
    expect(zhPath).toContain('Chặng ${stage.id} (5–6 từ/bài');
    expect(langPath).toContain('Chặng ${activeStage} (5–6 từ/bài');
  });

  it('134: Chặn tạo hồ sơ con trùng tên và hộp xoá nêu rõ tên + nhóm tuổi hồ sơ', async () => {
    await saveSettings({ learnerName: 'Người lớn', ageBand: 'adult' });
    const first = await createChildProfile({ name: 'Bé Bông', ageBand: '4-6' });
    expect(first.ok).toBe(true);
    const dup = await createChildProfile({ name: 'bé bông', ageBand: '7-11' });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/Đã có hồ sơ tên/i);

    const parentSrc = readFileSync(resolve(process.cwd(), 'src/screens/ParentAreaScreen.ts'), 'utf8');
    expect(parentSrc).toContain('xoá hồ sơ "${targetProfile.name}"');
  });

  it('135: Bật "Hỗ trợ nghe kém" tự động mở bản chép lời Radio và hiển thị banner ở Bài học + Thi thử', async () => {
    setDeafFriendlyMode(true);
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderLangRadioScreen(root, 'ja', 1);
    // Khi deafFriendlyMode=true, bản chép lời phải tự mở ngay lập tức (có các nút dòng [data-lrd-one])
    expect(root.querySelectorAll('[data-lrd-one]').length).toBeGreaterThan(0);
    cleanup();

    const mtSrc = readFileSync(resolve(process.cwd(), 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mtSrc).toContain('data-mt-deaf-transcript');
    expect(mtSrc).toContain('data-deaf-mode-banner');
  });

  it('136: Khi đã mua Gói Luyện Tuần, cột phải hiển thị hạn dùng + quyền lợi + nút CTA vào luyện ngay', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const prog = await ensureProgress();
    const sett = await ensureSettings();
    const passId = `weekly-drill:${currentWeekKey()}`;
    renderAppShell({
      root,
      progress: { ...prog, purchasedPasses: [passId] },
      settings: sett,
    });
    const activeBox = root.querySelector('[data-practice-pass-active]');
    expect(activeBox).not.toBeNull();
    expect(activeBox?.textContent).toMatch(/Hạn:/i);
    const cta = root.querySelector<HTMLAnchorElement>('[data-open-weekly-pass]');
    expect(cta).not.toBeNull();
    expect(cta?.getAttribute('href')).toMatch(/^#\/review(\?pass=weekly)?$/);
  });

  it('137: Onboarding KHÔNG lồng nút "Nghe thử" bên trong một <button> hoặc role="button" khác', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    await renderOnboardingScreen(root);
    const hearBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ob-hear]'));
    expect(hearBtns.length).toBe(3);
    for (const btn of hearBtns) {
      const parentInteractive = btn.parentElement?.closest('button, [role="button"]');
      expect(parentInteractive).toBeNull();
    }
  });

  it('141: Thi thử xác nhận khi còn câu trống, tách rõ mốc Can-do khi chưa đạt 70% và hiển thị đủ mẫu số 4/4 từng kỹ năng', () => {
    const mtSrc = readFileSync(resolve(process.cwd(), 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mtSrc).toContain('answers.size < questions.length && !pendingSubmitConfirm');
    expect(mtSrc).toContain('chưa đạt mốc 70%');
    expect(mtSrc).toContain('câu chưa mở (${st.gradedTotal + st.untaughtExcluded}/4)');
    expect(mtSrc).not.toContain('ngoài phạm vi đã học');
  });

  it('142: Hồ sơ con mới tách sạch hoàn toàn: 0 bài, 0 XP, 0 Ngọc, 0 thẻ FSRS, 0 nhiệm vụ kế thừa', async () => {
    await saveSettings({ learnerName: 'Ba Mẹ', ageBand: 'adult' });
    await recordStudyActivity({ xpEarned: 80, gemsEarned: 50, completedLessonId: 'co-ban:t1:l1', source: 'lesson', activityKey: 'test-parent-l1' });
    recordDailyQuestProgress({ lessons: 2, highAcc: 1 });
    await addCardToSrs({ itemId: 'zh-parent-1', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'Xin chào', tags: ['stage-1'] });

    const childRes = await createChildProfile({ name: 'Bé Tí', ageBand: '4-6', activateNow: false });
    expect(childRes.ok).toBe(true);
    const sw = await switchActiveChildProfile(childRes.profile!.id);
    expect(sw.ok).toBe(true);

    const childProg = await ensureProgress();
    const childCards = await getAllCards();
    const childQuests = getDailyAcademyQuests(0, 25);
    expect(childProg.xp).toBe(0);
    expect(getGems(childProg)).toBe(0);
    expect(childProg.completedLessons.length).toBe(0);
    expect(childCards.length).toBe(0);
    expect(childQuests.every((q) => q.current === 0)).toBe(true);
  });

  it('143: Đồng hồ/cảnh báo phiên mầm non trong bài học & nhãn phiên thanh bên tự cập nhật khi chuyển hồ sơ', async () => {
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('data-session-timer-pill');
    expect(duoSrc).toContain('data-session-soon-warning');
    expect(langSrc).toContain('data-session-timer-pill');
    expect(langSrc).toContain('data-session-soon-warning');

    await saveSettings({ learnerName: 'Người lớn', ageBand: 'adult' });
    const root = document.createElement('div');
    document.body.appendChild(root);
    renderAppShell({
      root,
      progress: await ensureProgress(),
      settings: await ensureSettings(),
    });
    const pillBefore = root.querySelector('[data-rail-profile-pill]')?.textContent ?? '';
    expect(pillBefore).toMatch(/Người lớn/i);

    const kid = await createChildProfile({ name: 'Bé Mầm', ageBand: '4-6', sessionLimitMinutes: 8 });
    await switchActiveChildProfile(kid.profile!.id);
    await new Promise((r) => setTimeout(r, 25));
    const pillAfter = root.querySelector('[data-rail-profile-pill]')?.textContent ?? '';
    expect(pillAfter).toContain('4–6');
    expect(pillAfter).toContain('8p');
  });

  it('144: FSRS có nhãn rõ 2 hàng bộ lọc (Phạm vi ngôn ngữ vs Trạng thái) và hỗ trợ Hoàn tác (Undo) thẻ vừa chấm', async () => {
    await addCardToSrs({
      itemId: 'zh-undo-1',
      facet: 'vocab',
      hanzi: '学习',
      pinyin: 'xuéxí',
      meaningVi: 'Học tập',
      tags: ['stage-1'],
    });
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderReviewScreen(root);

    expect(root.querySelector('[data-rv-scope-label]')?.textContent).toMatch(/Phạm vi ngôn ngữ/i);
    expect(root.querySelector('[data-rv-status-label]')?.textContent).toMatch(/Trạng thái/i);

    // Lật và chấm 1 thẻ -> phải xuất hiện nút Hoàn tác
    root.querySelector<HTMLButtonElement>('[data-rv-flip]')?.click();
    root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')?.click();
    let undoBtn: HTMLButtonElement | null = null;
    for (let i = 0; i < 25; i += 1) {
      undoBtn = root.querySelector<HTMLButtonElement>('[data-rv-undo]');
      if (undoBtn) break;
      await new Promise((r) => setTimeout(r, 15));
    }

    expect(undoBtn).not.toBeNull();
    undoBtn!.click();
    for (let i = 0; i < 25; i += 1) {
      if (root.querySelector('[data-rv-undo-notice]')) break;
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(root.querySelector('[data-rv-undo-notice]')?.textContent).toMatch(/Đã hoàn tác/i);
    cleanup();
  });
});
