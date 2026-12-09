// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động UI & tĩnh cho SPEC-YL-042 (+ YL-127, UI disclaimer YL-100):
 * 1. Quét tĩnh toàn bộ src/screens/ & src/components/ -> 0 chuỗi nhãn chứng chỉ giả.
 * 2. Kiểm định 3 lớp độc lập trên ProfileScreen (3 ngôn ngữ × 3 lớp = 9 phần tử [data-progress-layer]).
 * 3. Kiểm định MockTestScreen hiển thị [data-mt-disclaimer] & nút chọn Chặng 1..4 (không gán HSK/A1-B2/N5-N3).
 * 4. Kiểm định ParentAreaScreen báo cáo tuần hiển thị chú thích [data-pa-three-layer-note] (YL-127).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { createChildProfile } from './parentProfileStore';
import { clearMockBestScores, getYubaoScore, saveMockBestScore } from './yubaoScore';

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listTsFiles(full));
    else if (e.isFile() && e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

describe('SPEC-YL-042 (+ YL-127): Tách tiến bộ 3 lớp độc lập & gỡ sạch nhãn chứng chỉ giả', () => {
  beforeEach(async () => {
    installMemoryStorage();
    clearMockBestScores();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) Kiểm tĩnh toàn bộ src/screens/ và src/components/: 0 nhãn chứng chỉ giả', () => {
    const forbiddenRe = /Đạt Chứng nhận|Sao chép Chứng nhận|Xem Chứng nhận|Thi Thử Chứng Nhận|Phòng Thi Thử Chuẩn|ĐẠT CHỨNG NHẬN/i;
    const hits: string[] = [];
    for (const dir of ['src/screens', 'src/components']) {
      for (const file of listTsFiles(path.resolve(process.cwd(), dir))) {
        const txt = fs.readFileSync(file, 'utf8');
        if (forbiddenRe.test(txt)) {
          hits.push(path.relative(process.cwd(), file));
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('2) ProfileScreen hiển thị đủ 3×3 = 9 khối [data-progress-layer] và 0 nhãn Đạt Chứng nhận ngay cả khi mockBestPct = 85%', async () => {
    saveMockBestScore('zh', 85, 2);
    const zhScore = getYubaoScore('zh');
    expect(zhScore.verified.hasVerifiedAttempt).toBe(true);
    expect(zhScore.verified.passedInternalBenchmark).toBe(true);
    expect(zhScore.verified.verifiedStage).toBe(2);

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderProfileScreen(root);

    const layers = root.querySelectorAll('[data-progress-layer]');
    expect(layers.length).toBe(9);
    expect(root.querySelectorAll('[data-progress-layer="coverage"]').length).toBe(3);
    expect(root.querySelectorAll('[data-progress-layer="verified"]').length).toBe(3);
    expect(root.querySelectorAll('[data-progress-layer="cando"]').length).toBe(3);
    expect(root.querySelector('[data-pr-internal-disclaimer]')).toBeTruthy();
    expect(root.textContent).not.toMatch(/Đạt Chứng nhận|Sao chép Chứng nhận/i);
    cleanup();
  });

  it('3) MockTestScreen hiện disclaimer nội bộ [data-mt-disclaimer] & nút Chặng 1..4 (không gán HSK/A1-B2/N5-N3)', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderMockTestScreen(root, 'zh');

    expect(root.querySelector('[data-mt-disclaimer]')).toBeTruthy();
    expect(root.querySelector('[data-mt-disclaimer]')!.textContent).toContain('không thay thế kỳ thi chứng chỉ quốc tế');
    const stageBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mt-st]')).map((b) =>
      b.textContent?.trim(),
    );
    expect(stageBtns).toEqual(['Chặng 1', 'Chặng 2', 'Chặng 3', 'Chặng 4']);
    cleanup();
  });

  it('4) ParentAreaScreen báo cáo tuần hiển thị rõ chú thích [data-pa-three-layer-note] (YL-127)', async () => {
    await createChildProfile({ name: 'Bé Na', ageBand: '7-11', activateNow: true });
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderParentAreaScreen(root);

    // Giải phép toán Cổng phụ huynh để mở bảng điều khiển
    const expected = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
    const gateInput = root.querySelector<HTMLInputElement>('[data-pa-gate-input]');
    if (gateInput && expected) {
      gateInput.value = expected;
      root.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    }
    await new Promise((r) => setTimeout(r, 80));

    const note = root.querySelector('[data-pa-three-layer-note]');
    expect(note).toBeTruthy();
    expect(note!.textContent).toContain('không phải chứng chỉ khảo thí');
    cleanup();
  });

  it('5) Quét toàn bộ UI & metadata (index.html, manifest, privacy, src/components, src/screens): 0 nhãn dải chứng chỉ tồn dư', () => {
    const repo = process.cwd();
    const listTs = (dir: string) =>
      fs
        .readdirSync(path.resolve(repo, dir))
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .map((f) => path.join(dir, f));
    const files = [
      'index.html',
      'public/manifest.webmanifest',
      'public/privacy/index.html',
      ...listTs('src/components'),
      ...listTs('src/screens'),
    ];
    const forbiddenRe =
      /HSK\s*[1-6]|CEFR\s*[AB][12]|JLPT\s*N[1-5]|JLPT\s*\$\{|\(N5\s*[–-]\s*N[34]|N5\s*[–-]\s*N[34]|Thi thử HSK|Thi thử CEFR|Thi thử JLPT|Lộ trình CEFR|Lộ trình N5|Chứng chỉ HSK|Chứng chỉ CEFR|Chứng chỉ JLPT|examName/i;
    const violations: string[] = [];
    for (const rel of files) {
      const content = fs.readFileSync(path.resolve(repo, rel), 'utf8');
      content.split(/\r?\n/).forEach((ln, idx) => {
        if (forbiddenRe.test(ln)) {
          violations.push(`${rel}:${idx + 1}: ${ln.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });
});
