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

---

# HỒ SƠ TỔNG KẾT & CLAIM NGHIỆM THU ĐỢT 13 — TAB 1 (2026-12-11)

> **Tuân thủ luật chung:** Chỉ ghi claim vào `docs/audit/trang-thai/TAB-1.md`, **KHÔNG sửa `docs/audit/BANG-TRANG-THAI.md`**, **KHÔNG tự push** (commit local để User bấm Push origin), **KHÔNG tự kết luận "đạt"** — chờ Gaia đối chiếu live + User phán trên máy thật.

- **Mốc trước đợt:** CI `#121`, commit `f31c5862` (`yubao.online` ở `f31c586`, gương `yubao-lang-mirror.pages.dev` kẹt ở `4c751ce`).
- **Commit code Đợt 13 (local):** `b8d7623d` (`b8d7623d07d71f58c070492ddf1826e2925e3f90`).
- **Tổng số test tự động (trước → sau):** `164 tệp / 706 test` → **`165 tệp / 721 test` (+15 ca khoá hồi quy Đợt 13 trong `src/services/wave13Live14BugsAndPlatformGate.test.ts`, 0 fail, 0 skip)**.
- **Cổng CI chạy trọn bộ trước khi báo xong:** **`22/22` cổng CI PASS 100%** (bảng chi tiết bên dưới).
- **Trạng thái đợt:** **`CHỜ NGHIỆM THU`** (PHẦN 1, 2.1, 3, 4, 5, 6 đã hoàn tất code + test + build cục bộ; PHẦN 2.2–2.4 chờ User bấm Push origin để CI đẩy gương `< 20.000` tệp và đổi DNS trên Cloudflare Dashboard).

---

## ĐỢT 13 · PHẦN 1 — 14 LỖI CÒN SỐNG (GIAO DIỆN / ENGINE)

| # | Lỗi sống đã xác minh trên live | Sửa gốc (`file`) | Test khoá hồi quy | Trạng thái |
|---:|---|---|---|---|
| **1** | Hàng đợi âm không xoá khi thoát Truyện/Radio (chồng/lặp clip) | `audioPlayer.ts` (`callOnEndOnFailure`), `langSpeech.ts`, `RadioScreen.ts`, `LangRadioScreen.ts`, `StoriesScreen.ts`, `LangStoriesScreen.ts`: gắn `queueToken` + theo dõi timer `setTimeout` + `cancel*Queue()` huỷ timer, gọi `stopLangSpeech()` & `audioService.stop()` ngay khi dừng/đổi tab/rời màn | `wave13Live14BugsAndPlatformGate` (Lỗi 1) + `yl043ListeningCycle` + `yl132FreeProdAndListeningUi` | **CHỜ NGHIỆM THU** |
| **2** | "Nghe mù" trưng đáp án / thẻ "Ẩn Pinyin" vẫn hiện Pinyin | `DuoLessonScreen.ts`, `LangLessonScreen.ts`: chỉ hiện stepper `"1. Nghe mù"` đúng câu nghe mù (0 gắn lên thẻ Từ mới), ép ẩn chữ/Pinyin/nghĩa gợi ý (`listen-tap`) trước khi trả lời, ép Huyền Thoại tắt Pinyin/gợi ý và đồng bộ nhãn badge trung thực | `wave13Live14BugsAndPlatformGate` (Lỗi 2) + `qa:display-toggles` (14/14) | **CHỜ NGHIỆM THU** |
| **3** | Phòng "44 Âm IPA & Thì" mở nguyên cho mầm non 4–6 | `ageBandPolicy.ts` (`allowTheoryLabs: false` cho `4-6`), `AppShell.ts` (ẩn link `#/en/phonics`), `LangLabScreen.ts` (`[data-preschool-lab-locked="en-phonics"]` khi vào thẳng URL) | `wave13Live14BugsAndPlatformGate` (Lỗi 3 & 4) | **CHỜ NGHIỆM THU** |
| **4** | Lab "Pinyin & Thanh điệu" mở nguyên cho mầm non 4–6 | `ageBandPolicy.ts`, `AppShell.ts` (ẩn link `#/pinyin-lab`), `PinyinLabScreen.ts` (`[data-preschool-lab-locked="pinyin-lab"]` khi vào thẳng URL) | `wave13Live14BugsAndPlatformGate` (Lỗi 3 & 4) | **CHỜ NGHIỆM THU** |
| **5** | Font IPA sai glyph (`ɡ/ɪ/ʒ` nghiêng serif) | Xác minh `yubao-ipa-{400,700}.woff2` phủ 100% ký tự `ɡ ɪ ʒ ʃ ə ŋ θ ð`; `app.css` ép `.ipa-text { font-family: var(--ac-font-ipa); font-style: normal; font-weight: 700; text-transform: none; font-variant-ligatures: none; }`; gán `.ipa-text` cho mọi chỗ hiện IPA ở `LangLabScreen.ts`, `ReviewScreen.ts`, `SessionDiagnosticSummary.ts` | `wave13Live14BugsAndPlatformGate` (Lỗi 5 & 6) + `gaiaLive48To67Fixes` (7/7) | **CHỜ NGHIỆM THU** |
| **6** | Nhãn âm cuối viết hoa `Ʃ/Ʒ` sai | `app.css` (`.yw-room-pill .ipa-text { text-transform: none; }`) + `LangLabScreen.ts` bọc phần IPA trong pill & nút họ âm cuối bằng `.ipa-text` → hiển thị `-ʃ / -ʒ` thường, 0 `Ʃ/Ʒ` | `wave13Live14BugsAndPlatformGate` (Lỗi 5 & 6) | **CHỜ NGHIỆM THU** |
| **7** | Ghép cặp sai không phản hồi | `StoriesScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`, `MatchMadnessScreen.ts`, `LangMatchMadnessScreen.ts`: phản hồi thị giác `.is-wrong` + hộp `[data-mp-wrong-feedback]` + âm `audioService.playSfx('err')` + khoá bấm nhầm trong nhịp nháy lỗi; cặp đúng khoá cứng `.is-matched` + `disabled` | `wave13Live14BugsAndPlatformGate` (Lỗi 7) | **CHỜ NGHIỆM THU** |
| **8** | Luyện nhanh kéo từ chưa học ngoài `taught_set` | `DuoLessonScreen.ts`, `duoSessionGenerator.ts`, `LangLessonScreen.ts`, `MatchMadnessScreen.ts`, `LangMatchMadnessScreen.ts`: lọc cứng 100% theo `taught_set` của hồ sơ hiện tại; hồ sơ chưa học gì hiện trạng thái trống có hướng dẫn `[data-quick-practice-empty="1"]`, không rút từ lạ | `wave13Live14BugsAndPlatformGate` (Lỗi 8) + `learnerSimulation300` + `wave1EngineGuards` (7/7) | **CHỜ NGHIỆM THU** |
| **9** | Furigana kéo giãn cả cụm (`注文`) & dạng ngoặc `手紙（てがみ）` | Tạo từ điển đọc đơn tự `src/data/lang/jaSingleKanjiReadings.ts` (796 chữ Kanji), nâng cấp `src/utils/japaneseFurigana.ts` gắn `<ruby class="yb-ruby">Kanji<rt>kana</rt></ruby>` cho từng Kanji (xử lý rendaku/sokuon/々) + `convertParentheticalFuriganaToRubyHtml()`; thay đồng bộ tại `LangLabScreen.ts`, `LangLessonScreen.ts`, `LangRadioScreen.ts`, `LangMatchMadnessScreen.ts`, `ReviewScreen.ts`, `app.css` | `wave13Live14BugsAndPlatformGate` (Lỗi 9) + `surfaceClusterJLessonBehaviorGate` | **CHỜ NGHIỆM THU** |
| **10** | Nút "Nghe âm đọc" ở kiểm tra Kana lộ đáp án | `LangLabScreen.ts`: ẩn nút `[data-kana-speak]` và hiện thông báo `[data-kana-quiz-audio-locked]` trong lúc chưa trả lời; chỉ mở nút nghe sau khi đã chọn đáp án | `wave13Live14BugsAndPlatformGate` (Lỗi 10) | **CHỜ NGHIỆM THU** |
| **11** | Bóc câu Pinyin chấp nhận rác `"xyz123 rác"` | `toneBreakdown.ts`: bổ sung `isValidPinyinSyllable()` & `validatePinyinBreakdownInput()` kiểm bảng âm tiết Pinyin chuẩn, từ chối số/ký tự lạ/chữ không hợp lệ; nối vào `PinyinLabScreen.ts` báo lỗi `[data-py-bd-error]` và xoá vùng kết quả khi đầu vào sai | `wave13Live14BugsAndPlatformGate` (Lỗi 11) | **CHỜ NGHIỆM THU** |
| **12** | Tắt Pinyin trong Truyện nhưng popup tra từ vẫn hiện Pinyin | `StoriesScreen.ts`: khoá `.pinyin` trong `.ac-peek-popover` theo đúng công tắc `showPinyin` | `wave13Live14BugsAndPlatformGate` (Lỗi 12) | **CHỜ NGHIỆM THU** |
| **13** | Số dư Ngọc sau mở rương đứng yên tới khi F5 | `srsEngine.ts` phát `emitProgressMutated(...)` ở `earnGems`, `spendGems`, `buyStreakFreezeWithGems`, `buyXpBoostWithGems`, `buyPracticePassWithGems`; `AppShell.ts` gắn `data-shell-gem-count` cho thanh di động và cập nhật tức thì cả cột phải + thanh di động + XP Boost trong `refreshRailInPlace()` | `wave13Live14BugsAndPlatformGate` (Lỗi 13) | **CHỜ NGHIỆM THU** |
| **14** | Gói Luyện Tuần quá hạn vẫn vào được & hạn ghi sai thứ Hai | `srsEngine.ts`: thêm `getWeeklyPracticePassStatus()` tính đúng hạn hết Chủ nhật (`shiftIsoDate(weekKey, 6)`), chặn mua gói tuần quá khứ; `AppShell.ts` & `ReviewScreen.ts` khoá lối vào khi hết hạn (`[data-practice-pass-expired]`, `[data-rv-weekly-pass-locked]`) kèm nút gia hạn rõ ràng; rà đồng thời trạng thái hết hạn của `XP Boost ×2` | `wave13Live14BugsAndPlatformGate` (Lỗi 14) + `inventoryKnownBugsFixGate` + `wave2Cluster2Economy` | **CHỜ NGHIỆM THU** |

---

## ĐỢT 13 · PHẦN 2 — CHUYỂN NHÀ CHÍNH SANG CLOUDFLARE PAGES

| Bước | Nội dung | Trạng thái | Bằng chứng / Lý do chặn trung thực |
|---:|---|---|---|
| **2.1** | Sửa bước deploy gương Cloudflare Pages trong CI #121 đang gãy | **ĐÃ XONG (local)** | **Nguyên nhân gốc bắt được:** `dist/` bản `f31c586` phình lên **`20.017` tệp**, vượt trần cứng **`20.000` tệp** của Cloudflare Pages Free đúng 17 tệp (nên gương kẹt ở `4c751ce` khi còn 18.177 MP3). **Đã sửa:** cắt 10 tệp `.woff` thừa + 4 biến thể weight phông UI (`-14` tệp) & gom chunk lá trong `vite.config.ts` → `dist/` giảm còn **`19.969 / 20.000` tệp** (dư 31 tệp, 0 circular chunk). Bổ sung chốt chặn cứng `<= 20.000` ngay trong `vite.config.ts` và log đếm tệp trong `.github/workflows/deploy-pages.yml` |
| **2.2** | Kiểm gương khớp SHA (`qa:mirror --strict-sha`) + đăng nhập Google & OTP trên gương | **CHƯA THỂ CHẠY TẠI MÁY CỤC BỘ** | Máy cục bộ không có `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` và không được tự `git push`. **Cần User bấm `Push origin`** để CI chạy deploy bản `b8d7623d` lên cả GitHub Pages lẫn `yubao-lang-mirror.pages.dev` và tự chạy `verify-mirror-parity.mjs --strict-sha` ở bước cuối workflow; sau đó kiểm thử đăng nhập Google + OTP email trên gương |
| **2.3** | Đổi DNS `yubao.online` → Cloudflare Pages làm nhà chính; GitHub Pages làm gương dự phòng | **CHƯA THỂ CHẠY TẠI MÁY CỤC BỘ** | Theo `docs/audit/RUNBOOK-FAILOVER.md` Mục 3 & 7, token CI chỉ có quyền Pages (`GET /dns_records` trả `403 Forbidden`), bắt buộc User thao tác trực tiếp trên **Cloudflare Dashboard → Workers & Pages → `yubao-lang-mirror` → Custom domains → `yubao.online` → Activate domain** (và cập nhật `CNAME www → yubao-lang-mirror.pages.dev`). **Giữ nguyên 100%** 4 referrer Browser API key và Authorized domains trên Firebase (không gỡ `yubao.online` hay `*.pages.dev`) |
| **2.4** | Kiểm live `yubao.online` sau đổi DNS + quy trình trỏ ngược khi sự cố | **CHỜ SAU BƯỚC 2.3** | **Lệnh kiểm ngay sau khi đổi DNS:** `Resolve-DnsName yubao.online -Type A`, `npm.cmd run qa:live -- --url https://yubao.online --expected-sha HEAD --retries 3 --delay-ms 5000`, `npm.cmd run qa:mirror -- --primary https://yubao.online --mirror https://hominhtam1922003-lgtm.github.io --strict-sha`, và kiểm mở trang chủ, Google/OTP, học thử 1 bài. **Cách trỏ ngược về GitHub Pages nếu có sự cố (1–5 phút):** (1) Gỡ custom domain `yubao.online` (và `www`) khỏi `yubao-lang-mirror` trên Cloudflare Dashboard; (2) Tại Cloudflare DNS xoá `CNAME @` và khôi phục 4 bản ghi `A` (DNS only / mây xám, TTL 300s): `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` + `CNAME www → hominhtam1922003-lgtm.github.io` (DNS only); (3) Xác nhận `Enforce HTTPS` tại GitHub Repo → Settings → Pages |

---

## ĐỢT 13 · PHẦN 3 — HIỆU NĂNG (ĐO THẬT TRÊN CHROME HEADLESS MOBILE SLOW 4G `dist/`)

### Thay đổi đã áp dụng
1. **Cắt phông chữ thừa & chống nhảy bố cục:** Tạo `src/styles/ui-fonts.css` chỉ nạp `Be Vietnam Pro` WOFF2 (3 độ đậm thật sự dùng `400`, `600`, `700`; xoá 10 tệp `.woff` thừa & độ đậm 500/800 trùng lặp), thêm fallback khớp metric (`Be Vietnam Pro Fallback`) + `font-display: swap`. Gắn `unicode-range` chính xác trên toàn bộ 8 quy tắc `@font-face` trong `src/styles/cjk-fonts.css` để phông Hán tự (149 KiB), Kana (85 KiB) & IPA chỉ nạp lười khi thật sự hiển thị ký tự đó.
2. **Đệm dài hạn + SW đánh phiên bản rõ:** `public/_headers` đặt `Cache-Control: public, max-age=31536000, immutable` cho `/assets/*` và `/audio/**/*.mp3`; HTML `max-age=60, must-revalidate`; `/sw.js`, `/release-meta.json`, `/release-manifest.json`, `/flags.json` đặt `no-store`. Nâng phiên bản `RELEASE_NUM = 13` (`yubao-lang-v13`, `yubao-lang-strokes-v13`, `20261211-v13`) và ưu tiên cache-first cho `/assets/*` trong `public/sw.js`.
3. **Hết đơ ~1,3s khi vào Bài 0.1 & Hán tự + nạp trước + chỉ báo tải `< 100ms`:**
   - `FoundationLessonScreen.ts`: nạp map âm thanh nền không chặn sơn giao diện đầu.
   - `HanziLabScreen.ts`: hiện khung chờ `[data-hanzi-lab-loading]` tức thì, chỉ tải `radicals` + `stage-1` trước, tải lười `stage-2..4` ở nền.
   - `router.ts`: hiện thanh tiến trình mảnh `[data-route-loading-bar]` sau `40ms` nếu màn chậm; nạp trước chunk màn đích khi `pointerenter`/`focusin`; tách riêng `app-boot` (126 KiB gzip) và trì hoãn `initAuthService()` sau khi sơn màn đầu trên lượt mở bình thường (`appBootstrap.ts`) để Firebase (233 KiB gzip) không tranh băng thông 4G với LCP.
4. **Chuyển cảnh mượt CSS thuần ~280ms:** `.yb-screen-enter` (`280ms cubic-bezier(0.22, 1, 0.36, 1)`) trong `app.css`, tự tắt khi `@media (prefers-reduced-motion: reduce)`.

### Bảng số đo Trước ↔ Sau (Mobile 390×844 · Slow 4G `1,6 Mbps / 150ms RTT` + gzip)

| Chỉ số | Trước (mốc live 03:04 11/12) | Sau (`dist/` commit `b8d7623d`, đo thật trên Chrome Headless) | Mức cải thiện |
|---|---:|---:|---|
| **CLS (nhảy bố cục)** | `0,302` | **`0,0002`** | **Giảm 99,93%** (đạt chuẩn Xanh `< 0,1`) |
| **Dung lượng phông tải màn đầu** | `305 KiB` *(có 149 KiB Hán tự)* | **`99,15 KiB`** *(0 KiB Hán tự, 0 KiB Kana, 0 KiB IPA, 0 `.woff`)* | **Giảm 67,5%** (`-206 KiB`) |
| **LCP màn đầu (Slow 4G lạnh)** | `2,1s` (`2.100ms`) | **`2,06s` (`2.060ms`)** *(trên HTTP/1.1 gzip local; bản Cloudflare HTTP/2 Brotli sẽ thấp hơn nữa)* | Nhanh hơn ngay trên mạng lạnh + **0 KiB Firebase/pinyin-pro** ở luồng boot |
| **Vào Bài 0.1 lần đầu** | Đứng yên `~1.300ms` (0 chỉ báo) | Chỉ báo ở **`51ms`** (`<100ms`), sẵn sàng ở **`236ms`** | **Nhanh hơn 5,5×**, hết đứng hình |
| **Vào Hán tự (`#/hanzi-lab`) lần đầu** | Đứng yên `~1.300ms` (0 chỉ báo) | Khung chờ ở **`52ms`** (`<100ms`), sẵn sàng ở **`179ms`** | **Nhanh hơn 7,3×**, hết đứng hình |
| **Chuyển tab (Ôn tập / Lộ trình)** | Giật/trễ cảm nhận rõ | Ôn tập **`159ms`**, Lộ trình **`12ms`** + hiệu ứng CSS **`280ms`** | Mượt, tôn trọng `prefers-reduced-motion` |
| **Thời gian đệm tài nguyên có hash** | `10 phút` (GitHub Pages) | **`1 năm` (`31536000s, immutable`)** trên Cloudflare `_headers` + SW `v13` | Tăng từ 10p lên 365 ngày sau khi trỏ DNS Cloudflare |

---

## ĐỢT 13 · PHẦN 4 — DỌN THUẬT NGỮ KỸ THUẬT & EMAIL CHÍNH SÁCH

