import { safeConfetti as confetti } from '../utils/safeConfetti';
import { renderAppShell } from '../components/AppShell';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { filterZhWordsForAgeBand } from '../services/ageContentGate';
import { audioService } from '../services/audioPlayer';
import { preloadLangAudioManifest, resolvePackagedAudioPath, speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import {
  loadRadicals,
  loadStageWords,
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import {
  analyzeHanziVietnamese,
  buildRadicalAssemblyChallenge,
  LOOKALIKE_GROUPS,
  RADICAL_THEME_GROUPS,
  type RadicalBuildChallenge,
} from '../services/hanziEngine';
import { recordDailyQuestProgress } from '../services/langProgressStore';
import {
  getCompletedRadicals,
  getMasteredHanziList,
  markHanziMastered,
  markRadicalCompleted,
} from '../services/mistakeBank';
import { ensureProgress, ensureSettings, getGems, recordStudyActivity } from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { formatHanziForDisplay, safeRadicalGlyph } from '../utils/hanziScript';
import { createManagedHanziWriter, type ManagedHanziWriter } from '../utils/hanziWriterHelper';
import { escapeHtml } from '../utils/html';
import { matchesAccentInsensitive } from '../utils/vietnameseSearch';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

export async function renderHanziLabScreen(root: HTMLElement): Promise<() => void> {
  const loadErrors: ContentLoadFailure[] = [];
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

  const body = renderAppShell({
    root,
    progress,
    settings,
  });

  // PHẦN 3: Hiện chỉ báo tải ngay lập tức (< 50ms), không để màn hình đứng yên ~1,3s
  body.innerHTML = `
    <section class="clay-card" data-hanzi-lab-loading role="status" aria-live="polite" style="padding:28px 22px;text-align:center;">
      <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Đang mở phòng Hán tự &amp; Bộ thủ…</div>
      <div style="font-size:13px;color:var(--ac-muted);">Đang nạp bảng bộ thủ và danh mục chữ Hán cơ bản.</div>
    </section>
  `;

  let disposed = false;
  const [bundle, w1] = await Promise.all([
    loadRadicals(),
    withContentFallback('HanziLabScreen', 'stage-1/words.json', loadStageWords(1), [] as WordItem[], loadErrors),
    preloadLangAudioManifest('zh').catch(() => {}),
  ]);

  const activeBand = resolveEffectiveAgeBand(settings);
  const isPreschool = activeBand === '4-6';
  const stageWordLists: WordItem[][] = [
    filterZhWordsForAgeBand(w1, activeBand),
    [] as WordItem[],
    [] as WordItem[],
    [] as WordItem[],
  ];
  let allWords: WordItem[] = [];
  const wordByHanzi = new Map<string, WordItem>();
  const uniqueCharsByStage: Map<number, string[]> = new Map();
  const seenGlobal = new Set<string>();
  const charOwnerWord = new Map<string, WordItem>();
  let totalUniqueChars = 0;

  const rebuildCharCatalog = () => {
    allWords = stageWordLists.flat();
    wordByHanzi.clear();
    for (const w of allWords) {
      if (!wordByHanzi.has(w.hanzi)) wordByHanzi.set(w.hanzi, w);
    }
    uniqueCharsByStage.clear();
    seenGlobal.clear();
    charOwnerWord.clear();
    stageWordLists.forEach((list, idx) => {
      const stChars: string[] = [];
      for (const w of list) {
        for (const ch of Array.from(w.hanzi)) {
          if (!/[\u4e00-\u9fff]/.test(ch)) continue;
          if (!charOwnerWord.has(ch)) charOwnerWord.set(ch, w);
          if (!seenGlobal.has(ch)) {
            seenGlobal.add(ch);
            stChars.push(ch);
          }
        }
      }
      uniqueCharsByStage.set(idx + 1, stChars);
    });
    totalUniqueChars = seenGlobal.size;
  };
  rebuildCharCatalog();

  let activeSpeakBtn: HTMLButtonElement | null = null;
  let activeSpeakTimer: number | null = null;
  const resetActiveSpeakBtn = () => {
    if (activeSpeakTimer !== null) {
      window.clearTimeout(activeSpeakTimer);
      activeSpeakTimer = null;
    }
    if (activeSpeakBtn) {
      activeSpeakBtn.removeAttribute('data-audio-playing');
      activeSpeakBtn.innerHTML = `${UI_STROKE_ICONS.speaker}<span>Nghe âm</span>`;
      activeSpeakBtn = null;
    }
  };
  const playCharAudio = (ch: string, triggerBtn?: HTMLButtonElement | null) => {
    const toggleOff = Boolean(triggerBtn && triggerBtn === activeSpeakBtn && triggerBtn.dataset.audioPlaying === '1');
    resetActiveSpeakBtn();
    stopLangSpeech();
    audioService.stop();
    if (toggleOff) return;
    if (triggerBtn) {
      activeSpeakBtn = triggerBtn;
      triggerBtn.dataset.audioPlaying = '1';
      triggerBtn.innerHTML = `${UI_STROKE_ICONS.stop}<span>Đang phát</span>`;
      activeSpeakTimer = window.setTimeout(resetActiveSpeakBtn, 3200);
    }
    const exact = wordByHanzi.get(ch);
    const owner = charOwnerWord.get(ch);
    const packagedPath = exact?.audio ?? resolvePackagedAudioPath('zh', ch) ?? owner?.audio;
    if (packagedPath) {
      void audioService.playDetailed(packagedPath, { rate: 0.95, onEnd: resetActiveSpeakBtn }).then((res) => {
        if (!res.ok && res.reason !== 'superseded') {
          speakChineseTts(ch, 0.9, resetActiveSpeakBtn);
        }
      });
      return;
    }
    speakChineseTts(ch, 0.9, resetActiveSpeakBtn);
  };

  let activeTab: 'radicals' | 'assemble' | 'write' | 'lookalikes' = 'radicals';
  let activeGroupId = RADICAL_THEME_GROUPS[0].id;
  let activeRadical = RADICAL_THEME_GROUPS[0].radicals[0];
  let activeWriteStage: 1 | 2 | 3 | 4 = 1;
  let writeSearch = '';
  let selectedChar = uniqueCharsByStage.get(1)?.[0] ?? '你';
  let writeLevel: 1 | 2 | 3 = 1;
  let writeStatus = 'Tô theo nét mờ để học thứ tự nét chuẩn';
  let writerInstance: ManagedHanziWriter | null = null;

  // Game Ghép mảnh Hình thanh (8 câu)
  let asmQuiz: RadicalBuildChallenge[] = [];
  let asmIdx = 0;
  let asmScore = 0;
  let asmAnswered: { picked: string; ok: boolean } | null = null;
  let asmDone = false;
  let asmCoins = 0;
  let asmXpAwarded = 0;

  // Đấu trường Lookalikes (8 câu)
  interface LookalikeQ {
    target: { hanzi: string; pinyin: string; vi: string; tipVi: string };
    options: { hanzi: string; pinyin: string; vi: string; tipVi: string }[];
    titleVi: string;
  }
  let lkQuiz: LookalikeQ[] = [];
  let lkIdx = 0;
  let lkScore = 0;
  let lkAnswered: { picked: string; ok: boolean } | null = null;
  let lkDone = false;

  const startAssemblyGame = (preferredRadical?: string) => {
    const seed = Date.now() % 10000;
    const pool: RadicalBuildChallenge[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 40 && pool.length < 8; i++) {
      const ch = buildRadicalAssemblyChallenge(allWords, bundle, seed + i * 31, preferredRadical);
      if (ch && !seen.has(ch.char)) {
        seen.add(ch.char);
        pool.push(ch);
      }
    }
    // Nếu lọc 1 bộ thủ mà ít hơn 4 câu thì bù thêm từ toàn kho
    for (let i = 0; i < 40 && pool.length < 6; i++) {
      const ch = buildRadicalAssemblyChallenge(allWords, bundle, seed + i * 53);
      if (ch && !seen.has(ch.char)) {
        seen.add(ch.char);
        pool.push(ch);
      }
    }
    asmQuiz = pool;
    asmIdx = 0;
    asmScore = 0;
    asmAnswered = null;
    asmDone = false;
    asmCoins = 0;
    asmXpAwarded = 0;
    activeTab = 'assemble';
    render();
  };

  const startLookalikeDrill = () => {
    const seed = Date.now() % 10000;
    const qs: LookalikeQ[] = [];
    for (const grp of shuffleWithSeed(LOOKALIKE_GROUPS, seed).slice(0, 8)) {
      const target = shuffleWithSeed(grp.chars, seed + grp.id.length)[0];
      qs.push({
        target,
        options: shuffleWithSeed(grp.chars, seed + 17),
        titleVi: grp.titleVi,
      });
    }
    lkQuiz = qs;
    lkIdx = 0;
    lkScore = 0;
    lkAnswered = null;
    lkDone = false;
    render();
  };

  const mountHanziWriter = () => {
    writerInstance?.dispose();
    writerInstance = null;
    const el = body.querySelector<HTMLElement>('[data-hl-hw]');
    if (!el) return;
    const setStatusUi = (msg: string, isErr = false) => {
      writeStatus = msg;
      const stEl = body.querySelector<HTMLElement>('[data-hl-write-status]');
      if (stEl) {
        stEl.style.background = isErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)';
        stEl.style.borderLeftColor = isErr ? 'var(--ac-err)' : 'var(--ac-brand)';
        stEl.style.color = isErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-deep)';
        stEl.textContent = msg;
      }
    };
    const renderLoadFallback = () => {
      el.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;"><span class="hanzi" style="font-size:112px;line-height:1;color:var(--ac-ink);">${escapeHtml(selectedChar)}</span></div>`;
      setStatusUi('Chữ này chưa có dữ liệu nét viết động — hãy quan sát mặt chữ rồi chọn chữ khác.', true);
    };
    try {
      writerInstance = createManagedHanziWriter({
        targetEl: el,
        char: selectedChar,
        size: 244,
        padding: 14,
        showOutline: writeLevel === 1 || writeLevel === 2,
        strokeColor: '#352832',
        radicalColor: '#D97E06',
        outlineColor: writeLevel === 1 ? '#D6C7B2' : '#EFE7DB',
        highlightColor: '#16A34A',
        drawingColor: '#2563EB',
        onMistake: (st) => {
          audioService.playSfx('err');
          setStatusUi(`✕ Sai nét hoặc sai chiều (lỗi ${st.mistakesOnStroke}) — vẽ lại đúng nét gợi ý!`, true);
        },
        onCorrectStroke: (st) => {
          setStatusUi(`✓ Chuẩn nét! Còn ${st.strokesRemaining} nét nữa.`);
        },
        onComplete: async () => {
          markHanziMastered(selectedChar);
          recordDailyQuestProgress({ symbols: 1 });
          audioService.playSfx('ok');
          setStatusUi(`Hoàn thành viết chữ "${selectedChar}" (Mức ${writeLevel})! Đã lưu vào kho thành thạo — bấm "Viết lại" để luyện thêm.`);
          await recordStudyActivity({
            xpEarned: 8,
            writingCorrectAdd: 1,
            source: 'lab',
            activityKey: `lab:hanzi-write:${selectedChar}`,
          }).catch(() => {});
        },
        onLoadError: () => {
          writerInstance = null;
          renderLoadFallback();
        },
      });
    } catch {
      renderLoadFallback();
    }
  };

  const render = () => {
    const masteredSet = new Set(getMasteredHanziList());
    const completedRadSet = new Set(getCompletedRadicals());
    const analysis = analyzeHanziVietnamese(selectedChar, bundle, wordByHanzi);
    const ownerWord = wordByHanzi.get(selectedChar) ?? charOwnerWord.get(selectedChar);

    let mainHtml = '';

    if (activeTab === 'radicals') {
      const grp = RADICAL_THEME_GROUPS.find((g) => g.id === activeGroupId) ?? RADICAL_THEME_GROUPS[0];
      const radData = bundle.radicals[activeRadical];
      const familyChars = (radData?.chars ?? []).filter((c) => seenGlobal.has(c) || Boolean(bundle.characters[c])).slice(0, 24);

      mainHtml = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          ${RADICAL_THEME_GROUPS.map(
            (g) => `
            <button type="button" class="btn btn-sm ${g.id === activeGroupId ? 'btn-comm' : 'btn-soft'}" data-hl-grp="${g.id}">
              ${g.icon} ${escapeHtml(g.titleVi)}
            </button>
          `,
          ).join('')}
        </div>

        <section class="clay-card" style="padding:18px;margin-bottom:16px;">
          <div style="font-size:13px;color:var(--ac-muted);margin-bottom:10px;font-weight:700;">${escapeHtml(grp.descVi)} — chạm từng bộ thủ để xem họ chữ Hán:</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;margin-bottom:16px;">
            ${grp.radicals
              .map((r) => {
                const info = bundle.radicals[r];
                const isDone = completedRadSet.has(r);
                return `
                  <button type="button" class="yw-match-card ${r === activeRadical ? 'is-selected' : ''}" data-hl-rad="${escapeHtml(r)}" style="min-height:74px;padding:8px 10px;">
                    <span lang="zh-Hans" class="hanzi" style="font-size:30px;font-weight:700;font-family:var(--ac-font-hanzi);">${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(r)))}</span>
                    <span style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">${escapeHtml(info?.meaning ?? '')}</span>
                    ${isDone ? `<span style="font-size:10.5px;color:#15803D;font-weight:900;">✓ Đã luyện</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>

          <div style="padding:14px 16px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:17px;font-weight:700;color:var(--ac-ink);">
                Bộ thủ <span lang="zh-Hans" class="hanzi" style="font-size:28px;font-weight:700;font-family:var(--ac-font-hanzi);color:var(--ac-brand-deep);margin:0 4px;">${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(activeRadical)))}</span>
                ${settings.pinyinMode !== 'off' && radData?.pinyin ? `<span class="pinyin" style="font-size:15px;">(${colorizeTonePinyin(radData.pinyin)})</span>` : ''}
                — ${escapeHtml(radData?.meaning ?? 'Bộ thủ cấu tạo chữ')}
              </div>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">${radData?.strokes ?? 1} nét · Xuất hiện trong <strong>${radData?.chars.length ?? 0}</strong> chữ Hán</div>
            </div>
            <button type="button" class="btn btn-sm btn-comm" data-hl-practice-rad="${escapeHtml(activeRadical)}">Luyện ghép bộ "${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(activeRadical)))}"</button>
          </div>

          <div style="font-weight:800;font-size:14px;margin-bottom:8px;">Gia đình chữ mang bộ "${escapeHtml(safeRadicalGlyph(formatHanziForDisplay(activeRadical)))}" (chạm để chiết tự & tập viết):</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:8px;">
            ${familyChars
              .map((ch) => {
                const w = wordByHanzi.get(ch) ?? charOwnerWord.get(ch);
                const py = wordByHanzi.get(ch)?.pinyin || pinyinForHanzi(ch) || '';
                const isM = masteredSet.has(ch);
                return `
                  <button type="button" class="yw-match-card ${ch === selectedChar ? 'is-selected' : ''}" data-hl-pick-char="${escapeHtml(ch)}" style="min-height:76px;padding:8px;">
                    ${settings.pinyinMode !== 'off' ? `<span class="pinyin" style="font-size:12px;">${colorizeTonePinyin(py)}</span>` : ''}
                    <span class="hanzi" style="font-size:28px;">${escapeHtml(formatHanziForDisplay(ch))}</span>
                    <span style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(wordByHanzi.get(ch)?.meaningVi ?? (w ? `trong ${formatHanziForDisplay(w.hanzi)}` : ''))}</span>
                    ${isM ? `<span style="font-size:10.5px;color:var(--ac-brand-text);font-weight:800;">Đã viết</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>

        <!-- Bảng chiết tự 100% tiếng Việt cho chữ đang chọn -->
        <section class="clay-card" style="padding:20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
              <div style="width:78px;height:78px;border-radius:18px;border:2px solid var(--ac-border-strong);background:var(--ac-brand-soft);display:flex;align-items:center;justify-content:center;font-size:44px;color:var(--ac-ink);" class="hanzi">${escapeHtml(formatHanziForDisplay(analysis.char))}</div>
              <div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                  <span class="yw-room-pill">${escapeHtml(analysis.typeVi)}</span>
                  <span class="chip" style="font-size:12px;">${escapeHtml(analysis.structureVi)}</span>
                </div>
                <div style="font-size:16px;font-weight:800;color:var(--ac-ink);">
                  ${settings.pinyinMode !== 'off' ? `<span class="pinyin">${colorizeTonePinyin(analysis.pinyin)}</span>` : `<span class="hanzi">${escapeHtml(formatHanziForDisplay(analysis.char))}</span>`}
                  ${analysis.meaningVi ? ` — ${escapeHtml(analysis.meaningVi)}` : ownerWord ? ` — gặp trong "${escapeHtml(formatHanziForDisplay(ownerWord.hanzi))}" (${escapeHtml(ownerWord.meaningVi)})` : ''}
                </div>
                <div style="font-size:14px;color:var(--ac-ink-2);margin-top:4px;">${escapeHtml(formatHanziForDisplay(analysis.explainVi))}</div>
                ${analysis.mnemonicVi ? `<div style="font-size:13.5px;color:var(--ac-warn);margin-top:4px;font-weight:700;">Mẹo nhớ: ${escapeHtml(formatHanziForDisplay(analysis.mnemonicVi))}</div>` : ''}
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-listen" data-hl-speak="${escapeHtml(analysis.char)}">Nghe âm</button>
              <button type="button" class="btn btn-sm btn-comm" data-hl-goto-write="${escapeHtml(analysis.char)}">Tập viết chữ này →</button>
            </div>
          </div>
        </section>
      `;
    } else if (activeTab === 'assemble') {
      if (asmQuiz.length === 0) {
        mainHtml = `
          <section class="clay-card" style="padding:28px;text-align:center;">
            <h2 style="margin:0 0 8px;font-size:20px;">Ghép Mảnh Hình Thanh (698 chữ Hán)</h2>
            <p style="color:var(--ac-muted);margin:0 0 18px;">Khoảng 80% chữ Hán hiện đại ghép từ <strong>1 Bộ thủ chỉ nghĩa + 1 Phần chỉ âm</strong>. Luyện phản xạ nhận diện cấu tạo chữ nhanh.</p>
            <button type="button" class="btn btn-comm" data-hl-start-asm>Bắt đầu 8 câu Ghép Mảnh →</button>
          </section>
        `;
      } else if (asmDone) {
        const pct = Math.round((asmScore / Math.max(1, asmQuiz.length)) * 100);
        mainHtml = `
          <section class="clay-card" style="padding:28px;text-align:center;max-width:560px;margin:0 auto;">
            <span class="yw-room-pill" style="margin-bottom:12px;">Hoàn thành</span>
            <h2 style="margin:0 0 8px;font-size:22px;">Hoàn thành Ghép Mảnh Hán Tự</h2>
            <p data-lab-xp-summary style="font-size:16px;font-weight:700;color:var(--ac-ink-2);margin:0 0 18px;">Đúng ${asmScore}/${asmQuiz.length} câu (${pct}%) · +${asmXpAwarded} XP ${asmCoins > 0 ? `· +${asmCoins} Ngọc` : ''}</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-comm" data-hl-start-asm>Chơi bộ 8 câu mới</button>
              <button type="button" class="btn btn-soft" data-hl-tab="radicals">Về kho Bộ thủ</button>
            </div>
          </section>
        `;
      } else {
        const cur = asmQuiz[asmIdx];
        const isTB = cur.structureOp === '⿱';
        const opts = shuffleWithSeed(
          [
            { sym: cur.radical, meaningVi: cur.radicalMeaningVi },
            ...cur.distractorRadicals,
          ],
          asmIdx * 23 + cur.char.charCodeAt(0),
        );
        mainHtml = `
          <section class="clay-card" style="padding:24px;max-width:640px;margin:0 auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <span class="yw-room-pill">Ghép mảnh trong suốt ${asmIdx + 1}/${asmQuiz.length}</span>
              <span style="font-weight:800;color:var(--ac-brand-text);">Đúng: ${asmScore}</span>
            </div>
            ${
              cur.familyExamples && cur.familyExamples.length > 0
                ? `<div data-hl-family-examples style="margin-bottom:12px;padding:10px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);font-size:13px;color:var(--ac-ink);">
                    <div style="font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">Quan sát cụm chữ cùng bộ gợi nghĩa “${escapeHtml(cur.radicalMeaningVi)}” trước:</div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      ${cur.familyExamples
                        .map(
                          (ex) =>
                            `<span style="padding:3px 9px;border-radius:8px;background:var(--ac-surface);border:1px solid var(--ac-border);font-weight:700;"><span class="hanzi">${escapeHtml(formatHanziForDisplay(ex.char))}</span> ${settings.pinyinMode !== 'off' ? `(${escapeHtml(ex.pinyin)}) ` : ''}— ${escapeHtml(ex.meaningVi)}</span>`,
                        )
                        .join('')}
                    </div>
                  </div>`
                : ''
            }
            <h2 style="margin:0 0 14px;font-size:19px;color:var(--ac-ink);">Chọn bộ thủ chỉ nghĩa ghép với “<span class="hanzi">${escapeHtml(formatHanziForDisplay(safeRadicalGlyph(cur.otherPart)))}</span>” để tạo chữ có nghĩa “${escapeHtml(cur.meaningVi)}”:</h2>
            <div style="display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;margin:14px 0 20px;padding:18px;border-radius:18px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
              <div style="display:flex;flex-direction:${isTB ? 'column' : 'row'};align-items:center;gap:8px;">
                ${
                  cur.radicalPosition === 1
                    ? `<div class="hanzi" style="width:68px;height:68px;border-radius:15px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);display:flex;align-items:center;justify-content:center;font-size:34px;">
                        ${escapeHtml(formatHanziForDisplay(safeRadicalGlyph(cur.otherPart)))}
                      </div>
                      <strong style="font-size:20px;color:var(--ac-muted);">+</strong>
                      <div class="hanzi" style="width:68px;height:68px;border-radius:15px;border:2px dashed var(--ac-brand);background:var(--ac-brand-soft);display:flex;align-items:center;justify-content:center;font-size:34px;color:var(--ac-brand-text);">
                        ${asmAnswered ? escapeHtml(safeRadicalGlyph(cur.radical)) : '?'}
                      </div>`
                    : `<div class="hanzi" style="width:68px;height:68px;border-radius:15px;border:2px dashed var(--ac-brand);background:var(--ac-brand-soft);display:flex;align-items:center;justify-content:center;font-size:34px;color:var(--ac-brand-text);">
                        ${asmAnswered ? escapeHtml(safeRadicalGlyph(cur.radical)) : '?'}
                      </div>
                      <strong style="font-size:20px;color:var(--ac-muted);">+</strong>
                      <div class="hanzi" style="width:68px;height:68px;border-radius:15px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);display:flex;align-items:center;justify-content:center;font-size:34px;">
                        ${escapeHtml(formatHanziForDisplay(safeRadicalGlyph(cur.otherPart)))}
                      </div>`
                }
              </div>
              <strong style="font-size:22px;color:var(--ac-muted);">=</strong>
              <div style="text-align:center;padding:12px 18px;border-radius:16px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
                <div style="font-size:11.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(cur.structureVi)}</div>
                <div class="hanzi" style="font-size:38px;">${asmAnswered ? escapeHtml(formatHanziForDisplay(cur.char)) : '？'}</div>
                ${settings.pinyinMode !== 'off' ? `<div class="pinyin" style="font-size:14.5px;">${colorizeTonePinyin(cur.pinyin)}</div>` : ''}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
              ${opts
                .map(
                  (o) => `
                  <button type="button" class="yw-match-card ${asmAnswered && o.sym === cur.radical ? 'is-correct' : asmAnswered && asmAnswered.picked === o.sym && !asmAnswered.ok ? 'is-wrong' : ''}" data-hl-asm-pick="${escapeHtml(o.sym)}" ${asmAnswered ? 'disabled' : ''}>
                    <span class="hanzi" style="font-size:30px;">${escapeHtml(safeRadicalGlyph(o.sym))}</span>
                    <span style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(o.meaningVi)}</span>
                  </button>
                `,
                )
                .join('')}
            </div>
            ${
              asmAnswered
                ? `<div style="margin-top:16px;padding:13px 16px;border-radius:14px;background:${asmAnswered.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${asmAnswered.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div style="font-size:14px;font-weight:700;color:var(--ac-ink);">
                      <strong>${asmAnswered.ok ? 'Chuẩn xác!' : 'Đáp án:'}</strong> ${escapeHtml(formatHanziForDisplay(cur.char))} (${escapeHtml(cur.pinyin)}) — ${escapeHtml(formatHanziForDisplay(cur.explainVi))}
                    </div>
                    <button type="button" class="btn btn-sm btn-comm" data-hl-asm-next>${asmIdx + 1 >= asmQuiz.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                  </div>`
                : ''
            }
          </section>
        `;
      }
    } else if (activeTab === 'write') {
      const stageChars = uniqueCharsByStage.get(activeWriteStage) ?? [];
      const qTrim = writeSearch.trim();
      const filteredChars = qTrim
        ? Array.from(seenGlobal).filter((ch) => {
            const w = wordByHanzi.get(ch) ?? charOwnerWord.get(ch);
            const py = wordByHanzi.get(ch)?.pinyin || pinyinForHanzi(ch) || '';
            return (
              ch.includes(qTrim) ||
              matchesAccentInsensitive(py, qTrim) ||
              matchesAccentInsensitive(w?.meaningVi, qTrim) ||
              matchesAccentInsensitive(w?.hanViet, qTrim)
            );
          })
        : stageChars;

      mainHtml = `
        <section class="clay-card" style="padding:20px;margin-bottom:16px;">
          <div style="display:flex;gap:22px;flex-wrap:wrap;align-items:flex-start;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:10px;">
              <div data-hl-hw class="ac-mizige"></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                <button type="button" class="btn btn-sm btn-listen" data-hl-speak="${escapeHtml(selectedChar)}">${UI_STROKE_ICONS.speaker}<span>Nghe âm</span></button>
                <button type="button" class="btn btn-sm btn-soft" data-hl-hw-anim>Xem nét</button>
                <button type="button" class="btn btn-sm btn-soft" data-hl-hw-reset>Viết lại</button>
              </div>
            </div>
            <div style="flex:1;min-width:240px;">
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;align-items:center;">
                <span class="yw-room-pill">${masteredSet.size}/${totalUniqueChars} chữ đã viết</span>
                <span class="chip">${escapeHtml(analysis.structureVi)}</span>
                ${masteredSet.has(selectedChar) ? `<span class="yw-combo-pill">Đã thành thạo</span>` : ''}
              </div>
              <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:6px;">
                ${
                  writeLevel === 3
                    ? `<span data-hl-recall-hidden class="yw-room-pill" style="font-size:13px;padding:6px 12px;">Tự nhớ (ẩn chữ mẫu)</span>`
                    : `<span data-hl-ref-hanzi class="hanzi" style="font-size:44px;">${escapeHtml(formatHanziForDisplay(analysis.char))}</span>`
                }
                ${settings.pinyinMode !== 'off' ? `<span class="pinyin" style="font-size:20px;">${colorizeTonePinyin(analysis.pinyin.toLowerCase())}</span>` : ''}
              </div>
              <div style="font-size:15.5px;font-weight:700;margin-bottom:8px;color:var(--ac-ink);">
                Nghĩa: ${escapeHtml(formatHanziForDisplay(analysis.meaningVi || (ownerWord ? `gặp trong "${ownerWord.hanzi}" (${ownerWord.meaningVi})` : 'Chữ Hán giáo trình')))}
              </div>
              ${
                writeLevel === 3
                  ? `<div style="font-size:13.5px;line-height:1.5;color:var(--ac-muted);margin-bottom:10px;">Hãy nghe âm đọc và nhớ lại mặt chữ để tự viết trên khung ô bên trái (chuyển về Mức 1–2 nếu muốn xem chữ mẫu).</div>`
                  : `<div style="font-size:14.5px;line-height:1.55;color:var(--ac-ink-2);margin-bottom:6px;">${escapeHtml(formatHanziForDisplay(analysis.explainVi))}</div>
                     ${analysis.mnemonicVi ? `<div style="font-size:14px;color:var(--ac-warn);font-weight:600;margin-bottom:12px;">Mẹo nhớ: ${escapeHtml(formatHanziForDisplay(analysis.mnemonicVi))}</div>` : ''}`
              }
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
                ${([1, 2, 3] as const)
                  .map(
                    (lv) => `
                    <button type="button" class="btn btn-sm ${writeLevel === lv ? 'btn-comm' : 'btn-soft'}" data-hl-wlv="${lv}">
                      Mức ${lv}: ${lv === 1 ? 'Tô mờ' : lv === 2 ? 'Mẫu nhạt' : 'Tự nhớ'}
                    </button>
                  `,
                  )
                  .join('')}
              </div>
              <div data-hl-write-status style="padding:10px 12px;border-radius:10px;background:var(--ac-brand-soft);border-left:3px solid var(--ac-brand);font-size:13.5px;font-weight:600;color:var(--ac-brand-deep);">
                ${escapeHtml(writeStatus)}
              </div>
            </div>
          </div>
        </section>

        <section class="clay-card" style="padding:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${(isPreschool ? ([1] as const) : ([1, 2, 3, 4] as const))
                .map(
                  (st) => `
                  <button type="button" class="btn btn-sm ${activeWriteStage === st && !writeSearch ? 'btn-comm' : 'btn-soft'}" data-hl-wstage="${st}">
                    ${isPreschool ? `Tô nét Mầm non (${uniqueCharsByStage.get(1)?.length ?? 0})` : `Cấp ${st} (${uniqueCharsByStage.get(st)?.length ?? 0})`}
                  </button>
                `,
                )
                .join('')}
            </div>
            <input type="search" data-hl-search value="${escapeHtml(writeSearch)}" placeholder="Tìm chữ Hán, pinyin, nghĩa..." style="padding:8px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;min-width:210px;" />
          </div>
          <div data-hl-char-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:8px;max-height:340px;overflow:auto;padding-right:4px;">
            ${filteredChars.length === 0
              ? `<div data-hl-search-empty style="grid-column:1 / -1;padding:14px;text-align:center;color:var(--ac-muted);font-size:13px;font-weight:700;">Không tìm thấy chữ Hán nào khớp “${escapeHtml(qTrim)}”. Thử gõ Pinyin không dấu hoặc nghĩa Việt ngắn hơn nhé.</div>`
              : filteredChars
                  .slice(0, 220)
                  .map(
                    (ch) => {
                      const pyClean = (wordByHanzi.get(ch)?.pinyin || pinyinForHanzi(ch) || '').toLowerCase();
                      const showPy = settings.pinyinMode !== 'off';
                      return `
                <button type="button" class="yw-match-card ${ch === selectedChar ? 'is-selected' : ''}" data-hl-select-write="${escapeHtml(ch)}" style="min-height:66px;padding:6px 4px;${masteredSet.has(ch) ? 'background:var(--ac-brand-soft);' : ''}">
                  <span class="hanzi" style="font-size:26px;">${escapeHtml(formatHanziForDisplay(ch))}</span>
                  <span class="pinyin" style="font-size:12.5px;color:var(--ac-muted);">${masteredSet.has(ch) ? '✓' : showPy ? colorizeTonePinyin(pyClean) : ''}</span>
                </button>
              `;
                    },
                  )
                  .join('')}
          </div>
        </section>
      `;
    } else {
      // Tab 4: Lookalikes
      const drillHtml =
        lkQuiz.length > 0
          ? lkDone
            ? `<div style="padding:18px;border-radius:16px;background:var(--ac-brand-soft);border:2px solid var(--ac-brand);text-align:center;margin-bottom:16px;">
                <h3 style="margin:0 0 6px;color:var(--ac-ink);">Hoàn thành Đấu Trường Phân Biệt Chữ! Đúng ${lkScore}/${lkQuiz.length} câu</h3>
                <button type="button" class="btn btn-sm btn-comm" data-hl-start-lk>Đấu lại 8 câu mới</button>
              </div>`
            : (() => {
                const q = lkQuiz[lkIdx];
                return `
                  <div style="padding:18px;border-radius:18px;background:var(--ac-bg-soft);border:2px solid var(--ac-brand);margin-bottom:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
                      <span class="yw-room-pill">${UI_STROKE_ICONS.eye} PHÂN BIỆT ${lkIdx + 1}/${lkQuiz.length}</span>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-weight:900;color:var(--ac-brand-text);">Đúng: ${lkScore}</span>
                        <button type="button" class="btn btn-sm btn-soft" data-hl-exit-lk>Thoát đấu nhanh</button>
                      </div>
                    </div>
                    <h3 style="margin:0 0 10px;font-size:18px;color:var(--ac-ink);">Chữ nào có nghĩa “${escapeHtml(q.target.vi)}”${settings.pinyinMode !== 'off' ? ` (${colorizeTonePinyin(q.target.pinyin)})` : ''}?</h3>
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;">
                      ${q.options
                        .map(
                          (o) => `
                          <button type="button" class="yw-match-card ${lkAnswered && o.hanzi === q.target.hanzi ? 'is-selected' : lkAnswered && lkAnswered.picked === o.hanzi && !lkAnswered.ok ? 'is-wrong' : ''}" data-hl-lk-pick="${escapeHtml(o.hanzi)}" ${lkAnswered ? 'disabled' : ''}>
                            <span class="hanzi" style="font-size:34px;font-weight:900;">${escapeHtml(formatHanziForDisplay(o.hanzi))}</span>
                            ${lkAnswered ? `<span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(o.vi)}</span>` : ''}
                          </button>
                        `,
                        )
                        .join('')}
                    </div>
                    ${
                      lkAnswered
                        ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;font-weight:700;color:var(--ac-ink);">
                            <span>${lkAnswered.ok ? 'Chính xác!' : 'Ghi nhớ:'} ${escapeHtml(formatHanziForDisplay(q.target.hanzi))} — ${escapeHtml(formatHanziForDisplay(q.target.tipVi))}</span>
                            <button type="button" class="btn btn-sm btn-comm" data-hl-lk-next>${lkIdx + 1 >= lkQuiz.length ? 'Xem kết quả' : 'Câu tiếp →'}</button>
                          </div>`
                        : ''
                    }
                  </div>
                `;
              })()
          : `<div style="margin-bottom:14px;display:flex;justify-content:flex-end;">
              <button type="button" class="btn btn-comm" data-hl-start-lk>${UI_STROKE_ICONS.spark}<span>Đấu nhanh 8 câu phân biệt chữ giống nhau →</span></button>
            </div>`;

      const isLkDrillActive = lkQuiz.length > 0 && !lkDone;
      mainHtml = `
        ${drillHtml}
        ${
          isLkDrillActive
            ? ''
            : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px;">
          ${LOOKALIKE_GROUPS.map(
            (grp) => `
            <article class="clay-card" style="padding:14px 16px;">
              <h3 style="margin:0 0 10px;font-size:15px;color:#9A3412;">${escapeHtml(formatHanziForDisplay(grp.titleVi))}</h3>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${grp.chars
                  .map(
                    (c) => `
                    <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:#FFF9F0;border:1.5px solid #E5D5BE;">
                      <button type="button" class="hanzi btn btn-sm btn-soft" data-hl-speak="${escapeHtml(c.hanzi)}" style="font-size:24px;min-width:46px;">${escapeHtml(formatHanziForDisplay(c.hanzi))}</button>
                      <div style="flex:1;">
                        <div style="font-weight:900;font-size:13.5px;">${settings.pinyinMode !== 'off' ? `<span class="pinyin">${colorizeTonePinyin(c.pinyin)}</span> · ` : ''}${escapeHtml(c.vi)}</div>
                        <div style="font-size:12px;color:var(--ac-muted);">${escapeHtml(formatHanziForDisplay(c.tipVi))}</div>
                      </div>
                    </div>
                  `,
                  )
                  .join('')}
              </div>
            </article>
          `,
          ).join('')}
        </div>`
        }
      `;
    }

    body.innerHTML = `
      <div style="margin-bottom:16px;">
        <h1 style="margin:0 0 4px;font-size:22px;font-weight:800;color:var(--ac-ink);">Hán Tự & Bộ Thủ</h1>
        <div style="font-size:14px;color:var(--ac-muted);">223 bộ thủ · 698 chữ hình thanh · Tập viết đủ ${totalUniqueChars} chữ Hán trong giáo trình (${masteredSet.size} chữ đã viết).</div>
      </div>
      ${renderContentLoadErrorBanner(loadErrors, 'Lỗi tải từ vựng cho Hán tự & Bộ thủ')}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        <button type="button" class="btn btn-sm ${activeTab === 'radicals' ? 'btn-comm' : 'btn-soft'}" data-hl-tab="radicals">1. Bộ thủ & Họ chữ</button>
        <button type="button" class="btn btn-sm ${activeTab === 'assemble' ? 'btn-comm' : 'btn-soft'}" data-hl-tab="assemble">2. Ghép mảnh hình thanh</button>
        <button type="button" class="btn btn-sm ${activeTab === 'write' ? 'btn-comm' : 'btn-soft'}" data-hl-tab="write">3. Tập viết ${totalUniqueChars} chữ</button>
        <button type="button" class="btn btn-sm ${activeTab === 'lookalikes' ? 'btn-comm' : 'btn-soft'}" data-hl-tab="lookalikes">4. Chữ dễ nhầm</button>
      </div>

      ${mainHtml}
    `;

    body.querySelectorAll<HTMLElement>('[data-hl-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.hlTab as typeof activeTab;
        if (activeTab === 'assemble' && asmQuiz.length === 0) {
          startAssemblyGame();
          return;
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-hl-grp]').forEach((b) => {
      b.addEventListener('click', () => {
        activeGroupId = b.dataset.hlGrp ?? RADICAL_THEME_GROUPS[0].id;
        const g = RADICAL_THEME_GROUPS.find((x) => x.id === activeGroupId);
        if (g) activeRadical = g.radicals[0];
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-hl-rad]').forEach((b) => {
      b.addEventListener('click', () => {
        activeRadical = b.dataset.hlRad ?? activeRadical;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-hl-pick-char]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedChar = b.dataset.hlPickChar ?? selectedChar;
        playCharAudio(selectedChar);
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-hl-speak]').forEach((b) => {
      b.addEventListener('click', () => playCharAudio(b.dataset.hlSpeak ?? selectedChar, b));
    });

    body.querySelector('[data-hl-goto-write]')?.addEventListener('click', (e) => {
      selectedChar = (e.currentTarget as HTMLElement).dataset.hlGotoWrite ?? selectedChar;
      activeTab = 'write';
      writeStatus = `Sẵn sàng viết chữ "${selectedChar}"!`;
      render();
    });

    body.querySelector('[data-hl-practice-rad]')?.addEventListener('click', (e) => {
      const r = (e.currentTarget as HTMLElement).dataset.hlPracticeRad;
      // GỐC 1: Không tự đánh dấu đã hoàn thành bộ thủ khi chỉ mới bấm mở luyện ghép bộ
      startAssemblyGame(r);
    });

    body.querySelector('[data-hl-start-asm]')?.addEventListener('click', () => startAssemblyGame());

    body.querySelectorAll<HTMLElement>('[data-hl-asm-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (asmAnswered) return;
        const picked = b.dataset.hlAsmPick ?? '';
        const cur = asmQuiz[asmIdx];
        const ok = picked === cur.radical;
        if (ok) {
          asmScore += 1;
          markRadicalCompleted(cur.radical);
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        asmAnswered = { picked, ok };
        render();
      });
    });

    body.querySelector('[data-hl-asm-next]')?.addEventListener('click', async () => {
      if (asmIdx + 1 >= asmQuiz.length) {
        asmDone = true;
        if (asmScore > 0) confetti({ particleCount: 60, spread: 65, origin: { y: 0.65 } });
        const before = await ensureProgress();
        const after = await recordStudyActivity({
          xpEarned: asmScore > 0 ? Math.max(15, asmScore * 6) : 0,
          gemsEarned: asmScore > 0 ? undefined : 0,
          source: 'lab',
          activityKey: 'lab:hanzi-asm',
        });
        if (asmScore > 0) {
          const acc = asmQuiz.length > 0 ? Math.round((asmScore / asmQuiz.length) * 100) : 0;
          recordDailyQuestProgress({ symbols: asmScore, highAcc: acc >= 90 ? 1 : 0 });
        }
        asmXpAwarded = Math.max(0, after.xp - before.xp);
        asmCoins = Math.max(0, getGems(after) - getGems(before));
        render();
        return;
      }
      asmIdx += 1;
      asmAnswered = null;
      render();
    });

    // Write tab bindings
    if (activeTab === 'write') {
      mountHanziWriter();
      body.querySelector('[data-hl-hw-anim]')?.addEventListener('click', () => {
        writerInstance?.animateAndResume(
          () => {
            const stEl = body.querySelector<HTMLElement>('[data-hl-write-status]');
            if (stEl) stEl.textContent = `Đang chiếu thứ tự nét chữ "${selectedChar}"…`;
          },
          () => {
            const stEl = body.querySelector<HTMLElement>('[data-hl-write-status]');
            if (stEl) stEl.textContent = `Đến lượt bạn viết chữ "${selectedChar}"!`;
          },
        );
      });
      body.querySelector('[data-hl-hw-reset]')?.addEventListener('click', () => {
        writeStatus = `Viết lại chữ "${selectedChar}" nhé!`;
        mountHanziWriter();
      });
      body.querySelectorAll<HTMLElement>('[data-hl-wlv]').forEach((b) => {
        b.addEventListener('click', () => {
          writeLevel = (Number(b.dataset.hlWlv) as 1 | 2 | 3) || 1;
          writeStatus = `Đã chuyển Mức ${writeLevel}`;
          render();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-hl-wstage]').forEach((b) => {
        b.addEventListener('click', () => {
          activeWriteStage = (Number(b.dataset.hlWstage) as 1 | 2 | 3 | 4) || 1;
          writeSearch = '';
          render();
        });
      });
      const bindHlSelectWrite = (scope: ParentNode) => {
        scope.querySelectorAll<HTMLElement>('[data-hl-select-write]').forEach((b) => {
          b.addEventListener('click', () => {
            selectedChar = b.dataset.hlSelectWrite ?? selectedChar;
            writeStatus = `Sẵn sàng viết chữ "${selectedChar}"`;
            playCharAudio(selectedChar);
            render();
          });
        });
      };
      const updateHlCharGridOnly = () => {
        const gridEl = body.querySelector<HTMLElement>('[data-hl-char-grid]');
        if (!gridEl) return;
        const stageChars = uniqueCharsByStage.get(activeWriteStage) ?? [];
        const qTrim = writeSearch.trim();
        const nextChars = qTrim
          ? Array.from(seenGlobal).filter((ch) => {
              const w = wordByHanzi.get(ch) ?? charOwnerWord.get(ch);
              const py = wordByHanzi.get(ch)?.pinyin || pinyinForHanzi(ch) || '';
              return (
                ch.includes(qTrim) ||
                matchesAccentInsensitive(py, qTrim) ||
                matchesAccentInsensitive(w?.meaningVi, qTrim) ||
                matchesAccentInsensitive(w?.hanViet, qTrim)
              );
            })
          : stageChars;
        const showPy = settings.pinyinMode !== 'off';
        gridEl.innerHTML =
          nextChars.length === 0
            ? `<div data-hl-search-empty style="grid-column:1 / -1;padding:14px;text-align:center;color:var(--ac-muted);font-size:13px;font-weight:700;">Không tìm thấy chữ Hán nào khớp “${escapeHtml(qTrim)}”. Thử gõ Pinyin không dấu hoặc nghĩa Việt ngắn hơn nhé.</div>`
            : nextChars
                .slice(0, 220)
                .map((ch) => {
                  const pyClean = (wordByHanzi.get(ch)?.pinyin || pinyinForHanzi(ch) || '').toLowerCase();
                  return `
                <button type="button" class="yw-match-card ${ch === selectedChar ? 'is-selected' : ''}" data-hl-select-write="${escapeHtml(ch)}" style="min-height:66px;padding:6px 4px;${masteredSet.has(ch) ? 'background:var(--ac-brand-soft);' : ''}">
                  <span class="hanzi" style="font-size:26px;">${escapeHtml(formatHanziForDisplay(ch))}</span>
                  <span class="pinyin" style="font-size:12.5px;color:var(--ac-muted);">${masteredSet.has(ch) ? '✓' : showPy ? colorizeTonePinyin(pyClean) : ''}</span>
                </button>
              `;
                })
                .join('');
        bindHlSelectWrite(gridEl);
      };
      const hlSearchInput = body.querySelector<HTMLInputElement>('[data-hl-search]');
      let hlComposing = false;
      hlSearchInput?.addEventListener('compositionstart', () => {
        hlComposing = true;
      });
      hlSearchInput?.addEventListener('compositionend', (e) => {
        hlComposing = false;
        writeSearch = (e.target as HTMLInputElement).value;
        updateHlCharGridOnly();
      });
      hlSearchInput?.addEventListener('input', (e) => {
        if (hlComposing || (e as InputEvent).isComposing) return;
        writeSearch = (e.target as HTMLInputElement).value;
        updateHlCharGridOnly();
      });
      bindHlSelectWrite(body);
    } else {
      writerInstance?.dispose();
      writerInstance = null;
    }

    // Lookalikes bindings
    body.querySelector('[data-hl-start-lk]')?.addEventListener('click', startLookalikeDrill);
    body.querySelector('[data-hl-exit-lk]')?.addEventListener('click', () => {
      lkQuiz = [];
      lkAnswered = null;
      lkDone = false;
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-hl-lk-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (lkAnswered) return;
        const picked = b.dataset.hlLkPick ?? '';
        const ok = picked === lkQuiz[lkIdx].target.hanzi;
        if (ok) {
          lkScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        lkAnswered = { picked, ok };
        render();
      });
    });
    body.querySelector('[data-hl-lk-next]')?.addEventListener('click', () => {
      if (lkIdx + 1 >= lkQuiz.length) {
        lkDone = true;
        audioService.playSfx('cheer');
        render();
        return;
      }
      lkIdx += 1;
      lkAnswered = null;
      render();
    });
  };

  const onHanziScriptChanged = (e: Event) => {
    // Cụm L (73): Đổi Giản/Phồn ngay trong phòng HanziLab giữ nguyên tab, câu hiện tại và điểm Luyện ghép bộ
    e.preventDefault();
    render();
  };
  window.addEventListener('yubao-hanzi-script-changed', onHanziScriptChanged);

  render();

  // Nạp lười Chặng 2–4 ở nền sau khi đã hiển thị ngay Chặng 1 & Bộ thủ
  if (!isPreschool) {
    void Promise.all([
      withContentFallback('HanziLabScreen', 'stage-2/words.json', loadStageWords(2), [] as WordItem[], loadErrors),
      withContentFallback('HanziLabScreen', 'stage-3/words.json', loadStageWords(3), [] as WordItem[], loadErrors),
      withContentFallback('HanziLabScreen', 'stage-4/words.json', loadStageWords(4), [] as WordItem[], loadErrors),
    ]).then(([w2, w3, w4]) => {
      if (disposed) return;
      stageWordLists[1] = filterZhWordsForAgeBand(w2, activeBand);
      stageWordLists[2] = filterZhWordsForAgeBand(w3, activeBand);
      stageWordLists[3] = filterZhWordsForAgeBand(w4, activeBand);
      rebuildCharCatalog();
      if (activeTab === 'write') render();
    });
  }

  return () => {
    disposed = true;
    window.removeEventListener('yubao-hanzi-script-changed', onHanziScriptChanged);
    writerInstance?.dispose();
    writerInstance = null;
    audioService.stop();
  };
}
