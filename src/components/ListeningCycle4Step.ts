/**
 * Vòng Nghe Chuẩn 4 Bước (`ListeningCycle4Step.ts` — YL-132 / YL-154 + YL-043):
 * Chu trình giải mã âm thanh chuẩn Field (2008):
 *   1. `blind`     — Nghe mù (0 ký tự transcript/pinyin/đáp án tồn tại trong DOM, trừ ngoại lệ trợ năng nghe kém YL-130).
 *   2. `dictation` — Chép chính tả / chọn cụm từ phản hồi (chưa lộ transcript).
 *   3. `diff`      — Mở bản chép lời muộn + tô rõ 3 trạng thái: đúng (xanh) · nghe nhầm (đỏ + gạch dưới chữ đúng) · bỏ sót (vàng).
 *   4. `replay`    — Bắt buộc nghe lại tốc độ chuẩn 1,0× khớp tai–mắt trước khi mở nút Tiếp tục.
 */

import { audioService } from '../services/audioPlayer';
import type { ActiveLanguage, AgeBand } from '../services/db';
import { diffHanziByChar, normalizeSoftText } from '../services/translationGrader';
import { escapeHtml } from '../utils/html';

export type ListeningCycleStep = 'blind' | 'dictation' | 'diff' | 'replay';

export type RadioModeKind = 'comprehension' | 'dictation';

export type Radio5StepPhase = 'scene' | 'blind' | 'detail' | 'diff' | 'replay';

export function getDefaultRadioSpeedForStage(stage: number): number {
  if (stage <= 1) return 0.85;
  if (stage === 2) return 0.92;
  if (stage === 3) return 1.0;
  return 1.05;
}

const RADIO_5STEP_META: Array<{ key: Radio5StepPhase; idx: number; label: string }> = [
  { key: 'scene', idx: 1, label: '1. Bối cảnh & Từ khoá' },
  { key: 'blind', idx: 2, label: '2. Nghe mù ý chính' },
  { key: 'detail', idx: 3, label: '3. Nghe từng câu' },
  { key: 'diff', idx: 4, label: '4. Đối chiếu chữ' },
  { key: 'replay', idx: 5, label: '5. Nghe lại mù' },
];

export function renderRadioModeSwitcherHtml(
  activeMode: RadioModeKind,
  opts: { allowDictation?: boolean; dictCount?: number } = {},
): string {
  const allowDict = opts.allowDictation !== false;
  const dictLabel =
    typeof opts.dictCount === 'number' && opts.dictCount > 0
      ? `Chép chính tả 4 bước (${opts.dictCount})`
      : 'Chép chính tả 4 bước';
  return `
    <div data-radio-mode-switcher style="display:inline-flex;gap:6px;flex-wrap:wrap;padding:4px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;">
      <button type="button" class="btn btn-sm ${activeMode === 'comprehension' ? 'btn-comm' : 'btn-soft'}" data-radio-mode-tab="comprehension" aria-pressed="${activeMode === 'comprehension' ? 'true' : 'false'}">Nghe hiểu 5 bước</button>
      ${
        allowDict
          ? `<button type="button" class="btn btn-sm ${activeMode === 'dictation' ? 'btn-listen' : 'btn-soft'}" data-radio-mode-tab="dictation" aria-pressed="${activeMode === 'dictation' ? 'true' : 'false'}">${escapeHtml(dictLabel)}</button>`
          : ''
      }
    </div>
  `;
}

