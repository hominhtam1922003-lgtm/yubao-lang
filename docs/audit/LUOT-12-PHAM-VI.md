# GÓI PHẠM VI NGHIỆM THU LƯỢT 12 — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự phán quyết đóng mã, không sửa `BANG-TRANG-THAI.md`**).
- **Ảnh chụp đối chiếu:** `09/12/2026 ~20:19` (cây local `HEAD = 12ec0749`; **Deploy CI Run `#48309333168` ĐÃ XANH**, live `https://yubao.online` đang chạy **`yubao-lang-v12:2638d6e`** với `audioCacheName = yubao-lang-audio-v4` & `/privacy/` HTTP `200`).
- **Mục đích:** Gom gọn trong 1 tài liệu toàn bộ **4 khối phạm vi của Lượt 12** kèm **bằng chứng cụ thể cần thấy để đóng** cho từng mục (dùng kèm sổ trạng thái riêng `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`).

---

## Tóm tắt số lượng Lượt 12

| Khối | Quy mô | Sẵn sàng đóng ngay tại Lượt 12 | Chưa đủ / đang chạy |
|---|---|---|---|
| **Khối 1 — 13 mã giữ chờ từ Lượt 11 (`f33e52b4`)** | 13 mã | **10 mã sẵn sàng đóng trọn** (`YL-011`, `YL-016`, `YL-042`, `YL-111`+`DT2-020`, `YL-127`, `YL-146`, `YL-155`, `YL-156`, `DT2-016`, `DT2-021`) + **2 mã đạt trọn vế engine/UI** (`YL-105`, `YL-154`) | **1 mã** còn nối manifest & máy thật (`YL-143`) |
| **Khối 2 — 3 mã áp quyết định RÚT / HOÃN V2** | 3 mã | **3/3 mã sẵn sàng ghi `ĐÃ RÚT (HOÃN V2)`** (`DT2-012`, `YL-144`, `YL-147`) | 0 |
| **Khối 3 — 2 mã mới chờ mở ở Lượt 12** | 2 mã | **1 mã mở & đóng ngay** (`MỚI-12A` đã vá sẵn `22807059`) | **1 mã mở mới giao A+B+K** (`MỚI-12B`) |
| **Khối 4 — 3 mục UAT máy thật (`SO-UAT.md`)** | 3 mục | `UAT-BUG-001` đã vá & lên live `2638d6e` (chờ User bấm lại) · `UAT-BUG-003` đã hết lỗi thiếu khoá Firebase trên `2638d6e` | `UAT-BUG-002` (`谁` đã sửa trên đĩa, chờ Tab C commit) · `UAT-BUG-003` nhánh đăng nhập Google đang sửa |

---

## KHỐI 1 — 13 MÃ GIỮ CHỜ TỪ LƯỢT 11 (`f33e52b4`) & BẰNG CHỨNG CẦN THẤY ĐỂ ĐÓNG

