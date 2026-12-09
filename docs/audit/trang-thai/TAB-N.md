# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:16, sau khi CI Deploy mở khoá 100% `3d08b49b` + `e4ed1f8b`, `DT2-016` commit `8408bca0`, `UAT-BUG-001` vá `2638d6e1`, `SO-UAT.md` bổ sung `UAT-BUG-002/003` `fa52e705`, `TIEU-CHI-KHEP-LUOT-12` `5bc670c3`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | Đã Gaia duyệt đóng ở Lượt 6–8 |
| **Toàn bộ 26 Đặc tả kỹ thuật (`SPEC-*`)** | 4 SPEC lớn (`THANH-DIEU`, `BOT-LOI`, `BACKFILL`, `VONG-HOC`), 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md` | **XONG & ĐÃ RÀ ĐỒNG BỘ** | `7f484bd4` *(đề xuất huỷ/đóng gộp `SPEC-YL-097`; đồng bộ 5 SPEC còn phần chưa thi công)* |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | `TIEU-CHI-KHEP-LUOT-12.md` (13 mã giữ chờ, cập nhật `5bc670c3`: 9 mã sẵn sàng đóng ngay), `HO-SO-MO-MA-LUOT-12.md` (`MỚI-12A` đã vá sẵn `22807059`), `DOI-CHIEU-SPEC.md` (Đợt 10), `SO-UAT.md` (`UAT-BUG-001/002/003`) | **XONG** | `5bc670c3`, `fa52e705`, `3c5707c8`, `2b0ed031` |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md` (**`25/40 ĐẠT`**, 0 chặn CI), `CHECKLIST-UAT.md` (19 kịch bản) | **XONG PHẦN KỸ THUẬT** | `0016c42b`, `7f484bd4` + commit đợt này |
| **Vận hành & Điều phối sống** | `RUNBOOK-RA-MAT.md`, `HUONG-DAN-VAN-HANH.md`, `DANH-SACH-QUYET-DINH.md`, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ HẬU LƯỢT 11** | `0f828796` + commit đợt này |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (`TIEU-CHI-KHEP-LUOT-12.md`) + 4 mã mới (`DT2-020/025/026`, `YL-030`) + chốt `Q8` (8 mã đóng gộp) & `Q9(B)` (`YL-031/032`) + mở 2 mã mới (`HO-SO-MO-MA-LUOT-12.md`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Đưa `yubao.online` lên bản `v4` xanh & khép `UAT-BUG-001/002/003`** | **User + Tab K + Tab C + Tab B** | (1) **User:** bấm **Push origin** ngay (0 lỗi chặn CI sau `3d08b49b` + `8ec09f29` + `e4ed1f8b`) để CI xanh đưa bản `v4` (có 6/6 secret Firebase giải quyết `UAT-BUG-003` + vá `UAT-BUG-001`) lên `yubao.online`; (2) **Tab K:** chạy `qa:live` + đồng bộ gương chốt `qa:mirror --strict-sha`; (3) **Tab C:** commit chuẩn hoá `谁` `shéi`/`shuí` (`UAT-BUG-002`) + cổng "một từ một cách đọc"; (4) **Tab B:** nối `f0-contours-s*.json` vào `SentenceToneBreakdown.ts:235` (`YL-143`). | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP` sau khi User xác nhận máy thật), `RUNBOOK-RA-MAT.md` & `HUONG-DAN-VAN-HANH.md` sang **LIVE XANH KHỚP HEAD**. |
| **Hoàn tất nốt mã audio/nội dung** | **Tab C** | (1) Sinh lại riêng file `二` (`w-093`, `teacher-4089c1e626c9.mp3`) của `DT2-016` cho F0 rơi rõ trong lõi âm tiết; (2) Thực thi 8 mã nội dung V1 còn lại (`YL-017 → YL-015`, `DT2-036 + YL-018`, `DT2-043`, `YL-150 → YL-151 → YL-152`) và script peaks `YL-154(c)`. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
