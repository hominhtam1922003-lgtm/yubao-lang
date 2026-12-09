# ĐẶC TẢ KỸ THUẬT — `YL-135`: CHÍNH SÁCH & CƯỠNG CHẾ KỸ THUẬT VÒNG ĐỜI BẢN THU GIỌNG NÓI NGƯỜI HỌC / TRẺ EM (`D-13`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `1fa674c2`, sau `DT2-001`, `DT2-011` ĐÃ ĐÓNG và `DT2-007` `fa73f598` đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-135`** (**P1 · Ưu tiên ngang Top 10 Atlas `SEC-03`** — Bản thu giọng người học, gồm giọng trẻ em, chưa có chính sách vòng đời hoàn chỉnh và cơ chế cưỡng chế kỹ thuật).
- **Mã liên thông / cổng mở đường:**
  - **Cổng điều kiện cứng (`D-13`):** Phải hoàn tất trước khi mở rộng tính năng thu âm/phân tích giọng ở **`YL-143`** (so contour F0), **`YL-144`** (chấm thanh F0) và **`YL-147`** (Bot GĐ3).
  - Liên thông trực tiếp với `DT2-007` (công bố & tắt mặc định Web Speech cho trẻ em), `YL-141` (`SPEC-YL-141` mục `#/privacy`), `YL-096` (`SPEC-YL-096` xoá tài khoản) và `YL-140` (COPPA).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 13 ưu tiên ngang Top 10 `SEC-03`, Mục 19 phát hiện #4 về giọng trẻ gửi tới máy chủ Apple/Google).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-135`, **`D-13`**: chốt rõ bản thu lưu ở đâu, bao lâu, ai nghe được, xoá thế nào; **`D-08`** tập hiệu chuẩn GĐ3 thu riêng ngoài app với giấy đồng ý riêng — không lấy lén từ người dùng app!).
  - **4 nguyên tắc bất biến của chính sách vòng đời giọng nói (`D-13`):**
    1. **Lưu ở đâu:** 100% bản thu WAV / mảng PCM thô của app **CHỈ tồn tại trong RAM cục bộ** của trình duyệt — **0 byte** được ghi xuống `localStorage`, `IndexedDB`, `Cache Storage` hay gửi lên bất kỳ máy chủ Yubao/Firebase nào.
    2. **Lưu bao lâu:** Tối đa **1 bản thu duy nhất** (của câu đang luyện hiện tại), tự động huỷ ngay khi: (a) tạo bản thu mới, (b) chuyển câu, (c) rời màn hình/unmount, (d) đóng tab/ẩn trang (`pagehide`/`visibilitychange`), (e) đăng xuất/đổi hồ sơ con, hoặc (f) quá hạn tối đa **5 phút** không thao tác (`RECORDING_RAM_TTL_MS = 5 * 60_000`).
    3. **Ai nghe được:** Chỉ duy nhất người học/phụ huynh trực tiếp trên thiết bị đó. Ngoại lệ duy nhất là tính năng chấm nhận dạng văn bản **Web Speech API** gửi luồng thoại tới **Apple (Safari/iOS) hoặc Google (Chrome)** — tính năng này **BẮT BUỘC tắt mặc định** với mọi hồ sơ trẻ em (`4-6`, `7-11`, `12+`) và **cấm mọi màn hình nào gọi lách** khi chưa qua `isVoiceCloudAllowedForSettings` + Cổng phụ huynh!
    4. **Xoá thế nào:** Tự huỷ tức thì qua `purgeAllRecordedBuffers()` (đồng thời xoá `recordedBufferCache`, gọi `URL.revokeObjectURL`, và zero-fill mảng `Float32Array` trước khi giải phóng tham chiếu).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Lỗ hổng thực tế cần bịt cho `YL-135` |
