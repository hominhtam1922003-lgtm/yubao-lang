# GÓI CHỐT NGHIỆM THU LƯỢT 12 (DANH SÁCH GỘP TOÀN BỘ CHO GAIA) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật `ĐÃ ĐÓNG`, không sửa `BANG-TRANG-THAI.md`**).
- **Ảnh chụp đối chiếu:** `09/12/2026 ~21:24` (`HEAD = 3b6b2b38`, `origin/main = 570c23cd` — local đi trước `origin` `14` commit; tổng hợp trực tiếp từ đủ 5 sổ riêng `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`, `TONG-HOP-KHAI-BAO-LUOT-12.md` `3b6b2b38`, và `BAO-CAO-CONG-PHIEN.md` `15979cec`).
- **Mục đích:** Một tài liệu duy nhất để **Gaia kiểm lần lượt từng mục ở Lượt 12** — bắt đầu bằng **Phần 0 (Điều kiện tiên quyết kiểm đường deploy)** rồi tới đủ 6 phần mã/mục, mỗi mục ghi rõ **Tab chủ**, **Trạng thái & Commit hiện có**, và **Bằng chứng đo được bắt buộc phải thấy để ĐÓNG**.

---

## PHẦN 0 — ĐIỀU KIỆN TIÊN QUYẾT BẮT BUỘC CỦA LƯỢT 12: KIỂM ĐƯỜNG DEPLOY *(HARD GATE — CHƯA ĐẠT = CHƯA ĐÓNG LƯỢT 12)*

> [!CAUTION]
> **Quy tắc chốt Lượt 12:** Dù toàn bộ test cục bộ đã xanh, **Gaia KHÔNG chốt đóng Lượt 12** chừng nào **4 điều kiện tiên quyết `P0-1 → P0-4` dưới đây chưa cùng đạt `PASS` thật trên mạng**.

| Mã cổng | Điều kiện tiên quyết bắt buộc | Tab chủ / Người thực hiện | Trạng thái thật lúc `21:24` | Bằng chứng đo được bắt buộc phải thấy |
|---|---|---|---|---|
| **`P0-1`** | **Cây cuối Lượt 12 đã Push sạch lên `origin/main`** | **User** *(bấm Push origin)* + **Tab K** | **`[CHƯA ĐẠT]`** — local đang đi trước `origin/main` (`570c23cd`), chứa `709b84e0` (`D11+D12`), `15979cec` (vá Bước `#18`), `4e2ffd29` (`MỚI-12H`), `28da12c8`, `4065954c` | `git rev-list --left-right --count HEAD...origin/main` trả **`0 0`**; `git status -s` rỗng; ghi nhận duy nhất 1 mã **`CÂY CUỐI LƯỢT 12 = <hash>`**. |
| **`P0-2`** | **Run GitHub Actions `deploy-pages.yml` XANH toàn tuyến trên chính `CÂY CUỐI LƯỢT 12`** | **Tab K** *(trực CI)* + **Tab B** *(`709b84e0`)* | **`[CHƯA ĐẠT]`** — 3 run gần nhất trên `origin/main` (`#48319211099`, `#48319842047`, `#48320518420`) đỏ Bước `#17` vì `709b84e0` + `15979cec` chưa Push *(tại local đã chạy xanh `3/3` lượt `16/16` PASS)* | Workflow `Deploy Yubao Lang to GitHub Pages` trên chính `<CÂY_CUỐI>` trả **`build: success` + `deploy: success`** (trọn Bước `#1–#25`, gồm `prereq:check`, `qa:display-toggles` `14/14`, `npm test`, `vite build`, `ops:verify-dist`). |
| **`P0-3`** | **Live chính `https://yubao.online` khớp 100% `CÂY CUỐI LƯỢT 12`** | **Tab K** | **`[CHƯA ĐẠT]`** — live hiện vẫn đang ở bản cũ **`a870568`** (chưa có toàn bộ đợt sửa D & `UAT-BUG-004`) | `node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha <CÂY_CUỐI>` trả **PASS (`exit=0`)**: `commitSha` khớp `<CÂY_CUỐI>`, `audioCacheName = yubao-lang-audio-v4`, `/privacy` HTTP `200`, `words.json = 404`, `51` `.ybc`, `1.590` strokes, `17.837` MP3. |
| **`P0-4`** | **Gương dự phòng `https://yubao-lang-mirror.pages.dev` đồng bộ khớp Live (`Sync #8`)** | **Tab K** | **`[CHƯA ĐẠT]`** — gương đang ở Sync #7 (`770696d`), lệch với live `a870568` và chưa khớp `<CÂY_CUỐI>` | Sau khi `P0-3` PASS, chạy đồng bộ gương Sync #8 → `verify-mirror-parity` chuẩn **PASS (`0` sai lệch 9/9 trường)** và xác nhận bản gương đồng bộ đúng `<CÂY_CUỐI>` (cùng ghi chú rõ chênh lệch `VITE_FIREBASE_*` nếu build cục bộ hay chạy CI `qa:mirror --strict-sha` PASS `0` sai lệch) + ghi vào `RUNBOOK-FAILOVER.md`. |

---

## TÓM TẮT TOÀN CẢNH GÓI CHỐT LƯỢT 12

