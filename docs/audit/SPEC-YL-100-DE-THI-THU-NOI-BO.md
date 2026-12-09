# ĐẶC TẢ KỸ THUẬT — `YL-100`: CHUẨN HOÁ BỘ SINH ĐỀ KIỂM TRA NỘI BỘ & TÁCH BIỆT VỚI KỲ THI KHẢO THÍ THẬT

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `4d8b28da`, sau `DT2-072/073`, `YL-001/002/003` ĐÃ ĐÓNG và `DT2-004` `ageContentGate.ts` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-100`** (**P1** — `ACAD-19`: Bài thi thử lệch chuẩn kỳ thi thật HSK / JLPT / CEFR).
- **Mã liên thông / phối hợp:** `YL-042` ([SPEC-YL-042-TIEN-BO-3-LOP.md](SPEC-YL-042-TIEN-BO-3-LOP.md) — tách tiến bộ 3 lớp & gỡ nhãn chứng chỉ giả), `YL-031` / `YL-032` (quyết định `D-09` & `D-10` về phạm vi từ vựng HSK4 / CEFR / JLPT), `DT2-004` (`ageContentGate.ts`), `YL-078` (`sessionDraft.ts` lưu nháp thi thử).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 10 QĐ #10c: kiểm chứng phải trung thực, không tuyên bố tương đương khảo thí; Mục 20 xác nhận bao phủ HSK chỉ ~54% và Stage 4 chỉ có 34/599 từ HSK4).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-100`, **`D-09`** gỡ khẳng định HSK 4 dù chọn đường nào, **`D-10`** không gán nhãn tương đương CEFR/JLPT khi chưa khoá chuẩn khảo thí).
  - **Luật bất biến bắt buộc:**
    1. **Trung thực tuyệt đối về bản chất bài thi (`D-09`, `D-10`, `YL-042`):** Bài thi trong `MockTestScreen.ts` là **Bài Kiểm Tra Tổng Hợp Nội Bộ theo Chặng 1–4 của Yubao Lang**, KHÔNG tuyên bố "Chuẩn HSK / Chuẩn CEFR / Chuẩn JLPT" và KHÔNG cấp "Chứng nhận khảo thí".
    2. **Phải đủ chính xác 16 câu cân bằng 4×4 (4 Nghe hiểu · 4 Từ vựng · 4 Ngữ pháp · 4 Đọc hiểu)** ở mọi ngôn ngữ (`zh`/`en`/`ja`) × mọi chặng (`1..4`), không bao giờ bị hụt câu khi stage ít pattern.
    3. **An toàn độ tuổi & sạch đồng âm / khuôn mẫu:** Bộ sinh đề bắt buộc lọc qua cổng tuổi `ageContentGate` (`DT2-004`, không bốc từ hẹn hò/rượu cho hồ sơ trẻ), lọc đồng âm Pinyin/Kana ở phần Nghe hiểu (như `YL-003`), và lọc sạch cả 8 khung template EN (`DT2-036`) + khung `会話で「...」をよく使います。` JA (`DT2-043`) khỏi phần Đọc hiểu.
    4. **Đo hiểu thực chất thay vì học thuộc câu ví dụ 0:** Phần Đọc hiểu ưu tiên rút câu từ **ví dụ phụ (`examples[1+]`)** hoặc **đoạn đọc (`readings`)** chưa lặp y nguyên bài học lõi; khi không đủ mới dùng `examples[0]` đã lọc template, và không lặp lại cùng 1 `wordId` giữa 4 phần trong cùng 1 đề thi!

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

Đo trực tiếp từ `src/screens/MockTestScreen.ts:44-265`:

