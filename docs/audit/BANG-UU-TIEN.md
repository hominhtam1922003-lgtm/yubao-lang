# BẢNG ƯU TIÊN SỐNG — TOÀN BỘ MÃ `CHƯA LÀM` CÒN LẠI — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật trạng thái bảng**).
- **Ảnh chụp sống đối chiếu:** `docs/audit/BANG-TRANG-THAI.md` tại commit `11e53380` (09/12/2026 ~18:48).
- **Tổng quan sổ cái lúc cập nhật:** **`132 ĐÃ ĐÓNG` · `9 ĐÃ RÚT` · `65 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `32 CHƯA LÀM`** *(giảm mạnh **20 mã** so với 52 mã `CHƯA LÀM` ở bản `3825e057`!)*.
- **20 mã vừa được gỡ khỏi hàng chờ `CHƯA LÀM` (đã lật `CHỜ NGHIỆM THU`):**
  `YL-012`, `YL-020`, `YL-023`, `YL-038`, `YL-105`, `YL-111`, `YL-142`, `YL-145`, `YL-146`, `YL-155`, `YL-156`, `DT2-009`, `DT2-018`, `DT2-022`, `DT2-023`, `DT2-027`, `DT2-033`, `DT2-037`, `DT2-038`, `DT2-044`.

---

## 1. Tóm tắt phân loại 32 mã `CHƯA LÀM` còn lại

| Phân loại khuyến nghị | Số mã | Chi tiết |
|---|---:|---|
| **`LÀM` (Thi công thực chất)** | **18 mã** | **17 mã** làm được ngay bằng code/nội dung (4 `Nhỏ` · 5 `Vừa` · 8 `Lớn`) + **1 mã** hoãn sau dữ liệu thật `D-08` (`YL-144`). |
| **`RÚT` / Đóng gộp (trình Gaia duyệt gọn bảng)** | **14 mã** | 5 mã đã phủ hoàn toàn (`YL-097`, `YL-108`, `YL-129`, `YL-138`, `DT2-020`) · 6 mã trùng/ô dù (`YL-019`, `YL-101`, `YL-103`, `YL-104`, `DT2-061`, `DT2-062`) · 3 mã hoãn V2 theo `D-09/D-10/D-14` (`YL-031`, `YL-032`, `DT2-012`). |

---

## 2. Bảng chấm 3 trục cho đủ 32 mã `CHƯA LÀM` hiện hành

### Nhóm A — 18 mã khuyến nghị `LÀM` (sắp theo Công sức `Nhỏ → Vừa → Lớn`)

| Mã | Mô tả tóm tắt | Tab chủ | Công sức | Bị mã khác chặn? | Lý do ưu tiên & ghi chú |
|---|---|---|---|---|---|
| **`YL-011`** | Cơ chế phạt Tim, hồi Tim bằng Ngọc & bán Streak Freeze bằng Ngọc | **A → B** | `Nhỏ` | **Chờ Gaia chốt PA-1/PA-2** ([HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md)) | Làm dứt `YL-011` sẽ gỡ dead code Tim (`disableHeartsPenalty: true` 4/4 band) và đóng gộp luôn `DT2-061` & `DT2-062`. |
| **`DT2-025`** | Biến điệu `一/不` không có quy ước thống nhất trong toàn kho | **C** | `Nhỏ` | Không *(`DT2-024` & `DT2-027` đã `CHỜ NGHIỆM THU`)* | Chốt 1 quy ước biến điệu `一/不` toàn kho + cắm cổng vào `verify-content-readings.mjs`. |
| **`DT2-026`** | Quy ước thanh trung tính nửa vời | **C** | `Nhỏ` | Không *(gộp cùng đợt `DT2-025` rất gọn)* | Đồng bộ thanh nhẹ toàn kho ZH + cổng QA. |
| **`DT2-042`** | Hai kho từ EN trùng khái niệm (16 cặp xác nhận cứng) | **C + A** | `Nhỏ` | Không *(`YL-020` đã đưa `englishCourse.ts` vào QA)* | Chỉ 16 cặp xác nhận, chuẩn hoá ánh xạ tránh học trùng và nhiễu nghĩa. |
| **`YL-017`** | Nguyên nhân gốc rò rỉ ZH: hư từ cơ bản bị xếp stage quá cao | **C** *(A kiểm lộ trình)* | `Vừa` | Không | **Nút gỡ chặn gốc** cho `YL-015`, `YL-016` và `YL-101`. |
| **`YL-030`** | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ | **C + K** | `Vừa` | Không *(`DT2-017` ĐÃ ĐÓNG, `DT2-018` `CHỜ NGHIỆM THU`)* | Đối chiếu toàn kho IPA EN với CMUdict chuẩn + cắm cổng CI. |
| **`YL-016`** | Bài đọc ZH rò rỉ + trường `knownPercent` ước lượng sai lệch | **C + A** | `Vừa` | **Có — xếp sau `YL-017`** | Thay `knownPercent` ước lượng bằng công thức thật từ `taught_set` + chỉnh bài đọc vượt cấp. |
| **`DT2-021`** | Dữ liệu stage tải nguyên khối dù bài chỉ dùng 6 từ | **A** *(phối hợp K)* | `Vừa` | Không *(nên làm sau khi ổn định `YL-017`/`YL-150`)* | Tối ưu tải đầu trang & RAM trên máy yếu/3G. |
| **`YL-147`** | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung (`SPEC-BOT-LOI`) | **A** | `Vừa` | **Có — chặn bởi `YL-143`** *(và nghiệm thu máy thật `YL-012` + `YL-146`)* | Nối cuối dây chuyền Mic → F0 → Hồ sơ dài hạn. |
| **`YL-143`** | Module thanh điệu GĐ2 — vẽ contour F0 người học chồng mẫu (`SPEC-THANH-DIEU`) | **A + B** | `Lớn` | **Có — chờ nghiệm thu máy thật `YL-012`** *(đã `CHỜ NGHIỆM THU`)* & UI `YL-142` | Không mở trước khi `UAT-06` xác nhận `stopWithPcm()` chạy mượt trên iPhone thật. |
| **`YL-015`** | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn | **C** | `Lớn` | **Có — chặn bởi `YL-017`** | Sửa câu ví dụ ZH sau khi hạ hư từ lõi về Stage 1 để không sửa 2 lần. |
| **`DT2-036`** | Kho câu ví dụ EN "loãng": 8 khung chiếm 62% token | **C** | `Lớn` | Không *(làm gộp cùng `YL-018`)* | Thay 8 khung template EN theo từng stage + sinh lại MP3 1 lượt duy nhất. |
| **`YL-018`** | Câu ví dụ EN rò rỉ + 43–51% token ngoài từ điển app | **C** | `Lớn` | **Gộp cùng / xếp ngay sau `DT2-036`** | Làm chung xưởng viết lại ví dụ EN với `DT2-036` để đỡ nhân đôi công audio. |
| **`DT2-043`** | Kho câu ví dụ JA bị 1 khung (`会話で…`) chiếm 49,9% | **C** | `Lớn` | Không | Lỗi nội dung lớn nhất của tiếng Nhật; viết lại tự nhiên theo đợt stage 1→4. |
| **`YL-150`** | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(bảo toàn `ageBand` `DT2-004`)* | Lợi thế độc nhất cho người Việt; có cổng 2 chiều Unihan. |
| **`YL-151`** | Backfill `partOfSpeech`/`usageNoteVi`/`literalVi` cho 1.091 từ ZH (`SPEC-BACKFILL`) | **C + K** | `Lớn` | Không *(nuôi trực tiếp `YL-099`/`YL-026`/`YL-105`)* | Nâng độ phủ từ 17% → ≥ 95%, giúp phân biệt từ gần nghĩa chuẩn. |
| **`YL-152`** | Backfill ngữ pháp: phủ `GrammarSpotlight` 100% topic + chuyên đề thiếu (`SPEC-BACKFILL`) | **C + B** | `Lớn` | Không *(kích hoạt ngay cổng `YL-153` đã có)* | Điền thẳng `productionPromptVi` & `grammarMustMatchRe` sẵn có từ `YL-153`. |
| **`YL-144`** | Module thanh điệu GĐ3 — chấm tự động thanh từ F0 (`SPEC-THANH-DIEU`) | **A + C** | `Lớn` | **Chặn cứng bởi `YL-143` + cổng dữ liệu `D-08`** *(≥ 300 bản thu người Việt chấm tay)* | **HOÃN SAU DỮ LIỆU THẬT `D-08`** — tuyệt đối không mở cờ trước tập hiệu chuẩn thật. |

### Nhóm B — 14 mã khuyến nghị `RÚT` / Đóng gộp (trình Gaia dọn bảng 1 lượt)

| Mã | Nhóm lý do | Căn cứ cụ thể tại `11e53380` |
|---|---|---|
| **`YL-097`** | **Đã phủ 4/4 mã con** | `DT2-017/030` **ĐÃ ĐÓNG**; `DT2-024/037/038/041` & `DT2-031/032` đều đã **`CHỜ NGHIỆM THU`** → đóng đồng thời khi Gaia duyệt 4 mã con. |
| **`YL-108`** | **Đã phủ** | Phủ bởi `DT2-068` (`ĐÃ ĐÓNG`) + `YL-078` + `YL-119` (`CHỜ NGHIỆM THU`). |
| **`YL-129`** | **Đã phủ 1-1** | Phủ 1-1 bởi `DT2-004` (`CHỜ NGHIỆM THU`, 4.324/4.324 mục thật có `ageBand` + hard gate). |
| **`YL-138`** | **Đã phủ** | Phủ bởi 0 ads/analytics, CSP chặt, `DT2-007` + `YL-140` + `YL-141` (`CHỜ NGHIỆM THU`). |
| **`DT2-020`** | **Trùng 1-1** | Trùng chính xác `YL-111` (hiện A+B đã `CHỜ NGHIỆM THU`, bàn giao WOFF2 cho C). |
| **`DT2-061`** & **`DT2-062`** | **Dead code · Gộp `YL-011`** | `ageBandPolicy.ts:69,89,109,129` đã đặt `disableHeartsPenalty: true` cho 4/4 band (xem [HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md)). |
| **`YL-019`** | **Trùng 100%** | Trùng trực tiếp `DT2-036` (EN) + `DT2-043` (JA). |
| **`YL-101`** | **Mã ô dù** | Xử lý qua cụm gốc `YL-017` → `YL-015` + `YL-018` (`DT2-044` đã `CHỜ NGHIỆM THU`). |
| **`YL-103`** | **Trùng 1-1** | Trùng `YL-152` (`GrammarSpotlight` 100% topic + điều kiện áp dụng). |
| **`YL-104`** | **Mã ô dù** | Xử lý qua `DT2-036` + `DT2-043` (`DT2-038`/`DT2-041` đã `CHỜ NGHIỆM THU`). |
| **`YL-031`**, **`YL-032`**, **`DT2-012`** | **Hoãn V2 theo luật chốt** | `D-09` (gỡ cam kết HSK4), `D-10` (gỡ CEFR/JLPT giả định), `D-14` + `allowLiveAiConversation=false` (`YL-140`). |

---

## 3. Thứ tự ăn mã cập nhật cho từng Tab (`A / B / C / K`)

*(Luôn xếp **việc vá khớp nối ngắn của mã đang `CHỜ`** lên đầu [Mục 3.0], rồi mới tới **hàng chờ 18 mã `CHƯA LÀM`** theo nguyên tắc ngắn trước → bị chặn xếp sau.)*

### 3.0 Việc vá khớp nối ngắn (từ `DOI-CHIEU-SPEC.md` — ăn trong < 1 buổi trước khi mở mã mới)
- **Tab K:** Nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3` → **`v4`** (`releaseVersion.ts:11`, `sw.js:3` — khép `YL-048`).
- **Tab A:** Nối `scheduleAutoCloudSync()` vào `srsEngine.ts` (`YL-156`); thêm `weaknessProfile`/`monthlyRollups` (`YL-146`) & `customFsrsWeights`/`fsrsCalibrationReport` (`YL-155`) vào `authService.ts` `backup_v3` + gọi `compactOldAttemptLogs()` ở `main.ts`.
- **Tab B:** Gắn `CloudSyncIndicator` vào `LangShell.ts` (`YL-156`).
- **Tab C:** Xuất 4 file WOFF2 subset SC+JP + `scripts/verify-font-glyphs.mjs` (hoàn tất mảnh C của `YL-111`).

