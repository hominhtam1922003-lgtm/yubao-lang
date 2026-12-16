/**
 * Phễu Đón Người Mới Siêu Gọn ≤ 2 Màn (< 60 giây) & Khai Báo Band Tuổi Ngay Màn Đầu (`OnboardingScreen.ts` — YL-010 & DT2-001):
 * - Khách học trước, xin tài khoản sau (0 tường đăng nhập).
 * - Màn 1 (duy nhất bắt buộc): Chọn Nhóm tuổi BẮT BUỘC (4–6 / 7–11 / 12+ / Người lớn) + Ngôn ngữ (mặc định ZH)
 *   → Chạm "Vào Bài 1 ngay →" để vào thẳng câu hỏi đầu tiên của Bài 1 chỉ với ≤ 2 lần chạm (< 60 giây)!
 * - Màn 2 (tuỳ chọn): Chọn trình độ 1–5 hoặc làm Kiểm tra xếp cấp nhanh cho người đã biết trước.
 */

import { renderMemoryFallbackBannerHtml } from '../components/AppShell';
import { BRAND_MARK_SVG, renderLangFlagSvg, UI_STROKE_ICONS } from '../components/uiFlags';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import {
  getAllAgeBandPolicies,
  isChildAgeBand,
  normalizeAgeBand,
  resolveSafeTrackForSettings,
  type AgeBand,
} from '../services/ageBandPolicy';
import { getAuthState, triggerBackgroundSync } from '../services/authService';
import {
  CURRENT_ONBOARDING_VERSION,
  type ActiveLanguage,
  type CurriculumTrack,
  type DailyGoalMinutes,
  type LearningGoalId,
} from '../services/db';
import { applyLangPlacementStage, saveLangActiveStage } from '../services/langProgressStore';
import { ensureFamilyRosterInitialized, syncActiveProfileMetaFromSettings } from '../services/parentProfileStore';
import {
  preloadLangAudioManifest,
  setJapaneseFuriganaEnabled,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import { applyAccessibilityDocumentClasses, getAccessibilityPrefs, setFontScale } from '../services/accessibilityPrefs';
import { setHanziScriptMode } from '../utils/hanziScript';
import { bindInAppBrowserBanner, renderInAppBrowserBannerHtml } from '../services/platformEnv';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export const MAX_ONBOARDING_SCREENS = 2;

const LANG_CARDS: {
  id: ActiveLanguage;
  badge: string;
  name: string;
  sub: string;
  kidSub: string;
  samplePhrase: string;
  brand: string;
  deep: string;
  soft: string;
}[] = [
  {
    id: 'zh',
    badge: '中',
    name: 'Tiếng Trung',
    sub: 'Lộ trình toàn diện · Pinyin & giao tiếp',
    kidSub: 'Nghe & chạm hình tiếng Trung vui nhộn',
    samplePhrase: '你好！欢迎来到 Yubao。',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
  },
  {
    id: 'en',
    badge: 'EN',
    name: 'Tiếng Anh',
    sub: 'Lộ trình toàn diện · 44 âm IPA',
    kidSub: 'Nghe giọng chuẩn & chọn hình sinh động',
    samplePhrase: 'Hello! Welcome to Yubao Language Academy.',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
  },
  {
    id: 'ja',
    badge: '日',
    name: 'Tiếng Nhật',
    sub: 'Lộ trình toàn diện · Kana & Kanji',
    kidSub: 'Nghe tiếng Nhật & làm quen chào hỏi',
    samplePhrase: 'こんにちは！はじめまして。',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
  },
];

const LEVELS = [
  { bars: 1, title: 'Mới bắt đầu hoàn toàn', sub: 'Bắt đầu từ những từ đơn đầu tiên, luôn bật phiên âm' },
  { bars: 2, title: 'Biết vài từ & câu chào cơ bản', sub: 'Hiểu chào hỏi, số đếm, tự giới thiệu ngắn' },
  { bars: 3, title: 'Giao tiếp tình huống quen thuộc', sub: 'Gọi món, mua sắm, hỏi đường, lịch trình hằng ngày' },
  { bars: 4, title: 'Đọc hiểu & trò chuyện nhiều chủ đề', sub: 'Đời sống, du lịch, kể chuyện, bày tỏ quan điểm' },
  { bars: 5, title: 'Khá vững, muốn trôi chảy hơn', sub: 'Luyện sắc thái tự nhiên' },
];

const GOALS: { min: DailyGoalMinutes; label: string }[] = [
  { min: 5, label: 'Nhẹ' },
  { min: 10, label: 'Vừa' },
  { min: 15, label: 'Đều đặn' },
  { min: 20, label: 'Chắc' },
  { min: 30, label: 'Tăng tốc' },
  { min: 45, label: 'Chuyên sâu' },
  { min: 60, label: 'Cấp tốc' },
];

const LEARNING_GOAL_OPTIONS: Array<{
  id: LearningGoalId;
  titleZh: string;
  titleEn: string;
  titleJa: string;
  subVi: string;
  zhOnly?: boolean;
}> = [
  {
    id: 'hsk_full',
    titleZh: 'Trọn bộ giáo trình chuẩn',
    titleEn: 'Trọn bộ 4 kỹ năng chuẩn',
    titleJa: 'Trọn bộ giáo trình chuẩn',
    subVi: 'Lộ trình bài bản từ cơ bản đến chuyên sâu',
  },
  {
    id: 'work_business',
    titleZh: 'Đi làm · Kinh doanh',
    titleEn: 'Công sở · Phỏng vấn',
    titleJa: 'Đi làm · Kaisha',
    subVi: 'Giao tiếp đối tác, công xưởng, email',
  },
  {
    id: 'travel_crash',
    titleZh: 'Du lịch · Cấp tốc 14 ngày',
    titleEn: 'Du lịch · Cấp tốc 14 ngày',
    titleJa: 'Du lịch · Cấp tốc 14 ngày',
    subVi: 'Nghe nói sinh tồn, đặt món, hỏi đường',
  },
  {
    id: 'daily_life',
    titleZh: 'Đời sống · Phim & Nhạc',
    titleEn: 'Giao tiếp · Phim & Nhạc',
    titleJa: 'Đời sống · Anime & Nhạc',
    subVi: 'Học tự nhiên qua hội thoại & SingLab',
  },
  {
    id: 'taiwan_trad',
    titleZh: 'Phồn thể · Đài Loan',
    titleEn: 'Phồn thể · Đài Loan',
    titleJa: 'Phồn thể · Đài Loan',
    subVi: 'Tự động bật chữ Phồn thể ngay từ Bài 1',
    zhOnly: true,
  },
  {
    id: 'study_abroad',
    titleZh: 'Du học · Học bổng',
    titleEn: 'Du học · Học thuật',
    titleJa: 'Du học Nhật Bản',
    subVi: 'Đọc sâu, viết chuẩn & luyện thi',
  },
];

function renderSignalBars(bars: number, color: string): string {
  const hs = [7, 11, 15, 19, 24];
  return `<div style="display:flex;align-items:flex-end;gap:4px;height:26px;flex:none;">
    ${hs
      .map(
        (h, i) =>
          `<span style="width:6px;height:${h}px;border-radius:3px;background:${i < bars ? color : 'var(--ac-border-strong)'};"></span>`,
      )
      .join('')}
  </div>`;
}

function resolveLevelStartPlan(
  lang: ActiveLanguage,
  level: number,
  ageBand: AgeBand,
  autostart = false,
): { stage: 1 | 2 | 3 | 4; lessonHref: string; shortTitle: string; descVi: string } {
  const suffix = autostart ? '?autostart=1' : '';
  if (ageBand === '4-6') {
    return {
      stage: 1,
      lessonHref: `${lang === 'zh' ? '#/duo/unit/1/1' : `#/${lang}/lesson/1/1`}${suffix}`,
      shortTitle: 'Bài 1 · Nghe & Chạm hình',
      descVi: 'chế độ 4–6 tuổi: 2–3 từ lõi, nghe tiếng + chạm hình lớn, không bắt viết nét hay gõ chữ',
    };
  }
  if (level >= 5 && ageBand === 'adult') {
    return {
      stage: 4,
      lessonHref: `${lang === 'zh' ? '#/duo/unit/25/1' : `#/${lang}/lesson/13/1`}${suffix}`,
      shortTitle: 'Chặng 4 · Giao tiếp chuyên sâu',
      descVi: 'vào thẳng Chặng 4 giao tiếp chuyên sâu',
    };
  }
  if (level === 4) {
    return {
      stage: 3,
      lessonHref: `${lang === 'zh' ? '#/duo/unit/17/1' : `#/${lang}/lesson/9/1`}${suffix}`,
      shortTitle: 'Chặng 3 · Đọc hiểu & trò chuyện',
      descVi: 'vào thẳng Chặng 3 đọc hiểu & trò chuyện nhiều chủ đề',
    };
  }
  if (level === 3) {
    return {
      stage: 2,
      lessonHref: `${lang === 'zh' ? '#/duo/unit/9/1' : `#/${lang}/lesson/5/1`}${suffix}`,
      shortTitle: 'Chặng 2 · Giao tiếp hằng ngày',
      descVi: 'vào thẳng Chặng 2 giao tiếp đời sống hằng ngày',
    };
  }
  if (level === 2) {
    return {
      stage: 1,
      lessonHref: `${lang === 'zh' ? '#/duo/unit/2/1' : `#/${lang}/lesson/2/1`}${suffix}`,
      shortTitle: 'Cấp 1 · Chủ đề 2',
      descVi: 'vào ngay Chủ đề 2 kèm đủ bài ghép câu & phiên âm',
    };
  }
  return {
    stage: 1,
    lessonHref: `${lang === 'zh' ? '#/duo/unit/1/1' : `#/${lang}/lesson/1/1`}${suffix}`,
    shortTitle: 'Bài 1 · Chào hỏi đầu tiên',
    descVi: 'vào thẳng Bài 1 dưới 60 giây, mặc định bật phiên âm hỗ trợ',
  };
}

const OB_DRAFT_SESSION_KEY = 'yubao-onboarding-draft-v1';

interface OnboardingDraftState {
  step?: 0 | 1;
  selectedLang?: ActiveLanguage;
  selectedAgeBand?: AgeBand | null;
  selectedLevel?: number;
  selectedGoal?: DailyGoalMinutes;
  selectedLearningGoal?: LearningGoalId;
  entryMode?: 'scratch' | 'placement';
}

function loadOnboardingDraft(): OnboardingDraftState {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(OB_DRAFT_SESSION_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as OnboardingDraftState;
  } catch {
    return {};
  }
}

function saveOnboardingDraft(d: OnboardingDraftState): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(OB_DRAFT_SESSION_KEY, JSON.stringify(d));
  } catch {
    // ignore private mode
  }
}

