/**
 * Trang Chính sách Bảo vệ Dữ liệu Cá nhân & Quyền riêng tư công khai (`PrivacyScreen.ts` — route `#/privacy`).
 *
 * - Viết bằng giọng dễ hiểu cho phụ huynh, giữ trọn cam kết pháp lý (Nghị định 13/2023/NĐ-CP & COPPA),
 *   không chứa thuật ngữ kỹ thuật hay tên công nghệ nội bộ.
 * - Truy cập công khai 100% ở chế độ Khách và kể cả khi chưa hoàn tất bước chọn ban đầu.
 * - Đồng bộ với trang HTML tĩnh `public/privacy/index.html` (`/privacy`).
 */

import {
  CURRENT_PRIVACY_POLICY_VERSION,
  getLatestPrivacyConsent,
  PRIVACY_CONTACT_EMAIL,
} from '../services/privacyConsent';
import { ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export async function renderPrivacyScreen(root: HTMLElement): Promise<() => void> {
  const [latestConsent, settings] = await Promise.all([
    Promise.resolve(getLatestPrivacyConsent()),
    ensureSettings().catch(() => null),
  ]);
  const activeLang = settings?.activeLang ?? 'zh';
  const backPathHref = activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`;
  const emailHref = `mailto:${PRIVACY_CONTACT_EMAIL}`;
  const emailLinkHtml = (attr = '') =>
    `<a href="${escapeHtml(emailHref)}" ${attr} style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">${escapeHtml(PRIVACY_CONTACT_EMAIL)}</a>`;

  root.innerHTML = `
    <div class="yw-study-stage" data-privacy-screen style="min-height:100vh;padding:24px 18px 56px;background:var(--ac-bg);">
      <div style="max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:16px;">
        <header style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:8px;">Minh bạch dữ liệu · NĐ 13/2023/NĐ-CP &amp; COPPA</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Chính sách Bảo vệ Dữ liệu Cá nhân &amp; Quyền riêng tư</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">
              Phiên bản chính sách: <strong data-privacy-version>${escapeHtml(CURRENT_PRIVACY_POLICY_VERSION)}</strong> · Áp dụng công khai cho ứng dụng học ngoại ngữ <strong>Yubao Lang</strong>.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/terms" class="btn btn-sm btn-soft" data-privacy-link-terms>Điều khoản &amp; Hoàn tiền</a>
            <a href="#/for-parents" class="btn btn-sm btn-comm" data-privacy-link-parents>Dành cho phụ huynh</a>
            <a href="#/profile" class="btn btn-sm btn-soft" data-privacy-link-profile>Về Hồ sơ</a>
            <a href="${backPathHref}" class="btn btn-sm btn-soft" data-privacy-link-path>Về Lộ trình</a>
          </div>
        </header>

        ${
          latestConsent
            ? `<div data-privacy-consent-status style="padding:11px 14px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);font-size:13px;color:var(--ac-brand-text);font-weight:700;">
                ✓ Thiết bị này đã ghi nhận sự đồng ý phiên bản <strong>${escapeHtml(latestConsent.policyVersion)}</strong> vào lúc <strong>${escapeHtml(latestConsent.consentedAt)}</strong>${latestConsent.parentalConsentAccepted ? ' · đã xác nhận đồng ý phụ huynh' : ''}.
              </div>`
            : ''
        }

        <!-- MỤC 1: ĐƠN VỊ QUẢN LÝ & ĐẦU MỐI LIÊN HỆ -->
        <section class="clay-card" data-privacy-sec="controller" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">1. Đơn vị quản lý &amp; Đầu mối liên hệ</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:6px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Sản phẩm:</strong> Yubao Lang — Ứng dụng tự học Tiếng Trung, Tiếng Anh, Tiếng Nhật cho người Việt.</li>
            <li><strong>Email tiếp nhận yêu cầu về dữ liệu cá nhân &amp; quyền của phụ huynh:</strong> ${emailLinkHtml('data-privacy-contact')}.</li>
            <li><strong>Thời gian phản hồi yêu cầu:</strong> Trong vòng <strong>72 giờ</strong> kể từ khi nhận yêu cầu hợp lệ (đáp ứng Nghị định 13/2023/NĐ-CP và COPPA).</li>
          </ul>
        </section>

        <!-- MỤC 2: DỮ LIỆU ĐƯỢC LƯU & NHỮNG GÌ ỨNG DỤNG KHÔNG THU THẬP -->
        <section class="clay-card" data-privacy-sec="collected-data" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">2. Dữ liệu học tập nằm ở đâu và ứng dụng không thu thập gì?</h2>
          <p style="margin:0 0 8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Yubao Lang chỉ lưu đúng phần cần cho việc học và ưu tiên giữ mọi thông tin ngay trên máy của bạn:
          </p>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Học không cần tài khoản (mặc định):</strong> Dữ liệu nằm trên máy của con (tên hiển thị tự đặt, nhóm tuổi 4–6, 7–11, 12+ hoặc Người lớn — <strong>không hỏi ngày sinh</strong>, ngôn ngữ đang học, bài đã xong, lịch ôn tập và cài đặt). Toàn bộ được bảo vệ ngay trên trình duyệt của thiết bị, không gửi về máy chủ.</li>
            <li><strong>Khi phụ huynh hoặc người học tự nguyện đăng nhập:</strong> Chỉ khi bạn (hoặc cha/mẹ đối với hồ sơ trẻ em) chủ động đồng ý đăng nhập bằng Google hoặc Email để học trên nhiều máy, ứng dụng mới lưu tài khoản xác thực qua <strong>Google Firebase</strong> (email, tên hiển thị, ảnh đại diện nếu dùng Google; không lưu mật khẩu dạng đọc được) cùng bản sao lưu tiến độ học trong vùng dữ liệu riêng của chính tài khoản đó.</li>
            <li><strong>Ứng dụng không dùng camera, vị trí, danh bạ hay thanh toán:</strong> Tuyệt đối không thu thập vị trí, danh bạ, ảnh/video từ camera, lịch sử cuộc gọi, dữ liệu sức khoẻ hay thông tin thanh toán. Không quảng cáo, không theo dõi người dùng sang trang khác, không gắn công cụ quảng cáo hay phân tích của bên thứ ba.</li>
          </ul>
        </section>

        <!-- MỤC 3: GIỌNG NÓI KHI CON LUYỆN PHÁT ÂM -->
        <section class="clay-card" data-privacy-sec="voice-lifecycle" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">3. Bản thu giọng nói khi luyện đọc được xử lý thế nào?</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Thu âm tự nghe lại trên máy:</strong> Bản thu chỉ giữ tạm ngay trên máy trong lúc đang luyện câu đó (không lưu thành tệp trên máy và không bao giờ gửi lên máy chủ). Chỉ giữ tối đa 1 câu vừa đọc; chỉ người đang cầm máy nghe được; tự động xoá sạch ngay khi thu câu mới, chuyển câu, rời màn hình, khoá máy/đóng trang, đổi hồ sơ con hoặc sau tối đa <strong>5 phút</strong>.</li>
            <li><strong>Chấm đọc tự động bằng dịch vụ nhận dạng giọng nói của trình duyệt (tuỳ chọn):</strong> Nếu bật tính năng này, trình duyệt sẽ gửi đoạn nói ngắn tới <strong>Apple (trên Safari/iPhone/iPad)</strong> hoặc <strong>Google (trên Chrome)</strong> để chuyển giọng nói thành chữ. <strong>Với mọi hồ sơ trẻ em (4–6, 7–11, 12+), tính năng này luôn tắt mặc định</strong> và chỉ có thể bật/tắt sau khi cha/mẹ mở <strong>Cổng phụ huynh</strong>.</li>
          </ul>
        </section>

        <!-- MỤC 4: MỤC ĐÍCH SỬ DỤNG & CHUYỂN DỮ LIỆU RA NƯỚC NGOÀI -->
        <section class="clay-card" data-privacy-sec="cross-border" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">4. Mục đích sử dụng &amp; Chuyển dữ liệu ra nước ngoài (Điều 25 NĐ 13/2023/NĐ-CP)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Mục đích duy nhất:</strong> Giúp người học học ngoại ngữ, nhắc ôn đúng lúc theo tiến độ cá nhân và đồng bộ bài đã học giữa các thiết bị khi đăng nhập. Không bán dữ liệu, không dùng cho quảng cáo.</li>
            <li><strong>Khi học không đăng nhập &amp; tắt chấm đọc tự động:</strong> Toàn bộ dữ liệu nằm trên máy của bạn, không có thông tin cá nhân nào rời khỏi thiết bị.</li>
            <li><strong>Khi tự nguyện đăng nhập đồng bộ:</strong> Thông tin tài khoản và bản sao lưu tiến độ học được lưu trên hệ thống đám mây của <strong>Google Firebase (Google LLC)</strong> đặt ngoài lãnh thổ Việt Nam.</li>
            <li><strong>Khi tự bật chấm đọc tự động:</strong> Đoạn giọng nói được trình duyệt gửi trực tiếp tới <strong>Apple Inc.</strong> (trên Safari/iPhone/iPad) hoặc <strong>Google LLC</strong> (trên Chrome).</li>
            <li><strong>Nội dung bài học chung:</strong> Tệp bài học và âm thanh mẫu được phát từ máy chủ phân phối nội dung toàn cầu, không kèm thông tin cá nhân của người học.</li>
          </ul>
        </section>

        <!-- MỤC 5: BẢO VỆ TRẺ EM -->
        <section class="clay-card" data-privacy-sec="children" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">5. Bảo vệ dữ liệu trẻ em (Điều 20 NĐ 13/2023/NĐ-CP &amp; COPPA)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Chỉ hỏi khoảng tuổi, không hỏi ngày sinh:</strong> Ứng dụng chỉ hỏi khoảng tuổi (4–6, 7–11, 12+, Người lớn) để chọn bài học phù hợp, không thu ngày sinh hay thông tin định danh của trẻ.</li>
            <li><strong>Không gian an toàn cho trẻ 4–6 và 7–11 tuổi:</strong> Tự động ẩn nội dung dành cho người lớn, không có bảng xếp hạng so sánh, ẩn cửa hàng Ngọc và thống kê điểm số ở nhóm mầm non 4–6 tuổi, nhắc nghỉ sau mỗi buổi học ngắn, tắt mặc định chấm đọc tự động qua mạng và không có trò chuyện mở. Mọi thao tác quan trọng (đổi nhóm tuổi, bật/tắt nhận dạng giọng nói, tải hoặc xoá dữ liệu, quản lý hồ sơ con và đăng nhập tài khoản) đều cần cha/mẹ xác nhận qua <strong>Cổng phụ huynh</strong>.</li>
            <li><strong>Minh bạch với phụ huynh và trẻ từ 7 tuổi trở lên:</strong> Trang <a href="#/for-parents" style="font-weight:700;">Dành cho phụ huynh</a> trình bày ngắn gọn con học gì, mỗi buổi bao lâu, dữ liệu nằm ở đâu và cách xoá.</li>
          </ul>
        </section>

        <!-- MỤC 6: THỜI GIAN LƯU GIỮ & QUYỀN CỦA BẠN -->
        <section class="clay-card" data-privacy-sec="rights" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">6. Thời gian lưu giữ &amp; Quyền xem, tải, xoá dữ liệu (Điều 9, 12, 16)</h2>
          <ul style="margin:0 0 12px;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Thời gian lưu giữ:</strong> Dữ liệu trên máy được giữ cho tới khi bạn bấm xoá hoặc xoá dữ liệu trình duyệt; dữ liệu đồng bộ tài khoản được giữ cho tới khi bạn bấm <strong>"Xoá tài khoản"</strong> (hoặc gửi email yêu cầu, xử lý trong 72 giờ); bản thu giọng tự nghe chỉ giữ tối đa 5 phút trên máy và tự xoá ngay khi rời bài.</li>
            <li><strong>Quyền xem &amp; tải bản sao lưu:</strong> Tải toàn bộ tiến độ học về máy bất cứ lúc nào tại <a href="#/profile" style="font-weight:700;">Hồ sơ</a> hoặc <a href="#/for-parents" style="font-weight:700;">Dành cho phụ huynh</a>.</li>
            <li><strong>Quyền chỉnh sửa &amp; rút lại đồng ý:</strong> Đổi tên hiển thị, nhóm tuổi, thời lượng buổi học; tắt nhận dạng giọng nói hoặc đăng xuất ngừng đồng bộ bất cứ lúc nào.</li>
            <li><strong>Quyền xoá dữ liệu &amp; Xoá vĩnh viễn tài khoản:</strong> Xoá sạch toàn bộ tiến độ học trên máy, bản sao lưu đám mây và tài khoản đăng nhập ngay trong ứng dụng tại <a href="#/profile" style="font-weight:700;">Hồ sơ</a> (có hộp xác nhận nêu rõ dữ liệu sẽ xoá, không xoá nhầm một chạm).</li>
          </ul>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="#/for-parents" class="btn btn-sm btn-comm">Mở trang Dành cho phụ huynh</a>
            <a href="#/profile" class="btn btn-sm btn-soft">Mở trang Hồ sơ &amp; Tài khoản</a>
          </div>
        </section>

        <!-- MỤC 7: TÓM TẮT COPPA / CHILDREN'S PRIVACY NOTICE -->
        <section class="clay-card" data-privacy-sec="coppa-summary" style="padding:20px 22px;border-color:rgba(15,118,110,0.35);">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">7. Thông báo Quyền riêng tư Trẻ em Quốc tế · COPPA / Children&apos;s Privacy Notice</h2>
          <p style="margin:0 0 10px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Áp dụng bổ sung cho trẻ em dưới 13 tuổi theo chuẩn <strong>COPPA (16 CFR Part 312)</strong>:
          </p>
          <ul style="margin:0 0 12px;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Không thu thập thông tin cá nhân của trẻ dưới 13 tuổi:</strong> Không hỏi ngày sinh, không dùng camera, vị trí, danh bạ hay thanh toán; không quảng cáo, không theo dõi, không mạng xã hội.</li>
            <li><strong>Phụ huynh kiểm soát tài khoản:</strong> Mặc định dữ liệu nằm hoàn toàn trên máy của con. Tài khoản đồng bộ cho hồ sơ 4–6 và 7–11 tuổi chỉ được tạo bởi cha/mẹ sau Cổng phụ huynh kèm xác nhận đồng ý.</li>
            <li><strong>Không lưu giọng nói trên máy chủ:</strong> Bản thu tự nghe chỉ tồn tại tạm trên máy và tự xoá ngay khi rời bài hoặc sau 5 phút; nhận dạng giọng nói qua Apple/Google tắt mặc định với trẻ em.</li>
            <li><strong>Liên hệ phụ huynh:</strong> ${emailLinkHtml('data-privacy-coppa-contact')} (phản hồi trong 72 giờ).</li>
          </ul>
          <p style="margin:0;padding:10px 12px;border-radius:10px;background:var(--ac-bg-soft);font-size:12.5px;color:var(--ac-muted);line-height:1.55;">
            <strong>Children&apos;s Privacy Notice (COPPA Summary — English):</strong> Yubao Lang is kid-safe and compliant with COPPA (16 CFR Part 312) for children under 13. We do not collect exact birthdates, location, camera/photos, contacts, payments, or advertising identifiers; the app has zero ads and zero third-party trackers. By default, all learning progress stays on the child&apos;s device. Optional cloud sync accounts for child profiles (4–6, 7–11) require passing the Parental Gate and explicit parental consent. Practice recordings stay temporarily on the device only (never uploaded to our servers) and are automatically erased when leaving the exercise or after 5 minutes; external voice recognition (Apple/Google) is OFF by default for child profiles. Parents may review, export, withdraw consent, or permanently delete all local data, cloud backups, and sign-in accounts at any time via <a href="#/for-parents" style="font-weight:700;text-decoration:underline;">For Parents</a>, <a href="#/profile" style="font-weight:700;text-decoration:underline;">Profile</a>, or by emailing ${emailLinkHtml('data-privacy-en-contact')} (72h response).
          </p>
        </section>

        <!-- MỤC 8: ĐIỀU KHOẢN SỬ DỤNG & CHÍNH SÁCH HOÀN TIỀN (0 ĐỒNG) -->
        <section class="clay-card" data-privacy-sec="terms-refund" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">8. Điều khoản sử dụng &amp; Chính sách hoàn tiền (Miễn phí 0 đồng)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Hoàn toàn miễn phí (0 đồng):</strong> Toàn bộ lộ trình học, kho âm thanh, từ điển, phiếu ôn và tính năng cốt lõi trên Yubao Lang đều miễn phí 0 đồng. Không thu phí thuê bao, không bán gói nạp và không yêu cầu thẻ ngân hàng.</li>
            <li><strong>Không mua bán bằng tiền thật:</strong> Điểm thưởng học tập và lượt bảo vệ chuỗi học chỉ tặng tự động qua quá trình học (nhóm mầm non 4–6 tuổi được ẩn thống kê điểm số). Quyền gọi thoại AI trực tiếp (VIP thử nghiệm) chỉ cấp nội bộ miễn phí theo hạn mức máy chủ.</li>
            <li><strong>Chính sách hoàn tiền &amp; Hỗ trợ:</strong> Vì ứng dụng không phát sinh bất kỳ giao dịch thu tiền nào, người học và phụ huynh sẽ không bao giờ bị trừ tiền. Nếu phát hiện lỗi kỹ thuật, mất tiến độ hoặc cần hỗ trợ về tài khoản, bạn có thể gửi thư tới ${emailLinkHtml('data-privacy-terms-contact')} để được phản hồi trong vòng 72 giờ. Xem đầy đủ tại <a href="#/terms" style="font-weight:700;text-decoration:underline;">Trang Điều khoản &amp; Hoàn tiền</a>.</li>
          </ul>
        </section>

        <!-- MỤC 9: BẢO VỆ NỘI DUNG & GIỚI HẠN CHỐNG CHỤP / QUAY MÀN HÌNH -->
        <details class="clay-card" data-privacy-sec="screen-protection" style="padding:16px 22px;">
          <summary style="cursor:pointer;font-size:15.5px;font-weight:800;color:var(--ac-ink);">9. Chi tiết kỹ thuật: Bảo vệ học liệu &amp; Giới hạn chống chụp / quay màn hình</summary>
          <ul style="margin:10px 0 0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Android (.apk):</strong> Ứng dụng bật cờ <code>FLAG_SECURE</code> ở tầng hệ điều hành để chặn chụp ảnh màn hình và quay màn hình nội bộ thiết bị.</li>
            <li><strong>Windows (.exe):</strong> Ứng dụng bật khóa bảo vệ cửa sổ hệ điều hành (<code>SetWindowDisplayAffinity</code>) để công cụ chụp/quay màn hình chỉ thu được khung đen.</li>
            <li><strong>Web / PWA trên trình duyệt:</strong> Hệ thống áp dụng mức hạn chế tối đa phía trình duyệt (tạm che màn khi nhấn PrintScreen, chặn in trang mặc định ngoài Phiếu ôn tập phụ huynh, chặn kéo/lưu nhanh hình minh hoạ). Tuy nhiên, do giới hạn của mọi trình duyệt web, phiên bản Web <strong>không thể ngăn hoàn toàn</strong> công cụ chụp/quay màn hình cấp hệ điều hành hoặc thiết bị ghi hình từ bên ngoài.</li>
          </ul>
        </details>
      </div>
    </div>
  `;

  return () => {};
}
