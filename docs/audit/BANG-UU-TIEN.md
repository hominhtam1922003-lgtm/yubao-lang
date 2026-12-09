# BẢNG ƯU TIÊN SỐNG — HẬU LƯỢT 11 (`f33e52b4` + `a028abc3`) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không sửa `BANG-TRANG-THAI.md`**; trạng thái riêng của Tab N ghi tại [trang-thai/TAB-N.md](trang-thai/TAB-N.md)).
- **Mốc đối chiếu:** `09/12/2026 ~21:06` (`HEAD = e91f4d08`, sau Lượt 11 `f33e52b4`, live xanh **`a870568b`**, Tab C xong **`YL-017` `efc0739d`** + `MỚI-12E` `f10d2bf4` + 4-layer clip gate, Tab B xong `UAT-BUG-004`/`MỚI-12C` `4a603a71` + `YL-155-UI` `17c2bc4d` + `D1` `ef2280d1` + `D2`/`MỚI-12F` `25177d90`, và gói chốt [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) `4ba2aab8`).
- **Tổng quan sổ cái (kết hợp Lượt 11 `f33e52b4` + 3 mã RÚT V2 + tiến độ mới trên cây):**
  - **`189 ĐÃ ĐÓNG`** · **`14 ĐÃ RÚT`** *(11 trước Lượt 11 + 3 mã RÚT V2 `DT2-012`/`YL-144`/`YL-147`)* · **`18 CHỜ NGHIỆM THU Lượt 12`** *(13 mã giữ chờ từ Lượt 11 trong [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) + 5 mã nội dung Tab C mới xong `DT2-020`, `DT2-025`, `DT2-026`, `YL-030`, **`YL-017`**)* · **`17 CHƯA LÀM`** *(chỉ còn **7 mã `LÀM`** nội dung Khối C + **10 mã** đề xuất đóng gộp/hoãn V2)*.

---

## 1. Tóm tắt phân loại 17 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất còn lại)** | **7 mã** | **100% thuộc Khối C (Nội dung)** (+ cổng QA Tab K): 7 `Lớn` (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`). *(Cả `DT2-025`, `DT2-026`, `YL-030` và **`YL-017` `efc0739d`** đã hoàn tất chuyển sang hàng kiểm Lượt 12!)* |
| **`RÚT` / `HOÃN V2` (trình Gaia chốt ở `Q8`/`Q9(B)`)** | **10 mã** | **4 mã đã phủ hoàn toàn** (`YL-097`, `YL-108`, `YL-129`, `YL-138`) · **4 mã trùng/ô dù** (`YL-019`, `YL-101`, `YL-103`, `YL-104`) · **2 mã hoãn V2 còn lại** (`YL-031` `D-09`, `YL-032` `D-10`). |
| *Dự kiến mở mới ở Lượt 12 ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md))* | *+8 mã* | ***4 mã đã vá sẵn** (`MỚI-12A` A, `MỚI-12C` B+A, `MỚI-12E` C, `MỚI-12F`/`D2` B) · **4 mã chờ mở/vá** (`MỚI-12B` A+B+K, `MỚI-12D` B+A, **`MỚI-12G`** B đang chặn CI Bước `#17`, `MỚI-12H` B) + khung `D3–D12` chờ nạp tệp `RECHECK-LIVE-2026-12-09.md`.* |

---

## 2. Bảng 7 mã `LÀM` còn lại (chấm 3 trục — 100% Khối C)

