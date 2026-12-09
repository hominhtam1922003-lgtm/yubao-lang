# [CHƯA ĐƯỢC DUYỆT] NGHIÊN CỨU & ĐẶC TẢ PHƯƠNG ÁN: NHẬP VAI BẰNG GIỌNG THẬT — YUBAO LANG

> [!CAUTION]
> **TRẠNG THÁI: `CHƯA ĐƯỢC DUYỆT`**
> Tài liệu này là **nghiên cứu phương án kỹ thuật trên giấy** do Tab N soạn để **User đọc và quyết định** có làm hay không (và làm theo phương án nào, ở V1 hay V2). **TUYỆT ĐỐI KHÔNG triển khai code** khi chưa có quyết định của User và chưa được Gaia mở mã.

- **Người soạn:** Tab N (Nghiên cứu / Đặc tả — không sửa code).
- **Ngày lập:** `09/12/2026`.
- **Ràng buộc đã chốt bắt buộc tuân thủ (`docs/audit/BAO-CAO-TONG-HOP.md`):**
  - **`D-07` & `YL-013`:** Cấm dùng ASR để chấm thanh điệu tiếng Trung (ASR tự sửa thanh 42–65% theo mô hình ngôn ngữ) và cấm hiển thị `%` phát âm giả; chỉ được phản hồi định tính.
  - **`D-08` & `YL-144`:** Không bật chấm thanh điệu tự động từ F0 trước khi vượt cổng hiệu chuẩn `≥ 300` bản thu người Việt chấm tay (`κ ≥ 0,80`) — đã hoãn V2.
  - **`D-13`:** Bản ghi âm của người học ở lại trên máy, xoá bộ nhớ (`pcm.fill(0)`, `URL.revokeObjectURL`) ngay sau lượt, không tải tệp ghi âm lên máy chủ Yubao.
  - **`D-14`:** Ngân sách vận hành = **0 đồng** (không dùng dịch vụ STT/AI trả phí như Google Cloud STT, Azure Speech, OpenAI Whisper API hay Gemini Live).
  - **`DT2-007`, `YL-140` (COPPA) & `YL-141` (NĐ 13/2023):** Hồ sơ trẻ em (`4–6`, `7–11`, `12+`) mặc định **khoá gửi giọng nói lên dịch vụ nhận dạng bên thứ ba** (`voiceCloudAllowed = false` trong `src/services/ageBandPolicy.ts`); mọi lần bật Web Speech API phải qua cổng đồng ý `requestVoiceCloudGate()` (`VoiceConsentModal.ts`).

---

## 1. HIỆN TRẠNG ĐO TRỰC TIẾP TRONG CODE

1. **Kho Nhập vai hiện có (đo trên đĩa — tổng `119` kịch bản · `294` lượt thoại):**
   - **Tiếng Trung (ZH):** `src/screens/RadioScreen.ts:687-760` — **29 kịch bản lõi (`87` lượt)** trên `content/stage-1..4/lessons.json` + **58 kịch bản nhánh phụ (`174` lượt)** trên `content/tracks/{bct,nang-cao}/stage-1..4/lessons.json`. Mỗi lượt có `npcHanzi`, `npcPinyin`, `npcVi`, `npcAudio?`, `promptVi` và `options[]` (1 đáp án `correct: true` + 2 phương án nhiễu).
   - **Tiếng Anh (EN):** `src/screens/LangRadioScreen.ts:335-419` (`src/data/lang/englishCourse.ts`) — **16 kịch bản (`17` lượt)** có `npcTarget`, `npcReading`, `npcVi`, `promptVi`, `options[]`.
   - **Tiếng Nhật (JA):** `src/screens/LangRadioScreen.ts:335-419` (`src/data/lang/japaneseCourse.ts`) — **16 kịch bản (`16` lượt)**.
   - **Cách tương tác hiện tại:** 100% các lượt nhập vai mới chỉ cho **bấm chọn 1 trong 3 thẻ đáp án** (`[data-rp-pick]` / `[data-lrp-pick]`), chưa có luồng trả lời bằng giọng nói thật.
   - **Màn hình liên quan:** `src/screens/AiTutorScreen.ts` (*"Gọi Thoại Thực Chiến · Sắp Ra Mắt"*) mới là trang giữ chỗ + nút thử mic (`recognizeOnce`); tính năng hội thoại AI trực tiếp đã khoá cứng `allowLiveAiConversation = false` ở mọi band tuổi (`ageBandPolicy.ts:50`, `DT2-012` đã rút hoãn V2 theo `D-14`).

