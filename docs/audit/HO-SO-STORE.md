# HỒ SƠ CHUẨN BỊ ĐĂNG WEB & UP STORE (DỰ THẢO) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **chỉ nghiên cứu & soạn tài liệu, không sửa code**.
- **Ngày lập / Snapshot đối chiếu code:** 09/12/2026 (`main` tại commit `35a007fb`).
- **Tài liệu nguồn & căn cứ kỹ thuật:**
  - [SPEC-YL-140-COPPA-TRE-EM.md](SPEC-YL-140-COPPA-TRE-EM.md) (COPPA / bảo vệ trẻ em quốc tế).
  - [SPEC-YL-141-NGHI-DINH-13.md](SPEC-YL-141-NGHI-DINH-13.md) (Nghị định 13/2023/NĐ-CP Việt Nam).
  - [SPEC-YL-135-VONG-DOI-GIONG-NOI.md](SPEC-YL-135-VONG-DOI-GIONG-NOI.md) (Chính sách vòng đời giọng nói `D-13`).
  - Đối chiếu trực tiếp từng dòng mã nguồn hiện hành: `package.json`, `public/_headers`, `firestore.rules`, `src/services/authService.ts`, `src/services/db.ts`, `src/services/storageGuard.ts`, `src/services/localDataCrypto.ts`, `src/services/recorder.ts`, `src/services/speechScore.ts`, `src/services/ageBandPolicy.ts`, `src/services/parentProfileStore.ts`, `src/screens/ForParentsScreen.ts`.

> **Cảnh báo trung thực trước khi đăng chính thức / nộp Store:**
> 1. Các ô **`[CẦN USER ĐIỀN]`** (tên chủ sở hữu/đơn vị vận hành, email tiếp nhận yêu cầu bảo vệ dữ liệu, địa chỉ liên hệ, vùng máy chủ Firestore) bắt buộc phải được chủ sản phẩm điền thông tin thật trước khi đăng lên `yubao.online/#/privacy`.
> 2. Mọi mục ghi **`CHƯA XÁC MINH`** đều là điểm nằm ngoài mã nguồn repo (thuộc cấu hình Firebase Console, hosting CDN, hoặc hành vi nội bộ của Google reCAPTCHA / Apple & Google Speech server) — chủ dự án cần kiểm tra trực tiếp trước khi tích khai báo trên Google Play Console / App Store Connect.
> 3. **Điều kiện kỹ thuật cần hoàn tất trước khi đăng bản Chính sách này trùng khớp 100% với app đang chạy:** (a) triển khai route công khai `#/privacy` + checkbox đồng ý không tick sẵn ở `AuthModal.ts` (`YL-141`), (b) gắn giao diện `DeleteAccountModal.ts` gọi `deleteAccountCompletely()` (`YL-096` phần Tab B), (c) nối Cổng phụ huynh trước `AuthModal` cho nhóm `4-6`/`7-11` (`YL-140`).

---

# PHẦN 1 — DỰ THẢO CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN & QUYỀN RIÊNG TƯ (ĐĂNG WEB `#/privacy`)

**Phiên bản:** `2026-12-v1` · **Ngày hiệu lực:** `[CẦN USER ĐIỀN: dd/mm/2026]`  
**Áp dụng cho:** Ứng dụng web / PWA **Yubao Lang** (`https://yubao.online`) và các phiên bản ứng dụng di động chính thức của Yubao Lang (nếu phát hành).

---

## 1. Đơn vị kiểm soát dữ liệu & Đầu mối liên hệ
- **Tên sản phẩm:** Yubao Lang — Ứng dụng tự học Tiếng Trung, Tiếng Anh, Tiếng Nhật.
- **Chủ sở hữu / Bên kiểm soát dữ liệu cá nhân:** `[CẦN USER ĐIỀN: Họ tên cá nhân / Tên tổ chức vận hành]`.
- **Địa chỉ liên hệ:** `[CẦN USER ĐIỀN: Tỉnh/Thành phố, Việt Nam]`.
- **Email tiếp nhận yêu cầu về dữ liệu cá nhân & quyền của phụ huynh:** `[CẦN USER ĐIỀN: privacy@yubao.online hoặc email thật]`.
- **Thời gian phản hồi yêu cầu:** Trong vòng **72 giờ** kể từ khi nhận yêu cầu hợp lệ (đáp ứng Nghị định 13/2023/NĐ-CP và COPPA).

