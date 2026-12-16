import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderFocusShell } from '../components/AppShell';
import { renderLangAppShell } from '../components/LangShell';
import { renderMediaHubNavHtml } from '../components/HubNav';
import {
  closeKaraokeListeningRoom,
  openKaraokeListeningRoom,
  renderListeningRoomBannerHtml,
} from '../components/KaraokeListeningRoom';
import { buildLangStageListeningPlaylist, type ListeningMode } from '../services/listeningRoomService';
import type { LangCode } from '../data/lang/langTypes';
import { isTopicAllowedForPreschool, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterLangWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import { extractEnPreTeachKeywords, extractJaPreTeachKeywords } from '../services/readingCoverage';
import { getEnglishAccent } from '../services/langSpeech';
import {
  buildKnownTokenSet,
  evaluateExtensiveListeningCoverage,
  renderExtensiveBadgeHtml,
  type ExtensiveListeningEval,
} from '../services/extensiveListeningCoverage';
import { loadLangCourse, loadLangProgress, markLangStepDone, recordLangMistake } from '../services/langCourseEngine';
import { getJapaneseFuriganaEnabled, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { getXpBoostMultiplier } from '../services/mistakeBank';
import { addCardToSrs, ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import { safeSessionGetItem, safeSessionSetItem } from '../services/storageGuard';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { shuffleWithSeed } from '../utils/shuffle';

export async function renderLangStoriesScreen(root: HTMLElement, lang: LangCode, unitId?: number): Promise<() => void> {
  const entryHash = typeof window !== 'undefined' ? window.location.hash : '';
  const [progress, settings, course] = await Promise.all([ensureProgress(), ensureSettings(), loadLangCourse(lang)]);
  const lp = loadLangProgress(lang);
  const doneSet = new Set(lp.completedSteps);

  const ageBand = resolveEffectiveAgeBand(settings);

  if (!unitId) {
    const allowedStages = course.stages.filter((st) =>
      course.units.some(
        (u) =>
          u.stage === st.id &&
          isUnitAllowedForAgeBand(lang, u.stage, u.id, ageBand) &&
          (ageBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'story')),
      ),
    );
    const savedLibStage = Number(safeSessionGetItem(`yubao-lib-stage-${lang}-stories`) ?? 0) || 0;
    let activeStage: 1 | 2 | 3 | 4 =
      ageBand === '4-6'
        ? 1
        : savedLibStage >= 1 && savedLibStage <= 4
          ? (savedLibStage as 1 | 2 | 3 | 4)
          : lp.lastActiveStage ?? lp.placedStage ?? 1;
    if (!allowedStages.some((st) => st.id === activeStage)) {
      activeStage = (allowedStages[0]?.id ?? 1) as 1 | 2 | 3 | 4;
    }
    const completedUnits = new Set<number>();
    for (const stepKey of doneSet) {
      // GỐC 1: Chỉ tính bài học chính (uX:sY), KHÔNG lấy uX:story hay uX:radio
      const m = stepKey.match(/^u(\d+):s\d+$/);
      if (m) completedUnits.add(Number(m[1]));
    }
    const knownLangTokens = buildKnownTokenSet(
      lang,
      course.units.filter((u) => completedUnits.has(u.id)).flatMap((u) => u.words.map((w) => w.text)),
    );
    const body = renderLangAppShell({ root, lang, progress, settings });
    const renderLib = () => {
      const rawUnits = course.units.filter(
        (u) =>
          u.stage === activeStage &&
          isUnitAllowedForAgeBand(lang, u.stage, u.id, ageBand) &&
          (ageBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'story')),
      );
      const evalMap = new Map<number, ExtensiveListeningEval>();
      for (const u of rawUnits) {
        evalMap.set(
          u.id,
          evaluateExtensiveListeningCoverage({
            lang,
            texts: u.story.lines.map((l) => l.target),
            knownTokens: knownLangTokens,
            topicCompleted: completedUnits.has(u.id),
            prereqTopicId: u.id,
          }),
        );
      }
      // Lỗi 110: Giữ nguyên thứ tự chủ đề tăng dần (1, 2, 3...) thay vì đảo nhảy số
      const units = [...rawUnits].sort((a, b) => a.id - b.id);
      const stagePlaylist = buildLangStageListeningPlaylist({
        lang,
        course,
        stage: activeStage,
        ageBand,
        source: 'stories',
      });
      body.innerHTML = `
        ${renderMediaHubNavHtml(lang, 'stories', { hideSongs: resolveEffectiveAgeBand(settings) === '4-6' })}
        ${renderListeningRoomBannerHtml({ playlist: stagePlaylist })}
        <div class="ac-stage-bar" style="margin-bottom:18px;">
          ${allowedStages
            .map(
              (st) => `
              <button type="button" class="ac-stage-tab ${st.id === activeStage ? 'is-active' : ''}" data-lst-stage="${st.id}">
                ${escapeHtml(st.shortLabel)}
              </button>
            `,
            )
            .join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:12px;">
          ${units.length === 0
            ? `<div class="clay-card" data-lib-empty-stage style="grid-column:1/-1;padding:24px;text-align:center;">
                 <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Chặng này chưa có truyện phù hợp độ tuổi của hồ sơ</div>
                 <a href="#/${lang}/path" class="btn btn-sm btn-comm">Về Lộ trình học</a>
               </div>`
            : units
            .map((u) => {
              const isDone = doneSet.has(`u${u.id}:story`);
              return `
                <article class="clay-card" style="padding:18px;display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="chip">${escapeHtml(u.levelBadge)} · Chủ đề ${u.id}</span>
                    ${isDone ? `<span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Đã đọc</span>` : ''}
                  </div>
                  <h3 style="margin:0;font-size:17px;color:var(--ac-ink);">${escapeHtml(u.story.title)}</h3>
                  ${renderExtensiveBadgeHtml(evalMap.get(u.id)!)}
                  <div style="font-size:13px;color:var(--ac-muted);">${escapeHtml(u.story.subtitleVi)}</div>
                  <a href="#/${lang}/stories/${u.id}" class="btn btn-sm btn-comm" style="margin-top:auto;">Mở truyện →</a>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLElement>('[data-lst-stage]').forEach((b) => {
        b.addEventListener('click', () => {
          activeStage = (Number(b.dataset.lstStage) || 1) as 1 | 2 | 3 | 4;
          safeSessionSetItem(`yubao-lib-stage-${lang}-stories`, String(activeStage));
          renderLib();
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-open-listening-room]').forEach((b) => {
        b.addEventListener('click', () => {
          const initialMode = (b.dataset.openListeningRoom as ListeningMode) || 'continuous';
          openKaraokeListeningRoom(stagePlaylist, { initialMode });
        });
      });
    };
    renderLib();
    return () => {
      closeKaraokeListeningRoom();
      stopLangSpeech();
      audioService.stop();
    };
  }

  const unit = course.units.find((u) => u.id === unitId) ?? course.units[0];
  // Wave 19: Ghi nhớ đúng Chặng của truyện đang mở để bấm Quay lại / X luôn về đúng Chặng đó
  if (unit.stage >= 1 && unit.stage <= 4) {
    safeSessionSetItem(`yubao-lib-stage-${lang}-stories`, String(unit.stage));
  }
  if (!isUnitAllowedForAgeBand(lang, unit.stage, unit.id, ageBand)) {
    const blockedShell = renderFocusShell({ root, progressPct: 0, accentVar: course.accentColor, backHref: `#/${lang}/stories`, preferExplicitBackHref: true });
    blockedShell.body.innerHTML = `
      <section class="clay-card" data-age-blocked-story="1" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
        <div style="margin-bottom:10px;"><span class="yw-room-pill">Nội dung theo nhóm tuổi</span></div>
        <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">Truyện này dành cho nhóm tuổi lớn hơn</h1>
        <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">Hãy chọn truyện phù hợp lứa tuổi trong thư viện nhé!</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/${lang}/stories" class="btn btn-comm">Về thư viện truyện</a>
          <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
        </div>
      </section>
    `;
    return () => {
      stopLangSpeech();
      audioService.stop();
    };
  }
  const story = unit.story;
  // Wave 15 (#10 & #15): Back về đúng thư viện Truyện của ngôn ngữ hiện tại, thanh tiến độ bắt đầu ở 0%
  const shell = renderFocusShell({
    root,
    progressPct: 0,
    accentVar: course.accentColor,
    backHref: `#/${lang}/stories`,
    preferExplicitBackHref: true,
  });
  const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageEl) {
    stageEl.style.setProperty('--ac-brand', course.accentColor);
    stageEl.style.setProperty('--ac-brand-deep', course.accentDeep);
    stageEl.style.setProperty('--ac-brand-soft', course.accentSoft);
    stageEl.style.setProperty('--ac-brand-text', course.accentText);
  }

  let revealedLines = 1;
  let showVi = false;
  let showFuri = getJapaneseFuriganaEnabled();
  const qAns = new Map<string, { picked: number; ok: boolean; wrongPicks: number[] }>();
  let done = false;
  let recorded = false;
  let coinsDelta = 0;
  let actualXpDelta = 35;
  let xpCapped = false;
  let disposed = false;

  const render = () => {
    const totalSteps = Math.max(1, story.lines.length + story.questions.length - 1);
    const progressCount = Math.max(0, revealedLines - 1) + qAns.size;
    shell.setProgress(done ? 100 : Math.min(96, Math.round((progressCount / totalSteps) * 100)));

    if (done) {
      if (!recorded) {
        recorded = true;
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
        markLangStepDone(lang, `u${unit.id}:story`);
        void (async () => {
          const before = await ensureProgress();
          const boostMult = getXpBoostMultiplier();
          const after = await recordStudyActivity({
            xpEarned: 35 * boostMult,
            completedLessonId: `story:${lang}:u${unit.id}`,
            source: 'story',
            activityKey: `story:${lang}:u${unit.id}`,
          });
          // Cụm I (53) + B1: Chỉ nạp từ phù hợp nhóm tuổi vào kho FSRS khi hoàn thành Truyện EN/JA
          for (const w of filterLangWordsForAgeBand(unit.words, ageBand).slice(0, 6)) {
            await addCardToSrs({
              itemId: w.id,
              facet: 'vocab',
              hanzi: w.text,
              pinyin: w.reading ? `${w.reading} · ${w.phonetic}` : w.phonetic,
              meaningVi: w.meaningVi,
              tags: [`${lang}-u${unit.id}`, 'story'],
            }).catch(() => {});
          }
          actualXpDelta = Math.max(0, after.xp - before.xp);
          xpCapped = actualXpDelta < 35;
          coinsDelta = Math.max(0, getGems(after) - getGems(before));
          if (!disposed) render();
        })();
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành Truyện tương tác</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">${escapeHtml(story.title)}</h1>
          <p style="color:var(--ac-muted);margin:0 0 20px;">+${actualXpDelta} XP Đọc hiểu${xpCapped ? ' (đã chạm trần XP hôm nay)' : ''} ${coinsDelta > 0 ? `· +${coinsDelta} Ngọc` : ''}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="#/${lang}/radio/${unit.id}" class="btn btn-comm">Sang Đài Radio Chủ đề ${unit.id} →</a>
            <a href="#/review" class="btn btn-listen">Ôn tập hôm nay →</a>
            <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      return;
    }

    const linesDone = revealedLines >= story.lines.length;
    // Bug 140: Chỉ cho phép hoàn thành truyện khi đã trả lời ĐÚNG toàn bộ câu hỏi hiểu ý (trả lời sai phải chọn lại!)
    const allQDone = story.questions.every((q) => qAns.get(q.id)?.ok === true);

    shell.body.innerHTML = `
      <div class="ac-question-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <span class="yw-room-pill">${escapeHtml(unit.levelBadge)} · Truyện Chủ đề ${unit.id}</span>
            <h1 style="margin:6px 0 0;font-size:22px;color:var(--ac-ink);">${escapeHtml(story.title)}</h1>
          </div>
          <div style="display:flex;gap:8px;">
            ${lang === 'ja' ? `<button type="button" class="btn btn-sm ${showFuri ? 'btn-comm' : 'btn-soft'}" data-lst-furi>Furigana: ${showFuri ? 'Bật' : 'Tắt'}</button>` : ''}
            <button type="button" class="btn btn-sm ${showVi ? 'btn-listen' : 'btn-soft'}" data-lst-vi>Dịch Việt: ${showVi ? 'Hiện' : 'Ẩn'}</button>
          </div>
        </div>

        ${(() => {
          const preTeach =
            lang === 'en'
              ? extractEnPreTeachKeywords(
                  story.lines.map((l) => l.target),
                  getEnglishAccent(),
                  5,
                )
              : lang === 'ja'
                ? extractJaPreTeachKeywords(
                    story.lines.map((l) => l.target),
                    5,
                  )
                : [];
          if (preTeach.length === 0) return '';
          return `<div class="clay-card" data-lst-preteach style="margin-bottom:14px;padding:12px 14px;background:var(--ac-bg-soft);">
            <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;text-transform:uppercase;">Từ khoá mới trong truyện (xem trước · chạm để nghe)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${preTeach
                .map(
                  (kw) =>
                    `<button type="button" class="chip" data-lst-preteach-play="${escapeHtml(kw.term)}" style="cursor:pointer;font-size:12.5px;border:1px solid var(--ac-border);background:var(--ac-surface);"><strong class="${lang === 'ja' ? 'ja-text' : ''}">${escapeHtml(kw.term)}</strong> <span class="${lang === 'en' ? 'ipa-text' : ''}" style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(kw.phonetic)}</span> · ${escapeHtml(kw.vi)}</button>`,
                )
                .join('')}
            </div>
          </div>`;
        })()}

        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:18px;">
          ${story.lines
            .slice(0, revealedLines)
            .map(
              (ln, i) => `
              <article class="clay-card" style="padding:18px 20px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">${escapeHtml(ln.speaker)}</span>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-sm btn-listen" data-lst-play="${i}">Nghe</button>
                    <button type="button" class="btn btn-sm btn-soft" data-lst-slow="${i}">Chậm</button>
                  </div>
                </div>
                <div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:21px;font-weight:700;color:var(--ac-ink);line-height:1.85;">${lang === 'ja' && showFuri && ln.reading ? renderJapaneseRubyHtml(ln.target, ln.reading) : escapeHtml(ln.target)}</div>
                ${showVi ? `<div style="font-size:14px;color:var(--ac-muted);margin-top:6px;">${escapeHtml(ln.vi)}</div>` : ''}
              </article>
            `,
            )
            .join('')}
        </div>

        ${
          linesDone
            ? `<div style="display:flex;flex-direction:column;gap:14px;margin-bottom:20px;">
                ${story.questions
                  .map((q) => {
                    const ans = qAns.get(q.id);
                    const qSeed =
                      unit.id * 47 +
                      Array.from(q.id).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 11);
                    const shuffledOpts = shuffleWithSeed(
                      q.options.map((opt, origIdx) => ({ opt, origIdx })),
                      Math.abs(qSeed),
                    );
                    return `
                      <article class="clay-card" style="padding:20px;border-color:var(--ac-gold);">
                        <div style="margin-bottom:8px;"><span class="yw-room-pill">Câu hỏi hiểu truyện</span></div>
                        <div style="font-weight:800;font-size:16.5px;margin-bottom:12px;color:var(--ac-ink);">${escapeHtml(q.q)}</div>
                        <div style="display:flex;flex-direction:column;gap:8px;">
                          ${shuffledOpts
                            .map(
                              ({ opt, origIdx }) => {
                                const isSolved = Boolean(ans?.ok);
                                const isWrongPick = Boolean(ans?.wrongPicks.includes(origIdx));
                                const matchedWord = unit.words.find((w) => w.text.toLowerCase() === opt.trim().toLowerCase());
                                return `
                              <button type="button" class="yw-match-card ${isSolved && origIdx === q.answer ? 'is-correct' : isWrongPick ? 'is-wrong' : ''}" data-lst-q="${escapeHtml(q.id)}" data-lst-o="${origIdx}" ${isSolved || isWrongPick ? 'disabled' : ''}>
                                ${matchedWord && (lang !== 'ja' || showFuri) ? `<span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(matchedWord.reading || matchedWord.phonetic)}</span>` : ''}
                                <span style="font-size:15px;">${escapeHtml(opt)}</span>
                                ${matchedWord ? `<span style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(matchedWord.meaningVi)}</span>` : ''}
                              </button>
                            `;
                              },
                            )
                            .join('')}
                        </div>
                        ${ans ? `<div style="margin-top:10px;font-size:13.5px;font-weight:700;color:${ans.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">${ans.ok ? `Chuẩn xác! ${escapeHtml(q.explainVi)}` : 'Chưa đúng — hãy đọc lại lời thoại phía trên và chọn lại đáp án đúng nhé!'}</div>` : ''}
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
            : ''
        }

        <div style="display:flex;justify-content:center;">
          ${
            !linesDone
              ? `<button type="button" class="btn btn-comm" data-lst-next style="min-width:220px;">Tiếp tục diễn biến →</button>`
              : `<button type="button" class="btn btn-comm" data-lst-finish style="min-width:220px;" ${allQDone ? '' : 'disabled'}>Hoàn thành truyện</button>`
          }
        </div>
      </div>
    `;

    shell.body.querySelector('[data-lst-vi]')?.addEventListener('click', () => {
      showVi = !showVi;
      render();
    });
    shell.body.querySelector('[data-lst-furi]')?.addEventListener('click', () => {
      showFuri = !showFuri;
      render();
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lst-preteach-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const term = b.dataset.lstPreteachPlay ?? '';
        stopLangSpeech();
        if (term) speakLangText(lang, term, 0.92);
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lst-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const ln = story.lines[Number(b.dataset.lstPlay)];
        stopLangSpeech();
        if (ln) speakLangText(lang, ln.target, 0.96, undefined, ln.speaker);
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lst-slow]').forEach((b) => {
      b.addEventListener('click', () => {
        const ln = story.lines[Number(b.dataset.lstSlow)];
        stopLangSpeech();
        if (ln) speakLangText(lang, ln.target, 0.72, undefined, ln.speaker);
      });
    });
    shell.body.querySelector('[data-lst-next]')?.addEventListener('click', () => {
      stopLangSpeech();
      revealedLines = Math.min(story.lines.length, revealedLines + 1);
      render();
      const ln = story.lines[revealedLines - 1];
      if (ln) speakLangText(lang, ln.target, 0.96, undefined, ln.speaker);
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lst-q]').forEach((b) => {
      b.addEventListener('click', () => {
        const qid = b.dataset.lstQ ?? '';
        const oi = Number(b.dataset.lstO);
        const q = story.questions.find((x) => x.id === qid);
        const prev = qAns.get(qid);
        if (!q || prev?.ok) return;
        const ok = oi === q.answer;
        audioService.playSfx(ok ? 'ok' : 'err');
        const wrongPicks = prev ? [...prev.wrongPicks] : [];
        if (!ok) {
          if (!wrongPicks.includes(oi)) wrongPicks.push(oi);
          const w = unit.words[0];
          if (w) recordLangMistake(lang, w);
        }
        qAns.set(qid, { picked: oi, ok, wrongPicks });
        render();
      });
    });
    shell.body.querySelector('[data-lst-finish]')?.addEventListener('click', () => {
      done = true;
      render();
    });
  };

  const onHashLeave = () => {
    disposed = true;
    stopLangSpeech();
    audioService.stop();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', onHashLeave);
  }
  render();
  const stillOnSameStory =
    typeof window === 'undefined' || !entryHash || window.location.hash === entryHash;
  if (!disposed && stillOnSameStory && story.lines[0]) {
    speakLangText(lang, story.lines[0].target, 0.96, undefined, story.lines[0].speaker);
  }
  return () => {
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', onHashLeave);
    }
    stopLangSpeech();
    audioService.stop();
  };
}
