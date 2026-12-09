# ĐẶC TẢ BỘ ẢNH ĐĂNG STORE — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập / Rà soát đồng bộ mới nhất:** 09/12/2026 (`dec4824f` — **GIỮ NGUYÊN GIÁ TRỊ**, cập nhật 3 điểm đồng bộ với `SPEC-DONG-GOI-STORE.md`, `YL-100`, `YL-042` và `YL-111` 4 file WOFF2 Noto Sans CJK SC/JP 463 KB).
- **Phạm vi:** Biểu tượng ứng dụng (`1024×1024`, `512×512` `any` + `icon-512-maskable.png`, `180×180`), Feature Graphic Google Play (`1024×500`), bộ 6 ảnh chụp màn hình (Screenshots) cho điện thoại & máy tính bảng (VI + EN), và tiêu chí nghiệm thu trước khi tải lên Store.

---

## 1. Hệ nhận diện trực quan & 5 luật chống quảng cáo quá sự thật

### 1.1 Hệ màu & phông chữ chuẩn của Yubao Lang (`src/styles/app.css:10-55`)
Bộ ảnh Store phải dùng đúng ngôn ngữ thiết kế **Yubao Atelier** (sạch, ấm, giáo dục — không lòe loẹt kiểu game gacha):
- **Nền giấy ngà ấm áp:** `#F6F5F0` · **Bề mặt thẻ:** `#FFFFFF` · **Viền nhẹ:** `#E5E2D9`
- **Màu thương hiệu chính (Ngọc Bích):** `#0F766E` (đậm `#115E59`, nền mềm `#F0FDFA`; đồng bộ `theme_color` PWA = `#0F766E` & `background_color` = `#F6F5F0` theo `SPEC-DONG-GOI-STORE.md`)
- **Màu nhấn sư phạm:** Thiên thanh `#0284C7` (kỹ năng nghe) · Hổ phách `#D97706` (mốc ôn tập) · Tím `#7C3AED` (tự tạo câu / kiểm chứng)
- **Màu chữ:** Chính `#111827` · Phụ `#374151` · Chú thích `#6B7280`
- **Mascot gốc (`public/icons/bao-icon.svg`):** Gấu trúc Bảo — nền hồng phấn `#FFE3E8`, nét tím than `#3D3654`, má hồng `#FF6B81`.
- **Phông chữ:** `Be Vietnam Pro` (Bold/ExtraBold cho tiêu đề tiếng Việt có dấu chuẩn, không gãy dấu) + `Noto Sans SC` / `Noto Sans JP` cho chữ Hán / Kana / Kanji.

### 1.2 Năm điều CẤM TUYỆT ĐỐI trên mọi tệp ảnh (tránh bị Store từ chối & vi phạm `D-07/09/10`)
1. **CẤM nhãn hiệu đối thủ:** 0 chữ `Duolingo`, `HelloChinese`, `Busuu`, `Babbel` ở cả caption lẫn nội dung trong khung app.
2. **CẤM cam kết chứng chỉ khảo thí giả định (`D-09`, `D-10`):** 0 chữ `"Đạt chứng nhận HSK 4"`, `"Chuẩn CEFR B2"`, `"Cam kết đỗ JLPT N3"`. Chỉ được viết đúng thực tế: *"Lộ trình 4 chặng"*, *"Kiểm tra 4 kỹ năng nội bộ"*, *"Tiến độ 3 lớp minh bạch"*.
3. **CẤM tính năng chưa tồn tại trên bản live:** 0 ảnh mô phỏng `"AI Voice Call trực tiếp"`, `"Chấm % thanh điệu tự động"`, `"Chấm % phát âm AI"`, `"Bảng xếp hạng toàn cầu trực tuyến"`.
4. **CẤM huy hiệu xếp hạng giả & chữ quảng cáo vi phạm chính sách Store:** 0 gắn `"#1 Education"`, `"4.9★"`, `"Best App"`, `"100% Free Forever"` trên icon, feature graphic hoặc screenshot (Google Play & Apple đều từ chối metadata rác trong ảnh).
5. **CẤM lộ dữ liệu thật:** không chụp email thật, SĐT thật, tên/ảnh trẻ em thật — luôn dùng chế độ Khách hoặc tên mẫu giả định (`Khách` / `Hồ sơ mẫu`).

