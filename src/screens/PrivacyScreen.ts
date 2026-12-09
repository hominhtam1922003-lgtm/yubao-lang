/**
 * Trang Chính sách Bảo vệ Dữ liệu Cá nhân & Quyền riêng tư công khai (`PrivacyScreen.ts` — route `#/privacy`).
 *
 * - Nội dung đối chiếu trực tiếp từ `docs/audit/HO-SO-STORE.md` Phần 1 (YL-141 NĐ 13/2023/NĐ-CP & YL-140 COPPA).
 * - Truy cập công khai 100% ở chế độ Khách và kể cả khi chưa hoàn tất Onboarding (0 redirect).
 * - Đồng bộ với trang HTML tĩnh `public/privacy/index.html` (`/privacy`) phục vụ bot kiểm duyệt Apple / Google Play.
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
            <span class="yw-room-pill" style="margin-bottom:8px;">Minh bạch dữ liệu · NĐ 13/2023/NĐ-CP &amp; COPPA</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Chính sách Bảo vệ Dữ liệu Cá nhân &amp; Quyền riêng tư</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">
              Phiên bản chính sách: <strong data-privacy-version>${escapeHtml(CURRENT_PRIVACY_POLICY_VERSION)}</strong> · Áp dụng công khai cho ứng dụng web / PWA <strong>Yubao Lang</strong> (chế độ Khách và Tài khoản đồng bộ).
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
                ✓ Thiết bị này đã ghi nhận sự đồng ý phiên bản <strong>${escapeHtml(latestConsent.policyVersion)}</strong> vào lúc <code>${escapeHtml(latestConsent.consentedAt)}</code> (kênh ${escapeHtml(latestConsent.channel)}${latestConsent.parentalConsentAccepted ? ' · đã xác nhận đồng ý phụ huynh' : ''}).
              </div>`
            : ''
        }

        <!-- MỤC 1: ĐƠN VỊ KIỂM SOÁT DỮ LIỆU & ĐẦU MỐI LIÊN HỆ -->
        <section class="clay-card" data-privacy-sec="controller" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">1. Đơn vị kiểm soát dữ liệu &amp; Đầu mối liên hệ</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:6px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Sản phẩm:</strong> Yubao Lang — Ứng dụng tự học Tiếng Trung, Tiếng Anh, Tiếng Nhật cho người Việt.</li>
            <li><strong>Email tiếp nhận yêu cầu về dữ liệu cá nhân &amp; quyền của phụ huynh:</strong> <strong data-privacy-contact>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong>.</li>
            <li><strong>Thời gian phản hồi yêu cầu:</strong> Trong vòng <strong>72 giờ</strong> kể từ khi nhận yêu cầu hợp lệ (đáp ứng Nghị định 13/2023/NĐ-CP và COPPA).</li>
          </ul>
        </section>

        <!-- MỤC 2: DỮ LIỆU THU THẬP & KHÔNG THU THẬP -->
        <section class="clay-card" data-privacy-sec="collected-data" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">2. Chúng tôi thu thập những dữ liệu gì và dữ liệu lưu ở đâu?</h2>
          <p style="margin:0 0 8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Yubao Lang tuân thủ nguyên tắc <strong>tối giản dữ liệu (Data Minimization)</strong> và <strong>ưu tiên lưu cục bộ (Local-first)</strong>:
          </p>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Chế độ Khách (mặc định — KHÔNG cần tài khoản):</strong> Tên hiển thị tự đặt, nhóm tuổi thô (<code>4–6</code>, <code>7–11</code>, <code>12+</code>, <code>Người lớn</code> — <strong>không thu ngày sinh chính xác</strong>), ngôn ngữ đang học, bài đã hoàn thành, lịch ôn FSRS, danh sách từ hay nhầm, điểm kiểm tra nội bộ và cài đặt. 100% lưu <strong>cục bộ trên trình duyệt</strong> (<code>IndexedDB</code> mã hoá AES-256-GCM và <code>localStorage</code> bọc phong bì <code>ybsec1</code> cho khóa nhạy cảm), <strong>0 gửi về máy chủ</strong>.</li>
            <li><strong>Khi tự nguyện đăng nhập đồng bộ đa thiết bị:</strong> Chỉ sau khi người dùng (hoặc cha/mẹ đối với trẻ em) tích chọn đồng ý tường minh, ứng dụng mới xử lý thông tin xác thực qua <strong>Google Firebase Authentication</strong> (Google: email, tên, ảnh đại diện, <code>uid</code>; SMS OTP: số ĐT <code>+84</code> kèm Google reCAPTCHA ẩn chống spam; Email/Mật khẩu: email, tên, <code>uid</code> — không lưu mật khẩu dạng đọc được) cùng bản sao lưu tiến độ học (<code>backup_v3</code>) trên tài liệu riêng biệt của tài khoản trên Google Cloud Firestore.</li>
            <li><strong>TUYỆT ĐỐI KHÔNG thu thập:</strong> Không thu thập vị trí GPS, danh bạ, ảnh/video từ camera, lịch sử cuộc gọi, dữ liệu sức khoẻ hay thông tin thanh toán (<code>Permissions-Policy</code> khoá cứng <code>camera=(), geolocation=(), payment=(), usb=()</code>). Không quảng cáo, không theo dõi liên ứng dụng, không Google Analytics / Facebook Pixel hay SDK phân tích bên thứ ba.</li>
          </ul>
        </section>

        <!-- MỤC 3: VÒNG ĐỜI DỮ LIỆU GIỌNG NÓI (D-13 / YL-135) -->
        <section class="clay-card" data-privacy-sec="voice-lifecycle" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">3. Chính sách vòng đời dữ liệu giọng nói (Cam kết kỹ thuật D-13)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Bản thu giọng tự nghe lại (WAV) &amp; phân tích thanh điệu trên máy:</strong> <strong>Chỉ lưu tạm trong RAM trình duyệt</strong> (<strong>0 byte</strong> ghi xuống <code>localStorage</code>/<code>IndexedDB</code>/<code>Cache</code>, <strong>0 giây</strong> trên máy chủ Yubao/Firebase). Giữ tối đa <strong>1 bản thu duy nhất</strong>; chỉ người cầm thiết bị nghe được; tự động huỷ, ghi đè 0 (zero-fill) và thu hồi <code>URL.revokeObjectURL</code> + xoá <code>recordedBufferCache</code> ngay khi thu câu mới, chuyển câu, rời màn hình, khoá máy/đóng tab, đăng xuất, đổi hồ sơ con hoặc quá <strong>5 phút</strong>.</li>
            <li><strong>Nhận dạng văn bản giọng nói qua Web Speech API (tuỳ chọn tách riêng):</strong> Khi bật, trình duyệt gửi đoạn thoại trực tiếp tới máy chủ của <strong>Apple (trên Safari/iOS/iPadOS)</strong> hoặc <strong>Google (trên Chrome)</strong> để chuyển thành văn bản. <strong>Đối với hồ sơ trẻ em (<code>4–6</code>, <code>7–11</code>, <code>12+</code>): MẶC ĐỊNH TẮT</strong> và bị chặn ở tầng kỹ thuật; chỉ bật/tắt được sau khi cha/mẹ vượt <strong>Cổng phụ huynh</strong>.</li>
          </ul>
        </section>

        <!-- MỤC 4: MỤC ĐÍCH XỬ LÝ & CHUYỂN DỮ LIỆU RA NƯỚC NGOÀI (ĐIỀU 25 NĐ 13) -->
        <section class="clay-card" data-privacy-sec="cross-border" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">4. Mục đích xử lý &amp; Chuyển dữ liệu ra nước ngoài (Điều 25 NĐ 13/2023/NĐ-CP)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Mục đích duy nhất:</strong> Cung cấp tính năng học ngoại ngữ, cá nhân hoá lịch ôn FSRS/độ khó bài học và đồng bộ tiến độ giữa nhiều thiết bị khi đăng nhập. Không bán dữ liệu, không dùng cho quảng cáo.</li>
            <li><strong>Chế độ Khách &amp; tắt Web Speech:</strong> Không có dữ liệu cá nhân nào rời khỏi thiết bị của bạn.</li>
            <li><strong>Đồng bộ đám mây (khi tự nguyện đăng nhập):</strong> Dữ liệu tài khoản và bản sao lưu tiến độ <code>backup_v3</code> được xử lý trên hạ tầng <strong>Google Firebase (Google LLC)</strong> (Firebase Authentication &amp; Cloud Firestore ngoài lãnh thổ Việt Nam).</li>
            <li><strong>Web Speech API (chỉ khi tự bật):</strong> Đoạn thoại đi trực tiếp tới hạ tầng của <strong>Apple Inc.</strong> (Safari/iOS) hoặc <strong>Google LLC</strong> (Chrome).</li>
            <li><strong>Tệp học liệu tĩnh:</strong> Phân phối qua <strong>GitHub Pages</strong> / Cloudflare (không đính kèm dữ liệu cá nhân người học).</li>
          </ul>
        </section>

        <!-- MỤC 5: BẢO VỆ DỮ LIỆU TRẺ EM (ĐIỀU 20 NĐ 13 & COPPA) -->
        <section class="clay-card" data-privacy-sec="children" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">5. Bảo vệ dữ liệu trẻ em (Điều 20 NĐ 13/2023/NĐ-CP &amp; COPPA)</h2>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Cổng chọn nhóm tuổi trung lập:</strong> Chọn 1 trong 4 khoảng tuổi (<code>4–6</code>, <code>7–11</code>, <code>12+</code>, <code>Người lớn</code>), không thu thập ngày sinh thật hay thông tin nhận dạng trực tiếp của trẻ.</li>
            <li><strong>Bảo vệ nghiêm ngặt cho hồ sơ <code>4–6</code> và <code>7–11</code>:</strong> Tự động ẩn nội dung người lớn/công sở, ẩn bảng xếp hạng xã hội, giới hạn thời gian học mềm, tắt mặc định Web Speech, khoá cứng không thu thập thống kê ẩn danh và chặn AI đối thoại tự do. Mọi thao tác nhạy cảm (đổi nhóm tuổi, bật Web Speech, xuất/xoá dữ liệu, quản lý hồ sơ con và <strong>tạo/đăng nhập tài khoản đồng bộ</strong>) đều bắt buộc vượt <strong>Cổng phụ huynh</strong> kèm tích chọn đồng ý phụ huynh.</li>
            <li><strong>Minh bạch với trẻ từ đủ 7 tuổi trở lên (Điều 20 NĐ 13):</strong> Trang <a href="#/for-parents" style="font-weight:700;">Dành cho phụ huynh</a> giải thích bằng tiếng Việt dễ hiểu để cha/mẹ và con cùng nắm cách ứng dụng bảo vệ dữ liệu của con.</li>
          </ul>
        </section>

        <!-- MỤC 6: THỜI GIAN LƯU GIỮ & QUYỀN CỦA CHỦ THỂ DỮ LIỆU (ĐIỀU 9, 12, 16) -->
        <section class="clay-card" data-privacy-sec="rights" style="padding:20px 22px;">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">6. Thời gian lưu giữ &amp; Quyền của chủ thể dữ liệu (Điều 9, 12, 16)</h2>
          <ul style="margin:0 0 12px;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Thời gian lưu giữ:</strong> Dữ liệu cục bộ tồn tại cho tới khi bạn bấm xoá hoặc xoá dữ liệu trình duyệt; dữ liệu tài khoản &amp; <code>backup_v3</code> tồn tại cho tới khi bạn bấm <strong>"Xoá vĩnh viễn tài khoản"</strong> (hoặc yêu cầu qua email trong 72h); bản thu WAV giữ tối đa 5 phút trong RAM / 0 giây trên máy chủ; nhật ký sự kiện học chi tiết (nếu có) chỉ giữ cục bộ tối đa 90 ngày rồi tự gộp.</li>
            <li><strong>Quyền xem &amp; Xuất dữ liệu:</strong> Tải tệp sao lưu JSON đầy đủ bất cứ lúc nào tại <a href="#/profile" style="font-weight:700;">Hồ sơ</a> hoặc <a href="#/for-parents" style="font-weight:700;">Dành cho phụ huynh</a>.</li>
            <li><strong>Quyền chỉnh sửa &amp; Rút lại sự đồng ý:</strong> Đổi tên hiển thị, nhóm tuổi, giới hạn phiên; tắt ngay công tắc Web Speech hoặc đăng xuất ngừng đồng bộ đám mây bất cứ lúc nào.</li>
            <li><strong>Quyền xoá dữ liệu &amp; Xoá vĩnh viễn tài khoản:</strong> Thực thi xoá tức thì toàn bộ dữ liệu cục bộ, tài liệu Firestore (<code>backup_v3</code>) và tài khoản Firebase Auth (<code>deleteUser</code>) ngay trong ứng dụng qua Cổng phụ huynh &amp; xác nhận 2 bước.</li>
          </ul>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="#/for-parents" class="btn btn-sm btn-comm">Mở trang Dành cho phụ huynh (Xuất / Xoá / Tắt Web Speech)</a>
            <a href="#/profile" class="btn btn-sm btn-soft">Mở trang Hồ sơ &amp; Quản lý tài khoản</a>
          </div>
        </section>

        <!-- MỤC 7: TÓM TẮT COPPA / CHILDREN'S PRIVACY NOTICE (YL-140 — SONG NGỮ VI + EN) -->
        <section class="clay-card" data-privacy-sec="coppa-summary" style="padding:20px 22px;border-color:rgba(15,118,110,0.35);">
          <h2 style="margin:0 0 8px;font-size:17.5px;font-weight:800;color:var(--ac-ink);">7. Thông báo Quyền riêng tư Trẻ em Quốc tế · COPPA / Children&apos;s Privacy Notice</h2>
          <p style="margin:0 0 10px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
            Áp dụng bổ sung cho trẻ em dưới 13 tuổi theo chuẩn <strong>COPPA (16 CFR Part 312)</strong> và quy định bảo vệ trẻ em quốc tế tương đương (GDPR-K / UK AADC):
          </p>
          <ul style="margin:0 0 12px;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Không thu thập định danh trực tiếp từ trẻ &lt; 13 tuổi (No direct PII):</strong> Không hỏi ngày sinh chính xác, không vị trí/ảnh/danh bạ, không quảng cáo hành vi, không mạng xã hội, không chat mở hay AI đối thoại tự do.</li>
            <li><strong>Cổng phụ huynh &amp; đồng ý phụ huynh trước khi tạo tài khoản:</strong> Mọi tài khoản đồng bộ cho hồ sơ <code>4–6</code> và <code>7–11</code> chỉ được mở bởi cha/mẹ sau Cổng phụ huynh kèm xác nhận đồng ý phụ huynh; chế độ Khách học 100% cục bộ không cần tài khoản.</li>
            <li><strong>Giọng nói 0 giây trên máy chủ (Zero server voice retention):</strong> Bản thu WAV chỉ nằm tạm trong RAM thiết bị và tự zero-fill + huỷ ngay khi chuyển câu/rời màn hình hoặc sau 5 phút; Web Speech (Apple/Google) tắt mặc định cho trẻ em.</li>
            <li><strong>Quyền kiểm soát của phụ huynh (Parental Rights):</strong> Cha/mẹ có thể xem, xuất JSON, rút lại sự đồng ý và xoá vĩnh viễn toàn bộ dữ liệu + tài khoản bất cứ lúc nào tại <a href="#/for-parents" style="font-weight:700;">#/for-parents</a>.</li>
            <li><strong>Liên hệ phụ huynh (Parent Contact):</strong> <strong data-privacy-coppa-contact>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong> (phản hồi trong 72 giờ).</li>
          </ul>
          <p style="margin:0;padding:10px 12px;border-radius:10px;background:var(--ac-bg-soft);font-size:12.5px;color:var(--ac-muted);line-height:1.55;">
            <strong>Children&apos;s Privacy Notice (COPPA Summary — English):</strong> Yubao Lang is designed to be kid-safe and compliant with COPPA (16 CFR Part 312) for children under 13. We do not collect exact birthdates, location, photos, contacts, or behavioral advertising identifiers; the app contains zero third-party ad SDKs and zero analytics trackers, and hides leaderboards and adult topics for child profiles. Guest Mode works 100% locally with zero server storage. Optional cloud sync accounts for child profiles (4–6, 7–11) require passing the Parental Gate and explicit parental consent. Local practice recordings stay strictly in ephemeral browser RAM (0 seconds on our servers) and are auto-purged and zero-filled when leaving the question/screen or after 5 minutes; external Web Speech recognition (Apple/Google) is OFF by default for all child profiles. Parents may review, export (JSON), withdraw consent, or permanently delete all local data, cloud backups, and Firebase Auth accounts at any time via <code>#/for-parents</code> or by contacting <strong>${escapeHtml(PRIVACY_CONTACT_EMAIL)}</strong>.
          </p>
        </section>
      </div>
    </div>
  `;

  return () => {};
}
