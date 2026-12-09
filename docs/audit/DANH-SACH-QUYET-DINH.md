# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày lập / Ảnh chụp:** 09/12/2026 (sau commit `9352b156`, sổ cái hiện còn `169 ĐÃ ĐÓNG · 9 ĐÃ RÚT · 33 CHỜ NGHIỆM THU · 27 CHƯA LÀM`).
- **Cách dùng:** Tài liệu gom gọn **10 điểm quyết định duy nhất còn đang treo** (6 điểm của **User** + 4 điểm của **Gaia**). Đọc khoảng 5 phút, đánh dấu `[x]` vào ô lựa chọn là toàn đội có thể chạy thẳng tới ngày ra mắt không còn điểm nghẽn.

---

## PHẦN 1 — 6 QUYẾT ĐỊNH CỦA USER (CHỦ SẢN PHẨM)

### `Q1` — Phương án đóng gói lên Store & Ngoại lệ ngân sách 0 đồng (`D-14`)
- **Vấn đề:** Toàn bộ công cụ đóng gói (PWABuilder/TWA, Capacitor) đều \$0, nhưng **phí tài khoản Store không thể \$0** (Google Play \$25 một lần; Apple Developer \$99/năm + yêu cầu macOS build), trái với nguyên tắc 0 đồng `D-14` nếu không có ngoại lệ phê duyệt tay của User. *(Chi tiết so sánh ở [DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md).)*
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A (`PA-0` — \$0 tuyệt đối):** Chỉ ra mắt Web / PWA công khai trên `https://yubao.online`.
    - *Hệ quả:* Giữ trọn `D-14`, ra mắt được ngay sau UAT máy thật (`RUNBOOK-RA-MAT.md` Giai đoạn 0–3); đánh đổi là không xuất hiện trên Google Play / App Store.
  - `[ ]` **Lựa chọn B (`PA-1` — \$25 một lần):** Ra mắt Web/PWA trước → đóng gói **Android TWA qua PWABuilder** lên Google Play ([HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md](HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md)); iOS tạm dùng PWA Add-to-Home-Screen.
    - *Hệ quả:* Công sức thấp nhất (~2–3 ngày kỹ thuật + 14 ngày Closed Testing 12 tester nếu tài khoản cá nhân mới), gói `.aab` chỉ ~3 MB (giữ nguyên 183 MB audio trên CDN, tự cập nhật mỗi lần deploy web); chưa lên Apple App Store.
  - `[ ]` **Lựa chọn C (`PA-2` — \$25 + \$99/năm + máy Mac):** Làm **Capacitor** cho cả Google Play và Apple App Store.
    - *Hệ quả:* Có mặt trên cả 2 kho ứng dụng lớn; đánh đổi là 2–4 tuần công sức, phải tách kiến trúc 183 MB audio khỏi bundle, duy trì phí \$99/năm, đáp ứng Apple Guideline 4.2 & 4.8 và nộp duyệt lại mỗi lần sửa native.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B (`PA-1`) theo lộ trình 3 chặng** — ra mắt Web/PWA kiểm UAT trước, rồi lên Google Play TWA với chi phí \$25 một lần; chỉ mở Chặng 3 Capacitor iOS khi đã có tập người dùng thật chứng minh nhu cầu.

---

### `Q2` — Định vị đối tượng độ tuổi trên Store (`Families Policy / Kids` vs `General Audience`)
- **Vấn đề:** App có sẵn chế độ trẻ em `4–6` & `7–11` (`DT2-001/004/007/011`, `YL-140`, 0 ads/tracker). Khi khai báo trên Google Play Console / App Store Connect, User phải chọn có khai đối tượng mục tiêu bao gồm trẻ `< 13` tuổi hay không.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A — Tham gia Google Play Families Policy / Apple Kids Category (`< 13` tuổi):**
    - *Hệ quả:* Hiện huy hiệu *"Teacher Approved / Phù hợp trẻ em"* tăng độ tin cậy với phụ huynh; nhưng vòng kiểm duyệt cực kỳ khắt khe (mọi liên kết ngoài phải qua `ParentGateModal`, cân nhắc tắt SMS OTP để tránh kéo Google reCAPTCHA vào luồng trẻ em).
  - `[ ]` **Lựa chọn B — Khai báo General Audience (`13+` / `Mixed` không chọn nhãn Kids chuyên biệt, vẫn giữ sẵn chế độ trẻ em & Cổng phụ huynh bên trong app):**
    - *Hệ quả:* Tỷ lệ qua kiểm duyệt vòng 1 cao hơn, ít vướng câu hỏi phụ về reCAPTCHA/VPC Mỹ (FTC COPPA); đánh đổi là không nằm trong mục tìm kiếm chuyên biệt cho trẻ em trên Store.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** nếu đồng thời chốt `Q3 = Lựa chọn B` (ẩn SMS OTP trên bản Store); ngược lại chọn **Lựa chọn B** cho bản nộp đầu tiên để lên kệ nhanh, rồi mở rộng Families sau.

