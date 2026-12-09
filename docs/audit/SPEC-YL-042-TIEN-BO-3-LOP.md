# ĐẶC TẢ KỸ THUẬT — `YL-042`: TÁCH TIẾN BỘ 3 LỚP ĐỘC LẬP & GỠ TOÀN BỘ NHÃN CHỨNG CHỈ GIẢ

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `02a96187`, sau `DT2-073` ĐÃ ĐÓNG và `DT2-074` đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-042`** (**P1 · ĐÃ XẢY RA** — `ACAD-15`, `BEH-06`, `BEH-07`, Quyết định thiết kế #10c).
- **Mã liên thông / xử lý đồng thời:** `YL-100` (P1 — bài thi thử lệch chuẩn kỳ thi thật HSK/JLPT/CEFR), `YL-127` (P2 — phụ huynh hiểu nhầm báo cáo tiến bộ của con).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 10 QĐ #10c: tiến bộ tách 3 lớp *đã học qua / đã kiểm chứng / can-do đã mở khoá*, cấm gộp 1 số; Koriat & Bjork 2005 về ảo giác tiến bộ).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-042`, `YL-100`, `YL-127`, **`D-09`** gỡ khẳng định HSK 4 dù chọn đường nào, **`D-10`** EN/JA không gán nhãn tương đương CEFR/JLPT khi chưa khoá chuẩn).
  - **Luật bất biến bắt buộc:**
    1. **Không gộp làm 1 con số duy nhất:** UI chính trên Hồ sơ, thanh bên và báo cáo phụ huynh phải trình bày **3 lớp độc lập**: (1) **Đã học qua** *(coverage)*, (2) **Đã kiểm chứng** *(verified — chỉ có giá trị khi có lượt kiểm tra/thi thử thực tế)*, và (3) **Mục tiêu Can-do** *(mô tả làm được gì bằng tiếng Việt đời thường)*.
    2. **Cấm tuyệt đối nhãn "Chứng nhận / Đạt HSK / Đạt CEFR / Đạt JLPT":** Tài khoản chưa từng làm bài kiểm chứng (`mockBestPct === 0`) tuyệt đối không hiển thị bất kỳ nhãn trình độ khảo thí nào (`HSK 1–4`, `A1–B2`, `N5–N3`) ở dạng đã đạt; kể cả khi đạt ≥ 70% thi thử nội bộ, chỉ ghi rõ **"Đạt mốc kiểm tra nội bộ Chặng N"** (không dùng từ `"Chứng nhận"` hay `"Chuẩn HSK/CEFR/JLPT"`).
    3. **Giữ tương thích ngược 100% với cổng regression `DT2-073` / `DT2-074`:** Các trường cũ `score` (`0..120`) và `certLabel` (bắt đầu bằng `"Tiến độ nội bộ · ..."`) trên `YubaoScoreSummary` vẫn được giữ để không gãy `wave2Cluster3Remaining.test.ts`, `domChaosAllScreens.test.ts:245`, `learnerSimulation300.test.ts:587`; nhưng trên giao diện người dùng, `score` chỉ còn vai trò chỉ số phụ tổng hợp nội bộ, nhường vị trí trung tâm cho 3 lớp độc lập.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Tồn đọng vi phạm `YL-042` / `YL-100` / `YL-127` |
