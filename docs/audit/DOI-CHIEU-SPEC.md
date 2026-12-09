# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 10 — HẬU LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~19:56) trên cây local tại `HEAD` commit `e246f071` *(đối chiếu kèm báo cáo cổng Tab K trên `origin/main = f33e52b4` / CI Run `#48304802447`)*.
- **Trọng tâm đối chiếu Đợt 10:**
  1. **Chùm nối production toàn diện của Tab A:** **`YL-105`**, **`YL-146`**, **`YL-155`**, **`YL-156`**, **`YL-016`**, **`DT2-021`** *(kèm `YL-154(b)` `backup_v3`, `DT2-042` cross-distractor, `f6e6cbb7` ổn định Vitest full-suite & `920db2fb` `tsc=0`)*.
  2. **Chùm mở khoá deploy của Tab K:** chẩn đoán `Run #48304802447`, điểm chặn duy nhất còn lại ở Bước `#15`, và trạng thái nâng `SW_AUDIO_CACHE_NAME v3 → v4` sau khi Gaia đóng `YL-048` ở Lượt 11 (`f33e52b4`).
  3. **Bàn giao nhanh từ Tab B & C trong cùng nhịp:** `YL-042` dữ liệu (`da9ccd69`), `YL-030` IPA EN (`e61da982`), `DT2-026` thanh trung tính (`d862ed16`), `YL-143` F0 manifest (`541b92a5`), và `SPEC-DONG-GOI-STORE` UI (`5d75a36f`).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.**

---

## Phần A — Đối chiếu chùm nối production của Tab A (`YL-105 / 146 / 155 / 156 / 016`, `DT2-021`)

