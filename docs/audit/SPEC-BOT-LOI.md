# ĐẶC TẢ KỸ THUẬT — NHÓM 2: BOT THEO DÕI LỖI NGƯỜI HỌC 3 GIAI ĐOẠN (`YL-145` / `YL-146` / `YL-147`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`b4abeaad`) · **Cập nhật đồng bộ Lượt N-3:** 09/12/2026 (tại commit `1f73ed04`).
- **Tóm tắt thay đổi so với bản gốc (Lượt N-3):**
  1. **Trạng thái nền đã nâng cấp:** `YL-050` đã **`ĐÃ ĐÓNG`**; `YL-084` (`d04ce6b7`), `YL-140` (`3af24447`/`a21a2dcc`), `YL-141` (`e88b14e5`/`29561788`), `YL-026` (`c145db8d`), `YL-105` (`1f1fe34e`), `YL-153` (`606ad899`) đã hạ cánh trên cây.
  2. **Tái sử dụng cờ khoá trẻ em có sẵn (`YL-146`):** `src/services/ageBandPolicy.ts:68-132` (`a21a2dcc`) **đã có sẵn trường `allowAnonymousTelemetry: false`** cho mọi nhóm tuổi (`4-6`/`7-11` khoá cứng) — `YL-146` đọc trực tiếp trường này thay vì tạo cờ trùng lặp.
  3. **Bảo toàn schema `db.ts` mới khi lên `version: 2` (`YL-145`):** `SettingsRecord` hiện đã có thêm `privacyPolicyVersion` & `privacyConsentAt` (`a21a2dcc`), và `db.ts` đã có `isUsingMemoryFallbackDb()` + `safeDbPut` quota rescue (`YL-084` `d04ce6b7`) — mọi thao tác ghi `attemptLog` phải đi qua cơ chế bắt `QuotaExceededError` này.
  4. **Bố cục summary (`YL-145`):** `DuoLessonScreen` & `LangLessonScreen` hiện đã gắn `FreeProductionCard` (`YL-153`) ở màn tổng kết bài — `SessionDiagnosticSummary.ts` đặt gọn phía trên/cạnh `FreeProductionCard`, không ghi đè container `[data-yl153-free-prod-host]`.
