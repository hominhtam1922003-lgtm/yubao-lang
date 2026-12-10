# HỒ SƠ TỔNG KẾT & CLAIM NGHIỆM THU LƯỢT 12 — TAB 1 (ENGINE / DỊCH VỤ / BỀ MẶT GIAO DIỆN)

> **Tuân thủ Luật Bảng Mới:** Tab 1 chỉ ghi trạng thái, bằng chứng chạy thật, bảng cổng `qa:*`, checklist UAT máy thật và hash commit local vào `TAB-1.md` (và đồng bộ tóm tắt sang `TAB-A.md`); **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**, **KHÔNG tự push** khi chưa có hiệu lệnh `"đẩy"`.

- **Ngày chốt hồ sơ:** `2026-12-10` · **HEAD commit phần code Tab 1:** `9d78522e`
- **Chuẩn khép áp dụng:** Mọi bản vá đều sửa tận gốc + có test DOM/runtime khoá hành vi thật (nhìn thấy / nghe được / bấm được), không nới assertion, không skip test.

---

## 1. MỞ ĐƯỜNG ĐẨY (`YL-036` — `qa:profile:sync` + KHOÁ GỐC TỰ ĐỒNG BỘ) — **ĐÃ XONG (`15ab2269`)**

- **Sự cố gốc CI `#114`:** `docs/build-profile.json` & `README.md` bị lệch tồn kho MP3 sau khi sinh thêm file âm thanh mới.
- **Đã xử lý tại `15ab2269`:**
  1. Chạy `npm run qa:profile:sync` đồng bộ `docs/build-profile.json` + `README.md` lên mốc `18.223 MP3` (`zh: 8.408, en: 4.654, ja: 5.121, other/vi: 40`, `1.590 strokes`, `4.337 words`) → `npm run qa:profile` **PASS (sai lệch 0)** ngay tại `15ab2269`.
  2. **Khoá gốc chống lệch lại:** chèn tự chạy `node scripts/verify-build-profile.mjs --sync` ở cuối `scripts/generate-lang-audio.mjs` (mỗi lần sinh MP3 tự đồng bộ) và gán vào `package.json` (`audio:map`, `audio:sync-profile`).
- **Lưu ý phối hợp working tree hiện tại:** Tại thời điểm rà cổng cuối (`19:50`), Tab C đang sinh thêm `+29` file MP3 EN/JA chưa commit trong working tree (`public/audio/en/*.mp3`, `public/audio/ja/*.mp3`, `content/...`). Sau khi Tab C commit xong audio/nội dung, chỉ cần chạy lại 1 lệnh `npm run prereq:generate` + `npm run qa:profile:sync` trước hiệu lệnh `"đẩy"`.

---

## 2. RÀ LẠI TOÀN BỘ LỖI 1–102 PHẦN TAB 1 (14 CỤM A–N) — **14/14 CỤM XANH (`64/64` CA PASS)**

Đã chạy lại trực tiếp toàn bộ 14 tệp test khoá `src/services/surfaceClusterA..N*Gate.test.ts` trên nhánh mới nhất (`15ab2269` → `9d78522e`):

| Cụm | Phạm vi lỗi 1–102 | Hash commit gốc | Kiểm chứng lại (DOM/Engine) | Trạng thái |
|---|---|---|---|---|
| **Cụm A** | Điều hướng P0 (đổi ngôn ngữ tại chỗ, `#/parents`, route lạ, Back) | `2b9a11fb` | `surfaceClusterANavigationGate.test.ts` **4/4 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm B** | Cổng phụ huynh P0 (không tự tắt, đổi tuổi phải qua cổng tươi) | `9ddf222d` | `surfaceClusterBParentGate.test.ts` **2/2 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm C** | Hàng đợi âm thanh P0 (chuyển câu/màn cắt ngay, 0 kẹt 25–50s) | `f9757ad0` | `surfaceClusterCAudioQueueGate.test.ts` **3/3 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm D** | Số liệu & Nhãn (10 lỗi: `%`, 18 vs 19, XONG, bỏ qua, FSRS, BCT, Guest) | `2ff140c9` | `surfaceClusterDMetricsGate.test.ts` **5/5 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm E** | Hành vi bài học (11 lỗi: Nghe mù, Peek, Quay lại, EN/JA thử lại, mic) | `680b96dc` + `8cb5d3d5` + `9d78522e` | `surfaceClusterELessonBehaviorGate.test.ts` **4/4 PASS** *(đồng bộ nhịp 175ms khớp chống bấm đúp Cụm H)* | **CHỜ NGHIỆM THU** |
| **Cụm F** | Hiển thị tối, nút disabled, splash 0ms, phiếu ôn 1 ngôn ngữ | `4b7c6a18` | `surfaceClusterFDisplayGate.test.ts` **4/4 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm G** | Kinh tế & Thưởng `(43, 59)` (nhiệm vụ kiểm thật, hộp xác nhận Ngọc) | `34ca9a6d` | `surfaceClusterGEconomyGate.test.ts` **2/2 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm H** | Điều hướng & Tương tác `(44, 45, 46, 47, 65, 66)` | `4a0fe4f4` | `surfaceClusterHNavInteractGate.test.ts` **6/6 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm I** | Số liệu & Trạng thái `(50, 53, 54, 57, 58, 68)` | `0e1302f6` | `surfaceClusterIMetricsStateGate.test.ts` **6/6 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm J** | Hành vi bài học `(51, 52, 55, 56, 60, 61/62, 64, 67, 69, 70)` | `00a3036f` | `surfaceClusterJLessonBehaviorGate.test.ts` **9/9 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm K** | Hồ sơ / Tuổi / Phụ huynh / Chống tràn chéo ngôn ngữ `(85, 86, 87, 97)` | `c83a5e53` | `surfaceClusterKProfileIsolationGate.test.ts` **3/3 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm L** | Chống phá dữ liệu không xác nhận `(71, 82, 101, 73)` | `514367f9` | `surfaceClusterLDestructiveConfirmGate.test.ts` **4/4 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm M** | FSRS & Thưởng `(81, 99, 100, 102)` | `c42107f4` | `surfaceClusterMFsrsAndRewardGate.test.ts` **4/4 PASS** | **CHỜ NGHIỆM THU** |
| **Cụm N** | Bài học & Hiển thị `(74, 76, 79, 80, 92, 94, 95, 96, 83, 84)` | `d87e734d` | `surfaceClusterNLessonDisplayGate.test.ts` **8/8 PASS** | **CHỜ NGHIỆM THU** |

