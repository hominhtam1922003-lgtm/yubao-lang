# ĐẶC TẢ KỸ THUẬT — NHÓM 1: MODULE DẠY THANH ĐIỆU 3 GIAI ĐOẠN (`YL-142` / `YL-143` / `YL-144`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`82bdfb14`) · **Cập nhật đồng bộ Lượt N-3:** 09/12/2026 (tại commit `1f73ed04`).
- **Tóm tắt thay đổi so với bản gốc (Lượt N-3):**
  1. **`YL-046` đã thi công xong cả 2 tầng C+A** (`94232ed4` + `11878890`, `CHỜ NGHIỆM THU`): file `好` (`w-014`) đã được sinh lại đạt **4,38 st (`deep`)**, `src/data/zhTone3Catalog.json` (84 từ) đã có sẵn và nối vào `duoSessionGenerator.ts` — `YL-142` dùng trực tiếp catalog này làm nguồn mẫu sạch.
  2. **`YL-048` (`8f567e54`)** đã Hán hoá 10 tên riêng Latin (`Yubao`, `Bill`…) trên 30 tệp ZH → nhóm ngoại lệ #1 ở Mục 1.1 thu hẹp đáng kể (vẫn giữ quy tắc khớp Latin cho thuật ngữ kỹ thuật như `Wi-Fi`).
  3. **`YL-135` (`b439cf47` + `a21a2dcc`) & `YL-071` (`48fb6958`)** đã bổ sung sẵn `VOICE_RECORDING_POLICY`, `zeroFillAudioBuffer`, `purgeAllRecordedBuffers`, `audioQualityAnalyzer`, 400ms early-zero fallback & live mic level meter vào `src/services/recorder.ts` — `YL-143` kế thừa trực tiếp và chỉ còn phụ thuộc sửa 6 điểm gãy mic iOS (`YL-012`) + thêm `stopWithPcm()`.
  4. **`YL-007`/`YL-009`** đã hoàn tất (`ĐÃ ĐÓNG`); giữ nguyên toàn bộ kiến trúc 3 giai đoạn và cổng cứng `D-07`/`D-08`/`D-13`.
- **Phạm vi mã:**
  - `YL-142` — Module thanh điệu GĐ1: bóc câu theo âm tiết + luyện tai HVPT + cặp thanh 4×4 + 4 quy tắc biến điệu.
  - `YL-143` — Module thanh điệu GĐ2: so contour F0 của người học chồng lên contour mẫu.
  - `YL-144` — Module thanh điệu GĐ3: chấm tự động thanh theo từng âm tiết từ F0 *(có cổng điều kiện cứng `D-08`)*.
- **Tài liệu nguồn & luật bất biến (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 7, Mục 10 QĐ9, Mục 11 kiểm chứng vòng 1, Mục 12.1 mic iOS & F0).
  - `docs/audit/SO-LOI-DOT-1.md` (Mục B1 `YL-142…YL-144`, Mục C `D-07`, `D-08`, `D-13`, `D-14`).
  - **Luật đã chốt không được thiết kế ngược lại:**
    1. **Cấm tuyệt đối ASR chấm thanh điệu (`D-07`, `D-04`, `YL-013`):** kiểm chứng TingYin (31.928 bản chép) cho thấy ASR tự sửa lỗi thanh trong 41,9–64,6% trường hợp; toàn bộ đánh giá thanh phải dựa vào **đường cao độ F0** trích từ PCM cục bộ, tuyệt đối không suy từ `SpeechRecognition` / `speechScore.ts`.
    2. **Tai trước luyện miệng (`D-07`):** GĐ1 tập trung luyện nhận diện thanh & cặp thanh (đặc biệt cặp `2–3` / `3–2` cho người Việt); **đường cao độ (pitch contour) là tín hiệu thị giác chính**, màu sắc thanh chỉ là phụ trợ (không ghép cả hai trong bài luyện tai để tránh hiệu ứng dư thừa).
    3. **Hiển thị chính tả chuẩn, chấm theo thanh bề mặt (`D-07`):** Pinyin hiển thị mặc định giữ thanh gốc chuẩn quốc tế (`你好 = nǐ hǎo`); lớp *"đọc thực tế"* (`ní hǎo`, `bú shì`, `yí gè`) chỉ bật ở màn luyện nói/bóc câu; thanh kỳ vọng khi chấm bắt buộc là **thanh bề mặt sau biến điệu**, chấp nhận **nửa thanh 3 (21)** khi thanh 3 đứng trước thanh 1/2/4/nhẹ.
    4. **Cổng điều kiện cứng mở GĐ3 (`D-08`):** `YL-144` **TUYỆT ĐỐI KHÔNG MỞ** cho tới khi có tập hiệu chuẩn gồm **vài trăm bản thu người học Việt Nam được giám khảo người chấm tay** và đạt ngưỡng nghiệm thu trên tập holdout tách biệt người nói. Chấm sai khẳng định còn hại hơn không chấm.
    5. **Chính sách vòng đời giọng nói & trẻ em (`D-13`, `YL-135`, `DT2-001`):** 100% mảng PCM Float32 và Blob WAV của người học chỉ tồn tại **cục bộ trong RAM của phiên học hiện tại**, tự động `URL.revokeObjectURL` và xoá tham chiếu ngay khi chuyển câu/rời màn hình; **0 byte âm thanh gửi lên server/cloud**; tuân thủ `isVoiceCloudAllowedForSettings()` trong `src/services/ageBandPolicy.ts`.
    6. **Ngân sách 0 đồng (`D-14` + lệnh user 09/12/2026):** không thu người thật trả phí; kho audio mẫu (kể cả biến thể chậm/âm tiết) sinh bằng Edge TTS và bắt buộc đi qua cổng kiểm 5 lớp (`scripts/audio-qa-gate.mjs`, trong đó lớp G2/G3 đo F0 thật).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

### 1.1 Đo dữ liệu kho ZH hiện hữu (`content/stage-{1..4}/words.json`)
- **Tổng số từ ZH:** **1.315 từ**, trong đó có **838 từ 2 âm tiết** phủ **100% cả 16 ô của ma trận cặp thanh 4×4**:
  - `1-1`: 59 · `1-2`: 41 · `1-3`: 30 · `1-4`: 60
  - `2-1`: 36 · `2-2`: 29 · **`2-3`: 16** · `2-4`: 51
  - `3-1`: 32 · **`3-2`: 31** · **`3-3`: 22** · `3-4`: 73
  - `4-1`: 39 · `4-2`: 49 · `4-3`: 43 · `4-4`: 100
  *(691 từ mang thanh 1–4 ở cả 2 vị trí + 147 từ có thanh nhẹ ở vị trí 2 — đủ nguồn trực tiếp để sinh bài cặp thanh 4×4 có trọng số mà không cần tạo dữ liệu mới.)*
