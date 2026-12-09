# BẢNG ƯU TIÊN SỐNG — TIỀN LƯỢT 11 (`f44bf28f`) — YUBAO LANG

> **LUẬT BẢNG MỚI (ÁP DỤNG NGAY CHO MỌI TAB — CẤM VI PHẠM):**
> 1. **KHÔNG tab nào (`A`, `B`, `C`, `K`, `N`) sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md` nữa** để chấm dứt hoàn toàn xung đột merge bảng trạng thái.
> 2. Mỗi tab ghi toàn bộ **claim (`ĐANG LÀM`) + cập nhật trạng thái (`CHỜ NGHIỆM THU`) + bằng chứng/commit** vào file riêng của mình: **`docs/audit/trang-thai/TAB-<tên tab>.md`** (`TAB-A.md`, `TAB-B.md`, `TAB-C.md`, `TAB-K.md`, `TAB-N.md` — tự tạo nếu chưa có).
> 3. **Gaia là người duy nhất** đọc các file `docs/audit/trang-thai/TAB-*.md` và tổng hợp vào bảng chính `docs/audit/BANG-TRANG-THAI.md` mỗi kỳ nghiệm thu.

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật trạng thái bảng**).
- **Ảnh chụp sống đối chiếu:** `docs/audit/BANG-TRANG-THAI.md` tại commit `f44bf28f` (09/12/2026 ~19:46).
- **Trạng thái Lượt 11 của Gaia:** **CHƯA có biên bản Lượt 11 trên cây local** (bảng vẫn dừng ở *Đính chính Lượt 10* `ba74035b`).
- **Tổng quan sổ cái:** **`180 ĐÃ ĐÓNG` · `11 ĐÃ RÚT` · `24 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `23 CHƯA LÀM`** *(giảm thêm **2 mã `CHƯA LÀM`** so với bản `3216b42c` vì `DT2-020` [Font CJK] và `DT2-025` [Biến điệu `一`/`不`] vừa hoàn tất và lật `CHỜ NGHIỆM THU`)*.

---

## 1. Tóm tắt phân loại 23 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất còn lại)** | **10 mã** | **100% thuộc Khối C (Nội dung)** (+ cổng QA Tab K): 1 `Nhỏ` (`DT2-026`) · 2 `Vừa` (`YL-017`, `YL-030`) · 7 `Lớn` (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`). |
| **`RÚT` / `HOÃN V2` (trình Gaia duyệt ở `Q8`/`Q9`)** | **13 mã** | **4 mã đã phủ hoàn toàn** (`YL-097`, `YL-108`, `YL-129`, `YL-138`) · **4 mã trùng/ô dù** (`YL-019`, `YL-101`, `YL-103`, `YL-104`) · **5 mã hoãn V2 theo luật chốt** (`YL-031` `D-09`, `YL-032` `D-10`, `DT2-012` `D-14`, `YL-144` `D-08`, `YL-147` phụ thuộc `YL-144`/`D-08`). |

---

## 2. Bảng 23 mã `CHƯA LÀM` hiện hành (chấm 3 trục)

### Nhóm A — 10 mã khuyến nghị `LÀM` (đều thuộc Khối C + cổng QA K)

