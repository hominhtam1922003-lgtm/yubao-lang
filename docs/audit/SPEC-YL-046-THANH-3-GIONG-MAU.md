# ĐẶC TẢ KỸ THUẬT — `YL-046`: KHẮC PHỤC THANH 3 GIỌNG MẪU (`好` + KIỂM ĐỊNH F0 TOÀN BỘ 84 TỪ ĐƠN THANH 3)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `4ff6c637`, sau `DT2-039`, `DT2-040`, `YL-049` ĐÃ ĐÓNG và `YL-067` loudness / `YL-045` tốc độ đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-046`** (**P1 · ĐÃ XẢY RA** — `P1-06`, `phase1-extension`, `verification-round4`: Thanh 3 của giọng mẫu có võng nhưng phần lớn nông — 1 file `好` nhòe hẳn thành thanh 2).
- **Mã liên thông / hưởng lợi trực tiếp:** Tiền đề chất lượng mẫu dạy cho **`YL-142`** (`SPEC-THANH-DIEU.md` — Module thanh điệu GĐ1: luyện tai & cặp thanh tối thiểu; quy tắc cứng trong `BAO-CAO-TONG-HOP.md` Mục 7: *"audio mẫu phải qua kiểm duyệt trước — mẫu sai thì dạy sai có hệ thống"*).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 22 đo 84 file từ đơn thanh 3; Mục 29 Kiểm chứng vòng 4 đính chính phương pháp F0: ~81–88% có võng nhưng phần lớn nông, theo ngưỡng sâu ≥ 1 semitone chỉ ~21% võng sâu; `往 wǎng` được minh oan là thanh 3 đầy đủ; ca nhòe thanh 2 thuần là **`好 hǎo`**; Mục 24 H10 phát hiện post-hoc vần nhân `i/ü` dễ nông).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-046`, `D-07`, `D-14` ngân sách 0 đồng; lệnh user chốt **Edge TTS** ngày 09/12/2026, huỷ `D-11`).
  - **Luật bất biến bắt buộc:**
    1. **KHÔNG chặn hay sinh lại mù toàn bộ 84 file thanh 3:** Kiểm chứng vòng 4 đã bác đề xuất chặn toàn bộ; phần lớn file thanh 3 có võng dùng được cho bài từ vựng thông thường — mục tiêu thật là **(a) sinh lại dứt điểm ca nhòe `好 hǎo` (và mọi file `reject` khác nếu phát hiện khi đo lại chuẩn)** và **(b) phân hạng chất lượng F0 toàn bộ 84 file** để module luyện thanh (`YL-142` / `DuoLessonScreen`) chỉ bốc file đạt chuẩn làm mẫu dạy thanh 3.
    2. **Cấm dùng ASR để kiểm tra thanh điệu (`D-07`):** Xác nhận thanh 3 bắt buộc bằng đường cao độ **F0** thực tế sau cắt khoảng lặng (không suy từ bản chép Whisper).
    3. **Ngân sách 0 đồng (`D-14`) & giữ toàn vẹn kho audio (`DT2-040`):** Sinh lại bằng Edge TTS (`zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural` với SSML/tốc độ nhấn chậm rõ độ võng), qua đủ cổng `audio-qa-gate.mjs` (G0–G6 loudness) và `npm run qa:audio` (0 mồ côi, 0 gãy tham chiếu, 0 manifest thừa).

---

## 1. Hiện trạng đo thật trong code & kho audio (09/12/2026)

| Thành phần | Vị trí đo thật trong repo | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-046` |
|---|---|---|---|
| File từ đơn `好` (`hǎo`) | `content/stage-1/words.json:358-380` (`id: "w-014"`, `audio: "audio/teacher-a461f81f363c.mp3"`) | Vẫn trỏ tới file MP3 cũ bị Kiểm chứng vòng 4 xác nhận **nhòe hẳn sang thanh 2** (không có điểm võng đi xuống rồi lên). Đây là một trong 20 từ đầu tiên của HSK 1 (`你好`, `好`) mà mọi người mới đều nghe ở buổi đầu! | Sinh lại file `好` đạt contour thanh 3 có độ võng rõ ≥ 1,0 semitone, chuẩn hoá loudness G6 và cập nhật hash mới (tránh dính cache cũ). |
| Bộ đo F0 & phân loại thanh điệu | `scripts/audio-qa-gate.mjs:464, 549, 651` (`extractF0Track`, `classifySyllableToneContour`, `runGate23ToneF0`) | Đã có thuật toán YIN trích F0 và phân loại thanh điệu (được test bằng tín hiệu tổng hợp trong `audioBlockGates.test.ts:293-305`), **nhưng chưa có script CLI chạy quét thực tế trên đĩa cho toàn bộ 84 file từ đơn thanh 3 ZH** (dùng `ffmpeg` giải mã MP3 → PCM mono 24 kHz → cắt khoảng lặng → đo F0). | Tạo script chạy lại được `scripts/audit-zh-tone3-f0.mjs` đo thật toàn bộ 100% từ đơn thanh 3 trong `content/**/words.json`, xuất báo cáo định lượng và file lọc mẫu dạy. |
| Phân loại mẫu dạy cho ứng dụng | Quét toàn `src/` cho `toneModelEligible` / `tone3` denylist | **0 tệp dữ liệu lọc mẫu thanh 3** — `buildToneIdentifyQuestion` trong `src/services/duoSessionGenerator.ts` và module thanh điệu sắp xây (`YL-142`) hiện có nguy cơ chọn bừa bất kỳ từ đơn thanh 3 nào (kể cả file võng phẳng/lỗi) làm mẫu dạy tai nghe! | Xuất tệp dữ liệu gọn `src/data/zhTone3Catalog.json` (hoặc trường `toneModelTier` đọc bởi `duoSessionGenerator.ts`) để bài luyện nhận diện thanh ưu tiên nhóm `deep` và **cấm tuyệt đối** nhóm `reject`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Chuẩn đo F0 & phân hạng 3 bậc cho từ đơn thanh 3 (`scripts/audit-zh-tone3-f0.mjs`)