- **Độ khớp âm tiết câu ví dụ (`example` + `examples`):**
  - Toàn kho (Stage 1–4): **1.533 / 1.585 câu (96,72%)** khớp thẳng 1–1 số ký tự Hán = số token Pinyin.
  - Riêng Stage 1: **498 / 505 câu (98,61%)** khớp thẳng 1–1.
  - **52 câu lệch toàn kho (chỉ 7 câu ở Stage 1)** rơi sạch vào đúng **4 mẫu ngoại lệ cơ học**:
    1. Token Latin tên riêng/thuật ngữ (`Yubao`, `Wi-Fi`, `Bill`) — `w-001`, `w-009`, `w-029`, `w-171`, `w2-004`, `w2-019`, `w2-090`.
    2. Âm cuốn lưỡi 儿 hoá (2 chữ Hán gộp 1 âm tiết Pinyin đuôi `-r`: `哪儿 → nǎr`, `一点儿 → yì diǎnr`, `有点儿 → yǒu diǎnr`) — `w-117`, `w-120`, `w2-026`, `w2-043`.
    3. Dấu ngoặc kép / chấm lửng đứng tách khoảng trắng trong chuỗi Pinyin (`“`, `”`, `……`) — `w-162`, `w2-091`, `w2-132`.
    4. Chữ số Ả Rập trong câu Hán.

### 1.2 Đo hạ tầng code sẵn có & khoảng trống thật
| Thành phần | File / Hàm hiện hành | Hiện trạng đo thật | Khoảng trống cần xây |
|---|---|---|---|
| Tính thanh bề mặt | `src/services/translationGrader.ts:184` (`computeSurfaceTones`) & `scripts/audio-qa-gate.mjs:245` (`computeZhSurfaceTones`) | Đã có quy tắc `不`, `一`, `3+3` trong `translationGrader.ts` (đang thi công `YL-007/009`). Tuy nhiên bản `src/` **chưa loại trừ chuỗi đếm số (`一、二、三`, `第一`)** và **chưa trả `halfThirdIndices`** (nửa thanh 3) như bản `audio-qa-gate.mjs:258, 288`. | Hợp nhất 1 hàm thuần chuẩn `computeZhSurfaceTonePlan()` trả cả `baseTones`, `surfaceTones`, `halfThirdIndices`, `sandhiEvents[]`. |
| Câu hỏi thanh điệu trong phiên | `src/services/duoSessionGenerator.ts:364-396` (`buildToneIdentifyQuestion`) & `:1036-1085` (`tone-pair`) | `tone-identify` đã sửa nhận thanh nhẹ `'5'` + gắn `diagTag: 'tone-only'`. Tuy nhiên `tone-pair` vẫn **bị khoá ngoài với mọi người mới Stage 1 (`isStage1Beginner`)**, `allPairs` thiếu 4 cặp (`1-3`, `2-2`, `4-3`, `3-5`), và **chưa có trọng số ma trận 4×4** (cặp `2-3`/`3-2` chưa có mật độ cao nhất). | Mở luyện tai theo lộ trình từ Stage 1; sinh `tone-pair` & `minimal-pair` có trọng số 4×4 (ưu tiên cặp `2-3`/`3-2`). |
| Phòng luyện Pinyin | `src/screens/PinyinLabScreen.ts:66-96, 327-395, 530-545, 703-860` | Đã có 3 quy tắc biến điệu (`SANDHI_RULES`), tab `tones`/`minimal`/`tone-pairs`/`quiz`, nhưng **thiếu quy tắc 4 (nửa thanh 3)**, **chưa có đường cong cao độ SVG**, và bị cô lập ngoài phiên học chính. | Bổ sung thẻ quy tắc 4, vẽ SVG contour tĩnh, nối trực tiếp sang màn "bóc câu". |
| Màn bóc câu theo âm tiết | *(chưa có trong `src/`)* | Hoàn toàn chưa có `alignSentenceSyllables`, chưa có UI bóc từng âm tiết của `ExampleSentence` kèm SVG contour & nghe từng âm tiết/nghe chậm giữ pitch. | Xây mới trong `YL-142`. |
| Thu âm PCM & Mic iOS | `src/services/recorder.ts` | Đã có `VOICE_RECORDING_POLICY`, `purgeAllRecordedBuffers` (`YL-135`), `audioQualityAnalyzer` + 400ms early-zero + live level meter (`YL-071`). Vẫn còn 6 điểm gãy iOS (`YL-012` `CHƯA LÀM`) và `stop()` chưa trả mảng `Float32Array` PCM cho F0. | Đợi `YL-012` đóng + mở rộng `stopWithPcm()` trả `{ url, pcm, sampleRate }` sống trong RAM. |
| Trích F0 YIN & phân loại | `scripts/audio-qa-gate.mjs:464-620` (`extractF0Track`, `classifySyllableToneContour`) | Đã viết thuần JS (zero external deps, YIN 32ms/10ms, chuyển semitone tương đối), mới nằm trong thư mục `scripts/` (Node CLI), **chưa đưa vào `src/`**, chưa có lọc nhảy octave/median smoothing và chưa có trạng thái `unmeasurable` đầy đủ cho mic thực tế. | Tách lõi thuần TS sang `src/services/toneF0Core.ts`, bổ sung tiền xử lý mic thật & trạng thái `unmeasurable`. |
| Chấm nói bằng ASR hiện tại | `src/services/speechScore.ts:8, 22, 188, 248` | Đã có phòng thủ `'policy-blocked'` (`YL-135`), nhưng vẫn dùng Web Speech ASR — vi phạm luật cấm ASR chấm thanh (`YL-013`, `D-07`). | Ngăn cứng 0 kết nối giữa `speechScore.ts` và module thanh điệu `YL-142…144`. |
| Kiểm duyệt chất lượng audio mẫu | `src/data/zhTone3Catalog.json` (`YL-046` `94232ed4` + `11878890`) | **Đã xong nền:** `好` đạt **4,38 st (`deep`)**; đủ catalog 84 từ đơn thanh 3 (`70 deep / 9 shallow / 5 reject`) và đã lọc `reject` khỏi `duoSessionGenerator.ts`. | Tái sử dụng trực tiếp `zhTone3Catalog.json` cho toàn bộ bài luyện tai & mẫu F0 của `YL-142`/`YL-143`. |

---

## 2. Đặc tả Giai đoạn 1 (`YL-142`) — Bóc câu theo âm tiết + Luyện tai + Cặp thanh 4×4

### 2.1 Kiến trúc dữ liệu & hợp nhất biến điệu (4 quy tắc)
Tạo module nền thuần logic `src/services/toneBreakdown.ts`:

