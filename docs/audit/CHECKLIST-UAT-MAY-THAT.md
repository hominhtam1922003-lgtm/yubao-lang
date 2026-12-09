# CHECKLIST TỰ KIỂM NHANH TRÊN ĐIỆN THOẠI SAU MỖI LẦN DEPLOY — YUBAO LANG

> **Dành cho chủ sản phẩm (User).** Dùng ngay sau mỗi lần đưa bản mới lên `https://yubao.online`. Tách **riêng từng ngôn ngữ (Trung · Anh · Nhật)** cho từng dạng bài, gồm đầy đủ bài **nghe ghép từ (`listen-tap`)** và **đăng nhập**.
> Mở bằng **Safari** (iPhone) hoặc **Chrome** (Android) — **không mở link bên trong Zalo hay Messenger**.
> *(Bộ kiểm đầy đủ 19 kịch bản trước khi nộp Store ở file [CHECKLIST-UAT.md](CHECKLIST-UAT.md).)*

---

## Bước 0 — Chắc chắn điện thoại đang mở bản vừa đưa lên web (15 giây)

- **Thao tác chạm:** Mở `https://yubao.online/#/status` trên điện thoại.
- **Kết quả đúng phải thấy:** Hiện dòng xanh **`✓ Khớp phiên bản mới nhất`** và mã 7 ký tự khớp với bản vừa bấm Push. Nếu máy đang giữ bản cũ, chạm nút **Làm mới / Tải lại phiên bản mới** trước khi kiểm tiếp.

---

## PHẦN 1 — ĐĂNG NHẬP & TÀI KHOẢN (Dùng chung cho cả 3 ngôn ngữ)

### `1A` — Đăng nhập bằng nút Google trên điện thoại
- **Thao tác chạm:**
  1. Chạm nút **Đăng nhập** trên thanh đầu trang (hoặc trong mục **Hồ sơ**).
  2. Ở tab **Google**, chạm **tick vào ô đồng ý Chính sách riêng tư**.
  3. Chạm **Tiếp tục với Google** → chọn tài khoản Google của bạn.
- **Kết quả đúng phải thấy:**
  - Không còn dòng báo *"Chưa cấu hình khóa Firebase"*.
  - Trang tự chuyển sang màn chọn tài khoản của Google rồi **tự quay về Yubao Lang ở trạng thái đã đăng nhập** (thấy tên/email ở Hồ sơ, không kẹt trang trắng hay báo lỗi miền).
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `1B` — Đăng nhập bằng Email (kiểm chéo)
- **Thao tác chạm:** Chuyển sang tab **Email**, thử gõ 1 email sai định dạng rồi bấm gửi; sau đó gõ đúng tài khoản email test + tick ô đồng ý rồi bấm đăng nhập.
- **Kết quả đúng phải thấy:** Gõ sai báo lỗi bằng tiếng Việt dễ hiểu (không hiện chữ tiếng Anh kỹ thuật); gõ đúng đăng nhập vào được Hồ sơ bình thường.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## PHẦN 2 — TIẾNG TRUNG (ZH) — Kiểm riêng từng dạng bài

### `2A` — Bài nghe chọn đáp án & nút gạt Pinyin
- **Thao tác chạm:** Chuyển sang **Tiếng Trung**, vào 1 bài học có câu nghe chọn đáp án (nghe tiếng rồi chọn nghĩa hoặc chọn chữ Hán). Chạm nút gạt **Tắt Pinyin**, sau đó chạm **Bật Pinyin**.
- **Kết quả đúng phải thấy:** Nghe rõ tiếng; chạm **Tắt** là Pinyin ẩn đi ngay ở câu đang làm, chạm **Bật** là Pinyin hiện lại ngay (không cần qua câu sau).
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `2B` — Bài nghe ghép từ (`listen-tap`) & nút gạt Pinyin
- **Thao tác chạm:** Gặp câu **nghe cả câu rồi chạm từng thẻ chữ Hán ghép thành câu** → chạm nút gạt **Tắt Pinyin** rồi chạm **Bật Pinyin** lại; chạm ghép thử vài thẻ chữ.
- **Kết quả đúng phải thấy:** Nút gạt Pinyin **có tác dụng thật ngay trên các thẻ chữ Hán đang xếp** (ẩn/hiện Pinyin ngay lập tức, không bị vô hiệu); ghép thẻ và bấm **Kiểm tra đáp án** hoạt động mượt.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `2C` — Thẻ từ `谁` (ai) & câu ví dụ có chữ `谁`
- **Thao tác chạm:** Mở từ vựng / bài học Chặng 1 có chữ **`谁`** và lướt xem cả các câu ví dụ có chữ **`谁`** (vd *"Anh ấy là ai?"*, *"Thầy tiếng Trung của bạn là ai?"*), bấm loa nghe phát âm.
- **Kết quả đúng phải thấy:** Mọi chỗ từ thẻ từ gốc đến câu ví dụ đều chỉ ghi **duy nhất `shéi`** (**không còn chỗ nào ghi `shuí`**), tiếng đọc khớp `shéi`.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `2D` — Bài đọc / dịch & chính sách không phạt khi sai (ZH)
- **Thao tác chạm:** Mở 1 câu dịch câu hoặc bài đọc Tiếng Trung, cố tình chọn sai **3 câu liên tiếp**.
- **Kết quả đúng phải thấy:** Chữ Hán hiển thị sắc nét (0 ô vuông), trả lời sai **không trừ Tim, không hiện màn chặn bài**, vẫn làm tiếp bình thường.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## PHẦN 3 — TIẾNG ANH (EN) — Kiểm riêng từng dạng bài

