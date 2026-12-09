# ĐẶC TẢ KỸ THUẬT — NHÓM 4: BÀI TẬP MỚI, VÒNG NGHE, FSRS OPTIMIZER & BẢN SAO TIẾN ĐỘ (`YL-153` / `YL-154` / `YL-155` / `YL-156`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`78551684`) · **Cập nhật đồng bộ Lượt N-3:** 09/12/2026 (tại commit `1f73ed04`).
- **Tóm tắt thay đổi so với bản gốc (Lượt N-3):**
  1. **`YL-153` ĐÃ THI CÔNG XONG (`CHỜ NGHIỆM THU`):** `05c67759` (engine `freeProductionGrader.ts` + `recordFreeProductionPass`) + `dafd69c1`/`606ad899` (`FreeProductionCard.ts` + cổng `GrammarSpotlight` trên `DuoLessonScreen`/`LangLessonScreen`).
  2. **`YL-154(a)` ĐÃ THI CÔNG XONG (`CHỜ NGHIỆM THU`):** `dafd69c1` (`ListeningCycle4Step.ts`) + `7c85db91` (28/28 bài `dictation` `YL-035` + chế độ `tiles` trẻ em) + `7d95413c` (`extensiveListeningCoverage.ts` ≥ 95% trên cả 4 màn `Stories`/`Radio` ZH/EN/JA). **Phần chưa thi công của `YL-154` hiện thu gọn còn 3 mục `(b)` Retention Check 14 ngày, `(c)` Shadowing Waveform (chờ `YL-012`), và `(d)` 2 drill EN/JA.**
  3. **Phụ thuộc nền đã hoàn tất:** **`YL-050` đã `ĐÃ ĐÓNG`** (mở đường trực tiếp cho `YL-155`); **`YL-135` (`b439cf47`/`a21a2dcc`) đã có sẵn `VOICE_RECORDING_POLICY` + `purgeAllRecordedBuffers`** cho `YL-154(c)`.
  4. **Tránh làm lặp ở `YL-156`:** `YL-078` (`ceadee60`) đã thêm sẵn cờ `yubao-pending-cloud-sync-v1` + listener `online` trong `authService.ts`, và `YL-039` (`56335320`) đã thêm thẻ nhắc Safari ITP trên `AppShell.ts` & chip lưu trữ trên `ProfileScreen.ts`. Do đó `YL-156` chỉ cần bổ sung phần còn lại: `visibilitychange` retry + phủ 100% điểm kết thúc bài gọi tự đồng bộ + test E2E 0 sai lệch FSRS giữa Máy A → xoá sạch → Máy B & 0 đáp án gõ tự do trong `backup_v3`.
