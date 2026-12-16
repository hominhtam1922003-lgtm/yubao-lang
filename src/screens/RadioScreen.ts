import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderAppShell, renderFocusShell } from '../components/AppShell';
import { renderMediaHubNavHtml } from '../components/HubNav';
import {
  closeKaraokeListeningRoom,
  openKaraokeListeningRoom,
} from '../components/KaraokeListeningRoom';
import {
  buildZhStageListeningPlaylist,
  getTodayListeningMinutes,
  type ListeningMode,
} from '../services/listeningRoomService';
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
import {
  closeSentenceToneBreakdownModal,
  openSentenceToneBreakdownModal,
} from '../components/SentenceToneBreakdown';
import { parseHashRoute } from '../router';
import { getAccessibilityPrefs } from '../services/accessibilityPrefs';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { evaluateTextAgeGate, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import {
  currentTrack,
  loadCurriculum,
  loadStageLessons,
  loadStageWords,
  renderContentLoadErrorBanner,
  resolveStageForTopic,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import {
  buildKnownTokenSet,
  evaluateExtensiveListeningCoverage,
  renderExtensiveBadgeHtml,
  type ExtensiveListeningEval,
} from '../services/extensiveListeningCoverage';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds, getXpBoostMultiplier, markDuoNodeCompleted, recordMistake } from '../services/mistakeBank';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import { addCardToSrs, ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import { safeSessionGetItem, safeSessionSetItem } from '../services/storageGuard';
import type { ExerciseItem, LessonItem, WordItem } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

/** Trích toàn bộ bài tập chép chính tả (`kind === 'dictation'`) thật trong danh sách bài học (YL-035). */
export function extractDictationExercisesFromLessons(lessons: readonly LessonItem[]): ExerciseItem[] {
  const out: ExerciseItem[] = [];
  for (const l of lessons) {
    for (const ex of l.exercises ?? []) {
      if (ex.kind === 'dictation') out.push(ex);
    }
  }
  return out;
}

/**
 * D10: Tách rạch ròi Pinyin (`readingOrPinyin`) và nghĩa tiếng Việt (`meaningVi`) cho bài chép chính tả.
 * Tránh đưa `ex.explainVi` kiểu `"你好，早上好 (nǐ hǎo, zǎo shang hǎo)"` (lặp tiếng Trung + Pinyin) vào dòng `Nghĩa:`.
 */
export function resolveDictationMeaningAndPinyin(
  ex: ExerciseItem,
  wordByHanzi: ReadonlyMap<string, WordItem>,
): { readingOrPinyin: string; meaningVi: string } {
  const rawExplain = (ex.explainVi ?? '').trim();
  const parenMatch = rawExplain.match(/\(([^)]+)\)/);
  const tokens = (
    ex.tiles && ex.tiles.length > 0
      ? ex.tiles
      : (ex.audioText ?? '')
          .split(/[，,、。！？；\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
  ).filter(Boolean);

  const tokenPinyins = tokens
    .map((tok) => wordByHanzi.get(tok)?.pinyin?.trim() ?? '')
    .filter(Boolean);
  const readingOrPinyin = parenMatch?.[1]?.trim() || tokenPinyins.join(', ');

  // Nếu explainVi đã có nghĩa tiếng Việt rõ ràng sau dấu = / — / → (không chứa Hán tự) thì dùng luôn
  const explicitViMatch = rawExplain.match(/[=—→]\s*([^=—→]+)$/);
  if (explicitViMatch?.[1] && !/[\u4e00-\u9fff]/.test(explicitViMatch[1])) {
    return { readingOrPinyin, meaningVi: explicitViMatch[1].trim() };
  }

  // Tra nghĩa tiếng Việt thật từng từ trong giáo trình
  const seenVi = new Set<string>();
  const viParts: string[] = [];
  for (const tok of tokens) {
    const mv = wordByHanzi.get(tok)?.meaningVi?.trim();
    if (mv && !seenVi.has(mv)) {
      seenVi.add(mv);
      viParts.push(mv);
    }
  }
  if (viParts.length > 0) {
    return { readingOrPinyin, meaningVi: viParts.join(' · ') };
  }

  // Fallback cuối: chỉ dùng rawExplain nếu nó thực sự là tiếng Việt (0 Hán tự)
  const fallbackVi = rawExplain && !/[\u4e00-\u9fff]/.test(rawExplain) ? rawExplain : '';
  return { readingOrPinyin, meaningVi: fallbackVi };
}

export async function renderRadioScreen(root: HTMLElement, topicId?: number): Promise<() => void> {
  const [curriculum, progress, settings, track] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    currentTrack(),
  ]);

  if (!topicId) {
    // THƯ VIỆN ĐÀI RADIO (112 track) & NHẬP VAI (29 kịch bản)
    const doneNodes = new Set(getDuoCompletedNodeKeys());
    const completedTopicIds = new Set<number>(getDuoCompletedUnitIds());
    for (const k of doneNodes) {
      // GỐC 1: Chỉ tính bài học chính (:l1..:lN / :legendary), KHÔNG lấy :story/:radio
      const m = k.match(/:t(\d+):(?:l\d+|legendary)$/);
      if (m) completedTopicIds.add(Number(m[1]));
    }
    const libLoadErrors: ContentLoadFailure[] = [];
    const [w1, w2, w3, w4] = await Promise.all([
      withContentFallback('RadioScreen:lib', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], libLoadErrors),
      withContentFallback('RadioScreen:lib', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], libLoadErrors),
      withContentFallback('RadioScreen:lib', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], libLoadErrors),
      withContentFallback('RadioScreen:lib', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], libLoadErrors),
    ]);
    const allStageWords = [...w1, ...w2, ...w3, ...w4];
    const wordsByTopic = new Map<number, string[]>();
    for (const w of allStageWords) {
      if (typeof w.topicId !== 'number') continue;
      const arr = wordsByTopic.get(w.topicId) ?? [];
      arr.push(w.hanzi);
      wordsByTopic.set(w.topicId, arr);
    }
    const knownZhTokens = buildKnownTokenSet(
      'zh',
      allStageWords.filter((w) => typeof w.topicId === 'number' && completedTopicIds.has(w.topicId)).map((w) => w.hanzi),
    );
    const ageBand = resolveEffectiveAgeBand(settings);
    const allowedStages = curriculum.stages.filter((st) =>
      st.topics.some((t) => isUnitAllowedForAgeBand('zh', st.id, t.id, ageBand)),
    );
    const lv = settings.startingLevel ?? 1;
    const savedRdStage = Number(safeSessionGetItem('yubao-lib-stage-zh-radio') ?? 0) || 0;
    let activeStage =
      ageBand === '4-6'
        ? 1
        : savedRdStage >= 1 && savedRdStage <= 4
          ? savedRdStage
          : lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : 1;
    if (!allowedStages.some((s) => s.id === activeStage)) {
      activeStage = allowedStages[0]?.id ?? 1;
    }

    const body = renderAppShell({
      root,
      lang: 'zh',
      progress,
      settings,
    });

    const renderLib = () => {
      const stage = allowedStages.find((s) => s.id === activeStage) ?? allowedStages[0] ?? curriculum.stages[0];
      const allowedTopics = stage.topics.filter((t) => isUnitAllowedForAgeBand('zh', stage.id, t.id, ageBand));
      const evalMap = new Map<number, ExtensiveListeningEval>();
      for (const t of allowedTopics) {
        evalMap.set(
          t.id,
          evaluateExtensiveListeningCoverage({
            lang: 'zh',
            texts: wordsByTopic.get(t.id) ?? [],
            knownTokens: knownZhTokens,
            topicCompleted: completedTopicIds.has(t.id),
            prereqTopicId: t.id,
          }),
        );
      }
      // Lỗi 110 + A1: Giữ thứ tự chủ đề tăng dần và lọc sạch chủ đề vượt tuổi (4–6 chỉ T1–T5, không mua sắm/gọi món/hỏi đường)
      const sortedTopics = [...allowedTopics].sort((a, b) => a.id - b.id);
      const hiddenByAgeCount = Math.max(0, stage.topics.length - allowedTopics.length);
      const isChildBand = ageBand === '4-6' || ageBand === '7-11';
      const todayMin = getTodayListeningMinutes();
      body.innerHTML = `
        ${renderMediaHubNavHtml('zh', 'radio', { hideSongs: ageBand === '4-6' })}
        <section class="clay-card" data-listening-room-banner style="padding:14px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:linear-gradient(135deg, var(--ac-surface) 0%, var(--ac-bg-soft) 100%);border:1.5px solid var(--ac-border);">
          <div style="min-width:210px;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <span class="yw-room-pill is-sky" style="font-size:11px;padding:2px 9px;">Phòng nghe Karaoke</span>
              <span style="font-size:12px;font-weight:700;color:var(--ac-muted);" data-listening-today-label>Nghe rảnh tay · Hôm nay ${todayMin} phút</span>
            </div>
            <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">Phát nối tiếp toàn bộ Radio Chặng ${stage.id}: ${escapeHtml(stage.title)}</div>
            <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${sortedTopics.length} chủ đề · Nghe liền / Nghe – nhại / Chỉ tiếng Trung · Hẹn giờ ngủ</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-listen" data-rd-open-karaoke="continuous">Phát tất cả</button>
            <button type="button" class="btn btn-sm btn-soft" data-rd-open-karaoke="shadowing">Nghe – nhại</button>
          </div>
        </section>
        ${hiddenByAgeCount > 0 ? `<div data-rd-age-filter-note style="font-size:12.5px;color:var(--ac-brand-text);font-weight:700;margin-bottom:12px;">Đã lọc ẩn ${hiddenByAgeCount} chủ đề mua sắm/công sở người lớn để phù hợp nhóm tuổi ${escapeHtml(ageBand)}.</div>` : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          ${allowedStages
            .map(
              (st) => `
              <button type="button" class="btn btn-sm ${st.id === activeStage ? 'btn-comm' : 'btn-soft'}" data-rd-stage="${st.id}">
                Cấp ${st.id}: ${escapeHtml(st.title)}
              </button>
            `,
            )
            .join('')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:12px;">
          ${sortedTopics.length === 0
            ? `<div class="clay-card" data-lib-empty-stage style="grid-column:1/-1;padding:24px;text-align:center;">
                 <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Chặng này chưa có tập Radio phù hợp độ tuổi của hồ sơ</div>
                 <a href="#/path" class="btn btn-sm btn-comm">Về Lộ trình học</a>
               </div>`
            : sortedTopics
            .map((t, idx) => {
              const isDone = doneNodes.has(`${track}:t${t.id}:radio`);
              const ev = evalMap.get(t.id)!;
              const topicBadgeLabel = t.id >= 100 || isChildBand ? `Chủ đề ${idx + 1}` : `Chủ đề ${t.id}`;
              return `
                <article class="clay-card" data-rd-card-href="#/radio/${t.id}" style="padding:16px;display:flex;flex-direction:column;gap:8px;cursor:pointer;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="chip" style="font-size:11.5px;">${topicBadgeLabel}</span>
                    ${isDone ? `<span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Đã nghe</span>` : ''}
                  </div>
                  <h3 style="margin:0;font-size:16.5px;">${escapeHtml(t.title)}</h3>
                  ${renderExtensiveBadgeHtml(ev)}
                  <div style="font-size:13px;color:var(--ac-muted);">${escapeHtml(t.subtitle)}</div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
                    <a href="#/radio/${t.id}" class="btn btn-sm btn-listen" style="flex:1;">Nghe Radio &amp; Nhập vai →</a>
                    <a href="#/radio/${t.id}?mode=dictation" class="btn btn-sm btn-soft" data-rd-lib-dictation="${t.id}">Chép chính tả</a>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLElement>('[data-rd-card-href]').forEach((card) => {
        card.addEventListener('click', (e) => {
          if ((e.target as HTMLElement | null)?.closest('a,button')) return;
          const href = card.dataset.rdCardHref;
          if (href) window.location.hash = href;
        });
      });
      body.querySelectorAll<HTMLElement>('[data-rd-stage]').forEach((b) => {
        b.addEventListener('click', () => {
          activeStage = Number(b.dataset.rdStage) || 1;
          safeSessionSetItem('yubao-lib-stage-zh-radio', String(activeStage));
          renderLib();
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-rd-open-karaoke]').forEach((b) => {
        b.addEventListener('click', async () => {
          const initialMode = (b.dataset.rdOpenKaraoke as ListeningMode) || 'continuous';
          b.disabled = true;
          try {
            const stageLessons = await loadStageLessons(stage.id);
            const topicTitleMap = new Map<number, string>(stage.topics.map((t) => [t.id, t.title]));
            const pl = buildZhStageListeningPlaylist({
              stage: stage.id,
              stageTitle: stage.title,
              lessons: stageLessons,
              topicTitles: topicTitleMap,
              ageBand,
            });
            openKaraokeListeningRoom(pl, { initialMode });
          } finally {
            b.disabled = false;
          }
        });
      });
    };

    renderLib();
    return () => {
      closeKaraokeListeningRoom();
      audioService.stop();
    };
  }

  // PHIÊN NGHE RADIO + NHẬP VAI CHO CHỦ ĐỀ `topicId`
  const stage = resolveStageForTopic(topicId);
  // Wave 19: Ghi nhớ đúng Cấp của tập Radio vừa mở để thoát về thư viện luôn đúng Cấp (vd Chủ đề 3 -> Cấp 1)
  if (stage >= 1 && stage <= 4) {
    safeSessionSetItem('yubao-lib-stage-zh-radio', String(stage));
  }
  const ageBand = resolveEffectiveAgeBand(settings);
  if (!isUnitAllowedForAgeBand('zh', stage, topicId, ageBand)) {
    const blockedShell = renderFocusShell({ root, progressPct: 0, accentVar: '#0284C7', backHref: '#/radio', preferExplicitBackHref: true });
    blockedShell.body.innerHTML = `
      <section class="clay-card" data-age-blocked-radio="1" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
        <div style="margin-bottom:12px;"><span class="yw-room-pill is-sky">Nội dung theo nhóm tuổi</span></div>
        <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">Tập Radio này dành cho nhóm tuổi lớn hơn</h1>
        <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">Chủ đề này chưa phù hợp với nhóm tuổi hiện tại. Hãy chọn các tập Radio vui trong thư viện nhé!</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/radio" class="btn btn-listen">Về thư viện Radio</a>
          <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
        </div>
      </section>
    `;
    return () => audioService.stop();
  }
  const radioLoadErrors: ContentLoadFailure[] = [];
  const [stageLessons, stageWords] = await Promise.all([
    withContentFallback(
      'RadioScreen:topic',
      `stage-${stage}/lessons.json`,
      loadStageLessons(stage),
      [] as LessonItem[],
      radioLoadErrors,
    ),
    withContentFallback(
      'RadioScreen:dictationWords',
      `stage-${stage}/words.json`,
      loadStageWords(stage),
      [] as WordItem[],
      radioLoadErrors,
    ),
  ]);
  const wordByHanzi = new Map<string, WordItem>();
  for (const w of stageWords) {
    if (!wordByHanzi.has(w.hanzi)) wordByHanzi.set(w.hanzi, w);
  }
  const topicLessons = stageLessons.filter((l) => l.topicId === topicId);
  const topicWords = filterZhWordsForAgeBand(stageWords.filter((w) => w.topicId === topicId), ageBand);
  const gtLesson = topicLessons.find((l) => l.roleplay && l.roleplay.length > 0) ?? topicLessons.find((l) => l.type === 'giao-tiep');

  // Lỗi 118 + A1/B1: Gom đủ lượt thoại nhưng vẫn lọc an toàn độ tuổi
  const seenTrackText = new Set<string>();
  const tracks = topicLessons
    .flatMap((l) => l.listeningTracks ?? [])
    .filter((tr) => {
      const k = `${tr.speaker ?? ''}|${(tr.hanzi ?? '').trim()}`;
      if (!tr.hanzi?.trim() || seenTrackText.has(k)) return false;
      if (evaluateTextAgeGate(`${tr.hanzi} ${tr.vi ?? ''}`, ageBand)) return false;
      seenTrackText.add(k);
      return true;
    });
  const dictationExercises = extractDictationExercisesFromLessons(topicLessons);
  const missingDictationTokens = dictationExercises.some((ex) =>
    (ex.tiles ?? []).some((tok) => tok && !wordByHanzi.has(tok)),
  );
  if (missingDictationTokens && stage > 1) {
    const priorStages = Array.from({ length: stage - 1 }, (_, i) => i + 1);
    const priorBuckets = await Promise.all(
      priorStages.map((s) =>
        withContentFallback(
          'RadioScreen:dictationPriorWords',
          `stage-${s}/words.json`,
          loadStageWords(s),
          [] as WordItem[],
          radioLoadErrors,
        ),
      ),
    );
    for (const bucket of priorBuckets) {
      for (const w of bucket) {
        if (!wordByHanzi.has(w.hanzi)) wordByHanzi.set(w.hanzi, w);
      }
    }
  }
  const roleplayTurns = (gtLesson?.roleplay ?? []).filter(
    (turn) => !evaluateTextAgeGate(`${turn.npcHanzi} ${turn.npcVi} ${turn.options.map((o) => `${o.hanzi} ${o.vi}`).join(' ')}`, ageBand),
  );
  const topicMeta = curriculum.stages.flatMap((s) => s.topics).find((t) => t.id === topicId);
  const initialQueryMode = parseHashRoute(window.location.hash).query.get('mode');

  const stageDefaultSpeed = getDefaultRadioSpeedForStage(stage);
  const effectiveDictations: ExerciseItem[] =
    dictationExercises.length > 0
      ? dictationExercises
      : tracks.slice(0, 4).map((tr, idx) => ({
          id: `rd-dict-${topicId}-${idx}`,
          kind: 'dictation',
          promptVi: `Nghe kỹ và chép lại câu thoại của ${tr.speaker || 'nhân vật'}`,
          answer: tr.hanzi,
          audio: tr.audio,
          audioSlow: tr.audioSlow,
          audioText: tr.hanzi,
          explainVi: `${tr.hanzi} (${tr.pinyin}) = ${tr.vi}`,
        }));

  // Wave 15 (#10 & #15): Nút Back của Radio luôn về thư viện Radio (không bao giờ rơi sang Truyện), thanh tiến độ bắt đầu ở 0% trước khi phát
  const shell = renderFocusShell({
    root,
    progressPct: 0,
    accentVar: '#0284C7',
    backHref: '#/radio',
    preferExplicitBackHref: true,
  });

  let mode: 'radio' | 'dictation' | 'roleplay' | 'done' | 'empty' =
    initialQueryMode === 'dictation' && effectiveDictations.length > 0
      ? 'dictation'
      : tracks.length > 0
        ? 'radio'
        : effectiveDictations.length > 0
          ? 'dictation'
          : roleplayTurns.length > 0
            ? 'roleplay'
            : 'empty';
  let dictationIdx = 0;
  let dictationCorrect = 0;
  let disposeDictation: (() => void) | null = null;
  let playingIdx = -1;
  let pausedAtIdx = -1;
  let autoplayBlockedNotice = false;
  let audioErrorNotice = '';
  let blindListenCount = 0;
  let detailListenedCount = 0;
  let step2RecallDone = false;
  let step2RecallPicked = '';
  let step2RecallOk = false;
  let replayCompleted = false;
  let blindReplayPending = false;
  let isSlowSpeed = false;
  let speed: number = stageDefaultSpeed;
  let showTranscript = false;
  let deafAutoOpenedTranscript = false;
  let showPinyin = settings.pinyinMode !== 'off';
  let rpIdx = 0;
  let rpAnswered: { picked: string; ok: boolean; expected: string } | null = null;
  let rpCorrect = 0;
  let recorded = false;
  let coinsDelta = 0;
  let actualXpDelta = 45;
  let xpCapped = false;
  let disposed = false;
  let radioQueueToken = 0;
  let radioSeqTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelRadioQueue = () => {
    radioQueueToken += 1;
    if (radioSeqTimer !== null) {
      clearTimeout(radioSeqTimer);
      radioSeqTimer = null;
    }
    stopLangSpeech();
    audioService.stop();
  };

  const playTrackSeq = (idx: number) => {
    if (disposed) return;
    cancelRadioQueue();
    const token = radioQueueToken;
    if (idx < 0 || idx >= tracks.length) {
      if (idx >= tracks.length && tracks.length > 0) {
        blindListenCount += 1;
        if (blindReplayPending || (showTranscript && !isSlowSpeed)) {
          replayCompleted = true;
        }
        blindReplayPending = false;
        // Wave 15 (#15): Nghe hết tập Radio là đánh dấu "Đã nghe" ngay trên thư viện & ghi nhận vào Hồ sơ
        if (!recorded) {
          markDuoNodeCompleted(`${track}:t${topicId}:radio`);
          if (roleplayTurns.length === 0 && effectiveDictations.length === 0) {
            recorded = true;
            recordDailyQuestProgress({ lessons: 1 });
            void recordStudyActivity({
              xpEarned: 45 * getXpBoostMultiplier(),
              completedLessonId: `radio:zh:t${topicId}`,
              source: 'radio',
              activityKey: `radio:zh:t${topicId}`,
            });
          } else {
            void recordStudyActivity({
              xpEarned: 10,
              completedLessonId: `radio:zh:t${topicId}`,
              source: 'radio',
              activityKey: `radio-listen:zh:t${topicId}`,
            });
          }
        }
      }
      playingIdx = -1;
      pausedAtIdx = -1;
      render();
      return;
    }
    autoplayBlockedNotice = false;
    audioErrorNotice = '';
    pausedAtIdx = -1;
    playingIdx = idx;
    render();
    const tr = tracks[idx];
    const src = isSlowSpeed && tr.audioSlow ? tr.audioSlow : tr.audio;
    const targetRate = isSlowSpeed ? (tr.audioSlow ? 1 : 0.7) : stageDefaultSpeed;
    const nextAfter = () => {
      if (disposed || token !== radioQueueToken || playingIdx !== idx) return;
      radioSeqTimer = setTimeout(() => {
        radioSeqTimer = null;
        if (!disposed && token === radioQueueToken && playingIdx === idx) {
          playTrackSeq(idx + 1);
        }
      }, 350);
    };
    if (!src) {
      if (tr.hanzi) {
        speakChineseTts(tr.hanzi, isSlowSpeed ? 0.7 : stageDefaultSpeed, nextAfter);
        return;
      }
      playTrackSeq(idx + 1);
      return;
    }
    void audioService
      .play(src, targetRate, nextAfter, false)
      .then((ok) => {
        if (disposed || token !== radioQueueToken || ok || playingIdx !== idx) return;
        const reason = audioService.getLastFailureReason();
        if (reason === 'superseded') return;
        // YL-064 + YL-043/YL-154: Có MP3 thật -> TUYỆT ĐỐI không rơi tự động sang giọng máy TTS!
        pausedAtIdx = idx;
        playingIdx = -1;
        if (reason === 'autoplay-blocked') {
          autoplayBlockedNotice = true;
        } else {
          audioErrorNotice = 'Chưa tải được file âm thanh mẫu MP3 (kiểm tra kết nối mạng) — hãy bấm thử lại.';
        }
        if (!disposed) render();
      });
  };

  const render = () => {
    if (mode === 'empty') {
      shell.setProgress(0);
      if (radioLoadErrors.length > 0) {
        shell.body.innerHTML = `
          <section class="clay-card" style="padding:28px 24px;max-width:560px;margin:16px auto 0;">
            ${renderContentLoadErrorBanner(radioLoadErrors, 'Lỗi tải nội dung Radio')}
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px;">
              <a href="#/radio" class="btn btn-listen">Về thư viện Radio</a>
              <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
            </div>
          </section>
        `;
        return;
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
          <div style="margin-bottom:12px;"><span class="yw-room-pill is-sky">Đài Radio Yubao${topicId < 100 ? ` · Tập ${topicId}` : ''}</span></div>
          <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">Tập Radio này chưa có nội dung</h1>
          <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">${topicId < 100 ? `Chủ đề ${topicId}` : 'Tập này'} hiện chưa có bản ghi âm Radio hoặc kịch bản nhập vai. Hãy chọn một tập khác trong thư viện nhé.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="#/radio" class="btn btn-listen">Về thư viện Radio</a>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      return;
    }

    if (mode === 'done') {
      shell.setProgress(100);
      const deafAssistMode = getAccessibilityPrefs().deafFriendlyMode;
      // Cụm M (102): Trạng thái hoàn thành & trọn thưởng Radio phải gắn với việc đã nghe thật ít nhất 1 lượt (trừ tập không có track nghe hoặc chế độ hỗ trợ nghe kém YL-130)
      const listenedEnoughForReward = tracks.length === 0 || blindListenCount > 0 || deafAssistMode;
      if (!listenedEnoughForReward) {
        shell.body.innerHTML = `
          <section class="clay-card" data-radio-unheard-notice style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
            <div style="margin-bottom:12px;"><span class="yw-room-pill">Chưa hoàn tất lượt nghe Radio</span></div>
            <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">${escapeHtml(topicMeta?.title ?? (topicId < 100 ? `Chủ đề ${topicId}` : 'Tập Radio'))}</h1>
            <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;line-height:1.55;">
              Bạn đã luyện xong phần đối đáp (${rpCorrect}/${roleplayTurns.length}), nhưng chưa nghe lượt nào của đoạn hội thoại Radio. Hãy nghe ít nhất 1 lượt Radio để đánh dấu hoàn thành tập và nhận trọn thưởng +45 XP &amp; Ngọc nhé!
            </p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-comm" data-radio-back-listen>← Quay lại nghe Radio</button>
              <a href="#/radio" class="btn btn-soft">Về thư viện Radio</a>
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
        markDuoNodeCompleted(`${track}:t${topicId}:radio`);
        recordDailyQuestProgress({ lessons: 1 });
        void (async () => {
          const before = await ensureProgress();
          const boostMult = getXpBoostMultiplier();
          const after = await recordStudyActivity({
            xpEarned: 45 * boostMult,
            completedLessonId: `radio:zh:t${topicId}`,
            source: 'radio',
            activityKey: `radio:zh:t${topicId}`,
          });
          // Cụm I (53): Nạp tối đa 6 từ chủ đề vào kho FSRS khi hoàn thành Radio
          for (const w of topicWords.slice(0, 6)) {
            await addCardToSrs({
              itemId: w.id,
              facet: 'vocab',
              hanzi: w.hanzi,
              pinyin: w.pinyin,
              meaningVi: w.meaningVi,
              audio: w.audio,
              tags: [`topic-${topicId}`, 'radio'],
            }).catch(() => {});
          }
          actualXpDelta = Math.max(0, after.xp - before.xp);
          xpCapped = actualXpDelta < 45;
          coinsDelta = Math.max(0, getGems(after) - getGems(before));
          if (!disposed) render();
        })();
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
          <div style="margin-bottom:12px;"><span class="yw-room-pill is-sky">Hoàn thành Radio & Nhập vai</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">${escapeHtml(topicMeta?.title ?? (topicId < 100 ? `Chủ đề ${topicId}` : 'Tập Radio'))}</h1>
          <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">
            ${dictationCorrect > 0 ? `Chép chính tả đúng ${dictationCorrect}/${dictationExercises.length} bài · ` : ''}${roleplayTurns.length > 0 ? `Nhập vai đúng ${rpCorrect}/${roleplayTurns.length} tình huống · ` : ''}+${actualXpDelta} XP Luyện nghe & phản xạ${xpCapped ? ' (đã chạm trần XP hôm nay)' : ''} ${coinsDelta > 0 ? `· +${coinsDelta} Ngọc` : ''}
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="#/duo/legendary/${topicId}" class="btn btn-write">${topicId < 100 ? `Thử Huyền Thoại Chủ đề ${topicId} →` : 'Thử Huyền Thoại bài này →'}</a>
            <a href="#/radio" class="btn btn-listen">Nghe tập khác</a>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      return;
    }

    if (mode === 'radio') {
      disposeDictation?.();
      disposeDictation = null;
      const deafAssistMode = getAccessibilityPrefs().deafFriendlyMode;
      const listenState: ListeningCycleState = {
        step: showTranscript ? (replayCompleted ? 'replay' : 'diff') : blindListenCount > 0 ? 'dictation' : 'blind',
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
        // B3: Chỉ mở sẵn bản chép lời 1 lần đầu khi bật hỗ trợ nghe kém; bấm "Ẩn bản chép lời" vẫn ẩn được bình thường!
        showTranscript = true;
        deafAutoOpenedTranscript = true;
      }
      const preTeachWords = topicWords.slice(0, 5);
      const keyTrack = tracks[0];
      const recallDistractors = [
        ...tracks.slice(1).map((t) => t.vi),
        ...roleplayTurns.map((r) => r.npcVi),
        ...topicWords.map((w) => w.examples?.[0]?.vi ?? ''),
      ].filter((s) => Boolean(s) && s.trim().split(/\s+/).length >= 3 && s.trim() !== keyTrack?.vi?.trim());
      const recallPool = keyTrack
        ? Array.from(new Set([keyTrack.vi, ...recallDistractors])).slice(0, 3)
        : [];
      const recallOptions = recallPool.length >= 2 ? shuffleWithSeed(recallPool, topicId * 43 + 9) : recallPool;
      const stageSpeedLabel = `${stageDefaultSpeed.toFixed(2).replace(/\.?0+$/, '').replace('.', ',')}×`;
      const radioPct =
        playingIdx >= 0
          ? Math.min(48, Math.round(((playingIdx + 1) / Math.max(1, tracks.length)) * 48))
          : replayCompleted
            ? 75
            : blindListenCount > 0
              ? 50
              : 0;
      shell.setProgress(radioPct);
      shell.body.innerHTML = `
        <section class="ac-question-stage">
          ${renderRadioModeSwitcherHtml('comprehension', { dictCount: effectiveDictations.length })}
          ${
            deafAssistMode
              ? `<div data-deaf-mode-banner style="margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-sky-soft, #E0F2FE);border:1px solid var(--ac-sky, #0284C7);font-size:12.5px;font-weight:700;color:var(--ac-ink);">Chế độ hỗ trợ nghe kém đang bật — bản chép lời đã mở sẵn và không bắt buộc nghe mù.</div>`
              : ''
          }
          <div style="margin-bottom:10px;">
            <span class="yw-room-pill is-sky">Đài Radio Yubao · Tập ${topicId}</span>
          </div>
          ${renderRadio5StepStepperHtml({
            phase: phase5,
            step2Done: step2RecallDone,
            step2Ok: step2RecallOk,
            replayCompleted,
          })}
          <div style="display:none;">${renderListeningCycleStepperHtml(listenState)}</div>
          <h2 style="margin:0 0 6px;font-size:23px;font-weight:800;color:var(--ac-ink);">${escapeHtml(topicMeta?.title ?? `Tập ${topicId}`)}</h2>
          <p style="margin:0 0 14px;font-size:14px;color:var(--ac-muted);">Nghe liền mạch ${tracks.length} câu thoại mẫu trước khi mở phụ đề để luyện phản xạ nghe tự nhiên.</p>
          ${
            preTeachWords.length > 0
              ? `<div class="clay-card" data-rd-preteach style="margin-bottom:14px;padding:12px 14px;background:var(--ac-bg-soft);text-align:left;">
                  <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep);margin-bottom:6px;text-transform:uppercase;">Bước 1 · Bối cảnh &amp; Từ khoá trước khi nghe (chạm để nghe)</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${preTeachWords
                      .map(
                        (w) =>
                          `<button type="button" class="chip" data-rd-preteach-play="${escapeHtml(w.hanzi)}" data-rd-preteach-audio="${escapeHtml(w.audio ?? '')}" style="cursor:pointer;font-size:12.5px;border:1px solid var(--ac-border);background:var(--ac-surface);"><strong class="hanzi">${escapeHtml(formatHanziForDisplay(w.hanzi))}</strong>${showPinyin && w.pinyin ? ` <span class="pinyin" style="font-size:11.5px;">${colorizeTonePinyin(w.pinyin)}</span>` : ''} · ${escapeHtml(w.meaningVi)}</button>`,
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          <div class="clay-card" style="padding:26px 22px;margin-bottom:18px;text-align:center;">
            <div style="width:56px;height:56px;border-radius:16px;background:var(--ac-sky-soft);color:var(--ac-sky-deep);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>
            </div>
            <div style="font-weight:800;font-size:16.5px;color:var(--ac-ink);margin-bottom:4px;">
              ${playingIdx >= 0 ? `Đang phát lượt ${playingIdx + 1}/${tracks.length} · ${escapeHtml(tracks[playingIdx]?.speaker ?? 'Phát thanh viên')}` : 'Bấm Phát Radio để nghe toàn bộ cuộc trò chuyện'}
            </div>
            <div style="font-size:13px;color:var(--ac-muted);margin-bottom:16px;">Tốc độ hiện tại: ${isSlowSpeed ? 'Nghe chậm rõ thanh điệu (0,7×)' : `Chuẩn Cấp ${stage} (${stageSpeedLabel})`}</div>
            ${
              autoplayBlockedNotice
                ? `<div data-audio-autoplay-prompt style="margin:0 auto 14px;max-width:440px;padding:10px 13px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.45);font-size:13px;font-weight:700;color:var(--ac-ink);">Trình duyệt tạm chặn tự phát — chạm nút Phát bên dưới để nghe giọng mẫu.</div>`
                : ''
            }
            ${
              audioErrorNotice
                ? `<div data-rd-audio-error style="margin:0 auto 14px;max-width:460px;padding:10px 13px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);font-size:13px;font-weight:700;color:var(--ac-err-deep);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <span>${escapeHtml(audioErrorNotice)}</span>
                    <button type="button" class="btn btn-sm btn-soft" data-rd-retry-mp3>Thử phát lại MP3</button>
                  </div>`
                : ''
            }
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              ${
                pausedAtIdx >= 0 && playingIdx < 0
                  ? `<button type="button" class="btn btn-comm" data-radio-resume-interrupted>Tiếp tục từ câu ${pausedAtIdx + 1}/${tracks.length}</button>`
                  : ''
              }
              <button type="button" class="btn ${pausedAtIdx >= 0 && playingIdx < 0 ? 'btn-soft' : 'btn-comm'}" data-rd-play-all>${playingIdx >= 0 ? 'Tạm dừng' : 'Phát toàn bộ Radio'}</button>
              ${playingIdx >= 0 ? `<button type="button" class="btn btn-soft" data-rd-stop-all>Dừng hẳn</button>` : ''}
              <button type="button" class="btn btn-soft" data-rd-speed>${isSlowSpeed ? `Về chuẩn (${stageSpeedLabel})` : 'Nghe chậm (0,7×)'}</button>
              <button type="button" class="btn btn-soft" data-rd-toggle-tr ${transcriptUnlocked ? '' : 'disabled'} title="${transcriptUnlocked ? 'Mở/ẩn bản chép lời đối chiếu' : 'Nghe xong 1 lượt mù đầu tiên để mở bản chép lời'}">${showTranscript ? 'Ẩn bản chép lời' : transcriptUnlocked ? 'Bước 4: Hiện bản chép lời' : 'Bản chép lời (nghe xong 1 lượt để mở)'}</button>
              ${
                transcriptUnlocked
                  ? `<button type="button" class="btn btn-listen" data-rd-blind-replay>${replayCompleted ? 'Đã nghe lại mù ✓' : `Bước 5: Nghe lại mù (${stageSpeedLabel})`}</button>`
                  : ''
              }
              ${
                showTranscript
                  ? `<button type="button" class="btn btn-listen" data-rd-replay-1x>${replayCompleted ? 'Đã nghe lại 1,0× ✓' : 'Bước 5: Nghe lại chuẩn'}</button>
                     <button type="button" class="btn btn-sm ${showPinyin ? 'btn-comm' : 'btn-soft'}" data-rd-toggle-py>Pinyin: ${showPinyin ? 'Bật' : 'Tắt'}</button>`
                  : ''
              }
            </div>
          </div>

          ${
            blindListenCount > 0 && !deafAssistMode && recallOptions.length >= 2 && keyTrack
              ? `<div class="clay-card" data-rd-step2-recall style="padding:16px 18px;margin-bottom:16px;text-align:left;">
                   <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep);text-transform:uppercase;margin-bottom:4px;">Bước 2 · Nghe mù nắm ý chính</div>
                   <div style="font-size:14px;font-weight:700;color:var(--ac-ink);margin-bottom:10px;">Câu mở đầu của <strong>${escapeHtml(keyTrack.speaker || 'người nói')}</strong> mang ý nào sau đây?</div>
                   <div style="display:grid;gap:8px;">
                     ${recallOptions
                       .map((opt) => {
                         const picked = step2RecallPicked === opt;
                         const isRight = step2RecallDone && step2RecallOk && opt === keyTrack.vi;
                         return `<button type="button" class="yw-match-card ${isRight ? 'is-correct' : picked && !step2RecallOk ? 'is-wrong' : ''}" data-rd-recall-pick="${escapeHtml(opt)}" ${step2RecallDone ? 'disabled' : ''} style="min-height:48px;padding:9px 12px;text-align:left;align-items:flex-start;">
                           <span style="font-size:13.5px;font-weight:700;">${escapeHtml(opt)}</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                   ${
                     step2RecallDone
                       ? `<div data-rd-recall-result style="margin-top:8px;font-size:13px;font-weight:700;color:${step2RecallOk ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                           <span>${step2RecallOk ? '✓ Chính xác! Bạn có thể nghe chi tiết từng câu hoặc mở bản chép lời.' : 'Chưa khớp — hãy bấm Nghe lại câu hoặc thử chọn đáp án khác nhé!'}</span>
                           ${!step2RecallOk ? `<button type="button" class="btn btn-sm btn-listen" data-rd-recall-retry>Thử lại</button>` : ''}
                         </div>`
                       : ''
                   }
                 </div>`
              : ''
          }

          ${
            transcriptUnlocked && !showTranscript && tracks.length > 0
              ? `<div class="clay-card" data-rd-sentence-list style="padding:14px 16px;margin-bottom:16px;text-align:left;">
                   <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep);text-transform:uppercase;margin-bottom:8px;">Bước 3 · Nghe chi tiết từng câu (chưa mở chữ — rèn tai nghe từng câu)</div>
                   <div style="display:flex;flex-wrap:wrap;gap:8px;">
                     ${tracks
                       .map(
                         (tr, idx) => `
                         <div style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                           <button type="button" class="btn btn-sm ${playingIdx === idx ? 'btn-comm' : 'btn-listen'}" data-rd-detail-one="${idx}">Câu ${idx + 1} (${escapeHtml(tr.speaker || 'Thoại')})</button>
                           <button type="button" class="btn btn-sm btn-soft" data-rd-detail-slow="${idx}" title="Nghe câu ${idx + 1} chậm 0,7×">0,7×</button>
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
              ? `<div style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px;">
                  ${tracks
                    .map(
                      (tr, idx) => `
                      <div style="display:flex;gap:8px;align-items:stretch;">
                        <button type="button" data-rd-one="${idx}" class="yw-match-card ${playingIdx === idx ? 'is-selected' : ''}" style="flex:1;text-align:left;align-items:flex-start;padding:13px 16px;">
                          <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep);">${escapeHtml(tr.speaker)}</div>
                          ${showPinyin && tr.pinyin ? `<div class="pinyin" style="font-size:13.5px;">${colorizeTonePinyin(tr.pinyin)}</div>` : ''}
                          <div class="hanzi" lang="zh-Hans" style="font-size:21px;">${escapeHtml(formatHanziForDisplay(tr.hanzi))}</div>
                          <div style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(tr.vi)}</div>
                        </button>
                        <button type="button" class="btn btn-sm btn-soft" data-rd-tone-breakdown="${idx}" style="align-self:center;white-space:nowrap;">Bóc thanh</button>
                      </div>
                    `,
                    )
                    .join('')}
                </div>`
              : ''
          }

          <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
            ${
              effectiveDictations.length > 0
                ? `<button type="button" class="btn btn-listen" data-rd-goto-dictation ${transcriptUnlocked ? '' : 'disabled'} title="${transcriptUnlocked ? 'Vào Chép chính tả 4 bước' : 'Nghe xong 1 lượt Radio để mở Chép chính tả'}">Chép chính tả 4 bước (${effectiveDictations.length}) →</button>`
                : ''
            }
            ${
              roleplayTurns.length > 0
                ? `<button type="button" class="btn btn-comm" data-rd-goto-rp ${transcriptUnlocked ? '' : 'disabled'} title="${transcriptUnlocked ? 'Vào luyện đối đáp nhập vai' : 'Nghe xong 1 lượt Radio để mở Nhập vai'}">Vào Nhập vai thực chiến (${roleplayTurns.length} lượt) →</button>`
                : `<button type="button" class="btn btn-comm" data-rd-finish ${transcriptUnlocked ? '' : 'disabled'}>Hoàn thành tập Radio</button>`
            }
          </div>
        </section>
      `;

      shell.body.querySelector('[data-radio-mode-tab="dictation"]')?.addEventListener('click', () => {
        if (effectiveDictations.length === 0) return;
        cancelRadioQueue();
        playingIdx = -1;
        dictationIdx = 0;
        mode = 'dictation';
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-rd-preteach-play]').forEach((b) => {
        b.addEventListener('click', () => {
          const hz = b.dataset.rdPreteachPlay ?? '';
          const src = b.dataset.rdPreteachAudio ?? '';
          cancelRadioQueue();
          if (src) {
            void audioService.play(src, stageDefaultSpeed);
          } else if (hz) {
            speakChineseTts(hz, stageDefaultSpeed);
          }
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-rd-recall-pick]').forEach((b) => {
        b.addEventListener('click', () => {
          if (step2RecallDone || !keyTrack) return;
          step2RecallPicked = b.dataset.rdRecallPick ?? '';
          step2RecallOk = step2RecallPicked === keyTrack.vi;
          step2RecallDone = true;
          audioService.playSfx(step2RecallOk ? 'ok' : 'err');
          render();
        });
      });
      shell.body.querySelector('[data-rd-recall-retry]')?.addEventListener('click', () => {
        step2RecallDone = false;
        step2RecallPicked = '';
        step2RecallOk = false;
        render();
      });
      const playSingleRdTrack = (i: number, slow: boolean) => {
        const tr = tracks[i];
        if (!tr) return;
        cancelRadioQueue();
        const token = radioQueueToken;
        playingIdx = i;
        detailListenedCount += 1;
        const src = slow && tr.audioSlow ? tr.audioSlow : tr.audio;
        const playRate = slow ? (tr.audioSlow ? 1 : 0.7) : stageDefaultSpeed;
        if (src) {
          void audioService.play(src, playRate).then((ok) => {
            if (disposed || token !== radioQueueToken) return;
            if (!ok) {
              pausedAtIdx = i;
              playingIdx = -1;
              if (audioService.getLastFailureReason() === 'autoplay-blocked') {
                autoplayBlockedNotice = true;
              } else {
                audioErrorNotice = 'Chưa tải được file âm thanh mẫu MP3 (kiểm tra kết nối mạng) — hãy bấm thử lại.';
              }
              if (!disposed) render();
            }
          });
        } else if (tr.hanzi) {
          speakChineseTts(tr.hanzi, slow ? 0.7 : stageDefaultSpeed);
        }
        render();
      };
      shell.body.querySelectorAll<HTMLElement>('[data-rd-detail-one]').forEach((b) => {
        b.addEventListener('click', () => playSingleRdTrack(Number(b.dataset.rdDetailOne), false));
      });
      shell.body.querySelectorAll<HTMLElement>('[data-rd-detail-slow]').forEach((b) => {
        b.addEventListener('click', () => playSingleRdTrack(Number(b.dataset.rdDetailSlow), true));
      });
      shell.body.querySelector('[data-rd-blind-replay]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        isSlowSpeed = false;
        speed = stageDefaultSpeed;
        showTranscript = false;
        blindReplayPending = true;
        playTrackSeq(0);
      });
      shell.body.querySelector('[data-rd-retry-mp3]')?.addEventListener('click', () => {
        const startIdx = pausedAtIdx >= 0 ? pausedAtIdx : 0;
        playTrackSeq(startIdx);
      });
      shell.body.querySelector('[data-rd-replay-1x]')?.addEventListener('click', () => {
        isSlowSpeed = false;
        speed = stageDefaultSpeed;
        blindReplayPending = true;
        playTrackSeq(0);
      });
      shell.body.querySelector('[data-radio-resume-interrupted]')?.addEventListener('click', () => {
        const startIdx = pausedAtIdx >= 0 ? pausedAtIdx : 0;
        playTrackSeq(startIdx);
      });
      shell.body.querySelector('[data-rd-play-all]')?.addEventListener('click', () => {
        if (playingIdx >= 0) {
          cancelRadioQueue();
          pausedAtIdx = playingIdx;
          playingIdx = -1;
          render();
          return;
        }
        playTrackSeq(pausedAtIdx >= 0 ? pausedAtIdx : 0);
      });
      shell.body.querySelector('[data-rd-stop-all]')?.addEventListener('click', () => {
        cancelRadioQueue();
        playingIdx = -1;
        pausedAtIdx = -1;
        render();
      });
      shell.body.querySelector('[data-rd-speed]')?.addEventListener('click', () => {
        isSlowSpeed = !isSlowSpeed;
        speed = isSlowSpeed ? 0.7 : stageDefaultSpeed;
        if (playingIdx >= 0) {
          playTrackSeq(playingIdx);
          return;
        }
        render();
      });
      shell.body.querySelector('[data-rd-toggle-tr]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        showTranscript = !showTranscript;
        render();
      });
      shell.body.querySelector('[data-rd-toggle-py]')?.addEventListener('click', () => {
        showPinyin = !showPinyin;
        render();
      });
      shell.body.querySelectorAll<HTMLElement>('[data-rd-tone-breakdown]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.rdToneBreakdown);
          const tr = tracks[i];
          if (!tr) return;
          openSentenceToneBreakdownModal({
            hanzi: tr.hanzi,
            pinyin: tr.pinyin,
            vi: tr.vi,
            audio: tr.audio,
            audioSlow: tr.audioSlow,
          });
        });
      });
      shell.body.querySelectorAll<HTMLElement>('[data-rd-one]').forEach((b) => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.rdOne);
          const tr = tracks[i];
          if (!tr) return;
          cancelRadioQueue();
          const token = radioQueueToken;
          playingIdx = i;
          const src = speed === 0.75 && tr.audioSlow ? tr.audioSlow : tr.audio;
          const playRate = speed === 0.75 && !tr.audioSlow ? 0.75 : 1;
          if (src) {
            void audioService.play(src, playRate).then((ok) => {
              if (disposed || token !== radioQueueToken) return;
              if (!ok) {
                pausedAtIdx = i;
                playingIdx = -1;
                if (audioService.getLastFailureReason() === 'autoplay-blocked') {
                  autoplayBlockedNotice = true;
                } else {
                  audioErrorNotice = 'Chưa tải được file âm thanh mẫu MP3 (kiểm tra kết nối mạng) — hãy bấm thử lại.';
                }
                if (!disposed) render();
              }
            });
          } else if (tr.hanzi) {
            speakChineseTts(tr.hanzi, playRate);
          }
          render();
        });
      });
      shell.body.querySelector('[data-rd-goto-dictation]')?.addEventListener('click', () => {
        cancelRadioQueue();
        playingIdx = -1;
        dictationIdx = 0;
        mode = 'dictation';
        render();
      });
      shell.body.querySelector('[data-rd-goto-rp]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        cancelRadioQueue();
        playingIdx = -1;
        mode = 'roleplay';
        render();
        const first = roleplayTurns[0];
        if (first?.npcAudio) {
          void audioService.play(first.npcAudio, 1);
        } else if (first?.npcHanzi) {
          speakChineseTts(first.npcHanzi, 0.95);
        }
      });
      shell.body.querySelector('[data-rd-finish]')?.addEventListener('click', () => {
        if (!transcriptUnlocked) return;
        cancelRadioQueue();
        playingIdx = -1;
        mode = 'done';
        render();
      });
      return;
    }

    if (mode === 'dictation') {
      disposeDictation?.();
      disposeDictation = null;
      const ex = effectiveDictations[dictationIdx];
      if (!ex) {
        mode = roleplayTurns.length > 0 ? 'roleplay' : 'done';
        render();
        return;
      }
      shell.setProgress(48 + Math.round(((dictationIdx + 1) / Math.max(1, effectiveDictations.length)) * 22));
      shell.body.innerHTML = `
        <section class="ac-question-stage" data-rd-dictation-stage="${escapeHtml(ex.id)}">
          ${renderRadioModeSwitcherHtml('dictation', { dictCount: effectiveDictations.length })}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span class="yw-room-pill is-sky">Chép chính tả 4 bước · Bài ${dictationIdx + 1}/${effectiveDictations.length}</span>
            <button type="button" class="btn btn-sm btn-soft" data-rd-back-radio>← Về Nghe hiểu 5 bước</button>
          </div>
          <h2 style="margin:0 0 8px;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(topicMeta?.title ?? `Chủ đề ${topicId}`)}</h2>
          <div data-rd-dictation-host></div>
        </section>
      `;
      shell.body.querySelector('[data-radio-mode-tab="comprehension"]')?.addEventListener('click', () => {
        disposeDictation?.();
        disposeDictation = null;
        mode = tracks.length > 0 ? 'radio' : 'done';
        render();
      });
      shell.body.querySelector('[data-rd-back-radio]')?.addEventListener('click', () => {
        disposeDictation?.();
        disposeDictation = null;
        mode = tracks.length > 0 ? 'radio' : 'done';
        render();
      });
      const host = shell.body.querySelector<HTMLElement>('[data-rd-dictation-host]');
      if (host) {
        const dictMeta = resolveDictationMeaningAndPinyin(ex, wordByHanzi);
        disposeDictation = mountListeningCycle4Step(host, {
          lang: 'zh',
          audio: ex.audio,
          audioSlow: ex.audioSlow,
          expectedTarget: ex.audioText ?? ex.tiles?.join('') ?? ex.answer,
          acceptedPinyinAnswer: ex.answer,
          tiles: ex.tiles,
          promptVi: ex.promptVi,
          readingOrPinyin: dictMeta.readingOrPinyin || undefined,
          meaningVi: dictMeta.meaningVi || undefined,
          ageBand,
          deafAssistMode: getAccessibilityPrefs().deafFriendlyMode,
          onComplete: (summary) => {
            if (summary.ok) dictationCorrect += 1;
            blindListenCount = Math.max(1, blindListenCount);
            if (dictationIdx + 1 < effectiveDictations.length) {
              dictationIdx += 1;
              render();
            } else {
              mode = roleplayTurns.length > 0 ? 'roleplay' : 'done';
              render();
            }
          },
        });
      }
      return;
    }

    // CHẾ ĐỘ NHẬP VAI THỰC CHIẾN (ROLEPLAY)
    const turn = roleplayTurns[rpIdx];
    shell.setProgress(52 + Math.round(((rpIdx + (rpAnswered ? 1 : 0)) / Math.max(1, roleplayTurns.length)) * 44));
    const shuffledOpts = shuffleWithSeed(turn.options, topicId * 31 + rpIdx * 13);

    shell.body.innerHTML = `
      <section class="ac-question-stage">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="yw-room-pill is-legendary">Nhập vai thực chiến · Lượt ${rpIdx + 1}/${roleplayTurns.length}</span>
          <button type="button" class="btn btn-sm ${showPinyin ? 'btn-comm' : 'btn-soft'}" data-rd-toggle-py>Pinyin: ${showPinyin ? 'Bật' : 'Tắt'}</button>
        </div>

        <div class="clay-card" style="padding:20px;margin-bottom:18px;">
          <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Nhân vật nói với bạn</div>
          ${showPinyin && turn.npcPinyin ? `<div class="pinyin" style="font-size:16px;">${colorizeTonePinyin(turn.npcPinyin)}</div>` : ''}
          <div class="hanzi" style="font-size:28px;margin:4px 0;">${escapeHtml(formatHanziForDisplay(turn.npcHanzi))}</div>
          <div style="font-size:14.5px;color:var(--ac-muted);margin-bottom:12px;">${escapeHtml(turn.npcVi)}</div>
          <button type="button" class="btn btn-sm btn-listen" data-rp-play>Nghe lại câu hỏi</button>
        </div>

        <div style="font-weight:800;font-size:17px;color:var(--ac-ink);margin-bottom:12px;">${escapeHtml(turn.promptVi)}</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${shuffledOpts
            .map(
              (o) => `
              <button type="button" class="yw-match-card ${rpAnswered && o.correct ? 'is-correct' : rpAnswered && rpAnswered.picked === o.hanzi && !rpAnswered.ok ? 'is-wrong' : ''}" data-rp-pick="${escapeHtml(o.hanzi)}" data-rp-ok="${o.correct ? '1' : '0'}" style="text-align:left;align-items:flex-start;padding:13px 16px;" ${rpAnswered ? 'disabled' : ''}>
                ${showPinyin && o.pinyin ? `<span class="pinyin" style="font-size:13.5px;">${colorizeTonePinyin(o.pinyin)}</span>` : ''}
                <span class="hanzi" style="font-size:21px;">${escapeHtml(formatHanziForDisplay(o.hanzi))}</span>
                <span style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(o.vi)}</span>
              </button>
            `,
            )
            .join('')}
        </div>

        ${
          rpAnswered
            ? `<div style="margin-top:16px;padding:14px 16px;border-radius:15px;background:${rpAnswered.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${rpAnswered.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">
                  ${rpAnswered.ok ? 'Đối đáp rất tự nhiên!' : `Câu đáp chuẩn: ${escapeHtml(formatHanziForDisplay(rpAnswered.expected))}`}
                </div>
                <button type="button" class="btn btn-sm btn-comm" data-rp-next>${rpIdx + 1 >= roleplayTurns.length ? 'Hoàn thành' : 'Lượt tiếp →'}</button>
              </div>`
            : ''
        }
      </section>
    `;

    shell.body.querySelector('[data-rd-toggle-py]')?.addEventListener('click', () => {
      showPinyin = !showPinyin;
      render();
    });
    shell.body.querySelector('[data-rp-play]')?.addEventListener('click', () => {
      if (turn.npcAudio) {
        void audioService.play(turn.npcAudio, 1);
      } else if (turn.npcHanzi) {
        speakChineseTts(turn.npcHanzi, 0.95);
      }
    });
    shell.body.querySelectorAll<HTMLElement>('[data-rp-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (rpAnswered) return;
        const ok = b.dataset.rpOk === '1';
        if (ok) {
          rpCorrect += 1;
          audioService.playSfx('ok');
          if (turn.replyAudio) {
            void audioService.play(turn.replyAudio, 1);
          } else if (turn.expectedHanzi) {
            speakChineseTts(turn.expectedHanzi, 0.95);
          }
        } else {
          audioService.playSfx('err');
          const rpWord = topicWords[rpIdx % Math.max(1, topicWords.length)];
          if (rpWord) {
            recordMistake({
              id: rpWord.id,
              hanzi: rpWord.hanzi,
              pinyin: rpWord.pinyin,
              meaningVi: rpWord.meaningVi,
              topicId,
              audio: rpWord.audio,
            });
          }
        }
        rpAnswered = { picked: b.dataset.rpPick ?? '', ok, expected: turn.expectedHanzi };
        render();
      });
    });
    shell.body.querySelector('[data-rp-next]')?.addEventListener('click', () => {
      if (rpIdx + 1 >= roleplayTurns.length) {
        mode = 'done';
        render();
        return;
      }
      rpIdx += 1;
      rpAnswered = null;
      render();
      const nextTurn = roleplayTurns[rpIdx];
      if (nextTurn?.npcAudio) {
        void audioService.play(nextTurn.npcAudio, 1);
      } else if (nextTurn?.npcHanzi) {
        speakChineseTts(nextTurn.npcHanzi, 0.95);
      }
    });
  };

  const unsubOsInterrupt = audioService.onOsInterrupted(() => {
    if (disposed || mode !== 'radio' || playingIdx < 0) return;
    cancelRadioQueue();
    pausedAtIdx = playingIdx;
    playingIdx = -1;
    render();
  });

  render();
  return () => {
    disposed = true;
    closeSentenceToneBreakdownModal();
    disposeDictation?.();
    disposeDictation = null;
    unsubOsInterrupt();
    playingIdx = -1;
    cancelRadioQueue();
  };
}
