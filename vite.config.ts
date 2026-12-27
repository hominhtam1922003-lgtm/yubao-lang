import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { staticBrowserCspPlugin } from './scripts/static-browser-csp.mjs';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), payment=(), microphone=(self)',
};

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), staticBrowserCspPlugin({audioBase:process.env.VITE_AUDIO_BASE_URL || ''})],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('three')) return 'lazy-three-portal';
          if (id.includes('hanzi-writer')) return 'lazy-hanzi-writer';
          if (id.includes('canvas-confetti')) return 'lazy-confetti';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          if (id.includes('ts-fsrs')) return 'vendor-fsrs';
          return 'vendor-misc';
        },
      },
    },
  },
  server: {
    port: 5180,
    strictPort: true,
    headers: SECURITY_HEADERS,
    watch: {
      ignored: ['**/reference/**', '**/public/audio/**', '**/dist/**', '**/dist-mirror/**'],
    },
  },
  preview: {
    headers: SECURITY_HEADERS,
  },
});