- **Phạm vi mã:**
  - `YL-153` — Dạng bài tự tạo câu (*free production*) + chấm bằng bộ grader sẵn có (`translationGrader` + `aiGuardrail`).
  - `YL-154` — Vòng nghe chuẩn 4 bước cho mọi bài nghe + retention check 14 ngày + shadowing overlay waveform + drill đích danh *"Giữ âm cuối"* (EN) & *"Độ dài là nghĩa"* (JA).
  - `YL-155` — Hợp nhất lịch ôn FSRS (phần chờ dữ liệu thật): lưu `fsrsReviewLog` + chạy FSRS optimizer khi đạt ≥ 1.000 lượt review thật *(phụ thuộc `YL-050` của Tab A)*.
  - `YL-156` — Bản sao tiến độ ngoài máy (đồng bộ tài khoản opt-in) chống mất trắng tiến độ trên Safari *(phụ thuộc `DT2-057` ĐÃ ĐÓNG & `D-02`)*.
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`, QĐ2/QĐ5/QĐ8/QĐ9):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 10 QĐ2/QĐ5/QĐ6/QĐ7/QĐ8/QĐ9, Mục 12.1/12.3, Mục 13 Top 10 #1 Safari ITP).
  - `docs/audit/SO-LOI-DOT-1.md` (Mục B4 `YL-153…YL-156`, Mục C `D-02`, `D-05`, `D-13`, `D-14`).
  - **Luật bất biến bắt buộc:**
    1. **Guest mode mặc định (`QĐ2`):** `YL-156` không bao giờ dựng tường đăng nhập trước Bài 1; chỉ gợi ý bật đồng bộ mềm sau khi học viên đã hoàn thành Bài 1 (đặc biệt trên Safari tab).
    2. **Cấm hiển thị điểm % phát âm giả (`QĐ9`, `YL-013`):** Shadowing overlay ở `YL-154(c)` chỉ so sánh trực quan waveform + phát nối tiếp mẫu/giọng mình, không sinh điểm `%` giả; toàn bộ PCM giữ cục bộ trong RAM và huỷ ngay khi rời câu (`D-13`).
    3. **Riêng tư & trẻ em (`D-02`, `DT2-001`, `DT2-012`):** `YL-156` tuyệt đối không đồng bộ chuỗi đáp án gõ nguyên văn lên cloud; công tắc tổng hợp ẩn danh tách riêng và khoá tắt cho trẻ em; nhánh chấm AI ngữ nghĩa tuỳ chọn ở `YL-153` khoá tắt với hồ sơ trẻ em cho tới khi `DT2-012` hoàn tất.
    4. **Không ghi đè tham số FSRS mù quáng (`QĐ5`):** `YL-155` chỉ mở tối ưu tham số khi đủ ≥ 1.000 lượt review thật sạch và có kiểm định holdout chứng minh giảm Log-Loss/RMSE so với tham số mặc định `ts-fsrs`.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Mã | Thành phần sẵn có trong code hiện hành | Khoảng trống thật cần xây |
|---|---|---|
| `YL-153` | **ĐÃ THI CÔNG (`05c67759` + `dafd69c1` + `606ad899`, `CHỜ NGHIỆM THU`):** đã có `freeProductionGrader.ts`, `recordFreeProductionPass`, `FreeProductionCard.ts` + cổng `GrammarSpotlight` trên `DuoLessonScreen`/`LangLessonScreen`. | Chỉ còn lệch nhẹ vị trí ở màn summary (xem `DOI-CHIEU-SPEC.md`). |
| `YL-154` | **ĐÃ XONG PHẦN `(a)` (`dafd69c1` + `7c85db91` + `7d95413c`):** đã có `ListeningCycle4Step.ts`, 28/28 bài `dictation` (`YL-035`) ở `RadioScreen`, và `extensiveListeningCoverage.ts` ≥ 95% trên 4 màn `Stories`/`Radio`. | **Còn 3 phần chưa làm:** `(b)` Retention Check 14 ngày (`unitCompletedAt`), `(c)` Shadowing Waveform (chờ `YL-012`), `(d)` 2 drill L1 `enFinalConsonantDrill.ts` & `jaDurationDrill.ts`. |
| `YL-155` | **`YL-050` ĐÃ ĐÓNG** (`FSRS_RETENTION_CONFIG` 0,90/0,85, `recordMistakeInFsrs`, tiêm due vào phiên học). | Chưa có object store `fsrsReviewLog` trong `db.ts` v2 & `fsrsOptimizer.ts` (khóa tự động khi < 1.000 lượt review sạch). |
| `YL-156` | Hạ tầng CRDT `DT2-053/057/058/059/075/076/077/078` ĐÃ ĐÓNG + **`YL-078` (`ceadee60`) đã có cờ pending offline & listener `online`** + **`YL-039` (`56335320`) đã có thẻ Safari ITP & chip Profile**. | Chỉ còn bổ sung `visibilitychange` retry queue, phủ 100% điểm kết thúc bài gọi sync, và test E2E 0 sai lệch FSRS 2 máy + 0 đáp án gõ tự do trong `backup_v3`. |

---

## 2. Đặc tả `YL-153` — Dạng bài tự tạo câu (*Free Production*) + Grader sẵn có

### 2.1 Kiến trúc chấm 2 tầng (`src/services/freeProductionGrader.ts`)
```ts
export interface FreeProductionPrompt {
  id: string;
  lang: ActiveLanguage;
  targetWord: string;          // vd '虽然' hoặc 'used to' hoặc '〜てみる'
  targetPinyinOrReading?: string;
  grammarId?: string;          // nối với GrammarSpotlight (YL-152)
  grammarMustMatchRe?: string; // regex mẫu cấu trúc tối thiểu, vd '把.{1,12}[完到好掉走来去给在成]'
  forbiddenExampleSentences: string[]; // mọi câu ví dụ của từ đó để chặn sao chép nguyên văn
  minCharsOrWords: number;     // ZH >= 5 chữ Hán; EN >= 5 từ; JA >= 6 ký tự
  promptVi: string;            // vd "Hãy tự đặt 1 câu tiếng Trung có chứa từ '方便' (không chép lại câu mẫu)."
}

