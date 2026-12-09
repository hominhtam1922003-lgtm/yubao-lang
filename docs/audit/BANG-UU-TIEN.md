# BẢNG ƯU TIÊN SỐNG — HẬU LƯỢT 11 (`f33e52b4` + `a028abc3`) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không sửa `BANG-TRANG-THAI.md`**; trạng thái riêng của Tab N ghi tại [trang-thai/TAB-N.md](trang-thai/TAB-N.md)).
- **Mốc đối chiếu:** Sau biên bản **Nghiệm thu Lượt 11** của Gaia (`f33e52b4`, đóng thêm **9 mã**: `YL-023`, `YL-038`, `YL-048`, `YL-073`, `YL-100`, `YL-142`, `YL-145`, `DT2-027`, `DT2-042`), quyết định **RÚT diện HOÃN V2** 3 mã (`DT2-012`, `YL-144`, `YL-147`), và các commit hoàn tất ngay sau Lượt 11 (`d862ed16` `DT2-026`, `e61da982` `YL-030`, `da9ccd69` `YL-042`, `541b92a5` `YL-143`, `a028abc3` `YL-011`, `87f3609e` `DT2-021`, `cc45c57c` `YL-016`, `f19ce9ea` `YL-105`).
- **Tổng quan sổ cái (kết hợp Lượt 11 `f33e52b4` + 3 mã RÚT V2 + tiến độ mới trên cây):**
  - **`189 ĐÃ ĐÓNG`** · **`14 ĐÃ RÚT`** *(11 trước Lượt 11 + 3 mã RÚT V2 `DT2-012`/`YL-144`/`YL-147`)* · **`17 CHỜ NGHIỆM THU Lượt 12`** *(13 mã giữ chờ từ Lượt 11 trong [TIEU-CHI-KHEP-LUOT-12.md](TIEU-CHI-KHEP-LUOT-12.md) + 4 mã mới xong `DT2-020`, `DT2-025`, `DT2-026`, `YL-030`)* · **`18 CHƯA LÀM`** *(chỉ còn **8 mã `LÀM`** nội dung Khối C + **10 mã** đề xuất đóng gộp/hoãn V2)*.

---

## 1. Tóm tắt phân loại 18 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất còn lại)** | **8 mã** | **100% thuộc Khối C (Nội dung)** (+ cổng QA Tab K): 1 `Vừa` (`YL-017`) · 7 `Lớn` (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`). *(Cả `DT2-025`, `DT2-026` và `YL-030` đã hoàn tất chuyển sang hàng kiểm Lượt 12!)* |
| **`RÚT` / `HOÃN V2` (trình Gaia chốt ở `Q8`/`Q9(B)`)** | **10 mã** | **4 mã đã phủ hoàn toàn** (`YL-097`, `YL-108`, `YL-129`, `YL-138`) · **4 mã trùng/ô dù** (`YL-019`, `YL-101`, `YL-103`, `YL-104`) · **2 mã hoãn V2 còn lại** (`YL-031` `D-09`, `YL-032` `D-10`). |
| *Dự kiến mở mới ở Lượt 12 ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md))* | *+2 mã* | *`MỚI-12A` (3 token `ɒ` trong `adaptiveLessonGenerator.ts:77,81` — Tab A, Nhỏ) · `MỚI-12B` (~52 vị trí văn hành chính ngoài `DT2-009` — Tab A+B, Vừa).* |

---

## 2. Bảng 8 mã `LÀM` còn lại (chấm 3 trục — 100% Khối C)