- **Phạm vi mã:**
  - `YL-145` — Bot GĐ1: nhật ký sự kiện (`attemptLog`) + bộ phân loại lỗi 4 tầng theo `diagTag` + bảng sau buổi học (tối đa 3 điểm yếu) + drill đích danh.
  - `YL-146` — Bot GĐ2: hồ sơ điểm yếu dài hạn 4 trạng thái + đồng bộ tài khoản & tổng hợp ẩn danh opt-in tách biệt (`D-02`) + nén sự kiện thô sau 90 ngày (`D-05`) + báo cáo bất thường nội dung (`p < 0,01`, ≥ 30 lượt, ≥ 10 người).
  - `YL-147` — Bot GĐ3: đón sự kiện nói/F0 theo từng âm tiết từ Module Thanh Điệu (`YL-144`) vào cùng hồ sơ lỗi chung *(phụ thuộc cứng sửa mic `YL-012` và tập hiệu chuẩn `D-08`)*.
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`, không thiết kế ngược lại):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 9 thiết kế bot, Mục 12.3 đối chiếu code thật).
  - `docs/audit/SO-LOI-DOT-1.md` (Mục B2 `YL-145…YL-147`, Mục C `D-01 → D-06`, `D-08`, `D-13`).
  - **Các luật bất biến bắt buộc:**
    1. **Phạm vi ưu tiên GĐ1 (`D-01`):** thiết kế schema dùng chung cho 3 ngôn ngữ (`zh` / `en` / `ja`), trong đó **Tiếng Trung phân loại sâu đủ 6 trục** (ma trận thanh 4×4 + biến điệu, âm đầu, vần, mặt chữ, từ vựng, ngữ pháp), **Anh & Nhật phủ cơ bản ở GĐ1** rồi mở sâu dần (không chặn GĐ1 vì thiếu phân loại chi tiết EN/JA).
    2. **Đồng bộ tài khoản & tổng hợp ẩn danh tách làm 2 opt-in độc lập (`D-02`, `YL-137`, `DT2-001`):** đồng bộ hồ sơ cá nhân theo tài khoản là 1 công tắc; gửi thống kê ẩn danh đóng góp phát hiện câu hỏi hỏng là **1 công tắc opt-in riêng (mặc định TẮT, và CẤM bật cho hồ sơ trẻ em `isChildAgeBand === true` theo `DT2-001` / `YL-140` / `YL-141`)**; ngưỡng chống tái định danh **≥ 10 người học phân biệt/mục**; **không bao giờ gửi đáp án gõ nguyên văn** lên tầng tổng hợp.
    3. **Trần hiển thị sau buổi học (`D-03`):** bảng sau buổi học hiển thị **tối đa 3 điểm yếu** (tránh quá tải nhận thức), mỗi điểm có ví dụ thật của chính người học + 1 câu giải thích không thuật ngữ (sinh từ mẫu câu cố định theo mã lỗi, **không dùng AI viết tự do**).
    4. **Ghi sự kiện nói ở GĐ1 (`D-04`):** nếu ghi sự kiện nói qua Web Speech ASR ở GĐ1 thì **chỉ ghi dạng thô gắn cờ `confidenceTier: 'low-asr-unverified'`**, **CẤM TUYỆT ĐỐI** suy mã lỗi thanh điệu từ ASR ở mọi giai đoạn.
    5. **Vòng đời lưu trữ 90 ngày (`D-05`):** sự kiện thô trong `attemptLog` chỉ giữ tối đa **90 ngày** (theo `trustedClock`), sau 90 ngày tự động gộp (rollup) vào bảng tổng hợp theo mã lỗi/tháng rồi dọn bản ghi thô để tránh phình IndexedDB (`YL-084`).
    6. **Báo cáo bất thường nội dung (`D-06`):** GĐ2 xuất dạng **file JSON/Markdown định kỳ** (chạy bằng script QA/audit của Khối C/K), chưa cần dựng màn hình quản trị web phức tạp.
    7. **Luật sạch dữ liệu (`YL-001`, `YL-004`, `YL-005`, `YL-006`):** sai do mục chưa dạy (`untaught: true` hoặc `diagTag === 'untaught-distractor'`), lượt làm lại sau khi đã xem đáp án (`seenAnswer: true`), và mục đang bị gắn cờ đỏ nội dung hỏng (`flaggedContent: true`) **KHÔNG BAO GIỜ** tính là lỗi người học.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí trong code hiện hành | Hiện trạng đo thật | Khoảng trống cần xây |
|---|---|---|---|
| Gắn thẻ chẩn đoán nhiễu (`YL-004`, ĐÃ ĐÓNG) | `src/services/distractorDiagnostics.ts:15-56` | Đã phủ đủ 15 `VALID_DIAG_TAGS` (`untaught-distractor`, `homophone`, `tone-only`, `initial-only`, `final-only`, `lookalike-char`, `keigo-register`, `antonym`, `near-synonym`, `grammar-form`, `same-radical`, `same-topic`, `same-pos`, `same-length`, `same-stage`) + hàm suy mã 4 tầng. | Nối thêm bộ phân loại lỗi gõ/viết từ diff ký tự (`YL-033`/`YL-034`) và luật chẩn đoán chéo kỹ năng (nghe vs đọc, nhận diện vs sản xuất). |
| Điểm cắm sự kiện phiên học | `src/screens/DuoLessonScreen.ts:651-822` & `src/screens/LangLessonScreen.ts:576-720` | **ĐÃ SẴN 2 ĐIỂM CẮM DUY NHẤT** chảy đủ `(ok, chosen, diagTag, diagCode, untaught, seenAnswer, isRetry, sourceWord, kind)` xuống `recordBrainAttempt`, `recordMistake` / `recordLangMistake`, `recordMistakeInFsrs`. | Chưa phát sự kiện sang `appendAttemptEvent()` lưu vào IndexedDB `attemptLog` và chưa ghi `sessionId` + `predictedP` + `responseMs`. |
| Động cơ IRT (`DT2-064`, ĐÃ ĐÓNG; `YL-006`, CHỜ NGHIỆM THU) | `src/services/yubaoBrain.ts:37-106, 167-220` | Đã tách `itemBetaMap`, `BrainExclusionReason` (`untaught`, `system-error`, `seen-answer-retry`, `ungraded-speaking`), tính `predictedP = 1 / (1 + e^(-(θ - β)))`. Nhưng sau khi cập nhật `theta`, **mọi chi tiết từng lượt làm bài bị vứt bỏ**. | Xuất `predictedP` trước khi cập nhật `theta` để đóng gói vào bản ghi `attemptLog`. |
| Ngân hàng lỗi (`DT2-079`, ĐÃ ĐÓNG) | `src/services/mistakeBank.ts:14-116` & `src/services/langProgressStore.ts:28-88` | Đã có `misses`, `missTimestamps`, `sessionDates`, `diagCounts`, và hàm `isConfirmedZhDiagnosticMistake` / `isConfirmedLangDiagnosticMistake` (ngưỡng `≥ 3 lần sai qua ≥ 2 buổi`, giãn cách 30 phút). Tuy nhiên mới ở mức **từng từ** (cap 80 mục trong `localStorage`), chưa gộp theo **mã lỗi 4 tầng**, chưa có tỉ lệ sai `≥ 40%` (vì không đếm lượt đúng cùng mã!), và chưa có 4 trạng thái dài hạn. | Nâng cấp sang `weaknessProfile` gom theo `diagCode` có đủ mẫu số `totalAttempts` để tính tỉ lệ `≥ 40%` và chuyển đổi 4 trạng thái. |
| IndexedDB schema | `src/services/db.ts:120-214` | `yubao-lang-db-v1` version `1` hiện chỉ có 3 object stores: `cards`, `progress`, `settings`. | Nâng cấp schema sạch sang `version: 2` thêm 2 object stores: `attemptLog` (có index `byTs`, `bySession`, `byDiagCode`, `byScope`) và `weaknessProfile` (có index `byScope`, `byStatus`), kèm hỗ trợ đồng bộ trong `createMemoryFallbackDb()`. |
| Bảng tổng kết sau buổi học | `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts` | Màn hình hoàn thành bài mới chỉ hiện XP, Ngọc, độ chính xác tổng `%` — **chưa có bảng chẩn đoán ≤ 3 điểm vấp**, ví dụ thật, mục "Đã tiến bộ", nút "Drill đích danh" hay lưu ý hành vi. | Xây component dùng chung `SessionDiagnosticSummary.ts`. |
| Đồng bộ đám mây (`DT2-053/057/075`, ĐÃ ĐÓNG) | `src/services/authService.ts` & `firestore.rules` | Đã có `backup_v3` + CRDT merge + phân vùng theo `uid` (`getActiveAccountScope()`). | Mở rộng `backup_v3` kèm tóm tắt `weaknessProfile` (không đẩy nguyên mảng sự kiện thô để giữ gọn dưới trần 512 KB Firestore!) + tách opt-in tổng hợp ẩn danh `telemetryOptIn`. |

---

## 2. Đặc tả Giai đoạn 1 (`YL-145`) — Nhật ký sự kiện + Phân loại + Bảng sau buổi học + Drill đích danh

### 2.1 Nâng cấp IndexedDB `version: 2` & Schema `attemptLog` (`src/services/db.ts`)
Nâng `openDB<YubaoLangDb>('yubao-lang-db-v1', 2, { upgrade(db, oldVersion) { ... } })` giữ nguyên toàn bộ dữ liệu `cards` / `progress` / `settings` của v1 và tạo thêm 2 store:

```ts
export type AttemptConfidenceTier = 'verified' | 'low-asr-unverified' | 'f0-calibrated';