```ts
export type ToneDigit = 1 | 2 | 3 | 4 | 5; // 5 = thanh nhẹ (neutral)
export type ToneContourShape = '55' | '35' | '214' | '21' | '51' | 'dot' | 'none';
export type SandhiRuleId = 'tone3-pair' | 'bu-before-t4' | 'yi-sandhi' | 'half-third';

export interface SentenceSyllableSlot {
  index: number;
  /** Ký tự hiển thị (1 chữ Hán, hoặc 2 chữ nhi hoá vd '哪儿', hoặc token Latin vd 'Yubao'). */
  text: string;
  /** Pinyin hiển thị chuẩn chính tả (thanh gốc, vd 'nǐ'). Rỗng nếu là dấu câu. */
  citationPinyin: string;
  /** Pinyin lớp "đọc thật" sau biến điệu (chỉ hiện ở màn luyện nói/bóc câu, vd 'ní'). */
  surfacePinyin: string;
  citationTone: ToneDigit | null;
  surfaceTone: ToneDigit | null;
  /** Hình dáng contour SVG chuẩn Chao (21 cho vị trí nửa thanh 3). */
  contourShape: ToneContourShape;
  sandhiRule?: SandhiRuleId;
  isNonHanzi?: boolean; // Latin, số, dấu câu
  /** Đường dẫn audio riêng âm tiết (nếu đã có trong manifest âm tiết). */
  syllableAudio?: string;
}

export interface SentenceToneBreakdown {
  hanzi: string;
  pinyin: string;
  vi?: string;
  audio?: string;
  audioSlow?: string;
  slots: SentenceSyllableSlot[];
  sandhiRulesPresent: SandhiRuleId[];
  /** true nếu khớp 100% mọi âm tiết Hán trong câu, false nếu phải rơi fallback pinyin-pro. */
  aligned: boolean;
}
```

**Thuật toán `alignSentenceSyllables(hanzi, pinyin)` — xử lý triệt để 100% 4 mẫu ngoại lệ:**
1. Tách chuỗi `hanzi` thành danh sách đơn vị hiển thị (giữ dấu câu làm token riêng `isNonHanzi: true`, giữ cụm Latin/số `[A-Za-z0-9'-]+` làm 1 đơn vị `isNonHanzi: true`).
2. Chuẩn hoá chuỗi `pinyin`: lọc sạch dấu ngoặc kép/chấm lửng đứng độc lập (`“`, `”`, `……`, `—`) không phải âm tiết.
3. Khớp tuyến tính giữa đơn vị Hán và token Pinyin:
   - Nếu gặp cặp `X + 儿` trong `hanzi` mà token Pinyin tương ứng kết thúc bằng `r` (và không phải `ér`/`ěr`/`èr` độc lập, ví dụ `nǎr`, `diǎnr`): **gộp `X儿` thành 1 `SentenceSyllableSlot`** mang thanh của `X`!
   - Nếu đơn vị là token Latin (`Yubao`, `Wi-Fi`, `Bill`): khớp thẳng với token Latin tương ứng trong `pinyin`, gắn `citationTone = null`, `surfaceTone = null`, `contourShape = 'none'`.
   - Nếu số lượng vẫn không khớp (dữ liệu lạ/thiếu dấu cách): fallback dùng `pinyin(hanzi, { type: 'array', toneType: 'symbol' })` cho từng chữ Hán để **100% câu vẫn bóc được mà không bao giờ crash hoặc trắng màn hình**, đồng thời đặt `aligned = false` để test CI phát hiện.
4. Áp dụng **đủ 4 quy tắc biến điệu** (đồng bộ với `translationGrader.ts` và `audio-qa-gate.mjs`):
   - **Quy tắc 1 (`tone3-pair`):** chuỗi các thanh 3 liên tiếp → các thanh 3 đứng trước thanh 3 đổi `surfaceTone = 2`, `contourShape = '35'` (theo biên ranh từ ghép cơ bản; câu 2 âm tiết `你好` → `[2, 3]`).
   - **Quy tắc 2 (`bu-before-t4`):** `不` (không mang thanh nhẹ sẵn) đứng trước thanh 4 → `surfaceTone = 2`, `surfacePinyin = 'bú'`.
   - **Quy tắc 3 (`yi-sandhi`):** `一` (không nằm trong chuỗi đếm `一、二、三`, số thứ tự `第…一`, hay cuối câu) → trước T4 đổi `2` (`yí`), trước T1/T2/T3 đổi `4` (`yì`).
   - **Quy tắc 4 (`half-third` — bổ sung mới):** mọi âm tiết có `surfaceTone === 3` đứng ngay trước âm tiết mang `surfaceTone ∈ {1, 2, 4, 5}` (không cuối câu/vế) → gắn `sandhiRule = 'half-third'` và `contourShape = '21'` (đọc thấp ngắn, không cần hất lên — cực kỳ quan trọng giúp người Việt hết cứng miệng khi đọc câu!).

### 2.2 Tín hiệu thị giác chính — SVG Pitch Contour tĩnh (`src/components/ToneContourSvg.ts`)
- Theo bằng chứng nghiên cứu Mục 7 (`BAO-CAO-TONG-HOP.md:63`), **đường cao độ (pitch contour) là tín hiệu thị giác chính**; tô màu chỉ là phụ trợ (và **tắt tô màu thanh trong lúc chọn đáp án luyện tai** để không tạo hiệu ứng dư thừa / rò đáp án).
- Vẽ SVG nhỏ gọn (khung `viewBox="0 0 48 32"`, 5 đường kẻ ngang mờ biểu diễn thang 5 bậc Triệu Nguyên Nhậm `1..5`):
  - `'55'` (Thanh 1): đường ngang cao `M 6 6 L 42 6`.
  - `'35'` (Thanh 2): đường đi lên đều `M 6 18 Q 24 14 42 6`.
  - `'214'` (Thanh 3 đầy đủ): đường võng xuống đáy rồi lên `M 6 22 Q 20 30 42 12`.
  - `'21'` (Nửa thanh 3): đường hạ thấp ngắn, nét đứt ở cuối không hất lên `M 6 22 Q 24 29 40 27`.
  - `'51'` (Thanh 4): đường rơi dứt khoát `M 6 6 L 42 28`.
  - `'dot'` (Thanh nhẹ): chấm tròn nhỏ giữa khung `cx="24" cy="18" r="3.2"`.
- Khi chạm vào từng ô âm tiết trong màn bóc câu:
  - **Chế độ chuẩn (khi có manifest âm tiết `public/audio/zh/syllables/manifest.json`):** phát đúng file MP3 của âm tiết đó (theo `surfacePinyin`, vd chạm `你` trong `你好` phát `ní`, có thẻ giải thích biến điệu).
  - **Chế độ rút gọn chạy ngay (trước khi sinh kho âm tiết rời):** phát audio nguyên từ/câu ở tốc độ `0,75×` với `audio.preservesPitch = true` (và `(audio as any).webkitPreservesPitch = true` cho iOS Safari để **không làm méo cao độ F0 khi làm chậm**!), đồng thời highlight chạy ngang từng ô âm tiết theo ước lượng tỉ lệ thời lượng.

