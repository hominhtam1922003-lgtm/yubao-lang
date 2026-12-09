# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:26, cập nhật `LUOT-12-PHAM-VI.md` `d3adf4e8`, soạn `CHECKLIST-UAT-MAY-THAT.md` `0d56c8df`, đồng bộ `DANH-SACH-QUYET-DINH`/`BANG-UU-TIEN`/`SO-UAT`/`CHI-MUC-HO-SO` theo đủ 3/3 bản vá UAT & Mirror Sync #5 `v4` `7465793f`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | Đã Gaia duyệt đóng ở Lượt 6–8 |
| **Toàn bộ 26 Đặc tả kỹ thuật (`SPEC-*`)** | 4 SPEC lớn (`THANH-DIEU`, `BOT-LOI`, `BACKFILL`, `VONG-HOC`), 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md` | **XONG & ĐÃ RÀ ĐỒNG BỘ** | `7f484bd4` *(đề xuất huỷ/đóng gộp `SPEC-YL-097`; đồng bộ 5 SPEC còn phần chưa thi công)* |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | `LUOT-12-PHAM-VI.md` *(đủ bằng chứng 4 khối)*, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md`, `DOI-CHIEU-SPEC.md` (Đợt 10), `SO-UAT.md` (`UAT-BUG-001/002/003` đã vá đủ 3/3), `CHECKLIST-UAT-MAY-THAT.md` *(ngắn 5 phút plain-language)* | **XONG** | `d3adf4e8`, `0d56c8df`, `5bc670c3`, `3c5707c8` |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md` *(live xanh `2638d6e` + mục tự kiểm đăng nhập lỗi)*, `RUNBOOK-RA-MAT.md`, `DANH-SACH-QUYET-DINH.md`, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ LIVE `2638d6e`** | `7825547a` + commit đợt này |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md` (**`25/40 ĐẠT`**, 0 chặn CI), `CHECKLIST-UAT.md` (19 kịch bản) | **XONG PHẦN KỸ THUẬT** | `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 cho 13 mã giữ chờ (`TIEU-CHI-KHEP-LUOT-12.md`) + 4 mã mới (`DT2-020/025/026`, `YL-030`) + chốt `Q8` (8 mã đóng gộp) & `Q9(B)` (`YL-031/032`) + mở 2 mã mới (`HO-SO-MO-MA-LUOT-12.md`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Đẩy gói vá UAT (`42a845c7` + `fad81a03`) lên live, đồng bộ gương Sync #6 & `YL-143`** | **User + Tab K + Tab B + Tab C** | (1) **User:** bấm **Push origin** đưa gói vá đăng nhập Google redirect (`42a845c7`), 58 ca đa âm/`谁` (`fad81a03`) & `YL-016` (`ea1f929f`) lên `yubao.online` → chạy `CHECKLIST-UAT-MAY-THAT.md` (5 phút) xác nhận 3 mục UAT; (2) **Tab K:** đồng bộ gương Cloudflare Sync #6 chốt `--strict-sha`; (3) **Tab B:** nối `f0-contours-s*.json` vào `SentenceToneBreakdown.ts:235` (`YL-143`); (4) **Tab C:** hoàn tất peaks `YL-154(c)` & kiểm 200 mẫu vòng 2. | Cập nhật `SO-UAT.md` (lật `ĐÃ KHÉP` sau khi User xác nhận trên điện thoại thật) & `CHECKLIST-NOP-STORE.md`. |
| **Hoàn tất chuỗi 8 mã nội dung V1 còn lại** | **Tab C** | Thực thi 8 mã nội dung V1 còn lại (`YL-017 → YL-015`, `DT2-036 + YL-018`, `DT2-043`, `YL-150 → YL-151 → YL-152`) và script peaks `YL-154(c)` *(đã xong trọn `DT2-016` ở `8408bca0` & `YL-016` ở `ea1f929f`!)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
