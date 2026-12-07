/**
 * Phễu Đón Người Mới & Chọn Cấp Độ Chuẩn Duolingo 2025–2026 (`OnboardingScreen.ts`):
 * - Học thử trước, tạo tài khoản sau (Gradual Engagement).
 * - Bước 0: Màn hình chào ("Bắt đầu ngay" / "Tôi đã có tài khoản").
 * - Bước 1: Chọn ngôn ngữ (Tiếng Trung HSK · Tiếng Anh CEFR · Tiếng Nhật JLPT).
 * - Bước 2: Lý do học · Bước 3: 5 bậc trình độ cột sóng tín hiệu · Bước 4: Mục tiêu ngày (5/10/15/20p).
 * - Bước 5: Dự báo kết quả 3 tháng · Bước 6: Bắt đầu từ cơ bản HOẶC Kiểm tra xếp cấp nhanh!
 */

import { openAuthModal } from '../components/AuthModal';
import { syncCloudProgress } from '../services/authService';
import { CURRENT_ONBOARDING_VERSION, type ActiveLanguage } from '../services/db';
import { exportMultiLangCloudSnapshot, saveLangActiveStage } from '../services/langProgressStore';
import { setJapaneseFuriganaEnabled, speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { exportDuoCloudSnapshot } from '../services/mistakeBank';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { getVietPhoneticHint } from '../utils/vietPhoneticBridge';

const LANG_CARDS: {
  id: ActiveLanguage;
  badge: string;
  name: string;
  sub: string;
  stats: string;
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
    sub: 'HSK 1–4 · 4 Thanh điệu · Viết nét Hán tự',
    stats: '1.650 từ · 6.682 MP3 bản xứ · 1.483 chữ viết nét',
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
    stats: '1.500+ từ chuẩn Oxford · 16 Chủ đề · Radio & Truyện · Thi thử CEFR',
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
    stats: '1.500+ từ N5–N3 · 100 Kanji Hán–Việt · Radio & Truyện · Thi thử JLPT',
    samplePhrase: 'こんにちは！はじめまして。',
    sampleVi: 'Konnichiwa! Rất vui được gặp bạn.',
    brand: '#E11D48',
    deep: '#BE123C',
    soft: '#FFF1F2',
  },
];

const REASONS = [
  { id: 'career', title: 'Phát triển sự nghiệp & Tăng thu nhập', sub: 'Phỏng vấn, làm việc công ty quốc tế, thăng tiến' },
  { id: 'exam', title: 'Thi chứng chỉ HSK / IELTS / JLPT', sub: 'Bám sát lộ trình từng cấp độ chuẩn quốc tế' },
  { id: 'travel', title: 'Du lịch & Sinh sống nước ngoài', sub: 'Gọi món, hỏi đường, đặt phòng, giao tiếp tự nhiên' },
  { id: 'culture', title: 'Phim ảnh, Anime & Khám phá văn hóa', sub: 'Nghe hiểu tự nhiên, giảm dần phụ đề' },
  { id: 'brain', title: 'Rèn trí nhớ & Thói quen mỗi ngày', sub: 'Chỉ 5–10 phút mỗi ngày nhẹ nhàng mà tiến bộ rõ' },
];

const LEVELS = [
  { bars: 1, title: 'Mới bắt đầu hoàn toàn', sub: 'Chưa từng học qua ngôn ngữ này, bắt đầu từ những từ đơn đầu tiên' },
  { bars: 2, title: 'Biết vài từ & câu chào cơ bản', sub: 'Hiểu chào hỏi, số đếm, tự giới thiệu ngắn' },
  { bars: 3, title: 'Giao tiếp được tình huống quen thuộc', sub: 'Gọi món, mua sắm, hỏi đường, lịch trình hằng ngày' },
  { bars: 4, title: 'Đọc hiểu & trò chuyện nhiều chủ đề', sub: 'Công sở, du lịch, kể chuyện, bày tỏ quan điểm' },
  { bars: 5, title: 'Khá vững, muốn trôi chảy chuyên sâu', sub: 'Luyện sắc thái bản xứ, thương mại, không cần phiên âm' },
];