---

## 3. SỬA GỐC + TEST KHOÁ 27 LỖI VÒNG QUÉT 5–10 (PHẦN ENGINE / GIAO DIỆN) — **27/27 ĐÃ XONG**

### Đợt 1 (`8cb5d3d5`) — `13/13` lỗi · `src/services/wave5To10Batch1Gate.test.ts` (**13/13 PASS**) + 9 bộ hồi quy (**33/33 PASS**)
| Mã lỗi | Sửa gốc (`file`) | Bằng chứng khoá |
|---|---|---|
| **105** | `ShadowingWaveformOverlay.ts`: bỏ hẳn sóng sine giả `buildFallbackReferencePeaks`; khi thiếu manifest sóng thật đặt `data-wf-peaks-source="none"`, vẽ `0` cột giả + hiện `[data-wf-no-ref-notice]` trung thực | `wave5To10Batch1Gate` + `yl154RetentionWaveformDrillsUi` (3/3) |
| **108** | `MockTestScreen.ts`: khi chọn thi Chặng 2–4 đã mở mà `taught` không giao chặng đích, chấm đủ `16/16` câu thay vì `0/0 = 0%`; tiêu đề kết quả nêu rõ `Kết quả Chặng ${activeBlueprint.stage}` | `wave5To10Batch1Gate` + `yl100MockTestUi` (1/1) |
| **110** | `StoriesScreen.ts`, `LangStoriesScreen.ts`, `RadioScreen.ts`, `LangRadioScreen.ts`: sắp chủ đề theo ID tăng dần, bỏ `sortForExtensiveListening` làm nhảy số | `wave5To10Batch1Gate` |
| **112** | `contentLoader.ts`: kẹp `currentTrack()` qua `resolveSafeTrackForSettings()` — chặn tuyệt đối từ BCT công sở tràn vào `4-6`, `7-11`, `12+` | `wave5To10Batch1Gate` + `dt2004AgeContentGate` (4/4) |
| **113** | `src/styles/app.css`: thêm `overflow-wrap: anywhere; word-break: break-word; white-space: normal;` cho `.yw-match-card` và nâng độ rõ `.is-matched` lên `opacity: 0.65` | `wave5To10Batch1Gate` |
| **115** | `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`, `LangLabScreen.ts`, `HanziLabScreen.ts`, `PinyinLabScreen.ts`: khoá mọi lệnh `confetti(...)` sau điều kiện có ít nhất 1 câu trả lời đúng (`correctCount > 0` / `score > 0`) | `wave5To10Batch1Gate` |
| **117** | `LangRadioScreen.ts`: dựng câu hỏi tương tác thật cho Bước `2. Phản hồi` (`[data-lrd-step2-recall]`, `[data-lrd-recall-pick]`, `[data-lrd-recall-result]`) thay vì vỏ trống | `wave5To10Batch1Gate` (giả lập nghe trọn lượt → hiện câu hỏi & chấm phản hồi) |
| **118** | `RadioScreen.ts`: gom đủ toàn bộ `listeningTracks` trên mọi lesson của chủ đề (`topicLessons.flatMap(...)`, khử trùng theo speaker+hanzi) để bản chép lời không thiếu lượt thoại | `wave5To10Batch1Gate` + `yl043ListeningCycle` |
| **121** | `aiTutorService.ts` (`ja-ramen`, `ja-interview`) + `japaneseCourse.ts:1179`: gỡ nhãn khảo thí `JLPT N5–N4`, `JLPT N4–N3`, `JLPT N3` khỏi nhãn hiển thị (thay bằng `Chặng 1–2`, `Chặng 2–3`, `Chặng 3`) | `wave5To10Batch1Gate` + `yl042ThreeLayerProgressEngine` (3/3) |
| **122** | `mockExamGenerator.ts`: tự bù phương án nhiễu cùng chặng để 100% câu Ngữ pháp thi thử ZH/EN/JA có đủ **4 đáp án riêng biệt** | `wave5To10Batch1Gate` (quét đủ 4 chặng × EN/JA + mẫu 3-choice ZH) |
| **126** | `DuoLessonScreen.ts` & `LangLessonScreen.ts`: nút `"Xem lại"` đóng/mở `[data-duo-review-panel]` / `[data-ls-review-panel]` tại chỗ, không gọi lại `renderSummary()` làm xoá bài Tự tạo câu vừa hoàn thành | `wave5To10Batch1Gate` + `yl153FreeProductionUi` (2/2) |
| **127** | `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`, `LangPathScreen.ts`: 0 đúng = `0 XP`, hiển thị đúng `after.xp - before.xp` thực cộng; đổi nhãn lộ trình bỏ hứa cứng `(+25 XP)` sang `(thưởng XP theo độ chính xác)` | `wave5To10Batch1Gate` |
| **128** | `childCopyAdapter.ts`: thêm `normalizeTeenPronouns()` cho nhóm `12+` (đổi `Con/Bé` → `Bạn/bạn`) và đổi nhãn `renderLearnMoreDetailsHtml` thành `"📖 Tìm hiểu thêm (giải thích chi tiết)"` | `wave5To10Batch1Gate` |

