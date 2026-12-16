import './styles/ui-fonts.css';
import './styles/cjk-fonts.css';
import './styles/app.css';
import { loadRemoteFeatureFlags } from './config/featureFlags';
import { audioService } from './services/audioPlayer';
import { installGlobalAudioUnlockHook } from './services/audioUnlock';
import { bootstrapAppAuthAndRouter } from './services/appBootstrap';
import { installCloudSyncQueueHooks } from './services/cloudSyncQueue';
import { initStoragePersistenceHooks } from './services/cacheBudgetManager';
import {
  getRecorderAudioContextForUnlock,
  installVoiceLifecyclePurgeHooks,
} from './services/recorder';
import { probeStorageEphemerality } from './services/storageGuard';
import { initSwHotUpdate } from './services/swUpdateBanner';
import { attemptOneShotChunkReload } from './services/chunkRecovery';
import { isNativeAppRuntime, isTauriRuntime } from './services/nativeShell';
import { initNativeDesktopUpdater } from './services/nativeUpdater';
import { initScreenProtection } from './services/screenProtection';
import { installGlobalSelectionLookup } from './components/QuickLookupSheet';
import { installNativeQuickLookupSyncHooks } from './services/nativeQuickLookup';

if (typeof window !== 'undefined') {
  // Chống Clickjacking trên GitHub Pages (nơi không hỗ trợ HTTP header X-Frame-Options / frame-ancestors)
  try {
    if (window.top && window.top !== window.self) {
      let sameOrigin = false;
      try {
        sameOrigin = window.top.location.origin === window.location.origin;
      } catch {
        sameOrigin = false;
      }
      if (!sameOrigin) {
        if (document.documentElement) {
          document.documentElement.style.display = 'none';
        }
        try {
          window.top.location.replace(window.location.href);
        } catch {
          // Cross-origin sandboxed iframe: giữ ẩn nội dung để chặn clickjacking
        }
      }
    }
  } catch {
    // ignore
  }
  window.addEventListener('vite:preloadError', (ev) => {
    if (attemptOneShotChunkReload()) {
      ev.preventDefault();
    }
  });
}

if (import.meta.env.PROD && !isNativeAppRuntime()) {
  initSwHotUpdate(import.meta.env.BASE_URL);
}
if (isTauriRuntime()) {
  initNativeDesktopUpdater();
}
initScreenProtection();

// PHẦN 6: Nạp công tắc tắt tính năng từ xa (không chặn khởi động, mặc định mọi tính năng giữ nguyên)
void loadRemoteFeatureFlags().catch(() => {});

// DT2-019: Xin quyền lưu bền (navigator.storage.persist) sau tương tác đầu & đọc chẩn đoán bộ nhớ
initStoragePersistenceHooks();
// YL-084 / YL-055: Thăm dò nền phát hiện Duyệt riêng tư Safari & áp lực quota >= 80%
void probeStorageEphemerality().catch(() => {});

// YL-064: Hook mở khóa AudioContext (cả suspended & interrupted trên iOS Safari) ngay lần chạm/phím đầu tiên
installGlobalAudioUnlockHook(() => [
  audioService.getAudioContextForUnlock(),
  getRecorderAudioContextForUnlock(),
]);

// YL-135 (D-13): Tự huỷ tức thì mọi bản thu giọng nói trong RAM khi ẩn trang, đóng tab hoặc đổi tài khoản
installVoiceLifecyclePurgeHooks();

// YL-156: Móc tự xả hàng đợi đồng bộ đám mây khi có mạng lại hoặc mở lại tab
installCloudSyncQueueHooks();
// Tra từ bôi đen toàn app & đồng bộ hàng đợi lưu từ từ Android PROCESS_TEXT / iOS Action Extension
installGlobalSelectionLookup();
installNativeQuickLookupSyncHooks();

const root = document.getElementById('app');
if (root) {
  // Phối hợp Auth Redirect Bridge + initAuthService + startRouter không đua vòng đẩy về trang chủ
  void bootstrapAppAuthAndRouter(root);
}
