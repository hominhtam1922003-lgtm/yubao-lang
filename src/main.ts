import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/latin-800.css';
import './styles/cjk-fonts.css';
import './styles/app.css';
import { audioService } from './services/audioPlayer';
import { installGlobalAudioUnlockHook } from './services/audioUnlock';
import { installAuthModalRedirectBridge } from './components/AuthModal';
import { initAuthService } from './services/authService';
import { installCloudSyncQueueHooks } from './services/cloudSyncQueue';
import { initStoragePersistenceHooks } from './services/cacheBudgetManager';
import {
  getRecorderAudioContextForUnlock,
  installVoiceLifecyclePurgeHooks,
} from './services/recorder';
import { probeStorageEphemerality } from './services/storageGuard';
import { startRouter } from './router';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}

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

// Móc mở lại AuthModal kèm lỗi tiếng Việt nếu Google Redirect trên di động thất bại/huỷ
installAuthModalRedirectBridge();
// Khởi động Auth + Cloud Sync ngay lập tức (bất đồng bộ, không chặn màn hình đầu tiên, bỏ cửa sổ đua 400ms — DT2-057)
void initAuthService();
// YL-156: Móc tự xả hàng đợi đồng bộ đám mây khi có mạng lại hoặc mở lại tab
installCloudSyncQueueHooks();

const root = document.getElementById('app');
if (root) {
  void startRouter(root);
}