export function renderRadio5StepStepperHtml(opts: {
  phase: Radio5StepPhase;
  step2Done?: boolean;
  step2Ok?: boolean;
  replayCompleted?: boolean;
}): string {
  const activeOrder = RADIO_5STEP_META.find((s) => s.key === opts.phase)?.idx ?? 1;
  return `
    <div data-radio-5step-stepper="${opts.phase}" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
      ${RADIO_5STEP_META.map((s) => {
        const step2Failed = s.key === 'blind' && opts.step2Done === true && opts.step2Ok === false;
        const isDone =
          !step2Failed &&
          (s.idx < activeOrder || (s.key === 'replay' && Boolean(opts.replayCompleted)));
        const isCurrent = s.idx === activeOrder;
        const bg = step2Failed
          ? 'var(--ac-err-soft)'
          : isCurrent
            ? 'var(--ac-sky-soft, #E0F2FE)'
            : isDone
              ? 'var(--ac-brand-soft)'
              : 'var(--ac-bg-soft)';
        const border = step2Failed
          ? 'var(--ac-err)'
          : isCurrent
            ? 'var(--ac-sky, #0284C7)'
            : isDone
              ? 'var(--ac-brand)'
              : 'var(--ac-border)';
        const color = step2Failed
          ? 'var(--ac-err-deep)'
          : isCurrent
            ? 'var(--ac-sky-deep, #0369A1)'
            : isDone
              ? 'var(--ac-brand-text)'
              : 'var(--ac-muted)';
        const stepState = step2Failed ? 'failed' : isCurrent ? 'active' : isDone ? 'done' : 'pending';
        return `<span data-r5-step="${s.key}" data-r5-state="${stepState}" style="padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:800;background:${bg};border:1.5px solid ${border};color:${color};">${s.label}${step2Failed ? ' (Thử lại)' : isDone ? ' ✓' : ''}</span>`;
      }).join('')}
    </div>
  `;
}

export interface ListeningCycleState {
  step: ListeningCycleStep;
  blindListenCount: number;
  replayCompleted: boolean;
  /** Ngoại lệ trợ năng nghe kém (YL-130): mở thẳng transcript và bỏ khoá nghe mù. */
  deafAssistMode: boolean;
  /** Cụm N (79): Ghi nhận bước phản hồi có đạt hay chưa để KHÔNG tick xanh ✓ khi chép sai. */
  dictationPassed?: boolean;
}

/**
 * Luật bất biến vòng nghe mù:
 * Chỉ cho phép hiển thị transcript khi `deafAssistMode === true` HOẶC đã xong ít nhất 1 lượt nghe mù
 * HOẶC đã vào bước 3 (`diff`) / bước 4 (`replay`).
 */
export function canRevealListeningTranscript(state: ListeningCycleState): boolean {
  if (state.deafAssistMode) return true;
  if (state.blindListenCount >= 1) return true;
  return state.step === 'diff' || state.step === 'replay';
}

const STEP_META: Array<{ key: ListeningCycleStep; idx: number; label: string }> = [
  { key: 'blind', idx: 1, label: '1. Nghe mù' },
  { key: 'dictation', idx: 2, label: '2. Phản hồi' },
  { key: 'diff', idx: 3, label: '3. Đối chiếu' },
  { key: 'replay', idx: 4, label: '4. Nghe lại 1,0×' },
];

export function renderListeningCycleStepperHtml(state: ListeningCycleState): string {
  const activeOrder = STEP_META.find((s) => s.key === state.step)?.idx ?? 1;
  return `
    <div data-listening-cycle-stepper="${state.step}" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
      ${STEP_META.map((s) => {
        const dictationFailed = s.key === 'dictation' && state.dictationPassed === false;
        const isDone = !dictationFailed && (s.idx < activeOrder || (s.key === 'replay' && state.replayCompleted));
        const isCurrent = s.idx === activeOrder;
        const bg = dictationFailed
          ? 'var(--ac-err-soft)'
          : isCurrent
            ? 'var(--ac-sky-soft, #E0F2FE)'
            : isDone
              ? 'var(--ac-brand-soft)'
              : 'var(--ac-bg-soft)';
        const border = dictationFailed
          ? 'var(--ac-err)'
          : isCurrent
            ? 'var(--ac-sky, #0284C7)'
            : isDone
              ? 'var(--ac-brand)'
              : 'var(--ac-border)';
        const color = dictationFailed
          ? 'var(--ac-err-deep)'
          : isCurrent
            ? 'var(--ac-sky-deep, #0369A1)'
            : isDone
              ? 'var(--ac-brand-text)'
              : 'var(--ac-muted)';
        const stepState = dictationFailed ? 'failed' : isCurrent ? 'active' : isDone ? 'done' : 'pending';
        return `<span data-lc-step="${s.key}" data-lc-step-state="${stepState}" style="padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:800;background:${bg};border:1.5px solid ${border};color:${color};">${s.label}${dictationFailed ? ' (Chưa đạt)' : isDone ? ' ✓' : ''}</span>`;
      }).join('')}
    </div>
  `;
}

