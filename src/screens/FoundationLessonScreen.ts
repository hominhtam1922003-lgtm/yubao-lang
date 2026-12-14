/**
 * Màn hình Bài Học Tương Tác Chặng 0 Nhập Môn (`FoundationLessonScreen.ts`):
 * - Dùng chung cho cả 3 ngôn ngữ: Tiếng Trung (Pinyin & Thanh điệu), Tiếng Nhật (Hiragana/Katakana), Tiếng Anh (IPA & Phát âm).
 * - Gồm 2 pha mượt mà: (1) Thẻ giảng giải trực quan chạm-để-nghe -> (2) Thực hành tương tác 4 dạng bài (kể cả Ghép mảnh đánh vần!).
 * - Tự động lưu tiến độ Chặng 0, mở khóa bài tiếp theo tuần tự, có nút "Tôi đã biết, bỏ qua Chặng 0" cho người đã có nền tảng.
 */

import { safeConfetti as confetti } from '../utils/safeConfetti';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { renderFocusShell } from '../components/AppShell';
import {
  getFoundationCourse,
  getFoundationLesson,
  type FoundationOption,
  type FoundationQuestion,
} from '../data/foundationCourse';
import { triggerBackgroundSync } from '../services/authService';
import { audioService } from '../services/audioPlayer';
import { loadStageWords, withContentFallback } from '../services/contentLoader';
import type { ActiveLanguage } from '../services/db';
import {
  getFoundationRoute,
  markFoundationLessonDone,
  skipFoundationStage,
} from '../services/foundationProgress';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { getXpBoostMultiplier } from '../services/mistakeBank';
import { addCardToSrs, ensureProgress, recordStudyActivity } from '../services/srsEngine';
import { formatSessionProgressLabel } from '../services/promptFirstFeedback';
import type { WordItem } from '../types/curriculum';
import { normalizeSyllableAnswer } from '../services/translationGrader';
import { escapeHtml } from '../utils/html';
import { shuffleDeranged, shuffleWithSeed } from '../utils/shuffle';

const TONE_SVG: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '<svg width="56" height="22" viewBox="0 0 64 26" aria-hidden="true"><path d="M8 7 L56 7" stroke="#0284C7" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  2: '<svg width="56" height="22" viewBox="0 0 64 26" aria-hidden="true"><path d="M10 20 L54 6" stroke="#D97706" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  3: '<svg width="56" height="22" viewBox="0 0 64 26" aria-hidden="true"><path d="M8 10 Q28 24 56 8" stroke="#059669" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  4: '<svg width="56" height="22" viewBox="0 0 64 26" aria-hidden="true"><path d="M10 6 L54 21" stroke="#E11D48" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  5: '<svg width="56" height="22" viewBox="0 0 64 26" aria-hidden="true"><circle cx="32" cy="14" r="4.5" fill="#64748B"/></svg>',
};

const ICON_SPEAKER =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SLOW =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';

const LANG_ACCENT: Record<
  ActiveLanguage,
  { brand: string; deep: string; soft: string; darkSoft: string; text: string; darkText: string; pathHref: string }
> = {
  zh: {
    brand: '#0F766E',
    deep: '#115E59',
    soft: '#F0FDFA',
    darkSoft: 'rgba(20, 184, 166, 0.16)',
    text: '#0F766E',
    darkText: '#5EEAD4',
    pathHref: '#/path',
  },
  en: {
    brand: '#2563EB',
    deep: '#1E40AF',
    soft: '#EFF6FF',
    darkSoft: 'rgba(59, 130, 246, 0.18)',
    text: '#1D4ED8',
    darkText: '#93C5FD',
    pathHref: '#/en/path',
  },
  ja: {
    brand: '#E11D48',
    deep: '#BE123C',
    soft: '#FFF1F2',
    darkSoft: 'rgba(244, 63, 94, 0.18)',
    text: '#BE123C',
    darkText: '#FDA4AF',
    pathHref: '#/ja/path',
  },
};