2. **Hạ tầng thu âm & giọng nói ĐÃ CÓ SẴN trong repo (tái sử dụng 0 đồng):**
   - **Thu âm cục bộ không mạng (`src/services/recorder.ts`, `YL-012`):** hỗ trợ `AudioWorklet` / `ScriptProcessor` / `MediaRecorder`, kiểm chất lượng tín hiệu (`assessPcmRecordingQuality`), dọn RAM/URL theo `D-13`, tạm tắt nói (`snoozeSpeakingExercises`), hướng dẫn mở quyền theo OS (`queryMicrophonePermissionState`, `MicRecoveryGuide`), và đã vá đủ 3 trạng thái `granted`/`denied`/`unsupported` (`D4`, `79bee85d`). **Điểm mở:** UAT thu âm trên **iPhone thật** (`YL-012`/`YL-143`) vẫn đang chờ User kiểm.
   - **Đối chiếu sóng âm & nghe lại (`src/components/ShadowingWaveformOverlay.ts`, `YL-154(c)`):** 64 cột đối xứng + phát *Mẫu → Giọng mình*, `0` ASR, `0` mạng, `0` `%` giả.
   - **Web Speech API sẵn có (`src/services/speechScore.ts`, `YL-013` / `DT2-007`):** đã có `getSpeechRecognitionCtor()`, `recognizeOnce()` (`interimResults`, `maxAlternatives = 5`, `stopSignal`), bộ chuẩn hoá số Ả Rập + đồng âm `pinyin-pro` cho ZH, cổng `requestVoiceCloudGate()` và kết luận định tính `verdict: 'passed' | 'unclear'`.

---

## 2. CÁC PHƯƠNG ÁN KỸ THUẬT Ở NGÂN SÁCH 0 ĐỒNG (`D-14`)

### Phương án A (`PA-A`): Ghi âm cục bộ + Nghe lại đối chiếu mẫu *(KHÔNG chấm tự động · 0 ASR · 0 gửi mạng)*

- **Cách hoạt động trên màn Nhập vai (`RadioScreen` / `LangRadioScreen`):**
  1. Nhân vật (NPC) phát câu thoại + hiện tình huống tiếng Việt (`promptVi`: ví dụ *"Bạn muốn gọi một ly cà phê đá"*).
  2. Người học chọn chế độ **"Nói bằng giọng thật"** (hoặc chuyển tức thì sang **"Chọn đáp án"** bất cứ lúc nào khi ở nơi ồn/không tiện nói).
  3. Trước khi nói, người học có thể chọn mức hỗ trợ: **Thử tự nhớ (ẩn câu mẫu)** hoặc **Xem gợi ý câu đáp chuẩn** (tôn trọng công tắc Pinyin / IPA / Furigana).
  4. Bấm **Thu âm** (`recorder.ts`) → nói câu trả lời → bấm **Dừng** (hoặc hết giới hạn `12s`).
  5. Màn đối chiếu hiện ngay: **Câu đáp chuẩn + nút "Nghe giọng mẫu"** nằm cạnh **nút "Nghe lại giọng mình"** (có thể gắn sóng âm 64 cột tái sử dụng `ShadowingWaveformOverlay.ts`) → người học tự chọn **"Nói lại lần nữa"** hoặc **"Sang lượt tiếp →"** (không phạt điểm, đúng chính sách 0 phạt `YL-011`).
- **Chi phí vận hành:** **\$0** (chạy 100% cục bộ trong trình duyệt, hoạt động cả **offline** sau khi đã cache audio mẫu).
- **Tuân thủ pháp lý & sư phạm:** Đạt **100%** `D-07`, `D-08`, `D-13`, `D-14`, `YL-140` (COPPA — chạy an toàn cho cả trẻ `4–6` và `7–11`), `YL-141` (NĐ 13 — không gửi giọng ra bất kỳ bên thứ ba nào), không làm nặng thêm tờ khai Data Safety Store.

---

### Phương án B (`PA-B`): Ghi âm + Nhận dạng giọng nói qua Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)