---

## 2. Chúng tôi thu thập những dữ liệu gì và dữ liệu lưu ở đâu?

Yubao Lang được thiết kế theo nguyên tắc **tối giản dữ liệu (Data Minimization)** và **ưu tiên lưu cục bộ (Local-first)**:

### 2.1 Khi bạn học ở Chế độ Khách (mặc định — KHÔNG cần tài khoản)
- **Dữ liệu lưu trên thiết bị của bạn:** Tên hiển thị do bạn tự đặt, nhóm tuổi đã chọn (`4–6`, `7–11`, `12+`, `Người lớn` — **không thu ngày sinh chính xác**), ngôn ngữ đang học, bài học đã hoàn thành, lịch ôn tập FSRS, danh sách từ hay nhầm, điểm kiểm tra nội bộ và cài đặt giao diện/âm thanh.
- **Nơi lưu trữ:** 100% lưu **cục bộ trên chính trình duyệt của thiết bị** (`IndexedDB` mã hoá AES-256-GCM và `localStorage` bọc phong bì bảo vệ cho các khóa nhạy cảm). **Không có dữ liệu học tập nào được gửi về máy chủ.**

### 2.2 Khi bạn (hoặc phụ huynh) chủ động Đăng nhập để đồng bộ đa thiết bị
Chỉ khi bạn tự nguyện chọn đăng nhập, chúng tôi mới xử lý thêm:
- **Thông tin xác thực tài khoản** (tuỳ phương thức bạn chọn qua Google Firebase Authentication):
  - Đăng nhập Google: địa chỉ email, tên hiển thị, ảnh đại diện (URL), mã định danh tài khoản (`uid`).
  - Đăng nhập Số điện thoại (SMS OTP): số điện thoại Việt Nam (`+84`), mã `uid`. *(Bước gửi SMS sử dụng Google reCAPTCHA ẩn để chống spam tin nhắn.)*
  - Đăng nhập Email & Mật khẩu: địa chỉ email, tên hiển thị, mã `uid` *(mật khẩu do Google Firebase Authentication xử lý và băm bảo mật; Yubao Lang không lưu mật khẩu dạng đọc được)*.
- **Bản sao lưu tiến độ học (`backup_v3`):** Gồm tiến độ bài học, thẻ ôn FSRS, cài đặt học tập, lịch sử mục tiêu ngày, nhóm tuổi và trạng thái thích ứng trình độ (`Yubao Brain`), được lưu trong tài liệu riêng biệt chỉ tài khoản của bạn mới có quyền đọc/ghi/xoá trên Google Cloud Firestore.

### 2.3 Dữ liệu chúng tôi TUYỆT ĐỐI KHÔNG thu thập
- Không thu thập vị trí GPS, danh bạ, ảnh/video từ camera, lịch sử cuộc gọi, dữ liệu sức khoẻ hay thông tin tài chính/thẻ ngân hàng (`Permissions-Policy` trình duyệt khoá cứng `camera=(), geolocation=(), payment=(), usb=()`).
- Không tích hợp mạng quảng cáo, không theo dõi hành vi liên ứng dụng (cross-app tracking), không nhúng Google Analytics / Facebook Pixel hay SDK phân tích bên thứ ba.

---

## 3. Chính sách vòng đời dữ liệu giọng nói (đặc biệt đối với trẻ em)

Chúng tôi tách bạch 2 luồng xử lý giọng nói hoàn toàn khác nhau:

1. **Bản thu giọng tự nghe lại (WAV) & phân tích đường cao độ thanh điệu trên máy:**
   - **Lưu ở đâu:** **Chỉ tồn tại trong bộ nhớ RAM tạm thời** của trình duyệt. **0 byte** được lưu xuống đĩa (`localStorage`/`IndexedDB`/`Cache`) và **0 byte** được tải lên máy chủ Yubao Lang hoặc Firebase.
   - **Lưu bao lâu:** Chỉ giữ tối đa **1 bản thu duy nhất** của câu đang luyện; tự động huỷ ngay lập tức khi bạn thu câu mới, chuyển câu, rời màn hình học, khoá màn hình/đóng tab, đăng xuất, đổi hồ sơ con, hoặc tự huỷ sau tối đa **5 phút**.
   - **Ai nghe được:** Chỉ duy nhất người đang cầm thiết bị.
   - **Xoá thế nào:** Tự động huỷ tức thì và ghi đè `0` lên vùng nhớ sóng âm (zero-fill) + thu hồi địa chỉ bộ nhớ (`URL.revokeObjectURL`).