---

## 2. Đặc tả Biểu tượng ứng dụng (App Icons)

### 2.1 Hiện trạng tệp icon đang có trên cây
- `public/icons/bao-icon.svg` (`893 bytes`, `viewBox 0 0 128 128`): vector Gấu trúc Bảo — **dùng làm nguồn gốc xuất mọi cỡ PNG sắc nét** (lưu ý: `bao-icon.svg:2` hiện có `rx="32"` bo góc sẵn, khi xuất cho Apple/Google **phải bỏ `rx="32"` để nền phủ kín vuông 100%**!).
- `public/icons/icon-512.png` (`512×512`, PNG 8-bit RGBA `colorType: 6`, `26.362 bytes`): đủ kích thước cho Google Play, cần kiểm tra vùng an toàn hình tròn maskable (`66%` trung tâm) để 2 tai gấu không sát mép khi Android cắt tròn.
- `public/icons/icon-192.png` (`192×192`, RGBA): dùng cho PWA manifest.
- **Đang thiếu:** `icon-1024-rgb.png` (Apple App Store) và `icon-180.png` (`apple-touch-icon` cho iOS).

### 2.2 Quy cách xuất chuẩn từng tệp icon

| Tệp đích (đề xuất trong `docs/store-assets/icons/` & `public/icons/`) | Kích thước | Định dạng & Kênh màu | Quy tắc vùng an toàn & Bo góc | Ghi chú kiểm duyệt |
|---|---|---|---|---|
| **Apple App Store Icon** (`appstore-icon-1024.png`) | **`1024×1024 px`** | **PNG 24-bit RGB (`colorType: 2`), KHÔNG kênh alpha** (`hasAlpha: false`), sRGB | **Nền vuông kín 100% (KHÔNG bo góc sẵn — iOS tự cắt squircle)**. Nhân vật Gấu trúc Bảo nằm gọn trong khung trung tâm **72% (`738×738 px`)**, đệm tối thiểu `143 px` mỗi cạnh | Apple / Xcode **từ chối build** nếu có bất kỳ pixel trong suốt nào. Nền đề xuất: `#FFE3E8` (giữ bản sắc `bao-icon.svg`) hoặc dải màu tinh gọn Ngọc Bích `#0F766E → #14B8A6` tương phản cao trên cả Light/Dark mode iOS |
| **Google Play Hi-Res Icon** (`play-icon-512.png` + `public/icons/icon-512-maskable.png`) | **`512×512 px`** | **PNG 32-bit**, `< 1 MB`, sRGB | **Nền vuông kín 100% (KHÔNG bo góc sẵn, KHÔNG đổ bóng ngoài — Google Play tự áp mặt nạ bo góc/tròn)**. Tai và mặt gấu nằm trọn trong vòng tròn an toàn đường kính **66% (`338 px`)** (đệm tối thiểu `87 px` mỗi cạnh) | **Tách riêng 2 entry trong `manifest.webmanifest`** (`icon-512.png` với `purpose: "any"` và `icon-512-maskable.png` với `purpose: "maskable"` — khớp `SPEC-DONG-GOI-STORE.md` & audit Tab K `52a58d3b`, không gộp `"any maskable"`) |
| **iOS Home Screen Icon** (`public/icons/icon-180.png`) | **`180×180 px`** | **PNG 24-bit RGB (`colorType: 2`), KHÔNG kênh alpha** | Nền vuông kín 100%, cùng bố cục bản `1024×1024` | Cập nhật `index.html:30` `<link rel="apple-touch-icon" sizes="180x180" href="icons/icon-180.png" />` để không bị viền đen trên iPhone |

---

## 3. Đặc tả Feature Graphic Google Play (`1024×500 px`)