| # | Mã | Tiêu chí khép từ Lượt 11 | Tình trạng vá hiện tại (`12ec0749`) | Bằng chứng cụ thể Gaia cần thấy để ĐÓNG |
|---:|---|---|---|---|
| **1** | **`YL-011`** (`A+B`) | Gỡ nút `[data-buy-freeze]` + handler gọi `buyStreakFreezeWithGems` ở `AppShell.ts` và tooltip rủ mua ở `streakDisplayService.ts:87` *(được giữ hàm ở `srsEngine.ts` cho `DT2-071`)*. | **ĐÃ VÁ (`a028abc3`)** | (1) Grep `data-buy-freeze`/`buyStreakFreezeWithGems` trong `src/components/AppShell.ts` = `0`, `streakDisplayService.ts:87` hết lời rủ mua; (2) `yl011NoPenaltyPolicy`, `yl011NoPenaltyUi` (`4/4`), `wave2Cluster2Economy` (`5/5`), `dt2055To083TabBBatch3` (`6/6`) PASS. |
| **2** | **`YL-016`** (`A+C`) | Nối `hydrateReadingWithRealKnownPercent()` vào đường nạp bài đọc production + sửa 18/32 bài đọc ZH rò rỉ stage 2. | **ĐÃ VÁ TRỌN CẢ A & C (`cc45c57c` + `ec639c0e` + `ea1f929f`)!** | (1) `contentLoader.ts:282` gọi `hydrateReadingWithRealKnownPercent()` + Probe 5 (`wave12ProductionWiringProbe.test.ts`) PASS; (2) Commit `ea1f929f` sạch 18/32 bài đọc rò rỉ, `knownPercent` drift = `0`, tái sinh 70 MP3 (`35/35` Whisper PASS) + hard gate `qa:readings` PASS. |
| **3** | **`YL-042`** (`A+B+C`) | Gỡ sạch 100% nhãn dải HSK/CEFR/JLPT ở `OnboardingScreen`, `LangLabScreen`, `foundationCourse`, `englishCourse`, `japaneseCourse` về `0` tồn dư. | **ĐÃ VÁ SẠCH (`2735f1c2` + `316357c5` + `da9ccd69`)** | (1) Quét tĩnh độc lập toàn `src/screens/`, `src/components/`, `src/data/` = `0` nhãn dải giả (chỉ còn câu miễn trừ); (2) `yl042ThreeLayerProgress.test.ts` (`5/5`) + cổng QA `da9ccd69` PASS. |
| **4** | **`YL-105`** (`A`, nội dung `C`) | Bổ sung `WordItem.hanViet?: string` (bỏ cast lách), nối `buildNearSynonymContrastDrill` vào production, và dữ liệu `usageNoteVi` (`YL-151`). | **ĐÃ XONG VẾ ENGINE (`f19ce9ea` + `ec639c0e`); vế nội dung theo `YL-151`** | (1) `src/types/curriculum.ts:28` có `hanViet?: string`, `nearSynonymEngine.ts:275` sạch cast lách; (2) `attemptLogService.ts:563, 709` gọi `buildNearSynonymContrastDrill` + Probe 1 (`wave12ProductionWiringProbe.test.ts`) & `yl105NearSynonymEngine.test.ts` (`4/4`) PASS. *(Đóng vế engine hoặc giữ chờ `YL-151` tuỳ Gaia.)* |
| **5** | **`YL-111`** *(gộp `DT2-020`)* (`A+B+C+K`) | Bàn giao C: 4 file WOFF2 subset Noto Sans CJK SC/JP (`≤ 550 KB`, `0` missing glyph) + `scripts/verify-font-glyphs.mjs` + cắm CI `qa:fonts`. | **ĐÃ XONG 100% (`377826d1` + `8478e872`)** | (1) `npm run qa:fonts` & `npm run build && npm run qa:fonts:dist` PASS: `463,17 KB ≤ 550 KB`, `2.253/2.253` ZH + `1.345/1.345` JA = `0` thiếu, `0` file `noto-sans-sc` cũ trong `dist/assets/`; (2) đã chạy xanh trên CI Run `#48309333168`. Đóng đồng thời `DT2-020`. |
| **6** | **`YL-127`** (`B`) | Đóng đồng bộ cùng `YL-042` khi quét tồn dư nhãn dải trên toàn UI về `0`. | **ĐÃ VÁ SẠCH (`316357c5` + `da9ccd69`)** | Khớp trực tiếp bằng chứng quét `0` tồn dư của `YL-042` + `yl042ThreeLayerProgress.test.ts` (`5/5` PASS). |
| **7** | **`YL-143`** (`A+B+C`) | (a) Tab C dựng `extract-zh-f0-contours.mjs` + 4 manifest `f0-contours-s{1..4}.json`; (b) nối nạp `referenceContour` thật vào UI; (c) nghiệm thu iPhone thật (`SPEC-THANH-DIEU` §6.2). | **C XONG (`541b92a5` + `8408bca0`), CÒN B NỐI MANIFEST + UAT iPHONE** | (1) `public/audio/zh/f0-contours-s{1..4}.json` đủ `1.591/1.591` mục (`--verify` PASS); (2) **Còn thiếu phía Tab B:** `SentenceToneBreakdown.ts:235` chưa nạp truyền `referenceContour` từ manifest vào `mountToneContourOverlay(...)`; (3) **Còn thiếu phía User:** biên bản UAT iPhone thật (`UAT-07` PASS). |
| **8** | **`YL-146`** (`A+B`) | Nối `mergeWeaknessProfileSnapshots` & `setFlaggedContentItemIds` vào production + áp trần byte (đính chính khai cũ `< 8 KB`). | **ĐÃ VÁ XONG (`787f0e49` + `920db2fb` + `ec639c0e`)** | (1) `authService.ts:447, 771-778, 1216-1217` nối đủ merge `backup_v3`, `anonymousContentTelemetryOptIn` fail-closed trẻ em, `hydrateFlaggedContentItemIds` → `setFlaggedContentItemIds`, `maybeRunDailyAttemptLogCompaction`; (2) `weaknessProfile.ts:48` trần cứng `48 KB` UTF-8 (đính chính ~18–42 KB); (3) `yl146BotGd2Engine` (`6/6`) + `yl146TelemetryToggleUi` (`2/2`) + Probe 2 PASS. |
| **9** | **`YL-154`** (`A+B+C`) | Nối production & UI cho mục (b) Retention 14d, (c) Shadowing, (d) Drill EN/JA; sửa khai `CURATED` 100% MP3; 0 vi phạm `DT2-050`. | **ĐÃ XONG A+B (`888799f5` + `404f027a` + `3d08b49b` + `163157d9`); còn script peaks C** | (1) `ProfileScreen.ts` đã bỏ silent catch (`3d08b49b`) → `blockKReleaseGates.test.ts` PASS; (2) `163157d9` đính chính rõ `CURATED` vs builder lọc MP3; (3) `yl154*` (`10/10` PASS) + `authService.ts:728-744` đồng bộ `unitCompletedAt`/`retentionCheckDone`. *(Nếu yêu cầu peaks tiền tính thay vì decode runtime thì chờ `extract-waveform-peaks.mjs` phía C.)* |
| **10** | **`YL-155`** (`A`) | Nạp `customFsrsWeights` lúc khởi động, tự chạy `runAndApplyFsrsOptimization()` trong production, đính chính docstring `12/19` trọng số. | **ĐÃ VÁ XONG (`2a1ca562` + `404f027a` + `ec639c0e`)** | (1) `srsEngine.ts:347, 451, 1158, 1275` nạp lúc khởi động + tự chạy từ `reviewCard()`; (2) `fsrsOptimizer.ts:11, 43, 320` đính chính `12/19`; (3) `authService.ts:801-816` đồng bộ `backup_v3`; (4) `yl155FsrsOptimizer` (`4/4`) + `wave3GradingAndFsrs` (`12/12`) + Probe 3 PASS. |
| **11** | **`YL-156`** (`A+B`) | Nối `scheduleAutoCloudSync` & `markCloudSyncDirty` vào đường lưu tiến độ thật. | **ĐÃ VÁ XONG (`6e301e58` + `ec639c0e`)** | (1) `main.ts:51` → `cloudSyncQueue.ts:165-166` lắng nghe 5 đường ghi tiến độ (`srsEngine.ts:463,970,1273`, `mistakeBank.ts:356`, `langProgressStore.ts:135`); (2) `yl156CloudBackupAndQueue` (`4/4`) + `yl156SyncIndicatorUi` (`4/4`) + Probe 4 PASS. |
| **12** | **`DT2-016`** (`C`) | Sinh lại riêng 1 file `二` (`w-093`, `teacher-4089c1e626c9.mp3`) cho F0 lõi âm tiết rơi thanh 4 rõ. | **ĐÃ COMMIT XONG (`8408bca0`)** | (1) MD5 đổi `96E9AFBF → EE6A54C22FBE0224165A197611C775A9`; (2) F0 lõi năng lượng cao rơi đơn điệu `Q1→Q3 = -5,46 st`, `coreDelta = -5,72 st`, Whisper `zh` `'2'`/`'二'`, `-18,85 dBFS`; (3) `npm run qa:audio` PASS + `SW_AUDIO_CACHE_NAME = v4` đã lên live (`e4ed1f8b`). |
| **13** | **`DT2-021`** (`A+B`) | Nối `loadTopicScopedStageBundle()` vào đường vào bài học production (0 fetch nguyên khối Bài 1). | **ĐÃ VÁ XONG (`87f3609e` + `0579936a` + `ec639c0e`)** | (1) `DuoLessonScreen.ts:65, 265` gọi `loadTopicScopedStageBundle(stageId, topicId, { track })`; (2) `dt2021StageChunkLoader.test.ts` (`2/2`) + Probe 6 PASS (`0` fetch `stage-1/words.json`/`lessons.json` ở Bài 1). |