|---|---|---|---|
| **Lỗ hổng lách cổng Web Speech trên `AiTutorScreen`** | **`src/screens/AiTutorScreen.ts:89-101`** | Nút `[data-ai-mic]` (*"Kiểm tra Micro sẵn sàng"*) gọi thẳng **`recognizeOnce(...)`** (Web Speech API gửi giọng tới máy chủ Apple/Google) mà **KHÔNG kiểm tra `isVoiceCloudAllowedForSettings(settings)`** và **KHÔNG mở Cổng phụ huynh**! *(Kiểm grep live 09/12: 0 tham chiếu tới `isVoiceCloudAllowedForSettings` trong toàn bộ `AiTutorScreen.ts`!)* | Hồ sơ trẻ `4–6` / `7–11` dù đã tắt Web Speech (`DT2-007`) vẫn bị gửi giọng trẻ tới server Apple/Google nếu chạm nút kiểm tra mic ở màn AI Tutor! |
| **Thiếu phòng thủ chiều sâu ở `speechScore.ts`** | `src/services/speechScore.ts:488-510` (`recognizeOnce`) | `recognizeOnce()` gọi thẳng `new ctor()` mà **không có lớp kiểm tra chính sách bắt buộc** (`voiceCloudAllowed`), hoàn toàn phó mặc cho từng màn hình tự nhớ kiểm tra. | Bất kỳ màn hình mới nào sau này gọi `recognizeOnce()` mà quên kiểm `isVoiceCloudAllowedForSettings` đều sẽ tái diễn rò rỉ giọng trẻ em! |
| **Quản trị vòng đời RAM trong `recorder.ts`** | `src/services/recorder.ts:116, 189-197, 464-478` | `DuoLessonScreen.ts` và `LangLessonScreen.ts` đã gọi `revokeRecordedAudio(recordedUrl)` trên các nhánh chuẩn, nhưng `recorder.ts`:<br>1. **Không có trần `MAX_LIVE_RECORDED_BUFFERS = 1`** (nếu 1 nhánh lỗi bỏ sót `revokeRecordedAudio`, bản thu cũ tồn tại mãi trong `recordedBufferCache`).<br>2. **Không có `purgeAllRecordedBuffers()`**.<br>3. **Không có TTL tự huỷ** sau 5 phút, **không có `pagehide`/`visibilitychange` auto-purge**, **không có hook xoá khi đăng xuất (`signOutAccount`) hay đổi hồ sơ con (`switchActiveChildProfile`)**.<br>4. Không zero-fill `AudioBuffer` / `Float32Array` khi huỷ. | Bản thu giọng trẻ có thể nằm lại trong RAM nhiều giờ hoặc lộ sang hồ sơ khác khi phụ huynh chuyển hồ sơ con trên cùng iPad. |
| **Công bố vòng đời `D-13` & cổng CI tĩnh** | `src/screens/ForParentsScreen.ts:68` & `scripts/` | `ForParentsScreen.ts:68` mới có 1 câu mô tả ngắn, chưa nêu đủ 4 câu hỏi của `D-13` (lưu ở đâu · bao lâu · ai nghe · xoá thế nào) và **chưa có cổng kiểm tĩnh trong CI** ngăn code mới vô tình gửi `Blob`/`Float32Array` bản thu qua `fetch`/Firestore hoặc lưu vào `IndexedDB`/`localStorage`. | Thiếu khóa kỹ thuật chống hồi quy trước khi xây `YL-143`/`YL-144`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Quản trị vòng đời RAM chặt trong `src/services/recorder.ts`

```ts
export const VOICE_RECORDING_POLICY = {
  /** Lưu 0 giây trên server Yubao/Firebase (D-13). */
  serverRetentionSeconds: 0,
  /** Chỉ giữ tối đa 1 bản thu sống trong RAM tại mọi thời điểm. */
  maxLiveRamRecordings: 1,
  /** Tự động huỷ bản thu trong RAM sau 5 phút nếu người dùng bỏ dở màn hình. */
  maxRamTtlMs: 5 * 60_000,
  /** Tuyệt đối cấm ghi bản thu vào localStorage / IndexedDB / Cache Storage. */
  allowPersistentClientStorage: false,
} as const;

interface LiveRecordingEntry {
  url: string;
  buffer: AudioBuffer | null;
  createdAtMs: number;
  expiryTimerId: ReturnType<typeof setTimeout> | null;
}
```

**5 cơ chế cưỡng chế tự động bên trong `recorder.ts`:**
1. **Ép trần 1 bản thu duy nhất (`MAX_LIVE = 1`):** Ngay trước khi đăng ký `url` mới vào `liveRecordings` (`Map<string, LiveRecordingEntry>`), tự động gọi `purgeAllRecordedBuffers()` để mọi bản thu cũ trước đó đều bị huỷ sạch không phụ thuộc vào việc caller có nhớ gọi `revokeRecordedAudio` hay không!
2. **Zero-fill trước khi giải phóng:** Khi huỷ 1 entry trong `revokeRecordedAudio(url)` hoặc `purgeAllRecordedBuffers()`:
   - Gọi `stopRecordedPlayback()`.
   - Hủy `expiryTimerId`.
   - Nếu có `buffer: AudioBuffer`, duyệt từng kênh `buffer.getChannelData(ch).fill(0)` để xoá dữ liệu sóng âm khỏi bộ nhớ RAM.
   - Xoá khỏi `liveRecordings` & `recordedBufferCache`, gọi `URL.revokeObjectURL(url)`.
