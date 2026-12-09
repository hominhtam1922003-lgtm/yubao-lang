# Checklist Phát Hành Chuẩn (Release SOP) — Yubao Lang (`yubao.online`)

> **Phạm vi:** Quy trình chuẩn bắt buộc cho **mọi bản phát hành về sau** theo đúng 5 chặng liên hoàn:
> **Cổng kiểm (Pre-flight QA) → Deploy chính (GitHub Pages) → Kiểm chứng Live → Đồng bộ Gương (Cloudflare Pages) → Đường lui khi hỏng (Rollback / Failover)**.
> Khóa các chuẩn vận hành & an ninh đã đóng: `YL-020`, `YL-021`, `YL-036`, `YL-038`, `YL-040`, `YL-117`, `YL-118`, `YL-119`, `YL-120`, `YL-121`, `YL-122`, `YL-133`, `YL-134`, `YL-136`, `DT2-047`, `DT2-053`.

---

## CHẶNG 1 — Cổng Kiểm Định Trước Khi Nhả Phát Hành (Pre-flight QA)

Chạy trên cây `main` đã merge sạch `origin/main` (`0 behind`, `0` xung đột). **Bất kỳ bước nào FAIL = CẤM push / CẤM deploy.**

| Bước | Lệnh chạy | Tiêu chí PASS | Cổng / Mã khóa |
|---|---|---|---|
| 1 | `npx.cmd tsc --noEmit` | `exit=0`, `0` lỗi TypeScript toàn repo | Strict TS |
| 2 | `npm.cmd run prereq:check` | `exit=0`, checksum bản đồ tiên quyết khớp 100% | `YL-001..004` |
| 3 | `npm.cmd run qa:content` | `0` ratchetFailures, `0` lỗi kho lõi `course.ts` (`361` từ, `33` patterns/stories/roleplays), `0` `ageBandErrors`, `0` `exerciseErrors` | `YL-020`, `YL-021` |
| 4 | `npm.cmd run qa:audio` | `100%` MP3 nguyên vẹn, `0` mồ côi/stale, `0` `unmapped`/`emptyText` | `DT2-040`, `YL-037`, `YL-038` |
| 5 | `npm.cmd run qa:readings` | `0` lỗi pinyin/IPA/Hiragana/Kanji/đa âm/dịch/tiện ích | `YL-022..029`, `DT2-018..044` |
| 6 | `npm.cmd run qa:strokes` | `100%` `<ký tự>.json`, `0` `#U`, đủ ZH + track + bộ thủ + HTTP mẫu | `DT2-030`, `YL-048` |
| 7 | `npm.cmd run qa:regression` | **`100%` mã `ĐÃ ĐÓNG`** có test giữ lỗi đang chạy (`0` missing, `0` skip) | `YL-117` |
| 8 | `npm.cmd run qa:profile` | `docs/build-profile.json` + `README.md` khớp 0 sai lệch số đo thật | `YL-036` |
| 9 | `npm.cmd run qa:secrets` & `qa:xss` & `qa:assets` & `qa:anonymity` & `qa:fonts` | `0` khóa hardcode, `0` XSS sink, `0` icon mồ côi + đủ OG/Twitter, k-anonymity `>= 10`, `0` thiếu glyph ZH/JA trong 4 WOFF2 (`<= 550 KB`) | `YL-134`, `YL-136`, `DT2-047`, `YL-137`, `YL-111` |
| 10 | `npm.cmd test` | `100%` Vitest suite xanh (Unit + AppSec + DOM Chaos + E2E) | Full Suite |
| 11 | `npm.cmd run build && npm.cmd run qa:strokes:dist && npm.cmd run qa:assets:dist && npm.cmd run qa:fonts:dist && npm.cmd run ops:verify-dist` | `dist/` nguyên tử: đủ `release-meta.json`, `release-manifest.json`, `sw.js`, `404.html`, `_headers`, `.ybc`, `strokes/`, `audio/`, 4 WOFF2 CJK | `YL-118`, `YL-122`, `YL-111` |

