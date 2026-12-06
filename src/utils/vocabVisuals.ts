/**
 * Biểu tượng minh họa ngữ cảnh tối giản (`vocabVisuals.ts`) cho thẻ từ vựng & bài học sơ cấp:
 * - Thiết kế SVG hình học tinh gọn chuẩn Yubao Atelier (không chibi hoạt hình rối mắt).
 * - Gắn theo chủ đề Unit 1–16 giúp não bộ tạo neo thị giác khi nhớ từ mới.
 */

interface SceneBadge {
  labelVi: string;
  svg: string;
}

const UNIT_SCENES: Record<number, SceneBadge> = {
  1: {
    labelVi: 'Chào hỏi & Giao tiếp',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M16 20h.01M32 20h.01"/><path d="M17 28c2 3.5 5 5 7 5s5-1.5 7-5"/></svg>',
  },
  2: {
    labelVi: 'Ẩm thực & Đồ uống',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 22h24v8a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10v-8Z"/><path d="M34 24h4a4 4 0 0 1 0 8h-4"/><path d="M17 15c0-2 1.5-3 1.5-5M24 15c0-2 1.5-3 1.5-5"/></svg>',
  },
  3: {
    labelVi: 'Thời gian & Mua sắm',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 4"/></svg>',
  },
  4: {
    labelVi: 'Gia đình & Sở thích',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22 24 9l16 13"/><path d="M13 20v19h22V20"/><path d="M20 39v-9h8v9"/></svg>',
  },
  5: {
    labelVi: 'Giao thông & Du lịch',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="8" width="24" height="26" rx="6"/><path d="M12 22h24"/><circle cx="18" cy="28" r="2"/><circle cx="30" cy="28" r="2"/><path d="M16 34l-4 6M32 34l4 6"/></svg>',
  },
  6: {
    labelVi: 'Lịch trình Hằng ngày',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="11" width="32" height="29" rx="5"/><path d="M8 19h32M17 7v6M31 7v6M16 27h6M26 27h6M16 33h10"/></svg>',
  },
  7: {
    labelVi: 'Thời tiết & Thiên nhiên',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="18" r="7"/><path d="M20 6v3M9 18H6M12 10l2 2M28 10l-2 2"/><path d="M18 37h17a7 7 0 0 0 1-14 9 9 0 0 0-17-2 6 6 0 0 0-1 16Z"/></svg>',
  },
  8: {
    labelVi: 'Miêu tả & Văn hóa',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="24 7 29 18 41 19 32 27 34 39 24 33 14 39 16 27 7 19 19 18 24 7"/></svg>',
  },
  9: {
    labelVi: 'Ứng xử & Đời sống',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H20l-9 7v-7a5 5 0 0 1-2-4V14Z"/><path d="M17 19h14M17 25h9"/></svg>',
  },
  10: {
    labelVi: 'Kinh nghiệm & Kế hoạch',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><polygon points="31 17 26 26 17 31 22 22 31 17"/></svg>',
  },
  11: {
    labelVi: 'Sức khỏe & Y tế',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 40S9 30 9 19a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 11-15 21-15 21Z"/><path d="M24 19v10M19 24h10"/></svg>',
  },
  12: {
    labelVi: 'Công việc & Công sở',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="15" width="32" height="24" rx="4"/><path d="M18 15v-4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M8 25h32"/></svg>',
  },
  13: {
    labelVi: 'Phát triển & Học thuật',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 34 19 23l7 6 14-15"/><path d="M31 14h9v9"/></svg>',
  },
  14: {
    labelVi: 'Thương mại & Lễ nghi',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 35h32L36 15l-7 8-5-10-5 10-7-8-4 20Z"/></svg>',
  },
  15: {
    labelVi: 'Công nghệ & Xã hội',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c5 5 5 29 0 34M24 7c-5 5-5 29 0 34"/></svg>',
  },
  16: {
    labelVi: 'Lưu loát & Phỏng vấn',
    svg: '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19 24 10l18 9-18 9-18-9Z"/><path d="M13 23v10c0 3 5 6 11 6s11-3 11-6V23"/></svg>',
  },
};

export function renderUnitVisualBadgeHtml(unitId: number): string {
  const scene = UNIT_SCENES[((Math.max(1, unitId) - 1) % 16) + 1] ?? UNIT_SCENES[1];
  return `
    <div style="width:68px;height:68px;border-radius:18px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);color:var(--ac-brand-text);display:inline-flex;align-items:center;justify-content:center;flex:none;" title="${scene.labelVi}">
      ${scene.svg}
    </div>
  `;
}
