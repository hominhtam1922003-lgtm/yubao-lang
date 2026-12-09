# BẢNG ƯU TIÊN SỐNG — HÀNG CHỜ `CHƯA LÀM` & BÀN GIAO CHÉO TAB — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật trạng thái bảng**).
- **Ảnh chụp sống đối chiếu:** `docs/audit/BANG-TRANG-THAI.md` tại commit `9352b156` (09/12/2026 ~19:05, sau Wave 9 merge `25c0f5eb`).
- **Tổng quan sổ cái:** **`169 ĐÃ ĐÓNG` · `9 ĐÃ RÚT` · `33 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `27 CHƯA LÀM`** *(giảm thêm **5 mã** so với bản `99f19cf5` — vừa gỡ `YL-011`, `YL-016`, `YL-143`, `DT2-021`, `DT2-042` sang `CHỜ NGHIỆM THU`!)*.

---

## 1. Tóm tắt phân loại 27 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất còn lại)** | **11 mã** | **100% thuộc Khối C (Nội dung)** (+ phối hợp cổng QA Tab K): 2 `Nhỏ` (`DT2-025`, `DT2-026`) · 2 `Vừa` (`YL-017`, `YL-030`) · 7 `Lớn` (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`). |
| **`RÚT` / `HOÃN V2` (trình Gaia duyệt gọn bảng)** | **16 mã** | **5 mã đã phủ hoàn toàn** (`YL-097`, `YL-108`, `YL-129`, `YL-138`, `DT2-020`) · **6 mã trùng/dead code/ô dù** (`YL-019`, `YL-101`, `YL-103`, `YL-104`, `DT2-061`, `DT2-062`) · **5 mã hoãn V2 theo luật chốt** (`YL-031` `D-09`, `YL-032` `D-10`, `DT2-012` `D-14`, `YL-144` `D-08`, `YL-147` phụ thuộc `YL-144`/`D-08` — Tab A đã ghi đề xuất `HOÃN V2` tại `9352b156`). |

---

## 2. Bảng 27 mã `CHƯA LÀM` hiện hành (chấm 3 trục)

