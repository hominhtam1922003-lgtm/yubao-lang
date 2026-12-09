# Bộ Kiểm Chứng Sau Phát Hành Bản Store (Android TWA / Google Play) — Yubao Lang

> **Căn cứ:** `docs/audit/SPEC-DONG-GOI-STORE.md` (Bước 4 → Bước 6), `docs/audit/CHECKLIST-PHAT-HANH.md`, `docs/audit/RUNBOOK-FAILOVER.md`.
> **Mục tiêu:** Mọi lần phát hành bản Android TWA (`online.yubao.lang`) — từ **Internal Testing** → **Closed Testing (14 ngày)** → **Production Staged Rollout (`10% → 50% → 100%`)** — đều chạy trọn bộ kiểm chứng tự động + kiểm tay trên máy Android thật trước khi nâng tỷ lệ rollout.

---

## 1. Kiểm chứng tự động ngay sau Deploy Web & Gương (`T+0`, bắt buộc `exit 0`)

```powershell
$sha = (git rev-parse origin/main).Trim()
# 1. Đối chiếu bản chính live + bản gương Cloudflare khớp tuyệt đối SHA
node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha $sha --retries 6 --delay-ms 10000
npm.cmd run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online --strict-sha

# 2. Kiểm chứng toàn bộ đầu cuối TWA / Asset Links / Manifest / Privacy trên cả 2 đầu + Google DAL API
node scripts/verify-twa-readiness.mjs --live --url https://yubao.online --mirror https://yubao-lang-mirror.pages.dev --check-dal

# 3. Kiểm chứng miền & TLS còn >= 60 ngày + 0 bí mật / keystore lọt repo
npm.cmd run qa:domain-tls
npm.cmd run qa:secrets
```

Tiêu chí PASS bắt buộc:
- `yubao.online/.well-known/assetlinks.json` và `yubao-lang-mirror.pages.dev/.well-known/assetlinks.json` đều trả **HTTP `200`**, `Content-Type: application/json`, **0 redirect 301/302**, cùng danh sách `sha256_cert_fingerprints` (gồm cả `APP_SIGNING_SHA256` của Google Play Console).
- Google Digital Asset Links API (`statements:list`) trả về đúng `packageName = "online.yubao.lang"`.
- `https://yubao.online/privacy/` trả HTTP `200`, `0` chuỗi `[CẦN USER ĐIỀN]`.
- `manifest.webmanifest` đủ 15 trường chuẩn, icon `192/512 any` + `512 maskable` tách riêng đều trả HTTP `200`.

---

## 2. Kiểm chứng 5 luồng thực tế trên máy Android thật (cài từ Google Play Internal / Production)

| # | Luồng kiểm chứng | Tiêu chí PASS | Nếu FAIL → Xử lý |
|---|---|---|---|
| **S1** | **Toàn màn hình & Back vật lý** | Mở app **ẩn hoàn toàn thanh URL Chrome**; bấm Back vật lý điều hướng sạch, không văng app đột ngột | Kiểm lại `APP_SIGNING_SHA256` trong `assetlinks.json` → deploy lại web + xoá cache Chrome (không cần build lại `.aab`) |
| **S2** | **Google Sign-In OAuth** | Đăng nhập Google chạy mượt qua Chrome Custom Tab, `0` lỗi `disallowed_useragent`, đồng bộ `backup_v3` thành công | Kiểm Authorized domains trong Firebase Console (`yubao.online`, `yubao-lang-mirror.pages.dev`) |
| **S3** | **Micro & Audio (`YL-012`/`054`/`071`)** | Bật quyền Micro Android, thanh level meter nhảy theo giọng thật, bấm `Nghe lại giọng mình` có tiếng rõ; phát MP3 Bài 1 rõ tiếng | Vá trực tiếp trên web repo + deploy `yubao.online` |
| **S4** | **Chế độ máy bay (Offline SW)** | Vào Bài 1 xong bật Chế độ máy bay → đóng hẳn app mở lại: vẫn hiện giao diện học từ SW cache, **0 màn khủng long offline** | Kiểm fallback `req.mode === 'navigate' ? caches.match('/') : undefined` tại `public/sw.js` |
| **S5** | **Pháp lý & Xoá tài khoản (`YL-096`/`140`/`141`)** | Mở `#/privacy` công khai, kiểm Cổng phụ huynh trên hồ sơ `7–11`, thử xoá sạch 1 tài khoản email test | Cập nhật `public/privacy/index.html` / `DeleteAccountModal` + deploy web |

---

## 3. Lịch giám sát Staged Rollout (`10% → 50% → 100%`) & Ngưỡng Dừng Khẩn Cấp

| Mốc thời gian | Tỷ lệ Rollout | Chỉ số phải kiểm | Điều kiện nâng nấc | Ngưỡng DỪNG / ROLLBACK tức thì |
|---|---|---|---|---|
| **T+0 → T+24h** | **`10%`** | Play Console Vitals (crash/ANR), `monitor-live.yml` (4 chu kỳ), hộp thư `privacy@yubao.online` | Crash-free `≥ 99,5%`, ANR `< 0,47%`, `0` báo lỗi thanh URL / mất dữ liệu | Crash-free `< 99,0%`, lỗi trắng trang, hoặc vỡ OAuth/Micro → **Halt rollout** ngay |
| **T+24h → T+48h** | **`50%`** | Play Console Vitals, tốc độ nạp `.ybc`/MP3, đánh giá sớm người dùng | Crash-free `≥ 99,5%`, `monitor-live.yml` xanh `8/8` chu kỳ | Bất kỳ lỗi P0 nào trên dòng máy Android phổ biến → **Halt rollout** |
| **T+48h → T+72h** | **`100%`** | Toàn bộ Vitals + `monitor-live.yml` `12/12` chu kỳ + `qa:mirror --strict-sha` | Duy trì ổn định 72 giờ → chốt hoàn tất đợt Store | Xem 3 nhánh đường lui bên dưới |

### 3 nhánh đường lui khẩn cấp khi Production gặp sự cố
1. **Lỗi logic / JS / dữ liệu web:** chạy `Actions → Rollback Yubao Lang Production (YL-122)` → toàn bộ app TWA tự hồi phục trong ~3 phút **không cần Google duyệt lại**.
2. **Sập GitHub Pages / Fastly CDN:** chuyển DNS 1 bước sang `yubao-lang-mirror.pages.dev` theo `docs/audit/RUNBOOK-FAILOVER.md` (vì `assetlinks.json` đã đồng bộ trên bản gương nên TWA vẫn chạy toàn màn hình).
3. **Lỗi vỏ Android TWA (crash native / sai icon / sai quyền):** bấm **Halt rollout** trên Play Console, tăng `appVersionCode + 1`, ký bằng **đúng `signing.keystore` ban đầu** và nộp bản vá thay thế.
