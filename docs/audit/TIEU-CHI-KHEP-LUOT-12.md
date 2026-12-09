# BẢNG TIÊU CHÍ KHÉP 13 MÃ GIỮ CHỜ CHO NGHIỆM THU LƯỢT 12 — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự phán quyết đóng mã**).
- **Nguồn gốc tiêu chí:** Trích nguyên văn từ biên bản **Nghiệm thu Lượt 11** của Gaia (commit `f33e52b4`, đã đóng 9 mã `YL-023/038/048/073/100/142/145`, `DT2-027/042` và giữ chờ đúng **13 mã** bên dưới).
- **Ảnh chụp đối chiếu thêm trên cây local:** `HEAD = fa52e705` (09/12/2026 ~20:15, cập nhật trọn chùm vá mới nhất: `8408bca0` `DT2-016` đã commit, `3d08b49b` mở khoá CI `ProfileScreen` `DT2-050` + `YL-154`, `163157d9` đính chính `CURATED` `YL-154`, `ec639c0e` probe runtime độc lập 6/6, `e4ed1f8b` nâng `SW v4` & `176/176` regression, `22807059` vá trước `MỚI-12A`, `2638d6e1` vá `UAT-BUG-001` nút gạt Pinyin) để Gaia nhìn nhanh **mã nào đã vá đủ sẵn sàng đóng ngay (9 mã + 3 mã đạt trọn vế engine/UI)** và **mã nào còn thiếu điều kiện thật (1 mã)**.

---

## Tóm tắt nhanh trước khi vào từng mã (13 mã giữ chờ từ Lượt 11)

| Nhóm trạng thái (tại `fa52e705`) | Số lượng | Danh sách mã |
|---|---:|---|
| **Đã vá đủ & ĐÃ COMMIT — Sẵn sàng Gaia kiểm & đóng ngay Lượt 12** | **9 mã** | `YL-011` (`a028abc3`), `YL-042` (`316357c5`+`da9ccd69`), `YL-111` *(đóng gộp `DT2-020`, `377826d1`+`8478e872`)*, `YL-127` (`316357c5`), `YL-146` (`787f0e49`+`ec639c0e`), `YL-155` (`2a1ca562`+`404f027a`+`ec639c0e`), `YL-156` (`6e301e58`+`ec639c0e`), `DT2-016` (`8408bca0`), `DT2-021` (`87f3609e`+`0579936a`+`ec639c0e`) |
| **Đã vá đủ vế engine/UI (0 lỗi CI) — Còn vế nội dung/script phụ tách bạch** | **3 mã** | `YL-016` *(engine đã nối `cc45c57c` + Probe 5 `ec639c0e`; 18 bài đọc S2 thuộc C sau `YL-017`)* · `YL-105` *(engine + `WordItem.hanViet` xong `f19ce9ea` + Probe 1 `ec639c0e`; nội dung `usageNoteVi` thuộc `YL-151`)* · `YL-154` *(UI b/c/d `888799f5` + `backup_v3` `404f027a` + **đã gỡ chặn CI `ProfileScreen` ở `3d08b49b`** + **đã đính chính `CURATED` ở `163157d9`**; chỉ còn script peaks offline `extract-waveform-peaks.mjs` phía Tab C nếu yêu cầu)* |
| **Chưa đủ điều kiện đóng trọn — Còn nối manifest & máy thật** | **1 mã** | `YL-143` *(Tab C đã tạo 4 manifest `f0-contours-s{1..4}.json` tại `541b92a5` & cập nhật `s1` tại `8408bca0`, nhưng **Tab B** chưa nối truyền `referenceContour` vào `SentenceToneBreakdown.ts:235` + còn UAT iPhone thật `UAT-07`)* |

---

## Chi tiết 13 mã giữ chờ từ Lượt 11 (`f33e52b4`)