| Phần | Quy mô | Đủ điều kiện đóng / Đã vá xong | Đạt vế code / Chờ Push hoặc User | Còn thiếu / Chưa lên cây |
|---|---|---|---|---|
| **Phần 0 — Kiểm đường deploy (`P0-1 → P0-4`)** | **4 cổng cứng** | 0/4 *(tại local đã mở khoá `709b84e0`+`15979cec`)* | Chờ User bấm **Push origin** → CI xanh → Live & Gương Sync #8 khớp `<CÂY_CUỐI>` | **`[TIÊN QUYẾT CHƯA ĐẠT]`** |
| **Phần 1 — 13 mã giữ chờ Lượt 11 (`f33e52b4`)** | **13 mã** | **11/13 mã ĐỦ ĐIỀU KIỆN KHÉP** (`YL-011`, `YL-016`, `YL-042`, `YL-111`+`DT2-020`, `YL-127`, `YL-146` *(lưu ý `MỚI-12D`)*, `YL-154`, `YL-155`, `YL-156`, `DT2-016`, `DT2-021`) | **2 mã** (`YL-143` chờ UAT iPhone thật; `YL-105` chờ `YL-151`) | **0 mã thiếu về code** |
| **Phần 2 — 3 mã `RÚT / HOÃN V2`** | **3 mã** | **3/3 mã sẵn sàng chốt** (`DT2-012`, `YL-144`, `YL-147`) | 0 | 0 |
| **Phần 3 — 2 mã mới chờ mở từ Lượt 11** | **2 mã** | **1 mã mở & đóng ngay** (`MỚI-12A` `22807059`+`105a3b93`) | 0 | **1 mã `chưa lên cây`** (`MỚI-12B` ~52 văn hành chính, chờ Gaia mở) |
| **Phần 4 — 4 mục UAT máy thật (`SO-UAT.md`)** | **4 mục** | **3/4 mục ĐÃ LÊN LIVE `a870568`** (`UAT-BUG-001`, `002`, `003`) + **`UAT-BUG-004` ĐÃ VÁ** (`4a603a71`+`508eec7e`+`903fa02f`) | Chờ User kiểm lại máy thật (`UAT-BUG-001..003` ngay; `004` sau `P0-3`) | 0 |
| **Phần 5A — 3 phát hiện tuyến code (`RECHECK-2026-12-09.md`)** | **3 mục** | **2/3 mục ĐÃ VÁ XONG** (`MỚI-12C` `4a603a71`+`508eec7e`, **`MỚI-12E` `f10d2bf4`+`570c23cd`**) + **`MỚI-12D` vế engine A xong** (`b54b9f99`+`9b741abd`) | Chờ `P0-2/P0-3` đưa lên live | **Mặt UI `MỚI-12D` (`ProfileScreen.ts`) `chưa lên cây`** (chờ Gaia chốt PA1/PA2) |
| **Phần 5B — Đợt kiểm lại live (`D1–D12` + `MỚI-12H`)** | **9 mục đã vá trên cây** *(+ khung `D3`/`D4` chờ tệp nguồn)* | **`D1` (`ef2280d1`), `D2` (`25177d90`+`c78f3715`+`15979cec`), `D5` (`614f3a95`), `D6+D7` (`173c7332`), `D8+D9` (`eb7623c7`), `D10` (`03c6f497`), `D11+D12`/`MỚI-12G` (`709b84e0`), `MỚI-12H` (`7558e567`+`63b6ed49`+`4e2ffd29`)** | `709b84e0`, `c78f3715`, `4e2ffd29`, `15979cec` mới ở local — chờ `P0-1..P0-3` đưa lên live để Gaia kiểm theo `TAB-B.md` Mục 2 | **2 tệp nguồn `RECHECK-LIVE-2026-12-09.md` & `RECHECK-2026-12-09.md` `chưa lên cây`** (`D3`/`D4` chưa có mục sửa riêng ghi danh) |
| **Phần 6 — Phụ lục 5 mã nội dung Tab C + kiểm giá trị EN/JA + xuất ngân hàng bài tập** | **5 mã + 2 gói kiểm** | **ĐỦ BẰNG CHỨNG** (`DT2-020`, `DT2-025`, `DT2-026`, `YL-030`, `YL-017` `efc0739d` + `28da12c8` 100 EN/100 JA + `4065954c` xuất 3.090 bài tập) | `28da12c8`, `a76f388c`, `4065954c` mới ở local — chờ Push | 0 |

---

## PHẦN 1 — 13 MÃ GIỮ CHỜ TỪ LƯỢT 11 (`f33e52b4`) — **11/13 MÃ ĐÃ ĐỦ ĐIỀU KIỆN KHÉP**

