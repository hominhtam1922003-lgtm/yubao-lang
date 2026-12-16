import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderAppShell, renderFocusShell } from '../components/AppShell';
import { renderMediaHubNavHtml } from '../components/HubNav';
import {
  closeKaraokeListeningRoom,
  openKaraokeListeningRoom,
  renderListeningRoomBannerHtml,
} from '../components/KaraokeListeningRoom';
import { openQuickLookupSheet } from '../components/QuickLookupSheet';
import { buildZhStageListeningPlaylist, type ListeningMode } from '../services/listeningRoomService';
import {
  closeSentenceToneBreakdownModal,
  openSentenceToneBreakdownModal,
} from '../components/SentenceToneBreakdown';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { getStageUnlockStatus } from '../services/stageUnlockPolicy';
import { evaluateTextAgeGate, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import {
  currentTrack,
  loadCurriculum,
  loadStageReadings,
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
import {
  extractZhPreTeachKeywords,
  ZH_READING_GLOSSARY,
} from '../services/readingCoverage';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds, getMasteredHanziList, getXpBoostMultiplier, markDuoNodeCompleted, recordMistake } from '../services/mistakeBank';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getGems,
  recordStudyActivity,
} from '../services/srsEngine';
import { safeSessionGetItem, safeSessionSetItem } from '../services/storageGuard';
import type { ReadingItem, ReadingQuestion, WordItem } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

const STORY_COMMON_GLOSS_VI: Record<string, string> = {
  玉宝: 'Ngọc Bảo (tên nhân vật)',
  小玲: 'Tiểu Linh (tên nhân vật)',
  王美: 'Vương Mỹ (tên nhân vật)',
  小明: 'Tiểu Minh (tên nhân vật)',
  小美: 'Tiểu Mỹ (tên nhân vật)',
  小丽: 'Tiểu Lệ (tên nhân vật)',
  小安: 'Tiểu An (tên nhân vật)',
  小王: 'Tiểu Vương (tên nhân vật)',
  李明: 'Lý Minh (tên nhân vật)',
  张伟: 'Trương Vĩ (tên nhân vật)',
  王老师: 'Thầy / Cô Vương',
  一个: 'một cái / một người',
  这个: 'cái này / này',
  那个: 'cái kia / kia',
  很多: 'rất nhiều',
  每天: 'mỗi ngày',
  天天: 'ngày nào cũng',
  看书: 'đọc sách',
  房租: 'tiền thuê nhà',
  新房: 'nhà mới',
  旅行: 'du lịch',
  都会: 'đều biết / đều sẽ',
  建议: 'đề xuất / góp ý',
  学会: 'học được / biết làm',
  个人: 'cá nhân / một mình',
  共同: 'cùng chung',
  出名: 'nổi tiếng',
  打篮球: 'chơi bóng rổ',
  第一: 'thứ nhất / đầu tiên',
  小河: 'con sông nhỏ',
  开门: 'mở cửa',
  门外: 'ngoài cửa',
  学到: 'học được',
  看一看: 'xem thử một chút',
  分工: 'phân công',
  合作: 'hợp tác',
  交流: 'giao lưu / trao đổi',
  桥梁: 'cầu nối',
  活动: 'hoạt động',
  体育: 'thể dục / thể thao',
  体育场: 'sân vận động',
};

type StoryStep =
  | { kind: 'para'; idx: number }
  | { kind: 'question'; q: ReadingQuestion }
  | { kind: 'match'; pairs: { id: string; hanzi: string; pinyin: string; vi: string; audio?: string }[] };

