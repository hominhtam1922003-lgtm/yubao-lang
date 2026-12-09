# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 5) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~18:45) trên cây local tại `HEAD` commit `198a106c`.
- **Trọng tâm đối chiếu đợt 5:** Chùm 5 engine lớn Tab A vừa hạ cánh — **`YL-142`** (`121d2d43`), **`YL-145`** (`4700d6ca`), **`YL-146`** (`198a106c`), **`YL-155`** (`64ae8027`), **`YL-156`** (`508a6a89` + `4bd75702` Tab B) — kèm cập nhật trạng thái vá lệch của **`YL-100` UI** (`4e11ed10`), **`YL-111` UI** (`51bad377`), **`YL-141`** (`73c6bdf9`), và **`YL-048` cache `v4`**.
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự kiểm định độc lập và quyết định trên `BANG-TRANG-THAI.md`.

---

## Phần A — Tổng hợp nhanh 5 mã trọng tâm đợt 5 + các điểm vừa vá xong

| Mã | Commit trên cây | Mức khớp SPEC | Đã làm đúng trọng tâm | Điểm lệch / thiếu cần Gaia chú ý (`file:dòng`) |
|---|---|---|---|---|
| **`YL-142`** *(Thanh điệu GĐ1)* | **`121d2d43`** *(A)* | **~100% phần engine A** *(~55% tổng mã, chờ UI B)* | `toneBreakdown.ts` (944 dòng): đủ 4 quy tắc biến điệu (`bu-before-t4`, `yi-sandhi` trừ đếm số/thứ tự, `tone3-pair`, `half-third` `'21'`), `alignSentenceSyllables()` xử lý 4 ngoại lệ, `TONE_PAIR_WEIGHTS` 4×4 (ưu tiên `2-3`/`3-2`), 0 dùng ASR (`D-07`), nối vào `translationGrader.ts` & `duoSessionGenerator.ts`, test 174 dòng | **Chờ bàn giao Tab B:** chưa có `ToneContourSvg.ts` (SVG 5 bậc), chưa có UI bóc câu theo âm tiết + phát chậm `0,75×` `preservesPitch=true`, `PinyinLabScreen.ts` chưa bổ sung thẻ Quy tắc 4 (`half-third`) |
| **`YL-145`** *(Bot GĐ1)* | **`4700d6ca`** *(A)* | **~92% phần engine A** *(~55% tổng mã, chờ nối B)* | `db.ts:155, 527` nâng `YUBAO_DB_VERSION = 2` thêm `attemptLog`/`weaknessProfile`/`fsrsReviewLog`; `errorClassifier.ts` (722 dòng) đủ mã 4 tầng (`zh` sâu `D-01`), lọc sạch `untaught`/`seenAnswerRetry`/`flaggedContent`, chéo kỹ năng 14 ngày, ngưỡng 3 lần / 2 buổi cách 30p / ≥ 40%, cấm suy thanh từ ASR (`D-04`); `attemptLogService.ts` (698 dòng) trần cứng ≤ 3 điểm yếu (`D-03`) + test 503 dòng | **3 điểm lệch / chờ nối:** (1) `src/screens/*.ts` hiện có **0 lời gọi `appendAttemptEvent()`** (`DuoLessonScreen`/`LangLessonScreen` chưa đẩy sự kiện runtime vào `attemptLog`); (2) chưa có UI `SessionDiagnosticSummary.ts` (bàn giao Tab B); (3) `attemptLogService.ts:62` ghi qua `getDb()` trực tiếp thay vì qua helper bảo vệ quota `safeDbPut` (`YL-084`) |
| **`YL-146`** *(Bot GĐ2)* | **`198a106c`** *(A)* | **~85% phần engine A** *(~50% tổng mã, chờ nối sync + B + K)* | `weaknessProfile.ts` (555 dòng): 4 trạng thái dài hạn, `mergeWeaknessProfileSnapshots` (< 8 KB, 0 đáp án gõ tự do), `resolveAnonymousContentTelemetryOptIn` khoá cứng `false` với trẻ (`isChildAgeBand`), `detectContentAnomalies` đủ 4 ngưỡng (`≥ 10` người, `≥ 30` lượt, `≥ 15%`, `p < 0,01`); `attemptLogCompactor.ts` (161 dòng) nén sau 90 ngày (`D-05`) + trần 15.000 dòng (`YL-084`) + test 294 dòng | **LỆCH KHỚP NỐI SYNC (`authService.ts`):** `authService.ts` hiện có **0 dòng tham chiếu `weaknessProfile` hoặc `monthlyRollup`** — `backup_v3` chưa nhúng kết quả `mergeWeaknessProfileSnapshots()` dù hàm đã viết sẵn ở `weaknessProfile.ts:332`; cũng chưa gọi `compactOldAttemptLogs()` định kỳ khi boot. Ngoài ra chờ UI công tắc opt-in (Tab B) và script báo cáo bất thường định kỳ `D-06` (Tab K) |
| **`YL-155`** *(FSRS Optimizer)* | **`64ae8027`** *(A)* | **~92% phần engine A** | `db.ts:128-130, 205, 539` thêm store `fsrsReviewLog` & `customFsrsWeights`/`fsrsCalibrationReport`; `srsEngine.ts:231, 1006-1145` ghi 1 dòng `fsrsReviewLog` qua `safeDbPut` cho 100% lượt ôn (gắn `clean: false` nếu `untaught`/`seenAnswerRetry`); `fsrsOptimizer.ts` (512 dòng) khoá cứng `< 1.000` lượt sạch, split 80/20, L2 gradient descent 19 trọng số, chỉ nhận khi **cả `logLoss` & `rmse` holdout đều cải thiện**, `getFsrsTelemetrySummary()`, test 258 dòng | **LỆCH KHỚP NỐI SYNC (`authService.ts`):** `authService.ts` có **0 dòng tham chiếu `customFsrsWeights` hay `fsrsCalibrationReport`** — 2 trường mới của `SettingsRecord` chưa được thêm vào `MERGEABLE_SETTINGS_FIELDS` & `securityGuard.ts` (`SPEC-VONG-HOC.md` §5.1.3). Ngoài ra chưa có UI hiển thị `getFsrsTelemetrySummary()` trên `#/status` hoặc `#/profile` |
| **`YL-156`** *(Bản sao tiến độ ngoài máy)* | **`508a6a89`** *(A)* + **`4bd75702`** *(B)* | **~82% tổng A+B** *(có 1 đường nối quan trọng bị hở!)* | `cloudSyncQueue.ts` (300 dòng): debounce 3s, cờ `yubao-sync-dirty-v1`, retry `online` + `visibilitychange` + backoff `5s→30s→120s`, chặn 0 `rawTypedAnswer`/`attemptLog`/PCM; `main.ts:52` gọi `installCloudSyncQueueHooks()`; `securityGuard.ts` vá `Date` FSRS + test 2 máy (232 dòng); `CloudSyncIndicator.ts` (102 dòng) + `AppShell:297` + `Profile:177` + nhắc mềm sau Bài 1 trên `Duo`/`Lang` + test DOM 182 dòng | **2 LỆCH QUAN TRỌNG:** (1) **Quét toàn bộ `src/screens/*.ts` và `srsEngine.ts` có `0` lời gọi `scheduleAutoCloudSync()`!** Mọi màn hình vẫn đi qua `triggerBackgroundSync()` cũ ở `authService.ts:1069` nên hàng đợi dirty/backoff mới của `cloudSyncQueue.ts` chưa được kích hoạt lúc người học xong bài! (2) **`src/components/LangShell.ts` có `0` dòng `CloudSyncIndicator`** (màn học EN/JA thiếu chỉ báo 4 trạng thái theo `SPEC-VONG-HOC.md` §5.2.2) |