---

## KHỐI 2 — 3 MÃ ÁP QUYẾT ĐỊNH `RÚT / HOÃN V2` CỦA GAIA

| Mã | Tên ngắn | Căn cứ khoá hiện hành | Bằng chứng Gaia xác minh trước khi ghi `ĐÃ RÚT (HOÃN V2)` | Điều kiện mở lại V2 |
|---|---|---|---|---|
| **`YL-144`** | Thanh điệu GĐ3 — chấm tự động thanh theo âm tiết từ F0 | Bị chặn cứng bởi cổng hiệu chuẩn **`D-08`**; cờ chấm F0 khoá cứng **`false`**. | Kiểm `src/config/featureFlags.ts:14` (`ENABLE_AUTO_F0_TONE_GRADING = false as const`), `evaluateD08CalibrationGate()` (`:36-74`) & `yl144FeatureFlagGate.test.ts` (`2/2` PASS). | Đủ đồng thời: UAT mic iPhone (`YL-012`), `≥ 300` bản thu người Việt chấm tay `κ ≥ 0,80`, holdout speaker-disjoint 60/40 đạt đủ 4 ngưỡng `D08_CALIBRATION_THRESHOLDS`, và báo cáo do Gaia ký duyệt. |
| **`YL-147`** | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung | Phụ thuộc cứng `YL-144` & cổng `D-08` (cấm làm bẩn hồ sơ lỗi khi `ENABLE_AUTO_F0_TONE_GRADING === false`). | Xác nhận 0 nhánh gọi chấm F0 tự động đẩy vào `attemptLog`/`weaknessProfile` khi cờ đang `false`. | Chỉ mở lại **sau khi `YL-144` vượt cổng `D-08`** và bật ổn định trên người dùng thật. |
| **`DT2-012`** | Bật AI live cho hồ sơ trẻ với bộ lọc an toàn riêng | Ngân sách 0 đồng (`D-14`) + bảo vệ trẻ em `YL-140`. | Kiểm `src/services/ageBandPolicy.ts` khoá cứng `allowLiveAiConversation = false` cho mọi band tuổi + `yl135_140_141ComplianceEngine.test.ts` PASS. | Chỉ mở lại khi có ngân sách ngoài `D-14`, bộ lọc an toàn trẻ em 2 chiều đạt COPPA/NĐ 13, và cổng phụ huynh riêng cho AI live. |

