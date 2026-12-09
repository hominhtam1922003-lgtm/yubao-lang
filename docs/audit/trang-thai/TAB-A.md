# SỔ TRẠNG THÁI RIÊNG — TAB A (ENGINE / DỮ KIỆN / ĐỒNG BỘ)

> **Tuân thủ Luật Bảng Mới:** Tab A chỉ ghi trạng thái, bằng chứng nối production và commit hash vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:07, sau biên bản Lượt 11 `f33e52b4` & chạy probe runtime độc lập `ec639c0e`).
- **Tình trạng hàng chờ Khối A:** **0 mã `CHƯA LÀM`** còn lại trên `BANG-UU-TIEN.md` *(8 mã `LÀM` còn lại 100% thuộc Khối C; 3 mã đề xuất RÚT/HOÃN V2 `DT2-012`/`YL-144`/`YL-147` đã được chốt; `MỚI-12A` đã vá trước kèm test giữ lỗi)*.

---

## 1. Chùm 6 mã nối production từ Lượt 11 — CHỜ NGHIỆM THU LƯỢT 12 (Đã qua Probe Runtime Độc Lập 6/6 PASS)

Tất cả 6 mã dưới đây đã được kiểm chéo bằng bộ probe runtime độc lập `src/services/wave12ProductionWiringProbe.test.ts` (`ec639c0e`, **6/6 PASS**) khởi động đúng các màn hình & móc vòng đời thật của app (`initAuthService`, `installCloudSyncQueueHooks`, `ensureSettings`, `renderDuoLessonScreen`, `renderStoriesScreen`, `mountSessionDiagnosticSummary`, `reviewCard`, `syncCloudProgress`).

| Mã | Trạng thái | Commit | Điểm gọi production thật đã kiểm chứng | Test tự động |
|---|---|---|---|---|
| **YL-105** | **CHỜ NGHIỆM THU** *(trọn vế engine; nội dung `usageNoteVi` chờ C theo `YL-151`)* | `f19ce9ea`, `ec639c0e` | Bổ sung chính thức `WordItem.hanViet?: string` (`src/types/curriculum.ts:28`), bỏ cast lách tại `nearSynonymEngine.ts:275`. Nối `buildNearSynonymContrastDrill()` vào `buildTargetedDiagnosticDrill()` (`src/services/attemptLogService.ts:563, 709`) — chạy thật khi người học bấm nút Drill trên `SessionDiagnosticSummary.ts` (Probe 1 khẳng định bấm nút thật gọi `buildNearSynonymContrastDrill` 1 lần, sinh câu ngữ cảnh `＿＿` 100% trong `taught_set`). | `yl105NearSynonymEngine.test.ts` (**4/4 PASS**) + Probe 1 (**PASS**) |
| **YL-146** | **CHỜ NGHIỆM THU** | `787f0e49`, `920db2fb`, `ec639c0e` | Nối `mergeWeaknessProfileSnapshots()` & `mergeMonthlyAttemptRollups()` vào `authService.ts:447, 819` (`exportFullBackupUnlocked`/`mergeFullBackups`/`applyBackupLocallyUnlocked`); nối `hydrateFlaggedContentItemIds()` → `setFlaggedContentItemIds()` (`weaknessProfile.ts:93`) & `maybeRunDailyAttemptLogCompaction()` vào `initAuthService()` & `appendAttemptEvent()`; đồng bộ `anonymousContentTelemetryOptIn` qua `backup_v3` fail-closed cho hồ sơ trẻ em (`securityGuard.ts`, `srsEngine.ts`, `authService.ts`). Áp trần byte cứng `MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 KB` UTF-8 và đính chính số đo thật (~18–42 KB cho 60 bản ghi, gỡ khai cũ `< 8 KB`). | `yl146BotGd2Engine.test.ts` (**6/6 PASS**) + `yl146TelemetryToggleUi.test.ts` (**2/2 PASS**) + Probe 2 (**PASS**) |
| **YL-155** | **CHỜ NGHIỆM THU** | `2a1ca562`, `404f027a`, `ec639c0e` | Tự nạp `customFsrsWeights` → `applyOptimizedFsrsWeights()` khi khởi động / đổi tài khoản tại `srsEngine.ts:347-349` (`readOrInitSettingsUnlocked` ← `ensureSettings()`) & `saveSettings()` (`:451-453`); tự kích hoạt `maybeAutoRunFsrsOptimization()` → `runAndApplyFsrsOptimization()` trong `reviewCard()` (`:1177, 1275`) khi đạt `>= 1.000` lượt sạch; xuất `getLiveFsrsTelemetrySummary()`; đồng bộ `customFsrsWeights`/`fsrsCalibrationReport` qua `backup_v3`. Đính chính minh bạch trong docstring/code/test: **12/19** trọng số chủ động (`ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES` trong `fsrsOptimizer.ts:42`, 7 trọng số giữ neo mặc định FSRS-5). | `yl155FsrsOptimizer.test.ts` (**4/4 PASS**) + `wave3GradingAndFsrs.test.ts` (**12/12 PASS**) + Probe 3 (**PASS**) |
| **YL-156** | **CHỜ NGHIỆM THU** | `6e301e58`, `ec639c0e` | Nối `scheduleAutoCloudSync()` → `markCloudSyncDirty()` tại `cloudSyncQueue.ts:166` bên trong `installCloudSyncQueueHooks()` (`src/main.ts:52`) lắng nghe bus `onProgressMutated` (`storageGuard.ts`) phát từ 5 đường ghi tiến độ thật: `recordStudyActivity`, `reviewCard`, `saveSettings` (`srsEngine.ts`), `markDuoNodeCompleted` (`mistakeBank.ts`), `markLangStepDone` (`langProgressStore.ts`); tự dọn `dirty` qua `emitCloudSyncSucceeded()` khi sync thành công (0 import vòng). | `yl156CloudBackupAndQueue.test.ts` (**4/4 PASS**) + `yl156SyncIndicatorUi.test.ts` (**4/4 PASS**) + Probe 4 (**PASS**) |
| **YL-016** | **CHỜ NGHIỆM THU** *(trọn vế engine; sửa nội dung 18/32 bài đọc rò rỉ S2 thuộc C sau `YL-017`)* | `cc45c57c`, `ec639c0e` | Nối `hydrateReadingWithRealKnownPercent()` trực tiếp vào `loadStageReadings()` (`src/services/contentLoader.ts:282`), được `StoriesScreen.ts:58-61, 176` và `loadStageBundle()` gọi thật trong app (Probe 5 mở thật `renderStoriesScreen(root)` khẳng định gọi `hydrateReadingWithRealKnownPercent` đủ `>= 28` bài đọc kể cả `r-t5` với `drift = 0`). | `yl016ReadingCoverage.test.ts` (**4/4 PASS**) + Probe 5 (**PASS**) |
| **DT2-021** | **CHỜ NGHIỆM THU** | `87f3609e`, `ec639c0e` | Nối `loadTopicScopedStageBundle(stageId, topicId, { track })` trực tiếp vào đường mở bài học thật tại `src/screens/DuoLessonScreen.ts:265` (thay cặp `loadStageWords`/`loadStageLessons` nguyên khối) + đăng ký `wordIndex` (`stageChunkLoader.ts:70`). Mở Bài 1 Chủ đề 1 chỉ nạp chunk lười `zhStage1Topic1Chunk` (`54.61 kB` / `13.52 kB` gzip trong `dist/assets/`), **0** lệnh fetch tới `stage-1/words.json` và `stage-1/lessons.json`. | `dt2021StageChunkLoader.test.ts` (**2/2 PASS**) + Probe 6 (**PASS**) |

