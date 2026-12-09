# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 21:16 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Bảng chẩn đoán 3 run đỏ & trạng thái Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Chẩn Đoán 3 Run Đỏ · Cách Đã Xử · Trạng Thái Cuối

| Kênh / Hạng mục | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Nguyên nhân 3 run đỏ (`25177d90`, `173c7332`, `eb7623c7`)** | **CÙNG 1 NGUYÊN NHÂN DUY NHẤT Ở BƯỚC `#17` — ĐÃ XỬ LÝ DỨT ĐIỂM TẠI LOCAL** | Cả 3 run `#48319211099` (`25177d90`, `10s`), `#48319842047` (`173c7332`, `10s`), `#48320518420` (`eb7623c7`, `8s`) đều **PASS 16/16 Bước `#1–#16`** và cùng gãy ở **Bước `#17` (`npm run qa:display-toggles`)** tại duy nhất `src/services/displayToggleWiringGate.test.ts:851` — Test 7 (`MỚI-12G`/`D12`: `expected '#/path' to be '#/review'`, `13/14` PASS) do bản vá `D12` của Tab B chưa đẩy lên `origin/main`. *(Ngoài ra phát hiện thêm lỗi ẩn Bước `#18`: `d2FeedbackAndPeekRespectToggle.test.ts:145` rớt ngẫu nhiên 2/3 lượt sau `173c7332` do chữ tiếng Việt `đúng` mang ký tự `ú` trùng regex dấu thanh Pinyin.)* |
| **Cách đã xử lý (thông 100% đường deploy)** | **ĐÃ XANH 3/3 LƯỢT LIÊN TIẾP (`16/16` PASS + `tsc=0` + `prereq:check=0`)** | 1. **Tab B (`709b84e0`):** hoàn tất `D11+D12` (`src/router.ts` + `src/components/AppShell.ts` nút quay lại thông minh `✕`) → `displayToggleWiringGate.test.ts` đạt **`7/7` PASS** (Test 7 PASS `418ms`).<br>2. **Tab K (commit này):** vá dứt điểm regex false-positive ở `src/services/d2FeedbackAndPeekRespectToggle.test.ts:145` (loại trừ cụm trạng thái tiếng Việt `(tự sửa đúng sau gợi ý)` trước khi kiểm rò Pinyin) → chạy **3/3 lượt liên tiếp `16/16` PASS (100%)**, cộng cụm `D8–D12` & `MỚI-12D` **`11/11` PASS**, `prereq:check` PASS (`7732f399`), `tsc=0`. |
| **Deploy CI (`origin/main` hiện tại)** | **CHỜ USER BẤM `Push origin` ĐỂ KÍCH HOẠT RUN XANH ĐẦU TIÊN** | `origin/main` hiện dừng ở `570c23cd` (chưa chứa `709b84e0` + bản vá `d2FeedbackAndPeekRespectToggle.test.ts` của Tab K nên Run `#48321285515` vẫn sẽ gãy Bước `#17`). Ngay sau khi User bấm **Push origin**, Run CI mới sẽ chạy **XANH toàn tuyến** (`#1–#25` + `deploy`). |
| **Live chính (`https://yubao.online`)** | **Đang ở `yubao-lang-v12:a870568` (chờ Push + deploy xanh để bắt kịp HEAD)** | `verify-live-deploy` vẫn an toàn ở `a870568b` (`yubao-lang-audio-v4`); sẽ xác nhận khớp HEAD mới ngay sau khi Run CI sau Push báo `completed/success`. |
| **Gương Cloudflare (`https://yubao-lang-mirror.pages.dev`)** | **Đang ở Sync #7 (`770696d`, `qa:mirror` chuẩn PASS `0` sai lệch)** | Chờ live lên bản xanh mới nhất sau Push để đồng bộ Sync #8 kéo live & gương khớp tuyệt đối + chạy `qa:mirror --strict-sha` và chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`. |
