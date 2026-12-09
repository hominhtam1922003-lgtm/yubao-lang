# ĐẶC TẢ THI CÔNG ĐÓNG GÓI LÊN STORE (ANDROID TWA / PWABUILDER) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập / Rà soát đồng bộ mới nhất:** 09/12/2026 (`dec4824f` — **GIỮ NGUYÊN GIÁ TRỊ THI CÔNG**, đã được Tab K đối chiếu từng tiêu chí Đạt/Thiếu tại `BAO-CAO-CONG-PHIEN.md` Mục 3 ở commit `52a58d3b`; cập nhật lại điều kiện tiên quyết `P2`/`P3` khớp `YL-156` đã nối và `CHECKLIST-UAT.md` 19 kịch bản).
- **Phạm vi thi công chính:** Đóng gói **Android Trusted Web Activity (TWA)** qua **PWABuilder / Bubblewrap** cho **Google Play** (Phương án `PA-1` khuyến nghị; gói `.aab` ~2–4 MB, nạp động kho 17.837 MP3 + 1.590 nét viết từ `https://yubao.online` + gương `yubao-lang-mirror.pages.dev`).
- **Luật bất biến bắt buộc (`D-02`, `D-09`, `D-10`, `D-13`, `D-14`, `YL-134`):**
  1. **0 khoá ký số lọt vào Git:** Tuyệt đối không commit `*.keystore`, `*.jks`, `*.p12`, `signing-key-passwords.txt` hay thư mục build Android vào repo (`qa:secrets` chặn cứng).
  2. **0 nhãn hiệu đối thủ & 0 chứng chỉ giả:** Toàn bộ manifest, tên launcher, đồ hoạ và mô tả tuân thủ 100% [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md) & [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md).
  3. **Bản chính & Bản gương đồng nhất `assetlinks.json`:** `public/.well-known/assetlinks.json` phải phục vụ HTTP `200` trên cả `yubao.online` lẫn `yubao-lang-mirror.pages.dev` để nếu kích hoạt failover DNS (`RUNBOOK-FAILOVER.md`), ứng dụng TWA vẫn chạy toàn màn hình không bật thanh URL Chrome.
  4. **Staged Rollout bắt buộc:** Đợt phát hành Production đầu tiên trên Google Play chạy theo nấc **10% → 50% → 100%** để có thể **Halt rollout** tức thì nếu phát sinh sự cố trên dòng máy Android cụ thể.

---

## 1. Điều kiện tiên quyết cứng (KHÔNG bắt đầu Bước 1 nếu còn mục chưa đạt)

| # | Điều kiện tiên quyết | Ai xác nhận | Bằng chứng đạt |
|---|---|---|---|
| **P1** | User đã chốt **`PA-1`** (duyệt ngoại lệ `\$25` Google Play ngoài `D-14`) và chốt `Q2` (Families Policy) + `Q3` (có ẩn SMS OTP trên bản Store không) trong [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) | **User** | Đánh dấu chốt trên `DANH-SACH-QUYET-DINH.md` + đã mở tài khoản Google Play Console |
| **P2** | Bản chính `https://yubao.online` đã deploy xanh khớp `HEAD` (`YL-156` & `domChaos` đã vá xong trên cây local; chờ User bấm **Push origin** + Tab K nâng `SW_AUDIO_CACHE_NAME = yubao-lang-audio-v4` sau khi Gaia duyệt `YL-048`) | **Tab K + Gaia** | `deploy-pages.yml` xanh + `npm run qa:live` PASS + `npm run qa:mirror -- --strict-sha` PASS |
| **P3** | Đã chạy xong [CHECKLIST-UAT.md](CHECKLIST-UAT.md) (**19 kịch bản**) trên 1 iPhone thật + 1 Android thật | **User** | Biên bản UAT đạt **9/9 P0 PASS** và **7/7 P1 PASS** |
| **P4** | Thông tin pháp lý thật đã điền đủ trong `public/privacy/index.html` & `src/services/privacyConsent.ts:18` (hộp thư nhận/gửi được thật) | **User** | `https://yubao.online/privacy` trả HTTP `200`, `0` chuỗi `[CẦN USER ĐIỀN]` |
| **P5** | Đã xuất đủ bộ đồ hoạ Google Play theo [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) từ đúng bản live | **Tab B / Thiết kế** | Đủ `play-icon-512.png`, `icon-512-maskable.png`, `feature-graphic-vi/en-1024x500.png`, 6 screenshots `1080×1920` (VI+EN) |