### 1. `YL-011` — Cơ chế phạt đang bật: trừ tim, hồi tim bằng gem, streak freeze bán gem (`A+B`)
- **Còn thiếu tại Lượt 11:** `AppShell.ts:501-503` vẫn render nút *"Mua Bảo vệ chuỗi (Ngọc)"*, handler `:596-597` vẫn gọi `buyStreakFreezeWithGems` trừ Ngọc thật, và `streakDisplayService.ts:87` vẫn còn tooltip rủ mua (hàm trong `srsEngine.ts` được phép giữ cho tương thích test `DT2-071`).
- **Tình trạng hiện tại (`a028abc3`):** **Tab B ĐÃ VÁ XONG (`a028abc3`)** — gỡ nút `[data-buy-freeze]` + handler gọi `buyStreakFreezeWithGems` khỏi `AppShell.ts`, thay bằng `[data-free-streak-cushion]`, sửa tooltip `streakDisplayService.ts:87`.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Grep `data-buy-freeze` & `buyStreakFreezeWithGems` trong `src/components/AppShell.ts` = `0` kết quả; đọc `src/services/streakDisplayService.ts:87` không còn lời rủ mua Ngọc.
  2. `yl011NoPenaltyUi.test.ts` (`4/4`), `wave2Cluster2Economy.test.ts` (`5/5`), `dt2055To083TabBBatch3.test.ts` (`6/6`) đều PASS.

### 2. `YL-016` — Bài đọc ZH rò rỉ + trường `knownPercent` sai lệch (`A`, nội dung thuộc `C/YL-017`)
- **Còn thiếu tại Lượt 11:** `hydrateReadingWithRealKnownPercent`/`computeRealReadingKnownPercent` có `0` điểm gọi production (`StoriesScreen` vẫn nạp `readings.json` thô chưa hydrate). *(Riêng phần sửa nội dung 18/32 bài đọc rò rỉ S2 thuộc Tab C sau `YL-017`.)*
- **Tình trạng hiện tại (`a028abc3`):** **Tab A ĐÃ VÁ XONG VẾ ENGINE (`cc45c57c`)** — đã nối trực tiếp `hydrateReadingWithRealKnownPercent()` vào `loadStageReadings()` tại `src/services/contentLoader.ts:10, 282`.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `src/services/contentLoader.ts:282`: mọi lời gọi `loadStageReadings()` trả bài đọc có `knownPercent` đã hydrate bằng máy (sai lệch = `0`).
  2. Test hồi quy trong `cc45c57c` + `yl016ReadingCoverage.test.ts` PASS. *(Gaia quyết định đóng vế engine hoặc tách phần viết lại 18 bài đọc S2 vào `YL-017`/`YL-015` của Tab C.)*

### 3. `YL-042` — Điểm tiến bộ gộp 1 số + gán nhãn chứng chỉ giả (`A+B+C`)
- **Còn thiếu tại Lượt 11:** Còn nhãn dải hiển thị thật tại `OnboardingScreen.ts:122,130,138`, `LangLabScreen.ts:584,618,718,762-763`, `foundationCourse.ts:653,656,1146,1149`, và `englishCourse.ts` / `japaneseCourse.ts`.
- **Tình trạng hiện tại (`89872301`):** **Tab B (`2735f1c2` + `316357c5`) & Tab C (`da9ccd69`) ĐÃ COMMIT VÁ SẠCH 100%** — Tab B đã gỡ đủ 5 vị trí JLPT/N5–N4 còn lại trong `LangLabScreen.ts` và siết cổng quét tĩnh `yl042ThreeLayerProgress.test.ts` (`316357c5`), Tab C đã dọn sạch `foundationCourse`/`englishCourse`/`japaneseCourse` (`da9ccd69`); quét trực tiếp trên đĩa = **`0` kết quả**.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Quét độc lập toàn bộ `src/screens/`, `src/components/`, `src/data/` (`foundationCourse.ts`, `englishCourse.ts`, `japaneseCourse.ts`): `0` nhãn dải chứng chỉ giả hiển thị (chỉ còn câu miễn trừ *"không phải chứng chỉ khảo thí"*).
  2. `yl042ThreeLayerProgress.test.ts` (`5/5`) + cổng QA dữ liệu cứng trong `da9ccd69` PASS.