---

### `Q3` — Có giữ phương thức đăng nhập SMS OTP (kèm Google reCAPTCHA) trên bản nộp Store không?
- **Vấn đề:** Đăng nhập bằng Số điện thoại (`authService.ts:1076-1132`) kéo theo 2 mục khai báo phức tạp trong [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md): **`Phone number`** và **`Google reCAPTCHA`** (`CHƯA CÓ CĂN CỨ` chi tiết telemetry nội bộ Google), đồng thời phải trả phí/hạn mức SMS Firebase nếu lượng dùng tăng.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A — Giữ đủ cả 3 phương thức (Google + SMS OTP + Email):**
    - *Hệ quả:* Tiện cho người dùng VN quen SĐT, nhưng phải khai `Phone number` + đối chiếu kỹ bảng Data Safety của Google reCAPTCHA trước khi nộp, và chịu giới hạn hạn mức SMS miễn phí của Firebase.
  - `[ ]` **Lựa chọn B — Tắt/ẩn tab SMS OTP trên bản phát hành Store (chỉ giữ Khách + Google + Email):**
    - *Hệ quả:* Bỏ sạch `Phone number` và `RecaptchaVerifier` khỏi hồ sơ Store, giữ nguyên 0 đồng (`D-14`) lâu dài, giảm rủi ro từ chối với Families Policy.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** (ưu tiên đơn giản, 0 rủi ro hạn mức SMS & 0 vướng reCAPTCHA khi nộp Store).

---

### `Q4` — Cách xử lý Apple Guideline 4.8 (*Sign in with Apple*) *(chỉ áp dụng nếu chọn `PA-2` nộp iOS)*
- **Vấn đề:** Apple **từ chối cứng** mọi app iOS có đăng nhập Google Sign-In mà không có nút **Sign in with Apple** ngang hàng.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A — Tích hợp thêm Sign in with Apple (`OAuthProvider('apple.com')`):**
    - *Hệ quả:* Giữ được cả Google Sign-In lẫn Apple Sign-In cho người dùng iPhone; tốn thêm công sức cấu hình Apple Services ID + native plugin Capacitor.
  - `[ ]` **Lựa chọn B — Ẩn nút Google Sign-In trong vỏ iOS (chỉ giữ Chế độ Khách + Email):**
    - *Hệ quả:* Không kích hoạt Guideline 4.8, nộp iOS nhanh và gọn nhất; người dùng iOS đăng nhập bằng Email thay vì 1 chạm Google.
- **Đề xuất của Tab N:** Nếu nộp iOS đợt đầu, chọn **Lựa chọn B** cho nhanh; nâng lên **Lựa chọn A** ở bản cập nhật kế tiếp khi đã có lượng người dùng iOS ổn định.

---