### Kiểm an ninh & cấu hình định kỳ (trước mỗi đợt phát hành lớn)
- [ ] **Tên miền & TLS (`YL-120` / `YL-121`):** chạy `npm.cmd run qa:domain-tls` → hạn tên miền `yubao.online` (`2027-11-30`, nhà đăng ký **iNET `inet.vn`**, `client transfer prohibited`) và chứng chỉ HTTPS (`YR1` Let's Encrypt GitHub Pages) đều còn `>= 60` ngày *(giám sát tự động mỗi 6h bởi `.github/workflows/monitor-live.yml`)*.
- [ ] **Auto-renew iNET (thao tác tay):** xác nhận công tắc gia hạn tự động / số dư trên cổng `inet.vn` trước `01/10/2027`.
- [ ] **Secrets (`YL-134`):** Zero-Key guard trong `vite.config.ts` còn hoạt động; `.env`/`.env.local` nằm trong `.gitignore`; trên GitHub Actions đủ 6 biến `VITE_FIREBASE_*` (+ tùy chọn `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID`); khóa Gemini chỉ nằm trong Cloudflare Worker secret (`GEMINI_API_KEYS`); khóa Firebase Browser API key giữ nguyên **4 HTTP Referrer** (`https://yubao.online/*`, `https://www.yubao.online/*`, `https://baobao-b23ad.firebaseapp.com/*`, `https://yubao-lang-mirror.pages.dev/*` — Gaia đã bổ sung 2 referrer cuối tối 09/12 để mở khoá luồng đăng nhập Google khỏi lỗi `HTTP 403`) và **giữ nguyên giới hạn 3 API**.
- [ ] **Firestore Rules & Headers (`DT2-053`, `YL-060`, `YL-133`):** `firestore.rules` khóa chính chủ `uid`, chỉ `docId == 'backup_v3'`, `keys().hasOnly(['json', 'updatedAt'])`, `20 < json.size() <= 524288` ký tự, default-deny toàn phần; `public/_headers` giữ `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Cache-Control: no-cache, no-store, must-revalidate` cho `/sw.js`, `/release-meta.json`, `/release-manifest.json`; IndexedDB mã hóa AES-256-GCM non-extractable key.
- [ ] **Khi thay đổi file audio đã cache trên máy học viên:** bắt buộc nâng `SW_AUDIO_CACHE_NAME` (`src/config/releaseVersion.ts`) và `AUDIO_CACHE` (`public/sw.js`) tăng `+1` (ví dụ `v3 → v4`) cùng 1 commit.

---

## CHẶNG 2 — Deploy Bản Chính (GitHub Pages)

1. Đảm bảo làm việc trên `main` đã đồng bộ `origin/main` (`git rev-list --left-right --count HEAD...origin/main` = `N 0`).
2. Push lên `origin/main` (User bấm **Push origin** trên GitHub Desktop hoặc `git push origin main`).
3. Theo dõi workflow **`.github/workflows/deploy-pages.yml`** (`Actions → Deploy Yubao Lang to GitHub Pages`):
   - **Job `build`:** toàn bộ bước QA + `npm test` + `npm run build` + `ops:verify-dist` phải **GREEN**.
   - **Job `deploy`:** tải artifact `dist/` lên GitHub Pages và chạy bước kiểm hậu phát hành phải **GREEN**.
   - Nếu đỏ bất kỳ bước nào: **đọc log nguyên văn bước gãy**, sửa đúng lỗi gốc + bổ sung test giữ lỗi, tuyệt đối không skip cổng hay đẩy nóng tay qua branch khác.

---

## CHẶNG 3 — Kiểm Chứng Live Trên `https://yubao.online` (`YL-040`, `YL-118`)

### 3A. Kiểm chứng tự động bằng script (bắt buộc PASS `exit=0`)
```powershell
$sha = (git rev-parse origin/main).Trim()
node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha $sha --retries 6 --delay-ms 10000
```
Tiêu chí PASS bắt buộc:
- `GET /release-meta.json` = `200`, `commitSha` khớp **100%** `origin/main` và khớp `release-manifest.json` (`bundleDigest`, `releaseId`).
- `GET /sw.js` = `200`, SHA-256 khớp `swSha256` trong `release-meta.json`, `CACHE_NAME` khớp `swCacheName`.
- `GET /content/en/stage-1/words.json` = **`404`** (không lộ JSON thô); `.ybc` = `200` (header `YBC1`).
- `GET /strokes/一.json` = `200`, `GET /audio/zh/manifest.json` = `200`, MP3 mẫu = `200`.
- `GET /privacy` → `200`, không còn chuỗi giữ chỗ `[CẦN USER ĐIỀN]`.

### 3B. Vòng học thật Smoke E2E trên trình duyệt thật (bắt buộc sau mỗi đợt thay đổi lớn)
1. Mở `https://yubao.online/` ở tab sạch (chế độ Khách — không cần đăng nhập) → `0` lỗi console, `0` lỗi HTTP `>= 400`.
2. Chọn nhóm tuổi → ngôn ngữ → bấm vào **Bài 1** (`#/duo/unit/1/1`).
3. Bấm phát audio câu mẫu → MP3 tải `200` và phát rõ (không im lặng, không rơi lỗi).
4. Làm hết bài → bấm **Nộp / Tiếp tục** tới màn tổng kết bài học → nhận XP, quay về Lộ trình thấy tiến độ tăng.

---

## CHẶNG 4 — Đồng Bộ Bản Gương Cloudflare Pages & Kiểm Parity (`YL-119`)

> **Mục tiêu:** Bản gương `https://yubao-lang-mirror.pages.dev` phải phục vụ **đúng cùng `commitSha` và `bundleDigest`** với `https://yubao.online`.

1. **Tự động (khuyến nghị):** Nếu đã gắn `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID` trong GitHub Actions Secrets, `deploy-pages.yml` tự đồng bộ từ cùng `./dist`.
2. **Thủ công từ máy cục bộ** *(trên đúng commit `origin/main`, KHÔNG tạo mới project — chỉ chạy `deploy`)*:
   ```powershell
   npm.cmd run build
   npm.cmd run ops:verify-dist
   npx.cmd --yes wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true
   ```
   > **Cảnh báo trần gói Free:** Cloudflare Pages giới hạn `20.000` tệp/deploy (hiện ~`19.577`, còn dư ~`420`). Nếu `dist/` chạm ngưỡng `19.800`, chuyển `public/audio/` sang Cloudflare R2 theo `docs/ops/CDN-FAILOVER-PROPOSAL.md` trước khi thêm audio mới.
3. **Kiểm chứng Parity tuyệt đối (`--strict-sha`):**
   ```powershell
   node scripts/verify-live-deploy.mjs --url https://yubao-lang-mirror.pages.dev --expected-sha $sha --retries 4 --delay-ms 3000
   npm.cmd run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online --strict-sha
   ```
4. Ghi lại dòng nhật ký đồng bộ mới (`ngày giờ`, `shortSha`, `snapshot URL`, kết quả `verify-live-deploy` + `qa:mirror --strict-sha`) vào mục 6 của `docs/audit/RUNBOOK-FAILOVER.md`.

---

## CHẶNG 5 — Đường Lui Khi Bản Mới Hỏng (Rollback & Failover, `YL-122` / `YL-119`)

| Tình huống sự cố | Dấu hiệu nhận biết | Đường lui ưu tiên | Lệnh / Thao tác thực hiện |
|---|---|---|---|
| **A. Bản mới gãy code / gãy dữ liệu / trắng trang** *(GitHub Pages vẫn sống)* | `verify-live-deploy` đỏ, E2E lỗi console, sai `.ybc`/SW kẹt | **Rollback về bản tốt gần nhất (`YL-122`)** | 1. Trên GitHub: `Actions → Rollback Yubao Lang Production (YL-122) → Run workflow` (chọn commit tốt gần nhất).<br>2. Cục bộ: `npm.cmd run ops:rollback` → xác minh `npm.cmd run ops:verify-dist` → deploy lại bản đã khôi phục.<br>3. Nếu SW cũ giữ lỗi: tăng `RELEASE_NUM` (`releaseVersion.ts`) + đẩy bản vá để client tự nhận SW mới. |
| **B. GitHub Pages / Fastly CDN sập hoặc 429/5xx** *(bản build không lỗi)* | `yubao.online` trả `5xx`/`429` hoặc `Monitor Live Release` đỏ `≥ 2` chu kỳ | **Failover DNS 1 bước sang Cloudflare Pages (`YL-119`)** | 1. Phía client tự động rơi về cache offline + hiện banner `[data-shell-cdn-outage]`.<br>2. Thực hiện đúng Mục 3 trong `docs/audit/RUNBOOK-FAILOVER.md`: gắn Custom domain `yubao.online` trên `yubao-lang-mirror` (thay 4 bản ghi `A` bằng `CNAME @ → yubao-lang-mirror.pages.dev` Proxied).<br>3. Kiểm `Resolve-DnsName yubao.online` + `qa:live` trong ≤ 5 phút.<br>4. Khi GitHub Pages hồi phục: làm ngược lại theo Mục 4 (`Failback` về 4 bản ghi `A` DNS-only mây xám). |
| **C. Gãy dữ liệu sau khi đã nâng `SW_AUDIO_CACHE_NAME` hoặc schema IDB** | Người học cũ mất/lệch tiến độ khi nâng bản | **Chặn rollout + khôi phục migration** | Không xóa store cũ trên client; rollback app trước, viết migration tương thích ngược + test dữ liệu thật (`securityWave3Gates` / `yl156CloudBackupAndQueue`) rồi mới phát hành lại. |

---

## Biên Bản Chốt Đợt Phát Hành (Điền mỗi lần release)

- **Ngày/giờ phát hành:** `____-__-__ __:__ (+07:00)` · **Người chốt:** `________`
- **Commit `origin/main`:** `________` · **`releaseId`:** `yubao-lang-v__:________` · **`bundleDigest`:** `________`
- [ ] **Chặng 1:** 11/11 bước Pre-flight QA PASS (`tsc=0`, `qa:regression=100%`, `npm test` xanh, `ops:verify-dist` PASS)
- [ ] **Chặng 2:** GitHub Actions `deploy-pages.yml` (`build` + `deploy`) GREEN
- [ ] **Chặng 3:** `verify-live-deploy` trên `https://yubao.online` PASS + Smoke E2E học xong Bài 1 (`0` lỗi console)
- [ ] **Chặng 4:** Gương `https://yubao-lang-mirror.pages.dev` đồng bộ + `qa:mirror --strict-sha` PASS (đã ghi `RUNBOOK-FAILOVER.md`)
- [ ] **Chặng 5:** Xác nhận snapshot rollback sẵn sàng (`YL-122`) & `monitor-live.yml` xanh (`YL-120`/`YL-121`)
