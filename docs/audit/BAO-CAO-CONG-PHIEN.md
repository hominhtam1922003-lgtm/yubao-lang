# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:55 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, bàn giao & ma trận cổng Lượt 12 của Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Cổng Nối Dây Mở Rộng

| Kênh | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **2 RUN LIÊN TIẾP XANH TOÀN TUYẾN (`#48313964402` + `#48315608006`)** | Run #1 **`#48313964402`** (`9f91e3ed`): `build: success` + `deploy: success`. Run #2 **`#48315608006`** (`a870568b`): **`build: success` + `deploy: success`**! Đã đồng bộ tiếp `content/prereq-map.json` (`7732f399f118e479`, `prereq:check` PASS) sau `efc0739d` (`YL-017`) để nhịp Push kế không bị lệch DAG. |
| **Live chính (`https://yubao.online`)** | **LIVE KHỚP `a870568b` — PASS `attempt 1/4`** | `verify-live-deploy.mjs --expected-sha a870568b...` **PASS ngay `attempt 1/4`**: `releaseId = yubao-lang-v12:a870568`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `words.ybc=200`. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **SYNC #7 (`18a1bdf5`, `v4`) — `qa:mirror` PASS 100% (`0` sai lệch)** | Build sạch `tsc=0`, upload `65/19.595` tệp (`3,74s`) → `https://18a1bdf5.yubao-lang-mirror.pages.dev`. **`verify-mirror-parity` chuẩn = PASS `exit=0` (`0` sai lệch 9/9 trường**, `swSha256 = 59066ef2...`, `audioCacheName = yubao-lang-audio-v4`, `sampleAudioMp3Status = 200` `11.756 B`). Riêng `--strict-sha` còn đúng 3 trường lệch dự kiến khi build cục bộ (`commitSha` `770696d` tiến trước `a870568`, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI). Đã ghi vào `docs/audit/RUNBOOK-FAILOVER.md`. |
| **Cổng Nối Dây Mở Rộng (`qa:display-toggles`, chặn deploy CI)** | **ĐÃ CẮM ĐỦ 3 LỚP `(a)`/`(b)`/`(c)` — `(b)` PASS · `(a)` & `(c)` ĐANG BẮT ĐỎ ĐÚNG LỖI THẬT!** | `npm run qa:display-toggles` gồm `displayToggleWiringGate.test.ts` (`7` test) + `uatPinyinToggleInstant.test.ts` (`4` test) + `listenTapAndAllKindsPhoneticToggle.test.ts` (`3` test, `4a603a71`):<br>• Tests 1–4 + `uatPinyinToggleInstant` + `listenTapAndAllKindsPhoneticToggle`: **11/11 PASS**.<br>• **Lớp `(b)` (Test 6 — nút `"Về Lộ trình học"` trên màn hình lỗi tải nội dung & lỗi cùng hash `#/path`):** **PASS (`89ms`)**.<br>• **Lớp `(a)` (Test 5 — giữ `Tắt` trong khung PHẢN HỒI sau khi trả lời):** **BẮT ĐỎ** (`expected 1 to be +0` tại `DuoLessonScreen.ts:1720,1807` & `LangLessonScreen.ts:1466,1543`).<br>• **Lớp `(c)` (Test 7 — nút quay lại `✕` về đúng `#/review` / `#/profile` thay vì `#/path`):** **BẮT ĐỎ** (`expected '#/path' to be '#/review'` tại `DuoLessonScreen.ts:423,1520` / `LangLessonScreen.ts:398,1320` / `AppShell.ts:759`).<br>*(Lưu ý CI: cổng này cố tình chặn đỏ deploy cho tới khi Tab B hạ cánh bản vá Lớp `(a)` và Lớp `(c)` theo bàn giao trong `TAB-K.md`!)* |
| **Bộ Cổng Lượt 12 (`HEAD = 770696d7+`)** | **ĐỦ 100% PHẠM VI (13 mã giữ chờ · 3 RÚT V2 · 5 mã mới · 4 UAT · 3-Lang Core Loop)** | Đã bổ sung `listenTapAndAllKindsPhoneticToggle.test.ts` (`3/3` PASS), `threeLangCoreLoopProbe.test.ts` (`4/4` PASS), `YL-017` (`efc0739d` + `prereq-map.json` `7732f399`), `MỚI-12C/12D/12E` (`fb77a536`) và `17c2bc4d` vào ma trận cổng `TAB-K.md` Mục 2. |

---

## 1. Chi tiết xử lý 3 việc Đợt mới

1. **Trực Run CI `#48315608006` (`a870568b`) + Live + Gương Sync #7:**
   - Xác nhận Run `#48315608006` hoàn tất **`build: success` + `deploy: success`** (khóa mốc **2 run liên tiếp xanh toàn tuyến** cùng `#48313964402`).
   - `verify-live-deploy` trên `https://yubao.online` **PASS `attempt 1/4`** tại `a870568b`.
   - Đồng bộ gương Cloudflare Sync #7 (`18a1bdf5`) → `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**; ghi đủ chi tiết `--strict-sha` vào `RUNBOOK-FAILOVER.md`.
   - Đồng bộ sớm `content/prereq-map.json` (`7732f399f118e479`, `prereq:check` PASS) sau `efc0739d` (`YL-017`) của Tab C.
2. **Mở rộng cổng nối dây chặn deploy theo 3 lớp lỗi `(a)`, `(b)`, `(c)`:**
   - Thêm 3 test tự động vào `src/services/displayToggleWiringGate.test.ts` + gộp `listenTapAndAllKindsPhoneticToggle.test.ts` vào `npm run qa:display-toggles` (chặn deploy trong `.github/workflows/deploy-pages.yml`):
     - `(a)` Test 5 bắt đúng lỗi thật Pinyin/IPA/Romaji tự bật lại khi có `.feedback-bar` (`DuoLessonScreen.ts:1720,1807`, `LangLessonScreen.ts:1466,1543`).
     - `(b)` Test 6 xác minh nút khôi phục `"Về Lộ trình học"` bấm được thật trên cả lỗi tải nội dung lẫn lỗi cùng hash `#/path` (**PASS**).
     - `(c)` Test 7 bắt đúng lỗi thật nút quay lại `✕` hardcode `#/path` thay vì về `#/review` / `#/profile` (`AppShell.ts:759`, `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`).
   - Đã ghi bàn giao rõ theo số dòng cho **Tab B** trong `docs/audit/trang-thai/TAB-K.md`.
3. **Chốt bộ cổng Lượt 12 đối chiếu `HEAD` mới nhất (`770696d7+`):**
   - Cập nhật trọn vẹn 13 mã giữ chờ + 3 mã `RÚT V2` + 5 mã mới (`MỚI-12A..E`) + 4 mục UAT + `threeLangCoreLoopProbe` (`4/4`) + `listenTapAndAllKindsPhoneticToggle` (`3/3`) + `YL-017` trong `docs/audit/trang-thai/TAB-K.md` Mục 2.
