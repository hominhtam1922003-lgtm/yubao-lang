import type { LangCode } from '../data/lang/langTypes';
import type { ProgressRecord, SettingsRecord } from '../services/db';
import { renderAppShell } from './AppShell';

/**
 * Khung điều hướng dùng chung cho các màn hình Tiếng Anh (`en`) và Tiếng Nhật (`ja`).
 * Uỷ quyền trực tiếp về `renderAppShell`, kế thừa đầy đủ `CloudSyncIndicator` (`YL-156`),
 * thông báo chính sách 0 phạt (`YL-011`) và banner cài đặt ứng dụng.
 */
export function renderLangAppShell(opts: {
  root: HTMLElement;
  lang: LangCode;
  progress: ProgressRecord;
  settings: SettingsRecord;
}): HTMLElement {
  return renderAppShell({
    root: opts.root,
    lang: opts.lang,
    progress: opts.progress,
    settings: opts.settings,
  });
}
