# ĐẶC TẢ KỸ THUẬT — `YL-099`: CHỐNG HỌC TỦ THEO PATTERN BỘ SINH BÀI & BỊT 3 KÊNH RÒ ĐÁP ÁN NHIỄU (`YL-027`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `1253ac09`, sau `YL-001/002/004` ĐÃ ĐÓNG và `YL-125` anti-guessing + `YL-132`/`YL-153` freeProductionGrader CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-099`** (**P2** — `ACAD-12`: Học tủ theo pattern của bộ sinh bài / gaming the generator).
- **Mã con xử lý trực tiếp ở tầng engine:** **`YL-027`** (**P2 · ĐÃ XẢY RA** — Đáp án nhiễu quá dễ đoán qua 3 kênh rò: độ dài gloss VI, từ loại POS, và khác chủ đề ở ZH).
- **Mã phối hợp ở tầng nội dung:** `YL-151` ([SPEC-BACKFILL.md](SPEC-BACKFILL.md) — backfill `partOfSpeech` ZH 17% → ≥ 95%), `DT2-036` (EN 8 khung câu lặp 62%), `DT2-043` (JA 1 khung lặp 49,9%), `YL-132`/`YL-153` (tự tạo câu vượt hẳn trắc nghiệm).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-099`, `YL-027`, `YL-004`).
  - **Luật bất biến bắt buộc:**
    1. **Không phá vỡ luật sạch lộ trình (`YL-001`, `YL-002`):** Mọi cải thiện chọn đáp án nhiễu **BẮT BUỘC** chỉ lấy mẫu bên trong `allowedPool` (`taught_set`) — tuyệt đối không vì tìm nhiễu cùng độ dài/POS mà lấn sang từ chưa dạy!
    2. **Giữ nguyên thẻ chẩn đoán `diagTag` / `relationTags` (`YL-004`):** Bộ chấm điểm cân bằng độ dài/POS/chủ đề hoạt động như **tầng cộng/trừ điểm phụ trợ** trên chính `pickSmartDistractors` (ZH) và `pickSmartLangDistractors` (EN/JA), không xoá bỏ các thẻ chẩn đoán lỗi cốt lõi (`tone-only`, `lookalike-char`, `near-synonym`…).
    3. **Không làm tăng đa đáp án (`YL-026`):** Cân bằng độ dài/chủ đề không được chọn từ đồng nghĩa trùng ngữ nghĩa với từ đích (giữ bộ lọc trùng nghĩa & sense-overlap).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Kênh rò giúp người học đoán mẹo |
|---|---|---|---|
| Picker đáp án nhiễu ZH | `src/services/duoSessionGenerator.ts` (`pickSmartDistractors`) | Đã khoá cứng `allowedPool` (`YL-001`), chống đồng âm (`YL-003`), xuất `relationTags` (`YL-004`). **NHƯNG:**<br>1. Không có hệ số phạt chênh lệch độ dài `meaningVi` giữa từ đích và ứng viên nhiễu.<br>2. `partOfSpeech` mới phủ 17% kho ZH → 83% từ bỏ trống tiêu chí cùng từ loại.<br>3. Khi rút từ pool stage (ngoài bài hiện tại), chưa ưu tiên ứng viên cùng `topicId` / cùng số chữ Hán (`hanzi.length`). | Đáp án đúng dài gấp 2–3× (vd `"chăm sóc (bệnh nhân, trẻ em)"`) hoặc chứa chú thích ngoặc đơn trong khi 3 đáp án nhiễu chỉ có 1–2 tiếng (`"ăn"`, `"đi"`, `"ngủ"`), đoán trúng > 60% không cần đọc chữ Hán! |
| Picker đáp án nhiễu EN/JA | `src/services/langCourseEngine.ts` (`pickSmartLangDistractors`) | Đã khoá `allowedPool` (`YL-002`), xuất `relationTags` (`YL-004`). **NHƯNG:**<br>1. Không cân bằng độ dài `meaningVi` và độ dài `text`.<br>2. Kho JA phủ **0% `partOfSpeech`** → tiêu chí cùng từ loại chết hoàn toàn cho tiếng Nhật! | Người học đoán động từ JA (kết thúc bằng `る`/`う`/`ます`) giữa 3 danh từ, hoặc đoán nghĩa dài nhất. |
| Khung bài lặp cố định | `duoSessionGenerator.ts` & `langCourseEngine.ts` | Khi ôn lại cùng 1 từ với seed gần nhau hoặc trong các bài khuôn mẫu (`DT2-036`/`DT2-043`), tổ hợp 3 đáp án nhiễu ít thay đổi và dấu ngoặc giải thích trong gloss bị in nguyên si tạo dấu hiệu nhận diện hình dáng. | Người học thuộc hình dáng phương án thay vì thuộc từ. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Bộ chấm điểm chống rò 3 kênh dùng chung (`src/services/distractorBalance.ts` *(mới)*)

```ts
export type CoarsePos = 'verb' | 'noun' | 'adj' | 'adv' | 'phrase' | 'number' | 'particle' | 'other';

