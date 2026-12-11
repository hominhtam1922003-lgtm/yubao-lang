import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderFocusShell } from '../components/AppShell';
import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterLangWordsForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import { loadLangCourse, loadLangProgress, loadLangStageWords, mergeUnitWords, saveLangMatchBest } from '../services/langCourseEngine';
import { loadPrereqMap } from '../services/contentLoader';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { getJapaneseFuriganaEnabled, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { getLangTaughtSet, resolveLangTaughtWordPool } from '../services/prereqGraph';
import { ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { shuffleDeranged, shuffleWithSeed } from '../utils/shuffle';

export async function renderLangMatchMadnessScreen(root: HTMLElement, lang: LangCode): Promise<() => void> {
  const [settings, course, s1, s2, s3, s4, prereqMap] = await Promise.all([
    ensureSettings(),
    loadLangCourse(lang),
    loadLangStageWords(lang, 1),
    loadLangStageWords(lang, 2),
    loadLangStageWords(lang, 3),
    loadLangStageWords(lang, 4),
    loadPrereqMap(),
  ]);
  const langPrereqNodes = prereqMap?.tracks?.[lang] ?? [];
  const activeBand = resolveEffectiveAgeBand(settings);
  const isPreschool = activeBand === '4-6';
  const stageExtras: Record<1 | 2 | 3 | 4, LangVocabItem[]> = { 1: s1, 2: s2, 3: s3, 4: s4 };
  const allWords = filterLangWordsForAgeBand(
    course.units.flatMap((u) => mergeUnitWords(u, stageExtras[u.stage])),
    activeBand,
  );

  const shell = renderFocusShell({
    root,
    progressPct: 100,
    accentVar: course.accentColor,
    backHref: `#/${lang}/path`,
    preferExplicitBackHref: true,
  });
  const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageEl) {
    stageEl.style.setProperty('--ac-brand', course.accentColor);
    stageEl.style.setProperty('--ac-brand-deep', course.accentDeep);
    stageEl.style.setProperty('--ac-brand-soft', course.accentSoft);
    stageEl.style.setProperty('--ac-brand-text', course.accentText);
  }

  let phase: 'ready' | 'playing' | 'summary' = 'ready';
  const placedSt = loadLangProgress(lang).placedStage ?? 1;
  let stageFilter: 1 | 2 | 3 | 4 | 'all' = isPreschool ? 1 : (Math.max(1, Math.min(4, placedSt)) as 1 | 2 | 3 | 4);
  let timeLeft = 60;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let matchedPairs = 0;
  let misses = 0;
  let isNewBest = false;
  let earnedCoins = 0;
  let timerId: number | null = null;
  let disposed = false;

  let roundLeft: LangVocabItem[] = [];
  let roundRight: LangVocabItem[] = [];
  let selL: string | null = null;
  let selR: string | null = null;
  let matched = new Set<string>();
  let wrong: { l?: string; r?: string } | null = null;
  let wrongFeedbackMsg = '';
  let roundSeq = 0;

  const resolveTaughtPoolForScope = (): LangVocabItem[] => {
    const lp = loadLangProgress(lang);
    const taughtIds = getLangTaughtSet({
      lang,
      prereqNodes: langPrereqNodes,
      completedSteps: lp.completedSteps,
      completedLegendaryUnits: lp.legendaryUnits,
    });
    if (taughtIds.size === 0) return [];
    const basePool = isPreschool
      ? filterLangWordsForAgeBand(
          course.units
            .filter((u) => u.stage === 1)
            .flatMap((u) => mergeUnitWords(u, stageExtras[1])),
          '4-6',
        )
      : stageFilter === 'all'
        ? allWords
        : filterLangWordsForAgeBand(
            course.units
              .filter((u) => u.stage === stageFilter)
              .flatMap((u) => mergeUnitWords(u, stageExtras[u.stage])),
            activeBand,
          );
    const inScope = resolveLangTaughtWordPool(basePool, taughtIds);
    if (inScope.length >= 2) return inScope;
    return resolveLangTaughtWordPool(allWords, taughtIds);
  };

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const nextRound = () => {
    // Lỗi 8: Chỉ sử dụng từ nằm trong taught_set của hồ sơ hiện tại
    const pool = resolveTaughtPoolForScope();
    roundSeq += 1;
    const shuffled = shuffleWithSeed(pool, Date.now() % 10000 + roundSeq * 37);
    const picked: LangVocabItem[] = [];
    const usedText = new Set<string>();
    const usedMean = new Set<string>();
    for (const w of shuffled) {
      const tk = w.text.trim().toLowerCase();
      const mk = w.meaningVi.trim().toLowerCase();
      if (usedText.has(tk) || usedMean.has(mk)) continue;
      usedText.add(tk);
      usedMean.add(mk);
      picked.push(w);
      if (picked.length >= 5) break;
    }
    const salt = Math.floor(Math.random() * 100000);
    roundLeft = shuffleWithSeed(picked, salt + roundSeq * 13 + 3);
    roundRight = shuffleDeranged(picked, roundLeft.map((w) => w.id), salt + roundSeq * 29 + 7);
    selL = null;
    selR = null;
    matched = new Set();
    wrong = null;
  };

  const finishGame = async () => {
    if (phase !== 'playing') return;
    stopTimer();
    phase = 'summary';
    isNewBest = saveLangMatchBest(lang, score);
    // Treo máy 60s không ghép cặp nào -> 0 XP, 0 Ngọc, không tính quest (DT2-066 H184/H186)
    const xp = matchedPairs > 0 ? Math.max(15, Math.min(90, Math.round(score / 8))) : 0;
    if (matchedPairs > 0) {
      confetti({ particleCount: isNewBest ? 95 : 55, spread: 75, origin: { y: 0.65 } });
      audioService.playSfx('cheer');
    }
    const before = await ensureProgress();
    const after = await recordStudyActivity({
      xpEarned: xp,
      gemsEarned: xp > 0 ? undefined : 0,
      source: 'match',
      activityKey: `match:${lang}:${stageFilter}`,
    });
    if (matchedPairs > 0) {
      const acc = matchedPairs + misses > 0 ? Math.round((matchedPairs / (matchedPairs + misses)) * 100) : 0;
      recordDailyQuestProgress({ lessons: 1, highAcc: matchedPairs >= 3 && acc >= 90 ? 1 : 0 });
    }
    earnedCoins = Math.max(0, getGems(after) - getGems(before));
    if (!disposed) render();
  };

  const startGame = () => {
    if (resolveTaughtPoolForScope().length < 2) {
      phase = 'ready';
      render();
      return;
    }
    wrongFeedbackMsg = '';
    score = 0;
    combo = 0;
    maxCombo = 0;
    matchedPairs = 0;
    misses = 0;
    timeLeft = 60;
    phase = 'playing';
    nextRound();
    render();
    stopTimer();
    timerId = window.setInterval(() => {
      timeLeft -= 1;
      shell.setProgress(Math.round((timeLeft / 60) * 100), `${timeLeft}s`);
      const tEl = shell.body.querySelector<HTMLElement>('[data-lmm-timer]');
      if (tEl) tEl.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) void finishGame();
    }, 1000);
  };

  const checkMatch = () => {
    if (!selL || !selR) return;
    if (selL === selR) {
      matched.add(selL);
      wrongFeedbackMsg = '';
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      const mult = combo >= 12 ? 5 : combo >= 8 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
      score += 10 * mult;
      matchedPairs += 1;
      selL = null;
      selR = null;
      audioService.playSfx('ok');
      if (matched.size >= roundLeft.length) {
        nextRound();
      }
      render();
    } else {
      combo = 0;
      misses += 1;
      wrong = { l: selL, r: selR };
      wrongFeedbackMsg = 'Chưa khớp rồi — hãy nhìn kỹ cặp từ và thử ghép lại nhé!';
      audioService.playSfx('err');
      render();
      window.setTimeout(() => {
        if (disposed || phase !== 'playing') return;
        wrong = null;
        selL = null;
        selR = null;
        render();
      }, 420);
    }
  };

  const render = () => {
    const best = loadLangProgress(lang).matchBestScore ?? 0;

    if (phase === 'ready') {
      shell.setProgress(100, '60s');
      if (resolveTaughtPoolForScope().length < 2) {
        shell.body.innerHTML = `
          <section class="clay-card" data-quick-practice-empty="1" style="padding:32px 26px;max-width:560px;margin:16px auto 0;text-align:center;">
            <div style="margin-bottom:10px;"><span class="yw-room-pill">Ghép cặp 60 giây</span></div>
            <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">Chưa có từ đã học để luyện nhanh</h1>
            <p style="margin:0 0 20px;color:var(--ac-muted);font-size:14.5px;line-height:1.55;">
              Phòng Ghép cặp chỉ lấy các từ bạn đã học trên Lộ trình ${escapeHtml(course.schoolNameVi)} để không trộn từ lạ. Hãy hoàn thành bài học đầu tiên rồi quay lại nhé!
            </p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <a href="#/${lang}/path" class="btn btn-comm">Bắt đầu học trên Lộ trình →</a>
            </div>
          </section>
        `;
        return;
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;max-width:600px;margin:16px auto 0;text-align:center;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Match Madness · 60 giây</span></div>
          <h1 style="margin:0 0 8px;font-size:25px;color:var(--ac-ink);">Ghép cặp 60 giây · ${escapeHtml(course.schoolNameVi)}</h1>
          <p style="margin:0 0 18px;color:var(--ac-muted);font-size:14.5px;">Chạm từ bên trái để nghe phát âm mẫu rồi nối nhanh với nghĩa bên phải. Combo liên tiếp nhân điểm tới <strong>×5</strong>.</p>
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
            ${(isPreschool ? ([1] as const) : (['all', 1, 2, 3, 4] as const))
              .map(
                (st) => `
                <button type="button" class="btn btn-sm ${stageFilter === st ? 'btn-comm' : 'btn-soft'}" data-lmm-st="${st}">
                  ${isPreschool ? 'Từ vui Mầm non (4–6 tuổi)' : st === 'all' ? 'Tổng hợp 4 Cấp' : `Cấp ${st}`}
                </button>
              `,
              )
              .join('')}
          </div>
          ${best > 0 ? `<div style="margin-bottom:18px;"><span class="yw-combo-pill">Kỷ lục: ${best} điểm</span></div>` : ''}
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-lmm-start style="padding:13px 28px;font-size:16px;">Bắt đầu 60 giây →</button>
            <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      shell.body.querySelectorAll<HTMLElement>('[data-lmm-st]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = b.dataset.lmmSt;
          stageFilter = v === 'all' ? 'all' : (Number(v) as 1 | 2 | 3 | 4);
          render();
        });
      });
      shell.body.querySelector('[data-lmm-start]')?.addEventListener('click', startGame);
      return;
    }

    if (phase === 'summary') {
      const acc = matchedPairs + misses > 0 ? Math.round((matchedPairs / (matchedPairs + misses)) * 100) : 0;
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;max-width:580px;margin:16px auto 0;text-align:center;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill ${isNewBest ? 'is-legendary' : ''}">${isNewBest ? 'Kỷ lục mới' : 'Hết giờ'}</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">Ghép được ${matchedPairs} cặp · Chính xác ${acc}%</h1>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0 20px;">
            <div style="padding:14px 10px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">ĐIỂM SỐ</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);">${score}</div>
            </div>
            <div style="padding:14px 10px;border-radius:16px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-gold-deep);">COMBO MAX</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);">×${maxCombo}</div>
            </div>
            <div style="padding:14px 10px;border-radius:16px;background:var(--ac-sky-soft);border:1.5px solid rgba(14,165,233,0.35);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-sky-deep);">NGỌC THƯỞNG</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);">+${earnedCoins}</div>
            </div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-lmm-again>Chơi lại phá kỷ lục</button>
            <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      shell.body.querySelector('[data-lmm-again]')?.addEventListener('click', startGame);
      return;
    }

    const mult = combo >= 12 ? 5 : combo >= 8 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
    shell.body.innerHTML = `
      <div class="ac-question-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="yw-hearts-pill" data-lmm-timer>${timeLeft}s</span>
            <span class="yw-room-pill">Điểm: ${score}</span>
            ${combo >= 2 ? `<span class="yw-combo-pill">Combo ×${combo} (Nhân ${mult}×)</span>` : ''}
          </div>
          <span style="font-size:13px;font-weight:700;color:var(--ac-muted);">${matchedPairs} cặp</span>
        </div>
        <div class="yw-match-grid">
          <div class="yw-match-col">
            ${roundLeft
              .map((w) => {
                const m = matched.has(w.id);
                const cls = m ? 'is-matched' : wrong?.l === w.id ? 'is-wrong' : selL === w.id ? 'is-selected' : '';
                const showJaFuri = lang === 'ja' && getJapaneseFuriganaEnabled();
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mm-l="${escapeHtml(w.id)}" ${m ? 'disabled' : ''}>
                    <span lang="${lang === 'ja' ? 'ja' : 'en'}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:18px;font-weight:800;">${showJaFuri && w.reading && w.reading !== w.text && /[\u4E00-\u9FFF]/.test(w.text) ? renderJapaneseRubyHtml(w.text, w.reading) : escapeHtml(w.text)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="yw-match-col">
            ${roundRight
              .map((w) => {
                const m = matched.has(w.id);
                const cls = m ? 'is-matched' : wrong?.r === w.id ? 'is-wrong' : selR === w.id ? 'is-selected' : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mm-r="${escapeHtml(w.id)}" ${m ? 'disabled' : ''}>
                    <span style="font-size:15px;">${escapeHtml(w.meaningVi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        ${wrongFeedbackMsg ? `<div data-mp-wrong-feedback role="alert" style="margin-top:10px;padding:8px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;text-align:center;">${escapeHtml(wrongFeedbackMsg)}</div>` : ''}
      </div>
    `;

    shell.body.querySelectorAll<HTMLElement>('[data-mm-l]').forEach((b) => {
      b.addEventListener('click', () => {
        if (wrong || phase !== 'playing') return;
        selL = b.dataset.mmL ?? '';
        const found = roundLeft.find((x) => x.id === selL);
        if (found) speakLangText(lang, found.text, 1.05);
        checkMatch();
        if (!wrong) render();
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-mm-r]').forEach((b) => {
      b.addEventListener('click', () => {
        if (wrong || phase !== 'playing') return;
        selR = b.dataset.mmR ?? '';
        checkMatch();
        if (!wrong) render();
      });
    });
  };

  render();
  return () => {
    disposed = true;
    stopTimer();
    stopLangSpeech();
  };
}
