# HƯỚNG DẪN THI CÔNG ĐÓNG GÓI ANDROID TWA QUA PWABUILDER — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập / Ảnh chụp đối chiếu:** 09/12/2026 (đối chiếu trực tiếp `public/manifest.webmanifest`, `index.html`, `public/sw.js`, `public/_headers`, `.gitignore`, [DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md), [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md)).
- **Mục tiêu:** Bản hướng dẫn thi công sẵn sàng làm ngay khi user chốt **Phương án `PA-1` (Google Play Android TWA)** — không phải nghiên cứu lại từ đầu. Mọi điểm nằm ngoài cây mã nguồn hoặc cần chạy trên hạ tầng thật của Google/PWABuilder đều được đánh dấu rõ **`CHƯA KIỂM CHỨNG`**.

---

## 1. Kiểm định hiện trạng repo so với điều kiện PWABuilder / Android TWA

| Hạng mục điều kiện TWA | Hiện trạng đo thật trong repo (`44ac0e92`) | Trạng thái | Việc cần làm khi chốt `PA-1` (Tab chủ) |
|---|---|---|---|
| **HTTPS hợp lệ + HSTS** | `https://yubao.online` chứng chỉ Let's Encrypt còn `81` ngày (`CHECKLIST-PHAT-HANH.md`), `Strict-Transport-Security` ở `public/_headers:5` | `ĐẠT` | 0 việc |
| **Service Worker có `fetch` handler & hỗ trợ offline** | `public/sw.js:196-220` đã có `fetch` handler + cache `CACHE_NAME` cho `req.mode === 'navigate'` | `ĐẠT` *(nên gia cố 1 dòng)* | Gia cố `sw.js:219` rơi về `caches.match('/')` khi `req.mode === 'navigate'` chưa có đúng URL trong cache (**Tab K/A**) |
| **Liên kết manifest trong HTML** | `index.html:31`: `<link rel="manifest" href="%BASE_URL%manifest.webmanifest" />` | `ĐẠT` | 0 việc |
| **Các trường bắt buộc trong `public/manifest.webmanifest`** | Đã có `name`, `short_name`, `description` (sạch `"Duolingo"`), `display: standalone`, `icons` 192 & 512. **Còn thiếu/chưa chuẩn:** thiếu `id`, `scope`, `lang`, `categories`, `prefer_related_applications`; `start_url` đang là `"./"`; `icon-512.png` đang gộp `"purpose": "any maskable"` (`:20`); `theme_color` lệch giữa `manifest.webmanifest:8` (`#10B981`) và `index.html:6` (`#FFFFFF`) | `CẦN BỔ SUNG` | Chuẩn hoá `public/manifest.webmanifest` theo Mục 2 bên dưới + tách icon `maskable` riêng (**Tab B**) |
| **Digital Asset Links (`/.well-known/assetlinks.json`)** | Chưa có thư mục `public/.well-known/` và chưa có tệp `assetlinks.json` | `CHƯA CÓ` | Tạo `public/.well-known/assetlinks.json` sau Bước 4 + thêm quy tắc `no-cache` ở `public/_headers` (**Tab K/B**) |
| **Chặn rò khoá ký số Android trong `.gitignore`** | `.gitignore:6-7` mới chỉ chặn `.env` & `.env.local`, **chưa chặn `*.keystore`, `*.jks`, `*.p12`, `twa-build/`** | `CẦN BỔ SUNG` | Thêm ngay 4 dòng chặn keystore/build Android vào `.gitignore` trước khi tạo khoá (**Tab K**) |
| **Trang Privacy Policy tĩnh không cần JS** | `public/privacy/index.html` (`29561788`) đã có sẵn (`https://yubao.online/privacy`) | `ĐẠT` *(chờ user điền thông tin thật)* | User điền tên chủ thể & xác nhận hộp thư `privacy@yubao.online` |
| **Bộ ảnh Google Play** | Thiếu Feature Graphic `1024×500` & 6 Screenshots `1080×1920` | `CHƯA CÓ` | Xuất theo [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) (**Tab B / Thiết kế**) |

---

## 2. Bước 1 — Chuẩn hoá `public/manifest.webmanifest` cho PWABuilder (Tab B)

PWABuilder chấm điểm manifest và dùng trực tiếp các trường này để sinh `AndroidManifest.xml` + màn hình splash của gói TWA. Cập nhật `public/manifest.webmanifest` theo mẫu chuẩn sau:

