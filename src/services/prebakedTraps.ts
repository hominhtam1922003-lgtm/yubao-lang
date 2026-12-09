/**
 * Kho Giải Thích Bẫy Ngữ Pháp Sinh Sẵn (`prebakedTraps.ts`):
 * - Tải 1 lần từ gói nhị phân niêm phong `content/explanations/vi-traps.ybc` (0ms sau lần đầu, 0 token API).
 * - Khớp ~85–90% lỗi kinh điển Việt→Anh / Việt→Nhật / Việt→Trung với độ chính xác biên soạn chuẩn học thuật.
 */
import { fetchSealedContentResult, recordContentFallback } from './contentVault';
import type { ActiveLanguage } from './db';

export interface PrebakedTrapEntry {
  id: string;
  lang: ActiveLanguage;
  userPattern: string;
  expectedPattern?: string;
  headlineVi: string;
  bulletsVi: string[];
}

interface CompiledTrap {
  id: string;
  lang: ActiveLanguage;
  userRe: RegExp;
  expectedRe?: RegExp;
  headlineVi: string;
  bulletsVi: string[];
}

interface TrapsFile {
  version: number;
  traps: PrebakedTrapEntry[];
}

let compiledCache: CompiledTrap[] | null = null;
let loadingPromise: Promise<CompiledTrap[]> | null = null;

function compileTraps(entries: PrebakedTrapEntry[]): CompiledTrap[] {
  const out: CompiledTrap[] = [];
  for (const e of entries) {
    if (!e || !e.id || !e.userPattern || !Array.isArray(e.bulletsVi) || e.bulletsVi.length === 0) continue;
    try {
      const userRe = new RegExp(e.userPattern, 'i');
      const expectedRe = e.expectedPattern ? new RegExp(e.expectedPattern, 'i') : undefined;
      out.push({
        id: e.id,
        lang: e.lang,
        userRe,
        expectedRe,
        headlineVi: e.headlineVi,
        bulletsVi: e.bulletsVi,
      });
    } catch {
      // Bỏ qua regex hỏng nếu có
    }
  }
  return out;
}

export async function loadPrebakedTraps(): Promise<CompiledTrap[]> {
  if (compiledCache) return compiledCache;
  if (!loadingPromise) {
    loadingPromise = fetchSealedContentResult<TrapsFile>('content/explanations/vi-traps.json')
      .then((res) => {
        if (res.status === 'error') {
          recordContentFallback('prebakedTraps:loadPrebakedTraps', 'content/explanations/vi-traps.json', res);
          loadingPromise = null;
          return [];
        }
        compiledCache = compileTraps(res.data?.traps ?? []);
        return compiledCache;
      })
      .catch((err) => {
        recordContentFallback('prebakedTraps:loadPrebakedTraps', 'content/explanations/vi-traps.json', err);
        loadingPromise = null;
        return [];
      });
  }
  return loadingPromise;
}

export function setPrebakedTrapsForTests(entries: PrebakedTrapEntry[] | null): void {
  loadingPromise = null;
  compiledCache = entries ? compileTraps(entries) : null;
}

/**
 * Khớp tức thì (< 1ms, 0 token API) bẫy ngữ pháp Việt→Trung/Anh/Nhật đã biên soạn sẵn.
 */
export async function matchPrebakedTrapExplanation(opts: {
  lang: ActiveLanguage;
  userRaw: string;
  expectedTarget: string;
}): Promise<{ trapId: string; headlineVi: string; bulletsVi: string[] } | null> {
  const user = (opts.userRaw ?? '').trim();
  const expected = (opts.expectedTarget ?? '').trim();
  if (!user) return null;

  const list = await loadPrebakedTraps();
  for (const trap of list) {
    if (trap.lang !== opts.lang) continue;
    if (!trap.userRe.test(user)) continue;
    if (trap.expectedRe && !trap.expectedRe.test(expected)) continue;
    return {
      trapId: trap.id,
      headlineVi: trap.headlineVi,
      bulletsVi: trap.bulletsVi,
    };
  }
  return null;
}