| # | Mã | Đánh dấu | Tab chủ | Commit bằng chứng | Bằng chứng đo được Gaia cần thấy để ĐÓNG |
|---:|---|---|---|---|---|
| **1** | **`YL-011`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B** | `a028abc3`, `b734b328`, `966b8073` | (1) `0` `[data-buy-freeze]` / handler `buyStreakFreezeWithGems()` trên `AppShell.ts` (đổi sang `[data-free-streak-cushion]`); (2) `streakDisplayService.ts:87` hết câu rủ mua bằng Ngọc; (3) `yl011NoPenaltyUi` (`4/4`), `yl011NoPenaltyPolicy`, `wave2Cluster2Economy` (`5/5`), `dt2055To083TabBBatch3` (`6/6`) PASS *(giữ hàm engine theo tương thích `DT2-071` như Gaia đã chốt)*. |
| **2** | **`YL-016`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + C** | `cc45c57c`, `ea1f929f`, `f636929a` | (1) `contentLoader.ts:282` gọi thật `hydrateReadingWithRealKnownPercent()` + Probe 5 (`wave12ProductionWiringProbe`) PASS; (2) `ea1f929f` sạch 18/32 bài đọc ZH rò rỉ, nướng `knownPercent` `maxDrift = 0`, sinh lại 70 MP3 (`35/35` Whisper `zh` PASS, `minSim = 0,9063`); (3) `yl016_readingStageLeak` (`32/32`, `0` rò rỉ) + `yl016ReadingCoverage` (`4/4`) PASS. |
| **3** | **`YL-042`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B + C** | `2735f1c2`, `316357c5`, `da9ccd69` | (1) Quét tĩnh độc lập toàn `src/screens/`, `src/components/`, `src/data/`, `index.html`, `manifest.webmanifest`, `public/privacy/index.html` = `0` nhãn dải chứng chỉ giả HSK/CEFR/JLPT/N5–N4 (chỉ giữ 3 câu miễn trừ trách nhiệm bắt buộc); (2) `yl042ThreeLayerProgress` (`5/5`) + `yl042_courseDataCertLabels` (`72/72`, `0` lỗi) PASS. |
| **4** | **`YL-105`** | `[ĐẠT VẾ ENGINE — CHỜ YL-151]` | **A** *(data C)* | `f19ce9ea`, `ec639c0e`, `f636929a` | **Vế engine đã đạt 100%:** `WordItem.hanViet?: string` (`curriculum.ts:28`), `0` cast `as any` trong `nearSynonymEngine.ts:275,294`, `attemptLogService.ts:584,730` nối thật `buildNearSynonymContrastDrill`, Probe 1 + `yl105NearSynonymEngine` (`4/4`) + `tsc=0` PASS. **Điều kiện đóng trọn mã:** nội dung `usageNoteVi` 1.091 từ ZH hoàn tất ở `YL-151` (Tab C) — hoặc Gaia chốt đóng vế engine & theo dõi phần dữ liệu qua `YL-151`. |
| **5** | **`YL-111`** *(+`DT2-020`)* | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **C + K** | `377826d1`, `8478e872` | (1) 4 tệp `src/assets/fonts/yubao-{zh-sc,ja-jp}-{400,700}.woff2` tổng **`463,17 KB <= 550 KB`** (`2.253/2.253` ZH + `1.345/1.345` JA, `0` thiếu glyph); (2) `0` tệp `noto-sans-sc` trong `dist/assets/`; (3) `npm run qa:fonts` & `qa:fonts:dist` đã chạy XANH 3 run CI liên tiếp (`#48309333168`, `#48313964402`, `#48315608006`). Đóng đồng thời `DT2-020`. |
| **6** | **`YL-127`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **B** *(data C)* | `316357c5`, `da9ccd69` | Đóng đồng bộ cùng `YL-042`: `ParentAreaScreen.ts:197`, `ForParentsScreen.ts:55`, `OnboardingScreen.ts`, `LangLabScreen.ts` & dữ kiện khoá học = `0` tồn dư nhãn dải chứng chỉ giả; `yl042ThreeLayerProgress` (`5/5`) PASS. |
| **7** | **`YL-143`** | `[ĐẠT 100% CODE — CHỜ UAT iPHONE]` | **A + B + C** | `e9603549`, `541b92a5`, `8408bca0`, `6d739b97`, `f636929a` | **Vế code A+B+C đã đạt 100%:** `toneF0Core.ts` YIN 16 kHz (0 ASR, Probe 8 + `yl143ToneF0Core` `3/3` PASS), 4 manifest `public/audio/zh/f0-contours-s{1..4}.json` (`1.591/1.591`, `0` lỗi), `SentenceToneBreakdown.ts` nối nạp thật `loadReferenceF0ContourForAudio` truyền `referenceContour` vào `ToneContourOverlay` (`data-overlay-ref-source="manifest"`, `yl143ToneContourOverlayUi` `5/5` + `yl142ToneBreakdownUi` `5/5` PASS), **đã lên live `a870568b`**. **Điều kiện đóng cuối:** User xác nhận UAT thu âm/vẽ F0 trên iPhone thật (`UAT-07`, `SPEC-THANH-DIEU` §6.2). |
| **8** | **`YL-146`** | **`[ĐỦ ĐIỀU KIỆN KHÉP LÕI — LƯU Ý MỚI-12D]`** | **A + B** | `787f0e49`, `920db2fb`, `b71f187a`, `f636929a` | Nối đủ production phần hồ sơ điểm yếu dài hạn: `upsertWeaknessProfilesFromSession` (`attemptLogService.ts:323`), `mergeWeaknessProfileSnapshots` & `mergeMonthlyAttemptRollups` (`authService.ts:477,849-850`), `hydrateFlaggedContentItemIds` & `maybeRunDailyAttemptLogCompaction` (`authService.ts:1523-1524`), trần cứng `48 KB` UTF-8 (`weaknessProfile.ts:48`), `qa:anonymity` + Probe 2 + `yl146*` (`6/6` + `2/2`) PASS. **Lưu ý tách mã:** công tắc *"thống kê ẩn danh"* giả trên `ProfileScreen.ts` đã lập hồ sơ riêng **`MỚI-12D`** (Phần 5A) để Gaia quyết đóng lõi `YL-146` + mở `MỚI-12D`, hoặc giữ `YL-146` chờ xong `MỚI-12D`. |
| **9** | **`YL-154`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B + C** | `888799f5`, `404f027a`, `3d08b49b`, `163157d9`, `b1f67a5a`, `f636929a`, `321f3f54`, `2f294fb7` | Đủ cả 4 vế (a) vòng nghe 4 bước + 28/28 `dictation`, (b) `unitCompletedAt` & Retention Check 14 ngày đồng bộ `backup_v3`, (c) `ShadowingWaveformOverlay.ts` + **`scripts/extract-waveform-peaks.mjs` & 12 manifest `peaks-s{1..4}.json` (`8.161/8.161` ZH/EN/JA, `0` lỗi, `2f294fb7`)**, (d) drill âm cuối EN (`deduplicateEnWordsByConcept`) & độ dài JA; Probe 7 + cụm `yl154*` (`10/10`) + `blockKReleaseGates` (`6/6`) + `audioBlockGates` PASS. |
| **10** | **`YL-155`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B** | `2a1ca562`, `404f027a`, `f636929a`, `5ff0dfcc`, `17c2bc4d` | Tự nạp `customFsrsWeights` lúc khởi động (`srsEngine.ts:347,451`), tự tối ưu từ `reviewCard()` (`:1158,1275`), đính chính minh bạch `12/19` trọng số chủ động (`fsrsOptimizer.ts:43`), đồng bộ `backup_v3`, sửa tách ngôn ngữ & đồng bộ mistake EN/JA (`5ff0dfcc`, `threeLangCoreLoopProbe` `4/4`), nối thẻ telemetry FSRS lên `ProfileScreen` (`17c2bc4d`, `2/2`); Probe 3 + `yl155FsrsOptimizer` (`4/4`) + `wave3GradingAndFsrs` (`12/12`) PASS. |
| **11** | **`YL-156`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B** | `6e301e58`, `219b846a`, `f636929a`, `17c2bc4d` | `installCloudSyncQueueHooks()` (`main.ts:54`), 5/5 đường ghi tiến độ phát `onProgressMutated` → `scheduleAutoCloudSync`/`markCloudSyncDirty`, cắm cứng `auditCloudBackupPrivacy()` (`D-02`) trước `writeCloudDoc` (`authService.ts:1194`), xác minh `[data-cloud-sync-indicator]` trên cả `AppShell` & `LangShell` (`17c2bc4d`); Probe 4 + `yl156*` (`4/4` + `4/4`) PASS. |
| **12** | **`DT2-016`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **C + K** | `8408bca0`, `e4ed1f8b` | File cuối `二 w-093` (`public/audio/teacher-4089c1e626c9.mp3`) đổi MD5 `96E9AFBF → EE6A54C22FBE0224165A197611C775A9`, Whisper `zh` `'2'`/`'二'`, `-18,85 dBFS`, F0 lõi rơi đơn điệu thanh 4 (`Q1→Q3 = -5,46 st`, `coreDelta = -5,72 st`, `pred=4`), đồng bộ `f0-contours-s1.json`, `qa:audio` PASS, và `yubao-lang-audio-v4` đã lên live `a870568b`. |
| **13** | **`DT2-021`** | **`[ĐỦ ĐIỀU KIỆN KHÉP]`** | **A + B** | `87f3609e`, `0579936a`, `f636929a` | `DuoLessonScreen.ts:265` gọi thật `loadTopicScopedStageBundle()`, tải chunk Topic 1 `54.492 B` (`13,52 kB` gzip) thay vì gói Stage 1 `514.445 B` (**giảm `89,4%`**, `0` fetch `stage-1/{words,lessons}.json`); Probe 6 + `dt2021StageChunkLoader` (`2/2`) PASS. |