### 4. `YL-105` — Phân biệt từ gần nghĩa (`A`, nội dung `C`)
- **Còn thiếu tại Lượt 11:** (1) `buildNearSynonymContrastDrill` có `0` điểm gọi production; (2) `hanViet` ở `nearSynonymEngine.ts:275` còn là cast lách, `WordItem` chưa có field; (3) phần nội dung `usageNoteVi` của Tab C chưa có.
- **Tình trạng hiện tại (`a028abc3`):** **Tab A ĐÃ VÁ XONG (1) + (2) tại `f19ce9ea`** (`src/types/curriculum.ts:28` có `hanViet?: string`, `src/services/attemptLogService.ts:48, 563, 709` gọi thật `buildNearSynonymContrastDrill` trong `buildTargetedDiagnosticDrill`). Vế (3) nội dung `usageNoteVi` cho 1.091 từ ZH vẫn thuộc `YL-151` (Tab C).
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `src/types/curriculum.ts:28` có `hanViet?: string` không cần cast lách; đọc `src/services/attemptLogService.ts:563, 709` xác nhận drill đã nối vào luồng luyện đích danh thật cho cả ZH & EN/JA.
  2. `tsc --noEmit` = `0` lỗi & bộ test `YL-105` PASS. *(Gaia quyết định đóng vế engine + gắn ghi chú nội dung theo `YL-151`, hoặc giữ chờ tới khi xong `YL-151`.)*

### 5. `YL-111` — Font CJK thiếu glyph *(đóng gộp cùng `DT2-020`)* (`A+B+C+K`)
- **Còn thiếu tại Lượt 11:** Tại snapshot kiểm Lượt 11 chưa có bàn giao của Tab C (`0` file WOFF2 subset, chưa có `scripts/verify-font-glyphs.mjs`).
- **Tình trạng hiện tại (`a028abc3`):** **Tab C (`377826d1`) + Tab K (`8478e872`) ĐÃ HOÀN TẤT 100%** — đủ 4 file `src/assets/fonts/yubao-{zh-sc,ja-jp}-{400,700}.woff2` (`463,17 KB ≤ 550 KB`, `2.253/2.253` ZH + `1.345/1.345` JA = `0` glyph thiếu), gỡ `@fontsource/noto-sans-sc`, cắm cứng `qa:fonts` + `qa:fonts:dist` vào `.github/workflows/deploy-pages.yml:49,66`.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Chạy `npm run qa:fonts` & `npm run build` & `npm run qa:fonts:dist`: `0` missing glyph, tổng kích thước `463,17 KB ≤ 550 KB`, `dist/assets/` có `0` file `noto-sans-sc` cũ và đủ `4` file `yubao-*.woff2`.
  2. Đóng đồng thời cả `YL-111` và `DT2-020`.

### 6. `YL-127` — Phụ huynh hiểu nhầm báo cáo tiến bộ của con (`B`)
- **Còn thiếu tại Lượt 11:** 2 điểm đích danh (`ParentAreaScreen.ts:196-198`, `ForParentsScreen.ts:55`) đã ĐẠT; chỉ giữ chờ đóng đồng bộ cùng `YL-042` khi quét tồn dư nhãn dải trên toàn UI về `0`.
- **Tình trạng hiện tại (`89872301`):** **SẴN SÀNG ĐÓNG CÙNG `YL-042`** sau `2735f1c2` + `316357c5` + `da9ccd69`.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):** Khớp cùng kết quả quét tĩnh `0` tồn dư nhãn dải của `YL-042` + `yl042ThreeLayerProgress.test.ts` (`5/5` PASS).

