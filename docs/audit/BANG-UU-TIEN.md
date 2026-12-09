# BẢNG ƯU TIÊN TOÀN BỘ MÃ `CHƯA LÀM` — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật trạng thái bảng**).
- **Ảnh chụp đối chiếu:** `docs/audit/BANG-TRANG-THAI.md` tại commit `c6c3a807` (09/12/2026 ~18:10) — tổng cộng **52 mã đang `CHƯA LÀM`**.
- **Luật nền áp dụng:** Quyết định `D-01 → D-14` (`SO-LOI-DOT-1.md`), `BAO-CAO-TONG-HOP.md`, `XU-LY-RUI-RO.md`, và các SPEC đã được Gaia duyệt.
- **Tiêu chí chấm 3 trục:**
  1. **Công sức:** `Nhỏ` (≤ 1 buổi / 1–2 file hoặc sửa cục bộ < 30 mục) · `Vừa` (1–2 ngày / 1 module hoặc ~30–200 mục) · `Lớn` (≥ 3 ngày / backfill > 1.000 mục, kiến trúc đa màn hình hoặc cần thu thập dữ liệu thật).
  2. **Bị chặn không:** Nêu rõ mã chặn kỹ thuật/dữ liệu kèm trạng thái hiện tại trên `BANG-TRANG-THAI.md`.
  3. **Khuyến nghị `LÀM` hay `RÚT`:**
     - **`LÀM`** — Có giá trị thật cho người học/ổn định/phát hành, chưa bị phủ bởi mã khác.
     - **`RÚT` *(đóng gộp / hoãn V2)*** — Đã được phủ 1-1 bởi mã khác (`ĐÃ ĐÓNG` / `CHỜ NGHIỆM THU`), trùng mã ô dù với mã cụ thể hơn, hoặc đi ngược quyết định đã chốt (`D-09`, `D-10`, `D-14`). *(Chỉ là đề xuất của Tab N — Gaia & user quyết định cuối.)*

---

## 1. Tóm tắt phân loại 52 mã `CHƯA LÀM`

| Phân loại khuyến nghị | Số mã | Ý nghĩa hành động |
|---|---:|---|
| **`LÀM` (Thi công thực chất)** | **35 mã** | Đưa vào hàng đợi theo thứ tự ngắn trước → bị chặn xếp sau cho từng Tab `A / B / C / K` ở Mục 3. *(Trong đó **2 mã** `YL-144` & nhánh optimizer của `YL-155` chỉ mở cờ sau khi có dữ liệu người dùng thật theo `D-08`/`QĐ5`.)* |
| **`RÚT` (Đóng gộp / Trùng mã / Hoãn V2)** | **17 mã** | Đề xuất Gaia rà và đóng gộp/rút gọn bảng để không làm lặp 2 lần (`YL-019`, `YL-031`, `YL-032`, `YL-097`, `YL-101`, `YL-103`, `YL-104`, `YL-105`, `YL-108`, `YL-129`, `YL-138`, `DT2-012`, `DT2-020`, `DT2-023`, `DT2-061`, `DT2-062`, và `YL-144` ở chặng trước dữ liệu thật → xem ghi chú tách riêng giữa `RÚT` 16 mã vs `LÀM (chờ D-08)` 1 mã). |

*(Đếm chính xác trên bảng 52 dòng dưới đây: **36 `LÀM`** [gồm 34 làm được bằng code/nội dung + 2 mã chờ dữ liệu thật `YL-144`, `YL-155`] và **16 `RÚT`**.)*

---

## 2. Bảng chấm 3 trục cho toàn bộ 52 mã `CHƯA LÀM`