---

## PHẦN 2 — 3 MÃ ÁP QUYẾT ĐỊNH `RÚT / HOÃN V2` — **3/3 SẴN SÀNG CHỐT**

| Mã | Tên ngắn | Tab chủ | Căn cứ khoá & Bằng chứng cần thấy để ghi `ĐÃ RÚT (HOÃN V2)` | Điều kiện mở lại V2 |
|---|---|---|---|---|
| **`YL-144`** | Thanh điệu GĐ3 — chấm tự động F0 | **A + B** | Cổng hiệu chuẩn **`D-08`**: `src/config/featureFlags.ts:14` khoá cứng `ENABLE_AUTO_F0_TONE_GRADING = false as const` + `evaluateD08CalibrationGate()` (`:36–74`); `yl144FeatureFlagGate.test.ts` (**`2/2` PASS**). | Đủ đồng thời: UAT mic iPhone (`YL-012`), `≥ 300` bản thu người Việt chấm tay `κ ≥ 0,80`, holdout speaker-disjoint 60/40 đạt 4 ngưỡng `D08_CALIBRATION_THRESHOLDS`, và Gaia ký duyệt. |
| **`YL-147`** | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi | **A** | Phụ thuộc cứng `YL-144` & `D-08`: `0` nhánh đẩy kết luận thanh F0 vào `attemptLog`/`weaknessProfile` khi cờ `YL-144 = false`; `yl144FeatureFlagGate` + `yl146BotGd2Engine` PASS. | Chỉ mở lại **sau khi `YL-144` vượt cổng `D-08`** và vận hành ổn định. |
| **`DT2-012`** | AI live cho hồ sơ trẻ với bộ lọc an toàn riêng | **A + B** | Ngân sách V1 0 đồng (`D-14`) + bảo vệ trẻ em (`YL-140`): `src/services/ageBandPolicy.ts` khoá cứng `allowLiveAiConversation = false` cho mọi band tuổi; `yl135_140_141ComplianceEngine.test.ts` (**`3/3` PASS**). | Có ngân sách ngoài `D-14`, bộ lọc an toàn trẻ em 2 chiều đạt COPPA/NĐ 13, và cổng đồng ý phụ huynh riêng. |

