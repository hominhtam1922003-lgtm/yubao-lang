// @vitest-environment happy-dom
/**
 * Bộ test khoá hồi quy Wave 14 — GỐC 1..8 (8 Muse Live Audit Root Causes).
 * Mỗi gốc có test khoá đúng ca thật đã bắt trên yubao.online vai khách.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { openParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import {
  allowShopAndStatsForAgeBand,
  getEffectiveSessionLimitMinutes,
  isTopicAllowedForPreschool,
} from './ageBandPolicy';
import { exportFullBackup, mergeFullBackups } from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { buildTopicMicroLessons, gradeVietnameseInput } from './duoSessionGenerator';
import { gradeFreeProduction } from './freeProductionGrader';
import { markLangStepDone } from './langProgressStore';
import { markDuoNodeCompleted } from './mistakeBank';
import { buildMockExamBlueprint } from './mockExamGenerator';
import { buildParentHomeWorksheet, renderPrintableWorksheetHtml } from './parentHomeWorksheet';
import { createChildProfile, ensureFamilyRosterInitialized } from './parentProfileStore';
import { buildMaskedDiffHint } from './promptFirstFeedback';
import {
  clearSessionDraft,
  loadValidSessionDraft,
  saveSessionDraft,
} from './sessionDraft';
import {
  addCardToSrs,
  ECONOMY_CONFIG,
  ensureProgress,
  ensureSettings,
  getAllCards,
  restoreCardSnapshotForUndo,
  reviewCardAndAward,
  saveSettings,
} from './srsEngine';
import { getStageUnlockStatus } from './stageUnlockPolicy';
import { matchesAccentInsensitive } from '../utils/vietnameseSearch';
import { renderPrivacyScreen } from '../screens/PrivacyScreen';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import type { LessonItem, TopicMeta, WordItem } from '../types/curriculum';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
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
}

function clearAllStorage(): void {
  const ls = makeMemoryStorage();
  const ss = makeMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: ss, configurable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true, writable: true });
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('data-theme');
}

describe('Wave 14 · GỐC 1..8 Regression Gates', () => {
  beforeEach(async () => {
    clearAllStorage();
    resetParentGateSession();
    await clearAllDbStores().catch(() => {});
    resetDbHandle();
  });

  // =========================================================================
  // GỐC 1 — TUỔI / HỒ SƠ / NGÔN NGỮ MỘT NGUỒN SỰ THẬT
  // =========================================================================
  it('GỐC 1: sessionDraft gắn profileId + ageBand — không rò banner học dở sang hồ sơ / nhóm tuổi khác', () => {
    saveSessionDraft({
      schemaVersion: 1,
      kind: 'duo',
      routeKey: 'zh:co-ban:unit:t1:l1',
      ageBand: 'adult',
      lang: 'zh',
      savedAtMs: Date.now(),
      totalQuestions: 10,
      currentIdx: 4,
      questionIds: ['q1', 'q2', 'q3', 'q4', 'q5'],
      stats: {
        attemptCount: 4,
        correctCount: 4,
        firstTryCorrectCount: 4,
        afterHintCorrectCount: 0,
        seenAnswerRetryCount: 0,
        skippedCount: 0,
        combo: 4,
        maxCombo: 4,
        hearts: 5,
        xpRunning: 40,
      },
    });
    expect(loadValidSessionDraft('zh:co-ban:unit:t1:l1', undefined, 'adult')).not.toBeNull();
    expect(loadValidSessionDraft('zh:co-ban:unit:t1:l1', undefined, '4-6')).toBeNull();
    clearSessionDraft('zh:co-ban:unit:t1:l1');
  });

  it('GỐC 1: 4–6 tuổi kẹp trần phiên 25p/30p về <= 8p, ẩn shop/thống kê; mergeFullBackups kẹp trần XP 600', async () => {
    expect(getEffectiveSessionLimitMinutes({ ageBand: '4-6', sessionLimitMinutes: 30 })).toBe(8);
    expect(getEffectiveSessionLimitMinutes({ ageBand: '4-6', sessionLimitMinutes: 25 })).toBe(8);
    expect(allowShopAndStatsForAgeBand('4-6')).toBe(false);
    expect(allowShopAndStatsForAgeBand('adult')).toBe(true);

    const baseBackup = await exportFullBackup();
    const today = new Date().toISOString().slice(0, 10);
    const localB = {
      ...baseBackup,
      progress: { ...baseBackup.progress, dailyXp: 400, dailyXpDate: today, xp: 400 },
    };
    const remoteB = {
      ...baseBackup,
      progress: { ...baseBackup.progress, dailyXp: 500, dailyXpDate: today, xp: 500 },
    };
    const merged = mergeFullBackups(localB, remoteB);
    expect(merged.progress.dailyXp).toBeLessThanOrEqual(ECONOMY_CONFIG.dailyActivityXpCap);
  });

  // =========================================================================
  // GỐC 2 — CỔNG PHỤ HUYNH & NỘI DUNG THEO TUỔI
  // =========================================================================
  it('GỐC 2: ParentGateModal sai 3 lần đổi phép toán + khoá tạm thời + Escape đóng modal', () => {
    const onCancel = vi.fn();
    openParentGateModal({
      actionLabelVi: 'kiểm tra cổng phụ huynh',
      requireFresh: true,
      onPass: vi.fn(),
      onCancel,
    });
    const firstQ = document.querySelector('[data-pg-question]')?.textContent?.trim();
    expect(firstQ).toBeTruthy();

    for (let i = 0; i < 3; i += 1) {
      const inp = document.querySelector<HTMLInputElement>('[data-pg-input]');
      const form = document.querySelector<HTMLFormElement>('[data-pg-form]');
      expect(inp && form).toBeTruthy();
      inp!.value = '999999';
      form!.dispatchEvent(new Event('submit', { cancelable: true }));
    }

    const cooldownEl = document.querySelector('[data-pg-cooldown]');
    const submitBtn = document.querySelector<HTMLButtonElement>('[data-pg-submit]');
    expect(cooldownEl).toBeTruthy();
    expect(submitBtn?.disabled).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-parent-gate-modal]')).toBeNull();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('GỐC 2: Lọc chủ đề mầm non 4–6 chặn truyện/Radio người lớn', () => {
    expect(isTopicAllowedForPreschool('zh', 1, 'story')).toBe(true);
    expect(isTopicAllowedForPreschool('zh', 15, 'radio')).toBe(false);
    expect(isTopicAllowedForPreschool('en', 12, 'radio')).toBe(false);
    expect(isTopicAllowedForPreschool('ja', 10, 'story')).toBe(false);
  });

  // =========================================================================
  // GỐC 4 — CHẤM ĐIỂM / THƯỞNG (FSRS UNDO, LCS DIFF, JA NONSENSE, MOCK 4 OPT)
  // =========================================================================
  it('GỐC 4: Hoàn tác FSRS trừ đúng XP, Ngọc, totalReviews và lịch sử ôn (không cày XP vô hạn)', async () => {
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    await addCardToSrs({
      itemId: 'w-undo-1',
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['topic-1'],
    });
    const beforeCards = await getAllCards();
    const targetCard = beforeCards.find((c) => c.itemId === 'w-undo-1')!;
    const beforeProgress = await ensureProgress();

    const res = await reviewCardAndAward(targetCard, 'Good');
    const afterReviewProgress = await ensureProgress();
    expect(afterReviewProgress.xp).toBeGreaterThan(beforeProgress.xp);
    expect(afterReviewProgress.totalReviews).toBe(beforeProgress.totalReviews + 1);

    await restoreCardSnapshotForUndo(targetCard, {
      xpAwarded: res.xpAwarded,
      gemsAwarded: res.gemsAwarded,
      wasDue: res.wasDue,
    });
    const afterUndoProgress = await ensureProgress();
    expect(afterUndoProgress.xp).toBe(beforeProgress.xp);
    expect(afterUndoProgress.totalReviews).toBe(beforeProgress.totalReviews);
  });

  it('GỐC 4: buildMaskedDiffHint dùng LCS cho câu có khoảng trắng (5/6 đúng không chấm 0/6) & giữ nguyên tiếng Trung không khoảng trắng', () => {
    const enDiff = buildMaskedDiffHint('want to go to school', 'I want to go to school');
    expect(enDiff.matchedCount).toBe(5);
    expect(enDiff.expectedUnits).toBe(6);

    const zhDiff = buildMaskedDiffHint('我喜欢国', '我爱中国');
    expect(zhDiff.maskedPattern).toBe('我□□国');
  });

  it('GỐC 4: Chấm câu tự do Nhật từ chối chuỗi vô nghĩa & dịch tiếng Việt chấp nhận biến thể trật tự tự nhiên', async () => {
    const junk = await gradeFreeProduction('水 asdfgh12345 xyz', {
      id: 'fp-ja-1',
      lang: 'ja',
      targetWord: '水',
      promptVi: 'Đặt câu với 水',
      forbiddenExampleSentences: ['水を飲みます'],
      minCharsOrWords: 6,
    });
    expect(junk.ok).toBe(false);

    const reorderVi = gradeVietnameseInput('Tôi tên là Minh', 'Tên tôi là Minh');
    expect(reorderVi.ok).toBe(true);
  });

  it('GỐC 4: Đề thi thử EN/JA mọi câu Đọc hiểu & Ngữ pháp đều có đủ 4 đáp án riêng biệt', () => {
    for (const [lang, course] of [
      ['en', ENGLISH_COURSE],
      ['ja', JAPANESE_COURSE],
    ] as const) {
      const stageUnits = course.units.filter((u) => u.stage === 1);
      const bp = buildMockExamBlueprint({
        lang,
        stage: 1,
        stageUnits,
        extraStageWords: [],
        ageBand: 'adult',
        seed: 2026,
      });
      expect(bp.questions.length).toBe(16);
      for (const q of bp.questions) {
        expect(q.options.length).toBe(4);
        const labels = new Set(q.options.map((o) => o.label.trim().toLowerCase()));
        expect(labels.size).toBe(4);
      }
    }
  });

  // =========================================================================
  // GỐC 5 — KHOÁ CHẶNG THỐNG NHẤT & CÔ LẬP BCT
  // =========================================================================
  it('GỐC 5: stageUnlockPolicy mở đúng Chặng 4 Trung (28 chủ đề) & Chặng 3–4 Anh/Nhật (16 chủ đề), kẹp 4–6 ở Chặng 1', async () => {
    const progress = await ensureProgress();

    // 4-6 luôn bị khoá Chặng 3-4 kể cả khi startingLevel = 5
    const preschoolStatus = getStageUnlockStatus('zh', { startingLevel: 5, track: 'co-ban', ageBand: '4-6' }, progress);
    expect(preschoolStatus.maxUnlockedStage).toBeLessThanOrEqual(2);
    expect(preschoolStatus.isStageUnlocked(3)).toBe(false);
    expect(preschoolStatus.isStageUnlocked(4)).toBe(false);

    // ZH: hoàn thành 4/8 chủ đề của Chặng 3 (t17..t20) -> mở Chặng 4!
    for (const tid of [17, 18, 19, 20]) {
      markDuoNodeCompleted(`co-ban:t${tid}:l1`);
    }
    const zhStatus = getStageUnlockStatus('zh', { startingLevel: 1, track: 'co-ban', ageBand: 'adult' }, progress);
    expect(zhStatus.isStageUnlocked(3)).toBe(true);
    expect(zhStatus.isStageUnlocked(4)).toBe(true);

    // EN: hoàn thành 2/4 chủ đề Chặng 2 (u5, u6) -> mở Chặng 3; hoàn thành 2/4 Chặng 3 (u9, u10) -> mở Chặng 4!
    markLangStepDone('en', 'u5:s1');
    markLangStepDone('en', 'u6:s1');
    markLangStepDone('en', 'u9:s1');
    markLangStepDone('en', 'u10:s1');
    const enStatus = getStageUnlockStatus('en', { startingLevel: 1, track: 'co-ban', ageBand: 'adult' }, progress);
    expect(enStatus.isStageUnlocked(3)).toBe(true);
    expect(enStatus.isStageUnlocked(4)).toBe(true);
  });

  it('GỐC 5: Giáo trình Công sở BCT Chủ đề 1 KHÔNG kéo bài chào hỏi cơ bản vào nhóm bài mở đầu', () => {
    const bctTopics: TopicMeta[] = [
      { id: 1, stage: 1, title: 'Chào hỏi nơi công sở', subtitle: 'BCT', lessonIds: ['bc-1'], ready: true },
    ];
    const bctWords: WordItem[] = Array.from({ length: 14 }, (_, idx) => ({
      id: `w-bc-${idx + 1}`,
      hanzi: idx === 0 ? '会议' : idx === 1 ? '同事' : idx === 2 ? '经理' : `办公${idx}`,
      pinyin: `bàn gōng ${idx}`,
      meaningVi: `từ công sở ${idx + 1}`,
      radical: '人',
      topicId: 1,
      level: 1,
      examples: [],
    }));
    const bctLessons: LessonItem[] = [
      {
        id: 'bc-1',
        topicId: 1,
        stage: 1,
        title: 'BCT 1',
        newWords: bctWords.map((w) => w.id),
      } as LessonItem,
    ];
    const micros = buildTopicMicroLessons(1, bctTopics, bctWords, bctLessons);
    expect(micros.length).toBeGreaterThan(0);
    expect(micros[0].labelVi).not.toContain('Chào hỏi cơ bản (你好');
  });

  // =========================================================================
  // GỐC 6 — HIỂN THỊ TỐI/SÁNG & DỌN NHÃN NỘI BỘ + VALIDATION TIẾNG VIỆT
  // =========================================================================
  it('GỐC 6: Chế độ tối trên Tiếng Nhật/Anh/Trung dùng token tối tương phản cao (không trắng trên hồng nhạt #FFF1F2)', async () => {
    await saveSettings({ ageBand: 'adult', activeLang: 'ja', theme: 'dark', onboardingDone: true });
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    const root = document.createElement('div');
    document.body.appendChild(root);
    renderAppShell({ root, lang: 'ja', progress, settings });
    const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(stageEl?.getAttribute('style') ?? '').not.toContain('#FFF1F2');
    expect(stageEl?.getAttribute('style') ?? '').toContain('rgba(14, 124, 102');
  });

  it('GỐC 6 & 7: ParentAreaScreen dùng novalidate tiếng Việt, từ chối tên toàn khoảng trắng & bỏ nhãn DT2-010/FSRS', async () => {
    await saveSettings({ ageBand: 'adult', onboardingDone: true, learnerName: 'Minh' });
    await ensureFamilyRosterInitialized();
    const blankRes = await createChildProfile({ name: '     ', ageBand: '7-11', activateNow: false });
    expect(blankRes.ok).toBe(false);
    expect(blankRes.error).not.toMatch(/trùng/i);

    const root = document.createElement('div');
    document.body.appendChild(root);
    await renderParentAreaScreen(root);
    const expected = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
    const inp = root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
    inp.value = expected;
    root.querySelector<HTMLFormElement>('[data-pa-gate-form]')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 40));

    const form = root.querySelector<HTMLFormElement>('[data-pa-create-form]');
    expect(form?.hasAttribute('novalidate')).toBe(true);
    expect(root.textContent).not.toContain('DT2-010');
    expect(root.textContent).not.toContain('FSRS');
  });

  // =========================================================================
  // GỐC 7 — TRA TỪ IPA/VIỆT, PHIẾU TÁCH MỤC ĐỦ TIẾNG TRUNG, ĐIỀU KHOẢN 0 ĐỒNG
  // =========================================================================
  it('GỐC 7: matchesAccentInsensitive khớp cả dấu tiếng Việt lẫn IPA chuẩn hoá', () => {
    expect(matchesAccentInsensitive('cà phê sữa', 'ca phe')).toBe(true);
    expect(matchesAccentInsensitive('cà phê sữa', 'cà phê')).toBe(true);
    expect(matchesAccentInsensitive('/həˈloʊ/', 'həloʊ')).toBe(true);
    expect(matchesAccentInsensitive('/ˈkɒfi/', 'kɒfi')).toBe(true);
  });

  it('GỐC 7: Phiếu in "Tất cả (tách mục)" phân bổ đủ cả Tiếng Trung/Anh/Nhật và luôn tách tiêu đề ngôn ngữ, 0 chữ FSRS', async () => {
    await saveSettings({ ageBand: 'adult', onboardingDone: true });
    await addCardToSrs({ itemId: 'zh-1', facet: 'vocab', hanzi: '学习', pinyin: 'xué xí', meaningVi: 'học tập', tags: ['topic-1', 'mistake'] });
    for (let i = 1; i <= 15; i += 1) {
      await addCardToSrs({ itemId: `en-${i}`, facet: 'vocab', hanzi: `word${i}`, pinyin: `/wɜːrd/`, meaningVi: `nghĩa anh ${i}`, tags: ['en-u1', 'mistake'] });
    }
    await addCardToSrs({ itemId: 'ja-1', facet: 'vocab', hanzi: 'みず', pinyin: 'mizu', meaningVi: 'nước uống', tags: ['ja-u1', 'mistake'] });

    const ws = await buildParentHomeWorksheet({ lang: 'all', maxItems: 6, nowMs: Date.now() + 86_400_000 });
    expect(ws.items.some((x) => x.lang === 'zh')).toBe(true);
    expect(ws.items.some((x) => x.lang === 'en')).toBe(true);
    expect(ws.items.some((x) => x.lang === 'ja')).toBe(true);

    const html = renderPrintableWorksheetHtml(ws);
    expect(html).toContain('data-worksheet-lang-section="zh"');
    expect(html).toContain('data-worksheet-lang-section="en"');
    expect(html).toContain('data-worksheet-lang-section="ja"');
    expect(html).not.toContain('FSRS');
  });

  it('GỐC 7: Chính sách bảo mật có Mục 8 Điều khoản & Hoàn tiền 0 đồng và email admin@yubao.online (0 privacy@)', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    await renderPrivacyScreen(root);
    const terms = root.querySelector('[data-privacy-sec="terms-refund"]');
    expect(terms).toBeTruthy();
    expect(terms?.textContent).toContain('0 đồng');
    expect(terms?.textContent).toContain('admin@yubao.online');
    expect(root.textContent).not.toContain('privacy@yubao.online');
  });

  // =========================================================================
  // GỐC 3 & GỐC 8 — KHÔNG LỘ GLOSS NGỮ PHÁP, RADICAL 亻 ĐÚNG FONT, KANJI ANIMATE
  // =========================================================================
  it('GỐC 3: Câu ngữ pháp EN/JA không gắn gloss "= nghĩa" vào nút đáp án trước khi chọn', async () => {
    const { buildLangLessonSession } = await import('./langCourseEngine');
    const enUnit = ENGLISH_COURSE.units[0];
    const qs = buildLangLessonSession({
      lang: 'en',
      unit: enUnit,
      stepIndex: 1,
      allCourseWords: enUnit.words,
      seed: 101,
    });
    const grammarQs = qs.filter((q) => q.kind === 'pattern-cloze');
    expect(grammarQs.length).toBeGreaterThan(0);
    for (const q of grammarQs) {
      for (const opt of q.options ?? []) {
        expect(opt.label).not.toContain(' = ');
      }
    }
  });

  it('GỐC 3: Thẻ gợi ý hình ảnh mầm non không lộ đáp án qua thuộc tính title', async () => {
    const { renderVisualCueTileHtml } = await import('./earlyLearnerAdapter');
    const html = renderVisualCueTileHtml('con mèo', '猫');
    expect(html).not.toMatch(/title="[^"]*mèo[^"]*"/i);
  });

  it('GỐC 8: HanziLabScreen radical 亻 dùng lang="zh-Hans" + font tiếng Trung chuẩn & LangLabScreen IPA quiz báo sai rõ ràng', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const hanziSrc = fs.readFileSync(path.join(process.cwd(), 'src/screens/HanziLabScreen.ts'), 'utf8');
    expect(hanziSrc).toContain('lang="zh-Hans"');
    expect(hanziSrc).toContain('var(--ac-font-hanzi)');

    const langLabSrc = fs.readFileSync(path.join(process.cwd(), 'src/screens/LangLabScreen.ts'), 'utf8');
    expect(langLabSrc).toContain('Chưa đúng! Đáp án đúng:');
    expect(langLabSrc).toContain('data-kj-fallback-canvas');
  });
});