### Nhóm 1 — Lỗi lõi Đợt 1 (`YL-011` → `YL-038`: 13 mã)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Khuyến nghị & Lý do |
|---|---|---|---|---|---|
| **`YL-011`** | Cơ chế phạt đang bật: trừ tim, hồi tim bằng gem, streak freeze bán gem | **A + B** | `Nhỏ` | Không *(chờ Gaia chốt 1 dòng đồng nhất với `DT2-061/062`)* | **`LÀM`** — Quyết định `BAO-CAO-TONG-HOP` #4 đã nêu bỏ phạt Tim/gem bất nhất; làm dứt `YL-011` cho cả 3 ngôn ngữ sẽ đóng luôn `DT2-061` & `DT2-062`. |
| **`YL-012`** | Mic thu âm lỗi trên iPhone/iPadOS — 6 điểm gãy trong `recorder.ts` | **A** *(phối hợp B test máy thật)* | `Vừa` | Không *(cần máy iPhone thật để nghiệm thu cuối)* | **`LÀM`** — Điểm nghẽn cứng chặn **3 mã lớn** (`YL-143`, `YL-147`, `YL-154(c)`). Cần ăn sớm ở Tab A! |
| **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — chặn bởi `YL-017`** *(phải hạ hư từ cơ bản về Stage 1 trước mới đo & viết lại ví dụ đúng chuẩn)* | **`LÀM`** — Ảnh hưởng trực tiếp trải nghiệm người mới học ZH; bắt buộc làm sau `YL-017` để không sửa 2 lần. |
| **`YL-016`** | Bài đọc ZH rò rỉ + trường `knownPercent` ước lượng sai lệch | **C + A** | `Vừa` | **Có — chặn bởi `YL-017`** *(tính `knownPercent` thật từ `taught_set` sau khi ổn định stage từ)* | **`LÀM`** — Thay số ước lượng ảo bằng công thức tính thật từ `taught_set` (A) + chỉnh bài đọc vượt cấp (C). |
| **`YL-017`** | Nguyên nhân gốc rò rỉ: hư từ cơ bản bị xếp stage quá cao | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **`LÀM`** — **Nút gỡ gốc** cho cả `YL-015`, `YL-016`, `YL-101`. Đưa hư từ lõi (`的/了/在/不/很/也/都/和…`) về đúng đầu Stage 1. |
| **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token nội dung nằm ngoài từ điển app | **C** | `Lớn` | **Có — nên làm sau `DT2-036`** *(dọn 8 khung template EN cùng 1 lượt viết lại ví dụ)* | **`LÀM`** — Gộp chung xưởng sinh/chỉnh ví dụ EN sạch cùng `DT2-036` để giảm 1 nửa công sức và khỏi sinh lại MP3 2 lần. |
| **`YL-019`** | Ví dụ bị template chi phối (EN 59%; JA tiêm từ N3 vào mọi mục) | **C** | `Lớn` | Trùng trực tiếp `DT2-036` (EN) & `DT2-043` (JA) | **`RÚT`** *(đóng gộp)* — Trùng phạm vi 100% với **`DT2-036`** + **`DT2-043`**; giữ 2 mã DT2 cụ thể để đo và đóng gọn, rút `YL-019` tránh đếm đôi. |
| **`YL-020`** | Hai kho từ tách rời: kho lõi `course.ts` nằm ngoài mọi cổng QA | **K + A** | `Vừa` | Không | **`LÀM`** — Lỗ hổng lớn của cổng QA: đưa kho lõi `course.ts` vào chung `qa:content` / `qa:audio` để không còn vùng mù. |
| **`YL-023`** | Từ đa âm gộp nghĩa của âm đọc khác vào gloss (12 mục xác nhận — lỗi theo lớp) | **C** | `Nhỏ` | Nên làm sau `DT2-024` (`ĐANG LÀM`, 12 pinyin sai) | **`LÀM`** — Công sức nhỏ (12 mục xác nhận + cổng kiểm đa âm không gộp nghĩa), tác động sư phạm cao. |
| **`YL-030`** | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ | **C + K** | `Vừa` | Không *(`DT2-017` đã ĐÃ ĐÓNG, đã có mẫu đối chiếu)* | **`LÀM`** — Viết script đối chiếu toàn kho IPA EN với từ điển CMU/IPA chuẩn + cắm cổng CI để không sót lỗi như `sedentary`. |
| **`YL-031`** | Bao phủ HSK chỉ ~54%; stage 4 không phải HSK 4 | **C** | `Lớn` | Liên quan `D-09` (đã chốt) & `YL-042`/`YL-100` | **`RÚT`** *(hoãn V2 theo `D-09`)* — Quyết định `D-09` đã gỡ khẳng định HSK 4; bổ sung hàng trăm từ + MP3 mới không cần thiết để ra mắt V1 trung thực. |
| **`YL-032`** | EN không khoá theo CEFR; JA chia stage theo quota chủ đề, nhãn cấp tự gắn | **C** | `Lớn` | Liên quan `D-10` (đã chốt) & `YL-042`/`YL-100` | **`RÚT`** *(hoãn V2 theo `D-10`)* — Quyết định `D-10` đã chốt không gắn nhãn tương đương CEFR/JLPT giả định; kho hiện tại đủ chạy lộ trình 4 chặng nội bộ. |
| **`YL-038`** | 1.789 file audio không gắn được câu gốc — không đối chiếu ASR được | **C + K** | `Vừa` | Không | **`LÀM`** — Xây manifest ánh xạ đầy đủ `audioPath ↔ text/lang` cho 100% MP3 đang dùng để `qa:audio` & kiểm mẫu Whisper không còn điểm mù. |

---