| Mã | Commit trên cây | Nối production thật? | Khớp tiêu chí nghiệm thu (trích dẫn `file:dòng`) | Điểm lệch / thiếu còn mở |
|---|---|---|---|---|
| **`YL-105`** *(Từ gần nghĩa)* | **`f19ce9ea`** + **`920db2fb`** | **CÓ — ĐÃ NỐI PRODUCTION THẬT!** | (1) `src/types/curriculum.ts:28` đã bổ sung chính thức `hanViet?: string` vào `WordItem` (hết lỗi `tsc` ở `nearSynonymEngine.ts:275`); (2) `buildNearSynonymContrastDrill` (`src/services/nearSynonymEngine.ts:405`) **đã được nối production** tại `src/services/attemptLogService.ts:48, 563, 709` bên trong `buildTargetedDiagnosticDrill()` cho cả ZH & EN/JA; (3) coach tip đã nối trong `duoSessionGenerator`/`langCourseEngine`. | **0 lệch về engine.** Phần nội dung `usageNoteVi` cho 1.091 từ ZH vẫn thuộc phạm vi `YL-151` (Tab C). |
| **`YL-146`** *(Bot GĐ2)* | **`787f0e49`** + **`920db2fb`** | **CÓ — ĐÃ NỐI ĐỦ 100% ENGINE & `backup_v3`!** | (1) `src/services/authService.ts:447, 561, 771-778` đồng bộ đầy đủ `anonymousContentTelemetryOptIn` + `weaknessProfiles` + `monthlyRollups` trong `backup_v3`; (2) `src/services/securityGuard.ts:538-540` & `authService.ts:772` khoá cứng `false` với mọi hồ sơ trẻ em (`fail-closed`); (3) `src/services/weaknessProfile.ts:48, 412` áp trần cứng kép `≤ 60 bản ghi` & `MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 KB` UTF-8 (đính chính trung thực số đo thực 18–42 KB); (4) `authService.ts:1216-1217` & `attemptLogService.ts:182` nối thật `hydrateFlaggedContentItemIds()` → `setFlaggedContentItemIds()` và `maybeRunDailyAttemptLogCompaction()`. | **0 lệch về engine/UI.** *(Cổng anomaly `D-06` đã được Tab K xác nhận phủ qua `qa:anonymity`.)* |
| **`YL-155`** *(FSRS Optimizer)* | **`2a1ca562`** + **`404f027a`** | **CÓ — ĐÃ NỐI KHỞI ĐỘNG + TỰ CHẠY + `backup_v3`!** | (1) Tự nạp `customFsrsWeights` lúc khởi động/đổi tài khoản qua `applyOptimizedFsrsWeights()` tại `src/services/srsEngine.ts:347, 451`; (2) Tự gọi `maybeAutoRunFsrsOptimization()` → `runAndApplyFsrsOptimization()` ngay từ `reviewCard()` (`srsEngine.ts:1158, 1275`) khi đủ `≥ 1.000` lượt sạch; (3) Đính chính minh bạch **`12/19` trọng số chủ động** (`src/services/fsrsOptimizer.ts:43, 360` `ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES`); (4) **`404f027a`** đã đưa `customFsrsWeights` & `fsrsCalibrationReport` vào `backup_v3` (`authService.ts:801-816`, `securityGuard.ts:543-547, 725-726`). | **1 điểm phụ không chặn (Tab B, P2):** `getLiveFsrsTelemetrySummary()` (`srsEngine.ts:1191`) chưa hiển thị lên UI `#/profile` hoặc `#/status`. |
| **`YL-156`** *(Bản sao tiến độ ngoài máy)* | **`6e301e58`** + `4bd75702` *(B)* | **CÓ — ĐÃ NỐI ĐỦ 5 ĐƯỜNG GHI TIẾN ĐỘ!** | `src/main.ts:51` móc `installCloudSyncQueueHooks()`; `src/services/cloudSyncQueue.ts:165-166` lắng nghe `onProgressMutated` → gọi `scheduleAutoCloudSync` → `markCloudSyncDirty` từ đủ **5 đường ghi tiến độ thật**: `srsEngine.ts:463` (`saveSettings`), `:970` (`recordStudyActivity`), `:1273` (`reviewCard`), `mistakeBank.ts:356` (`markDuoNodeCompleted`), `langProgressStore.ts:135` (`markLangStepDone`); dọn cờ `dirty` khi sync thành công; `0` lỗi `tsc`. | **1 điểm nhỏ (Tab B, P2):** `src/components/LangShell.ts` vẫn có `0` tham chiếu tới `CloudSyncIndicator` *(hiện đã gắn ở `AppShell.ts` & `ProfileScreen.ts`)*. |
| **`YL-016`** *(Bài đọc ZH & `knownPercent`)* | **`cc45c57c`** | **CÓ — ĐÃ NỐI PRODUCTION TRONG `contentLoader.ts`!** | `src/services/contentLoader.ts:10, 259, 282` gọi trực tiếp `hydrateReadingWithRealKnownPercent()` ngay bên trong `loadStageReadings()`, tự động cấp `knownPercent` đo bằng máy từ `taught_set` cho `StoriesScreen` và mọi màn hình gọi đọc bài mà không cần sửa từng màn. | **0 lệch về engine.** Phần sửa nội dung các đoạn bài đọc rò rỉ S2 vẫn là phần nội dung bàn giao Tab C (xếp sau `YL-017`). |
| **`DT2-021`** *(Tách tải stage)* | `cd7bc509` + nối `DuoLessonScreen` | **CÓ — ĐÃ NỐI TRỰC TIẾP VÀO `DuoLessonScreen.ts`!** | `src/screens/DuoLessonScreen.ts:65, 265` đã gọi trực tiếp `await loadTopicScopedStageBundle(stageId, topicId, { track })` (`src/services/stageChunkLoader.ts:53`), kích hoạt thật chunk gọn Chủ đề 1 (`zhStage1Topic1Chunk.json`, `53,2 KB`, giảm `> 85%` payload lần tải đầu). | **Ghi nhận phạm vi:** hiện mới tách tĩnh cho Chủ đề 1 Stage 1 ZH; các chủ đề khác rơi mượt về stage bundle chuẩn (đúng phương án tối ưu đường vào Bài 1). |
| **Bổ sung cùng nhịp Tab A (`YL-154b`, `DT2-042`, `A-4`)** | **`404f027a`** + **`8531854f`** + **`f6e6cbb7`** | **CÓ — KHỚP SPEC** | (1) `404f027a`: `unitCompletedAt` & `retentionCheckDone` (`YL-154(b)`) đã vào `authService.ts:728-744` & `securityGuard.ts:568-581, 704-705`; (2) `8531854f`: `DT2-042` đã thêm khử trùng khái niệm chéo giữa 2 distractor trong `pickSmartLangDistractors`; (3) `f6e6cbb7`: cố định `vitest.config.ts:10-16` (`pool: 'forks'`, `maxForks: 2`, `testTimeout: 60_000`) diệt race song song. | **2 ghi chú nhỏ:** (a) comment đầu `vitest.config.ts:5-6` ghi `"4 worker / 30s / 20s"` lệch nhẹ với giá trị thực `maxForks: 2 / 60_000 / 30_000` (chỉ là comment); (b) `DT2-042` vẫn giữ 13 cặp cứng vs 16 cặp ghi trong sổ cũ & chưa nối `deduplicateEnWordsByConcept` vào `ReviewScreen`. |

