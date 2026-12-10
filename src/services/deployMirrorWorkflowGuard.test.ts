/**
 * Cổng kiểm định cấu trúc workflow deploy đồng bộ live + gương Cloudflare Pages (`.github/workflows/deploy-pages.yml`):
 * 1. Mọi cổng QA/test/build/ops:verify-dist vẫn nằm nguyên trong job `build` trước khi phát hành.
 * 2. Job `build` tải lên đúng bản `./dist` dùng chung (`yubao-lang-dist`, giữ tệp ẩn như `.well-known`).
 * 3. Job `deploy` (`needs: build`) chạy theo đúng thứ tự:
 *    Deploy to GitHub Pages -> Post-deploy live verification -> tải lại đúng artifact `./dist`
 *    -> `wrangler pages deploy ./dist` (dùng 2 secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`,
 *       dự án mặc định `yubao-lang-mirror`) -> `verify-mirror-parity.mjs --strict-sha`.
 * 4. Tuyệt đối không nuốt lỗi im lặng ở bước mirror (không `exit 0` khi thiếu secret, không `continue-on-error: true`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();

describe('Deploy Workflow Guard — Đồng bộ live & gương Cloudflare Pages cùng 1 dist (fail-loud)', () => {
  it('đặt bước deploy Cloudflare Pages + kiểm --strict-sha SAU bước deploy live, dùng chung artifact dist và không nuốt lỗi', () => {
    const wf = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'deploy-pages.yml'), 'utf8');

    // 1. Giữ nguyên đầy đủ các cổng kiểm trước khi phát hành
    for (const gate of [
      'npm run prereq:check',
      'npm run qa:content',
      'npm run qa:readings',
      'npm run qa:audio',
      'npm run qa:strokes',
      'npm run qa:regression',
      'npm run qa:profile',
      'npm run qa:secrets',
      'npm run qa:xss',
      'npm run qa:assets',
      'npm run qa:anonymity',
      'npm run qa:fonts',
      'npm run qa:display-toggles',
      'npm run build',
      'npm run ops:verify-dist',
    ]) {
      expect(wf, `Thiếu cổng bắt buộc ${gate}`).toContain(gate);
    }

    // 2. Upload & download đúng cùng 1 bản `./dist` giữa job `build` và job `deploy`
    const uploadIdx = wf.indexOf('uses: actions/upload-artifact@v4');
    const deployJobIdx = wf.indexOf('\n  deploy:');
    const ghPagesIdx = wf.indexOf('uses: actions/deploy-pages@v4');
    const liveVerifyIdx = wf.indexOf('Post-deploy live verification');
    const downloadIdx = wf.indexOf('uses: actions/download-artifact@v4');
    const wranglerIdx = wf.indexOf('wrangler pages deploy ./dist');
    const strictParityIdx = wf.indexOf('verify-mirror-parity.mjs');

    expect(uploadIdx).toBeGreaterThan(0);
    expect(deployJobIdx).toBeGreaterThan(uploadIdx);
    expect(ghPagesIdx).toBeGreaterThan(deployJobIdx);
    expect(liveVerifyIdx).toBeGreaterThan(ghPagesIdx);
    expect(downloadIdx).toBeGreaterThan(liveVerifyIdx);
    expect(wranglerIdx).toBeGreaterThan(downloadIdx);
    expect(strictParityIdx).toBeGreaterThan(wranglerIdx);

    // 3. Khai báo đủ 2 secret, project mặc định `yubao-lang-mirror`, artifact `yubao-lang-dist`, cờ `--strict-sha`
    expect(wf).toContain('name: yubao-lang-dist');
    expect(wf).toContain('include-hidden-files: true');
    expect(wf).toContain('secrets.CLOUDFLARE_API_TOKEN');
    expect(wf).toContain('secrets.CLOUDFLARE_ACCOUNT_ID');
    expect(wf).toContain("vars.CF_PAGES_PROJECT || 'yubao-lang-mirror'");
    expect(wf).toContain('--strict-sha');

    // 4. Tuyệt đối không nuốt lỗi im lặng ở bước mirror (phải dừng đỏ CI nếu thiếu secret hoặc deploy/parity lỗi)
    const mirrorSection = wf.slice(downloadIdx);
    expect(mirrorSection).not.toContain('exit 0');
    expect(mirrorSection).not.toContain('continue-on-error: true');
    expect(mirrorSection).toContain('set -euo pipefail');
    expect(mirrorSection).toContain('exit 1');
  });
});