const GOALS: { min: 5 | 10 | 15 | 20; label: string; forecast: string; rec?: boolean }[] = [
  { min: 5, label: 'Dễ dàng', forecast: '~250 từ sau 3 tháng' },
  { min: 10, label: 'Vừa phải', forecast: '~550 từ sau 3 tháng', rec: true },
  { min: 15, label: 'Nghiêm túc', forecast: '~900 từ sau 3 tháng' },
  { min: 20, label: 'Tăng tốc', forecast: '~1.350+ từ sau 3 tháng' },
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
): { stage: 1 | 2 | 3 | 4; lessonHref: string; shortTitle: string; descVi: string } {
  if (level >= 5) {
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
    lessonHref: lang === 'zh' ? '#/duo/foundation/1' : `#/${lang}/foundation/1`,
    shortTitle:
      lang === 'zh'
        ? 'Chặng 0 · Pinyin & Thanh điệu'
        : lang === 'en'
          ? 'Chặng 0 · Phiên âm IPA & Phát âm'
          : 'Chặng 0 · Hiragana & Katakana',
    descVi:
      lang === 'zh'
        ? 'hiểu Pinyin là gì, 4 dấu thanh điệu & cách ghép âm trước, rồi lên từng chữ đơn 1 chữ → 2 chữ → 3 chữ (có nút bỏ qua nếu bạn đã biết)'
        : lang === 'en'
          ? 'hiểu phiên âm IPA, nguyên âm ngắn/dài, trọng âm & âm cuối rồi mới vào từ vựng CEFR A1 (có nút bỏ qua nếu đã biết)'
          : 'làm quen 3 hệ chữ, 5 nguyên âm & ghép từ Hiragana cơ bản trước khi vào JLPT N5 (có nút bỏ qua nếu đã biết)',
  };
}

