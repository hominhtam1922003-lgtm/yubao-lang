# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC — 7 MÃ (`YL-046`, `048`, `064`, `078`, `084`, `096`, `135`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~16:40) trên cây local tại `HEAD` sau commit `a8df99c2` (đã gồm cả thay đổi đang dở trong working tree của các tab).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự chạy kiểm định độc lập và quyết định trạng thái trên `BANG-TRANG-THAI.md`.

---

## Tóm tắt nhanh 7 mã

| Mã | Trạng thái trên bảng | Mức khớp SPEC hiện tại | Điểm cần Gaia lưu ý nhất khi nghiệm thu |
|---|---|---|---|
| **`YL-046`** | `C \| ĐANG LÀM` | ~55% *(đang dở trong working tree)* | Đã có `audit-zh-tone3-f0.mjs` & đổi MP3 mới cho `好`; **còn thiếu** 2 file catalog JSON (`docs/audit/zh-tone3-f0-catalog.json`, `src/data/zhTone3Catalog.json`), bộ lọc Tab A ở `duoSessionGenerator.ts` và test |
| **`YL-048`** | `C \| ĐANG LÀM` | 0% *(mới nhận mã)* | Chưa tạo `zh-latin-policy.json`; `audio-qa-gate.mjs:196` vẫn chỉ `warnings.push`; 296 vị trí Latin ZH chưa xử lý |
| **`YL-064`** | `B \| CHỜ NGHIỆM THU` (`a8df99c2`) | **~95%** *(rất sát SPEC)* | Gần trọn vẹn cả 4 mã (`064/063/066/070`); **lệch nhỏ duy nhất:** `LangLessonScreen.ts` chưa có xử lý `autoplay-blocked` / `data-audio-autoplay-prompt` như `DuoLessonScreen.ts` |
| **`YL-078`** | `B \| CHỜ NGHIỆM THU` (`76bb92b0`) | **~80%** *(xong phần B, thiếu phần A)* | `sessionDraft.ts` & 3 màn hình rất chuẩn SPEC; **thiếu phần bàn giao Tab A** trong `authService.ts` (`clearSessionDraft()` khi reset + cờ `pending` & listener `online` tự xả sync) |
| **`YL-084`** | `CHƯA LÀM` | ~30% *(mới có nền `DT2-019`/`YL-056`)* | Chưa bắt đầu thi công 4 lỗ hổng lõi (`db.ts` rơi RAM im lặng `DT2-049`, `safeDbPut` retry `QuotaExceededError`, Safari 17+ Private Mode `YL-055`, UI dọn cache) |
| **`YL-096`** | `A \| CHỜ NGHIỆM THU` (`4081c26d`) | **~75%** *(xong engine A, thiếu UI B)* | Engine `deleteAccountCompletely` + `purgeAllScopedKeysForUid` đạt chuẩn thứ tự `deleteDoc → deleteUser → clearLocal`; **thiếu hoàn toàn UI Tab B** (`DeleteAccountModal.ts` + nút trên `ForParentsScreen`/`ProfileScreen`) |
| **`YL-135`** | `B \| ĐANG LÀM` *(gần xong trên working tree)* | **~92%** *(rất sát SPEC)* | Đã vá `AiTutorScreen`, dựng bảng 4 mục `D-13` trên `ForParentsScreen`, `recorder.ts` TTL/zero-fill/purge, `yl135VoiceLifecycle.test.ts`; **lệch 2 điểm nối runtime:** `registerVoiceCloudPolicyGuard()` chưa gọi ở production (`main.ts`) và `authService.ts` chưa gọi tường minh `purgeAllRecordedBuffers()` |

---

## Chi tiết đối chiếu từng mã

### 1. `YL-046` — Thanh 3 giọng mẫu (`SPEC-YL-046-THANH-3-GIONG-MAU.md`)
- **Trạng thái cây local:** `C | ĐANG LÀM` (đang có file mới & sửa dở chưa commit trong working tree).
- **Đã làm đúng SPEC:**
  1. `scripts/audit-zh-tone3-f0.mjs:1-357` *(untracked WIP)*: bám sát Mục 2.1 của SPEC — quét động 12 tệp `words.json` (`:37-80`), giải mã MP3 qua `ffmpeg` về PCM `f32le` mono 24 kHz (`:82-91`), cắt khoảng lặng RMS 10% (`:93-121`), lọc glitch nhảy quãng tám `medianFilter3` (`:124-132`), chuẩn hoá semitone & gọi `classifySyllableToneContour` từ `audio-qa-gate.mjs` (`:141-178`) với đúng 3 ngưỡng `deep >= 1.0 st`, `shallow >= 0.35 st`, `maxUnvoicedRatio = 0.6` (`:31-35`).
  2. `content/stage-1/words.json:380` (`id: "w-014"`, `好`): đã thay sang file MP3 hash mới `audio/teacher-ec4589ca8bd2.mp3` (xoá file cũ `public/audio/teacher-a461f81f363c.mp3`, cùng 5 file từ đơn thanh 3 khác đang thay hash mới ở `stage-1/2/3`).