export async function renderFoundationLessonScreen(
  root: HTMLElement,
  lang: ActiveLanguage,
  lessonNum: number,
): Promise<() => void> {
  const course = getFoundationCourse(lang);
  const lesson = getFoundationLesson(lang, lessonNum);
  const rawTheme = LANG_ACCENT[lang] ?? LANG_ACCENT.zh;
  const isDarkTheme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
  const theme = {
    ...rawTheme,
    soft: isDarkTheme ? rawTheme.darkSoft : rawTheme.soft,
    text: isDarkTheme ? rawTheme.darkText : rawTheme.text,
  };

  // Nạp bản đồ audio MP3 đóng gói ở nền (không chặn render đầu — giúp Bài 0.1 hiển thị tức thì < 50ms)
  const zhAudioByHanzi = new Map<string, string>();
  if (lang === 'zh') {
    const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
    void (async () => {
      try {
        if (typeof fetch === 'function') {
          const zhManifest = await fetch(`${base}audio/zh/manifest.json`)
            .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : null))
            .catch(() => null);
          if (zhManifest) {
            for (const [k, v] of Object.entries(zhManifest)) {
              if (k && v && !zhAudioByHanzi.has(k)) zhAudioByHanzi.set(k, v);
            }
          }
        }
        const stages = await Promise.all([
          withContentFallback('FoundationLessonScreen', 'stage-1/words.json', loadStageWords(1), [] as WordItem[]),
          withContentFallback('FoundationLessonScreen', 'stage-2/words.json', loadStageWords(2), [] as WordItem[]),
          withContentFallback('FoundationLessonScreen', 'stage-3/words.json', loadStageWords(3), [] as WordItem[]),
          withContentFallback('FoundationLessonScreen', 'stage-4/words.json', loadStageWords(4), [] as WordItem[]),
        ]);
        for (const stageWords of stages) {
          for (const w of stageWords) {
            if (w.audio && !zhAudioByHanzi.has(w.hanzi)) {
              zhAudioByHanzi.set(w.hanzi, w.audio);
            }
            if (Array.isArray(w.examples)) {
              for (const ex of w.examples) {
                if (ex.audio && ex.hanzi && !zhAudioByHanzi.has(ex.hanzi)) {
                  zhAudioByHanzi.set(ex.hanzi, ex.audio);
                }
              }
            }
          }
        }
      } catch {
        // ignore background audio map preload errors
      }
    })();
  }

  const hasBrowserZhVoice = (): boolean => {
    try {
      const voices = typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices()
        : [];
      return voices.some((v) => /^zh/i.test(v.lang));
    } catch {
      return false;
    }
  };

  const playSound = (text: string, rate = 0.92) => {
    const clean = text.trim();
    if (!clean) return;
    stopLangSpeech();
    if (lang === 'zh') {
      const mp3 = zhAudioByHanzi.get(clean);
      if (mp3) {
        void audioService.play(mp3, rate).then((ok) => {
          if (!ok) speakChineseTts(clean, rate);
        });
        return;
      }
      const chars = Array.from(clean).filter((ch) => /[\u3400-\u9FFF]/.test(ch));
      const charMp3s = chars.map((ch) => zhAudioByHanzi.get(ch)).filter((p): p is string => Boolean(p));
      if (!hasBrowserZhVoice() && charMp3s.length > 0 && charMp3s.length === chars.length) {
        void audioService.playSequence(charMp3s, rate);
        return;
      }
      if (hasBrowserZhVoice()) {
        speakChineseTts(clean, rate);
        return;
      }
      if (charMp3s.length > 0) {
        void audioService.playSequence(charMp3s, rate);
        return;
      }
      speakChineseTts(clean, rate);
      return;
    }
    speakLangText(lang, clean, rate);
  };

  let phase: 'guide' | 'practice' | 'done' = 'guide';
  let slideIdx = 0;
  let lastSlideNavAt = 0;
  let savedPracticeIdx: number | null = null;
  let disposed = false;

  const queue: (FoundationQuestion & { isRetry?: boolean })[] = [...lesson.questions];
  const plannedQuestionCount = Math.max(1, queue.length);
  let qIdx = 0;
  let correctCount = 0;
  let attemptCount = 0;
  let feedback: { ok: boolean; msg: string } | null = null;
  let eliminatedOptValues: string[] = [];
  let retryPromptHint = '';
  let lastWrongOptValue: string | null = null;
  let recordedDone = false;

  const shell = renderFocusShell({
    root,
    progressPct: 6,
    accentVar: theme.brand,
    backHref: theme.pathHref,
    preferExplicitBackHref: true,
    confirmExitIf: () => phase === 'practice' && (qIdx > 0 || attemptCount > 0),
  });

  // Áp bảng màu chuẩn theo ngôn ngữ lên vỏ Focus Shell
  const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageEl) {
    stageEl.style.setProperty('--ac-brand', theme.brand);
    stageEl.style.setProperty('--ac-brand-deep', theme.deep);
    stageEl.style.setProperty('--ac-brand-soft', theme.soft);
    stageEl.style.setProperty('--ac-brand-text', theme.text);
  }

  // State cho câu trắc nghiệm đã xáo đáp án (tránh auto đáp án A luôn đúng!)
  const sessionShuffleSalt = Math.floor(Math.random() * 100000);
  let shuffledOptions: FoundationOption[] = [];

  // State cho bài ghép mảnh (`syllable-build`)
  let buildPool: { idx: number; text: string; sub?: string }[] = [];
  let buildChosen: { idx: number; text: string; sub?: string }[] = [];

  // State cho bài ghép cặp (`match-pairs`)
  let mpLeft: { id: string; left: string; leftSub?: string; speakText?: string }[] = [];
  let mpRight: { id: string; right: string }[] = [];
  let mpSelLeft: string | null = null;
  let mpSelRight: string | null = null;
  let mpMatched = new Set<string>();
  let mpWrong = false;
  let mpWrongFeedback = '';

  const initQuestionState = (q?: FoundationQuestion) => {
    feedback = null;
    eliminatedOptValues = [];
    retryPromptHint = '';
    lastWrongOptValue = null;
    shuffledOptions = [];
    buildChosen = [];
    buildPool = [];
    mpLeft = [];
    mpRight = [];
    mpSelLeft = null;
    mpSelRight = null;
    mpMatched = new Set();
    mpWrong = false;
    mpWrongFeedback = '';

    if (!q) return;
    if ((q.kind === 'concept-pick' || q.kind === 'sound-listen') && q.options) {
      shuffledOptions = shuffleWithSeed(
        q.options,
        sessionShuffleSalt + lesson.lessonNum * 97 + qIdx * 43 + 17,
      );
    } else if (q.kind === 'syllable-build' && q.buildTiles) {
      buildPool = shuffleWithSeed(
        q.buildTiles.map((t, idx) => ({ idx, text: t.text, sub: t.sub })),
        lesson.lessonNum * 71 + qIdx * 19 + 5,
      );
    } else if (q.kind === 'match-pairs' && q.pairs) {
      mpLeft = shuffleWithSeed(
        q.pairs.map((p) => ({ id: p.id, left: p.left, leftSub: p.leftSub, speakText: p.speakText })),
        sessionShuffleSalt + lesson.lessonNum * 37 + qIdx * 11,
      );
      mpRight = shuffleDeranged(
        q.pairs.map((p) => ({ id: p.id, right: p.right })),
        mpLeft.map((p) => p.id),
        sessionShuffleSalt + lesson.lessonNum * 53 + qIdx * 17,
      );
    }
  };

  const clearFeedbackBar = () => {
    document.querySelectorAll('.feedback-bar').forEach((el) => el.remove());
  };

  const finishAnswer = (ok: boolean, explainVi: string) => {
    if (feedback) return;
    const cur = queue[qIdx];
    attemptCount += 1;
    if (ok) {
      correctCount += 1;
      audioService.playSfx('ok');
    } else {
      audioService.playSfx('err');
      if (cur && !cur.isRetry) {
        queue.push({ ...cur, id: `${cur.id}-retry`, isRetry: true });
      }
    }
    const displayMsg = ok
      ? explainVi
      : explainVi.replace(/^(Chính xác|Chuẩn xác|Đúng rồi|Tuyệt vời|Xuất sắc|Quá chuẩn|Rất tốt|Chuẩn không cần chỉnh)[!.\s]*/i, '').trim() || explainVi;
    feedback = { ok, msg: displayMsg };
    render();
  };

  const advanceQuestion = () => {
    clearFeedbackBar();
    if (qIdx + 1 >= queue.length) {
      phase = 'done';
      void renderDone();
      return;
    }
    qIdx += 1;
    initQuestionState(queue[qIdx]);
    render();
    const nextQ = queue[qIdx];
    if (nextQ?.speakText && (nextQ.kind === 'sound-listen' || nextQ.kind === 'syllable-build')) {
      window.setTimeout(() => {
        if (!disposed) playSound(nextQ.speakText!, 0.9);
      }, 200);
    }
  };

  const renderFeedbackBar = () => {
    clearFeedbackBar();
    if (!feedback) return;
    const bar = document.createElement('div');
    bar.className = `feedback-bar ${feedback.ok ? 'is-ok' : 'is-err'}`;
    bar.innerHTML = `
      <div class="feedback-bar-inner">
        <div class="feedback-bar-body">
          <div style="font-size:16px;font-weight:800;margin-bottom:3px;">${feedback.ok ? 'Chính xác!' : 'Xem lại một chút nhé'}</div>
          <div style="font-size:13.5px;line-height:1.45;opacity:0.95;">${escapeHtml(feedback.msg)}</div>
        </div>
        <div class="feedback-bar-actions">
          <button type="button" class="btn ${feedback.ok ? 'btn-comm' : 'btn-danger'}" data-f0-continue style="min-width:140px;">Tiếp tục →</button>
        </div>
      </div>
    `;
    bar.querySelector('[data-f0-continue]')?.addEventListener('click', advanceQuestion);
    document.body.appendChild(bar);
  };

  const renderDone = async () => {
    clearFeedbackBar();
    shell.setProgress(100, '100%');
    const acc = attemptCount > 0 ? Math.round((correctCount / attemptCount) * 100) : 0;
    const boostMult = getXpBoostMultiplier();
    // Lỗi 127 + Wave 14 (GỐC 4): XP phân biệt rõ đúng/sai — 0 câu đúng = 0 XP; có câu đúng mới thưởng theo tỷ lệ chính xác và nhân XP Boost nếu đang bật.
    const plannedXp = correctCount > 0 ? Math.max(10, correctCount * 5 + (acc >= 90 ? 10 : 0)) * boostMult : 0;
    let xp = plannedXp;

    if (!recordedDone) {
      recordedDone = true;
      // Lỗi 115: Chỉ bắn confetti và đánh dấu hoàn thành khi người học thực sự trả lời đúng ít nhất 1 câu.
      if (correctCount > 0) {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
        markFoundationLessonDone(lang, lesson.lessonNum);
      }
      const before = await ensureProgress().catch(() => null);
      const after = await recordStudyActivity({
        xpEarned: plannedXp,
        gemsEarned: plannedXp > 0 ? undefined : 0,
        source: 'foundation',
        activityKey: `foundation:${lang}:${lesson.lessonNum}`,
      }).catch(() => before);
      if (before && after) {
        xp = Math.max(0, after.xp - before.xp);
      }
      // Cụm I (53) + Cụm M (100): Nạp tối đa 6 thẻ từ/ký hiệu nền tảng (ZH/EN/JA) sạch mặt chữ vào kho FSRS
      const cardsToEnroll = lesson.slides
        .flatMap((s) => s.cards)
        .filter((c) => Boolean((c.speakText || c.symbol) && (c.meaningVi || c.tipVi || c.reading)))
        .slice(0, 6);
      for (let i = 0; i < cardsToEnroll.length; i++) {
        const c = cardsToEnroll[i];
        const cleanSpeak = c.speakText && !/[,，]/.test(c.speakText) ? c.speakText.trim() : '';
        const term = cleanSpeak || c.symbol.trim();
        const meaning = (c.meaningVi || c.tipVi || `Âm đọc ${c.reading || term}`).trim();
        await addCardToSrs({
          itemId: `${lang}-f0-${lesson.lessonNum}-${i + 1}`,
          facet: 'vocab',
          hanzi: term,
          pinyin: (c.reading || c.symbol || term).trim(),
          meaningVi: meaning,
          tags: [lang === 'zh' ? 'stage-0' : `${lang}-stage-0`, 'foundation'],
        }).catch(() => {});
      }
      recordDailyQuestProgress({ lessons: 1, highAcc: acc >= 90 ? 1 : 0, symbols: Math.min(3, correctCount) });
      void triggerBackgroundSync('FoundationLesson:complete');
    }

    const hasNext = lesson.lessonNum < course.lessons.length;
    const nextHref = hasNext ? getFoundationRoute(lang, lesson.lessonNum + 1) : course.afterStageHref;
    const nextLabel = hasNext
      ? `Sang Bài 0.${lesson.lessonNum + 1} · ${course.lessons[lesson.lessonNum].shortLabelVi} →`
      : course.afterStageLabelVi;

    shell.body.innerHTML = `
      <section class="clay-card" style="padding:32px 24px;max-width:600px;margin:16px auto 0;text-align:center;">
        <div style="width:68px;height:68px;border-radius:20px;background:${theme.soft};color:${theme.text};border:2px solid ${theme.brand};display:inline-flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;margin-bottom:14px;">
          ${hasNext ? `0.${lesson.lessonNum}` : '★'}
        </div>
        <div style="margin-bottom:8px;">
          <span class="yw-room-pill">${hasNext ? `Hoàn thành Bài 0.${lesson.lessonNum}/${course.lessons.length}` : 'Tốt nghiệp Chặng 0 Nhập môn'}</span>
        </div>
        <h1 style="margin:0 0 8px;font-size:24px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lesson.titleVi)}</h1>
        <p style="margin:0 0 20px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
          ${
            hasNext
              ? `Bạn đã mở khóa Bài 0.${lesson.lessonNum + 1}! Học xong ${course.lessons.length} bài Chặng 0 là mở khóa ngay Chủ đề 1.`
              : 'Tuyệt vời! Bạn đã nắm vững toàn bộ nền tảng đọc & ghép âm — Chủ đề 1 đã chính thức mở khóa!'
          }
        </p>

        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-bottom:22px;">
          <div style="padding:14px;border-radius:16px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-gold-deep);text-transform:uppercase;">Điểm thưởng</div>
            <div style="font-size:26px;font-weight:800;color:var(--ac-ink);margin-top:2px;">+${xp} XP</div>
          </div>
          <div style="padding:14px;border-radius:16px;background:${theme.soft};border:1.5px solid ${theme.brand};">
            <div style="font-size:11.5px;font-weight:800;color:${theme.text};text-transform:uppercase;">Độ chính xác</div>
            <div style="font-size:26px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${acc}%</div>
          </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="${escapeHtml(nextHref)}" class="btn btn-comm" style="background:${theme.brand};border-color:${theme.brand};border-bottom-color:${theme.deep};">${escapeHtml(nextLabel)}</a>
          <a href="${escapeHtml(theme.pathHref)}" class="btn btn-soft">Về Lộ trình học</a>
        </div>
      </section>
    `;
  };

  const render = () => {
    if (phase === 'done') {
      void renderDone();
      return;
    }

    if (phase === 'guide') {
      clearFeedbackBar();
      const slide = lesson.slides[slideIdx] ?? lesson.slides[0];
      const totalSlides = lesson.slides.length;
      const pct = Math.round(((slideIdx + 1) / (totalSlides + lesson.questions.length)) * 100);
      shell.setProgress(Math.max(8, pct), `Bài 0.${lesson.lessonNum}`);

      shell.body.innerHTML = `
        <section class="clay-card" style="padding:26px 24px;max-width:740px;margin:10px auto 0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="yw-room-pill is-sky">Chặng 0 · Bài 0.${lesson.lessonNum}/${course.lessons.length} · ${escapeHtml(slide.badgeVi)}</span>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-soft" data-f0-skip style="font-size:12px;">${escapeHtml(course.skipLabelVi)}</button>
            </div>
          </div>

          <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:var(--ac-ink);line-height:1.3;">${escapeHtml(slide.titleVi)}</h1>
          <p style="margin:0 0 14px;font-size:14.5px;color:var(--ac-ink-2);line-height:1.6;">${escapeHtml(slide.summaryVi)}</p>

          ${
            slide.formulaVi
              ? `<div style="padding:12px 15px;border-radius:14px;background:${theme.soft};border:1.5px solid ${theme.brand};color:${theme.text};font-size:14px;font-weight:800;margin-bottom:16px;line-height:1.5;">
                  ${escapeHtml(slide.formulaVi)}
                </div>`
              : ''
          }

          <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">
            Chạm từng thẻ bên dưới để nghe phát âm mẫu:
          </div>
          <div style="display:grid;grid-template-columns:${slide.cards.length === 4 ? 'repeat(2,minmax(0,1fr))' : 'repeat(auto-fill,minmax(195px,1fr))'};gap:10px;margin-bottom:16px;">
            ${slide.cards
              .map(
                (c, i) => `
              <button type="button" class="yw-match-card" data-f0-card="${i}" style="min-height:96px;padding:12px 13px;align-items:flex-start;text-align:left;gap:4px;">
                <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <span class="${lang === 'en' ? 'ipa-text' : lang === 'ja' ? 'romaji-text' : ''}" style="font-size:20px;font-weight:700;font-family:${lang === 'en' ? 'var(--ac-font-ipa)' : lang === 'ja' ? 'var(--ac-font-romaji)' : /[āáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜü]/.test(c.symbol) ? 'var(--ac-font-pinyin)' : 'var(--ac-font-ui)'};color:${theme.text};">${escapeHtml(c.symbol)}</span>
                  ${c.tone ? TONE_SVG[c.tone] : `<span style="color:var(--ac-muted);">${ICON_SPEAKER}</span>`}
                </div>
                ${
                  c.reading
                    ? (() => {
                        const pureCjk = /^[\u3400-\u9FFF\u3040-\u30FF\s]+$/.test(c.reading);
                        const readingFont = pureCjk
                          ? 'var(--ac-font-hanzi)'
                          : lang === 'en'
                            ? 'var(--ac-font-ipa)'
                            : lang === 'ja'
                              ? 'var(--ac-font-romaji)'
                              : 'var(--ac-font-pinyin)';
                        return `<span class="${pureCjk ? '' : lang === 'en' ? 'ipa-text' : lang === 'ja' ? 'romaji-text' : ''}" style="font-size:${pureCjk ? '24px' : '18px'};font-weight:700;font-family:${readingFont};color:var(--ac-ink);line-height:1.25;">${escapeHtml(c.reading)}</span>`;
                      })()
                    : ''
                }
                ${c.meaningVi ? `<span style="font-size:12.5px;font-weight:700;color:var(--ac-ink-2);">${escapeHtml(c.meaningVi)}</span>` : ''}
                <span style="font-size:12px;color:var(--ac-muted);line-height:1.4;">${escapeHtml(c.tipVi)}</span>
              </button>
            `,
              )
              .join('')}
          </div>

          ${
            slide.calloutVi
              ? `<div style="padding:12px 14px;border-radius:14px;background:var(--ac-gold-soft);border-left:4px solid var(--ac-gold);font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;margin-bottom:18px;">
                  <strong>Ghi nhớ quan trọng:</strong> ${escapeHtml(slide.calloutVi)}
                </div>`
              : ''
          }

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            ${
              slideIdx > 0
                ? `<button type="button" class="btn btn-soft" data-f0-prev-slide>← Xem lại phần trước</button>`
                : `<a href="${escapeHtml(theme.pathHref)}" class="btn btn-soft">← Lộ trình</a>`
            }
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                savedPracticeIdx !== null
                  ? `<button type="button" class="btn btn-soft" data-f0-resume-practice>Quay lại câu ${Math.min(savedPracticeIdx + 1, plannedQuestionCount)}/${plannedQuestionCount} →</button>`
                  : ''
              }
              <button type="button" class="btn btn-comm" data-f0-next-slide style="background:${theme.brand};border-color:${theme.brand};border-bottom-color:${theme.deep};min-width:210px;">
                ${slideIdx + 1 < totalSlides ? 'Tiếp tục hướng dẫn →' : savedPracticeIdx !== null ? `Quay lại bài thực hành (câu ${Math.min(savedPracticeIdx + 1, plannedQuestionCount)}/${plannedQuestionCount}) →` : `Vào thực hành (${lesson.questions.length} câu) →`}
              </button>
            </div>
          </div>
        </section>
      `;

      shell.body.querySelectorAll<HTMLElement>('[data-f0-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const card = slide.cards[Number(btn.dataset.f0Card)];
          if (card) playSound(card.speakText, 0.88);
        });
      });

      const canStepSlide = (btn?: HTMLElement | null): boolean => {
        const now = Date.now();
        if (now - lastSlideNavAt < 280) return false;
        lastSlideNavAt = now;
        if (btn && 'disabled' in btn) (btn as HTMLButtonElement).disabled = true;
        return true;
      };

      shell.body.querySelector<HTMLButtonElement>('[data-f0-prev-slide]')?.addEventListener('click', (e) => {
        if (!canStepSlide(e.currentTarget as HTMLElement)) return;
        slideIdx = Math.max(0, slideIdx - 1);
        render();
      });

      const enterOrResumePractice = () => {
        phase = 'practice';
        if (savedPracticeIdx !== null) {
          qIdx = Math.max(0, Math.min(savedPracticeIdx, queue.length - 1));
          savedPracticeIdx = null;
          render();
          return;
        }
        qIdx = 0;
        initQuestionState(queue[0]);
        render();
        if (queue[0]?.speakText && (queue[0].kind === 'sound-listen' || queue[0].kind === 'syllable-build')) {
          window.setTimeout(() => {
            if (!disposed) playSound(queue[0].speakText!, 0.9);
          }, 200);
        }
      };

      shell.body.querySelector('[data-f0-resume-practice]')?.addEventListener('click', enterOrResumePractice);

      shell.body.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.addEventListener('click', (e) => {
        if (!canStepSlide(e.currentTarget as HTMLElement)) return;
        if (slideIdx + 1 < totalSlides) {
          slideIdx += 1;
          render();
        } else {
          enterOrResumePractice();
        }
      });

      shell.body.querySelector('[data-f0-skip]')?.addEventListener('click', () => {
        // Cụm L (101): Xác nhận trước khi bỏ qua Chặng 0 & thoát bài đang học dở
        openConfirmActionModal({
          modalKey: 'skip-f0',
          titleVi: 'Bỏ qua Chặng 0 Nhập môn?',
          bodyVi:
            'Nếu xác nhận bỏ qua, bài nền tảng đang mở sẽ tạm dừng và toàn bộ Chặng 1 sẽ mở ngay. Các bài Chặng 0 sẽ chuyển sang chế độ mở tự do để bạn ôn lại bất cứ lúc nào.',
          confirmLabelVi: 'Xác nhận bỏ qua Chặng 0',
          cancelLabelVi: 'Ở lại học tiếp',
          onConfirm: () => {
            skipFoundationStage(lang);
            void triggerBackgroundSync('FoundationLesson:skip');
            window.location.hash = course.afterStageHref;
          },
        });
      });
      return;
    }

    // PHA 2: THỰC HÀNH TƯƠNG TÁC
    const q = queue[qIdx];
    const progressDisplay = formatSessionProgressLabel({
      currentIndex: qIdx,
      plannedTotal: plannedQuestionCount,
      queueLength: queue.length,
      answeredCurrent: Boolean(feedback),
      minPct: 12,
      maxPct: 96,
    });
    shell.setProgress(progressDisplay.pct, progressDisplay.label);

    let bodyHtml = '';

    if (q.kind === 'concept-pick' || q.kind === 'sound-listen') {
      const hasAudio = Boolean(q.speakText);
      bodyHtml = `
        ${
          q.displayBig || hasAudio
            ? `<div style="padding:18px 20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 20px;display:flex;flex-direction:column;gap:10px;align-items:flex-start;">
                ${q.displayBig ? `<div data-lesson-target="${escapeHtml(q.displayBig)}" class="${lang === 'en' ? 'ipa-text' : lang === 'ja' ? 'romaji-text' : ''}" style="font-size:30px;font-weight:800;color:var(--ac-ink);letter-spacing:-0.01em;">${escapeHtml(q.displayBig)}</div>` : ''}
                ${q.displaySub ? `<div data-screen-sub style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(q.displaySub)}</div>` : ''}
                ${
                  hasAudio
                    ? `<div style="display:flex;gap:10px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-listen" data-f0-play="0.92">${ICON_SPEAKER} Nghe mẫu</button>
                        <button type="button" class="btn btn-soft" data-f0-play="0.68">${ICON_SLOW} Nghe chậm</button>
                      </div>`
                    : ''
                }
              </div>`
            : ''
        }
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;">
          ${(shuffledOptions.length > 0 ? shuffledOptions : (q.options ?? []))
            .map((opt) => {
              const isRight = Boolean(feedback && opt.value === q.answer);
              const isEliminated = eliminatedOptValues.includes(opt.value);
              const isMarkedWrong = isEliminated || Boolean(feedback && !feedback.ok && lastWrongOptValue === opt.value);
              const optFont = lang === 'en'
                ? 'var(--ac-font-ipa)'
                : lang === 'ja'
                  ? 'var(--ac-font-romaji)'
                  : /[āáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜü]/.test(opt.label)
                    ? 'var(--ac-font-pinyin)'
                    : 'var(--ac-font-ui)';
              return `
                <button type="button" class="yw-match-card ${isRight ? 'is-correct' : isMarkedWrong ? 'is-wrong' : ''}" data-f0-opt="${escapeHtml(opt.value)}" ${isEliminated ? 'data-eliminated="1"' : ''} ${feedback || isEliminated ? 'disabled' : ''} style="padding:14px 16px;text-align:left;align-items:flex-start;gap:4px;${isEliminated && !feedback ? 'opacity:0.5;text-decoration:line-through;' : ''}">
                  <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="font-size:15.5px;font-weight:700;font-family:${optFont};color:var(--ac-ink);">${escapeHtml(opt.label)}</span>
                    ${opt.tone ? TONE_SVG[opt.tone] : ''}
                  </div>
                  ${opt.sub ? `<span style="font-size:12.5px;color:var(--ac-muted);font-weight:500;">${escapeHtml(opt.sub)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>
        ${
          retryPromptHint && !feedback
            ? `<div data-f0-retry-hint role="status" style="margin-top:12px;padding:10px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);color:var(--ac-gold-deep);font-size:13.5px;font-weight:700;">${escapeHtml(retryPromptHint)}</div>`
            : ''
        }
      `;
    } else if (q.kind === 'syllable-build') {
      const slotsCount = q.buildSlotsCount ?? 2;
      const chosenIds = new Set(buildChosen.map((c) => c.idx));
      const preview = buildChosen.map((c) => c.text).join(q.buildJoiner ?? '');

      bodyHtml = `
        <div style="padding:18px 20px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-border);margin:14px 0 18px;">
          ${q.displaySub ? `<div style="font-size:14px;font-weight:800;color:${theme.text};margin-bottom:10px;">${escapeHtml(q.displaySub)}</div>` : ''}
          ${
            q.speakText
              ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
                  <button type="button" class="btn btn-listen" data-f0-play="0.9">${ICON_SPEAKER} Nghe âm cần ghép</button>
                  <button type="button" class="btn btn-soft" data-f0-play="0.68">${ICON_SLOW} Nghe chậm</button>
                </div>`
              : ''
          }
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px;border-radius:14px;background:var(--ac-bg-soft);border:2px dashed var(--ac-border-strong);">
            ${Array.from({ length: slotsCount }, (_, sIdx) => {
              const placed = buildChosen[sIdx];
              const plus = sIdx > 0 ? `<span style="font-size:20px;font-weight:800;color:var(--ac-muted);">+</span>` : '';
              return `${plus}<button type="button" class="yw-match-card ${placed ? 'is-selected' : ''}" data-f0-remove-slot="${sIdx}" ${!placed || feedback ? 'disabled' : ''} style="min-width:86px;min-height:56px;padding:8px 14px;font-size:22px;font-weight:800;">
                ${placed ? escapeHtml(placed.text) : `<span style="color:var(--ac-muted);font-size:15px;">Mảnh ${sIdx + 1}</span>`}
              </button>`;
            }).join('')}
            <span style="font-size:20px;font-weight:800;color:var(--ac-muted);">→</span>
            <span style="font-size:24px;font-weight:800;color:${theme.text};min-width:68px;">${preview ? escapeHtml(preview) : '…'}</span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:18px;">
          ${buildPool
            .map((tile) => {
              const used = chosenIds.has(tile.idx);
              return `
                <button type="button" class="yw-match-card" data-f0-pick-tile="${tile.idx}" ${used || feedback || buildChosen.length >= slotsCount ? 'disabled' : ''} style="min-height:66px;padding:10px 12px;${used ? 'opacity:0.35;' : ''}">
                  <span style="font-size:22px;font-weight:800;color:var(--ac-ink);">${escapeHtml(tile.text)}</span>
                  ${tile.sub ? `<span style="font-size:11.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(tile.sub)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          !feedback
            ? `<div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="button" class="btn btn-soft" data-f0-clear-build ${buildChosen.length === 0 ? 'disabled' : ''}>Xóa ghép lại</button>
                <button type="button" class="btn btn-comm" data-f0-check-build ${buildChosen.length < slotsCount ? 'disabled' : ''} style="background:${theme.brand};border-color:${theme.brand};border-bottom-color:${theme.deep};min-width:160px;">Kiểm tra</button>
              </div>`
            : ''
        }
      `;
    } else if (q.kind === 'match-pairs') {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px;">
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${mpLeft
              .map((it) => {
                const matched = mpMatched.has(it.id);
                const selected = mpSelLeft === it.id;
                const wrong = mpWrong && selected;
                return `
                  <button type="button" class="yw-match-card ${matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : ''}" data-f0-mp-left="${escapeHtml(it.id)}" ${matched || feedback ? 'disabled' : ''} style="min-height:68px;padding:10px 12px;">
                    <span style="font-size:19px;font-weight:800;">${escapeHtml(it.left)}</span>
                    ${it.leftSub ? `<span style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(it.leftSub)}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${mpRight
              .map((it) => {
                const matched = mpMatched.has(it.id);
                const selected = mpSelRight === it.id;
                const wrong = mpWrong && selected;
                return `
                  <button type="button" class="yw-match-card ${matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : ''}" data-f0-mp-right="${escapeHtml(it.id)}" ${matched || feedback ? 'disabled' : ''} style="min-height:68px;padding:10px 12px;">
                    <span style="font-size:14px;font-weight:700;line-height:1.35;">${escapeHtml(it.right)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        ${mpWrongFeedback ? `<div data-mp-wrong-feedback role="alert" style="margin-top:10px;padding:8px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;text-align:center;">${escapeHtml(mpWrongFeedback)}</div>` : ''}
      `;
    }

    shell.body.innerHTML = `
      <section class="clay-card" style="padding:24px 22px;max-width:700px;margin:10px auto 96px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <span class="yw-room-pill">${escapeHtml(q.badgeVi)}</span>
          <button type="button" class="btn btn-sm btn-soft" data-f0-review-guide style="font-size:12px;">Xem lại lý thuyết</button>
        </div>
        ${
          q.isRetry
            ? `<div style="padding:9px 13px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.4);font-size:13px;font-weight:700;color:var(--ac-gold-deep);margin-bottom:12px;">Ôn lại câu vừa nhầm để nhớ chắc hơn nhé.</div>`
            : ''
        }
        <h2 data-screen-prompt style="margin:0 0 6px;font-size:19.5px;font-weight:800;color:var(--ac-ink);line-height:1.4;">${escapeHtml(q.promptVi)}</h2>
        ${bodyHtml}
      </section>
    `;

    // Gắn sự kiện tương tác
    shell.body.querySelector('[data-f0-review-guide]')?.addEventListener('click', () => {
      clearFeedbackBar();
      savedPracticeIdx = qIdx;
      phase = 'guide';
      slideIdx = 0;
      render();
    });

    shell.body.querySelectorAll<HTMLElement>('[data-f0-play]').forEach((b) => {
      b.addEventListener('click', () => {
        if (q.speakText) playSound(q.speakText, Number(b.dataset.f0Play) || 0.92);
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-f0-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback) return;
        const val = b.dataset.f0Opt ?? '';
        if (eliminatedOptValues.includes(val)) return;
        if (val === q.answer) {
          finishAnswer(true, q.explainVi);
          return;
        }
        // Cụm E: Thống nhất Prompt-First như bài Trung — sai lần 1 ở MCQ đánh dấu phương án sai + cho thử lại, chưa lộ đáp án!
        const optCount = (shuffledOptions.length > 0 ? shuffledOptions : (q.options ?? [])).length;
        if (!q.isRetry && eliminatedOptValues.length === 0 && optCount >= 3) {
          eliminatedOptValues = [...eliminatedOptValues, val];
          lastWrongOptValue = val;
          retryPromptHint = 'Chưa đúng — phương án bạn vừa chọn đã được đánh dấu sai. Hãy nghe/đọc kỹ lại rồi chọn lại 1 lần nữa nhé!';
          audioService.playSfx('err');
          render();
          return;
        }
        lastWrongOptValue = val;
        finishAnswer(false, q.explainVi);
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-f0-pick-tile]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback) return;
        const idx = Number(b.dataset.f0PickTile);
        const found = buildPool.find((t) => t.idx === idx);
        if (!found || buildChosen.some((c) => c.idx === idx)) return;
        buildChosen.push(found);
        render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-f0-remove-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback) return;
        const sIdx = Number(b.dataset.f0RemoveSlot);
        if (sIdx >= 0 && sIdx < buildChosen.length) {
          buildChosen.splice(sIdx, 1);
          render();
        }
      });
    });

    shell.body.querySelector('[data-f0-clear-build]')?.addEventListener('click', () => {
      buildChosen = [];
      render();
    });

    shell.body.querySelector('[data-f0-check-build]')?.addEventListener('click', () => {
      const joined = buildChosen.map((c) => c.text).join(q.buildJoiner ?? '');
      // YL-034: syllable-build đi qua chuẩn hóa mềm giống các dạng gõ khác (bỏ so sánh trần `joined === q.answer`)
      const ok = normalizeSyllableAnswer(joined) === normalizeSyllableAnswer(q.answer);
      if (ok && q.speakText) playSound(q.speakText, 0.92);
      finishAnswer(ok, q.explainVi);
    });

    const tryPairCheck = () => {
      if (!mpSelLeft || !mpSelRight) return;
      if (mpSelLeft === mpSelRight) {
        mpMatched.add(mpSelLeft);
        mpSelLeft = null;
        mpSelRight = null;
        mpWrongFeedback = '';
        audioService.playSfx('ok');
        if (q.pairs && mpMatched.size >= q.pairs.length) {
          finishAnswer(true, q.explainVi);
          return;
        }
        render();
      } else {
        mpWrong = true;
        mpWrongFeedback = 'Chưa khớp rồi — hãy nhìn lại cặp thẻ và thử ghép lại nhé!';
        audioService.playSfx('err');
        render();
        window.setTimeout(() => {
          if (disposed) return;
          mpSelLeft = null;
          mpSelRight = null;
          mpWrong = false;
          render();
        }, 460);
      }
    };

    shell.body.querySelectorAll<HTMLElement>('[data-f0-mp-left]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback || mpWrong) return;
        const id = b.dataset.f0MpLeft ?? '';
        mpSelLeft = id;
        const item = mpLeft.find((x) => x.id === id);
        if (item?.speakText) playSound(item.speakText, 0.9);
        if (mpSelRight) tryPairCheck();
        else render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-f0-mp-right]').forEach((b) => {
      b.addEventListener('click', () => {
        if (feedback || mpWrong) return;
        mpSelRight = b.dataset.f0MpRight ?? '';
        if (mpSelLeft) tryPairCheck();
        else render();
      });
    });

    renderFeedbackBar();
  };

  render();

  return () => {
    disposed = true;
    clearFeedbackBar();
    stopLangSpeech();
    audioService.stop();
  };
}