### 2.3 Luyện tai & Ma trận cặp thanh 4×4 trong phiên học thường
- **Đưa luyện tai vào phiên thường (gỡ rào chặn hiện tại ở `duoSessionGenerator.ts:1036`):**
  - Với Stage 1 người mới (`startingLevel <= 2`):
    - Từ **Chủ đề 1 Bài 1–3**: giữ 1 câu `tone-identify` (nhận diện 5 thanh, có hình SVG contour nhỏ bên cạnh tên thanh, ẩn Pinyin trước khi trả lời).
    - Từ **Chủ đề 1 Bài 4 trở đi (và toàn bộ Stage 1–4)**: mở câu `tone-pair` (nghe từ 2 âm tiết thuộc `taught_set`, chọn cặp thanh bề mặt) + câu `tone-minimal-pair` (nghe 1 từ trong cặp tối thiểu khác thanh cùng vần, vd `mǎi` vs `mài`, `shī` vs `shí`, chọn nghĩa/chữ đúng).
  - **Bộ chọn trọng số ma trận 4×4 (`selectWeightedTonePairWord`):**
    - Không chọn ngẫu nhiên đều! Áp bảng trọng số theo bản đồ lỗi người Việt:
      - Nhóm ưu tiên 1 (trọng số `×4,0`): **`2-3`**, **`3-2`** (cặp nhầm số 1 của người học Việt — bảo đảm khi mô phỏng 1.000 phiên trên kho Stage 1–4, cụm `2-3` / `3-2` có mật độ cao nhất!).
      - Nhóm ưu tiên 2 (trọng số `×2,5`): **`3-3`** (biến điệu), **`2-2`**, **`3-1`**, **`3-4`**, **`1-4`**, **`4-1`**.
      - Nhóm còn lại (trọng số `×1,0`): các cặp 4×4 khác và các cặp có thanh nhẹ (`x-5`).
    - Mở rộng `allPairs` trong `duoSessionGenerator.ts:1042` đủ toàn bộ **20 cặp** (16 cặp `1..4 × 1..4` + 4 cặp `1..4 × 5`), ưu tiên sinh đáp án nhiễu gần nhất với thanh đích (vd đích `2-3` thì nhiễu ưu tiên `3-2`, `3-3`, `2-2` kèm `diagTag: 'tone-only'`, `diagDetail: '2-3->3-2'`).
  - **Cổng lọc audio mẫu (`YL-046`):** mọi từ được bốc vào `tone-identify`, `tone-pair`, `tone-minimal-pair` phải **không nằm trong danh sách loại trừ `zh-tone3-denylist`** (do Khối C xuất từ đo F0 `YL-046`, đặc biệt chặn bản cũ của `好` cho tới khi sinh lại đạt).
  - **HVPT nhiều giọng:** ưu tiên xoay vòng các vai giọng hiện có (`teacher-*`, `female-*`, `male-*`) ở các từ/câu có nhiều hơn 1 bản thu; lưu sẵn trường `speakerId?: string` trong `ToneExerciseMeta` để tự động tận dụng ngay khi kho âm thanh bổ sung giọng nam/nữ ở tuyến âm thanh.
- **Điểm gắn UI của Màn bóc câu (`SentenceToneBreakdown`):**
  - Gắn nút `"🔍 Bóc thanh câu này"` ngay trong thẻ giải thích sau khi trả lời các câu có `sentenceHanzi` ở `DuoLessonScreen.ts`, trong `StoriesScreen.ts`, `RadioScreen.ts` (khi đã mở transcript ở bước 3), và thành tab thứ 5 (`Bóc câu`) trong `PinyinLabScreen.ts`.
  - Bổ sung **Quy tắc 4 — Nửa thanh 3 (21)** vào `SANDHI_RULES` trong `PinyinLabScreen.ts:66` và `detectToneSandhiTip` trong `duoSessionGenerator.ts:319`.

---

## 3. Đặc tả Giai đoạn 2 (`YL-143`) — So contour F0 người học chồng lên contour mẫu

> **ĐIỀU KIỆN TIÊN QUYẾT CỨNG:** **CHỈ TRIỂN KHAI VÀ BẬT GĐ2 SAU KHI `YL-012` (sửa mic iOS bằng AudioWorklet + kiểm lặng sớm + `interrupted` + level meter) ĐẠT NGHIỆM THU TRÊN IPHONE THẬT** (ma trận iOS 16 & iOS 17/18 × Safari tab & PWA standalone) và đã áp chính sách vòng đời bản thu `D-13` (`YL-135`).

### 3.1 Lõi F0 dùng chung (`src/services/toneF0Core.ts`)
Trích & nâng cấp từ `scripts/audio-qa-gate.mjs:464-543` thành module TypeScript thuần (zero Node deps, chạy tốt trên Main Thread hoặc Web Worker cho đoạn thu ≤ 6 giây, mất < 25ms trên iPhone):

```ts
export interface F0Frame {
  timeSec: number;
  f0Hz: number;
  rms: number;
  voiced: boolean;
  /** Cao độ chuẩn hoá theo semitone tương đối so với speakerMedianHz (chỉ có khi voiced). */
  semitone?: number;
}

export type F0MeasurabilityStatus =
  | 'ok'
  | 'too-quiet'
  | 'too-noisy'
  | 'too-short'
  | 'octave-unstable'
  | 'unvoiced-loss';

export interface NormalizedF0Contour {
  status: F0MeasurabilityStatus;
  speakerMedianHz: number | null;
  voicedRatio: number;
  durationSec: number;
  /** Dãy điểm đã chuẩn hoá [0..1 theo trục thời gian của đoạn có tiếng, semitone ∈ [-7, +7]]. */
  points: Array<{ tNorm: number; st: number | null }>;
  /** Lý do bằng tiếng Việt thân thiện khi status !== 'ok'. */
  unmeasurableReasonVi?: string;
}
```

**Thuật toán chống vẽ sai & chuẩn hoá đa giọng nói:**
1. **Tiền xử lý PCM (`Float32Array`, `sampleRate` thực của `AudioContext` — thường 44.100 hoặc 48.000 Hz trên iOS):**
   - Downsample nhẹ về `16.000 Hz` (lọc trung bình 3 mẫu / boxcar chống aliasing đơn giản) để giảm 6–8× chi phí YIN và tránh nóng máy/jetsam trên iOS Safari (`YL-106`, `YL-109`).
   - Cắt khoảng lặng đầu/cuối (VAD theo ngưỡng RMS động `max(0.012, 0.12 * peakRms)` + đệm 40ms).
