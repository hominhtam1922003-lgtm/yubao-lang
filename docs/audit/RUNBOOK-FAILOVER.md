# Runbook Failover & Failback DNS — Yubao Lang (`yubao.online`, YL-119)

> **Mục tiêu:** Khi GitHub Pages sập (HTTP 5xx/429, sự cố CDN Fastly hoặc chạm ngưỡng băng thông), chuyển lưu lượng `yubao.online` sang bản gương tĩnh trên **Cloudflare Pages (gói Free)** trong **1 thao tác DNS**, và chuyển ngược về GitHub Pages khi bản chính hồi phục — không mất tiến độ người học (IndexedDB theo origin `https://yubao.online`).

---

## 1. Kiến trúc & Hiện trạng DNS (đo thực tế)

| Thành phần | Giá trị hiện tại | Ghi chú |
|---|---|---|
| Tên miền chính | `yubao.online` + `www.yubao.online` | Hạn tên miền `30/11/2027` (giám sát tại `YL-120`) |
| Authoritative DNS | `brenna.ns.cloudflare.com`, `ashton.ns.cloudflare.com` | Đã quản lý trực tiếp trên Cloudflare DNS |
| Bản chính (Primary) | **GitHub Pages** (`hominhtam1922003-lgtm.github.io`) | Apex `@`: 4 bản ghi `A` (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`, TTL `300s`, DNS only); `www`: `CNAME` → `hominhtam1922003-lgtm.github.io` |
| Bản gương (Mirror) | **Cloudflare Pages Free** (`yubao-lang-mirror.pages.dev`) | Phục vụ cùng bản build tĩnh `dist/` (`release-meta.json`, `release-manifest.json`, `.ybc`, `strokes/`, `audio/`, `404.html`, `_headers`) |
| Lớp chịu lỗi phía client | `public/sw.js` + `src/services/cdnResilience.ts` | Tự rơi về cache offline khi gặp HTTP `5xx/429` hoặc mất mạng, hiện banner `[data-shell-cdn-outage]` |

### Lưu ý giới hạn gói Cloudflare Pages Free
- **Trần số tệp mỗi lần deploy:** `20.000` tệp (hiện tại `dist/` có `19.551` tệp — còn dư ~449 tệp; nếu thêm audio mới vượt ngưỡng `20.000`, bắt buộc tách `public/audio/` sang Cloudflare R2 theo `docs/ops/CDN-FAILOVER-PROPOSAL.md`).
- **Trần kích thước 1 tệp:** `25 MiB` (tệp lớn nhất hiện tại ~`1,59 MiB` — an toàn).
- **Băng thông & số request tĩnh:** không giới hạn trên gói Free.
- **Khóa 404 cho `.ybc`:** `public/404.html` tắt SPA catch-all của Cloudflare Pages, đảm bảo `/content/.../words.json` luôn trả đúng HTTP `404` giống GitHub Pages.
- **Đăng nhập Google/Firebase trên URL gương `.pages.dev`:** nếu cần thử đăng nhập Google ngay trên `*.pages.dev` (trước khi chuyển DNS `yubao.online`), thêm `yubao-lang-mirror.pages.dev` vào **Firebase Console → Authentication → Settings → Authorized domains** (khi đã chuyển DNS `yubao.online` sang gương thì dùng đúng domain `yubao.online`, không cần đổi Firebase).

---

## 2. Dựng / Cập nhật bản gương Cloudflare Pages

### Cách A — Tự động mỗi lần deploy trên GitHub Actions (khuyến nghị)
Workflow `.github/workflows/deploy-pages.yml` đã gắn sẵn bước `Deploy static mirror to Cloudflare Pages (YL-119)`. Chỉ cần thêm 2 secret trong **GitHub Repo → Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` (quyền `Account → Cloudflare Pages → Edit`)
- `CLOUDFLARE_ACCOUNT_ID` (Account ID của tài khoản Cloudflare chứa zone `yubao.online`)

Mỗi lần đẩy lên `main`, CI sẽ đẩy **cùng một thư mục `./dist`** lên cả GitHub Pages và `https://yubao-lang-mirror.pages.dev`, rồi chạy `verify-live-deploy.mjs` xác minh `commitSha` + `bundleDigest` khớp tuyệt đối.

### Cách B — Đẩy thủ công từ máy cục bộ (khi GitHub Actions/Pages đang sập)
```powershell
npm.cmd run build
npm.cmd run ops:verify-dist
npx.cmd wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true
```

---

## 3. Quy trình Chuyển DNS `yubao.online` sang Bản Gương (FAILOVER — 1 bước)

### Điều kiện kích hoạt
- GitHub Pages trả HTTP `5xx`/`429`, hoặc `Actions → Monitor Live Release` báo đỏ liên tục ≥ 2 chu kỳ, hoặc GitHub Status xác nhận sự cố Pages.

### Chuẩn bị một lần (đã làm sẵn trước sự cố để lúc chuyển chỉ tốn 1 bước)
- Trong **Cloudflare Dashboard → Workers & Pages → `yubao-lang-mirror` → Custom domains**: khai báo sẵn `yubao.online` và `www.yubao.online` (hoặc thực hiện ngay tại Bước 1 bên dưới — Cloudflare tự cấp chứng chỉ Edge TLS trong ~1–3 phút).

### Thao tác Failover (1 bước trên Cloudflare Dashboard)
1. Mở **Cloudflare Dashboard → Workers & Pages → `yubao-lang-mirror` → Custom domains → Set up a custom domain**:
   - Nhập `yubao.online` → Cloudflare tự phát hiện zone cùng tài khoản và đề xuất **thay 4 bản ghi `A` GitHub Pages bằng `CNAME @ → yubao-lang-mirror.pages.dev` (Proxied, CNAME Flattening)** → bấm **Activate domain**.
   - *(Tùy chọn đồng bộ `www`)*: Sửa bản ghi `CNAME www` từ `hominhtam1922003-lgtm.github.io` → `yubao-lang-mirror.pages.dev` (Proxied).
2. *(Hoặc thao tác trực tiếp tại **Cloudflare Dashboard → `yubao.online` → DNS → Records**)*:
   - Xoá 4 bản ghi `A` của `@` (`185.199.108–111.153`) và thêm 1 bản ghi: `CNAME` | Name: `@` | Target: `yubao-lang-mirror.pages.dev` | Proxy: **Proxied** | TTL: `Auto` (hoặc `300s`).

### Kiểm chứng ngay sau Failover (≤ 5 phút theo TTL 300s)
```powershell
Resolve-DnsName yubao.online -Type A
npm.cmd run qa:live -- --url https://yubao.online --expected-sha HEAD --retries 3 --delay-ms 5000
npm.cmd run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online
```
Tiêu chí đạt:
- `https://yubao.online/` trả HTTP `200`, header `server: cloudflare`, chứng chỉ HTTPS hợp lệ.
- `https://yubao.online/release-meta.json` và `release-manifest.json` khớp bản build.
- Mở thử 1 bài mẫu (ví dụ `/#/zh/stage-1` hoặc `/#/en/stage-1`): nạp được `.ybc`, phát được audio MP3, viết nét `/strokes/一.json` bình thường.

---

## 4. Quy trình Chuyển Ngược về GitHub Pages (FAILBACK)

Khi GitHub Pages ổn định trở lại và workflow `Deploy Yubao Lang to GitHub Pages` trên `main` đã xanh:

1. **Gỡ custom domain trên Cloudflare Pages** (để tránh xung đột định tuyến nội bộ Cloudflare):
   - Mở **Cloudflare Dashboard → Workers & Pages → `yubao-lang-mirror` → Custom domains** → gỡ `yubao.online` (và `www.yubao.online` nếu đã gắn).
2. **Khôi phục DNS về GitHub Pages** tại **Cloudflare Dashboard → `yubao.online` → DNS → Records**:
   - Xoá bản ghi `CNAME @ → yubao-lang-mirror.pages.dev`.
   - Thêm lại 4 bản ghi `A` cho `@` (Proxy status: **DNS only** — mây xám, TTL `300s`):
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - Đặt lại `CNAME www` → `hominhtam1922003-lgtm.github.io` (Proxy status: **DNS only**, TTL `300s`).
3. **Xác nhận GitHub Pages HTTPS**:
   - Mở **GitHub Repo → Settings → Pages** → xác nhận Custom domain = `yubao.online` và **Enforce HTTPS** đang bật.
4. **Chạy kiểm chứng sau Failback**:
   ```powershell
   Resolve-DnsName yubao.online -Type A
   npm.cmd run qa:live -- --url https://yubao.online --expected-sha HEAD --retries 6 --delay-ms 10000
   npm.cmd run qa:domain-tls
   ```

---

## 5. Ma trận sự cố nhanh

| Triệu chứng | Nguyên nhân thường gặp | Xử lý nhanh |
|---|---|---|
| `/content/en/stage-1/words.json` trả `200` trên bản gương | Thiếu `dist/404.html` nên Cloudflare Pages bật SPA fallback | Kiểm tra `public/404.html` có mặt trong `dist/404.html` rồi deploy lại |
| `wrangler pages deploy` báo vượt `20,000 files` | Kho `public/audio/` phình thêm >450 file mới | Chuyển `public/audio/` sang Cloudflare R2 + đặt `VITE_AUDIO_CDN_BASE` |
| `release-meta.json` bản gương cũ hơn bản chính | Chưa gắn `CLOUDFLARE_API_TOKEN` vào GitHub Secrets hoặc chưa chạy deploy gương | Chạy Cách B ở Mục 2 rồi chạy `npm.cmd run qa:mirror` |
| Sau Failback bị lỗi SSL/redirect loop | Quên chuyển bản ghi `A`/`CNAME` về **DNS only** (mây xám) hoặc chưa gỡ Custom Domain trên Pages | Chuyển về mây xám + gỡ Custom Domain trên `yubao-lang-mirror`, đợi 3–5 phút |

---

## 6. Bằng chứng kiểm chứng thực tế (YL-119)

*(Đang chờ hoàn tất deploy gương thực tế trên tài khoản Cloudflare của dự án — sẽ điền URL thật, bảng đối chiếu `release-meta.json` và kết quả mở bài mẫu ngay sau khi deploy xong.)*