- **Tệp đích:** `docs/store-assets/play/feature-graphic-vi-1024x500.png` (và bản EN `feature-graphic-en-1024x500.png`).
- **Quy cách kỹ thuật:**
  - Kích thước chính xác **`1024×500 px`**, định dạng **PNG 24-bit RGB (`colorType: 2`, không alpha)** hoặc JPEG chất lượng ≥ 90%, dung lượng `< 1 MB` (trần Google Play 15 MB).
  - *(Không dùng `public/icons/og-yubao-world.png` vì tệp đó là `1200×630` — sai tỉ lệ `2.048:1` của Feature Graphic.)*
- **Vùng an toàn (Safe Zone):**
  - Chừa lề an toàn tối thiểu **`64 px` trên/dưới và `72 px` trái/phải** (mọi chữ và logo phải nằm gọn trong khung trung tâm `880×372 px`) vì Google Play có thể xén mép nhẹ ở banner cửa hàng và đặt nút tròn giữa khung nếu sau này thêm video.
- **Bố cục chuẩn 2 cột (nền chuyển sắc dịu giấy ngà `#F6F5F0` → ngọc nhạt `#F0FDFA`, nhấn dải Ngọc Bích `#0F766E`):**
  - **Cột trái (~56% chiều rộng, căn trái):**
    1. Biểu tượng Gấu trúc Bảo bo tròn gọn (`72×72 px`) + chữ **`Yubao Lang`** (`Be Vietnam Pro ExtraBold`, `44–48 px`, `#111827`).
    2. Dòng mô tả chính (tối đa 2 dòng ngắn, `22–24 px`, `#374151`):
       - **Bản VI:** `Học Trung · Anh · Nhật 4 kỹ năng cho người Việt`
       - **Bản EN:** `Learn Chinese, English & Japanese — Built for Vietnamese Learners`
    3. Tối đa **3 nhãn viên thuốc (pill)** ngắn, cỡ chữ `≥ 15 px`, đúng 100% tính năng thật:
       - **Bản VI:** `Ôn tập FSRS` · `Viết nét Hán tự` · `An toàn trẻ em`
       - **Bản EN:** `FSRS Spaced Review` · `Hanzi Stroke Order` · `Child-Safe & Ad-Free`
  - **Cột phải (~44% chiều rộng):**
    - 1 khung điện thoại nghiêng nhẹ (`0°` hoặc `3°`, bo viền tối giản `#111827`) hiển thị **ảnh chụp thật** màn hình bài học hoặc thẻ từ tiếng Trung (hiển thị chữ Hán rõ + Pinyin + nghĩa tiếng Việt + nút nghe). Không đặt quá 1 máy để tránh rối mắt trên màn nhỏ.
  - **Kiểm tra độ đọc ở thu nhỏ:** Thu ảnh xuống `320×156 px` — tên `Yubao Lang` và dòng mô tả chính vẫn phải đọc rõ ngay trong 1 giây.

---

## 4. Đặc tả Bộ 6 Ảnh Chụp Màn Hình (Screenshots — VI & EN)

### 4.1 Quy cách kích thước đầu ra bắt buộc theo từng Store

| Nhóm thiết bị | Kênh | Kích thước chuẩn (dọc) | Định dạng & Kênh màu | Số lượng |
|---|---|---|---|---|
| **Google Play — Điện thoại** | Google Play *(bắt buộc)* | **`1080×1920 px`** (`9:16`) | PNG 24-bit hoặc JPEG, `< 8 MB/ảnh` | **6 ảnh** (tối thiểu Play yêu cầu 2) |
| **Google Play — Tablet 7" & 10"** | Google Play *(khuyến nghị)* | **`1200×1920 px`** hoặc ngang **`1920×1200 px`** | PNG 24-bit hoặc JPEG | **4–6 ảnh** (lấy từ cùng 6 kịch bản ở viewport tablet) |
| **Apple — iPhone 6.9"** *(hoặc 6.7")* | App Store *(bắt buộc nếu nộp iOS)* | **`1320×2868 px`** *(hoặc `1290×2796 px`)* | **PNG 24-bit RGB (KHÔNG alpha)** | **6 ảnh** (tối đa Apple cho 10) |
| **Apple — iPad 13"** *(hoặc 12.9")* | App Store *(bắt buộc nếu hỗ trợ iPad)* | **`2064×2752 px`** *(hoặc `2048×2732 px`)* | **PNG 24-bit RGB (KHÔNG alpha)** | **4–6 ảnh** |

