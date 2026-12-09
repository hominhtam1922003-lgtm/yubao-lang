/**
 * Đường cong cao độ SVG chuẩn 5 bậc Triệu Nguyên Nhậm (`ToneContourSvg.ts` — YL-142 / D-07):
 * - Theo `SPEC-THANH-DIEU.md` Mục 2.2: đường cao độ (pitch contour) là tín hiệu thị giác CHÍNH;
 *   tô màu chỉ là phụ trợ và MẶC ĐỊNH TẮT (`showColor = false`) trong bài luyện tai để tránh hiệu ứng dư thừa / rò đáp án.
 * - Hỗ trợ đủ 6 hình dáng: `'55'` (T1), `'35'` (T2), `'214'` (T3 đầy đủ), `'21'` (nửa thanh 3), `'51'` (T4), `'dot'` (thanh nhẹ).
 */
import type { ToneContourShape, ToneDigit } from '../services/toneBreakdown';

const SHAPE_META: Record<
  Exclude<ToneContourShape, 'none'>,
  { labelVi: string; chao: string; accentColor: string }
> = {
  '55': { labelVi: 'Thanh 1 (cao ngang)', chao: '55', accentColor: '#0284C7' },
  '35': { labelVi: 'Thanh 2 (đi lên)', chao: '35', accentColor: '#D97706' },
  '214': { labelVi: 'Thanh 3 đầy đủ (xuống rồi lên)', chao: '214', accentColor: '#059669' },
  '21': { labelVi: 'Nửa thanh 3 (hạ thấp ngắn)', chao: '21', accentColor: '#0D9488' },
  '51': { labelVi: 'Thanh 4 (rơi dứt khoát)', chao: '51', accentColor: '#E11D48' },
  dot: { labelVi: 'Thanh nhẹ (ngắn lướt)', chao: '•', accentColor: '#64748B' },
};

export function toneDigitToContourShape(tone: ToneDigit, halfThird = false): ToneContourShape {
  if (tone === 1) return '55';
  if (tone === 2) return '35';
  if (tone === 3) return halfThird ? '21' : '214';
  if (tone === 4) return '51';
  return 'dot';
}

/**
 * Vẽ SVG đường cao độ 5 bậc Triệu Nguyên Nhậm (`viewBox="0 0 48 32"`).
 * Mặc định `showColor = false` (nét trung tính theo màu chữ) để tuân thủ luật chống dư thừa `D-07`.
 */
export function renderToneContourSvg(
  shape: ToneContourShape,
  opts?: { width?: number; height?: number; showColor?: boolean; ariaLabel?: string },
): string {
  if (shape === 'none') return '';
  const width = opts?.width ?? 48;
  const height = opts?.height ?? 32;
  const meta = SHAPE_META[shape];
  const stroke = opts?.showColor ? meta.accentColor : 'currentColor';
  const label = opts?.ariaLabel ?? `${meta.labelVi} (${meta.chao})`;

  // 5 đường kẻ ngang mờ biểu diễn thang 5 bậc Triệu Nguyên Nhậm (1..5)
  const grid = `
    <line x1="4" y1="6" x2="44" y2="6" stroke="currentColor" stroke-opacity="0.14" stroke-width="0.8"/>
    <line x1="4" y1="11.5" x2="44" y2="11.5" stroke="currentColor" stroke-opacity="0.10" stroke-width="0.8"/>
    <line x1="4" y1="17" x2="44" y2="17" stroke="currentColor" stroke-opacity="0.10" stroke-width="0.8"/>
    <line x1="4" y1="22.5" x2="44" y2="22.5" stroke="currentColor" stroke-opacity="0.10" stroke-width="0.8"/>
    <line x1="4" y1="28" x2="44" y2="28" stroke="currentColor" stroke-opacity="0.14" stroke-width="0.8"/>
  `;

  let pathHtml = '';
  if (shape === '55') {
    pathHtml = `<path d="M 6 6 L 42 6" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else if (shape === '35') {
    pathHtml = `<path d="M 6 18 Q 24 14 42 6" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else if (shape === '214') {
    pathHtml = `<path d="M 6 22 Q 20 30 42 12" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else if (shape === '21') {
    // Nửa thanh 3: hạ thấp ngắn, nét đứt nhẹ ở đuôi không hất lên
    pathHtml = `
      <path d="M 6 22 Q 24 29 36 27.5" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M 36 27.5 L 42 27" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="2.5 2.5" stroke-opacity="0.7"/>
    `;
  } else if (shape === '51') {
    pathHtml = `<path d="M 6 6 L 42 28" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else {
    pathHtml = `<circle cx="24" cy="18" r="3.2" fill="${stroke}"/>`;
  }

  return `<svg data-tone-contour-svg="${shape}" viewBox="0 0 48 32" width="${width}" height="${height}" role="img" aria-label="${label}" style="display:inline-block;vertical-align:middle;overflow:visible;">${grid}${pathHtml}</svg>`;
}

/** Vẽ cặp 2 đường cao độ liền nhau cho câu hỏi cặp thanh `a-b` (vd `2-3`, `3-2`), mặc định trung tính không rò màu. */
export function renderTonePairContourSvg(
  pair: string,
  opts?: { showColor?: boolean },
): string {
  const [aRaw, bRaw] = pair.split('-').map((n) => Number(n) as ToneDigit);
  if (!aRaw || !bRaw) return '';
  const shapeA = toneDigitToContourShape(aRaw, aRaw === 3 && bRaw !== 3);
  const shapeB = toneDigitToContourShape(bRaw, false);
  return `
    <span data-tone-pair-contour="${pair}" style="display:inline-flex;align-items:center;gap:4px;">
      ${renderToneContourSvg(shapeA, { width: 40, height: 28, showColor: opts?.showColor ?? false })}
      ${renderToneContourSvg(shapeB, { width: 40, height: 28, showColor: opts?.showColor ?? false })}
    </span>
  `;
}