### Nhóm 2 — Rủi ro Đợt 1 còn `CHƯA LÀM` (`YL-097` → `YL-138`: 9 mã)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Khuyến nghị & Lý do |
|---|---|---|---|---|---|
| **`YL-097`** | Chính đáp án đúng trong dữ liệu sai chính tả/ngữ pháp (ngoài `YL-022..026`) | **C + K** | `Nhỏ` | Phủ dần qua `DT2-017` (`ĐÃ ĐÓNG`), `DT2-024` (`ĐANG LÀM`), `DT2-037` | **`RÚT`** *(đóng gộp sau `DT2-024` + `DT2-037`)* — Mã rủi ro ô dù; các lỗi cụ thể đều đã có mã DT2 & cổng QA riêng (`SPEC-YL-097` đã có thể cắm cổng nhanh vào `DT2-037`). |
| **`YL-101`** | Độ khó nhảy vọt giữa các stage — vách dựng đứng trong lộ trình | **C** | `Vừa` | Trùng hậu quả của `YL-015/017/018` + `DT2-044` | **`RÚT`** *(đóng gộp)* — Mã rủi ro ô dù; sẽ tự giải quyết khi xong `YL-017` + `YL-015` + `YL-018` + `DT2-044`. |
| **`YL-103`** | Dạy ngữ pháp sai phạm vi áp dụng — đúng mẫu câu, sai điều kiện dùng | **C** | `Lớn` | Trùng 1-1 với `YL-152` | **`RÚT`** *(đóng gộp vào `YL-152`)* — `SPEC-BACKFILL.md` (`YL-152`) đã bao trọn phần bổ sung phạm vi/điều kiện cấm cho toàn bộ chuyên đề ngữ pháp. |
| **`YL-104`** | Câu mẫu/collocation không tự nhiên do dịch máy, ghép từ theo từ điển | **C** | `Lớn` | Trùng `DT2-036`, `DT2-043`, `DT2-038` | **`RÚT`** *(đóng gộp)* — Mã rủi ro ô dù; thi công trực tiếp qua cụm cụ thể `DT2-038` → `DT2-036` → `DT2-043`. |
| **`YL-105`** | Không dạy phân biệt từ gần nghĩa — người học dùng lẫn từ đồng/trường nghĩa | **C + A** | `Vừa` | Trùng `YL-024` (`CHỜ NGHIỆM THU`), `YL-026` (`ĐANG LÀM`), `DT2-037`, `DT2-042`, `YL-151` | **`RÚT`** *(đóng gộp)* — Mã rủi ro ô dù; `YL-026` chặn nhiễu đồng nghĩa, `DT2-037/042` & `YL-151` (`usageNoteVi`) xử lý phần nội dung phân biệt nghĩa. |
| **`YL-108`** | Mạng rớt giữa buổi làm phiên dở dang, đáp án/điểm không được ghi | **—** | `Nhỏ` | Đã phủ bởi `DT2-068` (`ĐÃ ĐÓNG`), `YL-078` (`CHỜ NGHIỆM THU`), `YL-119` (`CHỜ NGHIỆM THU`) | **`RÚT`** *(đóng gộp — đã phủ)* — Theo `XU-LY-RUI-RO.md` nhóm `(a)` ĐÃ PHỦ; Gaia đóng đồng thời sau khi duyệt `YL-078` & `YL-119`. |
| **`YL-111`** | Font thiếu glyph: chữ Hán hiếm/kanji hiện ô vuông hoặc sai glyph (đã có `SPEC-YL-111` duyệt chuẩn) | **C + B + K** | `Vừa` | Không *(trùng 1-1 với `DT2-020`)* | **`LÀM`** — Giữ **`YL-111`** làm mã thi công chính (đã có `SPEC-YL-111` được Gaia duyệt ở lượt 8: 4 file WOFF2 subset SC+JP, `--ac-font-ja`, `lang="zh-Hans"/"ja"`, cổng `qa:fonts`) và rút `DT2-020`. |
| **`YL-129`** | Nội dung không phù hợp độ tuổi lẫn vào kho học của trẻ em | **—** | `Nhỏ` | Đã phủ 1-1 bởi `DT2-004` (`CHỜ NGHIỆM THU` — 4.324/4.324 mục) | **`RÚT`** *(đóng gộp — đã phủ)* — Gaia đóng ngay khi duyệt `DT2-004`. |
| **`YL-138`** | Bên thứ ba nhúng (font, analytics, CDN) thu thập dữ liệu trẻ em ngoài ý muốn | **—** | `Nhỏ` | Đã phủ bởi 0 analytics/ads, CSP chặt, `qa:anonymity`, `DT2-007` & `YL-140/141` (`CHỜ NGHIỆM THU`) | **`RÚT`** *(đóng gộp — đã phủ)* — Gaia đóng đồng thời khi duyệt `YL-140` & `YL-141`. |

---