|---|---|---|
| Engine tính điểm tiến bộ | `src/services/yubaoScore.ts:143-231` | 1. `YubaoScoreSummary` chỉ trả 1 số gộp `score` (`0..120 = stepPts + symPts + legPts + mockPts`), **chưa có 3 lớp độc lập** (`coverage`, `verified`, `canDo`).<br>2. `levelBand` (dòng 201–218) vẫn in thẳng `'Chặng 1 · HSK 1'` / `'Chặng 4 · HSK 4'` / `'Chặng 4 · B2'` / `'Chặng 4 · N3'` **ngay cả khi `mockBestPct === 0`** (chưa từng thi thử!). |
| Màn hình Hồ sơ | `src/screens/ProfileScreen.ts:166-188` | 1. Dòng 167: nút **`"Sao chép Chứng nhận"`**.<br>2. Dòng 171, 177, 183: in `levelBand` kèm chỉ số gộp `${score}/120`.<br>3. Dòng 174, 180, 186: vẫn in 3 badge **`"✓ Đạt Chứng nhận HSK (X%)"`**, **`"✓ Đạt Chứng nhận CEFR (X%)"`**, **`"✓ Đạt Chứng nhận JLPT (X%)"`** khi `mockBestPct >= 70`. |
| Màn hình Thi thử | `src/screens/MockTestScreen.ts:348-352, 390, 417` | 1. Dòng 348: **`"Phòng Thi Thử Chuẩn ${examName}"`**.<br>2. Dòng 351: **`"Đạt từ 70% trở lên để nhận Chứng nhận năng lực"`**.<br>3. Dòng 390: badge **`"ĐẠT CHỨNG NHẬN"`**.<br>4. Dòng 417: nút **`"Xem Chứng nhận Yubao Score"`**.<br>5. Không có dòng chú thích minh bạch đây là bài kiểm tra nội bộ theo chương trình Yubao (không thay thế kỳ thi khảo thí thật). |
| Màn hình Lộ trình ZH | `src/screens/LearningPathScreen.ts:661` | Dòng 661 ghi **`"Thi Thử Chứng Nhận Cấp ${stage.id} (HSK ${stage.id})"`** (và kiểm tương đương ở `LangPathScreen.ts` cho EN/JA). |
| Thanh bên ứng dụng | `src/components/AppShell.ts:325-340` | Hiển thị `Yubao Score · ${yScore.levelBand}` + thanh `score/120` gộp, chưa tách trạng thái đã học qua và trạng thái kiểm chứng. |
| Khu vực phụ huynh | `src/screens/ParentAreaScreen.ts:104-165` | Báo cáo tuần `DT2-006` đã bỏ XP/xếp hạng (điểm cộng lớn), nhưng chưa có khung 3 lớp giải thích cho phụ huynh rằng hoàn thành bài học không đồng nghĩa đạt chứng chỉ HSK/CEFR/JLPT (`YL-127`). |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Mở rộng `YubaoScoreSummary` tách 3 lớp độc lập (`src/services/yubaoScore.ts`)

```ts
export interface ProgressCoverageLayer {
  completedSteps: number;
  targetSteps: number;
  symbolsMastered: number;
  targetSymbols: number;
  legendaries: number;
  targetLegendaries: number;
  /** Tỉ lệ khối lượng chương trình đã học qua (0..100%). */
  coveragePct: number;
  /** Chặng lộ trình hiện tại theo khối lượng học (1..4). */
  currentStage: 1 | 2 | 3 | 4;
}

export interface ProgressVerifiedLayer {
  /** Chỉ true khi người học đã hoàn thành ít nhất 1 bài kiểm tra nội bộ (mockBestPct > 0). */
  hasVerifiedAttempt: boolean;
  /** True khi đạt mốc kiểm tra nội bộ >= 70%. */
  passedInternalBenchmark: boolean;
  mockBestPct: number;
  /** Chặng cao nhất đã vượt mốc >= 70% (lưu theo chặng trong mock-best store, null nếu chưa đạt). */
  verifiedStage: 1 | 2 | 3 | 4 | null;
  /** Nhãn trung thực: "Chưa kiểm chứng (chưa làm bài kiểm tra)" hoặc "Đã kiểm chứng nội bộ · Cao nhất X%". */
  statusLabelVi: string;
}

export interface ProgressCanDoLayer {
  /** Số mục tiêu năng lực thực tế (Can-do) đã mở khoá theo chặng đã hoàn thành (0..4). */
  unlockedCount: number;
  totalCount: 4;
  /** Mô tả đời thường bằng tiếng Việt cho phụ huynh/người học (không dùng mã chứng chỉ). */
  currentCanDoVi: string;
  items: { stage: 1 | 2 | 3 | 4; unlocked: boolean; descriptionVi: string }[];
}

export interface YubaoScoreSummary {
  lang: ActiveLanguage;
  /** Giữ tương thích ngược DT2-073/DT2-074 (chỉ số nội bộ phụ trợ 0..120). */
  score: number;
  /** Giữ tương thích ngược type; KHÔNG dùng để in nhãn chứng chỉ đã đạt trên UI. */
  cefrBand: 'A1' | 'A2' | 'B1' | 'B2';
  /**
   * SỬA CHẶT:
   * - Khi `mockBestPct === 0`: CHỈ trả `"Chặng N · Chưa kiểm chứng"` (0 chứa HSK/A1-B2/N5-N3!).
   * - Khi `mockBestPct > 0`: trả `"Chặng N · Kiểm tra nội bộ X%"` (0 tuyên bố chứng chỉ khảo thí).
   */
  levelBand: string;
  /** Giữ tương thích ngược DT2-073: `"Tiến độ nội bộ · Chặng N (Chương trình Yubao)"` (bỏ hẳn "(Mục tiêu HSK 4)" theo D-09/D-10). */
  certLabel: string;
  nextMilestone: number;
  mockBestPct: number;
  /** 3 LỚP TIẾN BỘ ĐỘC LẬP — BẮT BUỘC DÙNG ĐỂ RENDER UI (YL-042). */
  coverage: ProgressCoverageLayer;
  verified: ProgressVerifiedLayer;
  canDo: ProgressCanDoLayer;
}
```

