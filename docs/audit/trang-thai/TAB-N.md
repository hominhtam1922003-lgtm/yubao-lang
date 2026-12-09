# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~21:25, đối chiếu cây thật `HEAD = b8fe4de9` vs `origin/main = 570c23cd` vào [TONG-HOP-KHAI-BAO-LUOT-12.md](../TONG-HOP-KHAI-BAO-LUOT-12.md) `3b6b2b38`, bổ sung Phần 0 điều kiện tiên quyết deploy `P0-1..P0-4` vào [GOI-CHOT-LUOT-12.md](../GOI-CHOT-LUOT-12.md) `09b336ab`, và đồng bộ [DANH-SACH-QUYET-DINH.md](../DANH-SACH-QUYET-DINH.md)).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã + cập nhật `YL-134` 4 Referrer / 3 API), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | `83217559` *(cập nhật `YL-134` tối 09/12)* |
| **Toàn bộ 27 Đặc tả kỹ thuật (`SPEC-*` + `DAC-TA-KIEM-NOI-DUNG.md`)** | 4 SPEC lớn, 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md`, và **`DAC-TA-KIEM-NOI-DUNG.md`** *(4 mảng đáp án / nghĩa TV 3 ngôn ngữ / ngữ cảnh ví dụ / chữ nghĩa lời giảng-UI hậu Lượt 12)* | **XONG** | **`4fe52adf`**, `7f484bd4` |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | **`TONG-HOP-KHAI-BAO-LUOT-12.md`** *(đối chiếu cây thật `3b6b2b38`)*, **`GOI-CHOT-LUOT-12.md`** *(có Phần 0 tiên quyết deploy `P0-1..P0-4` `09b336ab`)*, `LUOT-12-PHAM-VI.md`, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md`, `SO-UAT.md`, `CHECKLIST-UAT-MAY-THAT.md` | **XONG PHẦN CÓ TRÊN REPO** | **`3b6b2b38`**, **`09b336ab`**, `2f12ad7e` |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md`, `RUNBOOK-RA-MAT.md`, `CHECKLIST-PHAT-HANH.md`, **`DANH-SACH-QUYET-DINH.md`**, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ THỰC TẾ `21:25`** | `2f12ad7e` + commit đợt này |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | **`NGHIEN-CUU-STORE.md`** *(nghiên cứu đầy đủ 0 đồng vs tốn phí CH Play/App Store)*, `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md`, `CHECKLIST-UAT.md` | **XONG PHẦN NGHIÊN CỨU & KỸ THUẬT** | **`4fc35c33`**, `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Ánh xạ kín 12/12 mục `D1–D12` (`RECHECK-LIVE-2026-12-09.md`) & `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) và `RECHECK-2026-12-09.md` vào `docs/audit/` (hoặc dán nội dung vào chat) — hiện 2 tệp này **không tồn tại trên cây repo / `origin/main`**, Tab N không bịa các mục chưa thấy văn bản gốc. | Đối chiếu kín `D1→D12` vào `HO-SO-MO-MA-LUOT-12.md` & `LUOT-12-PHAM-VI.md` (gắn đúng nhãn `D*` + phân công tab chủ gốc, lập thêm hồ sơ cho mọi mục `D*` còn thiếu). |
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (**11/13 đủ điều kiện khép**) + 5 mã nội dung mới (`DT2-020/025/026`, `YL-030`, `YL-017`) + chốt `Q8`/`Q9(B)` + mở **8 mã mới** (`MỚI-12A..12H` + mọi mục `D*` bổ sung sau khi nạp 2 tệp `RECHECK`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Kiểm máy thật live `a870568b` & mở khoá `qa:display-toggles` cho nhịp Push kế** | **User + Tab B + Tab K + Gaia** | (1) **User:** kiểm lại ngay `UAT-BUG-001/002/003` (gồm đăng nhập Google đã lên live `a870568b` + 4 Referrer `HTTP 200 OK`) trên điện thoại thật theo `CHECKLIST-UAT-MAY-THAT.md`; (2) **Tab B:** vá nốt `MỚI-12G` (nút `✕` quay về đúng trang vừa đứng — `D2`/`MỚI-12F` đã xong `25177d90`!) & `MỚI-12H` (`stop-on-navigate`) để `npm run qa:display-toggles` đạt `14/14` PASS mở khoá Push nhịp kế. | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP`) & đồng bộ bảng sống hậu Lượt 12. |
| **Hoàn tất chuỗi 7 mã nội dung V1 còn lại** | **Tab C** | Thực thi 7 mã nội dung V1 còn lại (`YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-150 → YL-151 → YL-152`) *(đã xong trọn `YL-017` `efc0739d`, `MỚI-12E` `f10d2bf4`, kiểm 6 clip bleed `7558e567` & cổng 4 tầng `90/90` PASS!)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
