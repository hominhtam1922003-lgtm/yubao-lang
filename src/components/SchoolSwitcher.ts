import { escapeHtml, safeHref } from '../utils/html';
import { renderLangFlagSvg } from './uiFlags';

/**
 * Thanh chuyển nhanh 3 Trường Ngoại Ngữ (Hoa · Anh · Nhật) dùng cờ SVG đồng bộ
 * và 1 màu nhấn duy nhất (#0E7C66 / var(--ac-brand-text)).
 */
export function renderSchoolSwitcherHtml(active: 'zh' | 'en' | 'ja'): string {
  const items: { id: 'zh' | 'en' | 'ja'; href: string; label: string; aria: string }[] = [
    { id: 'zh', href: '#/path', label: 'Hoa', aria: 'Tiếng Trung' },
    { id: 'en', href: '#/en/path', label: 'Anh', aria: 'Tiếng Anh' },
    { id: 'ja', href: '#/ja/path', label: 'Nhật', aria: 'Tiếng Nhật' },
  ];
  return `
    <div class="yb-school-switcher" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:12px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:8px;flex-shrink:0;" aria-label="Chuyển Trường Ngoại Ngữ">
      ${items
        .map(
          (it) => `
        <a href="${safeHref(it.href)}" data-school-lang="${it.id}" aria-label="${escapeHtml(it.aria)}" ${active === it.id ? 'aria-current="page"' : ''} style="display:flex;align-items:center;justify-content:center;gap:4px;padding:6px 4px;border-radius:9px;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap;border:1.5px solid ${
          active === it.id ? 'var(--ac-brand)' : 'transparent'
        };${
          active === it.id
            ? 'background:var(--ac-surface);color:var(--ac-brand-text);box-shadow:0 1px 4px rgba(14,124,102,0.14);'
            : 'color:var(--ac-ink-2);'
        }">
          ${renderLangFlagSvg(it.id)}
          <span>${escapeHtml(it.label)}</span>
        </a>
      `,
        )
        .join('')}
    </div>
  `;
}
