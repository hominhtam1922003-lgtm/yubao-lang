# ĐẶC TẢ KỸ THUẬT — `YL-111` (TRÙNG 1–1 `DT2-020`): SUBSET FONT CJK (SC + JP) PHỦ 100% GLYPH CORPUS & GẮN `lang`

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`e86758d0`) · **Cập nhật đồng bộ Lượt N-3:** 09/12/2026 (tại commit `1f73ed04`).
- **Tóm tắt thay đổi so với bản gốc (Lượt N-3):** Toàn bộ thiết kế kỹ thuật vẫn hợp lệ 100%; cập nhật bổ sung: (1) kho chữ viết nét đã mở rộng thêm 2 ký tự `玉`/`玲` lên **1.590 chữ** (`bdf76b43`) — script trích codepoint cần quét luôn kho mới nhất (bao gồm cả `content/tracks/**` sau đợt chuẩn hoá tên riêng `YL-048` `8f567e54`); (2) `BANG-UU-TIEN.md` đề xuất giữ `YL-111` làm mã thi công duy nhất và đóng gộp `DT2-020`.
- **Mã chính:** **`YL-111`** (**P2 · ĐÃ XẢY RA** — `PERF-07`: Font thiếu glyph: chữ Hán hiếm/bộ thủ/kanji hiện ô vuông hoặc hiển thị sai biến thể glyph ngôn ngữ khác).
- **Mã trùng 1–1:** **`DT2-020`** (`C | CHƯA LÀM` — Font CJK vừa nặng vừa thiếu glyph; không có font Nhật). Hoàn tất đặc tả này **đóng đồng thời cả `YL-111` và `DT2-020`**.
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 26 `performance-measurement.md` & Mục 29 Kiểm chứng vòng 4 xác nhận khớp từng byte: Noto Sans SC đang chiếm **1,14 MB** — mục tải lớn nhất của first-lesson — nhưng vẫn **thiếu 35/1.453 ký tự ZH** [chủ yếu bộ thủ trong `radicals.json` / phân tích chữ] và **thiếu 39/1.232 ký tự JA** [gồm shinjitai thật], **không có font Nhật**, và **không gắn thuộc tính `lang="zh-Hans"` / `lang="ja"`**).
  - `public/_headers:8`: CSP `font-src 'self' data:` — **100% font bắt buộc tự host cục bộ**, tuyệt đối không gọi Google Fonts CDN (`YL-112`).
  - **Luật bất biến bắt buộc:**
    1. **0 ký tự thiếu glyph (100% `cmap` coverage):** Mọi ký tự CJK, Bộ thủ Kangxi/Radicals Supplement (`U+2E80–U+2FDF`), Hiragana, Katakana, dấu câu CJK xuất hiện trong toàn bộ `content/` và `src/data/` phải có glyph thật trong bộ font đóng gói.
    2. **Tách đúng hình chữ Giản thể (`zh-Hans`) và Shinjitai Nhật (`ja`):** Không dùng chung font SC cho tiếng Nhật (tránh hiện sai nét ở các chữ như `直`, `骨`, `海`, `角`, `次`, `誤`); gắn thuộc tính DOM `lang="zh-Hans"` / `lang="ja"` và biến CSS `--ac-font-hanzi` / `--ac-font-ja` riêng.
    3. **Giảm mạnh trọng lượng tải ban đầu (thu nhỏ từ `1,14 MB` xuống mục tiêu `≤ 0,45 MB` tổng cho cả SC + JP ở 2 độ đậm `400/700`):** Dùng **subset tĩnh theo tập ký tự thực tế của corpus** thay vì ship nguyên bộ chữ 20.000+ glyph của `@fontsource/noto-sans-sc`.
    4. **Ngân sách 0 đồng (`D-14`):** Dùng font nguồn mở giấy phép SIL OFL 1.1 (`Noto Sans SC` + `Noto Sans JP` từ Google Fonts/Noto OTF nguồn mở) + công cụ subset nguồn mở (`fonttools` / `pyftsubset` hoặc npm `subset-font`).

---

## 1. Hiện trạng đo thật trong code & bản build (09/12/2026)