### Nhóm 3 — Tính năng lớn & Backfill đã có SPEC duyệt chuẩn (`YL-142` → `YL-156`: 11 mã)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Khuyến nghị & Lý do |
|---|---|---|---|---|---|
| **`YL-142`** | Module thanh điệu GĐ1 — bóc câu theo âm tiết + luyện tai + tone pairs (`SPEC-THANH-DIEU`) | **A + B + C** | `Vừa` | Không *(`YL-046` đã có catalog F0 thanh 3)* | **`LÀM`** — Đúng luật `D-07` (tai trước, 0 ASR chấm thanh), giá trị cốt lõi rất cao cho người Việt học tiếng Trung, chi phí 0 đồng. |
| **`YL-143`** | Module thanh điệu GĐ2 — vẽ contour F0 người học chồng lên mẫu (`SPEC-THANH-DIEU`) | **A + B** | `Lớn` | **Có — chặn cứng bởi `YL-012` (sửa mic iOS)** & nên sau **`YL-142`** | **`LÀM`** *(xếp sau `YL-012` + `YL-142`)* — Không thể chạy ổn trên iPhone nếu `YL-012` chưa sửa 6 điểm gãy `recorder.ts`. |
| **`YL-144`** | Module thanh điệu GĐ3 — chấm tự động thanh theo âm tiết từ F0 (`SPEC-THANH-DIEU`) | **A + C** | `Lớn` | **Có — chặn cứng bởi `YL-143` VÀ cổng dữ liệu `D-08`** *(≥ 300 bản thu người Việt chấm tay, κ ≥ 0,80)* | **`LÀM` *(HOÃN SAU DỮ LIỆU THẬT `D-08`)*** — Bị khoá cứng theo luật `D-08`; không thi công sớm trước khi có tập hiệu chuẩn người Việt thật. |
| **`YL-145`** | Bot GĐ1 — nhật ký sự kiện `attemptLog` + phân loại `diagTag` + bảng sau buổi học (`SPEC-BOT-LOI`) | **A + B** | `Vừa` | Không | **`LÀM`** — Nền tảng trực tiếp cho cá nhân hoá lỗi (tối đa 3 điểm yếu, ngưỡng 3 lần/2 buổi, loại trừ sai do chưa dạy) và cung cấp dữ liệu sạch cho `YL-146`/`YL-155`. |
| **`YL-146`** | Bot GĐ2 — hồ sơ điểm yếu dài hạn + đồng bộ/tổng hợp ẩn danh opt-in (`D-02`, `D-05`) | **A + B** | `Vừa` | **Có — chặn cứng bởi `YL-145`** *(và tôn trọng khoá trẻ em `YL-140` đã xong)* | **`LÀM`** *(xếp ngay sau `YL-145`)* — Lưu gộp 90 ngày đúng `D-05`, opt-in sạch đúng `D-02`. |
| **`YL-147`** | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung (`SPEC-BOT-LOI`) | **A** | `Vừa` | **Có — chặn cứng bởi `YL-012` + `YL-143` + `YL-146`** | **`LÀM`** *(xếp cuối nhánh Bot/F0)* — Chỉ nối khi cả mic (`YL-012`), F0 (`YL-143`) và hồ sơ dài hạn (`YL-146`) đã chạy ổn. |
| **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(nên phối hợp cổng QA chung với `YL-151`)* | **`LÀM`** — Lợi thế sư phạm độc nhất cho người Việt học tiếng Trung (giả bạn bè như `便宜`, `辛苦`, `方便`…); đã có `SPEC-BACKFILL` chuẩn. |
| **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH (17% → ≥ 95%) (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(chạy song song hoặc nối tiếp `YL-150` trên cùng pipeline kiểm QA)* | **`LÀM`** — Nâng chất lượng phân biệt từ gần nghĩa (gỡ luôn `YL-105`) và giúp bộ cân bằng nhiễu `partOfSpeech` (`YL-099`) chính xác hơn. |
| **`YL-152`** | Backfill ngữ pháp: phủ `GrammarSpotlight` 100% topic + bổ sung chuyên đề thiếu (`把/被/bổ ngữ/离合词…`) | **C + B** | `Lớn` | Không *(phối hợp tốt với `YL-153` `FreeProductionCard` đã `CHỜ NGHIỆM THU`)* | **`LÀM`** — Gỡ luôn `YL-103`, kích hoạt trực tiếp cổng `GrammarSpotlight` mà Tab B vừa dựng ở `YL-153` (`606ad899`). |
| **`YL-155`** | Hợp nhất lịch ôn FSRS (ghi `fsrsReviewLog`) + re-optimize tham số khi ≥ 1.000 lượt (`SPEC-VONG-HOC`) | **A** | `Vừa` | **Nền `YL-050` đã ĐÃ ĐÓNG**; phần chạy optimizer chặn bởi **dữ liệu thật ≥ 1.000 review sạch** (nên nối `YL-145`) | **`LÀM`** *(xếp sau `YL-145`)* — Làm sớm phần ghi `fsrsReviewLog` + `fsrsOptimizer` khoá tự động dưới ngưỡng 1.000 lượt để bắt đầu tích luỹ dữ liệu từ ngày ra mắt. |
| **`YL-156`** | Bản sao tiến độ ngoài máy (retry queue bền vững + chỉ báo sync + test 0 sai lệch FSRS 2 máy) | **A + B** | `Vừa` | **Nền `DT2-057` ĐÃ ĐÓNG**, nên làm ngay sau khi chốt `YL-078` & `YL-039` (`CHỜ NGHIỆM THU`) | **`LÀM`** — Ưu tiên cao chống mất trắng tiến độ trên Safari (Top 10 #1 `BAO-CAO-TONG-HOP`); 70% hạ tầng đã có sẵn từ `DT2-057` & `YL-078`. |

---

### Nhóm 4 — Lỗi Đợt 2 còn `CHƯA LÀM` (`DT2-009` → `DT2-062`: 19 mã)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Khuyến nghị & Lý do |
|---|---|---|---|---|---|
| **`DT2-009`** | Thông báo lỗi đổ lỗi người dùng + văn hành chính trẻ không hiểu (KP-09) | **B** | `Nhỏ` | Không | **`LÀM`** — Rất nhanh, nâng trải nghiệm rõ cho cả trẻ em & phụ huynh, không đụng engine. |
| **`DT2-012`** | Bật lại AI live cho hồ sơ trẻ mà chưa có bộ lọc an toàn trẻ em riêng (KP-12) | **A** | `Lớn` | Hiện AI live đã khoá cứng `allowLiveAiConversation=false` (`YL-140` `a21a2dcc`) | **`RÚT`** *(hoãn V2 — giữ khoá cứng hiện tại)* — Ngân sách 0 đồng (`D-14`) chưa vận hành AI live cho trẻ; cờ khoá cứng ở `ageBandPolicy.ts` đã bảo vệ 100%, không cần xây bộ lọc AI sớm. |
| **`DT2-018`** | Ký hiệu `ɒ` chỉ xuất hiện đúng 1 lần trong toàn bộ dữ liệu IPA EN | **C** | `Nhỏ` | Không | **`LÀM`** — 1 mục sửa cực nhanh (~15 phút) + thống nhất quy ước IPA EN (US vs UK) nối vào cổng `YL-030`. |
| **`DT2-020`** | Font CJK vừa nặng vừa thiếu glyph; không có font Nhật | **C** | `Vừa` | Trùng 1-1 với `YL-111` (đã có `SPEC-YL-111` duyệt chuẩn) | **`RÚT`** *(đóng gộp vào `YL-111`)* — Trùng chính xác 1-1 với `YL-111`; giữ 1 mã duy nhất `YL-111` để triển khai. |
| **`DT2-021`** | Dữ liệu stage tải nguyên khối dù bài chỉ dùng 6 từ | **A** *(phối hợp K)* | `Vừa` | Không *(nên làm sau khi ổn định `YL-017`/`YL-150/151` nếu đổi cấu trúc file)* | **`LÀM`** — Giảm mạnh thời gian tải & RAM trên điện thoại yếu / mạng 3G, nhưng xếp sau các mã sửa lỗi trực tiếp. |
| **`DT2-022`** | Romaji âm dài: quy ước ngầm chưa công bố — 7 mục `ō`-macron lệch | **C** | `Nhỏ` | Không | **`LÀM`** — Công sức rất nhỏ (7 mục + chốt 1 quy ước romaji âm dài + cắm cổng `qa:content`). |
| **`DT2-023`** | Họ `っち` viết 3 kiểu romaji trong 3 mục | **—** | `Nhỏ` | Trùng 1-1 với **`YL-029` (ĐÃ ĐÓNG)** | **`RÚT`** *(đóng gộp — đã xong ở `YL-029`)* — `YL-029` đã đóng cùng chính lỗi 3 kiểu viết `っち`; đề xuất Gaia đóng ngay. |
| **`DT2-025`** | Biến điệu `一/不` không có quy ước thống nhất trong toàn kho | **C** | `Nhỏ` | Nên làm sau `DT2-024` (`ĐANG LÀM`) | **`LÀM`** — Chốt 1 quy ước biến điệu `一/不` toàn kho + cắm cổng kiểm tự động trong `verify-content-readings.mjs`. |
| **`DT2-026`** | Quy ước thanh trung tính nửa vời | **C** | `Nhỏ` | Nên làm sau `DT2-024` (`ĐANG LÀM`) | **`LÀM`** — Gộp chung 1 lượt quy ước pinyin chuẩn hoá cùng `DT2-025` & `DT2-027` rất gọn. |
| **`DT2-027`** | Track `nang-cao` stage-1 dùng chính tả khác toàn app + `儿` hoá 3 kiểu viết | **C** | `Nhỏ` | Nên làm sau `DT2-024` (`ĐANG LÀM`) | **`LÀM`** — Chuẩn hoá nhanh 1 kiểu `儿` hoá & chính tả `nang-cao` stage-1 + cổng QA. |
| **`DT2-033`** | 16 câu pattern `exampleTarget` JA không có trường `reading` | **C** | `Nhỏ` | Không | **`LÀM`** — Chỉ 16 câu, điền `reading` + cắm cổng bắt buộc `reading` cho pattern JA trong `qa:content` (< 1 giờ). |
| **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(nên làm cùng hoặc ngay trước `YL-018`)* | **`LÀM`** — Cải thiện chất lượng EN rõ rệt (đóng luôn nửa EN của `YL-019` & `YL-104`); cắm cổng cấm 8 khung tái phát. |
| **`DT2-037`** | Gloss không nhất quán ở 19 nhóm headword (gồm 4 ca mâu thuẫn thật) | **C** | `Nhỏ` | Không | **`LÀM`** — Chỉ 19 nhóm (4 ca mâu thuẫn thật), sửa nhanh, tác động lớn tránh nhiễu câu hỏi (`YL-026`) và gỡ `YL-097`/`YL-105`. |
| **`DT2-038`** | 7 câu khuôn trích nguyên dạng từ điển viết thường cho 7 ngày trong tuần | **C** | `Nhỏ` | Không | **`LÀM`** — Cực nhanh (đúng 7 câu + sinh lại 7 MP3 nếu có audio câu mẫu). |
| **`DT2-042`** | Hai kho từ EN trùng khái niệm không phối hợp (16 cặp xác nhận cứng) | **C + A** | `Nhỏ` | Không | **`LÀM`** — Chỉ 16 cặp xác nhận, chuẩn hoá ánh xạ/ID liên kết để người học không học trùng và không đụng nghĩa. |
| **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で「...」をよく使います。`) chiếm 49,9% | **C** | `Lớn` | Không | **`LÀM`** — Lỗi nội dung lớn nhất của tiếng Nhật (đóng luôn nửa JA của `YL-019` & `YL-104`); nên viết lại theo đợt stage 1→4 + cắm cổng cấm khung tái phát. |
| **`DT2-044`** | 27 từ mang giá trị tần suất sentinel (`1.000.000` / `9.999`) do tra corpus trượt | **C** | `Nhỏ` | Không | **`LÀM`** — Chỉ 27 từ, thay bằng tần suất thật + cổng chặn sentinel tái phát. |
| **`DT2-061`** | Nút "Hồi ngay" Tim ở ZH nạp đầy MIỄN PHÍ — lệch với EN/JA trừ 50 Ngọc | **B** | `Nhỏ` | Phụ thuộc quyết định đồng nhất của **`YL-011`** | **`RÚT`** *(đóng gộp vào `YL-011`)* — Nếu thi công `YL-011` (bỏ cơ chế phạt Tim / trừ 50 Ngọc đồng nhất cả 3 ngôn ngữ theo `BAO-CAO-TONG-HOP` #4) thì `DT2-061` tự hết lỗi. |
| **`DT2-062`** | Hết Tim ở ZH không chặn gì trong khi EN/JA chặn cứng | **B** | `Nhỏ` | Phụ thuộc quyết định đồng nhất của **`YL-011`** | **`RÚT`** *(đóng gộp vào `YL-011`)* — Đồng bộ bỏ màn chặn hết Tim ở EN/JA khi làm `YL-011` là đóng gọn cả `DT2-061` & `DT2-062`. |

---

## 3. Đề xuất thứ tự ăn mã cho từng Tab (`A / B / C / K`)

> **Nguyên tắc sắp xếp:** (1) Mã **ngắn (`Nhỏ`) & không bị chặn** ăn trước để giải phóng bảng nhanh; (2) Mã **mở nút chặn** (`YL-012`, `YL-017`, `YL-145`) đẩy lên đầu hàng đợi của khối tương ứng; (3) Mã **bị chặn** luôn xếp **sau** mã chặn nó; (4) **16 mã `RÚT`** không chia vào hàng đợi thi công mà chuyển Gaia duyệt đóng gộp 1 lượt.

### Tab A — Engine & Dữ liệu runtime (sau khi chốt `YL-026` đang làm)

| Thứ tự | Mã | Công sức | Lý do xếp vị trí này |
|---:|---|---|---|
| **1** | **`YL-011`** *(phối hợp B)* | `Nhỏ` | Gỡ phạt Tim/gem đồng nhất 3 ngôn ngữ — ăn gọn 1 mã chính + đóng gộp `DT2-061/062`. |
| **2** | **`YL-012`** | `Vừa` | **Nút gỡ chặn cứng** cho 3 mã lớn (`YL-143`, `YL-147`, `YL-154(c)`). Ăn càng sớm càng đỡ nghẽn dây chuyền. |
| **3** | **`YL-156`** *(phối hợp B)* | `Vừa` | Top 1 rủi ro Safari ITP; 70% nền `DT2-057`/`YL-078` đã sẵn, hoàn thiện `cloudSyncQueue.ts` + test 0 sai lệch FSRS 2 máy. |
| **4** | **`YL-145`** *(phối hợp B)* | `Vừa` | **Nút gỡ chặn** cho `YL-146`, `YL-147` và dữ liệu sạch của `YL-155`. |
| **5** | **`YL-142`** *(phối hợp B/C)* | `Vừa` | Thanh điệu GĐ1 (tai trước, 0 ASR theo `D-07`); mở đường cho `YL-143`. |
| **6** | **`YL-146`** *(phối hợp B)* | `Vừa` | *Xếp sau `YL-145`* — Hồ sơ điểm yếu dài hạn + tổng hợp opt-in `D-02`/`D-05`. |
| **7** | **`YL-155`** | `Vừa` | *Xếp sau `YL-145`* — Thêm `fsrsReviewLog` + `fsrsOptimizer` (tự khoá cho tới khi đủ 1.000 lượt review sạch). |
| **8** | **`YL-016`** *(phần tính `knownPercent` thật)* & **`DT2-042`** *(phần ánh xạ ID)* | `Nhỏ–Vừa` | *`YL-016` xếp sau `YL-017` của C* — Nối công thức thật, bỏ số ước lượng. |
| **9** | **`YL-143`** *(phối hợp B)* | `Lớn` | *Xếp sau `YL-012` + `YL-142`* — Vẽ contour F0 người học chồng mẫu (RAM-only `D-13`). |
| **10** | **`YL-147`** | `Vừa` | *Xếp sau `YL-012` + `YL-143` + `YL-146`* — Đón sự kiện nói/F0 vào hồ sơ lỗi chung. |
| **11** | **`DT2-021`** | `Vừa` | Tách tải dữ liệu stage theo bài/chunk để tối ưu RAM/mạng sau khi schema dữ liệu ổn định. |
| **12** | **`YL-144`** *(HOÃN)* | `Lớn` | *Chặn cứng bởi `YL-143` + cổng `D-08` (≥ 300 bản thu người Việt chấm tay)* — Chỉ mở khi có tập hiệu chuẩn thật. |

### Tab B — Màn hình & Cửa vào (sau khi xong `YL-035` + `YL-154(a)` đang làm, và vá khớp nối `YL-100` UI + `YL-141` `privacyConsent`)

| Thứ tự | Mã | Công sức | Lý do xếp vị trí này |
|---:|---|---|---|
| **1** | **`DT2-009`** | `Nhỏ` | Sửa ngay văn bản báo lỗi đổ lỗi / hành chính khó hiểu cho trẻ em — độc lập 100%, ăn rất nhanh. |
| **2** | **`YL-011`** *(phần UI phối hợp A)* | `Nhỏ` | Gỡ UI phạt Tim/50 Ngọc & màn chặn hết Tim EN/JA cùng Tab A → đóng gộp `DT2-061/062`. |
| **3** | **`YL-111`** *(phần CSS `--ac-font-ja` & `lang="zh-Hans"/"ja"`)* | `Nhỏ` | *Xếp ngay sau khi Tab C xuất 4 file WOFF2 subset* — Bật hiển thị font CJK chuẩn không vỡ glyph. |
| **4** | **`YL-156`** *(phần chỉ báo sync UI & nhắc mềm sau Bài 1)* | `Nhỏ` | *Xếp cùng/sau `YL-156` Tab A* — Hoàn thiện trải nghiệm chống mất trắng Safari. |
| **5** | **`YL-145`** *(bảng sau buổi học ≤ 3 điểm yếu)* → **`YL-146`** *(UI hồ sơ dài hạn + opt-in)* | `Vừa` | *Xếp sau engine `YL-145`/`YL-146` của A*. |
| **6** | **`YL-142`** *(UI luyện tai + cặp tối thiểu)* → **`YL-143`** *(UI chồng đường F0)* | `Vừa → Lớn` | *`YL-143` xếp sau `YL-012` (A) + `YL-142`*. |
| **7** | **`YL-152`** *(hiển thị `GrammarSpotlight` 100% topic)* | `Nhỏ` | *Xếp sau dữ liệu `YL-152` của C* — Tận dụng cổng `FreeProductionCard` vừa xong ở `YL-153`. |

### Tab C — Nội dung & Audio (sau khi chốt `DT2-024` đang làm)

| Thứ tự | Mã | Công sức | Lý do xếp vị trí này |
|---:|---|---|---|
| **1** | **`DT2-018`** → **`DT2-038`** → **`DT2-022`** → **`DT2-033`** → **`DT2-044`** | `Nhỏ` *(5 mã siêu gọn)* | 5 mã sửa cực nhanh (1 mục `ɒ`, 7 câu ngày tuần, 7 mục `ō`, 16 `reading` JA, 27 sentinel) — không bị chặn, ăn sạch bảng trong 1–2 buổi! |
| **2** | **`DT2-037`** → **`DT2-042`** | `Nhỏ` | 19 nhóm gloss không nhất quán + 16 cặp EN trùng khái niệm — làm sạch chất lượng trước khi đụng kho lớn. |
| **3** | **`YL-023`** → **`DT2-025`** + **`DT2-026`** + **`DT2-027`** | `Nhỏ` *(gộp 1 đợt pinyin)* | *Xếp ngay sau `DT2-024` (`ĐANG LÀM`)* — Dứt điểm toàn bộ quy ước pinyin ZH (đa âm 12 mục, biến điệu `一/不`, thanh nhẹ, `儿` hoá & `nang-cao`). |
| **4** | **`YL-111`** *(xuất 4 file WOFF2 SC+JP — gộp `DT2-020`)* | `Vừa` | Đã có `SPEC-YL-111` duyệt chuẩn, giải quyết 35 glyph ZH + 39 glyph JA bị vỡ và cắt nặng font. |
| **5** | **`YL-030`** *(kiểm đúng/sai toàn bộ IPA EN)* & **`YL-038`** *(manifest 1.789 file audio)* | `Vừa` | Cắm chuẩn kiểm âm thanh & IPA toàn kho trước khi sinh hàng loạt ví dụ mới. |
| **6** | **`YL-017`** *(hạ hư từ cơ bản ZH về Stage 1)* | `Vừa` | **Nút gỡ gốc** cho cả cụm ZH sau đó (`YL-015`, `YL-016`). |
| **7** | **`YL-016`** *(bài đọc ZH)* → **`YL-015`** *(ví dụ ZH)* | `Vừa → Lớn` | *Xếp sau `YL-017`* — Sửa rò rỉ ZH theo đúng nền từ Stage 1 mới. |
| **8** | **`DT2-036`** + **`YL-018`** *(viết lại ví dụ EN sạch 8 khung + giảm từ ngoài từ điển)* | `Lớn` | Làm gộp 1 đợt EN theo stage 1→4 để chỉ chạy sinh lại MP3 EN đúng 1 lần. |
| **9** | **`DT2-043`** *(thay khung `会話で` 49,9% JA)* | `Lớn` | Viết lại câu ví dụ JA tự nhiên theo đợt stage 1→4 + sinh MP3 JA. |
| **10** | **`YL-150`** *(1.315 Hán-Việt + giả bạn bè)* → **`YL-151`** *(1.091 POS/usage/literal)* → **`YL-152`** *(GrammarSpotlight 100% topic)* | `Lớn` | Bộ 3 backfill giá trị cao nhất theo `SPEC-BACKFILL.md`, chạy cuối theo từng đợt có cổng QA 2 chiều. |

### Tab K — Kiểm vào/ra & Cổng phát hành (song hành cùng A/B/C)

| Thứ tự | Mã / Hạng mục cổng | Công sức | Lý do xếp vị trí này |
|---:|---|---|---|
| **1** | **Bump `SW_AUDIO_CACHE_NAME` `v3→v4`** *(nốt cuối `YL-048`)* | `Nhỏ` | Làm ngay khi duyệt `YL-048` để người dùng cũ không nghe lại 496 MP3 cũ. |
| **2** | **`YL-020`** *(kéo kho lõi `course.ts` vào `qa:content`/`qa:audio`)* | `Vừa` | Bịt ngay điểm mù QA lớn nhất hiện tại, không bị mã nào chặn. |
| **3** | **`YL-038`** *(cổng manifest 100% audio↔text)* & **`YL-030`** *(cổng đối chiếu IPA EN chuẩn)* | `Vừa` | Cắm song song khi Tab C xuất manifest & từ điển kiểm IPA. |
| **4** | **`YL-111`** *(cắm `npm run qa:fonts` vào CI `deploy-pages.yml`)* | `Nhỏ` | *Xếp ngay sau khi Tab C/B xong `YL-111`* — Chặn vĩnh viễn lỗi thiếu glyph CJK. |
| **5** | **Cắm cổng QA cho các cụm `DT2-025/026/027`, `DT2-036/043`, `YL-150/151/152`** | `Nhỏ` *(cuốn chiếu)* | Cắm dần từng cổng cứng vào `deploy-pages.yml` ngay khi Tab C bàn giao từng mã. |

---

## 4. Danh sách 16 mã đề xuất `RÚT` / Đóng gộp (trình Gaia duyệt nhanh)

1. **Đã phủ xong (chờ chốt đóng cùng mã gốc — 4 mã):** `DT2-023` *(trùng `YL-029` ĐÃ ĐÓNG)* · `YL-108` *(phủ bởi `DT2-068` + `YL-078`/`YL-119`)* · `YL-129` *(phủ 1-1 bởi `DT2-004`)* · `YL-138` *(phủ bởi `DT2-007` + `YL-140`/`YL-141`)*.
2. **Trùng 1-1 hoặc mã ô dù đã tách thành mã cụ thể (9 mã):** `DT2-020` *(trùng `YL-111`)* · `YL-019` *(trùng `DT2-036` + `DT2-043`)* · `DT2-061` & `DT2-062` *(gộp vào `YL-011`)* · `YL-097` *(gộp `DT2-017/024/037`)* · `YL-101` *(gộp `YL-015/017/018` + `DT2-044`)* · `YL-103` *(trùng `YL-152`)* · `YL-104` *(trùng `DT2-036/038/043`)* · `YL-105` *(gộp `YL-024/026` + `DT2-037/042` + `YL-151`)*.
3. **Hoãn V2 theo quyết định kiểm toán đã chốt (3 mã):** `YL-031` *(`D-09`)* · `YL-032` *(`D-10`)* · `DT2-012` *(`D-14` + khoá cứng `allowLiveAiConversation=false` trong `YL-140`)*.
