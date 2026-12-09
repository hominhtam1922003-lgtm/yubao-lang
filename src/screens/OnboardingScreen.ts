/**
 * Phễu Đón Người Mới Nhanh (< 60 giây) & Khai Báo Nhóm Tuổi Bắt Buộc (`OnboardingScreen.ts` — DT2-001):
 * - Khách học trước, xin tài khoản sau (Gradual Engagement — không tường đăng nhập).
 * - Bước 0: Màn hình chào ("Bắt đầu học ngay →" / Đăng nhập).
 * - Bước 1: Chọn Nhóm tuổi BẮT BUỘC (4–6 / 7–11 / 12+ / Người lớn) + Chọn Ngôn ngữ (Trung · Anh · Nhật).
 *   Không chọn nhóm tuổi thì không thể tiếp tục vào học!
 * - Bước 2: Điểm xuất phát phù hợp nhóm tuổi (vào bài 1 ngay < 60 giây; 12+ & Người lớn có thêm xếp cấp nhanh).
 */

import { openAuthModal } from '../components/AuthModal';
import {
  getAllAgeBandPolicies,
  isChildAgeBand,
  normalizeAgeBand,
  resolveSafeTrackForSettings,
  type AgeBand,
} from '../services/ageBandPolicy';
import { triggerBackgroundSync } from '../services/authService';
import { CURRENT_ONBOARDING_VERSION, type ActiveLanguage, type CurriculumTrack } from '../services/db';
import { exportMultiLangCloudSnapshot, saveLangActiveStage } from '../services/langProgressStore';
import { setJapaneseFuriganaEnabled, speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { exportDuoCloudSnapshot } from '../services/mistakeBank';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

const LANG_CARDS: {
  id: ActiveLanguage;
  badge: string;
  name: string;
  sub: string;
  kidSub: string;
  samplePhrase: string;
  sampleVi: string;
  brand: string;
  deep: string;
  soft: string;
}[] = [
  {
    id: 'zh',
    badge: '中',
    name: 'Tiếng Trung',
    sub: 'HSK 1–4 · 4 Thanh điệu · Giao tiếp hằng ngày',
    kidSub: 'Nghe & làm quen từ vựng tiếng Trung vui nhộn',
    samplePhrase: '你好！欢迎来到 Yubao。',
    sampleVi: 'Nǐ hǎo! Xin chào bạn!',
    brand: '#10B981',
    deep: '#059669',
    soft: '#ECFDF5',
  },
  {
    id: 'en',
    badge: 'EN',
    name: 'Tiếng Anh',
    sub: 'CEFR A1–B2 · 44 Âm IPA · Giọng US / UK',
    kidSub: 'Nghe giọng chuẩn & chọn hình sinh động',
    samplePhrase: 'Hello! Welcome to Yubao Language Academy.',
    sampleVi: 'Xin chào! Chào mừng đến với Yubao.',
    brand: '#2563EB',
    deep: '#1D4ED8',
    soft: '#EFF6FF',
  },
  {
    id: 'ja',
    badge: '日',
    name: 'Tiếng Nhật',
    sub: 'JLPT N5–N3 · 92 Kana · 100 Kanji Hán–Việt',
    kidSub: 'Nghe tiếng Nhật & làm quen từ chào hỏi dễ thương',
    samplePhrase: 'こんにちは！はじめまして。',
    sampleVi: 'Konnichiwa! Rất vui được gặp bạn.',
    brand: '#E11D48',
    deep: '#BE123C',
    soft: '#FFF1F2',
  },
];

const LEVELS = [
  { bars: 1, title: 'Mới bắt đầu hoàn toàn', sub: 'Chưa từng học qua ngôn ngữ này, bắt đầu từ những từ đơn đầu tiên' },
  { bars: 2, title: 'Biết vài từ & câu chào cơ bản', sub: 'Hiểu chào hỏi, số đếm, tự giới thiệu ngắn' },
  { bars: 3, title: 'Giao tiếp tình huống quen thuộc', sub: 'Gọi món, mua sắm, hỏi đường, lịch trình hằng ngày' },
  { bars: 4, title: 'Đọc hiểu & trò chuyện nhiều chủ đề', sub: 'Đời sống, du lịch, kể chuyện, bày tỏ quan điểm' },
  { bars: 5, title: 'Khá vững, muốn trôi chảy hơn', sub: 'Luyện sắc thái tự nhiên, ẩn phiên âm mặc định' },
];

const GOALS: { min: 5 | 10 | 15 | 20; label: string; rec?: boolean }[] = [
  { min: 5, label: 'Nhẹ nhàng' },
  { min: 10, label: 'Vừa phải', rec: true },
  { min: 15, label: 'Đều đặn' },
  { min: 20, label: 'Tăng tốc' },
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
): { stage: 1 | 2 | 3 | 4; lessonHref: string; shortTitle: string; descVi: string } {
  // Nhóm 4–6 vào thẳng bài 1 nghe & chạm hình (không bắt đi qua tường chữ lý thuyết Chặng 0)
  if (ageBand === '4-6') {
    return {
      stage: 1,
      lessonHref: lang === 'zh' ? '#/duo/unit/1/1' : `#/${lang}/lesson/1/1`,
      shortTitle: 'Bài 1 · Nghe & Chạm hình',
      descVi: 'chế độ 4–6 tuổi: 2–3 từ lõi mỗi bài, hướng dẫn bằng tiếng + hình lớn, không bắt viết nét hay gõ chữ',
    };
  }
  if (level >= 5 && ageBand === 'adult') {
    return {
      stage: 4,
      lessonHref: lang === 'zh' ? '#/duo/unit/25/1' : `#/${lang}/lesson/13/1`,
      shortTitle: lang === 'zh' ? 'Cấp 4 · HSK 4' : lang === 'en' ? 'Cấp 4 · CEFR B2' : 'Cấp 4 · JLPT N3',
      descVi:
        lang === 'zh'
          ? 'vào thẳng Chặng 4 giao tiếp chuyên sâu, ẩn Pinyin mặc định'
          : lang === 'en'
            ? 'vào thẳng Chặng 4 B2 chuyên sâu, luyện phản xạ tự nhiên'
            : 'vào thẳng Chặng 4 N3 chuyên sâu, ẩn Furigana mặc định',
    };
  }
  if (level === 4) {
    return {
      stage: 3,
      lessonHref: lang === 'zh' ? '#/duo/unit/17/1' : `#/${lang}/lesson/9/1`,
      shortTitle: lang === 'zh' ? 'Cấp 3 · HSK 3' : lang === 'en' ? 'Cấp 3 · CEFR B1' : 'Cấp 3 · JLPT N4–N3',
      descVi: 'vào thẳng Chặng 3 đọc hiểu & trò chuyện nhiều chủ đề',
    };
  }
  if (level === 3) {
    return {
      stage: 2,
      lessonHref: lang === 'zh' ? '#/duo/unit/9/1' : `#/${lang}/lesson/5/1`,
      shortTitle: lang === 'zh' ? 'Cấp 2 · HSK 2' : lang === 'en' ? 'Cấp 2 · CEFR A2' : 'Cấp 2 · JLPT N4',
      descVi: 'vào thẳng Chặng 2 giao tiếp đời sống hằng ngày, bỏ qua phần nhập môn',
    };
  }
  if (level === 2) {
    return {
      stage: 1,
      lessonHref: lang === 'zh' ? '#/duo/unit/2/1' : `#/${lang}/lesson/2/1`,
      shortTitle: 'Cấp 1 · Chủ đề 2',
      descVi: 'bỏ qua chào hỏi mở đầu, vào ngay Chủ đề 2 kèm đủ bài ghép câu & phiên âm',
    };
  }
  return {
    stage: 1,
    lessonHref: lang === 'zh' ? '#/duo/unit/1/1' : `#/${lang}/lesson/1/1`,
    shortTitle: 'Bài 1 · Chào hỏi đầu tiên',
    descVi: 'vào thẳng bài học đầu tiên trong chưa đầy 1 phút, luôn kèm âm thanh mẫu và phiên âm hỗ trợ',
  };
}

export async function renderOnboardingScreen(root: HTMLElement): Promise<() => void> {
  const settings = await ensureSettings();
  let step: 0 | 1 | 2 = 0;
  let previewLang: ActiveLanguage = settings.activeLang ?? 'zh';
  let selectedLang: ActiveLanguage = settings.activeLang ?? 'zh';
  let selectedAgeBand: AgeBand | null = normalizeAgeBand(settings.ageBand) ?? null;
  let ageBandError = '';
  let selectedLevel = settings.startingLevel ?? 1;
  let selectedGoal: 5 | 10 | 15 | 20 = settings.dailyGoalMinutes ?? 10;
  let entryMode: 'scratch' | 'placement' = 'scratch';

  const commitAndGo = async (target: 'lesson1' | 'placement' | 'path') => {
    if (!selectedAgeBand) {
      step = 1;
      ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi bắt đầu.';
      render();
      return;
    }
    const band = selectedAgeBand;
    const isChild = isChildAgeBand(band);
    const effectiveLevel = band === '4-6' ? 1 : band === '7-11' ? Math.min(2, selectedLevel) : selectedLevel;
    const startPlan = resolveLevelStartPlan(selectedLang, effectiveLevel, band);
    const rawTrack: CurriculumTrack = 'co-ban';
    const chosenTrack = resolveSafeTrackForSettings(rawTrack, { ageBand: band });
    const chosenPinyinMode = effectiveLevel >= 5 && !isChild ? 'off' : effectiveLevel === 4 && !isChild ? 'new' : 'all';
    if (selectedLang === 'ja') {
      setJapaneseFuriganaEnabled(isChild || effectiveLevel < 5);
    }
    if (selectedLang === 'en' || selectedLang === 'ja') {
      saveLangActiveStage(selectedLang, startPlan.stage);
    }
    await saveSettings({
      activeLang: selectedLang,
      ageBand: band,
      reason: isChild ? 'kids' : settings.reason ?? 'brain',
      startingLevel: effectiveLevel,
      dailyGoalMinutes: band === '4-6' ? 5 : selectedGoal,
      track: chosenTrack,
      pinyinMode: chosenPinyinMode,
      voiceCloudAllowed: !isChild,
      onboardingDone: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    });
    void triggerBackgroundSync('Onboarding:finish');
    if (target === 'lesson1') {
      window.location.hash = startPlan.lessonHref;
    } else if (target === 'placement' && band !== '4-6') {
      window.location.hash =
        selectedLang === 'zh' ? '#/duo/placement' : selectedLang === 'en' ? '#/en/placement' : '#/ja/placement';
    } else {
      window.location.hash = selectedLang === 'zh' ? '#/path' : `#/${selectedLang}/path`;
    }
  };

  const render = () => {
    const langMeta = LANG_CARDS.find((l) => l.id === selectedLang) ?? LANG_CARDS[0];
    const accentStyle = `--ac-brand:${langMeta.brand};--ac-brand-deep:${langMeta.deep};--ac-brand-soft:${langMeta.soft};--ac-brand-text:${langMeta.deep};`;
    const pct = step === 0 ? 0 : step === 1 ? 50 : 100;
    const policies = getAllAgeBandPolicies();

    const topProgress =
      step > 0
        ? `<div class="focus-topbar" style="max-width:740px;margin:0 auto 20px;">
             <button type="button" class="ac-exit-btn" data-ob-back aria-label="Quay lại">←</button>
             <div class="progress-track"><div class="progress-fill" style="--p:${pct / 100};background:var(--ac-brand);"></div></div>
             <span style="font-size:13px;font-weight:800;color:var(--ac-muted);min-width:40px;text-align:right;">${step}/2</span>
           </div>`
        : '';

    let contentHtml = '';

    if (step === 0) {
      const PREVIEW_SAMPLES: Record<
        ActiveLanguage,
        {
          tabLabel: string;
          dot: string;
          badge: string;
          term: string;
          termFont: string;
          termSize: string;
          reading: string;
          meaning: string;
          note: string;
          speakText: string;
          progressPct: number;
        }
      > = {
        zh: {
          tabLabel: '中文',
          dot: '#0F766E',
          badge: 'HSK 1 · Bài 1',
          term: '你好',
          termFont: 'var(--ac-font-hanzi)',
          termSize: '38px',
          reading: 'nǐ hǎo',
          meaning: 'Xin chào',
          note: 'Nghe mẫu rõ ràng, chạm để luyện từng âm tiết',
          speakText: '你好',
          progressPct: 68,
        },
        en: {
          tabLabel: 'English',
          dot: '#2563EB',
          badge: 'CEFR A1 · Giao tiếp',
          term: "How's it going?",
          termFont: 'var(--ac-font-ui)',
          termSize: '26px',
          reading: '/haʊz ɪt ˈɡoʊɪŋ/',
          meaning: 'Dạo này bạn sao rồi?',
          note: 'Nghe giọng chuẩn, luyện phản xạ tự nhiên từng câu ngắn',
          speakText: "How's it going?",
          progressPct: 54,
        },
        ja: {
          tabLabel: '日本語',
          dot: '#E11D48',
          badge: 'JLPT N5 · Chào hỏi',
          term: 'おはよう',
          termFont: 'var(--ac-font-hanzi)',
          termSize: '32px',
          reading: 'ohayō',
          meaning: 'Chào buổi sáng',
          note: 'Luyện nghe & phản xạ từ đơn giản trước, không áp lực',
          speakText: 'おはよう',
          progressPct: 76,
        },
      };
      const sample = PREVIEW_SAMPLES[previewLang];
      contentHtml = `
        <div style="max-width:1040px;margin:0 auto;min-height:calc(100dvh - 32px);display:flex;flex-direction:column;justify-content:space-between;padding:8px 0;">
          <header style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:11px;">
              <span class="ac-brand-mark" style="background:#0F766E;box-shadow:0 3px 0 #115E59;">玉</span>
              <div>
                <div style="font-size:17px;font-weight:700;color:var(--ac-ink);letter-spacing:-0.015em;line-height:1.15;">Yubao Lang</div>
                <div style="font-size:11.5px;color:var(--ac-muted);font-weight:500;">Học đa ngôn ngữ cho trẻ em & người lớn</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <a href="#/for-parents" class="btn btn-sm btn-soft" data-ob-for-parents style="font-size:12px;padding:5px 12px;">Dành cho phụ huynh</a>
              <span style="font-size:12px;font-weight:600;color:var(--ac-muted);background:var(--ac-surface);border:1px solid var(--ac-border);padding:5px 12px;border-radius:999px;">Miễn phí · Không quảng cáo</span>
            </div>
          </header>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:56px;align-items:center;padding:12px 0;">
            <div style="display:flex;justify-content:center;">
              <div class="ob-showcase-card">
                <div class="ob-lang-tabs" role="tablist" aria-label="Xem thử ngôn ngữ">
                  ${(['zh', 'en', 'ja'] as const).map((code) => {
                    const item = PREVIEW_SAMPLES[code];
                    const active = previewLang === code;
                    return `<button type="button" role="tab" aria-selected="${active}" class="ob-lang-tab ${active ? 'is-active' : ''}" data-ob-preview-lang="${code}">
                      <span style="width:7px;height:7px;border-radius:50%;background:${item.dot};display:inline-block;"></span>
                      <span>${item.tabLabel}</span>
                    </button>`;
                  }).join('')}
                </div>

                <div class="ob-sample-pane">
                  <svg class="ob-sample-grid-bg" viewBox="0 0 120 120" fill="none" aria-hidden="true">
                    <rect x="6" y="6" width="108" height="108" rx="12" stroke="#9CA3AF" stroke-width="1" stroke-dasharray="4 4"/>
                    <line x1="60" y1="6" x2="60" y2="114" stroke="#9CA3AF" stroke-width="1" stroke-dasharray="4 4"/>
                    <line x1="6" y1="60" x2="114" y2="60" stroke="#9CA3AF" stroke-width="1" stroke-dasharray="4 4"/>
                  </svg>

                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:16px;position:relative;">
                    <span style="font-size:11.5px;font-weight:600;color:${sample.dot};background:rgba(15,118,110,0.08);padding:4px 10px;border-radius:999px;">${sample.badge}</span>
                    <button type="button" class="ob-audio-pill" data-ob-preview-speak aria-label="Nghe phát âm mẫu">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
                      <span>Nghe mẫu</span>
                    </button>
                  </div>

                  <div style="position:relative;margin-bottom:6px;">
                    <div style="font-size:${sample.termSize};font-weight:700;font-family:${sample.termFont};color:var(--ac-ink);line-height:1.18;letter-spacing:-0.01em;">${escapeHtml(sample.term)}</div>
                    <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px;">
                      <span style="font-size:15px;font-weight:600;font-family:var(--ac-font-pinyin);color:#0F766E;">${escapeHtml(sample.reading)}</span>
                    </div>
                  </div>

                  <div style="font-size:15px;font-weight:600;color:var(--ac-ink);margin-top:12px;">${escapeHtml(sample.meaning)}</div>
                  <div style="font-size:13px;color:var(--ac-muted);line-height:1.5;margin-top:4px;margin-bottom:16px;">${escapeHtml(sample.note)}</div>

                  <div style="display:flex;align-items:center;gap:10px;">
                    <div style="flex:1;height:6px;border-radius:999px;background:var(--ac-border);overflow:hidden;">
                      <div style="width:${sample.progressPct}%;height:100%;border-radius:999px;background:${sample.dot};transition:width 0.25s ease;"></div>
                    </div>
                    <span style="font-size:11.5px;font-weight:600;color:var(--ac-muted);">Vào bài đầu &lt; 60 giây</span>
                  </div>
                </div>
              </div>
            </div>

            <div style="max-width:460px;">
              <div style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:#0F766E;background:rgba(15,118,110,0.09);padding:5px 12px;border-radius:999px;margin-bottom:16px;">
                <span style="width:6px;height:6px;border-radius:50%;background:#0F766E;"></span>
                <span>Lộ trình theo độ tuổi · Không phạt · 3 ngôn ngữ</span>
              </div>
              <h1 style="margin:0 0 14px;font-size:38px;font-weight:700;line-height:1.2;color:var(--ac-ink);letter-spacing:-0.03em;">
                Học Trung · Anh · Nhật,<br />vừa sức từng độ tuổi.
              </h1>
              <p style="margin:0 0 24px;font-size:15.5px;color:var(--ac-muted);line-height:1.65;">
                Vào bài học đầu tiên dưới 60 giây — không cần tạo tài khoản trước. Tự động điều chỉnh chế độ nghe–chạm hình cho trẻ 4–6 tuổi, nhắc nghỉ theo độ tuổi và không phạt mất Tim.
              </p>

              <div style="display:flex;flex-direction:column;gap:10px;max-width:380px;">
                <button type="button" class="ob-cta-primary" data-ob-start>
                  Bắt đầu học ngay →
                </button>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <button type="button" class="ob-cta-secondary" data-ob-signup>
                    Đăng ký miễn phí
                  </button>
                  <button type="button" class="ob-cta-secondary" data-ob-login style="color:#0F766E;">
                    Đăng nhập
                  </button>
                </div>
                <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Học thử ngay ở chế độ Khách · Xin tài khoản sau khi bạn muốn đồng bộ đám mây.</div>
              </div>
            </div>
          </div>

          <footer style="padding:12px 0 4px;border-top:1px solid var(--ac-border);display:flex;justify-content:center;align-items:center;gap:24px;flex-wrap:wrap;font-size:12.5px;font-weight:600;color:var(--ac-muted);">
            <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:6px;height:6px;border-radius:50%;background:#0F766E;display:inline-block;"></i>Tiếng Trung HSK 1–4</span>
            <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:6px;height:6px;border-radius:50%;background:#2563EB;display:inline-block;"></i>Tiếng Anh CEFR A1–B2</span>
            <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:6px;height:6px;border-radius:50%;background:#E11D48;display:inline-block;"></i>Tiếng Nhật JLPT N5–N3</span>
          </footer>
        </div>
      `;
    } else if (step === 1) {
      const canContinue = selectedAgeBand !== null;
      contentHtml = `
        <div style="max-width:780px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:25px;font-weight:800;color:var(--ac-ink);">Ai sẽ học trên hồ sơ này?</h1>
          <p style="margin:0 0 16px;font-size:14px;color:var(--ac-muted);">Chọn đúng nhóm tuổi (bắt buộc) để ứng dụng điều chỉnh chế độ học, giới hạn phiên nghỉ và kho nội dung phù hợp.</p>

          <div role="radiogroup" aria-label="Chọn nhóm tuổi" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px;margin-bottom:14px;">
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
                    style="padding:16px 14px;align-items:flex-start;text-align:left;min-height:112px;${active ? `border-color:${p.badgeColor};border-bottom-color:${p.badgeColor};background:${p.badgeBg};` : ''}"
                  >
                    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-bottom:6px;">
                      <span style="padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:800;color:${p.badgeColor};background:${p.badgeBg};border:1px solid ${p.badgeColor}33;">${escapeHtml(p.shortLabelVi)}</span>
                      <span style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">${p.defaultSessionLimitMinutes}p/phiên</span>
                    </div>
                    <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">${escapeHtml(p.labelVi)}</div>
                    <div style="font-size:12px;color:var(--ac-muted);line-height:1.45;font-weight:600;">${escapeHtml(p.descVi)}</div>
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            ageBandError
              ? `<div data-ob-age-error role="alert" style="margin-bottom:16px;padding:10px 13px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;">${escapeHtml(ageBandError)}</div>`
              : ''
          }

          <h2 style="margin:18px 0 8px;font-size:18px;font-weight:800;color:var(--ac-ink);">Chọn ngôn ngữ bắt đầu</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:22px;">
            ${LANG_CARDS.map((l) => {
              const active = selectedLang === l.id;
              const isKid = selectedAgeBand ? isChildAgeBand(selectedAgeBand) : false;
              return `
                <div class="yw-match-card ${active ? 'is-selected' : ''}" data-ob-lang="${l.id}" role="button" tabindex="0" style="padding:16px 15px;align-items:flex-start;text-align:left;${active ? `border-color:${l.brand};border-bottom-color:${l.deep};background:${l.soft};` : ''}">
                  <div style="width:100%;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <div style="width:42px;height:42px;border-radius:12px;background:${l.brand};box-shadow:0 3px 0 ${l.deep};color:#FFF;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:800;">${l.badge}</div>
                    <button type="button" class="btn btn-sm btn-soft" data-ob-hear="${l.id}" style="padding:4px 9px;font-size:11.5px;">Nghe thử</button>
                  </div>
                  <div style="font-size:17px;font-weight:800;color:var(--ac-ink);">${escapeHtml(l.name)}</div>
                  <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(isKid ? l.kidSub : l.sub)}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span style="font-size:12.5px;font-weight:600;color:var(--ac-muted);">
              ${canContinue ? 'Chỉ còn 1 bước là vào thẳng bài đầu tiên!' : 'Vui lòng chọn 1 nhóm tuổi ở trên để tiếp tục.'}
            </span>
            <button type="button" class="btn btn-comm" data-ob-next ${canContinue ? '' : 'disabled'} style="min-width:190px;${canContinue ? '' : 'opacity:0.55;cursor:not-allowed;'}">
              Tiếp tục →
            </button>
          </div>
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
      );

      if (isPreschool) {
        contentHtml = `
          <div style="max-width:640px;margin:0 auto;text-align:center;">
            <div style="display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:#ECFDF5;color:#059669;font-weight:800;font-size:13px;margin-bottom:14px;">
              Chế độ 4–6 tuổi · Nghe & Chạm hình lớn
            </div>
            <h1 style="margin:0 0 10px;font-size:27px;font-weight:800;color:var(--ac-ink);">Sẵn sàng vào Bài 1 ${escapeHtml(langMeta.name)}!</h1>
            <p style="margin:0 0 22px;font-size:15px;color:var(--ac-muted);line-height:1.6;">
              Bé chỉ cần <strong>nghe tiếng và chạm hình lớn</strong> (2–3 từ mỗi bài), không bắt viết nét hay gõ chữ. Sau <strong>8 phút</strong> ứng dụng sẽ nhắc bé nghỉ ngơi vui vẻ mà không mất tiến độ.
            </p>
            <div class="clay-card" style="padding:20px;margin-bottom:22px;text-align:left;display:grid;gap:10px;">
              <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">• Hướng dẫn bằng âm thanh + hình minh hoạ lớn (nút chạm ≥ 2 cm)</div>
              <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">• Không trừ Tim, không bảng xếp hạng giả, ẩn nội dung công sở/người lớn</div>
              <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">• Ba mẹ có thể đổi giới hạn thời gian hoặc thêm hồ sơ anh/chị em trong Khu phụ huynh</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;max-width:360px;margin:0 auto;">
              <button type="button" class="btn btn-comm" data-ob-launch style="min-height:76px;font-size:19px;width:100%;">
                Vào Bài 1 ngay →
              </button>
              <button type="button" class="btn btn-sm btn-soft" data-ob-skip-path>Xem Lộ trình trước</button>
            </div>
          </div>
        `;
      } else {
        const levelChoices = isPrimaryKid ? LEVELS.slice(0, 2) : LEVELS;
        contentHtml = `
          <div style="max-width:740px;margin:0 auto;">
            <h1 style="margin:0 0 6px;font-size:25px;font-weight:800;color:var(--ac-ink);">Chọn điểm xuất phát cho ${escapeHtml(langMeta.name)}</h1>
            <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);">Chọn nhanh trình độ hiện tại rồi vào học ngay — bạn có thể đổi lại bất kỳ lúc nào.</p>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px;margin-bottom:18px;">
              ${levelChoices
                .map(
                  (lv) => `
                <button type="button" class="yw-match-card ${selectedLevel === lv.bars ? 'is-selected' : ''}" data-ob-level="${lv.bars}" style="padding:12px 14px;flex-direction:row;justify-content:flex-start;gap:12px;text-align:left;${selectedLevel === lv.bars ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                  ${renderSignalBars(lv.bars, langMeta.brand)}
                  <div>
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lv.title)}</div>
                    <div style="font-size:11.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(lv.sub)}</div>
                  </div>
                </button>
              `,
                )
                .join('')}
            </div>

            ${
              !isPrimaryKid
                ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
                    <span style="font-size:13px;font-weight:800;color:var(--ac-muted);">Nhịp học gợi ý:</span>
                    ${GOALS.map(
                      (g) => `
                      <button type="button" class="btn btn-sm ${selectedGoal === g.min ? 'btn-comm' : 'btn-soft'}" data-ob-goal="${g.min}">${g.min} phút/ngày · ${g.label}</button>
                    `,
                    ).join('')}
                  </div>`
                : ''
            }

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;margin-bottom:22px;">
              <button type="button" class="yw-match-card ${entryMode === 'scratch' ? 'is-selected' : ''}" data-ob-entry="scratch" style="padding:18px 18px;align-items:flex-start;text-align:left;white-space:normal;overflow:visible;${entryMode === 'scratch' ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                <div style="font-size:16.5px;font-weight:800;color:var(--ac-ink);">${selectedLevel <= 1 ? 'Bắt đầu từ Bài 1 ngay' : `Vào thẳng ${escapeHtml(startPlan.shortTitle)}`}</div>
                <div style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:4px;line-height:1.45;">${escapeHtml(startPlan.descVi.charAt(0).toUpperCase() + startPlan.descVi.slice(1))}.</div>
              </button>

              <button type="button" class="yw-match-card ${entryMode === 'placement' ? 'is-selected' : ''}" data-ob-entry="placement" style="padding:18px 18px;align-items:flex-start;text-align:left;white-space:normal;overflow:visible;${entryMode === 'placement' ? 'border-color:#8B5CF6;border-bottom-color:#6D28D9;background:var(--ac-purple-soft);' : ''}">
                <div style="font-size:16.5px;font-weight:800;color:var(--ac-ink);">Kiểm tra xếp cấp nhanh</div>
                <div style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:4px;line-height:1.45;">Dành cho người đã học trước — làm nhanh vài câu để mở khoá đúng cấp độ.</div>
              </button>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-soft" data-ob-skip-path>Vào thẳng Lộ trình xem trước</button>
              <button type="button" class="btn ${entryMode === 'placement' ? 'btn-write' : 'btn-comm'}" data-ob-launch style="min-width:220px;padding:13px 22px;">
                ${entryMode === 'placement' ? 'Làm bài xếp cấp ngay →' : `Bắt đầu ${escapeHtml(startPlan.shortTitle)} →`}
              </button>
            </div>
          </div>
        `;
      }
    }

    root.innerHTML = `
      <div class="yw-study-stage ${step === 0 ? 'ob-landing-stage' : ''}" style="${accentStyle}padding:${step === 0 ? '16px 24px' : '24px 20px 56px'};">
        ${topProgress}
        ${contentHtml}
      </div>
    `;

    root.querySelectorAll<HTMLElement>('[data-ob-preview-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.obPreviewLang as ActiveLanguage | undefined;
        if (lang && lang !== previewLang) {
          previewLang = lang;
          render();
        }
      });
    });
    root.querySelector('[data-ob-preview-speak]')?.addEventListener('click', () => {
      if (previewLang === 'zh') {
        speakChineseTts('你好', 0.92);
      } else {
        const phrase = previewLang === 'en' ? "How's it going?" : 'おはよう';
        speakLangText(previewLang, phrase, 0.92);
      }
    });

    root.querySelector('[data-ob-start]')?.addEventListener('click', () => {
      step = 1;
      render();
    });
    const handleAfterAuth = () => {
      void (async () => {
        const [freshSettings, freshProgress] = await Promise.all([ensureSettings(), ensureProgress()]);
        const duoSnap = exportDuoCloudSnapshot();
        const langSnap = exportMultiLangCloudSnapshot();
        const hasLangProgress =
          (langSnap.en?.completedSteps?.length ?? 0) > 0 ||
          (langSnap.ja?.completedSteps?.length ?? 0) > 0;
        const hasExistingProgress =
          freshProgress.xp > 0 ||
          freshProgress.completedLessons.length > 0 ||
          freshProgress.totalReviews > 0 ||
          duoSnap.completedNodeKeys.length > 0 ||
          hasLangProgress;
        const hasCompletedNewOnboarding =
          freshSettings.onboardingDone &&
          (freshSettings.onboardingVersion ?? 0) >= CURRENT_ONBOARDING_VERSION;
        if (hasCompletedNewOnboarding && hasExistingProgress) {
          const lang = freshSettings.activeLang ?? 'zh';
          window.location.hash = lang === 'zh' ? '#/path' : `#/${lang}/path`;
        } else {
          selectedLang = freshSettings.activeLang ?? selectedLang;
          selectedAgeBand = normalizeAgeBand(freshSettings.ageBand) ?? selectedAgeBand;
          step = 1;
          render();
        }
      })();
    };
    root.querySelectorAll<HTMLElement>('[data-ob-signup]').forEach((b) => {
      b.addEventListener('click', () => {
        openAuthModal({
          initialTab: 'email',
          initialEmailMode: 'signup',
          titleVi: 'Đăng ký tài khoản Yubao Lang',
          subtitleVi: 'Tạo tài khoản bằng Email, Google hoặc SĐT (SMS) rồi chọn nhóm tuổi và ngôn ngữ phù hợp.',
          onSuccess: handleAfterAuth,
          onContinueGuest: () => {
            step = 1;
            render();
          },
        });
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-login]').forEach((b) => {
      b.addEventListener('click', () => {
        openAuthModal({
          initialTab: 'google',
          initialEmailMode: 'login',
          titleVi: 'Đăng nhập tài khoản Yubao Lang',
          subtitleVi: 'Chọn Google, Số điện thoại (SMS OTP) hoặc Email để đồng bộ tiến độ.',
          onSuccess: handleAfterAuth,
        });
      });
    });
    root.querySelector('[data-ob-back]')?.addEventListener('click', () => {
      step = Math.max(0, step - 1) as typeof step;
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
    root.querySelector('[data-ob-next]')?.addEventListener('click', () => {
      if (step === 1 && !selectedAgeBand) {
        ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi tiếp tục.';
        render();
        return;
      }
      step = Math.min(2, step + 1) as typeof step;
      render();
    });
    root.querySelectorAll<HTMLElement>('[data-ob-hear]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.obHear as ActiveLanguage;
        const meta = LANG_CARDS.find((x) => x.id === id);
        if (!meta) return;
        if (id === 'en' || id === 'ja') {
          speakLangText(id, meta.samplePhrase, 0.95);
        } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(meta.samplePhrase);
          u.lang = 'zh-CN';
          u.rate = 0.92;
          window.speechSynthesis.speak(u);
        }
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedLang = b.dataset.obLang as ActiveLanguage;
        render();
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
        selectedGoal = (Number(b.dataset.obGoal) || 10) as 5 | 10 | 15 | 20;
        render();
      });
    });
    root.querySelectorAll<HTMLElement>('[data-ob-entry]').forEach((b) => {
      b.addEventListener('click', () => {
        entryMode = (b.dataset.obEntry as 'scratch' | 'placement') ?? 'scratch';
        render();
      });
    });
    root.querySelector('[data-ob-launch]')?.addEventListener('click', () => {
      void commitAndGo(entryMode === 'placement' ? 'placement' : 'lesson1');
    });
    root.querySelector('[data-ob-skip-path]')?.addEventListener('click', () => {
      void commitAndGo('path');
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (step === 1) {
      e.preventDefault();
      if (!selectedAgeBand) {
        ageBandError = 'Vui lòng chọn nhóm tuổi của người học trước khi tiếp tục.';
        render();
        return;
      }
      step = 2;
      render();
    }
  };
  window.addEventListener('keydown', onKey);

  render();
  return () => {
    window.removeEventListener('keydown', onKey);
    stopLangSpeech();
  };
}