---

## 2. Phân chia phạm vi file tác động theo Tab

| Tab | Phạm vi file trong repo | Vai trò |
|---|---|---|
| **B** | `public/manifest.webmanifest`, `index.html:6`, `public/icons/icon-512-maskable.png` *(mới)* | Chuẩn hoá manifest PWABuilder, đồng bộ `theme_color`, tạo icon `maskable` riêng vùng an toàn `66%` |
| **K** | `.gitignore`, `public/sw.js:219`, `public/.nojekyll` *(mới)*, `public/_headers`, `public/.well-known/assetlinks.json` *(mới)*, `scripts/verify-twa-readiness.mjs` *(mới)*, `package.json` (`qa:twa`) | Khóa `.gitignore` chống rò keystore, gia cố offline fallback của SW, cấu hình Digital Asset Links & dựng cổng kiểm `npm run qa:twa` |
| **User** | Google Play Console, PWABuilder / Bubblewrap ngoài repo, lưu giữ `signing.keystore` (2 bản sao độc lập), cài test máy Android thật | Quản lý tài khoản Play, giữ khoá ký số, chạy Internal/Closed Testing & bấm Submit |

---

## 3. Quy trình thi công 6 bước (kèm Cổng kiểm & Đường lui cho từng bước)

### Bước 1 — Chuẩn hoá repo sẵn sàng TWA & dựng cổng `qa:twa` (**Tab B + Tab K**)
- **Thao tác chi tiết:**
  1. **Tab K — Khóa `.gitignore` trước khi tạo bất kỳ file ký nào:** thêm 5 dòng vào `.gitignore`:
     ```gitignore
     *.keystore
     *.jks
     *.p12
     signing-key-passwords.txt
     twa-build/
     ```
  2. **Tab B — Chuẩn hoá `public/manifest.webmanifest`:**
     - Thêm `"id": "/"`, `"scope": "/"`, `"lang": "vi"`, `"dir": "ltr"`, `"orientation": "portrait-primary"`, `"categories": ["education"]`, `"prefer_related_applications": false`.
     - Đổi `"start_url": "/"` (thay `"./"`), thống nhất `"background_color": "#F6F5F0"`, `"theme_color": "#0F766E"`.
     - Tách mảng `"icons"` thành **3 mục riêng biệt** (`192×192` `"purpose": "any"`, `512×512` `"purpose": "any"`, và `icon-512-maskable.png` `512×512` `"purpose": "maskable"` — **không gộp `"any maskable"`**).
     - Đồng bộ `<meta name="theme-color" content="#0F766E" />` tại `index.html:6`.
  3. **Tab K — Gia cố fallback offline cho `public/sw.js:219`:**
     - Đổi `.catch(() => caches.match(req))` thành `.catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined)))` để điều hướng offline trong TWA không bao giờ rơi sang màn lỗi trình duyệt.
  4. **Tab K — Tạo `public/.nojekyll` (tệp rỗng)** và dựng cổng kiểm tĩnh `scripts/verify-twa-readiness.mjs` (`npm run qa:twa`): kiểm tra `manifest.webmanifest` có đủ 10 trường bắt buộc, không gộp `"any maskable"`, `icon-512-maskable.png` tồn tại đúng `512×512`, `index.html` có `theme-color` khớp, `.gitignore` có chặn `*.keystore`/`*.jks`, và nếu `public/.well-known/assetlinks.json` đã tồn tại thì phải là mảng JSON hợp lệ có `namespace: "android_app"` + `package_name` + ≥ 1 chuỗi SHA-256 dạng 32 byte hex (`^([0-9A-F]{2}:){31}[0-9A-F]{2}$`).
- **Cổng kiểm sau Bước 1 (BẮT BUỘC PASS 100%):**
  ```powershell
  npm.cmd run qa:twa
  npm.cmd run qa:assets
  npm.cmd run qa:secrets
  npm.cmd run build
  npm.cmd run qa:assets:dist
  npm.cmd run ops:verify-dist
  ```
  - Bằng chứng: 6/6 lệnh **exit 0**, `dist/manifest.webmanifest` & `dist/icons/icon-512-maskable.png` & `dist/.nojekyll` hiện diện đầy đủ.
- **Đường lui khi gãy:** Nếu `sw.js` hoặc `manifest.webmanifest` mới làm hỏng test cũ (`qa:assets` / `ops:verify-dist`) → `git revert` đúng commit Bước 1, không đẩy lên `main`.

---

