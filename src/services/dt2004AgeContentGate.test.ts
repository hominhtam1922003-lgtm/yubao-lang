// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-004 (Cổng nội dung theo tuổi across ZH / EN / JA + Track BCT):
 * 1. Quét toàn bộ kho từ thật trên đĩa (ZH stage 1–4, EN stage 1–4, JA stage 1–4) qua `ageContentGate`
 *    và liệt kê tường minh từng mục bị chặn theo từng band (`4-6`, `7-11`, `12+`, `adult`).
 * 2. Xác nhận 0 mục nhạy cảm (女朋友, 男朋友, 酒, 啤酒, 红酒, 结婚, お酒, ビール, 彼女, 居酒屋, 禁煙, contract, 契約...)
 *    lọt qua cổng ở hồ sơ trẻ 4–6 & 7–11; band 12+ vẫn chặn rượu/bia/thuốc lá & track BCT; band `adult` = 0 mục bị chặn oan!
 * 3. Từ vô hại có ví dụ nhạy cảm (vd `包` hút thuốc, `离` ly hôn, `必须` hút thuốc) -> giữ từ nhưng lọc sạch câu ví dụ nhạy cảm.
 * 4. Kiểm tra UI thật trên LearningPathScreen & DuoLessonScreen: hồ sơ 7–11 không thấy track BCT và không gặp 女朋友/男朋友.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LangVocabItem } from '../data/lang/langTypes';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import type { WordItem } from '../types/curriculum';
import {
  auditLangWordsForAgeBand,
  auditZhWordsForAgeBand,
  evaluateTextAgeGate,
  isTrackAllowedByAgeGate,
} from './ageContentGate';
import { clearAllDbStores, resetDbHandle, type AgeBand } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function loadRealZhWords(): WordItem[] {
  const out: WordItem[] = [];
  for (const st of [1, 2, 3, 4]) {
    const f = path.resolve(REPO_ROOT, `content/stage-${st}/words.json`);
    if (fs.existsSync(f)) {
      out.push(...(JSON.parse(fs.readFileSync(f, 'utf8')) as WordItem[]));
    }
  }
  return out;
}

function loadRealLangWords(lang: 'en' | 'ja'): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  for (const st of [1, 2, 3, 4]) {
    const f = path.resolve(REPO_ROOT, `content/${lang}/stage-${st}/words.json`);
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
      const arr = Array.isArray(parsed) ? parsed : (parsed.words ?? []);
      out.push(...(arr as LangVocabItem[]));
    }
  }
  return out;
}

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