3. **TTL tự huỷ 5 phút:** Mỗi entry gắn `setTimeout(() => revokeRecordedAudio(url), VOICE_RECORDING_POLICY.maxRamTtlMs)` (không chặn event loop test bằng cleanup trong `purgeAllRecordedBuffers()`).
4. **Hook vòng đời trình duyệt & tài khoản (`installVoiceLifecyclePurgeHooks()`):**
   - Lắng nghe `window.addEventListener('pagehide', () => purgeAllRecordedBuffers())` và `document.addEventListener('visibilitychange', ...)` (khi `document.visibilityState === 'hidden'`, dừng thu âm đang chạy và gọi `purgeAllRecordedBuffers()`).
   - Lắng nghe `onAccountScopeChange` (`storageGuard.ts:340`) và gọi tường minh trong `signOutAccount()` (`authService.ts`), `deleteAccountCompletely()` (`YL-096`), và `switchActiveChildProfile()` (`parentProfileStore.ts`).
5. **Hàm kiểm toán test:** Xuất `purgeAllRecordedBuffers(): number` và `getLiveRecordedCountForTests(): number`.

### 2.2 Phòng thủ chiều sâu chống rò giọng Web Speech (`speechScore.ts` + `AiTutorScreen.ts`)

1. **Vá ngay lỗ hổng `src/screens/AiTutorScreen.ts:89-101`:**
   - Khi `!isVoiceCloudAllowedForSettings(settings)`:
     - **KHÔNG** gọi `recognizeOnce()` (Web Speech API gửi Apple/Google).
     - Thay nút `"Kiểm tra Micro sẵn sàng"` bằng bài kiểm tra **micro cục bộ 100% trên máy** (mở `getUserMedia` đo mức âm lượng RMS 2 giây rồi đóng track ngay — **0 byte rời thiết bị!**) HOẶC hiện thông báo rõ ràng giải thích Web Speech đang tắt để bảo vệ giọng trẻ em + đường dẫn tới Cổng phụ huynh (`#/for-parents`).
2. **Chốt cứng trong `src/services/speechScore.ts` (`recognizeOnce`):**
   - Bổ sung tham số tùy chọn tường minh `voiceCloudPolicy?: { allowed: boolean; reason?: string }` (hoặc đọc hàm kiểm chính sách đã đăng ký qua `registerVoiceCloudPolicyGuard(fn)` lúc khởi động app).
   - Nếu chính sách hiện hành trả `allowed === false`: `recognizeOnce()` **từ chối ngay lập tức** bằng `new RecognizeError('policy-blocked', 'Tính năng gửi giọng nói tới Apple/Google đang tắt để bảo vệ quyền riêng tư của trẻ em.')` **TRƯỚC KHI** khởi tạo `new SpeechRecognition()` (`0` lần khởi tạo Web Speech!).

### 2.3 Công bố minh bạch 4 điểm `D-13` & Cổng kiểm tĩnh CI

1. **Cập nhật `src/screens/ForParentsScreen.ts` (Phần 2) và `src/screens/PrivacyScreen.ts` (`YL-141`):**
   - Trình bày bảng 4 dòng rõ ràng trả lời đúng 4 câu hỏi của `D-13`:
     - **Lưu ở đâu?** Chỉ trong RAM tạm thời của trình duyệt (0 lưu đĩa, 0 tải lên máy chủ Yubao).
     - **Lưu bao lâu?** Tối đa 1 câu đang luyện, tự huỷ ngay khi chuyển câu, rời màn hình, khoá máy, đổi hồ sơ hoặc sau 5 phút.
     - **Ai nghe được?** Chỉ người dùng trên máy; chấm văn bản Web Speech gửi Apple/Google bị **tắt mặc định cho trẻ em** và chỉ mở khi phụ huynh tự bật qua Cổng phụ huynh.
     - **Xoá thế nào?** Tự huỷ tức thì không cần thao tác tay; phụ huynh có thể tắt công tắc Web Speech hoặc xoá toàn bộ dữ liệu bất cứ lúc nào.
