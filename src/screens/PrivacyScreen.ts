/**
 * Trang Chính sách Bảo vệ Dữ liệu Cá nhân công khai (`PrivacyScreen.ts` — route `#/privacy`, YL-141).
 *
 * - Truy cập công khai 100% ở chế độ Khách và kể cả khi chưa hoàn tất Onboarding (0 redirect).
 * - Đủ 6 mục bắt buộc theo Điều 11, 12, 13, 16, 20, 25 Nghị định 13/2023/NĐ-CP và cam kết D-13 (YL-135).
 */

import {
  CURRENT_PRIVACY_POLICY_VERSION,
  getLatestPrivacyConsent,
  PRIVACY_CONTACT_EMAIL,
} from '../services/privacyConsent';
import { escapeHtml } from '../utils/html';

export async function renderPrivacyScreen(root: HTMLElement): Promise<() => void> {
  const latestConsent = getLatestPrivacyConsent();

  root.innerHTML = `
    <div class="yw-study-stage" data-privacy-screen style="min-height:100vh;padding:24px 18px 56px;background:var(--ac-bg);">
      <div style="max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:16px;">
        <header style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:8px;">Minh bạch dữ liệu · Nghị định 13/2023/NĐ-CP</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Chính sách Bảo vệ Dữ liệu Cá nhân</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">
              Phiên bản chính sách: <strong data-privacy-version>${escapeHtml(CURRENT_PRIVACY_POLICY_VERSION)}</strong> · Áp dụng công khai cho chế độ Khách và Tài khoản đồng bộ.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/for-parents" class="btn btn-sm btn-comm" data-privacy-link-parents>Dành cho phụ huynh</a>
            <a href="#/profile" class="btn btn-sm btn-soft" data-privacy-link-profile>Về Hồ sơ</a>
            <a href="#/welcome" class="btn btn-sm btn-soft">Về trang bắt đầu</a>
          </div>
        </header>

        ${
          latestConsent
            ? `<div data-privacy-consent-status style="padding:11px 14px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);font-size:13px;color:var(--ac-brand-text);font-weight:700;">
                ✓ Thiết bị này đã ghi nhận sự đồng ý phiên bản <strong>${escapeHtml(latestConsent.policyVersion)}</strong> vào lúc <code>${escapeHtml(latestConsent.consentedAt)}</code> (kênh ${escapeHtml(latestConsent.channel)}).
              </div>`
            : ''
        }

        <!-- MỤC 1: CHỦ THỂ KIỂM SOÁT DỮ LIỆU & ĐẦU MỐI LIÊN HỆ -->
        <section class="clay-card" data-privacy-sec="controller" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">1. Đơn vị kiểm soát dữ liệu &amp; đầu mối liên hệ</h2>
          <p style="margin:0 0 8px;font-size:14px;color:var(--ac-ink-2);line-height:1.6;">
            Ứng dụng học ngoại ngữ <strong>Yubao Lang</strong> tuân thủ nguyên tắc tối giản dữ liệu và minh bạch theo <strong>Nghị định 13/2023/NĐ-CP</strong> về bảo vệ dữ liệu cá nhân.
          </p>
          <p style="margin:0;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Đầu mối tiếp nhận yêu cầu truy cập, rút lại sự đồng ý, giải đáp phụ huynh hoặc xoá dữ liệu:
            <strong data-privacy-contact>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong>.
          </p>
        </section>

        <!-- MỤC 2: DỮ LIỆU ĐƯỢC THU THẬP & KHÔNG THU THẬP -->
        <section class="clay-card" data-privacy-sec="collected-data" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">2. Các loại dữ liệu được xử lý và dữ liệu không thu thập</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Chế độ Khách (mặc định):</strong> 100% dữ liệu học tập (nhóm tuổi, bài đã học, thẻ ôn FSRS, danh sách từ hay nhầm) được lưu <strong>cục bộ trên trình duyệt</strong> (<code>IndexedDB</code> / <code>localStorage</code>, khóa nhạy cảm mã hoá AES-256-GCM <code>ybsec1</code>), <strong>0 gửi về máy chủ</strong>.</li>
            <li><strong>Khi tự nguyện đăng nhập đồng bộ:</strong> Chỉ sau khi người dùng (hoặc cha/mẹ đối với trẻ em) tích chọn đồng ý tường minh, ứng dụng mới lưu thông tin định danh tài khoản (Email / Số điện thoại / Google ID) và bản sao lưu tiến độ học (<code>backup_v3</code>) để đồng bộ nhiều thiết bị.</li>
            <li><strong>Cam kết KHÔNG thu thập:</strong> Không thu thập ngày sinh chính xác, vị trí GPS, danh bạ, quảng cáo hành vi hay công cụ theo dõi (analytics/tracker) bên thứ ba.</li>
          </ul>
        </section>

        <!-- MỤC 3: VÒNG ĐỜI BẢN THU GIỌNG NÓI (D-13 / YL-135) -->
        <section class="clay-card" data-privacy-sec="voice-lifecycle" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">3. Vòng đời bản thu giọng nói (Cam kết kỹ thuật D-13)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Bản thu tự nghe WAV &amp; phân tích thanh điệu F0:</strong> Lưu <strong>0 giây trên máy chủ Yubao</strong>; chỉ tồn tại tạm trong bộ nhớ RAM của câu đang luyện và tự động huỷ (<code>URL.revokeObjectURL</code> + xoá sạch vùng nhớ <code>recordedBufferCache</code>) ngay khi chuyển câu, rời màn hình học, khoá máy hoặc quá 5 phút.</li>
            <li><strong>Chấm phát âm Web Speech API (tuỳ chọn tách riêng):</strong> <strong>Tắt mặc định cho hồ sơ trẻ em</strong>. Chỉ khi người lớn hoặc phụ huynh chủ động bật qua Cổng phụ huynh, trình duyệt mới gửi đoạn thoại trực tiếp tới máy chủ của <strong>Apple (trên Safari/iOS)</strong> hoặc <strong>Google (trên Chrome)</strong> để nhận dạng chữ.</li>
          </ul>
        </section>

        <!-- MỤC 4: CHUYỂN DỮ LIỆU RA NƯỚC NGOÀI (ĐIỀU 25 NĐ 13) -->
        <section class="clay-card" data-privacy-sec="cross-border" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">4. Chuyển dữ liệu ra nước ngoài (Điều 25 Nghị định 13/2023/NĐ-CP)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Đồng bộ đám mây (chỉ khi tự nguyện đăng nhập):</strong> Dữ liệu tài khoản và bản sao lưu tiến độ được xử lý trên hạ tầng <strong>Google Firebase</strong> (Firebase Authentication &amp; Cloud Firestore thuộc Google Cloud đặt ngoài lãnh thổ Việt Nam).</li>
            <li><strong>Nhận dạng giọng nói Web Speech (chỉ khi tự bật):</strong> Đoạn thoại được trình duyệt gửi trực tiếp tới máy chủ nhận dạng của <strong>Apple</strong> (Safari/iOS) hoặc <strong>Google</strong> (Chrome).</li>
            <li><strong>Tài nguyên tĩnh:</strong> Ứng dụng và tệp âm thanh tĩnh có thể được phân phối qua GitHub Pages / Cloudflare mà không đính kèm dữ liệu cá nhân người học.</li>
          </ul>
        </section>

        <!-- MỤC 5: BẢO VỆ DỮ LIỆU TRẺ EM (ĐIỀU 20 NĐ 13) -->
        <section class="clay-card" data-privacy-sec="children" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">5. Bảo vệ dữ liệu cá nhân của trẻ em (Điều 20 NĐ 13)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Tối giản theo nhóm tuổi:</strong> Chỉ chọn 1 trong 4 nhóm tuổi thô (<code>4–6</code>, <code>7–11</code>, <code>12+</code>, <code>người lớn</code>) ngay khi bắt đầu; không thu thập ngày sinh thật.</li>
            <li><strong>Chế độ mặc định an toàn:</strong> Hồ sơ trẻ em mặc định tắt Web Speech, tắt thống kê ẩn danh, ẩn bảng xếp hạng đối thủ giả, lọc nội dung người lớn và bảo vệ mọi cài đặt nhạy cảm bằng <strong>Cổng phụ huynh</strong>.</li>
            <li><strong>Minh bạch với trẻ từ đủ 7 tuổi trở lên:</strong> Trẻ từ 7 tuổi trở lên nên cùng cha/mẹ đọc nhanh trang <a href="#/for-parents" style="font-weight:700;">Dành cho phụ huynh</a> để hiểu rõ bài học lưu trên máy và không chia sẻ thông tin cá nhân ra ngoài.</li>
          </ul>
        </section>

        <!-- MỤC 6: QUYỀN CỦA CHỦ THỂ DỮ LIỆU (ĐIỀU 9, 12, 16 NĐ 13) -->
        <section class="clay-card" data-privacy-sec="rights" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">6. Quyền truy cập, rút lại sự đồng ý và xoá dữ liệu (Điều 9, 12, 16)</h2>
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Bạn và phụ huynh có toàn quyền xem dữ liệu, tải bản sao lưu JSON, rút lại sự đồng ý (tắt Web Speech hoặc đăng xuất ngừng đồng bộ đám mây) và <strong>xoá vĩnh viễn tài khoản cùng toàn bộ dữ liệu cục bộ &amp; đám mây</strong> ngay trong ứng dụng:
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="#/for-parents" class="btn btn-sm btn-comm">Mở trang Dành cho phụ huynh (Xuất / Xoá / Tắt Web Speech)</a>
            <a href="#/profile" class="btn btn-sm btn-soft">Mở trang Hồ sơ &amp; Quản lý tài khoản</a>
          </div>
        </section>

        <!-- MỤC TÓM TẮT COPPA / CHILDREN'S PRIVACY NOTICE (YL-140 — SONG NGỮ VI + EN) -->
        <section class="clay-card" data-privacy-sec="coppa-summary" style="padding:20px 22px;border-color:rgba(15,118,110,0.35);">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">7. Thông báo Quyền riêng tư Trẻ em Quốc tế · COPPA / Children&apos;s Privacy Notice</h2>
          <p style="margin:0 0 10px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Áp dụng bổ sung cho trẻ em dưới 13 tuổi theo chuẩn <strong>COPPA (16 CFR Part 312)</strong> và quy định bảo vệ trẻ em quốc tế tương đương (GDPR-K / UK AADC):
          </p>
          <ul style="margin:0 0 12px;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Không thu thập định danh trực tiếp từ trẻ &lt; 13 tuổi (No direct PII from children):</strong> Không hỏi ngày sinh chính xác, không quảng cáo hành vi, không mạng xã hội, không trò chuyện mở hay AI đối thoại tự do.</li>
            <li><strong>Cổng phụ huynh trước khi tạo tài khoản (Parental Gate before account creation):</strong> Mọi tài khoản đồng bộ cho hồ sơ <code>4–6</code> và <code>7–11</code> chỉ được mở bởi cha/mẹ sau Cổng phụ huynh; chế độ Khách học 100% cục bộ không cần tài khoản.</li>
            <li><strong>Giọng nói 0 giây trên máy chủ (Zero server voice retention):</strong> Bản thu WAV chỉ tồn tại tạm trong RAM thiết bị và tự huỷ ngay khi chuyển câu/rời màn hình; Web Speech (Apple/Google) tắt mặc định cho trẻ em.</li>
            <li><strong>Quyền kiểm soát của phụ huynh (Parental Rights):</strong> Cha/mẹ có thể kiểm tra, xuất tệp JSON, rút lại sự đồng ý và xoá vĩnh viễn toàn bộ dữ liệu + tài khoản bất cứ lúc nào tại <a href="#/for-parents" style="font-weight:700;">#/for-parents</a>.</li>
            <li><strong>Liên hệ phụ huynh (Parent Contact):</strong> <strong data-privacy-coppa-contact>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong>.</li>
          </ul>
          <p style="margin:0;padding:10px 12px;border-radius:10px;background:var(--ac-bg-soft);font-size:12.5px;color:var(--ac-muted);line-height:1.55;">
            <strong>English Summary (COPPA):</strong> Yubao Lang does not collect exact birthdates, behavioral advertising identifiers, third-party analytics, or direct personal contact details from children under 13. Guest learning works 100% locally. Optional cloud sync accounts for child profiles (4–6, 7–11) require passing the Parental Gate and are managed by a parent/guardian. Practice audio stays in local RAM only (0s server storage), and browser Web Speech is disabled by default for child profiles. Parents may review, export, withdraw consent, or permanently delete all data and accounts at any time via <code>#/for-parents</code> or by contacting <strong>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong>.
          </p>
        </section>
      </div>
    </div>
  `;

  return () => {};
}