### 3.1 Hàng chờ `CHƯA LÀM` của **Tab A**
1. **`YL-011`** *(Nhỏ — ngay sau khi Gaia chốt PA-1/PA-2 ở `HO-SO-YL-011-DT2-061-062.md`)*.
2. **`DT2-042`** *(Nhỏ — phần ánh xạ ID 16 cặp EN phối hợp C)*.
3. **`YL-016`** *(Vừa — phần tính `knownPercent` thật, xếp sau `YL-017` của C)*.
4. **`DT2-021`** *(Vừa — tách tải chunk stage)*.
5. **`YL-143`** *(Lớn — F0 GĐ2, xếp sau khi `UAT-06` nghiệm thu `YL-012` trên iPhone thật)*.
6. **`YL-147`** *(Vừa — Bot GĐ3, xếp sau `YL-143`)*.
7. **`YL-144`** *(HOÃN — chặn cứng bởi cổng dữ liệu thật `D-08`)*.

### 3.2 Hàng chờ `CHƯA LÀM` & Bàn giao UI của **Tab B**
1. **`YL-011`** *(Nhỏ — dọn dead code Tim + cập nhật nút Freeze ngay sau Tab A)*.
2. *(Bàn giao UI các mã engine vừa `CHỜ NGHIỆM THU`)*: nối `appendAttemptEvent` + `SessionDiagnosticSummary.ts` (`YL-145`) → công tắc opt-in (`YL-146`) & hiển thị `getFsrsTelemetrySummary()` (`YL-155`) → `ToneContourSvg.ts` + UI bóc câu (`YL-142`) → thẻ drill đối chiếu (`YL-105`).
3. **`YL-143`** *(Lớn — UI vẽ contour F0 chồng mẫu, xếp sau engine `YL-143` của A)*.
4. **`YL-152`** *(Nhỏ — mở rộng hiển thị `GrammarSpotlight` nếu cần khi C backfill xong)*.

