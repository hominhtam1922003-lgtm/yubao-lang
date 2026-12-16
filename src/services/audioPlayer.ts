import { triggerHaptic } from '../utils/haptics';
import {
  configureIosPlaybackAudioSession,
  ensureAudioContextRunning,
  type AudioPlayFailureReason,
  type AudioPlayResult,
} from './audioUnlock';
import { isSafeInternalAssetPath } from './securityGuard';
import { getAudioCdnOrigin } from '../config/audioCdn';
import { AUDIO_ASSET_VER } from '../config/releaseVersion';
import { getNativeRemoteAssetOrigin, isNativeAppRuntime } from './nativeShell';

import { getAccessibilityPrefs } from './accessibilityPrefs';
import { safeStorageGetItem, safeStorageSetItem } from './storageGuard';

export type { AudioPlayFailureReason, AudioPlayResult } from './audioUnlock';

export type UiSfxKind =
  | 'tap'
  | 'toggle'
  | 'pop'
  | 'select'
  | 'deselect'
  | 'ok'
  | 'combo'
  | 'err'
  | 'micStart'
  | 'micStop'
  | 'coin'
  | 'cheer';

const SFX_ENABLED_STORAGE_KEY = 'yubao-sfx-enabled-v1';
export const SFX_CHANGE_EVENT = 'yubao:sfx-change';

