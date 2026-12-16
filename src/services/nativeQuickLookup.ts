/**
 * Cầu nối Native Quick Lookup & Background Media (`nativeQuickLookup.ts`):
 * - Đồng bộ hàng đợi từ đã bấm "Lưu ôn tập" từ màn nổi hệ thống Android (`ProcessTextActivity`)
 *   hoặc iOS Action Extension (`App Group`) vào IndexedDB FSRS (`addCardToSrs`).
 * - Xử lý yêu cầu "Mở từ điển" khi app được đánh thức từ popup hệ thống (`#/dictionary?q=...`).
 * - Gọi dịch vụ phát nền native (Android Media Foreground Service / iOS AVAudioSession) khi bật Phòng Nghe.
 */
import type { ActiveLanguage } from './db';
import { addCardToSrs } from './srsEngine';

export interface NativePendingLookupSave {
  term: string;
  lang?: ActiveLanguage;
  phonetic?: string;
  meaningVi?: string;
  audio?: string;
  savedAt?: string;
}

interface NativeQuickLookupPluginLike {
  drainPendingSaves?: () => Promise<{ items?: NativePendingLookupSave[] }>;
  consumeInitialLookup?: () => Promise<{ query?: string; lang?: string }>;
  startMediaService?: (opts: { title: string; subtitle?: string }) => Promise<void>;
  stopMediaService?: () => Promise<void>;
  addListener?: (
    eventName: 'lookupIntent',
    listener: (payload: { query?: string; lang?: string }) => void,
  ) => Promise<{ remove: () => Promise<void> }>;
}

function getNativeLookupPlugin(): NativeQuickLookupPluginLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    Capacitor?: { Plugins?: { YubaoQuickLookup?: NativeQuickLookupPluginLike } };
  };
  return w.Capacitor?.Plugins?.YubaoQuickLookup ?? null;
}

/**
 * Xả toàn bộ từ người học đã lưu từ popup ngoài app (Android PROCESS_TEXT / iOS Action Extension)
 * vào kho FSRS IndexedDB một cách an toàn và idempotent.
 */
export async function syncNativePendingLookupSaves(): Promise<number> {
  const plugin = getNativeLookupPlugin();
  if (!plugin || typeof plugin.drainPendingSaves !== 'function') return 0;
  try {
    const res = await plugin.drainPendingSaves();
    const items = Array.isArray(res?.items) ? res.items : [];
    let imported = 0;
    for (const it of items) {
      const term = String(it?.term ?? '').trim();
      if (!term) continue;
      const lang: ActiveLanguage = it?.lang === 'en' || it?.lang === 'ja' ? it.lang : 'zh';
      await addCardToSrs({
        itemId: `native-ql-${lang}-${term}`,
        facet: 'vocab',
        hanzi: term,
        pinyin: String(it?.phonetic ?? term).trim() || term,
        meaningVi: String(it?.meaningVi ?? 'Đã lưu từ tra nhanh').trim(),
        audio: it?.audio ? String(it.audio).trim() : undefined,
        tags: ['native-lookup', lang],
      }).catch(() => {});
      imported += 1;
    }
    return imported;
  } catch {
    return 0;
  }
}

/**
 * Nếu app vừa được mở từ nút "Mở app" trên popup hệ thống Android/iOS, điều hướng thẳng tới Từ điển.
 */
export async function consumeNativeInitialLookupRoute(): Promise<string | null> {
  const plugin = getNativeLookupPlugin();
  if (!plugin || typeof plugin.consumeInitialLookup !== 'function') return null;
  try {
    const res = await plugin.consumeInitialLookup();
    const q = String(res?.query ?? '').trim();
    if (!q) return null;
    const lang = res?.lang === 'en' || res?.lang === 'ja' ? res.lang : 'zh';
    if (lang === 'zh') return `#/dictionary?q=${encodeURIComponent(q)}`;
    return `#/${lang}/path`;
  } catch {
    return null;
  }
}

export function notifyNativeBackgroundMediaStart(title: string, subtitle?: string): void {
  const plugin = getNativeLookupPlugin();
  if (plugin && typeof plugin.startMediaService === 'function') {
    void plugin.startMediaService({ title, subtitle }).catch(() => {});
  }
}

export function notifyNativeBackgroundMediaStop(): void {
  const plugin = getNativeLookupPlugin();
  if (plugin && typeof plugin.stopMediaService === 'function') {
    void plugin.stopMediaService().catch(() => {});
  }
}

let bridgeHooksInstalled = false;

export function installNativeQuickLookupSyncHooks(): void {
  if (bridgeHooksInstalled || typeof window === 'undefined' || typeof document === 'undefined') return;
  bridgeHooksInstalled = true;

  const runSync = async () => {
    await syncNativePendingLookupSaves();
    const targetHash = await consumeNativeInitialLookupRoute();
    if (targetHash && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  };

  void runSync();
  const plugin = getNativeLookupPlugin();
  if (plugin && typeof plugin.addListener === 'function') {
    void plugin
      .addListener('lookupIntent', (payload) => {
        const q = String(payload?.query ?? '').trim();
        if (!q) return;
        const lang = payload?.lang === 'en' || payload?.lang === 'ja' ? payload.lang : 'zh';
        const targetHash = lang === 'zh' ? `#/dictionary?q=${encodeURIComponent(q)}` : `#/${lang}/path`;
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        }
        void syncNativePendingLookupSaves();
      })
      .catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void runSync();
    }
  });
  window.addEventListener('focus', () => {
    void runSync();
  });
}
