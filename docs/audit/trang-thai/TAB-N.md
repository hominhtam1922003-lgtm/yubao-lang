# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:52, bổ sung 3 hồ sơ mở mã từ `RECHECK-2026-12-09.md` `MỚI-12C/12D/12E` tại `fb77a536`, cập nhật hồ sơ `YL-134` 4 HTTP Referrer + giữ nguyên 3 API & `DANH-SACH-QUYET-DINH`/`SO-UAT` tại `83217559`, và đồng bộ `LUOT-12-PHAM-VI.md` theo trạng thái K mở CI Bước 16 `0d01700f` + C xong `YL-154(c)` `2f294fb7` → **11/13 mã giữ chờ đủ điều kiện khép**).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã + cập nhật `YL-134` 4 Referrer / 3 API), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | `83217559` *(cập nhật `YL-134` tối 09/12)* |
| **Toàn bộ 26 Đặc tả kỹ thuật (`SPEC-*`)** | 4 SPEC lớn (`THANH-DIEU`, `BOT-LOI`, `BACKFILL`, `VONG-HOC`), 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md` | **XONG & ĐÃ RÀ ĐỒNG BỘ** | `7f484bd4` *(đề xuất huỷ/đóng gộp `SPEC-YL-097`; đồng bộ 5 SPEC còn phần chưa thi công)* |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | `LUOT-12-PHAM-VI.md` *(11/13 mã giữ chờ đủ điều kiện khép + 5 mã mới)*, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md` *(5 hồ sơ: `12A/12B` + `12C/12D/12E` từ `RECHECK-2026-12-09.md`)*, `SO-UAT.md` (`UAT-BUG-001→004`), `CHECKLIST-UAT-MAY-THAT.md` *(tách riêng Trung/Anh/Nhật)* | **XONG** | `fb77a536`, `83217559` + commit đợt này |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md`, `RUNBOOK-RA-MAT.md`, `CHECKLIST-PHAT-HANH.md` *(cập nhật `YL-134` 4 Referrer)*, `DANH-SACH-QUYET-DINH.md`, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ LIVE `2638d6e`** | `83217559`, `4954e131` |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md` (**`25/40 ĐẠT`**, 0 chặn CI), `CHECKLIST-UAT.md` (19 kịch bản) | **XONG PHẦN KỸ THUẬT** | `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (**11/13 đủ điều kiện khép**) + 4 mã mới (`DT2-020/025/026`, `YL-030`) + chốt `Q8`/`Q9(B)` + mở **5 mã mới** (`MỚI-12A..12E` trong `HO-SO-MO-MA-LUOT-12.md`, gồm 3 mã từ `RECHECK-2026-12-09.md`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Vá `UAT-BUG-004`/`MỚI-12C`, Push & chốt Lượt 12** | **Tab B + Tab K + User + Gaia** | *(CI Bước 16 đã mở ở `0d01700f`; Browser API key 4 Referrer đã xong bởi Gaia tối 09/12!)* (1) **Tab B + Tab K:** commit bản vá `listen-tap`/`translate-to-target`/`pattern-cloze` & cổng tự động mọi nút gạt 3 ngôn ngữ; (2) **User:** bấm **Push origin**, rồi chạy `CHECKLIST-UAT-MAY-THAT.md` (Trung/Anh/Nhật + `listen-tap` + Google); (3) **Tab K:** đồng bộ gương Sync #6; (4) **Gaia:** tổng hợp 5 file `TAB-*.md` & đóng mã Lượt 12 theo `TRINH-TU-NGHIEM-THU-LUOT-12.md`. | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP`) & đồng bộ bảng sống hậu Lượt 12. |
| **Hoàn tất chuỗi 8 mã nội dung V1 còn lại + `MỚI-12E`** | **Tab C** | Thực thi 8 mã nội dung V1 còn lại (`YL-017` đang chốt commit → `YL-015`, `DT2-036 + YL-018`, `DT2-043`, `YL-150 → YL-151 → YL-152`) + `MỚI-12E` khi Gaia mở mã *(đã xong trọn `DT2-016` `8408bca0`, `YL-016` `ea1f929f`, `YL-154(c)` `2f294fb7` & rà 3 ngôn ngữ `a870568b`!)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