---

## Phần B — Đối chiếu chùm Mở khoá Deploy của Tab K (`origin/main = f33e52b4` / `Run #48304802447`)

| Hạng mục kiểm tra | Trạng thái đo thực tế | Khớp tiêu chí nghiệm thu / Phát hành? | Lệch / Điểm chặn chính xác (`file:dòng`) |
|---|---|---|---|
| **CI Bước `#1–#14`** (`deploy-pages.yml`) | **XANH 100%** trên `Run #48304802447` (`qa:regression` Lượt 11 `166/166` = `100%`, `qa:fonts` + `qa:fonts:dist` tại `deploy-pages.yml:49,66`, `domChaosAllScreens` `4/4` sau `2735f1c2`) | **KHỚP 100%** | 0 lỗi ở Bước `#1–#14`. |
| **CI Bước `#15` (`npm test` — lỗi 1/2: `wave4BlockKGates.test.ts:61`)** | Tab K đã cô lập & sửa ngay trong phiên làm việc (copy động toàn bộ `public/icons/` thay vì danh sách cứng 4 file cũ sau khi Tab B thêm `icon-180.png` & `icon-512-maskable.png` tại `5d75a36f`) → `3/3 PASS` | **KHỚP** *(chờ commit/push cùng đợt)* | Không còn chặn sau khi commit bản vá của Tab K. |
| **CI Bước `#15` (`npm test` — lỗi 2/2: `blockKReleaseGates.test.ts:353` — cổng `DT2-050`)** | **CHẶN DEPLOY HIỆN TẠI (thuộc Tab B):** kiểm trực tiếp trên đĩa xác nhận `src/screens/ProfileScreen.ts:110` (thêm từ `888799f5` `YL-154(b)`) đang viết `const words = await loadStageWords(stage).catch(() => []);` — nuốt lỗi nạp nội dung im lặng, vi phạm đúng cổng chống hồi quy `DT2-050`. | **LỆCH — CHẶN DEPLOY** | **Bàn giao rõ Tab B:** đổi đúng 1 dòng `ProfileScreen.ts:110` sang `loadWithVaultFallback(...)` (giống các màn hình khác) → toàn bộ `106/106` file (`437/437` test) sẽ XANH 100%. |
| **Nâng `SW_AUDIO_CACHE_NAME` từ `v3 → v4` (mở khoá sau khi `YL-048` ĐÃ ĐÓNG Lượt 11 `f33e52b4`)** | Kiểm trực tiếp trên đĩa: `src/config/releaseVersion.ts:11` (`SW_AUDIO_CACHE_NAME = 'yubao-lang-audio-v3'`) và `public/sw.js:3` (`AUDIO_CACHE = 'yubao-lang-audio-v3'`) **CHƯA được nâng lên `v4`**. | **CHƯA THỰC HIỆN (ĐÃ HẾT CHẶN)** | **Việc của Tab K:** ngay sau khi kéo `f33e52b4` (xác nhận `YL-048` ĐÃ ĐÓNG), nâng cả 2 hằng sang `'yubao-lang-audio-v4'` để xả cache MP3 cũ trên máy người dùng khi bản mới lên live! |
| **Đồng bộ bản live `yubao.online` ↔ Gương `yubao-lang-mirror.pages.dev`** | `yubao.online` vẫn ở `374328e` (`17.820` MP3, `/privacy=404`); gương ở `89f8149` (`17.837` MP3, `/privacy=200`). | **CHỜ DEPLOY XANH** | Ngay khi Tab B vá `ProfileScreen.ts:110` + Tab K commit `wave4BlockKGates` & bump `v4` + User merge/Push origin → CI deploy xanh → Tab K chạy `qa:live --expected-sha HEAD` + đồng bộ gương chốt `qa:mirror --strict-sha`. |