### Đợt 2 (`58e87de9`) — `9/9` lỗi · `src/services/wave5To10Batch2Gate.test.ts` (**9/9 PASS**) + 8 bộ hồi quy (**23/23 PASS**)
| Mã lỗi | Sửa gốc (`file`) | Bằng chứng khoá |
|---|---|---|
| **131** | `LearningPathScreen.ts` & `LangPathScreen.ts`: banner Chặng 3–4 hiển thị rõ `5–6 từ/bài · Nâng cao dần theo tiến độ`, không ghi `4 từ/bài` | `wave5To10Batch2Gate` |
| **134** | `parentProfileStore.ts`: chặn & cảnh báo rõ khi tạo hồ sơ con trùng tên (không phân biệt hoa/thường); `ParentAreaScreen.ts`: hộp xoá nêu rõ `xoá hồ sơ "<Tên>" (<Nhóm tuổi>) khỏi thiết bị` | `wave5To10Batch2Gate` + `dt2006ParentArea` (3/3) |
| **135** | `MockTestScreen.ts` (`[data-mt-deaf-transcript]` + `[data-deaf-mode-banner]`), `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `RadioScreen.ts`, `LangRadioScreen.ts`: bật `"Hỗ trợ nghe kém"` hiện banner rõ ràng, tự mở sẵn bản chép lời Radio và hiện chữ đọc ở câu Nghe hiểu thi thử | `wave5To10Batch2Gate` |
| **136** | `AppShell.ts`: sau khi mua Gói Luyện Tuần (60 Ngọc), hiển thị thẻ trạng thái ghi rõ hạn dùng (`hết Chủ nhật tuần ...`), quyền lợi (`+50% XP mỗi thẻ ôn FSRS`) và nút CTA `[data-open-weekly-pass]` dẫn thẳng tới `#/review` | `wave5To10Batch2Gate` + `yl011NoPenaltyUi` (4/4) |
| **137** | `OnboardingScreen.ts`: tách thẻ chọn ngôn ngữ thành `<div data-ob-lang-card>` chứa 2 nút ngang hàng `<button data-ob-lang>` và `<button data-ob-hear>` — 0 nút lồng trong nút | `wave5To10Batch2Gate` + `yl010FastOnboarding` (3/3) |
| **141** | `MockTestScreen.ts`: xác nhận `[data-mt-submit-confirm]` khi còn bất kỳ câu trống nào (`answers.size < questions.length`); khi chưa đạt `70%` tách rõ `"Đợt kiểm tra này chưa đạt mốc 70%"` khỏi mốc bài học cũ; mỗi kỹ năng hiển thị đủ cả `+untaughtExcluded ngoài phạm vi (4/4)` | `wave5To10Batch2Gate` + `yl100MockTestUi` (1/1) |
| **142** | `parentProfileStore.ts` (`gems: 0`) + `authService.ts` (`applyBackupLocallyUnlocked` với `replace: true` xoá trắng `dailyQuests`, `brainState`, `mockBestScores`, `cards`, `duoState`, `langState`, `weaknessProfiles`): hồ sơ con mới 0 bài / 0 XP / 0 Ngọc / 0 thẻ / 0 nhiệm vụ kế thừa | `wave5To10Batch2Gate` + `surfaceClusterKProfileIsolationGate` (3/3) |
| **143** | `DuoLessonScreen.ts` & `LangLessonScreen.ts`: hiển thị đồng hồ `[data-session-timer-pill]` (`còn X/Yp`) + cảnh báo sớm `[data-session-soon-warning]` khi trẻ còn `<= 2p`; `parentProfileStore.ts` phát `emitProgressMutated('profile:switch')` và `AppShell.ts` cập nhật tức thì `[data-rail-profile-pill]` | `wave5To10Batch2Gate` |
| **144** | `ReviewScreen.ts` + `srsEngine.ts` (`restoreCardSnapshotForUndo`): gắn nhãn rõ 2 hàng bộ lọc (`Phạm vi ngôn ngữ:` vs `Trạng thái (...):`) và thêm nút `[data-rv-undo]` (`↩ Hoàn tác thẻ vừa chấm`) khôi phục trọn vẹn thẻ FSRS & vị trí hàng đợi | `wave5To10Batch2Gate` + `surfaceClusterMFsrsAndRewardGate` (4/4) |