- **Lệch / Thiếu so với SPEC:**
  1. **Thiếu 2 tệp xuất kết quả bắt buộc:** `docs/audit/zh-tone3-f0-catalog.json` (báo cáo F0 đủ 84 từ + kiểm chứng đích danh `好`, `往`, `渴`) và `src/data/zhTone3Catalog.json` đều chưa tồn tại trên đĩa.
  2. **Thiếu phần phối hợp Tab A:** `src/services/duoSessionGenerator.ts` chưa đọc `zhTone3Catalog.json` để loại `rejectedWordIds` & ưu tiên `deepWordIds` trong `buildToneIdentifyQuestion()`; chưa có `src/services/yl046Tone3Filter.test.ts`.
  3. **Thiếu test cổng audio & chứng cứ Whisper:** `src/services/audioBlockGates.test.ts` chưa có ca kiểm `w-014` (`好`) đạt `deep`; chưa có kết quả chép kiểm Whisper khoá `zh` + loudness G6 cho các file mới sinh.

---

### 2. `YL-048` — Tên riêng Latin trong câu ZH (`SPEC-YL-048-TEN-RIENG-LATIN-ZH.md`)
- **Trạng thái cây local:** `C | ĐANG LÀM` (chưa ghi nhận thay đổi code/nội dung trên cây local).
- **Đã làm đúng SPEC:** Chưa có hạng mục nào được triển khai trên đĩa.
- **Lệch / Thiếu so với SPEC:**
  1. `scripts/data/zh-latin-policy.json` và `scripts/fix-yl048-zh-latin.mjs` chưa tồn tại.
  2. `scripts/audio-qa-gate.mjs:196` vẫn giữ `warnings.push(\`LATIN_TOKENS_IN_ZH:${undeclared.join(',')}\`)` thay vì nâng lên `errors.push(...)` có đọc `allowedTechnicalExceptions`.
  3. 30 tệp JSON ZH trong `content/` vẫn còn ~296 vị trí Latin (`Yubao`, `Linh`…); chưa sinh lại ~279 MP3 và chưa có `docs/audit/yl-048-whisper-verify.json`.

---

### 3. `YL-064` (+ `YL-063` / `YL-066` / `YL-070`) — Autoplay & `AudioContext` `interrupted` (`SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md`)
- **Trạng thái cây local:** `B | CHỜ NGHIỆM THU` (commit `a8df99c2`).
- **Đã làm đúng SPEC:**
  1. `src/services/audioUnlock.ts:1-87`: cài đặt đủ `AudioPlayFailureReason`, `AudioPlayResult`, `configureIosPlaybackAudioSession()` (`:27-41`), `ensureAudioContextRunning()` xử lý cả `'suspended'` và `'interrupted'` (`:47-60`), `installGlobalAudioUnlockHook()` (`:66-87`) và đã nối khởi chạy trong `src/main.ts`.
  2. `src/services/audioPlayer.ts:28-260`: có `getLastFailureReason()`, `onOsInterrupted()` (`:40-45`), `playDetailed()` phân biệt `NotAllowedError` → `'autoplay-blocked'` với 0 retry (`:234-238`), watchdog `stalled` `DEFAULT_STALLED_TIMEOUT_MS = 8_000` + retry 1 lần (`:13, :158-214`, phủ `YL-066`), bắt sự kiện OS `pause` bắn `emitOsInterrupted()` (`:216-225`, phủ `YL-070`), `playSfx()` gọi `ensureAudioContextRunning()`.
  3. `src/services/recorder.ts:400-445`: `playRecordedAudio()` gọi `audioService.stop()` (`:406`), `configureIosPlaybackAudioSession()` (`:408`), ưu tiên `<audio playsinline>` kênh Media trước Web Audio (`:411-420`, phủ `YL-063`), và dùng `ensureAudioContextRunning()` cho nhánh fallback Web Audio.
  4. `src/screens/RadioScreen.ts:165, 263, 340, 475`, `src/screens/LangRadioScreen.ts:178, 331`, `src/screens/DuoLessonScreen.ts:167-169, 2094`: đã không rơi sang `speakChineseTts` khi `reason === 'autoplay-blocked'`, hiển thị `[data-audio-autoplay-prompt]`, và lắng nghe `onOsInterrupted()` đồng bộ trạng thái dừng/tiếp tục trên Radio.
  5. `src/services/yl064AudioResilience.test.ts` (352 dòng): phủ đủ nhóm test unit & DOM cho `YL-064`/`063`/`066`/`070`.
