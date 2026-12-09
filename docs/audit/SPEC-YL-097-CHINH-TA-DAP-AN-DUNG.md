# ĐẶC TẢ KỸ THUẬT — `YL-097`: SỬA TRIỆT ĐỂ ĐÁP ÁN ĐÚNG SAI CHÍNH TẢ / PINYIN / DỊCH NGHĨA & CỔNG CHỐNG TÁI PHÁT

> **[RÀ SOÁT ĐỒNG BỘ 09/12/2026 (~19:50, commit `dec4824f`) — ĐỀ XUẤT HUỶ SPEC / ĐÓNG GỘP `YL-097` (xem `Q8` trong `DANH-SACH-QUYET-DINH.md`)]**
> Thực tế thi công đã **vượt qua và hoàn tất 100% phạm vi** của đặc tả này qua các mã con riêng lẻ, toàn bộ đã được Gaia nghiệm thu **`ĐÃ ĐÓNG`** trên `BANG-TRANG-THAI.md`:
> - `DT2-024` (34 lỗi pinyin đa âm ZH + cổng cấp câu): **ĐÃ ĐÓNG** (Lượt 10)
> - `DT2-037` (19 nhóm headword gloss / 4 ca mâu thuẫn thật): **ĐÃ ĐÓNG** (Lượt 10)
> - `DT2-038` (7 ngày trong tuần viết hoa EN + đồng bộ manifest): **ĐÃ ĐÓNG** (Lượt 10)
> - `DT2-041` (4 lỗi dịch VI `500`/`收款`/`初一` + cổng CJK-in-VI): **ĐÃ ĐÓNG** (Lượt 9)
> - Toàn bộ mã nền liên quan (`DT2-017`, `DT2-030`, `DT2-031`, `DT2-032`, `YL-021`, `YL-028`): **ĐÃ ĐÓNG 100%**.
>
> **Kết luận rà soát:** Không còn hạng mục nào để thi công theo đặc tả này. Giữ tệp làm hồ sơ lưu trữ đối chiếu và **đề xuất Gaia đóng gộp `YL-097` (huỷ nhu cầu thi công mới)** tại quyết định `Q8`.

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`e2a68f8f`) · **Rà soát lần cuối:** 09/12/2026 (`dec4824f` — 4/4 mã con ĐÃ ĐÓNG → đề xuất huỷ SPEC / đóng gộp `YL-097`).
- **Mã chính:** **`YL-097`** (**P2** — `ACAD-09`: Chính đáp án đúng trong dữ liệu sai chính tả / ngữ pháp / phiên âm / dịch nghĩa — các ca ngoài cụm `YL-022..026`).
- **Mã con còn mở gộp khép qua đặc tả này:**
  - **`DT2-024`** (`C | CHƯA LÀM` — 12 mục pinyin ZH sai xác nhận / 31 lượt + 2 ca hanzi↔pinyin lệch câu).
  - **`DT2-037`** (`C | CHƯA LÀM` — gloss không nhất quán ở 19 nhóm headword, gồm 4 ca mâu thuẫn nghĩa thật).
  - **`DT2-041`** (`C | CHƯA LÀM` — 4 ca lỗi dịch thật lớp VI của ZH: 500 → "ba nghìn tệ", sót 2 chữ Hán `收款` chưa dịch, `初一` → "lớp sáu").
  - **`DT2-038`** (`C | CHƯA LÀM` — 7 câu khuôn EN viết thường tên 7 ngày trong tuần).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-2.md` (`DT2-024`, `DT2-037`, `DT2-038`, `DT2-041`), `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 30 kiểm 56.317 âm tiết pinyin ZH; Mục 37 census gloss; Mục 38 ngữ pháp EN; Mục 41 kiểm đối khớp 5.702 cặp dịch ZH).
  - **Luật bất biến bắt buộc:**
    1. **Không sửa tay rời rạc không có cổng giữ lỗi (`YL-021` / `YL-117`):** Mỗi lớp lỗi đã sửa xong bắt buộc phải kèm 1 quy tắc cứng trong `scripts/content-qa-gates.mjs` (`npm run qa:content`) sao cho gieo thử lại đúng mẫu lỗi đó thì CI trả **exit 1**.
    2. **Sửa ở tầng câu (không chỉ sửa từ gốc — theo phát hiện H16):** 25/31 lượt lỗi pinyin của `DT2-024` nằm trực tiếp ở câu ví dụ/bài đọc; phải quét và sửa toàn bộ tệp JSON trong `content/` (gồm cả `tracks/bct` và `tracks/nang-cao`).
    3. **Mã hoá danh sách quy ước địa phương hoá cho cổng đối khớp số:** Để cổng kiểm dịch không báo động giả ~99%, phải loại trừ chuẩn các quy ước địa phương hoá Việt–Trung đúng (`星期一..六` = Thứ Hai..Bảy, `双方/俩` = hai bên, chục/rưởi) và tập trung bắt cứng lỗi **sót ký tự CJK trong chuỗi `vi`/`meaningVi`** cùng **sai lệch số tiền/số lượng lớn**.