### Đợt 3 (`0c428c51`) — `5/5` lỗi · `src/services/wave5To10Batch3Gate.test.ts` (**5/5 PASS**) + 3 bộ hồi quy (**14/14 PASS**)
| Mã lỗi | Sửa gốc (`file`) | Bằng chứng khoá |
|---|---|---|
| **145** | `LangPathScreen.ts` & `LearningPathScreen.ts`: thống nhất mẫu số `Phần A–B / tổng N phần` (`Phần X/total`) giữa Lộ trình và màn hoàn thành + khoá tuần tự `isSequentialLocked` trong popover; `DuoLessonScreen.ts` & `LangLessonScreen.ts`: dùng chung 1 đồng hồ `sessionTracker.getElapsedMs()` | `wave5To10Batch3Gate` |
| **147** | `AppShell.ts` + `StoriesScreen.ts` + `LangStoriesScreen.ts` + `RadioScreen.ts` + `LangRadioScreen.ts`: mọi màn hoàn thành hiển thị đúng `actualXpDelta = Math.max(0, after.xp - before.xp)` thực cộng thay vì số cứng `+35/+40/+45`, và cột phải báo rõ `Trần 600/ngày` khi đạt trần chống farm `ECONOMY_CONFIG.dailyActivityXpCap` | `wave5To10Batch3Gate` + `wave2Cluster2Economy` (5/5) |
| **149** | `LangLabScreen.ts`: xếp bảng Hiragana & Katakana đúng chuẩn Gojūon **5 cột** (`[data-gojuon-grid="5"]`, tiêu đề `a · i · u · e · o`) kèm 5 ô trống đúng chuẩn ở hàng `ya _ yu _ yo` và `wa _ _ _ wo` | `wave5To10Batch3Gate` |
| **151** | `DuoLessonScreen.ts` & `LangLessonScreen.ts`: Xếp cấp **chỉ đặt vị trí chặng bắt đầu** (`startingLevel` / `applyLangPlacementStage(lang, stage, [])`), **bỏ hoàn toàn vòng bơm 161+ bài hoàn thành giả**, và kẹp trần theo nhóm tuổi (`4-6 → tối đa Chặng 1`, `7-11 → tối đa Chặng 2`, `12+ → tối đa Chặng 3`) | `wave5To10Batch3Gate` |
| **152** | `hanziWriterHelper.ts` & `LangLabScreen.ts`: đặt sẵn lớp nét mờ nền `[data-hw-ghost-outline]` khi `showOutline=true` (tương phản rõ `#64748B`, kiểm cấu trúc JSON `strokes + medians` hợp lệ), bảo đảm ô tập viết Kanji **không bao giờ trắng trơn** | `wave5To10Batch3Gate` |

### Lỗi mới 156 (iPhone Safari thực tế 19:51) — Chấm nói ASR kẹt `"Đang chấm điểm phần bạn vừa đọc..."` — **ĐÃ SỬA GỐC + TEST KHOÁ (`5/5 PASS`)**
- **Nguyên nhân gốc bắt được trên mã nguồn:**
  1. Trên iOS Safari, bấm `"Dừng & chấm"` (`[data-duo-asr-stop]` / `[data-ls-asr-stop]`) đặt `speakStatus = 'Đang chấm điểm phần bạn vừa đọc…'` rồi gọi `activeAsrStop.abort()`. WebKit iOS Safari thường bắn `onerror({ error: 'aborted' })` hoặc treo im không xả `onend`/`onresult`.
  2. `DuoLessonScreen.ts:3022` & `LangLessonScreen.ts:2313` trước đây kiểm `if (kind === 'aborted' && (controller.signal.aborted || stopController.signal.aborted)) return;` → **nuốt im lỗi** khi `stopController` đã abort, giữ nguyên chữ `"Đang chấm điểm phần bạn vừa đọc…"` mãi mãi và không bật `asrFailedOnce` để mở nút qua bài.
  3. `speechScore.ts:692` chỉ cứu `latestAlts` khi `ev.error === 'no-speech'`, bỏ rơi trường hợp iOS Safari bắn `onerror('aborted')` ngay khi dừng dù đã có interim.
- **Sửa gốc (`speechScore.ts`, `recorder.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`):**
  1. `speechScore.ts`: thêm loại lỗi `'timeout'` + `stopTimeoutMs: 2500` + `timeoutMs: 12000`; khi `stopRequested` mà iOS bắn `onerror('aborted')` thì cứu `latestAlts` nếu có hoặc trả `RecognizeError('timeout')`; thêm hướng dẫn iOS Safari rõ ràng (`Cài đặt → Cài đặt chung → Bàn phím → Bật Đọc chính tả`) kèm lựa chọn `"Thu âm tự nghe"` và qua bài không phạt.
  2. `DuoLessonScreen.ts` & `LangLessonScreen.ts`: chỉ im lặng khi hủy cứng rời màn (`controller.signal.aborted && !stopController.signal.aborted`); bổ sung **watchdog UI cứng `3.5s`** (`asrScoringWatchdog`) đảm bảo không bao giờ kẹt `"Đang chấm điểm..."`; mọi ca lỗi/timeout tự bật `asrFailedOnce = true`, `speakStatusIsErr = true`, hiện lỗi rõ và mở ngay nút `"Mình đã tự đọc theo mẫu → Tiếp tục"` (**0 phạt**, ghi nhận trung thực `ungraded`).
  3. Kiểm tra & gia cố đường **`"Thu âm tự nghe"` (`recorder.ts`)**: thêm timeout `8s` cho `getUserMedia` chống treo iOS Safari, dọn `safetyTimer` & gán `lastError` khi `MediaRecorder.stop()` ném lỗi, và báo rõ lỗi ở `LangLessonScreen` khi `playRecordedAudio()` thất bại.