---

## PHẦN 3 — 2 MÃ MỚI CHỜ MỞ TỪ GHI NHẬN LƯỢT 11 ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md))

| Mã đề xuất | Vấn đề | Tab chủ | Trạng thái & Commit | Bằng chứng đo được cần thấy để ĐÓNG |
|---|---|---|---|---|
| **`MỚI-12A`** *(mở rộng `DT2-018`)* | 3 token IPA Anh-Anh `ɒ` lọt trong `adaptiveLessonGenerator.ts:77,81` (+ dòng `82`) | **Tab A** *(+ K)* | **`[MỞ & ĐÓNG NGAY]`** (`22807059`, `105a3b93`, `3c1f3aeb`, `f636929a`) | Quét `ɒ` toàn `src/` (trừ `*.test.ts`) = **đúng `1` vị trí duy nhất** `src/data/lang/englishIpaData.ts:38`, **`0`** trong `src/services/`; `dt2018AdaptiveIpaGuard.test.ts` (**3/3 PASS**, có test gieo lỗi `105a3b93`) + Probe 8 + `qa:readings` PASS. |
| **`MỚI-12B`** *(mở rộng `DT2-009`)* | ~52 vị trí văn hành chính / lộ thuật ngữ nội bộ ngoài `DT2-009` trên 5 file (`authService.ts`, `securityGuard.ts`, `ProfileScreen.ts`, `SignOutConfirmModal.ts`, `ParentGateModal.ts`) | **Tab A + Tab B** *(phối hợp **Tab K** 3 assertion `securityGuard`)* | **`[CHỜ GAIA MỞ MÃ — P2]`** | Quét tĩnh 5 file = `0` chuỗi `"Vui lòng"`, `"Bạn thao tác hơi nhanh"`, `"bị từ chối"`, `"không hợp lệ"`, `"Firestore Rules"`, `"Firebase Console"`, `"gói Blaze"`, `"reCAPTCHA"`, `"524.288 ký tự"`, `"UTF-8"`, `"kẹp biên"`, `"mã kiểm tra toàn vẹn"`; giữ nguyên `code` máy; mở rộng `dt2009FriendlyErrors.test.ts` (có test gieo lỗi) + `npm test` (gồm `blockKReleaseGates`, `webAppSecAttacks`, `domChaosAllScreens`) PASS. |

---

## PHẦN 4 — 4 MỤC UAT MÁY THẬT ([SO-UAT.md](SO-UAT.md), `384c5e6a`)

| Mã UAT | Hiện tượng | Tab chủ | Trạng thái hiện tại | Bằng chứng đo được cần thấy để ĐÓNG (`ĐÃ KHÉP`) |
|---|---|---|---|---|
| **`UAT-BUG-001`** | Nút gạt Pinyin trong bài nghe không hiệu lực | **Tab B** | **`[ĐÃ LÊN LIVE a870568b — CHỜ USER KIỂM LẠI]`** (`2638d6e1`, `58a744a1`) | (1) `uatPinyinToggleInstant.test.ts` (`4/4`) & `yl014PinyinDefaultAndMemory.test.ts` PASS; (2) User bấm gạt Pinyin trong bài nghe trực tiếp trên điện thoại tại `https://yubao.online` thấy ẩn/hiện tức thì (`CHECKLIST-UAT-MAY-THAT.md` Mục `2A`). |
| **`UAT-BUG-002`** | Pinyin `谁` không nhất quán `shéi`/`shuí` (+ 49 ca đa âm) | **Tab C** | **`[ĐÃ LÊN LIVE a870568b — CHỜ USER KIỂM LẠI]`** (`fad81a03`, `a870568b`) | (1) `0` `shuí` / `15` `shéi` + sạch 58 ca đa âm ngữ cảnh + Whisper `15/15` đa âm PASS; (2) cổng `dt2024_zhPolyphoneSentence` (`0` lỗi) PASS; (3) User mở thẻ `谁` trên điện thoại chỉ thấy `shéi` (Mục `2C`). |
| **`UAT-BUG-003`** *(đối chiếu Gaia `UAT-BUG-004` HTTP 403)* | Đăng nhập Google lỗi trên điện thoại | **Tab B** *(`42a845c7`+`55452cd1`)* + **Tab K** *(CI `#48315608006`)* + **Gaia** *(4 Referrer `YL-134`)* | **`[ĐÃ LÊN LIVE a870568b — CHỜ USER KIỂM LẠI TRÊN MÁY THẬT]`** | (1) Deploy xanh 2 run liên tiếp đưa bản redirect `42a845c7` lên live `a870568b`; (2) Firebase Console đúng hết + Browser API key đủ 4 HTTP Referrer (giữ 3 API), đo `baobao-b23ad.firebaseapp.com` = **`HTTP 200 OK`**; (3) User chạm đăng nhập Google thành công trên điện thoại (Mục `1A`). |
| **`UAT-BUG-004`** *(liên thông `MỚI-12C`)* | Dạng bài `listen-tap`: nút `Phiên âm` / `IPA` vô hiệu | **Tab B** *(`4a603a71`)* + **Tab A** *(`903fa02f`)* + **Tab K** *(`qa:display-toggles`)* | **`[ĐÃ VÁ — CHỜ PUSH NHỊP KẾ & USER KIỂM LẠI]`** | (1) `listenTapAndAllKindsPhoneticToggle.test.ts` (`3/3` PASS) + `bankTilePhonetics` 3 ngôn ngữ (`903fa02f`); (2) `npm run qa:display-toggles` đạt `14/14` PASS & Push lên live; (3) User kiểm lại Mục `2B`/`3B`/`4B` trên điện thoại. |

