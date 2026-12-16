/**
 * Cửa sổ Tìm Nhanh Toàn Ứng Dụng (`QuickJumpModal.ts` — `Ctrl+K` hoặc nút kính lúp trên mobile):
 * - Tải lười (lazy-loaded) khi người dùng mở để thêm 0 KB vào gói khởi động `app-boot`.
 * - Tìm kiếm tiếng Việt (có dấu & không dấu), nhảy tức thì tới:
 *   1. Mọi màn hình chính (Lộ trình, Ôn tập, SingLab, Tiến độ tuần & Bạn bè, Hồ sơ & Cài đặt...)
 *   2. Toàn bộ bài hát hot trong SingLab (gồm 29 bài Tiếng Trung Douyin/TikTok)
 *   3. Hành động nhanh (Bật/tắt Đêm dịu, Mở cài đặt lịch học, Mở ôn tập rảnh tay)
 */
import { CURATED_SONGS } from '../data/songCatalog';
import type { ActiveLanguage } from '../services/db';
import { recordManualBackdropChoice } from '../services/studyPrefs';
import { applyBackdropEverywhere, getActiveBackdrop } from '../services/themeSync';
import { escapeHtml } from '../utils/html';

interface QuickJumpItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  searchText: string;
  href?: string;
  action?: () => void;
}