### Bước 2 — Deploy bản Web tiền-TWA & Chấm điểm live trên PWABuilder (**User + Tab K**)
- **Thao tác chi tiết:**
  1. User bấm **Push origin** đẩy commit Bước 1 lên `main`.
  2. Tab K xác nhận `deploy-pages.yml` xanh và đồng bộ gương Cloudflare Pages (`qa:mirror --strict-sha`).
  3. User/Tab K mở `https://www.pwabuilder.com`, quét `https://yubao.online`.
- **Cổng kiểm sau Bước 2:**
  - `npm.cmd run qa:live -- --url https://yubao.online --expected-sha HEAD` **PASS**.
  - Báo cáo `pwabuilder.com` hiện xanh đủ 3 trụ **Manifest · Service Worker · Security**, **0 lỗi đỏ (blocker)** trên phần Android Packaging.
- **Đường lui khi gãy:**
  - Nếu `pwabuilder.com` báo đỏ ở Manifest/SW → sửa đúng trường bị báo ở Bước 1, deploy lại; **tuyệt đối không bấm sinh `.aab` khi còn lỗi đỏ**.
  - Nếu `sw.js` mới gây lỗi tải trang trên production → chạy ngay workflow `Actions → Rollback Yubao Lang Production (YL-122)`.

---

### Bước 3 — Khởi tạo Play Console, Sinh gói `.aab` & Bảo vệ Upload Keystore (**User**)
- **Thao tác chi tiết:**
  1. Trên **Google Play Console**, tạo app mới (`App · Free · vi-VN`), chốt Package ID vĩnh viễn: **`online.yubao.lang`**, bật **Google Play App Signing**.
  2. Tại `pwabuilder.com` → **Package for Stores → Android (Google Play)** *(hoặc Bubblewrap CLI đặt ngoài repo tại `..\yubao-twa-build`)* với bộ tham số cố định:
     - `packageId`: `online.yubao.lang` · `host`: `yubao.online` · `startUrl`: `/`
     - `appVersion`: `1.0.0` · `appVersionCode`: `1`
     - `themeColor`: `#0F766E` · `backgroundColor`: `#F6F5F0` · `navigationColor`: `#0F766E`
     - `displayMode`: `standalone` · `fallbackType`: `customtabs`
     - `signingKey`: lần đầu chọn **`New`** (tạo `signing.keystore` + `signing-key-info.txt`); mọi lần sau bắt buộc chọn **`Mine`** dùng lại đúng `signing.keystore` này.
     - `playBilling`: `false` · `locationDelegation`: `false`.
  3. Giải nén gói tải về vào thư mục **ngoài repo Git**; sao lưu `signing.keystore` + `signing-key-info.txt` vào **ít nhất 2 nơi an toàn độc lập** (ổ mã hoá + password manager).
- **Cổng kiểm sau Bước 3:**
  - Có tệp `.aab` hợp lệ dung lượng `< 10 MB` (thực tế ~2–4 MB).
  - Ghi nhận được chuỗi `UPLOAD_KEY_SHA256` (32 cặp hex viết hoa phân cách bởi dấu `:`).
  - Chạy `git status` và `npm run qa:secrets` trong repo: **0 tệp `.keystore` / `.jks` / mật khẩu trong cây Git**.
- **Đường lui khi gãy:** Trước khi upload `.aab` lên Play Console, mọi sai sót cấu hình đều có thể xoá thư mục build ngoài repo và sinh lại miễn phí trong 5 phút. *(Sau khi đã upload lên Play Console, không thể đổi `packageId` — nếu bắt buộc đổi phải tạo app mới trên Console.)*

---