/**
 * Chuẩn hoá nghĩa hiển thị trên nút trắc nghiệm (tước phần chú thích ngoặc phụ dài > 10 ký tự khi chỉ làm lộ hình dáng,
 * nhưng vẫn giữ nguyên trường gốc trong `explainVi` sau khi trả lời!).
 */
export function normalizeOptionGlossForChoice(rawMeaningVi: string): string;

/**
 * Suy luận từ loại thô (fallback tức thì khi `partOfSpeech` trống — giải quyết 83% ZH & 100% JA trước khi xong YL-151):
 * - Ưu tiên `explicitPos` nếu có.
 * - Tiếng Nhật: đuôi `する`/`ます`/hiragana động từ (`う/く/ぐ/す/つ/ぬ/ぶ/む/る`) + nghĩa VI bắt đầu bằng động từ phổ biến; đuôi `い` (tính từ); số đếm; trợ từ 1 kana.
 * - Tiếng Anh: cụm ≥ 2 từ (`phrase`), đuôi `-ly` (`adv`), `to ...` (`verb`), `-tion/-ment/-ness` (`noun`).
 * - Tiếng Trung / Nghĩa VI: phân loại theo cụm nghĩa VI (`"sự/việc/cái/con/người..."` → noun, số đếm → number, cụm ≥ 4 từ → phrase).
 */
export function inferCoarsePos(opts: {
  lang: ActiveLanguage;
  explicitPos?: string;
  targetText: string;
  meaningVi: string;
}): CoarsePos;

/**
 * Tính điểm cân bằng chống lộ mẹo giữa từ đích và 1 ứng viên nhiễu (trong `[-40, +35]`):
 * 1) Kênh độ dài gloss VI:
 *    - `ratio = Math.max(lenA, lenB) / Math.max(1, Math.min(lenA, lenB))`
 *    - `ratio <= 1.35` -> `+18` (rất cân bằng)
 *    - `ratio <= 1.75` -> `+6`
 *    - `ratio > 2.2`   -> `-25` (phạt mạnh chống đáp án đúng dài/ngắn lạc loài!)
 * 2) Kênh hình dáng dấu ngoặc / số từ:
 *    - Cùng cấu trúc có/không có dấu `/` hoặc cùng số chữ Hán (`hanzi.length`) -> `+10`
 * 3) Kênh từ loại (POS):
 *    - Cùng `CoarsePos` (từ `explicitPos` hoặc `inferCoarsePos`) -> `+15`
 *    - Khác hẳn loại dễ lộ (vd `number` vs `verb`, `phrase` vs từ đơn 1 âm tiết) -> `-15`
 * 4) Kênh chủ đề (`topicId` / `unitId`):
 *    - Cùng `topicId` / `unitId` -> `+12` (ưu tiên nhiễu cùng ngữ cảnh thực tế)
 */
