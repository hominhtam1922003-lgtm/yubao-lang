# SỔ TRẠNG THÁI RIÊNG — TAB N (NGHIÊN CỨU / ĐẶC TẢ / HỒ SƠ STORE & VẬN HÀNH)

> **TÀI LIỆU ĐÃ ĐÓNG BĂNG — sẵn sàng push**
>
> **Tuân thủ Luật Bảng Mới:** Tab N chỉ ghi tiến độ & bàn giao vào tệp này; **TUYỆT ĐỐI không sửa code** và **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính). Sau hiệu lệnh `"đẩy"`, Tab N giữ đóng băng — không commit thêm cho tới khi run CI xanh.

- **Cập nhật lần cuối (ĐÓNG BĂNG LẠI):** 09/12/2026 (~21:57, ghi 2 lỗi đăng nhập thật trên live `a870568` `21:52–21:54` [`UAT-BUG-003` Google + `UAT-BUG-005` SMS] vào [SO-UAT.md](../SO-UAT.md) & đẩy lên **ƯU TIÊN #0 ĐẦU** [GOI-CHOT-LUOT-12.md](../GOI-CHOT-LUOT-12.md) `27f3d655`, đồng bộ [TONG-HOP-KHAI-BAO-LUOT-12.md](../TONG-HOP-KHAI-BAO-LUOT-12.md) theo đợt mới nhất A/B/C/K/N và đóng băng lại tài liệu chờ hiệu lệnh `"đẩy"`).

---

## 1. Hạng mục thuộc lãnh địa Tab N — ĐÃ HOÀN TẤT 100%

| Nhóm công việc | Tệp sản phẩm chính | Trạng thái | Commit mới nhất |
|---|---|---|---|
| **Rà soát rủi ro & quyết định rủi ro** | `XU-LY-RUI-RO.md` (102/102 mã + cập nhật `YL-134` 4 Referrer / 3 API), `BANG-QUYET-DINH-RUI-RO.md` (13 mã nhóm b) | **XONG** | `83217559` *(cập nhật `YL-134` tối 09/12)* |
| **Toàn bộ 29 Đặc tả, Nghiên cứu & Bộ mẫu (`SPEC-*`, `DAC-TA-*`, `MAU-*`, `NGHIEN-CUU-*`)** | 4 SPEC lớn, 20 `SPEC-YL-*`, `SPEC-DONG-GOI-STORE.md`, `SPEC-ANH-STORE.md`, `DAC-TA-KIEM-NOI-DUNG.md`, **`MAU-KIEM-NOI-DUNG.md`** *(bộ mẫu ngẫu nhiên 744 mục cố định seed `2026120901/02/03`)*, và **`NGHIEN-CUU-NHAP-VAI-GIONG.md`** *(`CHƯA ĐƯỢC DUYỆT`)* | **ĐÃ ĐÓNG BĂNG 100%** | **`5ae26b31`**, `38976e38`, `4fe52adf` |
| **Hỗ trợ Gaia nghiệm thu Lượt 11 → Lượt 12 & Sổ UAT** | **`GOI-CHOT-LUOT-12.md`** *(`BẢN CHỐT` — đặt `UAT-BUG-003`/`005` lên **ƯU TIÊN #0 ĐẦU** `27f3d655`)*, **`SO-UAT.md`** *(bổ sung 2 lỗi đăng nhập thật `21:52–21:54` `27f3d655`)*, **`TONG-HOP-KHAI-BAO-LUOT-12.md`** *(đồng bộ đủ `a9fad8a8`/`b24e094f`/`964c977d` & đóng băng)*, `LUOT-12-PHAM-VI.md`, `TRINH-TU-NGHIEM-THU-LUOT-12.md`, `TIEU-CHI-KHEP-LUOT-12.md`, `HO-SO-MO-MA-LUOT-12.md`, `CHECKLIST-UAT-MAY-THAT.md` | **ĐÃ ĐÓNG BĂNG 100%** | **`27f3d655`** + commit đóng băng này |
| **Vận hành & Điều phối sống** | `HUONG-DAN-VAN-HANH.md`, `RUNBOOK-RA-MAT.md`, `CHECKLIST-PHAT-HANH.md`, **`DANH-SACH-QUYET-DINH.md`** *(`Q1–Q13`, đồng bộ `6ca67c33`/`0fb8a547`/`ddf4f65a`)*, `BANG-UU-TIEN.md`, `CHI-MUC-HO-SO.md` | **ĐÃ ĐÓNG BĂNG 100%** | commit đóng băng đợt này |
| **Hồ sơ Store & Pháp lý (đồng bộ bước 1 TWA & trạng thái deploy)** | **`NGHIEN-CUU-STORE.md`** *(nghiên cứu đầy đủ 0 đồng vs tốn phí CH Play/App Store)*, `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `DE-XUAT-DONG-GOI-STORE.md`, `HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md`, `CHECKLIST-NOP-STORE.md`, `CHECKLIST-UAT.md` | **XONG PHẦN NGHIÊN CỨU & KỸ THUẬT** | **`4fc35c33`**, `0016c42b`, `12ec0749` |

---

## 2. Việc còn tồn đọng PHỤ THUỘC NGƯỜI KHÁC (Đang chờ ai · Chờ cái gì)

| Hạng mục giấy tờ / chốt sổ | Đang chờ ai? | Chờ chính xác cái gì? | Hành động tiếp theo của Tab N khi nhận đủ |
|---|---|---|---|
| **Ánh xạ nốt `D3` (`RECHECK-LIVE-2026-12-09.md`) & kiểm đối chiếu tệp gốc `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) và `RECHECK-2026-12-09.md` vào `docs/audit/` (hoặc dán nội dung vào chat) — hiện 2 tệp này **`chưa lên cây`** (`D1, D2, D4–D12` đã có commit & test, chỉ còn `D3` chưa có nguồn gốc đối chiếu). | Đối chiếu kín `D3` vào `HO-SO-MO-MA-LUOT-12.md` & `GOI-CHOT-LUOT-12.md`. |
| **Cập nhật bảng sống sau Lượt 12** | **Gaia** | Chạy nghiệm thu Lượt 12 theo **`BẢN CHỐT ĐÃ ĐÓNG BĂNG`** `GOI-CHOT-LUOT-12.md` (`090c54e6`) — 12/13 mã giữ chờ + rút 3 mã + 7/8 mã mới + 4 UAT + `D1–D12` + 7 mã nội dung Tab C (`DT2-020/025/026`, `YL-030`, `YL-017`, `YL-150`, `YL-151`) + `Q8`/`Q9(B)`. | Gỡ mã đã đóng khỏi `BANG-UU-TIEN.md` / `DANH-SACH-QUYET-DINH.md` sau khi run cuối xanh. |
| **Điền thông tin thật trong bộ Hồ sơ Store & quyết `Q13`** | **User** | (1) Chốt `Q1` (`PA-0/1/2`), `Q2` (Families Policy), `Q3` (SMS OTP), **`Q13`** (`NGHIEN-CUU-NHAP-VAI-GIONG.md`); (2) Xác nhận tên chủ thể pháp lý, hộp thư thật `privacy@yubao.online`, vùng Firestore & tài khoản demo 0-2FA; (3) Chạy `CHECKLIST-UAT.md` (19 kịch bản) trên 1 iPhone thật + 1 Android thật. | Khoá bản cuối 0 chuỗi `[CẦN USER ĐIỀN]` / `CHƯA CÓ CĂN CỨ` trên toàn bộ hồ sơ Store. |
| **ƯU TIÊN #0: Xử lý dứt điểm 2 lỗi đăng nhập thật trên live (`UAT-BUG-003` Google & `UAT-BUG-005` SMS)** | **Tab B + Tab A + Tab K + Gaia + User** | User vừa bắt thật lúc `21:52–21:54` trên live `a870568`: Google quay về không vào tài khoản & SMS gửi mã thất bại + báo lỗi sai bản chất. **Tiêu chí khép:** User đăng nhập được thật bằng cả Google lẫn SMS trên live `https://yubao.online`. | Lật `ĐÃ KHÉP` trên `SO-UAT.md` & `GOI-CHOT-LUOT-12.md` ngay sau khi User xác nhận đăng nhập thành công cả 2 kênh trên live. |
| **Hoàn tất chuỗi 5 mã nội dung V1 còn lại** | **Tab C** | Thực thi 5 mã nội dung V1 còn lại (`YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-152`) *(đã xong trọn `YL-151` `0fb8a547`, `YL-150` `3b52c115`, quét nhánh `bct`/`nang-cao` `931c774c`, `YL-017` `efc0739d`, và gộp Audio `c580cfd5`)*. | Đối chiếu nghiệm thu theo `SPEC-BACKFILL.md` & `SPEC-VONG-HOC.md` sau kỳ đóng băng. |
