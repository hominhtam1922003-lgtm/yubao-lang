# CHECKLIST NGHIỆM THU TRÊN ĐIỆN THOẠI THẬT (UAT) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Danh sách kiểm thử thực tế trên **iPhone thật** và **điện thoại Android thật** trước khi chốt bản công bố rộng rãi hoặc nộp Store. Mọi mục được sắp theo mức độ ưu tiên (`P0` → `P1` → `P2`), ghi rõ **Thao tác từng bước** và **Kết quả mong đợi**.
- **Thời lượng thực hiện ước tính:** ~30–40 phút (có thể chia làm 2 buổi: P0 trước 15 phút, P1+P2 sau 20 phút).

---

## 0. Chuẩn bị trước khi kiểm thử (5 phút)

- [ ] **Thiết bị 1:** 1 máy **iPhone thật** (iOS 16–18) có Safari, Zalo/Messenger (để test In-App WebView), bật chuông không im lặng.
- [ ] **Thiết bị 2:** 1 máy **Android thật** có Chrome (khuyến nghị thêm 1 máy màn nhỏ ~360 px nếu có).
- [ ] **URL kiểm thử:** `https://yubao.online` (mở `#/status` hoặc kiểm tra commit live khớp bản mới nhất đã deploy).
- [ ] **Tài khoản thử nghiệm:** 1 tài khoản email test riêng (dùng để test đồng bộ & xoá tài khoản mà không mất dữ liệu thật).

---

## NHÓM P0 — CHẶN PHÁT HÀNH (8 mục · FAIL bất kỳ mục nào = KHÔNG chốt bản)

### `UAT-01` — Vào Bài 1 chế độ Khách < 60 giây, không ép đăng nhập
- **Thiết bị:** iPhone Safari + Android Chrome *(mở tab mới chưa từng đăng nhập)*.
- **Thao tác:**
  1. Mở `https://yubao.online`.
  2. Chọn nhóm tuổi **`Người lớn`**, chọn **`Tiếng Trung`**, bấm **`Vào Bài 1 ngay`**.
  3. Làm trọn vẹn Bài 1 đến màn tổng kết.
- **Kết quả mong đợi:**
  - Không có bất kỳ pop-up bắt tạo tài khoản/đăng nhập nào cản trước Bài 1.
  - Hoàn thành Bài 1 mượt, nhận XP và thấy tiến độ tăng trên Lộ trình (`#/path`).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-02` — Bảo vệ trẻ em (`4–6` & `7–11`), Cổng phụ huynh trước Đăng nhập (`YL-140`) & Web Speech tắt mặc định
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Mở Onboarding (hoặc đổi nhóm tuổi ở `#/profile`), chọn nhóm **`7–11 tuổi`**.
  2. Kiểm tra Lộ trình và thanh điều hướng: tìm mục Bảng xếp hạng và các từ/chủ đề công sở, hẹn hò.
  3. Bấm nút **`Đăng nhập / Tạo tài khoản`** trên đầu trang hoặc trong `#/profile`.
  4. Mở `#/for-parents`: kiểm tra trạng thái công tắc Web Speech.
  5. Thử đổi sang nhóm **`4–6 tuổi`** rồi mở Bài 1.
- **Kết quả mong đợi:**
  - Không thấy Bảng xếp hạng đối thủ ảo, không thấy chủ đề người lớn/hẹn hò.
  - Bấm `Đăng nhập / Tạo tài khoản` khi đang ở hồ sơ `7–11` **phải hiện Cổng phụ huynh (phép toán người lớn) trước**, tuyệt đối KHÔNG mở thẳng bảng đăng nhập Google/Email/SMS.
  - Khi vượt Cổng phụ huynh vào `AuthModal`, hiện khung lưu ý *"Dành cho phụ huynh"* và có checkbox đồng ý phụ huynh chưa tick sẵn.
  - Công tắc Web Speech mặc định **TẮT**; ở nhóm `4–6` bài học là nghe & chạm thẻ lớn, không bắt gõ phím hay viết nét.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-03` — Chính sách riêng tư công khai (`/privacy` & `#/privacy`) & Checkbox đồng ý KHÔNG tick sẵn (`YL-141`)