- **Cách hoạt động:**
  1. Người học bấm **Thu âm & Nói** → chạy `recognizeOnce()` (`speechScore.ts`) với `lang = 'zh-CN' | 'en-US' | 'en-GB' | 'ja-JP'` và `maxAlternatives = 5`, đồng thời (nếu trình duyệt cho phép giữ luồng micro) hoặc tuần tự phát lại mẫu.
  2. Lấy danh sách `transcript` ứng viên → đối chiếu với câu đáp chuẩn trong `turn.options.find(o => o.correct)` (và danh sách biến thể chấp nhận theo từ khoá ý chính).
  3. Trả phản hồi **định tính duy nhất** (cấm `%`, cấm chấm thanh điệu ZH theo `D-07`):
     - Khớp ý: *"Máy nghe được: «…» — Rõ ý đối đáp!"* + cho nghe mẫu đối chiếu.
     - Chưa khớp/ồn: *"Máy nghe được: «…» — Nghe lại câu mẫu rồi thử nói lại hoặc chuyển sang chọn thẻ nhé."* (không khoá tiến độ).

#### Giới hạn thực tế của Web Speech API theo **trình duyệt & hệ điều hành**

| Trình duyệt / Môi trường | Hỗ trợ `SpeechRecognition` | Giới hạn thực tế khi chạy sản phẩm thật |
|---|---|---|
| **Chrome / Edge (Desktop & Android)** | Có (`webkitSpeechRecognition`) | **Phụ thuộc mạng:** trình duyệt gửi luồng giọng tới **máy chủ Google** (chưa kiểm soát được chế độ on-device từ JS cho đủ 3 ngôn ngữ). Trên Android hay phát âm báo bíp, tự cắt câu sớm khi người mới ngập ngừng `> 1s` và đôi lúc trả lặp từ trong `interimResults`. |
| **Safari iOS / iPadOS / macOS** | Có từ iOS 14.5+ (`webkitSpeechRecognition`) | **Không ổn định trên thực tế:** yêu cầu người dùng bật sẵn *Dictation / Siri* trong Cài đặt iOS; trên **PWA Standalone (Add-to-Home-Screen)** thường hay treo/trả `service-not-allowed` hoặc `aborted`; dễ xung đột `AudioSession` khi vừa phát xong MP3 NPC rồi mở mic ngay; tự ngắt rất nhanh với người học nói chậm; gửi giọng tới máy chủ **Apple** (trừ máy mới có gói Dictation tải sẵn). |
| **Firefox (Desktop & Android)** | **KHÔNG hỗ trợ** | API tắt mặc định sau cờ thử nghiệm, không có dịch vụ nhận dạng miễn phí đi kèm → 100% người dùng Firefox không chạy được PA-B. |
| **In-App Browser (Zalo, Facebook, Messenger, TikTok)** | **Hầu như KHÔNG hoạt động** | Chặn quyền micro hoặc không expose `webkitSpeechRecognition` / vỡ phiên giữa chừng. |
| **Chế độ Offline / Mạng yếu** | **KHÔNG hoạt động** | Hầu hết máy báo lỗi `network` ngay khi mất mạng — phá trải nghiệm học ngoại tuyến vốn là thế mạnh PWA của Yubao Lang. |

#### Giới hạn thực tế của Web Speech API theo **3 ngôn ngữ (với người học Việt Nam)**

