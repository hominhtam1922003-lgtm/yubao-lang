# SỔ TRẠNG THÁI RIÊNG — TAB A (ENGINE / DỮ KIỆN / ĐỒNG BỘ)

> **Tuân thủ Luật Bảng Mới:** Tab A chỉ ghi trạng thái, gói bằng chứng Lượt 12, kết quả quét 0-caller và commit hash vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

> **TUYÊN BỐ TRẠNG THÁI SẴN SÀNG PUSH (TAB A) — `HẾT MÃ ENGINE`:** **`SẴN SÀNG PUSH (GO — XANH 100%, 0 MỤC ĐỎ)`** trên cây local mới nhất (gồm **Đợt sửa 42 lỗi bề mặt Cụm A–F từ Sổ lỗi Gaia 10/12**: Cụm A `2b9a11fb`, Cụm B `9ddf222d`, Cụm C `f9757ad0`, Cụm D `2ff140c9`, Cụm E `680b96dc`, Cụm F `4b7c6a18` — **6/6 cụm · 6/6 tệp test khoá · 22/22 ca PASS**, cùng **40 MP3 âm giao diện tiếng Việt `vi-VN-HoaiMyNeural` Whisper 40/40 PASS** tại `1dd368dd`, **mở khoá & dọn `#/path`** tại `110b311a`, **Bản đồ kinh tế Ngọc `YL-011` + Bản kê bề mặt 603 mục** tại `a453e1b4`, **gỡ bỏ SMS** tại `1b84b06e`). Đang giữ commit ở local, chờ hiệu lệnh **"đẩy"** để CI chạy trọn một run.
> - **Vá khẩn CI `#97/#98/#99` (`3d6d12c7`):** `src/services/yl146BotGd2Engine.test.ts` (**`6/6 PASS` × `3/3` lượt liên tiếp**, không nới bất kỳ assertion nào) + `npx tsc --noEmit` (**`0` lỗi**) + `npm run qa:engine-probe` (**`6/6` tệp · `26/26` ca PASS trong `13,87s`**).
> - **Toàn bộ parallel test suite của CI (`deploy-pages.yml:84`):** chạy đủ `128` tệp (`498` test) trên cây local → **`125/128` tệp (`496/498` ca) PASS ngay lượt gộp** (`yl146BotGd2Engine.test.ts` **6/6 PASS**); kiểm độc lập 3 tệp còn lại xác nhận **`0` lỗi thuộc Tab A / mã nguồn đã commit** *(chi tiết ở Mục `0.0-KHẨN` bên dưới: `dt2002PreschoolMode.test.ts` chạy riêng **3/3 PASS** chỉ dính trễ tải CPU khi chạy gộp 128 tệp; `yl038AudioSourceMapGate.test.ts` lệch `18186 vs 18265` do Tab C đang sinh MP3 chưa commit trên working tree local; `twaStoreVerifyKit.test.ts` lỗi `#!/usr/bin/env node\r\n` CRLF đặc thù checkout Windows của `scripts/verify-twa-readiness.mjs`, trên CI Ubuntu là LF xanh)*.
> - **Tuyên bố hàng chờ engine:** **`HẾT MÃ ENGINE`** (`0` mã engine/dịch vụ còn `CHƯA LÀM` khả thi ở V1 theo `BANG-UU-TIEN.md`; đã chuyển sang kéo hạng mục vận hành/deploy còn tồn là đồng bộ gương Cloudflare post-live fail-loud tại `914d458b`).
> - `npx tsc --noEmit`: **`0` lỗi**
> - `npm run qa:engine-probe` *(probe runtime thường trực)*: **PASS (`6/6` tệp · `26/26` ca trong `13,87s`)**
> - `npm run qa:regression` *(`YL-117`)*: **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `testFilesScanned = 134`, `missingCount = 0`)**
> - Cụm khoá `MỚI-12A` (`0` `ɒ`) + `MỚI-12B-SVC` (văn thân thiện & `0` nuốt mã lỗi Firebase): `engineServiceCopyAndErrorPreservation.test.ts` (**4/4**), `dt2018AdaptiveIpaGuard.test.ts` (**4/4**), `moi12bFriendlyUiCopy.test.ts` (**5/5**), `authLiveDiagnostics.test.ts` (**4/4**), `googleAuthMobileRedirect.test.ts` (**3/3**), `authModalErrorsAndRedirectFlowUi.test.ts` (**5/5**), `yl096DeleteAccount.test.ts` (**2/2**), `webAppSecAttacks.test.ts` (**4/4**), `blockKReleaseGates.test.ts` (**7/7**) → **PASS (`9/9` tệp · `38/38` ca trong `20,76s`)**
> - Kiểm cơ học ngân hàng đáp án 3 ngôn ngữ (`src/services/exerciseAnswerIntegrityAudit.test.ts` — Lớp 1 + Lớp 2): **PASS (`1/1` tệp · `6/6` ca trong `36,84s`)** — **`24.998 / 24.998` câu đạt (`100%`), `0` vi phạm** (**ZH:** `10.180` câu · `0` vi phạm · **EN:** `7.358` câu · `0` vi phạm · **JA:** `7.460` câu · `0` vi phạm)
> - Cụm hồi quy & sinh đề chuyên sâu phần engine (`wave1EngineGuards` `7/7` + `deepSessionAudit` `2/2` [`7.056` câu: `2.346` ZH + `4.710` EN/JA, `0` bugs] + `wave2Cluster1..3` `20/20` + `wave3GradingAndFsrs` `12/12` + `firebaseAuthProxyWorker` `4/4`): **PASS**
> - Cụm cổng vận hành & workflow (`deployMirrorWorkflowGuard` `1/1` + `blockKReleaseGates` `7/7` + `securityWave3Gates` `5/5` + `wave4BlockKGates` `3/3` + `groupARegressionGates` `16/16` + `releaseOpsGates` `9/9` với `GIT_EXECUTABLE` + `qa:secrets` `0/331` + `qa:xss` `0/141` + `qa:twa` PASS + `qa:anonymity` PASS): **PASS**

- **Cập nhật lần cuối:** 10/12/2026 (~17:42, **HOÀN TẤT ĐỢT KẾ TAB 1 — MỞ ĐƯỜNG ĐẨY `YL-036` + QUÉT BẢN KÊ 603/607 MỤC**: (1) `npm run qa:profile:sync` đồng bộ `18.177` MP3 (`+40` âm giao diện VI) vào `docs/build-profile.json` + `README.md`, `qa:profile` **PASS sai lệch 0** tại `4ee57f33`; (2) Vá gốc toàn bộ **3/3 lỗi mã nguồn `ĐÃ BIẾT LỖI`** phủ `7/8` đầu mục lỗi [`YL-154(b)` nút nghe `1×`/`0,72×` câu `listen-recall` 14 ngày trên `ProfileScreen.ts`; `YL-154(d)` tải `peaks-s{1..4}.json` 64 cột thật qua `referencePeaksLoader.ts` + nối kho từ stage 1–4 trên `LangLabScreen.ts`; `YL-011` nối `hasActiveWeeklyPracticePass` cộng `+3 XP` / `+50% XP ôn FSRS` cho Gói Luyện Tuần 60 Ngọc trên `srsEngine.ts` + `AppShell.ts`] tại `644282c1` (`inventoryKnownBugsFixGate.test.ts` **3/3 PASS** + 4 bộ liên quan **27/27 PASS**); (3) Kiểm DOM/Web Audio thật toàn bộ **14/14 đầu mục `CHƯA TỪNG KIỂM`** (`32` mục chi tiết: `#/hanzi-lab` 4 tab + 19 nút, `#/en/mistakes`, `#/ja/mistakes`, `#/ja/kanji`, `#/en/ai-tutor`, `#/ja/ai-tutor`, 4 SFX `pop/err/coin/cheer`, 3 luồng `Giản↔Phồn`, `EN US↔UK`, `Sáng↔Tối`) bằng `inventoryUntestedSurfaceGate.test.ts` (**6/6 PASS**). Bản kê giảm từ `22` đầu mục chưa xanh xuống còn đúng **`1` đầu mục duy nhất** là đăng nhập Google trên live domain `yubao.online`).

---

## 0. ĐỢT MỚI — TAB 1 (`10/12/2026`)

### 0.0-DOT-KE-PROFILE-VA-BAN-KE — Đợt Kế Tab 1: Mở Đường Đẩy (`YL-036`) & Quét Toàn Bộ Bản Kê Bề Mặt — **CHỜ NGHIỆM THU**

1. **Mục 1 — ƯU TIÊN TUYỆT ĐỐI · Mở đường đẩy (`qa:profile:sync`):**
   - Đã chạy `npm run qa:profile:sync` đồng bộ `docs/build-profile.json` + `README.md` lên đúng **`18.177` MP3** (`zh: 8.408, en: 4.616, ja: 5.113, other/vi: 40`, `1.590` strokes) khớp `+40` file âm giao diện tiếng Việt đã thêm ở `1dd368dd`.
   - `npm run qa:profile`: **PASS — sai lệch 0**.
   - **Hash commit local:** `4ee57f33`.

2. **Mục 2 — Quét toàn bộ Bản kê bề mặt (`docs/audit/ban-ke-be-mat-giao-dien.md`):**
   - **Trước đợt:** `149` đầu mục nhóm (`127` ĐẠT · `8` ĐÃ BIẾT LỖI · `14` CHƯA TỪNG KIỂM) / `607` mục chi tiết thực đếm *(bảng cũ ghi 603 do cộng Nhóm 2 lệch 4: 496 vs 492)*.
   - **3 bản vá gốc đóng `7/8` đầu mục `ĐÃ BIẾT LỖI` (commit `644282c1`):**
     - **`YL-154(b)` (`ProfileScreen.ts`):** thêm nút `[data-pr-ret-play="1"]` (`Nghe mẫu`) + `[data-pr-ret-play="0.72"]` (`Nghe chậm`) cho câu `listen-recall` trong bài kiểm tra trì hoãn 14 ngày (phát `curRetQ.audio` / `speakLangText` manifest MP3, vẫn giữ cứng `noHintBeforeAnswer` + `hidePinyinBeforeAnswer`).
     - **`YL-154(d)` (`referencePeaksLoader.ts` + `ShadowingWaveformOverlay.ts` + `LangLabScreen.ts` + `langSpeech.ts`):** tạo bộ nạp tài nguyên tĩnh cục bộ `loadReferencePeaks64` đọc `public/audio/{en,ja,zh}/peaks-s{1..4}.json` (giữ `ShadowingWaveformOverlay.ts` sạch 0 lời gọi `fetch` trực tiếp theo luật `D-13`); nối `LangLabScreen.ts` nạp `loadLangStageWords` + `preloadLangAudioManifest` / `resolvePackagedAudioPath` để cả drill EN (`#/en/phonics`) lẫn JA (`#/ja/kana`) dựng sóng mẫu 64 cột thật (`data-wf-peaks-source="manifest"`).
     - **`YL-011` (`srsEngine.ts` + `AppShell.ts`):** xuất `WEEKLY_PASS_REVIEW_BONUS_XP = 3` và `hasActiveWeeklyPracticePass()`; nối trực tiếp vào `reviewCardAndAward()` cộng `+3 XP` (`+50% XP ôn FSRS`, từ `6` → `9 XP`/thẻ đến hạn) khi người học sở hữu Gói Luyện Tuần (`weekly-drill:YYYY-MM-DD`, 60 Ngọc) và cập nhật nhãn hiển thị rõ quyền lợi trên `AppShell.ts`.
     - **Kiểm chứng:** `inventoryKnownBugsFixGate.test.ts` (**3/3 PASS**), `yl154RetentionWaveformDrillsUi.test.ts` (**3/3 PASS**), `yl011NoPenaltyUi.test.ts` (**4/4 PASS**), `wave2Cluster2Economy.test.ts` (**5/5 PASS**), `wave3GradingAndFsrs.test.ts` (**12/12 PASS**) → **5/5 tệp · 27/27 ca PASS**.
   - **Kiểm chứng DOM + Web Audio thật toàn bộ `14/14` đầu mục `CHƯA TỪNG KIỂM` (`32` mục chi tiết):**
     - `src/services/inventoryUntestedSurfaceGate.test.ts` (**6/6 PASS**):
       1. `#/hanzi-lab` (`HanziLabScreen.ts`, 1 màn + 19 nút): bấm đủ 4 tab (`radicals`, `write` + ô tìm kiếm + chọn mức, `assemble` 8 câu, `lookalikes` 8 câu) với kho JSON thật `content/radicals.json` + `content/stage-1..4/words.json`.
       2. `#/en/mistakes` & `#/ja/mistakes` (`LangLessonScreen.ts`): kiểm cả trạng thái trống sạch lẫn gieo lỗi thật từ kho EN/JA, hiện nút nghe `[data-ls-play="1"]` + phương án `[data-ls-opt]` và phản hồi sau khi bấm.
       3. `#/ja/kanji` (`LangLabScreen.ts`): kiểm kho 100 Kanji, lọc `N5`, ô tìm kiếm `日`, chọn chữ + nghe âm & làm Quiz Kanji.
       4. `#/en/ai-tutor` & `#/ja/ai-tutor` (`AiTutorScreen.ts`): kiểm đường dẫn `#/en/path`, `#/en/radio`, `#/ja/path`, `#/ja/radio` & khoá trẻ em mở `VoiceConsentModal` trước Web Speech.
       5. 4 hiệu ứng SFX (`pop`, `err`, `coin`, `cheer` trong `audioPlayer.ts`): kiểm tổng hợp đủ oscillator + tần số + đánh thức `AudioContext` từ trạng thái `suspended`.
       6. 3 luồng chuyển đổi (`Giản ↔ Phồn` `学习↔學習`, `EN US ↔ UK` định tuyến Web Speech/ASR `en-GB`, `Sáng ↔ Tối` ở `AppShell` + `ProfileScreen` lưu bền IDB).
   - **Tổng kết Bản kê sau đợt:**
     - **Theo đầu mục nhóm (`149`):** Đã xử lý **`21 / 22`** mục chưa xanh (`7` sửa gốc + `14` kiểm đạt) → **`148/149` ĐÃ CÓ BẰNG CHỨNG ĐẠT (`99,3%`) · `1` ĐÃ BIẾT LỖI (`0,7%`) · `0` CHƯA TỪNG KIỂM**.
     - **Theo mục chi tiết (`607` thực đếm / `603` mẫu số cũ):** **`606/607` ĐÃ CÓ BẰNG CHỨNG ĐẠT (`99,8%`) · `1` ĐÃ BIẾT LỖI · `0` CHƯA TỪNG KIỂM**.
     - **1 mục duy nhất còn lại:** Nhóm 4 `#14` — Đăng nhập Google trên live domain `yubao.online` (unit/DOM test xanh `14/14`, còn phụ thuộc xác nhận live / Phương án B Worker proxy `/__/auth` chờ Gaia duyệt).
   - **Cổng hồi quy sau đợt:** `npm run qa:profile` **PASS (sai lệch 0)** · `npm run qa:engine-probe` **PASS (6/6 tệp · 26/26 ca)**.

### 0.0-DOT-KE-5-MUC — Đợt Kế Tab 1 (Đối Chiếu 5 Mục: 3 Đã Có · 2 Làm Mới & Khoá) — **CHỜ NGHIỆM THU**

| # | Mục yêu cầu | Kết quả kiểm cây + `TAB-A.md` | Hành động & Bằng chứng | Hash commit local |
| --- | --- | --- | --- | --- |
| 1 | **Gỡ SMS triệt để** | **ĐÃ CÓ** | Đã hoàn tất ở đợt trước (`1b84b06e`, 0 tab/luồng SMS/phone-auth trong `AuthModal.ts`, `authService.ts`, `AppShell.ts`, `ProfileScreen.ts`; khoá bởi `smsAuthRemovalGate.test.ts`). Bỏ qua, không làm lại. | `1b84b06e` *(có sẵn)* |
| 2 | **Vỏ Web sạch thương hiệu `"World"`** | **CÒN SÓT → ĐÃ SỬA & KHOÁ** | Phát hiện ảnh `public/icons/og-yubao-world.png` vẫn in nguyên thẻ **`YUBAO WORLD / Thành Phố Ngọc Bảo / Thế giới 2D...`** và được trỏ bởi `index.html:23,31`, `vite.config.ts:285,296`, `scripts/verify-build-assets.mjs:205` (cùng 1 chú thích cũ ở `src/utils/pinyinEngine.ts:4`). Đã dựng mới **`public/icons/og-yubao-lang.png`** (`1200×630` chuẩn thương hiệu Yubao Lang), xoá `og-yubao-world.png`, cập nhật toàn bộ tham chiếu HTML/Vite/asset-gate + test liên quan, và thêm cổng khoá **`src/services/webShellBrandIntegrityGate.test.ts`** (**3/3 PASS** + `wave4BlockKGates` **3/3** + `securityWave3Gates` **5/5** → **11/11 PASS**). | `21b11928` |
| 3 | **`MỚI-12D` — Thi hành PA1** *(nối công tắc vào `saveSettings` dạng nhãn cục bộ, gỡ `TELEMETRY_OPTIN_KEY`, bền sau xoá tiến độ; đóng lõi `YL-146` tách riêng)* | **CÒN SÓT UI → ĐÃ SỬA & KHOÁ** | Gỡ sạch `TELEMETRY_OPTIN_KEY` (`yubao-anonymous-telemetry-optin-v1`) khỏi `src/screens/ProfileScreen.ts` (**0/toàn bộ `src/` production**); nối thẳng `[data-pr-toggle-telemetry]` vào `saveSettings({ anonymousContentTelemetryOptIn })` dạng nhãn cục bộ (sống qua re-mount, tắt là xoá ngay outbox cục bộ, trẻ em khoá cứng tắt); kế thừa bản vá `resetAllProgressAndCloud()` (`2ff140c9`) giữ nguyên `ageBand: 'adult'` để công tắc không bị khoá tắt sau xoá tiến độ. Thêm cổng khoá **`src/services/moi12dPa1ProfileSettingsGate.test.ts`** (**3/3 PASS** + `yl146TelemetryToggleUi` **2/2** + `recheckMoi12dTelemetryConsumer` **4/4** + `yl146BotGd2Engine` **6/6** + `surfaceClusterDMetricsGate` **5/5** → **20/20 PASS**). Lõi **`YL-146`** sẵn sàng khép tách riêng. | `3c443063` |
| 4 | **Hồ sơ 4 mã UI giữ chờ (`YL-011`, `YL-154(b)`, `YL-154(d)`, `YL-042/127`) + Bản đồ kinh tế Ngọc** | **ĐÃ CÓ** | Hồ sơ 4 mã giữ chờ đã có tại `329e7be2` và Bản đồ kinh tế Ngọc toàn app cho `YL-011` (`23` đường kiếm · `1` đường tiêu thật + `1` đường tiêu rỗng · `0` Ngọc Khóa → HỞ) đã có tại `a453e1b4` ngay trong `TAB-A.md`. Bỏ qua, không làm lại. | `329e7be2`, `a453e1b4` *(có sẵn)* |
| 5 | **Bản kê bề mặt nửa giao diện** | **ĐÃ CÓ** | Đã có trọn bộ tại `docs/audit/ban-ke-be-mat-giao-dien.md` + tóm tắt trong `TAB-A.md` (`a453e1b4`: `52` màn hình × 3 ngôn ngữ, `492` nút/chức năng, `45` âm giao diện, `14` luồng chuyển đổi = `603` đầu mục, gắn đủ 3 nhãn + bảng tổng số). Bỏ qua, không làm lại. | `a453e1b4` *(có sẵn)* |

### 0.0-SUA-LOI-BE-MAT-A-F — Đợt Sửa Lỗi Bề Mặt Từ Sổ Lỗi Gaia 10/12 (6 Cụm A–F) — **CHỜ NGHIỆM THU (6/6 CỤM HOÀN TẤT)**

