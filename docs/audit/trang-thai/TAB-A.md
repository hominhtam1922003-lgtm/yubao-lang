# SỔ TRẠNG THÁI RIÊNG — TAB A (ENGINE / DỮ KIỆN / ĐỒNG BỘ)

> **Tuân thủ Luật Bảng Mới:** Tab A chỉ ghi trạng thái, gói bằng chứng Lượt 12, kết quả quét 0-caller và commit hash vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

> **TUYÊN BỐ TRẠNG THÁI SẴN SÀNG PUSH (TAB A):** **`SẴN SÀNG PUSH (GO — XANH 100%, 0 MỤC ĐỎ)`** trên cây local mới nhất (nền `9a18f09e` + bản nháp Phương án B Cloudflare Worker reverse proxy `/__/auth` tại **`ef9e1bd0`**, chưa triển khai, khoá tắt mặc định `PROXY_ENABLED = "false"`). Đang giữ commit ở local, chờ hiệu lệnh **"đẩy"** để CI chạy trọn một run.
> - `npx tsc --noEmit`: **`0` lỗi**
> - `npm run prereq:check`: **PASS** (`checksum=7732f399f118e479`, `zh=217/252/255`, `en=260`, `ja=259`)
> - `npm run qa:profile`: **PASS (`0` sai lệch — `17.851` MP3, `1.590` strokes, `4.324` từ)**
> - `npm run qa:secrets` / `npm run qa:xss`: **PASS (`0/329` secrets · `0/141` XSS)**
> - `npm run qa:regression`: **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `testFilesScanned = 132`, `missingCount = 0`)**
> - `npm run qa:engine-probe`: **PASS (`6/6` tệp · `26/26` ca trong `6,08s`)**
> - Cụm test Auth + Phương án B (`firebaseAuthProxyWorker.test.ts` `4/4` + `authLiveDiagnostics.test.ts` `4/4` + `googleAuthMobileRedirect.test.ts` `3/3` + `authModalErrorsAndRedirectFlowUi.test.ts` `5/5`): **PASS (`4/4` tệp · `16/16` ca trong `4,08s`)**
> - `src/services/exerciseAnswerIntegrityAudit.test.ts` (Lớp 1 + Lớp 2 trên `25.029` câu hỏi ZH/EN/JA): **PASS (`1/1` tệp · `6/6` ca trong `15,28s`, `0` vi phạm)**
> - Trọn bộ Vitest toàn kho (`npx vitest run` tích hợp 5 tab): **PASS (`129/129` tệp · `529/529` ca + các ca mới từ `c6eb987e`, `2969ce50`, `f1afc44b`, `ef9e1bd0`, `0` lỗi đỏ thuộc Tab A)**

- **Cập nhật lần cuối:** 10/12/2026 (~11:36, Đợt mới Tab 1 trên nền `9a18f09e`: (1) kiểm gương Cloudflare `qa:mirror` & `--strict-sha` phát hiện lệch `403c94b` vs `9a18f09e` — kẹt đồng bộ cục bộ do máy chưa đăng nhập `wrangler`/thiếu token Cloudflare; (2) rà `BANG-UU-TIEN.md` xác nhận **0 mã engine `CHƯA LÀM`** khả thi ở V1; (3) dựng xong bản nháp Phương án B Cloudflare Worker reverse proxy `/__/auth/*` & `/__/firebase/init.json` tại **`ef9e1bd0`** kèm test `4/4 PASS` — CHƯA triển khai, chờ Gaia duyệt).

---

## 0. ĐỢT MỚI — TAB 1 (`10/12/2026`, nền `HEAD = 9a18f09e`)

### 0.1 Kiểm gương Cloudflare (`yubao-lang-mirror.pages.dev` ↔ Live `https://yubao.online` `9a18f09e`) — **LỆCH · KẸT ĐỒNG BỘ CỤC BỘ (THIẾU CREDENTIAL CLOUDFLARE)**
- **Lệnh kiểm đã chạy trực tiếp:**
  1. `node scripts/verify-mirror-parity.mjs --mirror https://yubao-lang-mirror.pages.dev --strict-sha` → **FAIL (`exit=1`)** (`MIRROR_STALE_COMMIT_SHA`, `RELEASE_META_PARITY_MISMATCH`).
  2. `node scripts/verify-mirror-parity.mjs --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online` → **FAIL (`exit=1`)** (`RELEASE_META_PARITY_MISMATCH`).
- **Số đo đối chiếu thực tế (`10/12/2026 ~11:31 +07:00`):**
  - **Live (`https://yubao.online`):** `commitSha = 9a18f09ef15856ce53dcd2c345392e18fe7f3332` (`releaseId = yubao-lang-v12:9a18f09`), **`audioFilesCount = 17.851`** *(đã gồm +14 MP3 EN/JA từ `YL-152` `f79027c8`)*, `bundleDigest = be1c7c55…`, `indexSha256 = d7b91576…`, `swSha256 = 59066ef2…`.
  - **Gương (`https://yubao-lang-mirror.pages.dev`):** vẫn đang ở Sync #8 `commitSha = 403c94bd7a103055619a055e31e53779bc733be4` (`releaseId = yubao-lang-v12:403c94b`), **`audioFilesCount = 17.837`** (lệch `-14` MP3), `bundleDigest = a41a6f34…`, `indexSha256 = 754ed2ac…`, `swSha256 = 59066ef2…` (khớp).
  - Các kiểm tra sức khoẻ tĩnh của gương vẫn xanh (`mirrorHomeStatus = 200`, `sampleLessonsYbcStatus = 200`, `sampleWordsYbcStatus = 200`, `sampleAudioMp3Status = 200`, `contentYbcCount = 51`, `strokeFilesCount = 1.590`).
