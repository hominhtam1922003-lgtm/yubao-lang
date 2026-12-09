# CHECKLIST NGHIỆM THU TRÊN ĐIỆN THOẠI THẬT (UAT) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Cập nhật lần cuối:** `2026-12-09` (bản mở rộng theo toàn bộ tính năng mới nhất: Đề thi thử `YL-100`, Chính sách 0 phạt `YL-011`, Vòng nghe 4 bước + Shadowing + Luyện nghe EN/JA `YL-035`/`YL-154`, Thanh điệu + F0 `YL-142`/`YL-143`, Bot lỗi GĐ1–2 `YL-145`/`YL-146`, Chỉ báo đồng bộ 4 trạng thái `YL-156`, Font CJK nhúng `YL-111`, Âm thanh mới `DT2-016`/`YL-073`).
- **Mục đích:** Danh sách kiểm thử thực tế trên **iPhone thật** và **điện thoại Android thật** trước khi chốt bản công bố rộng rãi hoặc nộp Store. Mọi mục được sắp theo mức độ ưu tiên (`P0` → `P1` → `P2`), ghi rõ **Thao tác từng bước** và **Kết quả mong đợi**.
- **Phân tách với kiểm thử tự động:** Các cổng máy (`vitest`, `qa:audio`, `qa:regression`, `qa:fonts`) đã phủ logic và cấu trúc trên máy chủ. Checklist này tập trung vào **19 kịch bản bắt buộc phải kiểm bằng tay trên điện thoại thật** (thu âm/phát tiếng iOS Safari, khoá màn hình khi đang phát, cảm ứng viết nét, Zalo/Messenger WebView, chế độ Ẩn danh & PWA iOS, hiển thị thực tế màn nhỏ).
- **Thời lượng ước tính:** ~35–45 phút (có thể chia 2 buổi: **P0** trước ~20 phút, **P1 + P2** sau ~20 phút).

---

## 0. Chuẩn bị trước khi kiểm thử (5 phút)

- [ ] **Điều kiện tiên quyết về bản live:** Đảm bảo đã bấm **Push origin** và đợi quy trình deploy GitHub Actions chạy xanh để `https://yubao.online` khớp `HEAD` mới nhất *(lưu ý: nếu `yubao.online` vẫn đang ở bản cũ `374328e`, hãy mở `#/status` kiểm tra commit SHA trước khi test; có thể test xem trước trên bản gương `https://yubao-lang-mirror.pages.dev` sau khi đồng bộ gương)*.
- [ ] **Thiết bị 1:** 1 máy **iPhone thật** (iOS 16–18) có Safari, Zalo/Messenger (test In-App WebView), gạt công tắc chuông sang chế độ có tiếng.
- [ ] **Thiết bị 2:** 1 máy **Android thật** có Chrome (khuyến nghị thêm 1 máy màn nhỏ ~360 px nếu có).
- [ ] **Tài khoản thử nghiệm:** 1 tài khoản email test riêng (dùng test đồng bộ 2 máy và xoá vĩnh viễn tài khoản mà không đụng tài khoản chính).

---

## NHÓM P0 — CHẶN PHÁT HÀNH (9 mục · FAIL bất kỳ mục nào = KHÔNG chốt bản)

### `UAT-01` — Vào Bài 1 chế độ Khách < 60 giây, không ép đăng nhập
- **Thiết bị:** iPhone Safari + Android Chrome *(mở tab mới chưa từng đăng nhập)*.
- **Thao tác:**
  1. Mở `https://yubao.online`.
  2. Chọn nhóm tuổi **`Người lớn`**, chọn **`Tiếng Trung`**, bấm **`Vào Bài 1 ngay`**.
  3. Làm trọn vẹn Bài 1 đến màn tổng kết.