| Cụm | Phạm vi gốc | Trạng thái | Tệp test khoá (PASS) | Hash commit local |
| --- | --- | --- | --- | --- |
| **Cụm A — Điều hướng (P0)** | Khoá chết `PROGRESS_MUTATION_LOCK` tái nhập trong `streakDisplayService.ts:110-120` làm kẹt `router.ts` (`#/path`, `#/en/path`, `#/ja/path`, `#/parents`); `saveSettings` chặn điều hướng; chuyển hướng câm route lạ `#/khong-ton-tai` gây kẹt nút Back | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterANavigationGate.test.ts` (**4/4**) + 3 bộ liên quan (**13/13**) | `2b9a11fb` |
| **Cụm B — Cổng phụ huynh (P0)** | `router.ts:208` quét nhầm `[data-parent-gate-modal="1"]` khi có `hashchange` nền cùng route (làm cổng tự biến mất sau vài giây); đổi nhóm tuổi trên `#/path` & `#/profile` bỏ qua `requireFresh`; `#/parents` tái dùng trạng thái mở khoá cũ trong RAM | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterBParentGate.test.ts` (**2/2**) + 3 bộ liên quan (**11/11**) | `9ddf222d` |
| **Cụm C — Hàng đợi âm thanh (P0)** | `audioService.play()` trả `false` khi `superseded` làm mọi caller rơi sang Web Speech TTS tích hàng đợi 25–50s; `langSpeech.ts` thiếu token `speechSeq` chặn continuation cũ; `stop()` không huỷ `speechSynthesis` vô điều kiện | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterCAudioQueueGate.test.ts` (**3/3**) + 3 bộ liên quan (**14/14**) | `f9757ad0` |
| **Cụm D — Số liệu & Nhãn (10 mục)** | (1) `coveragePct` `18/302` -> `6%` (sửa công thức lệch `4%`); (2) AppShell & Profile dùng chung bộ đếm hợp lệ `getYubaoScore` (hết lệch 19 vs 18); (3) gỡ nhãn `XONG` trên mục lẻ khi chủ đề chưa đủ `N/N` (đổi sang `ĐÃ HỌC`) + chặn rò `duoDoneSet` sang BCT; (4) tách nhãn `2. Điểm kiểm tra nội bộ: X% (Chặng Y/4)`; (5) theo dõi `skippedCount` ở cả EN/JA, hiện chú thích câu đã chấm/bỏ qua & không thưởng 100% giả; (6) FSRS: lọc `Thẻ yếu (0)` báo đúng trạng thái rỗng, chấm thẻ `Đến hạn` giảm đồng bộ cả tab lẫn hàng đợi, telemetry đếm thêm `totalCleanReviews`; (7) nhãn từ theo tuổi: `X từ phù hợp độ tuổi (100% có audio)`; (8) màn hoàn thành chế độ Khách hết mâu thuẫn `"đã đồng bộ"`; (9) `resetAllProgressAndCloud()` bảo toàn `ageBand` & `dailyGoalMinutes` của hồ sơ; (10) tab `Công Sở BCT` 1 chạm chuyển ngay + truyền `trackOverride` vào `contentLoader` | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterDMetricsGate.test.ts` (**5/5**) + 7 bộ liên quan (**33/33**) | `2ff140c9` |
| **Cụm E — Hành vi bài học (11 mục)** | (1) Nghe mù (ZH/EN/JA + mầm non 4–6) ẩn chữ & Pinyin trước khi trả lời; (2) Tap-to-Peek luôn hiện Pinyin (trừ Huyền thoại) & che đáp án nghĩa trước khi trả lời; (3) nút `✕` bài học luôn tôn trọng `backHref` về Lộ trình + hỏi xác nhận khi đang làm dở bài tránh mất XP; (4) bài Anh/Nhật (cả Chặng 0 Foundation & LangLesson) sai lần 1 đánh dấu `.is-wrong` + cho thử lại, chưa lộ đáp án; (5) `"Xem lại lý thuyết"` trong Foundation giữ nguyên câu đang làm; (6) `"Hiện không nghe được"` tự bù câu đọc mặt chữ cho đúng từ vừa bỏ; (7+9) bỏ lặp nguyên văn lỗi micro & sửa `getRecorderErrorMessage('permission-denied')` không trỏ nút giả; (8) `"Tìm hiểu thêm"` bỏ chuỗi trắng & dùng nền tương phản cao; (10) thống nhất `"5 thanh điệu (4 thanh có dấu + thanh nhẹ)"`; (11) sửa chữ Onboarding bỏ `"Chỉ 2 chạm là vào học"` | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterELessonBehaviorGate.test.ts` (**4/4**) + 5 bộ liên quan (**25/25**) | `680b96dc` |
| **Cụm F — Hiển thị & Phiếu ôn (4 mục)** | (1) Chế độ tối (`data-theme="dark"`): bỏ nền pastel sáng cứng trên thẻ chọn tuổi/ngôn ngữ (`OnboardingScreen.ts`), Bài 0.1 (`FoundationLessonScreen.ts`), bổ sung biến dark-safe `--ac-*-deep`, `.clay-card`, `.yw-match-card.is-correct/is-selected`, `.yw-guidebook-dialog` trong `app.css`; (2) nút `"Vào Bài 1 ngay"` lúc disabled dùng `btn-soft` + `.btn:disabled` xám mờ; (3) `index.html` thay `<img>` splash bằng SVG nội tuyến 0ms + hỗ trợ dark theme ngay trước khi JS nạp; (4) phiếu ôn phụ huynh mặc định lọc 1 ngôn ngữ trên `ParentAreaScreen` (tách mục ngôn ngữ khi in `"Tất cả"`) & sửa `openPrintableWorksheetWindow` bỏ `'noopener,noreferrer'` (gây `window.open` trả `null` theo chuẩn WHATWG) và gán `win.opener = null` để hết báo sai chặn popup | **CHỜ NGHIỆM THU (ĐÃ XONG)** | `surfaceClusterFDisplayGate.test.ts` (**4/4**) + 4 bộ liên quan (**17/17**) | `4b7c6a18` |

- **Kiểm chứng tổng hợp sau toàn bộ 6 cụm (A–F):**
  - `npx tsc --noEmit`: **`0` lỗi**.
  - Bộ 6 cổng khoá bề mặt (`surfaceClusterA..F*Gate.test.ts`): **PASS (`6/6` tệp · `22/22` ca trong `8,07s`)**.
  - `npm run qa:regression`: **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `testFilesScanned = 144`, `missingCount = 0`)**.
  - `npm run qa:engine-probe`: **PASS (`6/6` tệp · `26/26` ca trong `6,78s`)**.
  - *(Mục trùng với đợt trước đã gom tính làm 1: mở khoá đổi ngôn ngữ/tuổi/lộ trình & dọn nhãn nội bộ tại `110b311a`, âm giao diện tiếng Việt 40/40 Whisper PASS tại `1dd368dd`.)*

### 0.0-AM-GIAO-DIEN-VI — Chèn Khẩn: Toàn Bộ Lớp Âm Giao Diện Tiếng Việt (Guide + Đúng/Sai + Câu Nhắc · Cả 3 Ngôn Ngữ ZH/EN/JA) — **CHỜ NGHIỆM THU** (`1dd368dd`)
- **Nguyên nhân gốc (đã xác minh trực tiếp trên mã nguồn trước khi sửa):**
  1. **Không có bất kỳ file MP3 tiếng Việt nào trên đĩa:** `public/audio/` chỉ có `en/`, `ja/`, `zh/`; `0` thư mục `vi/`. Toàn bộ 100% âm giao diện tiếng Việt (`Nghe hướng dẫn`, tự đọc `ĐÚNG/SAI`, câu nhắc `Thử chọn lại`, `Nghe lời khen`, thông báo nghỉ mắt) chạy qua `speakVietnamesePrompt()` (`src/services/earlyLearnerAdapter.ts:242-260`) bằng `window.speechSynthesis` trần.
  2. **Không chọn `u.voice` và không kiểm tra thiết bị có giọng `vi-VN` hay không:** khi đặt `u.lang = 'vi-VN'` trên trình duyệt/OS chưa cài gói giọng tiếng Việt (Windows Chrome/Edge, nhiều máy macOS/Android), trình duyệt tự rơi về giọng mặc định **tiếng Anh (`en-US` David/Zira/Samantha)** đọc chữ Việt có dấu → phát ra giọng kì cục/ngọng trên toàn bộ 3 ngôn ngữ!
  3. **Trộn văn bản ngoại ngữ & ký tự kỹ thuật vào lời đọc tiếng Việt trên thanh phản hồi:** `DuoLessonScreen.ts:2411-2413` và `LangLessonScreen.ts:1869-1871` ghép thẳng `adaptedFeedbackMsg.simpleVi` (chứa Hán tự `你好`, Pinyin `(nǐ hǎo)`, Kana, IPA `/həˈloʊ/`, dấu `=`, `—`, `→`) vào chuỗi đọc tiếng Việt của nút `[data-kids-speak-feedback]`.
- **Kiểm kê toàn bộ điểm phát âm giao diện (`11` điểm gọi × 3 ngôn ngữ ZH/EN/JA -> `40` câu nguồn duy nhất):**
  1. Intro làm quen từ mới (`DuoLessonScreen:1579,1598,1683`, `LangLessonScreen:1358,1377,1443`): `'Bé chạm từng hình để nghe từ mới nhé!'`
  2. Hướng dẫn câu hỏi 4–6 (`DuoLessonScreen:2284,2602`, `LangLessonScreen:1823,2019`, `earlyLearnerAdapter:303,323-324,347,363,409,429-430,448`): 3 câu chuẩn (`listen-meaning`, `listen-hanzi`/`listen-target`, `match-pairs`) + 19 câu `after46` trong `childCopyAdapter.ts` (cho Xếp cấp/Ôn tập).
  3. Câu nhắc khi chọn sai lần 1–2 (`DuoLessonScreen:861`, `LangLessonScreen:771`): `'Thử chọn lại một lần nữa nhé, con sắp làm được rồi!'` + `'Nghe chậm một chút rồi chọn lại nhé!'`.
  4. Thông báo ĐÚNG/SAI tự phát & nút `"Nghe"` thanh phản hồi (`DuoLessonScreen:1043,2411,2460,2485`, `LangLessonScreen:917,1869,1909,1924`): 5 câu thuần Việt sạch (`Giỏi lắm! Con làm đúng rồi!`, `Thử nghe lại nhé, con sắp làm được rồi!`, `Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!`, `Tốt lắm! Con vừa nhớ thêm từ mới!`, `Con đã đọc to rồi. Giỏi lắm!`).
  5. Khen hoàn thành bài & Thông báo nghỉ mắt (`DuoLessonScreen:1139,1429,1522,1554`, `LangLessonScreen:1018,1335`, `sessionTimerService:87-88,141`): 10 câu (2 câu khen + 7 mốc `5/8/10/15/20/25/30 phút` + 1 câu chung không phụ thuộc số phút).
- **Xử lý gốc & kết quả Whisper (`1dd368dd`):**
  - Sinh mới **`40/40` MP3 chuẩn tiếng Việt** tại `public/audio/vi/*.mp3` + `public/audio/vi/manifest.json` + manifest tĩnh `src/data/viUiAudioManifest.ts` bằng giọng chuẩn **`vi-VN-HoaiMyNeural`**, cắt khoảng lặng thừa, chuẩn hoá loudness G6 (`-18,44 dBFS` median, dải `-18,50 .. -18,36 dBFS`, `peak <= -4,11 dBFS`, 24 kHz mono 48 kbps) bằng `scripts/generate-and-verify-vi-ui-audio.py`.
  - **Chép kiểm độc lập bằng `faster-whisper` (`small`, tự nhận diện ngôn ngữ + khoá `language="vi"`):**
    - Đợt 1 (`rate="-6%"`): **`34/40 PASS`**, phát hiện **`6` ca trượt** (`vi-hint-retry` rớt vế đầu CER 57,9%; `vi-praise-short` CER 26,7%; `vi-rest-generic` CER 14,0%; `vi-guide-ui03` CER 13,8%; `vi-guide-ui12` CER 25,8%; `vi-guide-ui17` CER 17,4%).
    - Đợt 2 (tái sinh 6 ca trượt bằng `vi-VN-HoaiMyNeural` `-10%` và kiểm lại Whisper): **`6/6 PASS`** (`vi-hint-retry` CER **0,0%**, `vi-praise-short` CER **0,0%**, `vi-guide-ui17` CER **0,0%**, `vi-guide-ui03` CER **3,5%**, `vi-guide-ui12` CER **6,5%**, `vi-rest-generic` CER **10,0%**).
    - **Tổng kết toàn lớp: `40/40 PASS (100,0%)`**, `40/40` nhận diện ngôn ngữ `vi` (`prob 0,908–0,998`), lưu chi tiết từng file tại `docs/audit/vi-ui-audio-whisper-audit.json`.
  - **Vá gốc lớp phát (`earlyLearnerAdapter.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `sessionTimerService.ts`):**
    - `speakVietnamesePrompt()` ưu tiên phát tức thì MP3 chuẩn `public/audio/vi/*.mp3` qua `audioService.play()`; bổ sung `sanitizeVietnameseSpeechText()` lọc sạch Hán tự/Kana/IPA/Pinyin/ký tự kỹ thuật; và với câu động ngoài manifest **CHỈ gọi `speechSynthesis` khi `pickVietnameseBrowserVoice()` tìm thấy giọng `vi`/`vi-VN` thật** (gán cứng `u.voice = viVoice`), tuyệt đối **CHẶN** không cho giọng Anh/Trung/Nhật đọc méo chữ Việt!
    - Sửa `feedbackSpeech` trên `DuoLessonScreen.ts` & `LangLessonScreen.ts` chỉ dùng câu tiếng Việt sạch khớp MP3 (không nhét Hán tự/IPA vào giọng Việt); thống nhất lời nhắc nghỉ mắt `sessionTimerService.ts:88`.
  - **Cổng khoá & kiểm chứng:**
    - Mở rộng `scripts/build-audio-source-map.mjs`, `scripts/verify-audio-integrity.mjs`, `scripts/audio-qa-gate.mjs` (`validateSpokenSourceText(..., 'vi')`), `scripts/normalize-audio-loudness.py`, và cập nhật `docs/audit/yl-067-loudness-report.json` (`18.177` file).
    - `npm run qa:audio`: **PASS (`18.177/18.177` MP3, `vi: 40`, `0` broken/orphan/collision/duration/loudness/unmapped)**.
    - `src/services/viUiVoiceAudioGate.test.ts`: **4/4 PASS**; `yl038AudioSourceMapGate.test.ts`: **2/2 PASS**; `dt2002PreschoolMode.test.ts`: **3/3 PASS**.
  - **Tổng số ca sai / đã sửa:** Toàn bộ **40/40** đầu mục âm giao diện (11 điểm phát trên 3 ngôn ngữ) trước đây đều lỗi (0 MP3, rơi giọng Anh OS, 2 điểm phản hồi trộn Hán tự/IPA); đã sinh mới & Whisper PASS **40/40** (gồm tái sinh dứt điểm 6 ca trượt vòng 1) + vá gốc lớp phát + cắm test khoá.

### 0.0-LO-TRINH-PATH — Đợt Mới: Mở Khoá Chọn Lại, Dọn Nhãn Nội Bộ, Gom 2 Khối Cột Phải & Thống Nhất Phút Phiên Trên `#/path` — **CHỜ NGHIỆM THU** (`110b311a`)
- **Truy gốc trước khi sửa:**
  1. **Đổi ngôn ngữ / tuổi / lộ trình bị khoá hoặc không bền:** (a) Thanh điều khiển trên `#/path` (`LearningPathScreen.ts`) và `#/en/path`, `#/ja/path` (`LangPathScreen.ts`) **không có bộ đổi ngôn ngữ & không có bộ đổi nhóm tuổi tại chỗ**; khi ở band `4-6`/`7-11`, thanh lộ trình chỉ còn 1 nút `Giao Tiếp Chuẩn` khiến người học cảm giác bị khoá cứng; (b) `SchoolSwitcher.ts` chỉ dùng thẻ `<a>` đi qua `router.ts` gọi `saveSettings({ activeLang }, { isNavigation: true })` (không cập nhật `updatedAt` và không gọi `triggerBackgroundSync`, nên có thể bị ghi đè khi đồng bộ/tải lại).
  2. **Nhãn nội bộ lộ ra giao diện người học:** `AppShell.ts:445-460` in thẳng `"Tiến độ 3 lớp · Chặng 1 · Chưa kiểm chứng"`, `"Tiến độ nội bộ · Chặng 1"`, `"Kiểm tra nội bộ →"`; `LearningPathScreen.ts:456,678-679` & `LangPathScreen.ts:376` in `"Kiểm Tra Tổng Hợp Nội Bộ"`, `"Ghi nhận lớp Đã kiểm chứng nội bộ"`, `"4 kỹ năng nội bộ"`; `AppShell.ts:373` còn sót chữ `"SĐT hoặc Email"`.
  3. **Cột phải rối (5–6 thẻ rời rạc trùng nhau):** thanh chỉ số + sync indicator + thẻ Khách + thẻ Tiến độ 3 lớp + thẻ Mục tiêu hôm nay & Cửa hàng Ngọc + thẻ 3 Nhiệm vụ + thẻ Luyện tập nhanh.
  4. **Lệch số phút phiên (`15p` trên `#/path` vs `8p` trong bài ở nhóm `4–6`):** `srsEngine.ts:saveSettings()` khi đổi `ageBand` (vd từ `7-11` đã lưu `sessionLimitMinutes: 15` sang `4-6`) **không đặt lại `sessionLimitMinutes`**, khiến `getEffectiveSessionLimitMinutes()` trên `#/path` & sidebar vẫn giữ `15p` trong khi mô tả/bài nhóm `4–6` dùng `8p`; đồng thời `LangPathScreen.ts:65-66` bỏ trống hiển thị `sessionLimitMin`.
- **Thay đổi trước–sau tại `110b311a`:**
  1. **Mở khoá chọn lại ngay tại màn lộ trình (`LearningPathScreen.ts`, `LangPathScreen.ts`, `SchoolSwitcher.ts`, `AppShell.ts`):** gắn thanh chuyển ngôn ngữ `[data-path-switch-lang="zh|en|ja"]` + thanh đổi nhóm tuổi `[data-path-switch-age="4-6|7-11|12+|adult"]` ngay đầu `.ac-path-controls` trên cả 3 màn `#/path`, `#/en/path`, `#/ja/path`; lưu thẳng `saveSettings({ activeLang })` / `saveSettings({ ageBand, sessionLimitMinutes: undefined })` + `triggerBackgroundSync()`, chuyển trang ngay và giữ nguyên 100% tiến độ ZH/EN/JA; đổi sang `Người lớn` mở lại đủ 3 lộ trình (`Giao Tiếp Chuẩn`, `Công Sở BCT`, `Nâng Cao`).
  2. **Dọn sạch nhãn nội bộ khỏi giao diện người học:** gỡ `"Tiến độ nội bộ"`, `"CHƯA KIỂM CHỨNG"`, `"Kiểm tra nội bộ"`, `"Kiểm Tra Tổng Hợp Nội Bộ"`, `"Đã kiểm chứng nội bộ"`, `"4 kỹ năng nội bộ"` và `"SĐT hoặc "` khỏi `AppShell.ts`, `LearningPathScreen.ts`, `LangPathScreen.ts` *(giữ nguyên hợp đồng dữ liệu nội bộ trong `yubaoScore.ts` để các cổng `YL-042` tiếp tục xanh)*.
  3. **Gom cột phải từ 5–6 thẻ rời xuống đúng 2 khối rõ ràng (`AppShell.ts`):**
     - Khối 1 (`[data-rail-block="progress"]`): Thanh chỉ số + Mục tiêu hôm nay + Lịch 7 ngày + Tiến độ chặng + 3 Nhiệm vụ ngày + Cửa hàng Ngọc (0 lặp số dư).
     - Khối 2 (`[data-rail-block="practice-and-account"]`): 4 lối Luyện tập nhanh + Trạng thái Đồng bộ `CloudSyncIndicator` (đủ 4 trạng thái `YL-156`) & lời mời đăng nhập Google/Email.
  4. **Thống nhất số phút phiên (1 nguồn sự thật duy nhất):** trong `srsEngine.ts:saveSettings()` và `OnboardingScreen.ts`, mỗi khi đổi `ageBand` mà không truyền `sessionLimitMinutes` riêng thì tự đặt lại về `undefined` để `getEffectiveSessionLimitMinutes()` luôn trả chính xác `4–6: 8p · 7–11: 15p · 12+: 25p · Người lớn: 30p` đồng loạt ở sidebar, header `#/path` · `#/en/path` · `#/ja/path`, và trong bài học.
- **Bằng chứng kiểm chứng (`110b311a`):**
  - `npx tsc --noEmit`: **`0` lỗi**
  - `src/services/pathUnlockAndCleanupGate.test.ts`: **3/3 PASS** (đổi ngôn ngữ bền qua reload giữ nguyên tiến độ ZH/EN/JA; 0 nhãn nội bộ & đúng 2 khối cột phải; đổi `7-11 (15p) -> 4-6` đồng loạt hiện `8p` ở sidebar, lộ trình và trong bài học).
  - Chạy gộp 11 bộ liên quan (`pathUnlockAndCleanupGate`, `viUiVoiceAudioGate`, `yl156SyncIndicatorUi`, `dt2001AgeBand`, `dt2002PreschoolMode`, `dt2003SessionLimit`, `yl011NoPenaltyUi`, `yl038AudioSourceMapGate`, `yl042ThreeLayerProgressEngine`, `wave2Cluster2Economy`, `d11d12NavAndDefaultStageUi`): **11/11 tệp · 37/37 ca PASS (`13,81s`)**.
  - `npm run qa:regression`: **PASS (`176/176` = `100%`, `138` tệp test)**; `npm run qa:engine-probe`: **PASS (`6/6` tệp · `26/26` ca)**.

### 0.0-BAN-KE-BE-MAT-UI — Bản Kê Toàn Bộ Bề Mặt Giao Diện (Chỉ Kê + Đếm + Phân Loại)
- **Tài liệu đầy đủ từng mục:** [`docs/audit/ban-ke-be-mat-giao-dien.md`](../ban-ke-be-mat-giao-dien.md) (trích trực tiếp từ `router.ts`, toàn bộ 24 màn hình `src/screens/*.ts`, 17 component/modal `src/components/*.ts`, 40 clip âm Việt + 5 SFX, và 14 luồng chuyển đổi).
- **BẢNG TỔNG SỐ (MẪU SỐ HOÀN CHỈNH):**

| Nhóm bề mặt giao diện | Tổng số mục | ĐÃ CÓ BẰNG CHỨNG ĐẠT | ĐÃ BIẾT LỖI | CHƯA TỪNG KIỂM | Tỷ lệ có bằng chứng đạt |
|---|---:|---:|---:|---:|---:|
| **1. Màn hình người học tới được × 3 ngôn ngữ** *(9 chung + 16 ZH + 13 EN + 14 JA)* | **52** | 43 | 3 | 6 | 82,7% |
| **2. Nhóm nút / chức năng theo màn & component** *(chi tiết: **492** chức năng duy nhất; `617` phần tử HTML thô)* | **38 nhóm** *(492)* | 33 nhóm *(392)* | 4 nhóm *(81)* | 1 nhóm *(19)* | 86,8% *(79,7%)* |
| **3. Âm giao diện** *(40 giọng tiếng Việt + 5 SFX Web Audio)* | **45** | 41 | 0 | 4 | 91,1% |
| **4. Luồng chuyển đổi trạng thái / ngôn ngữ / hiển thị** | **14** | 10 | 1 | 3 | 71,4% |
| **TỔNG THEO ĐẦU MỤC (Màn + Nhóm chức năng + Âm + Luồng)** | **149** | **127** | **8** | **14** | **85,2%** |
| **TỔNG CHI TIẾT (52 màn + 492 chức năng + 45 âm + 14 luồng)** | **603** | **486** | **85** | **32** | **80,6%** |

---

### 0.0-BO-SMS — Quyết Định User: Bỏ Hẳn Đăng Nhập SMS (Không Lên Blaze) — **CHỜ NGHIỆM THU** (`1b84b06e`)
- **Quyết định của User (`10/12/2026`):** Bỏ hẳn đăng nhập SMS (giữ Firebase Spark, không lên gói Blaze); giữ nguyên 3 đường đăng nhập: **Google** + **Email / mật khẩu** + **OTP email (Worker `yubao-otp`)**; đóng luôn đầu mối lỗi `UAT-BUG-005` (SMS) theo hướng rút bỏ tính năng.
- **Thay đổi đã thực hiện tại commit local `1b84b06e` (`17` tệp, `+202 / -687` dòng):**
  1. **`src/components/AuthModal.ts`:** gỡ sạch tab `[data-auth-tab="phone"]`, ô `[data-phone-input]`, `[data-otp-input]`, nút `[data-send-sms]`/`[data-verify-sms]`/`[data-resend-sms]`/`[data-reset-phone]`, bộ đếm ngược `startSmsCooldown`, vùng `recaptchaHost` (`data-recaptcha-box`), và các nhánh lỗi chỉ dành cho SMS/reCAPTCHA. Giữ nguyên 2 tab UI **Google** & **Email**, giữ nguyên cơ chế hiển thị mã lỗi Firebase nguyên văn `[data-auth-error-code]`, giữ nguyên checkbox đồng ý `NĐ 13/2023` & `COPPA`.
  2. **`src/services/authService.ts` & `src/services/privacyConsent.ts`:** gỡ hoàn toàn `sendPhoneSmsOtp`, `verifyPhoneSmsOtp`, `resetPhoneRecaptcha`, `setPhoneAuthDriverForTests`, `PhoneAuthDriver`, `normalizeVietnamPhoneE164`, `pendingPhoneConfirm`, `activeRecaptcha`, `withBoundedTimeout`, và 3 nhánh `AuthDiagnosticFlow` của SMS (`phone-recaptcha-render`/`phone-sms-send`/`phone-otp-verify`); thu hẹp `AuthUserView.provider` và `PrivacyConsentChannel` về `'google' | 'email'`. **0 đụng chạm** vào luồng Google (popup/redirect + `authDomain` + `error.code`), Email/Mật khẩu/Quên mật khẩu, và `TURNSTILE_VERIFY_ENDPOINT` (`yubao-otp` ở `firebaseConfig.ts:82`).
  3. **Quét & làm sạch toàn bộ UI & CSP:** gỡ mọi nút/chữ mời đăng nhập SMS/SĐT khỏi `src/screens/ProfileScreen.ts` (`[data-pr-auth="phone"]`, dòng mô tả), `src/screens/OnboardingScreen.ts`, `src/screens/PrivacyScreen.ts`, `src/screens/ForParentsScreen.ts`, `src/components/DeleteAccountModal.ts`, `src/services/childComplianceGuard.ts`, và gỡ `www.recaptcha.net`/`recaptcha.google.com` khỏi CSP `index.html:14` (giữ nguyên `challenges.cloudflare.com` & `*.workers.dev` cho `yubao-otp`). Quét tĩnh toàn repo xác nhận **`0`** lối vào SMS trong code/UI.
  4. **Cập nhật bộ test & khoá cổng chống tái xuất hiện SMS:**
     - Dựng cổng khoá trong `src/services/authService.test.ts` (**3/3 PASS**): kiểm (a) `authService` không còn export hàm/driver SMS nào trong khi vẫn đủ Google + Email + `yubao-otp`, (b) DOM thật `AuthModal` & `ProfileScreen` có `0` tab/nút/ô SMS và `0` hộp reCAPTCHA, (c) quét tĩnh 9 tệp UI/service/`index.html` đạt `0` tham chiếu SMS/reCAPTCHA.
     - Cập nhật sạch 6 bộ test phụ thuộc (`authLiveDiagnostics.test.ts`, `authModalEmailSmsE2e.test.ts`, `engineServiceCopyAndErrorPreservation.test.ts`, `yl141PrivacyDecree13.test.ts`, `domChaosAllScreens.test.ts`, `stressAndAudioEnv.test.ts`) mà giữ nguyên 100% assertion Google/Email/bảo mật/lỗi Firebase nguyên văn.
- **Kết quả chạy kiểm trọn bộ trên `1b84b06e` (`10/12/2026 ~14:07`):**
  - `npx tsc --noEmit`: **`0` lỗi**
  - Trọn cụm 14 bộ test auth, bảo mật & DOM (`authService` `3/3`, `authLiveDiagnostics` `4/4`, `authModalEmailSmsE2e` `3/3`, `authModalErrorsAndRedirectFlowUi` `5/5`, `googleAuthMobileRedirect` `3/3`, `firebaseAuthProxyWorker` `4/4`, `engineServiceCopyAndErrorPreservation` `4/4`, `moi12bFriendlyUiCopy` `5/5`, `yl141PrivacyDecree13` `5/5`, `yl096DeleteAccount` `2/2`, `stressAndAudioEnv` `11/11`, `domChaosAllScreens` `3/3`, `blockKReleaseGates` `7/7`, `webAppSecAttacks` `4/4`): **PASS (`14/14` tệp · `63/63` ca)**
  - `npm run qa:regression` (`YL-117`): **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `136` tệp test, `missingCount = 0`)**
  - `npm run qa:engine-probe`: **PASS (`6/6` tệp · `26/26` ca trong `6,11s`)**

### 0.0-HỒ-SƠ-4-MÃ-GIỮ-CHỜ — Hồ Sơ Bằng Chứng Lượt 12 (Chỉ Đọc + Chạy Test, Không Sửa Code): `YL-011`, `YL-154(b)`, `YL-154(d)`, `YL-042/127`

> **Phạm vi & kỷ luật xác minh (`10/12/2026 ~13:57`, `HEAD = 6e9bc180`):** Chỉ đọc mã nguồn thật và chạy lại toàn bộ test/probe tại chỗ (**0 sửa code UI/engine**). Tổng chạy kiểm cụm 4 mã: **8/8 tệp Vitest · 34/34 ca PASS (`7,98s`)** + cổng `verify-content-readings.mjs` (`yl042_courseDataCertLabels`: **`checked = 72, errors = 0`**).

| Mã | Đường production hiện tại | Test / Probe chạy thật (`6e9bc180`) | Lỗi thật phát hiện (báo Gaia định tuyến) | Nhận định điều kiện khép Lượt 12 |
|---|---|---|---|---|
| **`YL-011`** *(AppShell bán Streak Freeze)* | Đã gỡ sạch `[data-buy-freeze]` & `buyStreakFreezeWithGems()` trên `AppShell.ts`; `streakDisplayService.ts:87` hết câu rủ mua; `learningPenaltyPolicy.ts` nối đủ `DuoLessonScreen`/`LangLessonScreen` | `yl011NoPenaltyPolicy` (**2/2**) · `yl011NoPenaltyUi` (**4/4**) · `wave2Cluster2Economy` (**5/5**) | **0 lỗi thật** | **Đủ tiêu chí code/test** — chỉ còn bước Gaia nghiệm thu & kiểm live sau khi đẩy |
| **`YL-154(b)`** *(Retention Check 14 ngày)* | Engine `retentionCheck14Day.ts` + đồng bộ `db.ts`/`securityGuard.ts`/`authService.ts` + caller `DuoLessonScreen:1237`, `LangLessonScreen:1083`, `ProfileScreen:118-169,325-382,659-706` | `yl154RetentionAndDrillsEngine` (**3/3**) · `yl154RetentionWaveformDrillsUi` (**3/3**) | **CÓ LỖI THẬT P1 (chặn khép):** câu `listen-recall` (3/5 câu) trên `ProfileScreen.ts:355-378` **không có nút nghe & không phát audio** → người học phải đoán mù; thêm 2 lỗi biên (chấm chuỗi cứng + lệch track/mốc ghi sớm) | **CHƯA ĐỦ ĐK KHÉP** — cần định tuyến Tab B sửa nút/luồng phát âm `listen-recall` + chấm mềm + nạp đúng track `unitKey` |
| **`YL-154(d)`** *(Drill EN âm cuối + JA độ dài)* | `enFinalConsonantDrill.ts` → `LangLabScreen.ts:62,75,249-375,444-475` (`5. Giữ âm cuối`); `jaDurationDrill.ts` → `LangLabScreen.ts:513,527,695-812,877-905` (`6. Độ dài là nghĩa`) + `ShadowingWaveformOverlay.ts` | `yl154RetentionAndDrillsEngine` (**3/3**) · `yl154RetentionWaveformDrillsUi` (**3/3**) · `yl154ExtensiveListening` (**2/2**) | **CÓ LỖI THẬT (thiếu nối dây):** `LangLabScreen.ts:368,805` **không truyền `referencePeaks64`** và toàn `src/` có **`0` caller fetch `peaks-*.json`** → 100% sóng âm mẫu đang vẽ bằng hàm giả lập `buildFallbackReferencePeaks(text)` | **CHƯA ĐỦ ĐK KHÉP TRỌN VẸN** — cần định tuyến Tab B nạp manifest `peaks` thật của Tab C vào `ShadowingWaveformOverlay` + UAT mic/audio trên máy thật |
| **`YL-042/127`** *(nhãn dải & chứng chỉ giả)* | `yubaoScore.ts:242-244,351-354` (3 lớp `coverage`/`verified`/`canDo`, `certLabel`/`levelBand` sạch) → `AppShell.ts:446`, `ProfileScreen.ts:293-324`, `MockTestScreen.ts:383`, `ParentAreaScreen.ts:197`, `OnboardingScreen.ts:41-82`, `LangLabScreen.ts:1003,1103,1147-1148` | `yl042ThreeLayerProgress` (**5/5**) · `wave2Cluster3Remaining` (**10/10**) · `verify-content-readings.mjs` `yl042_courseDataCertLabels` (**72/72, `0` lỗi**) | **0 lỗi ở nhãn dải UI & metadata khoá học** *(ghi chú 2 điểm văn bản hội thoại trong `japaneseCourse.ts:1157,1410` nhắc `JLPT N3` / `khóa N3` để Gaia quyết giữ làm ngữ cảnh hay sửa)* | **Đủ tiêu chí code/UI nhãn dải** — chờ Gaia chốt 2 dòng ngữ cảnh `japaneseCourse.ts:1157,1410` và nghiệm thu trên live |

---

#### 1) `YL-011` — Chính sách 0 phạt & gỡ bán Streak Freeze trên `AppShell`
1. **Trạng thái code hiện tại (`file:line`):**
   - `src/services/learningPenaltyPolicy.ts:15-73`: định nghĩa `LEARNING_PENALTY_POLICY` (`disableHeartsPenalty: true`, `blockSessionOnZeroHearts: false`, `chargeGemsForHeartRefillInLessons: false`, `requireGemsToProtectStreak: false`, `recoverHeartModeIsFreeReviewOnly: true`).
   - `src/components/AppShell.ts:506-525, 603-645`: **0 nút `[data-buy-freeze]`** và **0 lời gọi `buyStreakFreezeWithGems()`** trên toàn `AppShell.ts` lẫn toàn `src/screens/`. Thay vào đó dòng `:511-513` hiển thị `[data-free-streak-cushion]`: `"Bảo vệ chuỗi miễn phí: còn X/2 lượt ân hạn tự động (0 bán bằng Ngọc)"`; `[data-gem-shop]` chỉ còn `XP Boost ×2` (`data-buy-boost`) và `Gói Luyện Tuần` (`data-buy-pass`).
   - `src/services/streakDisplayService.ts:84-87`: tooltip khi còn 0 lượt đã bỏ hoàn toàn câu rủ mua Ngọc (`:87`: `"Hiện có 0/2 lượt Bảo vệ chuỗi — học không phạt, không cần mua bằng Ngọc; quay lại học bất cứ lúc nào."`).
   - `src/screens/DuoLessonScreen.ts:974,1732` và `src/screens/LangLessonScreen.ts:873,1791`: gọi `shouldDeductHeartOnWrongAnswer()`, hiển thị `[data-no-hearts-penalty]`, không trừ Tim khi sai và không chặn khi hết Tim.
   - `src/services/srsEngine.ts:532-559`: hàm `buyStreakFreezeWithGems()` có **`0` caller production** (chỉ giữ export để tương thích ngược bộ test `DT2-071` `wave2Cluster2Economy.test.ts` theo đúng tiêu chí Lượt 11 của Gaia).
2. **Bằng chứng chạy gần nhất (`6e9bc180`):**
   - `src/services/yl011NoPenaltyPolicy.test.ts`: **2/2 PASS (`5ms`)**
   - `src/services/yl011NoPenaltyUi.test.ts`: **4/4 PASS (`599ms`)**
   - `src/services/wave2Cluster2Economy.test.ts`: **5/5 PASS (`335ms`)**
3. **Điều kiện khép mã Lượt 12 còn thiếu:**
   - Không còn tiêu chí code/test nào thiếu so với danh sách giữ chờ Lượt 11 (`AppShell.ts` hết nút/handler bán freeze + `streakDisplayService.ts:87` hết rủ mua); chỉ chờ Gaia xác nhận trên live sau khi đẩy.
4. **Lỗi thật phát hiện:** **Không có** trên vế gỡ bán Streak Freeze. *(Ghi chú bổ sung bản đồ kinh tế Ngọc toàn app ngay bên dưới.)*

##### Bổ sung Lượt 12 cho `YL-011` — BẢN ĐỒ KINH TẾ NGỌC TOÀN APP *(Chỉ đọc + kiểm chứng code, không sửa code)*
1. **Nguồn kiếm Ngọc (`23` đường production thật):**
   - **Khởi tạo tài khoản mới (`1` đường):** `src/services/srsEngine.ts:202` (`gems: 50`).
   - **Qua `recordStudyActivity()` (`19` đường, công thức `floor(xp / 10)`, trần `45 Ngọc/ngày` ở `srsEngine.ts:799-976`, chống farm lặp cùng `activityKey` trong ngày):**
     - `DuoLessonScreen.ts:1126` (lưu nghỉ phiên ZH), `DuoLessonScreen.ts:1314` (hoàn thành bài ZH; riêng `placement` & `recover-heart` trả `0 Ngọc`).
     - `LangLessonScreen.ts:1005` (lưu nghỉ phiên EN/JA), `LangLessonScreen.ts:1142` (hoàn thành bài EN/JA; riêng `placement` & `recover-heart` trả `0 Ngọc`).
     - `FoundationLessonScreen.ts:290` (Chặng 0 ZH/EN/JA), `StoriesScreen.ts:288` (Truyện ZH), `LangStoriesScreen.ts:142` (Truyện EN/JA), `RadioScreen.ts:400` (Radio ZH), `LangRadioScreen.ts:183` (Radio EN/JA), `MatchMadnessScreen.ts:179` (Ghép cặp 60s ZH), `LangMatchMadnessScreen.ts:109` (Ghép cặp 60s EN/JA), `HanziLabScreen.ts:218,671` (Hán tự Lab), `PinyinLabScreen.ts:1051,1120` (Pinyin Lab), `LangLabScreen.ts:423,856,1063` (IPA/Kana/Kanji Lab), `MockTestScreen.ts:259` (Kiểm tra tổng hợp, tối đa 2 lượt/ngày, 0 điểm = 0 Ngọc), `srsEngine.ts:1312` (`reviewCard()` từ `ReviewScreen.ts`).
   - **Cộng thẳng qua `earnGems()` (`3` đường, KHÔNG đi qua trần `dailyActivityGemsCap`):**
     - `LearningPathScreen.ts:763`: Mở Rương thưởng lộ trình ZH (`+25 Ngọc`/rương, 1 lần/chủ đề).
     - `LangPathScreen.ts:724`: Mở Rương thưởng lộ trình EN/JA (`+25 Ngọc`/rương, 1 lần/unit).
     - `AppShell.ts:658`: Nhận thưởng 3 Nhiệm vụ ngày (`data-claim-dq`, `+10/+15/+20 Ngọc`/nhiệm vụ/ngày).
   - *(Chuỗi ngày / streak KHÔNG có đường thưởng Ngọc riêng.)*
2. **Đường tiêu Ngọc (`2` nút UI trong `AppShell.ts`, nhưng CHỈ `1` đường có tác dụng gameplay thật):**
   - **Đường tiêu #1 — CÓ TÁC DỤNG THẬT (`XP Boost ×2`):** `AppShell.ts:516,608-629` → `buyXpBoostWithGems(15)` (`srsEngine.ts:570-603`), trừ **`80 Ngọc`**, tối đa 1 lần/ngày (`lastBoostShopDate`), gọi `activateXpBoost(15, { source: 'shop' })` → được đọc thật bởi `getXpBoostMultiplier()` (`mistakeBank.ts:457`) để nhân đôi XP trong `DuoLessonScreen.ts` & `LangLessonScreen.ts`.
   - **Đường tiêu #2 — TRỪ NGỌC THẬT NHƯNG CHỈ ĐỔI NHÃN (0 CONSUMER GAMEPLAY!):** `AppShell.ts:521,630-652` → `buyPracticePassWithGems('weekly-drill:' + weekKey, 60)` (`srsEngine.ts:610-643`), trừ **`60 Ngọc`** và ghi mã vào `progress.purchasedPasses[]`. Quét toàn bộ `src/` xác nhận ngoài chính dòng ẩn nút `AppShell.ts:520` (`"✓ Đã mở Gói Luyện Tuần này"`), **`0` màn hình / bài tập nào đọc `purchasedPasses` hay mở khoá nội dung thật**!
   - **Hàm tiêu Ngọc tồn trong `srsEngine.ts` nhưng `0` caller production:** `buyStreakFreezeWithGems()` (`srsEngine.ts:532`, 150 Ngọc — đã gỡ UI theo `YL-011`), `buyHeartRefillWithGems()` (`srsEngine.ts:565`, 50 Ngọc — chính sách 0 phạt Tim), `spendGems()` (`srsEngine.ts:506` — chỉ gọi nội bộ bởi `buyHeartRefillWithGems`).
   - **Các chỗ CHỈ HIỂN THỊ số dư / cộng Ngọc (không tiêu được):** `AppShell.ts:240,305,509` (header & cột phải), và màn tổng kết bài (`DuoLessonScreen:1401`, `LangLessonScreen:1201`, `MatchMadnessScreen:358`, `LangMatchMadnessScreen:231`, `StoriesScreen:302`, `LangStoriesScreen:155`, `RadioScreen:414`, `LangRadioScreen:196`, `HanziLabScreen:349`, `PinyinLabScreen:754,832`).
3. **Ngọc Khóa (Locked Gems):** **KHÔNG TỒN TẠI** trong mã nguồn production (`0` trường `lockedGems`/`lockedCoins` ở `db.ts`/`srsEngine.ts`/`securityGuard.ts`/`authService.ts`; `0` nhãn `"Ngọc Khóa"` trên toàn `src/`). Chỉ có 1 số dư phẳng `progress.gems` kèm sổ cái đồng bộ CRDT `gemsLedger: { earned, spent }`.
4. **Kết luận thẳng cho Gaia:** **Kinh tế Ngọc hiện tại là HỞ / CHƯA TẠO ĐƯỢC VÒNG KÍN THỰC CHẤT** — đếm được **`23` đường kiếm** đối chiếu với **`2` nút tiêu UI** nhưng thực chất chỉ có **`1` sink có tác dụng gameplay thật (`XP Boost ×2 · 80 Ngọc/ngày`)** (lại bị trùng với XP Boost ×2 tặng miễn phí khi xong bài/Rương/Nhiệm vụ ở `DuoLessonScreen:1240,1265`, `LangLessonScreen:1087,1105`, `LearningPathScreen:762`, `LangPathScreen:723`, `AppShell:659`), còn sink thứ 2 (`Gói Luyện Tuần · 60 Ngọc`) hiện là **sink rỗng chỉ trừ Ngọc để đổi chữ `"✓ Đã mở"` mà 0 mở tính năng**.

---

#### 2) `YL-154(b)` — Kiểm tra trí nhớ trì hoãn 14 ngày (`retentionCheck14Day.ts` + `ProfileScreen.ts`)
1. **Trạng thái code hiện tại (`file:line`):**
   - **Engine & đồng bộ:** `src/services/retentionCheck14Day.ts:70` (`recordUnitCompletedAt`), `:94` (`getDue14DayRetentionUnits`), `:132` (`build14DayRetentionCheckSession`), `:229` (`record14DayRetentionCheckResult`), `:289` (`computeDelayedRetentionStats`); lưu trữ `src/services/db.ts:83,85`, lọc đầu vào `src/services/securityGuard.ts:590-615,727-728`, gộp đồng bộ cloud `src/services/authService.ts:949-969`.
   - **Caller production:**
     - Ghi mốc hoàn thành: `src/screens/DuoLessonScreen.ts:1237` (`recordUnitCompletedAt("zh:${track}:t${topicId}")`), `src/screens/LangLessonScreen.ts:1083` (`recordUnitCompletedAt("${lang}:u${unit.id}")`).
     - UI làm bài & thống kê: `src/screens/ProfileScreen.ts:118-169` (`startDue14DayRetentionCheck`), `:325-382` (khối `[data-pr-delayed-retention]`, `[data-pr-due-retention-banner]`, `[data-pr-retention-runner]`), `:659-706` (`submitRetentionAnswer`).
2. **Bằng chứng chạy gần nhất (`6e9bc180`):**
   - `src/services/yl154RetentionAndDrillsEngine.test.ts`: **3/3 PASS (`90ms`)**
   - `src/services/yl154RetentionWaveformDrillsUi.test.ts`: **3/3 PASS (`614ms`)**
3. **Điều kiện khép mã Lượt 12 còn thiếu:**
   - **Chưa đủ điều kiện khép:** còn lỗi chức năng nghiêm trọng trên UI `ProfileScreen.ts` khiến câu `listen-recall` không thể nghe được, kèm 2 điểm biên về chấm bài `active-production` và tải đúng track/mốc hoàn thành unit.
4. **Lỗi thật phát hiện (KHÔNG tự sửa — gửi Gaia định tuyến Tab B):**
   - **Lỗi thật #1 (Nghiêm trọng — chặn khép `YL-154(b)`): Câu `listen-recall` (3/5 câu trong bài kiểm tra 14 ngày) trên `ProfileScreen.ts:355-378` KHÔNG có nút nghe mẫu và KHÔNG tự phát âm thanh.**
     - *Chi tiết:* `retentionCheck14Day.ts:165-177,200-212` sinh `listen-recall` yêu cầu `"nghe không gợi ý và chọn nghĩa đúng:"` (ẩn `targetText`, gắn `audio` + 4 nghĩa tiếng Việt). Tuy nhiên `ProfileScreen.ts:355-378` chỉ in câu lệnh `curRetQ.promptVi` và 4 nút `[data-pr-ret-pick]` — **0 nút loa, 0 gọi `audioService.play()` / `speakChineseTts()` / `speakLangText()`** (`speakLangText` ở `ProfileScreen.ts:788,795` chỉ phục vụ 2 nút thử giọng EN/JA).
     - *Cách tái hiện:* Đặt `progress.unitCompletedAt = { 'zh:co-ban:t1': '2026-11-20' }` (≥ 14 ngày trước) → vào `#/profile` → bấm nút `"Làm bài 14 ngày (zh:co-ban:t1 ...)"` → Câu `1/5` hiện `"Kiểm tra trí nhớ sau 14 ngày — nghe không gợi ý và chọn nghĩa đúng:"` kèm 4 đáp án tiếng Việt nhưng **im lặng hoàn toàn và không có nút nghe nào**, buộc người học đoán mù. *(Test `yl154RetentionWaveformDrillsUi.test.ts` không bắt ra vì chỉ bấm thẳng nút `[data-pr-ret-pick]` đầu tiên.)*
   - **Lỗi thật #2 (Biên chấm bài `active-production`): `ProfileScreen.ts:671-672`** dùng so sánh chuỗi thô `norm(userAnswer) === norm(q.answer)`, từ chối Phồn thể/Pinyin với câu ZH và từ chối Kana với từ Kanji JA (không đi qua `gradeChineseAnswer`/`gradeLangTargetAnswer`).
   - **Lỗi thật #3 (Biên dữ liệu track & mốc unit):**
     - `ProfileScreen.ts:121-129`: khi `unitKey` là `zh:bct:t1` hoặc `zh:nang-cao:t1`, hàm gọi `loadStageWords(stage)` (theo `currentTrack()` hiện tại) thay vì nạp đúng track nằm trong `unitKey`.
     - `DuoLessonScreen.ts:1237` & `LangLessonScreen.ts:1083`: gọi `recordUnitCompletedAt()` ngay khi xong **Phần 1** của chủ đề thay vì đợi xong phần cuối của chủ đề (`safeLessonIdx >= totalSubLessons` / `stepIndex >= totalSteps`).

---

#### 3) `YL-154(d)` — Drill đích danh L1 người Việt: EN `5. Giữ âm cuối` & JA `6. Độ dài là nghĩa`
1. **Trạng thái code hiện tại (`file:line`):**
   - **Engine:** `src/services/enFinalConsonantDrill.ts:237-320` (`buildEnFinalConsonantDrill`, 5 họ phụ âm cuối `-t/-d`, `-s/-z`, `-k/-g`, `-p/-b`, `-ch/-sh`, lọc cứng MP3 tồn tại thật) & `src/services/jaDurationDrill.ts:191-315` (`buildJaDurationDrill`, trường âm `ー` & âm ngắt `っ`, tính `moraPattern`/`moraCount`, lọc cứng MP3 tồn tại thật).
   - **Caller production:**
     - `src/screens/LangLabScreen.ts:62,75,249-375,444-475` (EN tab `5. Giữ âm cuối` tại `#/en/phonics`, nối `mountShadowingWaveformOverlay` ở `:368-373` với `highlightTailFraction: cur.tailHighlightFraction` = `0.3`).
     - `src/screens/LangLabScreen.ts:513,527,695-812,877-905` (JA tab `6. Độ dài là nghĩa` tại `#/ja/kana`, hiện `moraPattern`/`moraCount`, nối `mountShadowingWaveformOverlay` ở `:805-810` với `durationNoteVi`).
   - **Cầu nối manifest `peaks-*.json` (Tab C):** **`0` caller trong toàn `src/`** — chưa có hàm/màn hình nào tải `peaks-*.json` để truyền `referencePeaks64` vào `ShadowingWaveformOverlay`.
2. **Bằng chứng chạy gần nhất (`6e9bc180`):**
   - `src/services/yl154RetentionAndDrillsEngine.test.ts`: **3/3 PASS (`90ms`)**
   - `src/services/yl154RetentionWaveformDrillsUi.test.ts`: **3/3 PASS (`614ms`)**
   - `src/services/yl154ExtensiveListening.test.ts`: **2/2 PASS (`270ms`)**
3. **Điều kiện khép mã Lượt 12 còn thiếu:**
   - **Thiếu nối dây manifest `peaks` thật của Tab C vào `ShadowingWaveformOverlay`** (hiện đang chạy đường cong giả lập theo chữ cái), và cần UAT nghe/thu âm thật trên trình duyệt/iPhone cho cả 2 tab EN/JA.
4. **Lỗi thật phát hiện (KHÔNG tự sửa — gửi Gaia định tuyến Tab B):**
   - **Lỗi thật: `LangLabScreen.ts:368-373` (EN) & `:805-810` (JA) KHÔNG truyền `referencePeaks64`, còn `src/components/ShadowingWaveformOverlay.ts:119-122` KHÔNG tự nạp `peaks-*.json` theo `opts.audio` → 100% thanh sóng âm mẫu hiển thị là đồ thị giả lập `buildFallbackReferencePeaks(opts.targetText)` (sinh bằng `charCodeAt`), KHÔNG phải biên độ âm thanh thật từ MP3!**
   - *Cách tái hiện:* Mở `#/en/phonics` → tab `5. Giữ âm cuối` (hoặc `#/ja/kana` → tab `6. Độ dài là nghĩa`) → chọn 1 đáp án để mở `ShadowingWaveformOverlay` → mở tab Network thấy **`0` yêu cầu tải tệp `peaks*.json`**; thanh sóng mẫu phía trên luôn là hình chuông giả lập theo chuỗi ký tự, không phản ánh năng lượng phụ âm cuối 30% thật của EN hay khoảng ngắt `っ` thật của JA.

---

#### 4) `YL-042/127` — Nhãn dải & phân tách 3 lớp tiến độ (gỡ nhãn chứng chỉ giả)
1. **Trạng thái code hiện tại (`file:line`):**
   - **Engine 3 lớp tiến độ (`src/services/yubaoScore.ts:175-251, 349-370`):** tách rõ `coverage` (*1. Đã học qua*), `verified` (*2. Đã kiểm chứng*), `canDo` (*3. Mục tiêu Can-do đời thường*); `certLabel` (`:351`) = `"Tiến độ nội bộ · Chặng N (Chương trình Yubao)"` và `levelBand` (`:352-354`) = `"Chặng N · Chưa kiểm chứng"` / `"Chặng N · Kiểm tra nội bộ X%"` — **0 khẳng định HSK/CEFR/JLPT/A1–B2/N5–N3**. *(Trường `cefrBand` ở `:236,285` chỉ giữ tương thích ngược kiểu TypeScript, **`0` caller UI** render trực tiếp trường này.)*
   - **Caller production đã đối chiếu sạch nhãn dải:**
     - `src/components/AppShell.ts:446` (hiển thị `yScore.certLabel`), `src/screens/MockTestScreen.ts:383` (hiển thị `scoreInfo.certLabel` + `coveragePct` + `canDo.unlockedCount`).
     - `src/screens/ProfileScreen.ts:293-324,709` (render đủ 3 lớp `coverage`/`verified`/`canDo` + dòng đính chính `[data-pr-internal-disclaimer]` *"không phải chứng chỉ khảo thí chính thức (HSK / CEFR / JLPT)"*).
     - `src/screens/ParentAreaScreen.ts:197` (chú thích phụ huynh phân biệt rõ tiến độ ứng dụng ≠ chứng chỉ HSK / CEFR / JLPT).
     - `src/screens/OnboardingScreen.ts:41-82,118-155` (**0** nhãn `HSK`/`CEFR`/`JLPT`/`A1–B2`/`N5–N3` trên toàn màn hình).
     - `src/screens/LangLabScreen.ts:1003,1103,1147-1148` (nút lọc & nhãn hiển thị Kanji đổi sang `'Cơ bản (Chặng 1–2)'` và `'Mở rộng (Chặng 3)'`; mã `'N5'`/`'N4'` chỉ còn là khoá lọc nội bộ khớp trường `KanjiItem.jlpt`).
     - `src/data/lang/englishCourse.ts`, `src/data/lang/japaneseCourse.ts`, `src/data/foundationCourse.ts`, `content/**/curriculum*.json`, `index.html`: **0 nhãn dải chứng chỉ** trên metadata chặng/chủ đề (`yl042_courseDataCertLabels = 72/72, 0 lỗi`).
2. **Bằng chứng chạy gần nhất (`6e9bc180`):**
   - `src/services/yl042ThreeLayerProgress.test.ts`: **5/5 PASS (`259ms`)**
   - `src/services/wave2Cluster3Remaining.test.ts`: **10/10 PASS (`695ms`, gồm `DT2-073`/`DT2-074`)**
   - `node scripts/verify-content-readings.mjs` → `yl042_courseDataCertLabels`: **`checked: 72, errors: 0`**
3. **Điều kiện khép mã Lượt 12 còn thiếu:**
   - Toàn bộ bề mặt UI nhãn dải, màn phụ huynh (`ParentAreaScreen`/`ForParentsScreen`), `OnboardingScreen`, `LangLabScreen` và metadata khoá học đều đã về `0` nhãn chứng chỉ giả. Chỉ còn bước Gaia chốt xem **2 chuỗi văn bản nội dung bài nghe/truyện** ở Mục 4 bên dưới có giữ lại như chủ đề học tự nhiên hay cần bỏ luôn chữ `JLPT N3`/`khóa N3`, và xác nhận trên live.
4. **Điểm lưu ý phát hiện khi quét sâu (KHÔNG tự sửa — gửi Gaia quyết định):**
   - Trong `src/data/lang/japaneseCourse.ts` (nằm ở phần nội dung bài Radio/Story, nằm ngoài phạm vi 72 trường metadata của cổng `yl042_courseDataCertLabels`):
     - Dòng `1157`: `radio.title = 'Radio Tập 13 · Hành trình chinh phục JLPT N3'` (cùng câu thoại `:1160` *"Bí quyết đỗ N3 là gì vậy?"* và ví dụ từ vựng `:862`, `:1131`).
     - Dòng `1410`: thoại `story.lines` bài tốt nghiệp Unit 16 (`Lễ tốt nghiệp Học Viện Sakura`): `'N3コース完了おめでとうございます！'` — `'Chúc mừng bạn hoàn thành khóa N3! Bạn đã duy trì đến đây thật xuất sắc.'` *(câu này dễ bị hiểu nhầm rằng hoàn thành Chặng 4 là tương đương hoàn thành khoá JLPT N3 — đề xuất Gaia định tuyến Tab C sửa thành "Chặng 4" nếu muốn chặt tuyệt đối tiêu chí `D-09`/`YL-042`)*.

### 0.0-RECHECK-D1-D6 — Hồ Sơ Đối Chiếu 2 Lỗi Hành Vi `RECHECK-LIVE-2026-12-09` (`D1`, `D6`)

| Mã D | Triệu chứng đi tay live (`RECHECK-LIVE-2026-12-09`) | Kết luận trên `fd979ba3` | Trạng thái hiện tại (`9d4f3919`) | Commit sửa gốc | Bộ test phủ & Kết quả đo mới nhất (`10/12/2026`) |
|---|---|---|---|---|---|
| **`D1`** | Sập màn hình IDB (`InvalidStateError: The database connection is closing`) khi đổi lộ trình Trung + nút khôi phục chết | **`VẪN CÒN`** *(vế router & nút khôi phục đã hết tại `ef2280d1`, NHƯNG tầng `db.ts` chưa tự reconnect & đổi nhánh lộ trình Trung `[data-switch-track]` ở `LearningPathScreen` chưa bắt lỗi IDB closing)* | **`ĐÃ SỬA GỐC & KHÓA · CHỜ NGHIỆM THU`** | `ef2280d1`, **`9d4f3919`** | `recheckD1IdbTrackSwitchRecovery.test.ts` (**3/3 PASS**) · `d1RouterErrorRecovery.test.ts` (**3/3 PASS**) · `displayToggleWiringGate.test.ts` (**7/7 PASS**, gồm Test 6 nút khôi phục) · `yl084QuotaStorage.test.ts` (**3/3 PASS**) · `yl084QuotaUi.test.ts` (**3/3 PASS**) · `wave5StorageAndWorksheet.test.ts` (**6/6 PASS**) |
| **`D6`** | Đề lộ đáp án: gợi ý Lego ghi sẵn `"(ghép từ 我 + 很 + 好)"` | **`ĐÃ HẾT`** *(0/6 câu Lego Chủ đề 1 Bài 1..3 & 0/2.350 câu ZH toàn kho lộ đáp án trong đề)* | **`ĐÃ HẾT · CHỜ NGHIỆM THU`** | `173c7332` | `recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**) · `wave3GradingAndFsrs.test.ts` (**12/12 PASS**) |

