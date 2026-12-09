# ĐẶC TẢ KỸ THUẬT — `YL-043`: CHUẨN HOÁ VÒNG NGHE MÙ & BỎ FALLBACK WEB SPEECH TTS TỰ ĐỘNG TRÊN RADIO

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `7c46349a`, sau `DT2-039` & `DT2-040` ĐÃ ĐÓNG — 100% EN/JA/ZH đã phủ MP3 tĩnh, và `YL-130` chế độ hỗ trợ nghe kém đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-043`** (**P2 · ĐÃ XẢY RA** — `QĐ8`: Vòng nghe chưa chuẩn hoá: Radio mở được bản chép lời ngay từ đầu + rơi tự động sang Web Speech TTS; câu nghe phiên chính chưa có vòng 4 bước).
- **Mã liên thông / phân tách phạm vi:**
  - **`YL-043` (tệp này — sửa lỗi đang xảy ra ngay):** Khoá bản chép lời tới sau lượt nghe mù trên `RadioScreen.ts` & `LangRadioScreen.ts`, gỡ fallback tự động sang `speakChineseTts` khi MP3 tồn tại, chặn nhận XP Radio khi chưa nghe lượt nào (`H151`), và cung cấp component vòng nghe chuẩn 4 bước nhẹ `ListeningCycleView.ts` cho câu nghe phiên chính.
  - **`YL-154` ([SPEC-VONG-HOC.md](SPEC-VONG-HOC.md) — xây mới mở rộng):** Bổ sung dictation gõ tự do có diff từng từ + retention check 14 ngày + shadowing overlay F0.
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 10 QĐ #8: nghe chỉ tiến bộ bằng giải mã âm thanh không dựa chữ — Field 2008; vòng chuẩn: nghe mù → phản hồi → mở transcript muộn → nghe lại 1,0×; Mục 136 H151 về nhận XP Radio không cần nghe giây nào).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-043`, `D-14`).
  - **Luật bất biến bắt buộc:**
    1. **Tuyệt đối không hiển thị transcript (chữ đích/phiên âm/dịch) trong DOM trước khi xong bước Nghe mù** (trừ ngoại lệ duy nhất khi người học bật **Chế độ hỗ trợ nghe kém / Không âm thanh** của `YL-130`!).
    2. **0 fallback tự động sang giọng máy `speakChineseTts` khi bài có MP3 thật:** Kho ZH hiện đã có **272/272** `listeningTracks` đủ cả `audio` và `audioSlow` MP3, và **213/213** lượt `roleplay` đủ `npcAudio` MP3; EN/JA đã phủ **100% MP3** (`DT2-039` ĐÃ ĐÓNG). Nếu MP3 lỗi tải do mạng offline/autoplay, phải báo rõ và mời chạm thử lại (`YL-064`) thay vì tự phát giọng máy!
    3. **Không cho nhận thưởng Radio bằng bấm trống 0 giây (`H151`):** Nút `"Vào Nhập vai"` yêu cầu đã hoàn thành ít nhất 1 lượt nghe Radio (trừ khi bật chế độ hỗ trợ nghe kém `YL-130`).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống vi phạm `YL-043` |
|---|---|---|---|
| Trạng thái transcript Radio ZH | `src/screens/RadioScreen.ts:123, 250` | Đã mặc định `showTranscript = false`, **NHƯNG** nút `[data-rd-tr]` *"Hiện bản chép lời"* bấm mở được **ngay lập tức ở giây thứ 0** khi chưa nghe lượt nào! | Người học bấm mở transcript ngay từ đầu → biến bài luyện nghe thành bài đọc mắt. |
| Fallback TTS trên Radio ZH | `src/screens/RadioScreen.ts:148-161, 310-329` | Khi `audioService.play(src, ...)` trả `false` (kể cả do `NotAllowedError` autoplay hay mạng chập chờn), dòng 158 tự động gọi **`speakChineseTts(tr.hanzi, ...)`** thay vì báo lỗi tải/autoplay MP3. | Phát giọng robot thiết bị dù 272/272 track đều có MP3 đóng gói sẵn! |
| Trạng thái transcript & phát Radio EN/JA | `src/screens/LangRadioScreen.ts:92, 112-118, 174, 198` | 1. Nút `[data-lrd-tr]` mở transcript ngay ở giây 0 khi chưa nghe.<br>2. Nút `[data-lrd-rp]` vào thẳng Nhập vai không cần nghe giây nào (`H151`).<br>3. `speakLangText()` tự ưu tiên MP3 từ manifest (`DT2-039`), nhưng không thông báo rõ khi `audioPlay` lỗi mạng so với fallback TTS. | Thiếu vòng nghe mù bắt buộc trước khi mở chữ & vào nhập vai. |
| Câu nghe trong phiên học chính | `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts` | Câu dạng `listen-meaning` / `listen-target` hiện chưa tách rõ 4 pha trực quan (`Nghe mù → Trả lời → Đối chiếu bản chép lời → Nghe lại 1,0×`), và chưa có component thống nhất giữa 2 engine. | Thiếu vòng nghe chuẩn 4 bước tối thiểu dùng chung (`ListeningCycleView.ts`). |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Máy trạng thái vòng nghe 4 bước dùng chung (`src/components/ListeningCycleView.ts`)