| Thứ tự | Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do xếp hạng |
|---:|---|---|---|---|---|---|
| **1** | **`DT2-026`** | Quy ước thanh trung tính nửa vời | **C** | `Nhỏ` | Không *(`DT2-025` đã hoàn tất ở `f44bf28f`)* | Mã nhỏ cuối cùng của cụm pinyin ZH; cắm cổng ngay vào `verify-content-readings.mjs`. |
| **2** | **`YL-030`** | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ | **C + K** | `Vừa` | Không *(`DT2-017/018` đã ĐÃ ĐÓNG)* | Đối chiếu toàn kho IPA EN với CMUdict chuẩn + cắm cổng CI. |
| **3** | **`YL-017`** | Hư từ cơ bản ZH bị xếp stage quá cao (nguyên nhân gốc rò rỉ) | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **Nút gỡ gốc** mở đường cho `YL-015` và phần nội dung `YL-016`. |
| **4** | **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — xếp sau `YL-017`** | Viết lại ví dụ ZH sạch trên nền Stage 1 mới sau `YL-017`. |
| **5** | **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Viết lại ví dụ EN sạch 8 khung + sinh MP3 EN 1 lần *(lưu ý trần `Q12` < 20.000 tệp Cloudflare!)*. |
| **6** | **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng `DT2-036`** | Làm chung xưởng ví dụ EN với `DT2-036`. |
| **7** | **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Viết lại ví dụ JA tự nhiên theo đợt stage 1→4. |
| **8** | **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(bảo toàn `ageBand` `DT2-004`)* | Lợi thế độc nhất cho người Việt; cổng 2 chiều Unihan. |
| **9** | **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH | **C + K** | `Lớn` | Không *(nuôi `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%. |
| **10** | **`YL-152`** | Backfill ngữ pháp `GrammarSpotlight` 100% topic + chuyên đề thiếu | **C + B** | `Lớn` | Không *(nối ngay cổng `YL-153` đã có)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có từ `YL-153`. |

### Nhóm B — 13 mã khuyến nghị `RÚT` / `HOÃN V2` (trình Gaia duyệt ở `Q8`/`Q9`)

| Phân nhóm | Số mã | Danh sách & căn cứ |
|---|---:|---|
| **Đã phủ hoàn toàn — Đóng gộp ngay** | **4** | `YL-097` *(đủ cụm `DT2-024/037/038/041` đã ĐÃ ĐÓNG!)* · `YL-108` *(`DT2-068`+`YL-078`+`YL-119`)* · `YL-129` *(`DT2-004`)* · `YL-138` *(`DT2-007`+`YL-140/141`)* |
| **Trùng mã / Mã ô dù** | **4** | `YL-019` *(trùng `DT2-036`+`DT2-043`)* · `YL-101` *(gộp `YL-017/015/018`)* · `YL-103` *(trùng `YL-152`)* · `YL-104` *(gộp `DT2-036/043`)* |
| **Hoãn V2 theo luật kiểm toán đã chốt** | **5** | `YL-031` *(`D-09`)* · `YL-032` *(`D-10`)* · `DT2-012` *(`D-14` + `allowLiveAiConversation=false`)* · `YL-144` *(`D-08` + `ENABLE_AUTO_F0_TONE_GRADING=false`)* · `YL-147` *(phụ thuộc cứng `YL-144` & `D-08`)* |

---

## 3. Hàng chờ hậu Lượt 11 cho từng Tab (`A / B / C / K`)

### Tab A — Gần như trống hàng (đã xong vá `YL-156`, `YL-155`, `YL-146`, `YL-145`, `YL-105` tsc!)
1. **`YL-011` (P1 — ngay sau khi Gaia chốt `Q7`):** gỡ `buyHeartRefillWithGems` / xử lý `buyStreakFreezeWithGems` (`srsEngine.ts:471-506`) & cập nhật 2 test `DT2-071`.
2. **`YL-154(b)` + `YL-155` (P2 — gom 1 lượt `backup_v3`):** bổ sung `unitCompletedAt`, `retentionCheckDone`, `customFsrsWeights`, `fsrsCalibrationReport` vào `authService.ts` `backup_v3` & `securityGuard.ts`.
3. **`DT2-042` (P2 — vá nhỏ):** kiểm chéo 2 distractor đã chọn trong `langCourseEngine.ts:757` & nối `deduplicateEnWordsByConcept` vào hàng đợi ôn `ReviewScreen`/`srsEngine`.
4. **Hàng dự phòng:** xử lý ngay nếu Gaia trả mã nào trong 24 mã Lượt 11.

### Tab B — Gần như trống hàng (đã xong `domChaos`, `YL-011`, `YL-154(b/c/d)`, `YL-100`, `YL-142/143/145/146`!)
1. **`YL-156` (P2 — rất ngắn):** gắn `CloudSyncIndicator` vào `src/components/LangShell.ts` cho đồng nhất với `AppShell.ts`.
2. **`DT2-021` / `YL-016` / `YL-155` / `YL-105` (P2 — nối UI phụ):** nối `loadTopicScopedStageBundle()` (`DuoLessonScreen`), `hydrateReadingWithRealKnownPercent()` (`StoriesScreen`), `getLiveFsrsTelemetrySummary()` (`ProfileScreen`/`StatusScreen`), UI cho `buildNearSynonymContrastDrill` (`YL-105`).
3. **Bước 1 đóng gói Store (`SPEC-DONG-GOI-STORE.md`, khi User chốt `PA-1`):** hoàn thiện 7 trường `manifest.webmanifest`, đồng bộ `theme_color`/`background_color`, tách `icon-512-maskable.png` & bộ ảnh Store.

### Tab C — Bàn giao ngắn + 10 mã `CHƯA LÀM` nội dung (đã xong `YL-111`, `DT2-020`, `DT2-025`, `DT2-027`, `DT2-016`, `YL-073`!)
1. **`YL-042` *(bàn giao ngược)* (Siêu nhỏ ~10 phút):** dọn 4 chuỗi dữ liệu `A1–B2`/`N5–N3` (`englishCourse.ts:1349,1430`, `japaneseCourse.ts:1314,1396`).
2. **`DT2-026`** *(Nhỏ — chốt sạch cụm pinyin ZH)* → **`YL-030`** *(Vừa — kiểm IPA EN cùng K)*.
3. **`YL-017`** *(Vừa — nút gỡ gốc ZH)* → **`YL-016`** *(chỉnh bài đọc ZH)* → **`YL-015`** *(Lớn — câu ví dụ ZH)*.
4. **`YL-143` & `YL-154(c)` *(bàn giao script offline)***: dựng `scripts/extract-zh-f0-contours.mjs` & `scripts/extract-waveform-peaks.mjs`.
5. **`DT2-036` + `YL-018`** *(Lớn — EN)* → **`DT2-043`** *(Lớn — JA)* → **`YL-150` → `YL-151` → `YL-152`** *(Lớn — backfill ZH)*.

### Tab K — Hàng chờ phát hành & đóng gói (đã xong `YL-111 qa:fonts`, diễn tập khô Failover & audit TWA!)
1. **Chốt parity live ↔ gương (P0 — ngay khi User bấm `Push origin`):** kiểm xanh CI Run mới trên `main`, kiểm `qa:live --expected-sha HEAD`, đồng bộ gương & chốt `qa:mirror --strict-sha`.
2. **`YL-048` (P0 — ngay khi Gaia đóng `YL-048` + `DT2-016` + `YL-073` Lượt 11):** nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4` (`releaseVersion.ts:11`, `sw.js:3`).
3. **Bước 1 & Bước 4 đóng gói Store (`SPEC-DONG-GOI-STORE.md`, khi User chốt `PA-1`):** khoá `.gitignore`, gia cố `public/sw.js:219`, tạo `public/.nojekyll` + `public/.well-known/assetlinks.json` + cổng `npm run qa:twa`.