const base =
  typeof import.meta !== 'undefined' &&
  typeof (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
    ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
    : '/';
const DEFAULT_STALLED_TIMEOUT_MS = 8_000;
export const NATIVE_AUDIO_CACHE_NAME = 'yubao-native-audio-v1';

class AudioService {
  private current: HTMLAudioElement | null = null;
  private activeAudios = new Set<HTMLAudioElement>();
  private playSeq = 0;
  private audioCtx: AudioContext | null = null;
  private sfxMaster: GainNode | null = null;
  private sfxNoiseBuffer: AudioBuffer | null = null;
  private sfxEnabled = safeStorageGetItem(SFX_ENABLED_STORAGE_KEY) !== '0';
  private stoppedByApp = false;
  private lastFailureReason: AudioPlayFailureReason = 'none';
  private osInterruptListeners = new Set<() => void>();
  private recentAutoPlayLog = new Map<string, number[]>();
  private repeatGuardBlockedCount = 0;
  private prefetchedUrls = new Set<string>();

  /** Tải trước âm thanh câu kế tiếp (Audio Lookahead N+1) ở mức ưu tiên thấp để phát gần như 0ms khi chuyển câu. */
  prefetch(relPath?: string | null): void {
    if (!relPath || typeof fetch !== 'function') return;
    if (!isSafeInternalAssetPath(relPath)) return;
    const url = this.resolveUrl(relPath);
    if (!url || this.prefetchedUrls.has(url)) return;
    if (this.prefetchedUrls.size >= 120) return;
    this.prefetchedUrls.add(url);
    try {
      void fetch(url, { mode: 'cors', credentials: 'omit' }).catch(() => {
        this.prefetchedUrls.delete(url);
      });
    } catch {
      this.prefetchedUrls.delete(url);
    }
  }

  getRepeatGuardStats(): { blockedCount: number } {
    return { blockedCount: this.repeatGuardBlockedCount };
  }

  resetRepeatGuardStats(): void {
    this.recentAutoPlayLog.clear();
    this.repeatGuardBlockedCount = 0;
  }

  private hardStopAudioElement(el: HTMLAudioElement): void {
    this.activeAudios.delete(el);
    this.stoppedByApp = true;
    try {
      el.muted = true;
      el.pause();
      el.currentTime = 0;
      el.removeAttribute?.('src');
      if (typeof el.load === 'function') el.load();
    } catch {
      // ignore mock/DOM audio cleanup errors
    } finally {
      this.stoppedByApp = false;
    }
  }

  setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    safeStorageSetItem(SFX_ENABLED_STORAGE_KEY, enabled ? '1' : '0', 'audioService:setSfxEnabled');
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent(SFX_CHANGE_EVENT, { detail: { enabled } }));
      } catch {
        // ignore in older test shims
      }
    }
  }

  isSfxEnabled(): boolean {
    if (getAccessibilityPrefs().deafFriendlyMode) return false;
    return this.sfxEnabled;
  }

  getLastFailureReason(): AudioPlayFailureReason {
    return this.lastFailureReason;
  }

  getAudioContextForUnlock(): AudioContext | null {
    return this.audioCtx;
  }

  /**
   * Đăng ký nhận thông báo khi hệ điều hành (cuộc gọi / Siri / thông báo iOS)
   * bất ngờ bắn `pause` cắt ngang luồng phát hiện tại (YL-070).
   */
  onOsInterrupted(fn: () => void): () => void {
    this.osInterruptListeners.add(fn);
    return () => {
      this.osInterruptListeners.delete(fn);
    };
  }

  private emitOsInterrupted() {
    for (const fn of Array.from(this.osInterruptListeners)) {
      try {
        fn();
      } catch {
        // ignore listener errors
      }
    }
  }

  resolveUrl(relPath: string): string {
    const clean = relPath.replace(/^\//, '');
    if (/^audio\/.+\.mp3(?:[?#].*)?$/i.test(clean)) {
      const cdnOrigin = getAudioCdnOrigin();
      if (cdnOrigin) {
        const withVer = clean.includes('?') ? clean : `${clean}?v=${AUDIO_ASSET_VER}`;
        return `${cdnOrigin}/${withVer}`;
      }
      if (isNativeAppRuntime()) {
        return `${getNativeRemoteAssetOrigin()}/${clean}`;
      }
    }
    return `${base}${clean}`;
  }

  private async resolvePlayableUrlForNative(remoteUrl: string): Promise<{ url: string; objectUrl: string | null }> {
    if (!isNativeAppRuntime() || !/^https?:\/\//i.test(remoteUrl) || typeof caches === 'undefined') {
      return { url: remoteUrl, objectUrl: null };
    }
    try {
      const cache = await caches.open(NATIVE_AUDIO_CACHE_NAME);
      const hit = await cache.match(remoteUrl);
      if (hit) {
        const blob = await hit.blob();
        if (blob.size > 0 && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          const objUrl = URL.createObjectURL(blob);
          return { url: objUrl, objectUrl: objUrl };
        }
      }
      // Chưa có trong CacheStorage: phát thẳng URL từ R2 CDN/web gốc và âm thầm lưu cache kèm Content-Length rõ ràng
      void fetch(remoteUrl)
        .then(async (res) => {
          if (!res.ok) return undefined;
          const cl = res.headers.get('content-length');
          if (cl) return cache.put(remoteUrl, res);
          const blob = await res.blob();
          return cache.put(
            remoteUrl,
            new Response(blob, {
              status: 200,
              headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(blob.size),
                'Cache-Control': 'public, max-age=31536000, immutable',
              },
            }),
          );
        })
        .catch(() => {});
    } catch {
      // ignore CacheStorage unavailability
    }
    return { url: remoteUrl, objectUrl: null };
  }

  preload(relPaths: (string | undefined)[]) {
    for (const rel of relPaths) {
      if (!rel) continue;
      const url = this.resolveUrl(rel);
      if (isNativeAppRuntime() && /^https?:\/\//i.test(url) && typeof caches !== 'undefined') {
        void caches
          .open(NATIVE_AUDIO_CACHE_NAME)
          .then(async (cache) => {
            if (await cache.match(url)) return;
            const res = await fetch(url);
            if (res.ok) await cache.put(url, res);
          })
          .catch(() => {});
        continue;
      }
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
    }
  }

  stop() {
    this.playSeq += 1;
    if (this.current) {
      const el = this.current;
      this.current = null;
      this.hardStopAudioElement(el);
    }
    if (this.activeAudios.size > 0) {
      for (const el of Array.from(this.activeAudios)) {
        this.hardStopAudioElement(el);
      }
      this.activeAudios.clear();
    }
    // Cụm C (P0): Xoá luôn hàng đợi Web Speech nền khi cắt âm thanh để 0 bao giờ phát nối đuôi câu cũ
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      try {
        window.speechSynthesis.pause?.();
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Phát file audio có phân biệt rõ nguyên nhân lỗi (YL-064 / YL-066 / YL-070):
   * - `NotAllowedError` -> `reason: 'autoplay-blocked'`, 0 lần retry (tránh rơi lặng sang TTS).
   * - Lỗi mạng/giải mã hoặc `stalled` vượt `timeoutMs` -> tự retry tối đa 1 lần khi đang online (`YL-066`).
   * - OS bắn `pause` bất ngờ (cuộc gọi/Siri) -> `reason: 'interrupted-by-os'` & bắn `onOsInterrupted` (`YL-070`).
   */
  async playDetailed(
    relPath: string,
    opts?: {
      rate?: number;
      onEnd?: () => void;
      timeoutMs?: number;
      maxRetries?: number;
      callOnEndOnFailure?: boolean;
      autoPlay?: boolean;
    },
  ): Promise<AudioPlayResult> {
    const rate = opts?.rate ?? 1;
    const onEnd = opts?.onEnd;
    const timeoutMs = Math.max(20, opts?.timeoutMs ?? DEFAULT_STALLED_TIMEOUT_MS);
    const maxRetries = opts?.maxRetries ?? 1;
    const callOnEndOnFailure = opts?.callOnEndOnFailure ?? true;

    // Wave 19: Chặn lặp vô hạn khi cùng 1 clip bị tự động kích phát lặp lại quá 3 lần trong 20 giây
    if (opts?.autoPlay && relPath) {
      const now = Date.now();
      const recent = (this.recentAutoPlayLog.get(relPath) ?? []).filter((ts) => now - ts < 20_000);
      if (recent.length >= 3) {
        this.repeatGuardBlockedCount += 1;
        return { ok: false, reason: 'superseded', retried: false };
      }
      recent.push(now);
      this.recentAutoPlayLog.set(relPath, recent);
    } else if (relPath) {
      this.recentAutoPlayLog.delete(relPath);
    }

    this.stop();
    const seq = this.playSeq;
    this.lastFailureReason = 'none';

    if (typeof Audio === 'undefined' || !relPath || !isSafeInternalAssetPath(relPath)) {
      this.lastFailureReason = 'invalid-path';
      if (callOnEndOnFailure) onEnd?.();
      return { ok: false, reason: 'invalid-path', retried: false };
    }

    configureIosPlaybackAudioSession();

    const attemptOnce = async (isRetry: boolean): Promise<AudioPlayResult> => {
      if (seq !== this.playSeq) {
        return { ok: false, reason: 'superseded', retried: isRetry };
      }
      const rawUrl = isRetry
        ? `${this.resolveUrl(relPath)}${relPath.includes('?') ? '&' : '?'}retry=1`
        : this.resolveUrl(relPath);
      const { url, objectUrl } = isNativeAppRuntime() && !isRetry
        ? await this.resolvePlayableUrlForNative(rawUrl)
        : { url: rawUrl, objectUrl: null };
      if (seq !== this.playSeq) {
        if (objectUrl && typeof URL !== 'undefined') URL.revokeObjectURL(objectUrl);
        return { ok: false, reason: 'superseded', retried: isRetry };
      }

      return new Promise<AudioPlayResult>((resolve) => {
        const audio = new Audio(url);
        audio.loop = false;
        audio.setAttribute?.('playsinline', '');
        audio.playbackRate = Math.max(0.5, Math.min(2, rate));
        const pitchedAudio = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        try {
          pitchedAudio.preservesPitch = true;
          pitchedAudio.mozPreservesPitch = true;
          pitchedAudio.webkitPreservesPitch = true;
        } catch {
          // ignore read-only mock Audio properties
        }
        this.activeAudios.add(audio);
        this.current = audio;

        let playSettled = false;
        let endedHandled = false;
        let watchdogId: ReturnType<typeof setTimeout> | null = null;
        let releasedObjectUrl = false;

        const revokeObjectUrlOnce = () => {
          if (objectUrl && !releasedObjectUrl) {
            releasedObjectUrl = true;
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {
              // ignore
            }
          }
        };

        const clearWatchdog = () => {
          if (watchdogId !== null) {
            clearTimeout(watchdogId);
            watchdogId = null;
          }
        };

        const cleanupPlayback = (fireOnEnd: boolean) => {
          clearWatchdog();
          revokeObjectUrlOnce();
          this.activeAudios.delete(audio);
          if (this.current === audio) this.current = null;
          if (fireOnEnd && !endedHandled) {
            endedHandled = true;
            if (seq === this.playSeq) onEnd?.();
          }
        };

        const settlePlay = (res: AudioPlayResult) => {
          if (playSettled) return;
          playSettled = true;
          clearWatchdog();
          resolve(res);
        };

        const armWatchdog = () => {
          clearWatchdog();
          watchdogId = setTimeout(() => {
            if (seq !== this.playSeq) {
              settlePlay({ ok: false, reason: 'superseded', retried: isRetry });
              return;
            }
            this.stoppedByApp = true;
            try {
              audio.pause();
            } catch {
              // ignore
            } finally {
              this.stoppedByApp = false;
            }
            this.lastFailureReason = 'stalled-timeout';
            if (!playSettled) {
              cleanupPlayback(false);
              settlePlay({ ok: false, reason: 'stalled-timeout', retried: isRetry });
            } else {
              cleanupPlayback(true);
            }
          }, timeoutMs);
        };

        audio.addEventListener(
          'ended',
          () => {
            cleanupPlayback(true);
          },
          { once: true },
        );

        audio.addEventListener(
          'error',
          () => {
            if (!playSettled) {
              cleanupPlayback(false);
              this.lastFailureReason = 'network-or-decode';
              settlePlay({ ok: false, reason: 'network-or-decode', retried: isRetry });
            } else {
              this.lastFailureReason = 'network-or-decode';
              cleanupPlayback(true);
            }
          },
          { once: true },
        );

        audio.addEventListener('stalled', () => {
          if (seq === this.playSeq && !endedHandled) {
            armWatchdog();
          }
        });

        audio.addEventListener('playing', () => {
          clearWatchdog();
        });

        audio.addEventListener('pause', () => {
          // YL-070: Cuộc gọi / Siri / OS tự tạm dừng phát (không phải do app gọi stop() hoặc hết bài)
          if (!audio.ended && !this.stoppedByApp && seq === this.playSeq && playSettled && !endedHandled) {
            clearWatchdog();
            if (this.current === audio) this.current = null;
            endedHandled = true;
            this.lastFailureReason = 'interrupted-by-os';
            this.emitOsInterrupted();
          }
        });

        // Bảo vệ khi audio.play() bị treo vĩnh viễn không resolve/reject (mạng rớt / stalled)
        armWatchdog();

        let playPromise: Promise<void> | undefined;
        try {
          playPromise = audio.play();
        } catch (syncErr) {
          const errName = (syncErr as { name?: string })?.name ?? '';
          const reason: AudioPlayFailureReason = errName === 'NotAllowedError' ? 'autoplay-blocked' : 'network-or-decode';
          this.lastFailureReason = reason;
          cleanupPlayback(false);
          settlePlay({ ok: false, reason, retried: isRetry });
          return;
        }

        if (!playPromise || typeof playPromise.then !== 'function') {
          if (seq !== this.playSeq) {
            this.stoppedByApp = true;
            try {
              audio.pause();
            } finally {
              this.stoppedByApp = false;
            }
            cleanupPlayback(false);
            settlePlay({ ok: false, reason: 'superseded', retried: isRetry });
            return;
          }
          clearWatchdog();
          settlePlay({ ok: true, reason: 'none', retried: isRetry });
          return;
        }

        playPromise
          .then(() => {
            if (seq !== this.playSeq) {
              this.stoppedByApp = true;
              try {
                audio.pause();
              } finally {
                this.stoppedByApp = false;
              }
              cleanupPlayback(false);
              settlePlay({ ok: false, reason: 'superseded', retried: isRetry });
              return;
            }
            if (playSettled) {
              // Đã quá hạn watchdog -> dừng ngay âm thanh tới muộn
              this.stoppedByApp = true;
              try {
                audio.pause();
              } finally {
                this.stoppedByApp = false;
              }
              return;
            }
            clearWatchdog();
            this.lastFailureReason = 'none';
            settlePlay({ ok: true, reason: 'none', retried: isRetry });
          })
          .catch((err) => {
            const errName = (err as { name?: string })?.name ?? '';
            const reason: AudioPlayFailureReason =
              seq !== this.playSeq
                ? 'superseded'
                : errName === 'NotAllowedError'
                  ? 'autoplay-blocked'
                  : 'network-or-decode';
            this.lastFailureReason = reason;
            cleanupPlayback(false);
            settlePlay({ ok: false, reason, retried: isRetry });
          });
      });
    };

    let res = await attemptOnce(false);
    // YL-066: Retry đúng 1 lần khi lỗi mạng/stalled và đang online; TUYỆT ĐỐI không retry khi autoplay-blocked / superseded!
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (
      !res.ok &&
      maxRetries > 0 &&
      isOnline &&
      (res.reason === 'network-or-decode' || res.reason === 'stalled-timeout') &&
      seq === this.playSeq
    ) {
      res = await attemptOnce(true);
    }

    if (
      callOnEndOnFailure &&
      !res.ok &&
      res.reason !== 'superseded' &&
      res.reason !== 'autoplay-blocked' &&
      seq === this.playSeq
    ) {
      onEnd?.();
    }
    return res;
  }

  /** Giữ 100% tương thích ngược cho mọi caller hiện hành; clip bị cắt chủ đích (`superseded`) không rơi sang TTS! */
  async play(relPath: string, rate = 1, onEnd?: () => void, callOnEndOnFailure = true): Promise<boolean> {
    const res = await this.playDetailed(relPath, { rate, onEnd, callOnEndOnFailure });
    if (res.reason === 'superseded') return true;
    return res.ok;
  }

  async playSequence(relPaths: string[], rate = 1, onEnd?: () => void): Promise<boolean> {
    this.stop();
    const valid = relPaths.filter((p) => Boolean(p) && isSafeInternalAssetPath(p));
    if (typeof Audio === 'undefined' || valid.length === 0) {
      onEnd?.();
      return false;
    }
    const seq = this.playSeq;
    let playedAny = false;
    for (const relPath of valid) {
      if (seq !== this.playSeq) return false;
      const ok = await new Promise<boolean>((resolve) => {
        const audio = new Audio(this.resolveUrl(relPath));
        audio.loop = false;
        audio.setAttribute?.('playsinline', '');
        audio.playbackRate = Math.max(0.5, Math.min(2, rate));
        const pitchedAudio = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        try {
          pitchedAudio.preservesPitch = true;
          pitchedAudio.mozPreservesPitch = true;
          pitchedAudio.webkitPreservesPitch = true;
        } catch {
          // ignore read-only mock Audio properties
        }
        this.activeAudios.add(audio);
        this.current = audio;
        let done = false;
        const finish = (success: boolean) => {
          if (done) return;
          done = true;
          this.activeAudios.delete(audio);
          if (this.current === audio) this.current = null;
          resolve(success);
        };
        audio.addEventListener('ended', () => finish(true), { once: true });
        audio.addEventListener('error', () => finish(false), { once: true });
        audio.play().catch(() => finish(false));
      });
      if (ok) playedAny = true;
    }
    if (seq === this.playSeq) onEnd?.();
    return playedAny;
  }

  private getCtx(): AudioContext | null {
    if (!this.isSfxEnabled() || typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.audioCtx = new Ctor();
    this.sfxMaster = null;
    this.sfxNoiseBuffer = null;
    try {
      this.audioCtx.onstatechange = () => {
        const st = this.audioCtx?.state as string | undefined;
        if (st === 'interrupted') {
          this.emitOsInterrupted();
        }
      };
    } catch {
      // ignore in mock environments
    }
    return this.audioCtx;
  }

  private ensureStudioBus(ctx: AudioContext): AudioNode {
    if (this.sfxMaster) return this.sfxMaster;
    try {
      const master = ctx.createGain();
      master.gain.value = 0.84;
      master.connect(ctx.destination);
      if (typeof ctx.createBuffer === 'function') {
        const sr = ctx.sampleRate || 44100;
        const nLen = Math.max(128, Math.min(1024, Math.floor(sr * 0.02)));
        const nb = ctx.createBuffer(1, nLen, sr);
        const nd = nb.getChannelData(0);
        for (let i = 0; i < nLen; i += 1) nd[i] = Math.random() * 2 - 1;
        this.sfxNoiseBuffer = nb;
      }
      this.sfxMaster = master;
      return master;
    } catch {
      return ctx.destination;
    }
  }

  private playTransient(ctx: AudioContext, dest: AudioNode, freq: number, vol = 0.08, startOffset = 0) {
    if (!this.sfxNoiseBuffer || typeof ctx.createBufferSource !== 'function' || typeof ctx.createBiquadFilter !== 'function') {
      return;
    }
    try {
      const t0 = ctx.currentTime + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = this.sfxNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t0);
      bp.Q.setValueAtTime(3.4, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.016);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t0);
      src.stop(t0 + 0.02);
    } catch {
      // ignore in mocked AudioContext
    }
  }

  private playFmVoice(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      freq: number;
      start?: number;
      dur?: number;
      vol?: number;
      ratio?: number;
      modIdx?: number;
      modDecay?: number;
      detune?: number;
      glideTo?: number;
    },
  ) {
    try {
      const t0 = ctx.currentTime + (opts.start ?? 0);
      const dur = opts.dur ?? 0.24;
      const vol = opts.vol ?? 0.11;
      const car = ctx.createOscillator();
      const env = ctx.createGain();
      car.type = 'sine';
      car.frequency.setValueAtTime(opts.freq, t0);
      if (opts.glideTo) {
        car.frequency.exponentialRampToValueAtTime(opts.glideTo, t0 + dur * 0.72);
      }
      if (opts.detune && car.detune) {
        car.detune.setValueAtTime(opts.detune, t0);
      }

      if ((opts.modIdx ?? 0) > 0) {
        const mod = ctx.createOscillator();
        const mg = ctx.createGain();
        mod.type = 'sine';
        mod.frequency.setValueAtTime(opts.freq * (opts.ratio ?? 3), t0);
        mg.gain.setValueAtTime(opts.freq * (opts.modIdx ?? 1.6), t0);
        mg.gain.exponentialRampToValueAtTime(0.5, t0 + (opts.modDecay ?? 0.06));
        mod.connect(mg);
        mg.connect(car.frequency);
        mod.start(t0);
        mod.stop(t0 + dur + 0.02);
      }

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      car.connect(env);
      env.connect(dest);
      car.start(t0);
      car.stop(t0 + dur + 0.02);
    } catch {
      // ignore in mocked AudioContext
    }
  }

  /** Dùng cho kiểm thử tự động (chèn mock AudioContext có state = 'interrupted'). */
  setAudioContextForTests(ctx: AudioContext | null) {
    this.audioCtx = ctx;
    this.sfxMaster = null;
    this.sfxNoiseBuffer = null;
  }

  playSfx(kind: UiSfxKind, stepIndex = 0) {
    triggerHaptic(
      kind === 'ok'
        ? 'ok'
        : kind === 'err'
          ? 'err'
          : kind === 'cheer'
            ? 'milestone'
            : kind === 'coin' || kind === 'combo'
              ? 'combo'
              : kind === 'toggle'
                ? 'toggle'
                : kind === 'pop' || kind === 'select'
                  ? 'select'
                  : 'tap',
    );
    const ctx = this.getCtx();
    if (!ctx) return;
    // YL-064: Đánh thức cả 'suspended' lẫn 'interrupted' (trạng thái đặc thù iOS Safari)
    const st = ctx.state as string;
    if (st === 'suspended' || st === 'interrupted') {
      void ensureAudioContextRunning(ctx);
    }
    const dest = this.ensureStudioBus(ctx);

    switch (kind) {
      case 'tap':
        this.playTransient(ctx, dest, 1550, 0.09);
        this.playFmVoice(ctx, dest, { freq: 330, glideTo: 155, dur: 0.048, vol: 0.095, ratio: 2, modIdx: 0.65, modDecay: 0.02 });
        return;

      case 'toggle':
        this.playTransient(ctx, dest, 2200, 0.065);
        this.playFmVoice(ctx, dest, { freq: 523.25, dur: 0.09, vol: 0.085, ratio: 3, modIdx: 1.1, modDecay: 0.03 });
        this.playFmVoice(ctx, dest, { freq: 783.99, start: 0.036, dur: 0.12, vol: 0.085, ratio: 3, modIdx: 1.0, modDecay: 0.04 });
        return;

      case 'pop':
      case 'select': {
        const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
        const f = scale[Math.max(0, stepIndex) % scale.length];
        this.playTransient(ctx, dest, 1950, 0.08);
        this.playFmVoice(ctx, dest, { freq: f, dur: 0.21, vol: 0.12, ratio: 4, modIdx: 1.9, modDecay: 0.045 });
        this.playFmVoice(ctx, dest, { freq: f * 2, dur: 0.11, vol: 0.03, ratio: 1, modIdx: 0.2, modDecay: 0.03 });
        return;
      }

      case 'deselect':
        this.playTransient(ctx, dest, 1100, 0.065);
        this.playFmVoice(ctx, dest, { freq: 493.88, glideTo: 349.23, dur: 0.09, vol: 0.095, ratio: 2, modIdx: 0.75, modDecay: 0.035 });
        return;

      case 'ok':
        this.playTransient(ctx, dest, 2800, 0.045);
        this.playFmVoice(ctx, dest, { freq: 587.33, dur: 0.25, vol: 0.11, ratio: 3, modIdx: 1.6, modDecay: 0.06, detune: -4 });
        this.playFmVoice(ctx, dest, { freq: 587.33, dur: 0.25, vol: 0.08, ratio: 2, modIdx: 0.8, modDecay: 0.05, detune: 5 });
        this.playFmVoice(ctx, dest, { freq: 880, start: 0.072, dur: 0.35, vol: 0.13, ratio: 3, modIdx: 2.0, modDecay: 0.08, detune: -3 });
        this.playFmVoice(ctx, dest, { freq: 1174.66, start: 0.085, dur: 0.36, vol: 0.065, ratio: 2, modIdx: 1.3, modDecay: 0.08, detune: 6 });
        return;

      case 'combo': {
        const shift = Math.pow(1.05946, Math.min(Math.max(0, stepIndex), 5) * 2);
        [587.33, 739.99, 880, 1174.66, 1479.98].forEach((n, i) => {
          this.playFmVoice(ctx, dest, {
            freq: n * shift,
            start: i * 0.048,
            dur: 0.36,
            vol: 0.095,
            ratio: 3,
            modIdx: 2.1,
            modDecay: 0.07,
            detune: i % 2 ? 5 : -5,
          });
        });
        return;
      }

      case 'micStart':
        this.playFmVoice(ctx, dest, { freq: 440, dur: 0.17, vol: 0.095, ratio: 2, modIdx: 1.0, modDecay: 0.05 });
        this.playFmVoice(ctx, dest, { freq: 659.25, start: 0.055, dur: 0.25, vol: 0.11, ratio: 2.76, modIdx: 1.4, modDecay: 0.07 });
        return;

      case 'micStop':
        this.playFmVoice(ctx, dest, { freq: 659.25, dur: 0.15, vol: 0.095, ratio: 2, modIdx: 0.9, modDecay: 0.04 });
        this.playFmVoice(ctx, dest, { freq: 440, start: 0.055, dur: 0.22, vol: 0.10, ratio: 2, modIdx: 0.6, modDecay: 0.05 });
        return;

      case 'coin':
        this.playTransient(ctx, dest, 4100, 0.055);
        this.playFmVoice(ctx, dest, { freq: 1046.5, dur: 0.21, vol: 0.105, ratio: 2.76, modIdx: 2.5, modDecay: 0.06 });
        this.playFmVoice(ctx, dest, { freq: 1567.98, start: 0.072, dur: 0.40, vol: 0.12, ratio: 2.76, modIdx: 2.6, modDecay: 0.09, detune: 4 });
        return;

      case 'cheer':
        this.playFmVoice(ctx, dest, { freq: 261.63, dur: 0.68, vol: 0.095, ratio: 1, modIdx: 0.35, modDecay: 0.2 });
        [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
          const t = i * 0.066;
          this.playTransient(ctx, dest, 3200, 0.03, t);
          this.playFmVoice(ctx, dest, {
            freq: f,
            start: t,
            dur: 0.48,
            vol: 0.10,
            ratio: 3,
            modIdx: 1.9,
            modDecay: 0.08,
            detune: i % 2 ? 5 : -5,
          });
        });
        this.playFmVoice(ctx, dest, { freq: 1567.98, start: 0.30, dur: 0.52, vol: 0.065, ratio: 2.76, modIdx: 2.2, modDecay: 0.11 });
        return;

      case 'err':
      default:
        this.playTransient(ctx, dest, 920, 0.08);
        this.playFmVoice(ctx, dest, { freq: 311.13, glideTo: 292, dur: 0.14, vol: 0.125, ratio: 3.9, modIdx: 1.3, modDecay: 0.04 });
        this.playTransient(ctx, dest, 760, 0.07, 0.11);
        this.playFmVoice(ctx, dest, { freq: 246.94, glideTo: 220, start: 0.11, dur: 0.22, vol: 0.135, ratio: 3.9, modIdx: 1.15, modDecay: 0.05 });
        return;
    }
  }

  /**
   * Đồng bộ siêu dữ liệu & phím điều khiển màn hình khóa (Web Media Session API / Android / iOS Lock Screen).
   */
  setMediaSession(opts: {
    title: string;
    artist?: string;
    album?: string;
    playbackState?: 'none' | 'paused' | 'playing';
    handlers?: Partial<Record<'play' | 'pause' | 'previoustrack' | 'nexttrack' | 'stop', () => void>>;
  }): void {
    try {
      const navAny = (typeof navigator !== 'undefined' ? navigator : null) as
        | (Navigator & {
            mediaSession?: {
              metadata: unknown;
              playbackState?: 'none' | 'paused' | 'playing';
              setActionHandler?: (action: string, handler: (() => void) | null) => void;
            };
          })
        | null;
      const ms = navAny?.mediaSession;
      if (!ms) return;
      const MediaMetadataCtor = (
        globalThis as unknown as {
          MediaMetadata?: new (init: { title: string; artist?: string; album?: string }) => unknown;
        }
      ).MediaMetadata;
      if (MediaMetadataCtor) {
        (ms as { metadata: unknown }).metadata = new MediaMetadataCtor({
          title: opts.title,
          artist: opts.artist ?? 'Yubao Lang',
          album: opts.album ?? 'Phòng Nghe Bài Khóa',
        });
      }
      if (opts.playbackState) {
        ms.playbackState = opts.playbackState;
      }
      if (opts.handlers && typeof ms.setActionHandler === 'function') {
        const actions: Array<'play' | 'pause' | 'previoustrack' | 'nexttrack' | 'stop'> = [
          'play',
          'pause',
          'previoustrack',
          'nexttrack',
          'stop',
        ];
        for (const action of actions) {
          const fn = opts.handlers[action];
          if (fn !== undefined) {
            try {
              ms.setActionHandler(action, fn);
            } catch {
              // Một số trình duyệt không hỗ trợ đủ 5 action
            }
          }
        }
      }
    } catch {
      // Không chặn luồng phát nếu môi trường không có Media Session API
    }
  }

  clearMediaSession(): void {
    try {
      const navAny = (typeof navigator !== 'undefined' ? navigator : null) as
        | (Navigator & {
            mediaSession?: {
              metadata: unknown;
              playbackState?: 'none' | 'paused' | 'playing';
              setActionHandler?: (action: string, handler: (() => void) | null) => void;
            };
          })
        | null;
      const ms = navAny?.mediaSession;
      if (!ms) return;
      ms.playbackState = 'none';
      if (typeof ms.setActionHandler === 'function') {
        for (const action of ['play', 'pause', 'previoustrack', 'nexttrack', 'stop']) {
          try {
            ms.setActionHandler(action, null);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
  }
}

export const audioService = new AudioService();