### Cập nhật trạng thái các mã từng báo lệch ở Đợt 4 (`5991c1de`)

| Mã | Tiến triển mới nhất tại `198a106c` | Trạng thái lệch hiện tại |
|---|---|---|
| **`YL-100`** | **ĐÃ VÁ XONG LỆCH LỚN NHẤT:** Tab B commit `4e11ed10` nối trọn `MockTestScreen.ts` vào `buildMockExamBlueprint` + `gradeMockExamAttempt` + toggle xem lại đáp án + test DOM 141 dòng! | **~98% khớp SPEC** (đủ cả 2 tầng A+B). |
| **`YL-141`** | Tab B bổ sung test `73c6bdf9` chứng minh `recordPrivacyConsent` ghi xuống `SettingsRecord` cho cả Google & Email. | **~99% khớp SPEC** (chỉ còn hộp thư & chủ thể thật ngoài code). |
| **`YL-111`** | Tab B hoàn tất phần CSS `--ac-font-ja` & DOM `lang="zh-Hans"/"ja"` (`51bad377`). | Chờ Tab C xuất 4 file WOFF2 subset + `npm run qa:fonts` (và Tab K cắm CI). |
| **`YL-048`** | Chưa có commit nâng cache mới. | **VẪN CHƯA VÁ:** `src/config/releaseVersion.ts:11` & `public/sw.js:3` vẫn là **`'yubao-lang-audio-v3'`**. |
| **`YL-154`** | Trong working tree đang có 4 file untracked của Tab A (`retentionCheck14Day.ts`, `enFinalConsonantDrill.ts`, `jaDurationDrill.ts`, test) chưa commit. | Phần `(a)` đã xong (`7d95413c`/`7c85db91`); phần `(b)/(d)` đang làm dở chưa commit — chưa đưa vào đối chiếu chốt. |