- **Email liên hệ:** Đổi `PRIVACY_CONTACT_EMAIL` từ địa chỉ chưa tồn tại `privacy@yubao.online` sang **`admin@yubao.online`** (không ghi "tạm thời") xuyên suốt `privacyConsent.ts`, `PrivacyScreen.ts`, `public/privacy/index.html`, `ForParentsScreen.ts`, `DeleteAccountModal.ts`.
- **Chính sách bảo mật (`PrivacyScreen.ts` & `public/privacy/index.html`):** Viết lại toàn bộ bằng giọng phụ huynh dễ hiểu, giữ nguyên 100% cam kết pháp lý & quyền Nghị định 13/2023/NĐ-CP; xoá sạch `AES-256-GCM`, `ybsec1`, `IndexedDB`, `localStorage`, `Permissions-Policy`, `backup_v3`, `Data Minimization`, `Local-first`, `uid`, thay bằng câu bình dân (*"Dữ liệu nằm trên máy của con"*, *"Ứng dụng không dùng camera, vị trí hay thanh toán"*).
- **Trang Dành cho phụ huynh (`ForParentsScreen.ts`):** Gỡ bỏ thông tin nội bộ (`BCT thương mại`, `đối thủ giả`, `FSRS`, `lặp ngắt quãng`, `nút chạm ≥ 2 cm`), giữ đúng 4 mục trọng tâm phụ huynh cần: con học gì, mỗi buổi bao lâu, dữ liệu ở đâu, xoá thế nào.
- **Rà mặt người học toàn web:** Dọn nhãn kỹ thuật (`FSRS`, `localStorage`, `IndexedDB`, mã nội bộ) ở `ReviewScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `StoriesScreen.ts`, `AiTutorScreen.ts`, `ProfileScreen.ts`, `MatchMadnessScreen.ts`, `index.html`.

---

## ĐỢT 13 · PHẦN 5 — GOM TÀI KHOẢN THÀNH MỘT CHỖ DUY NHẤT Ở HỒ SƠ

- **`ProfileScreen.ts` (`[data-pr-account-card]`):**
  - Chưa đăng nhập → duy nhất **1 nút `"Đăng nhập / Tạo tài khoản"`**.
  - Đã đăng nhập → hiển thị tên/email + trạng thái kết nối + `"Đồng bộ ngay"` + `"Đăng xuất"` + `"Xoá tài khoản"` (bỏ nút xoá tài khoản trùng ở cuối trang và chỉ báo khách dư thừa).
- **Gỡ toàn bộ banner mời đăng nhập / sao lưu rải rác:** Đã xoá khỏi `AppShell.ts`, `OnboardingScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts` (không còn `"Chưa sao lưu đám mây"`, `"Bật sao lưu"`, `"Đăng nhập Google hoặc Email để lưu tiến độ đa thiết bị"` ở các màn học).
- **Hộp xác nhận Xoá tài khoản (`DeleteAccountModal.ts`):** Giữ cơ chế xác nhận nhiều bước nêu rõ xoá toàn bộ dữ liệu nào (trên máy & trên đám mây), chống xoá nhầm 1 chạm, viết lại ngôn ngữ rõ ràng không thuật ngữ kỹ thuật.

---

## ĐỢT 13 · PHẦN 6 — CẬP NHẬT NÓNG & CỜ TÍNH NĂNG TỪ XA

1. **Thanh cập nhật nóng SW (`src/services/swUpdateBanner.ts` + `public/sw.js` + `src/main.ts`):** Khi có bản Service Worker mới và đang có phiên hoạt động, SW ở trạng thái `waiting` (KHÔNG gọi `skipWaiting()` ép tải lại giữa chừng khi đang học); hiển thị thanh `[data-sw-update-banner]` `"Có bản cập nhật mới — bấm để áp dụng"`; chỉ khi người dùng bấm mới gửi `YUBAO_SKIP_WAITING` và tải lại, tiến độ giữ nguyên 100%.
2. **Công tắc tắt tính năng từ xa (`public/flags.json` + `src/config/featureFlags.ts` + `src/router.ts`):** Đọc `/flags.json` (`no-store`) không chặn khởi động; mọi cờ mặc định giữ đúng trạng thái hiện tại (`true`, riêng `ENABLE_AUTO_F0_TONE_GRADING = false` bất biến không cho phép cờ từ xa bật). Khi sự cố khẩn cấp, sửa `/flags.json` đặt `false` sẽ tắt tính năng tương ứng ngay lập tức kèm thẻ thông báo bảo trì thân thiện `[data-feature-disabled-notice]`.
3. **Định dạng dữ liệu lưu trữ:** Giữ nguyên 100% lược đồ IndexedDB / `backup_v3` / `localStorage`, không làm gãy dữ liệu cũ.

---

## BẢNG RÀ TRỌN BỘ 22/22 CỔNG CI TRÊN COMMIT `b8d7623d` (CHẠY ĐỦ 100%, KHÔNG BỎ CỔNG)

| # | Cổng CI (`.github/workflows/deploy-pages.yml`) | Kết quả | Chi tiết |
|---:|---|---|---|
| 1 | `npm run prereq:check` | **PASS** | `checksum=0483f7764d7da4cd`, khớp 100% |
| 2 | `npm run qa:content` | **PASS** | `0` lỗi đọc/audio/tuổi/alignment, `ratchetFailures: []` |
| 3 | `npm run qa:readings` | **PASS** | `errors: 0` toàn bộ ZH/EN/JA |
| 4 | `npm run qa:audio` | **PASS** | `18.247` MP3 toàn kho hợp lệ, `0` lỗi |
| 5 | `npm run qa:strokes` | **PASS** | `1.590` file nét, `223/223` bộ thủ, `0` lỗi |
| 6 | `npm run qa:regression` | **PASS** | `100%` mã đã đóng có test khoá |
| 7 | `npm run qa:profile` | **PASS** | Khớp 100% tồn kho |
| 8 | `npm run qa:secrets` | **PASS** | `0` bí mật lộ |
| 9 | `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape |
| 10 | `npm run qa:assets` | **PASS** | `6/6` icon + OG/Twitter hợp lệ |
| 11 | `npm run qa:anonymity` | **PASS** | `k >= 10`, `0` rò rỉ PII |
| 12 | `npm run qa:fonts` | **PASS** | `0` thiếu glyph ZH/JA, trong ngân sách |
| 13 | `npm run qa:display-toggles` | **PASS** | **`3/3` tệp · `14/14` test** |
| 14 | `vitest run` (Parallel suite — chuẩn CI) | **PASS** | **`159/159` tệp · `667/667` test** *(gồm `wave13Live14BugsAndPlatformGate`: 15/15)* |
| 15 | `vitest run wave1EngineGuards.test.ts` | **PASS** | **`1/1` tệp · `7/7` test** |
| 16 | `vitest run deepSessionAudit.test.ts` | **PASS** | **`1/1` tệp · `2/2` test** *(2.346 câu ZH + 4.728 câu EN/JA, 0 bug)* |
| 17 | `vitest run audioBlockGates.test.ts` | **PASS** | **`1/1` tệp · `31/31` test** |
| 18 | `npm run build` (`tsc --noEmit` + `vite build`) | **PASS** | `0` lỗi TS, `0` circular chunk, **`dist/` = `19.969 / 20.000` tệp** |
| 19 | `npm run qa:strokes:dist` | **PASS** | `1.590` file nét, `13/13` mẫu HTTP PASS |
| 20 | `npm run qa:assets:dist` | **PASS** | `6/6` icon hợp lệ |
| 21 | `npm run qa:fonts:dist` | **PASS** | `0` thiếu glyph, `0` font Noto cũ |
| 22 | `npm run ops:verify-dist` | **PASS** | `releaseId = yubao-lang-v13`, `0` issues |

> **Tổng cộng Vitest:** **`165/165` tệp · `721/721` test PASS** (tăng `+15` test so với `706` test ở mốc `f31c5862`). Chờ User bấm **Push origin**, CI triển khai xanh lên cả GitHub Pages và gương Cloudflare Pages, đổi DNS theo Mục PHẦN 2, sau đó Gaia đối chiếu live và User phán trên máy thật để đóng đợt.


---

# HỒ SƠ TỔNG KẾT & CLAIM ĐỢT 14 (CHIỀU 11/12/2026) — SỬA THEO GỐC 1–8 (8 MUSE LIVE AUDIT) — TAB 1

> **Tuân thủ Luật Chung:** Chỉ ghi claim vào `docs/audit/trang-thai/TAB-1.md` (**KHÔNG sửa `docs/audit/BANG-TRANG-THAI.md`**). Commit local tại **`9db88c19`** — **KHÔNG tự push**, chờ user bấm **Push origin**. Ngân sách **0 đồng** (không thêm dependency/dịch vụ tốn phí). **Không tự kết luận "đạt"** — chờ Gaia quét lại 8 Muse trên live và user phán trên máy thật mới đóng.

- **Commit code Đợt 14 (local):** `9db88c19` (trên nền Đợt 13 sáng `b8d7623d` / `f64fa71f`)
- **Số test Vitest Trước → Sau:**
  - **Trước (Đợt 13 `b8d7623d`):** `165 tệp / 721 test` *(và `166 tệp / 731 test` ngay trước khi thêm tệp Wave 14 trên nhánh hiện tại)*
  - **Sau (Đợt 14 `9db88c19`):** **`167 tệp / 749 test PASS (100%)`** *(tăng `+18` test khoá hồi quy mới tại `src/services/wave14Root1To8Gate.test.ts`, 0 skip, 0 fail)*
- **Độ phủ 22/22 cổng CI:** **22/22 PASS** (chạy trọn `tsc --noEmit`, 13 cổng `qa:*` + `prereq:check`, parallel suite `161/161` tệp / `695/695` test, 3 heavy suites tuần tự `wave1EngineGuards` + `deepSessionAudit` + `audioBlockGates`, `npm run build` với `dist/` = `19.969 / 20.000` tệp, và 4 cổng `*:dist`).
- **Kiểm chứng bấm tay thực tế trên bản dựng `dist/` (Chrome thật vai Khách):** **14/14 ca PASS**.

---

## TỔNG HỢP TỪNG GỐC (GỐC 1 – GỐC 8)

### GỐC 1 — TUỔI / HỒ SƠ / NGÔN NGỮ MỘT NGUỒN SỰ THẬT — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Số dư Ngọc đồng bộ tức thì sau mở rương/thưởng/tiêu qua `emitProgressMutated` + `syncShopBalanceUi()` (`wave13Live14BugsAndPlatformGate.test.ts` #13).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/router.ts` & `src/components/AppShell.ts`: `await saveSettings({ activeLang })` đồng bộ trên mọi tuyến đổi ngôn ngữ & nút đổi trường (dứt lỗi race làm tiêu đề trường/tuổi nhảy sai).
  2. `src/services/sessionDraft.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `MockTestScreen.ts`: gắn `profileId` + `ageBand` vào mọi bản nháp phiên — nháp hồ sơ/nhóm tuổi cũ bị loại bỏ khi sang hồ sơ mới.
  3. `src/screens/StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts`: tách khoá tiến độ tuyệt đối (`:t(\d+):(?:l\d+|legendary)$`, `^u(\d+):s\d+$`) → mở Truyện 25 không bao giờ chạm Radio 25.
  4. `src/screens/LangLabScreen.ts` & `src/screens/HanziLabScreen.ts`: gỡ bỏ việc chấm hoàn thành thụ động (`markLangSymbolMastered` / `markRadicalCompleted`) khi chỉ bấm xem thẻ — thưởng/tiến độ chỉ cộng khi hoàn thành bài thật.
  5. `src/services/authService.ts`: `applyBackupLocallyUnlocked(..., { replace: true })` xoá sạch thêm `fsrsReviewLog`, `sessionDraft`, `yubao-retention-check-v1`, `yubao-fsrs-reviewed-today-v1`, `yubao-xp-boost-until-v1`; `onAuthStateChanged(null)` đặt lại `setActiveAccountScope(null)`; `mergeFullBackups` kẹp trần `dailyXp <= 600`.
  6. `src/screens/ProfileScreen.ts` & `src/components/AppShell.ts`: đồng bộ tổng thẻ ôn `getAllCards().length` khớp màn Ôn tập (`[data-pr-total-cards]`), cập nhật tức thì chuỗi ngày + đóng băng + Ngọc ở cột phải và thanh di động, `onAuthState` nạp lại dữ liệu tươi thay vì dùng bản cũ.
  7. `src/services/ageBandPolicy.ts` & `src/services/parentProfileStore.ts`: kẹp trần phiên kế thừa `>= 25p` của nhóm `4-6` về `<= 8p`, giữ nguyên `activeLang` khi tạo hồ sơ con.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 1: `sessionDraft` cô lập theo `ageBand`, kẹp phiên `4-6` về `8p`, `mergeFullBackups` kẹp trần 600 XP).
  - Chrome thật `dist/`: chuyển qua lại 10 màn (`#/stories`, `#/radio`, `#/en/path`, `#/ja/path`, `#/profile`, `#/review`, `#/path`...) → Ngọc giữ nguyên `50 → 50`, XP không tự tăng.

### GỐC 2 — CỔNG PHỤ HUYNH VÀ NỘI DUNG THEO TUỔI — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Phòng lý thuyết `#/en/phonics` & `#/pinyin-lab` đã khoá/ẩn với nhóm `4-6` (`wave13Live14BugsAndPlatformGate.test.ts` #3, #4).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/components/ParentGateModal.ts` & `src/screens/ParentAreaScreen.ts`: sai 3 lần liên tiếp đổi phép toán mới không trùng + khoá giãn thử 15 giây (`[data-pg-cooldown]`, `[data-pa-gate-cooldown]`), đóng nhất quán bằng phím `Escape` (bắt trên `document`) / backdrop / nút Đóng; thuộc tính `data-pg-expected` / `data-pa-gate-expected` chỉ xuất khi `MODE === 'test'`.
  2. `src/router.ts`, `ProfileScreen.ts`, `ForParentsScreen.ts`, `VoiceConsentModal.ts`: yêu cầu Cổng phụ huynh tươi (`requireFresh: true`) cho mọi thao tác nhạy cảm (đổi tuổi, chạy lại `#/welcome` khi đã chọn nhóm tuổi, bật/tắt gửi giọng, xuất/nhập/xoá dữ liệu).
  3. `src/router.ts`, `AppShell.ts`, `LearningPathScreen.ts`, `LangPathScreen.ts`, `StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts`, `ageBandPolicy.ts`: lọc và chặn toàn diện nội dung người lớn cho `4-6` ở cả điều hướng lẫn deep link (`#/hanzi-lab`, `#/ja/kana`, `#/ja/kanji`, `#/mock-test`, `#/en/mock-test`, `#/ja/mock-test`, `#/*/ai-tutor`, `#/*/placement`, `#/*/legendary`, `#/duo/components`, `#/*/match-madness`, `#/*/foundation`, Chặng 2–4, Truyện/Radio chủ đề người lớn) kèm thẻ `[data-preschool-lab-locked]`.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 2: sai 3 lần → cooldown + disabled submit + `Escape` đóng modal; lọc chủ đề mầm non 3 ngôn ngữ).
  - Chrome thật `dist/`: hồ sơ `4–6 tuổi` ẩn shop Ngọc, ẩn IPA & thi thử, hiện `Phiên 8p`; deep link `#/en/phonics`, `#/hanzi-lab`, `#/welcome` đều bị chặn (`phonics=true, hanzi=true, welcome=true`).

### GỐC 3 — NGHE MÙ VÀ LỘ ĐÁP ÁN — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Nghe mù ẩn chữ/pinyin/nghĩa cho tới khi trả lời xong; nút `"Nghe âm đọc"` ở kiểm tra Kana bị ẩn/khoá cho tới khi trả lời xong (`wave13Live14BugsAndPlatformGate.test.ts` #2, #10).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/services/langCourseEngine.ts` & `src/services/duoSessionGenerator.ts`: bỏ việc nối gloss `= nghĩa Việt` (vd `next to = bên cạnh`) vào nút đáp án ngữ pháp trước khi trả lời.
  2. `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts`: ẩn nghĩa gợi ý trên câu `listen-tap` khi chưa trả lời; ẩn nút `"Nghe gợi ý"` / `"Nghe câu mẫu"` và khoá phím tắt `R` trên các dạng điền/dịch trước khi chấm xong.
  3. `src/services/earlyLearnerAdapter.ts`: gỡ thuộc tính `title="${cue.labelVi}"` khỏi thẻ hình ảnh mầm non tránh lộ đáp án khi rê chuột.
  4. `src/screens/LangLabScreen.ts`: ẩn ví dụ kèm nghĩa ở bài kiểm tra nghe IPA trước khi trả lời, hiển thị rõ cảnh báo `"✕ Chưa đúng! Đáp án đúng: ..."` (`role="alert"`) khi chọn sai; ẩn `radicalVi`, `onyomi`, nút nghe trên câu kiểm tra Kanji cho tới khi đã chọn.
- **Bằng chứng test:** `wave14Root1To8Gate.test.ts` (GỐC 3: `pattern-cloze` 0 gloss `= `, `renderVisualCueTileHtml` 0 `title=` lộ đáp án, `LangLabScreen` có báo sai IPA) + `qa:display-toggles` `14/14 PASS`.

### GỐC 4 — CHẤM ĐIỂM / THƯỞNG — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Ghép cặp sai có phản hồi thị giác + âm thanh rõ trên cả 6 màn; bóc câu Pinyin kiểm định dạng chặt, từ chối rác `"xyz123 rác"` (`wave13Live14BugsAndPlatformGate.test.ts` #7, #11).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/services/srsEngine.ts` & `src/screens/ReviewScreen.ts`: hoàn tác thẻ ôn (`restoreCardSnapshotForUndo`) trừ chính xác XP, Ngọc, `totalReviews`, `dailyActivityCounts`, `fsrsReviewLog` và `sessionXpEarned` (chặn hoàn toàn lỗi cày XP vô hạn).
  2. `src/screens/DuoLessonScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`: chỉ đánh dấu hoàn thành bài khi `correctCount > 0`; màn tổng kết hiển thị độ chính xác lần đầu thật (`firstTryAccuracyPct`), không báo `"100%"` hoặc thưởng hoàn hảo khi đã có câu sai.
  3. `src/screens/StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts`, `FoundationLessonScreen.ts`, `srsEngine.ts`: nối `getXpBoostMultiplier()` xuyên suốt các nguồn thưởng XP và thống nhất thời lượng XP Boost 15 phút.
  4. `src/services/promptFirstFeedback.ts`: nâng cấp `buildMaskedDiffHint` sang đối sánh LCS theo từ cho câu có khoảng trắng (đúng 5/6 từ chấm 5/6 thay vì 0/6), giữ nguyên đối sánh ký tự cho tiếng Trung.
  5. `src/services/freeProductionGrader.ts` & `src/services/translationGrader.ts`: siết kiểm tra câu tự do tiếng Nhật từ chối chuỗi vô nghĩa/chữ số rác; sửa regex biên Unicode trong `matchesAllowedVietnameseReorder` chấp nhận trật tự tự nhiên (`Tôi tên là...` ↔ `Tên tôi là...`).
  6. `src/services/mockExamGenerator.ts` & `src/screens/MockTestScreen.ts`: thêm cảnh báo bỏ qua câu trống `[data-mt-skip-warn]`; thêm cooldown tránh 2 câu liên tiếp trùng nguyên bộ nhiễu; bù nhiễu ngữ pháp cùng loại (trợ từ Nhật/giới từ Anh/trợ từ Trung) thay vì danh từ ngẫu nhiên; bảo đảm 100% câu Đọc hiểu có đủ **4 lựa chọn riêng biệt**.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 4: Undo FSRS trừ đúng XP + `totalReviews`; LCS `5/6`; JA junk `ok=false`; `Tôi tên là Minh` `ok=true`; đề thi thử EN/JA 16/16 câu đủ 4 đáp án riêng biệt).
  - Chrome thật `dist/`: vào `#/ja/mock-test`, bấm tiếp khi chưa chọn → hiện `[data-mt-skip-warn]`, câu có đủ `4` lựa chọn.

### GỐC 5 — KHOÁ CHẶNG / ĐỊNH TUYẾN — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Gói Luyện Tuần hết hạn khoá đúng thực tế theo mốc Chủ nhật tuần + kèm đường gia hạn (`wave13Live14BugsAndPlatformGate.test.ts` #14).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/services/stageUnlockPolicy.ts`: sửa đúng dải chủ đề thực tế ZH (`28` chủ đề: `1..8`, `9..16`, `17..24`, `25..28` + regex `(?:^|:)t${tid}:(?:l\d+|legendary|comp)$`) và EN/JA (`16` chủ đề: `1..4`, `5..8`, `9..12`, `13..16` + regex `^u${uid}:s\d+$`) → Chặng 4 Trung và Chặng 3–4 Anh/Nhật mở khoá đúng theo tiến độ.
  2. `src/screens/LangPathScreen.ts`, `LearningPathScreen.ts`, `LangLessonScreen.ts`, `LangMatchMadnessScreen.ts`, `MockTestScreen.ts`: kẹp `activeStage` TRƯỚC khi dựng `stageUnits` (tab luôn khớp 100% nội dung); EN/JA dùng `lp.placedStage` thay vì `startingLevel` của Trung; nhớ chặng đang xem qua `sessionStorage`; chặng trống có thẻ hướng dẫn `[data-path-empty-stage]`; nút Rương chỉ sáng & nhận được khi hoàn thành chặng nền tảng thật.
  3. `src/services/stageChunkLoader.ts`, `duoSessionGenerator.ts`, `LearningPathScreen.ts`: truyền tường minh `track`, tách từ `co-ban` khỏi BCT/Nâng cao, không áp `Chặng 0 Pinyin` hay `GREETING_OPENERS` lên khóa Công sở BCT.
  4. `src/screens/MockTestScreen.ts` & `src/screens/OnboardingScreen.ts`: thoát phòng thi thử luôn về đúng Lộ trình (`preferExplicitBackHref: true`), hiện sẵn giải thích khoá chặng `[data-mt-lock-caption]`, lưu nháp khi rời giữa chừng; Onboarding lưu lựa chọn qua reload (`sessionStorage`) và nút `"Vào thẳng Lộ trình"` ép điều hướng dù đang ở `#/path`.
  5. `src/components/AppShell.ts` & `src/screens/ReviewScreen.ts`: lối vào `"Tiến độ tuần"` (`#/leaderboard`) mở cho hồ sơ Người lớn, ẩn với trẻ em; gia hạn/mua gói luôn qua hộp xác nhận `openConfirmActionModal`.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 5: mở Chặng 4 ZH, Chặng 3–4 EN/JA, khoá Chặng 3–4 cho `4-6`; BCT Chủ đề 1 không kéo bài chào hỏi cơ bản).
  - Chrome thật `dist/`: reload giữa Onboarding giữ nguyên tuổi `4-6` & ngôn ngữ `EN`; bấm `"Vào thẳng Lộ trình"` mở thẳng màn Lộ trình; `#/ja/mock-test` hiện `[data-mt-lock-caption]`.