| Thứ tự | Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do xếp hạng |
|---:|---|---|---|---|---|---|
| **1** | **`YL-017`** | Hư từ cơ bản ZH bị xếp stage quá cao (nguyên nhân gốc rò rỉ) | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **Nút gỡ gốc** mở đường cho `YL-015` và sửa 18/32 bài đọc S2 của `YL-016`. |
| **2** | **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — xếp sau `YL-017`** | Viết lại ví dụ ZH sạch trên nền Stage 1 mới sau `YL-017`. |
| **3** | **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Viết lại ví dụ EN sạch 8 khung + ghi đè MP3 đúng tên cũ *(giữ trần `Q12` < 20.000 tệp Cloudflare!)*. |
| **4** | **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng `DT2-036`** | Làm chung xưởng ví dụ EN với `DT2-036`. |
| **5** | **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Viết lại ví dụ JA tự nhiên theo đợt stage 1→4. |
| **6** | **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(`WordItem.hanViet` đã có sẵn ở `curriculum.ts:28`!)* | Lợi thế độc nhất cho người Việt; cổng 2 chiều Unihan; bảo toàn `ageBand`. |
| **7** | **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH | **C + K** | `Lớn` | Không *(nuôi `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%; khép nốt phần nội dung `YL-105`. |
| **8** | **`YL-152`** | Backfill ngữ pháp `GrammarSpotlight` 100% topic + 19 chuyên đề thiếu | **C + B** | `Lớn` | Không *(cổng `YL-153` đã ĐÃ ĐÓNG!)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có (`curriculum.ts:42-43`). |

---

## 3. Hàng chờ thực chiến & Phụ thuộc chéo giữa các Tab (`A / B / C / K / N`)

| Tab | Việc P0 / P1 cần làm NGAY | Đang chờ ai / chờ cái gì? |
|---|---|---|
| **Tab B** | 1. **P0 CHẶN DEPLOY:** sửa đúng 1 dòng `src/screens/ProfileScreen.ts:110` (`loadStageWords(stage).catch(() => [])` → `loadWithVaultFallback(...)`) để xanh `blockKReleaseGates.test.ts:353` (`DT2-050`).<br>2. **P1 (`YL-143`):** nối nạp `public/audio/zh/f0-contours-s*.json` (Tab C đã tạo ở `541b92a5`) truyền vào `referenceContour` tại `SentenceToneBreakdown.ts:235`.<br>3. **P2:** gắn `CloudSyncIndicator` vào `LangShell.ts` & hiển thị `getLiveFsrsTelemetrySummary()` (`YL-155`). | Không bị ai chặn — làm ngay được cả 3 việc! *(Việc `MỚI-12B` chờ Gaia mở mã ở Lượt 12.)* |
| **Tab K** | 1. **P0 MỞ KHOÁ DEPLOY:** commit bản tách 3 test nặng chống timeout CI (`deploy-pages.yml`) + vá copy icon động `wave4BlockKGates.test.ts:61`.<br>2. **P0 (`YL-048` ĐÃ ĐÓNG Lượt 11):** nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4` (`releaseVersion.ts:11`, `sw.js:3`).<br>3. **P0 Sau Push:** chạy `qa:live --expected-sha HEAD` + đồng bộ gương Cloudflare chốt `qa:mirror --strict-sha`. | Việc (2) chờ tránh xung đột `audioBlockGates.test.ts` với Tab C; việc (3) chờ **Tab B** sửa `ProfileScreen.ts:110` + **User** bấm **Pull & Push origin**. |
| **Tab C** | 1. **P0 (`DT2-016` giữ chờ Lượt 11):** sinh lại riêng 1 file **`二` (`w-093`, `teacher-4089c1e626c9.mp3`)** (hiện vẫn MD5 cũ `96E9AFBF...`) để F0 rơi thanh 4 rõ ngay trong lõi âm tiết.<br>2. **P2 (`YL-154(c)`):** script offline `scripts/extract-waveform-peaks.mjs`.<br>3. **Chuỗi 8 mã nội dung V1:** `YL-017 → YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-150 → YL-151 → YL-152`. | Không bị ai chặn — xử lý dứt điểm `DT2-016` ngay để khép sạch khối audio V1! |
| **Tab A** | 1. **P2 (`YL-154`):** rà đính chính chú thích bộ `CURATED` trong `enFinalConsonantDrill.ts` & `jaDurationDrill.ts` theo ghi nhận Lượt 11.<br>2. **Sẵn sàng nhận 2 mã Lượt 12:** `MỚI-12A` (3 token `ɒ` trong `adaptiveLessonGenerator.ts:77,81`) & nửa engine của `MỚI-12B` (`authService.ts`, `securityGuard.ts`). | Đã hoàn tất 100% nối production Lượt 11 (`YL-105/146/155/156/016`, `DT2-021`, `YL-154b`, `DT2-042`). Chờ **Gaia** mở 2 mã Lượt 12 (hoặc xử lý nếu có mã trả ở Lượt 12). |
| **Tab N** | **Đã hoàn tất 100% giấy tờ lãnh địa N** (xem [trang-thai/TAB-N.md](trang-thai/TAB-N.md)). | Chờ **Gaia** chốt Lượt 12, chờ **User** chốt `Q1–Q6` + điền 4 mục pháp lý/demo + chạy UAT máy thật, chờ **Tab B+K** đẩy xanh `yubao.online`. |
