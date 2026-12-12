import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'online.yubao.lang',
  appName: 'Yubao Lang',
  webDir: 'dist-app',
  server: {
    androidScheme: 'https',
    hostname: 'app.yubao.local',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