### 7. `YL-143` — Module thanh điệu GĐ2 — so contour F0 với mẫu (`A+B+C`)
- **Còn thiếu tại Lượt 11:** (1) Tab C chưa có `scripts/extract-zh-f0-contours.mjs` & 4 manifest `public/audio/zh/f0-contours-s{1..4}.json` (overlay đang phải dùng contour tổng hợp Chao); (2) còn chờ nghiệm thu máy thật iPhone theo `SPEC-THANH-DIEU.md` Mục 6.2.
- **Tình trạng hiện tại (`a028abc3`):** **CHƯA ĐỦ ĐỂ ĐÓNG TRỌN** —
  - Tab C **ĐÃ XONG** script & 4 manifest tại `541b92a5` (`public/audio/zh/f0-contours-s{1..4}.json`, `1.591/1.591` mục).
  - **Còn thiếu 2 việc thật:** (a) **Tab B** cần nối đọc/truyền `referenceContour` từ `public/audio/zh/f0-contours-s*.json` vào `mountToneContourOverlay(...)` tại `src/components/SentenceToneBreakdown.ts:235` (hiện dòng `235-239` mới truyền `{ hanzi, pinyin, audio }`, chưa truyền `referenceContour` nên vẫn rơi về contour tổng hợp Chao!); (b) **User** chạy UAT iPhone thật (`UAT-07` trong `CHECKLIST-UAT.md`).
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Kiểm `public/audio/zh/f0-contours-s{1..4}.json` có đủ `1.591` mục thật.
  2. Kiểm `SentenceToneBreakdown.ts:235` (hoặc `ToneContourOverlay.ts`) đã nạp và truyền `referenceContour` thật khi có trong manifest, có test DOM xác nhận vẽ từ manifest thật thay vì fallback Chao.
  3. Biên bản UAT iPhone thật (`UAT-07` PASS) — hoặc Gaia đóng có điều kiện vế code, treo UAT máy thật theo quy trình ra mắt.

### 8. `YL-146` — Bot GĐ2 — hồ sơ điểm yếu dài hạn + đồng bộ + báo cáo bất thường (`A+B`)
- **Còn thiếu tại Lượt 11:** `mergeWeaknessProfileSnapshots` & `setFlaggedContentItemIds` có `0` điểm gọi production; merge chưa có trần byte (khai cũ `< 8 KB` sai số đo).
- **Tình trạng hiện tại (`a028abc3`):** **Tab A ĐÃ VÁ XONG (`787f0e49`)** — `authService.ts:447, 771-778, 1216-1217` nối production đầy đủ `mergeWeaknessProfileSnapshots`, `mergeMonthlyAttemptRollups`, `anonymousContentTelemetryOptIn` (khoá cứng trẻ em `securityGuard.ts:538-540`), `hydrateFlaggedContentItemIds()` → `setFlaggedContentItemIds()`, `maybeRunDailyAttemptLogCompaction()`; `weaknessProfile.ts:48, 412` áp trần cứng `MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 KB` UTF-8 và đính chính số đo ~18–42 KB.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `authService.ts:447, 778, 1216` & `weaknessProfile.ts:48, 412` xác nhận nối production + trần 48 KB UTF-8 thật.
  2. Chạy `yl146BotGd2Engine.test.ts` (`6/6` PASS) & `yl146TelemetryToggleUi.test.ts` (`2/2` PASS).

