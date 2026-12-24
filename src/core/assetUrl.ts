/**
 * Resolves static public asset URLs (`/data/...`, `/images/...`, `/audio/...`) cleanly
 * across both root deployments (`/` on localhost / custom domain / Cloudflare Workers)
 * and GitHub Pages project subpaths (`/tu-sach-moc-thu/`).
 */
export function withBase(path: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const rawBase =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
    '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const clean = path.startsWith('/') ? path.slice(1) : path;
  return `${base}${clean}`;
}
