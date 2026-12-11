/**
 * Trang Điều khoản sử dụng & Chính sách hoàn tiền (0 đồng) — giọng dễ hiểu cho phụ huynh (`TermsScreen.ts`, route `#/terms`).
 * - Nối trực tiếp từ Chính sách bảo mật, Hồ sơ và Cửa hàng Ngọc.
 * - Minh bạch 100%: Ngọc thưởng & Gói Luyện Tuần kiếm hoàn toàn từ việc học (0 đồng), không thu phí thật, tài khoản & xoá dữ liệu rõ ràng.
 */

import { CURRENT_PRIVACY_POLICY_VERSION, PRIVACY_CONTACT_EMAIL } from '../services/privacyConsent';
import { ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export async function renderTermsScreen(root: HTMLElement): Promise<() => void> {
  const settings = await ensureSettings().catch(() => null);
  const activeLang = settings?.activeLang ?? 'zh';
  const backPathHref = activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`;
  root.innerHTML = `
    <div class="yw-study-stage" data-terms-screen style="min-height:100vh;padding:24px 18px 56px;background:var(--ac-bg);">
      <div style="max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:16px;">
        <header style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:8px;">Điều khoản sử dụng · Miễn phí 0 đồng</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Điều khoản Sử dụng &amp; Chính sách Hoàn tiền</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">
              Phiên bản: <strong>${escapeHtml(CURRENT_PRIVACY_POLICY_VERSION)}</strong> · Áp dụng công khai cho ứng dụng học ngoại ngữ <strong>Yubao Lang</strong>.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="${backPathHref}" class="btn btn-sm btn-comm" data-terms-link-path>← Về Lộ trình học</a>
            <a href="#/privacy" class="btn btn-sm btn-soft" data-terms-link-privacy>Chính sách bảo mật</a>
            <a href="#/profile" class="btn btn-sm btn-soft" data-terms-link-profile>Về Hồ sơ</a>
            <a href="#/for-parents" class="btn btn-sm btn-soft">Dành cho phụ huynh</a>
          </div>
        </header>

        <section class="clay-card" data-terms-sec="gems-weekly-pass" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">1. Ngọc học tập &amp; Gói Luyện Tuần (Hoàn toàn miễn phí 0 đồng)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Không dùng tiền thật:</strong> Toàn bộ bài học, âm thanh, phiếu ôn và tính năng trên Yubao Lang đều miễn phí 0 đồng. Ứng dụng không bán gói nạp, không thu phí định kỳ và không bao giờ yêu cầu thẻ ngân hàng.</li>
            <li><strong>Cách nhận và dùng Ngọc:</strong> Ngọc học tập chỉ được thưởng từ việc hoàn thành bài học, mở rương thưởng và nhiệm vụ hằng ngày. Người học có thể dùng Ngọc trong ứng dụng để đổi nhân đôi điểm thưởng 15 phút hoặc mở <strong>Gói Luyện Tuần</strong> (hạn dùng tới hết Chủ nhật tuần hiện tại, có hộp xác nhận ghi rõ ngày hết hạn trước khi đổi); bảo vệ chuỗi học được tặng miễn phí theo lượt ân hạn tự động, không bán bằng Ngọc.</li>
            <li><strong>Bảo vệ trẻ mầm non 4–6 tuổi:</strong> Nhóm 4–6 tuổi được ẩn hoàn toàn cửa hàng Ngọc, thống kê điểm số và bảng so sánh để bé học nhẹ nhàng qua âm thanh và hình ảnh.</li>
          </ul>
        </section>

        <section class="clay-card" data-terms-sec="refund" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">2. Chính sách hoàn tiền &amp; hỗ trợ sự cố</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Không phát sinh giao dịch thu tiền:</strong> Vì Yubao Lang là ứng dụng học miễn phí 0 đồng và Ngọc không thể mua hay quy đổi thành tiền mặt, phụ huynh và người học sẽ không bao giờ bị trừ tiền.</li>
            <li><strong>Hỗ trợ kỹ thuật trong 72 giờ:</strong> Nếu gặp lỗi mất tiến độ, đổi Ngọc nhầm do lỗi hệ thống hoặc cần hỗ trợ sử dụng, phụ huynh vui lòng gửi thư về <a href="mailto:${escapeHtml(PRIVACY_CONTACT_EMAIL)}" data-terms-mailto style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">${escapeHtml(PRIVACY_CONTACT_EMAIL)}</a> để được phản hồi trong vòng <strong>72 giờ</strong>.</li>
          </ul>
        </section>

        <section class="clay-card" data-terms-sec="account-deletion" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">3. Tài khoản, quyền kiểm soát của phụ huynh &amp; Xoá dữ liệu</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Học ngay không cần tài khoản:</strong> Mặc định toàn bộ tiến độ nằm trên thiết bị của gia đình. Đăng nhập Google hoặc Email là hoàn toàn tự nguyện để đồng bộ nhiều máy; với hồ sơ trẻ em (4–6 và 7–11 tuổi), chỉ phụ huynh được tạo/đăng nhập sau khi qua <strong>Cổng phụ huynh</strong>.</li>
            <li><strong>Tải sao lưu &amp; Xoá dữ liệu bất cứ lúc nào:</strong> Bạn có thể tải bản sao lưu tiến độ về máy, xoá toàn bộ dữ liệu học trên máy, hoặc bấm <strong>"Xoá tài khoản"</strong> tại mục <a href="#/profile" style="font-weight:700;">Hồ sơ</a> để xoá vĩnh viễn tài khoản cùng bản đồng bộ (có hộp xác nhận nêu rõ dữ liệu sẽ xoá).</li>
            <li><strong>Liên hệ chính thức:</strong> <a href="mailto:${escapeHtml(PRIVACY_CONTACT_EMAIL)}" style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">${escapeHtml(PRIVACY_CONTACT_EMAIL)}</a> · Xem chi tiết quyền riêng tư tại <a href="#/privacy" style="font-weight:700;">Chính sách bảo mật</a>.</li>
          </ul>
        </section>
      </div>
    </div>
  `;
  return () => {};
}