export interface AttemptLogRecord {
  /** Khóa chính tự sinh monotonic: `${tsMs}_${seq}` hoặc UUID ngắn. */
  id: string;
  /** Phạm vi tài khoản (`guest` hoặc `u:<uid>`) để cô lập tài khoản trên cùng máy (DT2-075). */
  scope: string;
  /** Mốc thời gian tin cậy (ms UTC từ `getTrustedNowMs()` — DT2-070). */
  ts: number;
  /** Ngày tin cậy `YYYY-MM-DD` (từ `getTrustedIsoDate()`). */
  dayKey: string;
  sessionId: string;
  lang: ActiveLanguage;
  itemId: string;
  wordId?: string;
  /** Dạng bài (`listen-meaning`, `tone-pair`, `word-bank`, `translate-zh-vi`, `quick-speak`...). */
  kind: string;
  skill: BrainSkill;
  /** Giá trị lựa chọn chuẩn hóa (KHÔNG lưu chuỗi gõ tự do nhạy cảm khi xuất ẩn danh). */
  chosen: string;
  expected: string;
  correct: boolean;
  /** Thời gian phản hồi (ms) phục vụ lưu ý hành vi (vd bấm < 800ms ở bài nghe). */
  responseMs?: number;
  /** Thẻ quan hệ đáp án nhiễu từ YL-004. */
  diagTag?: DistractorRelationTag;
  /** Mã lỗi 4 tầng `lang.skill.group.detail` (vd `zh.listen.tone.3->2`). */
  diagCode?: string;
  /** Cờ sai do mục chưa dạy (YL-001/004) — KHÔNG BAO GIỜ tính là lỗi người học. */
  untaught: boolean;
  /** Cờ lượt làm lại sau khi đã xem đáp án (YL-005) — loại khỏi thống kê lỗi thật. */
  seenAnswerRetry: boolean;
  /** Cờ câu hỏi đang bị hệ thống gắn cờ đỏ nội dung hỏng (YL-146) — treo trọng số lỗi. */
  flaggedContent?: boolean;
  /** Xác suất làm đúng dự đoán của IRT `P(θ, β)` TRƯỚC khi làm câu này. */
  predictedP: number;
  /** Độ tin cậy nguồn đo (D-04: ASR ở GĐ1 bắt buộc 'low-asr-unverified'). */
  confidenceTier: AttemptConfidenceTier;
  /** Dữ liệu trích yếu để hiển thị ví dụ thật trong bảng sau buổi học (chỉ nằm cục bộ). */
  promptPreview?: string;
  /** Chỉ điền ở GĐ3 (YL-147) khi có đặc trưng F0 số hóa. */
  f0Meta?: {
    syllableIndex: number;
    expectedSurfaceTone: 1 | 2 | 3 | 4 | 5;
    predictedTone: 1 | 2 | 3 | 4 | 5 | null;
    measurability: string;
  };
}
```

### 2.2 Bộ phân loại lỗi 4 tầng & luật chẩn đoán chéo (`src/services/errorClassifier.ts`)
Mã lỗi chuẩn 4 tầng: **`<lang>.<skill>.<group>.<detail>`**

1. **Tiếng Trung (`zh` — sâu theo `D-01`):**
   - Thanh điệu nghe: `zh.listen.tone.<exp>-><got>` (từ `tone-only` + `diagDetail`, vd `zh.listen.tone.3->2`, `zh.listen.tone.2-3->3-2`) và biến điệu `zh.listen.sandhi.3+3` / `zh.listen.sandhi.bu` / `zh.listen.sandhi.yi`.
   - Âm đầu / vần: `zh.listen.initial.<pair>` (`zh-ch`, `z-c`, `n-l`, `j-q`), `zh.listen.final.<pair>` (`an-ang`, `in-ing`, `u-v`).
   - Mặt chữ: `zh.read.hanzi.lookalike`, `zh.read.hanzi.homophone`, `zh.read.hanzi.radical`, `zh.write.hanzi.stroke`.
   - Từ vựng & ngữ pháp: `zh.read.vocab.near-synonym`, `zh.read.vocab.same-topic`, `zh.write.grammar.<point>` (`de`, `zai`, `shi-hen`, `bi`, `ba`, `bei`), `zh.write.tone.<exp>-><got>` (từ `gradePinyinTwoLayer` `YL-007`).
   - **Cấm tuyệt đối:** nếu `skill === 'speak'` và `confidenceTier === 'low-asr-unverified'` → **KHÔNG BAO GIỜ** gán nhóm `tone` (chỉ gán `zh.speak.asr.raw-mismatch` để theo dõi thô theo `D-04`, không hiển thị như lỗi thanh điệu!).
2. **Tiếng Anh & Tiếng Nhật (`en` / `ja` — cơ bản GĐ1 theo `D-01`):**
   - `en.listen.phoneme.general`, `en.read.vocab.<diagTag>`, `en.write.spelling.typo`, `en.write.grammar.<diagTag>`.
   - `ja.read.kana.<diagTag>`, `ja.read.kanji.reading`, `ja.read.grammar.particle`, `ja.read.vocab.<diagTag>`.
3. **Luật phân biệt chéo kỹ năng (chạy trên cửa sổ 14 ngày theo `wordId`):**
   - Cùng `wordId`: **sai bài `listen` NHƯNG đúng bài `read` (≥ 1 lần)** → phân loại thành **lỗi nghe giải mã** (`*.listen.decode.*`), không gán lỗi chưa thuộc nghĩa.
   - Cùng `wordId`: **sai cả `listen` lẫn `read`** → gán **chưa nhớ từ** (`*.vocab.unretained`), đẩy thẳng ưu tiên vào thẻ FSRS (`Rating.Again`).
   - Cùng `wordId`: **đúng trắc nghiệm (`read`/`listen`) NHƯNG sai gõ/xếp câu (`write`)** → gán **chưa sản xuất chủ động được** (`*.write.production-gap`).
   - **Bất biến lọc sạch:** bỏ qua 100% bản ghi có `untaught === true || seenAnswerRetry === true || flaggedContent === true` khi tính lỗi người học (riêng `untaught === true` chỉ cộng vào bộ đếm nội bộ `systemLeakageCount` để kiểm soát chất lượng lộ trình).
4. **Ngưỡng "Điểm yếu thật" (`isConfirmedWeakness`):**
   - Gộp tất cả sự kiện hợp lệ theo `diagCode` (không tính sự kiện `untaught`/`seenAnswerRetry`/`flaggedContent`/`low-asr-unverified`):
   - Điều kiện để 1 `diagCode` được xác nhận là **điểm yếu thật**:
     - Số lần sai `wrongCount >= 3`, **VÀ**
     - Xuất hiện qua **≥ 2 buổi học phân biệt** (`distinctSessionIds.size >= 2` với khoảng cách giữa 2 mốc tối thiểu 30 phút hoặc khác `dayKey`), **VÀ**
     - Tỉ lệ sai `wrongCount / totalAttempts >= 0.40` *(hoặc tái sai sau khi đã có chuỗi ≥ 2 lần đúng ở buổi trước)*.

### 2.3 Bảng chẩn đoán sau buổi học (`src/components/SessionDiagnosticSummary.ts`) & Drill đích danh
Hiển thị ngay trên màn hình hoàn thành bài của `DuoLessonScreen.ts` và `LangLessonScreen.ts`:
1. **Dòng tổng quan:** thời lượng buổi học, số câu làm, tỉ lệ đúng lần đầu (tách riêng lượt làm lại sau xem đáp án).
2. **Khối "Điểm cần chú ý" — TRẦN CỨNG TỐI ĐA 3 ĐIỂM (`D-03`):**
   - Ưu tiên xếp hạng: điểm yếu đã xác nhận (`≥ 3 lần / ≥ 2 buổi / ≥ 40%`) vừa tái xuất trong phiên > mã lỗi xuất hiện ≥ 2 lần ngay trong phiên. Nếu không có điểm vấp nào đủ ngưỡng → ẩn khối này (khen ngắn gọn, không bới lỗi!).
   - Mỗi điểm yếu hiển thị đúng 3 mảnh gọn nhẹ:
     - **Tên lỗi đời thường** (từ bảng mẫu cố định `DIAG_CODE_TEMPLATES`, không thuật ngữ học thuật — vd *"Dễ nhầm Thanh 2 và Thanh 3 khi nghe"* thay vì *"tone-only 3→2"*).
     - **Ví dụ thật của chính người học trong buổi vừa rồi:** *"Ở câu `买东西`, bạn chọn `mài` (bán), đáp án đúng là `mǎi` (mua)."*
     - **1 câu mẹo ngắn cố định (≤ 25 từ)** từ `DIAG_CODE_TEMPLATES` (**không gọi LLM sinh văn tự do**).
3. **Khối "Đã tiến bộ":** liệt kê tối đa 2 mã lỗi/từ từng yếu ở các buổi trước mà buổi này người học làm đúng 100% lần đầu.
4. **Danh sách ôn tự sinh + nút `"Luyện nhanh 3 phút đúng điểm vấp"` (Drill đích danh):**
   - Nút 1 chạm mở phiên drill 5–6 câu (`mode: 'targeted-drill'`, truyền `targetDiagCode`), sinh câu hỏi **100% trong `taught_set`** nhắm đúng `diagCode` đó (vd `zh.listen.tone.3->2` → sinh 5 câu cặp tối thiểu & nhận diện thanh 2–3; `zh.read.hanzi.lookalike` → sinh câu phân biệt cặp chữ gần hình đã học); đồng thời gắn tag ưu tiên vào hàng đợi FSRS (`YL-050`).
5. **Lưu ý hành vi (tối đa 2 dòng):** phát hiện bằng luật số học thuần — (a) bấm chọn < 900ms ở ≥ 3 câu nghe bị sai (*"Bạn hay bấm khá nhanh trước khi nghe hết câu — thử nghe trọn câu 1 lượt rồi chọn nhé"*), (b) mở gợi ý sớm liên tục ≥ 3 câu.

---

## 3. Đặc tả Giai đoạn 2 (`YL-146`) — Hồ sơ dài hạn + Đồng bộ/Tổng hợp ẩn danh (`D-02`) + Nén 90 ngày (`D-05`)

### 3.1 Hồ sơ điểm yếu dài hạn 4 trạng thái (`weaknessProfile` store trong IndexedDB)
```ts
export type WeaknessStatus = 'new' | 'persistent' | 'improving' | 'resolved';