---

## 1. Hiện trạng đo thật & tiến độ thu hẹp phạm vi (09/12/2026)

| Hạng mục lỗi đáp án đúng | Mã liên quan | Trạng thái hiện tại (09/12) | Số lượng ca cần xử lý còn lại |
|---|---|---|---|
| IPA tiếng Anh sai (`sedentary`...) | `DT2-017` | **ĐÃ ĐÓNG** | 0 *(đã xong + có cổng CMUdict)* |
| Chữ phồn thể lẫn trong ZH giản thể | `DT2-030` | **ĐÃ ĐÓNG** | 0 *(đã xong + có cổng OpenCC)* |
| Cách đọc cấp câu JA sai (10 ca + cổng) | `DT2-031` / `DT2-032` | **CHỜ NGHIỆM THU** | Chờ Gaia nghiệm thu |
| **Pinyin ZH sai xác nhận ở từ & câu** | **`DT2-024`** | **`CHỜ NGHIỆM THU`** (`aac2b02e`) | Đã sửa 34 lỗi đa âm trên 7 tệp + thêm cổng đa âm cấp câu *(chờ Gaia duyệt)* |
| **Gloss mâu thuẫn giữa các bản ghi cùng headword** | **`DT2-037`** | **`CHƯA LÀM`** *(mục duy nhất còn lại)* | **19 nhóm headword** (trong đó **4 ca mâu thuẫn thật**) + cổng `checkHeadwordGlossConsistency` |
| **Lỗi dịch VI của ZH (số tiền, sót chữ Hán)** | **`DT2-041`** | **`CHỜ NGHIỆM THU`** (`8ad98415`) | Đã sửa 4 ca (`500`/`收款`/`初一`) + thêm cổng CJK-in-VI *(chờ Gaia duyệt)* |
| **Viết thường 7 ngày trong tuần ở câu khuôn EN** | **`DT2-038`** | **`CHỜ NGHIỆM THU`** (`e54f997b`) | Đã viết hoa 7 câu + đồng bộ manifest + thêm cổng weekday *(chờ Gaia duyệt)* |

---

## 2. Thiết kế sửa dữ liệu & 4 cổng QA cứng trong `scripts/content-qa-gates.mjs`

