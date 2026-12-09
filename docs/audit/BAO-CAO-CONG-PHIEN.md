# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm đo:** 2026-12-09 18:18 (+07:00)
- **Snapshot cây local đã gộp:** `HEAD = 99aed1bf` (trước commit báo cáo này; `origin/main` đang ở `e03b6cd8`, local ahead chờ Push origin)
- **Live bản chính (`https://yubao.online`):** `374328e` (`yubao-lang-v12:374328e`, `17.820` MP3, `1.588` strokes) — chưa lên bản mới do run CI `48286660666` trên `origin/main` (`e03b6cd8`) đỏ ở bước #7 và các commit sửa CI + phát sinh TS mới chưa đẩy lên remote.
- **Bản gương tĩnh (`https://yubao-lang-mirror.pages.dev`):** **ĐÃ ĐỒNG BỘ MỚI NHẤT** tại `e54f997` (snapshot `https://9ada6b65.yubao-lang-mirror.pages.dev`, `19.573` tệp, `17.837` MP3, `1.590` strokes, `verify-live-deploy` **PASS**).

---

## 1. Theo dõi & Mở chặn GitHub Actions Deploy (`origin/main`)

### Nguyên văn bước gãy của run mới nhất trên `origin/main`
- **Run:** `#48286660666` — `Deploy Yubao Lang to GitHub Pages` (`head_sha = e03b6cd8`, `status = completed`, `conclusion = failure`)
- **Job `build` (`id = 148243096560`):** gãy nguyên văn tại **Bước #7 `Run Stroke Data & Naming Gate (DT2-045/046/052)`** (`npm run qa:strokes` trả `trackAllCoverage: "778/780"`, thiếu file nét cho 2 chữ Hán mới phát sinh sau `YL-048`: `玉`, `玲`); job `deploy` bị `skipped`.
- **Các điểm gãy kế tiếp trong cùng pipeline CI khi chạy thông xuống bước `npm test` & `npm run build`:**
  1. `src/services/authService.ts:1102`: lời gọi trần `void syncCloudProgress()` (phát sinh ở `YL-078`) vi phạm cổng `DT2-053` trong `blockKReleaseGates.test.ts:268`.
  2. `content/stage-1/lessons.json` (`t0-nen-tang:dlg4`, `p-t2-1`) & `content/stage-3/lessons.json` (`p-t20-2`, `p-t23-2`): 4 ô `tilePrompt`/`answerHanzi`/`frame` còn sót `"Yubao"`/`"Linh"` lệch với `exampleHanzi` đã đổi sang `玉宝`/`小玲` → làm đỏ `learnerSimulation300.test.ts:500`.
  3. `public/audio/zh/slow-manifest.json:752`: khóa cũ `"着名"` lệch với `content/stage-4/words.json:3165` (`"著名"`) → làm đỏ `qa:audio` (`staleManifestEntriesCount = 1`).
  4. `src/services/yl153FreeProductionUi.test.ts:67`: thiếu 3 trường bắt buộc `hanzi/pinyin/meaningVi` của `addCardToSrs` → chặn `tsc --noEmit`.
  5. `src/services/releaseOpsGates.test.ts:505`: assertion cũ vẫn kỳ vọng lỗi `ex-bc-t22n-1` (`YL-022`) còn tồn tại sau khi Tab C đã sửa sạch.
  6. `src/components/AppShell.ts:619, 640`: `setTimeout` gọi `window.dispatchEvent` không kiểm tra `typeof window !== 'undefined'` gây `Unhandled Error` sau teardown Vitest.