### 9. `YL-154` — Vòng nghe 4 bước + Retention 14 ngày + Shadowing + Drill L1 EN/JA (`A+B+C`)
- **Còn thiếu tại Lượt 11:** (1) Engine mục (b) Retention 14 ngày & (d) Drill EN/JA có `0` điểm gọi production, UI `ProfileScreen`/`LangLabScreen` chưa nối; (2) mục (c) Shadowing chưa có; (3) 2 bộ `CURATED` trong drill không đạt 100% MP3 như khai.
- **Tình trạng hiện tại (`fa52e705`):** **ĐÃ VÁ XONG TRỌN BỘ ENGINE + UI + MỞ KHOÁ CI (`888799f5` B + `404f027a` A + `3d08b49b` B + `163157d9` A)!**
  1. **Điểm chặn CI (`DT2-050`, Tab B) — ĐÃ VÁ XONG (`3d08b49b`):** `src/screens/ProfileScreen.ts` đã thay `.catch(() => [])` bằng `withContentFallback(...)` → mở khoá xanh 100% `blockKReleaseGates.test.ts:353` & CI Deploy!
  2. **Đính chính bộ `CURATED` (Tab A) — ĐÃ VÁ XONG (`163157d9`):** làm rõ bảng `CURATED_EN_FINAL_CONSONANT_SETS` / `CURATED_JA_DURATION_MINIMAL_PAIRS` là bảng minh hoạ sư phạm còn bộ sinh bài runtime lọc cứng từ kho có MP3 thật (`yl154RetentionAndDrillsEngine` 3/3 PASS).
  3. **Còn duy nhất 1 mục phụ (Tab C):** script trích peaks offline `scripts/extract-waveform-peaks.mjs` *(nếu Gaia yêu cầu đóng trọn mục (c) bằng peaks tiền tính thay vì decode runtime)*.
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. `ProfileScreen.ts` không còn `.catch(() => [])` (`3d08b49b`); `blockKReleaseGates.test.ts` PASS 100%.
  2. `yl154ExtensiveListening.test.ts` + `yl154RetentionAndDrillsEngine.test.ts` + `yl154RetentionWaveformDrillsUi.test.ts` (`10/10`) PASS.
  3. `authService.ts:728-744` & `securityGuard.ts:568-581` đồng bộ `unitCompletedAt`/`retentionCheckDone`; docstring `CURATED` đã khớp thực tế (`163157d9`).

### 10. `YL-155` — Hợp nhất FSRS + re-optimize tham số (`A`)
- **Còn thiếu tại Lượt 11:** `runAndApplyFsrsOptimization`/`applyOptimizedFsrsWeights`/`getFsrsTelemetrySummary` có `0` điểm gọi production; `customFsrsWeights` chưa được nạp lúc khởi động; docstring `fsrsOptimizer.ts` vẫn ghi `"19 trọng số"` trong khi `activeIndices = 12`.
- **Tình trạng hiện tại (`a028abc3`):** **Tab A ĐÃ VÁ XONG (`2a1ca562` + `404f027a`)** — nạp `customFsrsWeights` lúc khởi động (`srsEngine.ts:347, 451`), tự gọi `maybeAutoRunFsrsOptimization()` từ `reviewCard()` (`srsEngine.ts:1158, 1275`), xuất `getLiveFsrsTelemetrySummary()` (`:1191`), đính chính docstring/code `12/19` (`fsrsOptimizer.ts:11, 43, 320`), và đồng bộ `backup_v3` (`authService.ts:801-816`).
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `srsEngine.ts:347, 1158, 1275` & `fsrsOptimizer.ts:11, 43` & `authService.ts:801-816` xác nhận đủ 4 điểm.
  2. `yl155FsrsOptimizer.test.ts` (`4/4`) + `wave3GradingAndFsrs.test.ts` (`12/12`) PASS.

### 11. `YL-156` — Bản sao tiến độ ngoài máy — chống mất trắng (`A+B`)
- **Còn thiếu tại Lượt 11:** Lỗi `tsc` đã hết, chỉ còn `scheduleAutoCloudSync` & `markCloudSyncDirty` có `0` điểm gọi production (chưa được đường lưu tiến độ thật nào kích hoạt).
- **Tình trạng hiện tại (`a028abc3`):** **Tab A ĐÃ VÁ XONG (`6e301e58`)** — `main.ts:51` gọi `installCloudSyncQueueHooks()`, `cloudSyncQueue.ts:165-166` nối `onProgressMutated` → `scheduleAutoCloudSync` → `markCloudSyncDirty` trên đủ **5 đường ghi tiến độ thật** (`srsEngine.ts:463, 970, 1273`, `mistakeBank.ts:356`, `langProgressStore.ts:135`).
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `main.ts:51`, `cloudSyncQueue.ts:165-166`, `srsEngine.ts:970, 1273`, `mistakeBank.ts:356`, `langProgressStore.ts:135` xác nhận đường sự kiện thật kích hoạt nhánh `dirty`/debounce.
  2. `yl156CloudBackupAndQueue.test.ts` (`4/4`) + `yl156SyncIndicatorUi.test.ts` (`4/4`) PASS.

