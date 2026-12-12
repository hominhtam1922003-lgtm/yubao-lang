/**
 * Lớp phát hiện & cầu nối runtime cho bản đóng gói gốc (`nativeShell.ts`):
 * - Windows Desktop: Tauri 2 (WebView2 hệ thống, deep-link `yubao://`, trình duyệt ngoài cho Google OAuth).
 * - Android APK: Capacitor 7 (lõi học offline trong WebView HTTPS `https://app.yubao.local`,
 *   tải lười MP3 từ web gốc và đăng nhập Google gốc qua Credential Manager).
 * - Web / PWA: Giữ nguyên `web` để 0 hồi quy hành vi trình duyệt/Service Worker.
 */

export type NativePlatformKind = 'windows-tauri' | 'android-capacitor' | 'web';

export const GITHUB_REPO_SLUG = 'hominhtam1922003-lgtm/yubao-lang';
export const RELEASES_LATEST_PAGE_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest`;
export const RELEASES_LATEST_API_URL = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest`;
export const WINDOWS_EXE_DOWNLOAD_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/Yubao-Lang-Setup.exe`;
export const ANDROID_APK_DOWNLOAD_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/Yubao-Lang.apk`;
export const SHA256SUMS_DOWNLOAD_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/SHA256SUMS.txt`;
export const DEFAULT_NATIVE_ASSET_ORIGIN = 'https://yubao.online';

export interface TauriUpdateHandleLike {
  available?: boolean;
  version?: string;
  body?: string;
  date?: string;
  downloadAndInstall?: (cb?: (ev: { event?: string; data?: { chunkLength?: number; contentLength?: number } }) => void) => Promise<void>;
}

export interface TauriBridgeLike {
  core?: { invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T> };
  event?: { listen?: <T = unknown>(event: string, handler: (ev: { payload: T }) => void) => Promise<() => void> };
  opener?: { openUrl?: (url: string) => Promise<void> };
  shell?: { open?: (url: string) => Promise<void> };
  updater?: { check?: () => Promise<TauriUpdateHandleLike | null> };
  process?: { relaunch?: () => Promise<void> };
}

export interface CapacitorBridgeLike {
  getPlatform?: () => string;
  isNativePlatform?: () => boolean;
  Plugins?: {
    YubaoGoogleAuth?: {
      signIn?: (opts?: { webClientId?: string }) => Promise<{ idToken?: string }>;
    };
  };
}

let runtimeOverrideForTests: NativePlatformKind | null = null;
let androidGoogleDriverForTests: ((webClientId: string) => Promise<string>) | null = null;
let tauriOAuthDriverForTests: ((state: string) => Promise<string>) | null = null;

export function setNativeRuntimeOverrideForTests(kind: NativePlatformKind | null): void {
  runtimeOverrideForTests = kind;
}

export function setAndroidGoogleAuthDriverForTests(
  driver: ((webClientId: string) => Promise<string>) | null,
): void {
  androidGoogleDriverForTests = driver;
}

export function setTauriGoogleOAuthDriverForTests(
  driver: ((state: string) => Promise<string>) | null,
): void {
  tauriOAuthDriverForTests = driver;
}

function getWindowObj(): (Window & {
  __TAURI__?: TauriBridgeLike;
  __TAURI_INTERNALS__?: unknown;
  Capacitor?: CapacitorBridgeLike;
}) | null {
  if (typeof window === 'undefined') return null;
  return window as Window & {
    __TAURI__?: TauriBridgeLike;
    __TAURI_INTERNALS__?: unknown;
    Capacitor?: CapacitorBridgeLike;
  };
}

export function isTauriRuntime(): boolean {
  if (runtimeOverrideForTests !== null) return runtimeOverrideForTests === 'windows-tauri';
  const w = getWindowObj();
  if (!w) return false;
  return Boolean(w.__TAURI__ || w.__TAURI_INTERNALS__);
}

export function isCapacitorAndroidRuntime(): boolean {
  if (runtimeOverrideForTests !== null) return runtimeOverrideForTests === 'android-capacitor';
  const w = getWindowObj();
  const cap = w?.Capacitor;
  if (!cap) return false;
  try {
    const isNative = typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
    const plat = typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
    return isNative && plat === 'android';
  } catch {
    return false;
  }
}

export function isNativeAppRuntime(): boolean {
  return isTauriRuntime() || isCapacitorAndroidRuntime();
}

export function getNativePlatform(): NativePlatformKind {
  if (isTauriRuntime()) return 'windows-tauri';
  if (isCapacitorAndroidRuntime()) return 'android-capacitor';
  return 'web';
}

export function getAppVersion(): string {
  try {
    if (typeof __YUBAO_APP_VERSION__ === 'string' && __YUBAO_APP_VERSION__.trim()) {
      return __YUBAO_APP_VERSION__.trim();
    }
  } catch {
    // ignore outside Vite build
  }
  return '1.0.0';
}

export function getNativeRemoteAssetOrigin(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_NATIVE_ASSET_ORIGIN;
    const clean = String(raw ?? '').trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(clean)) return clean;
  } catch {
    // ignore
  }
  return DEFAULT_NATIVE_ASSET_ORIGIN;
}

export function getGoogleWebClientId(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_WEB_CLIENT_ID;
    return String(raw ?? '').trim();
  } catch {
    return '';
  }
}

export function generateOAuthStateNonce(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // ignore
  }
  return `yb${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function buildTauriGoogleAuthUrl(state: string, baseOrigin = getNativeRemoteAssetOrigin()): string {
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  return `${cleanOrigin}/#/native-auth?platform=tauri&state=${encodeURIComponent(state)}`;
}

export interface ParsedNativeAuthCallback {
  idToken?: string;
  accessToken?: string;
  state?: string;
  error?: string;
}

export function parseNativeAuthCallbackUrl(rawUrl: string): ParsedNativeAuthCallback | null {
  try {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed.toLowerCase().startsWith('yubao://')) return null;
    const url = new URL(trimmed);
    const hashParams = new URLSearchParams((url.hash || '').replace(/^#/, ''));
    const queryParams = url.searchParams;
    const pick = (k: string): string | undefined => {
      const v = hashParams.get(k) ?? queryParams.get(k);
      return v && v.trim() ? v.trim() : undefined;
    };
    return {
      idToken: pick('id_token'),
      accessToken: pick('access_token'),
      state: pick('state'),
      error: pick('error'),
    };
  } catch {
    return null;
  }
}

export async function openSystemBrowser(url: string): Promise<boolean> {
  const safe = String(url ?? '').trim();
  if (!/^https:\/\//i.test(safe) && !/^http:\/\/(?:localhost|127\.0\.0\.1)/i.test(safe)) {
    return false;
  }
  const w = getWindowObj();
  try {
    if (w?.__TAURI__?.opener?.openUrl) {
      await w.__TAURI__.opener.openUrl(safe);
      return true;
    }
    if (w?.__TAURI__?.shell?.open) {
      await w.__TAURI__.shell.open(safe);
      return true;
    }
    if (w?.__TAURI__?.core?.invoke) {
      await w.__TAURI__.core.invoke('plugin:opener|open_url', { url: safe });
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(safe, '_blank', 'noopener,noreferrer');
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export async function subscribeTauriDeepLink(onUrl: (rawUrl: string) => void): Promise<() => void> {
  const w = getWindowObj();
  const unlisteners: Array<() => void> = [];
  if (w?.__TAURI__?.event?.listen) {
    try {
      const u1 = await w.__TAURI__.event.listen<string | string[]>('yubao://deep-link', (ev) => {
        const p = ev?.payload;
        if (typeof p === 'string') onUrl(p);
        else if (Array.isArray(p)) p.forEach((item) => typeof item === 'string' && onUrl(item));
      });
      unlisteners.push(u1);
    } catch {
      // ignore
    }
    try {
      const u2 = await w.__TAURI__.event.listen<string[]>('deep-link://new-url', (ev) => {
        const p = ev?.payload;
        if (typeof p === 'string') onUrl(p);
        else if (Array.isArray(p)) p.forEach((item) => typeof item === 'string' && onUrl(item));
      });
      unlisteners.push(u2);
    } catch {
      // ignore
    }
  }
  if (w?.__TAURI__?.core?.invoke) {
    try {
      const pending = await w.__TAURI__.core.invoke<string | null>('get_pending_deep_link');
      if (typeof pending === 'string' && pending.trim()) {
        onUrl(pending.trim());
      }
    } catch {
      // ignore
    }
  }
  return () => {
    unlisteners.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
  };
}

export async function waitForTauriGoogleCallback(opts?: {
  timeoutMs?: number;
}): Promise<ParsedNativeAuthCallback> {
  const state = generateOAuthStateNonce();
  if (tauriOAuthDriverForTests) {
    const callbackUrl = await tauriOAuthDriverForTests(state);
    const parsed = parseNativeAuthCallbackUrl(callbackUrl);
    if (!parsed) throw new Error('auth/invalid-credential');
    if (parsed.state !== state) throw new Error('auth/invalid-credential');
    return parsed;
  }

  const authUrl = buildTauriGoogleAuthUrl(state);
  const timeoutMs = Math.max(10_000, opts?.timeoutMs ?? 180_000);
  const cleanups: Array<() => void> = [];
  let timerId: ReturnType<typeof setTimeout> | null = null;

  try {
    return await new Promise<ParsedNativeAuthCallback>((resolve, reject) => {
      let settled = false;
      const settleOk = (val: ParsedNativeAuthCallback) => {
        if (settled) return;
        settled = true;
        if (timerId !== null) clearTimeout(timerId);
        resolve(val);
      };
      const settleErr = (err: Error) => {
        if (settled) return;
        settled = true;
        if (timerId !== null) clearTimeout(timerId);
        reject(err);
      };

      timerId = setTimeout(() => settleErr(new Error('auth/popup-closed-by-user')), timeoutMs);

      void subscribeTauriDeepLink((rawUrl) => {
        const parsed = parseNativeAuthCallbackUrl(rawUrl);
        if (!parsed) return;
        if (parsed.state !== state) return;
        if (parsed.error) {
          settleErr(new Error(parsed.error));
          return;
        }
        if (parsed.idToken || parsed.accessToken) {
          settleOk(parsed);
        } else {
          settleErr(new Error('auth/invalid-credential'));
        }
      })
        .then((u) => {
          cleanups.push(u);
          if (settled) u();
          return openSystemBrowser(authUrl);
        })
        .then((opened) => {
          if (!opened) settleErr(new Error('auth/operation-not-supported-in-this-environment'));
        })
        .catch((err) => settleErr(err instanceof Error ? err : new Error(String(err))));
    });
  } finally {
    cleanups.forEach((fn) => fn());
  }
}

export async function requestAndroidGoogleIdToken(
  webClientId = getGoogleWebClientId(),
): Promise<string> {
  if (androidGoogleDriverForTests) {
    return androidGoogleDriverForTests(webClientId);
  }
  const w = getWindowObj();
  const signIn = w?.Capacitor?.Plugins?.YubaoGoogleAuth?.signIn;
  if (typeof signIn !== 'function') {
    throw new Error('auth/operation-not-supported-in-this-environment');
  }
  const res = await signIn({ webClientId });
  const idToken = String(res?.idToken ?? '').trim();
  if (!idToken) {
    throw new Error('auth/popup-closed-by-user');
  }
  return idToken;
}