- **Thiết bị:** iPhone Safari + Android Chrome *(tab ẩn danh / khách mới)*.
- **Thao tác:**
  1. Mở thẳng `https://yubao.online/privacy` (không có `#`) trên trình duyệt mới hoàn toàn.
  2. Mở tiếp `https://yubao.online/#/privacy` khi chưa xong Onboarding.
  3. Mở hộp thoại Đăng nhập (`AuthModal`), chuyển lần lượt qua cả 3 tab **`Google`**, **`Số ĐT (SMS)`**, **`Email`**.
  4. Không tick ô đồng ý, thử bấm các nút gửi đăng nhập. Sau đó tick ô đồng ý và thử lại.
- **Kết quả mong đợi:**
  - Cả `/privacy` lẫn `#/privacy` đều mở thẳng đọc tốt trên mobile, **0 chuyển hướng về Onboarding**, hiển thị đủ 6 mục NĐ 13 + mục 7 COPPA song ngữ, không còn chỗ giữ chỗ trống `[CẦN USER ĐIỀN]` (sau khi user điền).
  - Ô checkbox đồng ý ở cả 3 tab **mặc định CHƯA tick**; khi chưa tick, các nút đăng nhập bị vô hiệu hoá (`disabled`) và không mở cửa sổ Google/Firebase.
  - Sau khi tick, nút mở khoá hoạt động bình thường.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-04` — Đăng xuất an toàn (`YL-090`) & Xoá vĩnh viễn tài khoản 2 bước (`YL-096`)
- **Thiết bị:** iPhone hoặc Android *(dùng tài khoản email TEST)*.
- **Thao tác:**
  1. Đăng nhập tài khoản email test, học xong 1 bài để có dữ liệu đồng bộ.
  2. Bấm **`Đăng xuất`** → quan sát hộp thoại xác nhận đồng bộ trước khi thoát (`SignOutConfirmModal`). Xác nhận đăng xuất rồi đăng nhập lại.
  3. Vào `#/profile` hoặc `#/for-parents` → bấm **`Xoá vĩnh viễn tài khoản`** → đi qua các bước xác nhận (Cổng phụ huynh nếu hồ sơ trẻ, gợi ý tải JSON, nhập từ khoá xác nhận `XOA`).
  4. Thử đăng nhập lại bằng đúng email/mật khẩu test đó.
- **Kết quả mong đợi:**
  - Đăng xuất không làm mất bài vừa học khi đăng nhập lại.
  - Xoá tài khoản hoàn tất sạch cả dữ liệu trên máy lẫn trên Firebase Auth; thử đăng nhập lại báo tài khoản không tồn tại (0 dữ liệu cũ sót lại).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-05` — Âm thanh MP3, Chống chặn Autoplay, Gián đoạn cuộc gọi (`YL-064`) & Kiểm mẫu `YL-046`/`YL-048`
- **Thiết bị:** **Bắt buộc test trên iPhone thật** (công tắc rung gạt sang chế độ có tiếng và thử thêm chế độ im lặng).
- **Thao tác:**
  1. Mở Bài 1 Tiếng Trung, bấm nghe từ **`好 (hǎo)`** và các câu có tên nhân vật (kiểm không còn đọc sai `"Yubao"` thành âm Hán lạ).
  2. Mở `#/radio` phát liên tục 3–4 câu thoại; giữa chừng bấm **khoá màn hình iPhone** hoặc mở 1 app khác rồi quay lại Safari.
  3. Chuyển sang một bài Tiếng Anh và Tiếng Nhật, nghe cả tốc độ `1,0×` và `0,75×`.