- **Lệch / Thiếu so với SPEC (cần Gaia xem xét):**
  1. **Thiếu tại `src/screens/LangLessonScreen.ts`:** SPEC Mục 2.4 & Bảng 3 liệt kê cả `DuoLessonScreen.ts` và `LangLessonScreen.ts` hiển thị gợi ý chạm nghe khi câu nghe mở đầu bị `'autoplay-blocked'`; hiện `LangLessonScreen.ts` có **0 dòng** kiểm `autoplay-blocked` / `playDetailed` / `data-audio-autoplay-prompt` (do phát âm EN/JA đi qua `langSpeech.ts:speakLangText` mà chưa truyền kết quả `autoplay-blocked` lên màn hình).
  2. **Lưu ý liên thông `YL-043` tại `RadioScreen.ts`:** Khi lỗi mạng (không phải `autoplay-blocked`), nhánh fallback `speakChineseTts` vẫn được giữ tạm (thuộc phạm vi `YL-043`, không vi phạm `YL-064`).

---

### 4. `YL-078` (+ `YL-057` / `YL-059`) — Lưu nháp phiên học & sync offline (`SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md`)
- **Trạng thái cây local:** `B | CHỜ NGHIỆM THU` (commit `76bb92b0`).
- **Đã làm đúng SPEC (trọn vẹn phần Tab B):**
  1. `src/services/sessionDraft.ts:1-187`: khớp 100% schema & hằng số SPEC (`SESSION_DRAFT_KEY = 'yubao-session-draft-v1'`, `SESSION_DRAFT_TTL_MS = 2 * 60 * 60_000` qua `getTrustedNowMs()`, `MAX_DRAFT_CHARS = 24_000`, dùng `safeScopedGetItem/SetItem/RemoveItem` — 0 `sessionStorage`, tự dọn JSON hỏng/cắt cụt trả `null`, có `renderSessionDraftBannerHtml`).
  2. `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/MockTestScreen.ts`: đã lưu nháp ngay sau từng câu + gắn/gỡ `pagehide` & `visibilitychange`, hiện `[data-session-draft-banner]` với `[data-draft-resume]` / `[data-draft-restart]`, bảo toàn đồng hồ `secLeft` ở `MockTestScreen`, và gọi `clearSessionDraft()` khi hoàn thành bài.
  3. `src/services/yl078SessionDraft.test.ts` (337 dòng): phủ test lưu sau từng câu, JSON cắt cụt, TTL 2h và cô lập theo `uid`.