| Ngôn ngữ (BCP-47) | Điểm gãy đặc thù khi dùng Web Speech API chấm nhập vai |
|---|---|
| **Tiếng Trung (`zh-CN`)** | (1) **Tự sửa thanh điệu (42–65%):** mô hình ngôn ngữ của ASR đoán ra chữ đúng theo ngữ cảnh dù người học nói sai thanh → vi phạm `D-07` nếu người học hiểu nhầm là "phát âm chuẩn rồi".<br>(2) **Đồng âm & số:** trả chữ đồng âm (`他/她/它`, `在/再`, `是/事`) hoặc số Ả Rập (`2` thay `二`, `3点` thay `三点`) — bắt buộc dùng chuẩn hoá đồng âm `speechScore.ts` (nhưng lại có nguy cơ nhận nhầm câu khác nghĩa nếu cùng âm).<br>(3) **Câu ngắn 1–2 chữ** (`好`, `谢谢`, `不客气`): tỷ lệ nhận rỗng hoặc nhận sang từ lạ cao.<br>(4) **Giọng Việt ở âm bật hơi/uốn lưỡi (`zh/ch/sh` vs `z/c/s`, `j/q/x`):** ASR hay nhận trượt hoàn toàn làm người mới bị báo "chưa rõ" liên tục. |
| **Tiếng Anh (`en-US` / `en-GB`)** | (1) **Nuốt âm cuối (`/t, d, s, z, k, p/`):** lỗi phổ biến nhất của người Việt khiến ASR nhận sang từ khác (`rice` → `right`, `like` → `light`, `need` → `knee`).<br>(2) **Biến thể viết tắt & đồng nghĩa hợp lệ:** người học nói `"I am fine"` khi đáp chuẩn là `"I'm fine"` (hoặc `"Sure"` thay `"Yes, please"`) sẽ bị **phạt oan** nếu so chuỗi cứng mà không xây bảng biến thể cho từng lượt.<br>(3) **Từ ngắn & tên riêng:** `"Hi"`, `"Tea"`, `"Yubao"` hay bị bỏ qua hoặc nhận sai. |
| **Tiếng Nhật (`ja-JP`)** | (1) **Trộn Kanji / Hiragana / Katakana tự do:** ASR có thể trả `有り難う` thay `ありがとう`, `私` thay `わたし`, `今日` thay `きょう`, `100円` thay `百円` — **so khớp chuỗi thẳng sẽ trượt hàng loạt**, bắt buộc phải chuẩn hoá toàn bộ transcript & đáp án về **Kana thuần** (hiện `speechScore.ts` **chưa có** bộ tách Kanji→Kana phía client!).<br>(2) **Trường âm & âm ngắt (`ー`, `っ`):** lỗi kinh điển của người Việt (`おばさん`/`おばあさん`, `きて`/`きって`) dễ bị ASR đoán sai nghĩa.<br>(3) **Câu lịch sự dài (`～をお願いします`):** người mới ngắt hơi giữa câu bị ASR kết thúc sớm khi mới nói nửa câu. |

---

### Phương án C (`PA-C` — LAI 2 LỚP, ĐỀ XUẤT): Lõi Ghi âm & Tự đối chiếu (`PA-A`) + Tuỳ chọn Trợ giúp nhận diện chữ (`PA-B` cho Người lớn)

- **Lớp 1 (Lõi mặc định — bật cho 100% người dùng, mọi lứa tuổi `4–6` đến `adult`, mọi trình duyệt có mic, chạy cả offline):**
  - Chạy trọn luồng **`PA-A`**: người học ghi âm câu trả lời bằng giọng thật (`recorder.ts`), phát lại **Giọng mẫu ↔ Giọng mình** (có sóng âm 64 cột `ShadowingWaveformOverlay.ts` không hiển thị `%`), luôn có nút chuyển sang **"Chọn đáp án"** để không bao giờ bị tắc bài.
- **Lớp 2 (Tuỳ chọn phụ trợ — CHỈ hiện cho hồ sơ `adult` khi đang có mạng, trình duyệt hỗ trợ `SpeechRecognition`, và đã xác nhận qua `VoiceConsentModal`):**
  - Thêm công tắc tự nguyện *"Hiện chữ máy nghe được (tham khảo, cần mạng)"* (mặc định **Tắt**).
  - Nếu người lớn bật: hiển thị 1 dòng phụ *"Máy nghe được: «…»"* + nhãn định tính tham khảo (riêng ZH bắt buộc kèm dòng nhỏ *"Máy chỉ nhận diện từ, không chấm thanh điệu"* theo `D-07`).
  - **Không bao giờ dùng ASR để chấm đúng/sai hay chặn qua lượt**; nếu ASR lỗi mạng/Safari ngắt sớm/Firefox không có API, lượt nhập vai vẫn hoàn tất trọn vẹn bằng Lớp 1.

*(Ghi chú loại trừ phương án **ASR offline bằng WebGPU/WASM Whisper chạy trong trình duyệt**: dù ngân sách máy chủ là \$0, bộ mô hình nhỏ nhất `whisper-tiny`/`base` vẫn nặng **~40–150 MB** tải về máy người học, dễ gây tràn RAM/crash tab trên iOS Safari, suy luận mất 3–10 giây/câu trên điện thoại tầm trung, vẫn không chấm chuẩn thanh điệu ZH và làm đội kích thước/cache PWA → **không khả thi ở V1**.)*

---

## 3. BẢNG SO SÁNH RỦI RO TỪNG PHƯƠNG ÁN