2. **Cổng kiểm tĩnh CI (`scripts/verify-voice-privacy-gate.mjs` hoặc tích hợp vào `src/services/yl135VoiceLifecycle.test.ts`):**
   - Quét toàn bộ `src/` (trừ file `.test.ts`) kiểm tra:
     1. Mọi file có gọi `recognizeOnce(` hoặc `getSpeechRecognitionCtor(` (như `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `AiTutorScreen.ts`) **BẮT BUỘC** phải import và kiểm `isVoiceCloudAllowedForSettings` (chặn tuyệt đối lỗi quên kiểm như `AiTutorScreen.ts` tái diễn!).
     2. Không tồn tại bất kỳ lệnh nào gửi `wavBlob`, `recordedUrl`, `pcmChunks`, `recordedBufferCache` vào `fetch(`, `sendBeacon(`, `XMLHttpRequest`, `setDoc(`, `localStorage.setItem(`, `db.put(`.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Vòng đời recorder, vá AiTutor & công bố `D-13` | `src/services/recorder.ts`, `src/services/speechScore.ts`, `src/screens/AiTutorScreen.ts`, `src/screens/ForParentsScreen.ts`, `src/services/parentProfileStore.ts` *(gọi purge khi chuyển hồ sơ)*, `src/main.ts` *(gắn lifecycle hooks)*, `src/services/yl135VoiceLifecycle.test.ts` *(mới)* | 1. Bổ sung `VOICE_RECORDING_POLICY`, trần `maxLiveRamRecordings = 1`, zero-fill `Float32Array`, TTL 5 phút, `purgeAllRecordedBuffers()`, và `pagehide`/`visibilitychange` hook trong `recorder.ts`.<br>2. Vá lỗ hổng `AiTutorScreen.ts:89-101` không gọi Web Speech khi `isVoiceCloudAllowedForSettings === false`.<br>3. Thêm defense-in-depth policy guard trong `speechScore.ts:recognizeOnce()`.<br>4. Cập nhật bảng 4 mục `D-13` trong `ForParentsScreen.ts`.<br>5. Viết bộ test tự động `yl135VoiceLifecycle.test.ts`. |
| **A** *(Phối hợp nhỏ)* | Hook dọn khi đăng xuất/xoá tài khoản | `src/services/authService.ts` | Gọi `purgeAllRecordedBuffers()` trong `signOutAccount()` và `deleteAccountCompletely()` (2 dòng code). |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** *(Phối hợp cổng CI)* | Cổng kiểm tĩnh chống rò rỉ giọng | `src/services/yl135VoiceLifecycle.test.ts` *(static AST/source gate)* & `scripts/verify-regression-gate.mjs` | Cắm bài kiểm tĩnh trong suite `npm test` (chạy trong CI `deploy-pages.yml`) khẳng định 100% điểm gọi Web Speech đều kiểm `isVoiceCloudAllowedForSettings` và 0 đường truyền audio thô ra mạng/storage. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Vá triệt để lỗ hổng `AiTutorScreen.ts`:** Trong `yl135VoiceLifecycle.test.ts`, render `AiTutorScreen` với hồ sơ trẻ `ageBand = '7-11'` (`voiceCloudAllowed = false`) và giả lập `window.SpeechRecognition = spyCtor`: bấm mọi nút trên màn hình → **`spyCtor` được gọi đúng 0 lần**!
2. **Phòng thủ chiều sâu ở `speechScore.ts`:** Gọi trực tiếp `recognizeOnce({ ..., voiceCloudPolicy: { allowed: false } })` → ném `RecognizeError('policy-blocked')` và **0 lần** khởi tạo `SpeechRecognition`.
3. **Cưỡng chế vòng đời RAM trong `recorder.ts`:**
   - Tạo liên tiếp 3 bản thu mô phỏng → tại mọi thời điểm `getLiveRecordedCountForTests() <= 1` (bản cũ tự bị revoke & zero-fill ngay khi bản mới được tạo).
   - Bắn sự kiện `pagehide` hoặc `visibilitychange` (`hidden`) hoặc gọi `purgeAllRecordedBuffers()` → `getLiveRecordedCountForTests() === 0`, toàn bộ kênh `AudioBuffer` đã bị zero-fill (`every(v => v === 0)`), và `URL.revokeObjectURL` được gọi đủ 100% số URL đã tạo.
   - Dịch timer giả (`vi.advanceTimersByTime(5 * 60_000 + 1000)`) → bản thu tự động bị huỷ về `0`.
4. **Cổng kiểm tĩnh CI đạt 100%:** Quét mã nguồn `src/`:
   - 100% màn hình gọi `recognizeOnce` / `getSpeechRecognitionCtor` đều có kiểm `isVoiceCloudAllowedForSettings` (0 ngoại lệ).
   - **0** lời gọi `fetch` / `sendBeacon` / `setDoc` / `localStorage.setItem` / `db.put` truyền `recordedBufferCache` / `wavBlob` / `pcmChunks`.
5. **Xanh toàn bộ cổng:** `dt2007VoicePrivacy.test.ts`, `yl135VoiceLifecycle.test.ts`, `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-001` & `DT2-011` (ĐÃ ĐÓNG), `DT2-007` (đang `B | CHỜ NGHIỆM THU`).
- **Mở khoá trực tiếp cho:** **`YL-143`** (Module thanh điệu GĐ2 — so contour F0), **`YL-144`** (Module thanh điệu GĐ3), **`YL-147`** (Bot GĐ3) và khép vế sinh trắc học giọng nói của **`YL-140`** (COPPA) & **`YL-141`** (Nghị định 13).
