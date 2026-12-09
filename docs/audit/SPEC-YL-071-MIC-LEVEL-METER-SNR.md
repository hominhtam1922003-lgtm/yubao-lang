# ĐẶC TẢ KỸ THUẬT — `YL-071`: THANH MỨC ÂM LƯỢNG TRỰC TIẾP, PHÁT HIỆN CÂM SỚM & KIỂM ĐỊNH ỒN NỀN / RÈ MICRO

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `5e576ed8`).
- **Mã chính:** **`YL-071`** (**P2** — `AUD-13`: Bản ghi người học câm/rè do micro sai nguồn, AGC Safari hoặc ồn nền cao).
- **Mã liên thông:** Ghép trực tiếp cụm sửa micro **`YL-012`** (6 điểm gãy `recorder.ts` trên iOS, trong đó điểm gãy #6 chính là thiếu level meter và điểm #1 là buffer PCM toàn 0!) và làm tiền đề tín hiệu đầu vào sạch cho **`YL-143`** (so contour F0 `SPEC-THANH-DIEU.md`).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 12.1 lỗi mic iOS: ScriptProcessorNode trả buffer 0, không có level meter nên chỉ phát hiện mic chết sau khi đã bấm Dừng; thông báo đổ lỗi người dùng).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-071`, `YL-012`, `D-07`, `D-13`).
  - **Luật bất biến bắt buộc:**
    1. **Không đổ lỗi cho người học (`DT2-009`):** Gỡ câu thông báo cũ ở `recorder.ts:69` (*"micro có thể đang bị tắt tiếng hoặc bạn bấm Dừng quá sớm"*); phân biệt rõ 4 trạng thái vật lý: **`silent-zero-stream`** (lỗi pipeline/nguồn mic), **`too-quiet`** (giọng nhỏ), **`noisy-background`** (nền ồn phẳng, SNR thấp), **`clipped`** (rè/quá gần mic), và **`good`** (đạt chuẩn nghe lại & F0).
    2. **Phát hiện câm sớm trong 400 ms đầu (không đợi bấm Dừng):** Nếu luồng Web Audio PCM trả toàn `0.0` liên tục sau `400 ms` đầu tiên, tự động phát tín hiệu chuyển đường dự phòng (`MediaRecorder`) ngay trong phiên thu hoặc báo ngay trên thanh level meter.
    3. **An toàn với vòng đời RAM (`YL-135` / `D-13`):** Toàn bộ tính toán mức âm lượng và SNR thực hiện tức thì trong RAM trên `Float32Array`, 0 lưu trữ và 0 gửi mạng; đóng sạch `AnalyserNode` và `MediaStreamTrack` trong `cleanupStream()`.
    4. **Tương thích hoàn toàn chế độ luyện thanh điệu (`YL-143`):** Hỗ trợ cấu hình `captureMode: 'speech' | 'tone-f0'` — chế độ `'tone-f0'` tắt `autoGainControl` và `noiseSuppression` (tránh AGC Safari làm méo đường cao độ F0 thanh 3!) còn `'speech'` giữ xử lý chống vọng an toàn.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

Đo trực tiếp từ `src/services/recorder.ts:91-105, 288-450`:

| Thành phần | Vị trí đo thật trong `recorder.ts` | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-071` |
|---|---|---|---|
| Phát hiện bản thu câm | `:91-105` (`isSilentPcmBuffer`) & `:459` | Chỉ kiểm `rms < 0.002 && peak < 0.008` **SAU KHI đã bấm Dừng** — người học nói trọn 5 giây mới biết mic chết, mất toàn bộ lượt thu! | Thêm kiểm luồng toàn `0.0` sớm sau `400 ms` (`earlyZeroCheck`) và gắn callback `onLevel` theo khung hình để thanh mức âm lượng nhấp nháy trực tiếp khi đang nói. |
| Phân tích chất lượng bản thu (SNR / rè) | Quét toàn `src/` cho `snr`, `clipping`, `AnalyserNode` | **0 dòng code** — không phân biệt được tiếng ồn nền liên tục (quạt, xe cộ, TV) với giọng nói thật, cũng không phát hiện clipping/rè khi cầm sát mic quá mức. | Xây hàm thuần `assessPcmRecordingQuality(samples, sampleRate)` phân loại 5 trạng thái (`good` / `silent-zero-stream` / `too-quiet` / `noisy-background` / `clipped`). |
| Cấu hình `getUserMedia` AGC Safari | `:371-376` | Gán cứng `{ echoCancellation: true, noiseSuppression: true, autoGainControl: true }` — không có tuỳ chọn tắt AGC/NS khi thu mẫu F0 và không theo dõi `track.onended` khi nguồn mic/tai nghe bị ngắt giữa chừng. | Thêm tuỳ chọn `captureMode` + lắng nghe `track.onended` để kết thúc gọn thay vì treo im lặng. |
| UI hiển thị sóng/mức âm lượng | `DuoLessonScreen.ts` & `LangLessonScreen.ts` | Khi đang thu âm chỉ có chữ `"Đang thu..."` — **0 thanh level meter trực tiếp**, người học không biết máy có đang bắt tiếng mình hay không. | Gắn thanh level meter 5–7 cột nhẹ (`renderLiveMicMeter` thuần CSS/DOM transform, tôn trọng `prefers-reduced-motion` `YL-113`) ngay cạnh nút Dừng. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Bộ phân tích chất lượng tín hiệu PCM thuần hàm (`src/services/audioQualityAnalyzer.ts` *(mới)*)

Tách thành module thuần (không phụ thuộc DOM/Web Audio) để test đơn vị chính xác 100% và tái sử dụng cho `YL-143`:

```ts
export type RecordingQualityVerdict =
  | 'good'
  | 'silent-zero-stream'
  | 'too-quiet'
  | 'noisy-background'
  | 'clipped';

export interface RecordingQualityReport {
  verdict: RecordingQualityVerdict;
  /** RMS toàn đoạn (0..1). */
  rms: number;
  /** Đỉnh biên độ tuyệt đối (0..1). */
  peak: number;
  /** Tỉ lệ mẫu chạm ngưỡng rè >= 0.98 (0..1). */
  clipRatio: number;
  /** Ước lượng SNR (dB) từ phân vị P90 năng lượng khung 20ms (tín hiệu giọng) trừ phân vị P15 (nhiễu nền). */
  estimatedSnrDb: number;
  /** Số khung 20ms phân tích được. */
  frameCount: number;
  /** Gợi ý thân thiện bằng tiếng Việt (không đổ lỗi người học; null nếu verdict === 'good'). */
  adviceVi: string | null;
}

export function assessPcmRecordingQuality(
  samples: Float32Array,
  sampleRate = 44100,
): RecordingQualityReport;
```

**Ngưỡng định lượng chuẩn (tính trên khung 20 ms không chồng lấp):**
1. **`silent-zero-stream`:** `samples.length < 256` **HOẶC** `peak < 0.0001` (luồng toàn số `0` — điển hình của bug `ScriptProcessorNode` trên WebKit!). Gợi ý: *"Thiết bị chưa nhận tín hiệu từ micro — ứng dụng sẽ thử chuyển sang chế độ thu dự phòng."*
2. **`too-quiet`:** `peak < 0.008 && rms < 0.002`. Gợi ý: *"Âm lượng thu vào hơi nhỏ — bạn thử đưa máy lại gần hơn một chút và nói to rõ hơn nhé."*
3. **`clipped`:** `clipRatio >= 0.02` (≥ 2% số mẫu chạm ngưỡng `|x| >= 0.98` gây méo tiếng/rè). Gợi ý: *"Tiếng thu hơi bị rè do micro quá sát miệng — thử giữ máy cách khoảng 15–20 cm nhé."*
4. **`noisy-background`:** `frameCount >= 10` **VÀ** `noiseFloorRms >= 0.025` **VÀ** `estimatedSnrDb < 6.0` (nền ồn phẳng liên tục, giọng nói không nổi rõ lên trên nền ồn). Gợi ý: *"Xung quanh đang hơi ồn nên máy khó tách rõ giọng bạn — thử lại ở chỗ yên tĩnh hơn hoặc sát micro hơn nhé."*
5. **`good`:** Các trường hợp còn lại → `adviceVi = null`.

### 2.2 Mở rộng `ShadowRecorder` trong `src/services/recorder.ts` (tương thích ngược 100%)

```ts
export interface ShadowRecorderOptions {
  captureMode?: 'speech' | 'tone-f0';
  /** Callback nhận mức âm lượng trực tiếp (0..1) ~15–20 lần/giây để vẽ thanh level meter. */
  onLevel?: (level01: number, isZeroStream: boolean) => void;
  /** Gọi khi phát hiện luồng PCM toàn 0 liên tục sau 400ms đầu và đã tự chuyển sang MediaRecorder. */
  onFallbackSwitched?: (reason: 'early-zero-pcm' | 'track-ended') => void;
}

export interface ShadowRecorder {
  // ... giữ nguyên mọi trường/hàm cũ ...
  lastQualityReport: RecordingQualityReport | null;
}
```

**Luồng thực thi trong `start()`:**
1. Với `captureMode === 'tone-f0'`: gọi `getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })` (fallback `{ audio: true }` nếu trình duyệt từ chối constraint).
2. Gắn `AnalyserNode` (`fftSize = 512`) song song vào `pcmSource`, đọc `getFloatTimeDomainData` theo `requestAnimationFrame` (throttle ~60ms) để gọi `onLevel(normalizedRms, allZero)`.
3. **Watchdog câm sớm (`400 ms`):** Sau `400 ms` kể từ lúc `usingPcm = true`, nếu tổng số mẫu `=== 0` hoặc `maxAbsInFirst400ms < 0.00005` → lập tức dừng đường PCM lỗi, giữ `stream` (nếu còn live) chuyển ngay sang `MediaRecorder` (`recorder.start(250)`) và gọi `onFallbackSwitched('early-zero-pcm')` — cứu trọn lượt thu ngay trong phiên mà người học không bị mất lượt!
4. Gắn `track.onended` trên `stream.getAudioTracks()[0]` để phát hiện tai nghe/mic ngắt đột ngột thay vì thu khoảng lặng vô hạn.
5. Trong `stop()`: chạy `lastQualityReport = assessPcmRecordingQuality(merged, sr)` và lưu vào `recorder.lastQualityReport` để màn hình hiển thị gợi ý chất lượng thân thiện (nhưng **vẫn cho nghe lại bản thu** nếu chỉ là `'noisy-background'` hoặc `'clipped'`, chỉ trả `null` khi `'silent-zero-stream'` hoặc `'too-quiet'`).

### 2.3 Thanh Level Meter trực tiếp (`DuoLessonScreen.ts` & `LangLessonScreen.ts`)

- Khi người học bấm nút ghi âm: hiển thị thanh mức âm lượng gọn `[data-mic-level-meter]` (5 thanh dọc, chiều cao thay đổi theo `level01` bằng `transform: scaleY(...)`) ngay cạnh nút Dừng.
- Nếu `lastQualityReport?.verdict` là `'noisy-background'` / `'clipped'` / `'too-quiet'`: hiển thị hộp gợi ý nhẹ `[data-mic-quality-advice]` bằng chính `lastQualityReport.adviceVi` (ngôn ngữ tích cực, không đổ lỗi).

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Bộ phân tích tín hiệu, recorder & meter UI | `src/services/audioQualityAnalyzer.ts` *(mới)*, `src/services/recorder.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/services/yl071MicQuality.test.ts` *(mới)* | 1. Xây `assessPcmRecordingQuality()` tính RMS, peak, clipRatio, ước lượng SNR P90/P15 theo khung 20 ms và phân loại 5 trạng thái.<br>2. Tích hợp `AnalyserNode` `onLevel`, watchdog câm sớm `400 ms` tự chuyển `MediaRecorder`, `track.onended`, `captureMode`, và `lastQualityReport` vào `recorder.ts`.<br>3. Gắn `[data-mic-level-meter]` & `[data-mic-quality-advice]` vào `DuoLessonScreen` & `LangLessonScreen`.<br>4. Viết bộ test tự động `yl071MicQuality.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **C** | Audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl071MicQuality.test.ts` vào regression gate sau khi đóng `YL-071`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Test 5 loại tín hiệu tổng hợp trong `yl071MicQuality.test.ts` (đạt 5/5):**
   - Mảng toàn `0` → `verdict === 'silent-zero-stream'`.
   - Sóng sin biên độ `0.001` → `verdict === 'too-quiet'`.
   - Sóng sin biên độ `1.2` kẹp tại `±1.0` (≥ 5% mẫu chạm `0.98`) → `verdict === 'clipped'`, `clipRatio >= 0.02`.
   - Nhiễu trắng phẳng biên độ `0.15` đều suốt 2 giây (không có đỉnh giọng nói nổi lên) → `verdict === 'noisy-background'`, `estimatedSnrDb < 6`.
   - Nền nhỏ `0.004` + đoạn giọng nói `0.25` xen kẽ → `verdict === 'good'`, `estimatedSnrDb >= 15`, `adviceVi === null`.
2. **Test watchdog câm sớm `400 ms`:** Mock `ScriptProcessorNode` bơm toàn số `0` trong `450 ms` → `onFallbackSwitched('early-zero-pcm')` được gọi và `MediaRecorder.start(250)` được kích hoạt tự động trong cùng phiên thu.
3. **Test `onLevel` & không đổ lỗi người dùng:** Xác nhận `onLevel` trả giá trị trong `[0, 1]`; `getRecorderErrorMessage('empty-or-silent')` và toàn bộ `adviceVi` không chứa cụm đổ lỗi `"bạn bấm Dừng quá sớm"` / `"tắt tiếng"`.
4. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Không bị chặn bởi mã nào** — ghép trực tiếp cùng **`YL-012`** (nâng `AudioWorklet`) và **`YL-054`** khi Tab B làm `src/services/recorder.ts`.
- **Tái sử dụng trực tiếp cho:** **`YL-143`** (`SPEC-THANH-DIEU.md` — thanh level meter & chế độ `captureMode: 'tone-f0'` không AGC dùng ngay cho màn vẽ contour F0!).