2. **Nhận dạng văn bản giọng nói qua Web Speech API (tính năng tùy chọn):**
   - Khi tính năng này được bật, trình duyệt gửi đoạn thoại trực tiếp tới **máy chủ của Apple (trên Safari/iOS/iPadOS)** hoặc **Google (trên Chrome)** để chuyển giọng nói thành văn bản. Yubao Lang không lưu trữ hay nghe lại đoạn thoại này.
   - **Đối với hồ sơ trẻ em (`4–6`, `7–11`, `12+`):** Tính năng này **MẶC ĐỊNH TẮT** và bị chặn ở tầng kỹ thuật; chỉ có thể bật hoặc tắt khi cha/mẹ tự xác minh qua **Cổng phụ huynh** trong mục *"Dành cho phụ huynh"* hoặc *"Hồ sơ"*.

---

## 4. Mục đích xử lý dữ liệu & Chuyển dữ liệu ra nước ngoài (Điều 25 Nghị định 13/2023/NĐ-CP)

- **Mục đích xử lý duy nhất:** Cung cấp tính năng học ngoại ngữ, cá nhân hoá lịch ôn FSRS/độ khó bài học, và đồng bộ tiến độ giữa các thiết bị khi người dùng chủ động đăng nhập. Không bán dữ liệu, không dùng cho quảng cáo.
- **Chuyển dữ liệu ra nước ngoài:**
  - Nếu bạn **chỉ dùng Chế độ Khách** và tắt Web Speech: **không có dữ liệu cá nhân nào rời khỏi thiết bị của bạn**.
  - Nếu bạn **chủ động đăng nhập đồng bộ**, dữ liệu tài khoản và bản sao lưu tiến độ `backup_v3` được xử lý trên hạ tầng đám mây **Google Firebase (Google LLC)** đặt tại `[CẦN USER ĐIỀN: kiểm tra vùng máy chủ Firestore trong Firebase Console, ví dụ: Hoa Kỳ / Singapore]`.
  - Nếu bạn **chủ động bật Web Speech API**, dữ liệu thoại đi tới hạ tầng nhận dạng giọng nói của **Apple Inc.** (trên thiết bị Apple) hoặc **Google LLC** (trên Chrome).
  - Tệp ứng dụng tĩnh (HTML/JS/CSS/MP3 học liệu) được phân phối qua hạ tầng **GitHub Pages** (GitHub, Inc. / Hoa Kỳ) `[và Cloudflare nếu bật máy chủ dự phòng]`.

---

## 5. Bảo vệ dữ liệu trẻ em (Điều 20 Nghị định 13/2023/NĐ-CP & COPPA)

- Ứng dụng có cổng chọn nhóm tuổi trung lập ngay từ đầu (`4–6`, `7–11`, `12+`, `Người lớn`), không thu thập ngày sinh thật hay thông tin nhận dạng trực tiếp của trẻ.
- Với hồ sơ trẻ em (`4–6` và `7–11`):
  - Tự động ẩn nội dung người lớn/công sở, ẩn bảng xếp hạng so sánh xã hội, bật giới hạn thời gian học mềm theo độ tuổi, tắt mặc định Web Speech API và khoá cứng không thu thập thống kê ẩn danh.
  - Mọi thao tác nhạy cảm (đổi nhóm tuổi, bật gửi giọng nói, xuất/xoá dữ liệu, quản lý hồ sơ con và thiết lập tài khoản đồng bộ) đều phải đi qua **Cổng phụ huynh**.
  - Đối với trẻ từ đủ **7 tuổi trở lên** (theo Điều 20 Nghị định 13), phần *"Dành cho phụ huynh"* trình bày rõ bằng tiếng Việt dễ hiểu để cha/mẹ và con cùng nắm cách ứng dụng bảo vệ dữ liệu của con.

