import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import '@fontsource/noto-sans-sc/chinese-simplified-700.css';
import './styles/app.css';
import { initAuthService } from './services/authService';
import { startRouter } from './router';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}

// Khởi động Auth + Cloud Sync lười (không chặn màn hình đầu tiên)
window.addEventListener('load', () => {
  window.setTimeout(() => void initAuthService(), 400);
});

const root = document.getElementById('app');
if (root) {
  void startRouter(root);
}