export interface FreeProductionGradeResult {
  ok: boolean;
  layerUsed: 'local-rules' | 'local-plus-ai';
  reasons: Array<
    | 'guardrail-blocked'
    | 'too-short'
    | 'missing-target-word'
    | 'missing-grammar-pattern'
    | 'copied-example'
    | 'char-typo'
    | 'grammar-invalid'
  >;
  /** Diff từng chữ/từ sai (tái sử dụng `diffHanziByChar` từ YL-033 cho ZH). */
  charDiff?: HanziCharDiffResult;
  /** Gợi mở sửa 1 câu ngắn không thuật ngữ (theo luật prompt-first YL-005). */
  hintVi: string;
  suggestedCorrection?: string;
}
```
- **Tầng 1 — Kiểm cục bộ bắt buộc (0 đồng, offline 100%, chạy < 2ms):**
  1. **Tường lửa `aiGuardrail.ts`:** kiểm `validateTutorInput(userInput)` trước mọi bước khác (chặn độ dài > 180 ký tự, prompt injection, đường dẫn file).
  2. **Kiểm độ dài tối thiểu:** bỏ dấu câu/khoảng trắng, kiểm đạt `minCharsOrWords` (ZH ≥ 5 chữ Hán, EN ≥ 5 từ, JA ≥ 6 ký tự kana/kanji).
  3. **Kiểm chứa từ đích & mẫu ngữ pháp:**
     - Chuẩn hoá Giản thể (`toSimplifiedHanzi` cho ZH), so khớp chứa `targetWord` (hoặc dạng chia hợp lệ với EN/JA).
     - Nếu gắn `grammarMustMatchRe` (từ `YL-152`, vd câu `把` phải có thành phần sau động từ), kiểm khớp regex mẫu cấu trúc.
  4. **Chống sao chép nguyên văn câu ví dụ (`copied-example`):**
     - So khoảng cách chuẩn hoá `similarity = 1 - levenshtein(normUser, normEx) / max(lenUser, lenEx)` với mọi câu trong `forbiddenExampleSentences`.
     - Nếu `similarity >= 0.85` → **TỪ CHỐI (`ok: false`, `reasons: ['copied-example']`)** với gợi ý *"Câu này gần giống hệt câu mẫu — hãy đổi chủ ngữ hoặc hoàn cảnh thành câu của riêng bạn nhé!"*
  5. **Phản hồi lỗi chính tả/ký tự cục bộ:** với ZH gọi `diffHanziByChar` (`YL-033`) nếu có câu sửa chuẩn; với EN/JA dùng bộ chuẩn hoá mềm của `translationGrader.ts` (`YL-034`).
- **Tầng 2 — Xác nhận ngữ nghĩa bằng AI (tuỳ chọn khi online & được phép):**
  - Chỉ gọi khi Tầng 1 đã vượt qua **VÀ** mạng đang online **VÀ** hồ sơ được phép dùng AI live (`!isChildAgeBand` cho tới khi `DT2-012` đóng).
  - Bắt buộc dùng `responseSchema` cứng trả `{ grammatical: boolean, natural: boolean, wrongSpan: string, hintVi: string, corrected: string }` (giới hạn `hintVi <= 160 ký tự`). Nếu offline hoặc quota hết → hạ cấp êm dùng kết quả Tầng 1 (ghi `layerUsed: 'local-rules'`), không bao giờ chặn kẹt người học!
- **Nối tiêu chí "Mastered 5 lớp" & cổng `YL-152`:**
  - Mở rộng `SrsCardRecord` thêm `freeProductionPassedCount?: number`. Một thẻ từ đạt trạng thái `mastered` 5 lớp khi `freeProductionPassedCount >= 1 && card.stability >= 7`.
  - Bài học có `grammarSpotlight` yêu cầu đạt `>= 1` câu `free-production` (dùng `productionPromptVi` của `YL-152`) mới hoàn thành nút `Hoàn thành ngữ pháp`.

---

## 3. Đặc tả `YL-154` — 4 Hạng Mục Con Tách Thi Công Độc Lập

### 3.1 Hạng mục (a) — Vòng nghe chuẩn 4 bước + Extensive Listening ≥ 95%
- **Component dùng chung `src/components/ListeningCycle4Step.ts`** (dùng cho `DuoLessonScreen`, `LangLessonScreen`, `RadioScreen`, `LangRadioScreen`, và kích hoạt luôn **28 bài `dictation` của `YL-035`**):
  1. **Bước 1 — Nghe mù (`blind`):** phát MP3 (ưu tiên `audio` 1,0×, cho phép nút `0,75×` `audioSlow`), **0 ký tự transcript/pinyin/hanzi đích tồn tại trong DOM**.
  2. **Bước 2 — Dictation / Chép chính tả (`dictation`):** ô nhập văn bản (hoặc chọn cụm từ theo band tuổi 4–11 ở `DT2-002`) — người học chép lại câu vừa nghe; với band người lớn/12+ mặc định gõ trực tiếp (kích hoạt `YL-035`).
  3. **Bước 3 — Mở transcript muộn + Diff (`diff`):** chỉ render transcript sau khi người học đã nộp Bước 2; chạy `diffHanziByChar` (ZH) hoặc word-level LCS diff (EN/JA) tô rõ 3 trạng thái: **đúng (xanh)** · **nghe nhầm (đỏ + gạch dưới chữ đúng)** · **bỏ sót (vàng)**.
  4. **Bước 4 — Nghe lại 1,0× (`replay`):** bắt buộc nghe lại ít nhất 1 lượt tốc độ chuẩn `1,0×` trong khi đối chiếu vào các vị trí vừa tô màu ở Bước 3 rồi mới mở nút `Tiếp tục`.
- **Extensive Listening lọc theo độ phủ từ ≥ 95%:**
  - Trên thư viện `StoriesScreen` / `RadioScreen` / `LangStoriesScreen` / `LangRadioScreen`, tính `knownCoveragePct` của mỗi bài đọc/tập nghe bằng `checkOutOfLevelSentence` đối chiếu với `taught_set` hiện tại của người học.
  - Gắn huy hiệu **"Phù hợp nghe mở rộng (≥ 95% từ đã học)"** và đẩy lên đầu danh sách gợi ý; bài < 85% từ đã học gắn nhãn *"Nên học thêm từ ở Chủ đề X trước"*.

### 3.2 Hạng mục (b) — Retention Check 14 ngày (Kiểm tra trì hoãn — nối `YL-102`)
- **Dữ liệu (`ProgressRecord` / `LangProgress`):** thêm bản đồ `unitCompletedAt?: Record<string, string>` (key dạng `zh:co-ban:t1`, `en:u1`, `ja:u1`; value là `getTrustedIsoDate()` lần hoàn tất đầu tiên) và `retentionCheckDone?: Record<string, { checkedAt: string; correct: number; total: number }>`.
- **Lịch kích hoạt:** khi khởi tạo phiên học hoặc mở Lộ trình, kiểm mọi unit có `now - unitCompletedAt >= 14 ngày` (theo `trustedClock`) chưa có `retentionCheckDone`:
  - Tiêm **5–8 câu kiểm tra trì hoãn** (không báo trước, không bật gợi ý trước khi trả lời, ưu tiên câu nghe + sản xuất từ chính unit đó).
  - Nếu làm sai → ghi ngay `Rating.Again` lên thẻ FSRS tương ứng (`recordMistakeInFsrs`).
  - Tính chỉ số riêng **`delayedRetentionPct = sum(correct) / sum(total)`** hiển thị tách biệt tại màn Hồ sơ (thuộc lớp 2 *Đã kiểm chứng*, không gộp vào độ chính xác bài mới học!).

### 3.3 Hạng mục (c) — Shadowing Overlay Waveform *(phụ thuộc cứng `YL-012` + `D-13`)*
- **Trích peaks mẫu offline 1 lần:** `scripts/extract-waveform-peaks.mjs` trích mảng 64 cột biên độ chuẩn hoá `[0..100]` (int8 gọn nhẹ) cho từng câu thoại/ví dụ MP3, đóng gói tĩnh theo stage (`public/audio/{zh,en,ja}/peaks-s{1..4}.json`, ~15 KB/stage).
- **Tính peaks người học thuần client:** từ mảng `Float32Array` PCM của `recorder.stopWithPcm()` (`YL-012`), chia 64 khung bằng nhau, lấy RMS mỗi khung chuẩn hoá theo `peakRms` (chỉ ~1ms, thuần JS, không gọi mạng).
- **Hiển thị (`src/components/ShadowingWaveformOverlay.ts`):** vẽ 2 thanh sóng đối xứng trên/dưới trên `<svg>`/`<canvas>`, có nút phát nối tiếp `[Mẫu → Giọng mình]` và nút phát song song đồng bộ mốc bắt đầu tiếng (đã cắt khoảng lặng đầu); **0 điểm `%` giả (`QĐ9`)**; huỷ PCM + `URL.revokeObjectURL` ngay khi rời câu (`D-13`).

### 3.4 Hạng mục (d) — Hai Module Drill Đích Danh L1 Người Việt
1. **Tiếng Anh — `"Giữ âm cuối"` (`src/services/enFinalConsonantDrill.ts`):**
   - Khai thác trực tiếp **972 / 1.314 từ EN** có phụ âm cuối (100% có IPA + MP3 sau `DT2-039`), nhóm theo 5 họ phụ âm cuối người Việt hay nuốt nhất: `/-t, -d/`, `/-k, -g/`, `/-p, -b/`, `/-s, -z, -ʃ, -tʃ/`, `/-f, -v, -θ/`.
   - Sinh tự động các cặp tối thiểu đối lập âm cuối trong `taught_set` (hoặc kho nền tối thiểu cố định cho bài tập tai riêng: `cat/cap/cab`, `right/ride/rice`, `back/bag`, `leaf/leave`, `hat/had/has`) → vòng luyện 2 bước: **Nghe phân biệt âm cuối → Shadowing có waveform phóng to vùng 30% cuối từ**.
2. **Tiếng Nhật — `"Độ dài là nghĩa"` (`src/services/jaDurationDrill.ts`):**
   - Khai thác trực tiếp **67 từ trường âm (`ー/おう/えい…`)** + **71 từ âm ngắt 促音 (`っ/ッ`)** trong `content/ja/stage-{1..4}/words.json` (100% có `reading` + MP3 sau `DT2-039`), bổ sung bộ cặp tối thiểu kinh điển N5–N4 (`おばさん / おばあさん`, `おじさん / おじいさん`, `きて / きって`, `おと / おっと`, `びょういん / びよういん`, `ここ / こうこう`, `ゆき / ゆうき`).
   - Vòng luyện 2 bước: **Nghe chọn đúng hình/nghĩa (hiển thị nhịp phách mora `● ● ●` vs `● ● — ●` sau khi trả lời) → Đọc nối tiếp so tỉ lệ độ dài trên waveform**.

---

## 4. Đặc tả `YL-155` — Hợp Nhất FSRS Phần Chờ Dữ Liệu + Re-Optimize Tham Số

> **PHỤ THUỘC:** Xây trực tiếp trên nền **`YL-050`** (Tab A đã thi công tại commit `b4abeaad`, `CHỜ NGHIỆM THU` — đã có hằng số `FSRS_RETENTION_CONFIG` 0,90/0,85 và hợp nhất `recordMistakeInFsrs` + tiêm due vào Duo/Lang).

### 4.1 Object store `fsrsReviewLog` trong IndexedDB (`src/services/db.ts` v2+)
```ts
export interface FsrsReviewLogRecord {
  id: string;                  // `${tsMs}_${cardKey}`
  scope: string;               // 'guest' | 'u:<uid>' (DT2-075)
  cardKey: string;             // vd 'w-014:vocab'
  lang: ActiveLanguage;
  tier: 'core' | 'supplemental';
  rating: 1 | 2 | 3 | 4;       // ts-fsrs Rating: Again=1, Hard=2, Good=3, Easy=4
  state: 0 | 1 | 2 | 3;        // New, Learning, Review, Relearning
  dueTs: number;               // hạn dự kiến trước lượt ôn (ms)
  reviewTs: number;            // thời điểm ôn thật (getTrustedNowMs())
  elapsedDays: number;
  scheduledDays: number;
  stabilityBefore: number;
  difficultyBefore: number;
  /** Cờ sạch: chỉ bản ghi `clean === true` (không untaught, không seenAnswerRetry, không flaggedContent) mới vào optimizer. */
  clean: boolean;
}
```
- **Ghi log tự động:** mọi lời gọi `reviewCard()` / `reviewCardAndAward()` / `recordMistakeInFsrs()` trong `src/services/srsEngine.ts` ghi đồng thời 1 bản ghi vào `fsrsReviewLog` trong cùng vùng khoá `PROGRESS_MUTATION_LOCK`.
- **Giữ gọn bộ nhớ:** bản ghi review log rất nhỏ (~140 byte/dòng → 10.000 lượt chỉ ~1,4 MB); đặt trần giữ 20.000 bản ghi gần nhất/scope.

### 4.2 Cổng điều kiện & Pipeline FSRS Optimizer (`src/services/fsrsOptimizer.ts`)
- **Cổng điều kiện cứng trước khi kích hoạt tối ưu tham số:**
  1. Tổng số lượt review sạch (`clean === true`, `state >= 2` Review/Relearning) trên lịch sử người học **$\ge 1.000$ lượt** (tối thiểu 100 thẻ phân biệt và ≥ 14 ngày lịch sử hoạt động).
  2. Chưa đủ 1.000 lượt → giữ nguyên bộ tham số mặc định chuẩn của `ts-fsrs` kèm `FSRS_RETENTION_CONFIG` (`0.90` lõi / `0.85` phụ) từ `YL-050`, hiển thị minh bạch trong `#/status` hoặc `#/profile`: *"FSRS đang dùng tham số chuẩn (đã thu thập X/1.000 lượt ôn để cá nhân hoá)"*.