### `Q5` — Hoàn thiện thông tin pháp lý thật, tài khoản vận hành & 5 mục ngoài code
- **Vấn đề:** Không thể bấm nộp Store khi còn các ô `[CẦN USER ĐIỀN]` và 5 mục ngoài repo ([HO-SO-STORE.md](HO-SO-STORE.md), [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md), [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md), [CHECKLIST-PHAT-HANH.md](CHECKLIST-PHAT-HANH.md)).
- **Danh sách hành động User cần chốt (tổng ~15 phút, \$0):**
  1. Điền tên chủ thể pháp lý + ngày hiệu lực vào `public/privacy/index.html` và `HO-SO-STORE.md`.
  2. Xác nhận hộp thư `privacy@yubao.online` (`src/services/privacyConsent.ts:18`) nhận/gửi được email thật (hoặc cung cấp email thật thay thế).
  3. Mở **Firebase Console** kiểm tra và ghi lại: (a) vùng máy chủ Firestore (`asia-southeast1` / `us-central1`…), (b) giới hạn HTTP Referrer cho Firebase Web API key (`yubao.online/*`, `yubao-lang-mirror.pages.dev/*`), (c) tạo 1 tài khoản email demo không bật 2FA cho kiểm duyệt viên.
  4. Mở **`inet.vn`** kiểm tra bật **Auto-Renew** cho tên miền `yubao.online` (hạn `30/11/2027`).
  5. Quyết định có gắn 2 secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` vào GitHub Repo Secrets để CI tự động đồng bộ gương `yubao-lang-mirror.pages.dev` mỗi lần deploy (thay vì đẩy tay bằng Wrangler).
- **Đề xuất của Tab N:** Hoàn tất đủ 5 mục trên (đặc biệt nên gắn 2 secret Cloudflare vào GitHub Secrets để gương luôn khớp `HEAD` tự động 100%).

---

### `Q6` — Nghĩa vụ lập hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài theo Nghị định 13/2023/NĐ-CP (Cục A05)
- **Vấn đề:** Khi người dùng tại Việt Nam đăng nhập đồng bộ qua Google Firebase (hạ tầng ngoài Việt Nam), Điều 24–25 Nghị định 13/2023/NĐ-CP yêu cầu lập & lưu/gửi Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (DPIA) và Hồ sơ chuyển dữ liệu ra nước ngoài trong vòng 60 ngày kể từ ngày tiến hành xử lý.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A:** Giai đoạn thử nghiệm kín chỉ dùng Chế độ Khách (0 dữ liệu rời máy) trong lúc chuẩn bị hồ sơ hành chính.
  - `[ ]` **Lựa chọn B:** Công bố rộng rãi có đồng bộ Firebase đồng thời lập & nộp bộ hồ sơ DPIA/chuyển dữ liệu ra nước ngoài đúng hạn 60 ngày (dùng nền kỹ thuật từ `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** khi ra mắt công khai có bật tài khoản Firebase (tư vấn thêm luật sư CNTT nếu quy mô người dùng tăng nhanh).

---

## PHẦN 2 — 4 QUYẾT ĐỊNH CỦA GAIA (ĐIỀU PHỐI & SỔ CÁI `BANG-TRANG-THAI.md`)