function stripDiacritics(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

let activeJumpModal: HTMLElement | null = null;

export function openQuickJumpModal(activeLang: ActiveLanguage): void {
  if (typeof document === 'undefined') return;
  if (activeJumpModal) {
    activeJumpModal.remove();
    activeJumpModal = null;
  }

  const prefix = activeLang === 'zh' ? '#' : `#/${activeLang}`;
  const isNight = getActiveBackdrop() === 'night';

  const baseItems: QuickJumpItem[] = [
    {
      id: 'nav-path',
      title: 'Lộ trình học chính',
      subtitle: 'Học bài mới theo 4 chặng',
      badge: 'Điều hướng',
      searchText: 'lo trinh hoc bai moi path',
      href: `${prefix}/path`,
    },
    {
      id: 'nav-dictionary',
      title: 'Từ điển & Ngữ âm (11.533 từ Tiếng Trung · Bảng Pinyin · Hán tự)',
      subtitle: 'Tra 11.533 từ chuẩn 10 Bậc, bóc thanh điệu 5 thanh & tập viết nét',
      badge: 'Từ điển',
      searchText: 'tu dien dictionary tra tu pinyin thanh dieu han tu bo thu 11533 6331',
      href: activeLang === 'zh' ? '#/dictionary' : activeLang === 'en' ? '#/en/phonics' : '#/ja/kana',
    },
    {
      id: 'nav-songs',
      title: 'Học qua Nhạc (SingLab · 53 bài Trung hot Douyin/TikTok/OST)',
      subtitle: 'Rạp lời bài hát 2 cột có Pinyin 4 thanh, chạm từ tra nghĩa & điền từ',
      badge: 'Nhạc',
      searchText: 'hoc qua nhac singlab douyin tiktok bai hat karaoke',
      href: `${prefix}/songs`,
    },
    {
      id: 'nav-review',
      title: 'Ôn tập & Kiểm tra (Lật thẻ · Ôn phản xạ · Nghe rảnh tay)',
      subtitle: 'Ôn thẻ đến hạn, thẻ yếu, thẻ đánh dấu sao ★ & đề kiểm tra tổng hợp',
      badge: 'Ôn tập',
      searchText: 'on tap thong minh fsrs nghe ranh tay quet the bookmark sao review kiem tra',
      href: '#/review',
    },
    {
      id: 'nav-leaderboard',
      title: 'Kết bạn & Đồng hành học',
      subtitle: 'Mã kết bạn YB1 và theo dõi nhịp học hàng tuần cùng bạn bè',
      badge: 'Bạn bè',
      searchText: 'tien do tuan ban be ket ban dong hanh leaderboard',
      href: '#/leaderboard',
    },
    {
      id: 'nav-profile',
      title: 'Hồ sơ & Cài đặt (Nhịp học 7 ngày · Giọng đọc · Nền · An toàn gia đình)',
      subtitle: 'Quản lý tài khoản, tốc độ đọc, nhắc học .ics, sao lưu JSON',
      badge: 'Cài đặt',
      searchText: 'ho so cai dat mat khau giong doc toc do lich nhac sao luu profile settings nhip hoc',
      href: '#/profile',
    },
    {
      id: 'nav-stories',
      title: 'Truyện tương tác',
      subtitle: 'Đọc truyện song ngữ có âm thanh & giải nghĩa',
      badge: 'Luyện tập',
      searchText: 'truyen tuong tac doc truyen stories',
      href: `${prefix}/stories`,
    },
    {
      id: 'nav-radio',
      title: 'Radio & Nhập vai',
      subtitle: 'Luyện nghe hội thoại thực tế & nhập vai phản xạ',
      badge: 'Luyện tập',
      searchText: 'radio nhap vai hoi thoai nghe',
      href: `${prefix}/radio`,
    },
    {
      id: 'nav-mock',
      title: 'Kiểm tra tổng hợp',
      subtitle: 'Đánh giá năng lực 4 kỹ năng theo chặng',
      badge: 'Kiểm tra',
      searchText: 'kiem tra tong hop thi thu mock test',
      href: `${prefix}/mock-test`,
    },
    {
      id: 'nav-hanzi',
      title: 'Hán tự & Bộ thủ (Tập viết nét)',
      subtitle: 'Viết nét Hán tự chuẩn thứ tự & ghép bộ thủ',
      badge: 'Tiếng Trung',
      searchText: 'han tu bo thu viet net hanzi lab',
      href: '#/hanzi-lab',
    },
    {
      id: 'nav-pinyin',
      title: 'Pinyin & 4 Thanh điệu',
      subtitle: 'Luyện nghe phân biệt thanh điệu & khẩu hình Pinyin',
      badge: 'Tiếng Trung',
      searchText: 'pinyin thanh dieu phat am lab',
      href: '#/pinyin-lab',
    },
    {
      id: 'act-night',
      title: isNight ? 'Chuyển về nền Sương sáng dịu mắt' : 'Bật nền Đêm dịu (than chì êm mắt)',
      subtitle: 'Đổi tức thì không gian học ban đêm / ban ngày',
      badge: 'Thao tác nhanh',
      searchText: 'dem diu nen toi dark night backdrop giao dien sang',
      action: () => {
        const nextBd = isNight ? 'mist' : 'night';
        applyBackdropEverywhere(nextBd, 'QuickJump:toggleNight');
        recordManualBackdropChoice(nextBd);
      },
    },
  ];

  const songItems: QuickJumpItem[] = CURATED_SONGS.map((s) => ({
    id: `song-${s.id}`,
    title: `${s.title} · ${s.titleVi}`,
    subtitle: `${s.artist} · ${s.trendBadge} · Chặng ${s.levelStage}`,
    badge: s.lang === 'zh' ? 'Nhạc Hoa' : s.lang === 'en' ? 'Nhạc Anh' : 'Nhạc Nhật',
    searchText: stripDiacritics(`${s.title} ${s.titleVi} ${s.artist} ${s.trendBadge} ${s.focusSummaryVi}`),
    href: s.lang === 'zh' ? `#/songs/${s.id}` : `#/${s.lang}/songs/${s.id}`,
  }));

  const allItems: QuickJumpItem[] = [...baseItems, ...songItems];

  const modal = document.createElement('div');
  modal.setAttribute('data-quick-jump-modal', '1');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Tìm nhanh toàn ứng dụng');
  modal.style.cssText =
    'position:fixed;inset:0;z-index:2400;background:rgba(15,23,42,0.52);display:flex;align-items:flex-start;justify-content:center;padding:min(10vh,72px) 14px 18px;';

  modal.innerHTML = `
    <div class="clay-card" style="width:100%;max-width:560px;max-height:78vh;display:flex;flex-direction:column;overflow:hidden;padding:0;background:var(--ac-surface);border:1.5px solid var(--ac-border-strong);box-shadow:0 24px 60px rgba(0,0,0,0.28);">
      <div style="display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--ac-border);">
        <span style="font-size:16px;color:var(--ac-muted);" aria-hidden="true">⌕</span>
        <input type="search" data-qj-input placeholder="Tìm nhanh bài hát Douyin, màn hình, cài đặt, Đêm dịu..." autocomplete="off" style="flex:1;border:0;outline:none;background:transparent;color:var(--ac-ink);font-size:15px;font-weight:700;" />
        <button type="button" class="btn btn-sm btn-soft" data-qj-close style="padding:4px 9px;font-size:12px;">Esc</button>
      </div>
      <div data-qj-list style="overflow-y:auto;padding:8px;display:grid;gap:4px;"></div>
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onKey);
    modal.remove();
    if (activeJumpModal === modal) activeJumpModal = null;
  };

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  };

  const listEl = modal.querySelector<HTMLElement>('[data-qj-list]')!;
  const inputEl = modal.querySelector<HTMLInputElement>('[data-qj-input]')!;

  const renderResults = (query: string) => {
    const q = stripDiacritics(query.trim());
    const matches = q
      ? allItems.filter((it) => stripDiacritics(`${it.title} ${it.subtitle} ${it.searchText}`).includes(q)).slice(0, 14)
      : allItems.slice(0, 11);

    if (matches.length === 0) {
      listEl.innerHTML = `<div style="padding:20px;text-align:center;font-size:13.5px;color:var(--ac-muted);font-weight:600;">Không tìm thấy kết quả phù hợp cho “${escapeHtml(query)}”.</div>`;
      return;
    }

    listEl.innerHTML = matches
      .map(
        (it) => `
          <button type="button" data-qj-pick="${escapeHtml(it.id)}" style="width:100%;text-align:left;padding:10px 12px;border-radius:11px;border:1px solid transparent;background:transparent;color:var(--ac-ink);cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</div>
              <div style="font-size:12px;color:var(--ac-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.subtitle)}</div>
            </div>
            <span class="yw-room-pill" style="font-size:10.5px;padding:2px 8px;flex-shrink:0;">${escapeHtml(it.badge)}</span>
          </button>
        `,
      )
      .join('');

    listEl.querySelectorAll<HTMLButtonElement>('[data-qj-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = matches.find((m) => m.id === btn.dataset.qjPick);
        close();
        if (!picked) return;
        if (picked.action) {
          picked.action();
        } else if (picked.href) {
          window.location.hash = picked.href;
        }
      });
    });
  };

  inputEl.addEventListener('input', () => renderResults(inputEl.value));
  inputEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      const firstBtn = listEl.querySelector<HTMLButtonElement>('[data-qj-pick]');
      if (firstBtn) {
        ev.preventDefault();
        firstBtn.click();
      }
    }
  });
  modal.querySelector('[data-qj-close]')?.addEventListener('click', close);
  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) close();
  });

  document.addEventListener('keydown', onKey);
  document.body.appendChild(modal);
  activeJumpModal = modal;
  renderResults('');
  window.setTimeout(() => inputEl.focus(), 10);
}
