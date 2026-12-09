// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho DT2-008 (Sổ lỗi đợt 2):
 * - Chuẩn viết cho trẻ: 1 ý 1 câu; <= 10 từ/câu ở band 4–6, <= 14 từ/câu ở band 7–11.
 * - Quét máy toàn bộ 224 usageNoteVi, 30 vi-traps.json, 880 chuỗi trong stage-1..4/lessons.json
 *   và 34 chuỗi hướng dẫn UI: 0 thuật ngữ ngôn ngữ học / văn hành chính trần còn sót ở band trẻ.
 * - Hai tầng văn bản: tầng 1 đơn giản cho trẻ, tầng 2 ("Tìm hiểu thêm") giữ giải thích sâu cho 7–11/ba mẹ;
 *   band `adult` giữ nguyên 100% văn bản gốc.
 * - Kiểm tra DOM thực tế ở DuoLessonScreen & LangLessonScreen.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adaptBadgeForAgeBand,
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  CHILD_SENTENCE_MAX_WORDS,
  CHILD_UI_COPY_REWRITES,
  hasBareLinguisticJargon,
  maxSentenceWordsVi,
  renderLearnMoreDetailsHtml,
} from './childCopyAdapter';
import { clearAllDbStores, resetDbHandle } from './db';
import { saveSettings } from './srsEngine';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';

function installContentFetchMock(): void {
  const rootDir = process.cwd();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const cleanRel = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '').split('?')[0];
      const candidates = [
        path.join(rootDir, cleanRel),
        path.join(rootDir, 'public', cleanRel),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
          const buf = fs.readFileSync(p);
          return new Response(buf, {
            status: 200,
            headers: {
              'content-type': cleanRel.endsWith('.json') ? 'application/json' : 'application/octet-stream',
            },
          });
        }
      }
      return new Response('Not found', { status: 404 });
    }),
  );
}