### `Q7` — Xử lý dứt điểm cụm 3 mã vướng nhau: `YL-011` · `DT2-061` · `DT2-062` (xung đột test `DT2-071`)
- **Vấn đề:** `ageBandPolicy.ts:69,89,109,129` đã đặt `disableHeartsPenalty: true` cho cả 4/4 nhóm tuổi → `DT2-061` và `DT2-062` đều là **dead code 100% ở runtime**. Tab A đã dựng `learningPenaltyPolicy.ts` (`da20a8bc`), nhưng tạm giữ `buyHeartRefillWithGems` (`srsEngine.ts:504`) & `buyStreakFreezeWithGems` (`:471`) vì 2 test kinh tế đã đóng của `DT2-071` (`wave2Cluster2Economy.test.ts:295, 311`). *(Chi tiết tại [HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md).)*
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A (`PA-1` — Triệt để theo `BAO-CAO-TONG-HOP` #4):** Lật `DT2-061` & `DT2-062` sang **`ĐÃ RÚT` (gộp vào `YL-011`)**; giao Tab A gỡ `buyHeartRefillWithGems` & đổi Streak Freeze thành miễn phí tự cấp 1 lượt/tuần + cập nhật 2 test `DT2-071`; giao Tab B xoá dead UI Tim (`DuoLessonScreen.ts:2164-2174`, `LangLessonScreen.ts:1325-1355`) & nút bán Freeze (`AppShell.ts:501-502`).
  - `[ ]` **Lựa chọn B (`PA-2` — Gọn < 1 giờ):** Lật `DT2-061` & `DT2-062` sang **`ĐÃ RÚT`**; gỡ sạch dead code/hàm Tim, nhưng chấp nhận giữ đổi Streak Freeze bằng Ngọc kiếm miễn phí trong app (0 IAP) cho `12+`/`adult` (ẩn với trẻ `4-6`/`7-11`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn A (`PA-1`)** để nhất quán 100% nguyên tắc không trừng phạt.

---

### `Q8` — Dọn 11 mã đã phủ hoàn toàn hoặc trùng/ô dù trên `BANG-TRANG-THAI.md`
- **Vấn đề:** Trong 27 mã còn đang `CHƯA LÀM`, có **11 mã không cần viết thêm 1 dòng code mới** vì đã bị phủ 100% hoặc trùng 1–1 với mã khác (`YL-097` [4/4 cụm con `DT2-024/037/038/041` đã `CHỜ`], `YL-108`, `YL-129`, `YL-138`, `DT2-020` [trùng `YL-111`], `DT2-061`, `DT2-062`, `YL-019` [trùng `DT2-036/043`], `YL-101`, `YL-103` [trùng `YL-152`], `YL-104`).
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A:** Đóng gộp / lật `ĐÃ RÚT` toàn bộ 11 mã ngay khi duyệt xong các mã gốc tương ứng.
    - *Hệ quả:* Bảng sạch rõ ràng, tránh đếm đôi hay giao nhầm việc trùng lặp giữa các Tab.
  - `[ ]` **Lựa chọn B:** Giữ nguyên `CHƯA LÀM` làm mã tổng hợp cho tới khi toàn bộ mã con đóng hết.
    - *Hệ quả:* Khó nhìn tiến độ thật trên bảng trạng thái.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (ghi rõ mã thay thế vào cột ghi chú khi đóng/rút để giữ nguyên khả năng truy vết kiểm toán).

---

### `Q9` — Chốt đề xuất `HOÃN V2` cho 5 mã bị khoá bởi luật kiểm toán (`YL-031`, `YL-032`, `DT2-012`, `YL-144`, `YL-147`)
- **Vấn đề:** Tab A (`9352b156`) đã khoá cứng cờ `ENABLE_AUTO_F0_TONE_GRADING = false` (`src/config/featureFlags.ts` cho `YL-144`/`D-08`), `allowLiveAiConversation = false` (`ageBandPolicy.ts` cho `DT2-012`), và đề xuất chuyển `YL-144`, `YL-147`, `DT2-012` sang `HOÃN V2` (cùng với `YL-031`/`D-09` và `YL-032`/`D-10`).
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A:** Chốt lật 5 mã này sang **`ĐÃ RÚT (HOÃN V2)`** kèm điều kiện mở lại rõ ràng (`D-08` ≥ 300 bản thu người Việt chấm tay cho `YL-144`/`YL-147`; ngân sách bật AI live cho `DT2-012`; mở rộng kho khảo thí V2 cho `YL-031`/`YL-032`).
    - *Hệ quả:* Phạm vi V1 thu gọn cực sạch về đúng **11 mã nội dung Tab C** + hàng chờ bàn giao chéo ngắn!
  - `[ ]` **Lựa chọn B:** Giữ nguyên `CHƯA LÀM` trên bảng V1.
    - *Hệ quả:* V1 không bao giờ về `0 CHƯA LÀM` dù đã đạt 100% tiêu chuẩn ra mắt.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (tách rạch ròi V1 ra mắt 0 đồng và V2 sau khi có dữ liệu người dùng thật).

---

### `Q10` — Ranh giới chặn phát hành đối với 4 bàn giao chéo đang mở (`YL-048`, `YL-156`, `YL-146`, `YL-042`)
- **Vấn đề:** Trong [DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md) Đợt 6 còn 4 mảnh bàn giao ngắn ở các mã đã lật `CHỜ NGHIỆM THU`:
  1. `YL-048` → Tab K chưa nâng `SW_AUDIO_CACHE_NAME` `v3 → v4` (`releaseVersion.ts:11`, `sw.js:3`).
  2. `YL-156` → `scheduleAutoCloudSync()` có `0` điểm gọi trong `srsEngine.ts`/`src/screens/*.ts` và `LangShell.ts` thiếu `CloudSyncIndicator`.
  3. `YL-146` → Tab A đã thêm `anonymousContentTelemetryOptIn` vào `db.ts:128` (`9352b156`), còn thiếu đưa vào `MERGEABLE_SETTINGS_FIELDS`/`securityGuard.ts` + nhúng `weaknessProfile`/`monthlyRollups` vào `backup_v3`.
  4. `YL-042` → Tab C còn 4 dòng dữ liệu `A1–B2`/`N5–N3` không render UI ở `englishCourse.ts:1349,1430` & `japaneseCourse.ts:1314,1396`.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **Lựa chọn A (Khuyến nghị):** **Chặn đóng trước ra mắt** đối với (1) `YL-048 v4` (Tab K) và (2) `YL-156` nối `scheduleAutoCloudSync` + `LangShell` (Tab A+B) vì ảnh hưởng trực tiếp người dùng ngày đầu; cho phép giải quyết (3) `YL-146` & (4) `YL-042` C song song không chặn deploy Web/PWA.
  - `[ ]` **Lựa chọn B:** Chặn cả 4 mảnh rồi mới mở đợt deploy đóng băng.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (cả (1) và (2) đều chỉ tốn ~30 phút sửa mà loại bỏ triệt để nguy cơ kẹt audio cũ & rớt đồng bộ Safari ngày ra mắt).