### Bước 4 — Upload Internal Testing, Lấy App Signing SHA-256 & Triển khai `assetlinks.json` (**User + Tab K**)
- **Thao tác chi tiết:**
  1. **User:** Upload tệp `.aab` (`versionCode = 1`) lên kênh **Internal testing** trên Google Play Console (lưu bản nháp hoặc phát hành nội bộ cho riêng tài khoản test của User).
  2. **User:** Vào **Play Console → Release → Setup → App signing → App signing key certificate** → sao chép chính xác **`SHA-256 certificate fingerprint`** (`APP_SIGNING_SHA256`) gửi cho Tab K.
  3. **Tab K:** Tạo `public/.well-known/assetlinks.json` chứa **ĐỒNG THỜI cả 2 dấu vân tay** (`APP_SIGNING_SHA256` của Google Play + `UPLOAD_KEY_SHA256` để test cục bộ):
     ```json
     [
       {
         "relation": ["delegate_permission/common.handle_all_urls"],
         "target": {
           "namespace": "android_app",
           "package_name": "online.yubao.lang",
           "sha256_cert_fingerprints": [
             "<APP_SIGNING_SHA256_TU_GOOGLE_PLAY_CONSOLE>",
             "<UPLOAD_KEY_SHA256_TU_PWABUILDER>"
           ]
         }
       }
     ]
     ```
  4. **Tab K:** Bổ sung vào `public/_headers`:
     ```text
     /.well-known/assetlinks.json
       Content-Type: application/json
       Cache-Control: no-cache, no-store, must-revalidate
     ```
  5. Chạy `npm run qa:twa` + `npm run build` + Push origin (deploy `yubao.online`) + đồng bộ gương `yubao-lang-mirror.pages.dev` (`qa:mirror --strict-sha`).
- **Cổng kiểm sau Bước 4 (BẮT BUỘC PASS 100%):**
  1. `npm run qa:twa` **PASS** (xác thực cú pháp & định dạng SHA-256 của `assetlinks.json`).
  2. `curl.exe -i https://yubao.online/.well-known/assetlinks.json` và `curl.exe -i https://yubao-lang-mirror.pages.dev/.well-known/assetlinks.json`: cả 2 đầu trả **HTTP `200 OK`**, `Content-Type: application/json`, 0 redirect 301/302.
  3. Kiểm tra bằng Google Digital Asset Links API: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://yubao.online&relation=delegate_permission/common.handle_all_urls` trả về đúng `packageName: "online.yubao.lang"`.
  4. Cài app từ link **Internal testing** lên 1 điện thoại Android thật → mở app phải **ẩn hoàn toàn thanh URL Chrome** (toàn màn hình `standalone`).
- **Đường lui khi gãy (Thanh URL Chrome vẫn hiện trên máy Android thật):**
  1. Kiểm tra lại từng ký tự `APP_SIGNING_SHA256` (lỗi phổ biến nhất: dán nhầm Upload Key mà thiếu App Signing Key, hoặc dán chữ thường/khoảng trắng thừa).
  2. Kiểm tra `dist/.well-known/assetlinks.json` có mặt trong bản build không và kiểm tra `curl -i` có bị redirect HTTP→HTTPS hoặc 404 không.
  3. Sửa tệp `public/.well-known/assetlinks.json`, push deploy lại web, rồi trên máy Android vào *Cài đặt ứng dụng → Xoá dữ liệu Chrome / Cài lại bản Internal Testing* — **KHÔNG cần build lại `.aab`**!

---

### Bước 5 — Kiểm thử 5 luồng đặc thù trên Android thật & Hoàn tất hồ sơ Play Console (**User + Gaia**)
- **Thao tác chi tiết:**
  1. Chạy 5 bài test bắt buộc trên bản Internal Testing cài trên máy Android thật:
     - (a) Ẩn thanh URL Chrome + nút Back vật lý không văng app đột ngột.
     - (b) Đăng nhập Google Sign-In (`authService.ts:1061`) chạy mượt qua Chrome Custom Tab (0 lỗi `disallowed_useragent`).
     - (c) Ghi âm Micro (`YL-012`/`YL-054`/`YL-071`) hiện đúng hộp thoại quyền Android, level meter chạy và nghe lại được bản WAV.
     - (d) Bật Chế độ máy bay sau khi đã vào Bài 1 → mở lại app vẫn hiển thị giao diện học từ SW cache (0 màn khủng long offline).
     - (e) Mở `#/privacy`, `ForParents`, và thử luồng Xoá tài khoản (`YL-096`) bằng tài khoản email test.
  2. Điền đầy đủ Google Play Console từ bộ hồ sơ đã chốt:
     - Store Listing VI + EN & App Review Notes: [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md).
     - Data Safety (14 nhóm): [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md) *(sau khi xác nhận 5 mục ngoài code)*.
     - Privacy Policy URL & Delete Account URL: `https://yubao.online/privacy`.
     - Tải lên đủ bộ ảnh từ [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md).
  3. Nếu tài khoản cá nhân tạo sau 11/2023: phát hành kênh **Closed testing** cho **≥ 12 tester Android thật duy trì liên tục 14 ngày**.
- **Cổng kiểm sau Bước 5:**
  - 5/5 luồng Android thật **PASS**; bảng *App content* trên Play Console hiện xanh 100% không thiếu mục nào; đạt đủ điều kiện mở nút Production (14 ngày Closed Testing nếu áp dụng).
