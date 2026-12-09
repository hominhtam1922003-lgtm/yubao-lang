/**
 * Chỉ báo 4 trạng thái đồng bộ đám mây trung thực & banner gợi ý sao lưu mềm sau Bài 1 (`CloudSyncIndicator.ts` — YL-156):
 * - 4 trạng thái từ `getCloudSyncStatusSnapshot()`: `synced`, `syncing`, `pending-offline`, `guest-local`.
 * - Banner sau Bài 1 từ `shouldShowSafariPostLesson1SyncPrompt()`: TUYỆT ĐỐI KHÔNG chặn trước Bài 1 (`xp <= 0`),
 *   nổi bật trên tab Safari iOS (nguy cơ ITP 7 ngày), có đủ 3 lựa chọn: Đăng nhập / Tải file `.json` / Để sau.
 */
import {
  shouldShowSafariPostLesson1SyncPrompt,
  type CloudSyncIndicatorState,
} from '../services/cloudSyncQueue';
import type { PlatformEnvSnapshot } from '../services/platformEnv';
import { escapeHtml } from '../utils/html';

export function renderCloudSyncIndicatorHtml(
  snap: CloudSyncIndicatorState,
  opts: { variant: 'shell' | 'profile' },
): string {
  const attr = opts.variant === 'shell' ? 'data-shell-sync-indicator' : 'data-pr-sync-indicator';
  const palette: Record<
    CloudSyncIndicatorState['kind'],
    { dot: string; bg: string; border: string; text: string; icon: string }
  > = {
    synced: {
      dot: '#10B981',
      bg: 'var(--ac-brand-soft)',
      border: 'rgba(15, 118, 110, 0.35)',
      text: 'var(--ac-brand-text)',
      icon: '✓',
    },
    syncing: {
      dot: '#0284C7',
      bg: 'var(--ac-sky-soft, #F0F9FF)',
      border: 'rgba(2, 132, 199, 0.4)',
      text: 'var(--ac-sky-deep, #0369A1)',
      icon: '↻',
    },
    'pending-offline': {
      dot: '#D97706',
      bg: 'var(--ac-gold-soft)',
      border: 'rgba(217, 119, 6, 0.48)',
      text: 'var(--ac-gold-deep, #B45309)',
      icon: '☁',
    },
    'guest-local': {
      dot: '#6B7280',
      bg: 'var(--ac-bg-soft)',
      border: 'var(--ac-border)',
      text: 'var(--ac-ink-2)',
      icon: '○',
    },
  };
  const p = palette[snap.kind];

  const actionHtml =
    snap.kind === 'pending-offline'
      ? `<button type="button" class="btn btn-sm btn-soft" data-sync-flush-now style="padding:4px 9px;font-size:11.5px;">Sao lưu ngay</button>`
      : snap.kind === 'guest-local'
        ? `<button type="button" class="btn btn-sm btn-comm" ${opts.variant === 'shell' ? 'data-open-auth' : 'data-pr-auth="google"'} style="padding:4px 9px;font-size:11.5px;">Bật sao lưu</button>`
        : '';

  return `
    <div ${attr}="${snap.kind}" role="status" aria-live="polite" style="padding:9px 12px;border-radius:12px;background:${p.bg};border:1.5px solid ${p.border};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;${opts.variant === 'shell' ? 'margin-bottom:10px;' : 'margin-bottom:10px;'}">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
        <span aria-hidden="true" style="width:18px;height:18px;border-radius:999px;background:${p.dot};color:#FFF;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex:none;">${p.icon}</span>
        <span data-sync-indicator-label style="font-size:12px;font-weight:700;color:${p.text};line-height:1.4;">${escapeHtml(snap.labelVi)}</span>
      </div>
      ${actionHtml}
    </div>
  `;
}

export function renderPostLessonSyncPromptHtml(opts: {
  xp: number;
  isSignedIn: boolean;
  env?: PlatformEnvSnapshot;
  authBtnAttr: string;
}): string {
  const decision = shouldShowSafariPostLesson1SyncPrompt({
    xp: opts.xp,
    isSignedIn: opts.isSignedIn,
    env: opts.env,
  });
  if (!decision.show) return '';

  const bg = decision.highPrioritySafariTab ? 'var(--ac-gold-soft)' : 'var(--ac-bg-soft)';
  const border = decision.highPrioritySafariTab ? 'rgba(217, 119, 6, 0.5)' : 'var(--ac-border)';
  const title = decision.highPrioritySafariTab
    ? 'Giữ bài học an toàn trên Safari iOS'
    : 'Lưu Chuỗi ngày & Đồng bộ đám mây';

  return `
    <div data-post-lesson-safari-sync data-high-priority="${decision.highPrioritySafariTab ? '1' : '0'}" style="margin-bottom:18px;padding:14px 16px;border-radius:16px;background:${bg};border:1.5px solid ${border};text-align:left;">
      <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">${escapeHtml(title)}</div>
      <div style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;margin-bottom:10px;">${escapeHtml(decision.messageVi)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-sm btn-comm" ${opts.authBtnAttr}>Bật sao lưu đám mây</button>
        <a href="#/profile" class="btn btn-sm btn-soft" data-post-lesson-export-json>Tải file sao lưu (.json)</a>
        <button type="button" class="btn btn-sm btn-soft" data-post-lesson-sync-dismiss style="color:var(--ac-muted);">Để sau</button>
      </div>
    </div>
  `;
}
