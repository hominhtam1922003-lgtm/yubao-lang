# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN MỞ RỘNG TOÀN DIỆN) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~17:08) trên cây local tại `HEAD` commit `8f567e54` (sau Gaia nghiệm thu lượt 8 `edccea55`, Tab B `b439cf47`, Tab C `94232ed4` & `8f567e54`, Tab A `05c67759` & `4081c26d`).
- **Phạm vi đối chiếu:** Toàn bộ các SPEC đã có thi công trên cây (**8 mã:** `YL-046`, `YL-048`, `YL-052`, `YL-064`, `YL-078`, `YL-096`, `YL-135`, `YL-153`/`YL-132`) **VÀ** kiểm chứng hiện trạng nền/phần chưa thi công cho **7 mã SPEC đã duyệt** (`YL-039`, `YL-042`, `YL-084`, `YL-100`, `YL-111`, `YL-140`, `YL-141`).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự kiểm định độc lập và quyết định trên `BANG-TRANG-THAI.md`.

---

## Phần A — Tổng hợp nhanh toàn bộ 15 mã SPEC

### Nhóm 1: 8 mã SPEC ĐÃ CÓ THI CÔNG trên cây local

| Mã | Trạng thái bảng & Commit | Mức khớp SPEC | Đã làm đúng trọng tâm | Điểm lệch / thiếu chính cần Gaia chú ý |
|---|---|---|---|---|
| **`YL-046`** | `C \| CHỜ NGHIỆM THU` (`94232ed4`) | **~85%** *(xong 100% C, thiếu phần nối A)* | Đo F0 đủ 84 từ (70 deep / 9 shallow / 5 reject), sinh lại `好` đạt **4,38 st deep** + 5 file reject, xuất 2 JSON catalog & test `audioBlockGates` | **Thiếu phần Tab A:** `src/services/duoSessionGenerator.ts` chưa đọc `src/data/zhTone3Catalog.json` để lọc 5 từ `reject` khỏi `buildToneIdentifyQuestion` + chưa có `yl046Tone3Filter.test.ts` |
| **`YL-048`** | `C \| CHỜ NGHIỆM THU` (`8f567e54`) | **~95%** *(xong 100% C, thiếu bump cache K)* | Chuẩn hoá 10 tên riêng trên 30 file ZH, sinh lại 496 MP3 + 17 slow, Whisper 30/30, nâng `LATIN_TOKENS_IN_ZH` thành **hard error** ở `audio-qa-gate.mjs:204` + `content-qa-gates.mjs:562` | **Thiếu phần Tab K:** ghi đè tên file MP3 cũ nhưng `SW_AUDIO_CACHE_NAME` (`releaseVersion.ts:11`, `sw.js:3`) vẫn là `'yubao-lang-audio-v3'` — cần bump `v4` để máy cũ không phát audio đọc sai cũ |
| **`YL-052`** | `B \| ĐÃ ĐÓNG` (`8da402bc`, lượt 8) | **100%** *(phần B)* | `src/services/platformEnv.ts` nhận diện In-App WebView + banner + `AuthModal` + `recorder.ts:55-58` | *(Đã đóng bởi Gaia lượt 8; phần `db.ts` rơi RAM `DT2-049` theo dõi ở `YL-084`)* |
| **`YL-064`** | `B \| CHỜ NGHIỆM THU` (`a8df99c2`) | **~95%** *(gộp `063/066/070`)* | `audioUnlock.ts`, `audioPlayer.ts:playDetailed` (`autoplay-blocked` 0 retry, watchdog `stalled` 8s + 1 retry, OS `pause`), `recorder.ts` `<audio playsinline>` trước Web Audio, `Radio`/`LangRadio`/`Duo` | **Lệch nhỏ:** `src/screens/LangLessonScreen.ts` có `0` dòng xử lý `autoplay-blocked` / `[data-audio-autoplay-prompt]` như `DuoLessonScreen.ts:167, 2094` |
| **`YL-078`** | `B \| CHỜ NGHIỆM THU` (`76bb92b0`) | **~80%** *(xong 100% B, thiếu phần A)* | `sessionDraft.ts` chuẩn SPEC + lưu sau từng câu + `pagehide`/`visibilitychange` + khôi phục `secLeft` ở `Duo`/`Lang`/`MockTest` | **Thiếu phần Tab A:** `authService.ts:760-766` chưa gọi `clearSessionDraft()` khi reset; chưa có cờ pending & listener `online` tự xả sync khi mạng có lại |
| **`YL-096`** | `A \| CHỜ NGHIỆM THU` (`4081c26d`) | **~75%** *(xong 100% A, thiếu UI B)* | `deleteAccountCompletely()` đúng thứ tự `deleteDoc → deleteUser → clearLocal` + `purgeAllScopedKeysForUid` (Gaia lượt 8 xác nhận engine đạt) | **Thiếu toàn bộ UI Tab B:** chưa có `src/components/DeleteAccountModal.ts` và `ForParentsScreen`/`ProfileScreen` có `0` nút gọi `deleteAccountCompletely()` |
| **`YL-135`** | `B \| CHỜ NGHIỆM THU` (`b439cf47`) | **~96%** *(rất sát SPEC)* | `VOICE_RECORDING_POLICY` (cap=1/zero-fill/TTL 5p/`pagehide`/`visibilitychange`/scope), `speechScore` `policy-blocked` nối ở cả 3 màn `Duo:2502`/`Lang:1946`/`AiTutor:122`, bảng 4 mục `ForParentsScreen:71-93`, test 5/5 + cổng tĩnh CI | **Thiếu nhỏ phần Tab A:** `authService.ts:1329, 1345` chưa gọi tường minh `purgeAllRecordedBuffers()` (mới phụ thuộc gián tiếp hook `onAccountScopeChange` ở `main.ts:43`); `registerVoiceCloudPolicyGuard` chưa gọi toàn cục ở `main.ts` |
| **`YL-153` / `YL-132`** | `A \| CHỜ NGHIỆM THU` (`05c67759`) | **~60%** *(xong engine A, chờ UI B)* | `src/services/freeProductionGrader.ts` (338 dòng) + test (232 dòng) + 5-layer mastery ở `srsEngine.ts` theo `SPEC-VONG-HOC.md` | **Chờ Tab B:** chưa dựng màn hình / thẻ bài tự tạo câu nối vào `DuoLessonScreen` & `LangLessonScreen` |