```ts
export type ListeningCycleStep =
  | 'blind-listen'      // Bước 1: Nghe mù — DOM chứa 0 chữ transcript/đáp án
  | 'respond'           // Bước 2: Người học chọn đáp án / chép ý / nhập vai
  | 'delayed-transcript'// Bước 3: Mở bản chép lời muộn + tô chỗ lệch
  | 'replay-1x';        // Bước 4: Nghe lại tốc độ chuẩn 1,0× khớp tai–mắt

export interface ListeningCycleState {
  step: ListeningCycleStep;
  blindListenCount: number;
  replayCompleted: boolean;
  /** Ngoại lệ trợ năng (YL-130): nếu bật chế độ hỗ trợ nghe kém, mở thẳng transcript và bỏ khoá nghe mù. */
  deafAssistMode: boolean;
}

export function canRevealTranscript(state: ListeningCycleState): boolean;
export function renderListeningCycleStepperHtml(state: ListeningCycleState): string;
```

**Quy tắc chuyển trạng thái cứng:**
- `canRevealTranscript(state)` trả `true` **CHỈ KHI** `state.deafAssistMode === true` **HOẶC** `state.blindListenCount >= 1` (đã nghe xong ít nhất 1 lượt mù) **HOẶC** `state.step === 'delayed-transcript' || state.step === 'replay-1x'`.
- Khi `canRevealTranscript(state) === false`:
  - **KHÔNG** render text transcript vào DOM (kể cả dạng `display: none` hay `opacity: 0`, để test DOM khẳng định `0` ký tự transcript tồn tại trong cây DOM trước bước 3!).
  - Nút mở bản chép lời hiển thị trạng thái khoá mềm (`disabled` + giải thích ngắn: *"Nghe xong 1 lượt đầu để mở bản chép lời"*).

### 2.2 Chuẩn hoá `RadioScreen.ts` (ZH) & `LangRadioScreen.ts` (EN/JA)

1. **Thanh tiến trình 4 bước Radio:**
   - **Bước 1 (`blind-listen`):** Bấm *"Phát toàn bộ Radio"* để nghe mù cả tập (hoặc từng câu ở tốc độ 1,0× / 0,75×); khi lượt cuối phát xong (hoặc đã nghe trọn ≥ 1 lượt toàn bộ tập), tăng `blindListenCount += 1` → mở khoá Bước 2 & Bước 3.
   - **Bước 2 (`respond`):** Bấm *"Vào Nhập vai thực chiến"* (chỉ mở khoá sau `blindListenCount >= 1` hoặc `deafAssistMode === true` — bịt luôn lỗ hổng `H151` nhận 45 XP không nghe giây nào!).
   - **Bước 3 (`delayed-transcript`):** Nút *"Hiện bản chép lời"* mở khoá; người học bấm nghe lại từng câu kèm chữ Hán/Kana/Anh và bản dịch tiếng Việt.
   - **Bước 4 (`replay-1x`):** Sau khi đã xem bản chép lời, hiện nút *"Nghe lại trọn tập 1,0× (khớp tai–mắt)"* để hoàn thiện chu trình Field 2008.
2. **Gỡ hoàn toàn fallback tự động sang `speakChineseTts` trong `RadioScreen.ts`:**
   - Tại `RadioScreen.ts:157-161` và nhánh `roleplay` `:310-329`:
     - Khi `src` tồn tại (`tr.audio` / `tr.audioSlow` / `turn.npcAudio`) và `audioService.play(src, ...)` trả `false`:
       - **KHÔNG** gọi `speakChineseTts` tự động!
       - Đọc `audioService.getLastFailureReason()` (`YL-064`):
         - Nếu `'autoplay-blocked'`: hiển thị nhắc nhẹ *"Chạm nút Phát để nghe giọng mẫu MP3"*.
         - Nếu lỗi mạng/tải: hiển thị hộp `[data-rd-audio-error]` *"Chưa tải được file âm thanh mẫu (kiểm tra kết nối mạng)"* kèm nút `[data-rd-retry-mp3]` **"Thử phát lại MP3"** (và chỉ cho phép nút phụ thủ công *"Nghe tạm giọng máy"* nếu user chủ động bấm khi đang offline chưa cache).