---

## PHẦN 5 — ĐỢT KIỂM LẠI ĐỘC LẬP 09/12 (PHÁT HIỆN TUYẾN CODE + `D1–D12` TUYẾN LIVE)

### 5A. Các phát hiện tuyến code (`RECHECK-2026-12-09.md`)

| Mã đề xuất | Vấn đề đo trực tiếp | Tab chủ | Trạng thái & Commit | Bằng chứng đo được cần thấy để ĐÓNG |
|---|---|---|---|---|
| **`MỚI-12C`** *(+ `RECHECK-ENJA-TOGGLE`)* | `translate-to-target` chết nút Phiên âm/IPA + `pattern-cloze` thiếu phiên âm câu đề | **Tab B** *(+ **Tab A** `903fa02f` + cổng **Tab K**)* | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`4a603a71`, `508eec7e`, `903fa02f`) | `resolveLangSentencePhonetic()` phủ 100% 17 khung EN + 16 khung JA của `pattern-cloze` (0 `ɒ`, giữ `___`/`＿＿`) + nối `[data-tile-phonetic]` cho `translate-to-target`/`listen-tap`; `listenTapAndAllKindsPhoneticToggle.test.ts` (**`3/3` PASS**) + `displayToggleWiringGate.test.ts` Tests 1–4 (**`4/4` PASS**). |
| **`MỚI-12D`** | Công tắc *"thống kê ẩn danh"* ở `ProfileScreen.ts` là **công tắc giả** — 2 phía: B ghi khoá mồ côi `TELEMETRY_OPTIN_KEY` (`:162–167,808–821`, không gọi `saveSettings`); A trước đó `0` caller production | **Tab A** *(consumer ĐÃ XONG)* + **Tab B** *(mặt UI `chưa lên cây`)* | **Engine A: `[ĐÃ VÁ]`** (`b54b9f99`, `9b741abd`) · **UI B: `[CHƯA LÊN CÂY — CHỜ GAIA CHỐT PA1/PA2]`** | (1) Vế A đã đạt: `recheckMoi12dTelemetryConsumer.test.ts` (`4/4` PASS, mặc định tắt `0` bucket, tắt/đổi trẻ em xoá ngay outbox, `0` PII / `0` gửi mạng); (2) Vế B (`ProfileScreen.ts`): `0` khoá `TELEMETRY_OPTIN_KEY`, làm theo PA Gaia chốt (**PA2 ẩn V1 khuyến nghị** hoặc PA1 nối `saveSettings` với nhãn *"chỉ gom cục bộ, 0 gửi mạng"*); (3) khớp `HO-SO-STORE.md`, `qa:anonymity` & `npm test` PASS. |
| **`MỚI-12E`** *(+ rà 144 cặp ZH chưa căn)* | ~108 từ tiếng Trung lệch cách đọc thẻ↔ví dụ + 2 lỗi pinyin cứng (`音乐 "yīn lè"`, `变为 biàn wèi`) + 144 cặp chưa căn tự động | **Tab C** | **`[ĐÃ VÁ XONG — ĐÃ LÊN origin]`** (`f10d2bf4`, **`570c23cd`**) | (1) `f10d2bf4`: `0` `yīn lè`, `0` `变为` `biàn wèi`, vá `207` trường / `20` tệp ZH; (2) **`570c23cd`**: rà tay đủ 144 cặp chưa căn, sửa **38 ca lệch thật** (`zh-unaligned-examples-manual-audit.json`), nâng Gate #26 `zhCardExamplePinyin` hiểu `儿` hoá + Latin → **`15.293` cặp, `unaligned = 0`, `errors = 0`**; (3) `prereq:check` (`7732f399`) + `qa:readings` + `audioBlockGates` (`24/24`) PASS. |

### 5B. Các mục kiểm lại tuyến live (`RECHECK-LIVE-2026-12-09.md` `D1–D12` + `MỚI-12H`)