---

## 2. Hạng mục vá bổ sung & mở mới Lượt 12 thuộc Khối A

| Mã / Mục | Trạng thái | Commit | Nội dung & kết quả kiểm chứng |
|---|---|---|---|
| **YL-154(b)+(d)** *(vế engine)* | **CHỜ NGHIỆM THU** | `404f027a`, `163157d9` | Đồng bộ `unitCompletedAt` (giữ mốc hoàn thành sớm hơn) & `retentionCheckDone` (giữ mốc mới hơn) vào `backup_v3` (`securityGuard.ts`, `authService.ts`); đính chính rõ docstring bộ `CURATED_EN_FINAL_CONSONANT_SETS` / `CURATED_JA_DURATION_MINIMAL_PAIRS` là bảng minh hoạ sư phạm theo `SPEC-VONG-HOC` còn bộ sinh bài runtime lọc cứng từ kho Stage 1–4 có MP3 thật (`yl154RetentionAndDrillsEngine.test.ts` **3/3 PASS**, `yl154RetentionWaveformDrillsUi.test.ts` **3/3 PASS**). |
| **MỚI-12A** *(đề xuất Lượt 12 — mở rộng `DT2-018`)* | **CHỜ NGHIỆM THU** *(sẵn sàng đóng ngay khi Gaia mở mã)* | `22807059` | Sửa dứt 3 token IPA Anh-Anh `ɒ` tại `src/services/adaptiveLessonGenerator.ts:77,81` (và hoàn chỉnh câu phiên âm dòng `82`) sang chuẩn General American (`ˈkɔːfi, pliːz`, `ɑːn`, `ˈprɑːdʒɛkt`, `pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər`). Bổ sung cổng giữ lỗi `src/services/dt2018AdaptiveIpaGuard.test.ts` (**2/2 PASS**): quét toàn bộ `src/` (trừ `*.test.ts`), `ɒ` chỉ xuất hiện duy nhất tại `src/data/lang/englishIpaData.ts` và **0** lần trong `src/services/`. |
| **A-4 ổn định test song song** | **XONG** | `f6e6cbb7` | Thêm `vitest.config.ts` (`maxForks: 2`, `testTimeout: 60s`), thêm chặn hủy điều hướng trùng `activeNavHash` trong `src/router.ts`, memoize `detectToneSandhiTip` (`duoSessionGenerator.ts`) và thay `flush()` cứng bằng DOM selector polling. |
| **MỚI-12B** *(nửa engine: `authService.ts` + `securityGuard.ts`)* | **CHỜ MỞ MÃ & PHỐI HỢP TAB K** | — | Chờ Gaia mở mã ở Lượt 12 và thống nhất với Tab K vì 3 assertion trong `blockKReleaseGates.test.ts:416,422` và `webAppSecAttacks.test.ts:151` đang khớp nguyên văn chuỗi cũ của `securityGuard.ts` (xem `HO-SO-MO-MA-LUOT-12.md` Mục 2.2). |

---

## 3. Kiểm chứng cổng tổng gần nhất (Tab A)

- `npx tsc --noEmit`: **0 lỗi** (`TSC_EXIT=0`).
- `npx vite build`: **PASS** (`BUILD_EXIT=0`, có chunk lười `dist/assets/zhStage1Topic1Chunk-*.js`).
- Bộ probe runtime độc lập + toàn bộ test liên quan: **PASS 100%**.