3. **Đồng bộ `LangRadioScreen.ts`:**
   - Gọi `speakLangText(..., { disableWebSpeechFallback: true })` (hoặc kiểm `hasPackagedLangAudio(lang, tr.target)` trước) — với 100% track đã có MP3 từ `DT2-039`, không tự rơi sang `window.speechSynthesis` khi lỗi autoplay/mạng.

### 2.3 Tích hợp vòng nghe 4 bước tối thiểu vào câu nghe phiên chính (`DuoLessonScreen.ts`, `LangLessonScreen.ts`)

- Với câu dạng `listen-meaning` và `listen-target`:
  - Gắn `renderListeningCycleStepperHtml(listenState)` gọn 4 chấm ở góc trên thẻ nghe.
  - Bước 1–2: ẩn hoàn toàn chữ gốc/pinyin/transcript khỏi DOM.
  - Bước 3 (ngay sau khi chấm đáp án): hiển thị rõ câu gốc + phiên âm + nghĩa, tô nổi sự khác biệt giữa đáp án đã chọn và đáp án đúng.
  - Bước 4: tự kích hoạt nút *"Nghe lại 1,0×"* nổi bật ngay trên thanh phản hồi trước khi bấm *"Tiếp tục"* (chạm 1 lần nghe lại câu chuẩn vừa giải mã).

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Component vòng nghe & màn hình Radio/Lesson | `src/components/ListeningCycleView.ts` *(mới)*, `src/screens/RadioScreen.ts`, `src/screens/LangRadioScreen.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/services/langSpeech.ts` *(thêm tuỳ chọn `disableWebSpeechFallback`)*, `src/services/yl043ListeningCycle.test.ts` *(mới)* | 1. Xây `ListeningCycleView.ts` với máy trạng thái 4 bước & ngoại lệ trợ năng `deafAssistMode` (`YL-130`).<br>2. Cập nhật `RadioScreen.ts` & `LangRadioScreen.ts`: khoá nút transcript và nút vào Nhập vai tới sau lượt nghe mù đầu tiên (`blindListenCount >= 1`), bỏ hoàn toàn đường tự động gọi `speakChineseTts` khi MP3 tồn tại.<br>3. Gắn stepper 4 bước vào câu nghe của `DuoLessonScreen.ts` & `LangLessonScreen.ts`.<br>4. Viết bộ test tự động `yl043ListeningCycle.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **C** | Audio | *(Đã phủ 100% MP3 ở `DT2-039` & 272/272 ZH)* | 0 việc (chỉ cần giữ nguyên 0 track thiếu MP3 trong `qa:audio`). |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl043ListeningCycle.test.ts` vào regression gate sau khi đóng `YL-043`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **DOM sạch transcript trước lượt nghe mù (`yl043ListeningCycle.test.ts`):**
   - Render `RadioScreen` (ZH) và `LangRadioScreen` (EN/JA) ở trạng thái ban đầu (`blindListenCount === 0`, `deafAssistMode === false`):
     - `root.textContent` chứa **0** câu `hanzi` / `target` / `vi` của danh sách track.
     - Nút `[data-rd-tr]` / `[data-lrd-tr]` và nút vào Nhập vai ở trạng thái `disabled === true`.
   - Hoàn thành phát hết 1 lượt nghe mù (`ended` của track cuối) → `blindListenCount === 1`, nút transcript và nút Nhập vai mở khoá; bấm mở transcript hiển thị đầy đủ từng lượt kèm nút nghe lại 1,0×.
2. **Ngoại lệ trợ năng (`YL-130`):** Khi bật chế độ hỗ trợ nghe kém (`deafAssistMode === true`), `canRevealTranscript()` trả `true` ngay từ đầu để người nghe kém vẫn học trọn vẹn.
3. **0 fallback tự động sang `speakChineseTts` trên Radio ZH:** Giả lập `audioService.play` trả `false` (khi `tr.audio` có sẵn) trên `RadioScreen` → spy `speakChineseTts` có **`0` lời gọi**, hiển thị `[data-rd-audio-error]` + nút thử lại MP3.
4. **Câu nghe phiên chính (`DuoLessonScreen` / `LangLessonScreen`):** Trước khi trả lời câu `listen-meaning`, DOM không chứa chuỗi đáp án/transcript gốc; sau khi trả lời đi đủ bước 3 (hiện câu gốc + phiên âm) và bước 4 (nút nghe lại 1,0×).
5. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-039` & `DT2-040` (ĐÃ ĐÓNG — 100% MP3 phủ kín 3 ngôn ngữ), `YL-130` (CHỜ NGHIỆM THU — cờ trợ năng nghe kém).
- **Phối hợp tốt:** Ghép cùng `YL-064` (`SPEC-YL-064` phân biệt `autoplay-blocked` và OS `pause` trên `RadioScreen`), sau đó `YL-154` (`SPEC-VONG-HOC.md`) sẽ mở rộng trực tiếp trên chính component `ListeningCycleView.ts` này để thêm dictation gõ tự do và shadowing.