| Hạng mục | Vị trí trong `MockTestScreen.ts` | Lỗi / lệch chuẩn đo thật |
|---|---|---|
| **Gắn nhãn thi chuẩn giả** | `:2, :254, :348, :351, :358, :390, :417` | In cứng `"Phòng Thi Thử Chuẩn HSK 1–4 / CEFR A1–B2 / JLPT N5–N3"`, nút chọn `HSK 1..4` / `A1..B2` / `N5..N3`, badge `"ĐẠT CHỨNG NHẬN"`. |
| **Lọt nội dung người lớn cho hồ sơ trẻ em** | `:53, :66, :166-169` | `buildMockExamQuestions()` nạp thẳng toàn bộ `stageWords` / `allWords` mà **không truyền `settings.ageBand` qua `ageContentGate`** — trẻ `7-11` có thể gặp từ hẹn hò (`男朋友`/`女朋友`), rượu (`酒`) ngay trong đề Chặng 1! |
| **Nhiễu đồng âm ở phần Nghe hiểu ZH** | `:84-95` | `pickUniqueDist((x) => x.meaningVi...)` **chỉ lọc trùng nghĩa tiếng Việt, KHÔNG lọc trùng Pinyin** → 2 từ đồng âm có thể cùng xuất hiện trong 1 câu Nghe hiểu tạo đa đáp án thật! |
| **Nguy cơ thiếu câu Ngữ pháp EN/JA & lặp từ giữa các phần** | `:200-214, :221` | 1. EN/JA lấy đúng `stageUnits.forEach(u => u.patterns[0])` — phụ thuộc cố định vào số unit của stage, không fallback nếu thiếu pattern.<br>2. Phần Đọc hiểu EN/JA `:221` bốc độc lập từ `readingPool` không loại trừ 8 từ đã dùng ở Nghe hiểu/Từ vựng → cùng 1 đề thi có thể hỏi lặp 1 từ 2 lần! |
| **Bộ lọc template Đọc hiểu còn hở** | `:217-219` | Chỉ lọc 3 chuỗi EN cũ (`Understanding "`, `You will often hear "`, `feels very `) — **lọt hoàn toàn** 5 khung template EN còn lại của `DT2-036` và khung `会話で「...」をよく使います。` (49,9% kho JA của `DT2-043`)! |
| **Thiếu báo cáo phạm vi & điểm yếu theo 4 kỹ năng** | `:380-415` | Chỉ in `correct/16 (%)`, chưa nêu rõ số từ phủ so với chương trình Chặng N, chưa nhắc kỹ năng yếu nhất (< 75%) và chưa có nút "Ôn lại phần yếu". |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Tách bộ sinh đề thuần hàm ra `src/services/mockExamGenerator.ts` (dễ kiểm thử đơn vị 100%)

```ts
export type MockSection = 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';

export interface MockExamQuestion {
  id: string;
  section: MockSection;
  /** ID từ/pattern nguồn dùng chống trùng lặp giữa 4 phần trong cùng 1 đề. */
  sourceItemId: string;
  promptVi: string;
  stimulus?: string;
  subStimulus?: string;
  speakText?: string;
  audioPath?: string;
  options: { label: string; value: string }[];
  answer: string;
  explainVi: string;
}

export interface MockExamBlueprint {
  lang: ActiveLanguage;
  stage: 1 | 2 | 3 | 4;
  /** Mô tả phạm vi thật của bài kiểm tra (không tuyên bố chuẩn HSK/CEFR/JLPT). */
  scopeLabelVi: string;
  disclaimerVi: string;
  durationSec: number; // 480s (8 phút)
  questions: MockExamQuestion[]; // BẮT BUỘC length === 16 (4 × 4 phần)
  /** Độ đa dạng: số sourceItemId phân biệt >= 14/16 (0 lặp giữa Nghe hiểu & Từ vựng & Đọc hiểu). */
  uniqueSourceCount: number;
}
```

