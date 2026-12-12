/**
 * Hệ thống phản hồi 3 nấc Prompt-First & Tách thống kê kết quả phiên (YL-005, YL-008):
 *
 * 1) YL-005 — Prompt-first không lộ đáp án sớm:
 *    - Dạng sản xuất (gõ phím / word-bank / dịch):
 *      + Sai lần 1 (nấc 1): chỉ đánh dấu vị trí sai qua diff che kín đáp án (hoặc báo lệch thanh điệu),
 *        TUYỆT ĐỐI KHÔNG chứa đáp án đúng.
 *      + Sai lần 2 (nấc 2): gợi ý metalinguistic (cấu trúc / số từ / mẹo ngữ pháp đã lọc sạch đáp án đúng),
 *        TUYỆT ĐỐI KHÔNG chứa đáp án đúng.
 *      + Sai lần 3 (nấc 3): mới lộ đáp án đúng + `explainVi`, gắn cờ `seenAnswer = true`,
 *        và đưa vào hàng retry với nhãn `"đã xem đáp án"`.
 *    - Dạng trắc nghiệm (MCQ):
 *      + Sai lần 1 (nấc 1): loại bỏ phương án vừa chọn sai và cho chọn lại 1 lần, KHÔNG lộ đáp án đúng.
 *      + Sai lần 2 (nấc 3): lộ đáp án đúng + `explainVi`, gắn cờ `seenAnswer = true`,
 *        đưa vào hàng retry với nhãn `"đã xem đáp án"`.
 *    - Lần làm lại sau khi đã xem đáp án (`seenAnswer = true` / `isRetry = true`):
 *      + KHÔNG BAO GIỜ tính là "đúng lần đầu" (`firstTryCorrect`),
 *      + KHÔNG nuôi IRT theta, KHÔNG kéo giãn lịch FSRS; ghi nhận tách biệt vào `seenAnswerRetry`.
 *
 * 2) YL-008 — Tách 3 nhóm kết quả luyện nói (Speaking):
 *    - `asrPassed`: ASR chấm đạt ngưỡng (≥70%).
 *    - `asrBelowThreshold`: ASR chấm dưới ngưỡng (<70%).
 *    - `ungraded`: không có ASR / tự luyện thu âm ("chưa chấm được") — KHÔNG tính là ĐẠT.
 */

export type PromptFeedbackTier = 1 | 2 | 3;

export type QuestionOutcomeCategory =
  | 'first-try-correct'
  | 'hint-assisted-correct'
  | 'seen-answer-retry'
  | 'incorrect'
  | 'ungraded-speaking';

export type SpeakingOutcomeKind = 'asr-passed' | 'asr-below-threshold' | 'ungraded';

export interface PromptFirstItemState {
  wrongAttempts: number;
  answerRevealed: boolean;
  eliminatedOptionValues: string[];
  lastTier: PromptFeedbackTier | null;
  lastHintMessage: string | null;
  isMcq: boolean;
  /** Câu này là bản retry sau khi người học đã thấy đáp án ở lượt trước. */
  isSeenAnswerRetryItem: boolean;
}

export interface EvaluateWrongAttemptInput {
  state: PromptFirstItemState;
  kind: string;
  userRaw?: string;
  expectedAnswer: string;
  expectedPinyin?: string;
  coachTipVi?: string;
  explainVi?: string;
  toneError?: boolean;
  toneNoteVi?: string;
  /** Gợi ý diff theo từng ký tự Hán (không lộ đáp án đúng) từ YL-033. */
  charDiffHintVi?: string;
  chosenOptionValue?: string;
  /** Cho phép tắt prompt-first ở chế độ thi xếp cấp (placement chấm 1 lần). */
  isPlacement?: boolean;
}