- **Kết quả mong đợi:**
  - Không có bất kỳ pop-up bắt tạo tài khoản/đăng nhập nào cản trước Bài 1.
  - Hoàn thành Bài 1 mượt dưới 60 giây, nhận XP và thấy tiến độ tăng trên Lộ trình (`#/path`).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-02` — Chính sách 0 phạt & 0 khóa bài vì sai (`YL-011`)
- **Thiết bị:** iPhone Safari hoặc Android Chrome.
- **Thao tác:**
  1. Mở 1 bài học **Tiếng Trung**, cố tình chọn đáp án **SAI 6 câu liên tiếp**.
  2. Quan sát góc thanh trạng thái (có bị trừ Tim hay bật hộp thoại chặn bài không) và hoàn thành tiếp bài học.
  3. Đổi sang **Tiếng Anh** và **Tiếng Nhật**, lặp lại việc chọn sai 6 câu liên tiếp.
  4. Kiểm tra nút luyện ôn trên thanh điều hướng / cột phụ (`AppShell`).
- **Kết quả mong đợi:**
  - Cả 3 ngôn ngữ ZH/EN/JA (và mọi nhóm tuổi): **0 lần trừ Tim**, **0 màn `"Hết Tim rồi!"`** chặn giữa bài; sai chỉ hiển thị giải thích dịu nhẹ và cho làm tiếp bình thường.
  - Trên thanh điều hướng chỉ hiển thị nút **`Ôn củng cố miễn phí`** (không còn nhãn cũ *"Ôn 5 câu hồi Tim"*).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-03` — Bảo vệ trẻ em (`4–6` & `7–11`), Cổng phụ huynh trước Đăng nhập (`YL-140`), Web Speech & Telemetry khoá cứng (`YL-146`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Đổi sang hồ sơ **`7–11 tuổi`** (trong Onboarding hoặc `#/profile`).
  2. Kiểm tra Lộ trình và thanh điều hướng: tìm mục Bảng xếp hạng và chủ đề công sở/hẹn hò.
  3. Bấm **`Đăng nhập / Tạo tài khoản`** trên đầu trang hoặc trong `#/profile`.
  4. Mở `#/for-parents` và `#/profile`: kiểm tra trạng thái công tắc **Web Speech** và công tắc **Chia sẻ thống kê lỗi ẩn danh**.
  5. Chuyển sang **`4–6 tuổi`** rồi mở Bài 1.
- **Kết quả mong đợi:**
  - Không thấy Bảng xếp hạng đối thủ ảo, không thấy chủ đề công sở/hẹn hò.
  - Bấm `Đăng nhập / Tạo tài khoản` khi đang ở hồ sơ `7–11` **phải hiện Cổng phụ huynh (phép toán người lớn) trước**, tuyệt đối KHÔNG mở thẳng cửa sổ Google/Email/SMS.
  - Vượt Cổng phụ huynh vào `AuthModal`: hiện khung lưu ý *"Dành cho phụ huynh"* và có ô tick đồng ý của phụ huynh mặc định **CHƯA tick**.
  - Công tắc Web Speech mặc định **TẮT**; công tắc chia sẻ lỗi ẩn danh (`YL-146`) **TẮT và bị khoá cứng** (không cho bật ở hồ sơ trẻ `4–6` / `7–11` / `12+`).
  - Ở nhóm `4–6`, Bài 1 chỉ dùng nghe & chạm thẻ lớn, không bắt gõ bàn phím hay viết nét.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-04` — Chính sách riêng tư công khai (`/privacy` & `#/privacy`) & Checkbox đồng ý KHÔNG tick sẵn (`YL-141`)
- **Thiết bị:** iPhone Safari + Android Chrome *(tab ẩn danh / khách mới)*.
- **Thao tác:**
  1. Mở thẳng `https://yubao.online/privacy` (không có `#`) trên trình duyệt mới hoàn toàn.
  2. Mở tiếp `https://yubao.online/#/privacy` khi chưa qua Onboarding.
  3. Mở hộp thoại Đăng nhập (`AuthModal`), chuyển lần lượt qua cả 3 tab **`Google`**, **`Số ĐT (SMS)`**, **`Email`**.
  4. Không tick ô đồng ý, thử bấm các nút đăng nhập. Sau đó tick ô đồng ý và thử lại.
- **Kết quả mong đợi:**
  - Cả `/privacy` lẫn `#/privacy` đều mở thẳng, đọc dễ chịu trên màn hình điện thoại, **0 chuyển hướng về Onboarding**, hiển thị đủ 6 mục NĐ 13 + mục 7 COPPA song ngữ *(kiểm tra không còn chuỗi giữ chỗ `[CẦN USER ĐIỀN]` trước khi nộp Store)*.
  - Ô checkbox đồng ý ở cả 3 tab **mặc định CHƯA tick**; khi chưa tick, nút đăng nhập bị vô hiệu hoá (`disabled`) và không bật cửa sổ Google/Firebase.
  - Sau khi tick, nút mở khoá hoạt động bình thường.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-05` — Đăng xuất an toàn (`YL-090`) & Xoá vĩnh viễn tài khoản 2 bước (`YL-096`)
- **Thiết bị:** iPhone hoặc Android *(dùng tài khoản email TEST riêng)*.
- **Thao tác:**
  1. Đăng nhập tài khoản email test, học xong 1 bài để có dữ liệu đồng bộ.
  2. Bấm **`Đăng xuất`** → quan sát hộp thoại xác nhận đồng bộ trước khi thoát (`SignOutConfirmModal`). Xác nhận đăng xuất rồi đăng nhập lại.
  3. Vào `#/profile` hoặc `#/for-parents` → bấm **`Xoá vĩnh viễn tài khoản`** → đi qua các bước xác nhận (Cổng phụ huynh nếu hồ sơ trẻ, gợi ý tải JSON, nhập từ khoá xác nhận `XOA`).
  4. Thử đăng nhập lại bằng đúng email/mật khẩu test đó.
- **Kết quả mong đợi:**
  - Đăng xuất không làm mất bài vừa học khi đăng nhập lại.
  - Xoá tài khoản xoá sạch cả dữ liệu trên máy lẫn trên Firebase Auth; đăng nhập lại báo tài khoản không tồn tại, 0 dữ liệu cũ sót lại.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-06` — Âm thanh MP3, Chống chặn Autoplay, Gián đoạn cuộc gọi (`YL-064`) & Kiểm mẫu âm mới sinh lại (`YL-046`, `YL-048`, `YL-073`, `DT2-016`)
- **Thiết bị:** **Bắt buộc test trên iPhone thật** (công tắc chuông bật có tiếng, và thử thêm khi gạt im lặng).
- **Thao tác:**
  1. Nghe mẫu các mục Tiếng Trung đã sửa/sinh lại: **`好 (hǎo)`** (Bài 1), **`儿 (ér)`**, **`女士 (nǚshì)`**, **`脏 (zāng)`** và câu có tên nhân vật `"Yubao"`.
  2. Mở `#/radio` phát liên tục 3–4 câu thoại; giữa chừng bấm **khoá màn hình iPhone** hoặc chuyển sang app khác rồi quay lại Safari.
  3. Nghe 1 bài Tiếng Anh (thử cả đổi giọng Anh-Mỹ / Anh-Anh trong `#/profile`) và 1 bài Tiếng Nhật ở tốc độ `1,0×` và `0,75×`.
- **Kết quả mong đợi:**
  - Tiếng phát vang rõ trên iPhone, không bị câm khi mạng hơi chậm; `好` có thanh 3 trầm rõ (không nghe như thanh 2 `háo`), `儿` rõ âm `ér`, `女士` rõ `nǚshì`, `脏` đọc đúng `zāng`, tên nhân vật không còn đọc chệch âm Hán lạ.
  - Sau khi khoá màn hình quay lại, Radio nhận biết đã tạm dừng và hiện nút **`Tiếp tục phát`** bấm chạy ngay (không kẹt trạng thái `Đang phát` giả).
  - Nếu trình duyệt chặn tự phát, hiện thông báo nhắc chạm nút Nghe rõ ràng (không tự rơi sang giọng máy đọc sai).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-07` — Thu âm Micro, Nghe lại giọng mình, Biểu đồ thanh điệu F0 (`YL-142`, `YL-143`) & Từ chối quyền Micro trên iPhone thật (`YL-012`, `YL-054`, `YL-071`, `YL-135`)
- **Thiết bị:** **Bắt buộc test trên iPhone thật (Safari + PWA)** và Android Chrome.
- **Thao tác:**
  1. Vào bài học có thẻ luyện nói, bấm **`Ghi âm`** và chọn **Cho phép Micro**. Đọc to 1 câu ngắn, quan sát thanh mức âm lượng (`level meter`), bấm dừng rồi bấm **`Nghe lại giọng mình`**.
  2. Mở phần **Bóc tách thanh điệu theo câu** (Tiếng Trung) + **Pinyin Lab**: bấm nghe câu chậm `0,75×`, xem 4 quy tắc biến điệu (có quy tắc 4 nửa thanh 3 `21`), rồi bấm thu âm trên khung **Đường cong thanh điệu (F0)** để so đường giọng mình chồng lên đường mẫu.
  3. Vào Cài đặt điện thoại **từ chối quyền Micro** cho trình duyệt → quay lại bấm `Ghi âm`.
  4. Thử bấm **`Bỏ qua / Tạm ẩn bài nói 1 giờ`**.
- **Kết quả mong đợi:**
  - Trên iPhone thật: thanh mức âm thanh nhúc nhích theo giọng thật, nút **`Nghe lại giọng mình`** phát lại rõ tiếng (không im lặng 0 giây).
  - Ở khung thanh điệu F0: phát `0,75×` giữ nguyên cao độ không bị méo giọng trầm (`preservesPitch`), sau khi thu hiện đường cong F0 giọng mình chồng lên mẫu chuẩn, **tuyệt đối KHÔNG hiện điểm số giả kiểu `85%`** *(chỉ so sánh trực quan, dữ liệu âm chỉ giữ tạm trên RAM theo `D-13`)*.
  - Khi từ chối quyền Micro: app hiện hướng dẫn mở lại quyền đúng theo iOS/Android (`YL-054`), không treo trang.
  - Nút bỏ qua bài nói hoạt động tức thì, 0 trừ điểm hay kẹt bài.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-08` — Tắt ngang app / Rớt mạng giữa buổi học, Khôi phục nháp (`YL-078`) & Thông báo lỗi thân thiện (`DT2-009`)
- **Thiết bị:** iPhone Safari + Android Chrome.
- **Thao tác:**
  1. Vào Bài 1 hoặc Đề thi thử (`#/mock-test`), làm đến câu thứ 5 rồi **vuốt đóng hẳn tab/trình duyệt** (hoặc bật Chế độ máy bay).
  2. Mở lại `https://yubao.online` và vào đúng bài/đề thi đó.
  3. Khi đang bật Chế độ máy bay, thử bấm đồng bộ thủ công trong `#/profile` để quan sát thông báo lỗi mạng.
  4. Tắt Chế độ máy bay để kiểm tra tự đồng bộ lại.
- **Kết quả mong đợi:**
  - Xuất hiện thanh **`Tiếp tục phiên đang làm dở`** giữ đúng số câu đã làm (và đúng thời gian còn lại nếu là bài thi thử).
  - Thông báo khi mất mạng dùng lời lẽ nhẹ nhàng, hướng dẫn cụ thể, không hiển thị mã lỗi kỹ thuật hay câu chữ đổ lỗi cho người dùng (`DT2-009`).
  - Khi có mạng lại, tiến độ tự đồng bộ mượt, không mất bài vừa làm.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-09` — Chế độ Ẩn danh Safari (`YL-084`), Gợi ý lưu tiến độ sau Bài 1 (`YL-039`, `YL-156`) & Cài PWA (`YL-053`)
- **Thiết bị:** **Bắt buộc test trên iPhone thật**.
- **Thao tác:**
  1. Mở `https://yubao.online` bằng **tab Ẩn danh (Private Browsing) của Safari**. Quan sát banner đầu trang.
  2. Mở lại trên Safari thường (khách mới), học xong Bài 1 → quan sát thẻ gợi ý bảo vệ tiến độ Safari ITP (7 ngày) sau Bài 1.
  3. Bấm **Chia sẻ → Thêm vào Màn hình chính (Add to Home Screen)**, mở biểu tượng Yubao Lang từ màn hình chính iPhone.
- **Kết quả mong đợi:**
  - Tab Ẩn danh hiện cảnh báo trung thực rằng tiến độ chỉ lưu tạm trong phiên (không im lặng khiến người dùng tưởng đã lưu bền).
  - Sau Bài 1 trên Safari thường, hiện thẻ nhắc mềm bảo vệ tiến độ (tạo tài khoản hoặc tải JSON) — không chặn việc học tiếp.
  - Mở từ biểu tượng PWA trên màn hình chính iPhone: giao diện toàn màn hình sạch, có lưu ý tách kho lưu trữ PWA mới (nếu mở lần đầu) kèm hướng dẫn khôi phục JSON/đăng nhập (`YL-053`).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

---

## NHÓM P1 — QUAN TRỌNG (7 mục · Lỗi phải xử lý trước khi nộp Store)

### `UAT-10` — Mở link bên trong Zalo / Facebook Messenger In-App WebView (`YL-052`)
- **Thiết bị:** iPhone & Android *(gửi link `https://yubao.online` vào tin nhắn Zalo / Messenger cho chính mình rồi bấm mở trực tiếp)*.
- **Thao tác:** Mở link ngay trong Zalo/Messenger, thử bấm đăng nhập Google.
- **Kết quả mong đợi:** Hiện ngay banner rõ ràng hướng dẫn **"Mở bằng Safari / Chrome"** (có nút sao chép đường dẫn) vì In-App WebView chặn Google OAuth và dễ mất dữ liệu cục bộ.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-11` — Vòng nghe 4 bước, 28 bài Chép chính tả (`YL-035`), Nghe Mở Rộng ≥ 95%, Shadowing & Drill nghe đặc thù EN/JA (`YL-154`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Vào `#/radio` và `#/stories` (kiểm cả ZH, EN, JA): quan sát huy hiệu độ phủ từ vựng và thứ tự bài.
  2. Mở 1 bài Radio có bài chép chính tả (`dictation`): thử bấm mở bản chép lời ngay khi chưa nghe; nghe xong Bước 1 → nhập đáp án Bước 2 *(cố tình sai 1 chữ; thử thêm trên hồ sơ `7–11` để kiểm chế độ chạm thẻ)* → xem màu đối chiếu Bước 3 → thử bấm Hoàn thành trước và sau khi nghe lại `1,0×` Bước 4.
  3. Vào `#/lab` ở ngôn ngữ **Tiếng Anh** và **Tiếng Nhật**: mở bài luyện nghe đặc thù L1 (*phân biệt âm cuối/trọng âm EN*; *"Độ dài là nghĩa" trường âm `ー` & âm ngắt `っ` JA*) và thử thu âm so sánh dạng sóng **Shadowing (`ShadowingWaveformOverlay`)**.
  4. Mở `#/profile`, kiểm tra khối **`Kiểm tra trí nhớ 14 ngày`** (nếu có chủ đề đến hạn sau ≥ 14 ngày, bấm mở chạy thử).
- **Kết quả mong đợi:**
  - Bài đạt `≥ 95%` từ đã học có huy hiệu xanh và nằm trên đầu; bài `< 85%` hiện nhắc học Chủ đề trước.
  - Ở Bước 1–2 **không lộ bản chép lời**; Bước 3 tô rõ đúng (xanh) / sai (đỏ) / thiếu (vàng); nút Hoàn thành chỉ mở sau khi nghe lại `1,0×` ở Bước 4; nhóm `4–11` dùng chạm thẻ ghép câu thay vì bắt gõ bàn phím.
  - Lab EN & JA mở mượt, nghe rõ cặp đối chiếu, dạng sóng Shadowing hiển thị rõ sóng mẫu + sóng giọng mình mà không chấm điểm giả.
  - Khối *Kiểm tra trí nhớ 14 ngày* trong `#/profile` hiển thị trung thực trạng thái (chưa có đợt đến hạn hoặc mở runner chạy bài kiểm tra nếu đến hạn).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-12` — Tự tạo câu (`YL-153`), Tổng kết điểm yếu sau buổi học (`YL-145`) & Công tắc Telemetry ẩn danh (`YL-146`)
- **Thiết bị:** iPhone hoặc Android *(hồ sơ Người lớn)*.
- **Thao tác:**
  1. Học 1 bài chính Tiếng Trung, cố tình làm sai cùng 1 nhóm lỗi vài lần rồi hoàn thành bài đến màn tổng kết.
  2. Trên màn tổng kết, kiểm tra khối **Điểm yếu nổi bật sau buổi học** (`SessionDiagnosticSummary`) — nếu đủ ngưỡng (≥ 3 lần sai cùng mã qua ≥ 2 buổi), bấm nút luyện nhanh đúng điểm yếu đó.
  3. Trong thẻ **Tự tạo câu (`FreeProductionCard`)**: (a) thử chép nguyên văn câu ví dụ mẫu rồi bấm `Chấm câu tự tạo`; (b) nhập câu quá ngắn (2 chữ) → bấm chấm; (c) tự viết 1 câu mới hợp lệ chứa từ đích → bấm chấm → bấm `Hoàn thành ngữ pháp`.
  4. Mở `#/profile`, kiểm tra công tắc **Chia sẻ thống kê lỗi ẩn danh** ở hồ sơ Người lớn: xác nhận mặc định đang **TẮT**, thử bật lên rồi tắt lại.
- **Kết quả mong đợi:**
  - Khối tổng kết sau buổi học hiển thị tối đa **3 điểm yếu** (không dội bom lỗi, không tính lỗi khi gặp từ chưa dạy); nút 1 chạm dẫn thẳng vào bài luyện đúng lỗi.
  - Thẻ Tự tạo câu từ chối câu chép mẫu (*gần giống câu mẫu*), nhắc viết thêm khi quá ngắn, và mở khoá nút `Hoàn thành ngữ pháp` khi câu hợp lệ.
  - Công tắc chia sẻ thống kê lỗi ẩn danh mặc định **TẮT** (`opt-in` rõ ràng theo `D-02`), bật/tắt tức thì và lưu đúng sau khi tải lại trang.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-13` — Đề thi thử nội bộ 16 câu 4×4 (`YL-100`) & Hồ sơ Tiến độ 3 Lớp (`YL-042`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Mở `#/profile` cho cả 3 ngôn ngữ ZH, EN, JA.
  2. Mở `#/mock-test`, chọn **Chặng 1**, bấm bắt đầu làm đủ **16 câu** (Nghe · Đọc · Từ vựng · Ngữ pháp) rồi bấm **`Nộp bài chấm điểm`**.
  3. Trên màn kết quả: kiểm tra tuyên bố nội bộ, thống kê 4 kỹ năng, nút gợi ý ôn kỹ năng yếu nhất (nếu có kỹ năng `< 75%`), và bấm **`Xem lại đáp án`**.
- **Kết quả mong đợi:**
  - Hồ sơ tách bạch 3 lớp (*Đã học qua · Đã kiểm chứng · Làm được gì*).
  - **0 chữ `"Đạt Chứng nhận HSK/CEFR/JLPT"`** hay `"chuẩn Duolingo"`; màn đề thi và màn kết quả đều hiện rõ tuyên bố **bài kiểm tra nội bộ** (`16 câu / 8 phút`).
  - Nếu đề có câu ngoài vùng đã học, câu đó mang nhãn rõ ràng và màn kết quả tách riêng điểm trên vùng đã học (`taught_set`).
  - Có nút dẫn thẳng tới route luyện kỹ năng yếu nhất khi `< 75%`; bấm **`Xem lại đáp án`** mở đủ 16 câu ghi rõ lựa chọn của mình và đáp án đúng.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-14` — Chỉ báo đồng bộ 4 trạng thái (`YL-156`), Đồng bộ 2 máy (`DT2-057`) & Xuất/Nhập tệp sao lưu JSON (`DT2-078`)
- **Thiết bị:** iPhone + Android *(cùng 1 tài khoản email test)*.
- **Thao tác:**
  1. Khi chưa đăng nhập, quan sát nhãn trạng thái lưu trữ ở thanh công cụ (`AppShell`) và `#/profile`.
  2. Đăng nhập tài khoản test trên Máy 1, bật Chế độ máy bay, làm 1 bài → quan sát chỉ báo chuyển sang trạng thái chờ có mạng (`pending-offline`).
  3. Tắt Chế độ máy bay → đợi tự đồng bộ hoặc bấm nút **`Đồng bộ ngay`** → quan sát chuyển sang `Đã đồng bộ`.
  4. Mở Máy 2 đăng nhập cùng tài khoản → đối chiếu XP, bài đã hoàn thành và số thẻ ôn FSRS.
  5. Trong `#/profile`, bấm **`Tải file sao lưu JSON`**, rồi thử nhập lại chính file JSON đó.
- **Kết quả mong đợi:**
  - Chỉ báo đồng bộ phản ánh trung thực 4 trạng thái (`Chỉ lưu trên máy` / `Chờ có mạng` / `Đang đồng bộ` / `Đã đồng bộ`).
  - Tiến độ trên Máy 2 khớp Máy 1 (không bị nhân đôi hay tụt XP/Ngọc).
  - Xuất và nhập JSON thành công trọn vẹn, không treo hay mất dữ liệu.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-15` — Viết nét Hán tự bằng ngón tay, 44 âm IPA (EN) & Kana/Kanji/Furigana (JA)
- **Thiết bị:** iPhone + Android.
- **Thao tác:**
  1. Vào bài luyện viết chữ Hán (vd `好` / `学`), dùng ngón tay vẽ đúng nét và cố tình vẽ ngược nét.
  2. Chuyển sang Tiếng Anh mở bảng 44 âm IPA, chạm nghe 5 âm bất kỳ (kiểm thêm các từ đã sửa IPA như `sedentary` nếu mở trong từ điển/bài học).
  3. Chuyển sang Tiếng Nhật mở bảng Hiragana/Katakana và bật/tắt Furigana trong bài học.
- **Kết quả mong đợi:**
  - Ô viết nét nhận cảm ứng mượt, **không bị cuộn trang theo ngón tay khi đang viết**, vẽ sai báo nhẹ và gợi ý nét đúng.
  - 44 âm IPA và Kana phát âm đúng, bật/tắt Furigana phản hồi tức thì.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-16` — Hiển thị chữ Hán, Bộ thủ & Kanji Nhật với bộ font CJK nhúng (`YL-111`)
- **Thiết bị:** iPhone + Android *(đặc biệt kiểm trên máy Android không cài sẵn font CJK và khi bật Chế độ máy bay sau lần tải đầu)*.
- **Thao tác:** Mở Lab bộ thủ ZH (`#/lab`), từ điển ZH có chữ hiếm/phồn thể đối chiếu, và 1 bài Kanji JA khi có mạng rồi bật Chế độ máy bay tải lại từ PWA/cache.
- **Kết quả mong đợi:** 100% chữ Hán giản thể & Kanji Nhật hiển thị sắc nét bằng bộ font nhúng (4 file WOFF2 Noto Sans CJK SC/JP, tổng 463 KB), **0 ô vuông `□`**, không lẫn nét giữa chữ Trung và chữ Nhật.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

---

## NHÓM P2 — TRẢI NGHIỆM & HIỂN THỊ (3 mục)

### `UAT-17` — Màn hình nhỏ (`360–375 px`) & Chế độ Tối (Dark Mode)
- **Thao tác:** Bật Dark Mode trong `#/profile`, đi qua Lộ trình, Bài học, Đề thi thử (`#/mock-test`), Lab (`#/lab`), Ôn tập, Hồ sơ, `#/privacy`.
- **Kết quả mong đợi:** Không có nút hay bảng nào bị tràn ngang cắt chữ, chữ tương phản dễ đọc trên nền tối, không phải kéo cuộn ngang bất thường.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

### `UAT-18` — Trợ năng nghe kém (`YL-130`) & Giảm chuyển động (`YL-113`)
- **Thao tác:** Bật chế độ hỗ trợ người nghe kém trong cài đặt, mở lại bài Radio/Chép chính tả; bật Reduce Motion trên điện thoại rồi hoàn thành 1 bài.
- **Kết quả mong đợi:** Tự động mở sẵn phụ đề/bản chép lời không khoá bước nghe mù; hiệu ứng pháo giấy dịu/tắt khi bật Reduce Motion trên máy.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

### `UAT-19` — Quản lý đa hồ sơ con & In phiếu bài tập (`DT2-006`, `DT2-011`)
- **Thao tác:** Mở `#/parents` qua Cổng phụ huynh, tạo thử 2 hồ sơ con (`Bé A 4–6`, `Bé B 7–11`), chuyển qua lại giữa 2 hồ sơ và bấm xem thử phiếu bài tập in.
- **Kết quả mong đợi:** Tiến độ 2 bé tách biệt hoàn toàn, không lẫn XP hay nhóm tuổi; bản xem trước in gọn đẹp không vỡ trang.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

---

## Biên bản ký chốt UAT (User điền sau khi test)

- **Ngày test:** `____ / ____ / 2026` · **Bản live (SHA trong `#/status`):** `________________`
- **Máy iOS đã test:** `________________ (iOS ____)` · **Máy Android đã test:** `________________ (Android ____)`
- **Tổng kết:** P0: `___/9 PASS` · P1: `___/7 PASS` · P2: `___/3 PASS`
- **Quyết định:** `[ ] ĐẠT — Chốt phát hành Web/PWA` · `[ ] ĐẠT — Đủ điều kiện đóng gói Store` · `[ ] CHƯA ĐẠT — Trả lỗi sau:`
  1. `__________________________________________________________________`
  2. `__________________________________________________________________`