export interface WeaknessProfileRecord {
  /** Khóa chính: `${scope}::${diagCode}`. */
  key: string;
  scope: string;
  lang: ActiveLanguage;
  diagCode: string;
  status: WeaknessStatus;
  totalAttempts: number;
  totalWrong: number;
  /** Mốc thời gian của các buổi học có mắc lỗi (tối đa 20 sessionId gần nhất). */
  wrongSessionIds: string[];
  /** Số buổi học phân biệt liên tiếp gần nhất làm ĐÚNG 100% mã lỗi này (dùng để chuyển sang 'resolved'). */
  cleanSessionStreak: number;
  recentAttemptsWindow: Array<{ ts: number; sessionId: string; ok: boolean }>; // trượt 10 lượt gần nhất
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt?: string;
}
```
**Máy trạng thái xác định bằng tiêu chí số (không mơ hồ):**
- **`new`:** vừa đạt ngưỡng xác nhận lần đầu (`totalWrong >= 3`, `wrongSessionIds.length >= 2`, tỉ lệ sai `>= 40%`).
- **`persistent`:** đã ở trạng thái `new` hoặc `improving` nhưng vẫn tiếp tục sai ở **≥ 4 buổi phân biệt** hoặc tỉ lệ sai trong 10 lượt gần nhất vẫn `>= 40%`.
- **`improving`:** tỉ lệ sai trong cửa sổ 10 lượt gần nhất giảm xuống `< 30%` và có `cleanSessionStreak === 1` (đã làm đúng trọn vẹn 1 buổi mới).
- **`resolved`:** đạt **`cleanSessionStreak >= 2`** (làm đúng 100% ở **2 buổi học phân biệt liên tiếp** sau lần sai cuối). Nếu về sau tái sai ở 1 buổi mới → mở lại trạng thái `'new'` (ghi `resolvedAt = undefined`).

### 3.2 Chính sách giữ sự kiện thô 90 ngày rồi gộp (`D-05`)
- Module `src/services/attemptLogCompactor.ts` chạy tự động tối đa 1 lần/ngày lúc rảnh (sau khi app khởi động 5 giây hoặc khi mở `#/profile`, dùng `getTrustedNowMs()`):
  1. Truy vấn các bản ghi `attemptLog` có `ts < nowMs - 90 * 86_400_000`.
  2. Cộng dồn vào bản ghi tổng hợp theo tháng (`monthlyRollups` lưu gọn trong `weaknessProfile` hoặc bản ghi `rollup:YYYY-MM` dạng `{ lang, diagCode, attempts, wrong, untaughtCount }`, **xoá sạch `chosen`, `promptPreview`, `itemId` chi tiết**).
  3. Xoá vĩnh viễn các bản ghi `attemptLog` quá 90 ngày trong 1 transaction IndexedDB.
  4. Giới hạn an toàn phụ: nếu tổng số bản ghi thô trong 90 ngày vượt 15.000 dòng (người học cực nặng), nén sớm các bản ghi cũ nhất giữ lại 10.000 dòng gần nhất → không bao giờ làm đầy quota (`YL-084`).