- **Lệch / Thiếu so với SPEC (phần Tab A chưa thi công — chưa đủ điều kiện đóng trọn `YL-078`):**
  1. **Thiếu `clearSessionDraft()` trong `src/services/authService.ts:760-766`:** `clearAllLocalLearningDataUnlocked()` chưa gọi `clearSessionDraft()` — sau khi reset toàn bộ tiến độ (`DT2-076`), bản nháp phiên cũ vẫn có thể còn nằm trong `localStorage` scoped!
  2. **Thiếu cờ pending & tự đồng bộ khi có mạng lại (`SPEC-YL-078` Mục 2.3 & Tiêu chí #5):** `src/services/authService.ts` hiện có **0 dòng** đặt cờ `yubao-pending-cloud-sync-v1` khi học offline và **0 listener `window.addEventListener('online', ...)`** tự xả `syncCloudProgress()` khi mạng hồi phục. *(Tab B đã ghi chú bàn giao rõ phần này cho Tab A trên bảng.)*
  3. **Tùy chọn chưa làm:** `src/services/localDataCrypto.ts` chưa liệt kê `SESSION_DRAFT_KEY` vào nhóm khóa nhạy cảm mã hoá `ybsec1` (mức ưu tiên thấp vì nháp tự xoá sau 2 giờ và không chứa email/SĐT).

---

### 5. `YL-084` (+ `DT2-049` / `YL-055`) — Quota lưu trữ & lỗi ghi IndexedDB (`SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md`)
- **Trạng thái cây local:** `CHƯA LÀM` (chưa tab nào nhận thi công).
- **Đã có sẵn từ mã nền (`DT2-056`, `DT2-019`, `YL-056`):**
  1. `src/services/storageGuard.ts:153-180` (verify read-back + RAM buffer cho `localStorage`) và `storageGuard.ts:417-465` (`checkQuotaAndPurgeMediaCaches` xả cache media khi `>= 80%`).
  2. `src/services/cacheBudgetManager.ts` (LRU audio/strokes + `requestPersistentStorage` + `sampleStorageEstimate`).
- **Lệch / Thiếu toàn bộ 4 hạng mục mới của `SPEC-YL-084`:**
  1. `src/services/db.ts:184-199`: `getDb()` vẫn rơi im lặng sang `createMemoryFallbackDb()` mà **không gọi `recordIdbWriteFailure()`** và **chưa xuất `isUsingMemoryFallbackDb()`** (`DT2-049`).
  2. `src/services/srsEngine.ts:183-196` (`safeDbPut`): chỉ ghi nhận lỗi, **chưa nhận diện `isQuotaExceededError(err)`** để tự xả cache media + thử ghi lại 1 lần.
  3. `src/services/storageGuard.ts`: **chưa có** `isQuotaExceededError()`, `suspectedPrivateMode`, `quotaPressureHigh`, `probeStorageEphemerality()` (`YL-055`).
  4. `src/components/AppShell.ts:300-306` & `src/screens/ProfileScreen.ts`: chưa mở rộng banner cho 3 nhánh (RAM fallback / Private Mode / quota pressure) và chưa có nút `[data-pr-purge-media-cache]` + dòng hiển thị `usageMb / quotaMb`.

---

### 6. `YL-096` — Xoá tài khoản triệt để & chống xoá nhầm (`SPEC-YL-096-XOA-TAI-KHOAN.md`)
- **Trạng thái cây local:** `A | CHỜ NGHIỆM THU` (commit `4081c26d` — xong phần engine Tab A, chờ phần UI Tab B).
- **Đã làm đúng SPEC (toàn bộ phần Tab A):**
  1. `src/services/storageGuard.ts:367-400` + `purgeAllScopedKeysForUid`: quét sạch 100% khóa `::u:${uid}` trong `localStorage` và `ramBuffer` mà không chạm tài khoản khác hay khóa thiết bị chung.
  2. `src/services/authService.ts:1221-1343`: `deleteAccountCompletely()` thực thi đúng thứ tự **Bước 1 `deleteDoc` (`:1246-1269`) → Bước 2 `deleteUser` (`:1271-1311`) → Bước 3 `clearAllLocalLearningDataUnlocked` + `purgeAllScopedKeysForUid` + xoá `syncMetaKey` (`:1313-1330`) → Bước 4 `notify({ kind: 'guest' })` (`:1333`)**; xử lý chính xác `not-signed-in`, `offline`, `cloud-delete-failed` (dừng sớm 0 gọi `deleteUser`), và `auth/requires-recent-login` (`dataAlreadyCleared: true`).
  3. `src/services/yl096DeleteAccount.test.ts` (210 dòng): kiểm đủ thứ tự gọi, cô lập đa tài khoản và các ca lỗi.
- **Lệch / Thiếu so với SPEC (chặn đóng trọn `YL-096` cho tới khi Tab B làm xong):**
  1. **Thiếu toàn bộ tầng UI (phần Tab B):** `src/components/DeleteAccountModal.ts` **chưa tồn tại**; `src/screens/ForParentsScreen.ts` và `src/screens/ProfileScreen.ts` có **0 lời gọi `deleteAccountCompletely()`** → người học/phụ huynh chưa có bất kỳ nút nào trên giao diện để xoá tài khoản Firebase Auth (chưa có ô gõ `"XOA"` chống xoá nhầm, chưa có luồng bấm re-auth khi gặp `requires-recent-login`).
  2. **Thiếu lời gọi tường minh `purgeAllRecordedBuffers()` trong `src/services/authService.ts:1329`** (hiện chỉ xoá gián tiếp qua `onAccountScopeChange` nếu `main.ts` đã khởi động).
  3. **Ghi chú biên cạnh để Gaia cân nhắc (`authService.ts:1292-1304`):** Nếu `deleteDoc` đã chạy thành công rồi `deleteUser` gặp `requires-recent-login`, tài liệu cloud hiện bị xoá trống chứ không ghi tombstone rỗng; rủi ro nhỏ là một thiết bị cũ thứ hai đồng bộ đúng khoảng thời gian giữa chừng có thể đẩy lại bản cũ trước khi user hoàn tất re-auth.

---

### 7. `YL-135` — Chính sách & cưỡng chế vòng đời bản thu giọng nói `D-13` (`SPEC-YL-135-VONG-DOI-GIONG-NOI.md`)
- **Trạng thái cây local:** `B | ĐANG LÀM` (đã triển khai hầu hết trên cây local + commit `db252ea5`, đang hoàn thiện trước khi chuyển `CHỜ NGHIỆM THU`).
- **Đã làm đúng SPEC:**
  1. **Vá triệt để lỗ hổng `AiTutorScreen.ts:7, 93-153`** (`db252ea5`): nút `[data-ai-mic]` nay bắt buộc đi qua `requestVoiceCloudGate({ settings, ... })` — hồ sơ trẻ em bị chặn ngay từ đầu (`start = 0`).
  2. **`src/services/recorder.ts:131-188, 261-370`:** Đầy đủ `VOICE_RECORDING_POLICY` (`0s` server, `maxLiveRamRecordings = 1`, `maxRamTtlMs = 5 * 60_000`, `allowPersistentClientStorage = false`), `zeroFillAudioBuffer()` (`:156-169`), tự `purgeAllRecordedBuffers()` khi ghi bản mới (`:173-175`), `setTimeout` TTL 5 phút (`:176-178`), `installVoiceLifecyclePurgeHooks()` gắn `pagehide`, `visibilitychange(hidden)`, `onAccountScopeChange` (`:343-370`), và helper test (`:328-335`).
  3. **`src/main.ts:20, 43` & `src/services/parentProfileStore.ts:33, 321`:** Đã gọi `installVoiceLifecyclePurgeHooks()` lúc khởi động và `purgeAllRecordedBuffers()` khi chuyển hồ sơ con.
  4. **`src/services/speechScore.ts:395, 402-411, 505-512, 717`:** Đã bổ sung lỗi `'policy-blocked'`, `VoiceCloudPolicyCheck`, `registerVoiceCloudPolicyGuard()` và kiểm tra chặn trước khi gọi `new ctor()`.
  5. **`src/screens/ForParentsScreen.ts:71-93`:** Đã dựng bảng `[data-voice-lifecycle-table]` đủ 4 dòng *Lưu ở đâu? · Lưu bao lâu? · Ai nghe được? · Xoá thế nào?* đúng `D-13`.
  6. **`src/services/yl135VoiceLifecycle.test.ts:88-270`:** Đủ 5 nhóm test theo SPEC (gồm cả cổng kiểm tĩnh CI ở mục 5!).
- **Lệch / Thiếu nhỏ còn lại (cần vá trước khi chốt `CHỜ NGHIỆM THU`):**
  1. **`registerVoiceCloudPolicyGuard()` chưa được nối lúc chạy thật (`0` điểm gọi production):** Kiểm grep toàn `src/` xác nhận `registerVoiceCloudPolicyGuard` (`speechScore.ts:410`) chỉ được gọi trong file test (`yl135VoiceLifecycle.test.ts:169`), chưa gọi trong `src/main.ts`, và 3 màn hình `DuoLessonScreen`/`LangLessonScreen`/`AiTutorScreen` chưa truyền `voiceCloudPolicy` vào `recognizeOnce(...)` → lớp phòng thủ chiều sâu bên trong `speechScore.ts:508` đang bị bỏ trống ở runtime nếu một màn hình mới quên bọc `requestVoiceCloudGate`.
  2. **`src/services/authService.ts:1329, 1345`:** `signOutAccount()` và `deleteAccountCompletely()` chưa gọi tường minh `purgeAllRecordedBuffers()` (đang chỉ dựa vào `onAccountScopeChange` từ `main.ts:43`).
  3. **Chi tiết nhỏ (`src/services/recorder.ts:182`):** `createdAtMs: Date.now()` dùng đồng hồ máy thay vì `getTrustedNowMs()` (không ảnh hưởng TTL vì TTL dùng `setTimeout`, nhưng đồng bộ `getTrustedNowMs()` sẽ nhất quán hơn với `DT2-070`).
