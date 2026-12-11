import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderFocusShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import {
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterZhWordsForAgeBand } from '../services/ageContentGate';
import { currentTrack, loadPrereqMap } from '../services/contentLoader';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import { getMatchMadnessBest, saveMatchMadnessRun } from '../services/mistakeBank';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds } from '../services/mistakeBank';
import { getTaughtSet, resolveTaughtWordPool } from '../services/prereqGraph';
import { ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

interface BoardSlot {
  word: WordItem;
  flash?: 'ok' | 'err';
}

const ROUND_SECONDS = 60;
const VISIBLE_ROWS = 5;

export async function renderMatchMadnessScreen(root: HTMLElement): Promise<() => void> {
  const loadErrors: ContentLoadFailure[] = [];
  const [settings, stage1, stage2, track, prereqMap] = await Promise.all([
    ensureSettings(),
    withContentFallback('MatchMadnessScreen', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
    withContentFallback('MatchMadnessScreen', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
    currentTrack(),
    loadPrereqMap(),
  ]);
  const zhPrereqNodes = prereqMap?.tracks?.zh?.[track] ?? [];

  const stageCache = new Map<number, WordItem[]>([
    [1, stage1],
    [2, stage2],
  ]);

  const shell = renderFocusShell({
    root,
    progressPct: 100,
    accentVar: '#7C3AED',
  });

  const activeBand = resolveEffectiveAgeBand(settings);
  const isPreschool = activeBand === '4-6';
  const lv = settings.startingLevel ?? 1;
  let selectedStage: 'all' | 1 | 2 | 3 | 4 = isPreschool ? 1 : lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : 1;
  let showPinyin = settings.pinyinMode !== 'off';
  let phase: 'ready' | 'playing' | 'summary' = 'ready';
  let timeLeft = ROUND_SECONDS;
  let score = 0;
  let matchedPairs = 0;
  let misses = 0;
  let combo = 0;
  let maxCombo = 0;
  let timerId: number | null = null;
  let isNewBest = false;
  let earnedXp = 0;
  let earnedCoins = 0;
  let disposed = false;

  let pool: WordItem[] = [];
  let poolCursor = 0;
  let leftSlots: (BoardSlot | null)[] = [];
  let rightSlots: (BoardSlot | null)[] = [];
  let pickedLeftIdx: number | null = null;
  let pickedRightIdx: number | null = null;
  let wrongFeedbackMsg = '';
  let pairLocked = false;
  let noTaughtPoolNotice = false;

  const getProfileTaughtIds = (): Set<string> =>
    getTaughtSet({
      prereqNodes: zhPrereqNodes,
      track,
      completedNodeKeys: getDuoCompletedNodeKeys(),
      completedUnitIds: getDuoCompletedUnitIds(),
    });

  const hasAnyTaughtWords = (): boolean => getProfileTaughtIds().size >= 2;

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const loadWordsForSelection = async (): Promise<WordItem[]> => {
    const taughtIds = getProfileTaughtIds();
    if (taughtIds.size === 0) return [];
    const loadStageSafe = async (s: number): Promise<WordItem[]> => {
      if (!stageCache.has(s)) {
        stageCache.set(
          s,
          await withContentFallback('MatchMadnessScreen', `stage-${s}/words.json`, loadStageWords(s), [] as WordItem[], loadErrors),
        );
      }
      return stageCache.get(s) ?? [];
    };
    let scoped: WordItem[];
    if (isPreschool) {
      scoped = filterZhWordsForAgeBand(stage1, '4-6');
    } else if (selectedStage === 'all') {
      const list: WordItem[] = [];
      for (const s of [1, 2, 3, 4]) {
        list.push(...(await loadStageSafe(s)));
      }
      scoped = filterZhWordsForAgeBand(list, activeBand);
    } else {
      scoped = filterZhWordsForAgeBand(await loadStageSafe(selectedStage), activeBand);
    }
    // Lỗi 8: Tuyệt đối chỉ lấy từ trong taught_set của hồ sơ hiện tại, không kéo từ chưa học
    const taughtInScope = resolveTaughtWordPool(scoped, taughtIds);
    if (taughtInScope.length >= 2) return taughtInScope;
    // Nếu chặng đang chọn chưa có từ đã học nhưng hồ sơ đã học ở chặng khác -> lấy từ đã học toàn khóa (vẫn 100% thuộc taught_set)
    const allStages: WordItem[] = [];
    for (const s of [1, 2, 3, 4]) {
      allStages.push(...(await loadStageSafe(s)));
    }
    return resolveTaughtWordPool(filterZhWordsForAgeBand(allStages, activeBand), taughtIds);
  };

  const takeNextWord = (excludeIds: Set<string>, excludeMeanings: Set<string>): WordItem | null => {
    if (pool.length === 0) return null;
    for (let tries = 0; tries < pool.length; tries++) {
      const w = pool[poolCursor % pool.length];
      poolCursor = (poolCursor + 1) % pool.length;
      if (!excludeIds.has(w.id) && !excludeMeanings.has(w.meaningVi.trim().toLowerCase())) return w;
    }
    for (let tries = 0; tries < pool.length; tries++) {
      const w = pool[poolCursor % pool.length];
      poolCursor = (poolCursor + 1) % pool.length;
      if (!excludeIds.has(w.id)) return w;
    }
    return pool[poolCursor % pool.length];
  };

  const refillBoard = () => {
    const activeIds = new Set<string>();
    const activeMeanings = new Set<string>();
    leftSlots.forEach((s) => {
      if (s) {
        activeIds.add(s.word.id);
        activeMeanings.add(s.word.meaningVi.trim().toLowerCase());
      }
    });
    rightSlots.forEach((s) => {
      if (s) {
        activeIds.add(s.word.id);
        activeMeanings.add(s.word.meaningVi.trim().toLowerCase());
      }
    });

    const emptyLeft: number[] = [];
    const emptyRight: number[] = [];
    for (let i = 0; i < VISIBLE_ROWS; i++) {
      if (!leftSlots[i]) emptyLeft.push(i);
      if (!rightSlots[i]) emptyRight.push(i);
    }
    const count = Math.min(emptyLeft.length, emptyRight.length);
    if (count === 0) return;

    const fresh: WordItem[] = [];
    for (let i = 0; i < count; i++) {
      const w = takeNextWord(activeIds, activeMeanings);
      if (!w) break;
      activeIds.add(w.id);
      activeMeanings.add(w.meaningVi.trim().toLowerCase());
      fresh.push(w);
    }
    const rightShuffled = shuffleWithSeed(fresh, Date.now() + matchedPairs * 17);
    for (let i = 0; i < fresh.length; i++) {
      leftSlots[emptyLeft[i]] = { word: fresh[i] };
      rightSlots[emptyRight[i]] = { word: rightShuffled[i] };
    }
  };

  const finishGame = async () => {
    if (phase !== 'playing') return;
    stopTimer();
    phase = 'summary';
    const saveRes = saveMatchMadnessRun(score, matchedPairs);
    isNewBest = saveRes.isNewBest;
    // Không ghép được cặp nào (treo máy / bấm Kết thúc ngay) -> 0 XP, 0 Ngọc (DT2-066 H138/H144)
    earnedXp = matchedPairs > 0 ? Math.min(80, Math.max(10, matchedPairs * 2 + (matchedPairs >= 24 ? 15 : 0))) : 0;

    if (matchedPairs >= 12) {
      confetti({ particleCount: 75, spread: 75, origin: { y: 0.62 } });
      audioService.playSfx('cheer');
    } else if (matchedPairs > 0) {
      audioService.playSfx('ok');
    }

    const before = await ensureProgress();
    const after = await recordStudyActivity({
      xpEarned: earnedXp,
      gemsEarned: earnedXp > 0 ? undefined : 0,
      source: 'match',
      activityKey: `match:zh:${selectedStage}`,
    });
    if (matchedPairs > 0) {
      const acc = matchedPairs + misses > 0 ? Math.round((matchedPairs / (matchedPairs + misses)) * 100) : 0;
      recordDailyQuestProgress({ lessons: 1, highAcc: matchedPairs >= 3 && acc >= 90 ? 1 : 0 });
    }
    earnedCoins = Math.max(0, getGems(after) - getGems(before));
    if (!disposed) render();
  };

  const startGame = async () => {
    const raw = await loadWordsForSelection();
    const uniqMap = new Map<string, WordItem>();
    for (const w of raw) {
      if (!uniqMap.has(w.hanzi) && w.meaningVi) uniqMap.set(w.hanzi, w);
    }
    pool = shuffleWithSeed(Array.from(uniqMap.values()), Date.now() % 100000);
    if (pool.length < 2) {
      noTaughtPoolNotice = true;
      phase = 'ready';
      render();
      return;
    }
    noTaughtPoolNotice = false;
    wrongFeedbackMsg = '';
    pairLocked = false;
    poolCursor = 0;
    leftSlots = Array(VISIBLE_ROWS).fill(null);
    rightSlots = Array(VISIBLE_ROWS).fill(null);
    pickedLeftIdx = null;
    pickedRightIdx = null;
    timeLeft = ROUND_SECONDS;
    score = 0;
    matchedPairs = 0;
    misses = 0;
    combo = 0;
    maxCombo = 0;
    earnedXp = 0;
    earnedCoins = 0;
    phase = 'playing';
    refillBoard();
    render();

    stopTimer();
    timerId = window.setInterval(() => {
      timeLeft -= 1;
      shell.setProgress(Math.max(0, Math.round((timeLeft / ROUND_SECONDS) * 100)));
      const timerEl = shell.body.querySelector('[data-mm-timer]');
      if (timerEl) timerEl.textContent = `⏱ ${timeLeft}s`;
      if (timeLeft <= 0) {
        void finishGame();
      }
    }, 1000);
  };

  const tryResolvePair = () => {
    if (pickedLeftIdx === null || pickedRightIdx === null) return;
    const lIdx = pickedLeftIdx;
    const rIdx = pickedRightIdx;
    const lSlot = leftSlots[lIdx];
    const rSlot = rightSlots[rIdx];
    pickedLeftIdx = null;
    pickedRightIdx = null;
    if (!lSlot || !rSlot) return;

    if (lSlot.word.id === rSlot.word.id) {
      wrongFeedbackMsg = '';
      matchedPairs += 1;
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      const mult = combo >= 12 ? 5 : combo >= 8 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
      score += 10 * mult;
      audioService.playSfx(combo >= 5 ? 'coin' : 'ok');
      lSlot.flash = 'ok';
      rSlot.flash = 'ok';
      render();
      window.setTimeout(() => {
        if (disposed || phase !== 'playing') return;
        leftSlots[lIdx] = null;
        rightSlots[rIdx] = null;
        // Chờ 2 cặp trống hoặc còn ít thẻ thì bổ sung liền để nhịp cực mượt
        const remaining = leftSlots.filter(Boolean).length;
        if (remaining <= 3) refillBoard();
        render();
      }, 150);
    } else {
      combo = 0;
      misses += 1;
      pairLocked = true;
      wrongFeedbackMsg = 'Chưa khớp rồi — hãy nhìn kỹ cặp từ và thử lại nhé!';
      audioService.playSfx('err');
      lSlot.flash = 'err';
      rSlot.flash = 'err';
      render();
      window.setTimeout(() => {
        if (disposed || phase !== 'playing') return;
        pairLocked = false;
        if (leftSlots[lIdx]) leftSlots[lIdx]!.flash = undefined;
        if (rightSlots[rIdx]) rightSlots[rIdx]!.flash = undefined;
        render();
      }, 420);
    }
  };

  const render = () => {
    const best = getMatchMadnessBest();

    if (phase === 'ready') {
      shell.setProgress(100);
      const canStartMatch = hasAnyTaughtWords() && !noTaughtPoolNotice;
      if (!canStartMatch) {
        shell.body.innerHTML = `
          <section class="clay-card" data-quick-practice-empty="1" style="padding:32px 26px;max-width:560px;margin:16px auto 0;text-align:center;">
            ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải từ vựng Ghép cặp')}
            <div style="margin-bottom:12px;"><span class="yw-room-pill is-legendary">Ghép cặp 60 giây</span></div>
            <h1 style="margin:0 0 8px;font-size:24px;color:var(--ac-ink);">Chưa có từ đã học để luyện nhanh</h1>
            <p style="margin:0 0 20px;color:var(--ac-muted);font-size:14.5px;line-height:1.55;">
              Phòng Ghép cặp chỉ sử dụng các từ vựng bạn đã học để không trộn từ lạ. Hãy hoàn thành bài đầu tiên trên Lộ trình rồi quay lại thử thách 60 giây nhé!
            </p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <a href="#/path" class="btn btn-comm">Bắt đầu học trên Lộ trình →</a>
            </div>
          </section>
        `;
        return;
      }
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;max-width:620px;margin:16px auto 0;text-align:center;">
          ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải từ vựng Match Madness')}
          <div style="margin-bottom:12px;"><span class="yw-room-pill is-legendary">Match Madness · 60 giây</span></div>
          <h1 style="margin:0 0 8px;font-size:26px;color:var(--ac-ink);">Thử thách Ghép cặp 60 giây</h1>
          <p style="margin:0 0 20px;color:var(--ac-muted);font-size:14.5px;line-height:1.55;">
            Chạm Hán tự bên trái để nghe phát âm, rồi nối nhanh với nghĩa tiếng Việt bên phải. Chuỗi combo càng dài điểm nhân càng cao tới <strong>×5</strong>.
          </p>

          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
            ${(isPreschool ? ([1] as const) : ([1, 2, 3, 4, 'all'] as const))
              .map(
                (st) => `
                <button type="button" class="btn btn-sm ${selectedStage === st ? 'btn-comm' : 'btn-soft'}" data-mm-stage="${st}">
                  ${isPreschool ? 'Từ vui Mầm non (4–6 tuổi)' : st === 'all' ? 'Tổng hợp 4 Cấp' : `Cấp ${st}`}
                </button>
              `,
              )
              .join('')}
          </div>

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:20px;">
            <button type="button" class="btn btn-sm ${showPinyin ? 'btn-comm' : 'btn-soft'}" data-mm-py>
              Pinyin: ${showPinyin ? 'Bật' : 'Tắt (Nâng cao)'}
            </button>
            ${
              best.bestScore > 0
                ? `<span class="yw-combo-pill">Kỷ lục: ${best.bestScore} điểm (${best.bestPairs} cặp)</span>`
                : ''
            }
          </div>

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-mm-start style="padding:13px 28px;font-size:16px;">Bắt đầu 60 giây →</button>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;

      shell.body.querySelectorAll<HTMLElement>('[data-mm-stage]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = b.dataset.mmStage;
          selectedStage = v === 'all' ? 'all' : (Number(v) as 1 | 2 | 3 | 4);
          render();
        });
      });
      shell.body.querySelector('[data-mm-py]')?.addEventListener('click', () => {
        showPinyin = !showPinyin;
        render();
      });
      shell.body.querySelector('[data-mm-start]')?.addEventListener('click', () => void startGame());
      return;
    }

    if (phase === 'summary') {
      shell.setProgress(100);
      const stars = matchedPairs >= 36 ? '⭐⭐⭐' : matchedPairs >= 24 ? '⭐⭐' : matchedPairs >= 12 ? '⭐' : '🌱';
      const acc = matchedPairs + misses > 0 ? Math.round((matchedPairs / (matchedPairs + misses)) * 100) : 0;
      shell.body.innerHTML = `
        <section class="clay-card" style="padding:32px 26px;max-width:600px;margin:16px auto 0;text-align:center;">
          <div style="margin-bottom:10px;"><span class="yw-room-pill ${isNewBest ? 'is-legendary' : ''}">${isNewBest ? 'Kỷ lục mới' : 'Hoàn thành'}</span></div>
          <h1 style="margin:0 0 8px;font-size:25px;color:var(--ac-ink);">${isNewBest ? 'Kỷ lục mới!' : 'Hết giờ! Phản xạ rất tốt'}</h1>
          <p style="margin:0 0 20px;color:var(--ac-muted);">Bạn đã ghép được <strong>${matchedPairs} cặp từ</strong> với độ chính xác <strong>${acc}%</strong>.</p>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px;">
            <div style="padding:15px 10px;border-radius:16px;background:var(--ac-purple-soft);border:1.5px solid rgba(139,92,246,0.35);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-purple-deep);">ĐIỂM SỐ</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${score}</div>
            </div>
            <div style="padding:15px 10px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid rgba(16,185,129,0.35);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">NHẬN XP</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);margin-top:2px;">+${earnedXp}</div>
            </div>
            <div style="padding:15px 10px;border-radius:16px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-gold-deep);">COMBO MAX</div>
              <div style="font-size:25px;font-weight:800;color:var(--ac-ink);margin-top:2px;">×${maxCombo}</div>
            </div>
          </div>

          ${earnedCoins > 0 ? `<div style="margin-bottom:14px;"><span class="yw-room-pill">+${earnedCoins} Ngọc</span></div>` : ''}

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-comm" data-mm-again>Chơi lại phá kỷ lục</button>
            <a href="#/path" class="btn btn-soft">Về Lộ trình</a>
          </div>
        </section>
      `;
      void stars;
      shell.body.querySelector('[data-mm-again]')?.addEventListener('click', () => void startGame());
      return;
    }

    // Playing view
    const mult = combo >= 12 ? 5 : combo >= 8 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
    shell.body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="yw-hearts-pill" data-mm-timer style="background:${timeLeft <= 10 ? '#FFE4E6' : '#EDE9FE'};color:${timeLeft <= 10 ? '#E11D48' : '#6D28D9'};">⏱ ${timeLeft}s</span>
          <span class="yw-combo-pill">⭐ ${score} điểm (${matchedPairs} cặp)</span>
          ${combo >= 2 ? `<span class="yw-combo-pill" style="background:linear-gradient(135deg,#FDE047,#FB923C);">🔥 Combo ×${combo} (Điểm ×${mult})</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm ${showPinyin ? 'btn-read' : 'btn-soft'}" data-mm-py>${showPinyin ? '✓ Pinyin' : 'Pinyin tắt'}</button>
          <button type="button" class="btn btn-sm btn-soft" data-mm-stop>Kết thúc</button>
        </div>
      </div>

      <section class="clay-card" style="padding:16px 14px;">
        <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);margin-bottom:8px;text-align:center;">
          Mốc sao: ⭐ 12 cặp · ⭐⭐ 24 cặp · ⭐⭐⭐ 36 cặp
        </div>
        <div class="yw-match-grid">
          <div class="yw-match-col">
            ${leftSlots
              .map((slot, i) => {
                if (!slot) {
                  return `<div class="yw-match-card is-matched" style="visibility:hidden;">&nbsp;</div>`;
                }
                const cls =
                  slot.flash === 'ok'
                    ? 'is-matched'
                    : slot.flash === 'err'
                      ? 'is-wrong'
                      : pickedLeftIdx === i
                        ? 'is-selected'
                        : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mm-left="${i}" ${slot.flash === 'ok' ? 'disabled' : ''}>
                    ${showPinyin ? `<span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(slot.word.pinyin)}</span>` : ''}
                    <span class="hanzi" style="font-size:22px;">${escapeHtml(formatHanziForDisplay(slot.word.hanzi))}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="yw-match-col">
            ${rightSlots
              .map((slot, i) => {
                if (!slot) {
                  return `<div class="yw-match-card is-matched" style="visibility:hidden;">&nbsp;</div>`;
                }
                const cls =
                  slot.flash === 'ok'
                    ? 'is-matched'
                    : slot.flash === 'err'
                      ? 'is-wrong'
                      : pickedRightIdx === i
                        ? 'is-selected'
                        : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mm-right="${i}" ${slot.flash === 'ok' ? 'disabled' : ''}>
                    <span style="font-size:15px;">${escapeHtml(slot.word.meaningVi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        ${wrongFeedbackMsg ? `<div data-mp-wrong-feedback role="alert" style="margin-top:10px;padding:8px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;text-align:center;">${escapeHtml(wrongFeedbackMsg)}</div>` : ''}
      </section>
    `;

    shell.body.querySelector('[data-mm-py]')?.addEventListener('click', () => {
      showPinyin = !showPinyin;
      render();
    });
    shell.body.querySelector('[data-mm-stop]')?.addEventListener('click', () => void finishGame());

    shell.body.querySelectorAll<HTMLElement>('[data-mm-left]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (pairLocked) return;
        const idx = Number(btn.dataset.mmLeft);
        const slot = leftSlots[idx];
        if (!slot || slot.flash === 'ok') return;
        pickedLeftIdx = idx;
        stopLangSpeech();
        if (slot.word.audio) {
          void audioService.play(slot.word.audio, 1.08).then((ok) => {
            if (!ok) speakChineseTts(slot.word.hanzi, 1.02);
          });
        } else {
          speakChineseTts(slot.word.hanzi, 1.02);
        }
        if (pickedRightIdx !== null) {
          tryResolvePair();
        } else {
          render();
        }
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-mm-right]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (pairLocked) return;
        const idx = Number(btn.dataset.mmRight);
        if (!rightSlots[idx] || rightSlots[idx]?.flash === 'ok') return;
        pickedRightIdx = idx;
        if (pickedLeftIdx !== null) {
          tryResolvePair();
        } else {
          render();
        }
      });
    });
  };

  render();

  return () => {
    disposed = true;
    stopTimer();
    stopLangSpeech();
    audioService.stop();
  };
}
