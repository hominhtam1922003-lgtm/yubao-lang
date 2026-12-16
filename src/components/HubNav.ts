/**
 * Thanh điều hướng Hub thống nhất theo phong cách Yubao Calm Studio (v21).
 * Dùng chung cho các cụm tính năng gom nhóm:
 *  - Từ điển & Pinyin (ZH): Tra từ | Pinyin & Thanh điệu | Hán tự & Bộ thủ
 *  - Kana & Kanji (JA): Bảng Kana | Kanji & Nét viết
 *  - Ôn tập & Kiểm tra (ZH/EN/JA): Ôn tập thông minh | Kiểm tra năng lực
 *  - Nghe & Đọc (ZH/EN/JA): Hội thoại & Truyện | Radio & Nhập vai | Học qua Nhạc
 */
import type { ActiveLanguage } from '../services/db';
import { escapeHtml, safeHref } from '../utils/html';

export interface HubTabItem {
  id: string;
  label: string;
  href: string;
  badge?: string;
}

export function renderHubNavHtml(opts: {
  title: string;
  subtitle?: string;
  tabs: HubTabItem[];
  activeId: string;
  rightHtml?: string;
  ariaLabel?: string;
}): string {
  return `
    <div class="yc-hub-header">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h1 class="yc-hub-title">${escapeHtml(opts.title)}</h1>
          ${opts.subtitle ? `<p class="yc-hub-sub">${escapeHtml(opts.subtitle)}</p>` : ''}
        </div>
        ${opts.rightHtml ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">${opts.rightHtml}</div>` : ''}
      </div>
      <nav class="yc-seg-tabs" role="navigation" aria-label="${escapeHtml(opts.ariaLabel ?? opts.title)}">
        ${opts.tabs
          .map(
            (t) => `
          <a href="${safeHref(t.href)}" class="yc-seg-tab ${t.id === opts.activeId ? 'is-active' : ''}" ${t.id === opts.activeId ? 'aria-current="page"' : ''}>
            <span>${escapeHtml(t.label)}</span>
            ${t.badge ? `<span class="yc-nav-count" style="margin-left:6px;">${escapeHtml(t.badge)}</span>` : ''}
          </a>
        `,
          )
          .join('')}
      </nav>
    </div>
  `;
}

export function renderZhDictHubNavHtml(
  activeId: 'dictionary' | 'pinyin' | 'hanzi',
  opts?: { allowTheoryLabs?: boolean; rightHtml?: string },
): string {
  const tabs: HubTabItem[] = [
    { id: 'dictionary', label: 'Tra từ điển', href: '#/dictionary', badge: '11.533' },
  ];
  if (opts?.allowTheoryLabs !== false) {
    tabs.push(
      { id: 'pinyin', label: 'Pinyin & Thanh điệu', href: '#/pinyin-lab' },
      { id: 'hanzi', label: 'Hán Tự & Bộ Thủ', href: '#/hanzi-lab' },
      { id: 'genz', label: 'Gen Z · Hot Mạng', href: '#/genz-lab', badge: '60 từ' },
    );
  }
  return renderHubNavHtml({
    title: 'Từ điển & Ngữ âm Tiếng Trung',
    subtitle: 'Tra 11.533 từ chuẩn 10 Bậc có giọng đọc chuẩn, bảng 21×35 Pinyin, 5 thanh điệu & tập viết thứ tự nét Hán tự.',
    tabs,
    activeId,
    rightHtml: opts?.rightHtml,
    ariaLabel: 'Phân khu Từ điển và Ngữ âm',
  });
}

export function renderJaLabHubNavHtml(activeId: 'kana' | 'kanji'): string {
  return renderHubNavHtml({
    title: 'Bảng Kana & Kanji Tiếng Nhật',
    subtitle: 'Luyện 92 chữ Hiragana/Katakana, trường âm, xúc âm và thứ tự nét chữ Hán Nhật.',
    tabs: [
      { id: 'kana', label: 'Bảng Kana & Trường âm', href: '#/ja/kana' },
      { id: 'kanji', label: 'Kanji & Chia động từ', href: '#/ja/kanji' },
    ],
    activeId,
    ariaLabel: 'Phân khu Kana và Kanji',
  });
}

export function renderReviewHubNavHtml(
  lang: ActiveLanguage,
  activeId: 'review' | 'mock-test',
  opts?: { rightHtml?: string },
): string {
  const testHref = lang === 'zh' ? '#/mock-test' : `#/${lang}/mock-test`;
  return renderHubNavHtml({
    title: 'Ôn tập & Kiểm tra năng lực',
    subtitle: 'Ôn phản xạ lỗi sai, lật thẻ ghi nhớ theo nhịp quên và tự kiểm tra đúng những gì bạn đã học.',
    tabs: [
      { id: 'review', label: 'Ôn tập thông minh', href: '#/review' },
      { id: 'mock-test', label: 'Kiểm tra năng lực', href: testHref },
      { id: 'exam-hall', label: 'Phòng Thi Thực Tế', href: lang === 'zh' ? '#/exam-hall' : `#/exam-hall/${lang}/1`, badge: '10 Bậc' },
    ],
    activeId,
    rightHtml: opts?.rightHtml,
    ariaLabel: 'Phân khu Ôn tập và Kiểm tra',
  });
}

export function renderMediaHubNavHtml(
  lang: ActiveLanguage,
  activeId: 'stories' | 'radio' | 'songs',
  opts?: { hideSongs?: boolean; rightHtml?: string },
): string {
  const prefix = lang === 'zh' ? '#' : `#/${lang}`;
  const tabs: HubTabItem[] = [
    { id: 'stories', label: 'Hội thoại & Truyện', href: `${prefix}/stories` },
    { id: 'radio', label: 'Radio & Nhập vai', href: `${prefix}/radio` },
  ];
  if (!opts?.hideSongs) {
    tabs.push({ id: 'songs', label: 'Học qua Nhạc', href: `${prefix}/songs` });
  }
  const langLabel = lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật';
  return renderHubNavHtml({
    title: `Nghe & Đọc ${langLabel}`,
    subtitle: 'Luyện phản xạ qua hội thoại thực tế, tình huống nghe nói và nhạc song ngữ chạm để tra từ.',
    tabs,
    activeId,
    rightHtml: opts?.rightHtml,
    ariaLabel: 'Phân khu Nghe và Đọc',
  });
}