### 4.2 Khung trình bày thống nhất (Template cho cả 6 ảnh)
- **Nền khung:** Giấy ngà `#F6F5F0` (hoặc xen nhẹ `#F0FDFA` / `#F0F9FF` theo kỹ năng để tạo nhịp nhìn mượt khi lướt ngang).
- **Vùng đầu ảnh (~20% chiều cao trên cùng):**
  - 1 nhãn nhỏ danh mục (100% viết hoa gọn, `#0F766E`, vd `3 NGÔN NGỮ` / `VIẾT NÉT HÁN TỰ`).
  - **Tiêu đề chính tối đa 6–8 từ** (2 dòng ngắn, `Be Vietnam Pro ExtraBold`, căn giữa, tương phản ≥ 7:1).
  - **1 dòng phụ đề ngắn (≤ 12 từ)** giải thích lợi ích thật — không lặp lại tiêu đề.
- **Vùng thân ảnh (~80% chiều cao dưới cùng):**
  - Khung máy thanh mảnh đặt **ảnh chụp 100% UI thật của app** (không vẽ UI giả bằng Figma khác với app thật!).
  - **Điều kiện chụp trước:** `YL-100` UI (`4e11ed10`), `YL-042` (`512a8bfe`, 0 nhãn giả toàn UI) và `YL-111` (4 WOFF2 Noto Sans CJK SC/JP `377826d1`, 0 ô vuông) **đều đã hoàn tất trên cây local** — chỉ cần chụp ngay sau khi bấm **Push origin** đưa bản mới lên `https://yubao.online` (hoặc chụp từ bản `npm run build` + `vite preview` khớp `HEAD`).

### 4.3 Kịch bản chi tiết từng ảnh trong bộ 6 Screenshots (100% tính năng thật)

