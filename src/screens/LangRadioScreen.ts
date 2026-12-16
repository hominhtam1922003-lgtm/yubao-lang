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
import {
  canRevealListeningTranscript,
  getDefaultRadioSpeedForStage,
  mountListeningCycle4Step,
  renderListeningCycleStepperHtml,
  renderRadio5StepStepperHtml,
  renderRadioModeSwitcherHtml,
  type ListeningCycleState,
  type Radio5StepPhase,
} from '../components/ListeningCycle4Step';
import type { LangCode } from '../data/lang/langTypes';
import { formatEnIpaForAccent } from '../data/lang/englishIpaData';
import { parseHashRoute } from '../router';
import { getAccessibilityPrefs } from '../services/accessibilityPrefs';
import { audioService } from '../services/audioPlayer';
import {
  buildKnownTokenSet,
  evaluateExtensiveListeningCoverage,
  renderExtensiveBadgeHtml,
  type ExtensiveListeningEval,
} from '../services/extensiveListeningCoverage';
import { buildLangBankTilePhonetics, loadLangCourse, loadLangProgress, markLangStepDone, recordLangMistake, splitLangTargetTiles } from '../services/langCourseEngine';
import { getLangHintsPreference } from '../services/hintPreferenceStore';
import { extractEnPreTeachKeywords, extractJaPreTeachKeywords } from '../services/readingCoverage';
import { getEnglishAccent, getJapaneseFuriganaEnabled, preloadLangAudioManifest, renderAudioSourceChipHtml, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { isTopicAllowedForPreschool, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterLangWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import { getXpBoostMultiplier } from '../services/mistakeBank';
import { addCardToSrs, ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import { safeSessionGetItem, safeSessionSetItem } from '../services/storageGuard';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { shuffleWithSeed } from '../utils/shuffle';

export async function renderLangRadioScreen(root: HTMLElement, lang: LangCode, unitId?: number): Promise<() => void> {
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
          (ageBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'radio')),
      ),
    );
    const savedRdStage = Number(safeSessionGetItem(`yubao-lib-stage-${lang}-radio`) ?? 0) || 0;
    let activeStage: 1 | 2 | 3 | 4 =
      ageBand === '4-6'
        ? 1
        : savedRdStage >= 1 && savedRdStage <= 4
          ? (savedRdStage as 1 | 2 | 3 | 4)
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
          (ageBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'radio')),
      );
      const evalMap = new Map<number, ExtensiveListeningEval>();
      for (const u of rawUnits) {
        evalMap.set(
          u.id,
          evaluateExtensiveListeningCoverage({
            lang,
            texts: (u.radio.tracks ?? []).map((l) => l.target),
            knownTokens: knownLangTokens,
            topicCompleted: completedUnits.has(u.id),
            prereqTopicId: u.id,
          }),
        );
      }
      // Lỗi 110: Giữ thứ tự tập tăng dần (1, 2, 3...) thay vì đảo nhảy số
      const units = [...rawUnits].sort((a, b) => a.id - b.id);
      const stagePlaylist = buildLangStageListeningPlaylist({
        lang,
        course,
        stage: activeStage,
        ageBand,
        source: 'radio',
      });
      body.innerHTML = `
        ${renderMediaHubNavHtml(lang, 'radio', { hideSongs: resolveEffectiveAgeBand(settings) === '4-6' })}
        ${renderListeningRoomBannerHtml({ playlist: stagePlaylist })}
        <div class="ac-stage-bar" style="margin-bottom:18px;">
          ${allowedStages
            .map(
              (st) => `
              <button type="button" class="ac-stage-tab ${st.id === activeStage ? 'is-active' : ''}" data-lrd-stage="${st.id}">
                ${escapeHtml(st.shortLabel)}
              </button>
            `,
            )
            .join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:12px;">
          ${units.length === 0
            ? `<div class="clay-card" data-lib-empty-stage style="grid-column:1/-1;padding:24px;text-align:center;">
                 <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Chặng này chưa có tập Radio phù hợp độ tuổi của hồ sơ</div>
                 <a href="#/${lang}/path" class="btn btn-sm btn-comm">Về Lộ trình học</a>
               </div>`
            : units
            .map((u, epIdx) => {
              const isDone = doneSet.has(`u${u.id}:radio`);
              const fullStageCount = course.units.filter((x) => x.stage === activeStage).length;
              const isFilteredStage = units.length < fullStageCount;
              const epDisplayNum = isFilteredStage ? epIdx + 1 : u.id;
              const epDisplayTitle = isFilteredStage
                ? u.radio.title.replace(/^Radio\s+Tập\s+\d+\s*·\s*/i, `Radio Tập ${epDisplayNum} · `)
                : u.radio.title;
              return `
                <article class="clay-card" data-lrd-card-href="#/${lang}/radio/${u.id}" style="padding:18px;display:flex;flex-direction:column;gap:8px;cursor:pointer;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="chip">${escapeHtml(u.levelBadge)} · Tập ${epDisplayNum}</span>
                    ${isDone ? `<span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Đã nghe</span>` : ''}
                  </div>
                  <h3 style="margin:0;font-size:17px;color:var(--ac-ink);">${escapeHtml(epDisplayTitle)}</h3>
                  ${renderExtensiveBadgeHtml(evalMap.get(u.id)!)}
                  <div style="font-size:13px;color:var(--ac-muted);">${escapeHtml(u.radio.subtitleVi)}</div>
                  <a href="#/${lang}/radio/${u.id}" class="btn btn-sm btn-listen" style="margin-top:auto;">Nghe Radio & Nhập vai →</a>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLElement>('[data-lrd-card-href]').forEach((card) => {
        card.addEventListener('click', (e) => {
          if ((e.target as HTMLElement | null)?.closest('a,button')) return;
          const href = card.dataset.lrdCardHref;
          if (href) window.location.hash = href;
        });
      });
      body.querySelectorAll<HTMLElement>('[data-lrd-stage]').forEach((b) => {
        b.addEventListener('click', () => {
          activeStage = (Number(b.dataset.lrdStage) || 1) as 1 | 2 | 3 | 4;
          safeSessionSetItem(`yubao-lib-stage-${lang}-radio`, String(activeStage));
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
  // Wave 19: Ghi nhớ đúng Chặng của tập Radio đang mở để thoát về danh sách luôn đúng Chặng đó
  if (unit.stage >= 1 && unit.stage <= 4) {
    safeSessionSetItem(`yubao-lib-stage-${lang}-radio`, String(unit.stage));
  }
  if (!isUnitAllowedForAgeBand(lang, unit.stage, unit.id, ageBand)) {
    const blockedShell = renderFocusShell({ root, progressPct: 0, accentVar: course.accentColor, backHref: `#/${lang}/radio`, preferExplicitBackHref: true });
    blockedShell.body.innerHTML = `
      <section class="clay-card" data-age-blocked-radio="1" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
        <div style="margin-bottom:10px;"><span class="yw-room-pill">Nội dung theo nhóm tuổi</span></div>
        <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">Tập Radio này dành cho nhóm tuổi lớn hơn</h1>
        <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">Hãy chọn tập Radio phù hợp lứa tuổi trong thư viện nhé!</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/${lang}/radio" class="btn btn-listen">Về thư viện Radio</a>
          <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
        </div>
      </section>
    `;
    return () => {
      stopLangSpeech();
      audioService.stop();
    };
  }
  const ep = unit.radio;
  // Wave 15 (#10 & #15): Nút Back của Radio luôn về thư viện Radio của ngôn ngữ hiện tại; thanh tiến độ bắt đầu ở 0% trước khi phát
  const shell = renderFocusShell({
    root,
    progressPct: 0,
    accentVar: course.accentColor,
    backHref: `#/${lang}/radio`,
    preferExplicitBackHref: true,
  });
  const stageEl = root.querySelector<HTMLElement>('.yw-study-stage');
  if (stageEl) {
    stageEl.style.setProperty('--ac-brand', course.accentColor);
    stageEl.style.setProperty('--ac-brand-deep', course.accentDeep);
    stageEl.style.setProperty('--ac-brand-soft', course.accentSoft);
    stageEl.style.setProperty('--ac-brand-text', course.accentText);
  }

  const initialQueryMode = parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '').query.get('mode');
  const stageDefaultSpeed = getDefaultRadioSpeedForStage(unit.stage);

  let mode: 'radio' | 'dictation' | 'roleplay' | 'done' =
    initialQueryMode === 'dictation' && ep.tracks.length > 0 ? 'dictation' : 'radio';
  let dictationIdx = 0;
  let dictationCorrect = 0;
  let disposeDictation: (() => void) | null = null;
  let playingIdx = -1;
  let pausedAtIdx = -1;
  let autoplayBlockedNotice = false;
  let blindListenCount = 0;
  let detailListenedCount = 0;
  let step2RecallDone = false;
  let step2RecallPicked = '';
  let step2RecallOk = false;
  let replayCompleted = false;
  let blindReplayPending = false;
  let speed: number = stageDefaultSpeed;
  let isSlowSpeed = false;
  let showTranscript = false;
  let deafAutoOpenedTranscript = false;
  let showVi = true;
  let showFuri = lang === 'ja' ? getJapaneseFuriganaEnabled() : false;
  let rpIdx = 0;
  let rpAns: { picked: string; ok: boolean; expected: string } | null = null;
  let rpScore = 0;
  let recorded = false;
  let coinsDelta = 0;
  let actualXpDelta = 40;
  let xpCapped = false;
  let disposed = false;
  let langRadioQueueToken = 0;
  let langRadioSeqTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelLangRadioQueue = () => {
    langRadioQueueToken += 1;
    if (langRadioSeqTimer !== null) {
      clearTimeout(langRadioSeqTimer);
      langRadioSeqTimer = null;
    }
    stopLangSpeech();
    audioService.stop();
  };

  void preloadLangAudioManifest(lang).then(() => {
    if (!disposed) render();
  });

  const playSeq = (idx: number) => {
    if (disposed) return;
    cancelLangRadioQueue();
    const token = langRadioQueueToken;
    if (idx < 0 || idx >= ep.tracks.length) {
      if (idx >= ep.tracks.length && ep.tracks.length > 0) {
        blindListenCount += 1;
        if (blindReplayPending || (showTranscript && !isSlowSpeed)) {
          replayCompleted = true;
        }
        blindReplayPending = false;
        // Wave 15 (#15): Nghe hết tập Radio là đánh dấu "Đã nghe" ngay trên thư viện & ghi nhận vào Hồ sơ
        if (!recorded) {
          markLangStepDone(lang, `u${unit.id}:radio`);
          void recordStudyActivity({
            xpEarned: 10,
            completedLessonId: `radio:${lang}:u${unit.id}`,
            source: 'radio',
            activityKey: `radio-listen:${lang}:u${unit.id}`,
          });
        }
      }
      playingIdx = -1;
      pausedAtIdx = -1;
      render();
      return;
    }
    autoplayBlockedNotice = false;
    pausedAtIdx = -1;
    playingIdx = idx;
    render();
    const tr = ep.tracks[idx];
    speakLangText(
      lang,
      tr.target,
      speed,
      () => {
        if (disposed || token !== langRadioQueueToken || playingIdx !== idx) return;
        langRadioSeqTimer = setTimeout(() => {
          langRadioSeqTimer = null;
          if (!disposed && token === langRadioQueueToken && playingIdx === idx) {
            playSeq(idx + 1);
          }
        }, 350);
      },
      tr.speaker,
    );
  };

  const render = () => {
    if (mode === 'done') {
      shell.setProgress(100);
      const deafAssistMode = getAccessibilityPrefs().deafFriendlyMode;
      // Cụm M (102): Chỉ đánh dấu hoàn thành & thưởng trọn 40 XP/Ngọc khi đã nghe thật ít nhất 1 lượt Radio (hoặc chế độ hỗ trợ nghe kém YL-130)
      const listenedEnoughForReward = ep.tracks.length === 0 || blindListenCount > 0 || deafAssistMode;
      if (!listenedEnoughForReward) {
        shell.body.innerHTML = `
          <section class="clay-card" data-radio-unheard-notice style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
            <div style="margin-bottom:10px;"><span class="yw-room-pill">Chưa hoàn tất lượt nghe Radio</span></div>
            <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">${escapeHtml(ep.title)}</h1>
            <p style="color:var(--ac-muted);margin:0 0 20px;line-height:1.55;">
              Bạn chưa nghe lượt nào của tập Radio này — hãy nghe ít nhất 1 lượt hội thoại mẫu để nhận trọn thưởng +40 XP &amp; Ngọc và đánh dấu hoàn thành nhé!
            </p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-comm" data-radio-back-listen>← Quay lại nghe Radio</button>
              <a href="#/${lang}/radio" class="btn btn-soft">Về thư viện Radio</a>
            </div>
          </section>
        `;
        shell.body.querySelector('[data-radio-back-listen]')?.addEventListener('click', () => {
          mode = 'radio';
          render();
        });
        return;
      }
      if (!recorded) {
        recorded = true;
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
        markLangStepDone(lang, `u${unit.id}:radio`);
        void (async () => {
          const before = await ensureProgress();
          const boostMult = getXpBoostMultiplier();
          const plannedXp = 40 * boostMult;
          const after = await recordStudyActivity({
            xpEarned: plannedXp,
            completedLessonId: `radio:${lang}:u${unit.id}`,
            source: 'radio',
            activityKey: `radio:${lang}:u${unit.id}`,
          });
          // Cụm I (53) + B1: Chỉ nạp từ phù hợp độ tuổi vào kho FSRS khi hoàn thành Radio EN/JA
          for (const w of filterLangWordsForAgeBand(unit.words, ageBand).slice(0, 6)) {
            await addCardToSrs({
              itemId: w.id,
              facet: 'vocab',
              hanzi: w.text,
              pinyin: w.reading ? `${w.reading} · ${w.phonetic}` : w.phonetic,
              meaningVi: w.meaningVi,
              tags: [`${lang}-u${unit.id}`, 'radio'],
            }).catch(() => {});
          }
          actualXpDelta = Math.max(0, after.xp - before.xp);
          xpCapped = actualXpDelta < 40;
          coinsDelta = Math.max(0, getGems(after) - getGems(before));
          if (!disposed) render();
        })();
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill">Hoàn thành Radio & Nhập vai</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">${escapeHtml(ep.title)}</h1>
          <p style="color:var(--ac-muted);margin:0 0 20px;">Nhập vai đúng ${rpScore}/${ep.roleplay.length} lượt · +${actualXpDelta} XP${xpCapped ? ' (đã chạm trần XP hôm nay)' : ''} ${coinsDelta > 0 ? `· +${coinsDelta} Ngọc` : ''}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="#/${lang}/mock-test" class="btn btn-comm">Thi thử năng lực →</a>
            <a href="#/${lang}/legendary/${unit.id}" class="btn btn-write">Thử Huyền Thoại Chủ đề ${unit.id}</a>
            <a href="#/${lang}/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      return;
    }

    if (mode === 'dictation') {
      disposeDictation?.();
      disposeDictation = null;
      const tr = ep.tracks[dictationIdx];
      if (!tr) {
        mode = 'roleplay';
        render();
        return;
      }
      shell.setProgress(35 + Math.round(((dictationIdx + 1) / Math.max(1, ep.tracks.length)) * 30));
      shell.body.innerHTML = `
        <section class="ac-question-stage" data-lrd-dictation-stage="${dictationIdx}">
          ${renderRadioModeSwitcherHtml('dictation', { dictCount: ep.tracks.length })}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span class="yw-room-pill is-sky">Chép chính tả 4 bước · Câu ${dictationIdx + 1}/${ep.tracks.length} (${escapeHtml(tr.speaker)})</span>
            <button type="button" class="btn btn-sm btn-soft" data-lrd-back-radio>← Về Nghe hiểu 5 bước</button>
          </div>
          <h2 style="margin:0 0 8px;font-size:21px;color:var(--ac-ink);">${escapeHtml(ep.title)}</h2>
          <div data-lrd-dictation-host></div>
        </section>
      `;
      shell.body.querySelector('[data-radio-mode-tab="comprehension"]')?.addEventListener('click', () => {
        disposeDictation?.();
        disposeDictation = null;
        mode = 'radio';
        render();
      });
      shell.body.querySelector('[data-lrd-back-radio]')?.addEventListener('click', () => {
        disposeDictation?.();
        disposeDictation = null;
        mode = 'radio';
        render();
      });
      const host = shell.body.querySelector<HTMLElement>('[data-lrd-dictation-host]');
      if (host) {
        disposeDictation = mountListeningCycle4Step(host, {
          lang,
          expectedTarget: tr.target,
          readingOrPinyin: tr.reading,
          meaningVi: tr.vi,
          ageBand,
          deafAssistMode: getAccessibilityPrefs().deafFriendlyMode,
          onPlayAudio: (rate) => {
            speakLangText(lang, tr.target, rate === 0.75 ? 0.7 : stageDefaultSpeed, undefined, tr.speaker);
            return true;
          },
          onComplete: (summary) => {
            if (summary.ok) dictationCorrect += 1;
            blindListenCount = Math.max(1, blindListenCount);
            if (dictationIdx + 1 < ep.tracks.length) {
              dictationIdx += 1;
              render();
            } else {
              mode = 'roleplay';
              render();
            }
          },
        });
      }
      return;
    }

    if (mode === 'radio') {
      disposeDictation?.();
      disposeDictation = null;
      const deafAssistMode = getAccessibilityPrefs().deafFriendlyMode;
      const recallDoneOrExempt = (step2RecallDone && step2RecallOk) || deafAssistMode || ep.tracks.length === 0;
      const listenState: ListeningCycleState = {
        step: showTranscript
          ? replayCompleted
            ? 'replay'
            : 'diff'
          : blindListenCount > 0 && !recallDoneOrExempt
            ? 'dictation'
            : blindListenCount > 0
              ? 'diff'
              : 'blind',
        blindListenCount,
        replayCompleted,
        deafAssistMode,
        dictationPassed: step2RecallDone ? step2RecallOk : undefined,
      };
      const phase5: Radio5StepPhase = replayCompleted
        ? 'replay'
        : showTranscript
          ? 'diff'
          : detailListenedCount > 0
            ? 'detail'
            : blindListenCount > 0
              ? 'blind'
              : 'scene';
      const transcriptUnlocked = canRevealListeningTranscript(listenState);
      if (!transcriptUnlocked) {
        showTranscript = false;
      } else if (deafAssistMode && !deafAutoOpenedTranscript) {
        // B3: Chỉ tự mở bản chép lời 1 lần đầu khi bật hỗ trợ nghe kém, để bấm "Ẩn bản chép lời" luôn ẩn được!
        showTranscript = true;
        deafAutoOpenedTranscript = true;
      }
      // Lỗi 117 & #10: Bước "2. Phản hồi" trên Radio EN/JA luôn dùng câu Việt hoàn chỉnh (không độn từ lẻ như "bền vững") và xáo trộn vị trí đáp án
      const keyTrack = ep.tracks[0];
      const stageVisibleUnits = course.units.filter(
        (u) => u.stage === unit.stage && isUnitAllowedForAgeBand(lang, u.stage, u.id, ageBand),
      );
      const stageFullCount = course.units.filter((u) => u.stage === unit.stage).length;
      const stageEpIdx = stageVisibleUnits.findIndex((u) => u.id === unit.id);
      const displayEpNum =
        stageVisibleUnits.length < stageFullCount && stageEpIdx >= 0 ? stageEpIdx + 1 : unit.id;
      const displayEpTitle =
        stageVisibleUnits.length < stageFullCount && stageEpIdx >= 0
          ? ep.title.replace(/Tập\s+\d+/i, `Tập ${displayEpNum}`)
          : ep.title;
      const sentenceDistractors = [
        ...ep.tracks.slice(1).map((t) => t.vi),
        ...(unit.story?.lines ?? []).map((l) => l.vi),
        ...(ep.roleplay ?? []).map((r) => r.npcVi),
        ...unit.words.map((w) => w.example?.vi ?? ''),
      ].filter((s) => Boolean(s) && s.trim().split(/\s+/).length >= 4 && s.trim() !== keyTrack?.vi?.trim());
      const recallPool = keyTrack
        ? Array.from(new Set([keyTrack.vi, ...sentenceDistractors])).slice(0, 3)
        : [];
      const recallOptions = recallPool.length >= 2 ? shuffleWithSeed(recallPool, unit.id * 41 + 7) : recallPool;
      const lrdPct =
        playingIdx >= 0
          ? Math.min(48, Math.round(((playingIdx + 1) / Math.max(1, ep.tracks.length)) * 48))
          : replayCompleted
            ? 75
            : blindListenCount > 0
              ? 50
              : 0;
      const stageSpeedLabel = `${stageDefaultSpeed.toFixed(2).replace(/\.?0+$/, '').replace('.', ',')}×`;
      shell.setProgress(lrdPct);
      shell.body.innerHTML = `
        <section class="ac-question-stage">
          ${renderRadioModeSwitcherHtml('comprehension', { dictCount: ep.tracks.length })}
          <div style="margin-bottom:10px;"><span class="yw-room-pill">${escapeHtml(unit.levelBadge)} · Đài Radio Tập ${displayEpNum}</span></div>
          ${renderRadio5StepStepperHtml({
            phase: phase5,
            step2Done: step2RecallDone,
            step2Ok: step2RecallOk,
            replayCompleted,
          })}
          <div style="display:none;">${renderListeningCycleStepperHtml(listenState)}</div>
          <h2 style="margin:0 0 6px;font-size:23px;color:var(--ac-ink);">${escapeHtml(displayEpTitle)}</h2>
          <p style="margin:0 0 14px;font-size:14px;color:var(--ac-muted);">${escapeHtml(ep.subtitleVi)}</p>
          ${(() => {
            const preTeach =
              lang === 'en'
                ? extractEnPreTeachKeywords(
                    ep.tracks.map((t) => t.target),
                    getEnglishAccent(),
                    5,
                  )
                : lang === 'ja'
                  ? extractJaPreTeachKeywords(
                      ep.tracks.map((t) => t.target),
                      5,
                    )
                  : [];
            if (preTeach.length === 0) return '';
            return `<div class="clay-card" data-lrd-preteach style="margin-bottom:14px;padding:12px 14px;background:var(--ac-bg-soft);text-align:left;">
              <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;text-transform:uppercase;">Bước 1 · Bối cảnh &amp; Từ khoá trước khi nghe (chạm để nghe)</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${preTeach
                  .map(
                    (kw) =>
                      `<button type="button" class="chip" data-lrd-preteach-play="${escapeHtml(kw.term)}" style="cursor:pointer;font-size:12.5px;border:1px solid var(--ac-border);background:var(--ac-surface);"><strong class="${lang === 'ja' ? 'ja-text' : ''}">${escapeHtml(kw.term)}</strong> <span class="${lang === 'en' ? 'ipa-text' : ''}" style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(kw.phonetic)}</span> · ${escapeHtml(kw.vi)}</button>`,
                  )
                  .join('')}
              </div>
            </div>`;
          })()}

          <div class="clay-card" style="padding:26px 22px;margin-bottom:18px;text-align:center;">
            <div style="font-weight:800;font-size:16.5px;color:var(--ac-ink);margin-bottom:4px;">
              ${playingIdx >= 0 ? `Đang phát lượt ${playingIdx + 1}/${ep.tracks.length} · ${escapeHtml(ep.tracks[playingIdx]?.speaker ?? '')}` : `Bấm Phát để nghe liền mạch ${ep.tracks.length} lượt thoại mẫu`}
            </div>
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--ac-muted);margin-bottom:16px;">
              <span>Tốc độ: ${isSlowSpeed ? 'Nghe chậm rõ ràng (0,7×)' : `Chuẩn Chặng ${unit.stage} (${stageSpeedLabel})`}</span>
              ${renderAudioSourceChipHtml(lang, ep.tracks[Math.max(0, playingIdx)]?.target ?? '')}
            </div>
            ${
              autoplayBlockedNotice
                ? `<div data-audio-autoplay-prompt style="margin:0 auto 14px;max-width:440px;padding:10px 13px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);font-size:13px;font-weight:700;color:var(--ac-ink);">Trình duyệt tạm chặn tự phát — chạm nút Phát bên dưới để nghe giọng mẫu.</div>`
                : ''
            }
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              ${
                pausedAtIdx >= 0 && playingIdx < 0
                  ? `<button type="button" class="btn btn-comm" data-radio-resume-interrupted>Tiếp tục từ câu ${pausedAtIdx + 1}/${ep.tracks.length}</button>`
                  : ''
              }
              <button type="button" class="btn ${pausedAtIdx >= 0 && playingIdx < 0 ? 'btn-soft' : 'btn-comm'}" data-lrd-play>${playingIdx >= 0 ? 'Tạm dừng' : 'Phát toàn bộ Radio'}</button>
              ${playingIdx >= 0 ? `<button type="button" class="btn btn-soft" data-lrd-stop>Dừng hẳn</button>` : ''}
              <button type="button" class="btn btn-soft" data-lrd-spd>${isSlowSpeed ? `Về chuẩn (${stageSpeedLabel})` : 'Nghe chậm (0,7×)'}</button>
              <button type="button" class="btn btn-soft" data-lrd-tr ${transcriptUnlocked ? '' : 'disabled'}>${showTranscript ? 'Ẩn bản chép lời' : transcriptUnlocked ? 'Bước 4: Hiện bản chép lời' : 'Bản chép lời (nghe xong 1 lượt để mở)'}</button>
              ${
                transcriptUnlocked
                  ? `<button type="button" class="btn btn-listen" data-lrd-blind-replay>${replayCompleted ? 'Đã nghe lại mù ✓' : `Bước 5: Nghe lại mù (${stageSpeedLabel})`}</button>`
                  : ''
              }
              ${
                showTranscript
                  ? `${lang === 'ja' ? `<button type="button" class="btn btn-sm ${showFuri ? 'btn-comm' : 'btn-soft'}" data-lrd-furi>Furigana: ${showFuri ? 'Bật' : 'Tắt'}</button>` : ''}
                     <button type="button" class="btn btn-sm ${showVi ? 'btn-listen' : 'btn-soft'}" data-lrd-vi>Dịch Việt: ${showVi ? 'Hiện' : 'Ẩn'}</button>`
                  : ''
              }
            </div>
          </div>

          ${
            blindListenCount > 0 && !deafAssistMode && recallOptions.length >= 2 && keyTrack
              ? `<div class="clay-card" data-lrd-step2-recall style="padding:16px 18px;margin-bottom:16px;text-align:left;">
                   <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;margin-bottom:4px;">Bước 2 · Nghe mù nắm ý chính</div>
                   <div style="font-size:14px;font-weight:700;color:var(--ac-ink);margin-bottom:10px;">Câu mở đầu của <strong>${escapeHtml(keyTrack.speaker)}</strong> trong đoạn hội thoại mang ý nào sau đây?</div>
                   <div style="display:grid;gap:8px;">
                     ${recallOptions
                       .map((opt) => {
                         const picked = step2RecallPicked === opt;
                         const isRight = step2RecallDone && step2RecallOk && opt === keyTrack.vi;
                         return `<button type="button" class="yw-match-card ${isRight ? 'is-correct' : picked && !step2RecallOk ? 'is-wrong' : ''}" data-lrd-recall-pick="${escapeHtml(opt)}" ${step2RecallDone ? 'disabled' : ''} style="min-height:48px;padding:9px 12px;text-align:left;align-items:flex-start;">
                           <span style="font-size:13.5px;font-weight:700;">${escapeHtml(opt)}</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                   ${
                     step2RecallDone
                       ? `<div data-lrd-recall-result style="margin-top:8px;font-size:13px;font-weight:700;color:${step2RecallOk ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                           <span>${step2RecallOk ? '✓ Chính xác! Hãy nghe từng câu bên dưới hoặc mở bản chép lời đối chiếu.' : 'Chưa khớp — bạn hãy bấm nghe lại rồi chọn đáp án khác nhé!'}</span>
                           ${!step2RecallOk ? `<button type="button" class="btn btn-sm btn-listen" data-lrd-recall-retry>Thử lại</button>` : ''}
                         </div>`
                       : ''
                   }
                 </div>`
              : ''
          }

          ${
            transcriptUnlocked && !showTranscript && ep.tracks.length > 0
              ? `<div class="clay-card" data-lrd-sentence-list style="padding:14px 16px;margin-bottom:16px;text-align:left;">
                   <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;margin-bottom:8px;">Bước 3 · Nghe chi tiết từng câu (chưa mở chữ — rèn tai nghe từng câu)</div>
                   <div style="display:flex;flex-wrap:wrap;gap:8px;">
                     ${ep.tracks
                       .map(
                         (tr, idx) => `
                         <div style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                           <button type="button" class="btn btn-sm ${playingIdx === idx ? 'btn-comm' : 'btn-listen'}" data-lrd-detail-one="${idx}">Câu ${idx + 1} (${escapeHtml(tr.speaker)})</button>
                           <button type="button" class="btn btn-sm btn-soft" data-lrd-detail-slow="${idx}" title="Nghe câu ${idx + 1} chậm 0,7×">0,7×</button>
                         </div>
                       `,
                       )
                       .join('')}
                   </div>
                 </div>`
              : ''
          }

          ${
            showTranscript
              ? (() => {
                  const allCourseWords = course.units.flatMap((u) => u.words);
                  const enAccent = getEnglishAccent();
                  return `<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px;">
                  ${ep.tracks
                    .map((tr, idx) => {
                      let enLineIpa = '';
                      if (lang === 'en' && getLangHintsPreference(lang)) {
                        const tiles = splitLangTargetTiles('en', tr.target);
                        const phMap = buildLangBankTilePhonetics('en', tiles, allCourseWords);
                        const parts = tiles
                          .map((w) => {
                            const rawIpa = phMap[w];
                            return rawIpa ? formatEnIpaForAccent(rawIpa, enAccent, w).replace(/^\/|\/$/g, '') : '';
                          })
                          .filter(Boolean);
                        if (parts.length > 0) enLineIpa = `/${parts.join(' ')}/`;
                      }
                      return `
                      <button type="button" class="yw-match-card ${playingIdx === idx ? 'is-selected' : ''}" data-lrd-one="${idx}" style="text-align:left;align-items:flex-start;padding:13px 16px;">
                        <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(tr.speaker)}</div>
                        <div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" ${lang === 'ja' && showFuri && tr.reading ? 'data-lrd-reading="ruby"' : ''} style="font-size:19px;font-weight:800;color:var(--ac-ink);line-height:1.9;">${lang === 'ja' && showFuri && tr.reading ? renderJapaneseRubyHtml(tr.target, tr.reading) : escapeHtml(tr.target)}</div>
                        ${enLineIpa ? `<div class="ipa-text" data-lrd-en-ipa style="font-size:13px;color:var(--ac-brand-text);font-weight:600;">${escapeHtml(enLineIpa)}</div>` : ''}
                        ${showVi ? `<div data-lrd-vi-line style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(tr.vi)}</div>` : ''}
                      </button>
                    `;
                    })
                    .join('')}
                </div>`;
                })()
              : ''
          }

          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-lrd-rp ${transcriptUnlocked ? '' : 'disabled'} title="${transcriptUnlocked ? 'Vào luyện đối đáp nhập vai' : 'Nghe xong 1 lượt Radio để mở Nhập vai'}">${transcriptUnlocked ? `Vào Nhập vai thực chiến (${ep.roleplay.length} lượt) →` : `Nghe xong 1 lượt để mở Nhập vai (${ep.roleplay.length} lượt)`}</button>
          </div>
        </section>
      `;

      shell.body.querySelector('[data-radio-mode-tab="dictation"]')?.addEventListener('click', () => {
        cancelLangRadioQueue();
        playingIdx = -1;
        dictationIdx = 0;
        mode = 'dictation';
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-lrd-preteach-play]').forEach((b) => {
        b.addEventListener('click', () => {
          const term = b.dataset.lrdPreteachPlay ?? '';
          stopLangSpeech();
          if (term) speakLangText(lang, term, 0.9);
        });
      });
      shell.body.querySelector('[data-radio-resume-interrupted]')?.addEventListener('click', () => {
        const startIdx = pausedAtIdx >= 0 ? pausedAtIdx : 0;
        playSeq(startIdx);
      });
      shell.body.querySelector('[data-lrd-play]')?.addEventListener('click', () => {
        if (playingIdx >= 0) {
          cancelLangRadioQueue();
          pausedAtIdx = playingIdx;
          playingIdx = -1;
          render();
          return;
        }
        playSeq(pausedAtIdx >= 0 ? pausedAtIdx : 0);
      });
      shell.body.querySelectorAll<HTMLElement>('[data-lrd-recall-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (step2RecallDone || !keyTrack) return;
          step2RecallPicked = b.dataset.lrdRecallPick ?? '';
          step2RecallOk = step2RecallPicked === keyTrack.vi;
          step2RecallDone = true;
          audioService.playSfx(step2RecallOk ? 'ok' : 'err');
          render();
        });
      });
      shell.body.querySelector('[data-lrd-recall-retry]')?.addEventListener('click', () => {
        step2RecallDone = false;
        step2RecallPicked = '';
        step2RecallOk = false;
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-lrd-detail-one]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.lrdDetailOne);
          const tr = ep.tracks[i];
          if (!tr) return;
          cancelLangRadioQueue();
          playingIdx = i;
          detailListenedCount += 1;
          speakLangText(lang, tr.target, speed, undefined, tr.speaker);
          render();
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-lrd-detail-slow]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.lrdDetailSlow);
          const tr = ep.tracks[i];
          if (!tr) return;
          cancelLangRadioQueue();
          playingIdx = i;
          detailListenedCount += 1;
          speakLangText(lang, tr.target, 0.7, undefined, tr.speaker);
          render();
        });
      });
      shell.body.querySelector('[data-lrd-blind-replay]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        isSlowSpeed = false;
        speed = stageDefaultSpeed;
        showTranscript = false;
        blindReplayPending = true;
        playSeq(0);
      });
      shell.body.querySelector('[data-lrd-stop]')?.addEventListener('click', () => {
        cancelLangRadioQueue();
        playingIdx = -1;
        pausedAtIdx = -1;
        render();
      });
      shell.body.querySelector('[data-lrd-spd]')?.addEventListener('click', () => {
        isSlowSpeed = !isSlowSpeed;
        speed = isSlowSpeed ? 0.7 : stageDefaultSpeed;
        if (playingIdx >= 0) {
          playSeq(playingIdx);
          return;
        }
        render();
      });
      shell.body.querySelector('[data-lrd-tr]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        showTranscript = !showTranscript;
        render();
      });
      shell.body.querySelector('[data-lrd-vi]')?.addEventListener('click', () => {
        showVi = !showVi;
        render();
      });
      shell.body.querySelector('[data-lrd-furi]')?.addEventListener('click', () => {
        showFuri = !showFuri;
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-lrd-one]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.lrdOne);
          cancelLangRadioQueue();
          playingIdx = i;
          const tr = ep.tracks[i];
          if (tr) speakLangText(lang, tr.target, speed, undefined, tr.speaker);
          render();
        });
      });
      shell.body.querySelector('[data-lrd-rp]')?.addEventListener('click', () => {
        cancelLangRadioQueue();
        playingIdx = -1;
        mode = 'roleplay';
        render();
        if (ep.roleplay[0]) speakLangText(lang, ep.roleplay[0].npcTarget, 0.96);
      });
      return;
    }

    // ROLEPLAY
    const turn = ep.roleplay[rpIdx];
    shell.setProgress(55 + Math.round(((rpIdx + (rpAns ? 1 : 0)) / Math.max(1, ep.roleplay.length)) * 40));
    const opts = shuffleWithSeed(turn.options, unit.id * 29 + rpIdx * 11);

    shell.body.innerHTML = `
      <section class="ac-question-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="yw-room-pill is-legendary">Nhập vai thực chiến · Lượt ${rpIdx + 1}/${ep.roleplay.length}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${lang === 'ja' ? `<button type="button" class="btn btn-sm ${showFuri ? 'btn-comm' : 'btn-soft'}" data-lrd-furi>Furigana: ${showFuri ? 'Bật' : 'Tắt'}</button>` : ''}
            <button type="button" class="btn btn-sm ${showVi ? 'btn-listen' : 'btn-soft'}" data-lrd-vi>Dịch Việt: ${showVi ? 'Hiện' : 'Ẩn'}</button>
          </div>
        </div>
        <div class="clay-card" style="padding:20px;margin-bottom:18px;">
          <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;margin-bottom:6px;">Nhân vật nói với bạn</div>
          <div lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:23px;font-weight:800;color:var(--ac-ink);margin:3px 0;">${lang === 'ja' && showFuri && turn.npcReading && turn.npcReading !== turn.npcTarget && /[\u4E00-\u9FFF]/.test(turn.npcTarget) ? `<span data-lrd-reading>${renderJapaneseRubyHtml(turn.npcTarget, turn.npcReading)}</span>` : escapeHtml(turn.npcTarget)}</div>
          ${lang !== 'ja' && getLangHintsPreference(lang) && turn.npcReading && turn.npcReading !== turn.npcTarget ? `<div data-lrd-reading class="ipa-text" style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(turn.npcReading)}</div>` : ''}
          ${showVi ? `<div data-lrd-vi-line style="font-size:14.5px;color:var(--ac-muted);margin-bottom:12px;">${escapeHtml(turn.npcVi)}</div>` : '<div style="margin-bottom:12px;"></div>'}
          <button type="button" class="btn btn-sm btn-listen" data-lrp-play>Nghe lại câu hỏi</button>
        </div>

        <div style="font-weight:800;font-size:17px;color:var(--ac-ink);margin-bottom:12px;">${escapeHtml(turn.promptVi)}</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${opts
            .map(
              (o) => `
              <button type="button" class="yw-match-card ${rpAns && o.correct ? 'is-correct' : rpAns && rpAns.picked === o.target && !rpAns.ok ? 'is-wrong' : ''}" data-lrp-pick="${escapeHtml(o.target)}" data-lrp-ok="${o.correct ? '1' : '0'}" style="text-align:left;align-items:flex-start;padding:13px 16px;" ${rpAns ? 'disabled' : ''}>
                <span lang="${resolveDomLangForActiveLanguage(lang)}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:18px;font-weight:800;">${lang === 'ja' && showFuri && o.reading && o.reading !== o.target && /[\u4E00-\u9FFF]/.test(o.target) ? `<span data-lrd-reading>${renderJapaneseRubyHtml(o.target, o.reading)}</span>` : escapeHtml(o.target)}</span>
                ${showVi ? `<span data-lrd-vi-line style="font-size:13px;color:var(--ac-muted);">${escapeHtml(o.vi)}</span>` : ''}
              </button>
            `,
            )
            .join('')}
        </div>

        ${
          rpAns
            ? `<div style="margin-top:16px;padding:14px 16px;border-radius:15px;background:${rpAns.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${rpAns.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div style="font-size:14px;font-weight:700;">${rpAns.ok ? 'Đối đáp tự nhiên!' : `Câu đáp chuẩn: ${escapeHtml(rpAns.expected)}`}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${!rpAns.ok ? `<button type="button" class="btn btn-sm btn-soft" data-lrp-retry>Thử lại lượt này</button>` : ''}
                  <button type="button" class="btn btn-sm btn-comm" data-lrp-next>${rpIdx + 1 >= ep.roleplay.length ? 'Hoàn thành' : 'Lượt tiếp →'}</button>
                </div>
              </div>`
            : ''
        }
      </section>
    `;

    shell.body.querySelector('[data-lrd-vi]')?.addEventListener('click', () => {
      showVi = !showVi;
      render();
    });
    shell.body.querySelector('[data-lrd-furi]')?.addEventListener('click', () => {
      showFuri = !showFuri;
      render();
    });
    shell.body.querySelector('[data-lrp-retry]')?.addEventListener('click', () => {
      rpAns = null;
      render();
    });
    shell.body.querySelector('[data-lrp-play]')?.addEventListener('click', () => speakLangText(lang, turn.npcTarget, 0.96));
    shell.body.querySelectorAll<HTMLElement>('[data-lrp-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (rpAns) return;
        const ok = b.dataset.lrpOk === '1';
        if (ok) {
          rpScore += 1;
          audioService.playSfx('ok');
          speakLangText(lang, b.dataset.lrpPick ?? '', 0.96);
        } else {
          audioService.playSfx('err');
          const rpWord = unit.words[rpIdx % Math.max(1, unit.words.length)];
          if (rpWord) recordLangMistake(lang, rpWord);
        }
        const expected = turn.options.find((x) => x.correct)?.target ?? '';
        rpAns = { picked: b.dataset.lrpPick ?? '', ok, expected };
        render();
      });
    });
    shell.body.querySelector('[data-lrp-next]')?.addEventListener('click', () => {
      if (rpIdx + 1 >= ep.roleplay.length) {
        mode = 'done';
        render();
        return;
      }
      rpIdx += 1;
      rpAns = null;
      render();
      speakLangText(lang, ep.roleplay[rpIdx]?.npcTarget ?? '', 0.96);
    });
  };

  const unsubOsInterrupt = audioService.onOsInterrupted(() => {
    if (disposed || mode !== 'radio' || playingIdx < 0) return;
    cancelLangRadioQueue();
    pausedAtIdx = playingIdx;
    playingIdx = -1;
    render();
  });

  const onHashLeave = () => {
    disposed = true;
    disposeDictation?.();
    disposeDictation = null;
    playingIdx = -1;
    cancelLangRadioQueue();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', onHashLeave);
  }

  render();
  return () => {
    disposed = true;
    disposeDictation?.();
    disposeDictation = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', onHashLeave);
    }
    unsubOsInterrupt();
    playingIdx = -1;
    cancelLangRadioQueue();
  };
}