- **Thuật toán tối ưu & kiểm định chống overfit (chạy trong Web Worker hoặc script offline):**
  1. Chia chuỗi `fsrsReviewLog` theo trục thời gian: **80% đầu → tập huấn luyện**, **20% cuối → tập kiểm định giữ riêng (time-split holdout)**.
  2. Tối ưu 19 trọng số `w[0..18]` của FSRS-5 bằng thuật toán gradient descent có chuẩn hoá L2 nhẹ về trọng số mặc định `w_default` (để không phân kỳ khi mẫu vừa chạm 1.000).
  3. **Luật chấp nhận bộ tham số mới (bắt buộc):**
     - Chỉ lưu `customFsrsWeights` vào `SettingsRecord` (kèm báo cáo `fsrsCalibrationReport: { trainedAt, sampleCount, logLossDefault, logLossOptimized, rmseDefault, rmseOptimized, predictedRetention, observedRetention }`) khi **CẢ HAI** chỉ số trên tập kiểm định 20% đều cải thiện (`logLossOptimized < logLossDefault` **VÀ** `rmseOptimized <= rmseDefault`).
     - Nếu không cải thiện → giữ `w_default`, ghi log lý do và hẹn chạy lại sau +500 lượt ôn mới.
  4. Không còn tham số mặc định chạy im lặng: `getFsrsTelemetrySummary()` công khai bộ tham số đang dùng (`default` vs `optimized-vN`), `coreRequestRetention = 0.90`, `supplementalRequestRetention = 0.85`, và chênh lệch `predictedRetention vs observedRetention`.