### 2.1 Cụm 1 — Pinyin ZH sai ngữ cảnh (`DT2-024`)
- **Sửa toàn bộ 31 lượt xác nhận trên `content/**/*.json`:**
  1. `遛狗`: đổi toàn bộ 17 lượt `liú gǒu` → **`liù gǒu`** (gồm từ gốc `nang-cao/stage-2`, lookalike và 15 câu ví dụ/bài đọc).
  2. Cụm đa âm sai ngữ cảnh: `成为` (`chéngwèi` → **`chéngwéi`**), `接种` (`zhǒng` → **`zhòng`** ×2), `不得了` (`le` → **`liǎo`** ×2), `睡觉` (`jué` → **`jiào`**), `成绩` (chuẩn dấu thanh đúng), `麻将` (`jiāng` → **`jiàng`**), `栅栏` (`shān` → **`zhàlán`**), `照片` (`piān` → **`piàn`**), `各奔东西` (`bēn` → **`bèn`**), `咖哩` (chuẩn entry chính **`kālǐ`**).
  3. Sửa 2 ca hanzi↔pinyin lệch câu (`四个人` đang gắn pinyin của `四口人`, và câu gắn nhầm pinyin câu khác).
- **Cổng QA cứng #1 — `checkZhCompoundContextPinyin`:**
  - Dùng bảng từ điển đa âm theo cụm từ ghép `scripts/data/zh-compound-pinyin-rules.json` (tối thiểu 40 cụm đa âm hay sai ở HSK 1–4, bao gồm toàn bộ 12 cụm của `DT2-024` và các cụm từ `YL-073`).
  - Quét ở **cả tầng từ lẫn tầng câu (`examples`, `lessons`, `readings`, `dialogues`)**: nếu `hanzi` chứa cụm từ `X` nhưng phân đoạn `pinyin` tương ứng khớp âm sai bị cấm → **HARD ERROR**.

### 2.2 Cụm 2 — Dịch tiếng Việt của ZH (`DT2-041`)
- **Sửa 4 ca xác nhận:**
  1. `content/tracks/nang-cao/stage-2/` (`我想转账五百块钱给妈妈`): sửa `"ba nghìn tệ"` → **`"năm trăm tệ"`**.
  2. `content/tracks/bct/stage-2/` (1 bài đọc + 1 câu ví dụ): dịch sạch chữ Hán sót **`收款`** sang **`"nhận tiền / thu tiền"`**.
  3. Sửa ca `初一` dịch `"lớp sáu"` → **`"lớp 7 (lớp 1 THCS)"`**.
- **Cổng QA cứng #2 — `checkVietnameseTranslationIntegrity`:**
  - **Luật 2A (0 sót ký tự CJK/Kana trong trường dịch VI):** Quét mọi trường `meaningVi`, `vi`, `exampleVi`, `npcVi`, `explainVi` (trừ chuỗi trích dẫn có chủ đích dạng `... (字)` nằm trong ngoặc đơn giải thích ở `usageNoteVi`/`grammarSpotlight`): nếu chứa ký tự `[\u4E00-\u9FFF\u3040-\u30FF]` trần không nằm trong ngoặc minh hoạ → **HARD ERROR (`UNTRANSLATED_CJK_IN_VI`)**.
  - **Luật 2B (Đối khớp con số lớn ≥ 100 có whitelist địa phương hoá):** Nếu câu ZH chứa số tiền/số lượng rõ (`五百`, `一千`, `两万`…) và câu `vi` cũng chứa từ chỉ số không khớp hệ số (sai lệch > 1,5× ngoài danh sách trắng `星期` / `初一` / `双方` / `俩` / `十几个`) → **HARD ERROR (`NUMBER_MISMATCH_ZH_VI`)**.

### 2.3 Cụm 3 — Nhất quán Gloss theo headword (`DT2-037`)
- Rà và thống nhất toàn bộ **19 nhóm headword** (đặc biệt xử lý dứt điểm **4 ca mâu thuẫn thật**) trên cả kho lõi + tracks để cùng 1 `(hanzi, pinyin)` không mang 2 nghĩa đối lập nhau giữa các bài.
- **Cổng QA cứng #3 — `checkHeadwordGlossConsistency`:**
  - Gom toàn bộ bản ghi từ vựng theo khóa `(lang, headword, readingOrPinyin)`.
  - Nếu cùng 1 khóa xuất hiện ở ≥ 2 file với `meaningVi` hoàn toàn không giao nhau về từ khoá nghĩa (và không khai báo trong `polysemyAllowlist` có `senseId` rõ ràng) → báo **ERROR** yêu cầu thống nhất hoặc gắn `senseId`.

