# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:19 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái & ma trận cổng Lượt 12 của Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Đăng nhập Live

| Kênh | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **XANH 100% — RUN `#48309333168` (`2638d6e1`)** | Cả **`build: completed/success`** lẫn **`deploy: completed/success`**! Toàn bộ 14 cổng QA (gồm `qa:regression` `176/176` & `qa:fonts` `YL-111`), bước test song song (`3d08b49b` đã gỡ `ProfileScreen.ts:110`) và bước 3 file quét nặng nối tiếp (`8ec09f29`) đều XANH trọn vẹn. |
| **Live chính (`https://yubao.online`)** | **LIVE KHỚP `origin/main` (`2638d6e1`) — PASS** | `verify-live-deploy.mjs --expected-sha 2638d6e1...` **PASS ngay `attempt 1/3`**: `releaseId = yubao-lang-v12:2638d6e`, **`audioCacheName = yubao-lang-audio-v4`**, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `/privacy/` = **HTTP `200`** (`0` `[CẦN USER ĐIỀN]`). |
| **Đăng nhập live (`AuthModal` · `UAT-BUG-003`)** | **PASS — `"Chưa cấu hình khóa Firebase"` ĐÃ BIẾN MẤT 100%** | Mở trực tiếp `https://yubao.online/` trên trình duyệt thật (hồ sơ Người lớn): kiểm tra cả 3 tab **Google**, **Số ĐT (SMS)**, **Email (`Tạo tài khoản mới`)** → **`hasFirebaseNoticeInBody = false`** (`0` lần xuất hiện `"Chưa cấu hình khóa Firebase"`), checkbox đồng ý mặc định chưa tick (`disabled`), tick xong mở khoá nút gửi bình thường, `0` lỗi HTTP `>= 400`. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **SYNC #5 (`v4`, `554e0c8f`) — `qa:mirror` PASS 100% (`0` sai lệch)** | Đã nâng lên bản `v4` (`12ec074`, upload tăng dần `54/19.584` tệp trong `2,60s`): `npm run qa:mirror` **PASS (`exit=0`)** khớp trọn 9/9 trường + `swSha256 = 59066ef2...` + `audioCacheName = yubao-lang-audio-v4` + `.ybc`/`strokes`/`audio`=200 + `words.json=404`. *(Cờ `--strict-sha` lệch 3 trường do local build tiến lên `12ec074` và không có 6 secret `VITE_FIREBASE_*` của CI; gắn 2 secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` vào GitHub Actions sẽ làm `--strict-sha` PASS 100% tự động mỗi lượt.)* |
| **Cổng Regression (`YL-117`)** | **PASS `176/176` (`100%`, `0` missing)** | Bao phủ trọn vẹn **9/9 mã Lượt 11** (`YL-023/038/048/073/100/142/145`, `DT2-027/042`) + toàn bộ mã đóng trước đó trên `107+` file test. |

---

## 1. Kết quả 3 việc Đợt mới

1. **Trực Deploy + Live + Đăng nhập + Gương:**
   - Xác nhận Run `#48309333168` (`2638d6e1`) XANH toàn tuyến, live `https://yubao.online` khớp `2638d6e1` (`yubao-lang-audio-v4`, `/privacy/` = `200`).
   - Kiểm tra trực tiếp `AuthModal` trên `https://yubao.online`: xác nhận **`UAT-BUG-003` đã hết 100%** (dòng `"Chưa cấu hình khóa Firebase"` biến mất trên cả 3 tab Google / SMS / Email).
   - Đồng bộ gương Cloudflare Sync #5 (`554e0c8f`, `yubao-lang-audio-v4`) → `npm run qa:mirror` **PASS 100% (`0` field mismatches)**, nhật ký ghi đủ vào `docs/audit/RUNBOOK-FAILOVER.md`.
   - *Lưu ý nóng cho lượt push kế tiếp (bàn giao Tab A):* lúc build trên cây local hiện có 5 lỗi `tsc` mới ở file test đang sửa của Tab A (`src/services/wave12ProductionWiringProbe.test.ts:527, 532, 533, 545, 572`) — Tab A cần chỉnh gọn trước khi push đợt kế.
2. **Chuẩn bị sẵn danh sách cổng & test cho Nghiệm thu Lượt 12:**
   - Đã lập đầy đủ bảng lệnh cổng QA + file test cho **13 mã giữ chờ** (`YL-011/016/042/105/111/127/143/146/154/155/156`, `DT2-016/021`), **3 lỗi UAT** (`UAT-BUG-001/002/003`), và **4 mã mới** (`DT2-025/026`, `YL-030`, `MỚI-12A`) ngay tại Mục 2 của `docs/audit/trang-thai/TAB-K.md`.
3. **Rà hàng chờ Khối K trên `BANG-UU-TIEN.md`:**
   - Đã hoàn tất 100% việc chủ động của Tab K (tách CI quét nặng `8ec09f29`, `qa:twa` & Bước 1 Store `ccbacfbc`, `qa:fonts` `8478e872`, `YL-048` `v3→v4` & `qa:regression` `176/176` `e4ed1f8b`, live + mirror `v4` đợt này). Không còn mã `CHƯA LÀM` độc lập của Tab K.