> [!IMPORTANT]
> **Minh bạch nguồn `RECHECK-LIVE-2026-12-09.md` (`D1–D12`):** Tệp gốc `RECHECK-LIVE-2026-12-09.md` hiện **`chưa lên cây`** (`docs/audit/` & `origin/main` chưa có tệp này). Bảng dưới đây gom đủ mọi mục `D1, D2, D5, D6+D7, D8+D9, D10, D11+D12, MỚI-12H` **đã có commit & test xác minh trực tiếp trên cây**, còn các mục `D3`/`D4` chưa có tệp nguồn để đối chiếu tên mục.

| Mã kiểm lại | Vấn đề đo trực tiếp trên cây | Tab chủ | Trạng thái & Commit | Bằng chứng đo được cần thấy để ĐÓNG |
|---|---|---|---|---|
| **`D1`** | Sập lộ trình Trung lỗi IndexedDB + nút thoát màn lỗi chết | **Tab B** *(cổng **Tab K** Test 6)* | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`ef2280d1`) | `src/router.ts` tự `resetDbHandle()` & nạp lại 1 lần + 3 nút thoát sống kể cả cùng hash `#/path`; `d1RouterErrorRecovery` (**`3/3` PASS**) + Test 6 PASS + kiểm live theo `TAB-B.md` Mục 2. |
| **`D2`** *(`MỚI-12F`)* | Pinyin/IPA/Romaji tự bật lại trong `.feedback-bar` & tap-to-peek khi công tắc đang `Tắt` | **Tab B** + **Tab K** *(vá regex `:145`)* | **`[ĐÃ VÁ — `c78f3715`/`15979cec` MỚI Ở LOCAL, CHỜ P0-1..3]`** (`25177d90`, `c78f3715`, `15979cec`) | Bỏ `feedback ? true`, bảo vệ chữ Việt khi lọc Pinyin, chặn race `renderSummary()`; `d2FeedbackAndPeekRespectToggle` (**`2/2` PASS** `3/3` lượt liên tiếp) + Test 5 PASS + kiểm live theo `TAB-B.md` Mục 2. |
| **`D5`** | Bộ đếm tiến độ Tiếng Trung kẹt `0` (muối `'dev-fallback'`, `yubaoScore` làm tròn `0%`) | **Tab A** | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`614f3a95`) | `localDataCrypto.ts` lưu `yubao-device-id-v1` + tự hồi phục muối `'dev-fallback'`; `yubaoScore.ts` nhận `zh:f0:1..4`/`f0:1..4`/`l1..l18` & `coveragePct >= 1%`; `DuoLessonScreen.ts` truyền `completedLessonId`; `recheckD5ZhProgressCounters` (**`3/3` PASS**) + `wave2Cluster3Remaining` (`10/10`) PASS. |
| **`D6 + D7`** | Lego lộ đáp án `(ghép từ ...)`, nhảy tổng câu & số liệu accuracy mâu thuẫn | **Tab A** | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`173c7332`) | Gỡ 6 chuỗi lộ đáp án (`duoSessionGenerator.ts:1261-1308`), cố định `plannedTotal` qua `formatSessionProgressLabel()` (3 màn), `computeUnifiedSessionMetrics()` (`firstTryAccuracyPct <= accuracyPct`); `recheckD6D7SessionIntegrity` (**`3/3` PASS**) + `wave3` (`12/12`) PASS. |
| **`D8 + D9`** | Nút `"Giải thích lỗi sâu"` chết/treo & chạm thẻ từ vựng không phản hồi | **Tab B** | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`eb7623c7`) | Fallback cục bộ cho `explainAnswerWithAi()` (chạy cả offline) + phản hồi chọn & `"🔊 Đang nghe: ..."` khi chạm thẻ từ ở 4 màn; `d8d9ExplainAndVocabTapUi` (**`2/2` PASS**) + kiểm live theo `TAB-B.md` Mục 2. |
| **`D10`** | Dòng `Nghĩa:` chép chính tả lặp Hán tự thay vì nghĩa tiếng Việt thật | **Tab B** | **`[ĐÃ VÁ — ĐÃ LÊN origin, CHỜ P0-3]`** (`03c6f497`) | `resolveDictationMeaningAndPinyin()` (`RadioScreen.ts`) + khiên chặn Hán tự (`ListeningCycle4Step.ts`), quét sạch **28/28 bài** Stage 1–4; `d10DictationMeaningViUi` (**`2/2` PASS**) + `yl035DictationUi` (`2/2`) PASS. |
| **`D11 + D12`** *(`MỚI-12G`)* | Nhãn `"Xếp hạng"` lệch trang, nút `✕` hardcode `#/path`, EN/JA mặc định Chặng 4 | **Tab B** *(cổng **Tab K** Test 7)* | **`[ĐÃ VÁ — MỚI Ở LOCAL, CHỜ P0-1..3]`** (`709b84e0`) | Đổi nhãn → `"Tiến độ tuần"`, nối `getFocusBackHref()` (`router.ts` → `AppShell.ts`), tách `LangPathScreen` khỏi `startingLevel` ZH; `d11d12NavAndDefaultStageUi` (**`3/3` PASS**) + `displayToggleWiringGate` (**`7/7` PASS**, Test 7 `418ms`, mở khoá Bước `#17`!). |
| **`MỚI-12H`** *(Lẫn tiếng 6 mục nghi ngờ + `stop-on-navigate`)* | Tiếng lẫn giữa các màn hình lúc chuyển route trên live | **Tab C** *(vế đĩa)* + **Tab B** *(vế `router.ts`)* | **`[ĐÃ VÁ ĐỦ C+B — `4e2ffd29` MỚI Ở LOCAL, CHỜ P0-1..3]`** (`7558e567`, `63b6ed49`, `4e2ffd29`) | (1) **Vế đĩa C:** `0/6` clip bleed trên đĩa, cổng 4 tầng `qa:audio` (`17.837/17.837` MP3 `0` collision/duration anomaly, `5.183` clip ngắn `0` multi-burst, Whisper `90/90` PASS, `audioBlockGates` `24/24` PASS); (2) **Vế runtime B (`4e2ffd29`):** `stopAllRouteAudio()` ở `router.ts` dừng mọi audio/`speechSynthesis`/`<audio>` rời khi đổi trang; `moi12hRouterAudioStop` (**`2/2` PASS**). |
| **`D3`, `D4`** *(nếu tách ngoài `UAT-BUG-003`/`004`)* | *(Tệp nguồn `RECHECK-LIVE-2026-12-09.md` **`chưa lên cây`**)* | *Theo tệp gốc của Gaia* | **`[CHƯA LÊN CÂY — CHỜ TỆP NGUỒN]`** | Gaia đối chiếu trực tiếp `D3`/`D4` với bản gốc `RECHECK-LIVE-2026-12-09.md` (hoặc chép tệp vào `docs/audit/` để Tab N bổ sung không sót). |

