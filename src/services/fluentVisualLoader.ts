/**
 * Bộ nạp lười minh hoạ màu Microsoft Fluent Emoji Color (`public/illustrations/fluent/pack-<group>.json`).
 * - Chỉ tải từng nhóm chủ đề khi màn hình thật sự hiển thị thẻ thuộc nhóm đó (không kéo nặng gói JS ban đầu).
 * - Lưu đệm trong RAM suốt phiên nên từ lần hiện thứ 2 trở đi render đồng bộ 0ms.
 * - An toàn tuyệt đối trong môi trường test (happy-dom / SSR): tự giữ nguyên SVG nền tức thì nếu không có tĩnh.
 */
import { FLUENT_PACK_BY_CUE_ID, type FluentIllustrationPack } from '../data/fluentEmojiIndex';

const fluentSvgCache = new Map<string, string>();
const loadedPacks = new Set<FluentIllustrationPack>();
const inFlightPacks = new Map<FluentIllustrationPack, Promise<void>>();
let hydrationScheduled = false;

export function getFluentPackForCue(cueId: string): FluentIllustrationPack | null {
  return FLUENT_PACK_BY_CUE_ID[cueId] ?? null;
}

export function getCachedFluentSvg(cueId: string): string | null {
  return fluentSvgCache.get(cueId) ?? null;
}

function resolvePackUrl(pack: FluentIllustrationPack): string {
  const base =
    typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}illustrations/fluent/pack-${pack}.json`;
}

export function hydrateFluentVisualsInDom(scope?: ParentNode | null): number {
  if (typeof document === 'undefined') return 0;
  const root = scope ?? document;
  const nodes = root.querySelectorAll<HTMLElement>('[data-visual-cue][data-fluent-loaded="0"]');
  let upgraded = 0;
  nodes.forEach((el) => {
    const cueId = el.dataset.visualCue;
    if (!cueId) return;
    const svg = fluentSvgCache.get(cueId);
    if (!svg) return;
    el.innerHTML = svg;
    el.dataset.fluentLoaded = '1';
    el.classList.add('is-fluent-color');
    upgraded += 1;
  });
  return upgraded;
}

function scheduleDomHydration(): void {
  if (hydrationScheduled || typeof window === 'undefined' || typeof document === 'undefined') return;
  hydrationScheduled = true;
  const run = () => {
    hydrationScheduled = false;
    hydrateFluentVisualsInDom();
  };
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(run);
  } else {
    window.setTimeout(run, 16);
  }
}

export function ensureFluentPackLoaded(pack: FluentIllustrationPack): Promise<void> {
  if (loadedPacks.has(pack)) {
    scheduleDomHydration();
    return Promise.resolve();
  }
  const existing = inFlightPacks.get(pack);
  if (existing) return existing;

  // Không gọi fetch mạng trong môi trường unit test không phục vụ tĩnh
  if (typeof window === 'undefined' || typeof fetch !== 'function' || window.location?.protocol === 'about:') {
    return Promise.resolve();
  }

  const promise = fetch(resolvePackUrl(pack))
    .then((res) => {
      if (!res.ok) return null;
      return res.json() as Promise<Record<string, string>>;
    })
    .then((dict) => {
      if (!dict || typeof dict !== 'object') return;
      for (const [id, svg] of Object.entries(dict)) {
        if (typeof svg === 'string' && svg.startsWith('<svg')) {
          fluentSvgCache.set(id, svg);
        }
      }
      loadedPacks.add(pack);
      scheduleDomHydration();
    })
    .catch(() => {
      // Giữ nguyên SVG tức thì nếu mất mạng hoặc môi trường offline chưa kịp cache
    })
    .finally(() => {
      inFlightPacks.delete(pack);
    });

  inFlightPacks.set(pack, promise);
  return promise;
}