2. **Trích F0 YIN:** cửa sổ `32ms`, bước nhảy `10ms`, dải tần `75–500 Hz` (phủ đủ giọng nam trầm ~85 Hz, nữ ~220 Hz, trẻ em 4–11 tuổi ~260–420 Hz), ngưỡng CMNDF `0.18` (giới hạn chặt hơn `0.15` cho tín hiệu sạch), nội suy parabol.
3. **Chống nhảy octave & nhiễu (bắt buộc):**
   - Áp bộ lọc trung vị 5 frame (median filter) trên chuỗi frame voiced liên tiếp để loại các điểm gai 1–2 frame (creaky voice ở đáy thanh 3 hay gây rớt 1/2 tần số).
   - Đếm tỉ lệ bước nhảy bất thường (`|12 * log2(f[i] / f[i-1])| > 10` semitone giữa 2 frame cách nhau 10ms).
4. **Cổng trạng thái `"Không đo được"` (`status !== 'ok'`) — CẤM VẼ CONTOUR SAI KHẲNG ĐỊNH:**
   - `peakRms < 0.015` → `'too-quiet'` (*"Chưa nghe rõ giọng của bạn — hãy đưa máy gần hơn một chút và đọc to rõ."*).
   - Thời lượng đoạn có tiếng `< 0.12 * syllableCount` giây → `'too-short'`.
   - `voicedRatio < 0.35` (trên đoạn đã cắt lặng) hoặc `< 6` frame voiced/âm tiết → `'unvoiced-loss'` (*"Tín hiệu giọng bị ngắt quãng nên chưa vẽ được đường cao độ — hãy thử đọc lại chậm hơn."*).
   - Tỉ lệ bước nhảy octave `> 0.20` → `'octave-unstable'` (*"Nền có tạp âm hoặc âm bị vỡ nên chưa đo chính xác được — thử lại ở nơi yên tĩnh hơn."*).
   - Kiểm tra SNR đơn giản (`medianActiveRms / noiseFloorRms < 2.2`) → `'too-noisy'`.
5. **Chuẩn hoá semitone tương đối:**
   - Tính `speakerMedianHz = median(allVoicedHz)`.
   - Chuyển đổi mọi điểm voiced: $\text{st}(t) = \text{clamp}\left(12 \cdot \log_2\left(\frac{f_0(t)}{\text{speakerMedianHz}}\right),\ -7,\ +7\right)$.
   - Giữ nguyên khoảng `null` ở các đoạn phụ âm vô thanh (không nối đường thẳng giả qua phụ âm bật hơi `p/t/k/q/ch`).

### 3.2 Trích contour mẫu offline 1 lần (0 tải giải mã nặng trên máy học viên)
- **Script build-time (Tab C/K):** `scripts/extract-zh-f0-contours.mjs`
  - Chạy offline 1 lần trên tập từ đơn + từ 2 âm tiết + câu ngắn ≤ 6 âm tiết của Stage 1–4 (`public/audio/*.mp3`), giải mã PCM bằng `ffmpeg` (hoặc Node MP3 decoder), chạy đúng `extractF0Track` của `toneF0Core`, lưu kết quả vào 4 tệp tĩnh gọn nhẹ theo stage:
    - `public/audio/zh/f0-contours-s1.json` … `f0-contours-s4.json` (tải lười theo stage qua `contentLoader`, mỗi file chỉ ~20–40 KB gzip).
  - Schema mỗi mục trong manifest contour mẫu:
    ```json
    {
      "audio/teacher-d5c62bd13b3e.mp3": {
        "durSec": 0.84,
        "medianHz": 218.4,
        "bounds": [[0.08, 0.38], [0.42, 0.78]],
        "st": [0.2, 0.6, 1.1, 1.7, 2.3, null, -0.4, -1.5, -2.6, -1.9, -0.5, 0.8]
      }
    }
    ```
  - Dự phòng nếu 1 file mới chưa kịp có trong manifest JSON: client có thể tự decode 1 lần bằng `AudioContext.decodeAudioData` (và cache trong RAM phiên), không chặn tính năng.

### 3.3 Giao diện chồng contour & quy tắc vòng đời giọng nói (`D-13`)
- **Component `src/components/ToneContourOverlay.ts`:**
  - Biểu đồ SVG 2 lớp trên cùng trục dọc `[-6, +6] semitone` và trục ngang chia cột theo từng ô âm tiết (`bounds`):
    - **Đường mẫu:** nét dày mờ màu trung tính/xanh ngọc (`stroke-width: 4`, opacity `0.45`).
    - **Đường giọng người học:** nét đậm màu tương phản (`stroke-width: 3`), ngắt quãng trung thực ở đoạn vô thanh.
    - Nếu `learnerContour.status !== 'ok'`: **không vẽ đường người học**, hiển thị hộp trạng thái **"Chưa đo được đường cao độ"** kèm `unmeasurableReasonVi` + nút `"Thử thu lại"` và nút nghe mẫu.
  - **Tương tác chạm từng âm tiết:** chạm vào ô âm tiết `i` → phát đoạn mẫu `[bounds[i][0], bounds[i][1]]` → nghỉ `250ms` → phát đoạn giọng người học tương ứng cắt trực tiếp từ `AudioBuffer` trong RAM (`source.start(0, offset, dur)`).
  - **Nhãn phản hồi GĐ2 (chỉ ở mức "gợi ý nhìn"):**
    - Không hiện điểm % (cấm `scorePct`), không phán Đúng/Sai khẳng định.
    - Chỉ sinh tối đa 1 gợi ý quan sát định hướng theo hình dáng (vd *"Hãy nhìn ô số 2: đường mẫu hạ thấp rồi lên, còn đường của bạn đang khá phẳng — bấm vào ô để nghe nối tiếp nhé."*).
- **Kỷ luật vòng đời bản thu (`D-13` / `YL-135` / `DT2-001`):**
  - Mở rộng `ShadowRecorder` trong `src/services/recorder.ts` thêm `stopWithPcm(): Promise<{ url: string; pcm: Float32Array; sampleRate: number } | null>`.
  - `ToneContourOverlay` giữ `pcm` và `url` **duy nhất trong closure của câu hiện tại**. Ngay khi chuyển câu, thu lại, hoặc unmount màn hình: gọi `revokeRecordedAudio(url)` và gán `pcm = null` để GC giải phóng ngay.
  - **Tuyệt đối không gửi PCM/WAV/Blob sang bất kỳ endpoint mạng nào**, kể cả với hồ sơ người lớn; không gọi Web Speech API (`SpeechRecognition`) trong màn thanh điệu (tôn trọng 100% `isVoiceCloudAllowedForSettings` cho hồ sơ trẻ em `4–6`, `7–11`, `12+`).

---

## 4. Đặc tả Giai đoạn 3 (`YL-144`) — Chấm tự động thanh theo từng âm tiết từ F0

### 4.1 CỔNG ĐIỀU KIỆN CỨNG MỞ GĐ3 (`D-08` — BẮT BUỘC TRƯỚC KHI BẬT PRODUCTION)