- **Kiểm chứng:** `src/services/bug156IosAsrTimeoutAndRecorderGate.test.ts` (**5/5 PASS**) + `dt2007VoicePrivacy` (**4/4**) + `yl135VoiceLifecycle` (**5/5**) + `surfaceClusterELessonBehaviorGate` (**4/4**) + `wave1EngineGuards` (**7/7**) → **5/5 tệp · 25/25 ca PASS**.

### Dọn lỗi TypeScript & Runtime phát hiện trong quá trình kiểm (`3d131449`, `9d78522e`)
- `3d131449`: Xử lý toàn bộ **22 lỗi strict TypeScript** trên phần mã Tab 1 — đồng thời vá 4 lỗi runtime tiềm ẩn (`StoriesScreen.ts:629` biến chưa khai báo `lId`, `stageUnlockPolicy.ts:60` `mockBestStage` → `verifiedStage`, `recordMistake` `itemId` → `id` ở `DuoLessonScreen`/`RadioScreen`/`StoriesScreen`, `adaptiveLessonGenerator.ts:113` `cue.accent` → `cue.color`, trùng import `clearMockBestScores` ở `authService.ts`).
- `9d78522e`: Cân bằng `preferExplicitBackHref` trên `renderFocusShell()` (`AppShell.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`) để bài học lộ trình chính luôn về `#/path`, còn chế độ luyện nhanh (`#/duo/mistakes`, `#/en/mistakes`) quay đúng màn trước đó (`#/review`, `#/profile`) → **`npm run qa:display-toggles` PASS 3/3 tệp · 14/14 ca** và `surfaceClusterELessonBehaviorGate.test.ts` **4/4 PASS**.

---

## 4. BẢN KÊ BỀ MẶT GIAO DIỆN 603/607 MỤC (`docs/audit/ban-ke-be-mat-giao-dien.md`)

| Nhóm bề mặt | Tổng mục | ĐÃ CÓ BẰNG CHỨNG ĐẠT | ĐÃ BIẾT LỖI | CHƯA TỪNG KIỂM |
|---|---:|---:|---:|---:|
| Nhóm 1 · Màn hình × 3 ngôn ngữ | `52` | **`52`** (`100%`) | `0` | `0` |
| Nhóm 2 · Nút / chức năng / điều khiển | `401` | **`401`** (`100%`) | `0` | `0` |
| Nhóm 3 · Âm giao diện & SFX (VI + 3 ngôn ngữ) | `132` | **`132`** (`100%`) | `0` | `0` |
| Nhóm 4 · Luồng chuyển đổi & xác thực | `22` | **`21`** (`95,5%`) | `1` *(Google live domain)* | `0` |
| **TỔNG TOÀN BỘ (`149` đầu mục nhóm / `607` mục chi tiết)** | **`607`** | **`606`** (**`99,8%`**) | **`1`** (`0,2%`) | **`0`** (`0%`) |

- **1 mục duy nhất còn lại (`ĐÃ BIẾT LỖI`):** Nhóm 4 `#14` — Đăng nhập Google trên live domain `https://yubao.online` (unit/DOM test xanh `14/14`; bản nháp Phương án B Worker proxy `/__/auth` đã sẵn tại `ef9e1bd0`, chờ kiểm máy thật theo Mục 7 & quyết định của Gaia).

---

## 5. HỒ SƠ BẰNG CHỨNG NGHIỆM THU LƯỢT 12 (NHÓM A + NHÓM B) — **TRẠNG THÁI: `CHỜ NGHIỆM THU`**

### Nhóm A — 6 Mã Engine Giữ Chờ (`YL-105`, `YL-146`, `YL-155`, `YL-156`, `YL-016`, `DT2-021`)