- **Đường lui khi gãy:**
  - Nếu lỗi Micro / OAuth / Offline xảy ra bên trong web → sửa trên codebase web + deploy `yubao.online` (app TWA tự cập nhật ngay, không cần nộp lại `.aab`).
  - Nếu Google Play nhắc chỉnh Data Safety hoặc Privacy Policy → cập nhật trực tiếp bản khai trên Console hoặc cập nhật `public/privacy/index.html` + deploy web.

---

### Bước 6 — Phát hành Production Staged Rollout & Kịch bản Rollback khẩn cấp (**User + Tab K + Gaia**)
- **Thao tác chi tiết:**
  1. Bấm **Promote release → Production** với tỷ lệ **Staged Rollout = `10%`** (theo dõi 24–48 giờ → nâng `50%` → `100%`).
  2. Sau khi trạng thái chuyển `Published`, tải trực tiếp từ Google Play trên máy thật chạy smoke test 5 phút, và duy trì theo dõi `monitor-live.yml` + Play Console Vitals + hộp thư `privacy@yubao.online` trong 72 giờ ([RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md) Giai đoạn 5).
- **Cổng kiểm sau Bước 6:** Trạng thái `Published`, tỷ lệ crash-free ≥ 99,5% trong 72 giờ, `monitor-live.yml` xanh 12/12 chu kỳ.
- **Đường lui khi gãy trên Production (3 tình huống tách bạch):**
  1. **Gãy logic/JS/audio/dữ liệu trên web:** Tab K chạy `Actions → Rollback Yubao Lang Production (YL-122)` → bản web lùi về `Last-Known-Good` trong ~3 phút, **mọi app TWA tự động hồi phục ngay không cần chờ Google duyệt lại**.
  2. **Sập GitHub Pages / Fastly CDN:** User chuyển DNS 1 bước sang `yubao-lang-mirror.pages.dev` theo [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md) → vì `assetlinks.json` đã đồng bộ trên bản gương, TWA tiếp tục chạy bình thường 0 gián đoạn.
  3. **Gãy vỏ Android TWA (crash native / sai icon / sai quyền):** User bấm **Halt rollout** ngay trên Google Play Console, sửa cấu hình Bubblewrap/PWABuilder, tăng **`appVersionCode` lên `+1`** (ký bằng đúng `signing.keystore` cũ!) và nộp bản vá thay thế.

---

## 4. Tiêu chí nghiệm thu tổng cho đặc tả đóng gói (Gaia kiểm)

1. `npm run qa:twa`, `npm run qa:secrets`, `npm run qa:assets`, `npm run ops:verify-dist` đều **PASS (`exit 0`)**.
2. `https://yubao.online/.well-known/assetlinks.json` và `https://yubao-lang-mirror.pages.dev/.well-known/assetlinks.json` đều trả HTTP `200`, khớp 100% SHA-256 App Signing Key của Google Play Console.
3. 0 tệp khoá ký số (`*.keystore`, `*.jks`, `*.p12`) xuất hiện trong lịch sử Git.
4. Bản cài từ Google Play Internal Testing / Production trên Android thật chạy toàn màn hình **0 thanh URL Chrome**, đăng nhập Google hoạt động, Micro thu & nghe lại hoạt động, và mất mạng mở lại vẫn nạp giao diện học từ SW cache.

---

## 5. Ranh giới mở rộng Chặng 3 — Capacitor iOS *(chỉ kích hoạt nếu User chốt `PA-2` sau này)*

- **Tuyệt đối không dùng PWABuilder cho iOS** (rủi ro bị Apple từ chối ~70–85% theo Guideline 4.2 Minimum Functionality).
- Khi mở Chặng 3 Capacitor iOS cần lập SPEC riêng bổ sung 4 mảnh kỹ thuật: (1) cấu hình `VITE_ASSET_CDN_BASE=https://yubao.online` tách 183 MB audio/strokes khỏi gói `.ipa`; (2) thêm plugin native tối thiểu (`@capacitor/haptics`, `@capacitor/local-notifications`, audio session native) để vượt Guideline 4.2; (3) xử lý Guideline 4.8 (thêm Sign in with Apple hoặc ẩn Google Sign-In trong vỏ iOS); (4) bổ sung `appstore-icon-1024.png` (RGB không alpha) + `Info.plist` (`NSMicrophoneUsageDescription`) và ký bản build trên macOS/Xcode (`\$99/năm`).