---

## PHẦN 6 — PHỤ LỤC: 5 MÃ NỘI DUNG TAB C MỚI XONG, BỘ LỆNH CỔNG TỔNG & GỌN SỔ

### 6A. 5 mã nội dung Tab C sẵn sàng kiểm chung Lượt 12 (`[SẴN SÀNG KIỂM 5/5]`)
| Mã | Tab chủ | Commit | Bằng chứng đo được cần thấy để ĐÓNG |
|---|---|---|---|
| **`DT2-020`** | **C + K** | `377826d1`, `8478e872` | Đóng gộp cùng `YL-111` (4 WOFF2 `463,17 KB`, `0` thiếu glyph, `qa:fonts` + `qa:fonts:dist` xanh CI). |
| **`DT2-025`** | **C** | `f44bf28f` | Chuẩn hoá 565 vị trí biến điệu `一`/`不` âm gốc; `dt2025_yiBuCitation` (`17.705/17.705`, `0` lỗi) PASS. |
| **`DT2-026`** | **C** | `d862ed16` | Chuẩn hoá 509 vị trí thanh trung tính 25 luật; `dt2026_neutralTone` (`17.705/17.705`, `0` lỗi) PASS. |
| **`YL-030`** | **C** | `e61da982`, `a870568b` | Phủ `1.314/1.314` IPA EN với CMUdict + cổng `enIpaCrossConsistency` (`1.532` mục, `0` xung đột) & `jaKanaRomajiAlignment` (`1.554` mục, `0` lỗi) PASS. |
| **`YL-017`** | **C** *(K đồng bộ DAG `bd95e9b4`)* | `efc0739d`, `bd95e9b4` | Hạ stage 75 hư từ cơ bản ZH (`57→S1`, `18→S2`), rò rỉ nhóm 75 hư từ giảm `205 → 11` (`-94,6%`), đồng bộ `readings.json` (`drift=0`), `f0-contours`, `peaks`, `prereq-map.json` (`7732f399`), cổng `yl017_functionWordsStage` (`75/75`, `0` lỗi) + `prereq:check` PASS. |

### 6B. Đề xuất chốt gọn sổ cùng Lượt 12 ([DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md))
- **`Q8` (8 mã đã phủ hoàn toàn / trùng ô dù):** đề xuất đóng gộp/rút 1 lượt (`YL-097`, `YL-108`, `YL-129`, `YL-138` đã phủ; `YL-019`, `YL-101`, `YL-103`, `YL-104` trùng/ô dù).
- **`Q9(B)` (2 mã hoãn V2):** đề xuất lật `ĐÃ RÚT (HOÃN V2)` cho `YL-031` (`D-09`) và `YL-032` (`D-10`).

### 6C. Bộ lệnh chốt chung 1 lượt cho Gaia (`18` cổng QA + `tsc` + `vitest` + `build`)
Chạy trực tiếp theo danh sách trong [docs/audit/trang-thai/TAB-K.md](trang-thai/TAB-K.md) & [TAB-A.md](trang-thai/TAB-A.md):
`npx tsc --noEmit` · `npm run prereq:check` · `qa:content` · `qa:readings` · `qa:audio` · `qa:strokes` · `qa:regression` · `qa:profile` · `qa:secrets` · `qa:xss` · `qa:assets` · `qa:anonymity` · `qa:fonts` · `qa:display-toggles` (`14/14`) · `qa:engine-probe` (`25/25`) · `qa:twa` · `qa:domain-tls` · `npm test` · `npm run build` · **`verify-live-deploy` (`P0-3`) & `verify-mirror-parity` (`P0-4`)**.
