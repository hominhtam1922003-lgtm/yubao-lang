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
    <div class="yb-school-switcher" aria-label="Chuyển Trường Ngoại Ngữ">
      ${items
        .map(
          (it) => `
        <a href="${safeHref(it.href)}" class="yb-school-pill ${active === it.id ? 'is-active' : ''}" data-school-lang="${it.id}" aria-label="${escapeHtml(it.aria)}" ${active === it.id ? 'aria-current="page"' : ''}>
          ${renderLangFlagSvg(it.id)}
          <span>${escapeHtml(it.label)}</span>
        </a>
      `,
        )
        .join('')}
    </div>
  `;
}
