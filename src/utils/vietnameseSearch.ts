/**
 * Chuẩn hoá chuỗi tìm kiếm không dấu tiếng Việt (`vietnameseSearch.ts` — Cụm H #46):
 * Cho phép gõ `"ca phe"` tìm ra `"cà phê / coffee"`, `"nhat"` ra `"NHẬT / mặt trời"`, v.v.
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

export function matchesAccentInsensitive(haystack: string | undefined | null, query: string): boolean {
  const q = foldVietnameseForSearch(query);
  if (!q) return true;
  return foldVietnameseForSearch(haystack ?? '').includes(q);
}