```json
{
  "id": "/",
  "name": "Yubao Lang — Học Ngoại Ngữ 4 Kỹ Năng",
  "short_name": "Yubao Lang",
  "description": "Học Tiếng Trung, Anh, Nhật cho người Việt: ôn FSRS, viết nét Hán, an toàn trẻ.",
  "lang": "vi",
  "dir": "ltr",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#F6F5F0",
  "theme_color": "#0F766E",
  "categories": ["education"],
  "prefer_related_applications": false,
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512-maskable.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```

**Lưu ý kỹ thuật bắt buộc đi kèm (Tab B + Tab K):**
1. Đồng bộ `<meta name="theme-color" content="#0F766E" />` tại `index.html:6` khớp với `manifest.webmanifest` để thanh trạng thái Android TWA không bị giật màu trắng/xanh.
2. Tạo `public/icons/icon-512-maskable.png` (`512×512` PNG nền đặc phủ kín 100%, nhân vật Gấu trúc Bảo nằm gọn trong vòng tròn trung tâm `66%` theo `SPEC-ANH-STORE.md` §2.2) — không gộp `"any maskable"` vào 1 ảnh vì PWABuilder / Lighthouse cảnh báo lỗi cắt xén.
3. Bổ sung vào `.gitignore`:
   ```gitignore
   *.keystore
   *.jks
   *.p12
   signing-key-passwords.txt
   twa-build/
   ```
4. Đẩy lên `main` và đợi `deploy-pages.yml` xanh trước khi chạy PWABuilder (PWABuilder quét URL live `https://yubao.online/`).

---

## 3. Bước 2 — Yêu cầu Tài khoản Google Play Console (User)

1. **Đăng ký Google Play Console:**
   - Phí: **\$25 một lần duy nhất** *(cần User xác nhận ngoại lệ ngân sách 0 đồng `D-14`)*.
   - Xác minh danh tính (CCCD/Hộ chiếu + hồ sơ thanh toán khớp tên đối với tài khoản cá nhân; hoặc mã D-U-N-S đối với tài khoản tổ chức).
2. **Tạo ứng dụng mới trên Play Console:**
   - Chọn **App** · **Free** · ngôn ngữ mặc định Tiếng Việt (`vi-VN`), thêm bản dịch Tiếng Anh (`en-US`).
   - Chốt **Package ID duy nhất không đổi được về sau:** đề xuất **`online.yubao.lang`** (đảo ngược tên miền `yubao.online`, viết thường, không dấu gạch ngang).
3. **Bật Google Play App Signing (bắt buộc cho `.aab` mới):**
   - Trong *Release → Setup → App signing*, chọn để **Google quản lý App Signing Key** (chúng ta chỉ giữ Upload Key ở cục bộ để ký bản tải lên).
4. **Điều kiện Closed Testing bắt buộc (đối với tài khoản cá nhân tạo sau tháng 11/2023):**
   - Phải tạo đường phát hành **Closed testing**, mời tối thiểu **12 người thử nghiệm dùng thiết bị Android thật** bấm opt-in và duy trì liên tục **tối thiểu 14 ngày** trước khi Play Console mở khoá nút nộp Production. *(Nếu dùng tài khoản tổ chức có D-U-N-S thì được miễn yêu cầu 12 tester / 14 ngày — `CHƯA KIỂM CHỨNG` tình trạng loại tài khoản hiện tại của user.)*

---

## 4. Bước 3 — Sinh gói `.aab` & Ký gói (PWABuilder Web UI hoặc Bubblewrap CLI)

### Cách A — Dùng giao diện web `https://www.pwabuilder.com` (nhanh nhất cho lần đầu, không cần cài Android SDK)
1. Truy cập `https://www.pwabuilder.com`, nhập `https://yubao.online` → bấm **Start**.
2. Kiểm tra báo cáo 3 mục **Manifest · Service Worker · Security** đều xanh (`CHƯA KIỂM CHỨNG` điểm cụ thể cho tới khi chạy trực tiếp trên bản live đã bổ sung Mục 2).
3. Bấm **Package for Stores → Android (Google Play) → Generate Package** và điền đúng các trường:
   - **Package ID:** `online.yubao.lang`
   - **App name:** `Yubao Lang`
   - **Launcher name:** `Yubao Lang`
   - **App version:** `1.0.0` · **App version code:** `1`
   - **Host:** `yubao.online` · **Start URL:** `/`
   - **Theme color:** `#0F766E` · **Background color:** `#F6F5F0` · **Navigation color:** `#0F766E`
   - **Display mode:** `standalone` · **Fallback behavior:** `Custom Tabs`
   - **Signing key:** Lần đầu chọn **`New`** (PWABuilder tự tạo `signing.keystore` mới + file `signing-key-info.txt` chứa mật khẩu & SHA-256 Upload Key). **Các lần cập nhật sau bắt buộc chọn `Mine`** và tải đúng tệp `signing.keystore` đã sao lưu!
   - **Play Billing:** `Off` (app 0 IAP).
   - **Location delegation:** `Off` (app không dùng GPS).