| Tiêu chí / Rủi ro | **PA-A** *(Ghi âm + Nghe lại, không chấm)* | **PA-B** *(Web Speech API chấm trực tiếp)* | **PA-C** *(Lai: Lõi PA-A + ASR tuỳ chọn người lớn)* |
|---|---|---|---|
| **Ngân sách (`D-14`)** | **\$0** | **\$0** | **\$0** |
| **Chạy Offline & mọi trình duyệt (gồm Firefox, iOS PWA)** | **Rất tốt** (chỉ cần `getUserMedia`; luôn có nút đổi sang Chọn thẻ) | **Kém** (chết trên Firefox, offline, In-App Browser; chập chờn trên iOS PWA) | **Rất tốt** (Lớp 1 chạy mọi nơi; Lớp 2 tự ẩn khi không hỗ trợ/offline) |
| **Riêng tư & Trẻ em (`D-13`, `YL-140`, `YL-141`, Store Families)** | **An toàn tuyệt đối** — 0 gửi giọng ra bên thứ ba, dùng được cho cả trẻ `4–11` | **Rủi ro CAO** — gửi âm thanh tới Google/Apple; phải khoá trẻ em & khai báo kỹ trên Store | **An toàn** — trẻ em `4–11` & `12+` khoá cứng Lớp 2, chỉ dùng Lớp 1 cục bộ |
| **Rủi ro sư phạm (`D-07`, `D-08`, phạt oan người mới)** | **Thấp** (không chấm sai, không báo `%` giả; điểm yếu là không báo được nếu người học nói lạc đề) | **CAO** (ZH tự sửa thanh điệu gây ảo tưởng; JA trộn Kanji/Kana & EN biến thể gây phạt oan cao → dễ nản) | **Thấp** (Lớp 2 chỉ tham khảo định tính, không chặn qua lượt, ghi rõ giới hạn thanh điệu) |
| **Phụ thuộc UAT mic iOS (`YL-012`)** | Có (cần xác nhận thu/phát WAV mượt trên iPhone thật) | Rất nặng (vừa phụ thuộc mic iOS vừa phụ thuộc Safari `SpeechRecognition` + `AudioSession`) | Có ở Lớp 1 (nhưng nhẹ hơn PA-B vì không bắt buộc `SpeechRecognition` trên iOS) |
| **Công sức thi công & bảo trì** | **Nhỏ–Vừa** (~1–2 ngày: tái sử dụng `recorder.ts` + `ShadowingWaveformOverlay.ts` trên 2 màn Radio) | **Lớn** (~4–6 ngày: phải viết thêm bộ chuyển Kanji→Kana client cho JA, bảng biến thể đáp án cho 294 lượt, xử lý lỗi từng trình duyệt) | **Vừa** (làm **2 chặng độc lập**: Chặng 1 làm PA-A trong ~1–2 ngày; Chặng 2 chỉ bật Lớp 2 nếu người dùng thật cần) |

---

## 4. ĐỀ XUẤT CỦA TAB N

1. **Về phương án kỹ thuật:** Chọn **Phương án C theo lộ trình 2 chặng — bắt đầu chỉ làm Chặng 1 (`PA-A`: Ghi âm cục bộ + Nghe lại đối chiếu mẫu, 0 ASR)**; **KHÔNG làm `PA-B` thuần** (quá nhiều rủi ro vỡ trên Safari iOS PWA / Firefox, phạt oan tiếng Nhật & tiếng Anh, và đụng vùng nhạy cảm trẻ em / Store).
2. **Về thời điểm triển khai (KHÔNG chèn vào Lượt 12):**
   - **Không đưa vào phạm vi chốt Lượt 12** để tránh phình phạm vi trước ngày ra mắt V1.
   - **Điều kiện tiên quyết bắt buộc trước khi viết code:** User xác nhận xong **UAT thu âm/phát lại trên iPhone thật (`YL-012` / `UAT-07`)** — nếu nền mic iOS đã mượt hoàn toàn thì Chặng 1 (`PA-A`) có thể làm rất gọn (~1–2 ngày, chủ yếu **Tab B** gắn vào `RadioScreen.ts` & `LangRadioScreen.ts` + tái sử dụng `recorder.ts` của **Tab A**).
3. **Điểm cần User chốt (đã đưa sang `Q13` trong `DANH-SACH-QUYET-DINH.md`):**
   - Có muốn đưa **"Nhập vai bằng giọng thật"** vào kế hoạch sau Lượt 12 (V1.1 / V2) không?
   - Nếu có: chốt làm **PA-A (gọn, 0 ASR, an toàn trẻ em & Store)**, **PA-C (PA-A trước + Lớp 2 ASR tuỳ chọn người lớn sau)**, hay **để dành V2** (khi có ngân sách/hạ tầng thoại thực chiến)?
