/**
 * Bộ nạp manifest biên độ sóng âm 64 cột tĩnh (`public/audio/{lang}/peaks-s{1..4}.json`) — YL-154(d).
 *
 * Chỉ đọc tệp JSON tài nguyên tĩnh cục bộ cùng origin (tương tự `contentLoader.ts`);
 * tuyệt đối không gửi âm thanh hay dữ liệu người học ra mạng (`D-13`).
 */
import type { ActiveLanguage } from './db';

export const REFERENCE_PEAKS_BAR_COUNT = 64;

interface PeaksManifestPayload {
  version?: number;
  lang?: string;
  stage?: number;
  bars?: number;
  items?: Record<string, number[]>;
}

const PEAKS_MANIFEST_STAGES = [1, 2, 3, 4] as const;
const peaksStageCache = new Map<string, Promise<Record<string, number[]> | null>>();

function normalizePeaksAudioKey(audioRelPath: string): string {
  let clean = audioRelPath.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  const base = (import.meta.env.BASE_URL || '/').replace(/^\/+|\/+$/g, '');
  if (base && clean.startsWith(`${base}/`)) {
    clean = clean.slice(base.length + 1);
  }
  return clean;
}

function fetchPeaksStageManifest(
  lang: ActiveLanguage,
  stage: number,
): Promise<Record<string, number[]> | null> {
  const cacheKey = `${lang}:s${stage}`;
  const cached = peaksStageCache.get(cacheKey);
  if (cached) return cached;

  const loader = (async (): Promise<Record<string, number[]> | null> => {
    if (typeof fetch !== 'function') return null;
    try {
      const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
      const url = `${base}/audio/${lang}/peaks-s${stage}.json`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const json = (await res.json()) as PeaksManifestPayload;
      if (!json || typeof json.items !== 'object' || json.items === null) return null;
      return json.items;
    } catch {
      return null;
    }
  })();

  peaksStageCache.set(cacheKey, loader);
  return loader;
}

/**
 * Tải mảng 64 cột biên độ thật đã trích offline từ `public/audio/{lang}/peaks-s{1..4}.json`.
 * Cache từng manifest theo `lang:stage` trong bộ nhớ để không tải lặp; trả `null` nếu không khớp kho thật.
 */
export async function loadReferencePeaks64(
  lang: ActiveLanguage,
  audioRelPath?: string,
): Promise<number[] | null> {
  if (!audioRelPath) return null;
  const normalizedKey = normalizePeaksAudioKey(audioRelPath);
  if (!normalizedKey) return null;

  for (const stage of PEAKS_MANIFEST_STAGES) {
    const items = await fetchPeaksStageManifest(lang, stage);
    if (!items) continue;
    const raw = items[normalizedKey] ?? items[`/${normalizedKey}`];
    if (Array.isArray(raw) && raw.length === REFERENCE_PEAKS_BAR_COUNT) {
      return raw.map((v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0))));
    }
  }
  return null;
}

/** Xoá cache manifest sóng âm — chỉ dùng cho test tự động. */
export function resetReferencePeaksCacheForTests(): void {
  peaksStageCache.clear();
}