1. **Tập đầu vào động (không hardcode danh sách tay):**
   - Quét toàn bộ `content/stage-{1..4}/words.json` (và `content/tracks/**/words.json` nếu có), chọn mọi từ đơn đúng **1 chữ Hán** (`hanzi.length === 1`) có dấu thanh 3 (`parsePinyinSyllableTone(word.pinyin) === 3`) và có trường `audio` trỏ tới file MP3 hợp lệ trong `public/`. (Tập lõi xác nhận ~84 từ, bao gồm rõ `好`, `往`, `渴`.)
2. **Đường ống trích xuất F0 thực tế (tái sử dụng `scripts/audio-qa-gate.mjs`):**
   - Dùng `ffmpeg` giải mã từng file MP3 thành PCM `f32le` mono 24.000 Hz.
   - Cắt khoảng lặng đầu/cuối (VAD năng lượng RMS > 10% đỉnh) để loại bỏ đoạn lặng đệm ~1,5 giây.
   - Chạy `extractF0Track(trimmedPcm, 24000)` để lấy chuỗi F0 voiced (Hz), tính `speakerMedianHz` theo toàn bộ 84 file cùng giọng nói (chuẩn hoá sang đơn vị **semitone** bằng `12 * log2(f0 / speakerMedianHz)`).
   - Tính 4 chỉ số đo chuẩn:
     - `minSt`: cao độ thấp nhất (semitone) trong đoạn voiced.
     - `startSt`, `endSt`: trung bình 20% đầu và 20% cuối đoạn voiced.
     - `dipSemitones`: độ sâu điểm võng = `Math.max(startSt - minSt, endSt - minSt)` khi điểm cực tiểu nằm trong vùng lõi `[15%, 85%]` thời lượng voiced (nếu đơn điệu đi lên không có đáy ở lõi thì `dipSemitones = 0`).
     - `predictedTone`: từ `classifySyllableToneContour(...)`.