export async function renderOnboardingScreen(root: HTMLElement): Promise<() => void> {
  const settings = await ensureSettings();
  let step: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0;
  let previewLang: ActiveLanguage = settings.activeLang ?? 'zh';
  let selectedLang: ActiveLanguage = settings.activeLang ?? 'zh';
  let selectedReason = settings.reason ?? 'career';
  let selectedLevel = settings.startingLevel ?? 1;
  let selectedGoal: 5 | 10 | 15 | 20 = settings.dailyGoalMinutes ?? 10;
  let entryMode: 'scratch' | 'placement' = 'scratch';

  const commitAndGo = async (target: 'lesson1' | 'placement' | 'path') => {
    const startPlan = resolveLevelStartPlan(selectedLang, selectedLevel);
    // Khớp thực sự lựa chọn trình độ & lý do vào cài đặt lộ trình (mức 1-2 luôn Cơ bản + Bật phiên âm; mức 5 ẩn phiên âm)
    const chosenTrack =
      selectedLang === 'zh' && selectedLevel >= 3 && selectedReason === 'career'
        ? 'bct'
        : selectedLang === 'zh' && selectedLevel >= 4 && selectedReason === 'exam'
          ? 'nang-cao'
          : 'co-ban';
    const chosenPinyinMode = selectedLevel >= 5 ? 'off' : selectedLevel === 4 ? 'new' : 'all';
    if (selectedLang === 'ja') {
      setJapaneseFuriganaEnabled(selectedLevel < 5);
    }
    if (selectedLang === 'en' || selectedLang === 'ja') {
      saveLangActiveStage(selectedLang, startPlan.stage);
    }
    await saveSettings({
      activeLang: selectedLang,
      reason: selectedReason,
      startingLevel: selectedLevel,
      dailyGoalMinutes: selectedGoal,
      track: chosenTrack,
      pinyinMode: chosenPinyinMode,
      onboardingDone: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    });
    void syncCloudProgress();
    if (target === 'lesson1') {
      window.location.hash = startPlan.lessonHref;
    } else if (target === 'placement') {
      window.location.hash =
        selectedLang === 'zh' ? '#/duo/placement' : selectedLang === 'en' ? '#/en/placement' : '#/ja/placement';
    } else {
      window.location.hash = selectedLang === 'zh' ? '#/path' : `#/${selectedLang}/path`;
    }
  };

  const render = () => {
    const langMeta = LANG_CARDS.find((l) => l.id === selectedLang) ?? LANG_CARDS[0];
    const accentStyle = `--ac-brand:${langMeta.brand};--ac-brand-deep:${langMeta.deep};--ac-brand-soft:${langMeta.soft};--ac-brand-text:${langMeta.deep};`;
    const pct = Math.round((step / 6) * 100);

    const topProgress =
      step > 0
        ? `<div class="focus-topbar" style="max-width:680px;margin:0 auto 22px;">
             <button type="button" class="ac-exit-btn" data-ob-back aria-label="Quay lại">←</button>
             <div class="progress-track"><div class="progress-fill" style="--p:${pct / 100};background:var(--ac-brand);"></div></div>
             <span style="font-size:13px;font-weight:800;color:var(--ac-muted);min-width:40px;text-align:right;">${step}/6</span>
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
          note: 'Hai thanh 3 đi liền → đọc mềm thành ní hǎo',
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
          note: 'Nối âm “How’s it” đọc liền tự nhiên như người bản xứ',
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
          note: 'Thêm ございます khi nói với người lớn tuổi hoặc đồng nghiệp',
          speakText: 'おはよう',
          progressPct: 76,
        },
      };
      const sample = PREVIEW_SAMPLES[previewLang];
      contentHtml = `
        <div style="max-width:1040px;margin:0 auto;min-height:calc(100dvh - 32px);display:flex;flex-direction:column;justify-content:space-between;padding:8px 0;">
          <header style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;">
            <div style="display:flex;align-items:center;gap:11px;">
              <span class="ac-brand-mark" style="background:#0F766E;box-shadow:0 3px 0 #115E59;">玉</span>
              <div>
                <div style="font-size:17px;font-weight:700;color:var(--ac-ink);letter-spacing:-0.015em;line-height:1.15;">Yubao Lang</div>
                <div style="font-size:11.5px;color:var(--ac-muted);font-weight:500;">Học đa ngôn ngữ cho người Việt</div>
              </div>
            </div>
            <span style="font-size:12px;font-weight:600;color:var(--ac-muted);background:var(--ac-surface);border:1px solid var(--ac-border);padding:5px 12px;border-radius:999px;">Miễn phí · Không quảng cáo</span>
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
                      ${(() => {
                        const vh = getVietPhoneticHint(previewLang, sample.term);
                        return vh
                          ? `<span style="font-size:12px;font-weight:600;color:var(--ac-ink-2);background:rgba(15,118,110,0.08);padding:2px 9px;border-radius:999px;">Đọc gần giống: ${escapeHtml(vh.approxVi)}</span>`
                          : '';
                      })()}
                    </div>
                  </div>

                  <div style="font-size:15px;font-weight:600;color:var(--ac-ink);margin-top:12px;">${escapeHtml(sample.meaning)}</div>
                  <div style="font-size:13px;color:var(--ac-muted);line-height:1.5;margin-top:4px;margin-bottom:16px;">${escapeHtml(sample.note)}</div>

                  <div style="display:flex;align-items:center;gap:10px;">
                    <div style="flex:1;height:6px;border-radius:999px;background:var(--ac-border);overflow:hidden;">
                      <div style="width:${sample.progressPct}%;height:100%;border-radius:999px;background:${sample.dot};transition:width 0.25s ease;"></div>
                    </div>
                    <span style="font-size:11.5px;font-weight:600;color:var(--ac-muted);">10 phút/ngày</span>
                  </div>
                </div>
              </div>
            </div>

            <div style="max-width:460px;">
              <div style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:#0F766E;background:rgba(15,118,110,0.09);padding:5px 12px;border-radius:999px;margin-bottom:16px;">
                <span style="width:6px;height:6px;border-radius:50%;background:#0F766E;"></span>
                <span>Lộ trình thích ứng · 3 ngôn ngữ</span>
              </div>
              <h1 style="margin:0 0 14px;font-size:38px;font-weight:700;line-height:1.2;color:var(--ac-ink);letter-spacing:-0.03em;">
                Học Trung · Anh · Nhật,<br />nhớ sâu từ ngày đầu.
              </h1>
              <p style="margin:0 0 24px;font-size:15.5px;color:var(--ac-muted);line-height:1.65;">
                Mỗi ngày 10 phút với lộ trình tự điều chỉnh theo nhịp học của bạn — nghe chuẩn, viết đúng nét và phản xạ tự nhiên.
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
                <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Vào học thử ngay không cần tạo tài khoản · Đồng bộ đám mây khi đăng nhập.</div>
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
      contentHtml = `
        <div style="max-width:780px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Bạn muốn học ngôn ngữ nào?</h1>
          <p style="margin:0 0 22px;font-size:14.5px;color:var(--ac-muted);">Bạn có thể chuyển đổi qua lại cả 3 ngôn ngữ bất kỳ lúc nào trong ứng dụng.</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-bottom:26px;">
            ${LANG_CARDS.map((l) => {
              const active = selectedLang === l.id;
              return `
                <div class="yw-match-card ${active ? 'is-selected' : ''}" data-ob-lang="${l.id}" role="button" tabindex="0" style="padding:20px 18px;align-items:flex-start;text-align:left;${active ? `border-color:${l.brand};border-bottom-color:${l.deep};background:${l.soft};` : ''}">
                  <div style="width:100%;display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                    <div style="width:48px;height:48px;border-radius:14px;background:${l.brand};box-shadow:0 4px 0 ${l.deep};color:#FFF;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;">${l.badge}</div>
                    <button type="button" class="btn btn-sm btn-soft" data-ob-hear="${l.id}" style="padding:4px 9px;font-size:11.5px;">Nghe thử</button>
                  </div>
                  <div style="font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(l.name)}</div>
                  <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(l.sub)}</div>
                  <div style="font-size:11.5px;font-weight:800;color:${l.deep};margin-top:8px;">${escapeHtml(l.stats)}</div>
                  <div style="font-size:11.5px;color:var(--ac-muted);margin-top:4px;font-style:italic;">“${escapeHtml(l.sampleVi)}”</div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-ob-next style="min-width:180px;">Tiếp tục →</button>
          </div>
        </div>
      `;
    } else if (step === 2) {
      contentHtml = `
        <div style="max-width:680px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Tại sao bạn muốn học ${escapeHtml(langMeta.name)}?</h1>
          <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);">Chúng tôi sẽ ưu tiên các tình huống giao tiếp phù hợp mục tiêu của bạn.</p>
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:24px;">
            ${REASONS.map(
              (r) => `
              <button type="button" class="yw-match-card ${selectedReason === r.id ? 'is-selected' : ''}" data-ob-reason="${r.id}" style="padding:14px 18px;flex-direction:row;justify-content:space-between;text-align:left;${selectedReason === r.id ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                <div>
                  <div style="font-size:15.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(r.title)}</div>
                  <div style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(r.sub)}</div>
                </div>
                <span style="width:22px;height:22px;border-radius:50%;border:2px solid ${selectedReason === r.id ? 'var(--ac-brand)' : 'var(--ac-border-strong)'};background:${selectedReason === r.id ? 'var(--ac-brand)' : 'transparent'};color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-size:12px;flex:none;">${selectedReason === r.id ? '✓' : ''}</span>
              </button>
            `,
            ).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-ob-next style="min-width:180px;">Tiếp tục →</button>
          </div>
        </div>
      `;
    } else if (step === 3) {
      contentHtml = `
        <div style="max-width:680px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Trình độ ${escapeHtml(langMeta.name)} hiện tại của bạn?</h1>
          <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);">Chọn mức gần đúng nhất để hệ thống tự điều chỉnh độ khó bài học cho bạn.</p>
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:24px;">
            ${LEVELS.map(
              (lv) => `
              <button type="button" class="yw-match-card ${selectedLevel === lv.bars ? 'is-selected' : ''}" data-ob-level="${lv.bars}" style="padding:14px 18px;flex-direction:row;justify-content:flex-start;gap:16px;text-align:left;${selectedLevel === lv.bars ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                ${renderSignalBars(lv.bars, langMeta.brand)}
                <div>
                  <div style="font-size:15.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lv.title)}</div>
                  <div style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(lv.sub)}</div>
                </div>
              </button>
            `,
            ).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-ob-next style="min-width:180px;">Tiếp tục →</button>
          </div>
        </div>
      `;
    } else if (step === 4) {
      contentHtml = `
        <div style="max-width:680px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Mục tiêu học mỗi ngày của bạn?</h1>
          <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);">Học đều đặn mỗi ngày giúp não giữ trí nhớ dài hạn tốt gấp 4 lần học dồn.</p>
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:24px;">
            ${GOALS.map(
              (g) => `
              <button type="button" class="yw-match-card ${selectedGoal === g.min ? 'is-selected' : ''}" data-ob-goal="${g.min}" style="padding:15px 18px;flex-direction:row;justify-content:space-between;text-align:left;${selectedGoal === g.min ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:16px;font-weight:800;color:var(--ac-ink);">${g.min} phút / ngày</span>
                    <span style="font-size:13px;color:var(--ac-muted);">· ${g.label}</span>
                    ${g.rec ? `<span class="yw-room-pill" style="padding:2px 8px;font-size:10.5px;">Khuyên dùng</span>` : ''}
                  </div>
                  <div style="font-size:13px;color:var(--ac-muted);font-weight:600;margin-top:3px;">${escapeHtml(g.forecast)}</div>
                </div>
                <strong style="font-size:13.5px;color:var(--ac-brand-text);">${g.min * 5} XP</strong>
              </button>
            `,
            ).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-ob-next style="min-width:180px;">Tiếp tục →</button>
          </div>
        </div>
      `;
    } else if (step === 5) {
      const gObj = GOALS.find((x) => x.min === selectedGoal) ?? GOALS[1];
      contentHtml = `
        <div style="max-width:680px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Điều bạn sẽ đạt được sau 3 tháng!</h1>
          <p style="margin:0 0 22px;font-size:14.5px;color:var(--ac-muted);">Với nhịp <strong>${gObj.min} phút/ngày</strong> học <strong>${escapeHtml(langMeta.name)}</strong> cùng FSRS:</p>
          <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:26px;">
            <div class="clay-card" style="padding:18px;display:flex;gap:14px;align-items:flex-start;">
              <div style="width:40px;height:40px;border-radius:12px;background:var(--ac-brand);color:#FFF;display:flex;align-items:center;justify-content:center;font-weight:800;flex:none;">1</div>
              <div>
                <div style="font-weight:800;font-size:15.5px;color:var(--ac-ink);">Giao tiếp tự tin trong tình huống đời sống</div>
                <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">Phản xạ nghe 2 tốc độ, Truyện tương tác & Nhập vai đối đáp không ngập ngừng.</div>
              </div>
            </div>
            <div class="clay-card" style="padding:18px;display:flex;gap:14px;align-items:flex-start;">
              <div style="width:40px;height:40px;border-radius:12px;background:#0EA5E9;color:#FFF;display:flex;align-items:center;justify-content:center;font-weight:800;flex:none;">2</div>
              <div>
                <div style="font-weight:800;font-size:15.5px;color:var(--ac-ink);">Làm chủ ${escapeHtml(gObj.forecast)} + sửa chuẩn lỗi người Việt</div>
                <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">Thuật toán FSRS nhắc ôn đúng khoảnh khắc sắp quên, kết hợp phòng tập viết / IPA / Kana.</div>
              </div>
            </div>
            <div class="clay-card" style="padding:18px;display:flex;gap:14px;align-items:flex-start;">
              <div style="width:40px;height:40px;border-radius:12px;background:#F59E0B;color:#FFF;display:flex;align-items:center;justify-content:center;font-weight:800;flex:none;">3</div>
              <div>
                <div style="font-weight:800;font-size:15.5px;color:var(--ac-ink);">Duy trì thói quen 90 ngày không bỏ cuộc</div>
                <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">3 Nhiệm vụ ngày, Chuỗi ngày học, Bảo vệ chuỗi & Bảng xếp hạng tuần.</div>
              </div>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-ob-next style="min-width:200px;">Chọn điểm xuất phát →</button>
          </div>
        </div>
      `;
    } else {
      const startPlan = resolveLevelStartPlan(selectedLang, selectedLevel);
      contentHtml = `
        <div style="max-width:740px;margin:0 auto;">
          <h1 style="margin:0 0 6px;font-size:26px;font-weight:800;color:var(--ac-ink);">Bạn muốn bắt đầu ${escapeHtml(langMeta.name)} từ đâu?</h1>
          <p style="margin:0 0 22px;font-size:14.5px;color:var(--ac-muted);">Giáo trình đã được tự động sắp xếp theo trình độ bậc <strong>${selectedLevel}/5</strong> bạn vừa chọn.</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:24px;">
            <button type="button" class="yw-match-card ${entryMode === 'scratch' ? 'is-selected' : ''}" data-ob-entry="scratch" style="padding:22px 20px;align-items:flex-start;text-align:left;white-space:normal;overflow:visible;${entryMode === 'scratch' ? 'border-color:var(--ac-brand);border-bottom-color:var(--ac-brand-deep);background:var(--ac-brand-soft);' : ''}">
              <div style="width:48px;height:48px;border-radius:14px;background:var(--ac-brand);color:#FFF;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;margin-bottom:10px;">★</div>
              <div style="font-size:17px;font-weight:800;color:var(--ac-ink);">${selectedLevel <= 1 ? 'Bắt đầu từ cơ bản' : `Vào thẳng ${escapeHtml(startPlan.shortTitle)}`}</div>
              <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;margin-top:4px;line-height:1.5;white-space:normal;word-break:break-word;">${escapeHtml(startPlan.descVi.charAt(0).toUpperCase() + startPlan.descVi.slice(1))}.</div>
              <span class="yw-room-pill" style="margin-top:10px;">Khớp trình độ bậc ${selectedLevel}/5</span>
            </button>

            <button type="button" class="yw-match-card ${entryMode === 'placement' ? 'is-selected' : ''}" data-ob-entry="placement" style="padding:22px 20px;align-items:flex-start;text-align:left;white-space:normal;overflow:visible;${entryMode === 'placement' ? 'border-color:#8B5CF6;border-bottom-color:#6D28D9;background:var(--ac-purple-soft);' : ''}">
              <div style="width:48px;height:48px;border-radius:14px;background:#8B5CF6;color:#FFF;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;margin-bottom:10px;">⚡</div>
              <div style="font-size:17px;font-weight:800;color:var(--ac-ink);">Kiểm tra xếp cấp nhanh</div>
              <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;margin-top:4px;line-height:1.5;white-space:normal;word-break:break-word;">${selectedLevel <= 1 ? 'Chỉ dành cho người đã học trước — bài thi gồm cả câu Cấp 2–4 để mở khóa vượt cấp.' : 'Làm nhanh bài kiểm tra 4 cấp để hệ thống tự chấm và mở khóa chứng nhận vượt cấp.'}</div>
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
          // Mọi tài khoản mới hoặc tài khoản cũ trước bản chuẩn hóa đều đi chung 1 quy chuẩn chọn ngôn ngữ, trình độ & mục tiêu!
          selectedLang = freshSettings.activeLang ?? selectedLang;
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
          subtitleVi: 'Tạo tài khoản bằng Email, Google hoặc SĐT (SMS) rồi chọn ngôn ngữ và lộ trình phù hợp.',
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
    root.querySelector('[data-ob-next]')?.addEventListener('click', () => {
      step = Math.min(6, step + 1) as typeof step;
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
    root.querySelectorAll<HTMLElement>('[data-ob-reason]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedReason = b.dataset.obReason ?? 'career';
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
    if (step >= 1 && step <= 5) {
      e.preventDefault();
      step = Math.min(6, step + 1) as typeof step;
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