---

## 5. Đặc tả `YL-156` — Bản Sao Tiến Độ Ngoài Máy Chống Mất Trắng Trên Safari

> **PHỤ THUỘC:** Xây trên nền **`DT2-057`** (CRDT merge G-Counter/PN-Counter/field-LWW), **`DT2-053`** (`firestore.rules` `backup_v3`), **`DT2-058`**, **`DT2-059`**, **`DT2-075`**, **`DT2-076`**, **`DT2-077`**, **`DT2-078`** — **tất cả đã ĐÃ ĐÓNG**! Và tuân thủ **`D-02`** (opt-in tài khoản, không lưu đáp án gõ tự do nguyên văn).

### 5.1 Kiểm toán & hoàn thiện toàn bộ gói sao lưu (`LangCloudBackup` trong `src/services/authService.ts`)
- **Trường bắt buộc có trong `backup_v3` với sai lệch khôi phục = 0:**
  1. `cards`: toàn bộ thẻ FSRS (`key`, `itemId`, `facet`, `tags`, `card: { due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review }`, `freeProductionPassedCount`, `updatedAt`).
  2. `progress`: XP/Gems/Freezes CRDT ledgers (`DT2-057`), `activeDates`, `frozenDates`, `completedLessons`, `unitCompletedAt`, `retentionCheckDone`, `resetTombstoneAt` (`DT2-076`).
  3. `settings`: `ageBand`, `dailyGoalMinutes`, `pinyinMode`, `track`, `fieldUpdatedAt`, `customFsrsWeights` (`YL-155`).
  4. `duoSnapshot` & `langProgress` & `dailyQuests` & `brain` (`yubaoBrain` + `yubaoScore` `mockBest`).
  5. `weaknessProfile` + `monthlyRollups` (`YL-146`, chỉ bản tóm tắt theo mã lỗi).
