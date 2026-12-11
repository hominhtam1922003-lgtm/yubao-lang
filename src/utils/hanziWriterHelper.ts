/**
 * Cấu hình & Vòng đời chuẩn cho HanziWriter (`hanziWriterHelper.ts`):
 * - Hiệu chỉnh ngưỡng nhận diện nét cân bằng (đúng thứ tự + đúng chiều nét, không quá khắt khe gây kẹt trên chuột/cảm ứng).
 * - Khi bấm "Xem nét mẫu", tự động mở lại chế độ viết (`quiz`) sau khi chiếu xong thay vì để `animateCharacter()` hủy vĩnh viễn.
 * - Có fallback tự đổi sang Giản thể và bắt lỗi tải JSON nét viết an toàn (không unhandled rejection).
 */
import HanziWriter from 'hanzi-writer';
import { toSimplifiedHanzi } from './hanziScript';

export interface ManagedHanziQuizOptions {
  targetEl: HTMLElement;
  char: string;
  size?: number;
  padding?: number;
  showOutline?: boolean;
  strokeColor?: string;
  radicalColor?: string;
  outlineColor?: string;
  highlightColor?: string;
  drawingColor?: string;
  /** Mặc định 1.0 khi có nét mờ (chuẩn HanziWriter), 1.18 khi viết tự nhớ không nét mờ. */
  leniency?: number;
  averageDistanceThreshold?: number;
  onMistake?: (st: { strokeNum: number; mistakesOnStroke: number; totalMistakes: number; strokesRemaining: number }) => void;
  onCorrectStroke?: (st: { strokeNum: number; mistakesOnStroke: number; totalMistakes: number; strokesRemaining: number }) => void;
  onComplete?: (summary: { character: string; totalMistakes: number }) => void;
  onLoadError?: (err: unknown) => void;
  autoStartQuiz?: boolean;
}

export interface ManagedHanziWriter {
  writer: HanziWriter;
  startQuiz: () => void;
  animateAndResume: (onStart?: () => void, onDone?: () => void) => void;
  dispose: () => void;
}

export function getCalibratedStrokeOptions(showOutline: boolean): {
  leniency: number;
  averageDistanceThreshold: number;
  acceptBackwardsStrokes: boolean;
  markStrokeCorrectAfterMisses: false;
  showHintAfterMisses: number;
} {
  return {
    leniency: showOutline ? 1.15 : 1.35,
    averageDistanceThreshold: 350,
    acceptBackwardsStrokes: false,
    markStrokeCorrectAfterMisses: false,
    showHintAfterMisses: 2,
  };
}