---

## Phần C — Chùm commit bổ sung mới hạ cánh cùng nhịp (đối chiếu nhanh cho Lượt 12)

| Mã / Commit | Tab | Mức khớp & Ghi chú |
|---|---|---|
| **`YL-042` (`da9ccd69`)** | **C** | Đã hoàn tất bàn giao ngược: dọn sạch chuỗi `CEFR`/`JLPT` nền trong dữ liệu EN/JA/foundation + cổng QA cứng = `0` lỗi → gỡ điểm treo cuối cùng của `YL-042`! |
| **`YL-143` (`541b92a5`)** | **C** | Đã hoàn tất bàn giao script offline YIN F0 reference contour extractor + 4 manifest Stage 1–4 (`1.591/1.591` mục) → gỡ thiếu sót kỹ thuật cuối của `YL-143` (chỉ còn UAT máy thật iPhone `UAT-07`). |
| **`DT2-026` (`d862ed16`) & `YL-030` (`e61da982`)** | **C** | Hoàn tất tiếp 2 mã `LÀM` hàng đầu của `BANG-UU-TIEN.md`: `DT2-026` thống nhất 509 mục thanh trung tính + cổng 25 luật (`0/17.731`); `YL-030` kiểm 1.314/1.314 IPA EN (100% CMUdict+Oxford), sửa 2 mục & gia cố cổng phoneme → sẵn sàng Gaia nghiệm thu Lượt 12! |
| **`SPEC-DONG-GOI-STORE` UI (`5d75a36f`)** | **B** | Hoàn tất phần manifest PWA/TWA, `icon-180.png`, `icon-512-maskable.png`, splash & install UX (cần đi kèm bản vá `wave4BlockKGates.test.ts:61` của Tab K). |

---

## Phần D — Hàng chờ ngắn nhất để MỞ KHOÁ DEPLOY LÊN `yubao.online` NGAY

1. **Tab B (5 phút — P0 chặn deploy):** sửa đúng 1 dòng `src/screens/ProfileScreen.ts:110` (`loadStageWords(stage).catch(() => [])` → `loadWithVaultFallback(...)`) cho xanh `blockKReleaseGates.test.ts:353` (`DT2-050`).
2. **Tab K (10 phút — P0 chốt bản live):** commit bản vá `wave4BlockKGates.test.ts:61` + nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4` (`src/config/releaseVersion.ts:11`, `public/sw.js:3`).
3. **User:** bấm **Pull & Push origin** → đợi CI xanh `15/15` bước → Tab K kiểm `qa:live` + đồng bộ gương `--strict-sha` → tiến hành [CHECKLIST-UAT.md](CHECKLIST-UAT.md) trên điện thoại thật.