---

## KHỐI 3 — 2 MÃ MỚI CHỜ MỞ Ở LƯỢT 12 (TỪ [HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md))

| Mã đề xuất | Phạm vi cụ thể | Tab chủ | Tình trạng hiện tại | Bằng chứng cần thấy để ĐÓNG |
|---|---|---|---|---|
| **`MỚI-12A`** *(mở rộng `DT2-018`)* | 3 token IPA kiểu Anh-Anh `ɒ` tại `src/services/adaptiveLessonGenerator.ts:77, 81` (+ dòng `82`) + mở rộng cổng quét `ɒ` phủ toàn `src/services/*.ts`. | **Tab A** | **ĐÃ VÁ SẴN (`22807059`) — CÓ THỂ MỞ & ĐÓNG NGAY!** | (1) Quét `ɒ` trong toàn `src/` (trừ `*.test.ts`) = **đúng `1` vị trí duy nhất** `englishIpaData.ts:38`, `0` ở `src/services/`; (2) `src/services/dt2018AdaptiveIpaGuard.test.ts` (`2/2` PASS) + `npm run qa:readings` PASS. |
| **`MỚI-12B`** *(mở rộng `DT2-009`)* | ~52 vị trí văn hành chính / lộ thuật ngữ nội bộ (`Firestore Rules`, `Firebase Console`, `gói Blaze`, `reCAPTCHA`, `UTF-8`, `kẹp biên`, `Vui lòng...`) ngoài `DT2-009` trên 5 file (`authService.ts` ~33, `securityGuard.ts` 6+, `ProfileScreen.ts` ~8, `SignOutConfirmModal.ts` ~3, `ParentGateModal.ts` 2). | **Tab A + Tab B** *(phối hợp K đồng bộ 3 assertion `securityGuard`)* | **CHƯA MỞ / CHƯA LÀM** *(chờ Gaia mở mã)* | (1) Quét tĩnh 5 file (trừ comment & `console.*`) = `0` chuỗi lộ nội bộ/hành chính cấm; (2) giữ nguyên 100% mã lỗi máy `code`; (3) mở rộng `dt2009FriendlyErrors.test.ts` bắt cứng 5 file; (4) `blockKReleaseGates`, `webAppSecAttacks`, `domChaosAllScreens`, `npm test` PASS 100%. |

