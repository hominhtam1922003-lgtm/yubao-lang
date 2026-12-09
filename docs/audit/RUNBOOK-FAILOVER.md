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
- **Trần số tệp mỗi lần deploy:** `20.000` tệp (đo thực tế lần deploy đầu `19.570` tệp lên Cloudflare Pages — còn dư ~`430` tệp; nếu thêm audio mới vượt ngưỡng `20.000`, bắt buộc tách `public/audio/` sang Cloudflare R2 theo `docs/ops/CDN-FAILOVER-PROPOSAL.md`).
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

### Chuẩn bị một lần & Thực trạng kiểm tra diễn tập khô
- **Trạng thái thực tế (đo qua Cloudflare API 09/12/2026 19:39):** project `yubao-lang-mirror` hiện chỉ gắn `domains = ["yubao-lang-mirror.pages.dev"]` (**chưa gắn sẵn** `yubao.online` / `www.yubao.online`). Khi có sự cố (hoặc khi User muốn chuẩn bị trước), thực hiện Bước 1 trực tiếp trên Cloudflare Dashboard — Cloudflare tự cấp chứng chỉ Edge TLS trong ~1–3 phút (cộng thời gian truyền DNS tối đa 5 phút theo `TTL 300s`).
- **Quyền API token hiện hành (`YL-119`):** token đang dùng cho `wrangler pages deploy` có quyền `Account · Cloudflare Pages · Edit` + `Zone · Zone · Read` (`bf9bf3c4c450937d5f50e65f8ee11821`), **KHÔNG có quyền `Zone · DNS · Read/Edit`** (`GET /dns_records` trả `403 Forbidden`). Do đó, thao tác chuyển bản ghi DNS ở Bước 1–2 **bắt buộc thực hiện trực tiếp trên Cloudflare Dashboard** (không dùng token CI để tự sửa DNS — tốt cho nguyên tắc đặc quyền tối thiểu).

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

## 6. Bằng chứng kiểm chứng thực tế (YL-119 — đo 09/12/2026 17:52 +07:00)

- **URL bản gương production:** `https://yubao-lang-mirror.pages.dev` (deployment snapshot: `https://92461f76.yubao-lang-mirror.pages.dev`)
- **Cloudflare Pages project:** `yubao-lang-mirror` (gói Free, production branch `main`, đã upload `19.570` tệp + `_headers` thành công trong `94,36s`).
- **Kết quả cổng `verify-live-deploy.mjs` trên bản gương:** **PASS** ngay `attempt 1/2` (`0` issues):
  - `GET /` = `200` (`3.771` bytes)
  - `GET /release-meta.json` = `200`, `GET /release-manifest.json` = `200` (`releaseId = yubao-lang-v12:867f4cf`, khớp `bundleDigest`)
  - `GET /sw.js` = `200` (khớp SHA-256 `ce82df33c4a9...` với `release-meta.json`)
  - `GET /content/en/stage-1/words.json` = **`404`** (nhờ `public/404.html` tắt SPA fallback trên Cloudflare Pages)
  - `GET /content/en/stage-1/words.ybc` = `200` (`YBC1`), `GET /content/stage-1/lessons.ybc` = `200`, `GET /content/stage-1/words.ybc` = `200`
  - `GET /strokes/一.json` = `200`, `GET /strokes/专.json` = `200`
  - `GET /audio/zh/manifest.json` = `200`, `GET /audio/teacher-7b4ffc5cd2e1.mp3` = `200` (`11.756` bytes)

### Đối chiếu `release-meta.json`: Bản gương ↔ Bản chính (`https://yubao.online`)

