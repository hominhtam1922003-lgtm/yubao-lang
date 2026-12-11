/**
 * Chuẩn hoá chuỗi tìm kiếm không dấu tiếng Việt & IPA (`vietnameseSearch.ts` — Cụm H #46 + Wave 14 GỐC 7):
 * - Cho phép gõ `"ca phe"` hoặc `"cà phê"` tìm ra `"cà phê / coffee"`, `"nhat"` ra `"NHẬT / mặt trời"`.
 * - Chuẩn hoá dấu gạch chéo / trọng âm IPA (`/ˈkɔːfi/`, `kofi`, `həloʊ`, `aɪ`) để tra IPA chuẩn xác như gợi ý.
 */
export function foldVietnameseForSearch(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function foldIpaForSearch(raw: string): string {
  return (raw || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\/\[\]ˈˌːˑ.()]/g, '')
    .replace(/ɡ/g, 'g')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesAccentInsensitive(haystack: string | undefined | null, query: string): boolean {
  const q = foldVietnameseForSearch(query);
  if (!q) return true;
  const h = foldVietnameseForSearch(haystack ?? '');
  if (h.includes(q)) return true;
  // Mục 16: Hỗ trợ gõ Pinyin liền không khoảng trắng ("nihao" khớp "nǐ hǎo", "zaoshanghao" khớp "zǎo shang hǎo")
  const qCompact = q.replace(/\s+/g, '');
  if (qCompact.length >= 2 && h.replace(/\s+/g, '').includes(qCompact)) return true;
  const qIpa = foldIpaForSearch(query);
  if (qIpa && foldIpaForSearch(haystack ?? '').includes(qIpa)) return true;
  return false;
}

/**
 * Khoảng cách Levenshtein giới hạn cho gợi ý gõ sai gần đúng (Wave 15 #16).
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Gợi ý từ gần đúng khi người học gõ sai chính tả ở cả 3 ngôn ngữ Trung / Anh / Nhật (Wave 15 #16).
 */
export function findFuzzySuggestions<T>(
  query: string,
  items: readonly T[],
  getFields: (item: T) => readonly (string | undefined | null)[],
  maxResults = 4,
): T[] {
  const q = foldVietnameseForSearch(query);
  if (q.length < 2) return [];
  const maxDist = q.length <= 3 ? 1 : q.length <= 6 ? 2 : 3;
  const scored: { item: T; score: number }[] = [];

  for (const item of items) {
    let best = Number.POSITIVE_INFINITY;
    for (const rawField of getFields(item)) {
      if (!rawField) continue;
      const folded = foldVietnameseForSearch(rawField);
      if (!folded) continue;
      const compact = folded.replace(/\s+/g, '');
      const parts = [folded, ...(compact !== folded ? [compact] : []), ...folded.split(/[\s,;/()·\-]+/).filter((p) => p.length >= 2)];
      for (const part of parts) {
        if (Math.abs(part.length - q.length) > maxDist) continue;
        const d = levenshteinDistance(q, part);
        if (d <= maxDist && d < best) {
          best = d;
        }
      }
      // Bonus prefix overlap for longer typos
      if (best === Number.POSITIVE_INFINITY && q.length >= 3 && folded.startsWith(q.slice(0, 3))) {
        best = maxDist + 0.5;
      }
    }
    if (Number.isFinite(best)) {
      scored.push({ item, score: best });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, maxResults).map((x) => x.item);
}
