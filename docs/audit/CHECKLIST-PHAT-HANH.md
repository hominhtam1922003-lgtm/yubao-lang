# Checklist Phát Hành & An Ninh Sản Xuất — Yubao Lang (`yubao.online`)

> **Phạm vi:** Tài liệu đối chiếu trước/sau mọi đợt phát hành production (gồm `YL-120`, `YL-121`, `YL-134`, `YL-136`, `YL-118`, `YL-119`, `YL-122`, `DT2-047`, `DT2-053`).
> **Cập nhật gần nhất:** 2026-12-09 18:20 (+07:00)

---

## 1. Tên miền & Chứng chỉ HTTPS (`YL-120` / `YL-121`)

| Hạng mục | Trạng thái | Bằng chứng đo thực tế | Hành động vận hành |
|---|---|---|---|
| Tên miền `yubao.online` | **PASS** | Hết hạn `2027-11-30T11:58:15.538Z` (**còn `356,04` ngày**, ngưỡng cảnh báo `< 60` ngày) | Giám sát tự động mỗi 6 giờ qua `.github/workflows/monitor-live.yml` (`npm run qa:domain-tls`) |
| Khóa chuyển tên miền | **PASS** | RDAP `status = ["client transfer prohibited"]` | Giữ bật khóa chuyển tên miền |
| Nhà đăng ký (Registrar) | **XÁC MINH** | **iNET SOFTWARE COMPANY LIMITED** (`registrar@inet.vn`, `+84.902129989`) | DNS quản trị trên Cloudflare (`brenna/ashton.ns.cloudflare.com`), nhưng thanh toán gia hạn nằm ở **iNET** |
| **Auto-renew tên miền** | **CẦN USER XÁC NHẬN THỦ CÔNG** | RDAP công khai và Cloudflare API không đọc được công tắc gia hạn tự động của iNET | User đăng nhập `inet.vn` → xác nhận bật Auto-Renew hoặc nạp sẵn hạn mức gia hạn trước `01/10/2027` |
| Chứng chỉ HTTPS TLS | **PASS** | `subjectCN = yubao.online`, `issuerCN = YR1` (Let's Encrypt GitHub Pages), `authorized = true`, hết hạn `2027-02-28T12:59:29.000Z` (**còn `81,08` ngày**) | Tự gia hạn bởi GitHub Pages; `monitor-live.yml` báo đỏ nếu còn `< 60` ngày |

---

## 2. Rà soát Bí mật (Secrets) & Biến môi trường (`YL-134`)

- [x] **Mã nguồn repo sạch bí mật:** `npm run qa:secrets` → **PASS (`0` khóa API / PEM / PAT hardcode trên `222` file)**.
- [x] **Zero-Key Build Guard trong `vite.config.ts`:** chặn cứng `generativelanguage.googleapis.com`, `LOCAL_GEMINI_KEYS`, `VITE_GEMINI_API_KEY`, và mọi `AIza...` ngoài `VITE_FIREBASE_API_KEY` build-time.
- [x] **`.gitignore` khóa tệp bí mật cục bộ:** đã chặn `.env`, `.env.local` (xác minh ở `.gitignore:6-7`).
- [x] **Worker proxy (`workers/wrangler.toml`):** không chứa bất kỳ khóa Gemini nào; nạp qua `npx wrangler secret put GEMINI_API_KEYS`.
- [x] **GitHub Actions Secrets (`deploy-pages.yml`):**
  - Đã nối `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
  - *(Khuyến nghị gắn thêm cho tự động hoá gương `YL-119`)*: thêm `CLOUDFLARE_API_TOKEN` (quyền `Account · Cloudflare Pages · Edit` + `Account Settings · Read`) và `CLOUDFLARE_ACCOUNT_ID` vào GitHub Repo Secrets để CI tự đồng bộ gương mỗi lần deploy.
- [ ] *(Ngoài repo — User thao tác trên Firebase Console)*: xác nhận giới hạn HTTP Referrer (`yubao.online/*`, `www.yubao.online/*`, `yubao-lang-mirror.pages.dev/*`) cho Firebase Web API key.

---

## 3. Rà soát Firestore Rules & Security Headers (`DT2-053`, `YL-136`, `YL-060`)

- [x] **`firestore.rules` (`rules_version = '2'`):**
  - Chỉ cho phép chính chủ (`request.auth != null && request.auth.uid == uid`) đọc/ghi/xóa duy nhất tài liệu `docId == 'backup_v3'` (`CLOUD_BACKUP_DOC_ID`).
  - Khóa lược đồ chặt: `keys().hasOnly(['json', 'updatedAt'])`, `json is string`, `20 < json.size() <= 524288` ký tự (`512 KB` theo `string.size()`), `updatedAt.size() <= 40`.
  - Default-deny toàn phần: `match /{document=**} { allow read, write: if false; }`.
- [x] **`public/_headers` (Cloudflare Pages & Edge):**
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Permissions-Policy: camera=(), geolocation=(), payment=(), usb=(), microphone=(self)`.
  - CSP khóa `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.
  - Chống cache kẹt phát hành: `Cache-Control: no-cache, no-store, must-revalidate` riêng cho `/sw.js`, `/release-meta.json`, `/release-manifest.json`.
- [x] **Chặn lộ `.json` thô trên Cloudflare Pages:** `public/404.html` hiện diện trong `dist/404.html` → `/content/en/stage-1/words.json` trả đúng HTTP `404` trên cả GitHub Pages và Cloudflare Pages.
- [x] **XSS & Dữ liệu học cục bộ:** `npm run qa:xss` PASS (`0` sink chưa escape trên `111` file); IndexedDB `settings`/`progress` mã hóa AES-256-GCM với khóa non-extractable (`YL-133` ĐÃ ĐÓNG).

---

## 4. Cổng Kiểm Định Bắt Buộc Trước Khi Nhả Phát Hành

| Bước | Lệnh | Ý nghĩa chặn |
|---|---|---|
| 1 | `npx tsc --noEmit` | 0 lỗi kiểu toàn bộ repo |
| 2 | `npm run prereq:check` | Bản đồ tiên quyết khớp 100% |
| 3 | `npm run qa:content` | Phủ từ vựng, căn chỉnh, `ageBand`, không rò rỉ kho lõi `course.ts` (`YL-020`/`YL-021`) |
| 4 | `npm run qa:audio` & `npm run qa:readings` | 100% audio nguyên vẹn, 0 mồ côi/stale, đúng ngữ âm/pinyin/reading |
| 5 | `npm run qa:strokes` | 100% nét chữ `<ký tự>.json`, 0 `#U`, đủ track + bộ thủ |
| 6 | `npm run qa:regression` | 100% mã `ĐÃ ĐÓNG` có test giữ lỗi đang chạy (`YL-117`) |
| 7 | `npm run qa:profile` | Tồn kho `docs/build-profile.json` + `README.md` khớp 0 sai lệch (`YL-036`) |
| 8 | `npm run qa:secrets` & `npm run qa:xss` & `npm run qa:assets` & `npm run qa:anonymity` | 0 bí mật hardcode, 0 XSS, 0 icon mồ côi, k-anonymity `>= 10` |
| 9 | `npm test` | 100% Vitest suite xanh |
| 10 | `npm run build && npm run qa:strokes:dist && npm run qa:assets:dist && npm run ops:verify-dist` | Bản `dist/` nguyên tử (`release-meta.json` + `release-manifest.json` + `.ybc` + `404.html`) |

---

## 5. Xác minh Sau Deploy, Đồng bộ Gương & Đường Lui (`YL-040`, `YL-119`, `YL-122`)

1. **Đối chiếu bản chính live:** `node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha HEAD --retries 6 --delay-ms 10000`.
2. **Đồng bộ & đối chiếu bản gương:**
   ```powershell
   npx.cmd --yes wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true
   npm.cmd run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online --strict-sha
   ```
3. **Đường lui khi bản mới gãy:**
   - Gãy dữ liệu/code: chạy workflow `Actions → Rollback Yubao Lang Production (YL-122)` hoặc `npm run ops:rollback`.
   - Sập GitHub Pages/CDN: thực hiện failover DNS 1 bước theo `docs/audit/RUNBOOK-FAILOVER.md` sang `yubao-lang-mirror.pages.dev`.
