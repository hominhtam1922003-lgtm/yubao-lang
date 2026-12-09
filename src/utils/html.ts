/**
 * Đường escape / sanitize nội dung hiển thị DUY NHẤT toàn ứng dụng (`src/utils/html.ts`, YL-136):
 * - Mọi tên người dùng, lỗi đồng bộ, nội dung tự tạo, URL động và màu CSS phải đi qua tệp này
 *   trước khi đưa vào template HTML.
 */

export function escapeHtml(input: unknown): string {
  const s = String(input ?? '');
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

/** Escape an toàn cho giá trị thuộc tính HTML (gỡ thêm ký tự điều khiển). */
export function escapeAttr(input: unknown): string {
  return escapeHtml(String(input ?? '').replace(/[\u0000-\u001F\u007F]/g, ''));
}

/**
 * Làm sạch chuỗi nội dung tự do (tên người dùng, ghi chú, tên hồ sơ con, tin nhắn) và escape HTML:
 * - Gỡ ký tự điều khiển và ký tự đảo chiều văn bản (BiDi spoofing `\u202A-\u202E`, `\u2066-\u2069`).
 * - Cắt giới hạn độ dài an toàn và thoát mọi ký tự HTML đặc biệt qua `escapeHtml`.
 */
export function sanitizeFreeText(input: unknown, maxLen = 200): string {
  const cleaned = String(input ?? '')
    .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim()
    .slice(0, Math.max(1, maxLen));
  return escapeHtml(cleaned);
}

/**
 * Kiểm định URL an toàn cho `href` / `src` (chặn tuyệt đối `javascript:`, `vbscript:`, `data:`,
 * `file:`, `//evil.com`, biến thể chèn tab/newline/khoảng trắng `j\ta\nv\ra script:`).
 */
export function sanitizeUrl(
  rawUrl: unknown,
  options?: { allowExternalHttps?: boolean; fallback?: string },
): string {
  const fallback = options?.fallback ?? '#/';
  const raw = String(rawUrl ?? '').trim();
  if (!raw) return escapeAttr(fallback);

  // Chuẩn hoá bỏ toàn bộ ký tự điều khiển/khoảng trắng ẩn trước khi kiểm tra scheme
  const schemeProbe = raw.replace(/[\u0000-\u0020\u007F]+/g, '');
  if (/^(?:javascript|vbscript|data|file|blob):/i.test(schemeProbe)) {
    return escapeAttr(fallback);
  }
  // Chặn protocol-relative `//evil.com`
  if (schemeProbe.startsWith('//') || schemeProbe.startsWith('\\\\')) {
    return escapeAttr(fallback);
  }
  // Cho phép hash route nội bộ `#/...` hoặc đường dẫn tương đối an toàn `/...` (không chứa `..`)
  if (raw.startsWith('#/')) {
    return escapeAttr(raw);
  }
  if (raw.startsWith('/') && !raw.includes('..') && !raw.includes('\\')) {
    return escapeAttr(raw);
  }
  if (options?.allowExternalHttps && /^https:\/\//i.test(schemeProbe)) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:') {
        return escapeAttr(parsed.toString());
      }
    } catch {
      return escapeAttr(fallback);
    }
  }
  return escapeAttr(fallback);
}

/** Đường gọn cho thuộc tính `href` nội bộ trong ứng dụng SPA. */
export function safeHref(rawUrl: unknown, fallback = '#/'): string {
  return sanitizeUrl(rawUrl, { allowExternalHttps: false, fallback });
}

/** Chặn CSS injection khi nội suy màu vào thuộc tính `style="background:..."`. */
export function sanitizeCssColor(rawColor: unknown, fallback = '#2563EB'): string {
  const s = String(rawColor ?? '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^var\(--[a-zA-Z0-9-]+\)$/.test(s)) return s;
  return fallback;
}

/**
 * Chuyển văn bản tự do có xuống dòng hoặc `**in đậm**` thành HTML an toàn tuyệt đối:
 * escape 100% ký tự HTML trước, chỉ phục hồi duy nhất thẻ `<strong>` và `<br>`.
 */
export function renderSafeFormattedText(input: unknown, maxLen = 2000): string {
  const escaped = sanitizeFreeText(input, maxLen);
  return escaped
    .replace(/\*\*([^*\n]{1,120})\*\*/g, '<strong>$1</strong>')
    .replace(/\r?\n/g, '<br>');
}
