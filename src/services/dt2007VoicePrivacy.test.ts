// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-007 (Thông báo giọng trẻ rời thiết bị qua Web Speech + công tắc phụ huynh + mặc định tắt):
 * 1. Cả 3 band trẻ (`4-6`, `7-11`, `12+`) mặc định TẮT gửi giọng nói qua Web Speech (`isVoiceCloudAllowedForSettings === false`).
 * 2. Khi hồ sơ trẻ bấm nút chấm nói Web Speech lần đầu -> MỞ màn hình thông báo (nêu rõ Apple/Google) TRƯỚC khi mở mic,
 *    KHÔNG gọi SpeechRecognition khi chưa đồng ý hoặc khi bấm từ chối!
 * 3. Phải vượt qua Cổng phụ huynh mới bật được `voiceCloudAllowed = true`.
 * 4. Khu vực phụ huynh (#/parents) có công tắc bật/tắt nhận dạng giọng nói Web Speech theo từng hồ sơ con.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { closeVoiceConsentModal, openVoiceConsentModal, requestVoiceCloudGate } from '../components/VoiceConsentModal';
import { renderAiTutorScreen } from '../screens/AiTutorScreen';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { isVoiceCloudAllowedForSettings } from './ageBandPolicy';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearFamilyRosterForTests } from './parentProfileStore';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(pred: () => boolean | Promise<boolean>, timeoutMs = 4000, stepMs = 20): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await pred()) return;
    await flush(stepMs);
  }
}

