# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~21:40, cập nhật [TONG-HOP-KHAI-BAO-LUOT-12.md](../TONG-HOP-KHAI-BAO-LUOT-12.md) `403c94bd` theo đợt mới A/B/C, soạn đặc tả nghiên cứu [NGHIEN-CUU-NHAP-VAI-GIONG.md](../NGHIEN-CUU-NHAP-VAI-GIONG.md) `38976e38` (`CHƯA ĐƯỢC DUYỆT`), và đồng bộ [DANH-SACH-QUYET-DINH.md](../DANH-SACH-QUYET-DINH.md) thêm `Q13` — giữ toàn bộ commit ở local chờ hiệu lệnh `"đẩy"`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã + cập nhật `YL-134` 4 Referrer / 3 API), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | `83217559` *(cập nhật `YL-134` tối 09/12)* |
| **Toàn bộ 28 Đặc tả & Nghiên cứu kỹ thuật (`SPEC-*`, `DAC-TA-*`, `NGHIEN-CUU-*`)** | 4 SPEC lớn, 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md`, `DAC-TA-KIEM-NOI-DUNG.md`, và **`NGHIEN-CUU-NHAP-VAI-GIONG.md`** *(phương án 0 đồng nhập vai giọng thật — **`CHƯA ĐƯỢC DUYỆT`**)* | **XONG** | **`38976e38`**, `4fe52adf`, `7f484bd4` |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | **`GOI-CHOT-LUOT-12.md`** *(`BẢN CHỐT` thực thi cuối 6 bước `4d7f2b30`)*, **`TONG-HOP-KHAI-BAO-LUOT-12.md`** *(đối chiếu cây thật `HEAD = 931c774c` + nguồn tệp `403c94bd`)*, `LUOT-12-PHAM-VI.md`, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md`, `SO-UAT.md`, `CHECKLIST-UAT-MAY-THAT.md` | **BẢN CHỐT XONG 100%** | **`403c94bd`**, **`4d7f2b30`**, `2f12ad7e` |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md`, `RUNBOOK-RA-MAT.md`, `CHECKLIST-PHAT-HANH.md`, **`DANH-SACH-QUYET-DINH.md`** *(thêm `Q13`)*, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **XONG & ĐỒNG BỘ THỰC TẾ `21:40`** | commit local đợt này |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | **`NGHIEN-CUU-STORE.md`** *(nghiên cứu đầy đủ 0 đồng vs tốn phí CH Play/App Store)*, `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md`, `CHECKLIST-UAT.md` | **XONG PHẦN NGHIÊN CỨU & KỸ THUẬT** | **`4fc35c33`**, `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Ánh xạ nốt `D3` (`RECHECK-LIVE-2026-12-09.md`) & kiểm đối chiếu tệp gốc `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) và `RECHECK-2026-12-09.md` vào `docs/audit/` (hoặc dán nội dung vào chat) — hiện 2 tệp này **`chưa lên cây`** (`D1, D2, D4–D12` đã có commit & test, chỉ còn `D3` chưa có nguồn gốc đối chiếu). | Đối chiếu kín `D3` vào `HO-SO-MO-MA-LUOT-12.md` & `GOI-CHOT-LUOT-12.md`. |
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 theo **`BẢN CHỐT`** `GOI-CHOT-LUOT-12.md` (`4d7f2b30`) sau khi `P0-1..P0-4` PASS (13 mã giữ chờ + rút 3 mã + 8 mã mới + 4 UAT + `D1–D12` + 5 mã nội dung Tab C + `Q8`/`Q9(B)`). | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` và lập đối chiếu cho mã bị trả (nếu có). |
| **Điền thông tin thật trong bộ Hồ sơ Store** (`HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`) | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng máy chủ Firestore & tạo 1 tài khoản email demo không 2FA cho reviewer; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **Chốt `P0-1..P0-4` theo hiệu lệnh `"đẩy"` duy nhất & kiểm máy thật** | **User + Tab K** | (1) **Toàn đội:** giữ commit ở local, chỉ đẩy khi có hiệu lệnh `"đẩy"` để CI chạy trọn 1 run sạch không bị huỷ chồng; (2) **Tab K:** ghi nhận kết quả Run CI xanh thật, `verify-live-deploy` (`P0-3`), và Gương Sync #8 (`P0-4`) vào `TAB-K.md`/`BAO-CAO-CONG-PHIEN.md`; (3) **User:** kiểm lại `UAT-BUG-001..004` trên điện thoại thật theo `CHECKLIST-UAT-MAY-THAT.md` & quyết `Q13` (`NGHIEN-CUU-NHAP-VAI-GIONG.md`). | Cập nhật `SO-UAT.md` (`ĐÃ KHÉP`) & `HUONG-DAN-VAN-HANH.md` ngay khi `P0-3`/`P0-4` xanh. |
| **Hoàn tất chuỗi 6 mã nội dung V1 còn lại** | **Tab C** | Thực thi 6 mã nội dung V1 còn lại (`YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-151 → YL-152`) *(đã xong trọn `YL-150` `3b52c115`, quét nhánh `bct`/`nang-cao` `931c774c`, `YL-017` `efc0739d`, `MỚI-12E` `f10d2bf4`+`570c23cd`)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` khi Tab C lật `CHỜ`. |