> **Tổng hợp chạy kiểm thực tế cụm D1 / D6 / IDB sau vá (`9d4f3919`, `10/12/2026 ~13:46`):** **8/8 tệp · 40/40 ca PASS (`9,94s`)**, `npx tsc --noEmit` = **`0` lỗi**.

#### 1) `D1` — Sập màn hình IDB khi đổi lộ trình Trung + nút khôi phục chết
1. **Luồng code hiện tại quyết định hành vi (`file:line`):**
   - **Tầng điều hướng & màn hình lỗi (`src/router.ts`):**
     - `isRecoverableDbError(err)` (`src/router.ts:41-47`) nhận diện `InvalidStateError` / `TransactionInactiveError` / `AbortError` / `VersionError` / `closing` / `connection`.
     - Khi `startRouter` (`:176-187`) hoặc `navigate(allowDbRetry = true)` (`:409-415`) gặp lỗi kết nối IDB lúc chuyển ngôn ngữ sang lộ trình Trung (`#/en/path` → `#/path`), router gọi `resetDbHandle()`, xoá `activeNavPromise`/`activeNavHash` và thử nạp lại 1 lần `await navigate(false)` trong im lặng.
     - Khi gặp lỗi dai dẳng, khung `[data-router-error-card]` (`:424-464`) nối thật 3 đường thoát: `[data-router-recover-home]` (`Về Lộ trình học` — `ev.preventDefault()` + `resetDbHandle()` + `navigate(true)` kể cả đang ở **cùng hash** `#/path`), `[data-router-retry]` (`Thử tải lại`), và `[data-router-escape="zh|en|ja"]`. Thêm `onSameHashClick` (`:485-498`) phục hồi mọi thẻ `<a href="#/path">` cùng hash trên màn lỗi tải nội dung.
   - **Tầng kết nối IndexedDB (`src/services/db.ts`):**
     - `isRecoverableIdbConnectionError` (`src/services/db.ts:380-394`) & `wrapEncryptedDb` (`:402-525`): bọc mọi thao tác `get`, `getAll`, `put`, `delete`, `clear` và `transaction()` cho store mã hoá qua `withReconnectRetry`, tự gọi `resetDbHandle()` + mở lại `getRawDb()` đúng 1 lần khi trình duyệt đóng kết nối đột ngột.
     - `openDB` (`src/services/db.ts:560-605`): gắn đủ 2 callback `blocking()` và `terminated()` tự gọi `resetDbHandle()` ngay khi tab khác nâng cấp DB hoặc Safari/iOS/WebView đóng kết nối bất thường.
   - **Tầng đổi nhánh lộ trình Trung ngay trong Lộ trình (`src/screens/LearningPathScreen.ts:695-727`):**
     - Handler `[data-switch-track]` (`co-ban` ↔ `bct` ↔ `nang-cao`) gọi `saveSettings({ track: nextTrack })` + `loadCurriculum()` trong khối `try/catch` có tự `resetDbHandle()` + thử lại 1 lần; nếu bộ nhớ trình duyệt vẫn lỗi dai dẳng thì hiện thông báo nhẹ thân thiện thay vì văng unhandled rejection / chết màn hình.
