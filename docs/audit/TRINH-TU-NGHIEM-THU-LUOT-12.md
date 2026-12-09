# TRÌNH TỰ NGHIỆM THU & CHỐT LƯỢT 12 (NGAY KHI DEPLOY XANH) — YUBAO LANG

> **Viết đơn giản, đi đúng từng bước từ đầu đến cuối.** Dùng ngay sau khi **Tab K** mở xong ổ khoá duy nhất còn lại là **CI Bước 16** (bài kiểm quét vét cạn) và quy trình đưa lên web (`Deploy`) báo **tích xanh toàn bộ**.

---

## Điều kiện bắt đầu (Bước 0)
- **Tab K** đã sửa xong CI Bước 16 (không còn bị đỏ hay hết giờ).
- **User** đã bấm **Push origin** trên GitHub Desktop và thấy dòng **`Deploy Yubao Lang to GitHub Pages`** trên GitHub Actions hiện **tích xanh** cho cả hai phần kiểm tra và đưa lên web.

---

## Bước 1 — Kiểm tra bản web sống đã khớp bản mới nhất chưa (**Tab K + User** · ~2 phút)

1. Mở **`https://yubao.online/#/status`** trên trình duyệt (máy tính hoặc điện thoại).
2. Xác nhận thấy dòng xanh **`✓ Khớp phiên bản mới nhất`** và **mã 7 ký tự** trùng khớp với bản mới nhất vừa đẩy lên GitHub *(không còn dừng ở bản cũ `2638d6e`)*.
3. **Tab K** chạy lệnh kiểm tra bản web sống (`qa:live`) và đồng bộ luôn bản gương dự phòng **`https://yubao-lang-mirror.pages.dev`** (Sync #6) để cả bản chính lẫn bản gương giống hệt nhau 100%.

> **Điều kiện qua Bước 1:** Bản chính `yubao.online` chạy đúng bản mới nhất, mở thẳng được `yubao.online/privacy`, không báo lỗi.

---

## Bước 2 — User kiểm lại đúng 3 mục trên điện thoại thật (**User** · ~5 phút)

Mở [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) trên **Safari (iPhone)** hoặc **Chrome (Android)** *(không mở bên trong Zalo/Messenger)*, bấm **Làm mới phiên bản mới** ở `#/status`, rồi chạm kiểm đủ **3 mục**:

1. **Mục 1 — Nút gạt Pinyin trong bài nghe:** mở 1 câu bài nghe Tiếng Trung → chạm gạt Tắt thấy Pinyin ẩn ngay lập tức, chạm gạt Bật thấy hiện lại ngay.
2. **Mục 2 — Thẻ từ `谁` (ai) & câu ví dụ:** mở từ `谁` và câu ví dụ có chữ `谁` → mọi nơi chỉ còn duy nhất **`shéi`**, không còn chỗ nào viết `shuí`.
3. **Mục 3 — Đăng nhập bằng nút Google:** chạm Đăng nhập → tick ô đồng ý Chính sách riêng tư → chạm **Tiếp tục với Google** → trang tự chuyển sang chọn tài khoản Google rồi tự quay lại Yubao Lang ở trạng thái **đã đăng nhập**, không lỗi, không kẹt trang trắng.

> **Điều kiện qua Bước 2:**
> - Nếu **cả 3 đều ĐẠT** → User báo xanh để Tab N đánh dấu **`ĐÃ KHÉP`** cả 3 mục trong [SO-UAT.md](SO-UAT.md).
> - Nếu **mục nào CHƯA ĐẠT** → chụp đúng 1 ảnh màn hình báo lại (chỉ giữ lại riêng mục đó để sửa tiếp, không làm chặn các mã không liên quan ở Bước 3).

---

## Bước 3 — Gaia tổng hợp từ 5 sổ riêng của các tab theo Luật Bảng Mới (**Gaia** · ~15 phút)

Theo **Luật Bảng Mới**, các tab không sửa trực tiếp `BANG-TRANG-THAI.md` nữa mà ghi hết tiến độ vào thư mục riêng `docs/audit/trang-thai/`. Gaia đọc lần lượt đủ **5 file riêng** để gom tổng thể:
1. [trang-thai/TAB-A.md](trang-thai/TAB-A.md) — thẻ bằng chứng nối production & 8/8 bài kiểm chạy thật của Tab A + bản vá sẵn mã `ɒ`.
2. [trang-thai/TAB-B.md](trang-thai/TAB-B.md) — nút gạt Pinyin, đăng nhập Google chuyển trang, gia cố Email/SMS, nối mẫu thanh điệu `YL-143`, dọn sạch nhãn chứng chỉ `YL-042`/`YL-127`, bỏ nút mua bảo vệ chuỗi `YL-011`.
3. [trang-thai/TAB-C.md](trang-thai/TAB-C.md) — sửa xong 18/32 bài đọc `YL-016`, sinh lại chữ `二` (`DT2-016`), 4 file font `YL-111`/`DT2-020`, chuẩn hoá `谁` + 58 ca đa âm, cùng `DT2-025`, `DT2-026`, `YL-030`.
4. [trang-thai/TAB-K.md](trang-thai/TAB-K.md) — tình trạng deploy xanh, gương Cloudflare, bộ kiểm chứng hậu phát hành Store (`qa:twa`) và bảng lệnh kiểm định Mục 2A–2C.
5. [trang-thai/TAB-N.md](trang-thai/TAB-N.md) — gói phạm vi [LUOT-12-PHAM-VI.md](LUOT-12-PHAM-VI.md), sổ lỗi máy thật [SO-UAT.md](SO-UAT.md) và các mục đang chờ duyệt.

Gaia đối chiếu từng mục theo [LUOT-12-PHAM-VI.md](LUOT-12-PHAM-VI.md) và tự chạy bộ lệnh kiểm chung tại `TAB-K.md` Mục 2C để xác minh độc lập.

---

## Bước 4 — Gaia chốt đóng mã, rút mã V2 & mở mã mới trên bảng tổng (**Gaia**)

Trên bảng chính duy nhất [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md), Gaia thực hiện gọn **4 việc**:
1. **Lật `ĐÃ ĐÓNG`** cho toàn bộ các mã đạt kiểm chứng:
   - Nhóm giữ chờ từ Lượt 11 (10 mã đã đủ trọn bằng chứng: `YL-011`, `YL-016`, `YL-042`, `YL-111`+`DT2-020`, `YL-127`, `YL-146`, `YL-155`, `YL-156`, `DT2-016`, `DT2-021`; xem xét chốt vế code/giữ chờ phần phụ cho `YL-105`, `YL-154`, `YL-143`).
   - 4 mã nội dung mới của Tab C (`DT2-020`, `DT2-025`, `DT2-026`, `YL-030`).
2. **Ghi chính thức `ĐÃ RÚT (HOÃN V2)`** cho **3 mã đã chốt**: **`DT2-012`**, **`YL-144`**, **`YL-147`** *(kèm rõ điều kiện mở lại V2 từ `LUOT-12-PHAM-VI.md` Khối 2)* — và nếu đồng ý, chốt gọn luôn nhóm `Q8` (8 mã đã phủ/trùng) + `Q9(B)` (`YL-031`, `YL-032`).
3. **Mở 2 mã mới từ ghi nhận Lượt 11** ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md)):
   - Mã 3 ký tự `ɒ` trong `adaptiveLessonGenerator.ts` → **mở và đóng ngay** (vì Tab A đã sửa xong kèm bài kiểm gieo lỗi ở `22807059` + `105a3b93`).
   - Mã ~52 câu văn hành chính ngoài `DT2-009` → mở ở trạng thái `CHƯA LÀM` giao Tab A + B + K.
4. Ghi đoạn **Tổng kết Lượt 12** vào cuối `BANG-TRANG-THAI.md` và commit.

---

## Bước 5 — Dọn sổ & chuyển nhịp sau Lượt 12 (**Tab K + Tab N + User**)

- **Tab K:** chạy lại cổng giữ lỗi (`qa:regression`) để bảo đảm 100% mã Gaia vừa đóng ở Lượt 12 đều có bài kiểm bảo vệ không bị hỏng lại.
- **Tab N:** cập nhật [BANG-UU-TIEN.md](BANG-UU-TIEN.md), [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md), [SO-UAT.md](SO-UAT.md) và [trang-thai/TAB-N.md](trang-thai/TAB-N.md) theo kết quả chốt Lượt 12.
- **User:** khi hài lòng với bản web chạy mượt trên điện thoại, mở [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) tick chọn `Q1–Q6` để chuyển sang giai đoạn phát hành rộng / đóng gói Store theo [RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md).