### 3.3 Đồng bộ tài khoản & Tổng hợp ẩn danh opt-in tách biệt (`D-02`, `YL-137`, `DT2-001`)
1. **Công tắc 1 — Đồng bộ tài khoản (`backup_v3` trong `authService.ts`):**
   - Chỉ đồng bộ **`weaknessProfile`** (tóm tắt ~20–60 mã lỗi, < 8 KB) + **`monthlyRollups`** vào `LangCloudBackup` (merge CRDT cộng dồn `totalAttempts`/`totalWrong` theo thiết bị hoặc giữ mốc mới nhất, tuyệt đối không đẩy hàng nghìn dòng `attemptLog` thô lên Firestore để giữ kích thước dưới trần 512 KB của `DT2-053`).
   - Không bao giờ đồng bộ chuỗi gõ tự do của người học.
2. **Công tắc 2 — Tổng hợp ẩn danh đóng góp phát hiện câu hỏi hỏng (`anonymousContentTelemetryOptIn` — TÁCH RIÊNG HOÀN TOÀN):**
   - **Mặc định `false` (TẮT)** với mọi tài khoản mới.
   - **KHOÁ CỨNG `false` (không cho bật)** đối với mọi hồ sơ trẻ em (`isChildAgeBand(resolveEffectiveAgeBand(settings)) === true` — tuân thủ `DT2-001`, `YL-140`, `YL-141`).
   - Khi người lớn chủ động bật opt-in trong Cài đặt (`#/profile`): app chỉ gửi định kỳ gói tổng hợp **hoàn toàn phi định danh** (không có `uid`, không email, không tên, không IP lưu kèm, không đáp án gõ tự do — chỉ có `{ bucketDay, itemId, kind, lang, attempts, wrong, predictedPSum, diagTagCounts, cohortHash }`).