---

## KHỐI 4 — 3 MỤC UAT MÁY THẬT ([SO-UAT.md](SO-UAT.md))

| Mã UAT | Hiện tượng bắt trên máy thật | Tình trạng hiện tại (`20:19`) | Bằng chứng cần thấy để ĐÓNG (`ĐÃ KHÉP`) |
|---|---|---|---|
| **`UAT-BUG-001`** | Nút gạt bật/tắt Pinyin không hiệu lực trong bài nghe (`09/12 20:02`). | **Tab B ĐÃ VÁ (`2638d6e1` + mở rộng mọi nút gạt ở `58a744a1`)** — bản `2638d6e` **ĐÃ LÊN LIVE `yubao.online`!** | (1) Test DOM/UAT của `2638d6e1` & `58a744a1` PASS; (2) **User bấm gạt Pinyin trực tiếp trong bài nghe trên điện thoại thật tại `https://yubao.online`** thấy ẩn/hiện tức thì (sau khi bấm làm mới ở `#/status` khớp `2638d6e`+). |
| **`UAT-BUG-002`** | Pinyin chữ **`谁`** không nhất quán giữa `shéi` (6) và `shuí` (9) trong kho bài học ZH. | **Tab C ĐÃ SỬA TRÊN ĐĨA — CHỜ COMMIT** *(đo trực tiếp trên đĩa: **`0` `shuí` / `15` `shéi`**, đã thêm luật `{ compound: '谁', badRe: pyRe('shuí'), expected: 'shéi' }` tại `scripts/verify-content-readings.mjs:1232`)* | (1) Commit của Tab C sạch trên `main`; (2) Quét toàn `content/` = `0` `shuí` (thống nhất 100% `shéi`) + cổng *"một từ một cách đọc"* trong `verify-content-readings.mjs` gieo thử `shuí` → `exit 1`; (3) `npm run qa:readings` & `audioBlockGates.test.ts` PASS. |
| **`UAT-BUG-003`** | Modal đăng nhập báo `"Chưa cấu hình khóa Firebase"` trên bản live cũ `374328e`, và **luồng đăng nhập Google đang gặp lỗi trên máy thật** sau khi đã lên live `2638d6e`. | **Vế 1 (khóa Firebase) ĐÃ HẾT 100% TRÊN LIVE `2638d6e`** (xác minh ở `TAB-K.md`: 0 còn lỗi thiếu khoá, `/privacy/` HTTP `200`). **Vế 2 (luồng đăng nhập Google) ĐANG ĐƯỢC SỬA** (`authService.ts:1294-1297` `signInWithPopup` / cấu hình OAuth). | (1) Commit sửa luồng đăng nhập Google (hỗ trợ tốt cả desktop & mobile Safari/Chrome, tránh kẹt popup/authorized domain); (2) Deploy xanh lên `https://yubao.online`; (3) **User đăng nhập thành công bằng nút Google trên điện thoại thật** (và thấy đồng bộ tiến độ không lỗi). |

---

## Phụ lục cho Lượt 12 (Mã Tab C mới hoàn tất & đề xuất gọn sổ)

- **4 mã nội dung Tab C đã hoàn tất chờ nghiệm thu cùng Lượt 12:** `DT2-020` (gộp `YL-111`), `DT2-025` (`f44bf28f`, 551 `一`/`不` = `0/17.731`), `DT2-026` (`d862ed16`, 509 thanh trung tính = `0/17.731`), `YL-030` (`e61da982`, 1.314/1.314 IPA EN).
- **Đề xuất chốt gọn sổ cái (`DANH-SACH-QUYET-DINH.md`):** `Q8` (đóng gộp 8 mã đã phủ/trùng: `YL-097/108/129/138/019/101/103/104`) & `Q9(B)` (hoãn V2 `YL-031`, `YL-032`).
