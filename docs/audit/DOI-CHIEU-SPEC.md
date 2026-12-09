# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 8 — SAU LƯỢT 10 / TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~19:35) trên cây local tại `HEAD` commit `2a083297` (sau nghiệm thu Lượt 10 `773784f0` + đính chính `ba74035b`: **`180 ĐÃ ĐÓNG · 11 ĐÃ RÚT · 22 CHỜ NGHIỆM THU · 0 ĐANG LÀM · 25 CHƯA LÀM`**).
- **Trọng tâm đối chiếu đợt 8:**
  1. **Trạng thái nối production của Tab A (+ UI Tab B):** `YL-145` & `YL-143` & `DT2-042` & `YL-011` đã nối production thật; đối chiếu rõ các điểm **vẫn 0 điểm gọi production** (`YL-155`, `YL-156`, `DT2-021`, `YL-016`, `YL-154(b)/(d)`, nhánh `backup_v3` của `YL-146`).
  2. **Vá sau Lượt 10 của Tab C:** **`DT2-027`** (`b8faed27`), **`YL-073`** (`0e4f57fc`), **`DT2-016`** (`19e4b75e`), kiểm ngẫu nhiên 200 file kho audio (`89f81494`).
  3. **Cập nhật test của Tab B & Khối K:** **`a2c55323`** (timeout full-suite `YL-020`/`YL-142`), **`58684c0f`** (`YL-143` strict `tsc`), **`831c39e4`** (`qa:regression` **167/167** & tiền kiểm Lượt 11 **189/189**).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.**

---

## Phần A — Đối chiếu trọng tâm Đợt 8 (`2a083297`)

### 1. Chùm nối production của Tab A (+ phối hợp Tab B)

