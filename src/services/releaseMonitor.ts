/**
 * Dịch vụ Giám sát Phiên bản & Trạng thái Bản đang chạy (`releaseMonitor.ts`, YL-040):
 * - Đọc `/release-meta.json` từ server (luôn `cache: 'no-store'`, không qua SW cache)
 *   và đối chiếu với hằng số `SW_CACHE_NAME` / `CONTENT_VAULT_VER` đóng gói trong bundle client.
 * - Phát hiện ngay nếu máy người dùng đang chạy bản JS/SW cũ hơn bản mới nhất trên server.
 */
import {
  CONTENT_VAULT_VER,
  RELEASE_NUM,
  SW_AUDIO_CACHE_NAME,
  SW_CACHE_NAME,
  SW_STROKES_CACHE_NAME,
} from '../config/releaseVersion';
import { clearAtomicReleaseLock, setAtomicReleaseLock } from './contentVault';

export interface LiveReleaseMeta {
  schemaVersion: number;
  releaseId?: string;
  bundleDigest?: string;
  commitSha: string;
  shortSha: string;
  builtAt: string;
  releaseNum: number;
  swCacheName: string;
  strokesCacheName: string;
  audioCacheName: string;
  contentVaultVer: string;
  swSha256?: string;
  indexSha256?: string;
  contentYbcCount?: number;
  strokeFilesCount?: number;
  audioFilesCount?: number;
  audioManifestCount?: number;
}

export interface LiveReleaseManifest {
  schemaVersion: number;
  releaseId: string;
  bundleDigest: string;
  commitSha: string;
  shortSha: string;
  builtAt: string;
  releaseNum: number;
  swCacheName: string;
  strokesCacheName: string;
  audioCacheName: string;
  contentVaultVer: string;
  assets?: {
    sw?: { path: string; sha256: string };
    index?: { path: string; sha256: string };
  };
  contentFiles: Record<string, { sha256: string; bytes: number }>;
  audioManifests: Record<string, { sha256: string; bytes: number }>;
}

export interface AtomicAlignmentReport {
  aligned: boolean;
  status: 'aligned' | 'version-mismatch' | 'unavailable';
  releaseId: string | null;
  bundleDigest: string | null;
  mismatchReasons: string[];
  checkedAt: string;
  error?: string;
}

export interface ReleaseHealthReport {
  status: 'up-to-date' | 'stale-client' | 'unavailable';
  client: {
    releaseNum: number;
    swCacheName: string;
    strokesCacheName: string;
    audioCacheName: string;
    contentVaultVer: string;
  };
  live: LiveReleaseMeta | null;
  driftReasons: string[];
  checkedAt: string;
  error?: string;
}

export function getClientReleaseInfo() {
  return {
    releaseNum: RELEASE_NUM,
    swCacheName: SW_CACHE_NAME,
    strokesCacheName: SW_STROKES_CACHE_NAME,
    audioCacheName: SW_AUDIO_CACHE_NAME,
    contentVaultVer: CONTENT_VAULT_VER,
  };
}

export function evaluateReleaseDrift(
  client: ReturnType<typeof getClientReleaseInfo>,
  live: LiveReleaseMeta,
): string[] {
  const reasons: string[] = [];
  if (live.swCacheName && live.swCacheName !== client.swCacheName) {
    reasons.push(`SW cache lệch: client=${client.swCacheName}, server=${live.swCacheName}`);
  }
  if (live.contentVaultVer && live.contentVaultVer !== client.contentVaultVer) {
    reasons.push(`Content vault lệch: client=${client.contentVaultVer}, server=${live.contentVaultVer}`);
  }
  if (live.audioCacheName && live.audioCacheName !== client.audioCacheName) {
    reasons.push(`Audio cache lệch: client=${client.audioCacheName}, server=${live.audioCacheName}`);
  }
  if (typeof live.releaseNum === 'number' && live.releaseNum !== client.releaseNum) {
    reasons.push(`Số phát hành lệch: client=v${client.releaseNum}, server=v${live.releaseNum}`);
  }
  return reasons;
}

