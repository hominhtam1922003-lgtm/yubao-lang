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

  opts.targetEl.innerHTML = '';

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
        fetch(`${base}strokes/${encodeURIComponent(c)}.json`).then((res) => {
          if (!res.ok) throw new Error(`Thiếu dữ liệu nét viết cho chữ ${c}`);
          return res.json();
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
      if (showOutline) {
        try {
          writer.showOutline({ duration: 0 });
        } catch {
          // ignore
        }
      }
      if (pendingQuiz) {
        pendingQuiz = false;
        startQuizNow();
      }
    },
    onLoadCharDataError: (err) => {
      if (!disposed) opts.onLoadError?.(err);
    },
  });

  const startQuiz = () => {
    if (disposed || completed) return;
    if (!charDataReady) {
      pendingQuiz = true;
      return;
    }
    startQuizNow();
  };

  if (opts.autoStartQuiz !== false && charDataReady) {
    pendingQuiz = false;
    startQuizNow();
  }

  return {
    writer,
    startQuiz,
    animateAndResume(onStart?: () => void, onDone?: () => void) {
      if (disposed || animating) return;
      animating = true;
      onStart?.();
      void writer
        .animateCharacter({
          onComplete: () => {
            animating = false;
            if (disposed) return;
            if (!completed) {
              startQuiz();
            }
            onDone?.();
          },
        })
        .catch(() => {
          animating = false;
          if (!disposed && !completed) startQuiz();
        });
    },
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