**5 quy tắc cứng bên trong `buildMockExamBlueprint(opts)`:**
1. **Lọc cổng độ tuổi (`DT2-004`):** Trước khi bốc câu, lọc toàn bộ `words`, `patterns`, `readings` qua `isContentAllowedForAgeBand(item, ageBand)` (với `ageBand` từ `settings`).
2. **Chống lặp `sourceItemId` xuyên 4 phần:** Duy trì `usedWordIds = new Set<string>()` suốt quá trình dựng 4 phần `Nghe hiểu (4) → Từ vựng (4) → Ngữ pháp (4) → Đọc hiểu (4)` để 1 từ không bị hỏi lặp 2 lần trong cùng đề thi (cho phép fallback nếu stage quá nhỏ, nhưng luôn ưu tiên 100% không trùng).
3. **Chặn đa đáp án ở cả 4 phần:**
   - **Nghe hiểu ZH:** Đáp án nhiễu phải khác đồng thời `hanzi`, `meaningVi` (chuẩn hoá lowercase), **VÀ `normalizePinyin(pinyin)`** (chặn đồng âm 100%, đồng nhất với `YL-003`).
   - **Nghe hiểu JA:** Đáp án nhiễu khác đồng thời `text`, `meaningVi`, và `reading` (kana) để chặn đồng âm kanji.
   - **Mọi phần:** Đảm bảo đúng 4 phương án phân biệt (`new Set(options.map(o => o.label.trim().toLowerCase())).size === 4`), trừ pattern gốc có 3 lựa chọn hợp lệ thì tối thiểu 3.
4. **Lọc sạch toàn bộ mẫu khuôn (template) khỏi phần Đọc hiểu:**
   - Bổ sung hằng số `TEMPLATE_SENTENCE_PATTERNS` khớp đủ **8 khung EN** (`DT2-036`, gồm `Understanding "`, `You will often hear "`, `In B2 discussions`, `In everyday conversation`, `feels very`, `helps explain`, `When people talk about`, `A common way to use`) và khung **JA `会話で「.+」をよく使います`** (`DT2-043`).
   - Với **ZH Đọc hiểu:** Ưu tiên dùng `w.examples?.[1]` (câu ví dụ thứ 2 ít gặp hơn) hoặc câu trích từ `readings` của stage nếu có, chỉ rơi về `examples[0]` khi từ chỉ có 1 ví dụ — đảm bảo kiểm tra đọc hiểu thực chất thay vì nhớ vẹt ví dụ đầu.
5. **Đảm bảo đủ 4 câu Ngữ pháp cho mọi stage EN/JA/ZH:** Gom toàn bộ `patterns` hợp lệ của mọi unit trong stage (không chỉ `u.patterns[0]`), xáo trộn chọn 4 câu phân biệt; nếu stage thật sự < 4 pattern hợp lệ thì bổ sung từ câu điền từ vào chỗ trống tự sinh từ câu ví dụ tự nhiên của stage (đánh dấu rõ `section: 'Ngữ pháp'`), đảm bảo **100% đề thi có đúng 16 câu (4/4/4/4)**.

### 2.2 Cải thiện màn hình `MockTestScreen.ts` (phối hợp chặt `SPEC-YL-042` & `SPEC-YL-078`)

1. **Màn hình Thiết lập (`setup`):**
   - Nhãn trung thực: `"Kiểm Tra Tổng Hợp Nội Bộ · ${langLabel}"`, chọn `Chặng 1` / `Chặng 2` / `Chặng 3` / `Chặng 4`.
   - Khối giải thích rõ ràng (`data-mt-disclaimer`): *"Đề gồm 16 câu cân bằng 4 kỹ năng (Nghe · Từ vựng · Ngữ pháp · Đọc hiểu) trong 8 phút để tự kiểm chứng mức độ nắm bài theo chương trình Yubao Lang — không thay thế kỳ thi khảo thí chính thức HSK / CEFR / JLPT."*