> **LUẬT CỨNG KHÔNG NGOẠI LỆ:** Mã `YL-144` phải đặt sau feature flag **`ENABLE_AUTO_F0_TONE_GRADING = false`** trong `src/config/featureFlags.ts`. **TUYỆT ĐỐI KHÔNG BẬT `true`** và **KHÔNG ĐÓNG `YL-144`** cho tới khi hoàn tất đủ 4 điều kiện cổng dưới đây và có báo cáo nghiệm thu độc lập của Gaia:

1. **Tập dữ liệu hiệu chuẩn người Việt thật (`D-08`):**
   - Quy mô tối thiểu: **≥ 300 bản thu** (mục tiêu khuyến nghị 500 bản thu), thu từ **≥ 20 người học tiếng Trung người Việt** (đa dạng giới tính nam/nữ, giọng Bắc/Trung/Nam, gồm ít nhất 20% từ trình độ mới bắt đầu để có mẫu lỗi thật; nếu mở cho trẻ em cần thêm lát cắt giọng trẻ em có đồng ý phụ huynh).
   - Phạm vi phủ mẫu: đủ cả 4 thanh đơn, thanh nhẹ, **toàn bộ 16 cặp 4×4** (mật độ cao ở `2-3`, `3-2`, `3-3`), và đủ **4 quy tắc biến điệu** (`3+3`, `不`, `一`, nửa thanh 3 `21`).
   - **Gán nhãn vàng (Ground Truth):** mỗi âm tiết trong mỗi bản thu được **≥ 2 giám khảo thành thạo tiếng Trung chấm tay độc lập** (không nhìn kết quả máy) theo 6 nhãn: `{1, 2, 3, 4, 5, unclear}`. Độ đồng thuận liên giám khảo bắt buộc đạt **Cohen's $\kappa \ge 0.80$**; các âm tiết 2 giám khảo bất đồng đưa giám khảo thứ 3 phân xử hoặc loại khỏi tập chuẩn rõ ràng.
2. **Phân tách tập nghiêm ngặt (Speaker-Disjoint Split):**
   - **60% người nói → Tập tinh chỉnh ngưỡng (Tuning Set):** dùng để hiệu chuẩn các ngưỡng semitone của bộ phân loại rule-based.
   - **40% người nói còn lại → Tập kiểm định giữ riêng (Holdout Test Set):** đóng băng hoàn toàn, không dùng để chỉnh ngưỡng, chỉ chạy nghiệm thu cuối bởi Gaia.
3. **Ngưỡng đạt định lượng bắt buộc trên Holdout Test Set:**
   - **Độ chính xác từng âm tiết** (trên nhóm máy đưa ra kết luận `verdict !== 'uncertain'`): **$\ge 85\%$**.
   - **Tỉ lệ "chấm sai khẳng định"** (máy kết luận `pass` khi giám khảo chấm sai thanh, HOẶC máy kết luận `mismatch` chỉ sai thanh đích khi giám khảo chấm đúng, mà không rơi về `'uncertain'`): **$\le 8\%$**.
   - **Tỉ lệ `'uncertain'`** trên các bản thu đạt chuẩn chất lượng mic (`status === 'ok'`): **$\le 20\%$** (tránh gian lận ngưỡng bằng cách trả `'uncertain'` 80% ca).
   - **Độ chính xác riêng nhóm cặp nhầm `2-3` / `3-2` và nửa thanh 3 (`21`):** **$\ge 80\%$**.
4. **Ràng buộc cấm ASR tuyệt đối:**
   - Test tự động tĩnh (import graph / AST check) xác nhận module chấm thanh GĐ3 **không import và không nhận dữ liệu** từ `speechScore.ts`, `pronunciationCoach.ts`, hoặc `SpeechRecognition`.

### 4.2 Kiến trúc bộ phân loại rule-based theo từng âm tiết (`src/services/toneF0Grader.ts`)

```ts
export type SyllableToneVerdict = 'pass' | 'mismatch' | 'uncertain';

export interface SyllableF0Features {
  meanSt: number;
  minSt: number;
  maxSt: number;
  startSt: number;
  endSt: number;
  totalDeltaSt: number;   // độ dốc tuyến tính từ đầu tới cuối âm tiết (semitone)
  dipDepthSt: number;     // độ sâu võng: min(startSt - minSt, endSt - minSt)
  minPosRatio: number;    // vị trí đáy ∈ [0..1]
  durationRatio: number;  // tỉ lệ thời lượng so với trung bình các âm tiết trong câu
  energyRatio: number;    // tỉ lệ RMS so với trung bình các âm tiết trong câu
  voicedFrames: number;
}

export interface SyllableToneGrade {
  slotIndex: number;
  hanzi: string;
  expectedSurfaceTone: ToneDigit;
  allowHalfThird: boolean;
  predictedTone: ToneDigit | null;
  verdict: SyllableToneVerdict;
  confidence: number; // 0..1
  features: SyllableF0Features | null;
  /** Câu phản hồi tiếng Việt không thuật ngữ (trống hoặc mời thử lại khi uncertain). */
  feedbackVi: string;
  /** Mã lỗi 4 tầng đẩy sang Bot GĐ3 (YL-147), chỉ phát khi verdict === 'mismatch'. */
  diagCode?: string; // vd: 'zh.speak.tone.3->2' hoặc 'zh.speak.sandhi.3+3'
}

export interface UtteranceToneGradeReport {
  measurability: F0MeasurabilityStatus;
  syllables: SyllableToneGrade[];
  /** Chỉ trả về khi feature flag bật và measurability === 'ok'. */
  graded: boolean;
}
```

**Cơ chế phân đoạn âm tiết & luật phân loại (khởi điểm trước hiệu chuẩn `D-08`):**
1. **Phân đoạn âm tiết cho từ 1–4 âm tiết:**
   - GĐ3 giai đoạn đầu khoá chặt phạm vi ở **từ đơn (1 âm tiết), từ ghép (2 âm tiết), và cụm ngắn (3–4 âm tiết)** — chưa chấm câu tự do 15 chữ để giữ độ tin cậy phân đoạn cao!
   - Căn chỉnh ranh giới âm tiết bằng **DTW nhẹ theo đường bao năng lượng (RMS envelope)** đối chiếu giữa bản thu người học và `bounds` của file mẫu (độ phức tạp $O(N \cdot M)$ với $N, M \le 120$ frame 10ms → < 5ms trong JS).
   - Nếu đường căn chỉnh DTW lệch độ dài > 2,2× hoặc không tìm được vùng năng lượng rõ ứng với âm tiết $i$ → gắn ngay âm tiết đó `verdict: 'uncertain'`.