function clearOnboardingDraft(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(OB_DRAFT_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function renderOnboardingScreen(root: HTMLElement): Promise<() => void> {
  const settings = await ensureSettings();
  void Promise.all([
    preloadLangAudioManifest('zh').catch(() => {}),
    preloadLangAudioManifest('en').catch(() => {}),
    preloadLangAudioManifest('ja').catch(() => {}),
  ]);
  const draft = loadOnboardingDraft();
  // Tối đa 2 màn: step 0 (Màn 1: Band tuổi + Ngôn ngữ + Vào Bài 1 ngay) | step 1 (Màn 2 tuỳ chọn: Trình độ / Xếp cấp)
  let step: 0 | 1 = draft.step === 1 ? 1 : 0;
  let selectedLang: ActiveLanguage = draft.selectedLang ?? settings.activeLang ?? 'zh';
  let selectedAgeBand: AgeBand | null = normalizeAgeBand(draft.selectedAgeBand) ?? normalizeAgeBand(settings.ageBand) ?? null;
  let ageBandError = '';
  let selectedLevel = typeof draft.selectedLevel === 'number' ? draft.selectedLevel : settings.startingLevel ?? 1;
  let selectedGoal: DailyGoalMinutes = draft.selectedGoal ?? settings.dailyGoalMinutes ?? 10;
  let selectedLearningGoal: LearningGoalId =
    draft.selectedLearningGoal ?? settings.learningGoal ?? 'daily_life';
  let entryMode: 'scratch' | 'placement' = draft.entryMode === 'placement' ? 'placement' : 'scratch';

  const persistDraft = () => {
    saveOnboardingDraft({
      step,
      selectedLang,
      selectedAgeBand,
      selectedLevel,
      selectedGoal,
      selectedLearningGoal,
      entryMode,
    });
  };

  const navigateHashForce = (targetHash: string) => {
    if (window.location.hash === targetHash) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      window.location.hash = targetHash;
    }
  };

  const commitAndGo = async (target: 'lesson1' | 'foundation' | 'placement' | 'path', autostart = false) => {
    if (!selectedAgeBand) {
      step = 0;
      ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi vào học.';
      render();
      return;
    }
    const band = selectedAgeBand;
    const isChild = isChildAgeBand(band);
    const effectiveLevel = band === '4-6' ? 1 : band === '7-11' ? Math.min(2, selectedLevel) : selectedLevel;
    const startPlan = resolveLevelStartPlan(selectedLang, effectiveLevel, band, autostart);
    const rawTrack: CurriculumTrack = 'co-ban';
    const chosenTrack = resolveSafeTrackForSettings(rawTrack, { ageBand: band });
    // YL-014: Người mới / Chặng 1 mặc định luôn BẬT Pinyin & Furigana!
    const chosenPinyinMode = effectiveLevel >= 5 && !isChild ? 'new' : 'all';
    if (selectedLang === 'ja') {
      setJapaneseFuriganaEnabled(true);
    }
    if (selectedLang === 'zh' && !isChild) {
      setHanziScriptMode(selectedLearningGoal === 'taiwan_trad' ? 'traditional' : 'simplified');
    }
    if (selectedLang === 'en' || selectedLang === 'ja') {
      saveLangActiveStage(selectedLang, startPlan.stage);
      if (startPlan.stage > 1) {
        applyLangPlacementStage(selectedLang, startPlan.stage, []);
      }
    }
    const effectiveGoal: LearningGoalId = isChild ? 'kids' : selectedLearningGoal;
    const saved = await saveSettings({
      activeLang: selectedLang,
      ageBand: band,
      sessionLimitMinutes: undefined,
      reason: isChild ? 'kids' : effectiveGoal,
      learningGoal: effectiveGoal,
      startingLevel: effectiveLevel,
      dailyGoalMinutes: band === '4-6' ? 5 : selectedGoal,
      track: chosenTrack,
      pinyinMode: chosenPinyinMode,
      voiceCloudAllowed: !isChild,
      onboardingDone: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    });
    // Wave 15 (#1 & #8): Đồng bộ 1 nguồn sự thật hồ sơ gia đình + xoá bộ nhớ Chặng cũ tránh rơi vào chặng trống
    await ensureFamilyRosterInitialized().catch(() => {});
    syncActiveProfileMetaFromSettings(saved);
    try {
      if (typeof sessionStorage !== 'undefined') {
        for (const k of Object.keys(sessionStorage)) {
          if (
            k.startsWith('yubao-zh-active-stage-v1:') ||
            k.startsWith('yubao-lang-active-stage-v1:') ||
            k.startsWith('yubao-lib-stage-')
          ) {
            sessionStorage.removeItem(k);
          }
        }
      }
    } catch {
      // ignore private mode
    }
    if (selectedLang === 'en' || selectedLang === 'ja') {
      saveLangActiveStage(selectedLang, startPlan.stage);
    }
    clearOnboardingDraft();
    void triggerBackgroundSync('Onboarding:finish');
    if (target === 'foundation' && band !== '4-6') {
      const f0Href =
        selectedLang === 'zh'
          ? '#/duo/foundation/1'
          : selectedLang === 'en'
            ? '#/en/foundation/1'
            : '#/ja/foundation/1';
      navigateHashForce(f0Href);
    } else if (target === 'lesson1') {
      navigateHashForce(startPlan.lessonHref);
    } else if (target === 'placement' && band !== '4-6') {
      navigateHashForce(
        selectedLang === 'zh' ? '#/duo/placement' : selectedLang === 'en' ? '#/en/placement' : '#/ja/placement',
      );
    } else {
      navigateHashForce(selectedLang === 'zh' ? '#/path' : `#/${selectedLang}/path`);
    }
  };

  const render = () => {
    persistDraft();
    const langMeta = LANG_CARDS.find((l) => l.id === selectedLang) ?? LANG_CARDS[0];
    // Wave 15 (#5): Dùng --ac-surface (biến nền thẻ thật) để chế độ tối giữ tương phản cao
    const accentStyle = `--ac-brand:${langMeta.brand};--ac-brand-deep:${langMeta.deep};--ac-brand-soft:color-mix(in srgb, ${langMeta.brand} 16%, var(--ac-surface));--ac-brand-text:var(--ac-ink);`;
    const policies = getAllAgeBandPolicies();
    const canContinue = selectedAgeBand !== null;
    const isReonboarding = Boolean(settings.onboardingDone);
    const currentPathHref = (settings.activeLang ?? 'zh') === 'zh' ? '#/path' : `#/${settings.activeLang}/path`;

    let contentHtml = '';

    if (step === 0) {
      const curAuth = getAuthState();
      contentHtml = `
        <div data-ob-screen="1" style="max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:18px;">
          <header style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:11px;">
              <span class="ac-brand-mark" style="background:#0E7C66;box-shadow:0 3px 0 #095C4C;">${BRAND_MARK_SVG}</span>
              <div>
                <div style="font-size:17px;font-weight:800;color:var(--ac-ink);line-height:1.15;">Yubao Lang</div>
                <div style="font-size:12px;color:var(--ac-muted);font-weight:600;">Lộ trình Hoa · Anh · Nhật cá nhân hóa cho người Việt</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${
                curAuth.kind !== 'signed-in'
                  ? `<button type="button" class="btn btn-sm btn-soft" data-ob-login style="border-color:var(--ac-brand);color:var(--ac-brand-text);">Đăng nhập</button>`
                  : `<span class="yw-room-pill" style="font-size:11.5px;">Đã đăng nhập</span>`
              }
              <a href="#/for-parents" class="btn btn-sm btn-soft" data-ob-for-parents>Dành cho phụ huynh</a>
            </div>
          </header>

          <section class="clay-card" style="padding:22px 20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="yw-room-pill">Bước 1/2 · Hồ sơ &amp; Ngôn ngữ</span>
              <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Miễn phí · Không quảng cáo · Không phạt Tim</span>
            </div>
            <h1 style="margin:4px 0 6px;font-size:25px;font-weight:800;color:var(--ac-ink);">Ai sẽ học trên hồ sơ này?</h1>
            <p style="margin:0 0 14px;font-size:14px;color:var(--ac-muted);">Chọn nhóm tuổi (bắt buộc) để mở đúng chế độ nghe–chạm, thời lượng nghỉ và nội dung phù hợp.</p>
            ${
              isReonboarding
                ? `<div data-ob-reonboard-warn style="margin-bottom:14px;padding:10px 13px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13px;line-height:1.5;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                     <span>${UI_STROKE_ICONS.warn} <strong>Bạn đang thiết lập lại hồ sơ đang học:</strong> Đổi nhóm tuổi hoặc ngôn ngữ sẽ cập nhật chế độ học, giới hạn phiên và chặng hiển thị của hồ sơ hiện tại (đã chọn sẵn cài đặt hiện tại ở dưới; dữ liệu đã học vẫn được giữ an toàn).</span>
                     <a href="${currentPathHref}" class="btn btn-sm btn-soft" data-ob-keep-current>Giữ hiện tại &amp; về Lộ trình</a>
                   </div>`
                : ''
            }

            <div role="radiogroup" aria-label="Chọn nhóm tuổi" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin-bottom:14px;">
              ${policies
                .map((p) => {
                  const active = selectedAgeBand === p.band;
                  return `
                    <button
                      type="button"
                      role="radio"
                      aria-checked="${active}"
                      class="yw-match-card ${active ? 'is-selected' : ''}"
                      data-ob-age-band="${p.band}"
                      style="padding:14px 13px;align-items:flex-start;text-align:left;min-height:104px;${active ? `border-color:${p.badgeColor};border-bottom-color:${p.badgeColor};background:color-mix(in srgb, ${p.badgeColor} 16%, var(--ac-surface));` : ''}"
                    >
                      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-bottom:5px;">
                        <span class="yb-ob-age-pill" style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;color:var(--ac-ink);background:color-mix(in srgb, ${p.badgeColor} 16%, var(--ac-bg-soft));border:1px solid ${p.badgeColor}88;">${escapeHtml(p.shortLabelVi)}</span>
                        <span style="font-size:11px;font-weight:700;color:var(--ac-muted);">${p.defaultSessionLimitMinutes}p</span>
                      </div>
                      <div style="font-size:14.5px;font-weight:800;color:var(--ac-ink);margin-bottom:3px;">${escapeHtml(p.labelVi)}</div>
                      <div style="font-size:11.5px;color:var(--ac-muted);line-height:1.4;font-weight:600;">${escapeHtml(p.descVi)}</div>
                    </button>
                  `;
                })
                .join('')}
            </div>

            ${
              ageBandError
                ? `<div data-ob-age-error role="alert" style="margin-bottom:12px;padding:10px 13px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;">${escapeHtml(ageBandError)}</div>`
                : ''
            }

            <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin:10px 0 8px;">Ngôn ngữ bắt đầu (mặc định Tiếng Trung — đổi bất kỳ lúc nào):</div>
            <div role="radiogroup" aria-label="Chọn ngôn ngữ học" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px;margin-bottom:18px;">
              ${LANG_CARDS.map((l) => {
                const active = selectedLang === l.id;
                const isKid = selectedAgeBand ? isChildAgeBand(selectedAgeBand) : false;
                return `
                  <div class="yw-match-card ${active ? 'is-selected' : ''}" data-ob-lang-card="${l.id}" role="radio" aria-checked="${active ? 'true' : 'false'}" tabindex="0" style="padding:13px 14px;align-items:flex-start;text-align:left;cursor:pointer;${active ? `border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);box-shadow:0 0 0 2px var(--ac-brand-ring);` : ''}">
                    <div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                      <button type="button" data-ob-lang="${l.id}" aria-pressed="${active ? 'true' : 'false'}" style="flex:1;display:flex;align-items:center;gap:9px;background:transparent;border:none;padding:0;cursor:pointer;text-align:left;font:inherit;color:inherit;">
                        <span style="width:36px;height:36px;border-radius:10px;background:var(--ac-surface);border:1.5px solid ${active ? 'var(--ac-brand)' : 'var(--ac-border)'};display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${renderLangFlagSvg(l.id)}</span>
                        <span style="font-size:16px;font-weight:800;color:var(--ac-ink);">${escapeHtml(l.name)}</span>
                      </button>
                      <button type="button" class="btn btn-sm btn-soft" data-ob-hear="${l.id}" style="padding:4px 9px;font-size:11.5px;flex-shrink:0;">${UI_STROKE_ICONS.speaker}<span>Nghe thử</span></button>
                    </div>
                    <div style="font-size:12px;color:var(--ac-muted);">${escapeHtml(isKid ? l.kidSub : l.sub)}</div>
                  </div>
                `;
              }).join('')}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-soft" data-ob-start ${canContinue ? '' : 'disabled'} style="${selectedAgeBand === '4-6' ? 'min-height:76px;font-size:17px;' : ''}">
                Học thử Bài 1 ngay →
              </button>
              <button type="button" class="btn ${canContinue ? 'btn-comm' : 'btn-soft'}" data-ob-next ${canContinue ? '' : 'disabled'} style="min-width:240px;${selectedAgeBand === '4-6' ? 'min-height:76px;font-size:18px;' : 'padding:13px 22px;font-size:15.5px;'}">
                Tiếp tục · Chọn trình độ →
              </button>
            </div>
            ${
              !canContinue
                ? `<div style="font-size:12px;font-weight:600;color:var(--ac-muted);margin-top:8px;text-align:right;">Chọn 1 nhóm tuổi ở trên để tiếp tục chọn trình độ &amp; vào màn hình chính.</div>`
                : ''
            }
          </section>
        </div>
      `;
    } else {
      const band: AgeBand = selectedAgeBand ?? 'adult';
      const isPreschool = band === '4-6';
      const isPrimaryKid = band === '7-11';
      const startPlan = resolveLevelStartPlan(
        selectedLang,
        isPreschool ? 1 : isPrimaryKid ? Math.min(2, selectedLevel) : selectedLevel,
        band,
        true,
      );

      contentHtml = `
        <div data-ob-screen="2" style="max-width:760px;margin:0 auto;">
          <div class="focus-topbar" style="margin-bottom:18px;">
            <button type="button" class="ac-exit-btn" data-ob-back aria-label="Quay lại">←</button>
            <div class="progress-track"><div class="progress-fill" style="--p:1;background:var(--ac-brand);"></div></div>
            <span style="font-size:13px;font-weight:800;color:var(--ac-muted);min-width:40px;text-align:right;">2/2</span>
          </div>

          ${
            isPreschool
              ? `<section class="clay-card" style="padding:24px;text-align:center;">
                  <div class="yw-room-pill" style="margin-bottom:10px;">Chế độ 4–6 tuổi · Nghe & Chạm hình lớn</div>
                  <h1 style="margin:0 0 8px;font-size:25px;font-weight:800;color:var(--ac-ink);">Sẵn sàng vào Bài 1 ${escapeHtml(langMeta.name)}!</h1>
                  <p style="margin:0 0 18px;font-size:14.5px;color:var(--ac-muted);">Bé nghe tiếng và chạm hình lớn (2–3 từ mỗi bài), không bắt viết nét hay gõ chữ, nghỉ vui sau 8 phút.</p>
                  <div style="display:flex;flex-direction:column;gap:10px;max-width:340px;margin:0 auto;">
                    <button type="button" class="btn btn-comm" data-ob-launch style="min-height:76px;font-size:18px;width:100%;">Vào Bài 1 ngay →</button>
                    <button type="button" class="btn btn-sm btn-soft" data-ob-skip-path>Xem Lộ trình trước</button>
                  </div>
                </section>`
              : `<section class="clay-card" style="padding:22px;">
                  <h1 style="margin:0 0 6px;font-size:24px;font-weight:800;color:var(--ac-ink);">Chọn điểm xuất phát cho ${escapeHtml(langMeta.name)}</h1>
                  <p style="margin:0 0 16px;font-size:13.5px;color:var(--ac-muted);">Chọn nhanh trình độ rồi vào học ngay — bạn có thể đổi lại bất kỳ lúc nào.</p>

                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:9px;margin-bottom:16px;">
                    ${(isPrimaryKid ? LEVELS.slice(0, 2) : LEVELS)
                      .map(
                        (lv) => `
                      <button type="button" class="yw-match-card ${selectedLevel === lv.bars ? 'is-selected' : ''}" data-ob-level="${lv.bars}" style="padding:11px 13px;flex-direction:row;justify-content:flex-start;gap:11px;text-align:left;${selectedLevel === lv.bars ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                        ${renderSignalBars(lv.bars, langMeta.brand)}
                        <div>
                          <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lv.title)}</div>
                          <div style="font-size:11.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(lv.sub)}</div>
                        </div>
                      </button>
                    `,
                      )
                      .join('')}
                  </div>

                  ${
                    !isPrimaryKid
                      ? `<div style="margin-bottom:14px;">
                          <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Mục tiêu học của bạn:</div>
                          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin-bottom:14px;">
                            ${LEARNING_GOAL_OPTIONS.filter((g) => !g.zhOnly || selectedLang === 'zh')
                              .map((g) => {
                                const active = selectedLearningGoal === g.id;
                                const title =
                                  selectedLang === 'zh' ? g.titleZh : selectedLang === 'en' ? g.titleEn : g.titleJa;
                                return `<button type="button" class="yw-match-card ${active ? 'is-selected' : ''}" data-ob-learning-goal="${g.id}" style="padding:10px 12px;align-items:flex-start;text-align:left;${active ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                                  <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">${escapeHtml(title)}</div>
                                  <div style="font-size:11.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(g.subVi)}</div>
                                </button>`;
                              })
                              .join('')}
                          </div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                              <span style="font-size:13px;font-weight:800;color:var(--ac-muted);">Mỗi ngày:</span>
                              ${GOALS.map(
                                (g) => `
                                <button type="button" class="btn btn-sm ${selectedGoal === g.min ? 'btn-comm' : 'btn-soft'}" data-ob-goal="${g.min}" style="padding:5px 10px;">${g.min}p · ${g.label}</button>
                              `,
                              ).join('')}
                            </div>
                            ${(() => {
                              const isLarge = getAccessibilityPrefs().fontScale === 'large';
                              return `<button type="button" class="btn btn-sm ${isLarge ? 'btn-comm' : 'btn-soft'}" data-ob-large-font aria-pressed="${isLarge ? 'true' : 'false'}" style="padding:5px 11px;">${isLarge ? 'Chữ to 55+: ĐANG BẬT' : 'Bật chữ to (55+)'}</button>`;
                            })()}
                          </div>
                        </div>`
                      : ''
                  }

                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:20px;">
                    <button type="button" class="yw-match-card ${entryMode === 'scratch' ? 'is-selected' : ''}" data-ob-entry="scratch" style="padding:16px;align-items:flex-start;text-align:left;${entryMode === 'scratch' ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                      <div style="font-size:16px;font-weight:800;color:var(--ac-ink);">${selectedLevel <= 1 ? 'Bắt đầu từ Bài 1 ngay' : `Vào thẳng ${escapeHtml(startPlan.shortTitle)}`}</div>
                      <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:4px;">${escapeHtml(startPlan.descVi.charAt(0).toUpperCase() + startPlan.descVi.slice(1))}.</div>
                    </button>

                    <button type="button" class="yw-match-card ${entryMode === 'placement' ? 'is-selected' : ''}" data-ob-entry="placement" style="padding:16px;align-items:flex-start;text-align:left;${entryMode === 'placement' ? 'border-color:#8B5CF6;border-bottom-color:#6D28D9;background:var(--ac-purple-soft);' : ''}">
                      <div style="font-size:16px;font-weight:800;color:var(--ac-ink);">Kiểm tra xếp cấp nhanh</div>
                      <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:4px;">Làm nhanh vài câu để mở khoá đúng cấp độ nếu bạn đã học trước.</div>
                    </button>
                  </div>

                  ${
                    getAuthState().kind === 'signed-in'
                      ? `<div style="padding:12px 15px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);margin-bottom:18px;font-size:13px;font-weight:700;color:var(--ac-ink);">
                          Đã đăng nhập tài khoản · Mọi tiến trình học sẽ tự động đồng bộ đám mây trên các thiết bị.
                        </div>`
                      : `<div data-ob-account-choice style="padding:14px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:18px;">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                            <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Lưu &amp; đồng bộ tiến trình học</div>
                            <span style="font-size:11.5px;font-weight:700;color:var(--ac-brand-text);">Khuyên dùng để không mất dữ liệu</span>
                          </div>
                          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;">
                            <div style="padding:12px 13px;border-radius:13px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);display:flex;flex-direction:column;gap:8px;justify-content:space-between;">
                              <div>
                                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Đăng nhập / Tạo tài khoản</div>
                                <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.45;margin-top:3px;">Đồng bộ toàn bộ tiến trình, chuỗi ngày, thẻ ôn FSRS &amp; phân tích điểm yếu qua Điện thoại · iPad · Laptop — không bao giờ mất dữ liệu.</div>
                              </div>
                              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                                <button type="button" class="btn btn-sm btn-comm" data-ob-signup>Tạo tài khoản</button>
                                <button type="button" class="btn btn-sm btn-soft" data-ob-login>Đăng nhập</button>
                              </div>
                            </div>
                            <div style="padding:12px 13px;border-radius:13px;background:var(--ac-surface);border:1.5px solid var(--ac-border);display:flex;flex-direction:column;gap:6px;justify-content:space-between;">
                              <div>
                                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Học chế độ Khách (vào ngay)</div>
                                <div style="font-size:12px;color:var(--ac-muted);line-height:1.45;margin-top:3px;">Tiến độ chỉ lưu tạm trên trình duyệt hiện tại và <strong>có thể bị mất</strong> khi xóa dữ liệu web hoặc đổi máy. Bạn có thể đăng nhập &amp; chuyển tiến trình sang tài khoản bất kỳ lúc nào.</div>
                              </div>
                            </div>
                          </div>
                        </div>`
                  }

                  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-soft" data-ob-launch>
                        ${entryMode === 'placement' ? 'Làm bài xếp cấp ngay' : `Vào thẳng ${escapeHtml(startPlan.shortTitle)}`}
                      </button>
                      ${
                        selectedLevel <= 1 && selectedAgeBand !== '4-6'
                          ? `<button type="button" class="btn btn-sm btn-soft" data-ob-foundation style="border-color:var(--ac-brand);color:var(--ac-brand-text);">
                              ${selectedLang === 'zh' ? 'Học Chặng 0 Pinyin trước' : selectedLang === 'en' ? 'Học Chặng 0 IPA trước' : 'Học Chặng 0 Kana trước'}
                            </button>`
                          : ''
                      }
                    </div>
                    <button type="button" class="btn btn-comm" data-ob-skip-path style="min-width:230px;padding:12px 20px;">
                      Vào Màn hình chính (Lộ trình) →
                    </button>
                  </div>
                </section>`
          }
        </div>
      `;
    }

    applyAccessibilityDocumentClasses();
    const inAppBannerHtml = renderInAppBrowserBannerHtml();
    const ramFallbackBannerHtml = renderMemoryFallbackBannerHtml();
    root.innerHTML = `
      <div class="yw-study-stage ob-landing-stage" style="${accentStyle}padding:20px 20px 48px;">
        <div style="max-width:780px;margin:0 auto;">${ramFallbackBannerHtml}${inAppBannerHtml}</div>
        ${contentHtml}
        <footer style="max-width:860px;margin:18px auto 0;text-align:center;font-size:12.5px;color:var(--ac-muted);">
          <a href="#/privacy" data-ob-privacy-link style="color:var(--ac-muted);font-weight:700;text-decoration:underline;">Chính sách bảo mật &amp; Dữ liệu trẻ em</a>
          ·
          <a href="#/terms" data-ob-terms-link style="color:var(--ac-muted);font-weight:700;text-decoration:underline;">Điều khoản &amp; Hoàn tiền</a>
          ·
          <a href="#/for-parents" style="color:var(--ac-muted);font-weight:700;text-decoration:underline;">Dành cho phụ huynh</a>
        </footer>
      </div>
    `;
    bindInAppBrowserBanner(root);

    const handleAfterAuth = () => {
      void (async () => {
        // Sau khi đăng nhập từ Onboarding, kiểm tra tài khoản đã có hồ sơ chưa:
        // - Đã hoàn tất trước đó -> vào thẳng Màn hình chính (Lộ trình) bằng navigateHashForce (tránh kẹt khi đang ở #/path)
        // - Chưa có hồ sơ nhưng đã chọn nhóm tuổi -> gọi commitAndGo('path') để lưu đầy đủ placedStage + cờ trẻ em + vào Lộ trình
        // - Chưa chọn nhóm tuổi (bấm Đăng nhập ở Bước 1 với tài khoản mới tinh) -> giữ ở Bước 1 nhắc chọn nhóm tuổi
        const [freshSettings] = await Promise.all([ensureSettings(), ensureProgress()]);
        if (freshSettings.onboardingDone && freshSettings.ageBand) {
          clearOnboardingDraft();
          const effectiveLang = freshSettings.activeLang ?? selectedLang;
          navigateHashForce(effectiveLang === 'zh' ? '#/path' : `#/${effectiveLang}/path`);
          return;
        }
        if (selectedAgeBand) {
          await commitAndGo('path', false);
          return;
        }
        step = 0;
        ageBandError = 'Đăng nhập thành công! Vui lòng chọn nhóm tuổi của người học để hoàn tất hồ sơ.';
        render();
      })();
    };

    root.querySelectorAll<HTMLElement>('[data-ob-signup]').forEach((b) => {
      b.addEventListener('click', () => {
        openAuthModalWithComplianceGate(selectedAgeBand ? { ageBand: selectedAgeBand } : { ageBand: 'adult' }, {
          initialTab: 'email',
          initialEmailMode: 'signup',
          titleVi: 'Đăng ký tài khoản Yubao Lang',
          subtitleVi: 'Tạo tài khoản bằng Google hoặc Email để đồng bộ tiến độ đám mây.',
          onSuccess: handleAfterAuth,
          onContinueGuest: () => {
            render();
          },
        });
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-login]').forEach((b) => {
      b.addEventListener('click', () => {
        openAuthModalWithComplianceGate(selectedAgeBand ? { ageBand: selectedAgeBand } : { ageBand: 'adult' }, {
          initialTab: 'google',
          initialEmailMode: 'login',
          titleVi: 'Đăng nhập tài khoản Yubao Lang',
          subtitleVi: 'Chọn Google hoặc Email để đồng bộ tiến độ.',
          onSuccess: handleAfterAuth,
        });
      });
    });

    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.addEventListener('click', (ev) => {
      if (!selectedAgeBand) {
        ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi vào học.';
        render();
        return;
      }
      const btn = ev.currentTarget as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.textContent = 'Đang mở Bài 1…';
      }
      void commitAndGo('lesson1', true);
    });
    root.querySelector('[data-ob-back]')?.addEventListener('click', () => {
      step = 0;
      render();
    });
    root.querySelector('[data-ob-next]')?.addEventListener('click', () => {
      if (!selectedAgeBand) {
        ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi tiếp tục.';
        render();
        return;
      }
      step = 1;
      render();
    });
    root.querySelectorAll<HTMLElement>('[data-ob-age-band]').forEach((b) => {
      b.addEventListener('click', () => {
        const band = normalizeAgeBand(b.dataset.obAgeBand);
        if (!band) return;
        selectedAgeBand = band;
        ageBandError = '';
        if (band === '4-6') {
          selectedLevel = 1;
          entryMode = 'scratch';
        }
        render();
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-ob-hear]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.obHear as ActiveLanguage;
        const meta = LANG_CARDS.find((x) => x.id === id);
        if (!meta) return;
        const wasPlaying = b.dataset.audioPlaying === '1';
        root.querySelectorAll<HTMLButtonElement>('[data-ob-hear]').forEach((other) => {
          other.removeAttribute('data-audio-playing');
          other.innerHTML = `${UI_STROKE_ICONS.speaker}<span>Nghe thử</span>`;
        });
        stopLangSpeech();
        if (wasPlaying) return;
        b.dataset.audioPlaying = '1';
        b.innerHTML = `${UI_STROKE_ICONS.stop}<span>Đang phát</span>`;
        const clearPlaying = () => {
          if (b.dataset.audioPlaying === '1') {
            b.removeAttribute('data-audio-playing');
            b.innerHTML = `${UI_STROKE_ICONS.speaker}<span>Nghe thử</span>`;
          }
        };
        const resetTimer = window.setTimeout(clearPlaying, 4500);
        const onEnd = () => {
          window.clearTimeout(resetTimer);
          clearPlaying();
        };
        if (id === 'en') {
          speakLangText('en', meta.samplePhrase, 0.95, onEnd, undefined, 'audio/en/c82bf3bf6d21.mp3');
        } else if (id === 'ja') {
          speakLangText('ja', meta.samplePhrase, 0.95, onEnd, undefined, 'audio/ja/96443de0c347.mp3');
        } else {
          speakChineseTts(meta.samplePhrase, 0.92, onEnd);
        }
      });
    });
    const selectLanguageAndReset = (nextLang: ActiveLanguage) => {
      if (selectedLang !== nextLang) {
        selectedLang = nextLang;
        // Audit P1: Đổi ngôn ngữ không giữ lại trình độ/chế độ từ ngôn ngữ cũ
        selectedLevel = 1;
        entryMode = 'scratch';
      }
      render();
    };
    root.querySelectorAll<HTMLElement>('[data-ob-lang-card]').forEach((card) => {
      const id = card.dataset.obLangCard as ActiveLanguage | undefined;
      if (!id) return;
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement | null)?.closest('[data-ob-hear]')) return;
        selectLanguageAndReset(id);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          if ((e.target as HTMLElement | null)?.closest('[data-ob-hear]')) return;
          e.preventDefault();
          selectLanguageAndReset(id);
        }
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-lang]').forEach((b) => {
      const id = b.dataset.obLang as ActiveLanguage | undefined;
      if (!id) return;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        selectLanguageAndReset(id);
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-level]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedLevel = Number(b.dataset.obLevel) || 1;
        entryMode = 'scratch';
        render();
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-goal]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedGoal = (Number(b.dataset.obGoal) || 10) as DailyGoalMinutes;
        render();
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-learning-goal]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = b.dataset.obLearningGoal as LearningGoalId | undefined;
        if (g) {
          selectedLearningGoal = g;
          render();
        }
      });
    });
    root.querySelector<HTMLButtonElement>('[data-ob-large-font]')?.addEventListener('click', () => {
      const cur = getAccessibilityPrefs().fontScale;
      setFontScale(cur === 'large' ? 'normal' : 'large');
      render();
    });
    root.querySelectorAll<HTMLElement>('[data-ob-entry]').forEach((b) => {
      b.addEventListener('click', () => {
        entryMode = (b.dataset.obEntry as 'scratch' | 'placement') ?? 'scratch';
        render();
      });
    });
    root.querySelector('[data-ob-launch]')?.addEventListener('click', () => {
      void commitAndGo(entryMode === 'placement' ? 'placement' : 'lesson1', true);
    });
    root.querySelector('[data-ob-skip-path]')?.addEventListener('click', () => {
      void commitAndGo('path', false);
    });
    root.querySelector('[data-ob-foundation]')?.addEventListener('click', () => {
      void commitAndGo('foundation', false);
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    if (document.querySelector('.yw-guidebook-modal')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (step === 0) {
      e.preventDefault();
      if (!selectedAgeBand) {
        ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi vào học.';
        render();
        return;
      }
      void commitAndGo('lesson1', true);
    }
  };
  window.addEventListener('keydown', onKey);

  // Nếu vừa quay về từ Google Redirect / Email OTP với bản nháp Onboarding đã chọn tuổi -> hoàn tất & vào Lộ trình ngay
  if (getAuthState().kind === 'signed-in' && !settings.onboardingDone && draft.selectedAgeBand && draft.step === 1) {
    void commitAndGo('path', false);
  } else {
    render();
  }
  return () => {
    window.removeEventListener('keydown', onKey);
    stopLangSpeech();
  };
}