export async function renderStoriesScreen(root: HTMLElement, topicId?: number): Promise<() => void> {
  const [curriculum, progress, settings, track] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    currentTrack(),
  ]);

  const ageBand = resolveEffectiveAgeBand(settings);

  if (!topicId) {
    // THƯ VIỆN TRUYỆN TƯƠNG TÁC (lọc theo nhóm tuổi — B1)
    const loadErrors: ContentLoadFailure[] = [];
    const [r1, r2, r3, r4, w1, w2, w3, w4] = await Promise.all([
      withContentFallback('StoriesScreen:lib', 'stage-1/readings.json', loadStageReadings(1), [] as ReadingItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-2/readings.json', loadStageReadings(2), [] as ReadingItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-3/readings.json', loadStageReadings(3), [] as ReadingItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-4/readings.json', loadStageReadings(4), [] as ReadingItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], loadErrors),
      withContentFallback('StoriesScreen:lib', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], loadErrors),
    ]);
    const byStage = [r1, r2, r3, r4];
    const doneNodes = new Set(getDuoCompletedNodeKeys());
    const completedTopicIds = new Set<number>(getDuoCompletedUnitIds());
    for (const k of doneNodes) {
      // GỐC 1: Chỉ tính bài học chính (:l1..:lN / :legendary), KHÔNG lấy :story/:radio tránh truyện 25 làm bật Radio 25
      const m = k.match(/:t(\d+):(?:l\d+|legendary)$/);
      if (m) completedTopicIds.add(Number(m[1]));
    }
    const knownWordsZh = [...w1, ...w2, ...w3, ...w4]
      .filter((w) => typeof w.topicId === 'number' && completedTopicIds.has(w.topicId))
      .map((w) => w.hanzi);
    const knownZhTokens = buildKnownTokenSet('zh', knownWordsZh);
    const isReadingAllowedForBand = (r: ReadingItem, stageId: number): boolean => {
      if (ageBand === 'adult') return true;
      if (ageBand === '4-6' && stageId !== 1) return false;
      if (r.isStoryChapter) {
        if (ageBand === '4-6') return false;
        const fullText = `${r.title} ${r.paragraphs.map((p) => `${p.hanzi} ${p.vi}`).join(' ')}`;
        return !evaluateTextAgeGate(fullText, ageBand);
      }
      if (!isUnitAllowedForAgeBand('zh', stageId, r.topicId, ageBand)) return false;
      const fullText = `${r.title} ${r.paragraphs.map((p) => `${p.hanzi} ${p.vi}`).join(' ')}`;
      return !evaluateTextAgeGate(fullText, ageBand);
    };
    const filteredByStage = byStage.map((arr, idx) => arr.filter((r) => isReadingAllowedForBand(r, idx + 1)));
    const allowedStages = curriculum.stages.filter((st) => (filteredByStage[st.id - 1]?.length ?? 0) > 0);
    const lv = settings.startingLevel ?? 1;
    const savedLibStage = Number(safeSessionGetItem('yubao-lib-stage-zh-stories') ?? 0) || 0;
    let activeStage =
      ageBand === '4-6'
        ? 1
        : savedLibStage >= 1 && savedLibStage <= 4
          ? savedLibStage
          : lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : 1;
    if (!allowedStages.some((st) => st.id === activeStage)) {
      activeStage = allowedStages[0]?.id ?? 1;
    }

    const body = renderAppShell({
      root,
      progress,
      settings,
    });

    const topicTitleMap = new Map<number, string>();
    for (const st of curriculum.stages) {
      for (const t of st.topics ?? []) {
        topicTitleMap.set(t.id, t.title);
      }
    }

    const stageUnlock = getStageUnlockStatus('zh', settings, progress);
    const renderLib = () => {
      const rawList = filteredByStage[activeStage - 1] ?? [];
      const evalMap = new Map<string, ExtensiveListeningEval>();
      for (const r of rawList) {
        evalMap.set(
          r.id,
          evaluateExtensiveListeningCoverage({
            lang: 'zh',
            texts: r.paragraphs.map((p) => p.hanzi),
            knownTokens: knownZhTokens,
            topicCompleted: completedTopicIds.has(r.topicId),
            prereqTopicId: r.topicId,
          }),
        );
      }
      // Lỗi 110: Giữ nguyên thứ tự chủ đề tăng dần (1, 2, 3...) không để bộ xếp đọc rộng làm nhảy số chủ đề
      const list = [...rawList].sort((a, b) => a.topicId - b.topicId);
      const activeStageMeta = allowedStages.find((st) => st.id === activeStage) ?? allowedStages[0];
      const stagePlaylist = buildZhStageListeningPlaylist({
        stage: activeStage,
        stageTitle: activeStageMeta?.title ?? `Chặng ${activeStage}`,
        readings: list,
        topicTitles: topicTitleMap,
        ageBand,
      });
      body.innerHTML = `
        ${renderMediaHubNavHtml('zh', 'stories', { hideSongs: resolveEffectiveAgeBand(settings) === '4-6' })}
        ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải nội dung truyện tương tác')}
        ${renderListeningRoomBannerHtml({ playlist: stagePlaylist })}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          ${allowedStages
            .map(
              (st) => `
              <button type="button" class="btn btn-sm ${st.id === activeStage ? 'btn-comm' : 'btn-soft'}" data-st-stage="${st.id}">
                Cấp ${st.id}: ${escapeHtml(st.title)} (${filteredByStage[st.id - 1]?.length ?? 0} truyện)
              </button>
            `,
            )
            .join('')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:12px;">
          ${list.length === 0
            ? `<div class="clay-card" data-lib-empty-stage style="grid-column:1/-1;padding:24px;text-align:center;">
                 <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Chặng này chưa có truyện phù hợp độ tuổi của hồ sơ</div>
                 <a href="#/path" class="btn btn-sm btn-comm">Về Lộ trình học</a>
               </div>`
            : list
            .map((r, idx) => {
              const isDone = doneNodes.has(`${track}:t${r.topicId}:story`);
              const isPureCjkTitle =
                /[\u4e00-\u9fff]/.test(r.title) &&
                !/[a-zA-Zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/.test(r.title);
              const fallbackTopicVi = topicTitleMap.get(r.topicId);
              const primaryTitle = isPureCjkTitle && fallbackTopicVi ? fallbackTopicVi : r.title;
              const subCjk = isPureCjkTitle && fallbackTopicVi ? r.title : '';
              const storyChipLabel = r.isStoryChapter
                ? `Chương ${r.chapterNumber ?? activeStage}`
                : r.topicId >= 100
                  ? `Truyện ${idx + 1}`
                  : `Chủ đề ${r.topicId}`;
              const cardStageUnlocked = r.topicId >= 100 || stageUnlock.isStageUnlocked(activeStage as 1 | 2 | 3 | 4);
              return `
                <article class="clay-card" style="padding:16px;display:flex;flex-direction:column;gap:8px;${cardStageUnlocked ? '' : 'opacity:0.86;'}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <span class="chip" style="font-size:11.5px;">
                      ${storyChipLabel}
                    </span>
                    ${!cardStageUnlocked ? `<span class="chip" data-st-stage-locked="${activeStage}" style="font-size:11px;background:var(--ac-bg-soft);color:var(--ac-muted);">${UI_STROKE_ICONS.lock} Chặng ${activeStage} đang khoá</span>` : isDone ? `<span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Đã đọc</span>` : ''}
                  </div>
                  <h3 style="margin:0;font-size:16.5px;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(primaryTitle))}</h3>
                  ${subCjk ? `<div class="hanzi" style="font-size:14px;color:var(--ac-brand-deep);font-weight:600;margin-top:-4px;">${escapeHtml(formatHanziForDisplay(subCjk))}</div>` : ''}
                  ${renderExtensiveBadgeHtml(evalMap.get(r.id)!)}
                  <div style="font-size:13px;color:var(--ac-muted);">
                    ${r.paragraphs.length} đoạn thoại · ${r.questions.length} câu hỏi xen giữa · ${evalMap.get(r.id)!.knownCoveragePct}% từ đã học
                  </div>
                  ${
                    cardStageUnlocked
                      ? `<a href="#/stories/${r.topicId}" class="btn btn-sm btn-comm" style="margin-top:auto;">Mở truyện →</a>`
                      : `<a href="#/stories/${r.topicId}" class="btn btn-sm btn-soft" data-st-open-locked="${activeStage}" style="margin-top:auto;">${UI_STROKE_ICONS.lock} Chặng ${activeStage} đang khoá</a>`
                  }
                </article>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLElement>('[data-st-stage]').forEach((b) => {
        b.addEventListener('click', () => {
          activeStage = Number(b.dataset.stStage) || 1;
          safeSessionSetItem('yubao-lib-stage-zh-stories', String(activeStage));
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

  // TRÌNH PHÁT TRUYỆN TƯƠNG TÁC TỪNG DÒNG (DUOLINGO STORIES)
  const stage = resolveStageForTopic(topicId);
  // Wave 19: Ghi nhớ đúng Cấp của truyện vừa mở để thoát về thư viện luôn đúng Cấp (vd Chủ đề 3 -> Cấp 1)
  if (stage >= 1 && stage <= 4) {
    safeSessionSetItem('yubao-lib-stage-zh-stories', String(stage));
  }
  if (topicId < 100 && !isUnitAllowedForAgeBand('zh', stage, topicId, ageBand)) {
    const blockedShell = renderFocusShell({ root, progressPct: 0, accentVar: '#DB2777', backHref: '#/stories', preferExplicitBackHref: true });
    blockedShell.body.innerHTML = `
      <section class="clay-card" data-age-blocked-story="1" style="padding:32px 26px;text-align:center;max-width:560px;margin:16px auto 0;">
        <div style="margin-bottom:12px;"><span class="yw-room-pill">Nội dung theo nhóm tuổi</span></div>
        <h1 style="margin:0 0 8px;font-size:22px;color:var(--ac-ink);">Truyện này dành cho nhóm tuổi lớn hơn</h1>
        <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">Hãy chọn truyện phù hợp độ tuổi trong thư viện nhé!</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/stories" class="btn btn-comm">Về thư viện truyện</a>
          <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
        </div>
      </section>
    `;
    return () => audioService.stop();
  }
  const storyLoadErrors: ContentLoadFailure[] = [];
  const [readings, w1All, w2All, w3All, w4All] = await Promise.all([
    withContentFallback('StoriesScreen:topic', `stage-${stage}/readings.json`, loadStageReadings(stage), [] as ReadingItem[], storyLoadErrors),
    withContentFallback('StoriesScreen:topic', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], storyLoadErrors),
    withContentFallback('StoriesScreen:topic', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], storyLoadErrors),
    withContentFallback('StoriesScreen:topic', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], storyLoadErrors),
    withContentFallback('StoriesScreen:topic', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], storyLoadErrors),
  ]);
  const allStageLists = [w1All, w2All, w3All, w4All];
  const stageWords = allStageLists[stage - 1] ?? w1All;
  const topicWords = filterZhWordsForAgeBand(stageWords.filter((w) => w.topicId === topicId), ageBand);
  const reading = readings.find((r) => r.topicId === topicId) ?? readings[0];
  if (!reading) {
    const isErr = storyLoadErrors.length > 0;
    root.innerHTML = isErr
      ? `<div style="padding:32px 20px;max-width:560px;margin:16px auto;">${renderContentLoadErrorBanner(storyLoadErrors, 'Lỗi tải nội dung truyện')}<div style="text-align:center;"><a href="#/stories" class="btn btn-comm">Về thư viện truyện</a></div></div>`
      : `<div style="padding:40px;text-align:center;"><h2>Chưa có truyện cho chủ đề này</h2><a href="#/stories" class="btn btn-comm">Về thư viện truyện</a></div>`;
    return () => {};
  }

  // Nạp toàn bộ từ 4 chặng (ưu tiên chặng hiện tại) để tra nghĩa chuẩn cho mọi từ như 体育场 (Chặng 2) trong truyện Chặng 4!
  const wordByHanzi = new Map<string, WordItem>();
  const wordById = new Map<string, WordItem>();
  for (const w of stageWords) {
    wordByHanzi.set(w.hanzi, w);
    wordById.set(w.id, w);
  }
  for (const list of allStageLists) {
    for (const w of list) {
      if (!wordByHanzi.has(w.hanzi)) wordByHanzi.set(w.hanzi, w);
      if (!wordById.has(w.id)) wordById.set(w.id, w);
    }
  }

  // Xây chuỗi nhịp truyện: mở tuần tự hết các đoạn thoại trước, rồi mới tới câu hỏi hiểu ý & vòng ghép cặp
  // (tránh tuyệt đối lỗi hỏi về nội dung của đoạn n+1 khi người học mới đọc tới đoạn n!)
  const steps: StoryStep[] = [];
  reading.paragraphs.forEach((_, pIdx) => {
    steps.push({ kind: 'para', idx: pIdx });
  });
  for (const q of reading.questions) {
    steps.push({ kind: 'question', q });
  }

  const storyWords: WordItem[] = [];
  const seenStoryVi = new Set<string>();
  const tryPushStoryWord = (w?: WordItem) => {
    if (!w) return;
    const vk = w.meaningVi.trim().toLowerCase();
    if (storyWords.some((x) => x.id === w.id) || seenStoryVi.has(vk)) return;
    seenStoryVi.add(vk);
    storyWords.push(w);
  };
  for (const wid of reading.newWords ?? []) {
    tryPushStoryWord(wordById.get(wid) ?? wordByHanzi.get(wid));
  }
  if (storyWords.length < 4) {
    for (const p of reading.paragraphs) {
      for (const tok of p.tokens ?? []) {
        tryPushStoryWord(wordByHanzi.get(tok.w));
        if (storyWords.length >= 4) break;
      }
      if (storyWords.length >= 4) break;
    }
  }
  if (storyWords.length >= 3) {
    steps.push({
      kind: 'match',
      pairs: storyWords.slice(0, 4).map((w) => ({
        id: w.id,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        vi: w.meaningVi,
        audio: w.audio,
      })),
    });
  }

  // Wave 15 (#10 & #15): Nút Back của Truyện luôn về thư viện Truyện; thanh tiến độ bắt đầu ở 0%
  const shell = renderFocusShell({
    root,
    progressPct: 0,
    accentVar: '#DB2777',
    backHref: '#/stories',
    preferExplicitBackHref: true,
  });

  let revealedStep = 0; // Chỉ số bước hiện tại đang mở
  let showPinyin = stage <= 2 && settings.pinyinMode !== 'off';
  let showVi = false;
  let peekWord: { w: string; py: string; vi: string; audio?: string; saved?: boolean; canSave?: boolean } | null = null;
  const qAnswered = new Map<string, { picked: number; ok: boolean }>();
  let mpLeft: { id: string; hanzi: string; pinyin: string; audio?: string }[] = [];
  let mpRight: { id: string; vi: string }[] = [];
  let mpSelL: string | null = null;
  let mpSelR: string | null = null;
  let mpWrong: { l: string; r: string } | null = null;
  let mpWrongTimer: ReturnType<typeof setTimeout> | null = null;
  let mpWrongFeedback = '';
  let mpMatched = new Set<string>();
  let done = false;
  let recorded = false;
  let coinsDelta = 0;
  let actualXpDelta = 40;
  let xpCapped = false;
  let disposed = false;
  let storyAudioToken = 0;

  const cancelStoryAudio = () => {
    storyAudioToken += 1;
    stopLangSpeech();
    audioService.stop();
  };

  const matchStep = steps.find((s): s is Extract<StoryStep, { kind: 'match' }> => s.kind === 'match');
  if (matchStep) {
    mpLeft = shuffleWithSeed(matchStep.pairs, topicId * 17 + 3);
    mpRight = shuffleWithSeed(matchStep.pairs.map((p) => ({ id: p.id, vi: p.vi })), topicId * 29 + 5);
  }

  const playParaAudio = (idx: number, rate = 1) => {
    if (disposed) return;
    cancelStoryAudio();
    const token = storyAudioToken;
    const src = reading.paragraphs[idx]?.audio ?? reading.audioSentences?.[idx];
    const text = reading.paragraphs[idx]?.hanzi;
    if (src) {
      void audioService.play(src, rate, undefined, false).then((ok) => {
        if (disposed || token !== storyAudioToken || ok) return;
        const reason = audioService.getLastFailureReason();
        // B3: Không rơi sang Web Speech TTS khi trình duyệt chặn tự phát hoặc đã bấm câu mới (tránh cụt + chồng tiếng!)
        if (reason === 'superseded' || reason === 'autoplay-blocked') return;
        if (text) speakChineseTts(text, rate);
      });
      return;
    }
    if (text) speakChineseTts(text, rate);
  };

  const render = () => {
    const pct = done
      ? 100
      : revealedStep === 0 && qAnswered.size === 0
        ? 0
        : Math.min(96, Math.round(((revealedStep + qAnswered.size) / Math.max(1, steps.length)) * 100));
    shell.setProgress(pct);

    if (done) {
      if (!recorded) {
        recorded = true;
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
        markDuoNodeCompleted(`${track}:t${topicId}:story`);
        recordDailyQuestProgress({ lessons: 1 });
        void (async () => {
          const before = await ensureProgress();
          const boostMult = getXpBoostMultiplier();
          const after = await recordStudyActivity({
            xpEarned: 40 * boostMult,
            completedLessonId: reading.id,
            source: 'story',
            activityKey: `story:zh:${reading.id}`,
          });
          // Cụm I (53): Nạp tối đa 6 từ khóa chủ đề vào kho FSRS khi hoàn thành Truyện
          for (const w of topicWords.slice(0, 6)) {
            await addCardToSrs({
              itemId: w.id,
              facet: 'vocab',
              hanzi: w.hanzi,
              pinyin: w.pinyin,
              meaningVi: w.meaningVi,
              audio: w.audio,
              tags: [`topic-${topicId}`, 'story'],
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
          <div style="margin-bottom:12px;"><span class="yw-room-pill">Hoàn thành Truyện tương tác</span></div>
          <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(reading.title))}</h1>
          <p style="color:var(--ac-muted);margin:0 0 20px;font-size:14.5px;">+${actualXpDelta} XP Đọc hiểu${xpCapped ? ' (đã chạm trần XP hôm nay)' : ''} ${coinsDelta > 0 ? `· +${coinsDelta} Ngọc` : ''} ${reading.cliffhangerVi ? `· ${escapeHtml(reading.cliffhangerVi)}` : ''}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <a href="#/radio/${topicId}" class="btn btn-comm">${topicId < 100 ? `Sang Đài Radio Chủ đề ${topicId} →` : 'Sang Đài Radio cùng bài →'}</a>
            <a href="#/stories" class="btn btn-soft">Đọc truyện khác</a>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      return;
    }

    const activeStep = steps[revealedStep];
    const canAdvance =
      activeStep.kind === 'para' ||
      (activeStep.kind === 'question' && qAnswered.has(activeStep.q.id)) ||
      (activeStep.kind === 'match' && mpMatched.size >= activeStep.pairs.length);

    const visibleSteps = steps.slice(0, revealedStep + 1);

    shell.body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm ${showPinyin ? 'btn-comm' : 'btn-soft'}" data-st-py>Pinyin: ${showPinyin ? 'Bật' : 'Tắt'}</button>
          <button type="button" class="btn btn-sm ${showVi ? 'btn-listen' : 'btn-soft'}" data-st-vi>Dịch Việt: ${showVi ? 'Hiện' : 'Ẩn'}</button>
          <button type="button" class="btn btn-sm btn-soft" data-st-karaoke>Nghe Karaoke</button>
        </div>
      </div>

      ${(() => {
        const STORY_CAST_NAMES: ReadonlyArray<{ hanzi: string; pinyin: string; vi: string }> = [
          { hanzi: '玉宝', pinyin: 'Yùbǎo', vi: 'Ngọc Bảo' },
          { hanzi: '小玲', pinyin: 'Xiǎolíng', vi: 'Tiểu Linh' },
          { hanzi: '王美', pinyin: 'Wáng Měi', vi: 'Vương Mỹ' },
          { hanzi: '小明', pinyin: 'Xiǎomíng', vi: 'Tiểu Minh' },
          { hanzi: '小美', pinyin: 'Xiǎoměi', vi: 'Tiểu Mỹ' },
          { hanzi: '小丽', pinyin: 'Xiǎolì', vi: 'Tiểu Lệ' },
          { hanzi: '小安', pinyin: 'Xiǎoān', vi: 'Tiểu An' },
          { hanzi: '小王', pinyin: 'Xiǎowáng', vi: 'Tiểu Vương' },
          { hanzi: '李明', pinyin: 'Lǐ Míng', vi: 'Lý Minh' },
          { hanzi: '张伟', pinyin: 'Zhāng Wěi', vi: 'Trương Vĩ' },
          { hanzi: '王老师', pinyin: 'Wáng lǎoshī', vi: 'Thầy/Cô Vương' },
        ];
        const fullText = `${reading.title} ${reading.paragraphs.map((p) => p.tokens.map((t) => t.w).join('')).join(' ')}`;
        const castPresent = STORY_CAST_NAMES.filter((c) => fullText.includes(c.hanzi));
        if (castPresent.length === 0) return '';
        return `<div class="clay-card" data-st-cast style="margin-bottom:12px;padding:11px 14px;background:var(--ac-bg-soft);">
          <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);margin-bottom:6px;text-transform:uppercase;">Nhân vật trong truyện (Tên riêng — chạm để nghe tên)</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${castPresent
              .map(
                (c) =>
                  `<button type="button" class="chip" data-st-tok="${escapeHtml(c.hanzi)}" data-st-tok-py="${escapeHtml(c.pinyin)}" style="cursor:pointer;font-size:12.5px;border:1px solid var(--ac-border);background:var(--ac-surface);"><strong class="hanzi">${escapeHtml(formatHanziForDisplay(c.hanzi))}</strong>${showPinyin ? ` <span class="pinyin" style="font-size:11.5px;">${colorizeTonePinyin(c.pinyin)}</span>` : ''} · ${escapeHtml(c.vi)}</button>`,
              )
              .join('')}
          </div>
        </div>`;
      })()}

      ${(() => {
        const preTeach = extractZhPreTeachKeywords(reading, wordByHanzi, 5);
        if (preTeach.length === 0) return '';
        return `<div class="clay-card" data-st-preteach style="margin-bottom:14px;padding:12px 14px;background:var(--ac-bg-soft);">
          <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;text-transform:uppercase;">Từ khoá mới trong bài (xem trước · chạm từ để nghe)</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${preTeach
              .map(
                (kw) =>
                  `<button type="button" class="chip" data-st-tok="${escapeHtml(kw.term)}" data-st-tok-py="${escapeHtml(kw.phonetic)}" style="cursor:pointer;font-size:12.5px;border:1px solid var(--ac-border);background:var(--ac-surface);"><strong class="hanzi">${escapeHtml(formatHanziForDisplay(kw.term))}</strong>${showPinyin && kw.phonetic ? ` <span class="pinyin" style="font-size:11.5px;">${colorizeTonePinyin(kw.phonetic)}</span>` : ''} · ${escapeHtml(kw.vi)}</button>`,
              )
              .join('')}
          </div>
        </div>`;
      })()}

      ${
        peekWord
          ? `<div class="ac-peek-popover" style="margin-bottom:14px;">
              <div>
                <span class="hanzi" style="font-size:23px;">${escapeHtml(formatHanziForDisplay(peekWord.w))}</span>
                ${showPinyin && peekWord.py ? `<span class="pinyin" style="font-size:15px;margin:0 8px;">${colorizeTonePinyin(peekWord.py)}</span>` : ''}
                <strong style="font-size:14.5px;color:var(--ac-ink);">= ${escapeHtml(peekWord.vi)}</strong>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${peekWord.audio ? `<button type="button" class="btn btn-sm btn-listen" data-st-peek-audio>Nghe</button>` : ''}
                <button type="button" class="btn btn-sm btn-soft" data-st-peek-detail>Hán–Việt &amp; Chi tiết</button>
                ${
                  peekWord.canSave
                    ? `<button type="button" class="btn btn-sm btn-comm" data-st-peek-save ${peekWord.saved ? 'disabled' : ''}>${peekWord.saved ? 'Đã lưu ôn' : '+ Lưu ôn tập'}</button>`
                    : ''
                }
              </div>
            </div>`
          : ''
      }

      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:18px;">
        ${visibleSteps
          .map((st) => {
            if (st.kind === 'para') {
              const p = reading.paragraphs[st.idx];
              const isEven = st.idx % 2 === 0;
              return `
                <article class="clay-card" style="padding:18px 20px;display:flex;flex-direction:column;gap:8px;${isEven ? '' : 'background:var(--ac-surface-soft);'}">
                  <div style="flex:1;">
                    <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap;">
                      <span class="chip" style="font-size:11.5px;">Đoạn ${st.idx + 1}/${reading.paragraphs.length}</span>
                      <button type="button" class="btn btn-sm btn-listen" data-st-play="${st.idx}">Nghe đoạn</button>
                      <button type="button" class="btn btn-sm btn-soft" data-st-play-slow="${st.idx}">Chậm</button>
                      <button type="button" class="btn btn-sm btn-soft" data-st-tone-breakdown="${st.idx}">Bóc thanh câu này</button>
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px 4px;line-height:1.5;margin-bottom:6px;">
                      ${(p.tokens ?? [])
                        .map((tk) => {
                          const isHan = /[\u4e00-\u9fff]/.test(tk.w);
                          if (!isHan) return `<span style="font-size:20px;align-self:flex-end;">${escapeHtml(tk.w)}</span>`;
                          return `
                            <button type="button" tabindex="-1" data-st-tok="${escapeHtml(tk.w)}" data-st-tok-py="${escapeHtml(tk.pinyin)}" style="border:none;background:${tk.isNew ? 'var(--ac-gold-soft)' : 'transparent'};border-bottom:2px dotted var(--ac-border-strong);border-radius:8px;padding:2px 4px;cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;">
                              ${showPinyin && tk.pinyin ? `<span class="pinyin" style="font-size:11.5px;font-weight:800;">${colorizeTonePinyin(tk.pinyin)}</span>` : ''}
                              <span class="hanzi" style="font-size:22px;font-weight:800;">${escapeHtml(formatHanziForDisplay(tk.w))}</span>
                            </button>
                          `;
                        })
                        .join('')}
                    </div>
                    ${showVi ? `<div style="font-size:13.5px;color:var(--ac-muted);margin-top:4px;">${escapeHtml(p.vi)}</div>` : ''}
                  </div>
                </article>
              `;
            }
            if (st.kind === 'question') {
              const ans = qAnswered.get(st.q.id);
              const qSeed =
                topicId * 53 +
                Array.from(st.q.id).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
              const shuffledOpts = shuffleWithSeed(
                st.q.options.map((opt, origIdx) => ({ opt, origIdx })),
                Math.abs(qSeed),
              );
              return `
                <article class="clay-card" style="padding:18px 20px;border-color:var(--ac-gold);">
                  <div class="yw-room-pill" style="background:var(--ac-gold-soft);color:var(--ac-gold-deep);border-color:rgba(245,158,11,0.35);margin-bottom:8px;">Câu hỏi hiểu truyện</div>
                  <div style="font-weight:800;font-size:16.5px;margin-bottom:12px;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(st.q.q))}</div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
                    ${shuffledOpts
                      .map(({ opt, origIdx }) => {
                        const hasHanziOpt = /[\u4e00-\u9fff]/.test(opt);
                        const masteredCharSet = new Set(getMasteredHanziList());
                        const hasUnmastered =
                          hasHanziOpt &&
                          Array.from(opt)
                            .filter((c) => /[\u4e00-\u9fff]/.test(c))
                            .some((c) => !masteredCharSet.has(c));
                        const optPy = hasHanziOpt && showPinyin ? pinyinForHanzi(opt.trim()) : '';
                        const optWord = hasHanziOpt ? wordByHanzi.get(opt.trim()) : undefined;
                        const optVi =
                          hasUnmastered
                            ? optWord?.meaningVi || STORY_COMMON_GLOSS_VI[opt.trim()] || ZH_READING_GLOSSARY[opt.trim()]?.vi || ''
                            : '';
                        return `
                        <button type="button" class="yw-match-card ${ans && origIdx === st.q.answer ? 'is-correct' : ans && ans.picked === origIdx && !ans.ok ? 'is-wrong' : ''}" data-st-q="${escapeHtml(st.q.id)}" data-st-opt="${origIdx}" ${ans ? 'disabled' : ''}>
                          ${optPy ? `<span class="pinyin" style="font-size:12px;">${colorizeTonePinyin(optPy)}</span>` : ''}
                          <span class="${hasHanziOpt ? 'hanzi' : ''}" style="font-size:${hasHanziOpt ? '17px' : '15px'};">${escapeHtml(formatHanziForDisplay(opt))}</span>
                          ${optVi ? `<span style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(optVi)}</span>` : ''}
                        </button>
                      `;
                      })
                      .join('')}
                  </div>
                  ${ans ? `<div style="margin-top:10px;font-size:13.5px;font-weight:700;color:${ans.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">${ans.ok ? 'Chuẩn xác!' : 'Giải thích:'} ${escapeHtml(formatHanziForDisplay(st.q.explainVi))}</div>` : ''}
                </article>
              `;
            }
            // Final Vocab Match
            return `
              <article class="clay-card" style="padding:18px 20px;border-color:var(--ac-brand);">
                <div class="yw-room-pill" style="margin-bottom:8px;">Chốt truyện · Ghép cặp từ mới</div>
                <div style="font-weight:700;font-size:15px;margin-bottom:10px;color:var(--ac-ink);">Ghép lại các từ vừa gặp trong truyện:</div>
                <div class="yw-match-grid">
                  <div class="yw-match-col">
                    ${mpLeft
                      .map(
                        (it) => `
                        <button type="button" class="yw-match-card ${mpMatched.has(it.id) ? 'is-matched' : mpWrong?.l === it.id ? 'is-wrong' : mpSelL === it.id ? 'is-selected' : ''}" data-st-mpl="${escapeHtml(it.id)}" ${mpMatched.has(it.id) ? 'disabled' : ''}>
                          ${showPinyin ? `<span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(it.pinyin)}</span>` : ''}
                          <span class="hanzi" style="font-size:22px;">${escapeHtml(formatHanziForDisplay(it.hanzi))}</span>
                        </button>
                      `,
                      )
                      .join('')}
                  </div>
                  <div class="yw-match-col">
                    ${mpRight
                      .map(
                        (it) => `
                        <button type="button" class="yw-match-card ${mpMatched.has(it.id) ? 'is-matched' : mpWrong?.r === it.id ? 'is-wrong' : mpSelR === it.id ? 'is-selected' : ''}" data-st-mpr="${escapeHtml(it.id)}" ${mpMatched.has(it.id) ? 'disabled' : ''}>
                          <span style="font-size:15px;">${escapeHtml(it.vi)}</span>
                        </button>
                      `,
                      )
                      .join('')}
                  </div>
                </div>
                ${mpWrongFeedback ? `<div data-mp-wrong-feedback role="alert" style="margin-top:10px;padding:8px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;text-align:center;">${escapeHtml(mpWrongFeedback)}</div>` : ''}
              </article>
            `;
          })
          .join('')}
      </div>

      <div style="display:flex;justify-content:center;padding-bottom:24px;">
        <button type="button" class="btn btn-comm" style="min-width:220px;font-size:16px;" data-st-continue ${canAdvance ? '' : 'disabled'}>
          ${revealedStep + 1 >= steps.length ? 'Hoàn thành truyện' : 'Tiếp tục diễn biến →'}
        </button>
      </div>
    `;

    shell.body.querySelector('[data-st-py]')?.addEventListener('click', () => {
      showPinyin = !showPinyin;
      render();
    });
    shell.body.querySelector('[data-st-vi]')?.addEventListener('click', () => {
      showVi = !showVi;
      render();
    });
    shell.body.querySelectorAll<HTMLElement>('[data-st-play]').forEach((b) => {
      b.addEventListener('click', () => playParaAudio(Number(b.dataset.stPlay), 1));
    });
    shell.body.querySelectorAll<HTMLElement>('[data-st-play-slow]').forEach((b) => {
      b.addEventListener('click', () => playParaAudio(Number(b.dataset.stPlaySlow), 0.72));
    });
    shell.body.querySelectorAll<HTMLElement>('[data-st-tone-breakdown]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.stToneBreakdown);
        const para = reading.paragraphs[idx];
        if (!para) return;
        const hz = (para.tokens ?? []).map((t) => t.w).join('');
        const py = (para.tokens ?? []).map((t) => t.pinyin).filter(Boolean).join(' ');
        openSentenceToneBreakdownModal({
          hanzi: hz,
          pinyin: py,
          vi: para.vi,
          audio: para.audio,
        });
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-st-tok]').forEach((b) => {
      b.addEventListener('click', () => {
        const w = (b.dataset.stTok ?? '').trim();
        const found = wordByHanzi.get(w);
        const gl = ZH_READING_GLOSSARY[w];
        const charBreakdown =
          !found && !gl && !STORY_COMMON_GLOSS_VI[w] && w.length > 1
            ? Array.from(w)
                .map((ch) => {
                  const g = wordByHanzi.get(ch)?.meaningVi || ZH_READING_GLOSSARY[ch]?.vi || STORY_COMMON_GLOSS_VI[ch];
                  return g ? `${ch} (${g})` : '';
                })
                .filter(Boolean)
                .join(' + ')
            : '';
        const realVi = found?.meaningVi || gl?.vi || STORY_COMMON_GLOSS_VI[w] || charBreakdown || '';
        peekWord = {
          w,
          py: found?.pinyin || gl?.pinyin || b.dataset.stTokPy || '',
          vi: realVi || `Từ "${w}" trong câu — chạm loa để nghe cách đọc`,
          audio: found?.audio,
          canSave: Boolean(realVi),
        };
        cancelStoryAudio();
        const token = storyAudioToken;
        if (found?.audio) {
          void audioService.play(found.audio, 0.95).then((ok) => {
            if (disposed || token !== storyAudioToken) return;
            if (!ok) speakChineseTts(w, 0.92);
          });
        } else {
          speakChineseTts(w, 0.92);
        }
        render();
      });
    });
    shell.body.querySelector('[data-st-peek-audio]')?.addEventListener('click', () => {
      if (!peekWord || disposed) return;
      cancelStoryAudio();
      const token = storyAudioToken;
      const targetW = peekWord.w;
      if (peekWord.audio) {
        void audioService.play(peekWord.audio, 0.95).then((ok) => {
          if (disposed || token !== storyAudioToken) return;
          if (!ok) speakChineseTts(targetW, 0.92);
        });
      } else {
        speakChineseTts(targetW, 0.92);
      }
    });
    shell.body.querySelector('[data-st-peek-detail]')?.addEventListener('click', () => {
      if (!peekWord || disposed) return;
      void openQuickLookupSheet(peekWord.w, { langHint: 'zh', autoPlay: false });
    });
    shell.body.querySelector('[data-st-karaoke]')?.addEventListener('click', () => {
      if (disposed) return;
      cancelStoryAudio();
      const pl = buildZhStageListeningPlaylist({
        stage,
        stageTitle: reading.title,
        readings: [reading],
        ageBand,
        onlyTopicId: reading.topicId,
      });
      openKaraokeListeningRoom(pl, { initialMode: 'continuous' });
    });
    shell.body.querySelector('[data-st-peek-save]')?.addEventListener('click', async () => {
      if (!peekWord || peekWord.saved || !peekWord.canSave) return;
      const found = wordByHanzi.get(peekWord.w);
      await addCardToSrs({
        itemId: found?.id ?? `story-${peekWord.w}`,
        facet: 'vocab',
        hanzi: peekWord.w,
        pinyin: peekWord.py,
        meaningVi: peekWord.vi,
        audio: peekWord.audio,
        tags: ['story'],
      }).catch(() => {});
      peekWord.saved = true;
      audioService.playSfx('ok');
      render();
    });

    shell.body.querySelectorAll<HTMLElement>('[data-st-q]').forEach((b) => {
      b.addEventListener('click', () => {
        const qId = b.dataset.stQ ?? '';
        const optIdx = Number(b.dataset.stOpt);
        const qObj = reading.questions.find((x) => x.id === qId);
        if (!qObj || qAnswered.has(qId)) return;
        const ok = optIdx === qObj.answer;
        qAnswered.set(qId, { picked: optIdx, ok });
        audioService.playSfx(ok ? 'ok' : 'err');
        render();
      });
    });

    const checkMp = () => {
      if (!mpSelL || !mpSelR) return;
      if (mpWrongTimer !== null) {
        clearTimeout(mpWrongTimer);
        mpWrongTimer = null;
      }
      if (mpSelL === mpSelR) {
        mpMatched.add(mpSelL);
        mpSelL = null;
        mpSelR = null;
        mpWrong = null;
        mpWrongFeedback = '';
        audioService.playSfx('ok');
      } else {
        const wrongLeftId = mpSelL;
        const wrongRightId = mpSelR;
        mpWrong = { l: wrongLeftId, r: wrongRightId };
        mpWrongFeedback = 'Chưa khớp rồi — hãy nhìn lại cặp từ và thử ghép lại nhé!';
        mpSelL = null;
        mpSelR = null;
        audioService.playSfx('err');
        const wrongW = topicWords.find((x) => x.id === wrongLeftId);
        if (wrongW) {
          recordMistake({
            id: wrongW.id,
            hanzi: wrongW.hanzi,
            pinyin: wrongW.pinyin,
            meaningVi: wrongW.meaningVi,
            topicId,
            audio: wrongW.audio,
          });
        }
        mpWrongTimer = setTimeout(() => {
          mpWrongTimer = null;
          mpWrong = null;
          if (!disposed) render();
        }, 550);
      }
      render();
    };
    shell.body.querySelectorAll<HTMLElement>('[data-st-mpl]').forEach((b) => {
      b.addEventListener('click', () => {
        mpWrong = null;
        mpSelL = b.dataset.stMpl ?? null;
        const item = mpLeft.find((x) => x.id === mpSelL);
        cancelStoryAudio();
        const token = storyAudioToken;
        if (item?.audio) {
          void audioService.play(item.audio, 1).then((ok) => {
            if (disposed || token !== storyAudioToken) return;
            if (!ok && item.hanzi) speakChineseTts(item.hanzi, 0.95);
          });
        } else if (item?.hanzi) {
          speakChineseTts(item.hanzi, 0.95);
        }
        checkMp();
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-st-mpr]').forEach((b) => {
      b.addEventListener('click', () => {
        mpWrong = null;
        mpSelR = b.dataset.stMpr ?? null;
        checkMp();
      });
    });

    shell.body.querySelector('[data-st-continue]')?.addEventListener('click', () => {
      if (!canAdvance) return;
      if (revealedStep + 1 >= steps.length) {
        done = true;
        render();
        return;
      }
      revealedStep += 1;
      render();
      const next = steps[revealedStep];
      if (next.kind === 'para') playParaAudio(next.idx, 1);
    });
  };

  render();
  playParaAudio(0, 1);
  return () => {
    disposed = true;
    if (mpWrongTimer !== null) {
      clearTimeout(mpWrongTimer);
      mpWrongTimer = null;
    }
    closeKaraokeListeningRoom();
    closeSentenceToneBreakdownModal();
    cancelStoryAudio();
  };
}