---

## Phần B — Chi tiết đối chiếu 5 engine Tab A đợt 5 (trích dẫn `file:dòng`)

### 1. `YL-142` — Module Thanh Điệu GĐ1 (`SPEC-THANH-DIEU.md` §2) — Commit `121d2d43`
- **Khớp SPEC (100% phần engine Tab A):**
  1. `src/services/toneBreakdown.ts:23-72, 319-430`: định nghĩa chính xác `ToneDigit`, `ToneContourShape` (`'55'|'35'|'214'|'21'|'51'|'dot'|'none'`), `SandhiRuleId` và thực thi đủ **4 quy tắc biến điệu** (`bu-before-t4` `:342`, `yi-sandhi` `:353, 363` có trừ chuỗi đếm số/thứ tự, `tone3-pair` `:380`, `half-third` `:398` trả contour `'21'`).
  2. `src/services/toneBreakdown.ts:447-640`: `alignSentenceSyllables()` xử lý cả `儿` hoá, token Latin, ngoặc kép/chấm lửng và fallback `pinyin-pro` kèm cờ `aligned`.
  3. `src/services/toneBreakdown.ts:697-830`: `ALL_20_TONE_PAIRS`, `TONE_PAIR_WEIGHTS`, `selectWeightedTonePairWord()`, `pickConfusableTonePairDistractors()` — nối vào `duoSessionGenerator.ts` (+70 dòng) và đồng bộ biến điệu sang `translationGrader.ts` (+31 dòng); 0 kết nối ASR `speechScore` (`D-07`).
- **Lệch / Thiếu (bàn giao Tab B chưa thi công):**
  - Chưa có `src/components/ToneContourSvg.ts`, chưa có UI bóc câu theo âm tiết với `preservesPitch = true` ở tốc độ `0,75×`, và `src/screens/PinyinLabScreen.ts` chưa bổ sung thẻ Quy tắc 4 (`half-third`) + SVG contour.

