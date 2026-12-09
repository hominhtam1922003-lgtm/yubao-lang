// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isFirebaseConfigured, resolveFirebaseConfig } from './firebaseConfig';
// @ts-expect-error ESM secret scanner script
import { scanRepoForHardcodedSecrets, scanTextForHardcodedSecrets } from '../../scripts/verify-no-hardcoded-secrets.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Block K Wave 3 — An ninh & Chịu lỗi (YL-134, YL-133, YL-136, YL-119, YL-120, YL-121)', () => {
  it('YL-134: không còn Firebase API key hardcode trong repo, nạp qua env build-time & cổng qa:secrets chặn commit key trở lại', () => {
    // 1. Quét toàn bộ mã nguồn thật -> 0 khóa API / PEM / PAT hardcode
    const repoScan = scanRepoForHardcodedSecrets(ROOT);
    expect(repoScan.filesScanned).toBeGreaterThan(50);
    expect(repoScan.findings).toEqual([]);
    expect(repoScan.ok).toBe(true);

    // 2. Nạp cấu hình từ biến môi trường build-time: thiếu env -> an toàn (isFirebaseConfigured = false), đủ env -> hoạt động
    const emptyCfg = resolveFirebaseConfig({});
    expect(emptyCfg.apiKey).toBe('');
    expect(isFirebaseConfigured(emptyCfg)).toBe(false);

    const placeholderCfg = resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'CHUA-DIEN',
      VITE_FIREBASE_PROJECT_ID: 'demo',
      VITE_FIREBASE_APP_ID: '1:1:web:1',
    });
    expect(isFirebaseConfigured(placeholderCfg)).toBe(false);

    const envCfg = resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'AIzaSyTestMockOnly_EnvInjected123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'example-proj',
      VITE_FIREBASE_STORAGE_BUCKET: 'example.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
      VITE_FIREBASE_APP_ID: '1:123456:web:abcdef',
    });
    expect(isFirebaseConfigured(envCfg)).toBe(true);
    expect(envCfg.projectId).toBe('example-proj');

    // 3. Gieo thử 1 khóa AIza... thật vào mã nguồn non-test -> cổng PHẢI BẮT ĐƯỢC NGAY
    const syntheticKey = ['AIza', 'SyLeakedKeyReintroduced9988776655'].join('');
    const leaked = scanTextForHardcodedSecrets(
      `export const k = '${syntheticKey}';`,
      'src/services/firebaseConfig.ts',
    );
    expect(leaked.length).toBe(1);
    expect(leaked[0].ruleId).toBe('GOOGLE_OR_FIREBASE_API_KEY');

    // 4. Xác nhận CI deploy-pages.yml đã cắm `npm run qa:secrets` và truyền VITE_FIREBASE_API_KEY từ secrets
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:secrets');
    expect(deployYml).toContain('secrets.VITE_FIREBASE_API_KEY');
    expect(fs.existsSync(path.join(ROOT, '.env.example'))).toBe(true);
  });
});