4. Tải gói `.zip` kết quả gồm:
   - `Yubao Lang.aab` (tệp Android App Bundle nặng ~2–4 MB để upload lên Play Console).
   - `signing.keystore` + `signing-key-info.txt` → **CẤT NGAY RA NGOÀI REPO GIT** (sao lưu ở 2 nơi an toàn: ổ đĩa mã hoá + trình quản lý mật khẩu; mất Upload Key phải làm thủ tục reset key với Google).
   - `assetlinks.json` mẫu (chứa SHA-256 của Upload Key).

### Cách B — Dùng Bubblewrap CLI (khuyến nghị khi cần kiểm soát quyền Android/CI tái lập được)
*(Cần cài Node.js + JDK 17 + Android Command-Line Tools — đều \$0.)*
```powershell
npm install -g @bubblewrap/cli
mkdir ..\yubao-twa-build
cd ..\yubao-twa-build
bubblewrap init --manifest=https://yubao.online/manifest.webmanifest
bubblewrap build
```
*(Chú ý: luôn đặt thư mục `yubao-twa-build` **NGOÀI** repo Git hoặc trong thư mục `twa-build/` đã chặn trong `.gitignore`.)*

---

## 5. Bước 4 — Cấu hình Digital Asset Links (`public/.well-known/assetlinks.json`)

> **Tại sao bước này BẮT BUỘC?** Nếu thiếu hoặc sai SHA-256 trong `assetlinks.json`, ứng dụng Android TWA khi mở lên sẽ **hiện thanh địa chỉ trình duyệt Chrome ở trên cùng** (trải nghiệm kém và dễ bị Google Play từ chối vì trông như link web mở trong trình duyệt!).

### Bẫy quan trọng nhất của người làm TWA lần đầu: **2 dấu vân tay SHA-256 khác nhau!**
- **Dấu vân tay 1 — Upload Key SHA-256:** nằm trong `signing-key-info.txt` do PWABuilder sinh ra (chỉ dùng khi cài thử `.apk` ký cục bộ).
- **Dấu vân tay 2 — App Signing Key SHA-256 (QUAN TRỌNG NHẤT CHO PRODUCTION):** Google Play tự ký lại tệp `.aab` bằng khoá riêng của Google! Sau khi bạn upload bản `.aab` đầu tiên lên kênh **Internal testing / Closed testing**, vào **Google Play Console → Release → Setup → App signing → App signing key certificate → copy `SHA-256 certificate fingerprint`**.

### Cách cấu hình an toàn nhất (chứa ĐỒNG THỜI cả 2 SHA-256 trong 1 tệp!)
1. Tạo tệp `public/.well-known/assetlinks.json`:
```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "online.yubao.lang",
      "sha256_cert_fingerprints": [
        "AA:BB:CC:...:APP_SIGNING_KEY_SHA256_TU_GOOGLE_PLAY_CONSOLE",
        "11:22:33:...:UPLOAD_KEY_SHA256_TU_PWABUILDER_DE_TEST_CUC_BO"
      ]
    }
  }
]
```
2. Thêm vào `public/_headers` để đảm bảo bot xác thực của Google luôn đọc bản mới nhất:
```text
/.well-known/assetlinks.json
  Content-Type: application/json
  Cache-Control: no-cache, no-store, must-revalidate
```
3. **Lưu ý tệp dot-folder trên GitHub Pages & Cloudflare Pages:**
   - GitHub Actions `actions/deploy-pages@v4` phục vụ trực tiếp `./dist` không chạy Jekyll nên vẫn phục vụ `.well-known/assetlinks.json` (có thể thêm thêm tệp rỗng `public/.nojekyll` để đảm bảo 100%).
   - Vite mặc định sao chép toàn bộ thư mục `public/` (kể cả `.well-known/`) sang `dist/` — **phải kiểm xác nhận** `dist/.well-known/assetlinks.json` tồn tại sau `npm run build`!