### 2.4 Cụm 4 — Chính tả viết hoa ngày/tháng tiếng Anh (`DT2-038`)
- Sửa 7 câu khuôn EN viết thường `monday..sunday` thành `Monday..Sunday`.
- **Cổng QA cứng #4 — `checkEnglishProperNounCase`:**
  - Quét toàn bộ câu ví dụ/đáp án EN: phát hiện từ đơn độc lập khớp `/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/` (chữ thường đầu từ, loại trừ `may` vì là động từ khuyết thiếu) → **HARD ERROR (`LOWERCASE_EN_WEEKDAY_OR_MONTH`)**.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **C** *(Chủ)* | Sửa dữ liệu & dựng 4 cổng QA cứng | `content/**/*.json`, `src/data/lang/englishCourse.ts` *(7 câu `DT2-038`)*, `scripts/data/zh-compound-pinyin-rules.json` *(mới)*, `scripts/content-qa-gates.mjs`, `src/services/yl097AnswerCorrectness.test.ts` *(mới)* | 1. Sửa 31 lượt `DT2-024`, 19 nhóm `DT2-037`, 4 ca `DT2-041`, 7 câu `DT2-038` (nếu đổi âm đọc `遛狗` làm lệch audio cũ thì sinh lại MP3 liên quan qua `qa:audio`).<br>2. Cắm đủ 4 cổng cứng vào `scripts/content-qa-gates.mjs` (`npm run qa:content`).<br>3. Viết test gieo lỗi chứng minh 4/4 cổng bắt chính xác trong `yl097AnswerCorrectness.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **B** | Màn hình | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `.github/workflows/deploy-pages.yml` *(đã chạy `npm run qa:content`)*, `scripts/verify-regression-gate.mjs` | Xác nhận 4 cổng mới chạy tự động trong bước `qa:content` của CI và đăng ký regression test. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **0 lỗi tồn dư trên 4 cụm kiểm chứng độc lập:**
   - `DT2-024`: 31 lượt pinyin sai = **0**; gieo thử `"每天遛狗"` với `"měitiān liú gǒu"` → `qa:content` **exit 1** (`ZH_COMPOUND_PINYIN_MISMATCH`).
   - `DT2-041`: 4 ca dịch VI sai = **0**; gieo thử `"Nhận 收款 ngay"` vào `vi` → `qa:content` **exit 1** (`UNTRANSLATED_CJK_IN_VI`); gieo thử `五百` dịch `"ba nghìn"` → **exit 1** (`NUMBER_MISMATCH_ZH_VI`).
   - `DT2-037`: 4 ca mâu thuẫn gloss = **0**, 19 nhóm headword thống nhất.
   - `DT2-038`: 7 câu EN ngày trong tuần = **0** viết thường; gieo thử `"On monday we meet."` → **exit 1** (`LOWERCASE_EN_WEEKDAY_OR_MONTH`).
2. **Xanh toàn bộ cổng:** `npm run qa:content`, `npm run qa:audio`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã xong làm nền:** `DT2-017` (ĐÃ ĐÓNG), `DT2-030` (ĐÃ ĐÓNG), `YL-021` (cổng `qa:content` cắm CI ĐÃ ĐÓNG), `YL-028` & `DT2-031`/`DT2-032` (CHỜ NGHIỆM THU).
- **Khép đồng thời khi hoàn tất đặc tả này:** Đóng trọn **`DT2-024`**, **`DT2-037`**, **`DT2-038`**, **`DT2-041`** và khép luôn mã tổng hợp **`YL-097`** (sau khi `DT2-031`/`DT2-032` nghiệm thu đạt).