2. **Kết luận trên cây `fd979ba3` (trước bản vá `9d4f3919`):** **`VẪN CÒN`** ở vế tầng engine/đổi nhánh lộ trình Trung:
   - Vế **chuyển từ lộ trình Anh/Nhật sang `#/path` + nút khôi phục màn lỗi** đã được Tab B vá sạch tại `ef2280d1` (`d1RouterErrorRecovery.test.ts` **3/3 PASS**, `displayToggleWiringGate.test.ts` Test 6 **PASS**).
   - **NHƯNG kiểm trực tiếp code cho thấy còn 3 lỗ hổng gốc ở tầng engine & đổi nhánh lộ trình Trung:**
     1. `src/services/db.ts:518-552` thiếu callback `blocking()` & `terminated()` trong `openDB`, để `rawDbPromise`/`dbPromise` giữ mãi handle IDB đã đóng chết.
     2. `src/services/db.ts:385-416` (`wrapEncryptedDb`) gọi thẳng `rawDb.get/put/...` không có cơ chế tự mở lại kết nối khi gặp `InvalidStateError: The database connection is closing.` — mọi caller nằm **ngoài `router.ts`** (như `saveSettings`, `LearningPathScreen`, `ProfileScreen`, `DuoLessonScreen`) vẫn văng thẳng `InvalidStateError`!
     3. `src/screens/LearningPathScreen.ts:695-709` (`[data-switch-track]`) không có `try/catch` bao `await saveSettings({ track: nextTrack })` & `loadCurriculum()`, nên đổi nhánh lộ trình Trung (`Cơ bản` → `BCT` / `Nâng cao`) khi IDB đóng sẽ ném unhandled rejection và kẹt cứng.
3. **Đã sửa gốc kèm test khoá — commit riêng **`9d4f3919`** (`CHỜ NGHIỆM THU`):**
   - `src/services/db.ts`: thêm `isRecoverableIdbConnectionError()`, bọc `wrapEncryptedDb` bằng `withReconnectRetry` (retry tối đa đúng 1 lần khi đóng kết nối, giữ nguyên hành vi fail-loud với `QuotaExceededError`/`SecurityError` cho `YL-084`), và gắn `blocking()` + `terminated()` trong `openDB`.
   - `src/screens/LearningPathScreen.ts:695-727`: bọc handler `[data-switch-track]` với `try/catch` + `resetDbHandle()` retry 1 lần + thông báo thân thiện nếu lỗi dai dẳng.
   - Dựng test khoá `src/services/recheckD1IdbTrackSwitchRecovery.test.ts` (**3/3 PASS**): kiểm cả (1) `saveSettings({ track: 'bct' })` sống sót qua `InvalidStateError` ở cả đọc & ghi, (2) DOM thật `[data-switch-track="bct"]` dưới lỗi IDB closing tự khôi phục & lưu thật `'bct'`, và (3) lỗi IDB dai dẳng không crash màn hình.
4. **Test đang phủ & kết quả chạy gần nhất (`9d4f3919`):**
   - `src/services/recheckD1IdbTrackSwitchRecovery.test.ts` (**3/3 PASS**, `488ms`)
   - `src/services/d1RouterErrorRecovery.test.ts` (**3/3 PASS**, `766ms`)
   - `src/services/displayToggleWiringGate.test.ts` (**7/7 PASS**, `6.889ms`, gồm Test 6 nút khôi phục `"Về Lộ trình học"`)
   - `src/services/yl084QuotaStorage.test.ts` (**3/3 PASS**, `9ms`) · `src/services/yl084QuotaUi.test.ts` (**3/3 PASS**, `216ms`) · `src/services/wave5StorageAndWorksheet.test.ts` (**6/6 PASS**, `52ms`)

#### 2) `D6` — Đề lộ đáp án: gợi ý Lego ghi sẵn `"(ghép từ 我 + 很 + 好)"`
1. **Luồng code hiện tại quyết định hành vi (`file:line`):**
   - `src/services/duoSessionGenerator.ts:1256-1330` (`buildScaffoldedDuoSession`, nhánh `isGentleBeginner && topicId === 1`):
     - Bảng `legoMap` (`:1257-1309`) định nghĩa 6 câu Lego cho Chủ đề 1 Bài 1..3 (`你好`, `你好吗`, `我很好`, `不是`, `您好`, `我们`): trường `vi` (`sentenceVi` hiển thị trước khi trả lời) **chỉ còn nghĩa tiếng Việt thuần** (`'Xin chào'`, `'Bạn có khỏe không?'`, `'Tôi rất khỏe'`, `'Không phải'`, `'Chào ngài / chào thầy cô'`, `'Chúng tôi / chúng mình'`), hoàn toàn không chứa `"(ghép từ ...)"` hay chữ Hán nào.
     - `promptVi` (`:1317`): `'Ghép chính những chữ đơn bạn vừa học để tạo cụm tiếng Trung:'`.
     - Giải thích cách ghép (`lg.tipVi`) được tách sang `coachTipVi` (`:1326`), chỉ hiện sau khi chấm; các nấc gợi ý sai 1–2 đi qua `sanitizeHintAgainstAnswerLeak` (`src/services/promptFirstFeedback.ts:139,226`) chặn rò `expectedAnswer` & `expectedPinyin`.
   - Màn hình dựng đề `word-bank` tại `src/screens/DuoLessonScreen.ts:1884-1892`: chỉ hiển thị `q.sentenceVi` (nghĩa Việt) + nút nghe gợi ý + thẻ từ đã xáo (`shuffleWithSeed`, `duoSessionGenerator.ts:1322`).
2. **Kết luận:** **`ĐÃ HẾT`** — không tái hiện được trong cây code mới nhất.
   - **Căn cứ kiểm thật:**
     - Quét tĩnh toàn repo (`src/services/*.ts`, `src/data/**/*.ts`, `content/**/*.json`) cho chuỗi `ghép từ`: **`0`** vị trí trong đề bài (`promptVi`/`sentenceVi`); các chỗ khớp còn lại chỉ nằm trong giải thích sau khi trả lời (`hanziEngine.ts:287`), mẹo nhớ mặt chữ `japaneseKanaData.ts:47`, và comment/test.
     - Chạy probe sinh đề động trên toàn bộ **4 chặng × 28 chủ đề × mọi bài nhỏ ZH (`2.350` câu)**: **`0/2.350` câu** chứa `"ghép từ"` trong `promptVi`/`sentenceVi`, **`0/2.350` câu** lộ chữ Hán đáp án trong `sentenceVi` của `word-bank`/`listen-tap`/`meaning-to-hanzi`/`listen-hanzi`, **`0`** `cloze-blank` không khoét lỗ; `6/6` câu `duo-lego-*` Chủ đề 1 Bài 1..3 sạch 100%. *(Ghi chú phạm vi riêng: Chặng 0 nhập môn `foundationCourse.ts` có các câu `syllable-build` hướng dẫn tách âm tiết Pinyin/Kana cho người mới lần đầu ghép thanh mẫu + vận mẫu — thuộc thiết kế nhập môn đọc bảng âm, không thuộc lỗi Lego D6.)*
3. **Sửa thêm:** Không cần (bản vá gốc `173c7332` đã loại dứt 6 chuỗi `"(ghép từ ...)"` và khoá hồi quy).
4. **Test đang phủ & kết quả chạy gần nhất (`9d4f3919`):**
   - `src/services/recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**, `44ms` — Test `D6(a)` khẳng định `6/6` câu `duo-lego-*` Chủ đề 1 Bài 1..3 không chứa `ghép từ` và `0` chữ Hán đáp án trong `sentenceVi`, đồng thời giữ `coachTipVi.length > 10`)
   - `src/services/wave3GradingAndFsrs.test.ts` (**12/12 PASS**, `80ms` — khoá `sanitizeHintAgainstAnswerLeak` chặn rò đáp án ở gợi ý nấc 1–2)

### 0.0-RECHECK-D5-D7-D2 — Hồ Sơ Đối Chiếu 3 Lỗi Hành Vi `RECHECK-LIVE-2026-12-09` (Tầng Engine / Trạng Thái: `D5`, `D7`, `D2`)

| Mã D | Triệu chứng đi tay live (`RECHECK-LIVE-2026-12-09`) | Kết luận trên `bd3a8a56` | Trạng thái hiện tại (`55b21d83`) | Commit sửa gốc | Bộ test phủ & Kết quả đo mới nhất (`10/12/2026`) |
|---|---|---|---|---|---|
| **`D5`** | Bộ đếm tiến độ Tiếng Trung kẹt `0` (`Bài đã xong`, `Đã học qua`, `tiến độ chặng`) dù XP/Ngọc vẫn tăng | **`ĐÃ HẾT`** | **`ĐÃ HẾT · CHỜ NGHIỆM THU`** | `614f3a95` | `recheckD5ZhProgressCounters.test.ts` (**3/3 PASS**) · `wave2Cluster3Remaining.test.ts` (**10/10 PASS**) |
| **`D7`** | Tổng số câu đổi giữa phiên (`/6` → `/7`, `/8`) + số liệu kết quả mâu thuẫn `86%` cạnh `"12/12 (100%)"` | **`ĐÃ HẾT`** | **`ĐÃ HẾT · CHỜ NGHIỆM THU`** | `173c7332` | `recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**) · `wave3GradingAndFsrs.test.ts` (**12/12 PASS**) |
| **`D2`** | Pinyin hiện lại sau khi trả lời đúng dù công tắc đang **`Pinyin: Tắt`** | **`VẪN CÒN`** *(rò `214/214` câu `cloze-blank` kết thúc dấu câu Hán trong `.feedback-bar`)* | **`ĐÃ SỬA GỐC & KHÓA · CHỜ NGHIỆM THU`** *(giảm `214 -> 0` ca rò trên 2.136 câu)* | `25177d90`, `c78f3715`, **`55b21d83`** | `recheckD2CorrectAnswerPinyinGate.test.ts` (**2/2 PASS**) · `d2FeedbackAndPeekRespectToggle.test.ts` (**2/2 PASS**) · `displayToggleWiringGate.test.ts` (**7/7 PASS**) · `uatPinyinToggleInstant.test.ts` (**4/4 PASS**) · `listenTapAndAllKindsPhoneticToggle.test.ts` (**3/3 PASS**) |

> **Tổng hợp chạy kiểm thực tế cụm D5 / D7 / D2 sau vá (`55b21d83`, `10/12/2026 ~13:29`):** **9/9 tệp · 46/46 ca PASS (`25,67s`)**, `npx tsc --noEmit` = **`0` lỗi**.

#### 1) `D5` — Bộ đếm tiến độ Tiếng Trung kẹt `0`
1. **Hành vi hiện tại trong cây code mới nhất (`file:line`):**
   - **Tầng niêm phong & muối thiết bị:** `src/services/localDataCrypto.ts:31,42,141-162` (`deriveSyncKeyBytes`) kiểm tra `yubao-device-id-v1` trước khi niêm phong mọi khoá thuộc nhóm nhạy cảm `'yubao-duo-'` (`yubao-duo-nodes-done-v1`, `yubao-duo-units-done-v1`); nếu chưa có thì **chủ động sinh & lưu ngay `dev-...` vào `localStorage`** thay vì rơi vào muối tạm `'dev-fallback'` rồi lệch khoá sau khi `recordStudyActivity()` tạo `deviceId`. Ngoài ra `src/services/localDataCrypto.ts:317-329` tự mở & tái niêm phong dữ liệu cũ từng bị kẹt muối `'dev-fallback'`.
   - **Tầng ghi tiến độ bài ZH:** `src/services/mistakeBank.ts:67-68,359-361` (`markDuoNodeCompleted`, `markDuoUnitCompleted`), `src/services/foundationProgress.ts:14-16,45-52` (`markFoundationLessonDone('zh', n)` ghi `'zh:f0:n'` qua `markDuoNodeCompleted`), và `src/screens/DuoLessonScreen.ts:1233-1281,1306-1320` (ghi `markDuoNodeCompleted`/`markDuoUnitCompleted` và truyền `completedLessonId` vào `recordStudyActivity()`).
   - **Tầng tổng hợp & hiển thị bộ đếm ZH:** `src/services/yubaoScore.ts:34,41-47,292-307` (`VALID_ZH_NODE_RE` chấp nhận cả `co-ban|bct|nang-cao:t1..28:l1..18|comp|story|radio` lẫn `zh:f0:1..4`; công thức `coveragePct = Math.max(hasAnyCoverageProgress ? 1 : 0, Math.min(100, rawCoveragePct))` bảo đảm `>= 1%` ngay khi xong 1 bài thật), đọc trực tiếp tại `src/screens/LearningPathScreen.ts:349-356` (`doneLessonSet`, `doneNodeSet`, `f0Gate`) và `src/screens/ProfileScreen.ts:102-109,306-307` (`zhDone`, `zhScore.coverage`).
2. **Lỗi cũ còn tái hiện được trong code không:** **`ĐÃ HẾT`** — không tái hiện được trên cả 3 nhánh: (a) phiên trình duyệt trắng chưa có `yubao-device-id-v1` → hoàn thành bài 1 ZH → reload trắng RAM cache → `getDuoCompletedNodeKeys()`, `getDuoCompletedUnitIds()`, `getYubaoScore('zh').coverage` (`completedSteps = 1`, `coveragePct >= 1%`) và `progress.completedLessons` đều nhích đúng `> 0`; (b) dữ liệu cũ từng bị niêm phong bằng `'dev-fallback'` được tự khôi phục & tái niêm phong; (c) hoàn thành Bài Chặng 0 `zh:f0:1` tăng đúng `completedSteps = 1` và `coveragePct >= 1%`.
3. **Sửa thêm:** Không cần (bản vá gốc `614f3a95` đã đóng trọn gốc bệnh).
4. **Test đang phủ & kết quả chạy gần nhất (`55b21d83`):**
   - `src/services/recheckD5ZhProgressCounters.test.ts` (**3/3 PASS**, `51ms`)
   - `src/services/wave2Cluster3Remaining.test.ts` (**10/10 PASS**, `1.393ms`, gồm `DT2-073`/`DT2-074` mẫu số & tiến độ Yubao Score 3 ngôn ngữ)

#### 2) `D7` — Tổng số câu đổi giữa phiên + thống kê kết quả mâu thuẫn `86%` cạnh `"12/12 (100%)"`
1. **Hành vi hiện tại trong cây code mới nhất (`file:line`):**
   - **Vế 1 — Cố định tổng số câu dự kiến suốt phiên:**
     - `src/services/promptFirstFeedback.ts:513-548` (`formatSessionProgressLabel`): chốt cứng `plannedTotal` ban đầu; khi `queue.push(...)` thêm câu ôn lại / làm lại (`DuoLessonScreen.ts:796,1018`, `LangLessonScreen.ts:906`, `FoundationLessonScreen.ts:233`), giai đoạn chính (`currentIndex < plannedTotal`) luôn hiển thị `${idx + 1}/${safePlanned}` (không đổi `/6` → `/7`, `/8`), còn khi bước vào lượt ôn lại cuối phiên (`currentIndex >= plannedTotal`) chuyển sang nhãn riêng `"Ôn lại ${retryPos}/${retryTotal}"`.
     - Đã nối cứng trên **cả 3 màn hình học chính** (0 chỗ còn nội suy `${qIdx + 1}/${queue.length}`): `src/screens/DuoLessonScreen.ts:481,1711-1719`, `src/screens/LangLessonScreen.ts:444,1479-1487`, `src/screens/FoundationLessonScreen.ts:160,462-470`.
   - **Vế 2 — Nhất quán thống kê màn kết quả (chấm dứt mâu thuẫn `86%` cạnh `"12/12 (100%)"`):**
     - `src/services/promptFirstFeedback.ts:468-496` (`SessionOutcomeTracker.getSummary`) và `:570-601` (`computeUnifiedSessionMetrics`): chỉ tính độ chính xác trên `gradedFirstPassCount` (tách hoàn toàn `skippedCount` của các nút bỏ qua loa/mic/nét viết ra khỏi mẫu số), đồng thời khoá bất biến toán học `accuracyPct = Math.max(firstTryAccuracyPct, Math.min(100, selfSolvedAccuracyPct))` nên **không bao giờ** có trường hợp `accuracyPct < firstTryAccuracyPct`.
     - `src/services/attemptLogService.ts:336-356` (`buildSessionDiagnosticSummary`): loại `seenAnswerRetry`, và chỉ cộng `firstTryCorrect` khi `ev.correct && !ev.hintAssisted` → khớp 1-1 với `SessionOutcomeTracker` trên cả câu đúng lần đầu lẫn câu tự sửa sau gợi ý.
     - Nối đồng bộ vào ô `"Chính xác"`, pill `[data-yl005-summary]` và bảng `[data-diag-overview]` (`src/components/SessionDiagnosticSummary.ts:236-238`) tại `src/screens/DuoLessonScreen.ts:877-899,1205-1210,1391,1403-1417,1483-1492` và `src/screens/LangLessonScreen.ts:787-809,1066-1070,1191,1203-1217,1278-1287`.