4. **Lệnh kiểm chứng sau khi push & deploy xanh:**
```powershell
curl.exe -i https://yubao.online/.well-known/assetlinks.json
```
   - Yêu cầu đạt: HTTP **`200 OK`**, `Content-Type: application/json`, trả về đúng mảng JSON chứa `online.yubao.lang` và đủ 2 chuỗi SHA-256 (0 chuyển hướng 301/302, 0 HTTP 404).
   - Kiểm tra thêm bằng API xác thực chính thức của Google: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://yubao.online&relation=delegate_permission/common.handle_all_urls` *(trả về đúng `packageName: "online.yubao.lang"` → `CHƯA KIỂM CHỨNG` cho tới khi đăng tệp live)*.

---

## 6. Bước 5 — Kiểm chứng đặc thù của Yubao Lang trong vỏ TWA trên Android thật

Sau khi cài bản build từ **Play Console Internal Testing** lên máy Android thật, bắt buộc kiểm tra 5 điểm riêng của Yubao Lang:
1. **Ẩn thanh URL Chrome 100%:** Mở app từ biểu tượng Android → không thấy thanh địa chỉ `yubao.online`, thanh trạng thái trùng màu `#0F766E`, nút Back vật lý của Android điều hướng hash route mượt không thoát ngang app.
2. **Đăng nhập Google OAuth (`authService.ts:1061`):** Bấm *Tiếp tục với Google* sau khi tick checkbox đồng ý → luồng Google Sign-In chạy ngay trên nhân Chrome của TWA (không bị lỗi `disallowed_useragent` như In-App WebView!).
3. **Quyền Micro (`YL-012`/`YL-054`/`YL-071`):** Mở thẻ luyện nói, bấm *Ghi âm* → kiểm tra hộp thoại xin quyền Micro của Android/Chrome, mức sóng âm lượng hoạt động và nghe lại được bản thu WAV. *(Lưu ý: trong TWA, Chrome quản lý quyền Micro theo origin `https://yubao.online`; hành vi ủy quyền quyền `RECORD_AUDIO` trên từng dòng máy Android/Chrome cần kiểm thực tế — `CHƯA KIỂM CHỨNG`.)*
4. **Phát MP3 183 MB & Chế độ mất mạng:** Mở Bài 1, nghe audio MP3 + viết nét chữ Hán → bật Chế độ máy bay → tải lại app → Service Worker phải mở lại giao diện học mượt không hiện trang lỗi mạng của Chrome.
5. **Trang `/privacy` & Xoá tài khoản (`YL-096`/`YL-141`):** Bấm liên kết `#/privacy` trong `AuthModal` / `Profile` mở mượt ngay trong TWA, không bật lỗi trang trắng.

---

## 7. Danh mục 6 hạng mục `CHƯA KIỂM CHỨNG` (cần chạy thực tế khi User chốt `PA-1`)

1. **`CHƯA KIỂM CHỨNG` — Điểm kiểm định live trên `https://www.pwabuilder.com`:** Không thể truy cập và chấm điểm trực tiếp `pwabuilder.com` từ môi trường local; phải chạy trực tiếp sau khi deploy bản `manifest.webmanifest` đã bổ sung ở Mục 2.
2. **`CHƯA KIỂM CHỨNG` — Loại tài khoản Google Play của User (cá nhân mới sau 11/2023 vs tài khoản cũ/tổ chức):** Quyết định có bắt buộc chạy Closed Testing **12 tester / 14 ngày** hay không.
3. **`CHƯA KIỂM CHỨNG` — Giá trị thực tế `SHA-256 App Signing Key`:** Chỉ sinh ra trên Google Play Console sau khi User tạo app `online.yubao.lang` và tải lên tệp `.aab` đầu tiên.
4. **`CHƯA KIỂM CHỨNG` — Phục vụ `/.well-known/assetlinks.json` trên cả 2 CDN live (GitHub Pages + Cloudflare Pages mirror):** Cần kiểm thực tế HTTP `200` + `application/json` trên cả `yubao.online` và `yubao-lang-mirror.pages.dev` sau khi tạo tệp.
5. **`CHƯA KIỂM CHỨNG` — Hành vi ủy quyền quyền Micro (`RECORD_AUDIO`) & Google Sign-In popup trong TWA trên máy Android thật (Android 12–15 + Chrome mới nhất):** Cần chạy trực tiếp bước Mục 6 qua kênh Internal Testing của Play Console.
6. **`CHƯA KIỂM CHỨNG` — Phản hồi duyệt của Google Play đối với chính sách Families Policy (nếu chọn đối tượng `< 13` tuổi) & reCAPTCHA SMS OTP:** Cần đối chiếu kết quả kiểm duyệt thực tế từ Google Play Review Team.