3. **Quy tắc phân hạng tường minh (ghi rõ ngưỡng trong JSON đầu ra — khớp yêu cầu nghiệm thu `SO-LOI-DOT-1.md:327`):**
   - **`deep` (Ưu tiên làm mẫu dạy thanh 3):** `predictedTone === 3` **VÀ** `dipSemitones >= 1.0` semitone (có điểm võng rõ ràng, tai người học Việt dễ nhận diện nhất).
   - **`shallow` (Dùng được cho bài từ vựng; hạn chế làm mẫu giới thiệu thanh 3 đầu tiên):** có điểm võng thật (`dipSemitones >= 0.35 && dipSemitones < 1.0` và không đi lên đơn điệu kiểu thanh 2).
   - **`reject` (CẤM dùng làm mẫu dạy thanh 3; ưu tiên sinh lại):** đi lên đơn điệu (`predictedTone === 2`) hoặc phẳng/đi xuống không võng (`dipSemitones < 0.35` hoặc `unvoicedRatio > 0.6`).
   - **Kiểm tra đích danh 3 ca của vòng 4:** Script xuất riêng phần kiểm chứng cho `好` (`w-014`), `往`, `渴` trong báo cáo `docs/audit/zh-tone3-f0-catalog.json`.

### 2.2 Quy trình sinh lại file `好` (và mọi file `reject` thực tế) bằng Edge TTS 0 đồng

1. Với mỗi từ đơn rơi vào `reject` (chắc chắn gồm `好 hǎo` `w-014`):
   - Sinh ứng viên bằng Edge TTS (`zh-CN-XiaoxiaoNeural`) thử lần lượt cấu hình tốc độ/nhấn (`rate="-20%"`, `rate="-28%"`, hoặc thêm dấu phẩy/ngắt nhẹ sau âm tiết để TTS không đọc lướt nối hơi — kiểm nghiệm thực tế bản nào cho `dipSemitones >= 1.0` và `predictedTone === 3`).
   - Nếu `XiaoxiaoNeural` đơn âm vẫn nông ở một từ cụ thể, thử đối chứng `zh-CN-YunxiNeural` (nam — vốn là giọng thứ 2 chuẩn HVPT của `SPEC-THANH-DIEU.md`!).
   - Chuẩn hoá loudness theo cổng G6 (`YL-067`, `-16 LUFS ± 2 dB`, peak ≤ `-1 dBTP`).
   - Đẩy qua `audio-qa-gate.mjs` (`G0` kỹ thuật + `G1` ASR khoá `zh` + `G2/G3` F0 `predictedTone === 3`, `dipSemitones >= 1.0` + `G6` loudness).
   - Lưu bằng tên file hash mới (hoặc xoá sạch file cũ không để mồ côi `DT2-040`) và cập nhật `audio` trong `content/stage-1/words.json`, đồng thời bump `SW_AUDIO_CACHE_NAME` nếu ghi đè tên cũ.

### 2.3 Cấu trúc danh mục lọc mẫu dạy cho ứng dụng (`src/data/zhTone3Catalog.json`)

```json
{
  "schemaVersion": 1,
  "measuredAt": "2026-12-09T...",
  "thresholds": {
    "deepMinDipSemitones": 1.0,
    "shallowMinDipSemitones": 0.35
  },
  "summary": { "total": 84, "deep": 0, "shallow": 0, "reject": 0 },
  "deepWordIds": ["w-014", "..."],
  "shallowWordIds": ["..."],
  "rejectedWordIds": []
}
```

