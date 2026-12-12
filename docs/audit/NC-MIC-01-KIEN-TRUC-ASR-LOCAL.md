# NC-MIC-01 — KIẾN TRÚC NHẬN DẠNG GIỌNG NÓI LOCAL 0 ĐỒNG (VOSK GRAMMAR + WHISPER WASM)

- **Ngày chốt:** 12/12/2026
- **Mục tiêu gốc:** Chấm dứt lỗi ASR tự do nghe nhầm từ đơn sang một từ hoàn toàn khác (ví dụ thực tế: `from` → `add`, kẹt `11/11` ở Bài 1 Tiếng Anh), bảo đảm chi phí **0 đồng**, không vượt trần **20.000 tệp** & **25 MiB/tệp** của Cloudflare Pages Free, và bảo vệ quyền riêng tư trẻ em (`DT2-007` / `YL-135`).

---

## 1. Vì sao ASR chép tự do là sai phương pháp với từ đơn?
- Với từ đơn 1 âm tiết (như `from`, `ship`, `cat`, `tree`, `六`, `木`), bộ nhận dạng câu tự do (Web Speech dictation hoặc Whisper không ràng buộc từ vựng) ưu tiên mô hình ngôn ngữ hội thoại chung nên rất dễ ép âm đầu hơi nhẹ thành từ tần suất cao hơn (`add`, `form`, `sheep`, `cut`), rồi tầng so sánh ký tự kết luận oan *"Chưa rõ ở: from"*.
- Giải pháp gốc gồm 2 tầng bổ trợ nhau:
  1. **Tầng 1 — Vosk-browser khoá Grammar (từ đơn & cụm ngắn):**
     - Phạm vi: Tiếng Anh `≤ 3 từ`, Tiếng Trung `≤ 4 chữ Hán`, Tiếng Nhật `≤ 6 mora`.
     - Danh sách grammar bắt buộc có cấu trúc: `[target, ...minimalPairsAndConfusers, ...lessonDistractors, "[unk]"]`.
     - Bắt buộc có `"[unk]"` và cặp tối thiểu/nhiễu (vd `from` kèm `form`, `front`, `frame`, `add`, `"[unk]"`; `ship` kèm `sheep`, `shop`, `slip`, `"[unk]"`; `three` kèm `tree`, `free`, `"[unk]"`; `cat` kèm `cut`, `cap`, `hat`, `"[unk]"`) để **nhận đúng từ đích ≥ 90% đồng thời từ ngoài tập trả `"[unk]"` hoặc từ nhiễu → 0% chấp nhận nhầm ngoài tập**.
  2. **Tầng 2 — Whisper WASM khoá ngôn ngữ (câu dài):**
     - Phạm vi: Tiếng Anh `> 3 từ`, Tiếng Trung `> 4 chữ Hán`, Tiếng Nhật `> 6 mora`.
     - Khoá cứng `language: 'en' | 'zh' | 'ja'` (không auto-detect đa ngôn ngữ để tránh nhảy nhầm giữa tiếng Việt/Trung/Nhật/Anh), trích N-best + confidence từng phương án.

---

## 2. Phân phối model 0 đồng & giới hạn hạ tầng
- **Ràng buộc hạ tầng:** `dist/` của Yubao Lang đã chứa `19.979 / 20.000` tệp (hạn mức Cloudflare Pages Free) và trần kích thước từng tệp là `25 MiB`.
- **Thiết kế tải lười on-demand (`src/services/localAsrEngine.ts`):**
  - Không đóng gói model Vosk/Whisper vào `public/` hay git repo.
  - Tải lười theo đúng ngôn ngữ đang học (`en`, `zh`, `ja`) từ nguồn CDN công khai miễn phí (HuggingFace / GitHub Releases) khi người học mở bài nói lần đầu, hiển thị tiến trình rõ ràng (`loading-model`), lưu đệm bền trong `CacheStorage` (`yubao-asr-models-v1`, tách khỏi `yubao-lang-v15` để không bị cắt bởi hạn mức shell/audio).
  - Giao diện chung `recognizeLocalOrFallback()` nhận trực tiếp PCM `Float32Array` 16 kHz mono từ `ShadowRecorder` (chỉ thu 1 luồng duy nhất, xoá khỏi RAM khi rời màn theo `YL-135`).

---

## 3. Rơi mềm an toàn & quyền riêng tư trẻ em (`DT2-007`)
- Trong lúc model local đang tải hoặc trên thiết bị RAM thấp/WASM chưa sẵn sàng:
  - **Người lớn (`adult`) hoặc hồ sơ trẻ đã mở khoá `DT2-007` (`voiceCloudAllowed = true`):** rơi mềm sang Web Speech API (`maxAlternatives = 5`, đọc `SpeechRecognitionAlternative.confidence`), nhưng **vẫn đi qua trọn bộ bộ chấm âm vị trọng số + F0 + lọc `"Máy nghe chưa chắc"` + pity 2 lần**.
  - **Trẻ em (`4-6`, `7-11`, `12+`) chưa bật `DT2-007`:** **TUYỆT ĐỐI KHÔNG** gọi Web Speech gửi giọng đi ngoài máy; chuyển sang chế độ nghe lại bản thu của mình + đo đường cao độ F0 cục bộ (với Tiếng Trung) + tự xác nhận đọc.