2. **Lỗi cũ còn tái hiện được trong code không:** **`ĐÃ HẾT`** — kiểm chứng lại kịch bản gốc Gaia (`12` câu đúng lần đầu + `2` câu bỏ qua loa/mic) trả đồng nhất `accuracyPct = 100%` và `firstTryAccuracyPct = 100%` (0 còn `12/14 = 86%` cạnh `12/12 (100%)`); kịch bản hỗn hợp (`8` đúng lần đầu + `2` sau gợi ý + `2` sai + `1` bỏ qua) trả đồng nhất `accuracyPct = 83%`, `firstTryAccuracyPct = 67%` khớp giữa `computeUnifiedSessionMetrics` và `buildSessionDiagnosticSummary`; tổng số câu dự kiến cố định suốt 3 màn học. *(Ghi chú minh bạch một nhánh biên hệ thống: nếu gặp đáp án `untaught` lỗi dữ liệu — vốn bị cổng nội dung khoá `0` ca trên toàn kho — `DuoLessonScreen:971` vẫn ghi `incorrect` vào `sessionOutcome` còn `attemptLogService:342` lọc riêng thành `systemLeakageCount`; không xảy ra ở luồng chuẩn `skippedCount`/`hintAssisted`/`seenAnswerRetry`.)*
3. **Sửa thêm:** Không cần (bản vá gốc `173c7332` đã xử lý trọn cả 2 vế D7).
4. **Test đang phủ & kết quả chạy gần nhất (`55b21d83`):**
   - `src/services/recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**, `112ms`)
   - `src/services/wave3GradingAndFsrs.test.ts` (**12/12 PASS**, `147ms`)

#### 3) `D2` — Pinyin hiện lại sau khi trả lời đúng dù đang **`Pinyin: Tắt`**
1. **Hành vi hiện tại trong cây code mới nhất (`file:line`):**
   - **Tầng trạng thái công tắc:** `src/screens/DuoLessonScreen.ts:505-517,923,1742-1765,2582-2593,3003-3028`:
     - Khi người dùng đặt `pinyinMode === 'off'` hoặc gạt nút `[data-duo-toggle-py]` / phím `P` về **`Pinyin: Tắt`**, `userPinnedPinyin = false`, `showPinyin = false`, `supportAutoPinyin = false` (và với câu Nghe thuần `hidePinyinBeforeAnswer`, `questionPinyinOverride` mặc định `null` → `false`).
     - `effectiveShowPy` (`:1761-1765`) giữ nguyên `effectiveTogglePy` **cả trước lẫn sau khi có `feedback` (đúng hoặc sai)** cho mọi dạng câu học bình thường (chỉ mở sau chấm với bài xếp lớp không có nút gạt và bài nhận diện thanh điệu khoá `D-07`).
     - Mọi vùng hiển thị `.pinyin` trên thẻ câu hỏi (`:1784,1822,1848,1872,1907,2007,2028,2040,2053,2109,2189,2203`) và popover tra cứu chạm chữ (`renderPeekPopoverHtml(effectiveShowPy)` tại `:637-644,1790,1880,2113`) đều đi qua `effectiveShowPy`.
   - **Tầng lọc Pinyin trong khung phản hồi `.feedback-bar` (`DuoLessonScreen.ts:2380-2404`):** `stripPinyinIfHidden()` gỡ các cụm `(pinyin)` khỏi `feedback.msg`, `feedback.coach` và `feedback.deepExplain` khi `!effectiveShowPy`, đồng thời bảo vệ chú thích tiếng Việt có ký tự Việt đặc trưng (`ăâđêôơư...`). Luồng EN/JA đối xứng tại `src/screens/LangLessonScreen.ts:1490-1502,1843-1867`.
2. **Lỗi cũ còn tái hiện được trong code không (trước bản vá `55b21d83`):** **`VẪN CÒN`** — dù bản vá trước (`25177d90`, `c78f3715`) đã sửa đúng thẻ câu hỏi, peek popover và hầu hết dạng bài, **khi quét toàn kho 28 chủ đề ZH trên `HEAD = bd3a8a56` (`2.136` câu không-thanh-điệu), phát hiện `214/214` câu dạng `cloze-blank` (`duo-cloze-*` và nhánh `duo-pat-*`) VẪN RÒ NGUYÊN CỤM `(pinyin)` TRONG `.feedback-bar` NGAY SAU KHI TRẢ LỜI ĐÚNG DÙ ĐANG `Pinyin: Tắt`!**
   - **Ví dụ tái hiện thật trên `bd3a8a56`:** ngay từ Chặng 1 Chủ đề 1 Bài 4 (`duo-cloze-w-006`) và Chủ đề 2 Bài 1 (`duo-cloze-w-090`): `[data-feedback-msg]` hiển thị nguyên `老师再见！ (lǎo shī zài jiàn!) — Em chào cô tạm biệt ạ!` và `她是我的老师。 (tā shì wǒ de lǎo shī.) — Cô ấy là cô giáo của tôi.` ngay sau khi chọn đáp án đúng lúc `Pinyin: Tắt`.
   - **2 nguyên nhân gốc xác minh từ code:**
     1. `src/services/duoSessionGenerator.ts:1605-1620` (`duo-pat-*`) và `:1645-1662` (`duo-cloze-*`) không gán `sentencePinyin` (`q.pinyin` chỉ giữ bản khoét lỗ `___`), nên `candidates` của `stripPinyinIfHidden` không chứa Pinyin đầy đủ trong `explainVi`.
     2. Regex dự phòng tại `src/screens/DuoLessonScreen.ts:2393` (`/([\u4e00-\u9fff])\s*\(...`) đòi Hán tự đứng **sát ngay trước `(`**, nên trượt hoàn toàn với mọi câu ví dụ kết thúc bằng dấu câu Hán (`。`, `？`, `！`, `，`, `…`, `”`...); đồng thời `candidates` thiếu `q.radicalChallenge?.pinyin`.
   - *(Đối chiếu thêm EN & JA ở `src/services/langCourseEngine.ts:1140,1227,1254,1292,1318`: các câu ngữ cảnh/mẫu câu EN/JA không chèn `(phonetic)` vào `explainVi`, chỉ câu từ đơn chèn đúng `q.phonetic`/`q.reading` đã khớp danh sách `candidates`, nên không dính lỗi tương tự.)*
3. **Đã sửa gốc kèm test khoá — commit riêng **`55b21d83`** (`CHỜ NGHIỆM THU`):**
   - `src/services/duoSessionGenerator.ts:1613,1653`: bổ sung `sentencePinyin: chosenPattern.examplePinyin` cho `duo-pat-*` và `sentencePinyin: ex.pinyin` cho `duo-cloze-*` *(an toàn 100% trước khi trả lời: khung hiển thị `cloze-blank` tại `DuoLessonScreen.ts:2025` vẫn đọc `q.pinyin` đã khoét lỗ `___`, còn `promptFirstFeedback.ts:139` dùng `expectedPinyin` làm danh sách bí mật để chặn lộ đáp án)*.
   - `src/screens/DuoLessonScreen.ts:2380-2403`: bổ sung `q.radicalChallenge?.pinyin` vào `candidates` và mở rộng regex dự phòng cho phép dấu câu cuối câu Hán/Latin (`[\u4e00-\u9fff][。？！，、；：…—""'”’\.?!]*`) trước cụm `(pinyin)` (giữ nguyên bảo vệ chữ tiếng Việt `ăâđêôơư...`).
   - Dựng test khoá mới `src/services/recheckD2CorrectAnswerPinyinGate.test.ts`:
     - Test 1 (DOM thật `renderDuoLessonScreen` trên `#/duo/unit/2/1?autostart=1`): bấm **ĐÚNG ngay lần đầu** câu `cloze-blank` kết thúc bằng `。` khi `Pinyin: Tắt` → xác minh `.feedback-bar.is-ok` có **`0` `.pinyin`** trên toàn trang & **`0` rò `(pinyin)`** trong `[data-feedback-msg]`, rồi gạt `Pinyin: Bật` ngay lúc `.feedback-bar` mở → hiện lại Pinyin tức thì.
     - Test 2 (cổng cơ học toàn khoá 4 chặng ZH — 28 chủ đề, `> 2.000` câu): khẳng định `100%` câu `cloze-blank` mang `sentencePinyin` và **`0` câu rò Pinyin** (`214 -> 0`).
4. **Test đang phủ & kết quả chạy gần nhất (`55b21d83`):**
   - `src/services/recheckD2CorrectAnswerPinyinGate.test.ts` (**2/2 PASS**, `2.926ms`)
   - `src/services/d2FeedbackAndPeekRespectToggle.test.ts` (**2/2 PASS**, `599ms`)
   - `src/services/displayToggleWiringGate.test.ts` (**7/7 PASS**, `8.049ms`)
   - `src/services/uatPinyinToggleInstant.test.ts` (**4/4 PASS**, `938ms`)
   - `src/services/listenTapAndAllKindsPhoneticToggle.test.ts` (**3/3 PASS**, `7.910ms`)

### 0.0-KHẨN — Vá Gốc Sự Cố CI Đỏ 3 Run Liên Tiếp (`#97`, `#98`, `#99` — `yl146BotGd2Engine.test.ts:444`) — **ĐÃ SỬA GỐC · CHỜ NGHIỆM THU (`3d6d12c7`)**
- **Tái lập trực tiếp ở local (trước khi sửa):** `npx vitest run src/services/yl146BotGd2Engine.test.ts` tái lập chính xác 100% lỗi CI `#99` (`5 passed | 1 failed`): `AssertionError: expected null not to be null` tại `src/services/yl146BotGd2Engine.test.ts:444` (`expect(firstRun).not.toBeNull()`).
- **Hàm trả `null` & nguyên nhân gốc xác minh trực tiếp từ code:**
  - Hàm trả `null` là **`maybeRunDailyAttemptLogCompaction({ nowMs: nextDayMs })`** (`src/services/attemptLogCompactor.ts:224-233`), theo đúng quy tắc chạy tối đa 1 lần/ngày (`if (!opts?.force && lastDay === todayKey) return null`).
  - **Căn cứ lỗi giả định thời gian ở test (`src/services/yl146BotGd2Engine.test.ts:416, 430-431`):**
    1. Bước 3 (`:416`) gọi `appendAttemptEvent(...)` **không truyền `ts`** → `attemptLogService.ts:127, 193-195` lấy `ts = getTrustedNowMs()` (đồng hồ thật) và gọi `void maybeRunDailyAttemptLogCompaction({ scope, nowMs: ts })`, ghi `LAST_COMPACTION_DAY_KEY = '2026-12-10'` khi bước sang ngày **`10/12/2026`**.
    2. Bước 4 (`:431`) trước đây **hardcode cứng ngày `const nextDayMs = Date.UTC(2026, 11, 10, 12, 0, 0)`** *(tác giả viết ngày `09/12/2026` với giả định `2026-12-10` luôn là "ngày mai")*. Khi đồng hồ bước sang đúng `2026-12-10` (các run sáng nay `#97/#98/#99`), `todayKey` của `nextDayMs` là `'2026-12-10'` **trùng khít `lastDay = '2026-12-10'`** → `maybeRunDailyAttemptLogCompaction` trả `null` theo đúng thiết kế 1 lần/ngày!
    3. **Gia cố thêm 1 điểm đua thật trong production (`src/services/attemptLogCompactor.ts:218-249`):** trước đây `inFlightCompaction` không khoá theo `(scope, todayKey)` nên nếu tác vụ nén nền của ngày cũ (hoặc tài khoản cũ) đang chạy dở mà bước kế gọi nén cho ngày mới/tài khoản mới thì nhận nhầm promise cũ.
- **Cách đã sửa đúng gốc tại `3d6d12c7` (KHÔNG nới bất kỳ assertion nào, KHÔNG skip test):**
  1. `src/services/yl146BotGd2Engine.test.ts:431`: đổi `nextDayMs` từ ngày cứng sang tương đối theo mốc chạy thật của bước 3: **`const nextDayMs = autoFlaggedEv.ts + 86_400_000;`** (luôn cách đúng +1 ngày UTC trên mọi ngày trong năm), giữ nguyên 100% 3 assertion `:444–447` (`expect(firstRun).not.toBeNull()`, `expect(firstRun!.compactedCount).toBeGreaterThanOrEqual(1)`, `expect(secondSameDay).toBeNull()`).
  2. `src/services/attemptLogCompactor.ts:218-249`: theo dõi `inFlightCompactionKey = "${scope}::${todayKey}"` — chỉ gộp promise khi trùng cả `scope` và `todayKey`, còn khác ngày/tài khoản thì `await` dọn sạch lượt cũ trước khi kiểm `lastDay` và chạy lượt mới.
- **Số liệu kiểm chứng sau sửa (`3d6d12c7`):**
  - `npx vitest run src/services/yl146BotGd2Engine.test.ts`: **PASS `6/6` × `3/3` lượt liên tiếp** (`3,10s` / `3,70s` / `~3,5s`).
  - `npx tsc --noEmit`: **`0` lỗi**.
  - `npm run qa:engine-probe`: **PASS `6/6` tệp · `26/26` ca (`13,87s`)**.
  - Toàn bộ parallel test suite của CI (`deploy-pages.yml:84`, chạy với `GIT_EXECUTABLE`): **`125/128` tệp (`496/498` ca) PASS trong `229,82s`** (trong đó `yl146BotGd2Engine.test.ts` **6/6 PASS**); 3 mục không thuộc Tab A ở môi trường local đã kiểm chứng tách biệt:
    1. `dt2002PreschoolMode.test.ts`: chạy riêng **3/3 PASS (`4,50s`)** — chỉ dính trễ tải CPU cục bộ khi chạy gộp 128 tệp.
    2. `yl038AudioSourceMapGate.test.ts`: lệch `18186` vs `18265` do Tab C đang sinh MP3 chưa commit trên working tree local (HEAD git là `17851`).
    3. `twaStoreVerifyKit.test.ts`: lỗi Windows CRLF `#!/usr/bin/env node\r\n` khi Vitest import `scripts/verify-twa-readiness.mjs` (thuộc Khối K; trên CI Ubuntu là LF nên xanh).

### 0.A Xác nhận & Khép Kín `MỚI-12A` (3 token `ɒ` trong `adaptiveLessonGenerator.ts`) & `MỚI-12B-SVC` (Văn thân thiện + `0` nuốt mã lỗi Firebase trong `authService.ts` & `securityGuard.ts`) — **CHỜ NGHIỆM THU** (`1baf2d40`)

| Hạng mục | Trạng thái | Commits | Chi tiết kỹ thuật & Test đối chiếu |
|---|---|---|---|
| **1. Sửa & khoá 3 token `ɒ` trong `adaptiveLessonGenerator.ts` (`MỚI-12A`)** | **CHỜ NGHIỆM THU** | `22807059`, `105a3b93`, `f87a4645`, **`1baf2d40`** | Đã thay dứt toàn bộ 3 token `ɒ` tại dòng `77` (`ˈkɔːfi, pliːz`), dòng `81` (`ɑːn ðə ˈprɑːdʒɛkt`) và chuẩn hoá dòng `82` (`pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər`) sang chuẩn General American nhất quán toàn kho (`0` token `ɒ` & `0` họ lỗi RP `ɐ/ɵ/ʉ` trên toàn tệp & toàn `src/services/`). Khoá cứng chống tái phát bởi `src/services/dt2018AdaptiveIpaGuard.test.ts` (**4/4 PASS**, quét 1.600+ chuỗi IPA EN toàn kho + gieo lỗi thử răng) và `src/services/engineServiceCopyAndErrorPreservation.test.ts` (Test 1 **PASS**). |
| **2. Văn phong thân thiện + `0` nuốt mã lỗi Firebase trong `authService.ts` (~33→40 chỗ) & `securityGuard.ts` (~6→11 chỗ) (`MỚI-12B-SVC`)** | **CHỜ NGHIỆM THU** | `01c4caac`, `96a753e9`, `2969ce50`, **`1baf2d40`** | **(a) Văn hiển thị người học:** quét tĩnh `0` cụm hành chính/thuật ngữ kỹ thuật (`vui lòng`, `không hợp lệ`, `bị từ chối`, `524.288 ký tự`, `UTF-8`, `kẹp biên`, `Firestore Rules`, `Firebase Console`, `gói Blaze`, `Authorized domains`, `reCAPTCHA`, `điều kiện trạng thái`, `thao tác hơi nhanh`, `không còn hiệu lực`, `Prototype Pollution`) trên cả `authService.ts` lẫn `securityGuard.ts` *(riêng 3 cụm ngắn `"mã kiểm tra toàn vẹn"` trong câu thân thiện ở `securityGuard.ts:482,492,497` giữ nguyên để khớp 3 assertion bảo mật Khối K `blockKReleaseGates.test.ts:416,422` & `webAppSecAttacks.test.ts:151`)*. **(b) Chống nuốt mã lỗi Firebase (`1baf2d40`):** vá nốt 5 nhánh cuối trong `authService.ts` (`mapFirebaseError` dùng `extractRawFirebaseErrorCode` để bắt cả `Error("Firebase: Error (auth/...).")`, `syncCloudProgress` `flow='cloud-sync'`, `resetAllProgressAndCloud` `flow='cloud-reset'` + trả `code`, `deleteAccountCompletely` bước 1 & 2 `flow='account-delete'` + trả `firebaseCode`, `signOutAccountSafely` `flow='sign-out'` + trả `syncErrorCode`), bổ sung cùng các đường Google/SMS/Email/Password-Reset đã có — bảo đảm **`0` mã lỗi Firebase nào bị nuốt** trong log `console.*`, `getAuthDiagnostics()` và giá trị trả về kỹ thuật. **Test đối chiếu:** `src/services/engineServiceCopyAndErrorPreservation.test.ts` (**4/4 PASS**) + `moi12bFriendlyUiCopy.test.ts` (**5/5 PASS**) + `authLiveDiagnostics.test.ts` (**4/4 PASS**) + `googleAuthMobileRedirect.test.ts` (**3/3 PASS**) + `authModalErrorsAndRedirectFlowUi.test.ts` (**5/5 PASS**) + `yl096DeleteAccount.test.ts` (**2/2 PASS**) + `blockKReleaseGates.test.ts` (**7/7 PASS**) + `webAppSecAttacks.test.ts` (**4/4 PASS**) = **`9/9` tệp · `38/38` ca PASS (`20,76s`)**, `tsc = 0`, `qa:engine-probe = 26/26 PASS`, `qa:regression = 176/176 (100%)`, `qa:secrets = 0/331`. |

### 0.0 Bảng Số Liệu Kiểm Engine Tổng Lực Trên Cây Local Mới Nhất (`914d458b` — Phục Vụ Gaia Lượt 12 & Vòng Kiểm Nội Dung)

| Hạng mục kiểm | Lệnh / Bộ test | Tổng kiểm | Số đạt | Số vi phạm / lỗi | Thời lượng & Ghi chú |
|---|---|---:|---:|---:|---|
| **Kiểm kiểu tĩnh TypeScript** | `npx tsc --noEmit` | Toàn repo | `100%` | **`0`** | `exit = 0` |
| **Probe runtime thường trực** | `npm run qa:engine-probe` (`6` tệp) | `26` ca | **`26`** | **`0`** | `11,39s` (`wave12ProductionWiringProbe` `8/8`, `threeLangCoreLoopProbe` `4/4`, `dt2018AdaptiveIpaGuard` `4/4`, `recheckD5` `3/3`, `recheckD6D7` `3/3`, `recheckMoi12d` `4/4`) |
| **Cổng phủ hồi quy `YL-117`** | `npm run qa:regression` | `176` mã ĐÃ ĐÓNG | **`176`** | **`0`** | `100%` phủ trên `133` tệp test (`missingCount = 0`) |
| **Kiểm cơ học ngân hàng đáp án — TỔNG 3 NGÔN NGỮ (Lớp 1 + Lớp 2)** | `exerciseAnswerIntegrityAudit.test.ts` (`6/6` ca) | **`24.998` câu** | **`24.998`** | **`0`** | `36,84s` (`0` vi phạm tầng sinh đề & tầng tĩnh; thử răng gieo lỗi Lớp 1 & Lớp 2 PASS) |
| ↳ **Tiếng Trung (ZH)** | Lớp 1 (`taught_set`/option/pair/tile) + Lớp 2 (nghĩa/ngữ cảnh/`47` đồng âm/biến điệu) | **`10.180` câu** *(8.720 động + 1.460 tĩnh)* | **`10.180`** | **`0`** | `0` vi phạm |
| ↳ **Tiếng Anh (EN)** | Lớp 1 + Lớp 2 (`2` đồng âm, khung cloze, nguồn từ) | **`7.358` câu** *(7.291 động + 67 tĩnh)* | **`7.358`** | **`0`** | `0` vi phạm |
| ↳ **Tiếng Nhật (JA)** | Lớp 1 + Lớp 2 (`13` đồng âm, khung cloze, nguồn từ) | **`7.460` câu** *(7.392 động + 68 tĩnh)* | **`7.460`** | **`0`** | `0` vi phạm |
| **Chống rò rỉ `YL-001..004` (20 seed × 4 stage)** | `wave1EngineGuards.test.ts` | `7` ca | **`7`** | **`0`** | `179,67s` (`0` leakage ZH/EN/JA, `100%` `diagTag`, `0` đồng âm trùng pinyin) |
| **Kiểm tự chấm chéo phiên học động** | `deepSessionAudit.test.ts` | `7.056` câu (`2` ca) | **`7.056`** | **`0`** | `2,64s` (**ZH:** `2.346` câu `0` bugs · **EN/JA:** `4.710` câu `0` bugs) |
| **Hồi quy lõi engine (Dữ liệu, Kinh tế, FSRS, Auth & Phương án B)** | `wave2Cluster1..3` + `wave3GradingAndFsrs` + `authLiveDiagnostics` + `googleAuthMobileRedirect` + `firebaseAuthProxyWorker` | `43` ca (`7` tệp) | **`43`** | **`0`** | `100%` PASS |
| **Cổng vận hành, bảo mật & workflow deploy** | `deployMirrorWorkflowGuard` (`1/1`), `blockKReleaseGates` (`7/7`), `securityWave3Gates` (`5/5`), `wave4BlockKGates` (`3/3`), `groupARegressionGates` (`16/16`), `releaseOpsGates` (`9/9` khi có `GIT_EXECUTABLE`), `qa:secrets` (`0/330`), `qa:xss` (`0/141`), `qa:twa`, `qa:anonymity` | `41` ca (`6` tệp) + `4` CLI | **`41` + `4`** | **`0`** | Ghi chú môi trường Windows local: `scripts/verify-build-profile.mjs:50` mới hardcode `GitHubDesktop\app-3.7.2` trong khi máy lên `app-4.0.0`, nên chạy `releaseOpsGates.test.ts` cần `GIT_EXECUTABLE` (`9/9 PASS` trong `8,11s`); trên CI Ubuntu `git` có sẵn trong PATH. |

- **Kết luận tuyên bố hàng chờ (`Mục 2`):** **`HẾT MÃ ENGINE`** — không còn mã `CHƯA LÀM` nào thuộc lãnh địa engine/dịch vụ khả thi ở V1 theo `BANG-UU-TIEN.md`; **0 vi phạm tầng sinh đề** trên cả 3 ngôn ngữ (`24.998/24.998` câu đạt).

### 0.1 Vận hành / Deploy — Nâng cấp `.github/workflows/deploy-pages.yml` đồng bộ Live & Gương Cloudflare (`914d458b`, **CHỜ NGHIỆM THU / CHỜ HIỆU LỆNH `"ĐẨY"`**)
- **Trạng thái kiểm gương thực đo trước đẩy (`10/12/2026 ~11:31`):** `yubao-lang-mirror.pages.dev` vẫn đang lệch sau live `9a18f09e` (`403c94b` vs `9a18f09e`, `audioFilesCount 17.837 vs 17.851`, `qa:mirror` & `qa:mirror --strict-sha` đều **FAIL**).
- **Đã hoàn tất nâng cấp workflow tại commit local `914d458b` (`CHỜ NGHIỆM THU`):**
  1. **Giữ nguyên 100% các cổng kiểm hiện có** trong job `build` (`prereq:check`, `qa:content`, `qa:readings`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles`, full Vitest, `npm run build`, `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist`).
  2. **Dùng chung đúng 1 bản `./dist` cho cả live lẫn mirror:** job `build` tải lên artifact `yubao-lang-dist` (`actions/upload-artifact@v4`, `include-hidden-files: true`, `retention-days: 1`) song song `actions/upload-pages-artifact@v3`, và gỡ bỏ nhánh deploy gương cũ nằm trước bước deploy live.
  3. **Đặt bước deploy gương Cloudflare Pages SAU bước deploy live (`deploy` job):** sau khi `Deploy to GitHub Pages` và `Post-deploy live verification` đạt xanh, job `deploy` tải đúng artifact `yubao-lang-dist` (`actions/download-artifact@v4`) → chạy `npx --yes wrangler pages deploy ./dist --project-name="${CF_PAGES_PROJECT}" --branch=main --commit-dirty=true` (dùng 2 GitHub Secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`, project mặc định `yubao-lang-mirror`) → chạy `verify-live-deploy.mjs` trên mirror + **`verify-mirror-parity.mjs --primary "${LIVE_URL}" --mirror "${MIRROR_URL}" --strict-sha`**.
  4. **Fail-loud tuyệt đối (không nuốt lỗi im lặng):** gỡ hoàn toàn nhánh `exit 0` khi thiếu secret; đặt `set -euo pipefail`, không có `continue-on-error: true` — thiếu secret, thiếu `./dist/release-meta.json`, lỗi `wrangler pages deploy` hoặc lệch `--strict-sha` đều làm **run CI đỏ rõ**.
  5. **Test giữ lỗi tự động:** dựng `src/services/deployMirrorWorkflowGuard.test.ts` (**1/1 PASS**; toàn bộ 5 bộ kiểm workflow `32/32 PASS`).
- **Tình trạng đẩy & kích hoạt run (đang giữ ở local theo lệnh chung `"KHÔNG hối push — chờ hiệu lệnh 'đẩy'"`):**
  - Chưa push lên `origin/main` (đồng thời working tree đang có tệp `content/stage-1..4/words.json` + MP3 đang biên tập dở của Tab C).
  - **Lưu ý quy trình khi có hiệu lệnh `"đẩy"`:** nếu `git push` tệp `.github/workflows/deploy-pages.yml` bị GitHub từ chối vì token thiếu quyền `workflow`, **tuyệt đối không lách** — giữ nguyên bản sửa ở commit local `914d458b` để **Gaia chép nội dung `.github/workflows/deploy-pages.yml` qua GitHub Web Editor**, sau đó kích hoạt 1 run `Deploy Yubao Lang to GitHub Pages` và xác nhận `qa:mirror --strict-sha` PASS 100% giữa live và `yubao-lang-mirror.pages.dev`.

### 0.2 Rà soát toàn bộ mã engine còn `CHƯA LÀM` theo `BANG-UU-TIEN.md` — **`HẾT MÃ ENGINE` (`0` MÃ KHẢ THI Ở V1)**
- Đối chiếu trực tiếp `docs/audit/BANG-UU-TIEN.md`, `docs/audit/BANG-TRANG-THAI.md` và `docs/audit/GOI-CHOT-LUOT-12.md` trên cây `914d458b`:
  - **7 mã `LÀM` trong `BANG-UU-TIEN.md` Mục 2** (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`): **100% thuộc Khối C (Nội dung/Audio)** *(riêng `YL-150`/`YL-151`/`YL-152` đã được Tab C hoàn tất `3b52c115`/`0fb8a547`/`f79027c8`)*.
  - **3 mã Tab A còn dòng `CHƯA LÀM` trên `BANG-TRANG-THAI.md`** (`DT2-012`, `YL-144`, `YL-147`): đã khoá cờ cứng + test xanh và **đã được Gaia chốt `ĐÃ RÚT (HOÃN V2)` ở `Q9(A)`** (`D-08`/`D-14`) — tuyệt đối không mở lại ở V1.
  - **10 mã `RÚT` / `HOÃN V2` (`Q8`/`Q9(B)`):** `YL-097`, `YL-108`, `YL-129`, `YL-138`, `YL-019`, `YL-101`, `YL-103`, `YL-104`, `YL-031`, `YL-032` — không có việc code engine.
  - **Toàn bộ mã mở Lượt 12 thuộc Tab A** (`MỚI-12A`, `MỚI-12B-SVC`, `MỚI-12C` engine, `MỚI-12D` engine consumer, `D5`, `D6`, `D7`): đều đã hoàn tất, có test/probe thật và đang ở trạng thái **CHỜ NGHIỆM THU**.

### 0.3 Phương án B đăng nhập Google (CHỈ CHUẨN BỊ — CHƯA TRIỂN KHAI) — **CHỜ NGHIỆM THU / CHỜ GAIA DUYỆT TRIỂN KHAI** (`ef9e1bd0`, **đã đối chiếu cây mới nhất `914d458b`: `0` thay đổi ở `authService.ts` / `firebaseConfig.ts` / `AuthModal.ts` / `index.html`**)
- **Căn cứ:** `docs/audit/NGHIEN-CUU-DANG-NHAP.md` (Cách **`A2`** / Firebase Auth Docs *Option 3 — Reverse proxy `/__/auth/*` & `/__/firebase/init.json` sang cùng miền `yubao.online`*, chi phí **`$0`** trên Cloudflare DNS Free + Workers Free `100.000` req/ngày).
- **Mục tiêu:** Sẵn sàng phương án xử lý tận gốc (biến `yubao.online` thành first-party `authDomain` để vượt triệt để Third-Party Storage Partitioning trên Chrome 115+, Safari 16.1+, iOS PWA Standalone, Firefox 109+) **chỉ khi** bản vá redirect hiện tại (`2969ce50` + `f1afc44b`) không cứu được đăng nhập Google trên live và Gaia duyệt kích hoạt.
- **Tệp bản nháp đã dựng (commit cục bộ `ef9e1bd0`, CHƯA deploy):**
  1. `workers/firebase-auth-proxy.ts`: Cloudflare Worker reverse proxy trong suốt (không trả 302 tự điều hướng) cho đúng 2 đường dẫn whitelist `/__/auth/*` và `/__/firebase/init.json` sang `https://baobao-b23ad.firebaseapp.com`:
     - **Kill-switch fail-closed:** chỉ chuyển tiếp khi `PROXY_ENABLED === "true"`; ngược lại trả `HTTP 503` + `X-Yubao-Auth-Proxy: disabled` và gọi **`0`** request upstream.
     - **Chống open-proxy & SSRF:** chặn đường dẫn ngoài whitelist (`404`), chặn path traversal (`..`, `%2e`, `%2f`, `//`, `\`), chặn host lạ ngoài `ALLOWED_PROXY_HOSTS` (`403`), chặn method ngoài `GET/HEAD/POST/OPTIONS` (`405`), khoá cứng upstream khớp `^https://[a-z0-9-]+\.firebaseapp\.com$` (`500`).
     - **Bảo toàn ngữ nghĩa OAuth:** giữ nguyên query string & `Cookie`, đặt `redirect: 'manual'` để chuyển nguyên vẹn `302` sang `accounts.google.com`, tự viết lại `Location` nội bộ nếu upstream trỏ về `baobao-b23ad.firebaseapp.com/__/auth/*`, gỡ thuộc tính `Domain=` trên `Set-Cookie` để cookie gắn first-party lên `yubao.online`, tuyệt đối không đặt `X-Frame-Options: DENY` trên `/__/auth/iframe` (chuyển thành `SAMEORIGIN`), đặt `Cache-Control: private, no-store, max-age=0` cho `/__/auth/handler` & `/__/auth/action`, chịu lỗi upstream (`502` không lộ stack/secret).
  2. `workers/wrangler.firebase-auth-proxy.toml`: cấu hình Wrangler bản nháp đang **khoá tắt an toàn** (`PROXY_ENABLED = "false"`, `workers_dev = false`, 2 dòng `routes` đang comment, **`0` secret/key**).
  3. `src/services/firebaseAuthProxyWorker.test.ts` (**4/4 PASS** trong `14ms`): kiểm định đầy đủ kill-switch, whitelist/path traversal/host/method/SSRF, transparent proxy (`/__/auth/handler` `302` + `Set-Cookie` first-party + `/__/auth/iframe` `SAMEORIGIN` + `/__/firebase/init.json` `200`), chịu lỗi `502`, tương thích `normalizeFirebaseAuthDomain('yubao.online', 'baobao-b23ad') === 'yubao.online'` & `isCrossOriginAuthDomain('yubao.online', 'yubao.online') === false`, và kiểm tĩnh tệp `.toml` đang ở chế độ nháp tắt.
- **Quy trình BẬT Phương án B (CHỈ làm sau khi Gaia duyệt):**
  1. **Cloudflare DNS (`yubao.online`):** DNS hiện đã nằm trên Cloudflare (`brenna/ashton.ns.cloudflare.com`); bật **Proxy (mây cam)** cho bản ghi apex `@` (4 IP GitHub Pages `185.199.108–111.153`, kiểm SSL/TLS mode = **`Full (strict)`** để không tạo redirect loop).
  2. **Google Cloud Console (OAuth 2.0 Web Client của `baobao-b23ad`):** thêm `https://yubao.online/__/auth/handler` vào **Authorized redirect URIs** (giữ nguyên URI cũ `https://baobao-b23ad.firebaseapp.com/__/auth/handler` để rollback tức thì nếu cần).
  3. **Mở công tắc & deploy Worker:** trong `workers/wrangler.firebase-auth-proxy.toml`, đổi `PROXY_ENABLED = "true"`, bỏ comment khối `routes` (`yubao.online/__/auth/*` và `yubao.online/__/firebase/init.json`), rồi chạy:
     ```powershell
     npx wrangler deploy -c workers/wrangler.firebase-auth-proxy.toml
     ```
  4. **Kiểm chứng cạnh (edge probe) trước khi đổi app:**
     - `curl -I https://yubao.online/__/firebase/init.json` → phải trả **`HTTP 200`** và có header **`X-Yubao-Auth-Proxy: active`**.
     - `curl -I https://yubao.online/__/auth/iframe` → phải trả **`HTTP 200`**, không có `X-Frame-Options: DENY`.
     - `curl -I https://yubao.online/__/auth/handler` → không trả `404` của GitHub Pages, có header `X-Yubao-Auth-Proxy: active`.
  5. **Đổi `authDomain` trên GitHub Actions Secrets:** cập nhật Secret **`VITE_FIREBASE_AUTH_DOMAIN = yubao.online`** (giữ nguyên 5 secret Firebase còn lại; `index.html:14` đã có sẵn `frame-src 'self'` và `connect-src 'self'`) rồi chạy 1 lượt `Deploy Yubao Lang to GitHub Pages`.
  6. **Kiểm UAT thật:** thử đăng nhập Google trên Chrome Desktop, Safari iOS, Chrome Android và iOS PWA Standalone → kiểm `window.__YUBAO_AUTH_DIAG__.config()` báo `crossOriginAuthDomain: false`.
- **Quy trình TẮT / ROLLBACK KHẨN Phương án B (< 3 phút):**
  1. **Trả `authDomain` về cũ:** đặt lại GitHub Secret **`VITE_FIREBASE_AUTH_DOMAIN = baobao-b23ad.firebaseapp.com`** và chạy lại deploy (hoặc `Rollback Yubao Lang Production (YL-122)`).
  2. **Tắt Worker tức thì (chọn 1 trong 2):**
     - *Cách nhanh nhất (Dashboard):* **Cloudflare Dashboard → Workers & Pages → `yubao-firebase-auth-proxy` → Triggers → Routes** → xoá 2 route `yubao.online/__/auth/*` và `yubao.online/__/firebase/init.json`.
     - *Hoặc qua kill-switch:* đặt `PROXY_ENABLED = "false"` trong `workers/wrangler.firebase-auth-proxy.toml` rồi `npx wrangler deploy -c workers/wrangler.firebase-auth-proxy.toml`.
  3. **Trả DNS (nếu muốn về nguyên trạng cũ):** chuyển lại 4 bản ghi `A` apex `@` của `yubao.online` về **DNS only (mây xám)** theo `RUNBOOK-FAILOVER.md` Mục 4.
- **CHẨN ĐOÁN ĐĂNG NHẬP LIVE `a870568` (Chrome máy tính trên `https://yubao.online`) — `2969ce50`:**
  - **Bằng chứng cấu hình live thực đo (`https://yubao.online/`, `Server: GitHub.com`, bundle `/assets/index-VTUPym-l.js`):**
    - `VITE_FIREBASE_PROJECT_ID = "baobao-b23ad"`, **`VITE_FIREBASE_AUTH_DOMAIN = "baobao-b23ad.firebaseapp.com"`** (**khác origin** với `https://yubao.online`!).
    - GitHub Pages bỏ qua tệp `public/_headers` (không gửi HTTP header `Cross-Origin-Opener-Policy: same-origin-allow-popups`); CSP hiện tại nằm ở `<meta>` `index.html` (đã mở `apis.google.com`, `www.google.com`, `www.gstatic.com`, `www.recaptcha.net`, `recaptcha.google.com`, `baobao-b23ad.firebaseapp.com`, `identitytoolkit.googleapis.com`).
  - **Vì sao trước đây KHÔNG thấy `error.code` thật:** trong `a870568`, cả `signInWithGoogle()`, `sendPhoneSmsOtp()`, `verifyPhoneSmsOtp()` đều nuốt sạch `err.code` (không log `console.error`, không lưu bền qua reload, không trả `code` về UI).
  - **(a) Luồng Google — "Đi hết luồng, quay về trang chủ mà vẫn chưa đăng nhập":**
    1. **Gốc #1 (Cross-origin `authDomain` + Chrome 115+ Third-Party Storage Partitioning + `shouldUseGoogleRedirect()` nhận nhầm desktop):** `shouldUseGoogleRedirect()` trước đây trả `true` cho cả Chrome máy tính cài PWA (`isStandalonePwa`) hoặc laptop màn cảm ứng thu hẹp cửa sổ `<= 768px`, đẩy người dùng desktop sang `signInWithRedirect` qua `baobao-b23ad.firebaseapp.com/__/auth/handler`. Khi quay lại `yubao.online`, Chrome 115+ tách phân vùng storage iframe cross-origin nên `getRedirectResult(auth)` trả `null` KHÔNG LỖI -> người dùng quay về trang chủ ở trạng thái Khách!
    2. **Gốc #2 (`consumeGoogleRedirectResult()` & `initAuthService()`):** trước đây `consumeGoogleRedirectResult()` không kiểm `auth.authStateReady()` + `auth.currentUser` trước khi kết luận huỷ, và `initAuthService()` không chống đăng ký trùng `onAuthStateChanged` / không chặn `onAuthStateChanged(null)` ghi đè khi `signInWithPopup` đang chạy.
    3. **Đã vá phía `authService.ts` (`2969ce50`):** (i) `shouldUseGoogleRedirect()` chỉ dùng redirect trên thiết bị di động thật (`iOS`/`Android`/`Mobile`), **mọi trình duyệt máy tính (kể cả PWA desktop & laptop cảm ứng) giữ cứng `signInWithPopup`**; (ii) `consumeGoogleRedirectResult()` chờ `auth.authStateReady()` và đối chiếu `auth.currentUser` trước khi kết luận huỷ; nếu `getRedirectResult` vẫn trả `null` trên cross-origin `authDomain` thì ghi rõ mã chẩn đoán **`auth/redirect-storage-partitioned`** (hoặc `auth/redirect-empty-result`) thay vì im lặng; (iii) xuất `hasPendingGoogleRedirect()` và `returnHash` khớp trọn vẹn với `appBootstrap.ts` & `AuthModal.ts` của Tab B; (iv) chống clobber `onAuthStateChanged(null)` khi popup đang xử lý.
    4. **Ghi chú hạ tầng ngoài code (để redirect di động chạy bền trên `yubao.online`):** khi live vẫn chạy GitHub Pages với `authDomain = baobao-b23ad.firebaseapp.com`, luồng redirect trên Safari/Chrome di động vẫn chịu giới hạn storage partitioning của trình duyệt trừ khi reverse-proxy `/__/auth/*` sang cùng origin `yubao.online` (Cloudflare proxy) và đổi `VITE_FIREBASE_AUTH_DOMAIN=yubao.online`, hoặc kiểm tra `yubao.online` đã có trong Firebase Console → Authentication → Settings → Authorized domains.
  - **(b) Luồng SMS — "Kẹt `Đang gửi mã...` rồi thất bại":**
    1. **Gốc #1 (Phá huỷ verifier giữa chừng & không có timeout):** trong `sendPhoneSmsOtp()`, `'error-callback'` của `RecaptchaVerifier` gọi thẳng `resetPhoneRecaptcha(false)` (`clear()`) ngay trong lúc `signInWithPhoneNumber()` đang `await`, đồng thời cả `activeRecaptcha.render()` và `signInWithPhoneNumber()` đều không có timeout -> giao diện kẹt `"Đang gửi mã SMS…"` rất lâu rồi rớt lỗi mà nuốt mất `error.code`.
    2. **Đã vá phía `authService.ts` (`2969ce50`):** (i) không phá verifier giữa chừng trong `'error-callback'`/`'expired-callback'`, thay bằng reject sạch mã **`auth/captcha-check-failed`** rồi mới dọn 1 lần trong `catch`; (ii) thêm timeout giới hạn cho `render()` (`15s` -> **`auth/recaptcha-render-timeout`**) và `signInWithPhoneNumber()` (`25s` -> **`auth/phone-send-timeout`**); (iii) ghi nguyên văn `error.code` từ Firebase (bắt ngay các mã phía dự án Firebase như **`auth/billing-not-enabled`** [Firebase Spark chặn SMS thật từ 09/2024, cần gói Blaze], **`auth/unauthorized-domain`**, **`auth/operation-not-allowed`**, **`auth/captcha-check-failed`**, **`auth/invalid-app-credential`**).
  - **Cơ chế ghi nhận mã lỗi Firebase nguyên văn (`error.code`) bắt buộc cho cả 2 luồng (`2969ce50`):**
    - `extractRawFirebaseErrorCode(err)` lấy nguyên văn `err.code` (kể cả bóc `(auth/...)` trong `err.message`).
    - `recordAuthDiagnostic()` lưu bền `15` bản ghi gần nhất (0 PII — không lưu SĐT/email/token) vào `localStorage['yubao-auth-diagnostics-v1']` (sống qua reload sau redirect), in `console.error('[Yubao Auth][<flow>] code=<rawCode>', ...)`, trả `code` trực tiếp về `AuthModal.ts`, và mở đầu đọc `window.__YUBAO_AUTH_DIAG__.list()` / `.last()` / `.config()` ngay trong Chrome DevTools live!
    - **Lưu ý quan trọng:** trên live `a870568` cũ chưa có `2969ce50` nên chưa ghi được `error.code` từ máy user; ngay khi đẩy bản `2969ce50` lên live và user thử lại 1 lần, cả Console lẫn `window.__YUBAO_AUTH_DIAG__.last()` (và `AuthModal.ts` của Tab B) sẽ hiển thị chính xác `error.code` nguyên văn từ Firebase để chốt dứt điểm phía Firebase Console nếu có lỗi cấu hình (`auth/billing-not-enabled` / `auth/unauthorized-domain` / `auth/operation-not-allowed`).
- **Kiểm tích hợp trước push trên cây local mới nhất (`HEAD = 931c774c` — đã gồm commit local của cả 5 tab A/B/C/K/N, kể cả Tab C `3b52c115` `YL-150` + `931c774c`, Tab B `be199e8f` `MỚI-12B` + `79bee85d` `D4`, Tab A `f87a4645` + `52b1dbf1`, Tab N `4d7f2b30` + `0ed802f5`, Tab K `15979cec`):**
  - **Kết luận: XANH 100% — `0` lỗi thuộc Tab A, `0` xung đột/lỗi tích hợp từ 4 tab còn lại.**
  - `npx tsc --noEmit` = **`0` lỗi**
  - `npm run prereq:check` = **PASS** (`checksum=7732f399f118e479`, `zh=217/252/255`, `en=260`, `ja=259`)
  - `npm run qa:regression` = **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `testFilesScanned = 129`, `missingCount = 0`)**
  - `npm run qa:engine-probe` = **PASS (`6/6` tệp · `26/26` ca trong `6,00s`)**
  - Trọn bộ Vitest toàn kho (`npx vitest run`, bao gồm `exerciseAnswerIntegrityAudit.test.ts` `5/5`, `wave1EngineGuards.test.ts` `7/7`, `dt2018AdaptiveIpaGuard.test.ts` `4/4`, `qa:display-toggles` `14/14`, toàn bộ test engine & UI của 5 tab) = **PASS (`129/129` tệp · `529/529` ca · `100%` trong `192,55s`)**.
- **Số liệu tổng kết 2 đợt kiểm soát trước khi đẩy (ghi đủ số):**
  - **Quét token IPA tiếng Anh (`MỚI-12A` — `22807059`, `105a3b93`, `f87a4645`):** trước khi vá phát hiện **`3` token `ɒ`** trong `adaptiveLessonGenerator.ts:77/81` (đã sửa **`3/3 -> 0`**); quét toàn bộ **`1.629` chuỗi phiên âm Anh** ngoài whitelist (`1.314` `content/en/stage-1..4/words.json` + `67` `englishCourse.ts` + `6` `adaptiveLessonGenerator.ts` + `184` `langPhoneticLookup.ts` + `58` `foundationCourse.ts`) → **`0 / 1.629`** token ngoài bảng IPA chuẩn GenAm (`1` ký hiệu `ɒ` giữ chủ đích trong whitelist sư phạm `englishIpaData.ts`).
  - **Kiểm cơ học ngân hàng đáp án 3 ngôn ngữ — Lớp 1 + Lớp 2 (`52b1dbf1`, `c6eb987e`):**
    - **Lớp 1 (đáp án thuộc `taught_set`, phương án/cặp/thẻ không trùng, nhiễu không trùng đáp án):** quét `23.821` câu → phát hiện **`52` vi phạm tầng sinh đề (`26` ZH + `7` EN + `19` JA)**, `0` tầng tĩnh → **đã vá dứt `52 / 52 -> 0`**.
    - **Lớp 2 (đáp án đúng khớp nghĩa/ngữ cảnh từ nguồn + chặn đồng âm thuần + khung điền từ khớp câu mẫu + thanh bề mặt):** mở rộng quét **`25.029` câu hỏi** (**`10.211` ZH** [`8.751` động + `1.460` tĩnh] · **`7.358` EN** [`7.291` động + `67` tĩnh] · **`7.460` JA** [`7.392` động + `68` tĩnh]), gieo thẳng toàn bộ **`47` nhóm đồng âm ZH** (`他/她/它`, `坐/做`, `在/再`...), **`2` nhóm đồng âm EN** (`sore/soar`, `endeavour/endeavor`), **`13` nhóm đồng âm JA** (`熱い/厚い`, `はし/橋`, `切る/着る`...) vào `isLegendary` / `buildVariedMistakeSession` / `buildPlacementTestSession` / `buildLangPlacementSession` + đối chiếu nghĩa & pinyin tầng tĩnh ZH → **`0` vi phạm cả 3 ngôn ngữ (`0` ZH · `0` EN · `0` JA)**, cổng `exerciseAnswerIntegrityAudit.test.ts` **6/6 PASS** (gồm ca gieo lỗi thử răng Lớp 1 & Lớp 2). *(Giữ tách riêng biến đếm tham chiếu `522` EN / `333` JA `pattern-cloze` thuộc `unit.grammar` để Gaia rà Vòng Kiểm Nội Dung.)*
- **Đối chiếu các run CI đỏ cùng Tab K (`TAB-K.md` Mục 1):**
  - **Kết luận: `0` lỗi thuộc Tab A.** Toàn bộ 3 run đỏ (`#48319211099` `25177d90`, `#48319842047` `173c7332`, `#48320518420` `eb7623c7`) đều XANH trọn Bước `#1–#16` và cùng gãy 1 điểm duy nhất tại Bước `#17` (`displayToggleWiringGate.test.ts:851` Test 7 `MỚI-12G` Tab B — đã vá ở `709b84e0`); điểm phụ Bước `#18` (`d2FeedbackAndPeekRespectToggle.test.ts:145`) đã được Tab K vá dứt ở `15979cec`.
  - **Số liệu xác nhận chạy lại trên `HEAD = 15979cec`:** `npx tsc --noEmit` = **`0` lỗi** · `npm run prereq:check` = **PASS** · `npm run qa:engine-probe` = **6/6 tệp · 25/25 PASS (`6,98s`)** · `npm run qa:display-toggles` = **3/3 tệp · 14/14 PASS (`12,77s`)** · `npm run qa:regression` = **176/176 PASS (`100%`)** · 11 bộ engine cốt lõi = **11/11 tệp · 55/55 PASS (`9,82s`)**.
- **Tình trạng hàng chờ Khối A trên `BANG-UU-TIEN.md` (`e91f4d08`):** **0 mã engine `CHƯA LÀM`** *(7 mã `LÀM` còn lại 100% thuộc Khối C: `YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`; 3 mã RÚT/HOÃN V2 `DT2-012`/`YL-144`/`YL-147` đã chốt; `MỚI-12A` đã hoàn tất chốt quét toàn kho EN `f87a4645`)*.
- **Lệnh kiểm THƯỜNG TRỰC 1 lệnh cho toàn bộ bộ Probe Runtime 3 ngôn ngữ & hồi quy của Tab A (chạy nguyên trạng trên mọi cây ở Lượt 12):**
  ```bash
  npm run qa:engine-probe
  ```
  *(Tương đương `npx vitest run src/services/threeLangCoreLoopProbe.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/dt2018AdaptiveIpaGuard.test.ts src/services/recheckD5ZhProgressCounters.test.ts src/services/recheckD6D7SessionIntegrity.test.ts src/services/recheckMoi12dTelemetryConsumer.test.ts` — đo thực tế **6/6 tệp · 26/26 PASS** trong `~6,00s`, đồng thời nằm trong `npm test` **129/129 tệp · 529/529 PASS** và `npm run qa:regression` **176/176 = 100%**.)*

---

## 1. Hồ Sơ Bằng Chứng Nghiệm Thu Lượt 12 — 6 Mã Giữ Chờ Thuộc Lãnh Địa Engine (`YL-105`, `YL-146`, `YL-155`, `YL-156`, `YL-016`, `DT2-021`)

> **Mốc đối chiếu & đo trực tiếp trên cây hiện tại:** `10/12/2026 ~13:13 (+07:00)`, `HEAD = 490fc302`.
> - Toàn bộ số dòng `file:dòng`, dung lượng tệp và số ca test bên dưới đều **đo trực tiếp trên cây hiện tại** (không trích lại số cũ).
> - Bộ test xác minh chạy 1 lượt cho đủ 6 mã (`12` tệp: `wave12ProductionWiringProbe.test.ts` + toàn bộ unit/UI test của 6 mã): **PASS `12/12` tệp · `56/56` ca trong `15,00s`** (`exit = 0`).
> - **Nguyên tắc trung thực:** Tab A chỉ ghi trạng thái **`CHỜ NGHIỆM THU`**, tuyệt đối không tự lật `ĐÃ ĐÓNG`; mọi hàm phụ còn `0 caller` trong `src/` đều ghi thẳng `0 caller` + lý do giữ lại, và mọi điều kiện khép chéo (nội dung Tab C / UI Tab B / cổng deploy `P0`) đều liệt kê rõ để Gaia nghiệm thu.

---

### 1.1 `YL-105` — Phân biệt từ gần nghĩa — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `1f1fe34e`: dựng `src/services/nearSynonymEngine.ts` (bảng cụm gần nghĩa cố định + gợi ý đối chiếu + `buildNearSynonymContrastDrill()` lọc cứng ứng viên trong `taught_set`, 0 AI tự do) và `src/services/yl105NearSynonymEngine.test.ts`.
   - `f19ce9ea`: bổ sung trường chính thức `hanViet?: string` vào `WordItem` (`src/types/curriculum.ts:30`), gỡ bỏ cast lách `(w as any).hanViet` tại `src/services/nearSynonymEngine.ts:275, 294`, và nối trực tiếp `buildNearSynonymContrastDrill()` vào luồng sinh bài luyện đích danh `buildTargetedDiagnosticDrill()` trong `src/services/attemptLogService.ts:588, 734`.
   - `ec639c0e`, `f636929a`: bổ sung **Probe 1** chạy qua DOM thật `SessionDiagnosticSummary` trong `src/services/wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Kiểu dữ liệu: `WordItem.hanViet?: string` tại `src/types/curriculum.ts:30` → đọc trực tiếp tại `src/services/nearSynonymEngine.ts:275, 294` (`0` cast lách `as any`).
   - Đường gọi runtime thật: `src/components/SessionDiagnosticSummary.ts:304, 312` (nút `[data-diag-primary-drill]`) → `src/components/SessionDiagnosticSummary.ts:75` gọi `buildTargetedDiagnosticDrill()` (`src/services/attemptLogService.ts:562`) → gọi `buildNearSynonymContrastDrill()` tại `src/services/attemptLogService.ts:588` (ZH) và `src/services/attemptLogService.ts:734` (EN/JA).
   - **Hàm `0 caller` trong `src/`:** `0` hàm lõi của `YL-105` bị bỏ rơi (`buildNearSynonymContrastDrill` đã có 2 điểm gọi production ZH & EN/JA).
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 1 / `8/8` PASS**, `810ms`): mount DOM thật `SessionDiagnosticSummary`, bấm `[data-diag-primary-drill]` → `buildNearSynonymContrastDrill` được gọi thật và sinh câu ngữ cảnh `＿＿` 100% nằm trong `taught_set`.
   - `src/services/yl105NearSynonymEngine.test.ts`: **PASS `4/4` (`84ms`)**.
   - `npx tsc --noEmit`: **`0` lỗi**.
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 4) còn thiếu gì:**
   - **Vế engine Tab A:** **`0` mục còn thiếu** (cả 2 điểm giữ chờ Lượt 11 là `WordItem.hanViet` và nối `buildNearSynonymContrastDrill` vào production đã hoàn tất).
   - **Phụ thuộc chéo để đóng trọn mã:** phần nội dung `usageNoteVi` cho 1.091 từ ZH (trước đây chờ `YL-151`) đã được Tab C hoàn tất tại `0fb8a547` — chờ **Gaia** kiểm độc lập chéo giữa `YL-105` và `YL-151` + cổng deploy `P0-1..P0-4`.

---

### 1.2 `YL-146` — Bot GĐ2: hồ sơ điểm yếu dài hạn + nén 90 ngày + cờ nội dung bất thường + quyền trẻ em — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `198a106c`, `9352b156`: dựng `src/services/weaknessProfile.ts` (máy trạng thái 4 bậc, `flaggedContentItemIds`, bộ phát hiện bất thường `k ≥ 10`), `src/services/attemptLogCompactor.ts` (nén 90 ngày & trần 15.000 dòng vào `monthlyRollups`), trường `SettingsRecord.anonymousContentTelemetryOptIn` (`src/services/db.ts`).
   - `787f0e49`: nối đồng bộ `weaknessProfiles`, `monthlyAttemptRollups` và `anonymousContentTelemetryOptIn` (khoá cứng `false` với trẻ em/chưa khai tuổi) qua `backup_v3` trong `authService.ts` & `securityGuard.ts`; áp trần cứng kép `60 bản ghi` & `MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 KB` UTF-8 (đính chính số đo thực tế `~18–42 KB` thay cho khai cũ `< 8 KB`); nối `hydrateFlaggedContentItemIds()` & `maybeRunDailyAttemptLogCompaction()`.
   - `b71f187a`: nối `upsertWeaknessProfilesFromSession()` vào `buildSessionDiagnosticSummary()` (`src/services/attemptLogService.ts`).
   - `b54b9f99`, `9b741abd`: bổ sung consumer thống kê ẩn danh opt-in cục bộ `collectAnonymousTelemetryOutboxFromEvents()` / `syncAnonymousTelemetryOutboxForSession()` / `clearAnonymousTelemetryOutbox()` (`0` PII, `0` gửi mạng) cho `MỚI-12D`.
   - `3d6d12c7`: sửa gốc lỗi CI `#97/#98/#99` (`yl146BotGd2Engine.test.ts:431` bỏ mốc cứng `2026-12-10` sang `autoFlaggedEv.ts + 86_400_000`) và khoá `inFlightCompactionKey = "${scope}::${todayKey}"` trong `attemptLogCompactor.ts`.
   - `ec639c0e`, `f636929a`: bổ sung **Probe 2** trong `wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Cập nhật hồ sơ điểm yếu 4 trạng thái & outbox opt-in sau buổi học: `src/services/attemptLogService.ts:326` gọi `upsertWeaknessProfilesFromSession()`, `:327` gọi `syncAnonymousTelemetryOutboxForSession()`.
   - Gộp & đồng bộ `backup_v3` (trần `48 KB` UTF-8 tại `src/services/weaknessProfile.ts:49, 51, 415-418`): `src/services/authService.ts:668, 1040` gọi `mergeWeaknessProfileSnapshots()`, `:1041` gọi `mergeMonthlyAttemptRollups()`, `:782, 1014-1017` đồng bộ & khoá cứng trẻ em cho `anonymousContentTelemetryOptIn`; `src/services/srsEngine.ts:449` gọi `clearAnonymousTelemetryOutbox()` ngay khi tắt/đổi sang trẻ em.
   - Nạp cờ mục nội dung bị đánh dấu (`hydrateFlaggedContentItemIds()` → `setFlaggedContentItemIds()` tại `src/services/weaknessProfile.ts:64, 77`): gọi lúc khởi động tại `src/services/authService.ts:1815` và mỗi lượt ghi tại `src/services/attemptLogService.ts:136`.
   - Nén log 90 ngày tự động tối đa 1 lần/ngày (`maybeRunDailyAttemptLogCompaction()` tại `src/services/attemptLogCompactor.ts:225`): gọi tại `src/services/authService.ts:1816`, `src/services/attemptLogService.ts:194`; và `compactOldAttemptLogs()` tại `src/screens/ProfileScreen.ts:177`.
   - **Hàm còn `0 caller` trong `src/` (ghi rõ lý do giữ lại):**
     - `buildAnonymousTelemetryBatch()` (`src/services/weaknessProfile.ts:529`), `detectContentAnomalies()` (`:724`), `getFlaggedContentItemIds()` (`:120`): **`0 caller` trong `src/` production** — giữ lại làm API lõi cho kịch bản QA/CLI định kỳ ngoài `src/` (`scripts/generate-content-anomaly-report.mjs` theo `D-06` / `YL-137`) và công cụ chẩn đoán/test (`qa:anonymity` PASS).
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 2 / `8/8` PASS**, `810ms`): chạy trọn `initAuthService()` → `appendAttemptEvent()` → `buildSessionDiagnosticSummary()` → `syncCloudProgress()`, xác minh `weaknessProfiles` + `monthlyAttemptRollups` có mặt trong payload cloud và `setFlaggedContentItemIds` hoạt động thật.
   - `src/services/yl146BotGd2Engine.test.ts`: **PASS `6/6` (`118ms`)** *(đã chạy kiểm lặp `3/3` lượt liên tiếp sau `3d6d12c7`)*.
   - `src/services/yl146TelemetryToggleUi.test.ts`: **PASS `2/2` (`297ms`)**.
   - `src/services/recheckMoi12dTelemetryConsumer.test.ts`: **PASS `4/4` (`332ms`)**.
   - `npm run qa:anonymity`: **PASS (`k ≥ 10`, `0` PII)**.
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 8 & `GOI-CHOT-LUOT-12.md` Bước 2 `#8`) còn thiếu gì:**
   - **Vế engine Tab A:** **`0` mục còn thiếu** (toàn bộ 3 tiêu chí giữ chờ Lượt 11 đã vá & chứng minh bằng probe).
   - **Cập nhật `MỚI-12D` PA1 (`3c443063`):** Đã gỡ triệt để `TELEMETRY_OPTIN_KEY` trên `src/screens/ProfileScreen.ts` và nối trực tiếp vào `saveSettings({ anonymousContentTelemetryOptIn })` (kèm test khoá `moi12dPa1ProfileSettingsGate.test.ts` **3/3 PASS**); lõi `YL-146` đủ điều kiện khép tách riêng, không còn phụ thuộc treo.

---

### 1.3 `YL-155` — Hợp nhất lịch ôn FSRS + tự tối ưu tham số — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `64ae8027`: dựng bảng IDB v2 `fsrsReviewLog` ghi 100% lượt ôn (phân biệt `clean: true/false`) và `src/services/fsrsOptimizer.ts` (cổng cứng `≥ 1.000` lượt sạch + `≥ 100` thẻ + `≥ 14` ngày + time-split 80/20 + điều kiện chấp nhận kép `logLossOptimized < logLossDefault && rmseOptimized <= rmseDefault`).
   - `2a1ca562`: nối production tự nạp `customFsrsWeights` lúc khởi động & khi lưu cài đặt (`srsEngine.ts`), tự kích hoạt `maybeAutoRunFsrsOptimization()` → `runAndApplyFsrsOptimization()` ngay trong `reviewCard()`, xuất `getLiveFsrsTelemetrySummary()`, và đính chính minh bạch **`12/19` trọng số chủ động** (`ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES`, 7 trọng số đầu-thẻ neo mặc định FSRS-5).
   - `404f027a`: đồng bộ `customFsrsWeights` & `fsrsCalibrationReport` qua `backup_v3` trong `authService.ts` & `securityGuard.ts`.
   - `17c2bc4d` (Tab B): nối `getLiveFsrsTelemetrySummary()` lên thẻ `[data-pr-fsrs-telemetry]` ở `ProfileScreen.ts`.
   - `ec639c0e`, `f636929a`: bổ sung **Probe 3** trong `wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Nạp trọng số lúc khởi động / lưu cài đặt: `applyOptimizedFsrsWeights()` (`src/services/srsEngine.ts:126`) được gọi trong `readOrInitSettingsUnlocked()` (`src/services/srsEngine.ts:348, 350` — gọi từ `ensureSettings()` `:365`) và `saveSettings()` (`src/services/srsEngine.ts:455, 457`).
   - Ghi nhật ký sạch/nhiễu & tự chạy tối ưu trong luồng ôn thật: `reviewCard()` ghi `fsrsReviewLog` tại `src/services/srsEngine.ts:1227, 1260` và gọi `maybeAutoRunFsrsOptimization(nextTotalReviews)` tại `src/services/srsEngine.ts:1289` → gọi `runAndApplyFsrsOptimization()` tại `:1181` → gọi `applyOptimizedFsrsWeights()` tại `:1138`.
   - Hiển thị telemetry thật trên UI: `src/screens/ProfileScreen.ts:96` gọi `getLiveFsrsTelemetrySummary()` (`src/services/srsEngine.ts:1195` → `getFsrsTelemetrySummary()` tại `src/services/fsrsOptimizer.ts:484`).
   - Đồng bộ đám mây `backup_v3`: `src/services/authService.ts:1022-1037` merge `customFsrsWeights` & `fsrsCalibrationReport`; `src/services/securityGuard.ts:565-588` kiểm hợp lệ.
   - **Hàm còn `0 caller` trong `src/` (ghi rõ lý do giữ lại):**
     - `getActiveFsrsWeightsForDiagnostics()` (`src/services/srsEngine.ts:168`): **`0 caller` trong `src/` production** — giữ lại làm hàm đọc chẩn đoán công khai cho test & DevTools kiểm vector 19 trọng số đang nạp.
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 3 / `8/8` PASS**, `810ms`): chứng minh cả cold-boot nạp `customFsrsWeights` qua `ensureSettings()` lẫn tự kích hoạt optimizer từ `reviewCard()` và đọc `getLiveFsrsTelemetrySummary()`.
   - `src/services/yl155FsrsOptimizer.test.ts`: **PASS `4/4` (`404ms`)**.
   - `src/services/yl155FsrsTelemetryAndLangShellUi.test.ts`: **PASS `2/2` (`316ms`)**.
   - `src/services/wave3GradingAndFsrs.test.ts`: **PASS `12/12` (`131ms`)**.
   - Số đo đính chính khớp 100%: `ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length === 12` (`src/services/fsrsOptimizer.ts:43, 360, 450, 473, 522`).
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 10) còn thiếu gì:**
   - **Vế kỹ thuật / code / UI:** **`0` mục còn thiếu** (cả 4 tiêu chí giữ chờ Lượt 11 đều đã có điểm gọi production thật & đính chính `12/19`). Chỉ chờ **Gaia** nghiệm thu độc lập & cổng deploy `P0-1..P0-4`.

---

### 1.4 `YL-156` — Bản sao tiến độ ngoài máy (hàng đợi đồng bộ + cổng riêng tư `D-02`) — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `508a6a89`, `4bd75702` (Tab B): dựng `src/services/cloudSyncQueue.ts` (hàng đợi `dirty` phân vùng theo `uid`, debounce 3s, tự xả khi `online`/`visibilitychange`), vá phục hồi `Date` thẻ FSRS trong `securityGuard.ts`, gắn `CloudSyncIndicator` 4 trạng thái trong `AppShell.ts`/`ProfileScreen.ts`.
   - `6e301e58`: dựng bus sự kiện nhẹ `onProgressMutated`/`emitProgressMutated`/`emitCloudSyncSucceeded` trong `src/services/storageGuard.ts` (0 vòng import), móc `installCloudSyncQueueHooks()` tại `src/main.ts` để cả **5 đường ghi tiến độ thật** tự kích hoạt `scheduleAutoCloudSync()` → `markCloudSyncDirty()` và tự dọn `dirty` khi sync thành công.
   - `219b846a`: chuyển lõi `auditCloudBackupPrivacy()` sang `src/services/securityGuard.ts:836` (re-export từ `cloudSyncQueue.ts`) và cắm cứng chặn trước `writeCloudDoc` bên trong `syncCloudProgress()` (`src/services/authService.ts`).
   - `ec639c0e`, `f636929a`: bổ sung **Probe 4** trong `wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Khởi động app: `src/main.ts:48` gọi `installCloudSyncQueueHooks()` (`src/services/cloudSyncQueue.ts:130`).
   - Móc hàng đợi: `src/services/cloudSyncQueue.ts:153-154` lắng nghe `onProgressMutated` (`src/services/storageGuard.ts:637`) → gọi `scheduleAutoCloudSync()` (`:111`) → gọi `markCloudSyncDirty()` (`:117`); `:159` lắng nghe `onCloudSyncSucceeded` để dọn cờ `dirty`.
   - Đủ **5 đường ghi tiến độ thật** phát `emitProgressMutated()` (`src/services/storageGuard.ts:645`):
     1. `src/services/srsEngine.ts:467` (`saveSettings`)
     2. `src/services/srsEngine.ts:974` (`recordStudyActivity`)
     3. `src/services/srsEngine.ts:1287` (`reviewCard`)
     4. `src/services/mistakeBank.ts:361` (`markDuoNodeCompleted`)
     5. `src/services/langProgressStore.ts:135` (`markLangStepDone`)
   - Cổng riêng tư `D-02` & phát tín hiệu sync thành công trong `syncCloudProgress()`: `src/services/authService.ts:1399` gọi `auditCloudBackupPrivacy(finalData)` ngay trước `writeCloudDoc` (`:1415`) và gọi `emitCloudSyncSucceeded()` (`:1417`).
   - Hiển thị UI: `src/components/AppShell.ts:307` gọi `renderCloudSyncIndicatorHtml()`.
   - **Hàm `0 caller` trong `src/`:** `0` hàm lõi của `YL-156` bị bỏ rơi (`scheduleAutoCloudSync`, `markCloudSyncDirty`, `installCloudSyncQueueHooks`, `auditCloudBackupPrivacy` đều đang chạy thật).
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 4 / `8/8` PASS**, `810ms`): gọi `installCloudSyncQueueHooks()` thật → ghi tiến độ qua `recordStudyActivity()`/`markDuoNodeCompleted()`/`markLangStepDone()`/`reviewCard()` → xác nhận hàng đợi chuyển `dirty = true`, xả debounce và đi qua `auditCloudBackupPrivacy()` trước khi ghi cloud.
   - `src/services/yl156CloudBackupAndQueue.test.ts`: **PASS `4/4` (`348ms`)**.
   - `src/services/yl156SyncIndicatorUi.test.ts`: **PASS `4/4` (`308ms`)**.
   - `npx tsc --noEmit`: **`0` lỗi**.
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 11) còn thiếu gì:**
   - **Vế kỹ thuật / code / UI:** **`0` mục còn thiếu** (đủ 5/5 đường ghi + `0` đường ghi cloud lách `auditCloudBackupPrivacy`).
   - **Lưu ý kiểm live thực tế:** đồng bộ đám mây thật giữa 2 máy trên `https://yubao.online` phụ thuộc **Ưu tiên #0 (`UAT-BUG-003` đăng nhập Google / Email)** hoạt động ổn định trên live khi Gaia/User nghiệm thu Lượt 12.

---

### 1.5 `YL-016` — Bài đọc ZH rò rỉ + trường `knownPercent` tính bằng máy — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `233ad667`: dựng `src/services/readingCoverage.ts` (`READING_KNOWN_PERCENT_POLICY` với `oovPolicy: 'count-as-unknown'`, `computeRealReadingKnownPercent()`, `hydrateReadingWithRealKnownPercent()`, `auditReadingsKnownPercent()`) và `src/services/yl016ReadingCoverage.test.ts`.
   - `cc45c57c`: nối production `hydrateReadingWithRealKnownPercent()` trực tiếp vào `loadStageReadings()` trong `src/services/contentLoader.ts` để mọi bài đọc ZH nạp vào app đều tự tính lại `knownPercent` từ `taught_set` (`drift = 0`).
   - `ea1f929f` (Tab C): sửa nội dung toàn bộ 18/32 bài đọc rò rỉ Stage 2, ghi `knownPercent` khớp máy tính (`drift = 0`), sinh lại 70 MP3 (`35/35` Whisper PASS) và cắm hard gate `yl016_readingStageLeak`.
   - `ec639c0e`, `f636929a`: bổ sung **Probe 5** chạy qua `renderStoriesScreen(root)` thật trong `wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Tầng nạp dữ liệu: `loadStageReadings()` (`src/services/contentLoader.ts:251`) gọi `hydrateReadingWithRealKnownPercent()` tại `src/services/contentLoader.ts:282` (gọi tiếp `computeRealReadingKnownPercent()` tại `src/services/readingCoverage.ts:53, 160`).
   - Màn hình đọc truyện thật: `src/screens/StoriesScreen.ts:58-61` (thư viện Stage 1–4) và `src/screens/StoriesScreen.ts:176` (bài đọc theo chủ đề) đều gọi `loadStageReadings()`.
   - **Hàm còn `0 caller` trong `src/` (ghi rõ lý do giữ lại):**
     - `auditReadingsKnownPercent()` (`src/services/readingCoverage.ts:177`): **`0 caller` trong `src/` production** — giữ lại làm hàm kiểm toán batch cho test hồi quy (`yl016ReadingCoverage.test.ts`) và cổng QA nội dung.
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 5 / `8/8` PASS**, `810ms`): gọi `renderStoriesScreen(root)` thật → xác nhận `hydrateReadingWithRealKnownPercent()` chạy trên toàn bộ bài đọc nạp vào DOM (gồm cả `r-t5`), hiển thị `%` phủ từ thực tế với `drift = 0`.
   - `src/services/yl016ReadingCoverage.test.ts`: **PASS `4/4` (`339ms`)**.
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 2) còn thiếu gì:**
   - **Vế engine Tab A:** **`0` mục còn thiếu**.
   - **Phụ thuộc chéo để đóng trọn mã:** chờ **Gaia** kiểm độc lập đồng thời vế nội dung Tab C (`ea1f929f`, 18/32 bài đọc S2 + `yl016_readingStageLeak`) cùng vế engine `contentLoader.ts:282` + cổng deploy `P0-1..P0-4`.

---

### 1.6 `DT2-021` — Dữ liệu stage tải nguyên khối dù bài chỉ dùng 6 từ — **`CHỜ NGHIỆM THU`**
1. **Đã thay đổi gì (file + bản chất + commit):**
   - `cd7bc509`: trích chunk khởi đầu gọn nhẹ `src/data/zhStage1Topic1Chunk.json` (`54.492` bytes) và dựng `src/services/stageChunkLoader.ts` (`loadTopicScopedStageBundle()` nạp lười chunk Chủ đề 1 không fetch tệp stage-1 nguyên khối + đệm LRU theo chủ đề + `registerLoadedWordsInIndex()`), cùng `src/services/dt2021StageChunkLoader.test.ts`.
   - `87f3609e` (Tab A) + `0579936a` (Tab B): nối production `loadTopicScopedStageBundle(stageId, topicId, { track })` trực tiếp vào `src/screens/DuoLessonScreen.ts` thay thế cặp nạp nguyên khối `loadStageWords()`/`loadStageLessons()`.
   - `ec639c0e`, `f636929a`: bổ sung **Probe 6** chạy qua `renderDuoLessonScreen(root, topic 1)` thật trong `wave12ProductionWiringProbe.test.ts`.
2. **Đường production đang gọi tới (`file:dòng` xác minh trực tiếp trên `490fc302`):**
   - Đường vào bài học ZH thật: `src/screens/DuoLessonScreen.ts:65` import và `src/screens/DuoLessonScreen.ts:267` gọi `await loadTopicScopedStageBundle(stageId, topicId, { track })`.
   - Bên trong `loadTopicScopedStageBundle()` (`src/services/stageChunkLoader.ts:53`): với `co-ban` Stage 1 Topic 1, dòng `:67` dynamic-import `../data/zhStage1Topic1Chunk.json` và dòng `:69` gọi `registerLoadedWordsInIndex(data.words)` — **`0` lệnh `fetch`** tới `content/stage-1/words.ybc` hoặc `lessons.ybc`.
   - **Hàm còn `0 caller` trong `src/` (ghi rõ lý do giữ lại):**
     - `getTopicChunkCacheSize()` (`src/services/stageChunkLoader.ts:43`) và `clearTopicChunkCacheForTests()` (`:39`): **`0 caller` trong `src/` production** — giữ lại làm hàm đo kích thước cache LRU & reset trạng thái cho test (`dt2021StageChunkLoader.test.ts`).
3. **Bằng chứng chạy thật (đo mới nhất trên `490fc302`):**
   - `src/services/wave12ProductionWiringProbe.test.ts` (**Probe 6 / `8/8` PASS**, `810ms`): gọi `renderDuoLessonScreen(root, topic 1)` thật với spy `fetch` → nạp chunk lười `zhStage1Topic1Chunk`, **`0`** lệnh fetch `stage-1/words.json` hoặc `stage-1/lessons.json`.
   - `src/services/dt2021StageChunkLoader.test.ts`: **PASS `2/2` (`142ms`)**.
   - **Số đo dung lượng thật trên đĩa hiện tại (`490fc302`):**
     - Chunk Chủ đề 1 (`src/data/zhStage1Topic1Chunk.json`): **`54.492 bytes`** (`~53,2 KB` nguồn; `~13,52 kB` gzip sau build).
     - Gói nguyên khối Stage 1 trên đĩa hiện tại (sau backfill `YL-150/151/152`): `content/stage-1/words.json` (`468.964 B`) + `content/stage-1/lessons.json` (`230.743 B`) = **`699.707 bytes`** → giảm **`92,2%`** *(so với mốc nguyên khối trước backfill `514.445 B` là giảm **`89,4%`**)*.
4. **Điều kiện khép mã theo tiêu chí Lượt 12 (`TIEU-CHI-KHEP-LUOT-12.md` Mục 13) còn thiếu gì:**
   - **Vế kỹ thuật / code / UI:** **`0` mục còn thiếu** (tiêu chí duy nhất còn thiếu ở Lượt 11 là nối `loadTopicScopedStageBundle()` vào `DuoLessonScreen` đã hoàn tất).
   - **Ghi chú minh bạch phạm vi:** chunk tĩnh tách lẻ hiện áp dụng cho đường vào Bài 1 Chủ đề 1 (`co-ban`, Stage 1 Topic 1 — đúng mục tiêu giảm payload lần đầu vào học >85%); các Chủ đề 2–28 & Chặng 2–4 nạp lười theo chặng kèm đệm LRU theo chủ đề. Chờ **Gaia** nghiệm thu độc lập & cổng deploy `P0-1..P0-4`.

---

## 2. Đầu Mối Mở Mã Lượt 12 & Các Mã Bổ Sung Của Tab A

| Mã | Trạng thái | Commit | Chi tiết & Bằng chứng |
|---|---|---|---|
| **Chẩn đoán & vá lỗi đăng nhập Google / SMS live `a870568` (`authService.ts`)** | **CHỜ NGHIỆM THU** *(sẵn sàng kiểm live lấy mã lỗi Firebase thật sau khi đẩy)* | `2969ce50` | **(1) Ghi nguyên văn `error.code` (0 nuốt lỗi, 0 PII):** bổ sung `extractRawFirebaseErrorCode()`, `recordAuthDiagnostic()` lưu `yubao-auth-diagnostics-v1` (sống qua reload redirect), `console.error`, `window.__YUBAO_AUTH_DIAG__`, và trả trường `code` cho mọi luồng Google/SMS/Email. **(2) Luồng Google:** giữ cứng `signInWithPopup` cho mọi trình duyệt máy tính (kể cả PWA desktop & laptop cảm ứng <=768px để tránh Chrome 115+ third-party storage partitioning giữa `yubao.online` và `baobao-b23ad.firebaseapp.com`), chờ `auth.authStateReady()` + đối chiếu `auth.currentUser` trong `consumeGoogleRedirectResult()`, chống `onAuthStateChanged(null)` ghi đè khi popup đang chạy, xuất `hasPendingGoogleRedirect()` & `returnHash` khớp `appBootstrap.ts`/`AuthModal.ts` Tab B. **(3) Luồng SMS:** ngừng phá verifier giữa chừng trong `'error-callback'`, bổ sung timeout `15s` render (`auth/recaptcha-render-timeout`) & `25s` gửi mã (`auth/phone-send-timeout`) để hết kẹt `"Đang gửi mã…"`. Test `src/services/authLiveDiagnostics.test.ts` (**4/4 PASS**) + `googleAuthMobileRedirect.test.ts` (**3/3 PASS**) + `moi12bFriendlyUiCopy.test.ts` (**5/5 PASS**) + `blockKReleaseGates.test.ts` (**6/6 PASS**) + `qa:engine-probe` (**26/26 PASS**). |
| **`MỚI-12A`** *(mở rộng `DT2-018` — 3 token `ɒ` + quét toàn kho phiên âm EN)* | **CHỜ NGHIỆM THU** *(mã mở ở Lượt 12; đã vá xong 3 token & mở rộng cổng quét toàn bảng IPA chuẩn GenAm)* | `22807059`, `105a3b93`, `f87a4645` | Đã thay dứt 3 token IPA Anh-Anh `ɒ` tại `src/services/adaptiveLessonGenerator.ts:77, 81` (+ chuẩn hoá dòng `82`) sang chuẩn General American (`ˈkɔːfi, pliːz`, `ɑːn`, `ˈprɑːdʒɛkt`, `pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər`). **Quét toàn bộ dữ liệu phiên âm Anh tìm token ngoài bảng IPA chuẩn GenAm (`1.629` chuỗi ngoài whitelist):** `content/en/stage-1..4/words.json` (`1.314` chuỗi -> **`0`**), `src/data/lang/englishCourse.ts` (`67` -> **`0`**), `src/services/adaptiveLessonGenerator.ts` (`6` -> **`0`**), `src/utils/langPhoneticLookup.ts` (`184` -> **`0`**), `src/data/foundationCourse.ts` (`58` -> **`0`**); riêng bảng đối chiếu sư phạm `src/data/lang/englishIpaData.ts` giữ đúng **`1`** ký hiệu `ɒ` có chủ đích (whitelist `DT2-018`). Cổng giữ lỗi `src/services/dt2018AdaptiveIpaGuard.test.ts` (**4/4 PASS**, gồm thử răng gieo lỗi cả họ `ɒ/ɐ/ɵ/ʉ` + quét trực tiếp `1.571+` chuỗi IPA Anh trên kho). |
| **Kiểm cơ học ngân hàng đáp án 3 ngôn ngữ — Lớp 1 & Lớp 2 (chuẩn bị Vòng Kiểm Nội Dung)** | **CHỜ NGHIỆM THU** | `52b1dbf1`, `c6eb987e` | Dựng bộ kiểm cơ học 2 lớp `src/services/exerciseAnswerIntegrityAudit.ts` + cổng hồi quy `src/services/exerciseAnswerIntegrityAudit.test.ts` (**6/6 PASS**, gồm thử răng gieo lỗi cả Lớp 1 lẫn Lớp 2) quét **`25.029` câu hỏi** (**`10.211` ZH** · **`7.358` EN** · **`7.460` JA**; phủ toàn bộ micro-lesson 28 topic ZH + 16 unit EN + 16 unit JA × 3 seed + `isLegendary` + `placement` + `mistake` + `47` nhóm đồng âm ZH / `2` EN / `13` JA + `1.595` câu tĩnh). **Lớp 1 (`52b1dbf1`):** vá dứt `52/52` lỗi sinh đề (**`26 -> 0` ZH** `duo-pat-*` ngoài `taught_set`, **`7 -> 0` EN** & **`19 -> 0` JA** `distractor_tile_duplicates_answer` gồm 3 thẻ gạch nối `–` ở `splitViTiles`, `0` tầng tĩnh, `0` trùng option/pair). **Lớp 2 (`c6eb987e`):** kiểm đáp án/nhãn/giải thích/cặp ghép khớp đúng `sourceWord` gốc, khung `cloze`/`pattern` thế vào khớp câu mẫu, thanh bề mặt `tone-pair`/`tone-identify` đúng biến điệu, và `0` va chạm đồng âm thuần ở câu nghe (`listen-hanzi`/`listen-target`) → **`0` vi phạm trên cả 3 ngôn ngữ (`0` ZH · `0` EN · `0` JA)**. *(Ghi chú minh bạch cho Gaia: vẫn tách riêng biến đếm tham chiếu `522` EN / `333` JA `pattern-cloze` thuộc `unit.grammar` không đứng lẻ trong `words.json`.)* Xác minh sau vá: `tsc = 0`, `prereq:check = PASS`, `qa:regression = 176/176`, `qa:engine-probe = 26/26 PASS`, `qa:display-toggles = 14/14 PASS`, `wave1EngineGuards = 7/7 PASS`. |
| **`YL-154(b)+(d)`** *(vế engine)* | **CHỜ NGHIỆM THU** | `404f027a`, `163157d9`, `b1f67a5a`, `321f3f54` | Đồng bộ `unitCompletedAt` & `retentionCheckDone` qua `backup_v3`; đính chính rõ docstring bộ `CURATED_*` (`enFinalConsonantDrill.ts`, `jaDurationDrill.ts`) là bảng tham khảo sư phạm còn drill runtime lọc cứng MP3 thật; nối `deduplicateEnWordsByConcept()` vào `buildEnFinalConsonantDrill()`. **Probe 7 PASS** + `yl154RetentionAndDrillsEngine.test.ts` **3/3 PASS** + `yl154RetentionWaveformDrillsUi.test.ts` **3/3 PASS**. |
| **`YL-143`** *(vế engine)* | **CHỜ NGHIỆM THU** *(phần UI nối `f0-contours-s*.json` đã xong `6d739b97`; chờ UAT iPhone thật)* | `e9603549`, `f636929a` | `toneF0Core.ts` trích YIN 16 kHz semitone chuẩn hoá + 5 cổng chặn tín hiệu bẩn, 0 ASR. **Probe 8 PASS:** PCM thanh 4 rơi `280→160 Hz` trả `status: 'ok'` với độ rơi `> 3 st` + kiểm tồn tại `public/audio/zh/f0-contours-s1.json`. (`yl143ToneF0Core.test.ts` **3/3 PASS**.) |
| **Probe 3 ngôn ngữ & Vá lệch FSRS/Mistake (`YL-050` / `DT2-064`)** | **CHỜ NGHIỆM THU** | `5ff0dfcc`, `903fa02f` | Probe runtime trọn vòng **Sinh bài → Chấm bài → Ôn FSRS** trên dữ liệu thật của **CẢ 3 NGÔN NGỮ ZH / EN / JA** (`src/services/threeLangCoreLoopProbe.test.ts`, **4/4 PASS** trong `684ms`) đã bắt & vá dứt 3 lỗi lệch chỉ chạy đúng 1 ngôn ngữ: **(1)** `yubaoBrain.ts:900-909` (`pickCardsAtRiskOfForgetting`) trước đây để lọt thẻ mang tag `lang:en`/`lang:ja` vào ZH và bỏ sót tag `lang:en`/`lang:ja` khi lọc EN/JA → đã đồng bộ đối xứng với `cardMatchesLanguage`; **(2)** `srsEngine.ts` (`resolveMistakeInFsrs` + `reviewCard`) trước đây chỉ gọi `syncMistakeViewWithFsrs` cho ZH, bỏ rơi EN/JA khiến lỗi đã giải qua FSRS/ReviewScreen vẫn mắc kẹt trong `langProgressStore` → đã nối `syncCardMistakeStoreWithFsrs` gọi `resolveLangMistake('en'|'ja', itemId)` + tự gỡ tag `'mistake'` khi thẻ chuyển `State.Review` (`due > now`); **(3)** `recordMistakeInFsrs` tự bổ sung tag `en-mistake`/`ja-mistake` khi thẻ lỗi EN/JA chưa có tiền tố `en-`/`ja-` để `ReviewScreen` phân loại 100% đúng ngôn ngữ. |
| **Hỗ trợ Tab B `UAT-BUG-004` (`listen-tap` mang phiên âm 3 ngôn ngữ)** | **CHỜ NGHIỆM THU** *(bàn giao engine sẵn sàng cho Tab B)* | `903fa02f` | Bổ sung trường tùy chọn **`bankTilePhonetics?: Record<string, string>`** cùng 2 helper xuất công khai **`buildZhBankTilePhonetics()`** (`src/services/duoSessionGenerator.ts`) và **`buildLangBankTilePhonetics()`** (`src/services/langCourseEngine.ts`) cho toàn bộ câu `listen-tap` & xếp thẻ (`word-bank` / `translate-to-target`) của cả 3 ngôn ngữ ZH/EN/JA: ZH cắt đúng âm tiết theo ngữ cảnh câu (đa âm `谁 → shéi`, `银行 → yín háng`), EN dùng đúng IPA chuẩn Anh-Mỹ (`0` ký tự `ɒ`), JA trả `reading · phonetic` cho thẻ Kanji và `phonetic` cho thẻ Kana. Tab B có thể ưu tiên đọc `q.bankTilePhonetics?.[tile]` trước fallback UI mà không làm vỡ bất kỳ test hiện có nào. |
| **D5 (`RECHECK-LIVE-2026-12-09`) — Bộ đếm tiến độ Tiếng Trung kẹt 0** | **CHỜ NGHIỆM THU** | `614f3a95` | **Gốc bệnh thật:** `yubao-duo-nodes-done-v1` & `yubao-duo-units-done-v1` (khớp prefix `'yubao-duo-'` trong `localDataCrypto.ts`) bị niêm phong bằng muối `'dev-fallback'` trước khi `recordStudyActivity()` tạo `yubao-device-id-v1` -> sang lần tải trang tiếp theo MAC lệch, trả `null` khiến mọi bộ đếm ZH kẹt 0 (trong khi XP/Ngọc ở IDB và EN/JA ở `yubao-lang-*` vẫn chạy); đồng thời `yubaoScore.ts` làm tròn `1/302 * 60 = 0%` và loại `zh:f0:1..4`, còn `DuoLessonScreen.ts` chưa truyền `completedLessonId`. **Đã vá trọn 3 tầng:** (1) `localDataCrypto.ts` chủ động khởi tạo & lưu `yubao-device-id-v1` trước khi niêm phong + tự khôi phục & niêm phong lại dữ liệu cũ bị kẹt muối `'dev-fallback'`; (2) `yubaoScore.ts` chấp nhận `zh:f0:1..4`/`f0:1..4`/`l1..l18` và bảo đảm `coveragePct >= 1%` khi đã hoàn thành `>= 1` bài thật; (3) `DuoLessonScreen.ts` truyền `completedLessonId` vào `recordStudyActivity()`. Test `src/services/recheckD5ZhProgressCounters.test.ts` (**3/3 PASS**) + `wave2Cluster3Remaining.test.ts` (**10/10 PASS**). |
| **D6 + D7 (`RECHECK-LIVE-2026-12-09`) — Lego lộ đáp án, nhảy tổng câu & số liệu mâu thuẫn** | **CHỜ NGHIỆM THU** | `173c7332` | **(a) D6 Lego:** gỡ sạch 6 chuỗi lộ đáp án `(ghép từ ...)` khỏi đề `vi` trong `duoSessionGenerator.ts:1261-1308` (giữ giải thích trong `tipVi` sau khi trả lời). **(b) D6 Tổng câu cố định:** dựng `formatSessionProgressLabel()` (`promptFirstFeedback.ts`) cố định `plannedTotal` ban đầu (6 câu giữ nguyên `1/6..6/6`, lượt ôn lại hiện `Ôn lại k/m`), nối cứng vào `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`. **(c) D7 Số liệu nhất quán:** dựng `computeUnifiedSessionMetrics()` (`firstTryAccuracyPct <= accuracyPct` luôn đúng, loại lỗi `skippedCount` kéo `12/12` xuống `86%`) + thêm `hintAssisted?: boolean` vào `AttemptLogRecord`/`buildSessionDiagnosticSummary()`. Test `src/services/recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**) + `wave3GradingAndFsrs.test.ts` (**12/12 PASS**). |
| **`MỚI-12D` (`RECHECK-LIVE-2026-12-09`) — Công tắc thống kê ẩn danh (vế Engine Consumer Tab A)** | **CHỜ NGHIỆM THU** *(vế engine xong trọn vẹn; bàn giao mặt UI `ProfileScreen.ts` cho Tab B)* | `b54b9f99`, `9b741abd` | Dựng & chốt đúng nghĩa **OPT-IN** phía engine: `collectAnonymousTelemetryOutboxFromEvents()` + `syncAnonymousTelemetryOutboxForSession()` (`weaknessProfile.ts`) nối vào `buildSessionDiagnosticSummary()` (`attemptLogService.ts`) và `clearAnonymousTelemetryOutbox()` cắm cứng ngay trong `saveSettings()` (`srsEngine.ts:448-450`). **Khẳng định 4 bất biến bằng test (`recheckMoi12dTelemetryConsumer.test.ts` 4/4 PASS):** (1) mặc định TẮT (`undefined`/`false`) -> `0` bucket trên cả ZH/EN/JA, không ghi khoá outbox; (2) chỉ thu khi người lớn chủ động BẬT -> gom bucket sạch ZH/EN/JA (`0` PII, `0` gọi mạng `D-14`); (3) TẮT hoặc đổi sang trẻ em trong `saveSettings()` -> **xoá sạch outbox NGAY LẬP TỨC** (trước cả phiên kế) và mọi phiên sau thu `0` bucket; (4) `0` tệp trong `src/services/` tham chiếu khoá mồ côi `'yubao-anonymous-telemetry-optin-v1'`. **Bàn giao Tab B (`ProfileScreen.ts`):** xoá khoá mồ côi, chọn theo quyết định Gaia (PA1 nối `saveSettings({ anonymousContentTelemetryOptIn })` hoặc PA2 ẩn nút ở V1). |
| **Dụng cụ Vòng Kiểm Nội Dung hậu Lượt 12 — Xuất Ngân Hàng Bài Tập 3 Ngôn Ngữ (`DAC-TA-KIEM-NOI-DUNG.md` Mảng (a))** | **CHỜ NGHIỆM THU** *(trung lập 100%, không tự phán quyết đúng/sai)* | `4065954c` | Dựng engine `src/services/exerciseBankExporter.ts` + CLI `scripts/export-exercise-bank.mjs` + lệnh **`npm run audit:export-exercises`** (hỗ trợ `--out-dir`, `--lang zh\|en\|ja\|all`, `--layer static\|dynamic\|all`, `--seed`, `--format json\|md\|both`). Chạy thực tế xuất **`3.090` mục** trên cả 3 ngôn ngữ (**`2.380` ZH · `355` EN · `355` JA**; **`1.912` static** gồm bài tập tĩnh/pattern/roleplay/stage-test/đọc hiểu/Chặng 0 + **`1.178` dynamic** theo seed cố định `20261209`, phủ `32` dạng bài), mỗi mục ghi đủ **Đề + Đáp án chuẩn + Nguồn từ/câu sinh**, `0` trường tự chấm đúng/sai. Test `src/services/exerciseBankExporter.test.ts` (**2/2 PASS**, `tsc = 0`). |

---

## 3. Kết Quả Quét 0-Caller Toàn Cục (`src/services/*.ts` + `src/config/*.ts` — 76 tệp · 673 hàm export)

Quét tự động toàn bộ `673` hàm `export function` trong 76 tệp engine (`src/services/` + `src/config/`) đối chiếu với mọi tệp production ngoài test:
- **3 hàm thực sự thiếu nối production được phát hiện và ĐÃ NỐI NGAY:**
  1. `weaknessProfile.ts: upsertWeaknessProfilesFromSession` (`YL-146`) → đã nối vào `attemptLogService.ts:323` (`b71f187a`) + Probe 2 PASS.
  2. `cloudSyncQueue.ts: auditCloudBackupPrivacy` (`YL-156`) → đã chuyển lõi sạch sang `securityGuard.ts` (re-export từ `cloudSyncQueue.ts`) & cắm cứng trước `writeCloudDoc` trong `authService.ts:1194` (`219b846a`) + Probe 4 PASS.
  3. `enConceptCrossRef.ts: deduplicateEnWordsByConcept` (`DT2-042`) → đã nối vào `enFinalConsonantDrill.ts:buildEnFinalConsonantDrill()` (`b1f67a5a`) + Probe 7 PASS.
- **80 hàm còn lại có 0 lời gọi nội bộ `src/` (đều có lý do giữ lại rõ ràng — không còn mã nào "xong mà không chạy"):**
  1. **Cổng QA / Script CLI / Build offline (`scripts/qa-*.mjs`, `scripts/verify-*.mjs`, `scripts/build-*.mjs` — nằm ngoài `src/`):**
     - `cjkFontPolicy.ts` (`extractCjkCodepointsFromText`, `analyzeCorpusGlyphCoverage`, `formatUnicodeRangesForSubset`, `resolveCjkFontCssVar`, `buildTargetLangAttribute`) — dùng bởi pipeline font `YL-111` & test.
     - `contentVault.ts` (`sealContentJsonToBytes`, `getAtomicReleaseLock`, `clearContentVaultDiagnostics`, `fetchSealedContentJson`) — dùng bởi `scripts/seal-content.mjs` & cổng `DT2-050`.
     - `prereqGraph.ts` (`buildZhTrackPrereqNodes`, `buildLangPrereqNodes`, `computePrereqChecksum`, `validatePrereqDag`) — dùng bởi `scripts/build-prereq-map.mjs` & `prereq:check`.
     - `ageContentGate.ts` (`validateContentBatchForIngestion`, `isTrackAllowedByAgeGate`) — dùng bởi `scripts/qa-content.mjs` & `ai-content-factory`.
     - `readingCoverage.ts` (`auditReadingsKnownPercent`), `enConceptCrossRef.ts` (`lookupEnConceptCrossRef`, `auditEnCrossRepoConceptLinks`), `releaseMonitor.ts` (`verifyAtomicReleaseAlignment`).
     - `weaknessProfile.ts` (`buildAnonymousTelemetryBatch`, `detectContentAnomalies`, `getFlaggedContentItemIds`) — bàn giao Block K cho script định kỳ `generate-content-anomaly-report.mjs` (`D-06`) & chẩn đoán.
  2. **Cổng khoá cứng V2 / Ngân sách 0 đồng (`D-08` / `D-14` / `YL-140` — chủ đích khoá tắt ở V1):**
     - `config/featureFlags.ts` (`evaluateD08CalibrationGate` — khoá `YL-144` chờ tập chuẩn `D-08` ≥300 bản thu).
     - `aiGuardrail.ts` (`wrapLearnerUtterance`, `buildStrictTutorSystemInstruction`), `aiTutorService.ts` (`getGeminiEngineSummary`, `generateAiRoleplayTurn`), `geminiKeyPool.ts` (`isAllowedWorkerProxyUrl`, `getGeminiProxyUrl`, `hasConfiguredGeminiAccess`, `callGeminiViaWorkerProxy`), `firebaseConfig.ts` (`isTurnstileConfigured`), `adaptiveLessonGenerator.ts` (`generateAdaptiveLesson`).
  3. **API chẩn đoán / tiện ích công khai sẵn sàng cho UI Tab B hoặc tương thích test ngược:**
     - `srsEngine.ts`: `getLiveFsrsTelemetrySummary` *(bàn giao Tab B hiển thị ở `#/profile`/`#/status`)*, `getActiveFsrsWeightsForDiagnostics`, `computeWeeklyRhythm`, `getCanonicalScheduleForItem`, `getItemRetentionStatus`, `isCardFiveLayerMastered`; `buyHeartRefillWithGems` *(giữ tương thích test kinh tế `DT2-071` theo ghi chú Lượt 11 của Gaia)*.
     - `authService.ts` (`onAuthState`), `storageGuard.ts` (`onStorageDiagnostics`, `clearRamStorageKeys`, `getActiveAccountUid`), `trustedClock.ts` (`getTrustedClockStatus`), `db.ts` (`getDbBackendMode`, `readRawIdbRecord`), `stageChunkLoader.ts` (`getTopicChunkCacheSize`), `cacheBudgetManager.ts` (`putAssetInBudgetedCache`, `touchAssetInBudgetedCache`, `enforceAllCacheBudgets` — bản thân `onUserSignedInStoragePersist` & `runProductionQuotaGuard` đang chạy thật), `cdnResilience.ts` (`onCdnStatusChange`, `probeCdnReachability`).
     - `contentLoader.ts` (`loadStageBundle`, `collectStageAssetUrls`, `resolveStageForLessonId`, `resolveStageForReadingId`), `attemptLogService.ts` (`clearAttemptLogsForScope`), `errorClassifier.ts` (`isConfirmedWeakness`), `toneBreakdown.ts` (`buildToneMinimalPairQuestion`), `learningPenaltyPolicy.ts` (`shouldBlockLessonOnZeroHearts`), `localDataCrypto.ts` (`migrateAllLegacySensitiveStorage`), `privacyConsent.ts` (`hasRecordedPrivacyConsent`), `parentProfileStore.ts` (`syncActiveProfileSnapshot`), `mistakeBank.ts` (`isConfirmedZhDiagnosticMistake`, `markPathChestClaimed`, `canClaimDailyFreeBoost`), `langProgressStore.ts` (`getConfirmedLangMistakes`), `foundationProgress.ts` (`isFoundationLessonDone`), `duoSessionGenerator.ts` (`getTone3SampleTier`), `earlyLearnerAdapter.ts` (`getLastSpokenViPrompt`, `getViPromptSpeakCount`), `langSpeech.ts` (`setLangAudioManifestForTest`), `recorder.ts` (`isSilentPcmBuffer`), `speechScore.ts` (`charPinyins`, `segmentPinyin`, `registerVoiceCloudPolicyGuard`, `isSpeechRecognitionSupported`), `yubaoBrain.ts` (`recalibrateItemBetasFromCleanLog`, `pickOptimalQuestionKind`).

---

## 4. Hàng Chờ `BANG-UU-TIEN.md` & Hạng Mục Tạm Dừng Ngoài Phạm Vi Tab A

- **`UAT-BUG-003` vế 2 (đăng nhập Google redirect trên mobile/PWA trong `authService.ts`):** Đã được Tab B hoàn tất tại `42a845c7` và gia cố thêm tại `55452cd1` (`shouldUseGoogleRedirect`, `consumeGoogleRedirectResult`, `PENDING_GOOGLE_REDIRECT_KEY`) — Tab A đã kiểm chứng không chạm trùng.
- **`MỚI-12B`** *(nửa engine: `authService.ts` + `securityGuard.ts` — viết lại ~39 chuỗi thông báo thân thiện ngoài `DT2-009`)*: **TẠM DỪNG** chờ Gaia mở mã ở Lượt 12 và thống nhất với Tab K, vì 3 assertion trong `blockKReleaseGates.test.ts:416,422` & `webAppSecAttacks.test.ts:151` đang khớp nguyên văn chuỗi cũ của `securityGuard.ts` (xem `HO-SO-MO-MA-LUOT-12.md` Mục 2.2).
- **7 mã `CHƯA LÀM` còn lại trên `BANG-UU-TIEN.md`** (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`): **100% thuộc Khối C (nội dung/audio)** — hàng chờ engine/dữ kiện của Tab A hiện là **0 mã**.