export function createManagedHanziWriter(opts: ManagedHanziQuizOptions): ManagedHanziWriter {
  const size = opts.size ?? 244;
  const padding = opts.padding ?? 16;
  const showOutline = opts.showOutline ?? true;
  const calibrated = getCalibratedStrokeOptions(showOutline);
  const leniency = opts.leniency ?? calibrated.leniency;
  const averageDistanceThreshold = opts.averageDistanceThreshold ?? calibrated.averageDistanceThreshold;
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');

  let disposed = false;
  let completed = false;
  let animating = false;
  let charDataReady = false;
  let pendingQuiz = opts.autoStartQuiz !== false;
  let pendingAnimate: { onStart?: () => void; onDone?: () => void } | null = null;

  opts.targetEl.innerHTML = '';
  // Lỗi 152: Đặt nét mờ nền sẵn ngay khi showOutline=true để ô tập viết Kanji/Hán tự KHÔNG bao giờ trắng trơn lúc tải stroke JSON
  let ghostEl: HTMLSpanElement | null = null;
  if (showOutline) {
    if (!opts.targetEl.style.position) {
      opts.targetEl.style.position = 'relative';
    }
    ghostEl = document.createElement('span');
    ghostEl.setAttribute('data-hw-ghost-outline', opts.char);
    ghostEl.setAttribute('aria-hidden', 'true');
    ghostEl.textContent = opts.char;
    ghostEl.style.cssText =
      `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;user-select:none;font-size:${Math.round(size * 0.72)}px;line-height:1;color:${opts.outlineColor ?? '#64748B'};opacity:0.28;z-index:0;`;
    opts.targetEl.appendChild(ghostEl);
  }

  const startQuizNow = () => {
    if (disposed || completed) return;
    if (showOutline) {
      try {
        writer.showOutline({ duration: 0 });
      } catch {
        // ignore mock/pre-ready
      }
    }
    writer.quiz({
      leniency,
      averageDistanceThreshold,
      acceptBackwardsStrokes: calibrated.acceptBackwardsStrokes,
      markStrokeCorrectAfterMisses: calibrated.markStrokeCorrectAfterMisses,
      showHintAfterMisses: calibrated.showHintAfterMisses,
      onMistake: (st) => {
        if (!disposed) opts.onMistake?.(st);
      },
      onCorrectStroke: (st) => {
        if (!disposed) opts.onCorrectStroke?.(st);
      },
      onComplete: (summary) => {
        if (disposed) return;
        completed = true;
        opts.onComplete?.(summary);
      },
    });
  };

  const writer = HanziWriter.create(opts.targetEl, opts.char, {
    width: size,
    height: size,
    padding,
    showOutline,
    showCharacter: false,
    strokeColor: opts.strokeColor ?? '#0F172A',
    radicalColor: opts.radicalColor ?? '#10B981',
    outlineColor: opts.outlineColor ?? '#94A3B8',
    highlightColor: opts.highlightColor ?? '#10B981',
    drawingColor: opts.drawingColor ?? '#0EA5E9',
    drawingWidth: 16,
    leniency,
    averageDistanceThreshold,
    acceptBackwardsStrokes: calibrated.acceptBackwardsStrokes,
    markStrokeCorrectAfterMisses: calibrated.markStrokeCorrectAfterMisses,
    showHintAfterMisses: calibrated.showHintAfterMisses,
    charDataLoader: (char, onComplete, onError) => {
      const simplified = toSimplifiedHanzi(char);
      const tryLoad = (c: string) =>
        fetch(`${base}strokes/${encodeURIComponent(c)}.json`).then(async (res) => {
          if (!res.ok) throw new Error(`Thiếu dữ liệu nét viết cho chữ ${c}`);
          const json = (await res.json()) as { strokes?: string[]; medians?: number[][][] };
          if (!json || !Array.isArray(json.strokes) || json.strokes.length === 0 || !Array.isArray(json.medians)) {
            throw new Error(`Dữ liệu nét viết không hợp lệ cho chữ ${c}`);
          }
          return json as { strokes: string[]; medians: number[][][] };
        });
      void tryLoad(char)
        .catch((firstErr) => (simplified && simplified !== char ? tryLoad(simplified) : Promise.reject(firstErr)))
        .then((data) => {
          if (!disposed) onComplete(data);
        })
        .catch((err) => {
          if (!disposed) onError(err);
        });
    },
    onLoadCharDataSuccess: () => {
      if (disposed) return;
      charDataReady = true;
      if (ghostEl) {
        ghostEl.style.opacity = '0';
      }
      if (showOutline) {
        try {
          writer.showOutline({ duration: 0 });
        } catch {
          // ignore
        }
      }
      if (pendingAnimate) {
        const queued = pendingAnimate;
        pendingAnimate = null;
        pendingQuiz = false;
        runAnimateAndResume(queued.onStart, queued.onDone);
      } else if (pendingQuiz) {
        pendingQuiz = false;
        startQuizNow();
      }
    },
    onLoadCharDataError: (err) => {
      if (!disposed) opts.onLoadError?.(err);
    },
  });

  const startQuiz = () => {
    if (disposed) return;
    completed = false;
    if (!charDataReady) {
      pendingQuiz = true;
      return;
    }
    startQuizNow();
  };

  const runAnimateAndResume = (onStart?: () => void, onDone?: () => void) => {
    if (disposed || animating) return;
    if (!charDataReady) {
      pendingAnimate = { onStart, onDone };
      onStart?.();
      return;
    }
    animating = true;
    completed = false;
    try {
      writer.cancelQuiz();
    } catch {
      // ignore
    }
    onStart?.();
    void writer
      .animateCharacter({
        onComplete: () => {
          animating = false;
          if (disposed) return;
          startQuiz();
          onDone?.();
        },
      })
      .catch(() => {
        animating = false;
        if (!disposed) startQuiz();
      });
  };

  if (opts.autoStartQuiz !== false && charDataReady) {
    pendingQuiz = false;
    startQuizNow();
  }

  return {
    writer,
    startQuiz,
    animateAndResume: runAnimateAndResume,
    dispose() {
      disposed = true;
      try {
        writer.cancelQuiz();
      } catch {
        // ignore
      }
    },
  };
}