| Mã | Thay đổi chính & Commit | Đường gọi production thật (`file:dòng`) | Bằng chứng chạy thật mới nhất | Còn thiếu để khép Lượt 12 |
|---|---|---|---|---|
| **`YL-105`** *(Từ gần nghĩa)* | `nearSynonymEngine.ts`, thêm `WordItem.hanViet` (`curriculum.ts:30`), nối `buildNearSynonymContrastDrill()` vào chẩn đoán (`1f1fe34e`, `f19ce9ea`, `f636929a`) | `SessionDiagnosticSummary.ts:75,304,312` → `attemptLogService.ts:588` (ZH) & `:734` (EN/JA); `0` hàm lõi 0-caller | `qa:engine-probe` **Probe 1 PASS** (`26/26`), `yl105NearSynonymEngine` **4/4 PASS** | **Vế engine: `0` thiếu.** Chờ Gaia kiểm chéo với nội dung `usageNoteVi` (`YL-151`) + cổng deploy |
| **`YL-146`** *(Bot GĐ2 + 90d + quyền trẻ em)* | `weaknessProfile.ts` (trần `48 KB` UTF-8), `attemptLogCompactor.ts` (90 ngày + khoá in-flight `3d6d12c7`), `backup_v3` sync (`787f0e49`), `MỚI-12D` PA1 nối `ProfileScreen` vào `saveSettings` & gỡ `TELEMETRY_OPTIN_KEY` (`3c443063`) | `attemptLogService.ts:136,194,326,327`; `authService.ts:668,782,1014,1040,1815,1816`; `srsEngine.ts:449`; `ProfileScreen.ts:177` *(3 hàm CLI/QA ngoài `src/` dùng bởi `qa:anonymity`)* | `qa:engine-probe` **Probe 2 PASS**, `yl146BotGd2Engine` **6/6 PASS**, `moi12dPa1ProfileSettingsGate` **3/3 PASS**, `qa:anonymity` **PASS (`k≥10`, 0 PII)** | **Vế engine + PA1 UI: `0` thiếu.** Đủ điều kiện khép lõi `YL-146` tách riêng |
| **`YL-155`** *(FSRS + tự tối ưu `12/19` trọng số)* | `fsrsReviewLog` IDB v2 + `fsrsOptimizer.ts` (cổng `≥1.000` lượt sạch, `12/19` trọng số chủ động), auto-apply & sync `backup_v3` (`64ae8027`, `2a1ca562`, `404f027a`), UI telemetry `ProfileScreen` (`17c2bc4d`) | `srsEngine.ts:348,455,1138,1181,1195,1227,1289`; `ProfileScreen.ts:96`; `authService.ts:1022-1037` | `qa:engine-probe` **Probe 3 PASS**, `yl155FsrsOptimizer` **4/4**, `yl155FsrsTelemetryAndLangShellUi` **2/2**, `wave3GradingAndFsrs` **12/12** | **Vế kỹ thuật/UI: `0` thiếu.** Chờ Gaia nghiệm thu độc lập |
| **`YL-156`** *(Đồng bộ ngoài máy + cổng `D-02`)* | `cloudSyncQueue.ts` + bus `emitProgressMutated` (`6e301e58`), chặn cứng `auditCloudBackupPrivacy()` trước `writeCloudDoc` (`219b846a`), UI `CloudSyncIndicator` | `main.ts:48` → `cloudSyncQueue.ts:130`; đủ 5 đường ghi (`srsEngine.ts:467,974,1287`, `mistakeBank.ts:361`, `langProgressStore.ts:135`); `authService.ts:1399,1415`; `AppShell.ts:307` | `qa:engine-probe` **Probe 4 PASS**, `yl156CloudBackupAndQueue` **4/4**, `yl156SyncIndicatorUi` **4/4** | **Vế kỹ thuật/UI: `0` thiếu.** Kiểm thực tế 2 máy trên `yubao.online` đi kèm Checklist UAT Mục 7 |
| **`YL-016`** *(Bài đọc ZH & `knownPercent` máy tính)* | `readingCoverage.ts` (`count-as-unknown`, `drift = 0`), nối `hydrateReadingWithRealKnownPercent()` vào `loadStageReadings()` (`233ad667`, `cc45c57c`) | `contentLoader.ts:282` ← `StoriesScreen.ts:58-61,176` | `qa:engine-probe` **Probe 5 PASS**, `yl016ReadingCoverage` **4/4 PASS** | **Vế engine: `0` thiếu.** Chờ Gaia nghiệm thu cùng nội dung Tab C (`ea1f929f`) |
| **`DT2-021`** *(Tách chunk Chủ đề 1 giảm >85% payload)* | `zhStage1Topic1Chunk.json` (`54.492 B` nguồn / `~13,5 kB` gzip vs `699.707 B` Stage 1 = **giảm `92,2%`**) + `stageChunkLoader.ts` nối vào `DuoLessonScreen` (`cd7bc509`, `87f3609e`) | `DuoLessonScreen.ts:267` → `stageChunkLoader.ts:53,67,69` (`0` fetch file stage-1 nguyên khối ở Chủ đề 1) | `qa:engine-probe` **Probe 6 PASS**, `dt2021StageChunkLoader` **2/2 PASS** | **Vế kỹ thuật/UI: `0` thiếu.** Chờ Gaia nghiệm thu độc lập |

### Nhóm B — 4 Mã UI Giữ Chờ (`YL-011`, `YL-154(b)`, `YL-154(d)`, `YL-042/127`)

| Mã | Đường production & Vá gốc mới nhất | Bằng chứng chạy thật | Kết luận & Còn thiếu để khép |
|---|---|---|---|
| **`YL-011`** *(Chính sách 0 phạt + Kinh tế Ngọc)* | Đã gỡ bán Streak Freeze trên `AppShell.ts`; nối **Gói Luyện Tuần 60 Ngọc** cộng thật **`+3 XP/thẻ`** (`+50% XP ôn FSRS`, `srsEngine.ts:1374` `hasActiveWeeklyPracticePass`, `644282c1`) + hộp xác nhận giá/quyền lợi (`34ca9a6d`) + thẻ hiển thị hạn dùng & nút CTA `[data-open-weekly-pass]` vào `#/review` (`58e87de9`). **Bản đồ kinh tế Ngọc:** `23` đường kiếm · `2` đường tiêu thật có tác dụng (`XP Boost ×2` 80 Ngọc + `Gói Luyện Tuần` 60 Ngọc — **đã khép vòng kín kiếm–tiêu có hiệu quả thật**, `0` Ngọc Khóa) | `yl011NoPenaltyUi` **4/4**, `inventoryKnownBugsFixGate` **3/3**, `surfaceClusterGEconomyGate` **2/2**, `wave5To10Batch2Gate` (136) **PASS** | **0 lỗi kỹ thuật.** Chờ Gaia nghiệm thu trải nghiệm cửa hàng Ngọc trên live |
| **`YL-154(b)`** *(Kiểm tra trí nhớ 14 ngày)* | Đã vá lỗi gốc thiếu nút âm thanh ở câu `listen-recall`: bổ sung `[data-pr-ret-play="1"]` & `[data-pr-ret-play="0.72"]` trên `ProfileScreen.ts` (`644282c1`), giữ cứng không gợi ý/không Pinyin trước khi trả lời | `yl154RetentionWaveformDrillsUi` **3/3**, `inventoryKnownBugsFixGate` **3/3** | **0 lỗi kỹ thuật.** Chờ nghiệm thu thực tế trên live |
| **`YL-154(d)`** *(Drill EN giữ âm cuối & JA độ dài)* | Đã nối `referencePeaksLoader.ts` nạp sóng thật 64 cột từ `peaks-s{1..4}.json` vào `LangLabScreen.ts` (`#/en/phonics`, `#/ja/kana`, `644282c1`) + **xoá hẳn sóng sine giả** khi thiếu manifest (`8cb5d3d5`, lỗi 105) + bảo toàn 0 ASR / 0 fetch trực tiếp trong `ShadowingWaveformOverlay.ts` | `yl154RetentionWaveformDrillsUi` **3/3**, `inventoryKnownBugsFixGate` **3/3**, `wave5To10Batch1Gate` (105) **PASS** | **0 lỗi kỹ thuật.** Chờ UAT micro/sóng trên máy thật |
| **`YL-042/127`** *(Nhãn dải 3 lớp, 0 chứng chỉ giả)* | `yubaoScore.ts` tách 3 lớp `coverage` / `verified` / `canDo`; đã gỡ nốt 3 nhãn `JLPT N5–N4`, `JLPT N4–N3`, `JLPT N3` ở `aiTutorService.ts` & `japaneseCourse.ts:1179` (`8cb5d3d5`, lỗi 121); chỉ giữ câu miễn trừ trung thực `"không phải chứng chỉ khảo thí HSK / CEFR / JLPT"` | `yl042ThreeLayerProgressEngine` **3/3**, `wave5To10Batch1Gate` (121) **PASS**, `qa:readings` **PASS** | **0 lỗi kỹ thuật ở nhãn dải UI.** Chờ Gaia chốt nghiệm thu cuối trên live |