### Đã sửa gọn & khoá commit (Khối K)
| Hạng mục | Trạng thái | Commit SHA | Bằng chứng xác nhận |
|---|---|---|---|
| Merge `origin/main` (Gaia lượt 8) | **XONG** | `e8accb84` | `132 ĐÃ ĐÓNG`, `9 ĐÃ RÚT`, `0` conflict |
| **YL-117** (`qa:regression`) | **XONG — XANH 100%** | `bbd09e24` | Khóa đủ 20 mã nhóm (a) tại `groupARegressionGates.test.ts` → `qa:regression` **PASS `119/119`** |
| **YL-056** (trả lại lượt 8) | **CHỜ NGHIỆM THU** | `0c9da543` | Nối `runProductionQuotaGuard` (`>=80%`) vào `initStoragePersistenceHooks` (`src/main.ts`), `onUserSignedInStoragePersist` (`authService.ts`) & `QuotaExceededError` (`storageGuard.ts`) + test hook thật PASS |
| **YL-119** (gương Cloudflare Pages + Runbook) | **CHỜ NGHIỆM THU** | `6cbf9016`, `330d672e` | Dựng live `https://yubao-lang-mirror.pages.dev`, mở học thật Bài 1 `1/12 → 2/12` (`0` lỗi console), hoàn thiện `docs/audit/RUNBOOK-FAILOVER.md` |
| **YL-036** + **YL-021** | **XONG — XANH 100%** | `584ad885`, `632d8a27` | Đồng bộ tồn kho + cập nhật fixture `ageBand` (`DT2-004`) |
| Mở chặn toàn bộ lỗi CI `e03b6cd8` | **XONG — XANH** | `bdf76b43` | Thêm `public/strokes/玉.json` (5 nét) & `public/strokes/玲.json` (9 nét) từ `hanzi-writer-data@2.0`, đồng bộ profile lên `1.590` strokes, sửa `authService.ts:1102`, 4 ô `lessons.json`, `slow-manifest.json:752`, `yl153FreeProductionUi.test.ts:67`, `releaseOpsGates.test.ts:505`, `blockKReleaseGates.test.ts:50`, `AppShell.ts:619/640` → `blockKReleaseGates` (`6/6`), `releaseOpsGates` (`9/9`), `yl153FreeProductionUi` (`2/2`), `learnerSimulation300` (`6/6`) đều PASS |

---

## 2. Đồng bộ bản gương Cloudflare Pages & Kiểm định Parity

- **Lần đồng bộ gần nhất:** `2026-12-09 18:17 (+07:00)` từ bản build `e54f997` (`19.573` tệp: upload tăng dần `73` tệp mới trong `2,88s`, `19.500` tệp đã cache sẵn).
- **URL gương:** `https://yubao-lang-mirror.pages.dev` (snapshot: `https://9ada6b65.yubao-lang-mirror.pages.dev`).
- **`verify-live-deploy.mjs` trên bản gương:** **PASS** (`attempt 3/4`):
  - `releaseMetaStatus = 200`, `releaseManifestStatus = 200` (`yubao-lang-v12:e54f997`), `swStatus = 200` (khớp SHA-256)
  - `wordsJsonStatus = 404`, `wordsYbcStatus = 200` (`YBC1`), `strokeOneStatus = 200`, `strokeTrackStatus = 200`, `sampleLessonsYbcStatus = 200`, `sampleAudioMp3Status = 200` (`11.756` bytes).
- **`qa:mirror` (gương ↔ bản chính `yubao.online`):** bản gương đang **đi trước** bản chính đúng 2 chỉ số mới nhất (`strokeFilesCount: 1590 vs 1588`, `audioFilesCount: 17837 vs 17820`, `commitSha: e54f997 vs 374328e`); cả 7 trường phiên bản/vault/manifest/contentYbc đều khớp tuyệt đối. Ngay sau khi bản chính `yubao.online` deploy xanh lên `HEAD`, chạy lại `qa:mirror --strict-sha` sẽ khớp 100%.

---

## 3. Hồ sơ giám sát Tên miền & Chứng chỉ HTTPS (`YL-120` / `YL-121`)

*(Ghi nhận vào hồ sơ phát hành — không đổi trạng thái `ĐÃ ĐÓNG` của `YL-120`/`YL-121` trên bảng.)*

