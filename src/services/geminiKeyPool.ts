/**
 * Chế Độ 100% Nội Dung Đóng Gói Sẵn — KHÔNG Gọi AI Live (`geminiKeyPool.ts`):
 * - Toàn bộ bài học, giải thích lỗi sai và hội thoại chạy 100% từ dữ liệu đã kiểm định `.ybc`
 *   và bộ máy thích ứng cục bộ (`yubaoBrain.ts`).
 * - Chi phí API live = $0/tháng, độ trễ < 5ms, 0 API key trên app/file, 0 bề mặt tấn công AI live.
 */

const LEGACY_LOCAL_KEY_SLOT = 'yubao-gemini-api-key-v1';

try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LEGACY_LOCAL_KEY_SLOT);
  }
} catch {
  // ignore
}

export function isAllowedWorkerProxyUrl(): boolean {
  return false;
}

export function getGeminiProxyUrl(): string {
  return '';
}

export function hasConfiguredGeminiAccess(): boolean {
  return false;
}

export interface WorkerProxyCallResult {
  ok: boolean;
  text?: string;
  status?: number;
  error?: string;
}

export async function callGeminiViaWorkerProxy(): Promise<WorkerProxyCallResult> {
  return { ok: false, error: 'Hệ thống chạy 100% nội dung đóng gói sẵn (không gọi AI live).' };
}