| Trường | Bản chính (`yubao.online`) | Bản gương (`yubao-lang-mirror.pages.dev`) | Kết quả |
|---|---|---|---|
| `releaseNum` | `12` | `12` | **KHỚP** |
| `swCacheName` | `yubao-lang-v12` | `yubao-lang-v12` | **KHỚP** |
| `strokesCacheName` | `yubao-lang-strokes-v12` | `yubao-lang-strokes-v12` | **KHỚP** |
| `audioCacheName` | `yubao-lang-audio-v3` | `yubao-lang-audio-v3` | **KHỚP** |
| `contentVaultVer` | `20261209-v12` | `20261209-v12` | **KHỚP** |
| `contentYbcCount` | `51` | `51` | **KHỚP** |
| `strokeFilesCount` | `1588` | `1588` | **KHỚP** |
| `audioManifestCount` | `3` | `3` | **KHỚP** |
| `commitSha` / `audioFilesCount` | `374328e` / `17820` | `867f4cf` / `17837` *(+17 MP3 mới nhất từ local HEAD)* | Bản gương đang ở bản build mới nhất hiện tại; sau khi push & CI chạy xanh, cả 2 bản sẽ khớp tuyệt đối 100% cùng 1 `commitSha` & `bundleDigest` |

### Kiểm chứng mở trình duyệt thật & học bài mẫu trên bản gương
- Mở `https://yubao-lang-mirror.pages.dev/` → HTTP `200`, tiêu đề `Yubao Lang — Học Tiếng Trung · Anh · Nhật cho người Việt`, `0` lỗi console.
- Chọn `Người lớn (18+)` + `Tiếng Trung` → bấm `Vào Bài 1 ngay →` → vào thẳng `#/duo/unit/1/1?autostart=1` (`Bài 1`, 12 câu), nạp đủ `.ybc` và `/audio/teacher-7b4ffc5cd2e1.mp3` (`200`).
- Trả lời câu `1/12` (`nǐ` / `你` → chọn `bạn`) → hiện phản hồi `Chính xác! +10 XP` → bấm `Tiếp tục (Enter)` → chuyển mượt sang câu `2/12` (`wǒ` / `我`, `Ngôi thứ nhất số ít`), `0` lỗi console / `0` lỗi HTTP `>= 400`.
- **Gợi ý hoàn thiện tự động hoá CI (tùy chọn cho User):** thêm 2 GitHub Actions Secrets (`CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`) để mỗi lần `deploy-pages.yml` chạy sẽ tự động đồng bộ cùng 1 `./dist` lên cả GitHub Pages lẫn `yubao-lang-mirror.pages.dev`.