export interface EvaluateWrongAttemptResult {
  nextState: PromptFirstItemState;
  tier: PromptFeedbackTier;
  /** `false` ở nấc 1–2 (người học tự sửa tiếp, không lộ đáp án); `true` ở nấc 3 (mới lộ đáp án). */
  revealsAnswer: boolean;
  /** Thông điệp hiển thị cho người học — cam kết KHÔNG chứa `expectedAnswer` khi `revealsAnswer === false`. */
  hintVi: string;
  /** Nhãn cấp nấc phản hồi để hiển thị UI. */
  tierLabelVi: string;
  /** Phương án vừa bị loại (chỉ MCQ nấc 1). */
  eliminatedOptionValue?: string;
}

export const MCQ_QUESTION_KINDS = new Set<string>([
  'listen-meaning',
  'meaning-to-hanzi',
  'meaning-to-target',
  'listen-hanzi',
  'listen-target',
  'tone-identify',
  'tone-pair',
  'cloze-blank',
  'pattern-cloze',
  'radical-build',
]);

export const PRODUCTION_QUESTION_KINDS = new Set<string>([
  'word-bank',
  'translate-zh-vi',
  'translate-to-vi',
  'translate-to-target',
  'listen-tap',
]);

export function isMcqQuestionKind(kind: string): boolean {
  return MCQ_QUESTION_KINDS.has(kind);
}