- **Danh sách CẤM tuyệt đối không được đưa vào `backup_v3` (`D-02`, `YL-135`):**
  - **0 chuỗi đáp án gõ tự do nguyên văn** (`rawTypedAnswer`, `promptPreview` từ `attemptLog`).
  - **0 bản ghi `attemptLog` thô** (giữ cục bộ 90 ngày rồi gộp — tránh vừa phình > 512 KB vừa lộ chi tiết từng cú bấm).
  - **0 dữ liệu âm thanh/PCM/WAV**.

### 5.2 Hàng đợi đồng bộ bền vững & Luồng chống mất trắng Safari (`YL-039` + `YL-156`)
1. **Hàng đợi tự đồng bộ có chống mất gói (`src/services/cloudSyncQueue.ts`):**
   - Xuất `scheduleAutoCloudSync(reason: string)` (debounce 3 giây, đánh dấu cờ `yubao-sync-dirty-v1 = '1'` qua `safeScopedSetItem`).
   - Gắn gọi `scheduleAutoCloudSync` tại **100% điểm hoàn tất học tập**: `DuoLessonScreen`, `LangLessonScreen`, `ReviewScreen` (mỗi 3 thẻ hoặc khi thoát), `RadioScreen`, `LangRadioScreen`, `StoriesScreen`, `LangStoriesScreen`, `MockTestScreen`, `MatchMadnessScreen`, `FoundationLessonScreen`.
   - Khi rớt mạng (`!navigator.onLine`) hoặc Firestore trả lỗi mạng tạm thời: giữ cờ `dirty = '1'`, tự động thử đồng bộ lại khi nhận sự kiện `window.addEventListener('online')`, `document.addEventListener('visibilitychange')` (lúc quay lại tab), và ngay lúc khởi động app tiếp theo (backoff 5s → 30s → 120s).
2. **Chỉ báo trạng thái sao lưu trung thực trên UI (`AppShell.ts`, `LangShell.ts`, `ProfileScreen.ts`):**
   - 4 trạng thái rõ ràng: `Đã sao lưu đám mây (HH:MM)` · `Đang sao lưu...` · `Chờ có mạng để sao lưu (X thay đổi)` · `Chưa sao lưu đám mây (Chế độ Khách — bấm để bảo vệ tiến độ)`.
3. **Lời nhắc mềm sau Bài 1 cho khách trên Safari tab (`QĐ2` + `YL-039`):**
   - **KHÔNG chặn trước Bài 1** (vào học ngay trong < 60 giây).
   - Chỉ sau khi hoàn thành Bài 1 (`xp > 0`) ở chế độ Khách (ưu tiên nổi bật nếu `isIosSafariTab()`): hiện thẻ gợi ý gọn 1 chạm *"Tiến độ của bạn đang chỉ lưu trên tab này (Safari có thể tự dọn sau 7 ngày không dùng). Đăng nhập 1 chạm hoặc tải file sao lưu để giữ vĩnh viễn?"* kèm nút `Bật sao lưu đám mây` / `Để sau`.