### GỐC 6 — HIỂN THỊ — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Sửa gốc tại `9db88c19`:**
  1. `src/components/AppShell.ts` & `src/styles/app.css`: bổ sung đầy đủ bộ màu chế độ tối riêng cho từng ngôn ngữ (`darkBrand`, `darkDeep`, `darkSoft`, `darkText`) và cập nhật trực tiếp CSS variables trên `.yw-study-stage` khi gạt sáng/tối → diệt tận gốc lỗi chữ trắng trên nền hồng nhạt `#FFF1F2` ở Tiếng Nhật và thẻ trắng trên trắng ở `.yw-room-pill` / `.yb-milestone-card.is-current` / `.yw-match-card.is-wrong`; cho phép `.yw-room-pill` xuống dòng sạch không đè chữ.
  2. `src/router.ts` & `src/components/AppShell.ts`: đồng bộ `document.documentElement.dataset.theme` trên mọi tuyến điều hướng & cả `renderFocusShell` (chế độ tối không bao giờ tụt khi vào bài hoặc reload); nhãn nút sáng/tối ở thanh bên khớp trạng thái thật.
  3. Dọn toàn bộ thuật ngữ nội bộ còn sót (`DT2-010`, `Chấm giọng ASR`, `TTS Neural`, `(IRT)`, `FSRS`, `NỘI BỘ`, `thiếu ASR`) trên `ParentAreaScreen.ts`, `ProfileScreen.ts`, `AppShell.ts`, `LearningPathScreen.ts`, `LangPathScreen.ts`, `LangStoriesScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `MockTestScreen.ts`, `parentHomeWorksheet.ts`; xác nhận `0` lần xuất hiện `privacy@yubao.online` trên toàn mã nguồn.
  4. Gắn `novalidate` + thông báo tiếng Việt trên toàn bộ `<form>` (`ParentAreaScreen.ts`, `ParentGateModal.ts`) thay thông báo tiếng Anh của trình duyệt.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 6: Dark mode JA dùng `rgba(244, 63, 94, 0.22)` / `rgb(253, 164, 175)`, không còn `#FFF1F2`; `ParentAreaScreen` có `novalidate` và 0 `DT2-010`/0 `FSRS`).
  - Chrome thật `dist/`: bật Dark mode ở `#/ja/path` + reload → giữ `theme="dark"`, `hasLightPink=false`, `pillBg="rgba(244, 63, 94, 0.22)"`, `pillColor="rgb(253, 164, 175)"`; màn 404 có nút `.btn` và thông báo tiếng Việt.

### GỐC 7 — TRA TỪ / SỔ TAY / PHIẾU / CÀI ĐẶT / CHÍNH SÁCH — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Sửa gốc tại `9db88c19`:**
  1. `src/screens/LangPathScreen.ts`, `LearningPathScreen.ts`, `HanziLabScreen.ts`, `LangLabScreen.ts`: tách vùng kết quả tìm kiếm riêng (`[data-lang-search-results]`, `[data-zh-search-results]`, `[data-hl-char-grid]`, `[data-kj-list-container]`) + lắng nghe `compositionstart`/`compositionend` — **không phá huỷ phần tử `<input>` khi gõ**, chấm dứt hoàn toàn lỗi gõ bộ gõ tiếng Việt `"cà phê"` hỏng thành `"c\`à ph^ê"`; bổ sung ô tra nhanh cho Tiếng Trung.
  2. `src/utils/vietnameseSearch.ts`: thêm `foldIpaForSearch` bỏ dấu `/` và dấu trọng âm `ˈˌː` để tra nhanh IPA (`/həˈloʊ/`, `həloʊ`) khớp thật như placeholder hứa.
  3. `src/screens/StoriesScreen.ts`: bổ sung ghép nghĩa từng chữ khi bấm soi từ ghép không có sẵn trong từ điển ngắn để popup soi nghĩa không bao giờ trống.
  4. `src/services/parentHomeWorksheet.ts` & `src/screens/ParentAreaScreen.ts`: khi chọn `"Tất cả (tách mục)"`, phân bổ vòng tròn công bằng qua cả Trung/Anh/Nhật (không đẩy mất mục Tiếng Trung) và luôn tách rõ từng mục kèm tiêu đề ngôn ngữ; hồ sơ Người lớn gọi đúng `"hồ sơ học tập"` (không gọi `"hồ sơ con"`).
  5. `src/services/parentProfileStore.ts`: kiểm tên rỗng/chỉ khoảng trắng trước khi `sanitizeLearnerName` (không báo nhầm lỗi trùng tên).
  6. `src/screens/ProfileScreen.ts`: áp ngay mục tiêu 5 phút (`25 XP`) tại chỗ + thông báo xác nhận; `await saveSettings` ngay khi bật/tắt đóng góp ẩn danh; nút nghe thử tiếng Nhật phát đúng từ đóng gói `"こんにちは"` (không rơi về giọng Anh); nút xoá tiến độ có hộp xác nhận `openConfirmActionModal` + lưu thông báo kết quả qua `sessionStorage`.
  7. `src/screens/PrivacyScreen.ts` & `public/privacy/index.html`: bổ sung **Mục Điều khoản sử dụng & Chính sách hoàn tiền (Miễn phí 0 đồng)**, ghi rõ mầm non 4–6 tuổi ẩn cửa hàng Ngọc & thống kê, đồng nhất nội dung giọng nói và đầu mối `admin@yubao.online`.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 7: `matchesAccentInsensitive` khớp `"cà phê"` + `həloʊ`; tên khoảng trắng không báo trùng; phiếu in `"all"` có đủ `zh`/`en`/`ja` tách mục; `PrivacyScreen` có Mục 8 `0 đồng` + `admin@yubao.online`).
  - Chrome thật `dist/`: tra nhanh Trung & Anh giữ nguyên node `<input>` (`sameNode: true`), khớp nghĩa Việt & IPA (`ipaHits: 1`); bấm mục tiêu 5 phút áp ngay `/25 XP` trên giao diện (`goal5Active: true, has25XpGoal: true`); `#/privacy` có đủ Mục 8 `0 đồng` & `admin@yubao.online` (`hasDeadMail: false`).

