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
| **Tab B** | 1. **P0 (`UAT-BUG-004`):** sửa lỗi nút `Phiên âm`/`IPA` vô hiệu trong `listen-tap` tại `LangLessonScreen.ts:1602–1645, 1717–1718` (và rà `translate-to-target` + `DuoLessonScreen.ts` `listen-tap`).<br>2. **P2:** gắn `CloudSyncIndicator` vào `LangShell.ts` & hiển thị `getLiveFsrsTelemetrySummary()` (`YL-155`). *(Đã xong trọn `YL-143` nối manifest `6d739b97`, Email/SMS `55452cd1`, Google redirect `42a845c7`, nút gạt Pinyin `2638d6e1`+`58a744a1`!)* | Không bị ai chặn — xử lý ngay `UAT-BUG-004`. *(Nửa UI `MỚI-12B` chờ Gaia mở ở Lượt 12.)* |
| **Tab K** | 1. **P0 (`UAT-BUG-004`):** dựng cổng kiểm tự động xác minh mọi nút gạt hiển thị trên mọi dạng bài (gồm `listen-tap`) của cả 3 ngôn ngữ ZH/EN/JA đều tạo thay đổi DOM thật khi bấm.<br>2. **P0 (Sau nhịp Push kế tiếp):** đồng bộ gương Cloudflare Pages Sync #6 chốt `qa:mirror --strict-sha`. *(Đã mở khoá CI Bước 16 + cắm `prereq:check` sớm + đo ra gốc GCP HTTP 403 ở `0d01700f`!)* | Việc (1) phối hợp Tab B; việc (2) chờ User bấm **Push origin**. |
| **Tab C** | **Chuỗi 8 mã nội dung V1:** `YL-017 → YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-150 → YL-151 → YL-152` *(nhớ chạy `npm run prereq:generate` kèm mọi thay đổi `content/stage-*/words.json` hoặc `lessons.json` theo bàn giao Tab K `0d01700f`!)*. *(Đã xong trọn `YL-154(c)` 8.161 peaks `2f294fb7`, kiểm 200 mẫu vòng 2 `9f91e3ed`, `UAT-BUG-002` `fad81a03`, `YL-016` `ea1f929f`, `DT2-016` `8408bca0`!)* | Không bị ai chặn — vào thẳng `YL-017 → YL-015`. |
| **Tab A** | **Trống hàng chờ V1** *(đã hoàn tất 100% kiểm toán 0-caller `eae092d8`, Probe `8/8` `f636929a`+`321f3f54`, thẻ bằng chứng Lượt 12 `3c1f3aeb`, và `MỚI-12A` + test gieo lỗi `22807059`+`105a3b93`)*. | Chờ **Gaia** mở `MỚI-12B` ở Lượt 12 (và phối hợp Tab K 3 assertion `securityGuard.ts`). |
| **Tab N** | **Đã hoàn tất 100% giấy tờ lãnh địa N** (xem [trang-thai/TAB-N.md](trang-thai/TAB-N.md), [TRINH-TU-NGHIEM-THU-LUOT-12.md](TRINH-TU-NGHIEM-THU-LUOT-12.md) & [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md)). | Chờ **Tab B+K** vá `UAT-BUG-004`; chờ **User** thêm 2 GCP Referrer + Push + chạy `CHECKLIST-UAT-MAY-THAT.md`; chờ **Gaia** chạy Lượt 12. |
