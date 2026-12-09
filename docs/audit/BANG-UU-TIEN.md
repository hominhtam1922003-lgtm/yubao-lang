# BẢNG ƯU TIÊN SỐNG — SAU LƯỢT 10 / TIỀN LƯỢT 11 — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật trạng thái bảng**).
- **Ảnh chụp sống đối chiếu:** `docs/audit/BANG-TRANG-THAI.md` tại commit `74f2a915` (09/12/2026 ~19:38, sau nghiệm thu Lượt 10 `773784f0` + đính chính `ba74035b`).
- **Tổng quan sổ cái:** **`180 ĐÃ ĐÓNG` · `11 ĐÃ RÚT` · `22 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `25 CHƯA LÀM`** *(giảm thêm **2 mã** so với bản `5cd015a5` vì Gaia đã rút chính thức `DT2-061` & `DT2-062` ở Lượt 10, đồng thời đóng thêm 11 mã lớn gồm `YL-012`, `YL-020`, `DT2-009/018/022/023/024/033/037/038/044`!)*.

---

## 1. Tóm tắt phân loại 25 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất còn lại)** | **11 mã** | **100% thuộc Khối C (Nội dung)** (+ cổng QA Tab K): 2 `Nhỏ` (`DT2-025`, `DT2-026`) · 2 `Vừa` (`YL-017`, `YL-030`) · 7 `Lớn` (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`). |
| **`RÚT` / `HOÃN V2` (trình Gaia duyệt ở `Q8`/`Q9`)** | **14 mã** | **5 mã đã phủ hoàn toàn** (`YL-097`, `YL-108`, `YL-129`, `YL-138`, `DT2-020`) · **4 mã trùng/ô dù** (`YL-019`, `YL-101`, `YL-103`, `YL-104`) · **5 mã hoãn V2 theo luật chốt** (`YL-031` `D-09`, `YL-032` `D-10`, `DT2-012` `D-14`, `YL-144` `D-08`, `YL-147` phụ thuộc `YL-144`/`D-08`). |

---

## 2. Bảng 25 mã `CHƯA LÀM` hiện hành (chấm 3 trục)

### Nhóm A — 11 mã khuyến nghị `LÀM` (đều thuộc Khối C + cổng QA K)