- **Kết quả mong đợi:**
  - Âm thanh vang rõ ngay trên iPhone, chữ `好` có thanh 3 rõ (không nghe như thanh 2 `háo`), không bị đứng im câm tiếng khi mạng hơi chậm.
  - Sau khi khoá màn hình quay lại, Radio nhận biết bị tạm dừng và hiện nút **`Tiếp tục phát`** hoạt động ngay (không treo kẹt nút `Đang phát` giả).
  - Nếu trình duyệt chặn tự phát, hiện thông báo nhắc chạm nút Nghe rõ ràng (không tự rơi sang giọng máy đọc sai).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-06` — Thu âm Micro, nghe lại giọng mình & Từ chối quyền Micro trên iPhone thật (`YL-012`, `YL-054`, `YL-071`, `YL-135`)
- **Thiết bị:** **Bắt buộc test trên iPhone thật (Safari + PWA)** và Android Chrome.
- **Thao tác:**
  1. Vào bài học có thẻ luyện nói, bấm **`Ghi âm`** và chọn **Cho phép Micro**. Đọc to 1 câu ngắn, quan sát thanh mức âm lượng (`level meter`), bấm dừng và bấm **`Nghe lại giọng mình`**.
  2. Chuyển sang câu tiếp theo (hoặc thoát bài học).
  3. Vào Cài đặt máy **từ chối quyền Micro** cho trình duyệt → quay lại bấm `Ghi âm`.
  4. Thử bấm **`Bỏ qua / Tạm ẩn bài nói 1 giờ`**.
- **Kết quả mong đợi:**
  - Trên iPhone thật: thanh mức âm thanh nhúc nhích theo giọng nói thật, nút **`Nghe lại giọng mình`** phát lại rõ tiếng (không im lặng 0 giây — *nếu im lặng hoặc lỗi trên iPhone, ghi FAIL để ưu tiên dứt điểm `YL-012`!*).
  - Khi từ chối quyền Micro: app hiện hướng dẫn mở lại quyền đúng theo hệ điều hành iOS/Android (`YL-054`), không treo trang hay báo lỗi khó hiểu.
  - Bỏ qua bài nói hoạt động tức thì, 0 bị trừ điểm/kẹt bài.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-07` — Tắt ngang app / Rớt mạng giữa buổi học & Khôi phục nháp (`YL-078`)
- **Thiết bị:** iPhone Safari + Android Chrome.
- **Thao tác:**
  1. Vào Bài 1 hoặc Bài kiểm tra (`#/mock-test`), làm đến câu thứ 5 rồi **vuốt đóng hẳn tab/trình duyệt** (hoặc bật Chế độ máy bay).
  2. Mở lại `https://yubao.online` và vào đúng bài/đề thi đó.
  3. Tắt Chế độ máy bay khi đang đăng nhập tài khoản để kiểm tra tự đồng bộ lại.
- **Kết quả mong đợi:**
  - Xuất hiện thanh **`Tiếp tục phiên đang làm dở`** giữ đúng số câu đã làm (và đúng thời gian còn lại nếu là bài thi thử).
  - Khi có mạng lại, tiến độ tự động đồng bộ không bị mất điểm.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-08` — Chế độ Ẩn danh Safari (`YL-084`) & Cảnh báo Safari ITP / Cài PWA (`YL-039`, `YL-053`)
- **Thiết bị:** **Bắt buộc test trên iPhone thật**.
- **Thao tác:**
  1. Mở `https://yubao.online` bằng **tab Ẩn danh (Private Browsing) của Safari**. Quan sát banner đầu trang.
  2. Mở lại trên Safari thường, học xong Bài 1 ở chế độ Khách → quan sát thẻ gợi ý bảo vệ tiến độ Safari ITP (7 ngày).
  3. Bấm **Chia sẻ → Thêm vào Màn hình chính (Add to Home Screen)**, mở biểu tượng Yubao Lang từ màn hình chính iPhone.
- **Kết quả mong đợi:**
  - Tab Ẩn danh hiện cảnh báo trung thực về lưu tạm (không im lặng khiến người dùng tưởng đã lưu bền).
  - Sau Bài 1 trên Safari thường, hiện thẻ nhắc mềm bảo vệ tiến độ (tạo tài khoản hoặc tải JSON).
  - Mở từ biểu tượng PWA trên màn hình chính iPhone: giao diện toàn màn hình sạch, có lưu ý tách kho lưu trữ PWA mới (nếu mở lần đầu) kèm hướng dẫn khôi phục JSON/đăng nhập (`YL-053`).
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

---

## NHÓM P1 — QUAN TRỌNG (6 mục · Lỗi phải xử lý trước khi nộp Store)