export interface ListeningDiffToken {
  text: string;
  status: 'ok' | 'wrong' | 'missing';
  expected?: string;
}

export interface ListeningDiffSummary {
  ok: boolean;
  tokens: ListeningDiffToken[];
  okCount: number;
  wrongCount: number;
  missingCount: number;
}

/**
 * So sánh từng chữ/từ giữa bản chép người học và bản chuẩn (Bước 3 — `diff`):
 * - ZH: tái sử dụng `diffHanziByChar` (YL-033).
 * - EN: LCS theo từng từ sau chuẩn hoá mềm (`normalizeSoftText`).
 * - JA: LCS theo từng ký tự sau bỏ dấu câu.
 */
export function computeListeningDiff(
  lang: ActiveLanguage,
  userRaw: string,
  expectedTarget: string,
): ListeningDiffSummary {
  if (lang === 'zh') {
    const res = diffHanziByChar(userRaw, expectedTarget);
    const tokens: ListeningDiffToken[] = res.items
      .filter((c) => c.status !== 'extra')
      .map((c) => ({
        text: c.status === 'correct' ? (c.expected ?? c.got ?? '') : (c.got ?? c.expected ?? ''),
        status: c.status === 'correct' ? 'ok' : c.status === 'missing' ? 'missing' : 'wrong',
        expected: c.status === 'correct' ? undefined : c.expected,
      }));
    const okCount = tokens.filter((t) => t.status === 'ok').length;
    const wrongCount = tokens.filter((t) => t.status === 'wrong').length;
    const missingCount = tokens.filter((t) => t.status === 'missing').length;
    return { ok: wrongCount === 0 && missingCount === 0 && okCount > 0, tokens, okCount, wrongCount, missingCount };
  }

  const tokenize = (s: string): string[] => {
    if (lang === 'en') {
      return normalizeSoftText(s).split(/\s+/).filter(Boolean);
    }
    return Array.from(String(s ?? '').replace(/[。、！？「」『』・.,!?\s\u3000]/g, ''));
  };

  const exp = tokenize(expectedTarget);
  const got = tokenize(userRaw);
  const m = exp.length;
  const n = got.length;

  // LCS table
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = exp[i] === got[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const tokens: ListeningDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m) {
    if (j < n && exp[i] === got[j]) {
      tokens.push({ text: exp[i], status: 'ok' });
      i += 1;
      j += 1;
    } else if (j < n && dp[i + 1][j] === dp[i][j + 1] && dp[i][j] === dp[i + 1][j + 1]) {
      tokens.push({ text: got[j], status: 'wrong', expected: exp[i] });
      i += 1;
      j += 1;
    } else if (j < n && dp[i][j + 1] > dp[i + 1][j]) {
      j += 1;
    } else {
      tokens.push({ text: exp[i], status: 'missing', expected: exp[i] });
      i += 1;
    }
  }

  const okCount = tokens.filter((t) => t.status === 'ok').length;
  const wrongCount = tokens.filter((t) => t.status === 'wrong').length;
  const missingCount = tokens.filter((t) => t.status === 'missing').length;
  return { ok: wrongCount === 0 && missingCount === 0 && okCount > 0, tokens, okCount, wrongCount, missingCount };
}