| Thứ tự | Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do xếp hạng |
|---:|---|---|---|---|---|---|
| **1** | **`DT2-025`** | Biến điệu `一/不` không có quy ước thống nhất trong toàn kho | **C** | `Nhỏ` | Không *(`DT2-024` ĐÃ ĐÓNG, `DT2-027` sẵn sàng đóng Lượt 11)* | Gộp 1 đợt ngắn với `DT2-026`, khoá sạch 100% quy ước pinyin ZH. |
| **2** | **`DT2-026`** | Quy ước thanh trung tính nửa vời | **C** | `Nhỏ` | Không | Gộp cùng `DT2-025` + cắm cổng `verify-content-readings.mjs`. |
| **3** | **`YL-030`** | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ | **C + K** | `Vừa` | Không *(`DT2-017/018` đã ĐÃ ĐÓNG)* | Đối chiếu toàn kho IPA EN với CMUdict chuẩn + cắm cổng CI. |
| **4** | **`YL-017`** | Hư từ cơ bản ZH bị xếp stage quá cao (nguyên nhân gốc rò rỉ) | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **Nút gỡ gốc** mở đường cho `YL-015` và phần nội dung `YL-016`. |
| **5** | **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — xếp sau `YL-017`** | Viết lại ví dụ ZH sạch trên nền Stage 1 mới sau `YL-017`. |
| **6** | **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Viết lại ví dụ EN sạch 8 khung + sinh MP3 EN 1 lần *(nhớ trần `Q12` < 20.000 tệp Cloudflare!)*. |
| **7** | **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng `DT2-036`** | Làm chung xưởng ví dụ EN với `DT2-036`. |
| **8** | **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Viết lại ví dụ JA tự nhiên theo đợt stage 1→4. |
| **9** | **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(bảo toàn `ageBand` `DT2-004`)* | Lợi thế độc nhất cho người Việt; cổng 2 chiều Unihan. |
| **10** | **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH | **C + K** | `Lớn` | Không *(nuôi `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%. |
| **11** | **`YL-152`** | Backfill ngữ pháp `GrammarSpotlight` 100% topic + chuyên đề thiếu | **C + B** | `Lớn` | Không *(nối ngay cổng `YL-153` đã có)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có từ `YL-153`. |

### Nhóm B — 14 mã khuyến nghị `RÚT` / `HOÃN V2` (trình Gaia duyệt ở `Q8`/`Q9`)

| Phân nhóm | Số mã | Danh sách & căn cứ |
|---|---:|---|
| **Đã phủ hoàn toàn — Đóng gộp ngay** | **5** | `YL-097` *(3/4 cụm `DT2-024/037/038` đã ĐÃ ĐÓNG, `DT2-041` chờ duyệt Lượt 11)* · `YL-108` *(`DT2-068`+`YL-078`+`YL-119`)* · `YL-129` *(`DT2-004`)* · `YL-138` *(`DT2-007`+`YL-140/141`)* · `DT2-020` *(trùng 1-1 `YL-111`)* |
| **Trùng mã / Mã ô dù** | **4** | `YL-019` *(trùng `DT2-036`+`DT2-043`)* · `YL-101` *(gộp `YL-017/015/018`)* · `YL-103` *(trùng `YL-152`)* · `YL-104` *(gộp `DT2-036/043`)* |
| **Hoãn V2 theo luật kiểm toán đã chốt** | **5** | `YL-031` *(`D-09`)* · `YL-032` *(`D-10`)* · `DT2-012` *(`D-14` + `allowLiveAiConversation=false`)* · `YL-144` *(`D-08` + `ENABLE_AUTO_F0_TONE_GRADING=false` `9352b156`)* · `YL-147` *(phụ thuộc cứng `YL-144` & `D-08`)* |

---

## 3. Thứ tự ăn việc cập nhật cho từng Tab (`A / B / C / K`) — Gồm vá nối production cho mã `CHỜ`

### Tab A — Hàng chờ vá nối production (để đóng nốt nhóm mã giữ `CHỜ` sau Lượt 10)
1. **`YL-156` (P0 — chặn ra mắt):** nối `scheduleAutoCloudSync()` vào `srsEngine.ts` (`recordStudyActivity`) để kích hoạt nhánh dirty/debounce thực tế.
2. **`YL-155` (P1 — theo đính chính Lượt 10 `ba74035b`):** nối gọi `runAndApplyFsrsOptimization()` tự động khi đủ ngưỡng, mở tối ưu đủ **19/19 trọng số**, và đưa `customFsrsWeights`/`fsrsCalibrationReport` vào `authService.ts` `backup_v3` & `securityGuard.ts`.
3. **`YL-146` + `YL-154(b)` (P1 — gom 1 lượt `backup_v3`):** đưa `anonymousContentTelemetryOptIn` (`db.ts:128`), `weaknessProfile`, `monthlyRollups`, `unitCompletedAt`, `retentionCheckDone` vào `authService.ts` (`MERGEABLE_SETTINGS_FIELDS` / `backup_v3`) & `securityGuard.ts`.
4. **`YL-011` (P1 — ngay sau khi Gaia chốt `Q7`):** gỡ `buyHeartRefillWithGems` / xử lý `buyStreakFreezeWithGems` (`srsEngine.ts:471-506`) & cập nhật 2 test `DT2-071`.
5. **`DT2-042` (P2 — vá nhỏ):** kiểm chéo 2 distractor đã chọn trong `langCourseEngine.ts:757` & nối `deduplicateEnWordsByConcept` vào hàng đợi ôn `ReviewScreen`/`srsEngine`.

### Tab B — Hàng chờ nối UI (đã xong `YL-145` & `YL-143` & `YL-011`!)
1. **`YL-156` (P0 — rất ngắn):** gắn `CloudSyncIndicator` vào `src/components/LangShell.ts`.
2. **`DT2-021` (P2 — nhanh):** chuyển `DuoLessonScreen.ts` sang gọi `loadTopicScopedStageBundle()` để hưởng giảm 85,5% payload Topic 1 ở runtime.
3. **`YL-016` (P2 — nhanh):** gọi `hydrateReadingWithRealKnownPercent()` trong `StoriesScreen.ts`.
4. **`YL-154(b)/(d)` + `YL-155` + `YL-105` (P2):** nối `retentionCheck14Day` & `getFsrsTelemetrySummary()` vào `ProfileScreen`/`StatusScreen`, nối 2 drill L1 (`enFinalConsonantDrill`/`jaDurationDrill`) vào `LangLabScreen`, dựng thẻ UI cho `buildNearSynonymContrastDrill` (`YL-105`).

### Tab C — Bàn giao ngắn + 11 mã `CHƯA LÀM` nội dung
1. **`YL-042` *(bàn giao ngược)* (Siêu nhỏ ~10 phút):** dọn 4 dòng dữ liệu `A1–B2`/`N5–N3` (`englishCourse.ts:1349,1430`, `japaneseCourse.ts:1314,1396`).
2. **`YL-111` (Vừa — đang có nháp trong working tree):** hoàn thiện & commit 4 file WOFF2 subset SC+JP + `verify-font-glyphs.mjs`, gỡ `@fontsource/noto-sans-sc`.
3. **`DT2-025` + `DT2-026`** *(Nhỏ)* → **`YL-030`** *(Vừa — IPA EN cùng K)*.
4. **`YL-017`** *(Vừa — nút gỡ gốc ZH)* → **`YL-016`** *(chỉnh bài đọc ZH)* → **`YL-015`** *(Lớn — câu ví dụ ZH)*.
5. **`YL-143` *(bàn giao từ A)*** *(Vừa)*: dựng `scripts/extract-zh-f0-contours.mjs` trích contour F0 mẫu offline.
6. **`DT2-036` + `YL-018`** *(Lớn — EN)* → **`DT2-043`** *(Lớn — JA)* → **`YL-150` → `YL-151` → `YL-152`** *(Lớn — backfill ZH)*.

### Tab K — Hàng chờ phát hành & cổng CI
1. **`YL-048` (P0 — làm ngay khi Gaia đóng `YL-048` Lượt 11):** nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4` (`releaseVersion.ts:11`, `sw.js:3`) — phủ đồng thời cả `DT2-016` & `YL-073`.
2. **`YL-111` (P1 — ngay khi Tab C commit 4 WOFF2):** cắm `npm run qa:fonts` vào `deploy-pages.yml`.
3. **`YL-146` (P2):** dựng script định kỳ `scripts/generate-content-anomaly-report.mjs` (`D-06`).
4. **Hỗ trợ đóng gói Store (`SPEC-DONG-GOI-STORE.md`, khi User chốt `PA-1`):** khoá `.gitignore`, gia cố `sw.js:219`, tạo `public/.nojekyll` + `assetlinks.json` + cổng `npm run qa:twa`.