| Mã | Commit trên cây | Nối production thật? | Đã làm đúng SPEC | Điểm lệch / thiếu còn mở (`file:dòng`) |
|---|---|---|---|---|
| **`YL-145`** *(Bot GĐ1)* | `4700d6ca` *(A)* + UI *(B)* | **CÓ — đã nối thật ở 2 màn học!** | `DuoLessonScreen.ts:42, 875` & `LangLessonScreen.ts:34, 782` đã gọi `appendAttemptEvent(...)`; `DuoLessonScreen.ts:1471-1472` & `LangLessonScreen.ts:1267-1268` đã gọi `buildSessionDiagnosticSummary` + `mountSessionDiagnosticSummary` (≤ 3 điểm vấp `D-03`, 0 LLM) | Kiểm `attemptLogService.ts:62` (ghi trực tiếp qua `getDb()` thay vì `safeDbPut` bảo vệ quota `YL-084`) và đối chiếu tiêu chí probe Lượt 10. |
| **`YL-143`** *(Thanh điệu GĐ2 F0)* | `e9603549` *(A)* + **`825998e2`** + **`58684c0f`** *(B)* | **CÓ — đã nối thật vào màn bóc câu!** | `toneF0Core.ts` (359 dòng, 0 ASR `D-07`, 0 mạng `D-13`, 5 trạng thái `unmeasurable`); `ToneContourOverlay.ts:197` đã gắn thật tại `SentenceToneBreakdown.ts:18, 235` nối `stopWithPcm()` + RAM purge; `58684c0f` vá strict `tsc exit 0` | Còn thiếu: (1) script trích contour mẫu offline `scripts/extract-zh-f0-contours.mjs` (bàn giao Tab C); (2) nghiệm thu trên **iPhone thật** (`UAT-06`). |
| **`DT2-042`** *(2 kho EN trùng khái niệm)* | `405172b0` + `734cfc7a` *(A)* | **CÓ — nối vào picker EN** | `enConceptCrossRef.ts` (220 dòng) đã nối thật vào `src/services/langCourseEngine.ts:36, 757` (`areEnWordsSameConcept(target.text, w.text)`) + sửa strict `tsc` ở `734cfc7a` | **3 lệch nhỏ:** (1) `SO-LOI-DOT-2` ghi **16 cặp**, code khai báo **13 cặp**; (2) `langCourseEngine.ts:757` chưa kiểm chéo 2 distractor đã chọn với nhau; (3) `deduplicateEnWordsByConcept` có `0` điểm gọi trong `ReviewScreen`/`srsEngine`. |
| **`YL-011`** *(Chính sách 0 phạt Tim)* | `da20a8bc` *(A)* + `b734b328` *(B)* | **CÓ — nối đủ 3 màn** | `learningPenaltyPolicy.ts` nối vào `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `AppShell.ts:562` + test DOM 96 dòng; `DT2-061`/`DT2-062` **đã được Gaia rút ở Lượt 10 (`773784f0`)**! | Chỉ còn chờ Gaia chốt `Q7` gỡ nốt 2 hàm gem sink cũ `DT2-071` (`srsEngine.ts:471-506`, `AppShell.ts:501-502`) & cập nhật 2 test `DT2-071`. |
| **`YL-155`** *(FSRS Optimizer — đính chính `ba74035b`)* | `64ae8027` *(A)* | **CHƯA nối optimizer vào production!** | Ghi `fsrsReviewLog` 100% lượt ôn qua `safeDbPut` (`srsEngine.ts:1108-1138`) + cổng cứng `< 1.000` lượt + holdout 80/20 | **LỆCH CHÍNH (khớp đính chính `ba74035b`):** (1) `runAndApplyFsrsOptimization()` (`srsEngine.ts:1061`) có **`0` điểm gọi production**; (2) tối ưu `12/19` trọng số thay vì đủ 19 trọng số; (3) `customFsrsWeights`/`fsrsCalibrationReport` chưa vào `authService.ts` `backup_v3`; (4) chưa hiển thị `getFsrsTelemetrySummary()` trên UI. |
| **`YL-156`** *(Bản sao tiến độ ngoài máy)* | `508a6a89` *(A)* + `4bd75702` *(B)* | **CHƯA nối `scheduleAutoCloudSync` vào production!** | `installCloudSyncQueueHooks()` ở `main.ts:52`, `CloudSyncIndicator` ở `AppShell`/`Profile`, banner sau Bài 1, vá `Date` FSRS | **LỆCH CHÍNH (khớp probe Lượt 10):** (1) `scheduleAutoCloudSync` & `markCloudSyncDirty` (`cloudSyncQueue.ts:117`) có **`0` điểm gọi production** trong `srsEngine.ts`/`src/screens/*.ts`; (2) `LangShell.ts` chưa gắn `CloudSyncIndicator`. |
| **`YL-146`** *(Bot GĐ2)* | `198a106c` *(A)* + `42c88d0c` *(B)* + `9352b156` *(A)* | **Nối một phần (`ProfileScreen` đã nối, `backup_v3` CHƯA nối)** | `ProfileScreen.ts:5, 88` đã gọi `compactOldAttemptLogs()` + công tắc `[data-pr-toggle-telemetry]` (probe 9/9 hồ sơ trẻ `false`); `db.ts:128` thêm `anonymousContentTelemetryOptIn` | **LỆCH CHÍNH:** `authService.ts` & `securityGuard.ts` chưa đưa `anonymousContentTelemetryOptIn`, `weaknessProfile`, `monthlyRollups` vào `backup_v3`; thiếu script `generate-content-anomaly-report.mjs` (Tab K). |
| **`DT2-021`** *(Tách tải stage)* | `cd7bc509` *(A)* | **CHƯA nối vào màn hình!** | `zhStage1Topic1Chunk.json` (`53,2 KB` giảm `> 85%`) + `stageChunkLoader.ts:53` | `loadTopicScopedStageBundle()` có **`0` điểm gọi trong `src/screens/*.ts`** (`DuoLessonScreen` vẫn nạp `stage-1` nguyên khối); mới tách đúng Chủ đề 1 ZH. |
| **`YL-016`** *(Bài đọc ZH & `knownPercent`)* | `233ad667` + `734cfc7a` *(A)* | **CHƯA nối vào màn hình!** | `readingCoverage.ts` (206 dòng, 0 lỗi TS) đo đủ 32 bài đọc thật | `readingCoverage.ts` có **`0` điểm gọi trong `StoriesScreen.ts`/`contentLoader.ts`**; phần sửa bài đọc ZH rò rỉ S2 chờ Tab C sau `YL-017`. |
| **`YL-154(b)/(d)`** *(Retention 14 ngày & 2 drill L1)* | Engine A | **CHƯA nối vào UI & `backup_v3`!** | `retentionCheck14Day.ts`, `enFinalConsonantDrill.ts`, `jaDurationDrill.ts` + test 3/3 PASS | `0` điểm gọi trong `ProfileScreen`/`LangLabScreen` (chờ B); `unitCompletedAt`/`retentionCheckDone` chưa có trong `authService.ts` `backup_v3` (`SPEC-VONG-HOC` §5.1.2). |

---

### 2. Vá sau Lượt 10 của Tab C (`DT2-027`, `YL-073`, `DT2-016`, kiểm kho 200 mẫu)

| Mã | Commit | Mức khớp SPEC / Tiêu chí | Bằng chứng đo thật | Lệch còn lại |
|---|---|---|---|---|
| **`DT2-027`** *(Track `nang-cao` & `儿` hoá)* | **`b8faed27`** | **~100% — SẴN SÀNG ĐÓNG LƯỢT 11** | Đã sửa nốt 9 vị trí `"er"` trung tính tách rời (`w-324`, `w2-176`, `w2-272`, `w2-291`, `w2-299`, `w2-303`, `w3-187`, `w4-227`, `w4-237` → gắn liền `-r`); mở rộng `DT2027_NONSTANDARD_ERHUA` trong `scripts/verify-content-readings.mjs` (+23/-5) & test gieo lỗi `audioBlockGates.test.ts` (+15); quét lại toàn bộ **17.731** trường pinyin trên 41 file ZH: **`erhuaErrors = 0`, `sepErCount = 0`, `sepRCount = 0`**, `qa:readings` 18/18 PASS, `audioBlockGates` 15/15 PASS. | **0 lệch.** |
| **`YL-073`** *(Đa âm ZH / kanji JA)* | **`0e4f57fc`** | **~100% — SẴN SÀNG ĐÓNG LƯỢT 11** | Sinh lại `脏` (`w4-097`) đạt Tone-4 rơi `-7.55 st`, kiểm `了`/`的` trong câu ngữ cảnh, đủ **45/45 PASS**. | **0 lệch.** |
| **`DT2-016`** *(Từ đơn ZH)* | **`19e4b75e`** | **~100% — SẴN SÀNG ĐÓNG LƯỢT 11** | Sinh lại thật 2 file từng trùng MD5 (`二 w-093` & `女士 w-286`) đổi MD5 mới, Whisper `zh` exact PASS, F0 thanh 4 rơi `-2.60 st`. | **0 lệch** *(nhớ bump `SW_AUDIO_CACHE_NAME v4` để máy cũ xả file cũ!)*. |
| **Kiểm kho ngẫu nhiên 200 file** | **`89f81494`** | Bằng chứng độc lập Tab C | Whisper + loudness 200 file ngẫu nhiên: **197/200 PASS**; cập nhật `BAO-CAO-PHIEN-TAB-C.md`. | — |

---

### 3. Cập nhật test của Tab B (`a2c55323`, `58684c0f`) & Khối K (`831c39e4`)

| Commit | Phạm vi thay đổi | Khớp tiêu chuẩn kiểm thử? | Ghi chú |
|---|---|---|---|
| **`a2c55323`** *(Tab B)* | `src/services/yl020CourseCoreQaGate.test.ts` (+2/-2: nâng timeout `20s`/`15s`), `src/services/yl142ToneBreakdownEngine.test.ts` (+2/-2: nâng timeout `15s`) | **KHỚP 100% — KHÔNG giảm assertion** | Chỉ nâng ngưỡng timeout cho 2 bài test nặng chạy song song trong full-suite (quét toàn repo QA & mô phỏng 1.585 câu + 1.000 seed), giữ nguyên 100% điều kiện kiểm chứng. |
| **`58684c0f`** *(Tab B)* | `src/services/yl143ToneContourOverlayUi.test.ts` | **KHỚP 100%** | Dùng đúng literal `'worklet'` của `RecorderPipelineKind` để đạt strict `tsc --noEmit` = 0 lỗi. |
| **`831c39e4`** *(Tab K)* | `src/services/wave10ContentRegressionGates.test.ts` + `CHECKLIST-PHAT-HANH.md` | **KHỚP 100%** | Khóa hồi quy 5 mã `DT2-018/023/027/037`, `YL-023`; `qa:regression` đạt **167/167 (`100%`)**, tiền kiểm Lượt 11 đạt **189/189 (`100%`)**. |

---

## Phần B — Bảng Hàng Chờ Chốt Trước Ra Mắt & Bàn Giao Chéo (tại `2a083297`)

| Ưu tiên | Mã | Tab nhận | Việc chính xác còn thiếu |
|---|---|---|---|
| **P0 (Chặn ra mắt)** | **`YL-048`** | **Tab K** | Nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4` (`releaseVersion.ts:11`, `sw.js:3`) ngay sau khi Gaia duyệt `YL-048` + `DT2-016` + `YL-073` |
| **P0 (Chặn ra mắt)** | **`YL-156`** | **Tab A + Tab B** | Nối `scheduleAutoCloudSync()` vào `srsEngine.ts` (`recordStudyActivity`) & gắn `CloudSyncIndicator` vào `LangShell.ts` |
| **P1** | **`YL-155` + `YL-146` + `YL-154(b)`** | **Tab A** | (1) Gọi `runAndApplyFsrsOptimization()` tự động khi đủ ngưỡng & mở đủ 19 trọng số (`YL-155`); (2) đưa `anonymousContentTelemetryOptIn`, `weaknessProfile`, `monthlyRollups`, `customFsrsWeights`, `fsrsCalibrationReport`, `unitCompletedAt`, `retentionCheckDone` vào `authService.ts` `backup_v3` & `securityGuard.ts` |
| **P1** | **`YL-011`** | **Tab A** *(sau Gaia chốt `Q7`)* | Xử lý 2 hàm gem sink cũ `DT2-071` (`srsEngine.ts:471-506`) & 2 test `wave2Cluster2Economy.test.ts` |
| **P1** | **`YL-042`** | **Tab C** *(bàn giao ngược)* | Dọn 4 dòng dữ liệu tồn dư `A1–B2`/`N5–N3` (`englishCourse.ts:1349,1430`, `japaneseCourse.ts:1314,1396`) |
| **P1** | **`YL-111`** | **Tab C + Tab K** | Commit bộ 4 file WOFF2 subset + `verify-font-glyphs.mjs` (đang có nháp trong working tree) & cắm `npm run qa:fonts` |
| **P2** | **`DT2-021` / `YL-016` / `YL-154(b/d)`** | **Tab B** | Nối `loadTopicScopedStageBundle()` (`DuoLessonScreen`), `hydrateReadingWithRealKnownPercent()` (`StoriesScreen`), `retentionCheck14Day` (`ProfileScreen`), 2 drill L1 (`LangLabScreen`), `getFsrsTelemetrySummary()` (`ProfileScreen`/`StatusScreen`) |
| **P2** | **`YL-143` / `YL-146`** | **Tab C + Tab K** | `scripts/extract-zh-f0-contours.mjs` (C) & `scripts/generate-content-anomaly-report.mjs` (K) |