### Children's Privacy Notice (COPPA Summary — English)
> Yubao Lang is designed to be kid-safe and compliant with COPPA (16 CFR Part 312) for children under 13:
> - **No direct PII collected from children:** We do not collect birthdates, exact location, photos, contacts, or behavioral advertising identifiers. Guest Mode works 100% locally with zero server storage.
> - **No third-party ads, analytics, or social chat:** The app contains zero third-party ad SDKs, zero analytics trackers, and hides leaderboards and adult topics for child profiles.
> - **Voice privacy:** Local recordings stay strictly in ephemeral browser RAM (`0` seconds on our servers) and are auto-purged and zero-filled when leaving the question/screen or after 5 minutes. External Web Speech recognition (Apple/Google) is **OFF by default** for all child profiles and requires passing a Parental Gate.
> - **Parental rights:** Parents may review, export (JSON), withdraw consent, or permanently delete all local data, cloud backups, and Firebase Auth accounts at any time via **For Parents (`#/for-parents`)** or by contacting `[CẦN USER ĐIỀN: email]`.

---

## 6. Thời gian lưu giữ & Quyền của chủ thể dữ liệu (Điều 9, 12, 16 Nghị định 13/2023/NĐ-CP)

- **Thời gian lưu giữ:**
  - Dữ liệu cục bộ: tồn tại trên trình duyệt cho tới khi bạn bấm *"Xoá toàn bộ tiến độ"* hoặc xoá dữ liệu trình duyệt.
  - Dữ liệu tài khoản & bản sao lưu đám mây: tồn tại cho tới khi bạn bấm **"Xoá vĩnh viễn tài khoản"** (hoặc yêu cầu xoá qua email).
  - Bản thu giọng nói WAV: tối đa **5 phút trong RAM**, **0 giây** trên máy chủ.
  - Nhật ký sự kiện học chi tiết (khi triển khai Bot theo dõi lỗi `YL-145`/`YL-146` trong tương lai): giữ cục bộ tối đa **90 ngày** rồi tự động gộp và xoá bản ghi thô (`D-05`).
- **Bạn và phụ huynh luôn có đầy đủ các quyền sau ngay trong ứng dụng:**
  1. **Quyền xem & Xuất dữ liệu:** Tải bản sao lưu JSON đầy đủ tại `Hồ sơ (#/profile)` hoặc `Dành cho phụ huynh (#/for-parents)`.
  2. **Quyền chỉnh sửa:** Đổi tên hiển thị, nhóm tuổi, giới hạn phiên học và nội dung được phép học.
  3. **Quyền rút lại sự đồng ý:** Tắt ngay công tắc Web Speech API bất cứ lúc nào; đăng xuất để ngừng đồng bộ đám mây; mọi tính năng thống kê ẩn danh (nếu triển khai về sau) đều là opt-in tách biệt mặc định tắt.
  4. **Quyền xoá dữ liệu & xoá vĩnh viễn tài khoản:** Thực thi xoá sạch dữ liệu cục bộ, bản sao lưu Firestore (`backup_v3`) và bản ghi tài khoản Firebase Auth (`deleteUser`) ngay trong app *(hoặc qua email liên hệ trong vòng 72 giờ)*.

---

# PHẦN 2 — BẢNG KHAI BÁO DỮ LIỆU KIỂU DATA SAFETY (GOOGLE PLAY) & APP PRIVACY (APPLE APP STORE)

## 2.1 Khai báo tổng quan ở đầu biểu mẫu Store

| Câu hỏi biểu mẫu Store | Trả lời đề xuất | Căn cứ kiểm chứng từ mã nguồn |
|---|---|---|
| Ứng dụng có thu thập hoặc chia sẻ bất kỳ loại dữ liệu người dùng nào không? | **Có (CHỈ khi người dùng tự nguyện đăng nhập đồng bộ hoặc tự bật Web Speech)** *(Chế độ Khách mặc định = Không gửi dữ liệu rời thiết bị)* | `src/services/authService.ts:1-8, 1061-1168`; `src/services/speechScore.ts:493-520` |
| Toàn bộ dữ liệu truyền qua mạng có được mã hoá khi truyền (Encrypted in transit) không? | **Có (100% HTTPS / TLS 1.2+)** | `public/_headers:5` (`Strict-Transport-Security: max-age=31536000`), `public/_headers:8` (CSP chỉ cho phép `https://`), Firebase SDK dùng HTTPS |
| Ứng dụng có cung cấp cách để người dùng yêu cầu xoá tài khoản và dữ liệu không? | **Có** *(Lưu ý: engine `deleteAccountCompletely()` đã xong ở `authService.ts:1221`; **phải nối xong nút UI `DeleteAccountModal.ts` của `YL-096` và công khai `#/privacy` trước ngày bấm Submit Store!**)* | `src/services/authService.ts:782-842, 1221-1343`; `firestore.rules:24-26`; `src/screens/ForParentsScreen.ts:131-144` |
| Dữ liệu có dùng để theo dõi liên ứng dụng (Tracking — Apple ATT) hay quảng cáo không? | **Không (0 SDK quảng cáo, 0 analytics, 0 tracker)** | `package.json:41-50` (chỉ 8 gói runtime, 0 analytics/ads); `index.html` (0 script theo dõi); `public/_headers:8` |
| Ứng dụng có cam kết tuân thủ Chính sách Gia đình (Google Play Families Policy / Apple Kids Category)? | **Có — sau khi hoàn tất 3 cổng cuối (`YL-140` Parent Gate trước Auth, `YL-141` `#/privacy`, `YL-096` UI xoá tài khoản)** | `DT2-001/002/003/011` (ĐÃ ĐÓNG); `DT2-004/005/006/007` (CHỜ NGHIỆM THU); `YL-135` (`ForParentsScreen.ts:71-93`, `recorder.ts:131-140`) |