### 2. `YL-145` — Bot Theo Dõi Lỗi GĐ1 (`SPEC-BOT-LOI.md` §2) — Commit `4700d6ca`
- **Khớp SPEC (~92% phần engine Tab A):**
  1. `src/services/db.ts:155-245, 513-545`: nâng sạch `YUBAO_DB_VERSION = 2` giữ nguyên `cards`/`progress`/`settings` và thêm 3 store `attemptLog`, `weaknessProfile`, `fsrsReviewLog` đồng bộ cả `createMemoryFallbackDb()`.
  2. `src/services/errorClassifier.ts:20-722`: phủ đủ mã lỗi 4 tầng `<lang>.<skill>.<group>.<detail>` (`zh` 6 trục, `en`/`ja` cơ bản `D-01`), `isCleanLearnerAttempt()` (`:483`) loại trừ `untaught`/`seenAnswerRetry`/`flaggedContent`, `classifyCrossSkillByWordId()` (`:518`) phân loại 3 nhóm chéo kỹ năng 14 ngày, ngưỡng xác nhận điểm yếu thật chuẩn xác (`WEAKNESS_MIN_WRONG_COUNT = 3`, `WEAKNESS_MIN_DISTINCT_SESSIONS = 2`, `DISTINCT_SESSION_GAP_MS = 30 * 60_000`, `WEAKNESS_MIN_WRONG_RATE = 0.4`, `:627-630`).
  3. `src/services/attemptLogService.ts:48-550`: tuân thủ cứng `MAX_SESSION_SUMMARY_WEAKNESSES = 3` (`D-03`), trả đủ `weaknesses`, `improved`, `behaviorHints`, `buildTargetedDiagnosticDrill()` + test 503 dòng.
- **Lệch / Thiếu:**
  1. **Chưa cắm ghi sự kiện runtime:** `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts` có **0 lời gọi `appendAttemptEvent()`** (mới dừng ở tầng engine + unit test; chờ Tab B nối ở 2 điểm cắm bài học cùng `SessionDiagnosticSummary.ts`).
  2. **Lưu ý nhỏ về bảo vệ quota (`YL-084`):** `attemptLogService.ts:62` gọi `db.put('attemptLog', ...)` trực tiếp qua `getDb()` thay vì đi qua `safeDbPut` có cứu quota `QuotaExceededError` như `srsEngine.ts:231`.

### 3. `YL-146` — Bot Theo Dõi Lỗi GĐ2 (`SPEC-BOT-LOI.md` §3) — Commit `198a106c`
- **Khớp SPEC (~85% phần engine Tab A):**
  1. `src/services/weaknessProfile.ts:50-555`: đủ 4 trạng thái dài hạn, `setFlaggedContentItemIds`/`isFlaggedContentItem` treo trọng số mục bị cờ đỏ, `mergeWeaknessProfileSnapshots` (`:332`) giữ gọn `< 8 KB` không chứa đáp án gõ tự do, `resolveAnonymousContentTelemetryOptIn` (`:370-384`) mặc định `false` và khoá cứng `false` với `isChildAgeBand`, `detectContentAnomalies` (`:440-555`) đủ 4 ngưỡng (`≥ 10` người chống tái định danh `YL-137`, `≥ 30` lượt, lệch `≥ 15%`, `p < 0,01`).
  2. `src/services/attemptLogCompactor.ts:21-161`: giữ thô đúng 90 ngày (`D-05`), nén về `monthlyRollups` xoá sạch `chosen`/`promptPreview`/`itemId`, trần an toàn `15.000 → 10.000` chống tràn quota (`YL-084`) + test 294 dòng.
