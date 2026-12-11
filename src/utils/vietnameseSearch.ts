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
  if (foldVietnameseForSearch(haystack ?? '').includes(q)) return true;
  const qIpa = foldIpaForSearch(query);
  if (qIpa && foldIpaForSearch(haystack ?? '').includes(qIpa)) return true;
  return false;
}