---

## 6. BẢNG RÀ TOÀN BỘ CỔNG `qa:*` TRÊN CÂY LOCAL (`2026-12-10 ~19:53`)

| # | Cổng kiểm (`package.json`) | Kết quả | Số liệu đo thực tế / Ghi chú nguồn lệch (nếu có) |
|---:|---|---|---|
| 1 | `npm run qa:content` | **PASS** (`exit 0`) | `ratchetFailures: []` |
| 2 | `npm run qa:readings` | **PASS** (`exit 0`) | `errors: 0`, `uniqueSurroundingChunks: 4044`, `maxFrameSharePct: 0.074` |
| 3 | `npm run qa:fonts` | **PASS** (`exit 0`) | `0` thiếu glyph ZH/JA, 4 WOFF2 subset trong ngân sách |
| 4 | `npm run qa:strokes` | **PASS** (`exit 0`) | `radicalsCoverage: 223/223`, `mismatchedRadicalStrokesCount: 0`, `httpSamplesPassed: 13/13` |
| 5 | `npm run qa:secrets` | **PASS** (`exit 0`) | `0` bí mật hardcode trên `366` tệp |
| 6 | `npm run qa:xss` | **PASS** (`exit 0`) | `0` điểm nội suy chưa escape trên `148` tệp |
| 7 | `npm run qa:assets` | **PASS** (`exit 0`) | `100%` thẻ OG/Twitter/apple-touch-icon hợp lệ, `6/6` icon có tham chiếu |
| 8 | `npm run qa:anonymity` | **PASS** (`exit 0`) | `k-anonymity >= 10`, `0` rò rỉ PII |
| 9 | `npm run qa:twa` | **PASS** (`exit 0`) | `errors: []`, `privacyPlaceholderCount: 0` |
| 10 | `npm run qa:display-toggles` | **PASS** (`exit 0`) | **3/3 tệp · 14/14 ca PASS** *(đã vá gốc tại `9d78522e`)* |
| 11 | `npm run qa:engine-probe` | **PASS** (`exit 0`) | **6/6 tệp · 26/26 ca PASS** |
| 12 | `npm run qa:regression` | **PASS** (`exit 0`) | **`176/176` mã ĐÃ ĐÓNG (`100%`), `testFilesScanned: 162`, `missingCount: 0`** |
| 13 | `npx tsc --noEmit` | **0 lỗi phần Tab 1** *(4 lỗi trên tệp mới chưa commit của Tab khác)* | Toàn bộ 22 lỗi trên cây Tab 1 đã sạch tại `3d131449`; 4 lỗi còn lại chỉ nằm trong tệp untracked `src/services/gaiaLive103To155Fixes.test.ts` đang dở của Tab khác |
| 14 | `npm run prereq:check` | **LỆCH DO WORKING TREE TAB C** | Lệch vì Tab C đang sửa chưa commit các file `content/*.json`; chỉ cần chạy `npm run prereq:generate` sau khi Tab C chốt nội dung |
| 15 | `npm run qa:audio` + `npm run qa:profile` | **LỆCH DO WORKING TREE TAB C (`+29` MP3 chưa commit)** | Trên commit `15ab2269` của Tab 1, `qa:profile` **PASS (0 lệch)**; hiện working tree có 29 file MP3 EN/JA mới của Tab C chưa chạy `qa:loudness` & `qa:profile:sync` |

---

## 7. CHECKLIST UAT MÁY THẬT LƯỢT 12 (GIAO DIỆN + ĐĂNG NHẬP GOOGLE / EMAIL / OTP)

*(Thực hiện sau khi đẩy bản build lên `https://yubao.online` & đối chiếu gương `yubao-lang-mirror.pages.dev` bằng `qa:mirror --strict-sha`)*