2. **Màn hình Kết quả (`result`):**
   - Giữ bảng điểm từng phần 4 kỹ năng, đánh dấu rõ **kỹ năng yếu nhất** (nếu có phần `< 75%`) kèm 1 nút gợi ý luyện đúng kỹ năng đó (vd yếu Nghe hiểu → dẫn tới Radio/bài nghe; yếu Từ vựng → dẫn tới Ôn tập FSRS `#/review`).
   - Giữ cụm `"Yubao Score hiện tại"` tương thích ngược test cũ (`domChaosAllScreens.test.ts:245`), bỏ mọi chữ `"ĐẠT CHỨNG NHẬN"` (`SPEC-YL-042`).

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Chủ engine đề)* | Bộ sinh đề thuần hàm | `src/services/mockExamGenerator.ts` *(mới)*, `src/services/yl100MockExam.test.ts` *(mới)* | 1. Tách và nâng cấp `buildMockExamBlueprint()` từ `MockTestScreen.ts`: lọc cổng tuổi `ageContentGate`, lọc đồng âm Pinyin/Kana ở Nghe hiểu, lọc sạch 8 khung EN + 1 khung JA ở Đọc hiểu, chống lặp `sourceItemId`, ưu tiên `examples[1]` ở ZH, bảo đảm đủ chính xác 16 câu (4×4) cho cả 3 ngôn ngữ × 4 chặng.<br>2. Viết bộ test toàn ma trận 12 tổ hợp (`3 ngôn ngữ × 4 chặng`) trong `yl100MockExam.test.ts`. |
| **B** *(Phối hợp UI)* | Màn hình thi thử | `src/screens/MockTestScreen.ts` *(ghép gọn cùng `YL-042` & `YL-078`)* | 1. Gọi `buildMockExamBlueprint()` thay cho hàm nội bộ cũ.<br>2. Gắn `[data-mt-disclaimer]`, nhãn `Chặng 1..4` và nút gợi ý ôn phần kỹ năng yếu nhất ở màn kết quả. |
| **C** | Nội dung | *(Phối hợp dài hạn qua `DT2-036/043` & `YL-031/032`)* | Không chặn `YL-100`; khi `DT2-036/043` làm sạch template, bể câu tự nhiên cho `mockExamGenerator.ts` tự động giàu hơn. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl100MockExam.test.ts` vào regression gate sau khi đóng `YL-100`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Kiểm toàn ma trận 3 ngôn ngữ × 4 chặng = 12 đề thi thật (`yl100MockExam.test.ts`):**
   - 12/12 tổ hợp sinh ra **đúng 16 câu**, phân bổ chính xác **4 Nghe hiểu · 4 Từ vựng · 4 Ngữ pháp · 4 Đọc hiểu**.
   - **0 câu** có đáp án trùng nhãn (`uniqueLabels === options.length`) và **0 câu Nghe hiểu ZH** chứa 2 phương án đồng âm Pinyin.
   - **0 từ lặp** giữa Nghe hiểu, Từ vựng và Đọc hiểu trong cùng 1 đề thi (`uniqueSourceCount >= 12` trên 12 câu từ vựng/nghe/đọc).
   - **0 câu Đọc hiểu** khớp danh sách 8 khung template EN hoặc `会話で「...」をよく使います。` JA (nếu stage có đủ ≥ 4 câu tự nhiên).
2. **Kiểm an toàn độ tuổi (`ageBand = '7-11'`):** Sinh 20 seed đề Chặng 1 ZH và JA cho hồ sơ `7-11` → **0 lần** xuất hiện từ bị `ageContentGate` chặn (`男朋友`, `女朋友`, `酒`…).
3. **Kiểm minh bạch UI:** DOM `MockTestScreen` có `[data-mt-disclaimer]`, **0 chuỗi** `"ĐẠT CHỨNG NHẬN"` / `"Phòng Thi Thử Chuẩn"`, vẫn pass `domChaosAllScreens.test.ts` & `learnerSimulation300.test.ts`.
4. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-004` (`ageContentGate.ts` đang CHỜ NGHIỆM THU), `DT2-072/073` (ĐÃ ĐÓNG), `YL-003` (ĐÃ ĐÓNG).
- **Ghép thi công mượt nhất:** Tab B gộp phần UI của `YL-100` vào cùng lượt sửa `MockTestScreen.ts` của **`YL-042`** (`SPEC-YL-042`) và **`YL-078`** (`SPEC-YL-078`). Phần nâng độ phủ kho từ lên HSK4/CEFR/JLPT thật tiếp tục tách bạch tại `YL-031`/`YL-032` theo quyết định `D-09`/`D-10` của user.