---

## 2.2 Bảng chi tiết từng loại dữ kiện (đối chiếu 1–1 danh mục Google Play Data Safety & Apple App Privacy)

| Nhóm & Loại dữ kiện | Có thu thập rời thiết bị? | Lưu cục bộ? | Tự nguyện (Optional) hay Bắt buộc? | Mục đích xử lý | Có chia sẻ bên thứ 3? | Căn cứ dòng code thật |
|---|---|---|---|---|---|---|
| **1. Thông tin cá nhân — Tên hiển thị (`Name`)** | **Có** *(chỉ khi đăng nhập)* | Có (mã hoá AES-256-GCM trong IDB) | Tự nguyện (mặc định là khách / tự đặt biệt danh) | Chức năng ứng dụng, Cá nhân hoá, Quản lý tài khoản | **Không chia sẻ mục đích quảng cáo** *(lưu trên Google Firebase làm bộ xử lý dữ liệu — Data Processor)* | `src/services/db.ts:97` (`learnerName`); `src/services/authService.ts:130, 154, 932` (`backup_v3`); `src/services/localDataCrypto.ts:1-6` |
| **2. Thông tin cá nhân — Địa chỉ Email (`Email address`)** | **Có** *(chỉ khi đăng nhập Google / Email)* | Không lưu vào `backup_v3` *(chỉ giữ trong phiên Firebase Auth)* | Tự nguyện (Guest Mode không cần) | Quản lý tài khoản & khôi phục mật khẩu | Không *(Google Firebase Auth là nhà cung cấp dịch vụ xác thực)* | `src/services/authService.ts:131, 1064, 1134-1182` (`signInWithGoogle`, `signUpWithEmail`, `sendPasswordReset`) |
| **3. Thông tin cá nhân — Số điện thoại (`Phone number`)** | **Có** *(chỉ khi đăng nhập SMS OTP)* | Không lưu vào `backup_v3` *(chỉ giữ trong phiên Firebase Auth)* | Tự nguyện (Guest Mode không cần) | Quản lý tài khoản & xác minh OTP | Không *(Google Firebase Phone Auth gửi SMS)* | `src/services/authService.ts:132, 1076-1132` (`sendPhoneSmsOtp`, `verifyPhoneSmsOtp`) |
| **4. Thông tin cá nhân — Mã định danh tài khoản (`User IDs / uid`)** | **Có** *(chỉ khi đăng nhập)* | Có (`yubao-local-owner-uid-v1` + hậu tố khóa `::u:${uid}`, bọc `ybsec1:`) | Tự nguyện | Quản lý tài khoản, Đồng bộ đám mây, Cô lập dữ liệu đa tài khoản trên cùng máy | Không | `src/services/authService.ts:75, 129, 925`; `src/services/storageGuard.ts:350-352`; `src/services/localDataCrypto.ts:26` |
| **5. Thông tin cá nhân — Nhóm tuổi thô (`ageBand`: `4-6`/`7-11`/`12+`/`adult`)** | **Có** *(nằm trong `settings` của `backup_v3` khi đăng nhập)* | Có (IDB mã hoá AES-256-GCM) | Chọn 1 trong 4 khoảng tuổi; **KHÔNG thu ngày sinh thật** | Bảo vệ an toàn nội dung & giới hạn phiên cho trẻ em (`DT2-001/003/004`) | Không | `src/services/db.ts:7, 100`; `src/services/ageBandPolicy.ts`; `src/services/authService.ts:154` |
| **6. Thông tin cá nhân — Ảnh đại diện Google (`Photo URL`)** | **Không lưu lên Firestore** *(chỉ đọc URL từ `Firebase User.photoURL` để hiển thị trên UI)* | Không | Tự nguyện (chỉ khi đăng nhập Google) | Hiển thị hồ sơ | Không | `src/services/authService.ts:133, 300` (`toUserView`) |
| **7. Hoạt động trong ứng dụng — Tiến độ học, thẻ FSRS, điểm thi nội bộ, từ hay nhầm, hồ sơ thích ứng IRT** | **Có** *(chỉ khi đăng nhập — trong `backup_v3`)* | Có (IDB AES-256-GCM + `localStorage` bọc `ybsec1:`) | Tự nguyện (Guest chỉ lưu trên máy) | Chức năng ứng dụng & Cá nhân hoá học tập | Không | `src/services/authService.ts:150-165` (`LangCloudBackup`); `src/services/db.ts:30-75`; `firestore.rules:9-27` |
| **8. Âm thanh — Bản thu giọng tự nghe WAV (`Voice or sound recordings`)** | **KHÔNG rời thiết bị (`0` byte lên server)** | **Chỉ trong RAM tạm thời** (tối đa 1 bản, TTL ≤ 5 phút, tự zero-fill + `revokeObjectURL`, **0 ghi đĩa**) | Tự nguyện (bỏ qua được) | Chức năng luyện nói tại chỗ | **Không** | `src/services/recorder.ts:131-188, 261-370` (`VOICE_RECORDING_POLICY`, `purgeAllRecordedBuffers`); `src/screens/ForParentsScreen.ts:71-93` |
| **9. Âm thanh — Chấm nói Web Speech API (`SpeechRecognition`)** | **Có — GỬI TRỰC TIẾP TỪ TRÌNH DUYỆT TỚI APPLE / GOOGLE** *(chỉ khi bật `voiceCloudAllowed`; **MẶC ĐỊNH TẮT** cho mọi nhóm trẻ `4-6`, `7-11`, `12+`)* | Không lưu tệp âm thanh | Tự nguyện; với trẻ bắt buộc qua Cổng phụ huynh | Chức năng nhận dạng văn bản giọng nói | **Có — gửi tới dịch vụ nhận dạng giọng nói của Apple (Safari/iOS) hoặc Google (Chrome)** *(hành vi lưu giữ tạm phía Apple/Google: **CHƯA XÁC MINH**)* | `src/services/speechScore.ts:410, 493-520`; `src/services/ageBandPolicy.ts:206`; `src/screens/AiTutorScreen.ts:93`; `src/screens/DuoLessonScreen.ts:2321`; `src/screens/LangLessonScreen.ts:1812`; `src/screens/ForParentsScreen.ts:68, 86` |
| **10. Mã thiết bị nội bộ (`deviceId` — CRDT sync)** | **Có** *(chỉ nằm bên trong `progress.deviceId` & map `xpByDevice` của `backup_v3` khi đăng nhập)* | Có (`yubao-device-id-v1` — chuỗi ngẫu nhiên tự sinh `dev-<ts>_<rand>`, **KHÔNG dùng IDFA/AAID/MAC phần cứng**) | Tự sinh ngẫu nhiên khi dùng app | Chống xung đột đồng bộ đa máy CRDT (`DT2-057`) | Không | `src/services/storageGuard.ts:275-296` (`getOrCreateDeviceId`); `src/services/db.ts:47-52` |
| **11. Bảo mật chống gian lận — Google reCAPTCHA ẩn (chỉ luồng SMS OTP)** | **`CHƯA XÁC MINH` chi tiết trường dữ liệu phía Google** *(code Yubao chỉ khởi tạo `RecaptchaVerifier` của `firebase/auth`, không đọc/lưu dữ liệu reCAPTCHA)* | Không do app lưu | Chỉ chạy khi người dùng chọn đăng nhập bằng SĐT SMS | Phòng chống gian lận / spam SMS OTP | **Google LLC** (dịch vụ reCAPTCHA gắn với Firebase Phone Auth) | `src/services/authService.ts:1087-1106` (`RecaptchaVerifier`); `public/_headers:8` (`www.recaptcha.net`, `www.google.com`) |
| **12. Nhật ký kỹ thuật / Địa chỉ IP tầng mạng (Hosting CDN & Firestore)** | **`CHƯA XÁC MINH` thời hạn lưu giữ access log phía hạ tầng** *(code app có 0 dòng đọc/gửi IP, 0 SDK Sentry/Crashlytics)* | Không | Tự động ở tầng giao thức mạng HTTPS | Phân phối tệp tĩnh & bảo mật hạ tầng | Nhà cung cấp hạ tầng: GitHub Pages / Google Cloud (Firebase) / `[Cloudflare nếu bật failover]` | `package.json:41-50` (0 crash/analytics SDK); `public/_headers:8` |
| **13. Vị trí địa lý (`Location` — chính xác & gần đúng)** | **Không** | Không | — | — | Không | `public/_headers:7` (`geolocation=()`); grep `geolocation` toàn `src/` = **0** |
| **14. Thông tin tài chính (`Financial info` — thẻ, thanh toán, lịch sử mua)** | **Không** *(app miễn phí 0 đồng, không có IAP hay cổng thanh toán; "Ngọc" là điểm ảo trong game không mua bằng tiền thật)* | Không | — | — | Không | `public/_headers:7` (`payment=()`); `package.json:41-50` (0 SDK thanh toán) |
| **15. Danh bạ, Tin nhắn/Email người dùng, Ảnh/Video/Tệp từ thiết bị, Camera, Sức khoẻ, Lịch sử duyệt web** | **Không** *(nhập file JSON sao lưu do người dùng chủ động chọn file trên máy, xử lý 100% cục bộ trong trình duyệt — chỉ đồng bộ nếu đã đăng nhập)* | Không | — | — | Không | `public/_headers:7` (`camera=(), usb=()`); grep `contacts` toàn `src/` = **0**; `src/screens/ProfileScreen.ts:473-495` |