| Thứ tự | Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do xếp hạng |
|---:|---|---|---|---|---|---|
| **1** | **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Đã gỡ chặn (`YL-017` xong `efc0739d`, giảm sẵn 631→501 token rò!)** | Viết lại ví dụ ZH sạch trên nền Stage 1–2 mới sau `YL-017`. |
| **2** | **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Viết lại ví dụ EN sạch 8 khung + ghi đè MP3 đúng tên cũ *(giữ trần `Q12` < 20.000 tệp Cloudflare!)*. |
| **3** | **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng `DT2-036`** | Làm chung xưởng ví dụ EN với `DT2-036`. |
| **4** | **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Viết lại ví dụ JA tự nhiên theo đợt stage 1→4. |
| **5** | **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(`WordItem.hanViet` đã có sẵn ở `curriculum.ts:28`!)* | Lợi thế độc nhất cho người Việt; cổng 2 chiều Unihan; bảo toàn `ageBand`. |
| **6** | **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH | **C + K** | `Lớn` | Không *(nuôi `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%; khép nốt phần nội dung `YL-105`. |
| **7** | **`YL-152`** | Backfill ngữ pháp `GrammarSpotlight` 100% topic + 19 chuyên đề thiếu | **C + B** | `Lớn` | Không *(cổng `YL-153` đã ĐÃ ĐÓNG!)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có (`curriculum.ts:42-43`). |

---

## 3. Hàng chờ thực chiến & Phụ thuộc chéo giữa các Tab (`A / B / C / K / N`)

| Tab | Việc P0 / P1 cần làm NGAY | Đang chờ ai / chờ cái gì? |
|---|---|---|
| **Tab B** | 1. **P0 (`MỚI-12G` — Lớp `c` đang chặn CI Bước `#17`):** lưu `previousRouteHash` trong `src/router.ts` và truyền vào `backHref` của nút `✕` (`AppShell.ts:759`, `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`) để `npm run qa:display-toggles` đạt **`14/14` PASS**.<br>2. **P1 (`MỚI-12H`):** dừng triệt để audio & `speechSynthesis.cancel()` trong `src/router.ts:108–120` khi chuyển màn hình.<br>*(Đã xong trọn `UAT-BUG-004`/`MỚI-12C` `4a603a71`, `YL-155-UI` `17c2bc4d`, `D1` `ef2280d1`, `D2`/`MỚI-12F` `25177d90`!)* | Không bị ai chặn — xử lý ngay `MỚI-12G` để mở khoá CI Bước `#17`. *(Mặt UI `MỚI-12D` & `MỚI-12B` chờ Gaia mở mã & chốt PA ở Lượt 12.)* |
| **Tab K** | 1. **P0 (ngay khi Tab B xong `MỚI-12G`):** chạy trọn bộ `17` cổng (gồm `prereq:check` sau `f10d2bf4` + `qa:display-toggles` `14/14`) xác nhận xanh toàn tuyến.<br>2. **P0 (sau nhịp Push kế tiếp):** đồng bộ gương Cloudflare Pages Sync #8 kéo live và gương khớp `100%` + chốt `qa:mirror --strict-sha`. *(Live `a870568b` đã xanh 2 run liên tiếp + Sync #7 PASS!)* | Chờ **Tab B** commit `MỚI-12G` & **User** bấm Push origin. |
| **Tab C** | **Chuỗi 7 mã nội dung V1 còn lại:** `YL-015` → `DT2-036 + YL-018` → `DT2-043` → `YL-150 → YL-151 → YL-152` *(luôn chạy `npm run prereq:generate` kèm mọi thay đổi `words.json`/`lessons.json` — kiểm lại `prereq:check` sau `f10d2bf4`!)*. *(Đã xong trọn `YL-017` `efc0739d`, `MỚI-12E` `f10d2bf4`, kiểm 6 clip bleed `7558e567` & cổng 4 tầng `90/90` PASS!)* | Không bị ai chặn — vào thẳng `YL-015`. |
| **Tab A** | **Trống hàng chờ V1** *(vừa xong Probe 3 ngôn ngữ `5ff0dfcc` + `903fa02f`, `MỚI-12A` `22807059`+`105a3b93`, thẻ bằng chứng Lượt 12 `3c1f3aeb`)*. | Chờ **Gaia** mở `MỚI-12B` (phối hợp K 3 assertion `securityGuard.ts`) và chốt PA1/PA2 cho `MỚI-12D` (nửa consumer). |
| **Tab N** | **Đã hoàn tất 100% giấy tờ lãnh địa N** ([GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) `4ba2aab8`, [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md) `e91f4d08`, [SO-UAT.md](SO-UAT.md) `384c5e6a`, [trang-thai/TAB-N.md](trang-thai/TAB-N.md)). | Chờ **User/Gaia** nạp 2 tệp nguồn `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) & `RECHECK-2026-12-09.md` nếu cần đối chiếu kín `D3–D12`; chờ **User** kiểm lại `UAT-BUG-001..003` trên điện thoại; chờ **Gaia** chạy Lượt 12. |
