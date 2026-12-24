import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { withBase } from './core/assetUrl';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register versioned offline-first Service Worker in production builds (never interferes with Vite dev HMR)
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD)
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(withBase('/sw.js')).catch(() => {
      // ignore SW registration failure on unsupported origins
    });
  });
}