---

## 2.3 Danh mục các điểm **`CHƯA XÁC MINH`** chủ dự án cần chốt tay trước khi nộp Store

1. **Vùng lưu trữ dữ liệu Firebase (`Firestore location`):** Vào *Firebase Console → Project Settings / Firestore Database* xác nhận chính xác vùng lưu trữ (ví dụ `asia-southeast1` hay `us-central1`) để điền vào Mục 4 Chính sách riêng tư và Hồ sơ chuyển dữ liệu ra nước ngoài theo Điều 25 NĐ 13/2023/NĐ-CP.
2. **Khai báo SDK Google Firebase Auth + reCAPTCHA:** Đối chiếu bảng *Google Play Data Safety guidance for Firebase Auth* (chính thức từ Google) khi tích mục *App info & performance / Device or other IDs* nếu bật phương thức SMS OTP (hoặc cân nhắc chỉ bật Google/Email nếu không muốn kéo reCAPTCHA vào luồng Families/Kids).
3. **Access log phía Hosting/CDN:** Xác nhận chính sách lưu log của GitHub Pages và tài khoản Cloudflare (nếu kích hoạt mirror failover theo `docs/ops/CDN-FAILOVER-PROPOSAL.md`).
4. **Hồ sơ pháp lý ngoài code tại Việt Nam (Nghị định 13/2023/NĐ-CP):** Chủ sản phẩm điền thông tin liên hệ thật vào `[CẦN USER ĐIỀN]` và thực hiện lập/lưu/nộp Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (DPIA) & chuyển dữ liệu ra nước ngoài (A05 — Bộ Công an) khi triển khai rộng rãi có thu thập tài khoản đăng nhập.
5. **Hoàn thiện 3 đầu việc kỹ thuật đang mở trước ngày nộp bản Store chính thức:**
   - Dựng route `#/privacy` + checkbox đồng ý không tick sẵn ở `AuthModal.ts` (`SPEC-YL-141`).
   - Dựng nút & modal `DeleteAccountModal.ts` gọi `deleteAccountCompletely()` (`SPEC-YL-096` phần Tab B).
   - Bọc `ParentGateModal` trước `AuthModal` cho nhóm `4-6` & `7-11` (`SPEC-YL-140`) và nối `registerVoiceCloudPolicyGuard()` trong `src/main.ts` (`DOI-CHIEU-SPEC` mục `YL-135`).