### Nhật ký đồng bộ bản gương các đợt kế tiếp
- **2026-12-09 18:17 (+07:00) — Sync #2 (`e54f997`):** upload tăng dần `73` tệp mới (`19.500/19.573` đã cache) trong `2,88s` → snapshot `https://9ada6b65.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`); `verify-live-deploy.mjs` **PASS** (`attempt 3/4`, `releaseId = yubao-lang-v12:e54f997`, `strokeFilesCount = 1590`, `audioFilesCount = 17837`, `wordsJsonStatus = 404`, `sampleAudioMp3Status = 200`). Bản gương đang đi trước bản chính `yubao.online` (`374328e`) và sẽ khớp `--strict-sha` ngay sau khi bản chính đẩy xong CI.
- **2026-12-09 18:53 (+07:00) — Sync #3 (`512a8bf`):** upload tăng dần `79` tệp mới (`19.498/19.577` đã cache) trong `3,81s` → snapshot `https://9ae7bbf4.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`); `verify-live-deploy.mjs --expected-sha 512a8bfe7a6f679500c6a9e233dd361ea77590d7` **PASS** ngay `attempt 1/2` (`releaseId = yubao-lang-v12:512a8bf`, `strokeFilesCount = 1590`, `audioFilesCount = 17837`, `audioManifestCount = 3`, `wordsJsonStatus = 404`, `wordsYbcStatus = 200`, `strokeOneStatus = 200`, `strokeTrackStatus = 200`); kiểm tra trực tiếp `GET /privacy` → `308 → /privacy/` **HTTP `200`** (`8.845` bytes, `0` chỗ giữ chỗ `[CẦN USER ĐIỀN]`). Bản chính `yubao.online` vẫn ở `374328e` (chờ xử lý nốt 2 lỗi TS phía Tab A tại `dt2042EnConceptCrossRef.test.ts:52` & `readingCoverage.ts:109` + bấm **Push origin** để CI chạy xanh và chốt `--strict-sha 100%`).
- **2026-12-09 19:16 (+07:00) — Sync #4 (`89f8149`):** build sạch `npm run build` (`0` lỗi `tsc`) + `ops:verify-dist` (`ok: true`) → snapshot `https://76af2644.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`); `verify-live-deploy.mjs --expected-sha 89f81494ade42f7373ac598f96c04fe50723d83f` **PASS** ngay `attempt 1/4` (`releaseId = yubao-lang-v12:89f8149`, `strokeFilesCount = 1590`, `audioFilesCount = 17837`, `audioManifestCount = 3`, `wordsJsonStatus = 404`, `wordsYbcStatus = 200`, `strokeOneStatus = 200`, `strokeTrackStatus = 200`). Chạy `npm run qa:mirror`: `mirrorLiveDeployOk = true`, `sampleLessonsYbcStatus = 200`, `sampleWordsYbcStatus = 200`, `sampleAudioMp3Status = 200` (`11.756` bytes); chỉ còn lệch dự kiến `RELEASE_META_PARITY_MISMATCH` (`strokeFilesCount 1590 vs 1588`, `audioFilesCount 17837 vs 17820`) do bản chính `yubao.online` vẫn ở `374328e` (chờ User bấm **Push origin** sau khi đã vá `qa:regression` `167/167` ở `831c39e4`).
- **2026-12-09 20:18 (+07:00) — Sync #5 (`12ec074`, `yubao-lang-audio-v4`):** sau khi `yubao.online` lên xanh Run `#48309333168` (`2638d6e1`), upload tăng dần `54/19.584` tệp (`2,60s`) → snapshot `https://554e0c8f.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`); `verify-live-deploy` **PASS** (`17.837` MP3, `1.590` strokes, `51` `.ybc`, `words.json=404`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...` khớp tuyệt đối `yubao.online`). Chạy **`npm run qa:mirror` (chuẩn 9/9 trường + `.ybc` + MP3) = PASS `exit=0` (`0` sai lệch!)**. Riêng cờ `--strict-sha` còn lệch 3 trường (`commitSha` `12ec074` đi trước `origin/main` `2638d6e`, `indexSha256`/`bundleDigest` do bản CI nạp 6 secret `VITE_FIREBASE_*` còn build cục bộ không có `.env.local`) — để `--strict-sha` đạt 100% tự động mọi lượt, chỉ cần thêm 2 secret `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID` vào GitHub Actions Secrets để CI đẩy cùng 1 `./dist` lên cả hai đầu.
- **2026-12-09 20:41 (+07:00) — Sync #6 (`9f91e3e` / `b3457a8`, `yubao-lang-audio-v4`):** sau khi Run `#48313964402` (`9f91e3ed`) lên xanh toàn tuyến & `verify-live-deploy` trên `https://yubao.online` **PASS `attempt 1/3`** (`yubao-lang-v12:9f91e3e`), upload tăng dần `62/19.595` tệp (`2,38s`) → snapshot `https://596b2f25.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`). Chạy **`node scripts/verify-mirror-parity.mjs --primary https://yubao.online --mirror https://yubao-lang-mirror.pages.dev` = PASS `exit=0` (`0` sai lệch 9/9 trường**, `swSha256 = 59066ef2...`, `audioCacheName = yubao-lang-audio-v4`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `sampleAudioMp3Status = 200` `11.756 B`). Riêng `--strict-sha` ghi nhận đúng 3 trường lệch dự kiến khi deploy cục bộ (`commitSha` tiến lên `b3457a8` do commit song song tại local, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI).
- **2026-12-09 20:54 (+07:00) — Sync #7 (`a870568` / `770696d`, `yubao-lang-audio-v4`):** sau khi Run `#48315608006` (`a870568b`, **run xanh liên tiếp thứ 2**) hoàn tất `build+deploy: success` & `verify-live-deploy` trên `https://yubao.online` **PASS `attempt 1/4`** (`yubao-lang-v12:a870568`), build sạch `tsc=0` + upload tăng dần `65/19.595` tệp (`3,74s`) → snapshot `https://18a1bdf5.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`). **`verify-mirror-parity` chuẩn = PASS `exit=0` (`0` sai lệch 9/9 trường**, `swSha256 = 59066ef2...`, `audioCacheName = yubao-lang-audio-v4`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `sampleAudioMp3Status = 200` `11.756 B`). Cờ `--strict-sha` còn đúng 3 trường lệch dự kiến khi deploy cục bộ (`commitSha` `770696d` tiến trước `origin/main` `a870568`, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI).
- **2026-12-09 21:41 (+07:00) — Sync #8 (`a0a16c7` / `403c94b`, `yubao-lang-audio-v4`):** sau khi **`RUN #48325296452` (`a0a16c7d`)** thông xanh toàn tuyến (`build #148378615833` + `deploy #148381131455` đều `completed/success`) & `verify-live-deploy` trên `https://yubao.online` **PASS `attempt 2/4`** (`yubao-lang-v12:a0a16c7`, `bundleDigest = e7e909f2...`), build sạch `tsc=0` + `ops:verify-dist` (`ok: true`) + upload tăng dần `85/19.596` tệp (`3,67s`) → snapshot `https://881f7b35.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`). **`verify-mirror-parity` chuẩn = PASS `exit=0` (`0` sai lệch 9/9 trường**, `swSha256 = 59066ef2...`, `audioCacheName = yubao-lang-audio-v4`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `sampleAudioMp3Status = 200` `11.756 B`). Cờ `--strict-sha` còn đúng 3 trường lệch dự kiến khi deploy cục bộ (`commitSha` `403c94b` tiến trước `origin/main` `a0a16c7`, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI).