### `UAT-09` — Mở link bên trong Zalo / Facebook Messenger In-App WebView (`YL-052`)
- **Thiết bị:** iPhone & Android *(gửi link `https://yubao.online` vào tin nhắn Zalo / Messenger cho chính mình rồi bấm mở trực tiếp)*.
- **Thao tác:** Mở link trong Zalo/Messenger, thử bấm đăng nhập Google.
- **Kết quả mong đợi:** Hiện ngay banner rõ ràng hướng dẫn **"Mở bằng Safari / Chrome"** (có nút sao chép đường dẫn) vì In-App WebView chặn Google OAuth và dễ mất dữ liệu cục bộ.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-10` — Vòng nghe 4 bước, Chép chính tả (`YL-035`) & Gợi ý Nghe Mở Rộng ≥ 95% (`YL-154(a)`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Vào `#/radio` và `#/stories` (cả ZH, EN, JA): quan sát huy hiệu độ phủ từ vựng và thứ tự bài.
  2. Mở 1 bài Radio có bài chép chính tả (`dictation`): thử bấm mở bản chép lời ngay khi chưa nghe; sau đó nghe xong Bước 1, nhập đáp án Bước 2 (cố tình viết sai 1 chữ), xem màu đối chiếu Bước 3, và thử bấm Hoàn thành trước/sau khi nghe lại `1,0×` Bước 4.
- **Kết quả mong đợi:**
  - Bài đạt `≥ 95%` từ đã học có huy hiệu xanh và nằm trên đầu; bài `< 85%` hiện nhắc học Chủ đề trước.
  - Ở Bước 1–2 **không lộ bản chép lời**; Bước 3 tô rõ chữ đúng (xanh) / sai (đỏ) / thiếu (vàng); nút Hoàn thành chỉ mở sau khi nghe lại `1,0×` ở Bước 4.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-11` — Bài tập Tự tạo câu & Cổng Ngữ pháp (`YL-153`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Học xong 1 bài chính Tiếng Trung (hồ sơ Người lớn) đến màn tổng kết.
  2. Trong thẻ **Tự tạo câu**: thử chép nguyên văn câu ví dụ mẫu rồi bấm `Chấm câu tự tạo`.
  3. Nhập lại 1 câu ngắn quá (2 chữ) → bấm chấm.
  4. Nhập 1 câu mới tự đặt đúng độ dài chứa từ đích → bấm chấm → bấm `Hoàn thành ngữ pháp`.
- **Kết quả mong đợi:**
  - Chép câu ví dụ bị từ chối rõ ràng (*gần giống câu mẫu*).
  - Câu quá ngắn bị nhắc viết thêm.
  - Câu hợp lệ được chấm đạt và mở khoá nút `Hoàn thành ngữ pháp`.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-12` — Viết nét Hán tự bằng ngón tay, 44 âm IPA (EN) & Kana/Kanji (JA)
- **Thiết bị:** iPhone + Android.
- **Thao tác:**
  1. Vào bài luyện viết chữ Hán (vd `好` / `学`), dùng ngón tay vẽ đúng nét và cố tình vẽ ngược nét.
  2. Chuyển sang Tiếng Anh mở bảng 44 âm IPA, chạm nghe 5 âm bất kỳ.
  3. Chuyển sang Tiếng Nhật mở bảng Hiragana/Katakana và bật/tắt Furigana trong bài học.
- **Kết quả mong đợi:**
  - Ô viết nét nhận cảm ứng mượt, **không bị cuộn trang theo ngón tay khi đang viết**, tô sai báo nhẹ và gợi ý nét đúng.
  - 44 âm IPA và Kana phát âm đúng, bật/tắt Furigana phản hồi tức thì.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-13` — Hồ sơ Tiến độ 3 Lớp (`YL-042`) & Bài kiểm tra 4 kỹ năng nội bộ (`YL-100`)
- **Thiết bị:** iPhone hoặc Android.
- **Thao tác:**
  1. Mở `#/profile` cho cả 3 ngôn ngữ ZH, EN, JA.
  2. Mở `#/mock-test`, chọn Chặng 1, làm thử và nộp bài.
- **Kết quả mong đợi:**
  - Hồ sơ tách bạch 3 lớp (*Đã học qua · Đã kiểm chứng · Làm được gì*).
  - **0 chữ `"Đạt Chứng nhận HSK/CEFR/JLPT"`** hay `"chuẩn Duolingo"`; đề thi hiển thị rõ thông báo bài kiểm tra nội bộ 16 câu / 8 phút và hiện đúng 4 kỹ năng. *(Lưu ý: kiểm lại mục này sau khi Tab B nối xong `MockTestScreen.ts` vào `mockExamGenerator.ts`.)*
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