export async function checkLiveReleaseHealth(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<ReleaseHealthReport> {
  const client = getClientReleaseInfo();
  const checkedAt = new Date().toISOString();
  if (typeof fetchImpl !== 'function') {
    return {
      status: 'unavailable',
      client,
      live: null,
      driftReasons: [],
      checkedAt,
      error: 'Trình duyệt không hỗ trợ fetch.',
    };
  }
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  try {
    const res = await fetchImpl(`${base}release-meta.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        status: 'unavailable',
        client,
        live: null,
        driftReasons: [],
        checkedAt,
        error: `Không tải được /release-meta.json (HTTP ${res.status}).`,
      };
    }
    const live = (await res.json()) as LiveReleaseMeta;
    const driftReasons = evaluateReleaseDrift(client, live);
    return {
      status: driftReasons.length > 0 ? 'stale-client' : 'up-to-date',
      client,
      live,
      driftReasons,
      checkedAt,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      client,
      live: null,
      driftReasons: [],
      checkedAt,
      error: err instanceof Error ? err.message : 'Lỗi kết nối khi kiểm tra phiên bản.',
    };
  }
}

/**
 * YL-118: Xác thực nguyên tử giữa bản client đang chạy với `/release-manifest.json` trên server.
 * Nếu bất kỳ thành phần nào lệch version (SW / Vault / Audio Cache / ReleaseNum), khoá `contentVault`
 * ở trạng thái `version-mismatch` để tuyệt đối không trộn nội dung/manifest mới vào code cũ.
 */
export async function verifyAtomicReleaseAlignment(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<AtomicAlignmentReport> {
  const client = getClientReleaseInfo();
  const checkedAt = new Date().toISOString();
  if (typeof fetchImpl !== 'function') {
    return {
      aligned: true,
      status: 'unavailable',
      releaseId: null,
      bundleDigest: null,
      mismatchReasons: [],
      checkedAt,
      error: 'Trình duyệt không hỗ trợ fetch.',
    };
  }
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  try {
    const res = await fetchImpl(`${base}release-manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        aligned: true,
        status: 'unavailable',
        releaseId: null,
        bundleDigest: null,
        mismatchReasons: [],
        checkedAt,
        error: `Không tải được /release-manifest.json (HTTP ${res.status}).`,
      };
    }
    const manifest = (await res.json()) as LiveReleaseManifest;
    const reasons = evaluateReleaseDrift(client, manifest);
    if (!manifest.releaseId || !manifest.bundleDigest) {
      reasons.push('release-manifest.json thiếu releaseId hoặc bundleDigest nguyên tử.');
    }
    if (!manifest.contentFiles || Object.keys(manifest.contentFiles).length === 0) {
      reasons.push('release-manifest.json thiếu danh sách contentFiles (.ybc).');
    }
    if (reasons.length > 0) {
      setAtomicReleaseLock({
        expectedReleaseId: manifest.releaseId || 'unknown',
        reasons,
        detectedAt: checkedAt,
      });
      return {
        aligned: false,
        status: 'version-mismatch',
        releaseId: manifest.releaseId ?? null,
        bundleDigest: manifest.bundleDigest ?? null,
        mismatchReasons: reasons,
        checkedAt,
      };
    }
    clearAtomicReleaseLock();
    return {
      aligned: true,
      status: 'aligned',
      releaseId: manifest.releaseId,
      bundleDigest: manifest.bundleDigest,
      mismatchReasons: [],
      checkedAt,
    };
  } catch (err) {
    return {
      aligned: true,
      status: 'unavailable',
      releaseId: null,
      bundleDigest: null,
      mismatchReasons: [],
      checkedAt,
      error: err instanceof Error ? err.message : 'Lỗi kết nối khi kiểm tra manifest phát hành nguyên tử.',
    };
  }
}

export async function forceRefreshAppRelease(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map((r) => {
          r.active?.postMessage({ type: 'YUBAO_ATOMIC_PURGE' });
          return r.update().catch(() => {});
        }),
      );
    }
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    clearAtomicReleaseLock();
  } catch {
    // ignore cleanup failures before reload
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