3. **Góc nhìn phát hiện bất thường nội dung & báo cáo định kỳ (`D-06`):**
   - Script `scripts/generate-content-anomaly-report.mjs` chạy trên kho tổng hợp ẩn danh, chỉ xử lý các `itemId` đạt **ngưỡng chống tái định danh & đủ cỡ mẫu: `distinctLearners >= 10` VÀ `totalAttempts >= 30`** (`YL-137` — mọi `itemId` có `< 10` người học bị loại bỏ ngay từ bước truy vấn, không xuất ra báo cáo!).
   - Tính tỉ lệ sai quan sát $\hat{e} = \text{wrong} / N$ so với tỉ lệ sai kỳ vọng IRT $\bar{e}_{\text{IRT}} = 1 - \frac{1}{N}\sum \text{predictedP}$, dùng kiểm định nhị thức một phía (hoặc z-test với hiệu chỉnh liên tục):
     - **Gắn cờ đỏ (`RED_FLAG`)** khi $\hat{e} > \bar{e}_{\text{IRT}} + 0.15$ **VÀ** $p < 0.01$ (kèm phân rã `diagTagCounts` để chỉ đích danh "audio hỏng / đa đáp án / đề mờ nghĩa").
   - **Cơ chế bảo vệ người học (treo trọng số):** danh sách `flaggedItemIds` từ báo cáo được đóng gói vào `content/flagged-items.json` (tải kèm bundle); khi người học làm câu thuộc `flaggedItemIds`, `attemptLog` tự gắn `flaggedContent: true` → **treo trọng số, không hạ `theta` và không tính lỗi vào `weaknessProfile` của người học** cho tới khi Khối C sửa xong câu hỏi!
   - Đầu ra báo cáo (`D-06`): xuất file `docs/audit/content-anomaly-YYYY-MM-DD.md` + `.json` định kỳ.

---

## 4. Đặc tả Giai đoạn 3 (`YL-147`) — Đón sự kiện nói/F0 vào hồ sơ lỗi chung

> **ĐIỀU KIỆN TIÊN QUYẾT CỨNG:**
> 1. **`YL-012` (sửa mic iOS bằng AudioWorklet + kiểm lặng sớm + `interrupted` + level meter) đã ĐÃ ĐÓNG và nghiệm thu iPhone thật.**
> 2. **`YL-144` (Module Thanh Điệu GĐ3) đã vượt cổng hiệu chuẩn `D-08` (≥ 300 bản thu người Việt chấm tay, Holdout accuracy ≥ 85%, sai khẳng định ≤ 8%) và được Gaia duyệt bật `ENABLE_AUTO_F0_TONE_GRADING = true`.**

### 4.1 Luồng tích hợp từ `toneF0Grader.ts` sang `attemptLog` & `weaknessProfile`
- Khi `UtteranceToneGradeReport.graded === true` (từ `YL-144`):
  - Với mỗi âm tiết `s` trong `report.syllables`:
    - Nếu `s.verdict === 'uncertain'`: ghi sự kiện `attemptLog` với `confidenceTier: 'low-asr-unverified'` (hoặc cờ `excludedFromWeakness: true`) → **không tính là lỗi người học**.
    - Nếu `s.verdict === 'pass'`: ghi `attemptLog` với `skill: 'speak'`, `correct: true`, `diagCode: zh.speak.tone.${s.expectedSurfaceTone}`, `confidenceTier: 'f0-calibrated'`, kèm `f0Meta` số hoá (**0 byte audio**).
    - Nếu `s.verdict === 'mismatch'`: ghi `attemptLog` với `skill: 'speak'`, `correct: false`, `diagCode: s.diagCode` (vd `zh.speak.tone.3->2` hoặc `zh.speak.sandhi.3+3`), `confidenceTier: 'f0-calibrated'`, kèm `f0Meta` số hoá.