| STT | Màn hình nguồn (Route thật trong app) | Trạng thái mẫu cần chuẩn bị khi chụp | Tiêu đề & Phụ đề **Bản VI** | Tiêu đề & Phụ đề **Bản EN** | Bắt buộc thấy trong ảnh (Thật 100%) | Cấm xuất hiện |
|---|---|---|---|---|---|---|
| **1** | `#/path` (`LearningPathScreen.ts`) | Hồ sơ Khách (hoặc mẫu `adult`), đã hoàn thành 2–3 bài đầu Chặng 1 (có tiến độ thật, không trống trơn `0%`, không hiện banner lỗi mạng/storage) | **Học Trung · Anh · Nhật trong một ứng dụng**<br>*Lộ trình 4 chặng rõ ràng, vào học ngay không cần đăng nhập* | **Chinese, English & Japanese in One App**<br>*4-stage guided paths — start learning immediately as a guest* | Thanh chuyển 3 ngôn ngữ (`ZH / EN / JA`), các node bài học theo chặng, chuỗi ngày học gọn | Chữ `"Duolingo"`, `"HSK 1–4 chuẩn"`, email thật |
| **2** | `RadioScreen.ts` (`YL-035` 28 bài `dictation` qua `ListeningCycle4Step` + `YL-154(a)` huy hiệu ≥ 95%) hoặc `DuoLessonScreen.ts` (`FreeProductionCard`) | Bài chép chính tả 4 bước ở Bước 3 (đối chiếu diff màu xanh/đỏ/vàng) hoặc danh sách Radio hiển thị huy hiệu *"Phù hợp nghe mở rộng (≥ 95% từ đã học)"* | **Luyện nghe 4 bước & Tự tạo câu thực tế**<br>*Nghe mù trước, đối chiếu từng chữ rồi nghe lại chuẩn 1,0×* | **4-Step Listening & Free Sentence Practice**<br>*Blind listening first, word-by-word diff, then 1.0× replay* | Stepper 4 bước (`1. Nghe mù → 4. Nghe lại 1,0×`), âm thanh chuẩn 1,0× & chậm 0,75×, không lộ transcript ở bước mù | `"AI chấm phát âm 98%"`, `"AI Voice Call"` |
| **3** | Màn luyện viết nét Hán tự (`HanziWriter` trong bài học ZH / Lab nét viết — 1.590 chữ thật) | Chữ Hán quen thuộc Chặng 1 (vd **`好`** hoặc **`学`**) đang hiển thị khung ô chữ mễ (米字格), đường dẫn thứ tự nét + Pinyin + âm Hán-Việt | **Tập viết Hán tự & Kanji đúng thứ tự nét**<br>*1.590 chữ có hướng dẫn từng nét trực quan dễ nhớ* | **Guided Hanzi & Kanji Stroke Order**<br>*Interactive stroke-by-stroke writing for 1,590 characters* | Ô lưới viết chữ, nét đang tô mẫu, số nét, chữ Hán sắc nét không lỗi glyph | Font rơi ô vuông `□`, chữ Phồn thể lẫn Giản thể |
| **4** | `#/review` (`ReviewScreen.ts`) hoặc `LangLabScreen.ts` (44 âm IPA / Kana) | Có 4–6 thẻ FSRS đến hạn ôn (hiển thị 4 mức đánh giá `Quên / Khó / Tốt / Dễ` và khoảng thời gian ôn tiếp theo do `ts-fsrs` tính thật) | **Ôn tập ngắt quãng FSRS nhớ bền hơn**<br>*Tự tính lịch ôn đúng lúc sắp quên cho từng từ vựng* | **FSRS Spaced Repetition That Sticks**<br>*Reviews scheduled right before you forget each word* | Thẻ từ vựng + phát âm + 4 nút đánh giá FSRS thật với khoảng ngày dự kiến thật | Tuyên bố `"ghi nhớ 100% vĩnh viễn"` |
| **5** | `#/profile` (`ProfileScreen.ts` sau `YL-042`) hoặc `#/mock-test` (`MockTestScreen.ts` sau `YL-100`) | Hiển thị rõ **Tiến độ 3 Lớp** (*Đã học qua · Đã kiểm chứng · Làm được gì*) hoặc kết quả đề **16 câu 4 kỹ năng nội bộ** kèm `[data-mt-disclaimer]` | **Đo tiến độ 3 lớp trung thực, không ảo**<br>*Tách rõ đã học qua, điểm kiểm tra 4 kỹ năng & năng lực thực tế* | **Honest 3-Layer Progress Tracking**<br>*Separates lessons seen, 4-skill checks, and practical milestones* | 3 lớp tiến độ minh bạch (`YL-042`), biểu đồ 4 kỹ năng (Nghe · Từ vựng · Ngữ pháp · Đọc hiểu) | Bất kỳ chữ `"Đạt Chứng nhận HSK / CEFR / JLPT"` nào |
| **6** | `#/for-parents` (`ForParentsScreen.ts`) hoặc `#/welcome` (chọn 4 nhóm tuổi) | Màn hình Dành cho phụ huynh hiển thị rõ 4 nhóm tuổi (`4–6`, `7–11`, `12+`, `Người lớn`), bảng vòng đời giọng nói `D-13` (0s trên server), nút Cổng phụ huynh & xuất/xoá dữ liệu | **An toàn cho trẻ em · Không quảng cáo**<br>*Cổng phụ huynh, 0 tracker, giọng nói không lưu trên máy chủ* | **Child-Safe, Ad-Free & Privacy-First**<br>*Parental gate, zero trackers, and local-only practice audio* | Bảng cam kết giọng nói `0 giây trên máy chủ` (`[data-voice-lifecycle-table]`), nhãn không quảng cáo, liên kết `#/privacy` | Hộp thư mẫu chưa thật, pop-up lỗi |

---