**Bảng Can-do đời thường (4 chặng × 3 ngôn ngữ — 0 dùng tên kỳ thi HSK/CEFR/JLPT):**
- Ví dụ Tiếng Trung (`zh`):
  - Chặng 1 (`coveragePct >= 25%` hoặc `verifiedStage >= 1`): *"Chào hỏi, tự giới thiệu, hỏi giá và giao tiếp cơ bản hằng ngày."*
  - Chặng 2 (`>= 50%`): *"Kể chuyện sinh hoạt, đi lại, mua sắm và hỏi đường bằng câu ngắn."*
  - Chặng 3 (`>= 75%`): *"Trao đổi công việc/học tập quen thuộc và đọc đoạn văn ngắn."*
  - Chặng 4 (`>= 95%`): *"Diễn đạt quan điểm và đọc hiểu tình huống đa dạng theo chương trình Yubao."*
- Tương tự khai báo 4 mục Can-do tường minh cho `en` và `ja` trong hằng số `STAGE_CAN_DO_VI` đặt ngay tại `src/services/yubaoScore.ts`.
- **Mở rộng nhỏ ở `MockBestRecord` (tương thích ngược 100%):** giữ nguyên `zh?: number; en?: number; ja?: number;` và thêm trường tuỳ chọn `verifiedStages?: Partial<Record<ActiveLanguage, 1 | 2 | 3 | 4>>` (vẫn ký bởi `wrapSignedStore` của `DT2-072`/`DT2-073`).

### 2.2 Bản đồ sửa UI trên 5 màn hình (`Profile`, `MockTest`, `AppShell`, `LearningPath`/`LangPath`, `ParentArea`)

1. **`src/screens/ProfileScreen.ts`:**
   - Đổi tiêu đề khối từ `"Hồ sơ Năng lực & Yubao Score (0–120)"` → `"Tiến độ Học tập 3 Lớp (Nội bộ)"`.
   - Đổi nút `data-pr-copy-cert` từ `"Sao chép Chứng nhận"` → `"Sao chép Tóm tắt Tiến độ"` (bản text sao chép liệt kê tách bạch 3 lớp: Đã học qua X% · Kiểm chứng nội bộ Y% · Can-do Z/4 + câu miễn trừ trách nhiệm).
   - Xoá hoàn toàn 3 dòng badge `"✓ Đạt Chứng nhận HSK/CEFR/JLPT"` (`:174, :180, :186`).
   - Mỗi thẻ ngôn ngữ (ZH / EN / JA) hiển thị đúng **3 hàng độc lập** với `data-progress-layer="coverage" | "verified" | "cando"`:
     - **Lớp 1 · Đã học qua:** `${coverage.coveragePct}%` (`${completedSteps}/${targetSteps} bài · ${symbolsMastered}/${targetSymbols} ký tự/âm`).
     - **Lớp 2 · Đã kiểm chứng:** nếu `!verified.hasVerifiedAttempt` → `"Chưa làm bài kiểm tra nội bộ"` (màu trung tính); nếu có → `"Cao nhất ${verified.mockBestPct}%${verified.passedInternalBenchmark ? ' (Đạt mốc nội bộ ≥ 70%)' : ' (Cần ôn thêm)'}"`.
     - **Lớp 3 · Mục tiêu Can-do:** `${canDo.unlockedCount}/4 mốc` + câu mô tả đời thường `canDo.currentCanDoVi`.
   - Thêm dòng chú thích tĩnh dưới khung: *"Đây là thống kê tiến độ nội bộ theo chương trình Yubao Lang, không phải chứng chỉ khảo thí chính thức (HSK / CEFR / JLPT)."*