- **Tích hợp vào engine (`src/services/duoSessionGenerator.ts`):**
  - Thêm helper `isEligibleTone3TeachingSample(wordId: string): boolean` trả `false` với mọi ID nằm trong `rejectedWordIds`, và `prioritizeDeepTone3Samples(words)` xếp `deepWordIds` lên trước khi `buildToneIdentifyQuestion()` (hoặc `YL-142` sau này) chọn từ mẫu dạy thanh 3.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **C** *(Chủ)* | Audio & kiểm F0 | `scripts/audit-zh-tone3-f0.mjs` *(mới)*, `public/audio/teacher-*.mp3` (file mới cho `好` & ca `reject`), `content/stage-1/words.json`, `docs/audit/zh-tone3-f0-catalog.json` *(mới)*, `src/data/zhTone3Catalog.json` *(mới)*, `src/services/audioBlockGates.test.ts` | 1. Xây `scripts/audit-zh-tone3-f0.mjs` giải mã MP3 thật qua `ffmpeg` → chạy `extractF0Track` / `classifySyllableToneContour` trên toàn bộ 84 từ đơn thanh 3.<br>2. Xác nhận lại đích danh `好`, `往`, `渴` và xuất `docs/audit/zh-tone3-f0-catalog.json`.<br>3. Sinh lại file `好` (và các file `reject` sửa được bằng Edge TTS) đạt `predictedTone === 3` & `dipSemitones >= 1.0`, chuẩn loudness G6, dọn file cũ không để mồ côi.<br>4. Xuất `src/data/zhTone3Catalog.json` và thêm test vào `audioBlockGates.test.ts` khẳng định `好` đạt `deep` và 0 file `reject` lọt vào tập mẫu dạy. |
| **A** *(Phối hợp nhỏ)* | Engine sinh câu luyện thanh | `src/services/duoSessionGenerator.ts`, `src/services/yl046Tone3Filter.test.ts` *(mới)* | Đọc `src/data/zhTone3Catalog.json` trong `buildToneIdentifyQuestion()`: loại 100% từ thuộc `rejectedWordIds` khỏi câu nhận diện thanh 3 và ưu tiên `deepWordIds`. |
| **B** | Màn hình | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `package.json` (`qa:audio`), `scripts/verify-regression-gate.mjs` | Đảm bảo `npm run qa:audio` & `npm run qa:profile` (khớp tổng số MP3) xanh sạch sau khi thay file `好`; đăng ký test giữ lỗi `YL-046`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Báo cáo đo thật 100% bể từ đơn thanh 3:** `docs/audit/zh-tone3-f0-catalog.json` chứa đủ ≥ 84/84 từ đơn thanh 3 có đủ `dipSemitones`, `predictedTone`, `verdict`, ghi tường minh ngưỡng `deep >= 1.0 st`, `shallow >= 0.35 st`, có mục kiểm chứng riêng cho `好`, `往`, `渴`.
2. **Ca `好` (`w-014`) đạt chuẩn F0 + ASR + Loudness:**
   - File MP3 mà `content/stage-1/words.json` (`id: "w-014"`) trỏ tới đo lại bằng `scripts/audit-zh-tone3-f0.mjs` cho **`predictedTone === 3`** và **`dipSemitones >= 1.0` semitone** (`verdict === 'deep'`).
   - Chép kiểm Whisper khoá `language="zh"` + cắt lặng ra đúng `好`; đạt cổng G6 loudness (`-16 ± 2 LUFS`).
3. **Bộ lọc mẫu dạy chặn 100% file `reject`:** Test `yl046Tone3Filter.test.ts` kiểm tra sinh 200 câu `tone-identify` cho thanh 3 → **0 lần** chọn bất kỳ từ nào trong `rejectedWordIds`, và `w-014` (`好`) nằm trong `deepWordIds`.
4. **Cổng audio & build xanh sạch:** `npm run qa:audio` (0 brokenRefs, 0 orphanFiles, 0 invalidMp3s), `npm run qa:loudness`, `npm run qa:profile`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-040` & `YL-049` (ĐÃ ĐÓNG — `audio-qa-gate.mjs` đã có sẵn bộ trích F0 YIN), `YL-067` (loudness G6 đang CHỜ NGHIỆM THU).
- **Mở đường cho:** **`YL-142`** (`SPEC-THANH-DIEU.md` GĐ1 — đã được Gaia duyệt lượt 6) dùng trực tiếp `src/data/zhTone3Catalog.json` để đảm bảo bộ luyện tai & cặp thanh tối thiểu chỉ dạy bằng mẫu thanh 3 chuẩn.