### `3A` — Bài nghe chọn đáp án & nút gạt IPA
- **Thao tác chạm:** Chuyển sang **Tiếng Anh**, vào 1 bài học có câu nghe chọn đáp án. Chạm nút loa nghe câu mẫu & nghe chậm, sau đó chạm nút gạt **IPA: Tắt / Bật**.
- **Kết quả đúng phải thấy:** Tiếng Anh vang rõ cả tốc độ thường và chậm; chạm nút **IPA** làm ẩn/hiện phiên âm IPA **ngay lập tức** trên câu đang làm.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `3B` — Bài nghe ghép từ (`listen-tap`) & nút gạt IPA
- **Thao tác chạm:** Gặp câu **nghe cả câu tiếng Anh rồi chạm từng thẻ từ ghép thành câu** → chạm nút gạt **IPA: Tắt / Bật** (nếu nút xuất hiện trên màn hình này), rồi ghép thẻ và bấm kiểm tra.
- **Kết quả đúng phải thấy:** Nếu màn hình có nút **IPA**, bấm vào phải thấy phiên âm ẩn/hiện thật ngay trên màn hình (**tuyệt đối không để nút bấm đổi màu mà chữ không đổi gì**); ghép thẻ và chấm điểm mượt.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `3C` — Bài đọc / dịch & Radio Tiếng Anh (gạt bản dịch + sai không trừ Tim)
- **Thao tác chạm:** Mở 1 câu dịch câu Tiếng Anh (hoặc bài nghe Radio EN), thử chạm nút gạt ẩn/hiện phiên âm hoặc bản tiếng Việt; cố tình chọn sai **3 câu liên tiếp** trong bài học.
- **Kết quả đúng phải thấy:** Mọi nút gạt có tác dụng ngay tức thì; làm sai **không trừ Tim, không chặn bài**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## PHẦN 4 — TIẾNG NHẬT (JA) — Kiểm riêng từng dạng bài

### `4A` — Bài nghe chọn đáp án & nút gạt Phiên âm
- **Thao tác chạm:** Chuyển sang **Tiếng Nhật**, vào 1 bài học có câu nghe chọn đáp án. Bấm nghe mẫu, rồi chạm nút gạt **Phiên âm: Tắt / Bật**.
- **Kết quả đúng phải thấy:** Tiếng Nhật phát rõ, chữ Hiragana / Katakana / Kanji sắc nét (0 ô vuông); chạm nút **Phiên âm** làm ẩn/hiện cách đọc **ngay lập tức**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `4B` — Bài nghe ghép từ (`listen-tap`) & nút gạt Phiên âm *(kiểm kỹ lỗi vừa bắt tối 09/12!)*
- **Thao tác chạm:** Gặp câu **nghe cả câu tiếng Nhật rồi chạm từng thẻ từ ghép thành câu** → chạm nút gạt **Phiên âm: Tắt / Bật**, quan sát khung câu và từng thẻ từ bên dưới, rồi ghép câu & bấm kiểm tra.
- **Kết quả đúng phải thấy:** Chạm **Phiên âm: Bật / Tắt** phải làm hiện/ẩn phiên âm **ngay lập tức** trên câu/thẻ từ (không còn cảnh bấm nút vô hiệu như tối `09/12`); ghép thẻ và chấm câu bình thường.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

### `4C` — Bài đọc / dịch, Radio Nhật & chính sách không phạt khi sai (JA)
- **Thao tác chạm:** Mở 1 câu dịch hoặc bài Radio Tiếng Nhật, thử đổi tốc độ nghe và gạt ẩn/hiện phiên âm; trong bài học cố tình chọn sai **3 câu liên tiếp**.
- **Kết quả đúng phải thấy:** Đổi tốc độ nghe và gạt phiên âm ăn ngay không cần tải lại; trả lời sai **không trừ Tim, không chặn bài**.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## PHẦN 5 — KIỂM NHANH CHUNG (1 PHÚT)

### `5A` — Mở trang Chính sách riêng tư & Chế độ tối
- **Thao tác chạm:** Mở thẳng `https://yubao.online/privacy`; sau đó vào **Hồ sơ** gạt thử nút **Chế độ tối**.
- **Kết quả đúng phải thấy:** Trang `/privacy` mở đọc gọn ngay không bắt đăng nhập; gạt **Chế độ tối** đổi màu tối/sáng ngay lập tức.
- **Kết quả:** `[ ] ĐẠT` · `[ ] CHƯA ĐẠT`

---

## Nếu thấy mục nào `CHƯA ĐẠT`, gửi lại đúng 3 dòng này để ghi vào `SO-UAT.md`
1. **Máy gì & trình duyệt gì:** *(vd: iPhone Safari / Android Chrome / mở từ biểu tượng màn hình chính)*
2. **Mã 7 ký tự ở `yubao.online/#/status`:** `_______`
3. **Ngôn ngữ + dạng bài + chạm nút nào bị sai** *(kèm 1 ảnh chụp màn hình)*: `___________________________________`