2. **`src/screens/MockTestScreen.ts` (`YL-042` + `YL-100`):**
   - Dòng 348: đổi `"Phòng Thi Thử Chuẩn ${examName}"` → `"Bài Kiểm Tra Tổng Hợp Nội Bộ · ${langLabel}"`.
   - Dòng 351: đổi `"nhận Chứng nhận năng lực"` → `"xác nhận mốc kiểm chứng nội bộ"`; thêm khối cảnh báo nhẹ `data-mt-disclaimer`: *"Bài kiểm tra nội bộ đánh giá mức độ nắm bài trong chương trình Yubao Lang — không thay thế kỳ thi chứng chỉ quốc tế HSK / CEFR / JLPT."*
   - Dòng 358: đổi nhãn nút chặng từ `HSK 1..4` / `A1..B2` / `N5..N3` sang **`Chặng 1`..`Chặng 4`** (theo đúng `D-09` & `D-10`).
   - Dòng 390: đổi `'ĐẠT CHỨNG NHẬN'` → `'ĐẠT MỐC KIỂM TRA NỘI BỘ'`.
   - Dòng 393: giữ nguyên cụm `"Yubao Score hiện tại: ..."` để tương thích 100% với `domChaosAllScreens.test.ts:245` & `learnerSimulation300.test.ts:587`, kèm dòng tách rõ 3 lớp.
   - Dòng 417: đổi `"Xem Chứng nhận Yubao Score"` → `"Xem Hồ sơ Tiến độ 3 Lớp"`.
   - Khi nộp bài đạt `>= 70%`, truyền `stage` vào `saveMockBestScore(lang, pct, stage)` để ghi nhận `verifiedStage`.
3. **`src/components/AppShell.ts`:**
   - Tại thẻ tiến độ thanh bên (`:325-340`), hiển thị tách bạch **Đã học qua (`coverage.coveragePct%`)** và **Kiểm chứng (`Chưa kiểm tra` hoặc `Cao nhất X%`)** thay vì chỉ 1 thanh gộp `score/120` + `HSK N`.
4. **`src/screens/LearningPathScreen.ts` (:661) & `src/screens/LangPathScreen.ts`:**
   - Đổi `"Thi Thử Chứng Nhận Cấp ${stage.id} (HSK ${stage.id})"` → `"Kiểm Tra Tổng Hợp Nội Bộ · Chặng ${stage.id}"`.