### 12. `DT2-016` — 15 file từ đơn ZH nghi đọc sai (`C`)
- **Còn thiếu tại Lượt 11:** Đạt `8/9` (`女士` bản mới ĐẠT). Giữ chờ **DUY NHẤT 1 file `二` (`w-093`, `public/audio/teacher-4089c1e626c9.mp3`)**: F0 lõi âm tiết vẫn phẳng `-0,4 st` (cú rơi chỉ ở đuôi tàn âm biên độ thấp, chưa đạt thanh 4 rơi rõ ngay trong lõi; số khai `-2,60 st` không khớp).
- **Tình trạng hiện tại (`fa52e705`):** **ĐÃ COMMIT XONG (`8408bca0`) — SẴN SÀNG GAIA KIỂM & ĐÓNG NGAY LƯỢT 12!**
  - `public/audio/teacher-4089c1e626c9.mp3` (`4.076` bytes) đã đổi MD5 từ `96E9AFBF...` → **`EE6A54C22FBE0224165A197611C775A9`** (`zh-TW-HsiaoChenNeural -12% '二。'`), kèm cập nhật `f0-contours-s1.json` & gói chứng cứ `docs/audit/dt2-016-round3-gaia-pack.md:10`.
  - Số đo trong gói chứng cứ: Whisper `zh` `'2'`/`'二'`, `-18,85 dBFS`, **F0 lõi 13 khung năng lượng cao (`≥ -12 dB`) rơi đơn điệu `Q1→Q3 = -5,46 st`, `coreDelta = -5,72 st`**. *(Đồng thời Tab K đã nâng `SW_AUDIO_CACHE_NAME` lên `yubao-lang-audio-v4` tại `e4ed1f8b` để máy người dùng cũ tự xả file cũ!)*
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. MD5 của `public/audio/teacher-4089c1e626c9.mp3` đổi sang giá trị mới khác `96E9AFBF...`.
  2. Đo độc lập trên file mới: Whisper `zh` ra `"二"`, loudness đạt chuẩn `-16..-21 dBFS`, và **đường F0 trong phần lõi có năng lượng cao (không tính đuôi tàn âm) rơi thanh 4 rõ rệt** (`ΔF0` âm mạnh, khớp chuẩn lượt 9).
  3. `npm run qa:audio` PASS (`0` mồ côi, `0` lỗi tham chiếu).

### 13. `DT2-021` — Dữ liệu stage tải nguyên khối dù bài chỉ dùng 6 từ (`A+B`)
- **Còn thiếu tại Lượt 11:** Engine/chunk đạt (`54.492` byte, giảm `89,4%`), chỉ thiếu nối `loadTopicScopedStageBundle()` vào đường vào bài học production.
- **Tình trạng hiện tại (`89872301`):** **ĐÃ VÁ & XÁC MINH XONG (`87f3609e` + `0579936a`)** — `src/screens/DuoLessonScreen.ts:65, 265` gọi trực tiếp `await loadTopicScopedStageBundle(stageId, topicId, { track })` với `0` fetch `stage-1` nguyên khối ở Bài 1; Tab B đã lật `DT2-021` sang `CHỜ NGHIỆM THU` trong `docs/audit/trang-thai/TAB-B.md` kèm test `dt2021StageChunkLoader.test.ts` (`2/2` PASS).
- **Bằng chứng chứng minh đạt (Gaia kiểm Lượt 12):**
  1. Đọc `src/screens/DuoLessonScreen.ts:65, 265` xác nhận gọi thật `loadTopicScopedStageBundle()`.
  2. Test `dt2021StageChunkLoader.test.ts` + kiểm tra DOM Bài 1 không fetch `content/stage-1/words.ybc` nguyên khối PASS.

