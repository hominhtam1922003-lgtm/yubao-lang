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
import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import '@fontsource/noto-sans-sc/chinese-simplified-700.css';
import './styles/app.css';
import { initAuthService } from './services/authService';
import { initStoragePersistenceHooks } from './services/cacheBudgetManager';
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

// Khởi động Auth + Cloud Sync ngay lập tức (bất đồng bộ, không chặn màn hình đầu tiên, bỏ cửa sổ đua 400ms — DT2-057)
void initAuthService();

const root = document.getElementById('app');
if (root) {
  void startRouter(root);
}
