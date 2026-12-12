import { triggerHaptic } from '../utils/haptics';
import {
  configureIosPlaybackAudioSession,
  ensureAudioContextRunning,
  type AudioPlayFailureReason,
  type AudioPlayResult,
} from './audioUnlock';
import { isSafeInternalAssetPath } from './securityGuard';
import { getNativeRemoteAssetOrigin, isNativeAppRuntime } from './nativeShell';

export type { AudioPlayFailureReason, AudioPlayResult } from './audioUnlock';

const base = import.meta.env.BASE_URL;
const DEFAULT_STALLED_TIMEOUT_MS = 8_000;
export const NATIVE_AUDIO_CACHE_NAME = 'yubao-native-audio-v1';

class AudioService {
  private current: HTMLAudioElement | null = null;
  private activeAudios = new Set<HTMLAudioElement>();
  private playSeq = 0;
  private audioCtx: AudioContext | null = null;
  private sfxEnabled = true;
  private stoppedByApp = false;
  private lastFailureReason: AudioPlayFailureReason = 'none';
  private osInterruptListeners = new Set<() => void>();
  private recentAutoPlayLog = new Map<string, number[]>();
  private repeatGuardBlockedCount = 0;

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
    if (isNativeAppRuntime() && /^audio\/.+\.mp3(?:[?#].*)?$/i.test(clean)) {
      return `${getNativeRemoteAssetOrigin()}/${clean}`;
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
      // Chưa có trong CacheStorage: phát thẳng URL từ CDN/web gốc và âm thầm lưu cache cho lần nghe offline sau
      void fetch(remoteUrl)
        .then((res) => {
          if (res.ok) return cache.put(remoteUrl, res);
          return undefined;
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
    if (!this.sfxEnabled || typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.audioCtx = new Ctor();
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

  /** Dùng cho kiểm thử tự động (chèn mock AudioContext có state = 'interrupted'). */
  setAudioContextForTests(ctx: AudioContext | null) {
    this.audioCtx = ctx;
  }

  playSfx(kind: 'pop' | 'ok' | 'err' | 'coin' | 'cheer') {
    triggerHaptic(
      kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : kind === 'cheer' ? 'milestone' : kind === 'coin' ? 'combo' : 'tap',
    );
    const ctx = this.getCtx();
    if (!ctx) return;
    // YL-064: Đánh thức cả 'suspended' lẫn 'interrupted' (trạng thái đặc thù iOS Safari)
    const st = ctx.state as string;
    if (st === 'suspended' || st === 'interrupted') {
      void ensureAudioContextRunning(ctx);
    }
    const now = ctx.currentTime;

    if (kind === 'coin') {
      [987.77, 1318.51].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + i * 0.075);
        g.gain.setValueAtTime(0.11, now + i * 0.075);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.18);
        o.start(now + i * 0.075);
        o.stop(now + i * 0.075 + 0.19);
      });
      return;
    }

    if (kind === 'cheer') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.1, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
        o.start(now + i * 0.07);
        o.stop(now + i * 0.07 + 0.26);
      });
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (kind === 'ok') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }
}

export const audioService = new AudioService();