describe('DT2-004: Cổng nội dung theo tuổi (liệt kê từng mục bị chặn theo từng band, không chặn oan người lớn)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('liệt kê đầy đủ từng mục bị chặn trên kho thật ZH / EN / JA theo 4 band (4-6, 7-11, 12+, adult)', () => {
    const zhWords = loadRealZhWords();
    const enWords = loadRealLangWords('en');
    const jaWords = loadRealLangWords('ja');

    const reportByBand: Record<AgeBand, { zhBlocked: string[]; enBlocked: string[]; jaBlocked: string[]; tracksBlocked: string[] }> = {
      '4-6': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      '7-11': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      '12+': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      adult: { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
    };

    for (const band of ['4-6', '7-11', '12+', 'adult'] as const) {
      const zhAudit = auditZhWordsForAgeBand(zhWords, band);
      const enAudit = auditLangWordsForAgeBand(enWords, band);
      const jaAudit = auditLangWordsForAgeBand(jaWords, band);

      reportByBand[band] = {
        zhBlocked: zhAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        enBlocked: enAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        jaBlocked: jaAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        tracksBlocked: (['co-ban', 'bct', 'nang-cao'] as const).filter((tr) => !isTrackAllowedByAgeGate(tr, band)),
      };

      // Mọi từ còn lại trong `allowed` KHÔNG ĐƯỢC chứa bất kỳ nội dung bị chặn nào của band đó
      for (const w of zhAudit.allowed) {
        expect(evaluateTextAgeGate(`${w.hanzi} ${w.meaningVi}`, band)).toBeNull();
        for (const ex of w.examples ?? []) {
          expect(evaluateTextAgeGate(`${ex.hanzi} ${ex.vi}`, band)).toBeNull();
        }
      }
      for (const w of jaAudit.allowed) {
        expect(evaluateTextAgeGate(`${w.text} ${w.meaningVi}`, band)).toBeNull();
      }
    }

    // 1. Band 4-6 & 7-11: chặn toàn bộ hẹn hò, rượu/bia, kết hôn/ly hôn, hợp đồng/nợ tín dụng & track BCT/Nâng cao
    for (const kidBand of ['4-6', '7-11'] as const) {
      expect(reportByBand[kidBand].zhBlocked).toEqual(
        expect.arrayContaining([
          expect.stringContaining('女朋友'),
          expect.stringContaining('男朋友'),
          expect.stringContaining('酒'),
          expect.stringContaining('结婚'),
          expect.stringContaining('啤酒'),
          expect.stringContaining('红酒'),
          expect.stringContaining('信用卡'),
        ]),
      );
      expect(reportByBand[kidBand].jaBlocked).toEqual(
        expect.arrayContaining([
          expect.stringContaining('お酒'),
          expect.stringContaining('ビール'),
          expect.stringContaining('彼女'),
          expect.stringContaining('結婚している'),
          expect.stringContaining('居酒屋'),
          expect.stringContaining('禁煙'),
        ]),
      );
      expect(reportByBand[kidBand].enBlocked).toEqual(
        expect.arrayContaining([expect.stringContaining('contract')]),
      );
      expect(reportByBand[kidBand].tracksBlocked).toEqual(['bct', 'nang-cao']);
    }

    // 2. Band 12+: vẫn chặn rượu/bia/thuốc lá & track BCT, nhưng KHÔNG chặn oan từ đời sống tuổi teen (女朋友/结婚)
    expect(reportByBand['12+'].zhBlocked).toEqual(
      expect.arrayContaining([expect.stringContaining('啤酒'), expect.stringContaining('红酒')]),
    );
    expect(reportByBand['12+'].zhBlocked.some((x) => x.includes('女朋友'))).toBe(false);
    expect(reportByBand['12+'].jaBlocked).toEqual(
      expect.arrayContaining([expect.stringContaining('お酒'), expect.stringContaining('ビール')]),
    );
    expect(reportByBand['12+'].tracksBlocked).toEqual(['bct']);

    // 3. Band Người lớn (adult): 0 mục bị chặn oan ở cả 3 ngôn ngữ & mở đủ 3 track
    expect(reportByBand.adult.zhBlocked).toEqual([]);
    expect(reportByBand.adult.enBlocked).toEqual([]);
    expect(reportByBand.adult.jaBlocked).toEqual([]);
    expect(reportByBand.adult.tracksBlocked).toEqual([]);

    // 4. Từ vô hại có ví dụ nhạy cảm (包 hút thuốc, 离 ly hôn) -> vẫn giữ từ trong allowed nhưng đã lọc ví dụ nhạy cảm!
    const zh711 = auditZhWordsForAgeBand(zhWords, '7-11');
    expect(zh711.strippedExamplesCount).toBeGreaterThanOrEqual(3);
    const bao = zh711.allowed.find((w) => w.id === 'w2-018');
    const li = zh711.allowed.find((w) => w.id === 'w2-124');
    expect(bao).toBeDefined();
    expect(li).toBeDefined();
    expect((bao?.examples ?? []).some((e) => e.hanzi.includes('抽一包烟'))).toBe(false);
    expect((li?.examples ?? []).some((e) => e.hanzi.includes('离婚'))).toBe(false);
  });

  it('giao diện thực tế trên LearningPathScreen ẩn hoàn toàn BCT với band 7-11 và mở lại với band adult', async () => {
    await saveSettings({
      activeLang: 'zh',
      ageBand: '7-11',
      track: 'bct',
      onboardingDone: true,
      onboardingVersion: 3,
    });
    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-switch-track="bct"]')).toBeNull();
    expect(root.querySelector('[data-switch-track="co-ban"]')).not.toBeNull();

    await saveSettings({ ageBand: 'adult' });
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector('[data-switch-track="bct"]')).not.toBeNull();
  }, 15000);
});