export function renderListeningDiffHtml(diff: ListeningDiffSummary): string {
  const total = Math.max(1, diff.okCount + diff.wrongCount + diff.missingCount);
  const accPct = Math.round((diff.okCount / total) * 100);
  return `
    <div data-lc-accuracy-pct style="margin-top:8px;font-size:13px;font-weight:800;color:${diff.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">
      ${diff.ok ? `✓ Chính xác ${accPct}% (${diff.okCount}/${total})` : `Chưa đạt · Độ chính xác: ${accPct}% (${diff.okCount}/${total} khớp)`}
    </div>
    <div data-lc-diff-tokens style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0;">
      ${diff.tokens
        .map((t) => {
          if (t.status === 'ok') {
            return `<span data-diff-status="ok" style="padding:3px 8px;border-radius:8px;background:var(--ac-brand-soft);color:var(--ac-brand-text);border:1px solid var(--ac-brand-ring);font-weight:800;font-size:15px;">${escapeHtml(t.text)}</span>`;
          }
          if (t.status === 'wrong') {
            return `<span data-diff-status="wrong" style="padding:3px 8px;border-radius:8px;background:var(--ac-err-soft);color:var(--ac-err);border:1px solid rgba(225,29,72,0.28);font-weight:800;font-size:15px;"><s style="opacity:0.7;">${escapeHtml(t.text)}</s> <u style="text-decoration-thickness:2px;">${escapeHtml(t.expected ?? '')}</u></span>`;
          }
          return `<span data-diff-status="missing" style="padding:3px 8px;border-radius:8px;background:var(--ac-warn-soft);color:var(--ac-warn);border:1px solid rgba(217,119,6,0.28);font-weight:800;font-size:15px;">[${escapeHtml(t.expected ?? t.text)}]</span>`;
        })
        .join(' ')}
    </div>
  `;
}

export interface MountListeningCycle4StepOptions {
  lang: ActiveLanguage;
  audio?: string;
  audioSlow?: string;
  expectedTarget: string;
  /** Đáp án Pinyin không dấu/có dấu chấp nhận cho bài chép chính tả ZH (YL-035). */
  acceptedPinyinAnswer?: string;
  /** Thẻ từ hỗ trợ chạm chọn cho nhóm tuổi trẻ 4–11 (DT2-002 / SPEC-VONG-HOC §3.1). */
  tiles?: string[];
  /** Lời nhắc tuỳ chỉnh cho Bước 2 chép chính tả. */
  promptVi?: string;
  readingOrPinyin?: string;
  meaningVi?: string;
  ageBand?: AgeBand;
  deafAssistMode?: boolean;
  /** Cho phép test hoặc màn hình cung cấp bộ phát âm tùy biến (mặc định dùng `audioService.playDetailed`). */
  onPlayAudio?: (rate: 1 | 0.75) => Promise<boolean> | boolean;
  onComplete?: (summary: {
    ok: boolean;
    userAnswer: string;
    blindListenCount: number;
    replayCompleted: boolean;
  }) => void;
}

function normalizePinyinCompact(raw: string): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/gi, 'v')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Gắn toàn bộ UI tương tác Vòng Nghe Chuẩn 4 Bước (`blind` -> `dictation` -> `diff` -> `replay`)
 * cho các bài chép chính tả (`dictation` YL-035) và bài nghe chuyên sâu YL-154.
 */
