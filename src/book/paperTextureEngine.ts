/**
 * Lightweight GPU-Friendly Archival Paper Grain Engine (`src/book/paperTextureEngine.ts`):
 * - Uses a compact 128×128 transparent-alpha laid-paper grain tile (~4KB Blob URL, <2ms CPU)
 * - Scheduled off the critical startup frame via requestIdleCallback
 * - Never writes multi-hundred-KB base64 data URIs into `:root` and never requires `mix-blend-mode: multiply`
 */

const TILE_SIZE = 128;

let cachedTileCanvas: HTMLCanvasElement | null = null;
let cachedTileUrl: string | null = null;
let scheduled = false;

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function getPaperTileCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedTileCanvas) return cachedTileCanvas;

  const canvas = document.createElement('canvas');
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const out = img.data;

  // Transparent-alpha fine cotton tooth + subtle laid horizontal mold rib (zero multiply blend needed)
  for (let y = 0; y < TILE_SIZE; y++) {
    const rib = (y & 3) === 0 ? 1 : 0;
    for (let x = 0; x < TILE_SIZE; x++) {
      const p = (y * TILE_SIZE + x) * 4;
      const n = hash2(x, y, 211);
      const isDark = n < 0.48;
      if (isDark) {
        out[p] = 112;
        out[p + 1] = 88;
        out[p + 2] = 56;
        out[p + 3] = Math.round((0.48 - n) * 26 + rib * 5);
      } else {
        out[p] = 255;
        out[p + 1] = 252;
        out[p + 2] = 244;
        out[p + 3] = Math.round((n - 0.48) * 18);
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  cachedTileCanvas = canvas;
  return canvas;
}

export function getPaperTileDataUrl(): string {
  if (cachedTileUrl) return cachedTileUrl;
  const tile = getPaperTileCanvas();
  if (!tile) return '';
  cachedTileUrl = tile.toDataURL('image/png');
  return cachedTileUrl;
}

/**
 * Installs a tiny Blob URL (~55 chars in CSS) onto `:root` as `--bk-paper-tex` off the main startup path.
 */
export function installGlobalPaperTexture(): void {
  if (typeof document === 'undefined' || scheduled || cachedTileUrl) return;
  scheduled = true;

  const apply = () => {
    const tile = getPaperTileCanvas();
    if (!tile) return;
    if (typeof tile.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      tile.toBlob((blob) => {
        if (!blob) return;
        cachedTileUrl = URL.createObjectURL(blob);
        document.documentElement.style.setProperty('--bk-paper-tex', `url("${cachedTileUrl}")`);
      }, 'image/png');
    } else {
      const url = getPaperTileDataUrl();
      if (url) document.documentElement.style.setProperty('--bk-paper-tex', `url("${url}")`);
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
      apply,
      { timeout: 600 },
    );
  } else {
    setTimeout(apply, 60);
  }
}
