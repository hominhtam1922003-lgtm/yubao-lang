# CHECKLIST TỰ KIỂM NHANH TRÊN ĐIỆN THOẠI SAU MỖI LẦN DEPLOY — YUBAO LANG

> **Dành cho chủ sản phẩm (User).** Dùng ngay sau mỗi lần đưa bản mới lên web (`yubao.online`). Chỉ mất khoảng **5 phút** trên điện thoại thật (Safari trên iPhone hoặc Chrome trên Android — **không mở link trong Zalo hay Messenger**).
> *(Muốn chạy bộ kiểm tra lớn trước khi nộp Store, dùng file đầy đủ hơn: [CHECKLIST-UAT.md](CHECKLIST-UAT.md).)*

---

## Bước 0 — Chắc chắn điện thoại đang mở bản vừa cập nhật (15 giây)

- **Thao tác chạm:** Mở `https://yubao.online/#/status` trên điện thoại.
- **Kết quả đúng phải thấy:** Hiện dòng xanh **`✓ Khớp phiên bản mới nhất`** và mã 7 ký tự khớp với bản bạn vừa bấm Push. Nếu máy đang giữ bản cũ, chạm nút **Làm mới / Tải lại phiên bản mới** trước khi làm tiếp các mục bên dưới.

---

## PHẦN 1 — 3 MỤC KIỂM NGAY (CÁC LỖI VỪA BẮT TRÊN MÁY THẬT)

### Mục 1 — Nút gạt bật/tắt Pinyin trong bài nghe
- **Thao tác chạm:**
  1. Mở một bài học **Tiếng Trung** có câu **bài nghe** (nghe âm thanh rồi chọn đáp án hoặc ghép từ).
  2. Chạm nút gạt **Tắt Pinyin** ngay trên màn hình bài học.
  3. Chạm nút gạt **Bật Pinyin** lại một lần nữa.
- **Kết quả đúng phải thấy:**
  - Chạm **Tắt** → dòng chữ Pinyin **ẩn đi ngay lập tức** ở câu đang làm (không bị kẹt, không cần qua câu sau).
  - Chạm **Bật** → dòng chữ Pinyin **hiện lại ngay lập tức**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

### Mục 2 — Thẻ từ `谁` (ai) và các câu ví dụ có chữ `谁`
- **Thao tác chạm:**
  1. Mở bài học / từ vựng Tiếng Trung có chữ **`谁`** (Chặng 1) và lướt xem cả câu ví dụ có chữ **`谁`** (ví dụ *"Anh ấy là ai?"*, *"Thầy tiếng Trung của bạn là ai?"*).
  2. Chạm nút loa để nghe phát âm của chữ **`谁`**.
- **Kết quả đúng phải thấy:**
  - Mọi vị trí từ thẻ từ gốc đến câu ví dụ đều chỉ viết **duy nhất `shéi`** (tuyệt đối **không còn chỗ nào viết `shuí`**).
  - Tiếng đọc phát ra khớp với **`shéi`**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

### Mục 3 — Đăng nhập bằng nút Google trên điện thoại
- **Thao tác chạm:**
  1. Đảm bảo đang mở `https://yubao.online` bằng **Safari** (iPhone) hoặc **Chrome** (Android), không phải trong Zalo/Messenger.
  2. Chạm nút **Đăng nhập** trên thanh trên cùng (hoặc trong mục **Hồ sơ**).
  3. Chạm **tick vào ô đồng ý Chính sách riêng tư** ở tab **Google**.
  4. Chạm nút **Tiếp tục với Google** → chọn tài khoản Google của bạn.
- **Kết quả đúng phải thấy:**
  - **Không còn** dòng báo *"Chưa cấu hình khóa Firebase"*.
  - Trên điện thoại, trang tự chuyển mượt sang màn hình chọn tài khoản của Google rồi **tự quay về Yubao Lang ở trạng thái đã đăng nhập** (hiện tên/email tài khoản ở Hồ sơ, không kẹt trang trắng hay báo bị chặn cửa sổ).
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## PHẦN 2 — 3 MỤC KIỂM NHANH CỐT LÕI SAU MỖI LẦN DEPLOY (2 PHÚT)

### Mục 4 — Vào Bài 1 chế độ Khách & phát âm rõ tiếng
- **Thao tác chạm:** Mở 1 bài học đầu tiên, chạm nút loa nghe thử 1–2 câu ở tốc độ bình thường và tốc độ chậm.
- **Kết quả đúng phải thấy:** Vào học ngay không bị bắt đăng nhập; âm thanh vang rõ trên điện thoại (nhớ gạt nút chuông iPhone khỏi chế độ im lặng).
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### Mục 5 — Trả lời sai không bị trừ Tim hay khóa bài
- **Thao tác chạm:** Trong bài học, cố tình chọn sai **3–4 câu liên tiếp**.
- **Kết quả đúng phải thấy:** Chỉ hiện giải thích nhẹ nhàng và cho làm tiếp bình thường — **không bị trừ Tim**, **không hiện màn hình chặn bài** hay đòi mua Ngọc.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### Mục 6 — Mở Chính sách riêng tư & gạt Chế độ tối
- **Thao tác chạm:**
  1. Mở thẳng `https://yubao.online/privacy` trên trình duyệt điện thoại.
  2. Quay lại app, vào mục **Hồ sơ** rồi chạm nút gạt **Chế độ tối**.
- **Kết quả đúng phải thấy:**
  - Trang `/privacy` mở đọc gọn gàng ngay, không bị đẩy về màn hình chào.
  - Chạm gạt Chế độ tối là giao diện đổi màu tối/sáng **ngay lập tức**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## Nếu thấy mục nào `CHƯA ĐẠT`, gửi lại 3 dòng này để ghi vào `SO-UAT.md`
1. **Đang dùng máy gì & trình duyệt gì:** *(vd: iPhone Safari / Android Chrome / mở từ biểu tượng màn hình chính)*
2. **Mã 7 ký tự hiện ở `yubao.online/#/status`:** `_______`
3. **Chạm vào đâu & thấy sai gì** *(kèm 1 ảnh chụp màn hình nếu có lỗi chữ)*: `___________________________________`
