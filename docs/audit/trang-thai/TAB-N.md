# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:40, bổ sung `UAT-BUG-004` `listen-tap` & GCP Referrer `bdfa2763`, cập nhật `CHECKLIST-UAT-MAY-THAT.md` tách riêng Trung/Anh/Nhật `b3457a8a`, đồng bộ `DANH-SACH-QUYET-DINH`/`BANG-UU-TIEN`/`LUOT-12-PHAM-VI` sau khi Tab K mở khoá CI Bước 16 `0d01700f` & Tab C xong `YL-154(c)` `2f294fb7`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | Đã Gaia duyệt đóng ở Lượt 6–8 |
| **Toàn bộ 26 Đặc tả kỹ thuật (`SPEC-*`)** | 4 SPEC lớn (`THANH-DIEU`, `BOT-LOI`, `BACKFILL`, `VONG-HOC`), 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md` | **XONG & ĐÃ RÀ ĐỒNG BỘ** | `7f484bd4` *(đề xuất huỷ/đóng gộp `SPEC-YL-097`; đồng bộ 5 SPEC còn phần chưa thi công)* |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | `LUOT-12-PHAM-VI.md` *(11/13 mã giữ chờ sẵn sàng đóng trọn)*, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md`, `SO-UAT.md` (`UAT-BUG-001→004`), `CHECKLIST-UAT-MAY-THAT.md` *(tách riêng Trung/Anh/Nhật)* | **XONG** | `bdfa2763`, `b3457a8a`, `3480f1d1` + commit đợt này |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md` *(live xanh `2638d6e` + mục tự kiểm đăng nhập lỗi)*, `RUNBOOK-RA-MAT.md`, `DANH-SACH-QUYET-DINH.md`, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ LIVE `2638d6e`** | `7825547a` + commit đợt này |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md` (**`25/40 ĐẠT`**, 0 chặn CI), `CHECKLIST-UAT.md` (19 kịch bản) | **XONG PHẦN KỸ THUẬT** | `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (`TIEU-CHI-KHEP-LUOT-12.md`) + 4 mã mới (`DT2-020/025/026`, `YL-030`) + chốt `Q8` (8 mã đóng gộp) & `Q9(B)` (`YL-031/032`) + mở 2 mã mới (`HO-SO-MO-MA-LUOT-12.md`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Vá `UAT-BUG-004` (`listen-tap`), thêm GCP Referrer, Push & chốt Lượt 12** | **Tab B + Tab K + User + Gaia** | (1) **Tab B + Tab K:** sửa `UAT-BUG-004` (`listen-tap` nút Phiên âm/IPA vô hiệu) & dựng cổng kiểm tự động mọi nút gạt 3 ngôn ngữ *(CI Bước 16 đã mở khoá ở `0d01700f`!)*; (2) **User:** thêm 2 HTTP Referrer trên Google Cloud Console (`baobao-b23ad.firebaseapp.com/*` & `yubao-lang-mirror.pages.dev/*`), bấm **Push origin**, rồi chạy `CHECKLIST-UAT-MAY-THAT.md` (Trung/Anh/Nhật + `listen-tap` + Google); (3) **Tab K:** đồng bộ gương Sync #6; (4) **Gaia:** tổng hợp 5 file `TAB-*.md` & đóng mã Lượt 12 theo `TRINH-TU-NGHIEM-THU-LUOT-12.md`. | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP`) & đồng bộ bảng sống hậu Lượt 12. |
| **Hoàn tất chuỗi 8 mã nội dung V1 còn lại** | **Tab C** | Thực thi 8 mã nội dung V1 còn lại (`YL-017 → YL-015`, `DT2-036 + YL-018`, `DT2-043`, `YL-150 → YL-151 → YL-152`) và script peaks `YL-154(c)` *(đã xong trọn `DT2-016` ở `8408bca0` & `YL-016` ở `ea1f929f`!)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
