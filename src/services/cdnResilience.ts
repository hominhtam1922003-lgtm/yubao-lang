/**
 * Dịch vụ Giám sát Kết nối & Chịu lỗi khi GitHub Pages / CDN gián đoạn (`cdnResilience.ts`, YL-119):
 * - Phân biệt rõ 3 trạng thái: `online` · `offline` · `cdn-outage` (HTTP 5xx / 429 / timeout).
 * - Ghi nhận rõ thông báo tiếng Việt để `AppShell` hiển thị banner minh bạch, đồng thời cho phép
 *   người học tiếp tục học offline từ bộ nhớ đệm cục bộ (`SW Cache` + `contentVault` cache).
 */

export type CdnConnectivityMode = 'online' | 'offline' | 'cdn-outage';

export interface CdnResilienceState {
  mode: CdnConnectivityMode;
  httpStatus?: number;
  message: string;
  offlineContinueReady: boolean;
  failureCount: number;
  updatedAt: string;
}

let state: CdnResilienceState = {
  mode: 'online',
  message: '',
  offlineContinueReady: true,
  failureCount: 0,
  updatedAt: new Date().toISOString(),
};

const listeners = new Set<(s: CdnResilienceState) => void>();

function emit(): void {
  const snap = getCdnStatus();
  listeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {
      // isolate listener errors
    }
  });
}

export function getCdnStatus(): CdnResilienceState {
  return { ...state };
}

export function onCdnStatusChange(fn: (s: CdnResilienceState) => void): () => void {
  listeners.add(fn);
  fn(getCdnStatus());
  return () => listeners.delete(fn);
}

export function resetCdnStatusForTests(): void {
  state = {
    mode: 'online',
    message: '',
    offlineContinueReady: true,
    failureCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function markCdnRecovered(): void {
  if (state.mode === 'online' && state.failureCount === 0) return;
  state = {
    mode: 'online',
    message: '',
    offlineContinueReady: true,
    failureCount: 0,
    updatedAt: new Date().toISOString(),
  };
  emit();
}

export function recordCdnOutageFailure(reason: string, httpStatus?: number): CdnResilienceState {
  const isNavigatorOffline =
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' && navigator.onLine === false;
  const isServerOutage = typeof httpStatus === 'number' && (httpStatus >= 500 || httpStatus === 429);
  const mode: CdnConnectivityMode = isServerOutage ? 'cdn-outage' : isNavigatorOffline ? 'offline' : 'cdn-outage';

  const message =
    mode === 'offline'
      ? 'Thiết bị đang ngoại tuyến. Bạn vẫn tiếp tục học các bài đã tải từ bộ nhớ đệm cục bộ; tiến độ được lưu an toàn trên máy.'
      : isServerOutage
        ? `Máy chủ phân phối nội dung (GitHub Pages/CDN) đang gián đoạn (HTTP ${httpStatus}). Bạn vẫn tiếp tục học offline từ bộ nhớ đệm đã tải.`
        : `Không kết nối được tới máy chủ nội dung (${reason}). Ứng dụng chuyển sang chế độ học offline từ bộ nhớ đệm cục bộ.`;

  state = {
    mode,
    httpStatus,
    message,
    offlineContinueReady: true,
    failureCount: state.failureCount + 1,
    updatedAt: new Date().toISOString(),
  };
  emit();
  return getCdnStatus();
}

export async function probeCdnReachability(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<CdnResilienceState> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return recordCdnOutageFailure('offline');
  }
  if (typeof fetchImpl !== 'function') {
    return getCdnStatus();
  }
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  try {
    const res = await fetchImpl(`${base}release-meta.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      markCdnRecovered();
      return getCdnStatus();
    }
    if (res.status >= 500 || res.status === 429) {
      return recordCdnOutageFailure(`HTTP ${res.status}`, res.status);
    }
    // 404 ở dev server cục bộ không coi là sập CDN
    markCdnRecovered();
    return getCdnStatus();
  } catch (err) {
    return recordCdnOutageFailure(err instanceof Error ? err.message : 'network error');
  }
}