---

## 7. Kết quả Diễn tập khô Đường lui (Dry-Run Rehearsal — KHÔNG chuyển DNS thật, đo 09/12/2026 19:39 +07:00)

| Bước / Thành phần đối chiếu | Trạng thái đo thực tế | Khớp Runbook? | Hành động cập nhật |
|---|---|---|---|
| **API Token Cloudflare (`GET /user/tokens/verify`)** | `status = active`, `expires_on = null` (còn hiệu lực, không có hạn cắt đột ngột) | **KHỚP** | Giữ nguyên; kiểm lại định kỳ mỗi quý |
| **Phạm vi quyền Token** | Đọc/deploy `Pages` (`200`), đọc `Zone` (`bf9bf3c4c450937d5f50e65f8ee11821`, `Free Website`, `active`, `200`); đọc `DNS records` trả **`403 Forbidden`** | **LỆCH NHỎ — ĐÃ CẬP NHẬT** | Ghi rõ ở Mục 3: token CI chỉ có quyền Pages, chuyển DNS bắt buộc thao tác trên Cloudflare Dashboard (nguyên tắc đặc quyền tối thiểu) |
| **Project gương `yubao-lang-mirror`** | Tồn tại, `production_branch = main`, `latest_deployment = 76af2644-67d7-4ab5-9585-0e94b1ce08b9` (`deploy/success`), `releaseId = yubao-lang-v12:89f8149` (`17.837` MP3, `1.590` strokes) | **KHỚP** | Sẵn sàng phục vụ tức thì; đồng bộ lại ngay khi `yubao.online` lên bản mới để chốt `--strict-sha` |
| **Custom Domain gắn sẵn trên `yubao-lang-mirror`** | `domains = ["yubao-lang-mirror.pages.dev"]` (**chưa gắn sẵn** `yubao.online` / `www.yubao.online`) | **LỆCH — ĐÃ SỬA RUNBOOK** | Đã sửa Mục 3 bỏ câu "đã làm sẵn", ghi trung thực cần bấm `Set up a custom domain → yubao.online → Activate domain` khi failover (~1–3 phút cấp Edge TLS) |
| **DNS thực tế (`Resolve-DnsName`)** | Apex `@`: đủ 4 bản ghi `A` GitHub Pages (`185.199.108/109/110/111.153`, `TTL 300s`); `NS`: `brenna/ashton.ns.cloudflare.com` (`TTL 21600`); `www`: `CNAME hominhtam1922003-lgtm.github.io` (`TTL 300s`) | **KHỚP 100%** | Giữ nguyên quy trình Failover (Mục 3) & Failback (Mục 4) |
| **Chú ý cho tương lai khi đóng gói TWA (`SPEC-DONG-GOI-STORE.md`)** | Chưa có `public/.well-known/assetlinks.json` | **GHI NHỚ** | Khi triển khai TWA, phải đồng bộ cả `assetlinks.json` lên gương để failover DNS không làm bật thanh URL Chrome trên Android |
