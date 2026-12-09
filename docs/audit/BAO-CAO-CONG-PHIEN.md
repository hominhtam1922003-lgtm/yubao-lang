# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 19:42 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md`):** `238` dòng · **`180 ĐÃ ĐÓNG`** · `11 ĐÃ RÚT` · `22 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `25 CHƯA LÀM`

---

## 0. Tóm tắt Trạng thái Phát hành Hiện tại (Đo trực tiếp 19:39 +07:00)

| Kênh | Trạng thái | Commit / Số đo thực tế | Điểm chặn / Hành động |
|---|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **CHƯA XANH (ĐỎ BƯỚC #14)** | Run `#48301178034` (`origin/main = 2a083297`): bước `#1–#13` XANH, bước `#14` (`npm test`) ĐỎ | Lỗi duy nhất còn sót trong `domChaosAllScreens.test.ts:357` (`Chaos 4–5`, tái lập tại local ở `3216b42c` vẫn `3/4 PASS, 1 FAIL`): `src/screens/LangLessonScreen.ts:1304` (`render()`) & `:1858–1880` (`[data-ls-explain]` sau `await explainAnswerWithAi`) thiếu `if (disposed) return;` làm rò `<div class="feedback-bar">` sau chuyển trang gấp. **Bàn giao rõ Tab B** (K không tự sửa màn hình của B). |
| **Live chính (`https://yubao.online`)** | **Chạy ổn định bản cũ (CHƯA khớp `HEAD`)** | `yubao-lang-v12:374328e` (`17.820` MP3, `1.588` strokes, `/privacy`=`404`) | Lệch so với `origin/main` (`2a083297`) & local `HEAD` (`3216b42c`, `7 ahead / 0 behind`) do CI đỏ Bước `#14`. Sẽ lên khớp ngay khi Tab B vá 2 dòng `disposed` + User bấm **Push origin**. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **LIVE & PASS — ĐI TRƯỚC BẢN CHÍNH (chưa parity SHA)** | `yubao-lang-v12:89f8149` (snapshot `76af2644`, `deploy/success`, `17.837` MP3, `1.590` strokes, `words.json=404`, `/privacy=200`) | Đã diễn tập khô API Cloudflare thành công (Mục 2). Sẽ đồng bộ lại + chốt `qa:mirror --strict-sha` 100% ngay khi `yubao.online` lên xanh. |
| **Cổng QA & Regression (`YL-117`)** | **13/13 CỔNG QA PASS · `166/166` REGRESSION (`100%`)** | Đã cắm cứng `qa:fonts` + `qa:fonts:dist` (`YL-111`, `463,17 KB`, `0` missing glyph) vào CI tại `8478e872` | `0` mã `ĐÃ ĐÓNG` thiếu test giữ lỗi trên `103` file test. |

---

## 1. Kết quả Việc 1 — Rà trạng thái & Xác minh lỗi chặn Deploy

- **Kiểm chứng mới nhất trên `3216b42c` (`888799f5` của Tab B vừa thêm `YL-154` UI):**
  - Chạy lại `npx vitest run src/screens/domChaosAllScreens.test.ts`: test 1 (`19 màn hình`, gồm `#/en/phonics`), test 2 (`tương tác thật`), test 3 (`Chaos 1–3`) đều **PASS** (`3/4`); **chỉ còn duy nhất test 4 (`Chaos 4–5` dòng `357`) FAIL** với cùng nguyên nhân gốc đã cô lập:
    - `src/screens/LangLessonScreen.ts:1304`: `const render = () => {` không kiểm `if (disposed) return;`
    - `src/screens/LangLessonScreen.ts:1858–1880`: handler `[data-ls-explain]` gọi `await explainAnswerWithAi(...)` rồi gọi `render()` không kiểm `if (disposed) return;` → sau khi `cleanup()` đã chạy và xóa `.feedback-bar`, lời hứa fallback giải quyết muộn và vẽ đè lại `<div class="feedback-bar">` lên `document.body`.
  - **Bàn giao cho Tab B:** bổ sung đúng `if (disposed) return;` ở đầu `render()` (`LangLessonScreen.ts:1304`) và ngay sau `await explainAnswerWithAi(...)` (`LangLessonScreen.ts:1877`), đồng thời rà tương tự ở `DuoLessonScreen.ts`.

---

## 2. Kết quả Việc 2 — Diễn tập khô Đường lui (`RUNBOOK-FAILOVER.md`, KHÔNG chuyển DNS thật)

Đã đối chiếu trực tiếp qua **Cloudflare REST API (read-only)** + **`Resolve-DnsName`** và cập nhật toàn bộ điểm lệch vào `docs/audit/RUNBOOK-FAILOVER.md` (Mục 3 & Mục 7):

| Hạng mục kiểm tra | Số đo thực tế | Kết quả đối chiếu Runbook |
|---|---|---|
| **Token Cloudflare** (`GET /user/tokens/verify`) | `status = active`, `expires_on = null` | **ĐẠT** — token sống, không có hạn cắt bất ngờ |
| **Quyền Token** (`Pages` / `Zones` / `DNS records`) | `Pages Edit` = **`200`**, `Zone Read` (`bf9bf3c4c450937d5f50e65f8ee11821`, `Free Website`, `active`) = **`200`**, `DNS records` = **`403 Forbidden`** | **LỆCH NHỎ — ĐÃ CẬP NHẬT RUNBOOK** (ghi rõ token CI chỉ deploy Pages; chuyển DNS thực hiện trên Cloudflare Dashboard theo nguyên tắc đặc quyền tối thiểu) |
| **Project gương `yubao-lang-mirror`** | `production_branch = main`, `latest_deployment = 76af2644...` (`deploy/success`, `yubao-lang-v12:89f8149`) | **ĐẠT** — sẵn sàng nhận traffic ngay |
| **Custom Domain gắn sẵn** | `domains = ["yubao-lang-mirror.pages.dev"]` (**chưa gắn sẵn** `yubao.online` / `www.yubao.online`) | **LỆCH — ĐÃ SỬA RUNBOOK** (gỡ câu "đã làm sẵn" ở Mục 3; ghi rõ khi failover bấm `Set up a custom domain → yubao.online → Activate domain`, dự trù ~1–3 phút Edge TLS + ≤5 phút DNS `TTL 300s`) |
| **Bản ghi DNS hiện hành** | Apex `@`: 4 `A` (`185.199.108/109/110/111.153`, `TTL 300s`); `NS`: `brenna/ashton.ns.cloudflare.com`; `www`: `CNAME hominhtam1922003-lgtm.github.io` (`TTL 300s`) | **KHỚP 100%** với Mục 1, Mục 3 (Failover) & Mục 4 (Failback) |

---

## 3. Kết quả Việc 3 — Hàng chờ Khối K & Kiểm tra Tiêu chí PWA / TWA theo `SPEC-DONG-GOI-STORE.md`

- **Hàng chờ Tab K (`BANG-UU-TIEN.md` mục 3.4):** đã xong `YL-111` (`qa:fonts` + `qa:fonts:dist` trong `deploy-pages.yml` tại `8478e872`) và `YL-146` (`generate-content-anomaly-report.mjs` đã chạy cổng `qa:anonymity`); chỉ còn 2 mục chờ điều kiện ngoài K: (1) nâng `SW_AUDIO_CACHE_NAME v3→v4` sau khi Gaia đóng `YL-048` Lượt 11, và (2) thi công Bước 1 TWA sau khi User chốt `PA-1`.

### Bảng đối chiếu Đạt / Thiếu toàn bộ tiêu chí PWA & Đóng gói TWA (`SPEC-DONG-GOI-STORE.md`)

| Nhóm tiêu chí | Mục kiểm tra | Trạng thái | Bằng chứng đo thực tế & Chủ sở hữu bổ sung |
|---|---|---|---|
| **Manifest (`public/manifest.webmanifest`)** | Tên, mô tả, `display: "standalone"`, link trong `index.html:31` | **ĐẠT** | Có `name`, `short_name`, `description`, `display: "standalone"`, `<link rel="manifest">` |
| **Manifest (`public/manifest.webmanifest`)** | 7 trường chuẩn PWABuilder (`id`, `scope`, `lang`, `dir`, `orientation`, `categories`, `prefer_related_applications`) + `start_url: "/"` | **THIẾU** | Hiện `start_url: "./"`, thiếu cả 7 trường trên (**Tab B** — Bước 1 TWA) |
| **Manifest & `index.html:6`** | Đồng bộ `theme_color` (`#0F766E`) & `background_color` (`#F6F5F0`) | **LỆCH** | `manifest` ghi `#FFFFFF` / `#10B981`, `index.html:6` ghi `#FFFFFF` (**Tab B** — Bước 1 TWA) |
| **Icons (`public/icons/`)** | Bộ icon web chuẩn (`bao-icon.svg`, `icon-192.png`, `icon-512.png`, `og-yubao-world.png`) + `qa:assets` | **ĐẠT** | `4/4` icon hợp lệ (`893 B`, `8.974 B`, `26.362 B`, `130.244 B`), đủ OG/Twitter/`apple-touch-icon` |
| **Icons Maskable & Store** | Tách riêng `purpose: "any"` / `"maskable"` + `public/icons/icon-512-maskable.png` + bộ ảnh Store `SPEC-ANH-STORE.md` | **THIẾU** | `manifest` đang gộp `"purpose": "any maskable"` trên `icon-512.png`; chưa có `icon-512-maskable.png`, `feature-graphic 1024×500`, 6 screenshots `1080×1920` (**Tab B / Thiết kế**) |
| **Service Worker (`public/sw.js`)** | Đăng ký SW, precache, cache-first audio/strokes, fallback lỗi mạng `5xx/429`, `no-cache` trên `_headers` | **ĐẠT** | `sw.js` hoạt động tốt; `public/_headers` đặt `no-cache` cho `/sw.js`, `/release-meta.json`, `/release-manifest.json` |
| **Service Worker Offline Navigate** | Fallback `req.mode === 'navigate' ? caches.match('/') : undefined` tại `public/sw.js:219` | **THIẾU** | Hiện dòng `219` mới là `.catch(() => caches.match(req))` (**Tab K** — Bước 1 TWA khi chốt `PA-1`) |
| **Asset Links & GitHub Pages dotfile** | `public/.nojekyll`, `public/.well-known/assetlinks.json`, header `/.well-known/assetlinks.json` trong `public/_headers` | **THIẾU** | `NOJEKYLL=False`, `ASSETLINKS=False` — cần `APP_SIGNING_SHA256` từ Play Console (**Tab K + User** — Bước 1 & Bước 4 TWA) |
| **Cổng tĩnh TWA (`qa:twa`)** | `scripts/verify-twa-readiness.mjs` + script `npm run qa:twa` | **THIẾU** | `QA_TWA_SCRIPT=False` (**Tab K** — Bước 1 TWA khi chốt `PA-1`) |
| **Bảo vệ Keystore (`.gitignore` & `qa:secrets`)** | `0` keystore trong lịch sử Git (`qa:secrets` PASS) | **ĐẠT (hiện trạng) · THIẾU LUẬT CHẶN** | `qa:secrets` = `0`; `.gitignore` (11 dòng) chưa có 5 dòng chặn `*.keystore`, `*.jks`, `*.p12`, `signing-key-passwords.txt`, `twa-build/` (**Tab K** — Bước 1 TWA) |
| **Pháp lý & Bảo mật Web** | HTTPS 2 đầu, `public/privacy/index.html` (`0` placeholder), `public/404.html` | **ĐẠT (cây mã & gương)** | `PRIVACY_STATIC=True` (`0` `[CẦN USER ĐIỀN]`), live gương `/privacy` = `200`; `yubao.online/privacy` sẽ thành `200` ngay sau deploy xanh |