### Nhóm 2: 7 mã SPEC ĐÃ DUYỆT (lượt 8) nhưng CHƯA BẮT ĐẦU THI CÔNG mã mới trên cây local

| Mã | Trạng thái bảng | Bằng chứng đo trên cây local (09/12, ~17:08) | Nền đã có sẵn | Phần còn thiếu so với SPEC (file:dòng) |
|---|---|---|---|---|
| **`YL-039`** | `CHƯA LÀM` | `src/services/safariItpGuard.ts` = **không tồn tại**; `platformEnv.ts` chỉ có `detectInAppBrowser` (`:25`), **0 hàm** `isIosSafariTab` / `isStandalonePwa` | `cacheBudgetManager.ts` (`DT2-019` có `requestPersistentStorage` & `sampleStorageEstimate`) | Thiếu `detectPlatformEnv()` trong `platformEnv.ts`, `safariItpGuard.ts`, thẻ `[data-shell-ios-itp-card]` & `[data-shell-pwa-first-open]` (`YL-053`) trong `AppShell.ts`, chip lưu bền trên `ProfileScreen.ts` |
| **`YL-042`** | `CHƯA LÀM` | `yubaoScore.ts:143-231` chỉ trả 1 số `score (0..120)`, **0 trường** `coverage`/`verified`/`canDo`; `levelBand` (`:201-218`) vẫn in `HSK N`/`B2`/`N3` khi `mockBestPct === 0` | `DT2-073` ĐÃ ĐÓNG (lọc khóa rác, đổi `certLabel` nội bộ) | Thiếu 3 lớp trong `yubaoScore.ts`; `ProfileScreen.ts:167, 174, 180, 186` vẫn còn nút `"Sao chép Chứng nhận"` & 3 badge `"✓ Đạt Chứng nhận HSK/CEFR/JLPT"`; `MockTestScreen.ts:348, 351, 390, 417` & `LearningPathScreen.ts:661` vẫn còn chữ `"Chứng nhận"` |
| **`YL-084`** | `CHƯA LÀM` | `db.ts:184-199` vẫn rơi `createMemoryFallbackDb()` im lặng; `srsEngine.ts:183-196` (`safeDbPut`) chưa tự xả cache + retry khi `QuotaExceededError` | `DT2-056`, `DT2-019`, `YL-056` (`storageGuard.ts:417` `checkQuotaAndPurgeMediaCaches`) | Thiếu `isUsingMemoryFallbackDb()` & gọi `recordIdbWriteFailure` ở `db.ts:186-195` (`DT2-049`), `isQuotaExceededError` + `probeStorageEphemerality` (`YL-055`) ở `storageGuard.ts`, retry 1 lần ở `srsEngine.ts:192`, nút dọn cache ở `AppShell.ts:300` & `ProfileScreen.ts` |
| **`YL-100`** | `CHƯA LÀM` | `src/services/mockExamGenerator.ts` = **không tồn tại**; `MockTestScreen.ts:44-247` vẫn dùng hàm nội bộ cũ | `DT2-004` (`ageContentGate.ts`), `DT2-072/073` | `MockTestScreen.ts:53, 66, 166` chưa lọc `ageContentGate` cho trẻ em; `:84-95` chưa lọc đồng âm Pinyin; `:217-219` mới lọc 3 chuỗi template EN (lọt 5 khung EN + khung `会話で` JA); `:348, 358` vẫn gắn nhãn `HSK/A1-B2/N5-N3` |
| **`YL-111`** (`DT2-020`) | `CHƯA LÀM` | `src/styles/cjk-fonts.css`, `scripts/build-cjk-font-subsets.mjs`, `scripts/verify-font-glyphs.mjs` = **không tồn tại**; `src/main.ts:11-12` vẫn nạp `@fontsource/noto-sans-sc` 1,14 MB | CSP `font-src 'self' data:` (`public/_headers:8`) | Thiếu 4 file WOFF2 subset SC+JP (hiện thiếu 35 glyph ZH + 39 glyph JA, 0 font Nhật), thiếu `--ac-font-ja` ở `app.css:54`, thiếu `lang="zh-Hans"`/`lang="ja"` trên DOM, thiếu `npm run qa:fonts` |
| **`YL-140`** | `CHƯA LÀM` | `src/services/childComplianceGuard.ts` = **không tồn tại** | `DT2-001/002/003/011` ĐÃ ĐÓNG; `DT2-004/005/006/007` CHỜ NGHIỆM THU | `AppShell.ts:267` & `ProfileScreen.ts:149-151` vẫn mở thẳng `AuthModal` không qua `ParentGateModal` cho hồ sơ `4-6`/`7-11`; thiếu khóa cứng `allowAnonymousTelemetry`/`allowLiveAiConversation` ở `ageBandPolicy.ts`; thiếu mục song ngữ COPPA trên `#/privacy` |
| **`YL-141`** | `CHƯA LÀM` | `src/screens/PrivacyScreen.ts` & `src/services/privacyConsent.ts` = **không tồn tại**; `src/router.ts:122-146` **chưa có route `#/privacy`** | `DT2-011`, `YL-096` engine, `YL-135` bảng 4 dòng | Thiếu route công khai `#/privacy` (6 mục NĐ 13/2023/NĐ-CP), thiếu checkbox đồng ý mặc định `checked=false` trong `AuthModal.ts:105-173`, thiếu lưu bằng chứng `privacyPolicyVersion`/`privacyConsentAt` trong `SettingsRecord` (`db.ts:79-115`) |