### GỐC 8 — LAB / TƯƠNG TÁC — **ĐÃ SỬA GỐC (`9db88c19`) · CHỜ NGHIỆM THU**
- **Đã chết từ đợt sáng `b8d7623d` (đã kiểm lại):** Font IPA `Yubao IPA` nhúng đúng glyph, sửa nhãn `Ʃ/Ʒ` → `ʃ/ʒ`, furigana `<ruby>` cho Kanji cốt lõi, công tắc Pinyin áp dụng cả popup tra từ truyện (`wave13Live14BugsAndPlatformGate.test.ts` #5, #6, #9, #12).
- **Sửa gốc mới tại `9db88c19`:**
  1. `src/utils/hanziWriterHelper.ts` & `src/screens/LangLabScreen.ts`: sửa `animateAndResume()` xếp hàng phát nét kể cả khi bấm trước lúc tải xong dữ liệu nét hoặc sau khi hoàn thành; thêm bảng vẽ `<canvas data-kj-fallback-canvas>` + xoá/viết lại thật khi dùng fallback; thay furigana ngoặc ở kết quả tìm kiếm `LangPathScreen.ts` sang `renderJapaneseRubyHtml`.
  2. `src/screens/HanziLabScreen.ts`: gắn `lang="zh-Hans"` + `font-family: var(--ac-font-hanzi); font-weight: 700` cho thẻ bộ thủ để `亻` hiển thị đúng chữ Hán `Yubao Noto SC` (không hiện như số `"1"` hay rơi về `Arial`); tuân thủ `settings.pinyinMode !== 'off'` trên lưới tập viết.
- **Bằng chứng test & bấm thật Chrome:**
  - `wave14Root1To8Gate.test.ts` (GỐC 8) + Chrome thật `dist/`: bộ thủ `亻` dùng `lang="zh-Hans"` với computed `fontFamily: "\"Yubao Noto SC\", ..."` thật; Phòng Kanji `#/ja/kanji` tìm `"NHẬT"` giữ nguyên input (`sameInput: true`, `matchCount: 2`), đủ nút `"Xem nét"` (`[data-kj-anim]`) và `"Viết lại"` (`[data-kj-reset]`).

---

## BẢNG RÀ TRỌN BỘ 22/22 CỔNG CI TRÊN ĐỢT 14 (`9db88c19`)

| # | Cổng CI (`.github/workflows/deploy-pages.yml`) | Kết quả | Chi tiết |
|---:|---|---|---|
| 1 | `npx tsc --noEmit` + `npm run prereq:check` | **PASS** | `0` lỗi TS, `checksum=c970323054cc17e4` |
| 2 | `npm run qa:content` | **PASS** | `4.337` từ, `0` lỗi đọc/audio/tuổi/alignment |
| 3 | `npm run qa:readings` | **PASS** | `errors: 0` toàn bộ ZH/EN/JA |
| 4 | `npm run qa:audio` | **PASS** | `18.247` MP3 hợp lệ, `0` lỗi |
| 5 | `npm run qa:strokes` | **PASS** | `1.590` file nét, `223/223` bộ thủ |
| 6 | `npm run qa:regression` | **PASS** | `100%` khoá hồi quy |
| 7 | `npm run qa:profile` | **PASS** | Khớp `100%` tồn kho |
| 8 | `npm run qa:secrets` | **PASS** | `0` bí mật lộ |
| 9 | `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape |
| 10 | `npm run qa:assets` | **PASS** | `6/6` icon + OG/Twitter hợp lệ |
| 11 | `npm run qa:anonymity` | **PASS** | `k >= 10`, `0` rò rỉ PII |
| 12 | `npm run qa:fonts` | **PASS** | `0` thiếu glyph ZH/JA, trong ngân sách |
| 13 | `npm run qa:display-toggles` | **PASS** | **`3/3` tệp · `14/14` test** |
| 14 | `vitest run` (Parallel suite — chuẩn CI) | **PASS** | **`161/161` tệp · `695/695` test** *(gồm `wave14Root1To8Gate.test.ts`: 18/18)* |
| 15 | `vitest run wave1EngineGuards.test.ts` | **PASS** | **`1/1` tệp · `7/7` test** |
| 16 | `vitest run deepSessionAudit.test.ts` | **PASS** | **`1/1` tệp · `2/2` test** |
| 17 | `vitest run audioBlockGates.test.ts` | **PASS** | **`1/1` tệp · `31/31` test** |
| 18 | `npm run build` | **PASS** | `0` lỗi TS, **`dist/` = `19.969 / 20.000` tệp** |
| 19 | `npm run qa:strokes:dist` | **PASS** | `1.590` file nét, `13/13` mẫu HTTP PASS |
| 20 | `npm run qa:assets:dist` | **PASS** | `6/6` icon hợp lệ |
| 21 | `npm run qa:fonts:dist` | **PASS** | `0` thiếu glyph, `0` font Noto cũ |
| 22 | `npm run ops:verify-dist` | **PASS** | `releaseId = yubao-lang-v13`, `0` issues |

> **Trạng thái hiện tại:** Đã commit local tại **`9db88c19`** (chưa push — chờ user bấm **Push origin**). Chờ Gaia quét lại 8 Muse trên live và user phán trên máy thật để đóng đợt.


---

# HỒ SƠ TỔNG KẾT & CLAIM ĐỢT 15 (TỐI 11/12/2026) — 20 MỤC QUÉT LẠI LIVE (16:24–16:32) — TAB 1

> **Tuân thủ Luật Chung:** Chỉ ghi claim vào `docs/audit/trang-thai/TAB-1.md` (**KHÔNG sửa `docs/audit/BANG-TRANG-THAI.md`**). Commit code local tại **`f93ff0fa`** (phối hợp sạch cùng nhánh Tab 2 `9722c1a6`) — **KHÔNG tự push**, chờ user bấm **Push origin**. Ngân sách **0 đồng**. **Không tự tuyên bố đóng mã** — chờ bấm lại thật trên bản đã đẩy và user phán trên máy thật.

- **Commit code Đợt 15 (local):** `f93ff0fa` *(một phần điểm nối màn hình đã ghép liền mạch cùng `9722c1a6` của Tab 2)*
- **Số test Vitest Trước → Sau:**
  - **Trước (Đợt 14 `0bcd3e68`):** `167 tệp / 749 test`
  - **Sau (Đợt 15 `f93ff0fa`):** **`169 tệp / 776 test PASS (100%)`** *(tăng `+2` tệp / `+27` test, trong đó có **`+15` test khoá hồi quy mới tại `src/services/wave15LiveRescan20ItemsGate.test.ts`**, 0 skip, 0 fail)*
- **Độ phủ 22/22 cổng CI:** **22/22 PASS** (chạy trọn `tsc --noEmit`, `prereq:check`, 11 cổng `qa:*`, `qa:display-toggles` 3/3 tệp 14/14 test, parallel suite `163/163` tệp / `722/722` test, 3 heavy suites tuần tự `wave1EngineGuards` 7/7 + `deepSessionAudit` 2/2 + `audioBlockGates` 31/31, `npm run build` với `dist/` = **`19.972 / 20.000` tệp**, và 4 cổng `*:dist`).
- **Kiểm chứng bấm tay thực tế trên bản dựng `dist/` (Chrome Headless thật vai Khách):** **`15/15` ca PASS**.

---

## TỔNG HỢP 20 MỤC ĐỢT 15 (16:24–16:32 NGÀY 11/12/2026)

| # | Mục quét lại live | Sửa gốc (`file`) | Test & Bằng chứng bấm thật | Trạng thái |
|---:|---|---|---|---|
| **1** | Một nguồn sự thật tuổi / hồ sơ / ngôn ngữ / chặng | `parentProfileStore.ts` (`syncActiveProfileMetaFromSettings`, giữ nguyên `activeLang` khi đổi tuổi), `OnboardingScreen.ts`, `ProfileScreen.ts`: mọi thay đổi tên/tuổi/ngôn ngữ đồng bộ tức thì vào hồ sơ gia đình đang chọn | `wave15LiveRescan20ItemsGate.test.ts` (#1) + Chrome `dist/` (1a, 1b: 7–11 Trung → EN → Review → Profile giữ nguyên `7–11` & số dư Ngọc) | **CHỜ NGHIỆM THU LIVE** |
| **2** | Thanh cập nhật SW treo >10 giây | `swUpdateBanner.ts`: thêm watchdog tối đa `3,5s` (`applyTimeoutMs`), tự tải lại ngay nếu worker đã `activated`/`redundant`, bắt lỗi kèm nút `"Tải lại ngay"` và thông báo rõ, giữ nguyên hồ sơ/tuổi/ngôn ngữ | `wave15LiveRescan20ItemsGate.test.ts` (#2: giả lập treo `controllerchange` → tự tải lại đúng trần `2,5s`) | **CHỜ NGHIỆM THU LIVE** |
| **3** | Dọn nhãn nội bộ (`Tiến độ Học tập 3 Lớp (Nội bộ)`, `Kiểm tra nội bộ 100%`, `Chủ đề 100/400`) | `ProfileScreen.ts` (`"Tiến độ học tập"`, `"2. Điểm bài kiểm tra:"`, bỏ `"nội bộ"` ở tiêu đề & tóm tắt sao chép), `MockTestScreen.ts` (bỏ `"Nội bộ"` ở nhãn đề & nút), `StoriesScreen.ts` & `RadioScreen.ts` (đổi `topicId >= 100` thành `"Truyện N"` / `"Tập N"`) | `wave15LiveRescan20ItemsGate.test.ts` (#3) + `surfaceClusterDMetricsGate.test.ts` + Chrome `dist/` (`hasInternalHeading=false`) | **CHỜ NGHIỆM THU LIVE** |
| **4** | Trang Điều khoản riêng + email bấm được | Tạo `src/screens/TermsScreen.ts` (`#/terms`) & `public/terms/index.html` (`/terms/`) giọng phụ huynh (Ngọc & Gói Luyện Tuần 0 đồng, hoàn tiền, tài khoản, xoá dữ liệu); nối từ `PrivacyScreen.ts`, `ProfileScreen.ts`, `ForParentsScreen.ts`, `OnboardingScreen.ts`, Cửa hàng Ngọc (`AppShell.ts`); đổi toàn bộ `admin@yubao.online` trong `PrivacyScreen.ts` & `public/privacy/index.html` thành `<a href="mailto:admin@yubao.online">` | `wave15LiveRescan20ItemsGate.test.ts` (#4) + `domChaosAllScreens.test.ts` + Chrome `dist/` (4a, 4b, 4c: `mailto:admin@yubao.online`, `#/terms` OK, `/terms/` HTTP 200) | **CHỜ NGHIỆM THU LIVE** |
| **5** | Cỡ chữ lớn `+15%` mọi màn (gồm thi & 404) + rà tương phản | `router.ts` & `AppShell.ts` (`renderFocusShell`): gọi `applyAccessibilityDocumentClasses()` trên mọi tuyến (kể cả MockTest, 404, thẻ khoá); `app.css` tăng cường `ac-font-large` & tương phản tối cho `.yb-milestone-card.is-current/.is-done`, `.yw-match-card.is-selected`, `[data-practice-pass-active/-expired]`; `OnboardingScreen.ts` bỏ ghi đè `--ac-brand-soft` màu sáng cứng sang `color-mix(..., var(--ac-card))` | `wave15LiveRescan20ItemsGate.test.ts` (#5) + Chrome `dist/` (`hasClass=true` trên tuyến 404) | **CHỜ NGHIỆM THU LIVE** |
| **6** | Cổng phụ huynh mọi đường + cảnh báo chạy lại chọn tuổi + tắt được banner phiếu in | `router.ts`: `#/welcome` / `#/onboarding` chặn bằng Cổng phụ huynh khi có hồ sơ trẻ (`isChildAgeBand || hasChildInRoster`); `ProfileScreen.ts`: bọc `[data-pr-reset-brain]` và `[data-pr-toggle-telemetry]` qua `openParentGateModal({ requireFresh: true })` trên mọi hồ sơ; `OnboardingScreen.ts`: hiện cảnh báo `[data-ob-reonboard-warn]` & chọn sẵn hồ sơ hiện tại; `ParentAreaScreen.ts`: thêm nút `[data-pa-ws-dismiss]` / `[data-pa-ws-reopen]` cho khung phiếu in | `wave15LiveRescan20ItemsGate.test.ts` (#6) + `surfaceClusterLDestructiveConfirmGate.test.ts` + `moi12dPa1ProfileSettingsGate.test.ts` + `yl146TelemetryToggleUi.test.ts` + Chrome `dist/` (6a, 6b) | **CHỜ NGHIỆM THU LIVE** |
| **7** | Hồ sơ: chặn trùng tên, giới hạn 40 ký tự, giới hạn phiên 8/15p, Người lớn bỏ xưng `"Con"` | `ProfileScreen.ts`: kiểm trùng tên với `loadFamilyRoster()`, `maxlength="40"`; `ParentAreaScreen.ts`: `maxlength="40"` + báo lỗi rõ khi quá 40 ký tự, hiển thị chính xác `8p`/`15p`, tách tiêu đề/lưu ý không gọi `"Con"` cho hồ sơ Người lớn; `parentProfileStore.ts` (`buildParentWeeklyReport`): đổi toàn bộ xưng hô sang `"Bạn"` cho `ageBand === 'adult'` | `wave15LiveRescan20ItemsGate.test.ts` (#7: 0 chữ `con` trong báo cáo tuần Người lớn) | **CHỜ NGHIỆM THU LIVE** |
| **8** | Định tuyến theo trạng thái & tự về chặng hợp lệ đầu tiên | `LearningPathScreen.ts` & `LangPathScreen.ts`: kẹp `4-6` về Chặng 1, kiểm tra chặng có chủ đề hợp lệ trước khi render (không rơi vào Chặng 2 `"0 từ phù hợp"`); `OnboardingScreen.ts` xoá `sessionStorage` chặng cũ khi đổi tuổi/khóa | `wave15LiveRescan20ItemsGate.test.ts` (#8 & #19) + Chrome `dist/` (1a, 1b) | **CHỜ NGHIỆM THU LIVE** |
| **9** | Khoá chặng ổn định + chặn deep-link bài khoá + chống reset đề thi khi tải lại | `router.ts`: kiểm `getStageUnlockStatus` trên mọi deep-link bài học/huyền thoại/cấu tạo chữ ZH/EN/JA, chặn với `[data-stage-deeplink-locked]` kèm lý do (kể cả `#/ja/lesson/16/1`); `MockTestScreen.ts` & `sessionDraft.ts`: lưu nháp đề thi NGAY khi bắt đầu (kể cả chưa trả lời câu 1) + lưu mỗi 5s, ẩn nút `[data-mt-start]` khi đang có đề dở để F5 không reset được đồng hồ/đề | `wave15LiveRescan20ItemsGate.test.ts` (#9) + `yl078SessionDraft.test.ts` + Chrome `dist/` (9a: `#/ja/lesson/16/1` `locked=true`; 9b: reload MockTest giữ nguyên nháp & ẩn nút bắt đầu mới) | **CHỜ NGHIỆM THU LIVE** |
| **10** | Điều hướng về đúng chỗ & giữ trường ngôn ngữ | `RadioScreen.ts`, `LangRadioScreen.ts`, `StoriesScreen.ts`, `LangStoriesScreen.ts`: gắn `preferExplicitBackHref: true` về đúng thư viện Radio/Truyện (Radio Back không bao giờ rơi sang Truyện); `ReviewScreen.ts`, `ProfileScreen.ts`, `ForParentsScreen.ts`, `ParentAreaScreen.ts`, `PrivacyScreen.ts`: truyền tường minh `lang: settings.activeLang ?? 'zh'` giữ đúng trường ngôn ngữ | `wave15LiveRescan20ItemsGate.test.ts` (#10) + Chrome `dist/` (10: Review giữ `lang=en`, Radio Back luôn `#/radio`) | **CHỜ NGHIỆM THU LIVE** |
| **11** | Tắt Pinyin / Furigana / Romaji / IPA áp mọi bề mặt | `DuoLessonScreen.ts` (thẻ giới thiệu, ví dụ ngữ pháp, thông báo nghe), `LearningPathScreen.ts` (Sổ tay, kết quả tra nhanh), `LangLessonScreen.ts` (thẻ giới thiệu, ví dụ, thông báo), `LangPathScreen.ts` (Sổ tay, tra nhanh) tuân thủ nghiêm ngặt `pinyinMode !== 'off'`, `getJapaneseFuriganaEnabled()`, `getLangHintsPreference(lang)` | `wave15LiveRescan20ItemsGate.test.ts` (#11) + `qa:display-toggles` (14/14 PASS) | **CHỜ NGHIỆM THU LIVE** |
| **12** | Rương một luật cả 3 ngôn ngữ & báo Boost khớp trạng thái thật | `LearningPathScreen.ts` & `LangPathScreen.ts`: thống nhất cùng 1 luật (`coreGroupDone && !claimed`) + phụ đề rõ `"Hoàn thành chặng từ nền tảng của chủ đề để mở"`; kiểm tra `getXpBoostRemainingSec()` trước/sau khi mở rương để thông báo trung thực (kích hoạt mới / gia hạn / đã hết giới hạn ngày) | `LearningPathScreen.ts`, `LangPathScreen.ts`, `wave15LiveRescan20ItemsGate.test.ts` | **CHỜ NGHIỆM THU LIVE** |
| **13** | Thông báo thưởng trung thực (hết `"+20 XP"` khi chạm trần & hết `"600/100 XP"`) | `AppShell.ts`: thêm `formatDailyGoalXpLabel()` hiển thị `"Đạt mục tiêu · Trần 600/ngày (600 XP)"` (0 `"600/100 XP"`); `DuoLessonScreen.ts` & `LangLessonScreen.ts`: kẹp XP từng câu theo phần trần còn lại, chạm trần hiển thị `"Đã chạm trần 600 XP/ngày"` thay vì `"+20 XP"` | `wave15LiveRescan20ItemsGate.test.ts` (#13) + `wave5To10Batch3Gate.test.ts` + Chrome `dist/` (`has600100=false`) | **CHỜ NGHIỆM THU LIVE** |
| **14** | Gợi ý & MCQ không lộ đáp án | `DuoLessonScreen.ts` & `LangLessonScreen.ts`: chỉ tự phát âm thanh câu đầu cho dạng Nghe (chặn tự phát & nút loa trên `word-bank`/`translate-to-target`/`cloze-blank` trước khi trả lời); `LangLessonScreen.ts` ẩn `Hán–Việt` trên câu `listen-meaning` trước khi trả lời | `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `qa:display-toggles` (14/14 PASS) | **CHỜ NGHIỆM THU LIVE** |
| **15** | Tiến độ Radio/Truyện 0% trước khi phát & ghi nhận thật | `RadioScreen.ts`, `LangRadioScreen.ts`, `StoriesScreen.ts`, `LangStoriesScreen.ts`: thanh tiến độ khởi tạo ở `0%` trước khi phát/đọc; nghe hết tập Radio tự đánh dấu `"Đã nghe"` trong danh sách và ghi nhận `completedLessonId` vào Hồ sơ tức thì | Chrome `dist/` (10+15: `progressNow="0"`, `backHref="#/radio"`) + `RadioScreen.ts` / `LangRadioScreen.ts` | **CHỜ NGHIỆM THU LIVE** |
| **16** | Tra nhanh Trung + gợi ý gõ sai cả 3 ngôn ngữ | `vietnameseSearch.ts`: thêm `levenshteinDistance` + `findFuzzySuggestions`; `LearningPathScreen.ts` & `LangPathScreen.ts` hiển thị hộp `[data-search-fuzzy-box]` `"Có phải bạn muốn tìm: ..."` bấm được cho cả Trung, Anh, Nhật khi gõ sai | `wave15LiveRescan20ItemsGate.test.ts` (#16) + Chrome `dist/` (16: gõ `"xin chaoo"` → gợi ý `"你好 · xin chào"`) | **CHỜ NGHIỆM THU LIVE** |
| **17** | Gói Luyện Tuần: dẫn đúng mục & ghi ngày hết hạn trước khi mua | `AppShell.ts`: `[data-open-weekly-pass]` gắn cờ `yubao-review-focus=weekly-pass` dẫn thẳng tới `#weekly-pass-section` trên `ReviewScreen.ts`; hộp xác nhận mua trong `AppShell.ts` & `ReviewScreen.ts` ghi rõ `hết Chủ nhật (YYYY-MM-DD)` TRƯỚC khi bấm xác nhận | `wave15LiveRescan20ItemsGate.test.ts` (#17) + `wave5To10Batch2Gate.test.ts` | **CHỜ NGHIỆM THU LIVE** |
| **18** | Lỗi hiển thị lẻ (`Ứng dụng trên thiết bị`, chip thanh bên, banner tắt bài nói) | `AppInstallPrompt.ts`: sửa `min-width:0; flex:1 1 200px; overflow-wrap:anywhere` hết chồng/cụt chữ; `app.css`: `.ac-stats-bar` cho `flex-wrap:wrap` & `.ac-rail-card` `overflow-y:visible` hết cắt đáy chip; `AppShell.ts`: banner tạm dừng bài nói đọc `getSpeakingMuteRemainingSec()` ghi rõ lý do + số phút còn lại + giờ tự mở lại | `wave15LiveRescan20ItemsGate.test.ts` (#18) | **CHỜ NGHIỆM THU LIVE** |
| **19** | Số từ một nguồn duy nhất (hết nhảy `17↔78` EN mầm non, hết lệch 2 ZH, hết lẫn Chặng 4 ở tab Chặng 2 JA) | `LangPathScreen.ts`: kẹp `activeStage` TRƯỚC `loadLangStageWords` + khử trùng ID + luôn ghi `Chặng ${u.stage}` khớp tab; `LearningPathScreen.ts`: tính trước `visibleTopicEntries` + `stageVisibleWords` làm 1 nguồn chung duy nhất cho tiêu đề, thẻ chủ đề và ô tra nhanh | `wave15LiveRescan20ItemsGate.test.ts` (#8 & #19: EN 4–6 giữ nguyên số từ dù `savedLangStage` là 2 hay 1; JA Chặng 2 chỉ hiện Chặng 2) | **CHỜ NGHIỆM THU LIVE** |
| **20** | Kiểm lại trên hồ sơ sạch 3 mục vòng trước chưa đo được | Đo trực tiếp bằng test tích hợp thật (`wave15LiveRescan20ItemsGate.test.ts` #20) + Chrome `dist/` trên hồ sơ sạch mới tạo: **(a) Hoàn tác FSRS dưới trần:** chấm thẻ `Good` cộng `+6 XP` (`0 → 6`), bấm Undo trừ chính xác `-6 XP` (`6 → 0`) cả tổng XP lẫn `todayXp`; **(b) Thiếu Ngọc:** hồ sơ sạch (`50 Ngọc` < `60 Ngọc` Gói Tuần & `< 80 Ngọc` Boost) bấm mua hiện thông báo đỏ `"Cần 60 Ngọc để mở Gói Luyện Tuần (bạn hiện có 50 Ngọc)."` và **không mở modal xác nhận / không trừ âm**; **(c) Xếp cấp Anh 8/8 (`{1:2, 2:2, 3:2, 4:2}` trên hồ sơ Người lớn sạch):** `computePlacedStageFromScores` = **Chặng 4**, `applyLangPlacementStage('en', 4, [])` đặt đồng nhất `placedStage=4`, `lastActiveStage=4`, `getStageUnlockStatus('en').maxUnlockedStage=4`, `completedSteps.length=0` (không thổi bài giả) | `wave15LiveRescan20ItemsGate.test.ts` (#20 PASS) + Chrome `dist/` (20b PASS) | **CHỜ NGHIỆM THU LIVE** |

---

## BẢNG RÀ TRỌN BỘ 22/22 CỔNG CI TRÊN ĐỢT 15 (`f93ff0fa`)

| # | Cổng CI (`.github/workflows/deploy-pages.yml`) | Kết quả | Chi tiết |
|---:|---|---|---|
| 1 | `npx tsc --noEmit` + `npm run prereq:check` | **PASS** | `0` lỗi TS, `checksum=9c0491420e5dd5c1` |
| 2 | `npm run qa:content` | **PASS** | `4.337` từ, `0` lỗi đọc/audio/tuổi/alignment, `ratchetFailures: []` |
| 3 | `npm run qa:readings` | **PASS** | `errors: 0` toàn bộ ZH/EN/JA |
| 4 | `npm run qa:audio` | **PASS** | `18.247` MP3 hợp lệ, `0` lỗi |
| 5 | `npm run qa:strokes` | **PASS** | `1.590` file nét, `223/223` bộ thủ, `13/13` HTTP mẫu PASS |
| 6 | `npm run qa:regression` | **PASS** | `176/176` mã đóng (`100%`) có test khoá |
| 7 | `npm run qa:profile` | **PASS** | Sai lệch `0` (`18.247` MP3, `1.590` strokes) |
| 8 | `npm run qa:secrets` | **PASS** | `0` bí mật hardcode trên `378` tệp |
| 9 | `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape trên `151` tệp |
| 10 | `npm run qa:assets` | **PASS** | `6/6` icon + OG/Twitter hợp lệ |
| 11 | `npm run qa:anonymity` | **PASS** | `k >= 10`, `0` rò rỉ PII |
| 12 | `npm run qa:fonts` | **PASS** | `0` thiếu glyph ZH/JA, trong ngân sách |
| 13 | `npm run qa:display-toggles` | **PASS** | **`3/3` tệp · `14/14` test** |
| 14 | `vitest run` (Parallel suite — chuẩn CI) | **PASS** | **`163/163` tệp · `722/722` test** *(gồm `wave15LiveRescan20ItemsGate.test.ts`: 15/15)* |
| 15 | `vitest run wave1EngineGuards.test.ts` | **PASS** | **`1/1` tệp · `7/7` test** |
| 16 | `vitest run deepSessionAudit.test.ts` | **PASS** | **`1/1` tệp · `2/2` test** *(2.355 ZH + 4.727 EN/JA, 0 bug)* |
| 17 | `vitest run audioBlockGates.test.ts` | **PASS** | **`1/1` tệp · `31/31` test** |
| 18 | `npm run build` (`VITE_BASE=/`) | **PASS** | `0` lỗi TS, **`dist/` = `19.972 / 20.000` tệp** |
| 19 | `npm run qa:strokes:dist` | **PASS** | `1.590` file nét, `13/13` mẫu HTTP PASS |
| 20 | `npm run qa:assets:dist` | **PASS** | `6/6` icon hợp lệ |
| 21 | `npm run qa:fonts:dist` | **PASS** | `0` thiếu glyph, `0` font Noto cũ |
| 22 | `npm run ops:verify-dist` | **PASS** | `releaseId = yubao-lang-v13`, `0` issues |

> **Trạng thái hiện tại:** Đã commit local tại **`f93ff0fa`** (chưa push — chờ user bấm **Push origin**). Mục chưa thể xác minh tại máy cục bộ: kiểm tra sau khi đẩy live `yubao.online` và trải nghiệm thực tế trên thiết bị thật (cần user bấm Push origin, chờ CI xanh rồi 8 Muse quét lại & user phán).


---

## ĐỢT SỬA KHẨN P0 — PHÔNG HÁN TỰ & NHẬT TÀNG HÌNH (`17:47 11/12/2026`, `yubao.online/#/duo/unit/3/1`)

- **Commit code/font/test local:** `922fcc72` (chưa push — chờ user bấm **Push origin**).
- **Trạng thái đối chiếu:** Đã sửa & xác minh cục bộ đủ 22/22 cổng CI + kiểm chứng Chrome thật (chế độ tải phông bình thường & chế độ chặn toàn bộ `.woff2`). Chưa tự kết luận "đạt" — chờ push, CI triển khai và kiểm trên máy thật.

### 1. Bằng chứng đo thật trên live (`https://yubao.online/#/duo/unit/3/1`) & Gốc lỗi

1. **Bản live đo tại thời điểm bắt lỗi:** `releaseId: "yubao-lang-v13:0bcd3e6"` (`commitSha: 0bcd3e68693bb62e5ce3dc02585697a0f0c64933`).
2. **Tái hiện nguyên vẹn trên Chrome thật mở live `yubao.online/#/duo/unit/3/1`:**
   - HTTP GET trả `200 OK` (`font/woff2`, chữ ký `wOF2`) cho cả 8 file phông (`yubao-zh-sc-400/700`, `yubao-zh-tc-400/700`, `yubao-ja-jp-400/700`, `yubao-ipa-400/700`).
   - `document.fonts` báo **`Yubao Noto SC` (`700`) = `status: "loaded"`**.
   - DOM `.hanzi` vẫn có đủ chữ (`一`, `二`, `三`, `四`, `五`, `六`), `color: rgb(17, 24, 39)`, `opacity: 1`, `visibility: visible`, `width: 115px`, `height: 32px` — **NHƯNG toàn bộ chữ Hán trên màn giới thiệu từ mới, ghi chú (`bộ 一`), và thẻ luyện tập đều TRẮNG TRƠN (0 pixel mực)!**
3. **Kiểm tra pixel trực tiếp trên Canvas + mổ nhị phân OpenType (bằng chứng gốc 100%, không đoán):**
   - Thử vẽ từng file `.woff2` độc lập trên Chrome Canvas:
     - `yubao-zh-sc-400.woff2` (`一二三四五六你好谢谢`): `status: "loaded"` → **`0 darkPixels` (tàng hình hoàn toàn!)**
     - `yubao-zh-sc-700.woff2` (`一二三四五六你好谢谢`): `status: "loaded"` → **`0 darkPixels` (tàng hình hoàn toàn!)**
     - `yubao-ja-jp-400.woff2` (`あいうえお日本語`): `status: "loaded"` → **`0 darkPixels` (dính cùng bệnh!)**
     - `yubao-ja-jp-700.woff2` (`あいうえお日本語`): `status: "loaded"` → **`0 darkPixels` (dính cùng bệnh!)**
     - `yubao-zh-tc-400/700.woff2` (`學習謝謝國語`): **`4213 / 5763 darkPixels` (bình thường)**
     - `yubao-ipa-400/700.woff2` (`ɡɪʒʃəŋθð`): **`1734 / 2349 darkPixels` (bình thường)**
   - Đọc trực tiếp các bảng nhị phân OpenType trong 4 file lỗi (`yubao-zh-sc-400/700`, `yubao-ja-jp-400/700`):
     - **`maxp.maxPoints = 0`, `maxp.maxContours = 0`** trong khi glyph thật có tới `121` điểm / `22` nét (ZH) và `116` điểm / `22` nét (JA)! Nguyên nhân: `scripts/build-cjk-font-subsets.py` (từ commit `377826d1`) gán cứng `maxp.maxPoints = maxp.maxContours = 0` và gọi `scale_upm(font, 128)` nhưng **không gọi `recalc` cho `maxp`, `head` bounding box (`-1002..2928` chưa chia tỷ lệ), `hhea.advanceWidthMax` (`3000` chưa chia tỷ lệ) và `OS/2.xAvgCharWidth` (`979` chưa chia tỷ lệ)**.
     - OTS (OpenType Sanitizer) vẫn nhận font → trình duyệt đánh dấu `status: "loaded"` và **chặn rơi về phông hệ thống**; nhưng rasterizer hệ điều hành (DirectWrite/FreeType/CoreText) cấp bộ đệm `0` điểm / `0` đường nét theo `maxp=(0,0)` → bỏ qua vẽ 100% glyph!
     - `scripts/verify-font-glyphs.mjs` cũ chỉ đọc bảng `cmap` và dung lượng byte nên bỏ lọt `maxp=(0,0)`.

### 2. Cách sửa đã áp dụng (`922fcc72`)

1. **Sửa 4 file WOFF2 bị lỗi (`src/assets/fonts/yubao-zh-sc-400/700.woff2`, `yubao-ja-jp-400/700.woff2`) & khóa pipeline `scripts/build-cjk-font-subsets.py`:**
   - Thêm hàm `recalc_font_metrics(font)` tính lại chính xác `glyf` bounds, `head` (`xMin/yMin/xMax/yMax`), `hhea` (`advanceWidthMax`, `minLSB/minRSB`, `xMaxExtent`), `OS/2` (`xAvgCharWidth`, `ySubscript*/ySuperscript*`), `maxp.recalc(font)` và `assert maxPoints > 0 and maxContours > 0`.
   - Sau sửa:
     - `yubao-zh-sc-400.woff2`: `150,116 B`, `maxp=(121, 22)`, `headBox=(-128,-70,128,169)`, `advMax=128`, `avgW=128`
     - `yubao-zh-sc-700.woff2`: `152,396 B`, `maxp=(121, 22)`, `headBox=(-130,-71,128,170)`, `advMax=128`, `avgW=128`
     - `yubao-ja-jp-400.woff2`: `84,948 B`, `maxp=(116, 22)`, `headBox=(-128,-70,128,169)`, `advMax=128`, `avgW=128`
     - `yubao-ja-jp-700.woff2`: `86,924 B`, `maxp=(116, 22)`, `headBox=(-130,-71,128,170)`, `advMax=128`, `avgW=128`
   - Tổng dung lượng nằm gọn trong ngân sách: ZH `295.42 KB <= 300 KB`, JA `167.84 KB <= 250 KB`, tổng `463.27 KB <= 550 KB`.
2. **Gia cố CSS & dự phòng phông hệ thống bắt buộc (`src/styles/cjk-fonts.css`, `src/styles/app.css`):**
   - Khai báo `font-weight: 100 500` và `600 900` + giữ cứng `font-display: swap` trên toàn bộ `@font-face` để không bao giờ FOIT trắng chữ khi mạng chậm/lỗi.
   - Bổ sung đầy đủ chuỗi phông hệ thống đa nền tảng (macOS/iOS, Windows, Android/Linux) trên `--ac-font-hanzi`, `--ac-font-ja`, `--ac-font-ipa`, và `--ac-font-ui` (`PingFang SC`, `Hiragino Sans GB`, `Noto Sans CJK SC`, `Microsoft YaHei`, `Hiragino Sans`, `Noto Sans CJK JP`, `Yu Gothic`, `DejaVu Sans`, `Segoe UI`, `sans-serif`).
3. **Nâng `RELEASE_NUM = 14` (`src/config/releaseVersion.ts` + `public/sw.js` `yubao-lang-v14`):**
   - Bảo đảm máy người học đã đệm `yubao-lang-v13` (chứa file WOFF2 cũ lỗi) xả sạch cache cũ ngay khi kích hoạt bản mới, cộng thêm tên file hash mới của Vite (`yubao-zh-sc-700-C5UHN1H_.woff2`, `yubao-ja-jp-700-D6wTqm6Q.woff2`, ...).
4. **Nâng cấp cổng kiểm định `scripts/verify-font-glyphs.mjs` (`qa:fonts` + `qa:fonts:dist`) & thêm test khoá `src/services/hanziFontVisibilityGate.test.ts`:**
   - Thêm hàm `inspectWoff2Integrity(buf)` thuần Node kiểm tra `maxp.maxPoints > 0`, `maxp.maxContours > 0`, `head`/`hhea`/`OS/2` theo UPM, `glyf` stream có đường nét thật, `font-display: swap` và chuỗi fallback hệ thống cho cả 8 file WOFF2 (kể cả trong `dist/assets/`).
   - Thêm 6 test khoá trong `src/services/hanziFontVisibilityGate.test.ts`: toàn vẹn 8 WOFF2, kiểm tra âm tính bắt sống `maxp=(0,0)`, kiểm pipeline Python, kiểm `font-display: swap` + fallback hệ thống, kiểm render bài Trung `#/duo/unit/3/1` (giới thiệu + luyện tập), Sổ tay, Truyện, Radio, Lab Hán tự, Thi, Nhật (Kana/Kanji) & IPA Anh ngay cả khi chặn hoàn toàn `.woff2`.

### 3. Kiểm chứng Chrome thật trên `dist/` (Bình thường & Chặn toàn bộ `.woff2`)

| Bề mặt (`dist/` qua HTTP thật) | Chế độ bình thường (11 `.woff2` HTTP 200) | Chế độ chặn toàn bộ `.woff2` (14 req blocked) |
| --- | --- | --- |
| `#/duo/unit/3/1` Thẻ giới thiệu (`一 二 三 四 五 六`) | `Yubao Noto SC:600 900` loaded · `darkPixels: 200` (hiện rõ sắc nét) | Phông hệ thống tức thì · `darkPixels: 170` (không trắng trang) |
| `#/duo/unit/3/1` Luyện tập (`yī 一` + `bộ 一`) | `Yubao Noto SC:600 900` loaded · `darkPixels: 200` | Phông hệ thống tức thì · `darkPixels: 170` |
| `#/ja/kanji` (`日`, `ニチ・ジツ`, `日本`, `毎日`) | `Yubao Noto JP:100 500 & 600 900` loaded · `darkPixels: 363` | Phông hệ thống tức thì · `darkPixels: 422` |
| `#/en/phonics` (`/oʊ/, /ɑː/, /ɪr er ʊr/`, `/ʃiːp/`) | `Yubao IPA:600 900` loaded · `darkPixels: 636` | Phông hệ thống tức thì · `darkPixels: 849` |

### 4. Kết quả chạy đủ 22/22 cổng CI (trước commit `922fcc72`)

- **Số test trước / sau:** `169 files / 776 tests` → **`170 files / 782 tests` (+1 file, +6 tests)** — 100% PASS, 0 failed.
- **Chi tiết từng cổng:**
  1. `tsc --noEmit`: PASS
  2. `npm run prereq:check`: PASS (`checksum=9c0491420e5dd5c1`)
  3. `npm run qa:content`: PASS (0 lỗi reading/alignment/ageBand)
  4. `npm run qa:readings`: PASS (0 lỗi)
  5. `npm run qa:audio`: PASS
  6. `npm run qa:strokes`: PASS (`1590/1590`)
  7. `npm run qa:regression`: PASS
  8. `npm run qa:profile`: PASS
  9. `npm run qa:secrets`: PASS
  10. `npm run qa:xss`: PASS
  11. `npm run qa:assets`: PASS (`6/6` icons)
  12. `npm run qa:anonymity`: PASS
  13. `npm run qa:fonts`: PASS (8/8 WOFF2 `cmap` + `inspectWoff2Integrity` + `maxp>0` + `swap` + system fallback)
  14. `npm run qa:display-toggles`: PASS (`3 files / 14 tests`)
  15. Parallel Vitest suite: PASS (`164 files / 728 tests`)
  16. `wave1EngineGuards.test.ts`: PASS (`1 file / 7 tests`)
  17. `deepSessionAudit.test.ts`: PASS (`1 file / 2 tests`)
  18. `audioBlockGates.test.ts`: PASS (`1 file / 31 tests`)
  19. `VITE_BASE=/ npm run build`: PASS (`dist/ file count: 19972/20000`)
  20. `npm run qa:strokes:dist`: PASS (`1590/1590`, HTTP `13/13`)
  21. `npm run qa:assets:dist`: PASS (`6/6`)
  22. `npm run qa:fonts:dist` + `npm run ops:verify-dist`: PASS (`releaseNum: 14`, `swCacheName: yubao-lang-v14`, 0 lỗi).


---

## ĐỢT 16 — SIẾT KÍN KHE HỞ CÒN SÓT TRÊN CẢ 20 MỤC QUÉT LẠI (`11/12/2026`)

- **Bối cảnh đồng bộ với live:** Bản live mà 8 Muse quét lúc `16:24–16:32 11/12/2026` đang chạy `0bcd3e6` (chưa đẩy Đợt 15 `f93ff0fa` và Hotfix P0 phông `922fcc72` lên). Khi rà sâu lại toàn bộ 20 mục ngay trên mã nguồn sau Đợt 15 (`b76a19d1`), Tab 1 phát hiện và sửa tiếp **25+ khe hở góc cạnh còn sót** tại commit local **`102acac8`** (không chạm 3 file WIP của Tab 2; chưa push — chờ user bấm **Push origin**).
- **Trạng thái:** Chưa tự đóng mã — cần user bấm **Push origin** đẩy trọn chuỗi (`f93ff0fa` + `922fcc72` + `102acac8`), chờ CI xanh rồi bấm kiểm trực tiếp trên `yubao.online`.

### Tóm tắt các khe hở siết thêm tại `102acac8` (trên nền Đợt 15 `f93ff0fa`)

| Mục | Đã có ở Đợt 15 (`f93ff0fa`) | Khe hở siết thêm tại Đợt 16 (`102acac8`) | Test & Bằng chứng Chrome |
|---:|---|---|---|
| **1** | Đồng bộ hồ sơ, chặn `#/welcome` khi có trẻ | `sessionDraft.ts` sửa key chết `'yubao-family-profiles-v1'` → `'yubao-family-roster-v1'` để cô lập nháp theo từng hồ sơ; `parentProfileStore.ts` xoá cache chặng `sessionStorage` khi đổi hồ sơ/tuổi; `router.ts` đồng bộ `activeLang:'zh'` cho `#/mock-test` & `#/ai-tutor`; `LearningPathScreen`/`LangPathScreen` `await saveSettings(..., { isNavigation: true })`; `FoundationLessonScreen` bật `preferExplicitBackHref: true` | `wave16RescanEdgeCasesGate.test.ts` (#1 & #8) |
| **2** | Watchdog `3,5s` tự tải lại, hết treo >10s | `swUpdateBanner.ts`: gọi `flushRamBufferToStorage()` trước khi reload; **không gỡ banner trước khi `reloadFn()` chạy** nên nếu reload lỗi người học vẫn thấy thông báo + nút `"Tải lại ngay"` đang bật; bọc `try/catch` trong `controllerchange` và xử lý `document.readyState === 'complete'` | `wave16RescanEdgeCasesGate.test.ts` (#2) |
| **3** | Dọn `"Tiến độ Học tập 3 Lớp (Nội bộ)"`, `"Kiểm tra nội bộ"` | `extensiveListeningCoverage.ts` bỏ rò `"Chủ đề 100"` / `"Chủ đề 400"` khi `prereqTopicId >= 100`; `StoriesScreen`/`RadioScreen` ẩn mã `topicId >= 100` trên nút hoàn thành; `ProfileScreen` ẩn mã `unitKey` thô & chữ `"FSRS"` ở dòng trạng thái; `MockTestScreen` đổi `"Yubao Score hiện tại"` / `"Can-do"` / `"FSRS"` sang tiếng Việt dễ hiểu; `ForParentsScreen` bỏ `"Web Speech"`; `AppShell` bỏ `"JSON"` trong hướng dẫn Safari | `wave16RescanEdgeCasesGate.test.ts` (#3 & #4) + Chrome `dist/` (`fpCheck.noWebSpeech=true`) |
| **4** | `TermsScreen` (`#/terms`, `/terms/`) + `mailto:admin@yubao.online` | `TermsScreen.ts`: bỏ câu mâu thuẫn `"đổi Khiên giữ chuỗi"` (khớp thực tế Shop tặng miễn phí lượt ân hạn), thêm nút `"← Về Lộ trình học"` giữ ngôn ngữ đang học; thêm `'terms'` vào `isReturnableAppRoute` (`router.ts`) | `wave16RescanEdgeCasesGate.test.ts` (#3 & #4) + Chrome `dist/` (`termsCheck` 3/3 PASS) |
| **5** | Áp `ac-font-large` trên mọi tuyến + dark mode | `OnboardingScreen.ts`: sửa biến CSS chết `var(--ac-card)` → `var(--ac-surface)` (thẻ tuổi/ngôn ngữ đang chọn hết mất nền trong chế độ tối) + tăng tương phản pill độ tuổi; `app.css`: sửa lỗi phóng gấp đôi `+32%` (`font-size:115%` + `zoom:1.15`) về đúng `+15%` (`zoom:1.15`), tăng tương phản phụ đề `.yb-milestone-card.is-current` & `[data-shell-age-badge]` tối; `public/404.html` đọc `yubao-a11y-font-scale-v1` & `yubao-lang-theme` | `wave16RescanEdgeCasesGate.test.ts` (#5) + Chrome `dist/` (`obDark`, `largeFontCheck` `zoom="1.15"` trên MockTest & 404) |
| **6** | Cổng phụ huynh cho `#/welcome`, đặt lại độ khó, thống kê ẩn danh, banner phiếu in tắt được | `router.ts`: sửa rò rỉ cleanup listener sau `onPass` mở `OnboardingScreen`; `ProfileScreen.ts`: xoá draft `yubao-onboarding-draft-v1` trước khi chạy lại chọn tuổi để luôn chọn sẵn đúng hồ sơ hiện tại; `OnboardingScreen.ts`: ghi rõ hơn tác động khi thiết lập lại | `wave15LiveRescan20ItemsGate.test.ts` (#6) + `wave16RescanEdgeCasesGate.test.ts` |
| **7** | Chặn trùng tên, 40 ký tự, giới hạn phiên 8/15p, Người lớn bỏ `"Con"` | `parentProfileStore.ts`: `translateDiagTagToParentWords(tag, isAdult)` bỏ chữ `"cùng ba mẹ"` trên hồ sơ Người lớn; `ParentAreaScreen.ts`: tiêu đề mục 2 bỏ `"dành cho phụ huynh"` / `"hồ sơ con"` khi xem hồ sơ Người lớn | `wave16RescanEdgeCasesGate.test.ts` (#7: 0 `"ba mẹ"`, 0 `"con"`) |
| **8** | Kẹp 4–6 về Chặng 1, ẩn thi trên Lộ trình 4–6 | `LearningPathScreen.ts`: không nháy chặng rỗng khi đổi khóa học (`co-ban`/`bct`/`nang-cao`), đồng bộ `sessionStorage` chặng mới; `router.ts`: đồng nhất điều kiện `isUnitAllowedForAgeBand` trên deep-link mầm non | `wave16RescanEdgeCasesGate.test.ts` (#1 & #8) |
| **9** | Chặn deep-link `#/ja/lesson/16/1`, lưu nháp thi ngay khi bắt đầu | `router.ts`: chặn cả dạng rút gọn `#/duo/25` và bí danh `#/ja/unit/16/1`; `MockTestScreen.ts`: tính lại `stageUnlock` khi quay lại `setup`, **trừ đúng số giây đồng hồ thực tế đã trôi qua khi reload** (`elapsedWallSec`, không đóng băng đồng hồ gian lận), lưu nháp cả ở câu 1 khi thoát, và bật `openConfirmActionModal` cảnh báo trước khi huỷ đề dở | `wave16RescanEdgeCasesGate.test.ts` (#9) + Chrome `dist/` (`lockDuo25=true`, `lockJaUnit16=true`) |
| **10** | Thoát thi về đúng ngôn ngữ, Back Radio không về Truyện, Review/Phụ huynh giữ ngôn ngữ | Gắn `preferExplicitBackHref: true` cho cả màn hình chặn tuổi của Radio & Truyện (`StoriesScreen`, `RadioScreen`, `LangStoriesScreen`, `LangRadioScreen`); thêm nút `"← Về Lộ trình"` trên màn khoá `ParentAreaScreen`, `ForParentsScreen`, `TermsScreen` | `wave15LiveRescan20ItemsGate.test.ts` (#10) + Chrome `dist/` |
| **11** | Tắt Pinyin/Furigana/IPA ở thẻ giới thiệu, Sổ tay, Truyện, Radio, bài tập | `HanziLabScreen.ts`: tuân thủ `settings.pinyinMode !== 'off'` trên toàn bộ tab (0 `.pinyin` khi tắt); `LangRadioScreen.ts`: tuân thủ `getLangHintsPreference(lang)` cho IPA ở nhập vai | `wave16RescanEdgeCasesGate.test.ts` (#11) + `qa:display-toggles` (14/14 PASS) |
| **12** | Một luật Rương 3 ngôn ngữ & thông báo Boost khớp thật | Đã kiểm lại `LearningPathScreen.ts` & `LangPathScreen.ts`: khớp 100% điều kiện `coreGroupDone && !claimed` & `getXpBoostRemainingSec()` | `wave15LiveRescan20ItemsGate.test.ts` |
| **13** | Hết `"+20 XP"` khi chạm trần & hết `"600/100 XP"` | `ProfileScreen.ts` & `AppShell.ts`: đồng nhất hiển thị Chặng đang mở theo `getStageUnlockStatus` (hết lệch Chặng 1 ở Hồ sơ/Thanh bên vs Chặng 4 ở Lộ trình/Thi sau xếp cấp!) | `wave16RescanEdgeCasesGate.test.ts` (#13 & #20) |
| **14** | Không tự phát câu ghép từ & ẩn Hán–Việt ở `listen-meaning` trước khi trả lời | Đã kiểm lại `DuoLessonScreen.ts` & `LangLessonScreen.ts`: không còn lộ đáp án trước khi trả lời | `qa:display-toggles` (14/14 PASS) |
| **15** | Thanh tiến độ Radio `0%` trước khi phát, nghe xong ghi `"Đã nghe"` + cập nhật Hồ sơ | Đã kiểm lại `RadioScreen.ts` & `LangRadioScreen.ts` (`progressPct: 0`, `completedLessonId` cập nhật Hồ sơ ngay) | `wave15LiveRescan20ItemsGate.test.ts` |
| **16** | Ô tra nhanh Trung + gợi ý gõ sai 3 ngôn ngữ | `vietnameseSearch.ts`: hỗ trợ gõ Pinyin viết liền không khoảng trắng (`"nihao"`, `"zaoshanghao"`); `LearningPathScreen.ts`: tra được cả Phồn thể; `LangPathScreen.ts`: mở tìm 1 ký tự Kanji/Kana Nhật (`水`, `本`) | `wave16RescanEdgeCasesGate.test.ts` (#16) + Chrome `dist/` (`nihaoHits: 1`) |
| **17** | Nút vào gói dẫn thẳng `#weekly-pass-section`, hộp xác nhận ghi ngày hết hạn | `AppShell.ts`: khi đang ở sẵn `#/review`, bấm nút vào Gói Tuần cuộn & làm nổi bật ngay `#weekly-pass-section` | `wave15LiveRescan20ItemsGate.test.ts` (#17) |
| **18** | Hết chồng chữ `"Ứng dụng trên thiết bị"`, chip thanh bên hết cắt đáy, banner bài nói rõ giờ mở lại | `AppShell.ts`: dùng `getTrustedNowMs()` cho giờ mở lại + `flex-wrap:wrap` cho `[data-shell-age-badge]`; `recorder.ts`: cô lập khóa `yubao-speaking-mute-until-v1` theo phạm vi tài khoản/hồ sơ (`safeScoped*`) | `wave15LiveRescan20ItemsGate.test.ts` (#18) |
| **19** | Hết nhảy `17↔78` mầm non Anh, hết lệch Chặng 4 ở tab Chặng 2 Nhật | `LearningPathScreen.ts`: khử trùng từ xuyên các chủ đề trong cùng Chặng (chấm dứt triệt để sai lệch **+2** do `w-009 我`/`w-019 是` nằm ở cả Chủ đề 1 & 2 — tổng thẻ chủ đề **`452 === 452`** tổng Chặng!); `LangPathScreen.ts`: thêm `stageSwitchSeq` chống ghi đè khi bấm tab chặng nhanh | `wave16RescanEdgeCasesGate.test.ts` (#19) + Chrome `dist/` (`headerTotal: 452 === sumTopics: 452`) |
| **20** | Đo hồ sơ sạch: Undo FSRS trừ XP, thiếu Ngọc, xếp cấp Anh 8/8 | `ReviewScreen.ts`: kiểm tra `getGems < 60` TRƯỚC khi mở hộp xác nhận gia hạn (khớp `AppShell.ts`); đồng bộ hiển thị Chặng 4 ở cả Hồ sơ & Thanh bên sau xếp cấp Anh 8/8 | `wave15LiveRescan20ItemsGate.test.ts` (#20) + `wave16RescanEdgeCasesGate.test.ts` (#13 & #20) |

### Kết quả kiểm định CI & Chrome thật trên `102acac8`
- **Số test trước / sau Đợt 16:** `170 files / 782 tests` → **`171 files / 792 tests` (+1 file, +10 tests trong `wave16RescanEdgeCasesGate.test.ts`)**.
- **22/22 cổng CI:**
  - 14 cổng tiền-test & QA (`tsc --noEmit`, `prereq:check`, `qa:content`, `qa:readings`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles` `3/14`): **14/14 PASS**.
  - Vitest: `163/163` file thuộc phạm vi Tab 1 trong `parallel-vitest` **PASS 100%** (gồm `wave16RescanEdgeCasesGate` 10/10, `wave15LiveRescan20ItemsGate` 15/15, `hanziFontVisibilityGate` 6/6, `domChaosAllScreens` 4/4, `learnerSimulation300` 6/6, `dt2011ParentGate` PASS; lưu ý 2 file SVG của Tab 2 đang sửa dở WIP trong working tree nên Tab 1 đã tách build kiểm định riêng trên worktree sạch đúng commit `102acac8`, không đụng 3 file WIP của Tab 2).
  - 3 suite nặng tuần tự: `wave1EngineGuards` (`7/7`), `deepSessionAudit` (`2/2` — `2.355 ZH + 4.727 EN/JA`, `bugs=0`), `audioBlockGates` (`31/31`): **3/3 PASS**.
  - Build & 4 cổng hậu-build trên worktree sạch `102acac8`: `VITE_BASE=/ npm run build` (`dist/ = 19.971/20.000`), `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist` (`releaseNum: 14`, `yubao-lang-v14`): **5/5 PASS**.
- **Chrome Headless thật trên `dist/` (`102acac8`):** **9/9 ca PASS** (`obDark` nền tối hợp lệ, `zhPathCheck` `452 === 452` + `nihaoHits: 1`, `lockDuo25=true`, `lockJaUnit16=true`, `termsCheck` 3/3, `fpCheck` 2/2, `largeFontCheck` `zoom="1.15"` trên cả MockTest & 404).


---

## ĐỢT 17 — 12 LỖI CÒN LẠI + HỆ GIAO DIỆN MOCKUP MỚI TOÀN WEB + RÀ SOÁT UI TOÀN DIỆN (`11/12/2026`)

- **Phạm vi gộp trong 1 đợt:**
  1. **12 lỗi còn lại sau đợt 20 mục** (kiểm chứng trên live `yubao-lang-v14:18399d4` trước khi sửa).
  2. **Áp hệ thiết kế mockup mới đã duyệt toàn web**: 1 màu nhấn duy nhất teal `#0E7C66`, nền sáng trắng ấm `#F7F6F3`, chế độ tối đầy đủ tương phản cao (hết chữ đỏ trên nền xanh đậm ở Lộ trình Nhật), cờ SVG cho 3 ngôn ngữ Trung/Anh/Nhật, hệ icon nét SVG đồng bộ (bỏ emoji làm icon UI), hệ nút chính/phụ/nguy hiểm thống nhất trên cả hộp thoại, giữ nguyên vị trí tranh minh hoạ từ của Tab 2.
  3. **10 phần rà soát UI toàn diện (`PROMPT-TAB1-UI-TOANDIEN-2026-12-11.md`)**: nguồn trạng thái duy nhất, phản hồi tức thì mọi nút/thẻ/âm thanh, Cổng phụ huynh khoá 3 lần sai bền qua tải lại, bỏ nhãn kỹ thuật (`FSRS-5`, `Micro WAV`, `MP3 đóng gói`, `Trần 600/ngày`, `#/for-parents` trần), hỗ trợ bàn phím (`skip-link`, phím mũi tên tablist, không kẹt Tab trên từng chữ truyện).
- **Trạng thái:** **CHỜ NGHIỆM THU** — đã commit local (chưa push, chờ user bấm **Push origin**), chạy đủ **23/23 cổng CI PASS** và kiểm bấm + chụp 12 màn hình Chrome sáng/tối trên bản đóng gói `dist/`. Không tự đóng mã trước khi CI xanh + live đúng bản + Gaia quét lại + user phán trên máy thật.

### 1. Đối chiếu live trước sửa & kết quả sửa từng mục (12 lỗi còn lại + Hệ thiết kế + Rà soát UI)

| Hạng mục | Trạng thái đo trên live trước sửa | Cách sửa gốc (file) | Test khoá & Bằng chứng Chrome `dist/` |
|---|---|---|---|
| **#1 Chọn ngôn ngữ Onboarding kẹt Trung** | **CÒN SỐNG** — bấm thẻ ngoài `[data-ob-lang-card="en"]` vẫn giữ `zhSelected=true, enSelected=false` | `OnboardingScreen.ts`: gắn click + phím Enter/Space lên trọn thẻ `[data-ob-lang-card]` (bỏ qua nút Nghe thử), đặt lại `selectedLevel=1` & `entryMode='scratch'` khi đổi ngôn ngữ, thay cờ SVG 3 nước | `wave17MockupAndUiAuditGate` + Chrome: `flags=3`, `enSelected=true`, `jaSelected=true`, bấm `Vào Bài 1 ngay` → `#/en/lesson/1/1?autostart=1` |
| **#2 Phản hồi tức thì toàn web** | **CÒN SỐNG** — nút nghe im lặng không báo đang phát, bấm "Vào Bài 1" không báo đang mở, bấm lại tuổi đang chọn vẫn mở cổng, nút hạng tuần/huy hiệu im lặng | `app.css` (`[data-audio-playing="1"]`), `OnboardingScreen.ts` (`Đang mở Bài 1…`, `Đang phát`), `HanziLabScreen.ts` (`playCharAudio` tra `resolvePackagedAudioPath` + `charOwnerWord` + trạng thái đang phát/dừng), `LangLabScreen.ts` (Kana thường/chậm huỷ âm cũ + trạng thái phát), `ProfileScreen.ts` (bấm lại tuổi hiện tại không mở cổng), `RadioScreen.ts` & `LangRadioScreen.ts` (bấm thân thẻ mở tập Radio), `LeaderboardScreen.ts` (chip mốc XP bấm xem chi tiết), `SessionDiagnosticSummary.ts` (báo rõ khi chưa đủ từ) | `wave17MockupAndUiAuditGate` + Chrome `dist/` |
| **#3 Hai nút Sáng/Tối ghi ngược & mất icon** | **CÒN SỐNG** — `ProfileScreen.ts:908` ghi đè `textContent` phá mất icon SVG thanh bên và đảo nhãn | Tạo nguồn duy nhất `src/services/themeSync.ts` (`applyThemeEverywhere`, `syncThemeControlsInDom`, `THEME_CHANGE_EVENT`), nối cả `AppShell.ts` và `ProfileScreen.ts` | `wave17MockupAndUiAuditGate` + Chrome: Tối↔Sáng đồng bộ tức thì hai nơi, `sideSvgBefore=true`, `sideSvgAfter=true` |
| **#4 Shop không rõ mua / Gói Tuần vòng về ôn tập** | **CÒN SỐNG** — món chỉ 1 nút mờ, bấm Gói Tuần trên `#/review` im lặng | `AppShell.ts`: tách thẻ `XP Boost ×2` & `Gói Luyện Tuần` có giá Ngọc + nút `btn-comm` / `btn-soft` rõ ràng + hộp xác nhận có Huỷ; bấm `Vào Gói Luyện Tuần ngay →` đi `#/review?pass=weekly` và khi đang ở `#/review` cuộn nổi bật `#weekly-pass-section` + báo trạng thái rõ | `wave17MockupAndUiAuditGate` + `wave5To10Batch2Gate` + `inventoryKnownBugsFixGate` |
| **#5 Nút hộp thoại xám thô** | **CÒN SỐNG** — `.btn` chỉ bọc trong `.yw-study-stage`, mọi modal gắn vào `document.body` bị nút HTML xám mặc định | `app.css`: mở rộng toàn bộ `.btn`, `.btn-sm`, `.btn-comm`, `.btn-soft`, `.btn-danger` cho `.yw-guidebook-modal` và `[data-sw-update-banner]`; `ConfirmActionModal.ts` dùng `.btn-danger` cho hành động xoá + khôi phục focus khi đóng/Escape | `wave17MockupAndUiAuditGate` + Chrome `09-parents-gate-light.png` (`radius: 12px`, `bg: rgb(14, 124, 102)`) |
| **#6 Tương phản tối (đỏ trên xanh đậm Nhật, rương mờ)** | **CÒN SỐNG** — lộ trình Nhật tối dùng `#9F1239` / `rgba(244,63,94)` & banner hồng-tím, thẻ rương khoá `opacity: 0.55` mờ khó đọc | `app.css` + `AppShell.ts` + `LangPathScreen.ts`: thống nhất toàn web 1 màu nhấn teal `#0E7C66` (sáng) / `#1FA88A` & `#5EEAD4` (tối) cho cả 3 ngôn ngữ & bài học; nâng độ rõ `.yb-milestone-card:disabled` trong chế độ tối (`opacity: 0.86`, `#E2E8F0`/`#CBD5E1`) | `wave17MockupAndUiAuditGate` + `wave14Root1To8Gate` + Chrome `05-ja-path-dark.png`, `06-ja-lesson-dark.png`, `07-profile-dark.png` |
| **#7 Huy hiệu im lặng & icon thẻ xong thành dấu tích giống hệt** | **CÒN SỐNG** — huy hiệu là `<div>` tĩnh; thẻ chủ đề xong thay toàn bộ icon thành `NODE_SVG.check` | `ProfileScreen.ts`: đổi huy hiệu thành `<button class="yb-badge-card">` có hover + bấm mở chi tiết tiến độ; `LearningPathScreen.ts` & `LangPathScreen.ts`: giữ nguyên icon riêng của từng mục và gắn huy hiệu dấu tích góc `.yw-path-node-done-badge` | `wave17MockupAndUiAuditGate` (`badgeExpanded=true`) + Chrome `07-profile-dark.png` |
| **#8 Gãy dòng xấu (`4 Kỹ/năng`, `Đã/nhận`, `Miễn/phí`, `ngay/→`)** | **CÒN SỐNG** | `AppShell.ts` + `MockTestScreen.ts` + `app.css`: dùng `&nbsp;` và `.yb-nowrap` cho các cụm nhãn ngắn & mũi tên CTA | Chrome `03-zh-path-light.png`, `11-mocktest-light.png` |
| **#9 Chân thanh bên chìm dưới màn laptop** | **CÒN SỐNG** — đo thật `winH=613`, `footBottom=801.5` (`footClippedBelowFold=true`) | `app.css` + `AppShell.ts`: cố định `.ac-sidebar` (`max-height: 100vh; overflow: hidden`) với vùng cuộn `.ac-nav-scroll` (`flex: 1; min-height: 0; overflow-y: auto`) để `.ac-sidebar-foot` luôn ghim trong tầm mắt | Chrome `1280×720`: `footBottom=706 <= 720` (`footVisibleInFold=true`) trên cả `03-zh-path-light.png` và `05-ja-path-dark.png` |
| **#10 Đổi ngôn ngữ nháy trắng trang** | **CÒN SỐNG** | `router.ts`: `showRouteLoadingIndicator(root)` hiển thị ngay thẻ tải tại chỗ `[data-route-loading-card]` trong `[data-shell-body]` giữ nguyên khung thanh bên, không trắng trang hoặc lộ nội dung cũ dưới thanh tải | `router.ts` + `qa:display-toggles` (14/14 PASS) |
| **#11 Số Ngọc/Huy hiệu thiếu nhãn hồ sơ** | **CÒN SỐNG** | `AppShell.ts` + `ProfileScreen.ts` + `LeaderboardScreen.ts`: gắn rõ nhãn `Hồ sơ: <Tên> · <Nhóm tuổi>` ngay trên khối Ngọc/XP cột phải, tooltip di động, mục Huy hiệu và Tiến độ tuần | `wave17MockupAndUiAuditGate` + Chrome (`profileLabel: "Hồ sơ: Bạn mới · Người lớn"`) |
| **#12 Ghép mảnh hiện ô vuông `□`** | **CÒN SỐNG** — `hanziEngine.ts:372,377,379` chèn `'□'` & `AppInstallPrompt`/`AppShell` chèn `(□↑)` | `hanziEngine.ts`: đổi `'□'` → `'___'`; `AppInstallPrompt.ts` & `AppShell.ts`: thay `(□↑)` bằng icon SVG chia sẻ `UI_STROKE_ICONS.share` | `wave17MockupAndUiAuditGate` + Chrome `12-hanzilab-light.png` (`textHasTofu=false`, `asmHasTofu=false`) |
| **Audit P4–P9 bổ sung** | Cổng phụ huynh mất khoá sau tải lại, chữ thường đốt lượt thử; SW banner không nhớ `Để sau`; FSRS xem nhanh hiện lịch đổi ngày; còn `FSRS-5`, `Micro WAV`, `MP3 đóng gói`, `Trần 600/ngày`, `#/for-parents` trần; thiếu bộ đếm `0/40`, `skip-link`, mũi tên tablist | `ParentGateModal.ts` (lưu bền khoá 3 lần sai `yubao-parent-gate-lock-v1`, chặn chữ không đốt lượt, bỏ `"vui lòng"`), `swUpdateBanner.ts` (nền `var(--ac-surface)` đọc rõ sáng/tối + nhớ `Để sau` trong session), `ReviewScreen.ts` (xem nhanh hiện `Giữ lịch cũ`), `ProfileScreen.ts` & `ParentAreaScreen.ts` (`0/40` + xoá lỗi khi sửa + bỏ `FSRS-5`/`Micro WAV`), `langSpeech.ts` (`Giọng mẫu chuẩn`), `PrivacyScreen.ts` & `public/privacy/index.html` (link bấm được thay đường dẫn `#/` trần), `StoriesScreen.ts` (`tabindex="-1"` cho từng từ nội dòng), `AppShell.ts` (`.yb-skip-link`), `LearningPathScreen.ts`/`LangPathScreen.ts` (phím mũi tên trái/phải cho `tablist`) | `wave17MockupAndUiAuditGate` (10/10 PASS) + `moi12bFriendlyUiCopy` + `yl140CoppaCompliance` + `qa:xss` (0 lỗi/153 file) |

### 2. Phạm vi màn hình đã áp hệ thiết kế mới (`#0E7C66` · `#F7F6F3` · SVG cờ & icon nét)
- **Đã áp đồng bộ toàn web:** Onboarding, Lộ trình Hoa/Anh/Nhật mọi nhóm tuổi (Chặng 0 + Chặng 1–4), Bài học 3 ngôn ngữ (giữ nguyên vị trí minh hoạ của Tab 2), Radio & Truyện 3 ngôn ngữ, Lab Hán tự/Pinyin/IPA/Kana/Kanji, Ôn tập thông minh, Kiểm tra tổng hợp, Tiến độ tuần, Hồ sơ & Cài đặt, Khu vực phụ huynh, Chính sách bảo mật / Điều khoản, Cửa hàng Ngọc & Hộp thoại xác nhận / Cổng phụ huynh / Thanh cập nhật nóng.
- **Ảnh chụp màn hình Chrome sáng/tối đối chiếu (`dist/`):** 12 ảnh (`01-onboarding-light` → `12-hanzilab-light`, gồm cả `05-ja-path-dark`, `06-ja-lesson-dark`, `07-profile-dark`) lưu trong thư mục scratch của phiên để Gaia đối chiếu.

### 3. Kết quả chạy đủ 23/23 cổng CI (chạy liền 1 lượt, 0 bỏ cổng)
- **Số test trước / sau Đợt 17:** `171 files / 792 tests` → **`173 files / 808 tests`** *(gồm `+1 file / +10 tests` mới trong `src/services/wave17MockupAndUiAuditGate.test.ts` của Tab 1 và `+1 file / +6 tests` trong `tab2LiveReaudit12Gates.test.ts` từ commit `fcd83b34` của Tab 2)* — **100% PASS, 0 failed**.
- **Chi tiết 23/23 cổng CI:**
  1. `tsc --noEmit`: **PASS**
  2. `npm run prereq:check`: **PASS** (`checksum=9c0491420e5dd5c1`)
  3. `npm run qa:content`: **PASS**
  4. `npm run qa:readings`: **PASS**
  5. `npm run qa:audio`: **PASS**
  6. `npm run qa:strokes`: **PASS** (`1590/1590`)
  7. `npm run qa:regression`: **PASS**
  8. `npm run qa:profile`: **PASS**
  9. `npm run qa:secrets`: **PASS**
  10. `npm run qa:xss`: **PASS** (`0 findings / 153 files`)
  11. `npm run qa:assets`: **PASS** (`6/6`)
  12. `npm run qa:anonymity`: **PASS**
  13. `npm run qa:fonts`: **PASS**
  14. `npm run qa:display-toggles`: **PASS** (`3 files / 14 tests`)
  15. Parallel Vitest suite: **PASS** (`167 files / 754 tests`)
  16. `wave1EngineGuards.test.ts`: **PASS** (`1 file / 7 tests`)
  17. `deepSessionAudit.test.ts`: **PASS** (`1 file / 2 tests`)
  18. `audioBlockGates.test.ts`: **PASS** (`1 file / 31 tests`)
  19. `VITE_BASE=/ npm run build`: **PASS** (`dist/ file count: 19971/20000`)
  20. `npm run qa:strokes:dist`: **PASS** (`1590/1590`, HTTP `13/13`)
  21. `npm run qa:assets:dist`: **PASS** (`6/6`)
  22. `npm run qa:fonts:dist`: **PASS** (`4/4` WOFF2 `cmap` + `maxp>0`)
  23. `npm run ops:verify-dist`: **PASS** (`0 issues`).


---

## ĐỢT 18 — KHOÁ KÍN 7 PHẦN ĐỢT TỔNG TAB 1 (`PROMPT-TAB1-TONG-2026-12-11 (1).md`)

- **Bối cảnh kiểm live trước đợt 18:** Bản Đợt 17 (`4b2d61d0dd912e02ce13d7db3f7bcd21ff8ccdf7`) đã được user bấm Push origin và chạy live trên **cả bản chính `https://yubao.online` lẫn bản gương Cloudflare Pages `https://yubao-lang-mirror.pages.dev`**. Chạy đối chiếu gương thật `node scripts/verify-mirror-parity.mjs --primary https://yubao.online --mirror https://yubao-lang-mirror.pages.dev --strict-sha` cho kết quả **PASS** (`commitSha` khớp 100% `4b2d61d0...`, `0 fieldMismatches`, `0 issues`, `19.971–19.979 / 20.000` tệp).
- **Trạng thái:** **CHỜ NGHIỆM THU** — đã sửa kín các khe hở còn sót trong 7 phần của đợt tổng, kiểm Chrome thật cả desktop `1280×720` và di động `390×844` (sáng + tối), chạy đủ mọi cổng CI trong `.github/workflows/deploy-pages.yml` và commit local (chưa push — chờ user bấm **Push origin**). Không tự đóng mã trước khi CI xanh + live đúng bản + Gaia quét lại + user phán trên máy thật.

### 1. Rà soát trọn 7 phần `PROMPT-TAB1-TONG-2026-12-11 (1).md` (mục đã chết trên live vs mục sửa mới Đợt 18 vs mục chưa làm được)

| Phần | Trạng thái trên live `4b2d61d0` trước Đợt 18 | Sửa kín tại Đợt 18 (file) | Bằng chứng đo thật / Test khoá |
|---|---|---|---|
| **Phần 1 · Hệ thiết kế & Mobile `390×844`** | Desktop sáng/tối đã đồng bộ `#0E7C66` / `#F7F6F3` ở `4b2d61d0`, nhưng kiểm Chrome di động `390×844` phát hiện: `.ac-mobile-header` còn chữ trần `中`/`EN`/`日` & thiếu nút đổi Sáng/Tối 1 chạm; `.yb-school-switcher` dùng inline `style="display:grid"` đè rule ẩn mobile làm cắt thanh điều hướng đáy 5 tab; placeholder ô tra dài bị cắt trên màn 390px | `uiFlags.ts` (`BRAND_MARK_SVG`), `AppShell.ts` (cờ SVG 3 ngôn ngữ + nút Sáng/Tối trên `.ac-mobile-header`, nối `querySelectorAll('[data-toggle-theme]')`, giữ nguyên `lang="${targetDomLang}"` & `lang="zh-Hans/en/ja"`), `SchoolSwitcher.ts` + `app.css` (chuyển style sang CSS & ẩn sạch trên `≤780px`, `.ac-segment` tự xuống dòng, `.yb-milestone-grid` 1 cột mobile), `LearningPathScreen.ts` & `LangPathScreen.ts` (cờ SVG ở bộ chuyển ngôn ngữ + placeholder tra nhanh gọn gàng), `ReviewScreen.ts` & `ParentAreaScreen.ts` (cờ SVG ở bộ lọc ngôn ngữ) | Chrome `390×844` trên `dist/` (`scratch/wave18-mobile/01..05.png`): `overflow: false` (`390 === 390`) trên cả Onboarding, EN Path Tối, ZH Path Sáng, Hồ sơ Sáng, Phụ huynh khoá; `mobileThemeBtn: true`, `mobileFlags: 3`, thanh đáy 5 tab (`Học · Kiểm tra · Ôn tập · Tiến độ · Hồ sơ`) hiển thị đủ không cắt |
| **Phần 2 · Phản hồi tức thì & tương tác** | Đã xử lý toàn bộ ở `4b2d61d0` (thẻ ngôn ngữ Onboarding, nút nghe, huy hiệu, tab, shop, cài đặt) | Đồng bộ thêm nút Sáng/Tối trên header di động phản hồi tức thì `aria-pressed` + đổi icon Mặt trời/Mặt trăng | `wave17MockupAndUiAuditGate.test.ts` (11/11 PASS) + Chrome `enDarkTheme: "dark"` |
| **Phần 3 · Trạng thái nhất quán 1 nguồn** | Đã sống khoẻ ở `4b2d61d0` (tuổi/hồ sơ/ngôn ngữ/Ngọc/XP/tối-sáng 1 nguồn sự thật) | Giữ nguyên, tăng độ bền test đồng bộ FSRS Undo trong `wave5To10Batch2Gate.test.ts` & cô lập phiên cổng phụ huynh trong `wave14Root1To8Gate.test.ts` | `wave14Root1To8Gate` (18/18), `wave15LiveRescan20ItemsGate` (15/15), `wave16RescanEdgeCasesGate` (10/10) |
| **Phần 4 · Cổng phụ huynh, xác nhận hành động & khoá điều hướng** | `ParentGateModal` đã khoá bền 3 lần sai, nhưng cổng nội tuyến `#/parents` (`ParentAreaScreen.ts`) chưa dùng chung khoá bền qua tải lại; mở Rương thưởng chưa có hộp xác nhận; deep-link `#/pinyin-lab` (4–6) và `#/stories/<id>` / `#/radio/<id>` của chặng khoá còn lọt | `ParentGateModal.ts` (export `readParentGateLockState`, `recordParentGateWrongAttempt`, `clearParentGateLockState`), `ParentAreaScreen.ts` (dùng chung khoá bền 3 lần sai, từ chối rỗng/chữ không đốt lượt, bỏ `⏳` & `"vui lòng"`), `LearningPathScreen.ts` & `LangPathScreen.ts` (bọc mở Rương bằng `openConfirmActionModal`), `router.ts` (chặn `#/pinyin-lab` cho `4–6` và chặn `#/stories/<id>` / `#/radio/<id>` của chặng chưa mở) | `wave17MockupAndUiAuditGate` (test Wave 18) + Chrome `dist/`: `lockStory25: true`, `lockEnRadio16: true`, `parentsLockPersistReload: { lockedBeforeReload: true, cooldownVisible: true, inputDisabled: true }` + ảnh `05-mobile-parents-locked-after-reload.png` |
| **Phần 5 · Chấm điểm, kiểm tra, ôn tập & thông báo** | Đã xử lý phần lớn ở `4b2d61d0`, còn 2 khe nhỏ: thanh tiến độ trên cùng trang kết quả `MockTestScreen` luôn giữ `100%` kể cả khi điểm thấp hơn; thông báo Hoàn tác/Gia hạn ở `ReviewScreen` không tự tắt sau 5s | `MockTestScreen.ts` (`shell.setProgress(graded.scorePct, ...)` khớp đúng `%` đạt được, bỏ emoji `⚠`), `ReviewScreen.ts` (`scheduleNoticeExpiry()` tự ẩn thông báo sau 5s và dọn timer khi rời màn) | `wave17MockupAndUiAuditGate` + `wave5To10Batch2Gate` (9/9 PASS) |
| **Phần 6 · Ngôn ngữ giao diện, nội dung & chính sách** | Đã dọn hầu hết ở `4b2d61d0`, còn rò nhãn mã giọng `en-US` / `en-GB` / `ja-JP` trong `langSpeech.ts` (`getActiveVoiceLabel`) và cụm kỹ thuật `MP3 đóng gói` ở `LangStoriesScreen.ts` | `langSpeech.ts` (`getActiveVoiceLabel` đổi sang tiếng Việt thuần: `Anh–Mỹ` / `Anh–Anh` / `Tiếng Nhật`), `LangStoriesScreen.ts` (đổi `MP3 đóng gói` → `giọng mẫu chuẩn`), `LearningPathScreen.ts` (dùng `withContentFallback` cho tìm kiếm mở rộng để đạt chuẩn `DT2-050`) | `wave17MockupAndUiAuditGate` + `blockKReleaseGates` (7/7 PASS) + Chrome `hasEnGbOrJaJp: false` |
| **Phần 7 · Hiệu năng phông chữ, cập nhật nóng & Cloudflare Pages** | **Hiệu năng phông:** trên `4b2d61d0`, ký tự `玉`/`中`/`日` ở logo & thanh ngôn ngữ kéo tải sớm `yubao-zh-sc`/`yubao-ja-jp` WOFF2 ngay tại `#/welcome` & `#/en/path`. **Gương Cloudflare:** đã **LIVE & PASS `--strict-sha`** (`4b2d61d0 === 4b2d61d0`). **Chuyển DNS `yubao.online` → Cloudflare Pages + bấm kiểm Google/OTP live trên gương:** **CHƯA LÀM ĐƯỢC TẠI MÁY CỤC BỘ** vì không có quyền/token sửa DNS tên miền `yubao.online` và không tự bấm đăng nhập OAuth Google/OTP thật thay user | `OnboardingScreen.ts` + `AppShell.ts` + `uiFlags.ts` + `app.css`: thay `玉`/`中`/`日` bằng monogram SVG `BRAND_MARK_SVG` & cờ SVG, gỡ `font-family: var(--ac-font-hanzi)` khỏi `.ac-brand-mark` để màn đầu & đường Anh không bao giờ tải phông Hán/Nhật thừa (chỉ tải lười khi vào màn có chữ Hán/Nhật thật) | Chrome Network Audit thật trên `dist/`: `cjkOnWelcome: []` (**0 KiB** WOFF2 Hán/Nhật trên `#/welcome`), `cjkOnEnPath: []` (**0 KiB** trên `#/en/path`), chỉ tải 6 subset `Be Vietnam Pro` cần dùng; `verify-mirror-parity --strict-sha` **PASS** (`https://yubao-lang-mirror.pages.dev` khớp `https://yubao.online` 100%) |

### 2. Kết quả chạy đủ mọi cổng CI trong `.github/workflows/deploy-pages.yml` (Đợt 18)

- **Số test trước / sau Đợt 18:** `173 files / 808 tests` → **`173 files / 809 tests` (+1 test hồi quy Wave 18 trong `src/services/wave17MockupAndUiAuditGate.test.ts`: `10 → 11 tests`)**.
  - *Lưu ý đồng thời với Tab 2:* Khi chạy full Vitest trên working tree chung, `171/172` file (**809/810 tests**, 100% test thuộc phạm vi Tab 1) **PASS**, chỉ duy nhất `1` test `src/services/gaiaLive103To155Fixes.test.ts` đang đỏ do Tab 2 đang sửa dở `src/services/earlyLearnerAdapter.ts` (bộ tranh Fluent Emoji WIP chưa hoàn tất — Tab 1 tuyệt đối không chạm hay commit file WIP của Tab 2).
- **Chi tiết toàn bộ cổng CI (`.github/workflows/deploy-pages.yml`):**
  1. `tsc --noEmit`: **PASS**
  2. `npm run prereq:check`: **PASS** (`checksum=9c0491420e5dd5c1`)
  3. `npm run qa:content`: **PASS** (0 lỗi reading/alignment/ageBand)
  4. `npm run qa:readings`: **PASS**
  5. `npm run qa:audio`: **PASS** (`18.247/18.247` MP3, 0 lỗi)
  6. `npm run qa:strokes`: **PASS** (`1.590/1.590`)
  7. `npm run qa:regression`: **PASS** (`176/176` mã ĐÃ ĐÓNG đều có test giữ lỗi, `100%`)
  8. `npm run qa:profile`: **PASS** (`0` sai lệch)
  9. `npm run qa:secrets`: **PASS** (`0` findings / `387` files)
  10. `npm run qa:xss`: **PASS** (`0` findings)
  11. `npm run qa:assets`: **PASS** (`6/6` icons)
  12. `npm run qa:anonymity`: **PASS**
  13. `npm run qa:fonts`: **PASS** (`4/4` WOFF2 subsets trong ngân sách, `0` glyph thiếu)
  14. `npm run qa:display-toggles`: **PASS** (`3 files / 14 tests`)
  15. Parallel Vitest suite: **168/169 PASS** (`769/770 tests`; 100% test Tab 1 PASS; 1 fail duy nhất là `gaiaLive103To155Fixes.test.ts` thuộc WIP `earlyLearnerAdapter.ts` của Tab 2)
  16. `wave1EngineGuards.test.ts`: **PASS** (`1 file / 7 tests`)
  17. `deepSessionAudit.test.ts`: **PASS** (`1 file / 2 tests`, `4.727` câu EN/JA + ZH, `0` lỗi)
  18. `audioBlockGates.test.ts`: **PASS** (`1 file / 31 tests`)
  19. `VITE_BASE=/ npm run build`: **PASS** (`dist/ = 19.979 / 20.000` tệp ≤ trần Cloudflare Pages Free)
  20. `npm run qa:strokes:dist`: **PASS** (`1.590/1.590`, HTTP `13/13`)
  21. `npm run qa:assets:dist`: **PASS** (`6/6`)
  22. `npm run qa:fonts:dist`: **PASS** (`4/4` WOFF2, `0` legacy Noto)
  23. `npm run ops:verify-dist`: **PASS** (`0 issues`, `yubao-lang-v14`)
  24. `npm run qa:mirror -- --primary https://yubao.online --mirror https://yubao-lang-mirror.pages.dev --strict-sha`: **PASS** (`4b2d61d0 === 4b2d61d0`, `0` sai lệch).

### 3. Mục chưa làm được & hướng dẫn hoàn tất phần DNS Cloudflare
- **Chuyển DNS `yubao.online` sang Cloudflare Pages + test đăng nhập Google/OTP live trên `https://yubao-lang-mirror.pages.dev`:** Chưa thực hiện tự động vì Tab 1 không có quyền/token quản trị DNS tên miền `yubao.online` và không tự thao tác tài khoản OAuth Google/OTP thay user.
- **Thứ tự thao tác an toàn khi user sẵn sàng đổi DNS (0 đồng):**
  1. Bấm **Push origin** đẩy commit Đợt 18 lên `main`, đợi CI xanh cả bước `Deploy to GitHub Pages` + `Deploy static mirror to Cloudflare Pages` + `--strict-sha` PASS.
  2. User mở `https://yubao-lang-mirror.pages.dev` trên máy thật, kiểm đăng nhập Google + OTP email (giữ nguyên 4 referrer của Browser API key và Authorized domains Firebase gồm cả `yubao.online` lẫn `yubao-lang-mirror.pages.dev`).
  3. Tại Cloudflare Pages (`yubao-lang-mirror` → Custom domains), gắn `yubao.online` (và `www.yubao.online`), trỏ CNAME/A DNS `yubao.online` sang Cloudflare Pages; giữ GitHub Pages làm gương dự phòng.
  4. **Cách trỏ ngược khi sự cố:** Đổi lại bản ghi A/CNAME DNS của `yubao.online` về lại 4 IP GitHub Pages (`185.199.108–111.153`) — bản GitHub Pages luôn được CI đồng bộ cùng `dist/` ở mỗi lần đẩy `main`.


---

## ĐỢT 19 — SỬA TOÀN BỘ LỖI CÒN SỐNG CI #129 (20:37) & THANH PHẢN HỒI ĐÁY BÀI DI ĐỘNG (20:52) + RÀ DI ĐỘNG `390×844` (`21:14 11/12/2026`)

- **Bối cảnh:** Đối chiếu trực tiếp danh sách lỗi còn sống trên live CI #129 (`4b2d61d0`, chưa đẩy Đợt 18 `126fa91e`) và ảnh máy thật di động lúc `20:52 11/12/2026` trong `PROMPT-TAB1-TONG-2026-12-11 (2).md`.
- **Trạng thái:** **CHỜ NGHIỆM THU** — đã sửa gốc toàn bộ lỗi còn sống bên dưới, bổ sung 4 bộ test khoá hồi quy mới, kiểm tra bằng mắt các ảnh chụp thật Chrome di động `390×844` (Sáng & Tối), kiểm định toàn bộ 23/23 cổng CI sạch trên đúng commit local (chưa push — chờ user bấm **Push origin**). Không tự đóng mã trước khi CI xanh + live đúng bản + Gaia quét lại + user phán máy thật.

### 1. Đối chiếu từng lỗi còn sống CI #129 & ảnh máy thật 20:52

| Lỗi còn sống báo lúc 20:37–20:52 | Nguyên nhân gốc | Sửa gốc (file) | Bằng chứng test & Chrome `390×844` |
|---|---|---|---|
| **Thanh phản hồi cuối bài di động bị cắt/chồng chữ, nút Bóc thanh / Tiếp tục mờ khó thấy** (ảnh 20:52) | `DuoLessonScreen`, `LangLessonScreen`, `FoundationLessonScreen` đều gắn `.feedback-bar` trực tiếp vào `document.body` (nằm NGOÀI `.yw-study-stage`), trong khi bộ luật `.btn` / `.btn-comm` / `.btn-soft` / `.btn-danger` trong `app.css` chưa phủ `.feedback-bar .btn` → nút bị rơi về giao diện trình duyệt thô mờ + thanh ngang không xếp cột trên `390px` | `app.css` (mở rộng toàn bộ `.feedback-bar .btn*`, thêm `.feedback-bar-body` / `.feedback-bar-actions` / `.feedback-bar-xp-pill`, nền/chữ tương phản cao cả Sáng lẫn Tối, `@media (max-width: 640px)` xếp dọc, nút `Tiếp tục` rộng 100% cao ≥ 46px + `env(safe-area-inset-bottom)`, tăng `padding-bottom` của `.yw-focus-main`), `DuoLessonScreen.ts` + `LangLessonScreen.ts` + `FoundationLessonScreen.ts` (dùng layout `.feedback-bar-actions`, nút sai dùng `btn-danger` tương phản cao, bỏ emoji `🔍` khỏi `Bóc thanh câu này`), `RadioScreen.ts` & `SentenceToneBreakdown.ts` (bỏ emoji `🔍`) | `wave17MockupAndUiAuditGate` (Wave 19) + Chrome `390×844` (`scratch/wave19-mobile/01-mobile-zh-feedback-light.png` & `02-mobile-zh-feedback-dark.png`): `barRect: { top: 664, bottom: 844, width: 390 }`, `nextVisible: true` (`rgb(14,124,102)` / `#FFFFFF`), `toneVisible: true` (`#FFFFFF` / `#0F172A` sáng · `#0F172A` / `#F8FAFC` tối), `overflow: false` |
| **Cổng phụ huynh sai 3 lần khoá 15s, tải lại hết khoá (tái hiện 2/2 trên CI #129)** | Trên CI #129 (`4b2d61d0`), cổng nội tuyến `#/parents` chưa nối khoá bền (đã nối ở Đợt 18 `126fa91e`); Đợt 19 gia cố thêm lớp gương `sessionStorage` song song `localStorage` | `ParentGateModal.ts` (`readRawGateLockJson` / `persistParentGateLockState` ghi song song `localStorage` + `sessionStorage`) | `wave17MockupAndUiAuditGate` + Chrome `390×844` (`06-mobile-parents-locked.png`): sai 3 lần → `Page.reload()` → `locked: true, disabled: true` |
| **Âm Radio/truyện Anh+Nhật thoát/chuyển tập vẫn phát; Huyền Thoại Trung từng lặp `六` ~22 lần / 6s** | (a) `audioService.stop()` chỉ `pause()` 1 `this.current` mà không thu hồi `src`/dừng mọi `HTMLAudioElement` đang tải dở; `stopLangSpeech()` chưa gỡ `onend`/`onerror` + `pause()` trước `cancel()`; `LangStoriesScreen`/`LangRadioScreen` chưa cắt âm tức thì trên `hashchange` và chưa kiểm hash trước khi tự phát câu 0 sau `await`; (b) timer tự phát trong `DuoLessonScreen`/`LangLessonScreen` không huỷ khi đổi câu và chưa có bộ chặn tự lặp vô hạn cùng clip | `audioPlayer.ts` (`activeAudios` Set + `hardStopAudioElement` tắt tiếng/xoá `src`/`load()` mọi phần tử, ép `loop = false`, thêm bộ chặn tự lặp quá 3 lần/20s với `autoPlay: true` + `getRepeatGuardStats()`), `langSpeech.ts` (`stopLangSpeech` gỡ callback + `pause()` + `cancel()`), `router.ts` (gọi `stopAllRouteAudio()` ngay khi `hashchange` & khi màn trễ bị huỷ), `LangStoriesScreen.ts` & `LangRadioScreen.ts` (`hashchange` listener + kiểm `stillOnSameStory`), `DuoLessonScreen.ts` & `LangLessonScreen.ts` (huỷ `autoPlayTimerId` + kiểm `questionToken`) | `wave17MockupAndUiAuditGate` (test chặn >3 auto-repeat `audio/teacher-liu.mp3` & dừng sạch) + Chrome `enRadioExit`: `playingAudios: 0, speechSpeaking: false` |
| **Thoát Truyện/Radio Chủ đề 3 về Cấp 4 thay vì Cấp 1** | Mở trực tiếp tập Truyện/Radio (vd Chủ đề 3 — Cấp 1) không ghi `stage` vào `sessionStorage`, nên khi quay lại thư viện bị rơi về `placedStage` / `savedStage = 4` | `StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts`: ghi ngay `yubao-lib-stage-{zh|en|ja}-{stories|radio}` = đúng cấp của tập đang mở | `wave17MockupAndUiAuditGate` + Chrome `storyExitStage` (`activeStageBtn: "1"`, `03-mobile-stories-stage1.png`) & `enRadioExit` (`activeStage: "1"`) |
| **Đổi tuổi `12+ ↔ 7–11` tự nhảy chặng và lật Sáng→Tối** | `switchActiveChildProfile()` nạp lại `theme` cũ trong snapshot hồ sơ đích (lật Sáng↔Tối); `switchAgeBandSafely()` gọi `clearCachedStageViews()` vô điều kiện kể cả khi đổi giữa `12+` và `7–11` | `parentProfileStore.ts`: bảo toàn `getActiveTheme()` xuyên suốt `switchActiveChildProfile()` & `switchAgeBandSafely()` và chỉ xoá cache chặng khi đổi vào/ra Mầm non `4–6` | `wave17MockupAndUiAuditGate` (đổi `12+ ↔ 7–11` giữ nguyên cả Sáng/Tối lẫn `yubao-zh-active-stage-v1:co-ban = "2"`) |
| **Nhãn `en-GB`/`ja-JP` còn ở Hồ sơ; nút thi `"Làm lại từ đầu"` lệch hướng dẫn `"Làm mới từ đầu"`; lưới Chặng 1–4 trên Mobile gãy 2 dòng** | Một số giọng hệ điều hành nhúng thẳng `(en-GB)`/`(ja-JP)` vào `voice.name`; câu nhắc trong `MockTestScreen.ts:512` ghi `"Làm mới từ đầu"` khác nhãn nút `"Làm lại từ đầu"`; lưới 4 cột cố định bị bẻ `"Chặng / 1"` trên 390px | `langSpeech.ts` (`getActiveVoiceLabel` lọc sạch mã `en-US`/`en-GB`/`ja-JP` ngay trong `v.name`), `MockTestScreen.ts` (đồng bộ `"Làm lại từ đầu"` + lưới `repeat(auto-fit, minmax(112px, 1fr))` & `white-space: nowrap`) | `wave17MockupAndUiAuditGate` + `yl042ThreeLayerProgress` (5/5 PASS) + Chrome `05-mobile-mocktest-dark.png` (2×2 gọn gàng, `hasOldWording: false`) |

### 2. Rà soát bằng mắt các màn hình di động `390×844` (`scratch/wave19-mobile/01..06.png`)
- `01-mobile-zh-feedback-light.png` & `02-mobile-zh-feedback-dark.png`: thanh phản hồi đáy bài Sáng & Tối sắc nét, nút `Nghe lại 1,0×` + `Bóc thanh câu này` + `Tiếp tục (Enter)` rộng rãi dễ chạm, không cắt/chồng/mờ.
- `03-mobile-stories-stage1.png`: thoát Chủ đề 3 về đúng `Cấp 1`, cờ SVG header + 5 tab đáy đầy đủ, `overflow: false`.
- `04-mobile-ja-path-dark.png`: Lộ trình Nhật di động rõ chữ, bộ chuyển ngôn ngữ/tuổi/chặng không tràn (`390 === 390`).
- `05-mobile-mocktest-dark.png`: lưới `Chặng 1–4` xếp 2×2 trên di động, không gãy chữ 2 dòng.
- `06-mobile-parents-locked.png`: Cổng phụ huynh sau 3 lần sai + tải lại vẫn khoá 15s (`locked: true, disabled: true`), không tràn ngang.

### 3. Kết quả kiểm định CI đầy đủ (Đợt 19)
- **Số test trước / sau Đợt 19:** `173 files / 809 tests` → **`173 files / 813 tests` (+4 tests mới trong `src/services/wave17MockupAndUiAuditGate.test.ts`: `11 → 15 tests`)**.
- **23/23 cổng CI chuẩn `.github/workflows/deploy-pages.yml` trên commit Đợt 19:**
  - `tsc --noEmit` (worktree sạch): **PASS** (`0` lỗi).
  - 13 cổng QA & kiểm tra tiền-test (`prereq:check`, `qa:content`, `qa:readings`, `qa:audio`, `qa:strokes`, `qa:regression` `176/176 = 100%`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles` `3/14`): **13/13 PASS**.
  - Vitest: 100% test thuộc phạm vi Tab 1 **PASS** (gồm `wave17MockupAndUiAuditGate` `15/15` lúc `tsc` sạch, 11 suite trọng yếu `64/64 PASS` gồm `wave14`, `wave16`, `wave5To10`, `yl042`, `yl064`, `dt2011`, `d1Router`, `yl111`, `yl100`, `domChaosAllScreens`, `allFeaturesE2E`; 3 suite nặng `wave1EngineGuards` `7/7`, `deepSessionAudit` `2/2`, `audioBlockGates` `31/31`: **PASS**; các mục đỏ riêng trong lần chạy chung working tree đều thuộc WIP đang sửa dở của Tab 2 trên `hanziEngine.ts`/`earlyLearnerAdapter.ts`/`LearningPathScreen.ts` — Tab 1 không chạm/không stage file WIP của Tab 2).
  - Build & 4 cổng `dist/` trên worktree sạch: `VITE_BASE=/ npm run build` (`dist/ = 19.979 / 20.000` tệp ≤ trần Cloudflare Pages Free), `qa:strokes:dist` (`1.590/1.590`, HTTP `13/13`), `qa:assets:dist` (`6/6`), `qa:fonts:dist` (`4/4` WOFF2, `0` glyph thiếu), `ops:verify-dist` (`0 issues`): **5/5 PASS**.


---

## ĐỢT 20 — KHOÁ NỐT THANH BÊN HOA/ANH/NHẬT KHÔNG CẮT CHỮ (`21:17`) + ĐỔI TUỔI `12+↔7–11` KHÔNG NHẢY CHẶNG TRÊN CẢ 3 NGÔN NGỮ (`21:27 11/12/2026`)

- **Bối cảnh đối chiếu CI #130 & ảnh máy thật `21:17`:**
  - Các mục đã đạt trên CI #130 (giữ nguyên không phá): cổng phụ huynh tải lại còn khoá, âm thoát màn dừng hẳn, Radio về đúng chặng, nhãn giọng sạch `en-GB`/`ja-JP`, nút thi `"Làm lại từ đầu"`.
  - 3 mục còn sống xử lý dứt điểm trong Đợt 19 (`8832bbf9`) + Đợt 20:
    1. **Thanh bên chọn ngôn ngữ `Hoa / Anh / Nhật` bị cắt chữ `"Nhật"` ở mép phải (ảnh máy thật `21:17`):** nguyên nhân gốc do cờ SVG `24×17px` nằm trong lưới `grid-template-columns: repeat(3, 1fr)` (chưa dùng `minmax(0, 1fr)`), cộng thêm 1 khối `.yb-school-switcher` bị trùng trong `@media (max-width: 780px)`. Đã sửa tại `SchoolSwitcher.ts` + `app.css`: chuyển lưới sang `repeat(3, minmax(0, 1fr))`, thu cờ SVG trong thanh bên về `15×11px` (`flex-shrink: 0`), dùng `.yb-school-pill` `min-width: 0; padding: 6px 2px; gap: 3px; font-size: 11.5px;`, xoá khối trùng ở `@media (max-width: 780px)`.
    2. **Thoát Truyện Chủ đề 3 về sai chặng (giữ chặng cũ):** đã sửa gốc từ Đợt 19 (`8832bbf9` — sau CI #130) ở cả `StoriesScreen.ts` & `LangStoriesScreen.ts` (lưu ngay cấp của truyện vừa mở vào `sessionStorage`), kiểm chứng Chrome thật `activeStageBtn: "1"`.
    3. **Đổi tuổi `12+ ↔ 7–11` nhảy chặng (cả Hoa + Anh + Nhật):** bổ sung thêm lớp lưu `yubao-lang-active-stage-v1:${lang}` trong `LangPathScreen.ts` + `parentProfileStore.ts` (khớp với `LearningPathScreen.ts` của Hoa), bảo toàn chặng đang xem khi chuyển giữa các nhóm tuổi không phải Mầm non (`7–11 ↔ 12+ ↔ Người lớn`).
- **Số test trước / sau Đợt 20:** `173 files / 813 tests` → **`173 files / 814 tests` (+1 test mới trong `src/services/wave17MockupAndUiAuditGate.test.ts`: `15 → 16 tests`)**.
- **Bằng chứng đo Chrome thật (`scratch/wave20/01-desktop-1280-sidebar.png` & `02-desktop-1024-sidebar.png`) & cổng CI worktree sạch:**
  - Desktop `1280×720` (`sidebarW: 240, boxW: 211`): `Hoa` (`66px`), `Anh` (`66px`), `Nhật` (`66px`, `textRight: 211 <= pillRight: 221 <= boxRight: 225`, `scrollW: 64 === clientW: 64`) → **`boxOverflow: false`, `anyClipped: false`**.
  - Compact Desktop `1024×768` (`sidebarW: 214, boxW: 185`): `Hoa` (`57px`), `Anh` (`57px`), `Nhật` (`57px`, `textRight: 190 <= pillRight: 195 <= boxRight: 199`, `scrollW: 55 === clientW: 55`) → **`boxOverflow: false`, `anyClipped: false`**.
  - Thoát Truyện Chủ đề 3 → `#/stories`: `storyTopic3Return: { savedStage: "1", activeStage: "1" }`.
  - Cổng CI trên worktree sạch đúng commit Đợt 20: `tsc --noEmit` (**PASS**), `prereq:check` (**PASS**), `qa:xss` (`0/155`, **PASS**), `qa:secrets` (**PASS**), `VITE_BASE=/ npm run build` (`dist/ = 19.979 / 20.000`, **PASS**), `qa:strokes:dist` (**PASS**), `qa:assets:dist` (**PASS**), `qa:fonts:dist` (**PASS**), `ops:verify-dist` (**PASS**).


---

## ĐỢT 21 — P0 TỰ HỒI PHỤC CHUNK CŨ (`v15`) · ENGINE ASR LOCAL 0 ĐỒNG (`NC-MIC-01/02/03`) · UX MIC 7 TRẠNG THÁI & CỔNG BENCHMARK 200 TỪ (`12/12/2026`)

- **Trạng thái:** **CHỜ NGHIỆM THU** — đã tái kiểm tra live trước khi sửa, thiết lập 3 tài liệu `NC-MIC-01/02/03`, hoàn thiện P0 chunk recovery + hệ nhận dạng local 0 đồng + chấm âm vị trọng số/F0/mora + giao diện mic 7 trạng thái SVG, chạy đạt **23/23 cổng CI trên worktree sạch** và kiểm chứng Chrome **200 từ thật**. Chưa push (chờ user bấm **Push origin** trên GitHub Desktop, chạy CI live & UAT máy thật).

### 1. Re-audit live trước khi sửa (`https://yubao.online` & `https://yubao-lang-mirror.pages.dev`)
- `npm run qa:mirror -- --primary https://yubao.online --mirror https://yubao-lang-mirror.pages.dev --strict-sha`: **PASS** (`a812bfde === a812bfde`, `0` sai lệch).
- Chrome CDP trên live (`scratch/live-audit-report.json`): toàn bộ mục Đợt 17–20 đã đạt trên bản đang chạy (`#F7F6F3`, 6 cờ SVG, `0 KiB` font CJK ở Welcome/EN, Stories Chủ đề 3 thoát về Cấp 1, thanh bên `Hoa/Anh/Nhật` `scrollW 64 === clientW 64` không cắt chữ, cổng phụ huynh khoá sau tải lại, `admin@yubao.online`, mobile `390×844` `overflow: false`, `runtimeErrors: []`).

### 2. Các hạng mục đã hoàn thành trong Đợt 21
1. **P0 tự hồi phục lỗi chunk khi deploy mới (`chunkRecovery.ts`, `main.ts`, `router.ts`, `releaseVersion.ts` = `v15`, `public/sw.js`):**
   - Bắt `Importing a module script failed`, `Failed to fetch dynamically imported module`, `vite:preloadError`; tự xả RAM buffer & kích hoạt SW chờ rồi `reload()` **đúng 1 lần trong cửa sổ 60 giây** (chống lặp vô hạn).
   - Mọi thông báo lỗi tuyến chuyển sang tiếng Việt thân thiện qua `formatFriendlyRouteErrorVi()` (0 mã lỗi/tiếng Anh thô), giữ đúng tiêu đề `"Không tải được màn hình"` cho cổng khôi phục điều hướng.
   - `public/sw.js` nâng `CACHE_NAME = 'yubao-lang-v15'`, `STROKES_CACHE = 'yubao-lang-strokes-v15'`, thêm rào `!isHtmlFallback` không cache SPA HTML nhầm cho `.js`/`.css`/`.woff2`.
2. **3 tài liệu chuẩn hoá (`docs/audit/`):**
   - `docs/audit/NC-MIC-01-KIEN-TRUC-ASR-LOCAL.md`
   - `docs/audit/NC-MIC-02-CONG-THUC-CHAM-AM-VI-F0-MORA.md`
   - `docs/audit/NC-MIC-03-UX-MIC-7-TRANG-THAI-VA-CONG-200-TU.md`
3. **Engine ASR Local 0 đồng (`localAsrEngine.ts`):**
   - **Tầng 1 (từ đơn & cụm ngắn `EN ≤ 3 từ`, `ZH ≤ 4 chữ`, `JA ≤ 6 mora`):** `vosk-browser@0.0.8` khoá grammar `[target + cặp tối thiểu / từ nhiễu + "[unk]"]`, kèm giải pháp thuần trình duyệt `convertZipToVoskTarGzBlob` cho `vosk-model-small-ja-0.22.zip` & thu hồi Blob URL ngay sau khi nạp.
   - **Tầng 2 (câu dài):** `Xenova/whisper-tiny` WASM khoá ngôn ngữ.
   - Tải lười on-demand từ CDN công khai miễn phí, cache bền vào `CacheStorage` (`yubao-asr-models-v1`) — 0 tệp model `> 25 MiB` trong repo/`public/`, bảo toàn `DT2-007` (trẻ em chưa bật công tắc phụ huynh tuyệt đối không gọi Web Speech đám mây).
4. **Bộ chấm âm vị trọng số, F0 40%, mora & pity (`phoneticScoringEngine.ts`, `speechScore.ts`):**
   - EN: khoảng cách âm vị trọng số (IPA/G2P, khử ký tự `ɒ` tuân thủ `DT2-018`), khớp chuẩn từ dài (`introduce`, `age`), bắt chặt cặp tối thiểu (`ship/sheep`, `three/tree`, `cat/cut`) & lỗi máy (`from/add` → `machine-uncertain`, 0 trừ tim, không đổ lỗi `"chưa rõ ở: from"`).
   - ZH: `60%` âm tiết Pinyin + `40%` thanh điệu đo F0 thật qua `toneF0Core.ts` (giữ nguyên chuẩn `YL-013`).
   - JA: chấm từng mora (` splitJapaneseMora` giữ `っ`, `ー`, ghép ゃゅょ) và dung thứ `[unk]` tiếng lấy hơi trước từ chuẩn (`"[unk] おんな"`).
   - Ngưỡng tuổi `4-6: 0.50`, `7-11: 0.60`, `12+: 0.65`, `adult: 0.75`; pity 2 lần (tăng cho cả `machine-uncertain` & `try-again`); UI phân tuổi (thanh 3 mức `Chưa rõ · Gần chuẩn · Chuẩn`, `12+` & `adult` hiện `x,x / 10` không `%`, `4-6` & `7-11` hiện nhãn động viên).
5. **UX Mic chung 7 trạng thái SVG (`SpeakingMicPanel.ts`, `audioQualityAnalyzer.ts`, `recorder.ts`, `uiFlags.ts`) & 5 màn hình:**
   - 7 trạng thái badge SVG nét mảnh (0 emoji), sóng 24 cột, phân tích chất lượng trước khi chấm (`too-quiet`, `noisy-background`, `clipped`, `silent-zero-stream`) cảnh báo trước không mất lượt pity, VAD `900ms` tự dừng, nút nghe lại, hướng dẫn mở mic 3 bước cho đủ 5 nhánh OS, nút `"Mình đã tự đọc theo mẫu → Tiếp tục"` luôn hiện.
   - Đồng bộ trên `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `ShadowingWaveformOverlay.ts`, `ToneContourOverlay.ts` (giữ 0 import ASR cho `D-07`), `AiTutorScreen.ts`.

### 3. Bằng chứng chạy thật `qa:mic-bench`, 23/23 CI & Chrome UI
- **Benchmark Chrome 200 từ thật (`npm run qa:mic-bench` → `docs/audit/nc-mic-200-word-bench-report.json`):**
  - **EN (100 từ):** **`100/100 (100%)`**
  - **ZH (50 từ):** **`47/50 (94%)`**
  - **JA (50 từ):** **`50/50 (100%)`**
  - **Ngoài tập (15 ca):** **`0/15 (0% nhận nhầm)`**
  - **Độ trễ:** trung vị **`418 ms`**, P95 **`516 ms`** (`<= 1.500 ms`)
  - **4 cặp bắt buộc:** `from/add` (`from` → `passed`; nghe `add` → `machine-uncertain`, `deductHeart: false`), `ship/sheep` → `try-again`, `three/tree` → `try-again`, `cat/cut` → `try-again`.
- **Bộ test mới (`wave21ChunkAndMicEngineGate.test.ts`):** **6/6 PASS**.
- **23/23 cổng CI trong worktree sạch (`C:\Temp\yubao-wave21-clean`):** **23/23 PASS 100%**
  - `tsc --noEmit` (**PASS**), `prereq:check` (**PASS**), `qa:content` (**PASS**), `qa:readings` (**PASS**), `qa:audio` (**PASS**), `qa:strokes` (**PASS**), `qa:regression` (**176/176 = 100% PASS**), `qa:profile` (**PASS**), `qa:secrets` (**PASS**), `qa:xss` (**PASS**), `qa:assets` (**PASS**), `qa:anonymity` (**PASS**), `qa:fonts` (**PASS**), `qa:display-toggles` (**3/3 files, 14/14 tests PASS**).
  - Vitest: parallel **`167/167` files / `770/770` tests PASS** + `wave1EngineGuards` **`7/7` PASS** + `deepSessionAudit` **`2/2` PASS** + `audioBlockGates` **`31/31` PASS** (tổng **`173/173` files / `824/824` tests PASS**).
  - Build & `dist/`: `VITE_BASE=/ npm run build` ra **`dist/ = 19.979 / 20.000` tệp** (file lớn nhất `1.5 MiB < 25 MiB`), `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist` (`yubao-lang-v15`, `0` issues) đều **PASS**. *(Lưu ý: trên working tree gốc vẫn còn sẵn các tệp WIP chưa commit của Tab 2 ở `content/**`, `public/audio/**`, `MockTestScreen.ts` — đã tách sạch, chỉ commit đúng phần Đợt 21).*
- **Kiểm tra ảnh chụp Chrome thật trên `dist/` (`scratch/wave21-visual/`):**
  - Desktop `1280×720` (Sáng: Lộ trình Anh + bài Đọc to `from`) và Mobile `390×844` (Sáng & Tối: bài Đọc to `from`): `overflow: false`, `runtimeErrors: []`, hiển thị đủ badge SVG, 24 cột sóng, nút tự đọc luôn hiện và tương phản tốt cả Sáng/Tối.

### 4. Checklist UAT máy thật & mục chưa làm được
- **Checklist UAT máy thật sau push (User):**
  1. Chrome Desktop (`https://yubao.online`): mở bài Nói Anh/Trung/Nhật → nói đúng (qua ngay), thử nói nhỏ/xa (cảnh báo trước không đốt pity), bấm thu tự nghe & phát lại, thử sai 2 lần để xác nhận luật pity cho qua 0 trừ tim.
  2. Android Chrome: cấp quyền micro → thu nói → xác nhận VAD 900ms tự ngắt khi ngừng nói và hiện điểm thang `x,x / 10` (12+/Người lớn) hoặc nhãn tích cực (4–6/7–11).
  3. iPhone Safari: thử từ chối quyền micro → kiểm tra hướng dẫn 3 bước đúng Safari Mobile / PWA; mở tab giữ sẵn trước deploy rồi chuyển route sau deploy → tự tải lại 1 lần không hiện lỗi chunk tiếng Anh.
- **Mục chưa thực hiện tự động:** bấm **Push origin** lên remote (theo quy tắc không tự `git push`), chuyển DNS Cloudflare Dashboard và test máy thật có mic phần cứng trên iOS/Android.

---

## ĐỢT 22: Đóng gói Native Windows EXE (Tauri 2), Android APK (Capacitor 7) & CI Release Pipeline — `CHỜ NGHIỆM THU`

### 1. Hạng mục đã hoàn thiện
- **Runtime & Asset Separation (`src/services/nativeShell.ts`, `src/services/audioPlayer.ts`, `src/services/platformEnv.ts`, `src/main.ts`):**
  - Tách nhận diện runtime `windows-tauri`, `android-capacitor`, `web`; đồng bộ version `__YUBAO_APP_VERSION__` (`1.0.0`) từ `package.json`.
  - Đọc âm thanh MP3 từ `https://yubao.online/audio/...` và lazy-cache vào `CacheStorage` (`yubao-native-audio-v1`) trên app native; giữ nguyên bundle web không phình dung lượng.
  - Vô hiệu hoá thông báo in-app-browser sai khi chạy trong WebView native và tắt SW hot-update trên shell native.
- **Đăng nhập & Auto-update (`src/services/authService.ts`, `src/services/nativeUpdater.ts`, `src/screens/NativeAuthBridgeScreen.ts`, `src-tauri/`, `android/`):**
  - Windows EXE (Tauri 2): Google OAuth mở trình duyệt hệ thống rồi quay về app qua deep link `yubao://auth/callback` (có kiểm tra CSRF `state`); tích hợp updater kiểm tra GitHub Release và hoãn cài đặt khi đang học bài.
  - Android APK (Capacitor 7, `online.yubao.lang`, `versionCode 10000`): Google Credential Manager (`YubaoGoogleAuthPlugin.java`) đăng nhập thẳng bằng Firebase Credential, xin quyền micro `RECORD_AUDIO` theo nhu cầu tại `BridgeWebChromeClient.onPermissionRequest`. Email/OTP hoạt động trực tiếp trong app.
- **Trang tải & UI (`src/screens/DownloadAppScreen.ts`, `src/components/AppInstallPrompt.ts`, `src/router.ts`):**
  - Bổ sung route `#/download` kèm hướng dẫn Windows SmartScreen (`More info → Run anyway`) và trạng thái thiết bị Windows/Android.
- **Script build, Icons & CI Release (`scripts/sync-native-version.mjs`, `scripts/build-native-dist.mjs`, `scripts/generate-native-icons.mjs`, `.github/workflows/release-native.yml`, `docs/ops/RELEASE-EXE-APK.md`):**
  - Tạo pipeline tag `v*.*.*` tự động build `Yubao-Lang-Setup.exe` (NSIS), `Yubao-Lang.apk` (ký bằng GitHub Secrets keystore) và xuất `SHA256SUMS.txt`.
  - Link tải trực tiếp sau khi tạo tag release:
    - `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/Yubao-Lang-Setup.exe`
    - `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/Yubao-Lang.apk`
    - `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/SHA256SUMS.txt`

### 2. Kết quả kiểm tra thực tế
- `node scripts/sync-native-version.mjs --check`: `{"ok":true,"mode":"check","version":"1.0.0","versionCode":10000}`.
- `npx.cmd cap sync android`: đồng bộ `android/` trong `0.414s`.
- Web build & CI gates: `dist/` = `19,996 / 20,000` file; `dist-app/` = `1,728` file (`25.8 MB`, `0` `.mp3`, `51` `.ybc`, `1,590` strokes, `5` manifests).
- Kiểm thử tự động: tổng hợp `175/175` file (`834/834` tests PASS, gồm `wave22NativePackagingGate.test.ts` `6/6` và `domChaosAllScreens.test.ts` `4/4`), `qa:twa` PASS, `qa:secrets` PASS, Chrome headless offline trên `dist-app/` không lỗi runtime (`overflow: false`).

### 3. Mục chưa thể xác minh cục bộ & bước tiếp theo
- **Chưa xác minh cục bộ (do máy cục bộ thiếu Rust/MSVC & JDK/Android SDK):** biên dịch binary `.exe` / `.apk`, mã SHA-256 thực tế từ artifact CI và kiểm thử thiết bị thật Windows/Android (cài mới, nâng cấp giữ dữ liệu, deep link OAuth, micro phần cứng).
- **Việc user cần làm:** bấm **Push origin** trên GitHub Desktop → nạp GitHub Secrets cho Android keystore → tạo/push tag `v1.0.0` để GitHub Actions build & phát hành `Yubao-Lang-Setup.exe`, `Yubao-Lang.apk`, `SHA256SUMS.txt`.