## 5. Quy trình sản xuất 0 đồng & Cổng nghiệm thu bộ ảnh

### 5.1 Cách tạo đủ bộ ảnh với chi phí \$0 (đúng `D-14`)
1. **Xuất 3 cỡ App Icon (`1024×1024` RGB, `512×512` maskable, `180×180` RGB):** dùng chính nguồn vector `public/icons/bao-icon.svg` (bỏ thuộc tính `rx="32"` để nền vuông kín, căn lại kích thước mặt gấu vào đúng vùng an toàn 72% / 66%), render ra PNG bằng script Node (`sharp` / `@resvg/resvg-js` hoặc Playwright screenshot trang HTML vector) — độ sắc nét chuẩn tuyệt đối, chi phí **\$0**.
2. **Chụp 6 ảnh UI gốc chuẩn từng pixel:** viết 1 kịch bản Playwright nhỏ (chạy trên bản build thật `npm run build` + `vite preview`, giữ sạch repo ở `docs/store-assets/` hoặc sinh theo lệnh) đặt đúng kích thước viewport + `deviceScaleFactor`:
   - Điện thoại Google Play (`1080×1920`): viewport `360×640` @ `DPR = 3` (hoặc chụp phần thân màn hình `360×560` @ `3×` rồi ghép vào khung caption HTML `1080×1920`).
   - Apple iPhone 6.9" (`1320×2868`): viewport `440×956` @ `DPR = 3`.
   - Apple iPad 13" (`2064×2752`): viewport `1032×1376` @ `DPR = 2`.
3. **Ghép khung tiêu đề & Feature Graphic (`1024×500`):** dựng trang HTML/CSS thuần dùng đúng font `Be Vietnam Pro` + hệ màu `Yubao Atelier` của app rồi chụp ra PNG 24-bit RGB (ép bỏ kênh alpha bằng `sharp().flatten({ background: '#F6F5F0' }).png()` hoặc tương đương) — đảm bảo 100% nhất quán font/màu, dễ sửa chữ VI/EN trong 30 giây, chi phí **\$0**.

### 5.2 Checklist nghiệm thu bộ ảnh trước khi tải lên Store (Gaia / Tab K kiểm)

| # | Tiêu chí kiểm tra | Ngưỡng đạt bắt buộc |
|---|---|---|
| 1 | **Kích thước pixel chính xác** | `appstore-icon-1024.png` = `1024×1024`; `play-icon-512.png` = `512×512`; `icon-180.png` = `180×180`; `feature-graphic-*.png` = `1024×500`; Screenshots đúng từng cỡ bảng 4.1 |
| 2 | **Không kênh alpha cho Apple & Feature Graphic** | Kiểm header PNG (`IHDR colorType === 2`, `hasAlphaChannel === false`) cho `appstore-icon-1024.png`, `icon-180.png`, `feature-graphic-*.png` và toàn bộ screenshot iOS |
| 3 | **Vùng an toàn icon không bị xén tai gấu** | Ướm mặt nạ tròn đường kính 66% (Android) và squircle 22% (iOS) — 100% chi tiết tai/mặt Gấu trúc Bảo nằm gọn bên trong |
| 4 | **0 quảng cáo quá & 0 lỗi chữ** | Rà bằng mắt toàn bộ 6 ảnh VI + 6 ảnh EN + Feature Graphic: 0 chữ `"Duolingo"`, 0 `"Đạt Chứng nhận HSK/CEFR/JLPT"`, 0 `"AI Voice Call"`, 0 `"% thanh điệu"`, 0 ô vuông vỡ font CJK, 0 thông báo lỗi đỏ / banner mất mạng |
| 5 | **Khớp 100% UI bản live ngày nộp** | Toàn bộ ảnh chụp từ đúng commit release (sau khi xong `YL-100` UI nối `MockTestScreen.ts` và nâng `SW_AUDIO_CACHE_NAME` `v4`; lưu ý `index.html:12,17` & `manifest.webmanifest:4` đã dọn sạch ở `29561788`), không chụp từ bản cũ |