---

## Phần B — Chi tiết đối chiếu cho 8 mã SPEC đã có thi công trên cây

### 1. `YL-046` — Thanh 3 giọng mẫu (`SPEC-YL-046-THANH-3-GIONG-MAU.md`)
- **Commit:** `94232ed4` (`C | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. `scripts/audit-zh-tone3-f0.mjs:1-357`: quét động 12 file `words.json`, giải mã MP3 → PCM `f32le` 24 kHz qua `ffmpeg`, cắt khoảng lặng RMS 10%, lọc `medianFilter3`, tính `dipSemitones` & `classifySyllableToneContour` đúng ngưỡng `deep >= 1.0`, `shallow >= 0.35`, `unvoicedRatio <= 0.6`.
  2. `docs/audit/zh-tone3-f0-catalog.json` (2.284 dòng) & `src/data/zhTone3Catalog.json` (104 dòng): đủ **84/84** từ đơn thanh 3 (`70 deep`, `9 shallow`, `5 reject`), có hồ sơ sinh lại tại `docs/audit/yl-046-regen-results.json`.
  3. `content/stage-1/words.json:380` (`w-014`, `好`): đã thay sang `audio/teacher-ec4589ca8bd2.mp3` đạt **4,38 semitone (`deep`)** và xoá file cũ `teacher-a461f81f363c.mp3` (cùng 5 file reject khác), giữ 0 mồ côi.
  4. `src/services/audioBlockGates.test.ts` (+34 dòng) & `scripts/verify-content-readings.mjs` (+61 dòng): đã thêm test kiểm `zhTone3Catalog.json` & `w-014`.
- **Lệch / Thiếu so với SPEC (chờ phối hợp Tab A):**
  1. `src/services/duoSessionGenerator.ts`: chưa import `src/data/zhTone3Catalog.json`, chưa có `isEligibleTone3TeachingSample` / `prioritizeDeepTone3Samples` trong `buildToneIdentifyQuestion()` → **5 từ `reject` trong `zhTone3Catalog.json` hiện chưa bị chặn ở runtime bài luyện thanh**.
  2. Chưa có tệp test riêng `src/services/yl046Tone3Filter.test.ts` kiểm 200 câu `tone-identify` cho thanh 3 có 0 lần chọn từ `reject`.

---

### 2. `YL-048` — Tên riêng Latin trong câu ZH (`SPEC-YL-048-TEN-RIENG-LATIN-ZH.md`)
- **Commit:** `8f567e54` (`C | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. `scripts/data/zh-latin-policy.json` (21 dòng) & `scripts/fix-yl048-zh-latin.mjs` (230 dòng): chuẩn hoá đủ 10 tên riêng trên **30 tệp JSON ZH** (đồng bộ cả `hanzi` và `pinyin`), xuất manifest đầy đủ `docs/audit/yl-048-affected-audio.json` (5.949 dòng).
  2. Sinh lại **496 file MP3 + 17 file slow**, cập nhật `public/audio/zh/slow-manifest.json` & báo cáo loudness `docs/audit/yl-067-loudness-report.json`.
  3. `docs/audit/yl-048-whisper-verify.json` (297 dòng): có bằng chứng chép kiểm Whisper **30/30** mẫu (vượt tiêu chí `≥ 20` mẫu của SPEC!).
  4. `scripts/audio-qa-gate.mjs:159-161, 203-204`: đã nạp `zh-latin-policy.json` và nâng `LATIN_TOKENS_IN_ZH` từ `warnings` lên **`errors.push(...)`**; `scripts/content-qa-gates.mjs:562` đã cắm cổng vào `qa:content`; `src/services/audioBlockGates.test.ts` (+40 dòng) đã có test chặn tái phát.
- **Lệch / Thiếu so với SPEC (cần Tab K chốt trước phát hành):**
  1. **Chưa bump `SW_AUDIO_CACHE_NAME`:** Commit `8f567e54` ghi đè tại chỗ hàng trăm file `public/audio/female-*.mp3` / `teacher-*.mp3` giữ nguyên tên file cũ, nhưng `src/config/releaseVersion.ts:11` và `public/sw.js:3` vẫn để **`'yubao-lang-audio-v3'`**. Theo `SPEC-YL-048` Mục 2.2 & Bảng 3, Tab K cần bump lên `'yubao-lang-audio-v4'` để trình duyệt người học cũ xả cache file đọc sai `"Yubao"` trước đây (`YL-068`).

---

### 3. `YL-064` (+ `YL-063` / `YL-066` / `YL-070`) — Autoplay & `AudioContext` `interrupted` (`SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md`)
- **Commit:** `a8df99c2` (`B | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. `src/services/audioUnlock.ts:1-87` + `src/main.ts`: đầy đủ `configureIosPlaybackAudioSession()`, `ensureAudioContextRunning()` (xử lý cả `'suspended'` và `'interrupted'`), `installGlobalAudioUnlockHook()`.
  2. `src/services/audioPlayer.ts:28-332`: `playDetailed()`, `getLastFailureReason()`, `onOsInterrupted()`, phân biệt `NotAllowedError` → `'autoplay-blocked'` (0 retry), watchdog `stalled` 8.000 ms + 1 retry (`YL-066`), bắt OS `pause` (`YL-070`), `playSfx()` gọi `ensureAudioContextRunning()`.
  3. `src/services/recorder.ts:404-445`: `audioService.stop()` + `configureIosPlaybackAudioSession()` + ưu tiên `<audio playsinline>` trước Web Audio (`YL-063`).
  4. `RadioScreen.ts:165, 263, 340, 475`, `LangRadioScreen.ts:178, 331`, `DuoLessonScreen.ts:167-169, 2094`, `yl064AudioResilience.test.ts` (352 dòng): không rơi TTS khi `autoplay-blocked`, hiện `[data-audio-autoplay-prompt]`, đồng bộ OS `pause`.
- **Lệch / Thiếu nhỏ so với SPEC:**
  1. `src/screens/LangLessonScreen.ts`: có **0 dòng** xử lý `autoplay-blocked` / `[data-audio-autoplay-prompt]` (SPEC Mục 2.4 yêu cầu cả `DuoLessonScreen` và `LangLessonScreen`; hiện EN/JA phát qua `langSpeech.ts:speakLangText` mà chưa chuyển trạng thái `'autoplay-blocked'` lên UI).

---

### 4. `YL-078` (+ `YL-057` / `YL-059`) — Lưu nháp phiên học & sync offline (`SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md`)
- **Commit:** `76bb92b0` (`B | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. `src/services/sessionDraft.ts:1-187`: khớp 100% thiết kế SPEC (`SESSION_DRAFT_KEY`, TTL 2h bằng `getTrustedNowMs()`, trần 24 KB, `safeScopedSetItem`, tự dọn JSON cắt cụt, `renderSessionDraftBannerHtml`). Đã được `localDataCrypto.ts:37` (`'yubao-session-'`) tự động bọc phong bì `ybsec1:`!
  2. `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `MockTestScreen.ts` & `yl078SessionDraft.test.ts` (337 dòng): lưu sau từng câu + `pagehide`/`visibilitychange`, khôi phục `secLeft` & banner `[data-session-draft-banner]`.
- **Lệch / Thiếu so với SPEC (phần Tab A chưa làm):**
  1. `src/services/authService.ts:760-766`: `clearAllLocalLearningDataUnlocked()` **chưa gọi `clearSessionDraft()`**.
  2. `src/services/authService.ts`: **chưa có** cờ `yubao-pending-cloud-sync-v1` khi học offline và **chưa có** listener `window.addEventListener('online', ...)` tự xả `syncCloudProgress()` (SPEC Mục 2.3 & Tiêu chí #5).

---

### 5. `YL-096` — Xoá tài khoản triệt để (`SPEC-YL-096-XOA-TAI-KHOAN.md`)
- **Commit:** `4081c26d` (`A | CHỜ NGHIỆM THU` — Gaia lượt 8 đã xác nhận phần engine đạt).
- **Đã làm đúng SPEC:**
  1. `src/services/storageGuard.ts:367-400` + `purgeAllScopedKeysForUid(uid)`.
  2. `src/services/authService.ts:1221-1343`: `deleteAccountCompletely()` đúng thứ tự `deleteDoc` (`:1246`) → `deleteUser` (`:1271`) → `clearAllLocalLearningDataUnlocked` + `purgeAllScopedKeysForUid` + xoá `syncMetaKey` (`:1313`) → `notify({ kind: 'guest' })` (`:1333`), đủ 4 nhánh lỗi + `yl096DeleteAccount.test.ts` (210 dòng).
- **Lệch / Thiếu so với SPEC (phần Tab B chưa làm):**
  1. `src/components/DeleteAccountModal.ts` **chưa tồn tại**; `ForParentsScreen.ts` và `ProfileScreen.ts` có **0 nút** gọi `deleteAccountCompletely()` → chưa có đường UI cho người dùng/phụ huynh xoá tài khoản Firebase Auth.
  2. `src/services/authService.ts:1329`: chưa gọi tường minh `purgeAllRecordedBuffers()`.
  3. Lưu ý cạnh (`authService.ts:1292-1304`): khi `deleteUser` gặp `requires-recent-login`, tài liệu cloud đã `deleteDoc` trắng mà không ghi tombstone rỗng nên máy cũ đồng bộ giữa chừng vẫn có cửa sổ nhỏ đẩy lại dữ liệu trước khi user re-auth xong.

---

### 6. `YL-135` — Chính sách & cưỡng chế vòng đời bản thu giọng nói `D-13` (`SPEC-YL-135-VONG-DOI-GIONG-NOI.md`)
- **Commit:** `b439cf47` (`B | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. `src/services/recorder.ts:131-188, 261-370`: `VOICE_RECORDING_POLICY` (0s server, cap=1 RAM, TTL 5p, cấm storage đĩa), `zeroFillAudioBuffer`, `purgeAllRecordedBuffers`, `installVoiceLifecyclePurgeHooks` (`pagehide`, `visibilitychange`, `onAccountScopeChange`).
  2. `src/main.ts:20, 43` & `src/services/parentProfileStore.ts:33, 321`: đã gắn hook lúc khởi động và purge khi đổi hồ sơ con.
  3. `src/services/speechScore.ts:395, 402-411, 505-512, 717`: phòng thủ chiều sâu `'policy-blocked'`, và **cả 3 màn hình gọi mic** (`DuoLessonScreen.ts:2502`, `LangLessonScreen.ts:1946`, `AiTutorScreen.ts:122`) đều đã truyền `voiceCloudPolicy: { allowed: isVoiceCloudAllowedForSettings(settings) }`.
  4. `src/screens/ForParentsScreen.ts:71-93`: đủ bảng 4 câu hỏi `D-13` (`[data-voice-lifecycle-table]`).
  5. `src/services/yl135VoiceLifecycle.test.ts` (296 dòng): đủ 5/5 nhóm test kể cả cổng kiểm tĩnh CI.
- **Lệch / Thiếu nhỏ so với SPEC:**
  1. `src/services/authService.ts:1329, 1345`: `signOutAccount()` và `deleteAccountCompletely()` chưa gọi tường minh `purgeAllRecordedBuffers()` (đang bàn giao Tab A — hiện hoạt động gián tiếp qua `onAccountScopeChange` khi `main.ts` chạy).
  2. `src/main.ts`: chưa gọi `registerVoiceCloudPolicyGuard(...)` toàn cục làm lưới dự phòng cho màn hình tương lai (3/3 màn hình hiện tại đã truyền `voiceCloudPolicy` trực tiếp nên chưa có lỗ hổng live).
  3. `src/services/recorder.ts:182`: dùng `Date.now()` cho `createdAtMs` (metadata debug; có thể đồng bộ sang `getTrustedNowMs()`).

---

### 7. `YL-052` — In-App WebView (`SPEC-YL-052-INAPP-WEBVIEW.md`)
- **Commit:** `8da402bc` (`B | ĐÃ ĐÓNG` tại Gaia lượt 8).
- **Ghi nhận đối chiếu:** Đã khớp phần Tab B (`platformEnv.ts`, banner thoát WebView, cảnh báo Google OAuth ở `AuthModal`, thông báo `recorder.ts:55-58`). Phần phối hợp Tab A ở `db.ts:186-195` (rơi RAM im lặng `DT2-049`) tiếp tục theo dõi tập trung tại **`YL-084`**.

---

### 8. `YL-153` / `YL-132` — Tự tạo câu (`SPEC-VONG-HOC.md`)
- **Commit:** `05c67759` (`A | CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:** `src/services/freeProductionGrader.ts` (338 dòng) cài đủ chấm 2 tầng + test `freeProductionGrader.test.ts` (232 dòng) + 5-layer mastery trong `src/services/srsEngine.ts` (+38 dòng).
- **Lệch / Thiếu so với SPEC:** Chờ Tab B dựng UI bài tự tạo câu trong `DuoLessonScreen.ts` và `LangLessonScreen.ts` theo Mục 1.3 `SPEC-VONG-HOC.md`.
