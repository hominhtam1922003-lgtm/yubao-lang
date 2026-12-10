import { escapeHtml, safeHref, sanitizeCssColor } from '../utils/html';

/**
 * Thanh chuyển nhanh 3 Trường Ngoại Ngữ (Hoa · Anh · Nhật) tách riêng siêu nhẹ (~0.8 kB)
 * để không kéo dữ liệu khóa Anh/Nhật vào bundle của Trường Hoa Ngữ.
 */
export function renderSchoolSwitcherHtml(active: 'zh' | 'en' | 'ja'): string {
  const items: { id: 'zh' | 'en' | 'ja'; href: string; badge: string; label: string; color: string }[] = [
    { id: 'zh', href: '#/path', badge: '中', label: 'Hoa', color: '#0F766E' },
    { id: 'en', href: '#/en/path', badge: 'EN', label: 'Anh', color: '#2563EB' },
    { id: 'ja', href: '#/ja/path', badge: '日', label: 'Nhật', color: '#BE123C' },
  ];
  return `
    <div class="yb-school-switcher" style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:4px;border-radius:12px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:10px;" aria-label="Chuyển Trường Ngoại Ngữ">
      ${items
        .map(
          (it) => `
        <a href="${safeHref(it.href)}" data-school-lang="${it.id}" style="display:flex;align-items:center;justify-content:center;gap:4px;padding:6px 4px;border-radius:9px;text-decoration:none;font-size:12.5px;font-weight:800;${
          active === it.id
            ? `background:var(--ac-surface);color:${sanitizeCssColor(it.color)};box-shadow:0 1px 4px rgba(15,23,42,0.1);`
            : 'color:var(--ac-muted);'
        }">
          <span>${escapeHtml(it.badge)}</span>
          <span>${escapeHtml(it.label)}</span>
        </a>
      `,
        )
        .join('')}
    </div>
  `;
}