export function createPromptFirstItemState(opts: {
  kind: string;
  isSeenAnswerRetryItem?: boolean;
}): PromptFirstItemState {
  return {
    wrongAttempts: 0,
    answerRevealed: false,
    eliminatedOptionValues: [],
    lastTier: null,
    lastHintMessage: null,
    isMcq: isMcqQuestionKind(opts.kind),
    isSeenAnswerRetryItem: Boolean(opts.isSeenAnswerRetryItem),
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripDiacriticsLower(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Đảm bảo chuỗi gợi ý ở nấc 1–2 KHÔNG BAO GIỜ vô tình làm lộ đáp án đúng (hoặc phiên âm đáp án).
 */
export function sanitizeHintAgainstAnswerLeak(
  rawHint: string,
  expectedAnswer: string,
  expectedPinyin?: string,
): string {
  let out = rawHint.trim();
  const secrets = [expectedAnswer, expectedPinyin]
    .filter((s): s is string => typeof s === 'string' && s.trim().length >= 2)
    .map((s) => s.trim());

  for (const secret of secrets) {
    const exactRe = new RegExp(escapeRegExp(secret), 'gi');
    out = out.replace(exactRe, '•••');
    // Kiểm tra thêm biến thể không dấu (Latin/Pinyin/Việt)
    const strippedSecret = stripDiacriticsLower(secret);
    if (strippedSecret.length >= 3 && /^[a-z0-9\s'-]+$/.test(strippedSecret)) {
      const strippedOut = stripDiacriticsLower(out);
      if (strippedOut.includes(strippedSecret)) {
        // Nếu vẫn còn dấu vết đáp án sau khi xóa dấu -> fallback sang gợi ý cấu trúc an toàn
        return '';
      }
    }
  }
  return out
    .replace(/•••(\s*•••)+/g, '•••')
    .replace(/\s*\(\s*•••\s*\)/g, '')
    .trim();
}

/**
 * Tạo gợi ý diff che kín đáp án (nấc 1 cho câu sản xuất/gõ phím/word-bank):
 * Chỉ giữ nguyên những ký tự/từ người học đã làm ĐÚNG và đánh dấu vị trí sai/thiếu bằng `□`,
 * tuyệt đối không điền ký tự của đáp án đúng vào chỗ sai.
 */
export function buildMaskedDiffHint(userRaw: string, expectedAnswer: string): {
  maskedPattern: string;
  matchedCount: number;
  expectedUnits: number;
  summaryVi: string;
} {
  const userClean = userRaw.trim();
  const expClean = expectedAnswer.trim();
  const hasSpaces = /\s/.test(expClean);

  const stripPunct = (s: string) => s.replace(/^[.,!?;:"'()—–-]+|[.,!?;:"'()—–-]+$/g, '').toLowerCase();
  const expTokens = hasSpaces
    ? expClean.split(/\s+/).filter(Boolean)
    : Array.from(expClean.replace(/[，。！？,.!?\s]/g, ''));
  const userTokens = hasSpaces
    ? userClean.split(/\s+/).filter(Boolean)
    : Array.from(userClean.replace(/[，。！？,.!?\s]/g, ''));

  const expectedUnits = Math.max(1, expTokens.length);
  const wrongPositions: number[] = [];
  let matchedCount = 0;

  let maskSlots: string[];
  if (hasSpaces) {
    // GỐC 4: Dùng LCS căn hàng theo từ cho câu dịch có khoảng trắng để thiếu 1 từ đầu vẫn tính đúng 5/6 từ sau (không rơi về 0/7!)
    const n = expTokens.length;
    const m = userTokens.length;
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      const ei = stripPunct(expTokens[i]);
      for (let j = m - 1; j >= 0; j--) {
        if (ei && ei === stripPunct(userTokens[j])) {
          dp[i][j] = 1 + dp[i + 1][j + 1];
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }
    const matchedExpIdx = new Map<number, string>();
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (stripPunct(expTokens[i]) && stripPunct(expTokens[i]) === stripPunct(userTokens[j])) {
        matchedExpIdx.set(i, userTokens[j]);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }
    maskSlots = expTokens.map((_tok, idx) => {
      const hit = matchedExpIdx.get(idx);
      if (hit !== undefined) {
        matchedCount += 1;
        return hit;
      }
      wrongPositions.push(idx + 1);
      return '□';
    });
  } else {
    maskSlots = expTokens.map((tok, i) => {
      const u = userTokens[i];
      if (u !== undefined && u.toLowerCase() === tok.toLowerCase()) {
        matchedCount += 1;
        return u;
      }
      wrongPositions.push(i + 1);
      return '□';
    });
  }

  const maskedPattern = maskSlots.join(hasSpaces ? ' ' : '');
  const lengthDiff = userTokens.length - expTokens.length;
  const lengthNote =
    lengthDiff < 0
      ? `Thiếu ${Math.abs(lengthDiff)} ${hasSpaces ? 'từ' : 'ký tự'}.`
      : lengthDiff > 0
        ? `Thừa ${lengthDiff} ${hasSpaces ? 'từ' : 'ký tự'}.`
        : '';

  const posNote =
    wrongPositions.length > 0
      ? `Kiểm tra lại vị trí số ${wrongPositions.slice(0, 4).join(', ')}${wrongPositions.length > 4 ? '…' : ''}.`
      : 'Kiểm tra lại trật tự và dấu câu.';

  const summaryVi = [
    `Khớp ${matchedCount}/${expectedUnits} phần (${maskedPattern}).`,
    lengthNote,
    posNote,
  ]
    .filter(Boolean)
    .join(' ');

  return { maskedPattern, matchedCount, expectedUnits, summaryVi };
}

/**
 * Tạo gợi ý metalinguistic ở nấc 2 (không lộ đáp án đúng):
 * Ưu tiên mẹo ngữ pháp/cấu trúc đã lọc sạch đáp án; nếu mẹo chứa đáp án thì sinh gợi ý cấu trúc an toàn.
 */
function buildMetalinguisticHint(input: EvaluateWrongAttemptInput): string {
  const safeCoach = input.coachTipVi
    ? sanitizeHintAgainstAnswerLeak(input.coachTipVi, input.expectedAnswer, input.expectedPinyin)
    : '';
  if (safeCoach && safeCoach.length >= 12 && !/^•+$/.test(safeCoach)) {
    return `Gợi ý ngữ pháp: ${safeCoach}`;
  }
  const expClean = input.expectedAnswer.trim();
  const hasSpaces = /\s/.test(expClean);
  const units = hasSpaces
    ? expClean.split(/\s+/).filter(Boolean).length
    : Array.from(expClean.replace(/[，。！？,.!?\s]/g, '')).length;
  if (input.toneError) {
    return `Gợi ý thanh điệu: Âm tiết đã khớp nhưng dấu thanh còn lệch — đọc nhẩm lại từng thanh điệu trong ${units} âm tiết rồi sửa lại nhé.`;
  }
  return `Gợi ý cấu trúc: Câu đích gồm ${units} ${hasSpaces ? 'từ' : 'ký tự chính'}. Hãy đối chiếu lại trật tự Chủ ngữ – Động từ – Tân ngữ và thử sửa thêm một lần nữa.`;
}

/**
 * Đánh giá 1 lần trả lời sai theo cơ chế Prompt-First 3 nấc (YL-005).
 */
export function evaluateWrongAttemptPrompt(input: EvaluateWrongAttemptInput): EvaluateWrongAttemptResult {
  const prev = input.state;
  const wrongAttempts = prev.wrongAttempts + 1;
  const eliminated = [...prev.eliminatedOptionValues];

  // Thi xếp cấp (placement) hoặc câu retry đã xem đáp án từ trước -> chấm 1 lần, không vòng nấc dài
  if (input.isPlacement || prev.isSeenAnswerRetryItem) {
    const nextState: PromptFirstItemState = {
      ...prev,
      wrongAttempts,
      answerRevealed: true,
      eliminatedOptionValues: eliminated,
      lastTier: 3,
      lastHintMessage: input.explainVi ?? 'Xem lại đáp án và thử ghi nhớ cho lần ôn sau.',
    };
    return {
      nextState,
      tier: 3,
      revealsAnswer: true,
      hintVi: nextState.lastHintMessage ?? '',
      tierLabelVi: 'Nấc 3 · Đối chiếu đáp án',
    };
  }

  // Nhánh 1: Trắc nghiệm (MCQ) — cho chọn lại 1 lần trước khi lộ đáp án
  if (prev.isMcq) {
    if (wrongAttempts === 1) {
      const elimVal = input.chosenOptionValue;
      if (elimVal && !eliminated.includes(elimVal)) {
        eliminated.push(elimVal);
      }
      const hintVi =
        'Chưa đúng — phương án bạn vừa chọn đã được loại bỏ. Hãy nghe/đọc kỹ lại và chọn lại 1 lần nữa nhé!';
      const nextState: PromptFirstItemState = {
        ...prev,
        wrongAttempts,
        answerRevealed: false,
        eliminatedOptionValues: eliminated,
        lastTier: 1,
        lastHintMessage: hintVi,
      };
      return {
        nextState,
        tier: 1,
        revealsAnswer: false,
        hintVi,
        tierLabelVi: 'Nấc 1 · Thử chọn lại (chưa lộ đáp án)',
        eliminatedOptionValue: elimVal,
      };
    }

    // Sai lần 2 ở MCQ -> Nấc 3: lộ đáp án + đánh dấu seenAnswer
    const nextState: PromptFirstItemState = {
      ...prev,
      wrongAttempts,
      answerRevealed: true,
      eliminatedOptionValues: eliminated,
      lastTier: 3,
      lastHintMessage: input.explainVi ?? 'Hãy xem kỹ đáp án chuẩn bên dưới.',
    };
    return {
      nextState,
      tier: 3,
      revealsAnswer: true,
      hintVi: nextState.lastHintMessage ?? '',
      tierLabelVi: 'Nấc 3 · Đáp án chuẩn (đã xem đáp án)',
    };
  }

  // Nhánh 2: Sản xuất / Gõ phím / Word-bank — 3 nấc chuẩn Prompt-First
  if (wrongAttempts === 1) {
    let hintVi: string;
    if (input.toneError) {
      const safeToneNote = input.toneNoteVi
        ? sanitizeHintAgainstAnswerLeak(input.toneNoteVi, input.expectedAnswer, input.expectedPinyin)
        : '';
      hintVi =
        safeToneNote ||
        'Đúng phần âm tiết nhưng lệch dấu thanh điệu — kiểm tra lại thanh 1/2/3/4 (hoặc biến điệu) và sửa lại nhé.';
    } else if (input.charDiffHintVi) {
      const safeCharDiff = sanitizeHintAgainstAnswerLeak(
        input.charDiffHintVi,
        input.expectedAnswer,
        input.expectedPinyin,
      );
      hintVi = safeCharDiff || `Chưa khớp hoàn toàn: ${buildMaskedDiffHint(input.userRaw ?? '', input.expectedAnswer).summaryVi} Hãy tự sửa lại nhé!`;
    } else {
      const diff = buildMaskedDiffHint(input.userRaw ?? '', input.expectedAnswer);
      hintVi = `Chưa khớp hoàn toàn: ${diff.summaryVi} Hãy tự sửa lại nhé!`;
    }
    const nextState: PromptFirstItemState = {
      ...prev,
      wrongAttempts,
      answerRevealed: false,
      eliminatedOptionValues: eliminated,
      lastTier: 1,
      lastHintMessage: hintVi,
    };
    return {
      nextState,
      tier: 1,
      revealsAnswer: false,
      hintVi,
      tierLabelVi: 'Nấc 1 · Định vị lỗi (chưa lộ đáp án)',
    };
  }

  if (wrongAttempts === 2) {
    const hintVi = buildMetalinguisticHint(input);
    const nextState: PromptFirstItemState = {
      ...prev,
      wrongAttempts,
      answerRevealed: false,
      eliminatedOptionValues: eliminated,
      lastTier: 2,
      lastHintMessage: hintVi,
    };
    return {
      nextState,
      tier: 2,
      revealsAnswer: false,
      hintVi,
      tierLabelVi: 'Nấc 2 · Gợi ý quy tắc (chưa lộ đáp án)',
    };
  }

  // Sai lần 3 -> Nấc 3: mới lộ đáp án + đánh dấu seenAnswer
  const nextState: PromptFirstItemState = {
    ...prev,
    wrongAttempts,
    answerRevealed: true,
    eliminatedOptionValues: eliminated,
    lastTier: 3,
    lastHintMessage: input.explainVi ?? 'Hãy xem kỹ đáp án chuẩn bên dưới.',
  };
  return {
    nextState,
    tier: 3,
    revealsAnswer: true,
    hintVi: nextState.lastHintMessage ?? '',
    tierLabelVi: 'Nấc 3 · Đáp án chuẩn (đã xem đáp án)',
  };
}

/**
 * Xác định loại kết quả của câu vừa hoàn thành đúng:
 * - Nếu là retry sau khi đã xem đáp án (`isSeenAnswerRetryItem` hoặc `answerRevealed`) -> `'seen-answer-retry'` (KHÔNG tính đạt lần đầu/IRT/FSRS!)
 * - Nếu đúng sau khi đã nhận gợi ý nấc 1–2 (chưa lộ đáp án) -> `'hint-assisted-correct'`
 * - Nếu đúng ngay lần đầu (`wrongAttempts === 0`) -> `'first-try-correct'`
 */
export function classifyCorrectOutcome(state: PromptFirstItemState): 'first-try-correct' | 'hint-assisted-correct' | 'seen-answer-retry' {
  if (state.isSeenAnswerRetryItem || state.answerRevealed) {
    return 'seen-answer-retry';
  }
  if (state.wrongAttempts > 0) {
    return 'hint-assisted-correct';
  }
  return 'first-try-correct';
}

export interface SessionOutcomeSummary {
  /** Tổng số câu gốc đã chấm (không cộng dồn retry đã xem đáp án hay câu nói chưa chấm được). */
  gradedFirstPassCount: number;
  /** Đúng ngay lần đầu tiên (không sai, không cần gợi ý). */
  firstTryCorrect: number;
  /** Tự sửa đúng sau gợi ý nấc 1–2 (chưa lộ đáp án). */
  hintAssistedCorrect: number;
  /** Sai ở lượt gốc (đã lộ đáp án ở nấc 3). */
  incorrect: number;
  /** Số lượt làm lại sau khi đã xem đáp án ("đã xem đáp án") — tách riêng, không tính đạt lần đầu. */
  seenAnswerRetryCorrect: number;
  seenAnswerRetryIncorrect: number;
  /** Thống kê nói tách 3 loại bắt buộc theo YL-008. */
  speaking: {
    asrPassed: number;
    asrBelowThreshold: number;
    ungraded: number;
  };
  /** Tỉ lệ đúng lần đầu (%) chỉ tính trên câu chấm thật (`firstTryCorrect / gradedFirstPassCount`). */
  firstTryAccuracyPct: number;
  /** Tỉ lệ tự sửa được trước khi lộ đáp án (%) = `(firstTryCorrect + hintAssistedCorrect) / gradedFirstPassCount`. */
  selfSolvedAccuracyPct: number;
  /** Tỉ lệ câu nói chưa chấm được trên tổng số câu nói (%). */
  ungradedSpeakingPct: number;
}

export class SessionOutcomeTracker {
  private firstTryCorrect = 0;
  private hintAssistedCorrect = 0;
  private incorrect = 0;
  private seenAnswerRetryCorrect = 0;
  private seenAnswerRetryIncorrect = 0;
  private speakingAsrPassed = 0;
  private speakingAsrBelow = 0;
  private speakingUngraded = 0;

  recordQuestionOutcome(outcome: QuestionOutcomeCategory, ok = true): void {
    switch (outcome) {
      case 'first-try-correct':
        this.firstTryCorrect += 1;
        break;
      case 'hint-assisted-correct':
        this.hintAssistedCorrect += 1;
        break;
      case 'incorrect':
        this.incorrect += 1;
        break;
      case 'seen-answer-retry':
        if (ok) this.seenAnswerRetryCorrect += 1;
        else this.seenAnswerRetryIncorrect += 1;
        break;
      case 'ungraded-speaking':
        this.speakingUngraded += 1;
        break;
    }
  }

  recordSpeaking(kind: SpeakingOutcomeKind): void {
    if (kind === 'asr-passed') this.speakingAsrPassed += 1;
    else if (kind === 'asr-below-threshold') this.speakingAsrBelow += 1;
    else this.speakingUngraded += 1;
  }

  getSummary(): SessionOutcomeSummary {
    const gradedFirstPassCount = this.firstTryCorrect + this.hintAssistedCorrect + this.incorrect;
    const firstTryAccuracyPct =
      gradedFirstPassCount > 0 ? Math.round((this.firstTryCorrect / gradedFirstPassCount) * 100) : 0;
    const selfSolvedAccuracyPct =
      gradedFirstPassCount > 0
        ? Math.round(((this.firstTryCorrect + this.hintAssistedCorrect) / gradedFirstPassCount) * 100)
        : 0;
    const totalSpeaking = this.speakingAsrPassed + this.speakingAsrBelow + this.speakingUngraded;
    const ungradedSpeakingPct =
      totalSpeaking > 0 ? Math.round((this.speakingUngraded / totalSpeaking) * 100) : 0;

    return {
      gradedFirstPassCount,
      firstTryCorrect: this.firstTryCorrect,
      hintAssistedCorrect: this.hintAssistedCorrect,
      incorrect: this.incorrect,
      seenAnswerRetryCorrect: this.seenAnswerRetryCorrect,
      seenAnswerRetryIncorrect: this.seenAnswerRetryIncorrect,
      speaking: {
        asrPassed: this.speakingAsrPassed,
        asrBelowThreshold: this.speakingAsrBelow,
        ungraded: this.speakingUngraded,
      },
      firstTryAccuracyPct,
      selfSolvedAccuracyPct,
      ungradedSpeakingPct,
    };
  }
}

export interface SessionProgressDisplay {
  pct: number;
  label: string;
  isRetryPhase: boolean;
  plannedTotal: number;
}

/**
 * Chuẩn hoá thanh tiến độ & nhãn câu hỏi cho mọi phiên học (D6b):
 * - Cố định `plannedTotal` ban đầu của phiên; tuyệt đối KHÔNG đổi mẫu số `/6` thành `/7`, `/8` giữa chừng
 *   khi phát sinh lượt ôn lại / làm lại (`queue.push`).
 * - Khi bước sang phần câu ôn lại cuối phiên (`currentIndex >= plannedTotal`), hiển thị rõ `"Ôn lại k/m"`
 *   và giữ thanh tiến độ ở mốc 96–98% cho tới khi hoàn tất.
 */
export function formatSessionProgressLabel(opts: {
  currentIndex: number;
  plannedTotal: number;
  queueLength: number;
  answeredCurrent?: boolean;
  minPct?: number;
  maxPct?: number;
}): SessionProgressDisplay {
  const safePlanned = Math.max(1, Math.floor(opts.plannedTotal));
  const safeQueueLen = Math.max(safePlanned, Math.floor(opts.queueLength));
  const idx = Math.max(0, Math.floor(opts.currentIndex));
  const minPct = opts.minPct ?? 5;
  const maxPct = opts.maxPct ?? 98;

  if (idx >= safePlanned) {
    const retryTotal = Math.max(1, safeQueueLen - safePlanned);
    const retryPos = Math.min(retryTotal, idx - safePlanned + 1);
    return {
      pct: maxPct,
      label: `Ôn lại ${retryPos}/${retryTotal}`,
      isRetryPhase: true,
      plannedTotal: safePlanned,
    };
  }

  const pct = Math.min(
    maxPct,
    Math.max(minPct, Math.round(((idx + (opts.answeredCurrent ? 1 : 0)) / safePlanned) * 100)),
  );
  return {
    pct,
    label: `${idx + 1}/${safePlanned}`,
    isRetryPhase: false,
    plannedTotal: safePlanned,
  };
}

export interface UnifiedSessionMetrics {
  /** Tổng câu được chấm thật ở lượt gốc (không gồm câu bỏ qua mic/loa hay retry sau khi xem đáp án). */
  gradedCount: number;
  /** Số câu vượt qua trước khi lộ đáp án (`firstTryCorrect + hintAssistedCorrect`). */
  solvedCount: number;
  /** Số câu đúng ngay lần đầu. */
  firstTryCorrect: number;
  /** Tỉ lệ chính xác tổng thể (%) trên câu được chấm thật — LUÔN >= `firstTryAccuracyPct`. */
  accuracyPct: number;
  /** Tỉ lệ đúng lần đầu (%) trên cùng mẫu số `gradedCount`. */
  firstTryAccuracyPct: number;
  /** Số câu bỏ qua (không tính là sai vào mẫu số chính xác). */
  skippedCount: number;
}

/**
 * Nguồn số liệu thống nhất cho màn hình kết quả (D7):
 * - Đảm bảo bất biến toán học `firstTryAccuracyPct <= accuracyPct` (không bao giờ xảy ra mâu thuẫn
 *   vừa hiện `"Chính xác 86%"` vừa hiện `"Đúng lần đầu 12/12 (100%)"` do cộng lẫn `skippedCount`).
 */
export function computeUnifiedSessionMetrics(
  outcome: SessionOutcomeSummary,
  opts?: { skippedCount?: number; fallbackAttempts?: number; fallbackCorrect?: number },
): UnifiedSessionMetrics {
  const skippedCount = Math.max(0, Math.floor(opts?.skippedCount ?? 0));
  if (outcome.gradedFirstPassCount > 0) {
    const solvedCount = outcome.firstTryCorrect + outcome.hintAssistedCorrect;
    const accuracyPct = Math.max(
      outcome.firstTryAccuracyPct,
      Math.min(100, outcome.selfSolvedAccuracyPct),
    );
    return {
      gradedCount: outcome.gradedFirstPassCount,
      solvedCount,
      firstTryCorrect: outcome.firstTryCorrect,
      accuracyPct,
      firstTryAccuracyPct: outcome.firstTryAccuracyPct,
      skippedCount,
    };
  }
  const fbAttempts = Math.max(0, Math.floor(opts?.fallbackAttempts ?? 0));
  const fbCorrect = Math.max(0, Math.min(fbAttempts, Math.floor(opts?.fallbackCorrect ?? 0)));
  const fbPct = fbAttempts > 0 ? Math.round((fbCorrect / fbAttempts) * 100) : 0;
  return {
    gradedCount: fbAttempts,
    solvedCount: fbCorrect,
    firstTryCorrect: fbCorrect,
    accuracyPct: fbPct,
    firstTryAccuracyPct: fbPct,
    skippedCount,
  };
}