export function computeDistractorBalanceScore(opts: {
  lang: ActiveLanguage;
  target: { text: string; meaningVi: string; pos?: string; topicId?: number | string };
  candidate: { text: string; meaningVi: string; pos?: string; topicId?: number | string };
}): {
  scoreDelta: number;
  lengthRatio: number;
  samePos: boolean;
  sameTopic: boolean;
};
```

### 2.2 Tích hợp vào cả 2 picker (`duoSessionGenerator.ts` & `langCourseEngine.ts`)

1. **Trong `pickSmartDistractors()` (`duoSessionGenerator.ts`):**
   - Với mỗi ứng viên hợp lệ trong `allowedPool` (`taught_set`), cộng thêm `computeDistractorBalanceScore(...).scoreDelta` vào điểm xếp hạng ứng viên hiện tại (vẫn giữ điểm ưu tiên cao hơn cho các quan hệ chẩn đoán cốt lõi như `tone-only` / `lookalike-char` ở câu luyện nghe/chữ Hán!).
   - Áp dụng **anti-pattern rotation theo `seed`:** Thay vì luôn chọn cố định top 3 ứng viên giống hệt nhau mọi lần gặp từ đích, chọn ngẫu nhiên có trọng số trong nhóm **top 6 ứng viên tốt nhất** dựa trên `seed` động (`YL-098`) để mỗi lần ôn lại từ đó, bộ 3 phương án nhiễu đổi mới tự nhiên (chống học thuộc hình dáng 3 đáp án sai!).
2. **Trong `pickSmartLangDistractors()` (`langCourseEngine.ts`):**
   - Áp dụng y hệt `computeDistractorBalanceScore(...)` (đặc biệt kích hoạt `inferCoarsePos` cho JA và cân bằng độ dài gloss EN/JA) + xoay vòng top 6 ứng viên theo `seed`.
3. **Cổng thống kê phân bố độ dài & POS trong bộ test (`yl099AntiGamingDistractors.test.ts`):**
   - Mô phỏng sinh 300 câu trắc nghiệm (100 ZH + 100 EN + 100 JA) và đo trực tiếp **khả năng đoán mò chỉ bằng quy tắc "chọn phương án dài nhất / ngắn nhất"** (length-only baseline attacker):
     - Nếu không rò rỉ độ dài, attacker chỉ nhìn độ dài sẽ đạt tỉ lệ đoán trúng gần ngẫu nhiên (**≤ 33%**, so với mức ngẫu nhiên 25% ở trắc nghiệm 4 chọn 1 — không vượt trội có ý nghĩa!).

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Chủ engine)* | Cân bằng nhiễu & chống học tủ | `src/services/distractorBalance.ts` *(mới)*, `src/services/duoSessionGenerator.ts`, `src/services/langCourseEngine.ts`, `src/services/yl099AntiGamingDistractors.test.ts` *(mới)* | 1. Xây `distractorBalance.ts` (`inferCoarsePos`, `normalizeOptionGlossForChoice`, `computeDistractorBalanceScore`).<br>2. Nối vào `pickSmartDistractors` (ZH) và `pickSmartLangDistractors` (EN/JA) + xoay vòng top-6 theo `seed` trong phạm vi `allowedPool` (`0%` rò từ chưa dạy!).<br>3. Viết bài mô phỏng 300 câu đo length-attacker, tỉ lệ trùng POS & đa dạng tổ hợp nhiễu trong `yl099AntiGamingDistractors.test.ts`. |
| **B** | Màn hình | *(Không đụng — tiếp tục hoàn thiện UI bài tự tạo câu `YL-153` theo `SPEC-VONG-HOC.md`)* | 0 việc cho riêng `YL-099`/`YL-027`. |
| **C** *(Phối hợp song song)* | Đa dạng hoá kho ví dụ & POS | `DT2-036` (EN 8 khung), `DT2-043` (JA 1 khung), `YL-151` (backfill POS ZH) | Không chặn phần engine `YL-027`/`YL-099`; khi Tab C backfill POS và viết lại ví dụ khuôn mẫu, hiệu quả chống học tủ tăng lên mức tối đa. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl099AntiGamingDistractors.test.ts` vào regression gate và kiểm tra không làm rò rỉ `YL-001`/`YL-002` (leakage giữ nguyên `= 0`). |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Test mô phỏng attacker chỉ nhìn độ dài trên 300 câu thật (100 ZH + 100 EN + 100 JA) (`yl099AntiGamingDistractors.test.ts`):**
   - Tỉ lệ đoán trúng của chiến lược "chọn phương án dài nhất" **≤ 33%** ở cả 3 ngôn ngữ (không có thiên lệch lộ đáp án đúng dài nhất).
   - Tỉ lệ đoán trúng của chiến lược "chọn phương án ngắn nhất" **≤ 33%** ở cả 3 ngôn ngữ.
   - Tỉ số độ dài trung vị `max(lenCorrect, meanLenDist) / min(lenCorrect, meanLenDist)` **≤ 1,45**.
2. **Test kênh POS & chủ đề (`YL-027`):**
   - Tỉ lệ đáp án nhiễu cùng `CoarsePos` đạt **≥ 65%** ở ZH, EN và **≥ 60%** ở JA (tăng từ 0% của JA trước khi sửa!).
   - Tỉ lệ đáp án nhiễu cùng chủ đề/unit ở ZH tăng rõ so với bốc ngẫu nhiên toàn stage.
3. **Test chống thuộc bộ 3 nhiễu cố định:** Sinh cùng 1 từ mục tiêu qua 5 seed khác nhau → tồn tại ít nhất **≥ 2 tổ hợp đáp án nhiễu khác nhau** (khi `allowedPool.length >= 8`).
4. **Không vỡ bất biến `YL-001` / `YL-002` / `YL-004`:** Toàn bộ test rò rỉ lộ trình (`leakage === 0`) và test thẻ chẩn đoán `relationTags` vẫn PASS 100%; `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `YL-001`, `YL-002`, `YL-003`, `YL-004` (ĐÃ ĐÓNG), `YL-125` & `YL-132`/`YL-153` (CHỜ NGHIỆM THU).
- **Khép đồng thời:** Hoàn tất đặc tả này giải quyết trực tiếp **`YL-027`** (tầng engine 3 kênh rò nhiễu) và phần engine của **`YL-099`** (phần kho ví dụ lặp tiếp tục theo dõi ở `DT2-036`/`DT2-043`).