### A. Đăng nhập Google (`AuthModal` · Desktop & Mobile/PWA)
- [ ] **A1. Desktop Chrome/Edge (`https://yubao.online`):** Bấm `"Đăng nhập bằng Google"` → mở popup `signInWithPopup`, chọn tài khoản → đăng nhập thành công, hiện tên & avatar ở `AppShell`/`ProfileScreen`, `window.__YUBAO_AUTH_DIAG__` ghi 0 lỗi.
- [ ] **A2. Mobile Safari iOS & Chrome Android (kể cả chế độ PWA Màn hình chính):** Bấm `"Đăng nhập bằng Google"` → chuyển hướng redirect, hoàn tất xác thực quay lại đúng route cũ (`returnHash`) và giữ phiên đăng nhập sau F5. *(Nếu gặp lỗi third-party storage partitioning / `auth/unauthorized-domain`, chụp nguyên văn mã lỗi `auth/...` hiện trên popup để Gaia quyết bật Phương án B Worker proxy `/__/auth` đã chuẩn bị tại `ef9e1bd0`.)*
- [ ] **A3. Bảo toàn tiến độ Khách (Guest → Signed-in):** Học 1 bài ở chế độ Khách (nhận XP + thẻ FSRS) → đăng nhập Google lần đầu → xác nhận giữ nguyên 100% XP, bài đã học, nhóm tuổi và thẻ FSRS, đồng bộ sang thiết bị thứ 2.

### B. Đăng nhập Email / Mật khẩu (`AuthModal`)
- [ ] **B1. Kiểm lỗi đầu vào tại chỗ (`84`):** Nhập email sai định dạng hoặc mật khẩu `< 6` ký tự → hiển thị ngay cảnh báo thân thiện trên form, chưa gọi Firebase.
- [ ] **B2. Đăng ký mới & đăng nhập lại:** Tạo tài khoản Email/mật khẩu thật → thấy trạng thái `"Đã đồng bộ"`, đăng xuất rồi đăng nhập lại giữ nguyên tiến độ.
- [ ] **B3. Lỗi mật khẩu sai / tài khoản chưa tồn tại:** Nhập sai mật khẩu → văn bản tiếng Việt thân thiện, **đồng thời giữ nguyên mã lỗi kỹ thuật Firebase (`auth/invalid-credential` / `auth/wrong-password`)** để đối soát.
- [ ] **B4. Xác nhận gỡ SMS triệt để:** Mở toàn bộ `AuthModal` trên cả Desktop & Mobile → xác nhận **0 tab SMS, 0 ô nhập số điện thoại, 0 reCAPTCHA**.

### C. Đăng nhập OTP Email không mật khẩu (Worker `yubao-otp`)
- [ ] **C1. Hiển thị minh bạch (`69`):** Tab OTP Email ghi rõ đăng nhập không mật khẩu, mã hết hạn sau 10 phút và liên kết điều khoản dữ liệu ngay tại popup.
- [ ] **C2. Gửi & xác minh OTP thật:** Nhập email nhận mã → nhận mã 6 số trong hộp thư trong `< 30s` → nhập sai mã báo lỗi rõ không khoá cứng → nhập đúng mã đăng nhập thành công và đồng bộ tiến độ đám mây.

### D. Cổng tuân thủ trẻ em, Đăng xuất & Xoá tài khoản
- [ ] **D1. Hồ sơ trẻ em (`4-6` / `7-11`):** Bấm `"Đăng nhập / Tạo tài khoản"` → bắt buộc mở Cổng phụ huynh (phép tính tươi) trước khi vào `AuthModal`; trẻ không tự đăng ký/tự đổi tuổi được.
- [ ] **D2. Xoá tiến độ & Xoá tài khoản (`YL-096`):** Trên tài khoản test, bấm `"Xoá tiến độ"` (giữ nguyên nhóm tuổi Người lớn, công tắc thống kê ẩn danh vẫn bật/tắt được) và thử `"Xoá tài khoản"` (yêu cầu xác thực lại, xoá sạch dữ liệu cloud + local).

### E. Kiểm bề mặt cốt lõi (Nghe · Thấy · Bấm trên máy thật)
- [ ] **E1. Âm giao diện tiếng Việt (`40` MP3):** Vào nhóm `4-6` ở cả 3 ngôn ngữ ZH/EN/JA → bấm `"Nghe hướng dẫn"`, chọn sai (nghe câu nhắc), chọn đúng (nghe lời khen) → giọng nữ tiếng Việt chuẩn, rõ, 0 giọng tiếng Anh đọc chữ Việt, chuyển câu cắt tiếng ngay (`0` xếp hàng 25–50s).
- [ ] **E2. Đổi ngôn ngữ & Mở khoá lộ trình:** Ngay tại `#/path`, đổi sang Anh → Nhật → Trung không cần F5; đổi sang chế độ tối (`dark`) kiểm độ tương phản mọi thẻ & nút.
- [ ] **E3. 5 điểm mới Wave 5–10:** (1) Bảng Hiragana `#/ja/kana` hiện đúng 5 cột `a·i·u·e·o`; (2) Ô tập viết Kanji `#/ja/kanji` luôn hiện nét mờ để tô ngay; (3) Radio Nhật bước `"2. Phản hồi"` có câu hỏi chọn thật; (4) Hoàn thành bài + Tự tạo câu rồi bấm `"Xem lại"` không bị mất câu vừa viết; (5) Xếp cấp cho nhóm `7-11` tối đa Chặng 2 và không bơm bài hoàn thành giả.