### `UAT-14` — Đồng bộ 2 máy + Xuất & Nhập tệp sao lưu JSON (`DT2-057`, `DT2-078`)
- **Thiết bị:** iPhone + Android *(cùng 1 tài khoản email test)*.
- **Thao tác:**
  1. Học thêm 1 bài trên Máy 1 → đợi báo đã đồng bộ.
  2. Mở Máy 2 đăng nhập cùng tài khoản → kiểm tra XP, bài đã hoàn thành và số thẻ ôn FSRS.
  3. Trên `#/profile`, bấm **`Tải file sao lưu JSON`**, rồi thử nhập lại file JSON đó.
- **Kết quả mong đợi:**
  - Tiến độ trên Máy 2 khớp Máy 1 (không bị nhân đôi hay tụt XP/Ngọc).
  - Xuất và nhập JSON thành công, không treo hay hỏng dữ liệu.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL` *(Ghi chú: ……………………)*

---

## NHÓM P2 — TRẢI NGHIỆM & HIỂN THỊ (4 mục)

### `UAT-15` — Màn hình nhỏ (`360–375 px`) & Chế độ Tối (Dark Mode)
- **Thao tác:** Bật Dark Mode trong `#/profile`, đi qua Lộ trình, Bài học, Ôn tập, Hồ sơ, `#/privacy`.
- **Kết quả mong đợi:** Không có nút bị tràn ngang cắt chữ, chữ tương phản dễ đọc trên nền tối, không phải cuộn ngang bất thường.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

### `UAT-16` — Hiển thị chữ Hán, Bộ thủ & Kanji Nhật (không ô vuông `□`)
- **Thao tác:** Mở Lab bộ thủ ZH và 1 bài Kanji JA trên cả iPhone lẫn Android (kể cả khi bật chế độ máy bay sau lần tải đầu).
- **Kết quả mong đợi:** 100% ký tự hiển thị sắc nét, không rơi ô vuông `□` hay lẫn nét lạ *(xác nhận lại lần cuối sau khi đóng `YL-111`)*.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

### `UAT-17` — Trợ năng nghe kém (`YL-130`) & Giảm chuyển động (`YL-113`)
- **Thao tác:** Bật chế độ hỗ trợ người nghe kém trong cài đặt, mở lại bài Radio/nghe.
- **Kết quả mong đợi:** Tự động mở sẵn phụ đề/bản chép lời không khoá bước nghe mù; hiệu ứng pháo giấy dịu/tắt khi bật Reduce Motion trên máy.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

### `UAT-18` — Quản lý đa hồ sơ con & In phiếu bài tập (`DT2-006`, `DT2-011`)
- **Thao tác:** Mở `#/parents` qua Cổng phụ huynh, tạo thử 2 hồ sơ con (`Bé A 4–6`, `Bé B 7–11`), chuyển qua lại giữa 2 hồ sơ và bấm xem thử phiếu bài tập in.
- **Kết quả mong đợi:** Tiến độ 2 bé tách biệt hoàn toàn, không lẫn XP hay nhóm tuổi; bản xem trước in gọn đẹp không vỡ trang.
- **Kết quả:** `[ ] PASS` · `[ ] FAIL`

---

## Biên bản ký chốt UAT (User điền sau khi test)

- **Ngày test:** `____ / ____ / 2026` · **Bản live (SHA / phiên bản):** `________________`
- **Máy iOS đã test:** `________________ (iOS ____)` · **Máy Android đã test:** `________________ (Android ____)`
- **Tổng kết:** P0: `___/8 PASS` · P1: `___/6 PASS` · P2: `___/4 PASS`
- **Quyết định:** `[ ] ĐẠT — Chốt phát hành Web/PWA` · `[ ] ĐẠT — Đủ điều kiện đóng gói Store` · `[ ] CHƯA ĐẠT — Trả lỗi sau:`
  1. `__________________________________________________________________`
  2. `__________________________________________________________________`