function installCleanStorage(): void {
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

describe('DT2-008: Chuẩn tiếng Việt cho band trẻ & quét thuật ngữ trần toàn bộ kho nội dung', () => {
  beforeEach(async () => {
    resetDbHandle();
    installCleanStorage();
    document.body.innerHTML = '';
    await clearAllDbStores();
    installContentFetchMock();
  });

  it('34 chuỗi hướng dẫn UI đạt chuẩn độ dài (<=10 từ band 4–6, <=14 từ band 7–11) và 0 thuật ngữ cấm', () => {
    expect(CHILD_UI_COPY_REWRITES.length).toBeGreaterThanOrEqual(30);

    const violations: string[] = [];
    for (const r of CHILD_UI_COPY_REWRITES) {
      const w46 = maxSentenceWordsVi(r.after46);
      const w711 = maxSentenceWordsVi(r.after711);
      const j46 = hasBareLinguisticJargon(r.after46);
      const j711 = hasBareLinguisticJargon(r.after711);

      if (w46 > CHILD_SENTENCE_MAX_WORDS['4-6']) {
        violations.push(`${r.id} (4-6) vượt ${CHILD_SENTENCE_MAX_WORDS['4-6']} từ (${w46}): ${r.after46}`);
      }
      if (w711 > CHILD_SENTENCE_MAX_WORDS['7-11']) {
        violations.push(`${r.id} (7-11) vượt ${CHILD_SENTENCE_MAX_WORDS['7-11']} từ (${w711}): ${r.after711}`);
      }
      if (j46.length > 0) violations.push(`${r.id} (4-6) còn thuật ngữ ${j46.join(',')}`);
      if (j711.length > 0) violations.push(`${r.id} (7-11) còn thuật ngữ ${j711.join(',')}`);

      // Xác nhận adaptInstructionForAgeBand áp đúng bảng viết lại, và adult giữ nguyên gốc
      expect(adaptInstructionForAgeBand(r.before, '4-6')).toBe(r.after46);
      expect(adaptInstructionForAgeBand(r.before, '7-11')).toBe(r.after711);
      expect(adaptInstructionForAgeBand(r.before, 'adult')).toBe(r.before);
    }

    expect(violations).toEqual([]);
  });

  it('Quét toàn bộ 224 usageNoteVi trong stage-1..4/words.json: bắt được ~20% lỗi cũ và sau chuyển đổi = 0 vi phạm', () => {
    const rootDir = process.cwd();
    let totalNotes = 0;
    let rawJargonCount = 0;
    const remainingViolations: string[] = [];

    for (let s = 1; s <= 4; s++) {
      const f = path.join(rootDir, 'content', `stage-${s}`, 'words.json');
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      const words: Array<{ id: string; hanzi: string; usageNoteVi?: string }> = Array.isArray(data)
        ? data
        : (data.words ?? []);

      for (const w of words) {
        if (!w.usageNoteVi) continue;
        totalNotes++;
        const rawHits = hasBareLinguisticJargon(w.usageNoteVi);
        if (rawHits.length > 0) rawJargonCount++;

        // Band adult giữ nguyên 100%
        const adultRes = adaptExplanationForAgeBand(w.usageNoteVi, 'adult');
        expect(adultRes.simpleVi).toBe(w.usageNoteVi);
        expect(adultRes.wasSimplified).toBe(false);

        // Band trẻ (4-6 và 7-11) phải sạch 0 thuật ngữ trần
        for (const band of ['4-6', '7-11'] as const) {
          const adapted = adaptExplanationForAgeBand(w.usageNoteVi, band);
          const rem = hasBareLinguisticJargon(adapted.simpleVi);
          if (rem.length > 0) {
            remainingViolations.push(`${w.id} (${band}): [${rem.join(', ')}] -> ${adapted.simpleVi}`);
          }
          // Band 7-11 khi đơn giản hóa phải giữ tầng 2 ("Tìm hiểu thêm")
          if (band === '7-11' && rawHits.length > 0) {
            expect(adapted.deeperVi).toBe(w.usageNoteVi);
          }
          // Band 4-6 không đưa khối ngữ pháp dài tầng 2 lên màn hình
          if (band === '4-6') {
            expect(adapted.deeperVi).toBeUndefined();
          }
        }
      }
    }

    expect(totalNotes).toBeGreaterThanOrEqual(220);
    // Bắt đúng lỗi cũ từ kiểm toán (~20% trong 224 ghi chú)
    expect(rawJargonCount).toBeGreaterThanOrEqual(40);
    // Sau chuyển đổi: 0 vi phạm
    expect(remainingViolations).toEqual([]);
  });

  it('Quét toàn bộ vi-traps.json (30 bẫy) và stage-1..4/lessons.json: 0 thuật ngữ trần còn sót ở band trẻ', () => {
    const rootDir = process.cwd();
    const trapsData = JSON.parse(
      fs.readFileSync(path.join(rootDir, 'content', 'explanations', 'vi-traps.json'), 'utf8'),
    );
    const traps: Array<{ id: string; headlineVi: string; bulletsVi?: string[] }> = trapsData.traps ?? [];
    expect(traps.length).toBeGreaterThanOrEqual(25);

    const trapViolations: string[] = [];
    for (const t of traps) {
      for (const text of [t.headlineVi, ...(t.bulletsVi ?? [])]) {
        const res = adaptExplanationForAgeBand(text, '7-11');
        const rem = hasBareLinguisticJargon(res.simpleVi);
        if (rem.length > 0) trapViolations.push(`${t.id}: [${rem.join(', ')}] -> ${res.simpleVi}`);
      }
    }
    expect(trapViolations).toEqual([]);

    // Quét stage-1..4/lessons.json
    const lessonViolations: string[] = [];
    let checkedLessonStrings = 0;
    for (let s = 1; s <= 4; s++) {
      const f = path.join(rootDir, 'content', `stage-${s}`, 'lessons.json');
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      const arr = Array.isArray(data) ? data : (data.lessons ?? []);
      const walk = (obj: unknown, loc: string) => {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj)) {
          obj.forEach((item, idx) => walk(item, `${loc}[${idx}]`));
          return;
        }
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          if (
            typeof v === 'string' &&
            /(explainVi|commonMistakeVi|vsVietnameseVi|cultureTipVi|promptVi)$/.test(k)
          ) {
            checkedLessonStrings++;
            const out =
              k === 'promptVi'
                ? adaptInstructionForAgeBand(v, '7-11')
                : adaptExplanationForAgeBand(v, '7-11').simpleVi;
            const rem = hasBareLinguisticJargon(out);
            if (rem.length > 0) lessonViolations.push(`s${s}:${loc}.${k}: [${rem.join(', ')}]`);
          } else if (typeof v === 'object') {
            walk(v, loc ? `${loc}.${k}` : k);
          }
        }
      };
      walk(arr, '');
    }
    expect(checkedLessonStrings).toBeGreaterThan(500);
    expect(lessonViolations).toEqual([]);
  });

  it('DOM thực tế DuoLessonScreen (4–6 & 7–11) và LangLessonScreen (7–11) hiển thị câu ngắn, 0 thuật ngữ trần và có tầng 2 Tìm hiểu thêm', async () => {
    // 1. DuoLessonScreen với band 4-6
    await saveSettings({ ageBand: '4-6', startingLevel: 1 });
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const root46 = document.createElement('div');
    document.body.appendChild(root46);
    const cleanup46 = await renderDuoLessonScreen(root46, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    const prompt46 = root46.querySelector('[data-lesson-prompt]')?.textContent?.trim() ?? '';
    expect(prompt46.length).toBeGreaterThan(0);
    expect(maxSentenceWordsVi(prompt46)).toBeLessThanOrEqual(CHILD_SENTENCE_MAX_WORDS['4-6']);
    expect(hasBareLinguisticJargon(prompt46)).toEqual([]);
    cleanup46();
    root46.remove();

    // 2. DuoLessonScreen với band 7-11
    await saveSettings({ ageBand: '7-11', startingLevel: 1 });
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const root711 = document.createElement('div');
    document.body.appendChild(root711);
    const cleanup711 = await renderDuoLessonScreen(root711, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    const prompt711 = root711.querySelector('[data-lesson-prompt]')?.textContent?.trim() ?? '';
    expect(prompt711.length).toBeGreaterThan(0);
    expect(maxSentenceWordsVi(prompt711)).toBeLessThanOrEqual(CHILD_SENTENCE_MAX_WORDS['7-11']);
    expect(hasBareLinguisticJargon(prompt711)).toEqual([]);
    cleanup711();
    root711.remove();

    // 3. LangLessonScreen (EN) với band 7-11
    await saveSettings({ ageBand: '7-11', startingLevel: 1 });
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const rootEn = document.createElement('div');
    document.body.appendChild(rootEn);
    const cleanupEn = await renderLangLessonScreen(rootEn, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    const promptEn = rootEn.querySelector('[data-lesson-prompt]')?.textContent?.trim() ?? '';
    expect(promptEn.length).toBeGreaterThan(0);
    expect(maxSentenceWordsVi(promptEn)).toBeLessThanOrEqual(CHILD_SENTENCE_MAX_WORDS['7-11']);
    expect(hasBareLinguisticJargon(promptEn)).toEqual([]);
    cleanupEn();
    rootEn.remove();

    // 4. Hộp tầng 2 "Tìm hiểu thêm" hiển thị cho 7-11 và ẩn với 4-6 / adult
    const adaptedNote = adaptExplanationForAgeBand(
      'Biến điệu thanh 3: hai thanh 3 đi liền (nǐ + hǎo) đọc thành ní hǎo cho êm miệng!',
      '7-11',
    );
    expect(hasBareLinguisticJargon(adaptedNote.simpleVi)).toEqual([]);
    const detailsHtml711 = renderLearnMoreDetailsHtml(adaptedNote.deeperVi, '7-11', (s) => s);
    expect(detailsHtml711).toContain('data-child-learn-more');
    expect(detailsHtml711).toContain('Tìm hiểu thêm');
    expect(renderLearnMoreDetailsHtml(adaptedNote.deeperVi, '4-6', (s) => s)).toBe('');
    expect(renderLearnMoreDetailsHtml(adaptedNote.deeperVi, 'adult', (s) => s)).toBe('');

    // 5. Badge cũng sạch thuật ngữ ở band trẻ
    expect(hasBareLinguisticJargon(adaptBadgeForAgeBand('Cấu tạo chữ · Ghép bộ thủ', '7-11'))).toEqual([]);
    expect(hasBareLinguisticJargon(adaptBadgeForAgeBand('Nghe câu · Xếp Hán tự', '4-6'))).toEqual([]);
  });

  it('Tài liệu đối chiếu docs/audit/dt2-008-child-copy-rewrites.md tồn tại và liệt kê đủ chuỗi đã sửa cho Gaia', () => {
    const docPath = path.join(process.cwd(), 'docs', 'audit', 'dt2-008-child-copy-rewrites.md');
    expect(fs.existsSync(docPath)).toBe(true);
    const content = fs.readFileSync(docPath, 'utf8');
    expect(content).toContain('DT2-008');
    for (const r of CHILD_UI_COPY_REWRITES) {
      expect(content).toContain(`\`${r.id}\``);
    }
    expect(content).toContain('`w-001`');
    expect(content).toContain('`w-019`');
    expect(content).toContain('`en-look-forward-to-v`');
  });
});