describe('DT2-007: Quyền riêng tư giọng nói Web Speech (Apple/Google) + màn hình đồng ý + công tắc phụ huynh', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    closeVoiceConsentModal();
    installCleanStorage();
    installDiskFetch();
    clearFamilyRosterForTests();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    closeVoiceConsentModal();
    closeParentGateModal();
    resetParentGateSession();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mặc định TẮT gửi giọng Web Speech cho mọi band trẻ (4-6, 7-11, 12+) và BẬT cho người lớn', () => {
    expect(isVoiceCloudAllowedForSettings({ ageBand: '4-6' })).toBe(false);
    expect(isVoiceCloudAllowedForSettings({ ageBand: '7-11' })).toBe(false);
    expect(isVoiceCloudAllowedForSettings({ ageBand: '12+' })).toBe(false);
    expect(isVoiceCloudAllowedForSettings({ ageBand: 'adult' })).toBe(true);
  });

  it('màn hình đồng ý nêu rõ Apple & Google, từ chối thì giữ tắt an toàn, đồng ý phải qua Cổng phụ huynh', async () => {
    await saveSettings({ learnerName: 'Bé Minh', ageBand: '7-11', onboardingDone: true });
    let allowed = 0;
    let declined = 0;

    openVoiceConsentModal({
      learnerName: 'Bé Minh',
      onAllow: () => {
        allowed += 1;
      },
      onDecline: () => {
        declined += 1;
      },
    });

    const modal = document.querySelector('[data-voice-consent-modal]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Apple');
    expect(modal?.textContent).toContain('Google');
    expect(modal?.textContent).toContain('Web Speech');

    // Từ chối -> giữ tắt, không gọi onAllow
    document.querySelector<HTMLButtonElement>('[data-vc-decline]')?.click();
    await flush();
    expect(declined).toBe(1);
    expect(allowed).toBe(0);
    expect(isVoiceCloudAllowedForSettings(await ensureSettings())).toBe(false);

    // Mở lại & bấm đồng ý -> PHẢI đi qua Cổng phụ huynh trước!
    openVoiceConsentModal({
      learnerName: 'Bé Minh',
      onAllow: () => {
        allowed += 1;
      },
      onDecline: () => {
        declined += 1;
      },
    });
    document.querySelector<HTMLButtonElement>('[data-vc-allow]')?.click();
    await flush();
    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect(allowed).toBe(0);

    // Giải đúng Cổng phụ huynh -> mới bật voiceCloudAllowed = true
    const expected = document.querySelector<HTMLElement>('[data-pg-question]')?.dataset.pgExpected ?? '';
    const input = document.querySelector<HTMLInputElement>('[data-pg-input]')!;
    input.value = expected;
    document.querySelector<HTMLFormElement>('[data-pg-form]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await flush(50);

    expect(allowed).toBe(1);
    expect((await ensureSettings()).voiceCloudAllowed).toBe(true);
  });

  it('Khu vực phụ huynh (#/parents) có công tắc bật/tắt Web Speech (Apple/Google) theo hồ sơ con', async () => {
    await saveSettings({ learnerName: 'Bé Na', ageBand: '7-11', onboardingDone: true, onboardingVersion: 3 });

    window.location.hash = '#/parents';
    await startRouter(root);
    await waitForRouterIdle();

    // Vượt cổng phụ huynh vào bảng điều khiển
    const expected = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
    const input = root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
    input.value = expected;
    root.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await waitUntil(() => Boolean(root.querySelector('[data-pa-voice-desc]')));

    // Mặc định đang tắt an toàn
    const descBefore = root.querySelector('[data-pa-voice-desc]')?.textContent ?? '';
    expect(descBefore).toContain('Đang tắt an toàn');

    // Phụ huynh bấm bật -> cập nhật sang Đang bật (nêu rõ Apple/Google) và lưu vào live settings
    root.querySelector<HTMLButtonElement>('[data-pa-toggle-voice]')?.click();
    await waitUntil(() => Boolean(root.querySelector('[data-pa-voice-desc]')?.textContent?.includes('Apple')));
    expect(root.querySelector('[data-pa-voice-desc]')?.textContent).toContain('Apple');
    expect(root.querySelector('[data-pa-voice-desc]')?.textContent).toContain('Google');
    expect((await ensureSettings()).voiceCloudAllowed).toBe(true);

    // Bấm tắt lại -> trở về false (an toàn)
    root.querySelector<HTMLButtonElement>('[data-pa-toggle-voice]')?.click();
    await waitUntil(() => Boolean(root.querySelector('[data-pa-voice-desc]')?.textContent?.includes('Đang tắt an toàn')));
    expect((await ensureSettings()).voiceCloudAllowed).toBe(false);
  }, 15000);

  it('mọi đường mở mic Web Speech ở tất cả màn hình (AiTutorScreen, DuoLessonScreen, LangLessonScreen) đi qua đúng 1 cổng & start = 0 lần khi bị chặn', async () => {
    // 1. Giả lập trình duyệt có webkitSpeechRecognition để đếm chính xác số lần .start() được gọi
    const startSpy = vi.fn();
    class FakeSpeechRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult: unknown = null;
      onerror: unknown = null;
      onend: unknown = null;
      start = startSpy;
      stop = vi.fn();
      abort = vi.fn();
    }
    vi.stubGlobal('webkitSpeechRecognition', FakeSpeechRecognition);

    // 2. Kiểm tra tĩnh toàn bộ src/screens/*.ts: MỌI màn hình gọi recognizeOnce ĐỀU phải dùng requestVoiceCloudGate
    const screensDir = path.resolve(REPO_ROOT, 'src/screens');
    const screensCallingRecognize: string[] = [];
    for (const f of fs.readdirSync(screensDir)) {
      if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
      const src = fs.readFileSync(path.join(screensDir, f), 'utf8');
      if (/\brecognizeOnce\s*\(/.test(src)) {
        screensCallingRecognize.push(f);
        expect(src, `${f} gọi recognizeOnce nhưng thiếu cổng requestVoiceCloudGate`).toContain('requestVoiceCloudGate');
      }
    }
    expect(screensCallingRecognize.sort()).toEqual([
      'AiTutorScreen.ts',
      'DuoLessonScreen.ts',
      'LangLessonScreen.ts',
    ]);

    // 3. Kiểm tra LIVE trên AiTutorScreen cho CẢ 3 band trẻ khi tắt gửi giọng -> bấm [data-ai-mic] -> start = 0 lần & mở modal đồng ý!
    for (const childBand of ['4-6', '7-11', '12+'] as const) {
      startSpy.mockClear();
      closeVoiceConsentModal();
      await saveSettings({
        activeLang: 'zh',
        ageBand: childBand,
        voiceCloudAllowed: false,
        onboardingDone: true,
        onboardingVersion: 3,
      });

      const aiRoot = document.createElement('div');
      document.body.appendChild(aiRoot);
      const cleanupAi = await renderAiTutorScreen(aiRoot, 'zh');

      const micBtn = aiRoot.querySelector<HTMLButtonElement>('[data-ai-mic]');
      expect(micBtn).not.toBeNull();
      micBtn?.click();
      await flush(30);

      // KHẲNG ĐỊNH CỨNG: start = 0 lần khi bị chặn + màn hình đồng ý hiển thị đúng luồng Apple/Google
      expect(startSpy).toHaveBeenCalledTimes(0);
      const modal = document.querySelector<HTMLElement>('[data-voice-consent-modal]');
      expect(modal).not.toBeNull();
      expect(modal?.textContent).toContain('Apple');
      expect(modal?.textContent).toContain('Google');

      // Bấm từ chối -> start vẫn = 0 lần
      modal?.querySelector<HTMLButtonElement>('[data-vc-decline]')?.click();
      await flush(20);
      expect(startSpy).toHaveBeenCalledTimes(0);

      cleanupAi();
      aiRoot.remove();
    }

    // 4. Kiểm tra trực tiếp requestVoiceCloudGate (cổng chung của DuoLessonScreen + LangLessonScreen + AiTutorScreen) khi bị chặn: start = 0
    const blockedSettings = await saveSettings({ ageBand: '7-11', voiceCloudAllowed: false });
    const allowedCb = vi.fn();
    expect(requestVoiceCloudGate({ settings: blockedSettings, onAllowed: allowedCb })).toBe(false);
    expect(allowedCb).not.toHaveBeenCalled();
    expect(startSpy).toHaveBeenCalledTimes(0);
    expect(document.querySelector('[data-voice-consent-modal]')).not.toBeNull();
    closeVoiceConsentModal();

    // 5. Khi hồ sơ Người lớn (adult) bấm mic ở AiTutorScreen -> được phép chạy qua cổng (start = 1)
    await saveSettings({ activeLang: 'zh', ageBand: 'adult', voiceCloudAllowed: undefined });
    const adultRoot = document.createElement('div');
    document.body.appendChild(adultRoot);
    const cleanupAdult = await renderAiTutorScreen(adultRoot, 'zh');
    adultRoot.querySelector<HTMLButtonElement>('[data-ai-mic]')?.click();
    await flush(20);
    expect(startSpy).toHaveBeenCalledTimes(1);
    cleanupAdult();
    adultRoot.remove();
  });
});
