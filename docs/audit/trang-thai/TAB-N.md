# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:58, cập nhật `SO-UAT.md` `UAT-BUG-003` đã lên live `a870568b` + 4 Referrer = `CHỜ USER KIỂM LẠI TRÊN MÁY THẬT` tại `384c5e6a`, bổ sung `MỚI-12F/12G/12H` & cảnh báo thiếu 2 tệp `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) / `RECHECK-2026-12-09.md` trên repo tại `7aefb3d3`, đồng bộ `LUOT-12-PHAM-VI.md` theo live `a870568b` & Sync #7 `18a1bdf5`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã + cập nhật `YL-134` 4 Referrer / 3 API), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | `83217559` *(cập nhật `YL-134` tối 09/12)* |
| **Toàn bộ 26 Đặc tả kỹ thuật (`SPEC-*`)** | 4 SPEC lớn (`THANH-DIEU`, `BOT-LOI`, `BACKFILL`, `VONG-HOC`), 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md` | **XONG & ĐÃ RÀ ĐỒNG BỘ** | `7f484bd4` *(đề xuất huỷ/đóng gộp `SPEC-YL-097`; đồng bộ 5 SPEC còn phần chưa thi công)* |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | `LUOT-12-PHAM-VI.md` *(live `a870568b`, 11/13 mã giữ chờ đủ điều kiện khép, 8 mã mới)*, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md` *(8 hồ sơ `MỚI-12A..12H`; đang chờ 2 tệp nguồn `RECHECK-LIVE-2026-12-09.md` `D1–D12` & `RECHECK-2026-12-09.md`)*, `SO-UAT.md` (`UAT-BUG-001→004`), `CHECKLIST-UAT-MAY-THAT.md` | **XONG PHẦN CÓ TRÊN REPO** | `384c5e6a`, `7aefb3d3` + commit đợt này |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md`, `RUNBOOK-RA-MAT.md`, `CHECKLIST-PHAT-HANH.md` *(cập nhật `YL-134` 4 Referrer)*, `DANH-SACH-QUYET-DINH.md`, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ LIVE `2638d6e`** | `83217559`, `4954e131` |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md` (**`25/40 ĐẠT`**, 0 chặn CI), `CHECKLIST-UAT.md` (19 kịch bản) | **XONG PHẦN KỸ THUẬT** | `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Ánh xạ kín 12/12 mục `D1–D12` (`RECHECK-LIVE-2026-12-09.md`) & `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) và `RECHECK-2026-12-09.md` vào `docs/audit/` (hoặc dán nội dung vào chat) — hiện 2 tệp này **không tồn tại trên cây repo / `origin/main`**, Tab N không bịa các mục chưa thấy văn bản gốc. | Đối chiếu kín `D1→D12` vào `HO-SO-MO-MA-LUOT-12.md` & `LUOT-12-PHAM-VI.md` (gắn đúng nhãn `D*` + phân công tab chủ gốc, lập thêm hồ sơ cho mọi mục `D*` còn thiếu). |
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (**11/13 đủ điều kiện khép**) + 5 mã nội dung mới (`DT2-020/025/026`, `YL-030`, `YL-017`) + chốt `Q8`/`Q9(B)` + mở **8 mã mới** (`MỚI-12A..12H` + mọi mục `D*` bổ sung sau khi nạp 2 tệp `RECHECK`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Kiểm máy thật live `a870568b` & mở khoá `qa:display-toggles` cho nhịp Push kế** | **User + Tab B + Tab K + Gaia** | (1) **User:** kiểm lại ngay `UAT-BUG-001/002/003` (gồm đăng nhập Google đã lên live `a870568b` + 4 Referrer `HTTP 200 OK`) trên điện thoại thật theo `CHECKLIST-UAT-MAY-THAT.md`; (2) **Tab B:** vá nốt `MỚI-12F` (Lớp `a` giữ `Tắt` trong `.feedback-bar`) & `MỚI-12G` (Lớp `c` nút `✕` quay về đúng trang vừa đứng) để `npm run qa:display-toggles` đạt `14/14` PASS mở khoá Push nhịp kế (đưa `UAT-BUG-004`/`4a603a71`, `903fa02f`, `5ff0dfcc`, `17c2bc4d`, `efc0739d` lên live). | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP`) & đồng bộ bảng sống hậu Lượt 12. |
| **Hoàn tất chuỗi 8 mã nội dung V1 còn lại + `MỚI-12E`** | **Tab C** | Thực thi 8 mã nội dung V1 còn lại (`YL-017` đang chốt commit → `YL-015`, `DT2-036 + YL-018`, `DT2-043`, `YL-150 → YL-151 → YL-152`) + `MỚI-12E` khi Gaia mở mã *(đã xong trọn `DT2-016` `8408bca0`, `YL-016` `ea1f929f`, `YL-154(c)` `2f294fb7` & rà 3 ngôn ngữ `a870568b`!)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