2. **Luật phân loại đặc trưng F0 (ngưỡng ban đầu sẽ được hiệu chuẩn từ Tuning Set `D-08`):**
   - **Thanh nhẹ (`5`):** khi `expectedSurfaceTone === 5`, chấp nhận `pass` nếu `durationRatio <= 0.65` và `energyRatio <= 0.75` (tránh gán oan thành thanh 1/4).
   - **Thanh 3 (`3`):**
     - Nếu `allowHalfThird === true` (vị trí nửa thanh 3): chấp nhận **cả võng đầy đủ (`dipDepthSt >= 1.0 && minSt <= -0.8`) LẪN thấp phẳng/hạ nhẹ (`meanSt <= -1.2 && minSt <= -1.8 && totalDeltaSt <= +1.0`)**.
     - Nếu thanh 3 cuối cụm/đơn lẻ: yêu cầu đáy thấp rõ (`minSt <= -1.2` và không tăng đơn điệu như thanh 2 `totalDeltaSt < 1.5`).
   - **Thanh 1 (`1`):** cao & phẳng (`|totalDeltaSt| <= 1.4`, `meanSt >= +0.4`, `dipDepthSt < 0.9`).
   - **Thanh 2 (`2`):** đi lên rõ (`totalDeltaSt >= +1.8`, không có đáy sâu kéo dài như thanh 3).
   - **Thanh 4 (`4`):** đi xuống dứt khoát (`totalDeltaSt <= -2.0`).
   - **Vùng biên (borderline margin) → BẮT BUỘC trả `verdict: 'uncertain'`:** bất kỳ âm tiết nào có `voicedFrames < 6`, hoặc chỉ số nằm trong dải biên hẹp (vd `1.4 < totalDeltaSt < 1.8`, `0.7 <= dipDepthSt < 1.0`, `-0.3 <= meanSt < 0.4`) → **không được đoán liều**, trả `'uncertain'` với phản hồi *"Âm tiết X: máy chưa chắc chắn lắm, bạn bấm nghe lại mẫu và thử đọc chậm thêm một chút nhé."*
3. **Phản hồi cụ thể & nối vòng ôn tập (`YL-147`):**
   - Khi `verdict === 'mismatch'`, sinh câu phản hồi theo mẫu cố định (không AI viết tự do):
     - Ví dụ `expected = 3, predicted = 2`: *"Âm tiết 2 (好): bạn đọc đi lên thành Thanh 2, ở đây cần đọc Thanh 3 hạ giọng xuống thấp."*
     - Ví dụ lỗi biến điệu `sandhiRule === 'tone3-pair'`: *"Âm tiết 1 (你): đứng trước Thanh 3 nên đọc biến điệu thành Thanh 2 (ní), thay vì giữ Thanh 3."*
   - Phát sự kiện sang `attemptLog` của Bot GĐ3 (`YL-147`) với `diagCode = zh.speak.tone.${expected}->${predicted}` (kèm `features` số hoá, **tuyệt đối không đính kèm file audio**), đồng thời tăng trọng số cặp thanh tương ứng trong bộ sinh bài luyện tai GĐ1 (`YL-142`) ở buổi sau!

---

## 5. Phân chia bước thi công theo Tab chủ

| Giai đoạn / Mã | Bước thi công | Tab chủ | File dự kiến tác động |
|---|---|---|---|
| **GĐ1 (`YL-142`)** | 1. Hợp nhất `computeZhSurfaceTonePlan` (đủ 4 quy tắc gồm nửa thanh 3 + ngoại lệ đếm số `一`) & `alignSentenceSyllables` (xử lý 4 mẫu ngoại lệ). | **A** | `src/services/translationGrader.ts`, `src/services/toneBreakdown.ts` *(mới)* |
| **GĐ1 (`YL-142`)** | 2. Nâng cấp `duoSessionGenerator.ts`: mở `tone-pair` + `tone-minimal-pair` từ Stage 1 bài 4+ với bộ chọn trọng số ma trận 4×4 (cặp `2-3`/`3-2` cao nhất), đủ 20 cặp, lọc theo denylist `YL-046`. | **A** | `src/services/duoSessionGenerator.ts` |
| **GĐ1 (`YL-142`)** | 3. Xây `ToneContourSvg.ts` (SVG 5 bậc Triệu Nguyên Nhậm) + `SentenceToneBreakdown.ts` (nghe chậm giữ pitch `preservesPitch = true`, bật/tắt lớp đọc thật); gắn vào `DuoLessonScreen`, `PinyinLabScreen` (thêm quy tắc 4 nửa thanh 3), `StoriesScreen`, `RadioScreen`. | **B** | `src/components/ToneContourSvg.ts` *(mới)*, `src/components/SentenceToneBreakdown.ts` *(mới)*, `src/screens/DuoLessonScreen.ts`, `src/screens/PinyinLabScreen.ts`, `src/screens/StoriesScreen.ts`, `src/screens/RadioScreen.ts` |
| **GĐ1 (`YL-142`)** | 4. Xuất danh sách lọc mẫu thanh 3 (`YL-046`) + *(tùy chọn bước sau)* sinh kho âm tiết rời `public/audio/zh/syllables/` qua Edge TTS + cổng 5 lớp. | **C** | `docs/audit/zh-tone3-f0-catalog.json`, `scripts/generate-lang-audio.mjs` |
| **GĐ2 (`YL-143`)** | 5. Tách lõi F0 YIN thuần TS sang `src/services/toneF0Core.ts` (kèm downsample 16kHz, median filter chống nhảy octave, trạng thái `unmeasurable`). | **A** | `src/services/toneF0Core.ts` *(mới)* |
| **GĐ2 (`YL-143`)** | 6. Viết script trích contour mẫu offline 1 lần cho Stage 1–4 (`public/audio/zh/f0-contours-s{1..4}.json`) + cổng CI kiểm toàn vẹn manifest contour. | **C** *(phối hợp **K**)* | `scripts/extract-zh-f0-contours.mjs` *(mới)*, `public/audio/zh/f0-contours-s*.json` |
| **GĐ2 (`YL-143`)** | 7. Mở rộng `recorder.ts` (`stopWithPcm`, sau khi `YL-012` đóng) + xây `ToneContourOverlay.ts` (vẽ chồng mẫu/người học theo semitone, chạm từng âm tiết nghe nối tiếp, trạng thái "không đo được", huỷ PCM khỏi RAM ngay khi chuyển câu theo `D-13`). | **B** | `src/services/recorder.ts`, `src/components/ToneContourOverlay.ts` *(mới)*, `src/screens/DuoLessonScreen.ts`, `src/screens/PinyinLabScreen.ts` |
| **GĐ3 (`YL-144`)** | 8. Dựng `toneF0Grader.ts` (DTW ranh giới âm tiết + rule-based classifier + trạng thái `'uncertain'` + feature flag `ENABLE_AUTO_F0_TONE_GRADING = false`), chạy benchmark tự động trên tập hiệu chuẩn `D-08`; **chỉ bật cờ sau khi Gaia xác nhận vượt đủ 4 ngưỡng Holdout**. | **A** *(cổng kiểm **K**)* | `src/config/featureFlags.ts` *(mới)*, `src/services/toneF0Grader.ts` *(mới)*, `scripts/benchmark-tone-f0-calibration.mjs` *(mới)* |

