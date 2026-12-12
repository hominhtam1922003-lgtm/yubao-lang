# NC-MIC-03 — GIAO DIỆN MIC 7 TRẠNG THÁI, SÓNG 24 CỘT, VAD 900ms & CỔNG 200 TỪ

- **Ngày chốt:** 12/12/2026
- **Phạm vi áp dụng:** Component dùng chung `SpeakingMicPanel.ts` cho toàn bộ bài học 3 ngôn ngữ (`DuoLessonScreen.ts`, `LangLessonScreen.ts`), đồng bộ thanh sóng 24 cột & hướng dẫn quyền mic 3 bước cho `ShadowingWaveformOverlay.ts`, `ToneContourOverlay.ts`, `AiTutorScreen.ts`.

---

## 1. Bảy trạng thái Mic (100% Icon SVG nét đồng bộ — 0 Emoji)
1. `idle`: Mic sẵn sàng — chạm để bắt đầu nói.
2. `loading-model`: Đang nạp bộ nhận dạng giọng nói lần đầu (có thanh tiến trình `%`).
3. `listening`: Đang thu âm — hiệu ứng nhịp + nút dừng tay + **tự động dừng sau 900ms im lặng** (VAD chỉ đếm im lặng sau khi đã phát hiện có tiếng nói).
4. `analyzing`: Đang đối chiếu phát âm — có watchdog chống treo cứng (`≤ 4s`).
5. `passed`: Đọc đạt chuẩn hoặc qua theo lượt khuyến khích — dấu tích SVG teal `#0E7C66`.
6. `retry-or-uncertain`: Cần thử lại hoặc máy nghe chưa chắc — icon cảnh báo nhẹ vàng ấm, hiển thị bộ đếm pity `1/2` / `2/2` và gợi ý sửa âm cụ thể.
7. `blocked-or-error`: Thiếu quyền micro hoặc lỗi thiết bị — icon mic gạch chéo + thẻ **hướng dẫn mở quyền 3 bước theo đúng OS** + nút `"Tôi đã bật Micro — Thử lại"` + nút `"Bỏ qua bài nói 1 giờ"`.

---

## 2. Sóng 24 cột, kiểm tra tín hiệu trước chấm & nghe lại bản thu
- **Sóng 24 cột (`[data-mic-wave-24]`):** Cập nhật trực tiếp từ phổ tần số `AnalyserNode` (~16–20 fps, tôn trọng `prefers-reduced-motion`).
- **Cảnh báo nhỏ/ồn/rè/câm TRƯỚC khi chấm ASR:** Ngay khi kết thúc thu (bằng tay hoặc VAD 900ms), gọi `assessPcmRecordingQuality(pcm)`:
  - Nếu là `silent-zero-stream`, `too-quiet`, `noisy-background`, hoặc `clipped`: hiển thị thông báo thân thiện rõ nguyên nhân + **nút Nghe lại bản thu** để người học tự kiểm tra, **KHÔNG gửi qua ASR chấm oan và KHÔNG đốt lượt pity**.
- **Nghe lại bản thu (`[data-mic-playback]`):** Luôn có sẵn ngay sau mỗi lượt thu hợp lệ để người học tự đối chiếu với giọng mẫu.
- **Hướng dẫn quyền mic 3 bước theo đúng OS (`recorder.ts`):**
  - `ios-safari`: 1. Chạm `aA` bên trái thanh địa chỉ → 2. Chọn **Cài đặt trang web → Micro → Cho phép** → 3. Chạm **Thử lại**.
  - `ios-pwa`: 1. Mở **Cài đặt iPhone/iPad → Safari** → 2. Vào **Micro → Cho phép** → 3. Quay lại Yubao Lang và chạm **Thử lại**.
  - `android-chrome`: 1. Chạm biểu tượng cài đặt cạnh thanh URL → 2. Chọn **Quyền → bật Micro** → 3. Chạm **Thử lại**.
  - `desktop`: 1. Nhấp biểu tượng cài đặt cạnh thanh địa chỉ → 2. Chuyển **Micro** sang **Cho phép** → 3. Nhấn **Thử lại**.
  - `in-app-webview`: 1. Chạm nút `⋮` hoặc biểu tượng chia sẻ → 2. Chọn **Mở bằng Safari / Chrome** → 3. Cho phép Micro và tiếp tục học.

---

## 3. Cổng kiểm định 2 tầng (CI + Benchmark 200 từ Chrome thật)
1. **Tầng CI nhanh (không tải model mạng — `wave21ChunkAndMicEngineGate.test.ts`):**
   - Khoá logic `selectAsrRoute`, `buildGrammarVocabulary` (có `"[unk]"` + từ nhiễu), chấm âm vị trọng số, 4 cặp bắt buộc (`from/add`, `ship/sheep`, `three/tree`, `cat/cut`), Trung `60%` + `40%` F0, Nhật mora, ngưỡng tuổi `0.50/0.60/0.65/0.75`, pity 2 lần, DOM 7 trạng thái + sóng 24 cột + cảnh báo trước chấm + hướng dẫn 3 bước + VAD 900ms.
2. **Tầng Benchmark Chrome thật (`npm run qa:mic-bench` → `docs/audit/nc-mic-200-word-bench-report.json`):**
   - Chạy qua **100 từ Tiếng Anh + 50 từ Tiếng Trung + 50 từ Tiếng Nhật** lấy từ kho âm thanh chuẩn + tập từ ngoài danh sách & 4 cặp tối thiểu.
   - Ngưỡng đạt bắt buộc:
     - Đọc đúng đạt **`≥ 90%`** ở cả 3 ngôn ngữ.
     - Ngoài tập chấp nhận nhầm: **`0%`**.
     - Độ trễ trung bình / P95 mỗi lượt chấm: **`≤ 1,5s`**.
   - Kèm checklist UAT thực tế trên **Chrome Desktop, Chrome Android và Safari iPhone thật**.