- **Vòng khép kín tự động (Bot ↔ Module Thanh Điệu GĐ1):**
  - `weaknessProfile` tổng hợp lỗi nói thanh điệu trên cùng máy trạng thái 4 bậc (`new / persistent / improving / resolved`).
  - Bộ sinh bài luyện tai GĐ1 (`YL-142`) và Drill đích danh (`YL-145`) đọc `getActiveWeaknesses('zh', { prefix: 'zh.speak.tone.' })` để tự động tăng trọng số cặp thanh tương ứng ở buổi học tiếp theo (ví dụ hay nói nhầm `3→2` thì đẩy thêm cặp nghe `2–3`/`3–2` + bóc câu biến điệu).
  - **Cấm tuyệt đối:** bất kỳ sự kiện nào có nguồn từ `SpeechRecognition` / `speechScore.ts` không bao giờ được mang `confidenceTier: 'f0-calibrated'` hoặc tạo mã `zh.speak.tone.*`.

---

## 5. Phân chia bước thi công theo Tab chủ

| Giai đoạn / Mã | Bước thi công | Tab chủ | File dự kiến tác động |
|---|---|---|---|
| **GĐ1 (`YL-145`)** | 1. Nâng IndexedDB lên `version: 2` thêm `attemptLog` + `weaknessProfile` (cả bản thật lẫn `createMemoryFallbackDb`). | **A** | `src/services/db.ts` |
| **GĐ1 (`YL-145`)** | 2. Xây `errorClassifier.ts` (mã lỗi 4 tầng + luật chéo kỹ năng + lọc `untaught`/`seenAnswer`/`low-asr` + ngưỡng 3 lần/2 buổi/≥40%) & `attemptLogService.ts` (`appendAttemptEvent`, `buildSessionDiagnosticSummary`). | **A** | `src/services/errorClassifier.ts` *(mới)*, `src/services/attemptLogService.ts` *(mới)*, `src/services/yubaoBrain.ts` |
| **GĐ1 (`YL-145`)** | 3. Nối đúng 2 điểm cắm `DuoLessonScreen.ts` + `LangLessonScreen.ts` ghi `attemptLog` (kèm `sessionId`, `predictedP`, `responseMs`) & xây chế độ `targeted-drill` theo `diagCode` trong `taught_set`. | **A** *(phối hợp **B**)* | `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/services/duoSessionGenerator.ts`, `src/services/langCourseEngine.ts` |
| **GĐ1 (`YL-145`)** | 4. Xây UI `SessionDiagnosticSummary.ts` (≤ 3 điểm vấp + ví dụ thật + giải thích mẫu câu cố định + Đã tiến bộ + nút Drill đích danh + ≤ 2 lưu ý hành vi). | **B** | `src/components/SessionDiagnosticSummary.ts` *(mới)*, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts` |
| **GĐ2 (`YL-146`)** | 5. Xây máy trạng thái 4 bậc (`weaknessProfile.ts`) + trình nén sự kiện thô sau 90 ngày (`attemptLogCompactor.ts` — `D-05`) + đồng bộ `weaknessProfile` vào `backup_v3`. | **A** | `src/services/weaknessProfile.ts` *(mới)*, `src/services/attemptLogCompactor.ts` *(mới)*, `src/services/authService.ts`, `src/services/securityGuard.ts` |
| **GĐ2 (`YL-146`)** | 6. Thêm công tắc opt-in tổng hợp ẩn danh tách biệt (mặc định tắt, khoá cứng tắt cho trẻ em `DT2-001`) trong Profile + `content/flagged-items.json` treo trọng số lỗi câu hỏng. | **B** *(công tắc UI)* + **A** *(treo trọng số)* | `src/screens/ProfileScreen.ts`, `src/services/ageBandPolicy.ts`, `content/flagged-items.json` *(mới)* |
| **GĐ2 (`YL-146`)** | 7. Viết script báo cáo bất thường nội dung định kỳ (`p < 0,01`, ≥ 30 lượt, ≥ 10 người học — `D-06`, `YL-137`) + rule Firestore cho collection tổng hợp ẩn danh nếu bật server. | **K** *(phối hợp **C**)* | `scripts/generate-content-anomaly-report.mjs` *(mới)*, `firestore.rules` |
| **GĐ3 (`YL-147`)** | 8. Nối đầu ra `UtteranceToneGradeReport` (`YL-144`) vào `appendAttemptEvent` (`confidenceTier: 'f0-calibrated'`) và nối ngược `weaknessProfile` về bộ sinh drill `YL-142`. | **A** | `src/services/toneF0Grader.ts`, `src/services/attemptLogService.ts`, `src/services/duoSessionGenerator.ts` |

---

## 6. Tiêu chí nghiệm thu đo được

- **GĐ1 (`YL-145`):**
  1. Test đếm sự kiện: chạy 1 phiên Duo (12 câu) + 1 phiên Lang (10 câu) → `attemptLog` ghi đúng 12 + 10 bản ghi, đủ `sessionId`, `predictedP`, `diagTag`, `diagCode`, `untaught`, `seenAnswerRetry`.
  2. Test bất biến sạch: gieo 5 lần sai có `untaught: true` và 5 lần sai có `seenAnswerRetry: true` → **0 điểm yếu** được tạo, 0 bản ghi lọt vào bảng sau buổi học.
  3. Test bộ ca phân loại chuẩn: (a) sai nghe đúng đọc cùng `wordId` → `*.listen.decode.*`; (b) sai 3 lần cùng `diagCode` trong cùng 1 buổi → chưa xác nhận yếu; sai lần thứ 3 ở buổi khác (cách > 30 phút) với tỉ lệ sai ≥ 40% → xác nhận điểm yếu thật.
  4. Test DOM `SessionDiagnosticSummary`: gieo 6 mã lỗi vượt ngưỡng → bảng hiển thị **tối đa 3 điểm vấp**, mỗi điểm chứa ví dụ thật từ chính phiên; bấm nút Drill đích danh sinh đủ 5 câu **100% nằm trong `taught_set`**.
- **GĐ2 (`YL-146`):**
  1. Test nén 90 ngày (`D-05`): gieo 50 sự kiện cũ 95 ngày + 20 sự kiện hôm nay → chạy `compactOldAttemptLogs()` → 50 sự kiện cũ được cộng dồn chính xác vào `monthlyRollups` và bị xoá sạch khỏi `attemptLog`, 20 sự kiện mới còn nguyên.
  2. Test chuyển 4 trạng thái: `new → improving` sau 1 buổi sạch → `resolved` sau **đúng 2 buổi phân biệt sạch liên tiếp**; tái sai mở lại `new`.
  3. Test phát hiện bất thường nội dung (`D-06`, `YL-137`): gieo 1 item hỏng (40 lượt từ 15 người, tỉ lệ sai 85% vs kỳ vọng IRT 20%) + 1 item chỉ có 6 người → báo cáo gắn cờ đỏ đúng item 15 người ($p < 0.01$), **loại hoàn toàn item 6 người** (chống tái định danh); khi item cờ đỏ có mặt trong `flagged-items.json`, lượt sai của người học ở item đó gắn `flaggedContent: true` và **không làm giảm `theta` hay tăng điểm yếu**.
  4. Test quyền trẻ em: hồ sơ `ageBand = '7-11'` không thể bật `anonymousContentTelemetryOptIn` (`always false`).
- **GĐ3 (`YL-147`):**
  1. Test schema: sự kiện từ `toneF0Grader` ghi vào `attemptLog` đúng `confidenceTier: 'f0-calibrated'`, **0 byte audio/Blob**, và sinh được bài drill cặp thanh từ `weaknessProfile`.
  2. Test cấm ASR: sự kiện từ Web Speech ASR bị chặn không bao giờ tạo mã `zh.speak.tone.*`.

---

## 7. Bảng mã phụ thuộc

| Mã đích | Phụ thuộc | Trạng thái hiện tại | Ghi chú |
|---|---|---|---|
| `YL-145` (GĐ1) | `YL-001`, `YL-002`, `YL-004` | **ĐÃ ĐÓNG** | Nền `taught_set` và `VALID_DIAG_TAGS` đã sẵn sàng 100%. |
| `YL-145` (GĐ1) | `YL-005`, `YL-006`, `YL-050` | `A \| CHỜ NGHIỆM THU` | `seenAnswerRetry`, `itemBetaMap`, `recordMistakeInFsrs` đã có tại `b4abeaad`. |
| `YL-145` (GĐ1) | `DT2-075`, `DT2-079` | **ĐÃ ĐÓNG** | Phân vùng theo `uid` và ngưỡng 3 lần/2 buổi đã chuẩn hoá. |
| `YL-146` (GĐ2) | `YL-145`, `DT2-053`, `DT2-057` | `DT2-053/057` **ĐÃ ĐÓNG** · `YL-145` CHƯA LÀM | Hạ tầng đồng bộ `backup_v3` + CRDT đã đóng, chờ `YL-145` + chốt opt-in `D-02`. |
| `YL-146` (GĐ2) | `DT2-001`, `YL-137`, `YL-140`, `YL-141` | `DT2-001` `B \| CHỜ NGHIỆM THU` | Ràng buộc bảo vệ trẻ em & ngưỡng ≥ 10 người chống tái định danh. |
| `YL-147` (GĐ3) | **`YL-012`** *(sửa mic iOS)* + **`YL-144`** *(GĐ3 thanh điệu)* + **`D-08`** *(tập hiệu chuẩn)* | Đều đang `CHƯA LÀM` | Phụ thuộc cứng — tuyệt đối không mở nhánh F0 trước khi mic iOS đạt nghiệm thu máy thật và GĐ3 qua cổng `D-08`. |
