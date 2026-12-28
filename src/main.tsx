import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LegacyRecoveryPage } from './book/LegacyRecoveryPage';
import { withBase } from './core/assetUrl';
import './styles.css';

function RootRoute() {
  const route=()=>window.location.hash==='#khoi-phuc';
  const [recovering,setRecovering]=useState(route);
  useEffect(()=>{const change=()=>setRecovering(route());window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
  return recovering?<LegacyRecoveryPage/>:<App/>;
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootRoute />
  </StrictMode>,
);

// Load multi-script Google Fonts non-blocking after first paint (100% CSP script-src 'self' compliant, zero render-blocking FCP/LCP penalty)
if (typeof document !== 'undefined') {
  const loadFonts = () => {
    if (document.getElementById('moc-thu-google-fonts')) return;
    const link = document.createElement('link');
    link.id = 'moc-thu-google-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Noto+Sans+JP:wght@500;700&family=Noto+Sans+KR:wght@500;700&family=Noto+Sans+Thai:wght@500;700&family=Noto+Serif+SC:wght@600;700;900&display=swap';
    document.head.appendChild(link);
  };
  window.requestAnimationFrame(() => loadFonts());
}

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