4. **Dự phòng 0 server (Xuất/Nhập file JSON an toàn — đã có `DT2-078`):** luôn hiển thị nút `Tải bản sao lưu (.json)` ngay cạnh nút đăng nhập cho người dùng không muốn tạo tài khoản.

---

## 6. Phân chia bước thi công theo Tab chủ

| Mã | Bước thi công | Tab chủ | File dự kiến tác động |
|---|---|---|---|
| `YL-153` | 1. Xây `freeProductionGrader.ts` (Tầng 1 cục bộ: `aiGuardrail` + chứa từ/mẫu + chống copy ví dụ ≥ 85% + `diffHanziByChar`; Tầng 2 AI tuỳ chọn có `responseSchema`, khoá trẻ em) + tiêu chí `mastered` 5 lớp. | **A** | `src/services/freeProductionGrader.ts` *(mới)*, `src/services/db.ts`, `src/services/srsEngine.ts` |
| `YL-153` | 2. Thêm loại câu `'free-production'` vào `DuoLessonScreen` / `LangLessonScreen` & nối cổng qua bài của `GrammarSpotlight` (`YL-152`). | **B** | `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/services/duoSessionGenerator.ts` |
| `YL-154(a)` | 3. Xây `ListeningCycle4Step.ts` (4 bước bắt buộc, nối 28 bài `dictation` `YL-035`) + bộ lọc Extensive Listening ≥ 95% trên `Stories`/`Radio`. | **B** | `src/components/ListeningCycle4Step.ts` *(mới)*, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/RadioScreen.ts`, `src/screens/StoriesScreen.ts` |
| `YL-154(b)` | 4. Lưu `unitCompletedAt` + lịch tiêm 5–8 câu Retention Check 14 ngày & tách chỉ số `delayedRetentionPct` trên Profile. | **A** *(lịch)* + **B** *(UI)* | `src/services/db.ts`, `src/services/srsEngine.ts`, `src/screens/ProfileScreen.ts` |
| `YL-154(c)` | 5. Script trích waveform peaks offline (`scripts/extract-waveform-peaks.mjs`) + `ShadowingWaveformOverlay.ts` (sau `YL-012` đóng). | **C** *(peaks)* + **B** *(UI overlay)* | `scripts/extract-waveform-peaks.mjs` *(mới)*, `src/components/ShadowingWaveformOverlay.ts` *(mới)* |
| `YL-154(d)` | 6. Xây 2 drill đích danh `enFinalConsonantDrill.ts` (972 từ EN) và `jaDurationDrill.ts` (67 trường âm + 71 `っ` JA). | **A** *(bộ sinh)* + **B** *(gắn Lab)* | `src/services/enFinalConsonantDrill.ts` *(mới)*, `src/services/jaDurationDrill.ts` *(mới)*, `src/screens/LangLabScreen.ts` |
| `YL-155` | 7. Thêm object store `fsrsReviewLog` vào `db.ts` (v2) + ghi log sạch trong `srsEngine.ts` + xây `fsrsOptimizer.ts` (ngưỡng ≥ 1.000 lượt, time-split 80/20, báo cáo Log-Loss/RMSE). | **A** | `src/services/db.ts`, `src/services/srsEngine.ts`, `src/services/fsrsOptimizer.ts` *(mới)* |
| `YL-156` | 8. Xây `cloudSyncQueue.ts` (debounce + `online`/`visibilitychange` retry) + kiểm chứng 100% trường FSRS trong `backup_v3` & 0 đáp án gõ tự do + test Máy A → xoá sạch → Máy B. | **A** | `src/services/cloudSyncQueue.ts` *(mới)*, `src/services/authService.ts`, `src/services/securityGuard.ts` |
| `YL-156` | 9. Gắn chỉ báo trạng thái đồng bộ trên Shell/Profile + lời nhắc mềm bật đồng bộ sau Bài 1 cho khách trên Safari tab (không chặn trước Bài 1). | **B** | `src/components/AppShell.ts`, `src/components/LangShell.ts`, `src/screens/ProfileScreen.ts` |

---

## 7. Tiêu chí nghiệm thu đo được

- **`YL-153`:**
  - Bộ test tự động `freeProductionGrader.test.ts`: (1) câu sao chép nguyên văn hoặc sửa 1 dấu câu so với câu ví dụ (`similarity >= 0.85`) → bị loại với mã `'copied-example'`; (2) câu thiếu từ đích/mẫu ngữ pháp → bị loại; (3) câu mới hợp lệ chứa từ đích → đạt; (4) câu sai ký tự Hán → trả `charDiff` chỉ đúng ký tự sai; (5) chuỗi prompt injection → bị `aiGuardrail` chặn ngay Tầng 1.
- **`YL-154`:**
  - **(a)** Test DOM: câu nghe đi đúng 4 bước tuần tự, transcript không có trong DOM ở bước 1–2; 28/28 bài `dictation` của `YL-035` render và chấm được.
  - **(b)** Test giả lập `trustedClock` nhảy +14 ngày sau `unitCompletedAt` → Retention Check 5–8 câu tự kích hoạt và cập nhật `delayedRetentionPct` tách biệt.
  - **(c)** Trên iPhone thật (sau `YL-012`): waveform mẫu + người học vẽ chồng sạch, 0 hiển thị điểm `%` giả, 0 request mạng gửi audio.
  - **(d)** Test sinh drill: EN sinh đúng cặp đối lập âm cuối từ kho 972 từ; JA sinh đúng cặp trường âm/`っ` từ kho 67 + 71 từ, 100% có MP3 hợp lệ.
- **`YL-155`:**
  - Test ghi log: 100% lượt ôn FSRS ghi đúng 1 dòng `fsrsReviewLog`; bản ghi `untaught` / `seenAnswerRetry` gắn `clean: false` và bị loại khỏi tập huấn luyện.
  - Test optimizer: với < 1.000 lượt sạch → từ chối chạy và giữ `w_default`; với bộ dữ liệu mô phỏng ≥ 1.000 lượt sạch → optimizer chạy xong xuất đầy đủ `fsrsCalibrationReport` (Log-Loss, RMSE, predicted vs observed retention) và chỉ áp dụng khi holdout 20% cải thiện thật.
- **`YL-156`:**
  - Test tích hợp mô phỏng 2 máy (`authService` + mock Firestore transport): học 1 phiên Duo + 1 phiên Lang + ôn 5 thẻ FSRS trên **Máy A** → đồng bộ lên cloud → `clearAllLocalLearningData()` (mô phỏng Safari ITP xoá sạch site data) → đăng nhập cùng tài khoản trên **Máy B** → **100% thẻ FSRS (`due`, `stability`, `difficulty`, `reps`, `lapses`, `state`), XP, Gems, activeDates, completedLessons, langProgress khôi phục với sai lệch = 0**.
  - Test riêng tư (`D-02`): kiểm tra JSON payload gửi lên Firestore chứa **0 chuỗi đáp án gõ tự do nguyên văn** và **0 bản ghi `attemptLog` thô**; rớt mạng khi hoàn thành bài → cờ `dirty` giữ nguyên và tự động xả sạch khi sự kiện `online` kích hoạt.

---

## 8. Bảng mã phụ thuộc

| Mã đích | Phụ thuộc | Trạng thái hiện tại | Ghi chú |
|---|---|---|---|
| `YL-153` | `YL-033` (diff Hán tự theo ký tự), `YL-034` (grader EN/VI) | `A \| ĐANG LÀM` (`diffHanziByChar` đã có trong `translationGrader.ts:482`) | Phản hồi chỉ đúng chữ sai ở free production. |
| `YL-153` (nhánh AI trẻ em) | `DT2-001` (`CHỜ NGHIỆM THU`), `DT2-012` (`CHƯA LÀM`) | `DT2-012` chưa làm | Khoá nhánh AI live với hồ sơ trẻ em (chỉ chạy Tầng 1 cục bộ) tới khi `DT2-012` đóng. |
| `YL-154(a)` | `YL-035` (dictation UI), `YL-043` (Radio), `DT2-039` (MP3 EN/JA) | `DT2-039` **ĐÃ ĐÓNG** · `YL-035/043` CHƯA LÀM | Toàn bộ MP3 EN/JA/ZH đã phủ 100%, chỉ còn dựng UI 4 bước & kích hoạt 28 bài `YL-035`. |
| `YL-154(c)` | **`YL-012`** (sửa mic iOS) & **`YL-135` (`D-13`)** | `CHƯA LÀM` | Phụ thuộc cứng cho phần shadowing waveform từ PCM thật. |
| `YL-155` | **`YL-050`** (hợp nhất FSRS nền) + **`YL-145`** (thu thập dữ liệu sạch) | `YL-050` `A \| CHỜ NGHIỆM THU` (`b4abeaad`) · `YL-145` CHƯA LÀM | `YL-155` kế thừa trực tiếp `FSRS_RETENTION_CONFIG` từ `YL-050` và đợi đủ ≥ 1.000 lượt review sạch. |
| `YL-156` | **`DT2-057`** (CRDT merge) + `DT2-053/058/059/075/076/077/078` + `D-02` | **ĐÃ ĐÓNG toàn bộ 8 mã hạ tầng sync** | Hạ tầng đồng bộ lõi đã đóng sạch; `YL-156` tập trung hoàn thiện retry queue, chỉ báo UI, nhắc mềm sau Bài 1 trên Safari (`YL-039`), và kiểm định 0 sai lệch FSRS / 0 rò đáp án gõ. |
