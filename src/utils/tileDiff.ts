/**
 * So sánh từng thẻ từ (Tile-by-Tile Diff) khi người học ghép sai câu ở bài `word-bank` / `listen-tap` / `translate-*`.
 * Giúp người học nhìn ra ngay thẻ nào đúng vị trí (xanh), thẻ nào sai/lệch trật tự (đỏ), không cần đoán mò.
 */
import { escapeHtml } from './html';

export interface TileDiffItem {
  token: string;
  matched: boolean;
}

function tokenizeForDiff(lang: 'zh' | 'en' | 'ja' | 'vi', raw: string): string[] {
  const clean = String(raw ?? '').trim();
  if (!clean) return [];
  if (lang === 'en' || lang === 'vi') {
    return clean
      .replace(/[’‘]/g, "'")
      .replace(/[.,!?;:"“”()—–]/g, '')
      .split(/\s+/)
      .map((t) => t.replace(/^'+|'+$/g, '').trim())
      .filter(Boolean);
  }
  return Array.from(clean.replace(/[，。！？、；：.,!?\s\u3000「」『』・]/g, ''));
}

export function computeTileDiff(opts: {
  lang: 'zh' | 'en' | 'ja' | 'vi';
  userRaw: string;
  expected: string;
  userTokens?: readonly string[];
  expectedTokens?: readonly string[];
}): { userItems: TileDiffItem[]; expectedTokens: string[] } {
  const { lang, userRaw, expected } = opts;
  const uToks = opts.userTokens && opts.userTokens.length > 0 ? [...opts.userTokens] : tokenizeForDiff(lang, userRaw);
  const eToks =
    opts.expectedTokens && opts.expectedTokens.length > 0 ? [...opts.expectedTokens] : tokenizeForDiff(lang, expected);

  const norm = (s: string) => s.replace(/[’‘]/g, "'").trim().toLowerCase();
  const userItems: TileDiffItem[] = uToks.map((tok, i) => ({
    token: tok,
    matched: i < eToks.length && norm(tok) === norm(eToks[i]),
  }));
  return { userItems, expectedTokens: eToks };
}

export function renderTileDiffFeedbackHtml(opts: {
  lang: 'zh' | 'en' | 'ja' | 'vi';
  userRaw?: string;
  expected?: string;
  userTokens?: readonly string[];
  expectedTokens?: readonly string[];
}): string {
  const userRaw = String(opts.userRaw ?? '').trim();
  const expected = String(opts.expected ?? '').trim();
  if (!userRaw || !expected) return '';

  const { userItems, expectedTokens } = computeTileDiff({
    lang: opts.lang,
    userRaw,
    expected,
    userTokens: opts.userTokens,
    expectedTokens: opts.expectedTokens,
  });
  if (userItems.length === 0 || expectedTokens.length === 0) return '';

  const userChips = userItems
    .map((item) =>
      item.matched
        ? `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:8px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:12.5px;font-weight:700;">${escapeHtml(item.token)}</span>`
        : `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:8px;background:var(--ac-err-soft);border:1px solid var(--ac-err);color:var(--ac-err);font-size:12.5px;font-weight:700;text-decoration:line-through;">${escapeHtml(item.token)}</span>`,
    )
    .join('');

  const expectedChips = expectedTokens
    .map(
      (tok) =>
        `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:8px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand-ring);color:var(--ac-brand-text);font-size:12.5px;font-weight:700;">${escapeHtml(tok)}</span>`,
    )
    .join('');

  return `<div data-tile-diff-panel style="margin-top:8px;padding:8px 10px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);display:flex;flex-direction:column;gap:6px;">
    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
      <span style="font-size:11.5px;font-weight:800;color:var(--ac-muted);margin-right:2px;">Bạn ghép:</span>
      ${userChips}
    </div>
    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
      <span style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);margin-right:2px;">Đáp án chuẩn:</span>
      ${expectedChips}
    </div>
  </div>`;
}