### Nhóm A — 11 mã khuyến nghị `LÀM` (đều thuộc Khối C + cổng QA K)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do ưu tiên |
|---|---|---|---|---|---|
| **`DT2-025`** | Biến điệu `一/不` không có quy ước thống nhất trong toàn kho | **C** | `Nhỏ` | Không | Gộp 1 đợt ngắn với `DT2-026`, dứt điểm hoàn toàn quy ước pinyin ZH. |
| **`DT2-026`** | Quy ước thanh trung tính nửa vời | **C** | `Nhỏ` | Không | Gộp cùng `DT2-025` + cắm cổng `verify-content-readings.mjs`. |
| **`YL-030`** | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ | **C + K** | `Vừa` | Không *(`DT2-017/018` đã xử xong)* | Đối chiếu toàn kho IPA EN với CMUdict chuẩn + cắm cổng CI. |
| **`YL-017`** | Hư từ cơ bản ZH bị xếp stage quá cao (nguyên nhân gốc rò rỉ) | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **Nút gỡ gốc** cho `YL-015` và phần nội dung `YL-016` (bàn giao từ Tab A `233ad667`). |
| **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — xếp sau `YL-017`** | Sửa câu ví dụ ZH trên nền từ Stage 1 mới sau `YL-017`. |
| **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Viết lại ví dụ EN sạch 8 khung + sinh lại MP3 EN đúng 1 lần. |
| **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng `DT2-036`** | Làm chung xưởng ví dụ EN với `DT2-036`. |
| **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Viết lại câu ví dụ JA tự nhiên theo đợt stage 1→4. |
| **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(bảo toàn `ageBand` `DT2-004`)* | Lợi thế độc nhất cho người Việt; cổng 2 chiều Unihan. |
| **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH | **C + K** | `Lớn` | Không *(nuôi `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%. |
| **`YL-152`** | Backfill ngữ pháp `GrammarSpotlight` 100% topic + chuyên đề thiếu | **C + B** | `Lớn` | Không *(nối ngay cổng `YL-153` đã có)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có từ `YL-153`. |

### Nhóm B — 16 mã khuyến nghị `RÚT` / `HOÃN V2` (trình Gaia duyệt gọn bảng 1 lượt)

| Phân nhóm | Số mã | Danh sách & căn cứ |
|---|---:|---|
| **Đã phủ hoàn toàn — Đóng gộp ngay** | **5** | `YL-097` *(4/4 cụm con `DT2-024/037/038/041` đã `CHỜ`)* · `YL-108` *(`DT2-068`+`YL-078`+`YL-119`)* · `YL-129` *(`DT2-004`)* · `YL-138` *(`DT2-007`+`YL-140/141`)* · `DT2-020` *(trùng 1-1 `YL-111`)* |
| **Trùng mã / Dead code / Mã ô dù** | **6** | `DT2-061` & `DT2-062` *(dead code do `disableHeartsPenalty: true` 4/4 band, gộp `YL-011` — xem `HO-SO-YL-011-DT2-061-062.md`)* · `YL-019` *(trùng `DT2-036`+`DT2-043`)* · `YL-101` *(gộp `YL-017/015/018`)* · `YL-103` *(trùng `YL-152`)* · `YL-104` *(gộp `DT2-036/043`)* |
| **Hoãn V2 theo luật kiểm toán đã chốt** | **5** | `YL-031` *(`D-09`)* · `YL-032` *(`D-10`)* · `DT2-012` *(`D-14` + `allowLiveAiConversation=false`)* · `YL-144` *(`D-08` + cờ cứng `ENABLE_AUTO_F0_TONE_GRADING=false` `9352b156`)* · `YL-147` *(phụ thuộc cứng `YL-144` & `D-08`)* |

---

## 3. Hàng chờ bàn giao chéo Tab & Thứ tự ăn mã cập nhật (`A / B / C / K`)

> **Quan trọng:** Tab A và Tab B hiện đã **0 còn mã `CHƯA LÀM` mới cần khởi tạo** — toàn bộ công việc còn lại của A, B, K đều là **hàng chờ bàn giao chéo tab** (chi tiết trích dẫn `file:dòng` nằm tại [DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md) Phần B), tuyệt đối không để thất lạc!

### Tab A — Hàng chờ bàn giao ngược & nối sync (không còn mã `CHƯA LÀM` mới)
1. **`YL-156` (nối queue — Cao):** gọi `scheduleAutoCloudSync()` trong `srsEngine.ts` (`recordStudyActivity`) thay cho `triggerBackgroundSync` cũ.
2. **`YL-146` *(bàn giao ngược từ B)* + `YL-155` (nối `backup_v3` — Trung bình):** thêm `anonymousContentTelemetryOptIn` (`db.ts:128`) & `customFsrsWeights`/`fsrsCalibrationReport` (`db.ts:129-143`) vào `SettingsFieldKey` / `MERGEABLE_SETTINGS_FIELDS` (`authService.ts`) / `securityGuard.ts`, và nhúng `weaknessProfile` + `monthlyRollups` (`weaknessProfile.ts:332`) vào `backup_v3`.
3. **`YL-011` *(chờ Gaia chốt PA-1/PA-2)*:** gỡ `buyHeartRefillWithGems` / xử lý `buyStreakFreezeWithGems` ở `srsEngine.ts:471-506` & cập nhật 2 test `DT2-071` (`wave2Cluster2Economy.test.ts`).

### Tab B — Hàng chờ bàn giao UI (không còn mã `CHƯA LÀM` mới)
1. **`YL-156` (Cao — rất ngắn):** gắn `CloudSyncIndicator` vào `src/components/LangShell.ts`.
2. **`YL-011` *(bàn giao mới từ A `da20a8bc`)* (Nhỏ):** xoá 2 khối dead UI Tim ở `DuoLessonScreen.ts:2164-2174` & `LangLessonScreen.ts:1325-1355`, đổi pill `"Không trừ Tim"` (+ cập nhật nút Freeze ở `AppShell.ts:501-502` nếu Gaia chọn PA-1).
3. **`YL-145` (Trung bình):** cắm `appendAttemptEvent()` vào `DuoLessonScreen`/`LangLessonScreen` & dựng `SessionDiagnosticSummary.ts` (≤ 3 điểm yếu + nút drill đích danh).
4. **`YL-155` & `YL-105` (Nhỏ–Trung bình):** hiển thị `getFsrsTelemetrySummary()` trên `#/status`/`#/profile` (`YL-155`) và dựng thẻ UI cho `buildNearSynonymContrastDrill` (`YL-105`).
5. **`YL-143` *(bàn giao mới từ A `e9603549`)* (Lớn — xếp sau UAT iPhone thật `YL-012`):** dựng `ToneContourOverlay.ts` vẽ chồng đường F0 người học nối `stopWithPcm()`.

### Tab C — Hàng chờ bàn giao ngắn + 11 mã `CHƯA LÀM` nội dung
1. **`YL-042` *(bàn giao ngược từ B `512a8bfe`)* (Siêu nhỏ ~10 phút):** dọn nốt 4 dòng dữ liệu chứa `A1–B2` / `N5–N3` tại `src/data/lang/englishCourse.ts:1349, 1430` & `src/data/lang/japaneseCourse.ts:1314, 1396`.
2. **`YL-111` *(bàn giao từ A+B `51bad377`)* (Vừa):** tạo 4 file WOFF2 subset SC+JP + `scripts/verify-font-glyphs.mjs`, gỡ `@fontsource/noto-sans-sc`.
3. **`DT2-025` + `DT2-026`** *(Nhỏ — chốt quy ước `一/不` & thanh nhẹ)* → **`YL-030`** *(Vừa — kiểm toàn bộ IPA EN cùng K)*.
4. **`YL-017`** *(Vừa — nút gỡ gốc hư từ ZH)* → **`YL-016`** *(bàn giao từ A `233ad667` — chỉnh bài đọc ZH vượt cấp)* → **`YL-015`** *(Lớn — câu ví dụ ZH)*.
5. **`YL-143` *(bàn giao mới từ A `e9603549`)* (Vừa):** dựng `scripts/extract-zh-f0-contours.mjs` trích contour F0 mẫu offline.
6. **`DT2-036` + `YL-018`** *(Lớn — viết lại ví dụ EN)* → **`DT2-043`** *(Lớn — thay khung JA 49,9%)*.
7. **`YL-150` → `YL-151` → `YL-152`** *(Lớn — bộ 3 backfill `SPEC-BACKFILL.md`, bảo toàn 100% `ageBand`)*.

### Tab K — Hàng chờ bàn giao cổng CI & phát hành
1. **`YL-048` (Cao — làm ngay trước deploy ra mắt):** nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3` → **`v4`** (`releaseVersion.ts:11`, `sw.js:3`).
2. **`YL-111` (Nhỏ — ngay khi Tab C xuất 4 WOFF2):** cắm `npm run qa:fonts` vào `deploy-pages.yml`.
3. **`YL-146` *(bàn giao từ A `198a106c`)* (Nhỏ):** dựng script định kỳ `scripts/generate-content-anomaly-report.mjs` xuất báo cáo bất thường JSON/Markdown (`D-06`).
4. **`YL-030` & các đợt nội dung Tab C:** cắm cổng đối chiếu IPA EN & cổng cuốn chiếu `DT2-025/026`, `DT2-036/043`, `YL-150/151/152`.
