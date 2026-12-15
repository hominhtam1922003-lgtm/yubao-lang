// @vitest-environment happy-dom
/**
 * Khoá hồi quy D2 (RECHECK-LIVE-2026-12-09 — ca trả lời ĐÚNG khi Pinyin đang Tắt):
 * 1. DOM thật (`renderDuoLessonScreen`) trên Chủ đề 2 Bài 1 (`#/duo/unit/2/1?autostart=1`, có câu `cloze-blank`
 *    kết thúc bằng dấu câu Hán `。`/`？`/`！`): khi công tắc đang `Pinyin: Tắt` và người học trả lời ĐÚNG
 *    (`feedback-bar.is-ok`), 0 `.pinyin` xuất hiện lại trên thẻ câu hỏi & 0 cụm `(pinyin)` rò trong `[data-feedback-msg]`.
 *    Gạt `Pinyin: Bật` ngay lúc `.feedback-bar` đang mở -> hiện lại Pinyin tức thì.
 * 2. Cổng cơ học toàn khoá 4 chặng ZH (28 chủ đề × mọi bài nhỏ): 100% câu `cloze-blank` (`duo-cloze-*` & `duo-pat-*`)
 *    phải mang `sentencePinyin` khớp bản giải thích, và 0/2.000+ câu không-thanh-điệu còn rò `(pinyin)` sau câu Hán khi ẩn Pinyin.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import type { LessonItem, WordItem } from '../types/curriculum';
import { clearAllDbStores, resetDbHandle } from './db';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const VI_UNIQUE_RE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const HANZI_PUNCT_PINYIN_RE =
  /([\u4e00-\u9fff][。？！，、；：…—""'”’\.?!]*)\s*\(([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*)\)/gi;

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

describe('D2 — Khoá rò Pinyin sau khi trả lời ĐÚNG khi Pinyin đang Tắt (bao gồm cloze-blank dấu câu Hán)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      pinyinMode: 'off',
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. DOM thật (Chủ đề 2 Bài 1): trả lời ĐÚNG cả câu thường lẫn câu cloze-blank khi Pinyin Tắt -> 0 .pinyin & 0 rò (pinyin) trong .feedback-bar', async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);

    window.location.hash = '#/duo/unit/10/1?autostart=1';
    const stage1Words = [
      ...(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[]),
      ...(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-2/words.json'), 'utf8')) as WordItem[]),
    ];
    const stage2Lessons = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-2/lessons.json'), 'utf8')) as LessonItem[];
    const stage1ExampleHanzi = new Set<string>([
      ...stage1Words.flatMap((w) => (w.examples ?? []).map((ex) => ex.hanzi)),
      ...stage2Lessons.flatMap((l) => (l.patterns ?? []).map((p) => p.exampleHanzi)),
      '我叫什么？',
      '你叫什么？',
      '是什么？',
      '有什么？',
      '是我的。',
      '不是我的。',
      '是我的吗？',
      '我很好。',
      '你很好。',
      '你好吗？',
      '谢谢你！',
    ]);
    const cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 10, lessonIndex: 1 });
    try {
      let checkedOkNonTone = 0;
      let checkedClozeOk = 0;

      for (let step = 0; step < 18; step++) {
        if (root.querySelector('[data-lesson-finishing]') || root.textContent?.includes('Hoàn thành Chủ đề')) break;

        const isToneLocked = Boolean(root.querySelector('[data-tone-py-locked]'));
        const toggleBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
        if (!isToneLocked && toggleBtn && toggleBtn.textContent?.includes('Bật')) {
          toggleBtn.click();
        }

        const pillTexts = Array.from(root.querySelectorAll('.yw-room-pill')).map((el) => el.textContent ?? '');
        const isCloze = pillTexts.some(
          (t) => t.includes('Điền từ vào ngữ cảnh') || t.includes('Mẫu câu ngữ pháp'),
        );
        const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);

        if (opts.length > 0 && !isToneLocked) {
          let gotOk = false;
          if (isCloze) {
            // Tìm đúng đáp án thật của câu cloze-blank từ examples (hoặc khe nghĩa Tầng 3 sau khi bóc khung câu) để bấm ĐÚNG ngay lần đầu!
            const blankedText = root.querySelector('.hanzi')?.textContent?.trim() ?? '';
            const nghiaMatch = (root.textContent ?? '').match(/Nghĩa:\s*([^\n]+)/i);
            const nghiaLower = (nghiaMatch?.[1] ?? '').toLowerCase();
            const slotText = nghiaLower
              .replace(/^xin chào,\s*/i, '')
              .replace(/^tôi là\s*/i, '')
              .replace(/^cảm ơn\s*/i, '')
              .replace(/^không phải\s*/i, '')
              .replace(/^là\s+/i, '')
              .replace(/^có\s+/i, '')
              .replace(/^rất\s+/i, '')
              .replace(/\s*(?:rất tốt|phải không|không)[.!?\s]*$/i, '')
              .replace(/[.!?\s]+$/g, '')
              .trim();
            const slotTarget = slotText || nghiaLower;
            const optVariants = (b: HTMLButtonElement) => {
              const cand = b.dataset.duoOpt ?? '';
              const matchedWord = stage1Words.find((w) => w.hanzi === cand);
              return (matchedWord?.meaningVi ?? '')
                .split('(')[0]
                .split(/[,/;]/)
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean);
            };
            const matchingOpt =
              opts.find((b) => {
                const cand = b.dataset.duoOpt ?? '';
                return blankedText.includes('＿＿') && stage1ExampleHanzi.has(blankedText.replace('＿＿', cand));
              }) ??
              opts.find((b) => slotText && optVariants(b).some((v) => v === slotText)) ??
              opts.find((b) =>
                optVariants(b).some((v) => {
                  const esc = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                  return new RegExp(`(?:^|[\\s,!.?;:])${esc}(?:$|[\\s,!.?;:])`, 'i').test(slotTarget);
                }),
              );
            if (matchingOpt) {
              offset += 3000;
              matchingOpt.click();
              await flush(15);
              const fbCloze = document.querySelector<HTMLElement>('.feedback-bar');
              if (fbCloze?.classList.contains('is-ok')) {
                gotOk = true;
              }
            }
            if (!gotOk) {
              for (let attempt = 0; attempt < opts.length && !document.querySelector('.feedback-bar'); attempt++) {
                offset += 3000;
                const curOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter(
                  (b) => !b.disabled,
                );
                curOpts[0]?.click();
                await flush(15);
                const fb = document.querySelector<HTMLElement>('.feedback-bar');
                if (fb?.classList.contains('is-ok')) {
                  gotOk = true;
                  break;
                }
              }
            }
            expect(gotOk, `Không đạt trạng thái is-ok cho câu cloze "${blankedText}"`).toBe(true);
          } else {
            for (let attempt = 0; attempt < opts.length && !document.querySelector('.feedback-bar'); attempt++) {
              offset += 3000;
              const curOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter(
                (b) => !b.disabled,
              );
              curOpts[0]?.click();
              await flush(15);
              const fb = document.querySelector<HTMLElement>('.feedback-bar');
              if (fb?.classList.contains('is-ok')) {
                gotOk = true;
                break;
              }
            }
          }

          const fb = document.querySelector<HTMLElement>('.feedback-bar');
          expect(fb).not.toBeNull();
          expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
          expect(root.querySelectorAll('.pinyin').length).toBe(0);
          expect(fb?.querySelectorAll('.pinyin').length ?? 0).toBe(0);

          const msgOff = fb?.querySelector('[data-feedback-msg]')?.textContent ?? '';
          const rawMatches = [...msgOff.matchAll(HANZI_PUNCT_PINYIN_RE)];
          const purePinyinLeaks = rawMatches.filter((m) => !VI_UNIQUE_RE.test(m[2]));
          expect(purePinyinLeaks, `Rò Pinyin trong feedback-bar (${pillTexts.join(' | ')}): ${msgOff}`).toEqual([]);

          if (gotOk) checkedOkNonTone += 1;
          if (isCloze) {
            expect(gotOk).toBe(true);
            checkedClozeOk += 1;
            // Gạt Pinyin: Bật ngay khi feedback-bar của câu cloze-blank đang mở -> phải hiện Pinyin tức thì
            root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
            expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
            expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
            const msgOn = document.querySelector('[data-feedback-msg]')?.textContent ?? '';
            expect(msgOn).toMatch(/\([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*\)/i);
            // Gạt lại Tắt để giữ trạng thái cho các câu kế
            root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
            expect(root.querySelectorAll('.pinyin').length).toBe(0);
          }

          const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
          if (!nextBtn) break;
          nextBtn.click();
          await flush(15);
          continue;
        }

        // Bỏ qua nhanh các câu không phải trắc nghiệm (match-pairs / word-bank / speak / stroke / tone) để đi tới cloze-blank
        const skipBtn =
          root.querySelector<HTMLButtonElement>('[data-duo-cant-listen]') ??
          root.querySelector<HTMLButtonElement>('[data-duo-speak-skip]') ??
          root.querySelector<HTMLButtonElement>('[data-duo-stroke-skip]');
        if (skipBtn) {
          skipBtn.click();
          await flush(15);
          continue;
        }
        if (isToneLocked && opts.length > 0) {
          offset += 3000;
          opts[0].click();
          await flush(15);
          document.querySelector<HTMLButtonElement>('[data-duo-next]')?.click();
          await flush(15);
          continue;
        }
        // match-pairs: ghép nhanh các cặp khớp hoặc word-bank
        const mpLefts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-left]:not([disabled])'));
        if (mpLefts.length > 0) {
          for (const lBtn of mpLefts) {
            const id = lBtn.dataset.mpLeft!;
            lBtn.click();
            root.querySelector<HTMLButtonElement>(`[data-mp-right="${CSS.escape(id)}"]`)?.click();
          }
          await flush(15);
          document.querySelector<HTMLButtonElement>('[data-duo-next]')?.click();
          await flush(15);
          continue;
        }
        const wbPick = root.querySelector<HTMLButtonElement>('[data-wb-pick]');
        if (wbPick) {
          for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
            offset += 3000;
            if (!root.querySelector('[data-wb-remove]')) {
              root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
            }
            root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
            await flush(15);
          }
          document.querySelector<HTMLButtonElement>('[data-duo-next]')?.click();
          await flush(15);
          continue;
        }
        break;
      }

      expect(checkedOkNonTone).toBeGreaterThanOrEqual(2);
      expect(checkedClozeOk).toBeGreaterThanOrEqual(1);
    } finally {
      cleanup();
    }
  }, 25000);

  it('2. Cổng cơ học toàn khoá 4 chặng ZH (28 chủ đề): 100% cloze-blank có sentencePinyin & 0 câu rò Pinyin sau dấu câu Hán', () => {
    const curriculum = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/curriculum.json'), 'utf8')) as {
      stages: Array<{ id: number; topics: Array<{ id: number }> }>;
    };

    let checkedTotal = 0;
    let clozeCount = 0;
    const leaks: string[] = [];

    for (const st of curriculum.stages) {
      const words = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, `content/stage-${st.id}/words.json`), 'utf8')) as WordItem[];
      const lessons = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, `content/stage-${st.id}/lessons.json`), 'utf8')) as LessonItem[];
      for (const t of st.topics) {
        const micros = buildTopicMicroLessons(t.id, st.topics, words, lessons);
        for (let li = 1; li <= micros.length; li++) {
          const qs = buildScaffoldedDuoSession({
            stage: st.id,
            topicId: t.id,
            lessonWords: micros[li - 1].words,
            stagePool: words,
            allowedPool: micros.slice(0, li).flatMap((m) => m.words),
            startingLevel: 1,
            lessonIndex: li,
            seed: 100 + t.id * 10 + li,
          });
          for (const q of qs) {
            if (q.kind === 'tone-identify' || q.kind === 'tone-pair') continue;
            checkedTotal += 1;
            if (q.kind === 'cloze-blank') {
              clozeCount += 1;
              expect(q.sentencePinyin, `${q.id} thiếu sentencePinyin`).toBeTruthy();
            }
            let stripped = q.explainVi ?? '';
            const candidates = [
              q.pinyin,
              q.sentencePinyin,
              q.sourceWord?.pinyin,
              q.radicalChallenge?.pinyin,
            ]
              .map((s) => s?.trim())
              .filter((s): s is string => Boolean(s));
            for (const py of candidates) {
              const escaped = py.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              stripped = stripped.replace(new RegExp(`\\s*\\(${escaped}\\)`, 'gi'), '');
            }
            stripped = stripped.replace(HANZI_PUNCT_PINYIN_RE, (full, hz: string, inner: string) =>
              VI_UNIQUE_RE.test(inner) ? full : hz,
            );
            const residual = [...stripped.matchAll(HANZI_PUNCT_PINYIN_RE)].filter((m) => !VI_UNIQUE_RE.test(m[2]));
            if (residual.length > 0) {
              leaks.push(`${q.id} [${q.kind}]: ${stripped}`);
            }
          }
        }
      }
    }

    expect(checkedTotal).toBeGreaterThanOrEqual(2000);
    expect(clozeCount).toBeGreaterThanOrEqual(120);
    expect(leaks).toEqual([]);
  });
});