- **Lý do kẹt đồng bộ ở phiên này (không chờ đứng yên — ghi rõ để mở khoá):**
  - `npx wrangler whoami` trả **`You are not authenticated. Please run wrangler login`**; kiểm môi trường máy cục bộ không có `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` và không có `.env.local` (chứa 6 khóa `VITE_FIREBASE_*`).
  - Ngoài ra, theo `RUNBOOK-FAILOVER.md` (Sync #5–#8), để **`qa:mirror --strict-sha` đạt 100% khớp tuyệt đối cả `commitSha`, `bundleDigest` lẫn `indexSha256`** với live, cần nạp 2 GitHub Actions Secrets (`CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`) để bước `Deploy static mirror to Cloudflare Pages (YL-119)` tại `.github/workflows/deploy-pages.yml:119-130` đẩy **cùng một thư mục `./dist`** (đã tiêm đủ 6 secret `VITE_FIREBASE_*`) lên cả GitHub Pages và Cloudflare Pages.
  - **Cách đồng bộ tức thì khi có token:** chạy `npx wrangler login` (hoặc nạp `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID`), rồi `npm run build && npm run ops:verify-dist && npx wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true`.

### 0.2 Rà soát toàn bộ mã engine còn `CHƯA LÀM` theo `BANG-UU-TIEN.md` — **`0` MÃ ENGINE CÒN `CHƯA LÀM` KHẢ THI Ở V1**
- Đối chiếu trực tiếp `docs/audit/BANG-UU-TIEN.md`, `docs/audit/BANG-TRANG-THAI.md` và `docs/audit/GOI-CHOT-LUOT-12.md` trên cây `9a18f09e`:
  - **7 mã `LÀM` trong `BANG-UU-TIEN.md` Mục 2** (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`): **100% thuộc Khối C (Nội dung/Audio)** *(riêng `YL-150`/`YL-151`/`YL-152` đã được Tab C hoàn tất `3b52c115`/`0fb8a547`/`f79027c8`)*.
  - **3 mã Tab A còn dòng `CHƯA LÀM` trên `BANG-TRANG-THAI.md`** (`DT2-012`, `YL-144`, `YL-147`): đã khoá cờ cứng + test xanh và **đã được Gaia chốt `ĐÃ RÚT (HOÃN V2)` ở `Q9(A)`** (`D-08`/`D-14`) — tuyệt đối không mở lại ở V1.
  - **10 mã `RÚT` / `HOÃN V2` (`Q8`/`Q9(B)`):** `YL-097`, `YL-108`, `YL-129`, `YL-138`, `YL-019`, `YL-101`, `YL-103`, `YL-104`, `YL-031`, `YL-032` — không có việc code engine.
  - **Toàn bộ mã mở Lượt 12 thuộc Tab A** (`MỚI-12A`, `MỚI-12B-SVC`, `MỚI-12C` engine, `MỚI-12D` engine consumer, `D5`, `D6`, `D7`): đều đã hoàn tất, có test/probe thật và đang ở trạng thái **CHỜ NGHIỆM THU** (vừa chạy xác minh lại trên `9a18f09e`: `tsc = 0`, `qa:engine-probe` `26/26 PASS`, `qa:regression` `176/176 = 100%`).

### 0.3 Phương án B đăng nhập Google (CHỈ CHUẨN BỊ — CHƯA TRIỂN KHAI) — **CHỜ NGHIỆM THU / CHỜ GAIA DUYỆT TRIỂN KHAI** (`ef9e1bd0`)
- **Căn cứ:** `docs/audit/NGHIEN-CUU-DANG-NHAP.md` (Cách **`A2`** / Firebase Auth Docs *Option 3 — Reverse proxy `/__/auth/*` & `/__/firebase/init.json` sang cùng miền `yubao.online`*, chi phí **`$0`** trên Cloudflare DNS Free + Workers Free `100.000` req/ngày).
- **Mục tiêu:** Sẵn sàng phương án xử lý tận gốc (biến `yubao.online` thành first-party `authDomain` để vượt triệt để Third-Party Storage Partitioning trên Chrome 115+, Safari 16.1+, iOS PWA Standalone, Firefox 109+) **chỉ khi** bản vá redirect hiện tại (`2969ce50` + `f1afc44b`) không cứu được đăng nhập Google trên live và Gaia duyệt kích hoạt.
- **Tệp bản nháp đã dựng (commit cục bộ `ef9e1bd0`, CHƯA deploy):**
  1. `workers/firebase-auth-proxy.ts`: Cloudflare Worker reverse proxy trong suốt (không trả 302 tự điều hướng) cho đúng 2 đường dẫn whitelist `/__/auth/*` và `/__/firebase/init.json` sang `https://baobao-b23ad.firebaseapp.com`:
     - **Kill-switch fail-closed:** chỉ chuyển tiếp khi `PROXY_ENABLED === "true"`; ngược lại trả `HTTP 503` + `X-Yubao-Auth-Proxy: disabled` và gọi **`0`** request upstream.
     - **Chống open-proxy & SSRF:** chặn đường dẫn ngoài whitelist (`404`), chặn path traversal (`..`, `%2e`, `%2f`, `//`, `\`), chặn host lạ ngoài `ALLOWED_PROXY_HOSTS` (`403`), chặn method ngoài `GET/HEAD/POST/OPTIONS` (`405`), khoá cứng upstream khớp `^https://[a-z0-9-]+\.firebaseapp\.com$` (`500`).
     - **Bảo toàn ngữ nghĩa OAuth:** giữ nguyên query string & `Cookie`, đặt `redirect: 'manual'` để chuyển nguyên vẹn `302` sang `accounts.google.com`, tự viết lại `Location` nội bộ nếu upstream trỏ về `baobao-b23ad.firebaseapp.com/__/auth/*`, gỡ thuộc tính `Domain=` trên `Set-Cookie` để cookie gắn first-party lên `yubao.online`, tuyệt đối không đặt `X-Frame-Options: DENY` trên `/__/auth/iframe` (chuyển thành `SAMEORIGIN`), đặt `Cache-Control: private, no-store, max-age=0` cho `/__/auth/handler` & `/__/auth/action`, chịu lỗi upstream (`502` không lộ stack/secret).
  2. `workers/wrangler.firebase-auth-proxy.toml`: cấu hình Wrangler bản nháp đang **khoá tắt an toàn** (`PROXY_ENABLED = "false"`, `workers_dev = false`, 2 dòng `routes` đang comment, **`0` secret/key**).
  3. `src/services/firebaseAuthProxyWorker.test.ts` (**4/4 PASS** trong `14ms`): kiểm định đầy đủ kill-switch, whitelist/path traversal/host/method/SSRF, transparent proxy (`/__/auth/handler` `302` + `Set-Cookie` first-party + `/__/auth/iframe` `SAMEORIGIN` + `/__/firebase/init.json` `200`), chịu lỗi `502`, tương thích `normalizeFirebaseAuthDomain('yubao.online', 'baobao-b23ad') === 'yubao.online'` & `isCrossOriginAuthDomain('yubao.online', 'yubao.online') === false`, và kiểm tĩnh tệp `.toml` đang ở chế độ nháp tắt.
- **Quy trình BẬT Phương án B (CHỈ làm sau khi Gaia duyệt):**
  1. **Cloudflare DNS (`yubao.online`):** DNS hiện đã nằm trên Cloudflare (`brenna/ashton.ns.cloudflare.com`); bật **Proxy (mây cam)** cho bản ghi apex `@` (4 IP GitHub Pages `185.199.108–111.153`, kiểm SSL/TLS mode = **`Full (strict)`** để không tạo redirect loop).
  2. **Google Cloud Console (OAuth 2.0 Web Client của `baobao-b23ad`):** thêm `https://yubao.online/__/auth/handler` vào **Authorized redirect URIs** (giữ nguyên URI cũ `https://baobao-b23ad.firebaseapp.com/__/auth/handler` để rollback tức thì nếu cần).
  3. **Mở công tắc & deploy Worker:** trong `workers/wrangler.firebase-auth-proxy.toml`, đổi `PROXY_ENABLED = "true"`, bỏ comment khối `routes` (`yubao.online/__/auth/*` và `yubao.online/__/firebase/init.json`), rồi chạy:
     ```powershell
     npx wrangler deploy -c workers/wrangler.firebase-auth-proxy.toml
     ```
  4. **Kiểm chứng cạnh (edge probe) trước khi đổi app:**
     - `curl -I https://yubao.online/__/firebase/init.json` → phải trả **`HTTP 200`** và có header **`X-Yubao-Auth-Proxy: active`**.
     - `curl -I https://yubao.online/__/auth/iframe` → phải trả **`HTTP 200`**, không có `X-Frame-Options: DENY`.
     - `curl -I https://yubao.online/__/auth/handler` → không trả `404` của GitHub Pages, có header `X-Yubao-Auth-Proxy: active`.
  5. **Đổi `authDomain` trên GitHub Actions Secrets:** cập nhật Secret **`VITE_FIREBASE_AUTH_DOMAIN = yubao.online`** (giữ nguyên 5 secret Firebase còn lại; `index.html:14` đã có sẵn `frame-src 'self'` và `connect-src 'self'`) rồi chạy 1 lượt `Deploy Yubao Lang to GitHub Pages`.
  6. **Kiểm UAT thật:** thử đăng nhập Google trên Chrome Desktop, Safari iOS, Chrome Android và iOS PWA Standalone → kiểm `window.__YUBAO_AUTH_DIAG__.config()` báo `crossOriginAuthDomain: false`.
- **Quy trình TẮT / ROLLBACK KHẨN Phương án B (< 3 phút):**
  1. **Trả `authDomain` về cũ:** đặt lại GitHub Secret **`VITE_FIREBASE_AUTH_DOMAIN = baobao-b23ad.firebaseapp.com`** và chạy lại deploy (hoặc `Rollback Yubao Lang Production (YL-122)`).
  2. **Tắt Worker tức thì (chọn 1 trong 2):**
     - *Cách nhanh nhất (Dashboard):* **Cloudflare Dashboard → Workers & Pages → `yubao-firebase-auth-proxy` → Triggers → Routes** → xoá 2 route `yubao.online/__/auth/*` và `yubao.online/__/firebase/init.json`.
     - *Hoặc qua kill-switch:* đặt `PROXY_ENABLED = "false"` trong `workers/wrangler.firebase-auth-proxy.toml` rồi `npx wrangler deploy -c workers/wrangler.firebase-auth-proxy.toml`.
  3. **Trả DNS (nếu muốn về nguyên trạng cũ):** chuyển lại 4 bản ghi `A` apex `@` của `yubao.online` về **DNS only (mây xám)** theo `RUNBOOK-FAILOVER.md` Mục 4.
- **CHẨN ĐOÁN ĐĂNG NHẬP LIVE `a870568` (Chrome máy tính trên `https://yubao.online`) — `2969ce50`:**
  - **Bằng chứng cấu hình live thực đo (`https://yubao.online/`, `Server: GitHub.com`, bundle `/assets/index-VTUPym-l.js`):**
    - `VITE_FIREBASE_PROJECT_ID = "baobao-b23ad"`, **`VITE_FIREBASE_AUTH_DOMAIN = "baobao-b23ad.firebaseapp.com"`** (**khác origin** với `https://yubao.online`!).
    - GitHub Pages bỏ qua tệp `public/_headers` (không gửi HTTP header `Cross-Origin-Opener-Policy: same-origin-allow-popups`); CSP hiện tại nằm ở `<meta>` `index.html` (đã mở `apis.google.com`, `www.google.com`, `www.gstatic.com`, `www.recaptcha.net`, `recaptcha.google.com`, `baobao-b23ad.firebaseapp.com`, `identitytoolkit.googleapis.com`).
  - **Vì sao trước đây KHÔNG thấy `error.code` thật:** trong `a870568`, cả `signInWithGoogle()`, `sendPhoneSmsOtp()`, `verifyPhoneSmsOtp()` đều nuốt sạch `err.code` (không log `console.error`, không lưu bền qua reload, không trả `code` về UI).
  - **(a) Luồng Google — "Đi hết luồng, quay về trang chủ mà vẫn chưa đăng nhập":**
    1. **Gốc #1 (Cross-origin `authDomain` + Chrome 115+ Third-Party Storage Partitioning + `shouldUseGoogleRedirect()` nhận nhầm desktop):** `shouldUseGoogleRedirect()` trước đây trả `true` cho cả Chrome máy tính cài PWA (`isStandalonePwa`) hoặc laptop màn cảm ứng thu hẹp cửa sổ `<= 768px`, đẩy người dùng desktop sang `signInWithRedirect` qua `baobao-b23ad.firebaseapp.com/__/auth/handler`. Khi quay lại `yubao.online`, Chrome 115+ tách phân vùng storage iframe cross-origin nên `getRedirectResult(auth)` trả `null` KHÔNG LỖI -> người dùng quay về trang chủ ở trạng thái Khách!
    2. **Gốc #2 (`consumeGoogleRedirectResult()` & `initAuthService()`):** trước đây `consumeGoogleRedirectResult()` không kiểm `auth.authStateReady()` + `auth.currentUser` trước khi kết luận huỷ, và `initAuthService()` không chống đăng ký trùng `onAuthStateChanged` / không chặn `onAuthStateChanged(null)` ghi đè khi `signInWithPopup` đang chạy.
    3. **Đã vá phía `authService.ts` (`2969ce50`):** (i) `shouldUseGoogleRedirect()` chỉ dùng redirect trên thiết bị di động thật (`iOS`/`Android`/`Mobile`), **mọi trình duyệt máy tính (kể cả PWA desktop & laptop cảm ứng) giữ cứng `signInWithPopup`**; (ii) `consumeGoogleRedirectResult()` chờ `auth.authStateReady()` và đối chiếu `auth.currentUser` trước khi kết luận huỷ; nếu `getRedirectResult` vẫn trả `null` trên cross-origin `authDomain` thì ghi rõ mã chẩn đoán **`auth/redirect-storage-partitioned`** (hoặc `auth/redirect-empty-result`) thay vì im lặng; (iii) xuất `hasPendingGoogleRedirect()` và `returnHash` khớp trọn vẹn với `appBootstrap.ts` & `AuthModal.ts` của Tab B; (iv) chống clobber `onAuthStateChanged(null)` khi popup đang xử lý.
    4. **Ghi chú hạ tầng ngoài code (để redirect di động chạy bền trên `yubao.online`):** khi live vẫn chạy GitHub Pages với `authDomain = baobao-b23ad.firebaseapp.com`, luồng redirect trên Safari/Chrome di động vẫn chịu giới hạn storage partitioning của trình duyệt trừ khi reverse-proxy `/__/auth/*` sang cùng origin `yubao.online` (Cloudflare proxy) và đổi `VITE_FIREBASE_AUTH_DOMAIN=yubao.online`, hoặc kiểm tra `yubao.online` đã có trong Firebase Console → Authentication → Settings → Authorized domains.
  - **(b) Luồng SMS — "Kẹt `Đang gửi mã...` rồi thất bại":**
    1. **Gốc #1 (Phá huỷ verifier giữa chừng & không có timeout):** trong `sendPhoneSmsOtp()`, `'error-callback'` của `RecaptchaVerifier` gọi thẳng `resetPhoneRecaptcha(false)` (`clear()`) ngay trong lúc `signInWithPhoneNumber()` đang `await`, đồng thời cả `activeRecaptcha.render()` và `signInWithPhoneNumber()` đều không có timeout -> giao diện kẹt `"Đang gửi mã SMS…"` rất lâu rồi rớt lỗi mà nuốt mất `error.code`.
    2. **Đã vá phía `authService.ts` (`2969ce50`):** (i) không phá verifier giữa chừng trong `'error-callback'`/`'expired-callback'`, thay bằng reject sạch mã **`auth/captcha-check-failed`** rồi mới dọn 1 lần trong `catch`; (ii) thêm timeout giới hạn cho `render()` (`15s` -> **`auth/recaptcha-render-timeout`**) và `signInWithPhoneNumber()` (`25s` -> **`auth/phone-send-timeout`**); (iii) ghi nguyên văn `error.code` từ Firebase (bắt ngay các mã phía dự án Firebase như **`auth/billing-not-enabled`** [Firebase Spark chặn SMS thật từ 09/2024, cần gói Blaze], **`auth/unauthorized-domain`**, **`auth/operation-not-allowed`**, **`auth/captcha-check-failed`**, **`auth/invalid-app-credential`**).
  - **Cơ chế ghi nhận mã lỗi Firebase nguyên văn (`error.code`) bắt buộc cho cả 2 luồng (`2969ce50`):**
    - `extractRawFirebaseErrorCode(err)` lấy nguyên văn `err.code` (kể cả bóc `(auth/...)` trong `err.message`).
    - `recordAuthDiagnostic()` lưu bền `15` bản ghi gần nhất (0 PII — không lưu SĐT/email/token) vào `localStorage['yubao-auth-diagnostics-v1']` (sống qua reload sau redirect), in `console.error('[Yubao Auth][<flow>] code=<rawCode>', ...)`, trả `code` trực tiếp về `AuthModal.ts`, và mở đầu đọc `window.__YUBAO_AUTH_DIAG__.list()` / `.last()` / `.config()` ngay trong Chrome DevTools live!
    - **Lưu ý quan trọng:** trên live `a870568` cũ chưa có `2969ce50` nên chưa ghi được `error.code` từ máy user; ngay khi đẩy bản `2969ce50` lên live và user thử lại 1 lần, cả Console lẫn `window.__YUBAO_AUTH_DIAG__.last()` (và `AuthModal.ts` của Tab B) sẽ hiển thị chính xác `error.code` nguyên văn từ Firebase để chốt dứt điểm phía Firebase Console nếu có lỗi cấu hình (`auth/billing-not-enabled` / `auth/unauthorized-domain` / `auth/operation-not-allowed`).
- **Kiểm tích hợp trước push trên cây local mới nhất (`HEAD = 931c774c` — đã gồm commit local của cả 5 tab A/B/C/K/N, kể cả Tab C `3b52c115` `YL-150` + `931c774c`, Tab B `be199e8f` `MỚI-12B` + `79bee85d` `D4`, Tab A `f87a4645` + `52b1dbf1`, Tab N `4d7f2b30` + `0ed802f5`, Tab K `15979cec`):**
  - **Kết luận: XANH 100% — `0` lỗi thuộc Tab A, `0` xung đột/lỗi tích hợp từ 4 tab còn lại.**
  - `npx tsc --noEmit` = **`0` lỗi**
  - `npm run prereq:check` = **PASS** (`checksum=7732f399f118e479`, `zh=217/252/255`, `en=260`, `ja=259`)
  - `npm run qa:regression` = **PASS (`176/176` mã ĐÃ ĐÓNG = `100%`, `testFilesScanned = 129`, `missingCount = 0`)**
  - `npm run qa:engine-probe` = **PASS (`6/6` tệp · `26/26` ca trong `6,00s`)**
  - Trọn bộ Vitest toàn kho (`npx vitest run`, bao gồm `exerciseAnswerIntegrityAudit.test.ts` `5/5`, `wave1EngineGuards.test.ts` `7/7`, `dt2018AdaptiveIpaGuard.test.ts` `4/4`, `qa:display-toggles` `14/14`, toàn bộ test engine & UI của 5 tab) = **PASS (`129/129` tệp · `529/529` ca · `100%` trong `192,55s`)**.
- **Số liệu tổng kết 2 đợt kiểm soát trước khi đẩy (ghi đủ số):**
  - **Quét token IPA tiếng Anh (`MỚI-12A` — `22807059`, `105a3b93`, `f87a4645`):** trước khi vá phát hiện **`3` token `ɒ`** trong `adaptiveLessonGenerator.ts:77/81` (đã sửa **`3/3 -> 0`**); quét toàn bộ **`1.629` chuỗi phiên âm Anh** ngoài whitelist (`1.314` `content/en/stage-1..4/words.json` + `67` `englishCourse.ts` + `6` `adaptiveLessonGenerator.ts` + `184` `langPhoneticLookup.ts` + `58` `foundationCourse.ts`) → **`0 / 1.629`** token ngoài bảng IPA chuẩn GenAm (`1` ký hiệu `ɒ` giữ chủ đích trong whitelist sư phạm `englishIpaData.ts`).
  - **Kiểm cơ học ngân hàng đáp án 3 ngôn ngữ — Lớp 1 + Lớp 2 (`52b1dbf1`, `c6eb987e`):**
    - **Lớp 1 (đáp án thuộc `taught_set`, phương án/cặp/thẻ không trùng, nhiễu không trùng đáp án):** quét `23.821` câu → phát hiện **`52` vi phạm tầng sinh đề (`26` ZH + `7` EN + `19` JA)**, `0` tầng tĩnh → **đã vá dứt `52 / 52 -> 0`**.
    - **Lớp 2 (đáp án đúng khớp nghĩa/ngữ cảnh từ nguồn + chặn đồng âm thuần + khung điền từ khớp câu mẫu + thanh bề mặt):** mở rộng quét **`25.029` câu hỏi** (**`10.211` ZH** [`8.751` động + `1.460` tĩnh] · **`7.358` EN** [`7.291` động + `67` tĩnh] · **`7.460` JA** [`7.392` động + `68` tĩnh]), gieo thẳng toàn bộ **`47` nhóm đồng âm ZH** (`他/她/它`, `坐/做`, `在/再`...), **`2` nhóm đồng âm EN** (`sore/soar`, `endeavour/endeavor`), **`13` nhóm đồng âm JA** (`熱い/厚い`, `はし/橋`, `切る/着る`...) vào `isLegendary` / `buildVariedMistakeSession` / `buildPlacementTestSession` / `buildLangPlacementSession` + đối chiếu nghĩa & pinyin tầng tĩnh ZH → **`0` vi phạm cả 3 ngôn ngữ (`0` ZH · `0` EN · `0` JA)**, cổng `exerciseAnswerIntegrityAudit.test.ts` **6/6 PASS** (gồm ca gieo lỗi thử răng Lớp 1 & Lớp 2). *(Giữ tách riêng biến đếm tham chiếu `522` EN / `333` JA `pattern-cloze` thuộc `unit.grammar` để Gaia rà Vòng Kiểm Nội Dung.)*
- **Đối chiếu các run CI đỏ cùng Tab K (`TAB-K.md` Mục 1):**
  - **Kết luận: `0` lỗi thuộc Tab A.** Toàn bộ 3 run đỏ (`#48319211099` `25177d90`, `#48319842047` `173c7332`, `#48320518420` `eb7623c7`) đều XANH trọn Bước `#1–#16` và cùng gãy 1 điểm duy nhất tại Bước `#17` (`displayToggleWiringGate.test.ts:851` Test 7 `MỚI-12G` Tab B — đã vá ở `709b84e0`); điểm phụ Bước `#18` (`d2FeedbackAndPeekRespectToggle.test.ts:145`) đã được Tab K vá dứt ở `15979cec`.
  - **Số liệu xác nhận chạy lại trên `HEAD = 15979cec`:** `npx tsc --noEmit` = **`0` lỗi** · `npm run prereq:check` = **PASS** · `npm run qa:engine-probe` = **6/6 tệp · 25/25 PASS (`6,98s`)** · `npm run qa:display-toggles` = **3/3 tệp · 14/14 PASS (`12,77s`)** · `npm run qa:regression` = **176/176 PASS (`100%`)** · 11 bộ engine cốt lõi = **11/11 tệp · 55/55 PASS (`9,82s`)**.
- **Tình trạng hàng chờ Khối A trên `BANG-UU-TIEN.md` (`e91f4d08`):** **0 mã engine `CHƯA LÀM`** *(7 mã `LÀM` còn lại 100% thuộc Khối C: `YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`; 3 mã RÚT/HOÃN V2 `DT2-012`/`YL-144`/`YL-147` đã chốt; `MỚI-12A` đã hoàn tất chốt quét toàn kho EN `f87a4645`)*.
- **Lệnh kiểm THƯỜNG TRỰC 1 lệnh cho toàn bộ bộ Probe Runtime 3 ngôn ngữ & hồi quy của Tab A (chạy nguyên trạng trên mọi cây ở Lượt 12):**
  ```bash
  npm run qa:engine-probe
  ```
  *(Tương đương `npx vitest run src/services/threeLangCoreLoopProbe.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/dt2018AdaptiveIpaGuard.test.ts src/services/recheckD5ZhProgressCounters.test.ts src/services/recheckD6D7SessionIntegrity.test.ts src/services/recheckMoi12dTelemetryConsumer.test.ts` — đo thực tế **6/6 tệp · 26/26 PASS** trong `~6,00s`, đồng thời nằm trong `npm test` **129/129 tệp · 529/529 PASS** và `npm run qa:regression` **176/176 = 100%**.)*

---

## 1. Gói Bằng Chứng Nghiệm Thu Lượt 12 — 6 Mã Giữ Chờ Của Tab A

Mỗi mã giữ chờ đều có **điểm gọi production đã xác minh theo số dòng hiện hành**, **probe runtime độc lập** trong `src/services/wave12ProductionWiringProbe.test.ts` (**8/8 PASS**) chạy qua màn hình & móc vòng đời thật của app, và **số đo thực tế**.

### 1.1 `YL-105` — **CHỜ NGHIỆM THU** *(trọn vế engine; nội dung `usageNoteVi` chờ Khối C theo `YL-151`)*
- **Commits:** `f19ce9ea`, `ec639c0e`, `f636929a`
- **Điểm gọi production:**
  - Kiểu dữ liệu chính thức: `WordItem.hanViet?: string` tại `src/types/curriculum.ts:28`.
  - Bỏ cast lách `(w as any).hanViet`: đọc trực tiếp `hanViet: w.hanViet` tại `src/services/nearSynonymEngine.ts:275, 294`.
  - Điểm gọi drill thật: `buildNearSynonymContrastDrill()` được gọi từ `buildTargetedDiagnosticDrill()` tại `src/services/attemptLogService.ts:584, 730` khi người học bấm nút luyện điểm yếu trên `SessionDiagnosticSummary`.
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 1 PASS**): mount DOM thật `SessionDiagnosticSummary`, bấm `[data-diag-primary-drill]` → xác nhận `buildNearSynonymContrastDrill` được gọi 1 lần thật và trả câu ngữ cảnh `＿＿` 100% thuộc `taught_set`.
  - `yl105NearSynonymEngine.test.ts` (**4/4 PASS**).
- **Số đo:** `0` cast lách TS, `tsc --noEmit = 0` lỗi, `100%` ứng viên tương phản bị chặn ngoài `taught_set`.

### 1.2 `YL-146` — **CHỜ NGHIỆM THU**
- **Commits:** `787f0e49`, `920db2fb`, `b71f187a`, `f636929a`
- **Điểm gọi production:**
  - Tạo & cập nhật hồ sơ điểm yếu 4 trạng thái sau buổi học: `upsertWeaknessProfilesFromSession()` được gọi trong `buildSessionDiagnosticSummary()` tại `src/services/attemptLogService.ts:323`.
  - Gộp hai chiều & đồng bộ `backup_v3`: `mergeWeaknessProfileSnapshots()` tại `src/services/authService.ts:477, 849` và `mergeMonthlyAttemptRollups()` tại `src/services/authService.ts:850`.
  - Nạp cờ mục nội dung bị đánh dấu (`flaggedContentItemIds`): `hydrateFlaggedContentItemIds()` → `setFlaggedContentItemIds()` (`src/services/weaknessProfile.ts:61, 74, 93, 103`) được gọi lúc khởi động tại `src/services/authService.ts:1523` (`initAuthService`) và khi ghi lượt tại `src/services/attemptLogService.ts:134`.
  - Nén log hàng ngày: `maybeRunDailyAttemptLogCompaction()` tại `src/services/authService.ts:1524`.
  - Công tắc `anonymousContentTelemetryOptIn` đồng bộ fail-closed cho trẻ em qua `backup_v3`.
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 2 PASS**): đi trọn vòng `initAuthService()` → `appendAttemptEvent()` → `buildSessionDiagnosticSummary()` → `syncCloudProgress()` và xác minh `weaknessProfiles` + `monthlyAttemptRollups` nằm trong payload đẩy lên cloud.
  - `yl146BotGd2Engine.test.ts` (**6/6 PASS**) + `yl146TelemetryToggleUi.test.ts` (**2/2 PASS**).
- **Số đo (đính chính minh bạch):** Trần cứng `MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 * 1024` (`48 KB` UTF-8, `src/services/weaknessProfile.ts:48, 410, 415`); đo thật cho 60 hồ sơ là **`~18–42 KB`** (đã gỡ khai cũ `< 8 KB`).

### 1.3 `YL-155` — **CHỜ NGHIỆM THU**
- **Commits:** `2a1ca562`, `404f027a`, `f636929a`
- **Điểm gọi production:**
  - Nạp lại trọng số khi khởi động / đổi tài khoản: `applyOptimizedFsrsWeights(rec.customFsrsWeights)` trong `readOrInitSettingsUnlocked()` (`src/services/srsEngine.ts:347, 349`, gọi từ `ensureSettings()`) và `saveSettings()` (`src/services/srsEngine.ts:451, 453`).
  - Tự chạy tối ưu khi đủ ngưỡng: `maybeAutoRunFsrsOptimization()` → `runAndApplyFsrsOptimization()` được gọi ngay trong `reviewCard()` (`src/services/srsEngine.ts:1121, 1158, 1177, 1275`) khi đủ `>= 1.000` lượt sạch (loại lượt đoán bừa/đã xem đáp án/lỗi hệ thống).
  - Đồng bộ `customFsrsWeights` & `fsrsCalibrationReport` qua `backup_v3`.
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 3 PASS**): kiểm chứng cả cold-boot nạp `customFsrsWeights` qua `ensureSettings()` lẫn tự kích hoạt optimizer qua `reviewCard()` và xuất `getLiveFsrsTelemetrySummary()`.
  - `yl155FsrsOptimizer.test.ts` (**4/4 PASS**) + `wave3GradingAndFsrs.test.ts` (**12/12 PASS**).
- **Số đo (đính chính minh bạch):** **`12/19` trọng số chủ động** (`ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES` tại `src/services/fsrsOptimizer.ts:11, 43, 320`; 7 trọng số đầu-thẻ neo ở mặc định FSRS-5 — đã đính chính đồng bộ ở docstring, code và test, không khai 19).

### 1.4 `YL-156` — **CHỜ NGHIỆM THU**
- **Commits:** `6e301e58`, `219b846a`, `f636929a`
- **Điểm gọi production:**
  - Đăng ký hook lúc khởi động app: `installCloudSyncQueueHooks()` tại `src/main.ts:54`.
  - Móc bus `onProgressMutated` (`storageGuard.ts`) phát từ 5 đường ghi thật (`recordStudyActivity`, `reviewCard`, `saveSettings`, `markDuoNodeCompleted`, `markLangStepDone`) → gọi `scheduleAutoCloudSync()` → `markCloudSyncDirty()` tại `src/services/cloudSyncQueue.ts:117, 152, 154`.
  - Cổng kiểm riêng tư `D-02` trước khi ghi cloud: `auditCloudBackupPrivacy()` được cắm cứng ngay trước `writeCloudDoc` trong `syncCloudProgress()` tại `src/services/authService.ts:1194`.
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 4 PASS**): gọi `installCloudSyncQueueHooks()` thật → ghi tiến độ qua `recordStudyActivity()` → khẳng định hàng đợi chuyển `dirty = true`, kích hoạt sync tự động, và đi qua `auditCloudBackupPrivacy()` trước khi ghi cloud.
  - `yl156CloudBackupAndQueue.test.ts` (**4/4 PASS**) + `yl156SyncIndicatorUi.test.ts` (**4/4 PASS**).
- **Số đo:** `5/5` đường ghi tiến độ chính nối bus `onProgressMutated`; `0` đường ghi `writeCloudDoc` lách cổng `auditCloudBackupPrivacy()`.

### 1.5 `YL-016` — **CHỜ NGHIỆM THU** *(trọn vế engine; sửa nội dung 18/32 bài đọc S2 thuộc C — đã làm ở `ea1f929f`)*
- **Commits:** `cc45c57c`, `f636929a`
- **Điểm gọi production:**
  - `hydrateReadingWithRealKnownPercent()` được nối trực tiếp bên trong `loadStageReadings()` tại `src/services/contentLoader.ts:282`.
  - `loadStageReadings()` được màn hình đọc truyện thật gọi tại `src/screens/StoriesScreen.ts:58-61, 176` (và `loadStageBundle()`).
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 5 PASS**): gọi `renderStoriesScreen(root)` thật → xác nhận `hydrateReadingWithRealKnownPercent()` chạy trên `>= 28` bài đọc thật (gồm cả `r-t5`) và hiển thị `%` phủ từ thực tế trên DOM.
  - `yl016ReadingCoverage.test.ts` (**4/4 PASS**).
- **Số đo:** Độ lệch `drift = 0` giữa `knownPercent` tĩnh khai báo sau hydrate và tính lại trực tiếp trên `taught_set` hiện hành.

### 1.6 `DT2-021` — **CHỜ NGHIỆM THU**
- **Commits:** `87f3609e`, `f636929a`
- **Điểm gọi production:**
  - `loadTopicScopedStageBundle(stageId, topicId, { track })` thay thế cặp tải nguyên khối `loadStageWords`/`loadStageLessons` tại `src/screens/DuoLessonScreen.ts:265` + đăng ký từ vào `wordIndex` qua `registerLoadedWordsInIndex()`.
- **Probe / Test chứng minh chạy thật:**
  - `wave12ProductionWiringProbe.test.ts` (**Probe 6 PASS**): gọi `renderDuoLessonScreen(root, topic 1)` thật với spy `fetch` → khẳng định tải đúng chunk lười `zhStage1Topic1Chunk`, **0** lệnh fetch tới `stage-1/words.json` hoặc `stage-1/lessons.json`.
  - `dt2021StageChunkLoader.test.ts` (**2/2 PASS**).
- **Số đo thực tế (trên đĩa & `vite build`):**
  - Gói nguyên khối Stage 1: **`514.445 bytes`** (`~502,4 KB`).
  - Chunk Topic 1 (`dist/assets/zhStage1Topic1Chunk-*.js`): **`54.492 bytes`** trên đĩa (`54,61 kB` build / **`13,52 kB` gzip**).
  - **Mức giảm tải bài 1:** **`89,4%`**, `0` fetch tệp stage nguyên khối.

---

## 2. Đầu Mối Mở Mã Lượt 12 & Các Mã Bổ Sung Của Tab A

| Mã | Trạng thái | Commit | Chi tiết & Bằng chứng |
|---|---|---|---|
| **Chẩn đoán & vá lỗi đăng nhập Google / SMS live `a870568` (`authService.ts`)** | **CHỜ NGHIỆM THU** *(sẵn sàng kiểm live lấy mã lỗi Firebase thật sau khi đẩy)* | `2969ce50` | **(1) Ghi nguyên văn `error.code` (0 nuốt lỗi, 0 PII):** bổ sung `extractRawFirebaseErrorCode()`, `recordAuthDiagnostic()` lưu `yubao-auth-diagnostics-v1` (sống qua reload redirect), `console.error`, `window.__YUBAO_AUTH_DIAG__`, và trả trường `code` cho mọi luồng Google/SMS/Email. **(2) Luồng Google:** giữ cứng `signInWithPopup` cho mọi trình duyệt máy tính (kể cả PWA desktop & laptop cảm ứng <=768px để tránh Chrome 115+ third-party storage partitioning giữa `yubao.online` và `baobao-b23ad.firebaseapp.com`), chờ `auth.authStateReady()` + đối chiếu `auth.currentUser` trong `consumeGoogleRedirectResult()`, chống `onAuthStateChanged(null)` ghi đè khi popup đang chạy, xuất `hasPendingGoogleRedirect()` & `returnHash` khớp `appBootstrap.ts`/`AuthModal.ts` Tab B. **(3) Luồng SMS:** ngừng phá verifier giữa chừng trong `'error-callback'`, bổ sung timeout `15s` render (`auth/recaptcha-render-timeout`) & `25s` gửi mã (`auth/phone-send-timeout`) để hết kẹt `"Đang gửi mã…"`. Test `src/services/authLiveDiagnostics.test.ts` (**4/4 PASS**) + `googleAuthMobileRedirect.test.ts` (**3/3 PASS**) + `moi12bFriendlyUiCopy.test.ts` (**5/5 PASS**) + `blockKReleaseGates.test.ts` (**6/6 PASS**) + `qa:engine-probe` (**26/26 PASS**). |
| **`MỚI-12A`** *(mở rộng `DT2-018` — 3 token `ɒ` + quét toàn kho phiên âm EN)* | **CHỜ NGHIỆM THU** *(mã mở ở Lượt 12; đã vá xong 3 token & mở rộng cổng quét toàn bảng IPA chuẩn GenAm)* | `22807059`, `105a3b93`, `f87a4645` | Đã thay dứt 3 token IPA Anh-Anh `ɒ` tại `src/services/adaptiveLessonGenerator.ts:77, 81` (+ chuẩn hoá dòng `82`) sang chuẩn General American (`ˈkɔːfi, pliːz`, `ɑːn`, `ˈprɑːdʒɛkt`, `pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər`). **Quét toàn bộ dữ liệu phiên âm Anh tìm token ngoài bảng IPA chuẩn GenAm (`1.629` chuỗi ngoài whitelist):** `content/en/stage-1..4/words.json` (`1.314` chuỗi -> **`0`**), `src/data/lang/englishCourse.ts` (`67` -> **`0`**), `src/services/adaptiveLessonGenerator.ts` (`6` -> **`0`**), `src/utils/langPhoneticLookup.ts` (`184` -> **`0`**), `src/data/foundationCourse.ts` (`58` -> **`0`**); riêng bảng đối chiếu sư phạm `src/data/lang/englishIpaData.ts` giữ đúng **`1`** ký hiệu `ɒ` có chủ đích (whitelist `DT2-018`). Cổng giữ lỗi `src/services/dt2018AdaptiveIpaGuard.test.ts` (**4/4 PASS**, gồm thử răng gieo lỗi cả họ `ɒ/ɐ/ɵ/ʉ` + quét trực tiếp `1.571+` chuỗi IPA Anh trên kho). |
| **Kiểm cơ học ngân hàng đáp án 3 ngôn ngữ — Lớp 1 & Lớp 2 (chuẩn bị Vòng Kiểm Nội Dung)** | **CHỜ NGHIỆM THU** | `52b1dbf1`, `c6eb987e` | Dựng bộ kiểm cơ học 2 lớp `src/services/exerciseAnswerIntegrityAudit.ts` + cổng hồi quy `src/services/exerciseAnswerIntegrityAudit.test.ts` (**6/6 PASS**, gồm thử răng gieo lỗi cả Lớp 1 lẫn Lớp 2) quét **`25.029` câu hỏi** (**`10.211` ZH** · **`7.358` EN** · **`7.460` JA**; phủ toàn bộ micro-lesson 28 topic ZH + 16 unit EN + 16 unit JA × 3 seed + `isLegendary` + `placement` + `mistake` + `47` nhóm đồng âm ZH / `2` EN / `13` JA + `1.595` câu tĩnh). **Lớp 1 (`52b1dbf1`):** vá dứt `52/52` lỗi sinh đề (**`26 -> 0` ZH** `duo-pat-*` ngoài `taught_set`, **`7 -> 0` EN** & **`19 -> 0` JA** `distractor_tile_duplicates_answer` gồm 3 thẻ gạch nối `–` ở `splitViTiles`, `0` tầng tĩnh, `0` trùng option/pair). **Lớp 2 (`c6eb987e`):** kiểm đáp án/nhãn/giải thích/cặp ghép khớp đúng `sourceWord` gốc, khung `cloze`/`pattern` thế vào khớp câu mẫu, thanh bề mặt `tone-pair`/`tone-identify` đúng biến điệu, và `0` va chạm đồng âm thuần ở câu nghe (`listen-hanzi`/`listen-target`) → **`0` vi phạm trên cả 3 ngôn ngữ (`0` ZH · `0` EN · `0` JA)**. *(Ghi chú minh bạch cho Gaia: vẫn tách riêng biến đếm tham chiếu `522` EN / `333` JA `pattern-cloze` thuộc `unit.grammar` không đứng lẻ trong `words.json`.)* Xác minh sau vá: `tsc = 0`, `prereq:check = PASS`, `qa:regression = 176/176`, `qa:engine-probe = 26/26 PASS`, `qa:display-toggles = 14/14 PASS`, `wave1EngineGuards = 7/7 PASS`. |
| **`YL-154(b)+(d)`** *(vế engine)* | **CHỜ NGHIỆM THU** | `404f027a`, `163157d9`, `b1f67a5a`, `321f3f54` | Đồng bộ `unitCompletedAt` & `retentionCheckDone` qua `backup_v3`; đính chính rõ docstring bộ `CURATED_*` (`enFinalConsonantDrill.ts`, `jaDurationDrill.ts`) là bảng tham khảo sư phạm còn drill runtime lọc cứng MP3 thật; nối `deduplicateEnWordsByConcept()` vào `buildEnFinalConsonantDrill()`. **Probe 7 PASS** + `yl154RetentionAndDrillsEngine.test.ts` **3/3 PASS** + `yl154RetentionWaveformDrillsUi.test.ts` **3/3 PASS**. |
| **`YL-143`** *(vế engine)* | **CHỜ NGHIỆM THU** *(phần UI nối `f0-contours-s*.json` đã xong `6d739b97`; chờ UAT iPhone thật)* | `e9603549`, `f636929a` | `toneF0Core.ts` trích YIN 16 kHz semitone chuẩn hoá + 5 cổng chặn tín hiệu bẩn, 0 ASR. **Probe 8 PASS:** PCM thanh 4 rơi `280→160 Hz` trả `status: 'ok'` với độ rơi `> 3 st` + kiểm tồn tại `public/audio/zh/f0-contours-s1.json`. (`yl143ToneF0Core.test.ts` **3/3 PASS**.) |
| **Probe 3 ngôn ngữ & Vá lệch FSRS/Mistake (`YL-050` / `DT2-064`)** | **CHỜ NGHIỆM THU** | `5ff0dfcc`, `903fa02f` | Probe runtime trọn vòng **Sinh bài → Chấm bài → Ôn FSRS** trên dữ liệu thật của **CẢ 3 NGÔN NGỮ ZH / EN / JA** (`src/services/threeLangCoreLoopProbe.test.ts`, **4/4 PASS** trong `684ms`) đã bắt & vá dứt 3 lỗi lệch chỉ chạy đúng 1 ngôn ngữ: **(1)** `yubaoBrain.ts:900-909` (`pickCardsAtRiskOfForgetting`) trước đây để lọt thẻ mang tag `lang:en`/`lang:ja` vào ZH và bỏ sót tag `lang:en`/`lang:ja` khi lọc EN/JA → đã đồng bộ đối xứng với `cardMatchesLanguage`; **(2)** `srsEngine.ts` (`resolveMistakeInFsrs` + `reviewCard`) trước đây chỉ gọi `syncMistakeViewWithFsrs` cho ZH, bỏ rơi EN/JA khiến lỗi đã giải qua FSRS/ReviewScreen vẫn mắc kẹt trong `langProgressStore` → đã nối `syncCardMistakeStoreWithFsrs` gọi `resolveLangMistake('en'|'ja', itemId)` + tự gỡ tag `'mistake'` khi thẻ chuyển `State.Review` (`due > now`); **(3)** `recordMistakeInFsrs` tự bổ sung tag `en-mistake`/`ja-mistake` khi thẻ lỗi EN/JA chưa có tiền tố `en-`/`ja-` để `ReviewScreen` phân loại 100% đúng ngôn ngữ. |
| **Hỗ trợ Tab B `UAT-BUG-004` (`listen-tap` mang phiên âm 3 ngôn ngữ)** | **CHỜ NGHIỆM THU** *(bàn giao engine sẵn sàng cho Tab B)* | `903fa02f` | Bổ sung trường tùy chọn **`bankTilePhonetics?: Record<string, string>`** cùng 2 helper xuất công khai **`buildZhBankTilePhonetics()`** (`src/services/duoSessionGenerator.ts`) và **`buildLangBankTilePhonetics()`** (`src/services/langCourseEngine.ts`) cho toàn bộ câu `listen-tap` & xếp thẻ (`word-bank` / `translate-to-target`) của cả 3 ngôn ngữ ZH/EN/JA: ZH cắt đúng âm tiết theo ngữ cảnh câu (đa âm `谁 → shéi`, `银行 → yín háng`), EN dùng đúng IPA chuẩn Anh-Mỹ (`0` ký tự `ɒ`), JA trả `reading · phonetic` cho thẻ Kanji và `phonetic` cho thẻ Kana. Tab B có thể ưu tiên đọc `q.bankTilePhonetics?.[tile]` trước fallback UI mà không làm vỡ bất kỳ test hiện có nào. |
| **D5 (`RECHECK-LIVE-2026-12-09`) — Bộ đếm tiến độ Tiếng Trung kẹt 0** | **CHỜ NGHIỆM THU** | `614f3a95` | **Gốc bệnh thật:** `yubao-duo-nodes-done-v1` & `yubao-duo-units-done-v1` (khớp prefix `'yubao-duo-'` trong `localDataCrypto.ts`) bị niêm phong bằng muối `'dev-fallback'` trước khi `recordStudyActivity()` tạo `yubao-device-id-v1` -> sang lần tải trang tiếp theo MAC lệch, trả `null` khiến mọi bộ đếm ZH kẹt 0 (trong khi XP/Ngọc ở IDB và EN/JA ở `yubao-lang-*` vẫn chạy); đồng thời `yubaoScore.ts` làm tròn `1/302 * 60 = 0%` và loại `zh:f0:1..4`, còn `DuoLessonScreen.ts` chưa truyền `completedLessonId`. **Đã vá trọn 3 tầng:** (1) `localDataCrypto.ts` chủ động khởi tạo & lưu `yubao-device-id-v1` trước khi niêm phong + tự khôi phục & niêm phong lại dữ liệu cũ bị kẹt muối `'dev-fallback'`; (2) `yubaoScore.ts` chấp nhận `zh:f0:1..4`/`f0:1..4`/`l1..l18` và bảo đảm `coveragePct >= 1%` khi đã hoàn thành `>= 1` bài thật; (3) `DuoLessonScreen.ts` truyền `completedLessonId` vào `recordStudyActivity()`. Test `src/services/recheckD5ZhProgressCounters.test.ts` (**3/3 PASS**) + `wave2Cluster3Remaining.test.ts` (**10/10 PASS**). |
| **D6 + D7 (`RECHECK-LIVE-2026-12-09`) — Lego lộ đáp án, nhảy tổng câu & số liệu mâu thuẫn** | **CHỜ NGHIỆM THU** | `173c7332` | **(a) D6 Lego:** gỡ sạch 6 chuỗi lộ đáp án `(ghép từ ...)` khỏi đề `vi` trong `duoSessionGenerator.ts:1261-1308` (giữ giải thích trong `tipVi` sau khi trả lời). **(b) D6 Tổng câu cố định:** dựng `formatSessionProgressLabel()` (`promptFirstFeedback.ts`) cố định `plannedTotal` ban đầu (6 câu giữ nguyên `1/6..6/6`, lượt ôn lại hiện `Ôn lại k/m`), nối cứng vào `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `FoundationLessonScreen.ts`. **(c) D7 Số liệu nhất quán:** dựng `computeUnifiedSessionMetrics()` (`firstTryAccuracyPct <= accuracyPct` luôn đúng, loại lỗi `skippedCount` kéo `12/12` xuống `86%`) + thêm `hintAssisted?: boolean` vào `AttemptLogRecord`/`buildSessionDiagnosticSummary()`. Test `src/services/recheckD6D7SessionIntegrity.test.ts` (**3/3 PASS**) + `wave3GradingAndFsrs.test.ts` (**12/12 PASS**). |
| **`MỚI-12D` (`RECHECK-LIVE-2026-12-09`) — Công tắc thống kê ẩn danh (vế Engine Consumer Tab A)** | **CHỜ NGHIỆM THU** *(vế engine xong trọn vẹn; bàn giao mặt UI `ProfileScreen.ts` cho Tab B)* | `b54b9f99`, `9b741abd` | Dựng & chốt đúng nghĩa **OPT-IN** phía engine: `collectAnonymousTelemetryOutboxFromEvents()` + `syncAnonymousTelemetryOutboxForSession()` (`weaknessProfile.ts`) nối vào `buildSessionDiagnosticSummary()` (`attemptLogService.ts`) và `clearAnonymousTelemetryOutbox()` cắm cứng ngay trong `saveSettings()` (`srsEngine.ts:448-450`). **Khẳng định 4 bất biến bằng test (`recheckMoi12dTelemetryConsumer.test.ts` 4/4 PASS):** (1) mặc định TẮT (`undefined`/`false`) -> `0` bucket trên cả ZH/EN/JA, không ghi khoá outbox; (2) chỉ thu khi người lớn chủ động BẬT -> gom bucket sạch ZH/EN/JA (`0` PII, `0` gọi mạng `D-14`); (3) TẮT hoặc đổi sang trẻ em trong `saveSettings()` -> **xoá sạch outbox NGAY LẬP TỨC** (trước cả phiên kế) và mọi phiên sau thu `0` bucket; (4) `0` tệp trong `src/services/` tham chiếu khoá mồ côi `'yubao-anonymous-telemetry-optin-v1'`. **Bàn giao Tab B (`ProfileScreen.ts`):** xoá khoá mồ côi, chọn theo quyết định Gaia (PA1 nối `saveSettings({ anonymousContentTelemetryOptIn })` hoặc PA2 ẩn nút ở V1). |
| **Dụng cụ Vòng Kiểm Nội Dung hậu Lượt 12 — Xuất Ngân Hàng Bài Tập 3 Ngôn Ngữ (`DAC-TA-KIEM-NOI-DUNG.md` Mảng (a))** | **CHỜ NGHIỆM THU** *(trung lập 100%, không tự phán quyết đúng/sai)* | `4065954c` | Dựng engine `src/services/exerciseBankExporter.ts` + CLI `scripts/export-exercise-bank.mjs` + lệnh **`npm run audit:export-exercises`** (hỗ trợ `--out-dir`, `--lang zh\|en\|ja\|all`, `--layer static\|dynamic\|all`, `--seed`, `--format json\|md\|both`). Chạy thực tế xuất **`3.090` mục** trên cả 3 ngôn ngữ (**`2.380` ZH · `355` EN · `355` JA**; **`1.912` static** gồm bài tập tĩnh/pattern/roleplay/stage-test/đọc hiểu/Chặng 0 + **`1.178` dynamic** theo seed cố định `20261209`, phủ `32` dạng bài), mỗi mục ghi đủ **Đề + Đáp án chuẩn + Nguồn từ/câu sinh**, `0` trường tự chấm đúng/sai. Test `src/services/exerciseBankExporter.test.ts` (**2/2 PASS**, `tsc = 0`). |

---

## 3. Kết Quả Quét 0-Caller Toàn Cục (`src/services/*.ts` + `src/config/*.ts` — 76 tệp · 673 hàm export)

Quét tự động toàn bộ `673` hàm `export function` trong 76 tệp engine (`src/services/` + `src/config/`) đối chiếu với mọi tệp production ngoài test:
- **3 hàm thực sự thiếu nối production được phát hiện và ĐÃ NỐI NGAY:**
  1. `weaknessProfile.ts: upsertWeaknessProfilesFromSession` (`YL-146`) → đã nối vào `attemptLogService.ts:323` (`b71f187a`) + Probe 2 PASS.
  2. `cloudSyncQueue.ts: auditCloudBackupPrivacy` (`YL-156`) → đã chuyển lõi sạch sang `securityGuard.ts` (re-export từ `cloudSyncQueue.ts`) & cắm cứng trước `writeCloudDoc` trong `authService.ts:1194` (`219b846a`) + Probe 4 PASS.
  3. `enConceptCrossRef.ts: deduplicateEnWordsByConcept` (`DT2-042`) → đã nối vào `enFinalConsonantDrill.ts:buildEnFinalConsonantDrill()` (`b1f67a5a`) + Probe 7 PASS.
- **80 hàm còn lại có 0 lời gọi nội bộ `src/` (đều có lý do giữ lại rõ ràng — không còn mã nào "xong mà không chạy"):**
  1. **Cổng QA / Script CLI / Build offline (`scripts/qa-*.mjs`, `scripts/verify-*.mjs`, `scripts/build-*.mjs` — nằm ngoài `src/`):**
     - `cjkFontPolicy.ts` (`extractCjkCodepointsFromText`, `analyzeCorpusGlyphCoverage`, `formatUnicodeRangesForSubset`, `resolveCjkFontCssVar`, `buildTargetLangAttribute`) — dùng bởi pipeline font `YL-111` & test.
     - `contentVault.ts` (`sealContentJsonToBytes`, `getAtomicReleaseLock`, `clearContentVaultDiagnostics`, `fetchSealedContentJson`) — dùng bởi `scripts/seal-content.mjs` & cổng `DT2-050`.
     - `prereqGraph.ts` (`buildZhTrackPrereqNodes`, `buildLangPrereqNodes`, `computePrereqChecksum`, `validatePrereqDag`) — dùng bởi `scripts/build-prereq-map.mjs` & `prereq:check`.
     - `ageContentGate.ts` (`validateContentBatchForIngestion`, `isTrackAllowedByAgeGate`) — dùng bởi `scripts/qa-content.mjs` & `ai-content-factory`.
     - `readingCoverage.ts` (`auditReadingsKnownPercent`), `enConceptCrossRef.ts` (`lookupEnConceptCrossRef`, `auditEnCrossRepoConceptLinks`), `releaseMonitor.ts` (`verifyAtomicReleaseAlignment`).
     - `weaknessProfile.ts` (`buildAnonymousTelemetryBatch`, `detectContentAnomalies`, `getFlaggedContentItemIds`) — bàn giao Block K cho script định kỳ `generate-content-anomaly-report.mjs` (`D-06`) & chẩn đoán.
  2. **Cổng khoá cứng V2 / Ngân sách 0 đồng (`D-08` / `D-14` / `YL-140` — chủ đích khoá tắt ở V1):**
     - `config/featureFlags.ts` (`evaluateD08CalibrationGate` — khoá `YL-144` chờ tập chuẩn `D-08` ≥300 bản thu).
     - `aiGuardrail.ts` (`wrapLearnerUtterance`, `buildStrictTutorSystemInstruction`), `aiTutorService.ts` (`getGeminiEngineSummary`, `generateAiRoleplayTurn`), `geminiKeyPool.ts` (`isAllowedWorkerProxyUrl`, `getGeminiProxyUrl`, `hasConfiguredGeminiAccess`, `callGeminiViaWorkerProxy`), `firebaseConfig.ts` (`isTurnstileConfigured`), `adaptiveLessonGenerator.ts` (`generateAdaptiveLesson`).
  3. **API chẩn đoán / tiện ích công khai sẵn sàng cho UI Tab B hoặc tương thích test ngược:**
     - `srsEngine.ts`: `getLiveFsrsTelemetrySummary` *(bàn giao Tab B hiển thị ở `#/profile`/`#/status`)*, `getActiveFsrsWeightsForDiagnostics`, `computeWeeklyRhythm`, `getCanonicalScheduleForItem`, `getItemRetentionStatus`, `isCardFiveLayerMastered`; `buyHeartRefillWithGems` *(giữ tương thích test kinh tế `DT2-071` theo ghi chú Lượt 11 của Gaia)*.
     - `authService.ts` (`onAuthState`), `storageGuard.ts` (`onStorageDiagnostics`, `clearRamStorageKeys`, `getActiveAccountUid`), `trustedClock.ts` (`getTrustedClockStatus`), `db.ts` (`getDbBackendMode`, `readRawIdbRecord`), `stageChunkLoader.ts` (`getTopicChunkCacheSize`), `cacheBudgetManager.ts` (`putAssetInBudgetedCache`, `touchAssetInBudgetedCache`, `enforceAllCacheBudgets` — bản thân `onUserSignedInStoragePersist` & `runProductionQuotaGuard` đang chạy thật), `cdnResilience.ts` (`onCdnStatusChange`, `probeCdnReachability`).
     - `contentLoader.ts` (`loadStageBundle`, `collectStageAssetUrls`, `resolveStageForLessonId`, `resolveStageForReadingId`), `attemptLogService.ts` (`clearAttemptLogsForScope`), `errorClassifier.ts` (`isConfirmedWeakness`), `toneBreakdown.ts` (`buildToneMinimalPairQuestion`), `learningPenaltyPolicy.ts` (`shouldBlockLessonOnZeroHearts`), `localDataCrypto.ts` (`migrateAllLegacySensitiveStorage`), `privacyConsent.ts` (`hasRecordedPrivacyConsent`), `parentProfileStore.ts` (`syncActiveProfileSnapshot`), `mistakeBank.ts` (`isConfirmedZhDiagnosticMistake`, `markPathChestClaimed`, `canClaimDailyFreeBoost`), `langProgressStore.ts` (`getConfirmedLangMistakes`), `foundationProgress.ts` (`isFoundationLessonDone`), `duoSessionGenerator.ts` (`getTone3SampleTier`), `earlyLearnerAdapter.ts` (`getLastSpokenViPrompt`, `getViPromptSpeakCount`), `langSpeech.ts` (`setLangAudioManifestForTest`), `recorder.ts` (`isSilentPcmBuffer`), `speechScore.ts` (`charPinyins`, `segmentPinyin`, `registerVoiceCloudPolicyGuard`, `isSpeechRecognitionSupported`), `yubaoBrain.ts` (`recalibrateItemBetasFromCleanLog`, `pickOptimalQuestionKind`).

---

## 4. Hàng Chờ `BANG-UU-TIEN.md` & Hạng Mục Tạm Dừng Ngoài Phạm Vi Tab A

- **`UAT-BUG-003` vế 2 (đăng nhập Google redirect trên mobile/PWA trong `authService.ts`):** Đã được Tab B hoàn tất tại `42a845c7` và gia cố thêm tại `55452cd1` (`shouldUseGoogleRedirect`, `consumeGoogleRedirectResult`, `PENDING_GOOGLE_REDIRECT_KEY`) — Tab A đã kiểm chứng không chạm trùng.
- **`MỚI-12B`** *(nửa engine: `authService.ts` + `securityGuard.ts` — viết lại ~39 chuỗi thông báo thân thiện ngoài `DT2-009`)*: **TẠM DỪNG** chờ Gaia mở mã ở Lượt 12 và thống nhất với Tab K, vì 3 assertion trong `blockKReleaseGates.test.ts:416,422` & `webAppSecAttacks.test.ts:151` đang khớp nguyên văn chuỗi cũ của `securityGuard.ts` (xem `HO-SO-MO-MA-LUOT-12.md` Mục 2.2).
- **7 mã `CHƯA LÀM` còn lại trên `BANG-UU-TIEN.md`** (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`): **100% thuộc Khối C (nội dung/audio)** — hàng chờ engine/dữ kiện của Tab A hiện là **0 mã**.