### 3.3 Hàng chờ `CHƯA LÀM` của **Tab C**
1. **`DT2-025`** + **`DT2-026`** *(Nhỏ — gộp 1 đợt chốt quy ước biến điệu `一/不` & thanh nhẹ)*.
2. **`DT2-042`** *(Nhỏ — chuẩn hoá 16 cặp EN trùng khái niệm cùng Tab A)*.
3. **`YL-030`** *(Vừa — đối chiếu toàn kho IPA EN với từ điển chuẩn + cổng CI cùng K)*.
4. **`YL-017`** *(Vừa — **nút gỡ gốc** hạ hư từ lõi ZH về Stage 1)*.
5. **`YL-016`** *(Vừa — xếp sau `YL-017`)* → **`YL-015`** *(Lớn — xếp sau `YL-017`)*.
6. **`DT2-036`** + **`YL-018`** *(Lớn — làm gộp 1 xưởng viết lại ví dụ EN sạch 8 khung + sinh MP3 1 lần)*.
7. **`DT2-043`** *(Lớn — thay khung `会話で` 49,9% JA theo đợt stage 1→4)*.
8. **`YL-150`** → **`YL-151`** → **`YL-152`** *(Lớn — bộ 3 backfill theo `SPEC-BACKFILL.md`, bảo toàn 100% `ageBand` `DT2-004`)*.

### 3.4 Hàng chờ `CHƯA LÀM` & Cổng CI của **Tab K**
1. **Bump `SW_AUDIO_CACHE_NAME` `v3→v4`** *(khép `YL-048`)* & cắm **`npm run qa:fonts`** *(ngay khi Tab C bàn giao 4 file WOFF2 `YL-111`)*.
2. **`YL-030`** *(cắm cổng đối chiếu toàn bộ IPA EN vào `deploy-pages.yml` cùng Tab C)*.
3. *(Bàn giao từ `YL-146`)*: dựng script xuất báo cáo bất thường nội dung định kỳ JSON/Markdown (`D-06`).
4. Cắm cổng QA cuốn chiếu cho `DT2-025/026`, `DT2-036/043`, `YL-150/151/152` ngay khi Tab C bàn giao.