| Thành phần | Vị trí đo thật trong repo | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-111` / `DT2-020` |
|---|---|---|---|
| Nạp font trong app | `src/main.ts:1-12` & `package.json:41-42` | Chỉ nạp `@fontsource/be-vietnam-pro` (400–800) và `@fontsource/noto-sans-sc/chinese-simplified-{400,700}.css` (tổng nặng **~1,14 MB**). **0 gói font Nhật (`Noto Sans JP`)**. | Thay 2 CSS `@fontsource/noto-sans-sc` nặng bằng 4 file WOFF2 subset tự host: `yubao-zh-400.woff2`, `yubao-zh-700.woff2`, `yubao-ja-400.woff2`, `yubao-ja-700.woff2` nạp lười theo ngôn ngữ hoặc tách `@font-face` rõ ràng. |
| Độ phủ glyph thực tế | Mục 26 `BAO-CAO-TONG-HOP.md` (`performance-measurement.md`) | Thiếu **35/1.453 ký tự ZH** (nhóm bộ thủ `U+2E80–2EFF` / `U+2F00–2FDF` trong `content/radicals.json` & phân tích thành phần chữ) và **39/1.232 ký tự JA** (shinjitai thật). | Trích xuất tự động 100% bảng codepoint từ `content/**` + `src/data/**` + toàn bộ chữ Hán Phồn thể dùng bởi bộ chuyển `zhScript === 'traditional'` (`src/utils/zhScript.ts` nếu có), rồi subset từ file OTF/TTF đầy đủ của Noto Sans SC & Noto Sans JP! |
| Biến CSS & thuộc tính `lang` | `src/styles/app.css:54` & quét `lang="zh\|ja"` toàn `src/` | Chỉ có 1 biến duy nhất `--ac-font-hanzi: 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;`, **0 biến `--ac-font-ja`**, và **0 thuộc tính `lang="zh-Hans"` / `lang="ja"`** trên toàn bộ DOM màn hình! | Thêm `--ac-font-ja: 'Yubao Noto JP', 'Hiragino Sans', 'Yu Gothic', sans-serif;`, quy tắc `[lang="ja"]`, `[lang="zh-Hans"]` và gắn `lang` tự động theo ngôn ngữ đang học trong `AppShell.ts` / `LangLessonScreen.ts` / `DuoLessonScreen.ts`. |
| Cổng kiểm CI chống thiếu glyph | `scripts/` | **0 script kiểm tra `cmap` của font đóng gói** — nếu sau này Tab C thêm từ vựng mới có chữ hiếm, font subset cũ sẽ lập tức thiếu glyph mà không ai biết! | Xây cổng cứng `scripts/verify-font-glyphs.mjs` (`npm run qa:fonts`) đọc trực tiếp bảng `cmap` của WOFF2 đóng gói và so với 100% ký tự CJK/Kana/Radicals trong repo: **thiếu ≥ 1 ký tự = FAIL CI**. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Pipeline trích xuất codepoint & tạo font subset tái chạy được (`scripts/build-cjk-font-subsets.mjs`)

1. **Bước 1 — Quét toàn lượng 100% ký tự cần hiển thị (không bỏ sót bất kỳ tệp nào):**
   - **Tập ký tự ZH (`zhCodepoints`):** Quét mọi chuỗi trong:
     - `content/stage-{1..4}/*.json`, `content/tracks/**/*.json`, `content/radicals.json`, `content/pinyin*.json` (bỏ qua `content/en/` và `content/ja/`).
     - Mọi file dữ liệu ZH trong `src/data/` và bảng chuyển Giản↔Phồn (`traditional` mode) nếu có.
     - Kèm dải an toàn bắt buộc: toàn bộ dấu câu CJK (`U+3000–U+303F`, `U+FF00–U+FFEF`) và mọi bộ thủ thực dùng (`U+2E80–U+2FDF` có mặt trong `radicals.json`).
   - **Tập ký tự JA (`jaCodepoints`):** Quét mọi chuỗi trong:
     - `content/ja/**/*.json`, `src/data/lang/japanese*.ts`, và mọi bảng Kana/Kanji trong `src/data/`.
     - Kèm toàn bộ khối Hiragana (`U+3040–U+309F`), Katakana (`U+30A0–U+30FF`), dấu câu Nhật (`U+3000–U+303F`, `ー` `U+30FC`).
   - Lưu danh sách codepoint đã sắp xếp ra `scripts/data/cjk-corpus-codepoints.json` để dễ diff khi thêm nội dung mới.
2. **Bước 2 — Subset từ nguồn OTF/TTF đầy đủ (SIL OFL 1.1):**
   - Nguồn đầy đủ: `NotoSansSC-Regular.ttf`, `NotoSansSC-Bold.ttf` (kèm fallback Kangxi/CJK Radicals từ cùng họ Noto CJK hoặc `NotoSansCJKsc`) và `NotoSansJP-Regular.ttf`, `NotoSansJP-Bold.ttf` (chạy local bằng `pyftsubset` thuộc `fonttools` — đã có Python trên máy, hoặc gói devDependency `subset-font` không vào bundle production!).
   - Đầu ra đặt tại `src/assets/fonts/` (được Vite hash tên file tự động, 100% tự host cùng domain, khớp CSP `font-src 'self'`):
     - `yubao-zh-sc-400.woff2` & `yubao-zh-sc-700.woff2` (mục tiêu tổng 2 file `≤ 260 KB`).
     - `yubao-ja-jp-400.woff2` & `yubao-ja-jp-700.woff2` (mục tiêu tổng 2 file `≤ 220 KB`).
   - Tạo `src/styles/cjk-fonts.css` khai báo `@font-face` với `font-display: swap` cho `'Yubao Noto SC'` (400/700) và `'Yubao Noto JP'` (400/700).
   - **Lưu ý cực quan trọng về bộ thủ (`U+2E80–2FDF`):** Nếu một vài mã bộ thủ hiếm thuộc CJK Radicals Supplement không có trong `NotoSansSC` bản rút gọn của Google Fonts, script phải kiểm tra ngay trên bảng `cmap` đầu ra và bổ sung từ bản **Noto Sans CJK SC/JP đầy đủ** (hoặc ánh xạ bảng glyph tương đương trong `radicals.json`) để đảm bảo **0 ký tự thiếu**!

### 2.2 Tách font & thuộc tính `lang` trên DOM (`src/styles/app.css` + `AppShell.ts` + màn học)

1. **`src/styles/app.css`:**
   ```css
   :root {
     --ac-font-hanzi: 'Yubao Noto SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
     --ac-font-ja: 'Yubao Noto JP', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', sans-serif;
   }
   [lang="zh-Hans"], .hanzi {
     font-family: var(--ac-font-hanzi);
   }
   [lang="ja"], .ja-text {
     font-family: var(--ac-font-ja);
   }
   ```
2. **Gắn thuộc tính `lang` ngữ nghĩa trên DOM:**
   - Trong `AppShell.ts` (và `renderFocusShell`): gắn `data-active-lang="${lang}"` và đặt `lang="zh-Hans"` lên vùng chữ Hán (`.hanzi`) hoặc vùng nội dung khi học `zh`, đặt `lang="ja"` lên vùng chữ Nhật khi học `ja` (`LangLessonScreen.ts`, `LangLabScreen.ts`, `LangRadioScreen.ts`, `LangStoriesScreen.ts`, `MockTestScreen.ts`), trong khi giữ `<html lang="vi">` cho toàn bộ giao diện giải thích tiếng Việt!
   - Nhờ CSS `@font-face` tách 2 family `'Yubao Noto SC'` và `'Yubao Noto JP'`, trình duyệt chỉ tải file WOFF2 tiếng Nhật khi người học thực sự mở màn hình tiếng Nhật (và ngược lại với tiếng Trung) — **0 gánh nặng chéo giữa các ngôn ngữ**!
3. **Gỡ bỏ `@fontsource/noto-sans-sc` cũ** khỏi `src/main.ts:11-12` (và `package.json`) sau khi thay bằng `src/styles/cjk-fonts.css` để không đóng gói thừa 1,14 MB vào `dist/`!

### 2.3 Cổng kiểm `cmap` tự động trong CI (`scripts/verify-font-glyphs.mjs` + `npm run qa:fonts`)

- Đọc trực tiếp bảng `cmap` của 4 file `.woff2` trong `src/assets/fonts/` (giải nén brotli + đọc bảng `cmap` TrueType/OpenType bằng `fontkit` / Python `fontTools` / parser nhẹ).
- So sánh từng ký tự của tập `zhCodepoints` với `yubao-zh-sc-{400,700}.woff2` và từng ký tự của `jaCodepoints` với `yubao-ja-jp-{400,700}.woff2`.
- Kiểm tra ngân sách dung lượng: tổng 4 file WOFF2 `≤ 550 KB` (giảm tối thiểu > 50% so với `1,14 MB` hiện tại!).
- **Exit 1** nếu: `missingZhGlyphs.length > 0` **HOẶC** `missingJaGlyphs.length > 0` **HOẶC** tổng dung lượng vượt trần.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **C** *(Chủ)* | Trích corpus, tạo subset font & kiểm `cmap` | `scripts/build-cjk-font-subsets.mjs` *(mới)*, `scripts/verify-font-glyphs.mjs` *(mới)*, `scripts/data/cjk-corpus-codepoints.json` *(mới)*, `src/assets/fonts/yubao-*.woff2` *(4 file mới)*, `src/styles/cjk-fonts.css` *(mới)*, `src/main.ts` *(đổi import dòng 11–12)*, `package.json` *(gỡ `@fontsource/noto-sans-sc`, thêm `qa:fonts`)* | 1. Xây script quét 100% ký tự ZH (gồm cả `radicals.json` & phồn thể) và JA (gồm shinjitai & kana).<br>2. Chạy subset tạo 4 file WOFF2 (`zh-sc` 400/700 + `ja-jp` 400/700) từ bản Noto Sans CJK đầy đủ (SIL OFL 1.1).<br>3. Thay import trong `src/main.ts`, viết `scripts/verify-font-glyphs.mjs` chứng minh **0 ký tự thiếu glyph** (đặc biệt xác nhận lại 35 bộ thủ ZH + 39 shinjitai JA của Mục 26 đã có glyph thật 100%). |
| **B** *(Phối hợp nhỏ)* | CSS & thuộc tính `lang` | `src/styles/app.css`, `src/components/AppShell.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/LangLabScreen.ts`, `src/screens/LangRadioScreen.ts`, `src/screens/LangStoriesScreen.ts`, `src/services/yl111FontLang.test.ts` *(mới)* | 1. Cập nhật `--ac-font-hanzi` sang `'Yubao Noto SC'`, thêm `--ac-font-ja: 'Yubao Noto JP', ...` và quy tắc `[lang="ja"]` / `[lang="zh-Hans"]` trong `app.css`.<br>2. Gắn `lang="ja"` cho các khối chữ Nhật và `lang="zh-Hans"` cho khối chữ Hán trên màn hình học.<br>3. Viết test DOM kiểm sự tồn tại thuộc tính `lang` & CSS font-family tách biệt. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **K** *(Phối hợp CI)* | Cổng build & CI | `.github/workflows/deploy-pages.yml`, `scripts/verify-regression-gate.mjs` | Cắm bước `npm run qa:fonts` vào `deploy-pages.yml` để mọi PR thêm từ vựng mới bắt buộc cập nhật subset font nếu có ký tự ngoài bảng cũ. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Độ phủ glyph đạt 100% (`npm run qa:fonts`):**
   - `missingZhGlyphs.length === 0` trên toàn bộ ≥ 1.453 ký tự ZH (đã khắc phục sạch 35 ký tự bộ thủ bị thiếu ở Mục 26).
   - `missingJaGlyphs.length === 0` trên toàn bộ ≥ 1.232 ký tự JA (đã khắc phục sạch 39 ký tự shinjitai bị thiếu ở Mục 26).
2. **Giảm thực tế dung lượng font trong `dist/`:**
   - 0 file `@fontsource/noto-sans-sc` cũ còn tồn tại trong `dist/assets/`.
   - Tổng dung lượng 2 file `yubao-zh-sc-{400,700}.woff2` **≤ 300 KB** (giảm ≥ 73% so với 1,14 MB cũ!) và 2 file `yubao-ja-jp-{400,700}.woff2` **≤ 250 KB**; tổng cả 4 file **≤ 550 KB**.
3. **Tách biệt font & `lang` trên DOM (`yl111FontLang.test.ts`):**
   - Màn hình học tiếng Nhật render vùng câu/từ mang `lang="ja"` và sử dụng `--ac-font-ja` (`'Yubao Noto JP'`).
   - Màn hình học tiếng Trung render chữ Hán mang `lang="zh-Hans"` / `.hanzi` dùng `'Yubao Noto SC'`.
   - 0 thẻ tải font ngoài (`fonts.googleapis.com` = 0, tuân thủ CSP `font-src 'self'`).
4. **Cổng CI & build xanh sạch:** `npm run qa:fonts`, `npm test`, `tsc --noEmit`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Không bị chặn bởi mã nào** — có thể triển khai ngay.
- **Khép đồng thời 2 mã:** Hoàn tất đặc tả này đóng cùng lúc **`YL-111`** (Sổ đợt 1) và **`DT2-020`** (Sổ đợt 2). *(Lưu ý vận hành: mỗi khi Tab C bổ sung từ vựng mới lớn như `YL-031`/`YL-150`, chỉ cần chạy lại `node scripts/build-cjk-font-subsets.mjs` để `npm run qa:fonts` tự động xanh.)*