5. **`src/screens/ParentAreaScreen.ts` (`YL-127`):**
   - Trong báo cáo tuần của phụ huynh (`renderReportCardHtml`), thêm dòng tóm tắt 3 lớp bằng ngôn ngữ đời thường (Đã học qua X% · Kiểm tra nội bộ · Can-do con làm được) kèm ghi chú tường minh: *"Hoàn thành bài học là khối lượng con đã luyện trong app, không phải chứng chỉ thi HSK/JLPT/CEFR."*

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Phối hợp engine)* | Tầng dữ liệu tiến bộ | `src/services/yubaoScore.ts`, `src/services/wave2Cluster3Remaining.test.ts` *(kiểm không vỡ)* | 1. Mở rộng `YubaoScoreSummary` thêm 3 đối tượng độc lập `coverage`, `verified`, `canDo` + `STAGE_CAN_DO_VI`.<br>2. Sửa `levelBand` và `certLabel` không gắn nhãn `HSK/CEFR/JLPT` ở dạng đã đạt khi `mockBestPct === 0` (và gỡ khẳng định `HSK 4` theo `D-09`/`D-10`).<br>3. Mở rộng `saveMockBestScore(lang, pct, stage?)` ghi thêm `verifiedStages` tương thích ngược `MockBestRecord`. |
| **B** *(Chủ UI)* | Màn hình hiển thị | `src/screens/ProfileScreen.ts`, `src/screens/MockTestScreen.ts`, `src/components/AppShell.ts`, `src/screens/LearningPathScreen.ts`, `src/screens/LangPathScreen.ts`, `src/screens/ParentAreaScreen.ts`, `src/services/yl042ThreeLayerProgress.test.ts` *(mới)* | 1. Gỡ sạch mọi chuỗi `"Chứng nhận"` và badge `"Đạt Chứng nhận HSK/CEFR/JLPT"` trên 5 màn hình.<br>2. Render đủ 3 khối `data-progress-layer="coverage" \| "verified" \| "cando"` trên `ProfileScreen`, tách 2 dòng trên `AppShell`, gắn disclaimer nội bộ trên `MockTestScreen` (`YL-100`) và chú thích phụ huynh trên `ParentAreaScreen` (`YL-127`).<br>3. Viết test tự động `yl042ThreeLayerProgress.test.ts`. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Kiểm soát không tái xuất hiện từ `"Đạt Chứng nhận"` trong `src/screens/` và `src/components/` sau khi đóng `YL-042`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Test tĩnh chống nhãn chứng chỉ giả:** Quét toàn bộ `src/screens/` và `src/components/` cho regex `/Đạt Chứng nhận|Sao chép Chứng nhận|Xem Chứng nhận|Thi Thử Chứng Nhận|Phòng Thi Thử Chuẩn/i` → **đúng 0 kết quả**.
2. **Test đơn vị 3 lớp độc lập (`yl042ThreeLayerProgress.test.ts`):**
   - Tài khoản hoàn thành 100% bài học (`completedSteps = targetSteps`) nhưng `mockBestPct = 0`:
     - `coverage.coveragePct === 100`
     - `verified.hasVerifiedAttempt === false` và `verified.verifiedStage === null`
     - `levelBand` chứa `"Chưa kiểm chứng"` và **KHÔNG** khớp `/HSK\s*[1-4]|CEFR|A[12]|B[12]|JLPT|N[3-5]/i`.
   - Tài khoản làm bài kiểm tra đạt `80%` ở Chặng 2:
     - `verified.hasVerifiedAttempt === true`, `verified.passedInternalBenchmark === true`, `verified.verifiedStage === 2`.
3. **Test DOM 5 màn hình:**
   - `ProfileScreen`: tồn tại đủ 3×3 = **9 phần tử** `[data-progress-layer="coverage" | "verified" | "cando"]` cho 3 ngôn ngữ ZH/EN/JA; 0 chuỗi `"Đạt Chứng nhận"`.
   - `MockTestScreen` (setup + result): hiển thị `[data-mt-disclaimer]` giải thích kiểm tra nội bộ; nút chọn chặng hiển thị `Chặng 1..4`; vẫn giữ `"Yubao Score hiện tại"` để không vỡ test hồi quy cũ.
   - `ParentAreaScreen`: báo cáo tuần chứa rõ câu chú thích không phải chứng chỉ khảo thí (`YL-127`).
4. **Không vỡ test cũ:** `wave2Cluster3Remaining.test.ts` (`DT2-073/074`), `domChaosAllScreens.test.ts`, `learnerSimulation300.test.ts`, `tsc --noEmit`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-073` (ĐÃ ĐÓNG), `DT2-072` (chữ ký `mock-best` ĐÃ ĐÓNG), `DT2-006` (báo cáo phụ huynh đang CHỜ NGHIỆM THU), `DT2-074` (mẫu số khóa thật đang CHỜ NGHIỆM THU).
- **Khép đồng thời khi hoàn tất đặc tả này:** Đóng luôn **`YL-042`**, phần UI/nhãn của **`YL-100`**, và **`YL-127`**. *(Phần kho từ vựng thật của `YL-031`/`YL-032` tiếp tục theo quyết định `D-09`/`D-10` của user mà không bị nhãn giả làm sai lệch kỳ vọng người học trong thời gian chờ.)*