- **Lệch / Thiếu:**
  1. **LỆCH KHỚP NỐI `backup_v3` (`src/services/authService.ts`):** `authService.ts` chưa import `mergeWeaknessProfileSnapshots` (`weaknessProfile.ts:332`) và chưa thêm `weaknessProfile` / `monthlyRollups` vào `LangCloudBackup` (`0` kết quả grep trong `authService.ts`) — hồ sơ điểm yếu dài hạn hiện chỉ nằm cục bộ, chưa đồng bộ theo tài khoản như `SPEC-BOT-LOI.md` §3.2 yêu cầu!
  2. **Chưa có lịch gọi nén tự động:** chưa thấy `main.ts` gọi `compactOldAttemptLogs()` định kỳ khi khởi động app.
  3. **Chờ phối hợp B & K:** UI công tắc opt-in riêng trên `ProfileScreen.ts` (Tab B) và script xuất báo cáo bất thường JSON/Markdown định kỳ `D-06` (Tab K).

### 4. `YL-155` — Hợp Nhất FSRS & Re-Optimize Tham Số (`SPEC-VONG-HOC.md` §4) — Commit `64ae8027`
- **Khớp SPEC (~92% phần engine A):**
  1. `src/services/db.ts:128-130, 205, 244, 539`: thêm store `fsrsReviewLog` và 2 trường `customFsrsWeights?`, `fsrsCalibrationReport?` trên `SettingsRecord`.
  2. `src/services/srsEngine.ts:231, 1006-1145`: mở rộng `safeDbPut` hỗ trợ `'fsrsReviewLog'`; 100% lượt ôn FSRS ghi đúng 1 dòng `fsrsReviewLog`, gắn `clean: false` cho `untaught`/`seenAnswerRetry`; xuất `runAndApplyFsrsOptimization()`.
  3. `src/services/fsrsOptimizer.ts:20-512`: cổng cứng `minCleanSamples: 1000` (từ chối chạy dưới 1.000 lượt sạch), vector 19 trọng số `DEFAULT_FSRS5_WEIGHTS`, time-split 80/20, L2 gradient descent, chấp nhận **chỉ khi `holdoutOpt.logLoss < holdoutDefault.logLoss && holdoutOpt.rmse <= holdoutDefault.rmse`** (`:411-412`), `getFsrsTelemetrySummary()`, test 258 dòng.
- **Lệch / Thiếu:**
  1. **LỆCH KHỚP NỐI `backup_v3` (`src/services/authService.ts` & `src/services/securityGuard.ts`):** 2 trường `customFsrsWeights` và `fsrsCalibrationReport` trên `SettingsRecord` chưa được thêm vào `MERGEABLE_SETTINGS_FIELDS` (`authService.ts`) và `validateAndSanitizeBackup` (`securityGuard.ts`) — trái nhẹ `SPEC-VONG-HOC.md` §5.1.3 (khi chuyển máy, trọng số tối ưu cá nhân chưa đi theo `backup_v3`).
  2. **Chờ UI B:** chưa hiển thị `getFsrsTelemetrySummary()` (bộ tham số đang dùng & tiến độ `X/1.000` lượt ôn) trên `#/status` hoặc `#/profile` (`SPEC-VONG-HOC.md` §4.2.2).

### 5. `YL-156` — Bản Sao Tiến Độ Ngoài Máy (`SPEC-VONG-HOC.md` §5) — Commits `508a6a89` (A) + `4bd75702` (B)
- **Khớp SPEC (~82% cả 2 tầng A+B):**
  1. `src/services/cloudSyncQueue.ts:21-300`: đầy đủ `scheduleAutoCloudSync` (debounce 3s), `SYNC_DIRTY_KEY`, `flushCloudSyncQueueNow`, `installCloudSyncQueueHooks` (`online` + `visibilitychange` + backoff `5s → 30s → 120s`), kiểm định riêng tư chặn 0 `rawTypedAnswer` / `attemptLog` / PCM trong payload; `src/main.ts:52` đã gọi `installCloudSyncQueueHooks()`.
  2. `src/services/securityGuard.ts` (+51 dòng) + `yl156CloudBackupAndQueue.test.ts` (232 dòng): sửa lỗi khôi phục đối tượng `Date` của thẻ FSRS và kiểm chứng E2E 2 máy 0 sai lệch FSRS.
  3. `src/components/CloudSyncIndicator.ts:1-102` + `AppShell.ts:297, 699` + `ProfileScreen.ts:177, 430` + `DuoLessonScreen.ts` + `LangLessonScreen.ts` (`4bd75702`): đủ 4 trạng thái đồng bộ trung thực và lời nhắc mềm sau Bài 1 trên Safari (không chặn trước Bài 1).