export function mountListeningCycle4Step(
  container: HTMLElement,
  opts: MountListeningCycle4StepOptions,
): () => void {
  const deafAssistMode = Boolean(opts.deafAssistMode);
  const state: ListeningCycleState = {
    step: deafAssistMode ? 'dictation' : 'blind',
    blindListenCount: 0,
    replayCompleted: deafAssistMode,
    deafAssistMode,
  };
  let userAnswer = '';
  let chosenTiles: string[] = [];
  let diffSummary: ListeningDiffSummary | null = null;
  let audioErrMsg = '';
  let disposed = false;
  const isChildTileBand = opts.ageBand === '4-6' || opts.ageBand === '7-11';
  const rawTiles = Array.isArray(opts.tiles) ? opts.tiles.filter(Boolean) : [];
  // Xáo trộn cố định thẻ gợi ý để không lộ nguyên thứ tự đáp án nhưng vẫn giữ nút thẻ chữ đúng như lời nhắc
  const availableTiles = rawTiles.length > 1
    ? [...rawTiles].sort((a, b) => ((a.charCodeAt(0) * 31 + a.length) % 97) - ((b.charCodeAt(0) * 31 + b.length) % 97))
    : rawTiles;
  const useChildTileMode = isChildTileBand && availableTiles.length > 0;
  const showAdultTileAssist = !useChildTileMode && availableTiles.length > 0;

  const playAtRate = async (rate: 1 | 0.75): Promise<boolean> => {
    audioErrMsg = '';
    if (opts.onPlayAudio) {
      return Boolean(await opts.onPlayAudio(rate));
    }
    const rel = rate === 0.75 && opts.audioSlow ? opts.audioSlow : opts.audio;
    if (!rel) return true;
    const res = await audioService.playDetailed(rel, { rate: rate === 0.75 && !opts.audioSlow ? 0.75 : 1 });
    if (!res.ok) {
      audioErrMsg =
        res.reason === 'autoplay-blocked'
          ? 'Trình duyệt tạm chặn tự phát — chạm nút Nghe bên dưới.'
          : 'Chưa tải được file âm thanh mẫu — hãy kiểm tra mạng rồi thử lại.';
    }
    return res.ok;
  };

  const render = () => {
    if (disposed) return;
    const transcriptVisible = state.step === 'diff' || state.step === 'replay' || state.deafAssistMode;

    container.innerHTML = `
      <section data-listening-cycle-4step="${state.step}" style="padding:18px;border-radius:16px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
        ${renderListeningCycleStepperHtml(state)}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <button type="button" class="btn btn-sm btn-listen" data-lc-play-1x>Nghe chuẩn (1,0×)</button>
          <button type="button" class="btn btn-sm btn-soft" data-lc-play-slow>Nghe chậm (0,75×)</button>
          ${
            state.step === 'blind'
              ? `<button type="button" class="btn btn-sm btn-comm" data-lc-goto-dictation ${state.blindListenCount < 1 && !state.deafAssistMode ? 'disabled' : ''}>
                  ${state.blindListenCount >= 1 ? 'Sang Bước 2: Chép chính tả →' : 'Nghe xong 1 lượt để mở Bước 2'}
                </button>`
              : ''
          }
        </div>

        ${audioErrMsg ? `<div data-lc-audio-error style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:12.5px;font-weight:700;">${escapeHtml(audioErrMsg)}</div>` : ''}

        ${
          state.step === 'dictation'
            ? `<div data-lc-dictation-box>
                <label style="display:block;font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">
                  ${escapeHtml(opts.promptVi ?? 'Bước 2: Chép lại câu bạn vừa nghe (bản chép lời chỉ mở sau khi nộp):')}
                </label>
                ${
                  useChildTileMode
                    ? `<div data-lc-tile-tray style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                        ${availableTiles
                          .map(
                            (tile, idx) =>
                              `<button type="button" class="btn btn-sm btn-soft" data-lc-tile="${idx}">${escapeHtml(tile)}</button>`,
                          )
                          .join('')}
                        ${chosenTiles.length > 0 ? `<button type="button" class="btn btn-sm btn-soft" data-lc-tile-clear>Xoá chọn</button>` : ''}
                      </div>
                      <div data-lc-tile-output style="min-height:42px;padding:9px 12px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-bg-soft);color:var(--ac-ink);font-size:16px;font-weight:800;margin-bottom:10px;">${escapeHtml(userAnswer || 'Chạm các thẻ phía trên theo thứ tự vừa nghe…')}</div>`
                    : `${
                        showAdultTileAssist
                          ? `<div data-lc-tile-tray style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
                              <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Thẻ chữ chọn nhanh:</span>
                              ${availableTiles
                                .map(
                                  (tile, idx) =>
                                    `<button type="button" class="btn btn-sm btn-soft" data-lc-tile="${idx}">${escapeHtml(tile)}</button>`,
                                )
                                .join('')}
                              ${userAnswer.trim() ? `<button type="button" class="btn btn-sm btn-soft" data-lc-tile-clear>Xoá</button>` : ''}
                            </div>`
                          : ''
                      }<textarea data-lc-dictation-input rows="2" placeholder="${opts.acceptedPinyinAnswer ? 'Gõ chữ Hán hoặc Pinyin (có/không dấu) bạn nghe được…' : 'Nhập câu bạn nghe được…'}" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-bg-soft);color:var(--ac-ink);font-size:15px;font-weight:600;margin-bottom:10px;">${escapeHtml(userAnswer)}</textarea>`
                }
                <button type="button" class="btn btn-sm btn-comm" data-lc-submit-dictation ${!userAnswer.trim() ? 'disabled' : ''}>
                  Nộp &amp; Mở bản chép lời đối chiếu
                </button>
              </div>`
            : ''
        }

        ${
          transcriptVisible
            ? `<div data-lc-transcript-panel style="padding:12px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-top:8px;">
                <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">Bản chép lời đối chiếu (Bước 3)</div>
                <div data-lc-expected-text style="font-size:20px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opts.expectedTarget)}</div>
                ${opts.readingOrPinyin ? `<div data-lc-reading style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(opts.readingOrPinyin)}</div>` : ''}
                ${opts.meaningVi && !/[\u4e00-\u9fff]/.test(opts.meaningVi) ? `<div data-lc-meaning-vi style="font-size:13.5px;color:var(--ac-ink-2);font-weight:600;margin-top:3px;">Nghĩa: ${escapeHtml(opts.meaningVi)}</div>` : ''}
                ${diffSummary ? renderListeningDiffHtml(diffSummary) : ''}
              </div>`
            : `<div data-lc-blind-shield style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">
                Đang ẩn hoàn toàn bản chép lời ở Bước 1–2 để luyện giải mã âm thanh bằng tai.
              </div>`
        }

        ${
          state.step === 'diff' || state.step === 'replay'
            ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:10px;border-top:1px solid var(--ac-border);">
                <button type="button" class="btn btn-sm btn-listen" data-lc-replay-1x>
                  ${state.replayCompleted ? 'Đã nghe lại 1,0× ✓' : 'Bước 4: Nghe lại 1,0× khớp tai–mắt'}
                </button>
                <button type="button" class="btn btn-sm btn-comm" data-lc-continue ${!state.replayCompleted ? 'disabled' : ''}>
                  Hoàn thành vòng nghe →
                </button>
              </div>`
            : ''
        }
      </section>
    `;

    container.querySelector('[data-lc-play-1x]')?.addEventListener('click', async () => {
      const ok = await playAtRate(1);
      if (disposed) return;
      if (ok && state.step === 'blind') {
        state.blindListenCount += 1;
      }
      render();
    });

    container.querySelector('[data-lc-play-slow]')?.addEventListener('click', async () => {
      const ok = await playAtRate(0.75);
      if (disposed) return;
      if (ok && state.step === 'blind') {
        state.blindListenCount += 1;
      }
      render();
    });

    container.querySelector('[data-lc-goto-dictation]')?.addEventListener('click', () => {
      if (state.blindListenCount < 1 && !state.deafAssistMode) return;
      state.step = 'dictation';
      render();
    });

    const inputEl = container.querySelector<HTMLTextAreaElement>('[data-lc-dictation-input]');
    const submitBtn = container.querySelector<HTMLButtonElement>('[data-lc-submit-dictation]');
    inputEl?.addEventListener('input', () => {
      userAnswer = inputEl.value;
      if (submitBtn) submitBtn.disabled = !userAnswer.trim();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-lc-tile]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.lcTile);
        const token = availableTiles[idx];
        if (!token) return;
        if (useChildTileMode) {
          chosenTiles.push(token);
          userAnswer = chosenTiles.join(opts.lang === 'en' ? ' ' : '');
        } else {
          userAnswer = userAnswer ? `${userAnswer}${opts.lang === 'en' ? ' ' : ''}${token}` : token;
        }
        render();
      });
    });

    container.querySelector('[data-lc-tile-clear]')?.addEventListener('click', () => {
      chosenTiles = [];
      userAnswer = '';
      render();
    });

    submitBtn?.addEventListener('click', () => {
      if (!userAnswer.trim()) return;
      const expectedPyRaw = opts.acceptedPinyinAnswer || opts.readingOrPinyin || '';
      const expectedPyNorm = expectedPyRaw ? normalizePinyinCompact(expectedPyRaw) : '';
      const userPyNorm = normalizePinyinCompact(userAnswer);
      const userHasHanzi = /[\u4E00-\u9FFF]/.test(userAnswer);
      // Cụm N (79): Khi người học gõ Pinyin Latin cho bài tiếng Trung, đối chiếu theo âm tiết Pinyin thay vì so ký tự Latin với chữ Hán!
      if (opts.lang === 'zh' && !userHasHanzi && expectedPyRaw) {
        if (expectedPyNorm && userPyNorm === expectedPyNorm) {
          diffSummary = {
            ok: true,
            tokens: [{ text: opts.expectedTarget, status: 'ok' }],
            okCount: 1,
            wrongCount: 0,
            missingCount: 0,
          };
        } else {
          const expSyllables = expectedPyRaw
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter(Boolean);
          const gotSyllables = userAnswer
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter(Boolean);
          const tokens: ListeningDiffToken[] = expSyllables.map((expTok, i) => {
            const gotTok = gotSyllables[i];
            if (!gotTok) return { text: expTok, status: 'missing', expected: expTok };
            const normExp = expTok.replace(/[1-5]/g, '');
            const normGot = gotTok.replace(/[1-5]/g, '');
            if (gotTok === expTok || (normGot && normGot === normExp)) {
              return { text: gotTok, status: 'ok' };
            }
            return { text: gotTok, status: 'wrong', expected: expTok };
          });
          const okCount = tokens.filter((t) => t.status === 'ok').length;
          const wrongCount = tokens.filter((t) => t.status === 'wrong').length;
          const missingCount = tokens.filter((t) => t.status === 'missing').length;
          diffSummary = {
            ok: wrongCount === 0 && missingCount === 0 && okCount > 0,
            tokens,
            okCount,
            wrongCount,
            missingCount,
          };
        }
      } else if (expectedPyNorm && userPyNorm === expectedPyNorm) {
        diffSummary = {
          ok: true,
          tokens: [{ text: opts.expectedTarget, status: 'ok' }],
          okCount: 1,
          wrongCount: 0,
          missingCount: 0,
        };
      } else {
        diffSummary = computeListeningDiff(opts.lang, userAnswer, opts.expectedTarget);
      }
      state.dictationPassed = diffSummary.ok;
      state.step = 'replay';
      render();
    });

    container.querySelector('[data-lc-replay-1x]')?.addEventListener('click', async () => {
      const ok = await playAtRate(1);
      if (disposed) return;
      if (ok) {
        state.replayCompleted = true;
      }
      render();
    });

    container.querySelector('[data-lc-continue]')?.addEventListener('click', () => {
      if (!state.replayCompleted) return;
      opts.onComplete?.({
        ok: Boolean(diffSummary?.ok),
        userAnswer: userAnswer.trim(),
        blindListenCount: state.blindListenCount,
        replayCompleted: state.replayCompleted,
      });
    });
  };

  render();
  return () => {
    disposed = true;
  };
}