| Hạng mục | Giá trị đo thực tế (`2026-12-09 18:08 +07:00`) | Nguồn kiểm chứng |
|---|---|---|
| Tên miền | `yubao.online` (`client transfer prohibited` — đã khóa chống chuyển trộm) | RDAP (`rdap.org/domain/yubao.online`) |
| Nhà đăng ký (Registrar) | **iNET SOFTWARE COMPANY LIMITED** (`registrar@inet.vn`, `+84.902129989`, Hà Nội) | RDAP vCard |
| DNS Authoritative | Cloudflare DNS (`brenna.ns.cloudflare.com`, `ashton.ns.cloudflare.com`) | `Resolve-DnsName` |
| Ngày đăng ký / Hết hạn | `2026-11-30T11:58:15.538Z` → **`2027-11-30T11:58:15.538Z`** (**còn `356,04` ngày**, an toàn > 60 ngày) | `npm run qa:domain-tls` (`rdap-live`) |
| Trạng thái **auto-renew** | **Không đo tự động được qua RDAP/Cloudflare API** vì tên miền đăng ký tại **iNET (`inet.vn`)**, không phải Cloudflare Registrar (RDAP công khai không phơi bày công tắc thanh toán auto-renew). **Hành động của User:** kiểm tra & bật gia hạn tự động / số dư tài khoản trực tiếp trên cổng khách hàng `inet.vn`; workflow `.github/workflows/monitor-live.yml` chạy mỗi 6 giờ sẽ báo đỏ tự động khi còn `< 60` ngày (từ `01/10/2027`). | Kiểm tra trực tiếp RDAP + Cloudflare Registrar API |
| Chứng chỉ HTTPS TLS | `subjectCN = yubao.online`, `issuerCN = YR1` (Let's Encrypt do GitHub Pages tự gia hạn), hết hạn **`2027-02-28T12:59:29.000Z`** (**còn `81,08` ngày**, `authorized = true`) | `npm run qa:domain-tls` |

---

## 4. Kết quả toàn bộ cổng trên cây local đã gộp (`HEAD = 99aed1bf`)

| Cổng / Lệnh | Kết quả | Chi tiết đo thực tế |
|---|---|---|
| `npm run prereq:check` | **PASS** | `checksum=80f8f0fecafa9b73` |
| `npm run qa:content` | **PASS** | `0` ratchetFailures |
| `npm run qa:audio` | **PASS** | `17.837` MP3, `0` broken/orphan/stale/speed violations, `100%` ZH/EN/JA |
| `npm run qa:readings` | **PASS** | Toàn bộ cổng đọc/ngữ âm/dịch/đa âm/JA Hiragana xanh |
| `npm run qa:strokes` | **PASS** | `1.590` files, `729/729` ZH, `448/448` trackWords, `780/780` trackAll, `223/223` radicals, `13/13` HTTP |
| `npm run qa:strokes:dist` | **PASS** | `dist/strokes/` đạt 100% (`1.590` files, `780/780`, `13/13` HTTP) |
| `npm run qa:regression` | **PASS** | `119/119` mã ĐÃ ĐÓNG (`100%`, `0` missing) |
| `npm run qa:profile` | **PASS** | `0` drift (`17.837` MP3, `1.590` strokes, `51` JSON, `4.324` từ) |
| `npm run qa:secrets` | **PASS** | `0` khóa/bí mật hardcode |
| `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape |
| `npm run qa:assets` & `qa:assets:dist` | **PASS** | `4/4` icon, `0` mồ côi, đủ OG/Twitter/apple-touch-icon |
| `npm run qa:anonymity` | **PASS** | k-anonymity `>= 10`, `0` rò rỉ PII |
| `npm run qa:domain-tls` | **PASS** | Miền còn `356,04` ngày, HTTPS còn `81,08` ngày |
| `npx vite build` & `ops:verify-dist` | **PASS** | `12,71s`, `ok: true` (`51` `.ybc`, `1.590` strokes, `17.837` MP3, `3` manifest) |
| `npx tsc --noEmit` & `npm run build` | **FAIL (5 lỗi mới phát sinh)** | **0 lỗi Khối K**; phát sinh 5 lỗi TS mới từ 2 commit vừa đẩy song song của Tab A & Tab B (xem Mục 5) |

---

## 5. Lý do kẹt chưa thể lên live xanh & Bàn giao đúng chủ

1. **Chặn `tsc --noEmit` / `npm run build` mới phát sinh sau commit `bdf76b43`:**
   - **Tab B (`7d95413c` — `YL-154(a)`):** 4 lỗi `TS2345` (`number | undefined` → `number`) tại `src/screens/RadioScreen.ts:77, 79, 83` và `src/screens/StoriesScreen.ts:71`.
   - **Tab A (`1f1fe34e` — `YL-105`):** 1 lỗi `TS2339` (`Property 'hanViet' does not exist on type 'WordItem'`) tại `src/services/nearSynonymEngine.ts:275`.
2. **Chờ Push origin:** cây local đang có các commit sửa CI (`bdf76b43`, `53cb9fa5`...) chưa được đẩy lên `origin/main` (trên máy không tự push thay GitHub Desktop). Ngay sau khi Tab A sửa 1 dòng `nearSynonymEngine.ts:275`, Tab B sửa 4 dòng `RadioScreen/StoriesScreen`, và User bấm **Push origin**, workflow `Deploy Yubao Lang to GitHub Pages` sẽ xanh toàn bộ và đẩy `yubao.online` lên khớp `HEAD` (khi đó Khối K chạy lại đồng bộ gương `yubao-lang-mirror` + `qa:mirror --strict-sha` trong ~3 giây).