---

## 6. Tiêu chí nghiệm thu đo được

### 6.1 GĐ1 (`YL-142`)
- **Test bóc câu 100% Stage 1 & toàn kho:** chạy `alignSentenceSyllables` trên toàn bộ **505 câu ví dụ Stage 1** và **1.585 câu toàn kho** (`content/stage-{1..4}/words.json`) → **100% câu bóc được thành `slots` không lỗi**, 0 ngoại lệ chưa xử lý (các ca Latin/儿 hoá/ngoặc kép đều ánh xạ chuẩn).
- **Test biến điệu bề mặt (4 quy tắc):** bộ ca chuẩn đạt 100%: `你好 → [2,3]`, `我很好 → [2,2,3]`, `不是 → [2,4]`, `一共 → [2,4]`, `一家 → [4,1]`, `一、二、三 → [1,4,1]`, `第一 → [4,1]`, `老师 → [3(half-21), 1]`, `妈妈 → [1,5]`.
- **Test phân bố 1.000 phiên mô phỏng:** chạy bộ sinh phiên 1.000 lần với seed khác nhau → cụm cặp thanh **`2-3` / `3-2` chiếm mật độ cao nhất** trong bảng 4×4; 0 từ nằm trong denylist `YL-046` được chọn làm mẫu dạy thanh.
- **Test chống dư thừa tín hiệu:** trong DOM câu hỏi luyện tai trước khi người học trả lời, không rò Pinyin có dấu thanh và không tô màu theo thanh lên chữ Hán đích; sau khi trả lời, màn bóc câu hiển thị SVG pitch contour.

### 6.2 GĐ2 (`YL-143`)
- **Test đơn vị `toneF0Core.ts`:** trên sóng tổng hợp sin sweep 4 thanh ở 3 dải giọng (nam 110 Hz, nữ 220 Hz, trẻ em 320 Hz) → sau chuẩn hoá semitone, độ lệch giữa 3 giọng trên cùng thanh < 0,3 semitone; sóng nhiễu trắng, sóng câm, và sóng nhảy octave giả lập 100% rơi về `status !== 'ok'` (0 ca vẽ contour khẳng định).
- **Test vòng đời bộ nhớ (`D-13`):** kiểm spy `URL.revokeObjectURL` được gọi ngay khi chuyển câu/unmount; kiểm mock `fetch`/XHR xác nhận **0 request mạng chứa audio/PCM**.
- **Nghiệm thu máy thật (bắt buộc):** trên iPhone thật (iOS 16 & iOS 17/18 × Safari tab & Home Screen standalone, sau khi `YL-012` đóng): thu giọng đọc đúng thanh thấy đường chồng khớp contour mẫu; cố tình đọc sai thanh thấy lệch rõ bằng mắt; thu trong phòng ồn/im lặng thấy thông báo "không đo được" thay vì đường vẽ bừa.

### 6.3 GĐ3 (`YL-144`)
- **Test cổng điều kiện cứng `D-08`:** mặc định `ENABLE_AUTO_F0_TONE_GRADING === false` trên production cho tới khi có file báo cáo hiệu chuẩn Holdout ký bởi Gaia đạt đồng thời:
  - Độ chính xác âm tiết (có kết luận) **≥ 85%**.
  - Tỉ lệ chấm sai khẳng định **≤ 8%**.
  - Tỉ lệ `'uncertain'` trên bản thu đạt chuẩn **≤ 20%**.
  - Độ chính xác nhóm `2-3`/`3-2` & nửa thanh 3 **≥ 80%**.
- **Test tĩnh cấm ASR:** CI kiểm chứng `toneF0Grader.ts` và `toneF0Core.ts` có **0 tham chiếu** tới `speechScore`, `pronunciationCoach`, `SpeechRecognition`, `webkitSpeechRecognition`; mọi `SyllableToneGrade` trả về đều truy vết được về `features: SyllableF0Features`.

---

## 7. Bảng mã phụ thuộc

| Mã đích | Phụ thuộc cứng | Trạng thái hiện tại của mã phụ thuộc | Ghi chú ảnh hưởng |
|---|---|---|---|
| `YL-142` (GĐ1) | `YL-007`, `YL-009` | `A \| ĐANG LÀM` | Đang chuẩn hoá thanh bề mặt & thanh nhẹ trong `translationGrader.ts`/`duoSessionGenerator.ts` — GĐ1 kế thừa trực tiếp. |
| `YL-142` (GĐ1) | `YL-028`, `DT2-024..027` | `YL-028` CHƯA LÀM · `DT2-024..027` `C \| CHƯA LÀM` | Sửa 12 ca pinyin sai & quy ước biến điệu 一/不 trong dữ liệu gốc để màn bóc câu không dạy sai. |
| `YL-142` (GĐ1) | `YL-046` | `CHƯA LÀM` *(N đã đặc tả)* | Lọc denylist từ đơn thanh 3 không đạt & sinh lại `好` để không dùng mẫu hỏng trong luyện tai. |
| `YL-143` (GĐ2) | **`YL-012`** *(cứng)* | `CHƯA LÀM` | Sửa mic iOS (AudioWorklet + kiểm lặng sớm + `interrupted` + level meter) & nghiệm thu iPhone thật — điều kiện mở GĐ2 duy nhất về kỹ thuật. |
| `YL-143` (GĐ2) | **`YL-135` (`D-13`)** & `DT2-001` | `DT2-001` `B \| CHỜ NGHIỆM THU` · `YL-135` CHƯA LÀM | Chính sách vòng đời giọng nói & bảo vệ giọng trẻ em (`isVoiceCloudAllowedForSettings`) phải chốt trước khi mở rộng thu âm. |
| `YL-144` (GĐ3) | **`YL-143`** & **`D-08`** *(cứng)* | Chưa có tập hiệu chuẩn người Việt chấm tay | Không có tập hiệu chuẩn ≥ 300 bản thu chấm tay (κ ≥ 0,80) thì GĐ3 giữ cờ tắt vĩnh viễn. |
| `YL-144` (GĐ3) | `YL-013` | `CHƯA LÀM` | Gỡ điểm % phát âm giả & bỏ suy luận thanh từ ASR trong `speechScore.ts` để UI nhất quán một nguồn sự thật F0 duy nhất. |
| `YL-144` (GĐ3) → đầu ra | `YL-147` (Bot GĐ3) | `CHƯA LÀM` | `SyllableToneGrade.diagCode` nối thẳng vào `attemptLog` của Bot GĐ3 (xem `SPEC-BOT-LOI.md`). |