- **2 LỆCH QUAN TRỌNG CẦN VÁ TRƯỚC KHI ĐÓNG `YL-156`:**
  1. **LỆCH CHÍNH — `scheduleAutoCloudSync()` có `0` điểm gọi thực tế trong toàn bộ app!**
     - Quét `scheduleAutoCloudSync` trên toàn bộ `src/screens/*.ts` và `src/services/srsEngine.ts` cho kết quả **0 dòng** (chỉ thấy trong `cloudSyncQueue.ts` và file test `yl156CloudBackupAndQueue.test.ts`).
     - Hiện các màn học vẫn đẩy qua `triggerBackgroundSync` cũ ở `authService.ts:1069` mà không đi qua `scheduleAutoCloudSync(...)` → cờ `yubao-sync-dirty-v1`, bộ đếm số thay đổi chờ mạng và lịch retry `visibilitychange` + backoff `5s→30s→120s` của `cloudSyncQueue.ts` **chưa được kích hoạt khi người học hoàn thành bài** (`SPEC-VONG-HOC.md` §5.2.1 yêu cầu nối tại 100% điểm hoàn tất học tập — cách gọn nhất là nối tập trung trong `recordStudyActivity` của `srsEngine.ts` + điểm thoát `ReviewScreen`/`Stories`/`Radio`!).
  2. **LỆCH UI — `src/components/LangShell.ts` chưa gắn `CloudSyncIndicator`:** quét `LangShell.ts` có `0` dòng `CloudSyncIndicator` (`SPEC-VONG-HOC.md` §5.2.2 yêu cầu cả `AppShell.ts`, `LangShell.ts`, `ProfileScreen.ts`), khiến người học đang ở màn Tiếng Anh / Tiếng Nhật không thấy chỉ báo 4 trạng thái đồng bộ trên thanh điều hướng.

---

## Phần C — 4 điểm vá nhanh ưu tiên cao nhất cho Gaia điều phối

| Ưu tiên | Mã | File:Dòng | Việc cần nối/vá | Tab |
|---|---|---|---|---|
| **1** | **`YL-156`** | `src/services/srsEngine.ts` / `src/screens/*.ts`, `src/components/LangShell.ts` | Nối `scheduleAutoCloudSync(reason)` vào `recordStudyActivity` & 100% điểm kết thúc bài học + gắn `CloudSyncIndicator` vào `LangShell.ts` | **Tab A + Tab B** |
| **2** | **`YL-048`** | `src/config/releaseVersion.ts:11`, `public/sw.js:3` | Nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `'yubao-lang-audio-v3'` lên `'yubao-lang-audio-v4'` | **Tab K** |
| **3** | **`YL-146` & `YL-155`** | `src/services/authService.ts`, `src/services/securityGuard.ts`, `src/main.ts` | Đưa `weaknessProfile`/`monthlyRollups` (`YL-146`) và `customFsrsWeights`/`fsrsCalibrationReport` (`YL-155`) vào `backup_v3` & `MERGEABLE_SETTINGS_FIELDS`; gọi `compactOldAttemptLogs()` định kỳ ở `main.ts` | **Tab A** |
| **4** | **`YL-142` / `YL-145` / `YL-146`** | `ToneContourSvg.ts`, `SessionDiagnosticSummary.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `ProfileScreen.ts` | Đợt nối UI Tab B cho 3 engine mới (cắm `appendAttemptEvent` vào 2 màn bài học, dựng bảng sau buổi học ≤ 3 điểm yếu, UI bóc câu thanh điệu & công tắc opt-in `YL-146`) | **Tab B** |