---

## Phụ lục cho Lượt 12 — Các mã mới lật `CHỜ` & bản vá UAT/Hạ tầng ngoài 13 mã giữ chờ

- **4 mã nội dung đã xong chờ Lượt 12 (Tab C):**
  - `DT2-020` (`377826d1` — đóng gộp 1–1 cùng `YL-111`, 4 WOFF2 `463,17 KB`, `0` glyph thiếu).
  - `DT2-025` (`f44bf28f` — chuẩn hoá 551 vị trí `一`/`不` về âm gốc GB/T 16159-2012 + cổng `0/17.731`).
  - `DT2-026` (`d862ed16` — thống nhất 509 mục thanh trung tính trên 34 file ZH + cổng 25 luật `0/17.731`).
  - `YL-030` (`e61da982` — kiểm 1.314/1.314 IPA EN 100% CMUdict+Oxford, sửa 2 mục & gia cố cổng phoneme).
- **2 mã đề xuất mở mới cho Lượt 12 ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md)):**
  - `MỚI-12A` (`3 token ɒ` trong `adaptiveLessonGenerator.ts:77,81`): **Tab A ĐÃ VÁ TRƯỚC & ĐÓNG CỔNG tại `22807059`** (`dt2018AdaptiveIpaGuard.test.ts` 2/2 PASS — có thể mở và đóng ngay trong cùng Lượt 12!).
  - `MỚI-12B` (`~52 vị trí văn hành chính` ngoài `DT2-009`): chờ Gaia mở mã & phối hợp Tab A+B+K.
- **Các bản vá UAT & mở khoá Deploy mới nhất (tối `09/12/2026`):**
  - **Mở khoá CI Deploy 100%:** Tab K tách bước quét nặng chống timeout (`8ec09f29`) + nâng `SW_AUDIO_CACHE_NAME v3→v4` & `qa:regression` `176/176` (`e4ed1f8b`) + Tab B vá `ProfileScreen.ts` (`3d08b49b`) → **0 lỗi chặn deploy trên cây local**.
  - **Probe runtime độc lập 6/6 (`ec639c0e`):** `src/services/wave12ProductionWiringProbe.test.ts` chứng minh chạy thật cả 6 mã nối production của Tab A (`YL-105`, `YL-146`, `YL-155`, `YL-156`, `YL-016`, `DT2-021`).
  - **`UAT-BUG-001` (nút gạt Pinyin trong bài nghe — [SO-UAT.md](SO-UAT.md)):** **Tab B ĐÃ VÁ tại `2638d6e1`** (bật/tắt tức thì Pinyin/gợi ý trên bài nghe thuần và đồng bộ trên `Duo`/`Lang`/`Radio`) — chờ deploy xanh & User kiểm lại trên máy thật.
  - **`UAT-BUG-002` (chuẩn hoá `谁` `shéi`/`shuí` + cổng "một từ một cách đọc" — [SO-UAT.md](SO-UAT.md)):** **Tab C đang thi công** *(tại `fa52e705` trên đĩa vẫn còn `9 shuí / 6 shéi` trong `content/**/*.json`; chờ Tab C commit bản chuẩn hoá + cổng cứng trong `verify-content-readings.mjs` để Gaia kiểm ở Lượt 12)*.
  - **`UAT-BUG-003` (modal đăng nhập báo `"Chưa cấu hình khóa Firebase"`):** đã rõ nguyên nhân do bản live `374328e` build trước khi nạp 6 secret — **chờ User bấm Push cho deploy xanh để xác minh hết lỗi**.
